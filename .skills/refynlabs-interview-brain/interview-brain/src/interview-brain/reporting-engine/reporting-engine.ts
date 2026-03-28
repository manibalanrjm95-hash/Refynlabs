// ============================================================
// RefynLabs Interview Brain — Layer 8: Report Generator
// Skills: interview-report-generator, recruiter-decision-support
//
// Generates structured, enterprise-grade interview reports
// with SWOT analysis, scoring breakdowns, and hiring insights.
// ============================================================

import { FieldValue } from 'firebase-admin/firestore';
import type {
  InterviewSession,
  CandidateEvaluation,
  LayerResult,
  SkillActivation,
} from '../types';
import {
  db,
  activateSkill,
  buildLayerResult,
  publishBrainEvent,
  callVertexAI,
  parseAIJson,
} from '../lib/utils';
import type { HiringDecisionResult } from '../hiring-engine/hiring-engine';

// ─── Report Types ─────────────────────────────────────────────

export interface InterviewReport {
  reportId: string;
  sessionId: string;
  enterpriseId: string;
  candidateId: string;
  roleTitle: string;
  generatedAt: FieldValue;

  // Headline summary
  headline: ReportHeadline;

  // Competency breakdown
  competencyBreakdown: CompetencyBreakdownItem[];

  // SWOT
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };

  // Key moments from interview
  keyMoments: KeyMoment[];

  // Hiring recommendation block
  recommendation: RecommendationBlock;

  // Suggested follow-up questions for human interviewers
  suggestedFollowUps: string[];

  // Transcript reference (URL, not embedded)
  transcriptUrl: string;

  reportVersion: string;
}

export interface ReportHeadline {
  overallScore: number;
  scoreLabel: string;           // "Strong Hire" | "Hire" | "Maybe" | "No Hire"
  scorePercentile: string;      // "Top 12% of candidates for this role"
  oneLineSummary: string;       // Human-readable one-liner
  confidenceInterval: [number, number];
}

export interface CompetencyBreakdownItem {
  dimensionId: string;
  dimensionName: string;
  score: number;
  weight: number;
  evidence: string[];
  benchmark: number | null;     // Enterprise benchmark for this dimension
  aboveBenchmark: boolean;
}

export interface KeyMoment {
  type: 'highlight' | 'concern' | 'neutral';
  questionRef: string;
  summary: string;
  score: number;
  timestamp: number;
}

export interface RecommendationBlock {
  tier: string;
  aiReasoning: string;
  confidenceScore: number;
  requiresHumanReview: boolean;
  humanReviewReason?: string;
  nextSteps: string[];
}

// ─── Report Generator ────────────────────────────────────────

