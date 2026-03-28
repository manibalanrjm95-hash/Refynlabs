// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/report/generate
// Skill Pipeline: interview-report-generator → recruiter-insights-engine
//
// Generates a full structured interview report from a completed evaluation.
// Requires a CandidateEvaluation and HiringDecision from v1/evaluate/session.
// ─────────────────────────────────────────────────────────────────────────────

import { applyRateLimit, errorResponse, okResponse, safeJson } from "@/lib/api/http";
import { orchestrateReportGeneration } from "@/lib/skills/orchestrator";
import type { CandidateEvaluation, HiringDecision } from "@/lib/skills/types";

interface ReportRequestBody {
    sessionId?: string;
    roleTitle?: string;
    candidateName?: string;
    evaluation?: CandidateEvaluation;
    hiringDecision?: HiringDecision;
}

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "v1-report-generate", 5, 60_000);
        if (rateLimited) return rateLimited;

        const body = await safeJson<ReportRequestBody>(req);

        if (!body.sessionId || !body.roleTitle || !body.evaluation || !body.hiringDecision) {
            return errorResponse(
                "sessionId, roleTitle, evaluation, and hiringDecision are required",
                400
            );
        }

        const report = await orchestrateReportGeneration({
            sessionId: body.sessionId,
            roleTitle: body.roleTitle,
            candidateName: body.candidateName,
            evaluation: body.evaluation,
            hiringDecision: body.hiringDecision,
        });

        return okResponse({ data: report });
    } catch (error) {
        console.error("v1/report/generate Error:", error);
        return errorResponse("Failed to generate report", 500);
    }
}
