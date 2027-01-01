import {
  buildInspectionPhotoStoragePath,
  type InspectionPhotoCategory,
} from '@/lib/inspections/checklist';
import {
  validateCompressedImageResult,
  type SupportedUploadMimeType,
} from '@/lib/media/compress-image';

export const PHOTO_QUEUE_DB_NAME = 'portverif-photo-queue';
export const PHOTO_QUEUE_STORE_NAME = 'pending_photos';
const PHOTO_QUEUE_DB_VERSION = 1;
const MAX_CAPTION_LENGTH = 240;

export type PhotoQueueStatus = 'pending' | 'uploading' | 'error';

export interface QueuedPhotoRecord {
  readonly id: string;
  readonly operatorUid?: string;
  readonly inspectionId: string;
  readonly ownerId: string;
  readonly boatId: string;
  readonly category: InspectionPhotoCategory;
  readonly caption?: string;
  readonly takenAt: number;
  readonly storagePath: string;
  readonly mimeType: SupportedUploadMimeType;
  readonly width: number;
  readonly height: number;
  readonly sizeBytes: number;
  readonly blob: Blob;
  readonly status: PhotoQueueStatus;
  readonly retryCount: number;
  readonly uploadedToStorage?: boolean;
  readonly lastError?: string;
}

export interface EnqueuePhotoInput {
  readonly id?: string;
  readonly operatorUid?: string;
  readonly inspectionId: string;
  readonly ownerId: string;
  readonly boatId: string;
  readonly category?: InspectionPhotoCategory;
  readonly caption?: string;
  readonly takenAt?: number;
  readonly mimeType: SupportedUploadMimeType;
  readonly width: number;
  readonly height: number;
  readonly blob: Blob;
}

export interface PhotoQueueStore {
  put(record: QueuedPhotoRecord): Promise<void>;
  get(id: string): Promise<QueuedPhotoRecord | undefined>;
  getAll(inspectionId?: string): Promise<readonly QueuedPhotoRecord[]>;
  delete(id: string): Promise<void>;
}

function generatePhotoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const randomSuffix = Math.floor(Math.random() * 1_000_000_000).toString(36);
  return `photo-${Date.now().toString(36)}-${randomSuffix}`;
}

function toSafeQueueErrorMessage(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { readonly code?: unknown }).code;
    if (typeof code === 'string' && code.length > 0) {
      return code.slice(0, 120);
    }
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message.trim().slice(0, 160);
  }
  return 'UPLOAD_ERROR';
}

function sortRecordsAscending(records: readonly QueuedPhotoRecord[]): QueuedPhotoRecord[] {
  return [...records].sort((a, b) => {
    if (a.takenAt !== b.takenAt) {
      return a.takenAt - b.takenAt;
    }
    return a.id.localeCompare(b.id);
  });
}

export function createMemoryPhotoQueueStore(): PhotoQueueStore {
  const items = new Map<string, QueuedPhotoRecord>();

  return {
    async put(record) {
      items.set(record.id, record);
    },
    async get(id) {
      return items.get(id);
    },
    async getAll(inspectionId) {
      const all = [...items.values()];
      const filtered = inspectionId
        ? all.filter((item) => item.inspectionId === inspectionId)
        : all;
      return sortRecordsAscending(filtered);
    },
    async delete(id) {
      items.delete(id);
    },
  };
}

function openPhotoQueueDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(
      new Error('IndexedDB indisponible pour la file photo hors-ligne.'),
    );
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PHOTO_QUEUE_DB_NAME, PHOTO_QUEUE_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PHOTO_QUEUE_STORE_NAME)) {
        const objectStore = db.createObjectStore(PHOTO_QUEUE_STORE_NAME, {
          keyPath: 'id',
        });
        objectStore.createIndex('by_inspection', 'inspectionId', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Impossible d'ouvrir IndexedDB."));
  });
}

function createIndexedDbPhotoQueueStore(): PhotoQueueStore {
  const runTransaction = async <T>(
    mode: IDBTransactionMode,
    executor: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> => {
    const db = await openPhotoQueueDatabase();
    return new Promise<T>((resolve, reject) => {
      try {
        const tx = db.transaction(PHOTO_QUEUE_STORE_NAME, mode);
        const objectStore = tx.objectStore(PHOTO_QUEUE_STORE_NAME);
        const request = executor(objectStore);
        let resolvedValue: T | undefined;

        request.onsuccess = () => {
          resolvedValue = request.result;
        };
        request.onerror = () => {
          reject(request.error ?? new Error('Erreur IndexedDB sur la file photo.'));
        };
        tx.oncomplete = () => {
          db.close();
          resolve(resolvedValue as T);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('Transaction IndexedDB annulée.'));
        };
      } catch (err) {
        db.close();
        reject(err instanceof Error ? err : new Error('Erreur transaction IndexedDB.'));
      }
    });
  };

  return {
    async put(record) {
      await runTransaction('readwrite', (store) => store.put(record));
    },
    async get(id) {
      const result = await runTransaction<QueuedPhotoRecord | undefined>(
        'readonly',
        (store) => store.get(id) as IDBRequest<QueuedPhotoRecord | undefined>,
      );
      return result;
    },
    async getAll(inspectionId) {
      if (inspectionId) {
        const rows = await runTransaction<QueuedPhotoRecord[]>('readonly', (store) => {
          const index = store.index('by_inspection');
          return index.getAll(inspectionId) as IDBRequest<QueuedPhotoRecord[]>;
        });
        return sortRecordsAscending(rows);
      }

      const all = await runTransaction<QueuedPhotoRecord[]>(
        'readonly',
        (store) => store.getAll() as IDBRequest<QueuedPhotoRecord[]>,
      );
      return sortRecordsAscending(all);
    },
    async delete(id) {
      await runTransaction('readwrite', (store) => store.delete(id));
    },
  };
}

