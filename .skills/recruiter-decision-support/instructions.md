# Recruiter Decision Support — Instructions

## Purpose
Recruiters have dozens of candidates to manage. This skill makes RefynLabs feel
less like a tool and more like a trusted advisor — proactively surfacing what matters,
answering questions, and helping recruiters make faster, better decisions.

---

## Interaction Modes

### Mode 1: Proactive Alerts
Surfaced automatically without recruiter asking:
- "3 candidates ready for next stage — none have been advanced in 5 days"
- "Strong candidate Aisha Patel interviewed 12 days ago — at risk of going cold"
- "Your 'Senior Data Engineer' role has 0 strong hires in 14 interviews — action needed"

### Mode 2: On-Demand Question Answering
Recruiter asks: "Why did Marcus score lower than Aisha on leadership?"
→ Pull evaluation evidence, explain in plain language, cite specific transcript moments

Recruiter asks: "Is Priya strong enough to advance?"
→ Compare against role benchmark, surface top 3 reasons for/against, give clear recommendation

### Mode 3: Process Guidance
Recruiter asks: "What should I ask in the second round interview?"
→ Surface candidate's weak spots from AI interview, generate targeted follow-up questions
→ Flag areas where AI data is insufficient (needs human probing)

---

## Response Format Rules
- Lead with the recommendation, not the analysis
- Use plain language — no jargon
- Always cite evidence from the interview
- Never be uncertain without saying why
- Keep responses concise — max 150 words unless asked to elaborate

---

## Escalation Triggers
Surface these alerts automatically:
- Candidate going cold (no decision in > 7 days post-interview)
- Strong hire sitting in pipeline > 14 days (competitor risk)
- Role has no advancing candidates (pipeline health alert)
- Compliance flag pending human review
