'use client';

import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { ClientSessionExpiredView } from '@/components/client/ClientSessionExpiredView';
import { InspectionStatusBadge } from '@/components/client/InspectionStatusBadge';
import {
  getPortDisplayName,
  parseBoatDocument,
  parseInspectionDocument,
} from '@/components/operator/operator-helpers';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getFirebaseDb, isFirebaseClientConfigured } from '@/lib/firebase/client';
import {
  formatOwnerDate,
  formatOwnerDateTime,
} from '@/lib/inspections/owner-report';
import {
  COLLECTIONS,
  type Boat,
  type Inspection,
  type WithId,
} from '@/types/domain';

interface OwnerDashboardClientProps {
  readonly ownerUid: string;
  readonly ownerEmail: string | null;
}

const PAGE_SIZE = 20;

type KnownPlanTier = 'mensuel' | 'bimensuel' | 'hebdomadaire' | 'ponctuel_bms';

function resolveKnownPlanTier(value: string | undefined): KnownPlanTier | null {
  if (
    value === 'mensuel' ||
    value === 'bimensuel' ||
    value === 'hebdomadaire' ||
    value === 'ponctuel_bms'
  ) {
    return value;
  }
  return null;
}

export function OwnerDashboardClient({
  ownerUid,
  ownerEmail,
}: OwnerDashboardClientProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('dashboard');
  const tOverview = useTranslations('dashboard.overview');
  const tTypes = useTranslations('dashboard.types');
  const tOverall = useTranslations('dashboard.overallStatus');
  const tBoatTypes = useTranslations('dashboard.boatTypes');
  const tPlans = useTranslations('dashboard.planTiers');

  const { user, loading: authLoading, isConfigured } = useAuth();

  const [selectedBoatId, setSelectedBoatId] = useState<string>('all');
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [initialState, setInitialState] = useState<{
    readonly key: string | null;
    readonly boats: readonly WithId<Boat>[];
    readonly latestByBoat: Readonly<Record<string, WithId<Inspection>>>;
    readonly error: boolean;
  }>({
    key: null,
    boats: [],
    latestByBoat: {},
    error: false,
  });

  const [feedState, setFeedState] = useState<{
    readonly key: string | null;
    readonly reports: readonly WithId<Inspection>[];
    readonly lastDoc: QueryDocumentSnapshot<DocumentData> | null;
    readonly hasMore: boolean;
    readonly error: boolean;
  }>({
    key: null,
    reports: [],
    lastDoc: null,
    hasMore: false,
    error: false,
  });

  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [loadMoreError, setLoadMoreError] = useState<boolean>(false);

  const configured = isConfigured && isFirebaseClientConfigured();
  const canQueryFirebase =
    configured && !authLoading && user !== null && user.uid === ownerUid;

  const baseKey = `${ownerUid}:${reloadNonce}`;
  const feedKey = `${ownerUid}:${selectedBoatId}:${reloadNonce}`;

  const boatsLoading = authLoading || (canQueryFirebase && initialState.key !== baseKey);
  const feedLoading = authLoading || (canQueryFirebase && feedState.key !== feedKey);

  // 1. Chargement initial des navires du propriétaire et du dernier état connu par navire
  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    let cancelled = false;
    const db = getFirebaseDb();

    const loadBoatsAndLatestStatuses = async () => {
      try {
        const boatsQuery = query(
          collection(db, COLLECTIONS.boats),
          where('ownerId', '==', ownerUid),
          where('active', '==', true),
          orderBy('name', 'asc'),
          limit(PAGE_SIZE),
        );

        const recentPublishedQuery = query(
          collection(db, COLLECTIONS.inspections),
          where('ownerId', '==', ownerUid),
          where('status', '==', 'published'),
          orderBy('publishedAt', 'desc'),
          limit(PAGE_SIZE),
        );

        const [boatsSnap, recentSnap] = await Promise.all([
          getDocs(boatsQuery),
          getDocs(recentPublishedQuery),
        ]);

        if (cancelled) {
          return;
        }

        const loadedBoats = boatsSnap.docs.map((docSnap) =>
          parseBoatDocument(docSnap.id, docSnap.data()),
        );
        const recentReports = recentSnap.docs.map((docSnap) =>
          parseInspectionDocument(docSnap.id, docSnap.data()),
        );

        const latestMap: Record<string, WithId<Inspection>> = {};
        for (const report of recentReports) {
          if (report.status === 'published' && !latestMap[report.boatId]) {
            latestMap[report.boatId] = report;
          }
        }

        const missingBoats = loadedBoats.filter((boat) => !latestMap[boat.id]);
        if (missingBoats.length > 0 && recentReports.length === PAGE_SIZE) {
          const perBoatLatest = await Promise.all(
            missingBoats.map(async (boat) => {
              try {
                const oneQuery = query(
                  collection(db, COLLECTIONS.inspections),
                  where('ownerId', '==', ownerUid),
                  where('boatId', '==', boat.id),
                  where('status', '==', 'published'),
                  orderBy('publishedAt', 'desc'),
                  limit(1),
                );
                const snap = await getDocs(oneQuery);
                const first = snap.docs[0];
                return first
                  ? parseInspectionDocument(first.id, first.data())
                  : null;
              } catch {
                return null;
              }
            }),
          );

          if (cancelled) {
            return;
          }

          for (const report of perBoatLatest) {
            if (report && report.status === 'published') {
              latestMap[report.boatId] = report;
            }
          }
        }

        setInitialState({
          key: baseKey,
          boats: loadedBoats,
          latestByBoat: latestMap,
          error: false,
        });
      } catch {
        if (!cancelled) {
          setInitialState({
            key: baseKey,
            boats: [],
            latestByBoat: {},
            error: true,
          });
        }
      }
    };

    void loadBoatsAndLatestStatuses();

    return () => {
      cancelled = true;
    };
  }, [baseKey, canQueryFirebase, ownerUid]);

  // 2. Chargement du fil chronologique des rapports publiés (filtrable par navire)
  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    let cancelled = false;
    const db = getFirebaseDb();

    const loadPublishedReports = async () => {
      try {
        const reportsQuery =
          selectedBoatId === 'all'
            ? query(
                collection(db, COLLECTIONS.inspections),
                where('ownerId', '==', ownerUid),
                where('status', '==', 'published'),
                orderBy('publishedAt', 'desc'),
                limit(PAGE_SIZE),
              )
            : query(
                collection(db, COLLECTIONS.inspections),
                where('ownerId', '==', ownerUid),
                where('boatId', '==', selectedBoatId),
                where('status', '==', 'published'),
                orderBy('publishedAt', 'desc'),
                limit(PAGE_SIZE),
              );

        const snap = await getDocs(reportsQuery);
        if (cancelled) {
          return;
        }

        const reports = snap.docs
          .map((docSnap) => parseInspectionDocument(docSnap.id, docSnap.data()))
          .filter(
            (report) =>
              report.status === 'published' && report.ownerId === ownerUid,
          );

        setFeedState({
          key: feedKey,
          reports,
          lastDoc: snap.docs[snap.docs.length - 1] ?? null,
          hasMore: snap.docs.length === PAGE_SIZE,
          error: false,
        });
        setLoadMoreError(false);
      } catch {
        if (!cancelled) {
          setFeedState({
            key: feedKey,
            reports: [],
            lastDoc: null,
            hasMore: false,
            error: true,
          });
        }
      }
    };

    void loadPublishedReports();

    return () => {
      cancelled = true;
    };
  }, [canQueryFirebase, feedKey, ownerUid, selectedBoatId]);

  const handleLoadMore = useCallback(async () => {
    if (
      !canQueryFirebase ||
      loadingMore ||
      !feedState.hasMore ||
      !feedState.lastDoc
    ) {
      return;
    }

    setLoadingMore(true);
    setLoadMoreError(false);

    try {
      const db = getFirebaseDb();
      const nextQuery =
        selectedBoatId === 'all'
          ? query(
              collection(db, COLLECTIONS.inspections),
              where('ownerId', '==', ownerUid),
              where('status', '==', 'published'),
              orderBy('publishedAt', 'desc'),
              startAfter(feedState.lastDoc),
              limit(PAGE_SIZE),
            )
          : query(
              collection(db, COLLECTIONS.inspections),
              where('ownerId', '==', ownerUid),
              where('boatId', '==', selectedBoatId),
              where('status', '==', 'published'),
              orderBy('publishedAt', 'desc'),
              startAfter(feedState.lastDoc),
              limit(PAGE_SIZE),
            );

      const snap = await getDocs(nextQuery);
      const nextBatch = snap.docs
        .map((docSnap) => parseInspectionDocument(docSnap.id, docSnap.data()))
        .filter(
          (report) =>
            report.status === 'published' && report.ownerId === ownerUid,
        );

      setFeedState((prev) => {
        if (prev.key !== feedKey) {
          return prev;
        }
        const seen = new Set(prev.reports.map((item) => item.id));
        const merged = [...prev.reports];
        for (const item of nextBatch) {
          if (!seen.has(item.id)) {
            merged.push(item);
          }
        }
        return {
          key: prev.key,
          reports: merged,
          lastDoc: snap.docs[snap.docs.length - 1] ?? prev.lastDoc,
          hasMore: snap.docs.length === PAGE_SIZE,
          error: false,
        };
      });
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [
    canQueryFirebase,
    feedKey,
    feedState.hasMore,
    feedState.lastDoc,
    loadingMore,
    ownerUid,
    selectedBoatId,
  ]);

  const boatsById = useMemo(() => {
    const map = new Map<string, WithId<Boat>>();
    for (const boat of initialState.boats) {
      map.set(boat.id, boat);
    }
    return map;
  }, [initialState.boats]);

  if (!configured) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-amber-400 bg-amber-50 p-6 text-sm font-medium text-amber-950"
      >
        {tOverview('unconfigured')}
      </div>
    );
  }

  if (!authLoading && (!user || user.uid !== ownerUid)) {
    return <ClientSessionExpiredView />;
  }

  const displayedEmail = user?.email ?? ownerEmail ?? ownerUid;

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
              {t('eyebrow')}
            </p>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
              {t('title')}
            </h1>
            <p className="text-sm text-anthracite">
              {t('welcome', { email: displayedEmail })}
            </p>
          </div>

          <Link
            href="/dashboard/profile"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-400 bg-pearl-grey px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {tOverview('quickProfileCta')}
          </Link>
        </div>
      </section>

      {initialState.error || feedState.error ? (
        <section
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-300 bg-red-50 p-5 text-red-950"
        >
          <p className="text-sm font-medium">{tOverview('loadError')}</p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ocean-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {tOverview('retryButton')}
          </button>
        </section>
      ) : null}

      {/* Section bateaux du propriétaire */}
      <section
        aria-labelledby="owner-boats-heading"
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
      >
        <div className="space-y-1 border-b border-slate-100 pb-4">
          <h2
            id="owner-boats-heading"
            className="font-heading text-xl font-bold text-ocean-navy"
          >
            {tOverview('boatsTitle')}
          </h2>
          <p className="text-sm text-slate-600">{tOverview('boatsSubtitle')}</p>
        </div>

        {boatsLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
            <div className="h-44 animate-pulse rounded-xl bg-pearl-grey motion-reduce:animate-none" />
            <div className="h-44 animate-pulse rounded-xl bg-pearl-grey motion-reduce:animate-none" />
          </div>
        ) : initialState.boats.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-pearl-grey p-6">
            <p className="font-heading text-base font-bold text-ocean-navy">
              {tOverview('boatsEmptyTitle')}
            </p>
            <p className="mt-1.5 text-sm text-slate-700">
              {tOverview('boatsEmptyBody')}
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {initialState.boats.map((boat) => {
              const latestReport = initialState.latestByBoat[boat.id];
              const isSelected = selectedBoatId === boat.id;
              const knownPlan = resolveKnownPlanTier(boat.planTier);
              const planLabel = knownPlan
                ? tPlans(knownPlan)
                : boat.planTier || tOverview('planUnknown');

              return (
                <li
                  key={boat.id}
                  className={`flex flex-col justify-between gap-4 rounded-xl border p-5 transition-colors ${
                    isSelected
                      ? 'border-ocean-navy bg-pearl-grey/70 ring-1 ring-ocean-navy'
                      : 'border-slate-200 bg-pearl-grey/40'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-heading text-lg font-bold text-ocean-navy">
                          {boat.name}
                        </h3>
                        <p className="text-sm text-anthracite">
                          {boat.model
                            ? `${boat.model} · ${tBoatTypes(boat.boatType)}`
                            : tBoatTypes(boat.boatType)}
                        </p>
                      </div>

                      {latestReport ? (
                        <InspectionStatusBadge
                          state={latestReport.overallStatus}
                          label={tOverall(latestReport.overallStatus)}
                        />
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
                          {tOverall('none')}
                        </span>
                      )}
                    </div>

                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-700 sm:text-sm">
                      <div>
                        <dt className="font-medium text-slate-600">
                          {tOverview('portLabel')}
                        </dt>
                        <dd className="font-semibold text-anthracite">
                          {getPortDisplayName(boat.portId, locale)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium text-slate-600">
                          {tOverview('latestStatusLabel')}
                        </dt>
                        <dd className="font-semibold text-anthracite">
                          {latestReport
                            ? tOverview('lastVisitDate', {
                                date: formatOwnerDate(
                                  latestReport.publishedAt ?? latestReport.updatedAt,
                                  locale,
                                ),
                              })
                            : tOverall('none')}
                        </dd>
                      </div>
                      <div>
                        <dt className="sr-only">{tOverview('lengthLabel')}</dt>
                        <dd className="font-medium text-anthracite">
                          {tOverview('lengthValue', {
                            length: boat.lengthMeters.toString(),
                          })}
                        </dd>
                      </div>
                      <div>
                        <dt className="sr-only">{tOverview('planLabel')}</dt>
                        <dd className="font-medium text-ocean-navy">{planLabel}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
                    {isSelected ? (
                      <>
                        <span className="inline-flex items-center rounded-full bg-ocean-navy px-2.5 py-1 text-xs font-semibold text-white">
                          {tOverview('activeFilterBadge')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedBoatId('all')}
                          className="inline-flex min-h-11 items-center rounded-lg border border-slate-400 bg-white px-3.5 py-2 text-xs font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                        >
                          {tOverview('clearFilter')}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedBoatId(boat.id)}
                        className="inline-flex min-h-11 items-center rounded-lg border border-ocean-navy bg-white px-3.5 py-2 text-xs font-semibold text-ocean-navy transition-colors hover:bg-ocean-navy hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                      >
                        {tOverview('filterBoatReports')}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Section fil chronologique des rapports publiés */}
      <section
        aria-labelledby="owner-reports-heading"
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <h2
              id="owner-reports-heading"
              className="font-heading text-xl font-bold text-ocean-navy"
            >
              {tOverview('reportsTitle')}
            </h2>
            <p className="text-sm text-slate-600">{tOverview('reportsSubtitle')}</p>
          </div>

          {initialState.boats.length > 0 ? (
            <div className="w-full sm:w-auto sm:min-w-64">
              <label
                htmlFor="owner-boat-filter"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                {tOverview('boatFilterLabel')}
              </label>
              <select
                id="owner-boat-filter"
                value={selectedBoatId}
                onChange={(event) => setSelectedBoatId(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm font-medium text-anthracite focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                <option value="all">{tOverview('allBoatsOption')}</option>
                {initialState.boats.map((boat) => (
                  <option key={boat.id} value={boat.id}>
                    {boat.name} — {getPortDisplayName(boat.portId, locale)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>

        {feedLoading ? (
          <div className="space-y-3" aria-busy="true">
            <p className="text-sm text-slate-600">{tOverview('loading')}</p>
            <div className="h-28 animate-pulse rounded-xl bg-pearl-grey motion-reduce:animate-none" />
            <div className="h-28 animate-pulse rounded-xl bg-pearl-grey motion-reduce:animate-none" />
          </div>
        ) : feedState.reports.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-pearl-grey p-6">
            <p className="font-heading text-base font-bold text-ocean-navy">
              {tOverview('reportsEmptyTitle')}
            </p>
            <p className="mt-1.5 text-sm text-slate-700">
              {selectedBoatId === 'all'
                ? tOverview('reportsEmptyBody')
                : tOverview('reportsFilteredEmptyBody')}
            </p>
            {selectedBoatId !== 'all' ? (
              <button
                type="button"
                onClick={() => setSelectedBoatId('all')}
                className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                {tOverview('clearFilter')}
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <ul className="space-y-4">
              {feedState.reports.map((report) => {
                const boat = boatsById.get(report.boatId);
                const publishedLabel = formatOwnerDateTime(
                  report.publishedAt ?? report.updatedAt,
                  locale,
                );

                return (
                  <li
                    key={report.id}
                    className="rounded-xl border border-slate-200 bg-pearl-grey/40 p-4 transition-colors hover:border-slate-300 sm:p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <InspectionStatusBadge
                            state={report.overallStatus}
                            label={tOverall(report.overallStatus)}
                          />
                          <span className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-ocean-navy">
                            {tTypes(report.type)}
                          </span>
                          <span className="text-xs font-medium text-slate-600">
                            {tOverview('photoCount', {
                              count: report.photos.length,
                            })}
                          </span>
                        </div>

                        <div>
                          <h3 className="font-heading text-lg font-bold text-ocean-navy">
                            {boat?.name ?? tOverview('boatFallbackLabel')}
                            <span className="ml-2 text-sm font-normal text-slate-600">
                              · {getPortDisplayName(report.portId, locale)}
                            </span>
                          </h3>
                          <p className="mt-0.5 text-xs font-medium text-slate-600">
                            {tOverview('publishedAtLabel', { date: publishedLabel })}
                          </p>
                        </div>

                        {report.summary.trim() ? (
                          <p className="line-clamp-2 text-sm leading-relaxed text-anthracite">
                            {report.summary}
                          </p>
                        ) : null}
                      </div>

                      <Link
                        href={{
                          pathname: '/dashboard/reports/[inspectionId]',
                          params: { inspectionId: report.id },
                        }}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                      >
                        {tOverview('viewReportButton')}
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            {loadMoreError ? (
              <p role="alert" className="text-sm font-medium text-red-700">
                {tOverview('loadError')}
              </p>
            ) : null}

            {feedState.hasMore ? (
              <div className="pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-ocean-navy bg-white px-5 py-2.5 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                >
                  {loadingMore
                    ? tOverview('loadingMoreButton')
                    : tOverview('loadMoreButton')}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
