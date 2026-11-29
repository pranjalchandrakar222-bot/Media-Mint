/* MediaMintNews Service Worker — Spark Hosting Safe, Zero Private/Admin Caching */
const CACHE_VERSION = 'mmn-pwa-v3';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const IMAGE_CACHE = `${CACHE_VERSION}-images`;

const APP_SHELL_URLS = [
  '/',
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL_URLS)).catch(() => {})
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

  // 1. HTML Navigation requests -> Network First with offline.html fallback (never serves stale admin/article HTML)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && url.origin === self.location.origin && url.pathname === '/') {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((c) => c.put('/', copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cachedHome = await caches.match('/');
          if (cachedHome && url.pathname === '/') return cachedHome;
          return (await caches.match('/offline.html')) || Response.error();
        })
    );
    return;
  }

  // 2. Hashed Vite static assets & local icons -> Stale-While-Revalidate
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
        const networkPromise = fetch(request)
          .then((res) => {
            if (res.ok) cache.put(request, res.clone()).catch(() => {});
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  // 3. Public article images -> Network-First with short cache fallback so replaced images update immediately
  if (request.destination === 'image' && url.origin === self.location.origin) {
    event.respondWith(
      caches.open(IMAGE_CACHE).then(async (cache) => {
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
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
