'use client';

import { useTranslations } from 'next-intl';
import {
  CHECKLIST_ITEM_STATES,
  INSPECTION_CHECKLIST_KEYS,
  MAX_CHECKLIST_NOTE_LENGTH,
  MAX_INSPECTION_SUMMARY_LENGTH,
  WEATHER_CONTEXT_KEY,
} from '@/lib/inspections/checklist';
import type {
  ChecklistItem,
  ChecklistItemState,
  InspectionChecklistKey,
  InspectionOverallStatus,
} from '@/types/domain';

interface InspectionChecklistSectionProps {
  readonly checklist: Readonly<Record<string, ChecklistItem>>;
  readonly overallStatus: InspectionOverallStatus;
  readonly isOverallManual: boolean;
  readonly summary: string;
  readonly isReadOnly: boolean;
  readonly onItemStateChange: (
    key: InspectionChecklistKey,
    nextState: ChecklistItemState,
  ) => void;
  readonly onItemNoteChange: (key: InspectionChecklistKey, note: string) => void;
  readonly onMarkRemainingOk: () => void;
  readonly onAddPhotoForCategory: (key: InspectionChecklistKey) => void;
  readonly onWeatherChange: (note: string) => void;
  readonly onOverallStatusChange: (status: InspectionOverallStatus) => void;
  readonly onRecalculateOverallStatus: () => void;
  readonly onSummaryChange: (summary: string) => void;
}

const STATE_SYMBOLS: Readonly<Record<ChecklistItemState, string>> = {
  ok: '✓',
  watch: '!',
  urgent: '✕',
  na: '—',
};

const ACTIVE_STATE_CLASSES: Readonly<Record<ChecklistItemState, string>> = {
  ok: 'border-emerald-800 bg-emerald-800 text-white',
  watch: 'border-amber-800 bg-amber-800 text-white',
  urgent: 'border-red-800 bg-red-800 text-white',
  na: 'border-slate-700 bg-slate-700 text-white',
};

const OVERALL_OPTIONS: readonly InspectionOverallStatus[] = ['ok', 'watch', 'urgent'];

const ACTIVE_OVERALL_CLASSES: Readonly<Record<InspectionOverallStatus, string>> = {
  ok: 'border-emerald-800 bg-emerald-800 text-white',
  watch: 'border-amber-800 bg-amber-800 text-white',
  urgent: 'border-red-800 bg-red-800 text-white',
};

