import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  fetchAdminCollections,
  logAdminActivity,
  makeSafeId,
  moderateComment,
  removeAdminRole,
  removeAdvertisement,
  removeArticle,
  removeBreakingAlert,
  removeCategory,
  removeComment,
  removeMediaItem,
  removeReporter,
  saveAdminRole,
  saveAdvertisement,
  saveArticle,
  saveBreakingAlert,
  saveCategory,
  saveMediaItem,
  saveReporter,
  saveSiteSettings,
  seedCatalogToFirestore,
  updateCitizenSubmission,
} from '../../services/cmsService';
import type {
  ActivityLog,
  AdminRoleRecord,
  AdminStaffRole,
  AdminTab,
  AdSlot,
  Advertisement,
  Article,
  ArticleComment,
  BreakingAlert,
  Category,
  CitizenSubmission,
  MediaItem,
  Reporter,
  SiteSettings,
  UserProfile,
} from '../../types/cms';
import { formatArticleDateShort, formatViews } from '../../utils/formatters';
import { compressImageForFirestore } from '../../utils/imageCompression';
import {
  getAiUnavailableNotice,
  isAiAssistantConfigured,
  requestAiAssist,
} from '../../services/aiAssistantService';
import { MediaMintLogo } from '../MediaMintLogo';
import { AdminNewsEditor } from './AdminNewsEditor';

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
  onLogout: () => Promise<void>;
}

