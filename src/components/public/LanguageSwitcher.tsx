'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';

const LOCALE_LABELS: Readonly<Record<AppLocale, string>> = {
  fr: 'FR',
  en: 'EN',
};

function readParamString(
  params: ReturnType<typeof useParams>,
  key: string,
): string | undefined {
  const raw = params[key];
  if (typeof raw === 'string') {
    return raw;
  }
  if (Array.isArray(raw)) {
    return raw[0];
  }
  return undefined;
}

export function LanguageSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const t = useTranslations('nav.languageSwitcher');

  const handleLocaleChange = (nextLocale: AppLocale): void => {
    if (nextLocale === locale) {
      return;
    }

    const queryString = searchParams.toString();
    const query = queryString.length > 0 ? queryString : undefined;

    if (pathname === '/ports/[slug]') {
      const slug = readParamString(params, 'slug');
      if (slug) {
        router.replace(
          query
            ? { pathname: '/ports/[slug]', params: { slug }, query }
            : { pathname: '/ports/[slug]', params: { slug } },
          { locale: nextLocale },
        );
        return;
      }

      router.replace(query ? { pathname: '/', query } : '/', {
        locale: nextLocale,
      });
      return;
    }

    if (pathname === '/terrain/boats/[boatId]') {
      const boatId = readParamString(params, 'boatId');
      if (boatId) {
        router.replace(
          query
            ? { pathname: '/terrain/boats/[boatId]', params: { boatId }, query }
            : { pathname: '/terrain/boats/[boatId]', params: { boatId } },
          { locale: nextLocale },
        );
        return;
      }

      router.replace('/terrain', { locale: nextLocale });
      return;
    }

    if (pathname === '/dashboard/reports/[inspectionId]') {
      const inspectionId = readParamString(params, 'inspectionId');
      if (inspectionId) {
        router.replace(
          query
            ? {
                pathname: '/dashboard/reports/[inspectionId]',
                params: { inspectionId },
                query,
              }
            : {
                pathname: '/dashboard/reports/[inspectionId]',
                params: { inspectionId },
              },
          { locale: nextLocale },
        );
        return;
      }

      router.replace('/dashboard', { locale: nextLocale });
      return;
    }

    if (pathname === '/terrain/inspections/[inspectionId]') {
      const inspectionId = readParamString(params, 'inspectionId');
      if (inspectionId) {
        router.replace(
          query
            ? {
                pathname: '/terrain/inspections/[inspectionId]',
                params: { inspectionId },
                query,
              }
            : {
                pathname: '/terrain/inspections/[inspectionId]',
                params: { inspectionId },
              },
          { locale: nextLocale },
        );
        return;
      }

      router.replace('/terrain', { locale: nextLocale });
      return;
    }

    router.replace(query ? { pathname, query } : pathname, {
      locale: nextLocale,
    });
  };

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-pearl-grey p-0.5"
    >
      {routing.locales.map((targetLocale) => {
        const isActive = locale === targetLocale;
        const targetLabel = t(`switchTo.${targetLocale}`);

        return (
          <button
            key={targetLocale}
            type="button"
            lang={targetLocale}
            aria-label={targetLabel}
            aria-pressed={isActive}
            title={targetLabel}
            onClick={() => handleLocaleChange(targetLocale)}
            className={`min-h-11 min-w-11 rounded-md px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
              isActive
                ? 'bg-ocean-navy text-white'
                : 'text-anthracite hover:text-ocean-navy'
            }`}
          >
            {LOCALE_LABELS[targetLocale]}
          </button>
        );
      })}
    </div>
  );
}
