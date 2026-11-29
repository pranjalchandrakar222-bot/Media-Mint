import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { X } from 'lucide-react';
import {
  auth,
  logoutUser,
  signInWithGoogle,
  SUPER_ADMIN_EMAIL,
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
  checkAdminRole,
  fetchUserProfile,
  makeSafeId,
  postComment,
  saveArticle,
  saveUserProfile,
  seedCatalogToFirestore,
  submitCitizenReport,
  subscribeAdvertisements,
  subscribeArticles,
  subscribeBreakingAlerts,
  subscribeCategories,
  subscribeComments,
  subscribeMedia,
  subscribeReporters,
  subscribeSiteSettings,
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
import { playAlertChime } from './utils/formatters';
import { PortalHeader } from './components/PortalHeader';
import { BreakingTicker } from './components/BreakingTicker';
import { HomePortal } from './components/HomePortal';
import { ArticleDetailPage } from './components/ArticleDetailPage';
import { CategoryArchivePage } from './components/CategoryArchivePage';
import { PortalFooter } from './components/PortalFooter';
import type { InfoPageType } from './components/PortalFooter';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  AlertDrawer,
  CitizenModal,
  ReaderProfileModal,
  VideoPlayerModal,
} from './components/PortalModals';
import { fetchOptionalCorsRssArticles } from './services/rssService';
import { BreakingToast } from './components/BreakingToast';
import { AdminLoginPage } from './components/admin/AdminLoginPage';
import { AdminPanel } from './components/admin/AdminPanel';

type RouteState =
  | { page: 'home' }
  | { page: 'admin_login' }
  | { page: 'admin' }
  | { page: 'article'; articleId: string }
  | { page: 'category'; slug: string; subcategory?: string }
  | { page: 'video' }
  | { page: 'search' }
  | { page: 'bookmarks' };

function parsePathname(pathname: string, search: string): RouteState {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (clean === '/admin/login') return { page: 'admin_login' };
  if (clean === '/admin' || clean.startsWith('/admin/')) return { page: 'admin' };
  if (clean === '/video') return { page: 'video' };
  if (clean === '/search') return { page: 'search' };
  if (clean === '/bookmarks') return { page: 'bookmarks' };
  if (clean.startsWith('/news/')) {
    const articleId = decodeURIComponent(clean.slice('/news/'.length));
    if (articleId) return { page: 'article', articleId };
  }
  if (clean.startsWith('/category/')) {
    const slug = decodeURIComponent(clean.slice('/category/'.length));
    const sub = params.get('sub') || undefined;
    if (slug) return { page: 'category', slug, subcategory: sub };
  }
  return { page: 'home' };
}

