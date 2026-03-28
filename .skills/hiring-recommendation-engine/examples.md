# Hiring Recommendation Engine — Examples

## Example 1: Strong Hire
```json
{
  "decision": "strong_hire",
  "confidence": 87,
  "topReasons": [
    "Consistently quantified outcomes across all competency areas",
    "Strong ownership language — takes accountability for failures",
    "Resume fit score 84% — direct experience match to role requirements"
  ],
  "risksIfHired": [
    "May outgrow the role within 18 months — monitor career growth path"
  ],
  "requiresHumanReview": false
}
```

## Example 2: Maybe → Escalate
```json
{
  "decision": "maybe",
  "confidence": 55,
  "topReasons": [
    "Strong technical skills but communication clarity needs development",
    "Limited leadership experience for senior role requirements",
    "Inconsistent performance across different competency areas"
  ],
  "requiresHumanReview": true,
  "reviewReason": "Borderline score with confidence below threshold — requires hiring manager assessment"
}
```

## Example 3: No Hire (Red Flag)
```json
{
  "decision": "no_hire",
  "confidence": 91,
  "topReasons": [
    "Unable to provide specific examples for core role competencies after multiple follow-ups",
    "Attribution pattern: attributed all 4 failure examples solely to external factors",
    "Significant inconsistency in stated experience details across interview"
  ],
  "requiresHumanReview": false
}
```
