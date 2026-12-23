// Service Worker institucional AMMER:
// - Stale-While-Revalidate real para assets estáticos versionados (/js/, /src/styles/, íconos)
// - Network-First para HTML y sin cachear nunca llamadas de API ni sesión.
const STATIC_CACHE = 'ammer-office-static-v8';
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
      caches.open(STATIC_CACHE).then((cache) =>
        cache.match(event.request).then((cached) => {
          const networkFetch = fetch(event.request)
            .then((resp) => {
              if (resp && resp.ok && resp.type === 'basic') {
                cache.put(event.request, resp.clone());
              }
              return resp;
            })
            .catch(() => cached || Response.error());
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((m) => m || Response.error()))
  );
});
