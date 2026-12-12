import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Calendar,
  ChevronRight,
  Home,
  Play,
  Search,
} from 'lucide-react';
import type { Advertisement, Article, Category, LanguageMode, SiteSettings } from '../types/cms';
import { handleSpaLinkClick } from '../config/siteConfig';
import {
  formatArticleDateShort,
  formatCleanHeadline,
  formatReadingTime,
  getCategoryBadgeColor,
  getCategoryName,
} from '../utils/formatters';
import { resolveArticleThumbnail } from '../utils/imageCompression';
import { getArticlePath } from '../utils/slugUtils';
import { NewsImage } from './NewsImage';
import { TestAdSlot } from './TestAdSlot';

interface CategoryArchivePageProps {
  mode: 'category' | 'video' | 'search' | 'bookmarks';
  categorySlug?: string;
  subcategory?: string;
  initialPage?: number;
  searchQuery?: string;
  articles: Article[];
  categories: Category[];
  ads?: Advertisement[];
  settings?: SiteSettings;
  bookmarks: string[];
  language: LanguageMode;
  onOpenArticle: (article: Article) => void;
  onPlayVideo: (article: Article) => void;
  onSelectCategory: (slug: string, sub?: string) => void;
  onSearchChange: (q: string) => void;
  onPageChange?: (page: number) => void;
  onNavigateHome?: () => void;
  onOpenAdvertise?: () => void;
}

const PAGE_SIZE = 12;

