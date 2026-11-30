import { ArrowLeft, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import type { SiteSettings } from '../types/cms';
import type { InfoPageType } from './PortalFooter';

interface TrustInfoPageProps {
  page: InfoPageType;
  settings: SiteSettings;
  onBack: () => void;
  onOpenCitizen: () => void;
}

const PAGE_TITLES: Record<InfoPageType, { hi: string; en: string }> = {
  about: { hi: 'हमारे बारे में', en: 'About Us' },
  contact: { hi: 'संपर्क करें', en: 'Contact Us' },
  privacy: { hi: 'गोपनीयता नीति', en: 'Privacy Policy' },
  terms: { hi: 'नियम एवं शर्तें', en: 'Terms & Conditions' },
  disclaimer: { hi: 'अस्वीकरण', en: 'Disclaimer' },
  editorial: { hi: 'संपादकीय नीति', en: 'Editorial Policy' },
  'fact-check': { hi: 'फैक्ट-चेक नीति', en: 'Fact Checking Policy' },
  corrections: { hi: 'सुधार नीति', en: 'Correction Policy' },
  ownership: { hi: 'स्वामित्व एवं प्रकाशक जानकारी', en: 'Ownership & Publisher Information' },
  grievance: { hi: 'शिकायत निवारण', en: 'Grievance Redressal' },
  advertise: { hi: 'विज्ञापन एवं ब्रांड साझेदारी', en: 'Advertise With Us' },
};

export function TrustInfoPage({
  page,
  settings,
  onBack,
  onOpenCitizen,
}: TrustInfoPageProps) {
  const siteName = settings.siteName?.trim() || 'MediaMintNews';
  const contactEmail = settings.contactEmail?.trim() || 'contact@mediamintnews.com';
  const contactPhone = settings.contactPhone?.trim() || '';
  const editorName = settings.editorName?.trim() || 'प्रांजल चंद्राकर';
  const officeAddress =
    settings.officeAddress?.trim() || 'महासमुंद एवं रायपुर, छत्तीसगढ़';
  const grievanceOfficer = settings.grievanceOfficer?.trim() || editorName;
  const grievanceEmail = settings.grievanceEmail?.trim() || contactEmail;
  const heading = PAGE_TITLES[page] || PAGE_TITLES.about;

  return (
    <div className="w-full max-w-[960px] mx-auto px-3 sm:px-5 py-6 sm:py-8 pb-20 md:pb-14">
      <div className="mb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0D1B3E] dark:text-slate-200 hover:text-[#D90429]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>होमपेज पर वापस जाएँ</span>
        </button>
      </div>

      <article className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <header className="px-5 sm:px-8 py-6 bg-[#0D1B3E] text-white border-b-4 border-[#D90429]">
          <p className="text-[11.5px] uppercase tracking-wider font-bold text-amber-300">
            {siteName} · {heading.en}
          </p>
          <h1 className="text-[24px] sm:text-[30px] font-extrabold mt-1">
            {heading.hi} ({heading.en})
          </h1>
          <p className="text-[13px] text-slate-300 mt-1">
            {settings.tagline || 'हर खबर, एक नई नज़र'}
          </p>
        </header>

        <div className="p-5 sm:p-8 space-y-5 text-[15px] text-slate-700 dark:text-slate-200 leading-[1.85]">
          {page === 'about' && (
            <>
              <p>
                <strong>{siteName}</strong> एक स्वतंत्र हिंदी डिजिटल समाचार मंच है, जो छत्तीसगढ़ के सभी 33 जिलों सहित देश, दुनिया, राजनीति, अर्थव्यवस्था, खेल, शिक्षा, सरकारी नौकरी और तकनीक से जुड़ी महत्वपूर्ण खबरें सरल व स्पष्ट हिंदी में प्रस्तुत करता है।
              </p>
              <p>
                हमारा उद्देश्य पाठकों तक तथ्यपरक, संतुलित और समयबद्ध समाचार पहुँचाना है। स्थानीय जनसमस्याओं से लेकर राष्ट्रीय नीतियों तक, हमारी संपादकीय टीम विश्वसनीय स्रोतों और ग्राउंड रिपोर्टिंग के आधार पर समाचार तैयार करती है।
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-[14px]">
                <p>
                  <strong>संपादक:</strong> {editorName}
                </p>
                <p>
                  <strong>संपादकीय कार्यालय:</strong> {officeAddress}
                </p>
                <p>
                  <strong>आधिकारिक वेबसाइट:</strong> https://mediamintnews.com/
                </p>
                <p>
                  <strong>संपर्क ईमेल:</strong> {contactEmail}
                </p>
              </div>
            </>
          )}

          {page === 'contact' && (
            <>
              <p>
                समाचार सुझाव, प्रेस विज्ञप्ति, पाठक प्रतिक्रिया, विज्ञापन पूछताछ या किसी तकनीकी सहायता के लिए आप नीचे दिए गए आधिकारिक माध्यमों से <strong>{siteName}</strong> संपादकीय डेस्क से संपर्क कर सकते हैं।
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 font-bold text-[#0D1B3E] dark:text-white mb-1">
                    <Mail className="w-4 h-4 text-[#D90429]" />
                    <span>ईमेल संपर्क</span>
                  </div>
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-[#D90429] font-semibold hover:underline break-all"
                  >
                    {contactEmail}
                  </a>
                </div>
                {contactPhone && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-2 font-bold text-[#0D1B3E] dark:text-white mb-1">
                      <Phone className="w-4 h-4 text-[#D90429]" />
                      <span>फ़ोन संपर्क</span>
                    </div>
                    <p className="font-semibold">{contactPhone}</p>
                  </div>
                )}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 sm:col-span-2">
                  <div className="flex items-center gap-2 font-bold text-[#0D1B3E] dark:text-white mb-1">
                    <MapPin className="w-4 h-4 text-[#D90429]" />
                    <span>संपादकीय पता</span>
                  </div>
                  <p>{officeAddress}</p>
                </div>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenCitizen}
                  className="px-4 py-2.5 rounded-lg bg-[#D90429] hover:bg-[#B80322] text-white text-[13.5px] font-bold transition-colors"
                >
                  नागरिक पत्रकारिता / खबर भेजें
                </button>
              </div>
            </>
          )}

          {page === 'privacy' && (
            <>
              <p>
                <strong>{siteName}</strong> अपने पाठकों की व्यक्तिगत निजता का सम्मान करता है। यह गोपनीयता नीति स्पष्ट करती है कि हमारी वेबसाइट का उपयोग करते समय कौन-सी जानकारी संग्रहीत होती है और उसका उपयोग किस प्रकार किया जाता है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                1. लॉगिन एवं पाठक प्रोफ़ाइल डेटा
              </h2>
              <p>
                वेबसाइट पर समाचार पढ़ने के लिए लॉगिन अनिवार्य नहीं है। यदि आप बुकमार्क सहेजने, टिप्पणी करने या नागरिक रिपोर्ट भेजने हेतु Google साइन-इन चुनते हैं, तो आपका नाम, ईमेल और बुकमार्क सूची सुरक्षित Firebase प्रणाली में केवल आपकी सुविधा हेतु संग्रहीत होती है। हम आपका व्यक्तिगत डेटा किसी अनधिकृत तीसरे पक्ष को नहीं बेचते।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                2. कुकीज़, लोकल स्टोरेज, एनालिटिक्स एवं विज्ञापन (Google AdSense)
              </h2>
              <p>
                वेबसाइट डार्क मोड, फ़ॉन्ट आकार, बुकमार्क और हाल ही में पढ़े गए लेखों की सुविधा के लिए ब्राउज़र के आवश्यक लोकल स्टोरेज का उपयोग करती है। वैकल्पिक एनालिटिक्स (Google Analytics 4) और तृतीय-पक्ष विज्ञापन नेटवर्क (जैसे Google AdSense, सक्रिय होने पर) आपकी सहमति के बाद प्रासंगिक विज्ञापन एवं पठनीयता विश्लेषण के लिए कुकीज़ का उपयोग कर सकते हैं। आप फुटर में उपलब्ध <strong>“कुकी सेटिंग्स (Cookie Settings)”</strong> विकल्प से किसी भी समय अपनी सहमति बदल या वापस ले सकते हैं, तथा Google Ads Settings (https://adssettings.google.com) से व्यक्तिगत विज्ञापन नियंत्रित कर सकते हैं।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                3. पेज व्यू काउंटिंग एवं गैर-व्यक्तिगत डेटा
              </h2>
              <p>
                समाचार पाठकों की संख्या की गणना के लिए पोर्टल बिना किसी IP पता, स्थान या व्यक्तिगत पहचान के केवल अनाम सत्र टोकन के आधार पर डुप्लिकेट-मुक्त पेज व्यू दर्ज करता है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                4. संपर्क एवं डेटा हटाने का अनुरोध
              </h2>
              <p>
                गोपनीयता संबंधी किसी भी प्रश्न या खाता डेटा हटाने के अनुरोध के लिए कृपया{' '}
                <strong>{contactEmail}</strong> पर ईमेल करें।
              </p>
            </>
          )}

          {page === 'terms' && (
            <>
              <p>
                <strong>{siteName}</strong> (https://mediamintnews.com/) का उपयोग करके आप इन नियमों एवं शर्तों से सहमत होते हैं।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                1. सामग्री का उपयोग एवं कॉपीराइट
              </h2>
              <p>
                इस पोर्टल पर प्रकाशित मौलिक हिंदी समाचार, संपादकीय, शीर्षक और प्रस्तुति सामग्री {siteName} की बौद्धिक संपदा है। बिना पूर्व लिखित अनुमति के किसी भी सामग्री की व्यावसायिक नकल, स्क्रैपिंग या पुनर्प्रकाशन वर्जित है। व्यक्तिगत और गैर-व्यावसायिक साझाकरण (जैसे WhatsApp/सोशल लिंक शेयर) स्रोत लिंक के साथ अनुमत है।
              </p>
              <h2 className="text-[18px] font-extrabold text-[#0D1B3E] dark:text-white">
                2. पाठक टिप्पणियाँ एवं नागरिक प्रस्तुतियाँ
              </h2>
              <p>
                टिप्पणियों और नागरिक रिपोर्ट में सभ्य, सत्यनिष्ठ और कानून-सम्मत भाषा का पालन अनिवार्य है। मानहानिकारक, भ्रामक, अभद्र या स्पैम सामग्री को संपादकीय टीम बिना पूर्व सूचना के हटा सकती है।
              </p>
            </>
          )}

          {page === 'disclaimer' && (
            <>
              <p>
                <strong>{siteName}</strong> पर प्रकाशित समाचार, विश्लेषण और सूचनाएँ आधिकारिक प्रेस विज्ञप्तियों, सार्वजनिक अभिलेखों और संपादकीय रिपोर्टिंग के आधार पर सद्भावनापूर्वक प्रकाशित की जाती हैं।
              </p>
              <p>
                स्वास्थ्य, चिकित्सा, वित्तीय निवेश, शेयर बाजार, टैक्स या सरकारी परीक्षाओं/भर्तियों से संबंधित लेख केवल सामान्य जानकारी हेतु हैं। किसी भी वित्तीय, कानूनी, चिकित्सकीय या करियर निर्णय से पहले संबंधित आधिकारिक अधिसूचना या योग्य विशेषज्ञ से पुष्टि अवश्य करें।
              </p>
              <p>
                वेबसाइट पर प्रदर्शित बाहरी लिंक या तृतीय-पक्ष विज्ञापनों की सामग्री के लिए संबंधित विज्ञापनदाता या बाहरी वेबसाइट स्वयं उत्तरदायी हैं।
              </p>
            </>
          )}

          {page === 'editorial' && (
            <>
              <p>
                <strong>{siteName}</strong> स्वतंत्र, निष्पक्ष और जनहित-केंद्रित पत्रकारिता के सिद्धांतों का पालन करता है।
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>
                  <strong>तथ्य सत्यापन:</strong> प्रकाशन से पूर्व सरकारी अधिसूचना, आधिकारिक बयान या विश्वसनीय क्षेत्रीय स्रोतों से तथ्यों की जांच की जाती है।
                </li>
                <li>
                  <strong>संतुलित पक्ष:</strong> विवादास्पद या नीतिगत विषयों पर संबंधित सभी प्रमुख पक्षों के बयान और संदर्भ शामिल करने का प्रयास रहता है।
                </li>
                <li>
                  <strong>विज्ञापन और समाचार का अंतर:</strong> प्रायोजित सामग्री और विज्ञापनों को संपादकीय समाचारों से स्पष्ट रूप से अलग रखा जाता है।
                </li>
                <li>
                  <strong>संवेदनशील रिपोर्टिंग:</strong> अपराध, दुर्घटना या सामाजिक विषयों में पीड़ितों की निजता और कानूनी दिशानिर्देशों का सम्मान किया जाता है।
                </li>
              </ul>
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
                जनहित को प्रभावित करने वाले सरकारी योजनाओं, चुनाव, स्वास्थ्य, शिक्षा, रोजगार और छत्तीसगढ़ के क्षेत्रीय विषयों से जुड़े वायरल दावों को प्राथमिकता दी जाती है। हर दावे की जांच आधिकारिक सरकारी अधिसूचना, जनसंपर्क विज्ञप्ति (DPR/PIB), सार्वजनिक अभिलेखों या संबंधित अधिकारी के बयान से की जाती है।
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
                यदि आप किसी संदिग्ध खबर या वायरल संदेश की जांच कराना चाहते हैं, तो कृपया उसका विवरण <strong>{contactEmail}</strong> पर भेजें।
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
                  <strong>संस्थापक एवं प्रधान संपादक (Founder & Editor-in-Chief):</strong> {editorName}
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
                {siteName} किसी राजनीतिक दल या बाहरी कॉर्पोरेट समूह के नियंत्रण से स्वतंत्र डिजिटल न्यूज़ पोर्टल है। भविष्य में पोर्टल का संचालन डिजिटल विज्ञापनों (जैसे Google AdSense) एवं पारदर्शी ब्रांड साझेदारी के माध्यम से समर्थित किया जा सकता है, जो संपादकीय निर्णयों को प्रभावित नहीं करेगा।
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
                यदि किसी पाठक या संबंधित पक्ष को <strong>{siteName}</strong> पर प्रकाशित किसी सामग्री के संबंध में शिकायत या आपत्ति है, तो वे हमारे शिकायत निवारण अधिकारी को लिखित रूप में सूचित कर सकते हैं।
              </p>
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2 text-[14px]">
                <div className="flex items-center gap-2 font-bold text-[#0D1B3E] dark:text-white">
                  <ShieldCheck className="w-4 h-4 text-[#D90429]" />
                  <span>शिकायत निवारण संपर्क विवरण</span>
                </div>
                <p>
                  <strong>नाम / पद:</strong> {grievanceOfficer} (शिकायत निवारण संपर्क)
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
                कृपया शिकायत में संबंधित समाचार का पूरा URL, आपत्ति का स्पष्ट विवरण तथा अपनी संपर्क जानकारी शामिल करें ताकि त्वरित समीक्षा और उचित कार्रवाई की जा सके।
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
