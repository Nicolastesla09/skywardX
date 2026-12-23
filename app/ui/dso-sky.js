/* The deep-sky photographs on the 2D dome and globe (SKY-129): each picture at its true place, size and angle. The
   turn and any mirroring come from the host's own projection: the picture centre and two points 0.05 degrees north and
   east of it are projected and give the drawing matrix.

   const sky = SkyDsoSky.create(options);
   const hits = sky.draw(ctx, view);   // [{ id, x, y, r, w }] of the pictures drawn, for taps and for skipping symbols
   sky.dispose();

   view: { project(ra, dec) -> {x, y} | null (null = not visible: behind, below the horizon), width, height,
           moving (true while the view is dragged or time is playing: only what is already decoded is drawn, -s or -m
           first, at most 12 pictures, largest first; the host keeps its symbol for the rest),
           opacity (0..1, sky brightness / daylight), centre: [ra, dec] and radius (degrees) to skip far objects early }
   options: items (SkyDsoPhotos.items), url(id, size), load(url, done) -> image, lowTier, onLoad() (ask for a redraw),
            remoteBase (for -l), caps { s, m, l }.

   Below 14 px a picture is not drawn (the host keeps its symbol); 14-28 px -s fades in; above 60 px -m; above 400 px
   -l. Items with sky:false are never drawn. No credit line here: the Sources page covers the 2D sky.
   Pure parts are in api.math. */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const STEP = 0.05; // degrees to the two auxiliary points
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ORDER = ["s", "m", "l"];
  const MOVING_MAX = 12;

  // Canvas matrix [a,b,c,d,e,f] from image pixels (north up, east left, imgW x imgH, fw x fh arcmin) to the screen.
  function matrix(p0, pN, pE, step, fw, fh, imgW, imgH) {
    const kx = fw / 60 / imgW / step, ky = fh / 60 / imgH / step; // degrees per image pixel, over the step
    const a = -(pE.x - p0.x) * kx, b = -(pE.y - p0.y) * kx; // one image pixel to the right = west
    const c = -(pN.x - p0.x) * ky, d = -(pN.y - p0.y) * ky; // one image pixel down = south
    return [a, b, c, d, p0.x - (a * imgW + c * imgH) / 2, p0.y - (b * imgW + d * imgH) / 2];
  }

  function level(width) {
    if (width < 14) return { size: null, alpha: 0 };
    return { size: width > 400 ? "l" : width > 60 ? "m" : "s", alpha: width < 28 ? Math.max(0.01, smooth(14, 28, width)) : 1 };
  }

  // list = [{ id, W }] -> Map id -> size: the widest pictures get the larger files, never more than the cache holds.
  function assign(list, caps) {
    const used = { m: 0, l: 0 }, out = new Map();
    for (const o of [...list].sort((p, q) => q.W - p.W)) {
      let size = level(o.W).size;
      if (size === "l" && used.l >= caps.l) size = "m";
      if (size === "m" && used.m >= caps.m) size = "s";
      if (size === "l") used.l++;
      if (size === "m") used.m++;
      if (size) out.set(o.id, size);
    }
    return out;
  }

  function lru(cap, release) {
    const map = new Map();
    const free = (v) => { if (release) release(v); };
    return {
      get(k) {
        const v = map.get(k);
        if (v !== undefined) { map.delete(k); map.set(k, v); }
        return v;
      },
      peek: (k) => map.get(k),
      set(k, v) {
        if (map.has(k)) map.delete(k);
        map.set(k, v);
        while (map.size > cap) { const first = map.keys().next().value, old = map.get(first); map.delete(first); free(old); }
      },
      clear() { for (const v of map.values()) free(v); map.clear(); },
      get size() { return map.size; },
    };
  }

  const ready = (img) => !!img && img.complete !== false && img.width > 0;

  function create(options) {
    const opt = options || {};
    const photos = global.SkyDsoPhotos;
    const items = (opt.items || (photos ? photos.items : [])).filter((i) => i.sky);
    const base = opt.url || ((id, s) => photos.url(id, s));
    const url = (id, s) => (s === "l" && opt.remoteBase ? opt.remoteBase + id + "-l.webp" : base(id, s));
    const caps = Object.assign(opt.lowTier ? { s: 72, m: 6, l: 0 } : { s: 72, m: 12, l: 3 }, opt.caps);
    const load = opt.load || ((src, done) => {
      const img = new global.Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = done;
      img.src = src;
      return img;
    });
    const release = (img) => { if (img && img.complete === false) { img.onload = null; img.src = ""; } };
    const cache = { s: lru(caps.s, release), m: lru(caps.m, release), l: lru(Math.max(1, caps.l), release) };
    let loading = 0;

    function fetch(id, size) {
      let img = cache[size].get(id);
      if (img === undefined) {
        if (loading >= 4) return null; // a few at a time: a cheap phone decodes slowly
        loading++;
        let settled = false;
        const done = () => { if (!settled) { settled = true; loading--; if (opt.onLoad) opt.onLoad(); } };
        img = load(url(id, size), done);
        if (ready(img)) done();
        else if (img && img.addEventListener) img.addEventListener("error", done);
        cache[size].set(id, img);
      }
      return img;
    }

    // The wanted file, or whatever smaller or larger one of the same object is already decoded.
    function best(id, size) {
      const want = fetch(id, size);
      if (ready(want)) return want;
      for (const s of size === "l" ? ["m", "s"] : size === "m" ? ["s", "l"] : ["m", "l"]) {
        const img = cache[s].peek(id);
        if (ready(img)) return img;
      }
      return null;
    }

    // While the view moves: no new decode. The big -l file only when nothing lighter of that object is in the cache.
    function cached(id) {
      for (const s of ["m", "s", "l"]) {
        const img = cache[s].get(id);
        if (ready(img)) return img;
      }
      return null;
    }

    function draw(ctx, view) {
      const seen = [];
      const W = view.width, H = view.height;
      const c = view.centre;
      const cd = c ? [Math.cos(c[1] * DEG) * Math.cos(c[0] * DEG), Math.cos(c[1] * DEG) * Math.sin(c[0] * DEG), Math.sin(c[1] * DEG)] : null;
      for (const it of items) {
        const half = Math.hypot(it.fw, it.fh) / 120; // degrees from centre to corner
        if (cd) {
          const d = Math.cos(it.dec * DEG);
          const dot = d * Math.cos(it.ra * DEG) * cd[0] + d * Math.sin(it.ra * DEG) * cd[1] + Math.sin(it.dec * DEG) * cd[2];
          if (dot < Math.cos(Math.min(180, view.radius + half) * DEG)) continue;
        }
        const p0 = view.project(it.ra, it.dec);
        if (!p0) continue;
        const north = it.dec + STEP > 90 ? -STEP : STEP;
        const pn = view.project(it.ra, it.dec + north);
        const pe = view.project(it.ra + STEP / Math.max(0.02, Math.cos(it.dec * DEG)), it.dec);
        if (!pn || !pe) continue;
        const x0 = p0.x, y0 = p0.y;
        const pN = north > 0 ? pn : { x: 2 * x0 - pn.x, y: 2 * y0 - pn.y };
        const kN = Math.hypot(pN.x - x0, pN.y - y0) / STEP, kE = Math.hypot(pe.x - x0, pe.y - y0) / STEP;
        const width = Math.max((it.fw / 60) * kE, (it.fh / 60) * kN);
        if (width < 14 || !Number.isFinite(width)) continue;
        const reach = width * 0.75;
        if (x0 < -reach || x0 > W + reach || y0 < -reach || y0 > H + reach) continue;
        seen.push({ id: it.id, it, W: width, x: x0, y: y0, pN, pE: { x: pe.x, y: pe.y } });
      }
      const sizes = assign(seen, caps);
      seen.sort((a, b) => b.W - a.W); // largest first: small objects end up on top of large ones
      const hits = [];
      const opacity = view.opacity == null ? 1 : view.opacity;
      for (const o of seen) {
        if (view.moving && hits.length >= MOVING_MAX) break;
        const size = sizes.get(o.id);
        const img = size && (view.moving ? cached(o.id) : best(o.id, size));
        if (!img) continue;
        // Small pictures sit quietly in the Milky Way; they reach full strength as they are approached.
        const alpha = opacity * level(o.W).alpha * (0.7 + 0.3 * smooth(30, 260, o.W));
        if (alpha <= 0.005) continue;
        const m = matrix(o, o.pN, o.pE, STEP, o.it.fw, o.it.fh, img.width, img.height);
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
        ctx.drawImage(img, 0, 0);
        ctx.restore();
        hits.push({ id: o.id, x: o.x, y: o.y, r: Math.max(22, Math.min(o.W / 2, 80)), w: o.W, alpha });
      }
      return hits;
    }

    function dispose() {
      for (const s of ORDER) cache[s].clear();
      loading = 0;
    }

    return { draw, dispose, stats: () => ({ s: cache.s.size, m: cache.m.size, l: cache.l.size, loading }) };
  }

  const api = { create, math: { matrix, level, assign, lru, STEP } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyDsoSky = api;
})(typeof window !== "undefined" ? window : globalThis);
