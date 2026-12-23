// Service Worker institucional AMMER:
// - Network-First para HTML, /js/ y /src/styles/ (siempre entrega la última versión publicada)
// - Cache fallback solo si no hay red; nunca cachea llamadas de API ni sesión.
const STATIC_CACHE = 'ammer-office-static-v15';
const STATIC_ASSET_RE = /\/(js\/.+\.js|src\/styles\/.+\.css|[^/]+\.(?:png|svg|ico|webp|woff2?))(?:\?.*)?$/i;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== STATIC_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url || '';
  if (!url.startsWith(self.location.origin)) return;

  const parsed = new URL(url);
  if (parsed.pathname.startsWith('/api/')) return;

  if (STATIC_ASSET_RE.test(parsed.pathname)) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          if (resp && resp.ok && resp.type === 'basic') {
            const copy = resp.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(event.request, copy));
          }
          return resp;
        })
        .catch(() => caches.match(event.request).then((m) => m || Response.error()))
    );
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((m) => m || Response.error()))
  );
});
