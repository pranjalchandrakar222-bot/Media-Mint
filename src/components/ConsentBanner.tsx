import { useState } from 'react';
import { Cookie, Settings2, ShieldCheck, X } from 'lucide-react';
import { handleSpaLinkClick } from '../config/siteConfig';
import {
  isEeaUkChVisitor,
  saveConsentPreferences,
  type ConsentPreferences,
} from '../services/consentService';
import type { InfoPageType } from './PortalFooter';

interface ConsentBannerProps {
  consent: ConsentPreferences;
  forceOpen: boolean;
  onClose: () => void;
  onUpdate: (prefs: ConsentPreferences) => void;
  onOpenPrivacy: (page: InfoPageType) => void;
}

export function ConsentBanner({
  consent,
  forceOpen,
  onClose,
  onUpdate,
  onOpenPrivacy,
}: ConsentBannerProps) {
  const [customizeOpen, setCustomizeOpen] = useState(forceOpen);
  const [analyticsChecked, setAnalyticsChecked] = useState(consent.analytics);
  const [adsChecked, setAdsChecked] = useState(consent.advertising);
  const isEeaRegion = isEeaUkChVisitor();

  const visible = !consent.decided || forceOpen;
  if (!visible) return null;

  const commit = (analytics: boolean, advertising: boolean) => {
    const saved = saveConsentPreferences({ analytics, advertising });
    onUpdate(saved);
    setCustomizeOpen(false);
    onClose();
  };

  return (
    <aside
      role="dialog"
      aria-label="गोपनीयता एवं कुकी सहमति"
      className="fixed bottom-16 md:bottom-4 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-[460px] z-50 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl overflow-hidden no-print"
    >
      <div className="px-4 py-2.5 bg-[#0D1B3E] text-white flex items-center justify-between gap-2 border-b-2 border-[#D90429]">
        <div className="flex items-center gap-2 text-[13px] font-extrabold">
          <Cookie className="w-4 h-4 text-amber-300 shrink-0" />
          <span>गोपनीयता एवं कुकी प्राथमिकताएँ (Consent Mode v2)</span>
        </div>
        {forceOpen && (
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करें"
            className="p-1.5 rounded hover:bg-white/15 text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="p-4 space-y-3 text-[12.5px] text-slate-700 dark:text-slate-200 leading-relaxed">
        <p>
          <strong>MediaMintNews</strong> आवश्यक स्टोरेज (डार्क मोड, फ़ॉन्ट आकार और सुरक्षा) का उपयोग करता है। वैकल्पिक एनालिटिक्स (GA4) और व्यक्तिगत विज्ञापन (Google AdSense) आपकी स्पष्ट सहमति मिलने तक बंद रहते हैं।
          {isEeaRegion && (
            <span className="block mt-1 text-[11.5px] text-slate-500 dark:text-slate-400">
              EEA / UK / Switzerland visitors: personalised ads and analytics cookies remain disabled until you grant consent.
            </span>
          )}{' '}
          <a
            href="/privacy-policy"
            onClick={(e) => handleSpaLinkClick(e, () => onOpenPrivacy('privacy'))}
            className="text-[#D90429] font-bold hover:underline"
          >
            गोपनीयता नीति पढ़ें
          </a>
        </p>

        {(customizeOpen || forceOpen) && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[#0D1B3E] dark:text-white text-[12px]">
                  आवश्यक स्टोरेज (Essential)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  बुनियादी पोर्टल संचालन, थीम और लॉगिन सुरक्षा के लिए अनिवार्य।
                </p>
              </div>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" />
                सक्रिय
              </span>
            </div>

            <label className="flex items-center justify-between gap-2 cursor-pointer pt-1 border-t border-slate-200 dark:border-slate-700">
              <div>
                <p className="font-bold text-[#0D1B3E] dark:text-white text-[12px]">
                  एनालिटिक्स कुकीज़ (Analytics)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  खबरों की गुणवत्ता सुधारने हेतु वैकल्पिक ट्रैफ़िक विश्लेषण (GA4)।
                </p>
              </div>
              <input
                type="checkbox"
                checked={analyticsChecked}
                onChange={(e) => setAnalyticsChecked(e.target.checked)}
                className="accent-[#D90429] w-4 h-4 shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2 cursor-pointer pt-1 border-t border-slate-200 dark:border-slate-700">
              <div>
                <p className="font-bold text-[#0D1B3E] dark:text-white text-[12px]">
                  विज्ञापन कुकीज़ (Advertising / AdSense)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  सक्रिय होने पर प्रासंगिक विज्ञापनों के प्रदर्शन की अनुमति।
                </p>
              </div>
              <input
                type="checkbox"
                checked={adsChecked}
                onChange={(e) => setAdsChecked(e.target.checked)}
                className="accent-[#D90429] w-4 h-4 shrink-0"
              />
            </label>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => commit(true, true)}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[12px] font-bold transition-colors"
          >
            सभी स्वीकार करें
          </button>
          <button
            type="button"
            onClick={() => commit(false, false)}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-[#0D1B3E] dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 text-[12px] font-bold transition-colors"
          >
            केवल आवश्यक
          </button>
          {customizeOpen || forceOpen ? (
            <button
              type="button"
              onClick={() => commit(analyticsChecked, adsChecked)}
              className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#0D1B3E] hover:bg-[#172B5E] text-white text-[12px] font-bold transition-colors"
            >
              चुनी गई प्राथमिकताएँ सेव करें
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setAnalyticsChecked(consent.analytics);
                setAdsChecked(consent.advertising);
                setCustomizeOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[12px] font-semibold"
              title="प्राथमिकताएँ चुनें"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>सेटिंग्स</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
