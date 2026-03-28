# RefynLabs — Claude Code Context

## Skills System
All skills are at `.skills/[skill-name]/instructions.md`. Read skills BEFORE writing any code.

### Skill Routing

**ALWAYS read first (every task):**
→ `.skills/refynlabs-ai-orchestrator/instructions.md`

**Interview session / lifecycle:**
→ `.skills/interview-session-manager/instructions.md`

**Live interview / question delivery:**
→ `.skills/interviewer-engine/instructions.md`
→ `.skills/adaptive-question-strategy/instructions.md`
→ `.skills/interview-difficulty-calibration/instructions.md`
→ `.skills/interview-pacing-controller/instructions.md`

**Question generation:**
→ `.skills/behavioral-interview-framework/instructions.md`
→ `.skills/technical-interview-generator/instructions.md`
→ `.skills/probing-question-generator/instructions.md`

**Conversation intelligence:**
→ `.skills/conversation-intelligence/instructions.md`
→ `.skills/conversation-recovery-engine/instructions.md`
→ `.skills/candidate-context-memory/instructions.md`

**Cognitive analysis:**
→ `.skills/answer-quality-evaluator/instructions.md`
→ `.skills/reasoning-depth-analyzer/instructions.md`
→ `.skills/problem-solving-analyzer/instructions.md`
→ `.skills/learning-agility-detector/instructions.md`
→ `.skills/emotional-intelligence-analyzer/instructions.md`

**Candidate intelligence:**
→ `.skills/candidate-evaluation-engine/instructions.md`
→ `.skills/psychometric-analysis/instructions.md`
→ `.skills/skill-signal-detector/instructions.md`
→ `.skills/candidate-knowledge-graph/instructions.md`
→ `.skills/candidate-profile-adapter/instructions.md`
→ `.skills/bias-mitigation-engine/instructions.md`

**Hiring decision:**
→ `.skills/hiring-signal-aggregator/instructions.md`
→ `.skills/hiring-recommendation-engine/instructions.md`
→ `.skills/candidate-ranking-engine/instructions.md`
→ `.skills/interview-comparison-engine/instructions.md`
→ `.skills/interview-integrity-engine/instructions.md`
→ `.skills/fairness-audit-engine/instructions.md`

**Reports:**
→ `.skills/interview-report-generator/instructions.md`
→ `.skills/recruiter-decision-support/instructions.md`

**Analytics:**
→ `.skills/interview-analytics/instructions.md`
→ `.skills/talent-benchmarking/instructions.md`
→ `.skills/recruiter-insights-engine/instructions.md`
→ `.skills/interview-data-quality-monitor/instructions.md`
→ `.skills/agent-performance-monitor/instructions.md`
→ `.skills/interview-product-optimizer/instructions.md`
→ `.skills/skill-orchestration-optimizer/instructions.md`

**UI / frontend:**
→ `.skills/ux-product-designer/instructions.md`
→ `.skills/frontend-architect/instructions.md`

**Architecture / GCP:**
→ `.skills/ai-agent-architect/instructions.md`
→ `.skills/voice-interaction-optimizer/instructions.md`

**Product strategy:**
→ `.skills/product-strategy-engine/instructions.md`
→ `.skills/growth-engine/instructions.md`

## Hard Rules (always follow)
- Stack: Next.js, TypeScript strict mode, Firebase Auth, Firestore, Cloud Run, Vertex AI
- All routes: `/api/v1/`
- Voice: always use VoiceProvider interface — never call Gemini Live directly
- Every Firestore document must include `enterpriseId`
- Secrets: Cloud Secret Manager only — never env vars
- Audit log on every candidate record change
- Never auto-disqualify a candidate — integrity flags require human review
- Design: `#0A0A0F` background, `#7B61FF` primary, `#00D4AA` teal, Syne + DM Mono fonts
