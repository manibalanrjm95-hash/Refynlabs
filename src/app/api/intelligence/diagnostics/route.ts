// ─────────────────────────────────────────────────────────────────────────────
// Gap Diagnostics Route — Skill-Powered
// Skills: skill-signal-detector → candidate-evaluation-engine →
//         bias-mitigation-engine → adaptive-question-strategy
//
// Response contract UNCHANGED: { data: diagnosticsObject }
// Skill enrichment added as { skillEnrichment } — existing clients unaffected.
// ─────────────────────────────────────────────────────────────────────────────

import { getGeminiModel, parseModelJson } from "@/lib/api/gemini";
import { applyRateLimit, errorResponse, okResponse, safeJson } from "@/lib/api/http";
import { orchestrateGapDiagnostics } from "@/lib/skills/orchestrator";

interface DiagnosticsRequestBody {
    resumeIntelligence?: unknown;
    jdIntelligence?: unknown;
    resumeText?: string;
    jdText?: string;
}

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "gap-diagnostics", 20, 60_000);
        if (rateLimited) return rateLimited;

        const { resumeIntelligence, jdIntelligence, resumeText = "", jdText = "" } =
            await safeJson<DiagnosticsRequestBody>(req);

        if (!resumeIntelligence || !jdIntelligence) {
            return errorResponse("resumeIntelligence and jdIntelligence are required", 400);
        }

        const model = getGeminiModel();

        const prompt = `
            Perform a highly diagnostic Gap Analysis between the Candidate's Resume Intelligence and the Job Description Intelligence.

            Resume Intelligence:
            ${JSON.stringify(resumeIntelligence, null, 2)}

            Job Description Intelligence:
            ${JSON.stringify(jdIntelligence, null, 2)}

            CRITICAL INSTRUCTIONS:
            - You MUST produce realistic, non-zero resume_strength values wherever the candidate's skill_clusters, achievement_clusters, or leadership_signals show any evidence of competence.
            - Do NOT default resume_strength to 0.0 unless there is absolutely zero evidence of that competency in the resume intelligence.
            - Even partial skill overlap counts. If a skill is partially present or implied by experience, assign a proportional score (e.g., 0.3 to 0.7).
            - resume_strength of 0.0 should be rare and only used when the competency is completely absent from the resume data.
            - Gap Delta = resume_strength - jd_weight. Positive = exceeding requirement. Negative = gap.
            - match_score should reflect the true weighted average alignment, not a worst-case penalty.
            - Limit competency_alignment_matrix to the top 8-12 most important competencies from the JD (do not list every minor skill).

            Output ONLY this JSON with no extra text, no markdown, no comments:
            {
                "match_score": 0.72,
                "strength_clusters": ["skill or strength cluster name"],
                "gap_clusters": ["skill gap name"],
                "risk_signals": ["risk description"],
                "overqualification_flags": ["flag description"],
                "competency_alignment_matrix": [
                    {
                        "competency": "Competency Name",
                        "jd_weight": 0.9,
                        "resume_strength": 0.7,
                        "gap_delta": -0.2
                    }
                ]
            }
            All numeric values must be plain numbers (e.g. 0.75, not "0.75", not null, not a range).
            CRITICAL: NEVER use double quotes inside your string values. If you must quote a term, use single quotes (e.g. 'React' not "React"). Unescaped double quotes will crash the JSON parser.
        `;

        let diagnostics: unknown = null;
        let lastError: unknown = null;

        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                const result = await model.generateContent([
                    { text: "You are an elite diagnostic engine for candidate calibration. Output ONLY valid JSON. No markdown, no comments, no trailing commas." },
                    { text: prompt }
                ]);
                diagnostics = parseModelJson(result.response.text());
                break;
            } catch (parseErr) {
                lastError = parseErr;
                console.warn(`Gap Diagnostics parse attempt ${attempt + 1} failed:`, parseErr);
            }
        }

        if (!diagnostics) {
            console.error("Gap Diagnostics: all attempts failed:", lastError);
            return errorResponse("Failed to generate gap diagnostics — JSON parse error after retries", 500);
        }

        // ── Skill Layer: orchestrateGapDiagnostics ─────────────────────────────
        // Runs skill-signal-detector + bias-mitigation-engine on the raw text.
        // Enriches the base diagnostics with skill-layer signal analysis.
        // Runs in parallel with the response — errors are non-fatal.
        let skillEnrichment = null;
        try {
            skillEnrichment = await orchestrateGapDiagnostics(
                resumeText,
                jdText,
                resumeIntelligence,
                jdIntelligence
            );
        } catch (skillErr) {
            console.warn("Skill enrichment failed (non-fatal):", skillErr);
        }

        return okResponse({ data: diagnostics, skillEnrichment });
    } catch (error) {
        console.error("Gap Diagnostics Error:", error);
        return errorResponse("Failed to generate gap diagnostics", 500);
    }
}
