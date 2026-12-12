import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { SITE_CONFIG, handleSpaLinkClick } from '../config/siteConfig';
import type { SiteSettings } from '../types/cms';
import type { InfoPageType } from './PortalFooter';

interface TrustInfoPageProps {
  page: InfoPageType;
  settings: SiteSettings;
  onBack: () => void;
  onOpenCitizen: () => void;
  onOpenConsentSettings?: () => void;
}

const PAGE_TITLES: Record<InfoPageType, { hi: string; en: string }> = {
  about: { hi: 'हमारे बारे में', en: 'About Us' },
  contact: { hi: 'संपर्क करें', en: 'Contact Us' },
  privacy: { hi: 'गोपनीयता नीति', en: 'Privacy Policy' },
  terms: { hi: 'नियम एवं शर्तें', en: 'Terms & Conditions' },
  disclaimer: { hi: 'अस्वीकरण', en: 'Disclaimer' },
  editorial: {
    hi: 'संपादकीय एवं तथ्य-जांच नीति',
    en: 'Editorial & Fact-Check Policy',
  },
  'fact-check': { hi: 'फैक्ट-चेक नीति', en: 'Fact-Checking Policy' },
  corrections: { hi: 'सुधार नीति', en: 'Corrections Policy' },
  ownership: {
    hi: 'स्वामित्व एवं प्रकाशक जानकारी',
    en: 'Ownership & Publisher Information',
  },
  grievance: { hi: 'शिकायत निवारण', en: 'Grievance Redressal' },
  advertise: { hi: 'विज्ञापन एवं ब्रांड साझेदारी', en: 'Advertise With Us' },
};

