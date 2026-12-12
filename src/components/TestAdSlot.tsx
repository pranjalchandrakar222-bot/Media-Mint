import { useEffect, useRef } from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import type { Advertisement, SiteSettings } from '../types/cms';
import { isSafeHttpUrl } from '../utils/formatters';
import {
  getConfiguredAdSensePublisherId,
  isAdRestrictedRoute,
} from '../services/analyticsService';
import { getEnvAdSenseClient } from '../config/siteConfig';
import { hasAdvertisingConsent } from '../services/consentService';

export type TestAdVariant =
  | 'leaderboard'
  | 'rectangle'
  | 'billboard'
  | 'in-article';

export type AdSlotVariant = TestAdVariant;

export interface TestAdSlotProps {
  variant: TestAdVariant;
  ad?: Advertisement;
  settings?: SiteSettings;
  fallbackIndex?: number;
  sizeLabel?: string;
  onAction?: () => void;
  className?: string;
  /** Reserve CLS-safe ad container space on article pages without rendering fake creatives */
  reserveSpace?: boolean;
  /** Optional Google AdSense data-ad-slot ID once assigned in AdSense dashboard */
  adSlotId?: string;
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Validates that a direct sponsor ad is genuinely active, within its date window,
 * and NOT a placeholder/test ad creative.
 */
export function isLiveDirectAd(ad?: Advertisement): ad is Advertisement {
  if (!ad || !ad.active) return false;
  const advLower = (ad.advertiser || '').toLowerCase();
  const headlineLower = (ad.headline || '').toLowerCase();
  if (
    advLower.includes('test ad') ||
    advLower.includes('test unit') ||
    advLower.includes('demo') ||
    headlineLower.includes('test ad')
  ) {
    return false;
  }
  const now = Date.now();
  if (ad.startDate) {
    const startMs = Date.parse(ad.startDate);
    if (!Number.isNaN(startMs) && startMs > now) return false;
  }
  if (ad.endDate) {
    const endMs = Date.parse(ad.endDate);
    if (!Number.isNaN(endMs) && endMs < now) return false;
  }
  return Boolean(ad.headline?.trim() && ad.advertiser?.trim());
}

/**
 * Production-safe Reusable Ad Slot (`AdSlot` / `TestAdSlot`) for MediaMintNews.
 * - Never renders on restricted/utility pages (/admin, /login, /search, /bookmarks, /404).
 * - Never renders fake advertisements, demo creatives, or simulated impressions/clicks.
 * - Fixed CLS-safe min-height (`min-h-[90px]` or `min-h-[250px]`) and clear `"विज्ञापन"` label.
 * - Renders real Google AdSense ONLY when a valid `ca-pub-XXXXXXXXXXXXXXXX` ID is configured
 *   via environment variable (`NEXT_PUBLIC_ADSENSE_CLIENT` / `VITE_ADSENSE_CLIENT`) or CMS settings
 *   AND the visitor granted advertising consent.
 */
export function TestAdSlot({
  variant,
  ad,
  settings,
  onAction,
  className = '',
  reserveSpace = false,
  adSlotId,
}: TestAdSlotProps) {
  const pushedRef = useRef(false);
  const restrictedRoute = isAdRestrictedRoute();
  const liveAd = !restrictedRoute && isLiveDirectAd(ad) ? ad : undefined;
  const pubId = getConfiguredAdSensePublisherId(settings?.adsensePublisherId);
  const adSenseActive = Boolean(settings?.adsenseEnabled || getEnvAdSenseClient());
  const showRealAdSense =
    !restrictedRoute &&
    !liveAd &&
    Boolean(pubId) &&
    adSenseActive &&
    hasAdvertisingConsent();

  useEffect(() => {
    if (!showRealAdSense || pushedRef.current || typeof window === 'undefined') {
      return;
    }
    try {
      pushedRef.current = true;
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense push errors before script hydration
    }
  }, [showRealAdSense]);

  if (restrictedRoute) {
    return null;
  }

  const minHeightClass =
    variant === 'rectangle' || variant === 'in-article'
      ? 'min-h-[250px]'
      : 'min-h-[90px]';

  // CLS-safe reserved AdSense container (zero fake creatives, zero layout shift)
  if (!liveAd && !showRealAdSense) {
    if (!reserveSpace) {
      return null;
    }
    return (
      <aside
        aria-label="विज्ञापन"
        data-ad-slot={variant}
        className={`w-full ${
          variant === 'leaderboard' || variant === 'billboard'
            ? 'max-w-[970px] mx-auto'
            : ''
        } my-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-900/40 overflow-hidden no-print ${className}`}
      >
        <div className="px-3 py-1 border-b border-slate-200/70 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 text-center">
          विज्ञापन · Advertisement
        </div>
        <div
          className={`${minHeightClass} w-full flex items-center justify-center p-2`}
        />
      </aside>
    );
  }

  if (showRealAdSense) {
    const format = variant === 'in-article' ? 'fluid' : 'auto';
    return (
      <aside
        aria-label="विज्ञापन"
        className={`w-full my-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] overflow-hidden no-print ${className}`}
      >
        <div className="px-3 py-1 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center">
          विज्ञापन · Advertisement
        </div>
        <div className={`${minHeightClass} p-2 flex items-center justify-center`}>
          <ins
            className="adsbygoogle"
            style={{ display: 'block', width: '100%' }}
            data-ad-client={pubId}
            data-ad-slot={adSlotId || undefined}
            data-ad-format={format}
            data-full-width-responsive="true"
          />
        </div>
      </aside>
    );
  }

  // Verified live direct sponsor advertisement (configured in Firestore by Admin)
  const safeTargetUrl =
    liveAd!.targetUrl && isSafeHttpUrl(liveAd!.targetUrl)
      ? liveAd!.targetUrl
      : '';

  const handleTrigger = () => {
    if (safeTargetUrl) {
      const link = document.createElement('a');
      link.href = safeTargetUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer sponsored';
      link.click();
      return;
    }
    if (onAction) onAction();
  };

  if (variant === 'rectangle') {
    return (
      <aside
        aria-label="प्रायोजित विज्ञापन"
        className={`w-full bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs no-print ${className}`}
      >
        <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
          <span className="font-bold uppercase tracking-wider">विज्ञापन · Sponsored</span>
          <span className="truncate max-w-[160px] font-semibold">{liveAd!.advertiser}</span>
        </div>
        <div className="p-4 space-y-2.5">
          {liveAd!.imageUrl && isSafeHttpUrl(liveAd!.imageUrl) && (
            <img
              src={liveAd!.imageUrl}
              alt={liveAd!.headline}
              width={600}
              height={375}
              loading="lazy"
              className="w-full aspect-[16/10] object-cover rounded-lg"
            />
          )}
          <h3 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white leading-snug">
            {liveAd!.headline}
          </h3>
          {liveAd!.subtext && (
            <p className="text-[12.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {liveAd!.subtext}
            </p>
          )}
          <button
            type="button"
            onClick={handleTrigger}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[12px] font-bold transition-colors"
          >
            <span>अधिक जानें</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="प्रायोजित विज्ञापन"
      className={`w-full ${
        variant === 'billboard' ? '' : 'max-w-[970px] mx-auto'
      } bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs no-print ${className}`}
    >
      <div className="px-3 py-1 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider">
          <Megaphone className="w-3 h-3 text-[#D90429]" />
          <span>विज्ञापन · Sponsored</span>
        </span>
        <span className="font-semibold truncate">{liveAd!.advertiser}</span>
      </div>
      <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-[15px] sm:text-[16px] font-extrabold text-[#0D1B3E] dark:text-white leading-snug">
            {liveAd!.headline}
          </h3>
          {liveAd!.subtext && (
            <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
              {liveAd!.subtext}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleTrigger}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[12.5px] font-bold whitespace-nowrap shrink-0 transition-colors"
        >
          <span>अधिक जानें</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
