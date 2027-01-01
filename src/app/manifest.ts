import type { MetadataRoute } from 'next';
import { SITE_NAME } from '@/lib/site';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} — Conciergerie nautique Côte d'Azur`,
    short_name: SITE_NAME,
    description:
      'Surveillance visuelle au port, rondes pré/post-BMS et comptes rendus photographiques horodatés entre Antibes et Nice.',
    start_url: '/fr',
    display: 'standalone',
    background_color: '#F5F7FA',
    theme_color: '#0B2D5B',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
