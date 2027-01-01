import { FieldValue } from 'firebase-admin/firestore';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminDb } from '@/lib/firebase/admin';
import { createQuoteSchemas, type QuoteApiErrorCode } from '@/lib/schemas/quote';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { COLLECTIONS, type SupportedLocale } from '@/types/domain';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 16 * 1024;
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TURNSTILE_TIMEOUT_MS = 5000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

interface TurnstileVerifyResponse {
  readonly success?: boolean;
  readonly 'error-codes'?: readonly string[];
}

const API_ERROR_MESSAGES: Readonly<
  Record<SupportedLocale, Readonly<Record<QuoteApiErrorCode, string>>>
> = {
  fr: {
    UNSUPPORTED_CONTENT_TYPE: 'Content-Type application/json requis.',
    PAYLOAD_TOO_LARGE: 'Corps de requête trop volumineux (max 16 Ko).',
    INVALID_BODY: 'Impossible de lire le corps de la requête.',
    RATE_LIMITED:
      'Trop de demandes envoyées récemment. Veuillez patienter avant de réessayer.',
    INVALID_JSON: 'Le corps de la requête doit être un objet JSON valide.',
    VALIDATION_ERROR: 'Certains champs du formulaire sont invalides.',
    REQUEST_REJECTED: 'Requête rejetée.',
    TURNSTILE_UNCONFIGURED: 'La protection anti-spam du serveur n’est pas configurée.',
    TURNSTILE_FAILED: 'Échec de la vérification anti-spam Turnstile.',
    TURNSTILE_INVALID: 'Jeton anti-spam invalide ou expiré. Veuillez réessayer.',
    TURNSTILE_UNAVAILABLE:
      'Le service de vérification anti-spam est temporairement indisponible.',
    INTERNAL_ERROR:
      'Une erreur est survenue lors de l’enregistrement de votre demande.',
  },
  en: {
    UNSUPPORTED_CONTENT_TYPE: 'Content-Type application/json is required.',
    PAYLOAD_TOO_LARGE: 'Request body is too large (max 16 KB).',
    INVALID_BODY: 'Unable to read request body.',
    RATE_LIMITED: 'Too many requests sent recently. Please wait before trying again.',
    INVALID_JSON: 'Request body must be a valid JSON object.',
    VALIDATION_ERROR: 'Some form fields are invalid.',
    REQUEST_REJECTED: 'Request rejected.',
    TURNSTILE_UNCONFIGURED: 'Server anti-spam protection is not configured.',
    TURNSTILE_FAILED: 'Cloudflare Turnstile anti-spam verification failed.',
    TURNSTILE_INVALID: 'Anti-spam token is invalid or expired. Please try again.',
    TURNSTILE_UNAVAILABLE:
      'The anti-spam verification service is temporarily unavailable.',
    INTERNAL_ERROR: 'An error occurred while saving your quote request.',
  },
};

function apiError(
  locale: SupportedLocale,
  errorCode: QuoteApiErrorCode,
  status: number,
  extra?: {
    readonly fieldErrors?: Record<string, string[] | undefined>;
    readonly headers?: Record<string, string>;
  },
): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      errorCode,
      error: API_ERROR_MESSAGES[locale][errorCode],
      ...(extra?.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}),
    },
    {
      status,
      ...(extra?.headers ? { headers: extra.headers } : {}),
    },
  );
}

function detectLocaleFromHeader(request: Request): SupportedLocale {
  const acceptLanguage = request.headers.get('accept-language')?.toLowerCase() ?? '';
  const primary = acceptLanguage.split(',')[0]?.trim() ?? '';
  return primary.startsWith('en') ? 'en' : 'fr';
}

function resolveRequestLocale(
  rawRecord: Record<string, unknown>,
  headerLocale: SupportedLocale,
): SupportedLocale {
  if (rawRecord.locale === 'en' || rawRecord.locale === 'fr') {
    return rawRecord.locale;
  }
  return headerLocale;
}

function getSafeErrorMeta(err: unknown): { name: string; code?: string } {
  if (err instanceof Error) {
    const withCode = err as Error & { code?: unknown };
    return {
      name: err.name,
      ...(typeof withCode.code === 'string' || typeof withCode.code === 'number'
        ? { code: String(withCode.code) }
        : {}),
    };
  }
  return { name: 'UnknownError' };
}

/**
 * Extrait l'adresse IP client de façon résistante au spoofing :
 * - Par défaut (Firebase App Hosting / Google Cloud Load Balancing), `cf-connecting-ip`
 *   et `x-real-ip` sont ignorés tant que `TRUST_CLOUDFLARE_HEADERS` / `TRUST_X_REAL_IP`
 *   ne sont pas explicitement activés côté serveur.
 * - Pour `x-forwarded-for`, l'entrée la plus à droite est ajoutée par le dernier
 *   proxy d'infrastructure de confiance.
 */
function extractClientIp(request: Request): string {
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

function isJsonContentType(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }
  const mimeType = contentType.split(';')[0]?.trim().toLowerCase();
  return mimeType === 'application/json';
}

