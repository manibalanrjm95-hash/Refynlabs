// ─────────────────────────────────────────────────────────────────────────────
// AI Response Generator
// Combines personality engine, cognitive interviewer, conversation intelligence,
// coverage gaps, and skill signals into a unified AI response.
//
// Wraps orchestrateInterviewFlow() and enriches it with session memory +
// expressive voice annotation. Used by both HTTP (chat) and LiveKit pipelines.
// ─────────────────────────────────────────────────────────────────────────────

import { orchestrateInterviewFlow, type InterviewFlowContext } from '@/lib/skills/orchestrator';
import { annotateForVoiceWithOptions, type VoiceAnnotation } from '@/lib/voice/expressive-voice-engine';
import { getGeminiChatModel } from '@/lib/api/gemini';
import type { SkillObservability } from '@/lib/skills/types';
import { getReactionForAnswer, type ReactionType } from '@/lib/ai/reaction-engine';
import { buildToneProfile, mapToneProfileToEmotion } from '@/lib/voice/tone-engine';
import { buildClosingDecision } from '@/lib/ai/closing-engine';
import { getSessionMemory } from '@/lib/skills/engines/context-memory';
import { buildInterviewerState } from '@/lib/interviewer/interviewer-state';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ResponseGeneratorInput {
  sessionId: string;
  transcriptText: string;                // the user's latest utterance
  conversationHistory: { role: 'user' | 'ai'; content: string }[];
  blueprint?: Record<string, unknown>;    // interview blueprint from session setup
  skillContext?: {
    answerQualityScore?: number;
    followUpCount?: number;
    questionNumber?: number;
    timeRemainingSeconds?: number;
    coverageMap?: Record<string, boolean>;
  };
}

export type FollowUpType = 'probe' | 'clarify' | 'challenge' | 'advance' | 'close';

export interface GeneratedResponse {
  responseText: string;
  voiceAnnotation: VoiceAnnotation;     // SSML + tone for TTS
  followUpType: FollowUpType;
  reactionType: ReactionType;
  usedMemoryReference: boolean;
  engagementLevel: number | null;
  skillsActivated: string[];
  observability: SkillObservability;
  generationMs: number;
}

// ─── System Prompt Builder ─────────────────────────────────────────────────────

function buildSystemPrompt(blueprint: Record<string, unknown> | undefined, skillAdditions: string): string {
  const profile  = (blueprint?.candidate_profile  as Record<string, unknown>) ?? {};
  const config   = (blueprint?.session_configuration as Record<string, unknown>) ?? {};
  const diag     = ((blueprint?.diagnostic_layer as Record<string, unknown>)?.gapDiagnostics as Record<string, unknown>) ?? {};
  const resumeTxt = (blueprint as Record<string, Record<string, unknown>> | undefined)?.raw_context?.resume as string ?? '';
  const jdTxt     = (blueprint as Record<string, Record<string, unknown>> | undefined)?.raw_context?.jd as string ?? '';

  const gapClusters     = (diag.gap_clusters     as string[]) ?? [];
  const strengthClusters = (diag.strength_clusters as string[]) ?? [];
  const matchScore      = ((diag.match_score as number) ?? 0);

  return `You are a world-class interviewer conducting a ${(config.type as string) ?? 'Mixed'} interview for ${(profile.role as string) ?? 'the target role'} (${(profile.seniority as string) ?? 'Mid'} level).

CANDIDATE CONTEXT:
- Match Score: ${Math.round(matchScore * 100)}%
- Strengths: ${strengthClusters.slice(0, 3).join(', ') || 'Being assessed'}
- Gap areas: ${gapClusters.slice(0, 3).join(', ') || 'None flagged'}

${resumeTxt ? `RESUME CONTEXT:\n${resumeTxt.substring(0, 2000)}` : ''}
${jdTxt ? `JD CONTEXT:\n${jdTxt.substring(0, 1500)}` : ''}

RULES:
1. One question per turn. 2 sentences max per response.
2. Brief natural acknowledgment then ONE question.
3. Never break character. Never explain AI. Never use lists aloud.
4. Build on what the candidate just said.
5. After 10-12 exchanges, begin closing gracefully.
${skillAdditions ? `\nINTERNAL GUIDANCE (silent):\n${skillAdditions}` : ''}`;
}

function buildMemoryReference(sessionId: string, transcriptText: string): string {
  const memory = getSessionMemory(sessionId);
  if (!memory) return '';

  const lower = transcriptText.toLowerCase();
  const skill = memory.detectedSkillSignals
    .slice()
    .sort((a, b) => b.confidence - a.confidence)
    .find((signal) => lower.includes(signal.skill.toLowerCase()));

  if (skill) {
    return `If it fits naturally, reference that the candidate mentioned ${skill.skill} earlier and build on it once without repeating prior wording.`;
  }

  const competency = memory.competenciesCovered
    .find((entry) => lower.includes(entry.toLowerCase()));
  if (competency) {
    return `If it fits naturally, refer back to the earlier discussion about ${competency} and extend it.`;
  }

  return '';
}

