# Adaptive Question Strategy — Instructions

## Decision Logic

After each candidate answer, evaluate:
1. Answer quality score (from answer-quality-evaluator)
2. Competency coverage map (which areas still need data)
3. Remaining time budget
4. Candidate's current stress/engagement level

## Question Selection Algorithm

```typescript
function selectNextQuestion(
  answerQuality: number,        // 0-100
  coverageMap: CoverageMap,     // competency → covered boolean
  timeRemaining: number,        // seconds
  engagementLevel: number       // 0-100 from emotional-intelligence-analyzer
): NextQuestionDecision {

  // Low quality answer → follow-up first
  if (answerQuality < 40) {
    return { type: 'followup', priority: 'high' };
  }

  // Critical competency uncovered and time allows → go there
  const uncoveredCritical = coverageMap.getCriticalUncovered();
  if (uncoveredCritical && timeRemaining > 180) {
    return { type: 'next', competency: uncoveredCritical };
  }

  // Low engagement → softer question, rebuild rapport
  if (engagementLevel < 30) {
    return { type: 'next', difficulty: 'easier', style: 'open' };
  }

  // Good performance + time → escalate difficulty
  if (answerQuality > 80 && timeRemaining > 300) {
    return { type: 'next', difficulty: 'harder' };
  }

  return { type: 'next', difficulty: 'same' };
}
```

## Competency Coverage Requirements
All required competencies must be covered before session close.
If time is short, skip optional competencies, never skip required ones.
Log coverage gaps in session metadata for evaluator context.
