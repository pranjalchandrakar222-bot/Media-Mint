import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { build as esbuild } from 'esbuild';

export const CANONICAL_ORIGIN = 'https://mediamintnews.com';

export const PUBLIC_TRUST_SLUGS = [
  'about',
  'contact',
  'privacy-policy',
  'terms-and-conditions',
  'disclaimer',
  'editorial-policy',
  'fact-check-policy',
  'corrections-policy',
  'ownership-publisher',
  'grievance',
  'advertise',
];

const CORE_LEGAL_PRIORITY_SLUGS = new Set([
  'about',
  'contact',
  'privacy-policy',
  'terms-and-conditions',
  'disclaimer',
  'editorial-policy',
]);

export function cleanSeoHeadline(title) {
  return String(title || '')
    .replace(
      /^(?:\s*(?:DPR\s*(?:छत्तीसगढ़|छत्तीसगढ़|CG|Chhattisgarh)|PIB\s*(?:दिल्ली|इंडिया|India|रायपुर)?|प्रेस\s*विज्ञप्ति)\s*[:：\-–—|]+\s*)+/i,
      ''
    )
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeUrlSlug(raw) {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function getCanonicalArticleSlug(article) {
  if (!article) return '';
  const slug = normalizeUrlSlug(article.slug || '');
  if (slug && !slug.includes('/') && !slug.includes('..')) {
    return slug;
  }
  const fallbackId = String(article.id || '').trim();
  if (fallbackId && !fallbackId.includes('/') && !fallbackId.includes('..')) {
    return fallbackId;
  }
  return '';
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function validateXmlDocument(xml, expectedRootTag, label) {
  if (typeof xml !== 'string' || !xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    throw new Error(`[generate-sitemap] Invalid XML declaration in ${label}`);
  }
  const openRe = new RegExp(`<${expectedRootTag}\\b[^>]*>`);
  const closeRe = new RegExp(`</${expectedRootTag}>\\s*$`);
  if (!openRe.test(xml) || !closeRe.test(xml)) {
    throw new Error(`[generate-sitemap] Missing balanced <${expectedRootTag}> root element in ${label}`);
  }
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(xml)) {
    throw new Error(`[generate-sitemap] Unescaped ampersand found in ${label}`);
  }
  return true;
}

export function toIstIsoDate(value, fallbackMs = Date.now()) {
  let ms = typeof value === 'number' ? value : NaN;
  if (typeof value === 'string' && value.trim()) {
    ms = Date.parse(value);
  }
  if (Number.isNaN(ms)) {
    ms = fallbackMs;
  }
  // Format as strict ISO 8601 in Asia/Kolkata (+05:30): YYYY-MM-DDTHH:mm:ss+05:30
  const istMs = ms + 330 * 60 * 1000;
  const d = new Date(istMs);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(
    d.getUTCHours()
  )}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}+05:30`;
}

function fromFirestoreValue(val) {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function docToObject(doc) {
  if (!doc || !doc.fields) return null;
  const obj = {};
  for (const [k, v] of Object.entries(doc.fields)) {
    obj[k] = fromFirestoreValue(v);
  }
  if (!obj.id && typeof doc.name === 'string') {
    obj.id = doc.name.split('/').pop();
  }
  return obj;
}

function readFirebaseConfig(rootDir) {
  const configPath = path.join(rootDir, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) return null;
  const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (!cfg.projectId || !cfg.firestoreDatabaseId) return null;
  return cfg;
}

const SNAPSHOT_REL_PATH = path.join('scripts', '.firestore-published-cache.json');

/**
 * Reads the last known public-only Firestore published-article snapshot (used ONLY when Firestore
 * returns HTTP 429 Spark daily quota exceeded or is temporarily unreachable during a build).
 */
export function readFirestorePublishedSnapshot(rootDir) {
  try {
    const filePath = path.join(rootDir, SNAPSHOT_REL_PATH);
    if (!fs.existsSync(filePath)) return [];
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!Array.isArray(parsed?.articles)) return [];
    return parsed.articles.filter(
      (a) => a && typeof a.id === 'string' && a.status === 'published' && a.deleted !== true
    );
  } catch {
    return [];
  }
}

/**
 * Saves a lightweight, public-only snapshot of live published Firestore articles (no credentials,
 * no private fields, no raw base64 blobs) so subsequent builds remain resilient if Spark read quota hits 429.
 */
export function writeFirestorePublishedSnapshot(rootDir, articles, resolvedOgById) {
  try {
    const compact = articles
      .filter((a) => a && typeof a.id === 'string' && a.status === 'published' && a.deleted !== true)
      .map((a) => {
        const ogUrl = resolvedOgById?.get(a.id);
        const safeImg =
          typeof ogUrl === 'string' && ogUrl.startsWith(`${CANONICAL_ORIGIN}/`)
            ? ogUrl.slice(CANONICAL_ORIGIN.length)
            : typeof a.imageUrl === 'string' && !a.imageUrl.startsWith('data:')
            ? a.imageUrl
            : undefined;
        return {
          id: a.id,
          slug: a.slug || a.id,
          title: a.title,
          subheadline: a.subheadline || '',
          summary: a.summary || '',
          seoTitle: a.seoTitle || '',
          seoDescription: a.seoDescription || '',
          category: a.category || 'chhattisgarh',
          authorName: a.authorName || 'MediaMintNews ब्यूरो',
          tags: Array.isArray(a.tags) ? a.tags.slice(0, 10) : [],
          imageUrl: safeImg,
          socialImageUrl: safeImg,
          isFeatured: Boolean(a.isFeatured),
          status: 'published',
          publishedAt: a.publishedAt || a.createdAt || new Date().toISOString(),
          updatedAt: a.updatedAt || a.publishedAt || a.createdAt || new Date().toISOString(),
        };
      });
    const filePath = path.join(rootDir, SNAPSHOT_REL_PATH);
    fs.writeFileSync(
      filePath,
      JSON.stringify({ updatedAt: new Date().toISOString(), articles: compact }, null, 2),
      'utf8'
    );
  } catch {
    // Non-fatal cache write failure
  }
}

/**
 * Fetches publicly readable published articles (`status == 'published'`) from Firestore REST API.
 * Uses only the public projectId + firestoreDatabaseId from firebase-applet-config.json (no private keys).
 * Returns `{ ok, articles, status, quotaExceeded, projectId, databaseId }`.
 */
export async function fetchPublishedFirestoreArticles(rootDir) {
  const cfg = readFirebaseConfig(rootDir);
  if (!cfg) {
    return { ok: false, articles: [], status: 0, quotaExceeded: false };
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents:runQuery`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'articles' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            limit: 2000,
          },
        }),
      });
      if (!res.ok) {
        const bodyText = await res.text().catch(() => '');
        const quotaExceeded =
          res.status === 429 || /Quota exceeded|RESOURCE_EXHAUSTED/i.test(bodyText);
        return {
          ok: false,
          articles: [],
          status: res.status,
          quotaExceeded,
          projectId: cfg.projectId,
          databaseId: cfg.firestoreDatabaseId,
        };
      }
      const rows = await res.json();
      if (!Array.isArray(rows)) {
        return {
          ok: false,
          articles: [],
          status: res.status,
          quotaExceeded: false,
          projectId: cfg.projectId,
          databaseId: cfg.firestoreDatabaseId,
        };
      }

      const articles = rows
        .map((row) => docToObject(row.document))
        .filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            item.id.trim().length > 0 &&
            typeof item.title === 'string' &&
            item.title.trim().length > 0 &&
            item.status === 'published' &&
            item.deleted !== true
        );
      return {
        ok: true,
        articles,
        status: res.status,
        quotaExceeded: false,
        projectId: cfg.projectId,
        databaseId: cfg.firestoreDatabaseId,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return {
      ok: false,
      articles: [],
      status: 0,
      quotaExceeded: false,
      projectId: cfg.projectId,
      databaseId: cfg.firestoreDatabaseId,
    };
  }
}

