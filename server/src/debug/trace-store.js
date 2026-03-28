'use strict';

const TRACE_TTL_MS = 30 * 60 * 1000;
const MAX_TRACE_ENTRIES = 400;
const MAX_TRACES = 100; // Phase 7: cap total number of live traces

const traces = new Map();

function _evictIfFull() {
    if (traces.size >= MAX_TRACES) {
        // Evict the oldest trace (Map preserves insertion order)
        const oldestKey = traces.keys().next().value;
        traces.delete(oldestKey);
    }
}

function getBucket(traceId) {
    if (!traces.has(traceId)) {
        _evictIfFull();
        traces.set(traceId, { entries: [], createdAt: Date.now(), updatedAt: Date.now() });
    }
    return traces.get(traceId);
}

/**
 * Phase 7: Eagerly create the trace bucket the moment a session starts.
 * Guarantees that /health/trace/:id always has something to return.
 */
function initTrace(traceId) {
    if (!traceId || typeof traceId !== 'string') {
        throw new Error('[TraceStore] initTrace called without a valid traceId');
    }
    getBucket(traceId); // force immediate creation
}

function pruneExpired() {
    const cutoff = Date.now() - TRACE_TTL_MS;
    for (const [traceId, bucket] of traces.entries()) {
        if (bucket.updatedAt < cutoff) {
            traces.delete(traceId);
        }
    }
}

function recordTraceEntry(traceId, entry) {
    if (!traceId) {
        // Phase 12: in strict debug mode, missing traceId is a hard error
        if (process.env.VOICE_DEBUG_MODE === 'true') {
            throw new Error('[TraceStore] recordTraceEntry: traceId is required');
        }
        return; // silently drop in prod
    }
    pruneExpired();
    const bucket = getBucket(traceId);
    bucket.updatedAt = Date.now();
    bucket.entries.push(entry);
    if (bucket.entries.length > MAX_TRACE_ENTRIES) {
        bucket.entries.shift();
    }
}

/**
 * Phase 7 + Phase 8: Returns null when trace is not found.
 * Callers MUST distinguish null (not found) from [] (found but empty).
 */
function getTraceEntries(traceId) {
    const bucket = traces.get(traceId);
    if (!bucket) return null; // Phase 7: explicit not-found
    return bucket.entries;
}

function clearTraceEntries(traceId) {
    traces.delete(traceId);
}

module.exports = {
    initTrace,
    recordTraceEntry,
    getTraceEntries,
    clearTraceEntries,
};
