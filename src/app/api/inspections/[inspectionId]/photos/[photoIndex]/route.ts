import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession } from '@/lib/auth/server-guards';
import { getAdminDb, getAdminStorage } from '@/lib/firebase/admin';
import { MAX_INSPECTION_PHOTOS } from '@/lib/inspections/checklist';
import { validateInspectionPhotoPath } from '@/lib/inspections/owner-report';
import { COLLECTIONS } from '@/types/domain';

export const runtime = 'nodejs';

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' };
const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;

const ALLOWED_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  'image/webp',
  'image/jpeg',
  'image/png',
]);

const inspectionIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{1,128}$/);

const photoIndexSchema = z
  .string()
  .trim()
  .regex(/^(0|[1-9][0-9]{0,2})$/)
  .transform((value) => Number(value))
  .pipe(z.number().int().min(0).max(MAX_INSPECTION_PHOTOS - 1));

function readSafeErrorStatus(err: unknown): {
  readonly code?: string | number;
  readonly name: string;
} {
  if (err instanceof Error) {
    const withCode = err as Error & { code?: unknown };
    const code =
      typeof withCode.code === 'string' || typeof withCode.code === 'number'
        ? withCode.code
        : undefined;
    return {
      name: err.name,
      ...(code !== undefined ? { code } : {}),
    };
  }
  return { name: 'UnknownError' };
}

function isStorageNotFoundError(err: unknown): boolean {
  const meta = readSafeErrorStatus(err);
  return (
    meta.code === 404 ||
    meta.code === '404' ||
    meta.code === 'storage/object-not-found'
  );
}

function resolveAllowedContentType(
  rawContentType: unknown,
  storagePath: string,
): string | null {
  if (typeof rawContentType === 'string') {
    const baseType = rawContentType.split(';')[0]?.trim().toLowerCase() ?? '';
    if (ALLOWED_IMAGE_MIME_TYPES.has(baseType)) {
      return baseType;
    }
    if (baseType.length > 0 && baseType !== 'application/octet-stream') {
      return null;
    }
  }

  const lowerPath = storagePath.toLowerCase();
  if (lowerPath.endsWith('.webp')) {
    return 'image/webp';
  }
  if (lowerPath.endsWith('.jpg') || lowerPath.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (lowerPath.endsWith('.png')) {
    return 'image/png';
  }

  return null;
}

export async function GET(
  _request: Request,
  context: {
    readonly params: Promise<{ inspectionId: string; photoIndex: string }>;
  },
): Promise<NextResponse> {
  let inspectionIdForLog = 'unknown';

  try {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { ok: false, errorCode: 'UNAUTHENTICATED' },
        { status: 401, headers: NO_STORE_HEADERS },
      );
    }

    if (!session.emailVerified) {
      return NextResponse.json(
        { ok: false, errorCode: 'EMAIL_NOT_VERIFIED' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const { inspectionId: rawInspectionId, photoIndex: rawPhotoIndex } =
      await context.params;
    const parsedId = inspectionIdSchema.safeParse(rawInspectionId);
    const parsedIndex = photoIndexSchema.safeParse(rawPhotoIndex);

    if (!parsedId.success || !parsedIndex.success) {
      return NextResponse.json(
        { ok: false, errorCode: 'INVALID_PARAMS' },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }

    const inspectionId = parsedId.data;
    const photoIndex = parsedIndex.data;
    inspectionIdForLog = inspectionId;

    const db = getAdminDb();
    const inspectionSnap = await db
      .collection(COLLECTIONS.inspections)
      .doc(inspectionId)
      .get();

    if (!inspectionSnap.exists) {
      return NextResponse.json(
        { ok: false, errorCode: 'NOT_FOUND' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const inspectionData = inspectionSnap.data() ?? {};
    const ownerId =
      typeof inspectionData.ownerId === 'string' ? inspectionData.ownerId : '';
    const boatId =
      typeof inspectionData.boatId === 'string' ? inspectionData.boatId : '';
    const status =
      typeof inspectionData.status === 'string' ? inspectionData.status : '';

    const isStaff =
      session.role === 'admin' || session.role === 'operator';
    const isPublishedOwner =
      ownerId === session.uid && status === 'published';

    if (!isStaff && !isPublishedOwner) {
      return NextResponse.json(
        { ok: false, errorCode: 'FORBIDDEN' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const photosRaw = Array.isArray(inspectionData.photos)
      ? inspectionData.photos
      : [];
    const targetPhoto = photosRaw[photoIndex] as unknown;
    const storagePath =
      typeof targetPhoto === 'object' &&
      targetPhoto !== null &&
      'storagePath' in targetPhoto &&
      typeof (targetPhoto as { readonly storagePath?: unknown }).storagePath === 'string'
        ? (targetPhoto as { readonly storagePath: string }).storagePath.trim()
        : '';

    if (!storagePath) {
      return NextResponse.json(
        { ok: false, errorCode: 'PHOTO_NOT_FOUND' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    if (
      !validateInspectionPhotoPath(storagePath, {
        ownerId,
        boatId,
        inspectionId,
      })
    ) {
      return NextResponse.json(
        { ok: false, errorCode: 'INVALID_PHOTO_PATH' },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }

    const file = getAdminStorage().bucket().file(storagePath);
    const [metadata] = await file.getMetadata();
    const contentType = resolveAllowedContentType(
      metadata.contentType,
      storagePath,
    );

    if (!contentType) {
      return NextResponse.json(
        { ok: false, errorCode: 'UNSUPPORTED_MEDIA_TYPE' },
        { status: 415, headers: NO_STORE_HEADERS },
      );
    }

    if (metadata.size !== undefined) {
      const declaredSize = Number(metadata.size);
      if (
        !Number.isFinite(declaredSize) ||
        declaredSize < 0 ||
        declaredSize > MAX_DOWNLOAD_BYTES
      ) {
        return NextResponse.json(
          { ok: false, errorCode: 'PAYLOAD_TOO_LARGE' },
          { status: 413, headers: NO_STORE_HEADERS },
        );
      }
    }

    const [buffer] = await file.download();
    if (buffer.byteLength > MAX_DOWNLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, errorCode: 'PAYLOAD_TOO_LARGE' },
        { status: 413, headers: NO_STORE_HEADERS },
      );
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    if (isStorageNotFoundError(err)) {
      return NextResponse.json(
        { ok: false, errorCode: 'PHOTO_NOT_FOUND' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    console.error('[api/inspections/photos] failed to stream report photo', {
      inspectionId: inspectionIdForLog,
      ...readSafeErrorStatus(err),
    });

    return NextResponse.json(
      { ok: false, errorCode: 'INTERNAL_ERROR' },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