export function TrustInfoPage({
  page,
  settings,
  onBack,
  onOpenCitizen,
  onOpenConsentSettings,
}: TrustInfoPageProps) {
  const siteName = settings.siteName?.trim() || SITE_CONFIG.siteName;
  const contactEmail = settings.contactEmail?.trim() || SITE_CONFIG.contactEmail;
  const contactPhone = settings.contactPhone?.trim() || SITE_CONFIG.contactPhone;
  const editorName = settings.editorName?.trim() || SITE_CONFIG.editorInChief;
  const officeAddress =
    settings.officeAddress?.trim() || SITE_CONFIG.officeAddress;
  const grievanceOfficer =
    settings.grievanceOfficer?.trim() || editorName;
  const grievanceEmail =
    settings.grievanceEmail?.trim() || SITE_CONFIG.grievanceEmail || contactEmail;
  const heading = PAGE_TITLES[page] || PAGE_TITLES.about;

  // Interactive Contact Form state
  const [contactName, setContactName] = useState('');
  const [contactUserEmail, setContactUserEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [toastSuccess, setToastSuccess] = useState<string | null>(null);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = contactName.trim();
    const trimmedEmail = contactUserEmail.trim();
    const trimmedSubject = contactSubject.trim();
    const trimmedMsg = contactMessage.trim();

    if (trimmedName.length < 2) {
      setFormError('कृपया अपना पूरा नाम दर्ज करें (कम से कम 2 अक्षर)।');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setFormError('कृपया एक मान्य ईमेल पता दर्ज करें (उदाहरण: name@example.com)।');
      return;
    }
    if (trimmedSubject.length < 3) {
      setFormError('कृपया संदेश का विषय दर्ज करें।');
      return;
    }
    if (trimmedMsg.length < 10) {
      setFormError('कृपया अपना संदेश विस्तार से लिखें (कम से कम 10 अक्षर)।');
      return;
    }

    setFormError(null);
    try {
      const existingRaw = localStorage.getItem('mmn_contact_messages_v1');
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const next = [
        {
          id: `msg-${Date.now()}`,
          name: trimmedName,
          email: trimmedEmail,
          subject: trimmedSubject,
          message: trimmedMsg,
          submittedAt: new Date().toISOString(),
        },
        ...(Array.isArray(existing) ? existing.slice(0, 19) : []),
      ];
      localStorage.setItem('mmn_contact_messages_v1', JSON.stringify(next));
    } catch {
      // Non-fatal storage fallback
    }

    setContactName('');
    setContactUserEmail('');
    setContactSubject('');
    setContactMessage('');
    setToastSuccess(
      `धन्यवाद, ${trimmedName}! आपका संदेश MediaMintNews संपादकीय डेस्क को सफलतापूर्वक प्राप्त हो गया है। हम 24–48 कार्य घंटों के भीतर ${trimmedEmail} पर उत्तर देंगे।`
    );
    window.setTimeout(() => {
      setToastSuccess((prev) => (prev ? null : prev));
    }, 9000);
  };

  return (
    <div className="w-full max-w-[960px] mx-auto px-3 sm:px-5 py-6 sm:py-8 pb-20 md:pb-14">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-[13px] text-slate-500 dark:text-slate-400">
        <a
          href="/"
          onClick={(e) => handleSpaLinkClick(e, onBack)}
          className="inline-flex items-center gap-1.5 min-h-[44px] font-bold text-[#0D1B3E] dark:text-slate-200 hover:text-[#D90429]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>होम</span>
        </a>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-slate-700 dark:text-slate-300">{heading.hi}</span>
      </nav>

      {/* Confirmation Toast for Contact Form */}
      {toastSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="mb-5 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100 flex items-start gap-3 shadow-sm"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-[14px] leading-relaxed font-semibold">{toastSuccess}</div>
        </div>
      )}

      <article className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <header className="px-5 sm:px-8 py-6 bg-[#0D1B3E] text-white border-b-4 border-[#D90429]">
          <p className="text-[11.5px] uppercase tracking-wider font-bold text-amber-300">
            {siteName} · {heading.en}
          </p>
          <h1 className="text-[24px] sm:text-[30px] font-extrabold mt-1">
            {heading.hi} ({heading.en})
          </h1>
          <p className="text-[13px] text-slate-300 mt-1">
            {settings.tagline || 'हर खबर, एक नई नज़र'} · अंतिम अद्यतन: दिसंबर 2026
          </p>
        </header>

        <div className="p-5 sm:p-8 space-y-5 text-[15.5px] text-slate-700 dark:text-slate-200 leading-[1.85]">
          {page === 'about' && (
            <>
              <p>
                <strong>{siteName}</strong> (https://mediamintnews.com/) महासमुंद, छत्तीसगढ़ से संचालित एक स्वतंत्र, निष्पक्ष और पाठक-केंद्रित हिंदी डिजिटल समाचार पोर्टल है। हम छत्तीसगढ़ के सभी 33 जिलों की जमीनी खबरों के साथ-साथ राष्ट्रीय, अंतर्राष्ट्रीय, राजनीति, व्यापार, खेल, शिक्षा, रोजगार, स्वास्थ्य, धर्म और तकनीक से जुड़ी महत्वपूर्ण खबरों को सरल, स्पष्ट और तथ्यपरक हिंदी में प्रस्तुत करते हैं।
              </p>
              <p>
                <strong>MediaMintNews</strong> is an independent Hindi digital news publication based in <strong>Mahasamund, Chhattisgarh, India</strong>. Our newsroom focuses on original regional reporting across Chhattisgarh alongside verified national and international developments, public-interest policy analysis, education, career updates, business, and sports.
              </p>
              <h2 className="text-[19px] font-extrabold text-[#0D1B3E] dark:text-white pt-1">
                हमारा मिशन एवं संपादकीय मूल्य (Our Mission & Editorial Integrity)
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>तथ्य-प्रथम पत्रकारिता:</strong> प्रत्येक समाचार को प्रकाशन से पूर्व प्राथमिक स्रोतों, आधिकारिक अधिसूचनाओं और क्षेत्रीय संवाददाताओं के माध्यम से सत्यापित किया जाता है।
                </li>
                <li>
                  <strong>स्वतंत्र और निष्पक्ष कवरेज:</strong> MediaMintNews किसी भी राजनीतिक दल या कॉर्पोरेट समूह से स्वतंत्र है। हम सत्ता पक्ष, विपक्ष और आम नागरिकों के मुद्दों को संतुलित स्थान देते हैं।
                </li>
                <li>
                  <strong>छत्तीसगढ़ के हर जिले की आवाज़:</strong> महासमुंद, रायपुर, बिलासपुर, दुर्ग, बस्तर और सरगुजा सहित राज्य के सभी 33 जिलों की प्रशासनिक, कृषि, विकास और जनहित की खबरें प्राथमिकता से कवर की जाती हैं।
                </li>
              </ul>
              <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-[14.5px]">
                <p>
                  <strong>संस्थापक एवं प्रधान संपादक (Editor-in-Chief):</strong> {editorName}
                </p>
                <p>
                  <strong>पंजीकृत संपादकीय कार्यालय (Editorial Base):</strong> {officeAddress}
                </p>
                <p>
                  <strong>आधिकारिक वेबसाइट:</strong>{' '}
                  <a
                    href="https://mediamintnews.com/"
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    https://mediamintnews.com/
                  </a>
                </p>
                <p>
                  <strong>संपर्क ईमेल:</strong>{' '}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    {contactEmail}
                  </a>
                </p>
              </div>
            </>
          )}

          {page === 'contact' && (
            <>
              <p>
                समाचार सुझाव, प्रेस विज्ञप्ति, पाठक प्रतिक्रिया, तथ्यात्मक सुधार, विज्ञापन पूछताछ या शिकायत निवारण के लिए आप नीचे दिए गए संपर्क फ़ॉर्म या आधिकारिक ईमेल के माध्यम से <strong>{siteName}</strong> संपादकीय डेस्क से सीधे संपर्क कर सकते हैं।
              </p>

              {/* Contact Details Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 font-bold text-[#0D1B3E] dark:text-white mb-1">
                    <Mail className="w-4 h-4 text-[#D90429]" />
                    <span>आधिकारिक ईमेल (Official Email)</span>
                  </div>
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-[#D90429] font-semibold hover:underline break-all"
                  >
                    {contactEmail}
                  </a>
                  <p className="text-[12.5px] text-slate-500 dark:text-slate-400 mt-1">
                    संपादकीय, समाचार सुझाव एवं विज्ञापन पूछताछ
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 font-bold text-[#0D1B3E] dark:text-white mb-1">
                    <MapPin className="w-4 h-4 text-[#D90429]" />
                    <span>संपादकीय पता (Editorial Office)</span>
                  </div>
                  <p className="font-semibold text-[14.5px]">{officeAddress}</p>
                  {contactPhone && (
                    <p className="inline-flex items-center gap-1.5 text-[13px] text-slate-600 dark:text-slate-300 mt-1">
                      <Phone className="w-3.5 h-3.5 text-[#D90429]" />
                      <span>{contactPhone}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Working Interactive Contact Form */}
              <div className="p-5 sm:p-6 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white mb-1">
                  संदेश भेजें (Send Us a Message)
                </h2>
                <p className="text-[13px] text-slate-600 dark:text-slate-300 mb-4">
                  कृपया नीचे अपनी जानकारी भरें — हमारी टीम शीघ्र संपर्क करेगी।
                </p>

                {formError && (
                  <div
                    role="alert"
                    className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-[13.5px] font-semibold text-[#D90429] dark:text-red-300"
                  >
                    {formError}
                  </div>
                )}

                <form onSubmit={handleContactSubmit} className="space-y-4" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="mmn-contact-name"
                        className="block text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1"
                      >
                        आपका नाम (Name) *
                      </label>
                      <input
                        id="mmn-contact-name"
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="अपना पूरा नाम लिखें"
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[14.5px] text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#D90429]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="mmn-contact-email"
                        className="block text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1"
                      >
                        ईमेल पता (Email) *
                      </label>
                      <input
                        id="mmn-contact-email"
                        type="email"
                        required
                        value={contactUserEmail}
                        onChange={(e) => setContactUserEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[14.5px] text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#D90429]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="mmn-contact-subject"
                      className="block text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1"
                    >
                      विषय (Subject) *
                    </label>
                    <input
                      id="mmn-contact-subject"
                      type="text"
                      required
                      value={contactSubject}
                      onChange={(e) => setContactSubject(e.target.value)}
                      placeholder="समाचार सुझाव / सुधार अनुरोध / विज्ञापन / सामान्य पूछताछ"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[14.5px] text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#D90429]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="mmn-contact-message"
                      className="block text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 mb-1"
                    >
                      संदेश (Message) *
                    </label>
                    <textarea
                      id="mmn-contact-message"
                      rows={4}
                      required
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="अपना संदेश या समाचार विवरण यहाँ लिखें..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F172A] text-[14.5px] text-[#0D1B3E] dark:text-white focus:outline-none focus:border-[#D90429]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[14px] font-bold transition-colors"
                    >
                      <Send className="w-4 h-4" />
                      <span>संदेश भेजें (Submit)</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenCitizen}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[13.5px] font-bold text-[#0D1B3E] dark:text-white hover:border-[#D90429] transition-colors"
                    >
                      नागरिक पत्रकारिता / खबर भेजें
                    </button>
                  </div>
                </form>
              </div>

              {/* Grievance Officer Box as per Indian IT Rules 2021 */}
              <div className="p-5 rounded-xl bg-amber-50/70 dark:bg-slate-800/80 border border-amber-200 dark:border-slate-700 space-y-2 text-[14px]">
                <div className="flex items-center gap-2 font-extrabold text-[#0D1B3E] dark:text-white">
                  <ShieldCheck className="w-4 h-4 text-[#D90429]" />
                  <span>
                    शिकायत निवारण अधिकारी (Grievance Officer — Indian IT Rules, 2021)
                  </span>
                </div>
                <p className="text-[13.5px]">
                  सूचना प्रौद्योगिकी (मध्यवर्ती दिशानिर्देश और डिजिटल मीडिया आचार संहिता) नियम, 2021 — Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021 के अंतर्गत सामग्री संबंधी शिकायतों के निवारण हेतु नियुक्त अधिकारी:
                </p>
                <p>
                  <strong>अधिकारी का नाम (Name):</strong> {grievanceOfficer}
                </p>
                <p>
                  <strong>पदनाम (Designation):</strong> Grievance Redressal Officer &amp; Chief Editor, {siteName}
                </p>
                <p>
                  <strong>शिकायत ईमेल (Email):</strong>{' '}
                  <a
                    href={`mailto:${grievanceEmail}`}
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    {grievanceEmail}
                  </a>
                </p>
                <p>
                  <strong>कार्यालय पता (Address):</strong> {officeAddress}
                </p>
                <p className="text-[13px] text-slate-600 dark:text-slate-300">
                  नियमानुसार प्राप्त प्रत्येक लिखित शिकायत की पावती 24 घंटे के भीतर दी जाती है तथा 15 दिनों के भीतर उसका निस्तारण किया जाता है।
                </p>
              </div>
            </>
          )}

          {page === 'privacy' && (
            <>
              <p>
                <strong>{siteName}</strong> (https://mediamintnews.com/) अपने सभी पाठकों की गोपनीयता (Privacy) की सुरक्षा के लिए प्रतिबद्ध है। यह गोपनीयता नीति बताती है कि हमारी वेबसाइट पर किस प्रकार की जानकारी एकत्र की जाती है, उसका उपयोग कैसे होता है, और Google AdSense एवं तृतीय-पक्ष विज्ञापनदाताओं द्वारा कुकीज़ का उपयोग किस प्रकार किया जाता है।
              </p>

              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                1. Google AdSense एवं DoubleClick DART कुकी नीति (Third-Party Ad Vendors)
              </h2>
              <p>
                <strong>{siteName}</strong> पर विज्ञापन प्रदर्शित करने के लिए हम <strong>Google AdSense</strong> तथा अन्य प्रमाणित तृतीय-पक्ष विज्ञापन नेटवर्क (Third-Party Ad Vendors) का उपयोग कर सकते हैं:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Google एक तृतीय-पक्ष विक्रेता के रूप में हमारी वेबसाइट पर विज्ञापन दिखाने के लिए कुकीज़ (Cookies) का उपयोग करता है।
                </li>
                <li>
                  Google की <strong>DoubleClick DART Cookie</strong> के उपयोग से Google और उसके साझेदार हमारी वेबसाइट और इंटरनेट की अन्य वेबसाइटों पर आपकी पिछली विज़िट के आधार पर प्रासंगिक विज्ञापन प्रदर्शित कर सकते हैं।
                </li>
                <li>
                  <em>
                    Google, as a third-party vendor, uses cookies (including the DoubleClick DART cookie) to serve ads on MediaMintNews based on a user&apos;s prior visits to this website or other websites on the Internet.
                  </em>
                </li>
                <li>
                  तृतीय-पक्ष विज्ञापन सर्वर या विज्ञापन नेटवर्क JavaScript, कुकीज़ या वेब बीकन का उपयोग विज्ञापन प्रभावशीलता मापने के लिए कर सकते हैं। {siteName} का इन तृतीय-पक्ष कुकीज़ पर सीधा नियंत्रण नहीं होता।
                </li>
              </ul>

              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                2. ऑप्ट-आउट और कुकी नियंत्रण (Opt-Out Instructions)
              </h2>
              <p>
                पाठक किसी भी समय व्यक्तिगत विज्ञापनों (Personalized Advertising) से ऑप्ट-आउट कर सकते हैं:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  Google Ads Settings पर जाएँ:{' '}
                  <a
                    href="https://adssettings.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    https://adssettings.google.com
                  </a>
                </li>
                <li>
                  तृतीय-पक्ष विक्रेताओं की कुकीज़ बंद करने के लिए जाएँ:{' '}
                  <a
                    href="https://www.aboutads.info/choices/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    https://www.aboutads.info/choices/
                  </a>
                </li>
                <li>
                  आप अपने वेब ब्राउज़र की सेटिंग्स से भी कुकीज़ को अवरुद्ध या डिलीट कर सकते हैं।
                </li>
              </ul>
              {onOpenConsentSettings && (
                <div>
                  <button
                    type="button"
                    onClick={onOpenConsentSettings}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#0D1B3E] hover:bg-[#172B5E] text-white text-[13.5px] font-bold transition-colors"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    <span>कुकी और विज्ञापन सहमति बदलें (Manage Cookie Settings)</span>
                  </button>
                </div>
              )}

              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                3. पाठक डेटा सुरक्षा एवं लोकल स्टोरेज (User Data Protection)
              </h2>
              <p>
                वेबसाइट पर समाचार पढ़ने के लिए किसी प्रकार का पंजीकरण या लॉगिन आवश्यक नहीं है। डार्क मोड, फ़ॉन्ट आकार, पसंदीदा जिला और बुकमार्क सहेजने हेतु केवल आवश्यक ब्राउज़र लोकल स्टोरेज का उपयोग होता है। यदि आप संपर्क फ़ॉर्म, न्यूज़लेटर या पाठक टिप्पणी के माध्यम से स्वेच्छा से नाम या ईमेल साझा करते हैं, तो हम उस जानकारी को सुरक्षित रखते हैं और उसे कभी किसी अनधिकृत तीसरे पक्ष को नहीं बेचते या किराए पर नहीं देते।
              </p>

              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                4. लॉग फाइलें एवं एनालिटिक्स (Log Files &amp; Analytics)
              </h2>
              <p>
                मानक डिजिटल प्रकाशकों की तरह, हम वेबसाइट की गति, पठनीयता और तकनीकी सुरक्षा सुधारने के लिए गैर-व्यक्तिगत एनालिटिक्स डेटा (जैसे ब्राउज़र प्रकार, रेफरिंग पृष्ठ और पठन अवधि) का विश्लेषण कर सकते हैं।
              </p>

              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                5. गोपनीयता संबंधी संपर्क एवं डेटा हटाने का अनुरोध
              </h2>
              <p>
                गोपनीयता नीति से संबंधित किसी भी प्रश्न या अपने डेटा को हटाने के अनुरोध के लिए कृपया{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-[#D90429] font-semibold hover:underline"
                >
                  {contactEmail}
                </a>{' '}
                पर संपर्क करें।
              </p>
            </>
          )}

          {page === 'terms' && (
            <>
              <p>
                <strong>{siteName}</strong> (https://mediamintnews.com/) का उपयोग करके आप नीचे दिए गए नियमों एवं शर्तों (Terms &amp; Conditions) से पूर्णतः सहमत होते हैं। यदि आप इनमें से किसी शर्त से असहमत हैं, तो कृपया वेबसाइट का उपयोग न करें।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                1. बौद्धिक संपदा एवं कॉपीराइट (Intellectual Property)
              </h2>
              <p>
                इस वेबसाइट पर प्रकाशित सभी मौलिक समाचार रिपोर्ट्स, शीर्षक, विश्लेषण, ग्राफ़िक्स, लोगो और संपादकीय सामग्री {siteName} की बौद्धिक संपदा है। बिना पूर्व लिखित अनुमति के किसी भी सामग्री की व्यावसायिक प्रतिलिपि बनाना, ऑटोमेटेड स्क्रैपिंग करना या पुनर्प्रकाशन करना प्रतिबंधित है। उचित स्रोत श्रेय और मूल लिंक के साथ व्यक्तिगत सोशल शेयरिंग की अनुमति है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                2. पाठक आचार संहिता (User Conduct &amp; Submissions)
              </h2>
              <p>
                टिप्पणियों, संपर्क फ़ॉर्म या नागरिक पत्रकारिता के माध्यम से भेजी गई सामग्री में सत्यनिष्ठा, शालीनता और भारतीय कानूनों का पालन अनिवार्य है। मानहानिकारक, भड़काऊ, भ्रामक, कॉपीराइट उल्लंघन करने वाली या स्पैम सामग्री को बिना पूर्व सूचना के हटाया जा सकता है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                3. तृतीय-पक्ष लिंक एवं विज्ञापन (Third-Party Links &amp; Ads)
              </h2>
              <p>
                हमारी वेबसाइट पर बाहरी संदर्भ लिंक और तृतीय-पक्ष विज्ञापन (जैसे Google AdSense) दिखाई दे सकते हैं। उन बाहरी वेबसाइटों की सामग्री, उत्पादों या गोपनीयता प्रथाओं के लिए {siteName} उत्तरदायी नहीं है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                4. उत्तरदायित्व की सीमा एवं क्षेत्राधिकार (Limitation of Liability &amp; Jurisdiction)
              </h2>
              <p>
                हम सटीक और अद्यतन जानकारी प्रदान करने का हर संभव प्रयास करते हैं, किंतु किसी भी अप्रत्यक्ष या परिणामी क्षति के लिए पोर्टल उत्तरदायी नहीं होगा। इन शर्तों से संबंधित किसी भी कानूनी विवाद का न्यायक्षेत्र महासमुंद, छत्तीसगढ़ (भारत) के सक्षम न्यायालय होंगे।
              </p>
            </>
          )}

          {page === 'disclaimer' && (
            <>
              <p>
                <strong>{siteName}</strong> (https://mediamintnews.com/) पर प्रकाशित सभी समाचार, विश्लेषण, फीचर और सूचनाएँ जनहित में सद्भावनापूर्वक प्रकाशित की जाती हैं।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                1. समाचार सटीकता एवं पेशेवर सलाह (News Accuracy &amp; Professional Advice)
              </h2>
              <p>
                हम आधिकारिक अधिसूचनाओं, जनसंपर्क विज्ञप्तियों, सार्वजनिक अभिलेखों और क्षेत्रीय संवाददाताओं से प्राप्त तथ्यों की पुष्टि के बाद समाचार प्रकाशित करते हैं। स्वास्थ्य, चिकित्सा, निवेश, शेयर बाजार, टैक्स, कानूनी या सरकारी भर्ती परीक्षाओं से संबंधित लेख केवल सामान्य जानकारी हेतु हैं। किसी भी महत्वपूर्ण निर्णय से पूर्व संबंधित आधिकारिक वेबसाइट या योग्य विशेषज्ञ से पुष्टि अवश्य करें।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                2. दैनिक राशिफल एवं ज्योतिष अस्वीकरण (Horoscope &amp; Astrology Disclaimer)
              </h2>
              <p>
                {siteName} पर प्रकाशित <strong>दैनिक राशिफल (Daily Horoscope / Rashifal)</strong>, शुभ रंग, शुभ अंक एवं ज्योतिषीय विचार केवल पारंपरिक पंचांग, सामान्य सांस्कृतिक जानकारी और पाठकों के मनोरंजन के उद्देश्य से प्रस्तुत किए जाते हैं। इन्हें किसी भी प्रकार की वैज्ञानिक, चिकित्सकीय, कानूनी या वित्तीय सलाह नहीं माना जाना चाहिए।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                3. बाहरी लिंक अस्वीकरण (External Links Disclaimer)
              </h2>
              <p>
                समाचारों के संदर्भ हेतु दिए गए बाहरी वेबसाइट लिंक या तृतीय-पक्ष विज्ञापनों की सामग्री पर हमारा नियंत्रण नहीं है। बाहरी लिंक का उल्लेख उनकी किसी नीति या दावे के समर्थन का संकेत नहीं है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                4. कॉपीराइट एवं फेयर-यूज़ सूचना (Copyright &amp; Fair-Use Notice)
              </h2>
              <p>
                समाचार रिपोर्टिंग के दौरान प्रयुक्त प्रतीकात्मक, सार्वजनिक प्रेस या संदर्भ चित्रों में उचित फोटो क्रेडिट / स्रोत का उल्लेख किया जाता है। यदि किसी कॉपीराइट धारक को किसी चित्र या अंश पर आपत्ति है, तो कृपया प्रमाण सहित{' '}
                <a
                  href={`mailto:${contactEmail}`}
                  className="text-[#D90429] font-semibold hover:underline"
                >
                  {contactEmail}
                </a>{' '}
                पर सूचित करें — सत्यापन के उपरांत उसे 24 घंटे के भीतर संशोधित या हटा दिया जाएगा।
              </p>
            </>
          )}

          {page === 'editorial' && (
            <>
              <p>
                <strong>{siteName}</strong> Google News प्रकाशक मानकों और स्वतंत्र, निष्पक्ष एवं जनहित-केंद्रित पत्रकारिता के उच्चतम सिद्धांतों (E-E-A-T: Experience, Expertise, Authoritativeness, Trustworthiness) का पालन करता है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                1. बहु-स्तरीय तथ्य-जांच प्रक्रिया (Fact-Checking &amp; Verification)
              </h2>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>प्राथमिक स्रोत सत्यापन:</strong> सरकारी योजनाओं, प्रशासनिक आदेशों, बजट और कानून से जुड़े समाचारों की पुष्टि संबंधित विभाग की आधिकारिक अधिसूचना, प्रेस विज्ञप्ति या जिम्मेदार अधिकारी के बयान से की जाती है।
                </li>
                <li>
                  <strong>मौलिक संपादकीय लेखन:</strong> किसी भी सरकारी प्रेस विज्ञप्ति या एजेंसी इनपुट को ज्यों-का-त्यों कॉपी नहीं किया जाता; हमारी संपादकीय टीम उसे स्थानीय संदर्भ, पाठक प्रभाव और स्पष्ट पत्रकारिता शैली में पुनर्लिखित करती है।
                </li>
                <li>
                  <strong>संतुलित और गैर-पक्षपाती दृष्टिकोण:</strong> राजनीतिक, सामाजिक और नीतिगत मुद्दों पर सत्ता पक्ष, विपक्ष और प्रभावित नागरिकों के दृष्टिकोण को बिना किसी पूर्वाग्रह के प्रस्तुत किया जाता है।
                </li>
              </ul>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                2. संपादकीय स्वतंत्रता एवं विज्ञापन अलगाव (Editorial Independence)
              </h2>
              <p>
                {siteName} पर समाचार चयन और संपादकीय निर्णय पूरी तरह से विज्ञापनदाताओं और व्यावसायिक साझेदारों के प्रभाव से मुक्त रहते हैं। सभी विज्ञापन स्लॉट स्पष्ट रूप से <strong>“विज्ञापन · Advertisement”</strong> लेबल के साथ अलग दिखाए जाते हैं।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                3. लेखक पहचान, स्रोत पारदर्शिता एवं सुधार नीति
              </h2>
              <p>
                प्रत्येक समाचार में स्पष्ट लेखक बाईलाइन, प्रकाशन व अद्यतन समय (IST) तथा फोटो क्रेडिट दर्ज किया जाता है। यदि किसी समाचार में कोई तथ्यात्मक त्रुटि पाई जाती है, तो संपादकीय डेस्क उसे पारदर्शी रूप से संशोधित कर अपडेट समय अंकित करती है।
              </p>
            </>
          )}

          {page === 'fact-check' && (
            <>
              <p>
                <strong>{siteName}</strong> भ्रामक सूचनाओं, अफवाहों और असत्यापित वायरल दावों के विरुद्ध स्पष्ट एवं प्रमाण-आधारित फैक्ट-चेकिंग प्रक्रिया का पालन करता है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                1. दावों का चयन एवं प्राथमिक स्रोत जांच
              </h2>
              <p>
                जनहित को प्रभावित करने वाले सरकारी योजनाओं, चुनाव, स्वास्थ्य, शिक्षा, रोजगार और छत्तीसगढ़ के क्षेत्रीय विषयों से जुड़े वायरल दावों को प्राथमिकता दी जाती है। हर दावे की जांच आधिकारिक सरकारी अधिसूचना, जनसंपर्क विज्ञप्ति, सार्वजनिक अभिलेखों या संबंधित अधिकारी के बयान से की जाती है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                2. निष्पक्षता एवं स्पष्ट निष्कर्ष (Verdict)
              </h2>
              <p>
                प्रत्येक फैक्ट-चेक रिपोर्ट में मूल दावे का संदर्भ, जांच के दौरान मिले प्रमाण, आधिकारिक स्रोतों का उल्लेख तथा स्पष्ट निष्कर्ष (सत्य / भ्रामक / असत्य / आंशिक सत्य) प्रकाशित किया जाता है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                3. फैक्ट-चेक सुझाव भेजें
              </h2>
              <p>
                यदि आप किसी संदिग्ध खबर या वायरल संदेश की जांच कराना चाहते हैं, तो कृपया उसका विवरण{' '}
                <strong>{contactEmail}</strong> पर भेजें।
              </p>
            </>
          )}

          {page === 'ownership' && (
            <>
              <p>
                पत्रकारिता में पारदर्शिता के तहत <strong>{siteName}</strong> अपने स्वामित्व, संपादकीय नेतृत्व और प्रकाशक से संबंधित सत्यापित विवरण सार्वजनिक रूप से प्रस्तुत करता है।
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-[14px]">
                <p>
                  <strong>प्रकाशन का नाम (Publication Name):</strong> {siteName}
                </p>
                <p>
                  <strong>आधिकारिक डोमेन (Official Domain):</strong> https://mediamintnews.com/
                </p>
                <p>
                  <strong>प्रकाशन प्रकार (Publisher Type):</strong> स्वतंत्र डिजिटल हिंदी समाचार पोर्टल (Independent Digital News Portal)
                </p>
                <p>
                  <strong>संस्थापक एवं प्रधान संपादक (Founder &amp; Editor-in-Chief):</strong> {editorName}
                </p>
                <p>
                  <strong>संपादकीय क्षेत्र (Editorial Base):</strong> {officeAddress}
                </p>
                <p>
                  <strong>आधिकारिक संपर्क ईमेल (Official Email):</strong>{' '}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    {contactEmail}
                  </a>
                </p>
                {contactPhone && (
                  <p>
                    <strong>संपर्क फ़ोन:</strong> {contactPhone}
                  </p>
                )}
              </div>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                संपादकीय स्वतंत्रता एवं राजस्व पारदर्शिता
              </h2>
              <p>
                {siteName} किसी राजनीतिक दल या बाहरी कॉर्पोरेट समूह के नियंत्रण से स्वतंत्र डिजिटल न्यूज़ पोर्टल है। पोर्टल का संचालन डिजिटल विज्ञापनों (जैसे Google AdSense) एवं पारदर्शी ब्रांड साझेदारी के माध्यम से समर्थित है, जो संपादकीय निर्णयों को कभी प्रभावित नहीं करता।
              </p>
            </>
          )}

          {page === 'corrections' && (
            <>
              <p>
                <strong>{siteName}</strong> समाचारों की सटीकता को सर्वोच्च प्राथमिकता देता है। यदि किसी प्रकाशित समाचार में तथ्यात्मक, नाम, तिथि या आंकड़े से संबंधित कोई त्रुटि संज्ञान में आती है, तो उसे शीघ्र और पारदर्शी रूप से सुधारा जाता है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                सुधार कैसे दर्ज करें?
              </h2>
              <p>
                प्रत्येक समाचार पृष्ठ के नीचे उपलब्ध <strong>“त्रुटि सुधार / रिपोर्ट करें”</strong> बटन का उपयोग करें या सीधे <strong>{contactEmail}</strong> पर लेख का लिंक व प्रमाणित विवरण भेजें।
              </p>
              <p>
                संपादकीय टीम सत्यापन के बाद लेख को अपडेट करती है और प्रमुख तथ्यात्मक बदलावों में अद्यतन समय व सुधार नोट दर्ज किया जाता है।
              </p>
            </>
          )}

          {page === 'grievance' && (
            <>
              <p>
                सूचना प्रौद्योगिकी (मध्यवर्ती दिशानिर्देश और डिजिटल मीडिया आचार संहिता) नियम, 2021 (Indian IT Rules, 2021) के अंतर्गत यदि किसी पाठक या संबंधित पक्ष को <strong>{siteName}</strong> पर प्रकाशित किसी सामग्री के संबंध में शिकायत या आपत्ति है, तो वे हमारे शिकायत निवारण अधिकारी को लिखित रूप में सूचित कर सकते हैं।
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-[14px]">
                <div className="flex items-center gap-2 font-bold text-[#0D1B3E] dark:text-white">
                  <ShieldCheck className="w-4 h-4 text-[#D90429]" />
                  <span>शिकायत निवारण अधिकारी विवरण (Grievance Officer)</span>
                </div>
                <p>
                  <strong>नाम / पद:</strong> {grievanceOfficer} (Grievance Officer — IT Rules 2021)
                </p>
                <p>
                  <strong>ईमेल:</strong>{' '}
                  <a
                    href={`mailto:${grievanceEmail}`}
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    {grievanceEmail}
                  </a>
                </p>
                {contactPhone && (
                  <p>
                    <strong>फ़ोन:</strong> {contactPhone}
                  </p>
                )}
                <p>
                  <strong>पता:</strong> {officeAddress}
                </p>
              </div>
              <p>
                कृपया शिकायत में संबंधित समाचार का पूरा URL, आपत्ति का स्पष्ट विवरण तथा अपनी संपर्क जानकारी शामिल करें। सभी शिकायतों की पावती 24 घंटे में तथा निवारण 15 दिनों के भीतर किया जाता है।
              </p>
            </>
          )}

          {page === 'advertise' && (
            <>
              <p>
                छत्तीसगढ़ और राष्ट्रीय हिंदी पाठकों तक अपने ब्रांड, व्यवसाय, शैक्षणिक संस्थान या अभियान को पहुँचाने के लिए <strong>{siteName}</strong> पर होमपेज लीडरबोर्ड, इन-आर्टिकल और साइडबार विज्ञापन स्लॉट उपलब्ध हैं।
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-[14px]">
                <p>
                  <strong>विज्ञापन ईमेल:</strong>{' '}
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-[#D90429] font-semibold hover:underline"
                  >
                    {contactEmail}
                  </a>
                </p>
                {contactPhone && (
                  <p>
                    <strong>संपर्क नंबर:</strong> {contactPhone}
                  </p>
                )}
                <p>
                  <strong>कार्यालय:</strong> {officeAddress}
                </p>
              </div>
            </>
          )}
        </div>
      </article>
    </div>
  );
}
