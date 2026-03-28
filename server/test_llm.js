const LLMService = require('./src/llm/index.js');

async function test() {
    const llm = new LLMService();
    // Verify prompt is set
    console.log("System Prompt Length:", llm.systemInstruction.parts[0].text.length);

    console.log("Starting generation...");
    try {
        const response = await llm.generateResponseStream("Can you hear?", (chunk) => {
            process.stdout.write(chunk);
        });
        console.log("\n\nFinal Full Response Length:", response.length);
    } catch (e) {
        console.error("Test failed:", e);
    }
}

test();
