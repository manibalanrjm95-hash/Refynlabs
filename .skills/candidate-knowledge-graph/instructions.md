# Candidate Knowledge Graph — Instructions

## Purpose
Transform unstructured interview transcripts into a queryable knowledge graph
that captures the full picture of a candidate's capabilities — not just what they
listed on their resume, but what they demonstrated under questioning.

---

## Graph Schema

```typescript
interface CandidateKnowledgeGraph {
  candidateId: string;
  enterpriseId: string;          // Graph is enterprise-scoped

  nodes: {
    skills: SkillNode[];
    experiences: ExperienceNode[];
    projects: ProjectNode[];
    traits: TraitNode[];
  };

  edges: GraphEdge[];            // Relationships between nodes
  lastUpdated: FieldValue;
}

interface SkillNode {
  id: string;
  name: string;
  category: 'technical' | 'behavioral' | 'domain' | 'leadership';
  proficiencyLevel: 'exposure' | 'working' | 'proficient' | 'expert';
  confidence: number;            // 0-100 (how confident we are in the assessment)
  evidenceSessions: string[];    // sessionIds where this was demonstrated
  lastDemonstrated: FieldValue;
}

interface ExperienceNode {
  id: string;
  role: string;
  company: string;
  duration: string;
  keyAchievements: string[];
  linkedSkills: string[];        // SkillNode IDs
  verificationConfidence: number;
}

interface GraphEdge {
  from: string;                  // Node ID
  to: string;                    // Node ID
  relationship: 'used_in' | 'demonstrates' | 'required_for' | 'learned_via';
  strength: number;              // 0-100
}
```

---

## Graph Construction Process

1. Parse transcript → extract mentions of skills, projects, companies, outcomes
2. Cross-reference with resume content (if provided)
3. Create nodes for each identified entity
4. Create edges based on contextual relationships
5. Score proficiency from evidence depth (reasoning-depth-analyzer signal)
6. Store in Firestore under `candidates/{id}/knowledgeGraph`

---

## Querying the Graph

```typescript
// Find candidates in talent pool with specific skill combination
async function findCandidatesBySkills(
  enterpriseId: string,
  requiredSkills: string[],
  minProficiency: ProficiencyLevel
): Promise<CandidateMatch[]>

// Find skill gaps for a specific candidate against a role
async function getSkillGapsForRole(
  candidateId: string,
  enterpriseId: string,
  roleId: string
): Promise<SkillGap[]>
```
