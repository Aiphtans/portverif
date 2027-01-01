import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRateLimitStore } from '@/lib/security/rate-limit';

const {
  mockVerifyIdToken,
  mockCreateSessionCookie,
  mockVerifySessionCookie,
  mockRevokeRefreshTokens,
  mockGetAdminAuth,
  mockSecretGet,
  mockAuditAdd,
  mockGetAdminDb,
  mockServerTimestamp,
  mockCookiesGet,
  mockCookies,
  mockRedirect,
} = vi.hoisted(() => {
  const verifyIdToken = vi.fn();
  const createSessionCookie = vi.fn();
  const verifySessionCookie = vi.fn();
  const revokeRefreshTokens = vi.fn();
  const getAdminAuth = vi.fn(() => ({
    verifyIdToken,
    createSessionCookie,
    verifySessionCookie,
    revokeRefreshTokens,
  }));

  const secretGet = vi.fn();
  const auditAdd = vi.fn();
  const docPrivate = vi.fn(() => ({ get: secretGet }));
  const subCollection = vi.fn(() => ({ doc: docPrivate }));
  const boatDoc = vi.fn(() => ({ collection: subCollection }));
  const collection = vi.fn((name: string) => {
    if (name === 'boats') {
      return { doc: boatDoc };
    }
    if (name === 'audit_logs') {
      return { add: auditAdd };
    }
    return {};
  });
  const getAdminDb = vi.fn(() => ({ collection }));
  const serverTimestamp = vi.fn(() => ({ _methodName: 'FieldValue.serverTimestamp' }));

  const cookiesGet = vi.fn();
  const cookiesFn = vi.fn(async () => ({ get: cookiesGet }));
  const redirect = vi.fn(() => {
    throw new Error('NEXT_REDIRECT');
  });

  return {
    mockVerifyIdToken: verifyIdToken,
    mockCreateSessionCookie: createSessionCookie,
    mockVerifySessionCookie: verifySessionCookie,
    mockRevokeRefreshTokens: revokeRefreshTokens,
    mockGetAdminAuth: getAdminAuth,
    mockSecretGet: secretGet,
    mockAuditAdd: auditAdd,
    mockGetAdminDb: getAdminDb,
    mockServerTimestamp: serverTimestamp,
    mockCookiesGet: cookiesGet,
    mockCookies: cookiesFn,
    mockRedirect: redirect,
  };
});

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({
  cookies: mockCookies,
}));

vi.mock('@/i18n/navigation', () => ({
  redirect: mockRedirect,
}));

vi.mock('@/lib/firebase/admin', () => ({
  getAdminAuth: mockGetAdminAuth,
  getAdminDb: mockGetAdminDb,
}));

vi.mock('firebase-admin/firestore', () => ({
  FieldValue: {
    serverTimestamp: mockServerTimestamp,
  },
}));

import { DELETE as deleteSession, POST as postSession } from '@/app/api/auth/session/route';
import { GET as getPrivateAccess } from '@/app/api/boats/[boatId]/private-access/route';
import {
  requireOperatorSession,
  requireOwnerSession,
} from '@/lib/auth/server-guards';

function makeSessionRequest(
  body: unknown,
  options: { contentType?: string; ip?: string } = {},
): Request {
  return new Request('http://localhost:3000/api/auth/session', {
    method: 'POST',
    headers: {
      'content-type': options.contentType ?? 'application/json',
      'x-forwarded-for': options.ip ?? '203.0.113.10',
    },
    body: JSON.stringify(body),
  });
}

