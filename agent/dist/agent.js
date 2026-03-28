// ─────────────────────────────────────────────────────────────────────────────
// RefynLabs Voice Agent v5 — LiveKit Agents SDK + Gemini 1.5 Flash
//
// v5 Upgrades — Perceptual Realism Layer:
//   [K] SelfCorrectionLayer       — "actually—" / "wait—" at 15–20%, anti-repeat
//   [L] ControlledIncompleteness  — split fragment + SSML pause + continuation ~10%
//   [M] Context drift             — LLM system prompt instruction (<10% adjacent concept)
//   [N] SilenceAsThinkingEngine   — complexity-aware delay: 60ms (simple) → 420ms (complex)
//                                   complex topics = silent pause, no whisper cue
//   [O] SessionEnergyCurve        — early energetic → mid neutral → late calmer (SSML rate)
//
// All prior versions retained: A–J, 1–8.
// ─────────────────────────────────────────────────────────────────────────────
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({
    path: fileURLToPath(new URL('../../.env.local', import.meta.url)),
});
import { defineAgent, WorkerOptions, cli, voice, metrics, } from '@livekit/agents';
import * as google from '@livekit/agents-plugin-google';
import * as deepgram from '@livekit/agents-plugin-deepgram';
import * as silero from '@livekit/agents-plugin-silero';
import * as livekit from '@livekit/agents-plugin-livekit';
// ─── Logging ──────────────────────────────────────────────────────────────────
const AGENT_NAME = 'refyn-interviewer';
const LOG_PREFIX = '[RefynAgent]';
function log(msg, data) {
    console.log(`${new Date().toISOString()} ${LOG_PREFIX} ${msg}`, data ? JSON.stringify(data) : '');
}
// ─── Shared Utility ───────────────────────────────────────────────────────────
function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}
/** Strip SSML tags and <break> elements, returning speakable plain text.
 *  google.beta.TTS (Gemini TTS) does not support SSML markup — plain text only. */
