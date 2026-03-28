# Candidate Context Memory — Instructions

## Purpose
Act as the interviewer's working memory. Every significant piece of information
the candidate reveals is tagged, stored, and made available to downstream skills.
Without this, interviews feel repetitive and impersonal.

---

## Context Map Structure

```typescript
interface CandidateContextMap {
  sessionId: string;
  enterpriseId: string;
  candidateId: string;

  // Declared facts
  currentRole: string | null;
  yearsExperience: number | null;
  skills: string[];
  industries: string[];
  notableProjects: { name: string; context: string; questionRef: string }[];

  // Behavioral signals
  claimedStrengths: string[];
  acknowledgedWeaknesses: string[];
  motivators: string[];
  avoidancePatterns: string[];   // Topics candidate deflects from

  // Coverage tracking
  topicsCovered: string[];
  competenciesCovered: string[];
  followUpsPending: { topic: string; reason: string }[];

  // Consistency tracking
  consistencyFlags: { topic: string; q1Ref: string; q2Ref: string; delta: string }[];

  updatedAt: number;
}
```

---

## Operating Rules

1. **Update after every answer.** Context map is a live document — not end-of-session.
2. **Never re-ask what's already in the map.** Check `topicsCovered` before selecting questions.
3. **Flag contradictions immediately.** If Q3 answer conflicts with Q7 answer, add to `consistencyFlags` and pass to `interview-integrity-engine`.
4. **Use context to personalize.** Questions should reference what the candidate said:
   - "You mentioned earlier you worked at a Series B startup — tell me about..."
   - "Building on your example about the API migration..."
5. **Surface pending follow-ups.** If a candidate mentioned something interesting but it wasn't probed, add to `followUpsPending` for `adaptive-question-strategy` to pick up.
6. **Scope by enterpriseId.** Context map is session-scoped and enterprise-isolated. Never leak context across sessions.

---

## Integration Points

| Trigger | Action |
|---------|--------|
| After each transcript entry | Update context map |
| Before next question selection | Inject relevant context into adaptive-question-strategy |
| Contradiction detected | Notify interview-integrity-engine |
| Session complete | Pass full context map to candidate-evaluation-engine |
| New answer enriches prior answer | Update existing map entry, log enrichment |

---

## Context Injection Format

When surfacing context to interviewer-engine before a question:

```typescript
interface ContextInjection {
  relevantPriorFacts: string[];      // "Candidate mentioned Redis expertise in Q2"
  topicsToAvoid: string[];           // Already covered
  suggestedPersonalization: string;  // "Reference their fintech background"
  openFollowUps: string[];           // Unresolved threads from earlier
}
```
