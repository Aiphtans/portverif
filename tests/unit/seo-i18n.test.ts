import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl/middleware', () => ({
  default: () => () => null,
}));

import enMessages from '../../messages/en.json';
import frMessages from '../../messages/fr.json';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { CANONICAL_PORT_SLUGS, getAllPorts, getPortBySlug } from '@/data/ports';
import { config as proxyConfig } from '@/proxy';
import { routing } from '@/i18n/routing';
import { buildSeoAlternates, resolveLocalizedPath } from '@/lib/seo/alternates';
import { SITE_URL } from '@/lib/site';

function collectLeafPaths(obj: unknown, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  if (typeof obj === 'string') {
    result.set(prefix, obj);
    return result;
  }
  if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
    for (const [key, value] of Object.entries(obj)) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      for (const [leafKey, leafVal] of collectLeafPaths(value, nextPrefix)) {
        result.set(leafKey, leafVal);
      }
    }
  }
  return result;
}

describe('Parité des dictionnaires i18n (messages/fr.json vs messages/en.json)', () => {
  it('contient exactement les mêmes clés récursives sans aucune chaîne vide', () => {
    const frLeaves = collectLeafPaths(frMessages);
    const enLeaves = collectLeafPaths(enMessages);

    const frKeys = [...frLeaves.keys()].sort();
    const enKeys = [...enLeaves.keys()].sort();

    expect(frKeys.length).toBeGreaterThan(50);
    expect(frKeys).toEqual(enKeys);

    for (const [key, val] of frLeaves.entries()) {
      expect(val.trim().length, `Clé FR vide: ${key}`).toBeGreaterThan(0);
    }
    for (const [key, val] of enLeaves.entries()) {
      expect(val.trim().length, `Clé EN vide: ${key}`).toBeGreaterThan(0);
    }
  });

  it('respecte les signatures officielles FR et EN de la charte', () => {
    expect(frMessages.brand.signature).toBe('La sérénité au port, toute l’année.');
    expect(enMessages.brand.signature).toBe('Peace of mind at the marina, all year round.');
  });
});

describe('SEO Alternates, hreflang et chemins localisés', () => {
  it('mappe exactement les 6 routes publiques statiques FR <-> EN avec réciprocité', () => {
    const pairs = [
      { pathname: '/', fr: '/fr', en: '/en' },
      { pathname: '/tarifs', fr: '/fr/tarifs', en: '/en/pricing' },
      { pathname: '/devis', fr: '/fr/devis', en: '/en/quote' },
      {
        pathname: '/legal/mentions-legales',
        fr: '/fr/legal/mentions-legales',
        en: '/en/legal/legal-notice',
      },
      { pathname: '/legal/cgv', fr: '/fr/legal/cgv', en: '/en/legal/terms' },
      {
        pathname: '/legal/confidentialite',
        fr: '/fr/legal/confidentialite',
        en: '/en/legal/privacy',
      },
    ] as const;

    for (const pair of pairs) {
      expect(resolveLocalizedPath('fr', pair.pathname)).toBe(pair.fr);
      expect(resolveLocalizedPath('en', pair.pathname)).toBe(pair.en);

      const metaFr = buildSeoAlternates('fr', pair.pathname);
      const metaEn = buildSeoAlternates('en', pair.pathname);

      expect(metaFr.alternates?.canonical).toBe(`${SITE_URL}${pair.fr}`);
      expect(metaEn.alternates?.canonical).toBe(`${SITE_URL}${pair.en}`);

      expect(metaFr.alternates?.languages).toEqual({
        fr: `${SITE_URL}${pair.fr}`,
        en: `${SITE_URL}${pair.en}`,
        'x-default': `${SITE_URL}${pair.fr}`,
      });
      expect(metaEn.alternates?.languages).toEqual(metaFr.alternates?.languages);

      expect(metaFr.openGraph?.locale).toBe('fr_FR');
      expect(metaFr.openGraph?.alternateLocale).toEqual(['en_US']);
      expect(metaEn.openGraph?.locale).toBe('en_US');
      expect(metaEn.openGraph?.alternateLocale).toEqual(['fr_FR']);
    }
  });

  it('génère les alternates réciproques et données valides pour les 5 ports FR et EN', () => {
    expect(getAllPorts('fr')).toHaveLength(5);
    expect(getAllPorts('en')).toHaveLength(5);

    for (const slug of CANONICAL_PORT_SLUGS) {
      const frPort = getPortBySlug('fr', slug);
      const enPort = getPortBySlug('en', slug);

      expect(frPort).not.toBeNull();
      expect(enPort).not.toBeNull();
      expect(enPort?.faq).toHaveLength(3);
      expect(enPort?.seo.title.length).toBeLessThanOrEqual(60);
      expect(enPort?.seo.description.length).toBeGreaterThanOrEqual(140);
      expect(enPort?.seo.description.length).toBeLessThanOrEqual(155);

      const metaFr = buildSeoAlternates('fr', '/ports/[slug]', slug);
      const metaEn = buildSeoAlternates('en', '/ports/[slug]', slug);

      expect(metaFr.alternates?.canonical).toBe(`${SITE_URL}/fr/ports/${slug}`);
      expect(metaEn.alternates?.canonical).toBe(`${SITE_URL}/en/marinas/${slug}`);
      expect(metaFr.alternates?.languages).toEqual({
        fr: `${SITE_URL}/fr/ports/${slug}`,
        en: `${SITE_URL}/en/marinas/${slug}`,
        'x-default': `${SITE_URL}/fr/ports/${slug}`,
      });
      expect(metaEn.alternates?.languages).toEqual(metaFr.alternates?.languages);
    }
  });
});

