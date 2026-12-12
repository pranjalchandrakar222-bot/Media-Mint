export type ArticleStatus =
  | 'draft'
  | 'ai_assisted'
  | 'pending'
  | 'approved'
  | 'published'
  | 'scheduled';

export type ArticleContentType =
  | 'news'
  | 'analysis'
  | 'opinion'
  | 'fact_check'
  | 'dpr';

export interface ArticleRevisionEntry {
  updatedAt: string;
  editor: string;
  summary: string;
}

export interface ArticleCorrectionEntry {
  date: string;
  note: string;
  correctedBy?: string;
}

export type AdminStaffRole =
  | 'Super Admin'
  | 'Admin'
  | 'Editor-in-Chief'
  | 'Editor'
  | 'Reporter'
  | 'Sub Editor'
  | 'SEO Manager'
  | 'Ad Manager'
  | 'Moderator';

export type AdSlot =
  | 'header'
  | 'homepage'
  | 'sidebar'
  | 'in-article'
  | 'below-article'
  | 'footer';

export type LanguageMode = 'hi' | 'en';

export interface Article {
  id: string;
  slug: string;
  title: string;
  subheadline: string;
  summary: string;
  content: string[];
  category: string;
  subcategory?: string;
  /** Canonical Chhattisgarh district name (when relevant to any of the 33 CG districts) */
  district?: string;
  /** Official government department for DPR / administrative reports */
  department?: string;
  location: string;
  authorName: string;
  authorId?: string;
  source: string;
  /** Direct verifiable reference URL for editorial attribution */
  sourceUrl?: string;
  /** Editorial classification badge: news, analysis, opinion, fact_check, or dpr */
  contentType?: ArticleContentType;
  /** Original real-world event date (YYYY-MM-DD) when published/updated on a later date */
  eventDate?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  imageAlt?: string;
  imageCaption?: string;
  imageCredit?: string;
  imageFocalPoint?: string;
  socialImageUrl?: string;
  videoUrl?: string;
  videoDuration?: string;
  tags: string[];
  references?: string[];
  status: ArticleStatus;
  isFeatured: boolean;
  isBreaking: boolean;
  isTrending: boolean;
  isPinned: boolean;
  isEditorPick: boolean;
  isVideo: boolean;
  isDemo?: boolean;
  factCheckVerdict?: string;
  /** Historical/legacy view count preserved for existing records */
  views: number;
  /** Verified real Firestore-tracked page views (starts at 0, incremented atomically on deduplicated public visits) */
  verifiedViews?: number;
  readMinutes: number;
  seoTitle?: string;
  seoDescription?: string;
  focusKeyword?: string;
  correctionNote?: string;
  /** Structured editorial correction history displayed transparently to readers */
  correctionHistory?: ArticleCorrectionEntry[];
  /** Editorial revision audit trail (max 20 entries) */
  revisionHistory?: ArticleRevisionEntry[];
  publishedAt: string;
  scheduledFor?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type AnalyticsDateRange = 'today' | 'yesterday' | '7d' | '30d' | 'all';

export interface ArticleViewEvent {
  id: string;
  articleId: string;
  articleSlug: string;
  category: string;
  /** IST calendar day key in YYYY-MM-DD format */
  dateKey: string;
  /** Non-PII random per-session hash (no IP, no geolocation, no personal data) */
  sessionHash: string;
  eventType: 'page_view';
  timestamp: string;
}

export interface ArticleAnalyticsRow {
  article: Article;
  verifiedViews: number;
  rangeViews: number;
  legacyViews: number;
}

export interface CategoryAnalyticsRow {
  slug: string;
  nameHi: string;
  articleCount: number;
  verifiedViews: number;
  rangeViews: number;
  legacyViews: number;
}

export interface DailyAnalyticsPoint {
  dateKey: string;
  views: number;
  estimatedUniqueVisitors: number;
}

export interface RealAnalyticsSummary {
  range: AnalyticsDateRange;
  totalVerifiedViews: number;
  rangeVerifiedViews: number;
  estimatedUniqueVisitors: number;
  todayViews: number;
  yesterdayViews: number;
  last7DaysViews: number;
  last30DaysViews: number;
  legacyHistoricalViews: number;
  totalPublishedArticles: number;
  eventCountLoaded: number;
  mostViewed: ArticleAnalyticsRow[];
  leastViewed: ArticleAnalyticsRow[];
  byCategory: CategoryAnalyticsRow[];
  dailyTrend: DailyAnalyticsPoint[];
  recentPublished: Article[];
  /** True when Firestore daily free read quota was reached and fallback metrics were computed from loaded articles */
  quotaFallback?: boolean;
  /** Friendly Hindi quota notice when quotaFallback is active */
  quotaMessage?: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  status: 'active' | 'unsubscribed';
  consentAccepted: boolean;
  source?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'read' | 'resolved' | 'spam';
  sourcePage?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface BreakingAlert {
  id: string;
  headline: string;
  summary?: string;
  category: string;
  location: string;
  articleId?: string;
  priority: number;
  active: boolean;
  timestamp: string;
}

export interface Category {
  id: string;
  slug: string;
  nameHi: string;
  nameEn: string;
  description?: string;
  subcategories: string[];
  order: number;
  enabled: boolean;
}

export interface Reporter {
  id: string;
  name: string;
  designation: string;
  location: string;
  bio?: string;
  verified: boolean;
  active: boolean;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  authorUid: string;
  authorName: string;
  body: string;
  status: 'approved' | 'pending' | 'rejected';
  createdAt: string;
}

export interface Advertisement {
  id: string;
  slot: AdSlot;
  advertiser: string;
  headline: string;
  subtext?: string;
  targetUrl?: string;
  imageUrl?: string;
  active: boolean;
  impressions: number;
  clicks: number;
  startDate?: string;
  endDate?: string;
}

export interface MediaItem {
  id: string;
  title: string;
  url: string;
  type: 'image' | 'video' | 'document';
  altText?: string;
  caption?: string;
  credit?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  format?: string;
  uploadedAt: string;
}

export interface BullionRates {
  city?: string;
  gold24k?: number;
  gold22k?: number;
  gold18k?: number;
  silver1kg?: number;
  changeNote?: string;
  sourceNote?: string;
  updatedAt?: string;
}

export interface LiveCricketCard {
  active?: boolean;
  isLive?: boolean;
  series?: string;
  matchTitle?: string;
  venue?: string;
  team1?: string;
  score1?: string;
  team2?: string;
  score2?: string;
  statusText?: string;
  updatedAt?: string;
}

export interface FirestoreStorageEstimate {
  totalBytes: number;
  totalMB: number;
  freeTierLimitMB: number;
  remainingMB: number;
  percentUsed: number;
  breakdown: {
    articlesMB: number;
    mediaMB: number;
    otherMB: number;
  };
  articleCount: number;
  mediaCount: number;
  inlineImageArticles: number;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  defaultLocation: string;
  breakingEnabled: boolean;
  tickerSpeed: 'slow' | 'normal' | 'fast';
  tickerColor: string;
  maintenanceMode: boolean;
  sectionOrder: string[];
  hiddenSections: string[];
  contactEmail: string;
  contactPhone: string;
  officeAddress?: string;
  editorName?: string;
  grievanceOfficer?: string;
  grievanceEmail?: string;
  gaMeasurementId?: string;
  gscVerificationCode?: string;
  /** Optional Google AdSense Publisher ID (e.g. ca-pub-XXXXXXXXXXXXXXXX). Leave empty until approved. */
  adsensePublisherId?: string;
  /** Controls whether real configured AdSense/direct ad units may render on public pages */
  adsenseEnabled?: boolean;
  /** Optional publisher-updated Gold & Silver rates (stored inside settings/global = 0 extra reads) */
  bullionRates?: BullionRates;
  /** Optional publisher-pinned Live Cricket Scoreboard (stored inside settings/global = 0 extra reads) */
  liveCricket?: LiveCricketCard;
}

export interface CitizenSubmission {
  id: string;
  type: 'citizen_news' | 'correction';
  submitterUid: string;
  submitterName: string;
  location?: string;
  headline: string;
  details: string;
  articleId?: string;
  status: 'pending' | 'reviewed' | 'published' | 'dismissed';
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  photoUrl?: string;
  bookmarks: string[];
  followedCategories: string[];
  readingHistory: string[];
  newsletterSubscribed: boolean;
  isBlocked?: boolean;
  updatedAt: string;
}

export interface AdminRoleRecord {
  uid: string;
  email: string;
  name?: string;
  role: AdminStaffRole;
  active: boolean;
  updatedAt?: string;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  target?: string;
  timestamp: string;
}

export type AdminTab =
  | 'dashboard'
  | 'news'
  | 'editor'
  | 'breaking'
  | 'categories'
  | 'media'
  | 'homepage'
  | 'reporters'
  | 'users'
  | 'comments'
  | 'ads'
  | 'seo'
  | 'analytics'
  | 'ai'
  | 'citizen'
  | 'security'
  | 'settings';
