# Hiring Signal Aggregator — Examples

## Example 1: Strong Signal Bundle (No Conflicts)
```json
{
  "aggregatedScore": 83,
  "confidenceInterval": [79, 87],
  "topPositiveSignals": [
    { "signal": "Reasoning Depth", "strength": 91, "evidence": "Level 4-5 reasoning demonstrated across 4 answers" },
    { "signal": "Learning Agility", "strength": 87, "evidence": "3 genuine failure-to-learning examples with behavior change" },
    { "signal": "Problem Solving", "strength": 84, "evidence": "First-principles approach, named trade-offs in all solutions" }
  ],
  "topNegativeSignals": [
    { "signal": "Skill Signal Fit", "strength": -18, "evidence": "GraphQL gap — required skill not demonstrated" }
  ],
  "signalConflicts": [],
  "requiresHumanReview": false
}
```

## Example 2: Signal Conflict → Human Review
```json
{
  "signalConflicts": [
    {
      "signal1": { "source": "competencyScores.leadership", "value": 82 },
      "signal2": { "source": "emotionalIntelligence.selfAwareness", "value": 28 },
      "delta": 54,
      "resolution": "flag_for_review"
    }
  ],
  "requiresHumanReview": true
}
```
Note: High leadership score but low self-awareness — unusual pattern.
May indicate performative leadership claims without genuine insight.
Human reviewer should probe in final round.
