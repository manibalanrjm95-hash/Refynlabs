export function generateTraceId(): string {
  return `trace_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function isVoiceDebugEnabled(): boolean {
  return process.env.NEXT_PUBLIC_VOICE_DEBUG_MODE === 'true' || process.env.NODE_ENV === 'development';
}

/**
 * Phase 12: In debug mode, ALL logs surface. In prod, respect the flag.
 * When NEXT_PUBLIC_VOICE_DEBUG_MODE=true, failures MUST NOT be swallowed.
 */
export function isStrictDebugMode(): boolean {
  return process.env.NEXT_PUBLIC_VOICE_DEBUG_MODE === 'true';
}

/**
 * Phase 1 + Phase 10: Hard assertion — throws if traceId is missing.
 * Use at pipeline boundaries where a traceId MUST be present.
 */
export function requireTraceId(traceId: string | null | undefined, context: string): string {
  if (!traceId || typeof traceId !== 'string' || !traceId.trim()) {
    const msg = `[Trace] ❌ MISSING_TRACE_ID in context: ${context}`;
    console.error(msg);
    throw new Error(msg);
  }
  return traceId;
}

export function traceLog(
  traceId: string,
  event: string,
  payload: Record<string, unknown> = {},
  level: 'info' | 'warn' | 'error' = 'info',
): void {
  // Phase 12: in strict debug mode all logs are always enabled
  if (!isVoiceDebugEnabled()) return;

  const line = {
    ts: new Date().toISOString(),
    traceId,
    event,
    ...payload,
  };
  const serialized = JSON.stringify(line);

  if (level === 'error') {
    console.error(serialized);
    return;
  }
  if (level === 'warn') {
    console.warn(serialized);
    return;
  }
  console.info(serialized);
}
