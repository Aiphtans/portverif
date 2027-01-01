import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'portverif-rules-test';
const NOW = Timestamp.fromDate(new Date('2026-12-30T09:00:00Z'));

function getFirestoreEmulatorConfig(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
  const lastColon = raw.lastIndexOf(':');
  return {
    host: raw.slice(0, lastColon),
    port: Number(raw.slice(lastColon + 1)),
  };
}

let testEnv: RulesTestEnvironment;

const getAnonDb = () => testEnv.unauthenticatedContext().firestore();
const getAdminDb = () =>
  testEnv
    .authenticatedContext('admin-1', {
      email: 'admin@portverif.fr',
      email_verified: true,
      role: 'admin',
    })
    .firestore();
const getAdminUnverifiedDb = () =>
  testEnv
    .authenticatedContext('admin-unverified', {
      email: 'admin@portverif.fr',
      email_verified: false,
      role: 'admin',
    })
    .firestore();
const getOperatorDb = () =>
  testEnv
    .authenticatedContext('op-1', {
      email: 'operateur@portverif.fr',
      email_verified: true,
      role: 'operator',
    })
    .firestore();
const getOperator2Db = () =>
  testEnv
    .authenticatedContext('op-2', {
      email: 'operateur2@portverif.fr',
      email_verified: true,
      role: 'operator',
    })
    .firestore();
const getOperatorUnverifiedDb = () =>
  testEnv
    .authenticatedContext('op-unverified', {
      email: 'operateur@portverif.fr',
      email_verified: false,
      role: 'operator',
    })
    .firestore();
const getOwner1Db = () =>
  testEnv
    .authenticatedContext('owner-1', {
      email: 'owner1@exemple.fr',
      email_verified: true,
      role: 'owner',
    })
    .firestore();
const getOwner1UnverifiedDb = () =>
  testEnv
    .authenticatedContext('owner-1', {
      email: 'owner1@exemple.fr',
      email_verified: false,
      role: 'owner',
    })
    .firestore();
const getOwner2Db = () =>
  testEnv
    .authenticatedContext('owner-2', {
      email: 'owner2@exemple.fr',
      email_verified: true,
      role: 'owner',
    })
    .firestore();

async function seedFixtures(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    await setDoc(doc(db, 'ports/port-vauban-antibes'), {
      slug: 'port-vauban-antibes',
      name: 'Port Vauban',
      city: 'Antibes',
      postalCode: '06600',
      active: true,
    });

    await setDoc(doc(db, 'users/owner-1'), {
      email: 'owner1@exemple.fr',
      displayName: 'Jean Dupont',
      phone: '+33600000001',
      preferredChannel: 'email',
      locale: 'fr',
      createdAt: NOW,
      updatedAt: NOW,
    });

    await setDoc(doc(db, 'boats/boat-1'), {
      ownerId: 'owner-1',
      name: 'Albatros',
      model: 'Jeanneau Sun Odyssey 349',
      boatType: 'sailboat',
      lengthMeters: 10.34,
      portId: 'port-vauban-antibes',
      berthZone: 'Quai Sud',
      planTier: 'serenite_2x_mois',
      active: true,
      createdAt: NOW,
      updatedAt: NOW,
    });

    await setDoc(doc(db, 'boats/boat-2'), {
      ownerId: 'owner-2',
      name: 'Mistral',
      model: 'Beneteau Flyer 8',
      boatType: 'motorboat',
      lengthMeters: 8.1,
      portId: 'port-lympia-nice',
      berthZone: 'Quai Nord',
      planTier: 'mensuel',
      active: true,
      createdAt: NOW,
      updatedAt: NOW,
    });

    await setDoc(doc(db, 'boats/boat-1/private_access/secrets'), {
      berthNumber: 'Panne C - Poste 42',
      pontoonCode: '9988A',
      keyCustodyRef: 'Coffre #07',
      alarmNotes: 'Coupe-batterie tribord',
      updatedAt: NOW,
      updatedBy: 'admin-1',
    });

    await setDoc(doc(db, 'inspections/insp-draft'), {
      boatId: 'boat-1',
      ownerId: 'owner-1',
      portId: 'port-vauban-antibes',
      operatorId: 'op-1',
      type: 'routine',
      status: 'draft',
      overallStatus: 'ok',
      checklist: { mooringLines: { state: 'ok', note: 'RAS' } },
      photos: [],
      summary: 'En cours',
      createdAt: NOW,
      updatedAt: NOW,
    });

    await setDoc(doc(db, 'inspections/insp-published'), {
      boatId: 'boat-1',
      ownerId: 'owner-1',
      portId: 'port-vauban-antibes',
      operatorId: 'op-1',
      type: 'routine',
      status: 'published',
      overallStatus: 'ok',
      checklist: { mooringLines: { state: 'ok', note: 'Amarres doublées' } },
      photos: [],
      summary: 'Navire sain.',
      publishedAt: NOW,
      createdAt: NOW,
      updatedAt: NOW,
    });

    await setDoc(doc(db, 'inspections/insp-published/amendments/amend-1'), {
      authorId: 'admin-1',
      reason: 'Précision tension',
      note: '13.4V vérifié au multimètre.',
      createdAt: NOW,
    });

    await setDoc(doc(db, 'quotes/quote-1'), {
      fullName: 'Marie Martin',
      email: 'marie@exemple.fr',
      phone: '+33611223344',
      portId: 'port-vauban-antibes',
      boatLengthMeters: 9.5,
      desiredFrequency: 'bimensuel',
      status: 'new',
      consentRgpdAt: NOW,
      createdAt: NOW,
    });

    await setDoc(doc(db, 'audit_logs/log-1'), {
      actorId: 'admin-1',
      action: 'READ_PRIVATE_ACCESS',
      targetPath: 'boats/boat-1/private_access/secrets',
      createdAt: NOW,
    });
  });
}

