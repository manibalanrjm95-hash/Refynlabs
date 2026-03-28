# Interview Pacing Controller — Instructions

## Purpose
An interview that runs out of time before covering critical competencies produces
incomplete evaluation data. This skill is the timekeeper — ensuring every session
ends with maximum signal coverage.

---

## Time Budget Structure

```typescript
interface SessionTimeBudget {
  totalMinutes: number;          // From enterprise config (default: 25)
  warmup: number;                // 3 min (fixed)
  mainInterview: number;         // totalMinutes - 5
  closing: number;               // 2 min (reserved — never cut)
  perQuestionTarget: number;     // mainInterview / questionCount
}

// Default 25-min session:
// Warmup: 3 min | Main: 20 min | Closing: 2 min
// Per question (8 questions): ~2.5 min each
```

## Pacing Checkpoints

At 50% of main interview time:
- Check: Have required competencies started? (min: 50% of required list)
- If behind: Flag to adaptive-question-strategy → skip optional questions

At 75% of main interview time:
- Check: Are there any required competencies not yet started?
- If yes: Inject condensed "lightning round" versions of uncovered required questions

At 90% of main interview time:
- Begin closing sequence preparation
- No new topic categories — only follow-ups on active topics
- Reserve exactly 2 minutes for candidate questions + close

## Over-Index Prevention
If a single question has consumed > 2x its time budget:
- Trigger gentle close: "That's a great example — I want to make sure we cover a
  few more areas. Let's move on to..."
- Mark topic as sufficiently covered regardless of follow-up potential

## Time Warning to Interviewer-Engine
```typescript
interface PacingAlert {
  alertType: 'behind_schedule' | 'over_indexed' | 'closing_imminent';
  minutesRemaining: number;
  uncoveredRequired: string[];
  recommendation: string;
}
```
