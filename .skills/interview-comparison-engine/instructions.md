# Interview Comparison Engine — Instructions

## Purpose
When 3 candidates all score 75-80, the ranking engine alone cannot help.
This skill finds the meaningful differences that matter for the specific role
and hiring context.

---

## Comparison Dimensions

```typescript
interface CandidateComparison {
  roleId: string;
  enterpriseId: string;
  candidates: ComparedCandidate[];
  differentiators: Differentiator[];
  recommendation: ComparisonRecommendation;
}

interface Differentiator {
  dimension: string;
  winner: string;             // candidateId
  delta: number;              // Score difference
  significance: 'low' | 'medium' | 'high';
  evidence: string;
}

interface ComparisonRecommendation {
  advanceFirst: string;       // candidateId — clearest choice for next round
  closeCall: string[] | null; // candidateIds — too close, need more data
  additionalAssessmentNeeded: boolean;
  reasoning: string;
}
```

---

## Differentiator Detection Algorithm

```typescript
function findDifferentiators(candidates: CandidateEvaluation[]): Differentiator[] {
  const dimensions = getAllScoredDimensions(candidates);
  return dimensions
    .map(dim => {
      const scores = candidates.map(c => ({ id: c.candidateId, score: getDimScore(c, dim) }));
      const sorted = scores.sort((a, b) => b.score - a.score);
      const delta = sorted[0].score - sorted[sorted.length - 1].score;
      return { dimension: dim, winner: sorted[0].id, delta, significance: classifyDelta(delta) };
    })
    .filter(d => d.significance !== 'low')
    .sort((a, b) => b.delta - a.delta);
}
// classifyDelta: < 10 = low, 10-20 = medium, > 20 = high
```

---

## When Candidates Are Too Close

If top 2 candidates are within 5 points overall AND no high-significance differentiators:
→ Flag: `additionalAssessmentNeeded: true`
→ Recommend: Technical assessment, second interview, or work sample
→ Never force a ranking when data is insufficient
