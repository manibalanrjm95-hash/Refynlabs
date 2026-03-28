# Technical Interview Generator — Examples

## Example 1: Medium Coding Question (Mid-level)
```
Problem: Given an array of interview session durations in minutes, find the maximum
number of sessions that can be scheduled in an 8-hour window without overlap,
where each session needs a 15-minute buffer between them.

Constraints: 1 <= sessions.length <= 1000, 10 <= duration[i] <= 120
Input: [30, 45, 60, 20, 90, 15]
Output: 5

Tags: [greedy, sorting]
Difficulty: medium
```

## Example 2: System Design (Senior)
```
"Design the RefynLabs audio streaming pipeline for real-time voice interviews.
The system needs to handle 10,000 concurrent interview sessions, stream audio
to Gemini Live with < 200ms latency, and store transcripts durably.

Walk me through your architecture decisions."

Evaluate: WebSocket vs WebRTC choice, CDN strategy, fallback handling,
transcript durability pattern, cost at scale.
```

## Example 3: Debugging Scenario
```typescript
// Bug: This Firestore query leaks data across tenants. Find the issue.
async function getCandidates(userId: string) {
  const snapshot = await db
    .collection('candidates')
    .where('status', '==', 'completed')
    .get();
  return snapshot.docs.map(d => d.data());
}
// Expected fix: Add .where('enterpriseId', '==', enterpriseId) from JWT claim
// Root cause: Missing multi-tenant isolation filter
// Prevention: Lint rule requiring enterpriseId filter on all candidate queries
```
