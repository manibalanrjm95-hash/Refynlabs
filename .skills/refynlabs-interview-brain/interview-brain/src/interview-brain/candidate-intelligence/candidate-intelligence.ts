// ============================================================
// RefynLabs Interview Brain — Layer 5: Candidate Intelligence
// Skills: candidate-context-memory, candidate-knowledge-graph,
//         skill-signal-detector, candidate-profile-adapter,
//         interview-integrity-engine
//
// Builds the structured picture of the candidate — their skills,
// experience graph, profile type, and integrity signals.
// ============================================================

import { FieldValue } from 'firebase-admin/firestore';
import type {
  InterviewSession,
  SkillSignal,
  LayerResult,
  SkillActivation,
} from '../types';
import {
  db,
  activateSkill,
  buildLayerResult,
  auditLog,
  callVertexAI,
  parseAIJson,
} from '../lib/utils';
import type { CandidateContextMap } from '../conversation-layer/conversation-layer';

// ─── Knowledge Graph Types ───────────────────────────────────

export interface SkillNode {
  id: string;
  name: string;
  category: 'technical' | 'behavioral' | 'domain' | 'leadership';
  proficiencyLevel: 'exposure' | 'working' | 'proficient' | 'expert';
  confidence: number;
  evidenceSessions: string[];
}

export interface CandidateKnowledgeGraph {
  candidateId: string;
  enterpriseId: string;
  skills: SkillNode[];
  experiences: { role: string; company: string; keyAchievements: string[]; linkedSkills: string[] }[];
  lastUpdated: FieldValue;
}

// ─── Integrity Assessment ────────────────────────────────────

export interface IntegrityAssessment {
  sessionId: string;
  enterpriseId: string;
  overallRiskLevel: 'low' | 'medium' | 'high';
  riskScore: number;
  flags: IntegrityFlag[];
  requiresHumanReview: boolean;
  autoDisqualify: false;  // ALWAYS false — never auto-disqualify
}

export interface IntegrityFlag {
  type: 'inconsistency' | 'ai_pattern' | 'coaching' | 'impersonation';
  severity: 'low' | 'medium' | 'high';
  evidence: string;
  confidence: number;
}

// ─── Profile Type ────────────────────────────────────────────

export type CandidateProfileType =
  | 'standard'
  | 'career_changer'
  | 'career_returner'
  | 'early_career'
  | 'senior_executive'
  | 'contractor';

// ─── Candidate Intelligence Layer ────────────────────────────

