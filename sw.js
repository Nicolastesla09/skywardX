const CACHE_NAME = "skywardx-v3.1-static";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./assets/physics-core.js",
  "./assets/physics-audio.js",
  "./assets/ar-quaternion.js",
  "./assets/license-client.js",
  "./assets/blackhole-shaders.js",
  "./assets/sky-webgl.js",
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const url = new URL(ev.request.url);
  // NEVER cache Worker auth/licensing API responses or time-limited R2 signed URLs
  if (url.pathname.startsWith("/api/") || url.hostname.endsWith(".r2.cloudflarestorage.com") || ev.request.method !== "GET") {
    return;
  }
  ev.respondWith(
    caches.match(ev.request).then((cached) => cached || fetch(ev.request).then((res) => {
      if (res && res.status === 200 && url.origin === self.location.origin && /\.(js|css|webp|bin|json)$/.test(url.pathname)) {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(ev.request, clone)).catch(() => {});
      }
      return res;
    }).catch(() => cached))
  );
});
