
/* Zi QR Studio service worker: keeps the app available offline.
   Optional: change VERSION when you publish a new index.html so users get an "Update" prompt. */

const VERSION = 'v26.12.4';
const CACHE = 'ziqr-' + VERSION;
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('ziqr-') && k !== CACHE)
          .map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (e) => {
  const req = e.request;

  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // Navigation: serve cached page immediately and refresh it in background.
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match('./index.html');

        const refresh = fetch('./index.html', { cache: 'reload' })
          .then((res) => {
            if (res && res.ok) {
              cache.put('./index.html', res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (hit) {
          e.waitUntil(refresh);
          return hit;
        }

        return (await refresh) || Response.error();
      })
    );
    return;
  }

  // Search only this app's cache.
  e.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req, { ignoreSearch: true })
        .then((hit) => hit || fetch(req).then((res) => {
          if (res && res.ok && res.type === 'basic') {
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        }))
    )
  );
});
