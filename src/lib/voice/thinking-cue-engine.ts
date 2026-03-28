// ─────────────────────────────────────────────────────────────────────────────
// Thinking Cue Engine — Phase 6
//
// Emits a brief "thinking aloud" cue when AI processing takes longer than
// expected. Prevents awkward dead-silence during LLM/TTS latency spikes.
// Cues are played via window.speechSynthesis (zero network latency).
//
// Integration: start a timer when the user's turn ends. If the first AI audio
// chunk hasn't arrived within triggerDelayMs, call emit(). Cancel the timer
// when the first chunk arrives.
// ─────────────────────────────────────────────────────────────────────────────

export type CuePersonality = 'supportive' | 'neutral' | 'grilling';

const THINKING_CUES: Record<CuePersonality, string[]> = {
  supportive: ['Hmm...', 'Let me think about that...', 'Interesting...', 'Right, let me consider...'],
  neutral:    ['Hmm...', 'Let me think...', 'One moment...', 'Give me a second...'],
  grilling:   ['Hmm...', 'Let me consider that...', 'Noted. One second...'],
};
const DEFAULT_CUES = ['Hmm...', 'Let me think...', 'One moment...'];

// ─── ThinkingCueEngine ────────────────────────────────────────────────────────

export class ThinkingCueEngine {
  private lastCueMs       = 0;
  private cuesThisSession = 0;
  private pendingTimer: ReturnType<typeof setTimeout> | null = null;
  private fired           = false;

  private readonly triggerDelayMs: number;
  private readonly minIntervalMs:  number;
  private readonly maxPerSession:  number;

  constructor({
    triggerDelayMs = 250,    // emit if first AI chunk hasn't arrived after 250ms
    minIntervalMs  = 10_000, // one cue at most every 10s
    maxPerSession  = 8,
  } = {}) {
    this.triggerDelayMs = triggerDelayMs;
    this.minIntervalMs  = minIntervalMs;
    this.maxPerSession  = maxPerSession;
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Arm the thinking cue. If `onCue()` is not cancelled within `triggerDelayMs`,
   * the provided callback fires with the chosen cue phrase.
   *
   * @param personality  Interviewer personality
   * @param onCue        Callback with cue phrase to speak
   */
  arm(personality: CuePersonality | undefined, onCue: (cue: string) => void): void {
    this.cancel();
    this.fired = false;

    if (this.cuesThisSession >= this.maxPerSession) return;
    const now = Date.now();
    if (now - this.lastCueMs < this.minIntervalMs) return;

    this.pendingTimer = setTimeout(() => {
      this.pendingTimer = null;
      if (this.fired) return;
      this.fired = true;

      const cue = this._selectCue(personality);
      this.lastCueMs = Date.now();
      this.cuesThisSession++;
      onCue(cue);
    }, this.triggerDelayMs);
  }

  /** Cancel the pending cue (call when first AI audio chunk arrives). */
  cancel(): void {
    if (this.pendingTimer !== null) {
      clearTimeout(this.pendingTimer);
      this.pendingTimer = null;
    }
    this.fired = false;
  }

  destroy(): void {
    this.cancel();
  }

  // ── Private ────────────────────────────────────────────────────────────────

  private _selectCue(personality?: CuePersonality): string {
    const pool = personality
      ? (THINKING_CUES[personality] ?? DEFAULT_CUES)
      : DEFAULT_CUES;
    return pool[Math.floor(Math.random() * pool.length)];
  }
}

// ─── Browser TTS helper for thinking cues ─────────────────────────────────────

/**
 * Speak a thinking cue phrase via browser SpeechSynthesis.
 * Cancels any in-progress backchannel to avoid overlap.
 */
export function speakThinkingCue(cue: string, volume = 0.65): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  window.speechSynthesis.cancel();

  const utterance    = new SpeechSynthesisUtterance(cue);
  utterance.volume   = Math.max(0, Math.min(1, volume));
  utterance.rate     = 0.85;   // thoughtful pace
  utterance.pitch    = 1.0;
  utterance.lang     = 'en-US';

  window.speechSynthesis.speak(utterance);
}
