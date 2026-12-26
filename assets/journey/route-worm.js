/* SKY-182 chapter 3, "through the wormhole": the time line, the corridor, everything solid, the words and the maths of the
   wormhole's lens. Pure (no THREE, no DOM), so tests fly it under node. s is metres along the route (world z = -s), u metres
   right of the middle line. The ground of the two worlds comes from worm-ground.js; without it flat stand-ins are used. */
(function (global) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
  function curve(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], smooth(a[0], b[0], t)); }
    return keys[keys.length - 1][1];
  }
  const need = (name, file) => global[name] || (typeof module === "object" && module.exports ? (() => { try { return require(file); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; return null; } })() : null);

  /* ---------------- time ---------------- */
  const END = 240;
  const SCENES = [{ id: "rings", from: 0 }, { id: "worm", from: 50 }, { id: "fire", from: 82 }, { id: "hole", from: 130 }, { id: "entry", from: 150 }, { id: "coast", from: 168 }, { id: "dusk", from: 226 }];
  const sceneAt = (t) => { let id = SCENES[0].id; for (const c of SCENES) if (t >= c.from) id = c.id; return id; };
  const V = [[0, 60], [34, 70], [48, 58], [62, 52], [66, 64], [72, 46], [82, 50], [96, 56], [128, 58], [134, 80], [150, 90], [166, 80], [172, 66], [224, 64], [240, 52]];
  const speed = (t) => curve(V, t);
  const STEP = 0.05, DIST = new Float64Array(Math.round(END / STEP) + 1);
  for (let i = 1; i < DIST.length; i++) DIST[i] = DIST[i - 1] + STEP * speed((i - 0.5) * STEP);
  const S_END = DIST[DIST.length - 1];
  function sOfT(t) { if (t >= END) return S_END + (t - END) * speed(END); const x = Math.max(0, t) / STEP, i = Math.floor(x); return i >= DIST.length - 1 ? S_END : lerp(DIST[i], DIST[i + 1], x - i); }
  function tOfS(s) {
    if (s <= 0) return 0; if (s >= S_END) return END;
    let lo = 0, hi = DIST.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (DIST[m] <= s) lo = m; else hi = m; }
    return (lo + (s - DIST[lo]) / (DIST[hi] - DIST[lo])) * STEP;
  }
  const S_WORM = sOfT(50), S_FIRE = sOfT(82), S_HOLE = sOfT(130), S_ENTRY = sOfT(150), S_COAST = sOfT(168), S_DUSK = sOfT(226);

  /* ---------------- ground ---------------- */
  /* u on the ground is measured from a straight line (world x); the flight line over the sea winds between the stacks */
  const STAND = {
    fire: (u, s) => Math.max(0, Math.abs(u) - 46) * 0.9 + 5 * noise(u / 23, s / 31) * smooth(30, 60, Math.abs(u)),
    coast: (u, s) => Math.max(0, u - 75) * 0.45 * (0.6 + noise(u / 90, s / 140)),
  };
  const G = need("WormGround", "./worm-ground.js");
  const ground = () => global.WormGround || G || STAND;
  const LINE = 22, R = 4.5;
  const solidsOf = (which) => { const g = ground(); return g.solids ? g.solids(which) : []; };

  /* ---------------- the line flown ---------------- */
  /* The middle line is straight (the worlds are drawn about it). Where a stack stands in it over the sea, the ship flying
     itself takes a lane eased to one side: */
  const PATH_STEP = 10, PATH = (() => {
    const list = solidsOf("coast").filter((c) => Math.min(c.a[1], c.b[1]) < LINE + 9 && Math.max(c.a[1], c.b[1]) > LINE - 9);
    const n = Math.ceil((S_END - S_COAST) / PATH_STEP) + 2, p = new Float64Array(n);
    const push = () => { for (const c of list) for (let i = Math.max(0, Math.floor((c.a[2] - c.r - 40) / PATH_STEP)); i <= Math.min(n - 1, Math.ceil((c.a[2] + c.r + 40) / PATH_STEP)); i++) { const want = c.r + R + 8, d = p[i] - (c.a[0] + c.b[0]) / 2; if (Math.abs(d) < want) p[i] += (d < 0 ? -1 : 1) * (want - Math.abs(d)); } };
    for (let round = 0; round < 60; round++) { push(); const q = p.slice(); for (let i = 1; i < n - 1; i++) p[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4; }
    return p;
  })();
  const lane = (s) => { const x = (s - S_COAST) / PATH_STEP, i = Math.floor(x); return i < 0 || i >= PATH.length - 1 ? 0 : lerp(PATH[i], PATH[i + 1], x - i); };
  const midX = () => 0;
  const HIGH = [[0, 60], [78, 60], [90, LINE], [128, LINE], [140, 180], [150, 220], [160, 110], [170, LINE], [240, LINE]];
  const midY = (s) => curve(HIGH, tOfS(s));
  function floor(x, s) {
    if (s >= S_FIRE && s < S_HOLE) return ground().fire(x, s - S_FIRE);
    if (s >= S_COAST) return Math.max(0.5, ground().coast(x, s - S_COAST));   // the ship can go under the sea
    /* in space: the sheet of ice under the first scene, nothing near elsewhere */
    return midY(s) - (s < S_WORM ? 16 : 60);
  }
  const surface = floor, roof = () => Infinity, halfWidth = (s) => (s >= S_FIRE && s < S_HOLE ? 30 : 40);
  const CEIL = 46, FLOOR = -10000;

  /* ---------------- solid things ---------------- */
  /* drawn and collided from the same list: {kind, s, u, y, r, seed, caps} */
  const OBSTACLES = [];
  function block(kind, t, u, v, r) {
    const s = sOfT(t), y = midY(s) + v;
    OBSTACLES.push({ kind, s, u, y, r, seed: OBSTACLES.length, caps: [{ a: [u, y, s], b: [u, y, s], r: r * 0.85 }] });
  }
  /* ice to weave between, one side then the other, never across the middle */
  for (let i = 0; i < 46; i++) {
    const t = 4 + i * 0.96 + hash(i, 1) * 0.5, side = i % 2 ? 1 : -1, dive = t > 22 && t < 41, r = dive ? 3.5 + 5 * hash(i, 2) : 2 + 5.5 * hash(i, 2) * hash(i, 3);
    block("ice", t, side * (11 + r + (dive ? 12 : 22) * hash(i, 4)), -7 + 17 * hash(i, 5), r);
  }
  /* inside the sheet the way is crowded: more house-sized blocks, a little farther out */
  for (let i = 0; i < 18; i++) block("ice", 23 + i + hash(i, 6) * 0.4, (i % 2 ? -1 : 1) * (25 + 12 * hash(i, 7)), -10 + 22 * hash(i, 8), 3 + 4.5 * hash(i, 9));
  /* the dead buoy and a torn panel of it, near the wormhole: something of known size to pass */
  const PROBE = { t: 57.6, u: -21, v: 3 }, SHARD = { t: 62.4, u: 24, v: -6 };
  block("probe", PROBE.t, PROBE.u, PROBE.v, 6); block("shard", SHARD.t, SHARD.u, SHARD.v, 3.5);
  const statics = [];
  for (const o of OBSTACLES) for (const c of o.caps) statics.push({ a: c.a, b: c.b, r: c.r, near: true });
  /* what stands in the two worlds (arches and columns of the fire one, stacks and arches of the sea); long pieces are cut, as flight.js looks 40 m along the route */
  for (const [from, list] of [[S_FIRE, solidsOf("fire")], [S_COAST, solidsOf("coast")]]) for (const c of list) {
    const n = Math.max(1, Math.ceil(Math.abs(c.b[2] - c.a[2]) / 30)), mix = (k) => c.a.map((v, i) => lerp(v, c.b[i], k / n) + (i === 2 ? from : 0));
    for (let i = 0; i < n; i++) statics.push({ a: mix(i), b: mix(i + 1), r: c.r, near: true });
  }
  statics.sort((p, q) => p.a[2] - q.a[2]);

  /* falling things (Challenge only): aimed at where the ship is, seen 1.35 s ahead */
  const HAZARDS = [];
  function storm(from, to, gap, spread, kind) {
    for (let t = from; t < to; t += gap) { const i = HAZARDS.length, k = hash(i, 77); HAZARDS.push({ id: i, s: sOfT(t), off: i % 3 === 0 ? (k - 0.5) * 2 * spread : (k - 0.5) * 3, v: (hash(i, 78) - 0.5) * 6, r: 2.2 + 1.8 * hash(i, 79), kind, side: hash(i, 80) < 0.5 ? -1 : 1 }); }
  }
  storm(16, 47, 2.6, 12, "rock"); storm(86, 106, 2.1, 12, "ember"); storm(108, 126, 2, 10, "rock"); storm(176, 214, 3.2, 12, "rock");

  const CHECKPOINTS = SCENES.filter((c) => c.from > 0).map((c) => ({ id: c.id, t: c.from }));
  const danger = (t) => (t > 14 && t < 48) || (t > 85 && t < 128) || (t > 174 && t < 215);
  /* hands off, the pull back to the middle is exchanged for a pull to the lane */
  const after = (o, dt) => { if (o.auto && o.s > S_COAST - 200) o.u += (4 * (lane(o.s) - o.u) - o.vu) * dt; };
  const chapter = { id: "worm", after, END, sOfT, tOfS, speed, midX, midY, floor, roof: null, halfWidth, CEIL, FLOOR, R, statics, hazards: HAZARDS, checkpoints: CHECKPOINTS, danger, sceneAt };
  const flight = () => global.JourneyFlight || require("./flight.js");
  const create = (t, opts) => flight().create(chapter, t, opts);
  const step = (o, inp, dt) => flight().step(chapter, o, inp, dt);

  /* ---------------- the wormhole ---------------- */
  /* James, von Tunzelmann, Franklin and Thorne 2015 (arXiv 1502.03809), as in assets/lab/physics.js: radius of the sphere at
     distance l along the tunnel, with throat radius rho, half length a, and M saying how gently the mouths open */
  const WORM = { rho: 1, a: 0.05, M: 0.32 };
  function radius(l, w, o) { o = o || {}; const d = Math.abs(l) - w.a; if (d <= 0) { o.r = w.rho; o.dr = 0; return o; } const x = 2 * d / (Math.PI * w.M); o.r = w.rho + w.M * (x * Math.atan(x) - 0.5 * Math.log(1 + x * x)); o.dr = Math.sign(l) * 2 / Math.PI * Math.atan(x); return o; }
  const HERE = {}, MID = {}, RAY = {};   // scratch, so that rebuilding the table makes no garbage
  /* One ray from a viewer at l, at angle theta from the direction to the throat (on the near side that is falling l).
     Returns the turn angle of the far end of the ray round the throat's centre and which side it ends on (+1 the first sky) */
  function trace(l, theta, w, out) {
    let m = radius(l, w, HERE), p = -Math.cos(theta), psi = 0;
    const B = m.r * Math.sin(theta), far = Math.max(2 * Math.abs(l), w.a + 14 * w.rho);
    for (let i = 0; i < 4000 && !(Math.abs(l) > far && l * p > 0); i++) {
      const h = (Math.abs(l) > w.a + 3 * w.rho ? 0.12 : 0.05) * m.r, pm = p + h / 2 * B * B * m.dr / (m.r * m.r * m.r), lm = l + h / 2 * p, n = radius(lm, w, MID);
      psi += h * B / (n.r * n.r); p += h * B * B * n.dr / (n.r * n.r * n.r); l += h * pm; m = radius(l, w, HERE);
    }
    out = out || {}; out.alpha = psi + Math.atan2(B / m.r, Math.abs(p)); out.side = l >= 0 ? 1 : -1; out.l = l; out.p = p; out.psi = psi; out.B = B; return out;
  }
  /* the angular radius of the ball that shows the other sky, seen from l; l > 0 is the side we start on */
  const rim = (l, w) => { w = w || WORM; if (Math.abs(l) <= w.a) return Math.PI / 2; const a = Math.asin(clamp(w.rho / radius(l, w, MID).r, 0, 1)); return l > 0 ? a : Math.PI - a; };
  /* The table the sky is drawn from: cos and sin of the turn for HALF angles inside the rim, then HALF outside. Samples
     crowd towards the rim, where the picture changes fastest. */
  const HALF = 192, EPS = 1e-4;
  const tableTheta = (i, tc) => (i < HALF ? tc - EPS * (Math.pow(1 + tc / EPS, 1 - i / (HALF - 1)) - 1) : tc + EPS * (Math.pow(1 + (Math.PI - tc) / EPS, (i - HALF) / (HALF - 1)) - 1));
  function lensTable(l, out, w) {
    w = w || WORM; out = out || new Float32Array(HALF * 2 * 4);
    const tc = rim(l, w);
    for (let i = 0; i < HALF * 2; i++) {
      let th = tableTheta(i, tc); if (i === HALF - 1) th = tc - 3e-6; if (i === HALF) th = tc + 3e-6;
      const r = trace(l, clamp(th, 0, Math.PI), w, RAY);
      out[i * 4] = Math.cos(r.alpha); out[i * 4 + 1] = Math.sin(r.alpha); out[i * 4 + 2] = r.alpha;
    }
    return out;
  }
  /* what the shader does with it, for the tests */
  function lensRead(table, l, theta, w) {
    const tc = rim(l, w), g = (x) => Math.log(1 + Math.max(0, x) / EPS), inside = theta < tc;
    const x = inside ? (1 - g(tc - theta) / g(tc)) * (HALF - 1) : HALF + g(theta - tc) / g(Math.PI - tc) * (HALF - 1);
    const lo = inside ? 0 : HALF, i = clamp(Math.floor(x), lo, lo + HALF - 2), f = clamp(x - i, 0, 1);
    return { c: lerp(table[i * 4], table[i * 4 + 4], f), s: lerp(table[i * 4 + 1], table[i * 4 + 5], f) };
  }
  /* the ride through: how big the ball of the other sky looks, story second by story second (degrees); then how big the
     ball of the old sky behind looks */
  const AHEAD = [[46, 1], [50, 2], [52.5, 3.8], [55, 6.5], [58, 11.5], [61, 18], [63, 25], [64.8, 34], [66.3, 46], [67.3, 60], [67.6, 68]];
  const BEHIND = [[68.6, 68], [69.4, 54], [70.6, 40], [72, 30], [75, 19], [78, 12], [82, 7], [90, 3]];
  const logKeys = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i]; return a[1] * Math.pow(b[1] / a[1], (t - a[0]) / (b[0] - a[0])); } return keys[keys.length - 1][1]; };
  const soft = (keys, t) => Math.exp((Math.log(logKeys(keys, t - 0.5)) + 2 * Math.log(logKeys(keys, t)) + Math.log(logKeys(keys, t + 0.5))) / 4) * D2R;
  function lOfRim(angle, w) { let lo = w.a, hi = w.a + 400 * w.rho; const want = w.rho / Math.sin(angle); for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (radius(m, w).r < want) lo = m; else hi = m; } return lo; }
  /* where we are along the tunnel at story second t; positive before, negative after */
  function lOfT(t) {
    const A = 67.6, B = 68.6;
    if (t <= A) return lOfRim(soft(AHEAD, t), WORM);
    if (t >= B) return -lOfRim(soft(BEHIND, t), WORM);
    return lerp(lOfRim(soft(AHEAD, A), WORM), -lOfRim(soft(BEHIND, B), WORM), (t - A) / (B - A));
  }
  const THROAT_T = 68.1;
  /* 0..1: the gaze goes back to watch the old sky close */
  const glance = (t) => smooth(69.4, 71, t) * (1 - smooth(73.4, 75.2, t));

  /* ---------------- words ---------------- */
  const b = (vi, en) => ({ vi, en });
  const BADGE = { re: b("Có bằng chứng", "Evidence"), model: b("Theo mô hình", "Model"), made: b("Tưởng tượng", "Made up"), hyp: b("Giả thuyết", "Hypothesis") };
  const CAPTIONS = [
    { t: 1, to: 11.5, badge: "re", text: b("Vành đai Sao Thổ: băng nước, mảnh từ vài xentimét đến chừng mười mét, ở phần lớn chỗ chỉ dày khoảng 10 m.", "Saturn's rings: water ice, pieces from centimetres to about ten metres, in most places only about 10 m thick.") },
    { t: 12.5, to: 21.5, badge: "re", text: b("Một mặt trăng chăn dắt nhỏ quét sạch một khe trống và khuấy mép vành thành những gợn sóng.", "A small shepherd moon sweeps a gap clear and stirs the edge of the ring into waves.") },
    { t: 22.5, to: 31.5, badge: "model", text: b("Lao vào trong vành: quanh tàu là hạt băng và tảng to bằng ngôi nhà. Ở đây vẽ thưa hơn thật để có lối bay.", "Into the ring: grains and house-sized blocks all round. Drawn thinner than real, to leave a way through.") },
    { t: 32.5, to: 41, badge: "re", text: b("Ngược nắng, vành sáng lên xanh trắng: hạt băng mịn hắt ánh sáng về phía trước.", "Against the Sun the ring glows blue-white: fine grains of ice throw the light onwards.") },
    { t: 42.5, to: 49.5, badge: "hyp", text: b("Ra khỏi vành. Viên ngọc nhỏ phía trước là thứ chỉ có trong giả thuyết.", "Out of the ring. The small jewel ahead is a thing known only from theory.") },
    { t: 50.5, to: 58, badge: "hyp", text: b("Lỗ sâu (còn gọi là lỗ giun) là giả thuyết. Nhìn từ ngoài, nó là quả cầu chứa bầu trời khác, không phải cái hố.", "A wormhole is a hypothesis. From outside it is a ball that holds another sky, not a hole.") },
    { t: 58.5, to: 65, badge: "model", text: b("Hình được tính từ đường cong của tia sáng: sao quanh mép hiện thành hai, ánh sáng phía sau kéo thành vòng.", "Computed from bent light rays: stars by the rim show twice, and light from behind is drawn into a ring.") },
    { t: 69.5, to: 75.5, badge: "model", text: b("Đã qua. Bầu trời cũ thu lại thành một quả cầu sau lưng.", "We are through. The old sky draws into a ball behind us.") },
    { t: 76, to: 82, badge: "hyp", text: b("Chưa ai thấy lỗ sâu. Muốn giữ nó mở cần vật chất có năng lượng âm.", "Nobody has seen a wormhole. Holding one open would need matter with negative energy.") },
    { t: 86, to: 100, badge: "made", text: b("Thế giới lửa này là tưởng tượng. Ngoài đời có hành tinh đủ nóng để nung chảy đá, nhưng chưa ai thấy mặt đất của chúng.", "This fire world is made up. Some real planets are hot enough to melt rock, but nobody has seen their ground.") },
    { t: 133, to: 147, badge: "made", text: b("Hố đen đặt ở đây là tưởng tượng. Hình bóng tối và đĩa khí của nó thì được tính từ công thức.", "The black hole is placed here by us. Its shadow and disc are computed from the formulas.") },
    { t: 171, to: 185, badge: "made", text: b("Một bờ biển tưởng tượng, Mặt Trời xuống thấp.", "A coast we made up, with the Sun low.") },
  ];
  const TEXT = {
    title: b("Hành trình: xuyên lỗ sâu", "Journey: through the wormhole"),
    intro: b("Bốn phút: vành đai Sao Thổ, một lỗ sâu (giả thuyết), rồi hai thế giới tưởng tượng bên bầu trời kia.", "Four minutes: the rings of Saturn, a wormhole (a hypothesis), then two made-up worlds under the other sky."),
    howTouch: b("Kéo ngón tay để lái. Giữ Tăng tốc hoặc Phanh. Buông tay, tàu tự bay.", "Drag to steer. Hold Boost or Brake. Let go and the ship flies itself."),
    howKeys: b("Lái bằng phím mũi tên hoặc WASD, Cách: tăng tốc, Shift: phanh, V: đổi góc nhìn, Esc: tạm dừng.", "Steer with the arrows or WASD. Space boosts, Shift brakes, V changes view, Esc pauses."),
    start: b("Bắt đầu", "Start"), scenic: b("Ngắm cảnh", "Scenic"), hard: b("Thử thách", "Challenge"),
    modes: b("Ngắm cảnh: buông tay, tàu tự bay. Thử thách: tự lái qua băng và đá rơi, vỏ tàu vỡ thì quay lại điểm lưu.", "Scenic: let go and the ship flies itself. Challenge: you fly through ice and falling rock; if the hull breaks you go back to a checkpoint."),
    score: b("Điểm", "Score"), best: b("Kỷ lục", "Best"), newBest: b("Kỷ lục mới!", "New best!"), nearMiss: b("Suýt trúng", "Near miss"), breaks: b("Số lần vỡ tàu", "Times broken up"), mode: b("Chế độ", "Mode"),
    saved: b("Đã lưu điểm", "Checkpoint"), savedAt: { worm: b("Lỗ sâu", "The wormhole"), fire: b("Thế giới lửa", "The fire world"), hole: b("Hố đen", "The black hole"), entry: b("Vào khí quyển", "Into the air"), coast: b("Bờ biển", "The coast"), dusk: b("Hoàng hôn", "Dusk") },
    broke: b("Vỏ tàu vỡ. Quay lại điểm lưu…", "Hull broken. Back to the checkpoint…"), warn: b("Có vật bay tới!", "Something incoming!"),
    cracked: { left: b("Nứt vỏ bên trái", "Hull cracked, left side"), right: b("Nứt vỏ bên phải", "Hull cracked, right side"), nose: b("Nứt mũi tàu", "Hull cracked at the nose"), tail: b("Nứt đuôi tàu", "Hull cracked at the tail"), belly: b("Nứt đáy tàu", "Hull cracked underneath") },
    loading: b("Đang dựng cảnh…", "Building the scene…"), home: b("Về SkywardX", "Back to SkywardX"),
    boost: b("Tăng tốc", "Boost"), brake: b("Phanh", "Brake"), view: b("Đổi góc nhìn", "Change view"), pause: b("Tạm dừng", "Pause"), sound: b("Bật hoặc tắt âm thanh", "Sound on or off"), lang: b("Read in English", "Đọc tiếng Việt"),
    paused: b("Đang tạm dừng", "Paused"), resume: b("Bay tiếp", "Resume"), replay: b("Bay lại từ đầu", "Fly again"), free: b("Bay tự do", "Free flight"), freeStart: b("Bay tự do", "Free flight"),
    wave: b("Sóng phía sau", "Wave behind"), hull: b("Vỏ tàu", "Hull"), rear: b("Camera sau", "Rear camera"),
    endTitle: b("Đâu là thật, đâu là chuyện kể", "What is true and what is a story"),
    facts: [
      b("Vành đai Sao Thổ chủ yếu là băng nước, phần lớn chỗ chỉ dày cỡ 10 m. Khe giữa các mảnh ở đây được vẽ rộng ra cho tàu chui lọt.", "Saturn's rings are mostly water ice, in most places only about 10 m thick. The gaps between pieces are drawn wider here, so that a ship fits."),
      b("Lỗ sâu là giả thuyết: phương trình của Einstein cho phép (Einstein và Rosen 1935; Morris và Thorne 1988) nhưng chưa ai quan sát được, và muốn giữ nó mở cần vật chất có năng lượng âm. Hình được tính theo James và cộng sự (2015).", "Wormholes are a hypothesis: Einstein's equations allow them (Einstein and Rosen 1935; Morris and Thorne 1988) but none has been seen, and holding one open would need matter with negative energy. The picture follows James et al. (2015)."),
      b("Hố đen: bóng tối, đĩa khí uốn vòng qua đỉnh và phía đang lao về ta sáng hơn là theo công thức; chỗ đặt nó là tưởng tượng.", "Black hole: the shadow, the disc bent over the top and the brighter side that comes towards us follow the formulas; where we put it is made up."),
      b("Thế giới lửa và thế giới biển là tưởng tượng.", "The fire world and the sea world are made up."),
    ],
    source: b("Lỗ sâu: James, von Tunzelmann, Franklin và Thorne (2015), arXiv 1502.03809. Ảnh Ngân Hà: NASA/Goddard SVS. Bầu trời bên kia, Sao Thổ, cảnh vật và con tàu được dựng để hình dung, không phải ảnh chụp.", "Wormhole: James, von Tunzelmann, Franklin and Thorne (2015), arXiv 1502.03809. Milky Way picture: NASA/Goddard SVS. The far sky, Saturn, the land and the ship are drawn to picture a place; they are not photographs."),
    noGl: b("Máy này không mở được cảnh 3D (cần WebGL 2).", "This device cannot open the 3D scene (WebGL 2 is needed)."),
    lost: b("Cảnh 3D vừa bị máy đóng lại.", "The device closed the 3D scene."), reload: b("Tải lại", "Reload"),
  };
  function clockText(t, lang) {
    const vi = lang !== "en";
    if (t < 50) return vi ? "Vành đai Sao Thổ" : "Saturn's rings";
    if (t < THROAT_T) return vi ? "Lỗ sâu" : "The wormhole";
    if (t < 82) return vi ? "Bầu trời khác" : "Another sky";
    return vi ? "Chuyện kể" : "A story";
  }
  /* below zero: the camera drops back and takes a wider lens on the way through, so the rim is seen to sweep past
     (not where little motion is wanted) */
  const still = () => !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const lowK = (s) => { const t = tOfS(s); return still() ? 0 : -2.2 * smooth(63.5, 67, t) * (1 - smooth(68.6, 70.4, t)); };
  /* how far the camera lifts its nose (radians): the wormhole sits above the ship */
  const camPitch = (t) => curve([[46, 0], [52, 0.065], [63.5, 0.065], [66, 0.02], [82, 0.02], [86, 0]], t);
  chapter.camPitch = camPitch;

  const api = { id: "worm", END, S_END, SCENES, sceneAt, sOfT, tOfS, speed, curve, hash, noise, smooth, lane, midX, midY, floor, roof, surface, halfWidth, CEIL, FLOOR, R, lowK, clockText,
    S_WORM, S_FIRE, S_HOLE, S_ENTRY, S_COAST, S_DUSK, STAND, OBSTACLES, HAZARDS, CHECKPOINTS, PROBE, SHARD, chapter, create, step, CAPTIONS, TEXT, BADGE, camPitch,
    WORM, radius, trace, rim, lensTable, lensRead, lOfT, glance, THROAT_T, HALF, EPS };
  if (typeof module === "object" && module.exports) module.exports = api;
  /* world.js and beasts.js still look for the route under the first chapters' names */
  else { global.JourneyRouteWorm = api; global.JourneyRoute = global.JourneyRoute || api; }
})(typeof window !== "undefined" ? window : globalThis);
