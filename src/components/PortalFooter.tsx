import { Mail, MapPin, Rss } from 'lucide-react';
import { SITE_CONFIG, handleSpaLinkClick } from '../config/siteConfig';
import { findDistrictByName } from '../data/cgDistrictsMeta';
import { CG_DISTRICTS } from '../data/seedCatalog';
import type { SiteSettings } from '../types/cms';
import { MediaMintLogo } from './MediaMintLogo';
import { PWAInstallButton } from './PWAInstallButton';

export type InfoPageType =
  | 'about'
  | 'advertise'
  | 'contact'
  | 'privacy'
  | 'disclaimer'
  | 'terms'
  | 'editorial'
  | 'fact-check'
  | 'corrections'
  | 'ownership'
  | 'grievance';

interface PortalFooterProps {
  settings: SiteSettings;
  onNavigateHome: () => void;
  onSelectCategory: (slug: string, sub?: string) => void;
  onSelectDistrict?: (districtName: string) => void;
  onOpenCitizen: () => void;
  onOpenInfoPage: (page: InfoPageType) => void;
  onOpenRashifal?: () => void;
  onOpenConsentSettings?: () => void;
}

const POLICY_LINKS: Array<{
  page: InfoPageType;
  href: string;
  label: string;
}> = [
  { page: 'about', href: '/about', label: 'हमारे बारे में (About Us)' },
  { page: 'contact', href: '/contact', label: 'संपर्क करें (Contact Us)' },
  { page: 'advertise', href: '/advertise', label: 'विज्ञापन दें (Advertise With Us)' },
  { page: 'privacy', href: '/privacy-policy', label: 'गोपनीयता नीति (Privacy Policy)' },
  { page: 'disclaimer', href: '/disclaimer', label: 'अस्वीकरण (Disclaimer)' },
  { page: 'terms', href: '/terms-and-conditions', label: 'नियम एवं शर्तें (Terms & Conditions)' },
  { page: 'editorial', href: '/editorial-policy', label: 'संपादकीय नीति (Editorial Policy)' },
  { page: 'fact-check', href: '/fact-check-policy', label: 'फैक्ट-चेक नीति (Fact-Check Policy)' },
  { page: 'corrections', href: '/corrections-policy', label: 'सुधार नीति (Corrections Policy)' },
  { page: 'ownership', href: '/ownership-publisher', label: 'स्वामित्व एवं प्रकाशक (Ownership)' },
];

