import { WebSocket } from 'ws';
import { GoogleAuth } from 'google-auth-library';
import 'dotenv/config';

const keyPath = 'C:/AntiGravity/Refynlabs/server/credentials/gcp-service-account.json';
const model = 'gemini-2.0-flash-exp';

async function test() {
  try {
    const auth = new GoogleAuth({
      keyFile: keyPath,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
    const client = await auth.getClient();
    const token = await client.getAccessToken();
    
    const url = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?access_token=${token.token}`;
    console.log('Testing with token:', url.split('?')[0]);
    
    const ws = new WebSocket(url);
    
    ws.on('open', () => {
      console.log('Connected! Sending setup...');
      ws.send(JSON.stringify({
        setup: {
          model: model
        }
      }));
    });
    
    ws.on('message', (data) => {
      console.log('Message:', data.toString());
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
      process.exit(1);
    });

    setTimeout(() => {
      console.log('Timeout');
      process.exit(1);
    }, 10000);

  } catch (err) {
    console.error('FAILED:', err.message);
    process.exit(1);
  }
}

test();
