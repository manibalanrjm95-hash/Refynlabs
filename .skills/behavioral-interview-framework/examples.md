# Behavioral Interview Framework — Examples

## Example 1: STAR Question by Competency

**Competency: Resilience | Seniority: Mid-level**
```
"Tell me about a time a project you were leading ran into a major unexpected obstacle.
 How did you handle it, and what was the outcome?"

Follow-ups:
- "What specifically did you do to keep the team motivated through that?"
- "Looking back, what would you do differently?"
- "What did you learn about yourself from that experience?"
```

---

## Example 2: STAR Answer Scoring

**Answer:** "We had a product launch that kept getting delayed because the engineering team
was struggling with a third-party API integration. I set up daily syncs with the tech lead,
broke the problem into smaller chunks, and we shipped 3 weeks late but with no quality issues.
The client actually praised our communication throughout."

```typescript
const starScore: STARScore = {
  situation: 3,   // Clear context, specific issue named
  task: 2,        // Role implied but not stated explicitly
  action: 4,      // Concrete steps: daily syncs, problem decomposition
  result: 4,      // Measurable: 3 weeks late, quality maintained, client praised
  totalSTAR: 3.4  // (3+2+4*2+4)/5 = 3.4/4
};

// No follow-ups needed — strong STAR answer
```

---

## Example 3: Weak Answer → Follow-up Chain

**Question:** "Tell me about a time you had to influence stakeholders without formal authority."

**Weak answer:** "Yeah, I work with a lot of different teams and I'm pretty good at getting
people on board. I just make sure everyone's aligned and communicate well."

```typescript
const starScore: STARScore = {
  situation: 0,  // No specific situation
  task: 0,       // No task defined
  action: 1,     // Vague: "communicate well"
  result: 0,     // No outcome
  totalSTAR: 0.4
};

const followUps = detectSTARGaps(answer, starScore);
// → ["Can you give me a specific example of a time this came up?",
//    "What specifically did YOU do — what were your concrete steps?",
//    "What was the outcome?"]

// Interviewer delivers: "That makes sense. Could you walk me through a specific
// example — a real situation where you needed to get buy-in from someone
// who didn't report to you?"
```

---

## Example 4: Leadership Question (Director Role)

```
"Tell me about the most difficult people decision you've had to make as a leader.
 How did you approach it, and what was the impact on the team?"

Scoring Guide:
- Strong answer: Named a specific situation, showed clear reasoning, owned the decision,
  described how they supported affected individuals, reflected on team impact
- Red flag: Blames the person, shows no empathy, can't describe how they communicated it,
  or avoids the question with "I haven't had to do that yet"
```

---

## Example 5: Question Bank Generation Prompt Output

**Role:** Senior Product Manager — Fintech
**Competencies:** execution, problemSolving, customerFocus

```json
[
  {
    "question": "Tell me about a time you had to ship a product feature with incomplete data. How did you decide what to build?",
    "competency": "problemSolving",
    "difficulty": "senior",
    "followUps": [
      "What data did you wish you'd had?",
      "How did you validate your assumptions post-launch?"
    ],
    "scoringGuide": "Look for structured decision-making under uncertainty, comfort with ambiguity, and post-launch learning mindset"
  },
  {
    "question": "Describe a situation where customer feedback directly changed your product roadmap. What happened and what did you do?",
    "competency": "customerFocus",
    "difficulty": "senior",
    "followUps": [
      "How did you balance that feedback against your existing roadmap commitments?",
      "What was the business impact of that change?"
    ],
    "scoringGuide": "Look for genuine user empathy, ability to translate feedback into product decisions, stakeholder management"
  }
]
```
