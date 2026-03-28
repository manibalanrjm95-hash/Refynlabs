// ============================================================
// RefynLabs Interview Brain — Layer 3: Conversation Intelligence
// Skills: conversation-intelligence, probing-question-generator,
//         conversation-recovery-engine, candidate-context-memory
//
// Manages real-time conversation quality — follow-ups, probing,
// recovery from breakdowns, and building on candidate context.
// ============================================================

import type {
  TranscriptEntry,
  AnswerQualityScore,
  LayerResult,
  SkillActivation,
} from '../types';
import {
  activateSkill,
  buildLayerResult,
  callVertexAI,
  parseAIJson,
} from '../lib/utils';

// ─── Context Map ─────────────────────────────────────────────

export interface CandidateContextMap {
  sessionId: string;
  currentRole: string | null;
  yearsExperience: number | null;
  skills: string[];
  notableProjects: { name: string; context: string; questionRef: string }[];
  claimedStrengths: string[];
  acknowledgedWeaknesses: string[];
  motivators: string[];
  topicsCovered: string[];
  competenciesCovered: string[];
  followUpsPending: { topic: string; reason: string }[];
  consistencyFlags: { topic: string; q1Ref: string; q2Ref: string; delta: string }[];
}

// ─── Recovery Event ──────────────────────────────────────────

export type BreakdownType = 'silence' | 'confusion' | 'distress' | 'tangent' | 'hostility' | 'technical';

export interface RecoveryEvent {
  type: BreakdownType;
  durationSeconds?: number;
  questionRef: string;
  recoveryAction: string;
  recovered: boolean;
}

// ─── Conversation Layer ──────────────────────────────────────

export class ConversationLayer {
  private contextMaps = new Map<string, CandidateContextMap>();

  /**
   * Initialize context map for a new session.
   * Skills: candidate-context-memory
   */
  initializeContext(sessionId: string): void {
    this.contextMaps.set(sessionId, {
      sessionId,
      currentRole: null,
      yearsExperience: null,
      skills: [],
      notableProjects: [],
      claimedStrengths: [],
      acknowledgedWeaknesses: [],
      motivators: [],
      topicsCovered: [],
      competenciesCovered: [],
      followUpsPending: [],
      consistencyFlags: [],
    });
  }

