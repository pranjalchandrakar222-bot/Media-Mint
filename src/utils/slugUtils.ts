/**
 * SEO-friendly URL slug utilities for MediaMintNews.
 * Converts Hindi (Devanagari) and English headlines into clean, lowercase,
 * hyphenated ASCII English slugs with automatic uniqueness and validation helpers.
 */

const HINDI_SEO_DICTIONARY: Record<string, string> = {
  // Regional & Chhattisgarh geography
  'छत्तीसगढ़': 'chhattisgarh',
  'छत्तीसगढ़': 'chhattisgarh',
  'रायपुर': 'raipur',
  'महासमुंद': 'mahasamund',
  'सारंगढ़': 'sarangarh',
  'सारंगढ़': 'sarangarh',
  'बिलासपुर': 'bilaspur',
  'दुर्ग': 'durg',
  'भिलाई': 'bhilai',
  'बस्तर': 'bastar',
  'जगदलपुर': 'jagdalpur',
  'कोरबा': 'korba',
  'रायगढ़': 'raigarh',
  'रायगढ़': 'raigarh',
  'राजनांदगांव': 'rajnandgaon',
  'अंबिकापुर': 'ambikapur',
  'सरगुजा': 'surguja',
  'धमतरी': 'dhamtari',
  'जांजगीर': 'janjgir',
  'कांकेर': 'kanker',
  'सुकमा': 'sukma',
  'दंतेवाड़ा': 'dantewada',
  'बीजापुर': 'bijapur',
  'कवर्धा': 'kawardha',
  'बलौदाबाजार': 'balodabazar',
  'गरियाबंद': 'gariaband',
  'जशपुर': 'jashpur',
  'सरायपाली': 'saraipali',
  'बसना': 'basna',
  'पिथौरा': 'pithora',
  'बागबाहरा': 'bagbahara',
  // Leaders & Governance
  'मुख्यमंत्री': 'cm',
  'सीएम': 'cm',
  'प्रधानमंत्री': 'pm',
  'पीएम': 'pm',
  'विष्णु': 'vishnu',
  'देव': 'deo',
  'साय': 'sai',
  'नरेंद्र': 'narendra',
  'मोदी': 'modi',
  'राज्यपाल': 'governor',
  'उपमुख्यमंत्री': 'deputy-cm',
  'मंत्री': 'minister',
  'सरकार': 'government',
  'कैबिनेट': 'cabinet',
  'विधानसभा': 'vidhan-sabha',
  'संसद': 'parliament',
  'चुनाव': 'election',
  'भाजपा': 'bjp',
  'कांग्रेस': 'congress',
  'राजनीति': 'politics',
  // Common News Terms
  'विकास': 'development',
  'कार्यों': 'works',
  'कार्य': 'work',
  'परियोजना': 'project',
  'परियोजनाओं': 'projects',
  'करोड़': 'crore',
  'लाख': 'lakh',
  'हजार': 'thousand',
  'रुपये': 'rupees',
  'लोकार्पण': 'inauguration',
  'भूमिपूजन': 'foundation',
  'शुभारंभ': 'launch',
  'योजना': 'yojana',
  'बजट': 'budget',
  'घोषणा': 'announcement',
  'फैसला': 'decision',
  'बैठक': 'meeting',
  'समीक्षा': 'review',
  'निर्देश': 'directives',
  'किसान': 'farmers',
  'किसानों': 'farmers',
  'धान': 'paddy',
  'खरीदी': 'procurement',
  'महिला': 'women',
  'महिलाओं': 'women',
  'महतारी': 'mahtari',
  'वंदन': 'vandan',
  'शिक्षा': 'education',
  'स्कूल': 'school',
  'कॉलेज': 'college',
  'विश्वविद्यालय': 'university',
  'परीक्षा': 'exam',
  'परिणाम': 'result',
  'भर्ती': 'recruitment',
  'नौकरी': 'jobs',
  'सरकारी': 'government',
  'स्वास्थ्य': 'health',
  'अस्पताल': 'hospital',
  'सड़क': 'road',
  'रेलवे': 'railway',
  'बिजली': 'electricity',
  'पानी': 'water',
  'पुलिस': 'police',
  'सुरक्षा': 'security',
  'अदालत': 'court',
  'सुप्रीम': 'supreme',
  'हाईकोर्ट': 'high-court',
  'भारत': 'india',
  'देश': 'india',
  'दुनिया': 'world',
  'अंतरराष्ट्रीय': 'international',
  'दिल्ली': 'delhi',
  'मुंबई': 'mumbai',
  'बाजार': 'market',
  'व्यापार': 'business',
  'अर्थव्यवस्था': 'economy',
  'बैंक': 'bank',
  'क्रिकेट': 'cricket',
  'खेल': 'sports',
  'मनोरंजन': 'entertainment',
  'फिल्म': 'film',
  'तकनीक': 'technology',
  'टेक्नोलॉजी': 'technology',
  'मौसम': 'weather',
  'रिपोर्ट': 'report',
  'अपडेट': 'update',
  'ताजा': 'latest',
  'खबर': 'news',
  'समाचार': 'news',
  'जिला': 'district',
  'जिलों': 'districts',
  'प्रदेश': 'state',
  'राष्ट्रीय': 'national',
  'विशेष': 'special',
  'अभियान': 'campaign',
  'कार्यक्रम': 'program',
  'सम्मान': 'award',
  'उद्योग': 'industry',
  'निवेश': 'investment',
  'रोजगार': 'employment',
  'युवा': 'youth',
  'युवाओं': 'youth',
  'जनजातीय': 'tribal',
  'आदिवासी': 'tribal',
  'पर्यटन': 'tourism',
  'संस्कृति': 'culture',
  'धार्मिक': 'religious',
  'त्योहार': 'festival',
};

