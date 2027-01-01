import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EmailVerificationPanel } from '@/components/auth/EmailVerificationPanel';
import { OwnerDashboardClient } from '@/components/client/OwnerDashboardClient';
import { routing } from '@/i18n/routing';
import { requireOwnerSession } from '@/lib/auth/server-guards';

export const dynamic = 'force-dynamic';

interface DashboardPageProps {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: DashboardPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'dashboard.metadata' });

  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const guard = await requireOwnerSession(locale);

  if (guard.status === 'unverified') {
    return <EmailVerificationPanel initialEmail={guard.session.email} />;
  }

  return (
    <OwnerDashboardClient
      ownerUid={guard.session.uid}
      ownerEmail={guard.session.email}
    />
  );
}
