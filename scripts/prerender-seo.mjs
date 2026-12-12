import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import {
  CANONICAL_ORIGIN,
  cleanSeoHeadline,
  fetchActiveFirestoreReporters,
  fetchEnabledFirestoreCategories,
  fetchPublishedFirestoreArticles,
  generateSitemap,
  getCanonicalArticleSlug,
  loadDistrictsMeta,
  loadSeedCatalog,
  readFirestorePublishedSnapshot,
  toIstIsoDate,
  writeFirestorePublishedSnapshot,
} from './generate-sitemap.mjs';

const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/og-default.jpg`;
const SITE_NAME = 'MediaMintNews';
const TARGET_MAX_OG_BYTES = 195_000; // Strict <= 195 KB ceiling for fast WhatsApp Web / Desktop Chrome preview loading

const TRUST_PAGES = [
  { slug: 'about', title: 'हमारे बारे में (About Us)', desc: 'MediaMintNews महासमुंद, छत्तीसगढ़ से संचालित स्वतंत्र हिंदी डिजिटल न्यूज़ पोर्टल, संपादकीय टीम और मिशन की जानकारी।' },
  { slug: 'contact', title: 'संपर्क करें (Contact Us)', desc: 'MediaMintNews संपादकीय डेस्क, शिकायत अधिकारी (IT Rules 2021) और समाचार सुझाव के लिए आधिकारिक संपर्क विवरण।' },
  { slug: 'privacy-policy', title: 'गोपनीयता नीति (Privacy Policy)', desc: 'MediaMintNews की गोपनीयता नीति, Google AdSense, DoubleClick DART कुकीज़ और पाठक डेटा सुरक्षा विवरण।' },
  { slug: 'terms-and-conditions', title: 'नियम एवं शर्तें (Terms & Conditions)', desc: 'MediaMintNews वेबसाइट के उपयोग की शर्तें, पाठक आचार संहिता और कॉपीराइट नीति।' },
  { slug: 'terms', title: 'नियम एवं शर्तें (Terms & Conditions)', desc: 'MediaMintNews वेबसाइट के उपयोग की शर्तें और कॉपीराइट नीति।' },
  { slug: 'disclaimer', title: 'अस्वीकरण (Disclaimer)', desc: 'MediaMintNews पर प्रकाशित समाचार, राशिफल, बाहरी लिंक और कॉपीराइट फेयर-यूज़ हेतु अस्वीकरण।' },
  { slug: 'editorial-policy', title: 'संपादकीय एवं तथ्य-जांच नीति (Editorial & Fact-Check Policy)', desc: 'MediaMintNews के स्वतंत्र, निष्पक्ष और बहु-स्तरीय तथ्य-आधारित पत्रकारिता सिद्धांत।' },
  { slug: 'fact-check-policy', title: 'फैक्ट-चेक नीति (Fact-Checking Policy)', desc: 'MediaMintNews की बहु-स्तरीय तथ्य-जांच प्रक्रिया, प्राथमिक स्रोत सत्यापन और रेटिंग मानक।' },
  { slug: 'corrections-policy', title: 'सुधार नीति (Corrections Policy)', desc: 'MediaMintNews पर प्रकाशित समाचारों में तथ्यात्मक त्रुटियों के त्वरित सुधार की प्रक्रिया।' },
  { slug: 'ownership-publisher', title: 'स्वामित्व एवं प्रकाशक जानकारी (Ownership & Publisher Information)', desc: 'MediaMintNews के प्रकाशक, संपादकीय नेतृत्व, राजस्व पारदर्शिता और संपर्क विवरण।' },
  { slug: 'grievance', title: 'शिकायत निवारण (Grievance Redressal)', desc: 'MediaMintNews पर सामग्री संबंधी शिकायत निवारण हेतु आधिकारिक संपर्क विवरण।' },
  { slug: 'advertise', title: 'विज्ञापन दें (Advertise With Us)', desc: 'MediaMintNews पर विज्ञापन और ब्रांड साझेदारी के विकल्प।' },
];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeHindiSpelling(str) {
  return String(str || '').replace(/ताजा/g, 'ताज़ा');
}

function truncateAtWord(str, maxLen) {
  const clean = normalizeHindiSpelling(str).replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, Math.max(1, maxLen - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.55 ? slice.slice(0, lastSpace) : slice;
  return `${base.replace(/[.,;:|\-—]+$/, '').trim()}…`;
}

function formatPrerenderTitle(rawTitle) {
  const clean = normalizeHindiSpelling(rawTitle).replace(/\s+/g, ' ').trim();
  if (clean.length <= 60) return clean;
  const suffix = ` | ${SITE_NAME}`;
  if (clean.endsWith(suffix)) {
    const core = clean.slice(0, clean.length - suffix.length).trim();
    const maxCore = 60 - suffix.length;
    if (maxCore >= 24) {
      return `${truncateAtWord(core, maxCore)}${suffix}`;
    }
  }
  return truncateAtWord(clean, 60);
}

/**
 * Safely detects genuine ImageMagick CLI across Linux, macOS, and Windows.
 * On Windows, NEVER runs `convert` (which collides with C:\Windows\System32\convert.exe); checks `magick` only.
 */
function detectImageMagickBin() {
  const candidates = process.platform === 'win32' ? ['magick'] : ['magick', 'convert'];
  for (const bin of candidates) {
    try {
      const out = execFileSync(bin, ['-version'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      if (/ImageMagick/i.test(out)) {
        return bin;
      }
    } catch {
      // Binary not installed
    }
  }
  return null;
}

/**
 * Encodes any source image to a WhatsApp-Web-optimal 1200x630 baseline (non-progressive) sRGB JPEG
 * targeting 100-195 KB without touching or damaging original website images.
 */
function encodeBaselineOgJpeg(magickBin, inputPath, outputPath) {
  const qualities = ['74', '66', '58'];
  for (const q of qualities) {
    execFileSync(
      magickBin,
      [
        inputPath,
        '-auto-orient',
        '-colorspace',
        'sRGB',
        '-depth',
        '8',
        '-resize',
        '1200x630^',
        '-gravity',
        'center',
        '-extent',
        '1200x630',
        '-strip',
        '-interlace',
        'none',
        '-quality',
        q,
        `JPEG:${outputPath}`,
      ],
      { stdio: 'ignore' }
    );
    const stat = fs.statSync(outputPath);
    if (stat.size <= TARGET_MAX_OG_BYTES) {
      break;
    }
  }
}

function sanitizeFilename(raw) {
  return String(raw || 'article')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'article';
}

function syncPublicOgCopy(publicOgDir, filename, sourcePath) {
  try {
    if (!publicOgDir || !fs.existsSync(sourcePath)) return;
    fs.mkdirSync(publicOgDir, { recursive: true });
    const targetPath = path.join(publicOgDir, filename);
    if (!fs.existsSync(targetPath)) {
      fs.copyFileSync(sourcePath, targetPath);
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Ensures every article has a publicly accessible absolute HTTPS OG image URL (NEVER `data:image/*`!).
 * - Materializes Firestore inline `data:image/*` into static 1200x630 baseline JPEGs in `dist/og-images/{id}.jpg`
 *   (and persists a copy to `public/og-images/{id}.jpg` for Windows/offline build resilience).
 * - Converts local `/src/assets/images/*` into deduplicated 1200x630 baseline JPEGs (100-195 KB).
 * - Falls back cleanly to `https://mediamintnews.com/og-default.jpg`.
 */
