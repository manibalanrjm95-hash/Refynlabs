// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/evaluate/answer
// Skill Pipeline: answer-quality-evaluator → skill-signal-detector →
//                 conversation-intelligence → adaptive-question-strategy →
//                 bias-mitigation-engine
//
// Called after each candidate answer in live or async evaluation modes.
// Returns full skill-layer evaluation with next-action decision.
// ─────────────────────────────────────────────────────────────────────────────

import { applyRateLimit, errorResponse, okResponse, safeJson } from "@/lib/api/http";
import { orchestrateAnswerEvaluation } from "@/lib/skills/orchestrator";
import type { AnswerEvalPipelineInput } from "@/lib/skills/orchestrator";

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "v1-evaluate-answer", 30, 60_000);
        if (rateLimited) return rateLimited;

        const body = await safeJson<Partial<AnswerEvalPipelineInput>>(req);

        if (!body.questionText || !body.answerText || !body.sessionId) {
            return errorResponse("sessionId, questionText, and answerText are required", 400);
        }

        if (body.answerText.length > 10_000) {
            return errorResponse("answerText exceeds maximum allowed length", 413);
        }

        const result = await orchestrateAnswerEvaluation({
            sessionId: body.sessionId,
            questionText: body.questionText,
            answerText: body.answerText,
            expectedConcepts: body.expectedConcepts,
            requiredSkills: body.requiredSkills,
            niceToHaveSkills: body.niceToHaveSkills,
            followUpCount: body.followUpCount ?? 0,
            questionNumber: body.questionNumber ?? 1,
            timeRemainingSeconds: body.timeRemainingSeconds,
            coverageMap: body.coverageMap,
            interviewType: body.interviewType,
        });

        return okResponse({ data: result });
    } catch (error) {
        console.error("v1/evaluate/answer Error:", error);
        return errorResponse("Failed to evaluate answer", 500);
    }
}
