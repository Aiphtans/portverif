import 'server-only';

/**
 * Extrait l'adresse IP client de façon résistante au spoofing :
 * - Par défaut (Firebase App Hosting / Google Cloud Load Balancing), `cf-connecting-ip`
 *   et `x-real-ip` sont ignorés tant que `TRUST_CLOUDFLARE_HEADERS` / `TRUST_X_REAL_IP`
 *   ne sont pas explicitement activés côté serveur.
 * - Pour `x-forwarded-for`, l'entrée la plus à droite est ajoutée par le dernier
 *   proxy d'infrastructure de confiance.
 */
export function extractClientIp(request: Request): string {
  if (process.env.TRUST_CLOUDFLARE_HEADERS === 'true') {
    const cfIp = request.headers.get('cf-connecting-ip')?.trim();
    if (cfIp) {
      return cfIp;
    }
  }

  if (process.env.TRUST_X_REAL_IP === 'true') {
    const realIp = request.headers.get('x-real-ip')?.trim();
    if (realIp) {
      return realIp;
    }
  }

  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const parts = forwardedFor
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    const rightmostIp = parts[parts.length - 1];
    if (rightmostIp) {
      return rightmostIp;
    }
  }

  return 'unknown';
}
