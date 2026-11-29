import type { Article, Category, Reporter, SiteSettings } from '../types/cms';
import { isPublicHttpsImageUrl } from './imageCompression';

export const CANONICAL_ORIGIN = 'https://mediamintnews.com';
export const DEFAULT_OG_IMAGE = `${CANONICAL_ORIGIN}/og-default.jpg`;

export function buildCanonicalUrl(path: string): string {
  const withoutHash = path.split('#')[0] || '/';
  const withoutQuery = withoutHash.split('?')[0] || '/';
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  const withLeadingSlash = collapsed.startsWith('/') ? collapsed : `/${collapsed}`;
  const normalized =
    withLeadingSlash.length > 1
      ? withLeadingSlash.replace(/\/+$/, '')
      : '/';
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

function upsertLink(rel: string, href: string): void {
  if (typeof document === 'undefined') return;
  const matches = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(`link[rel="${rel}"]`)
  );
  const el = matches[0] || document.createElement('link');
  // Enforce strictly ONE canonical / image_src link tag in document.head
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
  ogType = 'website',
  noIndex = false,
  article,
  category,
  reporter,
  settings,
}: RouteSeoPayload): void {
  if (typeof document === 'undefined') return;

  const siteName = settings.siteName?.trim() || 'MediaMintNews';
  const canonicalUrl = buildCanonicalUrl(canonicalPath);
  const ogImg = resolvePublicOgImageUrl(article, canonicalUrl);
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
      headline: article.title,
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
        name: article.authorName || siteName,
        ...(article.authorId
          ? { url: buildCanonicalUrl(`/author/${encodeURIComponent(article.authorId)}`) }
          : {}),
      },
      publisher: {
        '@type': 'NewsMediaOrganization',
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
    } else {
      upsertJsonLd('route', null);
      upsertJsonLd('breadcrumb', null);
    }
  }
}
