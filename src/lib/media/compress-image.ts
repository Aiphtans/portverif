export const MAX_IMAGE_DIMENSION = 1600;
export const DEFAULT_IMAGE_QUALITY = 0.78;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type SupportedUploadMimeType = 'image/webp' | 'image/jpeg';

export type ImageCompressionErrorCode =
  | 'UNSUPPORTED_TYPE'
  | 'FILE_TOO_LARGE'
  | 'DECODE_FAILED'
  | 'CANVAS_UNAVAILABLE';

export class ImageCompressionError extends Error {
  readonly code: ImageCompressionErrorCode;

  constructor(code: ImageCompressionErrorCode, message: string) {
    super(message);
    this.name = 'ImageCompressionError';
    this.code = code;
  }
}

export interface ResizedDimensions {
  readonly width: number;
  readonly height: number;
}

export interface CompressedImageResult {
  readonly blob: Blob;
  readonly mimeType: SupportedUploadMimeType;
  readonly width: number;
  readonly height: number;
  readonly sizeBytes: number;
}

export function calculateResizedDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_IMAGE_DIMENSION,
): ResizedDimensions {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isFinite(maxDimension) ||
    maxDimension <= 0
  ) {
    throw new ImageCompressionError(
      'DECODE_FAILED',
      'Dimensions source invalides pour le redimensionnement.',
    );
  }

  if (width <= maxDimension && height <= maxDimension) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }

  if (width >= height) {
    const ratio = maxDimension / width;
    return {
      width: Math.round(maxDimension),
      height: Math.max(1, Math.round(height * ratio)),
    };
  }

  const ratio = maxDimension / height;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.round(maxDimension),
  };
}

export function validateCompressedImageResult(input: {
  readonly sizeBytes: number;
  readonly mimeType: string;
}): asserts input is {
  readonly sizeBytes: number;
  readonly mimeType: SupportedUploadMimeType;
} {
  if (input.mimeType !== 'image/webp' && input.mimeType !== 'image/jpeg') {
    throw new ImageCompressionError(
      'UNSUPPORTED_TYPE',
      'Format photo non pris en charge après compression (WebP ou JPEG requis).',
    );
  }

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    throw new ImageCompressionError(
      'DECODE_FAILED',
      'La photo compressée est vide ou corrompue.',
    );
  }

  if (input.sizeBytes > MAX_UPLOAD_BYTES) {
    throw new ImageCompressionError(
      'FILE_TOO_LARGE',
      'La photo dépasse la limite maximale de 5 Mo même après compression.',
    );
  }
}

interface DecodedImageSource {
  readonly width: number;
  readonly height: number;
  readonly drawSource: CanvasImageSource;
  readonly cleanup: () => void;
}

async function decodeImageSource(file: Blob): Promise<DecodedImageSource> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        drawSource: bitmap,
        cleanup: () => {
          bitmap.close();
        },
      };
    } catch {
      // Fallback via HTMLImageElement ci-dessous si le navigateur ne décode pas via createImageBitmap
    }
  }

  if (
    typeof Image === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    throw new ImageCompressionError(
      'CANVAS_UNAVAILABLE',
      'Décodage image indisponible dans cet environnement.',
    );
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () =>
        reject(
          new ImageCompressionError(
            'DECODE_FAILED',
            'Impossible de lire le fichier image sélectionné.',
          ),
        );
      element.src = objectUrl;
    });

    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      drawSource: img,
      cleanup: () => {
        URL.revokeObjectURL(objectUrl);
      },
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

async function encodeViaOffscreenCanvas(
  source: DecodedImageSource,
  target: ResizedDimensions,
  quality: number,
): Promise<Blob | null> {
  if (typeof OffscreenCanvas === 'undefined') {
    return null;
  }

  const canvas = new OffscreenCanvas(target.width, target.height);
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.convertToBlob !== 'function') {
    return null;
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(source.drawSource, 0, 0, target.width, target.height);

  try {
    const webpBlob = await canvas.convertToBlob({ type: 'image/webp', quality });
    if (webpBlob.type === 'image/webp') {
      return webpBlob;
    }
  } catch {
    // Repli sur JPEG ci-dessous
  }

  try {
    const jpegBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    if (jpegBlob.type === 'image/jpeg') {
      return jpegBlob;
    }
    return null;
  } catch {
    return null;
  }
}

async function encodeViaHtmlCanvas(
  source: DecodedImageSource,
  target: ResizedDimensions,
  quality: number,
): Promise<Blob> {
  if (typeof document === 'undefined') {
    throw new ImageCompressionError(
      'CANVAS_UNAVAILABLE',
      'Canvas navigateur indisponible pour la compression photo.',
    );
  }

  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new ImageCompressionError(
      'CANVAS_UNAVAILABLE',
      'Contexte graphique 2D indisponible.',
    );
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(source.drawSource, 0, 0, target.width, target.height);

  const exportWithMime = (mime: SupportedUploadMimeType): Promise<Blob | null> =>
    new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    });

  const webpBlob = await exportWithMime('image/webp');
  if (webpBlob && webpBlob.type === 'image/webp') {
    return webpBlob;
  }

  const jpegBlob = await exportWithMime('image/jpeg');
  if (!jpegBlob) {
    throw new ImageCompressionError(
      'DECODE_FAILED',
      'Échec de la compression JPEG de la photo.',
    );
  }

  return jpegBlob;
}

/**
 * Redimensionne à <= 1600 px et ré-encode côté client en WebP (repli JPEG)
 * à qualité 0.78. Le passage par Canvas supprime les métadonnées EXIF brutes
 * (coordonnées GPS personnelles, modèle de téléphone).
 */
export async function compressImageFile(
  file: Blob,
  options?: { readonly maxDimension?: number; readonly quality?: number },
): Promise<CompressedImageResult> {
  if (file.size <= 0) {
    throw new ImageCompressionError('DECODE_FAILED', 'Fichier image vide.');
  }

  if (file.type && !file.type.startsWith('image/')) {
    throw new ImageCompressionError(
      'UNSUPPORTED_TYPE',
      'Le fichier sélectionné n’est pas une image.',
    );
  }

  const maxDimension = options?.maxDimension ?? MAX_IMAGE_DIMENSION;
  const quality = options?.quality ?? DEFAULT_IMAGE_QUALITY;

  const decoded = await decodeImageSource(file);

  try {
    const target = calculateResizedDimensions(decoded.width, decoded.height, maxDimension);
    const encodedBlob =
      (await encodeViaOffscreenCanvas(decoded, target, quality)) ??
      (await encodeViaHtmlCanvas(decoded, target, quality));

    const resultSummary = {
      sizeBytes: encodedBlob.size,
      mimeType: encodedBlob.type,
    };
    validateCompressedImageResult(resultSummary);

    return {
      blob: encodedBlob,
      mimeType: resultSummary.mimeType,
      width: target.width,
      height: target.height,
      sizeBytes: resultSummary.sizeBytes,
    };
  } finally {
    decoded.cleanup();
  }
}