describe('Sitemap, Robots et Matcher src/proxy.ts', () => {
  it('inclut les 10 URLs de ports (/fr/ports/* et /en/marinas/*) et toutes les paires FR/EN dans sitemap()', () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    // 6 routes statiques * 2 locales + 5 ports * 2 locales = 22 URLs
    expect(entries).toHaveLength(22);

    for (const slug of CANONICAL_PORT_SLUGS) {
      expect(urls).toContain(`${SITE_URL}/fr/ports/${slug}`);
      expect(urls).toContain(`${SITE_URL}/en/marinas/${slug}`);
    }

    for (const entry of entries) {
      expect(entry.alternates?.languages).toBeDefined();
      expect(entry.alternates?.languages).toHaveProperty('fr');
      expect(entry.alternates?.languages).toHaveProperty('en');
      expect(entry.alternates?.languages).toHaveProperty('x-default');
    }
  });

  it('configure robots() pour autoriser les pages publiques et bloquer les zones privées, auth et API', () => {
    const config = robots();
    const rule = Array.isArray(config.rules) ? config.rules[0] : config.rules;

    expect(rule?.allow).toBe('/');
    expect(rule?.disallow).toEqual([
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
    ]);
    expect(config.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });

  it('n’inclut aucune route privée ou d’authentification dans sitemap()', () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toHaveLength(22);
    for (const privatePath of ['/connexion', '/login', '/espace-client', '/dashboard', '/terrain']) {
      expect(urls.some((url) => url.includes(privatePath))).toBe(false);
    }
  });

  it('désactive alternateLinks HTTP conflictuel et exclut strictement /api sans bloquer /api-guide', () => {
    expect(routing.alternateLinks).toBe(false);

    const pattern = proxyConfig.matcher[0];
    expect(pattern).toBeTypeOf('string');
    const regex = new RegExp(`^${pattern}$`);

    expect(regex.test('/api')).toBe(false);
    expect(regex.test('/api/quotes')).toBe(false);
    expect(regex.test('/api/notifications')).toBe(false);
    expect(regex.test('/_next/static/chunk.js')).toBe(false);
    expect(regex.test('/_vercel/insights/script.js')).toBe(false);
    expect(regex.test('/sitemap.xml')).toBe(false);
    expect(regex.test('/robots.txt')).toBe(false);
    expect(regex.test('/manifest.webmanifest')).toBe(false);
    expect(regex.test('/favicon.ico')).toBe(false);

    expect(regex.test('/api-guide')).toBe(true);
    expect(regex.test('/')).toBe(true);
    expect(regex.test('/fr')).toBe(true);
    expect(regex.test('/en/marinas/port-vauban-antibes')).toBe(true);
    expect(regex.test('/fr/devis')).toBe(true);
  });
});
