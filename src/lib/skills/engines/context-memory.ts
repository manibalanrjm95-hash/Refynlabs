// ─────────────────────────────────────────────────────────────────────────────
// Skill: candidate-context-memory
// Maintains persistent session state across the entire interview.
// Loaded by the orchestrator before every AI turn so the cognitive engine
// and adaptive strategy always operate on current session truth.
// ─────────────────────────────────────────────────────────────────────────────

import type { SkillSignal } from "../types";

// ─── Session State ────────────────────────────────────────────────────────────

export type ConversationTrajectory = "improving" | "stable" | "declining" | "unknown";

export interface SessionMemory {
  sessionId: string;
  questionsAsked: string[];
  competenciesCovered: string[];
  detectedSkillSignals: SkillSignal[];
  weaknessPatterns: string[];
  conversationTrajectory: ConversationTrajectory;
  answerQualityHistory: number[];          // score per turn, oldest first
  engagementLevelHistory: number[];        // engagement score per turn
  coverageMap: Record<string, boolean>;    // competency → covered
  followUpCountPerQuestion: number[];      // follow-up count per question index
  totalTurns: number;
  lastUpdated: string;
}

// ─── In-process store (one per browser session; server-side use in orchestrator) ──

const _store = new Map<string, SessionMemory>();
const MAX_QUESTIONS = 24;
const MAX_SKILL_SIGNALS = 40;
const MAX_WEAKNESS_PATTERNS = 16;
const MAX_HISTORY = 24;

// ─── Factory ──────────────────────────────────────────────────────────────────

export function initSessionMemory(
  sessionId: string,
  competencies: string[] = []
): SessionMemory {
  if (_store.has(sessionId)) return _store.get(sessionId)!;

  const coverageMap: Record<string, boolean> = {};
  for (const c of competencies) coverageMap[c] = false;

  const memory: SessionMemory = {
    sessionId,
    questionsAsked: [],
    competenciesCovered: [],
    detectedSkillSignals: [],
    weaknessPatterns: [],
    conversationTrajectory: "unknown",
    answerQualityHistory: [],
    engagementLevelHistory: [],
    coverageMap,
    followUpCountPerQuestion: [],
    totalTurns: 0,
    lastUpdated: new Date().toISOString(),
  };

  _store.set(sessionId, memory);
  return memory;
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export function getSessionMemory(sessionId: string): SessionMemory | null {
  return _store.get(sessionId) ?? null;
}

// ─── Update after each answer ─────────────────────────────────────────────────

export interface MemoryUpdateInput {
  sessionId: string;
  questionText: string;
  answerQualityScore: number;
  engagementLevel: number;
  newSkillSignals?: SkillSignal[];
  newWeaknessPatterns?: string[];
  competencyJustCovered?: string;
  followUpCountThisTurn?: number;
}

export function updateSessionMemory(input: MemoryUpdateInput): SessionMemory {
  const mem = _store.get(input.sessionId) ?? initSessionMemory(input.sessionId);

  // Questions asked
  if (!mem.questionsAsked.includes(input.questionText)) {
    mem.questionsAsked.push(input.questionText);
    if (mem.questionsAsked.length > MAX_QUESTIONS) mem.questionsAsked.shift();
  }

  // Score histories
  mem.answerQualityHistory.push(input.answerQualityScore);
  mem.engagementLevelHistory.push(input.engagementLevel);
  if (mem.answerQualityHistory.length > MAX_HISTORY) mem.answerQualityHistory.shift();
  if (mem.engagementLevelHistory.length > MAX_HISTORY) mem.engagementLevelHistory.shift();

  // Merge skill signals (deduplicate by skill name + type)
  if (input.newSkillSignals?.length) {
    const existing = new Set(mem.detectedSkillSignals.map((s) => `${s.skill}:${s.type}:${s.evidence}`));
    for (const sig of input.newSkillSignals) {
      const key = `${sig.skill}:${sig.type}:${sig.evidence}`;
      if (!existing.has(key)) {
        mem.detectedSkillSignals.push(sig);
        existing.add(key);
      }
    }
    mem.detectedSkillSignals = mem.detectedSkillSignals
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, MAX_SKILL_SIGNALS);
  }

  // Merge weakness patterns (deduplicate)
  if (input.newWeaknessPatterns?.length) {
    const existingW = new Set(mem.weaknessPatterns);
    for (const p of input.newWeaknessPatterns) {
      if (!existingW.has(p)) {
        mem.weaknessPatterns.push(p);
        existingW.add(p);
      }
    }
    if (mem.weaknessPatterns.length > MAX_WEAKNESS_PATTERNS) {
      mem.weaknessPatterns = mem.weaknessPatterns.slice(-MAX_WEAKNESS_PATTERNS);
    }
  }

  // Mark competency covered
  if (input.competencyJustCovered) {
    if (input.competencyJustCovered in mem.coverageMap) {
      mem.coverageMap[input.competencyJustCovered] = true;
    }
    if (!mem.competenciesCovered.includes(input.competencyJustCovered)) {
      mem.competenciesCovered.push(input.competencyJustCovered);
    }
  }

  // Track follow-up counts
  mem.followUpCountPerQuestion.push(input.followUpCountThisTurn ?? 0);
  if (mem.followUpCountPerQuestion.length > MAX_HISTORY) mem.followUpCountPerQuestion.shift();
  mem.totalTurns += 1;

  // Compute trajectory from last 3 scores
  mem.conversationTrajectory = computeTrajectory(mem.answerQualityHistory);
  mem.lastUpdated = new Date().toISOString();

  _store.set(input.sessionId, mem);
  return mem;
}

