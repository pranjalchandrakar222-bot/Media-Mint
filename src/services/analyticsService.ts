/**
 * Privacy-safe analytics & Google Search Console verification helper for MediaMintNews.
 * Loads GA4 only when a valid Measurement ID (G-XXXXXXXXXX) is configured via
 * `VITE_GA_MEASUREMENT_ID` or Firestore `settings.gaMeasurementId`.
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __mmnGaInitializedId?: string;
  }
}

const GA_ID_PATTERN = /^G-[A-Z0-9]{6,14}$/i;

function getConfiguredMeasurementId(settingsId?: string): string {
  const envId = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim();
  const candidate = (settingsId?.trim() || envId || '').toUpperCase();
  return GA_ID_PATTERN.test(candidate) ? candidate : '';
}

function getConfiguredGscToken(settingsToken?: string): string {
  const envToken = (import.meta.env.VITE_GSC_VERIFICATION as string | undefined)?.trim();
  return (settingsToken?.trim() || envToken || '').slice(0, 120);
}

export function initAnalyticsAndSearchConsole(options: {
  gaMeasurementId?: string;
  gscVerificationCode?: string;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // 1. Google Search Console verification meta tag
  const gscToken = getConfiguredGscToken(options.gscVerificationCode);
  if (gscToken) {
    let meta = document.head.querySelector<HTMLMetaElement>(
      'meta[name="google-site-verification"]'
    );
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'google-site-verification';
      document.head.appendChild(meta);
    }
    meta.content = gscToken;
  }

  // 2. Google Analytics 4 script (single-load guarded)
  const measurementId = getConfiguredMeasurementId(options.gaMeasurementId);
  if (!measurementId || window.__mmnGaInitializedId === measurementId) return;

  window.__mmnGaInitializedId = measurementId;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    anonymize_ip: true,
  });

  if (!document.head.querySelector(`script[data-mmn-ga="${measurementId}"]`)) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    script.setAttribute('data-mmn-ga', measurementId);
    document.head.appendChild(script);
  }
}

function emitEvent(eventName: string, params?: Record<string, string | number | boolean>): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  try {
    window.gtag('event', eventName, params || {});
  } catch {
    // Never break UI on analytics failure
  }
}

let lastTrackedPagePath = '';
const viewedArticlesInSession = new Set<string>();

export function trackPageView(pagePath: string, pageTitle: string): void {
  if (!pagePath || pagePath === lastTrackedPagePath) return;
  lastTrackedPagePath = pagePath;
  emitEvent('page_view', {
    page_path: pagePath,
    page_title: pageTitle,
  });
}

export function trackArticleView(articleId: string, category: string, title: string): void {
  if (!articleId || viewedArticlesInSession.has(articleId)) return;
  viewedArticlesInSession.add(articleId);
  emitEvent('article_view', {
    article_id: articleId,
    article_category: category,
    article_title: title.slice(0, 100),
  });
}

export function trackCategoryView(slug: string, subcategory?: string): void {
  emitEvent('category_view', {
    category_slug: slug,
    subcategory: subcategory || 'all',
  });
}

export function trackSearch(query: string): void {
  const cleaned = query.trim().slice(0, 80);
  if (!cleaned) return;
  emitEvent('search', { search_term: cleaned });
}

export function trackPwaInstallClick(method: string): void {
  emitEvent('pwa_install_click', { install_method: method });
}
