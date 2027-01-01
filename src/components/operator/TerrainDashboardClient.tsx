'use client';

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { BoatDetailClient } from '@/components/operator/BoatDetailClient';
import { InspectionEditorClient } from '@/components/operator/InspectionEditorClient';
import { OperatorSessionExpiredView } from '@/components/operator/OperatorSessionExpiredView';
import { useOperatorSync } from '@/components/operator/OperatorSyncContext';
import {
  formatFirestoreDateTime,
  getPortDisplayName,
  OVERALL_STATUS_BADGE_CLASSES,
  parseBoatDocument,
  parseInspectionDocument,
} from '@/components/operator/operator-helpers';
import { getAllPorts, type PortSlug } from '@/data/ports';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getFirebaseDb, isFirebaseClientConfigured } from '@/lib/firebase/client';
import { listPendingPhotos } from '@/lib/media/offline-photo-queue';
import { COLLECTIONS, type Boat, type Inspection, type WithId } from '@/types/domain';

const PAGE_SIZE = 20;

interface TerrainDashboardClientProps {
  readonly operatorUid: string;
  readonly operatorRole: 'admin' | 'operator';
}

type OfflineInPlaceView =
  | { readonly kind: 'boat'; readonly id: string }
  | { readonly kind: 'inspection'; readonly id: string };

