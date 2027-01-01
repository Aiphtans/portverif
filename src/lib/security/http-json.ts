import 'server-only';
import { NextResponse } from 'next/server';

const MAX_DEFAULT_JSON_BYTES = 16 * 1024;

export function isJsonContentType(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }
  const mimeType = contentType.split(';')[0]?.trim().toLowerCase();
  return mimeType === 'application/json';
}

export async function readTextWithLimit(
  request: Request,
  maxBytes: number = MAX_DEFAULT_JSON_BYTES,
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413 }> {
  if (!request.body) {
    try {
      const text = await request.text();
      if (Buffer.byteLength(text, 'utf8') > maxBytes) {
        return { ok: false, status: 413 };
      }
      return { ok: true, text };
    } catch {
      return { ok: false, status: 400 };
    }
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (!value) {
        continue;
      }
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, text: new TextDecoder('utf-8').decode(combined) };
}

export async function parseJsonObjectBody(
  request: Request,
  maxBytes: number = MAX_DEFAULT_JSON_BYTES,
): Promise<
  | { readonly ok: true; readonly data: Record<string, unknown> }
  | { readonly ok: false; readonly response: NextResponse }
> {
  const noStoreHeaders = { 'Cache-Control': 'no-store' };

  if (!isJsonContentType(request.headers.get('content-type'))) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, errorCode: 'UNSUPPORTED_CONTENT_TYPE' },
        { status: 415, headers: noStoreHeaders },
      ),
    };
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json(
          { ok: false, errorCode: 'PAYLOAD_TOO_LARGE' },
          { status: 413, headers: noStoreHeaders },
        ),
      };
    }
  }

  const readResult = await readTextWithLimit(request, maxBytes);
  if (!readResult.ok) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          ok: false,
          errorCode: readResult.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_BODY',
        },
        { status: readResult.status, headers: noStoreHeaders },
      ),
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readResult.text);
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, errorCode: 'INVALID_JSON' },
        { status: 400, headers: noStoreHeaders },
      ),
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      ok: false,
      response: NextResponse.json(
        { ok: false, errorCode: 'INVALID_JSON' },
        { status: 400, headers: noStoreHeaders },
      ),
    };
  }

  return { ok: true, data: parsed as Record<string, unknown> };
}
