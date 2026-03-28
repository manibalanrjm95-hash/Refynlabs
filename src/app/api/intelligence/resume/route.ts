import { getGeminiModel, parseModelJson } from "@/lib/api/gemini";
import { applyRateLimit, errorResponse, okResponse, safeJson } from "@/lib/api/http";

interface ResumeRequestBody {
    resumeText?: string;
}

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "resume-intelligence", 20, 60_000);
        if (rateLimited) return rateLimited;

        const { resumeText } = await safeJson<ResumeRequestBody>(req);

        if (!resumeText || typeof resumeText !== "string") {
            return errorResponse("resumeText is required", 400);
        }
        if (resumeText.length < 30) {
            return errorResponse("resumeText is too short", 400);
        }
        if (resumeText.length > 150_000) {
            return errorResponse("resumeText exceeds maximum allowed length", 413);
        }

        const model = getGeminiModel();

        const prompt = `
            Perform a deep diagnostic intelligence extraction on the following resume content.
            
            Resume Content:
            ${resumeText}

            Output exactly this JSON structure:
            {
                "skill_clusters": ["string"],
                "achievement_clusters": ["string"],
                "leadership_signals": ["string"],
                "metrics_detected": ["string"],
                "experience_depth_score": 0.78,
                "communication_signal_score": 0.65
            }

            Ensure experience_depth_score and communication_signal_score are numbers between 0 and 1.
            CRITICAL: NEVER use double quotes inside your string values. If you must quote a term, use single quotes (e.g. 'React' not "React"). Unescaped double quotes will crash the JSON parser.
        `;

        const result = await model.generateContent([
            { text: "You are an expert talent intelligence engine. Output ONLY valid JSON." },
            { text: prompt }
        ]);

        const response = await result.response;
        const intelligence = parseModelJson(response.text());

        return okResponse({ data: intelligence });
    } catch (error) {
        console.error("Resume Intelligence Error:", error);
        return errorResponse(error instanceof Error ? error.message : "Failed to extract resume intelligence", 500);
    }
}
