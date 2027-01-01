const CACHE_NAME = 'aquavitaeum-cache-v9';

const isLocalhost = Boolean(
  self.location.hostname === 'localhost' ||
  self.location.hostname === '[::1]' ||
  self.location.hostname.match(/^127(?:\.(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)){3}$/)
);

if (isLocalhost) {
  // Development safety: If activated on localhost, unregister immediately and purge caches to prevent dev reload loops
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys()
        .then((names) => Promise.all(names.map((name) => caches.delete(name))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.claim())
    );
  });
} else {
  const PRECACHE_ASSETS = [
    './',
    './favicon.svg',
    './favicon.ico',
    './apple-touch-icon.png',
    './icons/icon-192x192.png',
    './icons/icon-256x256.png',
    './icons/icon-512x512.png',
    './icons/icon-maskable-192x192.png',
    './icons/icon-maskable-256x256.png',
    './icons/icon-maskable-512x512.png',
  ];

  // Install event: cache shell assets
  self.addEventListener('install', (event) => {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.addAll(PRECACHE_ASSETS);
      }).then(() => self.skipWaiting())
    );
  });

  // Activate event: clean up old caches
  self.addEventListener('activate', (event) => {
    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        );
      }).then(() => self.clients.claim())
    );
  });

  const isImmutableAsset = (pathname) =>
    pathname.includes('/_next/static/') ||
    pathname.includes('/icons/') ||
    pathname.endsWith('/favicon.svg') ||
    pathname.endsWith('/favicon.ico') ||
    pathname.endsWith('/apple-touch-icon.png');

  const putIfCacheable = (request, response) => {
    if (response && response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  };

  // Fetch event:
  // - Cache-First for content-hashed /_next/static/* chunks, fonts & icons (instant ~5ms startup)
  // - Stale-While-Revalidate for HTML shell / other GET requests (instant launch + background update)
  self.addEventListener('fetch', (event) => {
    if (!event.request.url.startsWith(self.location.origin)) {
      return;
    }
    if (event.request.method !== 'GET') {
      return;
    }

    const url = new URL(event.request.url);

    if (isImmutableAsset(url.pathname)) {
      event.respondWith(
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          return fetch(event.request).then((response) => putIfCacheable(event.request, response));
        })
      );
      return;
    }

    // Stale-While-Revalidate for app shell / HTML navigations
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const networkFetch = fetch(event.request)
          .then((response) => putIfCacheable(event.request, response))
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  });
}
