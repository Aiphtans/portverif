import { describe, expect, it } from 'vitest';
import enMessages from '../../messages/en.json';
import frMessages from '../../messages/fr.json';
import { routing } from '@/i18n/routing';
import {
  CHECKLIST_ITEM_STATES,
  INSPECTION_CHECKLIST_KEYS,
  INSPECTION_PHOTO_CATEGORIES,
  INSPECTION_TYPES,
  WEATHER_CONTEXT_KEY,
} from '@/lib/inspections/checklist';
import {
  buildOwnerPhotoApiUrl,
  extractWeatherContext,
  hasOperatorFreeTextNotes,
  parseUserProfileDocument,
  resolveChecklistItem,
  validateInspectionPhotoPath,
} from '@/lib/inspections/owner-report';
import {
  buildOwnerProfileUpdatePayload,
  createUserProfileUpdateSchema,
  PREFERRED_CHANNELS,
  SUPPORTED_LOCALES,
} from '@/lib/schemas/user-profile';

function collectLeafPaths(obj: unknown, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  if (typeof obj === 'string') {
    result.set(prefix, obj);
    return result;
  }
  if (typeof obj === 'object' && obj !== null && !Array.isArray(obj)) {
    for (const [key, value] of Object.entries(obj)) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      for (const [leafKey, leafVal] of collectLeafPaths(value, nextPrefix)) {
        result.set(leafKey, leafVal);
      }
    }
  }
  return result;
}

describe('Espace Propriétaire — Parité FR/EN et couverture des enums', () => {
  it('conserve une symétrie stricte de toutes les clés dashboard FR et EN sans chaîne vide', () => {
    const frDashboardLeaves = collectLeafPaths(frMessages.dashboard, 'dashboard');
    const enDashboardLeaves = collectLeafPaths(enMessages.dashboard, 'dashboard');

    const frKeys = [...frDashboardLeaves.keys()].sort();
    const enKeys = [...enDashboardLeaves.keys()].sort();

    expect(frKeys.length).toBeGreaterThan(70);
    expect(frKeys).toEqual(enKeys);

    for (const [key, val] of frDashboardLeaves.entries()) {
      expect(val.trim().length, `Clé FR vide: ${key}`).toBeGreaterThan(0);
    }
    for (const [key, val] of enDashboardLeaves.entries()) {
      expect(val.trim().length, `Clé EN vide: ${key}`).toBeGreaterThan(0);
    }
  });

  it('mappe chaque enum métier (types, overallStatus, checklist, states, catégories, canaux, locales) vers FR et EN', () => {
    for (const type of INSPECTION_TYPES) {
      expect(frMessages.dashboard.types[type].trim().length).toBeGreaterThan(0);
      expect(enMessages.dashboard.types[type].trim().length).toBeGreaterThan(0);
    }

    expect(frMessages.dashboard.types.bms_pre).toBe('Pré-alerte BMS');
    expect(enMessages.dashboard.types.bms_pre).toBe('Pre-storm / Gale check');
    expect(frMessages.dashboard.types.bms_post).toBe('Contrôle post-BMS');
    expect(enMessages.dashboard.types.bms_post).toBe('Post-storm inspection');
    expect(frMessages.dashboard.overview.reportsEmptyTitle).toBe(
      'Aucun rapport publié pour le moment',
    );

    const overallStatuses = ['ok', 'watch', 'urgent'] as const;
    for (const status of overallStatuses) {
      expect(frMessages.dashboard.overallStatus[status].trim().length).toBeGreaterThan(0);
      expect(enMessages.dashboard.overallStatus[status].trim().length).toBeGreaterThan(0);
    }

    for (const state of CHECKLIST_ITEM_STATES) {
      expect(frMessages.dashboard.checklistStates[state].trim().length).toBeGreaterThan(0);
      expect(enMessages.dashboard.checklistStates[state].trim().length).toBeGreaterThan(0);
    }

    for (const key of INSPECTION_CHECKLIST_KEYS) {
      expect(frMessages.dashboard.checklist[key].label.trim().length).toBeGreaterThan(0);
      expect(
        frMessages.dashboard.checklist[key].description.trim().length,
      ).toBeGreaterThan(0);
      expect(enMessages.dashboard.checklist[key].label.trim().length).toBeGreaterThan(0);
      expect(
        enMessages.dashboard.checklist[key].description.trim().length,
      ).toBeGreaterThan(0);
    }

    for (const cat of INSPECTION_PHOTO_CATEGORIES) {
      expect(frMessages.dashboard.photoCategories[cat].trim().length).toBeGreaterThan(0);
      expect(enMessages.dashboard.photoCategories[cat].trim().length).toBeGreaterThan(0);
    }

    for (const channel of PREFERRED_CHANNELS) {
      expect(frMessages.dashboard.channels[channel].trim().length).toBeGreaterThan(0);
      expect(enMessages.dashboard.channels[channel].trim().length).toBeGreaterThan(0);
    }

    for (const loc of SUPPORTED_LOCALES) {
      expect(frMessages.dashboard.locales[loc].trim().length).toBeGreaterThan(0);
      expect(enMessages.dashboard.locales[loc].trim().length).toBeGreaterThan(0);
    }
  });

  it('déclare les routes localisées de l’espace propriétaire dans routing.pathnames', () => {
    expect(routing.pathnames['/dashboard']).toEqual({
      fr: '/espace-client',
      en: '/dashboard',
    });
    expect(routing.pathnames['/dashboard/reports/[inspectionId]']).toEqual({
      fr: '/espace-client/rapports/[inspectionId]',
      en: '/dashboard/reports/[inspectionId]',
    });
    expect(routing.pathnames['/dashboard/profile']).toEqual({
      fr: '/espace-client/profil',
      en: '/dashboard/profile',
    });
  });
});

