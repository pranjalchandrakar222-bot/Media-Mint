import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookmarkCheck,
  Building2,
  Check,
  Clock,
  MapPin,
  Newspaper,
} from 'lucide-react';
import type { Article, Category, LanguageMode } from '../types/cms';
import {
  CG_DISTRICTS_META,
  CG_DIVISIONS_HI,
  matchesDistrict,
  type CgDistrictMeta,
} from '../data/cgDistrictsMeta';
import {
  formatArticleDateShort,
  formatCleanHeadline,
  formatReadingTime,
  formatRelativeTime,
  getCategoryBadgeColor,
  getCategoryName,
} from '../utils/formatters';
import { NewsImage } from './NewsImage';
import { handleSpaLinkClick } from '../config/siteConfig';
import { getArticlePath } from '../utils/slugUtils';

interface DistrictPageProps {
  district: CgDistrictMeta;
  articles: Article[];
  categories: Category[];
  language: LanguageMode;
  preferredDistrict: string;
  onSetPreferredDistrict: (districtName: string) => void;
  onSelectDistrict: (districtOrSlug: string) => void;
  onOpenArticle: (article: Article) => void;
  onSelectCategory: (slug: string) => void;
  onBack: () => void;
}

type DistrictTopicFilter =
  | 'all'
  | 'admin'
  | 'politics'
  | 'education'
  | 'health'
  | 'agriculture'
  | 'crime'
  | 'culture';

const DISTRICT_TOPICS: Array<{
  id: DistrictTopicFilter;
  labelHi: string;
  labelEn: string;
  keywords: string[];
  categories: string[];
}> = [
  { id: 'all', labelHi: 'सभी खबरें', labelEn: 'All News', keywords: [], categories: [] },
  {
    id: 'admin',
    labelHi: 'प्रशासन व DPR',
    labelEn: 'Admin & DPR',
    keywords: ['प्रशासन', 'कलेक्टर', 'निगम', 'योजना', 'dpr', 'शासन', 'विकास', 'सड़क', 'बिजली', 'जल'],
    categories: ['dpr-news'],
  },
  {
    id: 'politics',
    labelHi: 'स्थानीय राजनीति',
    labelEn: 'Local Politics',
    keywords: ['भाजपा', 'कांग्रेस', 'विधायक', 'सांसद', 'राजनीति', 'मंत्री', 'मुख्यमंत्री', 'प्रदर्शन', 'रैली'],
    categories: ['rajneeti'],
  },
  {
    id: 'education',
    labelHi: 'शिक्षा व नौकरी',
    labelEn: 'Education & Jobs',
    keywords: ['स्कूल', 'कॉलेज', 'भर्ती', 'परीक्षा', 'व्यापम', 'vyapam', 'rte', 'शिक्षा', 'छात्र', 'रोजगार', 'upsc', 'ips'],
    categories: ['shiksha', 'sarkari-naukri'],
  },
  {
    id: 'health',
    labelHi: 'स्वास्थ्य',
    labelEn: 'Health',
    keywords: ['अस्पताल', 'स्वास्थ्य', 'डॉक्टर', 'चिकित्सा', 'आयुष्मान', 'मेडिकल', 'टीकाकरण'],
    categories: ['lifestyle'],
  },
  {
    id: 'agriculture',
    labelHi: 'कृषि व किसान',
    labelEn: 'Agriculture',
    keywords: ['किसान', 'धान', 'खरीदी', 'मंडी', 'कृषि', 'फसल', 'सिंचाई', 'खाद', 'बीज'],
    categories: ['krishi'],
  },
  {
    id: 'crime',
    labelHi: 'अपराध व सुरक्षा',
    labelEn: 'Crime & Safety',
    keywords: ['पुलिस', 'गिरफ्तार', 'हत्या', 'अपराध', 'केस', 'जांच', 'कोर्ट', 'अदालत', 'चोरी', 'घोटाला', 'गबन'],
    categories: ['apradh'],
  },
  {
    id: 'culture',
    labelHi: 'संस्कृति व विकास',
    labelEn: 'Culture & Events',
    keywords: ['मेला', 'उत्सव', 'मंदिर', 'त्योहार', 'संस्कृति', 'लोक', 'पर्यटन', 'खेल', 'स्टेडियम'],
    categories: ['dharma', 'khel'],
  },
];

function articleMatchesTopic(article: Article, topic: DistrictTopicFilter): boolean {
  if (topic === 'all') return true;
  const spec = DISTRICT_TOPICS.find((t) => t.id === topic);
  if (!spec) return true;
  if (spec.categories.includes(article.category)) return true;
  const hay = `${article.title} ${article.subheadline || ''} ${article.summary} ${(article.tags || []).join(' ')} ${article.department || ''}`.toLowerCase();
  return spec.keywords.some((kw) => hay.includes(kw.toLowerCase()));
}

