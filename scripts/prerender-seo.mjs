import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import {
  CANONICAL_ORIGIN,
  fetchEnabledFirestoreCategories,
  fetchPublishedFirestoreArticles,
  generateSitemap,
  loadSeedCatalog,
} from './generate-sitemap.mjs';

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

function hasImageMagickConvert() {
  try {
    execFileSync('convert', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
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
    ogType = 'website',
    ogImage,
    ogImageAlt,
    publishedTime,
    modifiedTime,
    section,
    noIndex = false,
    bodyHtml = '',
    jsonLdObjects = [],
  } = meta;

  const safeTitle = escapeHtml(title);
  const safeOgTitle = escapeHtml(ogTitle || title);
  const safeDesc = escapeHtml(description.slice(0, 200));
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeImgUrl = escapeHtml(ogImage.url);
  const safeImgType = escapeHtml(ogImage.mimeType);
  const safeImgAlt = escapeHtml(ogImageAlt || ogTitle || title);
  const robotsValue = noIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large';

  const injectedHead = [
    `<title>${safeTitle}</title>`,
    `    <meta name="description" content="${safeDesc}" />`,
    `    <meta name="robots" content="${robotsValue}" />`,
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

  // Strip ALL existing default title, description, robots, canonical, image_src, itemprop, og:*, twitter:*, article:*, and default ld+json tags
  let html = baseHtml
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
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

  // Inject semantic initial HTML inside #root (cleanly replaced by React createRoot on client mount)
  if (bodyHtml && /<div id="root"><\/div>/i.test(html)) {
    html = html.replace(
      /<div id="root"><\/div>/i,
      `<div id="root">${bodyHtml}</div>`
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
  const convertAvailable = hasImageMagickConvert();
  const ogImagesDir = path.join(distDir, 'og-images');
  const newsDir = path.join(distDir, 'news');
  const categoryDir = path.join(distDir, 'category');
  const adminDir = path.join(distDir, 'admin');
  fs.mkdirSync(ogImagesDir, { recursive: true });
  fs.mkdirSync(newsDir, { recursive: true });
  fs.mkdirSync(categoryDir, { recursive: true });
  fs.mkdirSync(adminDir, { recursive: true });

  // Fetch live published articles & enabled categories from Firestore (single source of truth when reachable).
  // Only fall back to static seedCatalog if Firestore is unreachable/offline during local build.
  const [fsArtRes, fsCatRes] = await Promise.all([
    fetchPublishedFirestoreArticles(rootDir),
    fetchEnabledFirestoreCategories(rootDir),
  ]);

  let seedCatalog = null;
  const getSeed = async () => {
    if (!seedCatalog) seedCatalog = await loadSeedCatalog(rootDir);
    return seedCatalog;
  };

  const rawArticles =
    fsArtRes.ok && fsArtRes.articles.length > 0
      ? fsArtRes.articles
      : (await getSeed()).articles.filter((a) => a && a.status === 'published');

  const categories =
    fsCatRes.ok && fsCatRes.categories.length > 0
      ? fsCatRes.categories
      : (await getSeed()).categories.filter((c) => c && c.enabled !== false);

  const publishedArticles = [...rawArticles]
    .filter((a) => a && a.id && a.status === 'published' && a.deleted !== true)
    .sort(
      (a, b) =>
        new Date(b.publishedAt || b.createdAt || 0).getTime() -
        new Date(a.publishedAt || a.createdAt || 0).getTime()
    );
  const catNameBySlug = new Map(categories.map((c) => [c.slug, c.nameHi || c.slug]));

  const sourceCache = new Map();
  const defaultOgObj = {
    url: DEFAULT_OG_IMAGE,
    mimeType: 'image/jpeg',
    width: '1200',
    height: '630',
  };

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
    const categorySlug = article.category || 'chhattisgarh';
    const categoryUrl = `${CANONICAL_ORIGIN}/category/${encodeURIComponent(categorySlug)}`;
    const section = catNameBySlug.get(categorySlug) || categorySlug || 'समाचार';
    const ogImage = resolveAndMaterializeOgImage(
      article,
      distDir,
      ogImagesDir,
      convertAvailable,
      sourceCache
    );

    const paragraphs = Array.isArray(article.content)
      ? article.content
          .map((p) => String(p || '').replace(/^[#>\s•-]+/, '').trim())
          .filter(Boolean)
      : [description];
    const articleBody = paragraphs.join('\n\n');
    const wordCount = articleBody.split(/\s+/).filter(Boolean).length;
    const authorName = article.authorName || `${SITE_NAME} ब्यूरो`;
    const datePublished = article.publishedAt || article.createdAt || new Date().toISOString();
    const dateModified = article.updatedAt || datePublished;

    const newsArticleLd = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      headline: article.title,
      description: description.slice(0, 200),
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
        { '@type': 'ListItem', position: 2, name: section, item: categoryUrl },
        { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl },
      ],
    };

    const articleBodyHtml = [
      `<main style="max-width:840px;margin:0 auto;padding:24px 16px;font-family:sans-serif">`,
      `<nav aria-label="Breadcrumb"><a href="${CANONICAL_ORIGIN}/">होम</a> / <a href="${escapeHtml(categoryUrl)}">${escapeHtml(section)}</a></nav>`,
      `<article>`,
      `<h1>${escapeHtml(article.title)}</h1>`,
      article.subheadline ? `<p>${escapeHtml(article.subheadline)}</p>` : '',
      `<p><span>${escapeHtml(authorName)}</span> · <time datetime="${escapeHtml(datePublished)}">${escapeHtml(datePublished)}</time></p>`,
      `<img src="${escapeHtml(ogImage.url)}" alt="${escapeHtml(article.title)}" width="1200" height="630" style="max-width:100%;height:auto" />`,
      ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
      `</article>`,
      `</main>`,
    ]
      .filter(Boolean)
      .join('');

    const html = buildRouteHtml(baseHtml, {
      title,
      ogTitle: article.title,
      description,
      canonicalUrl,
      ogType: 'article',
      ogImage,
      ogImageAlt: article.title,
      publishedTime: datePublished,
      modifiedTime: dateModified,
      section,
      bodyHtml: articleBodyHtml,
      jsonLdObjects: [newsArticleLd, breadcrumbLd],
    });

    fs.writeFileSync(path.join(newsDir, `${safeId}.html`), html, 'utf8');
    articleCount += 1;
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

    const catArticles = publishedArticles
      .filter((a) => a.category === slug)
      .slice(0, 20);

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

    const catBodyHtml = [
      `<main style="max-width:960px;margin:0 auto;padding:24px 16px;font-family:sans-serif">`,
      `<nav><a href="${CANONICAL_ORIGIN}/">होम</a></nav>`,
      `<h1>${escapeHtml(cat.nameHi || slug)} समाचार</h1>`,
      `<p>${escapeHtml(description)}</p>`,
      `<ul>`,
      ...catArticles.map(
        (a) =>
          `<li><a href="${CANONICAL_ORIGIN}/news/${encodeURIComponent(a.id)}">${escapeHtml(a.title)}</a></li>`
      ),
      `</ul>`,
      `</main>`,
    ].join('');

    const html = buildRouteHtml(baseHtml, {
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: title,
      bodyHtml: catBodyHtml,
      jsonLdObjects: [collectionLd, catBreadcrumbLd],
    });

    fs.writeFileSync(path.join(categoryDir, `${slug}.html`), html, 'utf8');
    categoryCount += 1;
  }

  // 3. Pre-render public /video hub page at dist/video.html
  {
    const videoUrl = `${CANONICAL_ORIGIN}/video`;
    const videoTitle = `वीडियो समाचार एवं ग्राउंड रिपोर्ट | ${SITE_NAME}`;
    const videoDesc = `${SITE_NAME} पर छत्तीसगढ़ और देश की ताज़ा वीडियो खबरें, बुलेटिन और ग्राउंड रिपोर्ट देखें।`;
    const videoArticles = publishedArticles
      .filter((a) => a.isVideo || Boolean(a.videoUrl))
      .slice(0, 12);
    const videoBodyHtml = [
      `<main style="max-width:960px;margin:0 auto;padding:24px 16px;font-family:sans-serif">`,
      `<nav><a href="${CANONICAL_ORIGIN}/">होम</a></nav>`,
      `<h1>वीडियो समाचार एवं ग्राउंड रिपोर्ट</h1>`,
      `<p>${escapeHtml(videoDesc)}</p>`,
      `<ul>`,
      ...videoArticles.map(
        (a) =>
          `<li><a href="${CANONICAL_ORIGIN}/news/${encodeURIComponent(a.id)}">${escapeHtml(a.title)}</a></li>`
      ),
      `</ul>`,
      `</main>`,
    ].join('');

    const videoHtml = buildRouteHtml(baseHtml, {
      title: videoTitle,
      description: videoDesc,
      canonicalUrl: videoUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: videoTitle,
      bodyHtml: videoBodyHtml,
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

  // 4. Pre-render public institutional / trust pages at dist/{slug}.html
  for (const tp of TRUST_PAGES) {
    const canonicalUrl = `${CANONICAL_ORIGIN}/${tp.slug}`;
    const title = `${tp.title} | ${SITE_NAME}`;
    const trustBodyHtml = `<main style="max-width:840px;margin:0 auto;padding:24px 16px;font-family:sans-serif"><nav><a href="${CANONICAL_ORIGIN}/">होम</a></nav><h1>${escapeHtml(tp.title)}</h1><p>${escapeHtml(tp.desc)}</p></main>`;
    const html = buildRouteHtml(baseHtml, {
      title,
      description: tp.desc,
      canonicalUrl,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: title,
      bodyHtml: trustBodyHtml,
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

  // 5. Pre-render non-indexable admin & utility shells so crawlers NEVER see homepage canonical or index,follow on /admin, /search, /bookmarks
  const nonIndexableRoutes = [
    { file: path.join(distDir, 'admin.html'), path: '/admin', title: `Admin CMS | ${SITE_NAME}`, desc: `${SITE_NAME} Admin Content Management System` },
    { file: path.join(adminDir, 'login.html'), path: '/admin/login', title: `Admin Login | ${SITE_NAME}`, desc: `${SITE_NAME} Admin Login` },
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

  // 6. Enrich dist/index.html with semantic initial crawler links (homepage canonical https://mediamintnews.com/)
  {
    const homeTitle = 'MediaMintNews — हिंदी समाचार | छत्तीसगढ़, देश और दुनिया की ताज़ा खबरें';
    const homeDesc =
      'MediaMintNews — छत्तीसगढ़, देश, दुनिया, राजनीति, बिजनेस, खेल, टेक्नोलॉजी और ताज़ा ब्रेकिंग न्यूज़ का विश्वसनीय हिंदी डिजिटल न्यूज़ पोर्टल।';
    const homeBodyHtml = [
      `<main style="max-width:1100px;margin:0 auto;padding:24px 16px;font-family:sans-serif">`,
      `<h1>${escapeHtml(homeTitle)}</h1>`,
      `<p>${escapeHtml(homeDesc)}</p>`,
      `<nav aria-label="Categories">`,
      ...categories.map(
        (c) =>
          `<a href="${CANONICAL_ORIGIN}/category/${encodeURIComponent(c.slug)}" style="margin-right:12px">${escapeHtml(c.nameHi || c.slug)}</a>`
      ),
      `</nav>`,
      `<section><h2>ताज़ा खबरें</h2><ul>`,
      ...publishedArticles.slice(0, 24).map(
        (a) =>
          `<li><a href="${CANONICAL_ORIGIN}/news/${encodeURIComponent(a.id)}">${escapeHtml(a.title)}</a></li>`
      ),
      `</ul></section>`,
      `<footer>`,
      ...TRUST_PAGES.map(
        (tp) =>
          `<a href="${CANONICAL_ORIGIN}/${tp.slug}" style="margin-right:12px">${escapeHtml(tp.title)}</a>`
      ),
      `</footer>`,
      `</main>`,
    ].join('');

    const homeHtml = buildRouteHtml(baseHtml, {
      title: homeTitle,
      description: homeDesc,
      canonicalUrl: `${CANONICAL_ORIGIN}/`,
      ogType: 'website',
      ogImage: defaultOgObj,
      ogImageAlt: 'MediaMintNews — हिंदी डिजिटल न्यूज़ पोर्टल',
      bodyHtml: homeBodyHtml,
      jsonLdObjects: [
        {
          '@context': 'https://schema.org',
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
        {
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${CANONICAL_ORIGIN}/`,
          inLanguage: 'hi-IN',
        },
      ],
    });
    fs.writeFileSync(indexHtmlPath, homeHtml, 'utf8');
  }

  // 7. Generate valid XML sitemap into both public/sitemap.xml and dist/sitemap.xml
  const sitemapRes = await generateSitemap({
    rootDir,
    distDir,
    articles: publishedArticles,
    categories,
    firestoreReachable: fsArtRes.ok && fsArtRes.articles.length > 0,
  });

  console.log(
    `[prerender-seo] Pre-rendered ${articleCount} articles (${
      fsArtRes.ok ? fsArtRes.articles.length : 0
    } from Firestore), ${categoryCount} categories, /video, ${
      TRUST_PAGES.length
    } trust pages, 4 noindex admin/utility shells, and sitemap.xml (${sitemapRes.urlCount} URLs, source=${sitemapRes.source}).`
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
