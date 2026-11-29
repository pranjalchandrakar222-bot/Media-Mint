import { ExternalLink, Info, Megaphone, Sparkles } from 'lucide-react';
import type { Advertisement } from '../types/cms';
import { isSafeHttpUrl } from '../utils/formatters';

export type TestAdVariant =
  | 'leaderboard'
  | 'rectangle'
  | 'billboard'
  | 'in-article';

interface TestAdSlotProps {
  variant: TestAdVariant;
  ad?: Advertisement;
  fallbackIndex?: number;
  sizeLabel?: string;
  onAction?: () => void;
  className?: string;
}

interface FallbackAdCreative {
  advertiser: string;
  headline: string;
  subtext: string;
  cta: string;
  badge: string;
  accentClass: string;
}

const FALLBACK_CREATIVES: FallbackAdCreative[] = [
  {
    advertiser: 'Google AdSense Test Unit',
    headline: 'MediaMintNews पर अपने ब्रांड का विज्ञापन दें — छत्तीसगढ़ व राष्ट्रीय पाठकों तक सीधी पहुँच',
    subtext: 'डेस्कटॉप और मोबाइल पर हाई-विज़िबिलिटी डिस्प्ले, इन-आर्टिकल व नेटिव विज्ञापन स्लॉट उपलब्ध।',
    cta: 'विज्ञापन बुक करें',
    badge: 'TEST AD',
    accentClass: 'from-[#0D1B3E] via-[#172B5E] to-[#1E3A8A]',
  },
  {
    advertiser: 'छत्तीसगढ़ करियर अकादमी (Test Ad)',
    headline: 'CGPSC, CGSSB (Vyapam) व रेलवे भर्ती 2026-27 नए बैच प्रारंभ — निःशुल्क मॉक टेस्ट',
    subtext: 'रायपुर, महासमुंद, बिलासपुर और दुर्ग के छात्रों के लिए ऑनलाइन व ऑफलाइन टेस्ट सीरीज।',
    cta: 'डेमो क्लास देखें',
    badge: 'TEST AD',
    accentClass: 'from-[#7F1D1D] via-[#B80322] to-[#D90429]',
  },
  {
    advertiser: 'भारत सोलर व ईवी मार्ट (Test Ad)',
    headline: 'पीएम सूर्य घर योजना: छत पर सोलर पैनल लगवाएं और पाएं ₹78,000 तक सरकारी सब्सिडी',
    subtext: 'जीरो डाउन पेमेंट EMI और 25 वर्ष की परफॉर्मेंस वारंटी के साथ आज ही मुफ्त साइट सर्वे बुक करें।',
    cta: 'सब्सिडी जांचें',
    badge: 'TEST AD',
    accentClass: 'from-[#064E3B] via-[#047857] to-[#0F766E]',
  },
  {
    advertiser: 'डिजिटल इंडिया फिनटेक (Test Ad)',
    headline: 'व्यापारियों और किसानों के लिए तुरंत डिजिटल बिजनेस लोन — कम ब्याज, पेपरलेस प्रक्रिया',
    subtext: 'सिर्फ 10 मिनट में ऑनलाइन पात्रता जांचें और सीधे बैंक खाते में राशि प्राप्त करें।',
    cta: 'पात्रता जांचें',
    badge: 'TEST AD',
    accentClass: 'from-[#1E1B4B] via-[#312E81] to-[#3730A3]',
  },
  {
    advertiser: 'रायपुर हेल्थकेयर सेंटर (Test Ad)',
    headline: 'शीतकालीन फुल बॉडी हेल्थ चेकअप पैकेज — 70+ पैथोलॉजी जांच अब विशेष रियायती दर पर',
    subtext: 'घर से मुफ्त सैंपल कलेक्शन और उसी दिन व्हाट्सएप पर NABL प्रमाणित डिजिटल रिपोर्ट।',
    cta: 'अपॉइंटमेंट लें',
    badge: 'TEST AD',
    accentClass: 'from-[#0F172A] via-[#1E293B] to-[#334155]',
  },
];