export function TerrainDashboardClient({
  operatorUid,
  operatorRole,
}: TerrainDashboardClientProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('terrain');
  const { user, loading: authLoading, isConfigured } = useAuth();
  const { isOnline, queueVersion } = useOperatorSync();

  const ports = getAllPorts(locale);

  const [selectedPort, setSelectedPort] = useState<'all' | PortSlug>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [inPlaceView, setInPlaceView] = useState<OfflineInPlaceView | null>(null);

  const [drafts, setDrafts] = useState<readonly WithId<Inspection>[]>([]);
  const [loadedDraftsUid, setLoadedDraftsUid] = useState<string | null>(null);
  const [pendingCountByInspection, setPendingCountByInspection] = useState<
    Readonly<Record<string, number>>
  >({});

  const [boats, setBoats] = useState<readonly WithId<Boat>[]>([]);
  const [lastBoatDoc, setLastBoatDoc] = useState<QueryDocumentSnapshot | null>(null);
  const [hasMoreBoats, setHasMoreBoats] = useState<boolean>(false);
  const [loadedBoatsRequestKey, setLoadedBoatsRequestKey] = useState<string | null>(
    null,
  );
  const [reloadNonce, setReloadNonce] = useState<number>(0);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [boatsError, setBoatsError] = useState<boolean>(false);
  const [boatNameById, setBoatNameById] = useState<Readonly<Record<string, string>>>(
    {},
  );
  const boatNameByIdRef = useRef<Readonly<Record<string, string>>>(boatNameById);

  useEffect(() => {
    boatNameByIdRef.current = boatNameById;
  }, [boatNameById]);

  const canQueryFirebase =
    isConfigured &&
    isFirebaseClientConfigured() &&
    !authLoading &&
    user !== null &&
    user.uid === operatorUid;
  const currentBoatsRequestKey = `${selectedPort}:${reloadNonce}`;
  const draftsLoading =
    authLoading || (canQueryFirebase && loadedDraftsUid !== operatorUid);
  const boatsLoading =
    authLoading ||
    (canQueryFirebase && loadedBoatsRequestKey !== currentBoatsRequestKey);

  // Abonnement temps réel aux brouillons en cours (cache local inclus)
  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    const db = getFirebaseDb();
    const draftsQuery = query(
      collection(db, COLLECTIONS.inspections),
      where('operatorId', '==', operatorUid),
      where('status', '==', 'draft'),
      orderBy('updatedAt', 'desc'),
      limit(PAGE_SIZE),
    );

    const unsubscribe = onSnapshot(
      draftsQuery,
      (snapshot) => {
        const nextDrafts = snapshot.docs.map((docSnap) =>
          parseInspectionDocument(docSnap.id, docSnap.data()),
        );
        setDrafts(nextDrafts);
        setLoadedDraftsUid(operatorUid);
      },
      () => {
        setLoadedDraftsUid(operatorUid);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [canQueryFirebase, operatorUid]);

  // Résolution des noms lisibles des bateaux associés aux brouillons si absents du lot chargé
  useEffect(() => {
    if (!canQueryFirebase || drafts.length === 0) {
      return;
    }

    const missingIds = [
      ...new Set(drafts.map((draft) => draft.boatId)),
    ].filter((boatId) => !boatNameByIdRef.current[boatId]);

    if (missingIds.length === 0) {
      return;
    }

    let active = true;
    const db = getFirebaseDb();

    void Promise.all(
      missingIds.map(async (boatId) => {
        try {
          const snap = await getDoc(doc(db, COLLECTIONS.boats, boatId));
          if (snap.exists()) {
            const parsed = parseBoatDocument(snap.id, snap.data());
            return [boatId, parsed.name] as const;
          }
        } catch {
          // Ignore les bateaux inaccessibles / absents du cache
        }
        return [boatId, ''] as const;
      }),
    ).then((entries) => {
      if (!active) {
        return;
      }
      const additions: Record<string, string> = {};
      for (const [id, name] of entries) {
        if (name) {
          additions[id] = name;
        }
      }
      if (Object.keys(additions).length > 0) {
        setBoatNameById((prev) => ({ ...prev, ...additions }));
      }
    });

    return () => {
      active = false;
    };
  }, [canQueryFirebase, drafts]);

  // Comptage des photos en attente dans IndexedDB par inspection
  useEffect(() => {
    let active = true;
    const loadCounts = async () => {
      try {
        const pending = await listPendingPhotos(undefined, undefined, operatorUid);
        if (!active) {
          return;
        }
        const counts: Record<string, number> = {};
        for (const item of pending) {
          counts[item.inspectionId] = (counts[item.inspectionId] ?? 0) + 1;
        }
        setPendingCountByInspection(counts);
      } catch {
        if (active) {
          setPendingCountByInspection({});
        }
      }
    };
    void loadCounts();
    return () => {
      active = false;
    };
  }, [operatorUid, queueVersion]);

  const queryBoatsBatch = useCallback(
    async (portFilter: 'all' | PortSlug, cursor: QueryDocumentSnapshot | null) => {
      const db = getFirebaseDb();
      const boatsCollection = collection(db, COLLECTIONS.boats);

      const q =
        portFilter === 'all'
          ? cursor
            ? query(
                boatsCollection,
                where('active', '==', true),
                startAfter(cursor),
                limit(PAGE_SIZE),
              )
            : query(boatsCollection, where('active', '==', true), limit(PAGE_SIZE))
          : cursor
            ? query(
                boatsCollection,
                where('portId', '==', portFilter),
                where('active', '==', true),
                orderBy('name', 'asc'),
                startAfter(cursor),
                limit(PAGE_SIZE),
              )
            : query(
                boatsCollection,
                where('portId', '==', portFilter),
                where('active', '==', true),
                orderBy('name', 'asc'),
                limit(PAGE_SIZE),
              );

      const snapshot = await getDocs(q);
      const loadedBoats = snapshot.docs.map((docSnap) =>
        parseBoatDocument(docSnap.id, docSnap.data()),
      );

      if (portFilter === 'all') {
        loadedBoats.sort((a, b) => a.name.localeCompare(b.name, locale));
      }

      const lastVisible = snapshot.docs[snapshot.docs.length - 1] ?? null;
      return {
        loadedBoats,
        lastVisible,
        hasMore: snapshot.docs.length === PAGE_SIZE,
      };
    },
    [locale],
  );

  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    let cancelled = false;
    const targetKey = `${selectedPort}:${reloadNonce}`;

    const run = async (): Promise<void> => {
      try {
        const result = await queryBoatsBatch(selectedPort, null);
        if (cancelled) {
          return;
        }

        setBoatNameById((prev) => {
          const next = { ...prev };
          for (const boat of result.loadedBoats) {
            next[boat.id] = boat.name;
          }
          return next;
        });
        setBoats(result.loadedBoats);
        setLastBoatDoc(result.lastVisible);
        setHasMoreBoats(result.hasMore);
        setBoatsError(false);
        setLoadedBoatsRequestKey(targetKey);
      } catch {
        if (!cancelled) {
          setBoatsError(true);
          setLoadedBoatsRequestKey(targetKey);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [canQueryFirebase, queryBoatsBatch, reloadNonce, selectedPort]);

  const handleLoadMore = async (): Promise<void> => {
    if (!lastBoatDoc || loadingMore || !canQueryFirebase) {
      return;
    }

    setLoadingMore(true);
    try {
      const result = await queryBoatsBatch(selectedPort, lastBoatDoc);
      setBoatNameById((prev) => {
        const next = { ...prev };
        for (const boat of result.loadedBoats) {
          next[boat.id] = boat.name;
        }
        return next;
      });
      setBoats((prev) => [...prev, ...result.loadedBoats]);
      setLastBoatDoc(result.lastVisible);
      setHasMoreBoats(result.hasMore);
      setBoatsError(false);
    } catch {
      setBoatsError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleRetryLoadBoats = (): void => {
    setBoatsError(false);
    setReloadNonce((prev) => prev + 1);
  };

  const filteredBoats = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) {
      return boats;
    }
    return boats.filter(
      (boat) =>
        boat.name.toLowerCase().includes(trimmed) ||
        boat.model.toLowerCase().includes(trimmed) ||
        (boat.berthZone?.toLowerCase().includes(trimmed) ?? false),
    );
  }, [boats, searchQuery]);

  if (inPlaceView?.kind === 'boat') {
    return (
      <BoatDetailClient
        boatId={inPlaceView.id}
        operatorUid={operatorUid}
        operatorRole={operatorRole}
        onBackInPlace={() => setInPlaceView(null)}
      />
    );
  }

  if (inPlaceView?.kind === 'inspection') {
    return (
      <InspectionEditorClient
        inspectionId={inPlaceView.id}
        operatorUid={operatorUid}
        operatorRole={operatorRole}
        onBackInPlace={() => setInPlaceView(null)}
      />
    );
  }

  if (!authLoading && isConfigured && (!user || user.uid !== operatorUid)) {
    return <OperatorSessionExpiredView />;
  }

  return (
    <div className="space-y-8">
      {/* Section Brouillons en cours */}
      <section aria-labelledby="drafts-section-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="drafts-section-title"
            className="text-lg font-bold tracking-tight text-ocean-navy sm:text-xl"
          >
            {t('list.draftsTitle')}
          </h2>
          <span className="rounded-full border border-slate-400 bg-white px-3 py-0.5 text-xs font-semibold text-ocean-navy">
            {drafts.length}
          </span>
        </div>

        {draftsLoading ? (
          <p className="rounded-xl border border-slate-300 bg-white p-4 text-sm text-slate-700">
            {t('list.loading')}
          </p>
        ) : drafts.length === 0 ? (
          <p className="rounded-xl border border-slate-300 bg-white p-4 text-sm text-slate-700">
            {t('list.draftsEmpty')}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {drafts.map((draft) => {
              const pendingPhotoCount = pendingCountByInspection[draft.id] ?? 0;
              const boatDisplay = boatNameById[draft.boatId] ?? draft.boatId;
              return (
                <li
                  key={draft.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-riviera-blue-accessible/40 bg-white p-4 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-heading text-base font-bold text-ocean-navy">
                          {boatDisplay}
                        </p>
                        <p className="text-xs font-medium text-slate-700">
                          {getPortDisplayName(draft.portId, locale)} •{' '}
                          {t(`types.${draft.type}`)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${OVERALL_STATUS_BADGE_CLASSES[draft.overallStatus]}`}
                      >
                        {t(`overallStatus.${draft.overallStatus}`)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
                      <span>{formatFirestoreDateTime(draft.updatedAt, locale)}</span>
                      {pendingPhotoCount > 0 ? (
                        <span className="rounded-full border border-amber-600 bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-950">
                          {t('list.draftPendingPhotos', { count: pendingPhotoCount })}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {!isOnline ? (
                    <button
                      type="button"
                      onClick={() =>
                        setInPlaceView({ kind: 'inspection', id: draft.id })
                      }
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                    >
                      {t('list.resumeDraft')}
                    </button>
                  ) : (
                    <Link
                      href={{
                        pathname: '/terrain/inspections/[inspectionId]',
                        params: { inspectionId: draft.id },
                      }}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                    >
                      {t('list.resumeDraft')}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Filtre par port + Recherche rapide + Liste des bateaux actifs */}
      <section aria-labelledby="boats-section-title" className="space-y-4">
        <div className="space-y-3">
          <h2
            id="boats-section-title"
            className="text-lg font-bold tracking-tight text-ocean-navy sm:text-xl"
          >
            {t('list.boatsTitle')}
          </h2>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="terrain-boat-search"
                className="block text-xs font-semibold text-ocean-navy"
              >
                {t('list.searchLabel')}
              </label>
              <input
                id="terrain-boat-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t('list.searchPlaceholder')}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
              />
            </div>
            {searchQuery.trim().length > 0 ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-500 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                {t('list.clearSearch')}
              </button>
            ) : null}
          </div>

          <div
            role="group"
            aria-label={t('list.portsFilterLabel')}
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={selectedPort === 'all'}
              onClick={() => setSelectedPort('all')}
              className={`min-h-11 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
                selectedPort === 'all'
                  ? 'border-ocean-navy bg-ocean-navy text-white'
                  : 'border-slate-500 bg-white text-anthracite hover:border-ocean-navy hover:text-ocean-navy'
              }`}
            >
              {t('list.allPorts')}
            </button>

            {ports.map((port) => {
              const isSelected = selectedPort === port.slug;
              return (
                <button
                  key={port.slug}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedPort(port.slug)}
                  className={`min-h-11 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
                    isSelected
                      ? 'border-ocean-navy bg-ocean-navy text-white'
                      : 'border-slate-500 bg-white text-anthracite hover:border-ocean-navy hover:text-ocean-navy'
                  }`}
                >
                  {port.name}
                </button>
              );
            })}
          </div>
        </div>

        {boatsLoading ? (
          <p className="rounded-xl border border-slate-300 bg-white p-5 text-sm text-slate-700">
            {t('list.loading')}
          </p>
        ) : boatsError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400 bg-red-50 p-4 text-sm text-red-950"
          >
            <span>{t('list.loadError')}</span>
            <button
              type="button"
              onClick={handleRetryLoadBoats}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-ocean-navy px-4 py-2 text-sm font-semibold text-white hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {t('list.retryLoad')}
            </button>
          </div>
        ) : filteredBoats.length === 0 ? (
          <p className="rounded-xl border border-slate-300 bg-white p-5 text-sm text-slate-700">
            {t('list.boatsEmpty')}
          </p>
        ) : (
          <div className="space-y-4">
            <ul className="grid gap-3 sm:grid-cols-2">
              {filteredBoats.map((boat) => (
                <li
                  key={boat.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-400 bg-white p-4 shadow-xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-heading text-lg font-bold text-ocean-navy">
                        {boat.name}
                      </h3>
                      <span className="shrink-0 rounded-full border border-slate-400 bg-pearl-grey px-2.5 py-0.5 text-xs font-semibold text-ocean-navy">
                        {t('list.lengthValue', { length: boat.lengthMeters })}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-anthracite">
                      {boat.model || t(`boatTypes.${boat.boatType}`)}
                    </p>
                    <p className="text-xs font-semibold text-riviera-blue-accessible">
                      {getPortDisplayName(boat.portId, locale)}
                    </p>
                    {boat.berthZone ? (
                      <p className="text-xs text-slate-700">
                        {t('list.berthZone', { zone: boat.berthZone })}
                      </p>
                    ) : null}
                  </div>

                  {!isOnline ? (
                    <button
                      type="button"
                      onClick={() => setInPlaceView({ kind: 'boat', id: boat.id })}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-riviera-blue-accessible px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                    >
                      {t('list.openBoat')}
                    </button>
                  ) : (
                    <Link
                      href={{
                        pathname: '/terrain/boats/[boatId]',
                        params: { boatId: boat.id },
                      }}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-riviera-blue-accessible px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                    >
                      {t('list.openBoat')}
                    </Link>
                  )}
                </li>
              ))}
            </ul>

            {hasMoreBoats ? (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-ocean-navy bg-white px-6 py-2.5 text-sm font-semibold text-ocean-navy transition-colors hover:bg-ocean-navy hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:opacity-60"
                >
                  {loadingMore ? t('list.loadingMore') : t('list.loadMore')}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
