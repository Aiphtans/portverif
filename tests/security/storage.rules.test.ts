import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteObject,
  getBytes,
  listAll,
  ref,
  uploadBytes,
} from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'portverif-storage-rules-test';

function parseHostPort(raw: string, fallbackHost: string, fallbackPort: number) {
  if (!raw) {
    return { host: fallbackHost, port: fallbackPort };
  }
  const lastColon = raw.lastIndexOf(':');
  return {
    host: raw.slice(0, lastColon),
    port: Number(raw.slice(lastColon + 1)),
  };
}

let testEnv: RulesTestEnvironment;

const getAnonStorage = () => testEnv.unauthenticatedContext().storage();
const getAdminStorage = () =>
  testEnv
    .authenticatedContext('admin-1', {
      email: 'admin@portverif.fr',
      email_verified: true,
      role: 'admin',
    })
    .storage();
const getOperatorStorage = () =>
  testEnv
    .authenticatedContext('op-1', {
      email: 'operateur@portverif.fr',
      email_verified: true,
      role: 'operator',
    })
    .storage();
const getOperatorUnverifiedStorage = () =>
  testEnv
    .authenticatedContext('op-unverified', {
      email: 'operateur@portverif.fr',
      email_verified: false,
      role: 'operator',
    })
    .storage();
const getOwner1Storage = () =>
  testEnv
    .authenticatedContext('owner-1', {
      email: 'owner1@exemple.fr',
      email_verified: true,
      role: 'owner',
    })
    .storage();
const getOwner1UnverifiedStorage = () =>
  testEnv
    .authenticatedContext('owner-1', {
      email: 'owner1@exemple.fr',
      email_verified: false,
      role: 'owner',
    })
    .storage();
const getOwner2Storage = () =>
  testEnv
    .authenticatedContext('owner-2', {
      email: 'owner2@exemple.fr',
      email_verified: true,
      role: 'owner',
    })
    .storage();

const DRAFT_PHOTO_PATH = 'inspections/owner-1/boat-1/insp-draft/amarre.jpg';
const PUBLISHED_PHOTO_PATH = 'inspections/owner-1/boat-1/insp-published/pont.jpg';
const PUBLIC_ASSET_PATH = 'public/ports/port-vauban.webp';

const TINY_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const TINY_WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46]);

async function seedStorageFixtures(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminStorage = ctx.storage();
    await uploadBytes(ref(adminStorage, DRAFT_PHOTO_PATH), TINY_JPEG, {
      contentType: 'image/jpeg',
    });
    await uploadBytes(ref(adminStorage, PUBLISHED_PHOTO_PATH), TINY_JPEG, {
      contentType: 'image/jpeg',
    });
    await uploadBytes(ref(adminStorage, PUBLIC_ASSET_PATH), TINY_WEBP, {
      contentType: 'image/webp',
    });
  });
}

beforeAll(async () => {
  const storageCfg = parseHostPort(
    process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? '',
    '127.0.0.1',
    9199,
  );

  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    storage: {
      ...storageCfg,
      rules: readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf8'),
    },
  });
}, 30_000);

beforeEach(async () => {
  await testEnv.clearStorage();
  await seedStorageFixtures();
});

