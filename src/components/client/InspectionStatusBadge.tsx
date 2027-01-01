'use client';

import type {
  ChecklistItemState,
  InspectionOverallStatus,
} from '@/types/domain';

type BadgeVariant = InspectionOverallStatus | ChecklistItemState;

const BADGE_STYLE_MAP: Readonly<Record<BadgeVariant, string>> = {
  ok: 'border-emerald-600 bg-emerald-50 text-emerald-950',
  watch: 'border-amber-600 bg-amber-50 text-amber-950',
  urgent: 'border-red-600 bg-red-50 text-red-950',
  na: 'border-slate-400 bg-slate-100 text-slate-800',
};

function StatusIcon({ state }: { readonly state: BadgeVariant }) {
  if (state === 'ok') {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="currentColor"
        className="h-4 w-4 shrink-0 text-emerald-700"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  if (state === 'watch') {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="currentColor"
        className="h-4 w-4 shrink-0 text-amber-700"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  if (state === 'urgent') {
    return (
      <svg
        viewBox="0 0 20 20"
        fill="currentColor"
        className="h-4 w-4 shrink-0 text-red-700"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z"
          clipRule="evenodd"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className="h-4 w-4 shrink-0 text-slate-600"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M4 10a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 10Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function InspectionStatusBadge({
  state,
  label,
  size = 'sm',
}: {
  readonly state: BadgeVariant;
  readonly label: string;
  readonly size?: 'sm' | 'md';
}) {
  const paddingClass =
    size === 'md' ? 'px-3.5 py-1.5 text-sm' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`print-status-badge inline-flex items-center gap-1.5 rounded-full border font-semibold ${paddingClass} ${BADGE_STYLE_MAP[state]}`}
    >
      <StatusIcon state={state} />
      <span>{label}</span>
    </span>
  );
}