function loadLocalBookmarks(): string[] {
  try {
    const raw = localStorage.getItem('mmn_bookmarks');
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
  const [selectedDistrict, setSelectedDistrict] = useState<string>('महासमुंद');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Auth & RBAC state
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [staffRole, setStaffRole] = useState<AdminStaffRole>('Editor');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [localBookmarks, setLocalBookmarks] = useState<string[]>(loadLocalBookmarks);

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
  const [infoModal, setInfoModal] = useState<InfoPageType | null>(null);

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
      setRoute(parsePathname(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Firebase Auth & RBAC resolution
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setIsAdmin(false);
        setStaffRole('Editor');
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      const isSuperAdmin =
        user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase() &&
        Boolean(user.emailVerified);

      if (isSuperAdmin) {
        setIsAdmin(true);
        setStaffRole('Super Admin');
      } else {
        const record = await checkAdminRole(user.uid);
        if (record && record.active) {
          setIsAdmin(true);
          setStaffRole(record.role);
        } else {
          setIsAdmin(false);
          setStaffRole('Editor');
        }
      }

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

  // Firestore real-time subscriptions (Spark-plan native, zero Express server required)
  useEffect(() => {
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
          // Sort newest first and notify reader with the latest breaking headline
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
      subscribeSiteSettings(setDbSettings),
      subscribeComments(isAdmin, setDbComments),
    ];

    // Subscribe to Media Library only for authenticated admins to conserve Spark read quota
    if (isAdmin) {
      unsubs.push(subscribeMedia(setDbMedia));
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [isAdmin, triggerBreakingNotification]);

  // Auto-seed Firestore once if Super Admin signs in and Firestore is empty or missing latest 33-district / clean-image batch
  useEffect(() => {
    if (!isAdmin || !dbArticlesLoaded || autoSeededRef.current) return;
    const alreadySyncedV4 = (() => {
      try {
        return localStorage.getItem('mmn_catalog_v4_synced') === '1';
      } catch {
        return false;
      }
    })();
    if (
      dbArticles.length === 0 ||
      (dbArticles.length < DEFAULT_ARTICLES.length && !alreadySyncedV4) ||
      !alreadySyncedV4
    ) {
      autoSeededRef.current = true;
      void seedCatalogToFirestore()
        .then(() => {
          try {
            localStorage.setItem('mmn_catalog_v4_synced', '1');
          } catch {
            // Ignore storage errors
          }
        })
        .catch(() => {
          autoSeededRef.current = false;
        });
    }
  }, [isAdmin, dbArticlesLoaded, dbArticles.length]);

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

  // Effective live collections (Firestore primary; upgrades stale agency-watermarked or duplicate seed images automatically)
  const cmsArticles = useMemo(() => {
    if (dbArticles.length === 0) return DEFAULT_ARTICLES;

    const seedById = new Map(DEFAULT_ARTICLES.map((a) => [a.id, a]));
    const knownPortalImageSet = new Set<string>(Object.values(PORTAL_IMAGES));
    const removedAgencyImages = new Set<string>([
      '/assets/aistudio/image_459e7859.png',
      '/assets/aistudio/image_6c7a15d9.png',
      '/assets/aistudio/image_2159b2cc.png',
    ]);

    const normalizedDb = dbArticles.map((art) => {
      const seed = seedById.get(art.id);
      if (!seed) {
        if (art.imageUrl && removedAgencyImages.has(art.imageUrl)) {
          return {
            ...art,
            imageUrl: PORTAL_IMAGES.mahasamundWorkers,
            imageCredit: 'MediaMintNews ब्यूरो',
          };
        }
        return art;
      }

      const img = art.imageUrl || '';
      const hasRemovedAgencyImage = Boolean(img) && removedAgencyImages.has(img);
      const hasOldDuplicateSeedImage =
        Boolean(img) &&
        img !== seed.imageUrl &&
        knownPortalImageSet.has(img);

      if (hasRemovedAgencyImage || hasOldDuplicateSeedImage) {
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
    const missingSeed = DEFAULT_ARTICLES.filter((d) => !dbIds.has(d.id));
    if (missingSeed.length > 0) {
      return [...normalizedDb, ...missingSeed].sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
    }
    return normalizedDb;
  }, [dbArticles]);
  const allPublicArticles = useMemo(() => {
    const ids = new Set(cmsArticles.map((a) => a.id));
    return [...cmsArticles, ...wireArticles.filter((w) => !ids.has(w.id))];
  }, [cmsArticles, wireArticles]);

  const categories = useMemo(() => {
    const base = dbCategories.length > 0 ? dbCategories : DEFAULT_CATEGORIES;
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

  const breakingAlerts =
    dbAlerts.length > 0 ? dbAlerts : DEFAULT_BREAKING_ALERTS;

  // Keep browser tab title consistently synced with MediaMintNews branding across routes
  useEffect(() => {
    const brand = settings.siteName?.trim() || 'MediaMintNews';
    if (route.page === 'home') {
      document.title = brand;
    } else if (route.page === 'admin_login') {
      document.title = `Admin Login | ${brand}`;
    } else if (route.page === 'admin') {
      document.title = `Admin CMS | ${brand}`;
    } else if (route.page === 'article') {
      const art = allPublicArticles.find((a) => a.id === route.articleId);
      document.title = art ? `${art.seoTitle || art.title} | ${brand}` : brand;
    } else if (route.page === 'category') {
      const cat = categories.find((c) => c.slug === route.slug);
      document.title = cat ? `${cat.nameHi} | ${brand}` : brand;
    } else if (route.page === 'video') {
      document.title = `वीडियो न्यूज़ | ${brand}`;
    } else if (route.page === 'search') {
      document.title = `खोजें | ${brand}`;
    } else if (route.page === 'bookmarks') {
      document.title = `सेव खबरें | ${brand}`;
    }
  }, [route, settings.siteName, allPublicArticles, categories]);

  const bookmarks = userProfile?.bookmarks ?? localBookmarks;

  // Actions
  const handleGoogleLogin = async () => {
    await signInWithGoogle();
  };

  const handleLogout = async () => {
    await logoutUser();
    if (route.page === 'admin') {
      navigateTo('/admin/login', { page: 'admin_login' });
    }
  };

  const handleOpenArticle = useCallback(
    (article: Article) => {
      navigateTo(`/news/${encodeURIComponent(article.id)}`, {
        page: 'article',
        articleId: article.id,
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

      // Increment view count when admin is browsing own CMS catalog
      if (isAdmin && dbArticles.some((a) => a.id === article.id)) {
        void saveArticle({ ...article, views: (article.views || 0) + 1 }).catch(() => {});
      }
    },
    [currentUser, userProfile, isAdmin, dbArticles, navigateTo]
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
      status: 'approved',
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

  const handleSubscribeNewsletter = (email: string) => {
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

  // ROUTE 1: Dedicated /admin/login page
  if (route.page === 'admin_login') {
    return (
      <AdminLoginPage
        currentUser={currentUser}
        isAdmin={isAdmin}
        authLoading={authLoading}
        onGoogleLogin={handleGoogleLogin}
        onLogout={handleLogout}
        onBackToSite={() => navigateTo('/', { page: 'home' })}
        onEnterAdmin={() => navigateTo('/admin', { page: 'admin' })}
      />
    );
  }

  // ROUTE 2: Protected /admin CMS Panel
  if (route.page === 'admin') {
    if (authLoading || !currentUser || !isAdmin) {
      return (
        <AdminLoginPage
          currentUser={currentUser}
          isAdmin={isAdmin}
          authLoading={authLoading}
          onGoogleLogin={handleGoogleLogin}
          onLogout={handleLogout}
          onBackToSite={() => navigateTo('/', { page: 'home' })}
          onEnterAdmin={() => navigateTo('/admin', { page: 'admin' })}
        />
      );
    }

    return (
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
        onLogout={handleLogout}
      />
    );
  }

  // ROUTE 3: Public MediaMintNews Website
  const activeArticle =
    route.page === 'article'
      ? allPublicArticles.find((a) => a.id === route.articleId) ||
        allPublicArticles[0]
      : null;

  const activeHeaderCategory =
    route.page === 'home'
      ? 'home'
      : route.page === 'category'
      ? route.slug
      : route.page === 'article' && activeArticle
      ? activeArticle.category
      : route.page === 'video'
      ? 'video'
      : '';

  const mobileActiveTab: 'home' | 'video' | 'bookmarks' | 'alerts' | 'profile' =
    alertsDrawerOpen
      ? 'alerts'
      : authModalOpen
      ? 'profile'
      : route.page === 'video'
      ? 'video'
      : route.page === 'bookmarks'
      ? 'bookmarks'
      : 'home';

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[#F4F6FA] dark:bg-[#0B1120] text-[#0D1B3E] dark:text-slate-100 transition-colors">
      <PortalHeader
        settings={settings}
        categories={categories}
        activeCategory={activeHeaderCategory}
        selectedDistrict={selectedDistrict}
        language={language}
        darkMode={darkMode}
        searchQuery={searchQuery}
        unreadAlerts={unreadAlerts}
        currentUser={currentUser}
        isAdmin={isAdmin}
        onNavigateHome={() => navigateTo('/', { page: 'home' })}
        onSelectCategory={handleSelectCategory}
        onSelectDistrict={setSelectedDistrict}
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
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenAdmin={handleOpenAdminRoute}
        onOpenCitizen={() => {
          setCitizenMode('citizen_news');
          setCorrectionArticle(null);
          setCitizenOpen(true);
        }}
        onOpenInfoPage={(page) => setInfoModal(page)}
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
            categories={categories}
            ads={ads}
            settings={settings}
            language={language}
            onOpenArticle={handleOpenArticle}
            onSelectCategory={handleSelectCategory}
            onPlayVideo={(art) => setVideoArticle(art)}
            onOpenCitizen={() => {
              setCitizenMode('citizen_news');
              setCorrectionArticle(null);
              setCitizenOpen(true);
            }}
            onOpenAdvertise={() => setInfoModal('advertise')}
            onSubscribeNewsletter={handleSubscribeNewsletter}
          />
        )}

        {route.page === 'article' && activeArticle && (
          <ArticleDetailPage
            article={activeArticle}
            allArticles={allPublicArticles}
            categories={categories}
            comments={dbComments}
            ads={ads}
            language={language}
            currentUser={currentUser}
            isBookmarked={bookmarks.includes(activeArticle.id)}
            onBack={() => navigateTo('/', { page: 'home' })}
            onOpenArticle={handleOpenArticle}
            onSelectCategory={handleSelectCategory}
            onToggleBookmark={handleToggleBookmark}
            onPostComment={handlePostComment}
            onOpenCorrection={(art) => {
              setCitizenMode('correction');
              setCorrectionArticle(art);
              setCitizenOpen(true);
            }}
            onOpenAdvertise={() => setInfoModal('advertise')}
            onRequestLogin={() => setAuthModalOpen(true)}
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
            searchQuery={searchQuery}
            articles={allPublicArticles}
            categories={categories}
            ads={ads}
            bookmarks={bookmarks}
            language={language}
            onOpenArticle={handleOpenArticle}
            onPlayVideo={(art) => setVideoArticle(art)}
            onSelectCategory={handleSelectCategory}
            onSearchChange={setSearchQuery}
            onOpenAdvertise={() => setInfoModal('advertise')}
          />
        )}
      </main>

      <PortalFooter
        settings={settings}
        onNavigateHome={() => navigateTo('/', { page: 'home' })}
        onSelectCategory={handleSelectCategory}
        onOpenAdmin={handleOpenAdminRoute}
        onOpenCitizen={() => {
          setCitizenMode('citizen_news');
          setCorrectionArticle(null);
          setCitizenOpen(true);
        }}
        onOpenInfoPage={(page) => setInfoModal(page)}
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
          } else if (tab === 'profile') {
            setAuthModalOpen(true);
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

      {/* Institutional & Google AdSense Compliance Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInfoModal(null);
          }}
        >
          <div className="w-full max-w-lg max-h-[85vh] flex flex-col bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#0D1B3E] text-white flex items-center justify-between shrink-0">
              <h2 className="text-[17px] font-extrabold">
                {infoModal === 'about'
                  ? 'MediaMintNews — हमारे बारे में (About Us)'
                  : infoModal === 'advertise'
                  ? 'MediaMintNews पर विज्ञापन दें'
                  : infoModal === 'privacy'
                  ? 'गोपनीयता नीति (Privacy Policy)'
                  : infoModal === 'disclaimer'
                  ? 'अस्वीकरण (Disclaimer)'
                  : infoModal === 'terms'
                  ? 'नियम एवं शर्तें (Terms & Conditions)'
                  : infoModal === 'editorial'
                  ? 'संपादकीय एवं फैक्ट-चेक नीति'
                  : 'संपर्क एवं शिकायत निवारण (Contact Us)'}
              </h2>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                aria-label="बंद करें"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed overflow-y-auto">
              {infoModal === 'about' && (
                <>
                  <p>
                    <strong>MediaMintNews — “हर खबर, एक नई नज़र”</strong>{' '}
                    छत्तीसगढ़ (महासमुंद, रायपुर, बिलासपुर, दुर्ग, बस्तर) सहित देश
                    और दुनिया की निष्पक्ष, तेज़ और प्रमाणिक हिंदी पत्रकारिता का
                    स्वतंत्र डिजिटल समाचार मंच है।
                  </p>
                  <p>
                    हमारी संपादकीय टीम स्थानीय जनसमस्याओं, राष्ट्रीय नीतियों,
                    अर्थव्यवस्था, शिक्षा, सरकारी नौकरी, खेल और विज्ञान से जुड़ी
                    मौलिक व तथ्य-आधारित खबरें सरल हिंदी में प्रस्तुत करती है।
                  </p>
                  <p>
                    <strong>प्रधान संपादक:</strong> प्रांजल चंद्राकर ·{' '}
                    <strong>संपादकीय मुख्यालय:</strong> महासमुंद एवं रायपुर,
                    छत्तीसगढ़
                  </p>
                </>
              )}
              {infoModal === 'privacy' && (
                <>
                  <p>
                    MediaMintNews अपने पाठकों की निजता का पूर्ण सम्मान करता है।
                    यह गोपनीयता नीति बताती है कि हमारी वेबसाइट पर किस प्रकार की
                    जानकारी एकत्र की जाती है और उसका उपयोग कैसे होता है।
                  </p>
                  <p>
                    <strong>कुकीज़ और Google AdSense विज्ञापन:</strong> Google सहित
                    तृतीय-पक्ष विज्ञापन प्रदाता पाठकों को उनकी रुचि के अनुसार
                    प्रासंगिक विज्ञापन दिखाने हेतु कुकीज़ (DART Cookie) का उपयोग
                    कर सकते हैं। पाठक Google Ads Settings पर जाकर पर्सनलाइज्ड
                    विज्ञापन कभी भी बंद कर सकते हैं।
                  </p>
                  <p>
                    <strong>लॉगिन एवं बुकमार्क डेटा:</strong> यदि आप Google
                    साइन-इन द्वारा बुकमार्क, न्यूज़लेटर या टिप्पणी सेवा का उपयोग
                    करते हैं, तो आपका नाम व ईमेल केवल आपकी प्रोफ़ाइल सुविधा के
                    लिए सुरक्षित Firebase प्रणाली में संग्रहित रहता है और किसी
                    अनधिकृत पक्ष को नहीं बेचा जाता।
                  </p>
                </>
              )}
              {infoModal === 'disclaimer' && (
                <>
                  <p>
                    MediaMintNews पर प्रकाशित सभी समाचार, विश्लेषण और सूचनाएं
                    सत्यापित आधिकारिक स्रोतों, प्रेस विज्ञप्तियों और ग्राउंड
                    रिपोर्टिंग के आधार पर सद्भावनापूर्वक प्रस्तुत की जाती हैं।
                  </p>
                  <p>
                    स्वास्थ्य, निवेश, शेयर बाजार या प्रतियोगी परीक्षाओं से जुड़ी
                    रिपोर्ट्स केवल सामान्य जानकारी के लिए हैं; किसी भी वित्तीय
                    या चिकित्सकीय निर्णय से पहले संबंधित विशेषज्ञ या आधिकारिक
                    अधिसूचना अवश्य जांचें।
                  </p>
                  <p>
                    किसी भी लेख में तथ्यात्मक त्रुटि मिलने पर पाठक “सुधार सुझाव”
                    बटन या {settings.contactEmail} के माध्यम से हमें सूचित कर
                    सकते हैं।
                  </p>
                </>
              )}
              {infoModal === 'terms' && (
                <>
                  <p>
                    MediaMintNews वेबसाइट का उपयोग करके आप इन शर्तों से सहमत होते
                    हैं। इस पोर्टल पर प्रकाशित सभी मौलिक हिंदी आलेख, संपादकीय और
                    ग्राफिक्स MediaMintNews की बौद्धिक संपदा हैं; बिना पूर्व
                    अनुमति के इनकी पूर्ण प्रतिलिपि या व्यावसायिक पुनर्प्रकाशन
                    वर्जित है।
                  </p>
                  <p>
                    टिप्पणी अनुभाग में पाठकों से शालीन, तथ्यपूर्ण और कानून-सम्मत
                    भाषा की अपेक्षा की जाती है। अभद्र, भ्रामक या स्पैम सामग्री को
                    संपादकीय मॉडरेशन द्वारा हटाया जा सकता है।
                  </p>
                </>
              )}
              {infoModal === 'editorial' && (
                <>
                  <p>
                    MediaMintNews स्वतंत्र, गैर-दलीय और जनहितकारी पत्रकारिता के
                    सिद्धांतों का पालन करता है। प्रत्येक समाचार के प्रकाशन से पूर्व
                    कम से कम दो विश्वसनीय स्रोतों या आधिकारिक अधिसूचना से तथ्य
                    सत्यापन किया जाता है।
                  </p>
                  <p>
                    हमारे <strong>फैक्ट चेक डेस्क</strong> पर सोशल मीडिया के
                    वायरल दावों की साक्ष्य-आधारित जांच की जाती है। किसी भी प्रमाणित
                    त्रुटि को पारदर्शी रूप से “अपडेट” नोट के साथ सुधारा जाता है।
                  </p>
                </>
              )}
              {infoModal === 'advertise' && (
                <>
                  <p>
                    छत्तीसगढ़ और राष्ट्रीय हिंदी पाठकों तक अपने ब्रांड, संस्थान या
                    अभियान को पहुँचाने के लिए MediaMintNews पर होमपेज बैनर,
                    साइडबार और इन-आर्टिकल विज्ञापन उपलब्ध हैं।
                  </p>
                  <p className="font-semibold text-[#0D1B3E] dark:text-white">
                    विज्ञापन संपर्क: {settings.contactEmail} ·{' '}
                    {settings.contactPhone}
                  </p>
                </>
              )}
              {infoModal === 'contact' && (
                <>
                  <p>
                    समाचार सुझाव, प्रेस विज्ञप्ति, संपादकीय सुधार या शिकायत निवारण
                    (IT Rules 2021 Grievance Redressal) के लिए संपर्क करें:
                  </p>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0F172A] space-y-1 text-[13.5px]">
                    <p>
                      <strong>संपादकीय कार्यालय:</strong> महासमुंद एवं रायपुर,
                      छत्तीसगढ़
                    </p>
                    <p>
                      <strong>शिकायत अधिकारी:</strong> संपादकीय डेस्क,
                      MediaMintNews
                    </p>
                    <p>
                      <strong>ईमेल:</strong> {settings.contactEmail}
                    </p>
                    <p>
                      <strong>हेल्पलाइन:</strong> {settings.contactPhone}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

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
