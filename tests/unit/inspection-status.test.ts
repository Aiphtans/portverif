import { describe, expect, it } from 'vitest';
import {
  buildInspectionPhotoStoragePath,
  canPublishInspection,
  computeOverallStatus,
  createInitialChecklist,
  INSPECTION_CHECKLIST_KEYS,
  MAX_INSPECTION_PHOTOS,
  WEATHER_CONTEXT_KEY,
} from '@/lib/inspections/checklist';
import type { ChecklistItem } from '@/types/domain';

describe('Checklist terrain et calcul overallStatus', () => {
  it('initialise exactement les 8 points de contrôle en N/A et ajoute le contexte météo si fourni', () => {
    const empty = createInitialChecklist('   ');
    expect(Object.keys(empty).sort()).toEqual([...INSPECTION_CHECKLIST_KEYS].sort());
    expect(empty[WEATHER_CONTEXT_KEY]).toBeUndefined();

    const withWeather = createInitialChecklist('Vent Est 20 nds');
    expect(withWeather[WEATHER_CONTEXT_KEY]).toEqual({
      state: 'na',
      note: 'Vent Est 20 nds',
    });
  });

  it('calcule overallStatus (ok / watch / urgent) en ignorant weatherContext', () => {
    expect(computeOverallStatus({})).toBe('ok');

    const okChecklist: Record<string, ChecklistItem> = {
      mooringLines: { state: 'ok' },
      fenders: { state: 'na' },
      [WEATHER_CONTEXT_KEY]: { state: 'urgent', note: 'Ne doit pas influencer overallStatus' },
    };
    expect(computeOverallStatus(okChecklist)).toBe('ok');

    const watchChecklist: Record<string, ChecklistItem> = {
      ...okChecklist,
      batteries: { state: 'watch', note: '12.1V' },
    };
    expect(computeOverallStatus(watchChecklist)).toBe('watch');

    const urgentChecklist: Record<string, ChecklistItem> = {
      ...watchChecklist,
      bilge: { state: 'urgent', note: 'Eau en cale' },
    };
    expect(computeOverallStatus(urgentChecklist)).toBe('urgent');
  });
});

describe('Génération stricte du chemin Storage photo', () => {
  it('génère inspections/{ownerId}/{boatId}/{inspectionId}/{photoId}.{ext}', () => {
    expect(
      buildInspectionPhotoStoragePath({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        inspectionId: 'insp-42',
        photoId: 'photo_abc-123',
        mimeType: 'image/webp',
      }),
    ).toBe('inspections/owner-1/boat-1/insp-42/photo_abc-123.webp');

    expect(
      buildInspectionPhotoStoragePath({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        inspectionId: 'insp-42',
        photoId: 'photo_abc-124',
        mimeType: 'image/jpeg',
      }),
    ).toBe('inspections/owner-1/boat-1/insp-42/photo_abc-124.jpg');
  });

  it('rejette les tentatives de traversée de chemin ou segments invalides', () => {
    expect(() =>
      buildInspectionPhotoStoragePath({
        ownerId: '../admin',
        boatId: 'boat-1',
        inspectionId: 'insp-42',
        photoId: 'photo-1',
        mimeType: 'image/webp',
      }),
    ).toThrow();

    expect(() =>
      buildInspectionPhotoStoragePath({
        ownerId: 'owner-1',
        boatId: 'boat/nested',
        inspectionId: 'insp-42',
        photoId: 'photo-1',
        mimeType: 'image/webp',
      }),
    ).toThrow();

    expect(() =>
      buildInspectionPhotoStoragePath({
        ownerId: 'owner-1',
        boatId: 'boat-1',
        inspectionId: 'insp-42',
        photoId: '',
        mimeType: 'image/webp',
      }),
    ).toThrow();
  });
});

describe('Garde avant publication d’une inspection', () => {
  it('bloque si des photos sont encore en attente dans IndexedDB', () => {
    expect(
      canPublishInspection({
        status: 'draft',
        pendingPhotoCount: 2,
        totalPhotoCount: 2,
        isOnline: true,
      }),
    ).toEqual({ allowed: false, reason: 'PENDING_PHOTOS' });
  });

  it('bloque si hors-ligne, archivé, déjà publié, compression active ou > 30 photos', () => {
    expect(
      canPublishInspection({
        status: 'draft',
        isCompressingPhotos: true,
        pendingPhotoCount: 0,
        totalPhotoCount: 0,
        isOnline: true,
      }),
    ).toEqual({ allowed: false, reason: 'COMPRESSING_PHOTOS' });

    expect(
      canPublishInspection({
        status: 'draft',
        pendingPhotoCount: 0,
        totalPhotoCount: 1,
        isOnline: false,
      }),
    ).toEqual({ allowed: false, reason: 'OFFLINE' });

    expect(
      canPublishInspection({
        status: 'published',
        pendingPhotoCount: 0,
        totalPhotoCount: 1,
        isOnline: true,
      }),
    ).toEqual({ allowed: false, reason: 'ALREADY_PUBLISHED' });

    expect(
      canPublishInspection({
        status: 'archived',
        pendingPhotoCount: 0,
        totalPhotoCount: 1,
        isOnline: true,
      }),
    ).toEqual({ allowed: false, reason: 'ARCHIVED' });

    expect(
      canPublishInspection({
        status: 'draft',
        pendingPhotoCount: 0,
        totalPhotoCount: MAX_INSPECTION_PHOTOS + 1,
        isOnline: true,
      }),
    ).toEqual({ allowed: false, reason: 'TOO_MANY_PHOTOS' });
  });

  it('autorise la publication uniquement quand brouillon, en ligne, 0 photo en attente et <= 30 photos', () => {
    expect(
      canPublishInspection({
        status: 'draft',
        pendingPhotoCount: 0,
        totalPhotoCount: MAX_INSPECTION_PHOTOS,
        isOnline: true,
      }),
    ).toEqual({ allowed: true });
  });
});