const STOP_WORDS = new Set([
  'के',
  'की',
  'का',
  'को',
  'में',
  'से',
  'पर',
  'ने',
  'है',
  'हैं',
  'था',
  'थी',
  'थे',
  'होगा',
  'होगी',
  'हुआ',
  'हुई',
  'हुए',
  'और',
  'या',
  'एवं',
  'तथा',
  'लिए',
  'साथ',
  'द्वारा',
  'किया',
  'किए',
  'करने',
  'दी',
  'दिया',
  'दिए',
  'गया',
  'गई',
  'गए',
  'रहा',
  'रही',
  'रहे',
  'एक',
  'यह',
  'इस',
  'इन',
  'अब',
  'तक',
  'भी',
  'ही',
  'तो',
  'जो',
]);

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const DEVANAGARI_VOWELS: Record<string, string> = {
  'अ': 'a',
  'आ': 'aa',
  'इ': 'i',
  'ई': 'ee',
  'उ': 'u',
  'ऊ': 'oo',
  'ऋ': 'ri',
  'ए': 'e',
  'ऐ': 'ai',
  'ओ': 'o',
  'औ': 'au',
  'ऑ': 'o',
  'ॲ': 'a',
};

const DEVANAGARI_MATRAS: Record<string, string> = {
  'ा': 'a',
  'ि': 'i',
  'ी': 'i',
  'ु': 'u',
  'ू': 'u',
  'ृ': 'ri',
  'े': 'e',
  'ै': 'ai',
  'ो': 'o',
  'ौ': 'au',
  'ॉ': 'o',
  'ॅ': 'e',
};

const DEVANAGARI_CONSONANTS: Record<string, string> = {
  'क': 'k',
  'ख': 'kh',
  'ग': 'g',
  'घ': 'gh',
  'ङ': 'ng',
  'च': 'ch',
  'छ': 'chh',
  'ज': 'j',
  'झ': 'jh',
  'ञ': 'ny',
  'ट': 't',
  'ठ': 'th',
  'ड': 'd',
  'ढ': 'dh',
  'ण': 'n',
  'त': 't',
  'थ': 'th',
  'द': 'd',
  'ध': 'dh',
  'न': 'n',
  'प': 'p',
  'फ': 'ph',
  'ब': 'b',
  'भ': 'bh',
  'म': 'm',
  'य': 'y',
  'र': 'r',
  'ल': 'l',
  'ळ': 'l',
  'व': 'v',
  'श': 'sh',
  'ष': 'sh',
  'स': 's',
  'ह': 'h',
  'क़': 'q',
  'ख़': 'kh',
  'ग़': 'g',
  'ज़': 'z',
  'ड़': 'r',
  'ढ़': 'rh',
  'फ़': 'f',
};

