import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/public/JsonLd';
import { getAllPorts } from '@/data/ports';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { buildSeoAlternates, getLocalizedUrl } from '@/lib/seo/alternates';
import { SITE_NAME } from '@/lib/site';

const SAMPLE_REPORT_KEYS = [
  'amarres',
  'pareBattages',
  'fondsDeCale',
  'vannes',
  'courant230V',
  'batteries',
  'aeration',
  'controlePont',
] as const;

const PROCESS_STEP_KEYS = ['step1', 'step2', 'step3'] as const;

interface HomePageProps {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'home.metadata' });

  return {
    title: t('title'),
    description: t('description'),
    ...buildSeoAlternates(locale, '/'),
  };
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const tHome = await getTranslations({ locale, namespace: 'home' });
  const ports = getAllPorts(locale);

  const localBusinessJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: SITE_NAME,
    url: getLocalizedUrl(locale, '/'),
    inLanguage: locale,
    knowsLanguage: ['fr', 'en'],
    description: tHome('jsonLd.description'),
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Saint-Laurent-du-Var',
      postalCode: '06700',
      addressCountry: 'FR',
    },
    areaServed: ports.map((port) => ({
      '@type': 'Place',
      name: `${port.name} (${port.city})`,
    })),
  };

  return (
    <>
      <JsonLd data={localBusinessJsonLd} />

      <section className="bg-ocean-navy text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-turquoise">
            {tHome('hero.portsBadge')}
          </p>
          <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight sm:text-5xl">
            {tHome('hero.title')}
          </h1>
          <p className="mt-4 text-lg font-medium text-champagne-gold">
            {tHome('hero.signature')}
          </p>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200">
            {tHome('hero.description')}
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/devis"
              className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-riviera-blue-accessible px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-turquoise hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
            >
              {tHome('hero.ctaQuote')}
            </Link>
            <Link
              href="/tarifs"
              className="inline-flex items-center justify-center rounded-lg border border-white/30 bg-white/10 px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
            >
              {tHome('hero.ctaPricing')}
            </Link>
          </div>
        </div>
      </section>

      <section id="ports" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
            {tHome('portsSection.title')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {tHome('portsSection.subtitle')}
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ports.map((port) => (
            <article
              key={port.slug}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-riviera-blue-accessible">
                  {port.postalCode} {port.city}
                </p>
                <h3 className="mt-1.5 text-lg font-bold text-ocean-navy">{port.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{port.heroSummary}</p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
                <Link
                  href={{ pathname: '/ports/[slug]', params: { slug: port.slug } }}
                  className="text-sm font-semibold text-ocean-navy hover:text-riviera-blue-accessible"
                >
                  {tHome('portsSection.portLink')}
                </Link>
                <Link
                  href={{ pathname: '/devis', query: { port: port.slug } }}
                  className="ml-auto rounded-lg bg-pearl-grey px-3 py-1.5 text-xs font-semibold text-ocean-navy transition-colors hover:bg-ocean-navy hover:text-white"
                >
                  {tHome('portsSection.portQuoteCta')}
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
                {tHome('sampleReport.eyebrow')}
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
                {tHome('sampleReport.title')}
              </h2>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-slate-200 bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
              {tHome('sampleReport.badgeCount')}
            </span>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-pearl-grey p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <p className="text-sm font-semibold text-ocean-navy">
                  {tHome('sampleReport.cardTitle')}
                </p>
                <p className="text-xs text-slate-600">{tHome('sampleReport.cardSubtitle')}</p>
              </div>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                {tHome('sampleReport.overallStatus')}
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SAMPLE_REPORT_KEYS.map((itemKey) => {
                const statusClass =
                  itemKey === 'batteries'
                    ? 'bg-amber-50 text-amber-900 border-amber-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200';

                return (
                  <div
                    key={itemKey}
                    className="rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-ocean-navy">
                        {tHome(`sampleReport.items.${itemKey}.label`)}
                      </h3>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusClass}`}
                      >
                        {tHome(`sampleReport.items.${itemKey}.status`)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {tHome(`sampleReport.items.${itemKey}.note`)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
          {tHome('process.title')}
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {PROCESS_STEP_KEYS.map((stepKey) => (
            <div
              key={stepKey}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-ocean-navy text-sm font-semibold text-turquoise">
                {tHome(`process.steps.${stepKey}.number`)}
              </span>
              <h3 className="mt-4 text-lg font-bold text-ocean-navy">
                {tHome(`process.steps.${stepKey}.title`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {tHome(`process.steps.${stepKey}.description`)}
              </p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
