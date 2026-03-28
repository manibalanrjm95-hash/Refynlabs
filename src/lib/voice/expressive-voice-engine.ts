// ─────────────────────────────────────────────────────────────────────────────
// Expressive Voice Engine
// Transforms plain AI interviewer text into expressive speech with:
//   - Natural pause markers
//   - Intonation control
//   - Sentence-level pacing
//   - Emotion/tone markers
//
// Output is used client-side to enhance spoken delivery and server-side
// to annotate the SSML sent to Google Cloud TTS.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Types ────────────────────────────────────────────────────────────────────

export type EmotionTone =
  | "neutral"
  | "warm"         // positive/encouraging
  | "direct"       // challenge or push-back
  | "curious"      // probing question
  | "analytical";  // technical question

export interface VoiceAnnotation {
  text: string;               // cleaned plain text
  ssml: string;               // SSML with prosody, breaks, emphasis
  emotionTone: EmotionTone;
  toneProfile?: {
    energy: 'low' | 'medium' | 'high';
    warmth: 'low' | 'medium' | 'high';
    assertiveness: 'low' | 'medium' | 'high';
  };
  pauseMs: number;            // suggested leading pause before speaking (0 = none)
  estimatedDurationMs: number; // rough estimate for UI state transitions
}

export interface VoiceAnnotationOptions {
  emotionTone?: EmotionTone;
  toneProfile?: VoiceAnnotation['toneProfile'];
  answerQualityScore?: number;
  isInterruptionAck?: boolean;
  skipThinkingPause?: boolean;
}

// ─── Tone Detection ───────────────────────────────────────────────────────────

const WARM_SIGNALS = [
  /\b(thank you|great|good to hear|nice|interesting|impressive|appreciate|well done)\b/i,
  /\b(i see|i understand|makes sense|good point)\b/i,
];

const DIRECT_SIGNALS = [
  /\b(can you (be more|walk|explain|clarify|tell me more|elaborate))\b/i,
  /\b(what exactly|specifically|precisely|give me an example)\b/i,
  /\b(let'?s? (dig|go) (deeper|further)|push back)\b/i,
];

const CURIOUS_SIGNALS = [
  /\b(how did you|what made you|why did you|what was your (thinking|reasoning|approach))\b/i,
  /\b(tell me (about|more)|walk me through|help me understand)\b/i,
];

const ANALYTICAL_SIGNALS = [
  /\b(system|architecture|scale|design|trade[-\s]off|complexity|performance|algorithm)\b/i,
  /\b(how would you (approach|design|build|handle|solve))\b/i,
];

function detectTone(text: string): EmotionTone {
  if (WARM_SIGNALS.some((r) => r.test(text))) return "warm";
  if (DIRECT_SIGNALS.some((r) => r.test(text))) return "direct";
  if (ANALYTICAL_SIGNALS.some((r) => r.test(text))) return "analytical";
  if (CURIOUS_SIGNALS.some((r) => r.test(text))) return "curious";
  return "neutral";
}

// ─── Pacing ───────────────────────────────────────────────────────────────────

// Voice Interaction Optimizer: 150-160 wpm conversational, slow down on probing
const WORDS_PER_MINUTE = 150; // conversational pace (updated from 130)

function estimateDuration(text: string): number {
  const wordCount = text.trim().split(/\s+/).length;
  return Math.round((wordCount / WORDS_PER_MINUTE) * 60 * 1000);
}

// ─── Phase 8: Response complexity (micro-pacing) ──────────────────────────────

export type ResponseComplexity = 'brief' | 'medium' | 'complex';

/**
 * Classify response complexity to drive micro-pacing adjustments.
 * brief:   ≤8 words OR a single acknowledgment phrase
 * complex: >20 words OR contains multiple clauses / probing structure
 */
export function assessComplexity(text: string): ResponseComplexity {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wc    = words.length;
  if (wc <= 8)  return 'brief';
  if (wc <= 20) return 'medium';
  // Also flag multi-clause sentences with commas+conjunctions as complex
  const complexMarker = /\b(however|although|because|therefore|furthermore|additionally|specifically|in particular)\b/i;
  if (complexMarker.test(text) || (text.match(/,/g) || []).length >= 2) return 'complex';
  return wc > 20 ? 'complex' : 'medium';
}

// Micro-pacing rate adjustments by complexity (applied ON TOP of tone rate)
const COMPLEXITY_RATE_DELTA: Record<ResponseComplexity, number> = {
  brief:   +7,   // brief acks speak a bit faster (more natural)
  medium:   0,   // no adjustment
  complex: -5,   // complex probes speak slightly slower
};

// Sentence pause multiplier per complexity
const COMPLEXITY_PAUSE_MULT: Record<ResponseComplexity, number> = {
  brief:   0.7,  // shorter pauses in brief responses
  medium:  1.0,
  complex: 1.3,  // longer pauses in complex analytical responses
};

// ─── Text Cleaning ────────────────────────────────────────────────────────────

function cleanForSpeech(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/_(.*?)_/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/```[\s\S]*?```/g, "")
    .replace(/^[-•*]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/\.{2,}/g, ",")
    .replace(/\u2026/g, ",")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/([.!?])\s*[.!?]+/g, "$1")
    .trim();
}

// ─── SSML Builder ─────────────────────────────────────────────────────────────

