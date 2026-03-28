// ============================================================
// RefynLabs Interview Brain — Layer 4: Cognitive Analysis
// Skills: reasoning-depth-analyzer, problem-solving-analyzer,
//         learning-agility-detector, answer-quality-evaluator,
//         emotional-intelligence-analyzer
//
// Evaluates HOW candidates think, not just WHAT they said.
// Runs in parallel after each answer is received.
// ============================================================

import type {
  TranscriptEntry,
  AnswerQualityScore,
  ReasoningDepthScore,
  ProblemSolvingScore,
  LearningAgilityScore,
  EmotionalIntelligenceScore,
  SentimentPoint,
  LayerResult,
  SkillActivation,
} from '../types';
import {
  activateSkill,
  buildLayerResult,
  callVertexAI,
  parseAIJson,
} from '../lib/utils';

// ─── Cognitive Analysis Output ───────────────────────────────

export interface CognitiveAnalysisResult {
  answerQuality: AnswerQualityScore;
  reasoningDepth: ReasoningDepthScore;
  problemSolving: ProblemSolvingScore | null;    // Only for problem-oriented answers
  learningAgility: LearningAgilityScore | null;  // Only for growth/reflection answers
  emotionalIntelligence: EmotionalIntelligenceScore;
  sentimentPoint: SentimentPoint;
}

// ─── Cognitive Analysis Layer ────────────────────────────────

export class CognitiveAnalysisLayer {
  /**
   * Run all cognitive analyses in parallel on a single answer.
   * Skills: all 5 cognitive skills run concurrently.
   */
  async analyzeAnswer(
    sessionId: string,
    entry: TranscriptEntry,
    questionText: string,
    questionCompetency: string
  ): Promise<LayerResult<CognitiveAnalysisResult>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    // ── Parallel execution: all cognitive skills at once ────
    const [
      { result: answerQuality, activation: aqActivation },
      { result: reasoningDepth, activation: rdActivation },
      { result: emotionalIntelligence, activation: eiActivation },
    ] = await Promise.all([
      this.scoreAnswerQuality(entry.text, questionText),
      this.analyzeReasoningDepth(entry.text),
      this.analyzeEmotionalIntelligence(entry),
    ]);

    activations.push(aqActivation, rdActivation, eiActivation);

    // ── Conditional analyses based on competency ─────────────
    let problemSolving: ProblemSolvingScore | null = null;
    let learningAgility: LearningAgilityScore | null = null;

    const problemCompetencies = ['problemSolving', 'technical', 'analytical'];
    const growthCompetencies = ['growth', 'resilience', 'learning'];

    if (problemCompetencies.includes(questionCompetency)) {
      const { result: ps, activation: psActivation } = await this.analyzeProblemSolving(entry.text);
      problemSolving = ps;
      activations.push(psActivation);
    }

    if (growthCompetencies.includes(questionCompetency)) {
      const { result: la, activation: laActivation } = await this.analyzeLearningAgility(entry.text);
      learningAgility = la;
      activations.push(laActivation);
    }

    const sentimentPoint: SentimentPoint = {
      timestamp: entry.timestamp,
      questionRef: entry.questionRef ?? 'unknown',
      confidence: emotionalIntelligence?.confidence ?? 50,
      stress: emotionalIntelligence?.stress ?? 30,
      engagement: emotionalIntelligence?.engagement ?? 60,
    };

    const result: CognitiveAnalysisResult | null =
      answerQuality && reasoningDepth && emotionalIntelligence
        ? {
            answerQuality,
            reasoningDepth,
            problemSolving,
            learningAgility,
            emotionalIntelligence,
            sentimentPoint,
          }
        : null;

