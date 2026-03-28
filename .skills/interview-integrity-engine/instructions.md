# Interview Integrity Engine — Instructions

## Purpose
Protect evaluation integrity while being fair to candidates.
This skill flags, it does not penalize. All flags require human review before
any action is taken. Never automatically disqualify based on integrity signals.

---

## Risk Categories

### 1. Answer Inconsistency
Detected by: candidate-context-memory `consistencyFlags`
Examples: Team size changes, timeline contradictions, role title discrepancies
Risk level: Low–Medium (memory errors are common; only flag if 3+ inconsistencies)

### 2. AI-Generated Response Patterns
Signals:
- Unusually structured answers (perfect STAR every time with no hesitation)
- Vocabulary inconsistency (sophisticated written language, simpler spoken follow-ups)
- Resume claims knowledge of X, but follow-up questions reveal surface-level understanding
- Response time anomalies (very fast, very uniform answer lengths)
Risk level: Medium–High (requires human review before any action)

### 3. Coaching Detection
Signals:
- Earpiece-style pauses (2-4 second delays before every answer)
- Answers contain unexpectedly niche company-specific details not in JD
- Sudden vocabulary/complexity shift mid-interview
Risk level: Medium

### 4. Impersonation
Signals:
- Resume claims 10 years experience; technical answers reveal junior knowledge
- Candidate says they built X; follow-up on X reveals no working knowledge
- Voice characteristic anomalies (not flagged by AI — human review only)
Risk level: High

---

## Integrity Risk Score

```typescript
interface IntegrityAssessment {
  sessionId: string;
  enterpriseId: string;
  overallRiskLevel: 'low' | 'medium' | 'high';
  riskScore: number;              // 0-100
  flags: IntegrityFlag[];
  requiresHumanReview: boolean;
  autoDisqualify: false;          // ALWAYS false — never auto-disqualify
}

interface IntegrityFlag {
  type: 'inconsistency' | 'ai_pattern' | 'coaching' | 'impersonation';
  severity: 'low' | 'medium' | 'high';
  evidence: string;
  confidence: number;             // 0-100
}
```

## Hard Rules
- `autoDisqualify` is ALWAYS `false` — this field cannot be set to `true` by any code path
- All `high` severity flags trigger immediate human review notification
- Integrity flags are NEVER shown to candidates
- Enterprise HR is notified of high-risk sessions within 5 minutes
- Low/medium flags are surfaced in the interview report footer only
