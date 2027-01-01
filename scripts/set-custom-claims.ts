import { parseArgs } from 'node:util';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type UserRecord } from 'firebase-admin/auth';

const ALLOWED_ROLES = ['admin', 'operator', 'owner', 'none'] as const;
type RoleOption = (typeof ALLOWED_ROLES)[number];

const MAX_CLAIMS_BYTES = 1000;

function isValidRole(value: string | undefined): value is RoleOption {
  return value !== undefined && (ALLOWED_ROLES as readonly string[]).includes(value);
}

function printUsage(): void {
  console.error(`Usage:
  npx tsx scripts/set-custom-claims.ts --email <email> --role <admin|operator|owner|none> [--project <id>] [--dry-run] [--no-revoke]
  npx tsx scripts/set-custom-claims.ts --uid <uid> --role <admin|operator|owner|none> [--project <id>] [--dry-run] [--no-revoke]`);
}

function initAdminApp(projectId?: string): void {
  if (getApps().length > 0) return;

  const resolvedProjectId =
    projectId ?? process.env.FIREBASE_PROJECT_ID ?? process.env.GCLOUD_PROJECT;

  // En mode émulateur, aucun fichier de compte de service n'est requis
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    initializeApp({ projectId: resolvedProjectId ?? 'demo-portverif' });
    return;
  }

  initializeApp({
    credential: applicationDefault(),
    ...(resolvedProjectId ? { projectId: resolvedProjectId } : {}),
  });
}

async function resolveTargetUser(email?: string, uid?: string): Promise<UserRecord> {
  const auth = getAuth();
  if (uid) return auth.getUser(uid);
  if (email) return auth.getUserByEmail(email);
  throw new Error('Fournir soit --email, soit --uid.');
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      email: { type: 'string' },
      uid: { type: 'string' },
      role: { type: 'string' },
      project: { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      'no-revoke': { type: 'boolean', default: false },
    },
    strict: true,
  });

  const hasEmail = Boolean(values.email);
  const hasUid = Boolean(values.uid);

  if (hasEmail === hasUid || !isValidRole(values.role)) {
    printUsage();
    process.exit(1);
  }

  initAdminApp(values.project);

  const auth = getAuth();
  const user = await resolveTargetUser(values.email, values.uid);
  const currentClaims: Record<string, unknown> = { ...(user.customClaims ?? {}) };
  const nextClaims: Record<string, unknown> = { ...currentClaims };

  if (values.role === 'none') {
    delete nextClaims.role;
  } else {
    nextClaims.role = values.role;
  }

  const serializedBytes = Buffer.byteLength(JSON.stringify(nextClaims), 'utf8');
  if (serializedBytes > MAX_CLAIMS_BYTES) {
    throw new Error(
      `Taille des Custom Claims dépassée (${serializedBytes} octets > ${MAX_CLAIMS_BYTES} octets).`,
    );
  }

  console.log('Cible      :', {
    uid: user.uid,
    email: user.email ?? '(sans email)',
    emailVerified: user.emailVerified,
    emulator: process.env.FIREBASE_AUTH_EMULATOR_HOST ?? 'PRODUCTION',
  });
  console.log('Claims AVANT:', currentClaims);
  console.log('Claims APRÈS:', nextClaims);

  if (!user.emailVerified) {
    console.warn(
      'ATTENTION : email_verified est à false. Les règles propriétaire exigent un email vérifié.',
    );
  }

  if (values['dry-run']) {
    console.log('[DRY-RUN] Aucune modification appliquée.');
    return;
  }

  await auth.setCustomUserClaims(user.uid, nextClaims);

  if (!values['no-revoke']) {
    await auth.revokeRefreshTokens(user.uid);
    console.log('Refresh tokens révoqués : reconnexion ou getIdToken(true) requis côté client.');
  }

  const updated = await auth.getUser(user.uid);
  console.log('Confirmation serveur :', updated.customClaims ?? {});
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error('Échec attribution des claims :', message);
  process.exit(1);
});