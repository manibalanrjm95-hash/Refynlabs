import { applyRateLimit, errorResponse } from "@/lib/api/http";

export const runtime = "nodejs";

type IncomingMessage = { role: "user" | "assistant"; content: string };

const MODEL_CACHE_TTL_MS = 10 * 60_000;
let cachedModels: { expiresAt: number; models: string[] } | null = null;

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

function looksModelUnavailable(message: string) {
  const m = message.toLowerCase();
  return (
    m.includes("is not found") ||
    m.includes("not supported for generatecontent") ||
    m.includes("no longer available") ||
    m.includes("model is not available") ||
    m.includes("\"code\":404") ||
    m.includes("404")
  );
}

function looksRateLimited(message: string) {
  const m = message.toLowerCase();
  return m.includes("429") || m.includes("resource_exhausted") || m.includes("rate limit");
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
  if (cachedModels && Date.now() < cachedModels.expiresAt) return cachedModels.models;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`, {
      method: "GET",
      signal: controller.signal,
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) return [];
    const data: any = await res.json();
    const models = Array.isArray(data?.models) ? data.models : [];
    const usable = models
      .filter(
        (m: any) =>
          Array.isArray(m?.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent")
      )
      .map((m: any) => String(m?.name || ""))
      .filter(Boolean)
      .map((name: string) => (name.startsWith("models/") ? name.slice("models/".length) : name));

    cachedModels = { models: usable, expiresAt: Date.now() + MODEL_CACHE_TTL_MS };
    return usable;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function selectModels(apiKey: string) {
  const available = await listGenerateContentModels(apiKey);
  const set = new Set(available);

  const preferredOrder = [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-pro",
    "gemini-2.0-flash-lite",
    "gemini-2.0-flash-001",
  ];

  const envModel = (process.env.GEMINI_ASSISTANT_MODEL || process.env.GEMINI_CHAT_MODEL || "").trim();
  const candidates = uniqueStrings([
    ...(preferredOrder.filter((m) => set.has(m))),
    envModel,
    ...available.slice(0, 8),
  ]).filter((m) => !available.length || set.has(m) || m === envModel);

  return { available, candidates: candidates.length ? candidates : [envModel || ""] };
}

function toGeminiContents(messages: IncomingMessage[]) {
  return messages.map((m) => ({
    // Gemini API expects roles: "user" | "model"
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));
}

export async function POST(req: Request) {
  try {
    const rateLimited = applyRateLimit(req, "assistant-chat", 60, 60_000);
    if (rateLimited) return rateLimited;

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      return errorResponse("Gemini API key not configured (GEMINI_API_KEY).", 500, {
        code: "NO_API_KEY",
      });
    }

    const body = (await req.json()) as { threadId?: string; messages?: IncomingMessage[] };
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    if (!messages.length) {
      return errorResponse("No messages provided.", 400, { code: "NO_MESSAGES" });
    }

    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ apiKey });

    const { available, candidates } = await selectModels(apiKey);
    const system = {
      role: "user" as const,
      parts: [
        {
          text:
            "You are a premium interview preparation assistant.\n" +
            "- Ask clarifying questions before giving long answers.\n" +
            "- Provide follow-ups and practice questions.\n" +
            "- Be concise and structured.\n" +
            "- Do NOT reference any internal app flows, interviews, sessions, or blueprints.\n",
        },
      ],
    };

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start: async (controller) => {
        let lastErr: any = null;
        const skipped = new Set<string>();

        for (const model of candidates) {
          if (!model || skipped.has(model)) continue;

          try {
            const gen = await ai.models.generateContentStream({
              model,
              contents: [system, ...toGeminiContents(messages)],
              config: { temperature: 0.4, responseMimeType: "text/plain" },
            });

            let sentSoFar = "";
            for await (const chunk of gen) {
              const text = chunk.text ? String(chunk.text) : "";
              if (!text) continue;
              const delta = text.startsWith(sentSoFar) ? text.slice(sentSoFar.length) : text;
              sentSoFar = text;
              controller.enqueue(encoder.encode(`data: ${delta}\n\n`));
            }

            controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
            controller.close();
            return;
          } catch (err) {
            lastErr = err;
            const msg = summarizeError(err).message;
            if (looksModelUnavailable(msg)) {
              skipped.add(model);
              continue;
            }
            if (looksRateLimited(msg)) {
              await sleep(1200);
              continue;
            }
            break;
          }
        }

        const e = summarizeError(lastErr);
        const hint =
          available.length > 0
            ? `Set GEMINI_ASSISTANT_MODEL to one of: ${available.slice(0, 6).join(", ")}.`
            : "Check that your Gemini API key has access to a generateContent-capable model.";

        controller.enqueue(
          encoder.encode(
            `data: Sorry — I couldn’t respond. ${e.message}. ${hint}\n\n`
          )
        );
        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err: any) {
    console.error("Assistant chat error:", err);
    const e = summarizeError(err);
    return errorResponse("Assistant request failed.", 500, {
      code: "ASSISTANT_FAILED",
      message: e.message,
    });
  }
}
