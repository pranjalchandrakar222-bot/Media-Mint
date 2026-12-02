import { useState } from 'react';
import {
  Bell,
  Calendar,
  ChevronDown,
  ExternalLink,
  Home,
  MapPin,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { CG_DISTRICTS } from '../data/seedCatalog';
import type { Category, LanguageMode, SiteSettings } from '../types/cms';
import { formatPortalDate } from '../utils/formatters';
import { MediaMintLogo } from './MediaMintLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface PortalHeaderProps {
  settings: SiteSettings;
  categories: Category[];
  activeCategory: string;
  selectedDistrict: string;
  language: LanguageMode;
  darkMode: boolean;
  searchQuery: string;
  unreadAlerts: number;
  currentUser: FirebaseUser | null;
  isAdmin: boolean;
  onNavigateHome: () => void;
  onSelectCategory: (slug: string, subcategory?: string) => void;
  onSelectDistrict: (district: string) => void;
  onToggleLanguage: () => void;
  onToggleDarkMode: () => void;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onOpenAlerts: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  onOpenCitizen: () => void;
  onOpenInfoPage: (page: 'about' | 'advertise' | 'contact') => void;
}

const PRIMARY_NAV_SLUGS = [
  'chhattisgarh',
  'dpr-news',
  'desh',
  'duniya',
  'rajneeti',
  'business',
  'khel',
  'manoranjan',
  'technology',
  'shiksha',
  'sarkari-naukri',
  'dharma',
];

