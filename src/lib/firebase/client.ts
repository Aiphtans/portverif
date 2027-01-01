import { getApp, getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  type Firestore,
} from 'firebase/firestore';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

const EMULATOR_FALLBACK_CONFIG: FirebaseOptions = {
  apiKey: 'demo-portverif-api-key',
  authDomain: 'localhost',
  projectId: 'demo-portverif',
  storageBucket: 'demo-portverif.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:0000000000000000000000',
};

export type FirestorePersistenceMode = 'persistent' | 'memory' | 'unknown';

let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let storageInstance: FirebaseStorage | null = null;
let persistenceMode: FirestorePersistenceMode = 'unknown';

let authEmulatorConnected = false;
let firestoreEmulatorConnected = false;
let storageEmulatorConnected = false;

function shouldUseEmulators(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === 'true'
  );
}

function readPublicFirebaseOptions(): FirebaseOptions {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
}

export function isFirebaseClientConfigured(): boolean {
  if (shouldUseEmulators()) {
    return true;
  }

  const options = readPublicFirebaseOptions();
  return Boolean(
    options.apiKey &&
      options.authDomain &&
      options.projectId &&
      options.storageBucket &&
      options.messagingSenderId &&
      options.appId,
  );
}

function resolveFirebaseOptions(): FirebaseOptions {
  const options = readPublicFirebaseOptions();

  if (
    options.apiKey &&
    options.authDomain &&
    options.projectId &&
    options.storageBucket &&
    options.messagingSenderId &&
    options.appId
  ) {
    return options;
  }

  if (shouldUseEmulators()) {
    return {
      ...EMULATOR_FALLBACK_CONFIG,
      ...(options.projectId ? { projectId: options.projectId } : {}),
    };
  }

  throw new Error(
    'Configuration Firebase client incomplète. Renseignez NEXT_PUBLIC_FIREBASE_* dans .env.local ou activez NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true en développement.',
  );
}

export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) {
    return getApp();
  }

  return initializeApp(resolveFirebaseOptions());
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(getFirebaseApp());
  }

  if (shouldUseEmulators() && !authEmulatorConnected) {
    connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', { disableWarnings: true });
    authEmulatorConnected = true;
  }

  return authInstance;
}

function createFirestoreWithOfflineFallback(app: FirebaseApp): Firestore {
  if (typeof window === 'undefined') {
    persistenceMode = 'unknown';
    return getFirestore(app);
  }

  try {
    const db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
    persistenceMode = 'persistent';
    return db;
  } catch {
    try {
      const memoryDb = initializeFirestore(app, {
        localCache: memoryLocalCache(),
      });
      persistenceMode = 'memory';
      return memoryDb;
    } catch {
      persistenceMode = persistenceMode === 'unknown' ? 'memory' : persistenceMode;
      return getFirestore(app);
    }
  }
}

export function getFirestorePersistenceMode(): FirestorePersistenceMode {
  return persistenceMode;
}

export function getFirebaseDb(): Firestore {
  if (!dbInstance) {
    dbInstance = createFirestoreWithOfflineFallback(getFirebaseApp());
  }

  if (shouldUseEmulators() && !firestoreEmulatorConnected) {
    connectFirestoreEmulator(dbInstance, '127.0.0.1', 8080);
    firestoreEmulatorConnected = true;
  }

  return dbInstance;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!storageInstance) {
    storageInstance = getStorage(getFirebaseApp());
  }

  if (shouldUseEmulators() && !storageEmulatorConnected) {
    connectStorageEmulator(storageInstance, '127.0.0.1', 9199);
    storageEmulatorConnected = true;
  }

  return storageInstance;
}

/**
 * Purge le cache Firestore IndexedDB local lors d'une déconnexion explicite
 * pour éviter la rémanence de données privées sur un terminal partagé.
 */
export async function resetFirestoreClientCacheOnSignOut(): Promise<void> {
  if (typeof window === 'undefined' || !dbInstance) {
    return;
  }

  const currentDb = dbInstance;
  dbInstance = null;
  firestoreEmulatorConnected = false;
  persistenceMode = 'unknown';

  try {
    await terminate(currentDb);
    await clearIndexedDbPersistence(currentDb);
  } catch {
    // Meilleur effort sans bloquer le parcours de déconnexion
  }
}
