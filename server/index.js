'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env.local'), override: true });
require('dotenv').config({ path: path.resolve(__dirname, '.env'), override: true });

const { validateEnv } = require('./src/ws/env-validator');
validateEnv();

const { initFirebaseAdmin } = require('./src/lib/firebase-admin');
initFirebaseAdmin();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const http = require('http');
const { WebSocketServer } = require('ws');

const healthRoute = require('./src/routes/health');
const voiceRoute = require('./src/routes/voice');
const { setupInterviewWebSocket } = require('./src/ws/interview');
const { setupAssistantWebSocket } = require('./src/ws/assistant');

const app = express();
const server = http.createServer(app);

process.on('uncaughtException', (err) => console.error('🔥 Uncaught:', err.message));
process.on('unhandledRejection', (reason) => console.error('🔥 Unhandled rejection:', reason));

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/health', healthRoute);
app.use('/voice', voiceRoute);

const wss = new WebSocketServer({ server });
wss.on('connection', (ws, req) => {
    if (req.url?.startsWith('/ws/interview')) {
        setupInterviewWebSocket(ws, req);
    } else if (req.url?.startsWith('/ws/assistant')) {
        setupAssistantWebSocket(ws, req);
    } else {
        ws.close(1008, 'Unknown endpoint');
    }
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Gemini Live relay listening on port ${PORT}`);
    console.log(`⚡ Interview WS:  ws://localhost:${PORT}/ws/interview`);
    console.log(`⚡ Assistant WS:  ws://localhost:${PORT}/ws/assistant`);
});
