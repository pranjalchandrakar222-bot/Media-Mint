import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bold,
  CheckCircle2,
  Clock,
  Crop,
  Download,
  Eye,
  FileText,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  Monitor,
  Quote,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Article,
  ArticleContentType,
  ArticleCorrectionEntry,
  ArticleRevisionEntry,
  ArticleStatus,
  Category,
  MediaItem,
  Reporter,
} from '../../types/cms';
import { CG_DISTRICTS_META } from '../../data/cgDistrictsMeta';
import { generateArticleSlug, makeSafeId } from '../../services/cmsService';
import {
  ensureUniqueSlug,
  findSlugConflict,
  isIdLikeSlug,
  normalizeSlug,
} from '../../utils/slugUtils';
import {
  getAiUnavailableNotice,
  isAiAssistantConfigured,
  requestAiAssist,
} from '../../services/aiAssistantService';
import {
  estimateDataUrlBinaryBytes,
  formatFileSize,
  generateOptimizedImageVariants,
  isPublicHttpsImageUrl,
  isValidImageSource,
  readFileAsDataUrl,
  validateImageFile,
} from '../../utils/imageCompression';
import type {
  CropAspectOption,
  MultiVariantImageResult,
} from '../../utils/imageCompression';

interface AdminNewsEditorProps {
  initialArticle?: Article | null;
  existingArticles?: Article[];
  categories: Category[];
  reporters: Reporter[];
  mediaLibrary: MediaItem[];
  onSave: (article: Article) => Promise<void>;
  onSaveMediaItem?: (item: MediaItem) => Promise<void>;
  onCancel: () => void;
}

