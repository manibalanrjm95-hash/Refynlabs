// ─────────────────────────────────────────────────────────────────────────────
// Observability Metrics — /api/v1/observability/metrics
// Phase 16: Returns latency benchmarks and skill execution logs from the
// voice server. Proxies to the voice server's /health/metrics endpoint.
// ─────────────────────────────────────────────────────────────────────────────

import { NextResponse } from 'next/server';

export async function GET() {
  const voiceServerUrl = process.env.NEXT_PUBLIC_VOICE_SERVER_URL ?? 'http://localhost:3001';

  try {
    const res = await fetch(`${voiceServerUrl}/health/metrics`, {
      cache: 'no-store',
    });

    if (!res.ok) {
      return NextResponse.json({ error: 'Metrics unavailable' }, { status: 503 });
    }

    const data = await res.json();
    return NextResponse.json({ data });
  } catch {
    return NextResponse.json({ error: 'Voice server unreachable' }, { status: 503 });
  }
}
