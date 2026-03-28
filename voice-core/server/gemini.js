import { WebSocket } from "ws";

export function setupGeminiConnection(config) {
  const GEMINI_WS_URL =
    "wss://generativelanguage.googleapis.com/ws/" +
    `google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${config.apiKey}`;

  const geminiWs = new WebSocket(GEMINI_WS_URL, { perMessageDeflate: false });

  const mode = config.mode || "interview";
  const systemPrompt = config.prompts[mode] || config.prompts.interview;

  const setupMessage = {
    setup: {
      model: `models/${config.model}`,
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Aoede" },
          },
        },
      },
      realtimeInputConfig: {
        automaticActivityDetection: {
          disabled: false,
          startOfSpeechSensitivity: "START_SENSITIVITY_HIGH",
          endOfSpeechSensitivity: "END_SENSITIVITY_HIGH",
          prefixPaddingMs: 20,
          silenceDurationMs: 150,
        },
      },
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
    },
  };

  return { geminiWs, setupMessage };
}
