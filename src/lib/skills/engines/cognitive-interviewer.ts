// ─────────────────────────────────────────────────────────────────────────────
// Skill: cognitive-interviewer-engine
// Determines interview strategy and generates targeted prompt guidance.
// Analyzes session memory to:
//   - Probe deeper when answers are shallow
//   - Challenge weak reasoning
//   - Connect current answer to a previous one
//   - Detect contradictions across turns
//   - Adapt difficulty dynamically
// ─────────────────────────────────────────────────────────────────────────────

import type { SessionMemory } from "./context-memory";
import type { ConversationAnalysis } from "../types";

// ─── Strategy Types ───────────────────────────────────────────────────────────

export type CognitiveStrategy =
  | "probe_deeper"          // Answer was shallow — dig one level
  | "challenge_reasoning"   // Logic was weak or unsupported — push back
  | "connect_previous"      // Bridge to an earlier answer for synthesis
  | "detect_contradiction"  // Candidate said something conflicting — surface it
  | "adapt_difficulty_up"   // Strong performance — escalate
  | "adapt_difficulty_down" // Struggling — reduce pressure to rebuild
  | "cover_gap"             // Uncovered competency exists — route there
  | "standard_next";        // Normal progression

export interface CognitiveAnalysis {
  strategy: CognitiveStrategy;
  reasoning: string;
  promptGuidance: string;          // Injected into system prompt as COGNITIVE SIGNAL
  contradictionEvidence?: string;  // Set when strategy === 'detect_contradiction'
  targetCompetency?: string;       // Set when strategy === 'cover_gap'
  difficultyAdjustment: "easier" | "same" | "harder";
}

// ─── Input ────────────────────────────────────────────────────────────────────

export interface CognitiveAnalyzerInput {
  currentAnswer: string;
  currentQuestion: string;
  answerQualityScore: number;           // 0-100
  conversationAnalysis: ConversationAnalysis;
  sessionMemory: SessionMemory;
  questionIndex: number;
}

// ─── Core Engine ──────────────────────────────────────────────────────────────

