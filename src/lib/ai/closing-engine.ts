export interface ClosingEngineInput {
  turnCount?: number;
  timeRemainingSeconds?: number;
  nextActionType?: string | null;
  personalityMode?: 'supportive' | 'neutral' | 'grilling';
}

export interface ClosingDecision {
  shouldClose: boolean;
  closingText: string | null;
}

const CLOSING_LINES = {
  supportive: "Alright, I think we've covered a lot of ground. Thanks for walking me through that, this was helpful.",
  neutral: "Alright, I think we've covered the key areas. Thanks for walking me through that.",
  grilling: "Alright, that covers what I needed. Thank you for your time.",
} as const;

export function buildClosingDecision(input: ClosingEngineInput): ClosingDecision {
  const turnCount = input.turnCount ?? 0;
  const timeRemaining = input.timeRemainingSeconds ?? Number.POSITIVE_INFINITY;
  const shouldClose =
    input.nextActionType === 'close' ||
    turnCount >= 11 ||
    timeRemaining <= 90;

  if (!shouldClose) {
    return { shouldClose: false, closingText: null };
  }

  const personality = input.personalityMode ?? 'neutral';
  return {
    shouldClose: true,
    closingText: CLOSING_LINES[personality],
  };
}
