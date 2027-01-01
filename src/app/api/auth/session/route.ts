import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildSessionCookieOptions,
  createVerifiedSession,
  extractFirebaseAuthErrorCode,
  isExpectedFirebaseSessionError,
  revokeSessionCookie,
  SESSION_COOKIE_NAME,
} from '@/lib/auth/session';
import { extractClientIp } from '@/lib/security/client-ip';
import { parseJsonObjectBody } from '@/lib/security/http-json';
import { checkRateLimit } from '@/lib/security/rate-limit';

export const runtime = 'nodejs';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };
const SESSION_RATE_LIMIT_MAX_REQUESTS = 20;
const SESSION_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

const sessionRequestSchema = z.object({
  idToken: z.string().trim().min(1).max(8192),
});

export async function POST(request: Request): Promise<NextResponse> {
  const clientIp = extractClientIp(request);
  const rateLimit = checkRateLimit(`session:${clientIp}`, {
    limit: SESSION_RATE_LIMIT_MAX_REQUESTS,
    windowMs: SESSION_RATE_LIMIT_WINDOW_MS,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { ok: false, errorCode: 'RATE_LIMITED' },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  const bodyResult = await parseJsonObjectBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = sessionRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, errorCode: 'VALIDATION_ERROR' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const { sessionCookie, session } = await createVerifiedSession(parsed.data.idToken);
    const response = NextResponse.json(
      {
        ok: true,
        role: session.role,
        emailVerified: session.emailVerified,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );

    response.cookies.set(SESSION_COOKIE_NAME, sessionCookie, buildSessionCookieOptions());
    return response;
  } catch (err) {
    if (isExpectedFirebaseSessionError(err)) {
      return NextResponse.json(
        { ok: false, errorCode: 'INVALID_TOKEN' },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    console.error('[api/auth/session] failed to establish session cookie', {
      code: extractFirebaseAuthErrorCode(err),
      name: err instanceof Error ? err.name : 'UnknownError',
    });
    return NextResponse.json(
      { ok: false, errorCode: 'INTERNAL_ERROR' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}

export async function DELETE(): Promise<NextResponse> {
  const cookieStore = await cookies();
  const existingCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (existingCookie) {
    try {
      await revokeSessionCookie(existingCookie);
    } catch (err) {
      console.error('[api/auth/session] failed to revoke refresh tokens on sign-out', {
        code: extractFirebaseAuthErrorCode(err),
        name: err instanceof Error ? err.name : 'UnknownError',
      });
    }
  }

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_STORE_HEADERS },
  );
  response.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieOptions(0));
  return response;
}