function resolveAndMaterializeOgImage(
  article,
  distDir,
  ogImagesDir,
  publicOgDir,
  magickBin,
  sourceCache
) {
  const safeId = sanitizeFilename(article.id);
  const candidates = [article.socialImageUrl, article.imageUrl];

  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // 1. Inline Base64 Data URL -> materialize to static file in dist/og-images/
    const dataMatch = trimmed.match(/^data:image\/(webp|jpeg|jpg|png);base64,(.+)$/i);
    if (dataMatch) {
      try {
        const rawFmt = dataMatch[1].toLowerCase();
        const ext = rawFmt === 'png' ? 'png' : rawFmt === 'webp' ? 'webp' : 'jpg';
        const buffer = Buffer.from(dataMatch[2], 'base64');
        if (buffer.length > 0) {
          const jpgOut = path.join(ogImagesDir, `${safeId}.jpg`);

          // Reuse pre-built 1200x630 baseline JPEG copied from public/og-images/ if ImageMagick isn't installed (e.g., Windows)
          if (!magickBin && fs.existsSync(jpgOut)) {
            return {
              url: `${CANONICAL_ORIGIN}/og-images/${safeId}.jpg`,
              mimeType: 'image/jpeg',
              width: '1200',
              height: '630',
            };
          }

          const tmpFile = path.join(ogImagesDir, `${safeId}-raw.${ext}`);
          fs.writeFileSync(tmpFile, buffer);

          if (magickBin) {
            try {
              encodeBaselineOgJpeg(magickBin, tmpFile, jpgOut);
              if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
              syncPublicOgCopy(publicOgDir, `${safeId}.jpg`, jpgOut);
              return {
                url: `${CANONICAL_ORIGIN}/og-images/${safeId}.jpg`,
                mimeType: 'image/jpeg',
                width: '1200',
                height: '630',
              };
            } catch {
              // Keep raw JPEG/PNG if ImageMagick fails on this payload
            }
          }

          // Without ImageMagick: JPEG and PNG are broadly supported by WhatsApp Web; avoid emitting WebP OG thumbnails
          if (ext === 'jpg' || ext === 'png') {
            const finalName = `${safeId}.${ext}`;
            const finalPath = path.join(ogImagesDir, finalName);
            if (tmpFile !== finalPath) {
              fs.renameSync(tmpFile, finalPath);
            }
            syncPublicOgCopy(publicOgDir, finalName, finalPath);
            return {
              url: `${CANONICAL_ORIGIN}/og-images/${finalName}`,
              mimeType: ext === 'png' ? 'image/png' : 'image/jpeg',
              width: '1200',
              height: '630',
            };
          }

          // Clean up temporary WebP file and fall through to next candidate / default OG JPEG
          if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
        }
      } catch {
        // Fall through to next candidate / default OG image
      }
      continue;
    }

    // 2. Root-relative local asset path (e.g. /og-images/foo.jpg or /src/assets/images/foo.jpg)
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      const localPath = path.join(distDir, trimmed.replace(/^\/+/, ''));
      if (fs.existsSync(localPath)) {
        // Already an optimized /og-images/*.jpg asset
        if (trimmed.startsWith('/og-images/') && /\.(jpe?g|png)$/i.test(trimmed)) {
          return {
            url: `${CANONICAL_ORIGIN}${trimmed}`,
            mimeType: trimmed.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg',
            width: '1200',
            height: '630',
          };
        }

        const base = sanitizeFilename(path.basename(trimmed, path.extname(trimmed)));
        const outName = `src-${base}.jpg`;
        const outPath = path.join(ogImagesDir, outName);

        if (sourceCache.has(trimmed)) {
          return sourceCache.get(trimmed);
        }

        // Reuse pre-built 1200x630 baseline sRGB JPEG copied from public/og-images/ (works on Windows without ImageMagick)
        if (fs.existsSync(outPath)) {
          const result = {
            url: `${CANONICAL_ORIGIN}/og-images/${outName}`,
            mimeType: 'image/jpeg',
            width: '1200',
            height: '630',
          };
          sourceCache.set(trimmed, result);
          return result;
        }

        if (magickBin) {
          try {
            encodeBaselineOgJpeg(magickBin, localPath, outPath);
            syncPublicOgCopy(publicOgDir, outName, outPath);
            const result = {
              url: `${CANONICAL_ORIGIN}/og-images/${outName}`,
              mimeType: 'image/jpeg',
              width: '1200',
              height: '630',
            };
            sourceCache.set(trimmed, result);
            return result;
          } catch {
            // Fall back to direct static asset URL
          }
        }

        const lower = trimmed.toLowerCase();
        if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png')) {
          return {
            url: `${CANONICAL_ORIGIN}${trimmed}`,
            mimeType: lower.endsWith('.png') ? 'image/png' : 'image/jpeg',
            width: '1200',
            height: '630',
          };
        }
      }
      continue;
    }

    // 3. External public HTTPS image URL
    if (trimmed.startsWith('https://')) {
      const lower = trimmed.toLowerCase().split('?')[0];
      return {
        url: trimmed,
        mimeType: lower.endsWith('.png') ? 'image/png' : 'image/jpeg',
        width: '1200',
        height: '630',
      };
    }
  }

  return {
    url: DEFAULT_OG_IMAGE,
    mimeType: 'image/jpeg',
    width: '1200',
    height: '630',
  };
}

