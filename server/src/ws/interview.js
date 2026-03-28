'use strict';

/**
 * Interview WebSocket Handler — Gemini Live relay.
 *
 * Protocol:
 *   1. Client sends { type: 'auth', token, sessionId, blueprint, traceId }
 *   2. Server verifies token, builds system prompt, opens GeminiLiveClient.
 *   3. Server sends { setupComplete: {} } when Gemini Live is ready.
 *   4. Client sends { realtimeInput: { mediaChunks: [...] } } (Gemini Live format).
 *   5. Server relays audio to Gemini Live; relays serverContent back to client.
 *   6. Server side-effects: transcript store, metrics, evaluation.
 *   7. Client sends { type: 'end_session' } to close gracefully.
 *
 * Replaces: Deepgram STT + Gemini text LLM + Chirp-3 HD TTS (3 services → 1).
 */

const GeminiLiveClient = require('../gemini-live/client');
const { verifyToken } = require('../auth');
const { EvaluationEngine } = require('../llm/evaluate');
const { initSession, addMessage } = require('../pipeline/transcriptStore');
const { buildSystemInstruction, ASSISTANT_SYSTEM_PROMPT } = require('../pipeline/systemPrompt');
const { logger } = require('../lib/logger');
const { metrics } = require('../lib/metrics');
const { emitTrace, generateTraceId } = require('../debug/trace');
const { initTrace } = require('../debug/trace-store');
const fs = require('fs');

const DEBUG_FILE = 'c:\\AntiGravity\\Refynlabs\\server\\ws_debug.log';
function debugLog(msg, data = {}) {
    const ts = new Date().toISOString();
    const entry = `[${ts}] ${msg} ${JSON.stringify(data)}\n`;
    try { fs.appendFileSync(DEBUG_FILE, entry); } catch { }
}
try { fs.writeFileSync(DEBUG_FILE, '--- WS DEBUG START (Gemini Live) ---\n'); } catch { }

const MAX_SESSION_TIME_MS = 15 * 60 * 1000;
const MAX_AUDIO_CHUNK_BASE64_LENGTH = 80_000;
const HEARTBEAT_INTERVAL_MS = 30_000;
const MAX_CONCURRENT_SESSIONS = 50;
const MAX_TRANSCRIPT_MESSAGES = 500;

let activeSessionCount = 0;

/**
 * Gemini Live relay pipeline via WebSocket:
 *   Client PCM 16kHz → GeminiLive (STT + LLM + TTS in one) → Client PCM 24kHz
 *
 * @param {import('ws').WebSocket} ws
 * @param {import('http').IncomingMessage} req
 */
