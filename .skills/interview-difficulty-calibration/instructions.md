# Interview Difficulty Calibration — Instructions

## Purpose
Maximize evaluation signal by keeping the candidate in their "productive challenge zone" —
hard enough to differentiate, easy enough to not shut down conversation.

---

## Difficulty Scale (1–5)

| Level | Description | When to Use |
|-------|-------------|------------|
| 1 | Warm-up / definitional | Opening questions only |
| 2 | Standard for role level | Default starting point |
| 3 | Above-average challenge | After 2 strong answers |
| 4 | Senior/stretch challenge | Consistently high performer |
| 5 | Principal/staff-level | Top 5% signal only |

---

## Calibration Algorithm

```typescript
interface DifficultyState {
  current: 1 | 2 | 3 | 4 | 5;
  consecutiveStrong: number;   // Answers scoring > 80
  consecutiveWeak: number;     // Answers scoring < 40
  roleBaseline: 1 | 2 | 3 | 4 | 5;  // From talent-benchmarking
}

function calibrate(state: DifficultyState, latestScore: number): DifficultyState {
  if (latestScore > 80) {
    state.consecutiveStrong++;
    state.consecutiveWeak = 0;
    if (state.consecutiveStrong >= 2 && state.current < 5) {
      state.current = Math.min(5, state.current + 1) as any;
      state.consecutiveStrong = 0;
    }
  } else if (latestScore < 40) {
    state.consecutiveWeak++;
    state.consecutiveStrong = 0;
    if (state.consecutiveWeak >= 2 && state.current > 1) {
      state.current = Math.max(1, state.current - 1) as any;
      state.consecutiveWeak = 0;
    }
  }
  return state;
}
```

## Ceiling/Floor Prevention
- Never drop below difficulty 2 after warm-up (even for struggling candidates)
- Never exceed difficulty 4 unless candidate has scored > 80 on 3+ consecutive questions
- Difficulty 5 reserved for candidates exceeding role benchmark by > 15 points

## Post-Session Feedback Loop
Track difficulty arc per session. If enterprise cohort consistently scores < 50% on
a difficulty-4 question → flag question for downgrade in question bank.
Pass to `interview-data-quality-monitor` for question bank health tracking.