const SECTION_LABELS: Record<string, string> = {
  top_ad: 'टॉप लीडरबोर्ड विज्ञापन (Test Ad)',
  hero_bento: 'मुख्य हीरो स्लाइडर + 3 कार्ड + टॉप न्यूज़',
  category_icons: '10 त्वरित श्रेणी आइकन पट्टी',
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

const STAFF_ROLES: AdminStaffRole[] = [
  'Super Admin',
  'Admin',
  'Editor-in-Chief',
  'Editor',
  'Reporter',
  'Sub Editor',
  'SEO Manager',
  'Ad Manager',
  'Moderator',
];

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
  onLogout,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Secondary admin collections
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRoleRecord[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [submissions, setSubmissions] = useState<CitizenSubmission[]>([]);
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

  const [newStaffUid, setNewStaffUid] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<AdminStaffRole>('Editor');

  const [draftSettings, setDraftSettings] = useState<SiteSettings>(settings);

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
  };

  useEffect(() => {
    void refreshAdminMeta();
  }, [tab]);

  const flash = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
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
    await saveArticle(article);
    await logAdminActivity(
      currentUser.uid,
      currentUser.email,
      editingArticle ? 'खबर संपादित की' : 'नई खबर प्रकाशित/सेव की',
      article.title
    );
    if (article.isBreaking && article.status === 'published') {
      const alert: BreakingAlert = {
        id: makeSafeId('brk'),
        headline: article.title,
        summary: article.summary,
        category: article.category,
        location: article.location,
        articleId: article.id,
        priority: 1,
        active: true,
        timestamp: new Date().toISOString(),
      };
      await saveBreakingAlert(alert);
    }
    setEditingArticle(null);
    setTab('news');
    flash('समाचार सफलतापूर्वक Firestore में सहेजा गया!');
  };

  const handleBulkAction = async (action: 'publish' | 'draft' | 'delete') => {
    if (selectedIds.size === 0) return;
    for (const id of selectedIds) {
      const target = articles.find((a) => a.id === id);
      if (!target) continue;
      if (action === 'delete') {
        await removeArticle(id);
      } else {
        await saveArticle({
          ...target,
          status: action === 'publish' ? 'published' : 'draft',
        });
      }
    }
    setSelectedIds(new Set());
    flash('बल्क एक्शन सफलतापूर्वक लागू हुआ।');
  };

  const handleImageFileUpload = async (file: File) => {
    try {
      const compressed = await compressImageForFirestore(file);
      const item: MediaItem = {
        id: makeSafeId('media'),
        title: newMediaTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        url: compressed.dataUrl,
        type: 'image',
        altText: newMediaTitle.trim() || file.name,
        credit: 'MediaMintNews अपलोड',
        uploadedAt: new Date().toISOString(),
      };
      await saveMediaItem(item);
      setNewMediaTitle('');
      const kb = Math.round(compressed.sizeBytes / 1024);
      flash(
        `इमेज (${compressed.format.toUpperCase()}, ${kb} KB) कंप्रेस करके Media Library में सेव की गई।`
      );
    } catch (err) {
      flash(
        err instanceof Error
          ? err.message
          : 'इमेज अपलोड नहीं हो सकी। कृपया छोटी छवि या HTTPS URL उपयोग करें।'
      );
    }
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

  const totalViews = articles.reduce((acc, a) => acc + (a.views || 0), 0);
  const publishedCount = articles.filter((a) => a.status === 'published').length;
  const draftCount = articles.filter((a) => a.status === 'draft').length;
  const pendingCount =
    articles.filter((a) => a.status === 'pending').length +
    submissions.filter((s) => s.status === 'pending').length;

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
    { id: 'media', label: 'Media Library', icon: ImageIcon },
    { id: 'homepage', label: 'Homepage Builder', icon: LayoutTemplate },
    { id: 'reporters', label: 'Reporters & Authors', icon: UserCheck },
    { id: 'comments', label: 'Comments & Citizen', icon: MessageSquare, badge: comments.length + submissions.length },
    { id: 'ads', label: 'Advertisements', icon: Megaphone },
    { id: 'analytics', label: 'Analytics & SEO', icon: BarChart3 },
    { id: 'ai', label: 'AI News Assistant', icon: Sparkles },
    { id: 'security', label: 'Security & Roles', icon: Shield },
    { id: 'settings', label: 'Settings & Backup', icon: Settings },
  ];

  const filteredNews = articles.filter((a) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.category.toLowerCase().includes(q) ||
      a.authorName.toLowerCase().includes(q) ||
      a.location.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#F1F5F9] dark:bg-[#0B1120] flex flex-col lg:flex-row">
      {/* Admin Dark Navy Sidebar matching Section 4 */}
      <aside className="lg:w-64 bg-[#0D1B3E] text-white shrink-0 flex flex-col">
        <div className="p-4 border-b border-white/10">
          <MediaMintLogo compact inverted />
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-300">
            <span className="px-2 py-0.5 rounded bg-[#D90429] text-white font-bold">
              {staffRole}
            </span>
            <span className="truncate max-w-[120px]">{currentUser.email}</span>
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
          <button
            type="button"
            onClick={onBackToSite}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-[12.5px] font-bold"
          >
            <ExternalLink className="w-4 h-4" />
            <span>पब्लिक वेबसाइट देखें</span>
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

            {/* 4 Essential KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {[
                {
                  label: 'कुल लेख (Total Articles)',
                  val: articles.length.toLocaleString('en-IN'),
                  sub: `${publishedCount} प्रकाशित · ${draftCount} ड्राफ्ट`,
                  accent: 'text-[#0D1B3E] dark:text-white',
                },
                {
                  label: 'कुल पेज व्यूज़ (Page Views)',
                  val: totalViews.toLocaleString('en-IN'),
                  sub: 'लाइव रीडर एंगेजमेंट',
                  accent: 'text-[#D90429]',
                },
                {
                  label: 'पंजीकृत उपयोगकर्ता (Users)',
                  val: Math.max(users.length, 1).toLocaleString('en-IN'),
                  sub: `${reporters.length} सक्रिय रिपोर्टर्स`,
                  accent: 'text-[#1D3E8A] dark:text-sky-400',
                },
                {
                  label: 'लंबित समीक्षा (Pending)',
                  val: String(pendingCount),
                  sub: `${submissions.length} नागरिक रिपोर्टें`,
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

            {/* Most Read & Recent Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5">
                <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white mb-3 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#D90429]" />
                  <span>सबसे अधिक पढ़ी जाने वाली खबरें</span>
                </h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {[...articles]
                    .sort((a, b) => b.views - a.views)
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
                          <p className="text-[11.5px] text-slate-500">
                            {a.category} · {a.authorName}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[12px] font-bold text-[#D90429] tabular-nums">
                            {formatViews(a.views)}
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
                        <p className="font-bold text-[#0D1B3E] dark:text-white line-clamp-1">
                          {a.title}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-1 text-[11px] text-slate-500">
                          <span>{a.authorName}</span>
                          <span>·</span>
                          <span>{a.location}</span>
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
                      </td>
                      <td className="p-3 whitespace-nowrap font-semibold text-slate-700 dark:text-slate-200">
                        {a.category}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            a.status === 'published'
                              ? 'bg-emerald-100 text-emerald-800'
                              : a.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="p-3 whitespace-nowrap tabular-nums font-semibold">
                        {formatViews(a.views)}
                      </td>
                      <td className="p-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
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
                                title: `${a.title} (कॉपी)`,
                                status: 'draft',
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
                            onClick={async () => {
                              await removeArticle(a.id);
                              await logAdminActivity(
                                currentUser.uid,
                                currentUser.email,
                                'खबर हटाई गई',
                                a.title
                              );
                              flash('समाचार हटा दिया गया।');
                            }}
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
          </div>
        )}

        {/* 3. ADVANCED NEWS EDITOR */}
        {tab === 'editor' && (
          <AdminNewsEditor
            initialArticle={editingArticle}
            categories={categories}
            reporters={reporters}
            mediaLibrary={media}
            onSave={handleSaveArticle}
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
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Media Library ({media.length})
            </h1>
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
                placeholder="इमेज URL पेस्ट करें..."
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
                <span>फ़ाइल अपलोड (कंप्रेस)</span>
                <input
                  type="file"
                  accept="image/*"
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
              सुझाव: अपलोड की गई छवियां स्वतः WebP/JPEG में कंप्रेस होती हैं (Firestore दस्तावेज़ सुरक्षा सीमा ≤ 220 KB)। बड़े हाई-रिज़ॉल्यूशन फ़ोटो के लिए सीधे बाहरी HTTPS इमेज URL पेस्ट करें।
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {media.map((m) => (
                <div
                  key={m.id}
                  className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden"
                >
                  <img
                    src={m.url}
                    alt={m.title}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-[4/3] object-cover"
                  />
                  <div className="p-3 flex items-center justify-between gap-2">
                    <p className="text-[12.5px] font-bold text-[#0D1B3E] dark:text-white truncate">
                      {m.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => void removeMediaItem(m.id)}
                      className="text-[#D90429] p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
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

        {/* 9. COMMENTS & CITIZEN SUBMISSIONS */}
        {tab === 'comments' && (
          <div className="space-y-6 max-w-4xl">
            <div>
              <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
                नागरिक पत्रकारिता एवं त्रुटि सुधार रिपोर्ट ({submissions.length})
              </h1>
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

        {/* 11. ANALYTICS & SEO */}
        {tab === 'analytics' && (
          <div className="space-y-5 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Analytics, Traffic & SEO Health
            </h1>
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
              <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white">
                श्रेणीवार पठनीयता (Category Views Breakdown)
              </h2>
              {categories.slice(0, 10).map((c) => {
                const catViews = articles
                  .filter((a) => a.category === c.slug)
                  .reduce((s, a) => s + a.views, 0);
                const pct =
                  totalViews > 0
                    ? Math.min(100, Math.round((catViews / totalViews) * 100))
                    : 0;
                return (
                  <div key={c.slug} className="space-y-1">
                    <div className="flex justify-between text-[13px] font-semibold">
                      <span className="text-[#0D1B3E] dark:text-white">
                        {c.nameHi}
                      </span>
                      <span className="tabular-nums text-slate-600 dark:text-slate-300">
                        {catViews.toLocaleString('en-IN')} व्यू ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#D90429] rounded-full"
                        style={{ width: `${Math.max(pct, catViews > 0 ? 4 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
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

        {/* 13. SECURITY & ROLES */}
        {tab === 'security' && (
          <div className="space-y-6 max-w-4xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Security, Team Roles (RBAC) & Users
            </h1>

            {staffRole === 'Super Admin' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!newStaffUid.trim() || !newStaffEmail.trim()) return;
                  await saveAdminRole({
                    uid: newStaffUid.trim(),
                    email: newStaffEmail.trim(),
                    name: newStaffName.trim() || undefined,
                    role: newStaffRole,
                    active: true,
                  });
                  setNewStaffUid('');
                  setNewStaffEmail('');
                  setNewStaffName('');
                  void refreshAdminMeta();
                  flash('टीम सदस्य की भूमिका सुरक्षित रूप से सहेजी गई।');
                }}
                className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
              >
                <input
                  type="text"
                  required
                  value={newStaffUid}
                  onChange={(e) => setNewStaffUid(e.target.value)}
                  placeholder="Firebase User UID"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
                />
                <input
                  type="email"
                  required
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="Staff Email"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
                />
                <input
                  type="text"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="नाम"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
                />
                <select
                  value={newStaffRole}
                  onChange={(e) =>
                    setNewStaffRole(e.target.value as AdminStaffRole)
                  }
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-[#F8FAFC] dark:bg-[#0F172A] text-[12.5px] dark:text-white"
                >
                  {STAFF_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-3 py-2 rounded-lg bg-[#D90429] text-white font-bold text-[12.5px]"
                >
                  रोल दें
                </button>
              </form>
            )}

            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700">
              <div className="p-4 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[#0D1B3E] dark:text-white">
                    {currentUser.email}
                  </p>
                  <p className="text-[12px] text-emerald-600 font-semibold">
                    {staffRole} (सक्रिय सत्र)
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-400">
                  {currentUser.uid}
                </span>
              </div>
              {adminRoles.map((ar) => (
                <div
                  key={ar.uid}
                  className="p-4 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-[#0D1B3E] dark:text-white">
                      {ar.name || ar.email}
                    </p>
                    <p className="text-[12px] text-slate-500">
                      {ar.email} · <strong>{ar.role}</strong>
                    </p>
                  </div>
                  {staffRole === 'Super Admin' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await removeAdminRole(ar.uid);
                        void refreshAdminMeta();
                      }}
                      className="p-1.5 text-[#D90429]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Registered Readers Summary */}
            <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4">
              <h2 className="text-[15px] font-extrabold text-[#0D1B3E] dark:text-white mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D90429]" />
                <span>पंजीकृत पाठक ({users.length})</span>
              </h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-700 text-[13px]">
                {users.map((u) => (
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
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 14. WEBSITE SETTINGS & BACKUP */}
        {tab === 'settings' && (
          <div className="space-y-5 max-w-3xl">
            <h1 className="text-[22px] font-extrabold text-[#0D1B3E] dark:text-white">
              Website Settings & Backup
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
              </div>

              <label className="flex items-center gap-2.5 text-[13.5px] font-semibold">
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
                    flash('वेबसाइट सेटिंग्स सहेजी गईं।');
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
