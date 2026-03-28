# Problem-Solving Analyzer — Instructions

## Purpose
Hiring for problem-solving is notoriously hard — candidates rehearse problem-solving
frameworks without actually using them. This skill detects genuine problem-solving
behavior from interview evidence.

---

## Problem-Solving Styles

```typescript
type ProblemSolvingStyle =
  | 'analytical'      // Data-first, systematic decomposition, validates before acting
  | 'intuitive'       // Pattern recognition, fast hypothesis, iterates quickly
  | 'collaborative'   // Brings others in early, co-creates, values diverse input
  | 'experimental';   // Build-test-learn, MVPs, tolerates uncertainty through action

// No style is inherently better. Evaluate fit to role.
// Senior IC roles: analytical/experimental high value
// Leadership roles: collaborative + analytical
// Startup roles: intuitive + experimental
```

---

## Evaluation Dimensions

### 1. Problem Framing
Did the candidate question the problem definition before solving it?
Signal: "First I asked whether X was actually the right problem to solve"
Score boost: +15 if candidate reframed the problem

### 2. Decomposition Quality
Did they break the problem into sub-problems before tackling it?
Signal: Structured approach, named component parts
Score range: 0-25

### 3. Hypothesis Generation
Did they generate multiple hypotheses before settling on a solution?
Signal: "I considered three options: A, B, C. I chose B because..."
Score boost: +10 for each additional hypothesis mentioned (max +20)

### 4. Solution Selection Criteria
Did they explain WHY they chose their approach over alternatives?
Signal: Named criteria (speed, cost, reversibility, risk)
Score range: 0-25

### 5. Ambiguity Comfort
How did they handle unclear or incomplete problem definitions?
Signal: Asked clarifying questions, named assumptions explicitly
Score boost: +10 for proactive assumption naming

---

## Output Schema

```typescript
interface ProblemSolvingScore {
  style: ProblemSolvingStyle;
  styleConfidence: number;         // 0-100
  overallScore: number;            // 0-100
  dimensions: {
    problemFraming: number;
    decomposition: number;
    hypothesisGeneration: number;
    solutionSelection: number;
    ambiguityComfort: number;
  };
  patternMatching: boolean;        // True if answer feels rehearsed/templated
  firstPrinciples: boolean;        // True if derived from scratch
}
```
