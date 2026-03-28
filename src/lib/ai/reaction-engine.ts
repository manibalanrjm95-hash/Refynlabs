export type ReactionType = 'strong_positive' | 'neutral' | 'probing' | 'corrective';

export interface ReactionEngineInput {
  answerQualityScore?: number;
  reasoningDepth?: number;
  confidence?: number;
}

export interface ReactionDecision {
  reactionType: ReactionType;
  phrase: string;
}

export function getReactionForAnswer(input: ReactionEngineInput): ReactionDecision {
  const answerQuality = input.answerQualityScore ?? 50;
  const reasoningDepth = input.reasoningDepth ?? answerQuality;
  const confidence = input.confidence ?? 0.5;
  const strength = answerQuality * 0.5 + reasoningDepth * 0.3 + confidence * 100 * 0.2;

  if (strength >= 78) {
    return {
      reactionType: 'strong_positive',
      phrase: "That's a solid approach.",
    };
  }

  if (strength < 42 || confidence < 0.35) {
    return {
      reactionType: 'corrective',
      phrase: "I think there's a gap there. Can you explain further?",
    };
  }

  if (reasoningDepth < 58 || answerQuality < 62) {
    return {
      reactionType: 'probing',
      phrase: 'Interesting, but can you go deeper?',
    };
  }

  return {
    reactionType: 'neutral',
    phrase: 'Understood.',
  };
}
