export const MAX_INLINE_IMAGE_BYTES = 220_000;
const TARGET_INLINE_IMAGE_BYTES = 165_000;
const MAX_UPLOAD_SOURCE_BYTES = 8 * 1024 * 1024; // 8 MB raw file guard

export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
  width: number;
  height: number;
  format: 'webp' | 'jpeg';
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('इमेज फ़ाइल पढ़ी नहीं जा सकी।'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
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

/**
 * Compresses an uploaded image using WebP (or JPEG fallback) with adaptive dimension & quality
 * stepping so inline images stay well below Firestore's 1 MiB document limit and Spark storage quotas.
 */
export async function compressImageForFirestore(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('कृपया केवल मान्य इमेज फ़ाइल (JPG, PNG, WebP) चुनें।');
  }
  if (file.size > MAX_UPLOAD_SOURCE_BYTES) {
    throw new Error(
      'इमेज फ़ाइल 8 MB से बड़ी है। कृपया छोटी फ़ाइल चुनें या सीधे HTTPS इमेज URL पेस्ट करें।'
    );
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ब्राउज़र कैनवास इमेज कंप्रेशन समर्थित नहीं है।');
  }

  const attempts: Array<{ maxW: number; quality: number }> = [
    { maxW: 800, quality: 0.72 },
    { maxW: 720, quality: 0.6 },
    { maxW: 640, quality: 0.5 },
    { maxW: 520, quality: 0.42 },
  ];

  let bestUrl = '';
  let bestFormat: 'webp' | 'jpeg' = 'jpeg';
  let bestW = 0;
  let bestH = 0;

  for (const step of attempts) {
    const scale = Math.min(1, step.maxW / Math.max(1, img.width));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL('image/webp', step.quality);
    const jpeg = canvas.toDataURL('image/jpeg', step.quality);
    const useWebp = webp.startsWith('data:image/webp') && webp.length < jpeg.length;
    const candidate = useWebp ? webp : jpeg;

    bestUrl = candidate;
    bestFormat = useWebp ? 'webp' : 'jpeg';
    bestW = width;
    bestH = height;

    if (candidate.length <= TARGET_INLINE_IMAGE_BYTES) {
      break;
    }
  }

  if (bestUrl.length > MAX_INLINE_IMAGE_BYTES) {
    throw new Error(
      'कंप्रेशन के बाद भी यह इमेज Firestore दस्तावेज़ सीमा (220 KB) से बड़ी है। कृपया कम रिज़ॉल्यूशन की छवि चुनें या बाहरी HTTPS इमेज URL का उपयोग करें।'
    );
  }

  return {
    dataUrl: bestUrl,
    sizeBytes: bestUrl.length,
    width: bestW,
    height: bestH,
    format: bestFormat,
  };
}
