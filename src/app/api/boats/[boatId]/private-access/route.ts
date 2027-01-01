import { FieldValue } from 'firebase-admin/firestore';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession } from '@/lib/auth/server-guards';
import { getAdminDb } from '@/lib/firebase/admin';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { COLLECTIONS } from '@/types/domain';

export const runtime = 'nodejs';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };
const PRIVATE_ACCESS_RATE_LIMIT = 30;
const PRIVATE_ACCESS_WINDOW_MS = 10 * 60 * 1000;

const boatIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{1,128}$/, 'Identifiant bateau invalide.');

interface PrivateAccessResponsePayload {
  readonly berthNumber: string;
  readonly pontoonCode?: string;
  readonly keyCustodyRef?: string;
  readonly alarmNotes?: string;
  readonly updatedBy?: string;
}

function readOptionalString(data: Record<string, unknown>, key: string): string | undefined {
  const value = data[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function extractSecretsPayload(data: Record<string, unknown>): PrivateAccessResponsePayload {
  const berthNumber = typeof data.berthNumber === 'string' ? data.berthNumber : '';
  const pontoonCode = readOptionalString(data, 'pontoonCode');
  const keyCustodyRef = readOptionalString(data, 'keyCustodyRef');
  const alarmNotes = readOptionalString(data, 'alarmNotes');
  const updatedBy = readOptionalString(data, 'updatedBy');

  return {
    berthNumber,
    ...(pontoonCode !== undefined ? { pontoonCode } : {}),
    ...(keyCustodyRef !== undefined ? { keyCustodyRef } : {}),
    ...(alarmNotes !== undefined ? { alarmNotes } : {}),
    ...(updatedBy !== undefined ? { updatedBy } : {}),
  };
}

function extractSafeErrorMeta(err: unknown): { name: string; code?: string } {
  if (err instanceof Error) {
    const withCode = err as Error & { code?: unknown };
    return {
      name: err.name,
      ...(typeof withCode.code === 'string' || typeof withCode.code === 'number'
        ? { code: String(withCode.code) }
        : {}),
    };
  }
  return { name: 'UnknownError' };
}

export async function GET(
  _request: Request,
  context: { readonly params: Promise<{ boatId: string }> },
): Promise<NextResponse> {
  let boatIdForLog = 'unknown';

  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { ok: false, errorCode: 'UNAUTHENTICATED' },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    if (
      !session.emailVerified ||
      (session.role !== 'admin' && session.role !== 'operator')
    ) {
      return NextResponse.json(
        { ok: false, errorCode: 'FORBIDDEN' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const rateResult = checkRateLimit(`private-access:${session.uid}`, {
      limit: PRIVATE_ACCESS_RATE_LIMIT,
      windowMs: PRIVATE_ACCESS_WINDOW_MS,
    });
    if (!rateResult.allowed) {
      return NextResponse.json(
        { ok: false, errorCode: 'RATE_LIMITED' },
        {
          status: 429,
          headers: {
            ...NO_STORE_HEADERS,
            'Retry-After': String(rateResult.retryAfterSeconds),
          },
        },
      );
    }

    const { boatId: rawBoatId } = await context.params;
    const parsedBoatId = boatIdSchema.safeParse(rawBoatId);
    if (!parsedBoatId.success) {
      return NextResponse.json(
        { ok: false, errorCode: 'INVALID_BOAT_ID' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const boatId = parsedBoatId.data;
    boatIdForLog = boatId;
    const targetPath = `${COLLECTIONS.boats}/${boatId}/${COLLECTIONS.privateAccess}/secrets`;

    const db = getAdminDb();
    const secretsSnap = await db
      .collection(COLLECTIONS.boats)
      .doc(boatId)
      .collection(COLLECTIONS.privateAccess)
      .doc('secrets')
      .get();

    if (!secretsSnap.exists) {
      return NextResponse.json(
        { ok: false, errorCode: 'NOT_FOUND' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const rawData = secretsSnap.data() ?? {};

    // Traçabilité obligatoire (fail-closed) : aucune donnée sensible retournée sans trace d'audit.
    await db.collection(COLLECTIONS.auditLogs).add({
      actorId: session.uid,
      action: 'READ_PRIVATE_ACCESS',
      targetPath,
      metadata: {
        role: session.role,
        boatId,
      },
      createdAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json(
      {
        ok: true,
        boatId,
        secrets: extractSecretsPayload(rawData),
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error('[api/boats/private-access] failed to serve audited secrets', {
      boatId: boatIdForLog,
      ...extractSafeErrorMeta(err),
    });
    return NextResponse.json(
      { ok: false, errorCode: 'INTERNAL_ERROR' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