export function DistrictPage({
  district,
  articles,
  categories,
  language,
  preferredDistrict,
  onSetPreferredDistrict,
  onSelectDistrict,
  onOpenArticle,
  onSelectCategory,
  onBack,
}: DistrictPageProps) {
  const [topic, setTopic] = useState<DistrictTopicFilter>('all');
  const [showAllDistricts, setShowAllDistricts] = useState(false);

  const districtArticles = useMemo(() => {
    return articles
      .filter((a) => matchesDistrict(a, district))
      .sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
  }, [articles, district]);

  const filteredArticles = useMemo(() => {
    return districtArticles.filter((a) => articleMatchesTopic(a, topic));
  }, [districtArticles, topic]);

  const stateFallbackArticles = useMemo(() => {
    return articles
      .filter((a) => a.category === 'chhattisgarh' || a.category === 'dpr-news')
      .slice(0, 6);
  }, [articles]);

  const isPreferred =
    preferredDistrict.trim().toLowerCase() === district.nameHi.toLowerCase();

  return (
    <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-5 py-3.5 sm:py-5 pb-20 md:pb-10 space-y-4">
      {/* Compact Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-slate-600 dark:text-slate-400">
        <ol className="flex items-center gap-1.5 flex-wrap">
          <li>
            <a
              href="/"
              onClick={(e) => handleSpaLinkClick(e, onBack)}
              className="inline-flex items-center gap-1 font-bold text-[#0D1B3E] dark:text-white hover:text-[#D90429]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'होम' : 'Home'}</span>
            </a>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <a
              href="/category/chhattisgarh"
              onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory('chhattisgarh'))}
              className="font-semibold hover:text-[#D90429]"
            >
              {language === 'hi' ? 'छत्तीसगढ़' : 'Chhattisgarh'}
            </a>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-bold text-[#D90429]">{district.nameHi}</li>
        </ol>
        <button
          type="button"
          onClick={() => setShowAllDistricts((prev) => !prev)}
          className="text-[12px] font-bold text-[#0D1B3E] dark:text-amber-300 hover:underline"
        >
          {showAllDistricts ? 'सभी 33 जिले छिपाएं ▲' : 'सभी 33 जिले बदलें ▼'}
        </button>
      </nav>

      {/* Compact District Header Banner */}
      <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D90429] text-white text-[11px] font-bold">
              <MapPin className="w-3 h-3" />
              <span>{district.divisionHi}</span>
            </span>
            <span className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
              {district.nameEn}, Chhattisgarh
            </span>
          </div>
          <h1 className="text-[22px] sm:text-[26px] font-extrabold text-[#0D1B3E] dark:text-white mt-1 leading-tight">
            {district.nameHi} समाचार ({district.nameEn} District News)
          </h1>
          <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-1">
            {district.nameHi} जिले की ताज़ा स्थानीय खबरें, प्रशासनिक अपडेट, स्थानीय राजनीति, शिक्षा, स्वास्थ्य, कृषि, अपराध व विकास कार्य।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onSetPreferredDistrict(district.nameHi)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-bold border transition-colors ${
              isPreferred
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                : 'bg-[#0D1B3E] hover:bg-[#D90429] border-[#0D1B3E] text-white'
            }`}
          >
            {isPreferred ? (
              <>
                <Check className="w-4 h-4" />
                <span>मेरा पसंदीदा जिला सेट है</span>
              </>
            ) : (
              <>
                <BookmarkCheck className="w-4 h-4" />
                <span>इसे मेरा जिला चुनें</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expandable All 33 Districts Directory */}
      {showAllDistricts && (
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          {CG_DIVISIONS_HI.map((div) => (
            <div key={div}>
              <p className="text-[11.5px] font-extrabold text-slate-500 dark:text-slate-400 mb-1.5 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-[#D90429]" />
                <span>{div}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {CG_DISTRICTS_META.filter((d) => d.divisionHi === div).map((d) => (
                  <a
                    key={d.slug}
                    href={`/district/${encodeURIComponent(d.slug)}`}
                    onClick={(e) =>
                      handleSpaLinkClick(e, () => {
                        onSelectDistrict(d.slug);
                        setTopic('all');
                        setShowAllDistricts(false);
                      })
                    }
                    className={`px-2.5 py-1.5 rounded-md text-[12px] font-semibold border transition-colors ${
                      d.slug === district.slug
                        ? 'bg-[#D90429] text-white border-[#D90429]'
                        : 'bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700 text-[#0D1B3E] dark:text-slate-200 hover:border-[#D90429]'
                    }`}
                  >
                    {d.nameHi}
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* District Topic Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {DISTRICT_TOPICS.map((t) => {
          const count =
            t.id === 'all'
              ? districtArticles.length
              : districtArticles.filter((a) => articleMatchesTopic(a, t.id)).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTopic(t.id)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-bold whitespace-nowrap border transition-colors ${
                topic === t.id
                  ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
                  : 'bg-white dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#D90429]'
              }`}
            >
              {language === 'hi' ? t.labelHi : t.labelEn}{' '}
              <span className="opacity-75 tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Main District News Grid (Zero Fabrication: Honest Empty State) */}
      {filteredArticles.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredArticles.map((art, idx) => (
            <article
              key={art.id}
              className="group bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden hover:border-[#D90429] transition-colors flex flex-col"
            >
              <a
                href={getArticlePath(art)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(art))}
                className="flex flex-col flex-1 text-left"
              >
                {art.imageUrl && (
                  <div className="overflow-hidden">
                    <NewsImage
                      src={art.thumbnailUrl || art.imageUrl}
                      alt={art.imageAlt || formatCleanHeadline(art.title)}
                      aspectClass="aspect-[16/9]"
                      priority={idx === 0}
                    />
                  </div>
                )}
                <div className="p-3.5 flex-1 flex flex-col">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${getCategoryBadgeColor(
                        art.category
                      )}`}
                    >
                      {getCategoryName(art.category, categories, language)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(art.publishedAt, language)} · {formatReadingTime(art.readMinutes, language)}
                    </span>
                  </div>
                  <h2 className="text-[15.5px] font-extrabold text-[#0D1B3E] dark:text-white group-hover:text-[#D90429] leading-snug mt-2 line-clamp-2">
                    {formatCleanHeadline(art.title)}
                  </h2>
                  <p className="text-[12.5px] text-slate-600 dark:text-slate-300 mt-1.5 line-clamp-2 flex-1">
                    {art.summary}
                  </p>
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-[11.5px] text-slate-500">
                    <span className="truncate">{art.authorName}</span>
                    <span className="shrink-0">{formatArticleDateShort(art.publishedAt, language)}</span>
                  </div>
                </div>
              </a>
            </article>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-6 text-center space-y-2.5">
          <Newspaper className="w-8 h-8 text-slate-400 mx-auto" />
          <h2 className="text-[17px] font-extrabold text-[#0D1B3E] dark:text-white">
            {district.nameHi} के इस विषय में अभी कोई सत्यापित समाचार प्रकाशित नहीं है
          </h2>
          <p className="text-[13px] text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
            MediaMintNews केवल सत्यापित एवं प्रमाणिक समाचार ही प्रकाशित करता है। जैसे ही {district.nameHi} जिले से नई आधिकारिक या ग्राउंड रिपोर्ट सत्यापित होगी, वह यहाँ तुरंत उपलब्ध होगी।
          </p>
          {topic !== 'all' && districtArticles.length > 0 && (
            <button
              type="button"
              onClick={() => setTopic('all')}
              className="px-4 py-2 rounded-lg bg-[#0D1B3E] text-white text-[12.5px] font-bold"
            >
              {district.nameHi} की सभी {districtArticles.length} खबरें देखें
            </button>
          )}
        </div>
      )}

      {/* Nearby / Statewide Chhattisgarh News Strip */}
      {stateFallbackArticles.length > 0 && (
        <section className="bg-white dark:bg-[#1E293B] rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-[#0D1B3E] dark:text-white">
              छत्तीसगढ़ प्रदेश की प्रमुख खबरें
            </h2>
            <a
              href="/category/chhattisgarh"
              onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory('chhattisgarh'))}
              className="text-[12px] font-bold text-[#D90429] hover:underline"
            >
              सभी छत्तीसगढ़ समाचार →
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {stateFallbackArticles.map((art) => (
              <a
                key={art.id}
                href={getArticlePath(art)}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenArticle(art))}
                className="text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#D90429] transition-colors flex gap-2.5 items-start"
              >
                {art.imageUrl && (
                  <img
                    src={art.thumbnailUrl || art.imageUrl}
                    alt={art.imageAlt || formatCleanHeadline(art.title)}
                    width={80}
                    height={56}
                    loading="lazy"
                    className="w-20 h-14 rounded object-cover shrink-0 bg-slate-100"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-[#0D1B3E] dark:text-white line-clamp-2 leading-snug">
                    {formatCleanHeadline(art.title)}
                  </p>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    {art.district || art.location}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
