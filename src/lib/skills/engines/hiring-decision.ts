// ─────────────────────────────────────────────────────────────────────────────
// Skills: hiring-signal-aggregator + hiring-recommendation-engine
// Pure algorithmic signal aggregation and threshold-based decision logic.
// Weights, thresholds, and conflict rules taken exactly from skill instructions.
// ─────────────────────────────────────────────────────────────────────────────

import type {
  HiringDecision,
  HiringRecommendation,
  HiringSignalBundle,
  RedFlag,
  SignalConflict,
} from "../types";

// ─── Default Signal Weights (hiring-signal-aggregator) ───────────────────────
const DEFAULT_SIGNAL_WEIGHTS = {
  competencyScores: 0.30,
  reasoningDepth: 0.20,
  problemSolving: 0.15,
  learningAgility: 0.10,
  communicationScore: 0.10,
  emotionalIntelligence: 0.05,
  skillSignalFit: 0.05,
  resumeFitScore: 0.05,
} as const;

export interface SignalInputs {
  sessionId: string;
  competencyScores?: number;      // 0-100 aggregate
  reasoningDepth?: number;        // 0-100
  problemSolving?: number;        // 0-100
  learningAgility?: number;       // 0-100
  communicationScore?: number;    // 0-100
  emotionalIntelligence?: number; // 0-100
  skillSignalFit?: number;        // 0-100
  resumeFitScore?: number;        // 0-100
  weightOverrides?: Partial<typeof DEFAULT_SIGNAL_WEIGHTS>;
}

// ─── Signal Conflict Resolution ───────────────────────────────────────────────
function resolveConflict(
  s1: { source: string; value: number; weight: number },
  s2: { source: string; value: number; weight: number }
): SignalConflict {
  const delta = Math.abs(s1.value - s2.value);
  let resolution: SignalConflict["resolution"];

  if (delta > 30) {
    resolution = "flag_for_review";
  } else if (delta >= 15) {
    resolution = s1.weight >= s2.weight
      ? "defer_to_higher_weight"
      : "defer_to_higher_weight";
  } else {
    resolution = "average";
  }

  return {
    signal1: { source: s1.source, value: s1.value },
    signal2: { source: s2.source, value: s2.value },
    delta,
    resolution,
  };
}

// ─── Hiring Signal Aggregator ─────────────────────────────────────────────────
export function aggregateHiringSignals(inputs: SignalInputs): HiringSignalBundle {
  const weights = { ...DEFAULT_SIGNAL_WEIGHTS, ...(inputs.weightOverrides ?? {}) };

  // Build only signals that were actually provided
  const signalEntries: { key: keyof typeof DEFAULT_SIGNAL_WEIGHTS; value: number }[] = [];
  const signalKeys = Object.keys(DEFAULT_SIGNAL_WEIGHTS) as (keyof typeof DEFAULT_SIGNAL_WEIGHTS)[];

  for (const key of signalKeys) {
    const val = inputs[key as keyof SignalInputs];
    if (typeof val === "number" && !isNaN(val)) {
      signalEntries.push({ key, value: Math.max(0, Math.min(100, val)) });
    }
  }

  if (signalEntries.length === 0) {
    return {
      sessionId: inputs.sessionId,
      aggregatedScore: 0,
      confidenceInterval: [0, 0],
      topPositiveSignals: [],
      topNegativeSignals: [],
      signalConflicts: [],
      requiresHumanReview: true,
      bundleVersion: "1.0.0",
    };
  }

  // Weighted aggregate — normalize weights to provided signals only
  const totalWeight = signalEntries.reduce((sum, e) => sum + weights[e.key], 0);
  const aggregatedScore = Math.round(
    signalEntries.reduce((sum, e) => sum + (e.value * weights[e.key]) / totalWeight, 0)
  );

  // Confidence interval: ±7 for enough signals, ±15 for sparse data
  const ciSpread = signalEntries.length >= 5 ? 7 : 15;
  const confidenceInterval: [number, number] = [
    Math.max(0, aggregatedScore - ciSpread),
    Math.min(100, aggregatedScore + ciSpread),
  ];

  // Detect signal conflicts (check adjacent pairs by weight order)
  const sorted = [...signalEntries].sort((a, b) => weights[b.key] - weights[a.key]);
  const signalConflicts: SignalConflict[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const s1 = sorted[i];
    const s2 = sorted[i + 1];
    if (Math.abs(s1.value - s2.value) >= 15) {
      signalConflicts.push(
        resolveConflict(
          { source: s1.key, value: s1.value, weight: weights[s1.key] },
          { source: s2.key, value: s2.value, weight: weights[s2.key] }
        )
      );
    }
  }

  const requiresHumanReview =
    signalConflicts.some((c) => c.resolution === "flag_for_review") ||
    aggregatedScore >= 65 && aggregatedScore <= 70; // borderline zone

  // Split into positive/negative signal lists
  const sortedByValue = [...signalEntries].sort((a, b) => b.value - a.value);
  const topPositiveSignals = sortedByValue
    .filter((e) => e.value >= 60)
    .slice(0, 3)
    .map((e) => ({
      signal: e.key,
      strength: e.value,
      evidence: `Score: ${e.value}/100 (weight: ${Math.round(weights[e.key] * 100)}%)`,
    }));

  const topNegativeSignals = sortedByValue
    .reverse()
    .filter((e) => e.value < 50)
    .slice(0, 3)
    .map((e) => ({
      signal: e.key,
      strength: e.value,
      evidence: `Score: ${e.value}/100 — below threshold`,
    }));

  return {
    sessionId: inputs.sessionId,
    aggregatedScore,
    confidenceInterval,
    topPositiveSignals,
    topNegativeSignals,
    signalConflicts,
    requiresHumanReview,
    bundleVersion: "1.0.0",
  };
}

