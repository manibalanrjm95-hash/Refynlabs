// ─────────────────────────────────────────────────────────────────────────────
// Interview Intelligence Signals
// Computes live candidate signals from skill engine outputs.
// Updated after every answer. Consumed by the recruiter dashboard,
// the cognitive interviewer engine, and the session evaluation pipeline.
// ─────────────────────────────────────────────────────────────────────────────

import type { AnswerQualityScore, SkillFitScore, ConversationAnalysis } from "../skills/types";
import type { SessionMemory } from "../skills/engines/context-memory";

// ─── Signal Types ─────────────────────────────────────────────────────────────

export interface InterviewSignals {
  problemSolvingSignal: number;     // 0-100: reasoning depth + specificity
  technicalDepthSignal: number;     // 0-100: technical skill detection
  communicationSignal: number;      // 0-100: clarity + engagement
  leadershipSignal: number;         // 0-100: attribution + ownership language
  learningAgilitySignal: number;    // 0-100: adaptability indicators in answers
  overallConfidence: number;        // 0-100: data confidence (more turns = higher confidence)
  trajectory: "improving" | "stable" | "declining" | "unknown";
  updatedAt: string;
}

export interface SignalBreakdown {
  signals: InterviewSignals;
  evidenceSummary: string;
  riskSignals: string[];
  strengthSignals: string[];
  turnCount: number;
}

// ─── In-memory signal store ────────────────────────────────────────────────────

const _signalStore = new Map<string, InterviewSignals>();

// ─── Compute ──────────────────────────────────────────────────────────────────

export interface SignalComputeInput {
  sessionId: string;
  answerQuality: AnswerQualityScore;
  skillFit: SkillFitScore;
  conversationAnalysis: ConversationAnalysis;
  sessionMemory: SessionMemory;
}

