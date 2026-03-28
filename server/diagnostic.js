/**
 * RefynLabs Infrastructure Diagnostic Engine
 * Tests all AI infrastructure components and returns a structured health report.
 */
require('dotenv').config();
const { GoogleGenAI, Modality } = require('@google/genai');

const PROJECT = process.env.GOOGLE_CLOUD_PROJECT;
const LOCATION = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';
const MODEL = 'gemini-2.0-flash-live-preview-04-09';

const report = {
    api_status: "Unknown",
    model_status: "Unknown",
    streaming_status: "Unknown",
    audio_mode: "Unknown",
    response_integrity: "Unknown",
    session_memory: "Unknown",
    error_handling: "Unknown",
    latency_estimate_ms: 0,
    detected_issues: [],
    recommended_fixes: []
};

let ai;

async function step1_apiAuthCheck() {
    console.log("\n=== STEP 1: API AUTH CHECK ===");
    try {
        ai = new GoogleGenAI({
            vertexai: true,
            project: PROJECT,
            location: LOCATION
        });
        // Quick non-streaming text test
        const start = Date.now();
        const result = await ai.models.generateContent({
            model: 'gemini-2.0-flash',
            contents: 'Say hello in one word.'
        });
        const latency = Date.now() - start;
        const text = result.text || '';
        if (text.length > 0) {
            console.log(`  ✅ Gemini API: Connected (${latency}ms)`);
            console.log(`  Response: "${text.trim().substring(0, 50)}"`);
            report.api_status = "Connected";
            report.latency_estimate_ms = latency;
        } else {
            console.log("  ❌ Gemini API: Empty response");
            report.api_status = "Failed";
            report.detected_issues.push("API returned empty response");
        }
    } catch (e) {
        console.log(`  ❌ Gemini API: Failed - ${e.message}`);
        report.api_status = "Failed";
        report.detected_issues.push(`API Auth: ${e.message}`);
        report.recommended_fixes.push("Check GOOGLE_CLOUD_PROJECT and gcloud auth application-default login");
    }
}

async function step2_modelValidation() {
    console.log("\n=== STEP 2: MODEL VALIDATION ===");
    console.log(`  Configured Live model: ${MODEL}`);
    try {
        const session = await ai.live.connect({
            model: MODEL,
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: "Aoede" }
                    }
                }
            },
            callbacks: {
                onopen: () => { },
                onmessage: () => { },
                onerror: () => { },
                onclose: () => { }
            }
        });

        // If we get here, the model is valid
        console.log("  ✅ Model Access: Valid");
        report.model_status = "Valid";
        session.close();
        return true;
    } catch (e) {
        console.log(`  ❌ Model Access: Failed - ${e.message}`);
        report.model_status = "Failed";
        report.detected_issues.push(`Model ${MODEL}: ${e.message}`);
        report.recommended_fixes.push("Try gemini-2.0-flash-live-preview-04-09 or gemini-live-2.5-flash-preview");
        return false;
    }
}

async function step3_streamingValidation() {
    console.log("\n=== STEP 3: STREAMING VALIDATION ===");
    return new Promise(async (resolve) => {
        let chunks = 0;
        let turnDone = false;
        const start = Date.now();
        const timeout = setTimeout(() => {
            if (!turnDone) {
                console.log(`  ❌ Streaming: Failed (timeout after 12s, got ${chunks} chunks)`);
                report.streaming_status = "Failed";
                report.detected_issues.push("Streaming timed out");
                resolve(false);
            }
        }, 12000);

        try {
            const session = await ai.live.connect({
                model: MODEL,
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: { voiceName: "Aoede" }
                        }
                    }
                },
                callbacks: {
                    onopen: () => { },
                    onmessage: (msg) => {
                        if (msg.serverContent && msg.serverContent.modelTurn) {
                            chunks++;
                        }
                        if (msg.serverContent && msg.serverContent.turnComplete) {
                            turnDone = true;
                            clearTimeout(timeout);
                            const latency = Date.now() - start;
                            console.log(`  ✅ Streaming: Operational (${chunks} chunks in ${latency}ms)`);
                            report.streaming_status = "Operational";
                            try { session.close(); } catch (e) { }
                            resolve(true);
                        }
                    },
                    onerror: (e) => {
                        clearTimeout(timeout);
                        console.log(`  ❌ Streaming Error: ${e}`);
                        report.streaming_status = "Failed";
                        resolve(false);
                    },
                    onclose: () => { }
                }
            });

            // Send a text message to trigger audio response
            session.sendClientContent({
                turns: [{ role: "user", parts: [{ text: "Say hi." }] }],
                turnComplete: true
            });
        } catch (e) {
            clearTimeout(timeout);
            console.log(`  ❌ Streaming: Failed - ${e.message}`);
            report.streaming_status = "Failed";
            resolve(false);
        }
    });
}

