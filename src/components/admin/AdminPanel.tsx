import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  Link2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  estimatePortalFirestoreStorage,
  fetchAdminCollections,
  logAdminActivity,
  makeSafeId,
  migrateMissingArticleSlugs,
  moderateComment,
  removeAdvertisement,
  removeArticle,
  removeBreakingAlert,
  removeCategory,
  removeComment,
  removeContactSubmission,
  removeMediaItem,
  removeNewsletterSubscriber,
  removeReporter,
  saveAdvertisement,
  saveArticle,
  saveBreakingAlert,
  saveCategory,
  saveMediaItem,
  saveReporter,
  saveSiteSettings,
  seedCatalogToFirestore,
  updateCitizenSubmission,
  updateContactSubmissionStatus,
} from '../../services/cmsService';
import { fetchRealAnalyticsSummary } from '../../services/viewTrackingService';
import type {
  ActivityLog,
  AdminRoleRecord,
  AdminStaffRole,
  AdminTab,
  AdSlot,
  Advertisement,
  AnalyticsDateRange,
  Article,
  ArticleComment,
  BreakingAlert,
  Category,
  CitizenSubmission,
  ContactSubmission,
  MediaItem,
  NewsletterSubscriber,
  RealAnalyticsSummary,
  Reporter,
  SiteSettings,
  UserProfile,
} from '../../types/cms';
import { formatArticleDateShort, formatViews } from '../../utils/formatters';
import {
  getArticlePath,
  getCanonicalArticleSlug,
  isIdLikeSlug,
} from '../../utils/slugUtils';
import {
  compressImageForFirestore,
  estimateDataUrlBinaryBytes,
  formatFileSize,
} from '../../utils/imageCompression';
import {
  getAiUnavailableNotice,
  isAiAssistantConfigured,
  requestAiAssist,
} from '../../services/aiAssistantService';
import {
  FIREBASE_AUTH_PROVIDERS_URL,
  FIREBASE_AUTH_SETTINGS_URL,
  FIRESTORE_PRICING_URL,
  FIRESTORE_QUOTA_UPGRADE_URL,
  hasPasswordProvider,
  linkOrUpdateAdminPassword,
  SUPER_ADMIN_EMAIL,
} from '../../firebase';
import { MediaMintLogo } from '../MediaMintLogo';
import { AdminNewsEditor } from './AdminNewsEditor';
import {
  CG_DISTRICTS_META,
  getDistrictPath,
  matchesDistrict,
} from '../../data/cgDistrictsMeta';

interface AdminPanelProps {
  currentUser: FirebaseUser;
  staffRole: AdminStaffRole;
  articles: Article[];
  alerts: BreakingAlert[];
  categories: Category[];
  reporters: Reporter[];
  ads: Advertisement[];
  media: MediaItem[];
  comments: ArticleComment[];
  settings: SiteSettings;
  onBackToSite: () => void;
  onPreviewArticle?: (article: Article) => void;
  onArticleSaved?: (article: Article) => void;
  onArticleDeleted?: (articleId: string) => void;
  onLogout: () => Promise<void>;
}

const SECTION_LABELS: Record<string, string> = {
  top_ad: 'टॉप लीडरबोर्ड विज्ञापन (Test Ad)',
  hero_bento: 'मुख्य हीरो स्लाइडर + 3 कार्ड + टॉप न्यूज़',
  category_icons: '10 त्वरित श्रेणी आइकन पट्टी',
  daily_utility: 'दैनिक राशिफल, सोना-चांदी भाव एवं लाइव क्रिकेट डेस्क',
  latest_feed: 'ताज़ा खबरें लाइव फीड + सबसे ज्यादा पढ़ी गईं + साइडबार Ad',
  cg_and_video: 'छत्तीसगढ़ की खबरें (6) + वीडियो न्यूज़',
  ad_banner: 'होमपेज मध्य विज्ञापन बैनर (Billboard Test Ad)',
  desh_rajneeti: 'देश और राजनीति समाचार खंड',
  duniya_business: 'दुनिया और बिजनेस समाचार खंड',
  mid_ad: 'इन-फीड डिस्प्ले विज्ञापन (Test Ad)',
  khel_manoranjan: 'खेल और मनोरंजन समाचार खंड',
  tech_edu_jobs: 'टेक्नोलॉजी, शिक्षा और सरकारी नौकरी (3-कॉलम)',
  lifestyle_more: 'लाइफस्टाइल, ऑटोमोबाइल, धर्म और वायरल',
  editors_factcheck: 'संपादक की पसंद, एक्सप्लेनर + फैक्ट चेक डेस्क',
  footer_ad: 'प्री-फ़ुटर विज्ञापन बैनर (Test Ad)',
  citizen_newsletter: 'नागरिक पत्रकारिता + न्यूज़लेटर',
};

