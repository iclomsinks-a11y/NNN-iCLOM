const CACHE_NAME = 'nnniclom-shell-v12';
const IS_DEV_HOST =
  self.location.hostname === 'localhost' ||
  self.location.hostname === '127.0.0.1' ||
  self.location.hostname.startsWith('ais-dev-');

const STATIC_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/iclom-i-mark.png',
  '/icons/iclom-i-white.png',
  '/icons/iclom-192.png',
  '/icons/iclom-512.png',
];

function isImmutableHashedNextAsset(pathname) {
  // Production Next.js chunks contain a content hash (e.g. 123-0123456789abcdef.js).
  // Unhashed dev chunks like app-pages-internals.js, main-app.js, webpack.js, app/page.js must NEVER be cached.
  return (
    pathname.startsWith('/_next/static/') &&
    (/[.-][a-f0-9]{12,}\./i.test(pathname) || pathname.startsWith('/_next/static/media/'))
  );
}

self.addEventListener('install', (event) => {
  if (IS_DEV_HOST) {
    event.waitUntil(self.skipWaiting());
    return;
  }
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => IS_DEV_HOST || k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => (IS_DEV_HOST ? self.registration.unregister() : undefined))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (IS_DEV_HOST) return;

  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api')) {
    return;
  }

  // Always let unhashed Next.js static files (e.g. dev chunks or ?v= files) go directly to the network
  if (url.pathname.startsWith('/_next/static/') && (url.searchParams.has('v') || !isImmutableHashedNextAsset(url.pathname))) {
    return;
  }

  if (
    isImmutableHashedNextAsset(url.pathname) ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/pdf.worker.min.mjs'
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  event.respondWith(
    fetch(request).catch(() => caches.match(request).then((res) => res || caches.match('/')))
  );
});
