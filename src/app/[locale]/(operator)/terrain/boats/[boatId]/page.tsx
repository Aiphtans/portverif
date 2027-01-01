import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BoatDetailClient } from '@/components/operator/BoatDetailClient';
import { OperatorAccessGuardView } from '@/components/operator/OperatorAccessGuardView';
import { routing } from '@/i18n/routing';
import { requireOperatorSession } from '@/lib/auth/server-guards';

export const dynamic = 'force-dynamic';

interface TerrainBoatPageProps {
  readonly params: Promise<{ locale: string; boatId: string }>;
}

export async function generateMetadata({
  params,
}: TerrainBoatPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'terrain.boatMetadata' });

  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default async function TerrainBoatPage({ params }: TerrainBoatPageProps) {
  const { locale, boatId } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const guard = await requireOperatorSession(locale);

  if (guard.status !== 'authorized') {
    return <OperatorAccessGuardView locale={locale} guard={guard} />;
  }

  const operatorRole = guard.session.role === 'admin' ? 'admin' : 'operator';

  return (
    <BoatDetailClient
      boatId={boatId}
      operatorUid={guard.session.uid}
      operatorRole={operatorRole}
    />
  );
}