describe('API /api/auth/session', () => {
  beforeEach(() => {
    resetRateLimitStore();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('rejette un Content-Type non JSON (415) et un payload invalide (400)', async () => {
    const wrongType = await postSession(
      makeSessionRequest({ idToken: 'abc' }, { contentType: 'text/plain' }),
    );
    expect(wrongType.status).toBe(415);
    expect(wrongType.headers.get('Cache-Control')).toBe('no-store');

    const badPayload = await postSession(makeSessionRequest({ idToken: '' }));
    expect(badPayload.status).toBe(400);
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it('rejette un idToken invalide ou révoqué avec HTTP 401 et Cache-Control: no-store', async () => {
    mockVerifyIdToken.mockRejectedValueOnce(
      Object.assign(new Error('Token revoked'), { code: 'auth/id-token-revoked' }),
    );

    const res = await postSession(makeSessionRequest({ idToken: 'revoked-token' }));
    expect(res.status).toBe(401);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(mockCreateSessionCookie).not.toHaveBeenCalled();
  });

  it('crée le cookie __session (HttpOnly, SameSite=Lax, Path=/) pour un idToken valide', async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: 'op-1',
      email: 'operateur@portverif.fr',
      email_verified: true,
      role: 'operator',
    });
    mockCreateSessionCookie.mockResolvedValueOnce('signed-session-cookie-value');

    const res = await postSession(makeSessionRequest({ idToken: 'valid-id-token' }));
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const body = (await res.json()) as {
      ok: boolean;
      role: string | null;
      emailVerified: boolean;
    };
    expect(body).toEqual({
      ok: true,
      role: 'operator',
      emailVerified: true,
    });

    expect(mockVerifyIdToken).toHaveBeenCalledWith('valid-id-token', true);
    expect(mockCreateSessionCookie).toHaveBeenCalledWith('valid-id-token', {
      expiresIn: 5 * 24 * 60 * 60 * 1000,
    });

    const setCookieHeader = res.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain('__session=signed-session-cookie-value');
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader.toLowerCase()).toContain('samesite=lax');
    expect(setCookieHeader).toContain('Path=/');
    expect(setCookieHeader).toContain('Max-Age=432000');
  });

  it('ajoute l’attribut Secure au cookie __session lorsque NODE_ENV === "production"', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      email_verified: true,
      role: 'owner',
    });
    mockCreateSessionCookie.mockResolvedValueOnce('prod-cookie');

    const res = await postSession(
      makeSessionRequest({ idToken: 'prod-token' }, { ip: '198.51.100.12' }),
    );
    expect(res.status).toBe(200);
    const setCookieHeader = res.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain('Secure');
    expect(setCookieHeader).toContain('__session=prod-cookie');
  });

  it('applique le rate-limit sur POST /api/auth/session après 20 requêtes (429 + Retry-After)', async () => {
    mockVerifyIdToken.mockRejectedValue(
      Object.assign(new Error('Invalid token'), { code: 'auth/invalid-id-token' }),
    );

    for (let i = 0; i < 20; i += 1) {
      const r = await postSession(
        makeSessionRequest({ idToken: `tok-${i}` }, { ip: '198.51.100.88' }),
      );
      expect(r.status).toBe(401);
    }

    const limited = await postSession(
      makeSessionRequest({ idToken: 'tok-21' }, { ip: '198.51.100.88' }),
    );
    expect(limited.status).toBe(429);
    expect(limited.headers.get('Retry-After')).toBeTruthy();
    expect(limited.headers.get('Cache-Control')).toBe('no-store');
  });

  it('renvoie 500 sur erreur serveur inattendue lors de POST /api/auth/session', async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error('Unexpected upstream outage'));

    const res = await postSession(
      makeSessionRequest({ idToken: 'valid-token' }, { ip: '198.51.100.71' }),
    );
    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('révoque les refresh tokens et supprime __session sur DELETE /api/auth/session (même si erreur inattendue)', async () => {
    mockCookiesGet.mockReturnValueOnce({ value: 'valid-session-cookie' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      email_verified: true,
      role: 'owner',
    });
    mockRevokeRefreshTokens.mockResolvedValueOnce(undefined);

    const res = await deleteSession();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(mockVerifySessionCookie).toHaveBeenCalledWith('valid-session-cookie', true);
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('owner-1');

    const setCookieHeader = res.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain('__session=;');
    expect(setCookieHeader).toContain('Max-Age=0');

    // Vérifie le maintien de la suppression du cookie en cas d'erreur backend sur révocation
    mockCookiesGet.mockReturnValueOnce({ value: 'valid-session-cookie' });
    mockVerifySessionCookie.mockRejectedValueOnce(new Error('Transient backend error'));
    const fallbackRes = await deleteSession();
    expect(fallbackRes.status).toBe(200);
    expect(fallbackRes.headers.get('set-cookie') ?? '').toContain('__session=;');
    expect(fallbackRes.headers.get('set-cookie') ?? '').toContain('Max-Age=0');
  });
});

