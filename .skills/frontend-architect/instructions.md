# Frontend Architect — Instructions

## Directory Structure (Feature-Based)
```
src/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Auth route group
│   ├── (enterprise)/             # Enterprise dashboard routes
│   │   ├── dashboard/
│   │   ├── roles/[roleId]/
│   │   └── candidates/[candidateId]/
│   └── (candidate)/              # Candidate-facing routes
│       ├── interview/[sessionId]/
│       └── prep/[sessionId]/
├── features/                     # Feature modules (primary organization)
│   ├── interviewer/              # F1-F4: Voice interview feature
│   ├── evaluation/               # F5, F17-F21: Scoring and evaluation
│   ├── ranking/                  # F21, F24: Candidate ranking dashboard
│   ├── reporting/                # F25, F52: Reports and exports
│   └── analytics/                # F41: Analytics dashboard
├── components/                   # Shared UI components
│   ├── ui/                       # shadcn/ui overrides
│   └── refyn/                    # RefynLabs-specific components
├── lib/                          # Utilities and configurations
│   ├── firestore.ts              # Firestore client + multi-tenant helpers
│   ├── auth.ts                   # Firebase Auth helpers
│   ├── voice-provider.ts         # VoiceProvider interface + GeminiLiveProvider
│   ├── pubsub.ts                 # Pub/Sub client
│   └── audit.ts                  # auditLog() utility
└── types/                        # TypeScript type definitions
    ├── candidate.ts
    ├── session.ts
    ├── enterprise.ts
    └── evaluation.ts
```

## TypeScript Strict Mode (Always)
```json
// tsconfig.json — never change these
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true
  }
}
```

## Component Composition Rules
1. Feature components own their data fetching (React Query / SWR)
2. UI components are pure (no data fetching, no business logic)
3. Server Components for initial data load, Client Components for interactivity
4. Never pass `any` — define types or use `unknown` with guards
5. Custom hooks for all business logic — keep components thin

## API Route Conventions
All routes: `/api/v1/[resource]/[action]`
All routes: Return `{ data, error, meta }` shape
All routes: Validate JWT → extract enterpriseId → proceed
