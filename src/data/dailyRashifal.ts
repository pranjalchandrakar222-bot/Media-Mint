/**
 * 100% Zero-API, Zero-Firestore-Read Deterministic Daily Hindi Rashifal Engine.
 * Automatically rotates fresh daily predictions at 12:00 AM IST (UTC+5:30)
 * for all 12 Rashis based on the IST calendar date and Vedic weekday planetary ruler.
 */

export interface RashiDefinition {
  id: string;
  slug: string;
  nameHi: string;
  nameEn: string;
  symbol: string;
  elementHi: string;
  rulerHi: string;
  lettersHi: string;
}

export interface DailyRashiPrediction {
  rashi: RashiDefinition;
  dateKey: string;
  dateLabelHi: string;
  weekdayHi: string;
  dayPlanetHi: string;
  overview: string;
  career: string;
  finance: string;
  family: string;
  health: string;
  remedy: string;
  luckyColor: string;
  luckyNumber: number;
  luckyTime: string;
  luckPercent: number;
}

export const RASHI_LIST: readonly RashiDefinition[] = [
  { id: 'mesh', slug: 'mesh', nameHi: 'मेष', nameEn: 'Aries', symbol: '♈', elementHi: 'अग्नि', rulerHi: 'मंगल', lettersHi: 'चू, चे, चो, ला, ली, लू, ले, लो, अ' },
  { id: 'vrishabh', slug: 'vrishabh', nameHi: 'वृषभ', nameEn: 'Taurus', symbol: '♉', elementHi: 'पृथ्वी', rulerHi: 'शुक्र', lettersHi: 'ई, ऊ, ए, ओ, वा, वी, वू, वे, वो' },
  { id: 'mithun', slug: 'mithun', nameHi: 'मिथुन', nameEn: 'Gemini', symbol: '♊', elementHi: 'वायु', rulerHi: 'बुध', lettersHi: 'का, की, कू, घ, ङ, छ, के, को, ह' },
  { id: 'kark', slug: 'kark', nameHi: 'कर्क', nameEn: 'Cancer', symbol: '♋', elementHi: 'जल', rulerHi: 'चंद्रमा', lettersHi: 'ही, हू, हे, हो, डा, डी, डू, डे, डो' },
  { id: 'sinh', slug: 'sinh', nameHi: 'सिंह', nameEn: 'Leo', symbol: '♌', elementHi: 'अग्नि', rulerHi: 'सूर्य', lettersHi: 'मा, मी, मू, मे, मो, टा, टी, टू, टे' },
  { id: 'kanya', slug: 'kanya', nameHi: 'कन्या', nameEn: 'Virgo', symbol: '♍', elementHi: 'पृथ्वी', rulerHi: 'बुध', lettersHi: 'टो, पा, पी, पू, ष, ण, ठ, पे, पो' },
  { id: 'tula', slug: 'tula', nameHi: 'तुला', nameEn: 'Libra', symbol: '♎', elementHi: 'वायु', rulerHi: 'शुक्र', lettersHi: 'रा, री, रू, रे, रो, ता, ती, तू, ते' },
  { id: 'vrishchik', slug: 'vrishchik', nameHi: 'वृश्चिक', nameEn: 'Scorpio', symbol: '♏', elementHi: 'जल', rulerHi: 'मंगल', lettersHi: 'तो, ना, नी, नू, ने, नो, या, यी, यू' },
  { id: 'dhanu', slug: 'dhanu', nameHi: 'धनु', nameEn: 'Sagittarius', symbol: '♐', elementHi: 'अग्नि', rulerHi: 'बृहस्पति', lettersHi: 'ये, यो, भा, भी, भू, धा, फा, ढा, भे' },
  { id: 'makar', slug: 'makar', nameHi: 'मकर', nameEn: 'Capricorn', symbol: '♑', elementHi: 'पृथ्वी', rulerHi: 'शनि', lettersHi: 'भो, जा, जी, खी, खू, खे, खो, गा, गी' },
  { id: 'kumbh', slug: 'kumbh', nameHi: 'कुंभ', nameEn: 'Aquarius', symbol: '♒', elementHi: 'वायु', rulerHi: 'शनि', lettersHi: 'गू, गे, गो, सा, सी, सू, से, सो, दा' },
  { id: 'meen', slug: 'meen', nameHi: 'मीन', nameEn: 'Pisces', symbol: '♓', elementHi: 'जल', rulerHi: 'बृहस्पति', lettersHi: 'दी, दू, थ, झ, ञ, दे, दो, चा, ची' },
] as const;