/**
 * Generates clean, server-readable HTML for a prerendered route while preserving all Vite React SPA assets:
 * - Keeps `<meta charset="UTF-8">` and `<meta name="viewport">` first in `<head>`.
 * - Places ALL Open Graph & Twitter Card tags immediately after viewport (within the first ~2 KB of the HTTP body)
 *   so WhatsApp Web / Desktop Chrome, WhatsApp Mobile, Facebook, X, and Telegram read them cleanly on the first chunk.
 * - Guarantees strictly ONE set of Open Graph / Twitter / canonical tags and ZERO homepage metadata leakage.
 * - Places JSON-LD structured data at the very end of `<head>` (just before `</head>`).
 */
function buildRouteHtml(baseHtml, meta) {
  const {
    title,
    ogTitle,
    description,
    canonicalUrl,
    ogType = 'website',
    ogImage,
    ogImageAlt,
    publishedTime,
    modifiedTime,
    section,
    noIndex = false,
    robotsOverride,
    extraHeadTags = [],
    prerenderedBodyHtml = '',
    jsonLdObjects = [],
  } = meta;

  const safeTitle = escapeHtml(formatPrerenderTitle(title));
  const safeOgTitle = escapeHtml(normalizeHindiSpelling(ogTitle || title));
  const safeDesc = escapeHtml(truncateAtWord(description, 155));
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeImgUrl = escapeHtml(ogImage.url);
  const safeImgType = escapeHtml(ogImage.mimeType);
  const safeImgAlt = escapeHtml(normalizeHindiSpelling(ogImageAlt || ogTitle || title));
  const robotsValue =
    robotsOverride ||
    (noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');

  const metaHeadBlock = [
    `<title>${safeTitle}</title>`,
    `    <meta name="description" content="${safeDesc}" />`,
    `    <meta name="robots" content="${robotsValue}" />`,
    `    <link rel="canonical" href="${safeCanonical}" />`,
    ...extraHeadTags.map((tag) => `    ${tag}`),
    `    <link rel="image_src" href="${safeImgUrl}" />`,
    `    <meta property="og:site_name" content="${SITE_NAME}" />`,
    `    <meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `    <meta property="og:locale" content="hi_IN" />`,
    `    <meta property="og:title" content="${safeOgTitle}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
    `    <meta property="og:url" content="${safeCanonical}" />`,
    `    <meta property="og:image" content="${safeImgUrl}" />`,
    `    <meta property="og:image:url" content="${safeImgUrl}" />`,
    `    <meta property="og:image:secure_url" content="${safeImgUrl}" />`,
    `    <meta property="og:image:type" content="${safeImgType}" />`,
    `    <meta property="og:image:width" content="${escapeHtml(ogImage.width)}" />`,
    `    <meta property="og:image:height" content="${escapeHtml(ogImage.height)}" />`,
    `    <meta property="og:image:alt" content="${safeImgAlt}" />`,
    publishedTime ? `    <meta property="article:published_time" content="${escapeHtml(publishedTime)}" />` : '',
    modifiedTime ? `    <meta property="article:modified_time" content="${escapeHtml(modifiedTime)}" />` : '',
    section ? `    <meta property="article:section" content="${escapeHtml(section)}" />` : '',
    `    <meta name="twitter:card" content="summary_large_image" />`,
    `    <meta name="twitter:title" content="${safeOgTitle}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
    `    <meta name="twitter:image" content="${safeImgUrl}" />`,
    `    <meta name="twitter:image:alt" content="${safeImgAlt}" />`,
    `    <meta itemprop="name" content="${safeOgTitle}" />`,
    `    <meta itemprop="description" content="${safeDesc}" />`,
    `    <meta itemprop="image" content="${safeImgUrl}" />`,
  ]
    .filter(Boolean)
    .join('\n');

  const jsonLdBlock = jsonLdObjects
    .map(
      (obj, idx) =>
        `    <script type="application/ld+json" data-mmn-ld="prerender-${idx}">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`
    )
    .join('\n');

  // Strip ALL existing default title, description, robots, canonical, image_src, itemprop, og:*, twitter:*, article:*, ld+json, and section comments
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta\s+name="(description|robots|twitter:[^"]+)"[^>]*\/?>\s*/gi, '')
    .replace(/<meta\s+itemprop="[^"]+"[^>]*\/?>\s*/gi, '')
    .replace(/<meta\s+property="(og:[^"]+|article:[^"]+)"[^>]*\/?>\s*/gi, '')
    .replace(/<link\s+rel="(canonical|image_src)"[^>]*\/?>\s*/gi, '')
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>\s*/gi, '')
    .replace(/<!--\s*(Open Graph|Twitter|Structured Data)[^>]*-->\s*/gi, '');

  // Inject compact OG/Twitter metadata right after viewport so <meta charset="UTF-8"> stays first
  if (/<meta\s+name="viewport"[^>]*\/?>/i.test(html)) {
    html = html.replace(/(<meta\s+name="viewport"[^>]*\/?>)/i, `$1\n    ${metaHeadBlock}`);
  } else if (/<meta\s+charset="UTF-8"[^>]*\/?>/i.test(html)) {
    html = html.replace(/(<meta\s+charset="UTF-8"[^>]*\/?>)/i, `$1\n    ${metaHeadBlock}`);
  } else {
    html = html.replace(/<head>/i, `<head>\n    <meta charset="UTF-8" />\n    ${metaHeadBlock}`);
  }

  // Place JSON-LD cleanly at the end of <head> so crawlers never have to scan past large JSON blocks to find og:* tags
  if (jsonLdBlock) {
    html = html.replace(/<\/head>/i, `${jsonLdBlock}\n  </head>`);
  }

  // Inject visible semantic HTML fallback inside #root for prerendered subpages (React replaces it seamlessly on mount)
  if (prerenderedBodyHtml) {
    html = html.replace(
      /<div id="root"><\/div>/i,
      `<div id="root">${prerenderedBodyHtml}</div>`
    );
  }

  return html;
}

export async function prerenderSeo(distDir, rootDir = process.cwd()) {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    console.warn('[prerender-seo] dist/index.html not found; skipping pre-render.');
    return;
  }

  const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const magickBin = detectImageMagickBin();
  const ogImagesDir = path.join(distDir, 'og-images');
  const publicOgDir = path.join(rootDir, 'public', 'og-images');
  const newsDir = path.join(distDir, 'news');
  const categoryDir = path.join(distDir, 'category');
  const districtDir = path.join(distDir, 'district');
  const authorDir = path.join(distDir, 'author');
  const adminDir = path.join(distDir, 'admin');
  fs.mkdirSync(ogImagesDir, { recursive: true });
  fs.mkdirSync(newsDir, { recursive: true });
  fs.mkdirSync(categoryDir, { recursive: true });
  fs.mkdirSync(districtDir, { recursive: true });
  fs.mkdirSync(authorDir, { recursive: true });
  fs.mkdirSync(adminDir, { recursive: true });

  // Fetch live published articles, enabled categories & active reporters from Firestore (single source of truth when reachable).
  // If Firestore Spark daily read quota hits 429 or build is offline, merge last Firestore snapshot + seedCatalog.
  const [fsArtRes, fsCatRes, fsRepRes] = await Promise.all([
    fetchPublishedFirestoreArticles(rootDir),
    fetchEnabledFirestoreCategories(rootDir),
    fetchActiveFirestoreReporters(rootDir),
  ]);

  if (fsArtRes.quotaExceeded) {
    const consoleUrl =
      fsArtRes.projectId && fsArtRes.databaseId
        ? `https://console.firebase.google.com/project/${fsArtRes.projectId}/firestore/databases/${fsArtRes.databaseId}/data?openUpgradeDialog=true`
        : 'https://firebase.google.com/pricing#cloud-firestore';
    console.warn(
      `[prerender-seo] Firestore daily free-tier read quota exceeded (HTTP 429). Quota resets daily. Using last snapshot + local catalog fallback. Details: ${consoleUrl}`
    );
  }

  let seedCatalog = null;
  const getSeed = async () => {
    if (!seedCatalog) seedCatalog = await loadSeedCatalog(rootDir);
    return seedCatalog;
  };

  let rawArticles;
  if (fsArtRes.ok && fsArtRes.articles.length > 0) {
    // Live Firestore is authoritative: excludes deleted/unpublished docs while including any new seed catalog articles not yet synced
    const seedPublished = (await getSeed()).articles.filter(
      (a) => a && a.status === 'published' && a.deleted !== true
    );
    const liveIds = new Set(fsArtRes.articles.map((a) => a.id));
    rawArticles = [
      ...fsArtRes.articles,
      ...seedPublished.filter(
        (s) =>
          !liveIds.has(s.id) &&
          (s.id === 'cg-mahasamund-javed-chauhan-district-congress-general-secretary' ||
            s.id.startsWith('fresh-4h-') ||
            s.id.startsWith('nov30-') ||
            s.id.startsWith('nov30p2-') ||
            s.id.startsWith('dprcg-nov30-') ||
            s.id.startsWith('dec01-') ||
            /^dec(0[2-9]|1[0-2])-/.test(s.id))
      ),
    ];
  } else {
    const snapshotArticles = readFirestorePublishedSnapshot(rootDir);
    const seedPublished = (await getSeed()).articles.filter(
      (a) => a && a.status === 'published' && a.deleted !== true
    );
    const byId = new Map();
    for (const s of seedPublished) byId.set(s.id, s);
    for (const c of snapshotArticles) byId.set(c.id, c);
    rawArticles = Array.from(byId.values());
  }

  const seedCategories = (await getSeed()).categories.filter((c) => c && c.enabled !== false);
  const categories =
    fsCatRes.ok && fsCatRes.categories.length > 0
      ? (() => {
          const merged = [...fsCatRes.categories];
          const slugs = new Set(merged.map((c) => c.slug));
          for (const sc of seedCategories) {
            if (!slugs.has(sc.slug)) {
              merged.push(sc);
              slugs.add(sc.slug);
            }
          }
          return merged.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
        })()
      : seedCategories;

  const reporters =
    fsRepRes.ok && fsRepRes.reporters.length > 0
      ? fsRepRes.reporters
      : (await getSeed()).reporters.filter((r) => r && r.active !== false);

  const publishedArticles = [...rawArticles]
    .filter((a) => a && a.id && a.status === 'published' && a.deleted !== true && a.isDemo !== true)
    .sort(
      (a, b) =>
        new Date(b.publishedAt || b.createdAt || 0).getTime() -
        new Date(a.publishedAt || a.createdAt || 0).getTime()
    );
  const catNameBySlug = new Map(categories.map((c) => [c.slug, c.nameHi || c.slug]));

  const sourceCache = new Map();
  const resolvedOgById = new Map();
  const defaultOgObj = {
    url: DEFAULT_OG_IMAGE,
    mimeType: 'image/jpeg',
    width: '1200',
    height: '630',
  };

  // 1. Pre-render every published article at canonical dist/news/{slug}.html (+ legacy ID redirect shell when id !== slug)
  let articleCount = 0;
  let legacyRedirectCount = 0;
  const canonicalSlugsWritten = new Set();
  const legacyRedirectsToWrite = [];

  for (const article of publishedArticles) {
    const safeId = String(article.id).trim();
    const canonicalSlug = getCanonicalArticleSlug(article);
    if (!canonicalSlug || canonicalSlug.includes('/') || canonicalSlug.includes('..')) continue;

    const canonicalUrl = `${CANONICAL_ORIGIN}/news/${encodeURIComponent(canonicalSlug)}`;
    const cleanHeadline = cleanSeoHeadline(article.title) || String(article.title || '').trim();
    const rawTitle = cleanSeoHeadline(article.seoTitle || article.title) || cleanHeadline;
    const title = rawTitle.toLowerCase().includes(SITE_NAME.toLowerCase())
      ? rawTitle
      : `${rawTitle} | ${SITE_NAME}`;
    const description =
      article.seoDescription ||
      article.subheadline ||
      article.summary ||
      `${cleanHeadline} — ${SITE_NAME} पर पूरी खबर पढ़ें।`;
    const categorySlug = article.category || 'chhattisgarh';
    const categoryUrl = `${CANONICAL_ORIGIN}/category/${encodeURIComponent(categorySlug)}`;
    const section = catNameBySlug.get(categorySlug) || categorySlug || 'समाचार';
    const ogImage = resolveAndMaterializeOgImage(
      article,
      distDir,
      ogImagesDir,
      publicOgDir,
      magickBin,
      sourceCache
    );
    resolvedOgById.set(safeId, ogImage.url);

    const paragraphs = Array.isArray(article.content)
      ? article.content
          .map((p) => String(p || '').replace(/^[#>\s•-]+/, '').trim())
          .filter(Boolean)
      : [description];
    const articleBody = paragraphs.join('\n\n');
    const wordCount = articleBody.split(/\s+/).filter(Boolean).length;
    const authorName = article.authorName || 'संपादकीय डेस्क, महासमुंद';
    const datePublished = toIstIsoDate(article.publishedAt || article.createdAt);
    const dateModified = toIstIsoDate(article.updatedAt || article.publishedAt || article.createdAt);

    const authorIdSlug = String(article.authorId || '').trim() || 'editorial-desk';
    const authorUrl = `${CANONICAL_ORIGIN}/author/${encodeURIComponent(authorIdSlug)}`;

    const newsArticleLd = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      headline: cleanHeadline,
      description: truncateAtWord(description, 155),
      articleBody,
      wordCount,
      keywords:
        Array.isArray(article.tags) && article.tags.length > 0
          ? article.tags.join(', ')
          : undefined,
      image: [ogImage.url],
      datePublished,
      dateModified,
      inLanguage: 'hi-IN',
      articleSection: section,
      author: {
        '@type': 'Person',
        name: authorName,
        url: authorUrl,
      },
      publisher: {
        '@type': 'Organization',
        name: SITE_NAME,
        url: `${CANONICAL_ORIGIN}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${CANONICAL_ORIGIN}/pwa-512x512.png`,
          width: 512,
          height: 512,
        },
      },
    };

    const breadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'होम', item: `${CANONICAL_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: section, item: categoryUrl },
        { '@type': 'ListItem', position: 3, name: cleanHeadline, item: canonicalUrl },
      ],
    };

    const relatedForArticle = publishedArticles
      .filter((r) => r.id !== article.id && r.category === categorySlug)
      .slice(0, 4);
    const relatedHtml = relatedForArticle.length
      ? `<section aria-label="संबंधित खबरें"><h2>यह भी पढ़ें — संबंधित खबरें</h2><ul>${relatedForArticle
          .map((r) => {
            const rs = getCanonicalArticleSlug(r);
            return `<li><a href="/news/${escapeHtml(encodeURIComponent(rs))}">${escapeHtml(cleanSeoHeadline(r.title))}</a></li>`;
          })
          .join('')}</ul></section>`
      : '';

    const prerenderedBodyHtml = [
      `<main style="max-width:820px;margin:0 auto;padding:24px;font-family:sans-serif;color:#0D1B3E;">`,
      `<nav aria-label="Breadcrumb"><a href="/">होम</a> &rsaquo; <a href="/category/${escapeHtml(encodeURIComponent(categorySlug))}">${escapeHtml(section)}</a></nav>`,
      `<article>`,
      `<h1>${escapeHtml(cleanHeadline)}</h1>`,
      article.subheadline ? `<p>${escapeHtml(article.subheadline)}</p>` : '',
      `<p><small><a href="/author/${escapeHtml(encodeURIComponent(authorIdSlug))}">${escapeHtml(authorName)}</a> · ${escapeHtml(article.location || 'छत्तीसगढ़')} · ${escapeHtml(datePublished)}</small></p>`,
      ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
      `</article>`,
      relatedHtml,
      `<footer style="margin-top:32px;font-size:13px;"><a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/privacy-policy">Privacy Policy</a> · <a href="/disclaimer">Disclaimer</a> · <a href="/terms-and-conditions">Terms</a> · <a href="/editorial-policy">Editorial Policy</a></footer>`,
      `</main>`,
    ]
      .filter(Boolean)
      .join('');

    const html = buildRouteHtml(baseHtml, {
      title,
      ogTitle: cleanHeadline,
      description,
      canonicalUrl,
      ogType: 'article',
      ogImage,
      ogImageAlt: cleanHeadline,
      publishedTime: datePublished,
      modifiedTime: dateModified,
      section,
      prerenderedBodyHtml,
      jsonLdObjects: [newsArticleLd, breadcrumbLd],
    });

    fs.writeFileSync(path.join(newsDir, `${canonicalSlug}.html`), html, 'utf8');
    canonicalSlugsWritten.add(canonicalSlug);
    articleCount += 1;

    if (
      safeId &&
      safeId !== canonicalSlug &&
      !safeId.includes('/') &&
      !safeId.includes('..')
    ) {
      legacyRedirectsToWrite.push({
        safeId,
        canonicalSlug,
        canonicalUrl,
        title,
        articleTitle: cleanHeadline,
        description,
        ogImage,
      });
    }
  }

  for (const item of legacyRedirectsToWrite) {
    if (canonicalSlugsWritten.has(item.safeId)) continue;
    const redirectHtml = buildRouteHtml(baseHtml, {
      title: item.title,
      ogTitle: item.articleTitle,
      description: item.description,
      canonicalUrl: item.canonicalUrl,
      ogType: 'article',
      ogImage: item.ogImage,
      ogImageAlt: item.articleTitle,
      robotsOverride: 'noindex, follow',
      extraHeadTags: [
        `<meta http-equiv="refresh" content="0;url=/news/${encodeURIComponent(item.canonicalSlug)}" />`,
      ],
      prerenderedBodyHtml: `<main style="max-width:720px;margin:40px auto;padding:20px;font-family:sans-serif;"><h1>${escapeHtml(item.articleTitle)}</h1><p><a href="/news/${escapeHtml(encodeURIComponent(item.canonicalSlug))}">पूरा समाचार पढ़ें</a></p></main>`,
      jsonLdObjects: [],
    });
    fs.writeFileSync(path.join(newsDir, `${item.safeId}.html`), redirectHtml, 'utf8');
    legacyRedirectCount += 1;
  }

  // Persist public-only Firestore snapshot when live fetch succeeded so future builds stay resilient
  if (fsArtRes.ok && fsArtRes.articles.length > 0) {
    writeFirestorePublishedSnapshot(rootDir, fsArtRes.articles, resolvedOgById);
  }

  // 2. Pre-render public category pages at dist/category/{slug}.html
  let categoryCount = 0;
  for (const cat of categories) {
    const slug = String(cat.slug || '').trim();
    if (!slug || slug.includes('/') || slug.includes('..')) continue;

    const canonicalUrl = `${CANONICAL_ORIGIN}/category/${encodeURIComponent(slug)}`;
    const title = `${cat.nameHi} समाचार | ${SITE_NAME}`;
    const description =
      cat.description || `${SITE_NAME} पर ${cat.nameHi} की ताज़ा और विश्वसनीय हिंदी खबरें पढ़ें।`;

    const collectionLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: 'hi-IN',
    };

    const catBreadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'होम', item: `${CANONICAL_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: cat.nameHi || slug, item: canonicalUrl },
      ],
    };

    const catArticles = publishedArticles.filter((a) => a.category === slug).slice(0, 12);
    const catLinksHtml = catArticles
      .map((art) => {
        const s = getCanonicalArticleSlug(art);
        return `<li><a href="/news/${escapeHtml(encodeURIComponent(s))}">${escapeHtml(cleanSeoHeadline(art.title))}</a></li>`;
      })
      .join('');
    const catBodyHtml = `<main style="max-width:860px;margin:0 auto;padding:24px;font-family:sans-serif;color:#0D1B3E;"><nav aria-label="Breadcrumb"><a href="/">होम</a> &rsaquo; <span>${escapeHtml(cat.nameHi || slug)}</span></nav><h1>${escapeHtml(cat.nameHi || slug)} समाचार</h1><p>${escapeHtml(description)}</p>${catLinksHtml ? `<ul>${catLinksHtml}</ul>` : ''}<footer style="margin-top:32px;font-size:13px;"><a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/privacy-policy">Privacy Policy</a> · <a href="/editorial-policy">Editorial Policy</a></footer></main>`;

    const html = buildRouteHtml(baseHtml, {
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: title,
      prerenderedBodyHtml: catBodyHtml,
      jsonLdObjects: [collectionLd, catBreadcrumbLd],
    });

    fs.writeFileSync(path.join(categoryDir, `${slug}.html`), html, 'utf8');
    categoryCount += 1;
  }

  // 2b. Pre-render all 33 Chhattisgarh district pages at dist/district/{slug}.html
  const { districts, matchesDistrict } = await loadDistrictsMeta(rootDir);
  let districtCount = 0;
  let indexableDistrictCount = 0;
  for (const dist of districts) {
    const slug = String(dist?.slug || '').trim();
    if (!slug || slug.includes('/') || slug.includes('..')) continue;

    const matchingArticles = publishedArticles.filter((a) => matchesDistrict(a, dist));
    const hasContent = matchingArticles.length > 0;
    if (hasContent) indexableDistrictCount += 1;

    const canonicalUrl = `${CANONICAL_ORIGIN}/district/${encodeURIComponent(slug)}`;
    const title = `${dist.nameHi} समाचार (${dist.nameEn} District News) | ${SITE_NAME}`;
    const description = `${dist.nameHi} (${dist.divisionHi}, छत्तीसगढ़) की ताज़ा जिला खबरें, प्रशासन, स्थानीय राजनीति, शिक्षा, स्वास्थ्य, कृषि और जनसमस्या समाचार — ${SITE_NAME} पर।`;

    const collectionLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: 'hi-IN',
    };

    const distBreadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'होम', item: `${CANONICAL_ORIGIN}/` },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'छत्तीसगढ़',
          item: `${CANONICAL_ORIGIN}/category/chhattisgarh`,
        },
        { '@type': 'ListItem', position: 3, name: dist.nameHi, item: canonicalUrl },
      ],
    };

    const sampleLinks = matchingArticles
      .slice(0, 8)
      .map((art) => {
        const s = getCanonicalArticleSlug(art);
        return `<li><a href="/news/${escapeHtml(encodeURIComponent(s))}">${escapeHtml(art.title)}</a></li>`;
      })
      .join('');

    const districtBodyHtml = `<main style="max-width:860px;margin:0 auto;padding:24px;font-family:sans-serif;color:#0D1B3E;"><header><a href="/">MediaMintNews</a> · <a href="/category/chhattisgarh">छत्तीसगढ़</a></header><h1>${escapeHtml(dist.nameHi)} जिला समाचार (${escapeHtml(dist.nameEn)})</h1><p>${escapeHtml(description)}</p>${sampleLinks ? `<ul>${sampleLinks}</ul>` : '<p>इस जिले की सत्यापित खबरें संपादकीय डेस्क द्वारा अपडेट की जा रही हैं।</p>'}</main>`;

    const html = buildRouteHtml(baseHtml, {
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: title,
      robotsOverride: hasContent
        ? 'index, follow, max-image-preview:large'
        : 'noindex, follow',
      prerenderedBodyHtml: districtBodyHtml,
      jsonLdObjects: [collectionLd, distBreadcrumbLd],
    });

    fs.writeFileSync(path.join(districtDir, `${slug}.html`), html, 'utf8');
    districtCount += 1;
  }

  // 3. Pre-render public /video hub page at dist/video.html
  {
    const videoUrl = `${CANONICAL_ORIGIN}/video`;
    const videoTitle = `वीडियो समाचार एवं ग्राउंड रिपोर्ट | ${SITE_NAME}`;
    const videoDesc = `${SITE_NAME} पर छत्तीसगढ़ और देश की ताज़ा वीडियो खबरें, बुलेटिन और ग्राउंड रिपोर्ट देखें।`;

    const videoHtml = buildRouteHtml(baseHtml, {
      title: videoTitle,
      description: videoDesc,
      canonicalUrl: videoUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: videoTitle,
      jsonLdObjects: [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: videoTitle,
          description: videoDesc,
          url: videoUrl,
          inLanguage: 'hi-IN',
        },
      ],
    });
    fs.writeFileSync(path.join(distDir, 'video.html'), videoHtml, 'utf8');
  }

  // 3b. Pre-render public /rashifal daily horoscope page at dist/rashifal.html
  {
    const rashifalUrl = `${CANONICAL_ORIGIN}/rashifal`;
    const rashifalTitle = `आज का दैनिक राशिफल (मेष से मीन) | ${SITE_NAME}`;
    const rashifalDesc = `${SITE_NAME} पर मेष से मीन तक सभी 12 राशियों का आज का दैनिक राशिफल — करियर, आर्थिक स्थिति, परिवार, स्वास्थ्य, शुभ रंग, शुभ अंक और उपाय पढ़ें।`;
    const rashifalBodyHtml = `<main style="max-width:860px;margin:0 auto;padding:24px;font-family:sans-serif;color:#0D1B3E;"><header><a href="/">MediaMintNews</a></header><h1>${escapeHtml(rashifalTitle)}</h1><p>${escapeHtml(rashifalDesc)}</p><p>राशियाँ: मेष, वृषभ, मिथुन, कर्क, सिंह, कन्या, तुला, वृश्चिक, धनु, मकर, कुंभ, मीन। प्रतिदिन भारतीय समयानुसार (IST) स्वतः अपडेट।</p></main>`;

    const rashifalHtml = buildRouteHtml(baseHtml, {
      title: rashifalTitle,
      description: rashifalDesc,
      canonicalUrl: rashifalUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: rashifalTitle,
      prerenderedBodyHtml: rashifalBodyHtml,
      jsonLdObjects: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: rashifalTitle,
          description: rashifalDesc,
          url: rashifalUrl,
          inLanguage: 'hi-IN',
        },
      ],
    });
    fs.writeFileSync(path.join(distDir, 'rashifal.html'), rashifalHtml, 'utf8');
  }

  // 4. Pre-render public institutional / trust pages at dist/{slug}.html with visible semantic HTML
  for (const tp of TRUST_PAGES) {
    const canonicalUrl = `${CANONICAL_ORIGIN}/${tp.slug}`;
    const title = `${tp.title} | ${SITE_NAME}`;
    const trustBodyHtml = `<main style="max-width:820px;margin:0 auto;padding:24px;font-family:sans-serif;color:#0D1B3E;"><header><a href="/">MediaMintNews</a></header><h1>${escapeHtml(tp.title)}</h1><p>${escapeHtml(tp.desc)}</p><p>MediaMintNews — स्वतंत्र, निष्पक्ष और तथ्य-आधारित हिंदी डिजिटल न्यूज़ पोर्टल (छत्तीसगढ़ एवं भारत)।</p><nav><a href="/about">About Us</a> · <a href="/contact">Contact Us</a> · <a href="/privacy-policy">Privacy Policy</a> · <a href="/terms">Terms</a> · <a href="/disclaimer">Disclaimer</a> · <a href="/editorial-policy">Editorial Policy</a> · <a href="/fact-check-policy">Fact-Check Policy</a> · <a href="/corrections-policy">Corrections Policy</a> · <a href="/ownership-publisher">Ownership &amp; Publisher</a></nav></main>`;
    const html = buildRouteHtml(baseHtml, {
      title,
      description: tp.desc,
      canonicalUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: title,
      prerenderedBodyHtml: trustBodyHtml,
      jsonLdObjects: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: title,
          description: tp.desc,
          url: canonicalUrl,
          inLanguage: 'hi-IN',
        },
      ],
    });
    fs.writeFileSync(path.join(distDir, `${tp.slug}.html`), html, 'utf8');
  }

  // 4b. Pre-render verified author/reporter profile pages at dist/author/{id}.html (including default editorial-desk)
  const reportersWithFallback = reporters.some((r) => r.id === 'editorial-desk')
    ? reporters
    : [
        ...reporters,
        {
          id: 'editorial-desk',
          name: 'संपादकीय डेस्क, महासमुंद',
          designation: 'संपादकीय डेस्क, MediaMintNews',
          location: 'महासमुंद, छत्तीसगढ़',
          bio: 'MediaMintNews संपादकीय डेस्क छत्तीसगढ़ के सभी 33 जिलों, राष्ट्रीय नीतियों, प्रशासन, शिक्षा, खेल और जनहित से जुड़े समाचारों की तथ्य-आधारित और निष्पक्ष रिपोर्टिंग के लिए समर्पित है।',
          verified: true,
          active: true,
        },
      ];
  let authorCount = 0;
  for (const rep of reportersWithFallback) {
    const repId = String(rep.id || '').trim();
    if (!repId || repId.includes('/') || repId.includes('..')) continue;
    const canonicalUrl = `${CANONICAL_ORIGIN}/author/${encodeURIComponent(repId)}`;
    const title = `${rep.name} | ${SITE_NAME}`;
    const description =
      rep.bio ||
      `${SITE_NAME} के सत्यापित पत्रकार ${rep.name} (${rep.location || 'छत्तीसगढ़'}) की नवीनतम समाचार रिपोर्ट्स पढ़ें।`;
    const personProfileLd = {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      url: canonicalUrl,
      name: title,
      mainEntity: {
        '@type': 'Person',
        name: rep.name,
        jobTitle: rep.designation || 'संवाददाता',
        description,
        url: canonicalUrl,
        worksFor: {
          '@type': 'NewsMediaOrganization',
          name: SITE_NAME,
          url: `${CANONICAL_ORIGIN}/`,
        },
      },
    };
    const authorBreadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'होम', item: `${CANONICAL_ORIGIN}/` },
        { '@type': 'ListItem', position: 2, name: rep.name, item: canonicalUrl },
      ],
    };
    const repArticles = publishedArticles
      .filter(
        (a) =>
          a.authorId === repId ||
          a.authorName === rep.name ||
          (repId === 'editorial-desk' && (!a.authorId || a.authorId === 'editorial-desk'))
      )
      .slice(0, 12);
    const repLinksHtml = repArticles
      .map((art) => {
        const s = getCanonicalArticleSlug(art);
        return `<li><a href="/news/${escapeHtml(encodeURIComponent(s))}">${escapeHtml(cleanSeoHeadline(art.title))}</a></li>`;
      })
      .join('');
    const authorBodyHtml = `<main style="max-width:860px;margin:0 auto;padding:24px;font-family:sans-serif;color:#0D1B3E;"><nav aria-label="Breadcrumb"><a href="/">होम</a> &rsaquo; <span>लेखक</span> &rsaquo; <span>${escapeHtml(rep.name)}</span></nav><h1>${escapeHtml(rep.name)}</h1><p>${escapeHtml(rep.designation || 'संवाददाता')} · ${escapeHtml(rep.location || 'छत्तीसगढ़')}</p><p>${escapeHtml(description)}</p>${repLinksHtml ? `<ul>${repLinksHtml}</ul>` : ''}</main>`;

    const html = buildRouteHtml(baseHtml, {
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: title,
      prerenderedBodyHtml: authorBodyHtml,
      jsonLdObjects: [personProfileLd, authorBreadcrumbLd],
    });
    fs.writeFileSync(path.join(authorDir, `${repId}.html`), html, 'utf8');
    authorCount += 1;
  }

  // 5. Pre-render non-indexable admin, utility & custom 404 shells so crawlers NEVER see homepage canonical or index,follow on /admin, /login, /search, /bookmarks, /404
  const nonIndexableRoutes = [
    { file: path.join(distDir, 'admin.html'), path: '/admin', title: `Admin CMS | ${SITE_NAME}`, desc: `${SITE_NAME} Admin Content Management System` },
    { file: path.join(adminDir, 'login.html'), path: '/admin/login', title: `Admin Login | ${SITE_NAME}`, desc: `${SITE_NAME} Admin Login` },
    { file: path.join(distDir, 'login.html'), path: '/login', title: `Login | ${SITE_NAME}`, desc: `${SITE_NAME} Login` },
    { file: path.join(distDir, 'search.html'), path: '/search', title: `खोजें | ${SITE_NAME}`, desc: `${SITE_NAME} समाचार खोज` },
    { file: path.join(distDir, 'bookmarks.html'), path: '/bookmarks', title: `सेव खबरें | ${SITE_NAME}`, desc: `${SITE_NAME} सेव की गई खबरें` },
  ];
  for (const nr of nonIndexableRoutes) {
    const html = buildRouteHtml(baseHtml, {
      title: nr.title,
      description: nr.desc,
      canonicalUrl: `${CANONICAL_ORIGIN}${nr.path}`,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: nr.title,
      noIndex: true,
      jsonLdObjects: [],
    });
    fs.writeFileSync(nr.file, html, 'utf8');
  }

  // Custom 404 HTML shell linking to home and top categories
  {
    const notFoundBody = `<main style="max-width:760px;margin:0 auto;padding:32px;font-family:sans-serif;color:#0D1B3E;"><h1>404 — पृष्ठ नहीं मिला</h1><p>क्षमा करें, आप जिस समाचार या पृष्ठ की तलाश कर रहे हैं वह उपलब्ध नहीं है।</p><nav><a href="/">होमपेज पर जाएँ</a> · <a href="/category/chhattisgarh">छत्तीसगढ़</a> · <a href="/category/desh">देश</a> · <a href="/category/duniya">दुनिया</a> · <a href="/category/rajneeti">राजनीति</a> · <a href="/category/khel">खेल</a> · <a href="/category/business">व्यापार</a></nav></main>`;
    const notFoundHtml = buildRouteHtml(baseHtml, {
      title: `पृष्ठ नहीं मिला (404) | ${SITE_NAME}`,
      description: `${SITE_NAME} पर यह पृष्ठ उपलब्ध नहीं है। होमपेज और प्रमुख श्रेणियों पर जाएँ।`,
      canonicalUrl: `${CANONICAL_ORIGIN}/404`,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: `404 | ${SITE_NAME}`,
      robotsOverride: 'noindex, follow',
      prerenderedBodyHtml: notFoundBody,
      jsonLdObjects: [],
    });
    fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8');
  }

  // Note: dist/index.html is intentionally NEVER modified or overwritten — it remains the pristine Vite React SPA HTML!

  // 6. Generate valid XML sitemap & Google News sitemap into both public/ and dist/
  const sitemapRes = await generateSitemap({
    rootDir,
    distDir,
    articles: publishedArticles,
    categories,
    reporters,
    firestoreReachable: fsArtRes.ok && fsArtRes.articles.length > 0,
  });

  console.log(
    `[prerender-seo] Pre-rendered ${articleCount} canonical articles (${legacyRedirectCount} legacy ID redirects, ${
      fsArtRes.ok ? fsArtRes.articles.length : 0
    } live from Firestore), ${categoryCount} categories, ${districtCount} districts (${indexableDistrictCount} indexable), ${authorCount} authors, /video, ${
      TRUST_PAGES.length
    } trust pages, 4 noindex admin/utility shells, sitemap.xml (${sitemapRes.urlCount} URLs), and news-sitemap.xml (${sitemapRes.newsUrlCount} URLs within 48h, source=${sitemapRes.source}).`
  );
}

// Allow standalone CLI execution: `node scripts/prerender-seo.mjs`
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const rootDir = process.cwd();
  const distDir = path.join(rootDir, 'dist');
  prerenderSeo(distDir, rootDir).catch((err) => {
    console.error('[prerender-seo] Failed:', err);
    process.exitCode = 1;
  });
}
