import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/public/JsonLd';
import {
  CANONICAL_PORT_SLUGS,
  getNeighboringPorts,
  getPortBySlug,
  type PortSlug,
} from '@/data/ports';
import { Link } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { buildSeoAlternates, getLocalizedUrl } from '@/lib/seo/alternates';
import { SITE_NAME } from '@/lib/site';

export const dynamicParams = false;

interface PortPageProps {
  readonly params: Promise<{ locale: string; slug: string }>;
}

export function generateStaticParams(): Array<{ locale: AppLocale; slug: PortSlug }> {
  return routing.locales.flatMap((locale) =>
    CANONICAL_PORT_SLUGS.map((slug) => ({ locale, slug })),
  );
}

export async function generateMetadata({ params }: PortPageProps): Promise<Metadata> {
  const { locale, slug } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const port = getPortBySlug(locale, slug);

  if (!port) {
    const t = await getTranslations({ locale, namespace: 'portPage' });
    return {
      title: t('notFoundTitle'),
    };
  }

  return {
    title: port.seo.title,
    description: port.seo.description,
    ...buildSeoAlternates(locale, '/ports/[slug]', port.slug),
  };
}

export default async function PortDetailPage({ params }: PortPageProps) {
  const { locale, slug } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const port = getPortBySlug(locale, slug);

  if (!port) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: 'portPage' });
  const neighbors = getNeighboringPorts(locale, port);
  const portUrl = getLocalizedUrl(locale, '/ports/[slug]', port.slug);

  const serviceJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: t('serviceJsonLdName', { portName: port.name }),
    description: port.seo.description,
    inLanguage: locale,
    url: portUrl,
    provider: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: getLocalizedUrl(locale, '/'),
    },
    areaServed: {
      '@type': 'Place',
      name: `${port.name}, ${port.city}`,
      address: {
        '@type': 'PostalAddress',
        addressLocality: port.city,
        postalCode: port.postalCode,
        addressCountry: 'FR',
      },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: port.coordinates.lat,
        longitude: port.coordinates.lng,
      },
    },
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: locale,
    mainEntity: port.faq.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  return (
    <>
      <JsonLd data={serviceJsonLd} />
      <JsonLd data={faqJsonLd} />

      <section className="bg-ocean-navy text-white">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
          <nav aria-label={t('breadcrumbs.ariaLabel')} className="text-xs text-slate-300">
            <Link
              href="/"
              className="hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
            >
              {t('breadcrumbs.home')}
            </Link>{' '}
            /{' '}
            <Link
              href={{ pathname: '/', hash: 'ports' }}
              className="hover:text-turquoise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
            >
              {t('breadcrumbs.ports')}
            </Link>{' '}
            / <span className="text-white">{port.name}</span>
          </nav>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-turquoise">
            {port.postalCode} {port.city} · {port.department}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{port.heroTitle}</h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200">
            {port.heroSummary}
          </p>

          <div className="mt-7 flex flex-wrap gap-4">
            <Link
              href={{ pathname: '/devis', query: { port: port.slug } }}
              className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-riviera-blue-accessible px-6 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-turquoise hover:text-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
            >
              {t('hero.ctaQuote', { portName: port.name })}
            </Link>
            <Link
              href="/tarifs"
              className="inline-flex items-center justify-center rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
            >
              {t('hero.ctaPricing')}
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6">
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-ocean-navy">{t('weatherSection.title')}</h2>
            <p className="mt-3 text-sm leading-relaxed text-anthracite">{port.weatherExposure}</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              {port.nauticalSpecifics.map((detail) => (
                <li key={detail} className="flex items-start gap-2">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-turquoise"
                    aria-hidden="true"
                  />
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-slate-500">
              {t('weatherSection.coordinatesLabel', {
                lat: port.coordinates.lat.toFixed(4),
                lng: port.coordinates.lng.toFixed(4),
              })}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-ocean-navy">{t('checkpointsSection.title')}</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-anthracite">
              {port.priorityCheckpoints.map((checkpoint) => (
                <li key={checkpoint} className="flex items-start gap-2.5">
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-riviera-blue"
                    aria-hidden="true"
                  />
                  <span>{checkpoint}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 rounded-xl border border-slate-200 bg-pearl-grey p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ocean-navy">
                {t('checkpointsSection.postBmsLabel')}
              </p>
              <p className="mt-1 text-sm text-anthracite">{port.postBmsDelay}</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-xl font-bold text-ocean-navy">
            {t('faqSection.title', { portName: port.name })}
          </h2>
          <dl className="mt-6 space-y-5">
            {port.faq.map((item) => (
              <div
                key={item.question}
                className="border-b border-slate-100 pb-5 last:border-b-0 last:pb-0"
              >
                <dt className="text-base font-semibold text-ocean-navy">{item.question}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-slate-700">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-ocean-navy">{t('neighborsSection.title')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('neighborsSection.subtitle')}</p>
          <div
            className={`mt-4 grid gap-4 ${
              neighbors.length >= 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
            }`}
          >
            {neighbors.map((neighbor) => (
              <Link
                key={neighbor.slug}
                href={{ pathname: '/ports/[slug]', params: { slug: neighbor.slug } }}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-pearl-grey p-4 transition-colors hover:border-riviera-blue-accessible"
              >
                <div>
                  <p className="text-sm font-semibold text-ocean-navy">{neighbor.name}</p>
                  <p className="text-xs text-slate-600">
                    {neighbor.postalCode} {neighbor.city}
                  </p>
                </div>
                <span className="text-sm font-semibold text-riviera-blue-accessible">
                  {t('neighborsSection.discoverLink')}
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
