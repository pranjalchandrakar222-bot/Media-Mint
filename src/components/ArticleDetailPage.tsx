import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Flag,
  MessageSquare,
  Printer,
  Send,
  ShieldAlert,
  TrendingUp,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type {
  Advertisement,
  Article,
  ArticleComment,
  Category,
  LanguageMode,
  Reporter,
  SiteSettings,
} from '../types/cms';
import { detectDistrictFromArticle } from '../data/cgDistrictsMeta';
import {
  formatArticleDateShort,
  formatArticleDateTime,
  formatCleanHeadline,
  formatReadingTime,
  formatRelativeTime,
  getCategoryBadgeColor,
  getCategoryName,
  isSafeHttpUrl,
} from '../utils/formatters';
import { resolveArticleThumbnail } from '../utils/imageCompression';
import { buildCanonicalUrl } from '../utils/seoManager';
import { getArticlePath } from '../utils/slugUtils';
import { handleSpaLinkClick } from '../config/siteConfig';
import { NewsImage } from './NewsImage';
import { TestAdSlot } from './TestAdSlot';
import type { InfoPageType } from './PortalFooter';

interface ArticleDetailPageProps {
  article: Article;
  allArticles: Article[];
  categories: Category[];
  reporters?: Reporter[];
  comments: ArticleComment[];
  ads: Advertisement[];
  settings?: SiteSettings;
  language: LanguageMode;
  currentUser: FirebaseUser | null;
  isBookmarked: boolean;
  onBack: () => void;
  onOpenArticle: (article: Article) => void;
  onOpenAuthor?: (reporterId: string) => void;
  onSelectCategory: (slug: string, sub?: string) => void;
  onSelectDistrict?: (districtOrSlug: string) => void;
  onToggleBookmark: (articleId: string) => void;
  onPostComment: (articleId: string, body: string) => Promise<void>;
  onOpenCorrection: (article: Article) => void;
  onOpenAdvertise: () => void;
  onOpenInfoPage?: (page: InfoPageType) => void;
  onRequestLogin: () => void;
}