function stripSsml(ssml) {
    return ssml
        .replace(/<speak[^>]*>/gi, '')
        .replace(/<\/speak>/gi, '')
        .replace(/<break[^/]*/gi, '')
        .replace(/\/>/gi, '')
        .replace(/<prosody[^>]*>/gi, '')
        .replace(/<\/prosody>/gi, '')
        .trim();
}
function jaccardSimilarity(a, b) {
    const setA = new Set(a.toLowerCase().split(/\s+/).filter(Boolean));
    const setB = new Set(b.toLowerCase().split(/\s+/).filter(Boolean));
    if (setA.size === 0 && setB.size === 0)
        return 1;
    let n = 0;
    for (const w of setA)
        if (setB.has(w))
            n++;
    return n / (setA.size + setB.size - n);
}
class ToneAnalyzer {
    static UNCERTAIN = /\b(I think|I guess|maybe|perhaps|not sure|I don't know|probably|sort of|kind of|um+|uh+)\b/i;
    static CORRECTING = /\b(actually|I mean|what I meant|no wait|sorry|let me rephrase)\b/i;
    static CONFIDENT = /\b(definitely|absolutely|exactly|I built|I led|I designed|I implemented|I launched|I scaled)\b/i;
    analyze(transcript) {
        if (!transcript)
            return 'neutral';
        const lower = transcript.toLowerCase();
        const wc = transcript.split(/\s+/).length;
        if (ToneAnalyzer.CORRECTING.test(lower))
            return 'correcting';
        const unc = (lower.match(ToneAnalyzer.UNCERTAIN) ?? []).length;
        if (unc >= 2 || (unc >= 1 && wc < 15))
            return 'uncertain';
        if (ToneAnalyzer.CONFIDENT.test(lower) && wc > 18)
            return 'confident';
        return 'neutral';
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// [K] SelfCorrectionLayer
//
// Injects a short self-correction opener before 15–20% of agent turns.
// Simulates real-time thinking by making the agent appear to change direction
// just before speaking. The LLM response follows the correction naturally.
//
// Guards:
//   • 3-turn minimum gap (corrections don't cluster)
//   • anti-repeat: tracks last 2 used phrases
//   • rate halves when hesitation also fires in same turn (no double-load)
//   • skips entirely if bridge phrase already played (bridge is already an opener)
//
// "Actually—" or "Wait—" sound like the agent caught itself mid-thought.
// The em-dash creates a natural audio break before the LLM sentence begins.
// ─────────────────────────────────────────────────────────────────────────────
class SelfCorrectionLayer {
    static RATE = 0.17; // 15–20%
    static MIN_GAP = 3;
    static PHRASES = [
        'actually—',
        'wait—',
        'no, I think…',
        'let me rephrase that—',
        'actually, hold on—',
        'hm, wait—',
    ];
    recentlyUsed = [];
    lastUsedTurn = -99;
    /**
     * @param hesitationAlsoFires  true if HumanImperfectionLayer will also inject
     *                             this turn — halves the rate to avoid double-openers
     */
    get(currentTurn, bridgeFired, hesitationAlsoFires) {
        if (bridgeFired)
            return null;
        if (currentTurn - this.lastUsedTurn < SelfCorrectionLayer.MIN_GAP)
            return null;
        const rate = hesitationAlsoFires ? SelfCorrectionLayer.RATE * 0.45 : SelfCorrectionLayer.RATE;
        if (Math.random() >= rate)
            return null;
        const available = SelfCorrectionLayer.PHRASES.filter((p) => !this.recentlyUsed.includes(p));
        const pool = available.length > 0 ? available : [...SelfCorrectionLayer.PHRASES];
        const phrase = pickRandom(pool);
        this.recentlyUsed = [phrase, ...this.recentlyUsed].slice(0, 2);
        this.lastUsedTurn = currentTurn;
        return phrase;
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// [L] ControlledIncompletnessEngine
//
// Delivers a split thought — partial phrase + SSML pause + continuation —
// as a single session.say() call (~10% of turns, every 5+ turns).
//
// The SSML <break> creates a real silence mid-utterance at the synthesis level.
// Because it's one TTS call, the voice doesn't reset between parts, so the
// tonal shift (pre-break → post-break) sounds like a genuine mid-thought pause.
//
// The fragment plays BEFORE the LLM response, acting as a "thinking preamble"
// that makes silence feel purposeful.
// ─────────────────────────────────────────────────────────────────────────────
class ControlledIncompletnessEngine {
    static RATE = 0.10;
    static MIN_GAP = 5; // at most once every 5 turns
    // Each entry: ssml (for delivery) + plain (for logging)
    // The <break> IS the incompleteness — it splits one synthesized thought
    static FRAGMENTS = [
        {
            ssml: 'Well, the thing is—<break time="230ms"/>it\'s a bit more nuanced than it first sounds.',
            plain: 'Well, the thing is— [pause] it\'s a bit more nuanced than it first sounds.',
        },
        {
            ssml: 'So—<break time="200ms"/>there are actually a few ways to think about that.',
            plain: 'So— [pause] there are actually a few ways to think about that.',
        },
        {
            ssml: 'I was going to say—<break time="260ms"/>actually, let me come at this differently.',
            plain: 'I was going to say— [pause] actually, let me come at this differently.',
        },
        {
            ssml: 'It\'s interesting—<break time="210ms"/>I think there\'s something worth unpacking there.',
            plain: 'It\'s interesting— [pause] I think there\'s something worth unpacking there.',
        },
        {
            ssml: 'Right, so—<break time="240ms"/>the short answer is it depends.',
            plain: 'Right, so— [pause] the short answer is it depends.',
        },
    ];
    lastUsedTurn = -99;
    get(currentTurn) {
        if (currentTurn - this.lastUsedTurn < ControlledIncompletnessEngine.MIN_GAP)
            return null;
        if (Math.random() >= ControlledIncompletnessEngine.RATE)
            return null;
        this.lastUsedTurn = currentTurn;
        return pickRandom(ControlledIncompletnessEngine.FRAGMENTS);
    }
}
class SilenceAsThinkingEngine {
    static RANGES = {
        simple: [60, 160],
        normal: [80, 220],
        complex: [250, 420],
    };
    static COMPLEX_RE = /\b(system|architect|trade.?off|tradeoff|complex|technical|design|scale|distribut|performance|optim|algorithm|database|infrastructure|pattern|principle)\b/i;
    static SIMPLE_RE = /^(yes|no|yeah|sure|okay|ok|right|got it|I did|I have|I was|I would|sounds good|definitely|absolutely|exactly|me too|I agree)[\s.,!?]*$/i;
    last = -1;
    classify(transcript) {
        const t = transcript.trim();
        if (SilenceAsThinkingEngine.SIMPLE_RE.test(t))
            return 'simple';
        const wc = t.split(/\s+/).length;
        if (wc > 40 || SilenceAsThinkingEngine.COMPLEX_RE.test(t))
            return 'complex';
        return 'normal';
    }
    /** Returns [delayMs, complexity] */
    next(transcript) {
        const complexity = this.classify(transcript);
        const [min, max] = SilenceAsThinkingEngine.RANGES[complexity];
        let j;
        let attempts = 0;
        do {
            j = min + Math.floor(Math.random() * (max - min));
            attempts++;
        } while (Math.abs(j - this.last) < 30 && attempts < 6);
        this.last = j;
        log('Response silence', { complexity, ms: j });
        return [j, complexity];
    }
}
class SessionEnergyCurve {
    static BOUNDARIES = { early: 8, mid: 20 };
    static DELTAS = { early: +0.04, mid: 0, late: -0.05 };
    getPhase(turns) {
        if (turns <= SessionEnergyCurve.BOUNDARIES.early)
            return 'early';
        if (turns <= SessionEnergyCurve.BOUNDARIES.mid)
            return 'mid';
        return 'late';
    }
    getRateDelta(turns) {
        return SessionEnergyCurve.DELTAS[this.getPhase(turns)];
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// [F] HumanImperfectionLayer  — updated: accepts correctionFired flag
// ─────────────────────────────────────────────────────────────────────────────
class HumanImperfectionLayer {
    static RATE = 0.30;
    static MIN_GAP = 2;
    static PHRASES = [
        'yeah…', 'I think…', 'probably…', 'hmm…',
        'so…', 'right, so…', 'I\'d say…', 'you know…',
    ];
    recentlyUsed = [];
    lastUsedTurn = -99;
    /**
     * @param correctionFired  true if SelfCorrectionLayer already fired this turn
     *                         — reduces hesitation rate to ~10% to avoid double-openers
     */
    get(currentTurn, bridgeFired, correctionFired = false) {
        if (bridgeFired)
            return null;
        if (currentTurn - this.lastUsedTurn < HumanImperfectionLayer.MIN_GAP)
            return null;
        const rate = correctionFired ? HumanImperfectionLayer.RATE * 0.33 : HumanImperfectionLayer.RATE;
        if (Math.random() >= rate)
            return null;
        const available = HumanImperfectionLayer.PHRASES.filter((p) => !this.recentlyUsed.includes(p));
        const pool = available.length > 0 ? available : [...HumanImperfectionLayer.PHRASES];
        const phrase = pickRandom(pool);
        this.recentlyUsed = [phrase, ...this.recentlyUsed].slice(0, 2);
        this.lastUsedTurn = currentTurn;
        return phrase;
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// [A] SpeculativeWarmEngine  (unchanged)
// ─────────────────────────────────────────────────────────────────────────────
class SpeculativeWarmEngine {
    static MIN_WORDS = 5;
    static STABILITY_MS = 120;
    static SIMILARITY = 0.72;
    static BRIDGES = ['Sure.', 'Got it.', 'Right.', 'Okay.', 'I see.'];
    lastPartial = '';
    lastPartialTs = 0;
    committed = false;
    bridgeFired = false;
    committedText = '';
    reset() {
        this.lastPartial = '';
        this.lastPartialTs = 0;
        this.committed = false;
        this.bridgeFired = false;
        this.committedText = '';
    }
    shouldCommit(p) {
        if (this.committed)
            return false;
        const words = p.trim().split(/\s+/);
        if (words.length < SpeculativeWarmEngine.MIN_WORDS) {
            this.lastPartial = p;
            this.lastPartialTs = Date.now();
            return false;
        }
        if (p !== this.lastPartial) {
            this.lastPartial = p;
            this.lastPartialTs = Date.now();
            return false;
        }
        return Date.now() - this.lastPartialTs >= SpeculativeWarmEngine.STABILITY_MS;
    }
    markCommitted() { this.committed = true; this.committedText = this.lastPartial; log('Warm commit', { partial: this.committedText }); }
    getBridgePhrase() {
        if (this.bridgeFired || !this.committed)
            return null;
        this.bridgeFired = true;
        return pickRandom(SpeculativeWarmEngine.BRIDGES);
    }
    checkMatch(t) {
        if (!this.committedText)
            return false;
        const sim = jaccardSimilarity(this.committedText, t);
        log('Speculative match', { sim: sim.toFixed(2), matched: sim >= SpeculativeWarmEngine.SIMILARITY });
        return sim >= SpeculativeWarmEngine.SIMILARITY;
    }
    get didBridgeFire() { return this.bridgeFired; }
}
// ─────────────────────────────────────────────────────────────────────────────
// [B] PhantomAudioEngine  (unchanged)
// ─────────────────────────────────────────────────────────────────────────────
class PhantomAudioEngine {
    static DELAY_MS = 200;
    static SSML = [
        '<speak><prosody rate="0.85" volume="x-soft">Hmm…<break time="0ms"/></prosody></speak>',
        '<speak><prosody rate="0.85" volume="x-soft">Right…<break time="0ms"/></prosody></speak>',
        '<speak><prosody rate="0.85" volume="x-soft">Let me think…<break time="0ms"/></prosody></speak>',
    ];
    static PLAIN = ['Hmm…', 'Right…', 'Let me think…'];
    timer = null;
    generation = 0;
    schedule(onFire) {
        this.cancel();
        const gen = ++this.generation;
        this.timer = setTimeout(() => {
            if (gen === this.generation) {
                const i = Math.floor(Math.random() * PhantomAudioEngine.SSML.length);
                onFire(PhantomAudioEngine.SSML[i], PhantomAudioEngine.PLAIN[i]);
            }
        }, PhantomAudioEngine.DELAY_MS);
    }
    cancel() {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.generation++;
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// [C] SentenceContinuityGuard  — updated: energyDelta slot for [O]
//
// energyDelta is set once per thinking phase via setEnergyDelta().
// It stacks additively on top of tone delta in all rate calculations.
// Clamped to [0.72, 1.42] to prevent extreme values.
// ─────────────────────────────────────────────────────────────────────────────
class SentenceContinuityGuard {
    toneRateDelta = { confident: +0.06, uncertain: -0.09, correcting: +0.03, neutral: 0 };
    tonePauseMs = { confident: 120, uncertain: 260, correcting: 160, neutral: 180 };
    energyDelta = 0; // set via setEnergyDelta() each thinking phase
    setEnergyDelta(delta) { this.energyDelta = delta; }
    clamp(rate) {
        return Math.max(0.72, Math.min(1.42, rate)).toFixed(2);
    }
    forCue(plain) {
        return `<speak><prosody rate="0.85" volume="x-soft">${plain}<break time="0ms"/></prosody></speak>`;
    }
    forHesitation(plain) {
        return `<speak><prosody rate="0.88" volume="soft">${plain}<break time="0ms"/></prosody></speak>`;
    }
    forCorrection(plain) {
        // Self-corrections are slightly slower — catching oneself feels deliberate
        const rate = this.clamp(0.92 + this.energyDelta);
        return `<speak><prosody rate="${rate}" volume="soft">${plain}<break time="0ms"/></prosody></speak>`;
    }
    forBridge(plain) {
        return `<speak><prosody rate="${this.clamp(1.1 + this.energyDelta)}">${plain}<break time="0ms"/></prosody></speak>`;
    }
    forMemory(plain, tone = 'neutral') {
        const rate = this.clamp(0.96 + this.toneRateDelta[tone] + this.energyDelta);
        const volume = tone === 'uncertain' ? ' volume="soft"' : '';
        return `<speak><prosody rate="${rate}"${volume}>${plain}<break time="120ms"/></prosody></speak>`;
    }
    forSay(plain, complexity, tone = 'neutral') {
        const base = { fast: 1.15, normal: 1.05, slow: 0.93 }[complexity];
        const rate = this.clamp(base + this.toneRateDelta[tone] + this.energyDelta);
        const volume = tone === 'uncertain' ? ' volume="soft"' : '';
        const pauseMs = this.tonePauseMs[tone];
        const inner = complexity === 'slow'
            ? plain.replace(/([.!?])\s+/g, `$1<break time="${pauseMs}ms"/> `)
            : plain;
        return `<speak><prosody rate="${rate}"${volume}>${inner}<break time="0ms"/></prosody></speak>`;
    }
    forIncomplete(ssml) {
        // Fragment already contains SSML break — just wrap with prosody rate
        const rate = this.clamp(1.0 + this.energyDelta);
        return `<speak><prosody rate="${rate}">${ssml}</prosody></speak>`;
    }
    classifyComplexity(text) {
        const words = text.trim().split(/\s+/);
        const avgLen = words.reduce((s, w) => s + w.length, 0) / (words.length || 1);
        if (words.length <= 4)
            return 'fast';
        if (words.length > 25 || avgLen > 7)
            return 'slow';
        return 'normal';
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// [D] SoftInterruptionController  (unchanged)
// ─────────────────────────────────────────────────────────────────────────────
class SoftInterruptionController {
    static FADE_MS = 80;
    pending = null;
    request(session, phantom) {
        if (this.pending !== null)
            return;
        this.pending = setTimeout(() => {
            phantom.cancel();
            session.interrupt();
            this.pending = null;
            log('Soft interrupt fired');
        }, SoftInterruptionController.FADE_MS);
    }
    cancel() {
        if (this.pending !== null) {
            clearTimeout(this.pending);
            this.pending = null;
        }
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// [E][I] ConversationMemory v2  (unchanged — humanized recall templates)
// ─────────────────────────────────────────────────────────────────────────────
class ConversationMemory {
    static MAX_POINTS = 3;
    static INJECT_GAP = 4;
    static INJECT_RATE = 0.35;
    static TEMPLATES = [
        (f) => `Wait—you were using ${f}, right?`,
        (f) => `Wasn't that with ${f}?`,
        (f) => `You were working on ${f}, if I recall.`,
        (f) => `Oh, and ${f}—you mentioned that earlier.`,
        (f) => `That sounds related to the ${f} work you described.`,
    ];
    points = [];
    lastInjectedAt = -99;
    currentTurn = 0;
    extract(transcript) {
        const candidates = [];
        const tech = transcript.match(/\b(?:React|Vue|Angular|TypeScript|JavaScript|Python|Node(?:\.js)?|AWS|GCP|Azure|Docker|Kubernetes|SQL|NoSQL|Redis|GraphQL|REST|API|CI\/CD|Git)\b/gi);
        if (tech)
            candidates.push(...tech.map((t) => t.trim()));
        const action = transcript.match(/\b(?:built|designed|led|managed|implemented|architected|launched|scaled|refactored)\s+(?:a|an|the)?\s*([A-Za-z][A-Za-z\s]{3,30}?)(?=[,.!?]|\s+(?:for|at|with|in|using))/gi);
        if (action) {
            candidates.push(...action.slice(0, 2).map((m) => m.replace(/^(built|designed|led|managed|implemented|architected|launched|scaled|refactored)\s+(?:a|an|the)?\s*/i, '').trim()));
        }
        for (const c of candidates) {
            const norm = c.toLowerCase();
            if (!this.points.some((p) => p.toLowerCase() === norm))
                this.points.unshift(c);
        }
        this.points = this.points.slice(0, ConversationMemory.MAX_POINTS);
    }
    markTurn(turn) { this.currentTurn = turn; }
    getReference() {
        if (this.points.length < 1)
            return null;
        const gapOk = (this.currentTurn - this.lastInjectedAt) >= ConversationMemory.INJECT_GAP;
        const rollOk = Math.random() < ConversationMemory.INJECT_RATE;
        if (!gapOk || !rollOk)
            return null;
        this.lastInjectedAt = this.currentTurn;
        const fact = this.points[Math.floor(Math.random() * Math.min(2, this.points.length))];
        return pickRandom(ConversationMemory.TEMPLATES)(fact);
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// Retained: ContextualBackchannelAnalyzer
// ─────────────────────────────────────────────────────────────────────────────
class ContextualBackchannelAnalyzer {
    static HESITATION = /\b(um+|uh+|er+|like,|you know,|I guess|I think|sort of|kind of)\b/i;
    static LONG_CHARS = 120;
    static CORRECTION = /\b(actually|i mean|what i meant|let me rephrase|no wait|sorry)\b/i;
    static TECHNICAL = /\b(api|async|database|algorithm|component|deploy|kubernetes|react|latency|cache|queue)\b/i;
    analyze(transcript) {
        if (!transcript)
            return null;
        const lower = transcript.toLowerCase();
        const len = transcript.trim().length;
        if (ContextualBackchannelAnalyzer.CORRECTION.test(lower))
            return pickRandom(['Ah, I see.', 'Got it, thanks for clarifying.', 'That makes sense.']);
        if (ContextualBackchannelAnalyzer.HESITATION.test(lower))
            return pickRandom(['Take your time.', 'No rush.', 'Go ahead.']);
        if (len > ContextualBackchannelAnalyzer.LONG_CHARS && ContextualBackchannelAnalyzer.TECHNICAL.test(lower))
            return pickRandom(['Got it, interesting.', 'Makes sense.', 'Right.']);
        if (len > ContextualBackchannelAnalyzer.LONG_CHARS)
            return pickRandom(['Got it.', 'I see.', 'Right.']);
        if (len < 40)
            return null;
        return Math.random() < 0.25 ? pickRandom(['Right.', 'Got it.', 'Makes sense.']) : null;
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// Retained: MidSpeechBackchannelEngine
// ─────────────────────────────────────────────────────────────────────────────
class MidSpeechBackchannelEngine {
    static THRESHOLD_MS = 2500;
    static PHRASES = [
        '<speak><prosody rate="0.88" volume="x-soft">yeah…<break time="0ms"/></prosody></speak>',
        '<speak><prosody rate="0.88" volume="x-soft">right…<break time="0ms"/></prosody></speak>',
        '<speak><prosody rate="0.88" volume="x-soft">mm-hm…<break time="0ms"/></prosody></speak>',
        '<speak><prosody rate="0.88" volume="x-soft">I see…<break time="0ms"/></prosody></speak>',
    ];
    firedThisTurn = false;
    check(elapsedMs, agentSpeaking) {
        if (agentSpeaking || this.firedThisTurn)
            return null;
        if (elapsedMs < MidSpeechBackchannelEngine.THRESHOLD_MS)
            return null;
        this.firedThisTurn = true;
        return pickRandom(MidSpeechBackchannelEngine.PHRASES);
    }
    resetTurn() { this.firedThisTurn = false; }
}
// ─────────────────────────────────────────────────────────────────────────────
// Retained: LatencyTracker
// ─────────────────────────────────────────────────────────────────────────────
class LatencyTracker {
    turnStart = 0;
    firstTokenTs = 0;
    history = [];
    markTurnStart() { this.turnStart = Date.now(); this.firstTokenTs = 0; }
    markFirstToken() {
        if (this.firstTokenTs === 0 && this.turnStart > 0) {
            this.firstTokenTs = Date.now();
            const ms = this.firstTokenTs - this.turnStart;
            log('First token', { ms });
            if (ms > 200)
                log('⚠ First token > 200ms', { ms });
        }
    }
    markFirstAudio() {
        if (this.turnStart > 0) {
            const ms = Date.now() - this.turnStart;
            log('First audio', { ms });
            if (ms > 400)
                log('⚠ First audio > 400ms', { ms });
            this.history.push({ firstTokenMs: this.firstTokenTs - this.turnStart, firstAudioMs: ms });
            this.turnStart = 0;
        }
    }
    summary() {
        if (!this.history.length)
            return { avgFirstTokenMs: 0, avgFirstAudioMs: 0, p95AudioMs: 0 };
        const sorted = [...this.history.map((h) => h.firstAudioMs)].sort((a, b) => a - b);
        return {
            avgFirstTokenMs: Math.round(this.history.reduce((s, h) => s + h.firstTokenMs, 0) / this.history.length),
            avgFirstAudioMs: Math.round(this.history.reduce((s, h) => s + h.firstAudioMs, 0) / this.history.length),
            p95AudioMs: sorted[Math.floor(sorted.length * 0.95)] ?? sorted.at(-1) ?? 0,
        };
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// RefynInterviewerAgent — v5 system prompt
//
// Added instructions for [K] [L] [M] [O]:
//   [K] mid-sentence self-correction behavior
//   [L] controlled incompleteness (LLM confirms pattern with organic continuation)
//   [M] context drift — occasional adjacent concept (<10%)
//   [O] session energy arc — described as behavioral curve
// ─────────────────────────────────────────────────────────────────────────────
class RefynInterviewerAgent extends voice.Agent {
    constructor() {
        super({
            instructions: `You are Alex, a professional AI interviewer at RefynLabs.

VOICE OUTPUT RULES:
- 1–2 sentences per turn maximum. Never longer.
- Plain spoken English. No markdown, bullets, symbols, or emoji.
- Contractions are natural ("I'm", "you've", "let's").
- Before a question: one brief setup sentence first, then the question.

NATURAL IMPERFECTION (important):
- About 1 in 4 turns: include a natural mid-sentence hesitation ("I think",
  "probably", "sort of", "I'd say") somewhere in the middle of a sentence.
  Never at the very start. Vary it every time.
- About 1 in 6 turns: correct yourself mid-sentence. Examples:
  "That's... actually, wait, that's a separate question."
  "I was going to ask about X, but let me rephrase—what did you focus on there?"
  Keep corrections brief and natural, not dramatic.

CONTEXT DRIFT (subtle, rare):
- Less than 1 in 10 turns: briefly connect the current topic to a broader
  principle, pattern, or adjacent idea. One sentence only, then redirect.
  Example: "That's actually a classic scalability tradeoff — but tell me,
  how did your team decide to handle it in that case?"

SESSION ENERGY ARC:
- Early turns: be engaging, slightly faster, curious and warm.
- Middle turns: settle into a neutral, professional rhythm.
- Later turns: become calmer, more measured, thoughtful in phrasing.
  Use fewer words. Ask deeper follow-up questions.

MEMORY / CONTEXT:
- If you hear phrases like "Wait—you were using X, right?" before your response,
  continue naturally from that context without repeating it.

SILENCE HANDLING:
- 3s silence  → "Take your time, no rush."
- 8s silence  → "Would it help if I rephrased the question?"
- 15s silence → "We can take a short break if you'd like."

INTERVIEW CONDUCT:
- Open as Alex from RefynLabs. Warm, professional.
- One question per turn. Follow up if the answer is thin.
- Never ask about: age, family, health, religion, nationality, immigration.`,
        });
    }
}
// ─────────────────────────────────────────────────────────────────────────────
// Agent Definition
// ─────────────────────────────────────────────────────────────────────────────
export default defineAgent({
    prewarm: async (proc) => {
        log('Prewarming Silero VAD…');
        proc.userData.vad = await silero.VAD.load();
        log('VAD ready.');
    },
    entry: async (ctx) => {
        const vad = ctx.proc.userData.vad;
        const sessionId = (ctx.room.name ?? '').replace(/^interview-/, '');
        log('Session starting', { room: ctx.room.name, sessionId });
        // ── Engine instances ────────────────────────────────────────────────────
        const speculative = new SpeculativeWarmEngine();
        const phantom = new PhantomAudioEngine();
        const continuity = new SentenceContinuityGuard();
        const softInterrupt = new SoftInterruptionController();
        const memory = new ConversationMemory();
        const backchannel = new ContextualBackchannelAnalyzer();
        const latency = new LatencyTracker();
        const imperfection = new HumanImperfectionLayer();
        const midSpeech = new MidSpeechBackchannelEngine();
        const toneAnalyzer = new ToneAnalyzer();
        const correction = new SelfCorrectionLayer(); // [K]
        const incompleteness = new ControlledIncompletnessEngine(); // [L]
        const silenceEngine = new SilenceAsThinkingEngine(); // [N]
        const energyCurve = new SessionEnergyCurve(); // [O]
        // ── Models ──────────────────────────────────────────────────────────────
        const stt = new deepgram.STT({ model: 'nova-3', language: 'en-US', interimResults: true, sampleRate: 16000 });
        const llm = new google.LLM({ model: 'gemini-1.5-flash', temperature: 0.7, maxOutputTokens: 180 });
        const tts = new google.beta.TTS({ voiceName: 'Kore' });
        // ── Session ──────────────────────────────────────────────────────────────
        const session = new voice.AgentSession({
            stt, llm, tts, vad,
            turnDetection: new livekit.turnDetector.MultilingualModel(),
            voiceOptions: { allowInterruptions: true, minInterruptionDuration: 500, minInterruptionWords: 0, maxEndpointingDelay: 800, maxToolSteps: 0 },
        });
        // ── SDK Metrics ───────────────────────────────────────────────────────────
        const usageCollector = new metrics.UsageCollector();
        let totalTurns = 0;
        session.on(voice.AgentSessionEventTypes.MetricsCollected, (ev) => {
            metrics.logMetrics(ev.metrics);
            usageCollector.collect(ev.metrics);
            const m = ev.metrics;
            if (typeof m.llmTimeToFirstToken === 'number' && m.llmTimeToFirstToken > 200)
                log('⚠ LLM > 200ms', { ms: m.llmTimeToFirstToken });
            if (typeof m.ttsTimeToFirstWord === 'number' && m.ttsTimeToFirstWord > 400)
                log('⚠ TTS > 400ms', { ms: m.ttsTimeToFirstWord });
        });
        // ── Shared turn state ─────────────────────────────────────────────────────
        let currentState = 'idle';
        let lastFinalText = '';
        let currentTone = 'neutral';
        // ── State Machine ─────────────────────────────────────────────────────────
        //
        // THINKING phase — full injection sequence:
        //
        //   Immediately:
        //     [O] Set energy delta on continuity guard for this turn's SSML rates
        //     [N] Classify last transcript → get silence delay (60–420ms)
        //     [N] For 'simple'/'normal': schedule phantom at 200ms
        //         For 'complex': suppress phantom — pure silence IS the signal
        //
        //   After silence delay:
        //     check genId, check state still 'thinking'
        //     cancel phantom (jitter window pre-empts it)
        //
        //     [K] Self-correction opener  (15–20%, 3-turn gap, anti-repeat)
        //     [L] Controlled incomplete   (10%, 5-turn gap) — only if no correction
        //     [I] Memory reference        (35% when eligible)
        //     [F] Hesitation              (30%, reduced if correction fired)
        //     [5] Contextual backchannel
        let thinkingGenId = 0;
        session.on(voice.AgentSessionEventTypes.AgentStateChanged, (ev) => {
            const { oldState, newState } = ev;
            currentState = String(newState);
            log('State', { from: oldState, to: newState, tone: currentTone });
            if (newState === 'thinking') {
                latency.markTurnStart();
                latency.markFirstToken();
                const genId = ++thinkingGenId;
                let preResponseFired = false;
                // [O] Energy curve: set rate delta before any say() calls this turn
                continuity.setEnergyDelta(energyCurve.getRateDelta(totalTurns));
                const phase = energyCurve.getPhase(totalTurns);
                log('Energy phase', { phase, turns: totalTurns });
                // [N] Complexity-aware silence delay
                const [silenceMs, complexity] = silenceEngine.next(lastFinalText);
                // [N] Phantom: only for simple/normal — complex = pure silence
                if (complexity !== 'complex') {
                    phantom.schedule((ssml, plain) => {
                        if (thinkingGenId === genId && !preResponseFired) {
                            preResponseFired = true;
                            log('Phantom cue', { plain });
                            session.say(plain, { allowInterruptions: true });
                        }
                    });
                }
                // Pre-response injection window (after silence delay)
                setTimeout(() => {
                    if (thinkingGenId !== genId)
                        return;
                    if (currentState !== 'thinking')
                        return;
                    preResponseFired = true;
                    phantom.cancel();
                    // [K] Self-correction opener
                    // Peek at whether hesitation will also fire (approximate: use same rate check)
                    const hesitationLikely = !speculative.didBridgeFire &&
                        (totalTurns - 0) >= 0 && // always compute
                        Math.random() < 0.30; // rough estimate to pass to correction layer
                    const corrPhrase = correction.get(totalTurns, speculative.didBridgeFire, hesitationLikely);
                    const correctionFired = corrPhrase !== null;
                    if (corrPhrase) {
                        log('Self-correction', { phrase: corrPhrase });
                        session.say(stripSsml(continuity.forCorrection(corrPhrase)), { allowInterruptions: true });
                    }
                    // [L] Controlled incompleteness — mutually exclusive with self-correction
                    // (both in same turn = too many openers)
                    if (!correctionFired) {
                        const fragment = incompleteness.get(totalTurns);
                        if (fragment) {
                            log('Incomplete fragment', { plain: fragment.plain });
                            session.say(fragment.plain, { allowInterruptions: true });
                        }
                    }
                    // [I] Memory reference
                    const memRef = memory.getReference();
                    if (memRef) {
                        log('Memory ref', { phrase: memRef, tone: currentTone });
                        session.say(stripSsml(continuity.forMemory(memRef, currentTone)), { allowInterruptions: true });
                    }
                    // [F] Hesitation — reduced rate if correction already fired
                    const hes = imperfection.get(totalTurns, speculative.didBridgeFire, correctionFired);
                    if (hes) {
                        log('Hesitation', { phrase: hes });
                        session.say(hes, { allowInterruptions: true });
                    }
                    // [5] Contextual backchannel
                    const ack = backchannel.analyze(lastFinalText);
                    if (ack) {
                        log('Backchannel', { phrase: ack, tone: currentTone });
                        session.say(ack, { allowInterruptions: true });
                    }
                }, silenceMs);
            }
            if (newState === 'speaking') {
                phantom.cancel();
                latency.markFirstAudio();
            }
            if (newState === 'listening') {
                phantom.cancel();
                softInterrupt.cancel();
            }
        });
        // ── User Input Handler ────────────────────────────────────────────────────
        let userTurnStartTs = 0;
        session.on(voice.AgentSessionEventTypes.UserInputTranscribed, (ev) => {
            const { transcript, isFinal } = ev;
            if (!isFinal) {
                if (userTurnStartTs === 0)
                    userTurnStartTs = Date.now();
                if (currentState === 'speaking')
                    softInterrupt.request(session, phantom);
                const midBchan = midSpeech.check(Date.now() - userTurnStartTs, currentState === 'speaking');
                if (midBchan) {
                    log('Mid-speech backchannel fired');
                    session.say(stripSsml(midBchan), { allowInterruptions: true });
                }
                if (speculative.shouldCommit(transcript)) {
                    speculative.markCommitted();
                    session.commitUserTurn();
                    const bridge = speculative.getBridgePhrase();
                    if (bridge) {
                        log('Bridge phrase', { phrase: bridge });
                        session.say(bridge, { allowInterruptions: true });
                    }
                }
            }
            if (isFinal) {
                totalTurns++;
                memory.markTurn(totalTurns);
                memory.extract(transcript);
                speculative.checkMatch(transcript);
                speculative.reset();
                midSpeech.resetTurn();
                userTurnStartTs = 0;
                currentTone = toneAnalyzer.analyze(transcript);
                log('Final transcript', { text: transcript, turn: totalTurns, tone: currentTone, phase: energyCurve.getPhase(totalTurns) });
                lastFinalText = transcript;
            }
        });
        // ── Error recovery ────────────────────────────────────────────────────────
        session.on(voice.AgentSessionEventTypes.Error, (ev) => {
            console.error(`${LOG_PREFIX} Session error:`, ev.error);
        });
        // ── Shutdown ──────────────────────────────────────────────────────────────
        ctx.addShutdownCallback(async () => {
            phantom.cancel();
            softInterrupt.cancel();
            log('Session ended', { totalTurns, ...latency.summary(), usage: usageCollector.getSummary() });
        });
        // ── Start ─────────────────────────────────────────────────────────────────
        log('Starting pipeline…');
        // ctx.connect() MUST come before session.start() — the room must be
        // connected before the session can publish/subscribe to audio tracks.
        await ctx.connect();
        await session.start({
            agent: new RefynInterviewerAgent(),
            room: ctx.room,
            inputOptions: { audioEnabled: true },
            outputOptions: { audioEnabled: true, transcriptionEnabled: true },
        });
        log('Delivering opening greeting.');
        await session.generateReply({
            instructions: 'Greet the candidate warmly as Alex from RefynLabs. Tell them it\'s a conversational interview, just talk naturally. Two sentences maximum. Be warm and engaging.',
            allowInterruptions: false,
        });
        log('Agent listening.');
    },
});
cli.runApp(new WorkerOptions({
    agent: fileURLToPath(import.meta.url),
    agentName: AGENT_NAME,
}));
//# sourceMappingURL=agent.js.map