// ─────────────────────────────────────────────────────────────────────────────
// Turn Detection Engine
// Manages conversation turn state between user and AI.
// Implements VAD (Voice Activity Detection), barge-in, and silence debouncing.
//
// States:
//   user_speaking  → user is actively speaking
//   user_silent    → user stopped, within debounce window
//   ai_speaking    → AI TTS is playing
//   ai_interrupted → user spoke while AI was speaking (barge-in)
//
// Voice Interaction Optimizer rules:
//   - 800ms silence after user stops → send turn
//   - 1000ms min user speech before barge-in registers
//   - Graceful stop: finish current AI sentence before yielding
// ─────────────────────────────────────────────────────────────────────────────

export type TurnState =
  | 'user_speaking'
  | 'user_silent'
  | 'ai_speaking'
  | 'ai_interrupted';

export interface BargeinConfig {
  sensitivity: 'low' | 'medium' | 'high';
  /** ms of continuous user speech before barge-in is registered */
  minSpeakDurationMs: number;
  /** finish current AI audio chunk before yielding if true */
  gracefulStop: boolean;
  /** silence duration before finalizing user turn (ms) — overridden by adaptive mode */
  silenceDebounceMs: number;
  /**
   * Phase 9: Adaptive silence detection.
   * When true, silence debounce adjusts based on observed user speaking rate:
   *   fast speaker (>160 WPM)  → 600ms  (they finish thoughts quickly)
   *   medium speaker (80–160)  → 800ms  (default)
   *   slow speaker (<80 WPM)   → 1100ms (needs more time between phrases)
   */
  adaptiveSilence: boolean;
}

export interface TurnManagerEvents {
  onTurnStateChange: (state: TurnState) => void;
  onUserTurnComplete: (durationMs: number) => void;
  onAiInterrupted: () => void;
  onSilenceWarning: (silenceDurationMs: number) => void;
}

const DEFAULT_CONFIG: BargeinConfig = {
  sensitivity: 'medium',
  minSpeakDurationMs: 1000,
  gracefulStop: true,
  silenceDebounceMs: 800,
  adaptiveSilence: true,
};

// Adaptive silence debounce bounds (Phase 9)
const SILENCE_FAST_MS   = 600;   // >160 WPM
const SILENCE_MEDIUM_MS = 800;   // 80–160 WPM (default)
const SILENCE_SLOW_MS   = 1100;  // <80 WPM
const WPM_FAST_THRESHOLD = 160;
const WPM_SLOW_THRESHOLD  = 80;

// Silence escalation thresholds (from voice-interaction-optimizer skill)
const SILENCE_WARNING_3S  = 3_000;
const SILENCE_WARNING_8S  = 8_000;
const SILENCE_WARNING_15S = 15_000;

export class TurnManager {
  private state: TurnState = 'user_silent';
  private config: BargeinConfig;
  private events: TurnManagerEvents;

  private userSpeechStartMs = 0;
  private silenceStartMs    = 0;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private warningTimer: ReturnType<typeof setTimeout> | null = null;

  // Phase 9 / Phase 5: adaptive + dynamic silence tracking
  private recentTurnWords        = 0;
  private recentTurnDurationMs   = 0;
  private adaptiveSilenceDebounceMs = 800;

  // Phase 1: early-trigger signals from browser STT partial transcripts
  private lastCompletionLikelihood = 0;
  private lastSpeechConfidence     = 0;
  private earlyTriggerFired        = false;

