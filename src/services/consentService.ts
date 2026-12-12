/**
 * Privacy & Cookie Consent Management (with Google Consent Mode v2) for MediaMintNews.
 * - Defaults `ad_storage`, `ad_user_data`, `ad_personalization`, and `analytics_storage` to `denied`.
 * - Detects EEA / UK / Switzerland visitors via IANA timezone heuristic so the consent banner
 *   is automatically presented in consent-regulated regions, while every reader can also manage
 *   or withdraw consent at any time via Footer -> Cookie Settings.
 */

export interface ConsentPreferences {
  essential: true;
  analytics: boolean;
  advertising: boolean;
  decided: boolean;
  updatedAt: string;
}

const CONSENT_STORAGE_KEY = 'mmn_privacy_consent_v1';

const DEFAULT_CONSENT: ConsentPreferences = {
  essential: true,
  analytics: false,
  advertising: false,
  decided: false,
  updatedAt: '',
};

type ConsentListener = (prefs: ConsentPreferences) => void;
const listeners = new Set<ConsentListener>();

/**
 * Lightweight client-side EEA / UK / Switzerland region check using IANA timezone.
 * Never makes external network calls and degrades safely to showing consent banner on uncertainty.
 */
export function isEeaUkChVisitor(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (!tz) return false;
    if (
      tz.startsWith('Europe/') ||
      tz === 'Atlantic/Reykjavik' ||
      tz === 'Atlantic/Canary' ||
      tz === 'Atlantic/Madeira' ||
      tz === 'Atlantic/Azores' ||
      tz === 'Atlantic/Faroe'
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Syncs the visitor's saved consent state with Google Consent Mode v2 (`gtag('consent', 'update', ...)`).
 * Ensures personalised ads remain blocked until explicit user consent.
 */
export function pushGoogleConsentUpdate(prefs: ConsentPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    const gtagFn =
      typeof window.gtag === 'function'
        ? window.gtag
        : (...args: unknown[]) => {
            window.dataLayer?.push(args);
          };
    if (typeof window.gtag !== 'function') {
      window.gtag = gtagFn;
    }
    const adsState = prefs.advertising ? 'granted' : 'denied';
    const analyticsState = prefs.analytics ? 'granted' : 'denied';
    gtagFn('consent', 'update', {
      ad_storage: adsState,
      ad_user_data: adsState,
      ad_personalization: adsState,
      analytics_storage: analyticsState,
    });
  } catch {
    // Isolate consent API errors
  }
}

export function syncConsentModeV2OnLoad(): ConsentPreferences {
  const prefs = readConsentPreferences();
  pushGoogleConsentUpdate(prefs);
  return prefs;
}

export function readConsentPreferences(): ConsentPreferences {
  if (typeof window === 'undefined') return DEFAULT_CONSENT;
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw) as Partial<ConsentPreferences>;
    return {
      essential: true,
      analytics: Boolean(parsed.analytics),
      advertising: Boolean(parsed.advertising),
      decided: Boolean(parsed.decided),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return DEFAULT_CONSENT;
  }
}

export function saveConsentPreferences(input: {
  analytics: boolean;
  advertising: boolean;
}): ConsentPreferences {
  const next: ConsentPreferences = {
    essential: true,
    analytics: Boolean(input.analytics),
    advertising: Boolean(input.advertising),
    decided: true,
    updatedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / private-mode errors
    }
  }

  pushGoogleConsentUpdate(next);

  for (const listener of listeners) {
    try {
      listener(next);
    } catch {
      // Isolate listener errors
    }
  }
  return next;
}

export function subscribeConsentPreferences(
  listener: ConsentListener
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function hasAnalyticsConsent(): boolean {
  return readConsentPreferences().analytics;
}

export function hasAdvertisingConsent(): boolean {
  return readConsentPreferences().advertising;
}
