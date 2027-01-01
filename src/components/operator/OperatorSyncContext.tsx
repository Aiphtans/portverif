'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  getFirebaseDb,
  getFirestorePersistenceMode,
  isFirebaseClientConfigured,
  type FirestorePersistenceMode,
} from '@/lib/firebase/client';
import { listPendingPhotos } from '@/lib/media/offline-photo-queue';
import { syncPendingInspectionPhotos } from '@/lib/media/sync-inspection-photos';

export type OperatorSyncState = 'idle' | 'syncing' | 'error';

interface OperatorSyncContextValue {
  readonly isOnline: boolean;
  readonly pendingCount: number;
  readonly errorCount: number;
  readonly syncState: OperatorSyncState;
  readonly persistenceMode: FirestorePersistenceMode;
  readonly queueVersion: number;
  readonly refreshQueue: () => Promise<void>;
  readonly triggerQueueFlush: (inspectionId?: string) => Promise<void>;
}

const OperatorSyncContext = createContext<OperatorSyncContextValue | null>(null);

export function OperatorSyncProvider({ children }: { readonly children: ReactNode }) {
  const { user, isConfigured } = useAuth();
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [errorCount, setErrorCount] = useState<number>(0);
  const [syncState, setSyncState] = useState<OperatorSyncState>('idle');
  const [persistenceMode, setPersistenceMode] =
    useState<FirestorePersistenceMode>('unknown');
  const [queueVersion, setQueueVersion] = useState<number>(0);

  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const refreshQueue = useCallback(async (): Promise<void> => {
    try {
      const pending = await listPendingPhotos(
        undefined,
        undefined,
        userRef.current?.uid,
      );
      setPendingCount(pending.length);
      setErrorCount(pending.filter((item) => item.status === 'error').length);
      setQueueVersion((prev) => prev + 1);
    } catch {
      setPendingCount(0);
      setErrorCount(0);
    }
  }, []);

  const triggerQueueFlush = useCallback(
    async (inspectionId?: string): Promise<void> => {
      const activeUser = userRef.current;
      if (!isFirebaseClientConfigured() || !activeUser || !activeUser.emailVerified) {
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setIsOnline(false);
        return;
      }

      setSyncState('syncing');
      try {
        const result = await syncPendingInspectionPhotos({ inspectionId });
        const remainingList = await listPendingPhotos(
          undefined,
          undefined,
          activeUser.uid,
        );
        setPendingCount(remainingList.length);
        setErrorCount(remainingList.filter((item) => item.status === 'error').length);
        setQueueVersion((prev) => prev + 1);

        if (result.failed > 0 || remainingList.some((item) => item.status === 'error')) {
          setSyncState('error');
        } else {
          setSyncState('idle');
        }
      } catch {
        setSyncState('error');
        await refreshQueue();
      }
    },
    [refreshQueue],
  );

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    if (
      process.env.NODE_ENV === 'production' &&
      'serviceWorker' in navigator
    ) {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    let active = true;

    const bootstrap = async (): Promise<void> => {
      const pending = await listPendingPhotos(
        undefined,
        undefined,
        userRef.current?.uid,
      ).catch(() => []);
      if (!active) {
        return;
      }

      if (isConfigured) {
        try {
          getFirebaseDb();
          setPersistenceMode(getFirestorePersistenceMode());
        } catch {
          setPersistenceMode('unknown');
        }
      }

      const onlineNow = navigator.onLine;
      setIsOnline(onlineNow);
      setPendingCount(pending.length);
      setErrorCount(pending.filter((item) => item.status === 'error').length);
      setQueueVersion((prev) => prev + 1);

      if (
        onlineNow &&
        pending.length > 0 &&
        userRef.current?.emailVerified === true
      ) {
        await triggerQueueFlush();
      }
    };

    void bootstrap();

    const handleOnline = (): void => {
      setIsOnline(true);
      void triggerQueueFlush();
    };

    const handleOffline = (): void => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isConfigured, triggerQueueFlush]);

  // Lorsqu'un utilisateur vérifié devient disponible après restauration Firebase Auth
  useEffect(() => {
    if (!user?.emailVerified) {
      return;
    }

    if (
      process.env.NODE_ENV === 'production' &&
      'serviceWorker' in navigator
    ) {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }

    let active = true;
    const syncIfPending = async (): Promise<void> => {
      const pending = await listPendingPhotos(
        undefined,
        undefined,
        user.uid,
      ).catch(() => []);
      if (!active || pending.length === 0) {
        return;
      }
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await triggerQueueFlush();
      }
    };

    void syncIfPending();
    return () => {
      active = false;
    };
  }, [triggerQueueFlush, user?.emailVerified, user?.uid]);

  const value = useMemo<OperatorSyncContextValue>(
    () => ({
      isOnline,
      pendingCount,
      errorCount,
      syncState,
      persistenceMode,
      queueVersion,
      refreshQueue,
      triggerQueueFlush,
    }),
    [
      errorCount,
      isOnline,
      pendingCount,
      persistenceMode,
      queueVersion,
      refreshQueue,
      syncState,
      triggerQueueFlush,
    ],
  );

  return (
    <OperatorSyncContext.Provider value={value}>{children}</OperatorSyncContext.Provider>
  );
}

export function useOperatorSync(): OperatorSyncContextValue {
  const ctx = useContext(OperatorSyncContext);
  if (!ctx) {
    throw new Error('useOperatorSync must be used inside <OperatorSyncProvider>.');
  }
  return ctx;
}