const WEEKDAY_INFO = [
  { weekdayHi: 'रविवार', planetHi: 'सूर्य देव' },
  { weekdayHi: 'सोमवार', planetHi: 'चंद्र देव' },
  { weekdayHi: 'मंगलवार', planetHi: 'मंगल देव' },
  { weekdayHi: 'बुधवार', planetHi: 'बुध देव' },
  { weekdayHi: 'गुरुवार', planetHi: 'बृहस्पति देव' },
  { weekdayHi: 'शुक्रवार', planetHi: 'शुक्र देव' },
  { weekdayHi: 'शनिवार', planetHi: 'शनि देव' },
];

const HINDI_MONTHS = [
  'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
];

const OVERVIEW_TEMPLATES = [
  'आज सकारात्मक ऊर्जा और आत्मविश्वास में वृद्धि होगी। अधूरे पड़े कार्यों को समय पर पूरा करने के अच्छे अवसर मिलेंगे और वरिष्ठों का सहयोग प्राप्त होगा।',
  'दिन संतुलित और प्रगतिशील रहेगा। किसी महत्वपूर्ण निर्णय से पहले अनुभवी व्यक्तियों की सलाह लेना लाभकारी सिद्ध होगा।',
  'आज आपकी कार्यक्षमता और संवाद कौशल की सराहना होगी। सामाजिक और व्यावसायिक संपर्कों से नए अवसर उभर सकते हैं।',
  'धैर्य और योजनाबद्ध तरीके से काम करने पर अपेक्षित परिणाम मिलेंगे। व्यर्थ के विवादों से दूरी बनाए रखना आज श्रेष्ठ रहेगा।',
  'नए विचारों को क्रियान्वित करने के लिए अनुकूल दिन है। घर और कार्यस्थल दोनों स्थानों पर सामंजस्य बना रहेगा।',
  'आज छोटी यात्रा या महत्वपूर्ण बैठक से लाभ के संकेत हैं। समय प्रबंधन पर ध्यान देने से तनाव कम रहेगा।',
  'रचनात्मक कार्यों और अध्ययन से जुड़े लोगों के लिए दिन विशेष उत्साहजनक रहेगा। पुराने मित्र से सुखद समाचार मिल सकता है।',
  'मेहनत का उचित प्रतिफल मिलने के योग हैं। अपने लक्ष्यों पर केंद्रित रहें और जल्दबाजी में किसी दस्तावेज़ पर हस्ताक्षर न करें।',
  'आज पारिवारिक सुख और मानसिक शांति का अनुभव होगा। किसी नए प्रोजेक्ट की रूपरेखा तैयार करने के लिए शुभ समय है।',
  'व्यवहारिक दृष्टिकोण अपनाने से कठिन समस्याएं भी आसानी से सुलझ जाएंगी। शाम का समय सुखद और विश्रामदायक रहेगा।',
];

