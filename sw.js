const CACHE_NAME = "skywardx-v3.6-sky276-2";
const NETWORK_TIMEOUT_MS = 1500;
/* SKY-239: the large files (assets/packs.json) live in "sky-data-v1", which a new release does not delete. The page
   and this worker use the same store code, so a copy is stale here exactly when it is stale there. */
if (typeof importScripts === "function") importScripts("./app/core/packs.js");
const packs = globalThis.SkyPacks;
if (packs) packs.manifestSource = async () => (await (await caches.open(CACHE_NAME)).match("./assets/packs.json")) || fetch("./assets/packs.json", { cache: "no-cache" });
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./feedback.html",
  "./app/core/scrub-log.js",
  "./assets/skyward.css",
  "./assets/accent-theme.js",
  "./assets/accent-theme.css",
  "./assets/orbit-tools.css",
  "./assets/orbit-tools.js",
  "./assets/lab/fleet-catalog.js",
  "./assets/lab/orbit-pip.js",
  "./assets/i18n-locales.js",
  "./assets/my-sky/my-sky.css",
  "./assets/my-sky/session.js",
  "./assets/my-sky/ui.js",
  "./assets/my-sky/overlay.js",
  "./assets/my-sky/birth.js",
  "./assets/my-sky/birth-ui.js",
  "./assets/my-sky/reflection.js",
  "./assets/my-sky/two-skies.js",
  "./assets/my-sky/export.js",
  "./assets/my-sky/reminders.js",
  "./assets/fonts/fonts.css",
  "./assets/fonts/be-vietnam-pro-latin-08d365.woff2",
  "./assets/fonts/be-vietnam-pro-latin-8b6c7c.woff2",
  "./assets/fonts/be-vietnam-pro-latin-b3cac1.woff2",
  "./assets/fonts/be-vietnam-pro-latin-b7519c.woff2",
  "./assets/fonts/be-vietnam-pro-latin-ext-486545.woff2",
  "./assets/fonts/be-vietnam-pro-latin-ext-c45706.woff2",
  "./assets/fonts/be-vietnam-pro-latin-ext-c4fb65.woff2",
  "./assets/fonts/be-vietnam-pro-latin-ext-d172a7.woff2",
  "./assets/fonts/be-vietnam-pro-vietnamese-55a865.woff2",
  "./assets/fonts/be-vietnam-pro-vietnamese-ba5772.woff2",
  "./assets/fonts/be-vietnam-pro-vietnamese-d6b61d.woff2",
  "./assets/fonts/be-vietnam-pro-vietnamese-ebe222.woff2",
  "./assets/fonts/cinzel-latin-46932d.woff2",
  "./assets/fonts/cinzel-latin-ext-56d306.woff2",
  "./assets/fonts/jetbrains-mono-latin-0a7197.woff2",
  "./assets/fonts/jetbrains-mono-latin-ext-c8b23d.woff2",
  "./assets/fonts/jetbrains-mono-vietnamese-acf87d.woff2",
  "./assets/icons/icon-192.png",
  "./assets/icons/favicon-48.png",
  "./assets/account.css",
  "./assets/equations.css",
  "./assets/whatif.css",
  "./app/physics/what-if.js",
  "./app/ui/whatif-view.js",
  "./app/ui/whatif-sheet.js",
  "./assets/physics-lab.css",
  "./assets/ui-upgrade.css",
  "./assets/cockpit-route-sheet.css",
  "./assets/cockpit-route-sheet.js",
  "./app/core/lifecycle.js",
  "./app/core/storage.js",
  "./app/core/share-link.js",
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
  "./assets/privacy.html",
  "./assets/vendor/astronomy.browser.min.js",
  "./assets/orbit-realtime.js",
  "./assets/solar-system.js",
  "./assets/catalog/moons.js",
  "./app/astronomy/planet-moons.js",
  "./app/astronomy/long-precession.js",
  "./assets/label-place.js",
  "./assets/catalog/near-stars.js",
  "./assets/cosmic-map.js",
  "./assets/galaxy-volume.js",
  "./assets/local-group.js",
  "./assets/galaxies/m31-real.webp",
  "./assets/galaxies/m33-real.webp",
  "./assets/galaxies/lmc-real.webp",
  "./assets/galaxies/smc-real.webp",
  "./assets/vendor/three.min.js",
  "./assets/sky-rings.js",
  "./assets/planets/saturn_rings_uvis.png",
  "./app/ui/ring-card.js",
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
  "./app/astronomy/small-bodies.js",
  "./assets/catalog/small-world-elements.js",
  "./app/astronomy/small-worlds.js",
  "./app/ui/small-worlds-ui.js",
  "./assets/sky-small-worlds.js",
  "./app/astronomy/view-fit.js",
  "./app/astronomy/galactic-path.js",
  "./app/astronomy/tonight.js",
  "./app/astronomy/sky-events.js",
  "./app/astronomy/star-life.js",
  "./assets/star-life-view.js",
  "./app/astronomy/cosmic-history.js",
  "./app/astronomy/object-life.js",
  "./app/core/device-tier.js",
  "./app/core/pro-gates.js",
  "./app/ui/level-guide.js",
  "./app/core/snap-caption.js",
  "./app/core/ar-fov.js",
  "./app/core/star-nav.js",
  "./app/astronomy/solar-deep-time.js",
  "./app/ui/cosmos-art.js",
  "./app/ui/cosmos-view.js",
  "./assets/cosmos-audio.js",
  "./app/astronomy/cosmic-narration.js",
  "./app/ui/cosmos-media.js",
  "./app/astronomy/star-search.js",
  "./app/astronomy/exoplanets.js",
  "./app/ui/exo-view.js",
  "./assets/exo.css",
  "./app/first-run.js",
  "./app/news.js",
  "./app/core/live-data.js",
  "./app/core/packs.js",
  "./assets/packs.json",
  "./assets/packs.css",
  "./app/ui/packs-ui.js",
  "./app/ui/close-passes.js",
  "./app/notify.js",
  "./app/time-jump.js",
  "./app/astronomy/my-star.js",
  "./app/ui/help-chat.js",
  "./app/core/voice-commands.js",
  "./app/ui/voice-input.js",
  "./app/ui/voice-control.js",
  "./app/ui/fling.js",
  "./app/ui/sky-hits.js",
  "./app/ui/cockpit-picks.js",
  "./app/astronomy/ship-sight.js",
  "./app/ui/sky-card.js",
  "./app/ui/panel-drag.js",
  "./app/ui/time-transport.js",
  "./app/core/time-play.js",
  "./app/astronomy/epoch-vec.js",
  "./app/astronomy/body-spin.js",
  "./app/ui/spin-control.js",
  "./assets/spin-control.css",
  "./app/ui/back-nav.js",
  "./app/core/comfort.js",
  "./app/core/site-config.js",
  "./assets/audio/guides/manifest.js",
  "./assets/audio/stories/manifest.js",
  "./assets/feature-guide.css",
  "./assets/pc-panels.css",
  "./assets/sky-card.css",
  "./assets/panel-drag.css",
  "./assets/time-transport.css",
  "./assets/voice.css",
  "./assets/search-tab.css",
  "./assets/story-templates.js",
  "./assets/sky-registry.js",
  "./assets/catalog/names-vi.js",
  "./assets/sky-bodies.js",
  "./assets/sky-moons.js",
  "./assets/sky-shapes.js",
  "./assets/craft-models.js",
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
  // SKY-132: deep-sky photographs, code only; the pictures (.webp, .bin) are cached as they are used
  "./assets/dso.css",
  "./assets/dso/manifest.js",
  "./assets/nebula/list.js",
  "./assets/nebula/soul.js",
  "./assets/ar-camera.css",
  "./assets/ar-camera.js",
  "./assets/unified-zoom.css",
  "./assets/unified-zoom.js",
  "./assets/detail-card.css",
  "./assets/detail-card.js",
  "./assets/radar-hud.css",
  "./assets/rim-layout.js",
  "./assets/radar-hud.js",
  "./assets/calm-card.css",
  "./assets/calm-card.js",
  "./assets/one-space.css",
  "./assets/one-space.js",
  "./assets/search-tab.js",
  "./assets/search-pick.css",
  "./assets/search-pick.js",
  "./app/astronomy/dso-morph.js",
  "./app/astronomy/dso-extra.js",
  "./assets/dso-render.js",
  "./app/ui/dso-sky.js",
  "./app/ui/dso-app.js",
  "./app/ui/dso-gallery.js",
];

