# Interview Session Manager — Examples

## Example 1: Session Initialization
```typescript
const session = await initializeSession({
  enterpriseId: 'ent_nexus_001',      // From JWT
  candidateId: 'cand_abc123',
  roleId: 'role_pm_senior',
  type: 'standard',
  token: generateHMACToken(candidateId, roleId, secret),
  expiresAt: addHours(new Date(), 48)
});
// Status: 'pending'
// Consent gate: NOT yet passed
```

## Example 2: Consent → Active Transition
```typescript
// Candidate confirms consent checkbox
await writeConsentRecord({ candidateId, sessionId, consentVersion: '2.1', timestamp: now() });
await transitionSession(sessionId, enterpriseId, 'active');
// Publishes: session.active
// Triggers: interviewer-engine to begin
```

## Example 3: Abandoned Session Recovery
```
T+0:00  Session active — interview started
T+0:14  Connection dropped (network timeout)
T+0:16  Reconnection attempt — session still 'active' (within 10-min window)
T+0:16  Session resumed — transcript from T+0:00 to T+0:14 preserved
T+0:31  Interview completes normally
Status: completed ✓
```

## Example 4: Terminal State Protection
```typescript
await transitionSession('sess_123', 'ent_001', 'active');
// throws: "Invalid transition: completed → active"
// Completed sessions cannot be reopened — new session required
```
