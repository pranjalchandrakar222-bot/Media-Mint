import type { Article, Category, Reporter, SiteSettings } from '../types/cms';
import { getSameAsUrls, SITE_CONFIG } from '../config/siteConfig';
import { formatCleanHeadline } from './formatters';
import { isPublicHttpsImageUrl } from './imageCompression';

export const CANONICAL_ORIGIN = SITE_CONFIG.domain;
export const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/og-default.jpg`;

export function normalizeHindiSpelling(text: string): string {
  return String(text || '').replace(/ताजा/g, 'ताज़ा');
}

export function truncateAtWord(text: string, maxLen: number): string {
  const clean = normalizeHindiSpelling(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, Math.max(1, maxLen - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const base = lastSpace > maxLen * 0.55 ? slice.slice(0, lastSpace) : slice;
  return `${base.replace(/[.,;:|\-—]+$/, '').trim()}…`;
}

export function formatSeoTitle(rawTitle: string, siteName: string = SITE_CONFIG.siteName): string {
  const clean = normalizeHindiSpelling(rawTitle).replace(/\s+/g, ' ').trim();
  if (clean.length <= 60) return clean;
  const suffix = ` | ${siteName}`;
  if (clean.endsWith(suffix)) {
    const core = clean.slice(0, clean.length - suffix.length).trim();
    const maxCore = 60 - suffix.length;
    if (maxCore >= 24) {
      return `${truncateAtWord(core, maxCore)}${suffix}`;
    }
  }
  return truncateAtWord(clean, 60);
}

export function buildCanonicalUrl(path: string, preservePageQuery = false): string {
  const withoutHash = path.split('#')[0] || '/';
  const [rawPathname, rawQuery = ''] = withoutHash.split('?');
  const collapsed = (rawPathname || '/').replace(/\/{2,}/g, '/');
  const withLeadingSlash = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  const normalized =
    withLeadingSlash.length > 1
      ? withLeadingSlash.replace(/\/+$/, '')
      : '/';
  if (preservePageQuery && rawQuery) {
    const params = new URLSearchParams(rawQuery);
    const pageNum = Number(params.get('page'));
    if (Number.isInteger(pageNum) && pageNum > 1) {
      return `${CANONICAL_ORIGIN}${normalized}?page=${pageNum}`;
    }
  }
  return `${CANONICAL_ORIGIN}${normalized}`;
}

/**
 * Resolves a public crawler-accessible HTTPS image URL for Open Graph / WhatsApp / Twitter previews.
 * NEVER returns a base64 `data:` URI because WhatsApp, Facebook, X, and Telegram crawlers reject data URIs.
 * Preserves build-time materialized `/og-images/{id}.jpg` tags when hydrating an article with inline Base64 image.
 */
export function resolvePublicOgImageUrl(
  article?: Article | null,
  canonicalUrl?: string
): {
  url: string;
  mimeType: string;
  width: string;
  height: string;
} {
  if (!article) {
    return {
      url: DEFAULT_OG_IMAGE,
      mimeType: 'image/jpeg',
      width: '1200',
      height: '630',
    };
  }

  const candidates = [article.socialImageUrl, article.imageUrl];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const trimmed = candidate.trim();
    if (!trimmed || trimmed.startsWith('data:')) continue;
    if (isPublicHttpsImageUrl(trimmed)) {
      const absolute = trimmed.startsWith('/')
        ? `${CANONICAL_ORIGIN}${trimmed}`
        : trimmed;
      const lower = absolute.toLowerCase();
      const mimeType = lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
      return {
        url: absolute,
        mimeType,
        width: '1200',
        height: '630',
      };
    }
  }

  // If build-time pre-rendering already materialized a static /og-images/*.jpg for this exact canonical URL, keep it
  if (typeof document !== 'undefined' && canonicalUrl) {
    const existingOgUrl = document.head
      .querySelector<HTMLMetaElement>('meta[property="og:url"]')
      ?.getAttribute('content');
    const existingOgImage = document.head
      .querySelector<HTMLMetaElement>('meta[property="og:image"]')
      ?.getAttribute('content');
    if (
      existingOgUrl === canonicalUrl &&
      existingOgImage &&
      existingOgImage.startsWith(`${CANONICAL_ORIGIN}/og-images/`)
    ) {
      return {
        url: existingOgImage,
        mimeType: 'image/jpeg',
        width: '1200',
        height: '630',
      };
    }
  }

  // Fallback for articles whose featured image is inline data URL (pre-rendered at build time to /og-images/{id}.jpg)
  return {
    url: DEFAULT_OG_IMAGE,
    mimeType: 'image/jpeg',
    width: '1200',
    height: '630',
  };
}

function upsertMeta(attr: 'name' | 'property' | 'itemprop', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  const matches = Array.from(
    document.head.querySelectorAll<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  );
  if (!content) {
    matches.forEach((m) => m.remove());
    return;
  }
  const el = matches[0] || document.createElement('meta');
  // Remove any accidental duplicate meta tags with the same key
  matches.slice(1).forEach((dup) => dup.remove());
  if (!el.parentNode) {
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string | null): void {
  if (typeof document === 'undefined') return;
  const matches = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`)
  );
  if (!href) {
    matches.forEach((m) => m.remove());
    return;
  }
  const el = matches[0] || document.createElement('link');
  // Enforce strictly ONE canonical / image_src / prev / next link tag in document.head
  matches.slice(1).forEach((dup) => dup.remove());
  if (!el.parentNode) {
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(id: string, data: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  // Clear build-time prerendered JSON-LD tags once client route JSON-LD takes over so schemas never duplicate
  if (id === 'route') {
    document.head
      .querySelectorAll('script[data-mmn-ld^="prerender-"]')
      .forEach((node) => node.remove());
  }
  const matches = Array.from(
    document.head.querySelectorAll<HTMLScriptElement>(`script[data-mmn-ld="${id}"]`)
  );
  if (!data) {
    matches.forEach((m) => m.remove());
    return;
  }
  const el = matches[0] || document.createElement('script');
  matches.slice(1).forEach((dup) => dup.remove());
  if (!el.parentNode) {
    el.type = 'application/ld+json';
    el.setAttribute('data-mmn-ld', id);
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

export interface RouteSeoPayload {
  title: string;
  description: string;
  canonicalPath: string;
  preservePageQuery?: boolean;
  prevPath?: string | null;
  nextPath?: string | null;
  ogType?: 'website' | 'article';
  noIndex?: boolean;
  article?: Article | null;
  category?: Category | null;
  reporter?: Reporter | null;
  settings: SiteSettings;
}

export function applyRouteSeo({
  title,
  description,
  canonicalPath,
  preservePageQuery = false,
  prevPath = null,
  nextPath = null,
  ogType = 'website',
  noIndex = false,
  article,
  category,
  reporter,
  settings,
}: RouteSeoPayload): void {
  if (typeof document === 'undefined') return;

  const siteName = settings.siteName?.trim() || SITE_CONFIG.siteName;
  const canonicalUrl = buildCanonicalUrl(canonicalPath, preservePageQuery);
  const ogImg = resolvePublicOgImageUrl(article, canonicalUrl);
  const cleanTitle = formatSeoTitle(title, siteName);
  const cleanDescription = truncateAtWord(description, 155);
  const cleanArticleTitle = article
    ? normalizeHindiSpelling(formatCleanHeadline(article.title))
    : '';
  const socialTitle = cleanArticleTitle || cleanTitle;

  document.title = cleanTitle;
  upsertLink('canonical', canonicalUrl);
  upsertLink('image_src', ogImg.url);
  upsertLink('prev', prevPath ? buildCanonicalUrl(prevPath, true) : null);
  upsertLink('next', nextPath ? buildCanonicalUrl(nextPath, true) : null);

  upsertMeta('name', 'description', cleanDescription);
  upsertMeta(
    'name',
    'robots',
    noIndex ? 'noindex, follow' : 'index, follow, max-image-preview:large'
  );
  upsertMeta('itemprop', 'name', socialTitle);
  upsertMeta('itemprop', 'description', cleanDescription);
  upsertMeta('itemprop', 'image', ogImg.url);

  // Open Graph
  upsertMeta('property', 'og:site_name', siteName);
  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:locale', 'hi_IN');
  upsertMeta('property', 'og:title', socialTitle);
  upsertMeta('property', 'og:description', cleanDescription);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImg.url);
  upsertMeta('property', 'og:image:url', ogImg.url);
  upsertMeta('property', 'og:image:secure_url', ogImg.url);
  upsertMeta('property', 'og:image:type', ogImg.mimeType);
  upsertMeta('property', 'og:image:width', ogImg.width);
  upsertMeta('property', 'og:image:height', ogImg.height);
  upsertMeta('property', 'og:image:alt', socialTitle);

  // Twitter Card
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', socialTitle);
  upsertMeta('name', 'twitter:description', cleanDescription);
  upsertMeta('name', 'twitter:image', ogImg.url);
  upsertMeta('name', 'twitter:image:alt', socialTitle);

  // Article-specific Open Graph & JSON-LD
  if (ogType === 'article' && article) {
    const articleBody = Array.isArray(article.content)
      ? article.content
          .map((p) => String(p || '').replace(/^[#>\s•-]+/, '').trim())
          .filter(Boolean)
          .join('\n\n')
      : cleanDescription;
    const wordCount = articleBody.split(/\s+/).filter(Boolean).length;

    upsertMeta('property', 'article:published_time', article.publishedAt || '');
    upsertMeta(
      'property',
      'article:modified_time',
      article.updatedAt || article.publishedAt || ''
    );
    upsertMeta('property', 'article:section', category?.nameHi || article.category);

    upsertJsonLd('route', {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      headline: cleanArticleTitle || article.title,
      description: cleanDescription,
      articleBody,
      wordCount,
      keywords: Array.isArray(article.tags) && article.tags.length > 0 ? article.tags.join(', ') : undefined,
      image: [ogImg.url],
      datePublished: article.publishedAt,
      dateModified: article.updatedAt || article.publishedAt,
      inLanguage: 'hi-IN',
      articleSection: category?.nameHi || article.category,
      author: {
        '@type': 'Person',
        name: article.authorName || 'संपादकीय डेस्क, महासमुंद',
        url: buildCanonicalUrl(
          `/author/${encodeURIComponent(article.authorId?.trim() || 'editorial-desk')}`
        ),
      },
      publisher: {
        '@type': 'Organization',
        name: siteName,
        url: `${CANONICAL_ORIGIN}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${CANONICAL_ORIGIN}/pwa-512x512.png`,
          width: 512,
          height: 512,
        },
      },
    });

    const breadcrumbItems = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'होम',
        item: `${CANONICAL_ORIGIN}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: category?.nameHi || article.category,
        item: buildCanonicalUrl(`/category/${encodeURIComponent(article.category)}`),
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: cleanArticleTitle || article.title,
        item: canonicalUrl,
      },
    ];

    upsertJsonLd('breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    });
  } else {
    upsertMeta('property', 'article:published_time', '');
    upsertMeta('property', 'article:modified_time', '');
    upsertMeta('property', 'article:section', '');

    if (category) {
      upsertJsonLd('route', {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${category.nameHi} | ${siteName}`,
        description: cleanDescription,
        url: canonicalUrl,
        inLanguage: 'hi-IN',
      });
      upsertJsonLd('breadcrumb', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'होम',
            item: `${CANONICAL_ORIGIN}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: category.nameHi,
            item: canonicalUrl,
          },
        ],
      });
    } else if (reporter) {
      upsertJsonLd('route', {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        url: canonicalUrl,
        inLanguage: 'hi-IN',
        mainEntity: {
          '@type': 'Person',
          name: reporter.name,
          jobTitle: reporter.designation,
          description: reporter.bio || `${reporter.name} — ${reporter.designation}, ${siteName}`,
          url: canonicalUrl,
          worksFor: {
            '@type': 'NewsMediaOrganization',
            name: siteName,
            url: `${CANONICAL_ORIGIN}/`,
          },
        },
      });
      upsertJsonLd('breadcrumb', {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'होम',
            item: `${CANONICAL_ORIGIN}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: reporter.name,
            item: canonicalUrl,
          },
        ],
      });
    } else if (canonicalPath === '/') {
      const sameAs = getSameAsUrls();
      upsertJsonLd('route', {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'NewsMediaOrganization',
            '@id': `${CANONICAL_ORIGIN}/#organization`,
            name: siteName,
            url: `${CANONICAL_ORIGIN}/`,
            logo: {
              '@type': 'ImageObject',
              url: `${CANONICAL_ORIGIN}/pwa-512x512.png`,
              width: 512,
              height: 512,
            },
            ...(sameAs.length > 0 ? { sameAs } : {}),
            contactPoint: {
              '@type': 'ContactPoint',
              contactType: 'editorial',
              email: settings.contactEmail || SITE_CONFIG.contactEmail,
              areaServed: 'IN',
              availableLanguage: ['Hindi', 'English'],
            },
          },
          {
            '@type': 'WebSite',
            '@id': `${CANONICAL_ORIGIN}/#website`,
            url: `${CANONICAL_ORIGIN}/`,
            name: siteName,
            inLanguage: 'hi-IN',
            publisher: { '@id': `${CANONICAL_ORIGIN}/#organization` },
            potentialAction: {
              '@type': 'SearchAction',
              target: `${CANONICAL_ORIGIN}/search?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
        ],
      });
      upsertJsonLd('breadcrumb', null);
    } else {
      upsertJsonLd('route', null);
      upsertJsonLd('breadcrumb', null);
    }
  }
}
