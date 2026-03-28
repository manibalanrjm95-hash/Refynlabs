// ─────────────────────────────────────────────────────────────────────────────
// LiveKit Configuration
// Server-side (LIVEKIT_*) and client-side (NEXT_PUBLIC_LIVEKIT_*) settings.
// All secrets are loaded from environment — never hardcoded.
// ─────────────────────────────────────────────────────────────────────────────

export const LIVEKIT_CONFIG = {
  /** WebSocket URL for the LiveKit server (server-side, with credentials) */
  url: process.env.LIVEKIT_URL ?? '',
  /** Public WebSocket URL exposed to the browser */
  publicUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL ?? '',
  apiKey: process.env.LIVEKIT_API_KEY ?? '',
  apiSecret: process.env.LIVEKIT_API_SECRET ?? '',
} as const;

/** Room naming convention: `interview-{sessionId}` */
export function interviewRoomName(sessionId: string): string {
  return `interview-${sessionId}`;
}

/** Identity names inside a room */
export const LIVEKIT_IDENTITY = {
  candidate: (sessionId: string) => `candidate-${sessionId}`,
  aiAgent: (sessionId: string) => `refyn-agent-${sessionId}`,
  observer: (sessionId: string) => `observer-${sessionId}`,
} as const;

/** Token TTL for interview sessions (2 hours) */
export const TOKEN_TTL = '2h' as const;

/** Data channel topic constants */
export const LIVEKIT_TOPICS = {
  aiState: 'refyn.ai_state',
  aiAudio: 'refyn.ai_audio',
  transcript: 'refyn.transcript',
  interrupt: 'refyn.interrupt',
} as const;

export type AiInteractionState = 'listening' | 'thinking' | 'speaking' | 'interrupted';

export interface AiStatePayload {
  type: 'ai_state';
  state: AiInteractionState;
  sessionId: string;
  ts: number;
}

export interface AiAudioPayload {
  type: 'ai_audio';
  audio: string; // base64 LINEAR16
  sessionId: string;
  ts: number;
}

export interface TranscriptPayload {
  type: 'transcript';
  role: 'user' | 'ai';
  text: string;
  isFinal: boolean;
  sessionId: string;
  ts: number;
}
