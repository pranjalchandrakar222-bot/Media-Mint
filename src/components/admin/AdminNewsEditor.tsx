import { useMemo, useState } from 'react';
import {
  Bold,
  Eye,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  List,
  Monitor,
  Quote,
  Save,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { Article, ArticleStatus, Category, MediaItem, Reporter } from '../../types/cms';
import { makeSafeId } from '../../services/cmsService';
import {
  getAiUnavailableNotice,
  isAiAssistantConfigured,
  requestAiAssist,
} from '../../services/aiAssistantService';

interface AdminNewsEditorProps {
  initialArticle?: Article | null;
  categories: Category[];
  reporters: Reporter[];
  mediaLibrary: MediaItem[];
  onSave: (article: Article) => Promise<void>;
  onCancel: () => void;
}

export function AdminNewsEditor({
  initialArticle,
  categories,
  reporters,
  mediaLibrary,
  onSave,
  onCancel,
}: AdminNewsEditorProps) {
  const [title, setTitle] = useState(initialArticle?.title || '');
  const [subheadline, setSubheadline] = useState(
    initialArticle?.subheadline || ''
  );
  const [summary, setSummary] = useState(initialArticle?.summary || '');
  const [bodyText, setBodyText] = useState(
    initialArticle?.content?.join('\n\n') || ''
  );
  const [category, setCategory] = useState(
    initialArticle?.category || categories[0]?.slug || 'chhattisgarh'
  );
  const [subcategory, setSubcategory] = useState(
    initialArticle?.subcategory || ''
  );
  const [location, setLocation] = useState(
    initialArticle?.location || 'महासमुंद, छत्तीसगढ़'
  );
  const [authorName, setAuthorName] = useState(
    initialArticle?.authorName || reporters[0]?.name || 'प्रांजल चंद्राकर'
  );
  const [source, setSource] = useState(
    initialArticle?.source || 'MediaMintNews ब्यूरो'
  );
  const [imageUrl, setImageUrl] = useState(initialArticle?.imageUrl || '');
  const [imageCaption, setImageCaption] = useState(
    initialArticle?.imageCaption || ''
  );
  const [imageCredit, setImageCredit] = useState(
    initialArticle?.imageCredit || 'MediaMintNews फ़ोटो डेस्क'
  );
  const [videoUrl, setVideoUrl] = useState(initialArticle?.videoUrl || '');
  const [videoDuration, setVideoDuration] = useState(
    initialArticle?.videoDuration || ''
  );
  const [tagsText, setTagsText] = useState(
    (initialArticle?.tags || []).join(', ')
  );
  const [referencesText, setReferencesText] = useState(
    (initialArticle?.references || []).join(', ')
  );
  const [factCheckVerdict, setFactCheckVerdict] = useState(
    initialArticle?.factCheckVerdict || ''
  );
  const [status, setStatus] = useState<ArticleStatus>(
    initialArticle?.status || 'published'
  );
  const [scheduledFor, setScheduledFor] = useState(
    initialArticle?.scheduledFor || ''
  );
  const [isFeatured, setIsFeatured] = useState(
    initialArticle?.isFeatured ?? false
  );
  const [isBreaking, setIsBreaking] = useState(
    initialArticle?.isBreaking ?? false
  );
  const [isTrending, setIsTrending] = useState(
    initialArticle?.isTrending ?? false
  );
  const [isPinned, setIsPinned] = useState(initialArticle?.isPinned ?? false);
  const [isEditorPick, setIsEditorPick] = useState(
    initialArticle?.isEditorPick ?? false
  );
  const [isVideo, setIsVideo] = useState(initialArticle?.isVideo ?? false);

  // SEO fields
  const [seoTitle, setSeoTitle] = useState(initialArticle?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(
    initialArticle?.seoDescription || ''
  );
  const [slug, setSlug] = useState(initialArticle?.slug || '');
  const [focusKeyword, setFocusKeyword] = useState(
    initialArticle?.focusKeyword || ''
  );

  // UI helpers
  const [previewMode, setPreviewMode] = useState<'none' | 'desktop' | 'mobile'>(
    'none'
  );
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedCatObj = categories.find((c) => c.slug === category);

  const wordCount = useMemo(() => {
    const words = `${title} ${subheadline} ${bodyText}`
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return words.length;
  }, [title, subheadline, bodyText]);

  const readMinutes = Math.max(1, Math.ceil(wordCount / 160));

  const appendFormatting = (snippet: string) => {
    setBodyText((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  const aiConfigured = isAiAssistantConfigured();

  const runAiAssistant = async (
    task: 'headlines' | 'proofread' | 'summary' | 'seo' | 'translate'
  ) => {
    if (!aiConfigured) {
      setErrorMsg(getAiUnavailableNotice());
      return;
    }
    if (!title.trim() && !bodyText.trim()) {
      setErrorMsg('AI सहायता के लिए पहले शीर्षक या खबर का पाठ लिखें।');
      return;
    }
    setErrorMsg(null);
    setAiBusy(task);
    setAiResult(null);
    try {
      const data = await requestAiAssist({
        task,
        title,
        text: bodyText || summary,
      });
      if (!data.ok) {
        setErrorMsg(data.error || getAiUnavailableNotice());
        return;
      }
      if (task === 'seo' && data.result && typeof data.result === 'object') {
        if (data.result.seoTitle) setSeoTitle(data.result.seoTitle);
        if (data.result.seoDescription)
          setSeoDescription(data.result.seoDescription);
        if (data.result.slug) setSlug(data.result.slug);
        if (data.result.focusKeyword) setFocusKeyword(data.result.focusKeyword);
        if (Array.isArray(data.result.tags)) {
          setTagsText(data.result.tags.join(', '));
        }
        setAiResult('SEO शीर्षक, मेटा विवरण, स्लग और टैग्स स्वचालित रूप से भर दिए गए हैं।');
      } else if (task === 'summary' && typeof data.result === 'string') {
        setSubheadline(data.result);
        setSummary(data.result);
        setAiResult('सारांश (Subheadline) अपडेट कर दिया गया है।');
      } else {
        setAiResult(String(data.result || ''));
      }
    } finally {
      setAiBusy(null);
    }
  };

  const handleSubmit = async (targetStatus: ArticleStatus) => {
    setErrorMsg(null);
    if (title.trim().length < 5) {
      setErrorMsg('कृपया कम से कम 5 अक्षरों की समाचार हेडलाइन लिखें।');
      return;
    }
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const id = initialArticle?.id || makeSafeId('news');
      const finalSlug =
        slug.trim() ||
        `${category}-${id}`.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      const contentBlocks = bodyText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

      const article: Article = {
        id,
        slug: finalSlug.slice(0, 180),
        title: title.trim(),
        subheadline: subheadline.trim(),
        summary: (summary.trim() || subheadline.trim() || title.trim()).slice(
          0,
          500
        ),
        content:
          contentBlocks.length > 0
            ? contentBlocks
            : [summary.trim() || title.trim()],
        category,
        subcategory: subcategory || undefined,
        location: location.trim() || 'महासमुंद, छत्तीसगढ़',
        authorName: authorName.trim() || 'MediaMintNews डेस्क',
        source: source.trim() || 'MediaMintNews ब्यूरो',
        imageUrl: imageUrl.trim() || undefined,
        imageCaption: imageCaption.trim() || undefined,
        imageCredit: imageCredit.trim() || undefined,
        videoUrl: videoUrl.trim() || undefined,
        videoDuration: videoDuration.trim() || undefined,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 12),
        references: referencesText
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean)
          .slice(0, 10),
        factCheckVerdict: factCheckVerdict.trim() || undefined,
        status: targetStatus,
        isFeatured,
        isBreaking,
        isTrending,
        isPinned,
        isEditorPick,
        isVideo: isVideo || Boolean(videoUrl.trim()),
        views: initialArticle?.views ?? 1,
        readMinutes,
        seoTitle: seoTitle.trim() || title.trim().slice(0, 160),
        seoDescription:
          seoDescription.trim() || summary.trim().slice(0, 280),
        focusKeyword: focusKeyword.trim() || undefined,
        publishedAt: initialArticle?.publishedAt || nowIso,
        scheduledFor:
          targetStatus === 'scheduled' ? scheduledFor || nowIso : undefined,
        createdAt: initialArticle?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await onSave(article);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'खबर सेव करने में त्रुटि आई।'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0D1B3E] dark:text-white">
            {initialArticle ? 'समाचार संपादित करें (Edit Post)' : 'नई खबर लिखें (Create News)'}
          </h2>
          <p className="text-[12.5px] text-slate-500 tabular-nums">
            शब्द संख्या: {wordCount} · अनुमानित पाठ समय: {readMinutes} मिनट
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setPreviewMode((m) => (m === 'desktop' ? 'none' : 'desktop'))
            }
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg border text-[12.5px] font-bold ${
              previewMode === 'desktop'
                ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                : 'border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-white'
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span>डेस्कटॉप प्रीव्यू</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setPreviewMode((m) => (m === 'mobile' ? 'none' : 'mobile'))
            }
            className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg border text-[12.5px] font-bold ${
              previewMode === 'mobile'
                ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                : 'border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-white'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>मोबाइल प्रीव्यू</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit('draft')}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[13px] font-bold text-[#0D1B3E] dark:text-white hover:bg-slate-100"
          >
            ड्राफ्ट सेव करें
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit(status === 'draft' ? 'published' : status)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'सेव हो रहा...' : 'प्रकाशित / सेव करें'}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="बंद करें"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-[13px] text-[#D90429] font-semibold">
          {errorMsg}
        </div>
      )}

      {/* AI News Assistant Quick Toolbar */}
      <div className="bg-gradient-to-r from-[#0D1B3E] to-[#1D3557] text-white rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[14px] font-extrabold">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>AI न्यूज़ असिस्टेंट (हिंदी प्रूफरीडिंग, हेडलाइन, SEO)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['headlines', 'हेडलाइन सुझाव'],
                ['proofread', 'हिंदी प्रूफरीड'],
                ['summary', 'सारांश बनाएं'],
                ['seo', 'ऑटो SEO भरें'],
                ['translate', 'अनुवाद (HI↔EN)'],
              ] as const
            ).map(([task, label]) => (
              <button
                key={task}
                type="button"
                disabled={Boolean(aiBusy)}
                onClick={() => void runAiAssistant(task)}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-[#D90429] text-[12px] font-bold transition-colors disabled:opacity-50"
              >
                {aiBusy === task ? 'प्रक्रिया जारी...' : label}
              </button>
            ))}
          </div>
        </div>

        {!aiConfigured && (
          <p className="text-[12px] text-amber-200/95 bg-white/10 rounded-lg px-3 py-2 border border-amber-300/30">
            {getAiUnavailableNotice()}
          </p>
        )}

        {aiResult && (
          <div className="bg-white/10 rounded-lg p-3 text-[13px] whitespace-pre-wrap leading-relaxed border border-white/15">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-amber-300">
                AI संपादकीय सुझाव
              </span>
              <button
                type="button"
                onClick={() => setAiResult(null)}
                className="text-xs text-white/70 hover:text-white"
              >
                बंद करें
              </button>
            </div>
            {aiResult}
          </div>
        )}
      </div>

      {/* Live Preview Panel */}
      {previewMode !== 'none' && (
        <div className="bg-slate-100 dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-700 flex justify-center">
          <div
            className={`bg-white dark:bg-[#1E293B] rounded-xl shadow-md p-5 border border-slate-200 dark:border-slate-700 ${
              previewMode === 'mobile' ? 'w-[375px]' : 'w-full max-w-3xl'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#D90429] mb-2">
              <Eye className="w-3.5 h-3.5" />
              <span>
                {previewMode === 'mobile' ? 'मोबाइल प्रीव्यू (375px)' : 'डेस्कटॉप प्रीव्यू'}
              </span>
            </div>
            <h3 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white leading-snug">
              {title || 'शीर्षक यहाँ दिखेगा'}
            </h3>
            <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1.5">
              {subheadline || summary}
            </p>
            {imageUrl && (
              <img
                src={imageUrl}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/9] object-cover rounded-lg mt-3"
              />
            )}
            <div className="mt-4 space-y-2 text-[14px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
              {bodyText || 'समाचार का पूरा विवरण यहाँ दिखाई देगा...'}
            </div>
          </div>
        </div>
      )}

      {/* Main Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols: Headline, Content, SEO */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div>
              <label className="block text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1">
                मुख्य हेडलाइन (Headline) *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="उदाहरण: महासमुंद में नए औद्योगिक पार्क की घोषणा..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[16px] font-bold dark:text-white focus:outline-none focus:border-[#0D1B3E]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1">
                सब-हेडलाइन / सारांश (Subheadline / Deck)
              </label>
              <textarea
                rows={2}
                value={subheadline}
                onChange={(e) => {
                  setSubheadline(e.target.value);
                  if (!summary) setSummary(e.target.value);
                }}
                placeholder="2 वाक्यों में खबर का मुख्य सार लिखें..."
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] dark:text-white focus:outline-none focus:border-[#0D1B3E]"
              />
            </div>

            {/* Formatting Toolbar */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200">
                  पूरी समाचार सामग्री (दो बार Enter दबाकर पैराग्राफ बदलें)
                </label>
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => appendFormatting('## नया उप-शीर्षक यहाँ लिखें')}
                    title="H2 शीर्षक"
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                  >
                    <Heading2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => appendFormatting('### अनुभाग शीर्षक')}
                    title="H3 शीर्षक"
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                  >
                    <Heading3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => appendFormatting('> महत्वपूर्ण उद्धरण (Quote) यहाँ लिखें')}
                    title="उद्धरण (Quote)"
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                  >
                    <Quote className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => appendFormatting('• प्रमुख बिंदु 1\n• प्रमुख बिंदु 2')}
                    title="बुलेट सूची"
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => appendFormatting('मुख्य बिंदु: ')}
                    title="बोल्ड हाइलाइट"
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                  >
                    <Bold className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => appendFormatting('विशेष टिप्पणी: ')}
                    title="इटैलिक टिप्पणी"
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                  >
                    <Italic className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <textarea
                rows={11}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
                placeholder="खबर का पूरा विवरण यहाँ लिखें..."
                className="w-full px-3.5 py-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14.5px] leading-relaxed dark:text-white focus:outline-none focus:border-[#0D1B3E]"
              />
            </div>
          </div>

          {/* SEO Panel with Live Google Search Preview */}
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white">
              SEO एवं Google News सेटिंग्स
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  SEO Title
                </label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  placeholder={title || 'SEO शीर्षक'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="cg-news-headline-slug"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] font-mono dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Meta Description
              </label>
              <textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="सर्च परिणाम में दिखने वाला संक्षिप्त विवरण (150 अक्षर)..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Focus Keyword
                </label>
                <input
                  type="text"
                  value={focusKeyword}
                  onChange={(e) => setFocusKeyword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  टैग्स (कॉमा से अलग करें)
                </label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="छत्तीसगढ़, महासमुंद, रायपुर"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                />
              </div>
            </div>

            {/* Live Google SERP Preview */}
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700">
              <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">
                Google Search Preview
              </p>
              <p className="text-[12px] text-emerald-700 dark:text-emerald-400 truncate">
                https://mediamintnews.com/news/{slug || 'new-article'}
              </p>
              <p className="text-[16px] text-[#1A0DAB] dark:text-sky-400 font-semibold leading-snug mt-0.5">
                {seoTitle || title || 'MediaMintNews — हिंदी समाचार'}
              </p>
              <p className="text-[12.5px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                {seoDescription || subheadline || summary || 'समाचार का मेटा विवरण यहाँ प्रदर्शित होगा।'}
              </p>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Publishing, Category, Media, Flags */}
        <div className="lg:col-span-4 space-y-5">
          {/* Publishing Controls */}
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3.5">
            <h3 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white">
              प्रकाशन एवं वर्गीकरण
            </h3>

            <div>
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                स्थिति (Status)
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ArticleStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] font-semibold dark:text-white"
              >
                <option value="published">प्रकाशित (Published)</option>
                <option value="draft">ड्राफ्ट (Draft)</option>
                <option value="pending">अप्रूवल पेंडिंग (Pending)</option>
                <option value="scheduled">शेड्यूल्ड (Scheduled)</option>
              </select>
            </div>

            {status === 'scheduled' && (
              <div>
                <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  प्रकाशन समय (Schedule Date/Time)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledFor.slice(0, 16)}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                />
              </div>
            )}

            <div>
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                मुख्य श्रेणी (Category)
              </label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setSubcategory('');
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] font-semibold dark:text-white"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.nameHi} ({c.nameEn})
                  </option>
                ))}
              </select>
            </div>

            {selectedCatObj && selectedCatObj.subcategories.length > 0 && (
              <div>
                <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  उप-श्रेणी / जिला
                </label>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                >
                  <option value="">चुनें...</option>
                  {selectedCatObj.subcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                स्थान (Location)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                रिपोर्टर / लेखक
              </label>
              <input
                type="text"
                list="reporter-options"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <datalist id="reporter-options">
                {reporters.map((r) => (
                  <option key={r.id} value={r.name} />
                ))}
              </datalist>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-2 text-[12.5px]">
              {[
                ['Featured Slider', isFeatured, setIsFeatured],
                ['Breaking News', isBreaking, setIsBreaking],
                ['Trending / Top', isTrending, setIsTrending],
                ['Pin on Top', isPinned, setIsPinned],
                ["Editor's Pick", isEditorPick, setIsEditorPick],
                ['Video Story', isVideo, setIsVideo],
              ].map(([label, val, setter]) => (
                <label
                  key={label as string}
                  className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-200"
                >
                  <input
                    type="checkbox"
                    checked={val as boolean}
                    onChange={(e) =>
                      (setter as (v: boolean) => void)(e.target.checked)
                    }
                    className="accent-[#D90429] w-4 h-4"
                  />
                  <span>{label as string}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Featured Image & Video */}
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white">
                मीडिया (फ़ोटो व वीडियो)
              </h3>
              <button
                type="button"
                onClick={() => setShowMediaPicker((p) => !p)}
                className="inline-flex items-center gap-1 text-[12px] font-bold text-[#D90429] hover:underline"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>लाइब्रेरी से चुनें</span>
              </button>
            </div>

            {showMediaPicker && (
              <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#0F172A] max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700">
                {mediaLibrary.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setImageUrl(m.url);
                      if (m.caption) setImageCaption(m.caption);
                      if (m.credit) setImageCredit(m.credit);
                      setShowMediaPicker(false);
                    }}
                    className="rounded overflow-hidden border hover:border-[#D90429] aspect-[4/3]"
                  >
                    <img
                      src={m.url}
                      alt={m.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {imageUrl && (
              <img
                src={imageUrl}
                alt="Preview"
                referrerPolicy="no-referrer"
                className="w-full aspect-[16/10] object-cover rounded-lg border border-slate-200 dark:border-slate-700"
              />
            )}

            <input
              type="text"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Featured Image URL या /src/assets/..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <input
              type="text"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              placeholder="फ़ोटो कैप्शन"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <input
              type="text"
              value={imageCredit}
              onChange={(e) => setImageCredit(e.target.value)}
              placeholder="फ़ोटो क्रेडिट"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="YouTube Embed URL"
                className="col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
              />
              <input
                type="text"
                value={videoDuration}
                onChange={(e) => setVideoDuration(e.target.value)}
                placeholder="04:36"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
              />
            </div>

            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="स्रोत ब्यूरो"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <input
              type="text"
              value={referencesText}
              onChange={(e) => setReferencesText(e.target.value)}
              placeholder="संदर्भ लिंक/दस्तावेज़ (कॉमा से अलग)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            {category === 'fact-check' && (
              <input
                type="text"
                value={factCheckVerdict}
                onChange={(e) => setFactCheckVerdict(e.target.value)}
                placeholder="Fact Check निष्कर्ष (उदा. भ्रामक / सत्य)"
                className="w-full px-3 py-2 rounded-lg border border-amber-400 bg-amber-50/40 dark:bg-amber-950/30 text-[12.5px] dark:text-white"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