export function CategoryArchivePage({
  mode,
  categorySlug = 'chhattisgarh',
  subcategory,
  initialPage = 1,
  searchQuery = '',
  articles,
  categories,
  ads = [],
  settings,
  bookmarks,
  language,
  onOpenArticle,
  onPlayVideo,
  onSelectCategory,
  onSearchChange,
  onPageChange,
  onNavigateHome,
  onOpenAdvertise,
}: CategoryArchivePageProps) {
  const [filterCat, setFilterCat] = useState<string>('all');
  const [page, setPage] = useState(Math.max(1, initialPage));

  useEffect(() => {
    setPage(Math.max(1, initialPage));
  }, [mode, categorySlug, subcategory, initialPage]);

  const published = articles.filter((a) => a.status === 'published');
  const currentCatObj = categories.find((c) => c.slug === categorySlug);

  let filtered: Article[] = [];
  let pageTitle = '';
  let pageDesc = '';

  if (mode === 'video') {
    filtered = published.filter((a) => a.isVideo || Boolean(a.videoUrl));
    if (filtered.length === 0) filtered = published.slice(0, 4);
    pageTitle = language === 'hi' ? 'वीडियो न्यूज़ एवं स्पेशल रिपोर्ट्स' : 'Video News & Special Reports';
    pageDesc = 'ग्राउंड रिपोर्ट, एक्सक्लूसिव इंटरव्यू और विशेष वीडियो बुलेटिन';
  } else if (mode === 'bookmarks') {
    filtered = published.filter((a) => bookmarks.includes(a.id));
    pageTitle = language === 'hi' ? 'सेव की गई खबरें (बुकमार्क्स)' : 'Saved Articles (Bookmarks)';
    pageDesc = 'आपकी सहेजी गई पसंदीदा खबरें कभी भी पढ़ने के लिए';
  } else if (mode === 'search') {
    const q = searchQuery.trim().toLowerCase();
    filtered = published.filter((a) => {
      if (filterCat !== 'all' && a.category !== filterCat) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q) ||
        (a.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
    pageTitle = q ? `“${searchQuery}” के लिए खोज परिणाम` : 'समाचार खोजें';
    pageDesc = `कुल ${filtered.length} समाचार मिले`;
  } else {
    filtered = published.filter((a) => {
      if (a.category !== categorySlug) return false;
      if (subcategory) {
        return (
          a.subcategory === subcategory ||
          a.location.includes(subcategory) ||
          a.title.includes(subcategory)
        );
      }
      return true;
    });
    pageTitle = currentCatObj
      ? language === 'hi'
        ? currentCatObj.nameHi
        : currentCatObj.nameEn
      : categorySlug;
    pageDesc = currentCatObj?.description || '';
  }

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const buildPageHref = (targetPage: number): string => {
    const base =
      mode === 'category'
        ? `/category/${encodeURIComponent(categorySlug)}`
        : mode === 'video'
        ? '/video'
        : mode === 'search'
        ? '/search'
        : '/bookmarks';
    const params = new URLSearchParams();
    if (mode === 'category' && subcategory) params.set('sub', subcategory);
    if (targetPage > 1) params.set('page', String(targetPage));
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };

  const handleGoPage = (nextPage: number) => {
    setPage(nextPage);
    onPageChange?.(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-5 py-4 sm:py-5 pb-20 md:pb-14">
      {/* Visible Semantic Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="mb-3.5 text-[13px] text-slate-600 dark:text-slate-400"
      >
        <ol className="flex items-center gap-1.5 flex-wrap">
          <li>
            <a
              href="/"
              onClick={(e) =>
                onNavigateHome ? handleSpaLinkClick(e, onNavigateHome) : undefined
              }
              className="inline-flex items-center gap-1 font-bold text-[#0D1B3E] dark:text-white hover:text-[#D90429]"
            >
              <Home className="w-3.5 h-3.5" />
              <span>होम</span>
            </a>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </li>
          {mode === 'category' && subcategory ? (
            <>
              <li>
                <a
                  href={`/category/${encodeURIComponent(categorySlug)}`}
                  onClick={(e) =>
                    handleSpaLinkClick(e, () => onSelectCategory(categorySlug))
                  }
                  className="font-semibold hover:text-[#D90429]"
                >
                  {pageTitle}
                </a>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </li>
              <li aria-current="page" className="font-semibold text-slate-500 dark:text-slate-300">
                {subcategory}
              </li>
            </>
          ) : (
            <li aria-current="page" className="font-semibold text-slate-500 dark:text-slate-300">
              {pageTitle}
            </li>
          )}
        </ol>
      </nav>

      <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 shadow-xs mb-5 sm:mb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-6 bg-[#D90429] rounded-xs inline-block" />
              <h1 className="text-[24px] sm:text-[30px] font-extrabold text-[#0D1B3E] dark:text-white">
                {pageTitle}
                {subcategory ? ` — ${subcategory}` : ''}
              </h1>
            </div>
            {pageDesc && (
              <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1">
                {pageDesc}
              </p>
            )}
          </div>

          {mode === 'search' && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    setPage(1);
                  }}
                  placeholder="शीर्षक, लेखक, शहर खोजें..."
                  className="w-full sm:w-64 h-11 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white focus:outline-none focus:border-[#0D1B3E]"
                />
              </div>
              <select
                value={filterCat}
                onChange={(e) => {
                  setFilterCat(e.target.value);
                  setPage(1);
                }}
                aria-label="श्रेणी फ़िल्टर"
                className="w-full sm:w-auto h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] font-semibold dark:text-white"
              >
                <option value="all">सभी श्रेणियाँ</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.nameHi}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Subcategory Links (including all 33 Chhattisgarh Districts) */}
        {mode === 'category' &&
          currentCatObj &&
          currentCatObj.subcategories.length > 0 && (
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700">
              {categorySlug === 'chhattisgarh' && (
                <p className="text-[12px] font-extrabold text-slate-500 dark:text-slate-400 mb-2">
                  छत्तीसगढ़ के सभी {currentCatObj.subcategories.length} जिले — जिला चुनें:
                </p>
              )}
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <a
                  href={`/category/${encodeURIComponent(categorySlug)}`}
                  onClick={(e) =>
                    handleSpaLinkClick(e, () => onSelectCategory(categorySlug))
                  }
                  className={`px-3 py-2 min-h-[40px] inline-flex items-center rounded-lg text-[12.5px] sm:text-[13px] font-bold transition-colors ${
                    !subcategory
                      ? 'bg-[#D90429] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-[#0D1B3E] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {categorySlug === 'chhattisgarh' ? 'सभी 33 जिले' : 'सभी'}
                </a>
                {currentCatObj.subcategories.map((sub) => (
                  <a
                    key={sub}
                    href={`/category/${encodeURIComponent(categorySlug)}?sub=${encodeURIComponent(sub)}`}
                    onClick={(e) =>
                      handleSpaLinkClick(e, () => onSelectCategory(categorySlug, sub))
                    }
                    className={`px-2.5 sm:px-3 py-2 min-h-[40px] inline-flex items-center rounded-lg text-[12px] sm:text-[12.5px] font-bold transition-colors ${
                      subcategory === sub
                        ? 'bg-[#D90429] text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-[#0D1B3E] dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {sub}
                  </a>
                ))}
              </div>
            </div>
          )}
      </div>

      {/* Never render ads on search or bookmarks utility pages */}
      {(mode === 'category' || mode === 'video') && (
        <div className="mb-5">
          <TestAdSlot
            variant="leaderboard"
            ad={ads.find((a) => a.active && a.slot === 'header')}
            settings={settings}
            fallbackIndex={3}
            sizeLabel="728×90 · Category Banner"
            onAction={onOpenAdvertise}
          />
        </div>
      )}

      {paged.length === 0 ? (
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-12 text-center">
          {mode === 'bookmarks' && (
            <Bookmark className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          )}
          <p className="text-[18px] font-bold text-[#0D1B3E] dark:text-white">
            {mode === 'bookmarks'
              ? 'अभी कोई खबर सेव नहीं की गई है'
              : 'इस श्रेणी में अभी कोई समाचार नहीं मिला'}
          </p>
          <p className="text-[13.5px] text-slate-500 mt-1">
            {mode === 'bookmarks'
              ? 'किसी भी खबर को खोलकर “सेव करें” बटन दबाएँ।'
              : 'कृपया अन्य श्रेणी या जिला चुनें।'}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paged.map((article, idx) => (
              <article
                key={article.id}
                className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
              >
                <a
                  href={getArticlePath(article)}
                  onClick={(e) =>
                    handleSpaLinkClick(e, () =>
                      mode === 'video' || article.isVideo
                        ? onPlayVideo(article)
                        : onOpenArticle(article)
                    )
                  }
                  className="group text-left flex flex-col flex-1"
                >
                  <div className="relative">
                    <NewsImage
                      src={resolveArticleThumbnail(article)}
                      alt={article.imageAlt || formatCleanHeadline(article.title)}
                      aspectClass="aspect-[16/10]"
                      focalPoint={article.imageFocalPoint}
                      priority={idx === 0}
                    />
                    <span
                      className={`absolute bottom-2.5 left-2.5 px-2.5 py-0.5 rounded text-[11px] font-bold ${getCategoryBadgeColor(
                        article.category
                      )}`}
                    >
                      {article.subcategory ||
                        getCategoryName(article.category, categories, language)}
                    </span>
                    {(article.isVideo || mode === 'video') && (
                      <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                        <span className="w-12 h-12 rounded-full bg-[#D90429] text-white flex items-center justify-center shadow-lg">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-4 flex flex-col flex-1">
                    <h2 className="text-[16.5px] font-extrabold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug line-clamp-2 transition-colors">
                      {formatCleanHeadline(article.title)}
                    </h2>
                    <p className="text-[13.5px] text-slate-600 dark:text-slate-300 mt-2 line-clamp-2 leading-relaxed">
                      {article.summary}
                    </p>
                    <div className="mt-auto pt-3 flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatArticleDateShort(article.publishedAt, language)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        {formatReadingTime(article.readMinutes, language)}
                      </span>
                    </div>
                  </div>
                </a>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="mt-8 flex items-center justify-center gap-2 flex-wrap"
            >
              {Array.from({ length: totalPages }).map((_, idx) => {
                const targetPage = idx + 1;
                return (
                  <a
                    key={targetPage}
                    href={buildPageHref(targetPage)}
                    aria-current={safePage === targetPage ? 'page' : undefined}
                    onClick={(e) =>
                      handleSpaLinkClick(e, () => handleGoPage(targetPage))
                    }
                    className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[13px] font-bold tabular-nums transition-colors ${
                      safePage === targetPage
                        ? 'bg-[#D90429] text-white'
                        : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-[#0D1B3E] dark:text-white hover:border-[#D90429]'
                    }`}
                  >
                    {targetPage}
                  </a>
                );
              })}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
