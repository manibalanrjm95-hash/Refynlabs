import { GoogleGenerativeAI } from '@google/generative-ai';
import 'dotenv/config';

const GOOGLE_API_KEY = 'AIzaSyDEe85N_luigejjq_ybra4TjuSFyuOeRuQ';
const genAI = new GoogleGenerativeAI(GOOGLE_API_KEY);

async function test() {
  try {
    console.log('Listing models...');
    const result = await genAI.listModels();
    for (const model of result.models) {
      console.log('Model:', model.name);
    }
    process.exit(0);
  } catch (err) {
    console.error('SDK ERROR:', err.message);
    process.exit(1);
  }
}

test();
