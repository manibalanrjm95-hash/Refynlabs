// ─────────────────────────────────────────────────────────────────────────────
// Interview Coverage Engine
// Tracks which competencies have been evaluated during a session.
// The cognitive interviewer uses this to prioritize uncovered areas.
// The recruiter dashboard uses this to show coverage completeness.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Competency Definitions ───────────────────────────────────────────────────

export interface CompetencyDefinition {
  id: string;
  label: string;
  description: string;
  defaultWeight: number;   // 0-1, must sum to 1.0 per set
  interviewType: ("Technical" | "Behavioral" | "Mixed" | "System Design" | "Case Study" | "all")[];
}

export const CORE_COMPETENCIES: CompetencyDefinition[] = [
  {
    id: "technical_knowledge",
    label: "Technical Knowledge",
    description: "Domain-specific technical skills and depth of knowledge",
    defaultWeight: 0.25,
    interviewType: ["Technical", "Mixed", "all"],
  },
  {
    id: "problem_solving",
    label: "Problem Solving",
    description: "Structured thinking, debugging, and analytical reasoning",
    defaultWeight: 0.20,
    interviewType: ["Technical", "Mixed", "System Design", "Case Study", "all"],
  },
  {
    id: "communication",
    label: "Communication",
    description: "Clarity, structure, and effectiveness in explaining ideas",
    defaultWeight: 0.20,
    interviewType: ["all"],
  },
  {
    id: "leadership",
    label: "Leadership & Ownership",
    description: "Ownership, decision-making, and influencing without authority",
    defaultWeight: 0.15,
    interviewType: ["Behavioral", "Mixed", "all"],
  },
  {
    id: "system_design",
    label: "System Design",
    description: "Architecture thinking, scalability, and technical trade-offs",
    defaultWeight: 0.20,
    interviewType: ["System Design", "Technical"],
  },
  {
    id: "collaboration",
    label: "Collaboration",
    description: "Cross-functional teamwork and stakeholder management",
    defaultWeight: 0.15,
    interviewType: ["Behavioral", "Mixed"],
  },
  {
    id: "adaptability",
    label: "Adaptability & Learning",
    description: "Handling ambiguity, learning from failure, growing under pressure",
    defaultWeight: 0.15,
    interviewType: ["Behavioral", "Mixed", "all"],
  },
  {
    id: "impact_delivery",
    label: "Impact & Delivery",
    description: "Quantifiable outcomes, shipping velocity, results orientation",
    defaultWeight: 0.20,
    interviewType: ["Mixed", "all"],
  },
];

// ─── Coverage State ───────────────────────────────────────────────────────────

export interface CompetencyCoverage {
  competencyId: string;
  label: string;
  covered: boolean;
  turnsSpent: number;
  avgQualityWhenCovered: number | null;
  firstCoveredAt: number | null;  // question index
}

export interface CoverageReport {
  sessionId: string;
  coverageMap: Record<string, CompetencyCoverage>;
  totalCompetencies: number;
  coveredCount: number;
  coveragePercent: number;
  uncoveredLabels: string[];
  priorityGaps: string[];  // high-weight uncovered competencies
  updatedAt: string;
}

// ─── In-memory store ──────────────────────────────────────────────────────────

const _coverageStore = new Map<string, Record<string, CompetencyCoverage>>();

// ─── Initialize ───────────────────────────────────────────────────────────────

export function initCoverage(sessionId: string, interviewType = "Mixed"): CoverageReport {
  const relevantCompetencies = CORE_COMPETENCIES.filter(
    (c) => c.interviewType.includes("all") || c.interviewType.includes(interviewType as any)
  );

  const coverageMap: Record<string, CompetencyCoverage> = {};
  for (const comp of relevantCompetencies) {
    coverageMap[comp.id] = {
      competencyId: comp.id,
      label: comp.label,
      covered: false,
      turnsSpent: 0,
      avgQualityWhenCovered: null,
      firstCoveredAt: null,
    };
  }

  _coverageStore.set(sessionId, coverageMap);
  return buildReport(sessionId, coverageMap);
}

// ─── Mark competency as covered ───────────────────────────────────────────────

