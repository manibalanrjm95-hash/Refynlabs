// ============================================================
// RefynLabs Interview Brain — Master Orchestrator
// Skills: refynlabs-ai-orchestrator, skill-orchestration-optimizer
//
// The single entry point for the entire Interview Brain.
// Coordinates all 9 layers in the correct sequence,
// manages the runtime pipeline, and exposes the public API
// that Next.js Cloud Run services call.
// ============================================================

import type {
  InterviewSession,
  EnterpriseInterviewConfig,
  TranscriptEntry,
  CandidateEvaluation,
  LayerResult,
  SkillActivation,
} from '../types';
import {
  activateSkill,
  buildLayerResult,
  publishBrainEvent,
  auditLog,
} from '../lib/utils';
import { createVoiceProvider } from '../lib/voice-provider';

// Layer imports
import { sessionManager } from '../session-manager/session-manager';
import { InterviewEngine } from '../interview-engine/interview-engine';
import { ConversationLayer } from '../conversation-layer/conversation-layer';
import { CognitiveAnalysisLayer } from '../cognitive-analysis/cognitive-analysis';
import { CandidateIntelligenceLayer } from '../candidate-intelligence/candidate-intelligence';
import { EvaluationEngine } from '../evaluation-engine/evaluation-engine';
import { HiringDecisionEngine } from '../hiring-engine/hiring-engine';
import { ReportGenerator } from '../reporting-engine/reporting-engine';
import { AnalyticsEngine } from '../analytics-engine/analytics-engine';
import type { CognitiveAnalysisResult } from '../cognitive-analysis/cognitive-analysis';

// ─── Orchestrator ─────────────────────────────────────────────

export class InterviewBrainOrchestrator {
  private interviewEngine: InterviewEngine;
  private conversationLayer: ConversationLayer;
  private cognitiveAnalysis: CognitiveAnalysisLayer;
  private candidateIntelligence: CandidateIntelligenceLayer;
  private evaluationEngine: EvaluationEngine;
  private hiringEngine: HiringDecisionEngine;
  private reportGenerator: ReportGenerator;
  private analyticsEngine: AnalyticsEngine;

  // Runtime state per session
  private cognitiveResultsCache = new Map<string, CognitiveAnalysisResult[]>();

  constructor() {
    const voiceProvider = createVoiceProvider();
    this.interviewEngine = new InterviewEngine(voiceProvider);
    this.conversationLayer = new ConversationLayer();
    this.cognitiveAnalysis = new CognitiveAnalysisLayer();
    this.candidateIntelligence = new CandidateIntelligenceLayer();
    this.evaluationEngine = new EvaluationEngine();
    this.hiringEngine = new HiringDecisionEngine();
    this.reportGenerator = new ReportGenerator();
    this.analyticsEngine = new AnalyticsEngine();
  }

  // ═══════════════════════════════════════════════════════════
  // PHASE 1: SESSION INITIALIZATION
  // ═══════════════════════════════════════════════════════════

  /**
   * Initialize a new interview session.
   * Called when candidate clicks interview link.
   */
  async initializeSession(
    candidateId: string,
    enterpriseId: string,
    config: EnterpriseInterviewConfig
  ): Promise<{ sessionId: string; consentRequired: boolean }> {
    console.info(`[Brain] Initializing session: candidate=${candidateId}, role=${config.roleId}`);

    const result = await sessionManager.initializeSession(candidateId, enterpriseId, config);

    if (!result.success || !result.data) {
      throw new Error(`Session initialization failed: ${result.error}`);
    }

    // Pre-warm conversation context
    this.conversationLayer.initializeContext(result.data.sessionId);

    return {
      sessionId: result.data.sessionId,
      consentRequired: true,
    };
  }

