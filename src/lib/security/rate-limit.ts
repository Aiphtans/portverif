export interface RateLimitOptions {
  readonly limit?: number;
  readonly windowMs?: number;
  readonly maxKeys?: number;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

const DEFAULT_LIMIT = 5;
const DEFAULT_WINDOW_MS = 10 * 60 * 1000;
export const DEFAULT_MAX_TRACKED_KEYS = 5000;

/**
 * Limitation de débit défensive en mémoire par processus (fenêtre glissante)
 * avec éviction LRU bornée à `maxKeys`.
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

function evictOldestIfNeeded(key: string, maxKeys: number): void {
  if (requestTimestampsByKey.has(key)) {
    return;
  }
  while (requestTimestampsByKey.size >= maxKeys) {
    const oldestKey = requestTimestampsByKey.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    requestTimestampsByKey.delete(oldestKey);
  }
}

export function checkRateLimit(
  key: string,
  options: RateLimitOptions = {},
): RateLimitResult {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const maxKeys = Math.max(1, options.maxKeys ?? DEFAULT_MAX_TRACKED_KEYS);
  const now = Date.now();

  if (requestTimestampsByKey.size >= maxKeys && !requestTimestampsByKey.has(key)) {
    pruneExpiredKeys(now, windowMs);
    evictOldestIfNeeded(key, maxKeys);
  }

  const existing = requestTimestampsByKey.get(key) ?? [];
  const activeTimestamps = existing.filter((ts) => now - ts < windowMs);

  // Rafraîchit l'ordre d'insertion pour une éviction LRU O(1)
  if (requestTimestampsByKey.has(key)) {
    requestTimestampsByKey.delete(key);
  }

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

export function getRateLimitTrackedKeyCount(): number {
  return requestTimestampsByKey.size;
}

export function resetRateLimitStore(): void {
  requestTimestampsByKey.clear();
}
