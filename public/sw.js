/* MediaMintNews Service Worker — Spark Hosting Safe, Never Caches HTML/Admin/XML, Strict Asset MIME Validation */
const CACHE_VERSION = 'mmn-pwa-v4';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const IMAGE_CACHE = `${CACHE_VERSION}-images`;

// Never pre-cache '/' or HTML routes so new deployments never serve stale HTML referencing outdated hashed JS/CSS bundles
const APP_SHELL_URLS = [
  '/offline.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

const BYPASS_HOST_PATTERNS = [
  'firestore.googleapis.com',
  'firebase.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'googleapis.com/google.firestore',
  'www.googletagmanager.com',
  'www.google-analytics.com',
  'pagead2.googlesyndication.com',
];

function shouldBypass(url) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;
  if (BYPASS_HOST_PATTERNS.some((host) => url.hostname.includes(host) || url.href.includes(host))) {
    return true;
  }
  if (url.origin === self.location.origin) {
    if (
      url.pathname.startsWith('/admin') ||
      url.pathname === '/sitemap.xml' ||
      url.pathname === '/robots.txt' ||
      url.pathname.endsWith('.xml') ||
      url.pathname.endsWith('.txt')
    ) {
      return true;
    }
  }
  return false;
}

function isValidAssetMime(pathname, response) {
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  // Never cache an HTML fallback page returned for a missing JS/CSS/icon asset
  if (ct.includes('text/html')) return false;
  if (pathname.endsWith('.js') || pathname.endsWith('.mjs')) {
    return ct.includes('javascript') || ct.includes('ecmascript');
  }
  if (pathname.endsWith('.css')) {
    return ct.includes('text/css');
  }
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== IMAGE_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (shouldBypass(url)) return;

  // 1. HTML Navigation requests -> Always Network-Only (never cache HTML) with offline.html fallback only when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        return (await caches.match('/offline.html')) || Response.error();
      })
    );
    return;
  }

  // 2. Hashed Vite JS/CSS & PWA static icons -> Cache-First with strict MIME validation (never cache HTML fallback!)
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/assets/') ||
      url.pathname.startsWith('/pwa-') ||
      url.pathname === '/icon.svg' ||
      url.pathname === '/apple-touch-icon.png')
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached && isValidAssetMime(url.pathname, cached)) {
          return cached;
        }
        try {
          const fresh = await fetch(request);
          if (fresh.ok && isValidAssetMime(url.pathname, fresh)) {
            cache.put(request, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // 3. Public article images -> Network-First with image MIME guard and offline cache fallback
  if (request.destination === 'image' && url.origin === self.location.origin) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        try {
          const fresh = await fetch(request);
          const ct = (fresh.headers.get('content-type') || '').toLowerCase();
          if (fresh.ok && ct.startsWith('image/')) {
            cache.put(request, fresh.clone()).catch(() => {});
          }
          return fresh;
        } catch {
          const cached = await cache.match(request);
          return cached || Response.error();
        }
      })
    );
  }
});
