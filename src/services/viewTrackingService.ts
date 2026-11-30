/**
 * Real Firestore-backed Page View Tracking & Admin Analytics Service for MediaMintNews.
 *
 * Architecture (Firebase Hosting Spark Free Tier compatible):
 * - Records deduplicated public article page views into `articleViewEvents/{eventId}`
 *   using a deterministic ID `${articleId}_${istDateKey}_${sessionHash}` and atomically
 *   increments `articles/{articleId}.verifiedViews` by +1 in a single Firestore writeBatch.
 * - Preserves legacy/historical `article.views` untouched so historical numbers are never
 *   mixed with newly verified real page views.
 * - Filters out known crawlers/bots, React Strict Mode duplicate mounts, rapid refreshes,
 *   Admin Panel previews, and non-published articles.
 * - Caches Admin `articleViewEvents` in memory (5 min TTL) and caps reads to 1,500 docs
 *   so switching date filters uses ZERO extra Firestore reads.
 * - Falls back gracefully to in-memory `article.verifiedViews` metrics if Free Tier daily
 *   read quota is exhausted so Analytics & Category Views never freeze or show raw errors.
 */

import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  query,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirestoreQuotaError } from '../firebase';
import type {
  AnalyticsDateRange,
  Article,
  ArticleAnalyticsRow,
  ArticleViewEvent,
  Category,
  CategoryAnalyticsRow,
  DailyAnalyticsPoint,
  RealAnalyticsSummary,
} from '../types/cms';
import { getCanonicalArticleSlug } from '../utils/slugUtils';

const SESSION_HASH_KEY = 'mmn_anon_session_v1';
const VIEWED_EVENTS_STORAGE_KEY = 'mmn_viewed_events_v1';
const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|adsbot|facebookexternalhit|facebot|whatsapp|telegrambot|twitterbot|linkedinbot|pinterest|lighthouse|headless|prerender|pagespeed|gtmetrix|bingpreview|yandex|duckduckbot|baiduspider|applebot|semrush|ahrefs|mj12bot|dotbot|petalbot/i;

/** In-memory deduplication guard against React 19 Strict Mode double-effects */
const recordedInMemory = new Set<string>();

/** 5-minute in-memory cache for Admin articleViewEvents to protect Free Tier daily read quota */
const EVENTS_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_EVENTS_PER_FETCH = 1500;
let cachedViewEvents: ArticleViewEvent[] | null = null;
let cachedViewEventsAt = 0;

/** Returns YYYY-MM-DD in India Standard Time (UTC+5:30) */
export function getIstDateKey(date: Date = new Date()): string {
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

/** Returns YYYY-MM-DD shifted by `daysOffset` (negative for past days) in IST */
export function getIstDateKeyOffset(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86_400_000);
  return getIstDateKey(d);
}

export function isLikelyBotOrAutomatedBrowser(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return true;
  }
  const ua = navigator.userAgent || '';
  if (!ua || BOT_UA_PATTERN.test(ua)) return true;
  if ((navigator as Navigator & { webdriver?: boolean }).webdriver === true) {
    return true;
  }
  return false;
}

/**
 * Generates or retrieves a non-PII, session-scoped random 12-char alphanumeric token.
 */
function getAnonymousSessionHash(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.sessionStorage.getItem(SESSION_HASH_KEY);
    if (existing && /^[a-z0-9]{8,16}$/.test(existing)) {
      return existing;
    }
    let token = '';
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(8);
      window.crypto.getRandomValues(bytes);
      token = Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
        .join('')
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 12);
    } else {
      token = Math.random().toString(36).slice(2, 14).replace(/[^a-z0-9]/g, '');
    }
    const safeToken = (token || 'sess00000001').padEnd(10, '0').slice(0, 12);
    window.sessionStorage.setItem(SESSION_HASH_KEY, safeToken);
    return safeToken;
  } catch {
    return '';
  }
}

