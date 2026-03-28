// ============================================================
// RefynLabs Interview Brain — Core Utilities
// Shared utilities used across all layers
// ============================================================

import { createHmac, randomBytes } from 'crypto';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { PubSub } from '@google-cloud/pubsub';
import type { BrainEvent, BrainEventType, SkillActivation, LayerResult } from '../types';

// ─── Firestore Client ────────────────────────────────────────

export const db = getFirestore();

// ─── Token Generation ────────────────────────────────────────

/**
 * Generate an HMAC-signed session token.
 * Never use bare UUIDs for session identifiers.
 */
export function generateSessionToken(
  candidateId: string,
  roleId: string,
  secret: string
): string {
  const nonce = randomBytes(16).toString('hex');
  const payload = `${candidateId}:${roleId}:${nonce}:${Date.now()}`;
  const signature = createHmac('sha256', secret).update(payload).digest('hex');
  return `${Buffer.from(payload).toString('base64url')}.${signature}`;
}

export function validateSessionToken(token: string, secret: string): boolean {
  try {
    const [payloadB64, signature] = token.split('.');
    const payload = Buffer.from(payloadB64, 'base64url').toString();
    const expected = createHmac('sha256', secret).update(payload).digest('hex');
    return expected === signature;
  } catch {
    return false;
  }
}

// ─── Pub/Sub Event Bus ───────────────────────────────────────

const pubsub = new PubSub();

export async function publishBrainEvent(event: BrainEvent): Promise<void> {
  const topic = pubsub.topic(event.eventType);
  await topic.publishMessage({
    data: Buffer.from(JSON.stringify(event)),
    attributes: {
      enterpriseId: event.enterpriseId,
      sessionId: event.sessionId,
      sourceLayer: event.sourceLayer,
    },
  });
}

// ─── Audit Logging ───────────────────────────────────────────

interface AuditLogEntry {
  action: string;
  entityId: string;
  enterpriseId: string;
  actorId: string;
  previousState?: Record<string, unknown>;
  newState?: Record<string, unknown>;
  aiReasoning?: string;
  confidence?: number;
}

/**
 * Write to Cloud SQL audit_log via REST endpoint.
 * Never write audit entries inline — always use this function.
 */
export async function auditLog(entry: AuditLogEntry): Promise<void> {
  const auditServiceUrl = await getSecret('AUDIT_SERVICE_URL');
  await fetch(`${auditServiceUrl}/api/v1/audit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${await getSecret('AUDIT_SERVICE_KEY')}`,
    },
    body: JSON.stringify({
      ...entry,
      timestamp: new Date().toISOString(),
      source: 'interview-brain',
    }),
  });
}

// ─── Secret Manager ──────────────────────────────────────────

const secretCache = new Map<string, { value: string; expiresAt: number }>();

/**
 * Retrieve secrets from Google Cloud Secret Manager.
 * Never use env vars or hardcoded values.
 */
export async function getSecret(secretName: string): Promise<string> {
  const cached = secretCache.get(secretName);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const { SecretManagerServiceClient } = await import('@google-cloud/secret-manager');
  const client = new SecretManagerServiceClient();
  const projectId = process.env['GOOGLE_CLOUD_PROJECT'];
  const [version] = await client.accessSecretVersion({
    name: `projects/${projectId}/secrets/${secretName}/versions/latest`,
  });
  const value = version.payload?.data?.toString() ?? '';
  secretCache.set(secretName, { value, expiresAt: Date.now() + 5 * 60 * 1000 });
  return value;
}

// ─── Skill Activation Wrapper ────────────────────────────────

/**
 * Wraps a skill invocation with timing, error handling, and logging.
 * Every skill call in the Interview Brain goes through this.
 */
export async function activateSkill<T>(
  skillName: string,
  input: Record<string, unknown>,
  handler: () => Promise<T>
): Promise<{ result: T | null; activation: SkillActivation }> {
  const start = Date.now();
  try {
    const result = await handler();
    const latencyMs = Date.now() - start;
    return {
      result,
      activation: { skillName, input, output: result as Record<string, unknown>, latencyMs },
    };
  } catch (error) {
    const latencyMs = Date.now() - start;
    const message = error instanceof Error ? error.message : String(error);
    return {
      result: null,
      activation: { skillName, input, latencyMs, error: message },
    };
  }
}

/**
 * Build a LayerResult from collected skill activations.
 */
export function buildLayerResult<T>(
  data: T | null,
  activations: SkillActivation[],
  startTime: number,
  error?: string
): LayerResult<T> {
  return {
    success: data !== null && !error,
    data,
    skillActivations: activations,
    latencyMs: Date.now() - startTime,
    error,
  };
}

// ─── Vertex AI Client ────────────────────────────────────────

export interface VertexAIMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

/**
 * Call Vertex AI Gemini 2.5 Pro for evaluation and analysis.
 * Used by cognitive, evaluation, and reporting layers.
 */
export async function callVertexAI(
  systemInstruction: string,
  messages: VertexAIMessage[],
  options: { temperature?: number; maxOutputTokens?: number } = {}
): Promise<string> {
  const { VertexAI } = await import('@google-cloud/vertexai');
  const projectId = process.env['GOOGLE_CLOUD_PROJECT'];
  const location = process.env['VERTEX_AI_LOCATION'] ?? 'us-central1';

  const vertexAI = new VertexAI({ project: projectId, location });
  const model = vertexAI.getGenerativeModel({
    model: 'gemini-2.5-pro',
    systemInstruction,
    generationConfig: {
      temperature: options.temperature ?? 0.2,
      maxOutputTokens: options.maxOutputTokens ?? 2048,
    },
  });

  const result = await model.generateContent({ contents: messages });
  return result.response.candidates?.[0]?.content.parts[0]?.text ?? '';
}

// ─── JSON Parser ─────────────────────────────────────────────

/**
 * Safely parse JSON from Vertex AI responses (strips markdown fences).
 */
export function parseAIJson<T>(raw: string): T {
  const cleaned = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
  return JSON.parse(cleaned) as T;
}

// ─── Date Utilities ──────────────────────────────────────────

export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}
