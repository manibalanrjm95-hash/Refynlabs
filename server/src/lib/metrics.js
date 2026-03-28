// ─────────────────────────────────────────────────────────────────────────────
// Observability & Metrics — Phase 16
// Tracks speech latency, transcription time, response time, interruptions,
// and skill execution logs. In-memory store (extend to GCP Cloud Monitoring
// or Prometheus by swapping the push() implementation).
// ─────────────────────────────────────────────────────────────────────────────

const { logger } = require('./logger');

/** Circular buffer of recent observations (last 500 per metric) */
const BUFFER_SIZE = 500;
const store = {
    speechLatencyMs:       [],
    transcriptionMs:       [],
    responseStartMs:       [],
    ttsLatencyMs:          [],
    // Phase 16 streaming metrics
    firstTokenMs:          [],   // time from STT done → first LLM token
    firstTtsMs:            [],   // time from pipeline start → first audio chunk delivered
    interruptionRespMs:    [],   // time from barge-in → audio stopped
    phraseChunkLatencyMs:  [],   // per-phrase TTS synthesis time (Phase 11)
    perceivedResponseDelayMs: [], // wall-clock: user turn end → first audio playing
    // Phase 11 micro-interaction counters
    earlyTriggerCount:     0,
    earlyTriggerTotal:     0,    // total turns (for rate calculation)
    backchannelCount:      0,
    thinkingCueCount:      0,
    overlapCount:          0,
    overlapSuccessCount:   0,
    interruptionCount:     0,
    sessionCount:          0,
    skillExecutions:       [],
    interruptionIntent:    { correction: 0, clarification: 0, continuation: 0 },
    reactionTypes:         { strong_positive: 0, neutral: 0, probing: 0, corrective: 0 },
    overlapTimingMs:       [],
    memoryReferenceCount:  0,
    toneProfiles:          {},
};

function push(arr, value) {
    arr.push(value);
    if (arr.length > BUFFER_SIZE) arr.shift();
}

function avg(arr) {
    if (!arr.length) return 0;
    return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
}

function p95(arr) {
    if (!arr.length) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.95)] ?? 0;
}