function hasRecordedInSessionStorage(eventId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(VIEWED_EVENTS_STORAGE_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list) && list.includes(eventId);
  } catch {
    return false;
  }
}

function markRecordedInSessionStorage(eventId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.sessionStorage.getItem(VIEWED_EVENTS_STORAGE_KEY);
    const prev = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.isArray(prev)
      ? [eventId, ...prev.filter((id) => id !== eventId)].slice(0, 120)
      : [eventId];
    window.sessionStorage.setItem(VIEWED_EVENTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

function sanitizeEventIdSegment(value: string, maxLen: number): string {
  return String(value || '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, maxLen);
}

/**
 * Records one deduplicated real page view in Firestore for a published public article.
 */
export async function recordArticlePageView(
  article: Article,
  options?: { isAdminPreview?: boolean }
): Promise<'recorded' | 'deduplicated' | 'skipped'> {
  if (typeof window === 'undefined') return 'skipped';
  if (options?.isAdminPreview) return 'skipped';
  if (window.location.pathname.startsWith('/admin')) return 'skipped';
  if (!article || !article.id || article.status !== 'published') return 'skipped';
  if (isLikelyBotOrAutomatedBrowser()) return 'skipped';

  const sessionHash = getAnonymousSessionHash();
  if (!sessionHash) return 'skipped';

  const dateKey = getIstDateKey();
  const safeArticleId = sanitizeEventIdSegment(article.id, 64);
  if (!safeArticleId) return 'skipped';

  const eventId = `${safeArticleId}_${dateKey}_${sessionHash}`.slice(0, 120);

  if (recordedInMemory.has(eventId) || hasRecordedInSessionStorage(eventId)) {
    return 'deduplicated';
  }

  // Mark immediately BEFORE async write to block React 19 Strict Mode double-firing
  recordedInMemory.add(eventId);
  markRecordedInSessionStorage(eventId);

  const eventPayload: ArticleViewEvent = {
    id: eventId,
    articleId: safeArticleId,
    articleSlug: getCanonicalArticleSlug(article).slice(0, 180),
    category: sanitizeEventIdSegment(article.category || 'chhattisgarh', 40) || 'chhattisgarh',
    dateKey,
    sessionHash,
    eventType: 'page_view',
    timestamp: new Date().toISOString(),
  };

  try {
    const batch = writeBatch(db);
    const eventRef = doc(db, 'articleViewEvents', eventId);
    const articleRef = doc(db, 'articles', safeArticleId);
    batch.set(eventRef, eventPayload);
    batch.update(articleRef, { verifiedViews: increment(1) });
    await batch.commit();
    return 'recorded';
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'permission-denied' || code === 'not-found' || code === 'already-exists') {
      return 'deduplicated';
    }
    return 'skipped';
  }
}

function buildSummaryFromEvents(
  events: ArticleViewEvent[],
  articles: Article[],
  categories: Category[],
  range: AnalyticsDateRange,
  quotaFallback = false,
  quotaMessage?: string
): RealAnalyticsSummary {
  const todayKey = getIstDateKeyOffset(0);
  const yesterdayKey = getIstDateKeyOffset(-1);
  const last7StartKey = getIstDateKeyOffset(-6);
  const last30StartKey = getIstDateKeyOffset(-29);

  const inSelectedRange = (dateKey: string): boolean => {
    if (range === 'today') return dateKey === todayKey;
    if (range === 'yesterday') return dateKey === yesterdayKey;
    if (range === '7d') return dateKey >= last7StartKey && dateKey <= todayKey;
    if (range === '30d') return dateKey >= last30StartKey && dateKey <= todayKey;
    return true;
  };

  let todayViews = 0;
  let yesterdayViews = 0;
  let last7DaysViews = 0;
  let last30DaysViews = 0;
  let rangeVerifiedViews = 0;

  const uniqueSessionsInRange = new Set<string>();
  const eventCountByArticleAll = new Map<string, number>();
  const eventCountByArticleRange = new Map<string, number>();
  const eventCountByCategoryAll = new Map<string, number>();
  const eventCountByCategoryRange = new Map<string, number>();
  const dailyViewsMap = new Map<string, number>();
  const dailySessionsMap = new Map<string, Set<string>>();

  for (const ev of events) {
    const dk = ev.dateKey;
    if (dk === todayKey) todayViews += 1;
    if (dk === yesterdayKey) yesterdayViews += 1;
    if (dk >= last7StartKey && dk <= todayKey) last7DaysViews += 1;
    if (dk >= last30StartKey && dk <= todayKey) last30DaysViews += 1;

    eventCountByArticleAll.set(
      ev.articleId,
      (eventCountByArticleAll.get(ev.articleId) || 0) + 1
    );
    eventCountByCategoryAll.set(
      ev.category,
      (eventCountByCategoryAll.get(ev.category) || 0) + 1
    );

    if (inSelectedRange(dk)) {
      rangeVerifiedViews += 1;
      if (ev.sessionHash) uniqueSessionsInRange.add(ev.sessionHash);
      eventCountByArticleRange.set(
        ev.articleId,
        (eventCountByArticleRange.get(ev.articleId) || 0) + 1
      );
      eventCountByCategoryRange.set(
        ev.category,
        (eventCountByCategoryRange.get(ev.category) || 0) + 1
      );
    }

    dailyViewsMap.set(dk, (dailyViewsMap.get(dk) || 0) + 1);
    if (!dailySessionsMap.has(dk)) dailySessionsMap.set(dk, new Set());
    if (ev.sessionHash) dailySessionsMap.get(dk)!.add(ev.sessionHash);
  }

  const publishedArticles = articles.filter((a) => a.status === 'published');
  const legacyHistoricalViews = publishedArticles.reduce(
    (sum, a) => sum + (typeof a.views === 'number' ? a.views : 0),
    0
  );

  const articleRows: ArticleAnalyticsRow[] = publishedArticles.map((article) => {
    const docVerified =
      typeof article.verifiedViews === 'number' && article.verifiedViews >= 0
        ? article.verifiedViews
        : 0;
    const evAll = eventCountByArticleAll.get(article.id) || 0;
    const verifiedViews = Math.max(docVerified, evAll);
    const rangeViews =
      range === 'all' || quotaFallback
        ? verifiedViews
        : eventCountByArticleRange.get(article.id) || 0;
    return {
      article,
      verifiedViews,
      rangeViews,
      legacyViews: typeof article.views === 'number' ? article.views : 0,
    };
  });

  const totalVerifiedViews = Math.max(
    events.length,
    articleRows.reduce((s, r) => s + r.verifiedViews, 0)
  );

  const mostViewed = [...articleRows]
    .sort(
      (a, b) =>
        b.rangeViews - a.rangeViews ||
        b.verifiedViews - a.verifiedViews ||
        Date.parse(b.article.publishedAt || '') - Date.parse(a.article.publishedAt || '')
    )
    .slice(0, 10);

  const leastViewed = [...articleRows]
    .sort(
      (a, b) =>
        a.rangeViews - b.rangeViews ||
        a.verifiedViews - b.verifiedViews ||
        Date.parse(a.article.publishedAt || '') - Date.parse(b.article.publishedAt || '')
    )
    .slice(0, 10);

  const byCategory: CategoryAnalyticsRow[] = categories
    .map((cat) => {
      const catArticles = articleRows.filter((r) => r.article.category === cat.slug);
      const verifiedViews = Math.max(
        catArticles.reduce((s, r) => s + r.verifiedViews, 0),
        eventCountByCategoryAll.get(cat.slug) || 0
      );
      const rangeViews =
        range === 'all' || quotaFallback
          ? verifiedViews
          : eventCountByCategoryRange.get(cat.slug) || 0;
      const legacyViews = catArticles.reduce((s, r) => s + r.legacyViews, 0);
      return {
        slug: cat.slug,
        nameHi: cat.nameHi,
        articleCount: catArticles.length,
        verifiedViews,
        rangeViews,
        legacyViews,
      };
    })
    .sort((a, b) => b.rangeViews - a.rangeViews || b.verifiedViews - a.verifiedViews || b.articleCount - a.articleCount);

  const dailyTrend: DailyAnalyticsPoint[] = [];
  for (let offset = -13; offset <= 0; offset += 1) {
    const dk = getIstDateKeyOffset(offset);
    dailyTrend.push({
      dateKey: dk,
      views: dailyViewsMap.get(dk) || 0,
      estimatedUniqueVisitors: dailySessionsMap.get(dk)?.size || 0,
    });
  }

  const recentPublished = [...publishedArticles]
    .sort(
      (a, b) =>
        (Date.parse(b.publishedAt || b.createdAt || '') || 0) -
        (Date.parse(a.publishedAt || a.createdAt || '') || 0)
    )
    .slice(0, 8);

  return {
    range,
    totalVerifiedViews,
    rangeVerifiedViews:
      range === 'all' || quotaFallback ? totalVerifiedViews : rangeVerifiedViews,
    estimatedUniqueVisitors: uniqueSessionsInRange.size,
    todayViews,
    yesterdayViews,
    last7DaysViews,
    last30DaysViews,
    legacyHistoricalViews,
    totalPublishedArticles: publishedArticles.length,
    eventCountLoaded: events.length,
    mostViewed,
    leastViewed,
    byCategory,
    dailyTrend,
    recentPublished,
    quotaFallback,
    quotaMessage,
  };
}

/**
 * Fetches verified view events from Firestore (with 5-min in-memory cache & 1,500 doc cap)
 * and computes accurate analytics metrics. Never crashes or freezes UI if Free Tier daily
 * quota is exceeded — transparently falls back to loaded article verifiedViews totals.
 */
export async function fetchRealAnalyticsSummary(
  articles: Article[],
  categories: Category[],
  range: AnalyticsDateRange,
  options?: { forceRefresh?: boolean }
): Promise<RealAnalyticsSummary> {
  const now = Date.now();
  const cacheFresh =
    !options?.forceRefresh &&
    cachedViewEvents !== null &&
    now - cachedViewEventsAt < EVENTS_CACHE_TTL_MS;

  if (cacheFresh && cachedViewEvents) {
    return buildSummaryFromEvents(cachedViewEvents, articles, categories, range, false);
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'articleViewEvents'), limit(MAX_EVENTS_PER_FETCH))
    );

    const events: ArticleViewEvent[] = snap.docs
      .map((d) => d.data() as ArticleViewEvent)
      .filter(
        (e) => e && typeof e.articleId === 'string' && typeof e.dateKey === 'string'
      );

    cachedViewEvents = events;
    cachedViewEventsAt = now;

    return buildSummaryFromEvents(events, articles, categories, range, false);
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      const fallbackEvents = cachedViewEvents || [];
      return buildSummaryFromEvents(
        fallbackEvents,
        articles,
        categories,
        range,
        true,
        'Firebase Free Tier की दैनिक रीड सीमा (50,000 reads/day) आज पूरी हो गई है। दैनिक इवेंट लॉग (articleViewEvents) कल स्वतः रीसेट होने पर फिर लोड होंगे — तब तक नीचे लोड किए गए लेखों का कुल सत्यापित व्यू डेटा और श्रेणीवार सारांश दिखाया जा रहा है।'
      );
    }

    // For non-quota errors (e.g. temporary offline), still return usable article-level analytics
    const fallbackEvents = cachedViewEvents || [];
    return buildSummaryFromEvents(
      fallbackEvents,
      articles,
      categories,
      range,
      true,
      'अभी लाइव इवेंट लॉग लोड नहीं हो सका। नीचे लोड किए गए लेखों से सत्यापित कुल व्यू और श्रेणीवार विवरण दिखाया जा रहा है।'
    );
  }
}
