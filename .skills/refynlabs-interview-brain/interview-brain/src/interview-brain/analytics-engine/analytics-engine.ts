// ============================================================
// RefynLabs Interview Brain — Layer 9: Analytics Engine
// Skills: interview-analytics, talent-benchmarking,
//         recruiter-insights-engine, fairness-audit-engine,
//         interview-data-quality-monitor
//
// Collects session analytics, updates benchmarks, runs fairness
// audits, and writes to BigQuery for cohort-level intelligence.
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
  auditLog,
  callVertexAI,
  parseAIJson,
} from '../lib/utils';
import type { HiringDecisionResult } from '../hiring-engine/hiring-engine';
import type { InterviewReport } from '../reporting-engine/reporting-engine';

// ─── Analytics Record ─────────────────────────────────────────

export interface SessionAnalyticsRecord {
  sessionId: string;
  enterpriseId: string;
  candidateId: string;
  roleId: string;

  // Timing
  durationMs: number;
  timeToFirstQuestionMs: number;
  avgAnswerDurationMs: number;

  // Engagement
  completionRate: number;        // 0–1 (1 = completed all required questions)
  dropoutStage: string | null;
  recoveryEvents: number;

  // Scores
  overallScore: number;
  competencyScores: Record<string, number>;
  communicationScore: number;

  // Recommendation
  recommendation: string;

  // Quality
  transcriptCompleteness: number;  // 0–1
  dataQualityFlags: string[];

  createdAt: FieldValue;
}

// ─── Benchmark Data ───────────────────────────────────────────

export interface RoleBenchmark {
  roleId: string;
  enterpriseId: string;
  avgScore: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  sampleSize: number;
  lastUpdated: FieldValue;
}

// ─── Analytics Engine ────────────────────────────────────────

