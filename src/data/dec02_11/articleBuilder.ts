import type { Article, ArticleContentType } from '../../types/cms';
import { PORTAL_IMAGES } from '../portalImages';

export type PortalImageKey = keyof typeof PORTAL_IMAGES;

export interface CompactNewsSeed {
  /** YYYY-MM-DD (2026-12-02 .. 2026-12-11) */
  date: string;
  /** 1 or 2 for the two daily slots per category */
  slot: 1 | 2;
  category: string;
  subcategory: string;
  slug: string;
  title: string;
  subheadline: string;
  summary: string;
  paragraphs: string[];
  location: string;
  district?: string;
  department?: string;
  imageKey: PortalImageKey;
  imageCaption: string;
  imageCredit: string;
  tags: string[];
  authorName?: string;
  authorId?: string;
  source?: string;
  sourceUrl?: string;
  contentType?: ArticleContentType;
  factCheckVerdict?: string;
  isFeatured?: boolean;
  isBreaking?: boolean;
  isTrending?: boolean;
  isEditorPick?: boolean;
}

const DEFAULT_AUTHORS: Record<string, { name: string; id: string }> = {
  chhattisgarh: { name: 'प्रांजल चंद्राकर', id: 'rep-pranjal' },
  'dpr-news': { name: 'प्रांजल चंद्राकर', id: 'rep-pranjal' },
  apradh: { name: 'अंकित साहू', id: 'rep-ankit' },
  krishi: { name: 'अंकित साहू', id: 'rep-ankit' },
  desh: { name: 'राघवेंद्र त्रिपाठी', id: 'rep-raghavendra' },
  rajneeti: { name: 'राघवेंद्र त्रिपाठी', id: 'rep-raghavendra' },
  duniya: { name: 'राघवेंद्र त्रिपाठी', id: 'rep-raghavendra' },
  business: { name: 'अरुण सिन्हा', id: 'rep-arun' },
  khel: { name: 'विवेक वर्मा', id: 'rep-vivek' },
  manoranjan: { name: 'नेहा शर्मा', id: 'rep-neha' },
  technology: { name: 'नेहा शर्मा', id: 'rep-neha' },
  automobile: { name: 'विवेक वर्मा', id: 'rep-vivek' },
  shiksha: { name: 'प्रांजल चंद्राकर', id: 'rep-pranjal' },
  'sarkari-naukri': { name: 'अंकित साहू', id: 'rep-ankit' },
  lifestyle: { name: 'नेहा शर्मा', id: 'rep-neha' },
  dharma: { name: 'प्रांजल चंद्राकर', id: 'rep-pranjal' },
  viral: { name: 'नेहा शर्मा', id: 'rep-neha' },
  opinion: { name: 'प्रांजल चंद्राकर', id: 'rep-pranjal' },
  explainer: { name: 'राघवेंद्र त्रिपाठी', id: 'rep-raghavendra' },
  'fact-check': { name: 'राघवेंद्र त्रिपाठी', id: 'rep-raghavendra' },
  'special-reports': { name: 'प्रांजल चंद्राकर', id: 'rep-pranjal' },
};

const CAT_HOUR_OFFSET: Record<string, number> = {
  chhattisgarh: 10,
  'dpr-news': 9,
  desh: 11,
  rajneeti: 12,
  duniya: 8,
  business: 13,
  khel: 14,
  manoranjan: 12,
  technology: 10,
  automobile: 9,
  shiksha: 8,
  'sarkari-naukri': 7,
  lifestyle: 6,
  dharma: 5,
  apradh: 11,
  krishi: 7,
  viral: 13,
  opinion: 6,
  explainer: 9,
  'fact-check': 10,
  'special-reports': 8,
};

export function buildDecArticles(seeds: CompactNewsSeed[]): Article[] {
  return seeds.map((s) => {
    const day = s.date.slice(8, 10); // "02".."11"
    const cleanCat = s.category.replace(/[^a-z0-9-]/g, '');
    const id = `dec${day}-${cleanCat}-${s.slot}`;
    const author = DEFAULT_AUTHORS[s.category] || { name: 'प्रांजल चंद्राकर', id: 'rep-pranjal' };
    const baseHour = CAT_HOUR_OFFSET[s.category] ?? 9;
    const hour = String(Math.min(20, baseHour + (s.slot === 1 ? 2 : 0))).padStart(2, '0');
    const min = String((s.slot * 17 + cleanCat.length * 3) % 55).padStart(2, '0');
    const publishedAt = `${s.date}T${hour}:${min}:00.000Z`;

    const inferredType: ArticleContentType =
      s.contentType ||
      (s.category === 'dpr-news'
        ? 'dpr'
        : s.category === 'opinion'
          ? 'opinion'
          : s.category === 'explainer'
            ? 'analysis'
            : s.category === 'fact-check'
              ? 'fact_check'
              : 'news');

    const title = s.title.slice(0, 235);
    const summary = s.summary.slice(0, 490);

    return {
      id,
      slug: s.slug.slice(0, 140),
      title,
      subheadline: s.subheadline.slice(0, 350),
      summary,
      content: s.paragraphs,
      category: s.category,
      subcategory: s.subcategory.slice(0, 75),
      ...(s.district ? { district: s.district } : {}),
      ...(s.department ? { department: s.department } : {}),
      location: s.location.slice(0, 78),
      authorName: s.authorName || author.name,
      authorId: s.authorId || author.id,
      source: (s.source || 'MediaMintNews ब्यूरो').slice(0, 118),
      sourceUrl: s.sourceUrl || 'https://mediamintnews.com',
      contentType: inferredType,
      eventDate: s.date,
      imageUrl: PORTAL_IMAGES[s.imageKey],
      imageCaption: s.imageCaption.slice(0, 275),
      imageCredit: s.imageCredit.slice(0, 118),
      tags: s.tags.slice(0, 8),
      status: 'published',
      isFeatured: Boolean(s.isFeatured),
      isBreaking: Boolean(s.isBreaking),
      isTrending: Boolean(s.isTrending),
      isPinned: false,
      isEditorPick: Boolean(s.isEditorPick),
      isVideo: false,
      ...(s.factCheckVerdict ? { factCheckVerdict: s.factCheckVerdict } : {}),
      views: 0,
      verifiedViews: 0,
      readMinutes: Math.max(2, Math.min(5, s.paragraphs.length)),
      seoTitle: `${title.slice(0, 130)} | MediaMintNews`,
      seoDescription: summary.slice(0, 290),
      publishedAt,
      updatedAt: publishedAt,
    };
  });
}
