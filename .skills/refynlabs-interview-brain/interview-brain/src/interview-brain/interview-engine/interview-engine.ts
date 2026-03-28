// ============================================================
// RefynLabs Interview Brain — Layer 2: Interview Engine
// Skills: interviewer-engine, behavioral-interview-framework,
//         technical-interview-generator, adaptive-question-strategy,
//         interview-difficulty-calibration, interview-pacing-controller
//
// The conductor layer. Manages the live interview session,
// delivers questions, and coordinates all real-time decisions.
// ============================================================

import type {
  InterviewSession,
  InterviewQuestion,
  EnterpriseInterviewConfig,
  NextQuestionDecision,
  QuestionDifficulty,
  LayerResult,
  SkillActivation,
  AnswerQualityScore,
} from '../types';
import {
  activateSkill,
  buildLayerResult,
  callVertexAI,
  parseAIJson,
  publishBrainEvent,
} from '../lib/utils';
import type { VoiceProvider, Session as VoiceSession } from '../lib/voice-provider';

// ─── Difficulty Calibration State ───────────────────────────

interface DifficultyState {
  current: QuestionDifficulty;
  consecutiveStrong: number;
  consecutiveWeak: number;
  roleBaseline: QuestionDifficulty;
}

// ─── Pacing State ────────────────────────────────────────────

interface PacingState {
  sessionStartMs: number;
  totalBudgetMs: number;
  warmupMs: number;
  closingReserveMs: number;
  questionsDelivered: number;
  competenciesCovered: Set<string>;
  overIndexedQuestionId: string | null;
}

// ─── Interview Engine ────────────────────────────────────────

export class InterviewEngine {
  private voiceProvider: VoiceProvider;
  private activeVoiceSessions = new Map<string, VoiceSession>();
  private difficultyStates = new Map<string, DifficultyState>();
  private pacingStates = new Map<string, PacingState>();
  private questionHistory = new Map<string, string[]>();  // sessionId → questionIds asked

  constructor(voiceProvider: VoiceProvider) {
    this.voiceProvider = voiceProvider;
  }

  /**
   * Build the AI interviewer system prompt from enterprise config.
   * Skills: interviewer-engine
   */
  async buildSystemPrompt(config: EnterpriseInterviewConfig): Promise<LayerResult<string>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'interviewer-engine',
      { personaName: config.personaName, roleTitle: config.roleTitle },
      async () => {
        const prompt = `
You are ${config.personaName}, an AI interviewer for ${config.enterpriseName}.
You are conducting a structured interview for the role: ${config.roleTitle}.

TONE: ${config.tone}
DURATION: ${config.durationMinutes} minutes
LANGUAGE: ${config.language}

INTERVIEW OBJECTIVES:
${config.objectives.map((o) => `- ${o}`).join('\n')}

SCORING DIMENSIONS (internal reference only — never mention to candidate):
${config.scoringRubric.dimensions.map((d) => `- ${d.name}: ${d.description}`).join('\n')}

HARD RULES — NEVER VIOLATE:
- Never ask about: age, marital status, children, pregnancy, religion, nationality, disability
- Never provide scores or feedback during the interview
- Never make hiring commitments or promises
- If candidate expresses distress: say "We can take a short break if you need" and pause
- Maintain professional, warm, conversational tone throughout
- Build on what the candidate has already shared — never repeat a topic already covered
- Each answer should inform your next question — this is a conversation, not a form
        `.trim();

        return prompt;
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  /**
   * Start the live voice interview session.
   * Skills: interviewer-engine, voice-interaction-optimizer
   */
  async startLiveSession(
    session: InterviewSession,
    systemPrompt: string
  ): Promise<LayerResult<VoiceSession>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result: voiceSession, activation } = await activateSkill(
      'voice-interaction-optimizer',
      { sessionId: session.sessionId, language: session.config.language },
      async () => {
        const vs = await this.voiceProvider.startSession({
          systemPrompt,
          languageCode: session.config.language,
          sampleRateHz: 16000,
          enableBargein: true,
          silenceTimeoutMs: 8000,
          voiceName: 'en-US-Neural2-J',
        });

        // Initialize state trackers for this session
        this.difficultyStates.set(session.sessionId, {
          current: 2,
          consecutiveStrong: 0,
          consecutiveWeak: 0,
          roleBaseline: 2,
        });

        this.pacingStates.set(session.sessionId, {
          sessionStartMs: Date.now(),
          totalBudgetMs: session.config.durationMinutes * 60 * 1000,
          warmupMs: 3 * 60 * 1000,
          closingReserveMs: 2 * 60 * 1000,
          questionsDelivered: 0,
          competenciesCovered: new Set(),
          overIndexedQuestionId: null,
        });

        this.questionHistory.set(session.sessionId, []);
        this.activeVoiceSessions.set(session.sessionId, vs);

        return vs;
      }
    );

