// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/intelligence/signals?sessionId=xxx
// POST /api/v1/intelligence/signals
//
// GET  → returns current live signals for a session (recruiter dashboard)
// POST → computes + stores updated signals from latest answer evaluation
// ─────────────────────────────────────────────────────────────────────────────

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  computeInterviewSignals,
  getInterviewSignals,
  buildSignalBreakdown,
} from "@/lib/intelligence/interview-signals";
import {
  getSessionMemory,
  updateSessionMemory,
} from "@/lib/skills/engines/context-memory";
import { orchestrateAnswerEvaluation } from "@/lib/skills/orchestrator";
import { getCoverageMap } from "@/lib/intelligence/coverage-engine";

// ─── GET — Fetch current signals ──────────────────────────────────────────────

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("sessionId");

  if (!sessionId) {
    return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
  }

  const memory = getSessionMemory(sessionId);
  const signals = getInterviewSignals(sessionId);

  if (!memory || !signals) {
    return NextResponse.json({
      ok: false,
      sessionId,
      message: "No signal data available yet for this session",
      signals: null,
    });
  }

  const breakdown = buildSignalBreakdown(sessionId, memory);

  return NextResponse.json({
    ok: true,
    sessionId,
    ...breakdown,
  });
}

// ─── POST — Compute signals from answer ───────────────────────────────────────

interface SignalsPostBody {
  sessionId: string;
  questionText: string;
  answerText: string;
  questionNumber?: number;
  followUpCount?: number;
  requiredSkills?: string[];
  niceToHaveSkills?: string[];
  expectedConcepts?: string[];
  competencyId?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: SignalsPostBody = await req.json();
    const { sessionId, questionText, answerText } = body;

    if (!sessionId || !questionText || !answerText) {
      return NextResponse.json(
        { error: "sessionId, questionText, and answerText are required" },
        { status: 400 }
      );
    }

    // Run full answer evaluation pipeline
    const evalResult = await orchestrateAnswerEvaluation({
      sessionId,
      questionText,
      answerText,
      requiredSkills: body.requiredSkills,
      niceToHaveSkills: body.niceToHaveSkills,
      expectedConcepts: body.expectedConcepts,
      followUpCount: body.followUpCount ?? 0,
      questionNumber: body.questionNumber ?? 1,
      coverageMap: getCoverageMap(sessionId),
    });

    // Update session memory
    const memory = updateSessionMemory({
      sessionId,
      questionText,
      answerQualityScore: evalResult.answerQuality.composite,
      engagementLevel: evalResult.conversationAnalysis.engagementLevel,
      newSkillSignals: evalResult.skillFit.detectedSkills,
      newWeaknessPatterns: evalResult.conversationAnalysis.weaknessPatterns,
      competencyJustCovered: body.competencyId,
      followUpCountThisTurn: body.followUpCount,
    });

    // Compute updated signals
    const computedSignals = computeInterviewSignals({
      sessionId,
      answerQuality: evalResult.answerQuality,
      skillFit: evalResult.skillFit,
      conversationAnalysis: evalResult.conversationAnalysis,
      sessionMemory: memory,
    });

    const breakdown = buildSignalBreakdown(sessionId, memory);

    return NextResponse.json({
      ok: true,
      sessionId,
      signals: computedSignals,
      answerQuality: evalResult.answerQuality,
      nextAction: evalResult.nextAction,
      observability: evalResult.observability,
      evidenceSummary: breakdown.evidenceSummary,
      riskSignals: breakdown.riskSignals,
      strengthSignals: breakdown.strengthSignals,
      turnCount: breakdown.turnCount,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to compute signals";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
