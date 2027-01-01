import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { InspectionEditorClient } from '@/components/operator/InspectionEditorClient';
import { OperatorAccessGuardView } from '@/components/operator/OperatorAccessGuardView';
import { routing } from '@/i18n/routing';
import { requireOperatorSession } from '@/lib/auth/server-guards';

export const dynamic = 'force-dynamic';

interface TerrainInspectionPageProps {
  readonly params: Promise<{ locale: string; inspectionId: string }>;
}

export async function generateMetadata({
  params,
}: TerrainInspectionPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({
    locale,
    namespace: 'terrain.inspectionMetadata',
  });

  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default async function TerrainInspectionPage({
  params,
}: TerrainInspectionPageProps) {
  const { locale, inspectionId } = await params;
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
    <InspectionEditorClient
      inspectionId={inspectionId}
      operatorUid={guard.session.uid}
      operatorRole={operatorRole}
    />
  );
}
