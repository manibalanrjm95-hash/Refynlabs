# Hiring Recommendation Engine — Instructions

## Decision Framework

```typescript
type Recommendation = 'strong_hire' | 'hire' | 'maybe' | 'no_hire';

function generateRecommendation(evaluation: CandidateEvaluation): HiringRecommendation {
  const { overallScore, redFlags, competencyScores, resumeFitScore } = evaluation;

  // Hard blocks — always no_hire regardless of scores
  const highSeverityFlags = redFlags.filter(f => f.severity === 'high');
  if (highSeverityFlags.length > 0) {
    return { decision: 'no_hire', confidence: 90, blockers: highSeverityFlags };
  }

  // Score-based decision
  if (overallScore >= 82 && resumeFitScore >= 70) return { decision: 'strong_hire', confidence: 85 };
  if (overallScore >= 68 && resumeFitScore >= 55) return { decision: 'hire', confidence: 75 };
  if (overallScore >= 52) return { decision: 'maybe', confidence: 60 };
  return { decision: 'no_hire', confidence: 78 };
}
```

## Human Review Triggers
Always escalate to human reviewer when:
- Confidence score < 60%
- Score is borderline (65-70 range)
- Any high severity red flag
- Candidate's overallScore differs from resumeFitScore by > 30 points
- Bias audit returned 'flagged_for_review'

## Recommendation Output Structure
```typescript
interface HiringRecommendation {
  decision: Recommendation;
  confidence: number;              // 0-100
  topReasons: string[];            // 3 reasons for decision
  risksIfHired: string[];          // For hire/strong_hire
  requiresHumanReview: boolean;
  reviewReason?: string;
}
```
