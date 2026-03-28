// ============================================================
// RefynLabs Interview Brain — Core Type Definitions
// All types used across the entire Interview Brain architecture
// ============================================================

import { FieldValue, Timestamp } from 'firebase-admin/firestore';

// ─── Session ────────────────────────────────────────────────

export type SessionStatus =
  | 'pending'
  | 'active'
  | 'paused'
  | 'completed'
  | 'abandoned'
  | 'expired';

export type SessionType =
  | 'standard'
  | 'second_chance'
  | 'mock'
  | 'multi_stage';

export interface InterviewSession {
  sessionId: string;
  enterpriseId: string;
  candidateId: string;
  roleId: string;
  status: SessionStatus;
  type: SessionType;
  consentRecord: ConsentRecord | null;
  transcript: TranscriptEntry[];
  scores: Record<string, number>;
  swot: SWOTAnalysis | null;
  redFlags: RedFlag[];
  resumeFitScore: number | null;
  sentimentArc: SentimentPoint[];
  createdAt: FieldValue | Timestamp;
  activatedAt?: FieldValue | Timestamp;
  completedAt?: FieldValue | Timestamp;
  expiresAt: FieldValue | Timestamp;
  config: EnterpriseInterviewConfig;
}

export interface ConsentRecord {
  candidateId: string;
  sessionId: string;
  timestamp: number;
  consentVersion: string;
  consentText: string;
}

// ─── Configuration ──────────────────────────────────────────

export interface EnterpriseInterviewConfig {
  enterpriseId: string;
  enterpriseName: string;
  personaName: string;
  roleTitle: string;
  roleId: string;
  tone: string;
  durationMinutes: number;
  language: string;
  objectives: string[];
  scoringRubric: ScoringRubric;
  questionBank: InterviewQuestion[];
  allowSecondChance: boolean;
  customBranding?: EnterpriseBranding;
}

export interface ScoringRubric {
  dimensions: ScoringDimension[];
}

export interface ScoringDimension {
  id: string;
  name: string;
  description: string;
  weight: number;          // 0–1, all dimensions must sum to 1
  required: boolean;
}

export interface EnterpriseBranding {
  logoUrl?: string;
  primaryColor?: string;
  companyName: string;
}

// ─── Questions ──────────────────────────────────────────────

export type QuestionDifficulty = 1 | 2 | 3 | 4 | 5;
export type QuestionMethodology = 'STAR' | 'situational' | 'competency' | 'technical' | 'opener';

export interface InterviewQuestion {
  id: string;
  question: string;
  competency: string;
  methodology: QuestionMethodology;
  difficulty: QuestionDifficulty;
  followUps: string[];
  scoringGuide: string;
  redFlagPatterns: string[];
  required: boolean;
  estimatedMinutes: number;
}

export interface NextQuestionDecision {
  type: 'followup' | 'next' | 'probe' | 'close';
  question?: InterviewQuestion;
  followUp?: string;
  probe?: string;
  reason: string;
}

// ─── Transcript ─────────────────────────────────────────────

export type SpeakerRole = 'interviewer' | 'candidate';

export interface TranscriptEntry {
  id: string;
  speaker: SpeakerRole;
  text: string;
  timestamp: number;
  durationMs: number;
  questionRef?: string;      // ID of the question this answers
  qualityScore?: number;     // Evaluated score (0–100)
  fillerWordCount?: number;
}

// ─── Evaluation Scores ──────────────────────────────────────

export interface AnswerQualityScore {
  reasoning: number;
  clarity: number;
  specificity: number;
  completeness: number;
  relevance: number;
  composite: number;
}

export interface ReasoningDepthScore {
  level: 1 | 2 | 3 | 4 | 5;
  score: number;
  signals: string[];
  firstPrinciples: boolean;
  systemsThinking: boolean;
  tradeOffAwareness: boolean;
  uncertaintyHandling: boolean;
}

export interface ProblemSolvingScore {
  style: 'analytical' | 'intuitive' | 'collaborative' | 'experimental';
  styleConfidence: number;
  overallScore: number;
  dimensions: {
    problemFraming: number;
    decomposition: number;
    hypothesisGeneration: number;
    solutionSelection: number;
    ambiguityComfort: number;
  };
  patternMatching: boolean;
  firstPrinciples: boolean;
}

export interface LearningAgilityScore {
  overall: number;
  components: {
    mentalAgility: number;
    peopleAgility: number;
    changeAgility: number;
    resultsAgility: number;
    selfAwareness: number;
  };
  genuine: boolean;
  evidenceCount: number;
  growthMindset: 'strong' | 'moderate' | 'fixed' | 'unclear';
}

export interface EmotionalIntelligenceScore {
  confidence: number;
  stress: number;
  engagement: number;
  selfAwareness: number;
}

export interface SentimentPoint {
  timestamp: number;
  questionRef: string;
  confidence: number;
  stress: number;
  engagement: number;
}

// ─── Candidate Evaluation ───────────────────────────────────

export type HiringRecommendation = 'strong_hire' | 'hire' | 'maybe' | 'no_hire';

export interface CandidateEvaluation {
  sessionId: string;
  enterpriseId: string;
  candidateId: string;
  overallScore: number;
  confidenceInterval: [number, number];
  competencyScores: Record<string, CompetencyScore>;
  communicationScore: number;
  resumeFitScore: number;
  swot: SWOTAnalysis;
  redFlags: RedFlag[];
  skillSignals: SkillSignal[];
  sentimentArc: SentimentPoint[];
  recommendation: HiringRecommendation;
  recommendationConfidence: number;
  evaluationVersion: string;
  evaluatedAt: FieldValue | Timestamp;
}

export interface CompetencyScore {
  score: number;
  evidence: string[];
  weight: number;
}

export interface SWOTAnalysis {
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
}

export interface RedFlag {
  category: string;
  evidence: string;
  severity: 'low' | 'medium' | 'high';
}

export interface SkillSignal {
  skill: string;
  type: 'explicit' | 'implicit';
  confidence: number;
  evidence: string;
}

// ─── Hiring Signal Bundle ───────────────────────────────────

export interface HiringSignalBundle {
  sessionId: string;
  enterpriseId: string;
  aggregatedScore: number;
  confidenceInterval: [number, number];
  topPositiveSignals: SignalEntry[];
  topNegativeSignals: SignalEntry[];
  signalConflicts: SignalConflict[];
  requiresHumanReview: boolean;
  bundleVersion: string;
}

export interface SignalEntry {
  signal: string;
  strength: number;
  evidence: string;
}

export interface SignalConflict {
  signal1: { source: string; value: number };
  signal2: { source: string; value: number };
  delta: number;
  resolution: 'average' | 'defer_to_higher_weight' | 'flag_for_review';
}

// ─── Events ─────────────────────────────────────────────────

export type BrainEventType =
  | 'session.initialized'
  | 'session.activated'
  | 'session.completed'
  | 'session.abandoned'
  | 'session.paused'
  | 'answer.received'
  | 'answer.evaluated'
  | 'question.delivered'
  | 'evaluation.complete'
  | 'recommendation.generated'
  | 'report.generated';

export interface BrainEvent {
  eventType: BrainEventType;
  sessionId: string;
  enterpriseId: string;
  candidateId: string;
  payload: Record<string, unknown>;
  timestamp: number;
  sourceLayer: string;
}

// ─── Skill Activation ───────────────────────────────────────

export interface SkillActivation {
  skillName: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  latencyMs?: number;
  error?: string;
}

export interface LayerResult<T> {
  success: boolean;
  data: T | null;
  skillActivations: SkillActivation[];
  latencyMs: number;
  error?: string;
}
