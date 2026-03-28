import PDFParser from "pdf2json";
import { applyRateLimit, errorResponse, okResponse } from "@/lib/api/http";

export const runtime = "nodejs";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const SUPPORTED_TEXT_MIME_TYPES = ["text/plain"];

const MIN_EXTRACTED_CHARS = 80;
const MODEL_CACHE_TTL_MS = 10 * 60_000;

let cachedGeminiModels: { expiresAt: number; models: string[] } | null = null;

function normalizeExtractedText(text: string) {
    return text
        .replace(/[ \t]{2,}/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function sleep(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function summarizeError(err: any) {
    const message = err?.message ? String(err.message) : "Unknown error";
    const code = err?.code ? String(err.code) : undefined;
    const status = err?.status ? String(err.status) : undefined;
    const name = err?.name ? String(err.name) : undefined;
    return { message, code, status, name };
}

function looksRateLimited(message: string) {
    const m = message.toLowerCase();
    return m.includes("429") || m.includes("resource_exhausted") || m.includes("rate limit");
}

function looksModelUnavailable(message: string) {
    const m = message.toLowerCase();
    return (
        m.includes("is not found") ||
        m.includes("not supported for generatecontent") ||
        m.includes("no longer available to new users") ||
        m.includes("model is not available") ||
        m.includes("404")
    );
}

function uniqueStrings(items: string[]) {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const item of items) {
        const v = item.trim();
        if (!v) continue;
        if (seen.has(v)) continue;
        seen.add(v);
        out.push(v);
    }
    return out;
}

async function listGenerateContentModels(apiKey: string): Promise<string[]> {
    if (cachedGeminiModels && Date.now() < cachedGeminiModels.expiresAt) {
        return cachedGeminiModels.models;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`, {
            method: "GET",
            signal: controller.signal,
            headers: { "Content-Type": "application/json" },
        });
        if (!res.ok) {
            return [];
        }
        const data: any = await res.json();
        const models = Array.isArray(data?.models) ? data.models : [];
        const usable = models
            .filter((m: any) => Array.isArray(m?.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
            .map((m: any) => String(m?.name || ""))
            .filter(Boolean)
            .map((name: string) => (name.startsWith("models/") ? name.slice("models/".length) : name));

        cachedGeminiModels = { models: usable, expiresAt: Date.now() + MODEL_CACHE_TTL_MS };
        return usable;
    } catch {
        return [];
    } finally {
        clearTimeout(timeout);
    }
}

async function extractTextWithPdfParse(pdfBuffer: Buffer): Promise<string> {
    const mod = await import("pdf-parse");
    const pdfParse = (mod as any).default || (mod as any);
    const parsed = await pdfParse(pdfBuffer);
    return normalizeExtractedText(String(parsed?.text || ""));
}

async function extractTextWithGemini(pdfBuffer: Buffer): Promise<string> {
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
        throw new Error("Gemini API key not configured (GEMINI_API_KEY).");
    }

    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey });

    const primaryModel = process.env.GEMINI_DOC_EXTRACT_MODEL || "";
    const fallbackModelsEnv = process.env.GEMINI_DOC_EXTRACT_FALLBACK_MODELS;
    const configured = [
        primaryModel || "",
        ...(fallbackModelsEnv
            ? fallbackModelsEnv
                  .split(",")
                  .map((m) => m.trim())
                  .filter(Boolean)
            : []),
    ];

    const available = await listGenerateContentModels(apiKey);
    const availableSet = new Set(available);

    const preferredOrder = [
        "gemini-2.5-flash",
        "gemini-2.5-pro",
        "gemini-2.0-pro",
        "gemini-2.0-flash-lite",
        "gemini-2.0-flash-001",
        "gemini-2.0-flash",
    ];

    const preferredFromAvailable = preferredOrder.filter((m) => availableSet.has(m));
    const models = uniqueStrings([
        // prefer models we know are available (and likely stable)
        ...preferredFromAvailable,
        // then user-configured models (if available list is empty, we still try them)
        ...configured,
        // finally, whatever the API says is available
        ...available.slice(0, 5),
    ]).filter((m) => !available.length || availableSet.has(m) || configured.includes(m));

    if (models.length === 0) {
        throw new Error("No Gemini models available for generateContent on this API key.");
    }
    const prompt =
        "Extract the resume text from this PDF.\n" +
        "If the PDF contains images of text, perform OCR to recover the text.\n" +
        "Return ONLY the extracted text.\n" +
        "Preserve section breaks with newlines.\n" +
        "Do not add commentary, markdown, bullets, or JSON.";

    const timeoutMs = 45_000;
    const startedAt = Date.now();

    // Gemini API expects PDFs to be provided as uploaded files (fileData), not inlineData.
    // inlineData is intended for images/audio/video and can fail for PDFs.
    const backingBuffer = pdfBuffer.buffer as ArrayBuffer;
    const pdfArrayBuffer = backingBuffer.slice(
        pdfBuffer.byteOffset,
        pdfBuffer.byteOffset + pdfBuffer.byteLength
    );
    const pdfBlob = new Blob([pdfArrayBuffer], { type: "application/pdf" });

    let uploadedFileName: string | undefined;
    try {
        let uploaded: any;
        try {
            uploaded = await ai.files.upload({
                file: pdfBlob,
                config: { mimeType: "application/pdf", displayName: "resume.pdf" },
            });
        } catch (err) {
            const e = summarizeError(err);
            // Some environments use Vertex AI clients where file upload isn't supported.
            // Surface a clear error so the user can switch to a Gemini API key.
            throw new Error(`Gemini file upload failed: ${e.message}`);
        }

        uploadedFileName = uploaded.name;

        let ready = uploaded;
        while (ready.state === "PROCESSING") {
            if (Date.now() - startedAt > timeoutMs) {
                throw new Error("Gemini file processing timed out.");
            }
            await sleep(750);
            ready = await ai.files.get({ name: ready.name || "" });
        }

        if (ready.state === "FAILED") {
            throw new Error(ready.error?.message || "Gemini file processing failed.");
        }

        if (!ready.uri) {
            throw new Error("Gemini file upload missing URI.");
        }

        let lastError: any;
        const skipped = new Set<string>();
        for (const model of models) {
            if (skipped.has(model)) continue;
            for (let attempt = 1; attempt <= 2; attempt++) {
                try {
                    const response = await ai.models.generateContent({
                        model,
                        contents: [
                            {
                                role: "user",
                                parts: [
                                    { text: prompt },
                                    {
                                        fileData: {
                                            fileUri: ready.uri,
                                            mimeType: "application/pdf",
                                        },
                                    },
                                ],
                            },
                        ],
                        config: { responseMimeType: "text/plain", temperature: 0.1 },
                    });

                    const text = response.text ? String(response.text) : "";
                    const cleaned = normalizeExtractedText(text);
                    if (cleaned.length >= MIN_EXTRACTED_CHARS) {
                        return cleaned;
                    }
                    lastError = new Error("Gemini returned too little text.");
                    break; // try next model
                } catch (err) {
                    const msg = summarizeError(err).message;
                    if (!lastError) lastError = err;

                    if (looksModelUnavailable(msg)) {
                        skipped.add(model);
                        // Don't retry an unavailable model; move on immediately.
                        break;
                    }

                    if (looksRateLimited(msg) && attempt < 2) {
                        await sleep(1500);
                        continue;
                    }
                    if (attempt < 2) await sleep(500);
                }
            }
        }

        const e = summarizeError(lastError);
        const hint =
            available.length > 0
                ? `Try setting GEMINI_DOC_EXTRACT_MODEL to one of: ${available.slice(0, 5).join(", ")}.`
                : "Check that your Gemini API key has access to a generateContent-capable model.";
        throw new Error(`Gemini extraction failed: ${e.message}. ${hint}`);
    } finally {
        if (uploadedFileName) {
            try {
                await ai.files.delete({ name: uploadedFileName });
            } catch {
                // Best-effort cleanup.
            }
        }
    }
}

export async function POST(req: Request) {
    try {
        const rateLimited = applyRateLimit(req, "parse-pdf", 20, 60_000);
        if (rateLimited) return rateLimited;

        const formData = await req.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return errorResponse("No file provided", 400);
        }
        if (file.size === 0) {
            return errorResponse("Uploaded file is empty", 400);
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
            return errorResponse("File too large. Maximum allowed size is 10MB.", 413);
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

        if (isPdf) {
            // First: try local extraction (fast, no network). This solves most text-based PDFs.
            try {
                const parsed = await extractTextWithPdfParse(buffer);
                if (parsed.length >= MIN_EXTRACTED_CHARS) {
                    return okResponse({ text: parsed });
                }
            } catch (err) {
                console.error("pdf-parse extraction error:", err);
            }

            return await new Promise<Response>((resolve) => {
                // Use PDFParser without raw text mode — extract text from structured pdfData
                const pdfParser = new PDFParser();

                pdfParser.on("pdfParser_dataError", (errData: any) => {
                    console.error("PDF Parsing Error:", errData.parserError);
                    resolve(errorResponse("Failed to parse this PDF. Please re-export it (Print → Save as PDF) and try again.", 422));
                });

                pdfParser.on("pdfParser_dataReady", (pdfData: any) => {
                    try {
                        // pdf2json stores text in pdfData.Pages[].Texts[].R[].T (URL-encoded)
                        const pages: any[] = pdfData?.Pages || [];
                        const parts: string[] = [];

                        for (const page of pages) {
                            for (const textBlock of (page.Texts || [])) {
                                const lineTokens: string[] = [];
                                for (const run of (textBlock.R || [])) {
                                    if (run.T) {
                                        try {
                                            lineTokens.push(decodeURIComponent(run.T));
                                        } catch {
                                            lineTokens.push(run.T);
                                        }
                                    }
                                }
                                if (lineTokens.length > 0) {
                                    parts.push(lineTokens.join(""));
                                }
                            }
                            parts.push(""); // page separator
                        }

                        const text = normalizeExtractedText(parts.join("\n"));

                        if (text.length < MIN_EXTRACTED_CHARS) {
                            extractTextWithGemini(buffer)
                                .then((aiText) => {
                                    const cleaned = normalizeExtractedText(aiText);

                                    if (cleaned.length < MIN_EXTRACTED_CHARS) {
                                        resolve(
                                            errorResponse("Could not extract readable text from this PDF. Try a clearer scan or a PDF exported from Google Docs/Word.", 422, {
                                                code: "EXTRACT_EMPTY",
                                            })
                                        );
                                        return;
                                    }

                                    resolve(okResponse({ text: cleaned }));
                                })
                                .catch((err) => {
                                    const e = summarizeError(err);
                                    console.error("Gemini PDF extraction error:", err);
                                    resolve(
                                        errorResponse("Could not extract text from this PDF. Please try again.", 422, {
                                            code: "GEMINI_EXTRACT_FAILED",
                                            message: e.message,
                                        })
                                    );
                                });
                            return;
                        }
                        resolve(okResponse({ text }));
                    } catch (parseErr: any) {
                        console.error("PDF text extraction error:", parseErr);
                        resolve(errorResponse("Failed to extract text from PDF.", 500));
                    }
                });

                pdfParser.parseBuffer(buffer);
            });
        }

        const isTextMime = SUPPORTED_TEXT_MIME_TYPES.includes(file.type);
        const isTextFile = file.name.toLowerCase().endsWith(".txt");
        if (!isTextMime && !isTextFile) {
            return errorResponse("Unsupported file type. Please upload PDF or TXT.", 415);
        }

        // Fallback for .txt or other raw text formats
        const text = buffer.toString("utf-8");
        return okResponse({ text });
    } catch (error: any) {
        console.error("Document Upload Error:", error);
        return errorResponse(error.message || "Failed to process upload", 500);
    }
}
