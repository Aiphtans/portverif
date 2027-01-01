import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['fr', 'en'],
  defaultLocale: 'fr',
  localePrefix: 'always',
  alternateLinks: false,
  pathnames: {
    '/': '/',
    '/ports/[slug]': {
      fr: '/ports/[slug]',
      en: '/marinas/[slug]',
    },
    '/tarifs': {
      fr: '/tarifs',
      en: '/pricing',
    },
    '/devis': {
      fr: '/devis',
      en: '/quote',
    },
    '/legal/mentions-legales': {
      fr: '/legal/mentions-legales',
      en: '/legal/legal-notice',
    },
    '/legal/cgv': {
      fr: '/legal/cgv',
      en: '/legal/terms',
    },
    '/legal/confidentialite': {
      fr: '/legal/confidentialite',
      en: '/legal/privacy',
    },
    '/connexion': {
      fr: '/connexion',
      en: '/login',
    },
    '/dashboard': {
      fr: '/espace-client',
      en: '/dashboard',
    },
    '/dashboard/reports/[inspectionId]': {
      fr: '/espace-client/rapports/[inspectionId]',
      en: '/dashboard/reports/[inspectionId]',
    },
    '/dashboard/profile': {
      fr: '/espace-client/profil',
      en: '/dashboard/profile',
    },
    '/terrain': {
      fr: '/terrain',
      en: '/terrain',
    },
    '/terrain/boats/[boatId]': {
      fr: '/terrain/boats/[boatId]',
      en: '/terrain/boats/[boatId]',
    },
    '/terrain/inspections/[inspectionId]': {
      fr: '/terrain/inspections/[inspectionId]',
      en: '/terrain/inspections/[inspectionId]',
    },
  },
});

export type AppLocale = (typeof routing.locales)[number];
export type AppPathname = keyof typeof routing.pathnames;

export function isAppLocale(value: string): value is AppLocale {
  return (routing.locales as readonly string[]).includes(value);
}
