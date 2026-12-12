import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isAuthorizedAdmin,
  OperationType,
} from '../firebase';
import {
  estimateFirestoreDocBytes,
  MAX_FIRESTORE_DOC_BYTES,
  MAX_INLINE_IMAGE_BYTES,
  MAX_THUMBNAIL_INLINE_BYTES,
  resolveArticleImage,
} from '../utils/imageCompression';
import {
  ensureUniqueSlug,
  generateSeoSlug,
  isIdLikeSlug,
  normalizeSlug,
} from '../utils/slugUtils';
import {
  DEFAULT_ADS,
  DEFAULT_ARTICLES,
  DEFAULT_BREAKING_ALERTS,
  DEFAULT_CATEGORIES,
  DEFAULT_MEDIA,
  DEFAULT_REPORTERS,
  DEFAULT_SETTINGS,
} from '../data/seedCatalog';
import type {
  ActivityLog,
  AdminRoleRecord,
  Advertisement,
  Article,
  ArticleComment,
  ArticleStatus,
  BreakingAlert,
  BullionRates,
  Category,
  CitizenSubmission,
  ContactSubmission,
  FirestoreStorageEstimate,
  LiveCricketCard,
  MediaItem,
  NewsletterSubscriber,
  Reporter,
  SiteSettings,
  UserProfile,
} from '../types/cms';

// Public localStorage TTL cache (cuts repeat visitor Firestore reads by ~90%+ on Spark Free Tier)
const CACHE_PREFIX = 'mmn_pub_cache_v1_';
const CACHE_TTL = {
  articles: 15 * 60 * 1000, // 15 min
  alerts: 5 * 60 * 1000, // 5 min
  categories: 30 * 60 * 1000, // 30 min
  reporters: 30 * 60 * 1000, // 30 min
  ads: 30 * 60 * 1000, // 30 min
  settings: 10 * 60 * 1000, // 10 min
  comments: 10 * 60 * 1000, // 10 min
} as const;