afterAll(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

describe('Storage Rules — Photos d’inspections et médias publics', () => {
  it('refuse toute lecture/listage direct client (anonyme, non vérifié, anti-IDOR) et réserve la lecture aux opérateurs/admins vérifiés', async () => {
    // Anonyme et propriétaires non vérifiés refusés
    await assertFails(getBytes(ref(getAnonStorage(), DRAFT_PHOTO_PATH)));
    await assertFails(getBytes(ref(getOwner1UnverifiedStorage(), PUBLISHED_PHOTO_PATH)));
    await assertFails(getBytes(ref(getOperatorUnverifiedStorage(), DRAFT_PHOTO_PATH)));

    // Anti-IDOR et blocage des lectures directes client (URLs signées / proxy serveur dédiés aux clients)
    await assertFails(getBytes(ref(getOwner1Storage(), DRAFT_PHOTO_PATH)));
    await assertFails(getBytes(ref(getOwner1Storage(), PUBLISHED_PHOTO_PATH)));
    await assertFails(getBytes(ref(getOwner2Storage(), DRAFT_PHOTO_PATH)));
    await assertFails(getBytes(ref(getOwner2Storage(), PUBLISHED_PHOTO_PATH)));
    await assertFails(
      listAll(ref(getOwner1Storage(), 'inspections/owner-1/boat-1/insp-published')),
    );
    await assertFails(
      listAll(ref(getOwner2Storage(), 'inspections/owner-1/boat-1/insp-published')),
    );
    await assertFails(
      uploadBytes(
        ref(getOwner1UnverifiedStorage(), 'inspections/owner-1/boat-1/insp-draft/u.webp'),
        TINY_WEBP,
        { contentType: 'image/webp' },
      ),
    );

    // Opérateur et admin vérifiés autorisés
    await assertSucceeds(getBytes(ref(getOperatorStorage(), DRAFT_PHOTO_PATH)));
    await assertSucceeds(
      listAll(ref(getOperatorStorage(), 'inspections/owner-1/boat-1/insp-published')),
    );
    await assertSucceeds(getBytes(ref(getAdminStorage(), PUBLISHED_PHOTO_PATH)));
  });

  it('autorise l’upload opérateur WebP/JPEG <= 5 Mo sans écrasement/suppression, bloque > 5 Mo et non-images (HTML/PDF)', async () => {
    const newJpeg = ref(
      getOperatorStorage(),
      'inspections/owner-1/boat-1/insp-draft/cale.jpg',
    );
    const newWebp = ref(
      getOperatorStorage(),
      'inspections/owner-1/boat-1/insp-draft/pont-avant.webp',
    );
    await assertSucceeds(uploadBytes(newJpeg, TINY_JPEG, { contentType: 'image/jpeg' }));
    await assertSucceeds(uploadBytes(newWebp, TINY_WEBP, { contentType: 'image/webp' }));

    // Upload admin WebP autorisé
    await assertSucceeds(
      uploadBytes(
        ref(getAdminStorage(), 'inspections/owner-1/boat-1/insp-draft/admin.webp'),
        TINY_WEBP,
        { contentType: 'image/webp' },
      ),
    );

    // Écrasement ou suppression interdit pour opérateur et propriétaire
    await assertFails(
      uploadBytes(ref(getOperatorStorage(), DRAFT_PHOTO_PATH), TINY_JPEG, {
        contentType: 'image/jpeg',
      }),
    );
    await assertFails(deleteObject(ref(getOperatorStorage(), DRAFT_PHOTO_PATH)));
    await assertFails(
      uploadBytes(
        ref(getOwner1Storage(), 'inspections/owner-1/boat-1/insp-draft/client.jpg'),
        TINY_JPEG,
        { contentType: 'image/jpeg' },
      ),
    );
    await assertFails(
      uploadBytes(
        ref(getOwner2Storage(), 'inspections/owner-1/boat-1/insp-draft/idor.webp'),
        TINY_WEBP,
        { contentType: 'image/webp' },
      ),
    );

    // Refus fichiers non-images (application/pdf, text/html) et taille > 5 Mo
    await assertFails(
      uploadBytes(
        ref(getOperatorStorage(), 'inspections/owner-1/boat-1/insp-draft/doc.pdf'),
        TINY_JPEG,
        { contentType: 'application/pdf' },
      ),
    );
    await assertFails(
      uploadBytes(
        ref(getOperatorStorage(), 'inspections/owner-1/boat-1/insp-draft/payload.html'),
        new TextEncoder().encode('<script>alert(1)</script>'),
        { contentType: 'text/html' },
      ),
    );
    const oversized = new Uint8Array(5 * 1024 * 1024 + 1);
    await assertFails(
      uploadBytes(
        ref(getOperatorStorage(), 'inspections/owner-1/boat-1/insp-draft/trop-gros.jpg'),
        oversized,
        { contentType: 'image/jpeg' },
      ),
    );

    // Admin peut mettre à jour/écraser et supprimer
    await assertSucceeds(
      uploadBytes(ref(getAdminStorage(), DRAFT_PHOTO_PATH), TINY_JPEG, {
        contentType: 'image/jpeg',
      }),
    );
    await assertSucceeds(deleteObject(ref(getAdminStorage(), DRAFT_PHOTO_PATH)));
  });

  it('protège /public/ (lecture publique, écriture et suppression admin uniquement) et verrouille le reste', async () => {
    await assertSucceeds(getBytes(ref(getAnonStorage(), PUBLIC_ASSET_PATH)));

    await assertFails(
      uploadBytes(ref(getAnonStorage(), 'public/anon.png'), TINY_JPEG, {
        contentType: 'image/png',
      }),
    );
    await assertFails(
      uploadBytes(ref(getOperatorStorage(), 'public/op.png'), TINY_JPEG, {
        contentType: 'image/png',
      }),
    );
    await assertFails(deleteObject(ref(getOperatorStorage(), PUBLIC_ASSET_PATH)));

    const adminNewPublic = ref(getAdminStorage(), 'public/ports/port-gallice.png');
    await assertSucceeds(
      uploadBytes(adminNewPublic, TINY_JPEG, { contentType: 'image/png' }),
    );
    await assertSucceeds(
      uploadBytes(adminNewPublic, TINY_WEBP, { contentType: 'image/webp' }),
    );
    await assertSucceeds(deleteObject(adminNewPublic));

    // Verrou global hors /inspections et /public
    await assertFails(getBytes(ref(getAdminStorage(), 'private/secret.txt')));
    await assertFails(
      uploadBytes(ref(getAdminStorage(), 'private/secret.jpg'), TINY_JPEG, {
        contentType: 'image/jpeg',
      }),
    );
  });
});
