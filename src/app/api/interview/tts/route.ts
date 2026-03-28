import { NextResponse } from "next/server";

export const runtime = "nodejs";

const { synthesizeSpeech } = require("../../../../../server/src/pipeline/ttsClient");

export async function POST(req: Request) {
    try {
        const { text } = await req.json();

        if (!text || typeof text !== "string") {
            return NextResponse.json({ error: "text is required" }, { status: 400 });
        }

        const result = await synthesizeSpeech(text);
        return NextResponse.json({
            audio: result.audioBuffer.toString("base64"),
            audioFormat: "mp3",
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to synthesize speech";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
