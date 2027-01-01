import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/',
          '/espace-client',
          '/*/espace-client',
          '/dashboard',
          '/*/dashboard',
          '/terrain',
          '/*/terrain',
          '/connexion',
          '/*/connexion',
          '/login',
          '/*/login',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
