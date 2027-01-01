import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EmailVerificationPanel } from '@/components/auth/EmailVerificationPanel';
import { LoginForm } from '@/components/auth/LoginForm';
import { redirect } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { getServerSession } from '@/lib/auth/server-guards';

export const dynamic = 'force-dynamic';

interface ConnexionPageProps {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: ConnexionPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'auth.login.metadata' });

  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  };
}

export default async function ConnexionPage({ params }: ConnexionPageProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const session = await getServerSession();
  if (session?.emailVerified) {
    if (session.role === 'admin' || session.role === 'operator') {
      return redirect({ href: '/terrain', locale: 'fr' });
    }
    return redirect({ href: '/dashboard', locale });
  }

  if (session && !session.emailVerified) {
    return <EmailVerificationPanel initialEmail={session.email} />;
  }

  return <LoginForm />;
}
