'use client';

import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { InspectionEditorClient } from '@/components/operator/InspectionEditorClient';
import { OperatorSessionExpiredView } from '@/components/operator/OperatorSessionExpiredView';
import { useOperatorSync } from '@/components/operator/OperatorSyncContext';
import {
  getPortDisplayName,
  parseBoatDocument,
} from '@/components/operator/operator-helpers';
import { Link, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getFirebaseDb, isFirebaseClientConfigured } from '@/lib/firebase/client';
import {
  createInitialChecklist,
  INSPECTION_TYPES,
} from '@/lib/inspections/checklist';
import {
  COLLECTIONS,
  type Boat,
  type InspectionType,
  type WithId,
} from '@/types/domain';

interface PrivateAccessSecretsPayload {
  readonly berthNumber: string;
  readonly pontoonCode?: string;
  readonly keyCustodyRef?: string;
  readonly alarmNotes?: string;
}

interface PrivateAccessApiResponse {
  readonly ok?: boolean;
  readonly errorCode?: string;
  readonly secrets?: PrivateAccessSecretsPayload;
}

interface ActiveSecretsState {
  readonly boatId: string;
  readonly payload: PrivateAccessSecretsPayload;
  readonly expiresAt: number;
}

interface BoatDetailClientProps {
  readonly boatId: string;
  readonly operatorUid: string;
  readonly operatorRole: 'admin' | 'operator';
  readonly onBackInPlace?: () => void;
}

const SECRETS_AUTO_HIDE_MS = 60_000;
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