export function AdminPanel({
  currentUser,
  staffRole,
  articles,
  alerts,
  categories,
  reporters,
  ads,
  media,
  comments,
  settings,
  onBackToSite,
  onPreviewArticle,
  onArticleSaved,
  onArticleDeleted,
  onLogout,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'views'>('newest');
  const [deleteTarget, setDeleteTarget] = useState<Article | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Secondary admin collections
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [, setAdminRoles] = useState<AdminRoleRecord[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [submissions, setSubmissions] = useState<CitizenSubmission[]>([]);
  const [contactSubmissions, setContactSubmissions] = useState<ContactSubmission[]>([]);
  const [newsletterSubscribers, setNewsletterSubscribers] = useState<
    NewsletterSubscriber[]
  >([]);
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [passwordLinked, setPasswordLinked] = useState<boolean>(() =>
    hasPasswordProvider(currentUser)
  );
  const [lastSavedArticle, setLastSavedArticle] = useState<Article | null>(
    null
  );
  const [seeding, setSeeding] = useState(false);

  // Forms state
  const [newAlertHeadline, setNewAlertHeadline] = useState('');
  const [newAlertLocation, setNewAlertLocation] = useState('महासमुंद, छत्तीसगढ़');
  const [newAlertCategory, setNewAlertCategory] = useState('chhattisgarh');

  const [newCatHi, setNewCatHi] = useState('');
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatSubs, setNewCatSubs] = useState('');

  const [newRepName, setNewRepName] = useState('');
  const [newRepRole, setNewRepRole] = useState('संवाददाता');
  const [newRepLoc, setNewRepLoc] = useState('महासमुंद, छत्तीसगढ़');

  const [newAdAdvertiser, setNewAdAdvertiser] = useState('');
  const [newAdHeadline, setNewAdHeadline] = useState('');
  const [newAdSlot, setNewAdSlot] = useState<AdSlot>('homepage');

  const [newMediaTitle, setNewMediaTitle] = useState('');
  const [newMediaUrl, setNewMediaUrl] = useState('');
  const [mediaQuery, setMediaQuery] = useState('');
  const [mediaSourceFilter, setMediaSourceFilter] = useState<'all' | 'uploaded' | 'external'>('all');
  const [editingMedia, setEditingMedia] = useState<MediaItem | null>(null);

  const [draftSettings, setDraftSettings] = useState<SiteSettings>(settings);

  // Real Firestore Analytics state
  const [analyticsRange, setAnalyticsRange] = useState<AnalyticsDateRange>('30d');
  const [analyticsSummary, setAnalyticsSummary] =
    useState<RealAnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [migratingSlugs, setMigratingSlugs] = useState(false);

  // Standalone AI Workbench
  const [aiInput, setAiInput] = useState('');
  const [aiOutput, setAiOutput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const refreshAdminMeta = async () => {
    const res = await fetchAdminCollections();
    setUsers(res.users);
    setAdminRoles(res.admins);
    setLogs(res.logs);
    setSubmissions(res.submissions);
    setContactSubmissions(res.contactSubmissions);
    setNewsletterSubscribers(res.newsletterSubscribers);
  };

  const loadRealAnalytics = useCallback(
    async (
      range: AnalyticsDateRange = analyticsRange,
      forceRefresh = false
    ) => {
      setAnalyticsLoading(true);
      setAnalyticsError(null);
      try {
        const summary = await fetchRealAnalyticsSummary(
          articles,
          categories,
          range,
          { forceRefresh }
        );
        setAnalyticsSummary(summary);
      } catch (err) {
        setAnalyticsError(
          err instanceof Error
            ? err.message
            : 'रीयल एनालिटिक्स डेटा लोड करने में समस्या आई।'
        );
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [articles, categories, analyticsRange]
  );

  // Fetch secondary admin collections ONCE on mount (not on every tab switch!) to conserve Spark read quota
  useEffect(() => {
    void refreshAdminMeta();
  }, []);

  useEffect(() => {
    if (tab === 'dashboard' || tab === 'analytics') {
      void loadRealAnalytics(analyticsRange, false);
    }
  }, [tab, analyticsRange, loadRealAnalytics]);

  const storageEstimate = useMemo(
    () =>
      estimatePortalFirestoreStorage({
        articles,
        media,
        categories,
        reporters,
        comments,
        ads,
      }),
    [articles, media, categories, reporters, comments, ads]
  );

  const flash = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 5000);
  };

  const articlesNeedingSlugUpgrade = useMemo(
    () =>
      articles.filter(
        (a) => !a.slug || !a.slug.trim() || isIdLikeSlug(a.slug, a.id)
      ),
    [articles]
  );

  const handleMigrateSlugs = async () => {
    setMigratingSlugs(true);
    try {
      const result = await migrateMissingArticleSlugs(articles);
      await logAdminActivity(
        currentUser.uid,
        currentUser.email,
        'मौजूदा लेखों का SEO URL Slug माइग्रेशन चलाया',
        `${result.updated} अपडेट · ${result.skipped} पहले से सही · ${result.scanned} जाँचे गए`
      );
      if (result.updated > 0) {
        flash(
          `${result.updated} लेखों के SEO-friendly URL slugs सफलतापूर्वक अपडेट हो गए (दस्तावेज़ ID सुरक्षित रखी गई)।`
        );
      } else {
        flash('सभी मौजूदा लेखों में पहले से मान्य SEO-friendly URL slugs मौजूद हैं।');
      }
    } catch (err) {
      flash(
        err instanceof Error
          ? err.message
          : 'Slug माइग्रेशन के दौरान त्रुटि हुई।'
      );
    } finally {
      setMigratingSlugs(false);
    }
  };

  const handleSeedDatabase = async () => {
    setSeeding(true);
    try {
      const count = await seedCatalogToFirestore();
      await logAdminActivity(
        currentUser.uid,
        currentUser.email,
        'डेटाबेस में प्रारंभिक MediaMintNews कैटलॉग सिंक किया',
        `${count} रिकॉर्ड`
      );
      flash(`${count} प्रारंभिक रिकॉर्ड सफलतापूर्वक Firestore में सेव किए गए।`);
      void refreshAdminMeta();
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveArticle = async (article: Article) => {
    // Verified Firestore write + resilient read-back confirmation
    const saved = await saveArticle(article);
    onArticleSaved?.(saved);

    // Non-blocking audit log & breaking alert sync so secondary writes never fail/mask publication
    void logAdminActivity(
      currentUser.uid,
      currentUser.email,
      editingArticle ? 'खबर संपादित की' : 'नई खबर प्रकाशित/सेव की',
      saved.title
    );

    if (saved.isBreaking && saved.status === 'published') {
      const alert: BreakingAlert = {
        id: `brk-${saved.id}`.slice(0, 64),
        headline: saved.title,
        summary: saved.summary,
        category: saved.category,
        location: saved.location,
        articleId: saved.id,
        priority: 1,
        active: true,
        timestamp: new Date().toISOString(),
      };
      void saveBreakingAlert(alert).catch((err) => {
        console.warn('Non-blocking breaking alert sync warning:', err);
      });
    }

    setEditingArticle(null);
    setLastSavedArticle(saved);
    setTab('news');
    flash(
      saved.status === 'published'
        ? 'समाचार सफलतापूर्वक प्रकाशित हो गया।'
        : saved.status === 'approved'
        ? 'समाचार स्वीकृत (Approved) कर दिया गया है — अब प्रकाशित किया जा सकता है।'
        : saved.status === 'ai_assisted'
        ? 'समाचार AI Assisted ड्राफ्ट के रूप में सुरक्षित हो गया।'
        : saved.status === 'draft'
        ? 'समाचार ड्राफ्ट के रूप में सुरक्षित कर लिया गया।'
        : saved.status === 'scheduled'
        ? 'समाचार सफलतापूर्वक शेड्यूल कर दिया गया।'
        : 'समाचार समीक्षा (Pending Review) हेतु भेज दिया गया।'
    );
  };

  const handleBulkAction = async (action: 'publish' | 'draft' | 'delete') => {
    if (selectedIds.size === 0) return;
    for (const id of selectedIds) {
      const target = articles.find((a) => a.id === id);
      if (!target) continue;
      if (action === 'delete') {
        await removeArticle(id);
        onArticleDeleted?.(id);
      } else {
        const updated = await saveArticle({
          ...target,
          status: action === 'publish' ? 'published' : 'draft',
        });
        onArticleSaved?.(updated);
      }
    }
    setSelectedIds(new Set());
    flash('बल्क एक्शन सफलतापूर्वक लागू हुआ।');
  };

  const handleImageFileUpload = async (file: File, replaceTarget?: MediaItem) => {
    try {
      const compressed = await compressImageForFirestore(file);
      const binaryBytes = estimateDataUrlBinaryBytes(compressed.dataUrl);
      const item: MediaItem = replaceTarget
        ? {
            ...replaceTarget,
            url: compressed.dataUrl,
            width: compressed.width,
            height: compressed.height,
            sizeBytes: binaryBytes,
            format: compressed.format,
            uploadedAt: new Date().toISOString(),
          }
        : {
            id: makeSafeId('media'),
            title: newMediaTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
            url: compressed.dataUrl,
            type: 'image',
            altText: newMediaTitle.trim() || file.name,
            credit: 'MediaMintNews अपलोड',
            width: compressed.width,
            height: compressed.height,
            sizeBytes: binaryBytes,
            format: compressed.format,
            uploadedAt: new Date().toISOString(),
          };
      await saveMediaItem(item);
      if (!replaceTarget) setNewMediaTitle('');
      flash(
        `इमेज (${compressed.width}×${compressed.height} ${compressed.format.toUpperCase()}, ${formatFileSize(
          binaryBytes
        )}, ${compressed.compressionPercent}% बचत) Media Library में सेव की गई।`
      );
    } catch (err) {
      flash(
        err instanceof Error
          ? err.message
          : 'इमेज अपलोड नहीं हो सकी। कृपया छोटी छवि या HTTPS URL उपयोग करें।'
      );
    }
  };

  const handleDownloadLiveSitemap = () => {
    const baseUrl = 'https://mediamintnews.com';
    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const publishedList = articles.filter((a) => a.status === 'published');
    const enabledCats = categories.filter((c) => c.enabled);
    const today = new Date().toISOString().slice(0, 10);
    const urls: string[] = [
      `  <url>\n    <loc>${baseUrl}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>hourly</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ];
    for (const cat of enabledCats) {
      urls.push(
        `  <url>\n    <loc>${esc(`${baseUrl}/category/${encodeURIComponent(cat.slug)}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>hourly</changefreq>\n    <priority>0.8</priority>\n  </url>`
      );
    }
    for (const art of publishedList) {
      const lm = (art.updatedAt || art.publishedAt || today).slice(0, 10);
      const canonicalSlug = getCanonicalArticleSlug(art);
      urls.push(
        `  <url>\n    <loc>${esc(`${baseUrl}/news/${encodeURIComponent(canonicalSlug)}`)}</loc>\n    <lastmod>${lm}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.9</priority>\n  </url>`
      );
    }
    const trustPages = [
      'about',
      'contact',
      'privacy-policy',
      'terms-and-conditions',
      'disclaimer',
      'editorial-policy',
      'fact-check-policy',
      'corrections-policy',
      'ownership-publisher',
      'grievance',
      'advertise',
    ];
    for (const slug of trustPages) {
      urls.push(
        `  <url>\n    <loc>${esc(`${baseUrl}/${slug}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.5</priority>\n  </url>`
      );
    }
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
      '\n'
    )}\n</urlset>\n`;
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sitemap.xml';
    a.click();
    URL.revokeObjectURL(url);
    flash(`लाइव sitemap.xml (${urls.length} कैनोनिकल URL) डाउनलोड हो गया।`);
  };

  const handleDownloadBackup = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      site: settings.siteName,
      articles,
      alerts,
      categories,
      reporters,
      ads,
      settings,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mediamintnews-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('JSON बैकअप डाउनलोड हो गया है।');
  };

  const totalVerifiedViews = articles.reduce(
    (acc, a) => acc + (typeof a.verifiedViews === 'number' ? a.verifiedViews : 0),
    0
  );
  const totalLegacyViews = articles.reduce((acc, a) => acc + (a.views || 0), 0);
  const publishedCount = articles.filter((a) => a.status === 'published').length;
  const draftCount = articles.filter((a) => a.status === 'draft').length;
  const aiAssistedCount = articles.filter((a) => a.status === 'ai_assisted').length;
  const pendingArticlesCount = articles.filter((a) => a.status === 'pending').length;
  const approvedCount = articles.filter((a) => a.status === 'approved').length;
  const scheduledCount = articles.filter((a) => a.status === 'scheduled').length;
  const pendingCount =
    pendingArticlesCount +
    submissions.filter((s) => s.status === 'pending').length;

  const districtCoverage = useMemo(() => {
    const publishedOnly = articles.filter((a) => a.status === 'published');
    return CG_DISTRICTS_META.map((dist) => ({
      ...dist,
      count: publishedOnly.filter((a) => matchesDistrict(a, dist)).length,
    }));
  }, [articles]);

  const latestEditedArticles = useMemo(() => {
    return [...articles]
      .sort(
        (a, b) =>
          new Date(b.updatedAt || b.publishedAt).getTime() -
          new Date(a.updatedAt || a.publishedAt).getTime()
      )
      .slice(0, 6);
  }, [articles]);

  const sidebarItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'news', label: 'News Management', icon: FileText, badge: articles.length },
    { id: 'editor', label: 'Create News', icon: Edit3 },
    { id: 'breaking', label: 'Breaking News', icon: Zap, badge: alerts.filter((a) => a.active).length },
    { id: 'categories', label: 'Categories & Tags', icon: FolderTree },
    { id: 'media', label: 'Media Library', icon: ImageIcon, badge: media.length },
    { id: 'homepage', label: 'Homepage Builder', icon: LayoutTemplate },
    { id: 'reporters', label: 'Reporters & Authors', icon: UserCheck },
    {
      id: 'comments',
      label: 'Inbox & Comments',
      icon: MessageSquare,
      badge:
        comments.length +
        submissions.length +
        contactSubmissions.filter((c) => c.status === 'new').length,
    },
    { id: 'ads', label: 'Advertisements', icon: Megaphone },
    { id: 'analytics', label: 'Analytics & SEO', icon: BarChart3 },
    { id: 'ai', label: 'AI News Assistant', icon: Sparkles },
    { id: 'security', label: 'Security Lock', icon: Shield },
    { id: 'settings', label: 'Settings & Backup', icon: Settings },
  ];

  const filteredNews = [...articles]
    .filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      const q = searchTerm.trim().toLowerCase();
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'views') {
        const verifiedDiff = (b.verifiedViews || 0) - (a.verifiedViews || 0);
        if (verifiedDiff !== 0) return verifiedDiff;
        return (b.views || 0) - (a.views || 0);
      }
      const diff =
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      return sortBy === 'oldest' ? -diff : diff;
    });

  const filteredMediaItems = media.filter((m) => {
    if (mediaSourceFilter === 'uploaded' && !m.url.startsWith('data:image/')) {
      return false;
    }
    if (mediaSourceFilter === 'external' && m.url.startsWith('data:image/')) {
      return false;
    }
    const q = mediaQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.title.toLowerCase().includes(q) ||
      (m.altText || '').toLowerCase().includes(q) ||
      (m.caption || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#F1F5F9] dark:bg-[#0B1120] flex flex-col lg:flex-row">
      {/* Admin Dark Navy Sidebar matching Section 4 */}
      <aside className="lg:w-64 bg-[#0D1B3E] text-white shrink-0 flex flex-col">
        <div className="p-4 border-b border-white/10">
          <MediaMintLogo compact inverted />
          <div className="mt-2.5 space-y-1 text-[11px] text-slate-300">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded bg-[#D90429] text-white font-bold">
                Role: {staffRole}
              </span>
              <span className="text-[10px] text-emerald-300 font-semibold">
                Verified
              </span>
            </div>
            <p className="truncate font-mono text-[10.5px] text-slate-200" title={currentUser.email || SUPER_ADMIN_EMAIL}>
              {currentUser.email || SUPER_ADMIN_EMAIL}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-2.5 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'editor') setEditingArticle(null);
                  setTab(item.id);
                }}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#D90429] text-white shadow-xs'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded tabular-nums ${
                      active ? 'bg-white/20' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 flex lg:flex-col gap-2">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-[12.5px] font-bold"
          >
            <ExternalLink className="w-4 h-4" />
            <span>पब्लिक वेबसाइट (नया टैब)</span>
          </a>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[11.5px] font-semibold text-slate-200"
          >
            <span>इसी टैब में वेबसाइट खोलें</span>
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 hover:bg-red-900/40 text-[12.5px] font-bold text-red-200"
          >
            <LogOut className="w-4 h-4" />
            <span>लॉगआउट</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {statusMessage && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-600 text-white text-[13.5px] font-bold shadow-md flex items-center justify-between">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-xs underline"
            >
              बंद करें
            </button>
          </div>
        )}

        {/* Verified Publishing Confirmation Card */}
        {lastSavedArticle && (
          <div className="mb-5 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <p className="text-[14px] font-extrabold text-emerald-900 dark:text-emerald-200">
                    {lastSavedArticle.status === 'published'
                      ? 'समाचार सफलतापूर्वक प्रकाशित हो गया। (Firestore सर्वर सत्यापित)'
                      : lastSavedArticle.status === 'draft'
                      ? 'समाचार ड्राफ्ट के रूप में सुरक्षित हो गया। (पब्लिक साइट पर छिपा है)'
                      : lastSavedArticle.status === 'scheduled'
                      ? 'समाचार सफलतापूर्वक शेड्यूल हो गया।'
                      : 'समाचार समीक्षा (Pending) हेतु सुरक्षित हो गया।'}
                  </p>
                  <p className="text-[13.5px] font-bold text-[#0D1B3E] dark:text-white">
                    {lastSavedArticle.title}
                  </p>
                  <p className="text-[12px] text-slate-600 dark:text-slate-300">
                    समय: {formatArticleDateShort(lastSavedArticle.publishedAt)} ·
                    स्थिति:{' '}
                    <span className="font-mono font-bold">
                      {lastSavedArticle.status}
                    </span>
                  </p>
                  {lastSavedArticle.status === 'published' && (
                    <p className="text-[12px] font-mono text-emerald-800 dark:text-emerald-300 break-all">
                      https://mediamintnews.com{getArticlePath(lastSavedArticle)}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {lastSavedArticle.status === 'published' && (
                  <a
                    href={getArticlePath(lastSavedArticle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[12.5px] font-bold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>नए टैब में खोलें</span>
                  </a>
                )}
                {onPreviewArticle && (
                  <button
                    type="button"
                    onClick={() => onPreviewArticle(lastSavedArticle)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-emerald-400 text-emerald-900 dark:text-emerald-200 text-[12.5px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>प्रीव्यू</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLastSavedArticle(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                  aria-label="बंद करें"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 1. DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#0D1B3E] dark:text-white">
                  MediaMintNews CMS Dashboard
                </h1>
                <p className="text-[13.5px] text-slate-500">
                  रीयल-टाइम Firestore डेटाबेस से जुड़ा संपूर्ण समाचार प्रबंधन केंद्र
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedDatabase()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#0D1B3E] dark:border-slate-500 text-[#0D1B3E] dark:text-white text-[13px] font-bold hover:bg-[#0D1B3E] hover:text-white transition-colors"
                >
                  <Database className="w-4 h-4" />
                  <span>
                    {seeding ? 'सिंक हो रहा...' : 'Firestore डेटा सिंक करें'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingArticle(null);
                    setTab('editor');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>नई खबर प्रकाशित करें</span>
                </button>
              </div>
            </div>

            {/* Real Firestore KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                {
                  label: 'सत्यापित लाइव व्यूज़ (Verified Views)',
                  val: (
                    analyticsSummary?.totalVerifiedViews ?? totalVerifiedViews
                  ).toLocaleString('en-IN'),
                  sub: analyticsSummary
                    ? `आज: ${analyticsSummary.todayViews.toLocaleString('en-IN')} · कल: ${analyticsSummary.yesterdayViews.toLocaleString('en-IN')} · 7 दिन: ${analyticsSummary.last7DaysViews.toLocaleString('en-IN')}`
                    : 'बॉट-फ़िल्टर्ड एवं सत्र-डीडुप्लीकेटेड लाइव ट्रैफ़िक',
                  accent: 'text-[#D90429]',
                },
                {
                  label: 'अनुमानित यूनिक विज़िटर्स (30d)',
                  val: (
                    analyticsSummary?.estimatedUniqueVisitors ?? 0
                  ).toLocaleString('en-IN'),
                  sub: `पुराने/सीडेड व्यूज़ अलग: ${totalLegacyViews.toLocaleString('en-IN')}`,
                  accent: 'text-emerald-600 dark:text-emerald-400',
                },
                {
                  label: 'प्रकाशित लेख (Published Articles)',
                  val: publishedCount.toLocaleString('en-IN'),
                  sub: `ड्राफ्ट: ${draftCount} · AI: ${aiAssistedCount} · स्वीकृत: ${approvedCount} · शेड्यूल्ड: ${scheduledCount}`,
                  accent: 'text-[#0D1B3E] dark:text-white',
                },
                {
                  label: 'समीक्षा कतार (Pending Review)',
                  val: String(pendingCount),
                  sub: `${pendingArticlesCount} लेख समीक्षाधीन · ${submissions.filter((s) => s.status === 'pending').length} नागरिक रिपोर्टें`,
                  accent: 'text-amber-600',
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs"
                >
                  <p className="text-[12.5px] font-bold text-slate-500">
                    {kpi.label}
                  </p>
                  <p className={`text-[30px] font-extrabold mt-1 tabular-nums ${kpi.accent}`}>
                    {kpi.val}
                  </p>
                  <p className="text-[12px] text-slate-500 mt-1">{kpi.sub}</p>
                </div>
              ))}
            </div>

            {/* Editorial Workflow Queue + Latest Edits + 33-District Coverage Matrix */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-5 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white">
                    संपादकीय वर्कफ़्लो स्थिति (Editorial Queue)
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setTab('news');
                    }}
                    className="text-[11.5px] font-bold text-[#D90429] hover:underline"
                  >
                    सभी देखें →
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    { key: 'draft', label: 'Draft', count: draftCount, cls: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200' },
                    { key: 'ai_assisted', label: 'AI Assisted', count: aiAssistedCount, cls: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300' },
                    { key: 'pending', label: 'Pending', count: pendingArticlesCount, cls: 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300' },
                    { key: 'approved', label: 'Approved', count: approvedCount, cls: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' },
                    { key: 'published', label: 'Published', count: publishedCount, cls: 'bg-red-50 dark:bg-red-950/40 text-[#D90429]' },
                    { key: 'scheduled', label: 'Scheduled', count: scheduledCount, cls: 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300' },
                  ].map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => {
                        setStatusFilter(st.key);
                        setTab('news');
                      }}
                      className={`p-2.5 rounded-lg border border-transparent hover:border-[#0D1B3E] transition-colors ${st.cls}`}
                    >
                      <div className="text-[18px] font-extrabold tabular-nums">
                        {st.count}
                      </div>
                      <div className="text-[11px] font-bold">{st.label}</div>
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                  <p className="text-[12px] font-extrabold text-slate-600 dark:text-slate-300 mb-2">
                    नवीनतम संपादित लेख (Latest Edits)
                  </p>
                  <div className="space-y-1.5">
                    {latestEditedArticles.map((art) => (
                      <div
                        key={art.id}
                        className="flex items-center justify-between gap-2 text-[12px] py-1 border-b border-slate-100 dark:border-slate-800 last:border-0"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditingArticle(art);
                            setTab('editor');
                          }}
                          className="text-left font-semibold text-[#0D1B3E] dark:text-slate-100 hover:text-[#D90429] line-clamp-1 flex-1"
                        >
                          {art.title}
                        </button>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10.5px] font-mono shrink-0">
                          {art.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="xl:col-span-7 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white">
                    छत्तीसगढ़ 33 जिला कवरेज मैनेजर (District Coverage)
                  </h2>
                  <span className="text-[11.5px] font-semibold text-slate-500">
                    सक्रिय जिले: {districtCoverage.filter((d) => d.count > 0).length} / 33
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                  {districtCoverage.map((d) => (
                    <a
                      key={d.slug}
                      href={getDistrictPath(d.slug)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D90429] text-[11.5px] transition-colors"
                    >
                      <span className="truncate font-semibold text-[#0D1B3E] dark:text-slate-100">
                        {d.nameHi}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10.5px] font-bold tabular-nums shrink-0 ${
                          d.count > 0
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {d.count}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>

            {articlesNeedingSlugUpgrade.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Link2 className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-[13px]">
                    <p className="font-extrabold text-amber-900 dark:text-amber-200">
                      SEO URL Slug ऑडिट: {articlesNeedingSlugUpgrade.length} लेखों में अभी ID-आधारित या अधूरा Slug है
                    </p>
                    <p className="text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                      एक क्लिक में सभी पुराने लेखों के लिए साफ़ English SEO slugs बनाएं (Firestore दस्तावेज़ ID नहीं बदलेगी)।
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={migratingSlugs}
                  onClick={() => void handleMigrateSlugs()}
                  className="px-4 py-2 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[12.5px] font-bold transition-colors disabled:opacity-50 shrink-0"
                >
                  {migratingSlugs ? 'माइग्रेट हो रहा...' : 'SEO Slugs अपडेट करें'}
                </button>
              </div>
            )}

            {/* Most Read & Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#D90429]" />
                    <span>सबसे अधिक पढ़ी जाने वाली खबरें (Verified Live)</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('analytics')}
                    className="text-[12px] font-bold text-[#D90429] hover:underline"
                  >
                    पूर्ण एनालिटिक्स →
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {[...articles]
                    .filter((a) => a.status === 'published')
                    .sort(
                      (a, b) =>
                        (b.verifiedViews || 0) - (a.verifiedViews || 0) ||
                        new Date(b.publishedAt).getTime() -
                          new Date(a.publishedAt).getTime()
                    )
                    .slice(0, 6)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold text-[#0D1B3E] dark:text-white truncate">
                            {a.title}
                          </p>
                          <p className="text-[11.5px] text-slate-500 truncate">
                            {a.category} · /news/{getCanonicalArticleSlug(a)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[12px] font-bold text-[#D90429] tabular-nums">
                            {(a.verifiedViews || 0).toLocaleString('en-IN')} लाइव
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingArticle(a);
                              setTab('editor');
                            }}
                            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                            title="एडिट करें"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              <div className="lg:col-span-5 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5">
                <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white mb-3">
                  हालिया एडमिन गतिविधियाँ
                </h2>
                {logs.length === 0 ? (
                  <p className="text-[13px] text-slate-500">
                    कोई गतिविधि लॉग अभी दर्ज नहीं है। जब आप कोई खबर प्रकाशित या अपडेट करेंगे तो यहाँ दिखाई देगी।
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto">
                    {logs.slice(0, 10).map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F172A] text-[12.5px]"
                      >
                        <p className="font-bold text-[#0D1B3E] dark:text-white">
                          {log.action}
                        </p>
                        {log.target && (
                          <p className="text-slate-600 dark:text-slate-300 truncate">
                            {log.target}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {log.actorEmail} · {formatArticleDateShort(log.timestamp)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. NEWS MANAGEMENT */}
        {tab === 'news' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
                News Management ({filteredNews.length})
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="खबर खोजें..."
                    className="h-9 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[13px] dark:text-white"
                  />
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[12.5px] dark:text-white"
                >
                  <option value="all">सभी श्रेणियाँ</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nameHi}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[12.5px] dark:text-white"
                >
                  <option value="all">सभी स्थिति</option>
                  <option value="published">Published (प्रकाशित)</option>
                  <option value="approved">Approved (स्वीकृत)</option>
                  <option value="pending">Pending Review (समीक्षाधीन)</option>
                  <option value="ai_assisted">AI Assisted (AI ड्राफ्ट)</option>
                  <option value="draft">Draft (ड्राफ्ट)</option>
                  <option value="scheduled">Scheduled (शेड्यूल्ड)</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'newest' | 'oldest' | 'views')
                  }
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[12.5px] dark:text-white"
                >
                  <option value="newest">नवीनतम पहले</option>
                  <option value="oldest">पुरानी पहले</option>
                  <option value="views">सर्वाधिक व्यूज़</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setEditingArticle(null);
                    setTab('editor');
                  }}
                  className="inline-flex items-center gap-1 px-3.5 h-9 rounded-lg bg-[#D90429] text-white text-[13px] font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>नई खबर</span>
                </button>
              </div>
            </div>

            {/* Bulk Actions Bar */}
            {selectedIds.size > 0 && (
              <div className="p-3 rounded-xl bg-[#0D1B3E] text-white flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <span>{selectedIds.size} खबरें चयनित</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleBulkAction('publish')}
                    className="px-3 py-1 rounded bg-emerald-600 font-bold"
                  >
                    सभी प्रकाशित करें
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBulkAction('draft')}
                    className="px-3 py-1 rounded bg-amber-600 font-bold"
                  >
                    ड्राफ्ट बनाएं
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBulkAction('delete')}
                    className="px-3 py-1 rounded bg-[#D90429] font-bold"
                  >
                    हटाएं
                  </button>
                </div>
              </div>
            )}

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-slate-50 dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredNews.length > 0 &&
                          selectedIds.size === filteredNews.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(new Set(filteredNews.map((a) => a.id)));
                          } else {
                            setSelectedIds(new Set());
                          }
                        }}
                      />
                    </th>
                    <th className="p-3">शीर्षक एवं विवरण</th>
                    <th className="p-3">श्रेणी</th>
                    <th className="p-3">स्थिति</th>
                    <th className="p-3">व्यूज़</th>
                    <th className="p-3 text-right">क्रियाएं</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {filteredNews.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(a.id)}
                          onChange={(e) => {
                            setSelectedIds((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(a.id);
                              else next.delete(a.id);
                              return next;
                            });
                          }}
                        />
                      </td>
                      <td className="p-3 max-w-md">
                        <div className="flex items-center gap-2.5">
                          {a.thumbnailUrl || a.imageUrl ? (
                            <img
                              src={a.thumbnailUrl || a.imageUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-12 h-8 rounded object-cover shrink-0 bg-slate-200 dark:bg-slate-800"
                            />
                          ) : (
                            <div className="w-12 h-8 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                              <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-[#0D1B3E] dark:text-white line-clamp-1">
                              {a.title}
                            </p>
                            <div className="flex flex-wrap gap-1.5 mt-0.5 text-[11px] text-slate-500">
                              <span>{a.authorName}</span>
                              <span>·</span>
                              <span className="font-mono text-emerald-700 dark:text-emerald-400 truncate max-w-[240px]">
                                /news/{getCanonicalArticleSlug(a)}
                              </span>
                              {a.isFeatured && (
                                <span className="text-[#0D1B3E] dark:text-sky-300 font-bold">
                                  [Featured]
                                </span>
                              )}
                              {a.isBreaking && (
                                <span className="text-[#D90429] font-bold">
                                  [Breaking]
                                </span>
                              )}
                              {a.isTrending && (
                                <span className="text-amber-600 font-bold">
                                  [Top]
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200">
                        {a.category}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            a.status === 'published'
                              ? 'bg-emerald-100 text-emerald-800'
                              : a.status === 'approved'
                              ? 'bg-teal-100 text-teal-800'
                              : a.status === 'ai_assisted'
                              ? 'bg-indigo-100 text-indigo-800'
                              : a.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="p-3 whitespace-nowrap tabular-nums font-semibold">
                        <span className="text-[#0D1B3E] dark:text-white">
                          {(a.verifiedViews || 0).toLocaleString('en-IN')}
                        </span>
                        <span className="block text-[10.5px] font-normal text-slate-400">
                          {a.views > 0
                            ? `legacy: ${formatViews(a.views)}`
                            : 'verified'}
                        </span>
                      </td>
                      <td className="p-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          {a.status === 'published' && (
                            <a
                              href={getArticlePath(a)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="नए टैब में खोलें"
                              className="p-1.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          {onPreviewArticle && (
                            <button
                              type="button"
                              onClick={() => onPreviewArticle(a)}
                              title="प्रीव्यू देखें"
                              className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingArticle(a);
                              setTab('editor');
                            }}
                            title="एडिट करें"
                            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-[#0D1B3E] dark:text-white"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const copy: Article = {
                                ...a,
                                id: makeSafeId('news'),
                                slug: '',
                                title: `${a.title} (कॉपी)`,
                                status: 'draft',
                                views: 0,
                                verifiedViews: 0,
                                publishedAt: new Date().toISOString(),
                              };
                              await saveArticle(copy);
                              flash('खबर की डुप्लिकेट कॉपी (Draft) बन गई।');
                            }}
                            title="डुप्लिकेट बनाएं"
                            className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(a)}
                            title="हटाएं"
                            className="p-1.5 rounded hover:bg-red-100 text-[#D90429]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* In-App Delete Confirmation Modal (no window.confirm) */}
            {deleteTarget && (
              <div
                className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setDeleteTarget(null);
                }}
              >
                <div className="w-full max-w-md bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[16px] font-extrabold text-[#D90429]">
                      समाचार हटाने की पुष्टि करें
                    </h3>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(null)}
                      aria-label="बंद करें"
                    >
                      <X className="w-5 h-5 text-slate-400" />
                    </button>
                  </div>
                  <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    क्या आप वाकई यह समाचार स्थायी रूप से हटाना चाहते हैं?
                    <span className="block mt-1.5 font-bold text-[#0D1B3E] dark:text-white">
                      “{deleteTarget.title}”
                    </span>
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(null)}
                      className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[13px] font-bold"
                    >
                      रद्द करें
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const target = deleteTarget;
                        setDeleteTarget(null);
                        await removeArticle(target.id);
                        await logAdminActivity(
                          currentUser.uid,
                          currentUser.email,
                          'खबर हटाई गई',
                          target.title
                        );
                        flash('समाचार सफलतापूर्वक हटा दिया गया।');
                      }}
                      className="px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13px] font-bold"
                    >
                      हाँ, हटाएं
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. ADVANCED NEWS EDITOR (keyed by article ID so state always stays in sync!) */}
        {tab === 'editor' && (
          <AdminNewsEditor
            key={editingArticle?.id || 'new-article'}
            initialArticle={editingArticle}
            existingArticles={articles}
            categories={categories}
            reporters={reporters}
            mediaLibrary={media}
            onSave={handleSaveArticle}
            onSaveMediaItem={saveMediaItem}
            onCancel={() => {
              setEditingArticle(null);
              setTab('news');
            }}
          />
        )}

        {/* 4. BREAKING NEWS MANAGEMENT */}
        {tab === 'breaking' && (
          <div className="space-y-5 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Breaking News Ticker & Live Push Control
            </h1>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2.5 text-[14px] font-bold text-[#0D1B3E] dark:text-white">
                <input
                  type="checkbox"
                  checked={draftSettings.breakingEnabled}
                  onChange={async (e) => {
                    const next = {
                      ...draftSettings,
                      breakingEnabled: e.target.checked,
                    };
                    setDraftSettings(next);
                    await saveSiteSettings(next);
                    flash('ब्रेकिंग टिकर स्थिति अपडेट की गई।');
                  }}
                  className="w-4 h-4 accent-[#D90429]"
                />
                <span>ब्रेकिंग न्यूज़ टिकर चालू रखें</span>
              </label>

              <div className="flex items-center gap-3 text-[13px]">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  गति:
                </span>
                <select
                  value={draftSettings.tickerSpeed}
                  onChange={async (e) => {
                    const next = {
                      ...draftSettings,
                      tickerSpeed: e.target.value as 'slow' | 'normal' | 'fast',
                    };
                    setDraftSettings(next);
                    await saveSiteSettings(next);
                    flash('टिकर गति अपडेट हुई।');
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] dark:text-white"
                >
                  <option value="slow">धीमी</option>
                  <option value="normal">सामान्य</option>
                  <option value="fast">तेज़</option>
                </select>
                <input
                  type="color"
                  value={draftSettings.tickerColor}
                  onChange={async (e) => {
                    const next = {
                      ...draftSettings,
                      tickerColor: e.target.value,
                    };
                    setDraftSettings(next);
                    await saveSiteSettings(next);
                  }}
                  aria-label="टिकर रंग"
                  className="w-9 h-9 rounded cursor-pointer border"
                />
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newAlertHeadline.trim().length < 5) return;
                const alert: BreakingAlert = {
                  id: makeSafeId('brk'),
                  headline: newAlertHeadline.trim(),
                  category: newAlertCategory,
                  location: newAlertLocation.trim() || 'महासमुंद, छत्तीसगढ़',
                  priority: 1,
                  active: true,
                  timestamp: new Date().toISOString(),
                };
                await saveBreakingAlert(alert);
                setNewAlertHeadline('');
                flash('लाइव ब्रेकिंग न्यूज़ Firestore के माध्यम से सभी पाठकों तक प्रसारित की गई!');
              }}
              className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3"
            >
              <h2 className="text-[15px] font-bold text-[#0D1B3E] dark:text-white">
                नई ब्रेकिंग हेडलाइन जोड़ें और लाइव पुश भेजें
              </h2>
              <input
                type="text"
                required
                value={newAlertHeadline}
                onChange={(e) => setNewAlertHeadline(e.target.value)}
                placeholder="ब्रेकिंग हेडलाइन लिखें..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] dark:text-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={newAlertCategory}
                  onChange={(e) => setNewAlertCategory(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.nameHi}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newAlertLocation}
                  onChange={(e) => setNewAlertLocation(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white font-bold text-[13px]"
                >
                  लाइव प्रसारित करें
                </button>
              </div>
            </form>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-[14px] font-bold text-[#0D1B3E] dark:text-white">
                      {al.headline}
                    </p>
                    <p className="text-[12px] text-slate-500">
                      {al.location} · {al.category} ·{' '}
                      {al.active ? 'सक्रिय' : 'बंद'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void saveBreakingAlert({ ...al, active: !al.active })
                      }
                      className="px-2.5 py-1 rounded border text-[12px] font-bold"
                    >
                      {al.active ? 'रोकें' : 'चालू करें'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeBreakingAlert(al.id)}
                      className="p-1.5 text-[#D90429] hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. CATEGORIES MANAGEMENT */}
        {tab === 'categories' && (
          <div className="space-y-5 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Category & Subcategory Management
            </h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newCatHi.trim() || !newCatEn.trim()) return;
                const slug = newCatEn
                  .trim()
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, '-');
                await saveCategory({
                  id: slug,
                  slug,
                  nameHi: newCatHi.trim(),
                  nameEn: newCatEn.trim(),
                  subcategories: newCatSubs
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  order: categories.length + 1,
                  enabled: true,
                });
                setNewCatHi('');
                setNewCatEn('');
                setNewCatSubs('');
                flash('नई श्रेणी जोड़ी गई।');
              }}
              className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={newCatHi}
                onChange={(e) => setNewCatHi(e.target.value)}
                placeholder="हिंदी नाम (उदा. कृषि)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <input
                type="text"
                required
                value={newCatEn}
                onChange={(e) => setNewCatEn(e.target.value)}
                placeholder="English Slug (e.g. Agriculture)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <input
                type="text"
                value={newCatSubs}
                onChange={(e) => setNewCatSubs(e.target.value)}
                placeholder="उप-श्रेणियाँ (कॉमा से)"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#D90429] text-white font-bold text-[13px]"
              >
                श्रेणी जोड़ें
              </button>
            </form>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-[#0D1B3E] dark:text-white">
                      {cat.nameHi}{' '}
                      <span className="text-slate-400 font-normal">
                        ({cat.nameEn} · /{cat.slug})
                      </span>
                    </p>
                    <p className="text-[12px] text-slate-500 mt-0.5">
                      उप-श्रेणियाँ: {cat.subcategories.join(', ') || 'कोई नहीं'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void saveCategory({ ...cat, enabled: !cat.enabled })
                      }
                      className={`px-2.5 py-1 rounded text-[12px] font-bold ${
                        cat.enabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {cat.enabled ? 'सक्रिय' : 'अक्षम'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeCategory(cat.id)}
                      className="p-1.5 text-[#D90429]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. MEDIA LIBRARY */}
        {tab === 'media' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
                Media Library ({filteredMediaItems.length} / {media.length})
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={mediaQuery}
                    onChange={(e) => setMediaQuery(e.target.value)}
                    placeholder="मीडिया खोजें..."
                    className="h-9 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[13px] dark:text-white"
                  />
                </div>
                <select
                  value={mediaSourceFilter}
                  onChange={(e) =>
                    setMediaSourceFilter(
                      e.target.value as 'all' | 'uploaded' | 'external'
                    )
                  }
                  className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[12.5px] dark:text-white"
                >
                  <option value="all">सभी मीडिया</option>
                  <option value="uploaded">कंप्रेस्ड अपलोड्स</option>
                  <option value="external">स्टैटिक / HTTPS URLs</option>
                </select>
              </div>
            </div>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
              <input
                type="text"
                value={newMediaTitle}
                onChange={(e) => setNewMediaTitle(e.target.value)}
                placeholder="मीडिया शीर्षक / Alt Text"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <input
                type="text"
                value={newMediaUrl}
                onChange={(e) => setNewMediaUrl(e.target.value)}
                placeholder="सार्वजनिक HTTPS इमेज URL पेस्ट करें..."
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newMediaUrl.trim()) return;
                  await saveMediaItem({
                    id: makeSafeId('media'),
                    title: newMediaTitle.trim() || 'संपादकीय छवि',
                    url: newMediaUrl.trim(),
                    type: 'image',
                    altText: newMediaTitle.trim() || 'संपादकीय छवि',
                    uploadedAt: new Date().toISOString(),
                  });
                  setNewMediaTitle('');
                  setNewMediaUrl('');
                  flash('मीडिया URL लाइब्रेरी में जोड़ा गया।');
                }}
                className="px-4 py-2 rounded-lg bg-[#0D1B3E] text-white text-[13px] font-bold"
              >
                URL जोड़ें
              </button>
              <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D90429] text-white text-[13px] font-bold cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>फ़ाइल अपलोड (WebP)</span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImageFileUpload(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              सुझाव: अपलोड की गई छवियां स्वतः WebP (1200×675 लक्ष्य) में कंप्रेस होती हैं (Firestore सुरक्षा सीमा ≤ 220 KB)। प्रकाशित खबरों में उपयोग हो रही छवियाँ गलती से डिलीट होने से सुरक्षित रहती हैं।
            </p>

            {/* Media Metadata Editor Drawer */}
            {editingMedia && (
              <div className="bg-white dark:bg-[#1E293B] rounded-xl border-2 border-[#0D1B3E] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-extrabold text-[#0D1B3E] dark:text-white">
                    मीडिया विवरण संपादित करें
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingMedia(null)}
                    className="p-1 text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={editingMedia.title}
                    onChange={(e) =>
                      setEditingMedia({ ...editingMedia, title: e.target.value })
                    }
                    placeholder="शीर्षक"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                  />
                  <input
                    type="text"
                    value={editingMedia.altText || ''}
                    onChange={(e) =>
                      setEditingMedia({ ...editingMedia, altText: e.target.value })
                    }
                    placeholder="Alt Text"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                  />
                  <input
                    type="text"
                    value={editingMedia.credit || ''}
                    onChange={(e) =>
                      setEditingMedia({ ...editingMedia, credit: e.target.value })
                    }
                    placeholder="क्रेडिट"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await saveMediaItem(editingMedia);
                      setEditingMedia(null);
                      flash('मीडिया विवरण अपडेट किया गया।');
                    }}
                    className="px-4 py-1.5 rounded-lg bg-[#D90429] text-white text-[12.5px] font-bold"
                  >
                    सेव करें
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[12.5px] font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>नई इमेज से बदलें</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          void handleImageFileUpload(f, editingMedia);
                          setEditingMedia(null);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredMediaItems.map((m) => {
                const usedByPublished = articles.filter(
                  (a) =>
                    a.status === 'published' &&
                    (a.imageUrl === m.url || a.socialImageUrl === m.url)
                );
                return (
                  <div
                    key={m.id}
                    className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col"
                  >
                    <div className="relative">
                      <img
                        src={m.url}
                        alt={m.altText || m.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full aspect-[4/3] object-cover bg-slate-100 dark:bg-slate-800"
                      />
                      {usedByPublished.length > 0 && (
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#0D1B3E]/85 text-white text-[10px] font-bold">
                          {usedByPublished.length} लेख में उपयोग
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-white truncate">
                          {m.title}
                        </p>
                        {(m.width || m.sizeBytes) && (
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {m.width && m.height ? `${m.width}×${m.height}` : ''}
                            {m.width && m.sizeBytes ? ' · ' : ''}
                            {m.sizeBytes ? formatFileSize(m.sizeBytes) : ''}
                            {m.format ? ` · ${m.format.toUpperCase()}` : ''}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-end gap-1 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingMedia(m)}
                          title="विवरण एडिट / इमेज बदलें"
                          className="p-1 text-slate-500 hover:text-[#0D1B3E] dark:hover:text-white"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (usedByPublished.length > 0) {
                              flash(
                                `यह छवि ${usedByPublished.length} प्रकाशित लेख ("${usedByPublished[0].title.slice(
                                  0,
                                  40
                                )}...") में उपयोग हो रही है, इसलिए इसे नहीं हटाया जा सकता।`
                              );
                              return;
                            }
                            void removeMediaItem(m.id);
                            flash('मीडिया आइटम हटा दिया गया।');
                          }}
                          title="हटाएं"
                          className="text-[#D90429] p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 7. HOMEPAGE BUILDER */}
        {tab === 'homepage' && (
          <div className="space-y-5 max-w-3xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Homepage Layout Builder (बिना कोडिंग क्रम बदलें)
            </h1>
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
              {draftSettings.sectionOrder.map((secKey, idx) => {
                const isHidden = (draftSettings.hiddenSections || []).includes(
                  secKey
                );
                return (
                  <div
                    key={secKey}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-[14.5px] font-bold text-[#0D1B3E] dark:text-white">
                        {idx + 1}. {SECTION_LABELS[secKey] || secKey}
                      </p>
                      <p className="text-[12px] text-slate-500">
                        स्थिति: {isHidden ? 'छिपाया गया (Hidden)' : 'दिखाई दे रहा है (Visible)'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const arr = [...draftSettings.sectionOrder];
                          [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                          setDraftSettings({
                            ...draftSettings,
                            sectionOrder: arr,
                          });
                        }}
                        className="p-2 rounded border border-slate-300 dark:border-slate-600 disabled:opacity-30"
                        title="ऊपर ले जाएं"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftSettings.sectionOrder.length - 1}
                        onClick={() => {
                          const arr = [...draftSettings.sectionOrder];
                          [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                          setDraftSettings({
                            ...draftSettings,
                            sectionOrder: arr,
                          });
                        }}
                        className="p-2 rounded border border-slate-300 dark:border-slate-600 disabled:opacity-30"
                        title="नीचे ले जाएं"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const currentHidden = new Set(
                            draftSettings.hiddenSections || []
                          );
                          if (currentHidden.has(secKey))
                            currentHidden.delete(secKey);
                          else currentHidden.add(secKey);
                          setDraftSettings({
                            ...draftSettings,
                            hiddenSections: Array.from(currentHidden),
                          });
                        }}
                        className={`px-3 py-1.5 rounded text-[12px] font-bold ${
                          isHidden
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isHidden ? 'दिखाएं' : 'छिपाएं'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={async () => {
                await saveSiteSettings(draftSettings);
                flash('होमपेज लेआउट सफलतापूर्वक लाइव वेबसाइट पर लागू हो गया!');
              }}
              className="px-5 py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white font-bold text-[14px]"
            >
              लेआउट सेव और लाइव करें
            </button>
          </div>
        )}

        {/* 8. REPORTERS & AUTHORS */}
        {tab === 'reporters' && (
          <div className="space-y-5 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Reporters & Authors ({reporters.length})
            </h1>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newRepName.trim()) return;
                await saveReporter({
                  id: makeSafeId('rep'),
                  name: newRepName.trim(),
                  designation: newRepRole.trim(),
                  location: newRepLoc.trim(),
                  verified: true,
                  active: true,
                });
                setNewRepName('');
                flash('नए रिपोर्टर का प्रोफ़ाइल जोड़ा गया।');
              }}
              className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={newRepName}
                onChange={(e) => setNewRepName(e.target.value)}
                placeholder="रिपोर्टर का नाम"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <input
                type="text"
                value={newRepRole}
                onChange={(e) => setNewRepRole(e.target.value)}
                placeholder="पदनाम"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <input
                type="text"
                value={newRepLoc}
                onChange={(e) => setNewRepLoc(e.target.value)}
                placeholder="जिला / स्थान"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#D90429] text-white font-bold text-[13px]"
              >
                रिपोर्टर जोड़ें
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reporters.map((r) => {
                const count = articles.filter(
                  (a) => a.authorName === r.name
                ).length;
                return (
                  <div
                    key={r.id}
                    className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-extrabold text-[#0D1B3E] dark:text-white">
                        {r.name}{' '}
                        {r.verified && (
                          <span className="text-[11px] text-emerald-600 font-bold">
                            ✓ सत्यापित
                          </span>
                        )}
                      </p>
                      <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
                        {r.designation} · {r.location}
                      </p>
                      <p className="text-[11.5px] text-slate-500 mt-1 tabular-nums">
                        प्रकाशित लेख: {count}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void removeReporter(r.id)}
                      className="p-1.5 text-[#D90429]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 9. CONTACT INBOX, CITIZEN SUBMISSIONS & COMMENTS */}
        {tab === 'comments' && (
          <div className="space-y-6 max-w-4xl">
            {/* Real Firestore Contact Form Inbox */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
                  संपर्क फ़ॉर्म संदेश इनबॉक्स ({contactSubmissions.length})
                </h1>
                <button
                  type="button"
                  onClick={() => void refreshAdminMeta()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[12px] font-bold text-[#0D1B3E] dark:text-white hover:border-[#D90429]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>रिफ्रेश करें</span>
                </button>
              </div>
              <div className="mt-3 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
                {contactSubmissions.length === 0 ? (
                  <p className="p-5 text-[13.5px] text-slate-500">
                    अभी संपर्क फ़ॉर्म से कोई नया संदेश प्राप्त नहीं हुआ है।
                  </p>
                ) : (
                  contactSubmissions.map((msg) => (
                    <div key={msg.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-[12px]">
                          <span className="font-extrabold text-[#0D1B3E] dark:text-white">
                            {msg.name}
                          </span>
                          <a
                            href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`}
                            className="font-mono text-[#D90429] hover:underline"
                          >
                            {msg.email}
                          </a>
                          <span className="text-slate-400">
                            · {formatArticleDateShort(msg.createdAt)}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                            msg.status === 'new'
                              ? 'bg-red-100 text-[#D90429] dark:bg-red-950/60 dark:text-red-300'
                              : msg.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : msg.status === 'spam'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {msg.status}
                        </span>
                      </div>
                      <p className="font-bold text-[14px] text-[#0D1B3E] dark:text-white">
                        विषय: {msg.subject}
                      </p>
                      <p className="text-[13.5px] text-slate-600 dark:text-slate-300 whitespace-pre-line">
                        {msg.message}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {msg.status !== 'read' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const updated = await updateContactSubmissionStatus(msg, 'read');
                              setContactSubmissions((prev) =>
                                prev.map((item) => (item.id === msg.id ? updated : item))
                              );
                              flash('संदेश को पढ़ा गया (read) चिह्नित किया गया।');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[#0D1B3E] dark:text-white text-[12px] font-bold hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            पढ़ा गया (Read)
                          </button>
                        )}
                        {msg.status !== 'resolved' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const updated = await updateContactSubmissionStatus(msg, 'resolved');
                              setContactSubmissions((prev) =>
                                prev.map((item) => (item.id === msg.id ? updated : item))
                              );
                              flash('संदेश का निस्तारण (resolved) चिह्नित किया गया।');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-bold"
                          >
                            निस्तारित (Resolved)
                          </button>
                        )}
                        <a
                          href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.subject}`)}`}
                          className="px-3 py-1.5 rounded-lg bg-[#0D1B3E] text-white text-[12px] font-bold hover:bg-[#172B5E]"
                        >
                          ईमेल उत्तर दें
                        </a>
                        {msg.status !== 'spam' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const updated = await updateContactSubmissionStatus(msg, 'spam');
                              setContactSubmissions((prev) =>
                                prev.map((item) => (item.id === msg.id ? updated : item))
                              );
                              flash('संदेश को स्पैम चिह्नित किया गया।');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-amber-300 text-amber-700 dark:text-amber-300 text-[12px] font-bold"
                          >
                            स्पैम
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await removeContactSubmission(msg.id);
                            setContactSubmissions((prev) =>
                              prev.filter((item) => item.id !== msg.id)
                            );
                            flash('संपर्क संदेश हटाया गया।');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-red-200 text-[#D90429] text-[12px] font-bold hover:bg-red-50"
                        >
                          हटाएं
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h2 className="text-[20px] font-extrabold text-[#0D1B3E] dark:text-white">
                नागरिक पत्रकारिता एवं त्रुटि सुधार रिपोर्ट ({submissions.length})
              </h2>
              <div className="mt-3 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
                {submissions.length === 0 ? (
                  <p className="p-5 text-[13.5px] text-slate-500">
                    अभी कोई नागरिक रिपोर्ट प्राप्त नहीं हुई है।
                  </p>
                ) : (
                  submissions.map((sub) => (
                    <div key={sub.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[12px] font-bold text-[#D90429]">
                          {sub.type === 'correction' ? 'त्रुटि सुधार' : 'नागरिक समाचार'} · {sub.location} · {sub.submitterName}
                        </span>
                        <span className="text-[11.5px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          {sub.status}
                        </span>
                      </div>
                      <p className="font-bold text-[#0D1B3E] dark:text-white">
                        {sub.headline}
                      </p>
                      <p className="text-[13px] text-slate-600 dark:text-slate-300">
                        {sub.details}
                      </p>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateCitizenSubmission({
                              ...sub,
                              status: 'reviewed',
                            });
                            setEditingArticle({
                              id: makeSafeId('news'),
                              slug: '',
                              title: sub.headline,
                              subheadline: sub.details.slice(0, 200),
                              summary: sub.details.slice(0, 260),
                              content: [sub.details],
                              category: 'chhattisgarh',
                              location: sub.location || 'छत्तीसगढ़',
                              authorName: `${sub.submitterName} (नागरिक संवाददाता)`,
                              source: 'MediaMintNews Citizen Desk',
                              tags: ['नागरिक पत्रकारिता'],
                              status: 'draft',
                              isFeatured: false,
                              isBreaking: false,
                              isTrending: false,
                              isPinned: false,
                              isEditorPick: false,
                              isVideo: false,
                              views: 0,
                              readMinutes: 2,
                              publishedAt: new Date().toISOString(),
                            });
                            setTab('editor');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#0D1B3E] text-white text-[12px] font-bold"
                        >
                          एडिटर में ड्राफ्ट बनाएं
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await updateCitizenSubmission({
                              ...sub,
                              status: 'dismissed',
                            });
                            void refreshAdminMeta();
                          }}
                          className="px-3 py-1.5 rounded-lg border text-[12px] font-bold"
                        >
                          खारिज करें
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h2 className="text-[20px] font-extrabold text-[#0D1B3E] dark:text-white">
                पाठक टिप्पणियाँ मॉडरेशन ({comments.length})
              </h2>
              <div className="mt-3 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
                {comments.length === 0 ? (
                  <p className="p-5 text-[13.5px] text-slate-500">
                    अभी कोई टिप्पणी नहीं है।
                  </p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="text-[13px] font-bold text-[#0D1B3E] dark:text-white">
                          {c.authorName}{' '}
                          <span className="text-slate-400 font-normal">
                            ({c.status})
                          </span>
                        </p>
                        <p className="text-[13.5px] text-slate-600 dark:text-slate-300 mt-1">
                          {c.body}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void moderateComment({
                              ...c,
                              status:
                                c.status === 'approved'
                                  ? 'rejected'
                                  : 'approved',
                            })
                          }
                          className="px-2.5 py-1 rounded border text-[12px] font-bold"
                        >
                          {c.status === 'approved' ? 'अस्वीकृत करें' : 'स्वीकृत करें'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void removeComment(c.id)}
                          className="p-1.5 text-[#D90429]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 10. ADVERTISEMENT MANAGEMENT */}
        {tab === 'ads' && (
          <div className="space-y-5 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Advertisement Management ({ads.length})
            </h1>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong className="text-[#0D1B3E] dark:text-white">
                Google AdSense नीति अनुपालन:
              </strong>{' '}
              सार्वजनिक वेबसाइट पर सभी नकली/टेस्ट विज्ञापन (Test Ads) और डमी क्लिक्स पूरी तरह बंद कर दिए गए हैं। विज्ञापन स्लॉट तभी दिखेंगे जब आप नीचे कोई वास्तविक डायरेक्ट स्पॉन्सर अभियान सक्रिय करें या <strong>Settings &amp; Backup</strong> में अपना वास्तविक <code>ca-pub-XXXXXXXXXXXXXXXX</code> Google AdSense Publisher ID जोड़कर सक्षम करें।
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newAdAdvertiser.trim() || !newAdHeadline.trim()) return;
                await saveAdvertisement({
                  id: makeSafeId('ad'),
                  slot: newAdSlot,
                  advertiser: newAdAdvertiser.trim(),
                  headline: newAdHeadline.trim(),
                  active: true,
                  impressions: 0,
                  clicks: 0,
                  startDate: new Date().toISOString().slice(0, 10),
                });
                setNewAdAdvertiser('');
                setNewAdHeadline('');
                flash('नया विज्ञापन अभियान सक्रिय किया गया।');
              }}
              className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                required
                value={newAdAdvertiser}
                onChange={(e) => setNewAdAdvertiser(e.target.value)}
                placeholder="विज्ञापनदाता का नाम"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <input
                type="text"
                required
                value={newAdHeadline}
                onChange={(e) => setNewAdHeadline(e.target.value)}
                placeholder="विज्ञापन संदेश / शीर्षक"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              />
              <select
                value={newAdSlot}
                onChange={(e) => setNewAdSlot(e.target.value as AdSlot)}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
              >
                <option value="homepage">Homepage Banner</option>
                <option value="sidebar">Sidebar Card</option>
                <option value="header">Header Slot</option>
                <option value="in-article">In-Article</option>
                <option value="below-article">Below Article</option>
                <option value="footer">Footer Slot</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#D90429] text-white font-bold text-[13px]"
              >
                विज्ञापन जोड़ें
              </button>
            </form>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
              {ads.map((ad) => (
                <div
                  key={ad.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#D90429]">
                      Slot: {ad.slot} · {ad.advertiser}
                    </span>
                    <p className="font-bold text-[#0D1B3E] dark:text-white">
                      {ad.headline}
                    </p>
                    <p className="text-[12px] text-slate-500 tabular-nums">
                      इम्प्रेशन्स: {ad.impressions.toLocaleString('en-IN')} · क्लिक्स:{' '}
                      {ad.clicks.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void saveAdvertisement({ ...ad, active: !ad.active })
                      }
                      className={`px-3 py-1 rounded text-[12px] font-bold ${
                        ad.active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {ad.active ? 'सक्रिय' : 'रोका गया'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeAdvertisement(ad.id)}
                      className="p-1.5 text-[#D90429]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 11. REAL FIRESTORE ANALYTICS & SEO */}
        {tab === 'analytics' && (
          <div className="space-y-5 max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
                  Real Analytics, Traffic &amp; SEO Health
                </h1>
                <p className="text-[12.5px] text-slate-500 mt-0.5">
                  Firestore आधारित वास्तविक पेज व्यू ट्रैकिंग (बॉट-फ़िल्टर्ड, सत्र-डीडुप्लीकेटेड, एडमिन प्रीव्यू बाहर)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={analyticsLoading}
                  onClick={() => void loadRealAnalytics(analyticsRange, true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] text-[12.5px] font-bold text-[#0D1B3E] dark:text-white hover:border-[#D90429] disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${analyticsLoading ? 'animate-spin' : ''}`}
                  />
                  <span>रीफ़्रेश</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadLiveSitemap}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[12.5px] font-bold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>लाइव sitemap.xml</span>
                </button>
              </div>
            </div>

            {/* Date Range Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['today', 'आज (Today)'],
                    ['yesterday', 'कल (Yesterday)'],
                    ['7d', 'पिछले 7 दिन'],
                    ['30d', 'पिछले 30 दिन'],
                    ['all', 'सभी समय'],
                  ] as Array<[AnalyticsDateRange, string]>
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setAnalyticsRange(value)}
                    className={`px-3 py-1.5 rounded-lg text-[12.5px] font-bold transition-colors ${
                      analyticsRange === value
                        ? 'bg-[#D90429] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {analyticsSummary && (
                <span className="text-[11.5px] text-slate-500 tabular-nums">
                  लोड किए गए सत्यापित इवेंट्स: {analyticsSummary.eventCountLoaded.toLocaleString('en-IN')}
                </span>
              )}
            </div>

            {/* Loading / Error State */}
            {analyticsLoading && !analyticsSummary && (
              <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-8 text-center text-[13.5px] text-slate-500">
                Firestore से सत्यापित व्यू इवेंट्स लोड हो रहे हैं...
              </div>
            )}

            {analyticsSummary?.quotaFallback && analyticsSummary.quotaMessage && (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 space-y-2.5">
                <div className="flex items-start gap-2 text-[13px] text-amber-950 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{analyticsSummary.quotaMessage}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <a
                    href={FIRESTORE_QUOTA_UPGRADE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[12px] font-bold transition-colors"
                  >
                    <span>Firebase Console कोटा / अपग्रेड देखें</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={FIRESTORE_PRICING_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-[12px] font-bold"
                  >
                    <span>Spark Free Tier सीमाएँ देखें</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => void loadRealAnalytics(analyticsRange, true)}
                    className="px-3 py-1.5 rounded-lg bg-[#D90429] text-white text-[12px] font-bold"
                  >
                    पुनः प्रयास करें
                  </button>
                </div>
              </div>
            )}

            {analyticsError && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2 text-[13px] text-red-800 dark:text-red-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{analyticsError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void loadRealAnalytics(analyticsRange, true)}
                  className="px-3 py-1.5 rounded-lg bg-[#D90429] text-white text-[12px] font-bold"
                >
                  पुनः प्रयास करें
                </button>
              </div>
            )}

            {/* Real KPI Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
              {[
                {
                  label: 'कुल सत्यापित व्यूज़ (Verified)',
                  val: (
                    analyticsSummary?.totalVerifiedViews ?? totalVerifiedViews
                  ).toLocaleString('en-IN'),
                  sub: `चयनित रेंज (${analyticsRange}): ${(analyticsSummary?.rangeVerifiedViews ?? 0).toLocaleString('en-IN')}`,
                  accent: 'text-[#D90429]',
                },
                {
                  label: 'अनुमानित यूनिक विज़िटर्स',
                  val: (
                    analyticsSummary?.estimatedUniqueVisitors ?? 0
                  ).toLocaleString('en-IN'),
                  sub: 'सत्र-आधारित (बिना PII/IP)',
                  accent: 'text-emerald-600 dark:text-emerald-400',
                },
                {
                  label: 'आज के व्यूज़ (Today)',
                  val: (analyticsSummary?.todayViews ?? 0).toLocaleString('en-IN'),
                  sub: `कल (Yesterday): ${(analyticsSummary?.yesterdayViews ?? 0).toLocaleString('en-IN')}`,
                  accent: 'text-[#0D1B3E] dark:text-white',
                },
                {
                  label: 'पिछले 7 / 30 दिन',
                  val: `${(analyticsSummary?.last7DaysViews ?? 0).toLocaleString('en-IN')} / ${(analyticsSummary?.last30DaysViews ?? 0).toLocaleString('en-IN')}`,
                  sub: `कुल प्रकाशित लेख: ${publishedCount.toLocaleString('en-IN')}`,
                  accent: 'text-[#1D3E8A] dark:text-sky-400',
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs"
                >
                  <p className="text-[12px] font-bold text-slate-500">
                    {card.label}
                  </p>
                  <p className={`text-[24px] font-extrabold mt-1 tabular-nums ${card.accent}`}>
                    {card.val}
                  </p>
                  <p className="text-[11.5px] text-slate-500 mt-1">{card.sub}</p>
                </div>
              ))}
            </div>

            {/* Separation Notice: Verified vs Legacy Views */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-[12.5px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>पारदर्शी व्यू रिपोर्टिंग:</strong> ऊपर दिखाए गए आंकड़े केवल वास्तविक सत्यापित रीडर इवेंट्स (<code>articleViewEvents</code> + <code>verifiedViews</code>) से आते हैं। पुराने/सीडेड कैटलॉग व्यूज़ (कुल{' '}
                <strong className="tabular-nums">
                  {totalLegacyViews.toLocaleString('en-IN')}
                </strong>
                ) को जानबूझकर अलग रखा गया है।
              </span>
            </div>

            {/* 14-Day Daily Verified Trend */}
            {analyticsSummary && (
              <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
                <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white">
                  पिछले 14 दिनों का सत्यापित ट्रैफ़िक ट्रेंड (Daily Verified Views)
                </h2>
                {analyticsSummary.dailyTrend.every((d) => d.views === 0) ? (
                  <p className="text-[13px] text-slate-500 py-3">
                    अभी पिछले 14 दिनों में कोई सत्यापित लाइव पेज व्यू दर्ज नहीं हुआ है। जैसे ही पाठक सार्वजनिक वेबसाइट पर प्रकाशित खबरें खोलेंगे, यहाँ वास्तविक दैनिक आंकड़े दिखने लगेंगे।
                  </p>
                ) : (
                  <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5 items-end h-32 pt-2">
                    {(() => {
                      const maxVal = Math.max(
                        1,
                        ...analyticsSummary.dailyTrend.map((d) => d.views)
                      );
                      return analyticsSummary.dailyTrend.map((pt) => {
                        const heightPct =
                          pt.views > 0
                            ? Math.max(12, Math.round((pt.views / maxVal) * 100))
                            : 4;
                        return (
                          <div
                            key={pt.dateKey}
                            className="flex flex-col items-center justify-end h-full gap-1"
                            title={`${pt.dateKey}: ${pt.views} व्यूज़ (${pt.estimatedUniqueVisitors} अनुमानित विज़िटर्स)`}
                          >
                            <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                              {pt.views > 0 ? pt.views : ''}
                            </span>
                            <div
                              className={`w-full rounded-t ${
                                pt.views > 0
                                  ? 'bg-[#D90429]'
                                  : 'bg-slate-200 dark:bg-slate-700'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                            <span className="text-[9.5px] text-slate-400 tabular-nums">
                              {pt.dateKey.slice(5)}
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            )}

            {/* Most Viewed & Least Viewed Articles */}
            {analyticsSummary && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
                  <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white">
                    सर्वाधिक पढ़े गए लेख (Most Viewed — Verified)
                  </h2>
                  {analyticsSummary.mostViewed.length === 0 ? (
                    <p className="text-[13px] text-slate-500">कोई प्रकाशित लेख उपलब्ध नहीं।</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                      {analyticsSummary.mostViewed.slice(0, 8).map((row) => {
                        const rowSlug = getCanonicalArticleSlug(row.article);
                        return (
                          <div
                            key={row.article.id}
                            className="py-2 flex items-center justify-between gap-2 text-[12.5px]"
                          >
                            <div className="min-w-0">
                              <a
                                href={`/news/${encodeURIComponent(rowSlug)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-[#0D1B3E] dark:text-white hover:text-[#D90429] line-clamp-1"
                              >
                                {row.article.title}
                              </a>
                              <span className="text-[11px] font-mono text-slate-400 block truncate">
                                /news/{rowSlug}
                              </span>
                            </div>
                            <span className="font-extrabold text-[#D90429] tabular-nums shrink-0">
                              {row.rangeViews.toLocaleString('en-IN')} ({row.verifiedViews.toLocaleString('en-IN')} कुल)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
                  <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white">
                    सबसे कम पढ़े गए लेख (Least Viewed — Published)
                  </h2>
                  {analyticsSummary.leastViewed.length === 0 ? (
                    <p className="text-[13px] text-slate-500">कोई प्रकाशित लेख उपलब्ध नहीं।</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                      {analyticsSummary.leastViewed.slice(0, 8).map((row) => {
                        const rowSlug = getCanonicalArticleSlug(row.article);
                        return (
                          <div
                            key={row.article.id}
                            className="py-2 flex items-center justify-between gap-2 text-[12.5px]"
                          >
                            <div className="min-w-0">
                              <a
                                href={`/news/${encodeURIComponent(rowSlug)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-[#0D1B3E] dark:text-white hover:text-[#D90429] line-clamp-1"
                              >
                                {row.article.title}
                              </a>
                              <span className="text-[11px] text-slate-400 block truncate">
                                {row.article.category} · {formatArticleDateShort(row.article.publishedAt)}
                              </span>
                            </div>
                            <span className="font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                              {row.verifiedViews.toLocaleString('en-IN')} व्यू
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Category Verified Views Breakdown */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
              <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white">
                श्रेणीवार सत्यापित व्यूज़ (Views by Category)
              </h2>
              {(analyticsSummary?.byCategory || []).length === 0 ? (
                <p className="text-[13px] text-slate-500">
                  {analyticsLoading
                    ? 'श्रेणीवार डेटा लोड हो रहा है...'
                    : 'अभी किसी श्रेणी में डेटा उपलब्ध नहीं है।'}
                </p>
              ) : (
                (() => {
                  const rows = analyticsSummary?.byCategory || [];
                  const totalCatRange = rows.reduce((s, r) => s + r.rangeViews, 0);
                  return rows.slice(0, 12).map((row) => {
                    const pct =
                      totalCatRange > 0
                        ? Math.min(100, Math.round((row.rangeViews / totalCatRange) * 100))
                        : 0;
                    return (
                      <div key={row.slug} className="space-y-1">
                        <div className="flex justify-between text-[13px] font-semibold gap-2">
                          <span className="text-[#0D1B3E] dark:text-white">
                            {row.nameHi}{' '}
                            <span className="text-[11px] font-normal text-slate-400">
                              ({row.articleCount} प्रकाशित लेख)
                            </span>
                          </span>
                          <span className="tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                            {row.rangeViews.toLocaleString('en-IN')} रेंज ·{' '}
                            {row.verifiedViews.toLocaleString('en-IN')} कुल ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-[#D90429] rounded-full"
                            style={{
                              width: `${Math.max(pct, row.rangeViews > 0 ? 4 : 0)}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  });
                })()
              )}
            </div>

            {/* Firebase Free Tier Storage & Daily Quota Health Monitor */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-2">
                    <Database className="w-4 h-4 text-[#D90429]" />
                    <span>Firebase Free Tier स्टोरेज एवं दैनिक क्षमता मॉनिटर</span>
                  </h2>
                  <p className="text-[12px] text-slate-500 mt-0.5">
                    लोड किए गए सभी Firestore दस्तावेज़ों का अनुमानित आकार (1 GiB / 1,024 MB फ्री प्लान सीमा के सापेक्ष)
                  </p>
                </div>
                <a
                  href={FIRESTORE_QUOTA_UPGRADE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] font-bold text-[#D90429] hover:underline"
                >
                  <span>Firebase Console में लाइव कोटा देखें</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-[12.5px]">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 block text-[11px]">अनुमानित उपयोग (Used)</span>
                  <strong className="text-[18px] text-[#0D1B3E] dark:text-white tabular-nums">
                    {storageEstimate.totalMB.toFixed(2)} MB
                  </strong>
                  <span className="text-[11px] text-slate-500 block">
                    कुल 1,024 MB में से ({storageEstimate.percentUsed}%)
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60">
                  <span className="text-emerald-800 dark:text-emerald-300 block text-[11px]">
                    शेष फ्री स्टोरेज (Remaining)
                  </span>
                  <strong className="text-[18px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {storageEstimate.remainingMB.toFixed(2)} MB
                  </strong>
                  <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 block">
                    {(100 - storageEstimate.percentUsed).toFixed(1)}% खाली
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 block text-[11px]">डेटा विभाजन (Breakdown)</span>
                  <strong className="text-[13px] text-[#0D1B3E] dark:text-white block mt-0.5 tabular-nums">
                    लेख: {storageEstimate.breakdown.articlesMB} MB ({storageEstimate.articleCount})
                  </strong>
                  <span className="text-[11px] text-slate-500 block tabular-nums">
                    मीडिया: {storageEstimate.breakdown.mediaMB} MB · इनलाइन इमेज लेख: {storageEstimate.inlineImageArticles}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <span className="text-slate-500 block text-[11px]">फ्री प्लान सुरक्षित पोस्ट सीमा</span>
                  <strong className="text-[16px] text-[#D90429] block mt-0.5">
                    5–15 लेख / दिन
                  </strong>
                  <span className="text-[11px] text-slate-500 block">
                    AdSense व 50k रीड्स/दिन के लिए आदर्श
                  </span>
                </div>
              </div>

              <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full"
                  style={{ width: `${Math.max(1.5, storageEstimate.percentUsed)}%` }}
                />
              </div>
              <p className="text-[11.5px] text-slate-500">
                <strong>कोटा टिप:</strong> फ्री प्लान में मुख्य सीमा स्टोरेज (1 GiB) नहीं बल्कि दैनिक रीड्स (50,000 reads/day) है। अब वेबसाइट में IndexedDB पर्सिस्टेंट कैश और पब्लिक 15-मिनट कैश सक्रिय है, जिससे बार-बार पेज लोड करने पर रीड्स ~90% कम हो गए हैं।
              </p>
            </div>

            {/* URL Slug Audit & Migration Utility */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#D90429]" />
                  <span>SEO URL Slug स्वास्थ्य एवं माइग्रेशन</span>
                </h2>
                <p className="text-[12.5px] text-slate-600 dark:text-slate-300">
                  कुल {articles.length} लेखों में से{' '}
                  <strong>{articles.length - articlesNeedingSlugUpgrade.length}</strong> लेखों में
                  सही SEO-friendly slug है, और{' '}
                  <strong>{articlesNeedingSlugUpgrade.length}</strong> लेखों में अभी अधूरा या
                  News-ID जैसा slug है। माइग्रेशन बिना किसी डॉक्यूमेंट ID या डेटा को हटाए सभी के
                  लिए यूनिक English slug सहेजता है।
                </p>
              </div>
              <button
                type="button"
                disabled={migratingSlugs || articlesNeedingSlugUpgrade.length === 0}
                onClick={() => void handleMigrateSlugs()}
                className="px-4 py-2.5 rounded-xl bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[13px] font-bold transition-colors disabled:opacity-50"
              >
                {migratingSlugs
                  ? 'Slugs अपडेट हो रहे हैं...'
                  : articlesNeedingSlugUpgrade.length === 0
                  ? 'सभी Slugs अद्यतित हैं ✓'
                  : `${articlesNeedingSlugUpgrade.length} Slugs माइग्रेट करें`}
              </button>
            </div>
          </div>
        )}

        {/* 12. AI NEWS ASSISTANT DESK */}
        {tab === 'ai' && (
          <div className="space-y-5 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#D90429]" />
              <span>MediaMintNews AI संपादकीय सहायक</span>
            </h1>
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
              {!isAiAssistantConfigured() && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[13px] text-amber-900 dark:text-amber-200 leading-relaxed">
                  {getAiUnavailableNotice()}
                </div>
              )}
              <textarea
                rows={6}
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="अपनी कच्ची समाचार रिपोर्ट, प्रेस विज्ञप्ति या अनुच्छेद यहाँ पेस्ट करें..."
                className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[14px] dark:text-white"
              />
              <div className="flex flex-wrap gap-2.5">
                {(
                  [
                    ['headlines', '5 हिंदी हेडलाइन बनाएं'],
                    ['proofread', 'व्याकरण एवं हिंदी सुधारें'],
                    ['summary', 'संक्षिप्त सारांश लिखें'],
                    ['seo', 'SEO कीवर्ड व मेटा बनाएं'],
                    ['translate', 'हिंदी ↔ अंग्रेज़ी अनुवाद'],
                  ] as const
                ).map(([task, label]) => (
                  <button
                    key={task}
                    type="button"
                    disabled={aiLoading || !aiInput.trim()}
                    onClick={async () => {
                      setAiLoading(true);
                      setAiOutput('');
                      try {
                        const data = await requestAiAssist({
                          task,
                          text: aiInput,
                        });
                        setAiOutput(
                          data.ok
                            ? typeof data.result === 'string'
                              ? data.result
                              : JSON.stringify(data.result, null, 2)
                            : data.error || getAiUnavailableNotice()
                        );
                      } finally {
                        setAiLoading(false);
                      }
                    }}
                    className="px-4 py-2 rounded-lg bg-[#0D1B3E] hover:bg-[#D90429] text-white text-[13px] font-bold transition-colors disabled:opacity-50"
                  >
                    {label}
                  </button>
                ))}
              </div>
              {aiLoading && (
                <p className="text-[13px] text-slate-500">
                  AI संपादकीय विश्लेषण तैयार हो रहा है...
                </p>
              )}
              {aiOutput && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 whitespace-pre-wrap text-[14px] leading-relaxed dark:text-slate-100">
                  {aiOutput}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 13. SINGLE-OWNER SECURITY LOCK & USERS */}
        {tab === 'security' && (
          <div className="space-y-6 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              सख्त एकल-एडमिन सुरक्षा लॉक (Single-Owner Security)
            </h1>

            <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-900 p-5 space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-extrabold text-[15px]">
                <Lock className="w-5 h-5" />
                <span>अधिकतम सुरक्षा मोड सक्रिय — केवल एकमात्र सत्यापित सुपर एडमिन</span>
              </div>
              <p className="text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed">
                Firebase Authentication और सर्वर-साइड Cloud Firestore Security Rules दोनों स्तरों पर यह पोर्टल सख्ती से केवल{' '}
                <strong>{SUPER_ADMIN_EMAIL}</strong> (Verified Email) के लिए लॉक किया गया है। कोई अन्य ईमेल या अनधिकृत स्क्रिप्ट Admin Panel में प्रवेश या डेटाबेस में बदलाव नहीं कर सकती।
              </p>
            </div>

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[#0D1B3E] dark:text-white">
                  Authorized Account:{' '}
                  <span className="font-mono">{currentUser.email || SUPER_ADMIN_EMAIL}</span>
                </p>
                <p className="text-[12px] text-emerald-600 font-semibold">
                  Role: Super Admin (सत्यापित एकमात्र स्वामी · सक्रिय सत्र)
                </p>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                {currentUser.uid}
              </span>
            </div>

            {/* Standalone Email & Password Admin Login Setup */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#D90429]" />
                    <span>स्टैंडअलोन ईमेल व पासवर्ड लॉगिन सेटअप (Direct /admin/login Access)</span>
                  </h2>
                  <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-1">
                    इस सुविधा से आप किसी भी ब्राउज़र या नए टैब में सीधे{' '}
                    <span className="font-mono font-bold">mediamintnews.com/admin/login</span> खोलकर ईमेल + पासवर्ड से लॉगिन कर सकते हैं (AI Studio के बिना भी)।
                  </p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-bold ${
                    passwordLinked
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {passwordLinked ? 'पासवर्ड लिंक सक्रिय ✓' : 'पासवर्ड अभी सेट नहीं है'}
                </span>
              </div>

              {passwordFeedback && (
                <div
                  role="status"
                  className={`p-3 rounded-lg text-[12.5px] font-semibold border ${
                    passwordFeedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                      : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-[#D90429] dark:text-red-300'
                  }`}
                >
                  {passwordFeedback.text}
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPasswordFeedback(null);
                  if (newAdminPassword.length < 8) {
                    setPasswordFeedback({
                      type: 'error',
                      text: 'कृपया कम से कम 8 अक्षरों का मजबूत पासवर्ड दर्ज करें।',
                    });
                    return;
                  }
                  if (newAdminPassword !== confirmAdminPassword) {
                    setPasswordFeedback({
                      type: 'error',
                      text: 'दोनों पासवर्ड मेल नहीं खा रहे हैं। कृपया पुनः जांचें।',
                    });
                    return;
                  }
                  setPasswordSaving(true);
                  try {
                    const mode = await linkOrUpdateAdminPassword(newAdminPassword);
                    setPasswordLinked(true);
                    setNewAdminPassword('');
                    setConfirmAdminPassword('');
                    setPasswordFeedback({
                      type: 'success',
                      text:
                        mode === 'linked'
                          ? `बधाई हो! ${currentUser.email || SUPER_ADMIN_EMAIL} के साथ पासवर्ड लॉगिन लिंक हो गया है। अब आप किसी भी ब्राउज़र में /admin/login से लॉगिन कर सकते हैं।`
                          : 'एडमिन पासवर्ड सफलतापूर्वक अपडेट हो गया है।',
                    });
                    flash('स्टैंडअलोन एडमिन पासवर्ड सुरक्षित रूप से सहेजा गया।');
                  } catch (err) {
                    setPasswordFeedback({
                      type: 'error',
                      text:
                        err instanceof Error
                          ? err.message
                          : 'पासवर्ड सेट करने में त्रुटि हुई। कृपया Firebase Console में Email/Password साइन-इन सक्षम करें।',
                    });
                  } finally {
                    setPasswordSaving(false);
                  }
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                <div>
                  <label
                    htmlFor="admin-new-password"
                    className="block text-[12px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1"
                  >
                    नया एडमिन पासवर्ड (कम से कम 8 अक्षर)
                  </label>
                  <input
                    id="admin-new-password"
                    type="password"
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="मजबूत पासवर्ड दर्ज करें"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[13px] text-[#0D1B3E] dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-[12px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1"
                  >
                    पासवर्ड की पुष्टि करें (Confirm Password)
                  </label>
                  <input
                    id="admin-confirm-password"
                    type="password"
                    value={confirmAdminPassword}
                    onChange={(e) => setConfirmAdminPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="पासवर्ड दोबारा दर्ज करें"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[13px] text-[#0D1B3E] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={passwordSaving}
                    className="px-4 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] disabled:opacity-60 text-white text-[13px] font-bold transition-colors"
                  >
                    {passwordSaving
                      ? 'सहेजा जा रहा है...'
                      : passwordLinked
                      ? 'एडमिन पासवर्ड बदलें (Update Password)'
                      : 'एडमिन पासवर्ड सेट करें (Enable Password Login)'}
                  </button>
                  <a
                    href={FIREBASE_AUTH_PROVIDERS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-bold text-[#0D1B3E] dark:text-sky-300 hover:underline"
                  >
                    <span>Firebase Sign-in Providers</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <a
                    href={FIREBASE_AUTH_SETTINGS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-bold text-[#0D1B3E] dark:text-sky-300 hover:underline"
                  >
                    <span>Authorized Domains (mediamintnews.com)</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </form>
            </div>

            {/* Newsletter Subscribers Management */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <h2 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white mb-3 flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#D90429]" />
                <span>न्यूज़लेटर सब्सक्राइबर ({newsletterSubscribers.length})</span>
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-700 text-[13px]">
                {newsletterSubscribers.length === 0 ? (
                  <p className="py-3 text-slate-500">
                    अभी कोई न्यूज़लेटर सब्सक्राइबर दर्ज नहीं है।
                  </p>
                ) : (
                  newsletterSubscribers.map((sub) => (
                    <div
                      key={sub.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0D1B3E] dark:text-white font-mono text-[12.5px] truncate">
                          {sub.email}
                        </p>
                        <p className="text-[11.5px] text-slate-500">
                          स्रोत: {sub.source || 'homepage'} · तिथि:{' '}
                          {formatArticleDateShort(sub.createdAt)} · स्थिति:{' '}
                          {sub.status}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeNewsletterSubscriber(sub.id);
                          setNewsletterSubscribers((prev) =>
                            prev.filter((item) => item.id !== sub.id)
                          );
                          flash('सब्सक्राइबर हटाया गया।');
                        }}
                        title="हटाएं"
                        className="p-1.5 rounded hover:bg-red-100 text-[#D90429]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Registered Readers Summary */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <h2 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D90429]" />
                <span>पंजीकृत पाठक ({users.length})</span>
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-700 text-[13px]">
                {users.length === 0 ? (
                  <p className="py-3 text-slate-500">अभी कोई पाठक पंजीकृत नहीं है।</p>
                ) : (
                  users.map((u) => (
                    <div
                      key={u.uid}
                      className="py-2.5 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-bold text-[#0D1B3E] dark:text-white">
                          {u.displayName}
                        </p>
                        <p className="text-[11.5px] text-slate-500">
                          {u.email} · बुकमार्क्स: {u.bookmarks?.length || 0} · न्यूज़लेटर:{' '}
                          {u.newsletterSubscribed ? 'हाँ' : 'नहीं'}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* 14. WEBSITE SETTINGS & BACKUP */}
        {tab === 'settings' && (
          <div className="space-y-5 max-w-3xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Website Settings, Trust Info, Analytics & Backup
            </h1>
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    वेबसाइट नाम
                  </label>
                  <input
                    type="text"
                    value={draftSettings.siteName}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        siteName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    टैगलाइन
                  </label>
                  <input
                    type="text"
                    value={draftSettings.tagline}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        tagline: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    डिफ़ॉल्ट स्थान
                  </label>
                  <input
                    type="text"
                    value={draftSettings.defaultLocation}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        defaultLocation: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    संपर्क ईमेल
                  </label>
                  <input
                    type="email"
                    value={draftSettings.contactEmail}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        contactEmail: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    प्रधान संपादक (Editor Name)
                  </label>
                  <input
                    type="text"
                    value={draftSettings.editorName || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        editorName: e.target.value,
                      })
                    }
                    placeholder="उदा. प्रांजल चंद्राकर"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    कार्यालय पता (Office Address)
                  </label>
                  <input
                    type="text"
                    value={draftSettings.officeAddress || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        officeAddress: e.target.value,
                      })
                    }
                    placeholder="महासमुंद / रायपुर, छत्तीसगढ़"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    शिकायत निवारण अधिकारी (Grievance Officer)
                  </label>
                  <input
                    type="text"
                    value={draftSettings.grievanceOfficer || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        grievanceOfficer: e.target.value,
                      })
                    }
                    placeholder="संपादकीय शिकायत प्रकोष्ठ"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    शिकायत निवारण ईमेल (Grievance Email)
                  </label>
                  <input
                    type="email"
                    value={draftSettings.grievanceEmail || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        grievanceEmail: e.target.value,
                      })
                    }
                    placeholder={draftSettings.contactEmail}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    Google Analytics 4 ID (वैकल्पिक, उदा. G-XXXXXXXXXX)
                  </label>
                  <input
                    type="text"
                    value={draftSettings.gaMeasurementId || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        gaMeasurementId: e.target.value,
                      })
                    }
                    placeholder="G-XXXXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] font-mono dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    Google Search Console Verification Code
                  </label>
                  <input
                    type="text"
                    value={draftSettings.gscVerificationCode || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        gscVerificationCode: e.target.value,
                      })
                    }
                    placeholder="google-site-verification content token"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] font-mono dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold mb-1">
                    Google AdSense Publisher ID (स्वीकृत होने के बाद ही भरें)
                  </label>
                  <input
                    type="text"
                    value={draftSettings.adsensePublisherId || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        adsensePublisherId: e.target.value.trim(),
                      })
                    }
                    placeholder="ca-pub-XXXXXXXXXXXXXXXX"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13.5px] font-mono dark:text-white"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Google AdSense से वास्तविक ID मिलने के बाद इसे यहाँ जोड़ें और <code>public/ads.txt</code> में भी वही Publisher ID जोड़ें।
                  </p>
                </div>
                <div className="flex items-center">
                  <label className="flex items-center gap-2.5 text-[13.5px] font-semibold">
                    <input
                      type="checkbox"
                      checked={Boolean(draftSettings.adsenseEnabled)}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          adsenseEnabled: e.target.checked,
                        })
                      }
                      className="accent-[#D90429] w-4 h-4"
                    />
                    <span>Google AdSense विज्ञापन स्क्रिप्ट सक्षम करें (केवल पाठक सहमति के बाद लोड होगी)</span>
                  </label>
                </div>
              </div>

              {/* Bullion Desk Quick Update (Zero Paid API, 0 Extra Firestore Reads) */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
                <div>
                  <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white">
                    सोना-चांदी भाव अपडेट (Bullion Desk — बिना किसी बाहरी API के)
                  </h2>
                  <p className="text-[12px] text-slate-500">
                    यहाँ आज का सत्यापित भाव भरकर &ldquo;सेटिंग्स सेव करें&rdquo; दबाने पर होमपेज के सोना-चांदी सेक्शन में तुरंत अपडेट दिखेगा (0 अतिरिक्त Firestore रीड्स)।
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold mb-1">शहर / सर्राफा बाज़ार</label>
                    <input
                      type="text"
                      value={draftSettings.bullionRates?.city || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          bullionRates: {
                            ...draftSettings.bullionRates,
                            city: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="रायपुर / छत्तीसगढ़ सर्राफा"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">24K सोना (₹ प्रति 10 ग्राम)</label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={draftSettings.bullionRates?.gold24k || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          bullionRates: {
                            ...draftSettings.bullionRates,
                            gold24k: Number(e.target.value) || undefined,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="उदा. 82500"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">22K सोना (₹ प्रति 10 ग्राम)</label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={draftSettings.bullionRates?.gold22k || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          bullionRates: {
                            ...draftSettings.bullionRates,
                            gold22k: Number(e.target.value) || undefined,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="उदा. 75600"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">18K सोना (₹ प्रति 10 ग्राम)</label>
                    <input
                      type="number"
                      min={0}
                      max={500000}
                      value={draftSettings.bullionRates?.gold18k || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          bullionRates: {
                            ...draftSettings.bullionRates,
                            gold18k: Number(e.target.value) || undefined,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="उदा. 61900"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">चांदी (₹ प्रति 1 किलोग्राम)</label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      value={draftSettings.bullionRates?.silver1kg || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          bullionRates: {
                            ...draftSettings.bullionRates,
                            silver1kg: Number(e.target.value) || undefined,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="उदा. 96500"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">स्रोत नोट (Source)</label>
                    <input
                      type="text"
                      value={draftSettings.bullionRates?.sourceNote || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          bullionRates: {
                            ...draftSettings.bullionRates,
                            sourceNote: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="IBJA / रायपुर सर्राफा संदर्भ"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-bold mb-1">दैनिक बाज़ार टिप्पणी (वैकल्पिक)</label>
                  <input
                    type="text"
                    value={draftSettings.bullionRates?.changeNote || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        bullionRates: {
                          ...draftSettings.bullionRates,
                          changeNote: e.target.value,
                          updatedAt: new Date().toISOString(),
                        },
                      })
                    }
                    placeholder="उदा. स्थानीय टैक्स (3% GST) एवं मेकिंग चार्ज अलग से लागू।"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                  />
                </div>
              </div>

              {/* Live Cricket Scoreboard Quick Control (Zero Paid API, 0 Extra Firestore Reads) */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white">
                      लाइव क्रिकेट स्कोरकार्ड पिन (Live Cricket Desk — बिना किसी बाहरी API के)
                    </h2>
                    <p className="text-[12px] text-slate-500">
                      भारत मैच या IPL के दौरान यहाँ स्कोर अपडेट कर होमपेज क्रिकेट डेस्क पर लाइव दिखाएं।
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[12.5px] font-bold">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(draftSettings.liveCricket?.active)}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            liveCricket: {
                              ...draftSettings.liveCricket,
                              active: e.target.checked,
                              updatedAt: new Date().toISOString(),
                            },
                          })
                        }
                        className="accent-[#D90429] w-4 h-4"
                      />
                      <span>स्कोरकार्ड दिखाएं</span>
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(draftSettings.liveCricket?.isLive)}
                        onChange={(e) =>
                          setDraftSettings({
                            ...draftSettings,
                            liveCricket: {
                              ...draftSettings.liveCricket,
                              isLive: e.target.checked,
                              updatedAt: new Date().toISOString(),
                            },
                          })
                        }
                        className="accent-[#D90429] w-4 h-4"
                      />
                      <span>LIVE बैज</span>
                    </label>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-bold mb-1">सीरीज़ / टूर्नामेंट</label>
                    <input
                      type="text"
                      value={draftSettings.liveCricket?.series || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          liveCricket: {
                            ...draftSettings.liveCricket,
                            series: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="उदा. भारत बनाम ऑस्ट्रेलिया वनडे सीरीज़"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">मैच शीर्षक / मैदान</label>
                    <input
                      type="text"
                      value={draftSettings.liveCricket?.matchTitle || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          liveCricket: {
                            ...draftSettings.liveCricket,
                            matchTitle: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="उदा. तीसरा वनडे · रायपुर अंतरराष्ट्रीय स्टेडियम"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">टीम 1 नाम</label>
                    <input
                      type="text"
                      value={draftSettings.liveCricket?.team1 || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          liveCricket: {
                            ...draftSettings.liveCricket,
                            team1: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="भारत (IND)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">टीम 1 स्कोर</label>
                    <input
                      type="text"
                      value={draftSettings.liveCricket?.score1 || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          liveCricket: {
                            ...draftSettings.liveCricket,
                            score1: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="284/5 (46.2 ओवर)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">टीम 2 नाम</label>
                    <input
                      type="text"
                      value={draftSettings.liveCricket?.team2 || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          liveCricket: {
                            ...draftSettings.liveCricket,
                            team2: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="ऑस्ट्रेलिया (AUS)"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-bold mb-1">टीम 2 स्कोर</label>
                    <input
                      type="text"
                      value={draftSettings.liveCricket?.score2 || ''}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          liveCricket: {
                            ...draftSettings.liveCricket,
                            score2: e.target.value,
                            updatedAt: new Date().toISOString(),
                          },
                        })
                      }
                      placeholder="बल्लेबाज़ी शेष / 241/8"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-bold mb-1">मैच स्थिति (Status)</label>
                  <input
                    type="text"
                    value={draftSettings.liveCricket?.statusText || ''}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        liveCricket: {
                          ...draftSettings.liveCricket,
                          statusText: e.target.value,
                          updatedAt: new Date().toISOString(),
                        },
                      })
                    }
                    placeholder="उदा. भारत को जीत के लिए 22 गेंदों में 18 रन चाहिए"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[13px] dark:text-white"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-[13.5px] font-semibold pt-2">
                <input
                  type="checkbox"
                  checked={draftSettings.maintenanceMode}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      maintenanceMode: e.target.checked,
                    })
                  }
                  className="accent-[#D90429] w-4 h-4"
                />
                <span>Maintenance Mode (सार्वजनिक वेबसाइट पर रखरखाव सूचना दिखाएं)</span>
              </label>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await saveSiteSettings(draftSettings);
                    flash('वेबसाइट सेटिंग्स, सोना-चांदी भाव एवं लाइव क्रिकेट कार्ड सहेजे गए।');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#D90429] hover:bg-[#B80322] text-white font-bold text-[13.5px]"
                >
                  सेटिंग्स सेव करें
                </button>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#0D1B3E] dark:border-slate-500 text-[#0D1B3E] dark:text-white font-bold text-[13.5px]"
                >
                  <Download className="w-4 h-4" />
                  <span>JSON डेटाबेस बैकअप डाउनलोड करें</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