// SKY-143: Cloudflare Pages answers /index.html, /feedback.html and /assets/privacy.html with a 308 to the address without
// ".html". A response that was redirected cannot answer a page load (the browser refuses it), so pages are
// cached under one key each and stored as plain copies.
const PAGES = { "/": "./index.html", "/index.html": "./index.html", "/feedback": "./feedback.html", "/feedback.html": "./feedback.html",
  "/starflight": "./starflight.html", "/starflight.html": "./starflight.html",
  "/films": "./films.html", "/films.html": "./films.html", "/lab": "./lab.html", "/lab.html": "./lab.html", "/nebula": "./nebula.html", "/nebula.html": "./nebula.html", "/assets/privacy": "./assets/privacy.html", "/assets/privacy.html": "./assets/privacy.html" };
const plain = (r) => r && r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r;
const unredirectPages = (cache) => Promise.all([...new Set(Object.values(PAGES))].map(async (key) => {
  const stored = await cache.match(key);
  if (stored && stored.redirected) await cache.put(key, plain(stored));
}));

// SKY-239: the pages and code of the packs a person keeps come along to the new release, or a kept film would not
// open without a network after an update. One that fails must not stop the update.
const keptCode = async (cache) => {
  if (!packs) return;
  const kept = await (await caches.open("sky-data-v1")).match("/__sky/kept");
  if (!kept) return;
  const choice = await kept.json();
  const current = await packs.codeFor(choice.packs || []);
  const code = current.length ? current : choice.code || [];
  await Promise.all(code.map((path) => cache.add(new Request(path, { cache: "no-cache" })).catch(() => {})));
};