async function setupInterviewWebSocket(ws, req) {
    if (activeSessionCount >= MAX_CONCURRENT_SESSIONS) {
        logger.warn('[WS] Connection rejected: Server at capacity');
        ws.close(1013, 'Server Busy');
        return;
    }
    activeSessionCount++;

    // Detect mode from query string (?mode=assistant); may be overridden by auth message
    const reqUrl = new URL(req.url || '/', `ws://${req.headers.host || 'localhost'}`);
    let isAssistantMode = reqUrl.searchParams.get('mode') === 'assistant';

    const connectionId = req.headers['sec-websocket-key'] || 'unknown';
    logger.info('[WS] New Gemini Live connection attempt…', { connectionId });
    const sessionStart = Date.now();

    let authContext = null;
    let isClientReady = false;
    let sessionId = null;
    let sessionContext = null;
    let heartbeatTimer = null;
    let isAlive = true;
    let isCleanedUp = false;
    let currentTraceId = null;
    let reconnectAttempts = 0;
    const MAX_GEMINI_RECONNECTS = 2;

    // In-memory transcript for evaluation at session end
    const transcript = [];
    let currentAiMessage = '';
    let firstAudioSent = false;
    let turnStartTime = null;

    /** @type {GeminiLiveClient|null} */
    let geminiLive = null;

    const canReconnectGemini = () => {
        if (isCleanedUp) return false;
        if (!ws || ws.readyState !== 1) return false;
        if (!authContext) return false;
        if (reconnectAttempts >= MAX_GEMINI_RECONNECTS) return false;
        return true;
    };

    const reconnectGeminiLive = async (systemPrompt, traceId) => {
        if (!canReconnectGemini()) return false;
        reconnectAttempts++;
        isClientReady = false;

        try {
            if (geminiLive) {
                try { geminiLive.disconnect(); } catch { }
                geminiLive = null;
            }

            debugLog('GEMINI_RECONNECT_ATTEMPT', { sessionId, attempt: reconnectAttempts });
            logger.warn('[WS] Gemini Live reconnect attempt', { sessionId, attempt: reconnectAttempts });

            geminiLive = new GeminiLiveClient({
                systemPrompt,
                voiceName: process.env.GEMINI_LIVE_VOICE || 'Aoede',
                traceId,
                silenceDurationMs: Number(process.env.GEMINI_LIVE_SILENCE_MS || 1500),
                prefixPaddingMs: Number(process.env.GEMINI_LIVE_PREFIX_PADDING_MS || 100),
                startOfSpeechSensitivity: process.env.GEMINI_LIVE_START_SENSITIVITY || 'START_SENSITIVITY_HIGH',
                endOfSpeechSensitivity: process.env.GEMINI_LIVE_END_SENSITIVITY || 'END_SENSITIVITY_LOW',
            });

            // Re-wire events by reusing the same handler installation path:
            // We call connect() after the handlers are set up in the auth block below.
            return true;
        } catch (err) {
            debugLog('GEMINI_RECONNECT_FAILED', { sessionId, message: err?.message || String(err) });
            return false;
        }
    };

    // ─── Helpers ──────────────────────────────────────────────────────────────

    const sendRaw = (payload) => {
        if (ws.readyState === 1) {
            ws.send(JSON.stringify(payload));
        }
    };

    // Keep a compatible sendEvent for evaluation/error messages
    const sendEvent = (type, payload) => {
        if (ws.readyState === 1) {
            ws.send(JSON.stringify({ type, traceId: currentTraceId, ...payload }));
        }
    };

    const appendTranscript = (message) => {
        transcript.push(message);
        if (transcript.length > MAX_TRANSCRIPT_MESSAGES) {
            transcript.shift();
        }
    };

    // ─── Session end + evaluation ─────────────────────────────────────────────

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

    const endSession = async (reason) => {
        const duration = Date.now() - sessionStart;
        logger.info('[WS] Session ending', { reason, transcriptLength: transcript.length, durationMs: duration, sessionId });

        if (!isAssistantMode && transcript.length >= 2) {
            try {
                sendEvent('status', { message: 'Generating evaluation…' });
                const evaluator = new EvaluationEngine();
                const evaluation = await evaluator.evaluate(transcript, {
                    role: sessionContext?.role || authContext?.role || 'General',
                    seniority: sessionContext?.seniority || authContext?.seniority || 'N/A',
                    interviewType: sessionContext?.interviewType || 'Mixed',
                });
                sendEvent('evaluation_result', { evaluation, transcript });
            } catch (evalErr) {
                logger.error('[WS] ❌ EVALUATION_FAILED', evalErr, { sessionId });
                sendEvent('evaluation_result', { evaluation: { error: 'Evaluation failed' }, transcript });
            }
        } else if (!isAssistantMode) {
            sendEvent('evaluation_result', { evaluation: { error: 'Insufficient data for evaluation' }, transcript });
        }

        cleanup();
        if (ws.readyState === 1) ws.close(1000, reason);
    };

    // 15-min hard cap
    const timeoutTimer = setTimeout(() => {
        logger.warn('[WS] 15-min hard cap reached', { sessionId });
        endSession('Session time limit reached');
    }, MAX_SESSION_TIME_MS);

    // ─── Client message handler ───────────────────────────────────────────────

    ws.on('message', async (data) => {
        try {
            let message;
            try {
                message = JSON.parse(data.toString());
            } catch {
                return; // ignore non-JSON (binary audio not expected at this level)
            }

            // ── 1. Auth handshake ──────────────────────────────────────────────
            if (message.type === 'auth') {
                sessionId = message.sessionId || null;

                // Resolve trace ID
                if (typeof message.traceId === 'string' && message.traceId.trim()) {
                    currentTraceId = message.traceId.trim();
                } else {
                    if (process.env.VOICE_DEBUG_MODE === 'true') {
                        sendEvent('error', { message: '❌ TRACE_HANDSHAKE_FAILED: traceId is required in debug mode.' });
                        ws.close(1008, 'Missing traceId');
                        return;
                    }
                    currentTraceId = generateTraceId();
                    logger.warn('[WS] ⚠️ TRACE_FALLBACK — no traceId in auth, generated one', { currentTraceId });
                }

                try { initTrace(currentTraceId); } catch { /* already exists */ }
                sendEvent('trace_ack', { traceId: currentTraceId });

                emitTrace('info', currentTraceId, '🚀 SESSION_INITIALIZED (Gemini Live)', {
                    event: 'SESSION_INITIALIZED',
                    sessionId,
                    pipeline: 'gemini_live_native',
                });

                if (typeof message.token !== 'string') {
                    sendEvent('error', { message: 'Invalid authentication payload.' });
                    ws.close(1008, 'Auth Failed');
                    return;
                }

                try {
                    // Token verification (with dev bypass)
                    if (process.env.NODE_ENV !== 'production' && message.token.startsWith('mock_')) {
                        authContext = { uid: 'dev_user', email: 'test@refynlabs.com', role: 'candidate' };
                    } else {
                        authContext = await metrics.trackAsync('ws_auth_verify', () => verifyToken(message.token));
                    }

                    // Store blueprint & session context
                    const blueprint = message.blueprint;
                    if (blueprint) {
                        initSession(sessionId, blueprint);
                        if (blueprint.candidate_profile) {
                            sessionContext = {
                                role: blueprint.candidate_profile.role,
                                seniority: blueprint.candidate_profile.seniority,
                                interviewType: blueprint.session_configuration?.type,
                            };
                        }
                    }

                    // Auth message can also set assistant mode (fallback if URL param missing)
                    if (message.mode === 'assistant') isAssistantMode = true;
                    const systemPrompt = isAssistantMode
                        ? ASSISTANT_SYSTEM_PROMPT
                        : buildSystemInstruction(blueprint);

                    // Open Gemini Live connection
                    geminiLive = new GeminiLiveClient({
                        systemPrompt,
                        voiceName: process.env.GEMINI_LIVE_VOICE || 'Aoede',
                        traceId: currentTraceId,
                        silenceDurationMs: Number(process.env.GEMINI_LIVE_SILENCE_MS || 1500),
                        prefixPaddingMs: Number(process.env.GEMINI_LIVE_PREFIX_PADDING_MS || 100),
                        startOfSpeechSensitivity: process.env.GEMINI_LIVE_START_SENSITIVITY || 'START_SENSITIVITY_HIGH',
                        endOfSpeechSensitivity: process.env.GEMINI_LIVE_END_SENSITIVITY || 'END_SENSITIVITY_LOW',
                    });

                    // ── Wire GeminiLive events ─────────────────────────────────

                    geminiLive.on('setupComplete', () => {
                        isClientReady = true;
                        // Forward setupComplete so voice.js's existing handler triggers startMic()
                        sendRaw({ setupComplete: {} });
                        debugLog('SETUP_COMPLETE', { sessionId });
                        emitTrace('info', currentTraceId, '✅ PIPELINE_READY', {
                            event: 'PIPELINE_READY',
                            sessionId,
                        });
                        logger.info('[WS] Gemini Live ready — client may begin sending audio', { sessionId });
                    });

                    geminiLive.on('audio', (base64pcm24k) => {
                        debugLog('AUDIO_OUT', { bytes: base64pcm24k?.length || 0 });
                        if (!firstAudioSent) {
                            firstAudioSent = true;
                            const latencyMs = turnStartTime ? Date.now() - turnStartTime : null;
                            emitTrace('info', currentTraceId, '🔊 FIRST_AUDIO_SENT', {
                                event: 'FIRST_AUDIO_SENT',
                                sessionId,
                                latencyMs,
                            });
                            logger.info(`[WS] First audio chunk at ${latencyMs}ms`, { sessionId });
                        }
                        // Relay audio to client in Gemini Live serverContent format
                        sendRaw({
                            serverContent: {
                                modelTurn: {
                                    parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: base64pcm24k } }],
                                },
                            },
                        });
                    });

                    geminiLive.on('inputTranscript', (text) => {
                        debugLog('INPUT_TRANSCRIPT', { text });
                        // User speech transcript — save & notify client
                        appendTranscript({ role: 'user', content: text });
                        addMessage(sessionId, 'user', text);
                        turnStartTime = Date.now();
                        firstAudioSent = false;
                        sendEvent('transcript_final', { text });
                        emitTrace('info', currentTraceId, '📝 STT_TRANSCRIPT', {
                            event: 'STT_TRANSCRIPT',
                            sessionId,
                            textLength: text.length,
                        });
                    });

                    geminiLive.on('outputTranscript', (text) => {
                        debugLog('OUTPUT_TRANSCRIPT', { text });
                        currentAiMessage = text;
                        appendTranscript({ role: 'ai', content: text });
                        addMessage(sessionId, 'assistant', text);
                        sendEvent('ai_transcript', { text });
                        emitTrace('info', currentTraceId, '🤖 AI_TRANSCRIPT', {
                            event: 'AI_TRANSCRIPT',
                            sessionId,
                            textLength: text.length,
                        });
                    });

                    geminiLive.on('interrupted', () => {
                        logger.info('[WS] 🛑 BARGE-IN — AI interrupted by user', { sessionId });
                        emitTrace('warn', currentTraceId, '🛑 AI_INTERRUPTED', {
                            event: 'AI_INTERRUPTED',
                            sessionId,
                        });
                        metrics.recordInterruption();
                        // Relay interrupted signal in Gemini Live format
                        sendRaw({ serverContent: { interrupted: true } });
                        // Also send legacy event for any components listening to it
                        sendEvent('ai_interrupted', {});
                    });

                    geminiLive.on('turnComplete', () => {
                        const totalLatencyMs = turnStartTime ? Date.now() - turnStartTime : null;
                        emitTrace('info', currentTraceId, '✅ TURN_COMPLETE', {
                            event: 'TURN_COMPLETE',
                            sessionId,
                            totalLatencyMs,
                        });
                        logger.info(`[WS] Turn complete ${totalLatencyMs ? `(${totalLatencyMs}ms)` : ''}`, { sessionId });
                        // Relay turnComplete in Gemini Live format
                        sendRaw({ serverContent: { turnComplete: true } });
                        // Legacy event for evaluation + UI
                        sendEvent('ai_final', { text: currentAiMessage });
                        currentAiMessage = '';
                        firstAudioSent = false;
                    });

                    geminiLive.on('error', (err) => {
                        logger.error('[WS] ❌ GEMINI_LIVE_ERROR', err, { sessionId });
                        emitTrace('error', currentTraceId, '❌ GEMINI_LIVE_ERROR', {
                            event: 'GEMINI_LIVE_ERROR',
                            error: err?.message || String(err),
                        });
                        debugLog('GEMINI_LIVE_ERROR', { sessionId, message: err?.message || String(err) });
                        sendEvent('error', { message: `Voice service error: ${err?.message || String(err)}` });
                    });

                    geminiLive.on('close', async (info) => {
                        if (isCleanedUp) return;
                        debugLog('GEMINI_LIVE_CLOSE', { sessionId, ...(info || {}) });

                        // Attempt transparent reconnect for transient disconnects.
                        const extra = info?.code ? ` (${info.code}${info?.reason ? ` ${info.reason}` : ''})` : '';
                        logger.warn('[WS] Gemini Live connection closed unexpectedly', { sessionId, ...info });

                        if (!canReconnectGemini()) {
                            sendEvent('error', { message: `Voice service disconnected${extra}.` });
                            return;
                        }

                        const ok = await reconnectGeminiLive(systemPrompt, currentTraceId);
                        if (!ok || !geminiLive) {
                            sendEvent('error', { message: `Voice service disconnected${extra}.` });
                            return;
                        }

                        // Reinstall the same handlers on the new client instance.
                        // (We intentionally duplicate the wiring for clarity + isolation.)
                        geminiLive.on('setupComplete', () => {
                            isClientReady = true;
                            sendRaw({ setupComplete: {} });
                            debugLog('SETUP_COMPLETE', { sessionId, reconnect: reconnectAttempts });
                            logger.info('[WS] Gemini Live reconnected — client may continue', { sessionId, attempt: reconnectAttempts });
                        });

                        geminiLive.on('audio', (base64pcm24k) => {
                            debugLog('AUDIO_OUT', { bytes: base64pcm24k?.length || 0 });
                            sendRaw({
                                serverContent: {
                                    modelTurn: {
                                        parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: base64pcm24k } }],
                                    },
                                },
                            });
                        });

                        geminiLive.on('inputTranscript', (text) => {
                            debugLog('INPUT_TRANSCRIPT', { text });
                            appendTranscript({ role: 'user', content: text });
                            addMessage(sessionId, 'user', text);
                            turnStartTime = Date.now();
                            firstAudioSent = false;
                            sendEvent('transcript_final', { text });
                        });

                        geminiLive.on('outputTranscript', (text) => {
                            debugLog('OUTPUT_TRANSCRIPT', { text });
                            currentAiMessage = text;
                            appendTranscript({ role: 'ai', content: text });
                            addMessage(sessionId, 'assistant', text);
                            sendEvent('ai_transcript', { text });
                        });

                        geminiLive.on('interrupted', () => {
                            sendRaw({ serverContent: { interrupted: true } });
                            sendEvent('ai_interrupted', {});
                        });

                        geminiLive.on('turnComplete', () => {
                            sendRaw({ serverContent: { turnComplete: true } });
                            sendEvent('ai_final', { text: currentAiMessage });
                            currentAiMessage = '';
                            firstAudioSent = false;
                        });

                        geminiLive.on('error', (err) => {
                            debugLog('GEMINI_LIVE_ERROR', { sessionId, message: err?.message || String(err) });
                            sendEvent('error', { message: `Voice service error: ${err?.message || String(err)}` });
                        });

                        geminiLive.on('close', (info2) => {
                            debugLog('GEMINI_LIVE_CLOSE', { sessionId, ...(info2 || {}), reconnect: reconnectAttempts });
                            sendEvent('error', { message: 'Voice service disconnected.' });
                        });

                        // Backoff a bit before reconnecting to avoid tight loops.
                        await new Promise(r => setTimeout(r, 600 * reconnectAttempts));
                        geminiLive.connect().catch(err => {
                            debugLog('GEMINI_RECONNECT_CONNECT_FAILED', { sessionId, message: err?.message || String(err) });
                            sendEvent('error', { message: `Voice service unavailable: ${err?.message || String(err)}` });
                        });
                    });

                    geminiLive.connect().catch(err => {
                        logger.error('[WS] Gemini Live connect failed', err, { sessionId });
                        sendEvent('error', { message: 'Voice service unavailable. Check GCP credentials.' });
                        cleanup();
                        if (ws.readyState === 1) ws.close(1011, 'Service unavailable');
                    });

                } catch (err) {
                    logger.error('[WS] ❌ AUTH_ERROR', err, { sessionId });
                    sendEvent('error', { message: 'Authentication failed. Please log in again.' });
                    ws.close(1008, 'Auth Failed');
                }
                return;
            }

            // Must be authenticated before any further messages
            if (!authContext || !isClientReady) return;

            // ── 2. Explicit session end ────────────────────────────────────────
            if (message.type === 'end_session') {
                await endSession('Client requested end');
                return;
            }

            // ── 3. Audio relay: Gemini Live realtimeInput format ───────────────
            //    { realtimeInput: { mediaChunks: [{ mimeType, data }] } }
            if (message.realtimeInput?.mediaChunks) {
                if (typeof message.traceId === 'string') currentTraceId = message.traceId;

                for (const chunk of message.realtimeInput.mediaChunks) {
                    if (typeof chunk.data !== 'string' || chunk.data.length > MAX_AUDIO_CHUNK_BASE64_LENGTH) {
                        sendEvent('error', { message: 'Invalid audio payload size.' });
                        return;
                    }
                    if (geminiLive) {
                        geminiLive.sendAudio(chunk.data);
                        debugLog('AUDIO_RELAYED', { bytes: chunk.data.length });
                    }
                }
                return;
            }

            // ── 4. Legacy audio_chunk format (backwards compat during transition) ──
        } catch (err) {
            logger.error('[WS Error]', err, { sessionId, traceId: currentTraceId });
        }
    });

    // ─── Heartbeat ────────────────────────────────────────────────────────────

    ws.on('pong', () => { isAlive = true; });

    heartbeatTimer = setInterval(() => {
        if (ws.readyState !== 1) return;
        if (!isAlive) {
            logger.warn('[WS] Heartbeat missed — terminating stale connection', { sessionId });
            ws.terminate();
            return;
        }
        isAlive = false;
        ws.ping();
    }, HEARTBEAT_INTERVAL_MS);

    // ─── Socket close / error ─────────────────────────────────────────────────

    ws.on('close', () => {
        logger.info('[WS] Client disconnected', { sessionId });
        cleanup();
    });

    ws.on('error', (err) => {
        logger.error('[WS] Socket error', err, { sessionId });
        cleanup();
    });
}

module.exports = { setupInterviewWebSocket };