export function computeInterviewSignals(input: SignalComputeInput): InterviewSignals {
  const { answerQuality, skillFit, conversationAnalysis, sessionMemory } = input;

  const history = sessionMemory.answerQualityHistory;
  const turnCount = history.length;

  // Problem Solving: reasoning depth + specificity from answer quality
  const problemSolvingSignal = clamp(
    Math.round(answerQuality.reasoning * 0.55 + answerQuality.specificity * 0.45)
  );

  // Technical Depth: skill fit (required skills matched) weighted by answer completeness
  const technicalDepthSignal = clamp(
    Math.round(skillFit.required * 0.65 + answerQuality.completeness * 0.35)
  );

  // Communication: clarity + engagement rolling average
  const currentCommunication = Math.round(
    answerQuality.clarity * 0.6 + conversationAnalysis.engagementLevel * 0.4
  );
  const prevSignals = _signalStore.get(input.sessionId);
  const communicationSignal = prevSignals
    ? clamp(Math.round(prevSignals.communicationSignal * 0.5 + currentCommunication * 0.5))
    : clamp(currentCommunication);

  // Leadership: checks for ownership language ("I decided", "I led", "I drove")
  const leadershipSignal = clamp(computeLeadershipSignal(sessionMemory, prevSignals?.leadershipSignal ?? 50));

  // Learning Agility: absence of rigidity patterns, plus how candidate handles probe follow-ups
  const learningAgilitySignal = clamp(computeLearningAgility(sessionMemory, answerQuality));

  // Overall confidence: more data = higher confidence (caps at 92% after 6 turns)
  const overallConfidence = Math.min(92, Math.round(30 + turnCount * 10));

  const signals: InterviewSignals = {
    problemSolvingSignal,
    technicalDepthSignal,
    communicationSignal,
    leadershipSignal,
    learningAgilitySignal,
    overallConfidence,
    trajectory: sessionMemory.conversationTrajectory,
    updatedAt: new Date().toISOString(),
  };

  _signalStore.set(input.sessionId, signals);
  return signals;
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export function getInterviewSignals(sessionId: string): InterviewSignals | null {
  return _signalStore.get(sessionId) ?? null;
}

export function clearInterviewSignals(sessionId: string): void {
  _signalStore.delete(sessionId);
}

// ─── Full breakdown for recruiter dashboard ────────────────────────────────────

export function buildSignalBreakdown(
  sessionId: string,
  sessionMemory: SessionMemory
): SignalBreakdown {
  const signals = _signalStore.get(sessionId);
  const emptySignals: InterviewSignals = {
    problemSolvingSignal: 0, technicalDepthSignal: 0,
    communicationSignal: 0, leadershipSignal: 0,
    learningAgilitySignal: 0, overallConfidence: 0,
    trajectory: "unknown", updatedAt: new Date().toISOString(),
  };

  const s = signals ?? emptySignals;

  const strengthSignals: string[] = [];
  const riskSignals: string[] = [];

  if (s.problemSolvingSignal >= 75) strengthSignals.push("Strong problem-solving depth");
  else if (s.problemSolvingSignal < 45) riskSignals.push("Shallow reasoning — limited specifics");

  if (s.technicalDepthSignal >= 75) strengthSignals.push("Strong technical skill coverage");
  else if (s.technicalDepthSignal < 40) riskSignals.push("Weak technical signal — key skills not evidenced");

  if (s.communicationSignal >= 70) strengthSignals.push("Clear, confident communicator");
  else if (s.communicationSignal < 45) riskSignals.push("Communication unclear — high vagueness patterns");

  if (s.leadershipSignal >= 70) strengthSignals.push("Clear ownership and leadership behaviors");
  else if (s.leadershipSignal < 40) riskSignals.push("Attribution unclear — uses 'we' without personal ownership");

  if (s.learningAgilitySignal >= 70) strengthSignals.push("Shows adaptability and learning agility");

  if (sessionMemory.weaknessPatterns.length >= 3) {
    riskSignals.push(`Recurring patterns: ${sessionMemory.weaknessPatterns.slice(0, 2).join(", ")}`);
  }

  const evidenceSummary = [
    `${sessionMemory.totalTurns} turns evaluated.`,
    signals ? `Signal confidence: ${s.overallConfidence}%.` : "Insufficient data.",
    `Trajectory: ${s.trajectory}.`,
    sessionMemory.competenciesCovered.length > 0
      ? `Competencies assessed: ${sessionMemory.competenciesCovered.join(", ")}.`
      : "",
  ].filter(Boolean).join(" ");

  return {
    signals: s,
    evidenceSummary,
    riskSignals,
    strengthSignals,
    turnCount: sessionMemory.totalTurns,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function clamp(v: number): number {
  return Math.min(100, Math.max(0, Math.round(v)));
}

const LEADERSHIP_INDICATORS = [
  /\bi (decided|drove|led|owned|designed|built|chose|initiated|created|launched|hired|managed|set up)\b/i,
  /\bmy (decision|initiative|approach|strategy|recommendation|call)\b/i,
  /\bi was responsible for\b/i,
];

const RIGIDITY_INDICATORS = [
  /\bthat'?s? not how (we|i|it) (do|does|did)\b/i,
  /\bi(t| doesn't)? always (work|worked|has)\b/i,
  /\byou can'?t?\b/i,
  /\bthat would never\b/i,
];

function computeLeadershipSignal(memory: SessionMemory, prev: number): number {
  const signalCount = memory.detectedSkillSignals.filter((s) =>
    LEADERSHIP_INDICATORS.some((r) => r.test(s.evidence))
  ).length;

  const questionsText = memory.questionsAsked.join(" ");
  const directMatches = LEADERSHIP_INDICATORS.filter((r) => r.test(questionsText)).length;

  const raw = Math.min(100, 30 + directMatches * 15 + signalCount * 10);
  // Smooth with previous value
  return Math.round(prev * 0.4 + raw * 0.6);
}

function computeLearningAgility(memory: SessionMemory, quality: AnswerQualityScore): number {
  const questionsText = memory.questionsAsked.join(" ");
  const rigidityCount = RIGIDITY_INDICATORS.filter((r) => r.test(questionsText)).length;
  const relevanceScore = quality.relevance; // high relevance = answers adapt to context

  // Agility = high relevance + low rigidity + improving trajectory
  const trajectoryBonus = memory.conversationTrajectory === "improving" ? 10 : 0;
  return clamp(relevanceScore * 0.6 - rigidityCount * 12 + trajectoryBonus + 20);
}
