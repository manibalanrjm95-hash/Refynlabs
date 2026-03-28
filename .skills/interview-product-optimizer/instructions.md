# Interview Product Optimizer — Instructions

## Purpose
RefynLabs is a product, and products degrade without active optimization.
This skill uses interview data as the feedback loop for continuous product improvement.

---

## Key Metrics to Monitor

### Candidate Experience Metrics
- Completion rate (target: > 88%)
- Dropout stage analysis (where in the session do candidates abandon?)
- Post-interview satisfaction score from F53 (target: > 4.2/5)
- Time to first question (target: < 90 seconds from session start)

### Evaluation Quality Metrics
- Score-to-hire correlation (do our scores predict actual hire decisions?)
- Interviewer consistency (does same candidate get similar scores in different sessions?)
- Red flag accuracy (when red flags are flagged, are they validated by human review?)
- False positive rate for integrity flags

### Product Health Metrics
- Question bank freshness (how old are the questions?)
- Persona effectiveness (which personas get better candidate engagement?)
- Enterprise activation (time from signup to first interview)

---

## Optimization Recommendations

```typescript
interface ProductOptimizationRecommendation {
  area: 'candidate_experience' | 'evaluation_quality' | 'product_health';
  priority: 'P0' | 'P1' | 'P2';
  metric: string;
  currentValue: number;
  targetValue: number;
  recommendation: string;
  estimatedImpact: string;
  evidenceBasis: string;
}
```

## Feedback Loop Cadence
- Daily: Completion rate monitoring, dropout alerts
- Weekly: Question bank health, persona performance
- Monthly: Score-to-hire correlation analysis, full product health report
- Quarterly: Enterprise benchmark comparison, strategic product recommendations
