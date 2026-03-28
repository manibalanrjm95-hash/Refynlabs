# Candidate Knowledge Graph — Examples

## Example 1: Graph After Senior Engineer Interview
```json
{
  "candidateId": "cand_001",
  "nodes": {
    "skills": [
      { "name": "Go", "proficiencyLevel": "expert", "confidence": 91, "evidenceSessions": ["sess_abc"] },
      { "name": "Kubernetes", "proficiencyLevel": "proficient", "confidence": 78 },
      { "name": "System Design", "proficiencyLevel": "proficient", "confidence": 82 },
      { "name": "Incident Management", "proficiencyLevel": "expert", "confidence": 88 }
    ],
    "experiences": [
      {
        "role": "Senior Backend Engineer",
        "company": "Stripe",
        "keyAchievements": ["Rebuilt payment retry system", "Reduced duplicate charges 94%"],
        "linkedSkills": ["Go", "PostgreSQL", "System Design"]
      }
    ]
  },
  "edges": [
    { "from": "Go", "to": "Stripe_experience", "relationship": "used_in", "strength": 95 },
    { "from": "Incident Management", "to": "System Design", "relationship": "demonstrates", "strength": 72 }
  ]
}
```

## Example 2: Talent Pool Query
Query: "Find candidates with proficient+ TypeScript and working+ GraphQL in our talent pool"
```
Results (3 matches):
1. Aisha Patel — TypeScript: expert (95), GraphQL: proficient (78) — last interviewed: Jan 2026
2. Marcus Chen — TypeScript: proficient (81), GraphQL: working (61) — last interviewed: Feb 2026
3. Sara Kim — TypeScript: proficient (79), GraphQL: proficient (72) — last interviewed: Mar 2026
```
→ Surface to recruiter-decision-support for active role matching
