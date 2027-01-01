import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockGetServerSession,
  mockInspectionGet,
  mockGetAdminDb,
  mockFileGetMetadata,
  mockFileDownload,
  mockBucketFile,
  mockGetAdminStorage,
} = vi.hoisted(() => {
  const getServerSession = vi.fn();
  const inspectionGet = vi.fn();
  const docFn = vi.fn(() => ({ get: inspectionGet }));
  const collectionFn = vi.fn(() => ({ doc: docFn }));
  const getAdminDb = vi.fn(() => ({ collection: collectionFn }));

  const fileGetMetadata = vi.fn();
  const fileDownload = vi.fn();
  const bucketFile = vi.fn(() => ({
    getMetadata: fileGetMetadata,
    download: fileDownload,
  }));
  const getAdminStorage = vi.fn(() => ({
    bucket: () => ({ file: bucketFile }),
  }));

  return {
    mockGetServerSession: getServerSession,
    mockInspectionGet: inspectionGet,
    mockGetAdminDb: getAdminDb,
    mockFileGetMetadata: fileGetMetadata,
    mockFileDownload: fileDownload,
    mockBucketFile: bucketFile,
    mockGetAdminStorage: getAdminStorage,
  };
});

vi.mock('server-only', () => ({}));

vi.mock('@/lib/auth/server-guards', () => ({
  getServerSession: mockGetServerSession,
}));

vi.mock('@/lib/firebase/admin', () => ({
  getAdminDb: mockGetAdminDb,
  getAdminStorage: mockGetAdminStorage,
}));

import { GET } from '@/app/api/inspections/[inspectionId]/photos/[photoIndex]/route';

function makeContext(inspectionId: string, photoIndex: string) {
  return {
    params: Promise.resolve({ inspectionId, photoIndex }),
  };
}