// ─── Hiring Recommendation Engine ────────────────────────────────────────────
export interface HiringDecisionInput {
  overallScore: number;
  resumeFitScore: number;
  redFlags: RedFlag[];
  confidenceInterval: [number, number];
  signalBundle?: HiringSignalBundle;
}

export function generateHiringDecision(input: HiringDecisionInput): HiringDecision {
  const { overallScore, resumeFitScore, redFlags, confidenceInterval, signalBundle } = input;

  // Hard block: any high-severity red flag → always no_hire
  const highFlags = redFlags.filter((f) => f.severity === "high");
  if (highFlags.length > 0) {
    return {
      decision: "no_hire",
      confidence: 90,
      topReasons: highFlags.map((f) => `[High severity] ${f.category}: ${f.evidence}`).slice(0, 3),
      risksIfHired: ["High severity integrity or behavioral flags were detected"],
      requiresHumanReview: true,
      reviewReason: `${highFlags.length} high-severity red flag(s) detected — mandatory human review`,
    };
  }

  // Score-based thresholds from hiring-recommendation-engine skill
  let decision: HiringRecommendation;
  let confidence: number;

  if (overallScore >= 82 && resumeFitScore >= 70) {
    decision = "strong_hire";
    confidence = 85;
  } else if (overallScore >= 68 && resumeFitScore >= 55) {
    decision = "hire";
    confidence = 75;
  } else if (overallScore >= 52) {
    decision = "maybe";
    confidence = 60;
  } else {
    decision = "no_hire";
    confidence = 78;
  }

  // Human review triggers
  const ciSpread = confidenceInterval[1] - confidenceInterval[0];
  const borderline = overallScore >= 65 && overallScore <= 70;
  const scoreDivergence = Math.abs(overallScore - resumeFitScore) > 30;
  const lowConfidence = confidence < 60;
  const biasConflict = signalBundle?.signalConflicts.some(
    (c) => c.resolution === "flag_for_review"
  ) ?? false;

  const requiresHumanReview =
    lowConfidence || borderline || scoreDivergence || biasConflict || ciSpread > 25;

  let reviewReason: string | undefined;
  if (requiresHumanReview) {
    const reasons: string[] = [];
    if (borderline) reasons.push("borderline score range (65-70)");
    if (scoreDivergence) reasons.push("interview/resume score divergence > 30 points");
    if (lowConfidence) reasons.push("low confidence score");
    if (biasConflict) reasons.push("signal conflicts flagged for review");
    if (ciSpread > 25) reasons.push("wide confidence interval indicates data sparsity");
    reviewReason = reasons.join("; ");
  }

  const topReasons: string[] = [];
  if (decision === "strong_hire" || decision === "hire") {
    topReasons.push(`Overall score ${overallScore}/100 meets hiring threshold`);
    topReasons.push(`Resume fit score ${resumeFitScore}/100 meets role alignment threshold`);
    if (signalBundle?.topPositiveSignals.length) {
      topReasons.push(`Top signal: ${signalBundle.topPositiveSignals[0].signal} at ${signalBundle.topPositiveSignals[0].strength}/100`);
    }
  } else {
    topReasons.push(`Overall score ${overallScore}/100 did not meet required threshold`);
    topReasons.push(`Resume fit score ${resumeFitScore}/100`);
    if (redFlags.length > 0) topReasons.push(`${redFlags.length} red flag(s) detected`);
  }

  const risksIfHired: string[] =
    decision === "no_hire" || decision === "maybe"
      ? []
      : [
          ...(redFlags.filter((f) => f.severity === "medium").map((f) => f.category)),
          ...(signalBundle?.topNegativeSignals.map((s) => `Weak area: ${s.signal}`) ?? []),
        ].slice(0, 3);

  return {
    decision,
    confidence,
    topReasons: topReasons.slice(0, 3),
    risksIfHired,
    requiresHumanReview,
    reviewReason,
  };
}
