const WebSocket = require('ws');

// Smoke test for the CURRENT voice pipeline:
// Client -> /ws/interview (auth) -> server connects Gemini Live -> setupComplete
const url = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3101/ws/interview';
const ws = new WebSocket(url);

ws.on('open', () => {
  console.log('[Test] Connected:', url);
  ws.send(JSON.stringify({
    type: 'auth',
    token: 'mock_dev_token_12345',
    sessionId: `test_${Date.now()}`,
    blueprint: null,
    traceId: `trace_${Date.now()}`,
  }));
});

ws.on('message', (data) => {
  let message;
  try { message = JSON.parse(data.toString()); } catch { return; }

  if (message.setupComplete != null) {
    console.log('[Test] ✅ setupComplete received (Gemini Live ready)');
    ws.close(1000);
    process.exit(0);
  }

  if (message.type === 'error') {
    console.error('[Test] ❌ server error:', message.message);
    process.exit(1);
  }
});

ws.on('error', (err) => {
  console.error('[Test] ❌ ws error:', err?.message || err);
  process.exit(1);
});

setTimeout(() => {
  console.error('[Test] ❌ timeout: no setupComplete within 20s');
  process.exit(1);
}, 20000);
