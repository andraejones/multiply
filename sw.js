/* Multiply service worker: precache the app shell, cache CDN assets
   (fonts, animate.css, confetti) on first use so the app runs offline. */
var CACHE = 'multiply-v12';

var PRECACHE = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon.png',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return cache.addAll(PRECACHE.map(function (url) {
          return new Request(url, { cache: 'reload' });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key.startsWith('multiply-') && key !== CACHE) return caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  if (request.method !== 'GET') return;

  // Navigations: try the network for fresh HTML, fall back to the cached shell.
  // Shared challenge links add ?code=..., so cache by path only (one entry,
  // not one per link) and never let an error page replace the good shell.
  if (request.mode === 'navigate') {
    var pageUrl = request.url.split('?')[0];
    event.respondWith(
      fetch(request)
        .then(function (response) {
          if (response.ok) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) { cache.put(pageUrl, copy); });
          }
          return response;
        })
        .catch(function () {
          return caches.match(pageUrl).then(function (hit) {
            return hit || caches.match('index.html');
          });
        })
    );
    return;
  }

  // Everything else (styles, scripts, fonts, images): cache first,
  // then network, storing the response for next time.
  event.respondWith(
    caches.match(request).then(function (hit) {
      if (hit) return hit;
      return fetch(request).then(function (response) {
        if (response.ok || response.type === 'opaque') {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
