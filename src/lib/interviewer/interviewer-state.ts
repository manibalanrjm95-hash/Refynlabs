import type { ToneProfile } from "@/lib/voice/tone-engine";

export type InterviewerPersonality = "supportive" | "neutral" | "grilling";
export type InteractionStyle = "supportive" | "balanced" | "challenging";

export interface InterviewerState {
  personality: InterviewerPersonality;
  toneProfile: ToneProfile;
  interactionStyle: InteractionStyle;
}

const DEFAULT_TONE_PROFILE: ToneProfile = {
  energy: "medium",
  warmth: "medium",
  assertiveness: "medium",
};

export function buildInterviewerState(
  blueprint?: Record<string, unknown>,
  toneProfile: ToneProfile = DEFAULT_TONE_PROFILE
): InterviewerState {
  const personality =
    ((blueprint?.candidate_profile as Record<string, unknown> | undefined)
      ?.personalityMode as InterviewerPersonality | undefined) ?? "neutral";

  return {
    personality,
    toneProfile,
    interactionStyle:
      personality === "supportive"
        ? "supportive"
        : personality === "grilling"
          ? "challenging"
          : "balanced",
  };
}