// ─── Clear ────────────────────────────────────────────────────────────────────

export function clearSessionMemory(sessionId: string): void {
  _store.delete(sessionId);
}

// ─── Summary for prompt injection ─────────────────────────────────────────────

export function buildMemorySummary(memory: SessionMemory): string {
  const recentAvg =
    memory.answerQualityHistory.length > 0
      ? Math.round(
          memory.answerQualityHistory.slice(-3).reduce((a, b) => a + b, 0) /
            Math.min(memory.answerQualityHistory.length, 3)
        )
      : null;

  const uncovered = Object.entries(memory.coverageMap)
    .filter(([, v]) => !v)
    .map(([k]) => k);

  const lines: string[] = [];
  if (memory.questionsAsked.length > 0) {
    lines.push(`Topics covered so far: ${memory.competenciesCovered.join(", ") || "none yet"}.`);
  }
  if (uncovered.length > 0) {
    lines.push(`Competencies not yet assessed: ${uncovered.join(", ")}.`);
  }
  if (recentAvg !== null) {
    lines.push(`Recent answer quality (last 3): ${recentAvg}/100.`);
  }
  if (memory.conversationTrajectory !== "unknown") {
    lines.push(`Conversation trajectory: ${memory.conversationTrajectory}.`);
  }
  if (memory.weaknessPatterns.length > 0) {
    lines.push(`Persistent weakness patterns: ${memory.weaknessPatterns.slice(0, 3).join("; ")}.`);
  }
  if (memory.detectedSkillSignals.length > 0) {
    const topSignals = memory.detectedSkillSignals
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 4)
      .map((s) => `${s.skill} (${s.confidence}%)`);
    lines.push(`Detected skills: ${topSignals.join(", ")}.`);
  }

  return lines.length > 0 ? lines.join(" ") : "";
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function computeTrajectory(history: number[]): ConversationTrajectory {
  if (history.length < 3) return "unknown";
  const recent = history.slice(-3);
  const delta = recent[recent.length - 1]! - recent[0]!;
  if (delta > 8) return "improving";
  if (delta < -8) return "declining";
  return "stable";
}
