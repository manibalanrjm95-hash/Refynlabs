# RefynLabs AI Orchestrator — Instructions

## Purpose
This is the master skill. It classifies every RefynLabs request and activates
the correct skill chain to produce a complete, architecturally consistent output.

---

## Step 1: Request Classification

Classify the incoming request into one of these domains:

| Domain | Activate Skills |
|--------|----------------|
| **Interview Flow** | interviewer-engine → adaptive-question-strategy → conversation-intelligence → voice-interaction-optimizer |
| **Question Generation** | behavioral-interview-framework + technical-interview-generator |
| **Candidate Evaluation** | candidate-evaluation-engine → psychometric-analysis → skill-signal-detector → bias-mitigation-engine |
| **Hiring Decision** | hiring-recommendation-engine → candidate-ranking-engine |
| **Report/Export** | interview-report-generator |
| **Analytics** | interview-analytics → talent-benchmarking → recruiter-insights-engine |
| **UI/UX Build** | ux-product-designer + frontend-architect |
| **Architecture** | ai-agent-architect + frontend-architect |
| **Product Strategy** | product-strategy-engine + growth-engine |
| **Compliance/Bias** | bias-mitigation-engine (mandatory for all evaluation outputs) |

---

## Step 2: Architecture Invariants (Check Before ANY Output)

These are non-negotiable. Validate every output against them:

```
✓ VoiceProvider interface used (never direct Gemini Live calls)
✓ enterpriseId on every Firestore document and query
✓ HMAC-signed session tokens (not bare UUIDs)
✓ Consent record required before session start
✓ All routes: /api/v1/
✓ TypeScript: strict: true
✓ Secrets: Cloud Secret Manager only
✓ Audit log: auditLog() on every candidate record change
✓ Pub/Sub: significant actions publish events
✓ Candidate-centric data model: candidates/{id}/sessions/{id}
```

---

## Step 3: Design System Invariants (Check for All UI Outputs)

```
✓ Background: #0A0A0F
✓ Cards: glass-bg + glass-border + rounded-xl + backdrop-blur-sm
✓ Headings: Syne font, weight 700
✓ Data/scores: DM Mono font
✓ Primary: #7B61FF, Secondary: #00D4AA
✓ Score bars: gradient from-[#7B61FF] to-[#00D4AA]
✓ shadcn/ui base, RefynLabs token overrides
✓ No hardcoded colors — CSS variables only
```

---

## Step 4: Build Package Format

For every feature build, produce in this order:

```
PROMPT 1 — Antigravity (UI Shell)
  Purpose: Page layout, routing, visual shell
  Delivers: Next.js page structure, navigation, empty component placeholders

PROMPT 2 — Claude Code (Business Logic)
  Purpose: State management, API calls, component logic
  Delivers: All hooks, utilities, data fetching, component implementations

PROMPT 3 — Gemini Code Assist (GCP Integration) [only if needed]
  Purpose: Firestore security rules, Cloud Run config, Vertex AI calls
  Delivers: Security rules, GCP-specific configurations

PROMPT 4 — Claude Code (Integration)
  Purpose: Wire everything together, test edge cases
  Delivers: Integration code, error handling, loading states
```

---

## Step 5: Full Interview Pipeline Coordination

When executing or designing the end-to-end interview flow:

```
1. PRE-INTERVIEW
   ├── ux-product-designer: Candidate prep page + consent UI (F49)
   ├── behavioral-interview-framework: Generate question bank from JD
   └── interviewer-engine: Build system prompt from enterprise config

2. LIVE INTERVIEW
   ├── interviewer-engine: Conduct session via VoiceProvider
   ├── voice-interaction-optimizer: Manage audio UX
   ├── adaptive-question-strategy: Select next question after each answer
   └── conversation-intelligence: Generate follow-ups for weak answers

3. POST-INTERVIEW EVALUATION
   ├── answer-quality-evaluator: Score each answer
   ├── emotional-intelligence-analyzer: Extract sentiment arc
   ├── skill-signal-detector: Extract skill signals
   ├── psychometric-analysis: Evaluate traits
   └── bias-mitigation-engine: Validate and normalize all scores

4. HIRING INTELLIGENCE
   ├── candidate-evaluation-engine: Aggregate all scores into evaluation
   ├── hiring-recommendation-engine: Generate hire/no-hire decision
   ├── candidate-ranking-engine: Update role shortlist
   └── interview-report-generator: Produce PDF report

5. ANALYTICS
   ├── interview-analytics: Update BigQuery analytics
   ├── talent-benchmarking: Update benchmark percentiles
   └── recruiter-insights-engine: Surface insights to hiring manager
```

---

## Step 6: Compliance Checklist (Every Candidate-Facing Feature)

Before any output involving candidate data, verify:

- [ ] Consent screen shown before interview start
- [ ] Consent record written to Firestore
- [ ] AI disclosure statement displayed
- [ ] No prohibited questions (age, family, health, religion, nationality)
- [ ] bias-mitigation-engine applied to all scores
- [ ] Audit log entry created for every score write
- [ ] Report footer includes: "Not for use as sole basis for hiring decisions"

---

## Quick Skill Lookup

```
Need to...                            → Use skill
─────────────────────────────────────────────────────────────
Design interview behavior             → interviewer-engine
Generate behavioral questions         → behavioral-interview-framework
Generate technical questions          → technical-interview-generator
Adapt questions in real-time          → adaptive-question-strategy
Improve interview conversation        → conversation-intelligence
Score an answer                       → answer-quality-evaluator
Analyze confidence/stress signals     → emotional-intelligence-analyzer
Optimize voice audio UX               → voice-interaction-optimizer
Evaluate full candidate               → candidate-evaluation-engine
Analyze psychological traits          → psychometric-analysis
Extract skill signals                 → skill-signal-detector
Ensure fair evaluation                → bias-mitigation-engine
Generate hire/no-hire decision        → hiring-recommendation-engine
Rank candidates for a role            → candidate-ranking-engine
Generate interview report             → interview-report-generator
Analyze hiring trends                 → interview-analytics
Benchmark against industry            → talent-benchmarking
Surface recruiter insights            → recruiter-insights-engine
Design RefynLabs UI components        → ux-product-designer
Define frontend architecture          → frontend-architect
Design agent orchestration pipeline   → ai-agent-architect
Prioritize features / roadmap         → product-strategy-engine
Define growth strategy                → growth-engine
```
