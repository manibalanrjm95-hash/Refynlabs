# Probing Question Generator — Instructions

## Purpose
When a candidate gives a good-but-not-great answer, surface what's really beneath it.
Probing questions reveal whether the candidate truly understands what they did
or is pattern-matching to interview expectations.

---

## Probe Types

### 1. Specificity Probe
Force move from general claim to concrete evidence.
Trigger: Answer contains "generally", "usually", "we always", "I tend to"
Template: "Give me a specific instance of that — the last time it actually happened."

### 2. Assumption Challenge
Surface unstated assumptions in the candidate's reasoning.
Trigger: Candidate presents a solution without questioning the problem framing.
Template: "What were you assuming about [X] when you made that decision?"

### 3. Counterfactual Stress Test
Test whether the decision was sound or just lucky.
Trigger: Candidate describes a successful outcome.
Template: "If [key variable] had been different, how would your approach have changed?"

### 4. Devil's Advocate
Challenge the candidate's stated position.
Trigger: Candidate presents a confident, one-sided view.
Template: "Someone could argue the opposite — that [counterposition]. How would you respond?"

### 5. Failure Mode Probe
Reveal whether candidate understands the limits of their approach.
Trigger: Candidate describes a technical or strategic solution.
Template: "Where would this approach break down? What's the failure mode?"

### 6. Ownership Probe
Distinguish individual contribution from team outcome.
Trigger: Answer uses "we" without clear individual attribution.
Template: "Within that team outcome, what specifically was YOUR decision to make?"

---

## Calibration Rules

- Maximum 2 probes per question (after 2, move on regardless)
- Reduce probe aggression if emotional-intelligence-analyzer reports stress > 70
- Never probe on answers that already scored > 85 (sufficient signal obtained)
- Probes must feel conversational — not interrogative
- Always acknowledge the answer before probing: "That's useful context. I want to dig into..."

---

## Probe Intensity Scale

```typescript
type ProbeIntensity = 'gentle' | 'standard' | 'rigorous';

function selectIntensity(answerScore: number, stressLevel: number, role: string): ProbeIntensity {
  if (stressLevel > 70) return 'gentle';
  if (role === 'director' || role === 'staff') return 'rigorous';
  if (answerScore < 50) return 'gentle';  // Don't pile on
  return 'standard';
}
```
