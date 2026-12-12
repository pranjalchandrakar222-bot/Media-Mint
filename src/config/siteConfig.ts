import type { MouseEvent } from 'react';

const envVars = (import.meta.env || {}) as Record<string, string | undefined>;

/**
 * Central site configuration for MediaMintNews (https://mediamintnews.com/).
 *
 * Verified editorial details live in Firestore `settings/global` (editable in Admin Settings).
 * Social profile links are only emitted when explicitly configured via `VITE_SOCIAL_*` env vars.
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

  contactEmail: 'contact@mediamintnews.com',
  editorialEmail: 'editor@mediamintnews.com',
  grievanceEmail: 'contact@mediamintnews.com',
  contactPhone: '',
  officeAddress: 'महासमुंद, छत्तीसगढ़, भारत (Mahasamund, Chhattisgarh, India)',
  editorInChief: 'प्रांजल चंद्राकर',

  socialLinks: {
    youtube: (envVars.VITE_SOCIAL_YOUTUBE || '').trim(),
    instagram: (envVars.VITE_SOCIAL_INSTAGRAM || '').trim(),
    facebook: (envVars.VITE_SOCIAL_FACEBOOK || '').trim(),
    x: (envVars.VITE_SOCIAL_X || '').trim(),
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
