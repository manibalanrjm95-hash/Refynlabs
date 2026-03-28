# Agent Performance Monitor — Examples

## Example 1: Latency SLA Breach
```
Agent: answer-quality-evaluator
SLA: 3000ms | Current p95: 7,840ms | SLA breach: 2.6x

Root cause analysis:
- Vertex AI token usage up 340% (prompt may have drifted)
- Check: Last prompt change was 3 days ago (+450 tokens)
- Recommendation: Audit prompt for token bloat, add maxTokens constraint

Alert: WARNING sent to #engineering-alerts
```

## Example 2: Quality Degradation Detection
```
Agent: reasoning-depth-analyzer
Baseline avg output score (Feb): 71.2
Current avg output score (Mar): 61.8
Degradation: 13.2% — ABOVE 10% threshold

Investigation:
- Model: claude-sonnet-4-6 (unchanged)
- Input data change: New enterprise added with very short transcript responses
- Hypothesis: Skill is being applied to insufficient input data
- Recommendation: Add minimum transcript length check before invoking this skill

Alert: WARNING + P1 ticket created
```

## Example 3: Agent Health Dashboard
```
AGENT HEALTH — March 10, 2026 09:00 UTC

Agent                          Status   P95 Lat   Error%  Quality
─────────────────────────────────────────────────────────────────
interviewer-engine             ✓ OK     142ms     0.3%    98.1
answer-quality-evaluator       ⚠ WARN   7840ms    1.1%    89.2  ← latency
emotional-intelligence-analyzer ✓ OK    3210ms    0.8%    91.4
candidate-evaluation-engine    ✓ OK     18.2s     0.4%    93.7
hiring-recommendation-engine   ✓ OK     6.1s      0.2%    94.8
bias-mitigation-engine         ✓ OK     890ms     0.1%    97.2
```
