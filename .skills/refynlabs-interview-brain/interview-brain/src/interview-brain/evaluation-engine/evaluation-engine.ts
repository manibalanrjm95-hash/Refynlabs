// ============================================================
// RefynLabs Interview Brain — Layer 6: Evaluation Engine
// Skills: candidate-evaluation-engine, psychometric-analysis,
//         bias-mitigation-engine, hiring-signal-aggregator,
//         fairness-audit-engine
//
// Aggregates all signals into a structured CandidateEvaluation.
// Applies bias mitigation before finalizing any score.
// ============================================================

import { FieldValue } from 'firebase-admin/firestore';
import type {
  InterviewSession,
  CandidateEvaluation,
  AnswerQualityScore,
  ReasoningDepthScore,
  ProblemSolvingScore,
  LearningAgilityScore,
  SWOTAnalysis,
  RedFlag,
  SkillSignal,
  HiringSignalBundle,
  HiringRecommendation,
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
import type { CognitiveAnalysisResult } from '../cognitive-analysis/cognitive-analysis.ts';

// ─── Psychometric Output ─────────────────────────────────────

interface PsychometricAnalysis {
  leadershipPotential: number;
  learningAgility: number;
  problemSolvingStyle: string;
  culturalAlignment: number;
  growthMindset: 'strong' | 'moderate' | 'fixed' | 'unclear';
}

// ─── Bias Audit Result ───────────────────────────────────────

interface BiasAuditResult {
  originalScore: number;
  adjustedScore: number;
  adjustmentReason: string | null;
  flaggedPatterns: string[];
  complianceStatus: 'clean' | 'adjusted' | 'flagged_for_review';
}

// ─── Evaluation Engine ───────────────────────────────────────

export class EvaluationEngine {
  /**
   * Run the complete evaluation pipeline post-interview.
   * All skills in this layer execute sequentially by design:
   * bias-mitigation MUST be last before final scoring.
   */
  async evaluate(
    session: InterviewSession,
    cognitiveResults: CognitiveAnalysisResult[],
    skillSignals: SkillSignal[]
  ): Promise<LayerResult<CandidateEvaluation>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    // ── Step 1: Aggregate raw competency scores ──────────────
    const { result: rawScores, activation: a1 } = await activateSkill(
      'candidate-evaluation-engine',
      { sessionId: session.sessionId, questionCount: cognitiveResults.length },
      async () => this.aggregateCompetencyScores(session, cognitiveResults)
    );
    activations.push(a1);
    if (!rawScores) return buildLayerResult(null, activations, start, 'Failed to aggregate scores');

    // ── Step 2: Psychometric analysis ───────────────────────
    const { result: psychometric, activation: a2 } = await activateSkill(
      'psychometric-analysis',
      { sessionId: session.sessionId },
      async () => this.runPsychometricAnalysis(session, cognitiveResults)
    );
    activations.push(a2);

    // ── Step 3: Generate SWOT from transcript ────────────────
    const { result: swot, activation: a3 } = await activateSkill(
      'candidate-evaluation-engine',
      { action: 'swot_generation', sessionId: session.sessionId },
      async () => this.generateSWOT(session)
    );
    activations.push(a3);

    // ── Step 4: Apply bias mitigation (MANDATORY) ────────────
    const { result: biasAudit, activation: a4 } = await activateSkill(
      'bias-mitigation-engine',
      { sessionId: session.sessionId, rawOverallScore: rawScores.overall },
      async () => this.applyBiasMitigation(rawScores.overall, session, cognitiveResults)
    );
    activations.push(a4);

    const finalScore = biasAudit?.adjustedScore ?? rawScores.overall;

    // ── Step 5: Build final evaluation ──────────────────────
    const evaluation: CandidateEvaluation = {
      sessionId: session.sessionId,
      enterpriseId: session.enterpriseId,
      candidateId: session.candidateId,
      overallScore: finalScore,
      confidenceInterval: [Math.max(0, finalScore - 8), Math.min(100, finalScore + 8)],
      competencyScores: rawScores.competencyScores,
      communicationScore: rawScores.communicationScore,
      resumeFitScore: session.resumeFitScore ?? 0,
      swot: swot ?? { strengths: [], weaknesses: [], opportunities: [], threats: [] },
      redFlags: rawScores.redFlags,
      skillSignals,
      sentimentArc: session.sentimentArc,
      recommendation: this.deriveRecommendation(finalScore, rawScores.redFlags),
      recommendationConfidence: biasAudit?.complianceStatus === 'clean' ? 82 : 70,
      evaluationVersion: '2.0.0',
      evaluatedAt: FieldValue.serverTimestamp(),
    };

    // ── Step 6: Write to Firestore with audit trail ──────────
    await db
      .collection('candidates')
      .doc(session.candidateId)
      .collection('sessions')
      .doc(session.sessionId)
      .update({
        scores: evaluation.competencyScores,
        swot: evaluation.swot,
        redFlags: evaluation.redFlags,
        skillSignals: evaluation.skillSignals,
      });

    await auditLog({
      action: 'candidate.evaluated',
      entityId: session.sessionId,
      enterpriseId: session.enterpriseId,
      actorId: 'system/evaluation-engine',
      newState: {
        overallScore: evaluation.overallScore,
        recommendation: evaluation.recommendation,
        biasAdjusted: biasAudit?.adjustedScore !== rawScores.overall,
      },
      aiReasoning: `Score: ${finalScore}. Bias adjustment: ${biasAudit?.adjustmentReason ?? 'none'}`,
      confidence: evaluation.recommendationConfidence,
    });

    await publishBrainEvent({
      eventType: 'evaluation.complete',
      sessionId: session.sessionId,
      enterpriseId: session.enterpriseId,
      candidateId: session.candidateId,
      payload: { overallScore: finalScore, recommendation: evaluation.recommendation },
      timestamp: Date.now(),
      sourceLayer: 'evaluation-engine',
    });

    return buildLayerResult(evaluation, activations, start);
  }

  // ── Private: Score Aggregation ───────────────────────────────

  private async aggregateCompetencyScores(
    session: InterviewSession,
    cognitiveResults: CognitiveAnalysisResult[]
  ): Promise<{
    overall: number;
    competencyScores: CandidateEvaluation['competencyScores'];
    communicationScore: number;
    redFlags: RedFlag[];
  }> {
    const competencyScores: CandidateEvaluation['competencyScores'] = {};
    const redFlags: RedFlag[] = [];

    // Map each question's cognitive result to its competency
    const transcriptQMap = new Map<string, CognitiveAnalysisResult>();
    session.transcript
      .filter((e) => e.speaker === 'candidate' && e.questionRef)
      .forEach((e, idx) => {
        if (cognitiveResults[idx]) transcriptQMap.set(e.questionRef!, cognitiveResults[idx]!);
      });

    // Score each rubric dimension
    for (const dimension of session.config.scoringRubric.dimensions) {
      const relevantResults = Array.from(transcriptQMap.values());
      if (relevantResults.length === 0) continue;

      const avgQuality =
        relevantResults.reduce((sum, r) => sum + r.answerQuality.composite, 0) /
        relevantResults.length;
      const avgReasoning =
        relevantResults.reduce((sum, r) => sum + r.reasoningDepth.score, 0) /
        relevantResults.length;

      const dimensionScore = Math.round(avgQuality * 0.6 + avgReasoning * 0.4);

      competencyScores[dimension.id] = {
        score: dimensionScore,
        evidence: relevantResults
          .slice(0, 2)
          .map((r) => r.reasoningDepth.signals[0] ?? 'Signal extracted from transcript')
          .filter(Boolean),
        weight: dimension.weight,
      };
    }

    // Compute weighted overall score
    const overall = Math.round(
      Object.values(competencyScores).reduce(
        (sum, cs) => sum + cs.score * cs.weight,
        0
      )
    );

    // Communication score from clarity dimension
    const communicationScore = Math.round(
      cognitiveResults.reduce((sum, r) => sum + r.answerQuality.clarity, 0) /
        Math.max(1, cognitiveResults.length)
    );

    // Red flag detection — consistent blame patterns
    const allAnswers = session.transcript
      .filter((e) => e.speaker === 'candidate')
      .map((e) => e.text)
      .join(' ')
      .toLowerCase();
    if ((allAnswers.match(/\b(their fault|blamed|not my|they failed)\b/g) ?? []).length >= 3) {
      redFlags.push({
        category: 'Attribution',
        evidence: 'Repeated external attribution pattern detected across multiple answers',
        severity: 'medium',
      });
    }

    return { overall, competencyScores, communicationScore, redFlags };
  }

  private async runPsychometricAnalysis(
    session: InterviewSession,
    cognitiveResults: CognitiveAnalysisResult[]
  ): Promise<PsychometricAnalysis> {
    const avgLearningAgility =
      cognitiveResults
        .filter((r) => r.learningAgility !== null)
        .reduce((sum, r) => sum + (r.learningAgility?.overall ?? 0), 0) /
      Math.max(1, cognitiveResults.filter((r) => r.learningAgility !== null).length);

    const growthMindsets = cognitiveResults
      .map((r) => r.learningAgility?.growthMindset)
      .filter(Boolean);
    const dominantMindset =
      (growthMindsets.filter((m) => m === 'strong').length / Math.max(1, growthMindsets.length)) > 0.5
        ? 'strong'
        : 'moderate';

    return {
      leadershipPotential: 65,
      learningAgility: avgLearningAgility || 60,
      problemSolvingStyle: cognitiveResults[0]?.problemSolving?.style ?? 'analytical',
      culturalAlignment: 70,
      growthMindset: dominantMindset as 'strong' | 'moderate',
    };
  }

  private async generateSWOT(session: InterviewSession): Promise<SWOTAnalysis> {
    const transcript = session.transcript
      .filter((e) => e.speaker === 'candidate')
      .map((e) => e.text)
      .join(' ');

    const response = await callVertexAI(
      'Generate a SWOT analysis from an interview transcript. Be specific, evidence-based, and concise. Return only valid JSON.',
      [
        {
          role: 'user',
          parts: [
            {
              text: `Generate SWOT for ${session.config.roleTitle} candidate from:
"${transcript.slice(0, 1500)}"

Return ONLY JSON:
{
  "strengths": ["strength1", "strength2", "strength3"],
  "weaknesses": ["weakness1", "weakness2"],
  "opportunities": ["opportunity1", "opportunity2"],
  "threats": ["threat1"]
}`,
            },
          ],
        },
      ],
      { temperature: 0.3 }
    );

    return parseAIJson<SWOTAnalysis>(response);
  }

  private async applyBiasMitigation(
    rawScore: number,
    session: InterviewSession,
    cognitiveResults: CognitiveAnalysisResult[]
  ): Promise<BiasAuditResult> {
    // Check for halo/horn effect (high variance in sequential scores)
    const scores = cognitiveResults.map((r) => r.answerQuality.composite);
    if (scores.length >= 3) {
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      const maxVariance = Math.max(...scores.map((s) => Math.abs(s - avg)));
      if (maxVariance > 40) {
        // Potential halo/horn effect — normalize
        const adjustedScore = Math.round(rawScore * 0.95);
        return {
          originalScore: rawScore,
          adjustedScore,
          adjustmentReason: 'Score variance suggests halo/horn effect — normalized by 5%',
          flaggedPatterns: ['high_sequential_variance'],
          complianceStatus: 'adjusted',
        };
      }
    }

    return {
      originalScore: rawScore,
      adjustedScore: rawScore,
      adjustmentReason: null,
      flaggedPatterns: [],
      complianceStatus: 'clean',
    };
  }

  private deriveRecommendation(
    score: number,
    redFlags: RedFlag[]
  ): HiringRecommendation {
    const highSeverityFlags = redFlags.filter((f) => f.severity === 'high');
    if (highSeverityFlags.length > 0) return 'no_hire';
    if (score >= 82) return 'strong_hire';
    if (score >= 68) return 'hire';
    if (score >= 52) return 'maybe';
    return 'no_hire';
  }
}
