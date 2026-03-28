'use strict';

/**
 * In-memory transcript store.
 * Maps sessionId → { messages: [], blueprint: object|null }
 *
 * Stores both sides of the conversation per session and caches
 * the blueprint so voice/process doesn't need to re-send it every turn.
 */

const sessions = new Map();
const MAX_MESSAGES_PER_SESSION = 200;

/**
 * Initialise a session (idempotent).
 * @param {string} sessionId
 * @param {object|null} blueprint
 */
function initSession(sessionId, blueprint = null) {
    if (!sessions.has(sessionId)) {
        sessions.set(sessionId, { messages: [], blueprint });
    } else if (blueprint) {
        sessions.get(sessionId).blueprint = blueprint;
    }
}

/**
 * Add a message to the session transcript.
 * @param {string} sessionId
 * @param {'user'|'assistant'} role
 * @param {string} text
 * @returns {{ session_id: string, role: string, text: string, timestamp: number }}
 */
function addMessage(sessionId, role, text) {
    if (!sessions.has(sessionId)) {
        sessions.set(sessionId, { messages: [], blueprint: null });
    }
    const session = sessions.get(sessionId);
    const entry = {
        session_id: sessionId,
        role,
        text: text.trim(),
        timestamp: Date.now(),
    };
    session.messages.push(entry);

    // Rolling cap to prevent OOM on very long sessions
    if (session.messages.length > MAX_MESSAGES_PER_SESSION) {
        session.messages.shift();
    }
    return entry;
}

/**
 * Get the last N messages as a rolling Gemini context window.
 * @param {string} sessionId
 * @param {number} windowSize  Default: 8 (per spec)
 */
function getHistory(sessionId, windowSize = 8) {
    const session = sessions.get(sessionId);
    if (!session) return [];
    return session.messages.slice(-windowSize);
}

/**
 * Retrieve full transcript for a session.
 */
function getFullTranscript(sessionId) {
    return sessions.get(sessionId)?.messages || [];
}

/**
 * Retrieve the stored blueprint for a session.
 */
function getBlueprint(sessionId) {
    return sessions.get(sessionId)?.blueprint || null;
}

/**
 * Clear a session after the interview ends.
 */
function clearSession(sessionId) {
    sessions.delete(sessionId);
}

module.exports = {
    initSession,
    addMessage,
    getHistory,
    getFullTranscript,
    getBlueprint,
    clearSession,
};
