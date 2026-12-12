import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function readDist(relPath) {
  return fs.readFileSync(path.join(DIST, relPath), 'utf8');
}

test('dist/index.html contains crawlable semantic homepage HTML, canonical URL, and verified SEO metadata', () => {
  const html = readDist('index.html');
  assert.match(html, /<div id="root"><main[\s\S]*<h1>[\s\S]*MediaMintNews[\s\S]*<\/h1>/, 'index.html must contain crawlable semantic homepage HTML inside #root');
  assert.match(html, /href="\/news\//, 'Homepage prerendered HTML must link to real /news/<slug> articles');
  assert.match(html, /href="\/category\//, 'Homepage prerendered HTML must link to real /category/<slug> pages');
  assert.match(
    html,
    /<link rel="canonical" href="https:\/\/mediamintnews\.com\/"\s*\/>/,
    'Homepage canonical must be https://mediamintnews.com/'
  );
  assert.equal(
    (html.match(/rel="canonical"/g) || []).length,
    1,
    'index.html must have exactly one canonical tag'
  );
  assert.match(html, /property="og:site_name" content="MediaMintNews"/);
  assert.match(html, /property="og:locale" content="hi_IN"/);
  assert.doesNotMatch(html, /youtube\.com\/@mediamintnews/, 'index.html must not emit unverified placeholder social URLs');
});

test('robots.txt allows public news and blocks private/admin routes and exposes both sitemaps', () => {
  const robots = readDist('robots.txt');
  assert.match(robots, /Disallow:\s*\/admin/);
  assert.match(robots, /Disallow:\s*\/search/);
  assert.match(robots, /Disallow:\s*\/bookmarks/);
  assert.match(robots, /Sitemap:\s*https:\/\/mediamintnews\.com\/sitemap\.xml/);
  assert.match(robots, /Sitemap:\s*https:\/\/mediamintnews\.com\/news-sitemap\.xml/);
});

test('standard sitemap.xml is valid XML with canonical URLs and no admin/private/duplicate routes', () => {
  const xml = readDist('sitemap.xml');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  assert.match(xml, /<loc>https:\/\/mediamintnews\.com\/<\/loc>/);
  assert.match(xml, /<loc>https:\/\/mediamintnews\.com\/news\//);
  assert.match(xml, /<loc>https:\/\/mediamintnews\.com\/author\//);
  assert.doesNotMatch(xml, /\/admin/);
  assert.doesNotMatch(xml, /\/search<\/loc>/);
  assert.doesNotMatch(xml, /\/bookmarks<\/loc>/);
  assert.doesNotMatch(xml, /www\.mediamintnews\.com/);

  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.length >= 20, `Expected >=20 URLs in sitemap.xml, got ${locs.length}`);
  assert.equal(new Set(locs).size, locs.length, 'sitemap.xml must not contain duplicate <loc> entries');
});

test('Google News news-sitemap.xml uses valid news namespace, hi language, and 48-hour window', () => {
  const xml = readDist('news-sitemap.xml');
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.match(xml, /xmlns:news="http:\/\/www\.google\.com\/schemas\/sitemap-news\/0\.9"/);
  assert.match(xml, /<news:name>MediaMintNews<\/news:name>/);
  assert.match(xml, /<news:language>hi<\/news:language>/);
  assert.doesNotMatch(xml, /\/admin/);
  assert.doesNotMatch(xml, /www\.mediamintnews\.com/);

  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(locs).size, locs.length, 'news-sitemap.xml must not contain duplicate URLs');
  const dates = [...xml.matchAll(/<news:publication_date>([^<]+)<\/news:publication_date>/g)].map(
    (m) => Date.parse(m[1])
  );
  const now = Date.now();
  const maxAgeMs = 49 * 3_600_000; // 48h window + 1h build tolerance
  for (const ts of dates) {
    assert.ok(!Number.isNaN(ts), 'publication_date must be valid ISO-8601');
    assert.ok(now - ts <= maxAgeMs, `Found article older than 48h window in news-sitemap.xml`);
  }
});

test('prerendered article HTML has unique OG, Twitter, canonical, visible semantic content, and NewsArticle JSON-LD without data: URI', () => {
  const newsDir = path.join(DIST, 'news');
  const files = fs.readdirSync(newsDir).filter((f) => f.endsWith('.html'));
  assert.ok(files.length > 0, 'Expected prerendered article HTML files in dist/news');

  // Pick a canonical article (not a legacy noindex redirect shell)
  const canonicalFile = files.find((f) => {
    const content = fs.readFileSync(path.join(newsDir, f), 'utf8');
    return /"@type":"NewsArticle"/.test(content);
  });
  assert.ok(canonicalFile, 'Expected at least one canonical NewsArticle HTML file');

  const sample = fs.readFileSync(path.join(newsDir, canonicalFile), 'utf8');
  const slug = canonicalFile.replace(/\.html$/, '');
  assert.match(
    sample,
    new RegExp(`<link rel="canonical" href="https://mediamintnews\\.com/news/${slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`),
    'Article canonical URL must match canonical article slug path'
  );
  assert.match(sample, /property="og:type" content="article"/);
  assert.match(sample, /property="og:image" content="https:\/\/mediamintnews\.com\/|property="og:image" content="https:\/\//);
  assert.doesNotMatch(sample, /property="og:image" content="data:/, 'og:image must never be a data: URI');
  assert.match(sample, /name="twitter:card" content="summary_large_image"/);
  assert.match(sample, /"@type":"NewsArticle"/);
  assert.match(sample, /<article><h1>[\s\S]+<\/h1>/, 'Prerendered article HTML must include visible semantic <h1> inside #root');
});

test('all 11 canonical trust & policy pages are prerendered with substantial crawlable HTML and zero duplicate policy URLs in sitemap.xml', () => {
  const requiredPages = [
    'about',
    'contact',
    'privacy-policy',
    'terms-and-conditions',
    'disclaimer',
    'editorial-policy',
    'fact-check-policy',
    'corrections-policy',
    'ownership-publisher',
    'grievance',
    'advertise',
  ];
  const sitemapXml = readDist('sitemap.xml');
  assert.doesNotMatch(
    sitemapXml,
    /<loc>https:\/\/mediamintnews\.com\/terms<\/loc>/,
    'Duplicate /terms URL must not appear in sitemap.xml (canonical is /terms-and-conditions)'
  );
  assert.doesNotMatch(
    sitemapXml,
    /<loc>https:\/\/mediamintnews\.com\/ownership<\/loc>/,
    'Duplicate /ownership URL must not appear in sitemap.xml (canonical is /ownership-publisher)'
  );
  for (const slug of requiredPages) {
    const filePath = path.join(DIST, `${slug}.html`);
    assert.ok(fs.existsSync(filePath), `Missing prerendered AdSense trust page: dist/${slug}.html`);
    const html = fs.readFileSync(filePath, 'utf8');
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="https://mediamintnews\\.com/${slug}"`),
      `Canonical tag mismatch on dist/${slug}.html`
    );
    assert.match(html, /<h1>[\s\S]+<\/h1>/, `Visible heading missing on dist/${slug}.html`);
    assert.match(html, /<section><h2>[\s\S]+<\/h2><p>[\s\S]+<\/p><\/section>/, `Substantial crawlable policy sections missing on dist/${slug}.html`);
    assert.match(
      sitemapXml,
      new RegExp(`<loc>https://mediamintnews\\.com/${slug}</loc>`),
      `Missing ${slug} in sitemap.xml`
    );
  }
  const firebaseCfg = JSON.parse(readText('firebase.json'));
  const redirects = firebaseCfg.hosting.redirects || [];
  assert.ok(redirects.some((r) => r.source === '/terms' && r.destination === '/terms-and-conditions' && r.type === 301));
  assert.ok(redirects.some((r) => r.source === '/privacy' && r.destination === '/privacy-policy' && r.type === 301));
  assert.ok(redirects.some((r) => r.source === '/ownership' && r.destination === '/ownership-publisher' && r.type === 301));
});

test('Hindi-to-English SEO slug utilities normalize, transliterate, deduplicate, and never produce ID-like slugs', async () => {
  const { build: esbuild } = await import('esbuild');
  const { pathToFileURL } = await import('node:url');
  const tmpOut = path.join(ROOT, 'node_modules/.cache/mmn-slug-utils-test.mjs');
  fs.mkdirSync(path.dirname(tmpOut), { recursive: true });
  await esbuild({
    entryPoints: [path.join(ROOT, 'src/utils/slugUtils.ts')],
    outfile: tmpOut,
    bundle: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
  });
  const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);

  const generated = mod.generateSeoSlug(
    'सारंगढ़ में 106 करोड़ के विकास कार्यों का लोकार्पण — मुख्यमंत्री विष्णु देव साय'
  );
  assert.match(generated, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `Invalid slug characters: ${generated}`);
  assert.ok(generated.includes('106'), 'Expected numeric value 106 preserved in slug');
  assert.ok(generated.includes('sarangarh'), 'Expected Hindi place name transliterated to sarangarh');
  assert.ok(!generated.includes('--'), 'Slug must never contain duplicate hyphens');
  assert.equal(mod.isIdLikeSlug('news-mx3imoa3-01', 'news-mx3imoa3-01'), true);
  assert.equal(mod.isIdLikeSlug(generated, 'news-mx3imoa3-01'), false);

  const unique = mod.ensureUniqueSlug('raipur-news', [
    { id: 'a1', slug: 'raipur-news' },
    { id: 'a2', slug: 'raipur-news-2' },
  ]);
  assert.equal(unique, 'raipur-news-3');
});

test('fake/test ad placeholders and dummy impressions are disabled by default for AdSense compliance', () => {
  const seed = readText('src/data/seedCatalog.ts');
  const adSlot = readText('src/components/TestAdSlot.tsx');
  assert.doesNotMatch(seed, /impressions:\s*[1-9]\d*,/, 'DEFAULT_ADS must not contain fake/nonzero impressions');
  assert.doesNotMatch(adSlot, /SAMPLE_ADS/, 'TestAdSlot must not render hardcoded sample/fake ads');
});

test('prerendered author profile page includes ProfilePage/Person JSON-LD and canonical URL', () => {
  const authorDir = path.join(DIST, 'author');
  const files = fs.readdirSync(authorDir).filter((f) => f.endsWith('.html'));
  assert.ok(files.length > 0, 'Expected prerendered author HTML files in dist/author');
  const sample = fs.readFileSync(path.join(authorDir, files[0]), 'utf8');
  assert.match(sample, /"@type":"ProfilePage"/);
  assert.match(sample, /"@type":"Person"/);
  assert.match(sample, /rel="canonical" href="https:\/\/mediamintnews\.com\/author\//);
});

test('admin routes in dist and firebase.json enforce noindex and SPA routing', () => {
  const adminHtml = readDist('admin.html');
  assert.match(adminHtml, /name="robots" content="noindex, nofollow"/);
  const firebaseCfg = JSON.parse(readText('firebase.json'));
  assert.equal(firebaseCfg.hosting.public, 'dist');
  assert.ok(
    firebaseCfg.hosting.rewrites.some((r) => r.source === '**' && r.destination === '/index.html'),
    'firebase.json must rewrite SPA routes to /index.html'
  );
  const headerSources = new Set(firebaseCfg.hosting.headers.map((h) => h.source));
  assert.ok(headerSources.has('/sitemap.xml'));
  assert.ok(headerSources.has('/news-sitemap.xml'));
  assert.ok(headerSources.has('/robots.txt'));
  assert.ok(headerSources.has('/admin{,/**}'));
});

test('firestore.rules enforces single Super Admin, default deny, real view tracking, admin-only media, moderated comments, and newsletter write-only create', () => {
  const rules = readText('firestore.rules');
  assert.match(rules, /allow read, write: if false;/);
  assert.match(rules, /request\.auth\.token\.email\.lower\(\) == 'pranjalchandrakar222@gmail\.com'/);
  assert.match(rules, /match \/media\/\{mediaId\}[\s\S]*?allow list: if isAdmin\(\);/);
  assert.match(rules, /match \/comments\/\{commentId\}[\s\S]*?\(incoming\(\)\.status == 'pending' \|\| isAdmin\(\)\)/);
  assert.match(rules, /match \/newsletterSubscribers\/\{subscriberId\}[\s\S]*?allow list: if isAdmin\(\);/);
  assert.match(rules, /match \/articleViewEvents\/\{eventId\}/);
  assert.match(rules, /'verifiedViews'/);
  assert.match(rules, /'adsensePublisherId'/);
  assert.match(rules, /'correctionNote'/);
  assert.match(rules, /'bullionRates'/);
  assert.match(rules, /'liveCricket'/);
});

test('zero-API daily Rashifal engine generates all 12 Rashis and rotates daily across IST dates', async () => {
  const { build: esbuild } = await import('esbuild');
  const { pathToFileURL } = await import('node:url');
  const tmpOut = path.join(ROOT, 'node_modules/.cache/mmn-rashifal-test.mjs');
  fs.mkdirSync(path.dirname(tmpOut), { recursive: true });
  await esbuild({
    entryPoints: [path.join(ROOT, 'src/data/dailyRashifal.ts')],
    outfile: tmpOut,
    bundle: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
  });
  const mod = await import(`${pathToFileURL(tmpOut).href}?t=${Date.now()}`);

  const day1 = mod.getDailyRashifalForDate(new Date('2026-11-30T06:00:00Z'));
  const day2 = mod.getDailyRashifalForDate(new Date('2026-12-01T06:00:00Z'));
  assert.equal(day1.length, 12, 'Must generate all 12 Rashis');
  assert.equal(day2.length, 12, 'Must generate all 12 Rashis for next day');
  assert.notEqual(day1[0].dateKey, day2[0].dateKey, 'IST dateKey must advance next day');
  const changedCount = day1.filter((p, i) => p.overview !== day2[i].overview || p.career !== day2[i].career).length;
  assert.ok(changedCount >= 8, `Expected predictions to auto-rotate daily, only ${changedCount}/12 changed`);
});

test('/rashifal is prerendered with canonical SEO tags and included in sitemap.xml', () => {
  const html = readDist('rashifal.html');
  assert.match(html, /<link rel="canonical" href="https:\/\/mediamintnews\.com\/rashifal"/);
  assert.match(html, /<h1>[\s\S]*दैनिक राशिफल[\s\S]*<\/h1>/);
  const sitemapXml = readDist('sitemap.xml');
  assert.match(sitemapXml, /<loc>https:\/\/mediamintnews\.com\/rashifal<\/loc>/);
});

test('Firestore read-quota optimizations (persistentLocalCache, public TTL cache, and analytics quota fallback) are enabled', () => {
  const fb = readText('src/firebase.ts');
  const cms = readText('src/services/cmsService.ts');
  const vt = readText('src/services/viewTrackingService.ts');
  const app = readText('src/App.tsx');
  assert.match(fb, /persistentLocalCache/);
  assert.match(fb, /isFirestoreQuotaError/);
  assert.match(cms, /readPublicCache/);
  assert.match(cms, /estimatePortalFirestoreStorage/);
  assert.match(vt, /quotaFallback/);
  assert.match(vt, /EVENTS_CACHE_TTL_MS/);
  assert.match(app, /if \(authLoading\) return;/);
});

test('service worker never caches HTML, /admin, or XML sitemaps', () => {
  const sw = readDist('sw.js');
  assert.match(sw, /url\.pathname\.startsWith\('\/admin'\)/);
  assert.match(sw, /url\.pathname\.endsWith\('\.xml'\)/);
  assert.match(sw, /request\.mode === 'navigate'/);
  assert.doesNotMatch(sw, /APP_SHELL_URLS\s*=\s*\[[^\]]*'\/index\.html'/);
});

test('CricTimes live cricket iframe is embedded in DailyUtilityHub and allowed by firebase.json CSP frame-src', () => {
  const hub = readText('src/components/DailyUtilityHub.tsx');
  assert.match(hub, /src="https:\/\/widget\.crictimes\.org\/"/);
  const firebaseCfg = JSON.parse(readText('firebase.json'));
  const cspHeader = firebaseCfg.hosting.headers
    .flatMap((h) => h.headers || [])
    .find((h) => h.key === 'Content-Security-Policy');
  assert.ok(cspHeader, 'Expected Content-Security-Policy header in firebase.json');
  assert.match(cspHeader.value, /frame-src[^;]*https:\/\/widget\.crictimes\.org/);
});

test('Dec 1 Nagpur Congress MP / Delimitation Bill Hindi report is prerendered with canonical slug and split photo', () => {
  const slug = 'nagpur-congress-mp-prashant-padole-amit-shah-kc-venugopal-delimitation-bill-row';
  const html = readDist(path.join('news', `${slug}.html`));
  assert.match(html, new RegExp(`rel="canonical" href="https://mediamintnews\\.com/news/${slug}"`));
  assert.match(html, /अमित शाह/);
  assert.match(html, /किरेन रिजिजू/);
  assert.ok(
    fs.existsSync(path.join(DIST, 'src/assets/images/amit_shah_kc_venugopal_split.jpg')),
    'Expected split photo copied into dist/src/assets/images/'
  );
});

test('all 33 Chhattisgarh /district/{slug}.html pages are prerendered with canonical tags and valid JSON-LD', () => {
  const districtDir = path.join(DIST, 'district');
  assert.ok(fs.existsSync(districtDir), 'Expected dist/district directory');
  const files = fs.readdirSync(districtDir).filter((f) => f.endsWith('.html'));
  assert.equal(files.length, 33, `Expected exactly 33 district HTML pages, found ${files.length}`);

  for (const slug of ['raipur', 'mahasamund', 'bilaspur', 'bijapur', 'durg', 'raigarh', 'korba', 'dhamtari']) {
    const html = readDist(path.join('district', `${slug}.html`));
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="https://mediamintnews\\.com/district/${slug}"`),
      `Canonical mismatch on dist/district/${slug}.html`
    );
    assert.match(html, /"@type":"CollectionPage"/);
    assert.match(html, /"@type":"BreadcrumbList"/);
  }
});

test('Part 1 categories (dpr-news, apradh, krishi) and /admin/login noindex shell are prerendered', () => {
  const sitemapXml = readDist('sitemap.xml');
  for (const slug of ['dpr-news', 'apradh', 'krishi']) {
    const html = readDist(path.join('category', `${slug}.html`));
    assert.match(
      html,
      new RegExp(`<link rel="canonical" href="https://mediamintnews\\.com/category/${slug}"`)
    );
    assert.match(
      sitemapXml,
      new RegExp(`<loc>https://mediamintnews\\.com/category/${slug}</loc>`)
    );
  }
  const adminLoginHtml = readDist(path.join('admin', 'login.html'));
  assert.match(adminLoginHtml, /name="robots" content="noindex, nofollow"/);
});

test('Dec 2 verified stories are prerendered while pending editorial drafts NEVER leak to dist/news or sitemaps', () => {
  const verifiedSlugs = [
    'lok-sabha-passes-132nd-constitution-amendment-delimitation-bill-2026',
    'bijapur-ankit-sakni-upsc-air-816-first-ips-officer-from-bastar-division',
    'chhattisgarh-dharohar-portal-raipur-pilot-ai-deed-drafting-aadhaar-ekyc',
  ];
  for (const slug of verifiedSlugs) {
    assert.ok(
      fs.existsSync(path.join(DIST, 'news', `${slug}.html`)),
      `Missing prerendered verified Dec 2 article: dist/news/${slug}.html`
    );
  }

  const pendingSlugs = [
    'pending-dprcg-2-december-2026-official-release-queue',
    'pending-cg-districts-2-december-2026-bureau-queue',
  ];
  const sitemapXml = readDist('sitemap.xml');
  const newsSitemapXml = readDist('news-sitemap.xml');
  for (const pSlug of pendingSlugs) {
    assert.equal(
      fs.existsSync(path.join(DIST, 'news', `${pSlug}.html`)),
      false,
      `Pending draft ${pSlug} must NEVER be prerendered to dist/news/`
    );
    assert.doesNotMatch(sitemapXml, new RegExp(pSlug));
    assert.doesNotMatch(newsSitemapXml, new RegExp(pSlug));
  }
});

test('firestore.rules validates all 6 Part 1 editorial workflow statuses and editorial metadata fields', () => {
  const rules = readText('firestore.rules');
  for (const status of ['draft', 'ai_assisted', 'pending', 'approved', 'published', 'scheduled']) {
    assert.match(rules, new RegExp(`'${status}'`), `Expected status '${status}' in firestore.rules`);
  }
  for (const field of ['district', 'department', 'sourceUrl', 'contentType', 'eventDate', 'correctionHistory', 'revisionHistory', 'imageAlt', 'isDemo']) {
    assert.match(rules, new RegExp(`'${field}'`), `Expected field '${field}' in firestore.rules`);
  }
});

test('RSS 2.0 /feed.xml, placeholder-free /ads.txt, and custom /404.html are generated cleanly in dist', () => {
  const rss = readDist('feed.xml');
  assert.ok(rss.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.match(rss, /<rss version="2\.0"/);
  assert.match(rss, /<language>hi<\/language>/);
  assert.match(rss, /<item>/);
  assert.match(rss, /https:\/\/mediamintnews\.com\/news\//);

  const adsTxt = readDist('ads.txt');
  assert.doesNotMatch(adsTxt, /pub-XXXXXXXXXXXXXXXX/, 'ads.txt must not contain placeholder publisher IDs');
  assert.match(adsTxt, /MediaMintNews ads\.txt/);

  const html404 = readDist('404.html');
  assert.match(html404, /name="robots" content="noindex, follow"/);
  assert.match(html404, /href="\/category\/chhattisgarh"/);
});

test('homepage removes bulky DailyUtilityHub widget while keeping standalone /rashifal, Consent Mode v2, RSS autodiscovery, and HSTS headers', () => {
  const home = readText('src/components/HomePortal.tsx');
  assert.doesNotMatch(home, /DailyUtilityHub/, 'Bulky DailyUtilityHub must be removed from HomePortal');

  const indexHtml = readDist('index.html');
  assert.match(indexHtml, /type="application\/rss\+xml"/);
  assert.match(indexHtml, /gtag\('consent',\s*'default'/);

  const firebaseCfg = JSON.parse(readText('firebase.json'));
  const allHeaders = firebaseCfg.hosting.headers.flatMap((h) => h.headers || []);
  assert.ok(
    allHeaders.some((h) => h.key === 'Strict-Transport-Security'),
    'firebase.json must include Strict-Transport-Security header'
  );
  const headerSources = new Set(firebaseCfg.hosting.headers.map((h) => h.source));
  assert.ok(headerSources.has('/feed.xml'));
  assert.ok(headerSources.has('/ads.txt'));
});

test('Contact Form persists genuinely to Firestore contactSubmissions with spam protection and Admin Panel Inbox', () => {
  const trustPage = readText('src/components/TrustInfoPage.tsx');
  const cmsService = readText('src/services/cmsService.ts');
  const rules = readText('firestore.rules');
  const adminPanel = readText('src/components/admin/AdminPanel.tsx');

  assert.doesNotMatch(trustPage, /mmn_contact_messages_v1/, 'Fake localStorage-only contact form submission must be removed');
  assert.match(trustPage, /submitContactMessage/, 'TrustInfoPage must submit contact messages to Firestore');
  assert.match(trustPage, /companyWebsite/, 'Contact form must include hidden anti-spam honeypot field');
  assert.match(cmsService, /CONTACT_COOLDOWN_MS/, 'Contact service must enforce client cooldown anti-spam protection');
  assert.match(cmsService, /doc\(db,\s*'contactSubmissions',\s*id\)/, 'Contact service must persist to contactSubmissions collection');
  assert.match(rules, /function isValidContactSubmission\(data\)/, 'firestore.rules must validate ContactSubmission schema');
  assert.match(rules, /match \/contactSubmissions\/\{submissionId\}[\s\S]*?allow list: if isAdmin\(\);/, 'contactSubmissions must be admin-only read/list');
  assert.match(adminPanel, /contactSubmissions/, 'AdminPanel must display Contact Form Inbox');
});

test('Standalone Email/Password Admin Login and Password Linking are wired for independent /admin/login access', () => {
  const firebaseTs = readText('src/firebase.ts');
  const adminLogin = readText('src/components/admin/AdminLoginPage.tsx');
  const adminPanel = readText('src/components/admin/AdminPanel.tsx');
  const appTsx = readText('src/App.tsx');

  assert.match(firebaseTs, /signInWithEmailAndPassword/);
  assert.match(firebaseTs, /sendPasswordResetEmail/);
  assert.match(firebaseTs, /linkWithCredential/);
  assert.match(adminLogin, /onEmailPasswordLogin/);
  assert.match(adminLogin, /onPasswordReset/);
  assert.match(adminLogin, /FIREBASE_AUTH_SETTINGS_URL/);
  assert.match(adminPanel, /linkOrUpdateAdminPassword/);
  assert.match(appTsx, /handleEmailPasswordLogin/);
});

test('Editorial transparency: DPR/PIB disclosure, Policy links, and DPDP Act 2023 privacy disclosures are present', () => {
  const articlePage = readText('src/components/ArticleDetailPage.tsx');
  const trustPage = readText('src/components/TrustInfoPage.tsx');
  assert.match(articlePage, /Official Press Release Disclosure/);
  assert.match(articlePage, /\/fact-check-policy/);
  assert.match(articlePage, /\/corrections-policy/);
  assert.match(trustPage, /Digital Personal Data Protection Act, 2023/);
  assert.match(trustPage, /Google Consent Mode v2/);
});




