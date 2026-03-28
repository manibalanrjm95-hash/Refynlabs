# Interview Difficulty Calibration — Examples

## Example 1: Escalation Arc (Strong Candidate)
```
Q1 (D2): Score 85 → consecutiveStrong: 1
Q2 (D2): Score 91 → consecutiveStrong: 2 → ESCALATE to D3
Q3 (D3): Score 88 → consecutiveStrong: 1
Q4 (D3): Score 83 → consecutiveStrong: 2 → ESCALATE to D4
Q5 (D4): Score 79 → no change (below 80 threshold)
Q6 (D4): Score 72 → consecutiveWeak: 1 → no change yet

Final difficulty arc: [2,2,3,3,4,4] — strong candidate, well-calibrated
```

## Example 2: De-escalation (Struggling Candidate)
```
Q1 (D2): Score 71 → baseline
Q2 (D2): Score 38 → consecutiveWeak: 1
Q3 (D2): Score 32 → consecutiveWeak: 2 → DE-ESCALATE to D2 min (floor prevention)

Note: Floor is D2 post warm-up. Cannot go to D1 in main interview.
Signal: Candidate is below role benchmark. Notify hiring-recommendation-engine
with context: "Candidate struggled at baseline difficulty — below role benchmark."
```

## Example 3: Question Bank Calibration Feedback
```
Question: "Design a CRDT-based conflict resolution system for distributed document editing"
Difficulty tag: D4
Cohort avg score: 28/100 (across 34 candidates at Senior Engineer level)
→ Flag: question may be miscalibrated as D4, actual difficulty D5
→ Pass to interview-data-quality-monitor: recommended_difficulty_tag: 5
```
