import { NextResponse } from "next/server";

type JsonObject = Record<string, unknown>;

const rateLimitStore = new Map<string, { count: number; expiresAt: number }>();

export function errorResponse(message: string, status = 500, details?: JsonObject) {
    return NextResponse.json(
        {
            ok: false,
            error: message,
            ...(details ? { details } : {}),
        },
        { status }
    );
}

export function okResponse(payload: JsonObject, status = 200) {
    return NextResponse.json({ ok: true, ...payload }, { status });
}

export async function safeJson<T>(req: Request): Promise<T> {
    try {
        return (await req.json()) as T;
    } catch {
        throw new Error("Invalid JSON body");
    }
}

export function applyRateLimit(req: Request, keyPrefix: string, limit: number, windowMs: number) {
    const now = Date.now();
    const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        req.headers.get("x-real-ip") ||
        "unknown";
    const key = `${keyPrefix}:${ip}`;

    const entry = rateLimitStore.get(key);
    if (!entry || now >= entry.expiresAt) {
        rateLimitStore.set(key, { count: 1, expiresAt: now + windowMs });
        return null;
    }

    if (entry.count >= limit) {
        const retryAfterSec = Math.ceil((entry.expiresAt - now) / 1000);
        return errorResponse("Too many requests. Please retry later.", 429, {
            retry_after_seconds: retryAfterSec,
        });
    }

    entry.count += 1;
    return null;
}
