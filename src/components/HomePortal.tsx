import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Mail,
  MapPin,
  Megaphone,
  Play,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type {
  Advertisement,
  Article,
  Category,
  LanguageMode,
  SiteSettings,
} from '../types/cms';
import {
  CG_DISTRICTS_META,
  findDistrictByName,
  matchesDistrict,
} from '../data/cgDistrictsMeta';
import {
  formatArticleDateShort,
  formatArticleDateTime,
  formatCleanHeadline,
  formatReadingTime,
  formatRelativeTime,
  getCategoryBadgeColor,
  getCategoryName,
} from '../utils/formatters';
import { handleSpaLinkClick } from '../config/siteConfig';
import { resolveArticleThumbnail } from '../utils/imageCompression';
import { getArticlePath } from '../utils/slugUtils';
import { NewsImage } from './NewsImage';
import { TestAdSlot } from './TestAdSlot';

interface HomePortalProps {
  articles: Article[];
  recentArticles?: Article[];
  categories: Category[];
  ads: Advertisement[];
  settings: SiteSettings;
  language: LanguageMode;
  selectedDistrict?: string;
  onSelectDistrict?: (districtOrSlug: string) => void;
  onSetPreferredDistrict?: (districtName: string) => void;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (slug: string, subcategory?: string) => void;
  onPlayVideo: (article: Article) => void;
  onOpenCitizen: () => void;
  onOpenAdvertise: () => void;
  onOpenRashifal?: () => void;
  onSubscribeNewsletter: (email: string) => Promise<'subscribed' | 'already_subscribed'>;
}

const DEFAULT_SECTION_ORDER = [
  'top_ad',
  'hero_bento',
  'cg_and_video',
  'dpr_and_politics',
  'latest_feed',
  'ad_banner',
  'desh_rajneeti',
  'crime_agri_health',
  'duniya_business',
  'mid_ad',
  'khel_manoranjan',
  'tech_edu_jobs',
  'lifestyle_more',
  'editors_factcheck',
  'footer_ad',
  'citizen_newsletter',
] as const;

interface SectionHeadingProps {
  title: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

function SectionHeading({
  title,
  actionLabel,
  actionHref,
  onAction,
}: SectionHeadingProps) {
  return (
    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700 mb-3">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex gap-0.5 shrink-0" aria-hidden="true">
          <span className="w-1.5 h-4.5 bg-[#D90429] -skew-x-12 inline-block rounded-xs" />
          <span className="w-1.5 h-4.5 bg-[#0D1B3E] dark:bg-slate-400 -skew-x-12 inline-block rounded-xs" />
        </span>
        <h2 className="text-[17px] sm:text-[18.5px] font-extrabold text-[#0D1B3E] dark:text-white border-b-2 border-[#D90429] pb-0.5 truncate">
          {title}
        </h2>
      </div>
      {actionLabel && onAction && (
        actionHref ? (
          <a
            href={actionHref}
            onClick={(e) => handleSpaLinkClick(e, onAction)}
            className="inline-flex items-center gap-1 text-[12px] sm:text-[13px] font-bold text-[#D90429] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        ) : (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-1 text-[12px] sm:text-[13px] font-bold text-[#D90429] hover:underline whitespace-nowrap shrink-0"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )
      )}
    </div>
  );
}

interface CategorySpotlightProps {
  title: string;
  slug: string;
  items: Article[];
  language: LanguageMode;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (slug: string) => void;
}

function CategorySpotlightColumn({
  title,
  slug,
  items,
  language,
  onOpenArticle,
  onSelectCategory,
}: CategorySpotlightProps) {
  if (items.length === 0) return null;
  const [lead, ...rest] = items;

  return (
    <div className="min-w-0 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4 flex flex-col">
      <SectionHeading
        title={title}
        actionLabel={language === 'hi' ? 'और देखें' : 'More'}
        actionHref={`/category/${encodeURIComponent(slug)}`}
        onAction={() => onSelectCategory(slug)}
      />

      {/* Lead Story */}
      <a
        href={getArticlePath(lead)}
        onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(lead))}
        className="group text-left block w-full focus-visible:outline-none"
      >
        <div className="relative rounded-lg overflow-hidden">
          <NewsImage
            src={resolveArticleThumbnail(lead)}
            alt={lead.imageAlt || formatCleanHeadline(lead.title)}
            aspectClass="aspect-[16/9]"
            focalPoint={lead.imageFocalPoint}
          />
          <span
            className={`absolute bottom-2 left-2 px-2 py-0.5 rounded text-[11px] font-bold ${getCategoryBadgeColor(
              lead.category
            )}`}
          >
            {lead.district || lead.subcategory || lead.location}
          </span>
        </div>
        <h3 className="text-[16px] sm:text-[17px] font-extrabold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.35] mt-2 line-clamp-2 transition-colors">
          {formatCleanHeadline(lead.title)}
        </h3>
        <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
          {lead.summary}
        </p>
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {formatArticleDateShort(lead.publishedAt, language)}
          </span>
          <span className="inline-flex items-center gap-1">
            <BookOpen className="w-3 h-3" />
            {formatReadingTime(lead.readMinutes, language)}
          </span>
        </div>
      </a>

      {/* Stacked Sub-Stories */}
      {rest.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-700/80 flex-1 flex flex-col justify-between">
          {rest.slice(0, 3).map((story) => (
            <a
              key={story.id}
              href={getArticlePath(story)}
              onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(story))}
              className="group w-full text-left py-2 first:pt-0 last:pb-0 flex items-center gap-2.5 focus-visible:outline-none"
            >
              <div className="w-22 h-15 rounded-lg overflow-hidden shrink-0">
                <NewsImage
                  src={resolveArticleThumbnail(story)}
                  alt={story.imageAlt || formatCleanHeadline(story.title)}
                  aspectClass="w-full h-full"
                  className="w-full h-full"
                  focalPoint={story.imageFocalPoint}
                />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-[13.5px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.35] line-clamp-2 transition-colors">
                  {formatCleanHeadline(story.title)}
                </h4>
                <div className="flex items-center gap-2 text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  <span>{formatRelativeTime(story.publishedAt, language)}</span>
                  <span>·</span>
                  <span>{formatReadingTime(story.readMinutes, language)}</span>
                </div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

interface CompactCategoryColumnProps {
  title: string;
  slug: string;
  items: Article[];
  language: LanguageMode;
  maxSubItems?: number;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (slug: string) => void;
}

function CompactCategoryColumn({
  title,
  slug,
  items,
  language,
  maxSubItems = 3,
  onOpenArticle,
  onSelectCategory,
}: CompactCategoryColumnProps) {
  if (items.length === 0) return null;
  const [lead, ...rest] = items;

  return (
    <div className="min-w-0 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-700 mb-2.5">
        <h3 className="text-[15.5px] sm:text-[16.5px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-1.5 truncate">
          <span className="w-1.5 h-4 bg-[#D90429] rounded-xs shrink-0" />
          <span className="truncate">{title}</span>
        </h3>
        <a
          href={`/category/${encodeURIComponent(slug)}`}
          onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory(slug))}
          className="text-[12px] font-bold text-[#D90429] hover:underline whitespace-nowrap shrink-0"
        >
          {language === 'hi' ? 'सभी →' : 'All →'}
        </a>
      </div>

      <a
        href={getArticlePath(lead)}
        onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(lead))}
        className="group text-left block w-full focus-visible:outline-none"
      >
        <div className="rounded-lg overflow-hidden">
          <NewsImage
            src={resolveArticleThumbnail(lead)}
            alt={lead.imageAlt || formatCleanHeadline(lead.title)}
            aspectClass="aspect-[16/10]"
            focalPoint={lead.imageFocalPoint}
          />
        </div>
        <h4 className="text-[14px] font-extrabold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug mt-2 line-clamp-2 transition-colors">
          {formatCleanHeadline(lead.title)}
        </h4>
        <span className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1 block tabular-nums">
          {formatArticleDateShort(lead.publishedAt, language)} · {formatReadingTime(lead.readMinutes, language)}
        </span>
      </a>

