import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Cpu,
  Eye,
  Globe,
  GraduationCap,
  HeartPulse,
  Landmark,
  Mail,
  Megaphone,
  Play,
  ShieldAlert,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type {
  Advertisement,
  Article,
  Category,
  LanguageMode,
  SiteSettings,
} from '../types/cms';
import {
  formatArticleDateShort,
  formatArticleDateTime,
  formatRelativeTime,
  formatViews,
  getCategoryBadgeColor,
  getCategoryName,
} from '../utils/formatters';
import { NewsImage } from './NewsImage';

interface HomePortalProps {
  articles: Article[];
  categories: Category[];
  ads: Advertisement[];
  settings: SiteSettings;
  language: LanguageMode;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (slug: string, subcategory?: string) => void;
  onPlayVideo: (article: Article) => void;
  onOpenCitizen: () => void;
  onSubscribeNewsletter: (email: string) => void;
}

/** Custom compact SVG silhouettes matching the Chhattisgarh & India icons in the mockup */
function ChhattisgarhIcon() {
  return (
    <svg viewBox="0 0 36 36" className="w-8 h-8 text-[#EA580C]" fill="currentColor" aria-hidden="true">
      <path d="M19 3c2.5 0 5.5 2 5 4.8-.4 2.2-2.6 3.5-2.6 5.7 0 2 2.2 3.2 2 5.5-.2 2.5-2.8 4.2-3.5 6.8-.6 2.1-.4 5.2-2.2 6.8-1.5 1.3-3.5-.5-4.2-2.4-.8-2.2.4-4.5-.5-6.6-.9-2-3.2-2.8-3.4-5.2-.2-2.2 1.8-3.8 2.4-6 .5-1.9-.6-4.1.8-5.7C14.1 5.3 16.5 3 19 3z" />
    </svg>
  );
}

function IndiaMapIcon() {
  return (
    <svg viewBox="0 0 36 36" className="w-8 h-8 text-[#F97316]" fill="currentColor" aria-hidden="true">
      <path d="M16 3l3.2 2.2 2.4-.8 1.4 3.2-2 2.4 2.8 2.2 4.2.8 1.5 2.4-2.5 2.8-3.4-.6-2.4 3.8-1.6 5.2-2.6 6.2-1.8.2-2.4-6.4-2.2-4.8-3.4-1.8-.4-2.8 2.6-2.2-.8-2.4 3.6-2.4 1.6-3.2L16 3z" />
    </svg>
  );
}

