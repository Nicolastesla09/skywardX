const CACHE_NAME = "skywardx-v3.6-sky048-1";
const NETWORK_TIMEOUT_MS = 1500;
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./assets/skyward.css",
  "./assets/account.css",
  "./assets/equations.css",
  "./assets/physics-lab.css",
  "./assets/ui-upgrade.css",
  "./app/core/lifecycle.js",
  "./app/core/storage.js",
  "./app/astronomy/catalog-blackholes.js",
  "./app/astronomy/lunar-calendar.js",
  "./app/astronomy/coords.js",
  "./app/astronomy/pro-assets.js",
  "./app/physics/lab-controls.js",
  "./app/physics/workbench.js",
  "./app/physics/lab-ui.js",
  "./app/physics/lab-sheet.js",
  "./app/physics/live-sim-canvas.js",
  "./app/localization/i18n-v32.js",
  "./app/ui/ux-controls.js",
  "./assets/vendor/katex/katex.min.css",
  "./assets/vendor/katex/katex.min.js",
  "./assets/vendor/katex/fonts/KaTeX_AMS-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Caligraphic-Bold.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Caligraphic-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Fraktur-Bold.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Fraktur-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Main-Bold.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Main-BoldItalic.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Main-Italic.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Main-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Math-BoldItalic.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Math-Italic.woff2",
  "./assets/vendor/katex/fonts/KaTeX_SansSerif-Bold.woff2",
  "./assets/vendor/katex/fonts/KaTeX_SansSerif-Italic.woff2",
  "./assets/vendor/katex/fonts/KaTeX_SansSerif-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Script-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Size1-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Size2-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Size3-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Size4-Regular.woff2",
  "./assets/vendor/katex/fonts/KaTeX_Typewriter-Regular.woff2",
  "./assets/account.js",
  "./assets/vendor/astronomy.browser.min.js",
  "./assets/orbit-realtime.js",
  "./assets/solar-system.js",
  "./assets/label-place.js",
  "./assets/catalog/near-stars.js",
  "./assets/cosmic-map.js",
  "./assets/vendor/three.min.js",
  "./assets/orbit-shaders.js",
  "./assets/physics-core.js",
  "./assets/equations-ui.js",
  "./assets/physics-audio.js",
  "./assets/ar-quaternion.js",
  "./assets/license-client.js",
  "./assets/blackhole-shaders.js",
  "./assets/sky-catalog.js",
  "./assets/stars/sky-a.bin",
  "./assets/stars/sky-b.bin",
  "./assets/story-player.js",
  "./app/ui/feature-guide.js",
  "./app/astronomy/dso-climate.js",
  "./app/astronomy/surface-landmarks.js",
  "./app/astronomy/tno.js",
  "./app/astronomy/tonight.js",
  "./app/astronomy/sky-events.js",
  "./app/astronomy/star-life.js",
  "./app/astronomy/star-search.js",
  "./app/first-run.js",
  "./app/news.js",
  "./app/notify.js",
  "./assets/audio/guides/manifest.js",
  "./assets/feature-guide.css",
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
    caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS.map(path => new Request(path, { cache: "reload" })))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("skywardx-") && k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Only intercept our own static files. Leave accounts, checkout and signed URLs alone.
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname.startsWith("/api/") || url.pathname === "/refresh.html") return;

  const home = url.pathname === "/" || url.pathname === "/index.html";
  const code = /\.(js|css|html|json)$/.test(url.pathname);
  const data = /\.(webp|bin|woff2|mp3)$/.test(url.pathname);
  if (!home && !code && !data) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Checkout parameters are read by the app, never persisted as cache keys.
    const key = home ? "./index.html" : request;
    const cached = await cache.match(key);
    if (data && cached && request.cache !== "reload") return cached;
    const network = (async () => {
      const response = await fetch(request, { cache: "no-cache" });
      if (response.status === 200 && !response.redirected && !url.search &&
          !/no-store/i.test(response.headers.get("Cache-Control") || "")) {
        // Cache writes must never make a good response fail on a full phone.
        await cache.put(key, response.clone()).catch(() => {});
      }
      return response;
    })();
    if (!cached) return network;
    // SKY-023: with a cached copy, a slow network never holds the page for more than
    // NETWORK_TIMEOUT_MS; the fetch keeps running and refreshes the cache for next time.
    event.waitUntil(network.catch(() => {}));
    let timer;
    const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS); });
    const winner = await Promise.race([network.catch(() => null), timeout]);
    clearTimeout(timer);
    if (!winner || winner.status >= 500) return cached;
    return winner;
  })());
});

// SKY-048: a tapped news notification opens (or focuses) the app on its Thông Báo tab
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL("./#news", self.registration.scope).href;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if ("focus" in c) { try { await c.navigate(url); } catch (e) { /* cross-state */ } return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});