/**
 * Fetches publicly readable enabled categories (`enabled == true`) from Firestore REST API.
 */
export async function fetchEnabledFirestoreCategories(rootDir) {
  try {
    const cfg = readFirebaseConfig(rootDir);
    if (!cfg) return { ok: false, categories: [] };

    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents:runQuery`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'categories' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'enabled' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
            limit: 100,
          },
        }),
      });
      if (!res.ok) return { ok: false, categories: [] };
      const rows = await res.json();
      if (!Array.isArray(rows)) return { ok: false, categories: [] };

      const categories = rows
        .map((row) => docToObject(row.document))
        .filter((c) => c && typeof c.slug === 'string' && c.slug.trim() && c.enabled !== false)
        .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

      return { ok: true, categories };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { ok: false, categories: [] };
  }
}

/**
 * Fetches publicly readable active reporters (`active == true`) from Firestore REST API.
 */
export async function fetchActiveFirestoreReporters(rootDir) {
  try {
    const cfg = readFirebaseConfig(rootDir);
    if (!cfg) return { ok: false, reporters: [] };

    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents:runQuery`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'reporters' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'active' },
                op: 'EQUAL',
                value: { booleanValue: true },
              },
            },
            limit: 100,
          },
        }),
      });
      if (!res.ok) return { ok: false, reporters: [] };
      const rows = await res.json();
      if (!Array.isArray(rows)) return { ok: false, reporters: [] };

      const reporters = rows
        .map((row) => docToObject(row.document))
        .filter((r) => r && typeof r.id === 'string' && r.id.trim() && r.active !== false);

      return { ok: true, reporters };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { ok: false, reporters: [] };
  }
}

