'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/lib/firebase/client';

export type InterviewState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'recording'
  | 'processing'
  | 'ai-speaking'
  | 'error';

export interface TranscriptMessage {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: Date;
  isFinal?: boolean;
}

interface UseGeminiLiveReturn {
  state: InterviewState;
  aiState: string;
  transcript: TranscriptMessage[];
  volume: number;
  error: string | null;
  isMuted: boolean;
  isPaused: boolean;
  isReady: boolean;
  connectionAttempts: number;
  startInterview: () => Promise<void>;
  stopInterview: () => void;
  toggleMicrophone: () => void;
  togglePause: () => void;
  sendTextMessage: (text: string) => void;
}

export function useGeminiLive(sessionId: string): UseGeminiLiveReturn {
  const [state, setState] = useState<InterviewState>('idle');
  const [aiState, setAiState] = useState<string>('listening');
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [volume, setVolume] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isReady, setIsReady] = useState(false);
  
  const voiceApiRef = useRef<any>(null);

  const getAuthToken = useCallback(async (): Promise<string> => {
    if (auth.currentUser) return auth.currentUser.getIdToken();

    const token = await new Promise<string | null>((resolve) => {
      const timeout = window.setTimeout(() => resolve(null), 2500);
      const unsub = onAuthStateChanged(auth, async (user) => {
        window.clearTimeout(timeout);
        unsub();
        if (!user) return resolve(null);
        try {
          resolve(await user.getIdToken());
        } catch {
          resolve(null);
        }
      });
    });

    if (!token) {
      // Dev-only fallback: keep voice pipeline testable without auth during local iteration.
      if (process.env.NODE_ENV !== 'production') return 'mock_dev_token_12345';
      throw new Error('Not authenticated. Please sign in and try again.');
    }

    return token;
  }, []);

  useEffect(() => {
    import('@/lib/voice-core/voice').then((mod) => {
      voiceApiRef.current = mod;
      setIsReady(true);
    });
  }, []);

  const handleResponse = useCallback((msg: any) => {
    if (msg?.type === 'error') {
      setError(typeof msg.message === 'string' ? msg.message : 'Voice pipeline error.');
      setState('error');
      return;
    }

    // Server emits explicit transcript events; serverContent is mostly AUDIO.
    if (msg?.type === 'transcript_final' && typeof msg.text === 'string') {
      setTranscript((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).slice(2, 9),
          role: 'user',
          content: msg.text,
          timestamp: new Date(),
          isFinal: true,
        },
      ]);
      return;
    }

    if (msg?.type === 'ai_final' && typeof msg.text === 'string') {
      setTranscript((prev) => [
        ...prev,
        {
          id: Math.random().toString(36).slice(2, 9),
          role: 'ai',
          content: msg.text,
          timestamp: new Date(),
          isFinal: true,
        },
      ]);
      return;
    }

    if (msg?.serverContent?.interrupted) {
      setAiState('interrupted');
    }
  }, []);

  const startInterview = useCallback(async () => {
    if (!voiceApiRef.current) return;

    try {
      setState('connecting');
      setError(null);

      const wsUrl = process.env.NEXT_PUBLIC_WS_URL || `ws://${window.location.hostname}:3101`;
      const token = await getAuthToken();
      
      // Load blueprint saved by the wizard (blueprint_${sessionId} in localStorage)
      let blueprint: Record<string, unknown> | null = null;
      if (sessionId) {
        try {
          const raw = localStorage.getItem(`blueprint_${sessionId}`);
          if (raw) blueprint = JSON.parse(raw);
        } catch { /* ignore parse errors */ }
      }

      const authConfig = {
        token,
        sessionId: sessionId || `session_${Date.now()}`,
        blueprint,
        traceId: `trace_${Date.now()}`,
      };

      // Register callback for transcriptions
      voiceApiRef.current.onVoiceResponse(handleResponse);

      await voiceApiRef.current.startVoiceSession(wsUrl, 'interview', authConfig);
      
      setState('listening');
    } catch (err) {
      console.error('Gemini Live start error:', err);
      setError(err instanceof Error ? err.message : 'Failed to connect to Gemini Live relay.');
      setState('error');
    }
  }, [getAuthToken, handleResponse, sessionId]);

  const stopInterview = useCallback(() => {
    if (voiceApiRef.current) {
      voiceApiRef.current.stopVoiceSession();
    }
    setState('idle');
  }, []);

  const toggleMicrophone = useCallback(() => {
    // voice.js doesn't have an explicit mute, but we can implement it by not sending chunks
    // For now, just toggle the UI state
    setIsMuted((prev) => !prev);
  }, []);

  return {
    state,
    aiState,
    transcript,
    volume,
    error,
    isMuted,
    isPaused: false,
    isReady,
    connectionAttempts: 0,
    startInterview,
    stopInterview,
    toggleMicrophone,
    togglePause: () => {},
    sendTextMessage: () => {},
  };
}
