export type InterruptType = 'correction' | 'clarification' | 'continuation';

export interface SemanticInterruptionAnalysis {
  interruptType: InterruptType;
  confidence: number;
  matchedPattern: string | null;
  acknowledgment: string | null;
}

const CORRECTION_PATTERNS = [
  /\b(wait|actually|no|not exactly|hold on|sorry no)\b/i,
  /\b(let me correct that|i misspoke|that was wrong)\b/i,
];

const CLARIFICATION_PATTERNS = [
  /\b(let me rephrase|to clarify|what i mean is|let me explain that better)\b/i,
  /\b(clarify that|reframe that|put that differently)\b/i,
];

const CONTINUATION_PATTERNS = [
  /\b(another thing|also|and then|one more thing|continuing)\b/i,
  /\b(as i was saying|to add to that|on top of that)\b/i,
];

function detectPattern(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[0]) return match[0];
  }
  return null;
}

export function analyzeSemanticInterruption(partialTranscript: string): SemanticInterruptionAnalysis {
  const text = partialTranscript.trim();
  if (!text) {
    return {
      interruptType: 'continuation',
      confidence: 0,
      matchedPattern: null,
      acknowledgment: null,
    };
  }

  const correction = detectPattern(text, CORRECTION_PATTERNS);
  if (correction) {
    return {
      interruptType: 'correction',
      confidence: 0.92,
      matchedPattern: correction,
      acknowledgment: 'Got it, go ahead and correct that.',
    };
  }

  const clarification = detectPattern(text, CLARIFICATION_PATTERNS);
  if (clarification) {
    return {
      interruptType: 'clarification',
      confidence: 0.88,
      matchedPattern: clarification,
      acknowledgment: 'Sure, continue.',
    };
  }

  const continuation = detectPattern(text, CONTINUATION_PATTERNS);
  return {
    interruptType: 'continuation',
    confidence: continuation ? 0.8 : 0.55,
    matchedPattern: continuation,
    acknowledgment: null,
  };
}
