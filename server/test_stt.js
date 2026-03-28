require('dotenv').config();
const STTService = require('./src/stt');
const TTSService = require('./src/tts');

async function testPipeline() {
    console.log('[Test] Generating test speech...');
    const tts = new TTSService();
    // TTS generateAudio returns a Buffer of LINEAR16, 16000Hz (same format STT expects)
    const audioBuffer = await tts.generateAudio("Hello, this is a test of the Google Cloud Speech-to-Text streaming API. Can you hear me clearly?");

    console.log(`[Test] Received ${audioBuffer.length} bytes from TTS.`);

    const stt = new STTService(
        (text) => console.log('[STT Partial]', text),
        (text) => {
            console.log('\n✅ [STT Final Transcription Success!]', text);
            process.exit(0);
        },
        (err) => {
            console.error('❌ [STT Error]', err);
            process.exit(1);
        }
    );

    stt.start();

    // Stream the buffer into the STT realistically (simulate chunks of ~4k bytes over time)
    console.log('[Test] Streaming audio into STT...');
    let offset = 0;
    const chunkSize = 4096;

    const interval = setInterval(() => {
        if (offset >= audioBuffer.length) {
            clearInterval(interval);
            console.log('[Test] Finished sending chunks.');
            stt.stop();
            return;
        }
        const chunk = audioBuffer.subarray(offset, Math.min(offset + chunkSize, audioBuffer.length));
        stt.writeAudioChunk(chunk);
        offset += chunkSize;
    }, 50); // Send chunk every 50ms approx
}

testPipeline().catch(console.error);
