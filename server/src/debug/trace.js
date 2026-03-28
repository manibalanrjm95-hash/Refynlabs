'use strict';

const { logger } = require('../lib/logger');
const { recordTraceEntry } = require('./trace-store');

function generateTraceId() {
    return `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Phase 1: Returns the trace ID from the request header.
 * Returns null if missing — callers decide whether to throw or fallback.
 * Never silently generates a new ID (that hid mismatches before).
 */
function getTraceIdFromRequest(req) {
    const headerValue = req.headers['x-trace-id'];
    if (typeof headerValue === 'string' && headerValue.trim()) {
        return headerValue.trim();
    }
    return null;
}

/**
 * Phase 1 + Phase 10: Hard assertion — throws if traceId is missing.
 * Use at every pipeline boundary where a traceId MUST be present.
 */
function requireTraceId(traceId, context = 'unknown') {
    if (!traceId || typeof traceId !== 'string' || !traceId.trim()) {
        const err = new Error(`[Trace] ❌ MISSING_TRACE_ID in context: ${context}`);
        logger.error('[Trace] ❌ MISSING_TRACE_ID', err, { context });
        throw err;
    }
    return traceId;
}

/**
 * Phase 11: Unified trace emission — logs to console AND persists to trace-store.
 * Every server-side pipeline event is now queryable via /health/trace/:id.
 */
function emitTrace(level, traceId, label, meta = {}, err) {
    const event = meta.event || label.replace(/^[^\s]+\s+/, '').replace(/\s+/g, '_');
    const payload = { traceId, event, ...meta };
    const message = `[${traceId}] ${label}`;

    if (level === 'error') {
        logger.error(message, err, payload);
    } else if (level === 'warn') {
        logger.warn(message, payload);
    } else if (level === 'debug') {
        logger.debug(message, payload);
    } else {
        logger.info(message, payload);
    }

    // Phase 3 + Phase 11: persist every server trace event to the store
    if (traceId) {
        recordTraceEntry(traceId, {
            ts: new Date().toISOString(),
            level,
            traceId,
            event,
            ...meta,
        });
    }
}

module.exports = {
    generateTraceId,
    getTraceIdFromRequest,
    requireTraceId,
    emitTrace,
};