export function analyzeCognitively(input: CognitiveAnalyzerInput): CognitiveAnalysis {
  const {
    currentAnswer,
    currentQuestion: _currentQuestion,
    answerQualityScore,
    conversationAnalysis,
    sessionMemory,
    questionIndex,
  } = input;

  // ── 1. Contradiction detection ─────────────────────────────────────────────
  const contradiction = detectContradiction(currentAnswer, sessionMemory);
  if (contradiction) {
    return {
      strategy: "detect_contradiction",
      reasoning: "Candidate statement conflicts with an earlier answer.",
      promptGuidance: `COGNITIVE SIGNAL: The candidate's current answer contradicts something they said earlier (${contradiction}). Gently surface the inconsistency: "Earlier you mentioned X — can you help me reconcile that with what you just said?"`,
      contradictionEvidence: contradiction,
      difficultyAdjustment: "same",
    };
  }

  // ── 2. Probe deeper — shallow or vague answer ──────────────────────────────
  if (answerQualityScore < 45 && conversationAnalysis.trigger !== "none") {
    const probeTemplate = PROBE_TEMPLATES[conversationAnalysis.trigger] ?? PROBE_TEMPLATES.no_specifics;
    return {
      strategy: "probe_deeper",
      reasoning: `Low quality (${answerQualityScore}/100) with trigger: ${conversationAnalysis.trigger}.`,
      promptGuidance: `COGNITIVE SIGNAL: The answer needs depth. ${probeTemplate}`,
      difficultyAdjustment: "same",
    };
  }

  // ── 3. Challenge weak reasoning ────────────────────────────────────────────
  if (hasWeakReasoning(currentAnswer) && answerQualityScore < 60) {
    return {
      strategy: "challenge_reasoning",
      reasoning: "Answer contained tentative language and unsupported conclusions.",
      promptGuidance:
        "COGNITIVE SIGNAL: The candidate's reasoning was thin. Challenge them directly: \"What specifically led you to that conclusion?\" or \"What data or evidence supported that decision?\"",
      difficultyAdjustment: "same",
    };
  }

  // ── 4. Connect to a previous answer ────────────────────────────────────────
  if (questionIndex >= 3 && sessionMemory.questionsAsked.length >= 2) {
    const bridgeable = findBridgeableAnswer(currentAnswer, sessionMemory);
    if (bridgeable) {
      return {
        strategy: "connect_previous",
        reasoning: "Current answer relates to a prior topic — opportunity for synthesis.",
        promptGuidance: `COGNITIVE SIGNAL: Bridge to their earlier answer on "${bridgeable}". Ask them to connect the two: "That connects to what you mentioned earlier about ${bridgeable} — how do those experiences relate?"`,
        difficultyAdjustment: "same",
      };
    }
  }

  // ── 5. Adapt difficulty up ─────────────────────────────────────────────────
  if (answerQualityScore >= 82 && isTrajectoryPositive(sessionMemory)) {
    return {
      strategy: "adapt_difficulty_up",
      reasoning: `Consistently strong answers (${answerQualityScore}/100, trajectory: ${sessionMemory.conversationTrajectory}).`,
      promptGuidance:
        "COGNITIVE SIGNAL: Candidate is performing strongly. Escalate to a harder question. Probe edge cases, system-level thinking, or ask them to critique their own approach.",
      difficultyAdjustment: "harder",
    };
  }

  // ── 6. Adapt difficulty down ───────────────────────────────────────────────
  if (sessionMemory.engagementLevelHistory.length >= 2) {
    const recentEngagement =
      sessionMemory.engagementLevelHistory.slice(-2).reduce((a, b) => a + b, 0) / 2;
    if (recentEngagement < 30 && sessionMemory.conversationTrajectory === "declining") {
      return {
        strategy: "adapt_difficulty_down",
        reasoning: "Engagement and quality declining — reduce pressure to re-engage.",
        promptGuidance:
          "COGNITIVE SIGNAL: Candidate seems to be struggling. Ease off with a more conversational, open-ended question. Help them rebuild confidence before returning to depth.",
        difficultyAdjustment: "easier",
      };
    }
  }

  // ── 7. Cover uncovered competency ─────────────────────────────────────────
  const uncoveredGap = findUncoveredCompetency(sessionMemory);
  if (uncoveredGap && answerQualityScore >= 55) {
    return {
      strategy: "cover_gap",
      reasoning: `Competency '${uncoveredGap}' not yet assessed and answer quality is sufficient to advance.`,
      promptGuidance: `COGNITIVE SIGNAL: Pivot to the uncovered competency: "${uncoveredGap}". Frame the transition naturally.`,
      targetCompetency: uncoveredGap,
      difficultyAdjustment: "same",
    };
  }

  // ── 8. Standard next ──────────────────────────────────────────────────────
  return {
    strategy: "standard_next",
    reasoning: "Answer quality adequate, no special pattern detected.",
    promptGuidance: "",
    difficultyAdjustment: "same",
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PROBE_TEMPLATES: Record<string, string> = {
  too_brief: "Ask them to elaborate with a concrete example from their actual experience.",
  no_specifics: "Push for specifics: What exactly did you do? What was the measurable outcome?",
  attribution_unclear: "Clarify personal contribution: Ask what their specific role was vs the team.",
  star_gap: "Fill the STAR gap — they described a situation and result but skipped their actual actions.",
  thin_reasoning: "Surface their reasoning process: ask what factors they weighed and why.",
  experience_gap: "Offer an alternative framing: ask for the closest related experience they have.",
  stalling: "Wait it out then redirect: guide them toward a specific scenario they can describe.",
  none: "Ask them to walk through their thinking step by step.",
};

const WEAK_REASONING_SIGNALS = [
  /\bi think\b/i, /\bi feel\b/i, /\bi believe\b/i,
  /\bi guess\b/i, /\bprobably\b/i, /\bmaybe\b/i,
  /\bkind of\b/i, /\bsort of\b/i, /\bi'm not sure but\b/i,
];

function hasWeakReasoning(text: string): boolean {
  const matches = WEAK_REASONING_SIGNALS.filter((r) => r.test(text));
  return matches.length >= 2; // 2+ signals = genuinely thin reasoning, not just hedging
}

function detectContradiction(currentAnswer: string, memory: SessionMemory): string | null {
  if (memory.questionsAsked.length < 2) return null;

  // Simple heuristic: detect "I have never" / "I always" clashing with prior responses
  const NEGATION_CLAIM = /\b(i('ve)? never|i have never|not once|never done|no experience with)\b/i;
  if (NEGATION_CLAIM.test(currentAnswer)) {
    // Check if memory shows prior positive signals about the same topic
    const topicWords = extractKeywords(currentAnswer).slice(0, 3);
    for (const question of memory.questionsAsked.slice(0, -1)) {
      if (topicWords.some((w) => question.toLowerCase().includes(w))) {
        return question.substring(0, 80);
      }
    }
  }

  return null;
}

function findBridgeableAnswer(currentAnswer: string, memory: SessionMemory): string | null {
  if (memory.questionsAsked.length < 2) return null;
  const currentKeywords = new Set(extractKeywords(currentAnswer));
  for (const prior of memory.questionsAsked.slice(0, -1)) {
    const priorKeywords = extractKeywords(prior);
    const overlap = priorKeywords.filter((w) => currentKeywords.has(w));
    if (overlap.length >= 2) {
      return prior.substring(0, 60);
    }
  }
  return null;
}

function findUncoveredCompetency(memory: SessionMemory): string | null {
  for (const [competency, covered] of Object.entries(memory.coverageMap)) {
    if (!covered) return competency;
  }
  return null;
}

function isTrajectoryPositive(memory: SessionMemory): boolean {
  return (
    memory.conversationTrajectory === "improving" ||
    (memory.conversationTrajectory === "stable" &&
      memory.answerQualityHistory.slice(-2).every((s) => s >= 75))
  );
}

function extractKeywords(text: string): string[] {
  const STOP_WORDS = new Set([
    "the", "a", "an", "i", "you", "we", "they", "it", "is", "was", "are", "were",
    "to", "of", "and", "or", "but", "in", "on", "at", "for", "with", "this", "that",
    "my", "our", "your", "be", "been", "have", "had", "do", "did", "can", "could",
    "would", "should", "what", "how", "when", "where", "why", "which", "about",
  ]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP_WORDS.has(w));
}
