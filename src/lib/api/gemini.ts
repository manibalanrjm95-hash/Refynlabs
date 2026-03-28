import { GoogleGenAI } from "@google/genai";

let _ai: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
    if (!_ai) {
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
        if (!apiKey) {
            throw new Error("Gemini API key not configured. Set GEMINI_API_KEY in your environment.");
        }
        _ai = new GoogleGenAI({ apiKey });
    }
    return _ai;
}

export function getGeminiChatModel() {
    const ai = getAI();
    return {
        startChat: (opts?: { history?: Array<{ role: string; parts: Array<{ text: string }> }> }) => {
            const history = opts?.history ?? [];
            return {
                sendMessage: async (text: string) => {
                    const contents = [
                        ...history,
                        { role: "user", parts: [{ text }] },
                    ];
                    const result = await ai.models.generateContent({
                        model: "gemini-2.5-flash",
                        contents,
                        config: {
                            maxOutputTokens: 2048,
                            thinkingConfig: { thinkingBudget: 0 },
                        },
                    });
                    return { response: { text: () => result.text ?? "" } };
                },
            };
        },
    };
}

export function getGeminiModel() {
    const ai = getAI();
    return {
        generateContent: async (parts: Array<{ text: string }>) => {
            const result = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: [{ role: "user", parts }],
                config: {
                    responseMimeType: "application/json",
                    maxOutputTokens: 8192,
                    thinkingConfig: { thinkingBudget: 0 },
                },
            });
            return { response: { text: () => result.text ?? "" } };
        },
    };
}

export function parseModelJson(raw: string) {
    // Strip markdown code fences and thinking-model preamble
    let sanitized = raw
        .replace(/```json\s*/gi, "")
        .replace(/```\s*/g, "")
        // Remove XML-style thinking tags some models emit
        .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
        // Normalize curly/smart quotes to straight quotes
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .trim();

    // Extract first top-level JSON object or array if surrounded by prose
    const jsonMatch = sanitized.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (jsonMatch) sanitized = jsonMatch[0];

    // Remove single-line comments (// ...)
    sanitized = sanitized.replace(/\/\/[^\n]*/g, "");

    // Remove block comments (/* ... */)
    sanitized = sanitized.replace(/\/\*[\s\S]*?\*\//g, "");

    // Remove bare ellipsis elements from arrays: ["a", ..., "b"] → ["a", "b"]
    sanitized = sanitized.replace(/,\s*\.\.\.\s*(?=[,\]])/g, "");
    sanitized = sanitized.replace(/\[\s*\.\.\.\s*,\s*/g, "[");
    sanitized = sanitized.replace(/\[\s*\.\.\.\s*\]/g, "[]");

    // Replace JSON5 / LLM-hallucinated non-values with null
    sanitized = sanitized.replace(/:\s*NaN\b/g, ": null");
    sanitized = sanitized.replace(/:\s*Infinity\b/g, ": null");
    sanitized = sanitized.replace(/:\s*-Infinity\b/g, ": null");
    sanitized = sanitized.replace(/:\s*undefined\b/g, ": null");

    // Remove trailing commas before ] or } (invalid in JSON)
    sanitized = sanitized.replace(/,(\s*[}\]])/g, "$1");

    // Fix unescaped control characters inside string literals.
    // Gemini 2.5 Flash (thinking model) often emits literal \n, \r, \t inside strings.
    sanitized = escapeControlCharsInStrings(sanitized);

    try {
        return JSON.parse(sanitized);
    } catch (err) {
        console.error("JSON PARSE ERROR on string:", JSON.stringify(sanitized));
        console.error("Original raw LLM string:", JSON.stringify(raw));
        throw err;
    }
}

/**
 * Scan JSON text character-by-character and escape any literal newline /
 * carriage-return / tab that appears inside a string literal.
 * This is the most reliable fix for the "Expected ',' or ']'" error
 * caused by Gemini inserting real line-breaks mid-string.
 */
function escapeControlCharsInStrings(s: string): string {
    let result = "";
    let inString = false;
    let i = 0;
    while (i < s.length) {
        const ch = s[i];
        if (inString) {
            if (ch === "\\") {
                // Pass the escape sequence through unchanged
                result += ch + (s[i + 1] ?? "");
                i += 2;
                continue;
            }
            if (ch === '"') {
                inString = false;
                result += ch;
                i++;
                continue;
            }
            // Escape ALL control characters illegal in JSON strings (U+0000–U+001F)
            const code = ch.charCodeAt(0);
            if (code < 0x20) {
                if (code === 0x0a) result += "\\n";
                else if (code === 0x0d) result += "\\r";
                else if (code === 0x09) result += "\\t";
                else result += `\\u${code.toString(16).padStart(4, "0")}`;
                i++;
                continue;
            }
            result += ch;
        } else {
            if (ch === '"') inString = true;
            result += ch;
        }
        i++;
    }
    return result;
}
