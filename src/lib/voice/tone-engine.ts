import type { EmotionTone } from '@/lib/voice/expressive-voice-engine';

export type ToneLevel = 'low' | 'medium' | 'high';

export interface ToneProfile {
  energy: ToneLevel;
  warmth: ToneLevel;
  assertiveness: ToneLevel;
}

export interface ToneEngineInput {
  answerQualityScore?: number;
  reasoningDepth?: number;
  confidence?: number;
  reactionType?: 'strong_positive' | 'neutral' | 'probing' | 'corrective';
  confusionSignal?: boolean;
}

export function buildToneProfile(input: ToneEngineInput): ToneProfile {
  const answerQuality = input.answerQualityScore ?? 50;
  const reasoningDepth = input.reasoningDepth ?? answerQuality;
  const confidence = input.confidence ?? 0.5;
  const confused = Boolean(input.confusionSignal);

  const energy: ToneLevel =
    answerQuality >= 78 && confidence >= 0.65 ? 'high' :
    answerQuality < 45 ? 'low' :
    'medium';

  const warmth: ToneLevel =
    confused || answerQuality < 50 ? 'high' :
    input.reactionType === 'corrective' ? 'medium' :
    'medium';

  const assertiveness: ToneLevel =
    confidence >= 0.72 && reasoningDepth >= 68 ? 'high' :
    confidence < 0.4 ? 'low' :
    'medium';

  return { energy, warmth, assertiveness };
}

export function mapToneProfileToEmotion(profile: ToneProfile): EmotionTone {
  if (profile.warmth === 'high' && profile.assertiveness === 'low') return 'warm';
  if (profile.assertiveness === 'high' && profile.energy !== 'low') return 'direct';
  if (profile.energy === 'low' && profile.warmth === 'high') return 'warm';
  if (profile.assertiveness === 'medium' && profile.energy === 'medium') return 'curious';
  return 'analytical';
}
