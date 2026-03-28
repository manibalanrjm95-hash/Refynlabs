# Interview Data Quality Monitor — Examples

## Example 1: Incomplete Transcript Alert
```json
{
  "sessionId": "sess_abc123",
  "enterpriseId": "ent_nexus",
  "check": "transcript_quality",
  "completeness": 54,
  "issue": "Transcript coverage below 70% threshold",
  "cause": "Audio connection dropped at T+8:30, reconnection took 4 minutes",
  "action": "Session flagged for manual review before scoring proceeds",
  "severity": "HIGH"
}
```

## Example 2: Scoring Anomaly
```json
{
  "sessionId": "sess_xyz456",
  "check": "scoring_anomaly",
  "issue": "All 5 competency dimension scores identical: 75",
  "pattern": "Possible default value propagation bug",
  "action": "Scoring Service notified — rescore triggered",
  "severity": "MEDIUM"
}
```

## Example 3: Pipeline Completeness Failure
```
T+0:00  interview.completed published
T+0:45  Transcript written ✓
T+0:51  Scoring Service received ✓
T+1:20  CandidateEvaluation created ✓
T+5:00  [CHECK] Ranking update — NOT FOUND ✗
T+5:00  [CHECK] HR notification — NOT FOUND ✗

Alert: Pipeline incomplete at 5-minute mark.
→ Retry ranking update and notification
→ Engineering alert (non-critical, retry succeeded)
```

## Example 4: Question Signal Degradation
```
Question: "Describe your experience with agile methodologies"
Score variance (last 30 responses): 3.2 points
All responses cluster between 68-71.
→ Flag: Low signal question — does not differentiate candidates
→ Recommendation: Replace with situation-specific agile question
```
