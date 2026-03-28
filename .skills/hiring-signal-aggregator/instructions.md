# Hiring Signal Aggregator — Instructions

## Purpose
By the time an interview completes, 8+ evaluation skills have produced independent
signal outputs. This skill synthesizes them into one coherent, conflict-resolved,
weighted signal bundle that the hiring-recommendation-engine uses to make its decision.

---

## Signal Sources and Default Weights

```typescript
const DEFAULT_SIGNAL_WEIGHTS = {
  competencyScores: 0.30,          // From candidate-evaluation-engine
  reasoningDepth: 0.20,            // From reasoning-depth-analyzer
  problemSolving: 0.15,            // From problem-solving-analyzer
  learningAgility: 0.10,           // From learning-agility-detector
  communicationScore: 0.10,        // From answer-quality-evaluator
  emotionalIntelligence: 0.05,     // From emotional-intelligence-analyzer
  skillSignalFit: 0.05,            // From skill-signal-detector
  resumeFitScore: 0.05,            // From Vertex AI embedding
};
// Weights are overridable by enterprise scoring rubric config
```

---

## Conflict Resolution

When two signals contradict each other:

```typescript
interface SignalConflict {
  signal1: { source: string; value: number; };
  signal2: { source: string; value: number; };
  delta: number;           // Math.abs(signal1.value - signal2.value)
  resolution: 'average' | 'defer_to_higher_weight' | 'flag_for_review';
}

// If delta > 30 points: flag for review (human should assess)
// If delta 15-30 points: defer to higher-weight signal
// If delta < 15 points: average
```

---

## Aggregated Signal Bundle Output

```typescript
interface HiringSignalBundle {
  sessionId: string;
  enterpriseId: string;
  aggregatedScore: number;          // 0-100, weighted composite
  confidenceInterval: [number, number];
  topPositiveSignals: { signal: string; strength: number; evidence: string }[];
  topNegativeSignals: { signal: string; strength: number; evidence: string }[];
  signalConflicts: SignalConflict[];
  requiresHumanReview: boolean;
  bundleVersion: string;
}
```
