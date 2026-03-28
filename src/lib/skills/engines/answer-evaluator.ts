// ─────────────────────────────────────────────────────────────────────────────
// Skill: answer-quality-evaluator
// Scores a single candidate answer across 5 dimensions with defined weights.
// Scoring weights: reasoning 0.30, clarity 0.20, specificity 0.25,
//                  completeness 0.15, relevance 0.10
// ─────────────────────────────────────────────────────────────────────────────

import { getGeminiModel, parseModelJson } from "@/lib/api/gemini";
import type { AnswerQualityScore } from "../types";

const SCORE_WEIGHTS = {
  reasoning: 0.30,
  clarity: 0.20,
  specificity: 0.25,
  completeness: 0.15,
  relevance: 0.10,
} as const;

// Red flag patterns from answer-quality-evaluator skill instructions
const RED_FLAG_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /\b(it was (all|entirely|completely) (their|his|her) fault)\b/i, label: "Exclusive blame — no ownership" },
  { pattern: /\b(i('ve| have) never (really |actually )?(failed|made a mistake))\b/i, label: "Claims no failures" },
  { pattern: /\b(they always|those people|that type of person)\b/i, label: "In-group/out-group bias language" },
];

export interface AnswerEvalInput {
  questionText: string;
  answerText: string;
  expectedConcepts?: string[];
  sessionContext?: {
    previousAnswerQuality?: number;
    questionNumber?: number;
    interviewType?: string;
  };
}

export async function evaluateAnswerQuality(
  input: AnswerEvalInput
): Promise<AnswerQualityScore> {
  const { questionText, answerText, expectedConcepts = [], sessionContext = {} } = input;

  // Detect red flags deterministically (no LLM needed)
  const redFlags = RED_FLAG_PATTERNS
    .filter((r) => r.pattern.test(answerText))
    .map((r) => r.label);

  // Very short answer — instant low scores without LLM
  if (answerText.trim().split(/\s+/).length < 15) {
    return {
      reasoning: 25,
      clarity: 35,
      specificity: 20,
      completeness: 20,
      relevance: 40,
      composite: computeComposite({ reasoning: 25, clarity: 35, specificity: 20, completeness: 20, relevance: 40 }),
      redFlags: [...redFlags, "Answer too brief (< 15 words)"],
    };
  }

  const model = getGeminiModel();

  const prompt = `You are the RefynLabs Answer Quality Evaluator skill.

Score this candidate answer across exactly 5 dimensions (0-100 each):
- reasoning: depth of logic, causal thinking, structured argument
- clarity: how clearly the ideas are expressed and communicated
- specificity: concrete details, specific examples vs vague generalities
- completeness: all parts of the question addressed, nothing omitted
- relevance: the answer actually addresses what was asked

QUESTION: ${questionText}
${expectedConcepts.length > 0 ? `EXPECTED CONCEPTS: ${expectedConcepts.join(", ")}` : ""}
CANDIDATE ANSWER: ${answerText}
${sessionContext.interviewType ? `INTERVIEW TYPE: ${sessionContext.interviewType}` : ""}

Scoring guidance:
- 80-100: Exceptional — concrete, specific, well-structured, directly addresses question
- 60-79: Good — addresses question, some specifics, minor gaps
- 40-59: Adequate — partial coverage, some vagueness or missing elements
- 20-39: Weak — vague, incomplete, or partially off-topic
- 0-19: Poor — fails to address question, extremely brief, or incoherent

Output ONLY this JSON (no markdown, no explanation):
{
  "reasoning": 0,
  "clarity": 0,
  "specificity": 0,
  "completeness": 0,
  "relevance": 0
}`;

  try {
    const result = await model.generateContent([
      { text: "You are the RefynLabs Answer Quality Evaluator. Output ONLY valid JSON." },
      { text: prompt },
    ]);

    const raw = parseModelJson(result.response.text());
    const scores = {
      reasoning: clamp(Number(raw.reasoning) || 50),
      clarity: clamp(Number(raw.clarity) || 50),
      specificity: clamp(Number(raw.specificity) || 50),
      completeness: clamp(Number(raw.completeness) || 50),
      relevance: clamp(Number(raw.relevance) || 50),
    };

    return {
      ...scores,
      composite: computeComposite(scores),
      redFlags,
    };
  } catch {
    // Fallback: return neutral scores, surface the red flags
    return {
      reasoning: 50, clarity: 50, specificity: 50, completeness: 50, relevance: 50,
      composite: 50,
      redFlags,
    };
  }
}

function computeComposite(scores: Omit<AnswerQualityScore, "composite" | "redFlags">): number {
  return Math.round(
    scores.reasoning * SCORE_WEIGHTS.reasoning +
    scores.clarity * SCORE_WEIGHTS.clarity +
    scores.specificity * SCORE_WEIGHTS.specificity +
    scores.completeness * SCORE_WEIGHTS.completeness +
    scores.relevance * SCORE_WEIGHTS.relevance
  );
}

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}
