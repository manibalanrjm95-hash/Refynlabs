'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

// Use `any` to avoid conflicts with differing SpeechRecognition typings across TS/DOM versions.
type BrowserSpeechRecognition = any;

// ─── Types ────────────────────────────────────────────────────────────────────

export type InterviewState =
    | 'idle'
    | 'connecting'
    | 'listening'       // mic open, waiting for speech
    | 'recording'       // user is speaking
    | 'processing'      // audio sent, waiting for server
    | 'ai-speaking'     // playing TTS audio response
    | 'error';

export interface TranscriptMessage {
    id: string;
    role: 'user' | 'ai';
    content: string;
    timestamp: Date;
    isFinal?: boolean;
}

interface UseInterviewReturn {
    state: InterviewState;
    transcript: TranscriptMessage[];
    volume: number;
    error: string | null;
    isMuted: boolean;
    connectionAttempts: number;
    isReady: boolean;
    isPaused: boolean;
    startInterview: () => Promise<void>;
    stopInterview: () => void;
    toggleMicrophone: () => void;
    togglePause: () => void;
    sendTextMessage: (text: string) => void;
}

// ─── Config ───────────────────────────────────────────────────────────────────

const VOICE_THRESHOLD      = 0.010;   // RMS level to consider as speech — lower = more sensitive to soft speech
const SILENCE_DURATION_MS  = 2800;    // Silence after speech before sending — 2.8s allows natural pauses between sentences
const MIN_SPEECH_MS        = 300;     // Minimum speech duration to be valid
const POLL_INTERVAL_MS     = 60;      // How often to sample volume

// ─── Helpers ──────────────────────────────────────────────────────────────────

