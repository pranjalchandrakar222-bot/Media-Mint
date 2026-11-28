import { ShieldCheck } from 'lucide-react';
import { CG_DISTRICTS } from '../data/seedCatalog';
import type { SiteSettings } from '../types/cms';
import { MediaMintLogo } from './MediaMintLogo';

interface PortalFooterProps {
  settings: SiteSettings;
  onNavigateHome: () => void;
  onSelectCategory: (slug: string, sub?: string) => void;
  onOpenAdmin: () => void;
  onOpenCitizen: () => void;
}

export function PortalFooter({
  settings,
  onNavigateHome,
  onSelectCategory,
  onOpenAdmin,
  onOpenCitizen,
}: PortalFooterProps) {
  return (
    <footer className="bg-[#0D1B3E] text-slate-300 mt-10 pb-16 md:pb-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-5 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <MediaMintLogo
            compact
            inverted
            tagline={settings.tagline}
            onClick={onNavigateHome}
          />
          <p className="text-[13px] text-slate-300/90 leading-relaxed mt-3.5">
            MediaMintNews छत्तीसगढ़, देश और दुनिया की निष्पक्ष, तेज़ और प्रमाणिक हिंदी पत्रकारिता के लिए समर्पित डिजिटल न्यूज़ पोर्टल है।
          </p>
          <p className="text-[12.5px] text-slate-400 mt-3">
            संपर्क: {settings.contactEmail} · {settings.contactPhone}
          </p>
        </div>

        <div>
          <h3 className="text-[15px] font-extrabold text-white mb-3 border-b border-white/15 pb-1.5">
            प्रमुख श्रेणियाँ
          </h3>
          <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-[13px]">
            {[
              ['chhattisgarh', 'छत्तीसगढ़'],
              ['desh', 'देश'],
              ['duniya', 'दुनिया'],
              ['rajneeti', 'राजनीति'],
              ['business', 'बिजनेस'],
              ['khel', 'खेल'],
              ['technology', 'टेक्नोलॉजी'],
              ['sarkari-naukri', 'सरकारी नौकरी'],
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
          </div>
        </div>

        <div>
          <h3 className="text-[15px] font-extrabold text-white mb-3 border-b border-white/15 pb-1.5">
            छत्तीसगढ़ जिले
          </h3>
          <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-[13px]">
            {CG_DISTRICTS.map((dist) => (
              <button
                key={dist}
                type="button"
                onClick={() => onSelectCategory('chhattisgarh', dist)}
                className="text-left hover:text-white transition-colors"
              >
                {dist}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-[15px] font-extrabold text-white mb-3 border-b border-white/15 pb-1.5">
            संस्थान एवं प्रबंधन
          </h3>
          <div className="flex flex-col gap-2 text-[13px]">
            <button
              type="button"
              onClick={() => onSelectCategory('fact-check')}
              className="text-left hover:text-white"
            >
              फैक्ट चेक नीति
            </button>
            <button
              type="button"
              onClick={onOpenCitizen}
              className="text-left hover:text-white"
            >
              नागरिक पत्रकारिता (खबर भेजें)
            </button>
            <button
              type="button"
              onClick={() => onSelectCategory('video')}
              className="text-left hover:text-white"
            >
              वीडियो न्यूज़ और स्पेशल रिपोर्ट्स
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white font-bold w-fit transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin CMS (/admin/login)</span>
            </button>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-slate-400">
          <span>© 2026 MediaMintNews — हर खबर, एक नई नज़र। सर्वाधिकार सुरक्षित।</span>
          <span>महासमुंद · रायपुर · बिलासपुर · दुर्ग · बस्तर</span>
        </div>
      </div>
    </footer>
  );
}
