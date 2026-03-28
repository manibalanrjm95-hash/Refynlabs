// ============================================================
// RefynLabs Interview Brain — Layer 1: Session Manager
// Skills: interview-session-manager
//
// Manages the complete interview session lifecycle.
// All session state transitions go through this layer.
// ============================================================

import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import type {
  InterviewSession,
  SessionStatus,
  EnterpriseInterviewConfig,
  ConsentRecord,
  LayerResult,
  BrainEvent,
  SkillActivation,
} from '../types';
import {
  db,
  generateSessionToken,
  validateSessionToken,
  auditLog,
  publishBrainEvent,
  getSecret,
  activateSkill,
  buildLayerResult,
  addHours,
} from '../lib/utils';

// ─── Valid State Transitions ─────────────────────────────────

const VALID_TRANSITIONS: Record<SessionStatus, SessionStatus[]> = {
  pending:   ['active', 'expired'],
  active:    ['completed', 'abandoned', 'expired', 'paused'],
  paused:    ['active', 'abandoned', 'expired'],
  completed: [],
  abandoned: [],
  expired:   [],
};

// ─── Session Manager ─────────────────────────────────────────

export class SessionManager {
  private readonly skillName = 'interview-session-manager';

  /**
   * Create a new interview session.
   * Status starts as 'pending' — consent gate not yet passed.
   */
  async initializeSession(
    candidateId: string,
    enterpriseId: string,
    config: EnterpriseInterviewConfig
  ): Promise<LayerResult<InterviewSession>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result: session, activation } = await activateSkill(
      this.skillName,
      { candidateId, enterpriseId, roleId: config.roleId },
      async () => {
        const secret = await getSecret('SESSION_TOKEN_SECRET');
        const sessionId = generateSessionToken(candidateId, config.roleId, secret);

        const newSession: InterviewSession = {
          sessionId,
          enterpriseId,
          candidateId,
          roleId: config.roleId,
          status: 'pending',
          type: 'standard',
          consentRecord: null,
          transcript: [],
          scores: {},
          swot: null,
          redFlags: [],
          resumeFitScore: null,
          sentimentArc: [],
          config,
          createdAt: FieldValue.serverTimestamp(),
          expiresAt: Timestamp.fromDate(addHours(new Date(), 48)),
        };

        // Write to Firestore: candidates/{candidateId}/sessions/{sessionId}
        await db
          .collection('candidates')
          .doc(candidateId)
          .collection('sessions')
          .doc(sessionId)
          .set(newSession);

        await auditLog({
          action: 'session.initialized',
          entityId: sessionId,
          enterpriseId,
          actorId: 'system/session-manager',
        });

        return newSession;
      }
    );

    activations.push(activation);

    if (session) {
      await publishBrainEvent({
        eventType: 'session.initialized',
        sessionId: session.sessionId,
        enterpriseId,
        candidateId,
        payload: { roleId: config.roleId, type: 'standard' },
        timestamp: Date.now(),
        sourceLayer: 'session-manager',
      });
    }

    return buildLayerResult(session, activations, start);
  }

  /**
   * Record candidate consent and activate the session.
   * No interview can begin without a valid consent record.
   */
  async activateWithConsent(
    sessionId: string,
    candidateId: string,
    enterpriseId: string,
    consentVersion: string
  ): Promise<LayerResult<InterviewSession>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      this.skillName,
      { sessionId, candidateId, enterpriseId, consentVersion },
      async () => {
        // Verify current status allows activation
        const sessionRef = db
          .collection('candidates')
          .doc(candidateId)
          .collection('sessions')
          .doc(sessionId);

        const snap = await sessionRef.get();
        if (!snap.exists) throw new Error(`Session not found: ${sessionId}`);

        const current = snap.data() as InterviewSession;
        this.assertValidTransition(current.status, 'active');

        // Write consent record BEFORE activating session
        const consentRecord: ConsentRecord = {
          candidateId,
          sessionId,
          timestamp: Date.now(),
          consentVersion,
          consentText:
            'This interview is conducted by an AI system. Your responses will be recorded, transcribed, and analysed.',
        };

        await sessionRef.update({
          status: 'active',
          consentRecord,
          activatedAt: FieldValue.serverTimestamp(),
        });

        await auditLog({
          action: 'session.activated',
          entityId: sessionId,
          enterpriseId,
          actorId: candidateId,
          newState: { status: 'active', consentVersion },
        });

        return { ...current, status: 'active', consentRecord };
      }
    );

    activations.push(activation);

    if (result) {
      await publishBrainEvent({
        eventType: 'session.activated',
        sessionId,
        enterpriseId,
        candidateId,
        payload: { consentVersion },
        timestamp: Date.now(),
        sourceLayer: 'session-manager',
      });
    }

    return buildLayerResult(result, activations, start);
  }

  /**
   * Transition session to a new status.
   * All transitions are validated and audited.
   */
  async transitionSession(
    sessionId: string,
    candidateId: string,
    enterpriseId: string,
    to: SessionStatus,
    reason?: string
  ): Promise<LayerResult<void>> {
    const start = Date.now();
    const activations: SkillActivation[] = [];

    const { result, activation } = await activateSkill(
      this.skillName,
      { sessionId, to, reason },
      async () => {
        const sessionRef = db
          .collection('candidates')
          .doc(candidateId)
          .collection('sessions')
          .doc(sessionId);

        const snap = await sessionRef.get();
        if (!snap.exists) throw new Error(`Session not found: ${sessionId}`);

        const current = snap.data() as InterviewSession;
        this.assertValidTransition(current.status, to);

        const update: Record<string, unknown> = {
          status: to,
          [`${to}At`]: FieldValue.serverTimestamp(),
        };

        await sessionRef.update(update);

        await auditLog({
          action: `session.${to}`,
          entityId: sessionId,
          enterpriseId,
          actorId: 'system/session-manager',
          previousState: { status: current.status },
          newState: { status: to, reason },
        });

        const eventType = `session.${to}` as BrainEvent['eventType'];
        await publishBrainEvent({
          eventType,
          sessionId,
          enterpriseId,
          candidateId,
          payload: { from: current.status, to, reason },
          timestamp: Date.now(),
          sourceLayer: 'session-manager',
        });

        return undefined;
      }
    );

    activations.push(activation);
    return buildLayerResult(result ?? null, activations, start);
  }

  /**
   * Load a session from Firestore with enterprise isolation enforced.
   */
  async getSession(
    sessionId: string,
    candidateId: string,
    enterpriseId: string
  ): Promise<InterviewSession | null> {
    const snap = await db
      .collection('candidates')
      .doc(candidateId)
      .collection('sessions')
      .doc(sessionId)
      .get();

    if (!snap.exists) return null;

    const session = snap.data() as InterviewSession;

    // Enforce multi-tenant isolation
    if (session.enterpriseId !== enterpriseId) {
      throw new Error('Enterprise isolation violation: session does not belong to this enterprise');
    }

    return session;
  }

  /**
   * Append a transcript entry to the session.
   */
  async appendTranscript(
    sessionId: string,
    candidateId: string,
    entry: InterviewSession['transcript'][number]
  ): Promise<void> {
    await db
      .collection('candidates')
      .doc(candidateId)
      .collection('sessions')
      .doc(sessionId)
      .update({
        transcript: FieldValue.arrayUnion(entry),
      });
  }

  private assertValidTransition(from: SessionStatus, to: SessionStatus): void {
    if (!VALID_TRANSITIONS[from].includes(to)) {
      throw new Error(`Invalid session transition: ${from} → ${to}`);
    }
  }
}

export const sessionManager = new SessionManager();
