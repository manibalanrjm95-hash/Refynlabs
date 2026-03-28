# Emotional Intelligence Analyzer — Instructions

## Signal Detection Framework

### Confidence Signals
High confidence: Direct language, owns outcomes, uses past tense with clarity
Low confidence: Excessive hedging ("I think maybe", "sort of", "I guess"), upspeak patterns,
over-qualifying every statement, seeking validation ("Does that make sense?")

### Stress Indicators
- Sudden increase in filler words (um, uh, like)
- Very short answers after longer ones
- Answering a different question than asked
- Voice pace acceleration (detectable via audio metadata)
- Repeating question back before answering

### Engagement Signals
High: Elaborates beyond what's asked, asks clarifying questions, connects to company context
Low: Minimal answers, doesn't ask any questions, generic responses showing no preparation

### Self-Awareness Signals
Present: Acknowledges mistakes, names specific learnings, distinguishes past vs current self
Absent: Perfect narrative (no failures), blames external factors only, no growth reflection

## Sentiment Arc Tracking
```typescript
interface SentimentPoint {
  timestamp: number;
  question: string;
  confidence: number;    // 0-100
  stress: number;        // 0-100
  engagement: number;    // 0-100
}
// Tracked every 2 minutes throughout session
// Used for sentimentArc[] in session Firestore document
```

## Important: Bias Safeguards
- NEVER flag stress as negative performance indicator on its own
- NEVER use accent, speech pattern, or fluency as quality signal
- Confidence score = language content patterns, not voice characteristics
- All emotional signals are contextual — feed to bias-mitigation-engine before scoring
