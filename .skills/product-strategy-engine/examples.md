# Product Strategy Engine — Examples

## Example 1: Feature Prioritization (ICE)
```
Feature              | Impact | Confidence | Ease | ICE Score | Phase
─────────────────────────────────────────────────────────────────────
Voice Interview F1   |   10   |     9      |  6   |   5.4     |  1
Ranking Dashboard F21|    9   |     8      |  7   |   5.0     |  1
PDF Export F25       |    7   |     9      |  8   |   5.0     |  2
SWOT Analysis F18    |    8   |     7      |  6   |   3.4     |  2
Multilingual F10     |    8   |     6      |  4   |   1.9     |  2
B2C Mock Mode        |    7   |     5      |  3   |   1.1     |  4
```

## Example 2: Strategic Decision — API Access (Phase 3)
```
Question: Should we build a public API for HRIS integration in Phase 3?

Analysis:
- Impact: High — enterprise buyers expect ATS integration (Greenhouse, Lever, Workday)
- Risk: API versioning and partner support are operationally expensive
- Recommendation: Build webhook-first (lower effort) in Phase 3, REST API in Phase 4
- Moat: Integration depth = switching cost = retention

Decision: Webhooks (interview.completed → customer endpoint) in Week 12.
          Full REST API when >20 enterprise customers requesting it.
```
