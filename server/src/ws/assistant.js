'use strict';

/**
 * Assistant WebSocket Handler — standalone voice prep coach.
 *
 * Completely separate from the interview pipeline.
 * No evaluation, no transcript store, no blueprint — just a clean
 * Gemini Live relay with the prep-coach system prompt.
 *
 * Protocol (same as interview for client compatibility):
 *   1. Client sends { type: 'auth', token, sessionId, traceId }
 *   2. Server verifies token, opens GeminiLiveClient with ASSISTANT_SYSTEM_PROMPT.
 *   3. Server sends { setupComplete: {} } when Gemini Live is ready.
 *   4. Client sends { realtimeInput: { mediaChunks: [...] } }
 *   5. Server relays audio; relays serverContent + transcripts back to client.
 *   6. Client sends { type: 'end_session' } to close.
 */

const GeminiLiveClient = require('../gemini-live/client');
const { verifyToken } = require('../auth');
const { ASSISTANT_SYSTEM_PROMPT } = require('../pipeline/systemPrompt');
const { logger } = require('../lib/logger');

const MAX_SESSION_TIME_MS = 30 * 60 * 1000; // 30 min
const HEARTBEAT_INTERVAL_MS = 30_000;
const MAX_CONCURRENT_SESSIONS = 50;
const MAX_AUDIO_CHUNK_BASE64_LENGTH = 80_000;

let activeSessionCount = 0;

/**
 * @param {import('ws').WebSocket} ws
 * @param {import('http').IncomingMessage} req
 */
async function setupAssistantWebSocket(ws, req) {
    if (activeSessionCount >= MAX_CONCURRENT_SESSIONS) {
        ws.close(1013, 'Server Busy');
        return;
    }
    activeSessionCount++;

    let sessionId = null;
    let isClientReady = false;
    let heartbeatTimer = null;
    let isAlive = true;
    let isCleanedUp = false;

    /** @type {GeminiLiveClient|null} */
    let geminiLive = null;

    // ─── Helpers ──────────────────────────────────────────────────────────────

    const sendRaw = (payload) => {
        if (ws.readyState === 1) ws.send(JSON.stringify(payload));
    };

    const sendEvent = (type, payload) => {
        if (ws.readyState === 1) ws.send(JSON.stringify({ type, ...payload }));
    };

    // ─── Cleanup ──────────────────────────────────────────────────────────────

    const cleanup = () => {
        if (isCleanedUp) return;
        isCleanedUp = true;
        activeSessionCount--;
        clearTimeout(timeoutTimer);
        clearInterval(heartbeatTimer);
        if (geminiLive) {
            geminiLive.disconnect();
            geminiLive = null;
        }
    };

    const timeoutTimer = setTimeout(() => {
        logger.warn('[Assistant WS] Session time limit reached', { sessionId });
        cleanup();
        if (ws.readyState === 1) ws.close(1000, 'Session time limit reached');
    }, MAX_SESSION_TIME_MS);

    // ─── Wire GeminiLive events ───────────────────────────────────────────────

    function wireGeminiEvents(client) {
        client.on('setupComplete', () => {
            isClientReady = true;
            sendRaw({ setupComplete: {} });
            logger.info('[Assistant WS] Ready', { sessionId });
        });

        client.on('audio', (base64pcm24k) => {
            sendRaw({
                serverContent: {
                    modelTurn: {
                        parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: base64pcm24k } }],
                    },
                },
            });
        });

        client.on('inputTranscript', (text) => {
            // User speech → client shows as user bubble
            sendEvent('transcript_final', { text });
        });

        client.on('outputTranscript', (text) => {
            // AI response → client shows as AI bubble
            sendEvent('ai_transcript', { text });
        });

        client.on('interrupted', () => {
            sendRaw({ serverContent: { interrupted: true } });
        });

        client.on('turnComplete', () => {
            sendRaw({ serverContent: { turnComplete: true } });
        });

        client.on('error', (err) => {
            logger.error('[Assistant WS] Gemini error', err, { sessionId });
            sendEvent('error', { message: `Voice service error: ${err?.message || String(err)}` });
        });

        client.on('close', ({ code, reason } = {}) => {
            if (isCleanedUp) return;
            logger.warn('[Assistant WS] Gemini closed unexpectedly', { sessionId, code, reason });
            sendEvent('error', { message: 'Voice service disconnected.' });
        });
    }

    // ─── Client message handler ───────────────────────────────────────────────

    ws.on('message', async (data) => {
        let message;
        try { message = JSON.parse(data.toString()); } catch { return; }

        // ── Auth ──────────────────────────────────────────────────────────────
        if (message.type === 'auth') {
            sessionId = message.sessionId || null;

            try {
                if (process.env.NODE_ENV !== 'production' && typeof message.token === 'string' && message.token.startsWith('mock_')) {
                    // Dev bypass
                } else {
                    await verifyToken(message.token);
                }
            } catch {
                sendEvent('error', { message: 'Authentication failed.' });
                ws.close(1008, 'Auth Failed');
                return;
            }

            try {
                geminiLive = new GeminiLiveClient({
                    systemPrompt: ASSISTANT_SYSTEM_PROMPT,
                    voiceName: process.env.GEMINI_ASSISTANT_VOICE || process.env.GEMINI_LIVE_VOICE || 'Kore',
                    silenceDurationMs: Number(process.env.GEMINI_LIVE_SILENCE_MS || 1200),
                    prefixPaddingMs: Number(process.env.GEMINI_LIVE_PREFIX_PADDING_MS || 100),
                    startOfSpeechSensitivity: 'START_SENSITIVITY_HIGH',
                    endOfSpeechSensitivity: 'END_SENSITIVITY_LOW',
                });

                wireGeminiEvents(geminiLive);

                await geminiLive.connect();
            } catch (err) {
                logger.error('[Assistant WS] Failed to start Gemini Live', err, { sessionId });
                sendEvent('error', { message: 'Voice service unavailable.' });
                cleanup();
                if (ws.readyState === 1) ws.close(1011, 'Service unavailable');
            }
            return;
        }

        if (!isClientReady) return;

        // ── End session ───────────────────────────────────────────────────────
        if (message.type === 'end_session') {
            cleanup();
            if (ws.readyState === 1) ws.close(1000, 'Client ended session');
            return;
        }

        // ── Audio relay ───────────────────────────────────────────────────────
        if (message.realtimeInput?.mediaChunks) {
            for (const chunk of message.realtimeInput.mediaChunks) {
                if (typeof chunk.data !== 'string' || chunk.data.length > MAX_AUDIO_CHUNK_BASE64_LENGTH) continue;
                geminiLive?.sendAudio(chunk.data);
            }
        }
    });

    // ─── Heartbeat ────────────────────────────────────────────────────────────

    ws.on('pong', () => { isAlive = true; });

    heartbeatTimer = setInterval(() => {
        if (ws.readyState !== 1) return;
        if (!isAlive) { ws.terminate(); return; }
        isAlive = false;
        ws.ping();
    }, HEARTBEAT_INTERVAL_MS);

    ws.on('close', () => cleanup());
    ws.on('error', () => cleanup());
}

module.exports = { setupAssistantWebSocket };
