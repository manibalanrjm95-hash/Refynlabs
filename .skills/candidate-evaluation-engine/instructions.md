# Candidate Evaluation Engine — Instructions

## Evaluation Pipeline (Post-Interview)
Triggered by: `interview.completed` Pub/Sub event from Interview Service

```
1. Load transcript from Firestore
2. Run answer-quality-evaluator on each answer
3. Run emotional-intelligence-analyzer on full transcript
4. Run skill-signal-detector on full transcript
5. Run psychometric-analysis on behavioral answers
6. Run bias-mitigation-engine on all raw scores
7. Aggregate into CandidateEvaluation
8. Write back to Firestore session document
9. Publish candidate.scored event
```

## Scoring Schema
```typescript
interface CandidateEvaluation {
  sessionId: string;
  enterpriseId: string;          // Multi-tenant isolation
  candidateId: string;
  
  overallScore: number;          // 0-100, composite
  confidenceInterval: [number, number];  // e.g., [72, 81]
  
  competencyScores: {
    [competency: string]: {
      score: number;             // 0-100
      evidence: string[];        // Transcript quotes supporting score
      weight: number;            // From enterprise scoring rubric
    }
  };
  
  communicationScore: number;    // 0-100
  resumeFitScore: number;        // 0-100 (Vertex AI embedding similarity)
  
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
  };
  
  redFlags: {
    category: string;
    evidence: string;
    severity: 'low' | 'medium' | 'high';
  }[];
  
  skillSignals: { skill: string; confidence: number }[];
  sentimentArc: SentimentPoint[];
  
  recommendation: 'strong_hire' | 'hire' | 'maybe' | 'no_hire';
  recommendationConfidence: number;
  evaluationVersion: string;
  evaluatedAt: FieldValue;
}
```

## Vertex AI Integration
All scoring uses Vertex AI Gemini 2.5 Pro via Scoring Service (Cloud Run).
Never call Vertex AI directly from frontend or Interview Service.
Scoring Service subscribes to interview.completed via Cloud Pub/Sub.
