import { WebSocket } from 'ws';
import 'dotenv/config';

const GEMINI_API_KEY = 'AIzaSyDEe85N_luigejjq_ybra4TjuSFyuOeRuQ';
const MODEL = 'models/gemini-2.0-flash-exp';
const URL = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${GEMINI_API_KEY}`;

console.log('Testing Gemini URL:', URL);

const ws = new WebSocket(URL);

ws.on('open', () => {
  console.log('Connected! Sending setup...');
  ws.send(JSON.stringify({
    setup: {
      model: MODEL,
      generation_config: { response_modalities: ['AUDIO'] }
    }
  }));
});

ws.on('message', (data) => {
  console.log('Message from Gemini:', data.toString());
  if (data.toString().includes('setup_complete')) {
    console.log('SUCCESS!');
    ws.close();
    process.exit(0);
  }
});

ws.on('error', (err) => {
  console.error('ERROR:', err.message);
  process.exit(1);
});

ws.on('close', (code, reason) => {
  console.log('Closed:', code, reason.toString());
  // If we get an error in message, it will be logged there.
  process.exit(1);
});

setTimeout(() => {
  console.log('Timeout');
  process.exit(1);
}, 10000);
