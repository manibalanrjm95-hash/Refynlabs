# Fairness Audit Engine — Instructions

## Purpose
Bias-mitigation-engine handles real-time per-score bias correction.
This skill handles macro-level fairness — detecting systemic patterns across
cohorts, time periods, and enterprise accounts that no single-score correction can catch.

---

## Audit Frequency
- Per-session: Basic consistency check (runs in Scoring Service)
- Weekly: Cohort distribution analysis per enterprise per role
- Monthly: Full fairness report for enterprise (optional, available on Enterprise plan)
- On-demand: Triggered by recruiter or compliance team

---

## Disparate Impact Test (4/5ths Rule)

```typescript
// A selection rate for any group < 80% of the highest group = adverse impact
function disparateImpactTest(groups: GroupScoreData[]): DisparateImpactResult {
  const highestPassRate = Math.max(...groups.map(g => g.passRate));
  return groups.map(group => ({
    group: group.label,
    passRate: group.passRate,
    ratio: group.passRate / highestPassRate,
    adverseImpact: (group.passRate / highestPassRate) < 0.8
  }));
}
```

## Question Fairness Audit
For each question in the question bank, check:
- Does average score differ significantly across demographic proxies? (> 15 point gap)
- Does time-to-answer differ significantly? (may indicate language barrier)
- Does abandonment rate spike at this question?

If any flag: recommend question review, do not auto-remove.

## Fairness Report Structure
```
1. Executive Summary — compliance status, key findings
2. Score Distribution Analysis — by role, enterprise, cohort
3. Question-Level Fairness Flags — questions with concerning patterns
4. Recommendations — specific rubric or question adjustments
5. Disclaimer — "Statistical patterns require human interpretation before action"
```

## Data Privacy
All demographic analysis uses proxy signals only (never collected directly).
Proxy signals: language patterns, name analysis (last resort, low confidence).
Enterprises can provide voluntary demographic data from their ATS for deeper analysis.
All fairness data is enterprise-scoped — never cross-enterprise comparison.