      {rest.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-700/80 flex-1">
          {rest.slice(0, maxSubItems).map((story) => (
            <a
              key={story.id}
              href={getArticlePath(story)}
              onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(story))}
              className="group w-full text-left py-1.5 first:pt-0 last:pb-0 flex items-start gap-2 focus-visible:outline-none"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#D90429] shrink-0 mt-1.5" />
              <div className="min-w-0 flex-1">
                <span className="text-[13px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] leading-snug line-clamp-2 block transition-colors">
                  {formatCleanHeadline(story.title)}
                </span>
                <span className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 block tabular-nums">
                  {formatRelativeTime(story.publishedAt, language)}
                </span>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export function HomePortal({
  articles,
  recentArticles = [],
  categories,
  ads,
  settings,
  language,
  selectedDistrict = 'महासमुंद',
  onSelectDistrict,
  onSetPreferredDistrict,
  onOpenArticle,
  onSelectCategory,
  onPlayVideo,
  onOpenCitizen,
  onOpenAdvertise,
  onSubscribeNewsletter,
}: HomePortalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [latestFilter, setLatestFilter] = useState<string>('all');
  const [latestVisibleCount, setLatestVisibleCount] = useState<number>(8);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterConsent, setNewsletterConsent] = useState(true);
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);
  const [newsletterFeedback, setNewsletterFeedback] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  const published = useMemo(() => {
    const getRecencyMs = (article: Article): number => {
      const pubMs = Date.parse(article.publishedAt) || 0;
      const createdMs = Date.parse(article.createdAt || '') || 0;
      // Rescue earlier admin uploads whose publishedAt was shifted back by UTC-vs-IST datetime-local input
      if (
        article.id.startsWith('news-') &&
        createdMs > pubMs &&
        createdMs - pubMs <= 14 * 3_600_000
      ) {
        return createdMs;
      }
      return pubMs || createdMs;
    };

    return articles
      .filter((a) => a.status === 'published')
      .sort((a, b) => getRecencyMs(b) - getRecencyMs(a));
  }, [articles]);

  // Helper to prevent near-duplicate headlines inside the same compact box
  const titleFingerprint = (t: string) =>
    t
      .replace(/[^\u0900-\u097Fa-zA-Z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .slice(0, 6)
      .join(' ')
      .toLowerCase();

  // Hero Slider (Large Left Featured Card — latest 6 category-diverse published stories)
  const slides = useMemo(() => {
    const picked: Article[] = [];
    const seenCats = new Set<string>();
    const featuredRecent = published.filter((a) => a.isFeatured || a.isBreaking);
    const pool = [...featuredRecent, ...published];
    for (const a of pool) {
      if (picked.length >= 6) break;
      if (picked.some((p) => p.id === a.id)) continue;
      if (picked.length < 5 && seenCats.has(a.category)) continue;
      picked.push(a);
      seenCats.add(a.category);
    }
    for (const a of published) {
      if (picked.length >= 6) break;
      if (!picked.some((p) => p.id === a.id)) picked.push(a);
    }
    return picked;
  }, [published]);
  const leadSlideId = slides[0]?.id;
  const activeSlide = slides[slideIdx % Math.max(1, slides.length)];

  useEffect(() => {
    setSlideIdx(0);
  }, [leadSlideId]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [slides.length]);

  // Middle Stack (3 fresh, category-diverse latest cards — never pinned to stale old articles)
  const middleCards = useMemo(() => {
    const slideIds = new Set(slides.map((s) => s.id));
    const preferredCats = ['desh', 'khel', 'business', 'chhattisgarh', 'rajneeti', 'technology'];
    const picked: Article[] = [];
    for (const cat of preferredCats) {
      if (picked.length >= 3) break;
      const found = published.find(
        (a) =>
          a.category === cat &&
          !slideIds.has(a.id) &&
          !picked.some((m) => m.id === a.id)
      );
      if (found) picked.push(found);
    }
    for (const a of published) {
      if (picked.length >= 3) break;
      if (!slideIds.has(a.id) && !picked.some((m) => m.id === a.id)) {
        picked.push(a);
      }
    }
    return picked;
  }, [published, slides]);

  // Right Red Top News Card (6 fresh trending/breaking/latest stories — zero overlap with Hero Slider or Middle Stack)
  const topNews = useMemo(() => {
    const heroUsedIds = new Set<string>([
      ...slides.map((s) => s.id),
      ...middleCards.map((m) => m.id),
    ]);
    const picked: Article[] = [];
    const seenFingerprints = new Set<string>();
    const seenCats = new Map<string, number>();

    const tryAdd = (a: Article, enforceCatCap: boolean) => {
      if (picked.length >= 6) return;
      if (heroUsedIds.has(a.id) || picked.some((t) => t.id === a.id)) return;
      const fp = titleFingerprint(a.title);
      if (seenFingerprints.has(fp)) return;
      const catCount = seenCats.get(a.category) || 0;
      if (enforceCatCap && catCount >= 2) return;
      picked.push(a);
      seenFingerprints.add(fp);
      seenCats.set(a.category, catCount + 1);
    };

    // Prioritize latest breaking/trending stories from the newest articles
    for (const a of published.slice(0, 60)) {
      if (a.isBreaking || a.isTrending || a.isFeatured) tryAdd(a, true);
    }
    for (const a of published) {
      tryAdd(a, true);
    }
    for (const a of published) {
      tryAdd(a, false);
    }
    return picked;
  }, [published, slides, middleCards]);

  // Helper to fetch stories by category slug
  const getByCategory = (slug: string, limit: number, excludeIds?: Set<string>) => {
    const out: Article[] = [];
    const fps = new Set<string>();
    for (const a of published) {
      if (out.length >= limit) break;
      if (a.category !== slug) continue;
      if (excludeIds?.has(a.id)) continue;
      const fp = titleFingerprint(a.title);
      if (fps.has(fp)) continue;
      out.push(a);
      fps.add(fp);
    }
    return out;
  };

  // Latest News Feed (filterable + expandable)
  const latestPool = useMemo(() => {
    const base =
      latestFilter === 'all'
        ? published
        : published.filter((a) => a.category === latestFilter);
    return base;
  }, [published, latestFilter]);

  const latestItems = latestPool.slice(0, latestVisibleCount);

  // Featured Sidebar Top 6 (Fresh editorial/trending stories distinct from Hero)
  const mostRead = useMemo(() => {
    const heroIds = new Set<string>([
      ...slides.map((s) => s.id),
      ...middleCards.map((m) => m.id),
      ...topNews.map((t) => t.id),
    ]);
    const freshOther = published.filter((a) => !heroIds.has(a.id));
    return (freshOther.length >= 6 ? freshOther : published).slice(0, 6);
  }, [published, slides, middleCards, topNews]);

  // Preferred District Meta & Matching Local Stories (Zero fabrication)
  const preferredDistrictMeta = useMemo(
    () => findDistrictByName(selectedDistrict) || CG_DISTRICTS_META[0],
    [selectedDistrict]
  );
  const preferredDistrictStories = useMemo(
    () =>
      published
        .filter((a) => matchesDistrict(a, preferredDistrictMeta))
        .slice(0, 4),
    [published, preferredDistrictMeta]
  );

  // Chhattisgarh News (Latest 6 distinct stories prioritized dynamically by recency)
  const cgCards = useMemo(() => {
    const seenFps = new Set<string>();
    const out: Article[] = [];
    for (const x of published) {
      if (out.length >= 6) break;
      if (x.category !== 'chhattisgarh' && x.category !== 'dpr-news') continue;
      const fp = titleFingerprint(x.title);
      if (seenFps.has(fp)) continue;
      out.push(x);
      seenFps.add(fp);
    }
    return out;
  }, [published]);

  // Video & Special Reports Highlight (1 lead video + 3 quick video/special items)
  const videoPool = useMemo(() => {
    const vids = published.filter((a) => a.isVideo || Boolean(a.videoUrl));
    const specials = published.filter(
      (a) =>
        a.category === 'special-reports' && !vids.some((v) => v.id === a.id)
    );
    return [...vids, ...specials, ...published.slice(0, 4)].slice(0, 4);
  }, [published]);
  const videoHighlight = videoPool[0];
  const extraVideos = videoPool.slice(1, 4);

  // Category Blocks (Strictly deduplicated across adjacent Governance / CG Politics / Opposition columns)
  const { dprStories, cgPoliticsStories, oppositionStories } = useMemo(() => {
    const usedIds = new Set<string>();
    const pickUnique = (list: Article[], limit: number): Article[] => {
      const out: Article[] = [];
      const fps = new Set<string>();
      for (const a of list) {
        if (out.length >= limit) break;
        if (usedIds.has(a.id)) continue;
        const fp = titleFingerprint(a.title);
        if (fps.has(fp)) continue;
        out.push(a);
        usedIds.add(a.id);
        fps.add(fp);
      }
      return out;
    };

    const dpr = pickUnique(
      published.filter((a) => a.category === 'dpr-news'),
      4
    );

    const isOppositionFocused = (a: Article) => {
      const hay = `${a.title} ${a.subcategory || ''} ${(a.tags || []).join(' ')}`.toLowerCase();
      return (
        hay.includes('कांग्रेस') ||
        hay.includes('भूपेश बघेल') ||
        hay.includes('चरणदास महंत') ||
        hay.includes('दीपक बैज') ||
        hay.includes('राहुल गांधी') ||
        hay.includes('खड़गे') ||
        hay.includes('विपक्ष का') ||
        hay.includes('विपक्ष एवं') ||
        hay.includes('आदिवासी आरक्षण') ||
        hay.includes('विरोध प्रदर्शन') ||
        hay.includes('जनमुद्दा')
      );
    };

    // 1) Pick Opposition & Public Issues first from genuine Congress / Opposition stories
    //    so it NEVER shares a CM/ruling-party lead photo with Chhattisgarh Politics
    const opp = pickUnique(
      published.filter(
        (a) =>
          isOppositionFocused(a) &&
          !a.title.includes('मुख्यमंत्री साय ने बताया')
      ),
      4
    );

    // 2) Pick Chhattisgarh Politics (strictly excluding DPR and Opposition picks)
    const cgPol = pickUnique(
      published.filter(
        (a) =>
          (a.category === 'rajneeti' ||
            a.category === 'special-reports' ||
            a.category === 'chhattisgarh') &&
          (a.location.includes('छत्तीसगढ़') ||
            a.location.includes('रायपुर') ||
            a.location.includes('महासमुंद') ||
            Boolean(a.district) ||
            (a.tags || []).some((t) => t.includes('छत्तीसगढ़') || t.includes('महासमुंद') || t.includes('परिसीमन')))
      ),
      4
    );

    return {
      dprStories: dpr,
      cgPoliticsStories: cgPol,
      oppositionStories: opp,
    };
  }, [published]);

  const crimeStories = useMemo(
    () =>
      published
        .filter(
          (a) =>
            a.category === 'apradh' ||
            /पुलिस|गिरफ्तार|हत्या|हाईकोर्ट|सुप्रीम कोर्ट|कोर्ट|गबन|जांच/.test(
              `${a.title} ${(a.tags || []).join(' ')}`
            )
        )
        .slice(0, 4),
    [published]
  );
  const agriStories = useMemo(
    () =>
      published
        .filter(
          (a) =>
            a.category === 'krishi' ||
            /धान|किसान|कृषि|फसल|मंडी|खरीदी|सिंचाई|स्ट्रॉबेरी/.test(
              `${a.title} ${(a.tags || []).join(' ')}`
            )
        )
        .slice(0, 4),
    [published]
  );
  const specialReportStories = getByCategory('special-reports', 4);
  const deshStories = getByCategory('desh', 4);
  const rajneetiExclude = useMemo(
    () => new Set([...cgPoliticsStories.map((a) => a.id), ...oppositionStories.map((a) => a.id)]),
    [cgPoliticsStories, oppositionStories]
  );
  const rajneetiStories = useMemo(() => {
    const distinct = getByCategory('rajneeti', 4, rajneetiExclude);
    return distinct.length >= 4 ? distinct : getByCategory('rajneeti', 4);
  }, [published, rajneetiExclude]);
  const duniyaStories = getByCategory('duniya', 4);
  const businessStories = getByCategory('business', 4);
  const khelStories = getByCategory('khel', 4);
  const manoranjanStories = getByCategory('manoranjan', 4);
  const techStories = getByCategory('technology', 4);
  const shikshaStories = getByCategory('shiksha', 4);
  const jobsStories = getByCategory('sarkari-naukri', 4);
  const lifestyleStories = getByCategory('lifestyle', 3);
  const autoStories = getByCategory('automobile', 3);
  const dharmaStories = getByCategory('dharma', 3);
  const viralStories = getByCategory('viral', 3);

  // Editor's Picks, Explainers, Opinion & Fact Check
  const editorPicks = useMemo(() => {
    const picks = published.filter(
      (a) =>
        a.isEditorPick ||
        a.category === 'opinion' ||
        a.category === 'explainer' ||
        a.category === 'special-reports'
    );
    return (picks.length >= 4 ? picks : published).slice(0, 6);
  }, [published]);

  const factChecks = getByCategory('fact-check', 3);

  // Active CMS Ads by Slot
  const headerAd = ads.find((ad) => ad.active && ad.slot === 'header');
  const homepageAd = ads.find((ad) => ad.active && ad.slot === 'homepage');
  const sidebarAd = ads.find((ad) => ad.active && ad.slot === 'sidebar');
  const footerAd = ads.find((ad) => ad.active && ad.slot === 'footer');

  const latestFilterTabs = [
    { slug: 'all', label: language === 'hi' ? 'सभी ताज़ा' : 'All Latest' },
    { slug: 'chhattisgarh', label: language === 'hi' ? 'छत्तीसगढ़' : 'CG' },
    { slug: 'dpr-news', label: language === 'hi' ? 'शासन व विकास' : 'Governance' },
    { slug: 'desh', label: language === 'hi' ? 'देश' : 'National' },
    { slug: 'rajneeti', label: language === 'hi' ? 'राजनीति' : 'Politics' },
    { slug: 'apradh', label: language === 'hi' ? 'अपराध व कानून' : 'Crime' },
    { slug: 'krishi', label: language === 'hi' ? 'कृषि' : 'Agriculture' },
    { slug: 'business', label: language === 'hi' ? 'बिजनेस' : 'Business' },
    { slug: 'khel', label: language === 'hi' ? 'खेल' : 'Sports' },
    { slug: 'technology', label: language === 'hi' ? 'टेक्नोलॉजी' : 'Tech' },
    { slug: 'sarkari-naukri', label: language === 'hi' ? 'सरकारी नौकरी' : 'Jobs' },
  ];

  const hidden = new Set(settings.hiddenSections || []);

  // Exclude legacy duplicate category bar and removed bulky daily_utility widget from homepage
  const effectiveOrder = useMemo(() => {
    const saved = (settings.sectionOrder || []).filter(
      (k) => k !== 'category_icons' && k !== 'daily_utility'
    );
    if (saved.length >= 10) {
      const result = [...saved];
      const ensureAfter = (key: string, afterKey: string) => {
        if (!result.includes(key)) {
          const idx = result.indexOf(afterKey);
          if (idx >= 0) result.splice(idx + 1, 0, key);
          else result.push(key);
        }
      };
      ensureAfter('dpr_and_politics', 'cg_and_video');
      ensureAfter('crime_agri_health', 'desh_rajneeti');
      const missing = DEFAULT_SECTION_ORDER.filter((k) => !result.includes(k));
      return [...result, ...missing];
    }
    return [...DEFAULT_SECTION_ORDER];
  }, [settings.sectionOrder]);

  const sectionRenderers: Record<string, () => ReactNode> = {
    top_ad: () => (
      <section key="top_ad" aria-label="टॉप विज्ञापन">
        <TestAdSlot
          variant="leaderboard"
          ad={headerAd}
          settings={settings}
          fallbackIndex={0}
          sizeLabel="728×90 · Top Banner"
          onAction={onOpenAdvertise}
        />
      </section>
    ),

    hero_bento: () => (
      <section
        key="hero_bento"
        aria-label="मुख्य समाचार"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
      >
        {/* Left Featured Slider Card (5 cols) */}
        {activeSlide && (
          <div className="lg:col-span-5 relative rounded-2xl overflow-hidden shadow-sm bg-[#0D1B3E] min-h-[340px] sm:min-h-[420px] flex flex-col justify-end group">
            <a
              href={getArticlePath(activeSlide)}
              onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(activeSlide))}
              className="absolute inset-0 w-full h-full text-left focus-visible:outline-none"
              aria-label={activeSlide.title}
            >
              <NewsImage
                src={activeSlide.imageUrl}
                alt={activeSlide.imageAlt || activeSlide.title}
                aspectClass="w-full h-full"
                className="w-full h-full"
                focalPoint={activeSlide.imageFocalPoint}
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10" />
            </a>

            {/* Left / Right Slider Arrows */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((prev) => (prev - 1 + slides.length) % slides.length)
                  }
                  aria-label="पिछली मुख्य खबर"
                  className="absolute left-2.5 sm:left-3 top-[34%] sm:top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/55 hover:bg-[#D90429] text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((prev) => (prev + 1) % slides.length)}
                  aria-label="अगली मुख्य खबर"
                  className="absolute right-2.5 sm:right-3 top-[34%] sm:top-1/2 -translate-y-1/2 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-black/55 hover:bg-[#D90429] text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </>
            )}

            {/* Foreground Text Overlay */}
            <div className="relative z-10 p-5 sm:p-6 pointer-events-none">
              <span className="inline-block px-3 py-0.5 rounded-md bg-[#D90429] text-white text-[12px] font-bold">
                {getCategoryName(activeSlide.category, categories, language)}
              </span>

              <h1 className="text-[21px] sm:text-[26px] font-extrabold text-white leading-[1.3] mt-2.5 drop-shadow-xs">
                {formatCleanHeadline(activeSlide.title)}
              </h1>

              <div className="mt-3 flex items-center justify-between gap-2 text-[12px] text-slate-200">
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatArticleDateTime(activeSlide.publishedAt, language)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    {formatReadingTime(activeSlide.readMinutes, language)}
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
              <a
                href={getArticlePath(item)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(item))}
                className="group w-full h-full text-left flex items-center gap-3 focus-visible:outline-none"
              >
                <div className="w-[118px] sm:w-[132px] h-[94px] sm:h-[104px] rounded-lg overflow-hidden shrink-0">
                  <NewsImage
                    src={resolveArticleThumbnail(item)}
                    alt={item.imageAlt || formatCleanHeadline(item.title)}
                    aspectClass="w-full h-full"
                    className="w-full h-full"
                    focalPoint={item.imageFocalPoint}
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
                      {formatCleanHeadline(item.title)}
                    </h2>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatArticleDateShort(item.publishedAt, language)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3 h-3" />
                      {formatReadingTime(item.readMinutes, language)}
                    </span>
                  </div>
                </div>
              </a>
            </article>
          ))}
        </div>

        {/* Right Crimson-Headed Top News Box (3 cols, 6 stories) */}
        <aside className="lg:col-span-3 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs flex flex-col">
          <div className="bg-gradient-to-r from-[#D90429] to-[#B80322] text-white px-4 py-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" />
            <h2 className="text-[16px] font-extrabold tracking-tight">
              {language === 'hi' ? 'टॉप न्यूज़' : 'Top News'}
            </h2>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/80 px-3.5 py-1 flex-1 flex flex-col justify-between">
            {topNews.map((story, idx) => (
              <a
                key={story.id}
                href={getArticlePath(story)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(story))}
                className="group w-full text-left py-2 flex items-start gap-2.5 focus-visible:outline-none"
              >
                <span className="w-6 h-6 rounded-full bg-[#D90429] text-white text-[12px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-[13px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.38] transition-colors line-clamp-2">
                  {formatCleanHeadline(story.title)}
                </span>
              </a>
            ))}
          </div>
        </aside>
      </section>
    ),

    latest_feed: () => (
      <section
        key="latest_feed"
        aria-label="ताज़ा खबरें लाइव फीड"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left 8 cols: Filterable Latest News Feed */}
        <div className="lg:col-span-8 min-w-0 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700 mb-3.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-5 bg-[#D90429] -skew-x-12 inline-block rounded-xs" />
                <span className="w-1.5 h-5 bg-[#D90429] -skew-x-12 inline-block rounded-xs" />
              </span>
              <h2 className="text-[18px] sm:text-[21px] font-extrabold text-[#0D1B3E] dark:text-white border-b-2 border-[#D90429] pb-0.5">
                {language === 'hi' ? 'ताज़ा खबरें — लाइव अपडेट' : 'Latest News Feed'}
              </h2>
            </div>

            <span className="text-[12px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
              {published.length} कुल प्रकाशित खबरें
            </span>
          </div>

          {/* Horizontal Category Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-3 mb-3.5 border-b border-slate-100 dark:border-slate-700/80">
            {latestFilterTabs.map((tab) => (
              <button
                key={tab.slug}
                type="button"
                onClick={() => {
                  setLatestFilter(tab.slug);
                  setLatestVisibleCount(8);
                }}
                className={`px-3 py-1.5 rounded-lg text-[12.5px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                  latestFilter === tab.slug
                    ? 'bg-[#D90429] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-[#0D1B3E] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 2-Column Rich News Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {latestItems.map((item) => (
              <article
                key={item.id}
                className="min-w-0 rounded-xl border border-slate-100 dark:border-slate-700/80 p-2.5 hover:border-[#D90429]/40 hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-all"
              >
                <a
                  href={getArticlePath(item)}
                  onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(item))}
                  className="group w-full text-left flex items-start gap-3 focus-visible:outline-none"
                >
                  <div className="w-[106px] sm:w-[116px] h-[84px] rounded-lg overflow-hidden shrink-0">
                    <NewsImage
                      src={resolveArticleThumbnail(item)}
                      alt={item.imageAlt || formatCleanHeadline(item.title)}
                      aspectClass="w-full h-full"
                      className="w-full h-full"
                      focalPoint={item.imageFocalPoint}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10.5px] font-bold ${getCategoryBadgeColor(
                          item.category
                        )}`}
                      >
                        {getCategoryName(item.category, categories, language)}
                      </span>
                      <span className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                        {item.location}
                      </span>
                    </div>
                    <h3 className="text-[14px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.35] mt-1 line-clamp-2 transition-colors">
                      {formatCleanHeadline(item.title)}
                    </h3>
                    <div className="flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatArticleDateShort(item.publishedAt, language)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3 h-3" />
                        {formatReadingTime(item.readMinutes, language)}
                      </span>
                    </div>
                  </div>
                </a>
              </article>
            ))}
          </div>

          {/* Expand More Latest News Button */}
          {latestVisibleCount < latestPool.length && (
            <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-700/80 flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setLatestVisibleCount((prev) =>
                    Math.min(prev + 8, latestPool.length)
                  )
                }
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[13px] font-bold transition-colors shadow-xs"
              >
                <span>
                  {language === 'hi'
                    ? `और ताज़ा खबरें देखें (${latestPool.length - latestVisibleCount} शेष)`
                    : `Load More News (${latestPool.length - latestVisibleCount} left)`}
                </span>
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Right 4 cols: 300x250 Sidebar Test Ad + Most Read Top 6 */}
        <aside className="lg:col-span-4 min-w-0 space-y-5">
          <TestAdSlot
            variant="rectangle"
            ad={sidebarAd}
            settings={settings}
            fallbackIndex={1}
            sizeLabel="300×250 · Sidebar MPU"
            onAction={onOpenAdvertise}
          />

          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="bg-[#0D1B3E] text-white px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#F87171]" />
                <h3 className="text-[15px] font-extrabold">
                  {language === 'hi' ? 'प्रमुख चर्चित खबरें' : 'Featured Stories'}
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-slate-300">
                टॉप 6
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-700/80 px-3.5 py-1">
              {mostRead.map((story, idx) => (
                <a
                  key={story.id}
                  href={getArticlePath(story)}
                  onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(story))}
                  className="group w-full text-left py-2 flex items-start gap-2.5 focus-visible:outline-none"
                >
                  <span className="text-[16px] font-black text-[#D90429]/80 leading-none mt-0.5 w-5 shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-[13px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] leading-snug line-clamp-2 block transition-colors">
                      {formatCleanHeadline(story.title)}
                    </span>
                    <span className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-1.5 tabular-nums">
                      <span>{getCategoryName(story.category, categories, language)}</span>
                      <span>·</span>
                      <span>{formatReadingTime(story.readMinutes, language)}</span>
                    </span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </aside>
      </section>
    ),

    cg_and_video: () => (
      <section
        key="cg_and_video"
        aria-label="छत्तीसगढ़ की खबरें, 33 जिला चयन और वीडियो न्यूज़"
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
      >
        {/* Left 8 cols: छत्तीसगढ़ की खबरें + 33-District Interactive Selector */}
        <div className="lg:col-span-8 min-w-0 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4 flex flex-col">
          <SectionHeading
            title={language === 'hi' ? 'छत्तीसगढ़ विशेष (सभी 33 जिले)' : 'Chhattisgarh News (All 33 Districts)'}
            actionLabel={language === 'hi' ? 'सभी छत्तीसगढ़ खबरें' : 'All CG News'}
            actionHref="/category/chhattisgarh"
            onAction={() => onSelectCategory('chhattisgarh')}
          />

          {/* Compact Preferred District Selector Bar (Persisted Locally — No Login Required) */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <MapPin className="w-4 h-4 text-[#D90429] shrink-0" />
              <span className="text-[12px] font-bold text-[#0D1B3E] dark:text-slate-200 whitespace-nowrap">
                मेरा जिला चुनें:
              </span>
              <select
                aria-label="अपना जिला चुनें"
                value={preferredDistrictMeta.nameHi}
                onChange={(e) => {
                  const chosen = e.target.value;
                  onSetPreferredDistrict?.(chosen);
                }}
                className="h-8 px-2.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[12.5px] font-bold text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#D90429]"
              >
                {CG_DISTRICTS_META.map((d) => (
                  <option key={d.slug} value={d.nameHi}>
                    {d.nameHi} ({d.divisionHi})
                  </option>
                ))}
              </select>
            </div>
            <a
              href={`/district/${preferredDistrictMeta.slug}`}
              onClick={(e) =>
                handleSpaLinkClick(e, () =>
                  onSelectDistrict
                    ? onSelectDistrict(preferredDistrictMeta.slug)
                    : onSelectCategory('chhattisgarh', preferredDistrictMeta.nameHi)
                )
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#D90429] hover:bg-[#B80322] text-white text-[11.5px] font-bold transition-colors whitespace-nowrap"
            >
              <span>{preferredDistrictMeta.nameHi} जिला पेज खोलें</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Preferred District Local Highlights (Only shown if verified published stories exist) */}
          {preferredDistrictStories.length > 0 && (
            <div className="mb-3 pb-3 border-b border-slate-100 dark:border-slate-700/80">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11.5px] font-extrabold text-[#D90429] uppercase tracking-wide">
                  आपके जिले ({preferredDistrictMeta.nameHi}) की ताज़ा खबरें
                </span>
                <a
                  href={`/district/${preferredDistrictMeta.slug}`}
                  onClick={(e) =>
                    handleSpaLinkClick(e, () =>
                      onSelectDistrict
                        ? onSelectDistrict(preferredDistrictMeta.slug)
                        : onSelectCategory('chhattisgarh', preferredDistrictMeta.nameHi)
                    )
                  }
                  className="text-[11.5px] font-bold text-[#0D1B3E] dark:text-sky-300 hover:underline"
                >
                  सभी {preferredDistrictMeta.nameHi} समाचार →
                </a>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {preferredDistrictStories.slice(0, 2).map((distArt) => (
                  <a
                    key={distArt.id}
                    href={getArticlePath(distArt)}
                    onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(distArt))}
                    className="group text-left flex items-center gap-2.5 p-2 rounded-lg bg-red-50/50 dark:bg-slate-800/70 border border-red-100 dark:border-slate-700 hover:border-[#D90429]/50 transition-colors"
                  >
                    <div className="w-18 h-13 rounded overflow-hidden shrink-0">
                      <NewsImage
                        src={resolveArticleThumbnail(distArt)}
                        alt={distArt.imageAlt || distArt.title}
                        aspectClass="w-full h-full"
                        className="w-full h-full"
                        focalPoint={distArt.imageFocalPoint}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug line-clamp-2">
                        {formatCleanHeadline(distArt.title)}
                      </h4>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                        {formatArticleDateShort(distArt.publishedAt, language)} · {formatReadingTime(distArt.readMinutes, language)}
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Horizontal Quick Access Strip for all 33 Chhattisgarh Districts */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 mb-3 border-b border-slate-100 dark:border-slate-700/80">
            {CG_DISTRICTS_META.map((dist) => {
              const isSelected = dist.nameHi === preferredDistrictMeta.nameHi;
              return (
                <a
                  key={dist.slug}
                  href={`/district/${dist.slug}`}
                  onClick={(e) =>
                    handleSpaLinkClick(e, () =>
                      onSelectDistrict
                        ? onSelectDistrict(dist.slug)
                        : onSelectCategory('chhattisgarh', dist.nameHi)
                    )
                  }
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-bold whitespace-nowrap transition-colors shrink-0 ${
                    isSelected
                      ? 'bg-[#0D1B3E] text-white'
                      : 'bg-[#F4F6FA] dark:bg-slate-800 hover:bg-[#D90429] text-[#0D1B3E] dark:text-slate-200 hover:text-white'
                  }`}
                >
                  {dist.nameHi}
                </a>
              );
            })}
          </div>

          {/* Top 3 Photo Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {cgCards.slice(0, 3).map((card) => (
              <article key={card.id} className="flex flex-col min-w-0">
                <a
                  href={getArticlePath(card)}
                  onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(card))}
                  className="group text-left flex flex-col flex-1 focus-visible:outline-none"
                >
                  <div className="relative rounded-lg overflow-hidden">
                    <NewsImage
                      src={resolveArticleThumbnail(card)}
                      alt={card.imageAlt || formatCleanHeadline(card.title)}
                      aspectClass="aspect-[16/10]"
                      focalPoint={card.imageFocalPoint}
                    />
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#D90429] text-white text-[10.5px] font-bold">
                      {card.district || card.subcategory || 'छत्तीसगढ़'}
                    </span>
                  </div>

                  <h3 className="text-[14.5px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] dark:group-hover:text-[#F87171] leading-[1.35] mt-2 line-clamp-2 transition-colors">
                    {formatCleanHeadline(card.title)}
                  </h3>

                  <div className="mt-auto pt-1.5 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatArticleDateShort(card.publishedAt, language)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="w-3 h-3" />
                      {formatReadingTime(card.readMinutes, language)}
                    </span>
                  </div>
                </a>
              </article>
            ))}
          </div>

          {/* Bottom 3 Compact District Cards */}
          {cgCards.length > 3 && (
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {cgCards.slice(3, 6).map((card) => (
                <a
                  key={card.id}
                  href={getArticlePath(card)}
                  onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(card))}
                  className="group text-left flex items-start gap-2.5 p-2 rounded-lg bg-slate-50/80 dark:bg-slate-800/60 hover:bg-red-50/60 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none"
                >
                  <div className="w-18 h-14 rounded overflow-hidden shrink-0">
                    <NewsImage
                      src={resolveArticleThumbnail(card)}
                      alt={card.imageAlt || card.title}
                      aspectClass="w-full h-full"
                      className="w-full h-full"
                      focalPoint={card.imageFocalPoint}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10.5px] font-bold text-[#D90429] block truncate">
                      {card.district || card.subcategory || card.location}
                    </span>
                    <h4 className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] leading-snug line-clamp-2 mt-0.5">
                      {formatCleanHeadline(card.title)}
                    </h4>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Right 4 cols: वीडियो न्यूज़ (Lead Video + 3 Quick Video/Special Items) */}
        <div className="lg:col-span-4 min-w-0 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-700 mb-4">
            <div className="flex items-center gap-2">
              <span className="w-6 h-5 rounded bg-[#D90429] text-white inline-flex items-center justify-center">
                <Play className="w-3 h-3 fill-current" />
              </span>
              <h2 className="text-[18px] sm:text-[20px] font-extrabold text-[#0D1B3E] dark:text-white border-b-2 border-[#D90429] pb-0.5">
                {language === 'hi' ? 'वीडियो न्यूज़' : 'Video News'}
              </h2>
            </div>

            <a
              href="/category/video"
              onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory('video'))}
              className="text-[13px] font-bold text-[#D90429] hover:underline"
            >
              {language === 'hi' ? 'सभी' : 'All'}
            </a>
          </div>

          {videoHighlight && (
            <button
              type="button"
              onClick={() => onPlayVideo(videoHighlight)}
              className="group text-left flex flex-col focus-visible:outline-none"
            >
              <div className="relative rounded-xl overflow-hidden">
                <NewsImage
                  src={resolveArticleThumbnail(videoHighlight)}
                  alt={formatCleanHeadline(videoHighlight.title)}
                  aspectClass="aspect-[16/9]"
                  focalPoint={videoHighlight.imageFocalPoint}
                />
                <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                  <span className="w-13 h-13 rounded-full bg-[#D90429]/95 group-hover:scale-105 text-white flex items-center justify-center shadow-lg transition-transform ring-4 ring-white/40">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </span>
                </div>
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-[11px] font-bold tabular-nums">
                  {videoHighlight.videoDuration || '04:36'}
                </span>
              </div>

              <h3 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-[1.35] mt-2.5 line-clamp-2 transition-colors">
                {formatCleanHeadline(videoHighlight.title)}
              </h3>
            </button>
          )}

          {extraVideos.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-700/80 flex-1 flex flex-col justify-between">
              {extraVideos.map((vid) => (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() =>
                    vid.isVideo || vid.videoUrl
                      ? onPlayVideo(vid)
                      : onOpenArticle(vid)
                  }
                  className="group w-full text-left py-2 first:pt-0 last:pb-0 flex items-center gap-2.5 focus-visible:outline-none"
                >
                  <div className="relative w-20 h-14 rounded-lg overflow-hidden shrink-0">
                    <NewsImage
                      src={resolveArticleThumbnail(vid)}
                      alt={formatCleanHeadline(vid.title)}
                      aspectClass="w-full h-full"
                      className="w-full h-full"
                      focalPoint={vid.imageFocalPoint}
                    />
                    <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <Play className="w-3.5 h-3.5 text-white fill-current" />
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[13px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] leading-snug line-clamp-2 block">
                      {formatCleanHeadline(vid.title)}
                    </span>
                    <span className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 block tabular-nums">
                      {vid.videoDuration || formatReadingTime(vid.readMinutes, language)} ·{' '}
                      {formatArticleDateShort(vid.publishedAt, language)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    ),

    ad_banner: () => (
      <section key="ad_banner" aria-label="विज्ञापन बैनर">
        <TestAdSlot
          variant="billboard"
          ad={homepageAd}
          settings={settings}
          fallbackIndex={2}
          sizeLabel="970×90 · Billboard Display"
          onAction={onOpenAdvertise}
        />
      </section>
    ),

    dpr_and_politics: () => {
      const cols = [
        dprStories.length > 0 && (
          <CompactCategoryColumn
            key="dpr"
            title={language === 'hi' ? 'छत्तीसगढ़ DPR व शासन' : 'CG DPR & Governance'}
            slug="dpr-news"
            items={dprStories}
            language={language}
            onOpenArticle={onOpenArticle}
            onSelectCategory={onSelectCategory}
          />
        ),
        cgPoliticsStories.length > 0 && (
          <CompactCategoryColumn
            key="cg-pol"
            title={language === 'hi' ? 'छत्तीसगढ़ राजनीति' : 'Chhattisgarh Politics'}
            slug="rajneeti"
            items={cgPoliticsStories}
            language={language}
            onOpenArticle={onOpenArticle}
            onSelectCategory={onSelectCategory}
          />
        ),
        oppositionStories.length > 0 && (
          <CompactCategoryColumn
            key="opp"
            title={language === 'hi' ? 'विपक्ष एवं जनमुद्दे' : 'Opposition & Public Issues'}
            slug="rajneeti"
            items={oppositionStories}
            language={language}
            onOpenArticle={onOpenArticle}
            onSelectCategory={onSelectCategory}
          />
        ),
      ].filter(Boolean);
      if (cols.length === 0) return null;
      return (
        <section
          key="dpr_and_politics"
          aria-label="छत्तीसगढ़ शासन, राजनीति और विपक्ष समाचार"
          className={`grid grid-cols-1 ${
            cols.length === 3 ? 'md:grid-cols-3' : cols.length === 2 ? 'md:grid-cols-2' : ''
          } gap-4 items-stretch`}
        >
          {cols}
        </section>
      );
    },

    desh_rajneeti: () => (
      <section
        key="desh_rajneeti"
        aria-label="देश और राष्ट्रीय राजनीति समाचार"
        className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch"
      >
        <CategorySpotlightColumn
          title={language === 'hi' ? 'देश की प्रमुख खबरें' : 'National News'}
          slug="desh"
          items={deshStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CategorySpotlightColumn
          title={language === 'hi' ? 'राष्ट्रीय राजनीति एवं संसद' : 'National Politics & Parliament'}
          slug="rajneeti"
          items={rajneetiStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
      </section>
    ),

    crime_agri_health: () => {
      const cols = [
        crimeStories.length > 0 && (
          <CompactCategoryColumn
            key="crime"
            title={language === 'hi' ? 'अपराध, पुलिस व कानून' : 'Crime & Law'}
            slug="apradh"
            items={crimeStories}
            language={language}
            onOpenArticle={onOpenArticle}
            onSelectCategory={onSelectCategory}
          />
        ),
        agriStories.length > 0 && (
          <CompactCategoryColumn
            key="agri"
            title={language === 'hi' ? 'कृषि, धान खरीदी व किसान' : 'Agriculture & Farmers'}
            slug="krishi"
            items={agriStories}
            language={language}
            onOpenArticle={onOpenArticle}
            onSelectCategory={onSelectCategory}
          />
        ),
        specialReportStories.length > 0 && (
          <CompactCategoryColumn
            key="special"
            title={language === 'hi' ? 'विशेष रिपोर्ट्स' : 'Special Reports'}
            slug="special-reports"
            items={specialReportStories}
            language={language}
            onOpenArticle={onOpenArticle}
            onSelectCategory={onSelectCategory}
          />
        ),
      ].filter(Boolean);
      if (cols.length === 0) return null;
      return (
        <section
          key="crime_agri_health"
          aria-label="अपराध, कृषि और विशेष रिपोर्ट्स"
          className={`grid grid-cols-1 ${
            cols.length === 3 ? 'md:grid-cols-3' : cols.length === 2 ? 'md:grid-cols-2' : ''
          } gap-4 items-stretch`}
        >
          {cols}
        </section>
      );
    },

    duniya_business: () => (
      <section
        key="duniya_business"
        aria-label="दुनिया और बिजनेस समाचार"
        className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch"
      >
        <CategorySpotlightColumn
          title={language === 'hi' ? 'दुनिया — अंतरराष्ट्रीय समाचार' : 'World News'}
          slug="duniya"
          items={duniyaStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CategorySpotlightColumn
          title={language === 'hi' ? 'बिजनेस व शेयर बाजार' : 'Business & Markets'}
          slug="business"
          items={businessStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
      </section>
    ),

    mid_ad: () => (
      <section key="mid_ad" aria-label="इन-फीड विज्ञापन">
        <TestAdSlot
          variant="leaderboard"
          settings={settings}
          fallbackIndex={3}
          sizeLabel="728×90 · Mid-Feed Display"
          onAction={onOpenAdvertise}
        />
      </section>
    ),

    khel_manoranjan: () => (
      <section
        key="khel_manoranjan"
        aria-label="खेल और मनोरंजन समाचार"
        className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch"
      >
        <CategorySpotlightColumn
          title={language === 'hi' ? 'खेल जगत — क्रिकेट व IPL' : 'Sports & Cricket'}
          slug="khel"
          items={khelStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CategorySpotlightColumn
          title={language === 'hi' ? 'मनोरंजन — बॉलीवुड व OTT' : 'Entertainment'}
          slug="manoranjan"
          items={manoranjanStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
      </section>
    ),

    tech_edu_jobs: () => (
      <section
        key="tech_edu_jobs"
        aria-label="टेक्नोलॉजी, शिक्षा और सरकारी नौकरी"
        className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch"
      >
        <CompactCategoryColumn
          title={language === 'hi' ? 'टेक्नोलॉजी व AI' : 'Technology & AI'}
          slug="technology"
          items={techStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CompactCategoryColumn
          title={language === 'hi' ? 'शिक्षा व करियर' : 'Education'}
          slug="shiksha"
          items={shikshaStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CompactCategoryColumn
          title={language === 'hi' ? 'सरकारी नौकरी (CGPSC/रेलवे)' : 'Govt Jobs'}
          slug="sarkari-naukri"
          items={jobsStories}
          language={language}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
      </section>
    ),

    lifestyle_more: () => (
      <section
        key="lifestyle_more"
        aria-label="लाइफस्टाइल, ऑटोमोबाइल, धर्म और वायरल"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch"
      >
        <CompactCategoryColumn
          title={language === 'hi' ? 'लाइफस्टाइल व हेल्थ' : 'Lifestyle'}
          slug="lifestyle"
          items={lifestyleStories}
          language={language}
          maxSubItems={2}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CompactCategoryColumn
          title={language === 'hi' ? 'ऑटोमोबाइल व EV' : 'Automobile'}
          slug="automobile"
          items={autoStories}
          language={language}
          maxSubItems={2}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CompactCategoryColumn
          title={language === 'hi' ? 'धर्म व ज्योतिष' : 'Religion'}
          slug="dharma"
          items={dharmaStories}
          language={language}
          maxSubItems={2}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
        <CompactCategoryColumn
          title={language === 'hi' ? 'वायरल व ट्रेंडिंग' : 'Viral'}
          slug="viral"
          items={viralStories}
          language={language}
          maxSubItems={2}
          onOpenArticle={onOpenArticle}
          onSelectCategory={onSelectCategory}
        />
      </section>
    ),

    editors_factcheck: () => (
      <section
        key="editors_factcheck"
        aria-label="संपादक की पसंद और फैक्ट चेक"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        <div className="lg:col-span-8 min-w-0 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
            <h2 className="text-[18px] sm:text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
              {language === 'hi'
                ? 'संपादक की पसंद, एक्सप्लेनर एवं विशेष रिपोर्ट्स'
                : "Editor's Picks, Explainers & Special Reports"}
            </h2>
            <a
              href="/category/explainer"
              onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory('explainer'))}
              className="text-[12.5px] sm:text-[13px] font-bold text-[#D90429] hover:underline"
            >
              सभी एक्सप्लेनर व विश्लेषण →
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {editorPicks.map((item) => (
              <a
                key={item.id}
                href={getArticlePath(item)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(item))}
                className="group text-left flex items-start gap-3 p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="w-24 h-20 rounded-lg overflow-hidden shrink-0">
                  <NewsImage
                    src={resolveArticleThumbnail(item)}
                    alt={item.imageAlt || formatCleanHeadline(item.title)}
                    aspectClass="w-full h-full"
                    className="w-full h-full"
                    focalPoint={item.imageFocalPoint}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-bold text-[#D90429]">
                    {getCategoryName(item.category, categories, language)} · {item.location}
                  </span>
                  <h3 className="text-[14px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug mt-0.5 line-clamp-2">
                    {formatCleanHeadline(item.title)}
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                    {formatArticleDateShort(item.publishedAt, language)} · {formatReadingTime(item.readMinutes, language)}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Fact Check Desk */}
        <div className="lg:col-span-4 min-w-0 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700 mb-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#D90429]" />
                <h2 className="text-[18px] sm:text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
                  फैक्ट चेक डेस्क
                </h2>
              </div>
              <a
                href="/category/fact-check"
                onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory('fact-check'))}
                className="text-[12.5px] font-bold text-[#D90429] hover:underline"
              >
                सभी जांच
              </a>
            </div>

            <div className="space-y-3">
              {factChecks.map((fc) => (
                <a
                  key={fc.id}
                  href={getArticlePath(fc)}
                  onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(fc))}
                  className="group block w-full text-left p-3 rounded-xl bg-red-50/70 dark:bg-red-950/25 border border-red-200/70 dark:border-red-900/50 hover:border-[#D90429] transition-colors"
                >
                  {fc.factCheckVerdict && (
                    <span className="inline-block px-2 py-0.5 rounded bg-[#D90429] text-white text-[10.5px] font-bold mb-1.5">
                      निष्कर्ष: {fc.factCheckVerdict}
                    </span>
                  )}
                  <h3 className="text-[14px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug line-clamp-2">
                    {formatCleanHeadline(fc.title)}
                  </h3>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                    {fc.summary}
                  </p>
                </a>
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

    footer_ad: () => (
      <section key="footer_ad" aria-label="प्री-फ़ुटर विज्ञापन">
        <TestAdSlot
          variant="leaderboard"
          ad={footerAd}
          settings={settings}
          fallbackIndex={4}
          sizeLabel="728×90 · Footer Banner"
          onAction={onOpenAdvertise}
        />
      </section>
    ),

    citizen_newsletter: () => (
      <section
        key="citizen_newsletter"
        className="grid grid-cols-1 md:grid-cols-2 gap-5"
      >
        {/* Citizen Journalism */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[#D90429] text-[12px] font-bold">
              <Megaphone className="w-4 h-4" />
              <span>नागरिक पत्रकारिता</span>
            </div>
            <h3 className="text-[17px] sm:text-[18px] font-extrabold text-[#0D1B3E] dark:text-white mt-1">
              अपने क्षेत्र की समस्या या खबर हमें भेजें
            </h3>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1">
              महासमुंद, रायपुर या अपने जिले की कोई भी जनसमस्या या समाचार हमारे संपादकीय डेस्क तक पहुंचाएं।
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCitizen}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors"
          >
            खबर भेजें
          </button>
        </div>

        {/* Newsletter */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs">
          <div className="inline-flex items-center gap-1.5 text-[#0D1B3E] dark:text-sky-300 text-[12px] font-bold">
            <Mail className="w-4 h-4 text-[#D90429]" />
            <span>दैनिक न्यूज़लेटर</span>
          </div>
          <h3 className="text-[17px] sm:text-[18px] font-extrabold text-[#0D1B3E] dark:text-white mt-1">
            सुबह की टॉप 10 खबरें सीधे अपने ईमेल पर पाएं
          </h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const clean = newsletterEmail.trim().toLowerCase();
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
                setNewsletterFeedback({
                  type: 'error',
                  message: 'कृपया एक मान्य ईमेल पता दर्ज करें।',
                });
                return;
              }
              if (!newsletterConsent) {
                setNewsletterFeedback({
                  type: 'error',
                  message: 'सब्सक्राइब करने के लिए कृपया गोपनीयता सहमति चेकबॉक्स चुनें।',
                });
                return;
              }
              setNewsletterSubmitting(true);
              setNewsletterFeedback(null);
              try {
                const status = await onSubscribeNewsletter(clean);
                if (status === 'already_subscribed') {
                  setNewsletterFeedback({
                    type: 'info',
                    message: 'यह ईमेल पता पहले से MediaMintNews न्यूज़लेटर में पंजीकृत है।',
                  });
                } else {
                  setNewsletterEmail('');
                  setNewsletterFeedback({
                    type: 'success',
                    message: 'धन्यवाद! आपका ईमेल MediaMintNews न्यूज़लेटर में सफलतापूर्वक सहेजा गया है।',
                  });
                }
              } catch {
                setNewsletterFeedback({
                  type: 'error',
                  message: 'सब्सक्रिप्शन सेव करने में अस्थायी त्रुटि हुई। कृपया कुछ देर बाद पुनः प्रयास करें।',
                });
              } finally {
                setNewsletterSubmitting(false);
              }
            }}
            className="mt-3 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="अपना ईमेल पता लिखें..."
                className="flex-1 min-w-0 w-full h-10 px-3 sm:px-3.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white focus:outline-none focus:border-[#0D1B3E]"
              />
              <button
                type="submit"
                disabled={newsletterSubmitting}
                className="h-10 px-3.5 sm:px-4 rounded-lg bg-[#D90429] hover:bg-[#B80322] disabled:opacity-60 text-white text-[13px] font-bold whitespace-nowrap shrink-0 transition-colors"
              >
                {newsletterSubmitting ? 'सहेजा जा रहा...' : 'सब्सक्राइब करें'}
              </button>
            </div>
            <label className="flex items-start gap-2 text-[11.5px] text-slate-500 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={newsletterConsent}
                onChange={(e) => setNewsletterConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                मैं MediaMintNews से दैनिक समाचार अपडेट प्राप्त करने और गोपनीयता नीति के अनुसार ईमेल संग्रहण की सहमति देता/देती हूँ।
              </span>
            </label>
          </form>
          {newsletterFeedback && (
            <p
              className={`text-[12px] font-semibold mt-2 ${
                newsletterFeedback.type === 'success'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : newsletterFeedback.type === 'info'
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-[#D90429]'
              }`}
            >
              {newsletterFeedback.message}
            </p>
          )}
        </div>
      </section>
    ),
  };

  return (
    <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-4 py-3 space-y-4 pb-18 md:pb-10">
      {effectiveOrder
        .filter((key) => !hidden.has(key) && sectionRenderers[key])
        .map((key) => sectionRenderers[key]())}

      {recentArticles.length > 0 && (
        <section
          aria-label="हाल ही में पढ़ी गईं खबरें"
          className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4"
        >
          <SectionHeading
            title={language === 'hi' ? 'हाल ही में पढ़ी गईं खबरें' : 'Recently Viewed Articles'}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {recentArticles.slice(0, 4).map((recent) => (
              <a
                key={recent.id}
                href={getArticlePath(recent)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(recent))}
                className="group text-left flex items-start gap-2.5 p-2 rounded-xl bg-slate-50/80 dark:bg-slate-800/60 hover:bg-red-50/60 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="w-18 h-14 rounded-lg overflow-hidden shrink-0">
                  <NewsImage
                    src={resolveArticleThumbnail(recent)}
                    alt={recent.imageAlt || formatCleanHeadline(recent.title)}
                    aspectClass="w-full h-full"
                    className="w-full h-full"
                    focalPoint={recent.imageFocalPoint}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10.5px] font-bold text-[#D90429] block truncate">
                    {getCategoryName(recent.category, categories, language)}
                  </span>
                  <h4 className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] leading-snug line-clamp-2 mt-0.5">
                    {formatCleanHeadline(recent.title)}
                  </h4>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