  /**
   * Activate session after candidate confirms consent.
   * MUST be called before starting the interview.
   */
  async activateWithConsent(
    sessionId: string,
    candidateId: string,
    enterpriseId: string,
    consentVersion: string
  ): Promise<void> {
    const result = await sessionManager.activateWithConsent(
      sessionId,
      candidateId,
      enterpriseId,
      consentVersion
    );

    if (!result.success) {
      throw new Error(`Session activation failed: ${result.error}`);
    }
  }

  // ═══════════════════════════════════════════════════════════
  // PHASE 2: LIVE INTERVIEW
  // ═══════════════════════════════════════════════════════════

  /**
   * Start the live AI voice interview.
   * Builds system prompt, initializes voice session, delivers first question.
   */
  async startInterview(
    sessionId: string,
    candidateId: string,
    enterpriseId: string
  ): Promise<{ firstQuestion: string }> {
    const session = await sessionManager.getSession(sessionId, candidateId, enterpriseId);
    if (!session) throw new Error(`Session not found: ${sessionId}`);
    if (session.status !== 'active') throw new Error(`Session not active: ${session.status}`);

    // Build AI interviewer system prompt
    const promptResult = await this.interviewEngine.buildSystemPrompt(session.config);
    if (!promptResult.success || !promptResult.data) {
      throw new Error('Failed to build system prompt');
    }

    // Start voice session
    const voiceResult = await this.interviewEngine.startLiveSession(
      session,
      promptResult.data
    );
    if (!voiceResult.success) {
      throw new Error(`Failed to start voice session: ${voiceResult.error}`);
    }

    // Initialize cognitive results cache
    this.cognitiveResultsCache.set(sessionId, []);

    // Select and return opening question
    const questionResult = await this.interviewEngine.selectNextQuestion(
      session,
      null,       // No prior answer quality at start
      80          // Assume good engagement at start
    );

    const firstQuestion =
      questionResult.data?.question?.question ??
      `Welcome! Could you start by telling me a bit about your background and what drew you to the ${session.config.roleTitle} role?`;

    await auditLog({
      action: 'interview.started',
      entityId: sessionId,
      enterpriseId,
      actorId: 'system/orchestrator',
    });

    return { firstQuestion };
  }