function toLocalDateTimeInput(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${safeDate.getFullYear()}-${pad(safeDate.getMonth() + 1)}-${pad(
    safeDate.getDate()
  )}T${pad(safeDate.getHours())}:${pad(safeDate.getMinutes())}`;
}

function safeDateTimeInputToIso(value: string | undefined, fallbackIso: string): string {
  if (!value || !value.trim()) return fallbackIso;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallbackIso;
  return parsed.toISOString();
}

export function AdminNewsEditor({
  initialArticle,
  existingArticles = [],
  categories,
  reporters,
  mediaLibrary,
  onSave,
  onSaveMediaItem,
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
  const [district, setDistrict] = useState(
    initialArticle?.district ||
      (initialArticle?.category === 'chhattisgarh' && initialArticle?.subcategory
        ? initialArticle.subcategory
        : '')
  );
  const [department, setDepartment] = useState(
    initialArticle?.department || ''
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
  const [sourceUrl, setSourceUrl] = useState(initialArticle?.sourceUrl || '');
  const [contentType, setContentType] = useState<ArticleContentType>(
    initialArticle?.contentType ||
      (initialArticle?.category === 'dpr-news'
        ? 'dpr'
        : initialArticle?.category === 'fact-check'
        ? 'fact_check'
        : initialArticle?.category === 'opinion'
        ? 'opinion'
        : 'news')
  );
  const [eventDate, setEventDate] = useState(
    initialArticle?.eventDate || new Date().toISOString().slice(0, 10)
  );

  // Featured & Social Image State
  const originalImageUrlRef = useRef(initialArticle?.imageUrl || '');
  const originalThumbUrlRef = useRef(initialArticle?.thumbnailUrl || '');
  const [imageUrl, setImageUrl] = useState(initialArticle?.imageUrl || '');
  const [thumbnailUrl, setThumbnailUrl] = useState(
    initialArticle?.thumbnailUrl || ''
  );
  const [socialImageUrl, setSocialImageUrl] = useState(
    initialArticle?.socialImageUrl || ''
  );
  const [imageAlt, setImageAlt] = useState(
    initialArticle?.imageAlt || ''
  );
  const [imageCaption, setImageCaption] = useState(
    initialArticle?.imageCaption || ''
  );
  const [imageCredit, setImageCredit] = useState(
    initialArticle?.imageCredit || 'MediaMintNews फ़ोटो डेस्क'
  );
  const [imageFocalPoint, setImageFocalPoint] = useState(
    initialArticle?.imageFocalPoint || '50% 50%'
  );

  // Interactive Upload + Crop + Multi-Variant Compression State
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingRawPreview, setPendingRawPreview] = useState<string | null>(null);
  const [cropAspect, setCropAspect] = useState<CropAspectOption>('16:9');
  const [cropZoom, setCropZoom] = useState<number>(1);
  const [cropFocalX, setCropFocalX] = useState<number>(50);
  const [cropFocalY, setCropFocalY] = useState<number>(50);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [compressionStats, setCompressionStats] =
    useState<MultiVariantImageResult | null>(null);
  const [saveToLibrary, setSaveToLibrary] = useState<boolean>(true);
  const [mediaSearch, setMediaSearch] = useState<string>('');
  const [imgPreviewFailed, setImgPreviewFailed] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    initialArticle?.status || 'draft'
  );
  const publishedAtTouchedRef = useRef(false);
  const [publishedAt, setPublishedAt] = useState(() =>
    toLocalDateTimeInput(initialArticle?.publishedAt)
  );
  const [scheduledFor, setScheduledFor] = useState(() =>
    initialArticle?.scheduledFor
      ? toLocalDateTimeInput(initialArticle.scheduledFor)
      : ''
  );
  const [isFeatured, setIsFeatured] = useState(
    initialArticle?.isFeatured ?? true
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
  const [isDemo, setIsDemo] = useState(initialArticle?.isDemo ?? false);

  // SEO fields
  const [seoTitle, setSeoTitle] = useState(initialArticle?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(
    initialArticle?.seoDescription || ''
  );
  const [slug, setSlug] = useState(() => {
    const existing = (initialArticle?.slug || '').trim();
    if (existing && !isIdLikeSlug(existing, initialArticle?.id)) {
      return normalizeSlug(existing, 120);
    }
    if (initialArticle?.title) {
      return generateArticleSlug(
        initialArticle.title,
        initialArticle.category,
        initialArticle.id
      );
    }
    return existing;
  });
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(() => {
    const existing = (initialArticle?.slug || '').trim();
    return Boolean(existing && !isIdLikeSlug(existing, initialArticle?.id));
  });
  const [focusKeyword, setFocusKeyword] = useState(
    initialArticle?.focusKeyword || ''
  );
  const [correctionNote, setCorrectionNote] = useState(
    initialArticle?.correctionNote || ''
  );
  const [correctionHistory, setCorrectionHistory] = useState<
    ArticleCorrectionEntry[]
  >(initialArticle?.correctionHistory || []);
  const [newCorrectionEntryText, setNewCorrectionEntryText] = useState('');

  // Manual Press Release / Source Import Panel (Zero auto-publish — always human-reviewed)
  const [showSourceImporter, setShowSourceImporter] = useState(false);
  const [rawSourceText, setRawSourceText] = useState('');
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const docFileInputRef = useRef<HTMLInputElement | null>(null);

  // UI helpers
  const [previewMode, setPreviewMode] = useState<'none' | 'desktop' | 'mobile'>(
    'none'
  );
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingAction, setSavingAction] = useState<ArticleStatus | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedCatObj = categories.find((c) => c.slug === category);

  const normalizedSlugPreview = useMemo(() => {
    const candidate = normalizeSlug(slug, 120);
    if (candidate) return candidate;
    if (title.trim()) {
      return generateArticleSlug(title.trim(), category, initialArticle?.id || '');
    }
    return 'new-article-slug';
  }, [slug, title, category, initialArticle?.id]);

  const slugConflictMatch = useMemo(() => {
    const candidate = normalizeSlug(slug || normalizedSlugPreview, 120);
    if (!candidate || candidate === 'new-article-slug') return null;
    return findSlugConflict(candidate, existingArticles, initialArticle?.id);
  }, [slug, normalizedSlugPreview, existingArticles, initialArticle?.id]);

  const handleHeadlineChange = (nextTitle: string) => {
    setTitle(nextTitle);
    if (!isSlugManuallyEdited) {
      const autoSlug = nextTitle.trim()
        ? generateArticleSlug(nextTitle, category, initialArticle?.id || '')
        : '';
      setSlug(autoSlug);
    }
  };

  const handleManualSlugChange = (rawValue: string) => {
    setIsSlugManuallyEdited(true);
    // Allow fluid typing of lowercase/hyphens while stripping unsafe chars immediately
    const cleaned = rawValue
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9\u0900-\u097F-]/g, '')
      .replace(/-+/g, '-')
      .slice(0, 120);
    setSlug(cleaned);
  };

  const handleAutoGenerateSlug = () => {
    const generated = generateArticleSlug(
      title.trim() || 'news-article',
      category,
      initialArticle?.id || ''
    );
    const unique = ensureUniqueSlug(generated, existingArticles, initialArticle?.id);
    setSlug(unique);
    setIsSlugManuallyEdited(false);
  };

  const duplicateHeadlineMatch = useMemo(() => {
    const normalized = title.trim().toLowerCase().replace(/\s+/g, ' ');
    if (normalized.length < 10) return null;
    const candidateTokens = new Set(
      normalized
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    );
    return (
      existingArticles.find((a) => {
        if (a.id === initialArticle?.id) return false;
        const other = a.title.trim().toLowerCase().replace(/\s+/g, ' ');
        if (other === normalized) return true;
        if (candidateTokens.size < 4) return false;
        const otherTokens = new Set(
          other
            .replace(/[^\p{L}\p{N}\s]/gu, ' ')
            .split(/\s+/)
            .filter((w) => w.length >= 3)
        );
        let overlap = 0;
        for (const t of candidateTokens) {
          if (otherTokens.has(t)) overlap++;
        }
        return overlap / Math.max(candidateTokens.size, otherTokens.size) >= 0.65;
      }) || null
    );
  }, [existingArticles, initialArticle?.id, title]);

  const handleUploadSourceDocument = async (file: File) => {
    setImportNotice(null);
    if (file.size > 1024 * 1024) {
      setImportNotice('फ़ाइल 1 MB से छोटी होनी चाहिए (.txt या .md)।');
      return;
    }
    try {
      const text = await file.text();
      setRawSourceText(text.slice(0, 12000));
      setImportNotice(`दस्तावेज़ "${file.name}" लोड किया गया (${text.length} अक्षर)। अब नीचे ड्राफ्ट तैयार करें।`);
    } catch {
      setImportNotice('दस्तावेज़ पढ़ा नहीं जा सका। कृपया प्लेन टेक्स्ट (.txt/.md) उपयोग करें।');
    }
  };

  const handleImportSourceToDraft = async (useAi: boolean) => {
    const cleanRaw = rawSourceText.trim();
    if (cleanRaw.length < 30) {
      setImportNotice('कृपया कम से कम 30 अक्षरों की आधिकारिक विज्ञप्ति या स्रोत सामग्री पेस्ट करें।');
      return;
    }
    setImportNotice(null);
    if (useAi && aiConfigured) {
      setAiBusy('press_release_draft');
      try {
        const res = await requestAiAssist({
          task: 'proofread',
          title: title || 'प्रेस विज्ञप्ति संपादकीय ड्राफ्ट',
          text: `निम्नलिखित आधिकारिक स्रोत/प्रेस विज्ञप्ति के आधार पर MediaMintNews के लिए मूल, तथ्यात्मक और निष्पक्ष हिंदी समाचार रिपोर्ट तैयार करें। किसी भी तथ्य या उद्धरण को मन से न जोड़ें और स्रोत का स्पष्ट उल्लेख करें।\n\nस्रोत लिंक: ${sourceUrl || 'उल्लिखित नहीं'}\nजिला: ${district || location}\n\nमूल सामग्री:\n${cleanRaw.slice(0, 4500)}`,
        });
        const generatedText = typeof res.result === 'string' ? res.result.trim() : '';
        if (res.ok && generatedText) {
          setBodyText(generatedText);
          setStatus('ai_assisted');
          setImportNotice('AI सहायता से ड्राफ्ट तैयार कर दिया गया है और स्थिति "AI Assisted" पर सेट है। प्रकाशन से पहले मानव संपादन व तथ्य-सत्यापन अनिवार्य है।');
        } else {
          setImportNotice(res.error || getAiUnavailableNotice());
        }
      } finally {
        setAiBusy(null);
      }
      return;
    }

    // Structured manual editorial import (zero fabrication, sets status to draft)
    const lines = cleanRaw
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!title.trim() && lines[0]) {
      handleHeadlineChange(lines[0].slice(0, 160));
    }
    const paragraphs = lines.length > 1 ? lines.slice(1) : lines;
    setBodyText(paragraphs.join('\n\n'));
    if (!summary.trim() && paragraphs[0]) {
      setSummary(paragraphs[0].slice(0, 260));
    }
    setStatus('draft');
    setImportNotice('स्रोत सामग्री संपादकीय ड्राफ्ट में आयात कर दी गई है। कृपया इसे मूल पत्रकारिता शैली में संपादित कर तथ्य सत्यापित करें।');
  };

  const handleAddCorrectionEntry = () => {
    const note = newCorrectionEntryText.trim();
    if (!note) return;
    setCorrectionHistory((prev) => [
      ...prev.slice(-19),
      {
        date: new Date().toISOString(),
        note,
        correctedBy: authorName.trim() || 'MediaMintNews डेस्क',
      },
    ]);
    if (!correctionNote.trim()) setCorrectionNote(note);
    setNewCorrectionEntryText('');
  };

  const filteredMedia = useMemo(() => {
    const q = mediaSearch.trim().toLowerCase();
    if (!q) return mediaLibrary;
    return mediaLibrary.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        (m.caption || '').toLowerCase().includes(q) ||
        (m.altText || '').toLowerCase().includes(q)
    );
  }, [mediaLibrary, mediaSearch]);

  const wordCount = useMemo(() => {
    const words = `${title} ${subheadline} ${bodyText}`
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return words.length;
  }, [title, subheadline, bodyText]);

  const readMinutes = Math.max(1, Math.ceil(wordCount / 160));
  const aiConfigured = isAiAssistantConfigured();

  const appendFormatting = (snippet: string) => {
    setBodyText((prev) => (prev ? `${prev}\n\n${snippet}` : snippet));
  };

  // Step 1: Select file -> validate & open interactive crop/position studio
  const handleSelectImageFile = async (file: File) => {
    setImageUploadError(null);
    setCompressionStats(null);
    try {
      validateImageFile(file);
      const preview = await readFileAsDataUrl(file);
      setPendingFile(file);
      setPendingRawPreview(preview);
      setCropAspect('16:9');
      setCropZoom(1);
      setCropFocalX(50);
      setCropFocalY(50);
    } catch (err) {
      setImageUploadError(
        err instanceof Error ? err.message : 'इमेज फ़ाइल अमान्य है।'
      );
    }
  };

  // Step 2: Apply Crop + Compress into 1200x675 WebP + 640x360 WebP + 1200x630 JPEG
  const handleApplyCropAndCompress = async () => {
    if (!pendingFile) return;
    setImageUploadError(null);
    setUploadingImage(true);
    setUploadProgress(5);
    try {
      const variants = await generateOptimizedImageVariants(
        pendingFile,
        {
          aspectRatio: cropAspect,
          zoom: cropZoom,
          focalX: cropFocalX,
          focalY: cropFocalY,
        },
        (pct) => setUploadProgress(pct)
      );

      setImageUrl(variants.featured.dataUrl);
      setThumbnailUrl(variants.thumbnail.dataUrl);
      setImageFocalPoint(`${cropFocalX}% ${cropFocalY}%`);
      setImgPreviewFailed(false);
      setCompressionStats(variants);

      if (saveToLibrary && onSaveMediaItem) {
        await onSaveMediaItem({
          id: makeSafeId('media'),
          title:
            imageCaption.trim() ||
            title.trim().slice(0, 90) ||
            pendingFile.name.replace(/\.[^.]+$/, ''),
          url: variants.featured.dataUrl,
          type: 'image',
          altText: imageCaption.trim() || title.trim().slice(0, 140),
          caption: imageCaption.trim() || undefined,
          credit: imageCredit.trim() || 'MediaMintNews फ़ोटो डेस्क',
          width: variants.featured.width,
          height: variants.featured.height,
          sizeBytes: estimateDataUrlBinaryBytes(variants.featured.dataUrl),
          format: variants.featured.format,
          uploadedAt: new Date().toISOString(),
        });
      }

      setPendingFile(null);
      setPendingRawPreview(null);
    } catch (err) {
      setImageUploadError(
        err instanceof Error
          ? err.message
          : 'इमेज कंप्रेशन में त्रुटि आई। कृपया पुनः प्रयास करें।'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCancelCrop = () => {
    setPendingFile(null);
    setPendingRawPreview(null);
    setImageUploadError(null);
    setUploadProgress(0);
  };

  const handleCancelReplacement = () => {
    setImageUrl(originalImageUrlRef.current);
    setThumbnailUrl(originalThumbUrlRef.current);
    setCompressionStats(null);
    setImgPreviewFailed(false);
    setImageUploadError(null);
    handleCancelCrop();
  };

  const handleDownloadSocialJpeg = () => {
    if (!compressionStats?.socialJpeg.dataUrl) return;
    const link = document.createElement('a');
    link.href = compressionStats.socialJpeg.dataUrl;
    const safeName = (slug || initialArticle?.id || 'mediamintnews-og')
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 50);
    link.download = `${safeName}-1200x630.jpg`;
    link.click();
  };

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
        setAiResult(
          'SEO शीर्षक, मेटा विवरण, स्लग और टैग्स स्वचालित रूप से भर दिए गए हैं।'
        );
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
    if (saving || uploadingImage) return;
    setErrorMsg(null);
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 5) {
      setErrorMsg('कृपया कम से कम 5 अक्षरों की समाचार हेडलाइन लिखें।');
      return;
    }
    if (pendingFile) {
      setErrorMsg(
        'कृपया पहले चयनित फ़ोटो पर "क्रॉप और कंप्रेस लागू करें" या "रद्द करें" पर क्लिक करें।'
      );
      return;
    }
    if (imageUrl.trim() && !isValidImageSource(imageUrl.trim())) {
      setErrorMsg(
        'फ़ीचर्ड इमेज URL अमान्य है। कृपया वैध HTTPS लिंक, लोकल पथ, या अपलोड की गई इमेज उपयोग करें।'
      );
      return;
    }
    if (socialImageUrl.trim() && !isValidImageSource(socialImageUrl.trim())) {
      setErrorMsg(
        'सोशल शेयर इमेज URL अमान्य है। कृपया वैध HTTPS लिंक उपयोग करें।'
      );
      return;
    }
    if (targetStatus === 'scheduled' && !scheduledFor.trim()) {
      setStatus('scheduled');
      setErrorMsg(
        'कृपया दाईं ओर "शेड्यूल समय (Schedule Date/Time)" चुनें और फिर "शेड्यूल करें" पर क्लिक करें।'
      );
      return;
    }

    // Strict Google News & AdSense Publish Quality Gate (blocks publishing incomplete/thin posts; drafts remain freely saveable)
    if (targetStatus === 'published') {
      const missingPublishItems: string[] = [];
      if (trimmedTitle.length < 10) {
        missingPublishItems.push('शीर्षक कम से कम 10 अक्षरों का होना चाहिए');
      }
      const effectiveMetaDesc = (seoDescription.trim() || summary.trim()).trim();
      if (effectiveMetaDesc.length < 30) {
        missingPublishItems.push('मेटा विवरण / सारांश (कम से कम 30 अक्षर)');
      }
      const effectiveAlt = (imageAlt.trim() || imageCaption.trim()).trim();
      if (imageUrl.trim() && effectiveAlt.length < 5) {
        missingPublishItems.push('फ़ीचर्ड इमेज का हिंदी Alt टेक्स्ट / कैप्शन');
      }
      if (!source.trim()) {
        missingPublishItems.push('सत्यापित स्रोत (Source)');
      }
      if (!authorName.trim()) {
        missingPublishItems.push('रिपोर्टर / लेखक का नाम (Author)');
      }
      if (wordCount < 300) {
        missingPublishItems.push(`मुख्य समाचार कम से कम 300 शब्दों का होना चाहिए (वर्तमान: ${wordCount} शब्द)`);
      }
      if (missingPublishItems.length > 0) {
        setErrorMsg(
          `प्रकाशन गुणवत्ता जांच (Publish Quality Gate) अधूरी है — कृपया इन्हें पूरा करें या पहले ड्राफ्ट में सेव करें: ${missingPublishItems.join(' • ')}`
        );
        return;
      }
    }

    const candidateSlug =
      normalizeSlug(slug, 120) ||
      generateArticleSlug(trimmedTitle, category, initialArticle?.id || '');
    const conflict = findSlugConflict(
      candidateSlug,
      existingArticles,
      initialArticle?.id
    );
    if (conflict) {
      setErrorMsg(
        `URL Slug "${candidateSlug}" पहले से किसी अन्य समाचार ("${conflict.title.slice(
          0,
          45
        )}...") में उपयोग हो रहा है। कृपया स्लग बदलें या "ऑटो बनाएं" पर क्लिक करें।`
      );
      return;
    }

    setSaving(true);
    setSavingAction(targetStatus);
    setStatus(targetStatus);
    try {
      const nowIso = new Date().toISOString();
      const id = initialArticle?.id || makeSafeId('news');
      const finalSlug = candidateSlug.slice(0, 180);

      const contentBlocks = bodyText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

      const isTransitioningToPublish =
        targetStatus === 'published' &&
        initialArticle &&
        initialArticle.status !== 'published' &&
        !publishedAtTouchedRef.current;

      const parsedPublishedAt =
        (!initialArticle && !publishedAtTouchedRef.current) ||
        isTransitioningToPublish
          ? nowIso
          : safeDateTimeInputToIso(
              publishedAt,
              initialArticle?.publishedAt || nowIso
            );

      const matchedReporter = reporters.find(
        (r) =>
          r.name.trim().toLowerCase() === authorName.trim().toLowerCase()
      );

      const nextRevision: ArticleRevisionEntry = {
        updatedAt: nowIso,
        editor: authorName.trim() || 'MediaMintNews डेस्क',
        summary: initialArticle
          ? `स्थिति: ${targetStatus} · संपादकीय अपडेट`
          : `नया लेख बनाया गया (${targetStatus})`,
      };
      const mergedRevisions = [
        ...(initialArticle?.revisionHistory || []),
        nextRevision,
      ].slice(-20);

      const finalReferences = referencesText
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 10);
      if (sourceUrl.trim() && !finalReferences.includes(sourceUrl.trim())) {
        finalReferences.unshift(sourceUrl.trim());
      }

      const article: Article = {
        id,
        slug: finalSlug,
        title: trimmedTitle,
        subheadline: subheadline.trim(),
        summary: (summary.trim() || subheadline.trim() || trimmedTitle).slice(
          0,
          500
        ),
        content:
          contentBlocks.length > 0
            ? contentBlocks
            : [summary.trim() || trimmedTitle],
        category: category.trim() || 'chhattisgarh',
        subcategory: (subcategory.trim() || district.trim()) || undefined,
        district: district.trim() || undefined,
        department: department.trim() || undefined,
        location: location.trim() || (district.trim() ? `${district.trim()}, छत्तीसगढ़` : 'छत्तीसगढ़'),
        authorName: authorName.trim() || 'MediaMintNews डेस्क',
        authorId: matchedReporter?.id || initialArticle?.authorId || undefined,
        source: source.trim() || 'MediaMintNews ब्यूरो',
        sourceUrl: sourceUrl.trim() || undefined,
        contentType,
        eventDate: eventDate.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        thumbnailUrl: thumbnailUrl.trim() || undefined,
        socialImageUrl: socialImageUrl.trim() || undefined,
        imageFocalPoint: imageFocalPoint.trim() || undefined,
        imageAlt: (imageAlt.trim() || imageCaption.trim()).slice(0, 240) || undefined,
        imageCaption: imageCaption.trim() || undefined,
        imageCredit: imageCredit.trim() || undefined,
        videoUrl: videoUrl.trim() || undefined,
        videoDuration: videoDuration.trim() || undefined,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 12),
        references: finalReferences.slice(0, 10),
        factCheckVerdict: factCheckVerdict.trim() || undefined,
        correctionNote: correctionNote.trim() || undefined,
        correctionHistory:
          correctionHistory.length > 0 ? correctionHistory : undefined,
        revisionHistory: mergedRevisions,
        status: targetStatus,
        isFeatured,
        isBreaking,
        isTrending,
        isPinned,
        isEditorPick,
        isVideo: isVideo || Boolean(videoUrl.trim()),
        isDemo: isDemo || undefined,
        views: initialArticle?.views ?? 0,
        verifiedViews: initialArticle?.verifiedViews ?? 0,
        readMinutes,
        seoTitle: (seoTitle.trim() || trimmedTitle).slice(0, 180),
        seoDescription: (
          seoDescription.trim() ||
          summary.trim() ||
          subheadline.trim() ||
          trimmedTitle
        ).slice(0, 320),
        focusKeyword: focusKeyword.trim() || undefined,
        publishedAt: parsedPublishedAt,
        scheduledFor:
          targetStatus === 'scheduled'
            ? safeDateTimeInputToIso(scheduledFor, nowIso)
            : undefined,
        createdAt: initialArticle?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await onSave(article);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'खबर Firestore में सेव नहीं हो सकी। आपका लिखा गया डेटा सुरक्षित है।'
      );
    } finally {
      setSaving(false);
      setSavingAction(null);
    }
  };

  const hasImageChanged = imageUrl !== originalImageUrlRef.current;
  const effectiveOgImage = socialImageUrl.trim() || imageUrl.trim();
  const isOgPublicHttps = isPublicHttpsImageUrl(effectiveOgImage);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-extrabold text-[#0D1B3E] dark:text-white">
            {initialArticle
              ? 'समाचार संपादित करें (Edit Post)'
              : 'नई खबर लिखें (Create News)'}
          </h2>
          <p className="text-[12.5px] text-slate-500 tabular-nums">
            शब्द संख्या: {wordCount} · अनुमानित पाठ समय: {readMinutes} मिनट
            {initialArticle ? ` · ID: ${initialArticle.id}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setPreviewMode((m) => (m === 'desktop' ? 'none' : 'desktop'))
            }
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-[12px] font-bold ${
              previewMode === 'desktop'
                ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                : 'border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-white'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>डेस्कटॉप</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setPreviewMode((m) => (m === 'mobile' ? 'none' : 'mobile'))
            }
            className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-[12px] font-bold ${
              previewMode === 'mobile'
                ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                : 'border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>मोबाइल</span>
          </button>
          <button
            type="button"
            disabled={saving || uploadingImage}
            onClick={() => void handleSubmit('draft')}
            className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[12px] font-bold text-[#0D1B3E] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            {saving && savingAction === 'draft' ? 'सहेजा जा रहा...' : 'ड्राफ्ट'}
          </button>
          <button
            type="button"
            disabled={saving || uploadingImage}
            onClick={() => void handleSubmit('ai_assisted')}
            className="px-2.5 py-2 rounded-lg border border-indigo-300 dark:border-indigo-700 text-[12px] font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 disabled:opacity-50"
          >
            {saving && savingAction === 'ai_assisted' ? 'सहेजा जा रहा...' : 'AI Assisted'}
          </button>
          <button
            type="button"
            disabled={saving || uploadingImage}
            onClick={() => void handleSubmit('pending')}
            className="px-2.5 py-2 rounded-lg border border-amber-400 text-[12px] font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50"
          >
            {saving && savingAction === 'pending'
              ? 'भेजा जा रहा...'
              : 'समीक्षा (Pending)'}
          </button>
          <button
            type="button"
            disabled={saving || uploadingImage}
            onClick={() => void handleSubmit('approved')}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-emerald-500 text-[12px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>
              {saving && savingAction === 'approved' ? 'स्वीकृत हो रहा...' : 'स्वीकृत (Approve)'}
            </span>
          </button>
          <button
            type="button"
            disabled={saving || uploadingImage}
            onClick={() => void handleSubmit('scheduled')}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[#0D1B3E] dark:border-sky-400 text-[12px] font-bold text-[#0D1B3E] dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>
              {saving && savingAction === 'scheduled'
                ? 'शेड्यूल हो रहा...'
                : 'शेड्यूल'}
            </span>
          </button>
          <button
            type="button"
            disabled={saving || uploadingImage}
            onClick={() => void handleSubmit('published')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold disabled:opacity-60 shadow-xs"
          >
            {saving && savingAction === 'published' ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>
              {saving && savingAction === 'published'
                ? 'प्रकाशित हो रहा है...'
                : initialArticle?.status === 'published'
                ? 'अपडेट प्रकाशित करें'
                : 'अभी प्रकाशित करें'}
            </span>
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

      {/* Editorial Workflow Stepper & Manual Press Release Import Bar */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-bold">
          <span className="text-slate-500 mr-1">संपादकीय वर्कफ़्लो:</span>
          {(
            [
              ['draft', '1. Draft'],
              ['ai_assisted', '2. AI Assisted'],
              ['pending', '3. Pending Review'],
              ['approved', '4. Approved'],
              ['published', '5. Published'],
            ] as const
          ).map(([st, label]) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatus(st)}
              className={`px-2 py-0.5 rounded-md border transition-colors ${
                status === st
                  ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#D90429]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowSourceImporter((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D1B3E] hover:bg-[#1E3A8A] text-white text-[12px] font-bold"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{showSourceImporter ? 'स्रोत आयात पैनल बंद करें' : 'प्रेस विज्ञप्ति / स्रोत से ड्राफ्ट बनाएं'}</span>
        </button>
      </div>

      {showSourceImporter && (
        <div className="bg-slate-50 dark:bg-[#162033] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-extrabold text-[#0D1B3E] dark:text-white">
                मैन्युअल प्रेस विज्ञप्ति / स्रोत आयात (No Auto-Publishing)
              </h3>
              <p className="text-[12px] text-slate-600 dark:text-slate-300">
                आधिकारिक DPR विज्ञप्ति, स्रोत टेक्स्ट पेस्ट करें या .txt/.md दस्तावेज़ अपलोड करें। AI केवल ड्राफ्ट बनाता है — प्रकाशन हमेशा मानवीय समीक्षा के बाद ही होगा।
              </p>
            </div>
            <div>
              <input
                ref={docFileInputRef}
                type="file"
                accept=".txt,.md,text/plain,text/markdown"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadSourceDocument(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => docFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[12px] font-bold text-[#0D1B3E] dark:text-white"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>दस्तावेज़ अपलोड (.txt/.md)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="आधिकारिक स्रोत URL (जैसे https://dprcg.gov.in/...)"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="विभाग / संस्थान (उदा. जनसंपर्क विभाग, स्कूल शिक्षा, कृषि)"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
          </div>

          <textarea
            rows={5}
            value={rawSourceText}
            onChange={(e) => setRawSourceText(e.target.value)}
            placeholder="प्रेस विज्ञप्ति या सत्यापित स्रोत पाठ यहाँ पेस्ट करें..."
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[13px] dark:text-white"
          />

          {importNotice && (
            <p className="text-[12px] font-semibold text-[#0D1B3E] dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
              {importNotice}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleImportSourceToDraft(false)}
              className="px-3 py-1.5 rounded-lg bg-[#0D1B3E] hover:bg-[#1D3E8A] text-white text-[12px] font-bold"
            >
              संपादकीय ड्राफ्ट में आयात करें (Manual Draft)
            </button>
            <button
              type="button"
              disabled={aiBusy !== null}
              onClick={() => void handleImportSourceToDraft(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-bold disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {aiBusy === 'press_release_draft'
                  ? 'AI ड्राफ्ट बन रहा है...'
                  : 'AI सहायता से मूल हिंदी ड्राफ्ट बनाएं (AI Assisted)'}
              </span>
            </button>
          </div>
        </div>
      )}

      {duplicateHeadlineMatch && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-[12.5px] text-amber-900 dark:text-amber-200 font-semibold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            चेतावनी: समान हेडलाइन वाला एक लेख पहले से मौजूद है (ID:{' '}
            <span className="font-mono">{duplicateHeadlineMatch.id}</span>,
            स्थिति: {duplicateHeadlineMatch.status})। डुप्लिकेट समाचार से बचने के लिए जांचें।
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[13px] text-[#D90429] font-semibold flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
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
                {previewMode === 'mobile'
                  ? 'मोबाइल प्रीव्यू (375px)'
                  : 'डेस्कटॉप प्रीव्यू'}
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
                style={{ objectPosition: imageFocalPoint }}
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
        {/* Left 8 Cols: Headline, Content, SEO & WhatsApp Preview */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div>
              <label className="block text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1">
                मुख्य हेडलाइन (Headline) *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => handleHeadlineChange(e.target.value)}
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
                    onClick={() =>
                      appendFormatting('## नया उप-शीर्षक यहाँ लिखें')
                    }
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
                    onClick={() =>
                      appendFormatting(
                        '> महत्वपूर्ण उद्धरण (Quote) यहाँ लिखें'
                      )
                    }
                    title="उद्धरण (Quote)"
                    className="p-1.5 rounded hover:bg-white dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                  >
                    <Quote className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      appendFormatting('• प्रमुख बिंदु 1\n• प्रमुख बिंदु 2')
                    }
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

          {/* SEO & Social Share Metadata Panel */}
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <h3 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-2">
              <Share2 className="w-4 h-4 text-[#D90429]" />
              <span>SEO, Google News एवं WhatsApp Social Share सेटिंग्स</span>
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
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300">
                    URL Slug{' '}
                    <span className="font-normal text-[10.5px] text-slate-400">
                      ({isSlugManuallyEdited ? 'मैन्युअल संपादित' : 'ऑटो-सिंक'})
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoGenerateSlug}
                    className="text-[11px] font-bold text-[#D90429] hover:underline"
                  >
                    ऑटो बनाएं
                  </button>
                </div>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => handleManualSlugChange(e.target.value)}
                  onBlur={() => {
                    if (slug.trim()) {
                      setSlug(normalizeSlug(slug, 120));
                    }
                  }}
                  placeholder="sarangarh-development-projects-106-crore-cm-vishnu-deo-sai"
                  className={`w-full px-3 py-2 rounded-lg border ${
                    slugConflictMatch
                      ? 'border-[#D90429] ring-1 ring-[#D90429]'
                      : 'border-slate-300 dark:border-slate-600'
                  } bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] font-mono dark:text-white`}
                />
                {slugConflictMatch ? (
                  <p className="mt-1 text-[11.5px] font-bold text-[#D90429] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      यह स्लग पहले से उपयोग में है (“{slugConflictMatch.title.slice(0, 38)}...”)। कृपया अलग स्लग लिखें।
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-mono truncate">
                    ✓ उपलब्ध URL: /news/{normalizedSlugPreview}
                  </p>
                )}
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
                placeholder="सर्च परिणाम व WhatsApp प्रीव्यू में दिखने वाला संक्षिप्त विवरण (150 अक्षर)..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                WhatsApp / Social Sharing Image URL (1200×630 HTTPS वैकल्पिक ओवरराइड)
              </label>
              <input
                type="text"
                value={socialImageUrl}
                onChange={(e) => setSocialImageUrl(e.target.value)}
                placeholder="https://... (खाली छोड़ने पर Featured Image स्वतः उपयोग होगी)"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1">
                {isOgPublicHttps
                  ? '✓ सार्वजनिक HTTPS इमेज तैयार है — WhatsApp/Facebook प्रीव्यू के लिए उपयुक्त।'
                  : effectiveOgImage
                  ? 'ℹ इनलाइन फ़ोटो बिल्ड/डिप्लॉय पर स्वतः https://mediamintnews.com/og-images/ में पब्लिक JPEG बनकर WhatsApp प्रीव्यू में दिखेगी, या तुरंत प्रीव्यू के लिए ऊपर सार्वजनिक HTTPS इमेज URL पेस्ट करें।'
                  : 'डिफ़ॉल्ट MediaMintNews शेयर कार्ड (1200×630) उपयोग होगा।'}
              </p>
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

            {/* Live Google SERP + WhatsApp Card Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700">
                <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">
                  Google Search Preview
                </p>
                <p className="text-[12px] text-emerald-700 dark:text-emerald-400 truncate font-mono">
                  https://mediamintnews.com/news/{normalizedSlugPreview}
                </p>
                <p className="text-[15px] text-[#1A0DAB] dark:text-sky-400 font-semibold leading-snug mt-0.5 line-clamp-2">
                  {seoTitle || title || 'MediaMintNews — हिंदी समाचार'}
                </p>
                <p className="text-[12px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {seoDescription ||
                    subheadline ||
                    summary ||
                    'समाचार का मेटा विवरण यहाँ प्रदर्शित होगा।'}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[#E7F8EE] dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase mb-1.5">
                  WhatsApp Link Preview Card
                </p>
                <div className="rounded-lg overflow-hidden bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-xs">
                  {effectiveOgImage && !imgPreviewFailed ? (
                    <img
                      src={effectiveOgImage}
                      alt={imageCaption || title}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[1200/630] object-cover"
                    />
                  ) : (
                    <div className="w-full aspect-[1200/630] bg-[#0D1B3E] text-white flex items-center justify-center text-xs font-bold">
                      MediaMintNews OG Card (1200×630)
                    </div>
                  )}
                  <div className="p-2">
                    <p className="text-[12px] font-bold text-[#0D1B3E] dark:text-white line-clamp-1">
                      {seoTitle || title || 'समाचार हेडलाइन'}
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      {seoDescription || subheadline || summary || 'MediaMintNews'}
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      mediamintnews.com
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Editorial Originality & Google AdSense Content Quality Checklist */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 space-y-2">
              <p className="text-[12px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>संपादकीय गुणवत्ता एवं Google AdSense चेकलिस्ट (Editorial Quality)</span>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11.5px]">
                {[
                  {
                    ok: title.trim().length >= 15,
                    label: 'स्पष्ट मौलिक हिंदी हेडलाइन (≥15 अक्षर)',
                  },
                  {
                    ok: !slugConflictMatch && normalizedSlugPreview.length >= 6 && !isIdLikeSlug(normalizedSlugPreview, initialArticle?.id),
                    label: 'साफ़ अंग्रेज़ी SEO URL Slug (बिना डुप्लिकेट)',
                  },
                  {
                    ok: wordCount >= 120,
                    label: `पर्याप्त मौलिक विवरण (${wordCount}/120+ शब्द अनुशंसित)`,
                  },
                  {
                    ok: Boolean(authorName.trim() && source.trim()),
                    label: 'सत्यापित लेखक व समाचार स्रोत का उल्लेख',
                  },
                  {
                    ok: Boolean(!imageUrl.trim() || imageCredit.trim()),
                    label: 'फ़ीचर्ड छवि का वैध क्रेडिट / अधिकार सत्यापन',
                  },
                  {
                    ok: Boolean((seoDescription.trim() || subheadline.trim() || summary.trim()).length >= 40),
                    label: 'संक्षिप्त मेटा विवरण (Meta Description ≥40 अक्षर)',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`flex items-center gap-1.5 ${
                      item.ok
                        ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <span>{item.ok ? '✓' : '○'}</span>
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Featured Image Studio + Publishing & Category */}
        <div className="lg:col-span-4 space-y-5">
          {/* FEATURED IMAGE MANAGER (UPLOAD + CROP + COMPRESS + REPLACE) */}
          <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white">
                फ़ीचर्ड फ़ोटो मैनेजर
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

            {/* Interactive Crop & Position Studio when new image file selected */}
            {pendingRawPreview && pendingFile && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0F172A] border-2 border-[#D90429]/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#D90429]">
                    <Crop className="w-3.5 h-3.5" />
                    <span>क्रॉप, पोज़िशन और ऑटो-कंप्रेशन</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    मूल: {formatFileSize(pendingFile.size)}
                  </span>
                </div>

                {/* Live Aspect Preview */}
                <div
                  className={`relative w-full overflow-hidden rounded-lg bg-slate-900 border border-slate-300 dark:border-slate-700 ${
                    cropAspect === '4:3' ? 'aspect-[4/3]' : 'aspect-[16/9]'
                  }`}
                >
                  <img
                    src={pendingRawPreview}
                    alt="Crop preview"
                    style={{
                      objectPosition: `${cropFocalX}% ${cropFocalY}%`,
                      transform: `scale(${cropZoom})`,
                      transformOrigin: `${cropFocalX}% ${cropFocalY}%`,
                    }}
                    className="w-full h-full object-cover transition-transform"
                  />
                </div>

                {/* Aspect Ratio Buttons */}
                <div className="grid grid-cols-3 gap-1.5 text-[11.5px] font-bold">
                  {(
                    [
                      ['16:9', '16:9 (न्यूज़)'],
                      ['4:3', '4:3 (कार्ड)'],
                      ['original', 'मूल अनुपात'],
                    ] as const
                  ).map(([ratio, label]) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setCropAspect(ratio)}
                      className={`py-1.5 rounded-lg border ${
                        cropAspect === ratio
                          ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                          : 'bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Zoom & Focal Position Sliders */}
                <div className="space-y-2 text-[11.5px]">
                  <label className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 w-20">
                      ज़ूम: {cropZoom.toFixed(1)}x
                    </span>
                    <input
                      type="range"
                      min="1"
                      max="2.5"
                      step="0.1"
                      value={cropZoom}
                      onChange={(e) => setCropZoom(Number(e.target.value))}
                      className="flex-1 accent-[#D90429]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 w-20">
                      बाएं-दाएं: {cropFocalX}%
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={cropFocalX}
                      onChange={(e) => setCropFocalX(Number(e.target.value))}
                      className="flex-1 accent-[#D90429]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 w-20">
                      ऊपर-नीचे: {cropFocalY}%
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={cropFocalY}
                      onChange={(e) => setCropFocalY(Number(e.target.value))}
                      className="flex-1 accent-[#D90429]"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 text-[12px] font-medium text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={saveToLibrary}
                    onChange={(e) => setSaveToLibrary(e.target.checked)}
                    className="accent-[#D90429]"
                  />
                  <span>इस फ़ोटो को Media Library में भी सेव करें</span>
                </label>

                {uploadingImage && (
                  <div className="space-y-1">
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-[#D90429] transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-bold text-slate-500">
                      WebP/JPEG ऑप्टिमाइज़ेशन जारी... {uploadProgress}%
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => void handleApplyCropAndCompress()}
                    className="flex-1 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[12.5px] font-bold disabled:opacity-60"
                  >
                    {uploadingImage ? 'कंप्रेस हो रहा...' : 'क्रॉप और कंप्रेस लागू करें'}
                  </button>
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={handleCancelCrop}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[12.5px] font-bold"
                  >
                    रद्द करें
                  </button>
                </div>
              </div>
            )}

            {/* Upload Error + Retry */}
            {imageUploadError && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-[12px] text-[#D90429] space-y-1.5">
                <p className="font-semibold">{imageUploadError}</p>
                {pendingFile && (
                  <button
                    type="button"
                    onClick={() => void handleApplyCropAndCompress()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D90429] text-white text-[11px] font-bold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>पुनः प्रयास करें (Retry)</span>
                  </button>
                )}
              </div>
            )}

            {/* Current Featured Image Preview */}
            {!pendingRawPreview && (
              <div className="space-y-2">
                {imageUrl && !imgPreviewFailed ? (
                  <div className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900">
                    <img
                      src={imageUrl}
                      alt={imageCaption || title || 'Featured Preview'}
                      referrerPolicy="no-referrer"
                      style={{ objectPosition: imageFocalPoint }}
                      onError={() => setImgPreviewFailed(true)}
                      className="w-full aspect-[16/9] object-cover"
                    />
                    {hasImageChanged && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10.5px] font-bold shadow">
                        नया फ़ोटो (सेव करने के लिए तैयार)
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="w-full aspect-[16/9] rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 flex flex-col items-center justify-center text-slate-400 text-[12.5px] p-4 text-center">
                    <ImageIcon className="w-7 h-7 mb-1 opacity-70" />
                    <span>
                      {imgPreviewFailed
                        ? 'इमेज लोड नहीं हुई — कृपया नया फ़ोटो अपलोड करें या सही HTTPS लिंक दें'
                        : 'अभी कोई फ़ीचर्ड फ़ोटो चयनित नहीं है'}
                    </span>
                  </div>
                )}

                {/* Compression Metrics Banner */}
                {compressionStats && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-[11.5px] space-y-1">
                    <div className="flex items-center justify-between font-bold text-emerald-800 dark:text-emerald-300">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>ऑटो-कंप्रेस्ड ({compressionStats.compressionPercent}% बचत)</span>
                      </span>
                      <span>
                        {compressionStats.featured.width}×{compressionStats.featured.height}{' '}
                        {compressionStats.featured.format.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 tabular-nums">
                      मूल: {formatFileSize(compressionStats.originalSizeBytes)} → फ़ीचर्ड:{' '}
                      <strong>
                        {formatFileSize(
                          estimateDataUrlBinaryBytes(compressionStats.featured.dataUrl)
                        )}
                      </strong>{' '}
                      · थंबनेल (640×360):{' '}
                      <strong>
                        {formatFileSize(
                          estimateDataUrlBinaryBytes(compressionStats.thumbnail.dataUrl)
                        )}
                      </strong>
                    </p>
                    <button
                      type="button"
                      onClick={handleDownloadSocialJpeg}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0D1B3E] dark:text-sky-300 hover:underline pt-0.5"
                    >
                      <Download className="w-3 h-3" />
                      <span>
                        1200×630 OG JPEG डाउनलोड करें (
                        {formatFileSize(
                          estimateDataUrlBinaryBytes(compressionStats.socialJpeg.dataUrl)
                        )}
                        )
                      </span>
                    </button>
                  </div>
                )}

                {/* Action Buttons: Upload/Replace, Cancel Replace, Remove */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[12.5px] font-bold"
                  >
                    <Upload className="w-4 h-4" />
                    <span>{imageUrl ? 'फ़ोटो बदलें (Upload)' : 'फ़ोटो अपलोड करें'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleSelectImageFile(f);
                      e.target.value = '';
                    }}
                  />
                  {hasImageChanged && (
                    <button
                      type="button"
                      onClick={handleCancelReplacement}
                      title="पुरानी फ़ोटो वापस लाएं"
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[12px] font-bold text-slate-700 dark:text-slate-200"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>पुरानी</span>
                    </button>
                  )}
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setImageUrl('');
                        setThumbnailUrl('');
                        setCompressionStats(null);
                        setImgPreviewFailed(false);
                      }}
                      title="फ़ोटो हटाएं"
                      className="p-2 rounded-lg border border-red-200 dark:border-red-900 text-[#D90429] hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Searchable Media Library Picker */}
            {showMediaPicker && (
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={mediaSearch}
                    onChange={(e) => setMediaSearch(e.target.value)}
                    placeholder="लाइब्रेरी में फ़ोटो खोजें..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[12px] dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                  {filteredMedia.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setImageUrl(m.url);
                        setThumbnailUrl('');
                        setImgPreviewFailed(false);
                        setCompressionStats(null);
                        if (m.caption) setImageCaption(m.caption);
                        if (m.credit) setImageCredit(m.credit);
                        setShowMediaPicker(false);
                      }}
                      title={m.title}
                      className="rounded overflow-hidden border hover:border-[#D90429] aspect-[4/3] bg-slate-200 dark:bg-slate-800"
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
              </div>
            )}

            <input
              type="text"
              value={imageUrl.startsWith('data:image/') ? '' : imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setThumbnailUrl('');
                setImgPreviewFailed(false);
                setCompressionStats(null);
              }}
              placeholder={
                imageUrl.startsWith('data:image/')
                  ? '✓ अपलोड की गई कंप्रेस्ड फ़ोटो सेट है (नया HTTPS URL पेस्ट करने के लिए यहाँ लिखें)'
                  : 'या सीधे HTTPS इमेज URL पेस्ट करें...'
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <input
              type="text"
              value={imageAlt}
              onChange={(e) => setImageAlt(e.target.value)}
              placeholder="इमेज Alt टेक्स्ट (SEO व Accessibility के लिए अनिवार्य हिंदी विवरण)"
              maxLength={240}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <input
              type="text"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              placeholder="फ़ोटो कैप्शन (पाठकों को फ़ोटो के नीचे दिखेगा)"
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
          </div>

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
                <option value="draft">1. ड्राफ्ट (Draft)</option>
                <option value="ai_assisted">2. AI सहायता प्राप्त (AI Assisted)</option>
                <option value="pending">3. समीक्षा लंबित (Pending Review)</option>
                <option value="approved">4. स्वीकृत (Approved)</option>
                <option value="published">5. प्रकाशित (Published)</option>
                <option value="scheduled">6. शेड्यूल्ड (Scheduled)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11.5px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  सामग्री प्रकार (Type)
                </label>
                <select
                  value={contentType}
                  onChange={(e) =>
                    setContentType(e.target.value as ArticleContentType)
                  }
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12px] font-semibold dark:text-white"
                >
                  <option value="news">समाचार (News)</option>
                  <option value="dpr">DPR विज्ञप्ति</option>
                  <option value="analysis">विश्लेषण (Analysis)</option>
                  <option value="opinion">ओपिनियन (Opinion)</option>
                  <option value="fact_check">फैक्ट चेक (Fact Check)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  घटना तिथि (Event Date)
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12px] dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                प्रकाशन दिनांक/समय (Published At)
              </label>
              <input
                type="datetime-local"
                value={publishedAt}
                onChange={(e) => {
                  publishedAtTouchedRef.current = true;
                  setPublishedAt(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
            </div>

            {status === 'scheduled' && (
              <div>
                <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                  शेड्यूल समय (Schedule Date/Time)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledFor}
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
                छत्तीसगढ़ जिला (33 Districts — समर्पित जिला पेज से जुड़ता है)
              </label>
              <select
                value={district}
                onChange={(e) => {
                  const val = e.target.value;
                  setDistrict(val);
                  if (val) {
                    setLocation(`${val}, छत्तीसगढ़`);
                    if (category === 'chhattisgarh') setSubcategory(val);
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              >
                <option value="">-- राज्य/राष्ट्रीय (कोई विशेष जिला नहीं) --</option>
                {CG_DISTRICTS_META.map((d) => (
                  <option key={d.slug} value={d.nameHi}>
                    {d.nameHi} ({d.nameEn}) — {d.divisionHi}
                  </option>
                ))}
              </select>
            </div>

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

            {/* Publish Quality Gate Live Indicator */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11.5px] space-y-1.5">
              <div className="flex items-center justify-between font-bold">
                <span className="text-[#0D1B3E] dark:text-white">
                  प्रकाशन गुणवत्ता जांच (Publish Gate)
                </span>
                <span
                  className={
                    wordCount >= 300
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-300'
                  }
                >
                  {wordCount} / 300+ शब्द
                </span>
              </div>
              <p className="text-slate-500 dark:text-slate-400 leading-relaxed">
                प्रकाशित करने हेतु: शीर्षक, मेटा विवरण, इमेज Alt, स्रोत, लेखक व 300+ शब्द अनिवार्य हैं (ड्राफ्ट कभी भी सेव हो सकता है)।
              </p>
              <label className="flex items-center gap-2 pt-1 cursor-pointer text-slate-700 dark:text-slate-200 font-semibold">
                <input
                  type="checkbox"
                  checked={isDemo}
                  onChange={(e) => setIsDemo(e.target.checked)}
                  className="accent-[#D90429] w-4 h-4"
                />
                <span>डेमो / टेस्ट लेख (Sitemap व RSS से बाहर रखें)</span>
              </label>
            </div>

            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="स्रोत ब्यूरो (उदा. DPR Chhattisgarh / PTI / ब्यूरो)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <div className="relative">
              <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="सत्यापित स्रोत लिंक (Source URL — https://...)"
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
              />
            </div>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="विभाग (DPR / शासन समाचार के लिए वैकल्पिक)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
            />
            <input
              type="text"
              value={referencesText}
              onChange={(e) => setReferencesText(e.target.value)}
              placeholder="अतिरिक्त संदर्भ लिंक/दस्तावेज़ (कॉमा से अलग)"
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
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
              <label className="block text-[12px] font-bold text-slate-600 dark:text-slate-300">
                संपादकीय सुधार एवं अपडेट इतिहास (Correction History)
              </label>
              <textarea
                rows={2}
                value={correctionNote}
                onChange={(e) => setCorrectionNote(e.target.value)}
                placeholder="संक्षिप्त सुधार नोट (वैकल्पिक)..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newCorrectionEntryText}
                  onChange={(e) => setNewCorrectionEntryText(e.target.value)}
                  placeholder="इतिहास में नया सुधार विवरण जोड़ें..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12px] dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleAddCorrectionEntry}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0D1B3E] text-white text-[11.5px] font-bold shrink-0"
                >
                  जोड़ें
                </button>
              </div>
              {correctionHistory.length > 0 && (
                <ul className="space-y-1 text-[11.5px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0F172A] rounded-lg p-2">
                  {correctionHistory.map((c, idx) => (
                    <li key={`${c.date}-${idx}`} className="flex items-start justify-between gap-2">
                      <span>• {c.note}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCorrectionHistory((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-red-500 hover:underline shrink-0"
                      >
                        हटाएं
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {initialArticle?.revisionHistory &&
                initialArticle.revisionHistory.length > 0 && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    संशोधन इतिहास: {initialArticle.revisionHistory.length} सेव रिकॉर्ड
                  </div>
                )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
