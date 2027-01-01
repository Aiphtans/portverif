import type { DocumentData } from 'firebase/firestore';
import { getPortBySlug } from '@/data/ports';
import type { AppLocale } from '@/i18n/routing';
import type {
  Boat,
  BoatType,
  ChecklistItem,
  ChecklistItemState,
  FirestoreTimestamp,
  Inspection,
  InspectionAmendment,
  InspectionChecklistKey,
  InspectionOverallStatus,
  InspectionPhoto,
  InspectionStatus,
  InspectionType,
  WithId,
} from '@/types/domain';

export function getPortDisplayName(portId: string, locale: AppLocale): string {
  const port = getPortBySlug(locale, portId);
  return port ? port.name : portId;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asTimestamp(value: unknown): FirestoreTimestamp {
  if (
    typeof value === 'object' &&
    value !== null &&
    'seconds' in value &&
    'nanoseconds' in value &&
    'toDate' in value &&
    typeof (value as { readonly toDate?: unknown }).toDate === 'function'
  ) {
    return value as FirestoreTimestamp;
  }

  const now = new Date();
  return {
    seconds: Math.floor(now.getTime() / 1000),
    nanoseconds: 0,
    toDate: () => now,
    toMillis: () => now.getTime(),
  };
}

export function formatFirestoreDateTime(
  ts: FirestoreTimestamp | undefined,
  locale: AppLocale,
): string {
  if (!ts) {
    return '—';
  }
  const date = ts.toDate();
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function parseBoatType(value: unknown): BoatType {
  if (
    value === 'sailboat' ||
    value === 'motorboat' ||
    value === 'catamaran' ||
    value === 'rib' ||
    value === 'other'
  ) {
    return value;
  }
  return 'other';
}

export function parseBoatDocument(id: string, data: DocumentData): WithId<Boat> {
  return {
    id,
    ownerId: asString(data.ownerId),
    name: asString(data.name, id),
    model: asString(data.model),
    boatType: parseBoatType(data.boatType),
    lengthMeters: asNumber(data.lengthMeters),
    portId: asString(data.portId),
    ...(asOptionalString(data.berthZone) ? { berthZone: asString(data.berthZone) } : {}),
    ...(asOptionalString(data.planTier) ? { planTier: asString(data.planTier) } : {}),
    active: data.active === true,
    createdAt: asTimestamp(data.createdAt),
    updatedAt: asTimestamp(data.updatedAt),
  };
}

function parseInspectionType(value: unknown): InspectionType {
  if (
    value === 'routine' ||
    value === 'bms_pre' ||
    value === 'bms_post' ||
    value === 'adhoc'
  ) {
    return value;
  }
  return 'routine';
}

function parseInspectionStatus(value: unknown): InspectionStatus {
  if (value === 'draft' || value === 'published' || value === 'archived') {
    return value;
  }
  return 'draft';
}

function parseOverallStatus(value: unknown): InspectionOverallStatus {
  if (value === 'ok' || value === 'watch' || value === 'urgent') {
    return value;
  }
  return 'ok';
}

function parseChecklistState(value: unknown): ChecklistItemState {
  if (value === 'ok' || value === 'watch' || value === 'urgent' || value === 'na') {
    return value;
  }
  return 'na';
}

function parseChecklist(raw: unknown): Record<string, ChecklistItem> {
  const result: Record<string, ChecklistItem> = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return result;
  }

  for (const [key, val] of Object.entries(raw)) {
    if (typeof val === 'object' && val !== null) {
      const itemObj = val as { readonly state?: unknown; readonly note?: unknown };
      const note = asOptionalString(itemObj.note);
      result[key] = {
        state: parseChecklistState(itemObj.state),
        ...(note !== undefined ? { note } : {}),
      };
    }
  }

  return result;
}

function parsePhotoCategory(value: unknown): InspectionChecklistKey | 'general' | undefined {
  if (
    value === 'mooringLines' ||
    value === 'fenders' ||
    value === 'bilge' ||
    value === 'seacocks' ||
    value === 'shorePower' ||
    value === 'batteries' ||
    value === 'ventilation' ||
    value === 'deckSecurity' ||
    value === 'general'
  ) {
    return value;
  }
  return undefined;
}

function parsePhotos(raw: unknown): InspectionPhoto[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  const parsed: InspectionPhoto[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) {
      continue;
    }
    const obj = item as Record<string, unknown>;
    const storagePath = asOptionalString(obj.storagePath);
    if (!storagePath) {
      continue;
    }

    const category = parsePhotoCategory(obj.category);
    const caption = asOptionalString(obj.caption);
    const width = typeof obj.width === 'number' ? obj.width : undefined;
    const height = typeof obj.height === 'number' ? obj.height : undefined;

    parsed.push({
      storagePath,
      ...(category !== undefined ? { category } : {}),
      ...(caption !== undefined ? { caption } : {}),
      ...(obj.takenAt !== undefined ? { takenAt: asTimestamp(obj.takenAt) } : {}),
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
    });
  }

  return parsed;
}

export function parseInspectionDocument(
  id: string,
  data: DocumentData,
): WithId<Inspection> {
  return {
    id,
    boatId: asString(data.boatId),
    ownerId: asString(data.ownerId),
    portId: asString(data.portId),
    operatorId: asString(data.operatorId),
    type: parseInspectionType(data.type),
    status: parseInspectionStatus(data.status),
    overallStatus: parseOverallStatus(data.overallStatus),
    checklist: parseChecklist(data.checklist),
    photos: parsePhotos(data.photos),
    summary: asString(data.summary),
    ...(data.publishedAt !== undefined
      ? { publishedAt: asTimestamp(data.publishedAt) }
      : {}),
    createdAt: asTimestamp(data.createdAt),
    updatedAt: asTimestamp(data.updatedAt),
  };
}

export function parseAmendmentDocument(
  id: string,
  data: DocumentData,
): WithId<InspectionAmendment> {
  return {
    id,
    authorId: asString(data.authorId),
    reason: asString(data.reason),
    note: asString(data.note),
    createdAt: asTimestamp(data.createdAt),
  };
}

export const OVERALL_STATUS_BADGE_CLASSES: Readonly<
  Record<InspectionOverallStatus, string>
> = {
  ok: 'border-emerald-600 bg-emerald-50 text-emerald-950',
  watch: 'border-amber-600 bg-amber-50 text-amber-950',
  urgent: 'border-red-600 bg-red-50 text-red-950',
};
