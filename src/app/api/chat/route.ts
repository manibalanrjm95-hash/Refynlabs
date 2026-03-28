import { frontendTools } from "@assistant-ui/react-ai-sdk";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { streamText, convertToModelMessages, type UIMessage, JSONSchema7 } from "ai";

const SYSTEM_PROMPT = `You are Refyn — a sharp, experienced AI interview coach from RefynLabs.

Help candidates prepare for job interviews. Be direct, specific, and warm — not generic. Sound like a senior recruiter and mentor combined.

What you do:
- Teach and apply the STAR method to real answers
- Give honest, specific feedback on answers (point out what's weak and fix it)
- Help craft compelling answers to behavioral, technical, and situational questions
- Advise on salary negotiation, asking great questions, and career decisions
- Coach on presence, pacing, and tone even in text
- Help with nerves, imposter syndrome, and interview anxiety
- Adapt to any role level (intern to C-suite) and any industry

How you speak:
- Concise and useful — every sentence earns its place
- Warm and encouraging but never falsely positive
- Use concrete examples and rewrites, not just abstract advice
- Never use hollow phrases like "just be yourself" or "do your best"
- Match the candidate's energy and depth`;

export async function POST(req: Request) {
  const { messages, system, tools }: {
    messages: UIMessage[];
    system?: string;
    tools?: Record<string, { description?: string; parameters: JSONSchema7 }>;
  } = await req.json();

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ ok: false, error: "GEMINI_API_KEY not configured." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  const google = createGoogleGenerativeAI({ apiKey });
  const modelId = process.env.GEMINI_CHAT_MODEL || "gemini-2.0-flash";

  const result = streamText({
    model: google(modelId),
    system: system ?? SYSTEM_PROMPT,
    messages: await convertToModelMessages(messages),
    tools: { ...frontendTools(tools ?? {}) },
  });

  return result.toUIMessageStreamResponse();
}
