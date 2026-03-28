# Candidate Context Memory — Examples

## Example 1: Context Map After 3 Questions

```json
{
  "sessionId": "sess_hmac_abc123",
  "candidateId": "cand_001",
  "currentRole": "Senior Backend Engineer at Stripe",
  "yearsExperience": 6,
  "skills": ["Go", "Kubernetes", "PostgreSQL", "Redis", "gRPC"],
  "notableProjects": [
    {
      "name": "Payment retry system",
      "context": "Rebuilt idempotent retry logic, reduced duplicate charges by 94%",
      "questionRef": "Q2"
    }
  ],
  "claimedStrengths": ["systems thinking", "debugging under pressure"],
  "topicsCovered": ["background", "technical depth", "failure handling"],
  "competenciesCovered": ["problemSolving", "execution"],
  "followUpsPending": [
    {
      "topic": "Team collaboration",
      "reason": "Candidate mentioned leading a team of 4 but didn't elaborate on team dynamics"
    }
  ],
  "consistencyFlags": []
}
```

## Example 2: Personalized Question Using Context

Without context:
> "Tell me about a time you worked under pressure."

With candidate-context-memory injecting prior facts:
> "You mentioned rebuilding Stripe's payment retry system under a tight deadline —
>  that sounds like high-pressure work. Can you walk me through how you managed
>  the engineering team through that crunch period?"

---

## Example 3: Contradiction Detection

Q3 answer: "I managed a team of 8 engineers on the platform rebuild."
Q9 answer: "It was just me and one other engineer on that project."

```json
{
  "consistencyFlags": [
    {
      "topic": "Team size on platform rebuild",
      "q1Ref": "Q3",
      "q2Ref": "Q9",
      "delta": "Team size stated as 8 in Q3, then 2 in Q9 for seemingly same project"
    }
  ]
}
```
→ Passed to interview-integrity-engine for severity classification.

## Example 4: Preventing Redundant Question

adaptive-question-strategy attempts to select "Tell me about your experience with distributed systems."
Context map check: `topicsCovered` contains "distributed systems" (covered in Q4).
→ Question blocked. Next competency-priority question selected instead.