  constructor(events: TurnManagerEvents, config: Partial<BargeinConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.events = events;
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /** Called by VAD when voice is detected in the audio stream */
  onVoiceStart(): void {
    const now = Date.now();

    if (this.state === 'ai_speaking') {
      // User speaking while AI is playing — potential barge-in
      this.userSpeechStartMs = now;
      // Barge-in handled in onVoiceActivity after minSpeakDurationMs
      return;
    }

    if (this.state === 'user_silent' || this.state === 'user_speaking') {
      this.userSpeechStartMs            = now;
      this.earlyTriggerFired            = false;  // Phase 1: reset for new turn
      this.lastCompletionLikelihood     = 0;
      this.lastSpeechConfidence         = 0;
      this._cancelSilenceTimer();
      this._cancelWarningTimers();
      this._setState('user_speaking');
    }
  }

  /** Called continuously while voice is detected (used for barge-in duration check) */
  onVoiceActivity(): void {
    if (this.state !== 'ai_speaking') return;

    const speakDuration = Date.now() - this.userSpeechStartMs;
    if (speakDuration >= this.config.minSpeakDurationMs) {
      this._triggerBargein();
    }
  }

  /**
   * Phase 1: Update completion signals from browser partial transcripts.
   * When likelihood exceeds threshold and user has spoken sufficiently, the
   * caller should call triggerEarlyEnd() to skip the silence debounce.
   *
   * @param likelihood  completionLikelihood from analyzePartialTranscript (0–1)
   * @param confidence  STT confidence (0–1), use 0 for interim results
   */
  updateCompletionSignal(likelihood: number, confidence: number): void {
    this.lastCompletionLikelihood = likelihood;
    this.lastSpeechConfidence     = confidence;
  }

  /**
   * Phase 1: Immediately fire onUserTurnComplete without waiting for silence.
   * Use when completionLikelihood > threshold from browser partial transcript.
   * Safe to call multiple times — only fires once per speaking turn.
   */
  triggerEarlyEnd(): void {
    if (this.state !== 'user_speaking' || this.earlyTriggerFired) return;
    this.earlyTriggerFired = true;
    this._cancelSilenceTimer();
    const durationMs = Date.now() - this.userSpeechStartMs;
    this._setState('user_silent');
    this.events.onUserTurnComplete(durationMs);
    this._startSilenceWarningTimers();
  }

  /**
   * Update adaptive silence debounce based on the transcribed turn text.
   * Call this after receiving the final STT transcript for a completed turn.
   * Phase 9: adjusts future silence debounce based on observed speaking rate.
   *
   * @param transcript  The final transcript text for the turn
   * @param durationMs  Duration of the speaking period in milliseconds
   */
  updateSpeakingRate(transcript: string, durationMs: number): void {
    if (!this.config.adaptiveSilence || durationMs < 100) return;

    const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount < 3) return; // Too short to be reliable

    // Exponential moving average to smooth out outliers
    this.recentTurnWords     = Math.round(this.recentTurnWords * 0.6 + wordCount * 0.4);
    this.recentTurnDurationMs = Math.round(this.recentTurnDurationMs * 0.6 + durationMs * 0.4);

    const wpm = (this.recentTurnWords / this.recentTurnDurationMs) * 60_000;

    this.adaptiveSilenceDebounceMs =
      wpm > WPM_FAST_THRESHOLD ? SILENCE_FAST_MS   :
      wpm < WPM_SLOW_THRESHOLD  ? SILENCE_SLOW_MS   :
                                  SILENCE_MEDIUM_MS;
  }

  /** Called by VAD when silence is detected */
  onSilenceStart(): void {
    if (this.state !== 'user_speaking') return;

    const now = Date.now();
    this.silenceStartMs = now;

    // Phase 5: dynamic silence formula using completion + confidence signals
    //   debounce = base(500) + (1-completionLikelihood)*500 + (1-speechConfidence)*300 - wpmBonus
    //   Clamped to 350–1200ms
    const debounce = this.config.adaptiveSilence
      ? this._computeDynamicDebounce()
      : this.config.silenceDebounceMs;

    // Debounce: only fire turn complete after sustained silence
    this._cancelSilenceTimer();
    this.silenceTimer = setTimeout(() => {
      if (this.state === 'user_speaking') {
        const durationMs = now - this.userSpeechStartMs;
        this._setState('user_silent');
        this.events.onUserTurnComplete(durationMs);
        this._startSilenceWarningTimers();
      }
    }, debounce);
  }

  /** Called when AI TTS audio starts playing */
  onAiSpeakStart(): void {
    this._cancelSilenceTimer();
    this._cancelWarningTimers();
    this._setState('ai_speaking');
  }

