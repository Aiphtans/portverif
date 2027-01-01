import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { quoteSchema, quoteServerSchema } from '@/lib/schemas/quote';
import { checkRateLimit, getRateLimitTrackedKeyCount, resetRateLimitStore } from '@/lib/security/rate-limit';

const { mockAdd, mockCollection, mockGetAdminDb, mockServerTimestamp } = vi.hoisted(() => {
  const add = vi.fn();
  const collection = vi.fn(() => ({ add }));
  const getAdminDb = vi.fn(() => ({ collection }));
  const serverTimestamp = vi.fn(() => ({ _methodName: 'FieldValue.serverTimestamp' }));
  return {
    mockAdd: add,
    mockCollection: collection,
    mockGetAdminDb: getAdminDb,
    mockServerTimestamp: serverTimestamp,
  };
});

vi.mock('server-only', () => ({}));

vi.mock('@/lib/firebase/admin', () => ({
  getAdminDb: mockGetAdminDb,
}));

vi.mock('firebase-admin/firestore', () => ({
  FieldValue: {
    serverTimestamp: mockServerTimestamp,
  },
}));

import { POST } from '@/app/api/quotes/route';

const VALID_QUOTE_INPUT = {
  fullName: '  Marie Martin  ',
  email: '  Marie.Martin@Exemple.FR ',
  phone: ' +33 6 12 34 56 78 ',
  portId: 'port-vauban-antibes',
  boatLengthMeters: '12.5',
  desiredFrequency: 'bimensuel',
  message: '  Voilier amarré quai Sud.  ',
  consentRgpd: true as const,
  website: '',
};

function makeJsonRequest(
  body: unknown,
  options: {
    ip?: string;
    contentType?: string;
    rawString?: string;
  } = {},
): Request {
  const payload = options.rawString ?? JSON.stringify(body);
  const headers = new Headers();
  if (options.contentType !== '') {
    headers.set('content-type', options.contentType ?? 'application/json');
  }
  headers.set('x-forwarded-for', options.ip ?? '203.0.113.10');

  return new Request('http://localhost:3000/api/quotes', {
    method: 'POST',
    headers,
    body: payload,
  });
}

describe('Schéma Zod de devis (quoteSchema & quoteServerSchema)', () => {
  it('valide, normalise (trim, email lowercase) et convertit boatLengthMeters en nombre', () => {
    const result = quoteSchema.safeParse(VALID_QUOTE_INPUT);
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(result.data).toEqual({
      fullName: 'Marie Martin',
      email: 'marie.martin@exemple.fr',
      phone: '+33 6 12 34 56 78',
      portId: 'port-vauban-antibes',
      boatLengthMeters: 12.5,
      desiredFrequency: 'bimensuel',
      locale: 'fr',
      message: 'Voilier amarré quai Sud.',
      consentRgpd: true,
      website: '',
    });
  });

  it('rejette une longueur de bateau hors bornes (< 4 m, > 60 m ou NaN)', () => {
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, boatLengthMeters: 3.5 }).success,
    ).toBe(false);
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, boatLengthMeters: 61 }).success,
    ).toBe(false);
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, boatLengthMeters: 'abc' }).success,
    ).toBe(false);
  });

  it('rejette un port inconnu hors des 5 slugs canoniques', () => {
    const result = quoteSchema.safeParse({
      ...VALID_QUOTE_INPUT,
      portId: 'port-inconnu',
    });
    expect(result.success).toBe(false);
  });

  it('rejette consentRgpd à false ou absent', () => {
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, consentRgpd: false }).success,
    ).toBe(false);

    const { consentRgpd: _omitted, ...withoutConsent } = VALID_QUOTE_INPUT;
    void _omitted;
    expect(quoteSchema.safeParse(withoutConsent).success).toBe(false);
  });

  it('rejette le honeypot website lorsqu’il est rempli et exige turnstileToken côté serveur', () => {
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, website: 'https://spam.invalid' }).success,
    ).toBe(false);
    expect(
      quoteServerSchema.safeParse({ ...VALID_QUOTE_INPUT, turnstileToken: '' }).success,
    ).toBe(false);
  });

  it('rejette les types non scalaires sur boatLengthMeters ([12.5]) et les sauts de ligne dans phone', () => {
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, boatLengthMeters: [12.5] }).success,
    ).toBe(false);
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, boatLengthMeters: true }).success,
    ).toBe(false);
    expect(
      quoteSchema.safeParse({ ...VALID_QUOTE_INPUT, phone: '+33612\n345678' }).success,
    ).toBe(false);
  });
});

