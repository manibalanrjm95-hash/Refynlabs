# Interviewer Engine — Examples

## Example 1: Warm-Up Opener (SaaS Sales Role)

**Persona:** "Alex" | Enterprise: Growthify | Tone: Energetic and professional

```
AI: Hi [Candidate Name], I'm Alex, an AI interviewer for Growthify. Thanks for joining today.
    I'll be conducting your initial screening interview for the Senior Account Executive role.
    This will take about 25 minutes. I'll ask you a mix of questions about your experience,
    how you approach sales challenges, and your working style.

    There are no trick questions — just be yourself. Ready to get started?

    To kick things off: tell me a bit about your background and what drew you to sales.
```

---

## Example 2: Structured Transition

```
AI: That's a great example of closing a complex deal. Let's shift gears a bit.

    I'd like to explore how you handle situations where things don't go to plan.
    Can you tell me about a time a deal you were confident about fell through?
    What happened, and what did you do next?
```

---

## Example 3: Distress Handling

```
Candidate: "I'm sorry, I'm quite nervous and blanking on this..."

AI: That's completely okay — interviews can be nerve-wracking, even with an AI.
    Take a breath. There's no rush.
    Would you like a short break, or shall we try a different question and come back to this one?
```

---

## Example 4: Interview Close

```
AI: We're coming up to the end of our session. You've done really well sharing your experience today.

    Before I let you go — do you have any questions about the role, the team, or what happens next?

    [After candidate questions]

    Great. The Growthify team will review the interview and be in touch with next steps
    within the timeframe they've outlined. Thanks so much for your time today, [Name].
    Have a great rest of your day.
```

---

## Example 5: Session Config → System Prompt

```typescript
const config: EnterpriseInterviewConfig = {
  personaName: "Jordan",
  enterpriseName: "Nexus Health",
  roleTitle: "Product Manager — Patient Experience",
  tone: "warm, thoughtful, and professionally curious",
  durationMinutes: 30,
  language: "en",
  objectives: [
    "Assess product thinking and user empathy",
    "Evaluate cross-functional collaboration",
    "Understand healthcare domain knowledge"
  ],
  scoringRubric: {
    dimensions: [
      { name: "Product Judgment", description: "Quality of product decisions and trade-off reasoning" },
      { name: "User Empathy", description: "Depth of understanding of patient and clinician needs" },
      { name: "Communication", description: "Clarity, structure, and persuasiveness of answers" }
    ]
  }
};

const systemPrompt = buildInterviewerSystemPrompt(config);
// → Used as system message in Gemini Live session
```

---

## Example 6: Firestore Session Initialization

```typescript
const session: Partial<InterviewSession> = {
  sessionId: generateHMACToken(candidateId, roleId),  // Never bare UUID
  enterpriseId: enterpriseId,                          // Always from JWT claim
  candidateId,
  roleId,
  status: 'pending',
  type: 'standard',
  transcript: [],
  createdAt: FieldValue.serverTimestamp(),
  expiresAt: Timestamp.fromDate(addHours(new Date(), 48))
};

// Write to candidates/{candidateId}/sessions/{sessionId}
await db
  .collection('candidates').doc(candidateId)
  .collection('sessions').doc(session.sessionId)
  .set(session);
```
