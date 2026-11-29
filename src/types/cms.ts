export type ArticleStatus = 'published' | 'draft' | 'pending' | 'scheduled';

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

export type AdSlot = 'header' | 'homepage' | 'sidebar' | 'in-article' | 'footer';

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
  location: string;
  authorName: string;
  authorId?: string;
  source: string;
  imageUrl?: string;
  thumbnailUrl?: string;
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
  factCheckVerdict?: string;
  views: number;
  readMinutes: number;
  seoTitle?: string;
  seoDescription?: string;
  focusKeyword?: string;
  correctionNote?: string;
  publishedAt: string;
  scheduledFor?: string;
  createdAt?: string;
  updatedAt?: string;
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
