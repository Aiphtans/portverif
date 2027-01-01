'use client';

import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { InspectionAmendmentsSection } from '@/components/operator/InspectionAmendmentsSection';
import { InspectionChecklistSection } from '@/components/operator/InspectionChecklistSection';
import { InspectionPhotosSection } from '@/components/operator/InspectionPhotosSection';
import { InspectionPublishDialog } from '@/components/operator/InspectionPublishDialog';
import { OperatorSessionExpiredView } from '@/components/operator/OperatorSessionExpiredView';
import { useOperatorSync } from '@/components/operator/OperatorSyncContext';
import {
  formatFirestoreDateTime,
  getPortDisplayName,
  OVERALL_STATUS_BADGE_CLASSES,
  parseBoatDocument,
  parseInspectionDocument,
} from '@/components/operator/operator-helpers';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getFirebaseDb, isFirebaseClientConfigured } from '@/lib/firebase/client';
import {
  canPublishInspection,
  computeOverallStatus,
  INSPECTION_CHECKLIST_KEYS,
  MAX_CHECKLIST_NOTE_LENGTH,
  MAX_INSPECTION_PHOTOS,
  MAX_INSPECTION_SUMMARY_LENGTH,
  WEATHER_CONTEXT_KEY,
  type InspectionPhotoCategory,
} from '@/lib/inspections/checklist';
import {
  listPendingPhotos,
  type QueuedPhotoRecord,
} from '@/lib/media/offline-photo-queue';
import { waitForActivePhotoSync } from '@/lib/media/sync-inspection-photos';
import {
  COLLECTIONS,
  type Boat,
  type ChecklistItem,
  type ChecklistItemState,
  type Inspection,
  type InspectionChecklistKey,
  type InspectionOverallStatus,
  type WithId,
} from '@/types/domain';

interface InspectionEditorClientProps {
  readonly inspectionId: string;
  readonly operatorUid: string;
  readonly operatorRole: 'admin' | 'operator';
  readonly onBackInPlace?: () => void;
}

type DraftSaveState = 'saved' | 'saving' | 'savedOffline' | 'error';

const PUBLISH_TIMEOUT_MS = 15_000;

