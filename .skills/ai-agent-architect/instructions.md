# AI Agent Architect — Instructions

## Multi-Agent Topology for RefynLabs

```
User Request / Interview Event
         │
         ▼
┌─────────────────────┐
│  Intent Router      │  Classifies request type and activates relevant agents
└──────────┬──────────┘
           │
     ┌─────┴──────┐
     ▼            ▼
Interview      Evaluation
Pipeline       Pipeline
     │              │
     ▼              ▼
[interviewer-  [candidate-
  engine]      evaluation-engine]
     │              │
     ▼              ▼
[adaptive-q]  [psychometric-
[conv-intel]   analysis]
     │              │
     └──────┬───────┘
            ▼
    [bias-mitigation-engine]
            │
            ▼
    [hiring-recommendation-engine]
            │
            ▼
    [interview-report-generator]
```

## Agent Communication Contract
All agents communicate via Pub/Sub events — never direct function calls between services.

```typescript
interface AgentEvent {
  eventType: string;          // e.g., 'interview.completed'
  sessionId: string;
  enterpriseId: string;       // ALWAYS included
  payload: Record<string, unknown>;
  timestamp: number;
  sourceAgent: string;
}
```

## Pipeline Stages and SLA

| Stage | Agent | Max Latency |
|-------|-------|-------------|
| Interview | interviewer-engine | Real-time (< 200ms voice) |
| Scoring | candidate-evaluation-engine | < 60 seconds post-interview |
| Recommendation | hiring-recommendation-engine | < 10 seconds post-scoring |
| Report | interview-report-generator | < 30 seconds post-recommendation |
| Ranking update | candidate-ranking-engine | < 15 seconds post-scoring |

## Error Recovery Patterns
- All pipeline stages are idempotent (can be retried safely)
- Failed stages publish to `pipeline.error` topic for dead-letter handling
- Partial completion is recoverable — agents resume from last successful checkpoint
- No cascading failures: each agent fails independently
