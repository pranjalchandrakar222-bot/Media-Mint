import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  consumeGoogleRedirectResult,
  isAuthorizedAdmin,
  logoutUser,
  sendAdminPasswordReset,
  sendAdminVerificationEmail,
  signInAdminWithEmailPassword,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from './firebase';
import {
  CG_ALL_33_DISTRICTS,
  DEFAULT_ADS,
  DEFAULT_ARTICLES,
  DEFAULT_BREAKING_ALERTS,
  DEFAULT_CATEGORIES,
  DEFAULT_MEDIA,
  DEFAULT_REPORTERS,
  DEFAULT_SETTINGS,
  PORTAL_IMAGES,
} from './data/seedCatalog';
import {
  fetchUserProfile,
  makeSafeId,
  postComment,
  saveUserProfile,
  seedCatalogToFirestore,
  submitCitizenReport,
  subscribeAdvertisements,
  subscribeArticles,
  subscribeBreakingAlerts,
  subscribeCategories,
  subscribeComments,
  subscribeMedia,
  subscribeNewsletterEmail,
  subscribeReporters,
  subscribeSiteSettings,
  syncMissingSeedArticlesToFirestore,
} from './services/cmsService';
import type {
  AdminStaffRole,
  Advertisement,
  Article,
  ArticleComment,
  BreakingAlert,
  Category,
  LanguageMode,
  MediaItem,
  Reporter,
  SiteSettings,
  UserProfile,
} from './types/cms';
import { formatCleanHeadline, playAlertChime } from './utils/formatters';
import { applyRouteSeo } from './utils/seoManager';
import {
  findArticleBySlugOrId,
  getArticlePath,
  getCanonicalArticleSlug,
} from './utils/slugUtils';
import {
  initAnalyticsAndSearchConsole,
  trackArticleView,
  trackCategoryView,
  trackPageView,
  trackSearch,
} from './services/analyticsService';
import {
  readConsentPreferences,
  subscribeConsentPreferences,
  syncConsentModeV2OnLoad,
  type ConsentPreferences,
} from './services/consentService';
import { SITE_CONFIG } from './config/siteConfig';
import { recordArticlePageView } from './services/viewTrackingService';
import { useServiceWorkerUpdate } from './hooks/useServiceWorkerUpdate';
import { PortalHeader } from './components/PortalHeader';
import { BreakingTicker } from './components/BreakingTicker';
import { HomePortal } from './components/HomePortal';
import { ArticleDetailPage } from './components/ArticleDetailPage';
import { AuthorProfilePage } from './components/AuthorProfilePage';
import { CategoryArchivePage } from './components/CategoryArchivePage';
import { DistrictPage } from './components/DistrictPage';
import { NotFoundPage } from './components/NotFoundPage';
import { PortalFooter } from './components/PortalFooter';
import type { InfoPageType } from './components/PortalFooter';
import {
  findDistrictByName,
  findDistrictBySlug,
  getDistrictPath,
  matchesDistrict,
} from './data/cgDistrictsMeta';
import { TrustInfoPage } from './components/TrustInfoPage';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  AlertDrawer,
  CitizenModal,
  ReaderProfileModal,
  VideoPlayerModal,
} from './components/PortalModals';
import { fetchOptionalCorsRssArticles } from './services/rssService';
import { BreakingToast } from './components/BreakingToast';
import { PWAStatusBanners } from './components/PWAStatusBanners';
import { ConsentBanner } from './components/ConsentBanner';
import { DailyUtilityHub } from './components/DailyUtilityHub';

const AdminLoginPage = lazy(() =>
  import('./components/admin/AdminLoginPage').then((m) => ({
    default: m.AdminLoginPage,
  }))
);
const AdminPanel = lazy(() =>
  import('./components/admin/AdminPanel').then((m) => ({
    default: m.AdminPanel,
  }))
);

type RouteState =
  | { page: 'home' }
  | { page: 'admin_login' }
  | { page: 'admin' }
  | { page: 'article'; articleId: string }
  | { page: 'category'; slug: string; subcategory?: string; pageNum?: number }
  | { page: 'district'; slug: string }
  | { page: 'author'; authorId: string }
  | { page: 'video' }
  | { page: 'rashifal' }
  | { page: 'search' }
  | { page: 'bookmarks' }
  | { page: 'info'; infoPage: InfoPageType }
  | { page: 'not_found'; path: string };

const EDITORIAL_DESK_REPORTER: Reporter = {
  id: 'editorial-desk',
  name: 'संपादकीय डेस्क, महासमुंद',
  designation: 'संपादकीय डेस्क, MediaMintNews',
  location: 'महासमुंद, छत्तीसगढ़',
  bio: 'MediaMintNews संपादकीय डेस्क छत्तीसगढ़ के सभी 33 जिलों, राष्ट्रीय नीतियों, प्रशासन, शिक्षा, खेल और जनहित से जुड़े समाचारों की तथ्य-आधारित और निष्पक्ष रिपोर्टिंग के लिए समर्पित है।',
  verified: true,
  active: true,
};

const INFO_PATH_BY_TYPE: Record<InfoPageType, string> = {
  about: '/about',
  contact: '/contact',
  privacy: '/privacy-policy',
  terms: '/terms-and-conditions',
  disclaimer: '/disclaimer',
  editorial: '/editorial-policy',
  'fact-check': '/fact-check-policy',
  corrections: '/corrections-policy',
  ownership: '/ownership-publisher',
  grievance: '/grievance',
  advertise: '/advertise',
};

const INFO_TYPE_BY_PATH: Record<string, InfoPageType> = {
  '/about': 'about',
  '/contact': 'contact',
  '/privacy-policy': 'privacy',
  '/privacy': 'privacy',
  '/terms-and-conditions': 'terms',
  '/terms': 'terms',
  '/disclaimer': 'disclaimer',
  '/editorial-policy': 'editorial',
  '/fact-check-policy': 'fact-check',
  '/corrections-policy': 'corrections',
  '/ownership-publisher': 'ownership',
  '/ownership': 'ownership',
  '/grievance': 'grievance',
  '/advertise': 'advertise',
};

const INFO_META_TITLES: Record<InfoPageType, string> = {
  about: 'हमारे बारे में (About Us)',
  contact: 'संपर्क करें (Contact Us)',
  privacy: 'गोपनीयता नीति (Privacy Policy)',
  terms: 'नियम एवं शर्तें (Terms & Conditions)',
  disclaimer: 'अस्वीकरण (Disclaimer)',
  editorial: 'संपादकीय नीति (Editorial Policy)',
  'fact-check': 'फैक्ट-चेक नीति (Fact Checking Policy)',
  corrections: 'सुधार नीति (Correction Policy)',
  ownership: 'स्वामित्व एवं प्रकाशक जानकारी (Ownership & Publisher Information)',
  grievance: 'शिकायत निवारण (Grievance Redressal)',
  advertise: 'विज्ञापन दें (Advertise With Us)',
};

