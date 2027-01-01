import type {
  ChecklistItem,
  ChecklistItemState,
  InspectionChecklistKey,
  InspectionOverallStatus,
  InspectionStatus,
  InspectionType,
} from '@/types/domain';

export const INSPECTION_CHECKLIST_KEYS: readonly InspectionChecklistKey[] = [
  'mooringLines',
  'fenders',
  'bilge',
  'seacocks',
  'shorePower',
  'batteries',
  'ventilation',
  'deckSecurity',
] as const;

export const WEATHER_CONTEXT_KEY = 'weatherContext' as const;

export const INSPECTION_TYPES: readonly InspectionType[] = [
  'routine',
  'bms_pre',
  'bms_post',
  'adhoc',
] as const;

export const CHECKLIST_ITEM_STATES: readonly ChecklistItemState[] = [
  'ok',
  'watch',
  'urgent',
  'na',
] as const;

export type InspectionPhotoCategory = InspectionChecklistKey | 'general';

export const INSPECTION_PHOTO_CATEGORIES: readonly InspectionPhotoCategory[] = [
  ...INSPECTION_CHECKLIST_KEYS,
  'general',
] as const;

export const MAX_INSPECTION_PHOTOS = 30;
export const MAX_INSPECTION_SUMMARY_LENGTH = 5000;
export const MAX_CHECKLIST_NOTE_LENGTH = 500;
export const MAX_AMENDMENT_REASON_LENGTH = 200;
export const MAX_AMENDMENT_NOTE_LENGTH = 2000;

const SAFE_STORAGE_SEGMENT_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

export function computeOverallStatus(
  checklist: Readonly<Record<string, ChecklistItem>>,
): InspectionOverallStatus {
  let hasWatch = false;

  for (const key of INSPECTION_CHECKLIST_KEYS) {
    const item = checklist[key];
    if (!item) {
      continue;
    }
    if (item.state === 'urgent') {
      return 'urgent';
    }
    if (item.state === 'watch') {
      hasWatch = true;
    }
  }

  return hasWatch ? 'watch' : 'ok';
}

export function createInitialChecklist(
  weatherContext?: string,
): Record<string, ChecklistItem> {
  const checklist: Record<string, ChecklistItem> = {};

  for (const key of INSPECTION_CHECKLIST_KEYS) {
    checklist[key] = { state: 'na' };
  }

  const trimmedWeather = weatherContext?.trim() ?? '';
  if (trimmedWeather.length > 0) {
    checklist[WEATHER_CONTEXT_KEY] = {
      state: 'na',
      note: trimmedWeather.slice(0, MAX_CHECKLIST_NOTE_LENGTH),
    };
  }

  return checklist;
}

export type PublishGuardReason =
  | 'ALREADY_PUBLISHED'
  | 'ARCHIVED'
  | 'COMPRESSING_PHOTOS'
  | 'PENDING_PHOTOS'
  | 'TOO_MANY_PHOTOS'
  | 'OFFLINE';

export type PublishGuardResult =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: PublishGuardReason };

export function canPublishInspection(input: {
  readonly status: InspectionStatus;
  readonly isCompressingPhotos?: boolean;
  readonly pendingPhotoCount: number;
  readonly totalPhotoCount: number;
  readonly isOnline: boolean;
}): PublishGuardResult {
  if (input.status === 'archived') {
    return { allowed: false, reason: 'ARCHIVED' };
  }
  if (input.status === 'published') {
    return { allowed: false, reason: 'ALREADY_PUBLISHED' };
  }
  if (!input.isOnline) {
    return { allowed: false, reason: 'OFFLINE' };
  }
  if (input.isCompressingPhotos) {
    return { allowed: false, reason: 'COMPRESSING_PHOTOS' };
  }
  if (input.pendingPhotoCount > 0) {
    return { allowed: false, reason: 'PENDING_PHOTOS' };
  }
  if (input.totalPhotoCount > MAX_INSPECTION_PHOTOS) {
    return { allowed: false, reason: 'TOO_MANY_PHOTOS' };
  }

  return { allowed: true };
}

function assertSafeStorageSegment(value: string, label: string): string {
  const trimmed = value.trim();
  if (!SAFE_STORAGE_SEGMENT_REGEX.test(trimmed)) {
    throw new Error(`Segment de chemin Storage invalide (${label}).`);
  }
  return trimmed;
}

export function buildInspectionPhotoStoragePath(input: {
  readonly ownerId: string;
  readonly boatId: string;
  readonly inspectionId: string;
  readonly photoId: string;
  readonly mimeType: 'image/webp' | 'image/jpeg';
}): string {
  const ownerId = assertSafeStorageSegment(input.ownerId, 'ownerId');
  const boatId = assertSafeStorageSegment(input.boatId, 'boatId');
  const inspectionId = assertSafeStorageSegment(input.inspectionId, 'inspectionId');
  const photoId = assertSafeStorageSegment(input.photoId, 'photoId');

  if (input.mimeType !== 'image/webp' && input.mimeType !== 'image/jpeg') {
    throw new Error('Type MIME image non pris en charge pour le stockage.');
  }

  const extension = input.mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `inspections/${ownerId}/${boatId}/${inspectionId}/${photoId}.${extension}`;
}
