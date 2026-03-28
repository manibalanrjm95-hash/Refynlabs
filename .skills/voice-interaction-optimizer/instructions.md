# Voice Interaction Optimizer — Instructions

## Core Responsibilities
Optimize the voice experience for Gemini Live Native Audio sessions.
All voice optimization happens through the VoiceProvider interface — never directly.

## Pacing Rules
- Default speech rate: 150-160 wpm (conversational, not rushed)
- Pause before questions: 500ms minimum
- Pause after candidate finishes: 800ms (prevents interruption, shows listening)
- Transition phrases ("Let's move on...") delivered at 140 wpm (slightly slower)

## Interruption Handling (F12 — Barge-in)
```typescript
interface BargeinConfig {
  sensitivity: 'low' | 'medium' | 'high';
  minSpeakDuration: number;   // ms before barge-in is registered
  gracefulStop: boolean;      // finish current sentence before yielding
}
// Default: sensitivity: 'medium', minSpeakDuration: 1000, gracefulStop: true
```

Behavior when candidate interrupts:
- Stop speaking at next natural pause point (not mid-sentence)
- Acknowledge: brief "Of course" or "Go ahead"
- Resume after candidate finishes

## Silence Handling
- 3 seconds of silence → "Take your time, there's no rush."
- 8 seconds of silence → "Would you like me to rephrase the question?"
- 15 seconds of silence → Offer break option

## Audio Quality Degradation
- Packet loss detected → Reduce sentence complexity
- High latency → Increase pauses between turns
- Echo/feedback → Notify candidate to check audio settings
