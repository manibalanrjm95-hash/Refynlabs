// ─────────────────────────────────────────────────────────────────────────────
// RefynLabs AI Orchestrator
// Classifies requests by domain and executes the correct skill pipeline.
// Each pipeline coordinates multiple skill engines in sequence.
// No direct LLM calls here — each skill engine owns its own model access.
// ─────────────────────────────────────────────────────────────────────────────

import type {
  AnswerQualityScore,
  BiasAuditResult,
  CandidateEvaluation,
  CompetencyScore,
  ConversationAnalysis,
  HiringDecision,
  HiringSignalBundle,
  InterviewReport,
  NextQuestionDecision,
  RedFlag,
  SkillFitScore,
  SkillObservability,
} from "./types";

import { evaluateAnswerQuality } from "./engines/answer-evaluator";
import { runBatchBiasAudit, runBiasAudit } from "./engines/bias-engine";
import { analyzeConversation, decideNextQuestion } from "./engines/conversation";
import { aggregateHiringSignals, generateHiringDecision } from "./engines/hiring-decision";
import { generateInterviewReport } from "./engines/report-generator";
import { detectSkillSignals } from "./engines/signal-detector";
import {
  initSessionMemory,
  getSessionMemory,
  updateSessionMemory,
  buildMemorySummary,
} from "./engines/context-memory";
import { analyzeCognitively } from "./engines/cognitive-interviewer";
import {
  initCoverage,
  detectCoverageFromAnswer,
  getCoverageMap,
} from "../intelligence/coverage-engine";

// ─── Pipeline: Answer Evaluation ─────────────────────────────────────────────
// Runs after every candidate answer during a live interview.
// Skills: answer-quality-evaluator → skill-signal-detector →
//         conversation-intelligence → adaptive-question-strategy →
//         bias-mitigation-engine

export interface AnswerEvalPipelineInput {
  sessionId: string;
  questionText: string;
  answerText: string;
  expectedConcepts?: string[];
  requiredSkills?: string[];
  niceToHaveSkills?: string[];
  followUpCount?: number;
  questionNumber?: number;
  timeRemainingSeconds?: number;
  coverageMap?: Record<string, boolean>;
  interviewType?: string;
}

export interface AnswerEvalPipelineOutput {
  answerQuality: AnswerQualityScore;
  skillFit: SkillFitScore;
  conversationAnalysis: ConversationAnalysis;
  nextAction: NextQuestionDecision;
  biasAudit: BiasAuditResult;
  observability: SkillObservability;
}

export async function orchestrateAnswerEvaluation(
  input: AnswerEvalPipelineInput
): Promise<AnswerEvalPipelineOutput> {
  const start = Date.now();
  const skillsRun: string[] = [];
  const errors: string[] = [];

  // 0. candidate-context-memory — load/init session state
  const memory = getSessionMemory(input.sessionId)
    ?? initSessionMemory(input.sessionId);
  skillsRun.push("candidate-context-memory");

  // 1. answer-quality-evaluator
  const answerQuality = await evaluateAnswerQuality({
    questionText: input.questionText,
    answerText: input.answerText,
    expectedConcepts: input.expectedConcepts,
    sessionContext: {
      questionNumber: input.questionNumber,
      interviewType: input.interviewType,
    },
  }).catch((e) => {
    errors.push(`answer-quality-evaluator: ${String(e)}`);
    return {
      reasoning: 50, clarity: 50, specificity: 50,
      completeness: 50, relevance: 50, composite: 50, redFlags: [],
    } as AnswerQualityScore;
  });
  skillsRun.push("answer-quality-evaluator");

  // 2. skill-signal-detector
  const skillFit = await detectSkillSignals({
    text: input.answerText,
    requiredSkills: input.requiredSkills,
    niceToHaveSkills: input.niceToHaveSkills,
    context: "answer",
  }).catch((e) => {
    errors.push(`skill-signal-detector: ${String(e)}`);
    return { required: 50, bonus: 50, composite: 50, detectedSkills: [] } as SkillFitScore;
  });
  skillsRun.push("skill-signal-detector");

  // 3. interview-coverage-engine — auto-detect covered competencies from answer
  const liveCoverageMap = getCoverageMap(input.sessionId);
  const newlyCovered = detectCoverageFromAnswer(
    input.sessionId,
    input.answerText,
    input.questionNumber ?? memory.totalTurns,
    answerQuality.composite
  );
  skillsRun.push("interview-coverage-engine");

  // 4. conversation-intelligence (deterministic)
  const conversationAnalysis = analyzeConversation({
    answerText: input.answerText,
    answerQualityScore: answerQuality.composite,
    followUpCount: input.followUpCount,
    timeRemainingSeconds: input.timeRemainingSeconds,
  });
  skillsRun.push("conversation-intelligence");

  // 5. adaptive-question-strategy (uses live coverage map)
  const effectiveCoverageMap = Object.keys(liveCoverageMap).length > 0
    ? liveCoverageMap
    : input.coverageMap;

  const nextAction = decideNextQuestion({
    answerQualityScore: answerQuality.composite,
    coverageMap: effectiveCoverageMap,
    timeRemainingSeconds: input.timeRemainingSeconds,
    engagementLevel: conversationAnalysis.engagementLevel,
    conversationAnalysis,
    questionCount: input.questionNumber,
  });
  skillsRun.push("adaptive-question-strategy");

  // 6. bias-mitigation-engine (mandatory gate)
  const biasAudit = runBiasAudit({
    score: answerQuality.composite,
    dimensionScores: [
      answerQuality.reasoning,
      answerQuality.clarity,
      answerQuality.specificity,
      answerQuality.completeness,
      answerQuality.relevance,
    ],
    answerText: input.answerText,
  });
  skillsRun.push("bias-mitigation-engine");
  answerQuality.composite = biasAudit.adjustedScore;

  // 7. candidate-context-memory — update with this turn's data
  updateSessionMemory({
    sessionId: input.sessionId,
    questionText: input.questionText,
    answerQualityScore: answerQuality.composite,
    engagementLevel: conversationAnalysis.engagementLevel,
    newSkillSignals: skillFit.detectedSkills,
    newWeaknessPatterns: conversationAnalysis.weaknessPatterns,
    competencyJustCovered: newlyCovered[0],
    followUpCountThisTurn: input.followUpCount,
  });

  return {
    answerQuality,
    skillFit,
    conversationAnalysis,
    nextAction,
    biasAudit,
    observability: {
      skillsRun,
      signalCount: skillFit.detectedSkills.length,
      biasAuditRan: true,
      executionMs: Date.now() - start,
      errors,
    },
  };
}

