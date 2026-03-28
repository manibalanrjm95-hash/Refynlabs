export type PlanTier = "free" | "pro" | "elite";

export interface User {
    id: string;
    email: string;
    name?: string;
    plan: PlanTier;
    createdAt: string;
}

export interface Plan {
    id: string;
    name: PlanTier;
    priceId: string; // Stripe Price ID
    features: string[];
    limits: {
        sessionsPerWeek: number | "unlimited";
        correctionDepth: "basic" | "advanced" | "deep";
    };
}

export interface Session {
    id: string;
    userId: string;
    blueprintId: string;
    status: "in_progress" | "completed" | "abandoned";
    startedAt: string;
    completedAt?: string;
    durationSeconds?: number;
}

export interface InterviewBlueprint {
    id: string;
    name: string;
    roleDescription: string;
    seniorityLevel: "junior" | "mid" | "senior" | "staff" | "executive";
    personalityMode: "supportive" | "neutral" | "grilling";
    questions: Omit<Question, "id">[];
}

export interface Question {
    id: string;
    blueprintId: string;
    text: string;
    expectedConcepts: string[];
    order: number;
}

export interface Answer {
    id: string;
    sessionId: string;
    questionId: string;
    answerText: string;

    // Scoring Fields
    clarityScore: number;
    structureScore: number;
    metricsScore: number;
    leadershipScore: number;
    domainDepthScore: number;
    communicationScore: number;
    fillerDensity: number;
    toneConfidenceEstimate: number;

    metricsBreakdown?: Record<string, any>;
    strengths: string[];
    weaknesses: string[];
    improvementSuggestions: string[];

    modelVersion: string; // e.g., "gpt-4-turbo-2024-04-09"
    createdAt: string;
}

export interface Metrics {
    id: string;
    userId: string;
    readinessScore: number;
    skillScores: Record<string, number>; // e.g., { "leadership": 85, "technical": 92 }
    updatedAt: string;
}

export interface ImprovementLog {
    id: string;
    userId: string;
    originalAnswerId: string;
    refinedAnswerText: string;
    scoreDelta: number;
    createdAt: string;
}

export interface Badge {
    id: string;
    userId: string;
    name: string;
    description: string;
    earnedAt: string;
    iconUrl: string;
}

export type FeatureFlagName =
    | "unlimited_sessions"
    | "advanced_analytics"
    | "all_personalities"
    | "resume_optimization"
    | "executive_simulation"
    | "deep_behavioral_insights"
    | "advanced_speech_intelligence"
    | "voice_livekit_mode"            // LiveKit real-time voice transport (Phase 17)
    | "voice_streaming_mode"          // Streaming pipeline: SSE phrase-chunked TTS
    | "voice_micro_interaction_mode"; // Backchanneling, early trigger, overlap, thinking cues

export interface FeatureFlag {
    name: FeatureFlagName;
    description: string;
    minPlan: PlanTier;
}

// ─── Skill System Types (re-exported for consumers) ──────────────────────────
export type {
    AnswerQualityScore,
    BiasAuditResult,
    CandidateEvaluation,
    CompetencyScore,
    ComplianceStatus,
    ConversationAnalysis,
    FollowUpTrigger,
    HiringDecision,
    HiringRecommendation,
    HiringSignalBundle,
    InterviewReport,
    NextQuestionDecision,
    RedFlag,
    SkillFitScore,
    SkillObservability,
    SkillSignal,
} from "@/lib/skills/types";
