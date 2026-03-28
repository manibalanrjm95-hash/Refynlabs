// ─────────────────────────────────────────────────────────────────────────────
// Streaming Reasoner — Phase 4
//
// Monitors partial transcripts while the user is still speaking and schedules
// a "pre-warm" signal when the user appears close to finishing. This gives the
// server a head-start on LLM reasoning before the final transcript arrives,
// reducing perceived latency.
//
// The prewarm signal does NOT send audio — it is an intent-level hint that the
// client is about to submit a turn. The consuming hook can use it to optimise
// UI state transitions (e.g. switch AI state to 'thinking' early).
// ─────────────────────────────────────────────────────────────────────────────

import { analyzePartialTranscript } from '@/lib/voice/partial-transcript-processor';
import type { PartialAnalysis } from '@/lib/voice/partial-transcript-processor';
import { getSessionMemory } from '@/lib/skills/engines/context-memory';

export interface MemoryReference {
  prompt: string;
  source: 'competency' | 'skill' | 'trajectory';
}

export interface PrewarmSignal {
  shouldPrewarm: boolean;
  /** Estimated response posture based on detected intent */
  estimatedResponseType: 'probing' | 'advancing' | 'acknowledging';
  memoryReference?: MemoryReference | null;
  /** Cancel this prewarm if the user keeps speaking */
  abortController: AbortController;
}

export type PrewarmCallback = (signal: PrewarmSignal) => void;

// ─── StreamingReasoner ────────────────────────────────────────────────────────

/**
 * Tracks partial transcripts and fires a prewarm callback when the user
 * seems close to finishing their turn (completionLikelihood > threshold).
 *
 * Usage:
 *   const reasoner = new StreamingReasoner();
 *   // on each STT partial:
 *   reasoner.onPartialTranscript(partial, (signal) => setAiState('thinking'));
 *   // on barge-in / user keeps speaking:
 *   reasoner.cancel();
 */
export class StreamingReasoner {
  private prewarmTimer: ReturnType<typeof setTimeout> | null = null;
  private currentAbort: AbortController = new AbortController();

  /** Threshold above which a prewarm is scheduled (0–1) */
  private readonly prewarmThreshold: number;
  /** Delay in ms after threshold is reached before firing prewarm */
  private readonly prewarmDelayMs: number;

  constructor({ prewarmThreshold = 0.65, prewarmDelayMs = 200 } = {}) {
    this.prewarmThreshold = prewarmThreshold;
    this.prewarmDelayMs   = prewarmDelayMs;
  }

  /**
   * Call on every partial transcript update from STT.
   * Schedules a prewarm if completionLikelihood exceeds threshold.
   * Cancels any previously scheduled prewarm if the user keeps speaking.
   */
  onPartialTranscript(partial: string, onPrewarm: PrewarmCallback, sessionId?: string): void {
    const analysis = analyzePartialTranscript(partial);
    this._schedulePrewarm(analysis, onPrewarm, sessionId);
  }

  /**
   * Directly pass in a pre-computed PartialAnalysis (avoids double analysis).
   */
  onAnalysis(analysis: PartialAnalysis, onPrewarm: PrewarmCallback, sessionId?: string): void {
    this._schedulePrewarm(analysis, onPrewarm, sessionId);
  }

  /** Cancel any pending prewarm (call on barge-in or user resumes speaking). */
  cancel(): void {
    if (this.prewarmTimer !== null) {
      clearTimeout(this.prewarmTimer);
      this.prewarmTimer = null;
    }
    this.currentAbort.abort();
    this.currentAbort = new AbortController();
  }

  destroy(): void {
    this.cancel();
  }

  // ── Private ─────────────────────────────────────────────────────────────────

  private _schedulePrewarm(analysis: PartialAnalysis, onPrewarm: PrewarmCallback, sessionId?: string): void {
    // Always cancel the previous timer — the latest partial replaces the prior estimate
    if (this.prewarmTimer !== null) {
      clearTimeout(this.prewarmTimer);
      this.prewarmTimer = null;
    }

    if (analysis.completionLikelihood < this.prewarmThreshold) return;

    this.prewarmTimer = setTimeout(() => {
      this.prewarmTimer = null;
      this.currentAbort = new AbortController();

      const estimatedResponseType: PrewarmSignal['estimatedResponseType'] =
        analysis.intentSignal === 'asking'      ? 'acknowledging' :
        analysis.intentSignal === 'clarifying'  ? 'probing'       : 'probing';
      const memoryReference = sessionId ? this._buildMemoryReference(sessionId, analysis) : null;

      onPrewarm({
        shouldPrewarm: true,
        estimatedResponseType,
        memoryReference,
        abortController: this.currentAbort,
      });
    }, this.prewarmDelayMs);
  }

  private _buildMemoryReference(sessionId: string, analysis: PartialAnalysis): MemoryReference | null {
    const memory = getSessionMemory(sessionId);
    if (!memory) return null;

    const relevantCompetency = memory.competenciesCovered
      .find((competency) =>
        analysis.detectedTopics.some((topic) => competency.toLowerCase().includes(topic.toLowerCase()))
      );
    if (relevantCompetency) {
      return {
        source: 'competency',
        prompt: `Earlier you mentioned ${relevantCompetency}. How would that behave under load?`,
      };
    }

    const topSkill = memory.detectedSkillSignals
      .slice()
      .sort((a, b) => b.confidence - a.confidence)
      .find((signal) =>
        analysis.detectedTopics.some((topic) => signal.skill.toLowerCase().includes(topic.toLowerCase()))
      );
    if (topSkill) {
      return {
        source: 'skill',
        prompt: `Earlier you mentioned ${topSkill.skill}. How does that show up in practice here?`,
      };
    }

    if (memory.conversationTrajectory === 'declining') {
      return {
        source: 'trajectory',
        prompt: 'Let me stay with that point for a second and make sure I understood your reasoning.',
      };
    }

    return null;
  }
}
