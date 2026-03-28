# Agent Performance Monitor — Instructions

## Purpose
AI agents can degrade silently — latency creep, lower quality outputs, increased
error rates — without obvious visible failures. This skill makes agent health
observable and actionable.

---

## Monitored Agents and SLAs

```typescript
const AGENT_SLAS = {
  'interviewer-engine':           { latencyMs: 200,   errorRate: 0.01 },   // Voice — strict
  'answer-quality-evaluator':     { latencyMs: 3000,  errorRate: 0.02 },
  'emotional-intelligence-analyzer': { latencyMs: 5000, errorRate: 0.03 },
  'candidate-evaluation-engine':  { latencyMs: 30000, errorRate: 0.02 },
  'reasoning-depth-analyzer':     { latencyMs: 5000,  errorRate: 0.02 },
  'hiring-recommendation-engine': { latencyMs: 10000, errorRate: 0.01 },
  'interview-report-generator':   { latencyMs: 30000, errorRate: 0.02 },
  'bias-mitigation-engine':       { latencyMs: 2000,  errorRate: 0.01 },
};
```

## Quality Degradation Detection

```typescript
interface AgentQualityMetric {
  agentName: string;
  period: '24h' | '7d' | '30d';
  avgOutputScore: number;       // Rolling average of output quality
  baselineScore: number;        // Established baseline from first 30 days
  degradationPercent: number;   // (baseline - current) / baseline * 100
  alertThreshold: 10;           // Alert if degradation > 10%
}
```

## Vertex AI Model Monitoring
Track per Vertex AI call:
- Token usage trend (increasing tokens = possible prompt drift)
- Response coherence score (via self-evaluation prompt)
- Output format compliance (is JSON returned as expected?)
- Temperature-induced variance (are outputs becoming less consistent?)

## Alert Levels

| Condition | Level | Action |
|-----------|-------|--------|
| Latency > 2x SLA | WARNING | Slack alert to engineering |
| Error rate > 2x threshold | CRITICAL | PagerDuty |
| Quality degradation > 10% | WARNING | Engineering + product review |
| Agent offline > 60s | CRITICAL | PagerDuty + enterprise notice |
| Vertex AI quota approaching | WARNING | Engineering + capacity planning |
