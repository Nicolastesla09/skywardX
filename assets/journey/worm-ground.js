/* SKY-182 chapter 3: the ground of the two made-up worlds. Pure (no THREE, no DOM), so tests run it under node.
   u is metres right of the middle line, s metres from the start of the scene, heights are metres above the sea
   (coast) or above the lava river (fire). The middle line is straight in both worlds: the winding is in the land.
   The same numbers are drawn (worm-worlds.js, tools/models/journey/build_worm.py) and collided with. */
(function (global) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
  const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.13 + 17, y * 2.13 + 5) * 0.29 + noise(x * 4.51 + 3, y * 4.51 + 29) * 0.16;

  /* the flight line over the sea and the widest the ship may stray from it */
  const LINE = 22, HALF = 40, LENGTH = 4600, SHIP_WIDE = 10;

  /* ---------------- headlands: cliffs that come out to the edge of the lane ---------------- */
  const HEADS = [{ s: 640, w: 170, h: 34 }, { s: 1430, w: 170, h: 44 }, { s: 2470, w: 270, h: 66 }, { s: 3190, w: 180, h: 46 }, { s: 3660, w: 130, h: 30 }];
  /* coves where the water reaches further in, round the stacks */
  const COVES = [{ s: 1060, w: 230, u: 58 }, { s: 2900, w: 180, u: 52 }];
  const bump = (s, c, w) => 1 - smooth(w * 0.35, w, Math.abs(s - c));
  function cliffK(s) { let k = 0; for (const h of HEADS) k = Math.max(k, bump(s + (noise(s / 37, 4) - 0.5) * 50, h.s, h.w)); return k; }
  function cliffH(s) { let v = 0, a = 1e-6; for (const h of HEADS) { const k = bump(s, h.s, h.w * 1.3); v += h.h * k; a += k; } return (v / a || 30) * (0.82 + 0.36 * noise(s / 53, 12)); }
  /* where the water ends, on a calm day */
  function shore(s) {
    let u = 15 + 9 * Math.sin(s / 197 + 0.6) + 15 * (noise(s / 131, 3) - 0.5) + 6 * (noise(s / 41, 8) - 0.5);
    for (const c of COVES) u = lerp(u, c.u, bump(s, c.s, c.w));
    u = lerp(u, 32 + 16 * noise(s / 29, 21) + 6 * noise(s / 9, 2), smooth(0.02, 0.5, cliffK(s)));
    /* past the last headland the land turns away and leaves the open sea */
    return u + 620 * smooth(3720, 4500, s) * smooth(3720, 4500, s);
  }

  /* ---------------- the coast ---------------- */
  function coast(u, s) {
    const sh = shore(s), d = u - sh;
    if (d <= 0) return Math.max(-16, d * 0.085) - 0.8 * noise(u / 13, s / 17) * smooth(0, -12, d);
    const c = cliffK(s);
    /* beach, then the bank of pebbles and grass behind it */
    const beach = Math.min(d, 24) * 0.062 + smooth(20, 46, d) * (3.2 + 3 * noise(s / 47, u / 31)) + 0.18 * (noise(u / 3.1, s / 4.3) - 0.5) * smooth(2, 8, d);
    /* the slope behind: ridges and gullies that run down to the sea */
    const gully = 1 - Math.abs(fbm(s / 190 + u / 900, u / 520) * 2 - 1);
    const rise = smooth(34, 300, d) * (26 + 74 * gully * gully) + smooth(180, 820, d) * 150 * fbm(u / 420 + 7, s / 510) + smooth(30, 90, d) * 9 * (noise(u / 33, s / 37) - 0.4);
    let y = beach + Math.max(0, rise);
    if (c > 0.002) {
      const h = cliffH(s), jag = (noise(s / 17, u / 23) - 0.5) * 7 + (noise(s / 6.3, u / 7.1) - 0.5) * 2.4;
      const e = Math.max(0, d + jag);
      /* a foot of broken rock, two walls and a ledge between them, a rounded brow */
      let wall = Math.min(e * 1.1, 3.5) + smooth(3, 8, e) * h * 0.55 + smooth(13 + 7 * noise(s / 27, 5), 19 + 7 * noise(s / 27, 5), e) * h * 0.35 + smooth(19, 60, e) * h * 0.16;
      wall += (noise(u / 5.3, s / 5.1) - 0.5) * 2.2 * smooth(2, 8, e);
      y = lerp(y, Math.max(y, wall + Math.max(0, rise) * 0.75), smooth(0, 1, c));
    }
    return y * smooth(0, 2.5, d) - 0.02 * (1 - smooth(0, 2.5, d));
  }

  /* ---------------- sea stacks and arches ---------------- */
  /* [height above the sea, radius] up each stack model at size 1 */
  /* every rock in the sea: one or more strands of [x, height, radius]; x is across, before turning */
  const SHAPES = {
    tall: [[[0, -6, 12], [0, 2, 9.6], [0, 8, 7.4], [0, 18, 7.9], [0, 27, 6.6], [0, 35, 7.3], [0, 42, 5.4], [0, 46, 3.2]]],
    squat: [[[0, -6, 14], [0, 2, 11], [0, 7, 8.8], [0, 13, 9.8], [0, 20, 8.6], [0, 25, 5]]],
    broken: [[[0, -6, 12], [0, 2, 9], [0, 10, 7.2], [0.5, 18, 8.4], [0, 26, 6.8], [-1, 30, 5.4]], [[-2, 28, 4], [-4.5, 40, 1.2]], [[2.5, 26, 3.6], [5.5, 34, 1.4]]],
    double: [[[-7.5, -6, 10], [-7, 4, 6.4], [-7, 16, 4.8], [-7.8, 27, 5.8], [-7, 36, 4], [-6, 42, 2.4]], [[7.5, -6, 11], [7, 3, 7.6], [8, 12, 5.8], [7.4, 19, 6.6], [6.8, 25, 3.6]]],
    /* a thick uneven leg on the land side with a small second window in it, the whole top leaning out to sea */
    arch_thick: [[[-25, -6, 9], [-23, 8, 6.2], [-22, 19, 5], [-20.5, 30, 5.6], [-15, 40, 6.6], [-4, 45.5, 6], [8, 46, 7.8], [18, 42, 10], [25, 32, 8.5], [28, 18, 6.4], [29, 6, 7.4], [30, -6, 9.5]],
      [[20, 41, 8], [37, 35, 6.4], [46, 23, 5.6], [49, 9, 6.8], [50, -6, 10]]],
    /* a flat broken lintel, a stub past one end, a small window through the other leg */
    arch_lintel: [[[-24, -6, 12], [-22, 9, 7.8], [-21.5, 23, 6.2], [-20, 36, 7.6], [-12, 41, 5.6], [-2, 40.5, 4.4], [8, 42, 5.8], [17, 41, 4.8], [22.5, 35, 8], [23, 21, 5.8], [25, 8, 8], [27, -6, 11]],
      [[-20, 35, 5.6], [-33, 29, 4.6], [-38.5, 17, 4.8], [-40, -6, 8]], [[22, 41, 5.4], [30, 45, 3.6], [35, 44, 1.4]]],
  };
  /* [u, s, kind, size, turn]: near ones are flown round, far ones are silhouettes against the glitter */
  const STACK_AT = [
    [-12, 930, "tall", 1.0, 0.4], [23, 1010, "squat", 0.95, 2.1], [-30, 1090, "double", 0.8, 0.5], [1, 1175, "broken", 0.85, 3.3], [-56, 1140, "tall", 1.15, 1.0],
    [-36, 2720, "squat", 0.8, 5.0], [16, 2850, "double", 0.75, 2.8], [-17, 2960, "broken", 0.9, 0.2], [34, 2990, "squat", 0.5, 3.0], [13, 3200, "tall", 0.8, 1.0],
    [-118, 260, "broken", 1.35, 2.0], [-96, 560, "double", 1.2, 0.9], [-74, 585, "tall", 0.75, 4.4], [-190, 900, "squat", 1.5, 3.1], [-84, 1330, "broken", 0.8, 5.5], [-140, 1760, "tall", 1.5, 0.3], [-126, 1800, "squat", 0.8, 2.4],
    [-62, 2120, "double", 0.8, 0.2], [-230, 2350, "broken", 1.8, 4.1], [-88, 2650, "squat", 1.1, 0.7], [-150, 3050, "double", 1.4, 5.9], [-66, 3420, "broken", 0.85, 1.9], [-170, 3800, "tall", 1.45, 3.6], [-120, 4250, "double", 1.2, 0.5],
  ];
  /* [u of the middle of the opening, s, kind, size, turn] */
  const ARCH_AT = [[0, 1430, "arch_thick", 1.0, 0], [-1, 2450, "arch_lintel", 1.2, 0]];
  const ROCKS_AT = STACK_AT.concat(ARCH_AT);

  function coastSolids() {
    const out = [];
    for (const [u, s, kind, size, turn] of ROCKS_AT) {
      if (Math.abs(u) > HALF + 16) continue;
      const cos = Math.cos(turn) * size, sin = Math.sin(turn) * size;
      const at = (p) => [u + p[0] * cos, p[1] * size, s + p[0] * sin];
      for (const strand of SHAPES[kind]) for (let i = 1; i < strand.length; i++) {
        out.push({ a: at(strand[i - 1]), b: at(strand[i]), r: (strand[i - 1][2] + strand[i][2]) * 0.47 * size, kind: kind.startsWith("arch") ? "arch" : "stack", of: s });
      }
    }
    return out.sort((p, q) => p.a[2] - q.a[2]);
  }

  /* ---------------- the fire world: a canyon in columnar basalt over a river of lava ---------------- */
  /* Each wall is a row of narrow columns along the way. A column has a face (how far from the middle it stands), a height, a
     rough cap on top and a broken apron of steps at its foot. The walls are drawn from wallColumn() and fire() reads the
     same numbers, so what is seen is what is hit. */
  const COL = 1.25, STEP = 1.7, ISLE = 1.5;
  const keys = (k, x) => {
    if (x <= k[0][0]) return k[0][1];
    for (let i = 1; i < k.length; i++) if (x <= k[i][0]) return lerp(k[i - 1][1], k[i][1], smooth(k[i - 1][0], k[i][0], x));
    return k[k.length - 1][1];
  };
  /* the rhythm along the way: an open entry, a narrow slot, a wide lake, an S-bend, the arch gate, the climb out */
  const WIDE = [[-200, 75], [150, 55], [430, 17], [870, 17], [990, 74], [1260, 74], [1390, 30], [1860, 30], [1940, 19], [2040, 19], [2150, 30], [2300, 21], [2500, 22], [2700, 46]];
  const HIGH = [[-200, 5], [90, 10], [430, 46], [880, 54], [1000, 30], [1270, 38], [1400, 48], [1880, 52], [1990, 58], [2150, 40], [2320, 52], [2470, 66], [2720, 24], [3100, 14]];
  const LEAN = [[430, 0], [520, 10], [800, 10], [880, 0], [1900, 0], [1960, 6], [2040, 0], [2320, 0], [2390, 7], [2480, 0]];
  const window_ = (s, a, b) => smooth(a, a + 90, s) * (1 - smooth(b - 90, b, s));
  const spur = (s) => { const q = Math.sin((s - 1390) * Math.PI * 2 / 210); return Math.sign(q) * Math.pow(Math.abs(q), 0.45); };
  const bend = (s) => 15 * spur(s) * window_(s, 1340, 1900) + 4 * Math.sin(s / 61) * (window_(s, 300, 900) + window_(s, 2080, 2650));
  /* [s, side, height of the lip, width]: lava falls, where the wall is notched */
  const FALLS = [[330, 1, 24, 5], [590, -1, 44, 4], [940, 1, 34, 7], [1130, -1, 46, 20], [1232, 1, 30, 6], [1690, 1, 46, 5], [2245, -1, 36, 6], [2610, 1, 34, 9]];
  const fallAt = (s, side) => FALLS.find((f) => f[1] === side && Math.abs(s - f[0]) < f[3] / 2 + 0.8);

  /* the column of one wall that stands at s */
  const edge = (k, side) => COL * (k + 0.5 * (hash(k, side + 9) - 0.5));
  function columnIndex(s, side) { let k = Math.floor(s / COL); if (s < edge(k, side)) k--; else if (s >= edge(k + 1, side)) k++; return k; }
  const cache = new Map();
  function wallColumn(k, side) {
    const key = k * 2 + (side > 0 ? 1 : 0);
    let w = cache.get(key);
    if (w) return w;
    const s0 = edge(k, side), s1 = edge(k + 1, side), s = (s0 + s1) / 2, c = bend(s);
    /* whole groups of columns stand forward as buttresses or back as bays */
    const g = Math.floor((s + 9 * noise(s / 29, side * 7)) / 15), gh = hash(g, side + 31), bay = hash(g, side + 57) < 0.16;
    const rise = smooth(-60, 300, s);
    let face = keys(WIDE, s) + (gh - 0.5) * 6.5 + (bay ? 5 : 0) + (noise(s / 4.1, side * 3) - 0.5) * 1.6 + (hash(k, side + 77) - 0.5) * 0.85;
    face = Math.max(face, 14.5 - side * c);
    let top = keys(HIGH, s) + (hash(g, side + 83) - 0.5) * 16 * rise + (noise(s / 3.3, side * 11) - 0.5) * 3 + (hash(k, side + 91) - 0.5) * 1.2;
    const block = Math.floor((k + 3 * noise(s / 7, side * 9)) / 3);
    let cap = hash(block, side + 151) < 0.13 ? 0 : 1 + 7 * Math.pow(hash(block, side + 153), 1.2);
    const fall = fallAt(s, side);
    if (fall) { face = Math.max(keys(WIDE, fall[0]), 14.5 - side * bend(fall[0])) + 0.6; top = fall[2] + (hash(k, 5) - 0.5) * 0.5; cap = 0; }
    top = Math.max(2, top);
    /* the apron: up to three broken steps in front of the face */
    const much = smooth(0.25, 0.7, noise(s / 23, side * 13)) * (fall ? 0 : 1);
    const steps = [0, 1, 2].map((j) => { const h = [8.5, 5, 2.4][j] * much * (0.35 + 1.0 * hash(Math.floor(k / 3) + 3 * j, side + 101 + j) + 0.25 * hash(k, side + 171 + j)) * rise; return h < 0.6 ? 0 : h; });
    w = { k, side, s0, s1, s, c, face, top, cap, block, fall: !!fall, steps, group: g, tone: hash(k, side + 111) };
    cache.set(key, w);
    return w;
  }
  /* islands of columns in the lake: [u, s, radius, height] */
  const ISLANDS = [[-36, 1040, 9, 15], [27, 1075, 5, 19], [-21, 1150, 3.6, 7], [44, 1180, 10, 34], [-46, 1232, 11, 42], [22, 1262, 3, 5], [58, 1070, 7, 24], [-62, 1120, 6, 28]];
  /* hexagonal cell of an island at (u, s): [u, s, height] */
  function isleCell(u, s) {
    const row = ISLE * 0.8660254, j0 = Math.round(s / row);
    let cu = 0, cs = 0, ci = 0, cj = 0, at = 1e9;
    for (let j = j0 - 1; j <= j0 + 1; j++) { const sh = (j & 1) * 0.5, i = Math.round(u / ISLE - sh), x = (i + sh) * ISLE, y = j * row, d = (x - u) * (x - u) + (y - s) * (y - s); if (d < at) { at = d; cu = x; cs = y; ci = i; cj = j; } }
    let h = 0;
    for (const [iu, is, r, top] of ISLANDS) { const q = Math.hypot(cu - iu, cs - is) / r; if (q < 1) h = Math.max(h, top * (1 - 0.55 * q * q) * (0.6 + 0.55 * hash(ci, cj + 211))); }
    return [cu, cs, h];
  }
  function fire(u, s) {
    let h = s > 1025 && s < 1275 ? isleCell(u, s)[2] : 0;
    for (const side of [-1, 1]) {
      const w = wallColumn(columnIndex(s, side), side), d = side * (u - w.c);
      if (d >= w.face) return Math.max(h, w.top + w.cap);
      const j = Math.ceil((w.face - d) / STEP) - 1;
      if (j < 3) h = Math.max(h, w.steps[j]);
    }
    return h;
  }
  /* how far the wall leans out over the river at height y */
  /* how far a column has come over the river at height y: a straight tilt about flight level, each group its own */
  const lean = (w, y) => keys(LEAN, w.s) * (0.6 + 0.6 * hash(w.group, w.side + 141)) * clamp((y - 28) / Math.max(12, w.top - 28), -0.4, 1.1);
  /* and along the way (metres of s per metre of height): only where the walls lean, and here and there */
  const tilt = (w) => (w.cap === 0 && w.fall ? 0 : (hash(w.group, w.side + 143) - 0.5) * 0.24 * Math.max(smooth(0, 3, keys(LEAN, w.s)), hash(Math.floor(w.group / 3), w.side + 145) < 0.3 ? 0.8 : 0));
  /* how far a block of the cap juts out past the columns */
  const capOut = (w) => (w.cap > 3 && w.top > 26 && hash(w.block, w.side + 147) > 0.84 ? 1.6 + 1.6 * hash(w.block, w.side + 149) : 0);

  /* what stands or hangs over the river */
  /* [s, height of the underside in the middle, thickness] */
  const FIRE_ARCHES = [[650, 40, 11], [1965, 34, 14], [2350, 42, 9]];
  /* [s, side, u of the tip, height of the tip, radius]: columns leaning out of a wall */
  const LEANS = [[1450, -1, -14, 52, 3.4], [1610, 1, 16, 42, 3.0], [1800, 1, 9, 58, 3.8], [2180, -1, -17, 40, 3.4], [2270, 1, 17, 46, 3.0]];
  /* [s, side]: columns that break out of a wall and fall across as the ship comes; they lie still well before it gets there */
  const FIRE_FALLS = [[730, 1], [1520, -1], [2100, 1], [2420, -1]];
  const FALL_FROM = 330, FALL_DONE = 125;
  /* the two faces at s, as u */
  const faces = (s) => [-1, 1].map((side) => { const w = wallColumn(columnIndex(s, side), side); return w.c + side * w.face; });
  /* the lower and upper edge of an arch at x = -1..1 across */
  const archShape = (under, thick, x) => { const a = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 3.4)), 0.6); return [(under + 3) * a - 3, under + thick - 5 * x * x]; };
  function fireArch([s, under, thick]) {
    const [l, r] = faces(s), mid = (l + r) / 2, w = (r - l) / 2 + 5, out = [];
    let prev = null;
    for (let i = 0; i <= 10; i++) {
      const x = i / 5 - 1, [lo, hi] = archShape(under, thick, x), y = Math.max(lo + Math.min(thick, hi - lo) / 2, lo + 4), p = [mid + x * w, y, s];
      if (prev) out.push({ a: prev, b: p, r: thick * 0.46, kind: "arch", of: s });
      prev = p;
    }
    return out;
  }
  function leaning([s, side, u, y, r]) {
    const f = faces(s)[side < 0 ? 0 : 1], foot = [f + side * 6, -3, s], mid = [foot[0] + (u - foot[0]) * 0.55, -3 + (y + 3) * 0.55, s];
    return [{ a: foot, b: mid, r: r * 1.15, kind: "lean", of: s }, { a: mid, b: [u, y, s], r: r * 0.85, kind: "lean", of: s }];
  }
  /* where a falling column lies when it has come to rest: foot and far end, passing well over the middle line */
  function fallen([s, side]) {
    const [l, r] = faces(s), at = (u) => [u, 40 - side * u * 0.45, s];
    return { a: at((side > 0 ? r : l) + side * 5), b: at((side > 0 ? l : r) + side * 1), r: 3.2, kind: "fall", of: s };
  }
  /* rock that hangs: the leaning lips of the slots, in short pieces along the way, and hanging groups under the cap */
  function overhangs() {
    const out = [];
    for (const side of [-1, 1]) for (let s = 440; s < 2480; s += 12) {
      const w = wallColumn(columnIndex(s + 6, side), side);
      if (keys(LEAN, s + 6) > 2) for (let y = w.top - 3; y > 33 && lean(w, y) > 2.5; y -= 7) {
        const d = w.face - lean(w, y) + 2.2, u = w.c + side * d;
        out.push({ a: [u, y, s], b: [u, y, s + 12], r: 2.2, kind: "over", of: s });
      }
      const hung = hanging(w);
      if (hung) { const at = (y) => [w.c + side * (w.face - lean(w, y) - hung.out + 2.4), y, s + 6]; out.push({ a: at(hung.from + 2.4), b: at(w.top - 2), r: 2.4, kind: "hung", of: s }); }
    }
    /* cap rock that juts out past the columns */
    for (const side of [-1, 1]) for (let k = columnIndex(120, side); k < columnIndex(2700, side); k += 2) {
      const w = wallColumn(k, side), jut = capOut(w);
      if (!jut) continue;
      const y = w.top + w.cap / 2, u = w.c + side * (w.face - lean(w, w.top) - jut + 2);
      out.push({ a: [u, y, w.s - 1], b: [u, y, w.s + 2], r: 2, kind: "over", of: w.s });
    }
    return out;
  }
  /* some groups end above the river and hang there */
  function hanging(w) {
    if (hash(w.group, w.side + 131) > 0.2 || w.cap === 0 || w.top < 40 || keys(LEAN, w.s) > 0.5) return null;
    return { from: Math.max(34, w.top - 12 - 8 * hash(w.group, w.side + 137)), out: 2.8 };
  }
  let solidList = null;
  const fireSolids = () => solidList || (solidList = [].concat(...FIRE_ARCHES.map(fireArch), ...LEANS.map(leaning), FIRE_FALLS.map(fallen), overhangs()).sort((p, q) => p.a[2] - q.a[2]));

  const ground = (which, u, s) => (which === "fire" ? fire(u, s) : coast(u, s));
  const solids = (which) => (which === "fire" ? fireSolids() : coastSolids());

  const api = { coast, fire, ground, solids, shore, cliffK, noise, fbm, hash, smooth, LINE, HALF, LENGTH, SHIP_WIDE, HEADS, SHAPES, STACK_AT, ARCH_AT, COL, STEP, ISLE, FALLS, ISLANDS, FIRE_ARCHES, LEANS, FIRE_FALLS, FALL_FROM, FALL_DONE, bend, wallColumn, columnIndex, isleCell, lean, tilt, capOut, hanging, faces, archShape };
  if (typeof module === "object" && module.exports) module.exports = api; else global.WormGround = api;
})(typeof window !== "undefined" ? window : globalThis);