function readPublicCache<T>(
  key: keyof typeof CACHE_TTL,
  allowStale = false
): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; data?: T };
    if (!parsed || typeof parsed.savedAt !== 'number' || parsed.data === undefined) {
      return null;
    }
    if (!allowStale && Date.now() - parsed.savedAt > CACHE_TTL[key]) {
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writePublicCache<T>(key: keyof typeof CACHE_TTL, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${CACHE_PREFIX}${key}`,
      JSON.stringify({ savedAt: Date.now(), data })
    );
  } catch {
    // Ignore localStorage quota restrictions (e.g. large payloads or private mode)
  }
}

export function invalidatePublicCache(key?: keyof typeof CACHE_TTL): void {
  if (typeof window === 'undefined') return;
  try {
    if (key) {
      window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return;
    }
    (Object.keys(CACHE_TTL) as Array<keyof typeof CACHE_TTL>).forEach((k) => {
      window.localStorage.removeItem(`${CACHE_PREFIX}${k}`);
    });
  } catch {
    // Ignore storage errors
  }
}

/**
 * Estimates Firestore document storage usage (MB) against the Spark Free Tier 1 GiB (1,024 MiB) limit.
 */
export function estimatePortalFirestoreStorage(params: {
  articles: Article[];
  media: MediaItem[];
  categories: Category[];
  reporters: Reporter[];
  comments: ArticleComment[];
  ads: Advertisement[];
}): FirestoreStorageEstimate {
  const sumBytes = (items: unknown[]) =>
    items.reduce<number>(
      (acc, item) =>
        acc +
        estimateFirestoreDocBytes((item || {}) as Record<string, unknown>) +
        256, // Firestore document metadata/index overhead
      0
    );

  const articlesBytes = sumBytes(params.articles);
  const mediaBytes = sumBytes(params.media);
  const otherBytes =
    sumBytes(params.categories) +
    sumBytes(params.reporters) +
    sumBytes(params.comments) +
    sumBytes(params.ads) +
    16_384; // settings, breakingAlerts, users & overhead buffer

  const totalBytes = articlesBytes + mediaBytes + otherBytes;
  const toMB = (b: number) => Math.round((b / (1024 * 1024)) * 100) / 100;
  const totalMB = toMB(totalBytes);
  const freeTierLimitMB = 1024;
  const remainingMB = Math.max(0, Math.round((freeTierLimitMB - totalMB) * 100) / 100);
  const percentUsed = Math.min(100, Math.round((totalMB / freeTierLimitMB) * 1000) / 10);
  const inlineImageArticles = params.articles.filter(
    (a) => typeof a.imageUrl === 'string' && a.imageUrl.startsWith('data:image/')
  ).length;

  return {
    totalBytes,
    totalMB,
    freeTierLimitMB,
    remainingMB,
    percentUsed,
    breakdown: {
      articlesMB: toMB(articlesBytes),
      mediaMB: toMB(mediaBytes),
      otherMB: toMB(otherBytes),
    },
    articleCount: params.articles.length,
    mediaCount: params.media.length,
    inlineImageArticles,
  };
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.slice(0, 64);
}

export function generateArticleSlug(
  title: string,
  category: string,
  id: string
): string {
  return generateSeoSlug(title, category, id);
}

/**
 * Checks Firestore directly to verify whether a normalized slug is available
 * for a given article ID (prevents duplicate slugs across concurrent edits).
 */
export async function isSlugAvailableInFirestore(
  slug: string,
  excludeArticleId?: string
): Promise<{ available: boolean; conflictingId?: string }> {
  const normalized = normalizeSlug(slug);
  if (!normalized) return { available: false };
  try {
    const q = query(
      collection(db, 'articles'),
      where('slug', '==', normalized)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      if (d.id !== excludeArticleId) {
        return { available: false, conflictingId: d.id };
      }
    }
    return { available: true };
  } catch {
    // Allow local validation fallback if offline/quota-limited
    return { available: true };
  }
}

/**
 * Non-destructive admin migration utility: scans existing Firestore articles
 * for missing or ID-like slugs (e.g. `news-mx3imoa3-...`) and updates ONLY
 * `slug` and `updatedAt` without changing document IDs or deleting any data.
 */
export async function migrateMissingArticleSlugs(
  allArticles: Article[]
): Promise<{ scanned: number; updated: number; skipped: number; migratedIds: string[] }> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdmin(user)) {
    throw new Error('स्लग माइग्रेशन केवल सत्यापित सुपर एडमिन द्वारा चलाया जा सकता है।');
  }

  const workingList = allArticles.map((a) => ({ id: a.id, slug: a.slug }));
  const migratedIds: string[] = [];
  let updated = 0;
  let skipped = 0;
  const nowIso = new Date().toISOString();

  for (const article of allArticles) {
    const currentSlug = (article.slug || '').trim();
    const needsUpgrade =
      !currentSlug ||
      isIdLikeSlug(currentSlug, article.id) ||
      currentSlug !== normalizeSlug(currentSlug);

    if (!needsUpgrade) {
      skipped += 1;
      continue;
    }

    const baseCandidate = generateSeoSlug(article.title, article.category, article.id);
    const uniqueSlug = ensureUniqueSlug(baseCandidate, workingList, article.id);

    if (uniqueSlug === currentSlug) {
      skipped += 1;
      continue;
    }

    // Update local collision map immediately so subsequent docs stay unique
    const entry = workingList.find((w) => w.id === article.id);
    if (entry) entry.slug = uniqueSlug;

    await setDoc(
      doc(db, 'articles', article.id),
      { slug: uniqueSlug, updatedAt: nowIso },
      { merge: true }
    );
    updated += 1;
    migratedIds.push(article.id);
  }

  return {
    scanned: allArticles.length,
    updated,
    skipped,
    migratedIds,
  };
}

function toSafeIsoString(value: string | undefined, fallbackIso: string): string {
  if (!value || !value.trim()) return fallbackIso;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallbackIso;
  return parsed.toISOString().slice(0, 40);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null) out[k] = v;
  }
  return out as Partial<T>;
}

function mapAndSortArticles(
  docs: Array<{ data: () => unknown }>
): Article[] {
  const list = docs.map((d) => {
    const raw = d.data() as Article & Record<string, unknown>;
    const canonicalImage = resolveArticleImage(raw);
    return canonicalImage && canonicalImage !== raw.imageUrl
      ? ({ ...raw, imageUrl: canonicalImage } as Article)
      : (raw as Article);
  });
  const getRecencyMs = (article: Article): number => {
    const pubMs = Date.parse(article.publishedAt) || 0;
    const createdMs = Date.parse(article.createdAt || '') || 0;
    if (
      article.id.startsWith('news-') &&
      createdMs > pubMs &&
      createdMs - pubMs <= 14 * 3_600_000
    ) {
      return createdMs;
    }
    return pubMs || createdMs;
  };
  list.sort((a, b) => getRecencyMs(b) - getRecencyMs(a));
  return list;
}

/**
 * Subscribe to published articles (public: TTL-cached one-shot fetch to save 90%+ reads)
 * or all articles (admin: live onSnapshot backed by IndexedDB local cache).
 */
export function subscribeArticles(
  isAdmin: boolean,
  onData: (items: Article[]) => void,
  onError?: (err: Error) => void
) {
  const colRef = collection(db, 'articles');

  if (!isAdmin) {
    let cancelled = false;
    const fresh = readPublicCache<Article[]>('articles', false);
    if (fresh && fresh.length > 0) {
      onData(fresh);
      return () => {
        cancelled = true;
      };
    }

    const q = query(colRef, where('status', '==', 'published'));
    void getDocs(q)
      .then((snap) => {
        if (cancelled) return;
        const list = mapAndSortArticles(snap.docs);
        if (list.length > 0) {
          // Strip heavy inline base64 from localStorage copy only if oversized, otherwise keep intact
          const cacheable = list.map((a) =>
            a.imageUrl && a.imageUrl.startsWith('data:image/') && a.imageUrl.length > 35_000
              ? { ...a, thumbnailUrl: undefined }
              : a
          );
          writePublicCache('articles', cacheable);
        }
        onData(list);
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readPublicCache<Article[]>('articles', true);
        if (stale && stale.length > 0) {
          onData(stale);
          return;
        }
        if (onError) onError(err as Error);
        else console.warn('articles fetch:', (err as Error)?.message);
      });

    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(colRef),
    (snap) => {
      const list = mapAndSortArticles(snap.docs);
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, 'articles');
    }
  );
}

export function subscribeBreakingAlerts(
  isAdmin: boolean,
  onData: (items: BreakingAlert[]) => void
) {
  const colRef = collection(db, 'breakingAlerts');
  if (!isAdmin) {
    let cancelled = false;
    const fresh = readPublicCache<BreakingAlert[]>('alerts', false);
    if (fresh) {
      onData(fresh);
      return () => {
        cancelled = true;
      };
    }
    void getDocs(query(colRef, where('active', '==', true)))
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs
          .map((d) => d.data() as BreakingAlert)
          .sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
        writePublicCache('alerts', list);
        onData(list);
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readPublicCache<BreakingAlert[]>('alerts', true);
        if (stale) onData(stale);
        else console.warn('breakingAlerts fetch:', (err as Error)?.message);
      });
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(colRef),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as BreakingAlert);
      list.sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99));
      onData(list);
    },
    (err) => console.warn('breakingAlerts listener:', err.message)
  );
}

export function subscribeCategories(
  isAdmin: boolean,
  onData: (items: Category[]) => void
) {
  const colRef = collection(db, 'categories');
  if (!isAdmin) {
    let cancelled = false;
    const fresh = readPublicCache<Category[]>('categories', false);
    if (fresh && fresh.length > 0) {
      onData(fresh);
      return () => {
        cancelled = true;
      };
    }
    void getDocs(query(colRef, where('enabled', '==', true)))
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs
          .map((d) => d.data() as Category)
          .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        if (list.length > 0) writePublicCache('categories', list);
        onData(list);
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readPublicCache<Category[]>('categories', true);
        if (stale && stale.length > 0) onData(stale);
        else console.warn('categories fetch:', (err as Error)?.message);
      });
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(colRef),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as Category);
      list.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
      onData(list);
    },
    (err) => console.warn('categories listener:', err.message)
  );
}

export function subscribeReporters(
  isAdmin: boolean,
  onData: (items: Reporter[]) => void
) {
  const colRef = collection(db, 'reporters');
  if (!isAdmin) {
    let cancelled = false;
    const fresh = readPublicCache<Reporter[]>('reporters', false);
    if (fresh && fresh.length > 0) {
      onData(fresh);
      return () => {
        cancelled = true;
      };
    }
    void getDocs(query(colRef, where('active', '==', true)))
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs.map((d) => d.data() as Reporter);
        if (list.length > 0) writePublicCache('reporters', list);
        onData(list);
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readPublicCache<Reporter[]>('reporters', true);
        if (stale && stale.length > 0) onData(stale);
        else console.warn('reporters fetch:', (err as Error)?.message);
      });
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(colRef),
    (snap) => onData(snap.docs.map((d) => d.data() as Reporter)),
    (err) => console.warn('reporters listener:', err.message)
  );
}

export function subscribeAdvertisements(
  isAdmin: boolean,
  onData: (items: Advertisement[]) => void
) {
  const colRef = collection(db, 'advertisements');
  if (!isAdmin) {
    let cancelled = false;
    const fresh = readPublicCache<Advertisement[]>('ads', false);
    if (fresh) {
      onData(fresh);
      return () => {
        cancelled = true;
      };
    }
    void getDocs(query(colRef, where('active', '==', true)))
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs.map((d) => d.data() as Advertisement);
        writePublicCache('ads', list);
        onData(list);
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readPublicCache<Advertisement[]>('ads', true);
        if (stale) onData(stale);
        else console.warn('advertisements fetch:', (err as Error)?.message);
      });
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(colRef),
    (snap) => onData(snap.docs.map((d) => d.data() as Advertisement)),
    (err) => console.warn('advertisements listener:', err.message)
  );
}

export function subscribeMedia(onData: (items: MediaItem[]) => void) {
  return onSnapshot(
    collection(db, 'media'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as MediaItem);
      list.sort(
        (a, b) =>
          new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
      );
      onData(list);
    },
    (err) => console.warn('media listener:', err.message)
  );
}

export function subscribeSiteSettings(
  onData: (settings: SiteSettings) => void,
  isAdmin = false
) {
  if (!isAdmin) {
    let cancelled = false;
    const fresh = readPublicCache<SiteSettings>('settings', false);
    if (fresh) {
      onData(fresh);
      return () => {
        cancelled = true;
      };
    }
    void getDoc(doc(db, 'settings', 'global'))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data() as SiteSettings;
          writePublicCache('settings', data);
          onData(data);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readPublicCache<SiteSettings>('settings', true);
        if (stale) onData(stale);
        else console.warn('settings fetch:', (err as Error)?.message);
      });
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    doc(db, 'settings', 'global'),
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as SiteSettings);
      }
    },
    (err) => console.warn('settings listener:', err.message)
  );
}

export function subscribeComments(
  isAdmin: boolean,
  onData: (items: ArticleComment[]) => void
) {
  const colRef = collection(db, 'comments');
  if (!isAdmin) {
    let cancelled = false;
    const fresh = readPublicCache<ArticleComment[]>('comments', false);
    if (fresh) {
      onData(fresh);
      return () => {
        cancelled = true;
      };
    }
    void getDocs(query(colRef, where('status', '==', 'approved')))
      .then((snap) => {
        if (cancelled) return;
        const list = snap.docs
          .map((d) => d.data() as ArticleComment)
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        writePublicCache('comments', list);
        onData(list);
      })
      .catch((err) => {
        if (cancelled) return;
        const stale = readPublicCache<ArticleComment[]>('comments', true);
        if (stale) onData(stale);
        else console.warn('comments fetch:', (err as Error)?.message);
      });
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(colRef),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as ArticleComment);
      list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      onData(list);
    },
    (err) => console.warn('comments listener:', err.message)
  );
}

const VALID_ARTICLE_STATUSES: ReadonlySet<ArticleStatus> = new Set([
  'draft',
  'ai_assisted',
  'pending',
  'approved',
  'published',
  'scheduled',
]);

const VALID_CONTENT_TYPES = new Set([
  'news',
  'analysis',
  'opinion',
  'fact_check',
  'dpr',
]);

function isQuotaOrTransientFirestoreError(err: unknown): boolean {
  const code = String((err as { code?: unknown })?.code || '').toLowerCase();
  const msg = String(err instanceof Error ? err.message : err || '').toLowerCase();
  return (
    code.includes('resource-exhausted') ||
    code.includes('unavailable') ||
    code.includes('deadline-exceeded') ||
    msg.includes('quota') ||
    msg.includes('resource-exhausted') ||
    msg.includes('offline')
  );
}

// CRUD Operations (with strict blueprint payload sanitization, auth check & resilient read-back verification)
export async function saveArticle(article: Article): Promise<Article> {
  if (!auth.currentUser) {
    throw new Error(
      'आपका एडमिन सत्र सक्रिय नहीं है। कृपया अधिकृत Google खाते से पुनः लॉगिन करें।'
    );
  }
  if (!isAuthorizedAdmin(auth.currentUser)) {
    throw new Error(
      'इस Google खाते को समाचार प्रकाशित या संपादित करने की अनुमति नहीं है। कृपया अधिकृत सुपर एडमिन खाते से लॉगिन करें।'
    );
  }

  // Ensure auth token is fresh before writing on live domain after long idle sessions
  try {
    await auth.currentUser.getIdToken(false);
  } catch {
    // Continue and let Firestore validate active auth token
  }

  const safeId = (article.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(safeId)) {
    throw new Error('लेख की ID अमान्य है। कृपया पुनः प्रयास करें।');
  }

  const cleanTitle = (article.title || '').trim().slice(0, 240);
  if (cleanTitle.length < 5) {
    throw new Error('कृपया कम से कम 5 अक्षरों की समाचार हेडलाइन लिखें।');
  }

  const cleanStatus: ArticleStatus = VALID_ARTICLE_STATUSES.has(article.status)
    ? article.status
    : 'draft';

  if (
    article.imageUrl &&
    article.imageUrl.startsWith('data:image/') &&
    article.imageUrl.length > MAX_INLINE_IMAGE_BYTES
  ) {
    throw new Error(
      'फीचर्ड इमेज बहुत बड़ी है (अधिकतम 220 KB)। कृपया कंप्रेस्ड इमेज चुनें या बाहरी HTTPS इमेज URL उपयोग करें।'
    );
  }
  if (
    article.thumbnailUrl &&
    article.thumbnailUrl.startsWith('data:image/') &&
    article.thumbnailUrl.length > MAX_THUMBNAIL_INLINE_BYTES
  ) {
    throw new Error(
      'थंबनेल इमेज सुरक्षित सीमा (95 KB) से बड़ी है। कृपया पुनः कंप्रेस करें।'
    );
  }
  if (
    article.socialImageUrl &&
    article.socialImageUrl.startsWith('data:image/') &&
    article.socialImageUrl.length > MAX_INLINE_IMAGE_BYTES
  ) {
    throw new Error(
      'सोशल शेयर इमेज बहुत बड़ी है। WhatsApp प्रीव्यू के लिए सार्वजनिक HTTPS इमेज URL सर्वोत्तम है।'
    );
  }

  const nowIso = new Date().toISOString();
  const cleanCategory =
    (article.category || 'chhattisgarh').trim().slice(0, 64) || 'chhattisgarh';
  const cleanSummary =
    (article.summary || article.subheadline || cleanTitle)
      .trim()
      .slice(0, 500) || cleanTitle;
  const cleanContent = (Array.isArray(article.content) ? article.content : [])
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .slice(0, 60);
  const finalContent =
    cleanContent.length > 0 ? cleanContent : [cleanSummary];

  const cleanTags = (Array.isArray(article.tags) ? article.tags : [])
    .map((t) => String(t || '').trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 12);
  const cleanReferences = (
    Array.isArray(article.references) ? article.references : []
  )
    .map((r) => String(r || '').trim().slice(0, 240))
    .filter(Boolean)
    .slice(0, 10);

  const cleanCorrectionHistory = (
    Array.isArray(article.correctionHistory) ? article.correctionHistory : []
  )
    .filter((item) => item && typeof item.note === 'string' && item.note.trim())
    .slice(-20)
    .map((item) =>
      stripUndefined({
        date: toSafeIsoString(item.date, nowIso),
        note: item.note.trim().slice(0, 400),
        correctedBy: item.correctedBy?.trim().slice(0, 100) || undefined,
      })
    );

  const cleanRevisionHistory = (
    Array.isArray(article.revisionHistory) ? article.revisionHistory : []
  )
    .filter(
      (item) => item && typeof item.summary === 'string' && item.summary.trim()
    )
    .slice(-20)
    .map((item) => ({
      updatedAt: toSafeIsoString(item.updatedAt, nowIso),
      editor: (item.editor || auth.currentUser?.email || 'Admin')
        .trim()
        .slice(0, 100),
      summary: item.summary.trim().slice(0, 200),
    }));

  const cleanImageUrl = article.imageUrl?.trim().slice(0, 420000) || undefined;
  const cleanThumbUrl =
    article.thumbnailUrl && article.thumbnailUrl.trim() !== cleanImageUrl
      ? article.thumbnailUrl.trim().slice(0, 160000)
      : undefined;
  const cleanSocialImageUrl =
    article.socialImageUrl?.trim().slice(0, 420000) || undefined;
  const cleanSlug =
    normalizeSlug(article.slug || '', 180) ||
    generateArticleSlug(cleanTitle, cleanCategory, safeId);

  try {
    const slugCheck = await isSlugAvailableInFirestore(cleanSlug, safeId);
    if (!slugCheck.available) {
      throw new Error(
        `URL Slug "${cleanSlug}" पहले से किसी अन्य लेख (${slugCheck.conflictingId || 'existing'}) में उपयोग हो रहा है। कृपया एक अलग अद्वितीय (unique) स्लग चुनें।`
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('URL Slug')) {
      throw err;
    }
    // Never block publishing if the pre-check query hits a transient Spark quota/network hiccup
    console.warn('Non-blocking slug availability check skipped:', err);
  }

  const cleanContentType =
    article.contentType && VALID_CONTENT_TYPES.has(article.contentType)
      ? article.contentType
      : undefined;

  const sanitized = stripUndefined({
    id: safeId,
    slug: cleanSlug,
    title: cleanTitle,
    subheadline: (article.subheadline || '').trim().slice(0, 360) || undefined,
    summary: cleanSummary,
    content: finalContent,
    category: cleanCategory,
    subcategory: (article.subcategory || '').trim().slice(0, 80) || undefined,
    district: (article.district || '').trim().slice(0, 80) || undefined,
    department: (article.department || '').trim().slice(0, 120) || undefined,
    location:
      (article.location || 'छत्तीसगढ़').trim().slice(0, 80) || 'छत्तीसगढ़',
    authorName:
      (article.authorName || 'MediaMintNews डेस्क').trim().slice(0, 100) ||
      'MediaMintNews डेस्क',
    authorId: (article.authorId || '').trim().slice(0, 128) || undefined,
    source: (article.source || '').trim().slice(0, 120) || undefined,
    sourceUrl: (article.sourceUrl || '').trim().slice(0, 500) || undefined,
    contentType: cleanContentType,
    eventDate: (article.eventDate || '').trim().slice(0, 32) || undefined,
    imageUrl: cleanImageUrl,
    thumbnailUrl: cleanThumbUrl,
    socialImageUrl: cleanSocialImageUrl,
    imageFocalPoint:
      article.imageFocalPoint?.trim().slice(0, 40) || undefined,
    imageCaption: (article.imageCaption || '').trim().slice(0, 280) || undefined,
    imageCredit: (article.imageCredit || '').trim().slice(0, 120) || undefined,
    videoUrl: (article.videoUrl || '').trim().slice(0, 500) || undefined,
    videoDuration:
      (article.videoDuration || '').trim().slice(0, 20) || undefined,
    tags: cleanTags,
    references: cleanReferences,
    factCheckVerdict:
      (article.factCheckVerdict || '').trim().slice(0, 60) || undefined,
    status: cleanStatus,
    isFeatured: Boolean(article.isFeatured),
    isBreaking: Boolean(article.isBreaking),
    isTrending: Boolean(article.isTrending),
    isPinned: Boolean(article.isPinned),
    isEditorPick: Boolean(article.isEditorPick),
    isVideo: Boolean(article.isVideo),
    views: Math.max(0, Math.floor(Number(article.views) || 0)),
    verifiedViews: Math.max(0, Math.floor(Number(article.verifiedViews) || 0)),
    readMinutes: Math.min(60, Math.max(1, Math.floor(Number(article.readMinutes) || 2))),
    seoTitle: (article.seoTitle || '').trim().slice(0, 180) || undefined,
    seoDescription:
      (article.seoDescription || '').trim().slice(0, 320) || undefined,
    focusKeyword: (article.focusKeyword || '').trim().slice(0, 100) || undefined,
    correctionNote:
      (article.correctionNote || '').trim().slice(0, 400) || undefined,
    correctionHistory:
      cleanCorrectionHistory.length > 0 ? cleanCorrectionHistory : undefined,
    revisionHistory:
      cleanRevisionHistory.length > 0 ? cleanRevisionHistory : undefined,
    publishedAt: toSafeIsoString(article.publishedAt, nowIso),
    scheduledFor:
      cleanStatus === 'scheduled'
        ? toSafeIsoString(article.scheduledFor, nowIso)
        : undefined,
    createdAt: toSafeIsoString(article.createdAt, nowIso),
    updatedAt: nowIso,
  }) as Article;

  const payloadBytes = estimateFirestoreDocBytes(
    sanitized as unknown as Record<string, unknown>
  );
  if (payloadBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      `यह लेख दस्तावेज़ (${Math.round(payloadBytes / 1024)} KB) Firestore की सुरक्षित सीमा (${Math.round(MAX_FIRESTORE_DOC_BYTES / 1024)} KB / 1 MiB) से अधिक है। कृपया बाहरी HTTPS इमेज URL का उपयोग करें या छोटी इमेज चुनें।`
    );
  }

  const docRef = doc(db, 'articles', safeId);
  try {
    await setDoc(docRef, sanitized);
    invalidatePublicCache('articles');
    invalidatePublicCache('alerts');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `articles/${safeId}`);
  }

  // Server read-back verification (resilient to Spark quota read throttling after a confirmed write)
  try {
    let verifySnap;
    try {
      verifySnap = await getDocFromServer(docRef);
    } catch (readErr) {
      if (isQuotaOrTransientFirestoreError(readErr)) {
        console.warn(
          'Article write succeeded; server read-back skipped due to transient/quota limit:',
          readErr
        );
        return sanitized;
      }
      verifySnap = await getDoc(docRef);
    }
    if (!verifySnap.exists()) {
      return sanitized;
    }
    const stored = verifySnap.data() as Partial<Article>;
    if (
      stored.id !== sanitized.id ||
      stored.status !== sanitized.status ||
      stored.title !== sanitized.title ||
      !Array.isArray(stored.content) ||
      stored.content.length === 0
    ) {
      throw new Error(
        'लेख सहेजा गया लेकिन सर्वर सत्यापन में फ़ील्ड मेल नहीं खाए। कृपया पुनः सेव करें।'
      );
    }
    return stored as Article;
  } catch (err) {
    if (isQuotaOrTransientFirestoreError(err)) {
      return sanitized;
    }
    handleFirestoreError(err, OperationType.GET, `articles/${safeId}`);
  }
}

export async function removeArticle(articleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'articles', articleId));
    invalidatePublicCache('articles');
    invalidatePublicCache('alerts');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `articles/${articleId}`);
  }
}

export async function saveBreakingAlert(alert: BreakingAlert): Promise<void> {
  const sanitized = stripUndefined({
    ...alert,
    headline: alert.headline.trim().slice(0, 220),
    summary: (alert.summary || '').trim().slice(0, 360),
    location: (alert.location || 'छत्तीसगढ़').trim().slice(0, 80),
  });
  try {
    await setDoc(doc(db, 'breakingAlerts', alert.id), sanitized);
    invalidatePublicCache('alerts');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `breakingAlerts/${alert.id}`);
  }
}

export async function removeBreakingAlert(alertId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'breakingAlerts', alertId));
    invalidatePublicCache('alerts');
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `breakingAlerts/${alertId}`);
  }
}

export async function saveCategory(cat: Category): Promise<void> {
  const sanitized = stripUndefined({
    ...cat,
    nameHi: cat.nameHi.trim().slice(0, 80),
    nameEn: cat.nameEn.trim().slice(0, 80),
    description: (cat.description || '').trim().slice(0, 280),
    subcategories: (cat.subcategories || []).slice(0, 60),
  });
  try {
    await setDoc(doc(db, 'categories', cat.id), sanitized);
    invalidatePublicCache('categories');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${cat.id}`);
  }
}