export function InspectionEditorClient({
  inspectionId,
  operatorUid,
  operatorRole,
  onBackInPlace,
}: InspectionEditorClientProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('terrain');
  const { user, loading: authLoading, isConfigured } = useAuth();
  const { isOnline, queueVersion, triggerQueueFlush } = useOperatorSync();

  const [inspection, setInspection] = useState<WithId<Inspection> | null>(null);
  const [boat, setBoat] = useState<WithId<Boat> | null>(null);
  const [loadedInspectionId, setLoadedInspectionId] = useState<string | null>(null);
  const [notFound, setNotFound] = useState<boolean>(false);

  const [checklist, setChecklist] = useState<Record<string, ChecklistItem>>({});
  const [overallStatus, setOverallStatus] = useState<InspectionOverallStatus>('ok');
  const [isOverallManual, setIsOverallManual] = useState<boolean>(false);
  const [summary, setSummary] = useState<string>('');
  const [saveState, setSaveState] = useState<DraftSaveState>('saved');

  const [selectedPhotoCategory, setSelectedPhotoCategory] =
    useState<InspectionPhotoCategory>('mooringLines');
  const [pendingPhotos, setPendingPhotos] = useState<readonly QueuedPhotoRecord[]>([]);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState<boolean>(false);
  const [photosCompressing, setPhotosCompressing] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const dirtyDraftRef = useRef<boolean>(false);
  const photosCompressingRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const debounceTimerRef = useRef<number | null>(null);
  const photosSectionRef = useRef<HTMLElement | null>(null);
  const publishedNoticeTitleRef = useRef<HTMLParagraphElement | null>(null);
  const latestDraftRef = useRef<{
    checklist: Record<string, ChecklistItem>;
    overallStatus: InspectionOverallStatus;
    summary: string;
  }>({
    checklist: {},
    overallStatus: 'ok',
    summary: '',
  });

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    latestDraftRef.current = { checklist, overallStatus, summary };
  }, [checklist, overallStatus, summary]);

  const canQueryFirebase =
    isConfigured &&
    isFirebaseClientConfigured() &&
    !authLoading &&
    user !== null &&
    user.uid === operatorUid;
  const loading =
    authLoading || (canQueryFirebase && loadedInspectionId !== inspectionId);

  // Abonnement temps réel à l'inspection (inclut cache local et écritures en attente)
  useEffect(() => {
    if (!canQueryFirebase) {
      return;
    }

    const db = getFirebaseDb();
    const inspectionRef = doc(db, COLLECTIONS.inspections, inspectionId);

    const unsubscribe = onSnapshot(
      inspectionRef,
      { includeMetadataChanges: true },
      (snapshot) => {
        if (!snapshot.exists()) {
          setInspection(null);
          setNotFound(true);
          setLoadedInspectionId(inspectionId);
          return;
        }

        const parsed = parseInspectionDocument(snapshot.id, snapshot.data());
        setInspection(parsed);
        setNotFound(false);
        setLoadedInspectionId(inspectionId);

        if (!dirtyDraftRef.current) {
          setChecklist(parsed.checklist);
          setOverallStatus(parsed.overallStatus);
          setSummary(parsed.summary);
          const autoStatus = computeOverallStatus(parsed.checklist);
          setIsOverallManual(parsed.overallStatus !== autoStatus);
          setSaveState(
            snapshot.metadata.hasPendingWrites ? 'savedOffline' : 'saved',
          );
        }
      },
      () => {
        setNotFound(true);
        setLoadedInspectionId(inspectionId);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [canQueryFirebase, inspectionId]);

  // Résolution du nom lisible du bateau et de sa zone d'amarrage
  const targetBoatId = inspection?.boatId;
  useEffect(() => {
    if (!canQueryFirebase || !targetBoatId) {
      return;
    }

    let active = true;
    const db = getFirebaseDb();
    void getDoc(doc(db, COLLECTIONS.boats, targetBoatId))
      .then((snap) => {
        if (active && snap.exists()) {
          setBoat(parseBoatDocument(snap.id, snap.data()));
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [canQueryFirebase, targetBoatId]);

  // Liste des photos locales en attente dans IndexedDB pour cette ronde
  useEffect(() => {
    let active = true;
    const loadPending = async () => {
      try {
        const items = await listPendingPhotos(inspectionId, undefined, operatorUid);
        if (active) {
          setPendingPhotos(items);
        }
      } catch {
        if (active) {
          setPendingPhotos([]);
        }
      }
    };
    void loadPending();
    return () => {
      active = false;
    };
  }, [inspectionId, operatorUid, queueVersion]);

  const persistDraftNow = useCallback(async (): Promise<void> => {
    if (!isFirebaseClientConfigured()) {
      return;
    }

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const db = getFirebaseDb();
    const inspectionRef = doc(db, COLLECTIONS.inspections, inspectionId);
    const snapshot = latestDraftRef.current;

    dirtyDraftRef.current = false;
    if (isMountedRef.current) {
      setSaveState('savedOffline');
    }

    const writePromise = updateDoc(inspectionRef, {
      checklist: snapshot.checklist,
      overallStatus: snapshot.overallStatus,
      summary: snapshot.summary.slice(0, MAX_INSPECTION_SUMMARY_LENGTH),
      updatedAt: serverTimestamp(),
    });

    writePromise
      .then(() => {
        if (isMountedRef.current && !dirtyDraftRef.current) {
          setSaveState('saved');
        }
      })
      .catch(() => {
        if (isMountedRef.current) {
          setSaveState('error');
        }
      });

    if (isOnline) {
      await Promise.race([
        writePromise.catch(() => undefined),
        new Promise<void>((resolve) => {
          window.setTimeout(resolve, 1200);
        }),
      ]);
    }
  }, [inspectionId, isOnline]);

  const scheduleDraftSave = useCallback(() => {
    dirtyDraftRef.current = true;
    setSaveState('saving');

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void persistDraftNow();
    }, 800);
  }, [persistDraftNow]);

  // Flush obligatoire des saisies en attente à la fermeture / mise en arrière-plan / navigation
  useEffect(() => {
    const flushIfDirty = (): void => {
      if (dirtyDraftRef.current) {
        void persistDraftNow();
      }
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'hidden') {
        flushIfDirty();
      }
    };

    window.addEventListener('pagehide', flushIfDirty);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', flushIfDirty);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (dirtyDraftRef.current) {
        void persistDraftNow();
      }
    };
  }, [persistDraftNow]);

  const canEditDraft = Boolean(
    inspection &&
      inspection.status === 'draft' &&
      (inspection.operatorId === operatorUid || operatorRole === 'admin'),
  );
  const isReadOnly = !canEditDraft;

  const handleItemStateChange = (
    key: InspectionChecklistKey,
    nextState: ChecklistItemState,
  ): void => {
    if (!canEditDraft) {
      return;
    }

    const currentItem = checklist[key];
    const nextChecklist: Record<string, ChecklistItem> = {
      ...checklist,
      [key]: {
        ...(currentItem?.note ? { note: currentItem.note } : {}),
        state: nextState,
      },
    };
    const nextOverall = isOverallManual
      ? overallStatus
      : computeOverallStatus(nextChecklist);

    setChecklist(nextChecklist);
    if (!isOverallManual) {
      setOverallStatus(nextOverall);
    }
    latestDraftRef.current = {
      checklist: nextChecklist,
      overallStatus: nextOverall,
      summary,
    };
    scheduleDraftSave();
  };

  const handleItemNoteChange = (key: InspectionChecklistKey, rawNote: string): void => {
    if (!canEditDraft) {
      return;
    }

    const currentItem = checklist[key] ?? { state: 'na' as const };
    const trimmedOrBounded = rawNote.slice(0, MAX_CHECKLIST_NOTE_LENGTH);
    const nextChecklist: Record<string, ChecklistItem> = {
      ...checklist,
      [key]:
        trimmedOrBounded.trim().length > 0
          ? { state: currentItem.state, note: trimmedOrBounded }
          : { state: currentItem.state },
    };

    setChecklist(nextChecklist);
    latestDraftRef.current = {
      checklist: nextChecklist,
      overallStatus,
      summary,
    };
    scheduleDraftSave();
  };

  const handleMarkRemainingOk = (): void => {
    if (!canEditDraft) {
      return;
    }

    const nextChecklist: Record<string, ChecklistItem> = { ...checklist };
    let changed = false;

    for (const key of INSPECTION_CHECKLIST_KEYS) {
      const current = nextChecklist[key];
      if (!current || current.state === 'na') {
        nextChecklist[key] = {
          ...(current?.note ? { note: current.note } : {}),
          state: 'ok',
        };
        changed = true;
      }
    }

    if (!changed) {
      return;
    }

    const nextOverall = isOverallManual
      ? overallStatus
      : computeOverallStatus(nextChecklist);

    setChecklist(nextChecklist);
    if (!isOverallManual) {
      setOverallStatus(nextOverall);
    }
    latestDraftRef.current = {
      checklist: nextChecklist,
      overallStatus: nextOverall,
      summary,
    };
    scheduleDraftSave();
  };

  const handleAddPhotoForCategory = (key: InspectionChecklistKey): void => {
    setSelectedPhotoCategory(key);
    photosSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const heading = document.getElementById('photos-section-title');
    if (heading instanceof HTMLElement) {
      heading.focus({ preventScroll: true });
    }
  };

  const handleWeatherChange = (rawNote: string): void => {
    if (!canEditDraft) {
      return;
    }

    const bounded = rawNote.slice(0, MAX_CHECKLIST_NOTE_LENGTH);
    const nextChecklist: Record<string, ChecklistItem> = { ...checklist };
    if (bounded.trim().length > 0) {
      nextChecklist[WEATHER_CONTEXT_KEY] = { state: 'na', note: bounded };
    } else {
      delete nextChecklist[WEATHER_CONTEXT_KEY];
    }

    setChecklist(nextChecklist);
    latestDraftRef.current = {
      checklist: nextChecklist,
      overallStatus,
      summary,
    };
    scheduleDraftSave();
  };

  const handleOverallStatusChange = (status: InspectionOverallStatus): void => {
    if (!canEditDraft) {
      return;
    }

    setOverallStatus(status);
    setIsOverallManual(true);
    latestDraftRef.current = {
      checklist,
      overallStatus: status,
      summary,
    };
    scheduleDraftSave();
  };

  const handleRecalculateOverallStatus = (): void => {
    if (!canEditDraft) {
      return;
    }

    const nextOverall = computeOverallStatus(checklist);
    setIsOverallManual(false);
    setOverallStatus(nextOverall);
    latestDraftRef.current = {
      checklist,
      overallStatus: nextOverall,
      summary,
    };
    scheduleDraftSave();
  };

  const handleSummaryChange = (nextSummary: string): void => {
    if (!canEditDraft) {
      return;
    }

    const bounded = nextSummary.slice(0, MAX_INSPECTION_SUMMARY_LENGTH);
    setSummary(bounded);
    latestDraftRef.current = {
      checklist,
      overallStatus,
      summary: bounded,
    };
    scheduleDraftSave();
  };

  const handlePhotosCompressingChange = useCallback((next: boolean): void => {
    photosCompressingRef.current = next;
    setPhotosCompressing(next);
  }, []);

  const handleOpenPublishDialog = async (): Promise<void> => {
    setPublishError(null);
    if (photosCompressingRef.current) {
      setPublishError(t('inspection.publish.blockedCompressing'));
      return;
    }
    if (dirtyDraftRef.current) {
      await persistDraftNow();
    }
    setConfirmPublishOpen(true);
  };

  const handleCancelPublish = useCallback((): void => {
    if (!publishing) {
      setConfirmPublishOpen(false);
    }
  }, [publishing]);

  const handleConfirmPublish = async (): Promise<void> => {
    if (!inspection || !canEditDraft) {
      return;
    }

    setPublishing(true);
    setPublishError(null);

    try {
      if (photosCompressingRef.current) {
        setPublishError(t('inspection.publish.blockedCompressing'));
        return;
      }

      await waitForActivePhotoSync();

      const latestPending = await listPendingPhotos(
        inspectionId,
        undefined,
        operatorUid,
      );
      const guard = canPublishInspection({
        status: inspection.status,
        isCompressingPhotos: photosCompressingRef.current,
        pendingPhotoCount: latestPending.length,
        totalPhotoCount: inspection.photos.length + latestPending.length,
        isOnline,
      });

      if (!guard.allowed) {
        setPublishError(t('inspection.publish.errorGeneric'));
        return;
      }

      const db = getFirebaseDb();
      const inspectionRef = doc(db, COLLECTIONS.inspections, inspectionId);
      const snapshot = latestDraftRef.current;

      // Publication atomique transactionnelle : conserve le tableau `photos` serveur le plus récent
      const publishTransactionPromise = runTransaction(db, async (tx) => {
        const snap = await tx.get(inspectionRef);
        if (!snap.exists()) {
          throw new Error('INSPECTION_NOT_FOUND');
        }
        const serverData = snap.data() as Partial<Inspection>;
        if (serverData.status !== 'draft') {
          throw new Error('INSPECTION_NOT_DRAFT');
        }
        const serverPhotos = Array.isArray(serverData.photos) ? serverData.photos : [];
        if (serverPhotos.length > MAX_INSPECTION_PHOTOS) {
          throw new Error('TOO_MANY_PHOTOS');
        }

        tx.update(inspectionRef, {
          checklist: snapshot.checklist,
          overallStatus: snapshot.overallStatus,
          summary: snapshot.summary.slice(0, MAX_INSPECTION_SUMMARY_LENGTH),
          status: 'published',
          publishedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await Promise.race([
        publishTransactionPromise,
        new Promise<never>((_, reject) => {
          window.setTimeout(() => reject(new Error('PUBLISH_TIMEOUT')), PUBLISH_TIMEOUT_MS);
        }),
      ]);

      dirtyDraftRef.current = false;
      setSaveState('saved');
      setConfirmPublishOpen(false);

      window.requestAnimationFrame(() => {
        publishedNoticeTitleRef.current?.focus();
      });
    } catch {
      setPublishError(t('inspection.publish.errorGeneric'));
    } finally {
      setPublishing(false);
    }
  };

  if (!authLoading && isConfigured && (!user || user.uid !== operatorUid)) {
    return <OperatorSessionExpiredView />;
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-300 bg-white p-6 text-sm text-slate-700">
        {t('inspection.loading')}
      </div>
    );
  }

  if (notFound || !inspection) {
    return (
      <section className="space-y-4 rounded-2xl border border-slate-300 bg-white p-6 shadow-xs">
        <h1 className="font-heading text-xl font-bold text-ocean-navy">
          {t('inspection.notFoundTitle')}
        </h1>
        <p className="text-sm text-anthracite">{t('inspection.notFoundBody')}</p>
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

  const totalPhotoCount = inspection.photos.length + pendingPhotos.length;
  const publishCheck = canPublishInspection({
    status: inspection.status,
    isCompressingPhotos: photosCompressing,
    pendingPhotoCount: pendingPhotos.length,
    totalPhotoCount,
    isOnline,
  });
  const boatDisplayName = boat?.name ?? inspection.boatId;
  const portDisplayName = getPortDisplayName(inspection.portId, locale);

  return (
    <div className="space-y-6">
      {onBackInPlace ? (
        <p className="rounded-xl border border-amber-500 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950">
          {t('sync.offlineInPlaceNotice')}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onBackInPlace ? (
            <button
              type="button"
              onClick={onBackInPlace}
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              &larr; {t('sync.backToToursButton')}
            </button>
          ) : (
            <>
              <Link
                href="/terrain"
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                &larr; {t('inspection.backToList')}
              </Link>
              <Link
                href={{
                  pathname: '/terrain/boats/[boatId]',
                  params: { boatId: inspection.boatId },
                }}
                className="inline-flex min-h-11 items-center rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
              >
                {t('inspection.backToBoat')}
              </Link>
            </>
          )}
        </div>

        {canEditDraft ? (
          <span
            role={saveState === 'error' ? 'alert' : undefined}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${
              saveState === 'error'
                ? 'border-red-500 bg-red-50 text-red-950'
                : 'border-slate-400 bg-white text-ocean-navy'
            }`}
          >
            {t(`inspection.saveStatus.${saveState}`)}
          </span>
        ) : null}
      </div>

      {/* En-tête de l'inspection */}
      <section className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-riviera-blue-accessible">
              {t(`types.${inspection.type}`)}
            </p>
            {onBackInPlace ? (
              <h2 className="mt-1 font-heading text-2xl font-bold text-ocean-navy">
                {boatDisplayName}
              </h2>
            ) : (
              <h1 className="mt-1 font-heading text-2xl font-bold text-ocean-navy">
                {boatDisplayName}
              </h1>
            )}
            <p className="mt-0.5 text-sm font-medium text-slate-700">
              {portDisplayName}
              {boat?.berthZone ? ` • ${boat.berthZone}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-500 bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
              {t(`inspection.status.${inspection.status}`)}
            </span>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${OVERALL_STATUS_BADGE_CLASSES[overallStatus]}`}
            >
              {t(`overallStatus.${overallStatus}`)}
            </span>
          </div>
        </div>

        <dl className="grid gap-3 border-t border-slate-200 pt-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="font-semibold text-slate-600">{t('inspection.metaBoat')}</dt>
            <dd className="mt-0.5 font-semibold text-ocean-navy">
              {boatDisplayName}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-600">{t('inspection.metaUpdated')}</dt>
            <dd className="mt-0.5 font-semibold text-anthracite">
              {formatFirestoreDateTime(inspection.updatedAt, locale)}
            </dd>
          </div>
          {inspection.publishedAt ? (
            <div>
              <dt className="font-semibold text-slate-600">
                {t('inspection.metaPublishedAt')}
              </dt>
              <dd className="mt-0.5 font-semibold text-anthracite">
                {formatFirestoreDateTime(inspection.publishedAt, locale)}
              </dd>
            </div>
          ) : null}
        </dl>

        {inspection.status === 'published' ? (
          <div
            role="note"
            className="rounded-xl border border-ocean-navy/30 bg-pearl-grey p-4 text-sm text-ocean-navy"
          >
            <p
              id="published-notice-title"
              ref={publishedNoticeTitleRef}
              tabIndex={-1}
              className="font-semibold focus:outline-none"
            >
              {t('inspection.publishedNoticeTitle')}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-anthracite">
              {t('inspection.publishedNoticeBody')}
            </p>
          </div>
        ) : inspection.status === 'archived' ? (
          <div
            role="note"
            className="rounded-xl border border-slate-400 bg-pearl-grey p-4 text-xs text-slate-700"
          >
            {t('inspection.archivedNoticeBody')}
          </div>
        ) : !canEditDraft ? (
          <div
            role="note"
            className="rounded-xl border border-amber-500 bg-amber-50 p-4 text-xs font-semibold text-amber-950"
          >
            {t('inspection.publish.otherOperatorReadOnly')}
          </div>
        ) : null}
      </section>

      <InspectionChecklistSection
        checklist={checklist}
        overallStatus={overallStatus}
        isOverallManual={isOverallManual}
        summary={summary}
        isReadOnly={isReadOnly}
        onItemStateChange={handleItemStateChange}
        onItemNoteChange={handleItemNoteChange}
        onMarkRemainingOk={handleMarkRemainingOk}
        onAddPhotoForCategory={handleAddPhotoForCategory}
        onWeatherChange={handleWeatherChange}
        onOverallStatusChange={handleOverallStatusChange}
        onRecalculateOverallStatus={handleRecalculateOverallStatus}
        onSummaryChange={handleSummaryChange}
      />

      <InspectionPhotosSection
        sectionRef={photosSectionRef}
        inspectionId={inspectionId}
        ownerId={inspection.ownerId}
        boatId={inspection.boatId}
        uploadedPhotos={inspection.photos}
        pendingPhotos={pendingPhotos}
        selectedCategory={selectedPhotoCategory}
        onSelectedCategoryChange={setSelectedPhotoCategory}
        onCompressingChange={handlePhotosCompressingChange}
        isReadOnly={isReadOnly}
      />

      {canEditDraft ? (
        <section
          aria-labelledby="publish-section-title"
          className="space-y-4 rounded-2xl border-2 border-ocean-navy/30 bg-white p-5 shadow-xs"
        >
          <h2
            id="publish-section-title"
            className="font-heading text-lg font-bold text-ocean-navy"
          >
            {t('inspection.publish.sectionTitle')}
          </h2>

          {!publishCheck.allowed ? (
            <div className="space-y-3">
              <p
                id="publish-blocked-reason"
                role="alert"
                className="rounded-xl border border-amber-500 bg-amber-50 p-3.5 text-sm font-semibold text-amber-950"
              >
                {publishCheck.reason === 'OFFLINE'
                  ? t('inspection.publish.blockedOffline')
                  : publishCheck.reason === 'COMPRESSING_PHOTOS'
                    ? t('inspection.publish.blockedCompressing')
                    : publishCheck.reason === 'PENDING_PHOTOS'
                      ? t('inspection.publish.blockedPendingPhotos', {
                          count: pendingPhotos.length,
                        })
                      : t('inspection.publish.blockedTooManyPhotos')}
              </p>

              {publishCheck.reason === 'PENDING_PHOTOS' && isOnline ? (
                <button
                  type="button"
                  onClick={() => void triggerQueueFlush(inspectionId)}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-riviera-blue-accessible px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                >
                  {t('inspection.photosSection.syncNow', {
                    count: pendingPhotos.length,
                  })}
                </button>
              ) : null}
            </div>
          ) : null}

          <button
            type="button"
            disabled={!publishCheck.allowed}
            aria-describedby={
              !publishCheck.allowed ? 'publish-blocked-reason' : undefined
            }
            onClick={() => void handleOpenPublishDialog()}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-ocean-navy px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {t('inspection.publish.button')}
          </button>
        </section>
      ) : inspection.status !== 'draft' ? (
        <InspectionAmendmentsSection
          inspectionId={inspectionId}
          inspectionStatus={inspection.status}
          operatorUid={operatorUid}
          operatorRole={operatorRole}
        />
      ) : null}

      <InspectionPublishDialog
        open={confirmPublishOpen}
        publishing={publishing}
        errorMessage={publishError}
        onConfirm={() => void handleConfirmPublish()}
        onCancel={handleCancelPublish}
      />
    </div>
  );
}
