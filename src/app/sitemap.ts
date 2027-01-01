import type { MetadataRoute } from 'next';
import { CANONICAL_PORT_SLUGS } from '@/data/ports';
import { routing, type AppPathname } from '@/i18n/routing';
import { buildLanguageAlternates, getLocalizedUrl } from '@/lib/seo/alternates';

const STATIC_PUBLIC_ROUTES: readonly {
  readonly pathname: Exclude<AppPathname, '/ports/[slug]'>;
  readonly priority: number;
  readonly changeFrequency: 'weekly' | 'monthly' | 'yearly';
}[] = [
  { pathname: '/', priority: 1.0, changeFrequency: 'weekly' },
  { pathname: '/tarifs', priority: 0.8, changeFrequency: 'weekly' },
  { pathname: '/devis', priority: 0.9, changeFrequency: 'monthly' },
  { pathname: '/legal/mentions-legales', priority: 0.3, changeFrequency: 'yearly' },
  { pathname: '/legal/cgv', priority: 0.3, changeFrequency: 'yearly' },
  { pathname: '/legal/confidentialite', priority: 0.3, changeFrequency: 'yearly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = STATIC_PUBLIC_ROUTES.flatMap((route) => {
    const languages = buildLanguageAlternates(route.pathname);

    return routing.locales.map((locale) => ({
      url: getLocalizedUrl(locale, route.pathname),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
      alternates: {
        languages,
      },
    }));
  });

  const portEntries: MetadataRoute.Sitemap = CANONICAL_PORT_SLUGS.flatMap((slug) => {
    const languages = buildLanguageAlternates('/ports/[slug]', slug);

    return routing.locales.map((locale) => ({
      url: getLocalizedUrl(locale, '/ports/[slug]', slug),
      changeFrequency: 'weekly' as const,
      priority: 0.85,
      alternates: {
        languages,
      },
    }));
  });

  return [...staticEntries, ...portEntries];
}