let defaultIndexedDbStore: PhotoQueueStore | null = null;

function resolveStore(store?: PhotoQueueStore): PhotoQueueStore {
  if (store) {
    return store;
  }
  if (!defaultIndexedDbStore) {
    defaultIndexedDbStore = createIndexedDbPhotoQueueStore();
  }
  return defaultIndexedDbStore;
}

export async function enqueuePhoto(
  input: EnqueuePhotoInput,
  store?: PhotoQueueStore,
): Promise<QueuedPhotoRecord> {
  validateCompressedImageResult({
    sizeBytes: input.blob.size,
    mimeType: input.mimeType,
  });

  const photoId = input.id?.trim() || generatePhotoId();
  const storagePath = buildInspectionPhotoStoragePath({
    ownerId: input.ownerId,
    boatId: input.boatId,
    inspectionId: input.inspectionId,
    photoId,
    mimeType: input.mimeType,
  });

  const trimmedCaption = input.caption?.trim() ?? '';
  const record: QueuedPhotoRecord = {
    id: photoId,
    ...(input.operatorUid ? { operatorUid: input.operatorUid } : {}),
    inspectionId: input.inspectionId,
    ownerId: input.ownerId,
    boatId: input.boatId,
    category: input.category ?? 'general',
    ...(trimmedCaption.length > 0
      ? { caption: trimmedCaption.slice(0, MAX_CAPTION_LENGTH) }
      : {}),
    takenAt: input.takenAt ?? Date.now(),
    storagePath,
    mimeType: input.mimeType,
    width: input.width,
    height: input.height,
    sizeBytes: input.blob.size,
    blob: input.blob,
    status: 'pending',
    retryCount: 0,
    uploadedToStorage: false,
  };

  await resolveStore(store).put(record);
  return record;
}

function filterByOperator(
  records: readonly QueuedPhotoRecord[],
  operatorUid?: string,
): readonly QueuedPhotoRecord[] {
  if (!operatorUid) {
    return records;
  }
  return records.filter(
    (record) => record.operatorUid === undefined || record.operatorUid === operatorUid,
  );
}

export async function listPendingPhotos(
  inspectionId?: string,
  store?: PhotoQueueStore,
  operatorUid?: string,
): Promise<readonly QueuedPhotoRecord[]> {
  const records = await resolveStore(store).getAll(inspectionId);
  return filterByOperator(records, operatorUid);
}

export async function removePendingPhoto(
  photoId: string,
  store?: PhotoQueueStore,
): Promise<void> {
  await resolveStore(store).delete(photoId);
}

export interface FlushQueueProgress {
  readonly completed: number;
  readonly total: number;
  readonly currentRecord: QueuedPhotoRecord;
}

export interface FlushQueueOptions {
  readonly inspectionId?: string;
  readonly operatorUid?: string;
  readonly store?: PhotoQueueStore;
  readonly excludeIds?: ReadonlySet<string>;
  readonly uploadPhoto: (record: QueuedPhotoRecord) => Promise<void>;
  readonly onUploaded?: (record: QueuedPhotoRecord) => Promise<void>;
  readonly onProgress?: (progress: FlushQueueProgress) => void;
  readonly onItemFailed?: (record: QueuedPhotoRecord) => void;
}

export interface FlushQueueResult {
  readonly uploaded: number;
  readonly failed: number;
  readonly remaining: number;
}

export async function flushQueue(
  options: FlushQueueOptions,
): Promise<FlushQueueResult> {
  const queueStore = resolveStore(options.store);
  const allPending = filterByOperator(
    await queueStore.getAll(options.inspectionId),
    options.operatorUid,
  );
  const pending = options.excludeIds
    ? allPending.filter((record) => !options.excludeIds?.has(record.id))
    : allPending;

  let uploaded = 0;
  let failed = 0;

  for (let index = 0; index < pending.length; index += 1) {
    const original = pending[index];
    if (!original) {
      continue;
    }

    const uploadingRecord: QueuedPhotoRecord = {
      ...original,
      status: 'uploading',
    };
    await queueStore.put(uploadingRecord);
    options.onProgress?.({
      completed: index,
      total: pending.length,
      currentRecord: uploadingRecord,
    });

    let storedRecord = uploadingRecord;
    try {
      if (!storedRecord.uploadedToStorage) {
        await options.uploadPhoto(storedRecord);
        storedRecord = {
          ...storedRecord,
          uploadedToStorage: true,
        };
        await queueStore.put(storedRecord);
      }

      if (options.onUploaded) {
        await options.onUploaded(storedRecord);
      }

      await queueStore.delete(storedRecord.id);
      uploaded += 1;
    } catch (err) {
      failed += 1;
      const failedRecord: QueuedPhotoRecord = {
        ...storedRecord,
        status: 'error',
        retryCount: storedRecord.retryCount + 1,
        lastError: toSafeQueueErrorMessage(err),
      };
      await queueStore.put(failedRecord);
      options.onItemFailed?.(failedRecord);
    }
  }

  const remainingList = filterByOperator(
    await queueStore.getAll(options.inspectionId),
    options.operatorUid,
  );
  return {
    uploaded,
    failed,
    remaining: remainingList.length,
  };
}