const metrics = {
    /**
     * Wrap an async function with timing. Logs latency and stores it.
     */
    trackAsync: async (name, fn) => {
        const start = Date.now();
        try {
            const result = await fn();
            const duration = Date.now() - start;

            // Route to the correct store bucket
            if (name.includes('stt') || name.includes('transcri')) {
                push(store.transcriptionMs, duration);
            } else if (name.includes('tts') || name.includes('synthesis')) {
                push(store.ttsLatencyMs, duration);
            } else if (name.includes('chat') || name.includes('response') || name.includes('llm')) {
                push(store.responseStartMs, duration);
            } else if (name.includes('speech') || name.includes('audio')) {
                push(store.speechLatencyMs, duration);
            }

            logger.info(`[METRIC] ${name}`, { durationMs: duration });
            return result;
        } catch (err) {
            const duration = Date.now() - start;
            logger.error(`[METRIC] ${name} failed`, err, { durationMs: duration });
            throw err;
        }
    },

    recordSpeechLatency(ms) { push(store.speechLatencyMs, ms); },
    recordTranscription(ms) { push(store.transcriptionMs, ms); },
    recordResponseTime(ms)  { push(store.responseStartMs, ms); },
    recordTtsLatency(ms)    { push(store.ttsLatencyMs, ms); },

    recordFirstToken(ms)            { push(store.firstTokenMs, ms); },
    recordFirstTts(ms)              { push(store.firstTtsMs, ms); },
    recordInterruptionResponse(ms)  { push(store.interruptionRespMs, ms); },
    recordPhraseChunkLatency(ms)    { push(store.phraseChunkLatencyMs, ms); },
    recordPerceivedDelay(ms)        { push(store.perceivedResponseDelayMs, ms); },

    // Phase 11 micro-interaction counters
    recordEarlyTrigger()    { store.earlyTriggerCount++; store.earlyTriggerTotal++; },
    recordNormalTrigger()   { store.earlyTriggerTotal++; },
    recordBackchannel()     { store.backchannelCount++; },
    recordThinkingCue()     { store.thinkingCueCount++; },
    recordOverlapAttempt()  { store.overlapCount++; },
    recordOverlapSuccess()  { store.overlapSuccessCount++; },
    recordOverlapTiming(ms) { push(store.overlapTimingMs, ms); },
    recordInterruptionIntent(type) {
        if (type && type in store.interruptionIntent) store.interruptionIntent[type]++;
    },
    recordReactionType(type) {
        if (type && type in store.reactionTypes) store.reactionTypes[type]++;
    },
    recordMemoryReferenceUsage() { store.memoryReferenceCount++; },
    recordToneProfile(profile) {
        if (!profile) return;
        store.toneProfiles[profile] = (store.toneProfiles[profile] || 0) + 1;
    },

    recordInterruption() {
        store.interruptionCount++;
        logger.info('[METRIC] Interruption recorded', { total: store.interruptionCount });
    },

    recordSessionStart() { store.sessionCount++; },

    recordSkillExecution(skillName, durationMs, success) {
        push(store.skillExecutions, { skill: skillName, durationMs, success, ts: Date.now() });
    },

    /**
     * Returns a latency summary useful for Phase 16 observability dashboard.
     */
    getSummary() {
        const earlyTriggerRate = store.earlyTriggerTotal > 0
            ? Math.round((store.earlyTriggerCount / store.earlyTriggerTotal) * 100)
            : 0;
        const overlapSuccessRate = store.overlapCount > 0
            ? Math.round((store.overlapSuccessCount / store.overlapCount) * 100)
            : 0;

        return {
            // Core pipeline latencies
            speechLatency:       { avg: avg(store.speechLatencyMs),       p95: p95(store.speechLatencyMs)       },
            transcription:       { avg: avg(store.transcriptionMs),       p95: p95(store.transcriptionMs)       },
            responseStart:       { avg: avg(store.responseStartMs),       p95: p95(store.responseStartMs)       },
            ttsLatency:          { avg: avg(store.ttsLatencyMs),          p95: p95(store.ttsLatencyMs)          },
            // Streaming pipeline (Phase 16)
            firstToken:          { avg: avg(store.firstTokenMs),          p95: p95(store.firstTokenMs)          },
            firstTts:            { avg: avg(store.firstTtsMs),            p95: p95(store.firstTtsMs)            },
            interruptionResponse:{ avg: avg(store.interruptionRespMs),    p95: p95(store.interruptionRespMs)    },
            phraseChunkLatency:  { avg: avg(store.phraseChunkLatencyMs),  p95: p95(store.phraseChunkLatencyMs)  },
            perceivedDelay:      { avg: avg(store.perceivedResponseDelayMs), p95: p95(store.perceivedResponseDelayMs) },
            // Phase 11 micro-interaction stats
            microInteractions: {
                earlyTriggerRate:    `${earlyTriggerRate}%`,
                earlyTriggerCount:   store.earlyTriggerCount,
                backchannelCount:    store.backchannelCount,
                thinkingCueCount:    store.thinkingCueCount,
                overlapSuccessRate:  `${overlapSuccessRate}%`,
                overlapCount:        store.overlapCount,
            },
            conversationalBehavior: {
                interruptionIntent: store.interruptionIntent,
                reactionTypes: store.reactionTypes,
                overlapTiming: { avg: avg(store.overlapTimingMs), p95: p95(store.overlapTimingMs) },
                memoryReferenceCount: store.memoryReferenceCount,
                toneProfiles: store.toneProfiles,
            },
            interruptionCount: store.interruptionCount,
            sessionCount:      store.sessionCount,
            recentSkillExecutions: store.skillExecutions.slice(-20),
        };
    },
};

module.exports = { metrics };
