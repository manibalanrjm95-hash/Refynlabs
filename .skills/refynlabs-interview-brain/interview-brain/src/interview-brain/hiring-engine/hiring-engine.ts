// ============================================================
// RefynLabs Interview Brain — Layer 7: Hiring Decision Engine
// Skills: hiring-signal-aggregator, hiring-recommendation-engine,
//         candidate-ranking-engine, recruiter-decision-support
//
// Aggregates all signals, resolves conflicts, produces the final
// hiring recommendation, and updates the enterprise candidate ranking.
// ============================================================

import { FieldValue } from 'firebase-admin/firestore';
import type {
  InterviewSession,
  CandidateEvaluation,
  HiringSignalBundle,
  HiringRecommendation,
  SignalConflict,
  LayerResult,
  SkillActivation,
} from '../types';
import {
  db,
  activateSkill,
  buildLayerResult,
  auditLog,
  publishBrainEvent,
  callVertexAI,
  parseAIJson,
} from '../lib/utils';

// ─── Signal Weights ──────────────────────────────────────────

const DEFAULT_SIGNAL_WEIGHTS: Record<string, number> = {
  competencyScores: 0.30,
  reasoningDepth: 0.20,
  problemSolving: 0.15,
  learningAgility: 0.10,
  communicationScore: 0.10,
  emotionalIntelligence: 0.05,
  skillSignalFit: 0.05,
  resumeFitScore: 0.05,
};

// ─── Hiring Decision Engine ──────────────────────────────────

