import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import {
  SESSION_COOKIE_NAME,
  verifyServerSessionCookie,
  type ServerSession,
} from '@/lib/auth/session';

export type OwnerGuardResult =
  | { readonly status: 'unverified'; readonly session: ServerSession }
  | { readonly status: 'authenticated'; readonly session: ServerSession };

export type OperatorGuardResult =
  | { readonly status: 'unverified'; readonly session: ServerSession }
  | { readonly status: 'forbidden'; readonly session: ServerSession }
  | { readonly status: 'authorized'; readonly session: ServerSession };

export async function getServerSession(): Promise<ServerSession | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!sessionCookie) {
    return null;
  }

  return verifyServerSessionCookie(sessionCookie);
}

export async function requireOwnerSession(locale: AppLocale): Promise<OwnerGuardResult> {
  const session = await getServerSession();
  if (!session) {
    return redirect({ href: '/connexion', locale });
  }

  if (!session.emailVerified) {
    return { status: 'unverified', session };
  }

  return { status: 'authenticated', session };
}

export async function requireOperatorSession(
  locale: AppLocale,
): Promise<OperatorGuardResult> {
  const session = await getServerSession();
  if (!session) {
    return redirect({ href: '/connexion', locale });
  }

  if (!session.emailVerified) {
    return { status: 'unverified', session };
  }

  if (session.role !== 'admin' && session.role !== 'operator') {
    return { status: 'forbidden', session };
  }

  return { status: 'authorized', session };
}
