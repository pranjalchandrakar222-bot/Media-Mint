/**
 * Privacy-safe analytics, Google Search Console verification, and Google AdSense head integration.
 * - Loads GA4 only when a valid Measurement ID (G-XXXXXXXXXX) is configured AND visitor consented to analytics.
 * - Injects `<meta name="google-adsense-account">` only when a real `ca-pub-XXXXXXXXXXXXXXXX` ID is configured.
 * - Loads the official Google AdSense script only when `adsenseEnabled === true`, a valid publisher ID exists,
 *   AND visitor granted advertising consent. Never injects fake IDs or simulated ad scripts.
 */

import {
  getEnvAdSenseClient,
  getEnvGaMeasurementId,
  getEnvGscVerification,
} from '../config/siteConfig';
import {
  hasAdvertisingConsent,
  hasAnalyticsConsent,
  syncConsentModeV2OnLoad,
} from './consentService';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __mmnGaInitializedId?: string;
    __mmnAdsenseLoadedId?: string;
  }
}

const GA_ID_PATTERN = /^G-[A-Z0-9]{6,14}$/i;
const ADSENSE_PUB_PATTERN = /^ca-pub-\d{16}$/;

function getConfiguredMeasurementId(settingsId?: string): string {
  const envId = getEnvGaMeasurementId();
  const candidate = (settingsId?.trim() || envId || '').toUpperCase();
  return GA_ID_PATTERN.test(candidate) ? candidate : '';
}

function getConfiguredGscToken(settingsToken?: string): string {
  const envToken = getEnvGscVerification();
  return (settingsToken?.trim() || envToken || '').slice(0, 120);
}

export function getConfiguredAdSensePublisherId(settingsPubId?: string): string {
  const envId = getEnvAdSenseClient();
  const candidate = settingsPubId?.trim() || envId || '';
  return ADSENSE_PUB_PATTERN.test(candidate) ? candidate : '';
}

export function isAdRestrictedRoute(pathname?: string): boolean {
  const path = (
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  ).toLowerCase();
  return (
    path.startsWith('/admin') ||
    path.startsWith('/login') ||
    path.startsWith('/search') ||
    path.startsWith('/bookmarks') ||
    path.startsWith('/404')
  );
}

export function initAnalyticsAndSearchConsole(options: {
  gaMeasurementId?: string;
  gscVerificationCode?: string;
  adsensePublisherId?: string;
  adsenseEnabled?: boolean;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // Ensure Google Consent Mode v2 matches persisted user preference before loading tags
  syncConsentModeV2OnLoad();

  // 1. Google Search Console verification meta tag (non-tracking site ownership meta)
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

  // 2. Google AdSense ownership verification meta tag (only when real ca-pub-* is configured)
  const pubId = getConfiguredAdSensePublisherId(options.adsensePublisherId);
  const existingAdMeta = document.head.querySelector<HTMLMetaElement>(
    'meta[name="google-adsense-account"]'
  );
  if (pubId) {
    const meta = existingAdMeta || document.createElement('meta');
    meta.name = 'google-adsense-account';
    meta.content = pubId;
    if (!existingAdMeta) document.head.appendChild(meta);
  } else if (existingAdMeta) {
    existingAdMeta.remove();
  }

  // 3. Google AdSense script (ONLY when enabled, valid real publisher ID, public content route, & ad consent granted)
  const restricted = isAdRestrictedRoute(window.location.pathname);
  const adSenseActive = Boolean(options.adsenseEnabled || getEnvAdSenseClient());
  if (
    !restricted &&
    pubId &&
    adSenseActive &&
    hasAdvertisingConsent() &&
    window.__mmnAdsenseLoadedId !== pubId
  ) {
    window.__mmnAdsenseLoadedId = pubId;
    if (!document.head.querySelector(`script[data-mmn-adsense="${pubId}"]`)) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        pubId
      )}`;
      script.setAttribute('data-mmn-adsense', pubId);
      document.head.appendChild(script);
    }
  }

  // 4. Google Analytics 4 script (single-load guarded, consent-gated)
  if (!hasAnalyticsConsent()) return;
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
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
      measurementId
    )}`;
    script.setAttribute('data-mmn-ga', measurementId);
    document.head.appendChild(script);
  }
}

function emitEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  if (!hasAnalyticsConsent()) return;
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

export function trackArticleView(
  articleId: string,
  category: string,
  title: string
): void {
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
