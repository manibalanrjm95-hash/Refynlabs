# Skill Orchestration Optimizer — Examples

## Example 1: Before vs After Optimization

### Before (Sequential — naive)
```
answer-quality-evaluator:         3.0s
emotional-intelligence-analyzer:  4.2s
skill-signal-detector:            2.8s
reasoning-depth-analyzer:         4.8s
problem-solving-analyzer:         5.1s
learning-agility-detector:        4.3s
interview-integrity-engine:       2.1s
bias-mitigation-engine:           1.8s
hiring-signal-aggregator:         2.0s
hiring-recommendation-engine:     6.0s
candidate-ranking-engine:         3.2s
interview-report-generator:       8.0s

Total: 47.3 seconds
```

### After (Parallel-optimized)
```
Group 1 (parallel): max(3.0, 4.2, 2.8, 4.8, 5.1, 4.3, 2.1) = 5.1s
bias-mitigation-engine: 1.8s
hiring-signal-aggregator: 2.0s
Group 2 (parallel): max(6.0, 3.2, knowledge-graph) = 6.0s
interview-report-generator: 8.0s

Total: 22.9 seconds (52% reduction)
```

## Example 2: Redundant Call Detection
```
Analysis of 500 recent sessions:
- 'bias-mitigation-engine' called twice in 34% of sessions
- Root cause: both candidate-evaluation-engine AND hiring-signal-aggregator
  independently calling bias-mitigation-engine
- Fix: Run bias-mitigation-engine once, pass results to both consumers
- Savings: 0.9 seconds per session (bias runs 2x for 1.8s cost → once for 0.9s)
```

## Example 3: Cache Hit Rate Analysis
```
talent-benchmarking cache (1h TTL, keyed by roleId+enterpriseId):
Cache hits: 78% (enterprises with active roles hit this frequently)
Avg time saved per hit: 3.2 seconds
Weekly savings: 1,840 Vertex AI calls avoided

Recommendation: Increase TTL to 4h — benchmark data changes < daily
Estimated additional weekly savings: +620 calls
```
