import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { OperatorAccessGuardView } from '@/components/operator/OperatorAccessGuardView';
import { TerrainDashboardClient } from '@/components/operator/TerrainDashboardClient';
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

  if (guard.status !== 'authorized') {
    return <OperatorAccessGuardView locale={locale} guard={guard} />;
  }

  const t = await getTranslations({ locale, namespace: 'terrain' });
  const tRoles = await getTranslations({ locale, namespace: 'auth.roles' });
  const roleKey = guard.session.role === 'admin' ? 'admin' : 'operator';

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
            {t('eyebrow')}
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
            {t('title')}
          </h1>
          <p className="mt-1 text-sm text-anthracite">
            {t('welcome', { email: guard.session.email ?? guard.session.uid })}
          </p>
        </div>

        <span className="inline-flex items-center rounded-full border border-slate-300 bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
          {t('roleBadge', { role: tRoles(roleKey) })}
        </span>
      </section>

      <TerrainDashboardClient operatorUid={guard.session.uid} operatorRole={roleKey} />
    </div>
  );
}