export class CandidateIntelligenceLayer {
  /**
   * Extract all skill signals from full session transcript.
   * Skills: skill-signal-detector
   */
  async extractSkillSignals(
    session: InterviewSession
  ): Promise<LayerResult<SkillSignal[]>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'skill-signal-detector',
      { sessionId: session.sessionId, transcriptLength: session.transcript.length },
      async () => {
        const fullTranscript = session.transcript
          .filter((e) => e.speaker === 'candidate')
          .map((e) => e.text)
          .join(' ');

        const response = await callVertexAI(
          `Extract skill signals from interview transcripts.
Detect EXPLICIT signals (directly named tools/technologies) and
IMPLICIT signals (demonstrated knowledge without naming).
Return only valid JSON.`,
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Extract skills from: "${fullTranscript.slice(0, 1500)}"

Return ONLY JSON array:
[{
  "skill": "TypeScript",
  "type": "explicit",
  "confidence": 95,
  "evidence": "Candidate said 'I used TypeScript with strict mode'"
}]`,
                },
              ],
            },
          ],
          { temperature: 0.1, maxOutputTokens: 1500 }
        );

        return parseAIJson<SkillSignal[]>(response);
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  /**
   * Update candidate knowledge graph in Firestore.
   * Skills: candidate-knowledge-graph
   */
  async updateKnowledgeGraph(
    session: InterviewSession,
    skillSignals: SkillSignal[],
    context: CandidateContextMap
  ): Promise<LayerResult<CandidateKnowledgeGraph>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'candidate-knowledge-graph',
      { candidateId: session.candidateId, signalCount: skillSignals.length },
      async () => {
        const graphRef = db
          .collection('candidates')
          .doc(session.candidateId)
          .collection('knowledgeGraph')
          .doc(session.enterpriseId);

        const existing = await graphRef.get();
        const existingGraph = existing.exists
          ? (existing.data() as CandidateKnowledgeGraph)
          : null;

        // Build updated skill nodes
        const skillNodes: SkillNode[] = skillSignals.map((signal, idx) => ({
          id: `skill_${idx}_${Date.now()}`,
          name: signal.skill,
          category: this.classifySkillCategory(signal.skill),
          proficiencyLevel: this.mapConfidenceToProficiency(signal.confidence),
          confidence: signal.confidence,
          evidenceSessions: [session.sessionId],
        }));

        // Merge with existing nodes
        const mergedSkills = this.mergeSkillNodes(existingGraph?.skills ?? [], skillNodes);

        const graph: CandidateKnowledgeGraph = {
          candidateId: session.candidateId,
          enterpriseId: session.enterpriseId,
          skills: mergedSkills,
          experiences: context.notableProjects.map((p) => ({
            role: context.currentRole ?? 'Unknown',
            company: 'Unknown',
            keyAchievements: [p.context],
            linkedSkills: context.skills.slice(0, 3),
          })),
          lastUpdated: FieldValue.serverTimestamp(),
        };

        await graphRef.set(graph, { merge: true });

        await auditLog({
          action: 'knowledge_graph.updated',
          entityId: session.candidateId,
          enterpriseId: session.enterpriseId,
          actorId: 'system/candidate-intelligence',
        });

        return graph;
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  /**
   * Detect candidate profile type for interview adaptation.
   * Skills: candidate-profile-adapter
   */
  async detectProfileType(
    context: CandidateContextMap,
    resumeText?: string
  ): Promise<LayerResult<CandidateProfileType>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'candidate-profile-adapter',
      { currentRole: context.currentRole, yearsExperience: context.yearsExperience },
      async () => {
        if (!resumeText && context.yearsExperience === null) return 'standard';

        const response = await callVertexAI(
          'Classify candidate profile type for interview adaptation. Return only the profile type string.',
          [
            {
              role: 'user',
              parts: [
                {
                  text: `Classify: 
Current role: ${context.currentRole ?? 'Unknown'}
Years experience: ${context.yearsExperience ?? 'Unknown'}
Resume excerpt: "${(resumeText ?? '').slice(0, 300)}"

Return ONLY one of: standard, career_changer, career_returner, early_career, senior_executive, contractor`,
                },
              ],
            },
          ],
          { temperature: 0.1, maxOutputTokens: 20 }
        );

        const type = response.trim().toLowerCase() as CandidateProfileType;
        const valid: CandidateProfileType[] = [
          'standard', 'career_changer', 'career_returner',
          'early_career', 'senior_executive', 'contractor',
        ];
        return valid.includes(type) ? type : 'standard';
      }
    );

    activations.push(activation);
    return buildLayerResult(result ?? 'standard', activations, start);
  }

  /**
   * Run integrity assessment on completed session.
   * Skills: interview-integrity-engine
   */
  async assessIntegrity(
    session: InterviewSession,
    consistencyFlags: CandidateContextMap['consistencyFlags']
  ): Promise<LayerResult<IntegrityAssessment>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      'interview-integrity-engine',
      { sessionId: session.sessionId, consistencyFlagCount: consistencyFlags.length },
      async () => {
        const flags: IntegrityFlag[] = [];

        // Map consistency flags from context memory
        for (const flag of consistencyFlags) {
          flags.push({
            type: 'inconsistency',
            severity: 'low',
            evidence: `${flag.topic}: stated "${flag.delta}" (Q${flag.q1Ref} vs Q${flag.q2Ref})`,
            confidence: 65,
          });
        }

        // Detect AI-generated pattern (uniform answer lengths)
        const candidateAnswers = session.transcript.filter((e) => e.speaker === 'candidate');
        if (candidateAnswers.length >= 5) {
          const durations = candidateAnswers.map((e) => e.durationMs);
          const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
          const variance = durations.reduce((sum, d) => sum + Math.pow(d - avg, 2), 0) / durations.length;
          const stdDev = Math.sqrt(variance);
          if (stdDev < 5000 && avg > 30000) {
            // Very uniform answers > 30s each — suspicious
            flags.push({
              type: 'ai_pattern',
              severity: 'medium',
              evidence: `Answer duration variance unusually low (stdDev: ${Math.round(stdDev)}ms) — possible coaching or AI assistance`,
              confidence: 62,
            });
          }
        }

        const highFlags = flags.filter((f) => f.severity === 'high');
        const riskScore = Math.min(
          100,
          flags.reduce((sum, f) => sum + (f.severity === 'high' ? 30 : f.severity === 'medium' ? 15 : 5), 0)
        );

        const assessment: IntegrityAssessment = {
          sessionId: session.sessionId,
          enterpriseId: session.enterpriseId,
          overallRiskLevel: riskScore >= 60 ? 'high' : riskScore >= 25 ? 'medium' : 'low',
          riskScore,
          flags,
          requiresHumanReview: highFlags.length > 0 || riskScore >= 60,
          autoDisqualify: false,  // ALWAYS false
        };

        if (assessment.requiresHumanReview) {
          await auditLog({
            action: 'integrity.high_risk_flagged',
            entityId: session.sessionId,
            enterpriseId: session.enterpriseId,
            actorId: 'system/integrity-engine',
            newState: { riskScore, flagCount: flags.length },
          });
        }

        return assessment;
      }
    );

    activations.push(activation);
    return buildLayerResult(result, activations, start);
  }

  // ── Private helpers ──────────────────────────────────────────

  private classifySkillCategory(skillName: string): SkillNode['category'] {
    const technical = ['typescript', 'javascript', 'python', 'go', 'rust', 'react', 'node', 'sql', 'kubernetes', 'docker', 'aws', 'gcp', 'azure', 'graphql', 'redis', 'postgresql', 'mongodb'];
    const leadership = ['leadership', 'management', 'strategy', 'vision', 'coaching', 'mentoring'];
    const behavioral = ['communication', 'teamwork', 'collaboration', 'negotiation', 'presentation'];
    const lower = skillName.toLowerCase();
    if (technical.some((t) => lower.includes(t))) return 'technical';
    if (leadership.some((l) => lower.includes(l))) return 'leadership';
    if (behavioral.some((b) => lower.includes(b))) return 'behavioral';
    return 'domain';
  }

  private mapConfidenceToProficiency(confidence: number): SkillNode['proficiencyLevel'] {
    if (confidence >= 90) return 'expert';
    if (confidence >= 70) return 'proficient';
    if (confidence >= 50) return 'working';
    return 'exposure';
  }

  private mergeSkillNodes(existing: SkillNode[], incoming: SkillNode[]): SkillNode[] {
    const map = new Map(existing.map((s) => [s.name.toLowerCase(), s]));
    for (const node of incoming) {
      const key = node.name.toLowerCase();
      if (map.has(key)) {
        const ex = map.get(key)!;
        // Take higher confidence, add session reference
        map.set(key, {
          ...ex,
          confidence: Math.max(ex.confidence, node.confidence),
          evidenceSessions: [...new Set([...ex.evidenceSessions, ...node.evidenceSessions])],
        });
      } else {
        map.set(key, node);
      }
    }
    return Array.from(map.values());
  }
}
