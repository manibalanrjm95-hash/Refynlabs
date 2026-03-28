// ─────────────────────────────────────────────────────────────────────────────
// Skill: skill-signal-detector
// Extracts explicit (named) and implicit (demonstrated) skill signals from
// candidate text (resume, answer transcript, or full session transcript).
// ─────────────────────────────────────────────────────────────────────────────

import { getGeminiModel, parseModelJson } from "@/lib/api/gemini";
import type { SkillFitScore, SkillSignal } from "../types";

export interface SignalDetectorInput {
  text: string;                    // Answer text, transcript chunk, or resume
  requiredSkills?: string[];       // From JD intelligence
  niceToHaveSkills?: string[];     // From JD intelligence
  context?: "answer" | "resume" | "transcript";
}

export async function detectSkillSignals(
  input: SignalDetectorInput
): Promise<SkillFitScore> {
  const {
    text,
    requiredSkills = [],
    niceToHaveSkills = [],
    context = "answer",
  } = input;

  if (!text || text.trim().length < 20) {
    return {
      required: 0,
      bonus: 0,
      composite: 0,
      detectedSkills: [],
    };
  }

  const model = getGeminiModel();

  const prompt = `You are the RefynLabs Skill Signal Detector skill.

Analyze the following ${context} text and extract TWO types of skill signals:

1. EXPLICIT: Candidate directly names tools, technologies, methodologies, or frameworks.
   Example: "I used Firestore, Cloud Run, and Pub/Sub" → skills: Firestore, Cloud Run, Pub/Sub

2. IMPLICIT: Candidate demonstrates knowledge through behavior/outcome descriptions without naming.
   Example: "I set up message queues so services wouldn't be tightly coupled"
   → implied: event-driven architecture, microservices design, loose coupling

${requiredSkills.length > 0 ? `REQUIRED SKILLS TO DETECT: ${requiredSkills.join(", ")}` : ""}
${niceToHaveSkills.length > 0 ? `NICE-TO-HAVE SKILLS: ${niceToHaveSkills.join(", ")}` : ""}

TEXT TO ANALYZE:
${text.substring(0, 4000)}

Output ONLY this JSON (no markdown, no explanation):
{
  "signals": [
    {
      "skill": "skill name",
      "type": "explicit" or "implicit",
      "confidence": 0,
      "evidence": "verbatim quote or paraphrase from text"
    }
  ]
}

Rules:
- confidence 0-100: how certain you are this skill was demonstrated
- Keep evidence short (max 2 sentences)
- Limit to top 15 signals maximum
- Prefer precision over recall — only flag clear evidence`;

  try {
    const result = await model.generateContent([
      { text: "You are the RefynLabs Skill Signal Detector. Output ONLY valid JSON." },
      { text: prompt },
    ]);

    const raw = parseModelJson(result.response.text());
    const signals: SkillSignal[] = (raw.signals ?? []).map((s: any) => ({
      skill: String(s.skill ?? ""),
      type: s.type === "implicit" ? "implicit" : "explicit",
      confidence: Math.max(0, Math.min(100, Number(s.confidence) || 50)),
      evidence: String(s.evidence ?? ""),
    }));

    return calculateSkillFit(signals, requiredSkills, niceToHaveSkills);
  } catch {
    return { required: 0, bonus: 0, composite: 0, detectedSkills: [] };
  }
}

// ─── JD Match Scoring (from skill-signal-detector instructions) ───────────────
function calculateSkillFit(
  detectedSkills: SkillSignal[],
  requiredSkills: string[],
  niceToHaveSkills: string[]
): SkillFitScore {
  const isPresent = (target: string, signals: SkillSignal[]): boolean =>
    signals.some(
      (s) =>
        s.confidence >= 50 &&
        (s.skill.toLowerCase().includes(target.toLowerCase()) ||
          target.toLowerCase().includes(s.skill.toLowerCase()))
    );

  const requiredMatch =
    requiredSkills.length > 0
      ? (requiredSkills.filter((s) => isPresent(s, detectedSkills)).length / requiredSkills.length) * 100
      : 50; // no required skills specified — neutral

  const bonusMatch =
    niceToHaveSkills.length > 0
      ? (niceToHaveSkills.filter((s) => isPresent(s, detectedSkills)).length / niceToHaveSkills.length) * 100
      : 50;

  const composite = Math.round(requiredMatch * 0.8 + bonusMatch * 0.2);

  return {
    required: Math.round(requiredMatch),
    bonus: Math.round(bonusMatch),
    composite,
    detectedSkills,
  };
}
