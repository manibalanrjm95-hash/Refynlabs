# Fairness Audit Engine — Examples

## Example 1: Disparate Impact Detection
```
Enterprise: TechCorp | Role: Software Engineer | Period: Q1 2026 | N=142

Group A (native English speakers): Pass rate 68%
Group B (non-native English speakers, detected via language proxy): Pass rate 41%

Ratio: 0.60 — BELOW 4/5ths threshold (0.80)
→ Adverse impact detected on "Communication" dimension
→ Recommendation: Review communication scoring rubric for language bias
→ Alert: Compliance notification sent to TechCorp HR admin
```

## Example 2: Question-Level Flag
```
Question: "Walk me through how you'd architect a system for [US-specific financial concept]"
Average score (candidates with US financial background): 74
Average score (candidates without US financial background): 48
Gap: 26 points — exceeds 15-point threshold

Flag: Cultural knowledge bias — question advantages candidates with US-specific context
Recommendation: Replace with domain-agnostic system design question
```

## Example 3: Monthly Fairness Report Summary
```
REFYNLABS FAIRNESS REPORT — March 2026
Nexus Health | 7 Roles | 234 Interviews

COMPLIANCE STATUS: ✓ PASS (no adverse impact detected this period)

OBSERVATIONS:
• "Collaboration" dimension shows 11-point gap by seniority proxy (borderline)
• Q14 ("Describe your MBA experience") — 100% skip rate for non-MBA candidates
  → Recommended for removal from question bank

RECOMMENDATIONS:
1. Replace Q14 with non-credential-specific collaboration question
2. Monitor "Collaboration" dimension for 2 more reporting periods
```
