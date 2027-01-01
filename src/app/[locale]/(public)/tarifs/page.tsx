import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { buildSeoAlternates } from '@/lib/seo/alternates';

const PLAN_IDS = ['mensuel', 'bimensuel', 'ponctuel_bms'] as const;
const FEATURE_KEYS = ['f1', 'f2', 'f3'] as const;

interface TarifsPageProps {
  readonly params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: TarifsPageProps): Promise<Metadata> {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'pricing.metadata' });

  return {
    title: t('title'),
    description: t('description'),
    ...buildSeoAlternates(locale, '/tarifs'),
  };
}

export default async function TarifsPage({ params }: TarifsPageProps) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const tPricing = await getTranslations({ locale, namespace: 'pricing' });
  const tBrand = await getTranslations({ locale, namespace: 'brand' });

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div
        role="note"
        className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
      >
        {tPricing('banner', {
          indicativeBadge: tBrand('indicativePricingBanner'),
          placeholder: tBrand('placeholderToComplete'),
        })}
      </div>

      <div className="mt-8 max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-ocean-navy sm:text-4xl">
          {tPricing('hero.title')}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          {tPricing('hero.subtitle')}
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-3">
        {PLAN_IDS.map((planId) => {
          const highlighted = planId === 'bimensuel';
          const planTitle = tPricing(`plans.${planId}.title`);

          return (
            <article
              key={planId}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${
                highlighted
                  ? 'border-riviera-blue-accessible ring-1 ring-riviera-blue-accessible'
                  : 'border-slate-200'
              }`}
            >
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    highlighted
                      ? 'bg-riviera-blue-accessible text-white'
                      : 'bg-pearl-grey text-ocean-navy'
                  }`}
                >
                  {tPricing(`plans.${planId}.badge`)}
                </span>
                <h2 className="mt-4 text-xl font-bold text-ocean-navy">{planTitle}</h2>
                <p className="mt-1 text-sm font-medium text-riviera-blue-accessible">
                  {tPricing(`plans.${planId}.frequency`)}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {tPricing(`plans.${planId}.description`)}
                </p>

                <div className="mt-5 rounded-lg border border-slate-200 bg-pearl-grey px-3.5 py-2.5 text-xs font-semibold text-ocean-navy">
                  {tPricing('priceNotice')}
                </div>

                <ul className="mt-5 space-y-2.5 text-sm text-anthracite">
                  {FEATURE_KEYS.map((featureKey) => (
                    <li key={featureKey} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-turquoise"
                        aria-hidden="true"
                      />
                      <span>{tPricing(`plans.${planId}.features.${featureKey}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-5">
                <Link
                  href={{ pathname: '/devis', query: { formule: planId } }}
                  className={`inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-center text-sm font-semibold transition-colors ${
                    highlighted
                      ? 'bg-ocean-navy text-white hover:bg-riviera-blue-accessible'
                      : 'bg-pearl-grey text-ocean-navy hover:bg-ocean-navy hover:text-white'
                  }`}
                >
                  {tPricing('ctaTemplate', { planTitle })}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
