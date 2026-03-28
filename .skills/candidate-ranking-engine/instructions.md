# Candidate Ranking Engine — Instructions

## Ranking Process

```typescript
async function rankCandidates(
  roleId: string,
  enterpriseId: string
): Promise<RankedCandidateList> {
  // 1. Load all completed evaluations for role from Firestore
  const evaluations = await getEvaluations(roleId, enterpriseId);
  
  // 2. Normalize scores across different interview sessions/dates
  const normalized = normalizeScores(evaluations);
  
  // 3. Apply enterprise scoring rubric weights
  const weighted = applyRubricWeights(normalized, await getRubric(enterpriseId, roleId));
  
  // 4. Sort by composite weighted score
  const ranked = weighted.sort((a, b) => b.compositeScore - a.compositeScore);
  
  // 5. Assign percentile positions within cohort
  return assignPercentiles(ranked);
}
```

## Score Normalization
Critical: Different interview sessions may have different question difficulty.
Normalize scores to account for session-level variance before cross-candidate comparison.

## Ranking Output
```typescript
interface RankedCandidate {
  rank: number;
  candidateId: string;
  candidateName: string;
  overallScore: number;
  percentile: number;           // Within this role's candidate cohort
  compositeScore: number;       // After rubric weight application
  recommendation: Recommendation;
  topStrength: string;
  primaryConcern: string | null;
  reviewedAt: FieldValue;
}
```

## Firestore Write Target
Write ranked list to: `enterprises/{enterpriseId}/roles/{roleId}/rankings/{rankingId}`
Trigger: candidate.scored Pub/Sub event
