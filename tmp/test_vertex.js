import { WebSocket } from 'ws';
import 'dotenv/config';
import { GoogleAuth } from 'google-auth-library';

const keyPath = 'C:/AntiGravity/Refynlabs/server/credentials/gcp-service-account.json';
const project = 'refynlabs-engine';
const location = 'us-central1';
const modelId = 'gemini-2.0-flash-exp';

async function test() {
  try {
    console.log('Testing with Vertex AI...');
    const auth = new GoogleAuth({
      keyFile: keyPath,
      scopes: ['https://www.googleapis.com/auth/cloud-platform'],
    });
    const client = await auth.getClient();
    const token = await client.getAccessToken();
    
    // Vertex AI BiDi URL
    const url = `wss://${location}-aiplatform.googleapis.com/ws/google.cloud.aiplatform.v1beta1.LlmBidiService/BiDiSession?access_token=${token.token}`;
    
    console.log('Connecting to Vertex AI:', url.split('?')[0]);
    
    const ws = new WebSocket(url);
    
    ws.on('open', () => {
      console.log('Connected to Vertex AI!');
      // Vertex AI setup format is slightly different
      ws.send(JSON.stringify({
        setup: {
          model: `projects/${project}/locations/${location}/publishers/google/models/${modelId}`
        }
      }));
    });
    
    ws.on('message', (data) => {
      console.log('Vertex Message:', data.toString());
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
