# RefynLabs — Interview Brain Architecture

> Runtime engine that powers the AI interviewer. All 9 layers coordinated by the Master Orchestrator.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        INTERVIEW BRAIN RUNTIME                              │
│                    src/interview-brain/orchestrator/                        │
│                                                                             │
│   Candidate                Enterprise Config         Skills System          │
│   (Voice/Browser)          (Firestore)               (.skills/ folder)      │
│        │                        │                         │                 │
│        ▼                        ▼                         ▼                 │
│ ┌──────────────────────────────────────────────────────────────┐            │
│ │               LAYER 1: SESSION MANAGER                       │            │
│ │  session-manager/session-manager.ts                          │            │
│ │  Skills: interview-session-manager                           │            │
│ │  • HMAC token generation    • State machine transitions      │            │
│ │  • Consent gate enforcement • Audit trail (Cloud SQL)        │            │
│ │  • Pub/Sub lifecycle events • Multi-tenant isolation         │            │
│ └──────────────────────┬───────────────────────────────────────┘            │
│                        │ session.activated                                  │
│                        ▼                                                    │
│ ┌──────────────────────────────────────────────────────────────┐            │
│ │               LAYER 2: INTERVIEW ENGINE                      │            │
│ │  interview-engine/interview-engine.ts                        │            │
│ │  Skills: interviewer-engine, behavioral-interview-framework  │            │
│ │          technical-interview-generator, adaptive-question-   │            │
│ │          strategy, interview-difficulty-calibration,         │            │
│ │          interview-pacing-controller                         │            │
│ │  • System prompt builder     • Question bank generation      │            │
│ │  • Adaptive question select  • Difficulty calibration (1-5)  │            │
│ │  • Pacing control (25min)    • VoiceProvider interface       │            │
│ └──────────────────────┬───────────────────────────────────────┘            │
│                        │ question.delivered                                 │
│                        ▼                                                    │
│ ┌──────────────────────────────────────────────────────────────┐            │
│ │           LAYER 3: CONVERSATION INTELLIGENCE                 │            │
│ │  conversation-layer/conversation-layer.ts                    │            │
│ │  Skills: conversation-intelligence, probing-question-        │            │
│ │          generator, conversation-recovery-engine,            │            │
│ │          candidate-context-memory                            │            │
│ │  • Context map (live update)  • Follow-up generation         │            │
│ │  • Probe type selection       • Breakdown recovery (6 types) │            │
│ │  • Tangent redirection        • Consistency flag detection   │            │
│ └──────────────────────┬───────────────────────────────────────┘            │
│                        │ answer.received                                    │
│              ┌─────────┴──────────┐                                         │
│              │  PARALLEL GROUP 1  │  ← Runs simultaneously                 │
│              ▼                    ▼                                         │
│ ┌────────────────────┐  ┌─────────────────────────────────────┐            │
│ │   LAYER 4:         │  │        LAYER 5:                     │            │
│ │   COGNITIVE        │  │   CANDIDATE INTELLIGENCE            │            │
│ │   ANALYSIS         │  │                                     │            │
│ │                    │  │  candidate-intelligence/            │            │
│ │  cognitive-        │  │  candidate-intelligence.ts          │            │
│ │  analysis/         │  │  Skills: skill-signal-detector,     │            │
│ │  cognitive-        │  │    candidate-knowledge-graph,       │            │
│ │  analysis.ts       │  │    candidate-profile-adapter,       │            │
│ │  Skills:           │  │    interview-integrity-engine       │            │
│ │  • answer-quality  │  │  • Skill signal extraction          │            │
│ │  • reasoning-depth │  │  • Knowledge graph update           │            │
│ │  • problem-solving │  │  • Profile type detection           │            │
│ │  • learning-agility│  │  • Integrity assessment             │            │
│ │  • emotional-intel │  │  (never auto-disqualify)            │            │
│ └────────┬───────────┘  └──────────────┬──────────────────────┘            │
│          └─────────┬───────────────────┘                                   │
│                    │ Scores + Signals                                       │
│                    ▼                                                        │
│ ┌──────────────────────────────────────────────────────────────┐            │
│ │               LAYER 6: EVALUATION ENGINE                     │            │
│ │  evaluation-engine/evaluation-engine.ts                      │            │
│ │  Skills: candidate-evaluation-engine, psychometric-analysis  │            │
│ │          bias-mitigation-engine, hiring-signal-aggregator    │            │
│ │  • Competency score aggregation  • SWOT generation           │            │
│ │  • Psychometric analysis         • Red flag detection        │            │
│ │  • Bias mitigation (MANDATORY)   • Weighted composite score  │            │
│ └──────────────────────┬───────────────────────────────────────┘            │
│                        │ evaluation.complete                                │
│                        ▼                                                    │
│ ┌──────────────────────────────────────────────────────────────┐            │
│ │               LAYER 7: HIRING DECISION ENGINE                │            │
│ │  hiring-engine/hiring-engine.ts                              │            │
│ │  Skills: hiring-signal-aggregator, hiring-recommendation-    │            │
│ │          engine, candidate-ranking-engine                    │            │
│ │  • Signal bundle aggregation    • Conflict resolution        │            │
│ │  • AI recommendation reasoning  • Candidate ranking update  │            │
│ │  • Next steps generation        • Human review flagging      │            │
│ └──────────────────────┬───────────────────────────────────────┘            │
│                        │ recommendation.generated                           │
│              ┌─────────┴──────────┐                                         │
│              │  PARALLEL GROUP 2  │  ← Runs simultaneously                 │
│              ▼                    ▼                                         │
│ ┌───────────────────────┐  ┌──────────────────────────────────┐            │
│ │   LAYER 8:            │  │       LAYER 9:                   │            │
│ │   REPORT GENERATOR    │  │   ANALYTICS ENGINE               │            │
│ │                       │  │                                  │            │
│ │  reporting-engine/    │  │  analytics-engine/               │            │
│ │  reporting-engine.ts  │  │  analytics-engine.ts             │            │
│ │  Skills:              │  │  Skills: interview-analytics,    │            │
│ │  • interview-report-  │  │    talent-benchmarking,          │            │
│ │    generator          │  │    recruiter-insights-engine,    │            │
│ │  • recruiter-decision │  │    fairness-audit-engine,        │            │
│ │    -support           │  │    interview-data-quality-       │            │
│ │  • Headline + SWOT    │  │    monitor                       │            │
│ │  • Competency matrix  │  │  • BigQuery writes               │            │
│ │  • Follow-up Qs       │  │  • Benchmark update              │            │
│ │  • Key moments        │  │  • Pipeline health check         │            │
│ └───────────┬───────────┘  └──────────────┬───────────────────┘            │
│             └─────────┬───────────────────┘                                │
│                       │ report.generated                                   │
│                       ▼                                                    │
│              session.completed → Enterprise HR Dashboard                   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Folder Structure

