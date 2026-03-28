'use strict';

/**
 * GeminiLiveClient — direct WebSocket connection to Gemini Live (BidiGenerateContent).
 *
 * Uses the AI Studio REST/WebSocket API with GEMINI_API_KEY — no Vertex AI,
 * no service-account auth, no SDK version surprises.
 *
 * Events emitted:
 *   'setupComplete'    — session opened and ready to receive audio
 *   'audio'            — base64 PCM 24 kHz chunk from the model
 *   'inputTranscript'  — string: user speech transcription
 *   'outputTranscript' — string: AI response transcription (full, on turnComplete)
 *   'interrupted'      — barge-in: AI generation stopped
 *   'turnComplete'     — AI turn finished
 *   'error'            — Error object
 *   'close'            — session closed unexpectedly
 */

const EventEmitter = require('events');
const WebSocket    = require('ws');
const { logger }   = require('../lib/logger');
const { emitTrace } = require('../debug/trace');

// Model must be a Gemini Live model available on AI Studio (generativelanguage.googleapis.com)
// gemini-2.0-flash-live-preview-04-09 is Vertex AI ONLY — do not use with API key.
const LIVE_MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-3.1-flash-live-preview';
const LIVE_API_URL = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

const ALLOWED_START_SENS = new Set(['START_SENSITIVITY_LOW', 'START_SENSITIVITY_HIGH']);
const ALLOWED_END_SENS = new Set(['END_SENSITIVITY_LOW', 'END_SENSITIVITY_HIGH']);

class GeminiLiveClient extends EventEmitter {
    /**
     * @param {object} opts
     * @param {string} [opts.systemPrompt]
     * @param {string} [opts.voiceName]   — default: Aoede
     * @param {string} [opts.traceId]
     */
    constructor(opts = {}) {
        super();
        this.systemPrompt = opts.systemPrompt || '';
        this.voiceName    = opts.voiceName    || 'Aoede';
        this.traceId      = opts.traceId      || null;
        this.silenceDurationMs = Number(opts.silenceDurationMs ?? 1500);
        this.prefixPaddingMs = Number(opts.prefixPaddingMs ?? 100);
        this.startOfSpeechSensitivity = opts.startOfSpeechSensitivity || 'START_SENSITIVITY_HIGH';
        // END_SENSITIVITY_LOW = wait longer before cutting user off (prevents premature interruptions).
        this.endOfSpeechSensitivity = opts.endOfSpeechSensitivity || 'END_SENSITIVITY_LOW';

        this._ws = null;
        this.isReady = false;
        this._outputTranscriptBuffer = '';
        this._keepAliveTimer = null;

        this._apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
        if (!this._apiKey) throw new Error('GEMINI_API_KEY is required for Gemini Live');
    }

    // ─── Public API ────────────────────────────────────────────────────────────

