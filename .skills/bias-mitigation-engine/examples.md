# Bias Mitigation Engine — Examples

## Example 1: Score Normalization (Halo Effect)
Raw scores after exceptional Q2 answer:
Q1: 72, Q2: 96, Q3: 89, Q4: 91, Q5: 87
Score variance: 24 points (high — possible halo from Q2)
→ Apply normalization: Q3-Q5 scores adjusted toward pre-Q2 baseline
→ Adjusted: Q3: 81, Q4: 83, Q5: 79

## Example 2: Prohibited Question Detection
Question candidate was asked: "So what does your schedule look like — do you have family commitments?"
→ PROHIBITED: family status question
→ Action: Flag session for compliance review, exclude answer from scoring, alert enterprise admin

## Example 3: Cohort Bias Alert (BigQuery)
Analysis: Candidates from non-English-first-language backgrounds scoring 18 points lower
on "communication" dimension across 3 enterprises over 90 days
→ Flag: Systematic communication scoring bias detected
→ Action: Suspend communication scoring pending rubric review
→ Notify: Anthropic AI Safety + Enterprise admins
