import { ArrowLeft, BadgeCheck, ChevronRight, MapPin, Newspaper } from 'lucide-react';
import type { Article, Category, LanguageMode, Reporter } from '../types/cms';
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

interface AuthorProfilePageProps {
  reporter: Reporter;
  articles: Article[];
  categories: Category[];
  language: LanguageMode;
  onBack: () => void;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (slug: string) => void;
}

export function AuthorProfilePage({
  reporter,
  articles,
  categories,
  language,
  onBack,
  onOpenArticle,
  onSelectCategory,
}: AuthorProfilePageProps) {
  const isEditorialDesk = reporter.id === 'editorial-desk';
  const authorArticles = articles
    .filter(
      (a) =>
        a.status === 'published' &&
        (a.authorId === reporter.id ||
          a.authorName.trim() === reporter.name.trim() ||
          (isEditorialDesk && (!a.authorId || a.authorId === 'editorial-desk')))
    )
    .sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

  const initials = reporter.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();

  return (
    <div className="w-full max-w-[1180px] mx-auto px-3 sm:px-5 py-6 pb-20">
      <nav
        aria-label="Breadcrumb"
        className="mb-4 text-[13px] text-slate-600 dark:text-slate-400"
      >
        <ol className="flex items-center gap-1.5 flex-wrap">
          <li>
            <a
              href="/"
              onClick={(e) => handleSpaLinkClick(e, onBack)}
              className="inline-flex items-center gap-1 font-bold text-[#0D1B3E] dark:text-white hover:text-[#D90429]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>होम</span>
            </a>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </li>
          <li className="text-slate-500 dark:text-slate-400">लेखक</li>
          <li aria-hidden="true">
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </li>
          <li aria-current="page" className="font-semibold text-[#0D1B3E] dark:text-slate-200">
            {reporter.name}
          </li>
        </ol>
      </nav>

      {/* Author Profile Header Card */}
      <section className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#0D1B3E] text-white font-extrabold text-[22px] sm:text-[26px] flex items-center justify-center shrink-0">
            {initials || 'MM'}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] sm:text-[30px] font-extrabold text-[#0D1B3E] dark:text-white leading-tight">
                {reporter.name}
              </h1>
              {reporter.verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[12px] font-bold">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  <span>सत्यापित पत्रकार</span>
                </span>
              )}
            </div>
            <p className="text-[14.5px] font-semibold text-[#D90429] mt-1">
              {reporter.designation}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-[13px] text-slate-600 dark:text-slate-300 mt-2">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {reporter.location}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Newspaper className="w-3.5 h-3.5 text-slate-400" />
                {authorArticles.length} प्रकाशित खबरें
              </span>
            </div>
            {reporter.bio && (
              <p className="text-[14.5px] text-slate-700 dark:text-slate-200 leading-relaxed mt-3 max-w-3xl">
                {reporter.bio}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Author's Published Articles */}
      <section className="mt-7">
        <h2 className="text-[20px] font-extrabold text-[#0D1B3E] dark:text-white mb-4">
          {reporter.name} की प्रकाशित रिपोर्ट्स ({authorArticles.length})
        </h2>

        {authorArticles.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center text-slate-500">
            अभी इस पत्रकार की कोई प्रकाशित खबर उपलब्ध नहीं है।
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {authorArticles.map((art) => (
              <article
                key={art.id}
                className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs hover:border-[#D90429] transition-colors flex flex-col"
              >
                <a
                  href={getArticlePath(art)}
                  onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(art))}
                  className="text-left block w-full"
                >
                  <NewsImage
                    src={resolveArticleThumbnail(art)}
                    alt={art.imageAlt || formatCleanHeadline(art.title)}
                    aspectClass="aspect-[16/9]"
                    focalPoint={art.imageFocalPoint}
                  />
                </a>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <a
                      href={`/category/${encodeURIComponent(art.category)}`}
                      onClick={(e) =>
                        handleSpaLinkClick(e, () => onSelectCategory(art.category))
                      }
                      className={`px-2 py-0.5 rounded font-bold ${getCategoryBadgeColor(
                        art.category
                      )}`}
                    >
                      {getCategoryName(art.category, categories, language)}
                    </a>
                    <span className="text-slate-500">
                      {formatArticleDateShort(art.publishedAt, language)} · {formatReadingTime(art.readMinutes, language)}
                    </span>
                  </div>
                  <a
                    href={getArticlePath(art)}
                    onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(art))}
                    className="text-left mt-2 flex-1 block"
                  >
                    <h3 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white hover:text-[#D90429] leading-snug line-clamp-2">
                      {formatCleanHeadline(art.title)}
                    </h3>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 leading-relaxed">
                      {art.summary}
                    </p>
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