self.addEventListener("install", (ev) => {
  ev.waitUntil(
    // SKY-147: "no-cache" still asks the server about every file, but a file the page has just downloaded comes back
    // as a small 304 instead of a second full copy ("reload" fetched everything twice on a first visit).
    caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS.map(path => new Request(path, { cache: "no-cache" }))).then(() => keptCode(c)).then(() => unredirectPages(c))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("skywardx-") && k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => packs && packs.prune().catch(() => {})).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Only intercept our own static files. Leave accounts, checkout and signed URLs alone.
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname.startsWith("/api/") || url.pathname === "/refresh.html") return;

  // SKY-239: large files. The page's own store asks with "no-store" and keeps the answer itself.
  if (packs && packs.large(url.pathname)) {
    if (request.cache !== "no-store") event.respondWith(large(event, url.pathname.slice(1)));
    return;
  }

  const page = PAGES[url.pathname];
  const code = /\.(m?js|css|html|json)$/.test(url.pathname);
  const data = /\.(webp|jpg|png|bin|woff2|mp3|skm|skc)$/.test(url.pathname);
  if (!page && !code && !data) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Checkout parameters are read by the app, never persisted as cache keys.
    const key = page || request;
    const cached = await cache.match(key);
    if (cached && (self.navigator?.onLine === false || (data && request.cache !== "reload"))) return cached;
    const network = (async () => {
      const response = await fetch(request, { cache: "no-cache" });
      // SKY-230: the lab opens the cockpit with parameters; a voyage of days must also open again without a network.
      const kept = !url.search || page === "./starflight.html" || page === "./lab.html";
      if (response.status === 200 && (!response.redirected || (page && new URL(response.url).origin === url.origin)) && kept &&
          !/no-store/i.test(response.headers.get("Cache-Control") || "")) {
        // Cache writes must never make a good response fail on a full phone.
        await cache.put(key, plain(response.clone())).catch(() => {});
      }
      if (url.pathname === "/assets/packs.json") packs?.forget();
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


/* SKY-239: the kept copy, else the network (a whole answer is kept). A media element asking for a part of a kept
   file gets that part (206): without it, sound does not play or seek in some browsers. */
async function large(event, path) {
  const request = event.request;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers?.get("Range") || "");
  const kept = request.cache !== "reload" && await packs.kept(path);
  if (kept) {
    event.waitUntil(packs.flush());
    if (!range || (!range[1] && !range[2])) return kept;
    const body = await kept.blob(), size = body.size;
    const from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const to = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
    if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new Response(body.slice(from, to + 1), { status: 206, headers: { "Content-Type": kept.headers.get("Content-Type"),
      "Content-Range": `bytes ${from}-${to}/${size}`, "Content-Length": String(to - from + 1), "Accept-Ranges": "bytes" } });
  }
  const response = await fetch(request, { cache: "no-cache" });
  if (response.status === 200 && !response.redirected && !/no-store/i.test(response.headers.get("Cache-Control") || "")) {
    event.waitUntil(packs.keep(path, response.clone()));
  }
  return response;
}
