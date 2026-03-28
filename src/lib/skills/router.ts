// ─────────────────────────────────────────────────────────────────────────────
// RefynLabs Skill Router
// Maps every SkillDomain to its ordered skill execution chain.
// The orchestrator uses this to know which engines to run and in what order.
// ─────────────────────────────────────────────────────────────────────────────

import type { SkillDomain } from "./types";

export type SkillName =
  | "answer-quality-evaluator"
  | "skill-signal-detector"
  | "conversation-intelligence"
  | "adaptive-question-strategy"
  | "bias-mitigation-engine"
  | "hiring-signal-aggregator"
  | "hiring-recommendation-engine"
  | "candidate-evaluation-engine"
  | "interview-report-generator"
  | "recruiter-insights-engine"
  | "behavioral-interview-framework"
  | "technical-interview-generator"
  | "interview-difficulty-calibration"
  | "interviewer-engine"
  | "candidate-profile-adapter"
  | "skill-orchestration-optimizer"
  // Phase 2: Session memory — maintains per-session cognitive state
  | "candidate-context-memory"
  // Phase 3: Cognitive interview strategy engine
  | "cognitive-interviewer-engine"
  // Phase 6: Competency coverage tracking
  | "interview-coverage-engine";

// Ordered skill chains per domain.
// Skills execute left→right; each receives output from the previous stage.
export const SKILL_CHAINS: Record<SkillDomain, SkillName[]> = {
  // Live interview: context memory → cognitive strategy → conversation awareness → adaptive question
  interview_flow: [
    "candidate-context-memory",
    "interviewer-engine",
    "cognitive-interviewer-engine",
    "conversation-intelligence",
    "adaptive-question-strategy",
  ],

  // Evaluate a single candidate answer:
  // quality → signals → coverage → conversation → adaptive → bias gate
  answer_evaluation: [
    "answer-quality-evaluator",
    "skill-signal-detector",
    "interview-coverage-engine",
    "conversation-intelligence",
    "adaptive-question-strategy",
    "bias-mitigation-engine",
    "candidate-context-memory",  // update memory last (after all signals are available)
  ],

  // Full post-interview evaluation pipeline
  session_evaluation: [
    "candidate-context-memory",
    "candidate-evaluation-engine",
    "skill-signal-detector",
    "bias-mitigation-engine",
    "hiring-signal-aggregator",
    "hiring-recommendation-engine",
  ],

  // Blueprint / question bank generation
  question_generation: [
    "behavioral-interview-framework",
    "technical-interview-generator",
    "interview-difficulty-calibration",
    "adaptive-question-strategy",
  ],

  // Hire / no-hire decision
  hiring_decision: [
    "hiring-signal-aggregator",
    "hiring-recommendation-engine",
  ],

  // Report generation
  report_generation: [
    "interview-report-generator",
    "recruiter-insights-engine",
  ],

  // Candidate intelligence: resume + JD parsing
  candidate_intelligence: [
    "candidate-profile-adapter",
    "skill-signal-detector",
  ],

  // Gap diagnostics: competency alignment matrix
  gap_diagnostics: [
    "skill-signal-detector",
    "candidate-evaluation-engine",
    "bias-mitigation-engine",
    "adaptive-question-strategy",
  ],
};

// Human-readable label for logging / observability
export const SKILL_LABELS: Record<SkillName, string> = {
  "answer-quality-evaluator": "Answer Quality Evaluator",
  "skill-signal-detector": "Skill Signal Detector",
  "conversation-intelligence": "Conversation Intelligence",
  "adaptive-question-strategy": "Adaptive Question Strategy",
  "bias-mitigation-engine": "Bias Mitigation Engine",
  "hiring-signal-aggregator": "Hiring Signal Aggregator",
  "hiring-recommendation-engine": "Hiring Recommendation Engine",
  "candidate-evaluation-engine": "Candidate Evaluation Engine",
  "interview-report-generator": "Interview Report Generator",
  "recruiter-insights-engine": "Recruiter Insights Engine",
  "behavioral-interview-framework": "Behavioral Interview Framework",
  "technical-interview-generator": "Technical Interview Generator",
  "interview-difficulty-calibration": "Interview Difficulty Calibration",
  "interviewer-engine": "Interviewer Engine",
  "candidate-profile-adapter": "Candidate Profile Adapter",
  "skill-orchestration-optimizer": "Skill Orchestration Optimizer",
  "candidate-context-memory": "Candidate Context Memory",
  "cognitive-interviewer-engine": "Cognitive Interviewer Engine",
  "interview-coverage-engine": "Interview Coverage Engine",
};
