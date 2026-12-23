/* SkyCosmosArt (SKY-137): the pictures SkyCosmosView composes each frame, painted once into small canvases and reused
   (no gradients or noise per frame): gas clouds, the cosmic web, the mottled background light, galaxies, stars, glows and
   film grain. Noise is added to every soft ramp so that upscaling shows no colour bands. Everything is an illustration:
   the shapes are invented, from a fixed seed. Sprites are made on first use. Browser only (window.SkyCosmosArt). */
(function (global) {
  "use strict";
  const TAU = 6.283185307;
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
  const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const smooth = (a, b, x) => { const f = clamp01((x - a) / (b - a)); return f * f * (3 - 2 * f); };
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h || w; return c; };
  const cache = new Map();
  const memo = (key, make) => { let v = cache.get(key); if (!v) { v = make(); cache.set(key, v); } return v; };

  /* ---------------- noise ---------------- */
  function noiseFn(seed) {
    const R = rng(seed), P = new Float32Array(65536);
    for (let i = 0; i < P.length; i++) P[i] = R();
    return (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const at = (i, j) => P[((j & 255) << 8) | (i & 255)];
      const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    };
  }
  const fbm = (n, x, y, oct) => { let s = 0, amp = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += amp * n(x * f + i * 17.3, y * f + i * 9.1); amp *= 0.5; f *= 2.03; } return s / (1 - Math.pow(0.5, oct)); };
  /* a cloudy field 0..1, bent by itself so it has wisps and hollows instead of round blobs */
  const field = (seed, size, scale) => memo(`field:${seed}:${size}:${scale}`, () => {
    const n = noiseFn(seed), out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size * scale, v = y / size * scale;
        const qx = fbm(n, u, v, 4), qy = fbm(n, u + 5.2, v + 1.3, 4);
        out[y * size + x] = fbm(n, u + 2.6 * qx, v + 2.6 * qy, 5);
      }
    }
    return out;
  });
  /* field -> picture: stops = [[value, r, g, b, alpha 0..1]], dithered */
  function paint(f, size, stops, seed) {
    const c = canvas(size), g = c.getContext("2d"), img = g.createImageData(size, size), d = img.data, R = rng(seed || 3);
    for (let i = 0; i < f.length; i++) {
      const v = f[i];
      let k = 1;
      while (k < stops.length - 1 && v > stops[k][0]) k++;
      const a = stops[k - 1], b = stops[k], t = clamp01((v - a[0]) / (b[0] - a[0])), n = R() + R() - 1;
      for (let j = 0; j < 3; j++) d[i * 4 + j] = a[j + 1] + (b[j + 1] - a[j + 1]) * t + n * 3;
      d[i * 4 + 3] = (a[4] + (b[4] - a[4]) * t) * 255 + n * 2.5;
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  const GAS = {
    /* cool gas of the web: deep indigo, steel blue, a little teal where it is densest */
    web: [11, 3.2, [[0.3, 14, 18, 52, 0], [0.48, 38, 40, 110, 0.35], [0.6, 54, 86, 160, 0.6], [0.72, 70, 150, 172, 0.8], [0.9, 190, 220, 230, 0.95]]],
    /* ionised gas round the first stars: violet to rose */
    ion: [23, 4.1, [[0.36, 30, 12, 60, 0], [0.52, 78, 34, 130, 0.3], [0.63, 150, 62, 160, 0.55], [0.75, 224, 116, 160, 0.7], [0.9, 255, 214, 220, 0.85]]],
    /* the background light cooling from orange to dull red */
    ember: [37, 3.6, [[0.3, 50, 8, 10, 0], [0.46, 110, 26, 14, 0.5], [0.6, 176, 60, 22, 0.75], [0.72, 232, 122, 48, 0.9], [0.9, 255, 204, 130, 1]]],
    /* patches of the opaque plasma, drawn over its blackbody colour */
    light: [41, 7, [[0.46, 255, 244, 214, 0], [0.6, 255, 246, 220, 0.3], [0.78, 255, 253, 244, 0.85], [0.95, 255, 255, 255, 1]]],
    dark: [53, 6, [[0.46, 110, 30, 6, 0], [0.6, 120, 34, 8, 0.3], [0.78, 80, 16, 4, 0.75], [0.95, 50, 8, 0, 0.9]]],
  };
  const gas = (kind) => memo("gas:" + kind, () => { const [seed, scale, stops] = GAS[kind]; return paint(field(seed, 384, scale), 384, stops, seed); });

  /* a soft round light: gaussian falloff with noise, so no rings */
  const glow = (rgb) => memo("glow:" + rgb, () => {
    const S = 96, c = canvas(S), g = c.getContext("2d"), img = g.createImageData(S, S), d = img.data, R = rng(5), col = rgb.split(",").map(Number);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, r2 = Math.pow((x + 0.5) / S * 2 - 1, 2) + Math.pow((y + 0.5) / S * 2 - 1, 2);
      const a = Math.max(0, Math.exp(-r2 * 4.2) - 0.015) / 0.985;
      for (let j = 0; j < 3; j++) d[i + j] = col[j];
      d[i + 3] = a * 255 + (a > 0 ? (R() - 0.5) * 3 : 0);
    }
    g.putImageData(img, 0, 0);
    return c;
  });
  const stamp = (g, img, x, y, r, a) => { g.globalAlpha = a; g.drawImage(img, x - r, y - r, r * 2, r * 2); };

  /* a bright star: hard core, halo and faint diffraction spikes */
  const star = (rgb) => memo("star:" + rgb, () => {
    const S = 96, c = canvas(S), g = c.getContext("2d"), m = S / 2;
    g.globalCompositeOperation = "lighter";
    stamp(g, glow(rgb), m, m, m, 0.55);
    stamp(g, glow(rgb), m, m, m * 0.36, 0.95);
    for (const [w, h] of [[S, 2], [2, S]]) { g.save(); g.translate(m, m); g.scale(w / S, h / S); stamp(g, glow(rgb), 0, 0, m, 0.9); g.restore(); }
    stamp(g, glow("255,255,255"), m, m, m * 0.18, 1);
    return c;
  });

  /* the bubble of ionised gas round a young cluster: a ragged, clumpy shell rather than a disc */
  const bubble = (i) => memo("bubble:" + i, () => {
    const S = 192, base = field(61 + i, S, 5), f = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const r = Math.hypot((x + 0.5) / S * 2 - 1, (y + 0.5) / S * 2 - 1), v = base[y * S + x];
      f[y * S + x] = clamp01((v - 0.25) * 1.9) * (1 - smooth(0.35 + v * 0.55, 1, r)) * (0.55 + 0.75 * smooth(0.1, 0.62, r));
    }
    return paint(f, S, [[0.02, 50, 30, 120, 0], [0.25, 96, 70, 180, 0.35], [0.55, 178, 110, 200, 0.65], [0.95, 255, 200, 230, 0.9]], 70 + i);
  });

  /* ---- galaxies, seen face on (the view tilts and turns them) ---- */
  function spiral(g, S, o) {
    const R = rng(o.seed), m = S / 2, K = S / 256;
    const at = (arm, f, spread) => {
      const th = arm * TAU / o.arms + o.wind * Math.log(0.12 + f) + (R() - 0.5) * spread, r = f * m * 0.9 + (R() - 0.5) * spread * m * 0.09;
      return [m + Math.cos(th) * r, m + Math.sin(th) * r];
    };
    g.globalCompositeOperation = "lighter";
    stamp(g, glow(o.disc), m, m, m * 0.98, 0.34);
    for (let i = 0; i < 520; i++) { const f = Math.pow(R(), 0.8), p = at(i % o.arms, f, 0.55); stamp(g, glow(o.arm), p[0], p[1], (7 + R() * 9) * K, 0.11 * (1 - f * 0.55)); }
    for (let i = 0; i < (o.stars || 1500); i++) {
      const f = Math.pow(R(), 0.75), p = at(i % o.arms, f, i % 4 ? 0.6 : 2.4);
      g.globalAlpha = (0.3 + R() * 0.7) * (1 - f * 0.55);
      g.fillStyle = R() < 0.55 ? "rgb(" + o.arm + ")" : "rgb(255,238,214)";
      const s = (R() < 0.04 ? 2.4 : 1.2) * K;
      g.fillRect(p[0], p[1], s, s);
    }
    /* dust lanes hug the inner edge of each arm */
    g.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 260; i++) { const f = 0.1 + R() * 0.7, arm = i % o.arms, th = arm * TAU / o.arms + o.wind * Math.log(0.12 + f) - 0.34 + (R() - 0.5) * 0.18; stamp(g, glow("12,8,14"), m + Math.cos(th) * f * m * 0.9, m + Math.sin(th) * f * m * 0.9, (3 + R() * 6) * K, 0.32); }
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 46; i++) { const p = at(i % o.arms, 0.22 + R() * 0.6, 0.3); stamp(g, glow(i % 3 ? "255,128,170" : "150,200,255"), p[0], p[1], (2.5 + R() * 3.5) * K, 0.75); }
    if (o.bar) { g.save(); g.translate(m, m); g.rotate(o.wind * Math.log(0.3)); g.scale(1, 0.34); stamp(g, glow("255,214,160"), 0, 0, m * 0.36, 0.8); g.restore(); }
    const hot = o.soft ? 0.62 : 1;   // the large pictures keep detail in the middle
    stamp(g, glow(o.core), m, m, m * 0.34, 0.85 * hot);
    stamp(g, glow(o.core), m, m, m * 0.15, 0.95 * hot);
    stamp(g, glow("255,250,238"), m, m, m * 0.06, hot);
  }
  function elliptical(g, S, seed) {
    const R = rng(seed), m = S / 2;
    g.globalCompositeOperation = "lighter";
    stamp(g, glow("255,206,150"), m, m, m, 0.45);
    stamp(g, glow("255,218,170"), m, m, m * 0.55, 0.75);
    stamp(g, glow("255,240,214"), m, m, m * 0.2, 0.9);
    g.fillStyle = "rgb(255,226,190)";
    for (let i = 0; i < 700; i++) { const r = Math.pow(R(), 1.7) * m * 0.8, th = R() * TAU; g.globalAlpha = 0.18 + R() * 0.45; g.fillRect(m + Math.cos(th) * r, m + Math.sin(th) * r, 1.2, 1.2); }
  }
  function irregular(g, S, seed) {
    const R = rng(seed), m = S / 2;
    g.globalCompositeOperation = "lighter";
    const knots = [];
    for (let i = 0; i < 7; i++) knots.push([m + (R() - 0.5) * S * 0.5, m + (R() - 0.5) * S * 0.32]);
    for (const [x, y] of knots) { stamp(g, glow("96,140,255"), x, y, S * (0.14 + R() * 0.14), 0.34); stamp(g, glow(R() < 0.3 ? "255,130,180" : "180,215,255"), x, y, S * (0.03 + R() * 0.05), 0.95); }
    g.fillStyle = "rgb(214,232,255)";
    for (let i = 0; i < 420; i++) { const k = knots[i % knots.length]; g.globalAlpha = 0.25 + R() * 0.7; g.fillRect(k[0] + (R() - 0.5) * (R() * S * 0.3), k[1] + (R() - 0.5) * (R() * S * 0.22), 1.3, 1.3); }
  }
  const SPIRALS = [
    { seed: 101, arms: 2, wind: 2.5, arm: "150,186,255", disc: "120,130,200", core: "255,222,168" },
    { seed: 202, arms: 3, wind: 1.9, arm: "170,204,255", disc: "110,140,210", core: "255,232,190" },
    { seed: 303, arms: 2, wind: 3.4, arm: "196,200,240", disc: "150,130,180", core: "255,212,156", bar: true },
    { seed: 404, arms: 4, wind: 2.2, arm: "140,190,255", disc: "100,120,190", core: "255,226,180" },
  ];
  /* kind 0..3 spiral, 4..5 elliptical, 6..7 young irregular */
  const galaxy = (kind) => memo("galaxy:" + kind, () => {
    const c = canvas(192), g = c.getContext("2d");
    if (kind < 4) spiral(g, 192, SPIRALS[kind]); else if (kind < 6) elliptical(g, 192, 500 + kind); else irregular(g, 192, 600 + kind);
    return c;
  });
  /* our galaxy (barred, four arms) large; `old` is the same with only red stars left */
  const milkyWay = (old) => memo("milkyway:" + !!old, () => {
    const c = canvas(640), g = c.getContext("2d");
    spiral(g, 640, old ? { seed: 7, arms: 4, wind: 2.6, arm: "255,152,104", disc: "150,80,60", core: "255,176,120", bar: true, stars: 7000, soft: true }
      : { seed: 7, arms: 4, wind: 2.6, arm: "164,194,255", disc: "132,128,196", core: "255,220,166", bar: true, stars: 9000, soft: true });
    return c;
  });
  const andromeda = () => memo("andromeda", () => { const c = canvas(384), g = c.getContext("2d"); spiral(g, 384, { seed: 31, arms: 2, wind: 4.2, arm: "190,186,255", disc: "150,130,200", core: "255,230,196", stars: 4000, soft: true }); return c; });

  /* thousands of far, tiny galaxies: the depth behind the near ones */
  const deepField = () => memo("deep", () => {
    const S = 512, c = canvas(S), g = c.getContext("2d"), R = rng(808), tint = ["190,210,255", "255,226,190", "255,180,150", "225,225,235"];
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 520; i++) {
      const x = R() * S, y = R() * S, col = tint[(R() * 4) | 0];
      g.save(); g.translate(x, y); g.rotate(R() * TAU); g.scale(1, 0.3 + R() * 0.7);
      stamp(g, glow(col), 0, 0, 1.2 + Math.pow(R(), 5) * 7, 0.25 + R() * 0.55);
      g.restore();
    }
    return c;
  });

  /* the cosmic web: curved threads of many small soft lights between neighbouring knots, brighter at the knots */
  const web = (nodes) => memo("web", () => {
    const S = 768, c = canvas(S), g = c.getContext("2d"), R = rng(909), n = noiseFn(910);
    g.globalCompositeOperation = "lighter";
    const all = nodes.map((q) => ({ x: q.x, y: q.y, m: q.m }));
    for (let i = 0; i < 40; i++) all.push({ x: R(), y: R(), m: 0.2 });
    const done = new Set(), thread = glow("96,124,220"), bright = glow("174,200,255");
    all.forEach((a, i) => {
      all.map((b, j) => [Math.hypot(a.x - b.x, a.y - b.y), j]).filter(([, j]) => j !== i).sort((p, q) => p[0] - q[0]).slice(0, 3).forEach(([len, j]) => {
        const key = Math.min(i, j) + ":" + Math.max(i, j);
        if (done.has(key) || len > 0.36) return;
        done.add(key);
        const b = all[j], bend = (R() - 0.5) * len * 0.7, mx = (a.x + b.x) / 2 - (b.y - a.y) / len * bend, my = (a.y + b.y) / 2 + (b.x - a.x) / len * bend;
        const steps = Math.round(len * 620);
        for (let k = 0; k < steps; k++) {
          const f = k / steps, q = 1 - f, x = (q * q * a.x + 2 * q * f * mx + f * f * b.x) * S, y = (q * q * a.y + 2 * q * f * my + f * f * b.y) * S;
          const wob = (n(k * 0.11, i * 3 + j) - 0.5) * 22, end = Math.abs(f - 0.5) * 2, lump = n(k * 0.07 + 40, j);
          stamp(g, thread, x + wob + (R() - 0.5) * 9, y - wob * 0.7 + (R() - 0.5) * 9, 2.5 + lump * 9 * (0.4 + end), 0.045 + lump * lump * 0.13);
          if (R() < 0.12) stamp(g, bright, x + wob + (R() - 0.5) * 16, y - wob * 0.7 + (R() - 0.5) * 16, 1 + R() * 1.8, 0.4 + R() * 0.5);
        }
      });
    });
    all.forEach((a) => { stamp(g, thread, a.x * S, a.y * S, 18 + a.m * 16, 0.4); stamp(g, bright, a.x * S, a.y * S, 5 + a.m * 6, 0.55); });
    return c;
  });

  /* film grain, drawn 1:1 over everything: breaks up whatever banding the screen still shows */
  const grain = () => memo("grain", () => {
    const S = 160, c = canvas(S), g = c.getContext("2d"), img = g.createImageData(S, S), d = img.data, R = rng(17);
    for (let i = 0; i < S * S; i++) { const v = R() < 0.5 ? 0 : 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = R() * 12; }
    g.putImageData(img, 0, 0);
    return c;
  });
  /* darker corners give the flat screen some depth */
  const vignette = () => memo("vignette", () => {
    const S = 128, f = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) f[y * S + x] = Math.hypot((x + 0.5) / S * 2 - 1, (y + 0.5) / S * 2 - 1) / 1.414;
    return paint(f, S, [[0.35, 1, 1, 6, 0], [0.7, 1, 1, 6, 0.22], [1, 1, 1, 6, 0.62]], 19);
  });

  global.SkyCosmosArt = { rng, gas, glow, star, bubble, galaxy, milkyWay, andromeda, deepField, web, grain, vignette };
})(typeof window !== "undefined" ? window : globalThis);