export function BoatDetailClient({
  boatId,
  operatorUid,
  operatorRole,
  onBackInPlace,
}: BoatDetailClientProps) {
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const t = useTranslations('terrain');
  const { user, loading: authLoading, isConfigured } = useAuth();
  const { isOnline } = useOperatorSync();

  const [boat, setBoat] = useState<WithId<Boat> | null>(null);
  const [loadedBoatId, setLoadedBoatId] = useState<string | null>(null);
  const [boatNotFound, setBoatNotFound] = useState<boolean>(false);

  const [secretsState, setSecretsState] = useState<ActiveSecretsState | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [secretsLoading, setSecretsLoading] = useState<boolean>(false);
  const [secretsError, setSecretsError] = useState<string | null>(null);

  const [selectedType, setSelectedType] = useState<InspectionType>('routine');
  const [weatherContext, setWeatherContext] = useState<string>('');
  const [startingRound, setStartingRound] = useState<boolean>(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [offlineInspectionId, setOfflineInspectionId] = useState<string | null>(null);

  const showSecretsButtonRef = useRef<HTMLButtonElement | null>(null);
  const secretsPanelRef = useRef<HTMLDivElement | null>(null);

  const canQueryFirebase =
    isConfigured &&
    isFirebaseClientConfigured() &&
    !authLoading &&
    user !== null &&
    user.uid === operatorUid;
  const boatLoading =
    authLoading || (canQueryFirebase && loadedBoatId !== boatId);

  const activeSecrets =
    secretsState && secretsState.boatId === boatId ? secretsState : null;

  // Lecture temps réel du navire (cache local inclus)
  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    const db = getFirebaseDb();
    const boatRef = doc(db, COLLECTIONS.boats, boatId);

    const unsubscribe = onSnapshot(
      boatRef,
      (snap) => {
        if (!snap.exists()) {
          setBoat(null);
          setBoatNotFound(true);
        } else {
          setBoat(parseBoatDocument(snap.id, snap.data()));
          setBoatNotFound(false);
        }
        setLoadedBoatId(boatId);
      },
      () => {
        setBoatNotFound(true);
        setLoadedBoatId(boatId);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [boatId, canQueryFirebase]);

  const clearSecrets = useCallback((forceFocus: boolean) => {
    const shouldRestoreFocus =
      forceFocus ||
      Boolean(
        secretsPanelRef.current &&
          document.activeElement &&
          secretsPanelRef.current.contains(document.activeElement),
      );
    setSecretsState(null);
    setSecondsLeft(0);
    if (shouldRestoreFocus) {
      window.requestAnimationFrame(() => {
        showSecretsButtonRef.current?.focus();
      });
    }
  }, []);

  // Compte à rebours basé sur l'horloge réelle (résistant mise en veille mobile)
  useEffect(() => {
    if (!activeSecrets) {
      return;
    }

    const expiresAt = activeSecrets.expiresAt;

    const syncCountdown = (): void => {
      const remainingMs = expiresAt - Date.now();
      if (remainingMs <= 0) {
        clearSecrets(false);
        return;
      }
      setSecondsLeft(Math.ceil(remainingMs / 1000));
    };

    const intervalId = window.setInterval(syncCountdown, 500);
    document.addEventListener('visibilitychange', syncCountdown);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', syncCountdown);
    };
  }, [activeSecrets, clearSecrets]);

  const handleRevealSecrets = async (): Promise<void> => {
    setSecretsError(null);

    if (!isOnline) {
      setSecretsError(t('boat.privateAccess.offlineError'));
      return;
    }

    setSecretsLoading(true);
    try {
      const response = await fetch(
        `/api/boats/${encodeURIComponent(boatId)}/private-access`,
        {
          method: 'GET',
          cache: 'no-store',
        },
      );

      if (!response.ok) {
        if (response.status === 404) {
          setSecretsError(t('boat.privateAccess.notFoundError'));
        } else if (response.status === 401 || response.status === 403) {
          setSecretsError(t('boat.privateAccess.forbiddenError'));
        } else {
          setSecretsError(t('boat.privateAccess.genericError'));
        }
        return;
      }

      const payload = (await response.json()) as PrivateAccessApiResponse;
      if (!payload.ok || !payload.secrets) {
        setSecretsError(t('boat.privateAccess.genericError'));
        return;
      }

      setSecretsState({
        boatId,
        payload: payload.secrets,
        expiresAt: Date.now() + SECRETS_AUTO_HIDE_MS,
      });
      setSecondsLeft(Math.ceil(SECRETS_AUTO_HIDE_MS / 1000));
    } catch {
      setSecretsError(t('boat.privateAccess.genericError'));
    } finally {
      setSecretsLoading(false);
    }
  };

  const handleStartInspection = async (): Promise<void> => {
    if (!boat || startingRound || !isFirebaseClientConfigured()) {
      return;
    }

    setStartError(null);
    setStartingRound(true);

    try {
      const db = getFirebaseDb();
      const inspectionRef = doc(collection(db, COLLECTIONS.inspections));
      const writePromise = setDoc(inspectionRef, {
        boatId: boat.id,
        ownerId: boat.ownerId,
        portId: boat.portId,
        operatorId: operatorUid,
        type: selectedType,
        status: 'draft',
        overallStatus: 'ok',
        checklist: createInitialChecklist(weatherContext),
        photos: [],
        summary: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (!isOnline) {
        void writePromise.catch(() => undefined);
        setStartingRound(false);
        setOfflineInspectionId(inspectionRef.id);
        return;
      }

      await Promise.race([
        writePromise,
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 1800);
        }),
      ]);

      router.push({
        pathname: '/terrain/inspections/[inspectionId]',
        params: { inspectionId: inspectionRef.id },
      });
    } catch {
      setStartError(t('boat.startInspection.startError'));
      setStartingRound(false);
    }
  };

  if (offlineInspectionId) {
    return (
      <InspectionEditorClient
        inspectionId={offlineInspectionId}
        operatorUid={operatorUid}
        operatorRole={operatorRole}
        onBackInPlace={() => setOfflineInspectionId(null)}
      />
    );
  }

  if (!authLoading && isConfigured && (!user || user.uid !== operatorUid)) {
    return <OperatorSessionExpiredView />;
  }

  if (boatLoading) {
    return (
      <div className="rounded-2xl border border-slate-300 bg-white p-6 text-sm text-slate-700">
        {t('boat.loading')}
      </div>
    );
  }

  if (boatNotFound || !boat) {
    return (
      <section className="space-y-4 rounded-2xl border border-slate-300 bg-white p-6 shadow-xs">
        <h1 className="font-heading text-xl font-bold text-ocean-navy">
          {t('boat.notFoundTitle')}
        </h1>
        <p className="text-sm text-anthracite">{t('boat.notFoundBody')}</p>
        {onBackInPlace ? (
          <button
            type="button"
            onClick={onBackInPlace}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ocean-navy px-4 py-2 text-sm font-semibold text-white hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('sync.backToToursButton')}
          </button>
        ) : (
          <Link
            href="/terrain"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ocean-navy px-4 py-2 text-sm font-semibold text-white hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('boat.backToList')}
          </Link>
        )}
      </section>
    );
  }

  const knownPlanTier = resolveKnownPlanTier(boat.planTier);
  const planTierLabel = knownPlanTier
    ? t(`planTiers.${knownPlanTier}`)
    : (boat.planTier ?? t('boat.none'));

  return (
    <div className="space-y-6">
      {onBackInPlace ? (
        <p className="rounded-xl border border-amber-500 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950">
          {t('sync.offlineInPlaceNotice')}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {onBackInPlace ? (
          <button
            type="button"
            onClick={onBackInPlace}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            &larr; {t('sync.backToToursButton')}
          </button>
        ) : (
          <Link
            href="/terrain"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            &larr; {t('boat.backToList')}
          </Link>
        )}
      </div>

      {/* En-tête fiche bateau + caractéristiques */}
      <section className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
          {t('boat.eyebrow')}
        </p>
        {onBackInPlace ? (
          <h2 className="mt-1 font-heading text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
            {boat.name}
          </h2>
        ) : (
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-tight text-ocean-navy sm:text-3xl">
            {boat.name}
          </h1>
        )}
        <p className="mt-1 text-sm font-medium text-slate-700">
          {getPortDisplayName(boat.portId, locale)}
        </p>

        <dl className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl bg-pearl-grey p-3">
            <dt className="text-xs font-semibold text-slate-700">{t('boat.specModel')}</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ocean-navy">
              {boat.model || t('boat.none')}
            </dd>
          </div>
          <div className="rounded-xl bg-pearl-grey p-3">
            <dt className="text-xs font-semibold text-slate-700">{t('boat.specType')}</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ocean-navy">
              {t(`boatTypes.${boat.boatType}`)}
            </dd>
          </div>
          <div className="rounded-xl bg-pearl-grey p-3">
            <dt className="text-xs font-semibold text-slate-700">{t('boat.specLength')}</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ocean-navy">
              {t('list.lengthValue', { length: boat.lengthMeters })}
            </dd>
          </div>
          <div className="rounded-xl bg-pearl-grey p-3">
            <dt className="text-xs font-semibold text-slate-700">
              {t('boat.specBerthZone')}
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-ocean-navy">
              {boat.berthZone ?? t('boat.none')}
            </dd>
          </div>
          <div className="rounded-xl bg-pearl-grey p-3">
            <dt className="text-xs font-semibold text-slate-700">
              {t('boat.specPlanTier')}
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-ocean-navy">
              {planTierLabel}
            </dd>
          </div>
        </dl>
      </section>

      {/* Codes d'accès ponton (audit serveur + masquage auto 60 s) */}
      <section
        aria-labelledby="private-access-title"
        className="space-y-4 rounded-2xl border-2 border-ocean-navy/30 bg-white p-5 shadow-xs sm:p-6"
      >
        <div>
          <h2
            id="private-access-title"
            className="font-heading text-lg font-bold text-ocean-navy"
          >
            {t('boat.privateAccess.title')}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            {t('boat.privateAccess.auditedNotice')}
          </p>
        </div>

        {secretsError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-400 bg-red-50 p-3.5 text-sm font-medium text-red-950"
          >
            {secretsError}
          </div>
        ) : null}

        {!activeSecrets ? (
          <button
            ref={showSecretsButtonRef}
            type="button"
            disabled={secretsLoading}
            onClick={() => void handleRevealSecrets()}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-ocean-navy px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:opacity-60 sm:w-auto"
          >
            {secretsLoading
              ? t('boat.privateAccess.loadingButton')
              : t('boat.privateAccess.showButton')}
          </button>
        ) : (
          <div
            ref={secretsPanelRef}
            className="space-y-4 rounded-xl border-2 border-ocean-navy bg-pearl-grey p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 pb-3">
              <span className="rounded-full border border-ocean-navy bg-white px-3 py-1 text-xs font-semibold text-ocean-navy">
                {t('boat.privateAccess.countdown', { seconds: secondsLeft })}
              </span>
              <button
                type="button"
                onClick={() => clearSecrets(true)}
                className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-white px-3.5 py-2 text-xs font-semibold text-ocean-navy hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                {t('boat.privateAccess.hideButton')}
              </button>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-white p-3">
                <dt className="text-xs font-semibold text-slate-700">
                  {t('boat.privateAccess.berthNumber')}
                </dt>
                <dd className="mt-1 font-mono text-base font-bold text-ocean-navy">
                  {activeSecrets.payload.berthNumber || t('boat.privateAccess.emptyValue')}
                </dd>
              </div>
              <div className="rounded-lg bg-white p-3">
                <dt className="text-xs font-semibold text-slate-700">
                  {t('boat.privateAccess.pontoonCode')}
                </dt>
                <dd className="mt-1 font-mono text-base font-bold text-ocean-navy">
                  {activeSecrets.payload.pontoonCode || t('boat.privateAccess.emptyValue')}
                </dd>
              </div>
              <div className="rounded-lg bg-white p-3">
                <dt className="text-xs font-semibold text-slate-700">
                  {t('boat.privateAccess.keyCustodyRef')}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ocean-navy">
                  {activeSecrets.payload.keyCustodyRef || t('boat.privateAccess.emptyValue')}
                </dd>
              </div>
              <div className="rounded-lg bg-white p-3">
                <dt className="text-xs font-semibold text-slate-700">
                  {t('boat.privateAccess.alarmNotes')}
                </dt>
                <dd className="mt-1 text-sm font-semibold text-ocean-navy">
                  {activeSecrets.payload.alarmNotes || t('boat.privateAccess.emptyValue')}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </section>

      {/* Démarrage d'une ronde */}
      <section
        aria-labelledby="start-inspection-title"
        className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs sm:p-6"
      >
        <div>
          <h2
            id="start-inspection-title"
            className="font-heading text-lg font-bold text-ocean-navy"
          >
            {t('boat.startInspection.title')}
          </h2>
          <p className="mt-1 text-sm text-slate-700">
            {t('boat.startInspection.subtitle')}
          </p>
        </div>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-ocean-navy">
            {t('boat.startInspection.typeLabel')}
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {INSPECTION_TYPES.map((typeOption) => {
              const selected = selectedType === typeOption;
              return (
                <button
                  key={typeOption}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedType(typeOption)}
                  className={`flex min-h-12 items-center justify-between rounded-xl border-2 px-4 py-2.5 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
                    selected
                      ? 'border-ocean-navy bg-ocean-navy text-white'
                      : 'border-slate-500 bg-pearl-grey text-ocean-navy hover:border-ocean-navy'
                  }`}
                >
                  <span>{t(`types.${typeOption}`)}</span>
                  <span aria-hidden="true">{selected ? '✓' : ''}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="start-weather-context"
            className="block text-sm font-semibold text-ocean-navy"
          >
            {t('boat.startInspection.weatherLabel')}
          </label>
          <input
            id="start-weather-context"
            type="text"
            maxLength={500}
            value={weatherContext}
            onChange={(event) => setWeatherContext(event.target.value)}
            placeholder={t('boat.startInspection.weatherPlaceholder')}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2.5 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
          />
        </div>

        {startError ? (
          <div
            role="alert"
            className="rounded-xl border border-red-400 bg-red-50 p-3.5 text-sm font-medium text-red-950"
          >
            {startError}
          </div>
        ) : null}

        <button
          type="button"
          disabled={startingRound}
          onClick={() => void handleStartInspection()}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-riviera-blue-accessible px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:opacity-60 sm:w-auto"
        >
          {startingRound
            ? t('boat.startInspection.startingButton')
            : t('boat.startInspection.startButton')}
        </button>
      </section>
    </div>
  );
}
