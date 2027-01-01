/* The deep-sky object in Du hành and Soi 3D (SKY-127, SKY-128): the real photograph on a surface with depth, plus
   light particles sampled from the same photograph. Seen from Earth's direction both fall exactly on the picture; the
   depth is illustrative and is built from the object's catalogue shape (see assets/dso/manifest.js "depth").

   const view = SkyDsoRender.create(THREE, group, options);
   const info = view.show(obj);                 // obj = { id, sub, hubble, majAx, minAx, pa }
   const state = view.update(seconds, camDir);  // camDir: from the object to the camera, in the group's own axes
   camDir = view.settle(camDir, dt);            // when no finger is down: springs back inside info.maxAngle
   view.dispose();

   How far an object can be turned depends on its kind (discs 45 degrees, globular clusters freely, the rest 28). Up
   to that angle the whole photograph stays at full strength on its depth surface; particles are a light addition.

   Axes of the group: seen from Earth the camera is on +z, north is +y, east is -x. The longer side of the picture is
   2 * options.radius units. A camDir longer than 1.5 radii is also taken as the camera distance.
   options: radius (1), base ("./assets/dso/"), remoteBase (where -l comes from; default base),
   lowTier, reducedMotion, photos (window.SkyDsoPhotos), morph (window.DsoMorph).

   Pure parts are in api.math. Needs THREE r149 (WebGL2) only in create(). */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const DISTANCE = 4; // camera distance assumed when camDir is a unit vector
  const RELIEF = 0.3; // 15% of the width (the picture is 2 units wide)
  const TAN_MAX = 2; // deeper than this, the correction for the camera's perspective bends the disc out of shape
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function rng(str) {
    let a = 2166136261;
    for (const c of String(str)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = (R) => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R());

  /* ---------- depth maths ---------- */
  function geometry(item) {
    // A few card-only pictures have no sky scale (fw null): then only the shape of the frame is known.
    const fw = item.fw || item.w, fh = item.fh || item.h, m = item.fw ? item.morph : null;
    const S = Math.max(fw, fh) / 2, hw = fw / 2 / S, hh = fh / 2 / S;
    // Neighbours in the same picture (M32 and M110 with M31) as [x, y, radius] in scene units, x = west.
    const companions = (item.companions || []).map(([ra, dec, arcmin]) =>
      [(-(ra - item.ra) * Math.cos(dec * DEG) * 60) / S, ((dec - item.dec) * 60) / S, arcmin / S]);
    if (m && m.maj) {
      const min = m.min || m.maj;
      return { hw, hh, a: m.maj / 2 / S, b: min / 2 / S, pa: m.pa == null || !m.min ? 0 : m.pa, q: min / m.maj, companions };
    }
    const r = 0.8 * Math.min(hw, hh);
    return { hw, hh, a: r, b: r, pa: 0, q: 1, companions };
  }

  function tanIncl(q) {
    const cos2 = Math.min(1, Math.max(0, (q * q - 0.04) / 0.96));
    return cos2 > 0 ? Math.min(TAN_MAX, Math.sqrt(1 / cos2 - 1)) : TAN_MAX;
  }

  // Position of a point of the picture (x = west, y = north) along the catalogue's axes.
  function axes(g, x, y) {
    const s = Math.sin(g.pa * DEG), c = Math.cos(g.pa * DEG);
    return [-x * s + y * c, x * c + y * s]; // along the major axis, along the minor axis
  }

  // Depth toward the observer of the picture point (x, y). lum (0..1, smoothed) is used by "relief" only.
  // "shell" returns z (near side) and back (far side, null outside the sphere).
  function depth(kind, g, x, y, lum) {
    if (kind === "disc") {
      // Outside the catalogue ellipse the picture holds sky: it stays in the picture plane.
      const plane = (px, py) => {
        const [major, minor] = axes(g, px, py);
        return minor * tanIncl(g.q) * (1 - smooth(0.85, 1.25, Math.hypot(major / g.a, minor / g.b)));
      };
      let z = plane(x, y);
      // A neighbour beside the disc (M110) takes one depth over its whole area, so turning does not smear it.
      // One lying on the disc (M32) stays on it: a depth of its own would cut a ring into the arms.
      for (const [cx, cy, cr] of g.companions || []) {
        const d = Math.hypot(x - cx, y - cy) / cr;
        if (d >= 1.4) continue;
        const [major, minor] = axes(g, cx, cy);
        const k = (1 - smooth(0.8, 1.4, d)) * smooth(0.6, 1, Math.hypot(major / g.a, minor / g.b));
        z = z * (1 - k) + plane(cx, cy) * k;
      }
      return { z };
    }
    if (kind === "shell") {
      const [major, minor] = axes(g, x, y);
      const r = Math.hypot(major / g.a, minor / g.b);
      if (r >= 1) return { z: 0, back: null };
      const z = ((g.a + g.b) / 2) * Math.sqrt(1 - r * r);
      return { z, back: -z };
    }
    if (kind === "relief") return { z: RELIEF * (Math.min(1, Math.max(0, lum)) - 0.4) };
    return { z: 0 };
  }

  // Moving a point along its sight line from the camera at (0,0,D) keeps it on the picture as seen from Earth.
  function onRay(x, y, z, D) {
    const s = (D - z) / D;
    return [x * s, y * s, z];
  }

  // Degrees the view may leave Earth's direction. kind: the manifest's depth, or the morphology kind without a photo.
  const LIMIT = { disc: 45, spiral: 45, lenticular: 45, edge: 45, ball: 180, gc: 180, oc: 180, stars: 180 };
  const limitOf = (kind) => LIMIT[kind] || 28;

  // A disc turned toward its own plane becomes a line. From the camera direction (vx, vy: unit, x = west) a
  // photographed disc may turn 45 degrees, or less: until it is seen 80 degrees from face-on.
  function discLimit(vx, vy, g) {
    const tan = tanIncl(g.q), s = Math.sin(g.pa * DEG), c = Math.cos(g.pa * DEG);
    const norm = Math.hypot(1, tan), cap = Math.max(80, Math.atan(tan) / DEG);
    let best = 0;
    for (let t = 0; t <= 45; t += 0.5) {
      const dot = (Math.cos(t * DEG) - Math.sin(t * DEG) * tan * (vx * c + vy * s)) / norm;
      if (Math.acos(Math.min(1, Math.max(-1, dot))) / DEG > cap) break;
      best = t;
    }
    return best;
  }

  // No hard stop: the turn follows the finger up to 6 degrees short of the limit, then eases toward it.
  function softAngle(deg, limit) {
    const soft = Math.min(6, limit / 2), free = limit - soft;
    return limit >= 180 || deg <= free ? deg : free + soft * Math.tanh((deg - free) / (soft || 1));
  }

  // After the finger lifts, the camera eases back to the limit.
  const spring = (deg, limit, dt) => (deg <= limit ? deg : limit + (deg - limit) * Math.exp(-6 * dt));

  /* ---------- particles ---------- */
  function emptySamples(n) {
    return { n, u: new Float32Array(n), v: new Float32Array(n), rgb: new Uint8Array(n * 3), size: new Uint8Array(n) };
  }

  // assets/dso/<id>.pts.bin: int16 u (right = west), int16 v (up = north), uint8 r, g, b, size.
  function parsePts(buffer) {
    const d = new DataView(buffer), out = emptySamples(Math.floor(buffer.byteLength / 8));
    for (let i = 0; i < out.n; i++) {
      out.u[i] = d.getInt16(i * 8, true) / 32767;
      out.v[i] = d.getInt16(i * 8 + 2, true) / 32767;
      for (let c = 0; c < 3; c++) out.rgb[i * 3 + c] = d.getUint8(i * 8 + 4 + c);
      out.size[i] = d.getUint8(i * 8 + 7);
    }
    return out;
  }

  // The same samples taken from a decoded picture (RGBA, straight alpha): used offline and on weak devices.
  function sampleImage(data, w, h, n, seed) {
    const cum = new Float64Array(w * h), lum = new Float32Array(w * h);
    let total = 0;
    for (let i = 0; i < w * h; i++) {
      lum[i] = ((0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) * data[i * 4 + 3]) / 255;
      total += lum[i];
      cum[i] = total;
    }
    if (!total) return emptySamples(0);
    const R = rng(seed), out = emptySamples(n);
    for (let s = 0; s < n; s++) {
      const t = R() * total;
      let lo = 0, hi = w * h - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] > t) hi = mid; else lo = mid + 1; }
      out.u[s] = (((lo % w) + R()) / w) * 2 - 1;
      out.v[s] = 1 - ((Math.floor(lo / w) + R()) / h) * 2;
      for (let c = 0; c < 3; c++) out.rgb[s * 3 + c] = data[lo * 4 + c];
      out.size[s] = Math.max(1, Math.round(lum[lo]));
    }
    return out;
  }

  // 3D positions for the samples. lumAt(u, v) is the smoothed brightness of the picture.
  function placeSamples(samples, kind, g, seed, lumAt) {
    const R = rng(seed + "z"), pos = new Float32Array(samples.n * 3);
    let core = 0;
    if (kind === "ball") core = Array.from({ length: samples.n }, (_, i) => Math.hypot(samples.u[i] * g.hw, samples.v[i] * g.hh)).sort((p, q) => p - q)[samples.n >> 1] || 0.1;
    for (let i = 0; i < samples.n; i++) {
      const x = samples.u[i] * g.hw, y = samples.v[i] * g.hh;
      const lum = kind === "relief" ? lumAt(samples.u[i], samples.v[i]) : 0;
      const d = depth(kind, g, x, y, lum);
      let z = d.z;
      if (kind === "disc") z += gauss(R) * 0.04 * g.a;
      else if (kind === "relief") z += gauss(R) * 0.07;
      else if (kind === "shell") { const [major, minor] = axes(g, x, y), rim = smooth(0.4, 0.9, Math.hypot(major / g.a, minor / g.b));
        z = (d.back === null ? 0 : (R() < 0.6 ? d.z : d.back) * 0.65 * (1 - rim)) + gauss(R) * 0.1 * g.a; }
      else if (kind === "ellipsoid") {
        const [major, minor] = axes(g, x, y), r2 = (major / g.a) ** 2 + (minor / g.b) ** 2;
        z = gauss(R) * ((g.a + g.b) / 2) * 0.42 * Math.sqrt(Math.max(0.08, 1 - r2));
      } else if (kind === "ball") {
        // A round cluster of Plummer shape: the depth of a star at projected radius rho, for core radius a (the median
        // projected radius of the samples, so the depth comes from the picture).
        const v = Math.cos((Math.acos(1 - 2 * (0.01 + 0.98 * R())) + 4 * Math.PI) / 3) * 2;
        z = Math.max(-1, Math.min(1, (Math.hypot(core, x, y) * v) / Math.sqrt(Math.max(1e-6, 1 - v * v))));
      }
      pos.set([x, y, z], i * 3);
    }
    return pos;
  }

  /* ---------- volume (SKY-155): the photograph rebuilt as a cloud of soft light in real 3D ----------
     Seen from far away the photograph is shown unchanged. Coming closer it fades out and this cloud fades in: splats
     at three scales sampled from the same picture (colour and brightness calibrated so that, seen from Earth's side,
     they add up to the picture), dark dust where a lane cuts a bright region, and the picture's point stars. The depth
     is an illustration: coherent turbulence on the catalogue shape (disc, shell, ball, cloud), never invented bodies. */
  function hash2(i, j, s) {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  }
  function fbm(x, y, s) {
    let t = 0, amp = 0.5, f = 1;
    for (let o = 0; o < 4; o++) { t += amp * vnoise(x * f + 17.3 * o, y * f - 9.1 * o, s + o); f *= 2.03; amp *= 0.5; }
    return t / 0.9375;
  }
  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) { s += src[y * w + k]; n++; }
      tmp[y * w + x] = s / n;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) { s += tmp[k * w + x]; n++; }
      out[y * w + x] = s / n;
    }
    return out;
  }
  // Most light sits at mid scales; the fine tier is still broad enough (radius >= 0.015) to read as gas, not sand.
  const VOL_TIERS = [ // share of the light, splat radius range (scene units, picture half-side = 1), share of splats, weight power, thickness
    { f: 0.3, s0: 0.06, s1: 0.12, frac: 0.18, pw: 0.55, thick: 0.9 },
    { f: 0.5, s0: 0.028, s1: 0.06, frac: 0.44, pw: 0.8, thick: 0.6 },
    { f: 0.2, s0: 0.015, s1: 0.025, frac: 0.38, pw: 1.05, thick: 0.4 },
  ];
  // Integral of the gas kernel (exp(-3 r^2) - 0.05) / 0.95 over the unit splat disc (r in splat radii).
  const FOOT = ((Math.PI / 3) * (1 - Math.exp(-3)) - 0.05 * Math.PI) / 0.95;
  const PEAK = 0.45; // brightest channel a single gas splat may carry at its centre; brighter ones grow instead
  const S_MAX = 0.12; // largest splat radius (picture half-side = 1)

  // Depth of a volume point: catalogue shape + coherent turbulence. b: smoothed brightness 0..1, th: tier thickness.
  function volumeZ(kind, g, x, y, b, th, R, si) {
    const E = Math.max(g.a, g.b, 0.3), warp = fbm(x * 1.7 + 3.1, y * 1.7 - 1.3, si), fine = fbm(x * 6.3, y * 6.3, si + 11);
    const [major, minor] = axes(g, x, y), rr = Math.hypot(major / g.a, minor / g.b);
    if (kind === "disc") {
      const bulge = Math.exp(-((rr / 0.22) ** 2));
      return depth("disc", g, x, y, 0).z + (gauss(R) * (0.03 + 0.22 * bulge) * th + 0.025 * warp) * g.a;
    }
    if (kind === "ball") {
      const v = Math.cos((Math.acos(1 - 2 * (0.01 + 0.98 * R())) + 4 * Math.PI) / 3) * 2, core = 0.25 * g.a;
      return Math.max(-1, Math.min(1, (Math.hypot(core, x, y) * v) / Math.sqrt(Math.max(1e-6, 1 - v * v))));
    }
    if (kind === "ellipsoid") return gauss(R) * ((g.a + g.b) / 2) * 0.42 * Math.sqrt(Math.max(0.08, 1 - rr * rr)) + 0.05 * warp * E;
    if (kind === "shell" && rr < 1.1) {
      const zs = ((g.a + g.b) / 2) * Math.sqrt(Math.max(0, 1 - Math.min(1, rr) ** 2));
      return (R() < 0.55 ? zs : -zs) * (0.85 + 0.15 * fine) + gauss(R) * 0.06 * E * th + 0.08 * warp * E;
    }
    // Clouds (relief, flat, emission, reflection): a thick warped sheet; brighter gas is thicker and stands forward.
    // Most of the depth is coherent (filaments stay connected when seen from the side); a little scatter gives body.
    return E * (0.5 * warp + 0.16 * fine + gauss(R) * 0.12 * th * (0.35 + 0.65 * b)) + RELIEF * (b - 0.4);
  }

  // data: RGBA (straight alpha) of the picture, w x h (already reduced). o: { kind, g, n, stars, seed }.
  function buildVolume(data, w, h, o) {
    const P = w * h, g = o.g, kind = o.kind === "flat" || o.kind === "relief" ? "cloud" : o.kind;
    const col = new Float32Array(P * 3), lum = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      const a = data[i * 4 + 3] / 255;
      for (let c = 0; c < 3; c++) col[i * 3 + c] = (data[i * 4 + c] / 255) * a;
      lum[i] = 0.3 * col[i * 3] + 0.59 * col[i * 3 + 1] + 0.11 * col[i * 3 + 2];
    }
    const sorted = Float32Array.from(lum).sort();
    const bg = sorted[Math.floor(P * 0.18)] * 0.9, top = Math.max(0.02, sorted[Math.floor(P * 0.995)] - bg);
    // The dark sky of the picture is not gas: its level is taken off.
    const gas = new Float32Array(P * 3), gl = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      for (let c = 0; c < 3; c++) gas[i * 3 + c] = Math.max(0, col[i * 3 + c] - bg);
      gl[i] = Math.max(0, lum[i] - bg);
    }
    const blur = boxBlur(boxBlur(gl, w, h, Math.max(1, Math.round(w / 48))), w, h, Math.max(1, Math.round(w / 48)));
    const R = rng(o.seed + "v"), si = (hash2(o.seed.length, P, 7) * 1e6) | 0;
    const Apx = (4 * g.hw * g.hh) / P, N = Math.max(0, o.n | 0), Nd = Math.round(N * 0.1);
    const pos = new Float32Array(N * 3), rgb = new Float32Array(N * 3), alpha = new Float32Array(N), size = new Float32Array(N);
    let k = 0;
    const pick = (weights) => {
      const cum = new Float64Array(P);
      let W = 0;
      for (let i = 0; i < P; i++) { W += weights[i]; cum[i] = W; }
      return { W, at: () => { const t = R() * W; let lo = 0, hi = P - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] > t) hi = m; else lo = m + 1; } return lo; } };
    };
    const place = (i, S, th) => {
      const x = ((((i % w) + R()) / w) * 2 - 1) * g.hw + gauss(R) * S * 0.25;
      const y = (1 - ((Math.floor(i / w) + R()) / h) * 2) * g.hh + gauss(R) * S * 0.25;
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = volumeZ(kind, g, x, y, Math.min(1, blur[i] / top), th, R, si);
    };
    const Ng = N - Nd, E = Math.max(g.hw, g.hh);
    // Fewer splats (weak devices): each covers more, so the gas stays continuous instead of breaking into specks.
    const grow = Math.min(2.2, Math.sqrt(Math.max(1, (o.nRef || N) / Math.max(1, N))));
    for (const t of VOL_TIERS) {
      const Nt = Math.round(Ng * t.frac), wts = new Float32Array(P);
      for (let i = 0; i < P; i++) wts[i] = gl[i] > 1e-4 ? (gl[i] / top) ** t.pw : 0;
      const s = pick(wts);
      if (!s.W) continue;
      for (let j = 0; j < Nt && k < N - Nd; j++, k++) {
        const i = s.at();
        let S = Math.min(S_MAX, (t.s0 + (t.s1 - t.s0) * R()) * grow) * E;
        // The light this splat carries (fixed), spread over its footprint.
        const L = (t.f * s.W * Apx) / (Nt * Math.max(1e-6, wts[i]) * FOOT);
        let m = 0;
        for (let c = 0; c < 3; c++) m = Math.max(m, gas[i * 3 + c]);
        // Too hot at its centre: widen it (same light, lower peak) up to the largest size, then cap.
        if ((m * L) / (S * S) > PEAK) S = Math.min(S_MAX * E, Math.sqrt((m * L) / PEAK));
        const gain = L / (S * S), l = gl[i];
        let e = 0;
        for (let c = 0; c < 3; c++) {
          const v = l + 1.2 * (gas[i * 3 + c] - l); // a touch more saturation: gas is coloured, not grey
          rgb[k * 3 + c] = Math.min(PEAK, Math.max(0, v * gain));
          e = Math.max(e, rgb[k * 3 + c]);
        }
        // Premultiplied: the splat also hides a share of what is behind it, in proportion to its light. Where many
        // overlap (a nebula's core) the sum tends to the gas colour instead of burning to white.
        alpha[k] = Math.min(0.38, 0.85 * e);
        size[k] = 2 * S;
        place(i, S, t.thick);
      }
    }
    // Dust: where a lane is darker than the glow around it, and itself still inside the glow (not the dark gap
    // around a bright compact neighbour). Soft and broad, never a black ball.
    const dust = new Float32Array(P);
    for (let i = 0; i < P; i++) dust[i] = Math.max(0, Math.min(1, (blur[i] - gl[i]) / (blur[i] + 0.02 * top))) * smooth(0.06, 0.3, blur[i] / top) * smooth(0.02, 0.12, gl[i] / top);
    const sd = pick(dust);
    for (; k < N; k++) {
      if (!sd.W) { size[k] = 0; continue; }
      const i = sd.at(), S = Math.min(S_MAX, (0.022 + 0.035 * R()) * grow) * E;
      for (let c = 0; c < 3; c++) rgb[k * 3 + c] = col[i * 3 + c] * 0.15;
      alpha[k] = 0.11 + 0.16 * dust[i];
      size[k] = 2 * S;
      place(i, S, 0.45);
    }
    // Stars: small local peaks well above the glow around them.
    const peaks = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, v = gl[i];
      if (v < blur[i] * 1.6 + 0.06 * top) continue;
      let max = true;
      for (let dy = -1; dy <= 1 && max; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && gl[i + dy * w + dx] > v) { max = false; break; }
      if (max) peaks.push(i);
    }
    peaks.sort((p, q) => gl[q] - gl[p]);
    const ns = Math.min(peaks.length, Math.max(0, o.stars | 0));
    const sp = new Float32Array(ns * 3), sc = new Float32Array(ns * 3), ss = new Float32Array(ns);
    for (let j = 0; j < ns; j++) {
      const i = peaks[j], x = (((i % w) + 0.5) / w * 2 - 1) * g.hw, y = (1 - ((Math.floor(i / w) + 0.5) / h) * 2) * g.hh;
      const m = Math.max(1e-3, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]), b = Math.min(1, gl[i] / top);
      for (let c = 0; c < 3; c++) sc[j * 3 + c] = (0.55 + 0.45 * b) * (col[i * 3 + c] / m);
      const z = kind === "ball" || kind === "ellipsoid" || kind === "disc" ? volumeZ(kind, g, x, y, b, 1, R, si) : gauss(R) * 0.45 * Math.max(g.a, g.b, 0.3);
      sp.set([x, y, z], j * 3);
      ss[j] = (0.004 + 0.01 * b) * Math.max(g.hw, g.hh);
    }
    return { n: k, pos, rgb, alpha, size, stars: { n: ns, pos: sp, rgb: sc, size: ss } };
  }

  /* Stellar population (SKY-155): many tiny pinprick stars inside the object, built once per picture and seed.
     Positions follow the picture's light (arms, bulge, knots) with depth from the catalogue shape; a share is grouped
     in clusters around bright knots and a sparse extended population reaches toward the viewer so near stars pass the
     camera on approach. Most stars are faint, a few are radiant (halo > 0). Illustrative, deterministic. */
  const STAR_PALETTE = [[0.62, 0.74, 1], [0.8, 0.87, 1], [1, 1, 1], [1, 0.94, 0.82], [1, 0.82, 0.62], [1, 0.7, 0.5]];
  const STAR_COUNT = { cloud: 7000, shell: 6000, disc: 14000, ellipsoid: 12000, ball: 12000 };
  function starBudget(kind, lowTier) {
    const k = kind === "flat" || kind === "relief" ? "cloud" : kind;
    const n = STAR_COUNT[k] || 7000;
    return lowTier ? Math.round(n * 0.3) : n;
  }
  function buildStars(data, w, h, o) {
    const P = w * h, g = o.g, kind = o.kind === "flat" || o.kind === "relief" ? "cloud" : o.kind;
    const N = Math.max(0, o.n | 0), E = Math.max(g.hw, g.hh), A = Math.max(g.a, g.b, 0.3);
    const col = new Float32Array(P * 3), lum = new Float32Array(P);
    for (let i = 0; i < P; i++) {
      const a = data[i * 4 + 3] / 255;
      for (let c = 0; c < 3; c++) col[i * 3 + c] = (data[i * 4 + c] / 255) * a;
      lum[i] = 0.3 * col[i * 3] + 0.59 * col[i * 3 + 1] + 0.11 * col[i * 3 + 2];
    }
    const sorted = Float32Array.from(lum).sort();
    const bg = sorted[Math.floor(P * 0.18)] * 0.9, top = Math.max(0.02, sorted[Math.floor(P * 0.995)] - bg);
    const gl = new Float32Array(P);
    for (let i = 0; i < P; i++) gl[i] = Math.max(0, lum[i] - bg);
    const blur = boxBlur(gl, w, h, Math.max(1, Math.round(w / 40)));
    const R = rng(o.seed + "*"), si = (hash2(o.seed.length, P, 13) * 1e6) | 0;
    const pos = new Float32Array(N * 3), rgb = new Float32Array(N * 3), mag = new Float32Array(N), halo = new Float32Array(N);
    const cumOf = (wt) => { const c = new Float64Array(P); let W = 0; for (let i = 0; i < P; i++) { W += wt[i]; c[i] = W; } return { c, W }; };
    const at = (cw) => { const t = R() * cw.W; let lo = 0, hi = P - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cw.c[m] > t) hi = m; else lo = m + 1; } return lo; };
    const wt = new Float32Array(P), wk = new Float32Array(P);
    // Tighter on the light (pixel brightness, not the blur, so dust lanes stay dark); knots only where pixels are bright.
    for (let i = 0; i < P; i++) { const b = gl[i] / top; wt[i] = b > 0.03 ? Math.min(1, b) ** 1.15 : 0; wk[i] = wt[i] * Math.min(1, blur[i] / top) ** 1.2; }
    const field = cumOf(wt), knots = cumOf(wk);
    const xyOf = (i) => [((((i % w) + R()) / w) * 2 - 1) * g.hw, (1 - ((Math.floor(i / w) + R()) / h) * 2) * g.hh];
    // Colour: a star temperature, nudged a little toward the local gas hue; warm in bulges and old systems.
    const tint = (k, i, warm) => {
      const pick = warm ? 2 + Math.floor(R() * 4) : Math.floor(R() ** 1.4 * 5);
      const p = STAR_PALETTE[Math.min(5, pick)], m = i >= 0 ? Math.max(1e-3, col[i * 3], col[i * 3 + 1], col[i * 3 + 2]) : 1;
      for (let c = 0; c < 3; c++) rgb[k * 3 + c] = 0.8 * p[c] + 0.2 * (i >= 0 ? col[i * 3 + c] / m : p[c]);
    };
    // Luminosity: many faint, few radiant.
    const lumi = (k, boost) => { const u = R(); mag[k] = Math.min(1, 0.06 + 0.94 * u ** 12 * boost + 0.12 * u); halo[k] = mag[k] > 0.85 ? (mag[k] - 0.85) / 0.15 : 0; };
    // No picture light: no invented stars at all.
    if (!field.W) return { n: 0, nFg: 0, pos, rgb, mag, halo };
    const nFg = Math.round(N * 0.1), nCl = Math.round(N * 0.12);
    let k = 0;
    // Extended foreground/background: sparse, still drawn from the picture's light (position and tint), spread
    // 1.35-1.7x wider so some pass the camera on approach.
    for (; k < nFg; k++) {
      const i = at(field), [x, y] = xyOf(i), sp = 1.35 + 0.35 * R();
      pos[k * 3] = x * sp + gauss(R) * 0.03 * E; pos[k * 3 + 1] = y * sp + gauss(R) * 0.03 * E;
      pos[k * 3 + 2] = R() < 0.6 ? 0.4 + 3.4 * R() : -A * (0.3 + 1.5 * R());
      tint(k, i, false); lumi(k, 0.8);
    }
    // Clusters and knots: many small groups on bright pixels, little concentration.
    const nC = Math.max(4, Math.round(nCl / 22)), centres = [];
    for (let c = 0; c < nC; c++) {
      const i = at(knots.W ? knots : field), [x, y] = xyOf(i);
      centres.push([x, y, volumeZ(kind, g, x, y, Math.min(1, blur[i] / top), 0.6, R, si), (0.006 + 0.016 * R() ** 2) * E, i]);
    }
    for (let j = 0; j < nCl; j++, k++) {
      const c = centres[Math.floor(R() * nC)], s = c[3];
      pos[k * 3] = c[0] + gauss(R) * s; pos[k * 3 + 1] = c[1] + gauss(R) * s; pos[k * 3 + 2] = c[2] + gauss(R) * s;
      tint(k, c[4], kind === "ball" || kind === "ellipsoid"); lumi(k, 1.3);
    }
    // The body: stars where the picture has light (arms, bulge, filaments), depth from the catalogue shape.
    for (; k < N; k++) {
      const i = at(field), [x, y] = xyOf(i), b = Math.min(1, blur[i] / top);
      let z = volumeZ(kind, g, x, y, b, kind === "disc" ? 0.5 : 1, R, si);
      if (kind === "cloud" || kind === "shell") z += gauss(R) * 0.12 * A; // stars are spread through the gas, not on its sheet
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const [major, minor] = axes(g, x, y), rr = Math.hypot(major / g.a, minor / g.b);
      tint(k, i, kind === "ball" || kind === "ellipsoid" || (kind === "disc" && rr < 0.3)); lumi(k, 1);
    }
    return { n: k, nFg, pos, rgb, mag, halo };
  }

  // How much of the volume is shown at D picture half-sides from the object: 0 far (the photograph), 1 close.
  const volumeMix = (D) => 1 - smooth(2.6, 4.2, D);
  /* The same by what is on screen: fill = picture half-side / half of the smaller viewport side, i.e.
     max(P[0], P[5]) / D for the camera's projection matrix P (the field of view and the window shape both count).
     Soi 3D home (fill about 0.8 to 1.1 in either orientation) is all volume; its farthest zoom (fill about 0.38) is
     the photograph. */
  const fillMix = (fill) => smooth(0.45, 0.78, fill);
  const fillOf = (D, P) => (P && P[0] > 0 && P[5] > 0 ? Math.max(P[0], P[5]) / Math.max(1e-3, D) : 0);

  // Unified deep-space backdrop policy across cockpit3d & orbit3d (matches SKY-213 cosmos void):
  // fades Earth's Milky Way wallpaper outside the solar neighborhood and removes galactic stars
  // outside the Milky Way so DSOs float dramatically in cosmic dark instead of over flat wallpaper.
  function deepSpaceBackdrop(opts) {
    const o = opts || {};
    const d = Math.max(0, Number(o.distLy) || 0);
    const logD = d > 1e-6 ? Math.log10(d) : -6;
    const mwByDist = 1 - smooth(2.0, 3.6, logD);
    const starByDist = 1 - smooth(3.3, 4.7, logD);
    const arr = Math.max(0, Math.min(1, Number(o.arrival) || 0));
    const specOn = !!o.specOn;
    let mwExp = 0, starExp = 0, starLimit = 8.1, floor = [0, 0, 0], showSkyBox = false;
    if (o.isBlackHole) {
      mwExp = 0.28 * (1 - smooth(4.2, 5.2, logD));
      starExp = 0.9 * starByDist;
      starLimit = 7.4;
      floor = [0, 0, 0];
      showSkyBox = false;
    } else if (o.isDso) {
      mwExp = 0.48 * mwByDist * (1 - arr);
      starExp = (0.28 + 1.22 * (1 - arr)) * starByDist;
      starLimit = 5.8 + 2.5 * (1 - arr);
      floor = mwExp > 0.05 ? [0.004 * mwByDist, 0.006 * mwByDist, 0.012 * mwByDist] : [0, 0, 0];
      showSkyBox = specOn || mwExp > 0.004;
    } else {
      mwExp = 0.50 * mwByDist;
      starExp = 1.65 * starByDist;
      starLimit = 8.1;
      floor = [0.003 * mwByDist, 0.005 * mwByDist, 0.010 * mwByDist];
      showSkyBox = specOn || mwExp > 0.004;
    }
    if (specOn) {
      showSkyBox = !o.isBlackHole;
      mwExp = Math.max(mwExp, 0.45);
    }
    return { mwExp, starExp, starLimit, floor, showSkyBox, starByDist, mwByDist };
  }

  function credit(item) {
    if (!item) return null;
    const licHref = item.lic === "CC BY 4.0" ? "https://creativecommons.org/licenses/by/4.0/"
      : item.lic === "CC0" ? "https://creativecommons.org/publicdomain/zero/1.0/" : null;
    return { text: item.credit + " · " + item.lic, href: item.page, licHref };
  }

  const LABEL = {
    real: { vi: "Ảnh thật", en: "Real photo" },
    depth: { vi: "Ảnh thật · chiều sâu minh hoạ", en: "Real photo · depth illustrative" },
    photo: { vi: "Góc nhìn này không ai chụp được: dựng minh hoạ từ ảnh", en: "No one can photograph this angle: illustration built from the photo" },
    morph: { vi: "Dựng theo loại thiên thể, minh hoạ", en: "Built from the object's type, illustration" },
    volume: { vi: "Ảnh thật · dựng lại 3D (minh hoạ)", en: "Real photo · rebuilt in 3D (illustrative)" },
    svl: { vi: "Mô hình thể tích 3D (theo nghiên cứu)", en: "3D volumetric model (research-based)" },
  };
  const VOL_VS = `
    attribute vec3 aColor; attribute float aSize, aAlpha; uniform float uH, uMaxPx, uOpacity; varying vec4 vC;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float sc = length(modelMatrix[0].xyz), z = max(1e-5, -mv.z);
      float px = aSize * sc * projectionMatrix[1][1] * uH * 0.5 / z, k = 1.0;
      if (px < 2.0) { k = px * px / 4.0; px = 2.0; }          // a splat under two pixels keeps its light, not its size
      if (px > uMaxPx) { k *= sqrt(uMaxPx / px); px = uMaxPx; } // keep side-angle 3D gas rich close up
      k *= smoothstep(0.02 * sc, 0.09 * sc, z);               // gas right at the camera fades away
      vC = vec4(aColor, aAlpha) * (k * uOpacity);
      gl_PointSize = px;
    }`;
  const VOL_FS = `
    uniform float uStar, uNightVision; varying vec4 vC;
    void main(){
      vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p);
      if (r2 > 1.0) discard;
      float a = uStar > 0.5 ? exp(-r2 * 10.0) + 0.25 * exp(-r2 * 3.0) : (exp(-r2 * 3.0) - 0.05) / 0.95;
      vec4 col = vC * a;
      if (uStar < 0.5) col.rgb *= 1.45;
      if (uNightVision > 0.5) {
        float l = dot(col.rgb, vec3(0.299, 0.587, 0.114));
        col.rgb = vec3(l * 1.05, l * 0.12, l * 0.12);
      }
      gl_FragColor = col;
    }`;

  // Pinprick stars: a compact subpixel-to-1.6 px core whatever the distance, a little brighter as the camera nears; a
  // small halo only on the few radiant ones. Additive; the peak rolls off smoothly so the gas keeps its colour.
  const STAR_VS = `
    attribute vec3 aColor; attribute float aMag, aHalo; uniform float uH, uOpacity, uGain; varying vec3 vC; varying float vPx, vCore, vHalo;
    void main(){
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float sc = length(modelMatrix[0].xyz), z = max(1e-5, -mv.z), s = max(1.0, uH / 900.0);
      float near = clamp(3.0 * sc / z, 0.0, 6.0);
      float I = aMag * clamp(0.8 * near, 0.4, 2.3);
      float core = clamp(0.72 + 0.5 * sqrt(I), 0.8, 1.65) * s;
      float halo = aHalo * clamp(2.5 + 3.5 * sqrt(I), 0.0, 9.0) * s;
      float k = smoothstep(0.015 * sc, 0.08 * sc, z);                        // fades before the near plane
      vec2 ndc = gl_Position.xy / max(1e-5, gl_Position.w);
      k *= 1.0 - smoothstep(1.0, 1.15, max(abs(ndc.x), abs(ndc.y)));         // and at the screen edge
      float peak = 0.85 * (1.0 - exp(-1.6 * I));                             // smooth limit, never white-hot
      vC = aColor * (peak * uGain * k * uOpacity);
      vCore = core; vHalo = aHalo;
      vPx = max(2.0 * core + 1.0, 2.0 * halo);
      gl_PointSize = vPx;
    }`;
  const STAR_FS = `
    uniform float uNightVision;
    varying vec3 vC; varying float vPx, vCore, vHalo;
    void main(){
      vec2 p = (gl_PointCoord - 0.5) * vPx; float d2 = dot(p, p);
      float a = exp(-d2 / (0.3 * vCore * vCore)) + vHalo * 0.08 * exp(-sqrt(d2) * 6.0 / vPx);
      vec3 col = vC * a;
      if (vHalo > 0.62) {
        vec2 q = p / max(1.0, vPx * 0.5);
        float rq = length(q);
        float fade = pow(max(0.0, 1.0 - rq), 3.6);
        float s1 = exp(-abs(q.y) * 95.0);
        vec2 q2 = vec2(q.x * 0.5 - q.y * 0.8660254, q.x * 0.8660254 + q.y * 0.5);
        vec2 q3 = vec2(q.x * 0.5 + q.y * 0.8660254, -q.x * 0.8660254 + q.y * 0.5);
        float s2 = exp(-abs(q2.y) * 95.0);
        float s3 = exp(-abs(q3.y) * 95.0);
        float sp = (vHalo - 0.62) * 0.22 * (s1 + s2 + s3) * fade;
        vec3 spikeCol = mix(vC, vec3(1.0, 0.98, 0.94), 0.55);
        col += spikeCol * sp;
        a += sp;
      }
      if (a < 0.004) discard;
      if (uNightVision > 0.5) {
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = vec3(l * 1.05, l * 0.12, l * 0.12);
      }
      gl_FragColor = vec4(col, 0.0);
    }`;

  /* ---------- drawing ---------- */
  const RAY = "uniform float uD; vec3 ray(vec3 p){ float s = (uD - p.z) / uD; return vec3(p.xy * s, p.z); }";
  const SURFACE_VS = RAY + `
    uniform float uLayerZ, uScaleXY;
    uniform vec3 uCamLocal;
    varying vec2 vUv;
    varying vec3 vNormal, vViewDir;
    void main(){
      vUv = uv;
      vec3 q = vec3(position.xy * uScaleXY, position.z + uLayerZ);
      vec3 rp = ray(q);
      vNormal = normalize(normal);
      vViewDir = normalize(uCamLocal - rp);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(rp, 1.0);
    }`;
  const SURFACE_FS = `
    uniform sampler2D map, mapB;
    uniform float uMix, uOpacity, uTime, uZoomClarity, uLayer, uNightVision;
    uniform vec2 uTexel;
    uniform vec3 uLightDir;
    varying vec2 vUv;
    varying vec3 vNormal, vViewDir;
    vec4 sampleTex(vec2 uv) {
      vec4 c = texture2D(map, uv);
      if (uMix > 0.0) c = mix(c, texture2D(mapB, uv), uMix);
      return c;
    }
    vec3 unpremul(vec4 c) {
      return c.rgb / max(c.a, 0.004);
    }
    float lumOf(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }
    vec3 applyNv(vec3 col) {
      if (uNightVision > 0.5) {
        float l = lumOf(col);
        return vec3(l * 1.08, l * 0.12, l * 0.12);
      }
      return col;
    }
    void main(){
      float edge = smoothstep(0.0, 0.06, vUv.x) * smoothstep(0.0, 0.06, 1.0 - vUv.x)
                 * smoothstep(0.0, 0.06, vUv.y) * smoothstep(0.0, 0.06, 1.0 - vUv.y);
      if (uLayer < -0.5) {
        vec2 o = uTexel * 5.5;
        vec4 c0 = sampleTex(vUv);
        vec4 c1 = sampleTex(vUv + vec2(o.x, 0.0));
        vec4 c2 = sampleTex(vUv - vec2(o.x, 0.0));
        vec4 c3 = sampleTex(vUv + vec2(0.0, o.y));
        vec4 c4 = sampleTex(vUv - vec2(0.0, o.y));
        vec3 avg = (c0.rgb * 1.4 + c1.rgb + c2.rgb + c3.rgb + c4.rgb) / 5.4;
        float lm = lumOf(avg);
        float w = smoothstep(0.10, 0.62, lm);
        vec3 sat = mix(vec3(lm), avg, 1.24);
        vec3 glow = max(vec3(0.0), sat) * w * pow(c0.a, 1.5) * 0.24 * edge * uOpacity;
        if (lumOf(glow) < 0.001) discard;
        gl_FragColor = vec4(applyNv(glow), 0.0);
        return;
      }
      vec4 c = sampleTex(vUv);
      if (c.a < 0.003) discard;
      vec3 base = unpremul(c);
      float lum = lumOf(base);
      if (uLayer > 0.5) {
        vec2 o = uTexel * 4.0;
        vec3 avgWide = (unpremul(sampleTex(vUv + vec2(o.x, 0.0)))
                      + unpremul(sampleTex(vUv - vec2(o.x, 0.0)))
                      + unpremul(sampleTex(vUv + vec2(0.0, o.y)))
                      + unpremul(sampleTex(vUv - vec2(0.0, o.y)))) * 0.25;
        vec3 ridge = max(vec3(0.0), base - avgWide) * 1.4;
        vec3 hot = base * smoothstep(0.45, 0.92, lum) * 0.28;
        vec3 veil = (ridge + hot) * 0.22 * edge * pow(c.a, 1.5) * uOpacity;
        if (lumOf(veil) < 0.001) discard;
        gl_FragColor = vec4(applyNv(veil), 0.0);
        return;
      }
      vec3 bL = unpremul(sampleTex(vUv - vec2(uTexel.x, 0.0)));
      vec3 bR = unpremul(sampleTex(vUv + vec2(uTexel.x, 0.0)));
      vec3 bD = unpremul(sampleTex(vUv - vec2(0.0, uTexel.y)));
      vec3 bU = unpremul(sampleTex(vUv + vec2(0.0, uTexel.y)));
      vec3 avg4 = (bL + bR + bD + bU) * 0.25;
      float lL = lumOf(bL), lR = lumOf(bR), lD = lumOf(bD), lU = lumOf(bU);
      vec3 microN = normalize(vec3((lL - lR) * 2.6, (lD - lU) * 2.6, 1.0));
      vec3 N = normalize(mix(normalize(vNormal), microN, 0.65));
      vec3 L = normalize(uLightDir);
      vec3 V = normalize(vViewDir);
      float ndl = dot(N, L) * 0.5 + 0.5;
      float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.2);
      float innerMask = smoothstep(0.35, 0.92, c.a);
      vec3 detail = base - avg4;
      vec3 col = max(vec3(0.0), base + detail * (uZoomClarity * innerMask));
      // Deepen muddy low-gray sky floor while preserving vivid emission hues
      col = pow(max(col, vec3(0.0)), vec3(1.08));
      float bright = smoothstep(0.06, 0.52, lum);
      float litK = mix(1.0, 0.92 + 0.20 * ndl, innerMask);
      col = col * litK + col * rim * bright * innerMask * 0.22;
      float mx = max(col.r, max(col.g, col.b));
      col = col * (1.14 / (1.0 + 0.16 * mx));
      if (uTime > 0.0) {
        col *= 1.0 + 0.015 * sin(uTime * 0.5 + vUv.x * 5.0 - vUv.y * 4.0);
      }
      col = applyNv(max(col, vec3(0.0)));
      float softA = pow(smoothstep(0.02, 0.98, c.a), 1.35);
      float a = clamp(softA * edge * uOpacity, 0.0, 1.0);
      gl_FragColor = vec4(col * a, a);
    }`;
  const POINT_VS = RAY + `
    attribute vec3 aColor; attribute float aSize; uniform float uH, uGrow; varying vec3 vColor;
    void main(){
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(ray(position), 1.0);
      gl_Position = projectionMatrix * mv;
      float px = aSize * uGrow * length(modelMatrix[0].xyz) * projectionMatrix[1][1] * uH * 0.5 / max(0.001, -mv.z);
      gl_PointSize = clamp(px, 1.0, 96.0);
    }`;
  const POINT_FS = `
    uniform float uOpacity, uSoft; varying vec3 vColor;
    void main(){
      vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p);
      if (r2 > 1.0) discard;
      float a = uSoft > 0.5 ? (exp(-r2 * 3.0) - 0.05) / 0.95 : 1.0 - smoothstep(0.25, 1.0, r2);
      gl_FragColor = vec4(vColor, 1.0) * (a * uOpacity);
    }`;

  function create(THREE, group, options) {
    const opt = options || {};
    const photos = opt.photos || global.SkyDsoPhotos;
    const morph = opt.morph || global.DsoMorph;
    const radius = opt.radius || 1;
    const base = opt.base || "./assets/dso/";
    const remote = opt.remoteBase || base;
    const COUNT = opt.lowTier ? 2000 : 6000;
    const KEEP = opt.lowTier ? 1 : 3;
    const VOL = opt.lowTier ? { n: 9000, stars: 400, side: 160, px: 64 } : { n: 36000, stars: 1800, side: 288, px: 128 };
    const NEAR_GROW = opt.nearGrow || 0; // close up the object is shown this much larger (smoothly, with the volume)

    const root = new THREE.Group();
    root.scale.setScalar(radius);
    group.add(root);

    const kept = new Map(); // id -> { m, l, pts } most recently used last
    let gen = 0, cur = null;
    const size = new THREE.Vector2();
    const axis = new THREE.Vector3(), swing = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

    function remember(id) {
      let e = kept.get(id);
      if (e) kept.delete(id); else e = {};
      kept.set(id, e);
      for (const [key, old] of kept) {
        if (kept.size <= KEEP) break;
        if (old.m) old.m.dispose();
        if (old.l) old.l.dispose();
        kept.delete(key);
      }
      return e;
    }

    function loadTexture(url, done) {
      const img = new global.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const t = new THREE.Texture(img);
        t.premultiplyAlpha = true;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.anisotropy = 4;
        t.needsUpdate = true;
        done(t);
      };
      img.onerror = () => done(null);
      img.src = url;
      return img;
    }

    // Smoothed brightness of the picture on a small grid, for the relief.
    function brightness(img) {
      const N = 48, c = global.document.createElement("canvas");
      c.width = c.height = N;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0, N, N);
      const d = x.getImageData(0, 0, N, N).data;
      let lum = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) lum[i] = ((0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) * d[i * 4 + 3]) / (255 * 255);
      for (let pass = 0; pass < 3; pass++) {
        const out = new Float32Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          let s = 0, n = 0;
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const a = i + dx, b = j + dy;
            if (a >= 0 && b >= 0 && a < N && b < N) { s += lum[b * N + a]; n++; }
          }
          out[j * N + i] = s / n;
        }
        lum = out;
      }
      const top = Math.max(0.05, [...lum].sort((p, q) => p - q)[Math.floor(N * N * 0.97)]);
      return (u, v) => { // u, v in -1..1, v up
        const fx = Math.min(N - 1.001, Math.max(0, ((u + 1) / 2) * N - 0.5)), fy = Math.min(N - 1.001, Math.max(0, ((1 - v) / 2) * N - 0.5));
        const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, at = (a, b) => lum[b * N + a];
        return Math.min(1, ((at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - ty) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * ty) / top);
      };
    }

    function imagePixels(img) {
      const c = global.document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      return x.getImageData(0, 0, img.width, img.height).data;
    }

    // The whole photograph on a relief surface plus subtle volumetric scatter & foreground veil layers.
    function surface(state, tex, lumAt) {
      const g = state.g, kind = state.kind, N = kind === "shell" || kind === "disc" || kind === "relief" ? 112 : 1;
      const geo = new THREE.PlaneGeometry(2 * g.hw, 2 * g.hh, N, N);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const rEdge = Math.hypot(x / g.hw, y / g.hh);
        const zMask = kind === "relief" ? 1 - smooth(0.55, 0.92, rEdge) : 1;
        const z = depth(kind, g, x, y, lumAt ? lumAt(x / g.hw, y / g.hh) : 0).z * zMask;
        p.setZ(i, kind === "shell" ? (0.45 * z * z) / ((g.a + g.b) / 2) : z); // a shallow bowl, no fold at the rim; the far side is particles
      }
      geo.computeVertexNormals();
      const img = tex.image || {};
      const texel = new THREE.Vector2(1 / Math.max(8, img.width || 256), 1 / Math.max(8, img.height || 256));
      const lightDir = new THREE.Vector3(0.35, 0.52, 0.78).normalize();
      const addLayer = (layer, layerZ, scaleXY, order, additive, gSrc) => {
        const mat = new THREE.ShaderMaterial({
          uniforms: {
            map: { value: tex }, mapB: { value: tex },
            uMix: { value: 0 }, uOpacity: { value: 0 }, uD: { value: DISTANCE },
            uTexel: { value: texel.clone() }, uTime: { value: 0 }, uZoomClarity: { value: 0.2 },
            uLightDir: { value: lightDir.clone() }, uCamLocal: { value: new THREE.Vector3(0, 0, DISTANCE) },
            uLayer: { value: layer }, uLayerZ: { value: layerZ }, uScaleXY: { value: scaleXY },
            uNightVision: { value: 0 },
          },
          vertexShader: SURFACE_VS, fragmentShader: SURFACE_FS,
          transparent: true, depthWrite: false, depthTest: false,
          blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
          premultipliedAlpha: !additive,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(gSrc, mat);
        mesh.frustumCulled = false;
        mesh.renderOrder = order;
        mesh.userData = { layer, baseZ: layerZ };
        root.add(mesh);
        state.meshes.push(mesh);
      };
      addLayer(0.0, 0.0, 1.0, 7, false, geo);
      if (kind !== "ball") {
        addLayer(-1.0, -0.075, 1.025, 6, true, geo.clone());
        addLayer(1.0, 0.042, 1.0, 8, true, geo.clone());
      }
    }

    function points(state, pos, col, sizes, soft, grow, alpha) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uD: { value: DISTANCE }, uH: { value: 800 }, uGrow: { value: grow }, uOpacity: { value: 0 }, uSoft: { value: soft ? 1 : 0 } },
        vertexShader: POINT_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true,
      });
      const p = new THREE.Points(geo, mat);
      p.frustumCulled = false;
      p.renderOrder = soft ? 9 : 10;
      p.userData = { alpha, soft };
      p.onBeforeRender = (renderer) => { renderer.getDrawingBufferSize(size); mat.uniforms.uH.value = size.y; };
      root.add(p);
      return p;
    }

    function drop(list) {
      for (const o of list) { root.remove(o); o.geometry.dispose(); o.material.dispose(); }
      list.length = 0;
    }

    // A light scatter of grains sampled from the photograph: parallax and the far side of shells and clusters.
    function photoParticles(state, samples) {
      drop(state.points);
      if (!samples.n) return;
      const n = Math.min(samples.n, COUNT), s = samples, kind = state.kind;
      const pos = placeSamples({ n, u: s.u, v: s.v }, kind, state.g, state.id, state.lumAt || (() => 0));
      const col = new Float32Array(n * 3), grain = new Float32Array(n);
      const R = rng(state.id + "s"), cluster = kind === "ball";
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) col[i * 3 + c] = s.rgb[i * 3 + c] / 255;
        grain[i] = cluster ? 0.003 + 0.016 * R() ** 5 + 0.002 * (s.size[i] / 255) : 0.005 + 0.006 * R() ** 3;
      }
      state.points.push(points(state, pos, col, grain, false, 1, cluster ? 0.35 : 0.25));
    }

    // No photograph (yet): the illustrative morphology of the object's type.
    function morphParticles(state, obj) {
      if (!morph || !obj) return;
      const cls = morph.classify(obj);
      if (!state.item) state.kind = cls.kind;
      const stars = (obj.id === "M45" || obj.id === "NGC869") && global.SkyHygIndex ? morph.fromStars(obj.id, global.SkyHygIndex.rows) : null;
      const galaxy = !!(cls.arms || cls.kind === "edge" || cls.kind === "irregular"); // arms need more points than a cloud to be read
      const pts = stars ? stars.points : morph.points(cls, galaxy ? COUNT * 3 : COUNT, state.id);
      const n = pts.length / 7;
      const scale = state.item ? state.g.a : 0.88;
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), haze = new Float32Array(n), grain = new Float32Array(n);
      const R = rng(state.id + "m"), few = Math.sqrt(6000 / Math.max(600, n));
      for (let i = 0; i < n; i++) {
        pos.set([pts[i * 7] * scale, pts[i * 7 + 1] * scale, pts[i * 7 + 2] * scale], i * 3);
        col.set([pts[i * 7 + 3], pts[i * 7 + 4], pts[i * 7 + 5]], i * 3);
        haze[i] = (galaxy ? 0.06 + 0.07 * R() : 0.11 + 0.14 * R()) * scale * few;
        grain[i] = (galaxy ? 0.006 : 0.008) * pts[i * 7 + 6] * scale;
      }
      const sharp = !!stars || cls.kind === "gc" || cls.kind === "oc";
      if (!sharp) state.points.push(points(state, pos, col, haze, true, 1, cls.kind === "dark" ? 0.06 : galaxy ? 0.045 : 0.014));
      state.points.push(points(state, pos.slice(), col.slice(), grain, false, 1, sharp ? 0.95 : 0.7));
      // Without a photograph nothing has to fall on a picture: the true shape, without the correction for perspective.
      for (const p of state.points) p.userData.true3d = true;
      state.morph = true;
    }

    function volPoints(state, pos, col, alpha, sizes, star) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
      geo.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uH: { value: 800 }, uMaxPx: { value: star ? 24 : VOL.px }, uOpacity: { value: 0 }, uStar: { value: star ? 1 : 0 }, uNightVision: { value: 0 } },
        vertexShader: VOL_VS, fragmentShader: VOL_FS, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true,
      });
      const p = new THREE.Points(geo, mat);
      p.frustumCulled = false;
      p.renderOrder = star ? 12 : 11;
      p.onBeforeRender = (renderer) => { renderer.getDrawingBufferSize(size); mat.uniforms.uH.value = size.y; };
      root.add(p);
      state.volume.push(p);
    }

    // The volume of the photograph (once per picture, kept with it).
    function loadVolume(state, img) {
      const e = kept.get(state.id) || {};
      let v = e.vol;
      if (!v) {
        const k = Math.min(1, VOL.side / Math.max(img.width, img.height)), w = Math.max(8, Math.round(img.width * k)), h = Math.max(8, Math.round(img.height * k));
        const c = global.document.createElement("canvas");
        c.width = w; c.height = h;
        const x = c.getContext("2d", { willReadFrequently: true });
        x.drawImage(img, 0, 0, w, h);
        const px = x.getImageData(0, 0, w, h).data;
        v = buildVolume(px, w, h, { kind: state.kind, g: state.g, n: VOL.n, stars: VOL.stars, seed: state.id, nRef: 36000 });
        v.field = buildStars(px, w, h, { kind: state.kind, g: state.g, n: starBudget(state.kind, opt.lowTier), seed: state.id });
        e.vol = v;
      }
      drop(state.volume);
      if (v.n) volPoints(state, v.pos, v.rgb, v.alpha, v.size, false);
      if (v.field && v.field.n) starPoints(state, v.field);
      if (v.stars.n) volPoints(state, v.stars.pos, v.stars.rgb, new Float32Array(v.stars.n).fill(0.6), v.stars.size, true);
    }

    // The stellar population: one draw call, built once and kept with the picture.
    function starPoints(state, f) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(f.pos.subarray(0, f.n * 3), 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(f.rgb.subarray(0, f.n * 3), 3));
      geo.setAttribute("aMag", new THREE.BufferAttribute(f.mag.subarray(0, f.n), 1));
      geo.setAttribute("aHalo", new THREE.BufferAttribute(f.halo.subarray(0, f.n), 1));
      const mat = new THREE.ShaderMaterial({
        // Dense galaxies stack many stars per pixel: lower gain so the arms stay readable.
        uniforms: { uH: { value: 800 }, uOpacity: { value: 0 }, uGain: { value: state.kind === "disc" || state.kind === "ellipsoid" ? 0.6 : 0.85 }, uNightVision: { value: 0 } },
        vertexShader: STAR_VS, fragmentShader: STAR_FS, transparent: true, depthWrite: false, depthTest: false,
        blending: THREE.AdditiveBlending, premultipliedAlpha: true,
      });
      const p = new THREE.Points(geo, mat);
      p.name = "dso-stars";
      p.userData = { dsoStars: true, count: f.n, foreground: f.nFg };
      p.frustumCulled = false;
      p.renderOrder = 13;
      p.onBeforeRender = (renderer) => { renderer.getDrawingBufferSize(size); mat.uniforms.uH.value = size.y; };
      root.add(p);
      state.volume.push(p);
    }

    function loadParticles(state, img) {
      const offline = () => sampleImage(imagePixels(img), img.width, img.height, COUNT, state.id);
      const set = (samples) => { if (state.gen === gen) { photoParticles(state, samples); state.morph = false; } };
      const cached = kept.get(state.id);
      if (cached && cached.pts) return set(cached.pts);
      if (!state.item.pts || opt.lowTier || !global.fetch) return set(offline());
      state.abort = global.AbortController ? new global.AbortController() : null;
      global.fetch(base + state.id + ".pts.bin", { signal: state.abort && state.abort.signal })
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => { const s = parsePts(b); if (kept.get(state.id)) kept.get(state.id).pts = s; set(s); })
        .catch(() => { if (state.gen === gen) set(offline()); });
    }

    function showPhoto(state, texture) {
      const img = texture.image;
      state.lumAt = state.kind === "relief" ? brightness(img) : null;
      surface(state, texture, state.lumAt);
      state.level = "m";
      if (state.kind === "flat") drop(state.points);
      else loadParticles(state, img);
      try { loadVolume(state, img); } catch (err) { drop(state.volume); } // a tainted canvas: the photograph alone
      const e = remember(state.id);
      const upgrade = (t) => {
        if (!t || state.gen !== gen) { if (t && state.gen !== gen) t.dispose(); return; }
        e.l = t;
        state.sharp = t;
        state.sharpAt = null;
        const ti = t.image || {};
        for (const m of state.meshes) {
          m.material.uniforms.mapB.value = t;
          if (m.material.uniforms.uTexel && ti.width && ti.height) {
            m.material.uniforms.uTexel.value.set(1 / Math.max(8, ti.width), 1 / Math.max(8, ti.height));
          }
        }
      };
      if (e.l) upgrade(e.l);
      else state.imgL = loadTexture(remote + state.id + "-l.webp", upgrade);
    }

    // The picture cannot be had (offline, blocked): the object becomes what it would be without one.
    function noPicture(state, obj, shape) {
      kept.delete(state.id);
      drop(state.points);
      drop(state.volume);
      state.item = null;
      state.g = geometry(shape);
      morphParticles(state, obj);
    }

    function clear() {
      if (!cur) return;
      if (cur.abort) cur.abort.abort();
      for (const i of [cur.imgM, cur.imgL]) if (i && !i.complete) { i.onload = i.onerror = null; i.src = ""; }
      if (cur.svlObj) {
        root.remove(cur.svlObj.group);
        cur.svlObj.dispose();
        cur.svlObj = null;
      }
      drop(cur.meshes);
      drop(cur.points);
      drop(cur.volume);
      cur = null;
    }

    function show(obj) {
      clear();
      gen++;
      const item = photos && obj ? photos.get(obj.id) : null;
      const shape = obj && obj.majAx ? { fw: obj.majAx / 0.88, fh: obj.majAx / 0.88, morph: { maj: obj.majAx, min: obj.minAx, pa: obj.pa } } : { fw: 1, fh: 1, morph: null };
      const state = (cur = { gen, id: obj ? String(item ? item.id : obj.id) : "", item, g: geometry(item || shape), kind: item ? item.depth : "cloud", meshes: [], points: [], volume: [], svlObj: null, svlCam: null, vm: 0, near: null, level: null, morph: false, shownAt: null, sharp: null, sharpAt: null });
      let ready = Promise.resolve();
      const svlApi = global.SkyNebulaVol;
      const svlId = String((item && item.id) || (obj && obj.id) || "").toUpperCase();
      if (svlApi && svlApi.hasVolume && svlApi.hasVolume(svlId)) {
        state.kind = "svl";
        state.svlCam = new THREE.PerspectiveCamera();
        const volBase = base.replace(/dso\/?$/, "nebula/");
        ready = svlApi.loadVolume(svlId, { base: volBase, low: !!opt.lowTier })
          .then((svl) => {
            if (state.gen !== gen) return false;
            const vo = svlApi.createVolumeObject(THREE, svl, { low: !!opt.lowTier, pxHeight: size.y || 768 });
            root.add(vo.group);
            state.svlObj = vo;
            state.level = "l";
            return true;
          })
          .catch(() => {
            if (state.gen !== gen) return false;
            // Honest fallback if volume file missing offline: flat photo + limited angle
            state.kind = item ? item.depth : "cloud";
            if (item) {
              const e = remember(state.id);
              state.imgM = loadTexture(base + state.id + "-m.webp", (t) => { if (t && state.gen === gen) { e.m = t; showPhoto(state, t); } });
            }
            return false;
          });
        return { id: state.id, src: "svl", depth: "svl", maxAngle: 180, band: item ? item.band : null, heroRot: 0, credit: credit(item), ready };
      }
      if (!item || (item.depth !== "flat" && obj.sub)) morphParticles(state, obj); // at once
      if (item) {
        const e = remember(state.id);
        ready = new Promise((resolve) => {
          const use = (t) => {
            if (state.gen !== gen) { if (t && e.m !== t) t.dispose(); return resolve(false); }
            if (!t) { noPicture(state, obj, shape); return resolve(false); }
            e.m = t;
            showPhoto(state, t);
            resolve(true);
          };
          if (e.m) use(e.m);
          else state.imgM = loadTexture(base + state.id + "-m.webp", use);
        });
      }
      return { id: state.id, src: item ? "photo" : "morph", depth: state.kind, maxAngle: limitOf(state.kind), band: item ? item.band : null, heroRot: item ? item.heroRot : 0, credit: credit(item), ready };
    }

    const angleOf = (d) => Math.acos(Math.min(1, Math.max(-1, d.z / (Math.hypot(d.x, d.y, d.z) || 1)))) / DEG;

    function limitToward(camDir) {
      if (cur && cur.kind === "svl") return 180;
      const side = Math.hypot(camDir.x, camDir.y);
      return cur.kind === "disc" && cur.item && side > 1e-6 ? discLimit(camDir.x / side, camDir.y / side, cur.g) : limitOf(cur.kind);
    }

    function settle(camDir, dt) {
      if (cur && cur.kind === "svl") return camDir;
      const raw = angleOf(camDir);
      // Close up (the volume's range): free orbit, no spring. Before the first update the range is not known yet:
      // no spring either, so the home view never twitches on its first frame.
      if (cur && cur.item && (cur.near === null || cur.near > 0.5)) return camDir;
      const next = cur ? spring(raw, limitToward(camDir), dt) : raw;
      if (next === raw) return camDir;
      const len = Math.hypot(camDir.x, camDir.y, camDir.z), side = Math.hypot(camDir.x, camDir.y);
      const s = side ? Math.sin(next * DEG) / side : 0;
      return new THREE.Vector3(side ? camDir.x * s : Math.sin(next * DEG), camDir.y * s, Math.cos(next * DEG)).multiplyScalar(len);
    }

    // proj (optional): the camera's projectionMatrix.elements, so "close" means how much of the screen it fills.
    function update(t, camDir, proj, nightVis) {
      if (!cur) return null;
      const len = Math.hypot(camDir.x, camDir.y, camDir.z) || 1;
      if (cur.kind === "svl") {
        root.quaternion.identity();
        root.scale.setScalar(radius);
        const D = opt.trueDistance ? Math.max(0.01, len / radius) : len > 1.5 * radius ? len / radius : DISTANCE;
        if (cur.svlObj && cur.svlCam) {
          cur.svlCam.position.set(camDir.x, camDir.y, camDir.z);
          if (cur.svlCam.parent !== group) {
            cur.svlCam.position.applyMatrix4(group.matrixWorld);
          }
          cur.svlObj.update(cur.svlCam, opt.reducedMotion ? 0 : t, size.y || 768, nightVis);
        }
        return { angle: angleOf(camDir), level: cur.level, label: LABEL.svl, volumeMix: 1, maxAngle: 180, D, fill: fillOf(D, proj) };
      }
      // opt.trueDistance: camDir is always the real camera position (no reset to DISTANCE when close).
      const D = opt.trueDistance ? Math.max(0.01, len / radius) : len > 1.5 * radius ? len / radius : DISTANCE;
      const real = opt.trueDistance || len > 1.5 * radius;
      // A bare photo (image loaded, no volume) keeps its angle clamp, spring and scale: no close-up range.
      const bare = cur.meshes.length > 0 && cur.volume.length === 0;
      const near = cur.item && real && !bare ? Math.max(volumeMix(D), fillMix(fillOf(D, proj))) : 0;
      const vm = cur.volume.length ? near : 0;
      cur.near = near;
      cur.vm = vm;
      // Smoothly larger close up (Du hành arrival); distances are untouched, only the object's own scale.
      root.scale.setScalar(radius * (1 + NEAR_GROW * near));
      axis.set(camDir.x / len, camDir.y / len, camDir.z / len);
      const raw = angleOf(camDir), limit0 = limitToward(camDir);
      const limit = near >= 0.5 ? 180 : limit0 + (180 - limit0) * smooth(0, 0.5, near);
      const angle = softAngle(raw, limit);
      // Past the limit the object turns with the camera.
      root.quaternion.identity();
      if (raw > angle) {
        axis.crossVectors(Z, axis).normalize();
        root.quaternion.setFromAxisAngle(axis, (raw - angle) * DEG);
      }
      // No automatic sway: parallax comes only from the camera's own movement through the stars.
      const hasPhoto = cur.meshes.length > 0;
      if (hasPhoto && cur.shownAt === null) cur.shownAt = t;
      const appear = !hasPhoto || opt.reducedMotion ? 1 : Math.min(1, (t - cur.shownAt) / 0.3 + 0.001);
      let mix = 0;
      if (cur.sharp) {
        if (cur.sharpAt === null) cur.sharpAt = t;
        mix = Math.min(1, (t - cur.sharpAt) / 0.3);
        if (mix >= 1) cur.level = "l";
      }
      // A globular cluster is round: from every side it looks like its photograph, so the picture turns to the camera
      // and only its stars (the particles) move against it.
      if (cur.kind === "ball") {
        swing.copy(root.quaternion).invert();
        axis.set(camDir.x / len, camDir.y / len, camDir.z / len);
        for (const m of cur.meshes) m.quaternion.setFromUnitVectors(Z, axis).premultiply(swing);
      }
      // Keep the real telescope photograph sharp even zoomed deep into cockpit3d/orbit3d,
      // fading smoothly into the full 3D cloud only when orbiting past steep side angles.
      const nv = nightVis ? 1.0 : 0.0;
      const startDeg = cur.kind === "disc" ? 46 : 36, endDeg = cur.kind === "disc" ? 74 : 66;
      const photoKeep = cur.item && hasPhoto
        ? (1 - smooth(startDeg, endDeg, raw)) * smooth(0.16, 0.42, D)
        : 0;
      const zoomClarity = 0.16 + 0.32 * (1 - smooth(0.7, 2.8, D));
      const meshOp = Math.max(1 - vm, photoKeep);
      const gasFade = 1 - 0.90 * photoKeep;
      const veilAngle = 1 - smooth(24, 48, raw);
      const camLx = camDir.x / radius, camLy = camDir.y / radius, camLz = camDir.z / radius;
      for (const m of cur.meshes) {
        const u = m.material.uniforms;
        const ly = (m.userData && m.userData.layer) || 0;
        const op = ly === 0
          ? meshOp
          : (ly < 0 ? meshOp * 0.85 : meshOp * veilAngle * (0.45 + 0.55 * (1 - smooth(0.8, 2.6, D))));
        u.uOpacity.value = appear * op;
        u.uMix.value = mix;
        u.uD.value = Math.max(D, 3.2);
        if (u.uLayerZ && m.userData && m.userData.baseZ) {
          u.uLayerZ.value = m.userData.baseZ * (0.45 + 0.55 * smooth(0.6, 2.2, D));
        }
        if (u.uTime) u.uTime.value = opt.reducedMotion ? 0 : t;
        if (u.uZoomClarity) u.uZoomClarity.value = zoomClarity;
        if (u.uNightVision) u.uNightVision.value = nv;
        if (u.uCamLocal) u.uCamLocal.value.set(camLx, camLy, camLz);
        m.visible = op > 0.002;
      }
      for (const p of cur.points) {
        p.material.uniforms.uOpacity.value = p.userData.alpha * Math.max(1 - vm, photoKeep * 0.42);
        p.material.uniforms.uD.value = p.userData.true3d ? 1e6 : Math.max(D, 3.2);
        p.visible = (1 - vm > 0.002) || photoKeep > 0.01;
      }
      // Close in, the stars lead: keep crisp parallax stars flying past while the gas volume fades smoothly underneath.
      const close = 1 - smooth(0.8, 2.8, D), gasK = 1 - 0.25 * close;
      for (const p of cur.volume) {
        const u = p.material.uniforms;
        if (u.uNightVision) u.uNightVision.value = nv;
        const stars = p.userData && p.userData.dsoStars;
        const k = stars
          ? smooth(0, 0.55, vm) * (0.58 + 0.42 * (1 - photoKeep))
          : u.uStar.value > 0.5
            ? vm * (1 - 0.72 * photoKeep)
            : vm * gasK * gasFade;
        u.uOpacity.value = appear * k;
        p.visible = k > 0.001;
      }
      const label = !cur.item || !cur.meshes.length ? LABEL.morph : vm > 0.5 ? LABEL.volume : angle > 25 ? LABEL.photo : cur.kind === "flat" ? LABEL.real : LABEL.depth;
      return { angle, level: cur.level, label, volumeMix: vm, maxAngle: near >= 0.5 ? 180 : limit0, D, fill: fillOf(D, proj) };
    }

    function dispose() {
      clear();
      gen++;
      for (const e of kept.values()) { if (e.m) e.m.dispose(); if (e.l) e.l.dispose(); }
      kept.clear();
      group.remove(root);
    }

    return { show, update, settle, dispose };
  }

  const api = { create, credit, math: { geometry, tanIncl, depth, onRay, limitOf, discLimit, softAngle, spring, parsePts, sampleImage, placeSamples, buildVolume, buildStars, starBudget, volumeMix, fillMix, fillOf, fbm, deepSpaceBackdrop } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyDsoRender = api;
})(typeof window !== "undefined" ? window : globalThis);
