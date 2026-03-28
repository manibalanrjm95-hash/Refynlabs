# RefynLabs AI Orchestrator — Examples

## Example 1: "Build the Candidate Ranking Dashboard (F21)"

**Classification:** UI/UX Build + Business Logic
**Skills activated:** ux-product-designer, frontend-architect, candidate-ranking-engine

**Build Package output:**

```
PROMPT 1 — Antigravity
"Build the RefynLabs Candidate Ranking Dashboard page shell at /enterprise/roles/[roleId]/candidates.
Use the RefynLabs design system: dark background #0A0A0F, Syne headings, DM Mono data.
Include: top filter bar (role selector, date range), main ranking list area (empty state placeholder),
sidebar with role summary stats. No logic yet — layout and routing only."

PROMPT 2 — Claude Code
"Implement the Candidate Ranking Dashboard business logic for RefynLabs.
- Hook: useRankedCandidates(roleId) — fetches from /api/v1/rankings?roleId=X with JWT auth
- Component: CandidateRankCard — shows rank, name, score bar (purple→teal gradient), recommendation badge
- Filter state: useRankingFilters — handles role/date filter with URL sync
- Loading state: skeleton cards, RefynLabs shimmer style
- Empty state: 'No candidates ranked yet' with CTA to send interview links
- Multi-tenant: all queries scoped by enterpriseId from JWT, never exposed in URL"

PROMPT 3 — Gemini Code Assist
"Write Firestore security rules for enterprises/{enterpriseId}/roles/{roleId}/rankings.
Rules must: allow read only if request.auth.token.enterpriseId == enterpriseId,
deny all writes from client SDK (rankings written by Scoring Service only),
enforce required fields: rank, candidateId, overallScore, evaluatedAt."

PROMPT 4 — Claude Code
"Wire the Candidate Ranking Dashboard: connect useRankedCandidates to CandidateRankCard list,
add error boundary, implement filter-to-query param sync, add audit log call on
'shortlist_viewed' action via auditLog() utility."
```

---

## Example 2: "Design the answer scoring pipeline"

**Classification:** Candidate Evaluation
**Skills activated:** answer-quality-evaluator → bias-mitigation-engine → candidate-evaluation-engine

**Orchestrated output:**

```
Pipeline design:
1. answer-quality-evaluator scores each transcript entry (reasoning, clarity, specificity, completeness, relevance)
2. bias-mitigation-engine validates scores for halo/horn effect and demographic proxy bias
3. candidate-evaluation-engine aggregates into CandidateEvaluation with SWOT, red flags, competency map

All triggered by: interview.completed Pub/Sub event
Service: Scoring Service (Cloud Run)
SLA: < 60 seconds from interview end to evaluation complete
```

---

## Example 3: "What features should we build in Phase 2?"

**Classification:** Product Strategy
**Skills activated:** product-strategy-engine + growth-engine

**Orchestrated output:**

```
Phase 2 Priority Order (ICE scored):
1. SWOT Analysis (F18) — ICE: 4.2 — differentiator vs ATS, high enterprise value
2. Sentiment Arc (F23) — ICE: 3.8 — enriches reports, reuses existing data
3. Custom Scoring Rubric (F22) — ICE: 3.6 — enterprise retention driver
4. PDF Export (F25) — ICE: 3.5 — enterprise procurement requirement
5. Analytics Dashboard (F41) — ICE: 3.3 — pipeline health visibility for hiring managers

Growth note: F22 (Custom Rubric) creates switching cost — prioritize for any enterprise
at risk of churning after MVP. Once they've built their rubric in RefynLabs, migration cost is high.
```

---

## Example 4: "Build the live voice interview session UI"

**Classification:** UI Build + Interview Flow
**Skills activated:** ux-product-designer, interviewer-engine, voice-interaction-optimizer

**Architecture check (Step 2):**
```
✓ VoiceProvider interface — yes (GeminiLiveProvider implements VoiceProvider)
✓ Consent gate — yes (session only starts after consentRecord written)
✓ enterpriseId — yes (in session document, from JWT)
✓ HMAC session token — yes (in URL, validated server-side)
```

**Design check (Step 3):**
```
✓ Full-screen dark canvas #0A0A0F
✓ Central audio waveform: purple-to-teal gradient bars, animated
✓ Syne font for candidate name
✓ DM Mono for session metadata
✓ Minimal UI — candidate focus on conversation
```
