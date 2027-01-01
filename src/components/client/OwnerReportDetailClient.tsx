'use client';

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { ClientSessionExpiredView } from '@/components/client/ClientSessionExpiredView';
import { InspectionStatusBadge } from '@/components/client/InspectionStatusBadge';
import { ReportPhotoGallery } from '@/components/client/ReportPhotoGallery';
import {
  getPortDisplayName,
  parseAmendmentDocument,
  parseBoatDocument,
  parseInspectionDocument,
} from '@/components/operator/operator-helpers';
import { BrandMark } from '@/components/public/BrandMark';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getFirebaseDb, isFirebaseClientConfigured } from '@/lib/firebase/client';
import { INSPECTION_CHECKLIST_KEYS } from '@/lib/inspections/checklist';
import {
  extractWeatherContext,
  formatOwnerDateTime,
  hasOperatorFreeTextNotes,
  resolveChecklistItem,
} from '@/lib/inspections/owner-report';
import {
  COLLECTIONS,
  type Boat,
  type Inspection,
  type InspectionAmendment,
  type WithId,
} from '@/types/domain';

interface OwnerReportDetailClientProps {
  readonly inspectionId: string;
  readonly ownerUid: string;
}

type ReportFetchOutcome =
  | {
      readonly status: 'ready';
      readonly inspection: WithId<Inspection>;
      readonly boat: WithId<Boat> | null;
      readonly amendments: readonly WithId<InspectionAmendment>[];
    }
  | { readonly status: 'not_found' }
  | { readonly status: 'error' };

function isPermissionOrMissingError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { readonly code?: unknown }).code;
    return code === 'permission-denied' || code === 'not-found';
  }
  return false;
}

