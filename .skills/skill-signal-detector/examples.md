# Skill Signal Detector — Examples

## Example 1: Explicit + Implicit Mix
Answer: "I built the API in Node.js with Express, used Redis for session caching,
and made sure the whole thing could handle traffic spikes by putting it behind a load balancer."

```json
[
  { "skill": "Node.js", "type": "explicit", "confidence": 99 },
  { "skill": "Express", "type": "explicit", "confidence": 99 },
  { "skill": "Redis", "type": "explicit", "confidence": 99 },
  { "skill": "Load balancing", "type": "explicit", "confidence": 95 },
  { "skill": "API design", "type": "implicit", "confidence": 80 },
  { "skill": "Scalability thinking", "type": "implicit", "confidence": 75 }
]
```

## Example 2: Skill Gap Detection
JD requires: [React, TypeScript, GraphQL, PostgreSQL]
Detected: [React, TypeScript, REST APIs, MySQL]

```json
{
  "matched": ["React", "TypeScript"],
  "gaps": ["GraphQL", "PostgreSQL"],
  "partial": ["MySQL → PostgreSQL transferable"],
  "requiredMatchScore": 50,
  "recommendation": "Skill gap in GraphQL is a concern for this role. PostgreSQL gap is bridgeable."
}
```
