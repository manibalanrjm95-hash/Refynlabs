# Interview Session Manager — Instructions

## Purpose
Be the single source of truth for session state. Every service that touches a session
must go through this manager — never write session status directly.

---

## State Machine

```
         ┌──────────┐
         │  PENDING │  ← Session created, link sent
         └────┬─────┘
              │ Consent confirmed + session started
         ┌────▼─────┐
         │  ACTIVE  │  ← Interview in progress
         └────┬─────┘
    ┌─────────┼──────────┬──────────────┐
    ▼         ▼          ▼              ▼
COMPLETED  ABANDONED  EXPIRED      PAUSED
(normal)   (dropout)  (>48h idle)  (candidate requested)
```

## Transition Rules

```typescript
const VALID_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  pending:   ['active', 'expired'],
  active:    ['completed', 'abandoned', 'expired', 'paused'],
  paused:    ['active', 'abandoned', 'expired'],
  completed: [],           // Terminal — no transitions allowed
  abandoned: [],           // Terminal
  expired:   []            // Terminal
};

async function transitionSession(
  sessionId: string,
  enterpriseId: string,
  to: SessionStatus,
  reason?: string
): Promise<void> {
  const session = await getSession(sessionId, enterpriseId);
  if (!VALID_TRANSITIONS[session.status].includes(to)) {
    throw new Error(`Invalid transition: ${session.status} → ${to}`);
  }
  await db.collection('candidates').doc(session.candidateId)
    .collection('sessions').doc(sessionId)
    .update({ status: to, [`${to}At`]: FieldValue.serverTimestamp() });
  await auditLog({ action: `session.${to}`, entityId: sessionId, enterpriseId });
  await pubsub.topic(`session.${to}`).publishMessage({ data: Buffer.from(JSON.stringify({ sessionId, enterpriseId, reason })) });
}
```

## Session Initialization Requirements

Before `pending → active`:
1. Consent record exists in Firestore
2. Enterprise config loaded (persona, rubric, questionBank)
3. HMAC-signed token validated
4. VoiceProvider session initialized

## Expiry Enforcement
Sessions expire 48 hours after creation if not completed.
Cloud Scheduler triggers expiry check every 30 minutes.
Expired sessions are terminal — candidate must request a new link.

## Recovery (Interrupted Sessions)
If a session was `active` and connection dropped:
- Session remains `active` for 10 minutes (reconnection window)
- After 10 min → transition to `abandoned`
- Partial transcripts are preserved for evaluation context
- Candidate receives re-attempt email if enterprise config allows second_chance
