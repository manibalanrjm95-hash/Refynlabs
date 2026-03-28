# Interview Integrity Engine — Examples

## Example 1: Low Risk (Inconsistency)
```json
{
  "overallRiskLevel": "low",
  "riskScore": 18,
  "flags": [
    {
      "type": "inconsistency",
      "severity": "low",
      "evidence": "Stated team of 5 in Q3, team of 7 in Q8 for same project period",
      "confidence": 62
    }
  ],
  "requiresHumanReview": false
}
```
Note: Single inconsistency, low confidence — common memory variation. No action needed.

## Example 2: High Risk (Impersonation Signal)
```json
{
  "overallRiskLevel": "high",
  "riskScore": 78,
  "flags": [
    {
      "type": "impersonation",
      "severity": "high",
      "evidence": "Resume claims 7 years React experience. Technical follow-up on React hooks revealed inability to explain useState vs useReducer difference. Follow-up on claimed Redux architecture project: candidate could not describe reducer pattern.",
      "confidence": 84
    }
  ],
  "requiresHumanReview": true,
  "autoDisqualify": false
}
```
→ Notification sent to enterprise HR: "High integrity risk flag — human review required before proceeding."

## Example 3: AI Pattern Detection
Observation: All 8 answers had STAR structure with 0 filler words, uniform 90-second duration,
and vocabulary complexity inconsistent with follow-up conversation.

```json
{
  "type": "ai_pattern",
  "severity": "medium",
  "evidence": "8/8 answers follow identical structural template with no natural variation. Response timing variance: 2.1s (unusually low). Follow-up vocabulary complexity 40% lower than primary answers.",
  "confidence": 71
}
```
