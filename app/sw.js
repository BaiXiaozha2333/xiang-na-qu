/* 向哪去 · Service Worker
   策略：同源 GET 网络优先（同时更新缓存），离线时回退缓存。
   这样开发时改了文件也能立刻看到，没网时仍能打开。 */

const CACHE = "xnq-v0.4.0";

const ASSETS = [
  "./index.html",
  "./manifest.json",
  "./css/style.css",
  "./js/main.js",
  "./js/geo.js",
  "./js/compass.js",
  "./js/arrow.js",
  "./js/geocode.js",
  "./js/archive.js",
  "./js/sound.js",
  "./js/util.js",
  "./js/config.js",
  "./js/trace.js",
  "./js/share.js",
  "./js/coord.js",
  "./assets/fonts/outfit-vf.woff2",
  "./assets/fonts/anton-400.woff2",
  "./assets/fonts/archivo-400.woff2",
  "./assets/fonts/archivo-600.woff2",
  "./assets/img/mark.svg",
  "./assets/img/grain.svg",
  "./assets/img/icon-192.png",
  "./assets/img/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      const fresh = await fetch(req);
      if (fresh && fresh.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone()).catch(() => {});
      }
      return fresh;
    } catch {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      if (req.mode === "navigate") {
        const fallback = await caches.match("./index.html");
        if (fallback) return fallback;
      }
      return new Response("离线了，这一页还没有被缓存。", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  })());
});