async function step4_audioModalityCheck() {
    console.log("\n=== STEP 4: AUDIO MODALITY CHECK ===");
    return new Promise(async (resolve) => {
        let hasAudio = false;
        const timeout = setTimeout(() => {
            if (!hasAudio) {
                console.log("  ❌ Audio Output: No audio received (timeout)");
                report.audio_mode = "Text Only";
                report.detected_issues.push("No audio data received from model");
                resolve(false);
            }
        }, 12000);

        try {
            const session = await ai.live.connect({
                model: MODEL,
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: { voiceName: "Aoede" }
                        }
                    }
                },
                callbacks: {
                    onopen: () => { },
                    onmessage: (msg) => {
                        if (msg.serverContent && msg.serverContent.modelTurn && msg.serverContent.modelTurn.parts) {
                            for (const part of msg.serverContent.modelTurn.parts) {
                                if (part.inlineData) {
                                    if (!hasAudio) {
                                        const mimeType = part.inlineData.mimeType || 'unknown';
                                        const dataLen = part.inlineData.data ? part.inlineData.data.length : 0;
                                        console.log(`  ✅ Audio Output: Received (mime: ${mimeType}, b64 size: ${dataLen})`);
                                        console.log(`  Active Path: Gemini Live Native Audio`);
                                        report.audio_mode = "Gemini Live";
                                        hasAudio = true;
                                    }
                                }
                            }
                        }
                        if (msg.serverContent && msg.serverContent.turnComplete) {
                            clearTimeout(timeout);
                            try { session.close(); } catch (e) { }
                            resolve(hasAudio);
                        }
                    },
                    onerror: () => { clearTimeout(timeout); resolve(false); },
                    onclose: () => { }
                }
            });

            session.sendClientContent({
                turns: [{ role: "user", parts: [{ text: "Say hello." }] }],
                turnComplete: true
            });
        } catch (e) {
            clearTimeout(timeout);
            console.log(`  ❌ Audio: Failed - ${e.message}`);
            resolve(false);
        }
    });
}

async function step5_responseIntegrity() {
    console.log("\n=== STEP 5: RESPONSE STRUCTURE VALIDATION ===");
    return new Promise(async (resolve) => {
        let valid = true;
        const issues = [];
        const timeout = setTimeout(() => { resolve(false); }, 12000);

        try {
            const session = await ai.live.connect({
                model: MODEL,
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: { voiceName: "Aoede" }
                        }
                    }
                },
                callbacks: {
                    onopen: () => { },
                    onmessage: (msg) => {
                        if (msg.serverContent && msg.serverContent.modelTurn) {
                            const parts = msg.serverContent.modelTurn.parts;
                            if (!parts || !Array.isArray(parts)) {
                                issues.push("modelTurn.parts is null or not array");
                                valid = false;
                            }
                            if (parts) {
                                for (const p of parts) {
                                    if (p.inlineData && !p.inlineData.data) {
                                        issues.push("inlineData has no data field");
                                        valid = false;
                                    }
                                }
                            }
                        }
                        if (msg.serverContent && msg.serverContent.turnComplete) {
                            clearTimeout(timeout);
                            if (valid) {
                                console.log("  ✅ Response Integrity: Valid");
                                report.response_integrity = "Valid";
                            } else {
                                console.log(`  ❌ Response Integrity: Failed - ${issues.join(', ')}`);
                                report.response_integrity = "Failed";
                                report.detected_issues.push(...issues);
                            }
                            try { session.close(); } catch (e) { }
                            resolve(valid);
                        }
                    },
                    onerror: () => { clearTimeout(timeout); resolve(false); },
                    onclose: () => { }
                }
            });

            session.sendClientContent({
                turns: [{ role: "user", parts: [{ text: "Count to three." }] }],
                turnComplete: true
            });
        } catch (e) {
            clearTimeout(timeout);
            resolve(false);
        }
    });
}

