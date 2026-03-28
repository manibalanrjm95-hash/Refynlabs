# Skill Orchestration Optimizer — Instructions

## Purpose
As the skill system grows to 40+ skills, naive sequential orchestration becomes a
latency bottleneck. This skill maps dependencies and finds every opportunity to
run skills in parallel without violating data dependencies.

---

## Dependency Analysis

```typescript
// Skills that can run in PARALLEL (no data dependencies between them):
const PARALLEL_GROUPS = {
  post_transcript: [
    'answer-quality-evaluator',
    'emotional-intelligence-analyzer',
    'skill-signal-detector',
    'reasoning-depth-analyzer',
    'problem-solving-analyzer',
    'learning-agility-detector',
    'interview-integrity-engine',
  ],
  // All of the above can run simultaneously on the same transcript
  // Total time = slowest skill (not sum of all skills)

  post_scoring: [
    'hiring-recommendation-engine',
    'candidate-ranking-engine',    // Can run independently
    'candidate-knowledge-graph',   // Can update independently
  ],
};

// Skills that MUST run sequentially (data dependency):
const SEQUENTIAL_CHAINS = [
  ['answer-quality-evaluator', 'bias-mitigation-engine', 'candidate-evaluation-engine'],
  ['candidate-evaluation-engine', 'hiring-signal-aggregator', 'hiring-recommendation-engine'],
  ['hiring-recommendation-engine', 'interview-report-generator'],
];
```

## Caching Strategy

```typescript
const CACHEABLE_RESULTS = {
  'talent-benchmarking':    { ttl: '1h',   keyBy: ['roleId', 'enterpriseId'] },
  'behavioral-interview-framework': { ttl: '24h', keyBy: ['roleId', 'enterpriseId'] },
  'bias-mitigation-engine': { ttl: '30m',  keyBy: ['enterpriseId'] },  // rubric weights
};
// Cache in Cloud Memorystore (Redis)
```

## Optimized Pipeline Blueprint

```
interview.completed event
         │
    ┌────┴────────────────────────────────────┐
    │         PARALLEL GROUP 1 (all at once)  │
    ├─ answer-quality-evaluator               │
    ├─ emotional-intelligence-analyzer        │
    ├─ skill-signal-detector                  │
    ├─ reasoning-depth-analyzer               │
    ├─ problem-solving-analyzer               │
    ├─ learning-agility-detector              │
    └─ interview-integrity-engine             │
         │ (await all complete)               │
    ┌────▼─────────┐                          │
    │ bias-mitig.  │  ← requires all above    │
    └────┬─────────┘                          │
    ┌────▼──────────────────┐                 │
    │ hiring-signal-        │                 │
    │ aggregator            │                 │
    └────┬──────────────────┘                 │
    ┌────┴──────────────────────────────┐     │
    │ PARALLEL GROUP 2                  │     │
    ├─ hiring-recommendation-engine     │     │
    ├─ candidate-ranking-engine         │     │
    └─ candidate-knowledge-graph update │     │
         │ (await recommendation)            │
    ┌────▼─────────────────┐                 │
    │ interview-report-     │                 │
    │ generator             │                 │
    └──────────────────────┘

Estimated time savings vs sequential: ~65% reduction in pipeline latency
```
