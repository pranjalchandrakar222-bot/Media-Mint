import type { Article } from '../types/cms';

export interface CgDistrictMeta {
  slug: string;
  nameHi: string;
  nameEn: string;
  divisionHi: string;
  aliases: string[];
}

export const CG_DISTRICTS_META: readonly CgDistrictMeta[] = [
  {
    slug: 'raipur',
    nameHi: 'रायपुर',
    nameEn: 'Raipur',
    divisionHi: 'रायपुर संभाग',
    aliases: ['रायपुर', 'raipur', 'आरंग', 'arang', 'नया रायपुर', 'अभनपुर', 'तिल्दा'],
  },
  {
    slug: 'mahasamund',
    nameHi: 'महासमुंद',
    nameEn: 'Mahasamund',
    divisionHi: 'रायपुर संभाग',
    aliases: ['महासमुंद', 'mahasamund', 'सरायपाली', 'saraipali', 'बसना', 'पिथौरा', 'बागबाहरा'],
  },
  {
    slug: 'durg',
    nameHi: 'दुर्ग',
    nameEn: 'Durg',
    divisionHi: 'दुर्ग संभाग',
    aliases: ['दुर्ग', 'durg', 'भिलाई', 'bhilai', 'पाटन'],
  },
  {
    slug: 'bilaspur',
    nameHi: 'बिलासपुर',
    nameEn: 'Bilaspur',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['बिलासपुर', 'bilaspur', 'तखतपुर', 'कोटा', 'मस्तूरी'],
  },
  {
    slug: 'bastar',
    nameHi: 'बस्तर',
    nameEn: 'Bastar',
    divisionHi: 'बस्तर संभाग',
    aliases: ['बस्तर', 'bastar', 'जगदलपुर', 'jagdalpur'],
  },
  {
    slug: 'surguja',
    nameHi: 'सरगुजा',
    nameEn: 'Surguja',
    divisionHi: 'सरगुजा संभाग',
    aliases: ['सरगुजा', 'surguja', 'sarguja', 'अंबिकापुर', 'ambikapur'],
  },
  {
    slug: 'rajnandgaon',
    nameHi: 'राजनांदगांव',
    nameEn: 'Rajnandgaon',
    divisionHi: 'दुर्ग संभाग',
    aliases: ['राजनांदगांव', 'rajnandgaon', 'डोंगरगढ़'],
  },
  {
    slug: 'baloda-bazar-bhatapara',
    nameHi: 'बलौदाबाजार-भाटापारा',
    nameEn: 'Baloda Bazar-Bhatapara',
    divisionHi: 'रायपुर संभाग',
    aliases: ['बलौदाबाजार-भाटापारा', 'बलौदाबाजार', 'भाटापारा', 'baloda bazar', 'bhatapara'],
  },
  {
    slug: 'gariaband',
    nameHi: 'गरियाबंद',
    nameEn: 'Gariaband',
    divisionHi: 'रायपुर संभाग',
    aliases: ['गरियाबंद', 'gariaband', 'राजिम', 'देवभोग'],
  },
  {
    slug: 'dhamtari',
    nameHi: 'धमतरी',
    nameEn: 'Dhamtari',
    divisionHi: 'रायपुर संभाग',
    aliases: ['धमतरी', 'dhamtari', 'कुरुद', 'नगरी'],
  },
  {
    slug: 'balod',
    nameHi: 'बालोद',
    nameEn: 'Balod',
    divisionHi: 'दुर्ग संभाग',
    aliases: ['बालोद', 'balod', 'डौंडीलोहारा', 'दल्लीराजहरा'],
  },
  {
    slug: 'bemetara',
    nameHi: 'बेमेतरा',
    nameEn: 'Bemetara',
    divisionHi: 'दुर्ग संभाग',
    aliases: ['बेमेतरा', 'bemetara', 'साजा', 'नवागढ़'],
  },
  {
    slug: 'kabirdham',
    nameHi: 'कबीरधाम (कवर्धा)',
    nameEn: 'Kabirdham (Kawardha)',
    divisionHi: 'दुर्ग संभाग',
    aliases: ['कबीरधाम (कवर्धा)', 'कबीरधाम', 'कवर्धा', 'kabirdham', 'kawardha'],
  },
  {
    slug: 'khairagarh-chhuikhadan-gandai',
    nameHi: 'खैरागढ़-छुईखदान-गंडई',
    nameEn: 'Khairagarh-Chhuikhadan-Gandai',
    divisionHi: 'दुर्ग संभाग',
    aliases: ['खैरागढ़-छुईखदान-गंडई', 'खैरागढ़', 'छुईखदान', 'गंडई', 'khairagarh'],
  },
  {
    slug: 'mohla-manpur-ambagarh-chowki',
    nameHi: 'मोहला-मानपुर-अंबागढ़ चौकी',
    nameEn: 'Mohla-Manpur-Ambagarh Chowki',
    divisionHi: 'दुर्ग संभाग',
    aliases: ['मोहला-मानपुर-अंबागढ़ चौकी', 'मोहला', 'मानपुर', 'अंबागढ़ चौकी', 'mohla-manpur'],
  },
  {
    slug: 'korba',
    nameHi: 'कोरबा',
    nameEn: 'Korba',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['कोरबा', 'korba', 'कटघोरा', 'पाली'],
  },
  {
    slug: 'janjgir-champa',
    nameHi: 'जांजगीर-चांपा',
    nameEn: 'Janjgir-Champa',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['जांजगीर-चांपा', 'जांजगीर', 'चांपा', 'janjgir', 'champa'],
  },
  {
    slug: 'sakti',
    nameHi: 'सक्ती',
    nameEn: 'Sakti',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['सक्ती', 'sakti', 'डभरा', 'मालखरौदा'],
  },
  {
    slug: 'raigarh',
    nameHi: 'रायगढ़',
    nameEn: 'Raigarh',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['रायगढ़', 'raigarh', 'खरसिया', 'धरमजयगढ़'],
  },
  {
    slug: 'sarangarh-bilaigarh',
    nameHi: 'सारंगढ़-बिलाईगढ़',
    nameEn: 'Sarangarh-Bilaigarh',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['सारंगढ़-बिलाईगढ़', 'सारंगढ़', 'बिलाईगढ़', 'sarangarh', 'bilaigarh'],
  },
  {
    slug: 'mungeli',
    nameHi: 'मुंगेली',
    nameEn: 'Mungeli',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['मुंगेली', 'mungeli', 'लोरमी', 'पथरिया'],
  },
  {
    slug: 'gaurela-pendra-marwahi',
    nameHi: 'गौरेला-पेंड्रा-मरवाही',
    nameEn: 'Gaurela-Pendra-Marwahi',
    divisionHi: 'बिलासपुर संभाग',
    aliases: ['गौरेला-पेंड्रा-मरवाही', 'गौरेला', 'पेंड्रा', 'मरवाही', 'gaurela', 'pendra'],
  },
  {
    slug: 'kondagaon',
    nameHi: 'कोंडागांव',
    nameEn: 'Kondagaon',
    divisionHi: 'बस्तर संभाग',
    aliases: ['कोंडागांव', 'kondagaon', 'केशकाल'],
  },
  {
    slug: 'kanker',
    nameHi: 'कांकेर',
    nameEn: 'Kanker',
    divisionHi: 'बस्तर संभाग',
    aliases: ['कांकेर', 'kanker', 'भानुप्रतापपुर', 'अंतागढ़'],
  },
  {
    slug: 'narayanpur',
    nameHi: 'नारायणपुर',
    nameEn: 'Narayanpur',
    divisionHi: 'बस्तर संभाग',
    aliases: ['नारायणपुर', 'narayanpur', 'अबूझमाड़'],
  },
  {
    slug: 'dantewada',
    nameHi: 'दंतेवाड़ा',
    nameEn: 'Dantewada',
    divisionHi: 'बस्तर संभाग',
    aliases: ['दंतेवाड़ा', 'dantewada', 'दंतेश्वरी', 'बचेली', 'किरंदुल'],
  },
  {
    slug: 'sukma',
    nameHi: 'सुकमा',
    nameEn: 'Sukma',
    divisionHi: 'बस्तर संभाग',
    aliases: ['सुकमा', 'sukma', 'कोंटा'],
  },
  {
    slug: 'bijapur',
    nameHi: 'बीजापुर',
    nameEn: 'Bijapur',
    divisionHi: 'बस्तर संभाग',
    aliases: ['बीजापुर', 'bijapur', 'भैरमगढ़', 'भोपालपटनम'],
  },
  {
    slug: 'surajpur',
    nameHi: 'सूरजपुर',
    nameEn: 'Surajpur',
    divisionHi: 'सरगुजा संभाग',
    aliases: ['सूरजपुर', 'surajpur', 'प्रतापपुर', 'विश्रामपुर'],
  },
  {
    slug: 'balrampur-ramanujganj',
    nameHi: 'बलरामपुर-रामानुजगंज',
    nameEn: 'Balrampur-Ramanujganj',
    divisionHi: 'सरगुजा संभाग',
    aliases: ['बलरामपुर-रामानुजगंज', 'बलरामपुर', 'रामानुजगंज', 'balrampur', 'ramanujganj'],
  },
  {
    slug: 'koriya',
    nameHi: 'कोरिया',
    nameEn: 'Koriya',
    divisionHi: 'सरगुजा संभाग',
    aliases: ['कोरिया', 'koriya', 'बैकुंठपुर'],
  },
  {
    slug: 'manendragarh-chirmiri-bharatpur',
    nameHi: 'मनेंद्रगढ़-चिरमिरी-भरतपुर',
    nameEn: 'Manendragarh-Chirmiri-Bharatpur',
    divisionHi: 'सरगुजा संभाग',
    aliases: ['मनेंद्रगढ़-चिरमिरी-भरतपुर', 'मनेंद्रगढ़', 'चिरमिरी', 'भरतपुर', 'manendragarh', 'chirmiri'],
  },
  {
    slug: 'jashpur',
    nameHi: 'जशपुर',
    nameEn: 'Jashpur',
    divisionHi: 'सरगुजा संभाग',
    aliases: ['जशपुर', 'jashpur', 'कुनकुरी', 'पत्थलगांव'],
  },
] as const;

