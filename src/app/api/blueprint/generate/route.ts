import { getGeminiModel, parseModelJson } from "@/lib/api/gemini";
import { applyRateLimit, errorResponse, okResponse, safeJson } from "@/lib/api/http";

interface BlueprintRequestBody {
    role?: string;
    seniority?: string;
    experience?: string;
    industry?: string;
    companyType?: string;
    resumeText?: string;
    jdText?: string;
    interviewType?: string;
    difficulty?: string;
    pressure?: string;
    scoring?: Record<string, number>;
}

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "blueprint-generate", 10, 60_000);
        if (rateLimited) return rateLimited;

        const body = await safeJson<BlueprintRequestBody>(req);
        const {
            role,
            seniority,
            experience,
            industry,
            companyType,
            resumeText,
            jdText,
            interviewType,
            difficulty,
            pressure,
            scoring
        } = body;

        if (!role || !seniority || !interviewType || !difficulty || !pressure) {
            return errorResponse("Missing required blueprint fields", 400);
        }
        if (!resumeText || !jdText) {
            return errorResponse("resumeText and jdText are required", 400);
        }
        if (resumeText.length > 150_000 || jdText.length > 150_000) {
            return errorResponse("Input content exceeds maximum allowed length", 413);
        }
        if (!scoring || typeof scoring !== "object") {
            return errorResponse("scoring configuration is required", 400);
        }

        const model = getGeminiModel();

        const prompt = `
            Build a structured Interview Blueprint for:
            Role: ${role} (${seniority}, ${experience} years exp)
            Industry: ${industry}
            Target Company: ${companyType}
            Interview Type: ${interviewType}
            Difficulty: ${difficulty}
            Pressure Level: ${pressure}

            Candidate Resume Content:
            ${resumeText}

            Job Description Content:
            ${jdText}

            Scoring Priorities (0-1 weight):
            ${JSON.stringify(scoring, null, 2)}

            Output exactly this JSON structure:
            {
                "competency_matrix": [
                    {"skill": "string", "level": "string", "indicators": ["string"]}
                ],
                "leadership_expectations": ["string"],
                "metrics_focus": ["string"],
                "domain_focus": ["string"],
                "question_clusters": [
                    {"theme": "string", "questions": ["string"]}
                ],
                "difficulty_calibration": "string",
                "pressure_mode": "string",
                "personality_recommendation": "string"
            }
        `;

        const result = await model.generateContent([
            { text: "You are a senior talent architect. Output ONLY valid JSON." },
            { text: prompt }
        ]);

        const response = await result.response;
        const blueprint = parseModelJson(response.text());

        return okResponse({ data: blueprint });
    } catch (error) {
        console.error("Blueprint Generation Error:", error);
        return errorResponse("Failed to generate blueprint", 500);
    }
}
