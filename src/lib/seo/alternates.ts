import type { Metadata } from 'next';
import type { PortSlug } from '@/data/ports/types';
import { routing, type AppLocale, type AppPathname } from '@/i18n/routing';
import { SITE_NAME, SITE_URL } from '@/lib/site';

/**
 * Politique internationale hreflang :
 * `x-default` pointe systématiquement vers la version `/fr/...` par cohérence
 * avec `defaultLocale: 'fr'` défini dans `src/i18n/routing.ts`.
 * Cette règle est appliquée de façon identique sur chaque page et dans `sitemap.ts`.
 */
const X_DEFAULT_LOCALE: AppLocale = routing.defaultLocale;

const OPEN_GRAPH_LOCALE: Readonly<Record<AppLocale, string>> = {
  fr: 'fr_FR',
  en: 'en_US',
};

export function resolveLocalizedPath(
  locale: AppLocale,
  pathname: AppPathname,
  slug?: PortSlug,
): string {
  if (pathname === '/ports/[slug]') {
    if (!slug) {
      throw new Error('Port slug is required when resolving /ports/[slug].');
    }
    const portTemplate = routing.pathnames['/ports/[slug]'][locale];
    return `/${locale}${portTemplate.replace('[slug]', encodeURIComponent(slug))}`;
  }

  const entry = routing.pathnames[pathname];
  const segment = typeof entry === 'string' ? entry : entry[locale];
  return segment === '/' ? `/${locale}` : `/${locale}${segment}`;
}

export function getLocalizedUrl(
  locale: AppLocale,
  pathname: AppPathname,
  slug?: PortSlug,
): string {
  return `${SITE_URL}${resolveLocalizedPath(locale, pathname, slug)}`;
}

export function buildLanguageAlternates(
  pathname: AppPathname,
  slug?: PortSlug,
): {
  readonly fr: string;
  readonly en: string;
  readonly 'x-default': string;
} {
  const frUrl = getLocalizedUrl('fr', pathname, slug);
  const enUrl = getLocalizedUrl('en', pathname, slug);

  return {
    fr: frUrl,
    en: enUrl,
    'x-default': X_DEFAULT_LOCALE === 'fr' ? frUrl : enUrl,
  };
}

export function buildSeoAlternates(
  locale: AppLocale,
  pathname: AppPathname,
  slug?: PortSlug,
): Pick<Metadata, 'alternates' | 'openGraph'> {
  const canonical = getLocalizedUrl(locale, pathname, slug);
  const languages = buildLanguageAlternates(pathname, slug);
  const otherLocale: AppLocale = locale === 'fr' ? 'en' : 'fr';

  return {
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      url: canonical,
      locale: OPEN_GRAPH_LOCALE[locale],
      alternateLocale: [OPEN_GRAPH_LOCALE[otherLocale]],
    },
  };
}
