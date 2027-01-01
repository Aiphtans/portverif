import { FieldValue } from 'firebase-admin/firestore';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminDb } from '@/lib/firebase/admin';
import { quoteServerSchema } from '@/lib/schemas/quote';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { COLLECTIONS } from '@/types/domain';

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

/**
 * Extrait l'adresse IP la plus fiable côté serveur :
 * - En production derrière Cloudflare / proxy de bordure, `cf-connecting-ip` ou
 *   `x-real-ip` est injecté par le proxy.
 * - Pour `x-forwarded-for`, l'entrée la plus à droite est ajoutée par le dernier
 *   proxy de confiance, évitant le spoofing de l'entrée la plus à gauche.
 */
function extractClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) {
    return cfIp;
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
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
): Promise<{ ok: true } | { ok: false; status: 403 | 503; error: string }> {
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
      return {
        ok: false,
        status: 403,
        error: 'Échec de la vérification anti-spam Turnstile.',
      };
    }

    const result = (await response.json()) as TurnstileVerifyResponse;
    if (result.success !== true) {
      return {
        ok: false,
        status: 403,
        error: 'Jeton anti-spam invalide ou expiré. Veuillez réessayer.',
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'Le service de vérification anti-spam est temporairement indisponible.',
    };
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isJsonContentType(request.headers.get('content-type'))) {
    return NextResponse.json(
      { ok: false, error: 'Content-Type application/json requis.' },
      { status: 415 },
    );
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Corps de requête trop volumineux (max 16 Ko).' },
        { status: 413 },
      );
    }
  }

  const readResult = await readTextWithLimit(request, MAX_BODY_BYTES);
  if (!readResult.ok) {
    if (readResult.status === 413) {
      return NextResponse.json(
        { ok: false, error: 'Corps de requête trop volumineux (max 16 Ko).' },
        { status: 413 },
      );
    }
    return NextResponse.json(
      { ok: false, error: 'Impossible de lire le corps de la requête.' },
      { status: 400 },
    );
  }

  const clientIp = extractClientIp(request);
  const rateLimit = checkRateLimit(clientIp, {
    limit: RATE_LIMIT_MAX_REQUESTS,
    windowMs: RATE_LIMIT_WINDOW_MS,
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Trop de demandes envoyées récemment. Veuillez patienter avant de réessayer.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(readResult.text);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Corps JSON invalide.' },
      { status: 400 },
    );
  }

  if (typeof parsedJson !== 'object' || parsedJson === null || Array.isArray(parsedJson)) {
    return NextResponse.json(
      { ok: false, error: 'Le corps JSON doit être un objet.' },
      { status: 400 },
    );
  }

  const rawRecord = parsedJson as Record<string, unknown>;
  if (typeof rawRecord.website === 'string' && rawRecord.website.trim().length > 0) {
    return NextResponse.json(
      { ok: false, error: 'Requête rejetée.' },
      { status: 400 },
    );
  }

  const validation = quoteServerSchema.safeParse(rawRecord);
  if (!validation.success) {
    const flattened = z.flattenError(validation.error);
    return NextResponse.json(
      {
        ok: false,
        error: 'Certains champs du formulaire sont invalides.',
        fieldErrors: flattened.fieldErrors,
      },
      { status: 400 },
    );
  }

  const turnstileSecretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!turnstileSecretKey) {
    return NextResponse.json(
      {
        ok: false,
        error: 'La protection anti-spam du serveur n’est pas configurée.',
      },
      { status: 503 },
    );
  }

  const turnstileResult = await verifyTurnstileToken(
    validation.data.turnstileToken,
    turnstileSecretKey,
    clientIp,
  );

  if (!turnstileResult.ok) {
    return NextResponse.json(
      { ok: false, error: turnstileResult.error },
      { status: turnstileResult.status },
    );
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
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: 'Une erreur est survenue lors de l’enregistrement de votre demande.',
      },
      { status: 500 },
    );
  }
}
