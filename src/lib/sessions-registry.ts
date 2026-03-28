'use client';

// ─── Types ────────────────────────────────────────────────────────────────────

export type SessionStatus = 'pending' | 'active' | 'completed' | 'abandoned';

export interface SessionRecord {
    sessionId: string;
    status: SessionStatus;
    role: string;
    seniority: string;
    interviewType: string;
    difficulty: string;
    createdAt: string;       // ISO string
    startedAt?: string;      // ISO string — when interview actually began
    completedAt?: string;    // ISO string — when interview ended
    transcriptLength?: number;
}

const STORAGE_KEY = 'refyn_sessions';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function readAll(): SessionRecord[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? (JSON.parse(raw) as SessionRecord[]) : [];
    } catch {
        return [];
    }
}

function writeAll(sessions: SessionRecord[]): void {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
        // localStorage quota — silently ignore
    }
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Register a new session right after the wizard creates it. */
export function registerSession(record: SessionRecord): void {
    const sessions = readAll();
    // Deduplicate — overwrite if same sessionId exists
    const filtered = sessions.filter(s => s.sessionId !== record.sessionId);
    writeAll([record, ...filtered]);
}

/** Update mutable fields on an existing session. */
export function updateSession(sessionId: string, patch: Partial<Omit<SessionRecord, 'sessionId' | 'createdAt'>>): void {
    const sessions = readAll();
    const idx = sessions.findIndex(s => s.sessionId === sessionId);
    if (idx === -1) return;
    sessions[idx] = { ...sessions[idx]!, ...patch };
    writeAll(sessions);
}

/** Retrieve all sessions, newest first. */
export function getAllSessions(): SessionRecord[] {
    return readAll().sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

/** Retrieve a single session by ID. */
export function getSession(sessionId: string): SessionRecord | null {
    return readAll().find(s => s.sessionId === sessionId) ?? null;
}

/** Remove a session record (and its blueprint) permanently. */
export function deleteSession(sessionId: string): void {
    writeAll(readAll().filter(s => s.sessionId !== sessionId));
    if (typeof window !== 'undefined') {
        localStorage.removeItem(`blueprint_${sessionId}`);
    }
}
