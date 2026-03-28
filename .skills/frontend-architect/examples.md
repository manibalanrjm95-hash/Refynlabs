# Frontend Architect — Examples

## Example 1: Feature Module Structure
```
features/ranking/
├── components/
│   ├── RankingDashboard.tsx      # Feature root component
│   ├── CandidateRankCard.tsx     # Single candidate card
│   ├── RankingFilters.tsx        # Role/date filters
│   └── RankingEmptyState.tsx     # Empty state
├── hooks/
│   ├── useRankedCandidates.ts    # Data fetching + caching
│   └── useRankingFilters.ts      # Filter state management
├── lib/
│   └── ranking-utils.ts          # Pure utility functions
└── types/
    └── ranking.ts                 # Feature-specific types
```

## Example 2: Multi-Tenant Data Fetching Hook
```typescript
// features/ranking/hooks/useRankedCandidates.ts
export function useRankedCandidates(roleId: string) {
  const { enterpriseId } = useEnterpriseAuth();  // Always from JWT
  
  return useQuery({
    queryKey: ['rankings', enterpriseId, roleId],
    queryFn: async () => {
      const res = await fetch(`/api/v1/rankings?roleId=${roleId}`, {
        headers: { Authorization: `Bearer ${await getToken()}` }
      });
      if (!res.ok) throw new Error('Failed to fetch rankings');
      return res.json() as Promise<{ data: RankedCandidate[] }>;
    },
    staleTime: 30_000
  });
}
```

## Example 3: API Route Pattern
```typescript
// app/api/v1/rankings/route.ts
export async function GET(req: NextRequest) {
  const { enterpriseId, userId } = await validateJWT(req);  // throws if invalid
  const roleId = req.nextUrl.searchParams.get('roleId');
  
  if (!roleId) return NextResponse.json({ error: 'roleId required' }, { status: 400 });
  
  const rankings = await getRankings(enterpriseId, roleId);  // enterpriseId always scopes query
  
  return NextResponse.json({ data: rankings, meta: { count: rankings.length } });
}
```
