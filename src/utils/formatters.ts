import type { Category, LanguageMode } from '../types/cms';

const IST_TIMEZONE = 'Asia/Kolkata';

const HINDI_WEEKDAY_MAP: Record<string, string> = {
  Sun: 'रविवार',
  Mon: 'सोमवार',
  Tue: 'मंगलवार',
  Wed: 'बुधवार',
  Thu: 'गुरुवार',
  Fri: 'शुक्रवार',
  Sat: 'शनिवार',
};

const HINDI_MONTHS = [
  'जनवरी',
  'फ़रवरी',
  'मार्च',
  'अप्रैल',
  'मई',
  'जून',
  'जुलाई',
  'अगस्त',
  'सितंबर',
  'अक्टूबर',
  'नवंबर',
  'दिसंबर',
];

function extractIstParts(date: Date): {
  weekdayShort: string;
  year: number;
  month: number;
  day: number;
  hour24: number;
  minute: number;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
  const rawHour = Number(get('hour')) || 0;
  return {
    weekdayShort: get('weekday'),
    year: Number(get('year')) || date.getUTCFullYear(),
    month: Math.max(1, Math.min(12, Number(get('month')) || 1)),
    day: Number(get('day')) || 1,
    hour24: rawHour === 24 ? 0 : rawHour,
    minute: Number(get('minute')) || 0,
  };
}

/**
 * Strips raw government press-release prefixes (e.g., "DPR छत्तीसगढ़:", "PIB:")
 * so displayed headlines read as original journalistic titles.
 */
export function formatCleanHeadline(title?: string): string {
  const raw = String(title || '').trim();
  if (!raw) return '';
  const cleaned = raw
    .replace(
      /^(?:DPR\s*(?:छत्तीसगढ़|छत्तीसगढ़|CG|न्यूज़|अपडेट|समाचार)?|जनसंपर्क\s*छत्तीसगढ़|PIB\s*(?:इंडिया|भारत|न्यूज़|अपडेट)?|प्रेस\s*विज्ञप्ति)\s*[:：–—-]\s*/i,
      ''
    )
    .trim();
  return cleaned || raw;
}

export function formatReadingTime(
  readMinutes?: number,
  lang: LanguageMode = 'hi'
): string {
  const mins = Math.max(1, Math.round(Number(readMinutes) || 2));
  return lang === 'hi' ? `${mins} मिनट पढ़ें` : `${mins} min read`;
}

export function formatPortalDate(date: Date = new Date(), lang: LanguageMode = 'hi'): string {
  if (lang === 'en') {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  }
  const p = extractIstParts(date);
  const weekdayHi = HINDI_WEEKDAY_MAP[p.weekdayShort] || new Intl.DateTimeFormat('hi-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'long',
  }).format(date);
  return `${weekdayHi}, ${p.day} ${HINDI_MONTHS[p.month - 1]} ${p.year}`;
}

export function formatArticleDateShort(iso: string, lang: LanguageMode = 'hi'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (lang === 'en') {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: IST_TIMEZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  }
  const p = extractIstParts(d);
  return `${p.day} ${HINDI_MONTHS[p.month - 1]} ${p.year}`;
}

export function formatArticleDateTime(iso: string, lang: LanguageMode = 'hi'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = extractIstParts(d);
  const mins = String(p.minute).padStart(2, '0');
  const ampm = p.hour24 >= 12 ? 'PM' : 'AM';
  const h12 = p.hour24 % 12 === 0 ? 12 : p.hour24 % 12;
  return `${formatArticleDateShort(iso, lang)}, ${String(h12).padStart(2, '0')}:${mins} ${ampm} IST`;
}

export function formatRelativeTime(iso: string, lang: LanguageMode = 'hi'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return lang === 'hi' ? 'अभी-अभी' : 'Just now';
  const sec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (sec < 60) return lang === 'hi' ? 'अभी-अभी' : 'Just now';
  const mins = Math.floor(sec / 60);
  if (mins < 60) return lang === 'hi' ? `${mins} मिनट पहले` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === 'hi' ? `${hrs} घंटे पहले` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return lang === 'hi' ? '1 दिन पहले' : '1d ago';
  return lang === 'hi' ? `${days} दिन पहले` : `${days}d ago`;
}

export function formatViews(views: number, lang: LanguageMode = 'hi'): string {
  const safe = Math.max(0, Number(views) || 0);
  const label = lang === 'hi' ? 'व्यू' : 'views';
  if (safe >= 100_000) {
    return `${(safe / 100_000).toFixed(1)}L ${label}`;
  }
  if (safe >= 1000) {
    return `${(safe / 1000).toFixed(1)}K ${label}`;
  }
  return `${safe} ${label}`;
}

export function getCategoryName(
  slug: string,
  categories: Category[],
  lang: LanguageMode = 'hi'
): string {
  const found = categories.find((c) => c.slug === slug || c.id === slug);
  if (found) return lang === 'hi' ? found.nameHi : found.nameEn;
  return slug;
}

export function getCategoryBadgeColor(slug: string): string {
  switch (slug) {
    case 'chhattisgarh':
    case 'desh':
    case 'rajneeti':
    case 'fact-check':
      return 'bg-[#D90429] text-white';
    case 'khel':
    case 'duniya':
    case 'shiksha':
      return 'bg-[#1D3557] text-white';
    case 'technology':
    case 'business':
    case 'sarkari-naukri':
      return 'bg-[#3B28CC] text-white';
    case 'manoranjan':
    case 'lifestyle':
    case 'viral':
      return 'bg-[#B91C1C] text-white';
    default:
      return 'bg-[#0D1B3E] text-white';
  }
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') || url.startsWith('#')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function playAlertChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.13);
      gain.gain.setValueAtTime(0.0001, now + i * 0.13);
      gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.13 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.13 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.13);
      osc.stop(now + i * 0.13 + 0.34);
    });
    setTimeout(() => void ctx.close(), 700);
  } catch {
    // Autoplay blocked prior to interaction
  }
}
