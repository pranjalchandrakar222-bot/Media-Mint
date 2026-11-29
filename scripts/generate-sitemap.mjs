import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { build as esbuild } from 'esbuild';

export const CANONICAL_ORIGIN = 'https://mediamintnews.com';

export const PUBLIC_TRUST_SLUGS = [
  'about',
  'contact',
  'privacy-policy',
  'terms',
  'disclaimer',
  'editorial-policy',
  'corrections-policy',
  'grievance',
  'advertise',
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toValidIsoDate(value, fallbackIso) {
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    if (!Number.isNaN(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return fallbackIso;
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

/**
 * Fetches publicly readable published articles (`status == 'published'`) from Firestore REST API.
 * Uses only the public projectId + firestoreDatabaseId from firebase-applet-config.json (no private keys).
 * Returns `{ ok: true, articles }` when Firestore responded cleanly, or `{ ok: false, articles: [] }` if unreachable.
 */
export async function fetchPublishedFirestoreArticles(rootDir) {
  try {
    const cfg = readFirebaseConfig(rootDir);
    if (!cfg) return { ok: false, articles: [] };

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
      if (!res.ok) return { ok: false, articles: [] };
      const rows = await res.json();
      if (!Array.isArray(rows)) return { ok: false, articles: [] };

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
      return { ok: true, articles };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { ok: false, articles: [] };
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
 * Loads DEFAULT_CATEGORIES & DEFAULT_ARTICLES from seedCatalog.ts strictly as an offline fallback
 * when Firestore cannot be reached at build time.
 */
export async function loadSeedCatalog(rootDir) {
  const entry = path.join(rootDir, 'src/data/seedCatalog.ts');
  if (!fs.existsSync(entry)) return { articles: [], categories: [] };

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
    // Hard safety guard: never emit /admin, /search, /bookmarks, or draft/private URLs
    if (/\/(admin|search|bookmarks)(\/|$)/i.test(loc)) continue;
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
 * Generates public/sitemap.xml and (when distDir exists) dist/sitemap.xml from live Firestore data.
 * Uses live Firestore exclusively when reachable so deleted/drafted articles are never re-added.
 */
export async function generateSitemap({
  rootDir = process.cwd(),
  distDir = path.join(rootDir, 'dist'),
  articles: preloadedArticles,
  categories: preloadedCategories,
  firestoreReachable,
} = {}) {
  const nowIso = new Date().toISOString();
  let publishedArticles = preloadedArticles;
  let enabledCategories = preloadedCategories;
  let sourceLabel = 'firestore-live';

  if (!Array.isArray(publishedArticles) || !Array.isArray(enabledCategories)) {
    const [fsArtRes, fsCatRes] = await Promise.all([
      fetchPublishedFirestoreArticles(rootDir),
      fetchEnabledFirestoreCategories(rootDir),
    ]);

    if (fsArtRes.ok && fsArtRes.articles.length > 0) {
      publishedArticles = fsArtRes.articles;
      sourceLabel = 'firestore-live';
    } else {
      const seed = await loadSeedCatalog(rootDir);
      publishedArticles = seed.articles.filter((a) => a && a.status === 'published');
      sourceLabel = 'offline-catalog-fallback';
    }

    if (fsCatRes.ok && fsCatRes.categories.length > 0) {
      enabledCategories = fsCatRes.categories;
    } else {
      const seed = await loadSeedCatalog(rootDir);
      enabledCategories = seed.categories.filter((c) => c && c.enabled !== false);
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
        a.deleted !== true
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
  ];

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

  for (const article of sortedArticles) {
    const safeId = String(article.id).trim();
    entries.push({
      loc: `${CANONICAL_ORIGIN}/news/${encodeURIComponent(safeId)}`,
      lastmod: toValidIsoDate(article.updatedAt || article.publishedAt || article.createdAt, nowIso),
      changefreq: 'daily',
      priority: article.isFeatured ? '0.9' : '0.8',
    });
  }

  for (const slug of PUBLIC_TRUST_SLUGS) {
    entries.push({
      loc: `${CANONICAL_ORIGIN}/${slug}`,
      lastmod: nowIso,
      changefreq: 'monthly',
      priority: '0.5',
    });
  }

  const xml = buildSitemapXml(entries);
  const publicDir = path.join(rootDir, 'public');
  if (fs.existsSync(publicDir)) {
    fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), xml, 'utf8');
  }
  if (distDir && fs.existsSync(distDir)) {
    fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');
  }

  return {
    xml,
    urlCount: entries.length,
    articleCount: sortedArticles.length,
    categoryCount: enabledCategories.length,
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
        `[generate-sitemap] Generated sitemap.xml (${res.urlCount} URLs: ${res.articleCount} published articles, ${res.categoryCount} categories, source=${res.source}).`
      );
    })
    .catch((err) => {
      console.error('[generate-sitemap] Failed:', err);
      process.exitCode = 1;
    });
}