describe('Helpers rapport propriétaire & profil utilisateur', () => {
  it('résout les 8 clés canoniques et les alias historiques de checklist sans perte', () => {
    const legacyChecklist = {
      amarres: { state: 'ok' as const, note: 'Doublées' },
      pareBattages: { state: 'ok' as const },
      fondsDeCale: { state: 'watch' as const },
      vannes: { state: 'ok' as const },
      courant230V: { state: 'watch' as const, note: 'Voyant faible' },
      batteries: { state: 'urgent' as const, note: '11.4 V' },
      aeration: { state: 'ok' as const },
      controlePont: { state: 'ok' as const },
      [WEATHER_CONTEXT_KEY]: { state: 'na' as const, note: 'Est 20 nds' },
    };

    expect(resolveChecklistItem(legacyChecklist, 'mooringLines')).toEqual({
      state: 'ok',
      note: 'Doublées',
    });
    expect(resolveChecklistItem(legacyChecklist, 'fenders').state).toBe('ok');
    expect(resolveChecklistItem(legacyChecklist, 'bilge').state).toBe('watch');
    expect(resolveChecklistItem(legacyChecklist, 'seacocks').state).toBe('ok');
    expect(resolveChecklistItem(legacyChecklist, 'shorePower')).toEqual({
      state: 'watch',
      note: 'Voyant faible',
    });
    expect(resolveChecklistItem(legacyChecklist, 'batteries')).toEqual({
      state: 'urgent',
      note: '11.4 V',
    });
    expect(resolveChecklistItem(legacyChecklist, 'ventilation').state).toBe('ok');
    expect(resolveChecklistItem(legacyChecklist, 'deckSecurity').state).toBe('ok');
    expect(resolveChecklistItem({}, 'bilge')).toEqual({
      state: 'na',
    });
    expect(extractWeatherContext(legacyChecklist)).toBe('Est 20 nds');
  });

  it('valide strictement le chemin Storage photo et construit l’URL API', () => {
    expect(
      validateInspectionPhotoPath(
        'inspections/owner-1/boat-1/insp-42/photo_1.webp',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(true);
    expect(
      validateInspectionPhotoPath(
        'inspections/owner-1/boat-1/insp-42/photo_2.jpg',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(true);
    expect(
      validateInspectionPhotoPath(
        'inspections/owner-1/boat-1/insp-42/photo_3.png',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(true);

    expect(
      validateInspectionPhotoPath(
        'inspections/owner-2/boat-1/insp-42/photo_1.webp',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(false);
    expect(
      validateInspectionPhotoPath(
        'inspections/owner-1/boat-9/insp-42/photo_1.webp',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(false);
    expect(
      validateInspectionPhotoPath(
        'inspections/owner-1/boat-1/insp-42/nested/photo_1.webp',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(false);
    expect(
      validateInspectionPhotoPath(
        'inspections\\owner-1\\boat-1\\insp-42\\photo_1.webp',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(false);

    expect(
      validateInspectionPhotoPath(
        'inspections/owner-1/boat-1/insp-42/../secret.webp',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(false);

    expect(
      validateInspectionPhotoPath(
        'inspections/owner-1/boat-1/insp-42/payload.html',
        { ownerId: 'owner-1', boatId: 'boat-1', inspectionId: 'insp-42' },
      ),
    ).toBe(false);

    expect(buildOwnerPhotoApiUrl('insp-42', 2)).toBe(
      '/api/inspections/insp-42/photos/2',
    );
  });

  it('détecte la présence de notes libres opérateur sur météo, checklist, photos, synthèse et correctifs', () => {
    expect(
      hasOperatorFreeTextNotes(
        {
          summary: '',
          checklist: { mooringLines: { state: 'ok' } },
          photos: [],
        },
        [],
      ),
    ).toBe(false);

    expect(
      hasOperatorFreeTextNotes(
        {
          summary: 'RAS à bord.',
          checklist: { mooringLines: { state: 'ok' } },
          photos: [],
        },
        [],
      ),
    ).toBe(true);

    expect(
      hasOperatorFreeTextNotes(
        {
          summary: '',
          checklist: {
            [WEATHER_CONTEXT_KEY]: { state: 'na', note: 'Vent Est 15 nds' },
          },
          photos: [],
        },
        [],
      ),
    ).toBe(true);

    expect(
      hasOperatorFreeTextNotes(
        {
          summary: '',
          checklist: { batteries: { state: 'watch', note: '12.2 V relevé' } },
          photos: [],
        },
        [],
      ),
    ).toBe(true);

    expect(
      hasOperatorFreeTextNotes(
        {
          summary: '',
          checklist: {},
          photos: [{ storagePath: 'p.webp', caption: 'Amarre avant' }],
        },
        [],
      ),
    ).toBe(true);

    expect(
      hasOperatorFreeTextNotes(
        {
          summary: '',
          checklist: {},
          photos: [],
        },
        [{ reason: 'Précision', note: 'Complément' }],
      ),
    ).toBe(true);
  });

  it('valide les préférences utilisateur FR/EN et exclut email/createdAt/role du payload de mise à jour', () => {
    const schemaEn = createUserProfileUpdateSchema('en');
    const valid = schemaEn.safeParse({
      displayName: '  Claire Martin ',
      phone: ' +33 6 12 34 56 78 ',
      preferredChannel: 'whatsapp',
      locale: 'en',
      email: 'hack@exemple.fr',
      role: 'admin',
      createdAt: 'evil',
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      const payload = buildOwnerProfileUpdatePayload(valid.data);
      expect(payload).toEqual({
        displayName: 'Claire Martin',
        phone: '+33 6 12 34 56 78',
        preferredChannel: 'whatsapp',
        locale: 'en',
      });
      expect(Object.keys(payload).sort()).toEqual([
        'displayName',
        'locale',
        'phone',
        'preferredChannel',
      ]);
    }

    expect(
      schemaEn.safeParse({
        displayName: 'Claire',
        phone: '123',
        preferredChannel: 'email',
        locale: 'en',
      }).success,
    ).toBe(false);

    const schemaFr = createUserProfileUpdateSchema('fr');
    const badFr = schemaFr.safeParse({
      displayName: '   ',
      phone: '+33 1234567890123456',
      preferredChannel: 'pigeon',
      locale: 'de',
    });
    expect(badFr.success).toBe(false);
    if (!badFr.success) {
      expect(badFr.error.issues.length).toBeGreaterThanOrEqual(3);
    }

    const parsedDoc = parseUserProfileDocument(
      {
        email: 'claire@exemple.fr',
        displayName: 'Claire Martin',
        phone: '+33600000002',
        preferredChannel: 'sms',
        locale: 'en',
      },
      { email: 'fallback@exemple.fr', locale: 'fr' },
    );
    expect(parsedDoc).toEqual({
      email: 'claire@exemple.fr',
      displayName: 'Claire Martin',
      phone: '+33600000002',
      preferredChannel: 'sms',
      locale: 'en',
    });
  });
});