beforeAll(async () => {
  const { host, port } = getFirestoreEmulatorConfig();
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      host,
      port,
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
    },
  });
}, 30_000);

beforeEach(async () => {
  await testEnv.clearFirestore();
  await seedFixtures();
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

describe('1. Ports (catalogue SEO public)', () => {
  it('autorise la lecture publique sans authentification', async () => {
    await assertSucceeds(getDoc(doc(getAnonDb(), 'ports/port-vauban-antibes')));
  });

  it('refuse la création ou modification par un opérateur ou un client', async () => {
    await assertFails(
      setDoc(doc(getOperatorDb(), 'ports/port-nice'), { name: 'Port Lympia' }),
    );
    await assertFails(
      updateDoc(doc(getOwner1Db(), 'ports/port-vauban-antibes'), { active: false }),
    );
  });

  it('autorise la création par un admin', async () => {
    await assertSucceeds(
      setDoc(doc(getAdminDb(), 'ports/port-nice'), {
        slug: 'port-nice',
        name: 'Port Lympia',
        active: true,
      }),
    );
  });
});

describe('2. Users (profils et anti-élévation de privilège)', () => {
  it('autorise un propriétaire vérifié à lire et modifier son téléphone', async () => {
    await assertSucceeds(getDoc(doc(getOwner1Db(), 'users/owner-1')));
    await assertSucceeds(
      updateDoc(doc(getOwner1Db(), 'users/owner-1'), {
        phone: '+33699999999',
        updatedAt: NOW,
      }),
    );
  });

  it('refuse l’accès si email_verified est false', async () => {
    await assertFails(getDoc(doc(getOwner1UnverifiedDb(), 'users/owner-1')));
  });

  it('refuse la lecture du profil d’un autre propriétaire (anti-IDOR)', async () => {
    await assertFails(getDoc(doc(getOwner2Db(), 'users/owner-1')));
  });

  it('bloque l’injection d’un champ role="admin" dans users/{uid}', async () => {
    await assertFails(
      updateDoc(doc(getOwner1Db(), 'users/owner-1'), {
        role: 'admin',
      }),
    );
  });

  it('bloque la modification de l’email et la suppression côté client', async () => {
    await assertFails(
      updateDoc(doc(getOwner1Db(), 'users/owner-1'), {
        email: 'pirate@exemple.fr',
      }),
    );
    await assertFails(deleteDoc(doc(getAdminDb(), 'users/owner-1')));
  });

  it('rejette un locale invalide ou un displayName vide dans users/{uid}', async () => {
    await assertFails(
      updateDoc(doc(getOwner1Db(), 'users/owner-1'), {
        locale: 'de',
        updatedAt: NOW,
      }),
    );
    await assertFails(
      updateDoc(doc(getOwner1Db(), 'users/owner-1'), {
        displayName: '',
        updatedAt: NOW,
      }),
    );
  });

  it('contrôle la création de profil users/{uid} (email du jeton requis, anti-injection de role)', async () => {
    const baseNewProfile = {
      email: 'owner2@exemple.fr',
      displayName: 'Claire Martin',
      phone: '+33622334455',
      preferredChannel: 'email',
      locale: 'en',
      createdAt: NOW,
      updatedAt: NOW,
    };

    await assertSucceeds(setDoc(doc(getOwner2Db(), 'users/owner-2'), baseNewProfile));
    await assertFails(
      setDoc(doc(getOwner2Db(), 'users/owner-2-bad-email'), {
        ...baseNewProfile,
        email: 'autre@exemple.fr',
      }),
    );
    await assertFails(
      setDoc(doc(getOwner2Db(), 'users/owner-2-role'), {
        ...baseNewProfile,
        role: 'admin',
      }),
    );
  });
});

describe('3. Boats & secrets physiques (private_access)', () => {
  it('autorise un propriétaire vérifié à lire son bateau via get et requête filtrée', async () => {
    await assertSucceeds(getDoc(doc(getOwner1Db(), 'boats/boat-1')));
    const q = query(collection(getOwner1Db(), 'boats'), where('ownerId', '==', 'owner-1'));
    await assertSucceeds(getDocs(q));
  });

  it('refuse la lecture croisée et le listage global des bateaux par un client', async () => {
    await assertFails(getDoc(doc(getOwner2Db(), 'boats/boat-1')));
    await assertFails(getDocs(collection(getOwner1Db(), 'boats')));
  });

  it('interdit toute écriture sur boats par un propriétaire ou un opérateur', async () => {
    await assertFails(
      updateDoc(doc(getOwner1Db(), 'boats/boat-1'), { name: 'Pirate' }),
    );
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'boats/boat-1'), { berthZone: 'Quai Ouest' }),
    );
    await assertFails(
      setDoc(doc(getOperatorDb(), 'boats/boat-op'), {
        ownerId: 'owner-1',
        name: 'Test',
        createdAt: NOW,
        updatedAt: NOW,
      }),
    );
  });

  it('isole strictement private_access/secrets (lecture directe client refusée y compris opérateur/admin, passage obligatoire par API auditée)', async () => {
    await assertFails(getDoc(doc(getAnonDb(), 'boats/boat-1/private_access/secrets')));
    await assertFails(getDoc(doc(getOwner1Db(), 'boats/boat-1/private_access/secrets')));
    await assertFails(getDoc(doc(getOwner2Db(), 'boats/boat-1/private_access/secrets')));
    await assertFails(getDoc(doc(getOperatorDb(), 'boats/boat-1/private_access/secrets')));
    await assertFails(getDoc(doc(getAdminDb(), 'boats/boat-1/private_access/secrets')));
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'boats/boat-1/private_access/secrets'), {
        pontoonCode: '0000',
      }),
    );
    await assertSucceeds(
      updateDoc(doc(getAdminDb(), 'boats/boat-1/private_access/secrets'), {
        pontoonCode: '4321B',
        updatedAt: NOW,
      }),
    );
  });
});

