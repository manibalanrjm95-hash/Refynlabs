import type { PlanTier, FeatureFlag, FeatureFlagName } from "@/types";

export const FEATURE_FLAGS: Record<FeatureFlagName, FeatureFlag> = {
    unlimited_sessions: {
        name: "unlimited_sessions",
        description: "Remove the 2 sessions/week limit",
        minPlan: "pro",
    },
    advanced_analytics: {
        name: "advanced_analytics",
        description: "Access to radar charts, session comparison, and behavioral metrics",
        minPlan: "pro",
    },
    all_personalities: {
        name: "all_personalities",
        description: "Access to 'grilling' and custom interview personalities",
        minPlan: "pro",
    },
    resume_optimization: {
        name: "resume_optimization",
        description: "AI review and optimization of resume based on interview performance",
        minPlan: "pro",
    },
    executive_simulation: {
        name: "executive_simulation",
        description: "High-pressure, board-level interview simulation mode",
        minPlan: "elite",
    },
    deep_behavioral_insights: {
        name: "deep_behavioral_insights",
        description: "Micro-expression and tone analysis insights",
        minPlan: "elite",
    },
    advanced_speech_intelligence: {
        name: "advanced_speech_intelligence",
        description: "Real-time filler word and cadence tracking during voice mode",
        minPlan: "elite",
    },
    voice_livekit_mode: {
        name: "voice_livekit_mode",
        description: "LiveKit WebRTC real-time audio transport with turn detection and interruption handling",
        minPlan: "pro",
    },
    voice_streaming_mode: {
        name: "voice_streaming_mode",
        description: "Streaming pipeline: phrase-chunked SSE TTS for sub-300ms first audio delivery",
        minPlan: "pro",
    },
    voice_micro_interaction_mode: {
        name: "voice_micro_interaction_mode",
        description: "Human-like micro-interactions: backchanneling, early trigger, conversational overlap, thinking cues",
        minPlan: "pro",
    },
};

const PLAN_HIERARCHY: Record<PlanTier, number> = {
    free: 0,
    pro: 1,
    elite: 2,
};

/**
 * Checks if a given plan tier has access to a specific feature flag.
 */
export function hasAccess(userPlan: PlanTier, feature: FeatureFlagName): boolean {
    const flag = FEATURE_FLAGS[feature];
    if (!flag) return false;

    const userPlanLevel = PLAN_HIERARCHY[userPlan];
    const reqPlanLevel = PLAN_HIERARCHY[flag.minPlan];

    return userPlanLevel >= reqPlanLevel;
}

/**
 * Returns true if the LiveKit voice mode should be active.
 * Checks that LiveKit env vars are present (server-side safe).
 */
export function isLiveKitVoiceEnabled(): boolean {
    if (typeof process === 'undefined') return false;
    return !!(
        process.env.NEXT_PUBLIC_LIVEKIT_URL &&
        process.env.LIVEKIT_API_KEY
    );
}

/**
 * Returns true if the streaming voice pipeline (SSE phrase-chunked TTS) should be used.
 * Feature gate: NEXT_PUBLIC_VOICE_STREAMING env var must be set to "true".
 */
export function isStreamingVoiceEnabled(): boolean {
    if (typeof process === 'undefined') return false;
    return process.env.NEXT_PUBLIC_VOICE_STREAMING === 'true';
}

/**
 * Micro-interaction sub-feature config.
 * Read at runtime — all default to true when micro-interaction mode is enabled.
 */
export interface MicroInteractionConfig {
    backchanneling:  boolean;
    earlyTrigger:    boolean;
    overlap:         boolean;
    thinkingCues:    boolean;
}

/**
 * Returns micro-interaction config based on env vars.
 * Master gate: NEXT_PUBLIC_VOICE_MICRO_INTERACTIONS=true
 * Individual sub-features can be disabled via:
 *   NEXT_PUBLIC_MI_BACKCHANNELING=false
 *   NEXT_PUBLIC_MI_EARLY_TRIGGER=false
 *   NEXT_PUBLIC_MI_OVERLAP=false
 *   NEXT_PUBLIC_MI_THINKING_CUES=false
 */
export function getMicroInteractionConfig(): MicroInteractionConfig {
    if (typeof process === 'undefined') {
        return { backchanneling: false, earlyTrigger: false, overlap: false, thinkingCues: false };
    }
    const master = process.env.NEXT_PUBLIC_VOICE_MICRO_INTERACTIONS === 'true';
    if (!master) {
        return { backchanneling: false, earlyTrigger: false, overlap: false, thinkingCues: false };
    }
    const flag = (key: string, def = true) => process.env[key] !== 'false' && def;
    return {
        backchanneling: flag('NEXT_PUBLIC_MI_BACKCHANNELING'),
        earlyTrigger:   flag('NEXT_PUBLIC_MI_EARLY_TRIGGER'),
        overlap:        flag('NEXT_PUBLIC_MI_OVERLAP'),
        thinkingCues:   flag('NEXT_PUBLIC_MI_THINKING_CUES'),
    };
}
