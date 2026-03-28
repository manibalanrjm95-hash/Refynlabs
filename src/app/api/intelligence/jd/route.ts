import { getGeminiModel, parseModelJson } from "@/lib/api/gemini";
import { applyRateLimit, errorResponse, okResponse, safeJson } from "@/lib/api/http";

interface JdRequestBody {
    jdText?: string;
}

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "jd-intelligence", 20, 60_000);
        if (rateLimited) return rateLimited;

        const { jdText } = await safeJson<JdRequestBody>(req);

        if (!jdText || typeof jdText !== "string") {
            return errorResponse("jdText is required", 400);
        }
        if (jdText.length < 30) {
            return errorResponse("jdText is too short", 400);
        }
        if (jdText.length > 150_000) {
            return errorResponse("jdText exceeds maximum allowed length", 413);
        }

        const model = getGeminiModel();

        const prompt = `
            Perform a deep diagnostic intelligence extraction on the following Job Description (JD).
            
            Job Description Content:
            ${jdText}

            Output exactly this JSON structure:
            {
                "required_skills": ["string"],
                "required_competencies": ["string"],
                "leadership_expectations": ["string"],
                "technical_depth_required": 0.85,
                "behavioral_expectations": ["string"],
                "evaluation_signals": ["string"]
            }

            Ensure technical_depth_required is a number between 0 and 1.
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
        console.error("JD Intelligence Error:", error);
        return errorResponse(error instanceof Error ? error.message : "Failed to extract JD intelligence", 500);
    }
}
