const { recordTraceEntry } = require('../debug/trace-store');

const DEBUG_ENABLED = process.env.VOICE_DEBUG_MODE === 'true';

function emit(level, message, meta = {}, err) {
    const payload = {
        ts: new Date().toISOString(),
        level,
        message,
        ...meta,
    };

    if (err) {
        payload.error = err instanceof Error
            ? { message: err.message, stack: err.stack }
            : err;
    }

    if (payload.traceId) {
        recordTraceEntry(payload.traceId, payload);
    }

    const line = JSON.stringify(payload);
    if (level === 'error') {
        console.error(line);
        return;
    }
    if (level === 'warn') {
        console.warn(line);
        return;
    }
    if (level === 'debug') {
        if (DEBUG_ENABLED) {
            console.log(line);
        }
        return;
    }
    console.log(line);
}

const logger = {
    debug: (msg, meta) => emit('debug', msg, meta),
    info: (msg, meta) => emit('info', msg, meta),
    warn: (msg, meta) => emit('warn', msg, meta),
    error: (msg, err, meta) => emit('error', msg, meta, err),
};

module.exports = { logger };
