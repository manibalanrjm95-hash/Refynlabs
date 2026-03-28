// ─────────────────────────────────────────────────────────────────────────────
// Partial Transcript Processor — Phase 3
//
// Analyses streaming/partial transcripts to detect intent signals and estimate
// whether the user is still speaking. Used by StreamingReasoner to decide
// when to begin pre-warming the LLM pipeline.
// ─────────────────────────────────────────────────────────────────────────────

export interface PartialAnalysis {
  /** True if user is likely mid-sentence and still speaking */
  isLikelyContinuing: boolean;
  /** Key words / topics detected in the partial (for early context) */
  detectedTopics: string[];
  /** High-level intent: answering a question, asking one, or clarifying */
  intentSignal: 'answering' | 'asking' | 'clarifying' | 'unknown';
  /** 0–1: estimate of how close to completion this partial is */
  completionLikelihood: number;
}

// ─── Heuristic signal patterns ────────────────────────────────────────────────

const QUESTION_SIGNALS   = /\b(what|how|why|when|where|who|could you|can you|would you|is there)\b/i;
const CLARIFY_SIGNALS    = /\b(i mean|sorry|actually|let me|i think|well|that is|to clarify)\b/i;
// Trailing connectives/fillers that strongly suggest the speaker hasn't finished
const INCOMPLETE_TRAILING = /\b(and|but|so|because|also|then|like|um|uh|or|if|that)\s*$/i;
// Terminal punctuation — speaker has clearly ended
const TERMINAL_PUNCT      = /[.!?]\s*$/;

const STOP_WORDS = new Set([
  'i', 'a', 'an', 'the', 'and', 'but', 'or', 'so', 'in', 'on', 'at', 'to',
  'for', 'of', 'with', 'was', 'were', 'am', 'is', 'are', 'have', 'had', 'has',
  'my', 'we', 'that', 'this', 'it', 'they', 'there', 'then', 'when', 'what',
  'how', 'why', 'who', 'can', 'could', 'would', 'should', 'just', 'do', 'did',
]);

// ─── Analyser ─────────────────────────────────────────────────────────────────

/**
 * Analyse a partial transcript and return intent + completion signals.
 * Lightweight — runs synchronously on every VAD tick.
 *
 * @param partial  Current partial transcript text from STT
 */
export function analyzePartialTranscript(partial: string): PartialAnalysis {
  const trimmed  = partial.trim();
  const words    = trimmed.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // Completion likelihood heuristic
  let completionLikelihood: number;
  if (TERMINAL_PUNCT.test(trimmed)) {
    completionLikelihood = 0.9;                 // Ends with sentence-final punctuation
  } else if (INCOMPLETE_TRAILING.test(trimmed)) {
    completionLikelihood = 0.1;                 // Ends with connective — almost certainly continuing
  } else if (wordCount < 4) {
    completionLikelihood = 0.2;                 // Very short — likely still forming thought
  } else if (wordCount >= 30) {
    completionLikelihood = 0.75;                // Long answer — probably wrapping up
  } else {
    // Scale linearly from 0.3 → 0.6 for 4–30 words
    completionLikelihood = 0.3 + ((wordCount - 4) / 26) * 0.3;
  }

  const isLikelyContinuing = completionLikelihood < 0.5;

  // Intent detection
  const intentSignal: PartialAnalysis['intentSignal'] =
    QUESTION_SIGNALS.test(trimmed)  ? 'asking'     :
    CLARIFY_SIGNALS.test(trimmed)   ? 'clarifying' :
    wordCount > 0                   ? 'answering'  : 'unknown';

  // Lightweight keyword extraction (top-5 non-stop content words)
  const detectedTopics = words
    .filter(w => w.length > 3 && !STOP_WORDS.has(w.toLowerCase()))
    .slice(0, 5);

  return { isLikelyContinuing, detectedTopics, intentSignal, completionLikelihood };
}
