import type { Article, Category, SiteSettings } from '../types/cms';
import { isPublicHttpsImageUrl } from './imageCompression';

export const CANONICAL_ORIGIN = 'https://mediamintnews.com';
export const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/og-default.jpg`;

export function buildCanonicalUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${CANONICAL_ORIGIN}${normalized}`;
}

/**
 * Resolves a public crawler-accessible HTTPS image URL for Open Graph / WhatsApp / Twitter previews.
 * NEVER returns a base64 `data:` URI because WhatsApp, Facebook, X, and Telegram crawlers reject data URIs.
 */
export function resolvePublicOgImageUrl(article?: Article | null): {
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

  // Fallback for articles whose featured image is inline data URL (pre-rendered at build time to /og-images/{id}.jpg)
  return {
    url: DEFAULT_OG_IMAGE,
    mimeType: 'image/jpeg',
    width: '1200',
    height: '630',
  };
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!content) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(id: string, data: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLScriptElement>(`script[data-mmn-ld="${id}"]`);
  if (!data) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('script');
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
  ogType?: 'website' | 'article';
  noIndex?: boolean;
  article?: Article | null;
  category?: Category | null;
  settings: SiteSettings;
}

export function applyRouteSeo({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  noIndex = false,
  article,
  category,
  settings,
}: RouteSeoPayload): void {
  if (typeof document === 'undefined') return;

  const siteName = settings.siteName?.trim() || 'MediaMintNews';
  const canonicalUrl = buildCanonicalUrl(canonicalPath);
  const ogImg = resolvePublicOgImageUrl(article);
  const cleanDescription = description.trim().slice(0, 200);
  const socialTitle = article?.title?.trim() || title;

  document.title = title;
  upsertLink('canonical', canonicalUrl);
  upsertLink('image_src', ogImg.url);

  upsertMeta('name', 'description', cleanDescription);
  upsertMeta(
    'name',
    'robots',
    noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
  );

  // Open Graph
  upsertMeta('property', 'og:site_name', siteName);
  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:locale', 'hi_IN');
  upsertMeta('property', 'og:title', socialTitle);
  upsertMeta('property', 'og:description', cleanDescription);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:image', ogImg.url);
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
      headline: article.title,
      description: cleanDescription,
      image: [ogImg.url],
      datePublished: article.publishedAt,
      dateModified: article.updatedAt || article.publishedAt,
      inLanguage: 'hi-IN',
      articleSection: category?.nameHi || article.category,
      author: {
        '@type': 'Person',
        name: article.authorName || siteName,
      },
      publisher: {
        '@type': 'NewsMediaOrganization',
        name: siteName,
        url: CANONICAL_ORIGIN,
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
        name: article.title,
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
    } else {
      upsertJsonLd('route', null);
      upsertJsonLd('breadcrumb', null);
    }
  }
}
