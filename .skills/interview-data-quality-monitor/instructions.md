# Interview Data Quality Monitor — Instructions

## Purpose
Bad data produces bad hiring decisions. This skill is the pipeline health watchdog —
catching data quality issues before they corrupt evaluations or reports.

---

## Data Quality Checks

### 1. Transcript Quality
```typescript
interface TranscriptQualityCheck {
  sessionId: string;
  totalEntries: number;
  minExpected: number;             // Based on session duration
  completeness: number;            // 0-100%
  silenceRatio: number;            // % of session with no transcript
  audioQualityFlags: number;       // Count of audio degradation events
  passed: boolean;
}
// Fail threshold: completeness < 70% OR silenceRatio > 40%
// If failed: flag session for manual review before scoring
```

### 2. Scoring Anomaly Detection
```typescript
// Flag if:
// - Any dimension score is exactly 0 or exactly 100 (likely default/error)
// - Overall score differs from average of dimension scores by > 20 points
// - All dimension scores are identical (copy-paste error pattern)
// - Score produced in < 2 seconds (processing time anomaly)
```

### 3. Pipeline Completeness Check
After `interview.completed` event, verify within 90 seconds:
- [ ] Transcript written to Firestore
- [ ] Scoring Service received event
- [ ] CandidateEvaluation document created
- [ ] Ranking updated
- [ ] Enterprise HR notification sent

If any step missing after 5 minutes: Alert + retry trigger.

### 4. Question Bank Signal Monitoring
Track per question:
- Score variance (< 5 points across 20+ answers = low signal question)
- Abandonment rate (> 15% = problematic question)
- Time-to-answer distribution (outliers suggest comprehension issues)

---

## Alert Routing

| Issue | Severity | Alert Target |
|-------|----------|-------------|
| Transcript < 70% complete | HIGH | Engineering + Enterprise HR |
| Scoring anomaly (0 or 100) | MEDIUM | Engineering |
| Pipeline step missing > 5min | HIGH | Engineering (PagerDuty) |
| Question signal degradation | LOW | Product team (weekly batch) |
| Firestore inconsistency | HIGH | Engineering |
