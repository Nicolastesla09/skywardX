/* What a deep-sky object looks like when there is no photograph of it (SKY-126). Everything here is ILLUSTRATIVE: the
   outline (axis ratio, position angle) comes from the catalogue, the broad structure from its type, the grain from a
   seeded generator. A galaxy whose type is unknown is a plain faint disc, never a spiral. Missing axes mean a circle
   and a missing position angle means 0; nothing else is made up.

   Frame of points(): as seen from Earth, +x west (east is -x), +y north, +z toward the observer, semi-major axis = 1.
   Each point is STRIDE floats: x, y, z, r, g, b, size.

   M45 and NGC 869 are not templates: fromStars() picks their real stars out of the HYG index (assets/catalog/stars-hyg.js).

   Pure: module.exports under node, window.DsoMorph in the browser. */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const TAU = Math.PI * 2;
  const STRIDE = 7;

  function seedOf(str) {
    let h = 2166136261;
    const s = String(str);
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  // mulberry32
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = (R) => Math.sqrt(-2 * Math.log(R() + 1e-12)) * Math.cos(TAU * R());

  const NEBULA = { pn: "shell", snr: "filaments", rn: "reflection", dn: "dark", en: "cloud", cn: "cloud", gc: "gc", oc: "oc", ast: "oc", sc: "oc", ds: "oc" };
  const STAGE = { a: 0, ab: 1, b: 2, bc: 3, c: 4, cd: 5, d: 6, dm: 6, m: 6 };

  // Where the catalogue gives no usable type for a famous object.
  const OVERRIDES = { M82: "I0", NGC3034: "I0" };

  // classify(obj) -> { kind, arms, bar, bulge, pitch, q, pa, incl }. obj: { id, sub, hubble, majAx, minAx, pa }.
  function classify(obj) {
    const o = obj || {};
    const q = o.majAx > 0 && o.minAx > 0 ? Math.min(1, Math.max(0.05, o.minAx / o.majAx)) : 1;
    const incl = Math.acos(Math.sqrt(Math.min(1, Math.max(0, (q * q - 0.04) / 0.96)))) / DEG;
    const out = { id: o.id || "", kind: "disc", arms: 0, bar: false, bulge: 0.2, pitch: 0, q, pa: o.pa == null ? 0 : o.pa, incl };
    if (o.sub && o.sub !== "gx") {
      out.kind = NEBULA[o.sub] || "cloud";
      out.blueStars = o.sub === "cn";
      return out;
    }
    const h = String(OVERRIDES[String(o.id || "").replace(/\s+/g, "").toUpperCase()] || o.hubble || "").replace(/\(.*?\)/g, "").trim();
    let m;
    if (/^E-S0|^S0|^S(A|B|AB)0/.test(h)) { out.kind = "lenticular"; out.bulge = 0.4; }
    else if (/^c?E\d?$/.test(h)) { out.kind = "elliptical"; out.bulge = 1; return out; }
    else if (/^I(rr|m|0|B|AB)?m?$/.test(h)) out.kind = "irregular";
    else if ((m = h.match(/^S(AB|A|B)?(ab|bc|cd|dm|a|b|c|d|m)?$/)) && (m[1] || m[2])) {
      const stage = m[2] ? STAGE[m[2]] : 2;
      out.kind = "spiral";
      out.arms = 2;
      out.bar = m[1] === "B";
      out.pitch = 8 + (stage * 17) / 6;
      out.bulge = 0.42 - stage * 0.055;
    }
    if (q < 0.3) { out.kind = "edge"; out.arms = 0; out.bar = false; }
    return out;
  }

  // Smooth value noise in [0, 1] on an endless 64 x 64 lattice.
  function noise2(R) {
    const g = new Float32Array(4096);
    for (let i = 0; i < 4096; i++) g[i] = R();
    const at = (i, j) => g[((j & 63) << 6) | (i & 63)];
    return (x, y) => {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      const tx = u * u * (3 - 2 * u), ty = v * v * (3 - 2 * v);
      return (at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - ty) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * ty;
    };
  }

  /* ---------------- face-on samplers: each returns [a (along the major axis), b, depth, r, g, b, size] ---------------- */
  const tint = (R, c, v) => [c[0] + (R() - 0.5) * v, c[1] + (R() - 0.5) * v, c[2] + (R() - 0.5) * v].map((x) => Math.min(1, Math.max(0, x)));
  const CORE = [1, 0.95, 0.82], DUST = [0.2, 0.12, 0.08], WARM = [1, 0.83, 0.58], OLD = [0.93, 0.84, 0.72], PALE = [0.78, 0.79, 0.84], BLUE = [0.62, 0.74, 1], PINK = [1, 0.55, 0.66];

  function expDisc(R, scale) {
    let r;
    do { r = -scale * Math.log((R() + 1e-12) * (R() + 1e-12)); } while (r > 1.15);
    const t = R() * TAU;
    return [r * Math.cos(t), r * Math.sin(t)];
  }
  const dot = (R, a, b, d, c, size) => [a, b, d, ...tint(R, c, 0.1), size];

  function sampler(cls, R) {
    switch (cls.kind) {
      case "elliptical":
        return () => {
          const s = R() < 0.45 ? 0.1 : R() < 0.6 ? 0.25 : 0.48;
          return dot(R, gauss(R) * s, gauss(R) * s, gauss(R) * s, WARM, 0.8);
        };
      case "lenticular":
        return () => {
          if (R() < cls.bulge) return dot(R, gauss(R) * 0.13, gauss(R) * 0.13, gauss(R) * 0.08, WARM, 0.9);
          const p = expDisc(R, 0.24);
          return dot(R, p[0], p[1], 0, OLD, 0.8);
        };
      // A galaxy seen nearly edge-on is the same spiral, squeezed by its axis ratio; its dust is a ring in the disc, so
      // it reads as a dark lane from Earth and as a ring from other angles, never as a bar across the disc.
      case "edge":
      case "spiral": {
        const pitch = cls.pitch || 16, k = 1 / Math.tan(pitch * DEG), r0 = cls.bar ? 0.36 : 0.08, turn = R() * TAU * (cls.bar ? 0 : 1);
        const phase = (r, arm) => turn + Math.log(r / r0) * k * 0.8 + arm * Math.PI;
        const bulge = Math.max(0.08, cls.bulge);
        const at = (r, t, z, col, size) => dot(R, r * Math.cos(t), r * Math.sin(t), z, col, size);
        // Young stars come in associations strung raggedly along the two arms; a third of them sit in spurs between.
        const groups = [];
        for (let i = 0; i < 520; i++) {
          const r = r0 + Math.pow(R(), 1.05) * (1.05 - r0), spur = R() < 0.3;
          const t = phase(r, R() < 0.5 ? 0 : 1) + (spur ? 0.5 + R() * 1.9 : gauss(R) * (0.14 + 0.16 * r));
          groups.push({ x: r * Math.cos(t), y: r * Math.sin(t), r, t, s: 0.012 + R() * R() * (spur ? 0.035 : 0.065),
            col: R() < 0.07 ? PINK : R() < 0.55 ? BLUE : PALE, faint: spur });
        }
        return () => {
          const u = R();
          if (u < 0.06) return dot(R, gauss(R) * 0.04, gauss(R) * 0.04, gauss(R) * 0.03, CORE, 1.3); // the nucleus
          if (u < 0.06 + bulge * 0.6) return dot(R, gauss(R) * bulge * 0.36, gauss(R) * bulge * 0.36, gauss(R) * bulge * 0.2, WARM, 0.9);
          if (cls.bar && u < 0.19 + bulge * 0.6) return dot(R, (R() - 0.5) * 0.78, gauss(R) * 0.05, gauss(R) * 0.02, WARM, 1);
          if (cls.kind === "edge" && R() < 0.1) return at(0.62 + gauss(R) * 0.09, R() * TAU, 0.025, DUST, 1.5);
          const v = R();
          if (v < 0.4) {
            const c = groups[Math.floor(R() * groups.length)];
            return dot(R, c.x + gauss(R) * c.s, c.y + gauss(R) * c.s, gauss(R) * 0.012, c.col, c.faint ? 0.6 : 0.4 + Math.pow(R(), 6) * 1.6);
          }
          if (v < 0.5) { // the dust follows the inner edge of the associations, in broken pieces
            const c = groups[Math.floor(R() * groups.length)];
            return at(c.r * (0.97 + gauss(R) * 0.02), c.t + 0.3 + gauss(R) * 0.1, 0.02, DUST, 1.1);
          }
          if (v < 0.66) { // older light gathered in broad arms
            const r = r0 + Math.pow(R(), 1.3) * (1 - r0);
            return at(r, phase(r, R() < 0.5 ? 0 : 1) + gauss(R) * 0.45, gauss(R) * 0.015, PALE, 0.65);
          }
          const p = expDisc(R, 0.27);
          return dot(R, p[0], p[1], gauss(R) * 0.015, R() < 0.5 ? OLD : PALE, 0.6);
        };
      }
      case "irregular": {
        // A lopsided body with many star-forming patches of very different sizes, no centre and no arms.
        const clumps = [];
        for (let i = 0; i < 90; i++) clumps.push([gauss(R) * 0.36, gauss(R) * 0.3, 0.025 + R() ** 2 * 0.1, R() < 0.12 ? PINK : R() < 0.7 ? BLUE : PALE]);
        return () => {
          const u = R();
          if (u < 0.45) return dot(R, gauss(R) * 0.36 + 0.06, gauss(R) * 0.3, gauss(R) * 0.1, PALE, 0.6);
          if (u < 0.55) return dot(R, gauss(R) * 0.3 - 0.05, gauss(R) * 0.1, gauss(R) * 0.06, OLD, 0.7); // the old-star bar
          const c = clumps[Math.floor(R() ** 1.6 * clumps.length)];
          return dot(R, c[0] + gauss(R) * c[2], c[1] + gauss(R) * c[2], gauss(R) * 0.08, c[3], 0.4 + Math.pow(R(), 6) * 1.2);
        };
      }
      case "shell":
        return () => {
          if (R() < 0.55) {
            const t = R() * TAU, r = 0.78 + gauss(R) * 0.06;
            return dot(R, r * Math.cos(t), r * Math.sin(t), gauss(R) * 0.1, R() < 0.5 ? [0.45, 0.92, 0.86] : [0.95, 0.55, 0.5], 1);
          }
          const z = 2 * R() - 1, t = R() * TAU, s = Math.sqrt(1 - z * z), r = 1 + gauss(R) * 0.04;
          return dot(R, r * s * Math.cos(t), r * s * Math.sin(t), r * z, [0.5, 0.78, 0.9], 0.8);
        };
      case "filaments": {
        // A thin shell seen through: short strands lie mostly near the limb and run along it, with whole sectors missing.
        const wave = noise2(R), arcs = [];
        while (arcs.length < 620) {
          const t = R() * TAU, inner = R() < 0.22, z = inner ? (R() - 0.5) * 1.8 : gauss(R) * 0.34;
          if (Math.abs(z) > 0.9 || wave(Math.cos(t) * 1.7, Math.sin(t) * 1.7) < 0.42 * R() + 0.3) continue; // a gap
          const tilt = gauss(R) * 0.35;
          arcs.push({ t, z, tilt, weight: inner ? 0.45 : 0.9, len: 0.12 + R() * R() * 0.6, f: 10 + R() * 22, ph: R() * TAU, amp: 0.004 + R() * 0.018,
            lift: gauss(R) * 0.045, col: wave(Math.cos(t) * 3 + 7, Math.sin(t) * 3) < 0.5 ? [1, 0.46, 0.4] : [0.46, 0.84, 0.95] });
        }
        const radius = (t) => 0.86 + 0.26 * wave(Math.cos(t) * 2.3 + 11, Math.sin(t) * 2.3); // the rim is not a circle
        return () => {
          if (R() < 0.05) { // very faint gas filling the shell
            const z = 2 * R() - 1, t = R() * TAU, q = Math.sqrt(1 - z * z), r = radius(t) * (0.93 + gauss(R) * 0.05);
            return dot(R, r * q * Math.cos(t), r * q * Math.sin(t), r * z, [0.6, 0.55, 0.72], 0.4);
          }
          const f = arcs[Math.floor(R() * arcs.length)], k = (R() - 0.5) * f.len, t = f.t + k;
          const r = radius(t) * Math.sqrt(1 - f.z * f.z) + f.lift + k * f.tilt * 0.3
            + f.amp * (Math.sin(k * f.f + f.ph) + 0.6 * Math.sin(k * f.f * 2.9 + f.ph * 3)) + gauss(R) * 0.002;
          return dot(R, r * Math.cos(t), r * Math.sin(t), f.z, f.col, f.weight * (1 - 1.6 * Math.abs(k) / f.len));
        };
      }
      case "reflection": {
        const stars = [[gauss(R) * 0.2, gauss(R) * 0.2], [gauss(R) * 0.3, gauss(R) * 0.3]];
        let i = 0;
        return () => {
          if (i++ < stars.length) return [stars[i - 1][0], stars[i - 1][1], 0, 0.92, 0.95, 1, 3];
          const s = stars[Math.floor(R() * stars.length)], w = R() < 0.6 ? 0.2 : 0.42;
          return dot(R, s[0] + gauss(R) * w, s[1] + gauss(R) * w, gauss(R) * w, [0.45, 0.62, 1], 0.9);
        };
      }
      case "cloud": {
        // Gas clumped by fractal noise inside a ragged outline, crossed by dark dust lanes.
        const gas = noise2(R), dust = noise2(R), hue = noise2(R);
        const fbm = (n, x, y) => 0.55 * n(x, y) + 0.3 * n(x * 2.3 + 5, y * 2.3) + 0.15 * n(x * 5.1, y * 5.1 + 3);
        let young = cls.blueStars ? 14 : 0; // a handful of illustrative young stars, whatever the point count
        return () => {
          let a, b, rho, lane;
          do {
            a = (R() - 0.5) * 2.6; b = (R() - 0.5) * 2.6;
            const wa = a + (fbm(gas, a * 1.6 + 9, b * 1.6) - 0.5) * 0.9, wb = b + (fbm(gas, a * 1.6, b * 1.6 + 9) - 0.5) * 0.9;
            const env = Math.exp(-(wa * wa + wb * wb) * 2.4) * Math.max(0, 1 - ((a * a + b * b) / 1.44) ** 2);
            const g = Math.max(0, fbm(gas, wa * 2.6, wb * 2.6) - 0.3) * 1.9;
            lane = Math.max(0, 1 - Math.abs(fbm(dust, wa * 2.1 + 2, wb * 2.1) - 0.5) * 16) * env;
            rho = Math.max(env * g * g * 1.6, lane * 0.45);
          } while (R() > rho);
          const d = gauss(R) * 0.14;
          if (young > 0 && young--) return [a * 0.6, b * 0.6, d, 0.75, 0.85, 1, 2.2];
          if (R() < lane * 1.5) return dot(R, a, b, d, [0.17, 0.08, 0.08], 1.5);
          const h = fbm(hue, a * 1.8, b * 1.8);
          return dot(R, a, b, d, h > 0.57 ? [0.56, 0.74, 0.86] : h < 0.42 ? [0.72, 0.28, 0.3] : [0.94, 0.52, 0.5], 0.9);
        };
      }
      case "dark": {
        const lobes = [];
        for (let i = 0; i < 9; i++) lobes.push({ a: gauss(R) * 0.36, b: gauss(R) * 0.36, d: gauss(R) * 0.2, sa: 0.06 + R() * 0.25, sb: 0.05 + R() * 0.16, t: R() * Math.PI });
        return () => {
          const l = lobes[Math.floor(R() * R() * lobes.length)], x = gauss(R) * l.sa, y = gauss(R) * l.sb;
          const a = l.a + x * Math.cos(l.t) - y * Math.sin(l.t), b = l.b + x * Math.sin(l.t) + y * Math.cos(l.t);
          return dot(R, a, b, l.d + gauss(R) * 0.05, [0.05, 0.035, 0.03], 1.2);
        };
      }
      case "gc": {
        // King (1962) surface density, core radius 0.15, tidal radius 1
        const rc = 0.15, edge = 1 / Math.sqrt(1 + 1 / (rc * rc));
        const f = (r) => r * (1 / Math.sqrt(1 + (r / rc) ** 2) - edge) ** 2;
        let top = 0;
        for (let r = 0.01; r < 1; r += 0.01) top = Math.max(top, f(r));
        return () => {
          let r;
          do { r = R(); } while (R() * top > f(r));
          const t = R() * TAU;
          return dot(R, r * Math.cos(t), r * Math.sin(t), gauss(R) * (rc + r * 0.4), R() < 0.12 ? [1, 0.72, 0.5] : R() < 0.1 ? BLUE : [1, 0.93, 0.8], 0.7 + Math.pow(R(), 8) * 1.5);
        };
      }
      case "oc":
        return () => {
          const r = Math.sqrt(R()), t = R() * TAU;
          return dot(R, r * Math.cos(t), r * Math.sin(t), (R() - 0.5) * 1.6, R() < 0.7 ? [0.8, 0.87, 1] : [1, 0.88, 0.68], 0.8 + Math.pow(R(), 4) * 2.2);
        };
      default: // plain faint disc
        return () => {
          const p = expDisc(R, 0.25);
          return dot(R, p[0], p[1], 0, PALE, 0.7);
        };
    }
  }

  const DISCS = { spiral: 1, lenticular: 1, edge: 1, disc: 1 };

  function points(cls, n, seed) {
    if (cls.kind === "stars") return cls.points;
    const R = rng(seed == null ? seedOf(cls.id) : (seedOf(cls.id) ^ Math.imul(seed + 1, 0x9e3779b1)) >>> 0);
    const next = sampler(cls, R);
    const raw = [];
    let ma = 0, mb = 0;
    for (let i = 0; i < n; i++) { const p = next(); raw.push(p); ma += p[0] / n; mb += p[1] / n; }
    // Make the second moments round, so that squeezing by q gives exactly the catalogue outline. Not for a broken
    // shell: its gaps are wanted, and re-centring would drag the rim across the middle.
    const asIs = cls.kind === "filaments";
    if (asIs) ma = mb = 0;
    let saa = 0, sbb = 0, sab = 0;
    for (const p of raw) { p[0] -= ma; p[1] -= mb; saa += (p[0] * p[0]) / n; sbb += (p[1] * p[1]) / n; sab += (p[0] * p[1]) / n; }
    const root = Math.sqrt(Math.max(1e-12, saa * sbb - sab * sab)), t = Math.sqrt(saa + sbb + 2 * root) || 1;
    const det = root || 1;
    const i00 = asIs ? 1 : (sbb + root) / (t * det), i11 = asIs ? 1 : (saa + root) / (t * det), i01 = asIs ? 0 : -sab / (t * det);
    const radii = new Float64Array(n);
    raw.forEach((p, i) => {
      const a = i00 * p[0] + i01 * p[1], b = i01 * p[0] + i11 * p[1];
      p[0] = a; p[1] = b; radii[i] = Math.hypot(a, b);
    });
    const scale = 1 / (radii.sort()[Math.floor((n - 1) * 0.98)] || 1);
    const sp = Math.sin(cls.pa * DEG), cp = Math.cos(cls.pa * DEG);
    const tanI = Math.tan(Math.min(85, cls.incl) * DEG);
    const out = new Float32Array(n * STRIDE);
    raw.forEach((p, i) => {
      const a = p[0] * scale, b = p[1] * scale * cls.q;
      let z = p[2] * scale;
      if (DISCS[cls.kind]) z = b * tanI + p[2] * scale + (R() - 0.5) * 0.03;
      // major axis points (west, north) = (-sin pa, cos pa); minor axis = (cos pa, sin pa)
      out.set([-a * sp + b * cp, a * cp + b * sp, z, p[3], p[4], p[5], p[6]], i * STRIDE);
    });
    return out;
  }

  /* ---------------- 2D picture: RGBA with straight alpha, north up, east left, transparent border ---------------- */
  const FILL = 0.44; // semi-major axis as a share of the picture width

  function blur(src, w, ch, rad) {
    if (rad < 1) return src;
    const pass = (from, step, line) => {
      const to = new Float32Array(from.length);
      for (let l = 0; l < w; l++) {
        for (let c = 0; c < ch; c++) {
          let s = 0;
          const at = (i) => (i < 0 || i >= w ? 0 : from[(l * line + i * step) * ch + c]);
          for (let i = -rad; i <= rad; i++) s += at(i);
          for (let i = 0; i < w; i++) {
            to[(l * line + i * step) * ch + c] = s / (2 * rad + 1);
            s += at(i + rad + 1) - at(i - rad);
          }
        }
      }
      return to;
    };
    return pass(pass(src, 1, w), w, 1);
  }

  const POINTLIKE = { gc: 1, oc: 1, stars: 1 };
  const SMOOTH = { elliptical: 1, lenticular: 1, disc: 1, edge: 1 };

  function raster(cls, px) {
    const w = Math.max(8, Math.round(px));
    const soft = new Float32Array(w * w * 4);
    const data = new Uint8ClampedArray(w * w * 4);
    const stars = cls.kind === "stars";
    const n = stars ? 0 : cls.kind === "oc" ? 70 : cls.kind === "gc" ? 2600 : Math.min(60000, Math.max(3000, w * w));
    const pts = stars ? cls.points : points(cls, n, 1);
    const half = w / 2, unit = w * (stars ? 0.47 : FILL);
    const add = (x, y, r, g, b, k) => {
      if (x < 0 || y < 0 || x >= w || y >= w) return;
      const o = (y * w + x) * 4;
      soft[o] += r * k; soft[o + 1] += g * k; soft[o + 2] += b * k; soft[o + 3] += k;
    };
    if (!POINTLIKE[cls.kind]) for (let i = 0; i < pts.length; i += STRIDE) {
      const x = half + pts[i] * unit - 0.5, y = half - pts[i + 1] * unit - 0.5, x0 = Math.floor(x), y0 = Math.floor(y);
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        add(x0 + dx, y0 + dy, pts[i + 3], pts[i + 4], pts[i + 5], pts[i + 6] * (dx ? x - x0 : 1 - (x - x0)) * (dy ? y - y0 : 1 - (y - y0)));
      }
    }
    if (stars && cls.halo) {
      // illustrative reflection dust: wide, faint and streaked, around the brightest members
      for (const s of cls.stars) {
        if (s.mag > 5) continue;
        const cx = half + s.x * unit, cy = half - s.y * unit, rad = unit * 0.24 * (1 - (s.mag - 2.8) / 5);
        const R = rng(seedOf(cls.id + s.mag));
        for (let y = Math.floor(cy - rad * 2); y <= cy + rad * 2; y++) for (let x = Math.floor(cx - rad * 2); x <= cx + rad * 2; x++) {
          const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (rad * rad);
          const along = (x - cx) * 0.45 + (y - cy), streak = 0.65 + 0.35 * Math.sin((along / w) * 190 + s.mag * 5);
          add(x, y, 0.5, 0.66, 1, Math.exp(-d2 * 2) * streak * (0.85 + 0.3 * R()) * 0.3);
        }
      }
    }
    const rad = Math.max(1, Math.round(w / (SMOOTH[cls.kind] ? 34 : cls.kind === "shell" ? 150 : cls.kind === "filaments" ? 230 : cls.kind === "cloud" ? 120 : 90)));
    const glow = stars ? blur(soft, w, 4, Math.round(w / 90)) : blur(blur(soft, w, 4, rad), w, 4, rad);
    const dens = [];
    for (let o = 3; o < glow.length; o += 4) if (glow[o] > 1e-4) dens.push(glow[o]);
    dens.sort((a, b) => a - b);
    const ref = stars ? 1 : dens.length ? dens[Math.floor(dens.length * 0.97)] : 1;
    const gain = cls.kind === "dark" ? 2.4 : cls.kind === "disc" ? 0.8 : stars ? 1 : 1.7;
    const peak = cls.kind === "disc" ? 0.6 : stars ? 0.55 : 0.95;
    const curve = cls.kind === "elliptical" || cls.kind === "lenticular" ? 0.6 : 0.9;
    const galaxy = SMOOTH[cls.kind] || cls.kind === "spiral" || cls.kind === "irregular";
    const sp = Math.sin((cls.pa || 0) * DEG), cp = Math.cos((cls.pa || 0) * DEG);
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      if (glow[o + 3] <= 1e-4) continue;
      let a = peak * (1 - Math.exp(-gain * Math.pow(glow[o + 3] / ref, curve)));
      if (galaxy || cls.kind === "cloud") {
        const x = (i + 0.5 - half) / unit, y = (half - j - 0.5) / unit;
        const r = Math.hypot(-x * sp + y * cp, (x * cp + y * sp) / Math.max(0.12, cls.q));
        a *= 1 - Math.min(1, Math.max(0, (r - 0.8) / 0.32));
      }
      data[o] = (glow[o] / glow[o + 3]) * 255; data[o + 1] = (glow[o + 1] / glow[o + 3]) * 255;
      data[o + 2] = (glow[o + 2] / glow[o + 3]) * 255; data[o + 3] = a * 255;
    }
    // stars are stamped one by one over the glow
    for (let i = 0; i < pts.length; i += STRIDE) {
      const size = pts[i + 6];
      if (!POINTLIKE[cls.kind] && size < 2) continue;
      const x = half + pts[i] * unit, y = half - pts[i + 1] * unit;
      const s = Math.max(0.75, (size * w) / 330), strength = Math.min(1, 0.35 + size * 0.3);
      for (let yy = Math.floor(y - s * 2); yy <= y + s * 2; yy++) for (let xx = Math.floor(x - s * 2); xx <= x + s * 2; xx++) {
        if (xx < 0 || yy < 0 || xx >= w || yy >= w) continue;
        const sa = strength * Math.min(1, 1.3 * Math.exp(-((xx + 0.5 - x) ** 2 + (yy + 0.5 - y) ** 2) / (s * s)));
        if (sa < 0.01) continue;
        const o = (yy * w + xx) * 4, a = data[o + 3] / 255, t = sa + a * (1 - sa);
        for (let c = 0; c < 3; c++) data[o + c] = (data[o + c] * a * (1 - sa) + pts[i + 3 + c] * 255 * sa) / t;
        data[o + 3] = t * 255;
      }
    }
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      const edge = Math.min(i, j, w - 1 - i, w - 1 - j);
      data[(j * w + i) * 4 + 3] *= Math.min(1, edge / (w * 0.04));
    }
    return { width: w, height: w, data };
  }

  /* ---------------- cached canvas for the 2D sky ---------------- */
  const LRU = 200;
  const cache = new Map();
  let factory = null;
  function setCanvasFactory(f) { factory = f; cache.clear(); }
  function makeCanvas(w, h) {
    if (factory) return factory(w, h);
    if (typeof global.OffscreenCanvas === "function") return new global.OffscreenCanvas(w, h);
    if (!global.document) return null;
    const c = global.document.createElement("canvas");
    c.width = w; c.height = h;
    return c;
  }

  // sprite(cls, px): the object spans FILL * 2 of the canvas width along its major axis.
  function sprite(cls, px) {
    const w = Math.max(8, Math.round(px));
    const key = [cls.id, cls.kind, cls.q, cls.pa, cls.arms, cls.bar, w].join("|");
    let c = cache.get(key);
    if (c) { cache.delete(key); cache.set(key, c); return c; }
    c = makeCanvas(w, w);
    if (!c) return null;
    const ctx = c.getContext("2d"), img = ctx.createImageData(w, w);
    img.data.set(raster(cls, w).data);
    ctx.putImageData(img, 0, 0);
    cache.set(key, c);
    if (cache.size > LRU) cache.delete(cache.keys().next().value);
    return c;
  }

  /* ---------------- clusters drawn from their real stars ---------------- */
  // Centres: OpenNGC (Mel022, NGC0869).
  const FIELDS = {
    M45: { ra: 56.8692, dec: 24.1053, radius: 1.2, halo: true, note: { vi: "quầng bụi minh hoạ", en: "dust halo illustrative" } },
    NGC869: { ra: 34.744, dec: 57.1172, radius: 0.6, halo: false, note: null },
  };

  // B-V colour index to RGB (display approximation).
  function bvColor(bv) {
    const stops = [[-0.3, [0.64, 0.73, 1]], [0, [0.8, 0.86, 1]], [0.4, [0.98, 0.97, 1]], [0.8, [1, 0.92, 0.77]], [1.4, [1, 0.78, 0.55]], [2, [1, 0.62, 0.38]]];
    const v = Math.min(2, Math.max(-0.3, Number.isFinite(bv) ? bv : 0.4));
    let i = 1;
    while (v > stops[i][0]) i++;
    const [x0, c0] = stops[i - 1], [x1, c1] = stops[i], t = (v - x0) / (x1 - x0);
    return c0.map((c, j) => c + (c1[j] - c) * t);
  }

  // fromStars(id, SkyHygIndex.rows) -> { kind:"stars", id, stars, points, halo, note, radiusDeg } or null.
  function fromStars(id, hygRows) {
    const f = FIELDS[id];
    if (!f) return null;
    const cosd = Math.cos(f.dec * DEG), stars = [];
    for (const line of String(hygRows).split("\n")) {
      const c = line.split("|");
      const dy = +c[5] - f.dec;
      if (Math.abs(dy) > f.radius || c[5] === "") continue;
      const dx = (((+c[4] - f.ra + 540) % 360) - 180) * cosd; // east positive
      if (Math.hypot(dx, dy) > f.radius) continue;
      stars.push({ x: -dx / f.radius, y: dy / f.radius, mag: +c[6], bv: c[9] === "" || c[9] == null ? NaN : +c[9] });
    }
    const pts = new Float32Array(stars.length * STRIDE);
    stars.forEach((s, i) => {
      const size = Math.max(0.55, 3.6 - (s.mag - 2.8) * 0.42);
      pts.set([s.x, s.y, 0, ...bvColor(s.bv), size], i * STRIDE);
    });
    return { kind: "stars", id, q: 1, pa: 0, arms: 0, bar: false, stars, points: pts, halo: f.halo, note: f.note, radiusDeg: f.radius };
  }

  const api = { STRIDE, FILL, seedOf, classify, points, raster, sprite, setCanvasFactory, fromStars };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.DsoMorph = api;
})(typeof window !== "undefined" ? window : globalThis);