describe('4. Inspections (visibilité, immutabilité et correctifs)', () => {
  it('cache les brouillons au propriétaire mais montre ses rapports publiés', async () => {
    await assertFails(getDoc(doc(getOwner1Db(), 'inspections/insp-draft')));
    await assertSucceeds(getDoc(doc(getOwner1Db(), 'inspections/insp-published')));
    await assertFails(getDoc(doc(getOwner2Db(), 'inspections/insp-published')));
    await assertFails(getDoc(doc(getOwner2Db(), 'inspections/insp-draft')));
    await assertFails(
      getDocs(
        query(
          collection(getOwner2Db(), 'inspections'),
          where('ownerId', '==', 'owner-1'),
          where('status', '==', 'published'),
        ),
      ),
    );
    await assertFails(getDoc(doc(getOwner1UnverifiedDb(), 'inspections/insp-published')));
  });

  it('autorise un opérateur à créer une inspection à son nom mais bloque l’usurpation d’operatorId', async () => {
    const validPayload = {
      boatId: 'boat-1',
      ownerId: 'owner-1',
      portId: 'port-vauban-antibes',
      operatorId: 'op-1',
      type: 'bms_post',
      status: 'draft',
      overallStatus: 'watch',
      createdAt: NOW,
      updatedAt: NOW,
    };
    await assertSucceeds(setDoc(doc(getOperatorDb(), 'inspections/insp-new'), validPayload));

    await assertFails(
      setDoc(doc(getOperatorDb(), 'inspections/insp-spoof'), {
        ...validPayload,
        operatorId: 'autre-op',
      }),
    );
    await assertFails(setDoc(doc(getOwner1Db(), 'inspections/insp-client'), validPayload));

    // Vérifications relationnelles boatId <-> ownerId
    await assertFails(
      setDoc(doc(getOperatorDb(), 'inspections/insp-missing-boat'), {
        ...validPayload,
        boatId: 'boat-inexistant',
      }),
    );
    await assertFails(
      setDoc(doc(getOperatorDb(), 'inspections/insp-mismatch-owner'), {
        ...validPayload,
        boatId: 'boat-2',
        ownerId: 'owner-1',
      }),
    );
    await assertFails(
      setDoc(doc(getOperatorDb(), 'inspections/insp-pub-no-date'), {
        ...validPayload,
        status: 'published',
      }),
    );
    await assertSucceeds(
      setDoc(doc(getOperatorDb(), 'inspections/insp-pub-valid'), {
        ...validPayload,
        status: 'published',
        publishedAt: NOW,
      }),
    );
  });

  it('autorise la publication d’un brouillon par l’opérateur sans altérer ownerId/boatId', async () => {
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-draft'), {
        ownerId: 'owner-2',
      }),
    );
    // Un second opérateur ne peut pas modifier le brouillon d'un collègue ni réécrire operatorId/portId/type
    await assertFails(
      updateDoc(doc(getOperator2Db(), 'inspections/insp-draft'), {
        summary: 'Détournement op-2',
        updatedAt: NOW,
      }),
    );
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-draft'), {
        operatorId: 'op-2',
        updatedAt: NOW,
      }),
    );
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-draft'), {
        portId: 'port-lympia-nice',
        updatedAt: NOW,
      }),
    );
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-draft'), {
        type: 'adhoc',
        updatedAt: NOW,
      }),
    );
    // Refus de publier un brouillon sans publishedAt
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-draft'), {
        status: 'published',
        updatedAt: NOW,
      }),
    );
    // Un admin vérifié peut compléter un brouillon
    await assertSucceeds(
      updateDoc(doc(getAdminDb(), 'inspections/insp-draft'), {
        summary: 'Relecture admin OK',
        updatedAt: NOW,
      }),
    );
    await assertSucceeds(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-draft'), {
        status: 'published',
        publishedAt: NOW,
        updatedAt: NOW,
      }),
    );
  });

  it('rend un rapport publié immuable (archivage seul autorisé pour admin, suppression interdite)', async () => {
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-published'), {
        summary: 'Modification illégale après envoi',
      }),
    );
    await assertFails(
      updateDoc(doc(getAdminDb(), 'inspections/insp-published'), {
        summary: 'Altération admin interdite',
      }),
    );
    await assertFails(
      updateDoc(doc(getAdminDb(), 'inspections/insp-published'), {
        status: 'archived',
        summary: 'Altération cachée pendant archivage',
        updatedAt: NOW,
      }),
    );
    await assertFails(
      updateDoc(doc(getAdminDb(), 'inspections/insp-published'), {
        status: 'archived',
        overallStatus: 'urgent',
        updatedAt: NOW,
      }),
    );
    await assertFails(
      updateDoc(doc(getOperatorDb(), 'inspections/insp-published'), {
        status: 'archived',
      }),
    );
    await assertSucceeds(
      updateDoc(doc(getAdminDb(), 'inspections/insp-published'), {
        status: 'archived',
        updatedAt: NOW,
      }),
    );
    await assertFails(deleteDoc(doc(getAdminDb(), 'inspections/insp-published')));
  });

  it('gère les amendments en mode append-only (admin crée, propriétaire lit sur rapport publié)', async () => {
    await assertSucceeds(
      getDoc(doc(getOwner1Db(), 'inspections/insp-published/amendments/amend-1')),
    );
    await assertFails(
      getDoc(doc(getOwner2Db(), 'inspections/insp-published/amendments/amend-1')),
    );
    await assertFails(
      getDocs(collection(getOwner2Db(), 'inspections/insp-published/amendments')),
    );

    await assertFails(
      setDoc(doc(getOperatorDb(), 'inspections/insp-published/amendments/amend-op'), {
        authorId: 'op-1',
        reason: 'Test',
        note: 'Refusé',
        createdAt: NOW,
      }),
    );
    await assertFails(
      setDoc(doc(getAdminDb(), 'inspections/insp-draft/amendments/amend-on-draft'), {
        authorId: 'admin-1',
        reason: 'Brouillon',
        note: 'Interdit tant que non publié',
        createdAt: NOW,
      }),
    );
    await assertSucceeds(
      setDoc(doc(getAdminDb(), 'inspections/insp-published/amendments/amend-2'), {
        authorId: 'admin-1',
        reason: 'Complément',
        note: 'Chargeur remplacé.',
        createdAt: NOW,
      }),
    );
    await assertFails(
      setDoc(doc(getAdminDb(), 'inspections/insp-published/amendments/amend-spoof'), {
        authorId: 'autre-admin',
        reason: 'Complément',
        note: 'Auteur usurpé',
        createdAt: NOW,
      }),
    );
    await assertFails(
      setDoc(doc(getAdminDb(), 'inspections/insp-published/amendments/amend-too-long'), {
        authorId: 'admin-1',
        reason: 'r'.repeat(201),
        note: 'Raison trop longue',
        createdAt: NOW,
      }),
    );
    await assertFails(
      setDoc(doc(getOperatorDb(), 'inspections/insp-oversized-summary'), {
        boatId: 'boat-1',
        ownerId: 'owner-1',
        portId: 'port-vauban-antibes',
        operatorId: 'op-1',
        type: 'routine',
        status: 'draft',
        overallStatus: 'ok',
        summary: 's'.repeat(5001),
        createdAt: NOW,
        updatedAt: NOW,
      }),
    );
    await assertFails(
      setDoc(doc(getOperatorDb(), 'inspections/insp-oversized-photos'), {
        boatId: 'boat-1',
        ownerId: 'owner-1',
        portId: 'port-vauban-antibes',
        operatorId: 'op-1',
        type: 'routine',
        status: 'draft',
        overallStatus: 'ok',
        photos: Array.from({ length: 31 }, (_, idx) => ({
          storagePath: `inspections/owner-1/boat-1/insp-oversized-photos/p-${idx}.jpg`,
        })),
        createdAt: NOW,
        updatedAt: NOW,
      }),
    );
    await assertFails(
      updateDoc(doc(getAdminDb(), 'inspections/insp-published/amendments/amend-1'), {
        note: 'Modification interdite',
      }),
    );
    await assertFails(
      deleteDoc(doc(getAdminDb(), 'inspections/insp-published/amendments/amend-1')),
    );
  });
});

