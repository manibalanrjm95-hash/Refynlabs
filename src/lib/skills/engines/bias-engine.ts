// ─────────────────────────────────────────────────────────────────────────────
// Skill: bias-mitigation-engine
// Pure algorithmic bias detection + score correction.
// This is a mandatory gate — ALL numeric scores pass through before storage.
// No LLM call — deterministic logic for auditability.
// ─────────────────────────────────────────────────────────────────────────────

import type { BiasAuditResult, ComplianceStatus } from "../types";

// ─── Halo / Horn Effect Correction ───────────────────────────────────────────
// Detects when one score skews all others upward (halo) or downward (horn).
// Applied across a batch of dimension scores for a single answer.
export function applyHaloHornCorrection(scores: number[]): {
  corrected: number[];
  flagged: boolean;
} {
  if (scores.length < 2) return { corrected: scores, flagged: false };

  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance =
    scores.reduce((acc, s) => acc + Math.pow(s - mean, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  // Flag if any score is > 2 standard deviations from the mean
  const hasOutlier = scores.some((s) => Math.abs(s - mean) > 2 * stdDev);
  if (!hasOutlier) return { corrected: scores, flagged: false };

  // Soft-clip outliers toward mean (pull to within 1.5 std devs)
  const corrected = scores.map((s) => {
    const distance = s - mean;
    if (Math.abs(distance) > 1.5 * stdDev) {
      return Math.round(mean + Math.sign(distance) * 1.5 * stdDev);
    }
    return s;
  });

  return { corrected, flagged: true };
}

// ─── Communication Style Normalization ────────────────────────────────────────
// Prevents over-penalizing non-native speakers or different communication styles.
// Scores below 40 get a minimum floor applied (40 → 45) to avoid proxy bias.
export function normalizeCommunicationScore(raw: number): number {
  if (raw < 0) return 0;
  if (raw > 100) return 100;
  // Apply a soft floor at 45 — very low communication scores may reflect
  // language/style differences rather than actual incompetence.
  if (raw < 40) return Math.round(raw + (40 - raw) * 0.25);
  return raw;
}

// ─── Red Flag Language Audit ──────────────────────────────────────────────────
// Scans answer text for prohibited question topics that may have slipped in
// or for evaluator-side language that indicates bias.
const DEMOGRAPHIC_PROXY_PATTERNS = [
  /\b(ivy league|oxbridge|prestigious university|elite school)\b/i,
  /\b(accent|foreign|immigrant|nationality|where.*from)\b/i,
  /\b(family|married|children|pregnant|disability|religion|age)\b/i,
];

export function auditForDemographicProxies(text: string): string[] {
  return DEMOGRAPHIC_PROXY_PATTERNS.filter((p) => p.test(text)).map(
    (p) => `Potential demographic proxy detected: ${p.toString()}`
  );
}

// ─── Main Entry Point ─────────────────────────────────────────────────────────
export interface BiasAuditInput {
  score: number;
  dimensionScores?: number[];  // all dimension scores for halo/horn detection
  answerText?: string;         // scan for demographic proxy language
  scoreDimension?: string;     // e.g. 'communication', 'technical'
}

export function runBiasAudit(input: BiasAuditInput): BiasAuditResult {
  const { score, dimensionScores, answerText, scoreDimension } = input;
  const flaggedPatterns: string[] = [];
  let adjustedScore = score;
  let adjustmentReason: string | null = null;

  // 1. Communication score normalization
  if (scoreDimension === "communication") {
    const normalized = normalizeCommunicationScore(score);
    if (normalized !== score) {
      adjustmentReason = "Communication style normalization applied to reduce potential cultural/linguistic proxy bias";
      adjustedScore = normalized;
    }
  }

  // 2. Halo/Horn effect correction across dimension batch
  if (dimensionScores && dimensionScores.length >= 2) {
    const { corrected, flagged } = applyHaloHornCorrection(dimensionScores);
    if (flagged) {
      const idx = dimensionScores.indexOf(score);
      if (idx !== -1 && corrected[idx] !== score) {
        adjustedScore = corrected[idx];
        adjustmentReason = (adjustmentReason ? adjustmentReason + "; " : "") +
          "Halo/Horn effect correction applied — score outlier normalized";
      }
    }
  }

  // 3. Demographic proxy audit on answer text
  if (answerText) {
    const proxies = auditForDemographicProxies(answerText);
    flaggedPatterns.push(...proxies);
  }

  // Determine compliance status
  let complianceStatus: ComplianceStatus = "clean";
  if (flaggedPatterns.length > 0) {
    complianceStatus = "flagged_for_review";
  } else if (adjustedScore !== score) {
    complianceStatus = "adjusted";
  }

  return {
    originalScore: score,
    adjustedScore,
    adjustmentReason,
    flaggedPatterns,
    complianceStatus,
  };
}

// ─── Batch Audit (for full evaluation pipeline) ───────────────────────────────
export function runBatchBiasAudit(
  scores: Record<string, number>,
  answerText?: string
): { auditedScores: Record<string, number>; summary: BiasAuditResult } {
  const values = Object.values(scores);
  const allFlaggedPatterns: string[] = [];
  let anyAdjusted = false;
  let anyFlagged = false;

  const auditedScores: Record<string, number> = {};

  for (const [dim, rawScore] of Object.entries(scores)) {
    const result = runBiasAudit({
      score: rawScore,
      dimensionScores: values,
      answerText,
      scoreDimension: dim,
    });
    auditedScores[dim] = result.adjustedScore;
    allFlaggedPatterns.push(...result.flaggedPatterns);
    if (result.adjustedScore !== rawScore) anyAdjusted = true;
    if (result.complianceStatus === "flagged_for_review") anyFlagged = true;
  }

  const originalOverall = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  const adjustedValues = Object.values(auditedScores);
  const adjustedOverall = Math.round(adjustedValues.reduce((a, b) => a + b, 0) / adjustedValues.length);

  return {
    auditedScores,
    summary: {
      originalScore: originalOverall,
      adjustedScore: adjustedOverall,
      adjustmentReason: anyAdjusted ? "One or more dimension scores adjusted for bias" : null,
      flaggedPatterns: [...new Set(allFlaggedPatterns)],
      complianceStatus: anyFlagged ? "flagged_for_review" : anyAdjusted ? "adjusted" : "clean",
    },
  };
}
