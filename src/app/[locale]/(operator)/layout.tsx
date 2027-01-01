import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { OperatorShellLayout } from '@/components/operator/OperatorShellLayout';
import { routing } from '@/i18n/routing';

interface OperatorLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ locale: string }>;
}

export default async function OperatorLayout({
  children,
  params,
}: OperatorLayoutProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  return <OperatorShellLayout locale={locale}>{children}</OperatorShellLayout>;
}