const CAREER_TEMPLATES = [
  'कार्यक्षेत्र में नई जिम्मेदारी मिल सकती है; टीम के साथ तालमेल बनाकर चलने से प्रदर्शन बेहतर होगा।',
  'नौकरीपेशा लोगों को वरिष्ठ अधिकारियों का मार्गदर्शन मिलेगा, वहीं व्यापारियों को नए ग्राहकों से लाभ के संकेत हैं।',
  'प्रतियोगी परीक्षा या साक्षात्कार की तैयारी कर रहे विद्यार्थियों को एकाग्रता का अच्छा लाभ मिलेगा।',
  'लंबे समय से रुका हुआ आधिकारिक या व्यापारिक कार्य आज गति पकड़ सकता है।',
  'नई तकनीक या कौशल सीखने से करियर में आगे बढ़ने का रास्ता खुलेगा। सहकर्मियों से विनम्र व्यवहार रखें।',
  'व्यापार में साझेदारी से जुड़े फैसले सोच-समझकर लें; गुणवत्ता और समयबद्धता से प्रतिष्ठा बढ़ेगी।',
  'प्रशासनिक, शिक्षा और मीडिया क्षेत्र से जुड़े लोगों के लिए दिन उत्पादक रहेगा।',
  'काम का दबाव थोड़ा अधिक रह सकता है, लेकिन प्राथमिकता तय करने से सभी लक्ष्य समय पर पूरे होंगे।',
];

const FINANCE_TEMPLATES = [
  'आय के स्रोत स्थिर रहेंगे; अनावश्यक खर्चों पर नियंत्रण रखकर बचत बढ़ाई जा सकती है।',
  'पुराने निवेश या रुके हुए भुगतान से राहत मिलने की संभावना है। बड़े जोखिम वाले सौदों से बचें।',
  'घरेलू आवश्यकताओं पर संतुलित व्यय होगा। दीर्घकालिक बचत योजना बनाने के लिए अच्छा दिन है।',
  'लेन-देन में पारदर्शिता रखें और किसी को उधार देने से पहले सभी शर्तें स्पष्ट कर लें।',
  'व्यापारिक लाभ में धीरे-धीरे सुधार दिखेगा। बजट बनाकर खर्च करना फायदेमंद रहेगा।',
  'संपत्ति या वाहन से जुड़े विचार आगे बढ़ सकते हैं, पर अंतिम निर्णय से पहले पूरी जांच करें।',
];

const FAMILY_TEMPLATES = [
  'परिवार में सौहार्दपूर्ण वातावरण रहेगा; माता-पिता या बड़ों का आशीर्वाद मनोबल बढ़ाएगा।',
  'जीवनसाथी और परिजनों के साथ संवाद से पुरानी गलतफहमियां दूर होंगी।',
  'घर में किसी शुभ आयोजन या अतिथि आगमन की योजना बन सकती है।',
  'संतान की शिक्षा या प्रगति से मन प्रसन्न रहेगा। शाम को परिवार के साथ समय बिताएं।',
  'रिश्तों में मधुरता बनाए रखने के लिए वाणी में संयम और धैर्य जरूरी रहेगा।',
  'मित्रों और शुभचिंतकों का सहयोग कठिन समय में संबल देगा।',
];

const HEALTH_TEMPLATES = [
  'स्वास्थ्य सामान्य रहेगा; सुबह की सैर, योग और पर्याप्त जल सेवन से स्फूर्ति बनी रहेगी।',
  'खान-पान में सादगी रखें और बाहर के तले-भुने भोजन से परहेज़ करें।',
  'नींद पूरी लें और स्क्रीन टाइम कम रखें ताकि आंखों व सिर की थकान न हो।',
  'मौसम परिवर्तन के प्रति सतर्क रहें; हल्का व्यायाम और प्राणायाम लाभदायक रहेगा।',
  'मानसिक शांति के लिए ध्यान (मेडिटेशन) और नियमित दिनचर्या अपनाएं।',
  'पीठ या गर्दन में जकड़न से बचने के लिए काम के बीच छोटे ब्रेक लें।',
];

