/* SKY-174, SKY-225: the history of the universe. Times, sizes and temperatures come from SkyCosmos (Planck 2018). The web of
   galaxies is grown from small random ripples with the Zel'dovich approximation, the way cosmologists start their
   simulations (tools/films/bake-universe-web.py); it is not a map of the real sky. The pictures are in fx-universe.js. */
(function (root) {
  "use strict";
  /* growth of ripples, 1 today (Carroll, Press & Turner 1992) */
  const OM = 0.3111, gr = (a) => { const E = OM / (a * a * a) + 1 - OM, m = OM / (a * a * a) / E, l = (1 - OM) / E; return 2.5 * m / (Math.pow(m, 4 / 7) - l + (1 + m / 2) * (1 + l / 70)); }, growth = (a) => a * gr(a) / gr(1);
  const api = { growth }; if (typeof module !== "undefined" && module.exports) module.exports = api; if (!root.FilmKit) return;

  const T = root.THREE, K = root.FilmKit, C = root.SkyCosmos, { ease, key, clamp, mix } = K, L = (vi, en) => ({ vi, en }), YR = C.YR;
  /* film second -> seconds after the Big Bang (log between keys) */
  const WHEN = [[6, 1e-36], [13, 1e-32], [16, 1e-6], [22.4, 1], [24, 100], [31, 1200], [33, 380000 * YR], [42, 450000 * YR], [53, 1e8 * YR], [67, 6e8 * YR], [87, 3.5e9 * YR], [101, C.NOW_S], [113, C.NOW_S], [127, 1.1e11 * YR], [143, 1e14 * YR], [146, 1e40 * YR], [149.5, 1e67 * YR], [155.5, 1e100 * YR]];
  const when = (t) => { if (t <= WHEN[0][0]) return 0; for (let i = 1; i < WHEN.length; i++) if (t <= WHEN[i][0]) { const a = WHEN[i - 1], b = WHEN[i], f = (t - a[0]) / (b[0] - a[0]); return a[1] >= 5e8 * YR && b[1] < 2e10 * YR ? a[1] + (b[1] - a[1]) * f : Math.exp(Math.log(a[1]) + Math.log(b[1] / a[1]) * f); } return WHEN[WHEN.length - 1][1]; };
  const CH = [
    [0, L("Trước đó là gì?", "What came before?"), L("Không ai biết. Vật lý hiện nay chưa mô tả được khoảnh khắc đầu tiên.", "Nobody knows. Today's physics cannot yet describe the very first moment."), "hyp"],
    [6, L("Giãn nở cực nhanh", "Inflation"), L("Trong một phần rất nhỏ của giây, không gian có lẽ đã nở ra ít nhất 10²⁶ lần. Đây không phải vụ nổ ở một điểm: mọi nơi cùng nở ra.", "In a tiny fraction of a second, space probably grew at least 10²⁶ times. It was not an explosion at one spot: space itself grew everywhere."), "hyp"],
    [16, L("Lò lửa đầu tiên", "The first furnace"), L("Vũ trụ là một biển hạt và ánh sáng. Trong vài phút đầu, hạt nhân heli hình thành.", "The universe is a sea of particles and light. In the first few minutes, helium nuclei form."), "mod"],
    [33, L("Ánh sáng thoát ra", "Light breaks free"), L("Sau 380.000 năm, vũ trụ nguội còn khoảng 3.000 K. Nguyên tử hình thành và sương mù tan. Kính thiên văn ngày nay vẫn đo được ánh sáng này. Các đốm được vẽ đậm hơn thật khoảng 10.000 lần.", "After 380,000 years the universe has cooled to about 3,000 K. Atoms form and the fog clears. Telescopes still measure this light today. The patches are drawn about 10,000 times stronger than they are."), "obs"],
    [42, L("Thời kỳ tối", "The dark ages"), L("Chưa có ngôi sao nào. Vật chất tối và khí từ từ tụ lại ở những chỗ dày hơn một chút.", "There are no stars yet. Dark matter and gas slowly gather where they are a little denser."), "mod"],
    [53, L("Những ngôi sao đầu tiên", "The first stars"), L("Khoảng 100 đến 200 triệu năm sau Big Bang, những ngôi sao khổng lồ đầu tiên bừng sáng.", "About 100 to 200 million years after the Big Bang, the first giant stars light up."), "mod"],
    [67, L("Mạng lưới vũ trụ", "The cosmic web"), L("Lực hấp dẫn kéo vật chất thành sợi và nút. Thiên hà sinh ra ở những nút đó.", "Gravity pulls matter into threads and knots. Galaxies are born in the knots."), "mod"],
    [87, L("Thành phố của các thiên hà", "Cities of galaxies"), L("Vũ trụ quan sát được có ít nhất hàng trăm tỷ thiên hà. Hệ Mặt Trời ra đời khi vũ trụ khoảng 9,2 tỷ tuổi. Thiên hà ở đây được vẽ to hơn thật.", "The observable universe holds at least hundreds of billions of galaxies. The Solar System formed when the universe was about 9.2 billion years old. Galaxies are drawn larger than life here."), "mod"],
    [101, L("Hôm nay", "Today"), L("13,8 tỷ năm sau Big Bang. Không gian vẫn đang nở ra, và nở ngày càng nhanh.", "13.8 billion years after the Big Bang. Space is still growing, and the growth is speeding up."), "obs"],
    [113, L("Các thiên hà rời xa", "Galaxies drift away"), L("Nếu năng lượng tối không đổi, sau hơn 100 tỷ năm nữa, mọi thiên hà ngoài nhóm của ta sẽ trôi khỏi tầm nhìn.", "If dark energy stays the same, in more than 100 billion years every galaxy outside our own group will slip out of sight."), "mod"],
    [127, L("Ngôi sao cuối cùng", "The last stars"), L("Khoảng 100 nghìn tỷ năm nữa, khí tạo sao cạn hết. Những sao lùn đỏ cuối cùng tắt dần. Vũ trụ tối và lạnh.", "In about 100 trillion years the gas for new stars is gone. The last red dwarfs go out. The universe is dark and cold."), "mod"],
    [143, L("Chỉ còn hố đen", "Only black holes"), L("Nếu Hawking đúng, hố đen bốc hơi dần rồi lóe lên: khoảng 10⁶⁷ năm với hố nặng bằng Mặt Trời, tới khoảng 10¹⁰⁰ năm với hố lớn nhất. Ánh ấm ở đây được vẽ sáng hơn thật rất nhiều.", "If Hawking is right, black holes slowly evaporate and end in a flash: about 10⁶⁷ years for one as heavy as the Sun, up to about 10¹⁰⁰ years for the largest. Their warmth is drawn far brighter than real."), "hyp"],
    [157, L("Im lặng", "Silence"), L("Chỉ còn vài hạt lẻ loi và vài tia sáng yếu, cách nhau rất xa. Câu chuyện có thể dừng ở đây. Điểm sáng cuối phim đưa ta trở về thời của mình: 13,8 tỷ năm sau Big Bang.", "Only a few lonely particles and weak rays are left, very far apart. The story may stop here. The point of light at the end takes us back to our own time: 13.8 billion years after the Big Bang."), "hyp"],
  ];
  const SUP = (n) => String(n).replace(/[-0-9]/g, (c) => "⁻⁰¹²³⁴⁵⁶⁷⁸⁹"["-0123456789".indexOf(c)]);
  const DUR = 170, HOME = 165.6;          // the last light returns to our time
  /* a dip to near dark, shorter than a second, between two places */
  const fade = (t, a, b, i, o) => ease(a, a + i, t) * (1 - ease(b - o, b, t));

  /* a few grains of light in the space around the subject: the near layer that shows the camera moving */
  function motes(n, seed, r0, r1) {
    const r = K.rng(seed), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - z * z), d = r0 + (r1 - r0) * r(); p.set([q * Math.cos(a) * d, z * d * 0.7, q * Math.sin(a) * d], i * 3); const w = r(); c.set(w < 0.6 ? [1.0, 0.72, 0.45] : [0.6, 0.75, 1.2], i * 3); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aC", new T.BufferAttribute(c, 3)); const u = { uK: { value: 1 }, uPx: { value: 500 } };
    const m = new T.Points(g, K.mat({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: "in vec3 aC; uniform float uK, uPx; out vec3 c; void main(){ vec4 v = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * v; float d = max(-v.z, .01); float s = .006 * uPx / d; c = aC * uK * clamp(s * s * .4, .08, .55) * smoothstep(.1, .5, d); gl_PointSize = clamp(s, 1.5, 5.); }", fragmentShader: "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .1, d), 1.); }" })); m.frustumCulled = false; m.u = u; return m;
  }

  root.FilmUniverse = Object.assign(api, {
    id: "universe", dur: DUR, name: L("Vũ trụ từ đầu đến cuối", "The universe, from beginning to end"), sub: L("Từ Big Bang tới sự im lặng sau cùng", "From the Big Bang to the final silence"), chapters: CH, booms: [[6, 1], [34.5, 0.6], [53.6, 0.5], [62.8, 0.6], [155.5, 0.8]], when,
    mood: (t) => ({ bright: key([[0, 0.05], [6, 0.9], [25, 0.7], [37, 0.5], [46, 0.05], [62, 0.4], [103, 0.6], [127, 0.2], [155, 0.05], [155.6, 0.8], [158, 0.02], [166, 0.25], [170, 0.1]], t), air: key([[0, 0.15], [6, 1], [32, 0.7], [42, 0.1], [170, 0.08]], t), key: t < 33 ? 1 : t < 53 ? 0.7492 : t < 87 ? 0.8909 : t < 113 ? 1 : t < 127 ? 0.8409 : t < 157 ? 0.6674 : t < HOME ? 0.5946 : 1 }),
    clock(t, lang) {
      const en = lang === "en", loc = en ? "en-US" : "vi-VN", after = en ? " after the Big Bang" : " sau Big Bang", today = en ? "Today: 13.8 billion years" : "Hôm nay: 13,8 tỷ năm", n = (v) => Number(v.toPrecision(v >= 1e4 ? 2 : 3)).toLocaleString(loc), s = when(t);
      if (!s) return en ? "The beginning" : "Khởi đầu"; if ((t >= 101 && t <= 113) || t >= HOME) return today; if (t >= 157) return en ? "Beyond 10¹⁰⁰ years" : "Hơn 10¹⁰⁰ năm";
      let r; const y = s / YR; if (s < 0.01) r = "10" + SUP(Math.round(Math.log10(s))) + (en ? " seconds" : " giây"); else if (s < 90) r = n(s) + (en ? " seconds" : " giây"); else if (s < 5400) r = n(s / 60) + (en ? " minutes" : " phút"); else if (s < YR * 2) r = n(s / 86400) + (en ? " days" : " ngày"); else r = y < 1e6 ? n(y) + (en ? " years" : " năm") : y < 1e9 ? n(y / 1e6) + (en ? " million years" : " triệu năm") : y < 1e12 ? n(y / 1e9) + (en ? " billion years" : " tỷ năm") : y < 5e14 ? n(y / 1e12) + (en ? " trillion years" : " nghìn tỷ năm") : "10" + SUP(Math.round(Math.log10(y))) + (en ? " years" : " năm"); return r + after;
    },
    line(t, lang) { const s = when(t); if (!s || s < 1e-6 || t >= HOME) return ""; const en = lang === "en", loc = en ? "en-US" : "vi-VN"; if (s > 2e10 * YR) return t >= 143 ? "" : en ? "Close to absolute zero" : "Gần độ không tuyệt đối"; const K1 = C.tempK(s); const v = K1 > 1e6 ? (() => { const m = K1 / 1e9; return m >= 1 ? Number(m.toPrecision(2)).toLocaleString(loc) + (en ? " billion" : " tỷ") : Number((K1 / 1e6).toPrecision(2)).toLocaleString(loc) + (en ? " million" : " triệu"); })() : Number(K1.toPrecision(K1 < 100 ? 2 : 3)).toLocaleString(loc); return (en ? "Temperature of the universe: " : "Nhiệt độ vũ trụ: ") + v + " K"; },
    async build(low) {
      const F = root.FxUniverse, web = await F.loadWeb(low), stage = new F.Stage(low), front = new T.Scene(), back = new T.Scene(), rnd = K.rng(9), tier = K.tier != null ? K.tier : low ? 0 : 1, kinds = stage.kinds;
      const dirn = () => { const z = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), z, q * Math.sin(a)]; };
      const lat = F.lattice(low), nuc = F.nuclei(low), net = F.webPoints(web, low), threads = F.strands(web.lines), loops = F.arcades(low), burst = F.nova(low);
      /* galaxies at the knots of the web */
      const knots = []; for (let i = 0; i < web.nodes.n; i++) { const w = web.nodes.e[i * 2], m = i < 60 ? 3 : 1; for (let j = 0; j < m; j++) { const k = j ? 0.014 : 0, q = web.nodes.q; knots.push({ p: [q[i * 3] + (rnd() - 0.5) * k, q[i * 3 + 1] + (rnd() - 0.5) * k, q[i * 3 + 2] + (rnd() - 0.5) * k], d: [web.nodes.d[i * 3], web.nodes.d[i * 3 + 1], web.nodes.d[i * 3 + 2]], n: dirn(), s: (j ? 0.0045 : 0.0065) + 0.0105 * w * w * rnd(), type: w > 0.62 && !j ? 1 : [0, 0, 0, 2, 3, 1][Math.floor(rnd() * 6)], seed: rnd(), born: rnd() }); } }
      const knotGal = F.galaxies(knots, { web: true });
      /* the cluster: a giant in the middle, ellipticals round it, spirals further out, two large ones near us */
      const town = [{ p: [0, 0, 0], n: [0, 0, 1], s: 0.52, type: 1, seed: 0.02 }, { p: [-0.20, 0.08, 0.12], n: [0, 0, 1], s: 0.20, type: 1, seed: 0.41 }, { p: [0.27, -0.10, -0.05], n: [0, 0, 1], s: 0.16, type: 1, seed: 0.77 },
        { p: [-1.02, 0.50, 1.25], n: [0.35, 0.55, 0.76], s: 0.36, type: 0, seed: 0.31 }, { p: [1.05, -0.42, 1.55], n: [0, 1, 0], s: 0.40, type: 2, seed: 0.08 }, { p: [0.92, 0.72, 0.35], n: [-0.3, 0.8, 0.5], s: 0.25, type: 0, seed: 0.63 }];
      for (let i = 0; i < (low ? 70 : 120); i++) { const d = dirn(), rr = 0.7 + 2.3 * Math.pow(rnd(), 1.7), outer = rr > 1.0, pick = rnd(); town.push({ p: [d[0] * rr * 1.25, d[1] * rr * 0.75, d[2] * rr], n: dirn(), s: 0.022 + 0.07 * Math.pow(rnd(), 2.4), type: pick < (outer ? 0.45 : 0.14) ? 0 : pick < (outer ? 0.62 : 0.24) ? 2 : pick < (outer ? 0.72 : 0.27) ? 3 : 1, seed: rnd(), d: dirn() }); }
      const townGal = F.galaxies(town.slice(3));
      /* the neighbours that leave */
      const far = [[1.25, 0.72, -0.6, 0.30, 0], [-1.35, 0.42, -0.4, 0.26, 2], [0.55, -0.62, -1.5, 0.30, 0], [-0.75, 0.95, -1.6, 0.24, 1], [-1.0, -0.52, 0.2, 0.17, 3], [2.3, -0.1, -1.8, 0.34, 0], [-2.5, 1.0, -2.2, 0.32, 1], [0.2, 1.35, -2.0, 0.28, 0]].map((a, i) => ({ p: a.slice(0, 3), n: dirn(), s: a[3], type: a[4], seed: rnd(), out: 118.2 + [1.6, 3.9, 5.2, 0.4, 2.7, 6.4, 4.6, 7.4][i] }));
      for (let i = 0; i < (low ? 110 : 200); i++) { const d = dirn(), rr = 1.8 + 4 * rnd(); far.push({ p: [d[0] * rr, d[1] * rr * 0.7, -Math.abs(d[2]) * rr * 0.9], n: dirn(), s: 0.03 + 0.09 * rnd() * rnd(), type: Math.floor(rnd() * 4), seed: rnd(), out: 116.5 + 8.5 * rnd() }); }
      const farGal = F.galaxies(far);
      const halo = motes(low ? 500 : 900, 71, 0.35, 3.2);
      front.add(lat, nuc, threads, net, knotGal, townGal, farGal, halo, loops, burst); stage.warm = [front];
      /* what the runs left, as it arrives: until then the lighter pictures above are shown */
      let net2 = null, members = [], cast = null;
      const runs = F.loadRuns(tier, (h) => {
        if (h.fog) kinds.sea.u.uFog3.value = kinds.cmb.u.uFog3.value = h.fog;
        if (h.run && !net2) { net2 = F.runPoints(h.run); net2.visible = false; front.add(net2);
          members = h.run.cluster.members.filter((m, i) => !i || Math.hypot(m[0], m[1], m[2]) < 4.5).slice(0, 24).map((m) => ({ p: new T.Vector3(m[0], m[1], m[2]).multiplyScalar(0.62), m: m[3] }));
          cast = casting(h.run.sources); }
      });
      /* which of the run's first sources play which part */
      function casting(src) {
        const all = src.map((c) => ({ p: new T.Vector3(c[0], c[1], c[2]).multiplyScalar(5.4), born: c[3], m: c[4] })).filter((c) => c.p.length() < 2.3);
        const near = (list, to) => list.reduce((a, c) => (c.p.distanceTo(to) < a.p.distanceTo(to) ? c : a));
        const bomb = near(all.filter((c) => c.born < 57.5), new T.Vector3(0.55, -0.35, 0.9)), first = near(all.filter((c) => c.born < 55.6 && c !== bomb), new T.Vector3(0, 0.2, 0.6));
        return { list: [first, bomb, ...all.filter((c) => c !== first && c !== bomb)].slice(0, 14), bomb, first };
      }
      /* the age of the universe (years) at each stored time of the run */
      const AGES = [1.0e8, 2.7e8, 6.4e8, 1.54e9, 3.28e9], ageAt = (y) => { if (y <= AGES[0]) return 0; for (let i = 1; i < 5; i++) if (y <= AGES[i]) return i - 1 + Math.log(y / AGES[i - 1]) / Math.log(AGES[i] / AGES[i - 1]); return 4; };
      /* the slab of the run at film time t */
      const theWeb = (idx) => { const u = kinds.web.u, i = Math.min(3, Math.floor(idx)); u.uA.value = runs.web[i]; u.uB.value = runs.web[i + 1] || runs.web[i]; u.uMix.value = runs.web[i + 1] ? idx - i : 0; };
      const webReady = () => runs.web.filter(Boolean).length === 5 && net2;
      let knotAt = null; const knot = (m) => { if (knotAt) return knotAt; const A = m.ages.length; let best = 0, at = null; for (let i = 0; i < m.galaxies; i++) { const o = (i * A + 3) * 3, x = m.pos[o] / 65535, y = m.pos[o + 1] / 65535, z = m.pos[o + 2] / 65535; if (Math.abs(z - 0.5) < 0.06 && Math.abs(x - 0.52) < 0.1 && y > 0.5 && y < 0.66 && m.mass[i] > best) { best = m.mass[i]; at = new T.Vector3(x, y, z); } } return (knotAt = at || new T.Vector3(0.5, 0.55, 0.5)); };
      const tmpV = new T.Vector3(), inv = new T.Matrix4(), turn3 = new T.Matrix3();
      /* the subject stands at 42 % of the height on a tall screen and at 38 % on a wide one, above the captions */
      let LIFT = 0.075;

      let path2 = null; const path = new T.CatmullRomCurve3(web.path), pA = new T.Vector3(), pB = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(0, 1, 0), v3 = new T.Vector3(), sun = new T.Vector3(Math.cos(2.35) * 0.56, 0, Math.sin(2.35) * 0.56), O = new T.Vector3(), labels = [];
      const S = { back, front, gas: stage, labels, expo: 1, bloom: 0.07, fade: 1, white: 0, ready: runs.done };
      /* the player's camera, then tipped down a little so that the subject stands above the captions */
      const look = (view, cam, o) => { view(o); cam.rotateX(-Math.atan(2 * LIFT * Math.tan(cam.fov * Math.PI / 360))); cam.updateMatrixWorld(true); };
      /* a camera given by where it stands and what it looks at */
      const from = (view, cam, eye, at, fov) => { v3.subVectors(eye, at); const d = v3.length(); look(view, cam, { at: [at.x, at.y, at.z], near: true, dist: d, yaw: Math.atan2(v3.x, v3.z), pitch: Math.asin(clamp(v3.y / d, -1, 1)), fov, min: 1e-3, max: 50, nearPlane: 0.002, far: 80 }); };
      S.frame = (t, cam, view, s) => {
        if (s === undefined) s = t;
        /* real seconds only sway the camera to and fro, so that a slow voice never turns the picture away */
        const sway = 0.045 * Math.sin(s * 0.16), asp = cam.aspect, px = () => (cam.__h || 700) / (2 * Math.tan(cam.fov * Math.PI / 360));
        cam.__w = (cam.__h || 700) * asp;
        const wide = asp > 1.3; LIFT = stage.lift = wide ? 0.12 : 0.075;
        labels.length = 0; lat.visible = nuc.visible = threads.visible = loops.visible = burst.visible = net.visible = knotGal.visible = townGal.visible = farGal.visible = halo.visible = false; if (net2) net2.visible = false; S.white = 0; S.fade = 1; S.expo = 1; S.bloom = 0.07;
        if (t < 6) {          /* 0. before */
          look(view, cam, { dist: 3, yaw: 0.02 * t, pitch: 0, fov: 46 });
          stage.show("foam", { uT: t + s * 0.05, uS: s, uK: 0.75 + 0.25 * ease(0, 3, t), uPoint: ease(4.0, 6.0, t) });
          S.expo = 1.0; S.bloom = 0.09; S.fade = 0.55 + 0.45 * ease(0, 0.8, t); S.white = 0.85 * ease(5.55, 6, t); return;
        }
        if (t < 16) {         /* 1. inflation */
          const u = t - 6;
          look(view, cam, { dist: key([[6, 2.6], [16, 3.3]], t), near: true, yaw: 0.45 + u * 0.035 + sway, pitch: 0.28 - u * 0.012, fov: 55 });
          stage.show("infl", { uS: s, uZoom: u * 0.34 + u * u * 0.020 + s * 0.025, uK: 1, uWarm: ease(9.5, 16, t) });
          lat.visible = true; lat.u.uF.value = u * 0.42 + s * 0.035; lat.u.uS.value = s; lat.u.uWarm.value = ease(12, 16, t); lat.u.uK.value = 0; lat.visible = false;
          S.expo = 0.9; S.bloom = 0.07; S.white = Math.max(0.85 * (1 - ease(6, 7.1, t)), 0.8 * ease(15.3, 16, t)); return;
        }
        if (t < 33) {         /* 2. the furnace */
          look(view, cam, { dist: key([[16, 3.6], [22, 3.0], [27, 3.1], [33, 3.9]], t) * (asp > 1 ? 0.84 : 1), near: true, yaw: -0.16 + (t - 16) * 0.021 + 0.03 * Math.sin(s * 0.13), pitch: 0.04 + 0.03 * Math.sin(s * 0.09), fov: 50, min: 1.5, max: 12 });
          const hot = key([[16, [0.62, 0.95, 2.10]], [22, [0.72, 1.12, 2.30]], [27, [0.90, 1.30, 2.30]], [29.5, [1.25, 1.50, 2.05]], [31.3, [2.00, 1.65, 1.15]], [33, [1.90, 0.90, 0.28]]], t), deep = key([[16, [0.012, 0.030, 0.26]], [22, [0.014, 0.060, 0.34]], [27, [0.012, 0.048, 0.32]], [29.5, [0.030, 0.050, 0.28]], [31.3, [0.20, 0.085, 0.060]], [33, [0.26, 0.050, 0.008]]], t);
          stage.show("sea", { uS: s, uT: t, uHot: V(hot), uDeep: V(deep), uFlow: (t - 16) * 0.035 + s * 0.012, uK: key([[16, 0.95], [20, 0.80], [29, 0.75], [33, 0.85]], t) });
          nuc.visible = true; nuc.u.uT.value = t; nuc.u.uS.value = s; nuc.u.uK.value = 1 - 0.92 * ease(31, 33, t); nuc.u.uFocus.value = cam.position.length() - 1.45; nuc.u.uAmb.value.set(...hot).multiplyScalar(0.34);
          if (t > 19.5 && t < 23.6) labels.push([v3.set(0.10, 0.34, 1.6), 0.10, L("Proton và neutron còn rời rạc", "Protons and neutrons, still single")]);
          if (t > 26.2 && t < 31) labels.push([v3.set(0.02, 0.14, 1.60), 0.12, L("Hạt nhân heli: 2 proton, 2 neutron", "Helium nucleus: 2 protons, 2 neutrons")]);
          S.expo = 1.0; S.bloom = 0.11; S.white = 0.8 * (1 - ease(16, 17.2, t)); return;
        }
        if (t < 42) {         /* 3. light breaks free */
          look(view, cam, { dist: key([[33, 0.5], [42, 0.9]], t), near: true, yaw: 0.2 + (t - 33) * 0.055 + s * 0.006, pitch: 0.08 + 0.015 * (t - 33), fov: 56 });
          stage.show("cmb", { uS: s, uFog: 1 - ease(34.6, 40.0, t), uRed: ease(37.8, 41.8, t), uK: key([[33, 0.82], [38, 0.95], [42, 0.8]], t) });
          S.expo = 1.0; S.bloom = 0.075; S.fade = 1 - 0.85 * ease(41.5, 42, t); return;
        }
        if (t < 53) {         /* 4. the dark ages */
          if (runs.dawn) {
            /* the same cube in which the first stars will light, still dark */
            look(view, cam, { dist: key([[42, 3.3], [53, 4.4]], t) * (wide ? 0.95 : 1), yaw: -0.34 + (t - 53) * 0.022 + sway, pitch: 0.06, fov: 45, min: 2, max: 14 });
            const w = kinds.dawn.u; for (let i = 0; i < 14; i++) w.uSrcB.value[i] = 0;
            stage.show("dawn", { uS: s, uT: t, uDawn: runs.dawn, uGrow: 0, uK: 1, uNovaK: 0, uNight: 1, uSeed: key([[42, 0.72], [44, 0.82], [48, 1.05], [53, 1.35]], t) });
            S.expo = 1.2; S.bloom = 0.09; S.fade = 0.15 + 0.85 * fade(t, 42, 53, 0.5, 0.5); return;
          }
          const u = (t - 42) / 11;
          pA.set(0.36 + 0.09 * u, 0.55 - 0.04 * u, 0.80 - 0.13 * u); pB.set(0.50, 0.49, 0.50);
          from(view, cam, pA, pB, 52);
          stage.show("dark", { uS: s, uT: t, uG: ease(42, 53, t), uK: 1.0 });
          net.visible = true; const n = net.u; n.uG.value = key([[42, 0.10], [53, 0.50]], t); n.uTint.value = 0; n.uK.value = key([[42, 0.55], [48, 0.9], [53, 1.2]], t); n.uDot.value = 0.35; n.uS.value = s; n.uPx.value = px(); n.uNear.value = 0.05; n.uFar.value = 0.75;
          S.expo = 1.2; S.bloom = 0.09; S.fade = 0.15 + 0.85 * fade(t, 42, 53, 0.5, 0.5); return;
        }
        if (t < 67) {         /* 5. the first stars */
          look(view, cam, { dist: key([[53, 4.4], [60, 5.2], [67, 6.0]], t) * (wide ? 0.95 : 1), yaw: -0.34 + (t - 53) * 0.042 + sway, pitch: key([[53, 0.06], [67, 0.20]], t), fov: 45, min: 2, max: 14 });
          if (runs.dawn && cast) {
            const sn = t - 62.8, w = kinds.dawn.u;
            cast.list.forEach((c, i) => { w.uSrc.value[i].set(c.p.x, c.p.y, c.p.z, 0); let b = ease(c.born, c.born + 0.9, t) * (0.45 + 0.75 * c.m); if (c === cast.bomb) b = sn < 0 ? b * (1 + 0.8 * ease(61.8, 62.8, t)) : 3.4 * Math.exp(-sn * 2.6); w.uSrcB.value[i] = b < 0.02 ? 0 : b; });
            const R = 0.10 + (wide ? 0.55 : 0.60) * Math.pow(Math.max(sn, 0), 0.6), c = cast.bomb.p;
            w.uNova.value.set(c.x, c.y, c.z, R); if (runs.nova[1]) { w.uNa.value = runs.nova[0]; w.uNb.value = runs.nova[1]; }
            stage.show("dawn", { uNight: 0, uS: s, uT: t, uDawn: runs.dawn, uGrow: ease(53, 66, t), uK: 1, uNovaK: runs.nova[1] && sn > 0 ? ease(0, 0.22, sn) * (0.75 + 0.6 * Math.exp(-sn * 0.9)) : 0, uNmix: ease(0.2, 3.2, sn), uNsize: Math.max(sn, 0) });
            if (t > 56.5 && t < 61.5) labels.push([v3.copy(cast.first.p).setY(cast.first.p.y + 0.45), 0, L("Bong bóng khí đã trong suốt", "A bubble of gas turned clear")]);
            if (t > 63.2 && t < 66.4) labels.push([v3.copy(c).setY(c.y + 0.3), R * 0.6, L("Sao nổ tung", "A star explodes")]);
            S.expo = 1.15; S.bloom = 0.085; S.fade = 0.15 + 0.85 * fade(t, 53, 67, 0.5, 0.5); return;
          }
          stage.show("stars", { uS: s, uT: t });
          const P = [[0.05, 0.20, 0.0, 53.5, 1.55], [-1.35, -0.30, 0.75, 56.0, 1.25], [1.30, 0.80, -0.6, 57.4, 1.20], [0.95, wide ? 0.05 : -0.40, 1.0, 58.8, 0.80], [-0.85, 1.20, -1.1, 60.4, 1.05]], u = stage.kinds.stars.u;
          for (let i = 0; i < 5; i++) { const p = P[i], a = clamp((t - p[3]) / (68 - p[3]), 0, 1); u.uSt.value[i].set(p[0], p[1], p[2], p[4] * Math.pow(a, 0.55)); let b = ease(p[3], p[3] + 1.0, t) * [1.35, 1.0, 1.0, 0.9, 0.85][i]; if (i === 3) b = t < 62.8 ? b * (1 + 0.6 * ease(61.8, 62.8, t)) : 3.2 * Math.exp(-(t - 62.8) * 1.9); u.uSB.value[i] = b < 0.02 ? 0 : b; }
          const sn = t - 62.8; if (sn > 0) { burst.visible = true; const R = 0.10 + (wide ? 0.46 : 0.52) * Math.pow(sn, 0.62); burst.position.set(P[3][0], P[3][1], P[3][2]); burst.scale.setScalar(R); burst.u.uR.value = R; burst.u.uK.value = ease(0, 0.25, sn) * (0.45 + 0.7 * Math.exp(-sn * 0.8)); }
          if (t > 56.5 && t < 61.5) labels.push([v3.set(P[0][0], P[0][1] + u.uSt.value[0].w * (wide ? -0.55 : 0.95), P[0][2]), 0, L("Bong bóng khí đã trong suốt", "A bubble of gas turned clear")]);
          if (t > 63.2 && t < 66.4) labels.push([v3.set(P[3][0], P[3][1] + 0.3, P[3][2]), burst.scale.x * 0.6, L("Sao nổ tung", "A star explodes")]);
          S.expo = 1.15; S.bloom = 0.085; S.fade = 0.15 + 0.85 * fade(t, 53, 67, 0.5, 0.5); return;
        }
        if (t < 87) {         /* 6. the cosmic web: the whole net, then down to one thread and along it */
          const dive = ease(73.5, 80.5, t), a = key([[67, 0.02], [77, 0.10], [87, 0.78]], t);
          const real = webReady() && net2;
          if (real && !path2) path2 = new T.CatmullRomCurve3(runs.run.path.map((p) => V(p)));
          if (real) {
            /* beside the thread, looking across it, gliding along: it runs up the tall picture and across the wide one */
            const k = key([[73, 0.30], [80, 0.40], [87, 0.66]], t), run = O.subVectors(path2.getPointAt(1), path2.getPointAt(0)).normalize();
            path2.getPointAt(k, pB); side.crossVectors(run, up.set(0, 0, 1)).normalize();
            pA.copy(pB).addScaledVector(side, 0.050).addScaledVector(run, -0.045); pA.z += 0.135;
            v3.set(0.44 + (t - 67) * 0.010, 0.40 + (t - 67) * 0.008, key([[67, 1.50], [75, 1.10]], t) * (wide ? 1.05 : 1)); pA.lerpVectors(v3, pA, dive);
            v3.set(0.50, 0.50, 0.50); pB.lerpVectors(v3, pB, dive);
            v3.copy(wide ? side : run).addScaledVector(wide ? run : side, wide ? 0.25 : 0.40).normalize(); up.set(0, 1, 0).lerp(v3, dive).normalize();
          } else {
            path.getPointAt(a, pA); path.getPointAt(Math.min(a + 0.17, 1), pB); side.subVectors(pB, pA).cross(up.set(0, 0, 1)).normalize();
            pA.addScaledVector(side, 0.085); pA.z += 0.20; pB.z += 0.005;
            v3.set(0.44 + (t - 67) * 0.010, 0.40 + (t - 67) * 0.008, key([[67, 1.50], [75, 1.10]], t) * (wide ? 1.05 : 1)); pA.lerpVectors(v3, pA, dive);
            v3.set(0.50, 0.50, 0.50); pB.lerpVectors(v3, pB, dive); up.set(0, 1, 0);
          }
          from(view, cam, pA, pB, 52);
          if (real) {
            const y = when(t) / YR, idx = ageAt(y); theWeb(idx);
            const w = kinds.web.u, f = runs.fil.length === 2, C = runs.run.filCorner;
            if (f) { w.uFa.value = runs.fil[0]; w.uFb.value = runs.fil[1]; w.uFil.value.set(C[0], C[1], C[2], runs.run.filSize); }
            stage.show("web", { uS: s, uT: t, uFilOn: f ? ease(2.3, 3.0, idx) : 0, uFmix: clamp(idx - 3, 0, 1), uCon: key([[67, 1.25], [74, 1.0]], t), uLo: mix(-0.34, -0.72, dive), uHi: mix(1.75, 2.05, dive), uExt: mix(0, 3.0, dive), uDim: 0, uCool: V([1, 1, 0]), uGain: mix(0.92, 0.85, dive), uTube: dive });
            for (let i = 0; i < 8; i++) path2.getPointAt(i / 7, w.uWay.value[i]);
            net2.visible = true; const n = net2.u; n.uI.value = idx; n.uPx.value = px(); n.uBorn.value = key([[67, 0.1], [72, 0.45], [84, 1.0]], t); n.uK.value = mix(0.75, 1.5, dive); n.uSize.value = mix(1, 1.8, dive); n.uFar.value = mix(3, 0.45, dive); n.uTint.value = ease(70, 84, t);
            if (t > 71 && t < 76) labels.push([O.copy(knot(runs.run)), 0, L("Nút: nơi thiên hà sinh ra", "A knot, where galaxies are born")]);
            S.expo = mix(1.15, 1.0, dive); S.bloom = mix(0.085, 0.045, dive); S.fade = 0.15 + 0.85 * fade(t, 67, 87, 0.5, 0.5); return;
          }
          stage.show("dark", { uS: s, uT: t, uG: 1, uK: 0.30 });
          const g = key([[67, 0.50], [72, 0.74], [81, 1.0]], t); net.visible = true; const n = net.u; n.uG.value = g; n.uTint.value = ease(70, 84, t); n.uK.value = mix(0.80, 0.90, dive); n.uDot.value = 0.55; n.uS.value = s; n.uPx.value = px(); n.uNear.value = 0.02; n.uFar.value = mix(2.6, 0.85, dive);
          threads.visible = true; { const h = threads.u; h.uG.value = g; h.uPx.value = px(); h.uS.value = s; h.uTint.value = ease(70, 84, t); h.uK.value = key([[67, 0.70], [72, 1.15], [87, 1.05]], t); h.uNear.value = 0.02; h.uFar.value = mix(2.8, 0.85, dive); h.uFocus.value = mix(1.15, 0.22, dive); h.uRes.value.set(cam.__w || 400, cam.__h || 700); }
          knotGal.visible = true; const k = knotGal.u; k.uG.value = g; k.uPx.value = px(); k.uS.value = s; k.uBorn.value = ease(69, 83, t); k.uK.value = 1.0; k.uFar.value = mix(3, 0.7, dive); k.uT.value = t;
          if (t > 71 && t < 76) { const q = knots[0]; labels.push([O.set(q.p[0] + q.d[0] * g, q.p[1] + q.d[1] * g, q.p[2] + q.d[2] * g), 0.02, L("Nút: nơi thiên hà sinh ra", "A knot, where galaxies are born")]); }
          S.expo = 1.2; S.bloom = 0.095; S.fade = 0.15 + 0.85 * fade(t, 67, 87, 0.5, 0.5); return;
        }
        if (t < 101) {        /* 7. a city of galaxies */
          look(view, cam, { dist: key([[87, 5.6], [94, 4.3], [101, 3.6]], t) * (wide ? 1.3 : 1), yaw: -0.34 + (t - 87) * 0.040 + sway * 1.6, pitch: key([[87, 0.20], [101, 0.06]], t), fov: 42, min: 1.6, max: 14 });
          {
            const w = kinds.cluster.u, d = cam.position.length(), e = cam.matrixWorld.elements;
            inv.copy(cam.matrixWorld).invert();
            const at2 = (p, out) => { tmpV.copy(p).applyMatrix4(inv); const z = Math.max(-tmpV.z, 0.3); out.x = tmpV.x / z; out.y = tmpV.y / z; return z; };
            at2(O.set(0, 0, 0), w.uCen.value);
            for (let i = 0; i < 24; i++) { const m = members[i], o = w.uMem.value[i]; if (!m) { o.set(0, 0, 0, 0); continue; } const z = at2(m.p, o); o.z = (i ? 0.030 + 0.075 * Math.sqrt(m.m) : 0.20) / z; o.w = i ? 0.026 * Math.sqrt(m.m) / z : 0; }
            stage.show("cluster", { uS: s, uT: t, uK: 1, uArc: ease(88.0, 93, t), uE: 0.74 / d, uAng: 0.55 });
            w.uCamM.value.setFromMatrix4(cam.matrixWorld);
            w.uDrift.value.set((Math.atan2(e[8], e[10]) + 0.06) * 0.07, (e[9]) * 0.05);
          }
          townGal.visible = true; const g = townGal.u; g.uG.value = (t - 87) * 0.006 + sway * 0.1; g.uPx.value = px(); g.uS.value = s; g.uT.value = t; g.uBorn.value = 1; g.uK.value = 1.05;
          if (t > 93 && t < 98.5) labels.push([v3.set(0, wide ? -0.45 : 0.74, 0), 0, L("Vòng cung: thiên hà xa bị bẻ cong ánh sáng", "Arcs: light of far galaxies, bent")]);
          S.expo = 1.1; S.bloom = 0.085; S.fade = 0.15 + 0.85 * fade(t, 87, 101, 0.5, 0.5); return;
        }
        if (t < 113) {        /* 8. today: down to our galaxy */
          const u = ease(105, 112.5, t), tall = Math.max(1, 0.92 / asp);
          v3.copy(sun).multiplyScalar(u * 0.85);
          look(view, cam, { at: [v3.x * Math.min(tall, 1.75), 0, v3.z * Math.min(tall, 1.75)], dist: key([[101, 6.0], [105, 2.6], [109, 1.55], [113, 1.00]], t) * (wide ? 0.95 : 1.12), yaw: 0.2 + (t - 101) * 0.085 + sway, pitch: key([[101, 0.46], [106, 0.68], [113, 0.52]], t), fov: 46, min: 0.3, max: 20 });
          stage.show("galaxy", { uS: s, uT: t, uMerge: 0, uRed: 0, uK: 1.3 });
          halo.visible = true; halo.u.uK.value = 0.55; halo.u.uPx.value = px(); halo.scale.setScalar(1);
          if (t > 106) labels.push([sun, 0.01, L("Mặt Trời: ta ở đây", "The Sun: we are here")]);
          S.expo = 1.1; S.bloom = 0.075; S.fade = 0.15 + 0.85 * ease(101, 101.5, t); return;
        }
        if (t < 127) {        /* 9. the others drift away */
          look(view, cam, { dist: key([[113, 1.7], [117, 3.1], [127, 2.9]], t) * (wide ? 1.15 : 1), yaw: 0.05 * Math.sin((t - 113) * 0.12) + sway * 1.4, pitch: key([[113, 0.55], [119, 0.20], [127, 0.14]], t), fov: 45, min: 0.8, max: 20 });
          stage.show("galaxy", { uS: s, uT: t, uMerge: ease(113.6, 117.6, t), uRed: 0, uK: 1 });
          farGal.visible = true; const g = farGal.u; g.uPx.value = px(); g.uS.value = s; g.uT.value = t; g.uBorn.value = 1; g.uExp.value = Math.exp(Math.max(0, t - 116) * 0.075); g.uSq.value = clamp(asp * 1.1, 0.62, 1); g.uRed.value = 0.85 * ease(117, 125, t); g.uK.value = ease(113.3, 115.5, t) * 1.15;
          halo.visible = true; halo.u.uK.value = 0.5 * (1 - 0.5 * ease(120, 127, t)); halo.u.uPx.value = px();
          if (t > 119 && t < 125.5) labels.push([O.set(0, 0, 0), asp > 1.4 ? 0.24 : 0.42, L("Thiên hà của ta, có thể đã gộp với Andromeda", "Our galaxy, perhaps merged with Andromeda")]);
          S.expo = 1.05; S.bloom = 0.08; S.fade = 0.15 + 0.85 * (1 - ease(126.5, 127, t)); return;
        }
        if (t < 143) {        /* 10. the last stars */
          look(view, cam, { dist: key([[127, 5.0], [134, 4.1], [143, 4.8]], t) * (wide ? 1.35 : 1), yaw: -0.30 + (t - 127) * 0.026 + sway, pitch: 0.06, fov: 45, min: 2, max: 14 });
          stage.show("dwarf", { uS: s, uT: t, uDim: key([[127, 1], [136, 1], [140, 0.50], [143, 0.10]], t), uFlare: Math.exp(-Math.pow((t - 131.6) / 1.0, 2)) + 0.55 * Math.exp(-Math.pow((t - 135.8) / 0.7, 2)), uOut: ease(130, 141.5, t), uK: 1 });
          const U1 = stage.kinds.dwarf.u, fl = U1.uFlare.value;
          { const hh = Math.tan(cam.fov * Math.PI / 360) * 1.6, u = (t - 127) / 16; v3.set(-hh * asp * (0.78 - 0.10 * u), hh * ((wide ? 0.36 : 0.32) - 0.04 * u), -1.6).applyQuaternion(cam.quaternion).add(cam.position); U1.uRock.value.set(v3.x, v3.y, v3.z, hh * Math.min(0.20, asp * 0.30)); }
          loops.visible = true; loops.u.uS.value = s; loops.u.uFlare.value = fl; loops.u.uK.value = U1.uDim.value; loops.u.uRock.value.copy(U1.uRock.value); loops.u.uRes.value.set(cam.__w || 400, cam.__h || 700);
          S.expo = 1.0; S.bloom = 0.085; S.fade = 0.15 + 0.85 * fade(t, 127, 143, 0.55, 0.5); return;
        }
        if (t < 157) {        /* 11. black holes only */
          look(view, cam, { dist: key([[143, 4.6], [150, 3.7], [155.5, 3.2], [157, 3.4]], t) * (wide ? 1.08 : 1), yaw: 0.3 + (t - 143) * 0.030 + sway * 2, pitch: 0.12, fov: 45, min: 2, max: 12 });
          const gone = t >= 155.5;
          stage.show("hole", { uS: s, uT: t, uR: gone ? 0 : key([[143, 0.50], [149, 0.42], [153, 0.20], [155.5, 0.02]], t), uHeat: key([[143, 0.0], [148, 0.05], [152.5, 0.45], [155.3, 1]], t), uDisc: key([[143, 1], [149, 0.85], [152.5, 0.30], [154.2, 0]], t),
            uPoint: ease(153.9, 155.5, t), uFlash: gone ? Math.exp(-(t - 155.5) * 6) : Math.pow(ease(153.9, 155.5, t), 2.2), uBoom: gone ? clamp((t - 155.5) / 0.9, 0, 1) : 0, uAfter: gone ? Math.exp(-(t - 155.5) * 1.8) * ease(155.5, 155.65, t) : 0, uK: 1 });
          S.expo = 1.1; S.bloom = 0.10; S.white = 0.55 * Math.exp(-Math.pow((t - 155.52) / 0.10, 2)); S.fade = 0.15 + 0.85 * ease(143, 143.55, t); return;
        }
        /* 12. silence */
        look(view, cam, { dist: 4, yaw: 0.1 + (t - 157) * 0.012 + sway, pitch: 0.05, fov: 45 });
        stage.show("silence", { uS: s, uT: t, uPhoton: (t - 157.6) / 7.0, uHome: ease(163.8, 168.6, t), uK: 1 });
        if (t > HOME + 0.6) labels.push([O.set(0, 0, 0), 0.10, L("Ta ở đây: 13,8 tỷ năm", "You are here: 13.8 billion years")]);
        S.expo = 1.2; S.bloom = 0.11;
      };
      const V = (a) => new T.Vector3(...a);
      return S;
    },
  });
})(typeof window !== "undefined" ? window : globalThis);
