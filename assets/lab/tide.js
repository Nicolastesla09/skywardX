/* SKY-250: a star (or a planet) torn apart by a black hole, to scale and in true time.
   The numbers are those of assets/lab/physics.js (tidalBody, tdeSpread, massStripped, fallbackRate, parabolaGR, parcel,
   lensTable). Every picture is a function of the film's time alone, so the time line can be walked both ways.
   Lengths are in R_s, the hole is at the origin, the body's orbit lies in the plane y = 0.
   Drawn here: the body as its own surface, each point of it on the path of its own energy; the stream as strands round
   the line through those energies; the light of all of it bent on its way to the eye through one table of Schwarzschild
   light paths (main image and, for the stream and the stars, the second one).
   Chosen by eye, and said so in the credits below the numbers: colours, exposure, contrast, the granules and threads,
   the strands' weaving, the sparks, the shape of the gas after the stream strikes itself, and a least width of the stream
   of about a pixel. Not computed: the gas's own flow (no hydrodynamics), a spinning hole, the light's travel time. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, P = window.LabPhysics;
  const L = (vi, en) => ({ vi, en }), D2R = Math.PI / 180, TAU = Math.PI * 2;
  const clamp = K.clamp, mix = K.mix, ease = K.ease;
  const HOLES = { stellar: [10, L("10 Mặt Trời", "10 Suns")], sgr: [4.3e6, L("Sgr A*", "Sgr A*")], m87: [6.5e9, L("M87*", "M87*")] };
  /* gamma: the polytrope whose fit says how much is torn off; a planet is taken as the softer one (a model) */
  const BODIES = { star: { m: P.SUN, R: P.SUN_R, gamma: 4 / 3, beta: 2 }, planet: { m: P.EARTH_KG, R: P.EARTH_R, gamma: 5 / 3, beta: 1.2 } };
  const X = P.X_MAX;
  const at3 = (r, phi, out) => (out || new T.Vector3()).set(r * Math.cos(phi), 0, -r * Math.sin(phi));

  /* what was taken from where, and what is drawn by eye: shown from the "Sources" button of the time line */
  const SOURCES = [
    ["Hills 1975 · Rees, Nature 333, 1988", L("Bán kính thủy triều; chừng một nửa khí bị giữ lại; lượng khí rơi về giảm theo t⁻⁵ᐟ³. Đọc qua bài tổng quan của Gezari.", "The tidal radius; about half the gas stays bound; the fall-back dies as t⁻⁵ᐟ³. Read as given in Gezari's review.")],
    ["Evans & Kochanek 1989 · Phinney 1989", L("Năng lượng trải gần đều; cách tính lượng khí rơi về. Đọc qua các bài tổng quan.", "A nearly flat spread of energy; how the fall-back rate follows from it. Read as given in the reviews.")],
    ["Stone, Sari, Loeb 2013 · arXiv 1210.3374", L("Độ trải năng lượng được định ở bán kính thủy triều, dù sao lao sâu tới đâu.", "The spread of energy is set at the tidal radius, however deep the star goes.")],
    ["Guillochon & Ramirez-Ruiz 2013 · arXiv 1206.2350", L("Bao nhiêu khối lượng bị bóc ra theo độ lao sâu β (sao như Mặt Trời mất hết từ β = 1,85).", "How much mass comes off at each depth β (a Sun-like star loses all of it from β = 1.85).")],
    ["Gezari 2021 · arXiv 2104.14580", L("Thời gian quay về 41 ngày × (M/10⁶)¹ᐟ²; hố nặng hơn khoảng 10⁸ Mặt Trời nuốt trọn sao; t⁻⁹ᐟ⁴ khi còn lõi (dẫn Coughlin & Nixon 2019).", "Fall-back after 41 days × (M/10⁶)¹ᐟ²; above about 10⁸ Suns a star is swallowed whole; t⁻⁹ᐟ⁴ when a core is left (citing Coughlin & Nixon 2019).")],
    ["Hayasaki, Stone, Loeb 2013, 2016 · Bonnerot et al. 2016 · arXiv 1210.1333, 1501.05207, 1501.04635", L("Quỹ đạo xoay theo thuyết tương đối làm dải khí tự đâm vào mình rồi thành đĩa; nhanh chậm tùy độ nguội của khí.", "Relativistic turning of the orbit makes the stream strike itself and settle into a disc; how fast depends on how the gas cools.")],
    ["Bonnerot & Stone 2021 · arXiv 2008.11731", L("Bề rộng dải khí do trọng lực của chính nó giữ; hydro tái hợp làm nó phồng ra. Cú va đầu tiên có lẽ yếu hơn hình vẽ.", "The stream is held thin by its own gravity and puffs up as hydrogen recombines. The first collision is probably weaker than drawn.")],
    ["Dai et al. 2018 · arXiv 1803.03265", L("Đĩa thật dày, mờ đục và thổi gió mạnh (ở đây không vẽ).", "A real disc is thick, murky and blows a strong wind (not drawn here).")],
    ["NASA SVS · NASA/ESA Hubble", L("Ảnh mô phỏng và tranh minh hoạ dùng để so bằng mắt; không lấy hình nào. Trời sao: Deep Star Maps 2020 của NASA SVS.", "Simulation stills and artwork used to compare by eye; no picture taken. The sky: NASA SVS Deep Star Maps 2020.")],
    [L("Tính đúng", "Computed"), L("Đường đi Schwarzschild, ánh sáng bị bẻ cong, kích thước, thời gian, dịch chuyển đỏ và xanh (hố không quay).", "Schwarzschild paths, bent light, sizes, times, red and blue shift (a hole that does not spin).")],
    [L("Vẽ cho đẹp", "Drawn by eye"), L("Màu, độ sáng, hạt mặt sao, sợi khí, tia lửa, quầng sáng, đĩa mỏng, đường khí sau cú va, bề rộng tối thiểu một điểm ảnh. Không mô phỏng dòng chảy của khí. Nền trời là bầu trời của ta.", "Colours, brightness, the grain of the star, threads, sparks, glow, the thin disc, the path of the gas after the shock, a least width of one pixel. The gas's flow is not simulated. The backdrop is our own sky.")],
  ];

  /* ---------- the story of one encounter: its numbers and its time line (no drawing) ---------- */
  function plunge(Lz) {
    // a body from far off with too little turning: it goes in; t is the time of someone far away
    const s = { r: 40, phi: 0, pr: -Math.sqrt(1 - (1 - 1 / 40) * (1 + Lz * Lz / 1600)), L: Lz, E: 1, tau: 0, t: 0, light: false };
    const row = [[0, s.r, 0]];
    while (s.r > 1.002) { P.ride(s, Math.min(0.004 * s.r ** 1.5, (s.r - 1) * 0.02 + 1e-4)); row.push([s.t, s.r, s.phi]); }
    const last = row[row.length - 1];
    return {
      at(t) {
        // near the horizon r - 1 dies away as exp(-t c / R_s): it never gets there for the one watching
        if (t >= last[0]) return { r: 1 + (last[1] - 1) * Math.exp(-(t - last[0])), phi: last[2] };
        let a = 0, b = row.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (row[m][0] < t) a = m; else b = m; }
        const k = clamp((t - row[a][0]) / (row[b][0] - row[a][0] || 1), 0, 1); return { r: mix(row[a][1], row[b][1], k), phi: mix(row[a][2], row[b][2], k) };
      },
      when(r) { if (r <= last[1]) return last[0] + Math.log((last[1] - 1) / Math.max(1e-9, r - 1)); let a = 0; while (a < row.length - 1 && row[a][1] > r) a++; return row[a][0]; },
    };
  }

  /* monotone curve through [film second, value] pairs */
  function curve(keys) {
    const n = keys.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
    for (let i = 0; i < n; i++) { const a = d[i - 1], b = d[i]; m.push(a === undefined ? b : b === undefined ? a : a * b <= 0 ? 0 : 2 / (1 / a + 1 / b)); }
    return (x) => {
      if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1];
      let i = 0; while (x > keys[i + 1][0]) i++;
      const h = keys[i + 1][0] - keys[i][0], s = (x - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
      return keys[i][1] * (2 * s3 - 3 * s2 + 1) + m[i] * h * (s3 - 2 * s2 + s) + keys[i + 1][1] * (3 * s2 - 2 * s3) + m[i + 1] * h * (s3 - s2);
    };
  }

  const M = {
    approach: L("Đang tới", "Approach"), rt: L("Bán kính thủy triều", "Tidal radius"), closest: L("Gần nhất", "Closest"), half: L("Nửa văng ra", "Half flung out"),
    back: L("Lần đầu trở lại", "First return"), strike: L("Đâm vào chính nó", "Strikes itself"), disc: L("Đĩa khí", "Disc"), fade: L("Tắt dần", "Fading"),
    pass: L("Đi tiếp", "Flies on"), deep: L("Lao vào", "Plunging"), stream: L("Thành dải khí", "A stream of gas"), edge: L("Sát mép", "At the edge"), red: L("Đỏ dần", "Reddening"), gone: L("Tắt hẳn", "Gone"),
  };

  function scenario(hole, body, beta) {
    const B = BODIES[body], kg = HOLES[hole][0] * P.SUN, Rs = P.rs(kg), Ts = Rs / P.C;
    const tb = P.tidalBody(kg, B.m, B.R), sp = P.tdeSpread(kg, B.m, B.R);
    const rt = tb.at, size = tb.size, rp = rt / beta, taken = rp <= 2.02;
    const path = taken ? null : P.parabolaGR(rp), fall = taken ? plunge(1.65) : null;
    const de = sp.de / (P.C * P.C), tfb = sp.tfb / Ts, share = taken ? 0 : P.massStripped(beta, B.gamma);
    const sc = { hole, body, beta, B, kg, Rs, Ts, rt, size, rp, taken, path, fall, de, tfb, share, vinf: sp.vinf, gone: share >= 0.95 };
    const Tp = Math.sqrt(Math.max(rp, 2) ** 3 / 0.5);
    let keys, marks, at;
    if (taken) {
      // the time of someone watching from far off, counted from when the body is 2 R_s out
      const t0 = fall.when(2);
      at = (r) => fall.when(r) - t0;
      keys = [[0, at(14)], [10, at(6.5)], [20, at(3)], [28, at(2)], [36, at(1.3)], [46, at(1.02)], [56, at(1.0002)], [66, at(1.000001)]];
      marks = [["approach", 0], ["deep", 24], ["edge", 36], ["red", 46], ["gone", 62]];
      sc.star = (t) => fall.at(t + t0);
    } else {
      const barker = (r) => { const D = Math.sqrt(Math.max(0, r / rp - 1)); return Math.sqrt(2 * rp ** 3 / 0.5) * (D + D * D * D / 3); };
      const tr = barker(rt), far = barker(7 * rt), RI = path ? P.selfCrossing(path, de) : 0;
      const turn = path.precession, strikes = share > 0 && turn > 0.08;
      sc.RI = RI; sc.turn = turn; sc.strikes = strikes;
      sc.tI = strikes ? barker(RI) : 0;                       // from the closest point out to where the stream meets itself
      sc.Rc = Math.max(3.4, 2 * rp);                          // gas of the same turning momentum goes round here
      sc.star = (t) => P.parcel(path, de, 0, t);
      if (share <= 0.002) {
        keys = [[0, -far], [12, -barker(2.5 * rt)], [20, -tr * 0.6], [26, 0], [34, tr], [46, barker(2.5 * rt)], [66, far]];
        marks = [["approach", 0], ["rt", 18], ["closest", 26], ["pass", 46]];
      } else {
        const back = tfb + Tp, hit = tfb + sc.tI;
        keys = [[0, -far], [9, -barker(2.4 * rt)], [14, -tr], [18, 0], [23, tr * 1.05], [29, Math.max(8 * tr, tfb * 0.006)], [35, tfb * 0.1], [41, tfb * 0.5],
          [47, back], [53, Math.max(hit + 3 * Tp, tfb * 1.07)], [59, tfb * 1.7], [66, tfb * 9]];
        marks = [["approach", 0], ["rt", 14], ["closest", 18], ["stream", 26], ["half", 35], ["back", 47], ["strike", 53], ["disc", 59], ["fade", 66]];
        if (!strikes) marks.splice(5, 1);
      }
    }
    // the clock runs on a stretched scale: slow round the closest point, fast far from it
    const unit = taken ? 1 : Tp * 0.6;
    const f = curve(keys.map(([s, t]) => [s, Math.asinh(t / unit)]));
    sc.time = (s) => unit * Math.sinh(f(s));
    sc.END = 66;
    sc.marks = marks.map(([id, s]) => [id, s, M[id]]);
    return sc;
  }

  /* ---------- shaders shared by everything that stands in the scene ---------- */
  const LENS = `
    precision highp sampler2D;
    uniform sampler2D uRays, uEsc; uniform float uAc, uRc; uniform vec3 uE, uCamH; uniform int uRows, uCols;
    const float PI = 3.14159265, PHI_END = 9.42477796;
    float lensAlpha(float v){ float k = 2. * v - 1.; return uAc + k * k * k * (k < 0. ? uAc : PI - uAc); }
    float lensRow(float a){ float d = a - uAc, q = d / (d < 0. ? uAc : PI - uAc); return (sign(q) * pow(abs(q), 1. / 3.) + 1.) * .5 * float(uRows - 1); }
    float rayU(int i, int j, float f){ return mix(texelFetch(uRays, ivec2(j, i), 0).r, texelFetch(uRays, ivec2(j + 1, i), 0).r, f); }
    float lensFind(float r, float dphi){
      float x = clamp(dphi / PHI_END * float(uCols - 1), 0., float(uCols) - 1.001); int j = int(x); float f = x - float(j), want = 1. / r;
      int a = 0, b = uRows - 1;
      for (int k = 0; k < 10; k++) { if (b - a <= 1) break; int m = (a + b) / 2; if (rayU(m, j, f) > want) a = m; else b = m; }
      float ua = rayU(a, j, f), ub = rayU(b, j, f), k = clamp((ua - want) / max(ua - ub, 1e-9), 0., 1.);
      return lensAlpha((float(a) + k) / float(uRows - 1));
    }
    /* rel: from the eye to a point. Returns where the eye sees it (same length). img 1: the second image. */
    vec3 lensed(vec3 rel, int img, out float keep){
      float d = length(rel); vec3 n = rel / max(d, 1e-12), H = uCamH + rel; float r = length(H);
      keep = r > 1.03 ? 1. : 0.;
      float c = dot(n, uE), a0 = acos(clamp(c, -1., 1.));
      vec3 t = n - c * uE; float tl = length(t); t = tl > 1e-6 ? t / tl : normalize(cross(uE, vec3(.3, .9, .2)));
      float dphi = acos(clamp(-dot(H / max(r, 1e-6), uE), -1., 1.));
      float w = smoothstep(.02, .12, d / uRc) * smoothstep(.02, .09, dphi);
      if (img == 1) { dphi = 2. * PI - dphi; t = -t; w = 1.; }
      float a = a0;
      if (w > 0.) a = mix(a0, lensFind(max(r, 1.03), dphi), w);
      return (uE * cos(a) + t * sin(a)) * d;
    }
    /* depth on a logarithmic scale: a star a hair wide and a stream across thousands of R_s share one picture */
    vec4 place(vec3 q){ vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * q, 1.); p.z = (clamp(log(1. + length(q) * 1000.) / 24., 0., 1.) * 1.99 - .995) * p.w; return p; }
  `;
  const LINE = `
    uniform sampler2D uLine; uniform int uN;
    vec4 line(int i, int row){ return texelFetch(uLine, ivec2(clamp(i, 0, uN - 1), row), 0); }
  `;

  /* the real sky in a direction: the Milky Way picture, seam-safe, its footprint held within bounds */
  const SKY = `uniform sampler2D uSky; uniform mat3 uTurn;
    vec3 milky(vec3 dir){
      vec3 n = uTurn * normalize(dir);
      vec2 c = vec2(.5 + atan(n.z, n.x) * .15915494, .5 + asin(clamp(n.y, -1., 1.)) * .31830989);
      vec2 c2 = vec2(fract(c.x + .5) - .5, c.y), dx = dFdx(c), dy = dFdy(c), ex = dFdx(c2), ey = dFdy(c2);
      if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
      float l = max(length(dx), length(dy)), w = clamp(l, .0006, .02);
      if (l < 1e-7) { dx = vec2(w, 0.); dy = vec2(0., w); } else { dx *= w / l; dy *= w / l; }
      vec3 m = textureGrad(uSky, c, dx, dy).rgb;
      return pow(max(m - .07, vec3(0.)), vec3(2.2)) * 1.6;
    }`;

  function skyTurn() {
    const eq = (ra, dec) => new T.Vector3(Math.cos(dec) * Math.cos(ra), Math.sin(dec), -Math.cos(dec) * Math.sin(ra));
    const pole = eq(192.859 * D2R, 27.128 * D2R), centre = eq(266.405 * D2R, -28.936 * D2R), side = pole.clone().cross(centre);
    const gal = (l, b) => centre.clone().multiplyScalar(Math.cos(b) * Math.cos(l)).addScaledVector(side, Math.cos(b) * Math.sin(l)).addScaledVector(pole, Math.sin(b));
    // looking from the closest point to the hole (-x) one sees the Milky Way near its bright middle, the band aslant
    const f = new T.Vector3(-1, -0.12, 0.05).normalize(), r = f.clone().cross(new T.Vector3(0, 1, 0)).normalize(), up = r.clone().cross(f);
    const f2 = gal(12 * D2R, -5 * D2R), r0 = f2.clone().cross(pole).normalize(), u0 = r0.clone().cross(f2), tilt = 0.95;
    const r2 = r0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(u0, -Math.sin(tilt)), u2 = u0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(r0, Math.sin(tilt));
    const scene = new T.Matrix4().makeBasis(r, up, f), sky = new T.Matrix4().makeBasis(r2, u2, f2);
    return new T.Matrix3().setFromMatrix4(sky.multiply(scene.transpose()));
  }

  /* ---------- the stars behind, each bent to where it is seen ---------- */
  async function starField(turn, faintToo) {
    const get = (u) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    const sets = await Promise.all([get("./assets/stars/hip7.bin"), faintToo ? window.SkyPacks.fetch("./assets/films/data/hd/sky_faint.bin").then((r) => r.arrayBuffer()).catch(() => null) : null]);
    const dirs = [], cols = [], inv = turn.clone().transpose(), v = new T.Vector3();
    for (const buf of sets) {
      if (!buf) continue;
      const d = new DataView(buf), n = d.getUint32(4, true);
      for (let i = 0, o = 8; i < n; i++, o += 8) {
        const ra = (d.getInt16(o, true) / 100 + 180) * D2R, dec = d.getInt16(o + 2, true) / 100 * D2R, mag = d.getInt16(o + 4, true) / 1000, bv = d.getInt16(o + 6, true) / 1000;
        v.set(Math.cos(dec) * Math.cos(ra), Math.sin(dec), -Math.cos(dec) * Math.sin(ra)).applyMatrix3(inv);
        const c = K.hot(4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62))), light = Math.min(2.2, 0.55 * Math.pow(10, -0.26 * (mag - 2)));
        dirs.push(v.x, v.y, v.z); cols.push(c[0], c[1], c[2], light);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(dirs), 3));
    g.setAttribute("aC", new T.BufferAttribute(new Float32Array(cols), 4));
    return g;
  }
  const STARS_V = LENS + `
    in vec4 aC; uniform int uImg; uniform float uPx, uK; out vec3 c;
    float esc(int i){ return texelFetch(uEsc, ivec2(i, 0), 0).r; }
    void main(){
      vec3 s = normalize(position);
      float D = acos(clamp(-dot(s, uE), -1., 1.)), want = uImg == 0 ? D : 2. * PI - D;
      vec3 t = s + uE * cos(D); float tl = length(t); t = tl > 1e-6 ? t / tl : vec3(0., 1., 0.); if (uImg == 1) t = -t;
      /* the angle of escape falls as the line of sight moves off the shadow */
      int a = int(ceil(lensRow(uAc))), b = uRows - 1;
      for (int k = 0; k < 10; k++) { if (b - a <= 1) break; int m = (a + b) / 2; if (esc(m) > want || esc(m) < 0.) a = m; else b = m; }
      float ea = max(esc(a), want), eb = esc(b), f = clamp((ea - want) / max(ea - eb, 1e-7), 0., 1.);
      float al = mix(lensAlpha(float(a) / float(uRows - 1)), lensAlpha(float(b) / float(uRows - 1)), f);
      /* how much the bending spreads or gathers the light of a point */
      float da = lensAlpha(float(b) / float(uRows - 1)) - lensAlpha(float(a) / float(uRows - 1));
      float mu = clamp(abs(sin(al) * da) / max(abs(sin(want) * (ea - eb)), 1e-6), 0., 5.);
      vec3 q = uE * cos(al) + t * sin(al);
      gl_Position = place(q * 1e6);
      float light = aC.a * mu * uK;
      gl_PointSize = max(1.6, (1. + 1.7 * sqrt(min(light, 2.))) * uPx);
      c = aC.rgb * light * min(1., light * 6. + .35);
    }`;

  /* ---------- the eye's own picture of the hole: sky bent round it, the hot gas disc, the shadow ---------- */
  const BACK = `
    in vec3 d; out vec4 o;
    uniform sampler2D uRays, uEsc; uniform float uAc, uRc, uT, uDisc, uIn, uOut, uSky2; uniform vec3 uE; uniform int uRows, uCols;
    const float PI = 3.14159265, PHI_END = 9.42477796;
    float lensRow(float a){ float dd = a - uAc, q = dd / (dd < 0. ? uAc : PI - uAc); return (sign(q) * pow(abs(q), 1. / 3.) + 1.) * .5 * float(uRows - 1); }
    float fetch2(int i, int j){ return texelFetch(uRays, ivec2(j, i), 0).r; }
    float uAt(float row, float phi){
      float x = clamp(phi / PHI_END * float(uCols - 1), 0., float(uCols) - 1.001), y = clamp(row, 0., float(uRows) - 1.001); int j = int(x), i = int(y); float fx = x - float(j), fy = y - float(i);
      return mix(mix(fetch2(i, j), fetch2(i, j + 1), fx), mix(fetch2(i + 1, j), fetch2(i + 1, j + 1), fx), fy);
    }
    vec3 heat(float t){        // deep red, orange, amber, white, blue-white (chosen by eye)
      vec3 c = mix(vec3(.20, .012, .002), vec3(.95, .17, .008), smoothstep(.2, .5, t));
      c = mix(c, vec3(1.25, .58, .09), smoothstep(.45, .75, t));
      c = mix(c, vec3(1.3, 1.02, .66), smoothstep(.72, 1.05, t));
      return mix(c, vec3(.96, 1.08, 1.35), smoothstep(1.02, 1.6, t));
    }
    void main(){
      vec3 v = normalize(d);
      float c = dot(v, uE), a = acos(clamp(c, -1., 1.));
      vec3 t = v - c * uE; float tl = length(t); t = tl > 1e-6 ? t / tl : normalize(cross(uE, vec3(.3, .9, .2)));
      bool in1 = a < uAc;
      float row = lensRow(a), mid = .5 * float(uRows - 1);
      row = in1 ? min(row, floor(mid)) : max(row, ceil(mid));     // never a mixture of a ray that falls in and one that gets out
      int i = int(clamp(row, 0., float(uRows) - 1.001)); float f = clamp(row - float(i), 0., 1.);
      float e0 = texelFetch(uEsc, ivec2(i, 0), 0).r, e1 = texelFetch(uEsc, ivec2(i + 1, 0), 0).r;
      float esc = e0 < 0. ? e1 : e1 < 0. ? e0 : mix(e0, e1, f);
      vec3 sum = vec3(0.); float pass = 1.;
      if (uDisc > .001) {
        /* the disc lies in y = 0: the path crosses that plane every half turn */
        float ph = atan(uE.y, t.y); if (ph < 0.) ph += PI; if (ph >= PI) ph -= PI;
        for (int k = 0; k < 3; k++) {
          float phi = ph + float(k) * PI;
          if (!in1 && phi > esc) break;
          float u = uAt(row, phi); if (u <= 0. || u >= 1.) continue;
          float r = 1. / u; if (r < uIn || r > uOut * 1.7) continue;
          vec3 q = -uE * cos(phi) + t * sin(phi), qd = uE * sin(phi) + t * cos(phi);
          float du = (uAt(row, phi + .03) - uAt(row, phi - .03)) / .06, dr = -du / (u * u);
          float lapse = sqrt(max(1. - u, .004));
          vec3 ph1 = -normalize(q * dr / lapse + qd * r);          // the light's own way, from the gas to the eye
          vec3 way = cross(vec3(0., 1., 0.), q);                    // the gas goes round as the star did
          float be = min(.8, sqrt(.5 / max(r - 1., .2)));
          float g = sqrt(1. - be * be) / max(.25, 1. - be * dot(normalize(way), ph1)) * lapse / sqrt(max(.2, 1. - 1. / uRc));
          float R = r / uOut, inner = smoothstep(uIn, uIn * 1.16, r), rim = 1. - smoothstep(.75, 1.7, R);
          /* streaks drawn out along the orbits; two copies take over from each other so that shear never winds them up */
          float an = atan(q.z, q.x), w = 1.7 * pow(max(R * uOut / 3., 1.), -1.5);
          float f1 = fract(uT / 17.), f2 = fract(uT / 17. + .5), k1 = 1. - abs(2. * f1 - 1.);
          float x = log(r) * 3.2 + (texture(uN, vec3(r * .05, cos(an) * .2, sin(an) * .2)).r - .5) * .9;
          #define STREAK(A) ((texture(uN, vec3(x * .34, cos(A) * .23 + .11, sin(A) * .23)).r - .5) * .9 + (texture(uN, vec3(x * 1.07 + .37, cos(A) * .5, sin(A) * .5)).b - .5) * .8 + (texture(uN, vec3(x * 2.9 + .71, cos(A) * 1.2 + .5, sin(A) * 1.2)).b - .5) * .6 + (texture(uN, vec3(x * 7.1 + .19, cos(A) * 2.6, sin(A) * 2.6)).a - .5) * .35)
          float turb = STREAK(an + w * (f1 - .5) * 17. + uT * .03) * k1 + STREAK(an + w * (f2 - .5) * 17. + uT * .03 + 2.4) * (1. - k1);
          turb /= sqrt(k1 * k1 + (1. - k1) * (1. - k1));
          float dens = inner * rim * clamp(.7 + 1.1 * turb + .8 * turb * turb, .06, 2.2);
          float temp = .9 * pow(max(r / uIn, 1.), -.55) * pow(max(0., 1. - sqrt(uIn / (r * 1.02))), .1) * 1.55;
          float slant = 1. / max(abs(dot(normalize(q * dr / lapse + qd * r), vec3(0., 1., 0.))), .12);
          float op = 1. - exp(-.75 * dens * slant * uDisc);
          float bright = (.34 + 2.6 * pow(max(r / uIn, 1.), -1.6)) * min(4., pow(g, 3.2));
          sum += pass * heat(temp * g * (1. + .1 * turb)) * bright * op * min(1., uDisc * 1.4);
          pass *= 1. - op;
        }
      }
      vec3 sky = vec3(0.);
      if (!in1) {
        vec3 dir = -uE * cos(esc) + t * sin(esc);
        sky = mix(milky(dir) * uSky2, vec3(.006, .0055, .005), smoothstep(.12, .6, fwidth(esc)));
      }
      o = vec4(sum + sky * pass, 1.);
    }`;

  /* ---------- the body itself: every point of its surface on the path of its own energy ---------- */
  const BODY_V = LENS + LINE + `
    uniform float uR, uX; uniform vec3 uA, uB, uNn, uL3, uAxis; out vec3 q, n, e; out float len;
    vec3 along(float x){ float s = clamp((x / uX + 1.) * .5 * float(uN - 1), 0., float(uN - 1)); int i = int(s); return mix(line(i, 0).xyz, line(i + 1, 0).xyz, s - float(i)); }
    void main(){
      q = normalize(position);
      float x = dot(q, uAxis) * uX;                                   // the side nearer the hole has less energy
      vec3 off = uR * (uA * dot(q, uA) * uL3.x + uB * dot(q, uB) * uL3.y + uNn * dot(q, uNn) * uL3.z);
      vec3 rel = along(x) + off;
      n = normalize(uA * dot(q, uA) / uL3.x + uB * dot(q, uB) / uL3.y + uNn * dot(q, uNn) / uL3.z);
      float keep; vec3 p = lensed(rel, 0, keep);
      e = -rel; len = keep;
      gl_Position = place(p);
    }`;

  const CELL = `
    vec3 hash3(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453); }
    /* distances to the nearest and second nearest of points scattered one to a box: the pattern of boiling cells */
    vec2 cells(vec3 p, float t){
      vec3 i = floor(p), f = fract(p); float a = 8., b = 8.;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(x, y, z), h = hash3(i + g), r = g + .5 + .42 * sin(t + 6.2831 * h) - f; float d = dot(r, r);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return sqrt(vec2(a, b));
    }`;

  const STAR_F = CELL + K.NOISE + `
    in vec3 q, n, e; in float len; out vec4 o; uniform float uT, uTorn, uAlpha, uGain, uG, uFine; uniform vec3 uA, uB;
    void main(){
      if (len < .5) discard;
      vec3 V = normalize(e), N = normalize(n); float mu = clamp(dot(N, V), 0., 1.);
      vec3 p = q + (vec3(texture(uN, q * .8).r, texture(uN, q * .8 + .37).r, texture(uN, q * .8 + .71).r) - .5) * .12;
      /* granules (drawn far larger than the Sun's, which would be a thousand across), lanes between them, and the wider
         cells that carry them */
      float px = length(fwidth(q));
      vec2 g = cells(p * 21., uT * .5), s = cells(p * 6.5 + 3.1, uT * .17);
      float lanes = smoothstep(.02, .28, g.y - g.x), body = 1. - .45 * g.x * g.x;
      float fine = mix(1., (.42 + .72 * lanes) * body, uFine * (1. - smoothstep(.012, .04, px)));
      float big = .62 + .5 * texture(uN, p * 1.3 + uT * .006).r + .26 * texture(uN, p * 3.4 - uT * .008).b + .2 * (s.y - s.x);
      float spot = 0., pen = 0.;
      for (int k = 0; k < 3; k++) {
        vec3 c = normalize(k == 0 ? vec3(.62, .25, .74) : k == 1 ? vec3(.50, .34, .80) : vec3(-.7, -.28, .65));
        float r = k == 0 ? .085 : k == 1 ? .04 : .06, dd = length(q - c) + (texture(uN, q * 3.1 + float(k)).r - .5) * .06;
        spot = max(spot, 1. - smoothstep(r * .45, r * .62, dd)); pen = max(pen, 1. - smoothstep(r * .8, r * 1.25, dd));
      }
      float fac = smoothstep(.55, .72, texture(uN, q * 2.6 + .2).r) * (1. - mu) * 1.1;
      /* darker and redder towards the limb (Eddington's 0.4 + 0.6 mu) */
      vec3 limb = vec3(1.) - vec3(.62, .76, .9) * (1. - pow(mu, .7));
      vec3 c = vec3(1.0, .63, .26) * limb * big * fine * (1. + .5 * fac);
      c *= 1. - .45 * pen * (1. - spot) - .84 * spot;
      /* torn open, the hot inside shows and the surface breaks into long threads */
      float soft = 1.;
      if (uTorn > 0.) {
        float w = texture(uN, q * .9 + uT * .004).r - .5;
        vec3 a3 = vec3(dot(q, uA), q.y, dot(q, uB));                      // threads lie along the way the tide pulls
        float th = texture(uN, vec3(a3.y * 2.6 + w * .35, a3.z * 2.6 - w * .3, a3.x * .11 + uT * .006)).r;
        float fi = texture(uN, vec3(a3.y * 6.1 + w * .5, a3.z * 6.1, a3.x * .3 - uT * .01)).b;
        float thr = mix(.5, smoothstep(.3, .75, th * .6 + fi * .4), .35 + .65 * smoothstep(.45, 1., uTorn));
        float core = pow(mu, 1.4);
        c = mix(c, mix(vec3(1.15, .42, .08), vec3(1.6, 1.12, .66), thr * (.4 + .6 * core)) * (.35 + .75 * thr + .55 * core), min(1., uTorn * 1.3));
        soft = mix(1., smoothstep(.05, 1., mu) * (.25 + .9 * thr), min(1., uTorn * 1.15));
      }
      float a = uAlpha * clamp(soft, 0., 1.);
      o = vec4(c * uGain * uG, a);
    }`;

  const PLANET_F = K.NOISE + `
    in vec3 q, n, e; in float len; out vec4 o; uniform sampler2D uDay, uCloud; uniform float uT, uTorn, uAlpha, uG; uniform vec3 uSun;
    void main(){
      if (len < .5) discard;
      vec3 V = normalize(e), N = normalize(n), S = normalize(uSun); float mu = max(dot(N, V), 0.), day = max(dot(N, S), 0.);
      vec2 uv = vec2(atan(-q.z, q.x) * .15915494 + .5, asin(clamp(q.y, -1., 1.)) * .31830989 + .5);
      vec2 u2 = vec2(fract(uv.x + .5) - .5, uv.y), dx = dFdx(uv), dy = dFdy(uv), ex = dFdx(u2), ey = dFdy(u2);
      if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
      vec3 alb = mix(textureGrad(uDay, uv, dx, dy).rgb, vec3(.82), smoothstep(.1, .9, textureGrad(uCloud, uv, dx, dy).r) * (1. - uTorn));
      alb = mix(alb, vec3(.04, .025, .02), smoothstep(.02, .5, uTorn));
      vec3 c = alb * (vec3(1.5, 1.32, 1.14) * day * smoothstep(-.05, .2, dot(N, S)) + .025) + vec3(.12, .3, .8) * pow(1. - mu, 3.) * (.25 + day) * (1. - uTorn);
      /* the crust breaks: hot rock shows in the seams, wider as the tide gets the upper hand */
      vec3 p = q + (texture(uN, q * .33).rgb - .5) * .4;
      float a = abs(texture(uN, p * .2 + .2).r - .5), b = abs(texture(uN, p * .46 + .6).r - .5), w = .012 + .09 * uTorn;
      float crack = max(1. - smoothstep(w * .3, w, a), .6 * (1. - smoothstep(w * .2, w * .8, b))) * smoothstep(0., .25, uTorn);
      c = c * (1. - .5 * crack) + crack * mix(vec3(1.6, .2, .01), vec3(4., 1.8, .4), smoothstep(.3, 1., uTorn));
      c += vec3(.8, .12, .01) * uTorn * uTorn * (.4 + mu);
      o = vec4(c * uG, uAlpha);
    }`;

  /* ---------- the stream: strands about the line of the energies ---------- */
  const STREAM_V = LENS + LINE + `
    in vec4 aS;                      // place along (0..N-1), side, offset across (two numbers)
    in vec3 aW;                      // width of the strand, its brightness, its seed
    uniform int uImg; uniform float uPxw, uMin, uGain, uSpread;
    out vec3 vC; out vec4 vD;
    void main(){
      int i = int(aS.x);
      vec4 a = line(i, 0), c = line(i, 1), x = line(i, 2);
      vec3 t = line(i + 1, 0).xyz - line(i - 1, 0).xyz; float tl = length(t); t = tl > 0. ? t / tl : vec3(1., 0., 0.);
      vec3 u = vec3(0., 1., 0.), v = normalize(cross(t, u));
      /* strands weave about one another; the weave is fixed to the gas (its energy), so it travels with it */
      float w = x.x * (5. + 7. * aW.z) + aW.z * 6.28;
      vec3 rel = a.xyz + (v * (aS.z + (.12 * sin(w + aW.z * 13.) + .07 * sin(w * 3.7 + 1.)) * x.z) + u * (aS.w + .12 * cos(w * 1.31) * x.z)) * a.w * uSpread;
      float keep, k2; vec3 p = lensed(rel, uImg, keep);
      vec3 tn = lensed(rel + t * max(a.w, length(rel) * .004), uImg, k2) - p;
      float d = length(p); vec3 across = cross(normalize(p), tn); float al = length(across); across = al > 0. ? across / al : u;
      float real = a.w * aW.x, least = d * uPxw * uMin, wide = max(real, least);
      p += across * aS.y * wide;
      vC = c.rgb * uGain;
      /* a thread thinner than a pixel is drawn a pixel wide and, by eye, only somewhat fainter */
      vD = vec4(aS.y, x.x, aW.x > 1.5 ? -1. : aW.z, c.a * aW.y * keep * pow(clamp(real / wide, 0., 1.), .28));
      if (uImg == 1) vD.a *= .45;
      gl_Position = place(p);
    }`;
  const STREAM_F = K.NOISE + `
    in vec3 vC; in vec4 vD; out vec4 o; uniform float uT;
    void main(){
      float v = vD.x, x = vD.y, s = vD.z;
      /* threads along the stream and knots carried with the gas */
      float a = texture(uN, vec3(x * 3.1 + s, v * .9 + s * 3.7, .2 + uT * .004)).r, b = texture(uN, vec3(x * 11.3 + s * 2.1, v * 2.3, .6 - uT * .006)).b, k = texture(uN, vec3(x * 26. + s, s * .7, .4)).r;
      float thread = smoothstep(.34, .72, texture(uN, vec3(v * 1.9 + (a - .5) * .9, x * .7 + s, .8)).r);
      float body = exp(-v * v * (3.2 + 3. * (a - .5))) * (1. - smoothstep(.62, 1., abs(v)));
      float tex = (.35 + 1.3 * thread) * (.5 + 1. * smoothstep(.32, .7, a)) * (.75 + .5 * b) * (.8 + .5 * smoothstep(.55, .78, k));
      if (s < 0.) tex = .75 + .5 * a;          // the faint sheath round the threads is smooth
      o = vec4(vC * body * tex * vD.a, 1.);
    }`;

  /* sparks thrown where the stream runs into itself */
  const SPARK_V = LENS + `
    in vec4 aK;                      // two ends (0, 1) and three numbers of chance
    uniform vec3 uAt, uF, uG3; uniform float uT, uLen, uK; out vec3 c;
    void main(){
      float h = fract(uT * (.35 + .5 * aK.y) + aK.z);
      vec3 dir = normalize(position);
      vec3 way = uF * (.3 + aK.w) * (position.x > 0. ? 1. : -1.) + uG3 * .35 + dir * (.45 + .8 * aK.y);
      float s = max(0., h - aK.x * .045);
      vec3 rel = uAt + (way * s + uG3 * s * s * .6) * uLen;
      float keep; vec3 p = lensed(rel, 0, keep);
      gl_Position = place(p);
      c = mix(vec3(3.2, 2.2, 1.3), vec3(1.6, .35, .05), h) * (1. - h) * (1. - h) * (1. - .8 * aK.x) * uK * keep;
    }`;

  /* soft light: the corona of the whole star, the flare that lights the gas round the hole */
  const GLOW_V = LENS + `
    uniform vec3 uAt; uniform float uS; out vec2 v;
    void main(){
      v = position.xy;
      float keep; vec3 p = lensed(uAt, 0, keep); float d = length(p); vec3 f = p / d;
      vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
      gl_Position = place(p + (right * position.x + up * position.y) * uS * (keep > .5 ? 1. : 0.));
    }`;
  const CORONA_F = K.NOISE + `
    in vec2 v; out vec4 o; uniform float uT, uK; uniform vec3 uC, uQ;
    void main(){
      /* distance from the middle in radii of the body as it is seen: its outline is an ellipse */
      float r = sqrt(max(0., uQ.x * v.x * v.x + 2. * uQ.y * v.x * v.y + uQ.z * v.y * v.y)), an = atan(v.y, v.x);
      if (length(v) > 1.) discard;
      float n = texture(uN, vec3(cos(an) * .9, sin(an) * .9, r * .11 - uT * .012)).r, m = texture(uN, vec3(cos(an) * 2.7, sin(an) * 2.7, r * .3 - uT * .03)).b;
      float out1 = max(r - 1., 0.);
      float ring = exp(-out1 * 22.) * .9, halo = exp(-out1 * 3.2) * .24 * (.45 + 1.5 * smoothstep(.35, .75, n));
      float ray = exp(-out1 * 1.7) * .05 * pow(smoothstep(.42, .78, n * .6 + m * .4), 2.) * 2.6;
      float prom = exp(-out1 * 13.) * smoothstep(.62, .8, texture(uN, vec3(an * .5, out1 * 1.7 - uT * .02, .3)).r) * .9;
      float edge = 1. - smoothstep(.55, 1., length(v));
      vec3 c = uC * (ring + halo + ray) + vec3(1.5, .3, .1) * prom;
      o = vec4(c * uK * edge * smoothstep(.55, .82, r), 1.);
    }`;
  const FLARE_F = `
    in vec2 v; out vec4 o; uniform float uK; uniform vec3 uC;
    void main(){ float r = length(v); if (r > 1.) discard; o = vec4(uC * uK * (exp(-r * 6.) * .9 + exp(-r * r * 5.) * .12) * (1. - r), 1.); }`;

  /* thin bent lines: the paths and the two circles (guides) */
  const PATH_V = LENS + `
    uniform vec3 uShift; in float aF; out float f;
    void main(){ float keep; vec3 p = lensed(position - uShift, 0, keep); f = aF * keep; gl_Position = place(p); }`;
  const PATH_F = `uniform vec4 uC; in float f; out vec4 o; void main(){ o = vec4(uC.rgb * uC.a * f, 1.); }`;

  /* a probe: a clock or a flash of light; far too small to be seen, so it is marked by a light of a fixed size */
  const MARK_V = LENS + `
    uniform vec3 uAt; uniform float uPxw, uS; out vec2 v;
    void main(){
      v = position.xy; float keep; vec3 p = lensed(uAt, 0, keep); float d = length(p);
      vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])), up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]));
      gl_Position = place(p + (right * position.x + up * position.y) * uS * d * uPxw * (keep > .5 ? 1. : 0.));
    }`;
  const MARK_F = `in vec2 v; out vec4 o; uniform vec3 uC; void main(){ float r = length(v); if (r > 1.) discard; o = vec4(uC * (exp(-r * r * 90.) * 3. + exp(-r * 5.) * .5) * (1. - r), 1.); }`;

  const additive = (o) => K.mat(Object.assign({ transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor }, o));

  /* ---------- the scene ---------- */
  function build(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.055, labels: [], fade: 1 };
    const low = ctx.low, rich = K.tier === 2;
    const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    /* rate, until: the pace and the end of the stretch that a chapter of the story plays */
    const st = { hole: "sgr", what: "star", beta: 2, r: 8, v: 0, a: 90, far: false, disc: false, guides: false, camMode: "overview", s: 0, run: true, end: "", rate: 1, until: Infinity };
    const free_ = () => { st.rate = 1; st.until = Infinity; };
    const probe = () => st.what === "clock" || st.what === "light";

    /* the table of light paths, one for the eye's distance from the hole */
    const ROWS = low ? 240 : 340, COLS = low ? 192 : 288;
    let table = P.lensTable(30, ROWS, COLS);
    const rays = new T.DataTexture(table.u, COLS, ROWS, T.RedFormat, T.FloatType), escT = new T.DataTexture(table.esc, ROWS, 1, T.RedFormat, T.FloatType);
    rays.needsUpdate = escT.needsUpdate = true; rays.internalFormat = escT.internalFormat = "R32F";
    const lens = { uRays: { value: rays }, uEsc: { value: escT }, uAc: { value: table.ac }, uRc: { value: 30 }, uE: { value: new T.Vector3(0, 0, -1) }, uCamH: { value: new T.Vector3() }, uRows: { value: ROWS }, uCols: { value: COLS } };
    const uT = { value: 0 }, uN = { value: K.noiseBlock() };
    const U = (o) => Object.assign({}, lens, o);

    /* the line of the stream: for each of N places, where (from the eye) and how wide, what colour, which gas */
    const N = low ? 420 : rich ? 1300 : 960, NB = 96;
    const lineData = new Float32Array(N * 3 * 4), bodyData = new Float32Array(NB * 3 * 4);
    const lineTex = new T.DataTexture(lineData, N, 3, T.RGBAFormat, T.FloatType), bodyTex = new T.DataTexture(bodyData, NB, 3, T.RGBAFormat, T.FloatType);

    /* sky and hole */
    const turn = skyTurn();
    const mw = K.map("sky_mw", { linear: true, sizes: ["2k", "4k"] });
    const bu = U({ uInv: ctx.inv, uN, uSky: { value: mw }, uTurn: { value: turn }, uT, uDisc: { value: 0 }, uIn: { value: 3 }, uOut: { value: 9 }, uSky2: { value: 1 } });
    const quad = K.full(K.mat({
      depthTest: false, depthWrite: false, uniforms: bu,
      vertexShader: "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, -.5, 1.); d = p.xyz / p.w;   /* not the far plane: float32 cannot undo it */ gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: "precision highp sampler2D;\n" + BACK.replace("in vec3 d; out vec4 o;", "in vec3 d; out vec4 o;\n" + K.NOISE + SKY),
    }));
    quad.renderOrder = -20; back.add(quad);
    const starU = [0, 1].map((i) => U({ uImg: { value: i }, uPx: { value: 1 }, uK: { value: 1 } }));
    const skyStars = starU.map((u) => {
      const p = new T.Points(new T.BufferGeometry(), additive({ uniforms: u, depthTest: false, vertexShader: STARS_V, fragmentShader: "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .15, d), 1.); }" }));
      p.frustumCulled = false; p.renderOrder = -10; back.add(p); return p;
    });

    /* the body: a ball of triangles that the vertex shader lays on the paths */
    const uA = { value: new T.Vector3(1, 0, 0) }, uB = { value: new T.Vector3(0, 0, 1) }, uNn = { value: new T.Vector3(0, 1, 0) }, uL3 = { value: new T.Vector3(1, 1, 1) }, uAxis = { value: new T.Vector3(1, 0, 0) };
    const bodyU = (o) => U(Object.assign({ uN, uT, uLine: { value: bodyTex }, uR: { value: 0.05 }, uX: { value: X }, uA, uB, uNn, uL3, uAxis, uTorn: { value: 0 }, uAlpha: { value: 1 }, uG: { value: 1 } }, o));
    // uN names both the noise block and the number of places on the line: the body shaders need both
    const named = (src) => src.replace(/uniform sampler2D uLine; uniform int uN;/, "uniform sampler2D uLine; uniform int uNL;").replace(/uN - 1/g, "uNL - 1");
    const starMatU = bodyU({ uGain: { value: 1.15 }, uFine: { value: 1 }, uNL: { value: NB } });
    const ball = new T.SphereGeometry(1, low ? 96 : 192, low ? 64 : 128);
    const starMesh = new T.Mesh(ball, K.mat({ uniforms: starMatU, transparent: true, vertexShader: named(BODY_V), fragmentShader: STAR_F }));
    const day = K.map("earth-day", { sizes: ["2k"], color: [30, 60, 120] }), cloud = K.map("earth-cloud", { linear: true, sizes: ["2k"] });
    const planetU = bodyU({ uDay: { value: day }, uCloud: { value: cloud }, uSun: { value: new T.Vector3(1, 0.3, 0.4) }, uNL: { value: NB } });
    const planetMesh = new T.Mesh(ball, K.mat({ uniforms: planetU, transparent: true, vertexShader: named(BODY_V), fragmentShader: PLANET_F }));
    for (const m of [starMesh, planetMesh]) { m.frustumCulled = false; m.renderOrder = 1; front.add(m); }

    const plane = new T.PlaneGeometry(2, 2);
    const coronaU = U({ uN, uT, uAt: { value: new T.Vector3() }, uS: { value: 0.2 }, uK: { value: 1 }, uQ: { value: new T.Vector3(9, 0, 9) }, uC: { value: new T.Vector3(1.3, 0.66, 0.24) } });
    const corona = new T.Mesh(plane, additive({ uniforms: coronaU, vertexShader: GLOW_V, fragmentShader: CORONA_F }));
    corona.frustumCulled = false; corona.renderOrder = 2; front.add(corona);
    const flareU = U({ uAt: { value: new T.Vector3() }, uS: { value: 40 }, uK: { value: 0 }, uC: { value: new T.Vector3(0.8, 0.85, 1.1) } });
    const flare = new T.Mesh(plane, additive({ uniforms: flareU, depthTest: false, vertexShader: GLOW_V, fragmentShader: FLARE_F }));
    flare.frustumCulled = false; flare.renderOrder = 6; front.add(flare);

    const spotU = U({ uAt: { value: new T.Vector3() }, uS: { value: 8 }, uK: { value: 0 }, uC: { value: new T.Vector3(2.4, 1.5, 0.8) } });
    const spot = new T.Mesh(plane, additive({ uniforms: spotU, depthTest: false, vertexShader: GLOW_V, fragmentShader: FLARE_F }));
    spot.frustumCulled = false; spot.renderOrder = 6; front.add(spot);

    /* the stream's strands */
    const STRANDS = low ? 5 : rich ? 12 : 9;
    const strandGeo = (() => {
      const rnd = K.rng(250), aS = [], aW = [], idx = [], pos = [];
      // one bright core, a wide faint sheath, the rest threads placed round the core
      const list = [[0, 0, 0.9, 0.5, 0.11], [0, 0, 1.8, 0.075, 0.57]];
      for (let k = 2; k < STRANDS; k++) { const a = k * 2.39996, q = 0.3 + 0.95 * Math.sqrt((k - 1.5) / (STRANDS - 2)); list.push([Math.cos(a) * q, Math.sin(a) * q * 0.8, 0.14 + 0.2 * rnd(), (0.28 + 0.34 * rnd()) * (9 / STRANDS) ** 0.5, rnd()]); }
      let base = 0;
      for (const [ox, oy, w, b, seed] of list) {
        for (let i = 0; i < N; i++) for (const side of [-1, 1]) { aS.push(i, side, ox, oy); aW.push(w, b, seed); pos.push(0, 0, 0); }
        for (let i = 0; i < N - 1; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        base += N * 2;
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute("aS", new T.BufferAttribute(new Float32Array(aS), 4));
      g.setAttribute("aW", new T.BufferAttribute(new Float32Array(aW), 3));
      g.setIndex(idx);
      return g;
    })();
    const streamU = [0, 1].map((i) => U({ uN: { value: N }, uNoise: uN, uT, uLine: { value: lineTex }, uImg: { value: i }, uPxw: { value: 0.001 }, uMin: { value: 1.1 }, uGain: { value: 1 }, uSpread: { value: 1 } }));
    const streams = streamU.map((u) => {
      const m = new T.Mesh(strandGeo, additive({ uniforms: Object.assign({}, u, { uNf: uN }), vertexShader: STREAM_V, fragmentShader: STREAM_F.replace(/uN\b/g, "uNf").replace("float fbm", "float fbmUnused") }));
      m.frustumCulled = false; m.renderOrder = 4; front.add(m); return m;
    });

    /* sparks */
    const NK = low ? 90 : 260;
    const sparkGeo = (() => {
      const rnd = K.rng(251), pos = [], aK = [];
      for (let i = 0; i < NK; i++) {
        const z = rnd() * 2 - 1, a = rnd() * TAU, q = Math.sqrt(1 - z * z), y = rnd(), h = rnd(), w = rnd();
        for (const end of [0, 1]) { pos.push(q * Math.cos(a), z * 0.7, q * Math.sin(a)); aK.push(end, y, h, w); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute("aK", new T.BufferAttribute(new Float32Array(aK), 4));
      return g;
    })();
    const sparkU = U({ uAt: { value: new T.Vector3() }, uF: { value: new T.Vector3() }, uG3: { value: new T.Vector3() }, uT, uLen: { value: 1 }, uK: { value: 0 } });
    const sparks = new T.LineSegments(sparkGeo, additive({ uniforms: sparkU, vertexShader: SPARK_V, fragmentShader: "in vec3 c; out vec4 o; void main(){ o = vec4(c, 1.); }" }));
    sparks.frustumCulled = false; sparks.renderOrder = 5; front.add(sparks);

    /* guides: the paths, the photon circle 1.5 R_s and the last stable circle 3 R_s */
    const shift = { value: new T.Vector3() };
    const pathLine = (n, rgb, a) => {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute("aF", new T.BufferAttribute(new Float32Array(n), 1));
      const line = new T.Line(g, additive({ uniforms: U({ uShift: shift, uC: { value: new T.Vector4(rgb[0], rgb[1], rgb[2], a) } }), vertexShader: PATH_V, fragmentShader: PATH_F }));
      line.frustumCulled = false; line.renderOrder = 3; front.add(line);
      line.set = (pts, fade) => {
        const p = g.attributes.position.array, f = g.attributes.aF.array, m = Math.min(n, pts.length);
        for (let i = 0; i < n; i++) { const q = pts[Math.min(i, m - 1)] || [0, 0, 0]; p[i * 3] = q[0]; p[i * 3 + 1] = q[1]; p[i * 3 + 2] = q[2]; f[i] = i < m ? (fade ? fade(i / (m - 1)) : 1) : 0; }
        g.attributes.position.needsUpdate = g.attributes.aF.needsUpdate = true;
      };
      return line;
    };
    const ring = (r) => Array.from({ length: 181 }, (_, i) => [Math.cos(i / 180 * TAU) * r, 0, Math.sin(i / 180 * TAU) * r]);
    const photon = pathLine(181, [1.0, 0.8, 0.35], 0.6), isco = pathLine(181, [0.3, 0.9, 0.65], 0.55);
    photon.set(ring(1.5)); isco.set(ring(3));
    const plan = pathLine(600, [0.9, 0.9, 1.0], 0.22), trail = pathLine(600, [0.35, 1.2, 0.85], 0.8);

    const markU = U({ uAt: { value: new T.Vector3() }, uPxw: { value: 0.001 }, uS: { value: 26 }, uC: { value: new T.Vector3(1, 1, 1) } });
    const mark = new T.Mesh(plane, additive({ uniforms: markU, depthTest: false, vertexShader: MARK_V, fragmentShader: MARK_F }));
    const pinU = U({ uAt: { value: new T.Vector3() }, uPxw: { value: 0.001 }, uS: { value: 11 }, uC: { value: new T.Vector3(0.5, 0.42, 0.26) } });
    const pin = new T.Mesh(plane, additive({ uniforms: pinU, depthTest: false, vertexShader: MARK_V, fragmentShader: "in vec2 v; out vec4 o; uniform vec3 uC; void main(){ float r = length(v); o = vec4(uC * smoothstep(.12, 0., abs(r - .78)), 1.); }" }));
    pin.frustumCulled = false; pin.renderOrder = 7; front.add(pin);
    mark.frustumCulled = false; mark.renderOrder = 7; front.add(mark);

    /* ---------- what happens at film second s ---------- */
    let sc = null, path = null;       // path: the recorded flight of a clock or a flash of light
    const DUR = () => (probe() ? path.dur : sc.END);
    function record() {
      const light = st.what === "light", s = P.thrown(st.r, st.v, st.a * D2R, light), rows = [[0, s.r, 0, 0]];
      let end = "", last = 0;
      for (let i = 0; i < 200000; i++) {
        const h = Math.min(P.hstep(s.r) * (light ? 1 : 1.25), s.r > 1 && !light ? (s.r - 1) * 0.04 + 2e-3 : 1e9);
        P.ride(s, h);
        const done = s.r < 1.002 ? "in" : s.r > 60 ? "out" : s.phi > 18.85 || s.tau > 900 ? "orbit" : "";
        if (done || s.tau - last > 0.1) { rows.push([s.tau, s.r, s.phi, s.t]); last = s.tau; }
        if (done) { end = done; break; }
        if (rows.length > 6000) { end = "orbit"; break; }
      }
      const final = rows[rows.length - 1];
      // the column the film runs on: the probe's own clock, or the far one's
      const col = st.far && !light ? 3 : 0, total = final[col] + (col === 3 && end === "in" ? 14 : 0), speed = clamp(total / 40, 1.2, 6);
      return { rows, end: end || "orbit", col, speed, last: final, dur: total / speed };
    }
    function probeAt(s) {
      const p = path, rows = p.rows, want = s * p.speed, c = p.col, last = rows[rows.length - 1];
      if (want >= last[c]) {
        // for the one far off it stands at the edge for ever, ever fainter
        if (c === 3 && p.end === "in") return { r: 1 + (last[1] - 1) * Math.exp(-(want - last[c])), phi: last[2], tau: last[0], t: want, n: rows.length };
        return { r: last[1], phi: last[2], tau: last[0], t: last[3], n: rows.length };
      }
      let a = 0, b = rows.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (rows[m][c] < want) a = m; else b = m; }
      const k = clamp((want - rows[a][c]) / (rows[b][c] - rows[a][c] || 1), 0, 1);
      return { r: mix(rows[a][1], rows[b][1], k), phi: mix(rows[a][2], rows[b][2], k), tau: mix(rows[a][0], rows[b][0], k), t: mix(rows[a][3], rows[b][3], k), n: a + 1 };
    }

    function setUp(keep) {
      free_(); st.beta = clamp(st.beta, 0.5, 3.5);
      sc = scenario(st.hole, st.what === "planet" ? "planet" : "star", st.beta);
      if (probe()) {
        const p = record(); path = p;
        st.end = p.end;
        plan.set(p.rows.filter((_, i) => i % Math.ceil(p.rows.length / 600) === 0).map((q) => [q[1] * Math.cos(q[2]), 0, -q[1] * Math.sin(q[2])]));
      } else {
        // the path of the body and, beyond the closest point, of the gas that comes round again
        const pts = [], far = sc.taken ? 0 : Math.sqrt(2 * sc.rp ** 3 / 0.5) * 60;
        for (let i = 0; i < 600; i++) { const u = i / 599 * 2 - 1; const t = sc.taken ? sc.time(i / 599 * 66) : far * u * u * u; const q = sc.star(t); pts.push([q.r * Math.cos(q.phi), 0, -q.r * Math.sin(q.phi)]); }
        plan.set(pts);
        st.end = sc.taken ? "in" : "out";
      }
      if (!keep) { st.s = 0; st.run = true; if (reduced) { st.run = false; st.s = probe() ? 0 : sc.marks[Math.min(2, sc.marks.length - 1)][1]; } }
      st.s = Math.min(st.s, DUR());
      ui.marks();
    }

    /* ---------- the stream at time t: places along it, chosen so that they are evenly spread to the eye ---------- */
    const CAND = 5200, cx = new Float64Array(CAND), cp = new Float64Array(CAND * 3), cr = new Float64Array(CAND), ck = new Uint8Array(CAND), acc = new Float64Array(CAND);
    const tmpV = new T.Vector3();
    /* gas of energy x at time t: where it is and what state it is in (0 falling free, 1 struck and settling) */
    function gas(x, t) {
      if (sc.strikes && x < 0 && t > 0) {
        const since = t - sc.tfb * Math.pow(-x, -1.5) - sc.tI;
        if (since > 0) {
          /* struck: it loses its speed in the shock and winds in to the circle its turning momentum allows (drawn). It
             goes on from where it was when it struck */
          const hit = P.parcel(sc.path, sc.de, x, t - since);
          const tc = 0.16 * sc.tfb, k = Math.exp(-since / tc), r = sc.Rc + (hit.r - sc.Rc) * k * k, phi = hit.phi + 2.4 * TAU * (1 - k);
          return { r, phi, state: 1, since: since / tc };
        }
      }
      const q = P.parcel(sc.path, sc.de, t > 0 ? x : 0, t);
      return { r: q.r, phi: q.phi, state: 0, since: 0 };
    }
    function candidates(t) {
      const xs = [];
      const n = 700;
      for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; xs.push(u * X); }
      if (t > 0 && sc.tfb > 0) {
        const Tp = Math.sqrt(sc.rp ** 3 / 0.5);
        // the gas that is just now whipping round the hole: a very narrow run of energies, sampled finely
        for (let i = -260; i <= 260; i++) { const s = Tp * Math.sinh(i / 260 * 9); const when = t - s; if (when > 0) { const x = -Math.pow(sc.tfb / when, 2 / 3); if (x > -X && x < 0) xs.push(x); } }
        if (sc.strikes && t > sc.tI) {
          const tc = 0.16 * sc.tfb;
          for (let i = 0; i <= 900; i++) { const since = tc * (i / 900) ** 2 * 4; const when = t - sc.tI - since; if (when > 0) { const x = -Math.pow(sc.tfb / when, 2 / 3); if (x > -X) xs.push(x); } }
        }
        // towards x = 0 the gas is far out and spread thin
        for (let i = 1; i < 120; i++) { const u = (i / 120) ** 2 * 0.2; xs.push(u, -u); }
      }
      xs.sort((a, b) => a - b);
      return xs.length > CAND ? xs.slice(0, CAND) : xs;
    }
    const lineAt = (data, n, i, row, a, b, c, d) => { const k = (row * n + i) * 4; data[k] = a; data[k + 1] = b; data[k + 2] = c; data[k + 3] = d; };

    /* colour of the gas by what has happened to it (chosen by eye), shifted by its speed and by the hole's gravity */
    const WARM = [[0, [1.35, 0.92, 0.55]], [0.25, [1.45, 0.66, 0.22]], [0.55, [1.3, 0.45, 0.09]], [1, [1.0, 0.25, 0.055]]];
    function colour(cool, g, out) {
      let i = 1; while (i < WARM.length - 1 && cool > WARM[i][0]) i++;
      const a = WARM[i - 1], b = WARM[i], k = clamp((cool - a[0]) / (b[0] - a[0]), 0, 1), b3 = clamp(Math.pow(g, 3), 0.04, 3.2), red = clamp(g, 0.3, 1.5);
      out[0] = mix(a[1][0], b[1][0], k) * b3 * (g < 1 ? 1 : 1 / red); out[1] = mix(a[1][1], b[1][1], k) * b3 * Math.pow(red, 1.2); out[2] = mix(a[1][2], b[1][2], k) * b3 * red * red * red;
      return out;
    }
    /* frequency seen over frequency sent for gas at (r, phi) going with speed (vr, vt), looking from eye */
    function shiftOf(r, phi, vr, vt, eye) {
      const cs = Math.cos(phi), sn = Math.sin(phi), px = r * cs, pz = -r * sn;
      const lx = eye.x - px, ly = eye.y, lz = eye.z - pz, l = Math.hypot(lx, ly, lz) || 1;
      const vx = vr * cs - vt * sn, vz = -vr * sn - vt * cs, b2 = Math.min(0.8, vx * vx + vz * vz), toward = (vx * lx + vz * lz) / l;
      return Math.sqrt((1 - b2) * Math.max(0.01, 1 - 1 / r)) / Math.max(0.2, 1 - toward) / Math.sqrt(Math.max(0.2, 1 - 1 / eye.length()));
    }

    const rgb = [0, 0, 0];
    function buildLine(t, s, eye, cam) {
      const xs = candidates(t), n = xs.length;
      const sTime = t * sc.Ts;   // seconds
      for (let i = 0; i < n; i++) {
        const q = gas(xs[i], t); cx[i] = xs[i]; cr[i] = q.r; ck[i] = q.state;
        cp[i * 3] = q.r * Math.cos(q.phi); cp[i * 3 + 1] = 0; cp[i * 3 + 2] = -q.r * Math.sin(q.phi);
      }
      /* spread by how long each piece looks, not by how long it is */
      acc[0] = 0;
      let lx = 0, lz = 0;
      for (let i = 1; i < n; i++) {
        const dx = cp[i * 3] - cp[i * 3 - 3], dz = cp[i * 3 + 2] - cp[i * 3 - 1];
        const mx = (cp[i * 3] + cp[i * 3 - 3]) / 2 - eye.x, mz = (cp[i * 3 + 2] + cp[i * 3 - 1]) / 2 - eye.z, d = Math.hypot(mx, eye.y, mz);
        const inView = (mx * cam.fx - eye.y * cam.fy + mz * cam.fz) / (d || 1) > 0.72 ? 1 : 0.12;
        const len = Math.hypot(dx, dz), ux = len > 1e-9 ? dx / len : lx, uz = len > 1e-9 ? dz / len : lz, bend = i > 1 ? Math.min(1, Math.hypot(ux - lx, uz - lz)) : 0;
        lx = ux; lz = uz;
        acc[i] = acc[i - 1] + (Math.min(0.25, len / (d + 1e-9)) + 0.25 * bend) * inView + 0.0004;
      }
      const all = acc[n - 1];
      let j = 0;
      const Rstar = sc.size, days = sTime / 86400, share = sc.share;
      let lenSum = 0, px = 0, pz = 0;
      for (let i = 0; i < N; i++) {
        const want = all * i / (N - 1);
        while (j < n - 2 && acc[j + 1] < want) j++;
        const k = clamp((want - acc[j]) / (acc[j + 1] - acc[j] || 1), 0, 1);
        const x = mix(cx[j], cx[j + 1], k);
        const q = gas(x, t);
        const rx = q.r * Math.cos(q.phi), rz = -q.r * Math.sin(q.phi);
        if (i) lenSum += Math.hypot(rx - px, rz - pz); px = rx; pz = rz;
        /* speed: the energy of this gas and the turning momentum of the parabola */
        const inva = -4 * (t > 0 ? x : 0) * sc.de, v2 = Math.max(0, 0.5 * (2 / q.r - inva)), vt = Math.min(Math.sqrt(v2), Math.sqrt(0.5 * sc.rp * (2 - inva * sc.rp)) / q.r);
        const falling = q.state ? 0 : (t > 0 && x < 0 && t / sc.tfb * Math.pow(-x, 1.5) % 1 > 0.5) || t < 0 ? -1 : 1;
        const vr = falling * Math.sqrt(Math.max(0, v2 - vt * vt));
        const g = shiftOf(q.r, q.phi, vr, q.state ? Math.sqrt(0.5 / Math.max(q.r - 1, 0.3)) : vt, eye);
        /* how thick: held together by its own gravity it swells as r^1/4; far out, as hydrogen joins again, it puffs up */
        const out = Math.max(1, q.r / sc.rt), cooled = ease(0.6, 14, days * Math.sqrt(1.3e6 * P.SUN / sc.kg + 0.7)) ;
        let H = 0.7 * Rstar * Math.pow(out, 0.25) * (0.35 + 0.65 * Math.sqrt(Math.max(0, 1 - (x / X) ** 2))) * (1 + 1.6 * cooled * ease(3, 60, out));
        let bright = Math.min(1, P.dmde(x, 1) * 2.2) * Math.sqrt(share);
        let cool = 0.12 + 0.6 * cooled + 0.2 * ease(2, 30, out);
        cool = mix(cool, 0.05, ease(4 * sc.rp, 2 * sc.rp, q.r) * ease(0.5 * sc.tfb, 0.9 * sc.tfb, t));
        if (!sc.strikes && t > 0 && x < 0) { const since = t - sc.tfb * Math.pow(-x, -1.5); if (since > 0) bright *= Math.exp(-since / (0.12 * sc.tfb)); }
        if (t > 0 && x < 0) H = Math.min(H, 0.1 * q.r + Rstar * 0.2);
        if (q.state) {
          const set = 1 - Math.exp(-q.since * 2);
          H = mix(H, (sc.Rc > 1000 ? 0.035 : 0.14) * q.r, set); cool = mix(0.0, 0.3, ease(0, 2.5, q.since));
          bright *= (0.6 + 1.5 * Math.exp(-q.since * 5)) * Math.exp(-q.since * 0.8) * (sc.Rc > 1000 ? 0.35 : 1);
        }
        // a stream drawn thinner than it looks, by a share of the view, so that a long one still shows
        const d = Math.hypot(rx - eye.x, eye.y, rz - eye.z);
        H = Math.max(H, d * cam.pxw * (q.state ? 3.5 : 2.4 + 4 * cooled * ease(3, 60, out)));
        colour(cool, g, rgb);
        lineAt(lineData, N, i, 0, rx - eye.x, -eye.y, rz - eye.z, H);
        lineAt(lineData, N, i, 1, rgb[0], rgb[1], rgb[2], bright);
        lineAt(lineData, N, i, 2, x + (q.state ? q.since * 0.02 : 0), q.state, q.state ? 1.6 : 0.7, 0);
      }
      lineTex.needsUpdate = true;
      return lenSum;
    }

    /* the body's own line: NB energies, held by the eye */
    function buildBody(t, eye) {
      for (let i = 0; i < NB; i++) {
        const x = (i / (NB - 1) * 2 - 1) * X;
        const q = sc.taken ? sc.star(t) : P.parcel(sc.path, sc.de, t > 0 ? x * sc.stretchK : 0, t);
        lineAt(bodyData, NB, i, 0, q.r * Math.cos(q.phi) - eye.x, -eye.y, -q.r * Math.sin(q.phi) - eye.z, 0);
      }
      bodyTex.needsUpdate = true;
    }

    /* the outline of the ellipsoid on the screen: v^T Q v = 1 (v in units of the glow's half size) */
    const rv = new T.Vector3(), uv = new T.Vector3(), halfV = new T.Vector3(), col = new T.Vector3();
    const J = [1, 0, 0, 1], pj = new T.Vector3();
    /* how the hole's bending shears a small thing at `at`: the glow about it must be sheared the same way */
    function shear(at, h, eye) {
      const d = pj.copy(at).sub(eye).length(), c = seen(at, eye);
      [rv, uv].forEach((axis, i) => { const o = seen(pj.copy(at).addScaledVector(axis, h), eye).sub(c); J[i] = o.dot(rv) * d / h; J[i + 2] = o.dot(uv) * d / h; });
    }
    function outline(cam, k, Q, half) {
      rv.setFromMatrixColumn(cam.matrixWorld, 0); uv.setFromMatrixColumn(cam.matrixWorld, 1);
      // the body is the unit ball under M: the stretch along uA, uB, uNn plus the length laid out along uAxis
      let a = 0, b = 0, c = 0;
      for (let j = 0; j < 3; j++) {
        col.set(0, 0, 0);
        for (const [axis, l] of [[uA.value, uL3.value.x], [uB.value, uL3.value.y], [uNn.value, uL3.value.z]]) col.addScaledVector(axis, axis.getComponent(j) * l * k);
        col.addScaledVector(half, uAxis.value.getComponent(j));
        const u = col.dot(rv), w = col.dot(uv), x = J[0] * u + J[1] * w, y = J[2] * u + J[3] * w; a += x * x; b += x * y; c += y * y;
      }
      const det = Math.max(a * c - b * b, 1e-12);
      Q.set(c / det, -b / det, a / det);
    }

    /* ---------- the camera that tells it: four shots and the ways between them ---------- */
    const vS = new T.Vector3(), vA = new T.Vector3(), vB = new T.Vector3();
    let probePts = [];
    function shots(s, t, aspect) {
      const R = sc.size, q = sc.star(t), me = at3(q.r, q.phi, vS);
      const out = Math.atan2(me.x, me.z);                                   // the yaw that puts the eye beyond the body from the hole
      if (sc.taken) {
        // near the body while it comes; then the eye stays behind and watches it go
        const hold = sc.star(sc.time(14)), h = at3(hold.r, hold.phi, vB);
        const near = { at: me.clone(), d: R * 6.5, yaw: out + 0.42, pitch: 0.14 };
        const far = { at: new T.Vector3(0, 0, 0).lerp(h, 0.25), d: 7.5, yaw: Math.atan2(h.x, h.z) + 0.5, pitch: 0.2 };
        if (s <= 14) return near;
        const w = ease(14, 30, s), d = Math.exp(mix(Math.log(near.d), Math.log(far.d), Math.pow(w, 1.3))), m = (d - near.d) / (far.d - near.d);
        near.at = at3(q.r, q.phi, vA).lerp(far.at, m);
        return { at: near.at, d, yaw: mixAngle(near.yaw, far.yaw, w), pitch: mix(near.pitch, far.pitch, w) };
      }
      const A = { at: me.clone(), d: R * mix(7.2, 6, ease(0, 9, s)), yaw: out - 0.5 + 0.1 * ease(0, 11, s), pitch: 0.13 };
      const Bs = { at: me.clone(), d: R * mix(8, 17, ease(16, 25, s)), yaw: out - mix(0.42, 0.62, ease(14, 25, s)), pitch: mix(0.16, 0.42, ease(14, 25, s)) };
      if (sc.share <= 0.002) { const w = ease(9, 15, s), far = ease(44, 66, s); return { at: me.clone(), d: Math.exp(mix(Math.log(A.d), Math.log(R * 12), w)) * mix(1, 6, far), yaw: mixAngle(A.yaw, Bs.yaw, w), pitch: mix(A.pitch, Bs.pitch, w) }; }
      /* the whole of the debris: the hole, the most bound gas, the middle and the fastest thrown out */
      probePts = [];
      for (const x of [-X, -1, -0.72, -0.45, -0.2, 0, 0.25, 0.55, 0.85, X]) { const g = gas(x, t); probePts.push(at3(g.r, g.phi)); }
      /* first the eye goes with the debris, then it draws back until the hole is in the picture too */
      const centre = probePts.reduce((a, p) => a.addScaledVector(p, 1 / probePts.length), new T.Vector3());
      probePts.push(centre.multiplyScalar(1 - ease(31.5, 37, s)));
      const C = { at: probePts.reduce((a, p) => a.addScaledVector(p, 1 / probePts.length), new T.Vector3()), d: 12 * R, yaw: 1.2, pitch: 0.86, fit: 1 };
      for (const q of probePts) C.d = Math.max(C.d, q.distanceTo(C.at) * 2.6);
      const RI = sc.strikes ? sc.RI : sc.Rc * 3, I = at3(RI, sc.turn + Math.PI, vA);
      const D = { at: I.clone().multiplyScalar(0.45), d: Math.max(28, RI * 3.1), yaw: 0.95 + 0.004 * (s - 50), pitch: 0.62 };
      const E = { at: new T.Vector3(), d: Math.max(28, sc.Rc * 4.2), yaw: 0.8 + 0.035 * (s - 58), pitch: mix(0.3, 0.2, ease(58, 66, s)) };
      let v = A;
      const go = (to, w, curveK) => {
        if (w <= 0) return;
        const k = curveK ? Math.pow(w, curveK) : w;
        /* the distance changes on a scale of ratios; the point aimed at moves in step with the distance, so that a zoom
           keeps one point of the screen still and nothing slides out of the frame */
        const d = Math.exp(mix(Math.log(v.d), Math.log(to.d), k)), m = Math.abs(to.d - v.d) > 0.2 * Math.min(to.d, v.d) ? (d - v.d) / (to.d - v.d) : k;
        v = { at: v.at.clone().lerp(to.at, m), d, yaw: mixAngle(v.yaw, to.yaw, w), pitch: mix(v.pitch, to.pitch, w), fit: mix(v.fit || 0, to.fit || 0, w) };
      };
      go(Bs, ease(9.5, 15, s));
      go(C, ease(21.5, 27, s));
      go(D, ease(42.5, 49.5, s));
      go(E, ease(55.5, 61, s));
      return v;
    }
    /* a shot that holds all the given points clear of the panel and the time line: worked out with the camera's own
       projection, in its own axes (dir: from the point aimed at to the eye) */
    const fr = new T.Vector3(), fu = new T.Vector3(), fq = new T.Vector3();
    function fit(cam, dir, pts, least) {
      fr.setFromMatrixColumn(cam.matrixWorld, 0); fu.setFromMatrixColumn(cam.matrixWorld, 1);
      const P0 = cam.projectionMatrix.elements, x0 = free.x0, x1 = free.x1, y0 = free.y0, y1 = free.y1;
      const at = new T.Vector3();
      for (const p of pts) at.addScaledVector(p, 1 / pts.length);
      let d = least;
      for (const p of pts) d = Math.max(d, p.distanceTo(at) * 4);
      for (let k = 0; k < 10; k++) {
        let a = Infinity, b = -Infinity, c = Infinity, e = -Infinity;
        for (const p of pts) { fq.copy(p).sub(at); const z = Math.max(d * 0.2, d - fq.dot(dir)), x = P0[0] * fq.dot(fr) / z - P0[8], y = P0[5] * fq.dot(fu) / z - P0[9]; a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); e = Math.max(e, y); }
        at.addScaledVector(fr, ((a + b) / 2 - (x0 + x1) / 2) / P0[0] * d).addScaledVector(fu, ((c + e) / 2 - (y0 + y1) / 2) / P0[5] * d);
        d = Math.max(least, d * Math.max((b - a) / (x1 - x0), (e - c) / (y1 - y0)));
      }
      return { at, d };
    }
    /* the part of the screen that neither the panel nor the time line covers, in the projection's units */
    const free = { x0: -0.9, x1: 0.9, y0: -0.6, y1: 0.75 };
    function measure() {
      const panel = document.getElementById("panel").getBoundingClientRect(), full = document.body.classList.contains("full"), bar = ui.box.getBoundingClientRect();
      let right = innerWidth, bottom = innerHeight;
      if (!full && panel.width && panel.left > innerWidth / 2) right = panel.left;
      if (bar.height) bottom = bar.top - 16;
      const top = innerHeight < 500 ? 48 : 70;
      free.x0 = -0.8; free.x1 = Math.max(-0.2, right / innerWidth * 2 - 1 - 0.16); free.y1 = 1 - top / innerHeight * 2 - 0.06; free.y0 = Math.min(free.y1 - 0.5, 1 - bottom / innerHeight * 2 + 0.04);
    }
    const mixAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

    /* ---------- the time line on screen ---------- */
    const ui = timeline();

    let lastRc = 0, state = null, measured = 0;
    S.frame = (dt, tWall, view, cam) => {
      if (st.run) {
        const end = Math.min(DUR(), st.until);
        st.s = Math.min(end, st.s + dt * st.rate);
        if (st.s >= end) { st.run = false; free_(); ui.playing(); ctx.refresh(true); }
      }
      const s = st.s;
      uT.value = s;
      const aspect = innerWidth / innerHeight;
      let shot, t = 0, me = null, q = null, probeNow = null;
      if (probe()) {
        probeNow = probeAt(s);
        me = at3(probeNow.r, probeNow.phi, vS);
        shot = st.camMode === "chase" ? { at: me.clone().multiplyScalar(0.55), d: Math.max(8, probeNow.r * 1.45), yaw: Math.atan2(me.x, me.z) + 0.55, pitch: 0.34 }
          : { at: new T.Vector3(), d: clamp(Math.max(st.r, path.last[1] < 40 ? path.last[1] : 0) * 2.6, 20, 46), yaw: 0.6 + s * 0.006, pitch: 0.62 };
      } else {
        t = sc.time(s);
        shot = shots(s, t, aspect);
        q = sc.star(t); me = at3(q.r, q.phi, vS);
      }
      /* the visitor's own turning and zooming sit on top of the director's choice: the lab works them out for a
         camera at distance 100 from the origin, and that direction and ratio are used here */
      view({ at: [0, 0, 0], dist: 100, yaw: shot.yaw, pitch: shot.pitch, fov: 46, min: 0.5, max: 100000 });
      /* the picture sits a little higher, so that the time line does not lie over what it is about */
      if (cam.view && ui.box.offsetHeight) cam.setViewOffset(cam.view.fullWidth, cam.view.fullHeight, cam.view.offsetX, cam.view.offsetY + Math.round(ui.box.offsetHeight * 0.4), cam.view.width, cam.view.height);
      cam.updateProjectionMatrix();
      const ratio = cam.position.length() / 100;
      const dir = tmpV.copy(cam.position).normalize();
      let aim = shot.at, range = shot.d * ratio;
      if (shot.fit > 0.001) {
        /* the wide shot is measured against the screen as it is; the visitor's zoom stays on top */
        cam.position.copy(dir).multiplyScalar(100); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
        if (!(measured++ % 10)) measure();
        const w = fit(cam, dir, probePts, 7 * sc.size), k = shot.fit, zoom = (window.LAB && window.LAB.S.zoomCur) || 1;
        aim = shot.at.clone().lerp(w.at, k * k);
        range = Math.exp(mix(Math.log(shot.d * ratio), Math.log(w.d * zoom), k));
      }
      cam.position.copy(aim).addScaledVector(dir, range);
      cam.lookAt(aim);
      // never inside: an eye held still needs to be outside the horizon
      if (cam.position.length() < 1.7) cam.position.setLength(1.7);
      cam.__d = cam.position.distanceTo(aim);
      cam.near = 0.01; cam.far = 4e9; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      const rot = cam.matrixWorldInverse.clone().setPosition(0, 0, 0);
      ctx.inv.value.multiplyMatrices(cam.projectionMatrix, rot).invert();

      const eye = cam.position, rc = eye.length();
      if (Math.abs(rc - lastRc) > 0.0015 * rc) {
        table = P.lensTable(rc, ROWS, COLS, table); lastRc = rc;
        rays.needsUpdate = escT.needsUpdate = true; lens.uAc.value = table.ac;
      }
      lens.uRc.value = rc; lens.uE.value.copy(eye).multiplyScalar(-1 / rc); lens.uCamH.value.copy(eye);
      const pxw = 2 * Math.tan(cam.fov * D2R / 2) / Math.max(1, innerHeight);
      const scale = window.LAB && window.LAB.cam && window.LAB.cam.H ? window.LAB.cam.H / innerHeight : 1;   // drawn pixels per CSS pixel
      for (const u of starU) u.uPx.value = Math.max(1, scale);
      shift.value.copy(eye);
      markU.uPxw.value = pxw;
      for (const u of streamU) u.uPxw.value = pxw;
      photon.visible = isco.visible = st.guides;
      plan.visible = st.guides || probe();
      trail.visible = probe();
      mark.visible = probe();

      const labels = [];
      /* a label is centred on its point: one near the side of the screen would be cut, so it is left out */
      const tag = (p, text) => { const at = eye.clone().add(seen(p, eye).multiplyScalar(10)); if (Math.abs(tmpV.copy(at).project(cam).x) < 1 - 210 / innerWidth) labels.push([at, 0, text]); };
      pin.visible = false;
      let torn = 0, len = 0, disc = 0, outer = 9, inner = 3, flareK = 0, sparkK = 0, bodyShown = false, starG = 1;

      if (probe()) {
        for (const m of [starMesh, planetMesh, corona, sparks, spot, ...streams]) m.visible = false;
        const f = P.slow(probeNow.r), light = st.what === "light";
        markU.uAt.value.copy(me).sub(eye);
        markU.uC.value.set(...(light ? [1.6, 1.4, 1.0] : [mix(1.5, 0.5, f), 1.3 * f * f, 1.0 * f * f * f]));
        const rows = path.rows, step = Math.max(1, Math.ceil(probeNow.n / 599)), pts = [];
        for (let i = 0; i < probeNow.n; i += step) pts.push([rows[i][1] * Math.cos(rows[i][2]), 0, -rows[i][1] * Math.sin(rows[i][2])]);
        pts.push([me.x, 0, me.z]);
        trail.set(pts, (k) => 0.15 + 0.85 * k * k);
        if (probeNow.r > 1.02) tag(me, light ? L("Tia sáng", "Light") : L("Đồng hồ (dấu chỉ)", "Clock (marker)"));
        disc = st.disc ? 1 : 0; outer = 7; inner = 3;
      } else {
        const R = sc.size, Tp = Math.sqrt(Math.max(sc.rp, 2) ** 3 / 0.5);
        const planet = sc.body === "planet";
        const dist = eye.distanceTo(me), pix = R / (dist * pxw);       // the body's radius in pixels
        /* the tide on the body: drawn out towards the hole (as 1/r^3), pressed flat at the closest point */
        const pull = sc.taken ? 0 : Math.min(1, (sc.rt / q.r) ** 3);
        const near = sc.taken ? 0 : Math.exp(-((t / (Tp * 1.3)) ** 2)) * Math.min(1, sc.beta / 1.6);
        const torn1 = sc.taken || sc.share < 0.002 ? 0 : ease(-Tp * 0.8, Tp * 5, t) * Math.min(1, sc.share * 1.3);
        const lam = 1 + 0.55 * Math.min(1.6, pull * (sc.gone ? sc.beta / 1.3 : 0.6));
        uL3.value.set(lam, 1 / Math.sqrt(lam) * (1 - 0.15 * near), 1 / Math.sqrt(lam) * (1 - 0.68 * near));
        // the long axis lags a little behind the line to the hole
        const lag = q.phi - (sc.taken ? 0 : 0.42 * ease(-Tp * 4, Tp, t));
        uA.value.set(Math.cos(lag), 0, -Math.sin(lag)); uB.value.set(Math.sin(lag), 0, Math.cos(lag));
        sc.stretchK = sc.gone || sc.taken ? 1 : sc.share;
        buildBody(t, eye);
        /* how long the body has become, against its own width: past a few times it is a stream */
        const a = bodyData, i1 = 0, i2 = (NB - 1) * 4, long = Math.hypot(a[i2] - a[i1], a[i2 + 1] - a[i1 + 1], a[i2 + 2] - a[i1 + 2]) / (2 * R);
        torn = torn1;
        /* once drawn out, the body's long axis is the line its own parcels make */
        if (!sc.taken && long > 0.05) {
          let turn = Math.atan2(-(a[i2 + 2] - a[i1 + 2]), a[i2] - a[i1]) - lag;
          turn -= Math.PI * Math.round(turn / Math.PI);
          const ax = lag + turn * ease(0.05, 1.2, long);
          uA.value.set(Math.cos(ax), 0, -Math.sin(ax)); uB.value.set(Math.sin(ax), 0, Math.cos(ax));
        }
        // the body's points take their energies in order along that same axis
        uAxis.value.copy(uA.value).multiplyScalar(uA.value.x * (a[i2] - a[i1]) + uA.value.z * (a[i2 + 2] - a[i1 + 2]) < 0 ? -1 : 1);
        const left = sc.gone ? 1 : Math.cbrt(1 - sc.share);
        let alpha = sc.gone ? 1 - ease(1.6, 3.8, long) : 1;
        // a core that survives draws itself together again after the closest point
        if (!sc.gone && t > Tp * 1.5) { const back2 = ease(Tp * 1.5, Tp * 8, t); uL3.value.lerp(tmpV.set(1, 1, 1), back2); sc.stretchK = sc.share * (1 - back2); buildBody(t, eye); torn = torn1 * (1 - back2 * 0.8); }
        const bodyR = R * (sc.gone ? 1 : mix(1, left, ease(-Tp, Tp * 4, t)));
        let g = 1;
        if (sc.taken) {
          g = clamp(1 - Math.sqrt(1 / q.r) * (q.r < 2.5 ? ease(2.5, 1.2, q.r) : 0), 0.0, 1);
          // seen from far: fainter and redder as the light has ever more to climb
          g = q.r > 2.5 ? 1 : Math.max(0, mix(1 - Math.sqrt(1 / q.r), 1, ease(1.0, 2.5, q.r)));
        }
        starG = g;
        const meshOn = alpha > 0.01 && (!sc.taken || g > 0.02);
        const mesh = planet ? planetMesh : starMesh, other = planet ? starMesh : planetMesh;
        other.visible = false; mesh.visible = meshOn && pix > 0.6; bodyShown = meshOn;
        const mu = mesh.material.uniforms;
        mesh.material.depthWrite = alpha > 0.95 && torn < 0.5;
        mu.uR.value = bodyR; mu.uTorn.value = torn; mu.uAlpha.value = alpha; mu.uG.value = Math.pow(g, 1.5);
        if (!planet) starMatU.uFine.value = ease(6, 60, pix);
        if (planet) planetU.uSun.value.copy(eye).sub(me).normalize().add(tmpV.set(0.5, 0.45, -0.3)).normalize();
        /* the glow about the whole star; round a star too small to see, a point of light */
        const L3 = uL3.value, longest = Math.max(L3.x, L3.y, L3.z), glowR = Math.max(bodyR * longest * 1.9, long * R * 1.5, bodyR * 2.6, dist * pxw * 9);
        corona.visible = meshOn && !planet;
        coronaU.uAt.value.copy(me).sub(eye); coronaU.uS.value = glowR;
        const e0 = (NB - 1) * 4;
        halfV.set(bodyData[e0] - bodyData[0], 0, bodyData[e0 + 2] - bodyData[2]).multiplyScalar(0.5 / glowR);
        rv.setFromMatrixColumn(cam.matrixWorld, 0); uv.setFromMatrixColumn(cam.matrixWorld, 1);
        shear(me, Math.max(bodyR, dist * 1e-4), eye);
        outline(cam, bodyR / glowR, coronaU.uQ.value, halfV);
        coronaU.uK.value = (1 - ease(0.15, 0.8, torn)) * alpha * Math.pow(g, 1.5) * (sc.taken && g < 1 ? 0.8 : 1);
        const gc = sc.taken ? [1.3, 0.66 * g, 0.24 * g * g] : [1.3, 0.66, 0.24];
        coronaU.uC.value.set(...gc);
        mark.visible = !!(sc.taken && pix < 2 && g > 0.02) || (planet && pix < 1.5 && meshOn);
        if (mark.visible) { markU.uAt.value.copy(me).sub(eye); markU.uC.value.set(1.6 * g, 0.95 * g * g, 0.55 * g * g * g); }

        /* the stream */
        const streamOn = !sc.taken && sc.share > 0.002 && t > -Tp;
        for (const m of streams) m.visible = streamOn;
        streams[1].visible = streamOn && !low;
        if (streamOn) {
          const e = cam.matrixWorld.elements;
          len = buildLine(t, s, eye, { pxw, fx: -e[8], fy: -e[9], fz: -e[10] });
          const grow = sc.gone ? ease(1.3, 3.4, long) : ease(1.5, 6, long) * 0.8;
          for (const u of streamU) { u.uGain.value = (0.85 + 0.7 * ease(100, 900, dist)) * grow * (planet ? 1 - 0.55 * ease(0.9, 1.3, t / sc.tfb) : 1); u.uSpread.value = 0.3 + 0.55 * ease(3, 30, long); }
        }
        /* the gas that has struck itself settles into a small hot disc */
        if (!sc.taken && sc.share > 0.002) {
          const rate = P.fallbackRate(t, sc.tfb, sc.share), peak = P.fallbackRate(sc.tfb * 1.25, sc.tfb, sc.share) || 1;
          const grown = ease(1.02, 1.55, t / sc.tfb);
          disc = grown * Math.pow(clamp(rate / peak, 0, 1), 0.3) * Math.min(1, sc.share * 1.5) * (planet ? 0.3 : 1);   // a planet holds little gas: a faint disc (by eye)
          outer = mix(Math.max(sc.Rc * 2.6, sc.strikes ? sc.RI * 0.8 : sc.Rc), sc.Rc, ease(1.1, 2.0, t / sc.tfb));
          inner = sc.Rc > 1000 ? sc.Rc * 0.12 : 3;
          flareK = ease(1.0, 1.25, t / sc.tfb) * Math.pow(clamp(rate / peak, 0, 1), 0.45) * sc.share * (planet ? 0.15 : 1);
          if (sc.strikes) {
            sparkK = ease(0, sc.tfb * 0.02, t - sc.tfb - sc.tI) * clamp(rate / peak, 0, 1) * 1.4;
            const I = at3(sc.RI, sc.turn + Math.PI, vA);
            sparkU.uAt.value.copy(I).sub(eye);
            sparkU.uF.value.set(Math.cos(sc.turn + Math.PI), 0, -Math.sin(sc.turn + Math.PI));
            sparkU.uG3.value.set(-Math.sin(sc.turn + Math.PI), 0, -Math.cos(sc.turn + Math.PI));
            sparkU.uLen.value = Math.max(1.0, sc.RI * 0.16); sparkU.uK.value = sparkK * 1.6;
            spotU.uAt.value.copy(I).sub(eye); spotU.uS.value = Math.min(Math.max(2.5, sc.RI * 0.22), spotU.uAt.value.length() * 0.09);   // seen from close by it must not fill the view
          }
        }
        sparks.visible = spot.visible = sparkK > 0.01;
      spotU.uK.value = sparkK * (0.85 + 0.15 * Math.sin(s * 5.3) * Math.sin(s * 2.1));
        /* labels: what one would otherwise not find */
        const holePx = 2.6 / (rc * pxw);
        if (holePx < 7 && !sc.taken && !(sc.tfb && t > sc.tfb * 0.9)) {
          tag(new T.Vector3(0, 0, 0), L("Hố đen (chỉ là một điểm)", "Black hole (just a point)"));
          pin.visible = true; pinU.uAt.value.copy(eye).multiplyScalar(-1); pinU.uPxw.value = pxw;
        }
        if (bodyShown && pix < 14 && !planet && !sc.taken && !sc.gone && t > 0) tag(me, L("Lõi còn lại", "Core left"));
        else if (bodyShown && pix < 9 && (sc.taken || t < Tp * 4)) tag(me, planet ? L("Hành tinh", "Planet") : L("Ngôi sao", "Star"));
        if (sparkK > 0.2) tag(at3(sc.RI, sc.turn + Math.PI), L("Dải khí đâm vào nhau", "The stream strikes itself"));
      }
      flare.visible = flareK > 0.01;
      flareU.uAt.value.copy(eye).multiplyScalar(-1); flareU.uS.value = Math.max(sc.Rc * 7, rc * 0.05); flareU.uK.value = 0.5 * flareK;
      bu.uDisc.value = disc; bu.uOut.value = outer; bu.uIn.value = inner;
      S.labels = labels;
      state = { s, t, shot, seconds: probe() ? probeNow.tau * sc.Ts : t * sc.Ts, probe: probeNow, star: q, me: me.clone(), dist: cam.__d, fov: cam.fov, pxw, len, torn, disc, spark: sparkK, g: starG, rc };
      ui.tick();
    };

    /* where the eye sees a point (the same bending as in the shaders, for labels) */
    const nv = new T.Vector3(), tv = new T.Vector3(), ev = new T.Vector3();
    function seen(p, eye) {
      nv.copy(p).sub(eye); const d = nv.length(); nv.divideScalar(d || 1);
      const rc = eye.length(), r = p.length(); ev.copy(eye).multiplyScalar(-1 / rc);
      const c = nv.dot(ev); tv.copy(nv).addScaledVector(ev, -c); if (tv.length() < 1e-6) tv.set(0, 1, 0); tv.normalize();
      if (r < 1e-3) return ev.clone();
      const dphi = Math.acos(clamp(-p.dot(ev) / r, -1, 1));
      const w = ease(0.02, 0.12, d / rc) * ease(0.02, 0.09, dphi), a0 = Math.acos(clamp(c, -1, 1));
      const a = w > 0 ? mix(a0, P.lensFind(table, Math.max(r, 1.03), dphi), w) : a0;
      return ev.clone().multiplyScalar(Math.cos(a)).addScaledVector(tv, Math.sin(a));
    }

    /* ---------- words and numbers ---------- */
    const dur = (s, n) => {
      const a = Math.abs(s);
      if (a < 0.0005) return L("0 giây", "0 s");
      const k = a < 0.001 ? [a * 1e6, 0, "µs", "µs"] : a < 1 ? [a * 1000, 1, "mili giây", "ms"] : a < 120 ? [a, 0, "giây", "s"] : a < 7200 ? [a / 60, 0, "phút", "min"] : a < 172800 ? [a / 3600, 1, "giờ", "h"] : a < 86400 * 700 ? [a / 86400, a < 86400 * 20 ? 1 : 0, "ngày", "days"] : [a / P.YEAR, 1, "năm", "years"];
      return L(n(k[0], k[1]) + " " + k[2], n(k[0], k[1]) + " " + k[3]);
    };
    const km = (m, n) => (m >= 1.4959787e11 * 0.7 ? L(n(m / 1.4959787e11, m < 1.5e12 ? 1 : 0) + " AU", n(m / 1.4959787e11, m < 1.5e12 ? 1 : 0) + " AU") : m >= 1e9 ? L(n(m / 1e9, 1) + " triệu km", n(m / 1e9, 1) + " M km") : L(n(m / 1000, 0) + " km", n(m / 1000, 0) + " km"));
    const big3 = (v, n) => (v >= 100 ? n(v, 0) : v >= 1 ? n(v, 2) : v >= 0.01 ? n(v, 3) : v.toExponential(1));
    function phase() {
      if (probe()) return null;
      let id = sc.marks[0][0];
      for (const [k, at] of sc.marks) if (st.s >= at - 0.05) id = k;
      return id;
    }
    const BIG = {
      approach: L("Đang tới gần hố đen", "Coming towards the black hole"), rt: L("Thủy triều bắt đầu thắng", "The tide is winning"), closest: L("Điểm gần nhất: bị kéo dài và ép dẹt", "Closest: drawn out and pressed flat"),
      stream: L("Ngôi sao đã thành một dải khí", "The star has become a stream"), deep: L("Lao thẳng vào, không bị xé", "Plunging in, untorn"),
      half: L("Một nửa văng đi, một nửa sẽ quay lại", "Half flies off, half will return"), back: L("Khí đầu tiên đã quay về", "The first gas is back"), strike: L("Dải khí đâm vào chính nó", "The stream strikes itself"),
      disc: L("Đĩa khí nóng đang hình thành", "A small hot disc is forming"), fade: L("Ánh loé tắt dần", "The flare is fading"), pass: L("Thoát nguyên vẹn", "It gets away whole"), edge: L("Sát mép chân trời", "At the edge of the horizon"),
      red: L("Ánh sáng đỏ dần, chậm dần", "Its light reddens and slows"), gone: L("Đã tắt: bị nuốt trọn", "Gone: swallowed whole"),
    };
    S.read = (n) => {
      const thing = sc.body === "planet" ? L("hành tinh", "planet") : L("ngôi sao", "star");
      const Rs = km(sc.Rs, n);
      if (probe()) {
        const p = state && state.probe ? state.probe : { r: st.r, tau: 0, t: 0 }, f = P.slow(p.r), light = st.what === "light";
        const e = { in: L("Sẽ rơi vào hố đen", "It will fall in"), out: L("Sẽ thoát ra ngoài", "It will get away"), orbit: L("Sẽ bay quanh hố đen", "It will stay in orbit") }[st.end];
        const own = dur(p.tau * sc.Ts, n), far = dur(p.t * sc.Ts, n);
        return {
          big: p.r <= 1.03 ? (st.far ? L("Người đứng xa thấy nó mờ dần ở mép", "Far off, it is seen fading at the edge") : L("Đã qua chân trời sự kiện", "Past the event horizon")) : e,
          why: L("Đường bay tính đúng theo không-thời gian Schwarzschild. Vật thử vẽ thành một đốm sáng: ở đúng tỉ lệ nó quá nhỏ để thấy.", "The path is the exact Schwarzschild one. The probe is drawn as a spot: at true scale it is far too small to see."),
          lines: [
            ["Rₛ = 2GM / c²", Rs], ["r", n(p.r, 2) + " Rₛ"],
            [light ? L("Với người ở xa", "Far away") : L("Đồng hồ rơi", "Falling clock"), light ? far : own],
            [light ? L("Đồng hồ √(1 − Rₛ/r)", "Clock √(1 − Rₛ/r)") : L("Người đứng xa", "Far observer"), light ? "× " + n(f, 3) : far],
            [light ? L("Vành ánh sáng", "Photon circle") : L("Đồng hồ chạy × √(1 − Rₛ/r)", "Clock rate × √(1 − Rₛ/r)"), light ? "1,5 Rₛ".replace(",", ctx.lang() === "vi" ? "," : ".") : "× " + n(f, 3)],
          ],
        };
      }
      const id = phase();
      let why;
      if (sc.taken) why = L(`Chân trời của nó rộng tới mức thủy triều ở đó yếu: ${thing.vi} đi qua nguyên vẹn (thủy triều chỉ xé ở ${big3(sc.rt, n)} Rₛ, bên trong hố). Người ở xa chỉ thấy nó đỏ dần rồi tắt.`, `Its horizon is so wide that the tide there is weak: the ${thing.en} goes in whole (it would tear only at ${big3(sc.rt, n)} Rₛ, inside). From afar it only reddens and fades.`);
      else if (sc.hole === "stellar") why = L(`Hố đen chỉ rộng ${n(sc.Rs * 2 / 1000, 0)} km; ${thing.vi} rộng gấp ${n(Math.round(sc.size / 100) * 100, 0)} lần Rₛ. Đúng tỉ lệ thì hố chỉ là một điểm. Trường hợp này công thức chỉ là ước lượng thô.`, `The hole is only ${n(sc.Rs * 2 / 1000, 0)} km wide; the ${thing.en} is ${n(Math.round(sc.size / 100) * 100, 0)} times as wide as Rₛ. To scale the hole is a point. Here the formulas are only rough.`);
      else if (sc.share <= 0.002) why = L(`Đi chưa đủ sâu (β = ${n(sc.beta, 1)}): thủy triều chỉ làm méo ${thing.vi}, chưa xé được.`, `Not deep enough (β = ${n(sc.beta, 1)}): the tide only bends the ${thing.en} out of shape.`);
      else if (!sc.gone) why = L(`Chỉ lớp ngoài bị xé (${n(sc.share * 100, 0)} % khối lượng), lõi bay tiếp. Theo mô phỏng của Guillochon và Ramirez-Ruiz (2013).`, `Only the outer layers come off (${n(sc.share * 100, 0)} % of the mass); the core flies on. After the simulations of Guillochon and Ramirez-Ruiz (2013).`);
      else why = L(`Bên trong ${big3(sc.rt, n)} Rₛ, lực thủy triều mạnh hơn trọng lực giữ ${thing.vi}. Kích thước đúng tỉ lệ; màu và độ sáng chọn cho dễ nhìn.`, `Inside ${big3(sc.rt, n)} Rₛ the tide beats the ${thing.en}'s own gravity. Sizes are to scale; colours and brightness are chosen.`);
      const lines = [
        ["Rₛ = 2GM / c²", Rs],
        [L("Bán kính thủy triều", "Tidal radius"), big3(sc.rt, n) + " Rₛ"],
        [L("Gần nhất", "Closest"), sc.taken ? L("không có", "none") : big3(sc.rp, n) + " Rₛ"],
        [sc.body === "planet" ? L("Bán kính hành tinh", "Planet radius") : L("Bán kính sao", "Star radius"), (sc.size < 0.01 ? sc.size.toExponential(1) : big3(sc.size, n)) + " Rₛ"],
      ];
      if (!sc.taken && sc.share > 0.002) {
        lines.push([L("Khí đầu tiên quay về sau", "First gas back after"), dur(sc.tfb * sc.Ts, n)]);
        lines.push([L("Văng ra nhanh nhất", "Fastest thrown out"), n(sc.vinf / 1000, 0) + " km/s"]);
        lines.push([L("Quỹ đạo xoay mỗi vòng", "Orbit turns each time by"), n(sc.turn / D2R, sc.turn < 0.02 ? 3 : 0) + "°"]);
      }
      let big = BIG[id];
      if (sc.body === "planet" && id === "stream") big = L("Hành tinh đã thành một dải đá nóng chảy", "The planet has become a stream of molten rock");
      if (sc.share <= 0.002 && id === "closest" && !sc.taken) big = L("Gần nhất: chỉ bị làm méo", "Closest: only bent out of shape");
      return { big, why, lines };
    };

    /* ---------- controls ---------- */
    const redo = (f) => (v) => { f(v); setUp(false); ui.playing(); };
    const PRESET = {
      tear: () => Object.assign(st, { what: "star", beta: 2, hole: st.hole === "m87" ? "sgr" : st.hole }),
      fall: () => Object.assign(st, { what: "clock", r: 8, v: 0, a: 90 }),
      circle: () => Object.assign(st, { what: "clock", r: 6, v: Math.round(P.circV(6) * 1000) / 1000, a: 90, far: false }),
      rose: () => Object.assign(st, { what: "clock", r: 12, v: 0.165, a: 90, far: false }),
    };
    S.controls = () => {
      const list = [
        { type: "seg", label: L("Hố đen", "Black hole"), get: () => st.hole, set: redo((v) => { st.hole = v; }), options: Object.entries(HOLES).map(([k, v]) => [k, v[1]]) },
        {
          type: "seg", label: L("Ném", "Throw"), get: () => st.what,
          set: redo((v) => { st.what = v; if (BODIES[v]) st.beta = BODIES[v].beta; else { st.r = 8; st.v = v === "light" ? 0.95 : 0.27; st.a = v === "light" ? 98 : 90; } }),
          options: [["star", L("Ngôi sao", "Star")], ["planet", L("Hành tinh", "Planet")], ["clock", L("Đồng hồ", "Clock")], ["light", L("Tia sáng", "Light")]],
        },
        { type: "seg", label: L("Thử nhanh", "Try"), get: () => "", set: redo((v) => PRESET[v]()), options: [["tear", L("Xé sao", "Tear a star")], ["fall", L("Rơi thẳng", "Straight in")], ["circle", L("Vòng tròn", "Circle")], ["rose", L("Hoa thị", "Rosette")]] },
      ];
      if (!probe()) list.push({ type: "range", label: L("Lao sâu (β)", "Depth (β)"), min: 0.5, max: 3.5, step: 0.05, get: () => st.beta, set: redo((v) => { st.beta = v; }), fmt: (v, n) => n(st.beta, 2) });
      else list.push(
        { type: "seg", label: L("Góc máy", "Camera"), get: () => st.camMode, set: (v) => { st.camMode = v; }, options: [["overview", L("Toàn cảnh", "Overview")], ["chase", L("Theo sát", "Follow")]] },
        { type: "range", label: L("Thả từ", "Start at"), min: 1.8, max: 16, step: 0.1, get: () => st.r, set: redo((v) => { st.r = v; }), fmt: (v, n) => n(st.r, 1) + " Rₛ" },
        { type: "range", label: L("Tốc độ ném", "Speed"), min: 0, max: 0.95, step: 0.005, off: st.what === "light", get: () => (st.what === "light" ? 0.95 : st.v), set: redo((v) => { st.v = v; }), fmt: (v, n) => (st.what === "light" ? "c" : n(st.v, 2) + " c") },
        { type: "range", label: L("Hướng ném", "Direction"), min: 0, max: 180, step: 1, get: () => st.a, set: redo((v) => { st.a = v; }), fmt: () => st.a + "°" },
        { type: "seg", label: L("Tính giờ theo", "Watch by"), get: () => (st.far ? "far" : "own"), set: redo((v) => { st.far = v === "far"; }), options: [["own", L("Đồng hồ rơi", "Falling clock")], ["far", L("Người đứng xa", "Far observer")]] },
        { type: "check", label: L("Đĩa khí nóng", "Hot gas disc"), get: () => st.disc, set: (v) => { st.disc = v; } },
      );
      list.push(
        { type: "check", label: L("Đường quỹ đạo", "Orbit guides"), get: () => st.guides, set: (v) => { st.guides = v; } },
        { type: "btn", main: true, label: probe() ? L("Ném lại", "Throw again") : L("Xem lại từ đầu", "Play from the start"), act: () => { free_(); st.s = 0; st.run = true; ui.playing(); ctx.sound.whoosh(); } },
        ctx.storyButton("hole"),
      );
      return list;
    };

    /* each chapter of the story plays its own stretch of the film, slowly enough to be spoken over */
    const CHAPTER = { arrive: ["sgr", "approach", 0, "rt", -3], tear: ["sgr", "rt", -3, "stream", 4], return: ["sgr", "half", -3, "strike", 2], disc: ["sgr", "disc", -4, "fade", 0], swallow: ["m87", "approach", 0, "gone", 0] };
    S.onChapter = (ch) => {
      if (!ch) return;
      const c = CHAPTER[ch.do];
      if (c) {
        const [hole, from, d0, end, d1] = c;
        if (st.hole !== hole || st.what !== "star" || st.beta !== BODIES.star.beta) Object.assign(st, { hole, what: "star", beta: BODIES.star.beta });
        setUp(false);
        const at = (id) => (sc.marks.find((k) => k[0] === id) || [0, 0])[1];
        st.s = Math.max(0, at(from) + d0); st.until = at(end) + d1; st.rate = clamp((st.until - st.s) / 38, 0.2, 1); st.run = !reduced; ui.playing();
      } else if (ch.do === "clock") { Object.assign(st, { hole: "sgr", what: "clock", r: 8, v: 0, a: 90, far: true }); setUp(false); ui.playing(); }
      ctx.refresh();
    };

    /* ---------- the time line: play, pause, drag, named moments, the fall-back curve and a scale ---------- */
    function timeline() {
      const box = document.createElement("div");
      box.id = "tide-bar"; box.hidden = true;
      box.innerHTML = '<div class="tb-top"><button type="button" class="tb-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button>' +
        '<div class="tb-now"><b></b><span></span></div><canvas class="tb-curve" width="264" height="92" role="img"></canvas><button type="button" class="tb-src" aria-expanded="false">i</button></div>' +
        '<input class="tb-seek" type="range" min="0" max="1000" step="1"><div class="tb-marks" role="group"></div><div class="tb-scale"><i></i><span></span></div>';
      const css = document.createElement("style");
      css.textContent = `
#tide-bar{position:fixed;z-index:4;left:12px;bottom:8px;display:flex;flex-direction:column;gap:2px;padding:8px 10px 6px;border-radius:14px;background:rgba(7,9,15,.62);border:1px solid rgba(240,226,190,.14);color:#efe9da;font:500 13px/1.3 "Be Vietnam Pro",system-ui,sans-serif;transition:opacity .4s}
#tide-bar[hidden]{display:none}
body.idle #tide-bar{opacity:0;pointer-events:none}
#tide-bar .tb-top{display:flex;align-items:center;gap:10px;min-height:46px}
#tide-bar button{min-height:44px;border:0;border-radius:10px;background:rgba(255,255,255,.07);color:inherit;font:inherit;cursor:pointer;padding:0 10px;white-space:nowrap}
#tide-bar .tb-play{width:46px;flex:none;padding:0;display:grid;place-items:center}
#tide-bar .tb-play svg{width:20px;height:20px;fill:#efe9da}
#tide-bar button:focus-visible,#tide-bar input:focus-visible{outline:2px solid #e6c06a;outline-offset:2px}
#tide-bar .tb-now{flex:1;min-width:0;display:flex;flex-direction:column}
#tide-bar .tb-now b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tide-bar .tb-now span{color:#bdb6a4;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tide-bar .tb-curve{width:132px;height:46px;flex:none}
#tide-bar .tb-src{width:44px;flex:none;padding:0;font:italic 600 17px/1 Georgia,serif;color:#bdb6a4}
#tide-src{position:fixed;z-index:30;left:50%;top:50%;transform:translate(-50%,-50%);width:min(640px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;box-sizing:border-box;padding:16px 18px;border-radius:16px;background:rgba(10,12,19,.97);border:1px solid rgba(240,226,190,.2);color:#efe9da;font:400 14px/1.45 "Be Vietnam Pro",system-ui,sans-serif}
#tide-src[hidden]{display:none}
#tide-src h2{margin:0 0 10px;font-size:17px}
#tide-src button{position:sticky;float:right;top:0;width:44px;height:44px;border:0;border-radius:10px;background:#262a36;color:inherit;font-size:22px;cursor:pointer}
#tide-src dl{margin:0}
#tide-src dt{font-weight:600;color:#ffe7b0;margin-top:10px;overflow-wrap:anywhere}
#tide-src dd{margin:2px 0 0}
#tide-bar .tb-seek{width:100%;height:44px;margin:-6px 0;accent-color:#e6c06a;touch-action:none;background:transparent;cursor:pointer}
#tide-bar .tb-marks{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}
#tide-bar .tb-marks button{flex:1 0 auto;font-size:12px;padding:0 8px}
#tide-bar .tb-marks button[aria-current="step"]{background:rgba(230,192,106,.24);color:#ffe7b0}
#tide-bar .tb-scale{position:absolute;right:6px;bottom:calc(100% + 6px);display:flex;align-items:center;gap:8px;font-size:12px;color:#d8d2c0;text-shadow:0 1px 2px #000;white-space:nowrap;pointer-events:none}
#tide-bar .tb-scale i{display:block;height:5px;border:1px solid #d8d2c0;border-top:0}
@media (max-height:500px){#tide-bar{display:flex;flex-direction:row;flex-wrap:wrap;column-gap:8px;padding:2px 8px 4px;bottom:4px}#tide-bar[hidden]{display:none}#tide-bar .tb-curve{display:none}#tide-bar .tb-top{min-height:44px;flex:1 1 220px}#tide-bar .tb-seek{margin:0;flex:1 1 140px;width:auto;align-self:center}#tide-bar .tb-marks{flex:1 0 100%;min-width:0}}
@media (max-width:520px){#tide-bar{left:6px;padding:4px 6px}#tide-bar .tb-curve{width:96px}#tide-bar .tb-now span{font-size:12px}}
`;
      document.head.appendChild(css); document.body.appendChild(box);
      const sheet = document.createElement("div"); sheet.id = "tide-src"; sheet.hidden = true; sheet.setAttribute("role", "dialog");
      document.body.appendChild(sheet);
      const srcBtn = box.querySelector(".tb-src");
      const openSources = (on) => {
        if (on) {
          const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", ctx.say(L("Đóng", "Close"))); x.onclick = () => openSources(false);
          const h = document.createElement("h2"); h.textContent = ctx.say(L("Nguồn", "Sources"));
          const list = document.createElement("dl");
          for (const [who, what] of SOURCES) { const a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = typeof who === "string" ? who : ctx.say(who); b.textContent = ctx.say(what); list.append(a, b); }
          sheet.replaceChildren(x, h, list); sheet.setAttribute("aria-label", h.textContent); sheet.hidden = false; x.focus();
        } else if (!sheet.hidden) { sheet.hidden = true; srcBtn.focus(); }
        srcBtn.setAttribute("aria-expanded", String(!sheet.hidden));
      };
      srcBtn.onclick = () => openSources(sheet.hidden);
      sheet.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); openSources(false); } });
      const play = box.querySelector(".tb-play"), path2 = play.querySelector("path"), name = box.querySelector(".tb-now b"), clock = box.querySelector(".tb-now span"),
        seek = box.querySelector(".tb-seek"), list = box.querySelector(".tb-marks"), cv = box.querySelector(".tb-curve"), bar = box.querySelector(".tb-scale i"), barText = box.querySelector(".tb-scale span");
      const say = (o) => ctx.say(o), put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
      const num = (v, d) => v.toLocaleString(ctx.lang() === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: 0 });
      let lang = "", lastPhase = "", lastPlay = null, frames = 0, curveKey = "";
      const api = {
        box,
        closeSources: () => openSources(false),
        playing() {
          if (lastPlay === st.run) return; lastPlay = st.run;
          path2.setAttribute("d", st.run ? "M7 5h3.5v14H7zM13.500 5H17v14h-3.500z" : "M8 5l11 7-11 7z");
          play.setAttribute("aria-label", say(st.run ? L("Tạm dừng", "Pause") : L("Chạy", "Play")));
        },
        marks() {
          lang = ctx.lang(); lastPhase = ""; lastPlay = null; curveKey = "";
          seek.setAttribute("aria-label", say(L("Dòng thời gian", "Time line")));
          srcBtn.setAttribute("aria-label", say(L("Nguồn và cách vẽ", "Sources and how it is drawn")));
          if (!sheet.hidden) openSources(true);
          list.setAttribute("aria-label", say(L("Những thời khắc", "Moments")));
          const marks = probe() ? [] : sc.marks;
          list.replaceChildren(...marks.map(([id, at, label]) => {
            const b = document.createElement("button"); b.type = "button"; b.textContent = say(label); b.dataset.mark = id;
            b.onclick = () => { free_(); st.s = at; st.run = false; api.playing(); ctx.refresh(true); };
            return b;
          }));
          list.hidden = !marks.length; cv.hidden = probe() || sc.taken || sc.share <= 0.002;
          api.playing();
        },
        place() {
          const panel = document.getElementById("panel").getBoundingClientRect(), tall = innerHeight > innerWidth;
          const cap = document.getElementById("narration");
          let right = 12, bottom = innerHeight <= 500 ? 4 : 8;
          if (!document.body.classList.contains("full")) {
            if (tall) bottom = innerHeight - panel.top + 6;
            else if (panel.width && panel.left > innerWidth / 2) right = innerWidth - panel.left + 10;
          }
          if (!cap.hidden) { const c = cap.getBoundingClientRect(); if (c.height) bottom = Math.max(bottom, innerHeight - c.top + 4); }
          const w = Math.min(900, innerWidth - right - 12);
          box.style.width = w + "px"; box.style.bottom = bottom + "px";
          box.style.left = Math.max(innerWidth <= 520 ? 6 : 12, (innerWidth - right - w) / 2) + "px";
        },
        tick() {
          if (ctx.lang() !== lang) api.marks();
          if (frames++ % 6 === 0) api.place();
          api.playing();
          if (!state) return;
          const d = DUR(), pos = String(Math.round(st.s / d * 1000));
          if (seek.value !== pos) seek.value = pos;
          const id = phase() || "";
          if (id !== lastPhase) {
            lastPhase = id;
            for (const b of list.children) { const on = b.dataset.mark === id; if (on) { b.setAttribute("aria-current", "step"); if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: b.offsetLeft - (list.clientWidth - b.offsetWidth) / 2 }); } else b.removeAttribute("aria-current"); }
            ctx.refresh(true);
          }
          const m = !probe() && sc.marks.find((k) => k[0] === id);
          put(name, probe() ? say(st.what === "light" ? L("Đường đi của tia sáng", "The path of the light") : L("Đường bay của đồng hồ", "The flight of the clock")) : say(m[2]));
          /* true time from the closest point, and how much faster than life it runs here */
          let text;
          if (probe()) {
            const sec = (st.far ? state.probe.t : state.probe.tau) * sc.Ts, rate = path.speed * sc.Ts;
            text = "t = " + say(dur(sec, num)) + " · " + pace(rate);
          } else {
            const h = 0.05, rate = (sc.time(st.s + h) - sc.time(st.s - h)) / (2 * h) * sc.Ts;
            const sign = state.seconds < -0.5 * Math.abs(rate) * 0.02 ? "−" : "+";
            text = (sc.taken ? say(L("người ở xa: ", "seen from afar: ")) : "") + "t = " + sign + say(dur(state.seconds, num)) + " · " + pace(rate);
          }
          put(clock, text);
          seek.setAttribute("aria-valuetext", name.textContent + ", " + text);
          if (frames % 4 === 1) { scale(); drawCurve(); }
        },
      };
      function pace(rate) {
        const v = Math.abs(rate);
        const r = v >= 1e6 ? num(v / 1e6, v < 1e7 ? 1 : 0) + say(L(" triệu", " million")) : v >= 100 ? num(Number(v.toPrecision(2))) : v >= 1 ? num(v, v < 10 ? 1 : 0) : num(v, 4);
        return say(v >= 1 ? L("tua ×", "time ×") : L("chậm ×", "slowed ×")) + (v >= 1 ? r : num(1 / v, 0));
      }
      /* a bar of a round length, as long as it looks at the distance the eye is aimed at */
      function scale() {
        const perPx = 2 * Math.tan(state.fov * D2R / 2) * state.dist / innerHeight, want = perPx * 110;
        const p = Math.pow(10, Math.floor(Math.log10(want))), r = want / p >= 5 ? 5 * p : want / p >= 2 ? 2 * p : p, m = r * sc.Rs;
        bar.style.width = (r / perPx).toFixed(0) + "px";
        put(barText, (r >= 1 ? num(r) : num(r, 6)) + " Rₛ = " + say(km(m, num)));
      }
      /* gas falling back against time, both on logarithmic scales, with the t^-5/3 (or t^-9/4) line it comes to follow */
      function drawCurve() {
        if (cv.hidden) return;
        const g = cv.getContext("2d"), w = cv.width, h = cv.height, t0 = Math.log(0.6), t1 = Math.log(12), peak = P.fallbackRate(sc.tfb * 1.2, sc.tfb, sc.share);
        const xOf = (k) => 6 + (Math.log(k) - t0) / (t1 - t0) * (w - 12), yOf = (v) => 26 + -Math.log10(Math.max(1e-3, v / peak)) / 2.1 * (h - 32);
        g.clearRect(0, 0, w, h);
        const slope = sc.share < 0.95 ? -9 / 4 : -5 / 3, k0 = 2.2, v0 = P.fallbackRate(sc.tfb * k0, sc.tfb, sc.share);
        g.setLineDash([5, 5]); g.strokeStyle = "rgba(230,192,106,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(xOf(1), yOf(v0 * (1 / k0) ** slope)); g.lineTo(xOf(12), yOf(v0 * (12 / k0) ** slope)); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "#efe9da"; g.lineWidth = 2.5; g.beginPath();
        for (let i = 0; i <= 80; i++) { const k = Math.exp(t0 + (t1 - t0) * i / 80), v = P.fallbackRate(sc.tfb * k, sc.tfb, sc.share); const x = xOf(k), y = v > 0 ? yOf(v) : h - 4; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
        g.stroke();
        const now = clamp(state.t / sc.tfb, 0.6, 12), v = P.fallbackRate(sc.tfb * now, sc.tfb, sc.share);
        g.fillStyle = state.t / sc.tfb < 0.6 ? "rgba(255,210,122,.5)" : "#ffd27a"; g.beginPath(); g.arc(xOf(now), v > 0 ? yOf(v) : h - 5, 6, 0, TAU); g.fill();
        g.font = '500 18px "Be Vietnam Pro", system-ui, sans-serif'; g.fillStyle = "#bdb6a4"; g.textAlign = "left"; g.fillText(say(L("khí rơi về", "fall-back")), 4, 16);
        g.textAlign = "right"; g.fillStyle = "#e6c06a"; g.fillText(sc.share < 0.95 ? "t⁻⁹ᐟ⁴" : "t⁻⁵ᐟ³", w - 4, 16);
        cv.setAttribute("aria-label", say(L("Lượng khí rơi trở lại theo thời gian", "Gas falling back against time")));
      }
      play.onclick = () => { ctx.sound.wake && ctx.sound.wake(); free_(); if (!st.run && st.s >= DUR() - 0.01) st.s = 0; st.run = !st.run; api.playing(); };
      seek.oninput = () => { free_(); st.s = seek.value / 1000 * DUR(); st.run = false; api.playing(); ctx.refresh(true); };
      return api;
    }

    S.onEnter = () => { ui.box.hidden = false; };
    S.onLeave = () => { ui.closeSources(); ui.box.hidden = true; };
    S.onKey = (code, down) => {
      if (!down) return;
      free_();
      if (code === "Space") { if (!st.run && st.s >= DUR() - 0.01) st.s = 0; st.run = !st.run; ui.playing(); }
      else if (code === "ArrowLeft" || code === "ArrowRight") { st.s = clamp(st.s + (code === "ArrowLeft" ? -1.5 : 1.5), 0, DUR()); st.run = false; ui.playing(); }
    };
    S.seek = (s) => { free_(); st.s = clamp(s, 0, DUR()); st.run = false; };
    S.go = () => { free_(); st.s = 0; st.run = true; };

    setUp(false);
    S.ready = Promise.all([
      mw.userData.ready, day.userData.ready, cloud.userData.ready,
      starField(turn, K.tier > 0).then((g) => { for (const p of skyStars) p.geometry = g; if (K.touch) K.touch(); }),
    ]);
    S.state = st;
    S.now = () => state;
    S.scenario = () => sc;
    return S;
  }

  window.LabTide = { build, scenario };
})();
