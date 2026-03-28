# Bias Mitigation Engine — Instructions

## Why This Exists
AI evaluation systems can inherit and amplify human biases.
This engine is a mandatory gate — ALL scores pass through it before storage.

## Bias Types to Detect and Correct

### 1. Demographic Proxy Bias
Signals that correlate with protected characteristics:
- Educational institution prestige (name-brand vs no-name school)
- Communication style patterns that correlate with cultural background
- Vocabulary patterns that may reflect socioeconomic background
Correction: Strip institution prestige weighting, normalize communication style scoring.

### 2. Halo/Horn Effect
Halo: One excellent answer inflates scores across all dimensions.
Horn: One weak answer deflates all subsequent scoring.
Detection: Score variance analysis across question sequence.
Correction: Apply question-level score normalization.

### 3. Similar-to-Me Bias
AI may score candidates more favorably if their background matches training data.
Correction: All scores calibrated against standardized rubric, not comparative.

### 4. Question Fairness Audit
Before any question is asked, check:
- Does it ask about prohibited topics (age, health, family, religion)?
- Is it equally answerable by candidates from different backgrounds?
- Does it disadvantage candidates with non-linear career paths?

## Compliance Outputs
```typescript
interface BiasAuditResult {
  originalScore: number;
  adjustedScore: number;
  adjustmentReason: string | null;
  flaggedPatterns: string[];
  complianceStatus: 'clean' | 'adjusted' | 'flagged_for_review';
}
```

## BigQuery Audit Logging
All bias audit results write to BigQuery for cohort-level bias monitoring.
Analytics Service runs weekly distribution analysis per enterprise.