describe('API GET /api/inspections/[inspectionId]/photos/[photoIndex]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('refuse un utilisateur non connecté (401) ou sans email vérifié (403)', async () => {
    mockGetServerSession.mockResolvedValueOnce(null);
    const unauthRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-1/photos/0'),
      makeContext('insp-1', '0'),
    );
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.headers.get('Cache-Control')).toBe('no-store');

    mockGetServerSession.mockResolvedValueOnce({
      uid: 'owner-unverified',
      email: 'u@exemple.fr',
      emailVerified: false,
      role: 'owner',
    });
    const unverifiedRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-1/photos/0'),
      makeContext('insp-1', '0'),
    );
    expect(unverifiedRes.status).toBe(403);
    expect(mockInspectionGet).not.toHaveBeenCalled();
  });

  it('rejette les paramètres invalides (400)', async () => {
    mockGetServerSession.mockResolvedValue({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });

    const badId = await GET(
      new Request('http://localhost:3000/api/inspections/bad$id/photos/0'),
      makeContext('bad$id', '0'),
    );
    expect(badId.status).toBe(400);

    const badIndex = await GET(
      new Request('http://localhost:3000/api/inspections/insp-1/photos/99'),
      makeContext('insp-1', '99'),
    );
    expect(badIndex.status).toBe(400);
    expect(mockInspectionGet).not.toHaveBeenCalled();
  });

  it('bloque anti-IDOR (autre owner) et anti-brouillon (draft/archived) avec HTTP 403', async () => {
    mockGetServerSession.mockResolvedValue({
      uid: 'owner-2',
      email: 'owner2@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });
    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'published',
        photos: [
          { storagePath: 'inspections/owner-1/boat-1/insp-pub/p1.webp' },
        ],
      }),
    });

    const idorRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );
    expect(idorRes.status).toBe(403);
    expect(mockBucketFile).not.toHaveBeenCalled();

    // Propriétaire légitime mais rapport toujours en brouillon
    mockGetServerSession.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });
    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'draft',
        photos: [
          { storagePath: 'inspections/owner-1/boat-1/insp-draft/p1.webp' },
        ],
      }),
    });

    const draftRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-draft/photos/0'),
      makeContext('insp-draft', '0'),
    );
    expect(draftRes.status).toBe(403);
    expect(mockBucketFile).not.toHaveBeenCalled();
  });

  it('rejette un chemin Storage non conforme (403) ou un type MIME non image (415)', async () => {
    mockGetServerSession.mockResolvedValue({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });

    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'published',
        photos: [{ storagePath: 'inspections/owner-2/boat-1/insp-pub/p1.webp' }],
      }),
    });

    const badPathRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );
    expect(badPathRes.status).toBe(403);
    expect(mockBucketFile).not.toHaveBeenCalled();

    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'published',
        photos: [{ storagePath: 'inspections/owner-1/boat-1/insp-pub/p1.webp' }],
      }),
    });
    mockFileGetMetadata.mockResolvedValueOnce([{ contentType: 'text/html' }]);

    const badMimeRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );
    expect(badMimeRes.status).toBe(415);
    expect(mockFileDownload).not.toHaveBeenCalled();
  });

  it('sert la photo (200) au propriétaire vérifié sur un rapport publié avec en-têtes sécurisés', async () => {
    mockGetServerSession.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });
    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'published',
        photos: [
          { storagePath: 'inspections/owner-1/boat-1/insp-pub/amarre.webp' },
        ],
      }),
    });
    mockFileGetMetadata.mockResolvedValueOnce([{ contentType: 'image/webp' }]);
    const bytes = Uint8Array.from([0x52, 0x49, 0x46, 0x46]);
    mockFileDownload.mockResolvedValueOnce([Buffer.from(bytes)]);

    const res = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );

    expect(res.status).toBe(200);
    expect(mockBucketFile).toHaveBeenCalledWith(
      'inspections/owner-1/boat-1/insp-pub/amarre.webp',
    );
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Cache-Control')).toBe(
      'private, max-age=300, no-transform',
    );
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const body = new Uint8Array(await res.arrayBuffer());
    expect(body).toEqual(bytes);
  });

  it('renvoie 404 proprement lorsque le fichier Storage est absent', async () => {
    mockGetServerSession.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });
    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'published',
        photos: [
          { storagePath: 'inspections/owner-1/boat-1/insp-pub/missing.webp' },
        ],
      }),
    });
    mockFileGetMetadata.mockRejectedValueOnce(
      Object.assign(new Error('No such object'), { code: 404 }),
    );

    const res = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );

    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('renvoie 404 si le document inspection ou l’index photo est introuvable, et 403 sur archived', async () => {
    mockGetServerSession.mockResolvedValue({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });

    mockInspectionGet.mockResolvedValueOnce({ exists: false });
    const missingDocRes = await GET(
      new Request('http://localhost:3000/api/inspections/missing/photos/0'),
      makeContext('missing', '0'),
    );
    expect(missingDocRes.status).toBe(404);

    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'published',
        photos: [],
      }),
    });
    const outOfBoundsRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );
    expect(outOfBoundsRes.status).toBe(404);

    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'archived',
        photos: [
          { storagePath: 'inspections/owner-1/boat-1/insp-arch/p1.webp' },
        ],
      }),
    });
    const archivedRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-arch/photos/0'),
      makeContext('insp-arch', '0'),
    );
    expect(archivedRes.status).toBe(403);
  });

  it('autorise un opérateur sur un brouillon et gère octet-stream, objet > 5 Mo (413) et erreur 500', async () => {
    mockGetServerSession.mockResolvedValueOnce({
      uid: 'op-1',
      email: 'operateur@portverif.fr',
      emailVerified: true,
      role: 'operator',
    });
    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'draft',
        photos: [
          { storagePath: 'inspections/owner-1/boat-1/insp-draft/p1.jpg' },
        ],
      }),
    });
    mockFileGetMetadata.mockResolvedValueOnce([
      { contentType: 'application/octet-stream', size: '1024' },
    ]);
    mockFileDownload.mockResolvedValueOnce([Buffer.from([0xff, 0xd8, 0xff])]);

    const opRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-draft/photos/0'),
      makeContext('insp-draft', '0'),
    );
    expect(opRes.status).toBe(200);
    expect(opRes.headers.get('Content-Type')).toBe('image/jpeg');

    mockGetServerSession.mockResolvedValueOnce({
      uid: 'owner-1',
      email: 'owner1@exemple.fr',
      emailVerified: true,
      role: 'owner',
    });
    mockInspectionGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        status: 'published',
        photos: [
          { storagePath: 'inspections/owner-1/boat-1/insp-pub/huge.webp' },
        ],
      }),
    });
    mockFileGetMetadata.mockResolvedValueOnce([
      { contentType: 'image/webp', size: String(5 * 1024 * 1024 + 1) },
    ]);

    const oversizedRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );
    expect(oversizedRes.status).toBe(413);
    expect(mockFileDownload).toHaveBeenCalledTimes(1);

    mockGetServerSession.mockRejectedValueOnce(new Error('Admin unavailable'));
    const errRes = await GET(
      new Request('http://localhost:3000/api/inspections/insp-pub/photos/0'),
      makeContext('insp-pub', '0'),
    );
    expect(errRes.status).toBe(500);
    expect(errRes.headers.get('Cache-Control')).toBe('no-store');
  });
});