export async function removeCategory(catId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', catId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
  }
}

export async function saveReporter(reporter: Reporter): Promise<void> {
  const sanitized = stripUndefined({
    ...reporter,
    name: reporter.name.trim().slice(0, 100),
    designation: reporter.designation.trim().slice(0, 100),
    location: reporter.location.trim().slice(0, 80),
    bio: (reporter.bio || '').trim().slice(0, 400),
  });
  try {
    await setDoc(doc(db, 'reporters', reporter.id), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reporters/${reporter.id}`);
  }
}

export async function removeReporter(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reporters', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `reporters/${id}`);
  }
}

export async function saveAdvertisement(ad: Advertisement): Promise<void> {
  const sanitized = stripUndefined({
    ...ad,
    advertiser: ad.advertiser.trim().slice(0, 120),
    headline: ad.headline.trim().slice(0, 160),
    subtext: (ad.subtext || '').trim().slice(0, 240),
  });
  try {
    await setDoc(doc(db, 'advertisements', ad.id), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `advertisements/${ad.id}`);
  }
}

export async function removeAdvertisement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'advertisements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `advertisements/${id}`);
  }
}

export async function saveMediaItem(item: MediaItem): Promise<void> {
  if (
    item.url.startsWith('data:image/') &&
    item.url.length > MAX_INLINE_IMAGE_BYTES
  ) {
    throw new Error(
      'अपलोड की गई इमेज Firestore दस्तावेज़ सीमा (220 KB) से बड़ी है। कृपया छोटी इमेज या बाहरी HTTPS URL उपयोग करें।'
    );
  }
  const sanitized = stripUndefined({
    ...item,
    title: item.title.trim().slice(0, 160),
    url: item.url.trim(),
  });
  try {
    await setDoc(doc(db, 'media', item.id), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `media/${item.id}`);
  }
}

export async function removeMediaItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'media', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `media/${id}`);
  }
}

function sanitizeBullionRates(raw?: BullionRates): BullionRates | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const clampNum = (v: unknown, max: number): number | undefined => {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return undefined;
    return Math.min(max, Math.round(n));
  };
  const out = stripUndefined({
    city: (raw.city || '').trim().slice(0, 60) || undefined,
    gold24k: clampNum(raw.gold24k, 500000),
    gold22k: clampNum(raw.gold22k, 500000),
    gold18k: clampNum(raw.gold18k, 500000),
    silver1kg: clampNum(raw.silver1kg, 1000000),
    changeNote: (raw.changeNote || '').trim().slice(0, 160) || undefined,
    sourceNote: (raw.sourceNote || '').trim().slice(0, 120) || undefined,
    updatedAt: raw.updatedAt
      ? toSafeIsoString(raw.updatedAt, new Date().toISOString())
      : undefined,
  }) as BullionRates;
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeLiveCricket(raw?: LiveCricketCard): LiveCricketCard | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out = stripUndefined({
    active: Boolean(raw.active),
    isLive: Boolean(raw.isLive),
    series: (raw.series || '').trim().slice(0, 100) || undefined,
    matchTitle: (raw.matchTitle || '').trim().slice(0, 140) || undefined,
    venue: (raw.venue || '').trim().slice(0, 100) || undefined,
    team1: (raw.team1 || '').trim().slice(0, 50) || undefined,
    score1: (raw.score1 || '').trim().slice(0, 50) || undefined,
    team2: (raw.team2 || '').trim().slice(0, 50) || undefined,
    score2: (raw.score2 || '').trim().slice(0, 50) || undefined,
    statusText: (raw.statusText || '').trim().slice(0, 180) || undefined,
    updatedAt: raw.updatedAt
      ? toSafeIsoString(raw.updatedAt, new Date().toISOString())
      : undefined,
  }) as LiveCricketCard;
  return Object.keys(out).length > 0 ? out : undefined;
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const rawPubId = (settings.adsensePublisherId || '').trim();
  const validPubId = /^ca-pub-\d{16}$/.test(rawPubId) ? rawPubId : '';
  const sanitized = stripUndefined({
    ...settings,
    siteName: settings.siteName.trim().slice(0, 80),
    tagline: settings.tagline.trim().slice(0, 160),
    sectionOrder: settings.sectionOrder.slice(0, 20),
    hiddenSections: (settings.hiddenSections || []).slice(0, 20),
    adsensePublisherId: validPubId || undefined,
    adsenseEnabled: Boolean(validPubId && settings.adsenseEnabled),
    bullionRates: sanitizeBullionRates(settings.bullionRates),
    liveCricket: sanitizeLiveCricket(settings.liveCricket),
  });
  try {
    await setDoc(doc(db, 'settings', 'global'), sanitized);
    invalidatePublicCache('settings');
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/global');
  }
}

export async function postComment(comment: ArticleComment): Promise<void> {
  const sanitized = stripUndefined({
    ...comment,
    authorName: comment.authorName.trim().slice(0, 100),
    body: comment.body.trim().slice(0, 1000),
  });
  try {
    await setDoc(doc(db, 'comments', comment.id), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `comments/${comment.id}`);
  }
}

export async function moderateComment(comment: ArticleComment): Promise<void> {
  try {
    await setDoc(doc(db, 'comments', comment.id), stripUndefined(comment as unknown as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `comments/${comment.id}`);
  }
}

export async function removeComment(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'comments', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `comments/${id}`);
  }
}

export async function submitCitizenReport(sub: CitizenSubmission): Promise<void> {
  const sanitized = stripUndefined({
    ...sub,
    submitterName: sub.submitterName.trim().slice(0, 100),
    headline: sub.headline.trim().slice(0, 220),
    details: sub.details.trim().slice(0, 2000),
  });
  try {
    await setDoc(doc(db, 'citizenSubmissions', sub.id), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `citizenSubmissions/${sub.id}`);
  }
}

export async function updateCitizenSubmission(sub: CitizenSubmission): Promise<void> {
  try {
    await setDoc(doc(db, 'citizenSubmissions', sub.id), stripUndefined(sub as unknown as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `citizenSubmissions/${sub.id}`);
  }
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const sanitized = stripUndefined({
    ...profile,
    displayName: (profile.displayName || 'पाठक').trim().slice(0, 100),
    bookmarks: (profile.bookmarks || []).slice(0, 100),
    followedCategories: (profile.followedCategories || []).slice(0, 20),
    readingHistory: (profile.readingHistory || []).slice(0, 50),
    updatedAt: new Date().toISOString(),
  });
  try {
    await setDoc(doc(db, 'users', profile.uid), sanitized, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${profile.uid}`);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch {
    return null;
  }
}

export async function checkAdminRole(uid: string): Promise<AdminRoleRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists() ? (snap.data() as AdminRoleRecord) : null;
  } catch {
    return null;
  }
}