function parsePathname(pathname: string, search: string): RouteState {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (clean === '/' || clean === '/index.html') return { page: 'home' };
  if (clean === '/admin/login' || clean === '/login') return { page: 'admin_login' };
  if (clean === '/admin' || clean.startsWith('/admin/')) return { page: 'admin' };
  if (clean === '/video') return { page: 'video' };
  if (clean === '/rashifal') return { page: 'rashifal' };
  if (clean === '/search') return { page: 'search' };
  if (clean === '/bookmarks') return { page: 'bookmarks' };
  if (INFO_TYPE_BY_PATH[clean]) {
    return { page: 'info', infoPage: INFO_TYPE_BY_PATH[clean] };
  }
  if (clean.startsWith('/news/')) {
    const articleId = decodeURIComponent(clean.slice('/news/'.length));
    if (articleId) return { page: 'article', articleId };
  }
  if (clean.startsWith('/category/')) {
    const rawSlug = decodeURIComponent(clean.slice('/category/'.length));
    const slug = rawSlug === 'rajniti' ? 'rajneeti' : rawSlug;
    const sub = params.get('sub') || undefined;
    const rawPage = Number(params.get('page'));
    const pageNum = Number.isInteger(rawPage) && rawPage > 1 ? rawPage : undefined;
    if (slug) return { page: 'category', slug, subcategory: sub, pageNum };
  }
  if (clean.startsWith('/district/')) {
    const slug = decodeURIComponent(clean.slice('/district/'.length));
    if (slug) return { page: 'district', slug };
  }
  if (clean.startsWith('/author/')) {
    const authorId = decodeURIComponent(clean.slice('/author/'.length));
    if (authorId) return { page: 'author', authorId };
  }
  return { page: 'not_found', path: clean };
}

