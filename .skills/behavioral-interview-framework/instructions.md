# Behavioral Interview Framework — Instructions

## Purpose
Provide structured behavioral interview capabilities using proven methodologies.
This skill generates questions, evaluates answers, and scores candidates against
defined competency frameworks.

---

## Core Methodologies

### 1. STAR Method
Every behavioral question should elicit a response with:
- **S**ituation — specific context, not generic
- **T**ask — the candidate's role/responsibility
- **A**ction — concrete steps taken (I, not we)
- **R**esult — measurable outcome, what was learned

**STAR Scoring (0–4 per component):**
```typescript
interface STARScore {
  situation: 0 | 1 | 2 | 3 | 4;  // 0=absent, 4=vivid and specific
  task: 0 | 1 | 2 | 3 | 4;
  action: 0 | 1 | 2 | 3 | 4;     // weight 2x — actions reveal competency
  result: 0 | 1 | 2 | 3 | 4;
  totalSTAR: number;               // weighted: (S+T+A*2+R) / 5
}
```

### 2. Competency Framework (Core Competencies)
```typescript
const CORE_COMPETENCIES = {
  leadership:       ['vision setting', 'team motivation', 'conflict resolution', 'delegation'],
  execution:        ['goal achievement', 'prioritization', 'deadline management', 'quality'],
  collaboration:    ['cross-functional', 'stakeholder management', 'influence without authority'],
  resilience:       ['handling failure', 'adaptability', 'ambiguity tolerance', 'recovery'],
  problemSolving:   ['diagnosis', 'creative solutions', 'data-driven decisions', 'trade-offs'],
  communication:    ['clarity', 'persuasion', 'active listening', 'executive presence'],
  growth:           ['learning agility', 'feedback receptiveness', 'self-awareness'],
  customerFocus:    ['user empathy', 'customer advocacy', 'outcome orientation']
};
```

### 3. Question Generation from JD
```typescript
async function generateCompetencyQuestions(
  roleTitle: string,
  jobDescription: string,
  targetCompetencies: string[],
  count: number = 10
): Promise<BehavioralQuestion[]> {
  // Call Vertex AI Gemini 2.5 Pro
  const prompt = `
    Role: ${roleTitle}
    JD excerpt: ${jobDescription}
    Target competencies: ${targetCompetencies.join(', ')}
    
    Generate ${count} behavioral interview questions following STAR methodology.
    Each question must:
    - Target exactly one competency
    - Open with "Tell me about a time..." or "Describe a situation where..."
    - Be role-appropriate in seniority level
    - Avoid prohibited topics (age, family, health, religion, nationality)
    
    Return JSON array: [{ question, competency, difficulty, followUps: string[] }]
  `;
}
```

---

## STAR Gap Detection → Follow-up Triggers

```typescript
function detectSTARGaps(answer: string, starScore: STARScore): string[] {
  const followUps: string[] = [];
  
  if (starScore.situation < 2) {
    followUps.push("Can you give me a bit more context about the situation you were in?");
  }
  if (starScore.action < 2) {
    followUps.push("What specifically did YOU do — what were your concrete steps?");
  }
  if (starScore.result === 0) {
    followUps.push("What was the outcome? Were you able to measure the impact?");
  }
  if (answer.includes('we') && !answer.includes('I')) {
    followUps.push("That sounds like a team effort — what was your specific contribution?");
  }
  
  return followUps;
}
```

---

## Leadership Evaluation Framework (Senior Roles)

For Director+ roles, apply additional leadership scoring:

| Dimension | What to Probe | Weight |
|-----------|--------------|--------|
| Strategic Vision | Can they articulate long-term direction? | 25% |
| People Development | Evidence of growing team members | 20% |
| Organizational Influence | Impact beyond immediate team | 20% |
| Difficult Decisions | Made tough calls, owned outcomes | 20% |
| Change Leadership | Led through ambiguity or transformation | 15% |

---

## Question Bank Structure (Firestore)

```
enterprises/{enterpriseId}/roles/{roleId}
  questionBank: [
    {
      id: string,
      question: string,
      competency: string,
      methodology: 'STAR' | 'situational' | 'competency',
      difficulty: 'junior' | 'mid' | 'senior' | 'director',
      followUps: string[],
      scoringGuide: string,
      redFlagAnswers: string[]   // patterns that trigger red flag
    }
  ]
```
