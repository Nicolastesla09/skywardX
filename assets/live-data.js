/* =====================================================================
   SkyLiveData - lazy, cached, failure-tolerant live data for orbit3d.
   Sources (all unverified in the sandbox browser, see assets/LIVE_DATA_CREDITS.md):
     NASA GIBS WMS (clouds), NOAA SWPC JSON (aurora / Kp / X-ray / sunspot regions).
   Policy: one in-flight request per key, 12 s timeout, 10 min backoff after a failure,
   no API keys, nothing is ever invented: on failure the caller keeps the static look.
   UMD-style: parsers are exported for node unit tests.
   ===================================================================== */
(function (global) {
  "use strict";

  const CFG = {
    timeoutMs: 12000,
    failBackoffMs: 600000,
    swpc: "https://services.swpc.noaa.gov",
    gibs: "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi",
    sdoImg: "https://sdo.gsfc.nasa.gov/assets/img/latest/latest_512_HMIIC.jpg",
    ttl: { ovation: 15 * 60e3, kp: 10 * 60e3, xray: 10 * 60e3, regions: 6 * 3600e3, indices: 24 * 3600e3, cloudsToday: 3 * 3600e3 },
    layers: [
      { id: "VIIRS_NOAA20_CorrectedReflectance_TrueColor", label: "VIIRS NOAA-20" },
      { id: "VIIRS_SNPP_CorrectedReflectance_TrueColor", label: "VIIRS Suomi NPP" },
      { id: "MODIS_Terra_CorrectedReflectance_TrueColor", label: "MODIS Terra" },
    ],
    minCloudDate: "2012-01-20",
    baseUrl: "./assets/planets/earth_day_2k.webp",
  };

  /* ---------------------------------------------------------------- pure parsers */
  const num = (x) => { const n = typeof x === "number" ? x : parseFloat(x); return Number.isFinite(n) ? n : null; };

  function parseOvation(json) {
    const co = json && json.coordinates;
    if (!Array.isArray(co) || !co.length) return null;
    const W = 360, H = 181;
    const data = new Uint8Array(W * H * 4);
    let n = 0;
    for (let i = 0; i < co.length; i++) {
      const c = co[i];
      const lon = Math.round(num(c[0])), lat = Math.round(num(c[1])), v = num(c[2]);
      if (lon == null || lat == null || v == null) continue;
      const x = ((lon % W) + W) % W, y = lat + 90;
      if (y < 0 || y >= H) continue;
      const o = (y * W + x) * 4;
      data[o] = Math.max(0, Math.min(255, Math.round(v * 2.55)));
      data[o + 3] = 255;
      n++;
    }
    if (n < W * H * 0.5) return null;
    return { w: W, h: H, data, obsTime: json["Observation Time"] || null, fcTime: json["Forecast Time"] || null };
  }

  function parseKp1m(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    for (let i = arr.length - 1; i >= 0; i--) {
      const r = arr[i] || {};
      const k = num(r.estimated_kp != null ? r.estimated_kp : r.kp_index);
      if (k != null) return { kp: k, time: r.time_tag || null };
    }
    return null;
  }

  function parseKp3h(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    let kcol = 1, start = 0;
    if (Array.isArray(arr[0])) {
      const hdr = arr[0].map((s) => String(s).toLowerCase());
      const idx = hdr.findIndex((s) => s === "kp" || s === "kp_index");
      if (idx >= 0) { kcol = idx; start = 1; }
      for (let i = arr.length - 1; i >= start; i--) {
        const k = num(arr[i][kcol]);
        if (k != null) return { kp: k, time: arr[i][0] || null };
      }
      return null;
    }
    for (let i = arr.length - 1; i >= 0; i--) {
      const r = arr[i] || {};
      const k = num(r.Kp != null ? r.Kp : (r.kp != null ? r.kp : r.kp_index));
      if (k != null) return { kp: k, time: r.time_tag || null };
    }
    return null;
  }

  function parseXray(arr) {
    if (!Array.isArray(arr)) return null;
    for (let i = arr.length - 1; i >= 0; i--) {
      const r = arr[i] || {};
      if (r.energy !== "0.1-0.8nm") continue;
      const f = num(r.flux);
      if (f != null && f > 0) return { flux: f, time: r.time_tag || null };
    }
    return null;
  }

  // GOES convention (W/m2): A 1e-8..1e-7, B 1e-7..1e-6, C 1e-6..1e-5, M 1e-5..1e-4, X >= 1e-4; mantissa = f / band base
  function flareClass(f) {
    if (!(f > 0)) return "A0.0";
    let k = "A", b = 1e-8;
    if (f >= 1e-4) { k = "X"; b = 1e-4; } else if (f >= 1e-5) { k = "M"; b = 1e-5; } else if (f >= 1e-6) { k = "C"; b = 1e-6; } else if (f >= 1e-7) { k = "B"; b = 1e-7; }
    return k + (f / b).toFixed(1);
  }

  function parseLocation(s) {
    const m = /^([NS])(\d+)([EW])(\d+)$/.exec(String(s || "").trim().toUpperCase());
    if (!m) return null;
    const lat = (m[1] === "N" ? 1 : -1) * parseInt(m[2], 10);
    const cmdWest = (m[3] === "W" ? 1 : -1) * parseInt(m[4], 10);
    return { lat, cmdWest };
  }

  function parseRegions(arr) {
    if (!Array.isArray(arr) || !arr.length) return [];
    let latest = "";
    arr.forEach((r) => { const d = String((r && r.observed_date) || ""); if (d > latest) latest = d; });
    const out = [];
    arr.forEach((r) => {
      if (!r || String(r.observed_date || "") !== latest) return;
      const loc = parseLocation(r.location);
      if (!loc) return;
      const area = num(r.area);
      out.push({
        lat: loc.lat, cmdWest: loc.cmdWest, area: area != null ? area : 0,
        spots: num(r.number_spots) || 0, region: r.region != null ? r.region : null, date: latest,
      });
    });
    out.sort((a, b) => b.area - a.area);
    return out;
  }

  function parseIndices(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    const r = arr[arr.length - 1] || {};
    const ssn = num(r.ssn != null ? r.ssn : r.smoothed_ssn);
    return ssn == null ? null : { ssn, time: r["time-tag"] || r.time_tag || null };
  }

  /* Cloud mask on the CPU: live RGBA vs static day map RGBA (same size). prev = yesterday's live RGBA or null.
     Output RGBA: R = cloud amount, G = 255 valid / 0 none, B = 255 today / 128 yesterday, A = 255. */
  function buildCloudMask(live, base, prev, w, h) {
    const n = w * h;
    const out = new Uint8ClampedArray(n * 4);
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const one = (src, i) => {
      const r = src[i * 4], g = src[i * 4 + 1], b = src[i * 4 + 2];
      if (r + g + b < 12) return -1;
      const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const S = mx > 0 ? (mx - mn) / mx : 0;
      const Lb = (0.2126 * base[i * 4] + 0.7152 * base[i * 4 + 1] + 0.0722 * base[i * 4 + 2]) / 255;
      let c = Math.max(0, Math.min(1, (L - Math.max(1.05 * Lb, 0.12)) / 0.35)) * (1 - ss(0.18, 0.40, S));
      if (L > 0.72 && S < 0.12 && Lb < 0.6) c = Math.max(c, 0.9);
      return c;
    };
    for (let i = 0; i < n; i++) {
      let c = one(live, i), flag = 255;
      if (c < 0 && prev) { c = one(prev, i); flag = 128; }
      const o = i * 4;
      if (c < 0) { out[o] = 0; out[o + 1] = 0; out[o + 2] = 0; out[o + 3] = 255; }
      else { out[o] = Math.round(c * 255); out[o + 1] = 255; out[o + 2] = flag; out[o + 3] = 255; }
    }
    return out;
  }

  function validFraction(rgba, w, h) {
    let v = 0; const n = w * h;
    for (let i = 0; i < n; i++) if (rgba[i * 4] + rgba[i * 4 + 1] + rgba[i * 4 + 2] >= 12) v++;
    return n ? v / n : 0;
  }

  /* ---------------------------------------------------------------- status + fetch core */
  const S = {};     // key -> {state, at, error, meta, failAt}
  const inflight = {};
  const mem = {};   // key -> {at, data}
  function st(key) { return S[key] || (S[key] = { state: "idle", at: 0, error: null, meta: null, failAt: 0 }); }
  function status(key) { const s = st(key); return { state: s.state, at: s.at, error: s.error, meta: s.meta }; }
  const reqCount = {};
  function count(key) { return reqCount[key] || 0; }

  function lsGet(key) { try { const t = global.localStorage && global.localStorage.getItem("skyward_live_" + key); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
  function lsSet(key, obj) { try { global.localStorage && global.localStorage.setItem("skyward_live_" + key, JSON.stringify(obj)); } catch (e) {} }

  function withTimeout(url, opts) {
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    const to = setTimeout(() => { try { ac && ac.abort(); } catch (e) {} }, CFG.timeoutMs);
    return global.fetch(url, Object.assign({ mode: "cors", signal: ac ? ac.signal : undefined, credentials: "omit" }, opts || {}))
      .then((r) => { clearTimeout(to); return r; }, (e) => { clearTimeout(to); throw e; });
  }

  /* Cached lazy JSON: returns parsed summary or throws. keeps stale summary when the network fails. */
  function getJson(key, url, ttl, parse, fallbackUrl, fallbackParse) {
    const s = st(key);
    const now = Date.now();
    const m = mem[key] || lsGet(key);
    if (m && now - m.at < ttl) { mem[key] = m; if (s.state !== "ok") { s.state = "ok"; s.at = m.at; } return Promise.resolve(m.data); }
    if (inflight[key]) return inflight[key];
    if (s.failAt && now - s.failAt < CFG.failBackoffMs) {
      return m ? Promise.resolve(m.data) : Promise.reject(new Error(s.error || "backoff"));
    }
    s.state = "loading";
    reqCount[key] = (reqCount[key] || 0) + 1;
    const run = (u, p) => withTimeout(u).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then((j) => { const d = p(j); if (d == null || (Array.isArray(d) && !d.length && p !== parseRegions)) throw new Error("bad payload"); return d; });
    const p = run(url, parse).catch((e) => {
      if (fallbackUrl) return run(fallbackUrl, fallbackParse || parse);
      throw e;
    }).then((d) => {
      s.state = "ok"; s.at = Date.now(); s.error = null; s.failAt = 0;
      mem[key] = { at: s.at, data: d };
      if (!(d && d.data instanceof Uint8Array)) lsSet(key, mem[key]);
      delete inflight[key];
      return d;
    }, (e) => {
      s.failAt = Date.now(); s.error = String((e && e.message) || e);
      s.state = m ? "stale" : "error";
      delete inflight[key];
      if (m) { mem[key] = m; return m.data; }
      throw e;
    });
    inflight[key] = p;
    return p;
  }

  /* ---------------------------------------------------------------- Cache API for large payloads */
  async function cacheGetBlob(url, ttl) {
    try {
      if (!global.caches) return null;
      const c = await global.caches.open("skyward-live-v1");
      const r = await c.match(url);
      if (!r) return null;
      const d = Date.parse(r.headers.get("x-cached-at") || "");
      if (ttl != null && (!Number.isFinite(d) || Date.now() - d > ttl)) return null;
      return await r.blob();
    } catch (e) { return null; }
  }
  async function cachePutBlob(url, blob) {
    try {
      if (!global.caches) return;
      const c = await global.caches.open("skyward-live-v1");
      await c.put(url, new Response(blob, { headers: { "x-cached-at": new Date().toISOString(), "content-type": blob.type || "application/octet-stream" } }));
    } catch (e) {}
  }

  async function fetchBlob(key, url, ttl, wantType) {
    const hit = await cacheGetBlob(url, ttl);
    if (hit) return hit;
    reqCount[key] = (reqCount[key] || 0) + 1;
    const r = await withTimeout(url);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const ct = (r.headers.get("content-type") || "").toLowerCase();
    if (wantType && ct && ct.indexOf(wantType) < 0) throw new Error("content-type " + ct);
    const b = await r.blob();
    if (!b.size) throw new Error("empty");
    cachePutBlob(url, b);
    return b;
  }

  function blobToImageData(blob, w, h) {
    const draw = (src) => {
      const cv = global.document.createElement("canvas");
      cv.width = w; cv.height = h;
      const cx = cv.getContext("2d", { willReadFrequently: true });
      cx.drawImage(src, 0, 0, w, h);
      return cx.getImageData(0, 0, w, h).data;
    };
    if (global.createImageBitmap) {
      return global.createImageBitmap(blob).then((bm) => { const d = draw(bm); try { bm.close(); } catch (e) {} return d; });
    }
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(blob);
      const im = new Image();
      im.onload = () => { try { res(draw(im)); } catch (e) { rej(e); } URL.revokeObjectURL(url); };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("image decode")); };
      im.src = url;
    });
  }

  /* ---------------------------------------------------------------- Earth clouds (GIBS) */
  const clouds = { date: null, layer: null, validFrac: 0, mask: null, w: 0, h: 0, canvas: null, timer: null, lastStart: 0, pending: null, base: null };
  const ymd = (d) => d.toISOString().slice(0, 10);
  function cloudDate(simMs) {
    const lo = Date.parse(CFG.minCloudDate + "T00:00:00Z");
    const today = Date.parse(ymd(new Date()) + "T00:00:00Z");
    const d = Math.max(lo, Math.min(today, Date.UTC(new Date(simMs).getUTCFullYear(), new Date(simMs).getUTCMonth(), new Date(simMs).getUTCDate())));
    return ymd(new Date(d));
  }
  function gibsUrl(layer, date, w, h) {
    return CFG.gibs + "?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=" + layer + "&STYLES=&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=" + w + "&HEIGHT=" + h +
      "&FORMAT=image/jpeg&TIME=" + date;
  }

  async function loadClouds(date, coarse, onUpdate) {
    const s = st("clouds");
    const W = coarse ? 1024 : 2048, H = W / 2;
    s.state = "loading";
    clouds.lastStart = Date.now();
    try {
      if (!clouds.base || clouds.base.w !== W) {
        const bb = await fetchBlob("clouds_base", CFG.baseUrl, null, "image");
        clouds.base = { w: W, data: await blobToImageData(bb, W, H) };
      }
      const today = ymd(new Date());
      const ttl = date === today ? CFG.ttl.cloudsToday : null;
      let live = null, usedLayer = null, vf = 0;
      for (let i = 0; i < CFG.layers.length; i++) {
        const L = CFG.layers[i];
        try {
          const blob = await fetchBlob("clouds", gibsUrl(L.id, date, W, H), ttl, "image");
          const d = await blobToImageData(blob, W, H);
          const f = validFraction(d, W, H);
          if (f > 0.35) { live = d; usedLayer = L; vf = f; break; }
        } catch (e) { /* try next layer */ }
      }
      if (!live) throw new Error("no valid GIBS layer");
      let prev = null;
      try {
        const d1 = ymd(new Date(Date.parse(date + "T00:00:00Z") - 86400e3));
        if (d1 >= CFG.minCloudDate) {
          const pb = await fetchBlob("clouds", gibsUrl(usedLayer.id, d1, W, H), null, "image");
          prev = await blobToImageData(pb, W, H);
        }
      } catch (e) { prev = null; }
      const mask = buildCloudMask(live, clouds.base.data, prev, W, H);
      const cv = global.document.createElement("canvas");
      cv.width = W; cv.height = H;
      const cx = cv.getContext("2d");
      cx.putImageData(new global.ImageData(mask, W, H), 0, 0);
      Object.assign(clouds, { date, layer: usedLayer, validFrac: vf, mask, w: W, h: H, canvas: cv });
      s.state = "ok"; s.at = Date.now(); s.error = null; s.failAt = 0; s.meta = { date, layer: usedLayer.label, validFrac: vf };
      onUpdate && onUpdate("clouds", { canvas: cv, date, layer: usedLayer.label, validFrac: vf });
    } catch (e) {
      s.failAt = Date.now(); s.error = String((e && e.message) || e);
      s.state = clouds.canvas ? "stale" : "error";
      onUpdate && onUpdate("clouds", null, s.error);
    }
  }

  function ensureClouds(opts) {
    const o = opts || {};
    const s = st("clouds");
    const date = cloudDate(o.simMs != null ? o.simMs : Date.now());
    if (clouds.date === date && s.state === "ok") return;
    if (s.state === "loading" && clouds.pending === date) return;
    const now = Date.now();
    if (s.failAt && now - s.failAt < CFG.failBackoffMs) return;
    const run = () => { clouds.timer = null; clouds.pending = date; loadClouds(date, !!o.coarse, o.onUpdate).then(() => { clouds.pending = null; }); };
    if (clouds.timer) { clearTimeout(clouds.timer); clouds.timer = null; }
    if (!clouds.date) { s.state = "loading"; run(); return; }
    // date change while time-travelling: debounce 3 s and keep >= 30 s between images
    const wait = Math.max(3000, clouds.lastStart + 30000 - now);
    clouds.timer = setTimeout(run, wait);
  }

  function sampleCloud(lat, lon) {
    if (!clouds.mask) return null;
    const x = Math.max(0, Math.min(clouds.w - 1, Math.floor(((lon + 180) / 360) * clouds.w)));
    const y = Math.max(0, Math.min(clouds.h - 1, Math.floor(((90 - lat) / 180) * clouds.h)));
    const o = (y * clouds.w + x) * 4;
    return { r: clouds.mask[o], valid: clouds.mask[o + 1] ? 1 : 0, today: clouds.mask[o + 2] === 255 ? 1 : 0 };
  }

  /* ---------------------------------------------------------------- Earth aurora + Kp (SWPC) */
  function ensureAurora(opts) {
    const o = opts || {};
    const base = CFG.swpc;
    const pOv = getJson("ovation", base + "/json/ovation_aurora_latest.json", CFG.ttl.ovation, parseOvation).catch(() => null);
    const pKp = getJson("kp", base + "/json/planetary_k_index_1m.json", CFG.ttl.kp, parseKp1m, base + "/products/noaa-planetary-k-index.json", parseKp3h).catch(() => null);
    return Promise.all([pOv, pKp]).then(([grid, kp]) => {
      const okAny = !!(grid || kp);
      if (okAny) o.onUpdate && o.onUpdate("aurora", { grid, kp: kp ? kp.kp : null, kpTime: kp ? kp.time : null, obsTime: grid ? grid.obsTime : null });
      else o.onUpdate && o.onUpdate("aurora", null, (status("ovation").error || status("kp").error || "failed"));
      return okAny;
    });
  }

  function ensureEarth(opts) {
    const o = opts || {};
    if (o.clouds !== false) ensureClouds(o);
    if (o.aurora) ensureAurora(o);
  }

  /* ---------------------------------------------------------------- Sun (SWPC) */
  const sunState = { flux: null, fluxTime: null, regions: [], ssn: null };
  function ensureSun(opts) {
    const o = opts || {};
    const base = CFG.swpc;
    const pX = getJson("xray", base + "/json/goes/primary/xrays-6-hour.json", CFG.ttl.xray, parseXray).catch(() => null);
    const pR = getJson("regions", base + "/json/solar_regions.json", CFG.ttl.regions, parseRegions).catch(() => null);
    const pI = getJson("indices", base + "/json/solar-cycle/observed-solar-cycle-indices.json", CFG.ttl.indices, parseIndices).catch(() => null);
    return Promise.all([pX, pR, pI]).then(([x, r, ix]) => {
      if (x) { sunState.flux = x.flux; sunState.fluxTime = x.time; }
      if (r) sunState.regions = r;
      if (ix) sunState.ssn = ix.ssn;
      const okAny = !!(x || r);
      if (okAny) o.onUpdate && o.onUpdate("sun", { flux: sunState.flux, fluxTime: sunState.fluxTime, regions: sunState.regions, ssn: sunState.ssn });
      else o.onUpdate && o.onUpdate("sun", null, status("xray").error || status("regions").error || "failed");
      return okAny;
    });
  }

  /* worst status across keys: error > loading > stale > ok > idle */
  function groupStatus(keys) {
    const order = ["error", "loading", "stale", "ok", "idle"];
    let best = "idle", at = 0, error = null;
    keys.forEach((k) => {
      const s = status(k);
      if (order.indexOf(s.state) < order.indexOf(best)) best = s.state;
      if (s.at > at) at = s.at;
      if (s.state === "error" && !error) error = s.error;
    });
    // an "ok" group with some failed members is still ok (partial data); only all-failed is an error
    const states = keys.map((k) => status(k).state);
    if (states.some((x) => x === "ok" || x === "stale")) best = states.some((x) => x === "loading") ? "loading" : (states.every((x) => x === "ok") ? "ok" : "stale");
    if (states.every((x) => x === "error")) best = "error";
    return { state: best, at, error };
  }

  const api = {
    CFG, status, count, groupStatus,
    parseOvation, parseKp1m, parseKp3h, parseXray, flareClass, parseLocation, parseRegions, parseIndices,
    buildCloudMask, validFraction, cloudDate, gibsUrl,
    ensureEarth, ensureClouds, ensureAurora, ensureSun, sampleCloud, sunState,
    cloudInfo: () => ({ date: clouds.date, layer: clouds.layer && clouds.layer.label, validFrac: clouds.validFrac, w: clouds.w, h: clouds.h }),
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyLiveData = api;
})(typeof window !== "undefined" ? window : globalThis);