// ─── Response Generator ────────────────────────────────────────────────────────

export async function generateInterviewResponse(
  input: ResponseGeneratorInput
): Promise<GeneratedResponse> {
  const start = Date.now();

  // 1. Run skill pipeline to get conversation intelligence + prompt additions
  const flowCtx: InterviewFlowContext = {
    sessionId: input.sessionId,
    answerText: input.transcriptText,
    answerQualityScore: input.skillContext?.answerQualityScore,
    followUpCount: input.skillContext?.followUpCount,
    questionNumber: input.skillContext?.questionNumber,
    timeRemainingSeconds: input.skillContext?.timeRemainingSeconds,
    coverageMap: input.skillContext?.coverageMap,
    gapClusters: (input.blueprint?.diagnostic_layer as Record<string, unknown> | undefined)
      ?.gapDiagnostics as string[] | undefined,
    matchScore: ((input.blueprint?.diagnostic_layer as Record<string, unknown> | undefined)
      ?.gapDiagnostics as Record<string, number> | undefined)?.match_score,
    pressureLevel: (input.blueprint?.session_configuration as Record<string, unknown> | undefined)
      ?.pressure as string | undefined,
  };

  const skillIntelligence = orchestrateInterviewFlow(flowCtx);
  const engagementConfidence = skillIntelligence.conversationAnalysis
    ? Math.min(1, Math.max(0, skillIntelligence.conversationAnalysis.engagementLevel / 100))
    : 0.5;
  const reaction = getReactionForAnswer({
    answerQualityScore: input.skillContext?.answerQualityScore,
    reasoningDepth: input.skillContext?.answerQualityScore,
    confidence: engagementConfidence,
  });
  const toneProfile = buildToneProfile({
    answerQualityScore: input.skillContext?.answerQualityScore,
    reasoningDepth: input.skillContext?.answerQualityScore,
    confidence: engagementConfidence,
    reactionType: reaction.reactionType,
    confusionSignal: skillIntelligence.conversationAnalysis?.trigger === 'too_brief',
  });
  const interviewerState = buildInterviewerState(input.blueprint, toneProfile);
  const closing = buildClosingDecision({
    turnCount: input.conversationHistory.filter((message) => message.role === 'user').length,
    timeRemainingSeconds: input.skillContext?.timeRemainingSeconds,
    nextActionType: skillIntelligence.nextAction?.type ?? null,
    personalityMode: interviewerState.personality,
  });
  const memoryReferenceInstruction = buildMemoryReference(input.sessionId, input.transcriptText);

  // 2. Build Gemini chat and get AI response
  const model = getGeminiChatModel();
  const confidenceStyle =
    (input.skillContext?.answerQualityScore ?? 50) >= 70
      ? 'Use slightly more assertive phrasing.'
      : 'Use slightly more exploratory phrasing.';
  const systemPrompt = buildSystemPrompt(
    input.blueprint,
    [skillIntelligence.systemPromptAdditions, memoryReferenceInstruction, confidenceStyle]
      .filter(Boolean)
      .join('\n')
  );

  const chatHistory = input.conversationHistory.map(msg => ({
    role: (msg.role === 'ai' ? 'model' : 'user') as 'user' | 'model',
    parts: [{ text: msg.content }],
  }));

  const chat = model.startChat({
    history: [
      { role: 'user' as const, parts: [{ text: systemPrompt }] },
      { role: 'model' as const, parts: [{ text: 'Understood. Ready to conduct this interview.' }] },
      ...chatHistory,
    ],
  });

  const rawText = closing.shouldClose && closing.closingText
    ? closing.closingText
    : (await chat.sendMessage(input.transcriptText)).response.text().trim();
  const responseText = rawText.startsWith(reaction.phrase)
    ? rawText
    : `${reaction.phrase} ${rawText}`.trim();

  // 3. Annotate for expressive voice (SSML + tone)
  const voiceAnnotation = annotateForVoiceWithOptions(responseText, {
    emotionTone: mapToneProfileToEmotion(toneProfile),
    toneProfile: interviewerState.toneProfile,
    answerQualityScore: input.skillContext?.answerQualityScore,
  });

  // 4. Determine follow-up type from skill output
  const nextAction = skillIntelligence.nextAction;
  const followUpType: FollowUpType =
    nextAction?.type === 'close'    ? 'close'   :
    nextAction?.type === 'followup' ? 'probe'   :
    nextAction?.difficulty === 'harder' ? 'challenge' :
    skillIntelligence.conversationAnalysis?.trigger === 'too_brief' ? 'clarify' :
    'advance';

  return {
    responseText,
    voiceAnnotation,
    followUpType,
    reactionType: reaction.reactionType,
    usedMemoryReference: Boolean(memoryReferenceInstruction),
    engagementLevel: skillIntelligence.conversationAnalysis?.engagementLevel ?? null,
    skillsActivated: skillIntelligence.observability.skillsRun,
    observability: skillIntelligence.observability,
    generationMs: Date.now() - start,
  };
}