    return buildLayerResult(result, activations, start);
  }

  /**
   * Score answer quality across 5 dimensions.
   * Skills: answer-quality-evaluator
   */
  private async scoreAnswerQuality(
    answerText: string,
    questionText: string
  ): Promise<{ result: AnswerQualityScore | null; activation: SkillActivation }> {
    return activateSkill(
      'answer-quality-evaluator',
      { answerLength: answerText.length, questionText: questionText.slice(0, 100) },
      async () => {
        const response = await callVertexAI(
          'You are an expert at evaluating interview answer quality. Score objectively. Return only valid JSON.',
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Score this interview answer on these dimensions (0-100 each):
- reasoning: depth of logic and causal thinking
- clarity: how clearly expressed
- specificity: concrete details vs vague generalities
- completeness: all parts of question addressed
- relevance: answer addresses the question asked

Question: "${questionText}"
Answer: "${answerText.slice(0, 600)}"

Return ONLY JSON:
{ "reasoning": 0, "clarity": 0, "specificity": 0, "completeness": 0, "relevance": 0 }`,
                },
              ],
            },
          ],
          { temperature: 0.1 }
        );

        const scores = parseAIJson<Omit<AnswerQualityScore, 'composite'>>(response);
        const composite =
          scores.reasoning * 0.30 +
          scores.clarity * 0.20 +
          scores.specificity * 0.25 +
          scores.completeness * 0.15 +
          scores.relevance * 0.10;

        return { ...scores, composite: Math.round(composite) };
      }
    );
  }

  /**
   * Classify reasoning depth on 5-level taxonomy.
   * Skills: reasoning-depth-analyzer
   */
  private async analyzeReasoningDepth(
    answerText: string
  ): Promise<{ result: ReasoningDepthScore | null; activation: SkillActivation }> {
    return activateSkill(
      'reasoning-depth-analyzer',
      { answerLength: answerText.length },
      async () => {
        const response = await callVertexAI(
          `You analyze reasoning depth in interview answers using this taxonomy:
Level 1 (Descriptive): Reports events, no causal link. Score 0-20.
Level 2 (Correlational): Implies causation without mechanism. Score 21-40.
Level 3 (Causal): Clear mechanism, single causal chain. Score 41-60.
Level 4 (Systems): Multiple causal chains, trade-off awareness. Score 61-80.
Level 5 (Adaptive): Systems thinking + feedback loops + uncertainty management. Score 81-100.
Return only valid JSON.`,
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Analyze: "${answerText.slice(0, 600)}"

Return ONLY JSON:
{
  "level": 1,
  "score": 0,
  "signals": ["signal1"],
  "firstPrinciples": false,
  "systemsThinking": false,
  "tradeOffAwareness": false,
  "uncertaintyHandling": false
}`,
                },
              ],
            },
          ],
          { temperature: 0.1 }
        );

        return parseAIJson<ReasoningDepthScore>(response);
      }
    );
  }

  /**
   * Classify problem-solving style and quality.
   * Skills: problem-solving-analyzer
   */
  private async analyzeProblemSolving(
    answerText: string
  ): Promise<{ result: ProblemSolvingScore | null; activation: SkillActivation }> {
    return activateSkill(
      'problem-solving-analyzer',
      { answerLength: answerText.length },
      async () => {
        const response = await callVertexAI(
          'Analyze problem-solving approach in interview answers. Detect pattern-matching vs first-principles. Return only valid JSON.',
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Analyze problem-solving in: "${answerText.slice(0, 600)}"

Return ONLY JSON:
{
  "style": "analytical",
  "styleConfidence": 70,
  "overallScore": 60,
  "dimensions": {
    "problemFraming": 60,
    "decomposition": 60,
    "hypothesisGeneration": 55,
    "solutionSelection": 65,
    "ambiguityComfort": 60
  },
  "patternMatching": false,
  "firstPrinciples": true
}`,
                },
              ],
            },
          ],
          { temperature: 0.1 }
        );

        return parseAIJson<ProblemSolvingScore>(response);
      }
    );
  }

  /**
   * Detect learning agility signals.
   * Skills: learning-agility-detector
   */
  private async analyzeLearningAgility(
    answerText: string
  ): Promise<{ result: LearningAgilityScore | null; activation: SkillActivation }> {
    return activateSkill(
      'learning-agility-detector',
      { answerLength: answerText.length },
      async () => {
        const response = await callVertexAI(
          'Detect genuine learning agility signals (not performed/rehearsed). Look for: specific failures with specific learnings, behavior change described, cross-domain transfer. Return only valid JSON.',
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Analyze learning agility in: "${answerText.slice(0, 600)}"

Return ONLY JSON:
{
  "overall": 50,
  "components": {
    "mentalAgility": 50,
    "peopleAgility": 50,
    "changeAgility": 50,
    "resultsAgility": 50,
    "selfAwareness": 50
  },
  "genuine": true,
  "evidenceCount": 1,
  "growthMindset": "moderate"
}`,
                },
              ],
            },
          ],
          { temperature: 0.1 }
        );

        return parseAIJson<LearningAgilityScore>(response);
      }
    );
  }

  /**
   * Analyze emotional signals in the candidate's answer.
   * Skills: emotional-intelligence-analyzer
   */
  private async analyzeEmotionalIntelligence(
    entry: TranscriptEntry
  ): Promise<{ result: EmotionalIntelligenceScore | null; activation: SkillActivation }> {
    return activateSkill(
      'emotional-intelligence-analyzer',
      { fillerWordCount: entry.fillerWordCount ?? 0, durationMs: entry.durationMs },
      async () => {
        const response = await callVertexAI(
          `Analyze emotional and confidence signals in interview speech.
IMPORTANT: Never flag stress as negative performance on its own.
Never use accent, speech pattern, or fluency as quality signal.
Return only valid JSON.`,
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Analyze: "${entry.text.slice(0, 500)}"
Filler words: ${entry.fillerWordCount ?? 0}
Duration: ${entry.durationMs}ms

Return ONLY JSON:
{
  "confidence": 65,
  "stress": 30,
  "engagement": 70,
  "selfAwareness": 60
}`,
                },
              ],
            },
          ],
          { temperature: 0.1 }
        );

        return parseAIJson<EmotionalIntelligenceScore>(response);
      }
    );
  }
}