describe('Route POST /api/quotes', () => {
  const originalTurnstileSecret = process.env.TURNSTILE_SECRET_KEY;

  const originalTrustCloudflare = process.env.TRUST_CLOUDFLARE_HEADERS;
  const originalTrustXRealIp = process.env.TRUST_X_REAL_IP;

  beforeEach(() => {
    resetRateLimitStore();
    vi.clearAllMocks();
    process.env.TURNSTILE_SECRET_KEY = 'test-turnstile-secret';
    delete process.env.TRUST_CLOUDFLARE_HEADERS;
    delete process.env.TRUST_X_REAL_IP;
    mockAdd.mockResolvedValue({ id: 'quote-created-123' });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalTurnstileSecret === undefined) {
      delete process.env.TURNSTILE_SECRET_KEY;
    } else {
      process.env.TURNSTILE_SECRET_KEY = originalTurnstileSecret;
    }
    if (originalTrustCloudflare === undefined) {
      delete process.env.TRUST_CLOUDFLARE_HEADERS;
    } else {
      process.env.TRUST_CLOUDFLARE_HEADERS = originalTrustCloudflare;
    }
    if (originalTrustXRealIp === undefined) {
      delete process.env.TRUST_X_REAL_IP;
    } else {
      process.env.TRUST_X_REAL_IP = originalTrustXRealIp;
    }
  });

  it('rejette un Content-Type non JSON (415) et un payload > 16 Ko (413)', async () => {
    const wrongTypeRes = await POST(
      makeJsonRequest(VALID_QUOTE_INPUT, { contentType: 'text/plain' }),
    );
    expect(wrongTypeRes.status).toBe(415);

    const oversizedMessage = 'a'.repeat(17 * 1024);
    const oversizedRes = await POST(
      makeJsonRequest({ ...VALID_QUOTE_INPUT, message: oversizedMessage, turnstileToken: 'tok' }),
    );
    expect(oversizedRes.status).toBe(413);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('renvoie 400 avec erreurs de champs sur payload invalide sans écrire en base', async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);

    const response = await POST(
      makeJsonRequest({
        ...VALID_QUOTE_INPUT,
        portId: 'port-invalide',
        boatLengthMeters: 2,
        consentRgpd: false,
        turnstileToken: 'tok-ok',
      }),
    );

    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      ok: boolean;
      fieldErrors?: Record<string, string[]>;
    };
    expect(body.ok).toBe(false);
    expect(body.fieldErrors?.portId).toBeDefined();
    expect(body.fieldErrors?.boatLengthMeters).toBeDefined();
    expect(body.fieldErrors?.consentRgpd).toBeDefined();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('rejette avec 400 si le honeypot website est rempli (sans appeler Turnstile ni Firestore)', async () => {
    const mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);

    const response = await POST(
      makeJsonRequest({
        ...VALID_QUOTE_INPUT,
        website: 'https://bot.example',
        turnstileToken: 'tok-ok',
      }),
    );

    expect(response.status).toBe(400);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('renvoie 503 si TURNSTILE_SECRET_KEY est absente côté serveur', async () => {
    delete process.env.TURNSTILE_SECRET_KEY;

    const response = await POST(
      makeJsonRequest({ ...VALID_QUOTE_INPUT, turnstileToken: 'tok-ok' }),
    );

    expect(response.status).toBe(503);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('renvoie 403 si Turnstile rejette le jeton sans écrire en base', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', mockFetch);

    const response = await POST(
      makeJsonRequest({ ...VALID_QUOTE_INPUT, turnstileToken: 'tok-invalide' }),
    );

    expect(response.status).toBe(403);
    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('enregistre le devis dans Firestore (201) sans stocker turnstileToken ni website', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', mockFetch);

    const response = await POST(
      makeJsonRequest(
        { ...VALID_QUOTE_INPUT, turnstileToken: 'tok-valide-123' },
        { ip: '198.51.100.42' },
      ),
    );

    expect(response.status).toBe(201);
    const body = (await response.json()) as { ok: boolean; quoteId: string };
    expect(body).toEqual({ ok: true, quoteId: 'quote-created-123' });

    expect(mockFetch).toHaveBeenCalledOnce();
    const [verifyUrl, verifyInit] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(verifyUrl).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(verifyInit.method).toBe('POST');
    expect(String(verifyInit.body)).toContain('secret=test-turnstile-secret');
    expect(String(verifyInit.body)).toContain('response=tok-valide-123');
    expect(String(verifyInit.body)).toContain('remoteip=198.51.100.42');

    expect(mockCollection).toHaveBeenCalledWith('quotes');
    expect(mockAdd).toHaveBeenCalledOnce();

    const savedDoc = mockAdd.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(savedDoc).toMatchObject({
      fullName: 'Marie Martin',
      email: 'marie.martin@exemple.fr',
      phone: '+33 6 12 34 56 78',
      portId: 'port-vauban-antibes',
      boatLengthMeters: 12.5,
      desiredFrequency: 'bimensuel',
      locale: 'fr',
      message: 'Voilier amarré quai Sud.',
      status: 'new',
    });
    expect(savedDoc).toHaveProperty('consentRgpdAt');
    expect(savedDoc).toHaveProperty('createdAt');
    expect(savedDoc).not.toHaveProperty('turnstileToken');
    expect(savedDoc).not.toHaveProperty('website');
    expect(savedDoc).not.toHaveProperty('consentRgpd');
  });

  it('enregistre locale="en" lorsqu’il est fourni et rejette un locale invalide (400)', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', mockFetch);

    const enRes = await POST(
      makeJsonRequest(
        { ...VALID_QUOTE_INPUT, locale: 'en', turnstileToken: 'tok-en-123' },
        { ip: '198.51.100.43' },
      ),
    );
    expect(enRes.status).toBe(201);
    const savedDoc = mockAdd.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(savedDoc.locale).toBe('en');
    expect(savedDoc).not.toHaveProperty('turnstileToken');
    expect(savedDoc).not.toHaveProperty('website');

    const badRes = await POST(
      makeJsonRequest(
        { ...VALID_QUOTE_INPUT, locale: 'de', turnstileToken: 'tok-de-123' },
        { ip: '198.51.100.44' },
      ),
    );
    expect(badRes.status).toBe(400);
    const badBody = (await badRes.json()) as {
      ok: boolean;
      fieldErrors?: Record<string, string[]>;
    };
    expect(badBody.ok).toBe(false);
    expect(badBody.fieldErrors?.locale).toBeDefined();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockAdd).toHaveBeenCalledTimes(1);
  });

  it('applique le rate-limit par IP après 5 requêtes et renvoie 429', async () => {
    const mockFetch = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', mockFetch);

    for (let i = 0; i < 5; i += 1) {
      const res = await POST(
        makeJsonRequest(
          { ...VALID_QUOTE_INPUT, turnstileToken: `tok-${i}` },
          { ip: '198.51.100.77' },
        ),
      );
      expect(res.status).toBe(201);
    }

    const blockedRes = await POST(
      makeJsonRequest(
        { ...VALID_QUOTE_INPUT, turnstileToken: 'tok-6' },
        { ip: '198.51.100.77' },
      ),
    );
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get('Retry-After')).toBeTruthy();
  });

  it('extrait l’IP la plus à droite de x-forwarded-for, ignore cf-connecting-ip/x-real-ip spoofés par défaut, et les lit seulement si configuré', async () => {
    const mockFetch = vi.fn().mockImplementation(async () =>
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', mockFetch);

    // 5 requêtes avec IP gauche spoofée ET cf-connecting-ip / x-real-ip spoofés,
    // mais même IP droite de proxy (198.51.100.99) : doivent partager le même seau.
    for (let i = 0; i < 5; i += 1) {
      const req = new Request('http://localhost:3000/api/quotes', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': `192.0.2.${i}`,
          'x-real-ip': `203.0.113.${i}`,
          'x-forwarded-for': `10.0.0.${i}, 198.51.100.99`,
        },
        body: JSON.stringify({ ...VALID_QUOTE_INPUT, turnstileToken: `tok-${i}` }),
      });
      const res = await POST(req);
      expect(res.status).toBe(201);
    }

    const spoofingBlocked = await POST(
      new Request('http://localhost:3000/api/quotes', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': '192.0.2.250',
          'x-real-ip': '203.0.113.250',
          'x-forwarded-for': '10.0.0.250, 198.51.100.99',
        },
        body: JSON.stringify({ ...VALID_QUOTE_INPUT, turnstileToken: 'tok-spoof' }),
      }),
    );
    expect(spoofingBlocked.status).toBe(429);

    // Si TRUST_CLOUDFLARE_HEADERS=true est explicitement activé, cf-connecting-ip devient prioritaire
    process.env.TRUST_CLOUDFLARE_HEADERS = 'true';
    const cfReq = new Request('http://localhost:3000/api/quotes', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'cf-connecting-ip': '203.0.113.55',
        'x-forwarded-for': '198.51.100.99',
      },
      body: JSON.stringify({ ...VALID_QUOTE_INPUT, turnstileToken: 'tok-cf' }),
    });
    const cfRes = await POST(cfReq);
    expect(cfRes.status).toBe(201);
    const [, verifyInit] = mockFetch.mock.calls[mockFetch.mock.calls.length - 1] as [
      string,
      RequestInit,
    ];
    expect(String(verifyInit.body)).toContain('remoteip=203.0.113.55');
  });

  it('renvoie des codes errorCode et des erreurs localisées en anglais lorsque locale="en" ou Accept-Language: en', async () => {
    const valRes = await POST(
      makeJsonRequest(
        { ...VALID_QUOTE_INPUT, locale: 'en', boatLengthMeters: 2, turnstileToken: 'tok-en' },
        { ip: '198.51.100.61' },
      ),
    );
    expect(valRes.status).toBe(400);
    const valBody = (await valRes.json()) as {
      errorCode?: string;
      error?: string;
      fieldErrors?: Record<string, string[]>;
    };
    expect(valBody.errorCode).toBe('VALIDATION_ERROR');
    expect(valBody.error).toBe('Some form fields are invalid.');
    expect(valBody.fieldErrors?.boatLengthMeters?.[0]).toContain('4 meters');

    const mockFetchFail = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', mockFetchFail);

    const tsRes = await POST(
      makeJsonRequest(
        { ...VALID_QUOTE_INPUT, locale: 'en', turnstileToken: 'tok-bad' },
        { ip: '198.51.100.62' },
      ),
    );
    expect(tsRes.status).toBe(403);
    const tsBody = (await tsRes.json()) as { errorCode?: string; error?: string };
    expect(tsBody.errorCode).toBe('TURNSTILE_INVALID');
    expect(tsBody.error).toContain('Anti-spam token is invalid or expired');

    delete process.env.TURNSTILE_SECRET_KEY;
    const unconfRes = await POST(
      makeJsonRequest(
        { ...VALID_QUOTE_INPUT, locale: 'en', turnstileToken: 'tok-en' },
        { ip: '198.51.100.63' },
      ),
    );
    expect(unconfRes.status).toBe(503);
    const unconfBody = (await unconfRes.json()) as { errorCode?: string; error?: string };
    expect(unconfBody.errorCode).toBe('TURNSTILE_UNCONFIGURED');
    expect(unconfBody.error).toContain('not configured');

    for (let i = 0; i < 6; i += 1) {
      const rateReq = new Request('http://localhost:3000/api/quotes', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'accept-language': 'en-US,en;q=0.9',
          'x-forwarded-for': '198.51.100.64',
        },
        body: JSON.stringify({ ...VALID_QUOTE_INPUT, locale: 'en', turnstileToken: 'tok' }),
      });
      const r = await POST(rateReq);
      if (i === 5) {
        expect(r.status).toBe(429);
        const rateBody = (await r.json()) as { errorCode?: string; error?: string };
        expect(rateBody.errorCode).toBe('RATE_LIMITED');
        expect(rateBody.error).toContain('Too many requests');
      }
    }
  });

  it('rejette un flux > 16 Ko même sans en-tête Content-Length (413)', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(17 * 1024));
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(chunk);
        controller.close();
      },
    });
    const req = new Request('http://localhost:3000/api/quotes', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '203.0.113.88',
      },
      body: stream,
      // @ts-expect-error duplex est requis par Node fetch/Request pour ReadableStream
      duplex: 'half',
    });

    const res = await POST(req);
    expect(res.status).toBe(413);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('borne la taille mémoire du rate-limiter par éviction quand maxKeys est atteint', () => {
    resetRateLimitStore();
    for (let i = 0; i < 15; i += 1) {
      checkRateLimit(`ip-${i}`, { limit: 5, windowMs: 60_000, maxKeys: 10 });
    }
    expect(getRateLimitTrackedKeyCount()).toBe(10);
  });
});
