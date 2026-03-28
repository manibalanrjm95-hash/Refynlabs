import { WebSocket } from 'ws';

const keys = [
  'AIzaSyCqzrbdhFC6aWuFv3zIYqSzL2CbgJsNVW4',
  'AIzaSyDEe85N_luigejjq_ybra4TjuSFyuOeRuQ'
];

const models = [
  'models/gemini-2.0-flash-exp',
  'models/gemini-2.0-flash-001',
  'models/gemini-2.0-flash-live',
  'models/gemini-2.0-flash-preview',
  'models/gemini-2.0-flash-live-preview',
  'models/gemini-1.5-flash-8b',
  'models/gemini-2.0-flash-live-preview-04-09'
];

const endpoint = 'v1alpha.GenerativeService.BidiGenerateContent';

async function tryCombo(key, model) {
  return new Promise((resolve) => {
    const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${endpoint}?key=${key}`;
    console.log(`Trying: ${model} with Key ${key.substring(0, 8)}...`);
    const ws = new WebSocket(url);
    let handled = false;

    ws.on('open', () => {
      ws.send(JSON.stringify({ setup: { model } }));
    });

    ws.on('message', (data) => {
      console.log(`Message: ${data.toString()}`);
      if (data.toString().includes('setup_complete')) {
        console.log(`FOUND IT! Key ${key} + ${model}`);
        handled = true;
        ws.close();
        resolve(true);
      }
    });

    ws.on('close', (code, reason) => {
      if (reason.toString()) console.log(`Closed: ${code} ${reason.toString().substring(0, 100)}`);
      if (!handled) resolve(false);
    });

    ws.on('error', (err) => {
      console.log(`Error: ${err.message}`);
      resolve(false);
    });

    setTimeout(() => { if (!handled) { ws.close(); resolve(false); } }, 3000);
  });
}

async function start() {
  for (const key of keys) {
    for (const model of models) {
      if (await tryCombo(key, model)) return;
    }
  }
}

start();
