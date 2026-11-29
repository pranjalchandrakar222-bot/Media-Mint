import type { Article } from '../types/cms';

export const MAX_INLINE_IMAGE_BYTES = 220_000;
export const MAX_THUMBNAIL_INLINE_BYTES = 95_000;
export const MAX_FIRESTORE_DOC_BYTES = 850_000; // Safe margin below Firestore 1 MiB (1,048,576 B) limit

const TARGET_FEATURED_BYTES = 175_000; // Target 80–180 KB for 1200x675 WebP
const TARGET_THUMBNAIL_BYTES = 58_000; // Target 30–60 KB for 640x360 WebP
const TARGET_SOCIAL_BYTES = 185_000; // Target 100–200 KB for 1200x630 JPEG
const MAX_UPLOAD_SOURCE_BYTES = 12 * 1024 * 1024; // 12 MB raw file guard

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

export type CropAspectOption = '16:9' | '4:3' | 'original';

export interface ImageCropOptions {
  aspectRatio?: CropAspectOption;
  zoom?: number; // 1 to 2.5
  focalX?: number; // 0 to 100 (percent)
  focalY?: number; // 0 to 100 (percent)
}

export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
  originalSizeBytes: number;
  compressionPercent: number;
  width: number;
  height: number;
  format: 'webp' | 'jpeg';
}

export interface MultiVariantImageResult {
  featured: CompressedImageResult; // 1200x675 WebP (80–180 KB target)
  thumbnail: CompressedImageResult; // 640x360 WebP (30–60 KB target)
  socialJpeg: CompressedImageResult; // 1200x630 JPEG (100–200 KB target for WhatsApp/OG)
  originalSizeBytes: number;
  compressionPercent: number;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function estimateDataUrlBinaryBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - commaIdx - 1;
  return Math.round((base64Len * 3) / 4);
}

/**
 * Estimates exact UTF-8 byte footprint of a Firestore document payload (including Base64 strings)
 * so writes never risk hitting Firestore's hard 1 MiB document limit.
 */
export function estimateFirestoreDocBytes(payload: Record<string, unknown>): number {
  try {
    const json = JSON.stringify(payload);
    return new TextEncoder().encode(json).length;
  } catch {
    return 0;
  }
}

export function validateImageFile(file: File): void {
  const lowerName = (file.name || '').toLowerCase();
  const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext)
  );
  const hasValidMime = ALLOWED_IMAGE_MIME_TYPES.includes(
    file.type.toLowerCase() as (typeof ALLOWED_IMAGE_MIME_TYPES)[number]
  );

  if (!hasValidMime && !hasValidExt) {
    throw new Error(
      'अमान्य फ़ाइल फ़ॉर्मेट। कृपया केवल JPG, JPEG, PNG या WebP इमेज फ़ाइल चुनें।'
    );
  }
  if (file.size > MAX_UPLOAD_SOURCE_BYTES) {
    throw new Error(
      'इमेज फ़ाइल 12 MB से बड़ी है। कृपया छोटी फ़ाइल चुनें या सीधे HTTPS इमेज URL पेस्ट करें।'
    );
  }
}

export function isValidImageSource(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:image/')) {
    return /^data:image\/(webp|jpeg|jpg|png);base64,/.test(trimmed);
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isPublicHttpsImageUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('data:')) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Canonical resolver for article featured image URL.
 * Always prioritizes `article.imageUrl` and falls back safely to any legacy field names if present.
 */
