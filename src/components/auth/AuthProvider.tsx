'use client';

import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { useLocale } from 'next-intl';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useRouter } from '@/i18n/navigation';
import {
  getFirebaseAuth,
  isFirebaseClientConfigured,
  resetFirestoreClientCacheOnSignOut,
} from '@/lib/firebase/client';

export interface SignOutResult {
  readonly ok: boolean;
}

interface AuthContextValue {
  readonly user: User | null;
  readonly loading: boolean;
  readonly isConfigured: boolean;
  readonly signOutAll: () => Promise<SignOutResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const configured = useMemo(() => isFirebaseClientConfigured(), []);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(configured);
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    if (!configured) {
      return;
    }

    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });

    return () => {
      unsubscribe();
    };
  }, [configured]);

  const signOutAll = useCallback(async (): Promise<SignOutResult> => {
    let serverSignedOut = false;

    try {
      const response = await fetch('/api/auth/session', { method: 'DELETE' });
      serverSignedOut = response.ok;
    } catch {
      serverSignedOut = false;
    }

    if (configured) {
      try {
        await signOut(getFirebaseAuth());
      } catch {
        // Ne pas bloquer la gestion de sortie si le client est déjà déconnecté
      }
      await resetFirestoreClientCacheOnSignOut();
    }

    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      navigator.serviceWorker.controller
    ) {
      try {
        navigator.serviceWorker.controller.postMessage({ type: 'SIGN_OUT' });
      } catch {
        // Aucun impact si le Service Worker est absent ou indisponible
      }
    }

    if (!serverSignedOut) {
      return { ok: false };
    }

    router.replace('/connexion', { locale });
    router.refresh();
    return { ok: true };
  }, [configured, locale, router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isConfigured: configured,
      signOutAll,
    }),
    [configured, loading, signOutAll, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
