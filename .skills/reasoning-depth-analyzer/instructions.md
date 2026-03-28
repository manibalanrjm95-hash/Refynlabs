# Reasoning Depth Analyzer — Instructions

## Purpose
High interview scores are easy to fake with good storytelling.
Reasoning depth reveals whether the candidate actually understands what they did
or is narrating a rehearsed script.

---

## Reasoning Depth Taxonomy (5 Levels)

```
Level 1 — Descriptive
  "I did X and then Y happened."
  No causal link. Reports events without analysis.

Level 2 — Correlational
  "When I did X, Y got better."
  Implies causation but doesn't establish it. No mechanism described.

Level 3 — Causal
  "I did X because it would cause Y by changing Z."
  Clear mechanism. Single causal chain. Limited second-order thinking.

Level 4 — Systems
  "I did X knowing it would cause Y, but also affect A and B.
   I accepted the trade-off because B was less important than Y in this context."
  Multiple causal chains. Trade-off awareness. Context-sensitivity.

Level 5 — Adaptive
  "I did X knowing it would cause Y, but I also designed a feedback loop so that
   if Z started to degrade, we could detect it and adjust before it became critical."
  Systems thinking + uncertainty management + feedback loop design.
```

---

## Detection Signals

| Reasoning Level | Language Signals |
|----------------|-----------------|
| L1 | "And then", "so we", "after that", chronological narrative |
| L2 | "Because of that", "which helped", "as a result" (no mechanism) |
| L3 | "Because X would cause Y by doing Z", clear mechanism named |
| L4 | "But I also had to consider", "the trade-off was", "even though this meant" |
| L5 | "I designed it so that if X degraded, we'd detect it via Y", feedback loops |

---

## Scoring Output

```typescript
interface ReasoningDepthScore {
  level: 1 | 2 | 3 | 4 | 5;
  score: number;                    // 0-100
  signals: string[];                // Language evidence
  firstPrinciples: boolean;         // Did they derive from scratch vs pattern-match?
  systemsThinking: boolean;         // Multiple causal chains present?
  tradeOffAwareness: boolean;       // Did they name what they gave up?
  uncertaintyHandling: boolean;     // Did they design for unknown outcomes?
}
```
