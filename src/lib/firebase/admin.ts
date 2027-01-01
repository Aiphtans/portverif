import 'server-only';
import { applicationDefault, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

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

function isEmulatorMode(): boolean {
  return Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST,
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

export function getAdminApp(): App {
  assertServerOnly();

  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = resolveProjectId();

  if (isEmulatorMode()) {
    return initializeApp({
      projectId: projectId ?? 'demo-portverif',
    });
  }

  return initializeApp({
    credential: applicationDefault(),
    ...(projectId ? { projectId } : {}),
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
