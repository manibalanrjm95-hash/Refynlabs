# Product Strategy Engine — Instructions

## RefynLabs Product Strategy Context

**Phase 1 (MVP — Weeks 1-4):** Core interview + scoring + ranking
**Phase 2 (Enterprise Ready — Weeks 5-8):** SWOT, analytics, scheduling, audit trail
**Phase 3 (Intelligence — Weeks 9-16):** Benchmarking, predictive hiring, API
**Phase 4 (B2C — Week 17+):** Mock interview product, candidate-facing tools

## Feature Prioritization Framework (ICE)
- Impact (1-10): Direct effect on North Star Metric (qualified candidates surfaced)
- Confidence (1-10): How sure we are it moves the needle
- Ease (1-10): How easy to build (inverse of effort)
- ICE Score = (Impact × Confidence × Ease) / 100

## Strategic Principles
1. **Enterprise-first:** Every feature must serve the paying customer (HR teams), not just candidates
2. **Workflow fit:** Features should reduce recruiter time, not add new tasks
3. **AI trust:** Show reasoning, not just outputs. Explain WHY a candidate scored X.
4. **Moat building:** Data network effects — more interviews → better benchmarks → better insights
5. **Compliance-by-default:** GDPR/DPDP, bias auditing, AI disclosure baked in — not bolted on

## When to Build vs Buy vs Partner
- Build: Core AI logic, scoring, interview engine (this is the product)
- Buy: Infrastructure (GCP, SendGrid, Stripe), UI primitives (shadcn)
- Partner: HRIS integrations (Greenhouse, Workday), assessment providers (Phase 3)
