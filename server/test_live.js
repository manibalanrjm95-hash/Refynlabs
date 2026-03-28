require('dotenv').config();
const { GoogleGenAI, Modality } = require('@google/genai');

async function test() {
    console.log("Testing Gemini Live API connection...");
    const ai = new GoogleGenAI({
        vertexai: true,
        project: process.env.GOOGLE_CLOUD_PROJECT,
        location: process.env.GOOGLE_CLOUD_LOCATION || 'us-central1'
    });

    try {
        const session = await ai.live.connect({
            model: 'gemini-2.0-flash-live-preview-04-09',
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: {
                            voiceName: "Aoede"
                        }
                    }
                }
            },
            callbacks: {
                onopen: () => console.log("SESSION OPENED!"),
                onmessage: (msg) => {
                    if (msg.serverContent && msg.serverContent.modelTurn) {
                        console.log("GOT MODEL RESPONSE! Parts:", msg.serverContent.modelTurn.parts?.length);
                    }
                    if (msg.serverContent && msg.serverContent.turnComplete) {
                        console.log("TURN COMPLETE - AI finished speaking.");
                        setTimeout(() => { session.close(); process.exit(0); }, 1000);
                    }
                },
                onerror: (e) => console.error("ERROR:", e),
                onclose: (e) => console.log("CLOSED:", e?.code, e?.reason)
            }
        });

        console.log("Session connected! Sending text message...");

        // Send a simple text prompt to trigger the AI to speak
        session.sendClientContent({
            turns: [{ role: "user", parts: [{ text: "Hello, introduce yourself briefly." }] }],
            turnComplete: true
        });

        // Timeout after 15s
        setTimeout(() => { console.log("Timeout."); process.exit(1); }, 15000);

    } catch (e) {
        console.error("CONNECTION FAILED:", e.message || e);
        process.exit(1);
    }
}

test();
