/**
 * Privacy & Cookie Consent Management for MediaMintNews.
 * Essential storage (reading preferences, dark mode, authentication) is always active;
 * optional Analytics (GA4) and Advertising (Google AdSense) require user consent
 * and can be updated or withdrawn at any time via Footer -> Cookie Settings.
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
