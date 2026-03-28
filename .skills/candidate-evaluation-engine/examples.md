# Candidate Evaluation Engine — Examples

## Example 1: Strong Candidate Output
```json
{
  "overallScore": 84,
  "confidenceInterval": [79, 89],
  "competencyScores": {
    "leadership": { "score": 88, "weight": 0.30, "evidence": ["Led 8-person team through 3-month migration with zero attrition"] },
    "problemSolving": { "score": 82, "weight": 0.25, "evidence": ["Diagnosed root cause in 2 days, proposed phased solution"] },
    "communication": { "score": 79, "weight": 0.20, "evidence": ["Clear structure, used data to support every claim"] }
  },
  "swot": {
    "strengths": ["Strong ownership language", "Quantified every outcome", "Self-aware about development areas"],
    "weaknesses": ["Limited experience with distributed systems at scale"],
    "opportunities": ["Strong upward trajectory in current role"],
    "threats": ["May be overqualified for IC role, monitor for ambition mismatch"]
  },
  "redFlags": [],
  "recommendation": "hire",
  "recommendationConfidence": 82
}
```

## Example 2: Red Flag Tagging
```json
{
  "redFlags": [
    {
      "category": "Attribution",
      "evidence": "Candidate attributed all failures to team/manager in 4 of 5 challenges asked",
      "severity": "medium"
    },
    {
      "category": "Consistency",
      "evidence": "Stated team size as '5 people' in Q3 and '12 people' in Q8 for same project",
      "severity": "low"
    }
  ]
}
```
