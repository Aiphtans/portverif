import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EmailVerificationPanel } from '@/components/auth/EmailVerificationPanel';
import { OwnerReportDetailClient } from '@/components/client/OwnerReportDetailClient';
import { routing } from '@/i18n/routing';
import { requireOwnerSession } from '@/lib/auth/server-guards';

export const dynamic = 'force-dynamic';

const SAFE_DOC_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

interface OwnerReportPageProps {
  readonly params: Promise<{ locale: string; inspectionId: string }>;
}

export async function generateMetadata({
  params,
}: OwnerReportPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({
    locale,
    namespace: 'dashboard.reportMetadata',
  });

  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default async function OwnerReportPage({
  params,
}: OwnerReportPageProps) {
  const { locale, inspectionId } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const guard = await requireOwnerSession(locale);

  if (guard.status === 'unverified') {
    return <EmailVerificationPanel initialEmail={guard.session.email} />;
  }

  if (!SAFE_DOC_ID_REGEX.test(inspectionId)) {
    notFound();
  }

  return (
    <OwnerReportDetailClient
      inspectionId={inspectionId}
      ownerUid={guard.session.uid}
    />
  );
}
