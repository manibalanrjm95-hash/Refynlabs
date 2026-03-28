'use strict';

const express = require('express');
const router = express.Router();
const { getFullTranscript, clearSession } = require('../pipeline/transcriptStore');

// GET /voice/transcript/:sessionId
router.get('/transcript/:sessionId', (req, res) => {
    const transcript = getFullTranscript(req.params.sessionId);
    return res.json({ ok: true, transcript });
});

// DELETE /voice/session/:sessionId
router.delete('/session/:sessionId', (req, res) => {
    clearSession(req.params.sessionId);
    return res.json({ ok: true });
});

module.exports = router;
