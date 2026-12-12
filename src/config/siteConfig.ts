import type { MouseEvent } from 'react';

/**
 * Central site configuration for MediaMintNews (https://mediamintnews.com/).
 *
 * Replace the clearly marked TODO values below with your verified contact
 * details and official social profile URLs before applying for Google AdSense
 * and Google News Publisher Center.
 */
export const SITE_CONFIG = {
  siteName: 'MediaMintNews',
  domain: 'https://mediamintnews.com',
  language: 'hi',
  locale: 'hi_IN',
  brandNavy: '#0D1B3E',
  brandCrimson: '#D90429',
  taglineHi: 'छत्तीसगढ़, देश और दुनिया की ताज़ा खबरें',
  defaultDescriptionHi:
    'छत्तीसगढ़, देश और दुनिया की ताज़ा खबरें। राजनीति, खेल, व्यापार, शिक्षा और मनोरंजन के विश्वसनीय समाचार MediaMintNews पर पढ़ें।',

  // TODO: Replace with your verified real editorial & business contact details
  contactEmail: 'contact@mediamintnews.com', // TODO: Confirm inbox is actively monitored
  editorialEmail: 'editor@mediamintnews.com', // TODO: Confirm editorial/corrections inbox
  grievanceEmail: 'contact@mediamintnews.com', // TODO: Confirm IT Rules 2021 grievance inbox
  contactPhone: '', // TODO: Add verified office phone number (e.g. '+91-XXXXXXXXXX')
  officeAddress: 'महासमुंद, छत्तीसगढ़, भारत (Mahasamund, Chhattisgarh, India)', // TODO: Add full street / pin-code office address
  editorInChief: 'प्रांजल चंद्राकर', // TODO: Confirm Editor-in-Chief display name

  // TODO: Replace with your real, verified social media profile URLs for Organization JSON-LD `sameAs`
  socialLinks: {
    youtube: 'https://www.youtube.com/@mediamintnews', // TODO: Replace with official YouTube handle URL
    instagram: 'https://www.instagram.com/mediamintnews', // TODO: Replace with official Instagram URL
    facebook: 'https://www.facebook.com/mediamintnews', // TODO: Replace with official Facebook page URL
    x: 'https://x.com/mediamintnews', // TODO: Replace with official X (Twitter) profile URL
  },
} as const;

export function getSameAsUrls(): string[] {
  return Object.values(SITE_CONFIG.socialLinks).filter((u) =>
    /^https:\/\//i.test(u)
  );
}

/**
 * Env-configurable public IDs (NEVER hardcode or invent an AdSense publisher ID).
 * Supports both Vite (`VITE_*`) and Next-style (`NEXT_PUBLIC_*`) env variable names.
 */
export function getEnvAdSenseClient(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return (
    env.NEXT_PUBLIC_ADSENSE_CLIENT ||
    env.VITE_ADSENSE_CLIENT ||
    env.VITE_ADSENSE_PUBLISHER_ID ||
    ''
  ).trim();
}

export function getEnvGaMeasurementId(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return (
    env.VITE_GA_MEASUREMENT_ID ||
    env.NEXT_PUBLIC_GA_MEASUREMENT_ID ||
    ''
  ).trim();
}

export function getEnvGscVerification(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  return (
    env.VITE_GSC_VERIFICATION ||
    env.NEXT_PUBLIC_GSC_VERIFICATION ||
    ''
  ).trim();
}

/**
 * Enables real crawlable `<a href="...">` links with instant client-side SPA navigation,
 * while preserving browser native Cmd/Ctrl/Shift/middle-click "Open in New Tab".
 */
export function handleSpaLinkClick(
  e: MouseEvent<HTMLAnchorElement>,
  navigate: () => void
): void {
  if (
    e.defaultPrevented ||
    e.button !== 0 ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.altKey
  ) {
    return;
  }
  e.preventDefault();
  navigate();
}
