export const CANONICAL_PORT_SLUGS = [
  'port-vauban-antibes',
  'port-gallice-juan-les-pins',
  'marina-baie-des-anges',
  'port-saint-laurent-du-var',
  'port-lympia-nice',
] as const;

export type PortSlug = (typeof CANONICAL_PORT_SLUGS)[number];

export interface PortCoordinates {
  readonly lat: number;
  readonly lng: number;
}

export interface PortFaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface PortSeoMetadata {
  readonly title: string;
  readonly description: string;
  readonly keywords: readonly string[];
}

export interface PortSeoData {
  readonly slug: PortSlug;
  readonly name: string;
  readonly city: string;
  readonly postalCode: string;
  readonly department: string;
  readonly coordinates: PortCoordinates;
  readonly seo: PortSeoMetadata;
  readonly heroTitle: string;
  readonly heroSummary: string;
  readonly weatherExposure: string;
  readonly nauticalSpecifics: readonly string[];
  readonly priorityCheckpoints: readonly string[];
  readonly postBmsDelay: string;
  readonly faq: readonly [PortFaqItem, PortFaqItem, PortFaqItem];
  readonly neighboringSlugs: readonly PortSlug[];
}