describe('API GET /api/boats/[boatId]/private-access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditAdd.mockResolvedValue({ id: 'audit-1' });
  });

  it('renvoie 401 sans cookie __session valide', async () => {
    mockCookiesGet.mockReturnValueOnce(undefined);

    const res = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-1/private-access'),
      { params: Promise.resolve({ boatId: 'boat-1' }) },
    );

    expect(res.status).toBe(401);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(mockSecretGet).not.toHaveBeenCalled();
    expect(mockAuditAdd).not.toHaveBeenCalled();
  });

  it('capture une erreur inattendue de getServerSession et renvoie 500 + Cache-Control: no-store', async () => {
    mockCookiesGet.mockReturnValueOnce({ value: 'cookie-present' });
    mockVerifySessionCookie.mockRejectedValueOnce(new Error('Firebase Admin unreachable'));

    const res = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-1/private-access'),
      { params: Promise.resolve({ boatId: 'boat-1' }) },
    );

    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(mockSecretGet).not.toHaveBeenCalled();
  });

  it('rejette un propriétaire (owner) avec HTTP 403 sans lire les secrets ni écrire d’audit', async () => {
    mockCookiesGet.mockReturnValueOnce({ value: 'owner-session' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      email_verified: true,
      role: 'owner',
    });

    const res = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-1/private-access'),
      { params: Promise.resolve({ boatId: 'boat-1' }) },
    );

    expect(res.status).toBe(403);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(mockSecretGet).not.toHaveBeenCalled();
    expect(mockAuditAdd).not.toHaveBeenCalled();
  });

  it('rejette un opérateur dont email_verified est false (403)', async () => {
    mockCookiesGet.mockReturnValueOnce({ value: 'op-unverified-session' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'op-unverified',
      email: 'operateur@portverif.fr',
      email_verified: false,
      role: 'operator',
    });

    const res = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-1/private-access'),
      { params: Promise.resolve({ boatId: 'boat-1' }) },
    );

    expect(res.status).toBe(403);
    expect(mockSecretGet).not.toHaveBeenCalled();
  });

  it('valide boatId (400 si invalide) et renvoie 404 si secrets absents', async () => {
    mockCookiesGet.mockReturnValue({ value: 'op-session' });
    mockVerifySessionCookie.mockResolvedValue({
      uid: 'op-1',
      email: 'operateur@portverif.fr',
      email_verified: true,
      role: 'operator',
    });

    const badIdRes = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/bad$id/private-access'),
      { params: Promise.resolve({ boatId: 'bad$id' }) },
    );
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.headers.get('Cache-Control')).toBe('no-store');

    mockSecretGet.mockResolvedValueOnce({ exists: false });
    const missingRes = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-999/private-access'),
      { params: Promise.resolve({ boatId: 'boat-999' }) },
    );
    expect(missingRes.status).toBe(404);
    expect(mockAuditAdd).not.toHaveBeenCalled();
  });

  it('autorise un opérateur vérifié (200), écrit dans audit_logs et force Cache-Control: no-store', async () => {
    mockCookiesGet.mockReturnValueOnce({ value: 'op-session' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'op-1',
      email: 'operateur@portverif.fr',
      email_verified: true,
      role: 'operator',
    });
    mockSecretGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        berthNumber: 'Panne C — Poste 42',
        pontoonCode: '9988A',
        keyCustodyRef: 'Coffre #07',
        alarmNotes: 'Coupe-batterie tribord',
        updatedBy: 'admin-1',
      }),
    });

    const res = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-1/private-access'),
      { params: Promise.resolve({ boatId: 'boat-1' }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const body = (await res.json()) as {
      ok: boolean;
      boatId: string;
      secrets: Record<string, unknown>;
    };
    expect(body).toEqual({
      ok: true,
      boatId: 'boat-1',
      secrets: {
        berthNumber: 'Panne C — Poste 42',
        pontoonCode: '9988A',
        keyCustodyRef: 'Coffre #07',
        alarmNotes: 'Coupe-batterie tribord',
        updatedBy: 'admin-1',
      },
    });

    expect(mockAuditAdd).toHaveBeenCalledOnce();
    expect(mockAuditAdd.mock.calls[0]?.[0]).toMatchObject({
      actorId: 'op-1',
      action: 'READ_PRIVATE_ACCESS',
      targetPath: 'boats/boat-1/private_access/secrets',
      metadata: {
        role: 'operator',
        boatId: 'boat-1',
      },
    });
    expect(mockAuditAdd.mock.calls[0]?.[0]).toHaveProperty('createdAt');
  });

  it('reste fail-closed (500) si l’écriture du log d’audit échoue', async () => {
    mockCookiesGet.mockReturnValueOnce({ value: 'admin-session' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'admin-1',
      email: 'admin@portverif.fr',
      email_verified: true,
      role: 'admin',
    });
    mockSecretGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        berthNumber: 'Panne C — Poste 42',
        pontoonCode: '9988A',
      }),
    });
    mockAuditAdd.mockRejectedValueOnce(new Error('Audit write unavailable'));

    const res = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-1/private-access'),
      { params: Promise.resolve({ boatId: 'boat-1' }) },
    );

    expect(res.status).toBe(500);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('applique un rate-limit défensif par UID opérateur (429 RATE_LIMITED)', async () => {
    for (let i = 0; i < 30; i += 1) {
      mockCookiesGet.mockReturnValueOnce({ value: 'op-session' });
      mockVerifySessionCookie.mockResolvedValueOnce({
        uid: 'op-rate-test',
        email: 'operateur@portverif.fr',
        email_verified: true,
        role: 'operator',
      });
      mockSecretGet.mockResolvedValueOnce({ exists: false });

      const okRes = await getPrivateAccess(
        new Request('http://localhost:3000/api/boats/boat-1/private-access'),
        { params: Promise.resolve({ boatId: 'boat-1' }) },
      );
      expect(okRes.status).toBe(404);
    }

    mockCookiesGet.mockReturnValueOnce({ value: 'op-session' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'op-rate-test',
      email: 'operateur@portverif.fr',
      email_verified: true,
      role: 'operator',
    });

    const limitedRes = await getPrivateAccess(
      new Request('http://localhost:3000/api/boats/boat-1/private-access'),
      { params: Promise.resolve({ boatId: 'boat-1' }) },
    );
    expect(limitedRes.status).toBe(429);
    expect(limitedRes.headers.get('Cache-Control')).toBe('no-store');
    expect(limitedRes.headers.get('Retry-After')).toBeTruthy();
  });
});

