import { getTranslations } from 'next-intl/server';
import { EmailVerificationPanel } from '@/components/auth/EmailVerificationPanel';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import type { OperatorGuardResult } from '@/lib/auth/server-guards';

interface OperatorAccessGuardViewProps {
  readonly locale: AppLocale;
  readonly guard: Exclude<OperatorGuardResult, { readonly status: 'authorized' }>;
}

export async function OperatorAccessGuardView({
  locale,
  guard,
}: OperatorAccessGuardViewProps) {
  if (guard.status === 'unverified') {
    return <EmailVerificationPanel initialEmail={guard.session.email} />;
  }

  const t = await getTranslations({ locale, namespace: 'terrain.forbidden' });

  return (
    <section
      aria-labelledby="terrain-forbidden-title"
      className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-red-700">
        {t('code')}
      </p>
      <h1
        id="terrain-forbidden-title"
        className="mt-2 text-2xl font-bold tracking-tight text-ocean-navy"
      >
        {t('title')}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-anthracite">{t('description')}</p>
      <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5">
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-ocean-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          {t('goDashboard')}
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          {t('backHome')}
        </Link>
        <SignOutButton className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60" />
      </div>
    </section>
  );
}
