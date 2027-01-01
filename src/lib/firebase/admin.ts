import 'server-only';
import { applicationDefault, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage, type Storage } from 'firebase-admin/storage';

function assertServerOnly(): void {
  if (typeof window !== 'undefined') {
    throw new Error(
      'Le module Firebase Admin (src/lib/firebase/admin.ts) est strictement réservé au serveur.',
    );
  }
}

assertServerOnly();

let adminAuthInstance: Auth | null = null;
let adminDbInstance: Firestore | null = null;
let adminStorageInstance: Storage | null = null;

function isEmulatorMode(): boolean {
  return Boolean(
    process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      process.env.FIREBASE_STORAGE_EMULATOR_HOST,
  );
}

function resolveProjectId(): string | undefined {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    undefined
  );
}

function resolveStorageBucket(projectId: string | undefined): string | undefined {
  const explicitBucket =
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  if (explicitBucket) {
    return explicitBucket;
  }

  const fallbackProject = projectId ?? (isEmulatorMode() ? 'demo-portverif' : undefined);
  return fallbackProject ? `${fallbackProject}.appspot.com` : undefined;
}

export function getAdminApp(): App {
  assertServerOnly();

  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = resolveProjectId();
  const storageBucket = resolveStorageBucket(projectId);

  if (isEmulatorMode()) {
    return initializeApp({
      projectId: projectId ?? 'demo-portverif',
      ...(storageBucket ? { storageBucket } : {}),
    });
  }

  return initializeApp({
    credential: applicationDefault(),
    ...(projectId ? { projectId } : {}),
    ...(storageBucket ? { storageBucket } : {}),
  });
}

export function getAdminAuth(): Auth {
  assertServerOnly();

  if (!adminAuthInstance) {
    adminAuthInstance = getAuth(getAdminApp());
  }

  return adminAuthInstance;
}

export function getAdminDb(): Firestore {
  assertServerOnly();

  if (!adminDbInstance) {
    adminDbInstance = getFirestore(getAdminApp());
  }

  return adminDbInstance;
}

export function getAdminStorage(): Storage {
  assertServerOnly();

  if (!adminStorageInstance) {
    adminStorageInstance = getStorage(getAdminApp());
  }

  return adminStorageInstance;
}
