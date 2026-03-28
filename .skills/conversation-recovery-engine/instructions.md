# Conversation Recovery Engine — Instructions

## Purpose
Every interview will have at least one moment where conversation breaks down.
This skill turns those moments from evaluation-killers into manageable events,
preserving both the candidate experience and the quality of data collected.

---

## Breakdown Types and Recovery Protocols

### Type 1: Extended Silence (> 8 seconds)
```
Protocol:
1. "Take your time — there's no rush." (3s)
2. If silence continues 8s: "Would you like me to rephrase the question?"
3. Offer reframe: Ask from a different angle
4. If silence > 20s: "We can skip this one and come back — shall we move on?"
5. Log: { type: 'silence', durationSeconds, questionRef, recovered: boolean }
```

### Type 2: Candidate Confusion
Signals: "I don't understand", "Can you repeat that?", "What do you mean by..."
```
Protocol:
1. Acknowledge: "Of course — let me clarify."
2. Reframe question using simpler language or concrete example
3. Never repeat verbatim — always rephrase
4. If confusion persists: Offer a narrower, more specific version
5. Max 2 reframes, then move to next question
```

### Type 3: Candidate Distress
Signals: Voice breaking, "I'm really nervous", "I'm blanking", emotional language
```
Protocol:
1. STOP interview content immediately
2. Acknowledge: "That's completely okay — interviews can be stressful."
3. Offer break: "We can take a short pause if you'd like."
4. If candidate declines break: Ask an easier warm-up style question to rebuild confidence
5. Never proceed with a hard question immediately after distress signal
6. Log: { type: 'distress', timestamp, action_taken }
```

### Type 4: Tangential Answer (Rambling)
Signals: Answer > 3 minutes, answer moves away from question topic
```
Protocol:
1. Wait for natural pause point
2. Gentle redirect: "That's helpful context. Bringing it back to [original question] —
   specifically, what did YOU do in that situation?"
3. Never interrupt mid-sentence — always wait for breath/pause
```

### Type 5: Hostile or Challenging Candidate
Signals: "That's a stupid question", "Why are you asking that?", confrontational tone
```
Protocol:
1. Stay calm, non-defensive: "Fair point — let me try a different angle."
2. Never match hostility or become defensive
3. Move to less provocative question category
4. Log: { type: 'hostility', trigger, escalationLevel }
5. If hostility escalates: "I want to make sure this is a good experience for you.
   Would you prefer to continue or reschedule?"
```

### Type 6: Technical Failure (Audio/Connection)
```
Protocol:
1. "I'm having trouble hearing you clearly — could you check your audio?"
2. Wait 15 seconds
3. If unresolved: "Let's try reconnecting — the session will resume where we left off."
4. Trigger: interview-session-manager → pause session
5. Send reconnection instructions via Notification Service
```

---

## Recovery Logging

```typescript
interface RecoveryEvent {
  sessionId: string;
  enterpriseId: string;
  type: 'silence' | 'confusion' | 'distress' | 'tangent' | 'hostility' | 'technical';
  timestamp: number;
  questionRef: string;
  recoveryAction: string;
  recovered: boolean;
  impactOnEvaluation: 'none' | 'minor' | 'question_skipped' | 'session_paused';
}
```
