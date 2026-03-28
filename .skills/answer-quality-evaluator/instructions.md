# Answer Quality Evaluator — Instructions

## Scoring Dimensions

```typescript
interface AnswerQualityScore {
  reasoning: number;        // 0-100: depth of logic and causal thinking
  clarity: number;          // 0-100: how clearly expressed
  specificity: number;      // 0-100: concrete details vs vague generalities
  completeness: number;     // 0-100: all parts of question addressed
  relevance: number;        // 0-100: answer actually addresses the question asked
  composite: number;        // weighted average
}

const WEIGHTS = { reasoning: 0.30, clarity: 0.20, specificity: 0.25, completeness: 0.15, relevance: 0.10 };
```

## Red Flag Language Patterns
Flag these in answer content (never mention to candidate):
- Blames others exclusively ("It was all their fault")
- Claims no failures ever ("I've never really failed at anything")
- Cannot name specific examples after 2 attempts
- Contradicts earlier answer in same session
- Expresses strong in-group/out-group bias
- Asks prohibited question topics about company

## Scoring Process
1. Transcribe answer chunk (from VoiceProvider)
2. Run NLP analysis for quality signals
3. Generate AnswerQualityScore
4. Pass to adaptive-question-strategy for next action
5. Store in session.scores[questionId] for post-interview evaluation
