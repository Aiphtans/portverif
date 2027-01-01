import { describe, expect, it, vi } from 'vitest';
import {
  calculateResizedDimensions,
  ImageCompressionError,
  MAX_IMAGE_DIMENSION,
  MAX_UPLOAD_BYTES,
  validateCompressedImageResult,
} from '@/lib/media/compress-image';
import {
  createMemoryPhotoQueueStore,
  enqueuePhoto,
  flushQueue,
  listPendingPhotos,
  removePendingPhoto,
} from '@/lib/media/offline-photo-queue';

describe('Pipeline média — redimensionnement et validation <= 5 Mo', () => {
  it('redimensionne à <= 1600 px en conservant le ratio sans agrandir les petites images', () => {
    expect(calculateResizedDimensions(3200, 2400)).toEqual({
      width: MAX_IMAGE_DIMENSION,
      height: 1200,
    });
    expect(calculateResizedDimensions(1800, 3600)).toEqual({
      width: 800,
      height: MAX_IMAGE_DIMENSION,
    });
    expect(calculateResizedDimensions(2400, 2400)).toEqual({
      width: MAX_IMAGE_DIMENSION,
      height: MAX_IMAGE_DIMENSION,
    });
    expect(calculateResizedDimensions(1024, 768)).toEqual({
      width: 1024,
      height: 768,
    });
  });

  it('rejette des dimensions invalides', () => {
    expect(() => calculateResizedDimensions(0, 1000)).toThrow(ImageCompressionError);
    expect(() => calculateResizedDimensions(1000, -50)).toThrow(ImageCompressionError);
  });

  it('valide les limites 5 Mo et les types MIME image/webp et image/jpeg', () => {
    expect(() =>
      validateCompressedImageResult({
        sizeBytes: MAX_UPLOAD_BYTES,
        mimeType: 'image/webp',
      }),
    ).not.toThrow();

    expect(() =>
      validateCompressedImageResult({
        sizeBytes: 1024,
        mimeType: 'image/jpeg',
      }),
    ).not.toThrow();

    expect(() =>
      validateCompressedImageResult({
        sizeBytes: MAX_UPLOAD_BYTES + 1,
        mimeType: 'image/webp',
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'FILE_TOO_LARGE',
      }),
    );

    expect(() =>
      validateCompressedImageResult({
        sizeBytes: 0,
        mimeType: 'image/webp',
      }),
    ).toThrowError(
      expect.objectContaining({
        code: 'DECODE_FAILED',
      }),
    );

    for (const badMime of ['text/html', 'application/pdf', 'image/png']) {
      expect(() =>
        validateCompressedImageResult({
          sizeBytes: 1024,
          mimeType: badMime,
        }),
      ).toThrowError(
        expect.objectContaining({
          code: 'UNSUPPORTED_TYPE',
        }),
      );
    }
  });
});