function loadLocalStringArray(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() =>
    parsePathname(window.location.pathname, window.location.search)
  );
  const [language, setLanguage] = useState<LanguageMode>('hi');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mmn_dark') === '1';
    } catch {
      return false;
    }
  });
  const [selectedDistrict, setSelectedDistrict] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('mmn_selected_district_v1');
      if (saved && findDistrictByName(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'महासमुंद';
  });
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('q') || '';
    } catch {
      return '';
    }
  });

  // Auth & RBAC state
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [staffRole, setStaffRole] = useState<AdminStaffRole>('Editor');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [localBookmarks, setLocalBookmarks] = useState<string[]>(() =>
    loadLocalStringArray('mmn_bookmarks')
  );
  const [recentArticleIds, setRecentArticleIds] = useState<string[]>(() =>
    loadLocalStringArray('mmn_recent_articles')
  );
  const [consentPrefs, setConsentPrefs] = useState<ConsentPreferences>(() =>
    readConsentPreferences()
  );
  const [consentModalOpen, setConsentModalOpen] = useState<boolean>(false);
  const isAdminPreviewRef = useRef<boolean>(false);
  const { isOffline, updateAvailable, applyUpdate, dismissUpdate } =
    useServiceWorkerUpdate();

  // Firestore synced collections (null = not yet populated in Firestore, fall back to DEFAULT_*)
  const [dbArticles, setDbArticles] = useState<Article[]>([]);
  const [dbArticlesLoaded, setDbArticlesLoaded] = useState<boolean>(false);
  const [dbAlerts, setDbAlerts] = useState<BreakingAlert[]>([]);
  const [dbCategories, setDbCategories] = useState<Category[]>([]);
  const [dbReporters, setDbReporters] = useState<Reporter[]>([]);
  const [dbAds, setDbAds] = useState<Advertisement[]>([]);
  const [dbMedia, setDbMedia] = useState<MediaItem[]>([]);
  const [dbComments, setDbComments] = useState<ArticleComment[]>([]);
  const [dbSettings, setDbSettings] = useState<SiteSettings | null>(null);

  // Optional CORS RSS wire & Firestore real-time breaking push notifications
  const [wireArticles, setWireArticles] = useState<Article[]>([]);
  const [activeToast, setActiveToast] = useState<BreakingAlert | null>(null);
  const [unreadAlerts, setUnreadAlerts] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [pushEnabled, setPushEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    return window.Notification.permission === 'granted';
  });
  const [permissionState, setPermissionState] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return window.Notification.permission;
  });

  // UI Modals & Drawers
  const [alertsDrawerOpen, setAlertsDrawerOpen] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [citizenOpen, setCitizenOpen] = useState<boolean>(false);
  const [citizenMode, setCitizenMode] = useState<'citizen_news' | 'correction'>(
    'citizen_news'
  );
  const [correctionArticle, setCorrectionArticle] = useState<Article | null>(null);
  const [videoArticle, setVideoArticle] = useState<Article | null>(null);

  const autoSeededRef = useRef(false);
  const seenAlertIdsRef = useRef<Set<string>>(new Set());
  const alertsInitializedRef = useRef<boolean>(false);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const pushEnabledRef = useRef(pushEnabled);
  pushEnabledRef.current = pushEnabled;

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('mmn_dark', darkMode ? '1' : '0');
    } catch {
      // Ignore storage quota errors
    }
  }, [darkMode]);

  // History API navigation
  const navigateTo = useCallback((path: string, nextRoute: RouteState) => {
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => {
      const next = parsePathname(window.location.pathname, window.location.search);
      setRoute(next);
      if (next.page === 'search') {
        const q = new URLSearchParams(window.location.search).get('q') || '';
        setSearchQuery(q);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Firebase Auth & RBAC resolution (with redirect-fallback consumption)
  useEffect(() => {
    void consumeGoogleRedirectResult();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setIsAdmin(false);
        setStaffRole('Editor');
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      // ULTRA-STRICT SINGLE-OWNER ADMIN LOCK:
      // Only verified pranjalchandrakar222@gmail.com can access Admin CMS.
      const authorized = isAuthorizedAdmin(user);
      setIsAdmin(authorized);
      setStaffRole(authorized ? 'Super Admin' : 'Editor');

      const existing = await fetchUserProfile(user.uid);
      if (existing) {
        setUserProfile(existing);
      } else {
        const fresh: UserProfile = {
          uid: user.uid,
          displayName: user.displayName || 'पाठक',
          email: user.email || undefined,
          photoUrl: user.photoURL || undefined,
          bookmarks: localBookmarks,
          followedCategories: ['chhattisgarh', 'desh'],
          readingHistory: [],
          newsletterSubscribed: false,
          updatedAt: new Date().toISOString(),
        };
        setUserProfile(fresh);
        void saveUserProfile(fresh);
      }

      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Clean separate-tab Admin route guard:
  // - Unauthenticated / unauthorized visit to /admin redirects to /admin/login
  // - Authenticated Super Admin on /admin/login enters /admin cleanly
  useEffect(() => {
    if (authLoading) return;
    if (route.page === 'admin' && (!currentUser || !isAdmin)) {
      if (window.location.pathname !== '/admin/login') {
        window.history.replaceState({}, '', '/admin/login');
      }
      setRoute({ page: 'admin_login' });
    } else if (route.page === 'admin_login' && currentUser && isAdmin) {
      if (window.location.pathname !== '/admin') {
        window.history.replaceState({}, '', '/admin');
      }
      setRoute({ page: 'admin' });
    }
  }, [authLoading, currentUser, isAdmin, route.page]);

  const triggerBreakingNotification = useCallback((alert: BreakingAlert) => {
    setActiveToast(alert);
    setUnreadAlerts((n) => n + 1);

    if (soundEnabledRef.current) {
      playAlertChime();
    }
    if (
      pushEnabledRef.current &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      try {
        new window.Notification('MediaMintNews — ब्रेकिंग न्यूज़', {
          body: alert.headline,
          tag: alert.id,
        });
      } catch {
        // Browser notification blocked inside iframe or unsupported context
      }
    }
  }, []);

  // Firestore subscriptions: wait until authLoading settles so Admin logins NEVER double-subscribe!
  useEffect(() => {
    if (authLoading) return;

    const unsubs: Array<() => void> = [
      subscribeArticles(
        isAdmin,
        (items) => {
          setDbArticles(items);
          setDbArticlesLoaded(true);
        },
        () => {
          setDbArticlesLoaded(true);
        }
      ),
      subscribeBreakingAlerts(isAdmin, (items) => {
        setDbAlerts(items);
        const activeItems = items.filter((a) => a.active);
        if (!alertsInitializedRef.current) {
          activeItems.forEach((a) => seenAlertIdsRef.current.add(a.id));
          alertsInitializedRef.current = true;
          return;
        }
        const newlyAdded = activeItems.filter(
          (a) => !seenAlertIdsRef.current.has(a.id)
        );
        if (newlyAdded.length > 0) {
          newlyAdded.forEach((a) => seenAlertIdsRef.current.add(a.id));
          const latest = [...newlyAdded].sort(
            (a, b) =>
              new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          )[0];
          triggerBreakingNotification(latest);
        }
      }),
      subscribeCategories(isAdmin, setDbCategories),
      subscribeReporters(isAdmin, setDbReporters),
      subscribeAdvertisements(isAdmin, setDbAds),
      subscribeSiteSettings(setDbSettings, isAdmin),
      subscribeComments(isAdmin, setDbComments),
    ];

    // Subscribe to Media Library only for authenticated admins to conserve Spark read quota
    if (isAdmin) {
      unsubs.push(subscribeMedia(setDbMedia));
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authLoading, isAdmin, triggerBreakingNotification]);

  // Auto-seed Firestore once if Super Admin signs in:
  // - If Firestore is completely empty, seed full catalog.
  // - Otherwise, safely sync ONLY missing seed articles (e.g. new 4h updates) without overwriting existing docs.
  useEffect(() => {
    if (!isAdmin || !dbArticlesLoaded || autoSeededRef.current) return;

    if (dbArticles.length === 0) {
      autoSeededRef.current = true;
      void seedCatalogToFirestore()
        .then(() => {
          try {
            localStorage.setItem('mmn_catalog_v5_synced', '1');
          } catch {
            // Ignore storage errors
          }
        })
        .catch(() => {
          autoSeededRef.current = false;
        });
      return;
    }

    const dbIds = new Set(dbArticles.map((a) => a.id));
    const hasMissingSeed = DEFAULT_ARTICLES.some((d) => !dbIds.has(d.id));
    if (!hasMissingSeed) return;

    autoSeededRef.current = true;
    void syncMissingSeedArticlesToFirestore(dbIds)
      .then(() => {
        try {
          localStorage.setItem('mmn_catalog_v5_synced', '1');
        } catch {
          // Ignore storage errors
        }
      })
      .catch(() => {
        autoSeededRef.current = false;
      });
  }, [isAdmin, dbArticlesLoaded, dbArticles]);

  // Optional CORS-compatible RSS wire (gracefully disabled unless VITE_RSS_FEED_URL is set)
  useEffect(() => {
    const controller = new AbortController();
    void fetchOptionalCorsRssArticles(controller.signal).then((items) => {
      if (items.length > 0) setWireArticles(items);
    });
    return () => controller.abort();
  }, []);

  // Auto-dismiss breaking toast after 9 seconds
  useEffect(() => {
    if (!activeToast) return;
    const t = window.setTimeout(() => setActiveToast(null), 9000);
    return () => window.clearTimeout(t);
  }, [activeToast]);

  // Effective live collections:
  // - Firestore is strictly authoritative once populated so deletions/unpublishing take effect immediately.
  // - Only genuinely newly-added local catalog items (e.g., fresh-4h-* or latest breaking) fill in before first admin sync.
  const cmsArticles = useMemo(() => {
    if (dbArticles.length === 0) return DEFAULT_ARTICLES;

    const seedById = new Map(DEFAULT_ARTICLES.map((a) => [a.id, a]));
    const removedAgencyImages = new Set<string>([
      '/assets/aistudio/image_459e7859.png',
      '/assets/aistudio/image_6c7a15d9.png',
      '/assets/aistudio/image_2159b2cc.png',
    ]);

    const normalizedDb = dbArticles.map((art) => {
      const img = art.imageUrl || '';
      const seed = seedById.get(art.id);
      if (img && removedAgencyImages.has(img)) {
        return {
          ...art,
          imageUrl: seed?.imageUrl || PORTAL_IMAGES.mahasamundWorkers,
          imageCredit: seed?.imageCredit || 'MediaMintNews ब्यूरो',
        };
      }
      // Upgrade previously-synced Dec 2–11 seed articles whenever local story-matched photos are refined,
      // while preserving any manual admin image uploads (data: URLs or external/custom paths).
      if (
        /^dec(0[2-9]|1[0-2])-/.test(art.id) &&
        seed &&
        seed.imageUrl &&
        img !== seed.imageUrl &&
        img.startsWith('/src/assets/images/')
      ) {
        return {
          ...art,
          imageUrl: seed.imageUrl,
          imageCaption: seed.imageCaption || art.imageCaption,
          imageCredit: seed.imageCredit || art.imageCredit,
        };
      }
      return art;
    });

    const dbIds = new Set(normalizedDb.map((a) => a.id));
    const unsyncedFreshSeed = DEFAULT_ARTICLES.filter(
      (d) =>
        !dbIds.has(d.id) &&
        (d.id === 'cg-mahasamund-javed-chauhan-district-congress-general-secretary' ||
          d.id.startsWith('fresh-4h-') ||
          d.id.startsWith('nov30-') ||
          d.id.startsWith('nov30p2-') ||
          d.id.startsWith('dprcg-nov30-') ||
          d.id.startsWith('dec01-') ||
          /^dec(0[2-9]|1[0-2])-/.test(d.id))
    );
    if (unsyncedFreshSeed.length > 0) {
      return [...normalizedDb, ...unsyncedFreshSeed].sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    }
    return normalizedDb;
  }, [dbArticles]);

  // Public website MUST ONLY show published articles (never draft, pending, or future-scheduled)
  const allPublicArticles = useMemo(() => {
    const nowMs = Date.now();
    const publishedCms = cmsArticles.filter((a) => {
      if (a.status !== 'published') return false;
      if (a.scheduledFor) {
        const schedMs = Date.parse(a.scheduledFor);
        if (!Number.isNaN(schedMs) && schedMs > nowMs) return false;
      }
      return true;
    });
    const ids = new Set(publishedCms.map((a) => a.id));
    return [
      ...publishedCms,
      ...wireArticles.filter((w) => w.status === 'published' && !ids.has(w.id)),
    ];
  }, [cmsArticles, wireArticles]);

  const categories = useMemo(() => {
    const base = dbCategories.length > 0 ? [...dbCategories] : [...DEFAULT_CATEGORIES];
    if (dbCategories.length > 0) {
      const existingSlugs = new Set(base.map((c) => c.slug));
      for (const defCat of DEFAULT_CATEGORIES) {
        if (!existingSlugs.has(defCat.slug)) {
          base.push(defCat);
        }
      }
      base.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    }
    return base.map((cat) => {
      if (cat.slug !== 'chhattisgarh') return cat;
      const merged = Array.from(
        new Set([...CG_ALL_33_DISTRICTS, ...(cat.subcategories || [])])
      );
      return {
        ...cat,
        subcategories: merged,
      };
    });
  }, [dbCategories]);
  const reporters = dbReporters.length > 0 ? dbReporters : DEFAULT_REPORTERS;
  const ads = dbAds.length > 0 ? dbAds : DEFAULT_ADS;
  const media = dbMedia.length > 0 ? dbMedia : DEFAULT_MEDIA;
  const settings = dbSettings ?? DEFAULT_SETTINGS;

  const breakingAlerts = useMemo(() => {
    if (dbAlerts.length === 0) return DEFAULT_BREAKING_ALERTS;
    const existingIds = new Set(dbAlerts.map((a) => a.id));
    const freshSeedAlerts = DEFAULT_BREAKING_ALERTS.filter(
      (a) =>
        !existingIds.has(a.id) &&
        (/^brk-dec(0[2-9]|1[0-2])-/.test(a.id) ||
          a.id.startsWith('brk-dec01-') ||
          a.id.startsWith('brk-dprcg-nov30-') ||
          a.id.startsWith('brk-nov30p2-'))
    );
    return freshSeedAlerts.length > 0
      ? [...freshSeedAlerts, ...dbAlerts]
      : dbAlerts;
  }, [dbAlerts]);

  const recentArticles = useMemo(() => {
    const combinedIds = Array.from(
      new Set([...(userProfile?.readingHistory || []), ...recentArticleIds])
    );
    const map = new Map(
      allPublicArticles
        .filter((a) => a.status === 'published')
        .map((a) => [a.id, a])
    );
    return combinedIds
      .map((id) => map.get(id))
      .filter((a): a is Article => Boolean(a))
      .slice(0, 6);
  }, [userProfile?.readingHistory, recentArticleIds, allPublicArticles]);

  // Subscribe to privacy consent updates & sync Google Consent Mode v2 on load
  useEffect(() => {
    syncConsentModeV2OnLoad();
    return subscribeConsentPreferences((next) => setConsentPrefs(next));
  }, []);

  // Initialize optional GA4, Google Search Console verification, and consent-gated AdSense
  useEffect(() => {
    initAnalyticsAndSearchConsole({
      gaMeasurementId: settings.gaMeasurementId,
      gscVerificationCode: settings.gscVerificationCode,
      adsensePublisherId: settings.adsensePublisherId,
      adsenseEnabled: settings.adsenseEnabled,
    });
  }, [
    settings.gaMeasurementId,
    settings.gscVerificationCode,
    settings.adsensePublisherId,
    settings.adsenseEnabled,
    consentPrefs.analytics,
    consentPrefs.advertising,
  ]);

  // Dynamic per-route SEO, canonical URL, Open Graph, Twitter Card, JSON-LD & page_view tracking
  useEffect(() => {
    const brand = settings.siteName?.trim() || SITE_CONFIG.siteName;
    const defaultDesc = SITE_CONFIG.defaultDescriptionHi;

    if (route.page === 'home') {
      applyRouteSeo({
        title: `${brand} | छत्तीसगढ़, देश और दुनिया की ताज़ा खबरें`,
        description: defaultDesc,
        canonicalPath: '/',
        ogType: 'website',
        settings,
      });
      trackPageView('/', brand);
    } else if (route.page === 'admin_login') {
      applyRouteSeo({
        title: `Admin Login | ${brand}`,
        description: `${brand} Admin CMS Login`,
        canonicalPath: '/admin/login',
        noIndex: true,
        settings,
      });
    } else if (route.page === 'admin') {
      applyRouteSeo({
        title: `Admin CMS | ${brand}`,
        description: `${brand} Admin Content Management System`,
        canonicalPath: '/admin',
        noIndex: true,
        settings,
      });
    } else if (route.page === 'article') {
      const art = findArticleBySlugOrId(allPublicArticles, route.articleId);
      // Wait for live Firestore subscription before overwriting pre-rendered article SEO tags
      if (!art && !dbArticlesLoaded) {
        return;
      }
      const cat = art ? categories.find((c) => c.slug === art.category) : null;
      const rawArtTitle = art ? formatCleanHeadline(art.seoTitle || art.title) : '';
      const title = art
        ? rawArtTitle.toLowerCase().includes(brand.toLowerCase())
          ? rawArtTitle
          : `${rawArtTitle} | ${brand}`
        : `पृष्ठ उपलब्ध नहीं (404) | ${brand}`;
      const description = art
        ? art.seoDescription || art.subheadline || art.summary || defaultDesc
        : `${brand} पर यह समाचार पृष्ठ उपलब्ध नहीं है।`;
      const canonicalSlug = art ? getCanonicalArticleSlug(art) : route.articleId;
      const path = art
        ? getArticlePath(art)
        : `/news/${encodeURIComponent(route.articleId)}`;

      // Backward compatibility: if opened via legacy /news/{id} while a clean slug exists,
      // silently canonicalize the browser address bar to /news/{slug} without reload loops.
      if (
        art &&
        canonicalSlug &&
        decodeURIComponent(window.location.pathname) !== decodeURIComponent(path)
      ) {
        window.history.replaceState({}, '', path);
      }

      applyRouteSeo({
        title,
        description,
        canonicalPath: path,
        ogType: art ? 'article' : 'website',
        noIndex: !art,
        article: art || null,
        category: cat || null,
        settings,
      });
      trackPageView(path, title);
      if (art) {
        trackArticleView(art.id, art.category, art.title);
        const wasAdminPreview = isAdminPreviewRef.current;
        isAdminPreviewRef.current = false;
        void recordArticlePageView(art, { isAdminPreview: wasAdminPreview });
      }
    } else if (route.page === 'author') {
      const rep =
        reporters.find((r) => r.id === route.authorId) ||
        (route.authorId === 'editorial-desk' ? EDITORIAL_DESK_REPORTER : null);
      const path = `/author/${encodeURIComponent(route.authorId)}`;
      const title = rep
        ? `${rep.name} | ${brand}`
        : `लेखक उपलब्ध नहीं (404) | ${brand}`;
      const description = rep
        ? rep.bio || `${brand} के सत्यापित पत्रकार ${rep.name} (${rep.location}) की रिपोर्ट्स पढ़ें।`
        : `${brand} पर यह लेखक प्रोफ़ाइल उपलब्ध नहीं है।`;
      applyRouteSeo({
        title,
        description,
        canonicalPath: path,
        ogType: 'website',
        noIndex: !rep,
        reporter: rep,
        settings,
      });
      trackPageView(path, title);
    } else if (route.page === 'category') {
      const cat = categories.find((c) => c.slug === route.slug) || null;
      const pageNum = route.pageNum && route.pageNum > 1 ? route.pageNum : 1;
      const pageSuffix = pageNum > 1 ? ` - पृष्ठ ${pageNum}` : '';
      const title = cat
        ? `${cat.nameHi}${route.subcategory ? ` - ${route.subcategory}` : ''}${pageSuffix} | ${brand}`
        : `${route.slug}${pageSuffix} | ${brand}`;
      const description =
        cat?.description ||
        `${brand} पर ${cat?.nameHi || route.slug} की ताज़ा और विश्वसनीय हिंदी खबरें पढ़ें।`;
      const basePath = `/category/${encodeURIComponent(route.slug)}`;
      const catCount = allPublicArticles.filter((a) => a.category === route.slug).length;
      const totalCatPages = Math.max(1, Math.ceil(catCount / 12));
      const canonicalPath = pageNum > 1 ? `${basePath}?page=${pageNum}` : basePath;
      const prevPath =
        pageNum > 1 ? (pageNum === 2 ? basePath : `${basePath}?page=${pageNum - 1}`) : null;
      const nextPath =
        pageNum < totalCatPages ? `${basePath}?page=${pageNum + 1}` : null;
      applyRouteSeo({
        title,
        description,
        canonicalPath,
        preservePageQuery: true,
        prevPath,
        nextPath,
        ogType: 'website',
        category: cat,
        settings,
      });
      trackPageView(canonicalPath, title);
      trackCategoryView(route.slug, route.subcategory);
    } else if (route.page === 'district') {
      const districtMeta = findDistrictBySlug(route.slug);
      const path = districtMeta
        ? getDistrictPath(districtMeta.slug)
        : `/district/${encodeURIComponent(route.slug)}`;
      const districtArticleCount = districtMeta
        ? allPublicArticles.filter((a) => matchesDistrict(a, districtMeta)).length
        : 0;
      const title = districtMeta
        ? `${districtMeta.nameHi} समाचार (${districtMeta.nameEn} District News) | ${brand}`
        : `जिला पृष्ठ उपलब्ध नहीं (404) | ${brand}`;
      const description = districtMeta
        ? `${districtMeta.nameHi} (${districtMeta.divisionHi}, छत्तीसगढ़) की ताज़ा जिला खबरें, प्रशासनिक अपडेट, स्थानीय राजनीति, शिक्षा, स्वास्थ्य और कृषि समाचार — ${brand} पर।`
        : `${brand} पर यह जिला पृष्ठ उपलब्ध नहीं है।`;
      applyRouteSeo({
        title,
        description,
        canonicalPath: path,
        ogType: 'website',
        noIndex: !districtMeta || districtArticleCount === 0,
        settings,
      });
      trackPageView(path, title);
    } else if (route.page === 'info') {
      const label = INFO_META_TITLES[route.infoPage] || brand;
      const path = INFO_PATH_BY_TYPE[route.infoPage] || '/about';
      const title = `${label} | ${brand}`;
      if (
        window.location.pathname === '/privacy' ||
        window.location.pathname === '/terms' ||
        window.location.pathname === '/ownership'
      ) {
        window.history.replaceState({}, '', path);
      }
      applyRouteSeo({
        title,
        description: `${brand} — ${label}`,
        canonicalPath: path,
        ogType: 'website',
        settings,
      });
      trackPageView(path, title);
    } else if (route.page === 'video') {
      applyRouteSeo({
        title: `वीडियो न्यूज़ | ${brand}`,
        description: `${brand} वीडियो न्यूज़, ग्राउंड रिपोर्ट और विशेष बुलेटिन।`,
        canonicalPath: '/video',
        settings,
      });
      trackPageView('/video', `वीडियो न्यूज़ | ${brand}`);
    } else if (route.page === 'rashifal') {
      applyRouteSeo({
        title: `आज का दैनिक राशिफल (मेष से मीन) | ${brand}`,
        description: `${brand} पर आज का दैनिक राशिफल पढ़ें — सभी 12 राशियों के लिए करियर, धन, परिवार, स्वास्थ्य, शुभ रंग, शुभ अंक और उपाय।`,
        canonicalPath: '/rashifal',
        settings,
      });
      trackPageView('/rashifal', `आज का दैनिक राशिफल | ${brand}`);
    } else if (route.page === 'search') {
      applyRouteSeo({
        title: `खोजें | ${brand}`,
        description: `${brand} पर हिंदी समाचार खोजें।`,
        canonicalPath: '/search',
        noIndex: true,
        settings,
      });
      trackSearch(searchQuery);
    } else if (route.page === 'bookmarks') {
      applyRouteSeo({
        title: `सेव खबरें | ${brand}`,
        description: `${brand} पर आपकी सेव की गई खबरें।`,
        canonicalPath: '/bookmarks',
        noIndex: true,
        settings,
      });
    } else if (route.page === 'not_found') {
      applyRouteSeo({
        title: `पृष्ठ नहीं मिला (404) | ${brand}`,
        description: `${brand} पर यह पृष्ठ उपलब्ध नहीं है।`,
        canonicalPath: route.path || '/',
        noIndex: true,
        settings,
      });
    }
  }, [route, settings, allPublicArticles, dbArticlesLoaded, categories, reporters, searchQuery]);

  const bookmarks = userProfile?.bookmarks ?? localBookmarks;

  // Actions
  const handleGoogleLogin = async () => {
    await signInWithGoogle();
  };

  const handleGoogleRedirectLogin = async () => {
    await signInWithGoogleRedirect();
  };

  const handleEmailPasswordLogin = async (email: string, password: string) => {
    const cred = await signInAdminWithEmailPassword(email, password);
    setCurrentUser(cred.user);
    setIsAdmin(isAuthorizedAdmin(cred.user));
  };

  const handlePasswordReset = async (email: string) => {
    await sendAdminPasswordReset(email);
  };

  const handleResendVerification = async () => {
    await sendAdminVerificationEmail();
  };

  const handleRefreshAuth = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setCurrentUser(auth.currentUser);
    setIsAdmin(isAuthorizedAdmin(auth.currentUser));
  };

  const handleLogout = async () => {
    await logoutUser();
    if (route.page === 'admin') {
      navigateTo('/admin/login', { page: 'admin_login' });
    }
  };

  const handleSetPreferredDistrict = useCallback((districtNameOrSlug: string) => {
    const meta =
      findDistrictBySlug(districtNameOrSlug) || findDistrictByName(districtNameOrSlug);
    const resolvedName = meta ? meta.nameHi : districtNameOrSlug;
    setSelectedDistrict(resolvedName);
    try {
      localStorage.setItem('mmn_selected_district_v1', resolvedName);
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleOpenDistrict = useCallback(
    (districtNameOrSlug: string) => {
      const meta =
        findDistrictBySlug(districtNameOrSlug) || findDistrictByName(districtNameOrSlug);
      if (meta) {
        setSelectedDistrict(meta.nameHi);
        try {
          localStorage.setItem('mmn_selected_district_v1', meta.nameHi);
        } catch {
          // Ignore storage error
        }
        navigateTo(getDistrictPath(meta.slug), { page: 'district', slug: meta.slug });
      } else {
        navigateTo('/category/chhattisgarh', {
          page: 'category',
          slug: 'chhattisgarh',
          subcategory: districtNameOrSlug,
        });
      }
    },
    [navigateTo]
  );

  const handleOptimisticArticleSaved = useCallback((saved: Article) => {
    setDbArticles((prev) => {
      const without = prev.filter((a) => a.id !== saved.id);
      return [saved, ...without].sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    });
    setDbArticlesLoaded(true);
  }, []);

  const handleOptimisticArticleDeleted = useCallback((articleId: string) => {
    setDbArticles((prev) => prev.filter((a) => a.id !== articleId));
  }, []);

  const handleOpenArticle = useCallback(
    (article: Article) => {
      const canonicalSlug = getCanonicalArticleSlug(article);
      navigateTo(`/news/${encodeURIComponent(canonicalSlug)}`, {
        page: 'article',
        articleId: canonicalSlug,
      });

      // Persist recently viewed articles locally for all readers
      setRecentArticleIds((prev) => {
        const next = [article.id, ...prev.filter((id) => id !== article.id)].slice(0, 12);
        try {
          localStorage.setItem('mmn_recent_articles', JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });

      // Record reading history for logged-in readers
      if (currentUser && userProfile) {
        const nextHistory = [
          article.id,
          ...(userProfile.readingHistory || []).filter((id) => id !== article.id),
        ].slice(0, 40);
        const updated: UserProfile = {
          ...userProfile,
          readingHistory: nextHistory,
          updatedAt: new Date().toISOString(),
        };
        setUserProfile(updated);
        void saveUserProfile(updated);
      }
    },
    [currentUser, userProfile, navigateTo]
  );

  const handleOpenInfoPage = useCallback(
    (infoPage: InfoPageType) => {
      const path = INFO_PATH_BY_TYPE[infoPage] || '/about';
      navigateTo(path, { page: 'info', infoPage });
    },
    [navigateTo]
  );

  const handleSelectCategory = useCallback(
    (slug: string, subcategory?: string) => {
      if (slug === 'video') {
        navigateTo('/video', { page: 'video' });
        return;
      }
      const queryStr = subcategory ? `?sub=${encodeURIComponent(subcategory)}` : '';
      navigateTo(`/category/${encodeURIComponent(slug)}${queryStr}`, {
        page: 'category',
        slug,
        subcategory,
      });
    },
    [navigateTo]
  );

  const handleSelectAlert = useCallback(
    (alert: BreakingAlert) => {
      if (alert.articleId) {
        const found = allPublicArticles.find((a) => a.id === alert.articleId);
        if (found) {
          handleOpenArticle(found);
          return;
        }
      }
      const matchCat = allPublicArticles.find((a) => a.category === alert.category);
      if (matchCat) {
        handleOpenArticle(matchCat);
      } else {
        handleSelectCategory(alert.category || 'chhattisgarh');
      }
    },
    [allPublicArticles, handleOpenArticle, handleSelectCategory]
  );

  const handleToggleBookmark = useCallback(
    (articleId: string) => {
      const exists = bookmarks.includes(articleId);
      const next = exists
        ? bookmarks.filter((id) => id !== articleId)
        : [articleId, ...bookmarks].slice(0, 80);

      setLocalBookmarks(next);
      try {
        localStorage.setItem('mmn_bookmarks', JSON.stringify(next));
      } catch {
        // Ignore storage error
      }

      if (currentUser && userProfile) {
        const updated: UserProfile = {
          ...userProfile,
          bookmarks: next,
          updatedAt: new Date().toISOString(),
        };
        setUserProfile(updated);
        void saveUserProfile(updated);
      }
    },
    [bookmarks, currentUser, userProfile]
  );

  const handleOpenAuthor = useCallback(
    (authorId: string) => {
      navigateTo(`/author/${encodeURIComponent(authorId)}`, {
        page: 'author',
        authorId,
      });
    },
    [navigateTo]
  );

  const handlePostComment = async (articleId: string, body: string) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    await postComment({
      id: makeSafeId('cmt'),
      articleId,
      authorUid: currentUser.uid,
      authorName: currentUser.displayName || 'पाठक',
      body,
      status: isAdmin ? 'approved' : 'pending',
      createdAt: new Date().toISOString(),
    });
  };

  const handleSubmitCitizen = async (payload: {
    type: 'citizen_news' | 'correction';
    headline: string;
    details: string;
    location: string;
    articleId?: string;
  }) => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return;
    }
    await submitCitizenReport({
      id: makeSafeId('sub'),
      type: payload.type,
      submitterUid: currentUser.uid,
      submitterName: currentUser.displayName || 'पाठक',
      location: payload.location,
      headline: payload.headline,
      details: payload.details,
      articleId: payload.articleId,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
  };

  const handleSubscribeNewsletter = async (
    email: string
  ): Promise<'subscribed' | 'already_subscribed'> => {
    const result = await subscribeNewsletterEmail(email, 'homepage');
    if (currentUser && userProfile) {
      const updated: UserProfile = {
        ...userProfile,
        email: userProfile.email || email,
        newsletterSubscribed: true,
        updatedAt: new Date().toISOString(),
      };
      setUserProfile(updated);
      void saveUserProfile(updated);
    }
    return result;
  };

  const handleRequestNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionState('unsupported');
      return;
    }
    try {
      const result = await window.Notification.requestPermission();
      setPermissionState(result);
      setPushEnabled(result === 'granted');
    } catch {
      setPermissionState('denied');
    }
  };

  const handleSendTestAlert = async () => {
    const previewAlert: BreakingAlert = {
      id: makeSafeId('preview'),
      headline:
        breakingAlerts[0]?.headline ||
        'ब्रेकिंग अलर्ट: महासमुंद और रायपुर से ताज़ा लाइव अपडेट अब सीधे Firestore रीयल-टाइम सिंक पर उपलब्ध',
      summary:
        'यह आपके ब्राउज़र में ब्रेकिंग न्यूज़ टोस्ट, ध्वनि और पुश नोटिफिकेशन का परीक्षण पूर्वावलोकन है।',
      category: breakingAlerts[0]?.category || 'chhattisgarh',
      location: `${selectedDistrict}, छत्तीसगढ़`,
      articleId: breakingAlerts[0]?.articleId,
      priority: 1,
      active: true,
      timestamp: new Date().toISOString(),
    };
    triggerBreakingNotification(previewAlert);
  };

  const handleOpenAdminRoute = () => {
    if (currentUser && isAdmin) {
      navigateTo('/admin', { page: 'admin' });
    } else {
      navigateTo('/admin/login', { page: 'admin_login' });
    }
  };

  const adminFallback = (
    <div className="min-h-screen flex items-center justify-center bg-[#0D1B3E] text-white text-sm font-bold">
      MediaMintNews Admin CMS लोड हो रहा है...
    </div>
  );

  // ROUTE 1: Dedicated /admin/login page
  if (route.page === 'admin_login') {
    return (
      <Suspense fallback={adminFallback}>
        <AdminLoginPage
          currentUser={currentUser}
          isAdmin={isAdmin}
          authLoading={authLoading}
          onEmailPasswordLogin={handleEmailPasswordLogin}
          onPasswordReset={handlePasswordReset}
          onResendVerification={handleResendVerification}
          onRefreshAuth={handleRefreshAuth}
          onGoogleLogin={handleGoogleLogin}
          onGoogleRedirectLogin={handleGoogleRedirectLogin}
          onLogout={handleLogout}
          onBackToSite={() => navigateTo('/', { page: 'home' })}
          onEnterAdmin={() => navigateTo('/admin', { page: 'admin' })}
        />
      </Suspense>
    );
  }

  // ROUTE 2: Protected /admin CMS Panel
  if (route.page === 'admin') {
    if (authLoading || !currentUser || !isAdmin) {
      return (
        <Suspense fallback={adminFallback}>
          <AdminLoginPage
            currentUser={currentUser}
            isAdmin={isAdmin}
            authLoading={authLoading}
            onEmailPasswordLogin={handleEmailPasswordLogin}
            onPasswordReset={handlePasswordReset}
            onResendVerification={handleResendVerification}
            onRefreshAuth={handleRefreshAuth}
            onGoogleLogin={handleGoogleLogin}
            onGoogleRedirectLogin={handleGoogleRedirectLogin}
            onLogout={handleLogout}
            onBackToSite={() => navigateTo('/', { page: 'home' })}
            onEnterAdmin={() => navigateTo('/admin', { page: 'admin' })}
          />
        </Suspense>
      );
    }

    return (
      <Suspense fallback={adminFallback}>
        <AdminPanel
          currentUser={currentUser}
          staffRole={staffRole}
          articles={cmsArticles}
          alerts={breakingAlerts}
          categories={categories}
          reporters={reporters}
          ads={ads}
          media={media}
          comments={dbComments}
          settings={settings}
          onBackToSite={() => navigateTo('/', { page: 'home' })}
          onPreviewArticle={(article) => {
            isAdminPreviewRef.current = true;
            handleOpenArticle(article);
          }}
          onArticleSaved={handleOptimisticArticleSaved}
          onArticleDeleted={handleOptimisticArticleDeleted}
          onLogout={handleLogout}
        />
      </Suspense>
    );
  }

  // ROUTE 3: Public MediaMintNews Website
  // Strict published lookup by slug first, then document ID fallback (NEVER fall back to [0] on 404!)
  const activeArticle =
    route.page === 'article'
      ? findArticleBySlugOrId(allPublicArticles, route.articleId)
      : null;

  const activeAuthor =
    route.page === 'author'
      ? reporters.find((r) => r.id === route.authorId) ||
        (route.authorId === 'editorial-desk' ? EDITORIAL_DESK_REPORTER : null)
      : null;

  const activeDistrict =
    route.page === 'district' ? findDistrictBySlug(route.slug) : null;

  const activeHeaderCategory =
    route.page === 'home'
      ? 'home'
      : route.page === 'district'
      ? 'chhattisgarh'
      : route.page === 'category'
      ? route.slug
      : route.page === 'article' && activeArticle
      ? activeArticle.category
      : route.page === 'video'
      ? 'video'
      : '';

  const mobileActiveTab: 'home' | 'video' | 'bookmarks' | 'alerts' | 'search' =
    alertsDrawerOpen
      ? 'alerts'
      : route.page === 'search'
      ? 'search'
      : route.page === 'video'
      ? 'video'
      : route.page === 'bookmarks'
      ? 'bookmarks'
      : 'home';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#F4F6FA] dark:bg-[#0B1120] text-[#0D1B3E] dark:text-slate-100 transition-colors">
      <PWAStatusBanners
        isOffline={isOffline}
        updateAvailable={updateAvailable}
        onApplyUpdate={applyUpdate}
        onDismissUpdate={dismissUpdate}
      />

      <PortalHeader
        settings={settings}
        categories={categories}
        activeCategory={activeHeaderCategory}
        selectedDistrict={selectedDistrict}
        language={language}
        darkMode={darkMode}
        searchQuery={searchQuery}
        unreadAlerts={unreadAlerts}
        onNavigateHome={() => navigateTo('/', { page: 'home' })}
        onSelectCategory={handleSelectCategory}
        onSelectDistrict={handleOpenDistrict}
        onToggleLanguage={() =>
          setLanguage((prev) => (prev === 'hi' ? 'en' : 'hi'))
        }
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onSearchChange={setSearchQuery}
        onSearchSubmit={() => navigateTo('/search', { page: 'search' })}
        onOpenAlerts={() => {
          setAlertsDrawerOpen(true);
          setUnreadAlerts(0);
        }}
        onOpenCitizen={() => {
          setCitizenMode('citizen_news');
          setCorrectionArticle(null);
          setCitizenOpen(true);
        }}
        onOpenInfoPage={handleOpenInfoPage}
      />

      <BreakingTicker
        alerts={breakingAlerts}
        settings={settings}
        onSelectAlert={handleSelectAlert}
      />

      <main className="flex-1 w-full min-w-0">
        {route.page === 'home' && (
          <HomePortal
            articles={allPublicArticles}
            recentArticles={recentArticles}
            categories={categories}
            ads={ads}
            settings={settings}
            language={language}
            selectedDistrict={selectedDistrict}
            onSelectDistrict={handleOpenDistrict}
            onSetPreferredDistrict={handleSetPreferredDistrict}
            onOpenArticle={handleOpenArticle}
            onSelectCategory={handleSelectCategory}
            onPlayVideo={(art) => setVideoArticle(art)}
            onOpenCitizen={() => {
              setCitizenMode('citizen_news');
              setCorrectionArticle(null);
              setCitizenOpen(true);
            }}
            onOpenAdvertise={() => handleOpenInfoPage('advertise')}
            onOpenRashifal={() => navigateTo('/rashifal', { page: 'rashifal' })}
            onSubscribeNewsletter={handleSubscribeNewsletter}
          />
        )}

        {route.page === 'rashifal' && (
          <DailyUtilityHub
            standalone
            articles={allPublicArticles}
            settings={settings}
            language={language}
            onBack={() => navigateTo('/', { page: 'home' })}
            onOpenArticle={handleOpenArticle}
            onSelectCategory={handleSelectCategory}
          />
        )}

        {route.page === 'article' && activeArticle && (
          <ArticleDetailPage
            article={activeArticle}
            allArticles={allPublicArticles}
            categories={categories}
            reporters={reporters}
            comments={dbComments}
            ads={ads}
            settings={settings}
            language={language}
            currentUser={currentUser}
            isBookmarked={bookmarks.includes(activeArticle.id)}
            onBack={() => navigateTo('/', { page: 'home' })}
            onOpenArticle={handleOpenArticle}
            onOpenAuthor={handleOpenAuthor}
            onSelectCategory={handleSelectCategory}
            onSelectDistrict={handleOpenDistrict}
            onToggleBookmark={handleToggleBookmark}
            onPostComment={handlePostComment}
            onOpenCorrection={(art) => {
              setCitizenMode('correction');
              setCorrectionArticle(art);
              setCitizenOpen(true);
            }}
            onOpenAdvertise={() => handleOpenInfoPage('advertise')}
            onOpenInfoPage={handleOpenInfoPage}
            onRequestLogin={() => setAuthModalOpen(true)}
          />
        )}

        {route.page === 'article' && !activeArticle && !dbArticlesLoaded && (
          <div className="max-w-[1280px] mx-auto px-4 py-16 text-center text-slate-500 text-sm font-semibold">
            समाचार लोड हो रहा है...
          </div>
        )}

        {route.page === 'article' && !activeArticle && dbArticlesLoaded && (
          <NotFoundPage
            requestedPath={`/news/${route.articleId}`}
            latestArticles={allPublicArticles}
            categories={categories}
            language={language}
            onNavigateHome={() => navigateTo('/', { page: 'home' })}
            onOpenSearch={(q) => {
              if (typeof q === 'string') setSearchQuery(q);
              navigateTo('/search', { page: 'search' });
            }}
            onSelectCategory={handleSelectCategory}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {route.page === 'author' && activeAuthor && (
          <AuthorProfilePage
            reporter={activeAuthor}
            articles={allPublicArticles}
            categories={categories}
            language={language}
            onBack={() => navigateTo('/', { page: 'home' })}
            onOpenArticle={handleOpenArticle}
            onSelectCategory={handleSelectCategory}
          />
        )}

        {route.page === 'author' && !activeAuthor && (
          <NotFoundPage
            requestedPath={`/author/${route.authorId}`}
            latestArticles={allPublicArticles}
            categories={categories}
            language={language}
            onNavigateHome={() => navigateTo('/', { page: 'home' })}
            onOpenSearch={(q) => {
              if (typeof q === 'string') setSearchQuery(q);
              navigateTo('/search', { page: 'search' });
            }}
            onSelectCategory={handleSelectCategory}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {(route.page === 'category' ||
          route.page === 'video' ||
          route.page === 'search' ||
          route.page === 'bookmarks') && (
          <CategoryArchivePage
            mode={route.page}
            categorySlug={route.page === 'category' ? route.slug : undefined}
            subcategory={
              route.page === 'category' ? route.subcategory : undefined
            }
            initialPage={route.page === 'category' ? route.pageNum || 1 : 1}
            searchQuery={searchQuery}
            articles={allPublicArticles}
            categories={categories}
            ads={ads}
            settings={settings}
            bookmarks={bookmarks}
            language={language}
            onOpenArticle={handleOpenArticle}
            onPlayVideo={(art) => setVideoArticle(art)}
            onSelectCategory={handleSelectCategory}
            onSearchChange={setSearchQuery}
            onNavigateHome={() => navigateTo('/', { page: 'home' })}
            onPageChange={(nextPage) => {
              if (route.page !== 'category') return;
              const params = new URLSearchParams();
              if (route.subcategory) params.set('sub', route.subcategory);
              if (nextPage > 1) params.set('page', String(nextPage));
              const qs = params.toString();
              const nextPath = `/category/${encodeURIComponent(route.slug)}${qs ? `?${qs}` : ''}`;
              navigateTo(nextPath, {
                page: 'category',
                slug: route.slug,
                subcategory: route.subcategory,
                pageNum: nextPage > 1 ? nextPage : undefined,
              });
            }}
            onOpenAdvertise={() => handleOpenInfoPage('advertise')}
          />
        )}

        {route.page === 'district' && activeDistrict && (
          <DistrictPage
            district={activeDistrict}
            articles={allPublicArticles}
            categories={categories}
            language={language}
            preferredDistrict={selectedDistrict}
            onBack={() => navigateTo('/', { page: 'home' })}
            onSelectDistrict={handleOpenDistrict}
            onSetPreferredDistrict={handleSetPreferredDistrict}
            onOpenArticle={handleOpenArticle}
            onSelectCategory={handleSelectCategory}
          />
        )}

        {route.page === 'district' && !activeDistrict && (
          <NotFoundPage
            requestedPath={`/district/${route.slug}`}
            latestArticles={allPublicArticles}
            categories={categories}
            language={language}
            onNavigateHome={() => navigateTo('/', { page: 'home' })}
            onOpenSearch={(q) => {
              if (typeof q === 'string') setSearchQuery(q);
              navigateTo('/search', { page: 'search' });
            }}
            onSelectCategory={handleSelectCategory}
            onOpenArticle={handleOpenArticle}
          />
        )}

        {route.page === 'info' && (
          <TrustInfoPage
            page={route.infoPage}
            settings={settings}
            onBack={() => navigateTo('/', { page: 'home' })}
            onOpenCitizen={() => {
              setCitizenMode('citizen_news');
              setCorrectionArticle(null);
              setCitizenOpen(true);
            }}
            onOpenConsentSettings={() => setConsentModalOpen(true)}
          />
        )}

        {route.page === 'not_found' && (
          <NotFoundPage
            requestedPath={route.path}
            latestArticles={allPublicArticles}
            categories={categories}
            language={language}
            onNavigateHome={() => navigateTo('/', { page: 'home' })}
            onOpenSearch={(q) => {
              if (typeof q === 'string') setSearchQuery(q);
              navigateTo('/search', { page: 'search' });
            }}
            onSelectCategory={handleSelectCategory}
            onOpenArticle={handleOpenArticle}
          />
        )}
      </main>

      <PortalFooter
        settings={settings}
        onNavigateHome={() => navigateTo('/', { page: 'home' })}
        onSelectCategory={handleSelectCategory}
        onSelectDistrict={handleOpenDistrict}
        onOpenCitizen={() => {
          setCitizenMode('citizen_news');
          setCorrectionArticle(null);
          setCitizenOpen(true);
        }}
        onOpenInfoPage={handleOpenInfoPage}
        onOpenRashifal={() => navigateTo('/rashifal', { page: 'rashifal' })}
        onOpenConsentSettings={() => setConsentModalOpen(true)}
      />

      <ConsentBanner
        consent={consentPrefs}
        forceOpen={consentModalOpen}
        onClose={() => setConsentModalOpen(false)}
        onUpdate={(prefs) => setConsentPrefs(prefs)}
        onOpenPrivacy={handleOpenInfoPage}
      />

      <MobileBottomNav
        activeTab={mobileActiveTab}
        unreadAlerts={unreadAlerts}
        bookmarkCount={bookmarks.length}
        onSelect={(tab) => {
          if (tab === 'home') navigateTo('/', { page: 'home' });
          else if (tab === 'video') navigateTo('/video', { page: 'video' });
          else if (tab === 'bookmarks')
            navigateTo('/bookmarks', { page: 'bookmarks' });
          else if (tab === 'alerts') {
            setAlertsDrawerOpen(true);
            setUnreadAlerts(0);
          } else if (tab === 'search') {
            navigateTo('/search', { page: 'search' });
          }
        }}
      />

      {/* Interactive Modals & Drawers */}
      <AlertDrawer
        open={alertsDrawerOpen}
        onClose={() => setAlertsDrawerOpen(false)}
        alerts={breakingAlerts}
        pushEnabled={pushEnabled}
        soundEnabled={soundEnabled}
        permissionState={permissionState}
        onRequestPermission={handleRequestNotificationPermission}
        onToggleSound={() => setSoundEnabled((prev) => !prev)}
        onSendTestAlert={handleSendTestAlert}
        onSelectAlert={handleSelectAlert}
      />

      <CitizenModal
        key={`${citizenMode}-${correctionArticle?.id || 'new'}`}
        open={citizenOpen}
        mode={citizenMode}
        article={correctionArticle}
        currentUser={currentUser}
        onClose={() => setCitizenOpen(false)}
        onRequestLogin={() => {
          setCitizenOpen(false);
          setAuthModalOpen(true);
        }}
        onSubmit={handleSubmitCitizen}
      />

      <VideoPlayerModal
        article={videoArticle}
        onClose={() => setVideoArticle(null)}
        onReadFull={handleOpenArticle}
      />

      <ReaderProfileModal
        open={authModalOpen}
        currentUser={currentUser}
        userProfile={userProfile}
        isAdmin={isAdmin}
        bookmarkCount={bookmarks.length}
        onClose={() => setAuthModalOpen(false)}
        onGoogleLogin={handleGoogleLogin}
        onLogout={handleLogout}
        onOpenBookmarks={() => navigateTo('/bookmarks', { page: 'bookmarks' })}
        onOpenAdmin={handleOpenAdminRoute}
      />

      <BreakingToast
        alert={activeToast}
        categories={categories}
        language={language}
        onDismiss={() => setActiveToast(null)}
        onRead={handleSelectAlert}
      />
    </div>
  );
}
