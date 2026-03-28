# Reasoning Depth Analyzer — Examples

## Example 1: Level 1 (Descriptive)
"We had a performance issue. I looked into it, found the database queries were slow,
and fixed them. Performance got better."

```
level: 1, score: 20
signals: ["chronological narrative", "no mechanism described", "no trade-off mentioned"]
firstPrinciples: false, systemsThinking: false, tradeOffAwareness: false
```

## Example 2: Level 3 (Causal)
"The queries were slow because we were doing N+1 fetches in a loop. Each API call
was triggering 50+ database calls. I refactored to use JOIN queries with eager loading,
which collapsed 50 calls into 1. Response time dropped from 2.1s to 180ms."

```
level: 3, score: 68
signals: ["clear mechanism: N+1 → JOIN", "quantified outcome", "named root cause"]
firstPrinciples: true, systemsThinking: false, tradeOffAwareness: false
```

## Example 3: Level 5 (Adaptive)
"The N+1 fix would improve latency, but I knew eager loading would increase memory
pressure on high-traffic endpoints. I implemented it with a circuit breaker — if memory
utilization crossed 80%, it would fall back to the paginated approach automatically.
That way we got the performance win without risking OOM on peak traffic days."

```
level: 5, score: 94
signals: ["trade-off named", "feedback loop designed", "uncertainty handled", "fallback planned"]
firstPrinciples: true, systemsThinking: true, tradeOffAwareness: true, uncertaintyHandling: true
```
