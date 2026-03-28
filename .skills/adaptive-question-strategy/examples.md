# Adaptive Question Strategy — Examples

## Example 1: Follow-up Decision
Answer quality: 25/100 (vague, no specifics)
→ Generate targeted follow-up: "Can you give me a specific example from your experience?"

## Example 2: Difficulty Escalation
Answer quality: 90/100 for two consecutive questions
→ Select next question at higher difficulty tier
→ Log: "Candidate performing above benchmark — escalating to senior-level questions"

## Example 3: Coverage Gap Alert
10 minutes remaining, "problem-solving" competency not yet covered
→ Interrupt current question sequence
→ Inject: "Let's shift to how you approach complex problems..."
→ Flag in session: { coverageGap: 'problem-solving', timeConstraint: true }
