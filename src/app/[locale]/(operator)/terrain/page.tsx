import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EmailVerificationPanel } from '@/components/auth/EmailVerificationPanel';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { requireOperatorSession } from '@/lib/auth/server-guards';

export const dynamic = 'force-dynamic';

interface TerrainPageProps {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: TerrainPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'terrain.metadata' });

  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default async function TerrainPage({ params }: TerrainPageProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const guard = await requireOperatorSession(locale);

  if (guard.status === 'unverified') {
    return <EmailVerificationPanel initialEmail={guard.session.email} />;
  }

  const t = await getTranslations({ locale, namespace: 'terrain' });
  const tRoles = await getTranslations({ locale, namespace: 'auth.roles' });

  if (guard.status === 'forbidden') {
    return (
      <section
        aria-labelledby="terrain-forbidden-title"
        className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-red-700">
          {t('forbidden.code')}
        </p>
        <h1
          id="terrain-forbidden-title"
          className="mt-2 text-2xl font-bold tracking-tight text-ocean-navy"
        >
          {t('forbidden.title')}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-anthracite">
          {t('forbidden.description')}
        </p>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-5">
          <Link
            href="/dashboard"
            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-ocean-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('forbidden.goDashboard')}
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('forbidden.backHome')}
          </Link>
          <SignOutButton />
        </div>
      </section>
    );
  }

  const roleKey = guard.session.role === 'admin' ? 'admin' : 'operator';

  return (
    <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
            {t('eyebrow')}
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
            {t('title')}
          </h1>
          <p className="mt-2 text-sm text-anthracite">
            {t('welcome', { email: guard.session.email ?? guard.session.uid })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center rounded-full border border-slate-300 bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
            {t('roleBadge', { role: tRoles(roleKey) })}
          </span>
          <SignOutButton />
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-pearl-grey p-5">
        <h2 className="text-base font-bold text-ocean-navy">{t('shellNoticeTitle')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">{t('shellNoticeBody')}</p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/dashboard"
          className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          {t('backDashboard')}
        </Link>
      </div>
    </div>
  );
}