const REMEDY_TEMPLATES = [
  'प्रातः सूर्य देव को अर्घ्य दें और दिन की शुरुआत सकारात्मक संकल्प के साथ करें।',
  'जरूरतमंद व्यक्ति को अन्न या वस्त्र का दान करें और बड़ों का सम्मान करें।',
  'तुलसी के पौधे को जल अर्पित करें तथा शांति के लिए 5 मिनट ध्यान करें।',
  'गाय को हरा चारा या गुड़-रोटी खिलाएं और मधुर वाणी का प्रयोग करें।',
  'मंदिर या घर के पूजा स्थान पर दीप प्रज्वलित कर दिन के कार्यों का शुभारंभ करें।',
  'पक्षियों के लिए दाना-पानी रखें और व्यर्थ क्रोध से बचें।',
  'हनुमान चालीसा या अपने इष्ट देव का स्मरण कर महत्वपूर्ण कार्य प्रारंभ करें।',
];

const LUCKY_COLORS = [
  'केसरिया', 'सफेद', 'हरा', 'पीला', 'हल्का नीला', 'लाल', 'क्रीम', 'सुनहरा', 'मैरून', 'आसमानी',
];

const LUCKY_TIMES = [
  'सुबह 09:30 से 11:00 बजे',
  'सुबह 10:15 से 11:45 बजे',
  'दोपहर 12:15 से 01:45 बजे',
  'दोपहर 02:00 से 03:30 बजे',
  'शाम 04:30 से 06:00 बजे',
  'शाम 05:15 से 06:45 बजे',
];

function fnv1aHash(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function getIstDateParts(date: Date = new Date()): {
  dateKey: string;
  year: number;
  month: number;
  day: number;
  weekdayIndex: number;
  dateLabelHi: string;
  weekdayHi: string;
  dayPlanetHi: string;
} {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate();
  const weekdayIndex = ist.getUTCDay();
  const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const info = WEEKDAY_INFO[weekdayIndex] || WEEKDAY_INFO[0];
  const dateLabelHi = `${day} ${HINDI_MONTHS[month]} ${year}`;
  return {
    dateKey,
    year,
    month,
    day,
    weekdayIndex,
    dateLabelHi,
    weekdayHi: info.weekdayHi,
    dayPlanetHi: info.planetHi,
  };
}

export function getDailyRashifalForDate(
  date: Date = new Date()
): DailyRashiPrediction[] {
  const parts = getIstDateParts(date);

  return RASHI_LIST.map((rashi, idx) => {
    const h1 = fnv1aHash(`${parts.dateKey}:${rashi.id}:overview`);
    const h2 = fnv1aHash(`${parts.dateKey}:${rashi.id}:career:${parts.weekdayIndex}`);
    const h3 = fnv1aHash(`${parts.dateKey}:${rashi.id}:finance`);
    const h4 = fnv1aHash(`${parts.dateKey}:${rashi.id}:family`);
    const h5 = fnv1aHash(`${parts.dateKey}:${rashi.id}:health`);
    const h6 = fnv1aHash(`${parts.dateKey}:${rashi.id}:remedy`);
    const h7 = fnv1aHash(`${parts.dateKey}:${rashi.id}:lucky:${idx}`);

    return {
      rashi,
      dateKey: parts.dateKey,
      dateLabelHi: parts.dateLabelHi,
      weekdayHi: parts.weekdayHi,
      dayPlanetHi: parts.dayPlanetHi,
      overview: OVERVIEW_TEMPLATES[h1 % OVERVIEW_TEMPLATES.length],
      career: CAREER_TEMPLATES[h2 % CAREER_TEMPLATES.length],
      finance: FINANCE_TEMPLATES[h3 % FINANCE_TEMPLATES.length],
      family: FAMILY_TEMPLATES[h4 % FAMILY_TEMPLATES.length],
      health: HEALTH_TEMPLATES[h5 % HEALTH_TEMPLATES.length],
      remedy: REMEDY_TEMPLATES[h6 % REMEDY_TEMPLATES.length],
      luckyColor: LUCKY_COLORS[h7 % LUCKY_COLORS.length],
      luckyNumber: (h7 % 9) + 1,
      luckyTime: LUCKY_TIMES[(h1 + h7) % LUCKY_TIMES.length],
      luckPercent: 72 + (h7 % 24), // 72% - 95%
    };
  });
}