export async function saveAdminRole(record: AdminRoleRecord): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', record.uid), stripUndefined({
      ...record,
      updatedAt: new Date().toISOString(),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${record.uid}`);
  }
}

export async function removeAdminRole(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
  }
}

export async function logAdminActivity(
  actorUid: string,
  actorEmail: string | null,
  action: string,
  target?: string
): Promise<void> {
  const id = makeSafeId('log');
  try {
    await setDoc(
      doc(db, 'activityLogs', id),
      stripUndefined({
        id,
        actorUid,
        actorEmail: actorEmail || undefined,
        action: action.slice(0, 200),
        target: target ? target.slice(0, 200) : undefined,
        timestamp: new Date().toISOString(),
      })
    );
  } catch {
    // Non-blocking audit log
  }
}

function hashEmailForDocId(normalizedEmail: string): string {
  // Deterministic dual-32-bit FNV-1a hash (matches ^[a-zA-Z0-9_\-]+$, zero PII in document ID)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < normalizedEmail.length; i++) {
    const ch = normalizedEmail.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `nl_${part1}${part2}`;
}

export async function subscribeNewsletterEmail(
  rawEmail: string,
  source = 'homepage'
): Promise<'subscribed' | 'already_subscribed'> {
  const email = rawEmail.trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('कृपया एक मान्य ईमेल पता दर्ज करें।');
  }
  const id = hashEmailForDocId(email);
  const now = new Date().toISOString();
  const payload: NewsletterSubscriber = {
    id,
    email,
    status: 'active',
    consentAccepted: true,
    source: source.slice(0, 40),
    createdAt: now,
  };
  try {
    await setDoc(doc(db, 'newsletterSubscribers', id), stripUndefined(payload as unknown as Record<string, unknown>));
    return 'subscribed';
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    // Deterministic doc ID: if a non-admin tries to create an already-existing subscriber doc,
    // Firestore evaluates update (admin-only) and returns permission-denied -> handle duplicate cleanly without leaking PII.
    if (code === 'permission-denied') {
      return 'already_subscribed';
    }
    handleFirestoreError(err, OperationType.CREATE, `newsletterSubscribers/${id}`);
  }
}

export async function removeNewsletterSubscriber(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'newsletterSubscribers', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `newsletterSubscribers/${id}`);
  }
}

const CONTACT_COOLDOWN_KEY = 'mmn_contact_last_submit_ts';
const CONTACT_COOLDOWN_MS = 60_000;

function sanitizeContactField(value: string, maxLen: number): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
  honeypot?: string;
  sourcePage?: string;
}): Promise<{ id: string; status: 'submitted' | 'ignored' }> {
  // Silent bot honeypot check: bots that fill hidden field do not pollute Firestore
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return { id: 'ignored', status: 'ignored' };
  }

  // Client-side spam cooldown (60 seconds between submissions)
  try {
    const lastTs = Number(localStorage.getItem(CONTACT_COOLDOWN_KEY) || '0');
    const elapsed = Date.now() - lastTs;
    if (lastTs > 0 && elapsed < CONTACT_COOLDOWN_MS) {
      const waitSec = Math.max(1, Math.ceil((CONTACT_COOLDOWN_MS - elapsed) / 1000));
      throw new Error(
        `स्पैम सुरक्षा: कृपया अगला संदेश भेजने से पहले ${waitSec} सेकंड प्रतीक्षा करें।`
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('स्पैम सुरक्षा:')) {
      throw err;
    }
  }

  const name = sanitizeContactField(input.name, 100);
  const email = sanitizeContactField(input.email, 160).toLowerCase();
  const subject = sanitizeContactField(input.subject, 160);
  const message = sanitizeContactField(input.message, 2500);
  const sourcePage = sanitizeContactField(input.sourcePage || '/contact', 64) || '/contact';

  if (name.length < 2) {
    throw new Error('कृपया अपना पूरा नाम दर्ज करें (कम से कम 2 अक्षर)।');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new Error('कृपया एक मान्य ईमेल पता दर्ज करें (उदाहरण: name@example.com)।');
  }
  if (subject.length < 3) {
    throw new Error('कृपया संदेश का विषय दर्ज करें (कम से कम 3 अक्षर)।');
  }
  if (message.length < 10) {
    throw new Error('कृपया अपना संदेश विस्तार से लिखें (कम से कम 10 अक्षर)।');
  }

  const id = makeSafeId('msg');
  const now = new Date().toISOString();
  const payload: ContactSubmission = {
    id,
    name,
    email,
    subject,
    message,
    status: 'new',
    sourcePage,
    createdAt: now,
  };

  try {
    await setDoc(
      doc(db, 'contactSubmissions', id),
      stripUndefined(payload as unknown as Record<string, unknown>)
    );
    try {
      localStorage.setItem(CONTACT_COOLDOWN_KEY, String(Date.now()));
    } catch {
      // Ignore storage error
    }
    return { id, status: 'submitted' };
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied') {
      throw new Error(
        'संदेश अभी डेटाबेस में सेव नहीं हो सका (Firestore नियम अनुमति अस्वीकृत)। कृपया सीधे ईमेल के माध्यम से संपर्क करें।'
      );
    }
    if (code === 'unavailable' || code === 'deadline-exceeded') {
      throw new Error(
        'नेटवर्क या सर्वर अभी उपलब्ध नहीं है। कृपया इंटरनेट कनेक्शन जांचकर पुनः प्रयास करें या सीधे ईमेल भेजें।'
      );
    }
    handleFirestoreError(err, OperationType.CREATE, `contactSubmissions/${id}`);
  }
}

export async function updateContactSubmissionStatus(
  submission: ContactSubmission,
  status: ContactSubmission['status']
): Promise<ContactSubmission> {
  const updated: ContactSubmission = {
    ...submission,
    status,
    updatedAt: new Date().toISOString(),
  };
  try {
    await setDoc(
      doc(db, 'contactSubmissions', submission.id),
      stripUndefined(updated as unknown as Record<string, unknown>)
    );
    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `contactSubmissions/${submission.id}`);
  }
}

export async function removeContactSubmission(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'contactSubmissions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `contactSubmissions/${id}`);
  }
}

export async function fetchAdminCollections(): Promise<{
  users: UserProfile[];
  admins: AdminRoleRecord[];
  logs: ActivityLog[];
  submissions: CitizenSubmission[];
  newsletterSubscribers: NewsletterSubscriber[];
  contactSubmissions: ContactSubmission[];
}> {
  const [usersSnap, adminsSnap, logsSnap, subSnap, nlSnap, contactSnap] = await Promise.all([
    getDocs(collection(db, 'users')).catch(() => null),
    getDocs(collection(db, 'admins')).catch(() => null),
    getDocs(collection(db, 'activityLogs')).catch(() => null),
    getDocs(collection(db, 'citizenSubmissions')).catch(() => null),
    getDocs(collection(db, 'newsletterSubscribers')).catch(() => null),
    getDocs(collection(db, 'contactSubmissions')).catch(() => null),
  ]);

  const users = usersSnap ? usersSnap.docs.map((d) => d.data() as UserProfile) : [];
  const admins = adminsSnap ? adminsSnap.docs.map((d) => d.data() as AdminRoleRecord) : [];
  const logs = logsSnap
    ? logsSnap.docs
        .map((d) => d.data() as ActivityLog)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 40)
    : [];
  const submissions = subSnap
    ? subSnap.docs
        .map((d) => d.data() as CitizenSubmission)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];
  const newsletterSubscribers = nlSnap
    ? nlSnap.docs
        .map((d) => d.data() as NewsletterSubscriber)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];
  const contactSubmissions = contactSnap
    ? contactSnap.docs
        .map((d) => d.data() as ContactSubmission)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];

  return { users, admins, logs, submissions, newsletterSubscribers, contactSubmissions };
}

/**
 * Seeds MediaMintNews catalog into Firestore in safe batches (max 350 writes per commit)
 */
export async function seedCatalogToFirestore(): Promise<number> {
  const operations: Array<{
    collectionName: string;
    docId: string;
    data: Record<string, unknown>;
  }> = [];

  for (const article of DEFAULT_ARTICLES) {
    operations.push({
      collectionName: 'articles',
      docId: article.id,
      data: stripUndefined(article as unknown as Record<string, unknown>),
    });
  }
  for (const alert of DEFAULT_BREAKING_ALERTS) {
    operations.push({
      collectionName: 'breakingAlerts',
      docId: alert.id,
      data: stripUndefined(alert as unknown as Record<string, unknown>),
    });
  }
  for (const cat of DEFAULT_CATEGORIES) {
    operations.push({
      collectionName: 'categories',
      docId: cat.id,
      data: stripUndefined(cat as unknown as Record<string, unknown>),
    });
  }
  for (const rep of DEFAULT_REPORTERS) {
    operations.push({
      collectionName: 'reporters',
      docId: rep.id,
      data: stripUndefined(rep as unknown as Record<string, unknown>),
    });
  }
  for (const ad of DEFAULT_ADS) {
    operations.push({
      collectionName: 'advertisements',
      docId: ad.id,
      data: stripUndefined(ad as unknown as Record<string, unknown>),
    });
  }
  for (const m of DEFAULT_MEDIA) {
    operations.push({
      collectionName: 'media',
      docId: m.id,
      data: stripUndefined(m as unknown as Record<string, unknown>),
    });
  }
  operations.push({
    collectionName: 'settings',
    docId: 'global',
    data: stripUndefined(DEFAULT_SETTINGS as unknown as Record<string, unknown>),
  });

  const CHUNK_SIZE = 350;
  try {
    for (let i = 0; i < operations.length; i += CHUNK_SIZE) {
      const chunk = operations.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        batch.set(doc(db, op.collectionName, op.docId), op.data);
      }
      await batch.commit();
    }
    return operations.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
  }
}

/**
 * Safely syncs ONLY seed articles whose IDs are missing from Firestore,
 * preserving all existing admin-edited articles and conserving Spark write quota.
 */
export async function syncMissingSeedArticlesToFirestore(
  existingIds: Set<string>
): Promise<number> {
  const missing = DEFAULT_ARTICLES.filter((a) => !existingIds.has(a.id));
  if (missing.length === 0) return 0;

  const CHUNK_SIZE = 350;
  try {
    for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
      const chunk = missing.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const article of chunk) {
        batch.set(
          doc(db, 'articles', article.id),
          stripUndefined(article as unknown as Record<string, unknown>)
        );
      }
      await batch.commit();
    }
    return missing.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_sync_missing_articles');
  }
}