```
src/interview-brain/
├── types/
│   └── index.ts                    ← All shared TypeScript types
├── lib/
│   ├── utils.ts                    ← Firestore, Pub/Sub, Vertex AI, audit log
│   └── voice-provider.ts           ← VoiceProvider interface + GeminiLiveProvider
├── session-manager/
│   └── session-manager.ts          ← Layer 1: Session lifecycle state machine
├── interview-engine/
│   └── interview-engine.ts         ← Layer 2: Question generation + voice coordination
├── conversation-layer/
│   └── conversation-layer.ts       ← Layer 3: Follow-ups, probing, recovery
├── cognitive-analysis/
│   └── cognitive-analysis.ts       ← Layer 4: Reasoning, problem-solving, learning
├── candidate-intelligence/
│   └── candidate-intelligence.ts   ← Layer 5: Skill graph, profile, integrity
├── evaluation-engine/
│   └── evaluation-engine.ts        ← Layer 6: Scoring, SWOT, bias mitigation
├── hiring-engine/
│   └── hiring-engine.ts            ← Layer 7: Signal aggregation, recommendation
├── reporting-engine/
│   └── reporting-engine.ts         ← Layer 8: Structured reports
├── analytics-engine/
│   └── analytics-engine.ts         ← Layer 9: BigQuery, benchmarks, insights
└── orchestrator/
    └── orchestrator.ts             ← Master coordinator: all layers + API

src/app/api/v1/interview-brain/
└── routes.ts                       ← Next.js API route handlers
```

---

## Skill → Layer Mapping

| Layer | Skills Activated |
|-------|-----------------|
| Session Manager | `interview-session-manager` |
| Interview Engine | `interviewer-engine`, `behavioral-interview-framework`, `technical-interview-generator`, `adaptive-question-strategy`, `interview-difficulty-calibration`, `interview-pacing-controller`, `voice-interaction-optimizer` |
| Conversation Layer | `conversation-intelligence`, `probing-question-generator`, `conversation-recovery-engine`, `candidate-context-memory` |
| Cognitive Analysis | `answer-quality-evaluator`, `reasoning-depth-analyzer`, `problem-solving-analyzer`, `learning-agility-detector`, `emotional-intelligence-analyzer` |
| Candidate Intelligence | `skill-signal-detector`, `candidate-knowledge-graph`, `candidate-profile-adapter`, `interview-integrity-engine` |
| Evaluation Engine | `candidate-evaluation-engine`, `psychometric-analysis`, `bias-mitigation-engine` |
| Hiring Decision | `hiring-signal-aggregator`, `hiring-recommendation-engine`, `candidate-ranking-engine` |
| Report Generator | `interview-report-generator`, `recruiter-decision-support` |
| Analytics | `interview-analytics`, `talent-benchmarking`, `recruiter-insights-engine`, `fairness-audit-engine`, `interview-data-quality-monitor` |

