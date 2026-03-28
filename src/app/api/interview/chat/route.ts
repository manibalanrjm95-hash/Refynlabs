import { NextResponse } from "next/server";
import { generateInterviewResponse } from "@/lib/ai/response-generator";

interface ChatMessage {
  role: "user" | "model";
  content: string;
}

interface ChatRequestBody {
  message: string;
  history?: ChatMessage[];
  blueprint?: Record<string, unknown>;
  sessionId?: string;
  skillContext?: {
    answerQualityScore?: number;
    followUpCount?: number;
    questionNumber?: number;
    timeRemainingSeconds?: number;
    coverageMap?: Record<string, boolean>;
  };
}

export async function POST(req: Request) {
  try {
    const voiceServerUrl = process.env.NEXT_PUBLIC_VOICE_SERVER_URL ?? "http://localhost:3001";
    const { message, history = [], blueprint, sessionId, skillContext } =
      await req.json() as ChatRequestBody;

    if (!message || typeof message !== "string") {
      return NextResponse.json({ error: "message is required" }, { status: 400 });
    }

    const isStart = message === "__START_INTERVIEW__";
    const generated = await generateInterviewResponse({
      sessionId: sessionId || "default",
      transcriptText: isStart
        ? "Please begin the interview. Greet the candidate warmly and ask the first question."
        : message,
      conversationHistory: history.map((item) => ({
        role: item.role === "model" ? "ai" : "user",
        content: item.content,
      })),
      blueprint,
      skillContext,
    });

    const metricPosts: Promise<unknown>[] = [
      fetch(`${voiceServerUrl}/health/metrics/event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "reaction_type",
          payload: { reactionType: generated.reactionType },
        }),
      }),
    ];

    if (generated.usedMemoryReference) {
      metricPosts.push(fetch(`${voiceServerUrl}/health/metrics/event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "memory_reference", payload: {} }),
      }));
    }

    if (generated.voiceAnnotation.toneProfile) {
      const { energy, warmth, assertiveness } = generated.voiceAnnotation.toneProfile;
      metricPosts.push(fetch(`${voiceServerUrl}/health/metrics/event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "tone_profile",
          payload: { profileKey: `${energy}/${warmth}/${assertiveness}` },
        }),
      }));
    }

    void Promise.allSettled(metricPosts);

    return NextResponse.json({
      response: generated.responseText,
      skillData: {
        followUpType: generated.followUpType,
        reactionType: generated.reactionType,
        engagementLevel: generated.engagementLevel,
        skillsActivated: generated.skillsActivated,
      },
      voice: generated.voiceAnnotation,
      observability: generated.observability,
    });
  } catch (error) {
    console.error("Interview Chat Error:", error);
    const msg = error instanceof Error ? error.message : "Failed to generate interview response";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
