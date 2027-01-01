import 'server-only';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getAdminAuth } from '@/lib/firebase/admin';
import type { UserRole } from '@/types/domain';

export const SESSION_COOKIE_NAME = '__session';
export const SESSION_MAX_AGE_SECONDS = 5 * 24 * 60 * 60;
export const SESSION_EXPIRES_IN_MS = SESSION_MAX_AGE_SECONDS * 1000;

export interface ServerSession {
  readonly uid: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly role: UserRole | null;
}

const EXPECTED_AUTH_TOKEN_ERRORS: ReadonlySet<string> = new Set([
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
  'auth/session-cookie-expired',
  'auth/session-cookie-revoked',
  'auth/invalid-session-cookie',
  'auth/argument-error',
  'auth/user-disabled',
  'auth/user-not-found',
]);

export function extractFirebaseAuthErrorCode(err: unknown): string | null {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { readonly code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

export function isExpectedFirebaseSessionError(err: unknown): boolean {
  const code = extractFirebaseAuthErrorCode(err);
  return code !== null && EXPECTED_AUTH_TOKEN_ERRORS.has(code);
}

export function extractRoleClaim(decoded: DecodedIdToken): UserRole | null {
  const role = decoded.role;
  if (role === 'admin' || role === 'operator' || role === 'owner') {
    return role;
  }
  return null;
}

function toServerSession(decoded: DecodedIdToken): ServerSession {
  return {
    uid: decoded.uid,
    email: typeof decoded.email === 'string' ? decoded.email : null,
    emailVerified: decoded.email_verified === true,
    role: extractRoleClaim(decoded),
  };
}

export function buildSessionCookieOptions(maxAgeSeconds: number = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: maxAgeSeconds,
  };
}

export async function createVerifiedSession(idToken: string): Promise<{
  readonly sessionCookie: string;
  readonly session: ServerSession;
}> {
  const adminAuth = getAdminAuth();
  const decoded = await adminAuth.verifyIdToken(idToken, true);
  const sessionCookie = await adminAuth.createSessionCookie(idToken, {
    expiresIn: SESSION_EXPIRES_IN_MS,
  });

  return {
    sessionCookie,
    session: toServerSession(decoded),
  };
}

export async function verifyServerSessionCookie(
  sessionCookie: string,
): Promise<ServerSession | null> {
  const trimmed = sessionCookie.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const decoded = await getAdminAuth().verifySessionCookie(trimmed, true);
    return toServerSession(decoded);
  } catch (err) {
    if (isExpectedFirebaseSessionError(err)) {
      return null;
    }
    console.error('[auth/session] unexpected verifySessionCookie failure', {
      code: extractFirebaseAuthErrorCode(err),
      name: err instanceof Error ? err.name : 'UnknownError',
    });
    throw err;
  }
}

export async function revokeSessionCookie(sessionCookie: string): Promise<void> {
  const session = await verifyServerSessionCookie(sessionCookie);
  if (session) {
    await getAdminAuth().revokeRefreshTokens(session.uid);
  }
}
