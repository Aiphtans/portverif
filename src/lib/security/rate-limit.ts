export interface RateLimitOptions {
  readonly limit?: number;
  readonly windowMs?: number;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

const DEFAULT_LIMIT = 5;
const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
const MAX_TRACKED_KEYS = 5000;

/**
 * Limitation de débit défensive en mémoire par processus (fenêtre glissante).
 * Limite connue : en déploiement multi-instances (Cloud Run / Firebase App Hosting
 * auto-scalé), ce compteur n'est pas partagé entre instances ; un store distribué
 * (Upstash Redis ou Google Cloud Armor) sera requis lors de la montée en charge.
 */
const requestTimestampsByKey = new Map<string, number[]>();

function pruneExpiredKeys(now: number, windowMs: number): void {
  for (const [trackedKey, timestamps] of requestTimestampsByKey.entries()) {
    const active = timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      requestTimestampsByKey.delete(trackedKey);
    } else {
      requestTimestampsByKey.set(trackedKey, active);
    }
  }
}

export function checkRateLimit(
  key: string,
  options: RateLimitOptions = {},
): RateLimitResult {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const now = Date.now();

  if (requestTimestampsByKey.size >= MAX_TRACKED_KEYS) {
    pruneExpiredKeys(now, windowMs);
  }

  const existing = requestTimestampsByKey.get(key) ?? [];
  const activeTimestamps = existing.filter((ts) => now - ts < windowMs);

  if (activeTimestamps.length >= limit) {
    const oldest = activeTimestamps[0] ?? now;
    const retryAfterMs = Math.max(1000, windowMs - (now - oldest));
    requestTimestampsByKey.set(key, activeTimestamps);

    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  activeTimestamps.push(now);
  requestTimestampsByKey.set(key, activeTimestamps);

  return {
    allowed: true,
    remaining: Math.max(0, limit - activeTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitStore(): void {
  requestTimestampsByKey.clear();
}