export function HomePortal({
  articles,
  categories,
  ads,
  settings,
  language,
  onOpenArticle,
  onSelectCategory,
  onPlayVideo,
  onOpenCitizen,
  onSubscribeNewsletter,
}: HomePortalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);

  const published = articles.filter((a) => a.status === 'published');

  // Featured Slider (Left Hero Card)
  const featuredSlides = published.filter((a) => a.isFeatured).slice(0, 4);
  const slides = featuredSlides.length > 0 ? featuredSlides : published.slice(0, 3);
  const activeSlide = slides[slideIdx % Math.max(1, slides.length)];

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [slides.length]);

  // Middle Stack (3 cards: Desh, Khel, Technology or next 3 non-slide stories)
  const middlePreferredIds = [
    'desh-viksit-bharat-2047',
    'khel-india-series-lead-rohit-century',
    'tech-india-ai-startups-3x-funding',
  ];
  const middleCards: Article[] = [];
  for (const id of middlePreferredIds) {
    const found = published.find((a) => a.id === id);
    if (found && found.id !== activeSlide?.id) middleCards.push(found);
  }
  for (const a of published) {
    if (middleCards.length >= 3) break;
    if (a.id !== activeSlide?.id && !middleCards.some((m) => m.id === a.id)) {
      middleCards.push(a);
    }
  }

  // Right Red Top News Card (5 items)
  const topNewsPreferredIds = [
    'top-cg-new-industrial-policy',
    'top-mahasamund-200-jobs',
    'top-openai-new-ai-model',
    'top-ipl-2027-hosting-update',
    'top-winter-flu-viral-doctor-advice',
  ];
  const topNews: Article[] = [];
  for (const id of topNewsPreferredIds) {
    const found = published.find((a) => a.id === id);
    if (found) topNews.push(found);
  }
  for (const a of published.filter((x) => x.isTrending)) {
    if (topNews.length >= 5) break;
    if (!topNews.some((t) => t.id === a.id)) topNews.push(a);
  }

  // Chhattisgarh News 3-card Grid
  const cgPreferredIds = [
    'cg-chitrakote-waterfall-tourists',
    'cg-dhan-kharidi-farmers-relief',
    'cg-mahasamund-hospital-facilities',
  ];
  const cgCards: Article[] = [];
  for (const id of cgPreferredIds) {
    const found = published.find((a) => a.id === id);
    if (found) cgCards.push(found);
  }
  for (const a of published.filter((x) => x.category === 'chhattisgarh')) {
    if (cgCards.length >= 3) break;
    if (!cgCards.some((c) => c.id === a.id) && a.id !== slides[0]?.id) {
      cgCards.push(a);
    }
  }

  // Video News Highlight
  const videoHighlight =
    published.find((a) => a.isVideo) || published[published.length - 1];

  // Editor's Picks & Fact Check
  const editorPicks = published.filter((a) => a.isEditorPick).slice(0, 4);
  const factChecks = published.filter((a) => a.category === 'fact-check').slice(0, 2);

  // Active Homepage Ad
  const homepageAd = ads.find((ad) => ad.active && ad.slot === 'homepage');

  const quickCategoryTiles = [
    { slug: 'chhattisgarh', labelHi: 'छत्तीसगढ़', labelEn: 'Chhattisgarh', icon: <ChhattisgarhIcon /> },
    { slug: 'desh', labelHi: 'देश', labelEn: 'National', icon: <IndiaMapIcon /> },
    { slug: 'duniya', labelHi: 'दुनिया', labelEn: 'World', icon: <Globe className="w-7 h-7 text-[#2563EB]" strokeWidth={1.8} /> },
    { slug: 'rajneeti', labelHi: 'राजनीति', labelEn: 'Politics', icon: <Landmark className="w-7 h-7 text-[#DC2626]" strokeWidth={1.8} /> },
    { slug: 'business', labelHi: 'बिजनेस', labelEn: 'Business', icon: <BarChart3 className="w-7 h-7 text-[#EA580C]" strokeWidth={1.8} /> },
    { slug: 'khel', labelHi: 'खेल', labelEn: 'Sports', icon: <Trophy className="w-7 h-7 text-[#F59E0B]" strokeWidth={1.8} /> },
    { slug: 'manoranjan', labelHi: 'मनोरंजन', labelEn: 'Entertainment', icon: <Clapperboard className="w-7 h-7 text-[#E11D48]" strokeWidth={1.8} /> },
    { slug: 'technology', labelHi: 'टेक्नोलॉजी', labelEn: 'Tech', icon: <Cpu className="w-7 h-7 text-[#EA580C]" strokeWidth={1.8} /> },
    { slug: 'shiksha', labelHi: 'शिक्षा', labelEn: 'Education', icon: <GraduationCap className="w-7 h-7 text-[#1E3A8A]" strokeWidth={1.8} /> },
    { slug: 'lifestyle', labelHi: 'लाइफस्टाइल', labelEn: 'Lifestyle', icon: <HeartPulse className="w-7 h-7 text-[#DC2626]" strokeWidth={1.8} /> },
  ];

  const hidden = new Set(settings.hiddenSections || []);
  const order =
    settings.sectionOrder && settings.sectionOrder.length > 0
      ? settings.sectionOrder
      : [
          'hero_bento',
          'category_icons',
          'cg_and_video',
          'editors_factcheck',
          'ad_banner',
          'citizen_newsletter',
        ];

  const sectionRenderers: Record<string, () => ReactNode> = {
    hero_bento: () => (
      <section
        key="hero_bento"
        aria-label="मुख्य समाचार"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
      >
        {/* Left Featured Slider Card (5 cols) */}
        {activeSlide && (
          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden shadow-sm bg-[#0D1B3E] min-h-[340px] sm:min-h-[410px] flex flex-col justify-end group">
            <button
              type="button"
              onClick={() => onOpenArticle(activeSlide)}
              className="absolute inset-0 w-full h-full text-left focus-visible:outline-none"
              aria-label={activeSlide.title}
            >
              <NewsImage
                src={activeSlide.imageUrl}
                alt={activeSlide.title}
                aspectClass="w-full h-full"
                className="w-full h-full"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10" />
            </button>

            {/* Left / Right Slider Arrows */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
                  }
                  aria-label="पिछली मुख्य खबर"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/55 hover:bg-[#D90429] text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                  aria-label="अगली मुख्य खबर"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/55 hover:bg-[#D90429] text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Foreground Text Overlay */}
            <div className="relative z-10 p-5 sm:p-6 pointer-events-none">
              <span className="inline-block px-3 py-0.5 rounded-md bg-[#D90429] text-white text-[12px] font-bold">
                {getCategoryName(activeSlide.category, categories, language)}
              </span>

              <h1 className="text-[21px] sm:text-[26px] font-extrabold text-white leading-[1.3] mt-2.5 drop-shadow-xs">
                {activeSlide.title}
              </h1>

              <div className="mt-3.5 flex items-center justify-between gap-2 text-[12px] text-slate-200">
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatArticleDateTime(activeSlide.publishedAt, language)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5" />
                    {formatViews(activeSlide.views, language)}
                  </span>
                </div>

                {/* Pagination Pills */}
                <div className="flex items-center gap-1.5 pointer-events-auto">
                  {slides.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlideIdx(i)}
                      aria-label={`स्लाइड ${i + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        i === slideIdx % slides.length
                          ? 'w-5 bg-[#D90429]'
                          : 'w-3 bg-white/50 hover:bg-white/80'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Middle 3 Stacked Horizontal Cards (4 cols) */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-3">
          {middleCards.map((item) => (
            <article
              key={item.id}
              className="flex-1 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200/90 dark:border-slate-700/80 p-2.5 shadow-xs hover:shadow-md transition-shadow"
            >
              <button
                type="button"
                onClick={() => onOpenArticle(item)}
                className="group w-full h-full text-left flex items-center gap-3 focus-visible:outline-none"
              >
                <div className="w-[118px] sm:w-[132px] h-[94px] sm:h-[104px] rounded-lg overflow-hidden shrink-0">
                  <NewsImage
                    src={item.imageUrl}
                    alt={item.title}
                    aspectClass="w-full h-full"
                    className="w-full h-full"
                  />
                </div>
                <div className="flex flex-col justify-between min-w-0 flex-1 h-full py-0.5">
                  <div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${getCategoryBadgeColor(
                        item.category
                      )}`}
                    >
                      {getCategoryName(item.category, categories, language)}
                    </span>
                    <h2 className="text-[14.5px] sm:text-[15.5px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.35] mt-1.5 line-clamp-2 transition-colors">
                      {item.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-3 text-[11.5px] text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(item.publishedAt, language)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {formatViews(item.views, language)}
                    </span>
                  </div>
                </div>
              </button>
            </article>
          ))}
        </div>

        {/* Right Crimson-Headed Top News Box (3 cols) */}
        <aside className="lg:col-span-3 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs flex flex-col">
          <div className="bg-gradient-to-r from-[#D90429] to-[#B80322] text-white px-4 py-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            <h2 className="text-[16px] font-extrabold tracking-tight">
              {language === 'hi' ? 'टॉप न्यूज़' : 'Top News'}
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/80 px-3.5 py-1 flex-1 flex flex-col justify-between">
            {topNews.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => onOpenArticle(story)}
                className="group w-full text-left py-2.5 flex items-start gap-2.5 focus-visible:outline-none"
              >
                <span className="w-6 h-6 rounded-full bg-[#D90429] text-white text-[12px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-[13.5px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.4] transition-colors line-clamp-2">
                  {story.title}
                </span>
              </button>
            ))}
          </div>
        </aside>
      </section>
    ),

    category_icons: () => (
      <section key="category_icons" aria-label="त्वरित श्रेणी चयन">
        <div className="grid grid-cols-5 lg:grid-cols-10 gap-2.5 sm:gap-3">
          {quickCategoryTiles.map((tile) => (
            <button
              key={tile.slug}
              type="button"
              onClick={() => onSelectCategory(tile.slug)}
              className="group bg-white dark:bg-[#1E293B] border border-slate-200/90 dark:border-slate-700/80 rounded-xl py-3 px-2 flex flex-col items-center justify-center gap-1.5 shadow-xs hover:shadow-md hover:border-[#D90429]/50 transition-all"
            >
              <div className="transform group-hover:-translate-y-0.5 transition-transform">
                {tile.icon}
              </div>
              <span className="text-[12px] sm:text-[13px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] whitespace-nowrap">
                {language === 'hi' ? tile.labelHi : tile.labelEn}
              </span>
            </button>
          ))}
        </div>
      </section>
    ),

    cg_and_video: () => (
      <section
        key="cg_and_video"
        aria-label="छत्तीसगढ़ की खबरें और वीडियो न्यूज़"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Left 8 cols: छत्तीसगढ़ की खबरें (Exact Match to Mockup!) */}
        <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-5 bg-[#D90429] -skew-x-12 inline-block rounded-xs" />
                <span className="w-1.5 h-5 bg-[#D90429] -skew-x-12 inline-block rounded-xs" />
              </span>
              <h2 className="text-[19px] sm:text-[21px] font-extrabold text-[#0D1B3E] dark:text-white border-b-2 border-[#D90429] pb-0.5">
                {language === 'hi' ? 'छत्तीसगढ़ की खबरें' : 'Chhattisgarh News'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onSelectCategory('chhattisgarh')}
              className="inline-flex items-center gap-1 text-[13.5px] font-bold text-[#D90429] hover:underline whitespace-nowrap"
            >
              <span>{language === 'hi' ? 'और देखें' : 'View More'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {cgCards.map((card) => (
              <article key={card.id} className="flex flex-col">
                <button
                  type="button"
                  onClick={() => onOpenArticle(card)}
                  className="group text-left flex flex-col flex-1 focus-visible:outline-none"
                >
                  <div className="relative rounded-xl overflow-hidden">
                    <NewsImage
                      src={card.imageUrl}
                      alt={card.title}
                      aspectClass="aspect-[16/10]"
                    />
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#D90429] text-white text-[11px] font-bold">
                      {card.subcategory || 'छत्तीसगढ़'}
                    </span>
                  </div>

                  <h3 className="text-[15px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.38] mt-2.5 line-clamp-2 transition-colors">
                    {card.title}
                  </h3>

                  <div className="mt-auto pt-2 flex items-center gap-3 text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatArticleDateShort(card.publishedAt, language)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {formatViews(card.views, language)}
                    </span>
                  </div>
                </button>
              </article>
            ))}
          </div>
        </div>

        {/* Right 4 cols: वीडियो न्यूज़ (Exact Match to Mockup!) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
            <div className="flex items-center gap-2">
              <span className="w-6 h-5 rounded bg-[#D90429] text-white inline-flex items-center justify-center">
                <Play className="w-3 h-3 fill-current" />
              </span>
              <h2 className="text-[19px] sm:text-[21px] font-extrabold text-[#0D1B3E] dark:text-white border-b-2 border-[#D90429] pb-0.5">
                {language === 'hi' ? 'वीडियो न्यूज़' : 'Video News'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onSelectCategory('video')}
              className="text-[13px] font-bold text-[#D90429] hover:underline"
            >
              {language === 'hi' ? 'सभी' : 'All'}
            </button>
          </div>

          {videoHighlight && (
            <button
              type="button"
              onClick={() => onPlayVideo(videoHighlight)}
              className="group text-left flex-1 flex flex-col focus-visible:outline-none"
            >
              <div className="relative rounded-xl overflow-hidden">
                <NewsImage
                  src={videoHighlight.imageUrl}
                  alt={videoHighlight.title}
                  aspectClass="aspect-[16/10]"
                />
                <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                  <span className="w-14 h-14 rounded-full bg-[#D90429]/95 group-hover:scale-105 text-white flex items-center justify-center shadow-lg transition-transform ring-4 ring-white/40">
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </span>
                </div>
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[11.5px] font-bold tabular-nums">
                  {videoHighlight.videoDuration || '04:36'}
                </span>
              </div>

              <h3 className="text-[16.5px] font-extrabold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-[1.38] mt-3 transition-colors">
                {videoHighlight.title}
              </h3>

              <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2">
                {videoHighlight.summary}
              </p>
            </button>
          )}
        </div>
      </section>
    ),

    editors_factcheck: () => (
      <section
        key="editors_factcheck"
        aria-label="संपादक की पसंद और फैक्ट चेक"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
            <h2 className="text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
              {language === 'hi' ? 'संपादक की पसंद एवं ताज़ा खबरें' : "Editor's Picks & Latest"}
            </h2>
            <button
              type="button"
              onClick={() => onSelectCategory('sarkari-naukri')}
              className="text-[13px] font-bold text-[#D90429] hover:underline"
            >
              सरकारी नौकरी (CGPSC / Vyapam) →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {editorPicks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenArticle(item)}
                className="group text-left flex items-start gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="w-24 h-20 rounded-lg overflow-hidden shrink-0">
                  <NewsImage
                    src={item.imageUrl}
                    alt={item.title}
                    aspectClass="w-full h-full"
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-bold text-[#D90429]">
                    {getCategoryName(item.category, categories, language)} · {item.location}
                  </span>
                  <h3 className="text-[14px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug mt-0.5 line-clamp-2">
                    {item.title}
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                    {formatRelativeTime(item.publishedAt, language)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Fact Check Desk */}
        <div className="lg:col-span-4 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#D90429]" />
                <h2 className="text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
                  फैक्ट चेक डेस्क
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('fact-check')}
                className="text-[12.5px] font-bold text-[#D90429] hover:underline"
              >
                सभी जांच
              </button>
            </div>

            <div className="space-y-3">
              {factChecks.map((fc) => (
                <button
                  key={fc.id}
                  type="button"
                  onClick={() => onOpenArticle(fc)}
                  className="group w-full text-left p-3 rounded-xl bg-red-50/70 dark:bg-red-950/25 border border-red-200/70 dark:border-red-900/50 hover:border-[#D90429] transition-colors"
                >
                  {fc.factCheckVerdict && (
                    <span className="inline-block px-2 py-0.5 rounded bg-[#D90429] text-white text-[10.5px] font-bold mb-1.5">
                      निष्कर्ष: {fc.factCheckVerdict}
                    </span>
                  )}
                  <h3 className="text-[14.5px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug">
                    {fc.title}
                  </h3>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                    {fc.summary}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCitizen}
            className="mt-4 w-full py-2.5 rounded-lg border border-[#0D1B3E] dark:border-slate-500 text-[13px] font-bold text-[#0D1B3E] dark:text-slate-100 hover:bg-[#0D1B3E] hover:text-white transition-colors"
          >
            किसी वायरल दावे की जांच कराएं
          </button>
        </div>
      </section>
    ),

    ad_banner: () =>
      homepageAd ? (
        <section key="ad_banner" aria-label="विज्ञापन">
          <div className="bg-gradient-to-r from-[#0D1B3E] via-[#172B5E] to-[#0D1B3E] text-white rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
            <div>
              <span className="text-[11px] font-semibold tracking-wider uppercase text-amber-300">
                प्रायोजित · {homepageAd.advertiser}
              </span>
              <h3 className="text-[17px] sm:text-[19px] font-extrabold mt-1">
                {homepageAd.headline}
              </h3>
              {homepageAd.subtext && (
                <p className="text-[13px] text-slate-300 mt-1">
                  {homepageAd.subtext}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onOpenCitizen}
              className="px-5 py-2.5 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              संपर्क करें
            </button>
          </div>
        </section>
      ) : null,

    citizen_newsletter: () => (
      <section
        key="citizen_newsletter"
        className="grid grid-cols-1 md:grid-cols-2 gap-5"
      >
        {/* Citizen Journalism */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-5 flex items-center justify-between gap-4 shadow-xs">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[#D90429] text-[12px] font-bold">
              <Megaphone className="w-4 h-4" />
              <span>नागरिक पत्रकारिता</span>
            </div>
            <h3 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white mt-1">
              अपने क्षेत्र की समस्या या खबर हमें भेजें
            </h3>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1">
              महासमुंद, रायपुर या अपने जिले की कोई भी जनसमस्या या समाचार हमारे संपादकीय डेस्क तक पहुंचाएं।
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCitizen}
            className="px-4 py-2.5 rounded-xl bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            खबर भेजें
          </button>
        </div>

        {/* Newsletter */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs">
          <div className="inline-flex items-center gap-1.5 text-[#0D1B3E] dark:text-sky-300 text-[12px] font-bold">
            <Mail className="w-4 h-4 text-[#D90429]" />
            <span>दैनिक न्यूज़लेटर</span>
          </div>
          <h3 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white mt-1">
            सुबह की टॉप 10 खबरें सीधे अपने ईमेल पर पाएं
          </h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newsletterEmail.includes('@')) return;
              onSubscribeNewsletter(newsletterEmail);
              setNewsletterEmail('');
              setNewsletterDone(true);
              setTimeout(() => setNewsletterDone(false), 3500);
            }}
            className="mt-3 flex items-center gap-2"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="अपना ईमेल पता लिखें..."
              className="flex-1 h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white focus:outline-none focus:border-[#0D1B3E]"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold whitespace-nowrap transition-colors"
            >
              सब्सक्राइब करें
            </button>
          </form>
          {newsletterDone && (
            <p className="text-[12px] font-semibold text-emerald-600 mt-2">
              धन्यवाद! MediaMintNews न्यूज़लेटर सेवा सक्रिय हो गई है।
            </p>
          )}
        </div>
      </section>
    ),
  };

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-5 py-4 space-y-5 pb-20 md:pb-12">
      {order
        .filter((key) => !hidden.has(key) && sectionRenderers[key])
        .map((key) => sectionRenderers[key]())}
    </div>
  );
}