// ─── Pipeline: Interview Flow (Chat) ─────────────────────────────────────────
// Enriches the system prompt with skill intelligence for the interviewer LLM.
// Skills: interviewer-engine → conversation-intelligence → adaptive-question-strategy

export interface InterviewFlowContext {
  sessionId: string;
  answerText?: string;              // undefined on session start
  answerQualityScore?: number;
  followUpCount?: number;
  questionNumber?: number;
  timeRemainingSeconds?: number;
  coverageMap?: Record<string, boolean>;
  gapClusters?: string[];
  matchScore?: number;
  pressureLevel?: string;
  interviewType?: string;           // used to init coverage on first call
}

export interface InterviewFlowIntelligence {
  conversationAnalysis: ConversationAnalysis | null;
  nextAction: NextQuestionDecision | null;
  systemPromptAdditions: string;     // injected into the interviewer system prompt
  observability: SkillObservability;
}

export function orchestrateInterviewFlow(
  context: InterviewFlowContext
): InterviewFlowIntelligence {
  const start = Date.now();
  const skillsRun: string[] = [];

  // candidate-context-memory — load or initialize session state
  const memory = getSessionMemory(context.sessionId)
    ?? initSessionMemory(context.sessionId);
  skillsRun.push("candidate-context-memory");

  // interview-coverage-engine — ensure coverage map is initialized for this session
  const existingCoverage = getCoverageMap(context.sessionId);
  if (Object.keys(existingCoverage).length === 0) {
    initCoverage(context.sessionId, context.interviewType ?? "general");
  }

  if (!context.answerText) {
    // Session start — no answer to analyze yet; return memory context for prompt injection
    const memSummary = buildMemorySummary(memory);
    return {
      conversationAnalysis: null,
      nextAction: null,
      systemPromptAdditions: memSummary ? `INTERVIEW CONTEXT:\n${memSummary}` : "",
      observability: {
        skillsRun: [...skillsRun, "interviewer-engine"],
        signalCount: 0,
        biasAuditRan: false,
        executionMs: Date.now() - start,
        errors: [],
      },
    };
  }

  // conversation-intelligence
  const conversationAnalysis = analyzeConversation({
    answerText: context.answerText,
    answerQualityScore: context.answerQualityScore ?? 50,
    followUpCount: context.followUpCount ?? 0,
    timeRemainingSeconds: context.timeRemainingSeconds,
  });
  skillsRun.push("conversation-intelligence");

  // cognitive-interviewer-engine — derive strategy from session memory + conversation state
  const cognitiveAnalysis = analyzeCognitively({
    currentAnswer: context.answerText,
    currentQuestion: memory.questionsAsked[memory.questionsAsked.length - 1] ?? "",
    answerQualityScore: context.answerQualityScore ?? 50,
    conversationAnalysis,
    sessionMemory: memory,
    questionIndex: context.questionNumber ?? memory.totalTurns,
  });
  skillsRun.push("cognitive-interviewer-engine");

  // adaptive-question-strategy
  const nextAction = decideNextQuestion({
    answerQualityScore: context.answerQualityScore ?? 50,
    coverageMap: getCoverageMap(context.sessionId),
    timeRemainingSeconds: context.timeRemainingSeconds,
    engagementLevel: conversationAnalysis.engagementLevel,
    conversationAnalysis,
    questionCount: context.questionNumber,
  });
  skillsRun.push("adaptive-question-strategy");

  // Build system prompt additions from skill outputs
  const additions: string[] = [];

  // Inject session memory summary
  const memSummary = buildMemorySummary(memory);
  if (memSummary) {
    additions.push(`INTERVIEW CONTEXT:\n${memSummary}`);
  }

  // Cognitive strategy directive — use promptGuidance from engine if set, else fallback map
  if (cognitiveAnalysis.promptGuidance) {
    additions.push(cognitiveAnalysis.promptGuidance);
  }

  // Adaptive question signals
  if (nextAction.type === "close") {
    additions.push("SKILL SIGNAL: Wrap up the interview — you have covered enough ground. Move to the closing sequence.");
  } else if (nextAction.type === "followup" && conversationAnalysis.suggestedFollowUp) {
    additions.push(`SKILL SIGNAL: The last answer needs a follow-up. Suggested probe: "${conversationAnalysis.suggestedFollowUp}"`);
  } else if (nextAction.type === "next") {
    if (nextAction.difficulty === "harder") {
      additions.push("SKILL SIGNAL: Strong answer — escalate to a more challenging or technical question.");
    } else if (nextAction.difficulty === "easier") {
      additions.push("SKILL SIGNAL: Candidate engagement is low — ask a more open, conversational question to rebuild rapport.");
    }
    if (nextAction.competency && cognitiveAnalysis.strategy !== "cover_gap") {
      additions.push(`SKILL SIGNAL: Prioritize coverage of competency: ${nextAction.competency}.`);
    }
  }

  if (conversationAnalysis.weaknessPatterns.length > 0) {
    additions.push(`SKILL SIGNAL: Detected patterns: ${conversationAnalysis.weaknessPatterns.join(", ")}. Consider probing if not already followed up.`);
  }

  return {
    conversationAnalysis,
    nextAction,
    systemPromptAdditions: additions.join("\n"),
    observability: {
      skillsRun,
      signalCount: 0,
      biasAuditRan: false,
      executionMs: Date.now() - start,
      errors: [],
    },
  };
}