const HALANT = '्';
const NUKTA = '़';
const ANUSVARA = 'ं';
const CHANDRABINDU = 'ँ';
const VISARGA = 'ः';

const NUKTA_MAP: Record<string, string> = {
  'क': 'q',
  'ख': 'kh',
  'ग': 'g',
  'ज': 'z',
  'ड': 'r',
  'ढ': 'rh',
  'फ': 'f',
};

function transliterateDevanagariWord(word: string): string {
  const chars = Array.from(word);
  let out = '';

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
      continue;
    }
    if (DEVANAGARI_VOWELS[ch]) {
      out += DEVANAGARI_VOWELS[ch];
      continue;
    }
    if (DEVANAGARI_CONSONANTS[ch]) {
      let base = DEVANAGARI_CONSONANTS[ch];
      let nextIdx = i + 1;

      // Handle nukta
      if (chars[nextIdx] === NUKTA) {
        if (NUKTA_MAP[ch]) base = NUKTA_MAP[ch];
        i = nextIdx;
        nextIdx = i + 1;
      }

      const next = chars[nextIdx];
      if (next === HALANT) {
        out += base;
        i = nextIdx;
      } else if (next && DEVANAGARI_MATRAS[next]) {
        out += base + DEVANAGARI_MATRAS[next];
        i = nextIdx;
      } else {
        // Inherent 'a' except at the end of multi-character Hindi words
        const isLastChar = nextIdx >= chars.length;
        out += isLastChar && out.length > 0 ? base : `${base}a`;
      }
      continue;
    }
    if (ch === ANUSVARA || ch === CHANDRABINDU) {
      const next = chars[i + 1];
      out += next && 'पफबभम'.includes(next) ? 'm' : 'n';
      continue;
    }
    if (ch === VISARGA) {
      out += 'h';
      continue;
    }
    if (/[a-zA-Z0-9]/.test(ch)) {
      out += ch.toLowerCase();
    }
  }

  return out;
}

/**
 * Normalizes any manual or generated slug into strict SEO-safe URL format:
 * lowercase ASCII letters, digits, and single hyphens only.
 */
