import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Coins,
  ExternalLink,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  getDailyRashifalForDate,
  getIstDateParts,
  RASHI_LIST,
} from '../data/dailyRashifal';
import type { Article, LanguageMode, SiteSettings } from '../types/cms';
import { formatArticleDateTime, formatRelativeTime } from '../utils/formatters';
import { resolveArticleThumbnail } from '../utils/imageCompression';
import { NewsImage } from './NewsImage';

interface DailyUtilityHubProps {
  articles: Article[];
  settings: SiteSettings;
  language: LanguageMode;
  standalone?: boolean;
  onBack?: () => void;
  onOpenRashifalPage?: () => void;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (slug: string) => void;
}

type UtilityTab = 'rashifal' | 'bullion' | 'cricket';

function formatInr(val?: number): string {
  if (!val || !Number.isFinite(val) || val <= 0) return '—';
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
}

export function DailyUtilityHub({
  articles,
  settings,
  language,
  standalone = false,
  onBack,
  onOpenRashifalPage,
  onOpenArticle,
  onSelectCategory,
}: DailyUtilityHubProps) {
  const [activeTab, setActiveTab] = useState<UtilityTab>('rashifal');
  const [selectedRashiId, setSelectedRashiId] = useState<string>(RASHI_LIST[0].id);

  const istParts = useMemo(() => getIstDateParts(new Date()), []);
  const predictions = useMemo(() => getDailyRashifalForDate(new Date()), [istParts.dateKey]);
  const activePrediction =
    predictions.find((p) => p.rashi.id === selectedRashiId) || predictions[0];

  const bullion = settings.bullionRates;
  const hasPublisherBullion = Boolean(
    bullion &&
      ((bullion.gold24k && bullion.gold24k > 0) ||
        (bullion.gold22k && bullion.gold22k > 0) ||
        (bullion.silver1kg && bullion.silver1kg > 0))
  );

  const cricket = settings.liveCricket;
  const hasActiveCricketCard = Boolean(
    cricket && cricket.active && (cricket.team1 || cricket.matchTitle)
  );

  const cricketArticles = useMemo(() => {
    const sports = articles.filter(
      (a) => a.status === 'published' && a.category === 'khel'
    );
    const cricketFirst = [
      ...sports.filter((a) =>
        /क्रिकेट|cricket|ipl|bcci|icc|टेस्ट|वनडे|टी20|t20|कोहली|रोहित|मैच/i.test(
          `${a.title} ${a.summary} ${(a.tags || []).join(' ')}`
        )
      ),
      ...sports.filter(
        (a) =>
          !/क्रिकेट|cricket|ipl|bcci|icc|टेस्ट|वनडे|टी20|t20|कोहली|रोहित|मैच/i.test(
            `${a.title} ${a.summary} ${(a.tags || []).join(' ')}`
          )
      ),
    ];
    return cricketFirst.slice(0, 4);
  }, [articles]);

  const bullionArticles = useMemo(() => {
    const biz = articles.filter(
      (a) => a.status === 'published' && a.category === 'business'
    );
    const goldFirst = [
      ...biz.filter((a) =>
        /सोना|चांदी|सर्राफा|gold|silver|bullion|बाजार|सेंसेक्स|महंगाई/i.test(
          `${a.title} ${a.summary} ${(a.tags || []).join(' ')}`
        )
      ),
      ...biz.filter(
        (a) =>
          !/सोना|चांदी|सर्राफा|gold|silver|bullion|बाजार|सेंसेक्स|महंगाई/i.test(
            `${a.title} ${a.summary} ${(a.tags || []).join(' ')}`
          )
      ),
    ];
    return goldFirst.slice(0, 4);
  }, [articles]);

  if (standalone) {
    return (
      <div className="w-full max-w-[1280px] mx-auto px-3 sm:px-5 py-6 space-y-6 pb-20 md:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 hover:text-[#D90429]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>होमपेज पर वापस जाएं</span>
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold px-3 py-1 rounded-full bg-red-50 dark:bg-red-950/40 text-[#D90429]">
            <Calendar className="w-3.5 h-3.5" />
            <span>
              {istParts.weekdayHi}, {istParts.dateLabelHi} · स्वामी ग्रह: {istParts.dayPlanetHi}
            </span>
          </span>
        </div>

        <header className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-6 shadow-xs">
          <div className="flex items-center gap-2 text-[#D90429] text-[12px] font-extrabold uppercase tracking-wider">
            <Sparkles className="w-4 h-4" />
            <span>MediaMintNews दैनिक ज्योतिष डेस्क</span>
          </div>
          <h1 className="text-[24px] sm:text-[30px] font-extrabold text-[#0D1B3E] dark:text-white mt-1">
            आज का दैनिक राशिफल ({istParts.dateLabelHi})
          </h1>
          <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
            मेष से मीन तक सभी 12 राशियों का आज का संपूर्ण दैनिक राशिफल — करियर, आर्थिक स्थिति, पारिवारिक जीवन, स्वास्थ्य, शुभ रंग, शुभ अंक और आज का उपाय। यह पृष्ठ प्रतिदिन भारतीय समयानुसार (IST) स्वतः अपडेट होता है।
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {predictions.map((pred) => (
            <article
              key={pred.rashi.id}
              className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
                  <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded-xl bg-[#0D1B3E] text-white flex items-center justify-center text-lg font-bold shrink-0">
                      {pred.rashi.symbol}
                    </span>
                    <div>
                      <h2 className="text-[17px] font-extrabold text-[#0D1B3E] dark:text-white">
                        {pred.rashi.nameHi} राशि ({pred.rashi.nameEn})
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        तत्व: {pred.rashi.elementHi} · स्वामी: {pred.rashi.rulerHi}
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11.5px] font-extrabold tabular-nums">
                    भाग्य {pred.luckPercent}%
                  </span>
                </div>

                <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed mt-3">
                  {pred.overview}
                </p>

                <div className="mt-3 space-y-1.5 text-[12.5px] text-slate-600 dark:text-slate-300">
                  <p>
                    <strong className="text-[#0D1B3E] dark:text-white">करियर:</strong> {pred.career}
                  </p>
                  <p>
                    <strong className="text-[#0D1B3E] dark:text-white">आर्थिक:</strong> {pred.finance}
                  </p>
                  <p>
                    <strong className="text-[#0D1B3E] dark:text-white">परिवार:</strong> {pred.family}
                  </p>
                  <p>
                    <strong className="text-[#0D1B3E] dark:text-white">स्वास्थ्य:</strong> {pred.health}
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700 space-y-2">
                <div className="grid grid-cols-3 gap-1.5 text-center text-[11.5px]">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/80 p-1.5">
                    <span className="text-slate-500 block text-[10px]">शुभ रंग</span>
                    <strong className="text-[#0D1B3E] dark:text-white">{pred.luckyColor}</strong>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/80 p-1.5">
                    <span className="text-slate-500 block text-[10px]">शुभ अंक</span>
                    <strong className="text-[#D90429] tabular-nums">{pred.luckyNumber}</strong>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/80 p-1.5">
                    <span className="text-slate-500 block text-[10px]">शुभ समय</span>
                    <strong className="text-[#0D1B3E] dark:text-white text-[10.5px]">
                      {pred.luckyTime.replace(' बजे', '')}
                    </strong>
                  </div>
                </div>
                <p className="text-[11.5px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 rounded-lg px-2.5 py-1.5">
                  <strong>उपाय:</strong> {pred.remedy}
                </p>
              </div>
            </article>
          ))}
        </div>

        <p className="text-[12px] text-slate-500 dark:text-slate-400 text-center">
          नोट: दैनिक राशिफल सामान्य ज्योतिषीय गणना और सांस्कृतिक जानकारी के उद्देश्य से प्रकाशित किया जाता है। किसी भी वित्तीय या स्वास्थ्य संबंधी निर्णय के लिए विशेषज्ञ की सलाह लें।
        </p>
      </div>
    );
  }

  return (
    <section
      key="daily_utility"
      aria-label="दैनिक राशिफल, सोना-चांदी भाव और लाइव क्रिकेट डेस्क"
      className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden"
    >
      {/* Top Tab Header matching MediaMintNews Navy + Red design */}
      <div className="bg-[#0D1B3E] text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('rashifal')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] sm:text-[13.5px] font-extrabold transition-colors ${
              activeTab === 'rashifal'
                ? 'bg-[#D90429] text-white shadow-xs'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'दैनिक राशिफल' : 'Daily Horoscope'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bullion')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] sm:text-[13.5px] font-extrabold transition-colors ${
              activeTab === 'bullion'
                ? 'bg-[#D90429] text-white shadow-xs'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'सोना-चांदी भाव' : 'Gold & Silver'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cricket')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] sm:text-[13.5px] font-extrabold transition-colors ${
              activeTab === 'cricket'
                ? 'bg-[#D90429] text-white shadow-xs'
                : 'bg-white/10 text-slate-200 hover:bg-white/20'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'लाइव क्रिकेट डेस्क' : 'Cricket Desk'}</span>
            {hasActiveCricketCard && cricket?.isLive && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>
        </div>

        <span className="text-[11.5px] text-slate-300 font-semibold">
          {istParts.weekdayHi}, {istParts.dateLabelHi} (IST)
        </span>
      </div>

      {/* TAB 1: DAILY RASHIFAL (Auto-updates daily at midnight IST, 0 API) */}
      {activeTab === 'rashifal' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[17px] sm:text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
                आज का दैनिक राशिफल — {istParts.dateLabelHi}
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                अपनी राशि चुनें · प्रतिदिन भारतीय समयानुसार स्वतः अपडेट (स्वामी ग्रह: {istParts.dayPlanetHi})
              </p>
            </div>
            {onOpenRashifalPage && (
              <button
                type="button"
                onClick={onOpenRashifalPage}
                className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#D90429] hover:underline"
              >
                <span>सभी 12 राशियाँ एक साथ पढ़ें</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* 12 Rashi Selector Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
            {RASHI_LIST.map((r) => {
              const selected = r.id === activePrediction.rashi.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRashiId(r.id)}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl border text-center transition-colors ${
                    selected
                      ? 'bg-[#D90429] border-[#D90429] text-white shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-[#0D1B3E] dark:text-slate-200 hover:border-[#D90429]'
                  }`}
                >
                  <span className="text-[16px] leading-none">{r.symbol}</span>
                  <span className="text-[11.5px] font-extrabold mt-1 truncate max-w-full">
                    {r.nameHi}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Rashi Detail Card */}
          <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-9 h-9 rounded-lg bg-[#0D1B3E] text-white flex items-center justify-center text-lg font-bold">
                  {activePrediction.rashi.symbol}
                </span>
                <div>
                  <h3 className="text-[17px] font-extrabold text-[#0D1B3E] dark:text-white">
                    {activePrediction.rashi.nameHi} राशिफल ({activePrediction.rashi.nameEn})
                  </h3>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    नामाक्षर: {activePrediction.rashi.lettersHi} · तत्व: {activePrediction.rashi.elementHi} · स्वामी: {activePrediction.rashi.rulerHi}
                  </p>
                </div>
              </div>

              <p className="text-[13.5px] text-slate-800 dark:text-slate-100 leading-relaxed font-medium">
                {activePrediction.overview}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-[12.5px]">
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700">
                  <span className="font-extrabold text-[#D90429] block text-[11.5px]">
                    करियर एवं व्यापार
                  </span>
                  <p className="text-slate-700 dark:text-slate-200 mt-0.5 leading-snug">
                    {activePrediction.career}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700">
                  <span className="font-extrabold text-[#0D1B3E] dark:text-sky-300 block text-[11.5px]">
                    आर्थिक स्थिति
                  </span>
                  <p className="text-slate-700 dark:text-slate-200 mt-0.5 leading-snug">
                    {activePrediction.finance}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700">
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-400 block text-[11.5px]">
                    परिवार एवं रिश्ते
                  </span>
                  <p className="text-slate-700 dark:text-slate-200 mt-0.5 leading-snug">
                    {activePrediction.family}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700">
                  <span className="font-extrabold text-amber-700 dark:text-amber-400 block text-[11.5px]">
                    स्वास्थ्य सलाह
                  </span>
                  <p className="text-slate-700 dark:text-slate-200 mt-0.5 leading-snug">
                    {activePrediction.health}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-4 flex flex-col justify-between gap-3 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-slate-500">आज का भाग्य स्कोर</span>
                  <span className="text-[15px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {activePrediction.luckPercent}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-[#D90429] rounded-full transition-all"
                    style={{ width: `${activePrediction.luckPercent}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80">
                    <span className="text-[10.5px] text-slate-500 block">शुभ रंग</span>
                    <span className="text-[13px] font-extrabold text-[#0D1B3E] dark:text-white">
                      {activePrediction.luckyColor}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80">
                    <span className="text-[10.5px] text-slate-500 block">शुभ अंक</span>
                    <span className="text-[13px] font-extrabold text-[#D90429] tabular-nums">
                      {activePrediction.luckyNumber}
                    </span>
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80">
                  <span className="text-[10.5px] text-slate-500 block">शुभ समय</span>
                  <span className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-white">
                    {activePrediction.luckyTime}
                  </span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-[12px] text-amber-900 dark:text-amber-200">
                <strong className="block mb-0.5">आज का उपाय:</strong>
                {activePrediction.remedy}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GOLD & SILVER DESK (Zero Paid API, Zero Fabricated Fake Rates) */}
      {activeTab === 'bullion' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[17px] sm:text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
                आज का सोना-चांदी भाव ({bullion?.city || 'रायपुर / छत्तीसगढ़ सर्राफा'})
              </h2>
              <p className="text-[12px] text-slate-500 dark:text-slate-400">
                {hasPublisherBullion && bullion?.updatedAt
                  ? `संपादकीय डेस्क अपडेट: ${formatArticleDateTime(bullion.updatedAt)}`
                  : 'बिना किसी अनुमानित या नकली दर के — केवल सत्यापित सर्राफा अपडेट एवं आधिकारिक संदर्भ'}
              </p>
            </div>
            <a
              href="https://ibjarates.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[12px] font-bold transition-colors"
            >
              <span>आधिकारिक IBJA लाइव दरें देखें</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          {hasPublisherBullion ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: '24 कैरेट सोना (10 ग्राम)', val: formatInr(bullion?.gold24k), sub: '99.9% शुद्धता' },
                  { label: '22 कैरेट सोना (10 ग्राम)', val: formatInr(bullion?.gold22k), sub: 'ज्वेलरी मानक (916)' },
                  { label: '18 कैरेट सोना (10 ग्राम)', val: formatInr(bullion?.gold18k), sub: '75% शुद्धता' },
                  { label: 'चांदी (1 किलोग्राम)', val: formatInr(bullion?.silver1kg), sub: '999 फाइन सिल्वर' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl bg-amber-50/70 dark:bg-slate-800/80 border border-amber-200/80 dark:border-slate-700 p-3.5"
                  >
                    <p className="text-[11.5px] font-bold text-slate-600 dark:text-slate-300">
                      {item.label}
                    </p>
                    <p className="text-[20px] sm:text-[22px] font-extrabold text-[#0D1B3E] dark:text-amber-300 mt-1 tabular-nums">
                      {item.val}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.sub}</p>
                  </div>
                ))}
              </div>
              {(bullion?.changeNote || bullion?.sourceNote) && (
                <div className="text-[12px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span>{bullion?.changeNote || 'स्थानीय टैक्स (3% GST) एवं मेकिंग चार्ज अलग से लागू हो सकते हैं।'}</span>
                  <span className="text-[11px] text-slate-500">
                    स्रोत: {bullion?.sourceNote || 'IBJA / रायपुर सर्राफा संदर्भ'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 p-4 text-[13px] text-amber-950 dark:text-amber-200 space-y-2">
              <p className="font-bold">
                आज का सत्यापित सर्राफा भाव अभी संपादकीय डेस्क द्वारा अपडेट किया जा रहा है।
              </p>
              <p className="text-[12.5px] leading-relaxed">
                MediaMintNews पत्रकारिता मानकों के तहत कभी भी अनुमानित या नकली बाज़ार भाव नहीं दिखाता। नवीनतम आधिकारिक सोना-चांदी दरों के लिए ऊपर दिए गए <strong>IBJA</strong> लिंक पर जाएं या नीचे बिजनेस व बाज़ार की ताज़ा खबरें पढ़ें। (एडमिन पैनल → Settings से 10 सेकंड में आज का भाव प्रकाशित किया जा सकता है।)
              </p>
            </div>
          )}

          {bullionArticles.length > 0 && (
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[14px] font-extrabold text-[#0D1B3E] dark:text-white">
                  बिजनेस, बाज़ार एवं सर्राफा से जुड़ी ताज़ा खबरें
                </h3>
                <button
                  type="button"
                  onClick={() => onSelectCategory('business')}
                  className="text-[12px] font-bold text-[#D90429] hover:underline"
                >
                  सभी बिजनेस खबरें →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {bullionArticles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => onOpenArticle(art)}
                    className="group text-left rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50/60 dark:bg-slate-800/50 hover:border-[#D90429] transition-colors"
                  >
                    <NewsImage
                      src={resolveArticleThumbnail(art)}
                      alt={art.title}
                      aspectClass="aspect-[16/10]"
                      className="w-full"
                      focalPoint={art.imageFocalPoint}
                    />
                    <div className="p-2.5">
                      <h4 className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] line-clamp-2 leading-snug">
                        {art.title}
                      </h4>
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        {formatRelativeTime(art.publishedAt)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE CRICKET DESK (Live CricTimes Scoreboard Widget + Editorial Cricket Coverage) */}
      {activeTab === 'cricket' && (
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#D90429] text-white text-[10px] font-extrabold tracking-wide">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE SCORE
                </span>
                <h2 className="text-[17px] sm:text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
                  लाइव क्रिकेट स्कोर एवं खेल समाचार डेस्क
                </h2>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-slate-400 mt-0.5">
                ऑटो-अपडेट लाइव मैच स्कोरबोर्ड, ताज़ा क्रिकेट अपडेट और आधिकारिक मैच सेंटर
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="https://www.bcci.tv/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[12px] font-bold text-[#0D1B3E] dark:text-white hover:border-[#D90429]"
              >
                <span>BCCI मैच सेंटर</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://www.icc-cricket.com/matches"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[12px] font-bold transition-colors"
              >
                <span>ICC लाइव स्कोर</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {hasActiveCricketCard && (
            <div className="rounded-xl bg-[#0D1B3E] text-white p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {cricket?.isLive && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#D90429] text-[11px] font-extrabold">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      LIVE
                    </span>
                  )}
                  <span className="text-[12px] font-bold text-amber-300">
                    {cricket?.series || 'अंतरराष्ट्रीय / घरेलू क्रिकेट'}
                  </span>
                </div>
                {cricket?.updatedAt && (
                  <span className="text-[11px] text-slate-300">
                    अपडेट: {formatRelativeTime(cricket.updatedAt)}
                  </span>
                )}
              </div>

              {cricket?.matchTitle && (
                <h3 className="text-[16px] sm:text-[18px] font-extrabold">
                  {cricket.matchTitle}
                </h3>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg bg-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[14px]">
                    {cricket?.team1 || 'टीम 1'}
                  </span>
                  <span className="font-extrabold text-[16px] text-amber-300 tabular-nums">
                    {cricket?.score1 || '—'}
                  </span>
                </div>
                <div className="rounded-lg bg-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-extrabold text-[14px]">
                    {cricket?.team2 || 'टीम 2'}
                  </span>
                  <span className="font-extrabold text-[16px] text-amber-300 tabular-nums">
                    {cricket?.score2 || '—'}
                  </span>
                </div>
              </div>

              {(cricket?.statusText || cricket?.venue) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-slate-200 pt-1 border-t border-white/15">
                  <span className="font-semibold">{cricket?.statusText}</span>
                  {cricket?.venue && (
                    <span className="text-slate-300">{cricket.venue}</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Embedded Auto-Updating CricTimes Live Scoreboard Widget */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white shadow-xs">
            <div className="bg-[#0D1B3E] px-3.5 py-2 flex items-center justify-between text-white">
              <span className="text-[12px] font-extrabold tracking-wide flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#D90429] animate-pulse" />
                लाइव क्रिकेट स्कोरबोर्ड (Auto-Updating)
              </span>
              <a
                href="https://widget.crictimes.org/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-bold text-slate-300 hover:text-white inline-flex items-center gap-1"
              >
                <span>फुल व्यू</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <iframe
              src="https://widget.crictimes.org/"
              title="लाइव क्रिकेट स्कोरबोर्ड - MediaMintNews"
              className="w-full min-h-[450px] border-0 block bg-white"
              frameBorder={0}
              scrolling="yes"
              loading="lazy"
            />
          </div>

          {cricketArticles.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-[14px] font-extrabold text-[#0D1B3E] dark:text-white">
                  ताज़ा क्रिकेट एवं खेल खबरें
                </h3>
                <button
                  type="button"
                  onClick={() => onSelectCategory('khel')}
                  className="text-[12px] font-bold text-[#D90429] hover:underline"
                >
                  सभी खेल खबरें →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {cricketArticles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => onOpenArticle(art)}
                    className="group text-left rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50/60 dark:bg-slate-800/50 hover:border-[#D90429] transition-colors"
                  >
                    <NewsImage
                      src={resolveArticleThumbnail(art)}
                      alt={art.title}
                      aspectClass="aspect-[16/10]"
                      className="w-full"
                      focalPoint={art.imageFocalPoint}
                    />
                    <div className="p-2.5">
                      <h4 className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] line-clamp-2 leading-snug">
                        {art.title}
                      </h4>
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        {formatRelativeTime(art.publishedAt)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