// ─── Pipeline: Session Evaluation (Post-Interview) ────────────────────────────
// Full multi-skill evaluation after interview completes.
// Skills: skill-signal-detector → candidate-evaluation-engine →
//         bias-mitigation-engine → hiring-signal-aggregator →
//         hiring-recommendation-engine

export interface SessionEvalPipelineInput {
  sessionId: string;
  roleTitle: string;
  transcriptText: string;
  perAnswerScores?: AnswerQualityScore[];  // from live answer evaluation
  requiredSkills?: string[];
  niceToHaveSkills?: string[];
  gapDiagnostics?: {
    matchScore?: number;
    gapClusters?: string[];
    strengthClusters?: string[];
    riskSignals?: string[];
    competencyAlignmentMatrix?: { competency: string; resumeStrength: number; jdWeight: number }[];
  };
  scoringWeights?: {
    communication?: number;
    technical?: number;
    leadership?: number;
    metrics?: number;
  };
}

export interface SessionEvalPipelineOutput {
  evaluation: CandidateEvaluation;
  signalBundle: HiringSignalBundle;
  hiringDecision: HiringDecision;
  observability: SkillObservability;
}

export async function orchestrateSessionEvaluation(
  input: SessionEvalPipelineInput
): Promise<SessionEvalPipelineOutput> {
  const start = Date.now();
  const skillsRun: string[] = [];
  const errors: string[] = [];

  // 1. skill-signal-detector — extract signals from full transcript
  const skillFit = await detectSkillSignals({
    text: input.transcriptText,
    requiredSkills: input.requiredSkills,
    niceToHaveSkills: input.niceToHaveSkills,
    context: "transcript",
  }).catch((e) => {
    errors.push(`skill-signal-detector: ${String(e)}`);
    return { required: 50, bonus: 50, composite: 50, detectedSkills: [] } as SkillFitScore;
  });
  skillsRun.push("skill-signal-detector");

  // 2. candidate-evaluation-engine — aggregate per-answer scores into competency map
  const perAnswerComposites = (input.perAnswerScores ?? []).map((s) => s.composite);
  const avgAnswerQuality =
    perAnswerComposites.length > 0
      ? Math.round(perAnswerComposites.reduce((a, b) => a + b, 0) / perAnswerComposites.length)
      : 60;

  const communicationScores = (input.perAnswerScores ?? []).map((s) => s.clarity);
  const avgCommunication =
    communicationScores.length > 0
      ? Math.round(communicationScores.reduce((a, b) => a + b, 0) / communicationScores.length)
      : 60;

  const avgReasoning = perAnswerComposites.length > 0
    ? Math.round((input.perAnswerScores ?? []).reduce((a, s) => a + s.reasoning, 0) / perAnswerComposites.length)
    : 60;

  // Build competency scores from diagnostics matrix + per-answer data
  const competencyScores: Record<string, CompetencyScore> = {};
  const matrix = input.gapDiagnostics?.competencyAlignmentMatrix ?? [];

  if (matrix.length > 0) {
    for (const item of matrix) {
      const baseScore = Math.round(item.resumeStrength * 100);
      competencyScores[item.competency] = {
        score: Math.min(100, Math.max(0, baseScore + Math.round(avgAnswerQuality * 0.2))),
        evidence: [],
        weight: item.jdWeight,
      };
    }
  } else {
    // Fallback: use per-answer data to build generic competency scores
    competencyScores["Technical Knowledge"] = { score: avgAnswerQuality, evidence: [], weight: 0.4 };
    competencyScores["Communication"] = { score: avgCommunication, evidence: [], weight: 0.3 };
    competencyScores["Problem Solving"] = { score: avgReasoning, evidence: [], weight: 0.3 };
  }

  const overallScore = Math.round(
    Object.values(competencyScores).reduce(
      (sum, c) => sum + c.score * c.weight,
      0
    ) / Math.max(Object.values(competencyScores).reduce((sum, c) => sum + c.weight, 0), 1)
  );

  const resumeFitScore = Math.round((input.gapDiagnostics?.matchScore ?? 0.65) * 100);

  // Detect red flags from per-answer evaluations
  const redFlags: RedFlag[] = [];
  for (const score of input.perAnswerScores ?? []) {
    for (const flag of score.redFlags ?? []) {
      redFlags.push({ category: "Answer Pattern", evidence: flag, severity: "medium" });
    }
  }

  skillsRun.push("candidate-evaluation-engine");

  // 3. bias-mitigation-engine
  const dimScores = Object.fromEntries(
    Object.entries(competencyScores).map(([k, v]) => [k, v.score])
  );
  const { auditedScores, summary: biasAuditSummary } = runBatchBiasAudit(
    dimScores,
    input.transcriptText.substring(0, 1000)
  );
  // Apply audited scores back
  for (const [key, score] of Object.entries(auditedScores)) {
    if (competencyScores[key]) competencyScores[key].score = score;
  }
  skillsRun.push("bias-mitigation-engine");

  const adjustedOverall = biasAuditSummary.adjustedScore;
  const finalOverall = Math.round((overallScore * 0.7) + (adjustedOverall * 0.3));

  // Build SWOT from gap diagnostics + skill signals
  const swot = {
    strengths: [
      ...(input.gapDiagnostics?.strengthClusters ?? []).slice(0, 3),
      ...skillFit.detectedSkills.filter((s) => s.confidence >= 80).slice(0, 2).map((s) => s.skill),
    ].slice(0, 5),
    weaknesses: (input.gapDiagnostics?.gapClusters ?? []).slice(0, 3),
    opportunities: skillFit.detectedSkills.filter((s) => s.type === "implicit").slice(0, 2).map((s) => s.skill),
    threats: (input.gapDiagnostics?.riskSignals ?? []).slice(0, 3),
  };

  const evaluation: CandidateEvaluation = {
    sessionId: input.sessionId,
    overallScore: Math.min(100, Math.max(0, finalOverall)),
    confidenceInterval: [Math.max(0, finalOverall - 8), Math.min(100, finalOverall + 8)],
    competencyScores,
    communicationScore: avgCommunication,
    resumeFitScore,
    swot,
    redFlags,
    skillSignals: skillFit.detectedSkills,
    sentimentArc: [],
    recommendation: computeRecommendation(finalOverall, resumeFitScore, redFlags),
    recommendationConfidence: computeConfidence(finalOverall, resumeFitScore),
    biasAudit: biasAuditSummary,
    evaluatedAt: new Date().toISOString(),
  };

  // 4. hiring-signal-aggregator
  const signalBundle = aggregateHiringSignals({
    sessionId: input.sessionId,
    competencyScores: finalOverall,
    reasoningDepth: avgReasoning,
    communicationScore: avgCommunication,
    skillSignalFit: skillFit.composite,
    resumeFitScore,
  });
  skillsRun.push("hiring-signal-aggregator");

  // 5. hiring-recommendation-engine
  const hiringDecision = generateHiringDecision({
    overallScore: evaluation.overallScore,
    resumeFitScore: evaluation.resumeFitScore,
    redFlags: evaluation.redFlags,
    confidenceInterval: evaluation.confidenceInterval,
    signalBundle,
  });
  skillsRun.push("hiring-recommendation-engine");

  return {
    evaluation,
    signalBundle,
    hiringDecision,
    observability: {
      skillsRun,
      signalCount: skillFit.detectedSkills.length,
      biasAuditRan: true,
      executionMs: Date.now() - start,
      errors,
    },
  };
}

