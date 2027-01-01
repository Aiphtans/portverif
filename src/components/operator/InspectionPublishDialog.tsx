'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

interface InspectionPublishDialogProps {
  readonly open: boolean;
  readonly publishing: boolean;
  readonly errorMessage: string | null;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const selector =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return [...container.querySelectorAll<HTMLElement>(selector)].filter(
    (element) => element.offsetParent !== null || element.getClientRects().length > 0,
  );
}

export function InspectionPublishDialog({
  open,
  publishing,
  errorMessage,
  onConfirm,
  onCancel,
}: InspectionPublishDialogProps) {
  const t = useTranslations('terrain.inspection.publish');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCancelRef = useRef(onCancel);
  const publishingRef = useRef(publishing);

  useEffect(() => {
    onCancelRef.current = onCancel;
    publishingRef.current = publishing;
  }, [onCancel, publishing]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && !publishingRef.current) {
        event.preventDefault();
        onCancelRef.current();
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = getFocusableElements(dialogRef.current);
        if (focusables.length === 0) {
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) {
          return;
        }

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      const previous = previousFocusRef.current;
      if (previous && previous.isConnected) {
        previous.focus();
      }
      previousFocusRef.current = null;
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="publish-confirm-title"
      aria-describedby="publish-confirm-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg space-y-4 rounded-2xl border-2 border-ocean-navy bg-white p-6 shadow-xl"
      >
        <h2
          id="publish-confirm-title"
          className="font-heading text-xl font-bold text-ocean-navy"
        >
          {t('confirmTitle')}
        </h2>

        <p id="publish-confirm-desc" className="text-sm leading-relaxed text-anthracite">
          {t('confirmBody')}
        </p>

        <ul className="list-disc space-y-1.5 pl-5 text-sm text-anthracite">
          <li>{t('confirmBullet1')}</li>
          <li>{t('confirmBullet2')}</li>
        </ul>

        {errorMessage ? (
          <p
            role="alert"
            className="rounded-xl border border-red-400 bg-red-50 p-3 text-sm font-medium text-red-950"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={publishing}
            onClick={onCancel}
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-500 bg-white px-5 py-2.5 text-sm font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:opacity-60"
          >
            {t('cancelButton')}
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={onConfirm}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-ocean-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:opacity-60"
          >
            {publishing ? t('publishing') : t('confirmButton')}
          </button>
        </div>
      </div>
    </div>
  );
}