describe('File photo hors-ligne (offline-photo-queue)', () => {
  it('enfile avec chemin Storage strict, filtre par inspectionId et rejette > 5 Mo', async () => {
    const store = createMemoryPhotoQueueStore();

    const smallBlob = new Blob([new Uint8Array(2048)], { type: 'image/webp' });
    const oversizedBlob = new Blob([new Uint8Array(MAX_UPLOAD_BYTES + 1)], {
      type: 'image/webp',
    });

    await expect(
      enqueuePhoto(
        {
          id: 'too-big',
          inspectionId: 'insp-1',
          ownerId: 'owner-1',
          boatId: 'boat-1',
          mimeType: 'image/webp',
          width: 1600,
          height: 1200,
          blob: oversizedBlob,
        },
        store,
      ),
    ).rejects.toThrow(ImageCompressionError);

    const r2 = await enqueuePhoto(
      {
        id: 'photo-b',
        inspectionId: 'insp-1',
        ownerId: 'owner-1',
        boatId: 'boat-1',
        category: 'mooringLines',
        caption: 'Amarre avant',
        takenAt: 2000,
        mimeType: 'image/webp',
        width: 1600,
        height: 1200,
        blob: smallBlob,
      },
      store,
    );

    const r1 = await enqueuePhoto(
      {
        id: 'photo-a',
        inspectionId: 'insp-1',
        ownerId: 'owner-1',
        boatId: 'boat-1',
        category: 'bilge',
        takenAt: 1000,
        mimeType: 'image/jpeg',
        width: 1200,
        height: 900,
        blob: new Blob([new Uint8Array(1024)], { type: 'image/jpeg' }),
      },
      store,
    );

    await enqueuePhoto(
      {
        id: 'photo-other',
        inspectionId: 'insp-2',
        ownerId: 'owner-2',
        boatId: 'boat-2',
        takenAt: 500,
        mimeType: 'image/webp',
        width: 800,
        height: 600,
        blob: smallBlob,
      },
      store,
    );

    expect(r2.storagePath).toBe('inspections/owner-1/boat-1/insp-1/photo-b.webp');
    expect(r1.storagePath).toBe('inspections/owner-1/boat-1/insp-1/photo-a.jpg');

    const insp1Pending = await listPendingPhotos('insp-1', store);
    expect(insp1Pending.map((item) => item.id)).toEqual(['photo-a', 'photo-b']);

    await removePendingPhoto('photo-other', store);
    expect(await listPendingPhotos('insp-2', store)).toHaveLength(0);
  });

  it('synchronise séquentiellement, conserve les échecs et évite un double upload Storage au retry', async () => {
    const store = createMemoryPhotoQueueStore();
    const blob = new Blob([new Uint8Array(1024)], { type: 'image/webp' });

    await enqueuePhoto(
      {
        id: 'p1',
        inspectionId: 'insp-1',
        ownerId: 'owner-1',
        boatId: 'boat-1',
        takenAt: 100,
        mimeType: 'image/webp',
        width: 1000,
        height: 800,
        blob,
      },
      store,
    );

    await enqueuePhoto(
      {
        id: 'p2',
        inspectionId: 'insp-1',
        ownerId: 'owner-1',
        boatId: 'boat-1',
        takenAt: 200,
        mimeType: 'image/webp',
        width: 1000,
        height: 800,
        blob,
      },
      store,
    );

    const callOrder: string[] = [];
    const uploadPhoto = vi.fn(async (record: { readonly id: string }) => {
      callOrder.push(`upload:${record.id}`);
      if (record.id === 'p1') {
        throw new Error('network-down');
      }
    });

    let p2AttachAttempts = 0;
    const onUploaded = vi.fn(async (record: { readonly id: string }) => {
      callOrder.push(`attach:${record.id}`);
      if (record.id === 'p2') {
        p2AttachAttempts += 1;
        if (p2AttachAttempts === 1) {
          throw new Error('firestore-timeout');
        }
      }
    });

    // 1re passe : p1 échoue à uploadPhoto ; p2 réussit uploadPhoto mais échoue à onUploaded
    const firstPass = await flushQueue({
      inspectionId: 'insp-1',
      store,
      uploadPhoto,
      onUploaded,
    });

    expect(firstPass).toEqual({ uploaded: 0, failed: 2, remaining: 2 });
    expect(callOrder).toEqual(['upload:p1', 'upload:p2', 'attach:p2']);

    const afterFirstPass = await listPendingPhotos('insp-1', store);
    expect(afterFirstPass[0]?.status).toBe('error');
    expect(afterFirstPass[0]?.retryCount).toBe(1);
    expect(afterFirstPass[0]?.uploadedToStorage).toBe(false);
    expect(afterFirstPass[1]?.status).toBe('error');
    expect(afterFirstPass[1]?.retryCount).toBe(1);
    expect(afterFirstPass[1]?.uploadedToStorage).toBe(true);

    // 2e passe (retry) : p1 uploade + attache ; p2 NE ré-uploade PAS vers Storage et attache directement
    uploadPhoto.mockImplementation(async (record: { readonly id: string }) => {
      callOrder.push(`retry-upload:${record.id}`);
    });

    const secondPass = await flushQueue({
      inspectionId: 'insp-1',
      store,
      uploadPhoto,
      onUploaded,
    });

    expect(secondPass).toEqual({ uploaded: 2, failed: 0, remaining: 0 });
    expect(callOrder).toEqual([
      'upload:p1',
      'upload:p2',
      'attach:p2',
      'retry-upload:p1',
      'attach:p1',
      'attach:p2',
    ]);
    expect(await listPendingPhotos('insp-1', store)).toHaveLength(0);
  });

  it('respecte excludeIds et onItemFailed pour éviter toute boucle infinie en drain-loop', async () => {
    const store = createMemoryPhotoQueueStore();
    const blob = new Blob([new Uint8Array(1024)], { type: 'image/webp' });

    await enqueuePhoto(
      {
        id: 'fail-1',
        inspectionId: 'insp-1',
        ownerId: 'owner-1',
        boatId: 'boat-1',
        takenAt: 100,
        mimeType: 'image/webp',
        width: 800,
        height: 600,
        blob,
      },
      store,
    );
    await enqueuePhoto(
      {
        id: 'fresh-2',
        inspectionId: 'insp-2',
        ownerId: 'owner-2',
        boatId: 'boat-2',
        takenAt: 200,
        mimeType: 'image/webp',
        width: 800,
        height: 600,
        blob,
      },
      store,
    );

    const failedIds = new Set<string>();
    const uploadedOrder: string[] = [];

    const first = await flushQueue({
      store,
      excludeIds: failedIds,
      uploadPhoto: async (record) => {
        uploadedOrder.push(record.id);
        if (record.id === 'fail-1') {
          throw new Error('offline');
        }
      },
      onItemFailed: (record) => {
        failedIds.add(record.id);
      },
    });

    expect(first).toEqual({ uploaded: 1, failed: 1, remaining: 1 });
    expect([...failedIds]).toEqual(['fail-1']);

    // Rescan avec excludeIds ne retente pas 'fail-1' dans la même boucle
    const rescan = await flushQueue({
      store,
      excludeIds: failedIds,
      uploadPhoto: async (record) => {
        uploadedOrder.push(`rescan:${record.id}`);
      },
    });

    expect(rescan).toEqual({ uploaded: 0, failed: 0, remaining: 1 });
    expect(uploadedOrder).toEqual(['fail-1', 'fresh-2']);
  });
});