export function InspectionChecklistSection({
  checklist,
  overallStatus,
  isOverallManual,
  summary,
  isReadOnly,
  onItemStateChange,
  onItemNoteChange,
  onMarkRemainingOk,
  onAddPhotoForCategory,
  onWeatherChange,
  onOverallStatusChange,
  onRecalculateOverallStatus,
  onSummaryChange,
}: InspectionChecklistSectionProps) {
  const t = useTranslations('terrain');
  const weatherNote = checklist[WEATHER_CONTEXT_KEY]?.note ?? '';
  const hasNaRemaining = INSPECTION_CHECKLIST_KEYS.some(
    (key) => (checklist[key]?.state ?? 'na') === 'na',
  );

  return (
    <div className="space-y-6">
      {/* Contexte météo */}
      <section
        aria-labelledby="weather-section-title"
        className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs"
      >
        <h2
          id="weather-section-title"
          className="font-heading text-base font-bold text-ocean-navy"
        >
          {t('inspection.weather.title')}
        </h2>

        {isReadOnly ? (
          <p className="mt-2 rounded-xl bg-pearl-grey p-3 text-sm text-anthracite">
            {weatherNote || t('inspection.weather.empty')}
          </p>
        ) : (
          <>
            <label htmlFor="inspection-weather-input" className="sr-only">
              {t('inspection.weather.title')}
            </label>
            <input
              id="inspection-weather-input"
              type="text"
              maxLength={MAX_CHECKLIST_NOTE_LENGTH}
              value={weatherNote}
              onChange={(event) => onWeatherChange(event.target.value)}
              placeholder={t('inspection.weather.placeholder')}
              className="mt-2 min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2.5 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
            />
          </>
        )}
      </section>

      {/* 8 points de contrôle */}
      <section
        aria-labelledby="checklist-section-title"
        className="space-y-4 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="checklist-section-title"
              className="font-heading text-lg font-bold text-ocean-navy"
            >
              {t('inspection.checklistSection.title')}
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              {t('inspection.checklistSection.subtitle')}
            </p>
          </div>

          {!isReadOnly && hasNaRemaining ? (
            <button
              type="button"
              onClick={onMarkRemainingOk}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border-2 border-emerald-800 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-950 transition-colors hover:bg-emerald-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
            >
              ✓ {t('inspection.checklistSection.markRemainingOk')}
            </button>
          ) : null}
        </div>

        <div className="space-y-4">
          {INSPECTION_CHECKLIST_KEYS.map((key) => {
            const item = checklist[key] ?? { state: 'na' as const };
            const noteId = `checklist-note-${key}`;
            const headingId = `checklist-heading-${key}`;
            const itemLabel = t(`checklist.${key}.label`);

            return (
              <div
                key={key}
                role="group"
                aria-labelledby={headingId}
                className="space-y-3 rounded-xl border border-slate-400 bg-pearl-grey/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    id={headingId}
                    className="px-1 font-heading text-base font-bold text-ocean-navy"
                  >
                    {itemLabel}
                  </h3>
                  {!isReadOnly ? (
                    <button
                      type="button"
                      aria-label={t('inspection.checklistSection.addPhotoAria', {
                        item: itemLabel,
                      })}
                      onClick={() => onAddPhotoForCategory(key)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-500 bg-white px-3 py-1.5 text-xs font-semibold text-ocean-navy hover:bg-ocean-navy hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
                    >
                      {t('inspection.checklistSection.addPhotoForItem')}
                    </button>
                  ) : null}
                </div>

                <p className="text-xs leading-relaxed text-slate-700">
                  {t(`checklist.${key}.hint`)}
                </p>

                {isReadOnly ? (
                  <div className="space-y-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${ACTIVE_STATE_CLASSES[item.state]}`}
                    >
                      <span aria-hidden="true">{STATE_SYMBOLS[item.state]}</span>
                      <span>{t(`checklistStates.${item.state}`)}</span>
                    </span>
                    {item.note ? (
                      <p className="rounded-lg bg-white p-2.5 text-sm text-anthracite">
                        {item.note}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {CHECKLIST_ITEM_STATES.map((stateOption) => {
                        const selected = item.state === stateOption;
                        return (
                          <button
                            key={stateOption}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => onItemStateChange(key, stateOption)}
                            className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
                              selected
                                ? ACTIVE_STATE_CLASSES[stateOption]
                                : 'border-slate-500 bg-white text-ocean-navy hover:border-ocean-navy'
                            }`}
                          >
                            <span aria-hidden="true">{STATE_SYMBOLS[stateOption]}</span>
                            <span>{t(`checklistStates.${stateOption}`)}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div>
                      <label htmlFor={noteId} className="sr-only">
                        {t('inspection.checklistSection.noteLabel', {
                          item: itemLabel,
                        })}
                      </label>
                      <input
                        id={noteId}
                        type="text"
                        maxLength={MAX_CHECKLIST_NOTE_LENGTH}
                        value={item.note ?? ''}
                        onChange={(event) => onItemNoteChange(key, event.target.value)}
                        placeholder={t('inspection.checklistSection.notePlaceholder')}
                        className="min-h-11 w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2 text-sm text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* État global du rapport */}
      <section
        aria-labelledby="overall-status-title"
        className="space-y-3 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="overall-status-title"
              className="font-heading text-lg font-bold text-ocean-navy"
            >
              {t('inspection.checklistSection.overallTitle')}
            </h2>
            <p className="mt-1 text-xs text-slate-700">
              {isOverallManual
                ? t('inspection.checklistSection.overallHintManual')
                : t('inspection.checklistSection.overallHintAuto')}
            </p>
          </div>
          <span className="rounded-full border border-slate-400 bg-pearl-grey px-3 py-1 text-xs font-semibold text-ocean-navy">
            {isOverallManual
              ? t('inspection.checklistSection.manualBadge')
              : t('inspection.checklistSection.autoBadge')}
          </span>
        </div>

        {isReadOnly ? (
          <div>
            <span
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 px-5 py-2.5 text-sm font-semibold ${ACTIVE_OVERALL_CLASSES[overallStatus]}`}
            >
              <span aria-hidden="true">{STATE_SYMBOLS[overallStatus]}</span>
              <span>{t(`overallStatus.${overallStatus}`)}</span>
            </span>
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-3">
            {OVERALL_OPTIONS.map((option) => {
              const selected = overallStatus === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onOverallStatusChange(option)}
                  className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible ${
                    selected
                      ? ACTIVE_OVERALL_CLASSES[option]
                      : 'border-slate-500 bg-pearl-grey text-ocean-navy hover:border-ocean-navy'
                  }`}
                >
                  <span aria-hidden="true">{STATE_SYMBOLS[option]}</span>
                  <span>{t(`overallStatus.${option}`)}</span>
                </button>
              );
            })}
          </div>
        )}

        {!isReadOnly && isOverallManual ? (
          <button
            type="button"
            onClick={onRecalculateOverallStatus}
            className="inline-flex min-h-11 items-center rounded-xl border border-slate-500 bg-white px-4 py-2 text-xs font-semibold text-ocean-navy hover:bg-pearl-grey focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-riviera-blue-accessible"
          >
            {t('inspection.checklistSection.recalculate')}
          </button>
        ) : null}
      </section>

      {/* Synthèse générale */}
      <section
        aria-labelledby="summary-section-title"
        className="space-y-2 rounded-2xl border border-slate-300 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="summary-section-title"
            className="font-heading text-lg font-bold text-ocean-navy"
          >
            {t('inspection.summarySection.title')}
          </h2>
          {!isReadOnly ? (
            <span className="text-xs font-medium text-slate-700">
              {t('inspection.summarySection.charCount', {
                count: summary.length,
                max: MAX_INSPECTION_SUMMARY_LENGTH,
              })}
            </span>
          ) : null}
        </div>

        {isReadOnly ? (
          <p className="whitespace-pre-wrap rounded-xl bg-pearl-grey p-3.5 text-sm leading-relaxed text-anthracite">
            {summary || t('inspection.summarySection.empty')}
          </p>
        ) : (
          <>
            <label htmlFor="inspection-summary-input" className="sr-only">
              {t('inspection.summarySection.title')}
            </label>
            <textarea
              id="inspection-summary-input"
              rows={4}
              maxLength={MAX_INSPECTION_SUMMARY_LENGTH}
              value={summary}
              onChange={(event) => onSummaryChange(event.target.value)}
              placeholder={t('inspection.summarySection.placeholder')}
              className="w-full rounded-xl border border-slate-500 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-anthracite placeholder:text-slate-600 focus:border-riviera-blue-accessible focus:outline-2 focus:outline-offset-2 focus:outline-riviera-blue-accessible"
            />
          </>
        )}
      </section>
    </div>
  );
}