export function ArticleDetailPage({
  article,
  allArticles,
  categories,
  reporters = [],
  comments,
  ads,
  settings,
  language,
  currentUser,
  isBookmarked,
  onBack,
  onOpenArticle,
  onOpenAuthor,
  onSelectCategory,
  onSelectDistrict,
  onToggleBookmark,
  onPostComment,
  onOpenCorrection,
  onOpenAdvertise,
  onOpenInfoPage,
  onRequestLogin,
}: ArticleDetailPageProps) {
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>(() => {
    try {
      const saved = localStorage.getItem('mmn_font_scale');
      if (saved === 'sm' || saved === 'md' || saved === 'lg') return saved;
    } catch {
      // Ignore storage error
    }
    return 'md';
  });
  const [readProgress, setReadProgress] = useState<number>(0);
  const [showBackToTop, setShowBackToTop] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [commentNotice, setCommentNotice] = useState<string | null>(null);

  const cleanTitle = formatCleanHeadline(article.title);
  const categoryName = getCategoryName(article.category, categories, language);

  const handleSetFontScale = (scale: 'sm' | 'md' | 'lg') => {
    setFontScale(scale);
    try {
      localStorage.setItem('mmn_font_scale', scale);
    } catch {
      // Ignore storage error
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setReadProgress(0);
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [article.id]);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setReadProgress(pct);
      setShowBackToTop(scrollTop > 450);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const published = allArticles.filter((a) => a.status === 'published');
  const currentIdx = published.findIndex((a) => a.id === article.id);
  const prevArticle = currentIdx > 0 ? published[currentIdx - 1] : null;
  const nextArticle =
    currentIdx >= 0 && currentIdx < published.length - 1
      ? published[currentIdx + 1]
      : null;

  const sameCategoryRelated = published.filter(
    (a) => a.id !== article.id && a.category === article.category
  );
  const fallbackRelated = published.filter(
    (a) => a.id !== article.id && a.category !== article.category
  );
  const related = [...sameCategoryRelated, ...fallbackRelated].slice(0, 6);
  const inArticleRelated = related.slice(0, 3);
  const bottomRelated = related.slice(0, 4);

  const trending = published
    .filter((a) => a.id !== article.id)
    .sort((a, b) => {
      const scoreA = (a.isBreaking ? 2 : 0) + (a.isTrending || a.isFeatured ? 1 : 0);
      const scoreB = (b.isBreaking ? 2 : 0) + (b.isTrending || b.isFeatured ? 1 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    })
    .slice(0, 5);

  const matchedReporter = reporters.find(
    (r) =>
      r.active &&
      ((article.authorId && r.id === article.authorId) ||
        r.name.trim() === article.authorName.trim())
  );

  const resolvedAuthorId =
    matchedReporter?.id || article.authorId?.trim() || 'editorial-desk';
  const resolvedAuthorHref = `/author/${encodeURIComponent(resolvedAuthorId)}`;

  const displayAuthorName =
    article.authorName?.trim() &&
    !/^(admin|test|unknown|null)$/i.test(article.authorName.trim())
      ? article.authorName.trim()
      : 'संपादकीय डेस्क, महासमुंद';

  const authorInitials = displayAuthorName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();

  const photoCreditLabel =
    article.imageCredit?.trim() ||
    (article.source?.trim() ? `${article.source.trim()} / MediaMintNews डेस्क` : 'MediaMintNews संपादकीय डेस्क');

  const articleComments = comments.filter(
    (c) =>
      c.articleId === article.id &&
      (c.status === 'approved' ||
        (currentUser && c.authorUid === currentUser.uid && c.status === 'pending'))
  );
  const headerAd = ads.find((ad) => ad.active && ad.slot === 'header');
  const sidebarAd = ads.find((ad) => ad.active && ad.slot === 'sidebar');
  const inArticleAd = ads.find((ad) => ad.active && ad.slot === 'in-article');
  const belowArticleAd = ads.find((ad) => ad.active && ad.slot === 'below-article');

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const plainContent = (article.content || [])
      .map((line) => line.replace(/^#+\s*/, ''))
      .join(' ');
    const utterance = new SpeechSynthesisUtterance(
      `${cleanTitle}। ${article.subheadline || article.summary}। ${plainContent}`
    );
    utterance.lang = 'hi-IN';
    utterance.rate = 0.96;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const shareUrl = buildCanonicalUrl(getArticlePath(article));
  const shareText = encodeURIComponent(`${cleanTitle} — MediaMintNews`);
  const shareEncodedUrl = encodeURIComponent(shareUrl);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${cleanTitle}\n${shareUrl}`);
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    setCommentNotice(null);
    try {
      await onPostComment(article.id, commentText.trim());
      setCommentText('');
      setCommentNotice(
        'आपकी टिप्पणी प्राप्त हुई है। संपादकीय समीक्षा (Moderation) के बाद यह सभी पाठकों के लिए प्रकाशित की जाएगी।'
      );
    } catch {
      setCommentNotice('टिप्पणी भेजने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setPostingComment(false);
    }
  };

  // Optimal Hindi editorial typography: 18px default with 1.8 line-height
  const bodySizeClass =
    fontScale === 'sm'
      ? 'text-[16px] leading-[1.78]'
      : fontScale === 'lg'
      ? 'text-[20px] leading-[1.88]'
      : 'text-[18px] leading-[1.8]';

  const contentBlocks =
    article.content && article.content.length > 0
      ? article.content
      : [article.summary];
  const inlineRelatedAfterIdx = Math.min(2, Math.max(0, contentBlocks.length - 1));

  return (
    <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-5 py-4 sm:py-5 pb-20 md:pb-14">
      {/* Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-1 bg-transparent z-50 pointer-events-none no-print"
      >
        <div
          className="h-full bg-[#D90429] transition-[width] duration-150 ease-out"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      {/* CLS-Safe Top Article Header Ad Container (min-h-[90px]) */}
      <div className="mb-4">
        <TestAdSlot
          variant="leaderboard"
          ad={headerAd}
          settings={settings}
          fallbackIndex={0}
          sizeLabel="728×90 · Article Top"
          onAction={onOpenAdvertise}
          reserveSpace
        />
      </div>

      {/* Breadcrumb Navigation: होम > कैटेगरी > खबर का शीर्षक */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center justify-between gap-2 mb-4 text-[13px] text-slate-600 dark:text-slate-400"
      >
        <ol className="flex items-center gap-1.5 flex-wrap min-w-0">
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
          <li>
            <a
              href={`/category/${encodeURIComponent(article.category)}`}
              onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory(article.category))}
              className="hover:text-[#D90429] font-semibold"
            >
              {categoryName}
            </a>
          </li>
          <li aria-hidden="true">
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </li>
          <li
            aria-current="page"
            className="text-slate-500 dark:text-slate-300 font-medium truncate max-w-[260px] sm:max-w-[440px]"
          >
            {cleanTitle}
          </li>
        </ol>

        <span className="inline-flex items-center gap-1 tabular-nums text-[12px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
          <BookOpen className="w-3.5 h-3.5 text-[#D90429]" />
          {formatReadingTime(article.readMinutes, language)}
        </span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Main Article Column (8 cols) */}
        <article className="lg:col-span-8 min-w-0 bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-8 shadow-xs break-words">
          {/* Category, District, Content Type & Fact-Check Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/category/${encodeURIComponent(article.category)}`}
              onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory(article.category))}
              className={`px-2.5 py-0.5 rounded-md text-[12px] font-bold ${getCategoryBadgeColor(
                article.category
              )}`}
            >
              {categoryName}
            </a>
            {(() => {
              const matchedDist = detectDistrictFromArticle(article);
              if (!matchedDist) {
                return article.subcategory ? (
                  <span className="text-[12.5px] font-semibold text-slate-600 dark:text-slate-300">
                    {article.subcategory}
                  </span>
                ) : null;
              }
              return (
                <a
                  href={`/district/${encodeURIComponent(matchedDist.slug)}`}
                  onClick={(e) =>
                    handleSpaLinkClick(e, () =>
                      onSelectDistrict
                        ? onSelectDistrict(matchedDist.slug)
                        : onSelectCategory('chhattisgarh', matchedDist.nameHi)
                    )
                  }
                  className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-[#D90429] hover:text-white text-[12px] font-bold text-[#0D1B3E] dark:text-slate-200 transition-colors"
                >
                  जिला: {matchedDist.nameHi}
                </a>
              );
            })()}
            {article.contentType && article.contentType !== 'news' && (
              <span className="px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 text-[11.5px] font-bold">
                {article.contentType === 'dpr'
                  ? 'शासन एवं विकास अपडेट'
                  : article.contentType === 'analysis'
                  ? 'विशेष विश्लेषण'
                  : article.contentType === 'opinion'
                  ? 'ओपिनियन / विचार'
                  : 'फैक्ट चेक'}
              </span>
            )}
            {article.department && (
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 text-[11.5px] font-semibold">
                विभाग: {article.department}
              </span>
            )}
            {article.factCheckVerdict && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[12px] font-bold">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Fact Check: {article.factCheckVerdict}</span>
              </span>
            )}
          </div>

          {/* 1. Clean Journalistic H1 Headline & Sub-headline */}
          <h1 className="text-[24px] sm:text-[34px] font-extrabold text-[#0D1B3E] dark:text-white leading-[1.28] mt-3">
            {cleanTitle}
          </h1>

          {(article.subheadline || article.summary) && (
            <p className="text-[16px] sm:text-[18px] text-slate-600 dark:text-slate-300 leading-[1.68] mt-3">
              {article.subheadline || article.summary}
            </p>
          )}

          {/* Author Byline Box: Author Name, Location, Published & Updated IST Timestamps, Reading Time */}
          <div className="mt-5 p-3.5 sm:p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-[13px] text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#0D1B3E] text-white font-extrabold text-[13px] flex items-center justify-center shrink-0">
                {authorInitials || <User className="w-4 h-4" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    लेखक:
                  </span>
                  {onOpenAuthor ? (
                    <a
                      href={resolvedAuthorHref}
                      rel="author"
                      onClick={(e) => handleSpaLinkClick(e, () => onOpenAuthor(resolvedAuthorId))}
                      className="font-bold text-[#0D1B3E] dark:text-white hover:text-[#D90429] underline-offset-2 hover:underline transition-colors"
                    >
                      {displayAuthorName}
                    </a>
                  ) : (
                    <a
                      href={resolvedAuthorHref}
                      rel="author"
                      className="font-bold text-[#0D1B3E] dark:text-white hover:text-[#D90429] underline-offset-2 hover:underline transition-colors"
                    >
                      {displayAuthorName}
                    </a>
                  )}
                  <BadgeCheck
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-label="सत्यापित संपादकीय डेस्क"
                  />
                </div>
                <div className="text-[12px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <span>{article.location || 'महासमुंद, छत्तीसगढ़'}</span>
                  {article.source && (
                    <>
                      <span>·</span>
                      <span>स्रोत: {article.source}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-600 dark:text-slate-300 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#D90429]" />
                <span>प्रकाशित: {formatArticleDateTime(article.publishedAt, language)}</span>
              </span>
              {article.updatedAt && article.updatedAt !== article.publishedAt && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>अपडेट: {formatArticleDateTime(article.updatedAt, language)}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-semibold text-[#0D1B3E] dark:text-slate-200">
                <BookOpen className="w-3.5 h-3.5 text-[#D90429]" />
                <span>{formatReadingTime(article.readMinutes, language)}</span>
              </span>
            </div>
          </div>

          {/* Interactive Action Bar: Share (WhatsApp, FB, X, Telegram, Copy), Print, Bookmark, Font Size, TTS */}
          <div className="mt-4 py-3 border-y border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2.5 no-print">
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={`https://wa.me/?text=${shareText}%0A%0A${shareEncodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#25D366] text-white text-[12px] font-bold hover:opacity-90"
              >
                WhatsApp
              </a>
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${shareEncodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1877F2] text-white text-[12px] font-bold hover:opacity-90"
              >
                Facebook
              </a>
              <a
                href={`https://twitter.com/intent/tweet?text=${shareText}&url=${shareEncodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#0F172A] text-white text-[12px] font-bold hover:opacity-90"
              >
                X
              </a>
              <a
                href={`https://t.me/share/url?url=${shareEncodedUrl}&text=${shareText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#0088CC] text-white text-[12px] font-bold hover:opacity-90"
              >
                Telegram
              </a>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[12px] font-semibold text-[#0D1B3E] dark:text-slate-100 hover:border-[#0D1B3E]"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'कॉपी हुआ' : 'लिंक'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[12px] font-semibold text-[#0D1B3E] dark:text-slate-100 hover:border-[#0D1B3E]"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">प्रिंट</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Text-to-Speech (Listen to News) */}
              <button
                type="button"
                onClick={handleToggleSpeech}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-[12px] font-bold transition-colors ${
                  speaking
                    ? 'bg-[#D90429] text-white'
                    : 'bg-[#0D1B3E] text-white hover:bg-[#D90429]'
                }`}
              >
                {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{speaking ? 'रोकें' : 'खबर सुनें'}</span>
              </button>

              {/* Bookmark */}
              <button
                type="button"
                onClick={() => onToggleBookmark(article.id)}
                className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg border text-[12px] font-semibold transition-colors ${
                  isBookmarked
                    ? 'bg-amber-50 border-amber-400 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                    : 'border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-slate-100'
                }`}
              >
                {isBookmarked ? (
                  <BookmarkCheck className="w-3.5 h-3.5 text-[#D90429]" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" />
                )}
                <span>{isBookmarked ? 'सेव किया' : 'सेव करें'}</span>
              </button>

              {/* Font Size Switcher */}
              <div className="inline-flex border border-slate-300 dark:border-slate-600 rounded-lg overflow-hidden">
                {(['sm', 'md', 'lg'] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => handleSetFontScale(sc)}
                    className={`min-h-[36px] px-2.5 py-1 text-[12px] font-bold ${
                      fontScale === sc
                        ? 'bg-[#0D1B3E] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {sc === 'sm' ? 'अ-' : sc === 'md' ? 'अ' : 'अ+'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Featured Image with explicit width/height, high fetchPriority for LCP, descriptive Hindi alt, and visible Photo Credit caption */}
          {article.imageUrl && (
            <figure className="mt-6">
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                <NewsImage
                  src={article.imageUrl}
                  alt={article.imageAlt || article.imageCaption || cleanTitle}
                  width={1200}
                  height={675}
                  aspectClass={
                    article.imageUrl.startsWith('/assets/aistudio/')
                      ? 'aspect-[4/3] sm:aspect-[16/10] max-h-[540px]'
                      : 'aspect-[16/9]'
                  }
                  fit={
                    article.imageUrl.startsWith('/assets/aistudio/')
                      ? 'contain'
                      : 'cover'
                  }
                  focalPoint={article.imageFocalPoint}
                  priority={true}
                />
              </div>
              <figcaption className="mt-2 px-1 text-[12.5px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                <span>{article.imageCaption || cleanTitle}</span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                  <Camera className="w-3.5 h-3.5 text-[#D90429] shrink-0" />
                  <span>फ़ोटो क्रेडिट / स्रोत: {photoCreditLabel}</span>
                </span>
              </figcaption>
            </figure>
          )}

          {/* Embedded YouTube Video if present */}
          {article.videoUrl && isSafeHttpUrl(article.videoUrl) && (
            <div className="mt-6 rounded-xl overflow-hidden aspect-video bg-black">
              <iframe
                src={article.videoUrl}
                title={cleanTitle}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* Detailed Article Body (18px, 1.8 line-height + CLS-safe In-Article Ad after P2 + Automatic "यह भी पढ़ें" internal links) */}
          <div className="mt-7 space-y-5 text-[#1F2937] dark:text-slate-200 w-full max-w-[70ch] break-words">
            {contentBlocks.map((block, i) => {
              let node;
              if (block.startsWith('## ')) {
                node = (
                  <h2 className="text-[21px] sm:text-[24px] font-extrabold text-[#0D1B3E] dark:text-white pt-2">
                    {block.replace(/^##\s*/, '')}
                  </h2>
                );
              } else if (block.startsWith('### ')) {
                node = (
                  <h3 className="text-[19px] font-bold text-[#0D1B3E] dark:text-slate-100 pt-1">
                    {block.replace(/^###\s*/, '')}
                  </h3>
                );
              } else if (block.startsWith('> ')) {
                node = (
                  <blockquote className="my-5 py-4 px-5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[18px] font-serif italic text-[#0D1B3E] dark:text-slate-100">
                    “{block.replace(/^>\s*/, '')}”
                  </blockquote>
                );
              } else {
                node = <p className={bodySizeClass}>{block}</p>;
              }

              return (
                <div key={i}>
                  {node}

                  {/* In-Article CLS-Safe Ad Container after Paragraph 2 (min-h-[250px]) */}
                  {i === 1 && (
                    <div className="my-5">
                      <TestAdSlot
                        variant="in-article"
                        ad={inArticleAd}
                        settings={settings}
                        fallbackIndex={2}
                        sizeLabel="In-Article Fluid"
                        onAction={onOpenAdvertise}
                        reserveSpace
                      />
                    </div>
                  )}

                  {/* Automatic Internal Linking: "यह भी पढ़ें" (Related News) inside Article Body */}
                  {i === inlineRelatedAfterIdx && inArticleRelated.length > 0 && (
                    <aside
                      aria-label="यह भी पढ़ें"
                      className="my-6 p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 no-print"
                    >
                      <p className="text-[13.5px] font-extrabold text-[#D90429] uppercase tracking-wide mb-2.5">
                        यह भी पढ़ें (Related News)
                      </p>
                      <ul className="space-y-2.5 divide-y divide-slate-200/80 dark:divide-slate-700/80">
                        {inArticleRelated.map((rel) => (
                          <li key={rel.id} className="pt-2 first:pt-0">
                            <a
                              href={getArticlePath(rel)}
                              onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(rel))}
                              className="group w-full text-left flex items-start gap-2 text-[14.5px] font-bold text-[#0D1B3E] dark:text-slate-100 hover:text-[#D90429] leading-snug transition-colors"
                            >
                              <ChevronRight className="w-4 h-4 text-[#D90429] shrink-0 mt-0.5" />
                              <span>{formatCleanHeadline(rel.title)}</span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </aside>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tags, Verified Sources, Correction History & Error Report */}
          <div className="mt-8 pt-5 border-t border-slate-200 dark:border-slate-700 space-y-4">
            {article.tags && article.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className="font-bold text-[#0D1B3E] dark:text-white">
                  टैग्स:
                </span>
                {article.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {(article.contentType === 'dpr' || article.category === 'dpr-news') && (
              <div className="p-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-[12.5px] text-indigo-950 dark:text-indigo-200 leading-relaxed">
                <strong className="font-extrabold">
                  आधिकारिक जनसंपर्क विज्ञप्ति सूचना (Official Press Release Disclosure):
                </strong>{' '}
                यह समाचार छत्तीसगढ़ जनसंपर्क विभाग (DPR) / प्रेस इन्फॉर्मेशन ब्यूरो (PIB) की आधिकारिक विज्ञप्ति और सार्वजनिक अभिलेखों पर आधारित है, जिसे MediaMintNews संपादकीय डेस्क द्वारा जनहित संदर्भ के साथ प्रस्तुत किया गया है।
              </div>
            )}

            {(article.sourceUrl ||
              (article.references && article.references.length > 0)) && (
              <div className="text-[12.5px] text-slate-600 dark:text-slate-400 space-y-1">
                <span className="font-bold text-[#0D1B3E] dark:text-slate-200">
                  सत्यापित स्रोत एवं संदर्भ:{' '}
                </span>
                {article.sourceUrl && isSafeHttpUrl(article.sourceUrl) && (
                  <span className="inline-flex flex-wrap items-center gap-2 mr-2">
                    {article.source && (
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {article.source}
                      </span>
                    )}
                    <a
                      href={article.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="text-[#D90429] hover:underline font-bold"
                    >
                      मूल रिपोर्ट पढ़ें (Read original) ↗
                    </a>
                  </span>
                )}
                {article.references && article.references.length > 0 && (
                  <span className="inline-flex flex-wrap gap-x-2 gap-y-1">
                    {article.references.map((ref, idx) =>
                      isSafeHttpUrl(ref) ? (
                        <a
                          key={`${ref}-${idx}`}
                          href={ref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#0D1B3E] dark:text-sky-300 hover:underline break-all"
                        >
                          [संदर्भ {idx + 1}] ↗
                        </a>
                      ) : (
                        <span key={`${ref}-${idx}`}>{ref}</span>
                      )
                    )}
                  </span>
                )}
              </div>
            )}

            {(article.correctionNote ||
              (article.correctionHistory &&
                article.correctionHistory.length > 0)) && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[12.5px] text-amber-900 dark:text-amber-200 space-y-1.5">
                <p className="font-extrabold">
                  संपादकीय सुधार एवं अपडेट इतिहास (Corrections &amp; Update History):
                </p>
                {article.correctionNote && <p>{article.correctionNote}</p>}
                {article.correctionHistory &&
                  article.correctionHistory.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1">
                      {article.correctionHistory.map((item, idx) => (
                        <li key={`${item.date}-${idx}`}>
                          <span className="font-bold">
                            {formatArticleDateTime(item.date, language)}:
                          </span>{' '}
                          {item.note}
                          {item.correctedBy ? ` (${item.correctedBy})` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => onOpenCorrection(article)}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-slate-500 hover:text-[#D90429] transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>त्रुटि सुधार / रिपोर्ट करें</span>
              </button>
            </div>
          </div>

          {/* Author Bio Box (Google News & AdSense E-E-A-T Trust Signal) */}
          <section
            aria-label="लेखक परिचय"
            className="mt-7 p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-[#0D1B3E] text-white font-extrabold text-[15px] flex items-center justify-center shrink-0">
                {authorInitials || 'MM'}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white">
                    {displayAuthorName}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>सत्यापित संपादकीय लेखक</span>
                  </span>
                </div>
                <p className="text-[12.5px] font-semibold text-[#D90429] mt-0.5">
                  {matchedReporter?.designation || 'संपादकीय संवाददाता, MediaMintNews'} ·{' '}
                  {matchedReporter?.location || 'महासमुंद, छत्तीसगढ़'}
                </p>
                <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
                  {matchedReporter?.bio ||
                    'MediaMintNews संपादकीय डेस्क छत्तीसगढ़ के सभी 33 जिलों, राष्ट्रीय नीतियों, प्रशासन, शिक्षा, खेल और जनहित से जुड़े समाचारों की तथ्य-आधारित और निष्पक्ष रिपोर्टिंग के लिए समर्पित है।'}
                </p>
                <div className="flex flex-wrap items-center gap-3 mt-2.5 text-[12.5px] font-bold">
                  <a
                    href={resolvedAuthorHref}
                    onClick={(e) =>
                      onOpenAuthor
                        ? handleSpaLinkClick(e, () => onOpenAuthor(resolvedAuthorId))
                        : undefined
                    }
                    className="text-[#0D1B3E] dark:text-sky-300 hover:text-[#D90429] hover:underline"
                  >
                    इस लेखक की सभी खबरें पढ़ें →
                  </a>
                  <a
                    href="/editorial-policy"
                    onClick={(e) =>
                      onOpenInfoPage
                        ? handleSpaLinkClick(e, () => onOpenInfoPage('editorial'))
                        : undefined
                    }
                    className="text-slate-600 dark:text-slate-300 hover:text-[#D90429] hover:underline"
                  >
                    संपादकीय नीति
                  </a>
                  <a
                    href="/fact-check-policy"
                    onClick={(e) =>
                      onOpenInfoPage
                        ? handleSpaLinkClick(e, () => onOpenInfoPage('fact-check'))
                        : undefined
                    }
                    className="text-slate-600 dark:text-slate-300 hover:text-[#D90429] hover:underline"
                  >
                    फैक्ट-चेक नीति
                  </a>
                  <a
                    href="/corrections-policy"
                    onClick={(e) =>
                      onOpenInfoPage
                        ? handleSpaLinkClick(e, () => onOpenInfoPage('corrections'))
                        : undefined
                    }
                    className="text-slate-600 dark:text-slate-300 hover:text-[#D90429] hover:underline"
                  >
                    सुधार नीति
                  </a>
                </div>
              </div>
            </div>
          </section>

          {/* Bottom "यह भी पढ़ें — संबंधित खबरें" Internal Links Grid */}
          {bottomRelated.length > 0 && (
            <section
              aria-label="यह भी पढ़ें — संबंधित खबरें"
              className="mt-7 pt-6 border-t border-slate-200 dark:border-slate-700 no-print"
            >
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white mb-4">
                यह भी पढ़ें — संबंधित खबरें
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {bottomRelated.map((rel) => (
                  <a
                    key={rel.id}
                    href={getArticlePath(rel)}
                    onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(rel))}
                    className="group text-left flex items-start gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#D90429] transition-colors"
                  >
                    <div className="w-24 h-17 rounded-lg overflow-hidden shrink-0">
                      <NewsImage
                        src={resolveArticleThumbnail(rel)}
                        alt={rel.imageAlt || formatCleanHeadline(rel.title)}
                        width={320}
                        height={210}
                        aspectClass="w-full h-full"
                        className="w-full h-full"
                        focalPoint={rel.imageFocalPoint}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[10.5px] font-bold text-[#D90429] block">
                        {getCategoryName(rel.category, categories, language)}
                      </span>
                      <h3 className="text-[13.5px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] leading-snug line-clamp-2 mt-0.5">
                        {formatCleanHeadline(rel.title)}
                      </h3>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                        {formatArticleDateShort(rel.publishedAt, language)} · {formatReadingTime(rel.readMinutes, language)}
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* Below-Article Ad Slot */}
          <div className="mt-6">
            <TestAdSlot
              variant="leaderboard"
              ad={belowArticleAd}
              settings={settings}
              sizeLabel="Below-Article Responsive"
              onAction={onOpenAdvertise}
            />
          </div>

          {/* Previous & Next Article */}
          <div className="mt-7 pt-5 border-t border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-4 no-print">
            {prevArticle ? (
              <a
                href={getArticlePath(prevArticle)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(prevArticle))}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#D90429] text-left transition-colors block"
              >
                <span className="text-[11.5px] font-bold text-slate-500 flex items-center gap-1">
                  <ArrowLeft className="w-3.5 h-3.5" /> पिछली खबर
                </span>
                <p className="text-[14px] font-bold text-[#0D1B3E] dark:text-white mt-1 line-clamp-2">
                  {formatCleanHeadline(prevArticle.title)}
                </p>
              </a>
            ) : (
              <div />
            )}

            {nextArticle && (
              <a
                href={getArticlePath(nextArticle)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(nextArticle))}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#D90429] text-left sm:text-right transition-colors block"
              >
                <span className="text-[11.5px] font-bold text-slate-500 inline-flex items-center gap-1">
                  अगली खबर <ArrowRight className="w-3.5 h-3.5" />
                </span>
                <p className="text-[14px] font-bold text-[#0D1B3E] dark:text-white mt-1 line-clamp-2">
                  {formatCleanHeadline(nextArticle.title)}
                </p>
              </a>
            )}
          </div>

          {/* Reader Comments Section */}
          <section className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-700 no-print">
            <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#D90429]" />
              <span>पाठकों की टिप्पणियाँ ({articleComments.length})</span>
            </h2>

            {currentUser ? (
              <form
                onSubmit={(e) => void handleSubmitComment(e)}
                className="mt-4 space-y-2.5"
              >
                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="इस खबर पर अपने विचार लिखें..."
                  className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] dark:text-white focus:outline-none focus:border-[#0D1B3E]"
                />
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11.5px] text-slate-500">
                    टिप्पणियाँ संपादकीय समीक्षा के बाद सार्वजनिक की जाती हैं।
                  </span>
                  <button
                    type="submit"
                    disabled={postingComment || commentText.trim().length < 2}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{postingComment ? 'भेजा जा रहा है...' : 'टिप्पणी पोस्ट करें'}</span>
                  </button>
                </div>
                {commentNotice && (
                  <p className="text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2">
                    {commentNotice}
                  </p>
                )}
              </form>
            ) : (
              <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[13.5px] text-slate-600 dark:text-slate-300">
                  टिप्पणी करने के लिए अपने Google खाते से सत्यापित साइन-इन करें।
                </p>
                <button
                  type="button"
                  onClick={onRequestLogin}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0D1B3E] text-white text-[13px] font-bold hover:bg-[#D90429] transition-colors"
                >
                  टिप्पणी हेतु साइन-इन
                </button>
              </div>
            )}

            <div className="mt-5 space-y-3">
              {articleComments.length === 0 ? (
                <p className="text-[13.5px] text-slate-500">
                  अभी कोई टिप्पणी नहीं है। पहले पाठक बनें जो अपने विचार साझा करें!
                </p>
              ) : (
                articleComments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700"
                  >
                    <div className="flex items-center justify-between text-[12px]">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#0D1B3E] dark:text-white">
                          {c.authorName}
                        </span>
                        {c.status === 'pending' && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10.5px] font-bold">
                            समीक्षाधीन
                          </span>
                        )}
                      </div>
                      <span className="text-slate-500">
                        {formatRelativeTime(c.createdAt, language)}
                      </span>
                    </div>
                    <p className="text-[14px] text-slate-700 dark:text-slate-200 mt-1.5 leading-relaxed">
                      {c.body}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </article>

        {/* Right Sidebar (4 cols): Trending, CLS-safe Sidebar Ad (min-h-[250px]) & Related */}
        <aside className="lg:col-span-4 min-w-0 space-y-5 no-print">
          {/* Trending Top 5 */}
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
            <div className="bg-[#D90429] text-white px-4 py-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              <h2 className="text-[16px] font-extrabold">प्रमुख खबरें</h2>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-700 px-4 py-1">
              {trending.map((t, i) => (
                <a
                  key={t.id}
                  href={getArticlePath(t)}
                  onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(t))}
                  className="group w-full text-left py-3 flex items-start gap-2.5"
                >
                  <span className="w-6 h-6 rounded-full bg-[#D90429] text-white text-[12px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {i + 1}
                  </span>
                  <span className="text-[14px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] leading-snug">
                    {formatCleanHeadline(t.title)}
                  </span>
                </a>
              ))}
            </div>
          </div>

          {/* CLS-Safe Sidebar Ad Container (min-h-[250px]) */}
          <TestAdSlot
            variant="rectangle"
            ad={sidebarAd}
            settings={settings}
            fallbackIndex={1}
            sizeLabel="300×250 · Sidebar MPU"
            onAction={onOpenAdvertise}
            reserveSpace
          />

          {/* Sidebar Related News */}
          {related.length > 0 && (
            <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs">
              <h2 className="text-[17px] font-extrabold text-[#0D1B3E] dark:text-white pb-2.5 border-b border-slate-200 dark:border-slate-700">
                संबंधित खबरें
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {related.slice(0, 4).map((rel) => (
                  <a
                    key={rel.id}
                    href={getArticlePath(rel)}
                    onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(rel))}
                    className="group w-full text-left py-3 flex items-start gap-3"
                  >
                    <div className="w-20 h-16 rounded-lg overflow-hidden shrink-0">
                      <NewsImage
                        src={resolveArticleThumbnail(rel)}
                        alt={rel.imageAlt || formatCleanHeadline(rel.title)}
                        width={240}
                        height={180}
                        aspectClass="w-full h-full"
                        className="w-full h-full"
                        focalPoint={rel.imageFocalPoint}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[13.5px] font-bold text-[#0D1B3E] dark:text-slate-100 group-hover:text-[#D90429] line-clamp-2 leading-snug">
                        {formatCleanHeadline(rel.title)}
                      </h3>
                      <span className="text-[11px] text-slate-500 mt-1 block">
                        {formatArticleDateShort(rel.publishedAt, language)} · {formatReadingTime(rel.readMinutes, language)}
                      </span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Floating Back to Top Button */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="शीर्ष पर जाएँ"
          className="fixed bottom-20 md:bottom-6 right-4 z-40 w-11 h-11 rounded-full bg-[#0D1B3E] hover:bg-[#D90429] text-white shadow-lg flex items-center justify-center transition-colors no-print"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
