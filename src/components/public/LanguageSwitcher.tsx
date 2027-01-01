'use client';

import { useParams, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';

const LOCALE_LABELS: Readonly<Record<AppLocale, string>> = {
  fr: 'FR',
  en: 'EN',
};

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
      const rawSlug = params.slug;
      const slug =
        typeof rawSlug === 'string'
          ? rawSlug
          : Array.isArray(rawSlug)
            ? rawSlug[0]
            : undefined;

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

    router.replace(query ? { pathname, query } : pathname, {
      locale: nextLocale,
    });
  };

  return (
    <div
      role="group"
      aria-label={t('label')}
      className="inline-flex items-center rounded-lg border border-slate-200 bg-pearl-grey p-0.5"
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
            className={`min-h-8 min-w-9 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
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
