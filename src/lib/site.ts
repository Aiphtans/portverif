export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://portverif.fr').replace(
  /\/+$/,
  '',
);

export const SITE_NAME = 'PortVerif';

export const PLACEHOLDER_TO_COMPLETE = '[À COMPLÉTER AVANT MISE EN LIGNE]';

/**
 * Sérialise un objet JSON-LD en échappant `<` afin de prévenir toute
 * fermeture prématurée de balise `<script>` côté navigateur.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