/**
 * Loads DEFAULT_CATEGORIES, DEFAULT_ARTICLES & DEFAULT_REPORTERS from seedCatalog.ts strictly as an offline fallback
 * when Firestore cannot be reached at build time.
 */
export async function loadSeedCatalog(rootDir) {
  const entry = path.join(rootDir, 'src/data/seedCatalog.ts');
  if (!fs.existsSync(entry)) return { articles: [], categories: [], reporters: [] };

  const tmpOut = path.join(rootDir, 'node_modules/.cache/mmn-seed-catalog.mjs');
  fs.mkdirSync(path.dirname(tmpOut), { recursive: true });

  await esbuild({
    entryPoints: [entry],
    outfile: tmpOut,
    bundle: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
  });

  const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);
  return {
    articles: Array.isArray(mod.DEFAULT_ARTICLES) ? mod.DEFAULT_ARTICLES : [],
    categories: Array.isArray(mod.DEFAULT_CATEGORIES) ? mod.DEFAULT_CATEGORIES : [],
    reporters: Array.isArray(mod.DEFAULT_REPORTERS) ? mod.DEFAULT_REPORTERS : [],
  };
}

/**
 * Loads all 33 Chhattisgarh district metadata records and matching helper from src/data/cgDistrictsMeta.ts.
 */
export async function loadDistrictsMeta(rootDir) {
  const entry = path.join(rootDir, 'src/data/cgDistrictsMeta.ts');
  if (!fs.existsSync(entry)) return { districts: [], matchesDistrict: () => false };

  const tmpOut = path.join(rootDir, 'node_modules/.cache/mmn-districts-meta.mjs');
  fs.mkdirSync(path.dirname(tmpOut), { recursive: true });

  await esbuild({
    entryPoints: [entry],
    outfile: tmpOut,
    bundle: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
  });

  const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);
  return {
    districts: Array.isArray(mod.CG_DISTRICTS_META) ? mod.CG_DISTRICTS_META : [],
    matchesDistrict:
      typeof mod.matchesDistrict === 'function' ? mod.matchesDistrict : () => false,
  };
}

/**
 * Builds valid W3C XML sitemap with strict filtering against private/admin/non-canonical URLs.
 */
export function buildSitemapXml(entries) {
  const seen = new Set();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    if (!entry || typeof entry.loc !== 'string') continue;
    const loc = entry.loc.trim();
    if (!loc.startsWith(`${CANONICAL_ORIGIN}/`)) continue;
    if (seen.has(loc)) continue;
    // Hard safety guard: never emit /admin, /login, /api, /search, /bookmarks, or draft/private URLs
    if (/\/(admin|login|api|search|bookmarks)(\/|$)/i.test(loc)) continue;
    seen.add(loc);

    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    if (entry.lastmod) {
      lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    }
    if (entry.changefreq) {
      lines.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
    }
    if (entry.priority) {
      lines.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
    }
    lines.push('  </url>');
  }

  lines.push('</urlset>');
  return `${lines.join('\n')}\n`;
}

