'use client';

import { getDownloadURL, ref } from 'firebase/storage';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useOperatorSync } from '@/components/operator/OperatorSyncContext';
import { getFirebaseStorage, isFirebaseClientConfigured } from '@/lib/firebase/client';
import {
  INSPECTION_PHOTO_CATEGORIES,
  MAX_INSPECTION_PHOTOS,
  type InspectionPhotoCategory,
} from '@/lib/inspections/checklist';
import {
  compressImageFile,
  ImageCompressionError,
} from '@/lib/media/compress-image';
import {
  enqueuePhoto,
  removePendingPhoto,
  type QueuedPhotoRecord,
} from '@/lib/media/offline-photo-queue';
import type { InspectionPhoto } from '@/types/domain';

interface InspectionPhotosSectionProps {
  readonly sectionRef?: RefObject<HTMLElement | null>;
  readonly inspectionId: string;
  readonly ownerId: string;
  readonly boatId: string;
  readonly uploadedPhotos: readonly InspectionPhoto[];
  readonly pendingPhotos: readonly QueuedPhotoRecord[];
  readonly selectedCategory: InspectionPhotoCategory;
  readonly onSelectedCategoryChange: (category: InspectionPhotoCategory) => void;
  readonly onCompressingChange?: (compressing: boolean) => void;
  readonly isReadOnly: boolean;
}

function PendingPhotoThumbnail({
  blob,
  alt,
  loadingLabel,
}: {
  readonly blob: Blob;
  readonly alt: string;
  readonly loadingLabel: string;
}) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (active && typeof reader.result === 'string') {
        setDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(blob);

    return () => {
      active = false;
      if (reader.readyState === FileReader.LOADING) {
        reader.abort();
      }
    };
  }, [blob]);

  if (!dataUrl) {
    return (
      <div className="flex h-full w-full items-center justify-center px-3 text-center text-xs font-medium text-slate-700">
        {loadingLabel}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={dataUrl} alt={alt} className="h-full w-full object-cover" />
  );
}