  /**
   * Process a candidate's answer in real-time.
   * Called for every transcribed candidate utterance.
   * Returns the next interviewer response (question or follow-up).
   */
  async processAnswer(
    sessionId: string,
    candidateId: string,
    enterpriseId: string,
    entry: TranscriptEntry
  ): Promise<{ nextResponse: string; responseType: string }> {
    const session = await sessionManager.getSession(sessionId, candidateId, enterpriseId);
    if (!session) throw new Error(`Session not found: ${sessionId}`);

    await publishBrainEvent({
      eventType: 'answer.received',
      sessionId,
      enterpriseId,
      candidateId,
      payload: { questionRef: entry.questionRef, textLength: entry.text.length },
      timestamp: Date.now(),
      sourceLayer: 'orchestrator',
    });

    // ── PARALLEL: Run cognitive analysis + update context simultaneously ──
    const [cognitiveResult, contextResult] = await Promise.all([
      this.cognitiveAnalysis.analyzeAnswer(
        sessionId,
        entry,
        entry.questionRef ?? 'general',
        'general'
      ),
      this.conversationLayer.updateContext(sessionId, entry, entry.questionRef ?? 'unknown'),
    ]);

    // ── Cache cognitive result ─────────────────────────────────
    if (cognitiveResult.success && cognitiveResult.data) {
      const cache = this.cognitiveResultsCache.get(sessionId) ?? [];
      cache.push(cognitiveResult.data);
      this.cognitiveResultsCache.set(sessionId, cache);

      // Persist quality score back to transcript entry
      entry.qualityScore = cognitiveResult.data.answerQuality.composite;
      await sessionManager.appendTranscript(sessionId, candidateId, {
        ...entry,
        qualityScore: cognitiveResult.data.answerQuality.composite,
      });

      // Append sentiment point to session
      // (session object is refreshed in next getSession call)
    }

    await publishBrainEvent({
      eventType: 'answer.evaluated',
      sessionId,
      enterpriseId,
      candidateId,
      payload: { score: cognitiveResult.data?.answerQuality.composite ?? null },
      timestamp: Date.now(),
      sourceLayer: 'orchestrator',
    });

    // ── Determine next response ─────────────────────────────────
    const answerQuality = cognitiveResult.data?.answerQuality ?? null;
    const stressLevel = cognitiveResult.data?.emotionalIntelligence.stress ?? 30;

    // Check if follow-up or probe is warranted
    if (answerQuality && answerQuality.composite < 60 && stressLevel < 65) {
      const followUpResult = await this.conversationLayer.generateFollowUp(
        sessionId,
        entry.text,
        answerQuality,
        entry.questionRef ?? 'general',
        stressLevel
      );

      if (followUpResult.data) {
        return { nextResponse: followUpResult.data, responseType: 'followup' };
      }
    }

    // Recovery check — detect breakdown signals
    const silenceDuration = entry.durationMs < 3000 && entry.text.trim().length < 10;
    if (silenceDuration) {
      const recoveryResult = await this.conversationLayer.handleBreakdown(
        'silence',
        entry.questionRef ?? 'unknown',
        { silenceDurationSeconds: entry.durationMs / 1000 }
      );
      if (recoveryResult.data) {
        return { nextResponse: recoveryResult.data.recoveryScript, responseType: 'recovery' };
      }
    }

    // Move to next question
    const freshSession = await sessionManager.getSession(sessionId, candidateId, enterpriseId);
    if (!freshSession) throw new Error('Session lost mid-interview');

    const nextQuestionResult = await this.interviewEngine.selectNextQuestion(
      freshSession,
      answerQuality,
      100 - stressLevel
    );

    if (nextQuestionResult.data?.type === 'close') {
      return {
        nextResponse:
          "We're coming to the end of our time together. Before we wrap up — do you have any questions for me, or anything you'd like to add?",
        responseType: 'close',
      };
    }

    const nextQuestion =
      nextQuestionResult.data?.question?.question ??
      nextQuestionResult.data?.followUp ??
      'Thank you for that. Can you tell me more about a recent challenge you faced in your work?';

    return { nextResponse: nextQuestion, responseType: nextQuestionResult.data?.type ?? 'next' };
  }

  // ═══════════════════════════════════════════════════════════
  // PHASE 3: POST-INTERVIEW PIPELINE
  // Optimized for parallel execution where dependencies allow
  // ═══════════════════════════════════════════════════════════

