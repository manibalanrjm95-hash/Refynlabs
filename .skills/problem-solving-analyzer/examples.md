# Problem-Solving Analyzer — Examples

## Example 1: Strong Analytical Problem-Solver
"Before jumping in, I asked what 'slow' actually meant — were we talking about p50 or p99
latency? Turned out it was p99 that was unacceptable but p50 was fine, which told me it
was a tail latency issue, not an average throughput problem. I then decomposed the request
path into: client → CDN → API gateway → service → DB. I added timing instrumentation at
each boundary. Found the problem was in DB connection pool exhaustion at peak load.
I considered three fixes: increase pool size, add caching, or async the non-critical
DB writes. Chose async writes because it was reversible and had the lowest risk."

```json
{
  "style": "analytical",
  "styleConfidence": 91,
  "overallScore": 88,
  "dimensions": {
    "problemFraming": 24,
    "decomposition": 23,
    "hypothesisGeneration": 20,
    "solutionSelection": 22,
    "ambiguityComfort": 21
  },
  "patternMatching": false,
  "firstPrinciples": true
}
```

## Example 2: Pattern-Matching Detection
"I used the classic approach — first I defined the problem, then I brainstormed solutions,
then I evaluated trade-offs and picked the best one. I always make sure to consider all
stakeholders and communicate clearly."

```json
{
  "style": "analytical",
  "styleConfidence": 30,
  "overallScore": 28,
  "patternMatching": true,
  "firstPrinciples": false
}
```
Note: Sounds structured but no actual problem content. Framework recitation without substance.