export function resolveArticleImage(
  article: Partial<Article> & Record<string, unknown>
): string | undefined {
  const candidates = [
    article.imageUrl,
    article.featuredImage,
    article.image,
    article.thumbnail,
    article.coverImage,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return undefined;
}

/**
 * Returns the lightest suitable image URL for homepage/list thumbnail cards while falling back cleanly to `imageUrl`.
 */
export function resolveArticleThumbnail(article: Article): string | undefined {
  if (article.thumbnailUrl && article.thumbnailUrl.trim().length > 0) {
    return article.thumbnailUrl.trim();
  }
  return article.imageUrl?.trim() || undefined;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('इमेज फ़ाइल पढ़ी नहीं जा सकी।'));
    img.src = src;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('फ़ाइल डेटा पढ़ा नहीं जा सका।'));
    };
    reader.onerror = () => reject(new Error('फ़ाइल अपलोड करने में त्रुटि आई।'));
    reader.readAsDataURL(file);
  });
}

function renderCroppedVariant(
  img: HTMLImageElement,
  options: {
    targetRatio: number;
    zoom: number;
    focalX: number;
    focalY: number;
    attempts: Array<{ maxW: number; quality: number }>;
    targetBytes: number;
    maxBytes: number;
    preferJpeg?: boolean;
    originalSizeBytes: number;
  }
): CompressedImageResult {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ब्राउज़र कैनवास इमेज कंप्रेशन समर्थित नहीं है।');
  }

  const srcW = Math.max(1, img.naturalWidth || img.width);
  const srcH = Math.max(1, img.naturalHeight || img.height);
  const srcRatio = srcW / srcH;

  let cropW = srcW;
  let cropH = srcH;
  if (srcRatio > options.targetRatio) {
    cropW = srcH * options.targetRatio;
  } else if (srcRatio < options.targetRatio) {
    cropH = srcW / options.targetRatio;
  }

  cropW = cropW / options.zoom;
  cropH = cropH / options.zoom;

  const maxOffsetX = Math.max(0, srcW - cropW);
  const maxOffsetY = Math.max(0, srcH - cropH);
  const sx = Math.min(maxOffsetX, Math.max(0, maxOffsetX * options.focalX));
  const sy = Math.min(maxOffsetY, Math.max(0, maxOffsetY * options.focalY));

  let bestUrl = '';
  let bestFormat: 'webp' | 'jpeg' = 'jpeg';
  let bestW = 0;
  let bestH = 0;

  for (const step of options.attempts) {
    const width = Math.max(1, Math.min(Math.round(cropW), step.maxW));
    const height = Math.max(1, Math.round(width / options.targetRatio));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, width, height);

    if (options.preferJpeg) {
      const jpeg = canvas.toDataURL('image/jpeg', step.quality);
      bestUrl = jpeg;
      bestFormat = 'jpeg';
      bestW = width;
      bestH = height;
      if (jpeg.length <= options.targetBytes) break;
    } else {
      const webp = canvas.toDataURL('image/webp', step.quality);
      const jpeg = canvas.toDataURL('image/jpeg', step.quality);
      const useWebp =
        webp.startsWith('data:image/webp') && webp.length < jpeg.length;
      const candidate = useWebp ? webp : jpeg;
      bestUrl = candidate;
      bestFormat = useWebp ? 'webp' : 'jpeg';
      bestW = width;
      bestH = height;
      if (candidate.length <= options.targetBytes) break;
    }
  }

  if (bestUrl.length > options.maxBytes) {
    throw new Error(
      `कंप्रेशन के बाद भी इमेज सुरक्षित Firestore सीमा (${Math.round(
        options.maxBytes / 1024
      )} KB) से बड़ी है। कृपया कम रिज़ॉल्यूशन की छवि चुनें या बाहरी HTTPS इमेज URL का उपयोग करें।`
    );
  }

  const binaryBytes = estimateDataUrlBinaryBytes(bestUrl);
  const compressionPercent =
    options.originalSizeBytes > 0
      ? Math.max(
          0,
          Math.min(
            99,
            Math.round(
              ((options.originalSizeBytes - binaryBytes) /
                options.originalSizeBytes) *
                100
            )
          )
        )
      : 0;

  return {
    dataUrl: bestUrl,
    sizeBytes: bestUrl.length,
    originalSizeBytes: options.originalSizeBytes,
    compressionPercent,
    width: bestW,
    height: bestH,
    format: bestFormat,
  };
}

