import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { QuoteForm } from '@/components/public/QuoteForm';
import { routing } from '@/i18n/routing';
import { buildSeoAlternates } from '@/lib/seo/alternates';

interface DevisPageProps {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: DevisPageProps): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'quotePage.metadata' });

  return {
    title: t('title'),
    description: t('description'),
    ...buildSeoAlternates(locale, '/devis'),
  };
}

function QuoteFormFallback({ label }: { readonly label: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600 shadow-sm">
      {label}
    </div>
  );
}

export default async function DevisPage({ params }: DevisPageProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'quotePage' });

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
          {t('eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ocean-navy sm:text-4xl">
          {t('title')}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600">
          {t('description')}
        </p>
      </div>

      <Suspense fallback={<QuoteFormFallback label={t('loadingFallback')} />}>
        <QuoteForm />
      </Suspense>
    </div>
  );
}
