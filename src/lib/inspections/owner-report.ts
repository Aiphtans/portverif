import { WEATHER_CONTEXT_KEY } from '@/lib/inspections/checklist';
import type { AppLocale } from '@/i18n/routing';
import type {
  ChecklistItem,
  FirestoreTimestamp,
  Inspection,
  InspectionAmendment,
  InspectionChecklistKey,
  PreferredChannel,
  SupportedLocale,
} from '@/types/domain';

export interface OwnerProfileView {
  readonly email: string;
  readonly displayName: string;
  readonly phone: string;
  readonly preferredChannel: PreferredChannel;
  readonly locale: SupportedLocale;
}

/**
 * Correspondance avec d'éventuelles clés historiques (pré-3B / seed initial)
 * vers les 8 clés canoniques de checklist définies dans `domain.ts`.
 */
export const LEGACY_CHECKLIST_KEY_ALIASES: Readonly<
  Record<InspectionChecklistKey, readonly string[]>
> = {
  mooringLines: ['amarres'],
  fenders: ['pareBattages'],
  bilge: ['fondsDeCale'],
  seacocks: ['vannes'],
  shorePower: ['courant230V'],
  batteries: [],
  ventilation: ['aeration'],
  deckSecurity: ['controlePont'],
};

const SAFE_PHOTO_FILENAME_REGEX = /^[A-Za-z0-9_.-]{1,128}\.(webp|jpe?g|png)$/i;

export function resolveChecklistItem(
  checklist: Readonly<Record<string, ChecklistItem>>,
  key: InspectionChecklistKey,
): ChecklistItem {
  const direct = checklist[key];
  if (direct) {
    return direct;
  }

  for (const legacyKey of LEGACY_CHECKLIST_KEY_ALIASES[key]) {
    const legacy = checklist[legacyKey];
    if (legacy) {
      return legacy;
    }
  }

  return { state: 'na' };
}

export function extractWeatherContext(
  checklist: Readonly<Record<string, ChecklistItem>>,
): string | undefined {
  const note = checklist[WEATHER_CONTEXT_KEY]?.note?.trim();
  return note && note.length > 0 ? note : undefined;
}

export function buildOwnerPhotoApiUrl(
  inspectionId: string,
  photoIndex: number,
): string {
  return `/api/inspections/${encodeURIComponent(inspectionId)}/photos/${photoIndex}`;
}

export function validateInspectionPhotoPath(
  storagePath: string,
  expected: {
    readonly ownerId: string;
    readonly boatId: string;
    readonly inspectionId: string;
  },
): boolean {
  const trimmed = storagePath.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\')) {
    return false;
  }

  const prefix = `inspections/${expected.ownerId}/${expected.boatId}/${expected.inspectionId}/`;
  if (!trimmed.startsWith(prefix)) {
    return false;
  }

  const fileName = trimmed.slice(prefix.length);
  if (fileName.includes('/')) {
    return false;
  }

  return SAFE_PHOTO_FILENAME_REGEX.test(fileName);
}

export function hasOperatorFreeTextNotes(
  inspection: Pick<Inspection, 'checklist' | 'summary' | 'photos'>,
  amendments: readonly Pick<InspectionAmendment, 'reason' | 'note'>[],
): boolean {
  if (inspection.summary.trim().length > 0) {
    return true;
  }

  if (extractWeatherContext(inspection.checklist)) {
    return true;
  }

  for (const [key, item] of Object.entries(inspection.checklist)) {
    if (key === WEATHER_CONTEXT_KEY) {
      continue;
    }
    if (item.note && item.note.trim().length > 0) {
      return true;
    }
  }

  for (const photo of inspection.photos) {
    if (photo.caption && photo.caption.trim().length > 0) {
      return true;
    }
  }

  for (const amendment of amendments) {
    if (amendment.reason.trim().length > 0 || amendment.note.trim().length > 0) {
      return true;
    }
  }

  return false;
}

function parsePreferredChannel(value: unknown): PreferredChannel {
  if (value === 'whatsapp' || value === 'sms' || value === 'email') {
    return value;
  }
  return 'email';
}

function parseSupportedLocale(
  value: unknown,
  fallback: SupportedLocale,
): SupportedLocale {
  if (value === 'fr' || value === 'en') {
    return value;
  }
  return fallback;
}

export function parseUserProfileDocument(
  data: Readonly<Record<string, unknown>>,
  fallback: {
    readonly email: string;
    readonly locale: SupportedLocale;
  },
): OwnerProfileView {
  const email =
    typeof data.email === 'string' && data.email.trim().length > 0
      ? data.email.trim()
      : fallback.email;
  const displayName =
    typeof data.displayName === 'string' ? data.displayName.trim() : '';
  const phone = typeof data.phone === 'string' ? data.phone.trim() : '';

  return {
    email,
    displayName,
    phone,
    preferredChannel: parsePreferredChannel(data.preferredChannel),
    locale: parseSupportedLocale(data.locale, fallback.locale),
  };
}

export function formatOwnerDateTime(
  ts: FirestoreTimestamp | undefined,
  locale: AppLocale,
): string {
  if (!ts) {
    return '—';
  }
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(ts.toDate());
}

export function formatOwnerDate(
  ts: FirestoreTimestamp | undefined,
  locale: AppLocale,
): string {
  if (!ts) {
    return '—';
  }
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', {
    dateStyle: 'medium',
  }).format(ts.toDate());
}