/**
 * Generates all optimized variants for MediaMintNews:
 * - Featured image: up to 1200x675 WebP (80–180 KB target, <= 220 KB Firestore cap)
 * - Homepage thumbnail: 640x360 WebP (30–60 KB target, <= 95 KB cap)
 * - Social sharing preview: 1200x630 JPEG (100–200 KB target for WhatsApp/Facebook OG compatibility)
 */
export async function generateOptimizedImageVariants(
  file: File,
  cropOptions?: ImageCropOptions,
  onProgress?: (percent: number) => void
): Promise<MultiVariantImageResult> {
  validateImageFile(file);
  onProgress?.(12);

  const rawDataUrl = await readFileAsDataUrl(file);
  onProgress?.(30);

  const img = await loadImageElement(rawDataUrl);
  onProgress?.(45);

  const aspectRatio = cropOptions?.aspectRatio ?? '16:9';
  const zoom = Math.min(2.5, Math.max(1, cropOptions?.zoom ?? 1));
  const focalX = Math.min(100, Math.max(0, cropOptions?.focalX ?? 50)) / 100;
  const focalY = Math.min(100, Math.max(0, cropOptions?.focalY ?? 50)) / 100;

  const srcRatio = Math.max(1, img.naturalWidth || img.width) / Math.max(1, img.naturalHeight || img.height);
  const featuredRatio =
    aspectRatio === '16:9'
      ? 16 / 9
      : aspectRatio === '4:3'
      ? 4 / 3
      : srcRatio;

  const featured = renderCroppedVariant(img, {
    targetRatio: featuredRatio,
    zoom,
    focalX,
    focalY,
    attempts: [
      { maxW: 1200, quality: 0.78 },
      { maxW: 1080, quality: 0.70 },
      { maxW: 960, quality: 0.62 },
      { maxW: 820, quality: 0.54 },
      { maxW: 680, quality: 0.46 },
    ],
    targetBytes: TARGET_FEATURED_BYTES,
    maxBytes: MAX_INLINE_IMAGE_BYTES,
    preferJpeg: true,
    originalSizeBytes: file.size,
  });
  onProgress?.(70);

  const thumbnail = renderCroppedVariant(img, {
    targetRatio: 16 / 9,
    zoom,
    focalX,
    focalY,
    attempts: [
      { maxW: 640, quality: 0.70 },
      { maxW: 560, quality: 0.58 },
      { maxW: 480, quality: 0.48 },
    ],
    targetBytes: TARGET_THUMBNAIL_BYTES,
    maxBytes: MAX_THUMBNAIL_INLINE_BYTES,
    originalSizeBytes: file.size,
  });
  onProgress?.(88);

  const socialJpeg = renderCroppedVariant(img, {
    targetRatio: 1200 / 630,
    zoom,
    focalX,
    focalY,
    attempts: [
      { maxW: 1200, quality: 0.78 },
      { maxW: 1200, quality: 0.68 },
      { maxW: 1080, quality: 0.62 },
      { maxW: 900, quality: 0.54 },
    ],
    targetBytes: 165_000,
    maxBytes: MAX_INLINE_IMAGE_BYTES,
    preferJpeg: true,
    originalSizeBytes: file.size,
  });
  onProgress?.(100);

  return {
    featured,
    thumbnail,
    socialJpeg,
    originalSizeBytes: file.size,
    compressionPercent: featured.compressionPercent,
  };
}

/**
 * Single-variant convenience wrapper for Media Library uploads.
 */
export async function compressImageForFirestore(
  file: File,
  cropOptions?: ImageCropOptions,
  onProgress?: (percent: number) => void
): Promise<CompressedImageResult> {
  const variants = await generateOptimizedImageVariants(file, cropOptions, onProgress);
  return variants.featured;
}