  /** Called when AI TTS audio finishes playing */
  onAiSpeakEnd(): void {
    if (this.state === 'ai_speaking') {
      this._setState('user_silent');
      this._startSilenceWarningTimers();
    }
  }

  /** Reset to idle/listening state */
  reset(): void {
    this._cancelSilenceTimer();
    this._cancelWarningTimers();
    this.userSpeechStartMs = 0;
    this.silenceStartMs    = 0;
    this._setState('user_silent');
  }

  getState(): TurnState {
    return this.state;
  }

  destroy(): void {
    this._cancelSilenceTimer();
    this._cancelWarningTimers();
  }

  // ── Private ────────────────────────────────────────────────────────────────

  /**
   * Phase 5: Dynamic silence debounce formula.
   *
   *   base = 500ms
   *   + (1 - completionLikelihood) * 500  →  0ms if certain, 500ms if unknown
   *   + (1 - speechConfidence)    * 300  →  0ms if confident, 300ms if unsure
   *   - wpmBonus (0–200ms based on speaking speed)
   *
   *   Clamped to 350–1200ms.
   */
  private _computeDynamicDebounce(): number {
    const cl   = Math.max(0, Math.min(1, this.lastCompletionLikelihood));
    const sc   = Math.max(0, Math.min(1, this.lastSpeechConfidence));

    // WPM bonus: fast speakers get shorter debounce (up to 200ms shorter)
    let wpmBonus = 0;
    if (this.recentTurnDurationMs > 0) {
      const wpm = (this.recentTurnWords / this.recentTurnDurationMs) * 60_000;
      wpmBonus  = wpm > WPM_FAST_THRESHOLD ? 200 : wpm < WPM_SLOW_THRESHOLD ? 0 : 100;
    }

    const raw = 500 + (1 - cl) * 500 + (1 - sc) * 300 - wpmBonus;
    return Math.round(Math.max(350, Math.min(1200, raw)));
  }

  private _triggerBargein(): void {
    if (this.state !== 'ai_speaking') return;
    this._setState('ai_interrupted');
    this.events.onAiInterrupted();
    // Transition to user_speaking
    this._setState('user_speaking');
  }

  private _setState(next: TurnState): void {
    if (this.state === next) return;
    this.state = next;
    this.events.onTurnStateChange(next);
  }

  private _cancelSilenceTimer(): void {
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
  }

  private _cancelWarningTimers(): void {
    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }
  }

  private _startSilenceWarningTimers(): void {
    this._cancelWarningTimers();
    const silenceStart = Date.now();

    const tick = () => {
      const elapsed = Date.now() - silenceStart;
      if (this.state !== 'user_silent') return;

      if (elapsed >= SILENCE_WARNING_3S) {
        this.events.onSilenceWarning(elapsed);
      }

      const nextTick =
        elapsed < SILENCE_WARNING_3S  ? SILENCE_WARNING_3S - elapsed :
        elapsed < SILENCE_WARNING_8S  ? SILENCE_WARNING_8S - elapsed :
        elapsed < SILENCE_WARNING_15S ? SILENCE_WARNING_15S - elapsed : null;

      if (nextTick !== null) {
        this.warningTimer = setTimeout(tick, nextTick);
      }
    };

    this.warningTimer = setTimeout(tick, SILENCE_WARNING_3S);
  }
}

// ─── Utility: build a TurnManager pre-wired to common events ─────────────────

export function createTurnManager(
  onTurnComplete: (ms: number) => void,
  onInterrupted: () => void,
  onStateChange?: (s: TurnState) => void,
  onSilenceWarning?: (ms: number) => void,
  config?: Partial<BargeinConfig>
): TurnManager {
  return new TurnManager(
    {
      onTurnStateChange: onStateChange ?? (() => {}),
      onUserTurnComplete: onTurnComplete,
      onAiInterrupted: onInterrupted,
      onSilenceWarning: onSilenceWarning ?? (() => {}),
    },
    config
  );
}
