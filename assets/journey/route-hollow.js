/* SKY-180 chapter 2, "green Antarctica and the hollow Earth": the time line, the corridor and everything solid.
   Pure (no THREE, no DOM), so tests fly it under node. s is metres along the route (world z = -s), u metres right of
   the middle line. The same list of things is drawn (hollow-world.js, hollow-deep.js) and collided with (flight.js).
   The gorge walls are measured heights (gorge.bin, handed in with setGorge); the narrows and the place are made up. */
(function (global) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
  function curve(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], smooth(a[0], b[0], t)); }
    return keys[keys.length - 1][1];
  }

  /* ---------------- time ---------------- */
  const END = 240;
  const SCENES = [{ id: "forest", from: 0 }, { id: "gorge", from: 38 }, { id: "falls", from: 92 }, { id: "shaft", from: 108 }, { id: "hollow", from: 150 }, { id: "climb", from: 192 }, { id: "out", from: 215 }];
  const sceneAt = (t) => { let id = SCENES[0].id; for (const c of SCENES) if (t >= c.from) id = c.id; return id; };
  const V = [[0, 52], [34, 55], [42, 60], [88, 58], [96, 46], [106, 50], [114, 52], [146, 50], [156, 44], [188, 44], [196, 62], [212, 66], [222, 56], [240, 46]];
  const DT = 0.25, ST = [0];
  for (let t = DT; t <= END + 20; t += DT) ST.push(ST[ST.length - 1] + curve(V, t - DT / 2) * DT);
  const speed = (t) => curve(V, t);
  function sOfT(t) { const k = clamp(t / DT, 0, ST.length - 1.001), i = Math.floor(k); return lerp(ST[i], ST[i + 1], k - i); }
  function tOfS(s) {
    let lo = 0, hi = ST.length - 1; if (s <= 0) return 0; if (s >= ST[hi]) return hi * DT;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ST[m] < s) lo = m; else hi = m; }
    return (lo + (s - ST[lo]) / (ST[hi] - ST[lo])) * DT;
  }
  const S_END = sOfT(END);
  const at = (keys) => keys.map(([t, v]) => [sOfT(t), v]);

  /* ---------------- the line of flight ---------------- */
  const BEND = at([[0, 20], [34, 22], [44, 44], [66, 40], [74, 26], [88, 26], [94, 0], [106, 0], [114, 34], [134, 34], [140, 6], [148, 8], [158, 26], [188, 22], [198, 30], [210, 24], [216, 0], [240, 14]]);
  /* extra tight turns down the cave and on the way up */
  const TWIST = at([[105, 0], [111, 20], [134, 22], [137, 0], [194, 0], [198, 18], [208, 16], [212, 0]]);
  const midX = (s) => curve(BEND, s) * Math.sin(TAU * s / 620 + 0.9 * Math.sin(TAU * s / 1730)) + curve(TWIST, s) * Math.sin(TAU * s / 290 + 1);
  /* height of the middle line; the river of the forest and the gorge lies at 0 */
  const DEEP_Y = -170, ICE = 170;
  const HIGH = at([[0, 30], [8, 25], [34, 25], [44, 24], [90, 24], [97.5, 20], [100, 6], [104, -44], [108, -72], [111, -78], [114, -116], [118, -120], [121, -118], [124.5, -160], [128, -166], [131.5, -142], [134, -146], [137, -172], [142, -164], [150, -170], [192, -170], [197, -140], [201, -78], [204, -58], [208, 46], [210, 70], [213, 160], [216, 186], [224, 222], [240, 236]]);
  const midY = (s) => curve(HIGH, s);

  /* ---------------- the gorge: measured walls ---------------- */
  let GORGE = null;
  /* hand in the bytes of gorge.bin (an ArrayBuffer), once */
  function setGorge(buffer) {
    const dv = new DataView(buffer), n = dv.getUint32(4, true);
    let text = ""; const bytes = new Uint8Array(buffer, 8, n); for (let i = 0; i < n; i++) text += String.fromCharCode(bytes[i]);
    const h = JSON.parse(text), W = h.offsets.length;
    GORGE = { offsets: h.offsets, step: h.step, unit: h.unit, W };
    for (const p of h.parts) GORGE[p.name] = { n: p.sections, z: new Uint16Array(buffer, p.heights, p.sections * W) };
  }
  const hasGorge = () => !!GORGE;
  /* metres above the river at section i (may be between two), sideways off metres */
  function measured(part, i, off) {
    const p = GORGE[part], O = GORGE.offsets, W = GORGE.W;
    let lo = 0, hi = W - 1; off = clamp(off, O[0], O[hi]);
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (O[m] < off) lo = m; else hi = m; }
    const k = (off - O[lo]) / (O[hi] - O[lo]), i0 = clamp(Math.floor(i), 0, p.n - 2), f = clamp(i - i0, 0, 1);
    const at0 = lerp(p.z[i0 * W + lo], p.z[i0 * W + hi], k), at1 = lerp(p.z[(i0 + 1) * W + lo], p.z[(i0 + 1) * W + hi], k);
    return lerp(at0, at1, f) * GORGE.unit;
  }
  const S_GORGE = sOfT(38), S_TIGER = sOfT(64), S_LIP = sOfT(99), S_TUBE = sOfT(104), S_HOLLOW = sOfT(152), S_CLIMB = sOfT(196), S_OUT = sOfT(214);
  /* half width of the water between the walls: the made-up narrows come to 32 m */
  const HALF = at([[30, 52], [46, 40], [56, 30], [62, 38], [70, 24], [74, 17], [79, 29], [82, 16], [88, 16.5], [92, 24], [97, 42], [101, 46]]);
  const floorHalf = (s) => curve(HALF, s) + 2.5 * Math.sin(TAU * s / 173) * smooth(sOfT(40), sOfT(50), s);
  /* which stretch of the real river is under s: four kilometres of the Tsangpo bend, then Tiger Leaping */
  function gorgeAt(s) { return s < S_TIGER ? ["tsangpo", 165 + (s - S_GORGE) / 26] : ["tiger", 86 + (s - S_TIGER) / 30]; }
  /* rock at sideways u in the gorge, metres above the water: a made-up inner cliff with ledges, and the measured
     walls above it */
  const LEDGE = 13;
  const ledges = (h, k) => { const q = h / k, i = Math.floor(q); return k * (i + smooth(0.3, 0.72, q - i)); };
  function wall(u, s) {
    const half = floorHalf(s), d = Math.abs(u) - half; if (d <= 0) return 0;
    const side = u < 0 ? -1 : 1, rib = (noise(s / 23, Math.abs(u) / 9 + side * 7) - 0.5) * 2 + (noise(s / 7.3 + side * 31, Math.abs(u) / 5) - 0.5);
    let h = Math.min(d * 4, 74 + rib * 16) + rib * 6 * Math.min(1, d / 8);
    h = lerp(h, ledges(Math.max(0, h + 9 * (noise(s / 57 + side * 5, 2) - 0.5) * Math.min(1, d / 6)), LEDGE), Math.min(1, d / 5));
    if (GORGE) {
      const [part, i] = gorgeAt(s), mix = part === "tiger" ? smooth(S_TIGER, S_TIGER + 160, s) : 1;
      const rise = (p, j) => Math.max(0, measured(p, j, side * (40 + d * 1.5)) - measured(p, j, side * 40));
      h += mix < 1 ? lerp(rise("tsangpo", 165 + (s - S_GORGE) / 26), rise(part, i), mix) : rise(part, i);
    } else h += Math.min(260, d * 1.1);
    return Math.max(0.5, h);
  }

  /* ---------------- the cave under the ground ---------------- */
  const TW = at([[104, 34], [110, 30], [122, 27], [133, 30], [137, 66], [146, 64], [150, 38], [196, 36], [206, 30], [214, 46]]);
  const TH = at([[104, 30], [110, 24], [122, 22], [133, 26], [137, 52], [146, 50], [150, 32], [196, 30], [206, 26], [214, 42]]);
  /* ribs of harder rock that pinch the passage, at uneven places */
  const rib = (s, k) => { const q = Math.max(0, noise(s / 19 + k * 13, k) - 0.52) / 0.48; return q * q; };
  const swell = (s, k) => 1 + 0.55 * (noise(s / 61 + k * 7, 3 + k) - 0.45) - 0.3 * rib(s, k);
  const ends = (s) => smooth(S_TUBE, S_TUBE + 60, s) * (1 - smooth(S_HOLLOW - 60, S_HOLLOW, s)) + smooth(S_CLIMB, S_CLIMB + 60, s) * (1 - smooth(S_OUT - 50, S_OUT, s));
  const tubeW = (s, side) => Math.max(20, curve(TW, s) * lerp(1, swell(s, side > 0 ? 1 : 2), ends(s)));
  const tubeH = (s, up) => Math.max(16, curve(TH, s) * lerp(1, swell(s, up ? 3 : 4), ends(s)));
  const inTube = (s) => (s >= S_TUBE && s < S_HOLLOW) || (s >= S_CLIMB && s < S_OUT);
  const bowl = (a) => (a >= 1 ? 0 : Math.sqrt(1 - Math.pow(a, 2.2)));
  /* floor (up = false) or roof of the cave at sideways u */
  function cave(u, s, up) {
    const side = u < 0 ? -1 : 1, w = tubeW(s, side), a = Math.abs(u) / w, edge = midY(s) + 9 * (noise(s / 43 + side * 4, 8) - 0.5);
    if (a >= 1) return edge + (up ? -1 : 1) * (a - 1) * 60;
    const b = bowl(a), keep = Math.min(1, (1 - a) * 4);   // the two meet at the sides
    if (up) return edge + (midY(s) + tubeH(s, true) - edge) * b - keep * (7 * Math.max(0, noise(u / 5 + 19, s / 26) - 0.42) + 3 * (noise(u / 2.6, s / 4.1) - 0.5));
    let y = edge + (midY(s) - tubeH(s, false) - edge) * b;
    y = lerp(y, midY(s) + ledges(y - midY(s), 6), 0.8 * Math.min(1, a * 1.6));
    return Math.min(midY(s) - 9 * keep + 9 * (1 - keep), y + keep * (5 * (noise(u / 8, s / 11) - 0.5) + 2 * (noise(u / 2.8, s / 3.3) - 0.5)));
  }

  /* ---------------- land under and over ---------------- */
  /* the forest floor: a braided river down the middle, wet flats, then hills */
  function forestLand(u, s) {
    const a = Math.abs(u), w = 22 + 7 * noise(s / 90, 3);
    if (a < w) { const bar = noise(u / 8 + 40, s / 19) * 0.65 + noise(u / 3.1, s / 7) * 0.35; return bar > 0.66 ? (bar - 0.66) * 6 : 0; }
    let h = Math.min(3, (a - w) * 0.35) + noise(u / 19, s / 19) * 2.2 * smooth(w, w + 12, a);
    h += smooth(60, 190, a) * (16 + 46 * noise(u / 140 + 5, s / 170)) + smooth(230, 520, a) * 60 * noise(u / 260, s / 300);
    return h;
  }
  const HOLE = 58;   // half width of the pit the river drops into
  const innerLand = (u, s) => DEEP_Y - 150 + 26 * noise(u / 210, s / 210) + 9 * noise(u / 57, s / 57) + smooth(90, 420, Math.abs(u)) * 60 * noise(u / 300 + 8, s / 340);
  const iceLand = (u, s) => ICE + 6 * noise(u / 90, s / 130) + 2 * noise(u / 17, s / 23) + smooth(90, 340, Math.abs(u)) * 70 * noise(u / 190 + 3, s / 210);
  function floor(x, s) {
    const u = x - midX(s);
    if (s < S_TUBE) {
      const k = smooth(S_GORGE - 220, S_GORGE + 120, s);
      const land = k <= 0 ? forestLand(u, s) : k >= 1 ? wall(u, s) : lerp(forestLand(u, s), wall(u, s), k);
      if (s < S_LIP) return land;
      /* the pit: the floor drops away, the walls of the gorge close round into a ring */
      const d = Math.abs(u) - HOLE; if (d > 0) return Math.max(land, Math.min(120, d * 4));
      return midY(s) - 34 - 110 * smooth(S_LIP, S_LIP + 30, s);
    }
    if (inTube(s)) return cave(u, s, false);
    if (s < S_CLIMB) return innerLand(u, s);
    return s < S_OUT + 110 && Math.abs(u) < 60 ? ICE - 110 : iceLand(u, s);
  }
  function roof(x, s) {
    if (!inTube(s)) return Infinity;
    return cave(x - midX(s), s, true);
  }
  const surface = floor;
  const halfWidth = (s) => (s < S_GORGE - 100 ? 34 : s < S_LIP ? Math.min(34, floorHalf(s) - 4) : inTube(s) ? Math.min(tubeW(s, -1), tubeW(s, 1)) - 6 : s < S_TUBE ? 34 : 60);
  const CEIL = 46, FLOOR = -10000, R = 4.5;

  /* ---------------- solid things ---------------- */
  /* Each has a place (s, u, y), a scale, a turn and the capsules it is made of, in its own space (x right, y up,
     z back; metres at scale 1). The drawing uses the same place, scale and turn, so what is seen is what is hit. */
  const SHAPES = {
    trunk: [[[0, 0, 0], [0.6, 30, 0], 2.1]],
    spike1: [[[0.5, 0, -0.5], [0.3, 10, 0], 4.3], [[0.3, 10, 0], [0.1, 20, 0], 2.6]],
    spike2: [[[-0.5, 0, 0], [-0.3, 14, 0], 4.4], [[-0.3, 14, 0], [-0.2, 27, 0], 2.8]],
    spike3: [[[-0.5, 0, 0], [-0.3, 7, 0], 4.8], [[-0.3, 7, 0], [0, 14.5, 0], 2.4]],
    blade1: [[[-1, 0, 0], [0.5, 9, 0], 4.2], [[0.5, 9, 0], [2, 18.5, 0], 2.2]],
    blade2: [[[-1, 0, 0], [0, 13, 0], 3.8], [[0, 13, 0], [0.5, 26, 0], 1.9]],
    fang1: [[[0, 0, 0], [0, -8, 0], 3.1], [[0, -8, 0], [0, -16.5, 0], 1.4]],
    fang2: [[[0, 0, 0], [0, -12, 0], 2.7], [[0, -12, 0], [0, -24.5, 0], 1.3]],
    boulder: [[[-2.2, 2, 0], [2, 2, 0], 3.1]],
    log: [[[-24, 0, 0], [-8, 0.3, 0], 2], [[-8, 0.3, 0], [8, 0.3, 0], 2], [[8, 0.3, 0], [24, 0, 0], 2]],
  };
  const OBSTACLES = [];
  function put(kind, t, u, y, scale, yaw, extra) {
    const s = sOfT(t), o = Object.assign({ kind, s, u, y, scale: scale || 1, yaw: yaw || 0, caps: [] }, extra);
    const c = Math.cos(o.yaw), n = Math.sin(o.yaw), turn = (p) => [u + (p[0] * c + p[2] * n) * o.scale, y + p[1] * o.scale, s - (-p[0] * n + p[2] * c) * o.scale];
    for (const [a, b, r] of SHAPES[kind] || []) o.caps.push({ a: turn(a), b: turn(b), r: r * o.scale });
    OBSTACLES.push(o); return o;
  }
  /* a capsule between two places given as (u, y, s) */
  function beam(kind, a, b, r) { OBSTACLES.push({ kind, s: (a[2] + b[2]) / 2, u: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, scale: 1, yaw: 0, a, b, r, caps: [{ a, b, r }] }); }

  /* forest: giant trunks to weave between, one side then the other */
  [[5, -15], [7.4, 17], [9.6, -12], [11.6, 23], [13.4, -21], [15.2, 12], [17, -13], [18.8, 14], [20.4, -24], [27, 16], [28.6, -12], [30.4, 25], [31.6, -20], [33.4, 13], [35, -14]]
    .forEach(([t, u], i) => put("trunk", t, u, 0, 1.55 + 0.2 * hash(i, 5), hash(i, 9) * TAU));
  /* fallen giants: a mossy trunk across the river, to fly over */
  put("log", 23.5, 0, 9, 1.05, 0.14); put("log", 36.5, 2, 12, 1.15, -0.2);
  /* gorge: logs caught between the walls, leaning slabs, the boulder in midstream */
  put("log", 44.5, 0, 46, 1.6, 0.25); put("log", 52, -4, 8, 1.2, -0.3);
  const slab = (t, side, lean) => { const s = sOfT(t), h = floorHalf(s); beam("slab", [side * Math.max(11, h - lean), -5, s - 6], [side * (h + 11), 50, s + 5], 4.6); };
  slab(48, -1, 16); slab(55.5, 1, 14); slab(62, -1, 22); slab(68.5, 1, 9); slab(91, -1, 8);
  put("boulder", 78, -10, -1, 2.7, 0.5);
  put("log", 84.5, 0, 45, 0.9, 0.1);
  /* ---- the teeth of the cave. Each runs from base to tip, both (u, height, s); kw is its thickness against the
     model (tools/models/journey/hollow_rocks.py). The capsules follow it, so what is drawn is what is hit. ---- */
  const TOOTH = { spike1: [21.6, 4.3, 2.6], spike2: [28.9, 4.4, 2.8], spike3: [15.7, 4.8, 2.4], fang1: [17.6, 3.1, 1.4], fang2: [25.5, 2.7, 1.3], blade1: [20, 4.2, 2.2], blade2: [27.7, 3.8, 1.9] };
  function tooth(kind, base, tip, kw) {
    const [, r1, r2] = TOOTH[kind], d = tip.map((v, i) => v - base[i]), len = Math.hypot(...d), at_ = (q) => base.map((v, i) => v + d[i] * q);
    const mid = at_(0.5), end = at_(Math.max(0.55, 1 - (r2 * kw) / len));
    OBSTACLES.push({ kind, tooth: true, s: base[2], u: base[0], y: base[1], base, tip, kw, caps: [{ a: base, b: mid, r: r1 * kw }, { a: mid, b: end, r: r2 * kw }] });
  }
  const BEAMS_FROM = sOfT(136.5), BEAMS_TO = sOfT(148);
  /* from the floor (up = false) or the roof at u, to a tip */
  function grow(s, u, up, tipY, tipU, kind, kw, ds) {
    const base = cave(u, s, up) + (up ? 2 : -2), len = Math.abs(base - tipY);
    if ((up ? base - tipY : tipY - base) < 5) return;
    tooth(kind, [u, base, s], [tipU === undefined ? u : tipU, tipY, s + (ds || 0)], kw === undefined ? clamp(len / 15, 0.6, 1.4) : kw);
  }
  function jaws(s, i) {
    const m = midY(s), l = tubeW(s, -1), r = tubeW(s, 1);
    for (const up of [false, true]) for (let u = -l * 0.82 + 4 * hash(i, up ? 5 : 6), k = 0; u < r * 0.84; u += 7.5 + 4 * hash(i + k, up ? 7 : 8), k++) {
      const h = hash(i * 17 + k, up ? 9 : 10), reach = 7.5 + 7 * h * h;
      grow(s + (h - 0.5) * 3, u, up, m + (up ? reach : -reach), u + (hash(i, k) - 0.5) * 4, up ? (h < 0.5 ? "fang1" : "fang2") : h < 0.33 ? "spike1" : h < 0.66 ? "spike2" : "spike3", undefined, (hash(k, i) - 0.5) * 5);
    }
  }
  function pillar(s, i, side) {
    const u = side * (12.5 + 3 * hash(i, 11)), lo = cave(u, s, false), hi = cave(u, s, true), m = midY(s);
    tooth("spike2", [u, lo - 2, s], [u + side, m + (hi - m) * 0.45, s], 0.85);
    tooth("fang2", [u + side, hi + 2, s], [u, m - (m - lo) * 0.45, s], 0.95);
    for (const k of [-1, 1]) grow(s + k * 7, -side * (15 + 6 * hash(i, 12 + k)), k > 0, m + k * 8, undefined, k > 0 ? "fang1" : "spike1");
  }
  /* blades that cross on the slant, past one side of the lane */
  function slant(s, i, side) {
    const m = midY(s), w = tubeW(s, side), top = tubeH(s, true), low = tubeH(s, false);
    tooth("blade2", [side * (w - 1), m - low * 0.45, s], [side * 7, m + top + 1, s], 0.7);
    tooth("blade1", [-side * (tubeW(s + 9, -side) - 1), m + top * 0.4, s + 9], [-side * 8, m - low - 1, s + 9], 0.65);
    for (let k = 0; k < 3; k++) grow(s + 4 + k * 3, -side * 6 + k * side * 9, k !== 1, m + (k !== 1 ? 1 : -1) * (9 + 4 * hash(i, k)), undefined, k !== 1 ? "fang1" : "spike3");
  }
  /* two blades standing on either hand, from below and above: the ship goes between */
  function squeeze(s, i) {
    const m = midY(s);
    for (const side of [-1, 1]) {
      const u = side * 15.2, lo = cave(u, s, false), hi = cave(u, s, true);
      tooth("blade1", [u + side, lo - 2, s], [u - side * 0.4, m + 6, s], 0.85);
      tooth("blade2", [u + side, hi + 2, s + side * 2], [u - side * 0.4, m - 5, s + side * 2], 0.85);
      grow(s + 8 * side, side * 19, false, m + 4, undefined, "spike2"); grow(s - 6 * side, side * 20, true, m - 3, undefined, "fang2");
    }
  }
  function teeth(from, to, plan) {
    for (let s = sOfT(from), i = 0; s < sOfT(to); s += 24 + 6 * hash(i, 21), i++) {
      const kind = plan[i % plan.length], side = (i >> 1) % 2 ? 1 : -1;
      if (kind === "J") jaws(s, i); else if (kind === "P") pillar(s, i, i % 2 ? 1 : -1); else if (kind === "X") slant(s, i, side); else squeeze(s, i);
    }
  }
  teeth(108.6, 135.4, ["J", "J", "X", "J", "P", "P", "P", "J", "S", "J", "X", "J"]);
  teeth(194.6, 212, ["J", "P", "P", "J", "X", "J", "S", "J"]);

  /* the hall of crystals: selenite beams from wall to wall and floor to roof, round a lane in the middle */
  function hall() {
    let i = 0;
    for (let s = BEAMS_FROM; s < BEAMS_TO; s += 17, i++) for (let k = 0; k < 3; k++) {
      const h = (n) => hash(i * 31 + k, n), m = midY(s), l = tubeW(s, -1), rw = tubeW(s, 1), top = tubeH(s, true), low = tubeH(s, false), radius = 1.4 + 3 * h(1) * h(1), ds = (h(2) - 0.5) * 26;
      let a, b;
      if (k === 0) { const up = h(3) < 0.5 ? 1 : -1, y = m + up * (13 + 16 * h(4)); a = [-l * 0.93, y + up * 14 * h(5), s - ds]; b = [rw * 0.93, y - up * 3 + up * 10 * h(6), s + ds]; }
      else { const side = k === 1 ? -1 : 1, w = side < 0 ? l : rw; a = [side * w * (0.45 + 0.45 * h(3)), m - low * 0.85, s - ds]; b = [side * (15 + (w - 20) * h(4)), m + top * 0.8 * (h(5) - 0.1), s + ds]; if (h(7) < 0.5) { a[1] = m + top * 0.85; b[1] = m - low * 0.6 * h(5); } }
      /* never into the lane */
      let ok = true; for (let q = 0; q <= 1; q += 0.05) { const u = lerp(a[0], b[0], q), y = lerp(a[1], b[1], q) - midY(lerp(a[2], b[2], q)); if (Math.abs(u) < 13 + radius && Math.abs(y) < 11 + radius) ok = false; }
      if (ok) OBSTACLES.push({ kind: "crystal", s: (a[2] + b[2]) / 2, u: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, a, b, r: radius, violet: i % 5 === 2 && k === 2, caps: [{ a, b, r: radius }] });
    }
  }
  hall();

  const statics = [];
  for (const o of OBSTACLES) for (const c of o.caps) {
    /* flight.js looks 40 m along the route: long pieces are cut */
    const n = Math.max(1, Math.ceil(Math.abs(c.b[2] - c.a[2]) / 30)), mix = (k) => c.a.map((v, i) => lerp(v, c.b[i], k / n));
    for (let i = 0; i < n; i++) statics.push({ a: mix(i), b: mix(i + 1), r: c.r, near: true });
  }
  statics.sort((p, q) => p.a[2] - q.a[2]);

  /* falling rock (Challenge only): aimed at where the ship is, seen 1.35 s ahead */
  const HAZARDS = [];
  function storm(from, to, gap, spread) {
    for (let t = from; t < to; t += gap) { const i = HAZARDS.length, k = hash(i, 77); HAZARDS.push({ id: i, s: sOfT(t), off: i % 3 === 0 ? (k - 0.5) * 2 * spread : (k - 0.5) * 3, v: (hash(i, 78) - 0.5) * 6, r: 2.2 + 1.8 * hash(i, 79), kind: "rock", side: hash(i, 80) < 0.5 ? -1 : 1 }); }
  }
  storm(46, 66, 1.9, 14); storm(69, 89, 2.3, 8); storm(117.5, 126, 3, 10); storm(126, 134.5, 2.1, 12); storm(196, 209.5, 2.2, 14);

  const CHECKPOINTS = SCENES.filter((c) => c.from > 0).map((c) => ({ id: c.id, t: c.from }));
  const danger = (t) => (t > 45 && t < 92) || (t > 109 && t < 136) || (t > 193 && t < 213);
  const chapter = { id: "hollow", END, sOfT, tOfS, speed, midX, midY, floor, roof, halfWidth, CEIL, FLOOR, R, statics, hazards: HAZARDS, checkpoints: CHECKPOINTS, danger, sceneAt };
  const flight = () => global.JourneyFlight || require("./flight.js");
  const create = (t, opts) => flight().create(chapter, t, opts);
  const step = (o, inp, dt) => flight().step(chapter, o, inp, dt);

  /* ---------------- words ---------------- */
  const b = (vi, en) => ({ vi, en });
  const BADGE = { re: b("Có bằng chứng", "Evidence"), model: b("Theo mô hình", "Model"), made: b("Tưởng tượng", "Made up"), myth: b("Giả thuyết đã bị bác", "Disproved idea") };
  const CARD = { from: 24, to: 31 };   // the old map over the coast line
  const CAPTIONS = [
    { t: 1, to: 13, badge: "re", text: b("Khoảng 90 triệu năm trước, Nam Cực có rừng mưa. Lõi trầm tích giữ lại rễ, phấn hoa và bào tử của khu rừng ấy.", "About 90 million years ago Antarctica had rainforest. A sediment core holds its roots, pollen and spores.") },
    { t: 14, to: 23, badge: "re", text: b("Trung bình cả năm chừng 12 °C, không có tấm băng lớn. Ta bay vào mùa hè, Mặt Trời thấp.", "About 12 °C on average over the year, and no large ice sheet. We fly in summer, with the Sun low.") },
    { t: 24.5, to: 33, badge: "made", text: b("Bản đồ Piri Reis, 1513. Có người đọc nó thành Nam Cực không băng. Giới sử bản đồ cho rằng đó là bờ biển Nam Mỹ.", "The Piri Reis map, 1513. Some read an ice-free Antarctica in it. Historians of maps see the coast of South America.") },
    { t: 40, to: 52, badge: "made", text: b("Hẻm vực này là tưởng tượng. Vách đá theo độ cao đo thật ở Hổ Khiêu Hiệp và khúc quanh sông Yarlung Tsangpo.", "This gorge is made up. Its walls follow measured heights from Tiger Leaping Gorge and the Yarlung Tsangpo bend.") },
    { t: 68, to: 80, badge: "made", text: b("Khe hẹp dần. Hổ Khiêu Hiệp ngoài đời có chỗ chỉ rộng khoảng 25 m. Coi chừng đá rơi.", "The walls close in. The real Tiger Leaping Gorge narrows to about 25 m. Watch for falling rock.") },
    { t: 93, to: 104, badge: "made", text: b("Thác móng ngựa. Lao theo dòng nước, xuyên qua màn thác.", "A horseshoe of falls. Dive with the water, through the curtain.") },
    { t: 109, to: 121, badge: "myth", text: b("Từ đây là chuyện kể. Halley (1692) và Symmes (1818) từng nghĩ Trái Đất rỗng.", "From here on it is a story. Halley (1692) and Symmes (1818) thought the Earth was hollow.") },
    { t: 137, to: 148, badge: "myth", text: b("Khoa học đã bác ý đó: Trái Đất đặc, có lõi kim loại.", "Science has ruled it out: the Earth is solid, with a metal core.") },
    { t: 156, to: 170, badge: "myth", text: b("Thế giới bên trong: đất cong lên khép kín trên đầu, một mặt trời nhỏ ở giữa.", "The world inside: the land curves up and closes overhead, around a small sun.") },
    { t: 172, to: 186, badge: "myth", text: b("Những con vật to như quả đồi. Chúng là do chúng tôi tưởng tượng ra.", "Animals as big as hills. We made them up.") },
    { t: 195, to: 207, badge: "made", text: b("Đường ra: gai đá và mưa đá. Giữ vững tay lái!", "The way out: spikes and a storm of rock. Hold steady!") },
    { t: 217, to: 232, badge: "re", text: b("Nam Cực hôm nay: phủ băng. Khu rừng xưa nằm lại trong lớp đá và bùn.", "Antarctica today, under ice. The old forest is left in rock and mud.") },
  ];
  const TEXT = {
    title: b("Hành trình: Nam Cực xanh và Trái Đất rỗng", "Journey: green Antarctica and the hollow Earth"),
    intro: b("Bốn phút: rừng mưa ở Nam Cực khoảng 90 triệu năm trước, một hẻm vực, rồi một chuyện kể đã bị khoa học bác bỏ.", "Four minutes: a rainforest in Antarctica about 90 million years ago, a gorge, then a story that science has ruled out."),
    howTouch: b("Kéo ngón tay để lái. Giữ Tăng tốc hoặc Phanh. Buông tay, tàu tự bay.", "Drag to steer. Hold Boost or Brake. Let go and the ship flies itself."),
    howKeys: b("Lái bằng phím mũi tên hoặc WASD, Cách: tăng tốc, Shift: phanh, V: đổi góc nhìn, Esc: tạm dừng.", "Steer with the arrows or WASD. Space boosts, Shift brakes, V changes view, Esc pauses."),
    start: b("Bắt đầu", "Start"), scenic: b("Ngắm cảnh", "Scenic"), hard: b("Thử thách", "Challenge"),
    modes: b("Ngắm cảnh: buông tay, tàu tự bay. Thử thách: tự lái qua gai đá và đá rơi, vỏ tàu vỡ thì quay lại điểm lưu.", "Scenic: let go and the ship flies itself. Challenge: you fly through spikes and falling rock; if the hull breaks you go back to a checkpoint."),
    score: b("Điểm", "Score"), best: b("Kỷ lục", "Best"), newBest: b("Kỷ lục mới!", "New best!"), nearMiss: b("Suýt trúng", "Near miss"), breaks: b("Số lần vỡ tàu", "Times broken up"), mode: b("Chế độ", "Mode"),
    saved: b("Đã lưu điểm", "Checkpoint"), savedAt: { gorge: b("Hẻm vực", "The gorge"), falls: b("Thác", "The falls"), shaft: b("Đường xuống", "The way down"), hollow: b("Thế giới bên trong", "The world inside"), climb: b("Đường ra", "The way out"), out: b("Cửa cực", "The polar opening") },
    broke: b("Vỏ tàu vỡ. Quay lại điểm lưu…", "Hull broken. Back to the checkpoint…"), warn: b("Đá rơi phía trước!", "Falling rock ahead!"),
    cracked: { left: b("Nứt vỏ bên trái", "Hull cracked, left side"), right: b("Nứt vỏ bên phải", "Hull cracked, right side"), nose: b("Nứt mũi tàu", "Hull cracked at the nose"), tail: b("Nứt đuôi tàu", "Hull cracked at the tail"), belly: b("Nứt đáy tàu", "Hull cracked underneath") },
    loading: b("Đang dựng cảnh…", "Building the scene…"), home: b("Về SkywardX", "Back to SkywardX"),
    boost: b("Tăng tốc", "Boost"), brake: b("Phanh", "Brake"), view: b("Đổi góc nhìn", "Change view"), pause: b("Tạm dừng", "Pause"), sound: b("Bật hoặc tắt âm thanh", "Sound on or off"), lang: b("Read in English", "Đọc tiếng Việt"),
    paused: b("Đang tạm dừng", "Paused"), resume: b("Bay tiếp", "Resume"), replay: b("Bay lại từ đầu", "Fly again"), free: b("Bay tự do", "Free flight"), freeStart: b("Bay tự do", "Free flight"),
    wave: b("Sóng phía sau", "Wave behind"), hull: b("Vỏ tàu", "Hull"), rear: b("Camera sau", "Rear camera"),
    mapTitle: b("Bản đồ Piri Reis, 1513 (vẽ lại phỏng theo ý)", "Piri Reis map, 1513 (our own sketch)"),
    endTitle: b("Đâu là thật, đâu là chuyện kể", "What is true and what is a story"),
    facts: [
      b("Lõi trầm tích ở thềm lục địa Tây Nam Cực giữ rễ, phấn hoa và bào tử của một rừng mưa ôn đới đất thấp, 92 đến 83 triệu năm trước, ở khoảng vĩ độ 82 độ nam. Trung bình năm chừng 12 °C, không có tấm băng lớn. Đêm mùa đông kéo dài nhiều tháng.", "A sediment core from the West Antarctic shelf holds roots, pollen and spores of a temperate lowland rainforest, 92 to 83 million years old, at about 82 degrees south. About 12 °C on average over the year, with no large ice sheet. In winter night lasted for months."),
      b("Bản đồ Piri Reis (1513): có người đọc ra một Nam Cực không băng. Các nhà sử học bản đồ không đồng ý: nhiều khả năng đó là bờ biển Nam Mỹ bị uốn cho vừa tấm da. Không ai có thể đã vẽ một khu rừng 90 triệu năm tuổi.", "The Piri Reis map (1513): some read an ice-free Antarctica in it. Historians of maps do not: most likely it is the coast of South America, bent to fit the sheet. Nobody could have mapped a forest 90 million years old."),
      b("Trái Đất rỗng: Halley (1692) nghĩ có các lớp vỏ lồng nhau, Symmes (1818) nghĩ có lỗ ở hai cực. Đã bị bác: thí nghiệm Schiehallion (1774) và các phép cân sau đó cho khối lượng riêng trung bình gần 5,5 g/cm³, gấp đôi đá trên mặt; sóng địa chấn cho thấy lớp phủ đặc và lõi kim loại.", "Hollow Earth: Halley (1692) proposed shells inside the Earth, Symmes (1818) openings at the poles. Disproved: the Schiehallion experiment (1774) and later weighings give a mean density near 5.5 g/cm³, twice that of surface rock, and earthquake waves show a solid mantle and a metal core."),
      b("Hẻm vực ở đây là tưởng tượng, nhưng vách đá theo độ cao đo thật ở Hổ Khiêu Hiệp (chỗ hẹp chừng 25 m) và khúc quanh Yarlung Tsangpo (sâu nhất khoảng 6.000 m). Thác Devil's Throat ở Iguazú cao khoảng 80 m.", "The gorge is made up, but its walls follow measured heights from Tiger Leaping Gorge (about 25 m at its narrowest) and the Yarlung Tsangpo bend (about 6,000 m deep at most). The Devil's Throat at Iguazú drops about 80 m."),
    ],
    source: b("Nguồn về rừng Nam Cực: Klages và cộng sự (2020), Nature 580, 81-86. Độ cao hẻm vực: Terrain Tiles. Cảnh vật, con vật và con tàu được dựng để hình dung, không phải ảnh chụp. Sinh vật dưới lòng đất là của chúng tôi tưởng tượng.", "Source for the Antarctic forest: Klages et al. (2020), Nature 580, 81-86. Gorge heights: Terrain Tiles. The land, the animals and the ship are drawn to picture a place; they are not photographs. The creatures below ground are our own."),
    noGl: b("Máy này không mở được cảnh 3D (cần WebGL 2).", "This device cannot open the 3D scene (WebGL 2 is needed)."),
    lost: b("Cảnh 3D vừa bị máy đóng lại.", "The device closed the 3D scene."), reload: b("Tải lại", "Reload"),
  };
  function clockText(t, lang) {
    const vi = lang !== "en";
    if (t < 106) return vi ? "Khoảng 90 triệu năm trước" : "About 90 million years ago";
    if (t < 214) return vi ? "Chuyện kể" : "A story";
    return vi ? "Ngày nay" : "Today";
  }
  const lowK = () => 0;
  /* how far the camera might lift its nose (radians): up the gorge walls, and at the first sight of the world inside */
  const camPitch = (t) => curve([[36, 0], [44, 0.07], [88, 0.07], [96, 0], [147, 0], [153, 0.13], [163, 0.11], [174, 0]], t);
  chapter.camPitch = camPitch;

  const api = { id: "hollow", END, S_END, SCENES, sceneAt, sOfT, tOfS, speed, curve, hash, noise, smooth, midX, midY, floor, roof, surface, halfWidth, CEIL, FLOOR, R, lowK, clockText,
    setGorge, hasGorge, measured, wall, floorHalf, gorgeAt, forestLand, innerLand, iceLand, tubeW, tubeH, bowl, inTube, cave, TOOTH, BEAMS_FROM, BEAMS_TO, camPitch, LEDGE, HOLE, DEEP_Y, ICE, S_GORGE, S_TIGER, S_LIP, S_TUBE, S_HOLLOW, S_CLIMB, S_OUT,
    SHAPES, OBSTACLES, HAZARDS, CHECKPOINTS, chapter, create, step, CARD, CAPTIONS, TEXT, BADGE };
  if (typeof module === "object" && module.exports) module.exports = api; else global.JourneyRouteHollow = api;
})(typeof window !== "undefined" ? window : globalThis);