export class HiringDecisionEngine {
  /**
   * Aggregate all evaluation signals into a hiring signal bundle.
   * Skills: hiring-signal-aggregator
   */
  async aggregateSignals(
    session: InterviewSession,
    evaluation: CandidateEvaluation
  ): Promise<LayerResult<HiringSignalBundle>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result: bundle, activation } = await activateSkill(
      'hiring-signal-aggregator',
      { sessionId: session.sessionId, overallScore: evaluation.overallScore },
      async () => {
        // Build raw signal map
        const signals: Record<string, number> = {
          competencyScores: evaluation.overallScore,
          communicationScore: evaluation.communicationScore,
          resumeFitScore: evaluation.resumeFitScore,
          skillSignalFit: this.scoreSkillFit(evaluation, session.config.questionBank.map(q => q.competency)),
        };

        // Detect and resolve conflicts
        const conflicts: SignalConflict[] = [];

        // Example: high competency but low communication
        if (Math.abs(signals['competencyScores']! - signals['communicationScore']!) > 30) {
          const delta = Math.abs(signals['competencyScores']! - signals['communicationScore']!);
          const resolution = delta > 30 ? 'flag_for_review' : 'defer_to_higher_weight';
          conflicts.push({
            signal1: { source: 'competencyScores', value: signals['competencyScores']! },
            signal2: { source: 'communicationScore', value: signals['communicationScore']! },
            delta,
            resolution,
          });
        }

        // Apply weights
        const weightedScore = Object.entries(signals).reduce((sum, [key, value]) => {
          const weight = DEFAULT_SIGNAL_WEIGHTS[key] ?? 0;
          return sum + value * weight;
        }, 0);

        // Normalize to account for missing optional signals
        const totalWeight = Object.keys(signals).reduce(
          (sum, key) => sum + (DEFAULT_SIGNAL_WEIGHTS[key] ?? 0),
          0
        );
        const aggregatedScore = Math.round(
          totalWeight > 0 ? weightedScore / totalWeight : evaluation.overallScore
        );

        // Surface top positive/negative signals
        const topPositiveSignals = evaluation.swot.strengths.slice(0, 3).map((s, i) => ({
          signal: `Strength ${i + 1}`,
          strength: aggregatedScore + 5 * (3 - i),
          evidence: s,
        }));

        const topNegativeSignals = evaluation.redFlags.slice(0, 3).map((f) => ({
          signal: f.category,
          strength: -(f.severity === 'high' ? 30 : f.severity === 'medium' ? 15 : 5),
          evidence: f.evidence,
        }));

        const requiresHumanReview =
          conflicts.some((c) => c.resolution === 'flag_for_review') ||
          evaluation.redFlags.some((f) => f.severity === 'high');

        return {
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          aggregatedScore,
          confidenceInterval: [
            Math.max(0, aggregatedScore - 8),
            Math.min(100, aggregatedScore + 8),
          ],
          topPositiveSignals,
          topNegativeSignals,
          signalConflicts: conflicts,
          requiresHumanReview,
          bundleVersion: '2.0.0',
        } satisfies HiringSignalBundle;
      }
    );

    activations.push(activation);
    return buildLayerResult(bundle, activations, start);
  }

  /**
   * Generate the final hiring recommendation with reasoning.
   * Skills: hiring-recommendation-engine
   */
  async generateRecommendation(
    session: InterviewSession,
    evaluation: CandidateEvaluation,
    bundle: HiringSignalBundle
  ): Promise<LayerResult<HiringDecisionResult>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'hiring-recommendation-engine',
      {
        sessionId: session.sessionId,
        aggregatedScore: bundle.aggregatedScore,
        requiresHumanReview: bundle.requiresHumanReview,
      },
      async () => {
        // Derive tier from score
        const tier = this.scoreTier(bundle.aggregatedScore, evaluation.redFlags.length);

        // Generate AI reasoning
        const reasoning = await callVertexAI(
          `You are a hiring recommendation engine. Generate a concise, evidence-based hiring recommendation.
Be specific — cite signals from the interview. Keep to 3 sentences.
Never mention protected characteristics. Never make assumptions about culture fit based on name or background.`,
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Candidate: ${session.candidateId}
Role: ${session.config.roleTitle}
Score: ${bundle.aggregatedScore}/100
Tier: ${tier}
Top strengths: ${evaluation.swot.strengths.slice(0, 2).join('; ')}
Top weaknesses: ${evaluation.swot.weaknesses.slice(0, 1).join('; ')}
Red flags: ${evaluation.redFlags.map(f => f.category).join(', ') || 'None'}
Requires review: ${bundle.requiresHumanReview}

Generate a 2-3 sentence recommendation.`,
                },
              ],
            },
          ],
          { temperature: 0.3, maxOutputTokens: 200 }
        );

        const result: HiringDecisionResult = {
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          candidateId: session.candidateId,
          recommendation: tier,
          aggregatedScore: bundle.aggregatedScore,
          confidenceInterval: bundle.confidenceInterval,
          reasoning: reasoning.trim(),
          requiresHumanReview: bundle.requiresHumanReview,
          nextSteps: this.generateNextSteps(tier, bundle),
          decisionVersion: '2.0.0',
          decidedAt: FieldValue.serverTimestamp(),
        };

        await auditLog({
          action: 'hiring.recommendation_generated',
          entityId: session.sessionId,
          enterpriseId: session.enterpriseId,
          actorId: 'system/hiring-engine',
          newState: { recommendation: tier, score: bundle.aggregatedScore },
          aiReasoning: reasoning.slice(0, 200),
          confidence: evaluation.recommendationConfidence,
        });

        await publishBrainEvent({
          eventType: 'recommendation.generated',
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          candidateId: session.candidateId,
          payload: { recommendation: tier, score: bundle.aggregatedScore },
          timestamp: Date.now(),
          sourceLayer: 'hiring-engine',
        });

        return result;
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  /**
   * Update candidate ranking for the enterprise+role.
   * Skills: candidate-ranking-engine
   */
  async updateRanking(
    session: InterviewSession,
    decision: HiringDecisionResult
  ): Promise<LayerResult<{ rank: number; totalCandidates: number }>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'candidate-ranking-engine',
      {
        enterpriseId: session.enterpriseId,
        roleId: session.roleId,
        score: decision.aggregatedScore,
      },
      async () => {
        const rankingRef = db
          .collection('enterprises')
          .doc(session.enterpriseId)
          .collection('roles')
          .doc(session.roleId)
          .collection('candidateRankings')
          .doc(session.candidateId);

        await rankingRef.set({
          candidateId: session.candidateId,
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          roleId: session.roleId,
          score: decision.aggregatedScore,
          recommendation: decision.recommendation,
          updatedAt: FieldValue.serverTimestamp(),
        });

        // Count total ranked candidates for this role
        const all = await db
          .collection('enterprises')
          .doc(session.enterpriseId)
          .collection('roles')
          .doc(session.roleId)
          .collection('candidateRankings')
          .orderBy('score', 'desc')
          .get();

        const rank = all.docs.findIndex((d) => d.id === session.candidateId) + 1;

        await auditLog({
          action: 'candidate.ranked',
          entityId: session.candidateId,
          enterpriseId: session.enterpriseId,
          actorId: 'system/hiring-engine',
          newState: { rank, totalCandidates: all.size, score: decision.aggregatedScore },
        });

        return { rank, totalCandidates: all.size };
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  // ── Private helpers ───────────────────────────────────────────

  private scoreTier(
    score: number,
    redFlagCount: number
  ): HiringRecommendation {
    if (redFlagCount > 2 || score < 40) return 'no_hire';
    if (score >= 82) return 'strong_hire';
    if (score >= 68) return 'hire';
    if (score >= 52) return 'maybe';
    return 'no_hire';
  }

  private scoreSkillFit(
    evaluation: CandidateEvaluation,
    requiredCompetencies: string[]
  ): number {
    if (requiredCompetencies.length === 0) return 70;
    const covered = evaluation.skillSignals.filter((s) =>
      requiredCompetencies.some((c) =>
        s.skill.toLowerCase().includes(c.toLowerCase())
      )
    ).length;
    return Math.round((covered / requiredCompetencies.length) * 100);
  }

  private generateNextSteps(
    tier: HiringRecommendation,
    bundle: HiringSignalBundle
  ): string[] {
    const steps: string[] = [];
    if (tier === 'strong_hire') {
      steps.push('Advance to final round immediately');
      steps.push('Prepare offer range for this candidate');
    } else if (tier === 'hire') {
      steps.push('Advance to next interview stage');
      if (bundle.signalConflicts.length > 0) {
        steps.push('Human interviewer should probe on flagged conflict areas');
      }
    } else if (tier === 'maybe') {
      steps.push('Consider additional assessment or second interview');
      steps.push('Compare against other shortlisted candidates before deciding');
    } else {
      steps.push('Send candidate decline notification');
      steps.push('Archive evaluation for future role matching');
    }
    if (bundle.requiresHumanReview) {
      steps.push('⚠ Human review required before proceeding — see evaluation flags');
    }
    return steps;
  }
}

// ─── Hiring Decision Result ───────────────────────────────────

export interface HiringDecisionResult {
  sessionId: string;
  enterpriseId: string;
  candidateId: string;
  recommendation: HiringRecommendation;
  aggregatedScore: number;
  confidenceInterval: [number, number];
  reasoning: string;
  requiresHumanReview: boolean;
  nextSteps: string[];
  decisionVersion: string;
  decidedAt: FieldValue;
}
