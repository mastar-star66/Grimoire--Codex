// Grimoire Codex — Service Worker
// Handles caching for offline use and fast loads

const CACHE_NAME = 'grimoire-codex-v1';

// All assets to pre-cache on install
const PRECACHE_ASSETS = [
  './index.html',
  './manifest.json',
  './icon.svg',
  'https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@400;700&family=Cinzel:wght@400;600;700&family=IM+Fell+English:ital@0;1&display=swap'
];

// ── Install: cache all core assets ───────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Cache local assets, ignore failures on external resources (fonts may fail in some networks)
      return cache.addAll(PRECACHE_ASSETS).catch(() => {
        return cache.add('./index.html');
      });
    })
  );
  // Take effect immediately without waiting for old SW to die
  self.skipWaiting();
});

// ── Activate: delete old caches from prior versions ──────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );
  // Claim all clients immediately
  self.clients.claim();
});

// ── Fetch: serve from cache with network fallback ────────────────────────────
self.addEventListener('fetch', event => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) {
        // Serve cached version immediately, refresh cache in background
        const fetchPromise = fetch(event.request)
          .then(networkResponse => {
            if (networkResponse && networkResponse.status === 200) {
              const clone = networkResponse.clone();
              caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
            }
            return networkResponse;
          })
          .catch(() => cached); // If network fails, fall back to cache
        return cached; // Return cached immediately (stale-while-revalidate)
      }

      // Not in cache — try network and cache the result
      return fetch(event.request)
        .then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => {
          // Offline and not cached — return index for navigation requests
          if (event.request.destination === 'document') {
            return caches.match('./index.html');
          }
        });
    })
  );
});