---

## Runtime Pipeline

### Phase 1: Initialization (pre-interview)
```
POST /api/v1/interview-brain/sessions
  → SessionManager.initializeSession()
  → Status: pending
  → Consent screen shown to candidate

POST /sessions/{id}/consent
  → SessionManager.activateWithConsent()
  → ConsentRecord written to Firestore
  → Status: active
```

### Phase 2: Live Interview (real-time, per-answer loop)
```
POST /sessions/{id}/start
  → InterviewEngine.buildSystemPrompt()
  → GeminiLiveProvider.startSession()
  → First question delivered

[Candidate speaks → transcript entry created]

POST /sessions/{id}/answer  (called for each answer)
  → PARALLEL: CognitiveAnalysis.analyzeAnswer() + ConversationLayer.updateContext()
  → ConversationLayer.generateFollowUp() OR InterviewEngine.selectNextQuestion()
  → Next response delivered to candidate
  → Loop continues until pacing controller signals 'close'
```

### Phase 3: Post-Interview Pipeline (after session ends)
```
POST /sessions/{id}/complete
  → InterviewEngine.endLiveSession()
  → PARALLEL: CandidateIntelligence.extractSkillSignals() + AnalyticsEngine.runDataQualityCheck()
  → CandidateIntelligence.updateKnowledgeGraph()
  → CandidateIntelligence.assessIntegrity()
  → EvaluationEngine.evaluate()            ← Bias mitigation applied here
  → HiringEngine.aggregateSignals()
  → HiringEngine.generateRecommendation()
  → HiringEngine.updateRanking()
  → PARALLEL: ReportGenerator.generate() + AnalyticsEngine.collectSessionAnalytics() + AnalyticsEngine.updateBenchmark()
  → SessionManager.transitionSession('completed')
  → HR Dashboard notified via Pub/Sub
```

---

## Key Architecture Invariants

Every developer must honour these rules. They are enforced in the code.

1. **VoiceProvider interface** — Never call `GeminiLiveProvider` (or any voice SDK) directly from feature code. Always go through `VoiceProvider`.

2. **enterpriseId on every document** — Every Firestore read/write includes `enterpriseId` in the query. Multi-tenant isolation is enforced at code level, not only security rules.

3. **HMAC-signed session tokens** — Never use bare UUIDs. `generateSessionToken()` in `lib/utils.ts`.

4. **Consent before activation** — `activateWithConsent()` writes a `ConsentRecord` before transitioning to `active`. No interview starts without this.

5. **Bias mitigation is mandatory** — `EvaluationEngine.evaluate()` calls `applyBiasMitigation()` before computing the final score. This step cannot be removed or bypassed.

6. **autoDisqualify is always false** — `IntegrityAssessment.autoDisqualify` cannot be set to `true`. Integrity flags inform humans — they never trigger automatic action.

7. **auditLog on every state change** — All evaluation decisions, transitions, and score computations write to Cloud SQL audit log via `auditLog()`.

8. **Secrets from Secret Manager** — All credentials retrieved via `getSecret()`. No env vars for secrets. No hardcoded values.

9. **All routes under /api/v1/** — API Gateway versioning enforced.

10. **TypeScript strict mode** — `strict: true` in tsconfig. No `any`. No non-null assertions without justification.

---

## Parallelization Map

The orchestrator executes skills in parallel wherever data dependencies allow.

```
Post-transcript (per answer):
  [answer-quality-evaluator]     ─┐
  [emotional-intelligence-anal]  ─┤ ALL PARALLEL → bias-mitigation → scoring
  [skill-signal-detector]        ─┤
  [reasoning-depth-analyzer]     ─┤
  [problem-solving-analyzer*]    ─┤  (* only for problem competencies)
  [learning-agility-detector*]   ─┘  (* only for growth competencies)

Post-interview:
  [skill-signal-detector]        ─┐
  [data-quality-monitor]         ─┘ PARALLEL group 1

  [report-generator]             ─┐
  [analytics-collection]         ─┤ PARALLEL group 2
  [benchmark-update]             ─┘

Estimated pipeline time: ~23 seconds (vs ~47s sequential)
```

---

## Environment Variables Required

```bash
GOOGLE_CLOUD_PROJECT=refynlabs-master
VERTEX_AI_LOCATION=us-central1
STORAGE_BUCKET=refynlabs-audio-transcripts
# All secrets via Cloud Secret Manager — not env vars:
#   SESSION_TOKEN_SECRET
#   AUDIT_SERVICE_URL
#   AUDIT_SERVICE_KEY
```