function resolveKnownPlanTier(
  value: string | undefined,
): 'mensuel' | 'bimensuel' | 'hebdomadaire' | 'ponctuel_bms' | null {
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

export function OwnerReportDetailClient({
  inspectionId,
  ownerUid,
}: OwnerReportDetailClientProps) {
  const locale = useLocale() as AppLocale;
  const tReport = useTranslations('dashboard.report');
  const tOverview = useTranslations('dashboard.overview');
  const tTypes = useTranslations('dashboard.types');
  const tOverall = useTranslations('dashboard.overallStatus');
  const tStates = useTranslations('dashboard.checklistStates');
  const tChecklist = useTranslations('dashboard.checklist');
  const tBoatTypes = useTranslations('dashboard.boatTypes');
  const tPlans = useTranslations('dashboard.planTiers');
  const tBrand = useTranslations('brand');

  const { user, loading: authLoading, isConfigured } = useAuth();
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const [fetchState, setFetchState] = useState<{
    readonly key: string | null;
    readonly outcome: ReportFetchOutcome;
  }>({
    key: null,
    outcome: { status: 'not_found' },
  });

  const configured = isConfigured && isFirebaseClientConfigured();
  const canQueryFirebase =
    configured && !authLoading && user !== null && user.uid === ownerUid;
  const requestKey = `${ownerUid}:${inspectionId}:${reloadNonce}`;
  const loading = authLoading || (canQueryFirebase && fetchState.key !== requestKey);

  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    let cancelled = false;
    const db = getFirebaseDb();

    const loadReport = async () => {
      try {
        const inspRef = doc(db, COLLECTIONS.inspections, inspectionId);
        const inspSnap = await getDoc(inspRef);

        if (cancelled) {
          return;
        }

        if (!inspSnap.exists()) {
          setFetchState({ key: requestKey, outcome: { status: 'not_found' } });
          return;
        }

        const inspection = parseInspectionDocument(inspSnap.id, inspSnap.data());

        // Défense en profondeur : jamais de brouillon/archivé ni d'inspection d'un autre propriétaire.
        if (
          inspection.status !== 'published' ||
          inspection.ownerId !== ownerUid
        ) {
          setFetchState({ key: requestKey, outcome: { status: 'not_found' } });
          return;
        }

        const [boatSnap, amendmentsSnap] = await Promise.all([
          getDoc(doc(db, COLLECTIONS.boats, inspection.boatId)).catch(() => null),
          getDocs(
            query(
              collection(
                db,
                COLLECTIONS.inspections,
                inspection.id,
                COLLECTIONS.amendments,
              ),
              orderBy('createdAt', 'asc'),
              limit(50),
            ),
          ).catch(() => null),
        ]);

        if (cancelled) {
          return;
        }

        const boat =
          boatSnap && boatSnap.exists()
            ? parseBoatDocument(boatSnap.id, boatSnap.data())
            : null;
        const amendments = amendmentsSnap
          ? amendmentsSnap.docs.map((docSnap) =>
              parseAmendmentDocument(docSnap.id, docSnap.data()),
            )
          : [];

        setFetchState({
          key: requestKey,
          outcome: {
            status: 'ready',
            inspection,
            boat,
            amendments,
          },
        });
      } catch (err) {
        if (!cancelled) {
          setFetchState({
            key: requestKey,
            outcome: {
              status: isPermissionOrMissingError(err) ? 'not_found' : 'error',
            },
          });
        }
      }
    };

    void loadReport();

    return () => {
      cancelled = true;
    };
  }, [canQueryFirebase, inspectionId, ownerUid, requestKey]);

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

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <p className="text-sm font-medium text-slate-600">{tReport('loading')}</p>
        <div className="h-44 animate-pulse rounded-2xl bg-white motion-reduce:animate-none" />
        <div className="h-64 animate-pulse rounded-2xl bg-white motion-reduce:animate-none" />
      </div>
    );
  }

  if (fetchState.outcome.status === 'error') {
    return (
      <section
        role="alert"
        className="space-y-4 rounded-2xl border border-red-300 bg-red-50 p-6 text-red-950"
      >
        <p className="text-sm font-medium">{tReport('loadError')}</p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="inline-flex min-h-11 items-center rounded-xl bg-ocean-navy px-4 py-2 text-sm font-semibold text-white hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {tReport('retryButton')}
          </button>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-400 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {tReport('backToDashboard')}
          </Link>
        </div>
      </section>
    );
  }

  if (fetchState.outcome.status === 'not_found') {
    return (
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="font-heading text-2xl font-bold text-ocean-navy">
          {tReport('notFoundTitle')}
        </h1>
        <p className="text-sm leading-relaxed text-slate-700">
          {tReport('notFoundBody')}
        </p>
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ocean-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          {tReport('backToDashboard')}
        </Link>
      </section>
    );
  }

  const { inspection, boat, amendments } = fetchState.outcome;
  const publishedDateFormatted = formatOwnerDateTime(
    inspection.publishedAt ?? inspection.updatedAt,
    locale,
  );
  const weatherContext = extractWeatherContext(inspection.checklist);
  const showEnglishNotesDisclaimer =
    locale === 'en' && hasOperatorFreeTextNotes(inspection, amendments);

  const knownPlan = resolveKnownPlanTier(boat?.planTier);
  const planDisplay = knownPlan
    ? tPlans(knownPlan)
    : boat?.planTier || tOverview('planUnknown');
  const printDate = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', {
    dateStyle: 'medium',
  }).format(new Date());

  return (
    <article className="space-y-6">
      {/* Barre d'actions écran (masquée à l'impression) */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/dashboard"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-ocean-navy transition-colors hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          <span aria-hidden="true">←</span>
          <span>{tReport('backToDashboard')}</span>
        </Link>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ocean-navy px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
        >
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5 2.75C5 1.784 5.784 1 6.75 1h6.5c.966 0 1.75.784 1.75 1.75v3.552c.377.046.752.097 1.126.153A2.212 2.212 0 0 1 18 8.653v4.097A2.25 2.25 0 0 1 15.75 15h-.241l.305 1.984A1.75 1.75 0 0 1 14.084 19H5.915a1.75 1.75 0 0 1-1.73-2.016L4.492 15H4.25A2.25 2.25 0 0 1 2 12.75V8.653c0-1.082.775-2.034 1.874-2.198.374-.056.75-.107 1.126-.153V2.75Zm1.5 0v3.397a49.901 49.901 0 0 1 7 0V2.75a.25.25 0 0 0-.25-.25h-6.5a.25.25 0 0 0-.25.25Zm-1.57 14.75L5.7 12.5h8.6l.77 5a.25.25 0 0 1-.247.288H5.177a.25.25 0 0 1-.247-.288ZM15.5 9.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z"
              clipRule="evenodd"
            />
          </svg>
          <span>{tReport('printButton')}</span>
        </button>
      </div>

      {/* En-tête spécial impression */}
      <div className="hidden items-center justify-between border-b-2 border-ocean-navy pb-4 print:flex">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="font-heading text-lg font-bold text-ocean-navy">
              {tBrand('name')}
            </p>
            <p className="text-xs text-slate-600">{tBrand('signature')}</p>
          </div>
        </div>
        <div className="text-right text-xs text-slate-700">
          <p className="font-semibold">
            {tReport('printReference', { inspectionId: inspection.id })}
          </p>
          <p>{tReport('printGeneratedAt', { date: printDate })}</p>
        </div>
      </div>

      {/* En-tête récapitulatif du rapport */}
      <section className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
              {tReport('eyebrow')}
            </p>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
              {boat?.name ?? tReport('boatUnknown')} — {tTypes(inspection.type)}
            </h1>
            <p className="text-sm text-slate-600">
              {tReport.rich('publishedAtFormatted', {
                date: publishedDateFormatted,
                strong: (chunks) => (
                  <span className="font-semibold text-anthracite">{chunks}</span>
                ),
              })}
            </p>
          </div>

          <div className="flex flex-col items-start gap-1 sm:items-end">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {tReport('overallStatusLabel')}
            </span>
            <InspectionStatusBadge
              state={inspection.overallStatus}
              label={tOverall(inspection.overallStatus)}
              size="md"
            />
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-pearl-grey/60 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {tReport('portLabel')}
            </dt>
            <dd className="mt-1 font-semibold text-ocean-navy">
              {getPortDisplayName(inspection.portId, locale)}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-200 bg-pearl-grey/60 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {tReport('typeLabel')}
            </dt>
            <dd className="mt-1 font-semibold text-ocean-navy">
              {tTypes(inspection.type)}
            </dd>
          </div>

          <div className="rounded-xl border border-slate-200 bg-pearl-grey/60 p-3.5">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              {tReport('vesselSpecsLabel')}
            </dt>
            <dd className="mt-1 font-semibold text-anthracite">
              {boat
                ? `${boat.model || tBoatTypes(boat.boatType)} (${tOverview('lengthValue', { length: String(boat.lengthMeters) })}) · ${planDisplay}`
                : tReport('boatUnknown')}
            </dd>
          </div>
        </dl>

        {showEnglishNotesDisclaimer ? (
          <p className="mt-5 rounded-xl border border-slate-300 bg-pearl-grey px-4 py-3 text-xs leading-relaxed text-slate-700">
            {tReport('operatorNoteOriginalLanguageNotice')}
          </p>
        ) : null}

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2 print:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-pearl-grey/50 p-4">
            <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-ocean-navy">
              {tReport('weatherTitle')}
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-anthracite">
              {weatherContext ?? tReport('weatherEmpty')}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-pearl-grey/50 p-4">
            <h2 className="font-heading text-sm font-bold uppercase tracking-wide text-ocean-navy">
              {tReport('summaryTitle')}
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-anthracite">
              {inspection.summary.trim()
                ? inspection.summary
                : tReport('summaryEmpty')}
            </p>
          </div>
        </div>
      </section>

      {/* Grille des 8 points de contrôle */}
      <section
        aria-labelledby="report-checklist-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
      >
        <div className="border-b border-slate-100 pb-4">
          <h2
            id="report-checklist-heading"
            className="font-heading text-lg font-bold text-ocean-navy sm:text-xl"
          >
            {tReport('checklistTitle')}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {tReport('checklistSubtitle')}
          </p>
        </div>

        <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 print:grid-cols-2">
          {INSPECTION_CHECKLIST_KEYS.map((key) => {
            const item = resolveChecklistItem(inspection.checklist, key);
            const note = item.note?.trim();

            return (
              <li
                key={key}
                className="print-avoid-break flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-pearl-grey/40 p-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-heading text-base font-bold text-ocean-navy">
                      {tChecklist(`${key}.label`)}
                    </h3>
                    <InspectionStatusBadge
                      state={item.state}
                      label={tStates(item.state)}
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {tChecklist(`${key}.description`)}
                  </p>
                </div>

                <p
                  className={`rounded-lg border px-3 py-2 text-sm leading-relaxed ${
                    note
                      ? 'border-slate-200 bg-white text-anthracite'
                      : 'border-transparent bg-slate-100/80 text-slate-700'
                  }`}
                >
                  {note || tReport('noItemNote')}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Galerie photographique sécurisée */}
      <ReportPhotoGallery
        inspectionId={inspection.id}
        photos={inspection.photos}
      />

      {/* Correctifs & Compléments (affichés lorsqu'il existe au moins une entrée) */}
      {amendments.length > 0 ? (
        <section
          aria-labelledby="report-amendments-heading"
          className="rounded-2xl border border-champagne-gold/70 bg-white p-5 shadow-xs sm:p-7"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2
              id="report-amendments-heading"
              className="font-heading text-lg font-bold text-ocean-navy"
            >
              {tReport('amendmentsTitle')}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {tReport('amendmentsSubtitle')}
            </p>
          </div>

          <ol className="mt-4 space-y-3">
            {amendments.map((amendment) => (
              <li
                key={amendment.id}
                className="print-avoid-break rounded-xl border border-slate-200 bg-pearl-grey/60 p-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-ocean-navy">
                    <span className="font-medium text-slate-600">
                      {tReport('amendmentReasonPrefix')}{' '}
                    </span>
                    {amendment.reason}
                  </p>
                  <span className="text-xs font-medium text-slate-600">
                    {tReport('amendmentDateLabel', {
                      date: formatOwnerDateTime(amendment.createdAt, locale),
                    })}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-anthracite">
                  {amendment.note}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* Rappel légal constat visuel */}
      <section className="print-avoid-break rounded-2xl border border-slate-200 bg-pearl-grey p-5 text-xs leading-relaxed text-slate-700">
        <h2 className="font-heading text-sm font-bold text-ocean-navy">
          {tReport('visualDisclaimerTitle')}
        </h2>
        <p className="mt-1.5">{tReport('visualDisclaimerBody')}</p>
      </section>
    </article>
  );
}