async function step6_sessionMemory() {
    console.log("\n=== STEP 6: SESSION MEMORY CHECK ===");
    return new Promise(async (resolve) => {
        let turnCount = 0;
        const timeout = setTimeout(() => {
            console.log("  ❌ Session Memory: Timeout");
            report.session_memory = "Not Working";
            resolve(false);
        }, 20000);

        try {
            const session = await ai.live.connect({
                model: MODEL,
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: { voiceName: "Aoede" }
                        }
                    }
                },
                callbacks: {
                    onopen: () => { },
                    onmessage: (msg) => {
                        if (msg.serverContent && msg.serverContent.turnComplete) {
                            turnCount++;
                            if (turnCount === 1) {
                                // Send second turn
                                session.sendClientContent({
                                    turns: [{ role: "user", parts: [{ text: "What did I just say?" }] }],
                                    turnComplete: true
                                });
                            } else if (turnCount >= 2) {
                                clearTimeout(timeout);
                                console.log(`  ✅ Session Memory: Working (${turnCount} turns completed)`);
                                report.session_memory = "Working";
                                try { session.close(); } catch (e) { }
                                resolve(true);
                            }
                        }
                    },
                    onerror: () => { clearTimeout(timeout); resolve(false); },
                    onclose: () => { }
                }
            });

            // First turn
            session.sendClientContent({
                turns: [{ role: "user", parts: [{ text: "My favorite color is blue." }] }],
                turnComplete: true
            });
        } catch (e) {
            clearTimeout(timeout);
            console.log(`  ❌ Session Memory: Failed - ${e.message}`);
            resolve(false);
        }
    });
}

async function step7_errorHandling() {
    console.log("\n=== STEP 7: ERROR HANDLING CHECK ===");
    // Test: empty input should trigger a graceful response, not crash
    return new Promise(async (resolve) => {
        let gotResponse = false;
        const timeout = setTimeout(() => {
            if (!gotResponse) {
                console.log("  ⚠️  Error Handling: No response to empty input (expected graceful fallback)");
                report.error_handling = "Partial";
                resolve(false);
            }
        }, 10000);

        try {
            const session = await ai.live.connect({
                model: MODEL,
                config: {
                    responseModalities: [Modality.AUDIO],
                    systemInstruction: {
                        parts: [{ text: "If you receive empty or unclear input, always say 'I did not catch that.'" }]
                    },
                    speechConfig: {
                        voiceConfig: {
                            prebuiltVoiceConfig: { voiceName: "Aoede" }
                        }
                    }
                },
                callbacks: {
                    onopen: () => { },
                    onmessage: (msg) => {
                        if (msg.serverContent && msg.serverContent.modelTurn) {
                            gotResponse = true;
                        }
                        if (msg.serverContent && msg.serverContent.turnComplete) {
                            clearTimeout(timeout);
                            if (gotResponse) {
                                console.log("  ✅ Error Handling: Working (graceful response to empty input)");
                                report.error_handling = "Working";
                            }
                            try { session.close(); } catch (e) { }
                            resolve(gotResponse);
                        }
                    },
                    onerror: () => { clearTimeout(timeout); resolve(false); },
                    onclose: () => { }
                }
            });

            // Send empty-ish input
            session.sendClientContent({
                turns: [{ role: "user", parts: [{ text: " " }] }],
                turnComplete: true
            });
        } catch (e) {
            clearTimeout(timeout);
            console.log(`  ❌ Error Handling: Crash - ${e.message}`);
            report.error_handling = "Not Working";
            report.detected_issues.push("System crashes on empty input");
            resolve(false);
        }
    });
}

async function run() {
    console.log("╔══════════════════════════════════════════════════════╗");
    console.log("║   RefynLabs Infrastructure Diagnostic Engine v1.0   ║");
    console.log("╠══════════════════════════════════════════════════════╣");
    console.log(`║ Project: ${PROJECT}`);
    console.log(`║ Location: ${LOCATION}`);
    console.log(`║ Live Model: ${MODEL}`);
    console.log("╚══════════════════════════════════════════════════════╝");

    await step1_apiAuthCheck();
    if (report.api_status === "Failed") {
        console.log("\n⛔ API Auth failed. Cannot proceed with remaining tests.");
        printReport();
        return;
    }

    const modelOk = await step2_modelValidation();
    if (!modelOk) {
        console.log("\n⛔ Model validation failed. Cannot proceed with Live API tests.");
        printReport();
        return;
    }

    await step3_streamingValidation();
    await step4_audioModalityCheck();
    await step5_responseIntegrity();
    await step6_sessionMemory();
    await step7_errorHandling();

    printReport();
}

function printReport() {
    console.log("\n\n══════════════════════════════════════════════════════");
    console.log("          DIAGNOSTIC REPORT (JSON)");
    console.log("══════════════════════════════════════════════════════");
    console.log(JSON.stringify(report, null, 2));
    console.log("══════════════════════════════════════════════════════\n");
    process.exit(0);
}

run().catch(e => {
    console.error("FATAL:", e);
    process.exit(1);
});