export function normalizeSlug(raw: string, maxLength = 110): string {
  if (!raw) return '';
  const digitsNormalized = raw.replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] || d);
  // If user pasted Hindi words into the slug field, transliterate them automatically
  const hasDevanagari = /[\u0900-\u097F]/.test(digitsNormalized);
  const prepared = hasDevanagari
    ? hindiHeadlineToEnglishSlug(digitsNormalized, maxLength)
    : digitsNormalized;

  return prepared
    .toLowerCase()
    .normalize('NFKD')
    .replace(/['’"`]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/**
 * Converts a Hindi or Hinglish/English headline into an SEO-friendly English URL slug.
 */
export function hindiHeadlineToEnglishSlug(
  headline: string,
  maxLength = 100
): string {
  const cleaned = String(headline || '')
    .replace(/[०-९]/g, (d) => DEVANAGARI_DIGITS[d] || d)
    .replace(/[|।,.;:!?'"“”‘’()[\]{}/\\–—₹%@#&*+=~^<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const rawTokens = cleaned.split(' ').filter(Boolean);
  const slugParts: string[] = [];

  for (const token of rawTokens) {
    if (STOP_WORDS.has(token)) continue;
    const dictHit = HINDI_SEO_DICTIONARY[token];
    if (dictHit) {
      slugParts.push(dictHit);
      continue;
    }
    if (/^[a-zA-Z0-9-]+$/.test(token)) {
      slugParts.push(token.toLowerCase());
      continue;
    }
    const transliterated = transliterateDevanagariWord(token)
      .replace(/[^a-z0-9-]/g, '')
      .replace(/-+/g, '-');
    if (transliterated) {
      slugParts.push(transliterated);
    }
  }

  const joined = slugParts
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (joined.length <= maxLength) return joined;

  // Trim cleanly on hyphen boundary so words are never cut mid-word
  const clipped = joined.slice(0, maxLength);
  const lastHyphen = clipped.lastIndexOf('-');
  return (lastHyphen > 35 ? clipped.slice(0, lastHyphen) : clipped).replace(
    /-+$/g,
    ''
  );
}

/**
 * Detects legacy auto-generated ID-like slugs (e.g. `news-mx3imoa3-...`, `chhattisgarh-mx3imoa3-...`)
 * or empty slugs that should be upgraded to clean SEO slugs.
 */
export function isIdLikeSlug(slug: string | undefined, articleId?: string): boolean {
  const s = (slug || '').trim().toLowerCase();
  if (!s || s.length < 4) return true;
  if (articleId && s === articleId.trim().toLowerCase() && /^news-[a-z0-9-]+$/i.test(s)) {
    return true;
  }
  if (/^news-[a-z0-9]{5,}(-[a-z0-9]+)?$/i.test(s)) return true;
  if (/^[a-z-]+-news-[a-z0-9]{5,}(-[a-z0-9]+)?$/i.test(s)) return true;
  if (/^[a-z-]+-[a-z0-9]{6,10}-[a-z0-9]{4,10}$/i.test(s) && !s.includes('202')) {
    return true;
  }
  return false;
}

/**
 * Generates an SEO-friendly English slug from a Hindi/English headline.
 * Only falls back to category + short suffix when the title yields no transliterable text.
 */
export function generateSeoSlug(
  title: string,
  category?: string,
  fallbackId?: string
): string {
  const fromHeadline = hindiHeadlineToEnglishSlug(title, 96);
  if (fromHeadline.length >= 4) {
    return fromHeadline;
  }
  const safeCat = normalizeSlug(category || 'news', 32) || 'news';
  const safeFallback = normalizeSlug(fallbackId || Date.now().toString(36), 24);
  return normalizeSlug(`${safeCat}-${safeFallback}`, 96) || 'news-article';
}

/**
 * Checks if a slug conflicts with another existing article (ignoring `excludeArticleId`).
 */
export function findSlugConflict<T extends { id: string; slug?: string }>(
  candidateSlug: string,
  existingArticles: T[],
  excludeArticleId?: string
): T | null {
  const normalized = normalizeSlug(candidateSlug);
  if (!normalized) return null;
  return (
    existingArticles.find(
      (a) =>
        a.id !== excludeArticleId &&
        normalizeSlug(a.slug || '') === normalized
    ) || null
  );
}

/**
 * Produces a guaranteed-unique SEO slug against an array of existing articles.
 */
export function ensureUniqueSlug(
  candidateSlug: string,
  existingArticles: Array<{ id: string; slug?: string }>,
  excludeArticleId?: string
): string {
  const base = normalizeSlug(candidateSlug) || 'news-article';
  if (!findSlugConflict(base, existingArticles, excludeArticleId)) {
    return base;
  }
  let counter = 2;
  while (counter < 200) {
    const attempt = `${base.slice(0, 102)}-${counter}`;
    if (!findSlugConflict(attempt, existingArticles, excludeArticleId)) {
      return attempt;
    }
    counter += 1;
  }
  return `${base.slice(0, 92)}-${Date.now().toString(36).slice(-6)}`;
}

/**
 * Resolves the canonical public slug for an article, preferring its valid `slug` field
 * and falling back safely to `id` only if `slug` is missing.
 */
export function getCanonicalArticleSlug(article: {
  id: string;
  slug?: string;
}): string {
  const cleanedSlug = (article.slug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleanedSlug && cleanedSlug.length >= 2) {
    return cleanedSlug;
  }
  return (article.id || '').trim();
}

/**
 * Builds the public article route path `/news/{slug}`.
 */
export function getArticlePath(article: { id: string; slug?: string }): string {
  return `/news/${encodeURIComponent(getCanonicalArticleSlug(article))}`;
}

/**
 * Finds an article by slug first, then falls back to Firestore document ID for backward compatibility.
 */
export function findArticleBySlugOrId<T extends { id: string; slug?: string }>(
  articles: T[],
  slugOrId: string
): T | null {
  const target = decodeURIComponent(String(slugOrId || '')).trim();
  if (!target) return null;
  const targetLower = target.toLowerCase();

  // 1. Primary lookup: match by `slug` field
  const bySlug = articles.find(
    (a) => (a.slug || '').trim().toLowerCase() === targetLower
  );
  if (bySlug) return bySlug;

  // 2. Backward-compatible fallback: match by existing Firestore document ID
  const byId = articles.find((a) => a.id === target || a.id.toLowerCase() === targetLower);
  return byId || null;
}
