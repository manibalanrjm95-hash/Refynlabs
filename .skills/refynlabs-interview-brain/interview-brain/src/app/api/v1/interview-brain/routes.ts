// ============================================================
// RefynLabs — Next.js API Routes for Interview Brain
// All routes versioned under /api/v1/interview-brain/
// ============================================================

// ─── POST /api/v1/interview-brain/sessions ─────────────────
// app/api/v1/interview-brain/sessions/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { interviewBrain } from '@/interview-brain/orchestrator/orchestrator';
import { getEnterpriseConfig } from '@/lib/enterprise-config';
import { verifyAuth } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const { candidateId, enterpriseId, roleId } = await req.json();

    if (!candidateId || !enterpriseId || !roleId) {
      return NextResponse.json(
        { error: 'candidateId, enterpriseId, and roleId are required' },
        { status: 400 }
      );
    }

    const config = await getEnterpriseConfig(enterpriseId, roleId);
    if (!config) {
      return NextResponse.json({ error: 'Enterprise config not found' }, { status: 404 });
    }

    const result = await interviewBrain.initializeSession(candidateId, enterpriseId, config);

    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    console.error('[API] Session initialization failed:', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── POST /api/v1/interview-brain/sessions/[sessionId]/consent ─
// app/api/v1/interview-brain/sessions/[sessionId]/consent/route.ts

export async function POSTConsent(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  try {
    const { candidateId, enterpriseId, consentVersion } = await req.json();

    await interviewBrain.activateWithConsent(
      params.sessionId,
      candidateId,
      enterpriseId,
      consentVersion
    );

    return NextResponse.json({ success: true, status: 'active' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── POST /api/v1/interview-brain/sessions/[sessionId]/start ──
// app/api/v1/interview-brain/sessions/[sessionId]/start/route.ts

export async function POSTStart(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  try {
    const { candidateId, enterpriseId } = await req.json();

    const result = await interviewBrain.startInterview(
      params.sessionId,
      candidateId,
      enterpriseId
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── POST /api/v1/interview-brain/sessions/[sessionId]/answer ─
// app/api/v1/interview-brain/sessions/[sessionId]/answer/route.ts

export async function POSTAnswer(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  try {
    const { candidateId, enterpriseId, entry } = await req.json();

    const result = await interviewBrain.processAnswer(
      params.sessionId,
      candidateId,
      enterpriseId,
      entry
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── POST /api/v1/interview-brain/sessions/[sessionId]/complete ─
// app/api/v1/interview-brain/sessions/[sessionId]/complete/route.ts

export async function POSTComplete(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  try {
    const { candidateId, enterpriseId } = await req.json();

    // Auth: only system services or verified session tokens can complete
    const authResult = await verifyAuth(req);
    if (!authResult.valid) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const result = await interviewBrain.completeInterview(
      params.sessionId,
      candidateId,
      enterpriseId
    );

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── DELETE /api/v1/interview-brain/sessions/[sessionId] ──────
// Abandon a session (candidate dropout or admin action)

export async function DELETESession(
  req: NextRequest,
  { params }: { params: { sessionId: string } }
) {
  try {
    const { candidateId, enterpriseId, reason } = await req.json();

    await interviewBrain.abandonSession(
      params.sessionId,
      candidateId,
      enterpriseId,
      reason ?? 'Candidate abandoned session'
    );

    return NextResponse.json({ success: true, status: 'abandoned' });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// ─── GET /api/v1/interview-brain/insights ─────────────────────
// Recruiter dashboard insights

export async function GETInsights(
  req: NextRequest
) {
  try {
    const { searchParams } = new URL(req.url);
    const enterpriseId = searchParams.get('enterpriseId');
    const roleId = searchParams.get('roleId');

    if (!enterpriseId || !roleId) {
      return NextResponse.json({ error: 'enterpriseId and roleId required' }, { status: 400 });
    }

    const authResult = await verifyAuth(req);
    if (!authResult.valid || authResult.enterpriseId !== enterpriseId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Import analytics engine for insights
    const { AnalyticsEngine } = await import('@/interview-brain/analytics-engine/analytics-engine');
    const analytics = new AnalyticsEngine();
    const insightsResult = await analytics.generateRecruiterInsights(enterpriseId, roleId);

    return NextResponse.json({ success: true, insights: insightsResult.data });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Internal error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
