/* SKY-179: the route of the last day of the dinosaurs: time line, land, corridor, ship, wave and words. No THREE, no DOM,
   so tests run it under node. Axes: s is metres along the route (world z = -s), u is metres right of the middle line. */
(function (global) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /* piecewise line through [t, value] pairs */
  function curve(keys, t) { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0])); } return keys[keys.length - 1][1]; }

  /* ---------------- time line ---------------- */
  const END = 185, IMPACT = 46, SHOCK = 57, BLAST = 66;
  const SCENES = [{ id: "morning", from: 0 }, { id: "impact", from: 40 }, { id: "quake", from: 55 }, { id: "fire", from: 75 }, { id: "wave", from: 115 }, { id: "after", from: 160 }];
  const sceneAt = (t) => { let i = 0; while (i + 1 < SCENES.length && t >= SCENES[i + 1].from) i++; return i; };
  const V = [[0, 150], [7, 105], [38, 105], [45, 165], [54, 170], [58, 110], [67, 110], [74, 180], [100, 185], [118, 195], [155, 200], [165, 215], [185, 190]];   // metres a second with hands off
  const DT = 0.25, TAB = [0];
  for (let i = 1; i <= 1000; i++) TAB.push(TAB[i - 1] + curve(V, (i - 0.5) * DT) * DT);   // runs past the end so chunks ahead exist
  const sOfT = (t) => { const k = clamp(t / DT, 0, TAB.length - 1.001), i = Math.floor(k); return t < 0 ? t * V[0][1] : lerp(TAB[i], TAB[i + 1], k - i); };
  function tOfS(s) { if (s <= 0) return s / V[0][1]; let a = 0, b = TAB.length - 1; if (s >= TAB[b]) return b * DT; while (b - a > 1) { const m = (a + b) >> 1; if (TAB[m] <= s) a = m; else b = m; } return (a + (s - TAB[a]) / (TAB[b] - TAB[a])) * DT; }
  const S_END = sOfT(END);
  /* the clock of the real day, in seconds from the impact */
  const CLOCK = [[0, -21600], [30, -900], [40, -10], [46, 0], [55, 60], [62, 300], [75, 2400], [115, 3600], [160, 5400], [166, 36000], [176, 259200], [185, 1814400]];
  const realAt = (t) => curve(CLOCK, t);
  function clockText(t, lang) {
    const r = realAt(t), a = Math.abs(r), vi = lang !== "en", sign = r < 0 ? "−" : "+";
    if (a >= 1209600) return vi ? "T + vài tuần" : "T + weeks";
    const n = a >= 172800 ? [Math.round(a / 86400), "ngày", "days"] : a >= 7200 ? [Math.round(a / 3600), "giờ", "hours"] : a >= 100 ? [Math.round(a / 60), "phút", "min"] : [Math.round(a), "giây", "s"];
    return "T " + sign + " " + n[0] + " " + n[vi ? 1 : 2];
  }

  /* ---------------- the land ---------------- */
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
  const TAU = Math.PI * 2;
  /* story seconds as route metres, so that the land can be laid out by the time line */
  const at = (keys) => keys.map(([t, v]) => [sOfT(t), v]);
  const BEND = at([[0, 55], [34, 45], [40, 8], [54, 8], [66, 95], [75, 110], [115, 130], [124, 160], [152, 150], [162, 45], [185, 30]]);
  const WALL = at([[52, 0], [58, 26], [66, 70], [76, 104], [100, 92], [118, 116], [154, 112], [164, 55], [172, 0]]);
  const GATES = [82, 100, 124, 139, 151].map(sOfT);
  const midX = (s) => curve(BEND, s) * Math.sin(TAU * s / 1150 + 0.8 * Math.sin(TAU * s / 2900));
  const riverAt = (s) => (curve(WALL, s) > 20 ? 14 : 38) * Math.sin(TAU * s / 760 + 1.3) * (1 - smooth(sOfT(38), sOfT(41), s) * (1 - smooth(sOfT(54), sOfT(58), s)) * 0.6);
  const wallHeight = (s) => curve(WALL, s);
  /* half width of the canyon floor; narrow gates at five places */
  function floorHalf(s) { let w = 78 + 16 * Math.sin(TAU * s / 690) + 8 * Math.sin(TAU * s / 233); for (let i = 0; i < GATES.length; i++) { const d = (s - GATES[i]) / 70; if (d > -2 && d < 2) w = lerp(w, 34, Math.exp(-d * d * 1.6)); } return w; }
  /* 1 where the ship comes down among the animals */
  const lowK = (s) => smooth(sOfT(3), sOfT(8), s) * (1 - smooth(sOfT(39), sOfT(45), s)) + smooth(sOfT(54), sOfT(58), s) * (1 - smooth(sOfT(68), sOfT(73), s));
  let BAR = null;   // the sand bar the hunter stands on
  function plain(u, x, s) {
    let h = 3.5 + 9 * noise(x / 230, s / 230) + 3 * noise(x / 61 + 9, s / 61) + 0.8 * noise(x / 17, s / 17);
    /* a flat flood plain where the ship flies low */
    h = lerp(h, 2.2 + (h - 3.5) * 0.12, (1 - smooth(sOfT(40), sOfT(46), s)) * (1 - smooth(70, 170, Math.abs(u))));
    const au = Math.abs(u); if (au > 200) h += smooth(200, 700, au) * 34 * noise(x / 380 + 3, s / 380);
    if (u < -380) h = lerp(h, -5, smooth(-380, -720, u + 90 * noise(s / 300, 4.2)));   // the Gulf to the left
    const rw = 30 + 12 * noise(s / 240, 7.7), d = Math.abs(u - riverAt(s)) + 9 * (noise(x / 37, s / 37) - 0.5);
    h = lerp(-5, h, smooth(rw * 0.65, rw * 1.55, d));
    if (BAR) { const a = (u - BAR.u) / 11, b = (s - BAR.s) / 24, k = a * a + b * b; if (k < 3) h = lerp(h, Math.max(h, 1.3), smooth(2.4, 0.9, k)); }
    return h;
  }
  function gorge(u, x, s, H) {
    const d0 = Math.abs(u - riverAt(s)) + 7 * (noise(x / 23, s / 23) - 0.5);
    let h = lerp(-4, 2.2 + 3.5 * noise(x / 31, s / 31) + 1.4 * noise(x / 8.3, s / 8.3), smooth(10, 24, d0));
    /* side gullies bite back into the walls here and there */
    const side = u < 0 ? 11.3 : 47.9, gully = 46 * smooth(0.66, 0.86, noise(s / 96, side + 9)), d = Math.abs(u) - floorHalf(s) - gully + 26 * (noise(s / 63, side) - 0.5) + 11 * (noise(s / 17.5, side + 3) - 0.5);
    if (d <= 0) return h;
    const talus = smooth(0, 16, d) * 0.17, k = clamp((d - 14) / 30, 0, 1) * 4, step = Math.floor(k), face = (Math.min(step, 3) + smooth(0, 0.55, k - step)) / 4;
    let top = talus + 0.83 * (k >= 4 ? 1 : face);
    h = lerp(h, H, top);
    h += smooth(10, 30, d) * (5 * (noise(x / 9, s / 9) - 0.5)) + smooth(30, 90, d) * (22 * (noise(x / 120, s / 120) - 0.45) + 40 * smooth(100, 600, d) * noise(x / 410, s / 410));
    return h;
  }
  /* the one height of the land, used by the mesh and by every collision; water lies at 0 */
  function height(x, s) {
    const u = x - midX(s), H = curve(WALL, s);
    if (H <= 0) return plain(u, x, s);
    const w = smooth(0, 45, H); return w >= 1 ? gorge(u, x, s, H) : lerp(plain(u, x, s), gorge(u, x, s, H), w);
  }
  const surface = (x, s) => Math.max(0, height(x, s));

  /* arches across the gorge: the underside is a flat bow, open in the middle */
  const ARCHES = [[81, 74], [92, 72], [110, 66], [121, 70], [133, 68], [146, 64], [153, 70]].map(([t, apex]) => ({ s: sOfT(t), half: floorHalf(sOfT(t)) + 22, apex, thick: 13, depth: 17 }));
  const underArch = (a, u) => { const k = Math.min(1, Math.abs(u) / a.half); return a.apex - (a.apex - 18) * k * k * k * k; };
  /* stone needles standing off the walls, close to where the ship goes by: u metres, radius and height */
  const NEEDLES = [[76, -1, 62], [87, 1, 70], [97, -1, 56], [104, 1, 64], [128, -1, 72], [137, 1, 58], [141, -1, 66], [150, 1, 74]].map(([t, side, high]) => ({ s: sOfT(t), u: side * (floorHalf(sOfT(t)) - 13), r: 8, high }));

  /* ---------------- corridor ---------------- */
  const CLIMB = at([[0, 24], [7, 14], [18, 14], [20, 12], [23, 14], [38, 14], [45, 30], [52, 42], [58, 17], [67, 17], [73, 40], [115, 37], [158, 40], [163, 90], [170, 260], [178, 480], [185, 620]]);
  const midY = (s) => curve(CLIMB, s);
  /* how far left and right the ship is free to go; beyond it a soft pull brings it back */
  function halfWidth(s) { const w = smooth(0, 70, curve(WALL, s)); return lerp(110, clamp(floorHalf(s) - 14, 18, 90), w); }
  const CEIL = 46, FLOOR = 9;

  /* ---------------- the ship and the wave ---------------- */
  const WAVE_T = 115, WAVE_GONE = 168, WAVE_HIGH = 112;
  const TARGET = [[115, 820], [124, 470], [129, 290], [135, 330], [149, 250], [153, 80], [157, 90], [163, 520], [168, 900]];
  const R = 4.5;   // the ship as a ball
  function create(t) {
    const s = sOfT(t || 0);
    const o = { s, t: tOfS(s), u: 0, v: 0, vu: 0, vy: 0, speed: curve(V, t || 0), boost: 0, brake: 0, idle: 9, wave: null, gap: 1e9, push: 0, hull: 100, contacts: 0, catches: 0, clock: 0, scrape: 0, hit: 0, caught: 0, done: false, auto: true, minGap: 1e9 };
    if (o.t >= WAVE_T && o.t < WAVE_GONE) { o.gap = curve(TARGET, o.t); o.wave = s - o.gap; }
    return o;
  }
  /* one step. In: x, y -1..1, boost, brake, active (the person is touching a control), auto (forced autopilot) */
  function step(o, inp, dt) {
    inp = inp || {}; o.hit = 0; o.caught = 0; o.scrape = Math.max(0, o.scrape - dt * 3);
    if (o.done) return o;
    o.clock += dt;
    const active = !inp.auto && (inp.active || inp.x || inp.y || inp.boost || inp.brake);
    o.idle = active ? 0 : o.idle + dt; o.auto = !!inp.auto || o.idle > 3;
    o.boost += ((inp.boost && !o.auto ? 1 : 0) - o.boost) * Math.min(1, dt * 4); o.brake += ((inp.brake && !o.auto ? 1 : 0) - o.brake) * Math.min(1, dt * 5);
    o.push = Math.max(0, o.push - dt);
    const nom = curve(V, o.t);
    let want = nom * (1 + 0.42 * o.boost - 0.36 * o.brake); if (o.push > 0) want = nom * 1.35;
    o.speed += (want - o.speed) * Math.min(1, dt * 2.6);
    const s0 = o.s; o.s += o.speed * dt; o.t = tOfS(o.s);
    /* steering: the stick asks for a speed sideways, a bend throws the ship outwards a little */
    const hw = halfWidth(o.s);
    let au, ay;
    if (o.auto) { au = clamp(-o.u * 1.5, -55, 55); ay = clamp(-o.v * 1.4, -30, 30); }
    else { au = (inp.x || 0) * 68; ay = (inp.y || 0) * 44; if (!inp.x) au -= o.u * 0.3; if (!inp.y) ay -= o.v * 0.3; const bend = midX(o.s + 40) - 2 * midX(o.s) + midX(o.s - 40); au -= clamp(bend / 1600 * o.speed * o.speed * 0.09, -24, 24); }
    if (Math.abs(o.u) > hw) au -= Math.sign(o.u) * (Math.abs(o.u) - hw) * 3.2;
    o.vu += (au - o.vu) * Math.min(1, dt * 7); o.vy += (ay - o.vy) * Math.min(1, dt * 7);
    o.u += o.vu * dt; o.v += o.vy * dt;
    if (o.v > CEIL) { o.v = CEIL; o.vy = Math.min(0, o.vy); }
    const base = midY(o.s); if (o.v < FLOOR - base) { o.v = FLOOR - base; o.vy = Math.max(0, o.vy); }
    collide(o, base, dt, s0);
    wave(o, dt, nom);
    if (o.t >= END - 0.001) o.done = true;
    return o;
  }
  function knock(o, k) { if (o.scrape > 0.6) { o.scrape = 1; return; } o.scrape = 1; o.hit = k; o.contacts++; o.hull = Math.max(10, o.hull - 3 - 7 * k); o.speed *= 1 - 0.3 * k; }
  function collide(o, base, dt, s0) {
    const x = midX(o.s) + o.u, y = base + o.v, g = surface(x, o.s);
    /* rock beside the ship: push back towards the middle */
    const side = o.u === 0 ? 0 : Math.sign(o.u);
    if (side && surface(x + side * (R + 2), o.s) > y - 1 && surface(x + side * (R + 2), o.s) > surface(x - side * R, o.s) + 3) { const k = clamp(Math.abs(o.vu) / 70 + 0.2, 0, 1); o.u -= side * (2 + 40 * dt); o.vu = -side * (14 + 22 * k); o.vy = Math.max(o.vy, 10); knock(o, k); }
    if (y - R < g) { const k = clamp(0.2 - o.vy / 45, 0.15, 1); o.v = g + R - base; o.vy = 14 + 18 * k; if (Math.abs(o.u) > 4 && g > 12) { o.u -= side * 3; o.vu = -side * 18; } knock(o, k); }
    for (let i = 0; i < NEEDLES.length; i++) {
      const n = NEEDLES[i], du = o.u - n.u, ds = o.s - n.s, d = Math.hypot(du, ds), reach = n.r + R;
      if (d < reach && base + o.v < n.high) { const away = du >= 0 ? 1 : -1; o.u = n.u + away * Math.sqrt(Math.max(0, reach * reach - ds * ds)) + away * 0.5; o.vu = away * 26; knock(o, 0.5); }
    }
    for (let i = 0; i < ARCHES.length; i++) {
      const a = ARCHES[i]; if (o.s < a.s - a.depth / 2 - R || s0 > a.s + a.depth / 2 + R) continue;
      const lo = underArch(a, o.u) - R * 0.6, hi = a.apex + a.thick, yy = base + o.v;
      if (yy > lo && yy < hi) { const up = yy > (lo + hi) / 2 + 4; o.v = (up ? hi : lo) - base; o.vy = up ? 16 : -20; knock(o, 0.5); }
    }
  }
  function wave(o, dt, nom) {
    if (o.t < WAVE_T || o.t >= WAVE_GONE) { o.wave = null; o.gap = 1e9; return; }
    if (o.wave === null) o.wave = o.s - curve(TARGET, WAVE_T);
    let gap = o.s - o.wave;
    o.wave += (nom + clamp((gap - curve(TARGET, o.t)) * (o.t > 149 && o.t < 158 ? 0.9 : 0.22), -40, 150)) * dt;
    gap = o.s - o.wave;
    if (gap < 45) { o.wave = o.s - 45; gap = 45; if (o.push <= 0) { o.push = 2.4; o.caught = 1; o.catches++; o.hull = Math.max(10, o.hull - 14); o.vy += 16; } }
    o.gap = gap; if (o.t < 158 && gap < o.minGap) o.minGap = gap;
  }

  /* ---------------- who lives where ---------------- */
  const LONG = { alamosaurus: [26.2, 4.2], edmontosaurus: [11.1, 2.1], triceratops: [8.2, 2.9], trex: [12.3, 2.2] };
  /* how far a body reaches towards the middle line, for one heading */
  const across = (a, yaw) => Math.abs(Math.sin(yaw)) * LONG[a.kind][0] * a.size / 2 + LONG[a.kind][1] * a.size / 2;
  const HERD = [];
  let uid = 0;
  const one = (kind, s, u, o) => { const i = uid++, h = hash(i, 5), a = Object.assign({ kind, s, u, head: (h - 0.5) * 0.6, size: 1, graze: 0, ph: h * 6.28, pace: 0.5 + hash(i, 9) }, o); a.size *= 1.22; HERD.push(a); return a; };   // a little larger than life, to read from a passing ship
  /* the bank that is nearer the flight line on the side away from the river */
  const dry = (s) => (riverAt(s) > 0 ? -1 : 1);
  function group(kind, s, side, n, u, o) { for (let i = 0; i < n; i++) { const h = hash(uid, 31); one(kind, s + (i - (n - 1) / 2) * (o.gap || 11) + (h - 0.5) * 7, side * (u + (i % 2) * (o.step || 7) + 4 * hash(uid, 32)), Object.assign({ size: (o.size || 1) * (i % 3 === 2 ? 0.7 : 0.92 + 0.16 * h), head: side * (o.turn || 0.2) + (h - 0.5) * 0.4, graze: o.graze == null ? (h < 0.6 ? 1 : 0) : o.graze }, o.more)); } }
  const P = (t, plus) => sOfT(t) + (plus || 0);
  /* t = 8: horned heads on the bank */
  { const s = P(8, 26), d = dry(s); group("triceratops", s, d, 5, 13, { size: 1.25, turn: 0.5 }); group("alamosaurus", P(8, 80), -d, 2, 24, { size: 1.2, gap: 30 }); }
  /* t = 14 and 28: the big ones wading where the river crosses under the flight line */
  const crossing = (s) => { let best = s; for (let q = s - 190; q <= s + 190; q += 4) if (Math.abs(riverAt(q)) < Math.abs(riverAt(best)) || Math.abs(riverAt(best)) > 6 && Math.abs(riverAt(q)) < 6) best = q; return best; };
  for (const [t, plus] of [[14, 45], [30, 0]]) { const s = crossing(P(t, plus)); for (const [ds, u, yaw, size] of [[-14, -17, 0.25, 1.2], [6, 18, -0.2, 1.3], [34, -24, -0.3, 1.0], [52, 27, 0.3, 0.75], [70, -19, 0.1, 1.15]]) one("alamosaurus", s + ds, u, { head: yaw, size, wade: 1, graze: ds > 30 ? 1 : 0 }); }
  /* t = 20: the hunter on its sand bar */
  { const s = P(20, 12), side = riverAt(s) > 0 ? 1 : -1; BAR = { s, u: side * clamp(Math.abs(riverAt(s)), 14, 17) }; one("trex", s, BAR.u, { head: side * 0.35, size: 1.3, wade: 1, hunter: 1 }); group("alamosaurus", P(20, 45), -side, 2, 17, { size: 1.15, gap: 34 }); }
  /* t = 27 */
  { const s = P(27, 26), d = dry(s); group("triceratops", s, d, 4, 14, { size: 1.15, turn: 0.9 }); group("alamosaurus", P(27, 30), -d, 2, 19, { size: 1.25, gap: 36 }); }
  /* t = 34: drinking at the water's edge */
  { const s = P(34, 26), side = riverAt(s) > 0 ? 1 : -1; for (let i = 0; i < 5; i++) { const q = s + (i - 2) * 13, edge = riverAt(q) - side * 24; one("edmontosaurus", q, Math.abs(edge) < 11 ? -side * 13 : edge, { head: -side * 1.0, size: 1.3, drink: 1, graze: 1 }); } group("alamosaurus", P(34, 75), -side, 3, 22, { size: 1.2, gap: 28 }); }
  /* and someone always close in between */
  for (let t = 5.6, i = 0; t < 41; t += 0.75, i++) { const s = P(t, 30), side = i % 2 ? 1 : dry(s), kind = Math.abs(riverAt(s)) < 24 ? "alamosaurus" : ["alamosaurus", "edmontosaurus", "triceratops"][i % 3]; group(kind, s, side, kind === "alamosaurus" ? 1 : 2, kind === "alamosaurus" ? 19 : 14, { size: kind === "alamosaurus" ? 1.15 : 1.2 }); }
  for (let t = 41, i = 0; t < 54; t += 2, i++) group(["edmontosaurus", "triceratops", "alamosaurus"][i % 3], P(t, 40), i % 2 ? 1 : -1, 3, 30, {});
  /* t = 56 to 70: everything that can run is running our way, beside and ahead of the ship */
  for (let t = 56.6, i = 0; t < 70; t += 0.42, i++) { const side = i % 2 ? 1 : -1, kind = i % 7 === 3 ? "alamosaurus" : i % 3 ? "edmontosaurus" : "triceratops", pace = 0.8 + 0.5 * hash(i, 44), dash = (kind === "alamosaurus" ? 5 : 8) * (0.7 + 0.4 * pace);
    for (let j = 0; j < (kind === "alamosaurus" ? 1 : 2); j++) one(kind, P(t, 35 + j * 13) - dash * Math.max(0, t - SHOCK), side * (13 + j * 8 + 7 * hash(i, 45) + (kind === "alamosaurus" ? 12 : 0)), { head: 0, size: kind === "alamosaurus" ? 1.1 : 1.25, pace, run: 1 }); }
  /* no one is born in the river unless it wades or drinks there */
  for (const a of HERD) if (a.kind === "alamosaurus" && !a.run && height(midX(a.s) + a.u, a.s) < 0.6) a.wade = 1;
  for (const a of HERD) if (!a.wade && !a.drink) { const out = a.u >= riverAt(a.s) ? 3 : -3; for (let i = 0; i < 30 && height(midX(a.s) + a.u, a.s) < 0.6; i++) a.u += out; if (Math.abs(a.u) < across(a, a.head) + 8) a.u = (a.u < 0 ? -1 : 1) * (across(a, a.head) + 8); }
  HERD.sort((a, b) => a.s - b.s);
  /* where an animal is at story second t */
  function herdAt(a, t, out) {
    const start = SHOCK + a.ph * 0.25 - (a.run ? 1 : 0), running = t > start, big = a.kind === "alamosaurus";
    const walk = a.graze || a.hunter ? 0 : big ? 0.5 : 0.7, dash = (big ? 5 : 8) * (0.7 + 0.4 * a.pace), went = Math.max(0, t - start), before = Math.min(t, start);
    /* they flee down the valley, away from the sea */
    const along = -Math.atan((midX(a.s + 20) - midX(a.s - 20)) / 40) + (a.pace - 1) * 0.12;
    let yaw = a.head; if (running) yaw += Math.atan2(Math.sin(along - a.head), Math.cos(along - a.head)) * clamp(went / 1.6, 0, 1);
    const since = before - tOfS(a.s);
    let s = a.s + Math.cos(a.head) * walk * since + Math.cos(yaw) * went * dash, u = a.u - Math.sin(a.head) * walk * since * 0.3;
    const side = a.u < 0 ? -1 : 1, keep = across(a, yaw) + 8;
    u = side * Math.max(keep, Math.abs(u));
    if (running && wallHeight(s) > 20) u = side * Math.max(keep, Math.min(Math.abs(u), floorHalf(s) - 9));
    out = out || {}; out.s = s; out.u = u; out.yaw = yaw; out.running = running; out.walk = walk; out.dash = dash; out.went = went; out.before = before; return out;
  }

  /* ---------------- ground mesh ---------------- */
  /* One stretch of land as a grid that follows the gorge: columns are packed where the walls stand. The heights come from
     height(), so what is drawn is what the ship hits. Arrays are reused by the caller. */
  const CHUNK = 320, ROW = 5, ROWS = CHUNK / ROW + 1;
  const DIN = [0, 0.12, 0.24, 0.36, 0.47, 0.57, 0.66, 0.74, 0.82, 0.9];                  // shares of the floor, middle outwards
  const DOUT = [-12, -7, -3, 0, 3, 6, 9, 12, 15, 17, 19, 22, 24, 26, 29, 31, 34, 37, 40, 43, 47, 53, 62, 76, 96, 125, 165, 220, 300, 410, 560, 760, 1050, 1500];
  const HALF = DIN.length + DOUT.length, COLS = HALF * 2 - 1;
  function column(j, W) { const i = Math.abs(j - (HALF - 1)), sg = j < HALF - 1 ? -1 : 1; return sg * (i < DIN.length ? DIN[i] * (W - 12) : i - DIN.length < DOUT.length ? W + DOUT[i - DIN.length] : 0); }
  /* one row across the land at route distance s, written from slot `at` */
  function row(s, pos, data, at) {
    const W = Math.max(40, floorHalf(s)), mx = midX(s), H = curve(WALL, s);
    for (let j = 0; j < COLS; j++) {
      const u = column(j, W), x = mx + u, h = height(x, s), k = at + j, d = Math.abs(u) - W;
      pos[k * 3] = x; pos[k * 3 + 1] = Math.max(0, h); pos[k * 3 + 2] = -s;
      data[k * 4] = smooth(0, 45, H);                                                  // how much this is gorge
      data[k * 4 + 1] = H > 0 ? clamp(1 - 0.55 * Math.exp(-((d - 6) * (d - 6)) / 260) * smooth(0, 60, H), 0.35, 1) : 1;   // shade caught at the foot of the walls
      data[k * 4 + 2] = clamp(-h, -4, 8);                                              // water depth; above zero is water, so the shore stays smooth
      data[k * 4 + 3] = clamp(H > 20 ? (d > 55 ? 1 : 0) : smooth(60, 150, Math.abs(u - riverAt(s))), 0, 1);   // forest
    }
  }
  function chunk(n, pos, data) {
    pos = pos || new Float32Array(ROWS * COLS * 3); data = data || new Float32Array(ROWS * COLS * 4);
    for (let r = 0; r < ROWS; r++) row(n * CHUNK + r * ROW, pos, data, r * COLS);
    return { pos, data, rows: ROWS, cols: COLS };
  }

  /* ---------------- words ---------------- */
  const b = (vi, en) => ({ vi, en });
  const BADGE = { re: b("Phục dựng", "Reconstruction"), model: b("Mô hình", "Model"), made: b("Hình dung", "Imagined") };
  const CAPTIONS = [
    { t: 1, to: 14, badge: "re", text: b("66 triệu năm trước, một buổi sáng bên bờ Vịnh Mexico. Sông, bãi bồi, rừng lá kim, cọ và những loài hoa đầu tiên.", "66 million years ago, a morning by the Gulf of Mexico. Rivers, flood plains, conifers, palms and some of the first flowers.") },
    { t: 15, to: 27, badge: "re", text: b("Đàn Alamosaurus thong thả ăn lá. Bay cạnh bạn là Quetzalcoatlus, sải cánh rộng chừng mười mét.", "A herd of Alamosaurus browses. Gliding beside you is Quetzalcoatlus, about ten metres from wing tip to wing tip.") },
    { t: 28, to: 39, badge: "re", text: b("Khủng long sừng gặm cỏ, T. rex đi săn. Với chúng, hôm nay chỉ là một ngày như mọi ngày.", "Horned dinosaurs graze and T. rex hunts. For them this is a day like any other.") },
    { t: 40, to: 47, badge: "model", text: b("Một Mặt Trời thứ hai: tiểu hành tinh rộng khoảng 10 km đang lao xuống phía Yucatán.", "A second Sun: an asteroid about 10 km wide is falling towards Yucatán.") },
    { t: 48, to: 55, badge: "model", text: b("Nó đâm xuống Chicxulub. Hơi nóng và đá vụn dựng thành cột. Khoảng cách và vị trí ở đây không theo tỷ lệ thật.", "It strikes Chicxulub. A column of vapour and rock climbs. Distance and place here are not to scale.") },
    { t: 56, to: 66, badge: "re", text: b("Mặt đất rung chuyển. Các loài vật bỏ chạy.", "The ground shakes. The animals run.") },
    { t: 67, to: 75, badge: "made", text: b("Đá rơi. Phía trước là một hẻm núi: nơi này là tưởng tượng, để bạn có đường bay.", "Rocks are falling. Ahead is a canyon: this place is made up, to give you somewhere to fly.") },
    { t: 77, to: 92, badge: "model", text: b("Khoảng 40 phút sau va chạm, hạt đá nóng chảy bắt đầu rơi lại xuống khắp nơi.", "About 40 minutes after the impact, beads of melted rock begin to fall back everywhere.") },
    { t: 94, to: 113, badge: "re", text: b("Chúng nung đỏ bầu trời. Nhiều cánh rừng bốc cháy.", "They turn the sky red and hot. Many forests catch fire.") },
    { t: 116, to: 130, badge: "model", text: b("Chừng một giờ sau, sóng cao hơn 100 m ở ngoài vịnh đã tới. Biển đang tràn vào hẻm núi, ngay sau lưng bạn.", "About an hour later come waves, over 100 m high out in the Gulf. The sea is pouring into the canyon behind you.") },
    { t: 132, to: 145, badge: "made", text: b("Giữ tốc độ! Lách qua cửa hẹp và những vòm đá.", "Keep your speed! Thread the narrow gates and the stone arches.") },
    { t: 147, to: 158, badge: "made", text: b("Phanh quá lâu, sóng sẽ đuổi kịp.", "Brake too long and the wave will catch you.") },
    { t: 162, to: 172, badge: "model", text: b("Bay lên qua khói. Bụi và bồ hóng che Mặt Trời, cái lạnh kéo dài nhiều năm.", "Up through the smoke. Dust and soot hide the Sun, and the cold lasts for years.") },
    { t: 174, to: 185, badge: "re", text: b("Khoảng ba phần tư số loài biến mất. Thú nhỏ và chim sống sót.", "About three quarters of all species are lost. Small mammals and birds live on.") },
  ];
  const TEXT = {
    title: b("Hành trình: ngày cuối của khủng long", "Journey: the last day of the dinosaurs"),
    intro: b("Ba phút bay qua một ngày cách đây 66 triệu năm. Thời gian đã được nén lại; hẻm núi và địa điểm cụ thể là tưởng tượng.", "A three-minute flight through one day, 66 million years ago. Time is compressed; the canyon and the exact place are made up."),
    howTouch: b("Kéo ngón tay để lái. Giữ Tăng tốc hoặc Phanh. Buông tay, tàu tự bay.", "Drag to steer. Hold Boost or Brake. Let go and the ship flies itself."),
    howKeys: b("Lái bằng phím mũi tên hoặc WASD, Cách: tăng tốc, Shift: phanh, V: đổi góc nhìn, Esc: tạm dừng.", "Steer with the arrows or WASD. Space boosts, Shift brakes, V changes view, Esc pauses."),
    start: b("Bắt đầu", "Start"), loading: b("Đang dựng cảnh…", "Building the scene…"), home: b("Về SkywardX", "Back to SkywardX"),
    boost: b("Tăng tốc", "Boost"), brake: b("Phanh", "Brake"), view: b("Đổi góc nhìn", "Change view"), pause: b("Tạm dừng", "Pause"), sound: b("Bật hoặc tắt âm thanh", "Sound on or off"), lang: b("Read in English", "Đọc tiếng Việt"),
    paused: b("Đang tạm dừng", "Paused"), resume: b("Bay tiếp", "Resume"), replay: b("Bay lại từ đầu", "Fly again"), free: b("Bay tự do 66 triệu năm", "Free flight, 66 million years ago"), freeStart: b("Bay tự do", "Free flight"),
    wave: b("Sóng phía sau", "Wave behind"), hull: b("Vỏ tàu", "Hull"), rear: b("Camera sau", "Rear camera"),
    endTitle: b("Sau ngày hôm đó", "After that day"),
    facts: [
      b("Cách đây 66 triệu năm, một tiểu hành tinh rộng khoảng 10 km đâm xuống Chicxulub, nay thuộc bán đảo Yucatán (Mexico).", "66 million years ago an asteroid about 10 km wide struck Chicxulub, on what is now Mexico's Yucatán peninsula."),
      b("Khoảng ba phần tư số loài trên Trái Đất biến mất, trong đó có mọi loài khủng long, trừ nhóm chim.", "About three quarters of the species on Earth vanished, including every dinosaur except the birds."),
      b("Chim chính là khủng long còn sống đến hôm nay. Thú nhỏ sống sót rồi dần dần sinh sôi.", "Birds are dinosaurs that are still with us. Small mammals came through and slowly spread."),
      b("Mô hình cho thấy sóng cao hơn 100 m ở Vịnh Mexico khoảng một giờ sau va chạm.", "Models show waves over 100 m high in the Gulf of Mexico about an hour after the impact."),
    ],
    source: b("Nguồn về sóng thần: Range và cộng sự (2022), AGU Advances, doi 10.1029/2021AV000627. Cảnh vật, con vật và con tàu được dựng để hình dung, không phải ảnh chụp. Các con vật được vẽ to hơn thật khoảng một phần năm cho dễ thấy.", "Source for the wave: Range et al. (2022), AGU Advances, doi 10.1029/2021AV000627. The land, the animals and the ship are drawn to picture the day; they are not photographs. The animals are drawn about a fifth larger than life so that you can see them."),
    noGl: b("Máy này không mở được cảnh 3D (cần WebGL 2).", "This device cannot open the 3D scene (WebGL 2 is needed)."),
    lost: b("Cảnh 3D vừa bị máy đóng lại.", "The device closed the 3D scene."), reload: b("Tải lại", "Reload"),
  };

  const api = { END, IMPACT, SHOCK, BLAST, SCENES, sceneAt, S_END, sOfT, tOfS, curve, realAt, clockText, hash, noise, midX, midY, riverAt, floorHalf, wallHeight, height, surface, halfWidth, ARCHES, underArch, CEIL, FLOOR, R, lowK, NEEDLES, HERD, herdAt, across, WAVE_T, WAVE_GONE, WAVE_HIGH, create, step, CHUNK, ROW, ROWS, COLS, column, row, chunk, CAPTIONS, TEXT, BADGE };
  if (typeof module === "object" && module.exports) module.exports = api; else global.JourneyRoute = api;
})(typeof window !== "undefined" ? window : globalThis);