// ─── Pipeline: Report Generation ─────────────────────────────────────────────
export interface ReportPipelineInput {
  sessionId: string;
  roleTitle: string;
  candidateName?: string;
  evaluation: CandidateEvaluation;
  hiringDecision: HiringDecision;
}

export async function orchestrateReportGeneration(
  input: ReportPipelineInput
): Promise<InterviewReport> {
  return generateInterviewReport(input);
}

// ─── Pipeline: Gap Diagnostics (enriched with skill layer) ───────────────────
export interface GapDiagnosticsEnrichment {
  strengthSignals: string[];
  gapSignals: string[];
  skillCoverage: number;          // 0-100
  biasAuditRan: boolean;
  observability: SkillObservability;
}

export async function orchestrateGapDiagnostics(
  resumeText: string,
  jdText: string,
  resumeIntelligence: any,
  jdIntelligence: any
): Promise<GapDiagnosticsEnrichment> {
  const start = Date.now();
  const skillsRun: string[] = [];
  const errors: string[] = [];

  // skill-signal-detector on resume text
  const resumeSignals = await detectSkillSignals({
    text: resumeText,
    requiredSkills: jdIntelligence?.required_skills ?? [],
    niceToHaveSkills: jdIntelligence?.evaluation_signals ?? [],
    context: "resume",
  }).catch((e) => {
    errors.push(`skill-signal-detector (resume): ${String(e)}`);
    return { required: 50, bonus: 50, composite: 50, detectedSkills: [] } as SkillFitScore;
  });
  skillsRun.push("skill-signal-detector");

  // bias audit on composite skill coverage score
  const biasAudit = runBiasAudit({
    score: resumeSignals.composite,
    scoreDimension: "technical",
  });
  skillsRun.push("bias-mitigation-engine");

  const strengthSignals = resumeSignals.detectedSkills
    .filter((s) => s.confidence >= 75)
    .map((s) => s.skill)
    .slice(0, 6);

  const jdRequired: string[] = jdIntelligence?.required_skills ?? [];
  const detectedSkillNames = resumeSignals.detectedSkills.map((s) => s.skill.toLowerCase());
  const gapSignals = jdRequired
    .filter((s) => !detectedSkillNames.some((d) => d.includes(s.toLowerCase())))
    .slice(0, 6);

  return {
    strengthSignals,
    gapSignals,
    skillCoverage: biasAudit.adjustedScore,
    biasAuditRan: true,
    observability: {
      skillsRun,
      signalCount: resumeSignals.detectedSkills.length,
      biasAuditRan: true,
      executionMs: Date.now() - start,
      errors,
    },
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function computeRecommendation(
  overall: number,
  resumeFit: number,
  redFlags: RedFlag[]
): CandidateEvaluation["recommendation"] {
  if (redFlags.some((f) => f.severity === "high")) return "no_hire";
  if (overall >= 82 && resumeFit >= 70) return "strong_hire";
  if (overall >= 68 && resumeFit >= 55) return "hire";
  if (overall >= 52) return "maybe";
  return "no_hire";
}

function computeConfidence(overall: number, resumeFit: number): number {
  const divergence = Math.abs(overall - resumeFit);
  if (divergence > 30) return 55;
  if (overall >= 82 && resumeFit >= 70) return 85;
  if (overall >= 68 && resumeFit >= 55) return 75;
  if (overall >= 52) return 60;
  return 70;
}
