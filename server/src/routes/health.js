'use strict';

const express = require('express');
const { metrics } = require('../lib/metrics');
const { initTrace, recordTraceEntry, getTraceEntries } = require('../debug/trace-store');
const router = express.Router();

// GET /health
router.get('/', async (req, res) => {
    const result = { ok: true, status: 'ok', llm: 'unknown', timestamp: new Date().toISOString() };
    try {
        const { GoogleGenAI } = require('@google/genai');
        const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
        if (!apiKey) throw new Error('No Gemini API key configured');
        const ai = new GoogleGenAI({ apiKey });
        const timeout = new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 5000));
        const response = await Promise.race([
            ai.models.generateContent({ model: 'gemini-2.0-flash', contents: 'Reply with only: OK' }),
            timeout,
        ]);
        result.llm = response?.text ? 'ready' : 'degraded';
        if (result.llm !== 'ready') { result.ok = false; result.status = 'degraded'; }
    } catch (err) {
        result.ok = false; result.llm = 'error'; result.status = 'degraded';
        result.llm_error = err.message;
    }
    res.status(result.status === 'ok' ? 200 : 503).json(result);
});

// GET /health/metrics
router.get('/metrics', (req, res) => {
    res.json({ ok: true, metrics: metrics.getSummary(), timestamp: new Date().toISOString() });
});

// POST /health/metrics/event
router.post('/metrics/event', express.json({ limit: '256kb' }), (req, res) => {
    const { type, payload } = req.body || {};
    switch (type) {
        case 'interruption_intent': metrics.recordInterruptionIntent(payload?.interruptType); break;
        case 'reaction_type': metrics.recordReactionType(payload?.reactionType); break;
        case 'overlap_timing': metrics.recordOverlapTiming(Number(payload?.timingMs) || 0); break;
        case 'memory_reference': metrics.recordMemoryReferenceUsage(); break;
        case 'tone_profile': metrics.recordToneProfile(payload?.profileKey); break;
        default: return res.status(400).json({ ok: false, error: 'Unknown metric event type' });
    }
    return res.json({ ok: true });
});

// POST /health/trace
router.post('/trace', express.json({ limit: '256kb' }), (req, res) => {
    const { traceId, event, payload } = req.body || {};
    if (!traceId || !event) return res.status(400).json({ ok: false, error: 'traceId and event are required' });
    try { initTrace(traceId); } catch { /* already exists */ }
    recordTraceEntry(traceId, { ts: new Date().toISOString(), level: payload?.level || 'info', traceId, event, ...(payload || {}) });
    return res.json({ ok: true });
});

// GET /health/trace/:traceId
router.get('/trace/:traceId', (req, res) => {
    const entries = getTraceEntries(req.params.traceId);
    if (!entries || entries.length === 0) {
        return res.status(404).json({ ok: false, error: 'TRACE_NOT_FOUND_OR_EMPTY', traceId: req.params.traceId });
    }
    return res.json({ ok: true, traceId: req.params.traceId, entryCount: entries.length, entries });
});

module.exports = router;
