import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';
import { ALL_PORTS } from '../src/data/ports';
import { COLLECTIONS, type UserRole } from '../src/types/domain';

const LOCAL_EMULATOR_HOST_REGEX = /^(127\.0\.0\.1|localhost):\d+$/;

function assertLocalEmulatorsOnly(): void {
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'REFUSÉ : scripts/seed-emulator.ts ne peut jamais être exécuté lorsque NODE_ENV=production.',
    );
    process.exit(1);
  }

  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim() ?? '';
  const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST?.trim() ?? '';

  if (
    !LOCAL_EMULATOR_HOST_REGEX.test(authHost) ||
    !LOCAL_EMULATOR_HOST_REGEX.test(firestoreHost)
  ) {
    console.error(
      'REFUSÉ : scripts/seed-emulator.ts exige FIREBASE_AUTH_EMULATOR_HOST et FIRESTORE_EMULATOR_HOST pointant vers localhost / 127.0.0.1. Exécution bloquée par sécurité.',
    );
    process.exit(1);
  }
}

interface SeedAccountSpec {
  readonly uid: string;
  readonly email: string;
  readonly displayName: string;
  readonly phone: string;
  readonly emailVerified: boolean;
  readonly role: UserRole;
  readonly locale: 'fr' | 'en';
}

const SEED_ACCOUNTS: readonly SeedAccountSpec[] = [
  {
    uid: 'admin-1',
    email: 'admin@portverif.fr',
    displayName: 'Direction PortVerif',
    phone: '+33600000000',
    emailVerified: true,
    role: 'admin',
    locale: 'fr',
  },
  {
    uid: 'op-1',
    email: 'operateur@portverif.fr',
    displayName: 'Opérateur PortVerif',
    phone: '+33600000009',
    emailVerified: true,
    role: 'operator',
    locale: 'fr',
  },
  {
    uid: 'owner-1',
    email: 'owner1@exemple.fr',
    displayName: 'Jean Dupont',
    phone: '+33600000001',
    emailVerified: true,
    role: 'owner',
    locale: 'fr',
  },
  {
    uid: 'owner-2',
    email: 'owner2@exemple.fr',
    displayName: 'Claire Martin',
    phone: '+33600000002',
    emailVerified: true,
    role: 'owner',
    locale: 'en',
  },
  {
    uid: 'owner-unverified',
    email: 'owner-unverified@exemple.fr',
    displayName: 'Compte Non Vérifié',
    phone: '+33600000003',
    emailVerified: false,
    role: 'owner',
    locale: 'fr',
  },
];

async function upsertAuthAccount(
  auth: Auth,
  account: SeedAccountSpec,
  password: string,
): Promise<void> {
  try {
    await auth.getUser(account.uid);
    await auth.updateUser(account.uid, {
      email: account.email,
      displayName: account.displayName,
      emailVerified: account.emailVerified,
      password,
    });
  } catch {
    await auth.createUser({
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      emailVerified: account.emailVerified,
      password,
    });
  }

  await auth.setCustomUserClaims(account.uid, { role: account.role });
}

async function seedPorts(db: Firestore): Promise<void> {
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();

  for (const port of ALL_PORTS) {
    const ref = db.collection(COLLECTIONS.ports).doc(port.slug);
    batch.set(ref, {
      slug: port.slug,
      name: port.name,
      city: port.city,
      postalCode: port.postalCode,
      active: true,
      description: port.heroSummary,
      createdAt: now,
      updatedAt: now,
    });
  }

  await batch.commit();
}

async function seedUsers(db: Firestore): Promise<void> {
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();

  for (const account of SEED_ACCOUNTS) {
    const ref = db.collection(COLLECTIONS.users).doc(account.uid);
    batch.set(ref, {
      email: account.email,
      displayName: account.displayName,
      phone: account.phone,
      preferredChannel: 'email',
      locale: account.locale,
      createdAt: now,
      updatedAt: now,
    });
  }

  await batch.commit();
}