export function InspectionPhotosSection({
  sectionRef,
  inspectionId,
  ownerId,
  boatId,
  uploadedPhotos,
  pendingPhotos,
  selectedCategory,
  onSelectedCategoryChange,
  onCompressingChange,
  isReadOnly,
}: InspectionPhotosSectionProps) {
  const t = useTranslations('terrain');
  const { user } = useAuth();
  const { isOnline, syncState, refreshQueue, triggerQueueFlush } = useOperatorSync();

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const fetchedPathsRef = useRef<Set<string>>(new Set());

  const [caption, setCaption] = useState<string>('');
  const [compressing, setCompressing] = useState<boolean>(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);

  const [uploadedPreviewUrls, setUploadedPreviewUrls] = useState<
    Readonly<Record<string, string>>
  >({});

  const totalPhotoCount = uploadedPhotos.length + pendingPhotos.length;
  const maxReached = totalPhotoCount >= MAX_INSPECTION_PHOTOS;

  // Aperçus Cloud Storage des photos déjà envoyées (uniquement les nouveaux chemins non encore résolus)
  useEffect(() => {
    if (!isOnline || !isFirebaseClientConfigured() || uploadedPhotos.length === 0) {
      return;
    }

    const missingPaths = uploadedPhotos
      .map((photo) => photo.storagePath)
      .filter((storagePath) => !fetchedPathsRef.current.has(storagePath));

    if (missingPaths.length === 0) {
      return;
    }

    let cancelled = false;
    const storage = getFirebaseStorage();

    const loadUrls = async () => {
      const entries = await Promise.all(
        missingPaths.map(async (storagePath) => {
          try {
            const url = await getDownloadURL(ref(storage, storagePath));
            return [storagePath, url] as const;
          } catch {
            return [storagePath, ''] as const;
          }
        }),
      );

      if (cancelled) {
        return;
      }

      const nextAdditions: Record<string, string> = {};
      for (const [storagePath, url] of entries) {
        if (url) {
          fetchedPathsRef.current.add(storagePath);
          nextAdditions[storagePath] = url;
        }
      }

      if (Object.keys(nextAdditions).length > 0) {
        setUploadedPreviewUrls((prev) => ({ ...prev, ...nextAdditions }));
      }
    };

    void loadUrls();
    return () => {
      cancelled = true;
    };
  }, [isOnline, uploadedPhotos]);

  const getCategoryLabel = (category: InspectionPhotoCategory | undefined): string => {
    if (!category || category === 'general') {
      return t('photoCategories.general');
    }
    return t(`checklist.${category}.label`);
  };

  const handleFilesSelected = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const fileList = event.target.files ? [...event.target.files] : [];
    event.target.value = '';
    if (fileList.length === 0 || isReadOnly || maxReached) {
      return;
    }

    setCaptureError(null);
    setCompressing(true);
    onCompressingChange?.(true);

    const remainingSlots = MAX_INSPECTION_PHOTOS - totalPhotoCount;
    const filesToProcess = fileList.slice(0, remainingSlots);
    let enqueuedAny = false;

    try {
      for (const file of filesToProcess) {
        const compressed = await compressImageFile(file);
        await enqueuePhoto({
          operatorUid: user?.uid,
          inspectionId,
          ownerId,
          boatId,
          category: selectedCategory,
          caption,
          takenAt: Date.now(),
          mimeType: compressed.mimeType,
          width: compressed.width,
          height: compressed.height,
          blob: compressed.blob,
        });
        enqueuedAny = true;
      }

      if (fileList.length > remainingSlots) {
        setCaptureError(t('inspection.photosSection.maxReached'));
      }

      if (enqueuedAny) {
        setCaption('');
        await refreshQueue();
        if (isOnline) {
          await triggerQueueFlush(inspectionId);
        }
      }
    } catch (err) {
      if (enqueuedAny) {
        await refreshQueue();
      }
      if (err instanceof ImageCompressionError) {
        if (err.code === 'FILE_TOO_LARGE') {
          setCaptureError(t('inspection.photosSection.errTooLarge'));
        } else if (err.code === 'UNSUPPORTED_TYPE') {
          setCaptureError(t('inspection.photosSection.errUnsupported'));
        } else {
          setCaptureError(t('inspection.photosSection.errGeneric'));
        }
      } else {
        setCaptureError(t('inspection.photosSection.errGeneric'));
      }
    } finally {
      setCompressing(false);
      onCompressingChange?.(false);
    }
  };

  const handleRemovePending = async (photoId: string): Promise<void> => {
    try {
      await removePendingPhoto(photoId);
      setConfirmRemoveId(null);
      await refreshQueue();
    } catch {
      setCaptureError(t('inspection.photosSection.errGeneric'));
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="photos-section-title"
      className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2
            id="photos-section-title"
            tabIndex={-1}
            className="font-heading text-lg font-bold text-ocean-navy focus:outline-none"
          >
            {t('inspection.photosSection.title')}
          </h2>
          <p className="mt-1 text-xs text-slate-700">
            {t('inspection.photosSection.subtitle')}
          </p>
        </div>
        <span className="rounded-full border border-slate-400 bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
          {t('inspection.photosSection.counter', {
            count: totalPhotoCount,
            max: MAX_INSPECTION_PHOTOS,
          })}
        </span>
      </div>

      {!isReadOnly ? (
        <div className="space-y-3 rounded-xl border border-slate-400 bg-pearl-grey p-4">
          {!isOnline ? (
            <p className="rounded-lg border border-amber-500 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
              {t('inspection.photosSection.offlineBanner')}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="photo-category-select"
                className="block text-xs font-semibold text-ocean-navy"
              >
                {t('inspection.photosSection.categoryLabel')}
              </label>
              <select
                id="photo-category-select"
                value={selectedCategory}
                onChange={(event) =>
                  onSelectedCategoryChange(
                    event.target.value as InspectionPhotoCategory,
                  )
                }
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3 py-2 text-sm text-anthracite focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
              >
                {INSPECTION_PHOTO_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {getCategoryLabel(category)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="photo-caption-input"
                className="block text-xs font-semibold text-ocean-navy"
              >
                {t('inspection.photosSection.captionLabel')}
              </label>
              <input
                id="photo-caption-input"
                type="text"
                maxLength={240}
                value={caption}
                onChange={(event) => setCaption(event.target.value)}
                placeholder={t('inspection.photosSection.captionPlaceholder')}
                className="mt-1 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3 py-2 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
              />
            </div>
          </div>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
            onChange={(event) => void handleFilesSelected(event)}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
            onChange={(event) => void handleFilesSelected(event)}
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={compressing || maxReached}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ocean-navy px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {compressing
                ? t('inspection.photosSection.compressing')
                : t('inspection.photosSection.captureCameraButton')}
            </button>

            <button
              type="button"
              disabled={compressing || maxReached}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-ocean-navy bg-white px-5 py-3 text-sm font-semibold text-ocean-navy transition-colors hover:bg-ocean-navy hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {t('inspection.photosSection.pickGalleryButton')}
            </button>

            {pendingPhotos.length > 0 && isOnline ? (
              <button
                type="button"
                disabled={syncState === 'syncing'}
                onClick={() => void triggerQueueFlush(inspectionId)}
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-riviera-blue-accessible px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-ocean-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:opacity-60"
              >
                {syncState === 'syncing'
                  ? t('inspection.photosSection.syncingNow')
                  : t('inspection.photosSection.syncNow', { count: pendingPhotos.length })}
              </button>
            ) : null}
          </div>

          {maxReached ? (
            <p className="text-xs font-semibold text-amber-900">
              {t('inspection.photosSection.maxReached')}
            </p>
          ) : null}

          {captureError ? (
            <p
              role="alert"
              className="rounded-lg border border-red-400 bg-red-50 px-3 py-2 text-xs font-semibold text-red-950"
            >
              {captureError}
            </p>
          ) : null}
        </div>
      ) : null}

      {totalPhotoCount === 0 ? (
        <p className="rounded-xl bg-pearl-grey p-4 text-sm text-slate-700">
          {t('inspection.photosSection.empty')}
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pendingPhotos.map((record) => {
            const statusText =
              record.status === 'uploading'
                ? t('inspection.photosSection.uploadingBadge')
                : record.status === 'error'
                  ? t('inspection.photosSection.errorBadge')
                  : t('inspection.photosSection.pendingBadge');
            const badgeStyle =
              record.status === 'error'
                ? 'border-red-600 bg-red-50 text-red-950'
                : 'border-amber-600 bg-amber-50 text-amber-950';
            const cardBorder =
              record.status === 'error' ? 'border-red-500' : 'border-amber-500';
            const confirmingThis = confirmRemoveId === record.id;

            return (
              <article
                key={record.id}
                className={`flex flex-col justify-between gap-2 rounded-xl border-2 ${cardBorder} bg-white p-3`}
              >
                <div className="space-y-2">
                  <div className="aspect-video overflow-hidden rounded-lg bg-slate-100">
                    <PendingPhotoThumbnail
                      blob={record.blob}
                      alt={record.caption ?? getCategoryLabel(record.category)}
                      loadingLabel={t('inspection.photosSection.loadingPreview')}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-ocean-navy">
                      {getCategoryLabel(record.category)}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${badgeStyle}`}
                    >
                      {statusText}
                    </span>
                  </div>
                  {record.caption ? (
                    <p className="text-xs text-anthracite">{record.caption}</p>
                  ) : null}
                  <p className="text-xs text-slate-600">
                    {Math.round(record.sizeBytes / 1024)}{' '}
                    {t('inspection.photosSection.unitKb')} • {record.width}×{record.height}
                  </p>
                </div>

                {!isReadOnly ? (
                  confirmingThis ? (
                    <div className="space-y-2 rounded-lg border border-red-300 bg-red-50 p-2.5">
                      <p className="text-xs font-semibold text-red-950">
                        {t('inspection.photosSection.removeConfirm')}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleRemovePending(record.id)}
                          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                        >
                          {t('inspection.photosSection.confirmRemoveAction')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-500 bg-white px-3 py-1.5 text-xs font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                        >
                          {t('inspection.photosSection.cancelRemoveAction')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(record.id)}
                      className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-500 bg-pearl-grey px-3 py-1.5 text-xs font-semibold text-ocean-navy hover:bg-red-50 hover:text-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                    >
                      {t('inspection.photosSection.removePending')}
                    </button>
                  )
                ) : null}
              </article>
            );
          })}

          {uploadedPhotos.map((photo) => {
            const downloadUrl = uploadedPreviewUrls[photo.storagePath];
            return (
              <article
                key={photo.storagePath}
                className="flex flex-col gap-2 rounded-xl border border-slate-400 bg-white p-3"
              >
                <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-pearl-grey">
                  {downloadUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={downloadUrl}
                      alt={photo.caption ?? getCategoryLabel(photo.category)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="px-3 text-center text-xs font-medium text-slate-700">
                      {t('inspection.photosSection.previewUnavailable')}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-ocean-navy">
                    {getCategoryLabel(photo.category)}
                  </span>
                  <span className="rounded-full border border-emerald-700 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-950">
                    {t('inspection.photosSection.uploadedBadge')}
                  </span>
                </div>

                {photo.caption ? (
                  <p className="text-xs text-anthracite">{photo.caption}</p>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