export function TestAdSlot({
  variant,
  ad,
  fallbackIndex = 0,
  sizeLabel,
  onAction,
  className = '',
}: TestAdSlotProps) {
  const creative =
    FALLBACK_CREATIVES[fallbackIndex % FALLBACK_CREATIVES.length];

  const advertiser = ad?.advertiser || creative.advertiser;
  const headline = ad?.headline || creative.headline;
  const subtext = ad?.subtext || creative.subtext;
  const cta = creative.cta;

  const defaultSize =
    variant === 'leaderboard'
      ? '728×90 · Responsive'
      : variant === 'billboard'
      ? '970×90 · Display'
      : variant === 'in-article'
      ? 'In-Article Fluid'
      : '300×250 · MPU';

  const resolvedSize = sizeLabel || defaultSize;

  const handleTrigger = () => {
    if (ad?.targetUrl && isSafeHttpUrl(ad.targetUrl)) {
      window.location.assign(ad.targetUrl);
      return;
    }
    if (onAction) {
      onAction();
    }
  };

  if (variant === 'rectangle') {
    return (
      <div
        aria-label="विज्ञापन"
        className={`w-full bg-white dark:bg-[#1E293B] rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 overflow-hidden shadow-xs ${className}`}
      >
        <div className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
          <span className="font-bold uppercase tracking-wider">विज्ञापन · Ad</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#D90429] dark:text-amber-300">
            <Info className="w-3 h-3" />
            <span>TEST AD · {resolvedSize}</span>
          </span>
        </div>

        <div
          className={`bg-gradient-to-br ${creative.accentClass} text-white p-5 flex flex-col justify-between min-h-[220px]`}
        >
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/15 text-amber-300 text-[10.5px] font-bold tracking-wide">
              <Sparkles className="w-3 h-3" />
              <span className="truncate">{advertiser}</span>
            </span>
            <h3 className="text-[16.5px] font-extrabold leading-snug mt-2.5">
              {headline}
            </h3>
            {subtext && (
              <p className="text-[12.5px] text-slate-200/95 leading-relaxed mt-2">
                {subtext}
              </p>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between gap-2">
            <span className="text-[10.5px] text-white/75 font-medium">
              Google AdSense Ready
            </span>
            <button
              type="button"
              onClick={handleTrigger}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-white text-[#0D1B3E] hover:bg-amber-300 text-[12px] font-extrabold transition-colors shrink-0"
            >
              <span>{cta}</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'in-article') {
    return (
      <aside
        aria-label="इन-आर्टिकल विज्ञापन"
        className={`my-6 w-full bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 overflow-hidden no-print ${className}`}
      >
        <div className="px-3 py-1 bg-slate-100/90 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
          <span className="font-bold tracking-wider uppercase">
            विज्ञापन · Sponsored
          </span>
          <span className="font-semibold text-[#D90429] dark:text-amber-300">
            TEST AD · {resolvedSize}
          </span>
        </div>
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-[#D90429] dark:text-amber-300">
              {advertiser}
            </span>
            <h3 className="text-[15px] sm:text-[16px] font-extrabold text-[#0D1B3E] dark:text-white leading-snug mt-0.5">
              {headline}
            </h3>
            {subtext && (
              <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                {subtext}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleTrigger}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[12.5px] font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{cta}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    );
  }

  // 'leaderboard' and 'billboard' horizontal responsive banners
  const isBillboard = variant === 'billboard';

  return (
    <div
      aria-label="विज्ञापन बैनर"
      className={`w-full ${
        isBillboard ? '' : 'max-w-[970px] mx-auto'
      } bg-white dark:bg-[#1E293B] rounded-xl sm:rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 overflow-hidden shadow-xs no-print ${className}`}
    >
      <div className="px-3 py-1 bg-slate-100 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-[10.5px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider">
          <Megaphone className="w-3 h-3 text-[#D90429]" />
          <span>विज्ञापन · Advertisement</span>
        </span>
        <span className="font-semibold text-[#D90429] dark:text-amber-300 whitespace-nowrap">
          TEST AD · {resolvedSize}
        </span>
      </div>

      <div
        className={`bg-gradient-to-r ${creative.accentClass} text-white ${
          isBillboard ? 'px-4 sm:px-6 py-4 sm:py-5' : 'px-3.5 sm:px-5 py-3 sm:py-3.5'
        } flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4`}
      >
        <div className="min-w-0 flex-1">
          <span className="text-[10.5px] sm:text-[11px] font-bold tracking-wider uppercase text-amber-300 block truncate">
            प्रायोजित · {advertiser}
          </span>
          <h3
            className={`${
              isBillboard
                ? 'text-[16px] sm:text-[19px]'
                : 'text-[14px] sm:text-[16px]'
            } font-extrabold leading-snug mt-0.5`}
          >
            {headline}
          </h3>
          {subtext && (
            <p className="text-[12px] sm:text-[13px] text-slate-200/90 mt-0.5 line-clamp-1 sm:line-clamp-2">
              {subtext}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleTrigger}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-lg bg-[#D90429] hover:bg-white hover:text-[#0D1B3E] text-white text-[12.5px] sm:text-[13px] font-extrabold whitespace-nowrap shrink-0 transition-colors shadow-xs"
        >
          <span>{cta}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
