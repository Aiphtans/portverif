import type { AppLocale } from '@/i18n/routing';
import { marinaBaieDesAngesEn } from './en/marina-baie-des-anges';
import { portGalliceJuanLesPinsEn } from './en/port-gallice-juan-les-pins';
import { portLympiaNiceEn } from './en/port-lympia-nice';
import { portSaintLaurentDuVarEn } from './en/port-saint-laurent-du-var';
import { portVaubanAntibesEn } from './en/port-vauban-antibes';
import { marinaBaieDesAnges } from './marina-baie-des-anges';
import { portGalliceJuanLesPins } from './port-gallice-juan-les-pins';
import { portLympiaNice } from './port-lympia-nice';
import { portSaintLaurentDuVar } from './port-saint-laurent-du-var';
import { portVaubanAntibes } from './port-vauban-antibes';
import { CANONICAL_PORT_SLUGS, type PortSeoData, type PortSlug } from './types';

export { CANONICAL_PORT_SLUGS };
export type {
  PortCoordinates,
  PortFaqItem,
  PortSeoData,
  PortSeoMetadata,
  PortSlug,
} from './types';

export const PORTS_BY_SLUG: Readonly<Record<PortSlug, PortSeoData>> = {
  'port-vauban-antibes': portVaubanAntibes,
  'port-gallice-juan-les-pins': portGalliceJuanLesPins,
  'marina-baie-des-anges': marinaBaieDesAnges,
  'port-saint-laurent-du-var': portSaintLaurentDuVar,
  'port-lympia-nice': portLympiaNice,
};

export const PORTS_BY_SLUG_EN: Readonly<Record<PortSlug, PortSeoData>> = {
  'port-vauban-antibes': portVaubanAntibesEn,
  'port-gallice-juan-les-pins': portGalliceJuanLesPinsEn,
  'marina-baie-des-anges': marinaBaieDesAngesEn,
  'port-saint-laurent-du-var': portSaintLaurentDuVarEn,
  'port-lympia-nice': portLympiaNiceEn,
};

export const PORTS_BY_LOCALE: Readonly<
  Record<AppLocale, Readonly<Record<PortSlug, PortSeoData>>>
> = {
  fr: PORTS_BY_SLUG,
  en: PORTS_BY_SLUG_EN,
};

export const ALL_PORTS: readonly PortSeoData[] = CANONICAL_PORT_SLUGS.map(
  (slug) => PORTS_BY_SLUG[slug],
);

export function isValidPortSlug(value: string): value is PortSlug {
  return (CANONICAL_PORT_SLUGS as readonly string[]).includes(value);
}

export function getAllPorts(locale: AppLocale): readonly PortSeoData[] {
  const map = PORTS_BY_LOCALE[locale];
  return CANONICAL_PORT_SLUGS.map((slug) => map[slug]);
}

export function getPortBySlug(locale: AppLocale, slug: string): PortSeoData | null {
  if (!isValidPortSlug(slug)) {
    return null;
  }
  return PORTS_BY_LOCALE[locale][slug];
}

export function getNeighboringPorts(
  locale: AppLocale,
  port: PortSeoData,
): readonly PortSeoData[] {
  const map = PORTS_BY_LOCALE[locale];
  return port.neighboringSlugs.map((slug) => map[slug]);
}
