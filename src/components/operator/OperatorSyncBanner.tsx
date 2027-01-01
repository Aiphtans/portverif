'use client';

import { useTranslations } from 'next-intl';
import { useAuth } from '@/components/auth/AuthProvider';
import { useOperatorSync } from '@/components/operator/OperatorSyncContext';

export function OperatorSyncBanner() {
  const t = useTranslations('terrain.sync');
  const { isConfigured } = useAuth();
  const {
    isOnline,
    pendingCount,
    errorCount,
    syncState,
    persistenceMode,
    triggerQueueFlush,
  } = useOperatorSync();

  const renderStatusBadge = () => {
    if (syncState === 'syncing') {
      return (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-riviera-blue-accessible bg-sky-50 px-3.5 py-2 text-ocean-navy"
        >
          <span className="inline-flex items-center gap-2 text-sm font-semibold">
            <span
              className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-riviera-blue-accessible motion-reduce:animate-none"
              aria-hidden="true"
            />
            {t('syncingPhotos', { count: Math.max(pendingCount, 1) })}
          </span>
        </div>
      );
    }

    if (!isOnline) {
      return (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-600 bg-amber-50 px-3.5 py-2 text-amber-950"
        >
          <span className="inline-flex items-center gap-2 text-sm font-semibold">
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 6Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                clipRule="evenodd"
              />
            </svg>
            {t('offlineDraft')}
          </span>
          {pendingCount > 0 ? (
            <span className="rounded-full border border-amber-700 bg-white px-2.5 py-0.5 text-xs font-semibold text-amber-950">
              {t('pendingHint', { count: pendingCount })}
            </span>
          ) : null}
        </div>
      );
    }

    if (syncState === 'error' || errorCount > 0) {
      return (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500 bg-red-50 px-3.5 py-2 text-red-950"
        >
          <span className="inline-flex items-center gap-2 text-sm font-semibold">
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                clipRule="evenodd"
              />
            </svg>
            {t('errorRecoverable', { count: Math.max(errorCount, pendingCount) })}
          </span>
          <button
            type="button"
            onClick={() => void triggerQueueFlush()}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-ocean-navy px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('retry')}
          </button>
        </div>
      );
    }

    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-1.5 text-emerald-950"
      >
        <span className="inline-flex items-center gap-2 text-sm font-semibold">
          <svg
            aria-hidden="true"
            className="h-4 w-4 shrink-0"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
              clipRule="evenodd"
            />
          </svg>
          {t('online')}
        </span>

        {pendingCount > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-emerald-700 bg-white px-2.5 py-0.5 text-xs font-semibold text-emerald-950">
              {t('pendingHint', { count: pendingCount })}
            </span>
            <button
              type="button"
              onClick={() => void triggerQueueFlush()}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-ocean-navy px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              {t('syncNow')}
            </button>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="space-y-1.5 border-t border-slate-200 bg-pearl-grey px-4 py-2 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-1.5">
        {renderStatusBadge()}

        {!isConfigured ? (
          <p className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950">
            {t('firebaseUnconfigured')}
          </p>
        ) : null}

        {persistenceMode === 'memory' ? (
          <p className="rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950">
            {t('memoryCacheFallback')}
          </p>
        ) : null}
      </div>
    </div>
  );
}
