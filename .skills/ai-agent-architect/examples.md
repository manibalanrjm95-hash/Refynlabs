# AI Agent Architect — Examples

## Example 1: Full Interview Pipeline Flow
```
1. Candidate starts interview
   → interviewer-engine starts VoiceProvider session
   → Publishes: interview.started

2. During interview (real-time)
   → Each answer → adaptive-question-strategy decides next question
   → conversation-intelligence generates follow-ups
   → voice-interaction-optimizer manages pacing

3. Interview ends
   → interviewer-engine publishes: interview.completed
   → VoiceProvider session closed, transcript saved

4. Scoring pipeline (async, triggered by interview.completed)
   → candidate-evaluation-engine orchestrates:
      a. answer-quality-evaluator on transcript
      b. emotional-intelligence-analyzer on transcript
      c. skill-signal-detector on transcript
      d. psychometric-analysis on behavioral answers
      e. bias-mitigation-engine on raw scores
   → Publishes: candidate.scored

5. Recommendation + report (triggered by candidate.scored)
   → hiring-recommendation-engine generates decision
   → interview-report-generator builds PDF report
   → candidate-ranking-engine updates role shortlist

Total pipeline time: Interview end → report ready = ~90 seconds
```

## Example 2: Agent Error Recovery
```typescript
// Scoring Service — idempotent handler
pubsub.subscription('interview-completed-scoring').on('message', async (message) => {
  const { sessionId, enterpriseId } = JSON.parse(message.data.toString());
  
  // Check if already scored (idempotency guard)
  const existing = await getEvaluation(sessionId, enterpriseId);
  if (existing?.evaluatedAt) {
    message.ack();
    return;  // Already processed — safe to skip
  }
  
  try {
    await runScoringPipeline(sessionId, enterpriseId);
    message.ack();
  } catch (error) {
    // Don't ack — Pub/Sub will retry with backoff
    console.error('Scoring failed, will retry:', error);
  }
});
```
