// ─────────────────────────────────────────────────────────────────────────────
// Backchannel Engine — Phase 2
//
// Emits short listening-acknowledgment phrases while the user is speaking.
// These are spoken at low volume to signal active engagement without disrupting
// the user's train of thought. Behavior is personality-aware and self-throttled.
//
// Integration: call evaluate() on every VAD tick (50ms). When shouldEmit is
// true, play the phrase via window.speechSynthesis at the given volume — this
// uses the browser's built-in synthesis so it has zero network latency.
// ─────────────────────────────────────────────────────────────────────────────

export type InterviewerPersonality = 'supportive' | 'neutral' | 'grilling';

// Phrases per personality — deliberately short and natural
const BACKCHANNEL_PHRASES: Record<InterviewerPersonality, string[]> = {
  supportive: ['Got it.', 'I see.', 'Right.', 'Mm-hmm.', 'Makes sense.', 'Interesting.'],
  neutral:    ['Got it.', 'Right.', 'I see.', 'Okay.', 'Mm-hmm.'],
  grilling:   ['Right.', 'I see.', 'Go on.', 'Okay.', 'Noted.'],
};
const DEFAULT_PHRASES = ['Got it.', 'Right.', 'I see.', 'Mm-hmm.', 'Makes sense.'];

export interface BackchannelDecision {
  shouldEmit: boolean;
  phrase: string;
  /** Normalised 0–1 gain, typically 0.25–0.4 so it's non-intrusive */
  volume: number;
}

export interface BackchannelContext {
  personality?: InterviewerPersonality;
  tone?: 'warm' | 'neutral' | 'direct';
}

// ─── BackchannelEngine ────────────────────────────────────────────────────────

export class BackchannelEngine {
  private lastEmitMs      = 0;
  private recentPhrases   = new Set<string>();
  private totalEmissions  = 0;
  private turnEmissions   = 0;

  private readonly minIntervalMs: number;
  private readonly maxIntervalMs: number;
  private readonly maxPerTurn: number;
  private readonly maxPerSession: number;
  private readonly volume: number;

  constructor({
    minIntervalMs  = 3_500,   // at least 3.5s between backchannels
    maxIntervalMs  = 6_000,   // probability increases toward this ceiling
    maxPerTurn     = 2,       // ≤2 backchannels per user speech turn
    maxPerSession  = 25,
    volume         = 0.3,
  } = {}) {
    this.minIntervalMs  = minIntervalMs;
    this.maxIntervalMs  = maxIntervalMs;
    this.maxPerTurn     = maxPerTurn;
    this.maxPerSession  = maxPerSession;
    this.volume         = volume;
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Evaluate whether a backchannel should be emitted this tick.
   *
   * @param speakingDurationMs  How long user has been speaking in this turn
   * @param personality         Interviewer personality
   */
  evaluate(speakingDurationMs: number, context?: BackchannelContext): BackchannelDecision {
    const noop: BackchannelDecision = { shouldEmit: false, phrase: '', volume: 0 };

    // User must have spoken ≥2s before first backchannel
    if (speakingDurationMs < 2_000)              return noop;
    if (this.turnEmissions  >= this.maxPerTurn)  return noop;
    if (this.totalEmissions >= this.maxPerSession) return noop;

    const now           = Date.now();
    const timeSinceLast = now - this.lastEmitMs;

    if (timeSinceLast < this.minIntervalMs) return noop;

    // Ramp-up probability: 0% at minInterval, 70% at maxInterval
    const ramp = Math.min(1, (timeSinceLast - this.minIntervalMs) / (this.maxIntervalMs - this.minIntervalMs));
    if (Math.random() > ramp * 0.7) return noop;

    const phrase = this._selectPhrase(context);
    const volume =
      context?.tone === 'warm' ? Math.min(0.4, this.volume + 0.05) :
      context?.tone === 'direct' ? Math.max(0.22, this.volume - 0.05) :
      this.volume;
    return { shouldEmit: true, phrase, volume };
  }

  /** Call after the phrase has been emitted. */
  recordEmission(): void {
    this.lastEmitMs   = Date.now();
    this.totalEmissions++;
    this.turnEmissions++;
  }

  /** Reset turn-level state when user turn ends or AI starts speaking. */
  resetTurn(): void {
    this.turnEmissions = 0;
    this.recentPhrases.clear();
  }

  get totalCount(): number { return this.totalEmissions; }

  // ── Private ────────────────────────────────────────────────────────────────

  private _selectPhrase(context?: BackchannelContext): string {
    const personality = context?.personality;
    let pool = personality
      ? (BACKCHANNEL_PHRASES[personality] ?? DEFAULT_PHRASES)
      : DEFAULT_PHRASES;

    if (context?.tone === 'warm') {
      pool = personality === 'grilling'
        ? ['Right.', 'Go on.']
        : ['Got it, that makes sense.', 'I see, go on.', 'Right, that tracks.'];
    } else if (context?.tone === 'direct') {
      pool = personality === 'supportive'
        ? ['Right.', 'Understood.']
        : ['Right.', 'Go on.', 'Noted.'];
    }

    const available = pool.filter(p => !this.recentPhrases.has(p));
    const candidates = available.length > 0 ? available : pool;
    const phrase = candidates[Math.floor(Math.random() * candidates.length)];

    this.recentPhrases.add(phrase);
    if (this.recentPhrases.size > 2) {
      const [oldest] = this.recentPhrases;
      this.recentPhrases.delete(oldest);
    }
    return phrase;
  }
}

// ─── Browser TTS helper for backchannels ──────────────────────────────────────

/**
 * Speak a backchannel phrase using the browser's built-in SpeechSynthesis.
 * Zero network latency — suitable for real-time acknowledgment.
 * Returns immediately; audio plays asynchronously.
 */
export function speakBackchannel(phrase: string, volume: number = 0.3): void {
  if (typeof window === 'undefined' || !window.speechSynthesis) return;

  // Cancel any ongoing backchannel (shouldn't overlap)
  window.speechSynthesis.cancel();

  const utterance          = new SpeechSynthesisUtterance(phrase);
  utterance.volume         = Math.max(0, Math.min(1, volume));
  utterance.rate           = 0.9;   // slightly slower for natural feel
  utterance.pitch          = 1.05;  // slightly warm
  utterance.lang           = 'en-US';

  window.speechSynthesis.speak(utterance);
}
