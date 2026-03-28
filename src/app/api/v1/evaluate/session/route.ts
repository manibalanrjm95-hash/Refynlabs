// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/evaluate/session
// Skill Pipeline: skill-signal-detector → candidate-evaluation-engine →
//                 bias-mitigation-engine → hiring-signal-aggregator →
//                 hiring-recommendation-engine
//
// Called after an interview session completes.
// Returns full CandidateEvaluation, HiringSignalBundle, and HiringDecision.
// ─────────────────────────────────────────────────────────────────────────────

import { applyRateLimit, errorResponse, okResponse, safeJson } from "@/lib/api/http";
import { orchestrateSessionEvaluation } from "@/lib/skills/orchestrator";
import type { SessionEvalPipelineInput } from "@/lib/skills/orchestrator";

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "v1-evaluate-session", 10, 60_000);
        if (rateLimited) return rateLimited;

        const body = await safeJson<Partial<SessionEvalPipelineInput>>(req);

        if (!body.sessionId || !body.transcriptText || !body.roleTitle) {
            return errorResponse("sessionId, roleTitle, and transcriptText are required", 400);
        }

        if (body.transcriptText.length > 200_000) {
            return errorResponse("transcriptText exceeds maximum allowed length", 413);
        }

        const result = await orchestrateSessionEvaluation({
            sessionId: body.sessionId,
            roleTitle: body.roleTitle,
            transcriptText: body.transcriptText,
            perAnswerScores: body.perAnswerScores,
            requiredSkills: body.requiredSkills,
            niceToHaveSkills: body.niceToHaveSkills,
            gapDiagnostics: body.gapDiagnostics,
            scoringWeights: body.scoringWeights,
        });

        return okResponse({ data: result });
    } catch (error) {
        console.error("v1/evaluate/session Error:", error);
        return errorResponse("Failed to evaluate session", 500);
    }
}
