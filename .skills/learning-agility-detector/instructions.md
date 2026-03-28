# Learning Agility Detector — Instructions

## Purpose
Learning agility is the #1 predictor of high performance in roles requiring adaptation.
But it's also easy to fake ("I love learning!"). This skill detects genuine signals
vs performed growth narratives.

---

## Five Components of Learning Agility

### 1. Mental Agility
Comfort with complexity, ability to think through novel problems, connects disparate ideas.
Signal: "I noticed a pattern from my time in [different domain] that applied here..."

### 2. People Agility
Learns from interactions with diverse people, seeks feedback actively, adapts communication.
Signal: "I asked [person outside my function] for their perspective because..."

### 3. Change Agility
Thrives in change, experiments willingly, comfortable starting without complete information.
Signal: "I volunteered for the project because I didn't know that domain yet..."

### 4. Results Agility
Delivers in tough situations, inspires others, builds confidence under pressure.
Signal: "Even though I had no experience in X, I learned enough in 2 weeks to..."

### 5. Self-Awareness
Accurate self-assessment, knows strengths/weaknesses, actively works on gaps.
Signal: "I used to be really bad at [X]. I noticed it was holding me back when [evidence].
         So I did [specific action] and now [outcome]."

---

## Genuine vs Performed Learning Signals

| Genuine Signal | Performed Signal |
|---------------|-----------------|
| Names specific failure with specific learning | "I learned a lot from that experience" |
| Behavior change described | "I became more self-aware" |
| Learning from OUTSIDE comfort zone | Learning within existing domain |
| Sought out the experience | Was put into the situation |
| Can name what they still don't know | Claims to have mastered everything |

---

## Scoring

```typescript
interface LearningAgilityScore {
  overall: number;                  // 0-100
  components: {
    mentalAgility: number;
    peopleAgility: number;
    changeAgility: number;
    resultsAgility: number;
    selfAwareness: number;
  };
  genuine: boolean;                 // Is this authentic vs performed?
  evidenceCount: number;            // Number of specific behavioral examples
  growthMindset: 'strong' | 'moderate' | 'fixed' | 'unclear';
}
```