describe('5. Quotes, Audit Logs et verrou global', () => {
  it('interdit toute création client sur quotes (passage obligatoire par /api/quotes)', async () => {
    const payload = { fullName: 'Spam', email: 'spam@test.fr', status: 'new', createdAt: NOW };
    await assertFails(setDoc(doc(getAnonDb(), 'quotes/q-spam'), payload));
    await assertFails(setDoc(doc(getAdminDb(), 'quotes/q-admin'), payload));
    await assertFails(getDoc(doc(getOperatorDb(), 'quotes/quote-1')));
    await assertSucceeds(getDoc(doc(getAdminDb(), 'quotes/quote-1')));
    await assertSucceeds(updateDoc(doc(getAdminDb(), 'quotes/quote-1'), { status: 'contacted' }));
    await assertFails(updateDoc(doc(getAdminDb(), 'quotes/quote-1'), { status: 'hacked' }));
    await assertFails(deleteDoc(doc(getAdminDb(), 'quotes/quote-1')));
  });

  it('exige email_verified: true même pour les rôles admin et operator', async () => {
    await assertFails(
      setDoc(doc(getAdminUnverifiedDb(), 'ports/port-test'), {
        slug: 'port-test',
        name: 'Port Test',
        active: true,
      }),
    );
    await assertFails(
      getDoc(doc(getOperatorUnverifiedDb(), 'boats/boat-1/private_access/secrets')),
    );
  });

  it('réserve la lecture de audit_logs à l’admin et interdit toute écriture client', async () => {
    await assertFails(getDoc(doc(getOperatorDb(), 'audit_logs/log-1')));
    await assertSucceeds(getDoc(doc(getAdminDb(), 'audit_logs/log-1')));
    await assertFails(
      setDoc(doc(getAdminDb(), 'audit_logs/log-2'), { action: 'FORGED', createdAt: NOW }),
    );
  });

  it('refuse par défaut toute collection inconnue, même pour un admin', async () => {
    await assertFails(setDoc(doc(getAdminDb(), 'collection_inconnue/doc-1'), { test: true }));
    await assertFails(getDoc(doc(getAdminDb(), 'collection_inconnue/doc-1')));
  });
});