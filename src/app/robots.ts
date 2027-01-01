import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/fr/', '/en/'],
        disallow: ['/api/', '/*/dashboard', '/*/terrain', '/dashboard', '/terrain'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