export class ReportGenerator {
  /**
   * Generate the full interview report.
   * Skills: interview-report-generator, recruiter-decision-support
   */
  async generate(
    session: InterviewSession,
    evaluation: CandidateEvaluation,
    decision: HiringDecisionResult
  ): Promise<LayerResult<InterviewReport>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result: report, activation } = await activateSkill(
      'interview-report-generator',
      { sessionId: session.sessionId, reportType: 'standard' },
      async () => {
        const reportId = `rpt_${session.sessionId}_${Date.now()}`;

        // Build all report sections in parallel
        const [headline, competencyBreakdown, keyMoments, suggestedFollowUps] =
          await Promise.all([
            this.buildHeadline(evaluation, decision, session),
            this.buildCompetencyBreakdown(session, evaluation),
            this.extractKeyMoments(session, evaluation),
            this.generateSuggestedFollowUps(session, evaluation),
          ]);

        const report: InterviewReport = {
          reportId,
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          candidateId: session.candidateId,
          roleTitle: session.config.roleTitle,
          generatedAt: FieldValue.serverTimestamp(),
          headline,
          competencyBreakdown,
          swot: evaluation.swot,
          keyMoments,
          recommendation: {
            tier: decision.recommendation,
            aiReasoning: decision.reasoning,
            confidenceScore: evaluation.recommendationConfidence,
            requiresHumanReview: decision.requiresHumanReview,
            humanReviewReason: decision.requiresHumanReview
              ? 'Signal conflicts detected — human review recommended'
              : undefined,
            nextSteps: decision.nextSteps,
          },
          suggestedFollowUps,
          transcriptUrl: `gs://${process.env['STORAGE_BUCKET']}/transcripts/${session.sessionId}.json`,
          reportVersion: '2.0.0',
        };

        // Write report to Firestore
        await db
          .collection('enterprises')
          .doc(session.enterpriseId)
          .collection('reports')
          .doc(reportId)
          .set(report);

        // Link report from session document
        await db
          .collection('candidates')
          .doc(session.candidateId)
          .collection('sessions')
          .doc(session.sessionId)
          .update({ reportId, reportGeneratedAt: FieldValue.serverTimestamp() });

        await publishBrainEvent({
          eventType: 'report.generated',
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          candidateId: session.candidateId,
          payload: { reportId, recommendation: decision.recommendation },
          timestamp: Date.now(),
          sourceLayer: 'reporting-engine',
        });

        return report;
      }
    );

    activations.push(activation);
    return buildLayerResult(report, activations, start);
  }

  // ── Private: Report Section Builders ─────────────────────────

  private async buildHeadline(
    evaluation: CandidateEvaluation,
    decision: HiringDecisionResult,
    session: InterviewSession
  ): Promise<ReportHeadline> {
    const labelMap: Record<string, string> = {
      strong_hire: 'Strong Hire',
      hire: 'Hire',
      maybe: 'Maybe',
      no_hire: 'No Hire',
    };

    // Generate one-line summary via AI
    const summary = await callVertexAI(
      'Write a single, objective sentence summarizing a candidate interview outcome. No mention of protected characteristics.',
      [
        {
          role: 'user',
          parts: [
            {
              text: `Role: ${session.config.roleTitle}
Score: ${decision.aggregatedScore}/100
Recommendation: ${decision.recommendation}
Top strength: ${evaluation.swot.strengths[0] ?? 'N/A'}
Top weakness: ${evaluation.swot.weaknesses[0] ?? 'N/A'}

Write ONE sentence.`,
            },
          ],
        },
      ],
      { temperature: 0.4, maxOutputTokens: 60 }
    );

    return {
      overallScore: decision.aggregatedScore,
      scoreLabel: labelMap[decision.recommendation] ?? 'Maybe',
      scorePercentile: this.estimatePercentile(decision.aggregatedScore),
      oneLineSummary: summary.trim(),
      confidenceInterval: decision.confidenceInterval,
    };
  }

  private async buildCompetencyBreakdown(
    session: InterviewSession,
    evaluation: CandidateEvaluation
  ): Promise<CompetencyBreakdownItem[]> {
    return session.config.scoringRubric.dimensions.map((dimension) => {
      const score = evaluation.competencyScores[dimension.id];
      return {
        dimensionId: dimension.id,
        dimensionName: dimension.name,
        score: score?.score ?? 0,
        weight: dimension.weight,
        evidence: score?.evidence ?? [],
        benchmark: null,       // Populated by talent-benchmarking in analytics layer
        aboveBenchmark: false, // Updated after benchmarking runs
      };
    });
  }

  private async extractKeyMoments(
    session: InterviewSession,
    evaluation: CandidateEvaluation
  ): Promise<KeyMoment[]> {
    const moments: KeyMoment[] = [];

    // Top 3 best answers (highlights)
    const candidateAnswers = session.transcript
      .filter((e) => e.speaker === 'candidate' && e.qualityScore !== undefined)
      .sort((a, b) => (b.qualityScore ?? 0) - (a.qualityScore ?? 0));

    for (const answer of candidateAnswers.slice(0, 2)) {
      moments.push({
        type: 'highlight',
        questionRef: answer.questionRef ?? 'unknown',
        summary: answer.text.slice(0, 120) + (answer.text.length > 120 ? '…' : ''),
        score: answer.qualityScore ?? 0,
        timestamp: answer.timestamp,
      });
    }

    // Red flags as concerns
    for (const flag of evaluation.redFlags.slice(0, 2)) {
      moments.push({
        type: 'concern',
        questionRef: 'multiple',
        summary: flag.evidence,
        score: 0,
        timestamp: Date.now(),
      });
    }

    return moments.sort((a, b) => b.score - a.score);
  }

  private async generateSuggestedFollowUps(
    session: InterviewSession,
    evaluation: CandidateEvaluation
  ): Promise<string[]> {
    const weakAreas = evaluation.swot.weaknesses.slice(0, 2).join(', ');
    if (!weakAreas) return [];

    const response = await callVertexAI(
      'Generate specific follow-up interview questions for a human interviewer. Questions should probe areas where AI evaluation was insufficient or flagged concerns.',
      [
        {
          role: 'user',
          parts: [
            {
              text: `Role: ${session.config.roleTitle}
Weak areas from AI interview: ${weakAreas}
Red flags: ${evaluation.redFlags.map(f => f.category).join(', ') || 'None'}

Generate 3 specific follow-up questions for the next human interview round. Return as JSON array of strings.`,
            },
          ],
        },
      ],
      { temperature: 0.4, maxOutputTokens: 400 }
    );

    return parseAIJson<string[]>(response);
  }

  private estimatePercentile(score: number): string {
    if (score >= 85) return 'Top 10% of candidates for this role';
    if (score >= 75) return 'Top 25% of candidates for this role';
    if (score >= 65) return 'Top 40% of candidates for this role';
    if (score >= 55) return 'Top 55% of candidates for this role';
    return 'Below median for this role';
  }
}