  /**
   * Complete the interview and run the full evaluation pipeline.
   * Called when session transitions to 'completed'.
   *
   * Pipeline (with parallelization):
   *   End voice session
   *     ↓
   *   [PARALLEL] Skill signal extraction + Data quality check
   *     ↓
   *   Update knowledge graph
   *     ↓
   *   Integrity assessment
   *     ↓
   *   Evaluation engine (bias-mitigated)
   *     ↓
   *   [PARALLEL] Hiring decision + Analytics collection
   *     ↓
   *   [PARALLEL] Report generation + Benchmark update
   *     ↓
   *   Transition session → completed
   */
  async completeInterview(
    sessionId: string,
    candidateId: string,
    enterpriseId: string
  ): Promise<{ reportId: string; recommendation: string; score: number }> {
    const start = Date.now();
    console.info(`[Brain] Running post-interview pipeline: ${sessionId}`);

    // ── Get final session state ────────────────────────────────
    let session = await sessionManager.getSession(sessionId, candidateId, enterpriseId);
    if (!session) throw new Error(`Session not found: ${sessionId}`);

    const cognitiveResults = this.cognitiveResultsCache.get(sessionId) ?? [];
    const context = this.conversationLayer.getContext(sessionId);

    // ── End voice session ──────────────────────────────────────
    await this.interviewEngine.endLiveSession(sessionId, candidateId, enterpriseId);

    // ── PARALLEL GROUP 1: Signal extraction + Data quality ─────
    console.info('[Brain] Parallel group 1: skill signals + data quality');
    const [skillSignalsResult, dataQualityResult] = await Promise.all([
      this.candidateIntelligence.extractSkillSignals(session),
      this.analyticsEngine.runDataQualityCheck(session),
    ]);

    const skillSignals = skillSignalsResult.data ?? [];

    // ── Update knowledge graph ────────────────────────────────
    if (context) {
      await this.candidateIntelligence.updateKnowledgeGraph(session, skillSignals, context);
    }

    // ── Integrity assessment ──────────────────────────────────
    const integrityResult = await this.candidateIntelligence.assessIntegrity(
      session,
      context?.consistencyFlags ?? []
    );

    // ── Evaluation engine (sequential — requires all prior data) ─
    console.info('[Brain] Running evaluation engine');
    const evaluationResult = await this.evaluationEngine.evaluate(
      session,
      cognitiveResults,
      skillSignals
    );

    if (!evaluationResult.success || !evaluationResult.data) {
      throw new Error(`Evaluation failed: ${evaluationResult.error}`);
    }

    const evaluation = evaluationResult.data;

    // ── Signal aggregation ────────────────────────────────────
    const bundleResult = await this.hiringEngine.aggregateSignals(session, evaluation);
    if (!bundleResult.success || !bundleResult.data) {
      throw new Error(`Signal aggregation failed: ${bundleResult.error}`);
    }

    // ── Hiring recommendation ─────────────────────────────────
    const decisionResult = await this.hiringEngine.generateRecommendation(
      session,
      evaluation,
      bundleResult.data
    );

    if (!decisionResult.success || !decisionResult.data) {
      throw new Error(`Recommendation failed: ${decisionResult.error}`);
    }

    const decision = decisionResult.data;

    // ── Update ranking ─────────────────────────────────────────
    await this.hiringEngine.updateRanking(session, decision);

    // ── Refresh session for report ─────────────────────────────
    session = (await sessionManager.getSession(sessionId, candidateId, enterpriseId)) ?? session;

    // ── PARALLEL GROUP 2: Report + Analytics + Benchmark ──────
    console.info('[Brain] Parallel group 2: report + analytics + benchmark');
    const [reportResult, analyticsResult, benchmarkResult] = await Promise.all([
      this.reportGenerator.generate(session, evaluation, decision),
      this.analyticsEngine.collectSessionAnalytics(session, evaluation, decision),
      this.analyticsEngine.updateBenchmark(enterpriseId, session.roleId, evaluation.overallScore),
    ]);

    if (!reportResult.success || !reportResult.data) {
      throw new Error(`Report generation failed: ${reportResult.error}`);
    }

    // ── Transition session to completed ───────────────────────
    await sessionManager.transitionSession(
      sessionId,
      candidateId,
      enterpriseId,
      'completed',
      'Interview and evaluation pipeline complete'
    );

    // ── Cleanup in-memory state ───────────────────────────────
    this.cognitiveResultsCache.delete(sessionId);
    this.conversationLayer.clearContext(sessionId);

    const totalMs = Date.now() - start;
    console.info(
      `[Brain] Pipeline complete in ${totalMs}ms: score=${evaluation.overallScore}, recommendation=${decision.recommendation}`
    );

    return {
      reportId: reportResult.data.reportId,
      recommendation: decision.recommendation,
      score: evaluation.overallScore,
    };
  }

  /**
   * Abandon or pause an active session.
   */
  async abandonSession(
    sessionId: string,
    candidateId: string,
    enterpriseId: string,
    reason: string
  ): Promise<void> {
    await sessionManager.transitionSession(
      sessionId,
      candidateId,
      enterpriseId,
      'abandoned',
      reason
    );
    this.cognitiveResultsCache.delete(sessionId);
    this.conversationLayer.clearContext(sessionId);
  }
}

// ─── Singleton ────────────────────────────────────────────────

export const interviewBrain = new InterviewBrainOrchestrator();
