// ─────────────────────────────────────────────────────────────────────────────
// RefynLabs Skill System — Shared Types
// Every skill engine input/output shape lives here.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Answer Quality Evaluator ─────────────────────────────────────────────────
export interface AnswerQualityScore {
  reasoning: number;       // 0-100  depth of logic and causal thinking
  clarity: number;         // 0-100  how clearly expressed
  specificity: number;     // 0-100  concrete details vs vague generalities
  completeness: number;    // 0-100  all parts of question addressed
  relevance: number;       // 0-100  answer actually addresses the question
  composite: number;       // weighted average (weights: reasoning 0.30, clarity 0.20, specificity 0.25, completeness 0.15, relevance 0.10)
  redFlags: string[];      // detected red-flag language patterns
}

// ─── Skill Signal Detector ────────────────────────────────────────────────────
export interface SkillSignal {
  skill: string;
  type: "explicit" | "implicit";
  confidence: number;      // 0-100
  evidence: string;        // verbatim quote or paraphrase
}

export interface SkillFitScore {
  required: number;        // 0-100  required skills matched
  bonus: number;           // 0-100  nice-to-have skills matched
  composite: number;       // required * 0.8 + bonus * 0.2
  detectedSkills: SkillSignal[];
}

// ─── Conversation Intelligence ────────────────────────────────────────────────
export type FollowUpTrigger =
  | "too_brief"
  | "no_specifics"
  | "attribution_unclear"
  | "stalling"
  | "star_gap"
  | "thin_reasoning"
  | "experience_gap"
  | "none";

export interface ConversationAnalysis {
  needsFollowUp: boolean;
  trigger: FollowUpTrigger;
  suggestedFollowUp: string | null;
  weaknessPatterns: string[];
  engagementLevel: number; // 0-100 estimated from answer quality and pace
}

// ─── Adaptive Question Strategy ───────────────────────────────────────────────
export type NextQuestionType = "followup" | "next" | "close";
export type DifficultyLevel = "easier" | "same" | "harder";

export interface NextQuestionDecision {
  type: NextQuestionType;
  difficulty: DifficultyLevel;
  competency?: string;           // target competency if type === 'next'
  style?: "open" | "technical" | "behavioral";
  reason: string;
}

// ─── Bias Mitigation Engine ───────────────────────────────────────────────────
export type ComplianceStatus = "clean" | "adjusted" | "flagged_for_review";

export interface BiasAuditResult {
  originalScore: number;
  adjustedScore: number;
  adjustmentReason: string | null;
  flaggedPatterns: string[];
  complianceStatus: ComplianceStatus;
}

// ─── Candidate Evaluation ─────────────────────────────────────────────────────
export type HiringRecommendation = "strong_hire" | "hire" | "maybe" | "no_hire";

export interface CompetencyScore {
  score: number;
  evidence: string[];
  weight: number;
}

export interface RedFlag {
  category: string;
  evidence: string;
  severity: "low" | "medium" | "high";
}

export interface SentimentPoint {
  questionIndex: number;
  score: number;          // -1 to 1
  label: "positive" | "neutral" | "negative";
}

export interface CandidateEvaluation {
  sessionId: string;
  overallScore: number;
  confidenceInterval: [number, number];
  competencyScores: Record<string, CompetencyScore>;
  communicationScore: number;
  resumeFitScore: number;
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
  redFlags: RedFlag[];
  skillSignals: SkillSignal[];
  sentimentArc: SentimentPoint[];
  recommendation: HiringRecommendation;
  recommendationConfidence: number;
  biasAudit: BiasAuditResult;
  evaluatedAt: string;
}

// ─── Hiring Signal Bundle ─────────────────────────────────────────────────────
export interface SignalConflict {
  signal1: { source: string; value: number };
  signal2: { source: string; value: number };
  delta: number;
  resolution: "average" | "defer_to_higher_weight" | "flag_for_review";
}

export interface HiringSignalBundle {
  sessionId: string;
  aggregatedScore: number;
  confidenceInterval: [number, number];
  topPositiveSignals: { signal: string; strength: number; evidence: string }[];
  topNegativeSignals: { signal: string; strength: number; evidence: string }[];
  signalConflicts: SignalConflict[];
  requiresHumanReview: boolean;
  bundleVersion: string;
}

// ─── Hiring Decision ──────────────────────────────────────────────────────────
export interface HiringDecision {
  decision: HiringRecommendation;
  confidence: number;         // 0-100
  topReasons: string[];       // 3 evidence-based reasons
  risksIfHired: string[];
  requiresHumanReview: boolean;
  reviewReason?: string;
}

// ─── Interview Report ─────────────────────────────────────────────────────────
export interface InterviewReport {
  sessionId: string;
  generatedAt: string;
  roleTitle: string;
  candidateName?: string;
  executiveSummary: string;
  overallScore: number;
  recommendation: HiringRecommendation;
  recommendationConfidence: number;
  competencyScorecard: Record<string, { score: number; weight: number }>;
  communicationAssessment: { score: number; summary: string };
  swot: CandidateEvaluation["swot"];
  keyHighlights: { strengths: string[]; developmentAreas: string[] };
  redFlags: RedFlag[];
  hiringDecision: HiringDecision;
  biasAuditStatus: ComplianceStatus;
  evaluationVersion: string;
  disclaimer: string;
}

// ─── Orchestrator ─────────────────────────────────────────────────────────────
export type SkillDomain =
  | "interview_flow"
  | "answer_evaluation"
  | "session_evaluation"
  | "question_generation"
  | "hiring_decision"
  | "report_generation"
  | "candidate_intelligence"
  | "gap_diagnostics";

export interface SkillObservability {
  skillsRun: string[];
  signalCount: number;
  biasAuditRan: boolean;
  executionMs: number;
  errors: string[];
}