/**
 * Builds a W3C Sitemap Index XML when total canonical URLs exceed 1,000.
 */
export function buildSitemapIndexXml(sitemapLocs, lastmod) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];
  for (const loc of sitemapLocs) {
    lines.push('  <sitemap>');
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    if (lastmod) {
      lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
    }
    lines.push('  </sitemap>');
  }
  lines.push('</sitemapindex>');
  return `${lines.join('\n')}\n`;
}

/**
 * Builds valid RSS 2.0 XML feed (`/feed.xml`) of the latest 50 published non-demo articles.
 */
export function buildRssFeedXml(articles, nowMs = Date.now()) {
  const seen = new Set();
  const lastBuildDate = new Date(nowMs).toUTCString();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>MediaMintNews — छत्तीसगढ़, देश और दुनिया की ताज़ा हिंदी खबरें</title>',
    `    <link>${CANONICAL_ORIGIN}/</link>`,
    '    <description>छत्तीसगढ़ के सभी 33 जिलों, देश और दुनिया की ताज़ा, विश्वसनीय और तथ्य-आधारित हिंदी खबरें — MediaMintNews।</description>',
    '    <language>hi</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${CANONICAL_ORIGIN}/feed.xml" rel="self" type="application/rss+xml" />`,
  ];

  let count = 0;
  for (const article of articles) {
    if (
      !article ||
      typeof article.id !== 'string' ||
      !article.id.trim() ||
      article.status !== 'published' ||
      article.deleted === true ||
      article.isDemo === true
    ) {
      continue;
    }
    const canonicalSlug = getCanonicalArticleSlug(article);
    if (!canonicalSlug) continue;
    const link = `${CANONICAL_ORIGIN}/news/${encodeURIComponent(canonicalSlug)}`;
    if (seen.has(link)) continue;
    seen.add(link);

    const title = cleanSeoHeadline(article.title);
    if (!title) continue;
    const desc = String(article.seoDescription || article.summary || article.subheadline || title)
      .replace(/ताजा/g, 'ताज़ा')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 300);
    const pubMs = Date.parse(article.publishedAt || article.createdAt || '');
    const pubDate = Number.isNaN(pubMs) ? lastBuildDate : new Date(pubMs).toUTCString();

    lines.push('    <item>');
    lines.push(`      <title>${escapeXml(title)}</title>`);
    lines.push(`      <link>${escapeXml(link)}</link>`);
    lines.push(`      <guid isPermaLink="true">${escapeXml(link)}</guid>`);
    lines.push(`      <pubDate>${escapeXml(pubDate)}</pubDate>`);
    if (article.category) {
      lines.push(`      <category>${escapeXml(article.category)}</category>`);
    }
    lines.push(`      <description>${escapeXml(desc)}</description>`);
    lines.push('    </item>');
    count += 1;
    if (count >= 50) break;
  }

  lines.push('  </channel>');
  lines.push('</rss>');
  return { xml: `${lines.join('\n')}\n`, count };
}

/**
 * Builds valid Google News XML Sitemap strictly containing published articles from the last 48 hours.
 */
