import { ArrowLeft, FileSearch, Home, Newspaper, Search } from 'lucide-react';
import type { Article, Category, LanguageMode } from '../types/cms';
import { formatRelativeTime, getCategoryName } from '../utils/formatters';
import { resolveArticleThumbnail } from '../utils/imageCompression';
import { NewsImage } from './NewsImage';

interface NotFoundPageProps {
  requestedPath: string;
  latestArticles: Article[];
  categories: Category[];
  language: LanguageMode;
  onNavigateHome: () => void;
  onOpenArticle: (article: Article) => void;
  onOpenSearch: () => void;
  onSelectCategory: (slug: string) => void;
}

export function NotFoundPage({
  requestedPath,
  latestArticles,
  categories,
  language,
  onNavigateHome,
  onOpenArticle,
  onOpenSearch,
  onSelectCategory,
}: NotFoundPageProps) {
  const suggestions = latestArticles
    .filter((a) => a.status === 'published')
    .slice(0, 6);

  return (
    <div className="w-full max-w-[1040px] mx-auto px-3 sm:px-5 py-8 sm:py-12 pb-20">
      <section className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-6 sm:p-10 text-center shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-[#D90429]/10 text-[#D90429] mx-auto flex items-center justify-center">
          <FileSearch className="w-7 h-7" />
        </div>
        <p className="text-[12px] font-extrabold uppercase tracking-widest text-[#D90429] mt-4">
          404 · पृष्ठ उपलब्ध नहीं है
        </p>
        <h1 className="text-[24px] sm:text-[32px] font-extrabold text-[#0D1B3E] dark:text-white mt-2 leading-tight">
          क्षमा करें, यह खबर या पृष्ठ उपलब्ध नहीं है
        </h1>
        <p className="text-[14.5px] text-slate-600 dark:text-slate-300 mt-3 max-w-xl mx-auto leading-relaxed">
          हो सकता है यह समाचार हटा दिया गया हो, इसका लिंक बदल गया हो या पता गलत दर्ज किया गया हो।
        </p>
        {requestedPath && (
          <p className="text-[12px] font-mono text-slate-400 mt-2 break-all">
            {requestedPath}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-[13.5px] font-bold transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>होमपेज पर जाएँ</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectCategory('chhattisgarh')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D1B3E] hover:bg-[#172B5E] text-white text-[13.5px] font-bold transition-colors"
          >
            <Newspaper className="w-4 h-4" />
            <span>छत्तीसगढ़ समाचार</span>
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-white hover:border-[#D90429] text-[13.5px] font-bold transition-colors"
          >
            <Search className="w-4 h-4" />
            <span>खबर खोजें</span>
          </button>
        </div>
      </section>

      {suggestions.length > 0 && (
        <section className="mt-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[19px] font-extrabold text-[#0D1B3E] dark:text-white">
              ताज़ा प्रमुख खबरें पढ़ें
            </h2>
            <button
              type="button"
              onClick={onNavigateHome}
              className="inline-flex items-center gap-1 text-[13px] font-bold text-[#D90429] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>सभी खबरें</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {suggestions.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => onOpenArticle(art)}
                className="group bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden text-left hover:border-[#D90429] transition-colors shadow-xs"
              >
                <NewsImage
                  src={resolveArticleThumbnail(art)}
                  alt={art.title}
                  aspectClass="aspect-[16/9]"
                  focalPoint={art.imageFocalPoint}
                />
                <div className="p-3.5">
                  <span className="text-[11px] font-bold text-[#D90429]">
                    {getCategoryName(art.category, categories, language)}
                  </span>
                  <h3 className="text-[14.5px] font-bold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug line-clamp-2 mt-1">
                    {art.title}
                  </h3>
                  <span className="text-[11.5px] text-slate-500 mt-1.5 block">
                    {formatRelativeTime(art.publishedAt, language)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
