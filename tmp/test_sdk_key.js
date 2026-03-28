import { GoogleGenerativeAI } from '@google/generative-ai';
import 'dotenv/config';

const GOOGLE_API_KEY = 'AIzaSyCqzrbdhFC6aWuFv3zIYqSzL2CbgJsNVW4';
const genAI = new GoogleGenerativeAI(GOOGLE_API_KEY);

async function test() {
  try {
    console.log('Testing with SDK...');
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
    
    // The SDK for Multimodal Live is usually used via the 'live' or similar method if available, 
    // but let's try a simple countTokens or generateContent to verify the KEY first.
    const result = await model.countTokens("Hello");
    console.log('SUCCESS! Token count:', result.totalTokens);
    process.exit(0);
  } catch (err) {
    console.error('SDK ERROR:', err.message);
    process.exit(1);
  }
}

test();
