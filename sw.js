const CACHE_NAME = "skywardx-v3.2-accounts-1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./assets/skyward.css",
  "./assets/account.css",
  "./assets/account.js",
  "./assets/vendor/astronomy.browser.min.js",
  "./assets/orbit-realtime.js",
  "./assets/solar-system.js",
  "./assets/catalog/near-stars.js",
  "./assets/cosmic-map.js",
  "./assets/vendor/three.min.js",
  "./assets/orbit-shaders.js",
  "./assets/physics-core.js",
  "./assets/physics-audio.js",
  "./assets/ar-quaternion.js",
  "./assets/license-client.js",
  "./assets/blackhole-shaders.js",
  "./assets/sky-catalog.js",
  "./assets/stars/sky-a.bin",
  "./assets/stars/sky-b.bin",
  "./assets/story-player.js",
  "./assets/story-templates.js",
  "./assets/sky-registry.js",
  "./assets/catalog/names-vi.js",
  "./assets/sky-webgl.js",
  "./assets/constellations-88.js",
  "./assets/constellations/art-index.js",
  "./assets/constellation-art.js",
  "./assets/planet-weather.js",
  "./assets/live-data.js",
  "./assets/spacecraft.js",
  "./assets/tuvi-engine.js",
  "./assets/vendor/tz-lookup.js",
  "./assets/stargazing-spots.js",
  "./assets/location-map.js",
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("skywardx-") && k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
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