export function PortalHeader({
  settings,
  categories,
  activeCategory,
  selectedDistrict,
  language,
  darkMode,
  searchQuery,
  unreadAlerts,
  currentUser,
  isAdmin,
  onNavigateHome,
  onSelectCategory,
  onSelectDistrict,
  onToggleLanguage,
  onToggleDarkMode,
  onSearchChange,
  onSearchSubmit,
  onOpenAlerts,
  onOpenAuth,
  onOpenAdmin,
  onOpenCitizen,
  onOpenInfoPage,
}: PortalHeaderProps) {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [districtMenuOpen, setDistrictMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileCgExpanded, setMobileCgExpanded] = useState(true);

  const primaryCategories = PRIMARY_NAV_SLUGS.map((slug) =>
    categories.find((c) => c.slug === slug)
  ).filter((c): c is Category => Boolean(c && c.enabled));

  const extraCategories = categories.filter(
    (c) => c.enabled && !PRIMARY_NAV_SLUGS.includes(c.slug)
  );

  return (
    <header className="sticky top-0 z-40 w-full max-w-full bg-white dark:bg-[#0F172A] shadow-xs transition-colors">
      {/* 1. Top Dark Navy Utility Strip (Exact Match to Mockup) */}
      <div className="bg-[#0D1B3E] text-white text-[11.5px] sm:text-[13px] border-b border-white/10">
        <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-5 h-9 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left: Date | District Location */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-slate-200 min-w-0">
              <Calendar className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              <span className="truncate">{formatPortalDate(new Date(), language)}</span>
            </span>

            <span aria-hidden="true" className="text-white/30 hidden sm:inline">|</span>

            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setDistrictMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 text-slate-100 hover:text-amber-300 transition-colors whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#F87171] shrink-0" />
                <span>{selectedDistrict}, छत्तीसगढ़</span>
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>

              {districtMenuOpen && (
                <div
                  className="absolute left-0 top-full mt-1.5 w-[540px] max-w-[92vw] bg-white dark:bg-[#1E293B] text-[#0D1B3E] dark:text-slate-100 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-3 z-50"
                  onMouseLeave={() => setDistrictMenuOpen(false)}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-700">
                    <span className="text-[12px] font-extrabold text-[#0D1B3E] dark:text-white">
                      छत्तीसगढ़ के सभी {CG_DISTRICTS.length} जिले चुनें
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('chhattisgarh');
                        setDistrictMenuOpen(false);
                      }}
                      className="text-[11.5px] font-bold text-[#D90429] hover:underline"
                    >
                      सभी खबरें देखें →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-[320px] overflow-y-auto pr-1">
                    {CG_DISTRICTS.map((dist) => (
                      <button
                        key={dist}
                        type="button"
                        onClick={() => {
                          onSelectDistrict(dist);
                          setDistrictMenuOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[12.5px] truncate hover:bg-[#F4F6FA] dark:hover:bg-slate-700 transition-colors ${
                          selectedDistrict === dist
                            ? 'font-bold text-[#D90429] bg-red-50/70 dark:bg-red-950/30'
                            : 'font-medium'
                        }`}
                      >
                        {dist}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Links, Dark Mode, Admin Login & Social Icons */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-4 text-slate-200">
              <button
                type="button"
                onClick={() => onOpenInfoPage('about')}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {language === 'hi' ? 'हमारे बारे में' : 'About'}
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoPage('advertise')}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {language === 'hi' ? 'विज्ञापन' : 'Advertise'}
              </button>
              <button
                type="button"
                onClick={onOpenCitizen}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {language === 'hi' ? 'सहयोग करें' : 'Contribute'}
              </button>
            </div>

            <PWAInstallButton variant="header" />

            <a
              href="/admin"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
                  e.preventDefault();
                  onOpenAdmin();
                }
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-[#D90429] text-[11.5px] font-semibold text-white transition-colors whitespace-nowrap"
              title="Open Admin Panel (/admin)"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isAdmin ? 'Admin CMS' : 'Admin Panel'}</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'लाइट मोड' : 'डार्क मोड'}
              className="p-1 text-slate-200 hover:text-white transition-colors"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {/* Compact Social Icons matching top-right of mockup */}
            <div className="hidden lg:flex items-center gap-2 text-slate-200 pl-1 border-l border-white/15">
              <a
                href="#youtube"
                onClick={(e) => {
                  e.preventDefault();
                  onSelectCategory('video');
                }}
                aria-label="YouTube"
                className="hover:text-[#FF0000] transition-colors text-[11px] font-bold"
              >
                YT
              </a>
              <a
                href="#instagram"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenInfoPage('contact');
                }}
                aria-label="Instagram"
                className="hover:text-pink-400 transition-colors text-[11px] font-bold"
              >
                IG
              </a>
              <a
                href="#facebook"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenInfoPage('contact');
                }}
                aria-label="Facebook"
                className="hover:text-sky-400 transition-colors text-[11px] font-bold"
              >
                FB
              </a>
              <a
                href="#x"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenInfoPage('contact');
                }}
                aria-label="X"
                className="hover:text-white transition-colors text-[11px] font-bold"
              >
                𝕏
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main White Masthead Bar (Exact Match to Mockup) */}
      <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-5 py-2 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-6">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="lg:hidden p-1.5 sm:p-2 -ml-1 text-[#0D1B3E] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg shrink-0"
            aria-label="मेनू खोलें"
          >
            <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          <MediaMintLogo
            tagline={settings.tagline}
            onClick={onNavigateHome}
          />
        </div>

        {/* Right Controls: Pill Search + Red Button + Bell + Red Language Selector + Reader Login */}
        <div className="flex items-center gap-1 sm:gap-3.5 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="hidden md:flex items-center bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-300 dark:border-slate-600 rounded-full overflow-hidden h-10 w-64 lg:w-80 focus-within:border-[#0D1B3E] dark:focus-within:border-slate-300 transition-colors"
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={language === 'hi' ? 'खबर खोजें...' : 'Search news...'}
              aria-label="खबर खोजें"
              className="flex-1 bg-transparent px-4 text-[14px] text-[#111827] dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="खोजें"
              className="w-11 h-10 bg-[#D90429] hover:bg-[#B80322] text-white flex items-center justify-center transition-colors shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {/* Notification Bell with Red Indicator */}
          <button
            type="button"
            onClick={onOpenAlerts}
            aria-label="ब्रेकिंग न्यूज़ अलर्ट"
            className="relative p-1.5 sm:p-2 text-[#0D1B3E] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors shrink-0"
          >
            <Bell className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2} />
            {unreadAlerts > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-[#D90429] ring-2 ring-white dark:ring-[#0F172A]" />
            )}
          </button>

          {/* Red Pill Language Button matching mockup ("हिंदी ▾") */}
          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-0.5 sm:gap-1 px-2.5 sm:px-4 h-8 sm:h-10 rounded-full bg-[#D90429] hover:bg-[#B80322] text-white text-[12px] sm:text-[14px] font-bold shadow-xs transition-colors whitespace-nowrap shrink-0"
          >
            <span>{language === 'hi' ? 'हिंदी' : 'EN'}</span>
            <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </button>

          {/* Optional Reader Login / Profile Button */}
          <button
            type="button"
            onClick={onOpenAuth}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 sm:h-10 rounded-full border border-slate-300 dark:border-slate-600 text-[13px] font-semibold text-[#0D1B3E] dark:text-slate-100 hover:border-[#0D1B3E] dark:hover:border-slate-300 transition-colors whitespace-nowrap shrink-0"
          >
            {currentUser?.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentUser.displayName || 'User'}
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-full object-cover"
              />
            ) : (
              <User className="w-4 h-4" />
            )}
            <span className="max-w-[90px] truncate">
              {currentUser
                ? currentUser.displayName?.split(' ')[0] || 'प्रोफ़ाइल'
                : language === 'hi'
                ? 'लॉगिन'
                : 'Login'}
            </span>
          </button>
        </div>
      </div>

      {/* 3. Rounded Deep Navy Primary Category Navigation Bar (Exact Match to Mockup!) */}
      <div className="w-full max-w-[1280px] mx-auto px-2.5 sm:px-5 pb-2.5">
        <nav
          aria-label="मुख्य न्यूज़ श्रेणियाँ"
          className="w-full bg-[#0D1B3E] text-white rounded-xl px-1.5 py-1 flex items-center gap-0.5 sm:gap-1 shadow-sm relative"
        >
          {/* Active Crimson Home Button */}
          <button
            type="button"
            onClick={onNavigateHome}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 h-9 rounded-lg text-[13px] sm:text-[14px] font-bold transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === 'home'
                ? 'bg-[#D90429] text-white shadow-xs'
                : 'text-white hover:bg-white/10'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>{language === 'hi' ? 'होम' : 'Home'}</span>
          </button>

          {/* Horizontal scrollable category links on mobile, overflow-visible on lg so mega-menus never clip */}
          <div className="flex items-center gap-0.5 overflow-x-auto lg:overflow-visible no-scrollbar flex-1 min-w-0">
            {primaryCategories.map((cat) => {
              const isActive = activeCategory === cat.slug;
              const isOpen = openDropdown === cat.slug;
              const isCgDistrictMenu =
                cat.slug === 'chhattisgarh' && cat.subcategories.length > 10;
              return (
                <div
                  key={cat.slug}
                  className="relative shrink-0"
                  onMouseEnter={() => setOpenDropdown(cat.slug)}
                  onMouseLeave={() => setOpenDropdown(null)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.slug);
                      setOpenDropdown(null);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 sm:px-3 h-9 rounded-lg text-[13.5px] font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#D90429] text-white'
                        : 'text-slate-100 hover:bg-white/10'
                    }`}
                  >
                    <span>{language === 'hi' ? cat.nameHi : cat.nameEn}</span>
                    {cat.subcategories.length > 0 && (
                      <ChevronDown className="w-3 h-3 opacity-75" />
                    )}
                  </button>

                  {isOpen && cat.subcategories.length > 0 && (
                    <div className="hidden lg:block absolute left-0 top-full pt-1 z-50">
                      {isCgDistrictMenu ? (
                        <div className="w-[680px] max-w-[90vw] bg-white dark:bg-[#1E293B] text-[#0D1B3E] dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 p-3.5">
                          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-700">
                            <div className="flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-[#D90429]" />
                              <span className="text-[13.5px] font-extrabold text-[#0D1B3E] dark:text-white">
                                छत्तीसगढ़ के सभी {cat.subcategories.length} जिलों की खबरें
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCategory(cat.slug);
                                setOpenDropdown(null);
                              }}
                              className="text-[12px] font-bold text-[#D90429] hover:underline"
                            >
                              पूरा छत्तीसगढ़ देखें →
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-1 max-h-[360px] overflow-y-auto pr-1">
                            {cat.subcategories.map((sub) => (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => {
                                  onSelectDistrict(sub);
                                  onSelectCategory(cat.slug, sub);
                                  setOpenDropdown(null);
                                }}
                                className={`w-full text-left px-3 py-1.5 rounded-lg text-[12.5px] font-semibold truncate transition-colors hover:bg-[#F4F6FA] dark:hover:bg-slate-700 hover:text-[#D90429] ${
                                  selectedDistrict === sub
                                    ? 'bg-red-50/80 dark:bg-red-950/30 text-[#D90429]'
                                    : ''
                                }`}
                              >
                                {sub}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="w-48 bg-white dark:bg-[#1E293B] text-[#0D1B3E] dark:text-slate-100 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5">
                          {cat.subcategories.map((sub) => (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => {
                                onSelectCategory(cat.slug, sub);
                                setOpenDropdown(null);
                              }}
                              className="w-full text-left px-4 py-1.5 text-[13px] font-medium hover:bg-[#F4F6FA] dark:hover:bg-slate-700 hover:text-[#D90429] transition-colors"
                            >
                              {sub}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* "और भी ▾" Extra Categories Dropdown */}
            <div
              className="relative shrink-0"
              onMouseEnter={() => setOpenDropdown('more')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                onClick={() =>
                  setOpenDropdown((prev) => (prev === 'more' ? null : 'more'))
                }
                className="inline-flex items-center gap-1 px-3 h-9 rounded-lg text-[13.5px] font-semibold text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <span>{language === 'hi' ? 'और भी' : 'More'}</span>
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>

              {openDropdown === 'more' && (
                <div className="absolute right-0 top-full pt-1 z-50">
                  <div className="w-56 bg-white dark:bg-[#1E293B] text-[#0D1B3E] dark:text-slate-100 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-2">
                    {extraCategories.map((cat) => (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.slug);
                          setOpenDropdown(null);
                        }}
                        className="w-full text-left px-4 py-1.5 text-[13px] font-medium hover:bg-[#F4F6FA] dark:hover:bg-slate-700 hover:text-[#D90429] transition-colors"
                      >
                        {language === 'hi' ? cat.nameHi : cat.nameEn}
                      </button>
                    ))}
                    <div className="my-1.5 border-t border-slate-200 dark:border-slate-700" />
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCategory('video');
                        setOpenDropdown(null);
                      }}
                      className="w-full text-left px-4 py-1.5 text-[13px] font-bold text-[#D90429] hover:bg-red-50 dark:hover:bg-slate-700"
                    >
                      वीडियो न्यूज़
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenCitizen();
                        setOpenDropdown(null);
                      }}
                      className="w-full text-left px-4 py-1.5 text-[13px] font-semibold hover:bg-[#F4F6FA] dark:hover:bg-slate-700"
                    >
                      नागरिक पत्रकारिता (खबर भेजें)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>
      </div>

      {/* Mobile Full Slide Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 lg:hidden flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-80 max-w-[85vw] bg-white dark:bg-[#0F172A] h-full shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 bg-[#0D1B3E] text-white flex items-center justify-between">
              <MediaMintLogo compact inverted />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="बंद करें"
                className="p-2 text-white/80 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 dark:border-slate-800">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSearchSubmit();
                  setMobileDrawerOpen(false);
                }}
                className="flex items-center border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden"
              >
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="खबर खोजें..."
                  className="flex-1 px-3 py-2 text-sm bg-transparent dark:text-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-2 bg-[#D90429] text-white"
                >
                  <Search className="w-4 h-4" />
                </button>
              </form>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {categories
                .filter((c) => c.enabled)
                .map((cat) => {
                  const isCg = cat.slug === 'chhattisgarh';
                  return (
                    <div key={cat.slug}>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectCategory(cat.slug);
                            setMobileDrawerOpen(false);
                          }}
                          className={`flex-1 text-left px-3 py-2.5 rounded-lg text-[14px] font-semibold flex items-center justify-between ${
                            activeCategory === cat.slug
                              ? 'bg-[#D90429] text-white'
                              : 'text-[#0D1B3E] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span>{language === 'hi' ? cat.nameHi : cat.nameEn}</span>
                          {cat.subcategories.length > 0 && (
                            <span className="text-[11px] opacity-75">
                              {isCg
                                ? `${cat.subcategories.length} जिले`
                                : cat.subcategories.length}
                            </span>
                          )}
                        </button>
                        {isCg && cat.subcategories.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setMobileCgExpanded((prev) => !prev)}
                            aria-label="छत्तीसगढ़ जिले खोलें"
                            className="p-2.5 rounded-lg text-[#0D1B3E] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transition-transform ${
                                mobileCgExpanded ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>

                      {isCg && mobileCgExpanded && cat.subcategories.length > 0 && (
                        <div className="mt-1 mb-2 pl-2 pr-1 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                          <div className="grid grid-cols-2 gap-1 max-h-56 overflow-y-auto pr-1">
                            {cat.subcategories.map((dist) => (
                              <button
                                key={dist}
                                type="button"
                                onClick={() => {
                                  onSelectDistrict(dist);
                                  onSelectCategory('chhattisgarh', dist);
                                  setMobileDrawerOpen(false);
                                }}
                                className={`text-left px-2.5 py-1.5 rounded-md text-[12px] font-semibold truncate transition-colors ${
                                  selectedDistrict === dist
                                    ? 'bg-[#D90429] text-white'
                                    : 'text-[#0D1B3E] dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700'
                                }`}
                              >
                                {dist}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <PWAInstallButton variant="drawer" />
              <div className="flex items-center gap-2">
                <a
                  href="/admin"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="flex-1 py-2.5 rounded-lg bg-[#0D1B3E] text-white text-xs font-bold text-center inline-flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Open Admin Panel</span>
                  <ExternalLink className="w-3 h-3 opacity-80" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuth();
                    setMobileDrawerOpen(false);
                  }}
                  className="px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold text-[#0D1B3E] dark:text-white"
                >
                  {currentUser ? 'खाता' : 'लॉगिन'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
