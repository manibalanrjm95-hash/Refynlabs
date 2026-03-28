'use strict';

const { GoogleGenAI } = require('@google/genai');

const EVALUATION_PROMPT = `You are an elite interview evaluation engine analyzing a completed interview session.

TRANSCRIPT:
{TRANSCRIPT}

ROLE CONTEXT:
{CONTEXT}

Return ONLY valid JSON matching this structure exactly:
{
  "hiring_likelihood": 0,
  "confidence_index": 0.0,
  "scores": {
    "communication": { "score": 0, "weight": 0.25, "evidence": "" },
    "technical_depth": { "score": 0, "weight": 0.30, "evidence": "" },
    "problem_solving": { "score": 0, "weight": 0.20, "evidence": "" },
    "leadership": { "score": 0, "weight": 0.15, "evidence": "" },
    "culture_fit": { "score": 0, "weight": 0.10, "evidence": "" }
  },
  "skill_radar": [{ "subject": "", "score": 0 }],
  "strength_clusters": [{ "title": "", "detail": "" }],
  "risk_flags": [{ "flag": "", "detail": "", "severity": "low" }],
  "behavioral_summary": "",
  "answer_rewrites": [{ "original_quote": "", "issue": "", "rewritten": "" }]
}`;

class EvaluationEngine {
    constructor() {
        this._apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    }

    async evaluate(transcript, context = {}) {
        if (!transcript || transcript.length === 0) {
            return { error: 'No transcript to evaluate' };
        }

        const formattedTranscript = transcript
            .map(m => `[${m.role.toUpperCase()}]: ${m.content}`)
            .join('\n\n');

        const contextStr = context.role
            ? `Role: ${context.role}, Seniority: ${context.seniority || 'N/A'}, Type: ${context.interviewType || 'Mixed'}`
            : 'General interview session';

        const prompt = EVALUATION_PROMPT
            .replace('{TRANSCRIPT}', formattedTranscript)
            .replace('{CONTEXT}', contextStr);

        try {
            const ai = new GoogleGenAI({ apiKey: this._apiKey });
            const response = await ai.models.generateContent({
                model: 'gemini-2.0-flash',
                contents: prompt,
                config: { responseMimeType: 'application/json' },
            });
            let raw = (response.text || '').replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            return JSON.parse(raw);
        } catch (err) {
            console.error('[EVAL] Evaluation failed:', err.message);
            return { error: 'Evaluation failed: ' + err.message };
        }
    }
}

module.exports = { EvaluationEngine };