export function markCompetencyCovered(
  sessionId: string,
  competencyId: string,
  questionIndex: number,
  qualityScore: number
): void {
  const coverage = _coverageStore.get(sessionId);
  if (!coverage || !coverage[competencyId]) return;

  const entry = coverage[competencyId]!;
  entry.turnsSpent += 1;

  if (!entry.covered) {
    entry.covered = true;
    entry.firstCoveredAt = questionIndex;
    entry.avgQualityWhenCovered = qualityScore;
  } else {
    // Rolling average
    entry.avgQualityWhenCovered =
      entry.avgQualityWhenCovered !== null
        ? Math.round((entry.avgQualityWhenCovered + qualityScore) / 2)
        : qualityScore;
  }

  _coverageStore.set(sessionId, coverage);
}

// ─── Auto-detect coverage from answer text ────────────────────────────────────

const COMPETENCY_KEYWORDS: Record<string, RegExp[]> = {
  technical_knowledge: [
    /\b(algorithm|data structure|api|framework|library|codebase|architecture|stack|backend|frontend|database|sql|nosql|rest|graphql|typescript|python|java|go|react|node)\b/i,
  ],
  problem_solving: [
    /\b(debug|root cause|hypothesis|traced|investigated|solved|approach|solution|trade[-\s]off|analyzed|diagnos)\b/i,
  ],
  communication: [
    /\b(explain|present|align|stakeholder|meeting|document|wrote|communicated|update|briefed|reported)\b/i,
  ],
  leadership: [
    /\b(led|owned|drove|decision|initiative|hired|mentored|coach|manage|responsible for|accountable)\b/i,
  ],
  system_design: [
    /\b(scale|distributed|microservice|latency|throughput|cache|queue|load balance|failover|redundan|design pattern)\b/i,
  ],
  collaboration: [
    /\b(team|cross[-\s]functional|partner|collaborate|worked with|pair|sprint|agile|pm|designer|stakeholder)\b/i,
  ],
  adaptability: [
    /\b(change|pivot|ambig|uncertain|learn|fail|mistake|feedback|adapt|challenge|obstacle|unexpected)\b/i,
  ],
  impact_delivery: [
    /\b(shipped|delivered|launched|result|metric|kpi|improve|reduce|increase|percent|users|revenue|impact|outcome)\b/i,
  ],
};

export function detectCoverageFromAnswer(
  sessionId: string,
  answerText: string,
  questionIndex: number,
  qualityScore: number
): string[] {
  const coverage = _coverageStore.get(sessionId);
  if (!coverage) return [];

  const covered: string[] = [];
  for (const [competencyId, patterns] of Object.entries(COMPETENCY_KEYWORDS)) {
    if (coverage[competencyId] && patterns.some((r) => r.test(answerText))) {
      markCompetencyCovered(sessionId, competencyId, questionIndex, qualityScore);
      covered.push(competencyId);
    }
  }
  return covered;
}

// ─── Get coverage report ──────────────────────────────────────────────────────

export function getCoverageReport(sessionId: string): CoverageReport | null {
  const coverage = _coverageStore.get(sessionId);
  if (!coverage) return null;
  return buildReport(sessionId, coverage);
}

export function getCoverageMap(sessionId: string): Record<string, boolean> {
  const coverage = _coverageStore.get(sessionId);
  if (!coverage) return {};
  return Object.fromEntries(
    Object.entries(coverage).map(([id, c]) => [id, c.covered])
  );
}

export function clearCoverage(sessionId: string): void {
  _coverageStore.delete(sessionId);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildReport(
  sessionId: string,
  coverageMap: Record<string, CompetencyCoverage>
): CoverageReport {
  const entries = Object.values(coverageMap);
  const coveredCount = entries.filter((e) => e.covered).length;
  const uncoveredLabels = entries.filter((e) => !e.covered).map((e) => e.label);

  // Priority gaps: high-weight competencies that aren't covered
  const priorityGaps = CORE_COMPETENCIES
    .filter((c) => c.defaultWeight >= 0.20 && coverageMap[c.id] && !coverageMap[c.id]!.covered)
    .map((c) => c.label);

  return {
    sessionId,
    coverageMap,
    totalCompetencies: entries.length,
    coveredCount,
    coveragePercent: entries.length > 0 ? Math.round((coveredCount / entries.length) * 100) : 0,
    uncoveredLabels,
    priorityGaps,
    updatedAt: new Date().toISOString(),
  };
}
