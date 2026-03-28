# Skill Signal Detector — Instructions

## Two Types of Skill Signals

### Explicit Signals
Candidate directly names tools, technologies, or frameworks.
"I used Firestore, Cloud Run, and Pub/Sub to build the backend"
→ skills: ['Firestore', 'Cloud Run', 'Google Cloud Pub/Sub']

### Implicit Signals
Candidate demonstrates knowledge through behavior description, without naming.
"I set up a message queue so services wouldn't be tightly coupled"
→ implied skills: ['event-driven architecture', 'microservices', 'loose coupling']

## Skill Extraction Process
```typescript
async function extractSkillSignals(transcript: TranscriptEntry[]): Promise<SkillSignal[]> {
  // Call Vertex AI Gemini 2.5 Pro with extraction prompt
  // Return: [{ skill: string, type: 'explicit'|'implicit', confidence: number, evidence: string }]
}
```

## JD Match Scoring
```typescript
function calculateSkillFit(
  detectedSkills: SkillSignal[],
  requiredSkills: string[],
  niceToHaveSkills: string[]
): SkillFitScore {
  const requiredMatch = requiredSkills.filter(s => isSkillPresent(s, detectedSkills)).length / requiredSkills.length;
  const bonusMatch = niceToHaveSkills.filter(s => isSkillPresent(s, detectedSkills)).length / niceToHaveSkills.length;
  return { required: requiredMatch * 100, bonus: bonusMatch * 100, composite: requiredMatch * 0.8 + bonusMatch * 0.2 };
}
```