async function seedBoatsAndInspections(db: Firestore): Promise<void> {
  const now = FieldValue.serverTimestamp();
  const batch = db.batch();

  const boat1Ref = db.collection(COLLECTIONS.boats).doc('boat-1');
  batch.set(boat1Ref, {
    ownerId: 'owner-1',
    name: 'Albatros',
    model: 'Jeanneau Sun Odyssey 349',
    boatType: 'sailboat',
    lengthMeters: 10.34,
    portId: 'port-vauban-antibes',
    berthZone: 'Quai Sud',
    planTier: 'bimensuel',
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(boat1Ref.collection(COLLECTIONS.privateAccess).doc('secrets'), {
    berthNumber: 'Panne C — Poste 42',
    pontoonCode: '9988A',
    keyCustodyRef: 'Coffre #07',
    alarmNotes: 'Coupe-batterie tribord',
    updatedAt: now,
    updatedBy: 'admin-1',
  });

  const boat2Ref = db.collection(COLLECTIONS.boats).doc('boat-2');
  batch.set(boat2Ref, {
    ownerId: 'owner-2',
    name: 'Mistral',
    model: 'Bénéteau Flyer 8',
    boatType: 'motorboat',
    lengthMeters: 8.1,
    portId: 'port-lympia-nice',
    berthZone: 'Quai Nord',
    planTier: 'mensuel',
    active: true,
    createdAt: now,
    updatedAt: now,
  });

  const inspPublishedRef = db.collection(COLLECTIONS.inspections).doc('insp-published');
  batch.set(inspPublishedRef, {
    boatId: 'boat-1',
    ownerId: 'owner-1',
    portId: 'port-vauban-antibes',
    operatorId: 'op-1',
    type: 'routine',
    status: 'published',
    overallStatus: 'ok',
    checklist: {
      weatherContext: { state: 'na', note: 'Vent léger secteur Sud-Est 8 nds, mer calme.' },
      mooringLines: { state: 'ok', note: 'Amarres doublées et anti-ragage vérifié.' },
      fenders: { state: 'ok', note: 'Alignement correct le long du ponton.' },
      bilge: { state: 'ok', note: 'Fonds de cale accessibles visuellement secs.' },
      seacocks: { state: 'ok', note: 'Vannes visibles sans trace de suintement.' },
      shorePower: { state: 'ok', note: 'Rallonge de quai 230V verrouillée.' },
      batteries: { state: 'ok', note: 'Tension parc service 13,4 V relevée au tableau.' },
      ventilation: { state: 'ok', note: 'Ventilation passive satisfaisante.' },
      deckSecurity: { state: 'ok', note: 'Capots verrouillés, tauds en place.' },
    },
    photos: [],
    summary: 'Ronde de routine conforme à Port Vauban, rien à signaler.',
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(inspPublishedRef.collection(COLLECTIONS.amendments).doc('amend-1'), {
    authorId: 'admin-1',
    reason: 'Précision tension batteries',
    note: 'Tension service relevée à 13,4 V au contrôle visuel.',
    createdAt: now,
  });

  batch.set(db.collection(COLLECTIONS.inspections).doc('insp-draft'), {
    boatId: 'boat-1',
    ownerId: 'owner-1',
    portId: 'port-vauban-antibes',
    operatorId: 'op-1',
    type: 'bms_post',
    status: 'draft',
    overallStatus: 'watch',
    checklist: {
      weatherContext: { state: 'na', note: 'Fin de coup de vent Est 25 nds.' },
      mooringLines: { state: 'ok', note: 'Tension correcte après coup de vent.' },
      shorePower: { state: 'watch', note: 'Vérifier disjoncteur borne.' },
    },
    photos: [],
    summary: 'Brouillon de ronde post-BMS en cours de finalisation.',
    createdAt: now,
    updatedAt: now,
  });

  await batch.commit();
}

async function main(): Promise<void> {
  assertLocalEmulatorsOnly();

  const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GCLOUD_PROJECT ??
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ??
    'demo-portverif';

  if (getApps().length === 0) {
    initializeApp({ projectId });
  }

  const auth = getAuth();
  const db = getFirestore();
  const emulatorPassword =
    process.env.PORTVERIF_EMULATOR_PASSWORD ?? 'PortVerifEmulatorOnly!';

  for (const account of SEED_ACCOUNTS) {
    await upsertAuthAccount(auth, account, emulatorPassword);
  }

  await seedPorts(db);
  await seedUsers(db);
  await seedBoatsAndInspections(db);

  console.log('Seed émulateurs terminé avec succès :', {
    projectId,
    portsSeeded: ALL_PORTS.length,
    accountsSeeded: SEED_ACCOUNTS.map((a) => ({
      uid: a.uid,
      email: a.email,
      role: a.role,
      emailVerified: a.emailVerified,
    })),
    boatsSeeded: ['boat-1 (with private_access/secrets)', 'boat-2'],
    inspectionsSeeded: ['insp-published (+ amend-1)', 'insp-draft'],
  });
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error('Échec seed émulateurs :', message);
  process.exit(1);
});