export function buildNewsSitemapXml(articles, nowMs = Date.now()) {
  const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;
  const seen = new Set();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">',
  ];

  let count = 0;
  for (const article of articles) {
    if (
      !article ||
      typeof article.id !== 'string' ||
      !article.id.trim() ||
      article.id.includes('/') ||
      article.id.includes('..') ||
      article.status !== 'published' ||
      article.deleted === true ||
      article.isDemo === true
    ) {
      continue;
    }
    const pubRaw = article.publishedAt || article.createdAt || '';
    const pubMs = Date.parse(pubRaw);
    if (Number.isNaN(pubMs)) continue;
    // Strict Google News 48-hour eligibility window (and never future-dated)
    if (nowMs - pubMs > FORTY_EIGHT_HOURS_MS || pubMs > nowMs + 5 * 60 * 1000) {
      continue;
    }

    const canonicalSlug = getCanonicalArticleSlug(article);
    if (!canonicalSlug) continue;
    const loc = `${CANONICAL_ORIGIN}/news/${encodeURIComponent(canonicalSlug)}`;
    if (seen.has(loc)) continue;
    seen.add(loc);

    const pubIso = toIstIsoDate(pubMs, nowMs);
    const cleanTitle = cleanSeoHeadline(article.title);
    if (!cleanTitle) continue;

    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(loc)}</loc>`);
    lines.push('    <news:news>');
    lines.push('      <news:publication>');
    lines.push('        <news:name>MediaMintNews</news:name>');
    lines.push('        <news:language>hi</news:language>');
    lines.push('      </news:publication>');
    lines.push(`      <news:publication_date>${escapeXml(pubIso)}</news:publication_date>`);
    lines.push(`      <news:title>${escapeXml(cleanTitle)}</news:title>`);
    lines.push('    </news:news>');
    lines.push('  </url>');
    count += 1;
    if (count >= 1000) break; // Google News Sitemap limit is 1,000 URLs
  }

  lines.push('</urlset>');
  return { xml: `${lines.join('\n')}\n`, count };
}

/**
 * Generates public/sitemap.xml, public/news-sitemap.xml and (when distDir exists) dist/ copies.
 * Uses live Firestore exclusively when reachable so deleted/drafted articles are never re-added.
 */
export async function generateSitemap({
  rootDir = process.cwd(),
  distDir = path.join(rootDir, 'dist'),
  articles: preloadedArticles,
  categories: preloadedCategories,
  reporters: preloadedReporters,
  firestoreReachable,
} = {}) {
  const nowMs = Date.now();
  const nowIso = toIstIsoDate(nowMs, nowMs);
  let publishedArticles = preloadedArticles;
  let enabledCategories = preloadedCategories;
  let activeReporters = preloadedReporters;
  let sourceLabel = 'firestore-live';
  let seedCache = null;
  const getSeed = async () => {
    if (!seedCache) seedCache = await loadSeedCatalog(rootDir);
    return seedCache;
  };

  if (
    !Array.isArray(publishedArticles) ||
    !Array.isArray(enabledCategories) ||
    !Array.isArray(activeReporters)
  ) {
    const [fsArtRes, fsCatRes, fsRepRes] = await Promise.all([
      Array.isArray(publishedArticles)
        ? Promise.resolve({ ok: true, articles: publishedArticles })
        : fetchPublishedFirestoreArticles(rootDir),
      Array.isArray(enabledCategories)
        ? Promise.resolve({ ok: true, categories: enabledCategories })
        : fetchEnabledFirestoreCategories(rootDir),
      Array.isArray(activeReporters)
        ? Promise.resolve({ ok: true, reporters: activeReporters })
        : fetchActiveFirestoreReporters(rootDir),
    ]);

    if (!Array.isArray(publishedArticles)) {
      if (fsArtRes.ok && fsArtRes.articles.length > 0) {
        const seed = await getSeed();
        const liveIds = new Set(fsArtRes.articles.map((a) => a.id));
        const unsyncedSeed = seed.articles.filter(
          (s) =>
            s &&
            s.status === 'published' &&
            s.deleted !== true &&
            !liveIds.has(s.id) &&
            (s.id.startsWith('dec01-') || /^dec(0[2-9]|1[0-2])-/.test(s.id))
        );
        publishedArticles = [...fsArtRes.articles, ...unsyncedSeed];
        sourceLabel = 'firestore-live';
      } else {
        const seed = await getSeed();
        const snapshot = readFirestorePublishedSnapshot(rootDir);
        const byId = new Map();
        for (const s of seed.articles.filter((a) => a && a.status === 'published' && a.deleted !== true)) {
          byId.set(s.id, s);
        }
        for (const c of snapshot) {
          byId.set(c.id, c);
        }
        publishedArticles = Array.from(byId.values());
        sourceLabel = snapshot.length > 0 ? 'snapshot+catalog-fallback' : 'offline-catalog-fallback';
        console.warn(
          `[generate-sitemap] WARNING: Live Firestore unreachable (status=${fsArtRes.status || 'network-error'}${
            fsArtRes.quotaExceeded ? ', Spark quota exceeded' : ''
          }). Using ${sourceLabel} (${publishedArticles.length} articles). Re-run build when Firestore is reachable to sync newly published articles.`
        );
      }
    }

    if (!Array.isArray(enabledCategories)) {
      if (fsCatRes.ok && fsCatRes.categories.length > 0) {
        enabledCategories = fsCatRes.categories;
      } else {
        const seed = await getSeed();
        enabledCategories = seed.categories.filter((c) => c && c.enabled !== false);
      }
    }

    if (!Array.isArray(activeReporters)) {
      if (fsRepRes.ok && fsRepRes.reporters.length > 0) {
        activeReporters = fsRepRes.reporters;
      } else {
        const seed = await getSeed();
        activeReporters = seed.reporters.filter((r) => r && r.active !== false);
      }
    }
  } else if (firestoreReachable === false) {
    sourceLabel = 'offline-catalog-fallback';
  }

  const sortedArticles = [...publishedArticles]
    .filter(
      (a) =>
        a &&
        typeof a.id === 'string' &&
        a.id.trim() &&
        !a.id.includes('/') &&
        !a.id.includes('..') &&
        a.status === 'published' &&
        a.deleted !== true &&
        a.isDemo !== true
    )
    .sort((a, b) => {
      const bMs = Date.parse(b.publishedAt || b.createdAt || '') || 0;
      const aMs = Date.parse(a.publishedAt || a.createdAt || '') || 0;
      return bMs - aMs;
    });

  const entries = [
    {
      loc: `${CANONICAL_ORIGIN}/`,
      lastmod: nowIso,
      changefreq: 'hourly',
      priority: '1.0',
    },
    {
      loc: `${CANONICAL_ORIGIN}/video`,
      lastmod: nowIso,
      changefreq: 'daily',
      priority: '0.8',
    },
    {
      loc: `${CANONICAL_ORIGIN}/rashifal`,
      lastmod: nowIso,
      changefreq: 'daily',
      priority: '0.85',
    },
  ];

  // Ensure new Part 1 categories (dpr-news, apradh, krishi) are always included even if Firestore categories predate them
  {
    const seed = await getSeed();
    const existingSlugs = new Set(enabledCategories.map((c) => c?.slug));
    for (const defCat of seed.categories.filter((c) => c && c.enabled !== false)) {
      if (!existingSlugs.has(defCat.slug)) {
        enabledCategories = [...enabledCategories, defCat];
        existingSlugs.add(defCat.slug);
      }
    }
  }

  for (const cat of enabledCategories) {
    const slug = String(cat?.slug || '').trim();
    if (!slug || slug.includes('/') || slug.includes('..')) continue;
    entries.push({
      loc: `${CANONICAL_ORIGIN}/category/${encodeURIComponent(slug)}`,
      lastmod: nowIso,
      changefreq: 'hourly',
      priority: '0.85',
    });
  }

  // Emit indexable Chhattisgarh district pages (/district/{slug}) that have >= 1 published article
  const { districts, matchesDistrict } = await loadDistrictsMeta(rootDir);
  let districtUrlCount = 0;
  for (const dist of districts) {
    if (!dist?.slug) continue;
    const hasArticles = sortedArticles.some((art) => matchesDistrict(art, dist));
    if (!hasArticles) continue;
    entries.push({
      loc: `${CANONICAL_ORIGIN}/district/${encodeURIComponent(dist.slug)}`,
      lastmod: nowIso,
      changefreq: 'daily',
      priority: '0.8',
    });
    districtUrlCount += 1;
  }

  const emittedAuthorIds = new Set();
  for (const rep of activeReporters) {
    const repId = String(rep?.id || '').trim();
    if (!repId || repId.includes('/') || repId.includes('..')) continue;
    emittedAuthorIds.add(repId);
    entries.push({
      loc: `${CANONICAL_ORIGIN}/author/${encodeURIComponent(repId)}`,
      lastmod: nowIso,
      changefreq: 'weekly',
      priority: '0.6',
    });
  }
  if (!emittedAuthorIds.has('editorial-desk')) {
    entries.push({
      loc: `${CANONICAL_ORIGIN}/author/editorial-desk`,
      lastmod: nowIso,
      changefreq: 'weekly',
      priority: '0.6',
    });
  }

  for (const article of sortedArticles) {
    const canonicalSlug = getCanonicalArticleSlug(article);
    if (!canonicalSlug) continue;
    entries.push({
      loc: `${CANONICAL_ORIGIN}/news/${encodeURIComponent(canonicalSlug)}`,
      lastmod: toIstIsoDate(article.updatedAt || article.publishedAt || article.createdAt, nowMs),
      changefreq: 'daily',
      priority: '0.9',
    });
  }

  for (const slug of PUBLIC_TRUST_SLUGS) {
    entries.push({
      loc: `${CANONICAL_ORIGIN}/${slug}`,
      lastmod: nowIso,
      changefreq: 'monthly',
      priority: CORE_LEGAL_PRIORITY_SLUGS.has(slug) ? '0.8' : '0.6',
    });
  }

  // Auto-split into a W3C Sitemap Index + child sitemaps if URL count exceeds 1,000
  const SITEMAP_CHUNK_LIMIT = 1000;
  let xml = '';
  const childSitemaps = [];
  if (entries.length > SITEMAP_CHUNK_LIMIT) {
    const childLocs = [];
    for (let i = 0; i < entries.length; i += SITEMAP_CHUNK_LIMIT) {
      const idx = Math.floor(i / SITEMAP_CHUNK_LIMIT) + 1;
      const fileName = `sitemap-${idx}.xml`;
      const chunkXml = buildSitemapXml(entries.slice(i, i + SITEMAP_CHUNK_LIMIT));
      childSitemaps.push({ fileName, xml: chunkXml });
      childLocs.push(`${CANONICAL_ORIGIN}/${fileName}`);
    }
    xml = buildSitemapIndexXml(childLocs, nowIso);
  } else {
    xml = buildSitemapXml(entries);
  }

  const newsSitemap = buildNewsSitemapXml(sortedArticles, nowMs);
  const rssFeed = buildRssFeedXml(sortedArticles, nowMs);

  validateXmlDocument(xml, childSitemaps.length > 0 ? 'sitemapindex' : 'urlset', 'sitemap.xml');
  for (const child of childSitemaps) {
    validateXmlDocument(child.xml, 'urlset', child.fileName);
  }
  validateXmlDocument(newsSitemap.xml, 'urlset', 'news-sitemap.xml');
  validateXmlDocument(rssFeed.xml, 'rss', 'feed.xml');

  const writeTargets = [path.join(rootDir, 'public'), distDir].filter(
    (dir) => dir && fs.existsSync(dir)
  );
  for (const targetDir of writeTargets) {
    fs.writeFileSync(path.join(targetDir, 'sitemap.xml'), xml, 'utf8');
    fs.writeFileSync(path.join(targetDir, 'news-sitemap.xml'), newsSitemap.xml, 'utf8');
    fs.writeFileSync(path.join(targetDir, 'feed.xml'), rssFeed.xml, 'utf8');
    for (const child of childSitemaps) {
      fs.writeFileSync(path.join(targetDir, child.fileName), child.xml, 'utf8');
    }
  }

  return {
    xml,
    newsXml: newsSitemap.xml,
    rssXml: rssFeed.xml,
    rssItemCount: rssFeed.count,
    urlCount: entries.length,
    newsUrlCount: newsSitemap.count,
    articleCount: sortedArticles.length,
    categoryCount: enabledCategories.length,
    districtUrlCount,
    authorCount: activeReporters.length,
    splitSitemaps: childSitemaps.length,
    source: sourceLabel,
  };
}

// Standalone CLI execution: `node scripts/generate-sitemap.mjs`
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const rootDir = process.cwd();
  const distDir = path.join(rootDir, 'dist');
  generateSitemap({ rootDir, distDir })
    .then((res) => {
      console.log(
        `[generate-sitemap] Generated sitemap.xml (${res.urlCount} URLs: ${res.articleCount} published articles, ${res.categoryCount} categories, ${res.authorCount} authors), news-sitemap.xml (${res.newsUrlCount} URLs within 48h), and feed.xml (${res.rssItemCount} RSS items, source=${res.source}).`
      );
    })
    .catch((err) => {
      console.error('[generate-sitemap] Failed:', err);
      process.exitCode = 1;
    });
}