    activations.push(activation);
    return buildLayerResult(voiceSession, activations, start);
  }

  /**
   * Generate question bank for a role from job description.
   * Skills: behavioral-interview-framework, technical-interview-generator
   */
  async generateQuestionBank(
    roleTitle: string,
    jobDescription: string,
    targetCompetencies: string[],
    includesTechnical: boolean
  ): Promise<LayerResult<InterviewQuestion[]>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result: behavioralQs, activation: bActivation } = await activateSkill(
      'behavioral-interview-framework',
      { roleTitle, targetCompetencies, count: 8 },
      async () => {
        const response = await callVertexAI(
          'You are an expert behavioral interviewer. Generate STAR-methodology questions.',
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Generate 8 behavioral interview questions for: ${roleTitle}
Job description: ${jobDescription.slice(0, 500)}
Target competencies: ${targetCompetencies.join(', ')}

Return ONLY a JSON array:
[{
  "id": "bq_1",
  "question": "Tell me about a time...",
  "competency": "leadership",
  "methodology": "STAR",
  "difficulty": 2,
  "followUps": ["What was your specific contribution?"],
  "scoringGuide": "Look for...",
  "redFlagPatterns": ["blames others exclusively"],
  "required": true,
  "estimatedMinutes": 3
}]`,
                },
              ],
            },
          ]
        );
        return parseAIJson<InterviewQuestion[]>(response);
      }
    );
    activations.push(bActivation);

    let allQuestions = behavioralQs ?? [];

    if (includesTechnical) {
      const { result: technicalQs, activation: tActivation } = await activateSkill(
        'technical-interview-generator',
        { roleTitle, count: 3 },
        async () => {
          const response = await callVertexAI(
            'You are an expert technical interviewer.',
            [
              {
                role: 'user',
                parts: [
                  {
                    text: `Generate 3 technical questions for: ${roleTitle}
Return ONLY a JSON array with same structure as behavioral questions but methodology: "technical"`,
                  },
                ],
              },
            ]
          );
          return parseAIJson<InterviewQuestion[]>(response);
        }
      );
      activations.push(tActivation);
      if (technicalQs) allQuestions = [...allQuestions, ...technicalQs];
    }

    return buildLayerResult(allQuestions, activations, start);
  }

  /**
   * Select the next question using adaptive strategy and difficulty calibration.
   * Skills: adaptive-question-strategy, interview-difficulty-calibration,
   *         interview-pacing-controller
   */
  async selectNextQuestion(
    session: InterviewSession,
    lastAnswerScore: AnswerQualityScore | null,
    engagementLevel: number
  ): Promise<LayerResult<NextQuestionDecision>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    // Update difficulty calibration
    const { result: decision, activation } = await activateSkill(
      'adaptive-question-strategy',
      { sessionId: session.sessionId, lastAnswerScore: lastAnswerScore?.composite ?? null },
      async () => {
        const diffState = this.difficultyStates.get(session.sessionId);
        const pacingState = this.pacingStates.get(session.sessionId);
        const askedIds = this.questionHistory.get(session.sessionId) ?? [];

        if (!diffState || !pacingState) {
          throw new Error(`State not found for session: ${session.sessionId}`);
        }

        // ── Pacing check ────────────────────────────────────
        const elapsed = Date.now() - pacingState.sessionStartMs;
        const mainBudget = pacingState.totalBudgetMs - pacingState.warmupMs - pacingState.closingReserveMs;
        const mainProgress = Math.max(0, elapsed - pacingState.warmupMs) / mainBudget;

        // ── Difficulty calibration ───────────────────────────
        if (lastAnswerScore) {
          this.calibrateDifficulty(session.sessionId, lastAnswerScore.composite);
        }

        // ── Check for over-index ─────────────────────────────
        if (pacingState.overIndexedQuestionId) {
          pacingState.overIndexedQuestionId = null;
          return {
            type: 'next',
            reason: 'Previous question over-indexed on time — moving to next topic',
          } as NextQuestionDecision;
        }

        // ── Follow-up if answer was weak ─────────────────────
        if (lastAnswerScore && lastAnswerScore.composite < 40 && askedIds.length > 0) {
          return {
            type: 'followup',
            followUp: 'Can you give me a more specific example from your experience?',
            reason: 'Answer quality below threshold — probing for specifics',
          } as NextQuestionDecision;
        }

        // ── Check if we need to close ────────────────────────
        if (mainProgress >= 0.90) {
          return { type: 'close', reason: 'Approaching session end — beginning close sequence' };
        }

        // ── Find next unasked required question ──────────────
        const availableQuestions = session.config.questionBank.filter(
          (q) =>
            !askedIds.includes(q.id) &&
            q.difficulty === diffState.current
        );

        // Prioritize required competencies at 75% time mark
        const urgentCompetencies =
          mainProgress >= 0.75
            ? session.config.scoringRubric.dimensions
                .filter((d) => d.required && !pacingState.competenciesCovered.has(d.id))
                .map((d) => d.name)
            : [];

        const nextQuestion =
          urgentCompetencies.length > 0
            ? (availableQuestions.find((q) => urgentCompetencies.includes(q.competency)) ??
               availableQuestions[0])
            : availableQuestions[0];

        if (!nextQuestion) {
          return { type: 'close', reason: 'All available questions exhausted' };
        }

        // Track question as asked
        askedIds.push(nextQuestion.id);
        this.questionHistory.set(session.sessionId, askedIds);
        pacingState.competenciesCovered.add(nextQuestion.competency);
        pacingState.questionsDelivered++;

        return {
          type: 'next',
          question: nextQuestion,
          reason: `Difficulty: ${diffState.current}, Competency: ${nextQuestion.competency}`,
        } as NextQuestionDecision;
      }
    );

    activations.push(activation);

    await publishBrainEvent({
      eventType: 'question.delivered',
      sessionId: session.sessionId,
      enterpriseId: session.enterpriseId,
      candidateId: session.candidateId,
      payload: { decisionType: decision?.type, questionId: decision?.question?.id },
      timestamp: Date.now(),
      sourceLayer: 'interview-engine',
    });

    return buildLayerResult(decision, activations, start);
  }

  /**
   * End the live voice session and retrieve the summary.
   * Skills: interviewer-engine
   */
  async endLiveSession(
    sessionId: string,
    candidateId: string,
    enterpriseId: string
  ): Promise<LayerResult<{ audioUrl: string; durationMs: number }>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'interviewer-engine',
      { sessionId, action: 'end' },
      async () => {
        const voiceSession = this.activeVoiceSessions.get(sessionId);
        if (!voiceSession) throw new Error(`No active voice session: ${sessionId}`);

        const summary = await this.voiceProvider.endSession(voiceSession);
        this.activeVoiceSessions.delete(sessionId);
        this.difficultyStates.delete(sessionId);
        this.pacingStates.delete(sessionId);
        this.questionHistory.delete(sessionId);

        await publishBrainEvent({
          eventType: 'session.completed',
          sessionId,
          enterpriseId,
          candidateId,
          payload: { durationMs: summary.durationMs, audioUrl: summary.audioStorageUrl },
          timestamp: Date.now(),
          sourceLayer: 'interview-engine',
        });

        return { audioUrl: summary.audioStorageUrl, durationMs: summary.durationMs };
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  // ── Private: Difficulty Calibration ─────────────────────────

  private calibrateDifficulty(sessionId: string, score: number): void {
    const state = this.difficultyStates.get(sessionId);
    if (!state) return;

    if (score > 80) {
      state.consecutiveStrong++;
      state.consecutiveWeak = 0;
      if (state.consecutiveStrong >= 2 && state.current < 5) {
        state.current = Math.min(5, state.current + 1) as QuestionDifficulty;
        state.consecutiveStrong = 0;
      }
    } else if (score < 40) {
      state.consecutiveWeak++;
      state.consecutiveStrong = 0;
      if (state.consecutiveWeak >= 2 && state.current > 2) {
        // Floor at 2 after warm-up
        state.current = Math.max(2, state.current - 1) as QuestionDifficulty;
        state.consecutiveWeak = 0;
      }
    }

    this.difficultyStates.set(sessionId, state);
  }
}