export class AnalyticsEngine {
  /**
   * Collect and persist session analytics.
   * Skills: interview-analytics
   */
  async collectSessionAnalytics(
    session: InterviewSession,
    evaluation: CandidateEvaluation,
    decision: HiringDecisionResult
  ): Promise<LayerResult<SessionAnalyticsRecord>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result: record, activation } = await activateSkill(
      'interview-analytics',
      { sessionId: session.sessionId, enterpriseId: session.enterpriseId },
      async () => {
        const candidateEntries = session.transcript.filter((e) => e.speaker === 'candidate');
        const allEntries = session.transcript;

        const avgAnswerDurationMs =
          candidateEntries.length > 0
            ? candidateEntries.reduce((sum, e) => sum + e.durationMs, 0) /
              candidateEntries.length
            : 0;

        const requiredCompetencies = session.config.scoringRubric.dimensions.filter(
          (d) => d.required
        );
        const coveredCompetencies = Object.keys(evaluation.competencyScores);
        const completionRate =
          requiredCompetencies.length > 0
            ? coveredCompetencies.filter((id) =>
                requiredCompetencies.some((d) => d.id === id)
              ).length / requiredCompetencies.length
            : 1;

        const transcriptCompleteness = Math.min(
          1,
          allEntries.length / Math.max(1, (session.config.durationMinutes * 60) / 30)
        );

        const record: SessionAnalyticsRecord = {
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          candidateId: session.candidateId,
          roleId: session.roleId,
          durationMs: candidateEntries.reduce((sum, e) => sum + e.durationMs, 0),
          timeToFirstQuestionMs: allEntries.length > 0 ? allEntries[0]!.timestamp : 0,
          avgAnswerDurationMs,
          completionRate,
          dropoutStage: completionRate < 1 ? 'main_interview' : null,
          recoveryEvents: 0,
          overallScore: evaluation.overallScore,
          competencyScores: Object.fromEntries(
            Object.entries(evaluation.competencyScores).map(([k, v]) => [k, v.score])
          ),
          communicationScore: evaluation.communicationScore,
          recommendation: decision.recommendation,
          transcriptCompleteness,
          dataQualityFlags:
            transcriptCompleteness < 0.7 ? ['incomplete_transcript'] : [],
          createdAt: FieldValue.serverTimestamp(),
        };

        // Write to Firestore analytics collection
        await db
          .collection('analytics')
          .doc(session.enterpriseId)
          .collection('sessions')
          .doc(session.sessionId)
          .set(record);

        // Write to BigQuery via REST (non-blocking)
        this.writeToBigQuery(record).catch((err) =>
          console.error('[AnalyticsEngine] BigQuery write failed:', err)
        );

        return record;
      }
    );

    activations.push(activation);
    return buildLayerResult(record, activations, start);
  }

  /**
   * Update role benchmark after new evaluation.
   * Skills: talent-benchmarking
   */
  async updateBenchmark(
    enterpriseId: string,
    roleId: string,
    newScore: number
  ): Promise<LayerResult<RoleBenchmark>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'talent-benchmarking',
      { enterpriseId, roleId, newScore },
      async () => {
        const benchmarkRef = db
          .collection('enterprises')
          .doc(enterpriseId)
          .collection('benchmarks')
          .doc(roleId);

        const snap = await benchmarkRef.get();
        const existing = snap.exists ? (snap.data() as RoleBenchmark) : null;

        // Fetch last 100 scores for this role to compute percentiles
        const recentAnalytics = await db
          .collection('analytics')
          .doc(enterpriseId)
          .collection('sessions')
          .where('roleId', '==', roleId)
          .orderBy('createdAt', 'desc')
          .limit(100)
          .get();

        const scores = recentAnalytics.docs
          .map((d) => (d.data() as SessionAnalyticsRecord).overallScore)
          .sort((a, b) => a - b);

        if (scores.length < 5) {
          // Not enough data for meaningful benchmark
          return existing ?? null;
        }

        const percentile = (p: number) =>
          scores[Math.floor((p / 100) * scores.length)] ?? 0;

        const benchmark: RoleBenchmark = {
          roleId,
          enterpriseId,
          avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
          p25: percentile(25),
          p50: percentile(50),
          p75: percentile(75),
          p90: percentile(90),
          sampleSize: scores.length,
          lastUpdated: FieldValue.serverTimestamp(),
        };

        await benchmarkRef.set(benchmark);
        return benchmark;
      }
    );

    activations.push(activation);
    return buildLayerResult(result ?? null, activations, start);
  }

  /**
   * Run data quality check on completed session.
   * Skills: interview-data-quality-monitor
   */
  async runDataQualityCheck(
    session: InterviewSession
  ): Promise<LayerResult<{ passed: boolean; flags: string[] }>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'interview-data-quality-monitor',
      { sessionId: session.sessionId, transcriptLength: session.transcript.length },
      async () => {
        const flags: string[] = [];

        const candidateEntries = session.transcript.filter((e) => e.speaker === 'candidate');
        const totalEntries = session.transcript.length;

        // Check transcript completeness
        const minExpected = session.config.durationMinutes * 2;
        const completeness = Math.min(1, totalEntries / Math.max(1, minExpected));
        if (completeness < 0.7) {
          flags.push(`transcript_incomplete:${Math.round(completeness * 100)}pct`);
        }

        // Check for scoring anomalies
        const hasZeroScores = candidateEntries.some((e) => e.qualityScore === 0);
        const hasMaxScores = candidateEntries.every((e) => e.qualityScore === 100);
        if (hasZeroScores) flags.push('anomaly:zero_score_detected');
        if (hasMaxScores) flags.push('anomaly:all_max_scores');

        // Check minimum answer count
        if (candidateEntries.length < 3) {
          flags.push('insufficient_answers:less_than_3');
        }

        const passed = flags.length === 0;

        if (!passed) {
          await auditLog({
            action: 'data_quality.check_failed',
            entityId: session.sessionId,
            enterpriseId: session.enterpriseId,
            actorId: 'system/analytics-engine',
            newState: { flags, completeness },
          });
        }

        return { passed, flags };
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  /**
   * Generate recruiter insights for enterprise dashboard.
   * Skills: recruiter-insights-engine
   */
  async generateRecruiterInsights(
    enterpriseId: string,
    roleId: string
  ): Promise<LayerResult<RecruiterInsights>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'recruiter-insights-engine',
      { enterpriseId, roleId },
      async () => {
        // Aggregate last 30 days of analytics for this role
        const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

        const analytics = await db
          .collection('analytics')
          .doc(enterpriseId)
          .collection('sessions')
          .where('roleId', '==', roleId)
          .where('createdAt', '>=', cutoff)
          .get();

        const records = analytics.docs.map((d) => d.data() as SessionAnalyticsRecord);

        if (records.length === 0) {
          return {
            totalInterviews: 0,
            completionRate: 0,
            avgScore: 0,
            strongHireRate: 0,
            hireRate: 0,
            maybeRate: 0,
            noHireRate: 0,
            avgDurationMinutes: 0,
            topSkillsDetected: [],
            pipelineHealthStatus: 'insufficient_data',
          } as RecruiterInsights;
        }

        const counts = {
          strong_hire: records.filter((r) => r.recommendation === 'strong_hire').length,
          hire: records.filter((r) => r.recommendation === 'hire').length,
          maybe: records.filter((r) => r.recommendation === 'maybe').length,
          no_hire: records.filter((r) => r.recommendation === 'no_hire').length,
        };

        const totalCompleted = records.filter((r) => r.completionRate >= 1).length;
        const avgScore = Math.round(
          records.reduce((sum, r) => sum + r.overallScore, 0) / records.length
        );

        const pipelineHealth =
          counts.strong_hire / records.length >= 0.15
            ? 'healthy'
            : counts.strong_hire === 0 && records.length >= 10
            ? 'no_strong_hires_alert'
            : 'monitoring';

        return {
          totalInterviews: records.length,
          completionRate: totalCompleted / records.length,
          avgScore,
          strongHireRate: counts.strong_hire / records.length,
          hireRate: counts.hire / records.length,
          maybeRate: counts.maybe / records.length,
          noHireRate: counts.no_hire / records.length,
          avgDurationMinutes: Math.round(
            records.reduce((sum, r) => sum + r.durationMs, 0) / records.length / 60000
          ),
          topSkillsDetected: [],
          pipelineHealthStatus: pipelineHealth,
        } as RecruiterInsights;
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  // ── Private: BigQuery Writer ──────────────────────────────────

  private async writeToBigQuery(record: SessionAnalyticsRecord): Promise<void> {
    const { BigQuery } = await import('@google-cloud/bigquery');
    const bq = new BigQuery();
    const dataset = bq.dataset('refynlabs_analytics');
    const table = dataset.table('interview_sessions');

    await table.insert([{
      ...record,
      createdAt: new Date().toISOString(),
    }]);
  }
}

// ─── Recruiter Insights ───────────────────────────────────────

export interface RecruiterInsights {
  totalInterviews: number;
  completionRate: number;
  avgScore: number;
  strongHireRate: number;
  hireRate: number;
  maybeRate: number;
  noHireRate: number;
  avgDurationMinutes: number;
  topSkillsDetected: string[];
  pipelineHealthStatus: 'healthy' | 'monitoring' | 'no_strong_hires_alert' | 'insufficient_data';
}
