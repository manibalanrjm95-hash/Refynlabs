import { createServer, IncomingMessage, ServerResponse } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Load parent directory's .env.local for shared keys
config({ path: resolve(__dirname, '../../.env.local'), override: true });

const GOOGLE_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
const MODEL = process.env.GEMINI_LIVE_MODEL || 'gemini-3.1-flash-live-preview';

if (!GOOGLE_API_KEY) {
  console.error('❌ [AGENT] Error: GEMINI_API_KEY or GOOGLE_API_KEY is not defined in .env.local');
} else {
  console.log(`✅ [AGENT] API Key loaded successfully (${GOOGLE_API_KEY.substring(0, 8)}...)`);
}

const GEMINI_URL = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${GOOGLE_API_KEY}`;

// Helper to convert snake_case to camelCase
function toCamel(obj: any): any {
  if (Array.isArray(obj)) return obj.map(toCamel);
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => [
        k.replace(/(_[a-z])/g, (m) => m[1].toUpperCase()),
        toCamel(v)
      ])
    );
  }
  return obj;
}

// Helper to convert camelCase to snake_case
function toSnake(obj: any): any {
  if (Array.isArray(obj)) return obj.map(toSnake);
  if (obj !== null && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => [
        k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`),
        toSnake(v)
      ])
    );
  }
  return obj;
}

if (!GOOGLE_API_KEY) {
  console.error('Error: GOOGLE_API_KEY is not set in .env');
  process.exit(1);
}

// Create an HTTP server to handle health checks and WebSocket upgrades
const httpServer = createServer((req: IncomingMessage, res: ServerResponse) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('RefynLabs Gemini Live Relay is active. Connect via WebSocket (ws://localhost:8081).');
});

// Initialize WebSocket server attached to the HTTP server
const wss = new WebSocketServer({ server: httpServer });

httpServer.on('error', (err: any) => {
  if (err.code === 'EADDRINUSE') {
    console.error('Error: Port 8081 is already in use. Please check if another process is using it.');
  } else {
    console.error('Server Error:', err);
  }
});

httpServer.listen(8081, () => {
  console.log('RefynLabs Interview AI listening on port 8081 (HTTP + WS)');
});

wss.on('connection', (clientWs: WebSocket) => {
  console.log('Client (Frontend) connected');

  // Establish connection to Google Gemini Multimodal Live API
  const geminiWs = new WebSocket(GEMINI_URL, {
    headers: { 'origin': 'http://localhost:3000' }
  });

  const sendInitialSetup = () => {
    const setupMessage = {
      setup: {
        model: `models/${MODEL}`,
        generation_config: {
          response_modalities: ['AUDIO'],
          speech_config: {
            voice_config: {
              prebuilt_voice_config: {
                voice_name: 'Aoede', // Professional, warm voice for interviews
              },
            },
          },
        },
        system_instruction: {
          parts: [{
            text: "You are a world-class AI interviewer at RefynLabs. " +
              "Your voice is professional, warm, and engaging. " +
              "Conduct a deep-dive interview by asking insightful questions. " +
              "Speak naturally and do not use markdown or structural symbols in your speech."
          }]
        }
      }
    };
    geminiWs.send(JSON.stringify(setupMessage));
  };

  const startInterview = () => {
    console.log('Sending initial interview prompt...');
    geminiWs.send(JSON.stringify({
      client_content: {
        turns: [{
          role: "user",
          parts: [{ text: "Introduce yourself as the RefynLabs AI Interviewer and ask the candidate to introduce themselves to begin the session." }]
        }],
        turn_complete: true
      }
    }));
  };

  let isSetupDone = false;

  geminiWs.on('open', () => {
    console.log('Connected to Gemini Live API (v1beta)');
    sendInitialSetup();
  });

  // Forward frontend audio/messages to Gemini
  clientWs.on('message', (data: any) => {
    if (geminiWs.readyState === WebSocket.OPEN) {
      try {
        const msgStr = data.toString();
        if (msgStr.startsWith('{')) {
          // Translate frontend camelCase to Gemini snake_case
          const frontendMsg = JSON.parse(msgStr);
          const geminiMsg = toSnake(frontendMsg);
          geminiWs.send(JSON.stringify(geminiMsg));
        } else {
          // Raw binary (if any)
          geminiWs.send(data);
        }
      } catch (err) {
        geminiWs.send(data);
      }
    }
  });

  // Log all messages from Gemini for debugging
  geminiWs.on('message', (data: any) => {
    try {
      const dataStr = data.toString();
      if (dataStr.startsWith('{')) {
        const msg = JSON.parse(dataStr);
        console.log('Gemini Message:', Object.keys(msg)[0]);
        
        // Translate Gemini snake_case to frontend camelCase
        const frontendMsg = toCamel(msg);

        // Check for the setup_complete message from Gemini to trigger the first question
        if (!isSetupDone && msg.setup_complete) {
          console.log('Gemini Setup Complete - Starting Interview');
          isSetupDone = true;
          startInterview();
        }

        // Forward mapped JSON to frontend
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(JSON.stringify(frontendMsg));
        }
      } else {
        // Forward binary audio directly
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(data);
        }
      }
    } catch (e) {
      // Forward whatever we got if parsing fails
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(data);
      }
    }
  });

  // Error handling and cleanup
  geminiWs.on('error', (err: any) => console.error('Gemini API Error:', err));
  clientWs.on('error', (err: any) => console.error('Client WS Error:', err));

  clientWs.on('close', () => {
    console.log('Client disconnected');
    geminiWs.close();
  });

  geminiWs.on('close', (code: number, reason: Buffer) => {
    console.log(`Gemini API disconnected - Code: ${code}, Reason: ${reason.toString()}`);
    clientWs.close();
  });
});