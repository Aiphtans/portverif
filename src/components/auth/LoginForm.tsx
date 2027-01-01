'use client';

import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { EmailVerificationPanel } from '@/components/auth/EmailVerificationPanel';
import { Link, useRouter } from '@/i18n/navigation';
import { getFirebaseAuth, isFirebaseClientConfigured } from '@/lib/firebase/client';

interface SessionApiSuccess {
  readonly ok: true;
  readonly role: string | null;
  readonly emailVerified: boolean;
}

const INPUT_CLASS =
  'mt-1.5 min-h-11 w-full rounded-lg border border-slate-500 bg-white px-3.5 py-2.5 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible';

function getFirebaseCode(err: unknown): string | null {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { readonly code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

function isSimpleValidEmail(value: string): boolean {
  const trimmed = value.trim();
  const atIndex = trimmed.indexOf('@');
  const dotIndex = trimmed.lastIndexOf('.');
  return (
    !/\s/.test(trimmed) &&
    atIndex > 0 &&
    trimmed.indexOf('@', atIndex + 1) === -1 &&
    dotIndex > atIndex + 1 &&
    dotIndex < trimmed.length - 1
  );
}

export function LoginForm() {
  const t = useTranslations('auth.login');
  const locale = useLocale();
  const router = useRouter();
  const configured = isFirebaseClientConfigured();

  const [mode, setMode] = useState<'login' | 'reset' | 'unverified'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const hasSwitchedModeRef = useRef(false);

  useEffect(() => {
    if (!hasSwitchedModeRef.current) {
      return;
    }
    headingRef.current?.focus();
  }, [mode]);

  if (mode === 'unverified') {
    return <EmailVerificationPanel initialEmail={pendingEmail} autoFocusHeading />;
  }

  const switchMode = (nextMode: 'login' | 'reset'): void => {
    hasSwitchedModeRef.current = true;
    setEmailError(null);
    setPasswordError(null);
    setGlobalError(null);
    setResetSuccess(null);
    setMode(nextMode);
  };

  const handleLoginSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setEmailError(null);
    setPasswordError(null);
    setGlobalError(null);

    const normalizedEmail = email.trim();
    if (!isSimpleValidEmail(normalizedEmail)) {
      setEmailError(t('errors.invalidEmail'));
      return;
    }
    if (password.length === 0) {
      setPasswordError(t('errors.passwordRequired'));
      return;
    }
    if (!configured) {
      setGlobalError(t('unconfigured'));
      return;
    }

    setSubmitting(true);
    const auth = getFirebaseAuth();
    try {
      const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      const idToken = await credential.user.getIdToken(true);

      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });

      if (!response.ok) {
        try {
          await signOut(auth);
        } catch {
          // Aucun impact si le client est déjà hors session
        }
        setGlobalError(t('errors.sessionFailed'));
        return;
      }

      const payload = (await response.json()) as SessionApiSuccess;
      if (!payload.emailVerified) {
        setPendingEmail(credential.user.email ?? normalizedEmail);
        hasSwitchedModeRef.current = true;
        setMode('unverified');
        router.refresh();
        return;
      }

      if (payload.role === 'admin' || payload.role === 'operator') {
        router.replace('/terrain', { locale });
      } else {
        router.replace('/dashboard', { locale });
      }
      router.refresh();
    } catch (err) {
      const code = getFirebaseCode(err);
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-login-credentials'
      ) {
        setGlobalError(t('errors.invalidCredentials'));
      } else if (code === 'auth/too-many-requests') {
        setGlobalError(t('errors.tooManyRequests'));
      } else if (code === 'auth/invalid-email') {
        setEmailError(t('errors.invalidEmail'));
      } else {
        setGlobalError(t('errors.genericError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setEmailError(null);
    setPasswordError(null);
    setGlobalError(null);
    setResetSuccess(null);

    const normalizedEmail = email.trim();
    if (!isSimpleValidEmail(normalizedEmail)) {
      setEmailError(t('errors.invalidEmail'));
      return;
    }
    if (!configured) {
      setGlobalError(t('unconfigured'));
      return;
    }

    setSubmitting(true);
    try {
      const auth = getFirebaseAuth();
      auth.languageCode = locale;
      await sendPasswordResetEmail(auth, normalizedEmail);
      setResetSuccess(t('reset.sentNotice'));
    } catch (err) {
      const code = getFirebaseCode(err);
      if (code === 'auth/user-not-found') {
        setResetSuccess(t('reset.sentNotice'));
      } else if (code === 'auth/invalid-email') {
        setEmailError(t('errors.invalidEmail'));
      } else if (code === 'auth/too-many-requests') {
        setGlobalError(t('errors.tooManyRequests'));
      } else {
        setGlobalError(t('errors.genericError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'reset') {
    const resetEmailDescribedBy = emailError
      ? 'err-reset-email'
      : globalError
        ? 'err-reset-global'
        : undefined;

    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
          {t('eyebrow')}
        </p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="mt-2 text-2xl font-bold tracking-tight text-ocean-navy focus:outline-none"
        >
          {t('reset.title')}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('reset.subtitle')}</p>

        {!configured ? (
          <div
            role="status"
            className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
          >
            {t('unconfigured')}
          </div>
        ) : null}

        <form method="post" onSubmit={handleResetSubmit} noValidate className="mt-6 space-y-5">
          <p className="text-xs font-medium text-slate-600">
            <span className="text-red-700" aria-hidden="true">
              *{' '}
            </span>
            {t('requiredLegend')}
          </p>

          {globalError ? (
            <div
              id="err-reset-global"
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
            >
              {globalError}
            </div>
          ) : null}

          {resetSuccess ? (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
            >
              {resetSuccess}
            </div>
          ) : null}

          <div>
            <label htmlFor="reset-email" className="block text-sm font-semibold text-ocean-navy">
              {t('emailLabel')}{' '}
              <span className="text-red-700" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="reset-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(emailError || globalError)}
              aria-describedby={resetEmailDescribedBy}
              className={INPUT_CLASS}
              placeholder={t('emailPlaceholder')}
            />
            {emailError ? (
              <p id="err-reset-email" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                {emailError}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t('reset.submitting') : t('reset.submit')}
            </button>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {t('reset.backToLogin')}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const loginEmailDescribedBy = emailError
    ? 'err-login-email'
    : globalError
      ? 'err-login-global'
      : undefined;
  const loginPasswordDescribedBy = passwordError
    ? 'err-login-password'
    : globalError
      ? 'err-login-global'
      : undefined;

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
        {t('eyebrow')}
      </p>
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="mt-2 text-2xl font-bold tracking-tight text-ocean-navy focus:outline-none"
      >
        {t('title')}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('subtitle')}</p>

      {!configured ? (
        <div
          role="status"
          className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
        >
          {t('unconfigured')}
        </div>
      ) : null}

      <form method="post" onSubmit={handleLoginSubmit} noValidate className="mt-6 space-y-5">
        <p className="text-xs font-medium text-slate-600">
          <span className="text-red-700" aria-hidden="true">
            *{' '}
          </span>
          {t('requiredLegend')}
        </p>

        {globalError ? (
          <div
            id="err-login-global"
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
          >
            {globalError}
          </div>
        ) : null}

        <div>
          <label htmlFor="login-email" className="block text-sm font-semibold text-ocean-navy">
            {t('emailLabel')}{' '}
            <span className="text-red-700" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(emailError || globalError)}
            aria-describedby={loginEmailDescribedBy}
            className={INPUT_CLASS}
            placeholder={t('emailPlaceholder')}
          />
          {emailError ? (
            <p id="err-login-email" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
              {emailError}
            </p>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-sm font-semibold text-ocean-navy"
            >
              {t('passwordLabel')}{' '}
              <span className="text-red-700" aria-hidden="true">
                *
              </span>
            </label>
            <button
              type="button"
              onClick={() => switchMode('reset')}
              className="inline-flex min-h-11 items-center rounded px-1.5 text-xs font-semibold text-riviera-blue-accessible underline hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {t('forgotPasswordLink')}
            </button>
          </div>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(passwordError || globalError)}
              aria-describedby={loginPasswordDescribedBy}
              className="min-h-12 w-full rounded-lg border border-slate-500 bg-white py-2.5 pl-3.5 pr-24 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              placeholder={t('passwordPlaceholder')}
            />
            <button
              type="button"
              aria-label={showPassword ? t('hidePassword') : t('showPassword')}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-1 top-1/2 inline-flex min-h-11 min-w-12 -translate-y-1/2 items-center justify-center rounded-md px-2.5 text-xs font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {showPassword ? t('hidePasswordShort') : t('showPasswordShort')}
            </button>
          </div>
          {passwordError ? (
            <p id="err-login-password" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
              {passwordError}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? t('submitting') : t('submit')}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-600">
        <p>{t('noAccountNote')}</p>
        <Link
          href="/devis"
          className="mt-1 inline-flex min-h-11 items-center font-semibold text-riviera-blue-accessible underline hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          {t('requestQuoteLink')}
        </Link>
      </div>
    </div>
  );
}
