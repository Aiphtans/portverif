import {
  doc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  type Firestore,
} from 'firebase/firestore';
import { getMetadata, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import {
  getFirebaseAuth,
  getFirebaseDb,
  getFirebaseStorage,
  isFirebaseClientConfigured,
} from '@/lib/firebase/client';
import { MAX_INSPECTION_PHOTOS } from '@/lib/inspections/checklist';
import {
  flushQueue,
  listPendingPhotos,
  type FlushQueueResult,
  type PhotoQueueStore,
  type QueuedPhotoRecord,
} from '@/lib/media/offline-photo-queue';
import { COLLECTIONS, type Inspection, type InspectionPhoto } from '@/types/domain';

let activeLoopPromise: Promise<FlushQueueResult> | null = null;
let rescanRequested = false;
const requestedInspectionTargets = new Set<string | undefined>();

function extractStorageErrorCode(err: unknown): string | null {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { readonly code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

async function uploadPhotoToStorage(
  storage: FirebaseStorage,
  record: QueuedPhotoRecord,
): Promise<void> {
  const storageRef = ref(storage, record.storagePath);
  try {
    await uploadBytes(storageRef, record.blob, {
      contentType: record.mimeType,
      customMetadata: {
        takenAt: String(record.takenAt),
        category: record.category,
      },
    });
  } catch (err) {
    // Si l'ACK client d'un upload précédent a été perdu, l'objet existe déjà
    // et `storage.rules` bloque la ré-écriture (resource == null) pour un opérateur.
    if (extractStorageErrorCode(err) === 'storage/unauthorized') {
      try {
        const metadata = await getMetadata(storageRef);
        if (
          metadata.size === record.sizeBytes &&
          metadata.contentType === record.mimeType
        ) {
          return;
        }
      } catch {
        // Relance l'erreur Storage d'origine si inaccessible ou absent
      }
    }
    throw err;
  }
}

async function attachUploadedPhotoToInspection(
  db: Firestore,
  record: QueuedPhotoRecord,
): Promise<void> {
  const inspectionRef = doc(db, COLLECTIONS.inspections, record.inspectionId);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(inspectionRef);
    if (!snap.exists()) {
      throw new Error('INSPECTION_NOT_FOUND');
    }

    const data = snap.data() as Partial<Inspection>;
    if (data.status !== 'draft') {
      throw new Error('INSPECTION_NOT_DRAFT');
    }

    const existingPhotos = Array.isArray(data.photos) ? data.photos : [];
    if (existingPhotos.some((photo) => photo.storagePath === record.storagePath)) {
      return;
    }

    if (existingPhotos.length >= MAX_INSPECTION_PHOTOS) {
      throw new Error('MAX_PHOTOS_REACHED');
    }

    const newPhoto: InspectionPhoto = {
      storagePath: record.storagePath,
      category: record.category,
      ...(record.caption ? { caption: record.caption } : {}),
      takenAt: Timestamp.fromMillis(record.takenAt),
      width: record.width,
      height: record.height,
    };

    tx.update(inspectionRef, {
      photos: [...existingPhotos, newPhoto],
      updatedAt: serverTimestamp(),
    });
  });
}

export async function waitForActivePhotoSync(): Promise<void> {
  if (activeLoopPromise) {
    await activeLoopPromise.catch(() => undefined);
  }
}

export async function syncPendingInspectionPhotos(options?: {
  readonly inspectionId?: string;
  readonly store?: PhotoQueueStore;
}): Promise<FlushQueueResult> {
  if (!isFirebaseClientConfigured()) {
    return { uploaded: 0, failed: 0, remaining: 0 };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { uploaded: 0, failed: 0, remaining: 0 };
  }

  const auth = getFirebaseAuth();
  if (!auth.currentUser) {
    return { uploaded: 0, failed: 0, remaining: 0 };
  }

  requestedInspectionTargets.add(options?.inspectionId);

  if (activeLoopPromise) {
    rescanRequested = true;
    return activeLoopPromise;
  }

  const operatorUid = auth.currentUser.uid;
  const db = getFirebaseDb();
  const storage = getFirebaseStorage();
  const store = options?.store;

  const drainLoop = async (): Promise<FlushQueueResult> => {
    const failedIdsInCycle = new Set<string>();
    let totalUploaded = 0;

    try {
      do {
        rescanRequested = false;
        const targetsSnapshot = [...requestedInspectionTargets];
        requestedInspectionTargets.clear();

        const shouldDrainAll =
          targetsSnapshot.length === 0 || targetsSnapshot.includes(undefined);

        if (shouldDrainAll) {
          const passResult = await flushQueue({
            operatorUid,
            store,
            excludeIds: failedIdsInCycle,
            uploadPhoto: async (record) => uploadPhotoToStorage(storage, record),
            onUploaded: async (record) => attachUploadedPhotoToInspection(db, record),
            onItemFailed: (record) => {
              failedIdsInCycle.add(record.id);
            },
          });
          totalUploaded += passResult.uploaded;
        } else {
          for (const targetInspectionId of targetsSnapshot) {
            const passResult = await flushQueue({
              inspectionId: targetInspectionId,
              operatorUid,
              store,
              excludeIds: failedIdsInCycle,
              uploadPhoto: async (record) => uploadPhotoToStorage(storage, record),
              onUploaded: async (record) => attachUploadedPhotoToInspection(db, record),
              onItemFailed: (record) => {
                failedIdsInCycle.add(record.id);
              },
            });
            totalUploaded += passResult.uploaded;
          }
        }

        // Vérifie si de nouvelles photos non encore tentées sont apparues pendant l'envoi
        const nextPending = await listPendingPhotos(undefined, store, operatorUid);
        const hasFreshPending = nextPending.some(
          (record) => !failedIdsInCycle.has(record.id),
        );
        if (hasFreshPending) {
          rescanRequested = true;
          requestedInspectionTargets.add(undefined);
        }
      } while (rescanRequested || requestedInspectionTargets.size > 0);
    } finally {
      activeLoopPromise = null;
      requestedInspectionTargets.clear();
      rescanRequested = false;
    }

    const remainingList = await listPendingPhotos(
      options?.inspectionId,
      store,
      operatorUid,
    );
    return {
      uploaded: totalUploaded,
      failed: failedIdsInCycle.size,
      remaining: remainingList.length,
    };
  };

  activeLoopPromise = drainLoop();
  return activeLoopPromise;
}