export const CG_DIVISIONS_HI = [
  'रायपुर संभाग',
  'दुर्ग संभाग',
  'बिलासपुर संभाग',
  'बस्तर संभाग',
  'सरगुजा संभाग',
] as const;

export function findDistrictBySlug(slug: string): CgDistrictMeta | undefined {
  const normalized = (slug || '').trim().toLowerCase();
  if (!normalized) return undefined;
  return CG_DISTRICTS_META.find(
    (d) =>
      d.slug === normalized ||
      d.nameEn.toLowerCase() === normalized ||
      d.aliases.some((alias) => alias.toLowerCase() === normalized)
  );
}

export function findDistrictByName(name: string): CgDistrictMeta | undefined {
  const normalized = (name || '').trim().toLowerCase();
  if (!normalized) return undefined;
  return CG_DISTRICTS_META.find(
    (d) =>
      d.nameHi.toLowerCase() === normalized ||
      d.slug === normalized ||
      d.nameEn.toLowerCase() === normalized ||
      d.aliases.some(
        (alias) =>
          alias.toLowerCase() === normalized ||
          normalized.includes(alias.toLowerCase())
      )
  );
}

export function getDistrictPath(districtOrSlug: string): string {
  const found =
    findDistrictBySlug(districtOrSlug) || findDistrictByName(districtOrSlug);
  return found ? `/district/${found.slug}` : '/category/chhattisgarh';
}

export function matchesDistrict(
  article: Article,
  district: CgDistrictMeta
): boolean {
  const fields = [
    article.district,
    article.subcategory,
    article.location,
    article.title,
    ...(article.tags || []),
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());

  if (article.district) {
    const dLower = article.district.trim().toLowerCase();
    if (
      dLower === district.nameHi.toLowerCase() ||
      dLower === district.slug ||
      dLower === district.nameEn.toLowerCase()
    ) {
      return true;
    }
  }

  return district.aliases.some((alias) => {
    const aLower = alias.toLowerCase();
    return fields.some((field) => field.includes(aLower));
  });
}

export function detectDistrictFromArticle(
  article: Pick<Article, 'district' | 'subcategory' | 'location' | 'tags' | 'title'>
): CgDistrictMeta | undefined {
  if (article.district) {
    const direct = findDistrictByName(article.district);
    if (direct) return direct;
  }
  if (article.subcategory) {
    const sub = findDistrictByName(article.subcategory);
    if (sub) return sub;
  }
  if (article.location) {
    const loc = findDistrictByName(article.location);
    if (loc) return loc;
  }
  return undefined;
}