async function readTextWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413 }> {
  if (!request.body) {
    try {
      const text = await request.text();
      if (Buffer.byteLength(text, 'utf8') > maxBytes) {
        return { ok: false, status: 413 };
      }
      return { ok: true, text };
    } catch {
      return { ok: false, status: 400 };
    }
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value) {
        continue;
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, text: new TextDecoder('utf-8').decode(combined) };
}

async function verifyTurnstileToken(
  token: string,
  secretKey: string,
  remoteIp: string,
): Promise<{ ok: true } | { ok: false; status: 403 | 503; errorCode: QuoteApiErrorCode }> {
  const params = new URLSearchParams({
    secret: secretKey,
    response: token,
  });

  if (remoteIp !== 'unknown') {
    params.set('remoteip', remoteIp);
  }

  try {
    const response = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
      signal: AbortSignal.timeout(TURNSTILE_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error('[api/quotes] turnstile HTTP failure', {
        status: response.status,
      });
      return {
        ok: false,
        status: 403,
        errorCode: 'TURNSTILE_FAILED',
      };
    }

    const result = (await response.json()) as TurnstileVerifyResponse;
    if (result.success !== true) {
      return {
        ok: false,
        status: 403,
        errorCode: 'TURNSTILE_INVALID',
      };
    }

    return { ok: true };
  } catch (err) {
    console.error('[api/quotes] turnstile verification request failed', getSafeErrorMeta(err));
    return {
      ok: false,
      status: 503,
      errorCode: 'TURNSTILE_UNAVAILABLE',
    };
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const headerLocale = detectLocaleFromHeader(request);

  if (!isJsonContentType(request.headers.get('content-type'))) {
    return apiError(headerLocale, 'UNSUPPORTED_CONTENT_TYPE', 415);
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return apiError(headerLocale, 'PAYLOAD_TOO_LARGE', 413);
    }
  }

  const readResult = await readTextWithLimit(request, MAX_BODY_BYTES);
  if (!readResult.ok) {
    if (readResult.status === 413) {
      return apiError(headerLocale, 'PAYLOAD_TOO_LARGE', 413);
    }
    return apiError(headerLocale, 'INVALID_BODY', 400);
  }

  const clientIp = extractClientIp(request);
  const rateLimit = checkRateLimit(clientIp, {
    limit: RATE_LIMIT_MAX_REQUESTS,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });

  if (!rateLimit.allowed) {
    return apiError(headerLocale, 'RATE_LIMITED', 429, {
      headers: {
        'Retry-After': String(rateLimit.retryAfterSeconds),
      },
    });
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(readResult.text);
  } catch {
    return apiError(headerLocale, 'INVALID_JSON', 400);
  }

  if (typeof parsedJson !== 'object' || parsedJson === null || Array.isArray(parsedJson)) {
    return apiError(headerLocale, 'INVALID_JSON', 400);
  }

  const rawRecord = parsedJson as Record<string, unknown>;
  const responseLocale = resolveRequestLocale(rawRecord, headerLocale);

  if (typeof rawRecord.website === 'string' && rawRecord.website.trim().length > 0) {
    return apiError(responseLocale, 'REQUEST_REJECTED', 400);
  }

  const { quoteServerSchema: localizedServerSchema } = createQuoteSchemas(responseLocale);
  const validation = localizedServerSchema.safeParse(rawRecord);
  if (!validation.success) {
    const flattened = z.flattenError(validation.error);
    return apiError(responseLocale, 'VALIDATION_ERROR', 400, {
      fieldErrors: flattened.fieldErrors,
    });
  }

  const turnstileSecretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!turnstileSecretKey) {
    console.error('[api/quotes] TURNSTILE_SECRET_KEY missing');
    return apiError(responseLocale, 'TURNSTILE_UNCONFIGURED', 503);
  }

  const turnstileResult = await verifyTurnstileToken(
    validation.data.turnstileToken,
    turnstileSecretKey,
    clientIp,
  );

  if (!turnstileResult.ok) {
    return apiError(responseLocale, turnstileResult.errorCode, turnstileResult.status);
  }

  const {
    fullName,
    email,
    phone,
    portId,
    boatLengthMeters,
    desiredFrequency,
    locale,
    message,
  } = validation.data;

  const firestorePayload: Record<string, unknown> = {
    fullName,
    email,
    phone,
    portId,
    boatLengthMeters,
    desiredFrequency,
    locale,
    status: 'new',
    consentRgpdAt: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
  };

  if (message !== undefined) {
    firestorePayload.message = message;
  }

  try {
    const docRef = await getAdminDb().collection(COLLECTIONS.quotes).add(firestorePayload);
    return NextResponse.json({ ok: true, quoteId: docRef.id }, { status: 201 });
  } catch (err) {
    console.error('[api/quotes] firestore write failed', getSafeErrorMeta(err));
    return apiError(responseLocale, 'INTERNAL_ERROR', 500);
  }
}
