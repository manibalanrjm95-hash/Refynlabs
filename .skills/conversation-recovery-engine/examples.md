# Conversation Recovery Engine — Examples

## Example 1: Silence Recovery
```
AI: "Tell me about a time you had to make a difficult trade-off under time pressure."
[12 seconds of silence]
AI: "Take your time — there's no rush." [waits 5s]
[still no response]
AI: "Let me try a slightly different angle — think about a recent project where
    you had to choose between two options and couldn't do both. What was that like?"
Candidate: "Oh okay, yeah — there was a situation last quarter actually..."
Recovery: SUCCESS
```

## Example 2: Distress → Confidence Rebuild
```
Candidate: "I'm sorry, I'm completely blanking right now, I'm so nervous..."
AI: "That's completely okay — this happens, and it doesn't reflect how you'll do.
    Let's take a breath. [2s pause]
    Let me ask you something different: what's a project from the last year
    that you're genuinely proud of — anything at all?"
Candidate: [more relaxed] "Actually yeah, I rebuilt our internal tooling..."
Recovery: SUCCESS — confidence rebuilt, then returned to main question category
```

## Example 3: Tangent Redirect
Candidate talking for 4 minutes about company history when asked about their role...
AI: [at natural pause] "That's great context on the company. Coming back to your
    specific role in that — what decisions were yours to make in that situation?"

## Example 4: Technical Failure
```
Recovery event: { type: 'technical', recoveryAction: 'session_paused', recovered: true }
Session status: 'paused' (via interview-session-manager)
Email sent: "Your interview session was paused due to a connection issue.
            Click here to resume within 60 minutes."
```
