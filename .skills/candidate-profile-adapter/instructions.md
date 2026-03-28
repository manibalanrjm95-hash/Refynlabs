# Candidate Profile Adapter — Instructions

## Purpose
A 10-year veteran and a career changer applying for the same role need
different interview approaches to reveal their true potential fairly.
This skill adapts the interview to the profile — not the profile to the interview.

---

## Profile Types and Adaptations

### 1. Career Changer (Different Industry/Function)
Detection: Resume shows < 2 years in current domain, prior experience in different field.
Adaptations:
- Weight transferable skills higher than domain-specific ones
- Frame questions: "How would your experience in X apply to this situation?"
- Probe for learning velocity and adaptation evidence, not domain depth
- Evaluation note: "Benchmark against potential trajectory, not current proficiency"

### 2. Career Returner (Gap > 1 year)
Detection: Resume gap > 12 months.
Adaptations:
- Do NOT ask about or probe the gap directly (may involve prohibited topics)
- Focus on most recent substantive experience as if no gap
- Ask about how they've stayed current (courses, projects, freelance)
- Evaluation note: "Gap should not factor into evaluation — flag for bias-mitigation-engine"

### 3. Early Career (< 3 years experience)
Detection: Graduation date < 3 years ago, junior titles.
Adaptations:
- Use academic/internship examples as valid evidence
- Weight potential signals heavily (learning agility, reasoning depth)
- Reduce weight on "scale" and "scope" dimensions
- Probe for: problem-solving approach, growth mindset, communication clarity

### 4. Senior/Executive Candidate (10+ years)
Detection: VP/Director/C-suite titles, 10+ years experience.
Adaptations:
- Shift from "what did you do" to "what did you drive"
- Focus on organizational impact, not individual contribution
- Probe for strategic thinking and people development
- Reduce time on technical depth unless role requires it

### 5. Contractor/Freelancer Background
Detection: Multiple short-tenure roles, self-employed history.
Adaptations:
- Don't penalize tenure length — normalize against contractor norms
- Probe for: client management, self-direction, quality consistency
- Evaluation note: "Short tenures are industry-standard for contractors"

---

## Adaptation Output

```typescript
interface ProfileAdaptation {
  profileType: string;
  adjustments: {
    questionWeighting: Record<string, number>;   // Competency weight overrides
    framingGuidance: string;
    evaluationNotes: string[];
    biasRisks: string[];                         // Passed to bias-mitigation-engine
  };
}
```
