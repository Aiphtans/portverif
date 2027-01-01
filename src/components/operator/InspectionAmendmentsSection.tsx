'use client';

import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from 'firebase/firestore';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import {
  formatFirestoreDateTime,
  parseAmendmentDocument,
} from '@/components/operator/operator-helpers';
import type { AppLocale } from '@/i18n/routing';
import { getFirebaseDb, isFirebaseClientConfigured } from '@/lib/firebase/client';
import {
  MAX_AMENDMENT_NOTE_LENGTH,
  MAX_AMENDMENT_REASON_LENGTH,
} from '@/lib/inspections/checklist';
import {
  COLLECTIONS,
  type InspectionAmendment,
  type InspectionStatus,
  type WithId,
} from '@/types/domain';

interface InspectionAmendmentsSectionProps {
  readonly inspectionId: string;
  readonly inspectionStatus: InspectionStatus;
  readonly operatorUid: string;
  readonly operatorRole: 'admin' | 'operator';
}

export function InspectionAmendmentsSection({
  inspectionId,
  inspectionStatus,
  operatorUid,
  operatorRole,
}: InspectionAmendmentsSectionProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations('terrain.inspection.amendments');
  const { user, loading: authLoading, isConfigured } = useAuth();

  const [amendments, setAmendments] = useState<readonly WithId<InspectionAmendment>[]>(
    [],
  );
  const [loadError, setLoadError] = useState<boolean>(false);
  const [reason, setReason] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<'success' | 'validation' | 'error' | null>(
    null,
  );

  useEffect(() => {
    if (!isConfigured || !isFirebaseClientConfigured() || authLoading || !user) {
      return;
    }

    const db = getFirebaseDb();
    const amendmentsQuery = query(
      collection(db, COLLECTIONS.inspections, inspectionId, COLLECTIONS.amendments),
      orderBy('createdAt', 'asc'),
    );

    const unsubscribe = onSnapshot(
      amendmentsQuery,
      (snapshot) => {
        setAmendments(
          snapshot.docs.map((docSnap) =>
            parseAmendmentDocument(docSnap.id, docSnap.data()),
          ),
        );
        setLoadError(false);
      },
      () => {
        setLoadError(true);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authLoading, inspectionId, isConfigured, user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setFeedback(null);

    const trimmedReason = reason.trim();
    const trimmedNote = note.trim();
    if (
      trimmedReason.length === 0 ||
      trimmedReason.length > MAX_AMENDMENT_REASON_LENGTH ||
      trimmedNote.length === 0 ||
      trimmedNote.length > MAX_AMENDMENT_NOTE_LENGTH
    ) {
      setFeedback('validation');
      return;
    }

    setSubmitting(true);
    try {
      const db = getFirebaseDb();
      await addDoc(
        collection(db, COLLECTIONS.inspections, inspectionId, COLLECTIONS.amendments),
        {
          authorId: operatorUid,
          reason: trimmedReason,
          note: trimmedNote,
          createdAt: serverTimestamp(),
        },
      );
      setReason('');
      setNote('');
      setFeedback('success');
    } catch {
      setFeedback('error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="amendments-section-title"
      className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs"
    >
      <h2
        id="amendments-section-title"
        className="font-heading text-lg font-bold text-ocean-navy"
      >
        {t('title')}
      </h2>

      {loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 p-3.5 text-sm font-medium text-red-950"
        >
          {t('loadError')}
        </p>
      ) : amendments.length === 0 ? (
        <p className="rounded-xl bg-pearl-grey p-3.5 text-sm text-slate-700">
          {t('empty')}
        </p>
      ) : (
        <ol className="space-y-3">
          {amendments.map((amendment) => (
            <li
              key={amendment.id}
              className="rounded-xl border border-slate-400 bg-pearl-grey p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
                <span className="font-semibold text-ocean-navy">{amendment.reason}</span>
                <span>{formatFirestoreDateTime(amendment.createdAt, locale)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-anthracite">
                {amendment.note}
              </p>
              <p className="mt-2 text-xs text-slate-600">
                {t('authorLabel', { authorId: amendment.authorId })}
              </p>
            </li>
          ))}
        </ol>
      )}

      {inspectionStatus === 'published' && operatorRole === 'admin' ? (
        <form
          method="post"
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-3 border-t border-slate-200 pt-4"
        >
          <div>
            <label
              htmlFor="amendment-reason"
              className="block text-sm font-semibold text-ocean-navy"
            >
              {t('reasonLabel')}
            </label>
            <input
              id="amendment-reason"
              type="text"
              required
              maxLength={MAX_AMENDMENT_REASON_LENGTH}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={t('reasonPlaceholder')}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
            />
          </div>

          <div>
            <label
              htmlFor="amendment-note"
              className="block text-sm font-semibold text-ocean-navy"
            >
              {t('noteLabel')}
            </label>
            <textarea
              id="amendment-note"
              rows={3}
              required
              maxLength={MAX_AMENDMENT_NOTE_LENGTH}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('notePlaceholder')}
              className="mt-1 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
            />
          </div>

          {feedback === 'validation' ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {t('validationError')}
            </p>
          ) : null}
          {feedback === 'error' ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {t('errorGeneric')}
            </p>
          ) : null}
          {feedback === 'success' ? (
            <p role="status" className="text-sm font-semibold text-emerald-800">
              {t('success')}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-ocean-navy px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-riviera-blue-accessible focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible disabled:opacity-60"
          >
            {submitting ? t('submittingButton') : t('submitButton')}
          </button>
        </form>
      ) : inspectionStatus === 'published' ? (
        <p className="border-t border-slate-200 pt-3 text-xs text-slate-700">
          {t('adminOnlyHint')}
        </p>
      ) : null}
    </section>
  );
}
