'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppLocale } from '@/i18n/routing';
import {
  buildOwnerPhotoApiUrl,
  formatOwnerDateTime,
} from '@/lib/inspections/owner-report';
import type { InspectionPhoto } from '@/types/domain';

interface ReportPhotoGalleryProps {
  readonly inspectionId: string;
  readonly photos: readonly InspectionPhoto[];
}

export function ReportPhotoGallery({
  inspectionId,
  photos,
}: ReportPhotoGalleryProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('dashboard.report');
  const tCategories = useTranslations('dashboard.photoCategories');

  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [failedIndices, setFailedIndices] = useState<ReadonlySet<number>>(
    () => new Set(),
  );

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const prevButtonRef = useRef<HTMLButtonElement | null>(null);
  const nextButtonRef = useRef<HTMLButtonElement | null>(null);
  const triggerRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const lastOpenedIndexRef = useRef<number | null>(null);

  const markFailed = useCallback((index: number) => {
    setFailedIndices((prev) => {
      if (prev.has(index)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(index);
      return next;
    });
  }, []);

  const closeLightbox = useCallback(() => {
    const returnIndex = lastOpenedIndexRef.current;
    setActiveIndex(null);
    if (returnIndex !== null) {
      requestAnimationFrame(() => {
        triggerRefs.current.get(returnIndex)?.focus();
      });
    }
  }, []);

  const openLightbox = useCallback((index: number) => {
    lastOpenedIndexRef.current = index;
    setActiveIndex(index);
  }, []);

  const goPrevious = useCallback(() => {
    setActiveIndex((current) => {
      if (current === null || current <= 0) {
        return current;
      }
      const nextVal = current - 1;
      if (nextVal === 0 && document.activeElement === prevButtonRef.current) {
        requestAnimationFrame(() => {
          const target =
            nextButtonRef.current && !nextButtonRef.current.disabled
              ? nextButtonRef.current
              : closeButtonRef.current;
          target?.focus();
        });
      }
      return nextVal;
    });
  }, []);

  const goNext = useCallback(() => {
    setActiveIndex((current) => {
      if (current === null || current >= photos.length - 1) {
        return current;
      }
      const nextVal = current + 1;
      if (
        nextVal === photos.length - 1 &&
        document.activeElement === nextButtonRef.current
      ) {
        requestAnimationFrame(() => {
          const target =
            prevButtonRef.current && !prevButtonRef.current.disabled
              ? prevButtonRef.current
              : closeButtonRef.current;
          target?.focus();
        });
      }
      return nextVal;
    });
  }, [photos.length]);

  const isOpen = activeIndex !== null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrevious();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
        return;
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLButtonElement>(
            'button:not(:disabled)',
          ),
        );
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) {
          return;
        }

        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeLightbox, goNext, goPrevious]);

  const resolveCategoryLabel = (photo: InspectionPhoto): string => {
    const categoryKey = photo.category ?? 'general';
    return tCategories(categoryKey);
  };

  if (photos.length === 0) {
    return (
      <section className="print-avoid-break rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="font-heading text-lg font-bold text-ocean-navy">
            {t('photosTitle')}
          </h2>
          <span className="rounded-full bg-pearl-grey px-3 py-1 text-xs font-semibold text-slate-700">
            {t('photosCount', { count: 0 })}
          </span>
        </div>
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-pearl-grey p-5 text-sm text-slate-700">
          {t('photosEmpty')}
        </p>
      </section>
    );
  }

  const activePhoto = activeIndex !== null ? photos[activeIndex] ?? null : null;

  return (
    <section
      aria-labelledby="report-photos-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h2
          id="report-photos-heading"
          className="font-heading text-lg font-bold text-ocean-navy"
        >
          {t('photosTitle')}
        </h2>
        <span className="rounded-full bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
          {t('photosCount', { count: photos.length })}
        </span>
      </div>

      <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo, index) => {
          const photoUrl = buildOwnerPhotoApiUrl(inspectionId, index);
          const categoryLabel = resolveCategoryLabel(photo);
          const captionText = photo.caption?.trim() || categoryLabel;
          const isFailed = failedIndices.has(index);
          const takenAtFormatted = photo.takenAt
            ? formatOwnerDateTime(photo.takenAt, locale)
            : null;

          return (
            <li
              key={`${photo.storagePath}-${index}`}
              className="print-avoid-break rounded-xl border border-slate-200 bg-pearl-grey/60"
            >
              <button
                ref={(el) => {
                  if (el) {
                    triggerRefs.current.set(index, el);
                  } else {
                    triggerRefs.current.delete(index);
                  }
                }}
                type="button"
                onClick={() => openLightbox(index)}
                aria-label={t('openPhotoAria', { caption: captionText })}
                className="group relative block aspect-4/3 w-full rounded-t-xl bg-slate-100 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible print:pointer-events-none"
              >
                <span className="relative block h-full w-full overflow-hidden rounded-t-xl">
                  {isFailed ? (
                    <span className="flex h-full w-full items-center justify-center px-4 text-center text-xs font-medium text-slate-700">
                      {t('photoUnavailable')}
                    </span>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photoUrl}
                      alt={captionText}
                      onError={() => markFailed(index)}
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  )}
                  <span className="print-status-badge absolute left-2.5 top-2.5 rounded-full bg-ocean-navy/90 px-2.5 py-0.5 text-[11px] font-semibold text-white print:border print:border-ocean-navy print:bg-white print:text-ocean-navy">
                    {categoryLabel}
                  </span>
                </span>
              </button>

              <div className="space-y-1 p-3.5">
                {photo.caption?.trim() ? (
                  <p className="text-sm font-medium text-anthracite">
                    {photo.caption}
                  </p>
                ) : (
                  <p className="text-sm font-medium text-slate-700">{categoryLabel}</p>
                )}
                {takenAtFormatted ? (
                  <p className="text-xs text-slate-600">
                    {t('photoTakenAt', { date: takenAtFormatted })}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {activeIndex !== null && activePhoto ? (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={t('lightbox.dialogAria')}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-slate-950/95 p-4 text-white sm:p-6 print:hidden"
        >
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-200">
              {t('lightbox.counter', {
                current: activeIndex + 1,
                total: photos.length,
              })}
              <span className="ml-3 hidden text-xs font-normal text-slate-300 sm:inline">
                {resolveCategoryLabel(activePhoto)}
              </span>
            </p>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={closeLightbox}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-400 bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise"
            >
              {t('lightbox.closeButton')}
            </button>
          </div>

          <div className="mx-auto my-4 flex min-h-0 w-full max-w-5xl flex-1 flex-wrap items-center justify-center gap-3 sm:flex-nowrap">
            <button
              ref={prevButtonRef}
              type="button"
              disabled={activeIndex === 0}
              onClick={goPrevious}
              aria-label={t('lightbox.previousButton')}
              className="order-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-slate-500 bg-slate-900/90 px-4 text-base font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise disabled:cursor-not-allowed disabled:opacity-40 sm:order-1 sm:px-3"
            >
              ←
            </button>

            <div className="order-1 flex max-h-[64vh] w-full items-center justify-center overflow-hidden rounded-xl bg-black/40 p-2 sm:order-2 sm:max-h-[72vh] sm:w-auto sm:flex-1">
              {failedIndices.has(activeIndex) ? (
                <p className="px-6 py-12 text-center text-sm text-slate-200">
                  {t('photoUnavailable')}
                </p>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={buildOwnerPhotoApiUrl(inspectionId, activeIndex)}
                  alt={activePhoto.caption?.trim() || resolveCategoryLabel(activePhoto)}
                  onError={() => markFailed(activeIndex)}
                  className="max-h-[60vh] w-auto max-w-full rounded-lg object-contain sm:max-h-[68vh]"
                />
              )}
            </div>

            <button
              ref={nextButtonRef}
              type="button"
              disabled={activeIndex === photos.length - 1}
              onClick={goNext}
              aria-label={t('lightbox.nextButton')}
              className="order-3 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-slate-500 bg-slate-900/90 px-4 text-base font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise disabled:cursor-not-allowed disabled:opacity-40 sm:px-3"
            >
              →
            </button>
          </div>

          <div className="mx-auto w-full max-w-5xl space-y-1 border-t border-slate-800 pt-3 text-center">
            <p className="text-sm font-medium text-white">
              {activePhoto.caption?.trim() || resolveCategoryLabel(activePhoto)}
            </p>
            {activePhoto.takenAt ? (
              <p className="text-xs text-slate-300">
                {t('photoTakenAt', {
                  date: formatOwnerDateTime(activePhoto.takenAt, locale),
                })}
              </p>
            ) : null}
            <p className="text-xs text-slate-400">{t('lightbox.keyboardHint')}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