describe('Gardes serveur requireOwnerSession & requireOperatorSession', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requireOwnerSession redirige si non connecté, signale unverified et autorise si vérifié', async () => {
    mockCookiesGet.mockReturnValueOnce(undefined);
    await expect(requireOwnerSession('fr')).rejects.toThrow('NEXT_REDIRECT');
    expect(mockRedirect).toHaveBeenCalledWith({ href: '/connexion', locale: 'fr' });

    mockCookiesGet.mockReturnValueOnce({ value: 'unverified-cookie' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'owner-u',
      email: 'u@exemple.fr',
      email_verified: false,
      role: 'owner',
    });
    await expect(requireOwnerSession('fr')).resolves.toMatchObject({
      status: 'unverified',
    });

    mockCookiesGet.mockReturnValueOnce({ value: 'verified-cookie' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      email_verified: true,
      role: 'owner',
    });
    await expect(requireOwnerSession('en')).resolves.toMatchObject({
      status: 'authenticated',
      session: { uid: 'owner-1', role: 'owner', emailVerified: true },
    });
  });

  it('requireOperatorSession refuse un owner (forbidden) et autorise un operator vérifié', async () => {
    mockCookiesGet.mockReturnValueOnce(undefined);
    await expect(requireOperatorSession('en')).rejects.toThrow('NEXT_REDIRECT');
    expect(mockRedirect).toHaveBeenCalledWith({ href: '/connexion', locale: 'en' });

    mockCookiesGet.mockReturnValueOnce({ value: 'owner-cookie' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      email_verified: true,
      role: 'owner',
    });
    await expect(requireOperatorSession('en')).resolves.toMatchObject({
      status: 'forbidden',
    });

    mockCookiesGet.mockReturnValueOnce({ value: 'op-cookie' });
    mockVerifySessionCookie.mockResolvedValueOnce({
      uid: 'op-1',
      email: 'operateur@portverif.fr',
      email_verified: true,
      role: 'operator',
    });
    await expect(requireOperatorSession('fr')).resolves.toMatchObject({
      status: 'authorized',
      session: { uid: 'op-1', role: 'operator', emailVerified: true },
    });
  });
});
