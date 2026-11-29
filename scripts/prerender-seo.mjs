import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { build as esbuild } from 'esbuild';

const CANONICAL_ORIGIN = 'https://mediamintnews.com';
const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/og-default.jpg`;
const SITE_NAME = 'MediaMintNews';

const TRUST_PAGES = [
  { slug: 'about', title: 'हमारे बारे में (About Us)', desc: 'MediaMintNews हिंदी डिजिटल न्यूज़ पोर्टल, संपादकीय टीम और मिशन के बारे में जानकारी।' },
  { slug: 'contact', title: 'संपर्क करें (Contact Us)', desc: 'MediaMintNews संपादकीय डेस्क से समाचार सुझाव, प्रेस विज्ञप्ति और विज्ञापन के लिए संपर्क करें।' },
  { slug: 'privacy-policy', title: 'गोपनीयता नीति (Privacy Policy)', desc: 'MediaMintNews की गोपनीयता नीति, कुकीज़ और पाठक डेटा सुरक्षा विवरण।' },
  { slug: 'terms', title: 'नियम एवं शर्तें (Terms & Conditions)', desc: 'MediaMintNews वेबसाइट के उपयोग की शर्तें और कॉपीराइट नीति।' },
  { slug: 'disclaimer', title: 'अस्वीकरण (Disclaimer)', desc: 'MediaMintNews पर प्रकाशित समाचार, विश्लेषण और सूचनाओं के लिए अस्वीकरण।' },
  { slug: 'editorial-policy', title: 'संपादकीय नीति (Editorial Policy)', desc: 'MediaMintNews के स्वतंत्र, निष्पक्ष और तथ्य-आधारित पत्रकारिता सिद्धांत।' },
  { slug: 'corrections-policy', title: 'सुधार नीति (Corrections Policy)', desc: 'MediaMintNews पर प्रकाशित समाचारों में तथ्यात्मक त्रुटियों के त्वरित सुधार की प्रक्रिया।' },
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

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function hasImageMagickConvert() {
  try {
    execFileSync('convert', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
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

/**
 * Fetches live published articles from Firestore REST API (read-only public query, zero secrets).
 * Gracefully returns [] if offline or unreachable during local builds.
 */
async function fetchPublishedFirestoreArticles(rootDir) {
  try {
    const configPath = path.join(rootDir, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return [];
    const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    if (!cfg.projectId || !cfg.firestoreDatabaseId) return [];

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
            from: [{ collectionId: 'articles' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            limit: 500,
          },
        }),
      });
      if (!res.ok) return [];
      const rows = await res.json();
      if (!Array.isArray(rows)) return [];
      return rows
        .map((row) => docToObject(row.document))
        .filter((item) => item && item.id && item.title && item.status === 'published');
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return [];
  }
}

/**
 * Loads static seed catalog (`DEFAULT_ARTICLES` & `DEFAULT_CATEGORIES`) cleanly via esbuild
 * so build-time pre-rendering works even offline or before Firestore is populated.
 */
async function loadSeedCatalog(rootDir) {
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

function sanitizeFilename(raw) {
  return String(raw || 'article')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'article';
}

/**
 * Ensures every article has a public HTTPS OG image URL (NEVER a base64 `data:` URI!).
 * - Materializes inline `data:image/*` Base64 images into static `dist/og-images/{id}.jpg`
 * - Converts local `/src/assets/images/*` into deduplicated 1200x630 progressive JPEGs (< 160 KB)
 *   for optimal WhatsApp/Facebook compatibility when ImageMagick `convert` is available.
 * - Falls back cleanly to `https://mediamintnews.com/og-default.jpg`.
 */
