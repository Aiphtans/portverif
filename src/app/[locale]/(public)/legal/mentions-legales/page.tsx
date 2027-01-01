import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { buildSeoAlternates } from '@/lib/seo/alternates';

interface LegalPageProps {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: LegalPageProps): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'legal.mentionsLegales.metadata' });

  return {
    title: t('title'),
    description: t('description'),
    ...buildSeoAlternates(locale, '/legal/mentions-legales'),
  };
}

export default async function MentionsLegalesPage({ params }: LegalPageProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'legal.mentionsLegales' });
  const tBrand = await getTranslations({ locale, namespace: 'brand' });
  const placeholder = tBrand('placeholderToComplete');

  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6">
      <header className="border-b border-slate-200 pb-6">
        <h1 className="text-3xl font-bold text-ocean-navy">{t('title')}</h1>
        <p className="mt-2 text-sm text-slate-600">{t('subtitle')}</p>
      </header>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">{t('section1.title')}</h2>
        <p>{t('section1.companyName', { placeholder })}</p>
        <p>{t('section1.legalForm', { placeholder })}</p>
        <p>{t('section1.registration', { placeholder })}</p>
        <p>{t('section1.address', { placeholder })}</p>
        <p>{t('section1.director', { placeholder })}</p>
        <p>{t('section1.contact', { placeholder })}</p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">{t('section2.title')}</h2>
        <p>{t('section2.body', { placeholder })}</p>
      </section>

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed">
        <h2 className="text-lg font-bold text-ocean-navy">{t('section3.title')}</h2>
        <p>{t('section3.body')}</p>
      </section>
    </article>
  );
}
