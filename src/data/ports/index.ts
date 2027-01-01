import { marinaBaieDesAnges } from './marina-baie-des-anges';
import { portGalliceJuanLesPins } from './port-gallice-juan-les-pins';
import { portLympiaNice } from './port-lympia-nice';
import { portSaintLaurentDuVar } from './port-saint-laurent-du-var';
import { portVaubanAntibes } from './port-vauban-antibes';
import { CANONICAL_PORT_SLUGS, type PortSeoData, type PortSlug } from './types';

export { CANONICAL_PORT_SLUGS };
export type { PortCoordinates, PortFaqItem, PortSeoData, PortSeoMetadata, PortSlug } from './types';

export const PORTS_BY_SLUG: Readonly<Record<PortSlug, PortSeoData>> = {
  'port-vauban-antibes': portVaubanAntibes,
  'port-gallice-juan-les-pins': portGalliceJuanLesPins,
  'marina-baie-des-anges': marinaBaieDesAnges,
  'port-saint-laurent-du-var': portSaintLaurentDuVar,
  'port-lympia-nice': portLympiaNice,
};

export const ALL_PORTS: readonly PortSeoData[] = CANONICAL_PORT_SLUGS.map(
  (slug) => PORTS_BY_SLUG[slug],
);

export function isValidPortSlug(value: string): value is PortSlug {
  return (CANONICAL_PORT_SLUGS as readonly string[]).includes(value);
}

export function getPortBySlug(slug: string): PortSeoData | null {
  if (!isValidPortSlug(slug)) {
    return null;
  }
  return PORTS_BY_SLUG[slug];
}

export function getNeighboringPorts(port: PortSeoData): readonly PortSeoData[] {
  return port.neighboringSlugs.map((slug) => PORTS_BY_SLUG[slug]);
}