function resolveAndMaterializeOgImage(article, distDir, ogImagesDir, convertAvailable, sourceCache) {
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
        const ext = dataMatch[1].toLowerCase() === 'png' ? 'png' : dataMatch[1].toLowerCase() === 'webp' ? 'webp' : 'jpg';
        const buffer = Buffer.from(dataMatch[2], 'base64');
        if (buffer.length > 0) {
          const tmpFile = path.join(ogImagesDir, `${safeId}-raw.${ext}`);
          const jpgOut = path.join(ogImagesDir, `${safeId}.jpg`);

          // If a pre-built baseline JPEG already exists in public/og-images/ and ImageMagick isn't installed (e.g. Windows), use it!
          if (!convertAvailable && fs.existsSync(jpgOut)) {
            return {
              url: `${CANONICAL_ORIGIN}/og-images/${safeId}.jpg`,
              mimeType: 'image/jpeg',
              width: '1200',
              height: '630',
            };
          }

          fs.writeFileSync(tmpFile, buffer);

          if (convertAvailable) {
            try {
              execFileSync(
                'convert',
                [
                  tmpFile,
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
                  '76',
                  `JPEG:${jpgOut}`,
                ],
                { stdio: 'ignore' }
              );
              fs.unlinkSync(tmpFile);
              return {
                url: `${CANONICAL_ORIGIN}/og-images/${safeId}.jpg`,
                mimeType: 'image/jpeg',
                width: '1200',
                height: '630',
              };
            } catch {
              // Keep raw decoded file if convert fails on this format
            }
          }

          const finalName = `${safeId}.${ext}`;
          const finalPath = path.join(ogImagesDir, finalName);
          if (tmpFile !== finalPath) {
            fs.renameSync(tmpFile, finalPath);
          }
          return {
            url: `${CANONICAL_ORIGIN}/og-images/${finalName}`,
            mimeType: ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg',
            width: '1200',
            height: '630',
          };
        }
      } catch {
        // Fall through to next candidate / default OG image
      }
      continue;
    }

    // 2. Root-relative local asset path (e.g. /src/assets/images/foo.png)
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
      const localPath = path.join(distDir, trimmed.replace(/^\/+/, ''));
      if (fs.existsSync(localPath)) {
        const base = sanitizeFilename(path.basename(trimmed, path.extname(trimmed)));
        const outName = `src-${base}.jpg`;
        const outPath = path.join(ogImagesDir, outName);

        if (sourceCache.has(trimmed)) {
          return sourceCache.get(trimmed);
        }

        // Reuse pre-built 1200x630 baseline sRGB JPEG copied from public/og-images/ (works on Windows/macOS without ImageMagick!)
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

        if (convertAvailable) {
          try {
            execFileSync(
              'convert',
              [
                localPath,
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
                '76',
                `JPEG:${outPath}`,
              ],
              { stdio: 'ignore' }
            );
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
        return {
          url: `${CANONICAL_ORIGIN}${trimmed}`,
          mimeType: lower.endsWith('.png') ? 'image/png' : lower.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
          width: '1200',
          height: '630',
        };
      }
      continue;
    }

    // 3. External public HTTPS image URL
    if (trimmed.startsWith('https://')) {
      const lower = trimmed.toLowerCase();
      return {
        url: trimmed,
        mimeType: lower.endsWith('.png') ? 'image/png' : lower.endsWith('.webp') ? 'image/webp' : 'image/jpeg',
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
 * Replaces the SEO/OG/Twitter/JSON-LD block in the base `dist/index.html`
 * while keeping `<meta charset="UTF-8">` FIRST in `<head>` (HTML5 1024-byte rule for WhatsApp/Meta crawlers)
 * and preserving all Vite JS/CSS bundle script/link tags so React SPA hydrates normally.
 */
function buildRouteHtml(baseHtml, meta) {
  const {
    title,
    ogTitle,
    description,
    canonicalUrl,
    ogType,
    ogImage,
    ogImageAlt,
    publishedTime,
    modifiedTime,
    section,
    jsonLdObjects = [],
  } = meta;

  const safeTitle = escapeHtml(title);
  const safeOgTitle = escapeHtml(ogTitle || title);
  const safeDesc = escapeHtml(description.slice(0, 200));
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeImgUrl = escapeHtml(ogImage.url);
  const safeImgType = escapeHtml(ogImage.mimeType);
  const safeImgAlt = escapeHtml(ogImageAlt || ogTitle || title);

  const injectedHead = [
    `<title>${safeTitle}</title>`,
    `    <meta name="description" content="${safeDesc}" />`,
    `    <meta name="robots" content="index, follow, max-image-preview:large" />`,
    `    <link rel="canonical" href="${safeCanonical}" />`,
    `    <link rel="image_src" href="${safeImgUrl}" />`,
    `    <meta itemprop="name" content="${safeOgTitle}" />`,
    `    <meta itemprop="description" content="${safeDesc}" />`,
    `    <meta itemprop="image" content="${safeImgUrl}" />`,
    `    <meta property="og:site_name" content="${SITE_NAME}" />`,
    `    <meta property="og:type" content="${escapeHtml(ogType)}" />`,
    `    <meta property="og:locale" content="hi_IN" />`,
    `    <meta property="og:title" content="${safeOgTitle}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
    `    <meta property="og:url" content="${safeCanonical}" />`,
    `    <meta property="og:image" content="${safeImgUrl}" />`,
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
    ...jsonLdObjects.map(
      (obj, idx) =>
        `    <script type="application/ld+json" data-mmn-ld="prerender-${idx}">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`
    ),
  ]
    .filter(Boolean)
    .join('\n');

  // Strip existing default title, description, robots, canonical, image_src, itemprop, og:*, twitter:*, article:*, and default ld+json tags
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="(description|robots|twitter:[^"]+)"[^>]*\/?>\s*/gi, '')
    .replace(/<meta\s+itemprop="[^"]+"[^>]*\/?>\s*/gi, '')
    .replace(/<meta\s+property="(og:[^"]+|article:[^"]+)"[^>]*\/?>\s*/gi, '')
    .replace(/<link\s+rel="(canonical|image_src)"[^>]*\/?>\s*/gi, '')
    .replace(/<script\s+type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>\s*/gi, '');

  // Always inject AFTER <meta name="viewport" ...> so <meta charset="UTF-8"> stays at the very top of <head>
  if (/<meta\s+name="viewport"[^>]*\/?>/i.test(html)) {
    html = html.replace(/(<meta\s+name="viewport"[^>]*\/?>)/i, `$1\n    ${injectedHead}`);
  } else if (/<meta\s+charset="UTF-8"[^>]*\/?>/i.test(html)) {
    html = html.replace(/(<meta\s+charset="UTF-8"[^>]*\/?>)/i, `$1\n    ${injectedHead}`);
  } else {
    html = html.replace(/<head>/i, `<head>\n    <meta charset="UTF-8" />\n    ${injectedHead}`);
  }
  return html;
}

function buildSitemapXml(entries) {
  const seen = new Set();
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ];

  for (const entry of entries) {
    if (!entry.loc || seen.has(entry.loc)) continue;
    // Hard safety guard: never emit /admin, /search, /bookmarks
    if (/\/(admin|search|bookmarks)(\/|$)/i.test(entry.loc)) continue;
    seen.add(entry.loc);

    lines.push('  <url>');
    lines.push(`    <loc>${escapeXml(entry.loc)}</loc>`);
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

export async function prerenderSeo(distDir, rootDir = process.cwd()) {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    console.warn('[prerender-seo] dist/index.html not found; skipping pre-render.');
    return;
  }

  const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8');
  const convertAvailable = hasImageMagickConvert();
  const ogImagesDir = path.join(distDir, 'og-images');
  const newsDir = path.join(distDir, 'news');
  const categoryDir = path.join(distDir, 'category');
  fs.mkdirSync(ogImagesDir, { recursive: true });
  fs.mkdirSync(newsDir, { recursive: true });
  fs.mkdirSync(categoryDir, { recursive: true });

  // Merge Firestore live published articles (priority) with static seed catalog published articles
  const [firestoreArticles, seedCatalog] = await Promise.all([
    fetchPublishedFirestoreArticles(rootDir),
    loadSeedCatalog(rootDir),
  ]);

  const articleMap = new Map();
  for (const art of seedCatalog.articles) {
    if (art && art.id && art.status === 'published') {
      articleMap.set(art.id, art);
    }
  }
  for (const art of firestoreArticles) {
    if (art && art.id && art.status === 'published') {
      articleMap.set(art.id, art);
    }
  }

  const publishedArticles = Array.from(articleMap.values()).sort(
    (a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
  );
  const categories = seedCatalog.categories.filter((c) => c && c.enabled !== false);
  const catNameBySlug = new Map(categories.map((c) => [c.slug, c.nameHi || c.slug]));

  const sourceCache = new Map();
  const sitemapEntries = [
    {
      loc: `${CANONICAL_ORIGIN}/`,
      lastmod: new Date().toISOString(),
      changefreq: 'hourly',
      priority: '1.0',
    },
  ];

  // 1. Pre-render every published article at dist/news/{id}.html
  let articleCount = 0;
  for (const article of publishedArticles) {
    const safeId = String(article.id).trim();
    if (!safeId || safeId.includes('/') || safeId.includes('..')) continue;

    const canonicalUrl = `${CANONICAL_ORIGIN}/news/${encodeURIComponent(safeId)}`;
    const rawTitle = (article.seoTitle || article.title || '').trim();
    const title = rawTitle.toLowerCase().includes(SITE_NAME.toLowerCase())
      ? rawTitle
      : `${rawTitle} | ${SITE_NAME}`;
    const description =
      article.seoDescription ||
      article.subheadline ||
      article.summary ||
      `${article.title} — ${SITE_NAME} पर पूरी खबर पढ़ें।`;
    const section = catNameBySlug.get(article.category) || article.category || 'समाचार';
    const ogImage = resolveAndMaterializeOgImage(
      article,
      distDir,
      ogImagesDir,
      convertAvailable,
      sourceCache
    );

    const newsArticleLd = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      headline: article.title,
      description: description.slice(0, 200),
      image: [ogImage.url],
      datePublished: article.publishedAt || new Date().toISOString(),
      dateModified: article.updatedAt || article.publishedAt || new Date().toISOString(),
      inLanguage: 'hi-IN',
      articleSection: section,
      author: {
        '@type': 'Person',
        name: article.authorName || `${SITE_NAME} ब्यूरो`,
      },
      publisher: {
        '@type': 'NewsMediaOrganization',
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
        {
          '@type': 'ListItem',
          position: 2,
          name: section,
          item: `${CANONICAL_ORIGIN}/category/${encodeURIComponent(article.category || 'chhattisgarh')}`,
        },
        { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl },
      ],
    };

    const html = buildRouteHtml(baseHtml, {
      title,
      ogTitle: article.title,
      description,
      canonicalUrl,
      ogType: 'article',
      ogImage,
      ogImageAlt: article.title,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      section,
      jsonLdObjects: [newsArticleLd, breadcrumbLd],
    });

    fs.writeFileSync(path.join(newsDir, `${safeId}.html`), html, 'utf8');
    articleCount += 1;

    sitemapEntries.push({
      loc: canonicalUrl,
      lastmod: article.updatedAt || article.publishedAt || new Date().toISOString(),
      changefreq: 'daily',
      priority: article.isFeatured ? '0.9' : '0.8',
    });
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

    const html = buildRouteHtml(baseHtml, {
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      ogImage: {
        url: DEFAULT_OG_IMAGE,
        mimeType: 'image/jpeg',
        width: '1200',
        height: '630',
      },
      ogImageAlt: title,
      jsonLdObjects: [collectionLd],
    });

    fs.writeFileSync(path.join(categoryDir, `${slug}.html`), html, 'utf8');
    categoryCount += 1;

    sitemapEntries.push({
      loc: canonicalUrl,
      lastmod: new Date().toISOString(),
      changefreq: 'hourly',
      priority: '0.85',
    });
  }

  // 3. Pre-render public institutional / trust pages at dist/{slug}.html
  for (const tp of TRUST_PAGES) {
    const canonicalUrl = `${CANONICAL_ORIGIN}/${tp.slug}`;
    const title = `${tp.title} | ${SITE_NAME}`;
    const html = buildRouteHtml(baseHtml, {
      title,
      description: tp.desc,
      canonicalUrl,
      ogType: 'website',
      ogImage: {
        url: DEFAULT_OG_IMAGE,
        mimeType: 'image/jpeg',
        width: '1200',
        height: '630',
      },
      ogImageAlt: title,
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

    sitemapEntries.push({
      loc: canonicalUrl,
      lastmod: new Date().toISOString(),
      changefreq: 'monthly',
      priority: '0.5',
    });
  }

  // 4. Write valid sitemap.xml into both dist/ and public/
  const sitemapXml = buildSitemapXml(sitemapEntries);
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
  const publicDir = path.join(rootDir, 'public');
  if (fs.existsSync(publicDir)) {
    fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemapXml, 'utf8');
  }

  console.log(
    `[prerender-seo] Pre-rendered ${articleCount} articles (${firestoreArticles.length} from Firestore), ${categoryCount} categories, ${TRUST_PAGES.length} trust pages, and sitemap.xml (${sitemapEntries.length} URLs).`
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