function bestMimeType(): string {
    for (const mt of ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) {
        if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mt)) return mt;
    }
    return 'audio/webm';
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useInterview(sessionId?: string): UseInterviewReturn {

    const voiceServerUrl = process.env.NEXT_PUBLIC_VOICE_SERVER_URL || 'http://localhost:3001';

    // ── React state ────────────────────────────────────────────────────────────
    const [state, _setState]     = useState<InterviewState>('idle');
    const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
    const [volume, setVolume]    = useState(0);
    const [error, setError]      = useState<string | null>(null);
    const [isMuted, setIsMuted]  = useState(false);
    const [isReady, setIsReady]  = useState(false);

    // ── Refs ───────────────────────────────────────────────────────────────────
    const stateRef          = useRef<InterviewState>('idle');
    const isEndedRef        = useRef(false);
    const isMutedRef        = useRef(false);
    const blueprintRef      = useRef<unknown>(null);

    const streamRef         = useRef<MediaStream | null>(null);
    const audioCtxRef       = useRef<AudioContext | null>(null);
    const analyserRef       = useRef<AnalyserNode | null>(null);
    const mediaRecorderRef  = useRef<MediaRecorder | null>(null);
    const audioChunksRef    = useRef<Blob[]>([]);

    const isSpeakingRef         = useRef(false);
    const speechStartTimeRef    = useRef(0);
    const silenceStartTimeRef   = useRef(0);
    const silenceDetectRef      = useRef<ReturnType<typeof setInterval> | null>(null);
    const recognitionRef        = useRef<BrowserSpeechRecognition | null>(null);
    const useBrowserFallbackRef = useRef(false);
    const shouldRecognizeRef    = useRef(false);

    // ── Helpers ────────────────────────────────────────────────────────────────

    const setState = useCallback((s: InterviewState) => {
        stateRef.current = s;
        _setState(s);
    }, []);

    const addMessage = useCallback((role: 'user' | 'ai', content: string): string => {
        const id = Math.random().toString(36).slice(2, 9);
        setTranscript(prev => [...prev, { id, role, content, timestamp: new Date(), isFinal: true }]);
        return id;
    }, []);

    const stopSilenceDetection = useCallback(() => {
        if (silenceDetectRef.current) {
            clearInterval(silenceDetectRef.current);
            silenceDetectRef.current = null;
        }
    }, []);

    const speakWithBrowserTts = useCallback(async (text: string): Promise<void> => {
        return new Promise((resolve) => {
            if (typeof window === 'undefined' || !window.speechSynthesis || !text.trim()) {
                resolve();
                return;
            }

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 1;
            utterance.pitch = 1;
            utterance.onend = () => resolve();
            utterance.onerror = () => resolve();

            window.speechSynthesis.cancel();
            window.speechSynthesis.speak(utterance);
        });
    }, []);

    const stopBrowserRecognition = useCallback(() => {
        shouldRecognizeRef.current = false;
        recognitionRef.current?.stop();
    }, []);

    const startBrowserRecognition = useCallback(() => {
        if (!useBrowserFallbackRef.current || isEndedRef.current || isMutedRef.current) return;
        if (stateRef.current === 'processing' || stateRef.current === 'ai-speaking') return;

        const recognition = recognitionRef.current;
        if (!recognition) return;

        shouldRecognizeRef.current = true;
        try {
            recognition.start();
        } catch {
            // Ignore invalid-state errors when start is called while already active.
        }
    }, []);

    // ── Play base64 MP3 via AudioContext ───────────────────────────────────────

    const playAudio = useCallback(async (base64: string): Promise<void> => {
        return new Promise((resolve) => {
            const ctx = audioCtxRef.current;
            if (!ctx) { resolve(); return; }

            // Resume context if suspended (browser autoplay policy)
            const doPlay = () => {
                const binary = atob(base64);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

                ctx.decodeAudioData(bytes.buffer, (buffer) => {
                    const source = ctx.createBufferSource();
                    source.buffer = buffer;
                    source.connect(ctx.destination);
                    source.onended = () => resolve();
                    source.start();
                }, () => resolve());
            };

            if (ctx.state === 'suspended') {
                ctx.resume().then(doPlay).catch(() => resolve());
            } else {
                doPlay();
            }
        });
    }, []);

    const speakWithChirp = useCallback(async (text: string): Promise<void> => {
        if (!text.trim()) return;

        try {
            const res = await fetch('/api/interview/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text }),
            });

            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.audio) {
                throw new Error(data?.error || 'Failed to synthesize speech.');
            }

            await playAudio(data.audio);
        } catch {
            await speakWithBrowserTts(text);
        }
    }, [playAudio, speakWithBrowserTts]);

    const sendChatTurn = useCallback(async (text: string, isStart = false) => {
        if (isEndedRef.current) return;

        setState('processing');

        try {
            const history = transcript
                .filter(message => message.isFinal)
                .map(message => ({
                    role: message.role === 'ai' ? 'model' : 'user',
                    content: message.content,
                }));

            const res = await fetch('/api/interview/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: sessionId || 'default',
                    message: isStart ? '__START_INTERVIEW__' : text,
                    history,
                    blueprint: blueprintRef.current || null,
                }),
            });

            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.response) {
                throw new Error(data?.error || 'Failed to generate interview response.');
            }

            addMessage('ai', data.response);
            setState('ai-speaking');
            await speakWithChirp(data.response);

            if (!isEndedRef.current) setState('listening');
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to generate interview response.';
            setError(message);
            setState('error');
        }
    }, [addMessage, sessionId, setState, speakWithChirp, transcript]);

    // ── Send collected audio to server ────────────────────────────────────────

    const sendAudioTurn = useCallback(async (chunks: Blob[], mimeType: string) => {
        if (isEndedRef.current) return;
        if (chunks.length === 0) { setState('listening'); return; }

        setState('processing');

        const audioBlob = new Blob(chunks, { type: mimeType });
        const arrayBuffer = await audioBlob.arrayBuffer();

        try {
            const res = await fetch(`${voiceServerUrl}/voice/process`, {
                method: 'POST',
                headers: {
                    'Content-Type': mimeType,
                    'x-session-id': sessionId || 'default',
                },
                body: arrayBuffer,
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({ error: 'Server error' }));
                console.error('[Voice] Process error:', err);
                if (!isEndedRef.current) setState('listening');
                return;
            }

            const data = await res.json();

            if (data.sttFailed || !data.userText) {
                // No speech detected — go back to listening silently
                if (!isEndedRef.current) setState('listening');
                return;
            }

            if (data.userText) addMessage('user', data.userText);

            if (data.text) addMessage('ai', data.text);

            if (data.audio && !isEndedRef.current) {
                setState('ai-speaking');
                await playAudio(data.audio);
            }

            if (!isEndedRef.current) setState('listening');

        } catch (err) {
            console.error('[Voice] Fetch failed:', err);
            if (useBrowserFallbackRef.current) {
                if (!isEndedRef.current) setState('listening');
                return;
            }
            setError('Voice server is unavailable. Start the app with `npm run dev`, or use a browser that supports speech recognition fallback.');
            setState('error');
        }
    }, [voiceServerUrl, sessionId, addMessage, playAudio, setState]);

    // ── Silence detection loop ─────────────────────────────────────────────────

    const startSilenceDetection = useCallback((_mimeType: string) => {
        stopSilenceDetection();

        isSpeakingRef.current      = false;
        speechStartTimeRef.current = 0;
        silenceStartTimeRef.current = 0;

        silenceDetectRef.current = setInterval(() => {
            if (isEndedRef.current) { stopSilenceDetection(); return; }

            const analyser = analyserRef.current;
            if (!analyser) return;

            // Skip detection while AI is playing or processing
            const s = stateRef.current;
            if (s === 'processing' || s === 'ai-speaking') return;

            // Compute RMS volume
            const data = new Float32Array(analyser.fftSize);
            analyser.getFloatTimeDomainData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
            const rms = Math.sqrt(sum / data.length);
            if (!isMutedRef.current) setVolume(Math.min(1, rms * 12));

            const now = Date.now();
            const isSpeech = rms > VOICE_THRESHOLD;

            if (isSpeech) {
                if (!isSpeakingRef.current) {
                    // Speech just started
                    isSpeakingRef.current    = true;
                    speechStartTimeRef.current  = now;
                    silenceStartTimeRef.current = 0;

                    // Start fresh recording
                    audioChunksRef.current = [];
                    const mr = mediaRecorderRef.current;
                    if (mr && mr.state === 'inactive') {
                        mr.start();
                        setState('recording');
                    }
                }
            } else {
                if (isSpeakingRef.current) {
                    if (silenceStartTimeRef.current === 0) {
                        silenceStartTimeRef.current = now;
                    }

                    const silenceDuration = now - silenceStartTimeRef.current;
                    const speechDuration  = silenceStartTimeRef.current - speechStartTimeRef.current;

                    if (silenceDuration >= SILENCE_DURATION_MS) {
                        // Silence long enough — end this turn
                        isSpeakingRef.current = false;
                        silenceStartTimeRef.current = 0;
                        setState('listening');

                        const mr = mediaRecorderRef.current;
                        if (mr && mr.state === 'recording') {
                            mr.stop(); // triggers ondataavailable flush + onstop
                        }

                        if (speechDuration < MIN_SPEECH_MS) {
                            // Too short — discard
                            audioChunksRef.current = [];
                        }
                    }
                } else {
                    // Idle listening
                    if (stateRef.current === 'recording') setState('listening');
                }
            }
        }, POLL_INTERVAL_MS);
    }, [stopSilenceDetection, setState]);

    // ── startInterview ────────────────────────────────────────────────────────

    const startInterview = useCallback(async () => {
        if (stateRef.current !== 'idle' && stateRef.current !== 'error') return;

        isEndedRef.current = false;
        useBrowserFallbackRef.current = false;
        shouldRecognizeRef.current = false;
        setTranscript([]);
        setError(null);
        setState('connecting');

        // Microphone
        let stream: MediaStream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            streamRef.current = stream;
        } catch {
            setError('Microphone access denied. Please allow microphone access and try again.');
            setState('error');
            return;
        }

        // AudioContext + Analyser
        try {
            const ctx = new AudioContext();
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 2048;
            analyser.smoothingTimeConstant = 0.25;
            ctx.createMediaStreamSource(stream).connect(analyser);
            audioCtxRef.current = ctx;
            analyserRef.current = analyser;
        } catch {
            setError('AudioContext is not supported in this browser.');
            setState('error');
            return;
        }

        // MediaRecorder — NOT started yet; silence detection starts it
        const mimeType = bestMimeType();
        const mr = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = mr;

        mr.ondataavailable = (e: BlobEvent) => {
            if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };

        mr.onstop = () => {
            const chunks = [...audioChunksRef.current];
            audioChunksRef.current = [];
            if (chunks.length > 0 && !isEndedRef.current) {
                sendAudioTurn(chunks, mimeType);
            }
        };

        // Call /voice/start to get the opening greeting
        try {
            const res = await fetch(`${voiceServerUrl}/voice/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: sessionId || 'default',
                    blueprint: blueprintRef.current || null,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                if (data.text) addMessage('ai', data.text);
                if (data.audio) {
                    setState('ai-speaking');
                    await playAudio(data.audio);
                }
                useBrowserFallbackRef.current = false;
            }
        } catch {
            const SpeechRecognitionApi =
                typeof window !== 'undefined'
                    ? window.SpeechRecognition || window.webkitSpeechRecognition
                    : undefined;

            if (!SpeechRecognitionApi) {
                setError('Voice server is unavailable, and this browser does not support speech recognition fallback.');
                setState('error');
                return;
            }

            useBrowserFallbackRef.current = true;

            const recognition: any = new SpeechRecognitionApi();
            recognition.continuous = false;
            recognition.interimResults = false;
            recognition.lang = 'en-US';
            recognition.onstart = () => {
                if (!isEndedRef.current && stateRef.current !== 'processing' && stateRef.current !== 'ai-speaking') {
                    setState('recording');
                }
            };
            recognition.onresult = (event: any) => {
                const finalText = Array.from({ length: event.results.length })
                    .map((_, index) => event.results[index])
                    .filter(result => result.isFinal)
                    .map(result => result[0]?.transcript?.trim() || '')
                    .join(' ')
                    .trim();

                if (!finalText || isEndedRef.current) {
                    if (!isEndedRef.current) setState('listening');
                    return;
                }

                addMessage('user', finalText);
                void sendChatTurn(finalText, false);
            };
            recognition.onerror = (event: any) => {
                if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                    setError('Microphone or speech recognition permission was denied.');
                    setState('error');
                    return;
                }

                if (!isEndedRef.current && stateRef.current !== 'processing' && stateRef.current !== 'ai-speaking') {
                    setState('listening');
                }
            };
            recognition.onend = () => {
                if (
                    shouldRecognizeRef.current &&
                    !isEndedRef.current &&
                    !isMutedRef.current &&
                    stateRef.current === 'listening'
                ) {
                    startBrowserRecognition();
                }
            };
            recognitionRef.current = recognition;

            await sendChatTurn('', true);
        }

        if (!isEndedRef.current) {
            setState('listening');
            if (useBrowserFallbackRef.current) {
                startBrowserRecognition();
            } else {
                startSilenceDetection(mimeType);
            }
        }

    }, [sessionId, voiceServerUrl, setState, addMessage, playAudio, startSilenceDetection, sendAudioTurn, sendChatTurn, startBrowserRecognition]);

    // ── stopInterview ─────────────────────────────────────────────────────────

    const stopInterview = useCallback(() => {
        isEndedRef.current = true;
        stopSilenceDetection();
        stopBrowserRecognition();
        setState('idle');

        if (mediaRecorderRef.current?.state !== 'inactive') {
            mediaRecorderRef.current?.stop();
        }
        streamRef.current?.getTracks().forEach(t => t.stop());
        audioCtxRef.current?.close().catch(() => { });
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }

        mediaRecorderRef.current = null;
        streamRef.current        = null;
        audioCtxRef.current      = null;
        analyserRef.current      = null;
        audioChunksRef.current   = [];
        isSpeakingRef.current    = false;
        recognitionRef.current   = null;
        useBrowserFallbackRef.current = false;

        setVolume(0);
        setTranscript(prev => {
            try { localStorage.setItem('refyn_transcript', JSON.stringify(prev)); } catch { }
            return prev;
        });
    }, [setState, stopBrowserRecognition, stopSilenceDetection]);

    // ── toggleMicrophone ──────────────────────────────────────────────────────

    const toggleMicrophone = useCallback(() => {
        setIsMuted(prev => {
            const next = !prev;
            isMutedRef.current = next;
            streamRef.current?.getAudioTracks().forEach(t => { t.enabled = !next; });
            if (useBrowserFallbackRef.current) {
                if (next) {
                    stopBrowserRecognition();
                } else if (stateRef.current === 'listening') {
                    startBrowserRecognition();
                }
            }
            return next;
        });
    }, [startBrowserRecognition, stopBrowserRecognition]);

    // ── sendTextMessage ───────────────────────────────────────────────────────

    const sendTextMessage = useCallback((_text: string) => {
        // Not implemented for HTTP pipeline — text input not supported by voice server
    }, []);

    // ── Mount: load blueprint ─────────────────────────────────────────────────

    useEffect(() => {
        if (sessionId) {
            try {
                const raw = localStorage.getItem(`blueprint_${sessionId}`);
                if (raw) blueprintRef.current = JSON.parse(raw);
            } catch { }
        }
        setIsReady(true);
    }, [sessionId]);

    // ── Cleanup on unmount ────────────────────────────────────────────────────

    useEffect(() => {
        return () => { stopInterview(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return {
        state, transcript, volume, error, isMuted,
        isPaused: false,
        togglePause: () => { },
        connectionAttempts: 0, isReady,
        startInterview, stopInterview, toggleMicrophone, sendTextMessage,
    };
}
