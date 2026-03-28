// ─────────────────────────────────────────────────────────────────────────────
// Skills: conversation-intelligence + adaptive-question-strategy
// Detects answer quality patterns and decides the next interview action.
// These two skills always run together in the live interview flow.
// ─────────────────────────────────────────────────────────────────────────────

import type {
  ConversationAnalysis,
  FollowUpTrigger,
  NextQuestionDecision,
} from "../types";

// ─── Conversation Intelligence ────────────────────────────────────────────────
// Deterministic pattern detection from conversation-intelligence skill.
// No LLM call — pattern matching is fast and auditable.

const WEAKNESS_PATTERNS: { pattern: RegExp; trigger: FollowUpTrigger; label: string }[] = [
  { pattern: /\b(we usually|we typically|i usually|in general|generally speaking)\b/i, trigger: "no_specifics", label: "Answers in generalities" },
  { pattern: /\bwe\b(?!.*\bi\b)/i, trigger: "attribution_unclear", label: "Uses only 'we' — no individual ownership" },
  { pattern: /\b(what (was|were|is|are) (the|your) (question|asking))\b/i, trigger: "stalling", label: "Repeating the question back" },
  { pattern: /\b(i can't (think|remember)|nothing comes to mind)\b/i, trigger: "experience_gap", label: "Cannot recall an example" },
  { pattern: /\b(the (result|outcome) was|ultimately|in the end)\b(?![\s\S]*\b(i|my) (did|decided|chose|built|designed|led)\b)/i, trigger: "star_gap", label: "Jumps to result, skips action (STAR gap)" },
  { pattern: /\b(i think|i feel|i believe|i guess|maybe|probably|perhaps)\b/i, trigger: "thin_reasoning", label: "Tentative language — thin reasoning" },
];

export interface ConversationAnalysisInput {
  answerText: string;
  answerQualityScore?: number;   // composite 0-100 from answer-evaluator
  questionNumber?: number;
  followUpCount?: number;        // how many follow-ups already asked this question
  timeRemainingSeconds?: number;
}

export function analyzeConversation(
  input: ConversationAnalysisInput
): ConversationAnalysis {
  const {
    answerText,
    answerQualityScore = 50,
    followUpCount = 0,
    timeRemainingSeconds: _timeRemainingSeconds,
  } = input;

  const wordCount = answerText.trim().split(/\s+/).length;

  // Max 2 follow-ups per question (from conversation-intelligence skill)
  if (followUpCount >= 2) {
    return {
      needsFollowUp: false,
      trigger: "none",
      suggestedFollowUp: null,
      weaknessPatterns: [],
      engagementLevel: estimateEngagement(answerQualityScore, wordCount),
    };
  }

  // Too short — always follow up
  if (wordCount < 30) {
    return {
      needsFollowUp: true,
      trigger: "too_brief",
      suggestedFollowUp: "Tell me more about that — can you walk me through a specific example?",
      weaknessPatterns: ["Answer too brief"],
      engagementLevel: estimateEngagement(answerQualityScore, wordCount),
    };
  }

  // Pattern matching
  const detectedPatterns: { trigger: FollowUpTrigger; label: string }[] = [];
  for (const { pattern, trigger, label } of WEAKNESS_PATTERNS) {
    if (pattern.test(answerText)) {
      detectedPatterns.push({ trigger, label });
    }
  }

  // If no weakness patterns and quality is decent — no follow-up needed
  if (detectedPatterns.length === 0 && answerQualityScore >= 60) {
    return {
      needsFollowUp: false,
      trigger: "none",
      suggestedFollowUp: null,
      weaknessPatterns: [],
      engagementLevel: estimateEngagement(answerQualityScore, wordCount),
    };
  }

  // Generate follow-up from conversation-intelligence templates
  const primaryPattern = detectedPatterns[0] ?? { trigger: "no_specifics" as FollowUpTrigger, label: "Vague answer" };
  const suggestedFollowUp = generateFollowUp(primaryPattern.trigger);

  return {
    needsFollowUp: true,
    trigger: primaryPattern.trigger,
    suggestedFollowUp,
    weaknessPatterns: detectedPatterns.map((p) => p.label),
    engagementLevel: estimateEngagement(answerQualityScore, wordCount),
  };
}

// Follow-up templates from conversation-intelligence skill:
// "Never ask yes/no follow-ups. Always open with Tell me... / Walk me through... / What specifically..."
const FOLLOW_UP_TEMPLATES: Record<FollowUpTrigger, string> = {
  too_brief: "Tell me more about that — can you walk me through a specific example?",
  no_specifics: "What specifically did you do in that situation? Can you give me a concrete example?",
  attribution_unclear: "What was your specific role and contribution in that situation?",
  stalling: "Take your time — walk me through what you remember about a specific situation where this came up.",
  star_gap: "Walk me through what you actually did — what were the specific actions you took?",
  thin_reasoning: "Walk me through your thinking — what factors led you to that conclusion?",
  experience_gap: "Think of a similar situation — perhaps in a different context. Tell me about that.",
  none: "Tell me more about how you approached that.",
};

function generateFollowUp(trigger: FollowUpTrigger): string {
  return FOLLOW_UP_TEMPLATES[trigger] ?? FOLLOW_UP_TEMPLATES.none;
}

function estimateEngagement(qualityScore: number, wordCount: number): number {
  // Engagement proxy: quality score weighted 70%, word count normalized 30%
  const wordCountScore = Math.min(100, (wordCount / 150) * 100); // 150 words = full engagement
  return Math.round(qualityScore * 0.7 + wordCountScore * 0.3);
}

// ─── Adaptive Question Strategy ───────────────────────────────────────────────
// Decision algorithm from adaptive-question-strategy skill instructions.

export interface AdaptiveStrategyInput {
  answerQualityScore: number;       // 0-100 composite
  coverageMap?: Record<string, boolean>; // competency → covered
  timeRemainingSeconds?: number;
  engagementLevel: number;          // 0-100
  conversationAnalysis: ConversationAnalysis;
  questionCount?: number;
}

export function decideNextQuestion(
  input: AdaptiveStrategyInput
): NextQuestionDecision {
  const {
    answerQualityScore,
    coverageMap = {},
    timeRemainingSeconds = 600,
    engagementLevel,
    conversationAnalysis,
    questionCount = 0,
  } = input;

  // Wrap-up signal: long interview or very low time
  if (questionCount >= 10 || timeRemainingSeconds < 120) {
    return {
      type: "close",
      difficulty: "same",
      reason: "Interview duration target reached — move to closing",
    };
  }

  // Follow-up: low quality answer needs probing (< 40 threshold from skill)
  if (answerQualityScore < 40 && conversationAnalysis.needsFollowUp) {
    return {
      type: "followup",
      difficulty: "same",
      reason: `Low answer quality (${answerQualityScore}/100) — follow-up to probe depth`,
    };
  }

  // Cover uncovered critical competency
  const uncoveredCritical = Object.entries(coverageMap)
    .filter(([, covered]) => !covered)
    .map(([competency]) => competency)[0];

  if (uncoveredCritical && timeRemainingSeconds > 180) {
    return {
      type: "next",
      difficulty: "same",
      competency: uncoveredCritical,
      reason: `Critical competency '${uncoveredCritical}' not yet covered`,
    };
  }

  // Low engagement → softer question to rebuild rapport (< 30 threshold from skill)
  if (engagementLevel < 30) {
    return {
      type: "next",
      difficulty: "easier",
      style: "open",
      reason: "Low engagement detected — switching to softer open question to rebuild rapport",
    };
  }

  // Strong performance + time → escalate difficulty (> 80 threshold from skill)
  if (answerQualityScore > 80 && timeRemainingSeconds > 300) {
    return {
      type: "next",
      difficulty: "harder",
      style: "technical",
      reason: `Strong answer quality (${answerQualityScore}/100) — escalating difficulty`,
    };
  }

  return {
    type: "next",
    difficulty: "same",
    reason: "Continue at current difficulty level",
  };
}