  /**
   * Update context map after candidate answer.
   * Skills: candidate-context-memory
   */
  async updateContext(
    sessionId: string,
    entry: TranscriptEntry,
    questionRef: string
  ): Promise<LayerResult<CandidateContextMap>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'candidate-context-memory',
      { sessionId, text: entry.text, questionRef },
      async () => {
        const ctx = this.contextMaps.get(sessionId);
        if (!ctx) throw new Error(`Context not found for session: ${sessionId}`);

        // Extract new facts from answer via Vertex AI
        const extraction = await callVertexAI(
          'Extract structured facts from candidate interview answers. Return only valid JSON.',
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Extract facts from this answer to question "${questionRef}":
"${entry.text}"

Return JSON:
{
  "mentionedSkills": [],
  "currentRole": null,
  "yearsExperience": null,
  "projects": [{ "name": "", "context": "" }],
  "strengths": [],
  "weaknesses": [],
  "topicsCovered": [],
  "pendingFollowUp": null
}`,
                },
              ],
            },
          ],
          { temperature: 0.1 }
        );

        const facts = parseAIJson<{
          mentionedSkills: string[];
          currentRole: string | null;
          yearsExperience: number | null;
          projects: { name: string; context: string }[];
          strengths: string[];
          weaknesses: string[];
          topicsCovered: string[];
          pendingFollowUp: string | null;
        }>(extraction);

        // Merge into context map
        ctx.skills = [...new Set([...ctx.skills, ...facts.mentionedSkills])];
        if (facts.currentRole) ctx.currentRole = facts.currentRole;
        if (facts.yearsExperience) ctx.yearsExperience = facts.yearsExperience;
        ctx.claimedStrengths = [...new Set([...ctx.claimedStrengths, ...facts.strengths])];
        ctx.acknowledgedWeaknesses = [...new Set([...ctx.acknowledgedWeaknesses, ...facts.weaknesses])];
        ctx.topicsCovered = [...new Set([...ctx.topicsCovered, ...facts.topicsCovered])];

        for (const project of facts.projects) {
          if (project.name && !ctx.notableProjects.find((p) => p.name === project.name)) {
            ctx.notableProjects.push({ ...project, questionRef });
          }
        }

        if (facts.pendingFollowUp) {
          ctx.followUpsPending.push({ topic: facts.pendingFollowUp, reason: 'Mentioned but not explored' });
        }

        this.contextMaps.set(sessionId, ctx);
        return ctx;
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  /**
   * Generate follow-up question based on answer quality and context.
   * Skills: conversation-intelligence, probing-question-generator
   */
  async generateFollowUp(
    sessionId: string,
    answerText: string,
    quality: AnswerQualityScore,
    questionText: string,
    stressLevel: number
  ): Promise<LayerResult<string | null>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'conversation-intelligence',
      { sessionId, quality: quality.composite, stressLevel },
      async () => {
        // No follow-up needed for high quality answers
        if (quality.composite > 85) return null;

        const ctx = this.contextMaps.get(sessionId);
        const probeType = this.selectProbeType(answerText, quality, stressLevel);
        const intensity = stressLevel > 70 ? 'gentle' : quality.composite > 60 ? 'standard' : 'gentle';

        const prompt = await callVertexAI(
          `You are an expert interviewer generating follow-up questions.
           Generate a single, natural follow-up question.
           Probe type: ${probeType}
           Intensity: ${intensity}
           Candidate context: ${ctx ? JSON.stringify({ skills: ctx.skills, currentRole: ctx.currentRole }) : 'unknown'}
           Return ONLY the follow-up question text, nothing else.`,
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Original question: "${questionText}"
Candidate answer: "${answerText.slice(0, 400)}"
Answer quality: ${quality.composite}/100
Issue: ${this.identifyIssue(quality)}

Generate one follow-up question.`,
                },
              ],
            },
          ],
          { temperature: 0.4, maxOutputTokens: 100 }
        );

        return prompt.trim();
      }
    );

    activations.push(activation);
    return buildLayerResult(result ?? null, activations, start);
  }

  /**
   * Generate probing question to extract deeper reasoning.
   * Skills: probing-question-generator
   */
  async generateProbe(
    answerText: string,
    questionText: string,
    probeType: 'assumption' | 'counterfactual' | 'failure_mode' | 'ownership',
    stressLevel: number
  ): Promise<LayerResult<string | null>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'probing-question-generator',
      { probeType, stressLevel },
      async () => {
        if (stressLevel > 70) return null; // Never probe high-stress candidates

        const probeTemplates = {
          assumption: 'What were you assuming about [X] when you made that decision?',
          counterfactual: 'If [key variable] had been different, how would your approach have changed?',
          failure_mode: 'Where would this approach break down? What is the failure mode?',
          ownership: 'Within that team outcome, what specifically was YOUR decision to make?',
        };

        const response = await callVertexAI(
          `You are generating a probing interview question using the "${probeType}" technique.
           Template: "${probeTemplates[probeType]}"
           Make it specific to the candidate's answer.
           Return ONLY the question text.`,
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Answer: "${answerText.slice(0, 400)}"
Generate a ${probeType} probe.`,
                },
              ],
            },
          ],
          { temperature: 0.3, maxOutputTokens: 80 }
        );

        return response.trim();
      }
    );

    activations.push(activation);
    return buildLayerResult(result ?? null, activations, start);
  }

  /**
   * Detect conversation breakdown and return recovery script.
   * Skills: conversation-recovery-engine
   */
  async handleBreakdown(
    breakdownType: BreakdownType,
    questionRef: string,
    details: { silenceDurationSeconds?: number; errorMessage?: string }
  ): Promise<LayerResult<{ recoveryScript: string; event: RecoveryEvent }>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'conversation-recovery-engine',
      { breakdownType, questionRef },
      async () => {
        const scripts: Record<BreakdownType, string> = {
          silence: "Take your time — there's no rush. Would you like me to rephrase the question?",
          confusion:
            "Of course — let me clarify that. I'm asking about a specific situation where you had to [simplified version].",
          distress:
            "That's completely okay — interviews can be nerve-wracking. We can take a short break if you'd like. Just let me know.",
          tangent:
            "That's helpful context. Coming back to the original question — specifically, what did YOU do in that situation?",
          hostility:
            "Fair point — let me try a different angle. I want to make sure this is a good experience for you.",
          technical:
            "I'm having a bit of trouble hearing you clearly. Could you check your audio connection? The session will resume where we left off.",
        };

        const event: RecoveryEvent = {
          type: breakdownType,
          questionRef,
          recoveryAction: scripts[breakdownType],
          recovered: true,
          durationSeconds: details.silenceDurationSeconds,
        };

        return { recoveryScript: scripts[breakdownType], event };
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  getContext(sessionId: string): CandidateContextMap | null {
    return this.contextMaps.get(sessionId) ?? null;
  }

  clearContext(sessionId: string): void {
    this.contextMaps.delete(sessionId);
  }

  // ── Private helpers ──────────────────────────────────────────

  private selectProbeType(
    answerText: string,
    quality: AnswerQualityScore,
    stressLevel: number
  ): string {
    if (quality.specificity < 30) return 'specificity';
    const usesOnlyWe = /\bwe\b/i.test(answerText) && !/\bI\b/.test(answerText);
    if (usesOnlyWe) return 'ownership';
    if (quality.completeness < 30) return 'result';
    return 'depth';
  }

  private identifyIssue(quality: AnswerQualityScore): string {
    if (quality.specificity < 30) return 'Answer too vague — needs specific example';
    if (quality.completeness < 30) return 'Answer incomplete — missing context or outcome';
    if (quality.reasoning < 40) return 'Reasoning shallow — needs deeper explanation';
    return 'Answer below quality threshold';
  }
}
