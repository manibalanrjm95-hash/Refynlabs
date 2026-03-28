# Interview Pacing Controller — Examples

## Example 1: Normal Pacing (25 min session)
```
T+0:00  Warm-up begins
T+3:00  Main interview: Q1 (background) — 2.5 min budget
T+5:30  Q2 (execution competency) — 2.5 min budget
T+8:00  Q3 (problem solving) — 2.5 min budget
[50% checkpoint — 3/6 required competencies covered ✓]
T+10:30 Q4 (collaboration)
T+13:00 Q5 (leadership)
[75% checkpoint — 5/6 covered ✓]
T+15:30 Q6 (resilience — final required)
T+18:00 Follow-up on Q3 (optional, time allows)
T+21:00 [90% checkpoint] — begin closing prep
T+23:00 Closing: candidate questions
T+25:00 Session end ✓
```

## Example 2: Behind Schedule Recovery
```
T+12:00 [50% checkpoint]
Status: Only 2/6 required competencies covered (Q1 took 7 min due to long answers)

Alert: { alertType: 'behind_schedule', uncoveredRequired: ['resilience','leadership','collaboration','problemSolving'] }

Action: adaptive-question-strategy receives alert
→ Skip 2 optional questions
→ Use condensed question versions for remaining required competencies
→ Target 90 seconds per remaining question instead of 2.5 min
```

## Example 3: Over-Index Prevention
```
Q4 started at T+10:00. Now T+15:30. Budget per question: 2.5 min. Spent: 5.5 min.

Trigger: "over_indexed" alert
Interviewer-engine receives: "Gently close this topic and move on."

AI: "That's really useful — I want to make sure we get to a couple more areas
    before we wrap up. Let's move on..."
```
