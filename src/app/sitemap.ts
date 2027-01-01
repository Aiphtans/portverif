import type { MetadataRoute } from 'next';
import { CANONICAL_PORT_SLUGS } from '@/data/ports';
import { SITE_URL } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    { path: '', priority: 1.0, changeFrequency: 'weekly' as const },
    { path: '/tarifs', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/devis', priority: 0.9, changeFrequency: 'monthly' as const },
    { path: '/legal/mentions-legales', priority: 0.3, changeFrequency: 'yearly' as const },
    { path: '/legal/cgv', priority: 0.3, changeFrequency: 'yearly' as const },
    { path: '/legal/confidentialite', priority: 0.3, changeFrequency: 'yearly' as const },
  ];

  const portRoutes = CANONICAL_PORT_SLUGS.map((slug) => ({
    url: `${SITE_URL}/ports/${slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  return [
    ...staticRoutes.map((route) => ({
      url: `${SITE_URL}${route.path}`,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...portRoutes,
  ];
}