// Voice Interaction Optimizer: 150-160 wpm default, 140 wpm for transitions/probing
const TONE_PROSODY: Record<EmotionTone, { rate: string; pitch: string }> = {
  neutral:    { rate: "100%", pitch: "+0.0st" },
  warm:       { rate: "95%",  pitch: "+0.5st" },   // slightly slower + higher for warmth
  direct:     { rate: "103%", pitch: "-0.3st" },   // slightly brisk + lower = authoritative
  curious:    { rate: "93%",  pitch: "+0.3st" },   // slower for probing questions (140 wpm)
  analytical: { rate: "95%",  pitch: "-0.2st" },   // measured, deliberate for tech questions
};

// Words that deserve light emphasis for a more natural cadence
const EMPHASIS_WORDS = /\b(specifically|exactly|actually|critically|fundamentally|essentially|directly|precisely)\b/gi;

// Sentence-level pause: insert after acknowledgment phrases that open the turn
const ACKNOWLEDGMENT_PHRASES = /^(Interesting|Got it|Alright|Fair enough|Good|Right|Okay|I see|Makes sense|Understood)\b[,.]?/i;

function escapeSsml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Sentence-final pause sizes per tone
const SENTENCE_PAUSE: Record<EmotionTone, string> = {
  neutral:    "350ms",
  warm:       "400ms",
  direct:     "250ms",
  curious:    "500ms",  // longer pause before probing question
  analytical: "450ms",
};

function buildExpressiveSsml(
  clean: string,
  tone: EmotionTone,
  complexity: ResponseComplexity = 'medium',
  toneProfile?: VoiceAnnotation['toneProfile']
): string {
  const { rate, pitch } = TONE_PROSODY[tone];

  // Phase 8: apply micro-pacing delta on top of tone rate
  const baseRateNum   = parseInt(rate, 10);
  const delta         = COMPLEXITY_RATE_DELTA[complexity];
  const energyDelta =
    toneProfile?.energy === 'high' ? 4 :
    toneProfile?.energy === 'low' ? -4 :
    0;
  const adjustedRate  = `${Math.max(80, Math.min(118, baseRateNum + delta + energyDelta))}%`;

  // Phase 8: scale sentence pause by complexity
  const basePauseMs   = parseInt(SENTENCE_PAUSE[tone], 10);
  const warmthMult =
    toneProfile?.warmth === 'high' ? 1.1 :
    toneProfile?.warmth === 'low' ? 0.9 :
    1;
  const scaledPauseMs = Math.round(basePauseMs * COMPLEXITY_PAUSE_MULT[complexity] * warmthMult);
  const sentPause     = `${scaledPauseMs}ms`;

  // Insert micro-pause after acknowledgment phrase that starts the turn
  let text = clean.replace(
    ACKNOWLEDGMENT_PHRASES,
    (match) => `${match}<break time="120ms"/>`
  );

  // Add pauses after sentence boundaries (. ! ?) followed by space + capital
  text = text.replace(/([.!?])\s+([A-Z])/g, `$1<break time="${sentPause}"/> $2`);

  // Slow down + pause before question words (probing)
  text = text.replace(
    /\b(How|What|Why|Tell me|Walk me|Can you|Could you|Help me)\b/gi,
    '<break time="200ms"/>$1'
  );

  // Add light emphasis on key adverbs
  text = text.replace(EMPHASIS_WORDS, '<emphasis level="reduced">$1</emphasis>');

  const escaped = escapeSsml(text)
    // Restore all SSML tags we inserted (they were escaped above)
    .replace(/&lt;break time=&quot;120ms&quot;\/&gt;/g, '<break time="120ms"/>')
    .replace(/&lt;break time=&quot;200ms&quot;\/&gt;/g, '<break time="200ms"/>')
    .replace(new RegExp(`&lt;break time=&quot;${sentPause}&quot;\\/&gt;`, 'g'), `<break time="${sentPause}"/>`)
    .replace(
      /&lt;emphasis level=&quot;reduced&quot;&gt;([^<]+)&lt;\/emphasis&gt;/g,
      '<emphasis level="reduced">$1</emphasis>'
    );

  return `<speak><prosody rate="${adjustedRate}" pitch="${pitch}">${escaped}</prosody></speak>`;
}

// ─── Main Transform ───────────────────────────────────────────────────────────

export function annotateForVoice(rawText: string): VoiceAnnotation {
  return annotateForVoiceWithOptions(rawText);
}

export function annotateForVoiceWithOptions(
  rawText: string,
  options: VoiceAnnotationOptions = {}
): VoiceAnnotation {
  const clean      = cleanForSpeech(rawText);
  const tone       = options.emotionTone ?? detectTone(clean);
  const complexity = assessComplexity(clean);             // Phase 8
  const ssml       = buildExpressiveSsml(clean, tone, complexity, options.toneProfile);

  const quality = options.answerQualityScore ?? 60;
  const thinkingPauseMs = options.skipThinkingPause || options.isInterruptionAck
    ? 0
    : complexity === 'complex'
      ? 220
      : quality >= 75
        ? 140
        : 190;

  // Small leading pause for warmer/more deliberate tones
  const tonePauseMs =
    tone === "warm" ? 80 :
    tone === "analytical" ? 120 :
    tone === "direct" ? 60 : 0;

  return {
    text: clean,
    ssml,
    emotionTone: tone,
    toneProfile: options.toneProfile,
    pauseMs: Math.max(tonePauseMs, thinkingPauseMs),
    estimatedDurationMs: estimateDuration(clean),
  };
}

// ─── Utility: batch for server-side use in ttsClient ─────────────────────────

export function buildExpressiveSsmlFromText(text: string): string {
  const annotation = annotateForVoice(text);
  return annotation.ssml;
}
