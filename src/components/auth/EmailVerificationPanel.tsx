'use client';

import { sendEmailVerification } from 'firebase/auth';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { useRouter } from '@/i18n/navigation';
import { getFirebaseAuth } from '@/lib/firebase/client';

interface SessionApiResult {
  readonly ok?: boolean;
  readonly role?: string | null;
  readonly emailVerified?: boolean;
}

function getFirebaseCode(err: unknown): string | null {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { readonly code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

export function EmailVerificationPanel({
  initialEmail,
  autoFocusHeading = false,
}: {
  readonly initialEmail?: string | null;
  readonly autoFocusHeading?: boolean;
}) {
  const t = useTranslations('auth.verifyEmail');
  const locale = useLocale();
  const router = useRouter();
  const { user, loading, isConfigured } = useAuth();
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (autoFocusHeading) {
      headingRef.current?.focus();
    }
  }, [autoFocusHeading]);

  const [pendingAction, setPendingAction] = useState<'resend' | 'refresh' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const displayedEmail = user?.email ?? initialEmail ?? '';
  const actionsDisabled = loading || pendingAction !== null;

  const handleResend = async (): Promise<void> => {
    setStatusMessage(null);
    setErrorMessage(null);

    if (!isConfigured) {
      setErrorMessage(t('actionFailed'));
      return;
    }

    const auth = getFirebaseAuth();
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMessage(t('sessionExpired'));
      return;
    }

    setPendingAction('resend');
    try {
      auth.languageCode = locale;
      await sendEmailVerification(currentUser);
      setStatusMessage(t('resentSuccess'));
    } catch (err) {
      const code = getFirebaseCode(err);
      setErrorMessage(
        code === 'auth/too-many-requests' ? t('tooManyRequests') : t('actionFailed'),
      );
    } finally {
      setPendingAction(null);
    }
  };

  const handleRefresh = async (): Promise<void> => {
    setStatusMessage(null);
    setErrorMessage(null);

    if (!isConfigured) {
      setErrorMessage(t('actionFailed'));
      return;
    }

    const auth = getFirebaseAuth();
    const currentUser = auth.currentUser;
    if (!currentUser) {
      setErrorMessage(t('sessionExpired'));
      return;
    }

    setPendingAction('refresh');
    try {
      await currentUser.reload();
      const reloadedUser = auth.currentUser;
      if (!reloadedUser?.emailVerified) {
        setErrorMessage(t('stillUnverified'));
        return;
      }

      const freshToken = await reloadedUser.getIdToken(true);
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: freshToken }),
      });

      if (!response.ok) {
        setErrorMessage(t('actionFailed'));
        return;
      }

      const payload = (await response.json()) as SessionApiResult;
      if (payload.role === 'admin' || payload.role === 'operator') {
        router.replace('/terrain', { locale });
      } else {
        router.replace('/dashboard', { locale });
      }
      router.refresh();
    } catch {
      setErrorMessage(t('actionFailed'));
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <section
      aria-labelledby="verify-email-title"
      className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <p className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-950">
        {t('badge')}
      </p>
      <h1
        id="verify-email-title"
        ref={headingRef}
        tabIndex={-1}
        className="mt-4 text-2xl font-bold tracking-tight text-ocean-navy focus:outline-none"
      >
        {t('title')}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-anthracite">{t('description')}</p>
      {displayedEmail ? (
        <p className="mt-3 rounded-lg border border-slate-200 bg-pearl-grey px-3.5 py-2.5 text-sm font-medium text-ocean-navy">
          {t('signedInAs', { email: displayedEmail })}
        </p>
      ) : null}
      <p className="mt-3 text-sm leading-relaxed text-slate-700">{t('instructions')}</p>

      {statusMessage ? (
        <div
          role="status"
          className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
        >
          {statusMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5">
        <button
          type="button"
          disabled={actionsDisabled}
          onClick={handleRefresh}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pendingAction === 'refresh' ? t('refreshingButton') : t('refreshButton')}
        </button>

        <button
          type="button"
          disabled={actionsDisabled}
          onClick={handleResend}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-riviera-blue-accessible px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pendingAction === 'resend' ? t('resendingButton') : t('resendButton')}
        </button>

        <SignOutButton />
      </div>
    </section>
  );
}