export function PortalFooter({
  settings,
  onNavigateHome,
  onSelectCategory,
  onSelectDistrict,
  onOpenCitizen,
  onOpenInfoPage,
  onOpenRashifal,
  onOpenConsentSettings,
}: PortalFooterProps) {
  const handleDistrictClick = (dist: string) => {
    if (onSelectDistrict) onSelectDistrict(dist);
    else onSelectCategory('chhattisgarh', dist);
  };

  const contactEmail = settings.contactEmail?.trim() || SITE_CONFIG.contactEmail;
  const officeAddress =
    settings.officeAddress?.trim() || SITE_CONFIG.officeAddress;

  return (
    <footer className="w-full overflow-x-clip bg-[#0D1B3E] text-slate-300 mt-8 pb-16 md:pb-0">
      {/* 4 Clean Structured Columns */}
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-5 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
        {/* Column 1: Brand Logo, Short Bio & Social Icons */}
        <div className="min-w-0">
          <MediaMintLogo
            compact
            inverted
            tagline={settings.tagline}
            onClick={onNavigateHome}
          />
          <p className="text-[13px] text-slate-300/90 leading-relaxed mt-3">
            MediaMintNews महासमुंद, छत्तीसगढ़ से संचालित स्वतंत्र और निष्पक्ष हिंदी डिजिटल समाचार पोर्टल है, जो राज्य के सभी 33 जिलों, देश और दुनिया की प्रमाणिक खबरें प्रस्तुत करता है।
          </p>
          {(() => {
            const verifiedSocials = [
              { label: 'YT', title: 'YouTube', href: SITE_CONFIG.socialLinks.youtube },
              { label: 'IG', title: 'Instagram', href: SITE_CONFIG.socialLinks.instagram },
              { label: 'FB', title: 'Facebook', href: SITE_CONFIG.socialLinks.facebook },
              { label: '𝕏', title: 'X (Twitter)', href: SITE_CONFIG.socialLinks.x },
            ].filter((soc) => /^https:\/\//i.test(soc.href));
            if (verifiedSocials.length === 0) return null;
            return (
              <div className="flex items-center gap-2 mt-3.5">
                {verifiedSocials.map((soc) => (
                  <a
                    key={soc.title}
                    href={soc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={soc.title}
                    className="w-10 h-10 rounded-lg bg-white/10 hover:bg-[#D90429] text-white text-[12px] font-bold flex items-center justify-center transition-colors"
                  >
                    {soc.label}
                  </a>
                ))}
              </div>
            );
          })()}
          <div className="mt-3.5">
            <PWAInstallButton variant="footer" />
          </div>
        </div>

        {/* Column 2: Quick Categories */}
        <div>
          <h3 className="text-[14.5px] font-extrabold text-white mb-2.5 border-b border-white/15 pb-1.5">
            प्रमुख श्रेणियाँ (Categories)
          </h3>
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[13px]">
            {[
              ['chhattisgarh', 'छत्तीसगढ़'],
              ['desh', 'देश'],
              ['duniya', 'दुनिया'],
              ['rajneeti', 'राजनीति'],
              ['business', 'बिजनेस'],
              ['khel', 'खेल'],
              ['manoranjan', 'मनोरंजन'],
              ['technology', 'टेक्नोलॉजी'],
              ['shiksha', 'शिक्षा'],
              ['lifestyle', 'लाइफस्टाइल'],
              ['sarkari-naukri', 'सरकारी नौकरी'],
              ['dharma', 'धर्म व संस्कृति'],
            ].map(([slug, label]) => (
              <a
                key={slug}
                href={`/category/${encodeURIComponent(slug)}`}
                onClick={(e) => handleSpaLinkClick(e, () => onSelectCategory(slug))}
                className="text-left py-1 hover:text-white transition-colors"
              >
                {label}
              </a>
            ))}
            {onOpenRashifal && (
              <a
                href="/rashifal"
                onClick={(e) => handleSpaLinkClick(e, onOpenRashifal)}
                className="text-left font-bold text-amber-300 hover:text-white transition-colors col-span-2 mt-1 py-1"
              >
                ★ आज का दैनिक राशिफल
              </a>
            )}
          </div>
        </div>

        {/* Column 3: Important Policy & Compliance Links */}
        <div>
          <h3 className="text-[14.5px] font-extrabold text-white mb-2.5 border-b border-white/15 pb-1.5">
            महत्वपूर्ण नीतियाँ (Policies)
          </h3>
          <div className="flex flex-col gap-1 text-[13px]">
            {POLICY_LINKS.map((item) => (
              <a
                key={item.page}
                href={item.href}
                onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage(item.page))}
                className="text-left py-1 hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>

        {/* Column 4: Registered Office Address, Sitemaps, RSS & Copyright */}
        <div className="min-w-0">
          <h3 className="text-[14.5px] font-extrabold text-white mb-2.5 border-b border-white/15 pb-1.5">
            पंजीकृत कार्यालय एवं संपर्क
          </h3>
          <div className="space-y-2.5 text-[13px]">
            <p className="flex items-start gap-2 text-slate-300">
              <MapPin className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
              <span>
                MediaMintNews संपादकीय कार्यालय, {officeAddress}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#F87171] shrink-0" />
              <a
                href={`mailto:${contactEmail}`}
                className="hover:text-white transition-colors break-all"
              >
                {contactEmail}
              </a>
            </p>
            <div className="pt-1 flex flex-wrap gap-2">
              <a
                href="/sitemap.xml"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[12px] font-semibold text-slate-200 transition-colors"
              >
                <Rss className="w-3.5 h-3.5 text-amber-300" />
                <span>Sitemap</span>
              </a>
              <a
                href="/news-sitemap.xml"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[12px] font-semibold text-slate-200 transition-colors"
              >
                <Rss className="w-3.5 h-3.5 text-amber-300" />
                <span>News Sitemap</span>
              </a>
              <a
                href="/feed.xml"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-[12px] font-semibold text-slate-200 transition-colors"
              >
                <Rss className="w-3.5 h-3.5 text-amber-300" />
                <span>RSS Feed</span>
              </a>
            </div>
            <div className="pt-1 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={onOpenCitizen}
                className="text-left text-amber-300 hover:text-white font-semibold transition-colors"
              >
                नागरिक पत्रकारिता (खबर भेजें) →
              </button>
              <a
                href="/grievance"
                onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage('grievance'))}
                className="text-left text-slate-300 hover:text-white transition-colors"
              >
                शिकायत निवारण (IT Rules 2021)
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Full 33 Chhattisgarh Districts Quick Strip */}
      <div className="border-t border-white/10 bg-[#0A1430]/70">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-5 py-3.5">
          <p className="text-[12px] font-extrabold text-slate-200 mb-2">
            छत्तीसगढ़ के सभी {CG_DISTRICTS.length} जिले (District News):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {CG_DISTRICTS.map((dist) => {
              const distSlug = findDistrictByName(dist)?.slug;
              const href = distSlug ? `/district/${distSlug}` : '/category/chhattisgarh';
              return (
                <a
                  key={dist}
                  href={href}
                  onClick={(e) => handleSpaLinkClick(e, () => handleDistrictClick(dist))}
                  className="px-2.5 py-1 rounded bg-white/8 hover:bg-[#D90429] text-[11.5px] font-medium text-slate-200 hover:text-white transition-colors"
                >
                  {dist}
                </a>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Legal & Copyright Strip */}
      <div className="border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-slate-400">
          <span>© 2026 MediaMintNews. All Rights Reserved.</span>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <a
              href="/about"
              onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage('about'))}
              className="hover:text-white transition-colors"
            >
              About Us
            </a>
            <a
              href="/privacy-policy"
              onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage('privacy'))}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </a>
            <a
              href="/disclaimer"
              onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage('disclaimer'))}
              className="hover:text-white transition-colors"
            >
              Disclaimer
            </a>
            <a
              href="/terms-and-conditions"
              onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage('terms'))}
              className="hover:text-white transition-colors"
            >
              Terms &amp; Conditions
            </a>
            <a
              href="/editorial-policy"
              onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage('editorial'))}
              className="hover:text-white transition-colors"
            >
              Editorial Policy
            </a>
            <a
              href="/contact"
              onClick={(e) => handleSpaLinkClick(e, () => onOpenInfoPage('contact'))}
              className="hover:text-white transition-colors"
            >
              Contact Us
            </a>
            {onOpenConsentSettings && (
              <button
                type="button"
                onClick={onOpenConsentSettings}
                className="hover:text-white transition-colors text-amber-300"
              >
                कुकी सेटिंग्स (Cookie Settings)
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
