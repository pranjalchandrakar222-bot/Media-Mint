import { ExternalLink, ShieldCheck } from 'lucide-react';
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
  onOpenAdmin?: () => void;
  onOpenCitizen: () => void;
  onOpenInfoPage: (page: InfoPageType) => void;
  onOpenRashifal?: () => void;
  onOpenConsentSettings?: () => void;
}

export function PortalFooter({
  settings,
  onNavigateHome,
  onSelectCategory,
  onSelectDistrict,
  onOpenAdmin,
  onOpenCitizen,
  onOpenInfoPage,
  onOpenRashifal,
  onOpenConsentSettings,
}: PortalFooterProps) {
  const handleDistrictClick = (dist: string) => {
    if (onSelectDistrict) onSelectDistrict(dist);
    else onSelectCategory('chhattisgarh', dist);
  };

  return (
    <footer className="w-full overflow-x-clip bg-[#0D1B3E] text-slate-300 mt-8 pb-16 md:pb-0">
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-5 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="min-w-0">
          <MediaMintLogo
            compact
            inverted
            tagline={settings.tagline}
            onClick={onNavigateHome}
          />
          <p className="text-[13px] text-slate-300/90 leading-relaxed mt-3">
            MediaMintNews छत्तीसगढ़, देश और दुनिया की निष्पक्ष, तेज़ और प्रमाणिक हिंदी पत्रकारिता के लिए समर्पित डिजिटल न्यूज़ पोर्टल है।
          </p>
          <p className="text-[12.5px] text-slate-400 mt-2.5 break-words">
            संपर्क: {settings.contactEmail}
            {settings.contactPhone?.trim() ? ` · ${settings.contactPhone.trim()}` : ''}
          </p>
          <div className="mt-3.5">
            <PWAInstallButton variant="footer" />
          </div>
        </div>

        <div>
          <h3 className="text-[14.5px] font-extrabold text-white mb-2.5 border-b border-white/15 pb-1.5">
            प्रमुख श्रेणियाँ
          </h3>
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[12.5px]">
            {[
              ['chhattisgarh', 'छत्तीसगढ़'],
              ['dpr-news', 'छत्तीसगढ़ DPR'],
              ['desh', 'देश'],
              ['duniya', 'दुनिया'],
              ['rajneeti', 'राजनीति'],
              ['business', 'बिजनेस'],
              ['khel', 'खेल'],
              ['manoranjan', 'मनोरंजन'],
              ['technology', 'टेक्नोलॉजी'],
              ['shiksha', 'शिक्षा'],
              ['sarkari-naukri', 'सरकारी नौकरी'],
              ['dharma', 'धर्म व संस्कृति'],
            ].map(([slug, label]) => (
              <button
                key={slug}
                type="button"
                onClick={() => onSelectCategory(slug)}
                className="text-left hover:text-white transition-colors"
              >
                {label}
              </button>
            ))}
            {onOpenRashifal && (
              <button
                type="button"
                onClick={onOpenRashifal}
                className="text-left font-bold text-amber-300 hover:text-white transition-colors col-span-2 mt-1"
              >
                ★ आज का दैनिक राशिफल (/rashifal)
              </button>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-[14.5px] font-extrabold text-white mb-2.5 border-b border-white/15 pb-1.5">
            प्रमुख छत्तीसगढ़ जिले
          </h3>
          <div className="grid grid-cols-2 gap-y-1.5 gap-x-3 text-[12.5px]">
            {CG_DISTRICTS.slice(0, 12).map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => handleDistrictClick(dist)}
                className="text-left hover:text-white transition-colors truncate"
              >
                {dist}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onSelectCategory('chhattisgarh')}
            className="mt-2.5 text-[12.5px] font-bold text-amber-300 hover:text-white transition-colors"
          >
            सभी {CG_DISTRICTS.length} जिलों की खबरें →
          </button>
        </div>

        <div>
          <h3 className="text-[14.5px] font-extrabold text-white mb-2.5 border-b border-white/15 pb-1.5">
            संस्थान, नीतियाँ एवं प्रबंधन
          </h3>
          <div className="flex flex-col gap-1.5 text-[12.5px]">
            <button
              type="button"
              onClick={() => onOpenInfoPage('about')}
              className="text-left hover:text-white"
            >
              हमारे बारे में (About Us)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('editorial')}
              className="text-left hover:text-white"
            >
              संपादकीय नीति (Editorial Policy)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('fact-check')}
              className="text-left hover:text-white"
            >
              फैक्ट-चेक नीति (Fact Checking Policy)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('ownership')}
              className="text-left hover:text-white"
            >
              स्वामित्व एवं प्रकाशक (Ownership & Publisher)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('privacy')}
              className="text-left hover:text-white"
            >
              गोपनीयता नीति (Privacy Policy)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('disclaimer')}
              className="text-left hover:text-white"
            >
              अस्वीकरण (Disclaimer)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('terms')}
              className="text-left hover:text-white"
            >
              नियम एवं शर्तें (Terms & Conditions)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('corrections')}
              className="text-left hover:text-white"
            >
              सुधार नीति (Correction Policy)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('grievance')}
              className="text-left hover:text-white"
            >
              शिकायत निवारण (Grievance)
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('contact')}
              className="text-left hover:text-white"
            >
              संपर्क करें (Contact Us)
            </button>
            <button
              type="button"
              onClick={onOpenCitizen}
              className="text-left hover:text-white"
            >
              नागरिक पत्रकारिता (खबर भेजें)
            </button>
            <a
              href="/admin"
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && onOpenAdmin) {
                  e.preventDefault();
                  onOpenAdmin();
                }
              }}
              className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white font-bold w-fit transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Panel (/admin)</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-85" />
            </a>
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
            {CG_DISTRICTS.map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => handleDistrictClick(dist)}
                className="px-2 py-0.5 rounded bg-white/8 hover:bg-[#D90429] text-[11px] font-medium text-slate-200 hover:text-white transition-colors"
              >
                {dist}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-slate-400">
          <span>© 2026 MediaMintNews — हर खबर, एक नई नज़र। सर्वाधिकार सुरक्षित।</span>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => onOpenInfoPage('privacy')}
              className="hover:text-white transition-colors"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('disclaimer')}
              className="hover:text-white transition-colors"
            >
              Disclaimer
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('terms')}
              className="hover:text-white transition-colors"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('corrections')}
              className="hover:text-white transition-colors"
            >
              Corrections
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('grievance')}
              className="hover:text-white transition-colors"
            >
              Grievance
            </button>
            <button
              type="button"
              onClick={() => onOpenInfoPage('contact')}
              className="hover:text-white transition-colors"
            >
              Contact Us
            </button>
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
