// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/intelligence/coverage?sessionId=xxx
// POST /api/v1/intelligence/coverage  — initialize or update coverage
// ─────────────────────────────────────────────────────────────────────────────

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  initCoverage,
  getCoverageReport,
  detectCoverageFromAnswer,
  markCompetencyCovered,
  CORE_COMPETENCIES,
} from "@/lib/intelligence/coverage-engine";

// ─── GET — Current coverage report ───────────────────────────────────────────

export async function GET(req: NextRequest) {
  const sessionId = req.nextUrl.searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId is required" }, { status: 400 });
  }

  const report = getCoverageReport(sessionId);
  if (!report) {
    return NextResponse.json({
      ok: false,
      sessionId,
      message: "Coverage not initialized for this session. POST to initialize.",
      competencies: CORE_COMPETENCIES.map((c) => ({ id: c.id, label: c.label })),
    });
  }

  return NextResponse.json({ ok: true, ...report });
}

// ─── POST — Initialize or update coverage ────────────────────────────────────

interface CoveragePostBody {
  sessionId: string;
  action: "init" | "update" | "mark";
  interviewType?: "Technical" | "Behavioral" | "Mixed" | "System Design" | "Case Study";
  // For action=update: detect coverage from answer
  answerText?: string;
  questionIndex?: number;
  qualityScore?: number;
  // For action=mark: explicitly mark a competency covered
  competencyId?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body: CoveragePostBody = await req.json();
    const { sessionId, action } = body;

    if (!sessionId || !action) {
      return NextResponse.json(
        { error: "sessionId and action are required" },
        { status: 400 }
      );
    }

    if (action === "init") {
      const report = initCoverage(sessionId, body.interviewType ?? "Mixed");
      return NextResponse.json({ ok: true, ...report });
    }

    if (action === "update") {
      if (!body.answerText) {
        return NextResponse.json({ error: "answerText required for update" }, { status: 400 });
      }
      const covered = detectCoverageFromAnswer(
        sessionId,
        body.answerText,
        body.questionIndex ?? 0,
        body.qualityScore ?? 50
      );
      const report = getCoverageReport(sessionId);
      return NextResponse.json(
        report
          ? { ok: true, ...report, newlyCovered: covered }
          : { ok: false, sessionId, newlyCovered: covered, message: "Coverage not initialized for this session." }
      );
    }

    if (action === "mark") {
      if (!body.competencyId) {
        return NextResponse.json({ error: "competencyId required for mark" }, { status: 400 });
      }
      markCompetencyCovered(
        sessionId,
        body.competencyId,
        body.questionIndex ?? 0,
        body.qualityScore ?? 50
      );
      const report = getCoverageReport(sessionId);
      return NextResponse.json(
        report
          ? { ok: true, ...report }
          : { ok: false, sessionId, message: "Coverage not initialized for this session." }
      );
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Coverage operation failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
