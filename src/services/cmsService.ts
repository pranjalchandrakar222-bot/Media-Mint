import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  estimateFirestoreDocBytes,
  MAX_FIRESTORE_DOC_BYTES,
  MAX_INLINE_IMAGE_BYTES,
  MAX_THUMBNAIL_INLINE_BYTES,
  resolveArticleImage,
} from '../utils/imageCompression';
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
  BreakingAlert,
  Category,
  CitizenSubmission,
  MediaItem,
  NewsletterSubscriber,
  Reporter,
  SiteSettings,
  UserProfile,
} from '../types/cms';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).replace(/[^a-z0-9]/g, '').slice(0, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.slice(0, 64);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

/**
 * Subscribe to published articles (public) or all articles (admin)
 */
export function subscribeArticles(
  isAdmin: boolean,
  onData: (items: Article[]) => void,
  onError?: (err: Error) => void
) {
  const colRef = collection(db, 'articles');
  const q = isAdmin
    ? query(colRef)
    : query(colRef, where('status', '==', 'published'));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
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
  const q = isAdmin ? query(colRef) : query(colRef, where('active', '==', true));
  return onSnapshot(
    q,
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
  const q = isAdmin ? query(colRef) : query(colRef, where('enabled', '==', true));
  return onSnapshot(
    q,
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
  const q = isAdmin ? query(colRef) : query(colRef, where('active', '==', true));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as Reporter)),
    (err) => console.warn('reporters listener:', err.message)
  );
}

export function subscribeAdvertisements(
  isAdmin: boolean,
  onData: (items: Advertisement[]) => void
) {
  const colRef = collection(db, 'advertisements');
  const q = isAdmin ? query(colRef) : query(colRef, where('active', '==', true));
  return onSnapshot(
    q,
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

export function subscribeSiteSettings(onData: (settings: SiteSettings) => void) {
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
  const q = isAdmin
    ? query(colRef)
    : query(colRef, where('status', '==', 'approved'));
  return onSnapshot(
    q,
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

// CRUD Operations (with strict blueprint payload sanitization & handleFirestoreError)
export async function saveArticle(article: Article): Promise<void> {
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
  const cleanImageUrl = article.imageUrl?.trim() || undefined;
  const cleanThumbUrl =
    article.thumbnailUrl && article.thumbnailUrl.trim() !== cleanImageUrl
      ? article.thumbnailUrl.trim()
      : undefined;
  const cleanSocialImageUrl = article.socialImageUrl?.trim() || undefined;
  const sanitized = stripUndefined({
    ...article,
    imageUrl: cleanImageUrl,
    thumbnailUrl: cleanThumbUrl,
    socialImageUrl: cleanSocialImageUrl,
    imageFocalPoint: article.imageFocalPoint?.trim().slice(0, 40) || undefined,
    title: article.title.trim().slice(0, 240),
    subheadline: (article.subheadline || '').trim().slice(0, 360),
    summary: (article.summary || article.title).trim().slice(0, 500),
    location: (article.location || 'छत्तीसगढ़').trim().slice(0, 80),
    authorName: (article.authorName || 'MediaMintNews डेस्क').trim().slice(0, 100),
    content: (article.content || []).slice(0, 60),
    tags: (article.tags || []).slice(0, 12),
    references: (article.references || []).slice(0, 10),
    views: Math.max(0, Number(article.views) || 0),
    readMinutes: Math.min(60, Math.max(1, Number(article.readMinutes) || 2)),
    correctionNote: article.correctionNote?.trim().slice(0, 400) || undefined,
    updatedAt: new Date().toISOString(),
  });

  const payloadBytes = estimateFirestoreDocBytes(sanitized as Record<string, unknown>);
  if (payloadBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      `यह लेख दस्तावेज़ (${Math.round(payloadBytes / 1024)} KB) Firestore की सुरक्षित सीमा (${Math.round(MAX_FIRESTORE_DOC_BYTES / 1024)} KB / 1 MiB) से अधिक है। कृपया बाहरी HTTPS इमेज URL का उपयोग करें या छोटी इमेज चुनें।`
    );
  }

  try {
    await setDoc(doc(db, 'articles', article.id), sanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `articles/${article.id}`);
  }
}

export async function removeArticle(articleId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'articles', articleId));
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
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `breakingAlerts/${alert.id}`);
  }
}

export async function removeBreakingAlert(alertId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'breakingAlerts', alertId));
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

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  const sanitized = stripUndefined({
    ...settings,
    siteName: settings.siteName.trim().slice(0, 80),
    tagline: settings.tagline.trim().slice(0, 160),
    sectionOrder: settings.sectionOrder.slice(0, 20),
    hiddenSections: (settings.hiddenSections || []).slice(0, 20),
  });
  try {
    await setDoc(doc(db, 'settings', 'global'), sanitized);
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

export async function fetchAdminCollections(): Promise<{
  users: UserProfile[];
  admins: AdminRoleRecord[];
  logs: ActivityLog[];
  submissions: CitizenSubmission[];
  newsletterSubscribers: NewsletterSubscriber[];
}> {
  const [usersSnap, adminsSnap, logsSnap, subSnap, nlSnap] = await Promise.all([
    getDocs(collection(db, 'users')).catch(() => null),
    getDocs(collection(db, 'admins')).catch(() => null),
    getDocs(collection(db, 'activityLogs')).catch(() => null),
    getDocs(collection(db, 'citizenSubmissions')).catch(() => null),
    getDocs(collection(db, 'newsletterSubscribers')).catch(() => null),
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

  return { users, admins, logs, submissions, newsletterSubscribers };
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