    /**
     * Open the Gemini Live session.
     * Resolves when setupComplete is received from the API.
     */
    connect() {
        return new Promise((resolve, reject) => {
            const url = `${LIVE_API_URL}?key=${this._apiKey}`;
            this._ws = new WebSocket(url, { perMessageDeflate: false });

            const setupTimeout = setTimeout(() => {
                if (this.isReady) return;
                try { this._ws?.close(1011, 'setup timeout'); } catch { /* ignore */ }
                const err = new Error('Gemini Live setupComplete timeout (check GEMINI_LIVE_MODEL + API key)');
                this.emit('error', err);
                reject(err);
            }, 15000);

            // ── WebSocket opened → send setup ──────────────────────────────────
            this._ws.on('open', () => {
                logger.info('[GeminiLive] WS open — sending setup', { traceId: this.traceId });

                // Keepalive ping: prevents idle disconnects during long pauses.
                this._keepAliveTimer = setInterval(() => {
                    try {
                        if (this._ws && this._ws.readyState === WebSocket.OPEN) {
                            this._ws.ping();
                        }
                    } catch { /* ignore */ }
                }, 25000);

                const setup = {
                    setup: {
                        model: `models/${LIVE_MODEL}`,
                        generationConfig: {
                            responseModalities: ['AUDIO'],
                            speechConfig: {
                                voiceConfig: {
                                    prebuiltVoiceConfig: { voiceName: this.voiceName },
                                },
                            },
                        },
                        realtimeInputConfig: {
                            automaticActivityDetection: {
                                disabled: false,
                                prefixPaddingMs: this.prefixPaddingMs,
                                silenceDurationMs: this.silenceDurationMs,
                            },
                        },
                        inputAudioTranscription:  {},
                        outputAudioTranscription: {},
                    },
                };

                const aad = setup.setup.realtimeInputConfig.automaticActivityDetection;
                if (ALLOWED_START_SENS.has(this.startOfSpeechSensitivity)) {
                    aad.startOfSpeechSensitivity = this.startOfSpeechSensitivity;
                }
                if (ALLOWED_END_SENS.has(this.endOfSpeechSensitivity)) {
                    aad.endOfSpeechSensitivity = this.endOfSpeechSensitivity;
                }

                if (this.systemPrompt) {
                    setup.setup.systemInstruction = {
                        parts: [{ text: this.systemPrompt }],
                    };
                }

                this._ws.send(JSON.stringify(setup));
            });

            // ── Incoming messages ──────────────────────────────────────────────
            this._ws.on('message', (raw) => {
                let msg;
                try { msg = JSON.parse(raw.toString()); } catch { return; }

                // setupComplete → session ready
                if (msg.setupComplete != null) {
                    clearTimeout(setupTimeout);
                    this.isReady = true;
                    logger.info('[GeminiLive] Setup complete', { traceId: this.traceId });
                    if (this.traceId) {
                        emitTrace('info', this.traceId, '✅ GEMINI_LIVE_READY', { event: 'GEMINI_LIVE_READY' });
                    }
                    this.emit('setupComplete');
                    if (this.traceId) {
                        emitTrace('info', this.traceId, '🚀 GEMINI_LIVE_CONNECTED', {
                            event: 'GEMINI_LIVE_CONNECTED',
                            model: LIVE_MODEL,
                            voice: this.voiceName,
                        });
                    }
                    resolve();
                    return;
                }

                this._handleMessage(msg);
            });

            // ── Errors ────────────────────────────────────────────────────────
            this._ws.on('error', (err) => {
                clearTimeout(setupTimeout);
                if (this._keepAliveTimer) { clearInterval(this._keepAliveTimer); this._keepAliveTimer = null; }
                logger.error('[GeminiLive] WS error', err, { traceId: this.traceId });
                this.emit('error', err);
                reject(err);
            });

            // ── Close ─────────────────────────────────────────────────────────
            this._ws.on('close', (code, reason) => {
                clearTimeout(setupTimeout);
                if (this._keepAliveTimer) { clearInterval(this._keepAliveTimer); this._keepAliveTimer = null; }
                this.isReady = false;
                const reasonText = reason?.toString?.() || '';
                logger.info(`[GeminiLive] Session closed: ${code} ${reasonText}`, { traceId: this.traceId });
                if (code !== 1000) {
                    this.emit('close', { code, reason: reasonText });
                }
            });
        });
    }

    /**
     * Send base64-encoded PCM 16 kHz audio chunk to the model.
     * @param {string} base64pcm
     */
    sendAudio(base64pcm) {
        if (this._ws && this.isReady && this._ws.readyState === WebSocket.OPEN) {
            this._ws.send(JSON.stringify({
                realtimeInput: {
                    // gemini-3.1-flash-live-preview requires `audio` (not deprecated mediaChunks).
                    // Sending mediaChunks causes immediate close 1007 on this model.
                    audio: { data: base64pcm, mimeType: 'audio/pcm;rate=16000' },
                },
            }));
        }
    }

    /**
     * Close the session gracefully.
     */
    disconnect() {
        this.isReady = false;
        if (this._keepAliveTimer) { clearInterval(this._keepAliveTimer); this._keepAliveTimer = null; }
        if (this._ws) {
            try { this._ws.close(1000); } catch { /* ignore */ }
            this._ws = null;
        }
    }

    // ─── Private ───────────────────────────────────────────────────────────────

    _handleMessage(msg) {
        const sc = msg.serverContent;
        if (!sc) return;

        if (sc.interrupted) {
            this.emit('interrupted');
        }

        const parts = sc.modelTurn?.parts;
        if (parts) {
            for (const part of parts) {
                if (part?.inlineData?.data) {
                    this.emit('audio', part.inlineData.data);
                }
            }
        }

        if (sc.inputTranscription?.text) {
            this.emit('inputTranscript', sc.inputTranscription.text.trim());
        }

        if (sc.outputTranscription?.text) {
            this._outputTranscriptBuffer += sc.outputTranscription.text;
        }

        if (sc.turnComplete) {
            const fullText = this._outputTranscriptBuffer.trim();
            this._outputTranscriptBuffer = '';
            if (fullText) this.emit('outputTranscript', fullText);
            this.emit('turnComplete');
        }
    }
}

module.exports = GeminiLiveClient;
