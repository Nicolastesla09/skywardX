/* SKY-182 chapter 3: the two made-up worlds. JourneyWormWorlds.Coast (sea, surf, cliffs, autumn forest at low Sun, then
   the dusk sea) and JourneyWormWorlds.Fire (heights and a stand-in for now). The ground is worm-ground.js.
   A world: new W(scene, Q); await build(); update(sLocal, t, time, ship, snap); visible; light(t).
   It sets the shared light of world.js (JourneyWorld.U), so the ship is lit by the same Sun. */
(function () {
  "use strict";
  const T = window.THREE, G = window.WormGround, W = window.JourneyWorld, U = W.U, END = W.END;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k, smooth = G.smooth, hash = G.hash;
  const DIR = "assets/journey/models/";

  /* ---------------- pictures made at load ---------------- */
  const tick = () => new Promise((r) => setTimeout(r, 0));
  function dataTex(d, w, h, aniso) {
    const t = new T.DataTexture(d, w, h, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso || 8; t.needsUpdate = true; return t;
  }
  /* value noise that repeats every p cells across a picture n wide */
  function per(n, seed) {
    return (x, y, p) => { const fx = x * p / n, fy = y * p / n, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (m, k) => hash((((m % p) + p) % p) + seed * 977, (((k % p) + p) % p) + seed * 131 + p); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); };
  }
  /* r broad, g fine, b ridged, a speckle */
  function noiseTexture() {
    const N = 256, d = new Uint8Array(N * N * 4), L = per(N, 3), M = per(N, 7), K = per(N, 11);
    const fbm = (f, x, y, p, n) => { let s = 0, a = 0.5, all = 0; for (let o = 0; o < n; o++) { s += f(x, y, p << o) * a; all += a; a *= 0.55; } return s / all; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, sharp = (v) => clamp((v - 0.5) * 1.7 + 0.5, 0, 1);
      d[k] = 255 * sharp(fbm(L, x, y, 4, 5)); d[k + 1] = 255 * sharp(fbm(M, x, y, 16, 4)); d[k + 2] = 255 * clamp(1 - Math.abs(fbm(K, x, y, 8, 4) - 0.5) * 5, 0, 1); d[k + 3] = 255 * hash(x + 911, y + 357);
    }
    return dataTex(d, N, N, 4);
  }
  /* slopes (r, g) of a choppy water surface made of many waves that all fit the picture; b: height */
  function waveTexture() {
    const N = 256, H = new Float32Array(N * N), waves = [];
    for (let i = 0; i < 70; i++) {
      const k = 2 + Math.floor(Math.pow(hash(i, 1), 1.6) * 30), a = 0.25 + (hash(i, 2) - 0.5) * 2.4;
      const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k); if (!kx && !ky) continue;
      waves.push([kx, ky, hash(i, 3) * 6.283, Math.pow(Math.hypot(kx, ky), -1.55)]);
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let h = 0; for (const [kx, ky, ph, a] of waves) { const s = Math.sin((kx * x + ky * y) * 6.283185 / N + ph); h += a * (1 - 2 * Math.pow(Math.abs(s * 0.5 - 0.5), 0.7)); }
      H[y * N + x] = h;
    }
    let top = 0; const DX = new Float32Array(N * N), DY = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const at = y * N + x; DX[at] = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]; DY[at] = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]; top += DX[at] * DX[at] + DY[at] * DY[at]; }
    const k = 0.5 / (2.2 * Math.sqrt(top / (N * N))), d = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { d[i * 4] = clamp(128 + DX[i] * k * 255, 0, 255); d[i * 4 + 1] = clamp(128 + DY[i] * k * 255, 0, 255); d[i * 4 + 2] = clamp(128 + H[i] * 140, 0, 255); d[i * 4 + 3] = 255; }
    return dataTex(d, N, N, 8);
  }
  /* nearest and second nearest of a repeating scatter of points, cells x cells */
  function cells(x, y, N, c, seed) {
    const fx = x * c / N, fy = y * c / N, i = Math.floor(fx), j = Math.floor(fy); let a = 9, b = 9, id = 0, dx = 0, dy = 0;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const ci = ((i + p) % c + c) % c, cj = ((j + q) % c + c) % c, px = i + p + hash(ci + seed, cj), py = j + q + hash(cj + seed * 3, ci);
      const d = Math.hypot(fx - px, fy - py); if (d < a) { b = a; a = d; id = ci * 131 + cj; dx = fx - px; dy = fy - py; } else if (d < b) b = d;
    }
    return [a, b, id, dx, dy];
  }
  /* r: lace of foam, g: its coarser holes, b: ragged clots */
  function foamTexture() {
    const N = 256, d = new Uint8Array(N * N * 4), P = per(N, 19), Q = per(N, 23);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = x + (P(x, y, 8) - 0.5) * 22 + (P(x, y, 32) - 0.5) * 7, wy = y + (Q(x, y, 8) - 0.5) * 22 + (Q(x, y, 32) - 0.5) * 7;
      const a = cells(wx, wy, N, 13, 5), b = cells(wx, wy, N, 31, 9), k = (y * N + x) * 4;
      d[k] = 255 * clamp(1 - (a[1] - a[0]) * 3.2, 0, 1); d[k + 1] = 255 * clamp(1 - (b[1] - b[0]) * 2.6, 0, 1);
      d[k + 2] = 255 * clamp((P(x, y, 16) * 0.6 + Q(x, y, 64) * 0.4 - 0.5) * 2.4 + 0.5, 0, 1); d[k + 3] = 255;
    }
    return dataTex(d, N, N, 8);
  }
  /* sand with pebbles and shell grit. r, g: slope; b: tone; a: 1 on a stone */
  function sandTexture() {
    const N = 512, H = new Float32Array(N * N), tone = new Float32Array(N * N), stone = new Float32Array(N * N), P = per(N, 31), Q = per(N, 37);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const at = y * N + x, c = cells(x + (P(x, y, 32) - 0.5) * 7, y + (Q(x, y, 32) - 0.5) * 7, N, 46, 41), big = hash(c[2], 77), r = big > 0.86 ? 0.55 : big > 0.62 ? 0.3 : 0;
      const d = Math.hypot(c[3] * (1 + hash(c[2], 5) * 0.7), c[4] * (1 + hash(c[2], 6) * 0.7)), dome = r && d < r ? Math.sqrt(1 - (d / r) * (d / r)) : 0;
      const grain = P(x, y, 256) * 0.5 + Q(x, y, 128) * 0.5;
      H[at] = dome * r * 9 + grain * 0.9 + P(x, y, 24) * 1.4; stone[at] = clamp(dome * 3, 0, 1);
      tone[at] = dome ? 0.25 + 0.7 * hash(c[2], 9) + (grain - 0.5) * 0.3 : 0.5 + (grain - 0.5) * 0.7 + (hash(x, y) > 0.985 ? 0.4 : 0) - (hash(y, x) > 0.98 ? 0.3 : 0);
    }
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const at = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
      d[at * 4] = clamp(128 - dx * 70, 0, 255); d[at * 4 + 1] = clamp(128 - dy * 70, 0, 255); d[at * 4 + 2] = clamp(tone[at], 0, 1) * 255; d[at * 4 + 3] = stone[at] * 255;
    }
    return dataTex(d, N, N, 8);
  }
  /* fractured rock in beds (after the one of chapter 2). r, g: slope; b: 0 down a crack; a: tone of the block */
  function rockTexture() {
    const N = 512, H = new Float32Array(N * N), open = new Float32Array(N * N), tone = new Float32Array(N * N), P = per(N, 43), Q = per(N, 47), wrap = (v) => ((v % N) + N) % N;
    const beds = []; for (let y = 0, i = 0; y < N; i++) { let t = 16 + Math.floor(70 * hash(i, 301) * hash(i, 302) + 16 * hash(i, 303)); if (N - y - t < 18) t = N - y; const joints = []; for (let x = Math.floor(60 * hash(i, 304)), k = 0; x < N - 14; k++) { joints.push(x); x += 20 + Math.floor(110 * hash(i * 31 + k, 305) * hash(i, 306) + 24 * hash(k, i)); } beds.push({ y, t, joints, i }); y += t; }
    const row = new Int16Array(N); for (const b of beds) for (let y = b.y; y < b.y + b.t; y++) row[y] = b.i;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wy = wrap(y + (P(x, y, 4) - 0.5) * 60 + (Q(x, y, 12) - 0.5) * 28 + (P(x, y, 32) - 0.5) * 10), wx = wrap(x + (Q(x, y, 5) - 0.5) * 60 + (P(x, y, 16) - 0.5) * 28 + (Q(x, y, 48) - 0.5) * 9);
      const b = beds[row[Math.floor(wy)]], J = b.joints, n = J.length;
      let k = n - 1; while (k >= 0 && J[k] > wx) k--;
      const left = k < 0 ? J[n - 1] - N : J[k], right = k + 1 < n ? J[k + 1] : J[0] + N, id = k < 0 ? n - 1 : k;
      const de = Math.min(wy - b.y, b.y + b.t - wy, wx - left, right - wx), h1 = hash(b.i * 71 + id, 311), h2 = hash(b.i * 71 + id, 312), h3 = hash(b.i * 71 + id, 313);
      const cx = (wx - (left + right) / 2) / (right - left), cy = (wy - b.y - b.t / 2) / b.t, at = y * N + x, heal = clamp((P(x, y, 9) - 0.4) * 3.5, 0, 1);
      H[at] = h1 * 4.5 + Math.min(1, de / 6) * 2.5 + cx * (h2 - 0.5) * 9 + cy * (h3 - 0.35) * 7 + (P(x, y, 32) - 0.5) * 4 + (Q(x, y, 128) - 0.5) * 1.8 + (P(x, y, 256) - 0.5) * 0.9;
      open[at] = lerp(clamp(de / 3.0, 0, 1), 1, heal * 0.85); tone[at] = clamp(0.2 + 0.6 * h2 + (Q(x, y, 64) - 0.5) * 0.6 + (hash(b.i, 314) - 0.5) * 0.4, 0, 1);
    }
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const at = y * N + x, dx = H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N], dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
      d[at * 4] = clamp(128 - dx * 52, 0, 255); d[at * 4 + 1] = clamp(128 - dy * 52, 0, 255); d[at * 4 + 2] = open[at] * 255; d[at * 4 + 3] = tone[at] * 255;
    }
    return dataTex(d, N, N, 8);
  }
  /* what a leaf card is cut from: left half a spray of many small leaves, right half a bough of needles.
     red: how bright each leaf is, alpha: the leaves */
  function leafTexture() {
    const S = 256, cv = document.createElement("canvas"); cv.width = S * 2; cv.height = S; const c = cv.getContext("2d");
    const r = (i, k) => hash(i, k + 700);
    c.lineCap = "round";
    /* twigs */
    c.strokeStyle = "rgba(90,90,90,1)"; c.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r(i, 1); c.beginPath(); c.moveTo(S / 2, S / 2); c.quadraticCurveTo(S / 2 + Math.cos(a) * 40, S / 2 + Math.sin(a) * 40, S / 2 + Math.cos(a + 0.3) * 92, S / 2 + Math.sin(a + 0.3) * 92); c.stroke(); }
    for (let i = 0; i < 170; i++) {
      const a = r(i, 2) * 6.283, d = Math.sqrt(r(i, 3)) * (70 + 52 * Math.max(0, Math.sin(a * 5 + 1))), x = S / 2 + Math.cos(a) * d * 0.98, y = S / 2 + Math.sin(a) * d * 0.95;
      if (x < 12 || x > S - 12 || y < 12 || y > S - 12) continue;
      const L = 9 + 7 * r(i, 4), th = a + (r(i, 5) - 0.5) * 2.4, v = Math.round(130 + 125 * r(i, 6));
      c.save(); c.translate(x, y); c.rotate(th);
      /* a leaf with a point and a few teeth */
      c.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; c.beginPath(); c.moveTo(-L, 0); c.quadraticCurveTo(-L * 0.4, -L * 0.85, L * 0.15, -L * 0.45); c.lineTo(L * 0.45, -L * 0.55); c.lineTo(L * 0.55, -L * 0.2); c.lineTo(L * 1.15, 0); c.lineTo(L * 0.55, L * 0.2); c.lineTo(L * 0.45, L * 0.55); c.lineTo(L * 0.15, L * 0.45); c.quadraticCurveTo(-L * 0.4, L * 0.85, -L, 0); c.fill();
      c.strokeStyle = "rgb(" + (v - 55) + "," + (v - 55) + "," + (v - 55) + ")"; c.lineWidth = 1; c.beginPath(); c.moveTo(-L, 0); c.lineTo(L * 0.8, 0); c.stroke(); c.restore();
    }
    /* the bough: a midrib from bottom to top with side twigs hung with needles */
    const bx = S * 1.5;
    c.strokeStyle = "rgb(90,90,90)"; c.lineWidth = 5; c.beginPath(); c.moveTo(bx, S - 2); c.lineTo(bx, 14); c.stroke();
    for (let i = 0; i < 11; i++) {
      const y = S - 16 - i * 21, reach = (112 - i * 8.6) * (0.82 + 0.3 * r(i, 8));
      for (const sg of [-1, 1]) {
        const ex = bx + sg * reach, ey = y + 20 - 10 * r(i, 9 + sg);
        c.strokeStyle = "rgb(110,110,110)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(bx, y); c.lineTo(ex, ey); c.stroke();
        for (let k = 1; k < 17; k++) {
          const q = k / 17, px = bx + (ex - bx) * q, py = y + (ey - y) * q, v = Math.round(140 + 100 * r(i * 23 + k, 10) + 15 * q);
          c.strokeStyle = "rgb(" + v + "," + v + "," + v + ")"; c.lineWidth = 2.6;
          for (const t of [-1, 1]) { c.beginPath(); c.moveTo(px, py); c.lineTo(px + sg * 7 + (r(i + k, 11) - 0.5) * 3, py + t * (10 - q * 3) + 2); c.stroke(); }
        }
      }
    }
    const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
  }

  /* ---------------- shared GLSL: the Sun, the sky and the air of the coast ---------------- */
  const C = {
    cSun: { value: new T.Vector3(-0.5, 0.18, -0.85).normalize() }, cSunCol: { value: new T.Color() }, cZen: { value: new T.Color() }, cMid: { value: new T.Color() },
    cWarm: { value: new T.Color() }, cCool: { value: new T.Color() }, cAmb: { value: new T.Color() }, cGnd: { value: new T.Color() }, cTime: { value: 0 }, cHole: { value: 0 }, cDusk: { value: 0 },
    cNoise: { value: null }, cWave: { value: null }, cFoam: { value: null }, cSand: { value: null }, cRock: { value: null }, cLeaf: { value: null }, cMap: { value: null },
    cOrg: { value: new T.Vector2() }, cShip: { value: new T.Vector3(0, -1000, 0) },
  };
  const MAP = { u0: -360, u1: 440, s0: -900, s1: 5500, w: 320, h: 2048 };
  const f = (v) => v.toFixed(1);
  const AIR = `
    uniform vec3 cSun, cSunCol, cZen, cMid, cWarm, cCool, cAmb, cGnd, cShip; uniform vec2 cOrg; uniform float cTime, cHole, cDusk;
    uniform sampler2D cNoise, cMap;
    /* r: height of the ground, g: how much Sun reaches it, b: metres from the waterline (inland positive) */
    vec4 land(vec2 xz){ return texture2D(cMap, vec2((xz.x - cOrg.x - (${f(MAP.u0)})) / ${f(MAP.u1 - MAP.u0)}, (cOrg.y - xz.y - (${f(MAP.s0)})) / ${f(MAP.s1 - MAP.s0)})); }
    float toSun(vec3 d){ return max(dot(d, cSun), 0.0); }
    vec3 horizonCol(vec3 d){
      vec2 a = normalize(d.xz + vec2(1e-5)), b = normalize(cSun.xz);
      float k = max(dot(a, b), 0.0);
      return mix(cCool, cWarm, pow(k, 3.0));
    }
    vec3 skyGrad(vec3 d){
      float h = max(d.y, 0.0), mu = toSun(d);
      vec3 c = mix(horizonCol(d), cMid, smoothstep(0.0, 0.22, pow(h, 0.85)));
      c = mix(c, cZen, smoothstep(0.12, 0.75, h));
      c += cSunCol * vec3(1.0, 0.82, 0.62) * (pow(mu, 10.0) * 0.035 + pow(mu, 80.0) * 0.10 + pow(mu, 900.0) * 0.45) * (1.0 - 0.3 * h);
      return c;
    }
    /* the air: thin mist low over the water, haze in the valleys, blue with distance; warm towards the Sun */
    vec3 haze(vec3 col, vec3 wp){
      vec3 d = wp - cameraPosition; float l = length(d); vec3 dir = d / l;
      float mu = toSun(dir), y = max(wp.y, 0.0), yc = max(cameraPosition.y, 0.0);
      float low = (exp(-y / 16.0) + exp(-yc / 16.0)) * 0.5;
      float drift = texture2D(cNoise, wp.xz * 0.0013 + vec2(cTime * 0.002, 0.0)).r;
      float mist = 1.0 - exp(-max(l - 130.0, 0.0) * 0.00045 * low * smoothstep(0.35, 0.75, drift) * 2.0);
      float mid = 1.0 - exp(-max(l - 80.0, 0.0) * 0.00019 * (0.25 + exp(-y / 100.0)));
      float far = 1.0 - exp(-l * 0.000055);
      vec3 glow = cSunCol * vec3(1.0, 0.8, 0.6) * (pow(mu, 6.0) * 0.07 + pow(mu, 40.0) * 0.10);
      col = mix(col, cCool * 0.62 + glow * 0.5, far);
      col = mix(col, mix(cCool * 0.82, cWarm * 0.72, pow(mu, 2.0)) + glow * 0.7, mid);
      col = mix(col, mix(cCool * 1.05, cWarm * 0.95, mu) + glow, mist * 0.75);
      return col;
    }
    /* the ship's own shadow: a long one down the Sun's line, and a soft dark patch straight under */
    float shipShade(vec3 p){
      float h = cShip.y - p.y; if (h < 0.0 || h > 90.0) return 1.0;
      vec2 q = p.xz + cSun.xz / cSun.y * h - cShip.xz;
      float body = smoothstep(1.7, 0.5, abs(q.x)) * smoothstep(6.2, 4.4, abs(q.y));
      float z = q.y - 0.6;
      float wing = smoothstep(5.4, 4.2, abs(q.x)) * smoothstep(1.9, 0.9, abs(z - abs(q.x) * 0.62));
      float thrown = max(body, wing) * exp(-h * 0.006);
      vec2 r = p.xz - cShip.xz;
      float under = exp(-dot(r * vec2(0.22, 0.17), r * vec2(0.22, 0.17))) * exp(-h / 40.0);
      return (1.0 - 0.72 * thrown) * (1.0 - 0.55 * under);
    }`;
  const uni = (more) => Object.assign({}, C, more);
  const shader = (vert, frag, opts, more) => new T.ShaderMaterial(Object.assign({ uniforms: uni(more), vertexShader: vert, fragmentShader: "precision highp float;\n" + AIR + frag, extensions: { derivatives: true } }, opts));

  /* ---------------- sky: gradient, two layers of cloud lit from below, the Sun, and at dusk the black hole ---------------- */
  const CLOUDS = `
    float deck(vec2 p){ return texture2D(cNoise, p).r * 0.56 + texture2D(cNoise, p * 2.7 + 0.31).g * 0.30 + texture2D(cNoise, p * 7.9 + 0.11).g * 0.14; }
    vec3 clouds(vec3 d, vec3 c, float fine){
      if (d.y <= 0.0) return c;
      float mu = toSun(d), fade = smoothstep(0.008, 0.10, d.y);
      /* high thin streaks */
      vec2 q = d.xz / (d.y + 0.11);
      vec2 st = vec2(q.x * 0.050 + q.y * 0.022, q.y * 0.21 - q.x * 0.03) + vec2(cTime * 0.0007, 0.0);
      float n = texture2D(cNoise, st).g * 0.55 + texture2D(cNoise, st * vec2(1.3, 3.1) + 0.4).g * 0.45;
      float hi = smoothstep(0.52, 0.86, n) * smoothstep(0.35, 0.65, texture2D(cNoise, q * 0.03 + 0.7).r);
      c = mix(c, mix(vec3(0.62, 0.33, 0.36), vec3(1.0, 0.56, 0.30), mu) * (0.75 + 0.5 * cSunCol.r * 0.2) + cSunCol * pow(mu, 30.0) * 0.25, hi * 0.6 * fade);
      /* banks of round cloud, their bellies lit by the low Sun */
      vec2 p = q * 0.13 + vec2(cTime * 0.0011, cTime * 0.0004);
      float a = deck(p), cover = smoothstep(0.54, 0.72, a) * fade;
      if (cover > 0.003) {
        float b = deck(p + normalize(cSun.xz) * 0.035);
        float rim = clamp((a - b) * 6.0 + 0.25, 0.0, 1.0);
        vec3 dark = mix(cMid * 0.55 + vec3(0.07, 0.03, 0.08), horizonCol(d) * 0.55, exp(-d.y * 7.0));
        vec3 lit = mix(vec3(0.95, 0.36, 0.26), vec3(1.35, 0.72, 0.30), pow(mu, 3.0)) * (0.55 + 0.16 * cSunCol.r);
        vec3 col = mix(dark, lit, rim);
        col += cSunCol * pow(mu, 16.0) * 0.28 * (1.0 - smoothstep(0.62, 0.85, a));
        c = mix(c, col, cover * 0.93);
      }
      return c;
    }
    /* the disk of the black hole, seen bent: the shadow, the near side across it, the far side lifted over the top */
    vec3 hole(vec3 d, vec3 c){
      if (cHole < 0.001) return c;
      vec3 h = normalize(vec3(-0.15, mix(-0.08, 0.20, cHole), -0.98)), r = normalize(cross(h, vec3(0.0, 1.0, 0.0))), up = cross(r, h);
      if (dot(d, h) < 0.7) return c;
      vec2 p = vec2(dot(d, r), dot(d, up)) / 0.052; p = mat2(0.99, 0.13, -0.13, 0.99) * p;
      float l = length(p), side = 1.0 - 0.55 * clamp(p.x / 2.6, -1.0, 1.0);
      float k = smoothstep(0.0, 0.35, cHole);
      c *= 1.0 - 0.55 * exp(-max(l - 1.0, 0.0) * 0.55) * k;
      vec3 deep = vec3(0.55, 0.075, 0.012), gold = vec3(1.25, 0.55, 0.12);
      float streak = 0.55 + 0.9 * texture2D(cNoise, vec2(atan(p.y, p.x) * 0.35 + cTime * 0.015, l * 0.9)).g;
      float arch = smoothstep(1.06, 1.16, l) * smoothstep(2.1, 1.25, l) * smoothstep(-0.25, 0.55, p.y);
      float under = smoothstep(1.06, 1.12, l) * smoothstep(1.5, 1.15, l) * smoothstep(0.05, -0.55, p.y);
      c = mix(c, vec3(0.004, 0.002, 0.006), smoothstep(1.03, 0.97, l) * k);
      vec3 over = mix(gold, deep, smoothstep(1.15, 1.8, l)) * side * streak;
      c = mix(c, over, clamp(arch * 0.95 + under * 0.6, 0.0, 1.0) * k);
      c += vec3(1.3, 0.8, 0.4) * exp(-pow((l - 1.045) * 30.0, 2.0)) * 0.6 * k;
      /* the near side of the disk, a thin bright blade across the shadow */
      float e = length(vec2(p.x / 4.6, (p.y + 0.14 - 0.012 * p.x * p.x) / 0.34));
      float lines = 0.5 + texture2D(cNoise, vec2(p.x * 0.07 - cTime * 0.02, (p.y - 0.012 * p.x * p.x) * 1.9)).g;
      vec3 blade = mix(gold * 1.1, deep, smoothstep(0.3, 0.95, e)) * side * lines;
      c = mix(c, blade, smoothstep(1.0, 0.55, e) * smoothstep(0.0, 0.5, cHole));
      return c;
    }`;
  function skyMesh(low) {
    const m = shader("varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }", CLOUDS + `
      varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); vec3 c = skyGrad(d); float mu = toSun(d);
        c += cSunCol * smoothstep(0.99972, 0.99984, mu) * 2.4;
        c = clouds(d, c, 1.0);
        if (mu > 0.6 && d.y > -0.02) {
          vec3 sr = normalize(cross(cSun, vec3(0.0, 1.0, 0.0))), su = cross(sr, cSun);
          float ang = atan(dot(d, su), dot(d, sr));
          float ray = smoothstep(0.42, 0.75, texture2D(cNoise, vec2(ang * 0.55 + cTime * 0.004, 0.37)).r) * 0.7 + smoothstep(0.55, 0.8, texture2D(cNoise, vec2(ang * 1.9 - cTime * 0.006, 0.81)).g) * 0.5;
          c += cSunCol * vec3(1.0, 0.72, 0.45) * ray * pow(mu, 9.0) * smoothstep(0.999, 0.96, mu) * 0.13;
        }
        c = hole(d, c);
        /* far blue land and headlands beyond the sea, under the sun */
        float a = atan(d.x, -d.z) / 6.2832;
        float r1 = 0.030 * max(0.0, texture2D(cNoise, vec2(a * 5.0, 0.21)).r - 0.42) + 0.006 * texture2D(cNoise, vec2(a * 37.0, 0.6)).r - 0.0035;
        if (d.y < r1) c = mix(c, mix(cCool, cWarm, pow(mu, 2.0) * 0.8) * 0.62, 0.8 * (1.0 - cDusk * 0.7));
        if (d.y < 0.0) c = mix(c, horizonCol(d) * 0.66, smoothstep(0.0, -0.012, d.y));
        gl_FragColor = vec4(c, 1.0);${END}
      }`, { side: T.DoubleSide, depthWrite: false });
    const s = new T.Mesh(new T.SphereGeometry(10, low ? 24 : 40, low ? 16 : 24), m); s.frustumCulled = false; s.renderOrder = -10; return s;
  }

  /* ---------------- the land ---------------- */
  const LAND_V = "varying vec3 vP, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }";
  /* rock: three flat readings; turns the normal, gives (open, tone) */
  const ROCKAT = `
    uniform sampler2D cRock, cSand;
    vec2 rockAt(vec3 p, vec3 G, inout vec3 N, float size, float depth){
      vec3 k = G * G; k *= k; k /= k.x + k.y + k.z;
      vec4 a = texture2D(cRock, vec2(p.z, p.y + p.z * 0.06) / size), b = texture2D(cRock, p.xz / size + 0.37), c = texture2D(cRock, vec2(p.x, p.y - p.x * 0.05) / size + 0.71);
      vec2 na = a.rg - 0.5, nb = b.rg - 0.5, nc = c.rg - 0.5;
      N = normalize(N + (vec3(0.0, na.y, na.x) * k.x + vec3(nb.x, 0.0, nb.y) * k.y + vec3(nc.x, nc.y, 0.0) * k.z) * depth);
      return a.ba * k.x + b.ba * k.y + c.ba * k.z;
    }
    /* beds of warm and cold stone with moss on the ledges; wet and black at the sea, weed just above */
    vec3 cliff(vec3 p, vec3 G, inout vec3 N, float dist, float up, out float wet){
      vec2 big = rockAt(p, G, N, 37.0, 1.5), mid = rockAt(p, G, N, 9.0, 1.1), fine = vec2(1.0, 0.5);
      if (dist < 140.0) fine = rockAt(p, G, N, 2.1, 0.75 * smoothstep(140.0, 60.0, dist));
      float warp = texture2D(cNoise, p.xz * 0.006).r * 4.0 + texture2D(cNoise, p.zy * 0.031).g * 0.9 - p.z * 0.018;
      float bed = texture2D(cNoise, vec2((p.y + warp) * 0.0105, p.z * 0.0004)).r;
      float thin = texture2D(cNoise, vec2((p.y + warp * 1.4) * 0.047, p.z * 0.0015 + 0.5)).g;
      vec3 c = mix(vec3(0.055, 0.050, 0.058), vec3(0.225, 0.175, 0.135), smoothstep(0.3, 0.6, bed));
      c = mix(c, vec3(0.335, 0.185, 0.095), smoothstep(0.62, 0.78, bed));
      c = mix(c, vec3(0.34, 0.29, 0.22), smoothstep(0.62, 0.82, thin) * 0.55);
      c *= 1.0 - 0.45 * smoothstep(0.46, 0.30, thin);
      /* bedding planes: a dark seam, and the pale lip of the bed below it */
      float seam = fract((p.y + warp) / 2.3 + texture2D(cNoise, p.xz * 0.043).g * 0.35), side = 1.0 - smoothstep(0.55, 0.85, G.y);
      float strong = smoothstep(0.30, 0.62, texture2D(cNoise, vec2((p.y + warp) * 0.031 + 0.2, p.z * 0.006)).g);
      c *= 1.0 - 0.55 * side * strong * smoothstep(0.16, 0.02, seam);
      c *= 1.0 + 0.35 * side * strong * smoothstep(0.62, 0.98, seam);
      c *= (0.62 + 0.76 * big.y) * (0.72 + 0.56 * mid.y) * (0.45 + 0.55 * big.x) * (0.6 + 0.4 * mid.x) * (0.7 + 0.3 * fine.x) * (0.75 + 0.5 * fine.y);
      /* dark streaks where water runs down */
      c *= 1.0 - 0.45 * smoothstep(0.56, 0.78, texture2D(cNoise, vec2((p.z + p.x) * 0.043, p.y * 0.0042)).r);
      float n = texture2D(cNoise, p.xz * 0.09 + p.y * 0.031).g;
      float moss = smoothstep(0.55, 0.8, G.y + (N.y - G.y) * 0.6 + (n - 0.5) * 0.7) * smoothstep(3.5, 9.0, p.y + n * 4.0);
      vec3 grow = mix(vec3(0.050, 0.070, 0.018), vec3(0.34, 0.20, 0.035), smoothstep(0.38, 0.68, texture2D(cNoise, p.xz * 0.023 + 0.3).r));
      c = mix(c, grow * (0.55 + 0.9 * fine.y) * (0.6 + 0.8 * n), moss * up);
      wet = smoothstep(3.4, 0.8, p.y + (n - 0.5) * 2.4);
      float weed = smoothstep(1.2, 2.6, p.y + (n - 0.5) * 2.0) * smoothstep(5.0, 3.0, p.y + (n - 0.5) * 3.0) * smoothstep(0.45, 0.6, texture2D(cNoise, p.xz * 0.17 + p.y * 0.11).g);
      c = mix(c, vec3(0.085, 0.062, 0.008), weed * 0.75);
      c *= 1.0 - 0.55 * wet;
      /* a crust of pale barnacles in the splash */
      c = mix(c, vec3(0.30, 0.27, 0.22), step(0.62, texture2D(cNoise, p.zy * 0.9 + p.x * 0.33).a * n * 1.3) * smoothstep(3.6, 2.2, p.y) * smoothstep(0.7, 1.6, p.y) * 0.6);
      return c;
    }
    /* the light on solid things: low Sun, blue from above, warm from the ground */
    vec3 lightIt(vec3 col, vec3 N, float shade, float occ){
      float nl = dot(N, cSun);
      float direct = clamp(nl * 0.9 + 0.1, 0.0, 1.0);
      vec3 sky = mix(cGnd, cAmb, N.y * 0.5 + 0.5);
      vec3 side = cSunCol * 0.035 * clamp(-nl * 0.5 + 0.5, 0.0, 1.0) * clamp(1.0 - N.y, 0.0, 1.0);
      return col * (cSunCol * direct * shade + (sky + side) * occ);
    }
    /* warm light thrown back by the lit sea onto the faces that look at it, strongest in the shade; it picks out the beds */
    vec3 bounce(vec3 col, vec3 N, vec3 p, float shade){
      float k = clamp(-N.x * 0.65 + 0.35 - N.y * 0.25, 0.0, 1.0) * (1.0 - 0.6 * shade) * (0.45 + 0.55 * exp(-max(p.y, 0.0) / 38.0));
      float bed = smoothstep(0.35, 0.7, texture2D(cNoise, vec2((p.y - p.z * 0.018) * 0.034, 0.21)).g);
      vec3 tint = mix(vec3(0.95, 0.62, 0.55), vec3(1.55, 0.88, 0.45), bed);
      return (col * 0.9 + 0.020) * tint * (cWarm * 0.95 + cSunCol * 0.095) * k;
    }`;
  const LAND_F = `
    varying vec3 vP, vN;
    ${ROCKAT}
    uniform sampler2D cFoam;
    float swashAt(vec2 p){
      float s = -p.y, ph = cTime * 0.82 + s * 0.031 + 2.2 * texture2D(cNoise, vec2(s * 0.0031, 0.3)).r + p.x * 0.02;
      float run = fract(ph / 6.2832);
      float up = smoothstep(0.0, 0.32, run) * (1.0 - smoothstep(0.32, 1.0, run));
      return 0.10 + 0.95 * up;
    }
    void main(){
      vec3 toEye = cameraPosition - vP; float dist = length(toEye); vec3 V = toEye / dist;
      vec3 F = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(F, V) < 0.0) F = -F;
      vec3 N = normalize(mix(normalize(vN), F, 0.3));
      vec3 G = N;
      vec4 m = land(vP.xz);
      vec4 n1 = texture2D(cNoise, vP.xz * 0.0137), n2 = texture2D(cNoise, vP.xz * 0.071 + 0.4), n3 = texture2D(cNoise, vP.xz * 0.37);
      float shade = m.g * shipShade(vP);
      float inland = m.b;
      float steep = smoothstep(0.78, 0.56, G.y + (n2.g - 0.5) * 0.16 + (n3.g - 0.5) * 0.08);
      float occ = 1.0, wet = 0.0, mirror = 0.0;
      vec3 col;
      /* ---- the ground that lies flat: seabed, sand, pebbles, grass, leaf litter ---- */
      float strand = smoothstep(2.6, 1.5, vP.y + (n2.g - 0.5) * 1.3);
      float grass = smoothstep(1.7, 3.2, vP.y + (n2.r - 0.5) * 2.2 + (n3.g - 0.5) * 0.8);
      float wood = smoothstep(6.0, 16.0, vP.y + (n1.g - 0.5) * 12.0) * smoothstep(28.0, 62.0, inland + (n2.r - 0.5) * 30.0);
      vec4 sA = texture2D(cSand, vP.xz / 3.1), sB = texture2D(cSand, vP.xz / 17.0 + 0.3);
      float shingle = smoothstep(1.0, 1.9, vP.y + (n1.g - 0.5) * 1.6) * smoothstep(3.6, 2.4, vP.y + (n2.g - 0.5) * 1.5) + smoothstep(0.62, 0.72, n1.r) * smoothstep(0.3, 1.0, vP.y) * 0.5;
      vec3 sand = mix(vec3(0.070, 0.052, 0.043), vec3(0.185, 0.130, 0.085), smoothstep(0.35, 1.9, vP.y + (n2.g - 0.5) * 0.9));
      sand *= (0.68 + 0.64 * sA.b) * (0.82 + 0.36 * sB.b) * (0.85 + 0.3 * n2.g);
      /* ribs left in the sand by the water, lying along the shore */
      float rib = sin(inland * 3.3 + n2.r * 14.0 + n3.g * 2.0);
      vec3 sn = vec3((sA.r - 0.5) * 0.9 + (sB.r - 0.5) * 0.35, 0.0, (sA.g - 0.5) * 0.9 + (sB.g - 0.5) * 0.35);
      sn.x += cos(inland * 3.3 + n2.r * 14.0) * 0.16 * smoothstep(120.0, 30.0, dist) * smoothstep(1.6, 0.6, vP.y);
      vec3 stones = mix(vec3(0.075, 0.066, 0.064), vec3(0.33, 0.24, 0.165), texture2D(cSand, vP.xz / 7.7).b) * (0.5 + sA.b);
      vec3 ground = mix(sand * (0.94 + 0.08 * rib), stones, clamp(shingle * (0.25 + 1.1 * sA.a), 0.0, 1.0));
      /* dry grass in tussocks: gold, rust and old green */
      mat2 r1 = mat2(0.80, 0.60, -0.60, 0.80), r2 = mat2(0.28, 0.96, -0.96, 0.28);
      float tuft = texture2D(cNoise, r1 * vP.xz * 0.043).g * 0.55 + texture2D(cNoise, r2 * vP.xz * 0.117).r * 0.45, blade = texture2D(cRock, r2 * vP.xz * vec2(0.55, 0.19)).a * 0.5 + texture2D(cSand, r1 * vP.xz / 1.3).b * 0.5;
      vec3 turf = mix(vec3(0.078, 0.075, 0.020), vec3(0.27, 0.175, 0.045), smoothstep(0.30, 0.72, n2.r * 0.6 + n3.r * 0.4));
      turf = mix(turf, vec3(0.135, 0.055, 0.016), smoothstep(0.56, 0.78, n1.g * 0.6 + n3.g * 0.4));
      turf *= (0.35 + 1.3 * tuft) * (0.35 + 1.3 * blade) * 0.9;
      ground = mix(ground, turf, grass);
      vec3 litter = mix(vec3(0.060, 0.030, 0.010), vec3(0.17, 0.068, 0.012), n2.g) * (0.45 + 1.1 * tuft) * (0.5 + sA.b);
      ground = mix(ground, litter, wood);
      vec4 tn = texture2D(cRock, r1 * vP.xz / 4.7);
      vec3 gN = normalize(N + sn * (1.0 - 0.6 * wood) * smoothstep(260.0, 60.0, dist) + vec3(tn.r - 0.5, 0.0, tn.g - 0.5) * grass * 1.2);
      occ = mix(1.0, 0.45 + 0.8 * tuft, grass * (1.0 - wood));
      /* ---- rock ---- */
      float rw = 0.0;
      if (steep > 0.001) {
        vec3 rn = N;
        vec3 rock = cliff(vP, G, rn, dist, 1.0, rw);
        col = mix(ground, rock, steep); N = normalize(mix(gN, rn, steep)); occ = mix(occ, 0.55 + 0.45 * smoothstep(0.0, 22.0, vP.y), steep);
        wet = rw * steep;
      } else { col = ground; N = gN; }
      /* ---- the forest far off, where no single tree is drawn: round crowns in autumn colours ---- */
      float canopy = wood * (1.0 - steep) * smoothstep(420.0, 900.0, dist);
      if (canopy > 0.001) {
        vec4 cr = texture2D(cNoise, vP.xz * 0.022), cf = texture2D(cNoise, vP.xz * 0.009 + 0.21);
        vec3 leaf = mix(vec3(0.022, 0.050, 0.020), vec3(0.34, 0.125, 0.012), smoothstep(0.42, 0.6, cf.r));
        leaf = mix(leaf, vec3(0.46, 0.27, 0.025), smoothstep(0.6, 0.75, cf.g));
        leaf = mix(leaf, vec3(0.22, 0.032, 0.008), smoothstep(0.62, 0.75, cr.r));
        col = mix(col, leaf * (0.35 + 1.3 * cr.g), canopy);
        N = normalize(mix(N, N + vec3(cr.g - texture2D(cNoise, vP.xz * 0.022 + vec2(0.012, 0.0)).g, 0.0, cr.g - texture2D(cNoise, vP.xz * 0.022 + vec2(0.0, 0.012)).g) * 4.0, canopy));
      }
      if (vP.y > 130.0) col = mix(col, vec3(0.10, 0.085, 0.09) * (0.6 + 0.8 * n2.g), smoothstep(150.0, 240.0, vP.y + (n1.r - 0.5) * 90.0) * (1.0 - canopy * 0.6));
      /* ---- wet sand that mirrors the sky; the run of the water darkens it last ---- */
      float level = swashAt(vP.xz);
      float damp = smoothstep(1.55, 0.7, vP.y + (n2.g - 0.5) * 0.45) * (1.0 - steep);
      float fresh = smoothstep(level + 0.42, level + 0.05, vP.y) * (1.0 - steep);
      col *= 1.0 - 0.5 * damp - 0.12 * fresh;
      vec3 lit = lightIt(col, N, shade, occ) + bounce(col, N, vP, shade) * smoothstep(0.85, 0.55, N.y);
      mirror = max(damp * (0.22 + 0.5 * fresh), fresh * 0.75);
      if (mirror > 0.002) {
        vec3 wn = normalize(vec3((sB.r - 0.5) * 0.10 + (n3.g - 0.5) * 0.05, 1.0, (sB.g - 0.5) * 0.10));
        vec3 r = reflect(-V, wn); r.y = abs(r.y);
        float fr = 0.05 + 0.95 * pow(1.0 - max(dot(V, wn), 0.0), 4.0);
        vec3 sky = skyGrad(r);
        sky = mix(sky, sky * 0.45 + vec3(0.10, 0.05, 0.05), smoothstep(0.5, 0.75, texture2D(cNoise, r.xz / (r.y + 0.11) * 0.06).r) * 0.7);
        lit = mix(lit, sky, clamp(mirror * (fr * 1.5 + 0.08), 0.0, 0.92));
        lit += cSunCol * pow(max(dot(r, cSun), 0.0), 220.0) * mirror * shade * 2.2;
      }
      /* lace of foam left where the water has just been */
      float lace = smoothstep(level + 0.55, level + 0.06, vP.y) * smoothstep(-0.2, 0.15, vP.y) * (1.0 - steep);
      if (lace > 0.002) {
        vec4 fo = texture2D(cFoam, vP.xz / 8.5), fo2 = texture2D(cFoam, vP.xz / 3.3 + 0.4);
        float a = smoothstep(1.0 - lace * 0.75, 1.3 - lace * 0.75, fo.r * 0.62 + fo2.g * 0.38);
        a = max(a, smoothstep(0.11, 0.02, abs(vP.y - level - 0.05)) * (0.45 + 0.55 * fo2.b));
        lit = mix(lit, vec3(0.80, 0.74, 0.70) * (cAmb * 1.3 + cSunCol * 0.34 * shade), a * 0.92);
      }
      /* wet rock shines */
      if (wet > 0.01) { vec3 r = reflect(-V, N); lit += wet * pow(max(dot(r, cSun), 0.0), 24.0) * cSunCol * 0.30 * shade + wet * skyGrad(vec3(r.x, abs(r.y), r.z)) * 0.10 * pow(1.0 - max(dot(N, V), 0.0), 2.0); }
      /* the sun catching the brow of things */
      lit += cSunCol * col * pow(1.0 - max(dot(N, V), 0.0), 3.0) * pow(toSun(-V), 3.0) * shade * 0.5;
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;

  /* ---------------- stacks, arches, stones and driftwood: the same rock, or bleached wood ---------------- */
  const ROCK_V = `
    attribute vec3 color; varying vec3 vP, vN; varying float vAo;
    void main(){
      vec4 w = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
    #endif
      w = modelMatrix * w; vP = w.xyz; vN = normalize(mat3(modelMatrix) * n); vAo = color.r;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const ROCK_F = `
    varying vec3 vP, vN; varying float vAo;
    ${ROCKAT}
    void main(){
      vec3 toEye = cameraPosition - vP; float dist = length(toEye); vec3 V = toEye / dist;
      vec3 N = normalize(vN);
      vec3 F = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(F, V) < 0.0) F = -F;
      vec3 G = normalize(mix(N, F, 0.25)); N = G;
      float wet, shade = land(vP.xz).g; shade = mix(shade, 1.0, smoothstep(2.0, 16.0, vP.y)) * shipShade(vP);
    #ifdef WOOD
      vec2 g = rockAt(vP * vec3(3.0, 1.0, 1.0), G, N, 3.0, 0.5);
      float n = texture2D(cNoise, vec2(vP.x * 0.9 + vP.z * 0.2, vP.z * 2.3 + vP.y)).g;
      vec3 col = mix(vec3(0.10, 0.060, 0.038), vec3(0.34, 0.27, 0.20), smoothstep(0.3, 0.7, n)) * (0.55 + 0.9 * g.y) * (0.5 + 0.5 * g.x);
      wet = smoothstep(1.3, 0.5, vP.y); col *= 1.0 - 0.5 * wet;
    #else
      vec3 col = cliff(vP, G, N, dist, 1.0, wet);
    #endif
      vec3 lit = lightIt(col * 1.12, N, shade, vAo * 0.75 + 0.25) + bounce(col, N, vP, shade) * vAo;
      vec3 r = reflect(-V, N);
      lit += wet * (pow(max(dot(r, cSun), 0.0), 24.0) * cSunCol * 0.35 * shade + skyGrad(vec3(r.x, abs(r.y), r.z)) * 0.12 * pow(1.0 - max(dot(N, V), 0.0), 2.0));
      /* light off the water under the overhangs, and the rim of the low Sun */
      lit += col * vec3(0.5, 0.25, 0.16) * cSunCol * 0.14 * max(-N.y, 0.0) * smoothstep(30.0, 2.0, vP.y);
      lit += cSunCol * (col + 0.03) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * pow(toSun(-V), 2.0) * 1.5 * vAo;
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;

  /* ---------------- trees and grass ---------------- */
  const LEAF_V = `
    attribute vec3 color; attribute vec2 card; attribute vec4 aTint;
    varying vec3 vP, vN, vC; varying vec2 vCard; varying vec3 vTint; varying float vShade, vWood;
    uniform float cTime;
    void main(){
      vec4 w = vec4(position, 1.0); vec3 n = normal;
    #ifdef USE_INSTANCING
      w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
    #endif
      w = modelMatrix * w; vN = normalize(mat3(modelMatrix) * n);
      float sway = uv.x < 0.5 ? uv.y : 0.0;
      w.x += sin(cTime * 1.4 + w.z * 0.13 + w.y * 0.4) * sway * 0.16; w.z += cos(cTime * 1.1 + w.x * 0.11) * sway * 0.14;
      vP = w.xyz; vC = color; vCard = card; vTint = aTint.rgb; vShade = aTint.w; vWood = step(1.5, uv.x);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const LEAF_F = `
    uniform sampler2D cLeaf;
    varying vec3 vP, vN, vC; varying vec2 vCard; varying vec3 vTint; varying float vShade, vWood;
    void main(){
      vec3 toEye = cameraPosition - vP; float dist = length(toEye); vec3 V = toEye / dist;
      float tone = 1.0;
      if (vCard.x > -0.5) {
        vec2 uv = vec2(vCard.x * 0.5, vCard.y);
        vec4 t = texture2D(cLeaf, uv);
        /* far away the small leaves average out; keep the crowns full */
        float grow = clamp(max(length(dFdx(uv * vec2(512.0, 256.0))), length(dFdy(uv * vec2(512.0, 256.0)))) / 8.0, 0.0, 1.0);
        if (t.a < mix(0.5, 0.33, grow)) discard;
        /* a card seen edge on would be a line: let it go */
        vec3 face = normalize(cross(dFdx(vP), dFdy(vP)));
        if (abs(dot(face, V)) < 0.14) discard;
        tone = 0.55 + 0.75 * t.r;
      }
      vec3 N = normalize(vN);
      float nl = dot(N, cSun), ao = vC.r;
      vec3 col = vWood > 0.5 ? vC * 0.9 : vTint * tone * (0.9 + 0.2 * texture2D(cNoise, vP.xz * 0.31 + vP.y * 0.17).g);
      float occ = vWood > 0.5 ? 0.6 : 0.25 + 0.85 * ao;
      float direct = clamp(nl * 0.75 + 0.25, 0.0, 1.0) * (vWood > 0.5 ? 0.7 : smoothstep(0.1, 0.75, ao) * 1.1);
      float shade = vShade * shipShade(vP);
      vec3 lit = col * (cSunCol * direct * shade + mix(cGnd * 1.3, cAmb, N.y * 0.5 + 0.5) * occ);
      if (vWood < 0.5) {
        /* leaves glow when the Sun is behind them */
        float back = pow(toSun(-V), 4.0);
        lit += col * col * 2.4 * cSunCol * back * shade * (0.25 + 0.75 * ao);
        lit += col * cSunCol * vec3(0.20, 0.16, 0.07) * pow(toSun(-V), 2.0) * shade * ao;
        lit += col * cSunCol * 0.16 * pow(1.0 - abs(dot(N, V)), 2.0) * clamp(nl + 0.6, 0.0, 1.0) * shade * ao;
      }
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;

  /* ---------------- the sea ---------------- */
  const SWELL = `
    /* long swells rolling in, and near the shore the surf that follows the line of the coast.
       The noise that varies slowly is read once (seaKey) and shared by the three heights a normal needs */
    struct Sea { vec2 warp; float gain, along, surf, gate, swash; };
    Sea seaKey(vec2 p){
      Sea k;
      k.warp = (texture2D(cNoise, p * 0.0041).rg - 0.5) * 26.0;
      k.gain = 0.7 + 0.6 * texture2D(cNoise, p * 0.0027 + 0.4).r;
      k.along = texture2D(cNoise, vec2(p.y * 0.0047, 0.73)).r * 34.0 + (texture2D(cNoise, p * 0.019).g - 0.5) * 6.0;
      k.surf = smoothstep(0.25, 0.62, texture2D(cNoise, vec2(p.y * 0.0093, 0.27)).r + 0.12);
      k.gate = smoothstep(0.30, 0.50, texture2D(cNoise, p * vec2(0.011, 0.0093)).r + 0.18);
      k.swash = 2.2 * texture2D(cNoise, vec2(-p.y * 0.0031, 0.3)).r;
      return k;
    }
    /* p: world x, z; m: the map there. Gives height; crest is how much the top is breaking */
    float sea(vec2 p, vec4 m, Sea k, out float crest){
      float depth = max(-m.r, 0.0), off = -m.b, t = cTime;
      vec2 q = p + k.warp;
      float h = sin(dot(q, vec2(0.096, 0.030)) - t * 1.02) * 0.46;
      h += sin(dot(q, vec2(0.141, -0.092)) - t * 1.29 + 1.7) * 0.26;
      #ifndef CHEAP
      h += sin(dot(q, vec2(0.21, 0.17)) - t * 1.63 + 4.0) * 0.13;
      #endif
      h *= smoothstep(1.0, 9.0, depth) * k.gain;
      /* breakers: a steep face towards the land, a long back to sea */
      float ph = fract((off + t * 4.6 + k.along) / 27.0);
      float shape = ph < 0.16 ? smoothstep(0.0, 0.16, ph) : pow(1.0 - (ph - 0.16) / 0.84, 2.4);
      float zone = smoothstep(62.0, 30.0, off) * smoothstep(0.5, 5.0, off) * step(0.0, off);
      float broke = smoothstep(19.0, 11.0, off);
      h += shape * (0.7 + 1.7 * smoothstep(55.0, 22.0, off)) * (1.0 - 0.72 * broke) * k.surf * zone;
      crest = zone * smoothstep(0.07, 0.15, ph) * smoothstep(0.48, 0.16, ph) * smoothstep(42.0, 26.0, off) * k.gate;
      crest = max(crest, zone * broke * smoothstep(0.75, 0.1, ph) * 0.8);
      /* the thin sheet that runs up the sand and drains */
      float run = fract((t * 0.82 - p.y * 0.031 + k.swash + p.x * 0.02) / 6.2832);
      float level = 0.10 + 0.95 * smoothstep(0.0, 0.32, run) * (1.0 - smoothstep(0.32, 1.0, run));
      return mix(h, level, smoothstep(9.0, 1.0, off));
    }`;
  const WATER_V = `
    uniform float cTime; uniform vec2 cOrg; uniform vec3 cShip; uniform sampler2D cNoise, cMap;
    vec4 land(vec2 xz){ return texture2D(cMap, vec2((xz.x - cOrg.x - (${f(MAP.u0)})) / ${f(MAP.u1 - MAP.u0)}, (cOrg.y - xz.y - (${f(MAP.s0)})) / ${f(MAP.s1 - MAP.s0)})); }
    ${SWELL}
    varying vec3 vP;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0);
      float l = length(w.xz - cameraPosition.xz), crest;
      vec4 m = land(w.xz);
      w.y = sea(w.xz, m, seaKey(w.xz), crest) * smoothstep(900.0, 350.0, l);
      vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const WATER_F = `
    uniform sampler2D cWave, cFoam;
    ${SWELL}
    ${CLOUDS}
    varying vec3 vP;
    vec2 slope(vec2 p, float size, vec2 drift, float turn){
      float c = cos(turn), s = sin(turn); mat2 M = mat2(c, s, -s, c);
      vec2 d = texture2D(cWave, M * p / size + drift * cTime / size).rg - 0.5;
      return d * M;
    }
    void main(){
      vec3 toEye = cameraPosition - vP; float dist = length(toEye); vec3 V = toEye / dist;
      vec4 m = land(vP.xz);
      float depth = vP.y - m.r;
      if (depth < -0.06 && dist < 700.0) discard;
      float crest, c2, e = max(0.6, dist * 0.004);
      Sea k = seaKey(vP.xz);
      float h0 = sea(vP.xz, m, k, crest), hx = sea(vP.xz + vec2(e, 0.0), land(vP.xz + vec2(e, 0.0)), k, c2), hz = sea(vP.xz + vec2(0.0, e), land(vP.xz + vec2(0.0, e)), k, c2);
      float flatten = smoothstep(1400.0, 250.0, dist);
      vec3 N = normalize(vec3(-(hx - h0) / e * flatten, 1.0, -(hz - h0) / e * flatten));
      /* wind patches: rough streaks and glassy lanes */
      float wind = 0.35 + 1.3 * smoothstep(0.32, 0.68, texture2D(cNoise, vP.xz * vec2(0.0019, 0.0047) + vec2(cTime * 0.004, 0.0)).r);
      vec2 d = slope(vP.xz, 71.0, vec2(2.1, 1.3), 0.0) * 0.50;
      d += slope(vP.xz, 23.0, vec2(-1.1, 1.6), 1.93) * 0.42 * wind;
      #ifndef CHEAP
      d += slope(vP.xz, 7.3, vec2(0.9, 0.7), 4.1) * 0.36 * wind * smoothstep(520.0, 90.0, dist);
      d += slope(vP.xz, 2.3, vec2(-0.5, 0.4), 2.6) * 0.20 * wind * smoothstep(150.0, 30.0, dist);
      #endif
      float calm = smoothstep(1.5, 9.0, -m.b) * 0.75 + 0.25;
      N = normalize(N + vec3(-d.x, 0.0, -d.y) * calm);
      vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.012; R = normalize(R);
      float fr = 0.022 + 0.978 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
      fr = mix(fr, min(fr, 0.62), smoothstep(100.0, 900.0, dist));
      vec3 refl = skyGrad(R);
      #ifndef CHEAP
      refl = clouds(R, refl, 0.0);
      #endif
      refl = hole(R, refl);
      /* the cliffs and woods stand in the water */
      #ifndef CHEAP
      if (m.b > -90.0 && dist < 900.0) {
        float hit = 0.0, step1 = 5.0; vec3 q = vP;
        for (int i = 0; i < 7; i++) { q += R * step1; step1 *= 1.45; vec4 l = land(q.xz); if (l.r > q.y + 0.6 && l.r > 3.0) { hit = smoothstep(0.0, 3.0, l.r - q.y); break; } }
        if (hit > 0.0) refl = mix(refl, haze(vec3(0.050, 0.030, 0.022) + cSunCol * 0.012 * texture2D(cNoise, q.xz * 0.02).r, q), hit * 0.88);
      }
      #endif
      /* into the water: deep blue green, and the light that comes through the thin top of a wave */
      vec3 deep = vec3(0.004, 0.022, 0.032) * (cAmb * 3.0 + cSunCol * 0.45);
      float thin = clamp(h0 * 0.55 + 0.15, 0.0, 1.0) * pow(toSun(-V), 2.0);
      deep += vec3(0.015, 0.155, 0.12) * cSunCol * thin * 0.30 + vec3(0.004, 0.030, 0.030) * clamp(h0, 0.0, 1.5) * cSunCol * 0.3;
      /* the sand shows through where it is shallow */
      float clear = exp(-max(depth, 0.0) * 0.85);
      vec3 bed = vec3(0.105, 0.075, 0.048) * (cAmb + cSunCol * cSun.y * 1.6) * (0.7 + 0.6 * texture2D(cNoise, vP.xz * 0.11 + N.xz * 0.2).g);
      deep = mix(deep, bed + vec3(0.0, 0.012, 0.010), clear * 0.85);
      vec3 col = mix(deep, refl, fr);
      /* the path of the Sun: a broad glow of many small mirrors and hard sparks in it */
      float shade = mix(1.0, m.g, smoothstep(120.0, 20.0, -m.b)) * shipShade(vP);
      vec3 H = normalize(V + cSun);
      float nh = max(dot(N, H), 0.0), rough = 0.0016 + 0.010 * smoothstep(80.0, 2500.0, dist);
      float a2 = rough, den = nh * nh * (a2 - 1.0) + 1.0;
      float spec = a2 / (3.14159 * den * den);
      #ifndef CHEAP
      float spark = texture2D(cWave, vP.xz / 3.7 + vec2(cTime * 0.11, 0.0)).b * texture2D(cWave, vP.xz / 5.9 - vec2(0.0, cTime * 0.13)).b;
      #else
      float spark = texture2D(cWave, vP.xz / 4.3 + vec2(cTime * 0.11, 0.0)).b; spark *= spark;
      #endif
      col += cSunCol * min(spec * 0.028, 5.0) * (0.35 + 3.4 * smoothstep(0.30, 0.55, spark)) * shade;
      /* even a flat far sea carries the glitter down to the horizon */
      vec2 sa = normalize(-V.xz), sb = normalize(cSun.xz);
      float lane = pow(max(dot(sa, sb), 0.0), 60.0) * smoothstep(150.0, 1200.0, dist);
      col += cSunCol * lane * (0.10 + 0.9 * smoothstep(0.34, 0.6, texture2D(cNoise, vec2(vP.x * 0.011, vP.z * 0.043 + cTime * 0.03)).g)) * 0.24;
      /* ---- foam ---- */
      vec2 drift = vec2(cTime * 0.35, 0.0);
      vec4 f1 = texture2D(cFoam, (vP.xz + drift) / 11.0 + d * 0.10), f2 = texture2D(cFoam, (vP.xz - drift * 0.6) / 4.3 + d * 0.16);
      #ifndef CHEAP
      vec4 f3 = texture2D(cFoam, vP.xz / 29.0 + 0.3);
      #else
      vec4 f3 = f1.gbra;
      #endif
      float lace = f1.r * 0.55 + f2.g * 0.45;
      float amt = crest;
      /* lines of old foam drifting in the surf, and the white round every rock that stands in the water */
      amt = max(amt, smoothstep(42.0, 6.0, -m.b) * smoothstep(0.52, 0.78, f3.b) * 0.55);
      float ring = smoothstep(7.5, 0.5, -m.b + (f3.b - 0.5) * 7.0) * (0.55 + 0.45 * sin(cTime * 1.7 + vP.x * 0.21 + vP.z * 0.17));
      amt = max(amt, ring);
      amt = max(amt, smoothstep(0.55, 0.02, depth) * (0.25 + 0.75 * smoothstep(0.30, 0.66, f3.b * 0.6 + f1.b * 0.4)));
      /* white horses far out */
      amt = max(amt, smoothstep(0.80, 0.90, texture2D(cNoise, vP.xz * 0.013 + cTime * 0.006).g * 0.6 + f3.b * 0.4) * 0.5 * smoothstep(20.0, 60.0, -m.b) * (wind - 0.5));
      amt = clamp(amt, 0.0, 1.0);
      if (amt > 0.01) {
        float a = smoothstep(1.02 - amt, 1.34 - amt, lace * 0.72 + f2.b * 0.42);
        a = max(a, smoothstep(0.82, 1.0, amt) * smoothstep(0.15, 0.55, f2.b * 0.6 + lace * 0.6));
        vec3 fn = normalize(N + vec3(f2.g - 0.5, 0.0, f1.g - 0.5) * 0.9);
        vec3 white = vec3(0.86, 0.82, 0.80) * (cAmb * 1.45 + cSunCol * (0.10 + 0.34 * clamp(dot(fn, cSun) * 0.8 + 0.3, 0.0, 1.0)) * shade) * (0.72 + 0.45 * f2.b);
        col = mix(col, white, a * 0.95);
      }
      col *= mix(1.0, shipShade(vP), 0.6);
      vec3 out1 = haze(col, vP);
      /* the far edge of the sea melts into the horizon */
      out1 = mix(out1, horizonCol(-V) * 0.72, smoothstep(3500.0, 7800.0, dist));
      gl_FragColor = vec4(out1, 1.0);${END}
    }`;

  /* a polar sheet of water round the camera, fine near and coarse far */
  function waterGeometry(low) {
    const A = low ? 112 : 160, rings = [0];
    for (let r = 4; r < 9000; r += Math.max(low ? 3 : 2.3, r * (low ? 0.068 : 0.052))) rings.push(r);
    rings.push(9000);
    const P = new Float32Array(rings.length * A * 3), idx = [];
    rings.forEach((r, j) => { for (let i = 0; i < A; i++) { const a = (i + (j % 2) * 0.5) / A * Math.PI * 2; P.set([Math.sin(a) * r, 0, -Math.cos(a) * r], (j * A + i) * 3); } });
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A, c = a + A, d = b + A; idx.push(a, b, c, b, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setIndex(idx); return g;
  }

  /* ---------------- the far mountain with snow, and ranges behind the hills ---------------- */
  function mountain(R, H, seed, nA, nR) {
    const P = [], idx = [];
    for (let j = 0; j <= nR; j++) for (let i = 0; i < nA; i++) {
      const a = i / nA * Math.PI * 2, k = j / nR, ridge = 1 - Math.abs(G.fbm(i / nA * 11 + seed, k * 2.2) * 2 - 1), ridge2 = 1 - Math.abs(G.noise(i / nA * 37 + seed, k * 9) * 2 - 1);
      const rr = R * k * (0.75 + 0.5 * G.noise(i / nA * 7 + seed * 3, 4));
      let y = H * Math.pow(1 - k, 1.45) * (1 + (ridge * 0.55 - 0.3 + (ridge2 - 0.5) * 0.14) * Math.min(1, k * 4)) + H * 0.05 * (G.noise(i / nA * 61, k * 23 + seed) - 0.5) * (j ? 1 : 0);
      if (j === 1) y = H * 0.9 * (0.9 + 0.2 * G.noise(i * 0.4, seed));
      P.push(Math.cos(a) * rr, Math.max(-20, y), Math.sin(a) * rr * 0.8);
    }
    for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) { const a = j * nA + i, b = j * nA + (i + 1) % nA, c = a + nA, d = b + nA; idx.push(a, b, c, b, d, c); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const PEAK_F = `
    uniform float uSnow, uAir; varying vec3 vP, vN;
    void main(){
      vec3 V = normalize(cameraPosition - vP);
      vec3 F = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(F, V) < 0.0) F = -F;
      vec3 N = normalize(mix(normalize(vN), F, 0.55)); if (dot(N, V) < -0.2) N = F;
      vec4 a = texture2D(cNoise, vP.xz * 0.0031 + vP.y * 0.0007), b = texture2D(cNoise, vec2(vP.x + vP.z, vP.y * 2.4) * 0.0047);
      vec3 rock = mix(vec3(0.060, 0.048, 0.058), vec3(0.17, 0.11, 0.09), b.r) * (0.6 + 0.8 * a.g);
      vec3 woods = mix(vec3(0.030, 0.045, 0.024), vec3(0.24, 0.10, 0.015), smoothstep(0.4, 0.65, texture2D(cNoise, vP.xz * 0.0057).r)) * (0.6 + 0.8 * a.g);
      vec3 col = mix(woods, rock, smoothstep(180.0, 300.0, vP.y + (a.r - 0.5) * 260.0));
      float snow = uSnow * smoothstep(-60.0, 90.0, vP.y - 470.0 + (a.r - 0.5) * 330.0 + (b.g - 0.5) * 210.0 + (N.y - 0.55) * 340.0);
      col = mix(col, vec3(0.80, 0.82, 0.88), snow);
      float nl = dot(N, cSun);
      vec3 lit = col * (cSunCol * vec3(1.0, 0.86, 0.8) * clamp(nl * 0.85 + 0.15, 0.0, 1.0) * 0.95 + mix(cGnd, cAmb, N.y * 0.5 + 0.5) * 1.15);
      /* a great deal of air between: thicker at the foot */
      float k = clamp(uAir + 0.45 * exp(-max(vP.y, 0.0) / 150.0), 0.0, 0.93);
      vec3 dir = -V;
      lit = mix(lit, mix(cCool, cWarm, pow(toSun(dir), 2.0)) * 0.80 + cSunCol * pow(toSun(dir), 6.0) * 0.10, k);
      gl_FragColor = vec4(lit, 1.0);${END}
    }`;

  /* ---------------- soft things in the air: spray, mist ---------------- */
  function puffs(n) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(n * 4), look = new Float32Array(n * 4);
    g.setAttribute("aAt", new T.InstancedBufferAttribute(at, 4)); g.setAttribute("aLook", new T.InstancedBufferAttribute(look, 4));
    const m = new T.Mesh(g, shader(`
      attribute vec4 aAt, aLook; varying vec2 v; varying vec4 vL; varying vec3 vW;
      void main(){ v = position.xy; vL = aLook; vW = aAt.xyz; vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); mv.xy += position.xy * aAt.w * vec2(1.0, aLook.y); gl_Position = projectionMatrix * mv; }`, `
      varying vec2 v; varying vec4 vL; varying vec3 vW;
      void main(){ vec4 t = texture2D(cNoise, v * 0.23 + vW.xz * 0.013 + vec2(cTime * 0.011, -cTime * 0.02 * vL.z));
        float d = distance(vW, cameraPosition), a = smoothstep(1.0, 0.1, length(v) + (t.r - 0.5) * 1.1 + (t.g - 0.5) * 0.7) * vL.x * smoothstep(8.0, 40.0, d);
        if (a < 0.005) discard;
        vec3 dir = (vW - cameraPosition) / d;
        vec3 c = cAmb * 1.3 + cSunCol * (0.22 + 0.6 * pow(toSun(dir), 4.0));
        gl_FragColor = vec4(haze(c, vW), a);${END} }`, { transparent: true, depthWrite: false }));
    m.frustumCulled = false; m.renderOrder = 20; g.instanceCount = 0;
    m.clear = () => { g.instanceCount = 0; };
    m.put = (x, y, z, size, alpha, tall, rise) => { const i = g.instanceCount; if (i >= n) return; at.set([x, y, z, size], i * 4); look.set([alpha, tall, rise, 0], i * 4); g.instanceCount = i + 1; };
    m.done = () => { g.attributes.aAt.needsUpdate = true; g.attributes.aLook.needsUpdate = true; };
    return m;
  }

  /* ---------------- birds: gulls near, a skein of geese high up ---------------- */
  function birds(n) {
    const g = new T.InstancedBufferGeometry();
    /* two wings of two panels, a body */
    const P = [], wing = [];
    const tri = (a, b, c) => { for (const p of [a, b, c]) { P.push(p[0], p[1], p[2]); wing.push(Math.abs(p[0])); } };
    for (const s of [-1, 1]) {
      tri([0, 0, -0.16], [s * 0.55, 0.02, -0.2], [s * 0.5, 0.02, 0.1]); tri([0, 0, -0.16], [s * 0.5, 0.02, 0.1], [0, 0, 0.18]);
      tri([s * 0.55, 0.02, -0.2], [s * 1.15, 0, 0.12], [s * 0.5, 0.02, 0.1]);
    }
    tri([0, 0.08, -0.42], [-0.09, 0, -0.1], [0.09, 0, -0.1]); tri([0.09, 0, -0.1], [-0.09, 0, -0.1], [0, 0, 0.46]);
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("aWing", new T.Float32BufferAttribute(wing, 1));
    const at = new Float32Array(n * 4), way = new Float32Array(n * 4);
    g.setAttribute("aAt", new T.InstancedBufferAttribute(at, 4)); g.setAttribute("aWay", new T.InstancedBufferAttribute(way, 4));
    const m = new T.Mesh(g, shader(`
      attribute float aWing; attribute vec4 aAt, aWay; uniform float cTime; varying vec3 vP; varying float vW;
      void main(){
        vec3 p = position;
        float beat = sin(cTime * (5.0 + aWay.y * 2.0) + aWay.z) * smoothstep(-0.2, 0.5, sin(cTime * 0.7 + aWay.z * 3.0));
        p.y += aWing * (beat * 0.42 + 0.06) - step(0.56, aWing) * (aWing - 0.55) * beat * 0.25;
        p *= aAt.w;
        float c = cos(aWay.x), s = sin(aWay.x); p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
        vP = p + aAt.xyz; vW = aWing; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`, `
      varying vec3 vP; varying float vW;
      void main(){
        vec3 V = normalize(cameraPosition - vP);
        vec3 col = mix(vec3(0.55, 0.52, 0.50), vec3(0.03, 0.025, 0.03), smoothstep(0.85, 1.05, vW)) * (cAmb * 1.1 + cSunCol * 0.25);
        col *= 1.0 - 0.75 * pow(toSun(-V), 2.0);
        gl_FragColor = vec4(haze(col, vP), 1.0);${END}
      }`, { side: T.DoubleSide }));
    m.frustumCulled = false; g.instanceCount = 0;
    m.clear = () => { g.instanceCount = 0; };
    m.put = (x, y, z, size, yaw, rate, phase) => { const i = g.instanceCount; if (i >= n) return; at.set([x, y, z, size], i * 4); way.set([yaw, rate, phase, 0], i * 4); g.instanceCount = i + 1; };
    m.done = () => { g.attributes.aAt.needsUpdate = true; g.attributes.aWay.needsUpdate = true; };
    return m;
  }

  /* a tuft of beach grass: bent blades from one root */
  function tuftGeometry() {
    const P = [], N = [], C1 = [], uv = [], card = [], idx = [];
    for (let i = 0; i < 11; i++) {
      const a = i * 2.39996, r = 0.05 + 0.3 * hash(i, 1), h = 0.55 + 0.65 * hash(i, 2), lean = 0.2 + 0.55 * hash(i, 3), w = 0.045 + 0.025 * hash(i, 4);
      const dx = Math.cos(a), dz = Math.sin(a), base = P.length / 3;
      for (let j = 0; j <= 2; j++) {
        const k = j / 2, x = dx * (r + lean * k * k * h), z = dz * (r + lean * k * k * h), y = h * k * (1 - 0.25 * lean * k), ww = w * (1 - k * 0.92);
        for (const s of [-1, 1]) { P.push(x - dz * ww * s, y, z + dx * ww * s); const n = new T.Vector3(dx * 0.4, 1, dz * 0.4).normalize(); N.push(n.x, n.y, n.z); C1.push(0.3 + 0.7 * k, 0, 0); uv.push(0, k * 0.8); card.push(-1, 0); }
      }
      for (let j = 0; j < 2; j++) { const q = base + j * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C1, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("card", new T.Float32BufferAttribute(card, 2)); g.setIndex(idx); return g;
  }
  /* the farthest trees: a few cut-out cards, so that the outline stays leafy and the crown has light and dark parts */
  function farTree(spire) {
    const P = [], N = [], C1 = [], card = [], idx = [];
    const add = (cx, cy, cz, yaw, w, h, shade, nx, ny, nz) => {
      const base = P.length / 3, ax = Math.cos(yaw) * w / 2, az = -Math.sin(yaw) * w / 2, n = new T.Vector3(nx, ny, nz).normalize();
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        P.push(cx + ax * (x * 2 - 1), cy + h * (y - 0.5), cz + az * (x * 2 - 1)); N.push(n.x, n.y, n.z);
        const k = shade * (0.8 + 0.35 * y); C1.push(k, k, k); card.push(x + (spire ? 1 : 0), y);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    if (spire) for (let i = 0; i < 3; i++) add(0, 10, 0, i * Math.PI / 3, 8.4, 19, [0.75, 0.55, 0.95][i], Math.sin(i * 2.1), 0.7, Math.cos(i * 2.1));
    /* five clumps: the top and the side towards the sky bright, the underside dark */
    else [[0, 11.6, 0, 8.4, 1.0], [2.9, 8.4, 0.8, 6.8, 0.55], [-2.8, 8.8, -1.0, 7.0, 0.8], [0.4, 7.4, -2.6, 6.4, 0.35], [-0.6, 7.8, 2.6, 6.6, 0.62]].forEach(([x, y, z, size, shade], i) => add(x, y, z, i * 1.9 + 0.4, size, size * 0.9, shade, x * 0.5, y - 8, z * 0.5 + 0.6));
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C1, 3));
    g.setAttribute("uv", new T.BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setAttribute("card", new T.Float32BufferAttribute(card, 2)); g.setIndex(idx); return g;
  }

  /* ---------------- the .skm models (a gzipped glb) ---------------- */
  function readGlb(buf) {
    const dv = new DataView(buf), jl = dv.getUint32(12, true), js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = 28 + jl;
    const TYPES = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 0], 5126: [Float32Array, 0] }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const read = (i, raw) => {
      const a = js.accessors[i], v = js.bufferViews[a.bufferView], [A, top] = TYPES[a.componentType], n = N[a.type], stride = (v.byteStride || n * A.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT;
      const src = new A(buf.slice(bin + (v.byteOffset || 0) + (a.byteOffset || 0), bin + (v.byteOffset || 0) + v.byteLength)), out = raw ? new A(a.count * n) : new Float32Array(a.count * n);
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const q = src[k * stride + c]; out[k * n + c] = a.normalized && !raw ? Math.max(-1, q / top) : q; }
      return { array: out, size: n };
    };
    const node = js.nodes.find((q) => q.mesh != null), pr = js.meshes[node.mesh].primitives[0], at = pr.attributes, t = node.translation || [0, 0, 0], sc = node.scale || [1, 1, 1];
    const pos = read(at.POSITION).array; for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * sc[i % 3] + t[i % 3];
    const g = new T.BufferGeometry(), count = pos.length / 3, attr = (name, arr, size) => g.setAttribute(name, new T.BufferAttribute(arr, size));
    attr("position", pos, 3); attr("normal", read(at.NORMAL).array, 3);
    const col = new Float32Array(count * 3); if (at.COLOR_0 != null) { const c = read(at.COLOR_0); for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) col[i * 3 + k] = c.array[i * c.size + k]; }
    attr("color", col, 3); attr("uv", at.TEXCOORD_0 != null ? read(at.TEXCOORD_0).array : new Float32Array(count * 2), 2);
    attr("card", at.TEXCOORD_1 != null ? read(at.TEXCOORD_1).array : new Float32Array(count * 2).fill(-1), 2);
    if (pr.indices != null) g.setIndex(new T.BufferAttribute(read(pr.indices, true).array, 1));
    g.computeBoundingSphere(); return g;
  }
  async function load(name) {
    const res = await fetch(DIR + name + ".skm"); if (!res.ok) throw new Error("model " + name);
    return readGlb(await window.SkyCraftFiles.unpack(await res.arrayBuffer()));
  }

  /* many copies of one thing, filled again as the ship moves */
  class Pool {
    constructor(parent, geo, mat, cap, tinted) {
      this.cap = cap;
      if (tinted) { geo = geo.clone(); this.tint = new T.InstancedBufferAttribute(new Float32Array(cap * 4), 4); geo.setAttribute("aTint", this.tint); }
      this.mesh = new T.InstancedMesh(geo, mat, cap); this.mesh.frustumCulled = false; this.mesh.count = 0; parent.add(this.mesh);
    }
    reset() { this.mesh.count = 0; }
    add(mat16, o, tint, t) { const i = this.mesh.count; if (i >= this.cap) return false; const a = this.mesh.instanceMatrix.array; for (let k = 0; k < 16; k++) a[i * 16 + k] = mat16[o + k]; if (this.tint) { const d = this.tint.array; d[i * 4] = tint[t]; d[i * 4 + 1] = tint[t + 1]; d[i * 4 + 2] = tint[t + 2]; d[i * 4 + 3] = tint[t + 3]; } this.mesh.count = i + 1; return true; }
    done() { this.mesh.visible = this.mesh.count > 0; this.mesh.instanceMatrix.needsUpdate = true; if (this.tint) this.tint.needsUpdate = true; }
  }
  const M4 = new T.Matrix4(), P3 = new T.Vector3(), Q4 = new T.Quaternion(), E3 = new T.Euler(0, 0, 0, "YXZ"), S3 = new T.Vector3();
  const compose = (x, y, z, yaw, sx, sy, sz, pitch, roll) => { P3.set(x, y, z); E3.set(pitch || 0, yaw || 0, roll || 0); Q4.setFromEuler(E3); S3.set(sx, sy, sz); return M4.compose(P3, Q4, S3).elements; };

  /* a list of placed things, sorted by s, with ready matrices */
  class Field {
    constructor() { this.items = []; }
    put(s, u, y, yaw, sx, sy, kind, tint, pitch, roll) { this.items.push({ s, u, y, yaw, sx, sy, kind, tint: tint || [1, 1, 1, 1], pitch: pitch || 0, roll: roll || 0 }); }
    bake() {
      const it = this.items.sort((a, b) => a.s - b.s), n = it.length;
      this.n = n; this.s = new Float32Array(n); this.u = new Float32Array(n); this.kind = new Uint8Array(n); this.m = new Float32Array(n * 16); this.t = new Float32Array(n * 4);
      it.forEach((o, i) => { this.s[i] = o.s; this.u[i] = o.u; this.kind[i] = o.kind; this.m.set(compose(o.u, o.y, -o.s, o.yaw, o.sx, o.sy, o.sx, o.pitch, o.roll), i * 16); this.t.set(o.tint, i * 4); });
      this.items = null; return this;
    }
    from(s) { let lo = 0, hi = this.n; while (lo < hi) { const m = (lo + hi) >> 1; if (this.s[m] < s) lo = m + 1; else hi = m; } return lo; }
  }

  /* ---------------- the light by story second ---------------- */
  const lin = (r, g, b) => [r, g, b];
  const SUN_AT = (az, el) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  /* az: left of ahead is negative */
  const KEYS = [
    { t: 150, dir: SUN_AT(-0.56, 0.215), sun: lin(3.9, 2.35, 1.12), zen: lin(0.028, 0.075, 0.27), mid: lin(0.15, 0.245, 0.47), warm: lin(0.82, 0.34, 0.10), cool: lin(0.23, 0.24, 0.43), amb: lin(0.17, 0.23, 0.42), gnd: lin(0.13, 0.085, 0.065), exp: 0.95, hole: 0, dusk: 0 },
    { t: 214, dir: SUN_AT(-0.56, 0.175), sun: lin(3.9, 2.1, 0.92), zen: lin(0.040, 0.085, 0.27), mid: lin(0.14, 0.21, 0.43), warm: lin(0.88, 0.29, 0.075), cool: lin(0.22, 0.21, 0.41), amb: lin(0.17, 0.215, 0.41), gnd: lin(0.14, 0.08, 0.06), exp: 0.95, hole: 0, dusk: 0.1 },
    { t: 228, dir: SUN_AT(-0.56, 0.075), sun: lin(2.8, 1.02, 0.42), zen: lin(0.018, 0.034, 0.14), mid: lin(0.10, 0.12, 0.27), warm: lin(0.82, 0.23, 0.10), cool: lin(0.17, 0.13, 0.28), amb: lin(0.10, 0.12, 0.27), gnd: lin(0.08, 0.04, 0.04), exp: 1.1, hole: 0.25, dusk: 0.6 },
    { t: 240, dir: SUN_AT(-0.56, 0.035), sun: lin(1.7, 0.52, 0.26), zen: lin(0.008, 0.015, 0.075), mid: lin(0.05, 0.055, 0.16), warm: lin(0.50, 0.12, 0.085), cool: lin(0.09, 0.065, 0.17), amb: lin(0.065, 0.075, 0.19), gnd: lin(0.05, 0.025, 0.03), exp: 1.18, hole: 1, dusk: 1 },
  ];
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  function coastLight(t) {
    let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = clamp((t - a.t) / (b.t - a.t), 0, 1), dir = mix3(a.dir, b.dir, k), l = Math.hypot(...dir);
    const o = { dir: dir.map((v) => v / l), exposure: lerp(a.exp, b.exp, k), hole: smooth(225, 239, t), dusk: lerp(a.dusk, b.dusk, k), den: 0.00016 };
    for (const key of ["sun", "zen", "mid", "warm", "cool", "amb", "gnd"]) o[key] = mix3(a[key], b[key], k);
    o.fog = o.cool;
    return o;
  }

  const CHUNK = 128, S0 = -640, S1 = 5200;
  /* the palette of the autumn wood, linear */
  const LEAVES = [[0.60, 0.175, 0.012], [0.42, 0.075, 0.008], [0.72, 0.36, 0.018], [0.27, 0.030, 0.008], [0.55, 0.27, 0.016], [0.16, 0.17, 0.022]];
  const NEEDLES = [[0.030, 0.070, 0.030], [0.020, 0.052, 0.034], [0.052, 0.088, 0.028]];

  /* both worlds build at once and share these */
  let painted = null;
  const textures = () => painted || (painted = (async () => {
    C.cNoise.value = noiseTexture(); await tick();
    C.cWave.value = waveTexture(); await tick();
    C.cFoam.value = foamTexture(); await tick();
    C.cSand.value = sandTexture(); await tick();
    C.cRock.value = rockTexture(); await tick();
    C.cLeaf.value = leafTexture();
  })());

  class Coast {
    constructor(scene, Q) {
      this.q = Q || {}; this.low = !!this.q.low; this.group = new T.Group(); this.group.visible = false; scene.add(this.group);
      this.chunks = new Map(); this.planted = -1e9; this.built = false; this.exposure = 1;
    }
    get visible() { return this.group.visible; }
    set visible(v) { this.group.visible = !!v; }
    light(t) { return coastLight(t); }

    async build() {
      await textures();
      if (!U.uNoise.value) U.uNoise.value = C.cNoise.value;
      this.map(); await tick();
      const names = ["worm_maple", "worm_aspen", "worm_fir", "worm_stack_tall", "worm_stack_squat", "worm_stack_broken", "worm_stack_double", "worm_arch_thick", "worm_arch_lintel", "worm_boulder", "worm_drift"], full = {}, lo = {};
      await Promise.all(names.map(async (n) => { [full[n], lo[n]] = await Promise.all([load(n), load(n + "_low")]); }));
      this.full = full; this.lo = lo;

      this.sky = skyMesh(this.low); this.group.add(this.sky);
      this.landMat = shader(LAND_V, LAND_F, { side: T.DoubleSide });
      this.rockMat = shader(ROCK_V, ROCK_F, { side: T.DoubleSide });
      this.woodMat = shader(ROCK_V, ROCK_F, { side: T.DoubleSide, defines: { WOOD: "" } });
      this.leafMat = shader(LEAF_V, LEAF_F, { side: T.DoubleSide });
      this.water = new T.Mesh(waterGeometry(this.low), new T.ShaderMaterial({ uniforms: uni(), vertexShader: WATER_V, fragmentShader: "precision highp float;\n" + AIR + WATER_F, extensions: { derivatives: true }, side: T.DoubleSide, defines: this.low ? { CHEAP: "" } : {} }));
      this.water.frustumCulled = false; this.water.renderOrder = 1; this.group.add(this.water);
      this.scenery = new T.Group(); this.group.add(this.scenery);
      this.rocks(); this.peaks(); this.forest(); await tick(); this.shore();
      this.spray = puffs(this.low ? 90 : 200); this.group.add(this.spray);
      this.flock = birds(this.low ? 40 : 90); this.group.add(this.flock);
      this.built = true;
    }

    /* ---- one picture of the whole coast from above: height, sunlight, distance to the waterline ---- */
    map() {
      const { w, h, u0, u1, s0, s1 } = MAP, du = (u1 - u0) / w, ds = (s1 - s0) / h;
      const H = new Float32Array(w * h), lit = new Float32Array(w * h), shade = new Float32Array(w * h).fill(1);
      for (let j = 0; j < h; j++) { const s = s0 + (j + 0.5) * ds; for (let i = 0; i < w; i++) H[j * w + i] = G.coast(u0 + (i + 0.5) * du, s); }
      /* what stands in the water counts as land for the surf, and casts a shadow */
      const solid = new Float32Array(H);
      const disc = (u, s, r, top, arr) => { for (let j = Math.floor((s - r - s0) / ds); j <= (s + r - s0) / ds; j++) for (let i = Math.floor((u - r - u0) / du); i <= (u + r - u0) / du; i++) { if (i < 0 || j < 0 || i >= w || j >= h) continue; if (Math.hypot(u0 + (i + 0.5) * du - u, s0 + (j + 0.5) * ds - s) < r) arr[j * w + i] = Math.max(arr[j * w + i], top); } };
      const feet = [];
      for (const [u, s, kind, size, turn] of G.STACK_AT.concat(G.ARCH_AT)) {
        const arch = kind.startsWith("arch");
        for (const strand of G.SHAPES[kind]) {
          if (strand[0][1] > 0) continue;
          const x = strand[1][0] * size, pu = u + x * Math.cos(turn), ps = s + x * Math.sin(turn), r = strand[1][2] * size;
          feet.push([pu, ps, r]);
          disc(pu, ps, r * 0.95, (arch ? 24 : Math.max(...strand.map((p) => p[1]))) * size, solid);
        }
      }
      this.feet = feet;
      /* march towards the Sun over the grid */
      const dir = coastLight(190).dir, flat = Math.hypot(dir[0], dir[2]), su = dir[0] / flat, ss = -dir[2] / flat, rise = dir[1] / flat;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const at = j * w + i, u = u0 + (i + 0.5) * du, s = s0 + (j + 0.5) * ds, y = Math.max(0, H[at]);
        let k = 1;
        for (let d = 5; d < 620 && k > 0; d *= 1.22) {
          const x = Math.floor((u + su * d - u0) / du), z = Math.floor((s + ss * d - s0) / ds);
          if (x < 0 || z < 0 || x >= w || z >= h) break;
          const over = solid[z * w + x] - (y + 0.6 + d * rise);
          if (over > 0) k = Math.min(k, 1 - clamp(over / (1.5 + d * 0.03), 0, 1));
        }
        lit[at] = 0.04 + 0.96 * k;
      }
      /* distance to the waterline, in two sweeps */
      const far = 1e6, dist = (inside) => {
        const D = new Float32Array(w * h); for (let k = 0; k < D.length; k++) D[k] = (solid[k] > 0) === inside ? far : 0;
        const dg = Math.hypot(du, ds), pass = (from, step) => {
          for (let n = 0; n < h; n++) { const j = from ? h - 1 - n : n; for (let m = 0; m < w; m++) { const i = from ? w - 1 - m : m, at = j * w + i; let v = D[at]; if (!v) continue; const jj = j - step, ii = i - step; if (ii >= 0 && ii < w) v = Math.min(v, D[at - step] + du); if (jj >= 0 && jj < h) { v = Math.min(v, D[jj * w + i] + ds); if (ii >= 0 && ii < w) v = Math.min(v, D[jj * w + ii] + dg); const o = i + step; if (o >= 0 && o < w) v = Math.min(v, D[jj * w + o] + dg); } D[at] = v; } }
        };
        pass(false, 1); pass(true, -1); return D;
      };
      const out = dist(false), inn = dist(true);
      this.grid = { H, lit, shade, du, ds, dir: [su, ss, rise] };
      this.signed = new Float32Array(w * h);
      for (let k = 0; k < w * h; k++) this.signed[k] = solid[k] > 0 ? Math.min(300, inn[k]) : -Math.min(300, out[k]);
      this.data = new Uint16Array(w * h * 4);
      const half = T.DataUtils.toHalfFloat;
      for (let k = 0; k < w * h; k++) { this.data[k * 4] = half(H[k]); this.data[k * 4 + 1] = half(lit[k]); this.data[k * 4 + 2] = half(this.signed[k]); this.data[k * 4 + 3] = half(1); }
      const tex = this.tex = new T.DataTexture(this.data, w, h, T.RGBAFormat, T.HalfFloatType); tex.magFilter = tex.minFilter = T.LinearFilter; tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping; tex.needsUpdate = true; C.cMap.value = tex;
    }
    at(arr, u, s) { const { w, h, u0, s0 } = MAP, g = this.grid, i = clamp(Math.floor((u - u0) / g.du), 0, w - 1), j = clamp(Math.floor((s - s0) / g.ds), 0, h - 1); return arr[j * w + i]; }
    /* a long soft shadow on the ground from something h tall standing at u, s */
    stamp(u, s, r, tall, dark) {
      const { w, h, u0, s0 } = MAP, g = this.grid, [su, ss, rise] = g.dir, len = Math.min(110, tall / rise * 0.8), steps = Math.max(1, Math.ceil(len / (r * 0.8)));
      for (let k = 0; k <= steps; k++) {
        const d = len * k / steps, cu = u - su * d, cs = s - ss * d, rr = r * (1 - 0.35 * k / steps);
        for (let j = Math.floor((cs - rr - s0) / g.ds); j <= (cs + rr - s0) / g.ds; j++) for (let i = Math.floor((cu - rr - u0) / g.du); i <= (cu + rr - u0) / g.du; i++) {
          if (i < 0 || j < 0 || i >= w || j >= h) continue;
          const q = Math.hypot(u0 + (i + 0.5) * g.du - cu, s0 + (j + 0.5) * g.ds - cs) / rr; if (q >= 1) continue;
          const v = 1 - dark * (1 - q * q), at = j * w + i; if (v < g.shade[at]) g.shade[at] = v;
        }
      }
    }
    bakeShade() {
      const { H, lit, shade } = this.grid, half = T.DataUtils.toHalfFloat;
      for (let k = 0; k < H.length; k++) this.data[k * 4 + 1] = half(lit[k] * shade[k]);
      this.tex.needsUpdate = true;
    }

    /* ---- stacks and arches ---- */
    rocks() {
      this.hero = [];
      const add = (geo, low, u, s, size, turn) => {
        const m = new T.Mesh(geo, this.rockMat); m.position.set(u, 0, -s); m.scale.setScalar(size); m.rotation.y = turn; m.userData = { s, geo, low, u };
        m.frustumCulled = true; this.scenery.add(m); this.hero.push(m);
      };
      for (const [u, s, kind, size, turn] of G.STACK_AT) add(this.full["worm_stack_" + kind], this.lo["worm_stack_" + kind], u, s, size, turn);
      for (const [u, s, kind, size, turn] of G.ARCH_AT) add(this.full["worm_" + kind], this.lo["worm_" + kind], u, s, size, turn);
    }

    /* ---- the snow mountain and the ranges behind; they move with the ship, slowly coming nearer ---- */
    peaks() {
      const mat = (snow, air) => shader(LAND_V, PEAK_F, { side: T.DoubleSide }, { uSnow: { value: snow }, uAir: { value: air } });
      this.far = [];
      const add = (geo, m, u, ahead, pace) => { const q = new T.Mesh(geo, m); q.frustumCulled = false; this.group.add(q); this.far.push({ q, u, ahead, pace }); };
      add(mountain(1500, 1050, 2, this.low ? 96 : 160, this.low ? 20 : 34), mat(1, 0.30), 1150, 4300, 0.22);
      add(mountain(1300, 470, 9, 90, 16), mat(0, 0.34), 2100, 2500, 0.35);
      add(mountain(1100, 340, 5, 80, 14), mat(0, 0.46), 500, 5200, 0.15);
      add(mountain(520, 130, 14, 64, 10), mat(0, 0.52), -1900, 4600, 0.18);   // an island out to sea
      add(mountain(380, 70, 21, 48, 8), mat(0, 0.62), -900, 6000, 0.12);
    }

    /* ---- the wood: every tree has its place from the start; the near ones are drawn whole ---- */
    forest() {
      const near = new Field(), out = new Field();
      const tint = (s, u, id) => {
        /* groves: whole patches turn the same colour */
        const g = G.noise(s / 61 + 3, u / 53), g2 = G.noise(s / 27, u / 31 + 9), h = hash(id, 91);
        const fir = G.noise(s / 83 + 11, u / 67) > 0.58 ? h < 0.86 : h < 0.09;
        let c, kind;
        if (fir) { c = NEEDLES[Math.floor(hash(id, 92) * 3)]; kind = 2; }
        else {
          const k = g < 0.38 ? (g2 < 0.5 ? 3 : 1) : g < 0.55 ? (g2 < 0.45 ? 1 : 0) : g < 0.68 ? (g2 < 0.5 ? 0 : 4) : g2 < 0.45 ? 2 : g2 < 0.62 ? 4 : 5;
          c = LEAVES[hash(id, 93) < 0.14 ? Math.floor(hash(id, 94) * 6) : k]; kind = k === 2 || k === 4 ? 1 : hash(id, 95) < 0.2 ? 1 : 0;
        }
        const v = 0.8 + 0.45 * hash(id, 96);
        return { kind, c: [c[0] * v, c[1] * v, c[2] * v] };
      };
      let id = 0;
      const plant = (field, cell, uFrom, uTo, stampOn) => {
        for (let is = Math.floor(S0 / cell); is <= S1 / cell; is++) for (let iu = Math.floor(uFrom / cell); iu < uTo / cell; iu++) {
          const s = (is + hash(is, iu + 5)) * cell, u = (iu + hash(iu + 7, is)) * cell; id++;
          const d = u - G.shore(s); if (d < 9 || u < G.HALF - 8) continue;
          const y = G.coast(u, s); if (y < 3.4 || y > 215) continue;
          const slope = Math.max(Math.abs(G.coast(u + 2.5, s) - y), Math.abs(G.coast(u - 2.5, s) - y)) / 2.5; if (slope > 1.05) continue;
          /* open meadows, and thin growth by the beach */
          const meadow = G.noise(s / 71 + 5, u / 59); if (meadow > 0.74 && u < 260) continue;
          const fringe = smooth(20, 62, d); if (hash(id, 97) > 0.25 + 0.75 * fringe) continue;
          const t = tint(s, u, id), size = (0.55 + 0.45 * fringe) * (0.72 + 0.6 * hash(id, 98)) * (1 - 0.3 * smooth(130, 210, y));
          const sun = this.at(this.grid.lit, u, s), up = this.at(this.grid.H, u, s);
          const shade = clamp(sun + (1 - sun) * smooth(0, 14, y - up + 8) * 0.25, 0.08, 1);
          field.put(s, u, y - 0.5, hash(id, 99) * 6.3, size, size * (0.85 + 0.4 * hash(id, 100)), t.kind, [t.c[0], t.c[1], t.c[2], shade], (hash(id, 101) - 0.5) * 0.1, (hash(id, 102) - 0.5) * 0.1);
          if (stampOn && u < 420) this.stamp(u, s, 4.2 * size, 13 * size, 0.6);
        }
      };
      plant(near, this.low ? 10 : 8.4, 20, 420, true);
      plant(out, 17, 420, 900, false);
      this.woods = near.bake(); this.woodsFar = out.bake();
      const F = this.full, L = this.lo, pool = (geo, cap) => new Pool(this.scenery, geo, this.leafMat, cap, true), k = this.low ? 0.6 : 1;
      this.trees = {
        near: [pool(F.worm_maple, 24 * k), pool(F.worm_aspen, 18 * k), pool(F.worm_fir, 28 * k)],
        mid: [pool(L.worm_maple, 480 * k), pool(L.worm_aspen, 270 * k), pool(L.worm_fir, 340 * k)],
        far: [pool(farTree(false), 2500 * k), null, pool(farTree(true), 1000 * k)],
      };
      this.trees.far[1] = this.trees.far[0];
    }

    /* ---- the beach: stones, driftwood, grass ---- */
    shore() {
      const stones = new Field(), wood = new Field(), grass = new Field(), bush = new Field();
      for (let s = S0, i = 0; s < 4400; s += 3.2, i++) {
        const sh = G.shore(s);
        /* stones in clusters along the strand */
        if (G.noise(s / 23, 71) > 0.46) for (let k = 0; k < 3; k++) {
          const u = sh + 1 + 26 * Math.pow(hash(i, 201 + k), 1.3), y = G.coast(u, s), big = hash(i, 204 + k), size = 0.22 + 2.1 * big * big * big;
          if (y > 12 || (u < G.HALF && y + size > 5)) continue;
          stones.put(s + 3 * hash(i, 207 + k), u, y - size * 0.18, big * 40, size, size * (0.6 + 0.6 * hash(i, 209)), 0, null, hash(i, 210) - 0.5, hash(i, 211) - 0.5);
          if (size > 0.7) this.stamp(u, s, size * 1.1, size, 0.55);
        }
        /* rocks standing in the shallows */
        if (hash(i, 220) < 0.10) { const u = sh - 1 - 9 * hash(i, 221), size = 0.8 + 3.2 * hash(i, 222) * hash(i, 223); if (Math.abs(u) > 10 || size < 2.4) stones.put(s, u, G.coast(u, s) + size * 0.2, i, size, size * 0.85, 0); }
        if (hash(i, 230) < 0.13) {
          const u = sh + 14 + 14 * hash(i, 231), y = G.coast(u, s), size = 0.6 + 0.9 * hash(i, 232);
          if (y < 5 && G.cliffK(s) < 0.3) { wood.put(s, u, y - 0.12, 1.57 + (hash(i, 233) - 0.5) * 1.3, size, size, 0, null, 0, (hash(i, 234) - 0.5) * 0.12); this.stamp(u, s, 1.0, size * 1.4, 0.45); }
        }
        for (let k = 0; k < 14; k++) {
          const u = sh + 17 + 48 * Math.pow(hash(i, 240 + k), 1.5), ss = s + 3.2 * hash(i, 250 + k);
          const y = G.coast(u, ss); if (y < 1.9 || y > 40 || G.noise(ss / 11, u / 11) < 0.43) continue;
          const size = 0.7 + 1.0 * hash(i, 260 + k), gold = G.noise(ss / 19 + 7, u / 19), c = gold > 0.6 ? [0.62, 0.36, 0.055] : gold > 0.4 ? [0.34, 0.25, 0.045] : [0.13, 0.15, 0.030];
          grass.put(ss, u, y - 0.08, hash(i, 270 + k) * 6.3, size, size * (0.8 + 0.5 * hash(i, 280 + k)), 0, [c[0], c[1], c[2], this.at(this.grid.lit, u, ss)]);
        }
        /* shrubs that cling to the ledges of the cliffs */
        const ck = G.cliffK(s);
        if (ck > 0.35) for (let k = 0; k < 7; k++) {
          const u = Math.max(G.HALF - 9, sh) + 2 + 30 * hash(i, 310 + k), ss = s + 3.2 * hash(i, 320 + k), y = G.coast(u, ss);
          /* only where there is a place to stand: flat enough on both sides */
          if (y < 8 || G.noise(ss / 9, y / 7) < 0.40 || Math.abs(G.coast(u + 1.5, ss) - y) > 0.9 || Math.abs(G.coast(u - 1.5, ss) - y) > 0.9) continue;
          const c = hash(i, 330 + k) < 0.45 ? LEAVES[5] : LEAVES[Math.floor(hash(i, 340 + k) * 5)], size = 0.11 + 0.2 * hash(i, 350 + k) * hash(i, 351 + k);
          bush.put(ss, u + 0.6, y - size * 6.5, i + k, size * 1.25, size * 0.8, 0, [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8, this.at(this.grid.lit, u, ss)]);
        }
        /* low bushes under the edge of the wood, and on top of the stacks */
        for (let k = 0; k < 2; k++) {
          const u = sh + 22 + 60 * hash(i, 290 + k), y = G.coast(u, s + k); if (u < 30 || y < 3 || y > 70 || G.noise(s / 17, u / 13 + 4) < 0.5) continue;
          const c = LEAVES[Math.floor(hash(i, 292 + k) * 6)], size = 0.16 + 0.2 * hash(i, 294 + k);
          bush.put(s + k, u, y - size * 4.5, i * 2.1, size, size * 0.85, 0, [c[0], c[1], c[2], this.at(this.grid.lit, u, s)]);
        }
      }
      /* a few wind-bent firs and bushes on the heads of the stacks and arches */
      const crown = (u, y, s, r, id) => { for (let k = 0; k < 6; k++) { const a = hash(id, k) * 6.3, q = Math.sqrt(hash(id, k + 9)) * r, size = 0.2 + 0.28 * hash(id, k + 19), c = k < 3 ? NEEDLES[k] : LEAVES[k]; bush.put(s + Math.sin(a) * q, u + Math.cos(a) * q, y - 1.2 - size, a, size, size, k < 3 ? 2 : 0, [c[0], c[1], c[2], 1], 0, -0.12); } };
      G.STACK_AT.concat(G.ARCH_AT).forEach(([u, s, kind, size, turn], n) => {
        const main = G.SHAPES[kind][0], arch = kind.startsWith("arch");
        for (const [x, y, r] of arch ? main.filter((p) => p[1] > 38) : kind === "broken" ? [] : G.SHAPES[kind].map((st) => st[st.length - 1])) {
          crown(u + x * size * Math.cos(turn), (y + (arch ? r * 0.8 : 0)) * size + 0.2, s + x * size * Math.sin(turn), r * size * (arch ? 0.5 : 0.8), n * 11 + Math.round(x) + 70);
        }
      });
      for (const [u, s, size] of this.feet) this.stamp(u, s, size, 26, 0.4);
      this.bakeShade();
      this.fields = { stones: stones.bake(), wood: wood.bake(), grass: grass.bake(), bush: bush.bake() };
      const rock = this.full.worm_boulder, low = this.low;
      this.beach = {
        stones: new Pool(this.scenery, rock, this.rockMat, low ? 30 : 46), pebbles: new Pool(this.scenery, this.lo.worm_boulder, this.rockMat, low ? 220 : 440),
        wood: new Pool(this.scenery, this.full.worm_drift, this.woodMat, 4), woodFar: new Pool(this.scenery, this.lo.worm_drift, this.woodMat, 40),
        grass: new Pool(this.scenery, tuftGeometry(), this.leafMat, low ? 320 : 520, true),
        bush: [new Pool(this.scenery, this.lo.worm_maple, this.leafMat, low ? 140 : 270, true), null, new Pool(this.scenery, this.lo.worm_fir, this.leafMat, 120, true)],
      };
    }

    plant(s) {
      this.planted = s;
      const pools = [...this.trees.near, ...this.trees.mid, this.trees.far[0], this.trees.far[2]];
      for (const p of pools) p.reset();
      const W0 = this.woods, lowQ = this.low, nearR = lowQ ? 90 : 150, midR = lowQ ? 300 : 460;
      /* near to far, so that the full pools fill with what is closest */
      const fill = (F, from, to, forceFar) => {
        for (let i = F.from(from); i < F.n && F.s[i] < to; i++) {
          const ds = F.s[i] - s, u = F.u[i], d = Math.hypot(Math.max(0, ds), u * 0.8), k = F.kind[i];
          if (u > 160 + Math.max(0, ds) * 1.5) continue;
          if (!forceFar && d < nearR && this.trees.near[k].add(F.m, i * 16, F.t, i * 4)) continue;
          if (!forceFar && d < midR && this.trees.mid[k].add(F.m, i * 16, F.t, i * 4)) continue;
          if (d > 1100 && (i & 1)) continue;
          this.trees.far[k].add(F.m, i * 16, F.t, i * 4);
        }
      };
      fill(W0, s - 60, s + (lowQ ? 1100 : 1700), false);
      fill(this.woodsFar, s + 100, s + (lowQ ? 1400 : 2200), true);
      for (const p of pools) p.done();
      const B = this.beach, Fd = this.fields;
      for (const p of [B.stones, B.pebbles, B.wood, B.woodFar, B.grass, B.bush[0], B.bush[2]]) p.reset();
      const run = (F, from, to, fn) => { for (let i = F.from(from); i < F.n && F.s[i] < to; i++) fn(i, F.s[i] - s); };
      run(Fd.stones, s - 45, s + 420, (i, ds) => { if (!(ds < 70 && Fd.stones.m[i * 16 + 5] > 0.5 && B.stones.add(Fd.stones.m, i * 16))) B.pebbles.add(Fd.stones.m, i * 16); });
      run(Fd.wood, s - 45, s + 600, (i, ds) => (ds < 130 ? B.wood : B.woodFar).add(Fd.wood.m, i * 16));
      run(Fd.grass, s - 40, s + (lowQ ? 100 : 170), (i) => B.grass.add(Fd.grass.m, i * 16, Fd.grass.t, i * 4));
      run(Fd.bush, s - 50, s + 700, (i, ds) => { const k = Fd.bush.kind[i]; if (ds < 380 || k === 2 || Fd.bush.u[i] < 0) B.bush[k].add(Fd.bush.m, i * 16, Fd.bush.t, i * 4); });
      for (const p of [B.stones, B.pebbles, B.wood, B.woodFar, B.grass, B.bush[0], B.bush[2]]) p.done();
    }

    /* ---- the land in pieces along the way; each section is cut into equal steps of its own outline, so that cliffs
       get as much detail as beaches ---- */
    chunk(n, fine) {
      const s0 = n * CHUNK, rows = fine ? (this.low ? 36 : 54) : 14, NA = fine ? (this.low ? 66 : 92) : 36, NB = fine ? 28 : 16;
      const cols = NA + NB, P = new Float32Array((rows + 3) * cols * 3), idx = [];
      const FINE = 200, U0 = -60, U1 = 150, pu = new Float32Array(FINE), py = new Float32Array(FINE), len = new Float32Array(FINE);
      for (let j = -1; j <= rows + 1; j++) {
        const jj = clamp(j, 0, rows), s = s0 + jj * CHUNK / rows, sh = G.shore(s), from = clamp(sh - 40, U0, 900), to = Math.max(U1, from + 190), drop = j < 0 || j > rows ? 3 : 0;
        for (let i = 0; i < FINE; i++) { const u = from + (to - from) * i / (FINE - 1); pu[i] = u; py[i] = G.coast(u, s); len[i] = i ? len[i - 1] + Math.hypot(u - pu[i - 1], (py[i] - py[i - 1]) * 1.15) * (u - sh > 55 ? 0.45 : u < sh - 8 ? 0.3 : 1) : 0; }
        const row = (j + 1) * cols * 3;
        let k = 1;
        for (let c = 0; c < NA; c++) {
          const want = len[FINE - 1] * c / (NA - 1); while (k < FINE - 1 && len[k] < want) k++;
          const q = clamp((want - len[k - 1]) / (len[k] - len[k - 1] || 1), 0, 1);
          let u = lerp(pu[k - 1], pu[k], q), y = lerp(py[k - 1], py[k], q);
          /* rock stands out of steep faces in blocks, never towards the lane */
          const steep = Math.min(1, Math.abs(py[k] - py[k - 1]) / (pu[k] - pu[k - 1]) * 0.6);
          if (steep > 0.25 && y > 2) {
            /* beds of hard and soft stone, a few metres thick and dipping a little; joints cut each bed into blocks */
            const yy = y + s * 0.018 + 3 * G.noise(s / 41, 3), bed = Math.floor(yy / 4.6), in1 = yy / 4.6 - bed;
            const hard = hash(bed, 611), block = Math.floor((s + 9 * G.noise(s / 13, bed) + hash(bed, 612) * 9) / (4 + 7 * hash(bed, 613)));
            const out = hard * 2.6 + hash(block, bed + 700) * 2.0 + smooth(0.55, 0.95, in1) * 1.3 - smooth(0.0, 0.25, 0.25 - in1) * 0.8 + (G.noise(s / 2.9 + 9, y / 2.3) - 0.5) * 1.6 + Math.max(0, G.noise(s / 17, y / 13) - 0.45) * 11;
            u += Math.min(1, (steep - 0.25) * 1.8) * Math.min(1, (y - 2) / 5) * Math.max(0, 6.5 - out);
          }
          P[row + c * 3] = u; P[row + c * 3 + 1] = y - drop; P[row + c * 3 + 2] = -s;
        }
        for (let c = 0; c < NB; c++) {
          const u = to + (1500 - to) * Math.pow((c + 1) / NB, 1.7), o = row + (NA + c) * 3;
          P[o] = u; P[o + 1] = G.coast(u, s) - drop; P[o + 2] = -s;
        }
      }
      for (let j = 0; j < rows + 2; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1; idx.push(a, b, c, b, d, c); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
      const nn = g.attributes.normal.array;
      /* the skirts take the normal of the edge they hang from */
      for (let i = 0; i < cols * 3; i++) { nn[i] = nn[cols * 3 + i] = nn[cols * 6 + i]; nn[(rows + 2) * cols * 3 + i] = nn[(rows + 1) * cols * 3 + i] = nn[rows * cols * 3 + i]; }
      const m = new T.Mesh(g, this.landMat); m.frustumCulled = false; this.scenery.add(m);
      return m;
    }
    ground(s, all) {
      const from = Math.floor((s - 100) / CHUNK), to = Math.floor(Math.min(s + (this.low ? 1400 : 2100), S1) / CHUNK), near = this.low ? 220 : 340;
      for (const [n, c] of this.chunks) if (n < from || n > to) { this.scenery.remove(c.m); c.m.geometry.dispose(); this.chunks.delete(n); }
      let budget = all ? 999 : 1;
      for (let n = from; n <= to && budget > 0; n++) {
        const fine = n * CHUNK < s + near, c = this.chunks.get(n);
        if (c && (c.fine === fine || (c.fine && n * CHUNK < s + near + 2 * CHUNK))) continue;
        if (c) { this.scenery.remove(c.m); c.m.geometry.dispose(); }
        this.chunks.set(n, { m: this.chunk(n, fine), fine }); budget--;
      }
    }

    /* spray thrown up at the feet of the rocks and along the surf; wings */
    air(s, time) {
      const sp = this.spray; sp.clear();
      for (let i = 0; i < this.feet.length; i++) {
        const [u, sf, r] = this.feet[i]; if (sf < s - 60 || sf > s + 700) continue;
        const beat = (time * 0.23 + hash(i, 5)) % 1;
        for (let k = 0; k < 7; k++) {
          const a = -2.2 + k * 0.55 + hash(i, k) * 0.4, q = clamp(beat * 1.6 - 0.1 * hash(k, i), 0, 1), up = Math.sin(q * Math.PI);
          sp.put(u + Math.cos(a) * (r + 0.5), 0.6 + up * (1.5 + 4 * hash(i + k, 8)), -sf - Math.sin(a) * (r + 0.5), 2 + r * 0.22 + 2.4 * q, 0.6 * up + 0.14, 0.7, 1);
        }
      }
      for (let i = Math.floor((s - 40) / 11); i < Math.floor((s + 420) / 11); i++) {
        const ss = i * 11 + 7 * hash(i, 31), k = (time * 0.19 + hash(i, 32) + G.noise(ss / 37, 3)) % 1; if (hash(i, 33) < 0.45) continue;
        const u = G.shore(ss) - 9 - 8 * hash(i, 34) + k * 6;
        sp.put(u, 0.8 + Math.sin(k * Math.PI) * 1.4, -ss, 2.6 + 3 * hash(i, 35), 0.30 * Math.sin(k * Math.PI), 0.45, 0.4);
      }
      sp.done();
      const fl = this.flock; fl.clear();
      /* gulls that rise off the beach as the ship comes */
      for (const [g, at, u0, y0] of [[0, 560, 12, 9], [1, 1290, -26, 30], [2, 1890, 4, 8], [3, 2680, -10, 36], [4, 3420, 8, 14]]) {
        const lead = at - s; if (lead > 650 || lead < -60) continue;
        const fright = clamp((150 - lead) / 120, 0, 1);
        for (let i = 0; i < 14; i++) {
          const a = time * (0.25 + 0.2 * hash(i, g)) + hash(i, g + 7) * 6.3, r = 5 + 22 * hash(i, g + 13);
          const side = hash(i, g + 29) < 0.5 ? -1 : 1;
          fl.put(u0 + Math.cos(a) * r + side * fright * (16 + 20 * hash(i, g + 31)), y0 + 12 * hash(i, g + 19) + Math.sin(a * 1.7) * 2 + fright * 9 * hash(i, g + 37), -(at + Math.sin(a) * r), 1.5 + 0.4 * hash(i, g + 41), -a + Math.PI, 0.5 + hash(i, g), a * 3 + i);
        }
      }
      /* a skein high over the water */
      for (let i = 0; i < 17; i++) { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, sz = s + 620 - (time % 80) * 2; fl.put(-150 + side * row * 4.2 + (time % 80) * 3.2, 92 + row * 0.6, -(sz + row * 3.4), 2.8, -1.35, 0.2, i * 0.7); }
      fl.done();
    }

    /* s: metres into the coast, t: story second, time: seconds, ship: {x, y, z, u?} in the world, snap after a jump */
    update(s, t, time, ship, snap) {
      if (!this.built) return;
      const l = this.light(t); this.exposure = l.exposure;
      /* the world is placed so that s along it matches the ship; the middle line is straight */
      const x0 = ship.u === undefined ? 0 : ship.x - ship.u, z0 = ship.z + s;
      this.group.position.set(x0, 0, z0); C.cOrg.value.set(x0, z0); C.cShip.value.set(ship.x, ship.y, ship.z);
      C.cTime.value = time % 3600; C.cHole.value = l.hole; C.cDusk.value = l.dusk;
      C.cSun.value.set(...l.dir);
      for (const [u, k] of [[C.cSunCol, "sun"], [C.cZen, "zen"], [C.cMid, "mid"], [C.cWarm, "warm"], [C.cCool, "cool"], [C.cAmb, "amb"], [C.cGnd, "gnd"]]) u.value.setRGB(...l[k]);
      /* the same light for the ship */
      U.uTime.value = time; U.uSunDir.value.set(...l.dir); U.uSunCol.value.setRGB(...l.sun);
      U.uZen.value.setRGB(...l.mid); U.uHor.value.setRGB(...l.warm); U.uHaze.value.setRGB(...l.cool); U.uAmb.value.setRGB(...l.amb); U.uGnd.value.setRGB(...l.gnd);
      U.uDen.value = l.den; U.uCloud.value = 0.4; U.uSmoke.value = U.uFire.value = U.uEmber.value = U.uFlash.value = U.uBlast.value = 0;
      this.water.position.set(Math.round((ship.x - x0) / 2) * 2, 0, Math.round((ship.z - z0 - 20) / 2) * 2);
      this.ground(s, snap);
      if (snap || Math.abs(s - this.planted) > 16) this.plant(s);
      for (const m of this.hero) {
        const d = m.userData.s - s, on = d > -90 && d < (this.low ? 1500 : 2600); m.visible = on;
        if (on) { const g = d < 340 ? m.userData.geo : m.userData.low; if (m.geometry !== g) m.geometry = g; }
      }
      for (const p of this.far) p.q.position.set(p.u, -4, -(s * (1 - p.pace) + p.ahead));
      this.air(s, time);
    }
  }

  /* ================ the fire world: the night side of a molten world ================ */
  const F = {
    fTime: C.cTime, cNoise: C.cNoise, cRock: C.cRock, fCam: { value: new T.Vector3() }, fOrg: C.cOrg,
    fFall: { value: [new T.Vector4(), new T.Vector4(), new T.Vector4(), new T.Vector4()] },
    fFlash: { value: 0 }, fBolt: { value: new T.Vector3(-0.4, 0.3, -0.86) }, fMoon: { value: new T.Vector3(-0.15, 0.2, -0.98).normalize() }, fShim: { value: 1 },
  };
  const FIRE = `
    uniform float fTime, fFlash, fShim; uniform vec3 fCam, fBolt, fMoon; uniform vec4 fFall[4]; uniform vec2 fOrg;
    uniform sampler2D cNoise;
    /* the colour of molten rock by heat 0..1; above 1 it glows through the bloom */
    vec3 molten(float t){
      vec3 c = mix(vec3(0.045, 0.002, 0.001), vec3(0.62, 0.030, 0.002), smoothstep(0.0, 0.35, t));
      c = mix(c, vec3(1.7, 0.27, 0.008), smoothstep(0.3, 0.68, t));
      return mix(c, vec3(3.3, 1.55, 0.34), smoothstep(0.66, 1.0, t));
    }
    /* light thrown by the lava falls near by. p: (u, height, s) */
    vec3 falls(vec3 p, vec3 n){
      vec3 sum = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec4 f = fFall[i];
        vec3 d = vec3(f.x - p.x, clamp(p.y, 2.0, f.z) - p.y, f.y - p.z);
        float l = length(d);
        sum += vec3(1.5, 0.42, 0.05) * max(dot(n, vec3(d.x, d.y, -d.z) / max(l, 0.1)) * 0.75 + 0.25, 0.0) * f.w / (1.0 + l * l * 0.0042);
      }
      return sum;
    }
    /* the air: red smoke glowing low over the river, brown higher, cold blue far off and high */
    vec3 smoke(vec3 col, vec3 wp){
      vec3 d = wp - cameraPosition; float l = length(d); vec3 dir = d / l;
      float y = max(wp.y, 0.0);
      float drift = texture2D(cNoise, vec2(wp.x * 0.004, wp.z * 0.0023 - fTime * 0.012) + y * 0.004).r;
      float low = 1.0 - exp(-max(l - 45.0, 0.0) * 0.0034 * exp(-y / 17.0) * (0.3 + 1.6 * drift));
      float mid = 1.0 - exp(-max(l - 90.0, 0.0) * 0.00125 * (0.4 + 1.1 * drift));
      float far = 1.0 - exp(-l * 0.00040);
      vec3 cold = vec3(0.022, 0.026, 0.060) + vec3(0.30, 0.34, 0.50) * fFlash * 0.25;
      col = mix(col, cold, far * smoothstep(0.0, 0.3, dir.y + 0.12));
      col = mix(col, mix(vec3(0.115, 0.020, 0.022), vec3(0.030, 0.014, 0.030), smoothstep(8.0, 60.0, y)), mid);
      col = mix(col, vec3(0.55, 0.095, 0.012) * (0.55 + 0.9 * drift), low * 0.85);
      return col;
    }
    /* hot air: far things near the river waver */
    vec3 shimmer(vec3 w){
      float k = fShim * smoothstep(55.0, 240.0, distance(w, cameraPosition)) * exp(-max(w.y, 0.0) / 16.0);
      w.x += sin(w.y * 1.7 - fTime * 7.0 + w.z * 0.09) * 0.32 * k; w.y += sin(w.y * 1.1 - fTime * 5.0 + w.x * 0.3) * 0.22 * k;
      return w;
    }`;
  const fireShader = (vert, frag, opts, more) => new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, F, more), vertexShader: "precision highp float;\n" + FIRE + vert, fragmentShader: "precision highp float;\n" + FIRE + frag, extensions: { derivatives: true } }, opts));

  /* charcoal basalt, cut into blocks: the stone is grey, only the light is orange (from the lava below) or blue (from the sky) */
  const BASALT = `
    uniform sampler2D cRock;
    float rnd(float a, float b){ return fract(sin(a * 12.9898 + b * 78.233) * 43758.5453); }
    /* ex: place across the faces, whole numbers on the edges (under 8: a wall, 10 and up: all edges stand out); below 0: no edges */
    vec3 basalt(vec3 p, vec3 wp, vec3 N, float way, float shore, float id, float fromTop, float ex){
      float rough = step(2.0, id); id = floor(fract(id) * 1024.0 + 0.5) / 1024.0;   // one exact number per column: the tiny drift between its corners would turn rnd() into dots
      vec3 toEye = cameraPosition - wp; float dist = length(toEye); vec3 V = toEye / dist;
      vec3 k = N * N; k /= k.x + k.y + k.z;
      vec4 b = texture2D(cRock, vec2(p.y, p.z) / 3.7 + id) * k.x + texture2D(cRock, p.xz / 3.7 + id) * k.y + texture2D(cRock, vec2(p.y, p.x) / 3.7 + id) * k.z;
      float g1 = texture2D(cNoise, vec2(p.x + p.z, p.y) * 0.043 + id * 3.0).g, g2 = texture2D(cNoise, vec2(p.x - p.z, p.y) * 0.27 + id).g;
      float fine = 1.0 - smoothstep(45.0, 130.0, dist);
      vec3 n = normalize(N + vec3(b.r - 0.5, b.g - 0.5, b.r - b.g) * 0.5 * (1.0 - smoothstep(90.0, 260.0, dist)));
      float side = (1.0 - smoothstep(0.55, 0.85, abs(N.y))) * (1.0 - rough);

      /* across the face: how near an edge of the hexagon, in pixels and as a part of the face */
      float e = fract(ex), ed = min(e, 1.0 - e), edge = floor(ex + 0.5);
      float px = ed / max(fwidth(ex), 0.0001);
      float line = (1.0 - smoothstep(0.5, 1.6, px)) * step(0.0, ex);
      float groove = step(edge, 7.5) * step(0.5, abs(abs(edge - 2.5) - 0.5));

      /* cross cracks, 1 to 3 m apart and different on every column; each block a little in or out */
      float yy = (p.y + id * 41.0 + (g2 - 0.5) * 0.45 + (e - 0.5) * (g1 - 0.5) * 0.25) / 2.3;
      float i = floor(yy);
      if (yy < i + 0.6 * rnd(i, id)) i -= 1.0;
      float lo = i + 0.6 * rnd(i, id), hi = i + 1.0 + 0.6 * rnd(i + 1.0, id);
      float below = (yy - lo) * 2.3, above = (hi - yy) * 2.3, gap = min(below, above);
      float block = rnd(i + 7.0, id);
      float wide = 0.022 + fwidth(p.y) * 0.5;
      float crack = side * (1.0 - smoothstep(wide * 0.5, wide * 1.3, gap)) * (1.0 - smoothstep(45.0, 120.0, dist)) * step(0.3, rnd(i + 3.0, id));
      /* chipped corners where a crack meets an edge */
      float chip = side * step(0.0, ex) * step(0.80, rnd(i + floor(ex), id + 0.3)) * (1.0 - smoothstep(0.75, 1.0, ed * 4.5 + gap * 2.6 + (b.a - 0.5) * 0.9)) * fine;
      /* the lips of a block: the upper one turns to the sky, the lower one to the river */
      float lipUp = side * (1.0 - smoothstep(0.05, 0.24, above)) * fine, lipDown = side * (1.0 - smoothstep(0.05, 0.20, below)) * fine;
      n = normalize(n + vec3(0.0, lipUp - lipDown, 0.0) * 0.9 + side * fine * vec3((block - 0.5) * 0.22, (rnd(i, id + 2.0) - 0.5) * 0.30, (rnd(i, id + 5.0) - 0.5) * 0.22));
      n = normalize(n + chip * vec3(g2 - 0.5, chip * (g1 - 0.3) * 2.0, b.r - 0.5) * 1.8);
      float pit = smoothstep(0.66, 0.80, texture2D(cNoise, vec2(p.x + p.z * 1.13, p.y) * 0.55 + id * 5.0).g * 0.75 + b.a * 0.3) * fine;

      /* a quarter of the faces broke like glass */
      float glass = (1.0 - rough) * step(0.80, rnd(floor(ex) + floor((p.y + id * 23.0) / 11.0), id + 0.7)) * (1.0 - 0.6 * smoothstep(60.0, 200.0, dist));
      float tone = (0.80 + 0.40 * g1) * (0.90 + 0.20 * b.a) * (0.90 + 0.18 * block) * (0.85 + 0.30 * fract(id * 7.31));
      vec3 albedo = vec3(0.056, 0.064, 0.076) * tone * (1.0 - 0.6 * crack) * (1.0 - 0.35 * pit) * (1.0 - 0.5 * glass) * (1.0 + 0.5 * chip) * (1.0 - 0.6 * line * groove);
      float lump = texture2D(cNoise, vec2(p.z * 0.13 + p.x * 0.09 + p.y * 0.04, p.y * 0.23 - p.x * 0.11)).r;
      albedo *= 1.0 + rough * (lump * 1.6 - 0.75);
      n = normalize(n + rough * vec3(g2 - 0.5, lump - 0.5, g1 - 0.5) * 1.5);

      /* the river's light dies with the distance to it */
      float height = max(p.y, 0.0), far = length(vec2(height, max(-shore, 0.0)));
      float breathe = 0.8 + 0.4 * texture2D(cNoise, vec2(p.z * 0.006, fTime * 0.03)).r;
      float glow = (3.0 * exp(-far / 6.0) + 0.16 / (1.0 + far * far / 700.0)) * breathe;
      vec3 river = vec3(1.0, 0.27, 0.040);
      float inward = clamp(-n.x * way, 0.0, 1.0);
      float toRiver = clamp(0.22 + inward * 0.75 - n.y * 1.3 + max(n.z, 0.0) * 0.12, 0.0, 1.8);
      vec3 col = albedo * river * glow * toRiver * 5.5;
      col += albedo * falls(p, n) * 3.0;
      /* the sky: cool, on the tops and the upper stone */
      vec3 sky = vec3(0.30, 0.38, 0.56);
      col += albedo * sky * (max(n.y, 0.0) * 0.9 + max(dot(n, fMoon), 0.0) * 1.5 + max(n.x * way, 0.0) * 0.5 + 0.34 + 0.40 * smoothstep(8.0, 48.0, height));
      col += albedo * vec3(0.8, 0.85, 1.2) * fFlash * max(dot(n, fBolt) * 0.7 + 0.3, 0.0) * 4.0;
      /* reflections: a faint sheen on the matt stone, a sharp picture on the glass faces */
      vec3 R = reflect(-V, normalize(mix(n, N, 0.75 * glass)));   // glass is smooth, so its picture is too
      float fr = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
      col += sky * pow(max(dot(R, fMoon), 0.0), 10.0) * 0.12 * (1.0 - crack);
      float wave = texture2D(cNoise, vec2((p.z + p.x) * 0.23 + R.y * 0.3, p.y * 0.033 - fTime * 0.02 - R.y * 0.6)).g;
      vec3 env = river * (0.04 + 0.9 * smoothstep(0.52, 0.72, wave)) * exp(-height / 20.0) * breathe * 0.9 + sky * (0.10 + 0.9 * smoothstep(0.50, 0.66, 1.0 - wave)) * smoothstep(4.0, 30.0, height);
      col += glass * env * (0.30 + fr) * (1.0 - crack) * (1.0 - 0.6 * pit);
      col += glass * (sky * 3.0 * pow(max(dot(R, fMoon), 0.0), 30.0) + river * glow * pow(max(dot(R, normalize(vec3(-way * 0.7, -0.6, 0.35))), 0.0), 18.0) * 0.5);
      /* hard thin light on the edges of the hexagons and on the broken lips */
      vec3 rimLight = river * glow * 0.085 + sky * (0.040 + 0.060 * smoothstep(10.0, 45.0, height));
      float broken = smoothstep(0.34, 0.6, g2 + 0.25 * block);
      col += rimLight * line * (1.0 - groove) * broken * (1.0 - smoothstep(110.0, 300.0, dist) * 0.7) * (1.0 - rough);
      col += rimLight * max(1.0 - smoothstep(0.0, 0.05 + fwidth(p.y), abs(below - 0.07)), 0.0) * side * fine * 0.6 * broken;

      col += rough * sky * 0.05 * smoothstep(0.45, 0.85, lump) * max(n.y, 0.0);
      col += sky * 0.07 * smoothstep(1.2, 0.0, fromTop) * (1.0 - smoothstep(120.0, 380.0, dist)) * smoothstep(10.0, 30.0, height) * g2;
      /* splashes of fresh lava and hot cracks at the foot */
      float hot = texture2D(cNoise, vec2((p.x + p.z) * 0.11, p.y * 0.075 - fTime * 0.012) + id).g;
      float vein = smoothstep(0.030, 0.0, abs(hot - 0.55)) * smoothstep(7.0, 1.0, height + hot * 4.0);
      col += molten(0.55 + 0.25 * breathe) * vein * 0.7 + molten(0.60) * smoothstep(1.6, 0.2, height + g1) * 0.6;
      return col;
    }`;

  /* ---- the walls: column after column, touching; groups stand forward and back, lean, hang and fan out ---- */
  const WALL_V = `
    attribute vec4 aData; attribute float aEdge; varying vec3 vP, vW; varying vec4 vD; varying float vE;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0); w.xyz = shimmer(w.xyz);
      vW = w.xyz; vD = aData; vE = aEdge; vP = vec3(position.x, position.y, -position.z); gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const WALL_F = `
    varying vec3 vP, vW; varying vec4 vD; varying float vE;
    ${BASALT}
    void main(){
      vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, cameraPosition - vW) < 0.0) N = -N;
      vec3 col = basalt(vP, vW, N, vD.x, 0.0, vD.y, vD.w, vE) * vD.z;
      gl_FragColor = vec4(smoke(col, vW), 1.0);${END}
    }`;
  /* a bag of triangles: points in (u, height, s), data (side, id, shade, metres below the top) */
  class Mass {
    constructor() { this.P = []; this.D = []; this.E = []; this.I = []; }
    v(u, y, s, side, id, ao, top, edge = -1) { this.P.push(u, y, -s); this.D.push(side, id, ao, top); this.E.push(edge); return this.P.length / 3 - 1; }
    quad(a, b, c, d) { this.I.push(a, b, c, b, d, c); }
    mesh(mat) {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.P, 3)); g.setAttribute("aData", new T.Float32BufferAttribute(this.D, 4)); g.setAttribute("aEdge", new T.Float32BufferAttribute(this.E, 1)); g.setIndex(this.I); g.computeBoundingSphere();
      return new T.Mesh(g, mat);
    }
  }
  /* one column of a wall, with its cap and its apron. Every column is straight from foot to head. */
  function addColumn(m, w) {
    const { side, s0, s1, top, face, tone, c } = w, wide = s1 - s0, hung = G.hanging(w);
    const tilt = G.tilt(w), pivot = top * 0.4;
    const across = [[s0, face + 11, 0.3], [s0, face + 0.42, 0.5], [s0 + wide * 0.27, face, 1], [s1 - wide * 0.27, face - 0.05, 0.86], [s1, face + 0.42, 0.5], [s1, face + 11, 0.3]];
    const at = (s, d, y, ao, i) => m.v(c + side * (d - G.lean(w, y)), y, s + tilt * (y - pivot), side, tone, ao * (0.75 + 0.25 * smooth(0, 6, y)), top - y, i);
    const strip = (a, b) => { for (let i = 0; i + 1 < a.length; i++) m.quad(a[i], a[i + 1], b[i], b[i + 1]); };
    strip(across.map(([s, d, ao], i) => at(s, d, -3, ao, i)), across.map(([s, d, ao], i) => at(s, d, top, ao, i)));
    if (hung) {
      /* torn off underneath: every corner of every column ends at its own height */
      const cutAt = across.map((_, i) => Math.min(top - 4, hung.from + (hash(w.k, 7) - 0.5) * 6 + (hash(w.k, 40 + i) - 0.5) * 3.2));
      strip(across.map(([s, d, ao], i) => at(s, d - hung.out, cutAt[i], ao * 0.9, i)), across.map(([s, d, ao], i) => at(s, d - hung.out, top, ao, i)));
      strip(across.map(([s, d], i) => at(s, d + 0.6, cutAt[i] + 1 + 2.5 * hash(w.k, 50 + i), 0.35, -1)), across.map(([s, d, ao], i) => at(s, d - hung.out, cutAt[i], ao * 0.75, -1)));
    }
    /* the cap: blocks of loose heavy rock, thick and thin, some jutting out, some gone */
    if (w.cap > 0) {
      const C = w.cap, g = w.block, out = G.capOut(w) + (hung ? hung.out : 0), h = (j) => hash(w.k, j + side * 13) - 0.5, q = (j) => hash(g, j + side * 17) - 0.5;
      const prof = [[face + 0.5, top - 0.4], [face - out - 0.5 + h(1) * 0.9 + q(1) * 1.4, top + C * 0.12 + h(2) * 0.8], [face - out + h(3) * 1.8 + q(3), top + C * 0.6 + h(4) * 1.2], [face - out * 0.5 + 1.4 + h(5) * 2 + q(5) * 2.5, top + C * (0.96 + h(6) * 0.24)], [face + 7, top + C * (0.8 + q(7) * 0.5)]];
      const ends = [s0, s1].map((s) => prof.map(([d, y], j) => m.v(c + side * (d - G.lean(w, top) * (j < 4 ? 1 : 0.6)), y, s + tilt * (top - pivot), side, 2 + tone, j ? 1 : 0.45, 9)));
      for (let j = 0; j + 1 < prof.length; j++) m.quad(ends[0][j], ends[1][j], ends[0][j + 1], ends[1][j + 1]);
      for (const e of ends) { const back = m.v(c + side * (face + 4), top - 0.4, (e === ends[0] ? s0 : s1) + tilt * (top - pivot), side, 2 + tone, 0.5, 9); for (let j = 0; j + 1 < prof.length; j++) m.I.push(back, e[j], e[j + 1]); }
    }
    /* boulders sitting on the edge */
    if (hash(w.k, side + 301) < 0.13 && top > 8) {
      const r = 0.6 + 2.0 * Math.pow(hash(w.k, side + 302), 2), d = face - G.lean(w, top) + 0.4 + 1.4 * hash(w.k, side + 303);
      addBoulder(m, c + side * d, top + w.cap * 0.92 + r * 0.45, w.s + tilt * (top - pivot), r, side, w.k);
    }
    /* the apron: broken stumps stepping down to the river */
    w.steps.forEach((hgt, j) => {
      if (!hgt) return;
      const front = face - G.STEP * (j + 1), rear = face - G.STEP * j + 0.15 + Math.max(0, -G.lean(w, 0)), id = hash(w.k + 7 * j, side + 200);
      const pts = [[s0, rear, 0.5], [s0, front + 0.35, 0.6], [s0 + wide * 0.25, front, 1], [s1 - wide * 0.25, front, 0.95], [s1, front + 0.35, 0.6], [s1, rear, 0.5]];
      const low = pts.map(([s, d, ao], i) => m.v(c + side * d, -1, s, side, id, ao * 0.9, hgt, i));
      const up = pts.map(([s, d, ao], i) => m.v(c + side * d, hgt + (hash(w.k, i + j * 9) - 0.5) * 0.5, s, side, id, ao, 0, i));
      for (let i = 0; i + 1 < pts.length; i++) m.quad(low[i], low[i + 1], up[i], up[i + 1]);
      for (let i = 1; i + 1 < pts.length; i++) m.I.push(up[0], up[i], up[i + 1]);
    });
  }
  /* a broken boulder: a jittered eight-sided stone */
  function addBoulder(m, u, y, s, r, side, seed) {
    const id = 2 + hash(seed, 310), at = (x, h, z, i) => m.v(u + x * r * (0.7 + 0.6 * hash(seed, i)), y + h * r * (0.6 + 0.6 * hash(seed, i + 20)), s + z * r * (0.7 + 0.6 * hash(seed, i + 40)), side, id, h < 0 ? 0.55 : 1, 9);
    const top = at(0.1, 1, -0.1, 1), foot = at(0, -0.8, 0, 2), mid = [0, 1, 2, 3, 4, 5].map((i) => at(Math.cos(i * 1.047), i % 2 ? 0.25 : -0.2, Math.sin(i * 1.047), 3 + i));
    for (let i = 0; i < 6; i++) m.I.push(top, mid[i], mid[(i + 1) % 6], foot, mid[(i + 1) % 6], mid[i]);
  }
  /* a hexagonal prism from y0 to y1 */
  function addPrism(m, u, s, rad, y0, y1, side, id, ao) {
    const ring = (y, top) => Array.from({ length: 7 }, (_, i) => m.v(u + Math.sin(i * Math.PI / 3 + id) * rad, y + (top ? (hash(i % 6, id * 997 | 0) - 0.5) * 0.4 : 0), s + Math.cos(i * Math.PI / 3 + id) * rad, side, id, ao * (i % 2 ? 1 : 0.8), y1 - y, 10 + i));
    const a = ring(y0, false), b = ring(y1, true);
    for (let i = 0; i < 6; i++) m.quad(a[i], a[i + 1], b[i], b[i + 1]);
    for (let i = 1; i < 5; i++) m.I.push(b[0], b[i], b[i + 1]);
    return a;
  }
  function islandMass() {
    const m = new Mass(), row = G.ISLE * 0.8660254, done = new Set();
    for (const [iu, is, r] of G.ISLANDS) for (let j = Math.floor((is - r) / row); j * row <= is + r; j++) for (let i = Math.floor((iu - r) / G.ISLE) - 1; i * G.ISLE <= iu + r + 1; i++) {
      const u = (i + (j & 1) * 0.5) * G.ISLE, s = j * row, key = i + "," + j, h = G.isleCell(u, s)[2];
      if (h <= 0 || done.has(key)) continue;
      done.add(key); addPrism(m, u, s, G.ISLE / Math.sqrt(3) * 1.04, -1, h, u < 0 ? -1 : 1, hash(i, j + 5), 1);
    }
    return m;
  }
  /* an arch: one mass of rock whose columns run round it in a fan, ribbed underneath and on its faces, rubble on top */
  function archMass([s, under, thick]) {
    const m = new Mass(), [l, r] = G.faces(s), mid = (l + r) / 2, w = (r - l) / 2 + 5, NX = 44;
    /* round the section: [depth, part of the height from underside (0) to top (1)] */
    const ring = [];
    for (let i = 0; i <= 8; i++) ring.push([-4.6 + i * 1.15, i % 2 ? 0.02 : 0.10]);
    for (let i = 1; i <= 7; i++) ring.push([4.9 + (i % 2) * 0.75, 0.08 + i * 0.12]);
    for (let i = 0; i <= 4; i++) ring.push([3.4 - i * 1.7, 1.0]);
    for (let i = 7; i >= 1; i--) ring.push([-4.9 - (i % 2) * 0.75, 0.08 + i * 0.12]);
    ring.push(ring[0]);
    let prev = null;
    for (let i = 0; i <= NX; i++) {
      const q = i / NX * 2 - 1, x = q * w, [lo, hi] = G.archShape(under, thick, q), side = x < 0 ? -1 : 1, rows = [];
      ring.forEach(([dz, k], n) => {
        const m1 = n % (ring.length - 1), over = k > 0.99;
        /* each rib keeps its own offset along its whole length, with a slow waver and here and there a break */
        const out = (hash(m1, s) - 0.5) * 1.5 + (G.noise(x / 7 + m1 * 3.1, m1) - 0.5) * 1.6 + (hash(Math.floor((x + m1 * 1.7) / 4.5), m1 + 9) - 0.5) * 0.7;
        const y = lerp(lo, hi, k) + out * (k < 0.15 ? 1.4 : 0.3) + (over ? (G.noise(x / 2.6, m1 * 2.3 + s) - 0.35) * 5 : 0);
        const z = s + dz * (1 + 0.28 * Math.abs(q * q * q)) + (k > 0.15 && !over ? out * 0.6 * Math.sign(dz) : (G.noise(x / 5, m1 + 40) - 0.5));
        rows.push(m.v(mid + x + (over ? (hash(i, m1) - 0.5) * 1.6 : 0), y, z, side, (over ? 2 : 0) + hash(m1, s + 3), n % 2 ? 1 : 0.55, 9, over ? -1 : 10 + n));
      });
      if (prev) for (let n = 0; n + 1 < rows.length; n++) m.quad(prev[n], rows[n], prev[n + 1], rows[n + 1]);
      prev = rows;
    }
    return m;
  }

  /* arches, leaning and fallen columns: the same rock, in ordinary geometry */
  const BEAM_V = `
    attribute float aId; varying vec3 vP, vW; varying float vId;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0); w.xyz = shimmer(w.xyz);
      vW = w.xyz; vId = aId; vP = vec3(w.x - fOrg.x, w.y, fOrg.y - w.z); gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const BEAM_F = `
    varying vec3 vP, vW; varying float vId;
    ${BASALT}
    void main(){
      vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, cameraPosition - vW) < 0.0) N = -N;
      vec3 col = basalt(vP, vW, N, sign(vP.x), -14.0, vId, 9.0, -1.0);
      gl_FragColor = vec4(smoke(col, vW), 1.0);${END}
    }`;
  /* a bundle of hexagonal columns filling a capsule: what is drawn is what is solid. Points in (u, up, -s) */
  function bundle(out, from, to, r, seed) {
    const a = new T.Vector3(...from), b = new T.Vector3(...to), dir = b.clone().sub(a), len = dir.length(); dir.normalize();
    const e1 = new T.Vector3().crossVectors(dir, Math.abs(dir.z) < 0.9 ? new T.Vector3(0, 0, 1) : new T.Vector3(1, 0, 0)).normalize(), e2 = new T.Vector3().crossVectors(dir, e1);
    const rad = r * 0.37, at = (along, x, y) => a.clone().addScaledVector(dir, along).addScaledVector(e1, x).addScaledVector(e2, y);
    const tri = (p, q, s, id) => { for (const v of [p, q, s]) { out.P.push(v.x, v.y, v.z); out.id.push(id); } };
    for (let k = 0; k < 7; k++) {
      const ang = k * Math.PI / 3, cx = k < 6 ? Math.cos(ang) * r * 0.64 : 0, cy = k < 6 ? Math.sin(ang) * r * 0.64 : 0, id = hash(seed + k, 401);
      /* lengths differ, so that the ends look broken */
      const s0 = -r * 0.75 * hash(seed + k, 402), s1 = len + r * 0.75 * hash(seed + k, 403);
      const ring = (s, ox, oy, q) => Array.from({ length: 6 }, (_, i) => at(s, ox + Math.cos(i * Math.PI / 3 + 0.2) * rad * q, oy + Math.sin(i * Math.PI / 3 + 0.2) * rad * q));
      /* blocks a few metres long, each a little out of line, with a neck at every joint */
      const joints = 1, rings = [];
      let ox = cx, oy = cy;
      for (let j = 0; j < joints; j++) {
        const from = lerp(s0, s1, j / joints), to = lerp(s0, s1, (j + 1) / joints);
        ox = cx + (hash(seed + k * 31 + j, 405) - 0.5) * r * 0.16; oy = cy + (hash(seed + k * 31 + j, 406) - 0.5) * r * 0.16;
        rings.push([ring(from + 0.12, ox, oy, 0.82), from, ox, oy], [ring(from + 0.45, ox, oy, 1), from, ox, oy], [ring(to - 0.45, ox, oy, 1), to, ox, oy], [ring(to - 0.12, ox, oy, 0.82), to, ox, oy]);
      }
      for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < 6; i++) { const p = rings[j][0], q = rings[j + 1][0], n = (i + 1) % 6; tri(p[i], p[n], q[i], id); tri(p[n], q[n], q[i], id); }
      const first = rings[0], last = rings[rings.length - 1];
      for (const [ringAt, s, ox, oy] of [[first[0], s0 - 0.2, first[2], first[3]], [last[0], s1 + 0.25, last[2], last[3]]]) { const c = at(s, ox, oy); for (let i = 0; i < 6; i++) tri(ringAt[i], c, ringAt[(i + 1) % 6], id); }
    }
  }
  function beamMesh(parts, mat) {
    const out = { P: [], id: [] };
    for (const [a, b, r, seed] of parts) bundle(out, a, b, r, seed);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(out.P, 3)); g.setAttribute("aId", new T.Float32BufferAttribute(out.id, 1)); g.computeBoundingSphere();
    return new T.Mesh(g, mat);
  }

  /* ---- the river: plates of dark crust riding on the melt; they turn, crack and glow in the seams ---- */
  const LAVA_V = `
    attribute float aShore; varying vec3 vP, vW; varying float vShore;
    void main(){
      vec4 w = modelMatrix * vec4(position, 1.0);
      float s = -position.z;
      w.y += (texture2D(cNoise, vec2(position.x, s + fTime * 3.0) * 0.018).r - 0.5) * 0.9;
      w.xyz = shimmer(w.xyz);
      vW = w.xyz; vP = vec3(position.x, w.y, s); vShore = aShore; gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const LAVA_F = `
    varying vec3 vP, vW; varying float vShore;
    vec2 rnd(vec2 c){ return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
    /* nearest and second nearest plate middle: distance to the seam, the plate's number, the offset from its middle */
    float plates(vec2 p, out vec2 cell, out vec2 off){
      vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; vec2 best = vec2(0.0), bo = vec2(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y)), r = rnd(i + g), o = g + r * 0.86 + 0.07 - f;
        float d = dot(o, o);
        if (d < a) { b = a; a = d; best = i + g; bo = -o; } else if (d < b) b = d;
      }
      cell = best; off = bo; return sqrt(b) - sqrt(a);
    }
    void main(){
      vec3 toEye = cameraPosition - vW; float dist = length(toEye); vec3 V = toEye / dist;
      float flow = fTime * 2.6;
      vec2 q = vec2(vP.x, vP.z + flow + sin(vP.x * 0.11 + vP.z * 0.013) * 5.0);
      vec2 warp = texture2D(cNoise, q * 0.011).rg - 0.5;
      vec2 cell, off; float edge = plates(q / 13.0 + warp * 1.3, cell, off);
      vec2 r = rnd(cell + 41.0);
      /* each plate turns slowly about its own middle, its ropy skin with it */
      float a = r.x * 6.28 + fTime * (r.y - 0.5) * 0.11, ca = cos(a), sa = sin(a);
      vec2 local = mat2(ca, sa, -sa, ca) * off * 13.0;
      float skin = texture2D(cNoise, vec2(local.x * 0.080, local.y * 0.125) + r).g, grit = texture2D(cNoise, local * 0.23 + r.yx).g;
      /* the heat of the whole river in long patches: some reaches are open melt, some crusted over */
      float reach = texture2D(cNoise, vec2(q.x * 0.0075, q.y * 0.0042)).r;
      float shore = smoothstep(4.5, -0.5, vShore);
      float seam = 0.018 + 0.12 * smoothstep(0.48, 0.76, reach) + (grit - 0.5) * 0.05 + shore * 0.12;
      float open = smoothstep(seam, seam * 0.35, edge);
      /* new cracks open across a plate and close again */
      float n2 = texture2D(cNoise, local * 0.052 + r * 3.0).r;
      float crack = smoothstep(0.022, 0.0, abs(n2 - 0.5 - (grit - 0.5) * 0.05)) * smoothstep(0.2, 0.9, sin(fTime * 0.5 + r.x * 6.28) * 0.5 + 0.5 + smoothstep(0.5, 0.75, reach) - 0.3);
      float pulse = texture2D(cNoise, q * 0.035 + vec2(0.0, fTime * 0.025)).g;
      float heat = 0.50 + 0.7 * (pulse - 0.4) + 0.22 * smoothstep(0.45, 0.75, reach);
      /* the crust: dull iron black with ripples, redder where thin near the seams */
      float ridge = texture2D(cNoise, vec2(local.x * 0.080 + 0.018, local.y * 0.125 + 0.02) + r).g - skin;
      vec3 N = normalize(vec3((skin - 0.5) * 0.7 + ridge * 0.9, 1.0, (grit - 0.5) * 0.7 + ridge * 0.7));
      vec3 crust = vec3(0.012, 0.008, 0.009) * (0.7 + 2.0 * skin * grit);
      crust += vec3(0.07, 0.11, 0.26) * pow(max(dot(reflect(-V, N), fMoon), 0.0), 9.0) * 0.26;
      crust += vec3(0.10, 0.17, 0.42) * pow(1.0 - max(dot(N, V), 0.0), 4.0) * 0.14;
      crust += falls(vec3(vP.x, vP.y, vP.z), N) * 0.05 + vec3(0.5, 0.55, 0.8) * fFlash * 0.04;
      float thin = smoothstep(seam + 0.22, seam, edge);
      crust += molten(0.30 + 0.18 * pulse) * thin * thin * (0.3 + 1.2 * skin);
      crust += molten(0.30) * smoothstep(0.68, 0.92, grit) * smoothstep(0.55, 0.75, reach) * 0.6;
      vec3 col = mix(crust, molten(heat + 0.22 * smoothstep(seam, 0.0, edge) - 0.18 * grit), open);
      col = mix(col, molten(heat - 0.05), crack * (1.0 - open));
      /* against the walls the melt churns white */
      col = mix(col, molten(0.46 + 0.55 * texture2D(cNoise, q * 0.09 + vec2(fTime * 0.05, 0.0)).g), shore * smoothstep(0.35, 0.65, texture2D(cNoise, q * 0.05 - vec2(0.0, fTime * 0.04)).g + shore * 0.3));
      gl_FragColor = vec4(smoke(col, vW), 1.0);${END}
    }`;

  /* ---- the land beyond the rim: dark plateaus and ridges with veins of fire ---- */
  const RIM_V = `varying vec3 vP, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vP = vec3(position.x, position.y, -position.z); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const RIM_F = `
    varying vec3 vP, vW;
    ${BASALT}
    void main(){
      vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, cameraPosition - vW) < 0.0) N = -N;
      vec3 col = basalt(vP, vW, N, sign(vP.x), -30.0, 2.0 + fract(texture2D(cNoise, floor(vP.xz / 9.0) / 64.0).g), 9.0, -1.0) * 0.6;
      float n = texture2D(cNoise, vP.xz * 0.0071).r * 0.7 + texture2D(cNoise, vP.xz * 0.031).g * 0.3;
      col += molten(0.55) * smoothstep(0.022 + length(cameraPosition - vW) * 0.00005, 0.0, abs(n - 0.52)) * smoothstep(0.40, 0.62, texture2D(cNoise, vP.xz * 0.0021).r) * 1.6;
      gl_FragColor = vec4(smoke(col, vW), 1.0);${END}
    }`;

  /* ---- lava pouring over the lip: a bulge at the top, ropes and clots that fall each at its own speed, dark skin that tears ---- */
  const FALL_V = `
    attribute vec3 aDir; attribute vec4 aRope; varying vec4 vR; varying vec3 vW, vN;
    void main(){
      /* aRope: radius, metres fallen, the rope's number, angle round it */
      float speed = 0.75 + 0.8 * fract(aRope.z * 7.13);
      float run = sqrt(aRope.y * 2.4 + 6.0) - fTime * speed * 1.6;
      float swell = texture2D(cNoise, vec2(run * 0.17, aRope.z)).r, lump = texture2D(cNoise, vec2(run * 0.55 + aRope.w * 0.07, aRope.z + 0.4)).g;
      float r = aRope.x * (0.35 + 1.25 * swell + 0.55 * (lump - 0.5));
      vec3 p = position + aDir * r; p.z += (swell - 0.5) * 1.1;
      vec4 w = modelMatrix * vec4(p, 1.0); w.xyz = shimmer(w.xyz); vW = w.xyz; vN = aDir; vR = vec4(aRope.w, aRope.y, aRope.z, run);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FALL_F = `
    varying vec4 vR; varying vec3 vW, vN;
    void main(){
      vec3 V = normalize(cameraPosition - vW);
      float run = vR.w;
      float a = texture2D(cNoise, vec2(vR.x * 0.09 + vR.z, run * 0.16)).r, b = texture2D(cNoise, vec2(vR.x * 0.21 + vR.z * 3.0, run * 0.42)).g;
      /* torn open low down */
      if (b + 0.35 * a < 0.34 * smoothstep(8.0, 40.0, vR.y)) discard;
      float face = clamp(dot(normalize(vN), V), 0.0, 1.0);
      float skin = smoothstep(0.50, 0.66, a * 0.65 + b * 0.35 + 0.16 * (1.0 - face) - 0.1 * smoothstep(10.0, 0.0, vR.y));
      float heat = 0.50 + (b - 0.5) * 0.9 + 0.28 * face + 0.20 * smoothstep(9.0, 0.0, vR.y);
      vec3 col = molten(heat);
      vec3 crust = vec3(0.025, 0.006, 0.004) + molten(0.3) * smoothstep(0.62, 0.45, b) * 0.6;
      col = mix(col, crust, skin);
      col += molten(0.9) * smoothstep(0.035, 0.0, abs(a * 0.65 + b * 0.35 - 0.50)) * 0.5;
      col *= 0.30 + 0.85 * face;
      gl_FragColor = vec4(smoke(col, vW), 1.0);${END}
    }`;
  /* where the lip of a fall is: u of the wall face there */
  const fallFace = (fs, side) => { const w = G.wallColumn(G.columnIndex(fs, side), side); return w.c + side * w.face; };
  function fallGeometry([fs, side, lip, width]) {
    const P = [], D = [], R = [], idx = [], NS = 6, NY = 28, face = fallFace(fs, side);
    const n = Math.max(3, Math.round(width / 1.7));
    for (let k = 0; k < n; k++) {
      const id = hash(k, fs), os = ((k + 0.5) / n - 0.5) * width + (hash(k, fs + 1) - 0.5) * 0.9, rad = (width > 12 ? 1.05 : 0.85) * (0.35 + 1.2 * hash(k, fs + 2)), reach = 1.2 + 4.0 * hash(k, fs + 3);
      const base = P.length / 3;
      let fallen = 0, py = lip + 1;
      for (let j = 0; j <= NY; j++) {
        const q = j / NY;
        let u, y;
        /* the lip: it comes over the top in a rounded bulge and only then drops */
        if (q < 0.22) { const a = q / 0.22 * Math.PI / 2; u = face + side * (3.5 - (3.5 + 1.1 + rad * 0.5) * Math.sin(a)); y = lip - 1.6 + 2.0 * Math.cos(a) + (hash(k, 9) - 0.5) * 0.6; }
        else { const f = (q - 0.22) / 0.78; u = face - side * (1.1 + rad * 0.5 + reach * Math.sqrt(f)); y = (lip - 1.6) * (1 - Math.pow(f, 1.35)) - f * 0.6; }
        fallen += Math.abs(y - py); py = y;
        for (let i = 0; i <= NS; i++) {
          const a = (i / NS - 0.5) * 3.7, du = -side * Math.cos(a), ds = Math.sin(a);
          const spread = 1 + 0.45 * smooth(lip * 0.4, 0, y);
          P.push(u, y, -(fs + os * spread)); D.push(du, q < 0.15 ? 0.6 : 0, -ds); R.push(rad * (q < 0.2 ? 1.15 : 1 - 0.35 * smooth(0.3, 0.7, q) + 0.5 * smooth(0.82, 1, q)), fallen, id, i);
        }
      }
      for (let j = 0; j < NY; j++) for (let i = 0; i < NS; i++) { const a = base + j * (NS + 1) + i, c = a + NS + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("aDir", new T.Float32BufferAttribute(D, 3)); g.setAttribute("aRope", new T.Float32BufferAttribute(R, 4)); g.setIndex(idx); g.computeBoundingSphere();
    g.boundingSphere.radius += 3;
    return g;
  }

  /* ---- soft glows: the splash at the foot of the falls, the dust where a column breaks out ---- */
  function glows(n) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(n * 4), col = new Float32Array(n * 4);
    g.setAttribute("aAt", new T.InstancedBufferAttribute(at, 4)); g.setAttribute("aCol", new T.InstancedBufferAttribute(col, 4));
    const m = new T.Mesh(g, fireShader(`
      attribute vec4 aAt, aCol; varying vec2 vQ; varying vec4 vC; varying vec3 vW;
      void main(){ vQ = position.xy; vC = aCol; vec4 w = modelMatrix * vec4(aAt.xyz, 1.0); vW = w.xyz; vec4 c = viewMatrix * w; c.xy += position.xy * aAt.w; gl_Position = projectionMatrix * c; }`, `
      varying vec2 vQ; varying vec4 vC; varying vec3 vW;
      void main(){
        float r = length(vQ); if (r > 1.0) discard;
        float n = texture2D(cNoise, vQ * 0.23 + vC.a * 7.0 + vec2(0.0, -fTime * 0.11)).g;
        float a = smoothstep(1.0, 0.1, r + (n - 0.5) * 0.9) * vC.a * smoothstep(3.0, 22.0, distance(vW, cameraPosition));
        gl_FragColor = vec4(vC.rgb * (0.6 + 0.8 * n), a);${END}
      }`, { transparent: true, depthWrite: false }));
    m.frustumCulled = false; g.instanceCount = 0; m.renderOrder = 5;
    m.clear = () => { g.instanceCount = 0; };
    m.put = (x, y, z, size, c, alpha) => { const i = g.instanceCount; if (i >= n) return; at.set([x, y, z, size], i * 4); col.set([c[0], c[1], c[2], alpha], i * 4); g.instanceCount = i + 1; };
    m.done = () => { g.attributes.aAt.needsUpdate = true; g.attributes.aCol.needsUpdate = true; };
    return m;
  }

  /* ---- embers on the hot air, and spatter thrown out of the river. All of it moves in the shader ---- */
  function embers(n, spatter) {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) seed[i] = hash(i, spatter ? 811 : 809);
    g.setAttribute("aSeed", new T.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
    const move = spatter ? `
        /* bursts of drops at random places in the river, ahead of the ship */
        float burst = floor(float(aSeed.x * 14.0)), period = 1.7 + fract(burst * 0.37);
        float turn = floor((fTime + burst * 0.71) / period), t = fract((fTime + burst * 0.71) / period) * period;
        vec2 r = fract(sin(vec2(burst * 17.1 + turn * 3.7, burst * 5.3 + turn * 11.9)) * 4375.85);
        float s = floor((fCam.z + r.y * 260.0) / 6.0) * 6.0;
        vec3 v = vec3((aSeed.y - 0.5) * 11.0, 7.0 + 15.0 * aSeed.z, (aSeed.w - 0.5) * 11.0);
        vec3 p = vec3(fCam.x * 0.0 + (r.x - 0.5) * 44.0, 0.0, s) + vec3(v.x * t, v.y * t - 11.0 * t * t, v.z * t);
        vec3 vel = vec3(v.x, v.y - 22.0 * t, v.z);
        float size = 0.16 + 0.34 * aSeed.z * aSeed.w, life = step(0.0, p.y);
        heat = 1.0 - 0.45 * t;` : `
        vec3 box = vec3(90.0, 55.0, 190.0);
        vec3 p = aSeed.xyz * box;
        float rise = 2.0 + 7.0 * aSeed.w;
        p.y = mod(p.y + fTime * rise, box.y);
        p.x = mod(p.x + sin(fTime * 0.9 + aSeed.w * 30.0 + p.y * 0.18) * 3.0 - fCam.x + box.x * 0.5, box.x) + fCam.x - box.x * 0.5;
        p.z = mod(p.z - fCam.z + 20.0, box.z) + fCam.z - 20.0;
        vec3 vel = vec3(cos(fTime * 0.9 + aSeed.w * 30.0 + p.y * 0.18) * 2.7, rise, -3.0);
        float size = 0.05 + 0.13 * aSeed.w * aSeed.x, life = smoothstep(55.0, 32.0, p.y) * smoothstep(0.0, 3.0, p.y) * step(0.3, fract(aSeed.w * 7.0) + 0.2 * sin(fTime * 7.0 + aSeed.x * 40.0) + 0.2);
        heat = 0.55 + 0.45 * aSeed.z;`;
    const m = new T.Mesh(g, fireShader(`
      attribute vec4 aSeed; varying vec2 vQ; varying float vHeat;
      void main(){
        float heat;
        ${move}
        vec3 w = vec3(p.x + fOrg.x, p.y, fOrg.y - p.z);
        vec4 c = viewMatrix * vec4(w, 1.0);
        /* stretched a little along its path */
        vec3 mv = mat3(viewMatrix) * vec3(vel.x, vel.y, -vel.z);
        vec2 d = normalize(mv.xy + vec2(1e-4)), e = vec2(-d.y, d.x);
        float far = max(1.0, -c.z * 0.006);
        c.xy += (d * position.x * (1.0 + min(length(mv.xy) * 0.09, 3.0)) + e * position.y) * size * far * life;
        vQ = position.xy; vHeat = heat * life * smoothstep(1.5, 7.0, -c.z);
        gl_Position = projectionMatrix * c;
      }`, `
      varying vec2 vQ; varying float vHeat;
      void main(){
        float a = smoothstep(1.0, 0.25, length(vQ));
        gl_FragColor = vec4(molten(vHeat) * a * step(0.02, vHeat), a);${END}
      }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    m.frustumCulled = false; m.renderOrder = 6;
    return m;
  }

  /* ---- the sky: stars, the disk of the black hole through gaps, and the ash plume with its own glow ---- */
  function fireSky(low) {
    const hole = CLOUDS.slice(CLOUDS.indexOf("vec3 hole("));
    const m = new T.Mesh(new T.SphereGeometry(3000, low ? 24 : 40, low ? 16 : 24), new T.ShaderMaterial({
      uniforms: Object.assign({ cHole: { value: 1 }, cTime: C.cTime }, F), side: T.BackSide, depthWrite: false,
      vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }",
      fragmentShader: `precision highp float;
      uniform float fTime, fFlash, cHole, cTime; uniform vec3 fBolt; uniform sampler2D cNoise; varying vec3 vD;
      ${hole}
      float star(vec3 d, float scale){
        vec3 p = d * scale, i = floor(p), f = p - i - 0.5;
        float h = fract(sin(dot(i, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        return step(0.975, h) * smoothstep(0.32, 0.05, length(f)) * (0.3 + 2.5 * pow(fract(h * 91.0), 6.0));
      }
      void main(){
        vec3 d = normalize(vD);
        float y = d.y, az = atan(d.x, -d.z);
        vec3 c = mix(vec3(0.030, 0.038, 0.095), vec3(0.006, 0.010, 0.040), smoothstep(0.05, 0.7, y));
        /* the river of far worlds: a band of faint gas */
        float band = exp(-pow((dot(d, normalize(vec3(0.5, 0.72, 0.48)))) * 4.0, 2.0));
        c += vec3(0.05, 0.045, 0.085) * band * (0.3 + 1.4 * texture2D(cNoise, d.xz * 0.9 + d.y).r);
        c += vec3(0.75, 0.83, 1.0) * (star(d, 160.0) + star(d, 300.0) * 0.6) * smoothstep(0.02, 0.2, y);
        c = hole(d, c);
        /* smoke in decks, torn open here and there */
        vec2 q = d.xz / (max(y, 0.0) + 0.16);
        vec2 drift = vec2(fTime * 0.004, fTime * 0.007);
        float n = texture2D(cNoise, q * 0.11 + drift).r * 0.58 + texture2D(cNoise, q * 0.31 - drift * 0.7 + 0.3).g * 0.30 + texture2D(cNoise, q * 0.93 + 0.7).g * 0.14;
        float cover = smoothstep(0.50, 0.66, n + 0.10 * smoothstep(0.35, 0.0, y));
        /* keep a window round the disk */
        cover *= 1.0 - 0.55 * smoothstep(0.93, 0.995, dot(d, normalize(vec3(-0.15, 0.2, -0.98))));
        float under = texture2D(cNoise, q * 0.11 + drift + q * 0.006).r;
        vec3 deck = mix(vec3(0.030, 0.014, 0.030), vec3(0.34, 0.055, 0.015), exp(-max(y, 0.0) * 4.5) * (0.4 + 1.2 * under));
        deck += vec3(0.06, 0.09, 0.22) * smoothstep(0.66, 0.52, n) * smoothstep(0.1, 0.5, y);
        c = mix(c, deck, cover * 0.94);
        /* the glow of the whole molten land on the horizon */
        float warm = 0.7 + 0.6 * texture2D(cNoise, vec2(az * 0.21, 0.4)).r;
        c = mix(c, vec3(0.62, 0.115, 0.012) * warm, exp(-max(y, 0.0) * 11.0) * 0.92);
        /* far volcanoes: their black cones and the fire in their throats */
        for (int k = 0; k < 3; k++) {
          float a0 = k == 0 ? 0.20 : k == 1 ? -0.95 : 1.25, high = k == 0 ? 0.115 : k == 1 ? 0.19 : 0.14, wide = k == 0 ? 0.30 : k == 1 ? 0.46 : 0.36;
          float da = az - a0, shape = high * pow(max(1.0 - abs(da) / wide, 0.0), 1.7) + (texture2D(cNoise, vec2(az * 0.9, 0.11 * float(k))).g - 0.5) * 0.018;
          float top = high * 0.78;
          shape = min(shape, top + (texture2D(cNoise, vec2(az * 3.1, 0.5)).g - 0.5) * 0.02);
          /* the fountain: jets that rise and fall back */
          vec2 f = vec2(da, y - top);
          if (abs(da) < 0.09 && f.y > -0.01 && f.y < 0.12) {
            float spray = texture2D(cNoise, vec2(da * 9.0 + float(k), f.y * 5.0 - fTime * 0.32)).g;
            float cone = exp(-pow(da / (0.008 + f.y * 0.34), 2.0)) * smoothstep(0.11, 0.0, f.y);
            c += vec3(2.6, 0.75, 0.08) * cone * smoothstep(0.42, 0.72, spray) * 1.2 + vec3(0.5, 0.09, 0.01) * exp(-dot(f, f) * 900.0);
          }
          float in_ = smoothstep(0.0, 0.004, shape - y) * step(0.001, shape);
          if (in_ > 0.0) {
            float flank = texture2D(cNoise, vec2(da * 8.0 + (top - y) * 2.0, (top - y) * 1.1)).g;
            vec3 rock = vec3(0.020, 0.010, 0.022) + vec3(0.05, 0.07, 0.16) * smoothstep(-0.2, -0.0, -da) * 0.25;
            rock += vec3(1.6, 0.32, 0.02) * smoothstep(0.035, 0.0, abs(flank - 0.60)) * smoothstep(top - 0.11, top, y);
            c = mix(c, mix(rock, vec3(0.42, 0.075, 0.012), exp(-max(y, 0.0) * 26.0)), in_);
          }
        }
        /* the great ash plume: billows rising from beyond the hills and spreading, red from below, cold on top */
        float ph = max(y + 0.02, 0.0), axis = -0.46 + 0.55 * ph * ph + 0.05 * sin(ph * 11.0);
        float wide = 0.055 + 0.42 * pow(ph, 1.5);
        vec2 b = vec2((az - axis), y);
        float n1 = texture2D(cNoise, b * 1.3 + vec2(0.0, -fTime * 0.006)).r, n2 = texture2D(cNoise, b * 3.4 + vec2(fTime * 0.002, -fTime * 0.012)).r, n3 = texture2D(cNoise, b * 2.2 - vec2(0.0, fTime * 0.01)).g;
        float billow = n1 * 0.66 + n2 * 0.26 + n3 * 0.08;
        float r = abs(b.x) / wide + (0.5 - billow) * 1.8;
        float body = smoothstep(1.15, 0.55, r) * smoothstep(0.72, 0.5, y) * step(abs(az - axis), 1.3);
        if (body > 0.001) {
          float lift = texture2D(cNoise, b * 3.4 + vec2(fTime * 0.002, -fTime * 0.012) - vec2(0.0, 0.045)).r;
          float lit = clamp((lift - n2) * 4.0 + 0.35, 0.0, 1.0);
          vec3 ash = mix(vec3(0.020, 0.008, 0.012), vec3(0.070, 0.050, 0.095), smoothstep(0.12, 0.45, y));
          ash += vec3(1.05, 0.17, 0.014) * exp(-max(y, 0.0) * 7.5) * lit * (0.5 + 0.9 * n3);
          ash += vec3(0.10, 0.15, 0.36) * smoothstep(0.15, 0.45, y) * clamp((n2 - lift) * 3.0, 0.0, 1.0);
          ash += vec3(0.22, 0.04, 0.012) * smoothstep(0.75, 1.0, r) * exp(-y * 5.0);
          /* lightning lights the ash round it from inside */
          float near = exp(-(1.0 - dot(d, fBolt)) * 55.0);
          ash += vec3(0.42, 0.36, 0.75) * fFlash * near * near * (0.15 + 1.6 * n2 * n2);
          c = mix(c, ash, body * 0.97);
        }
        c += vec3(0.20, 0.20, 0.40) * fFlash * exp(-(1.0 - dot(d, fBolt)) * 16.0) * 0.45;
        gl_FragColor = vec4(c, 1.0);${END}
      }` }));
    m.frustumCulled = false; m.renderOrder = -100;
    return m;
  }

  /* ---- lightning: one forked path that grows from the plume, glows and fades. One strike in 3.6 s ---- */
  function boltMesh() {
    const MAX = 420, g = new T.BufferGeometry(), P = new Float32Array(MAX * 4 * 3), data = new Float32Array(MAX * 4 * 3), idx = [];
    for (let i = 0; i < MAX; i++) { const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("aData", new T.BufferAttribute(data, 3)); g.setIndex(idx); g.setDrawRange(0, 0);
    const uni = { uGrow: { value: 0 }, uAmp: { value: 0 } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: "attribute vec3 aData; varying vec3 vD; void main(){ vD = aData; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p; }",
      fragmentShader: `precision highp float; uniform float uGrow, uAmp; varying vec3 vD;
        void main(){
          /* x: across -1..1, y: how far along the path, z: thickness */
          if (vD.y > uGrow) discard;
          float a = abs(vD.x), core = smoothstep(0.32, 0.10, a), halo = exp(-a * a * 4.0) * 0.22;
          vec3 c = vec3(2.6, 2.4, 3.4) * core * vD.z + vec3(0.45, 0.35, 1.0) * halo;
          float tip = 1.0 + 1.5 * smoothstep(uGrow - 0.07, uGrow, vD.y);
          gl_FragColor = vec4(c * uAmp * tip, 1.0);${END}
        }` }));
    m.frustumCulled = false; m.renderOrder = -50;
    const A = new T.Vector3(), B = new T.Vector3(), D = new T.Vector3(), S = new T.Vector3();
    let count = 0;
    const seg = (a, b, w, o0, o1, thick) => {
      if (count >= MAX) return;
      D.copy(b).sub(a); S.crossVectors(D, a).normalize().multiplyScalar(w);
      const k = count * 12;
      [[a, -1, o0], [a, 1, o0], [b, -1, o1], [b, 1, o1]].forEach(([p, side, o], i) => { P.set([p.x + S.x * side, p.y + S.y * side, p.z + S.z * side], k + i * 3); data.set([side, o, thick], k + i * 3); });
      count++;
    };
    /* dir(az, el) at the plume's distance */
    m.strike = (seed) => {
      count = 0;
      let n = 0; const rnd = () => hash(seed, 900 + n++);
      const at = (az, el) => new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(1500);
      const az0 = -0.46 + (rnd() - 0.5) * 0.22, el0 = 0.30 + 0.16 * rnd(), az1 = az0 + (rnd() - 0.5) * 0.5, el1 = 0.03 + 0.08 * rnd();
      const branch = (from, to, depth, o0, o1, width) => {
        let pts = [from, to];
        for (let round = 0, amp = from.distanceTo(to) * 0.17; round < (depth ? 3 : 5); round++, amp *= 0.52) {
          const next = [pts[0]];
          for (let i = 0; i + 1 < pts.length; i++) { const c = pts[i].clone().add(pts[i + 1]).multiplyScalar(0.5); c.x += (rnd() - 0.5) * amp * 2; c.y += (rnd() - 0.5) * amp; c.z += (rnd() - 0.5) * amp; next.push(c, pts[i + 1]); }
          pts = next;
        }
        for (let i = 0; i + 1 < pts.length; i++) {
          const k0 = i / (pts.length - 1), k1 = (i + 1) / (pts.length - 1), w = width * (1 - 0.6 * k0);
          seg(pts[i], pts[i + 1], w, lerp(o0, o1, k0), lerp(o0, o1, k1), depth ? 0.35 : 1);
          if (depth === 0 && i > 2 && i < pts.length - 4 && rnd() < 0.2) {
            const side = pts[i].clone().add(new T.Vector3((rnd() - 0.5) * 330, -40 - rnd() * 170, (rnd() - 0.5) * 100));
            branch(pts[i], side, 1, lerp(o0, o1, k0), lerp(o0, o1, k0) + 0.3, w * 0.55);
          }
        }
      };
      branch(at(az0, el0), at(az1, el1), 0, 0, 1, 9);
      g.setDrawRange(0, count * 6); g.attributes.position.needsUpdate = true; g.attributes.aData.needsUpdate = true;
      F.fBolt.value.copy(at((az0 + az1) / 2, (el0 + el1) / 2)).normalize();
    };
    m.uni = uni;
    return m;
  }

  const FCHUNK = 64, F0 = -192, F1 = 3200;
  class Fire {
    constructor(scene, Q) { this.q = Q || {}; this.low = !!this.q.low; this.group = new T.Group(); this.group.visible = false; scene.add(this.group); this.chunks = new Map(); this.filled = -1e9; this.built = false; this.exposure = 1; this.slot = -1; }
    get visible() { return this.group.visible; }
    set visible(v) { this.group.visible = !!v; }
    light() {
      const n = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
      return { dir: n(-0.28, 0.20, -0.94), sun: [1.25, 0.45, 0.14], zen: [0.012, 0.018, 0.060], mid: [0.020, 0.028, 0.085], warm: [0.42, 0.075, 0.014], cool: [0.075, 0.020, 0.030], amb: [0.085, 0.115, 0.27], gnd: [0.62, 0.17, 0.028], den: 0.0006, exposure: 1 };
    }
    async build() {
      await textures();
      if (!U.uNoise.value) U.uNoise.value = C.cNoise.value;
      const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.calm = calm; F.fShim.value = calm ? 0 : 1;
      this.sky = fireSky(this.low); this.group.add(this.sky);
      this.wallMat = fireShader(WALL_V, WALL_F, { side: T.DoubleSide });
      this.beamMat = fireShader(BEAM_V, BEAM_F, { side: T.DoubleSide });
      this.lavaMat = fireShader(LAVA_V, LAVA_F, { side: T.DoubleSide });
      this.rimMat = fireShader(RIM_V, RIM_F, { side: T.DoubleSide });
      await tick();
      const add = (mesh, s) => { mesh.userData.s = s; this.group.add(mesh); return mesh; };
      /* the arches and the islands of the lake */
      this.beams = G.FIRE_ARCHES.map((a) => add(archMass(a).mesh(this.wallMat), a[0]));
      this.beams.push(add(islandMass().mesh(this.wallMat), 1150));
      await tick();
      /* leaning columns, one mesh each so that what is behind is not drawn */
      const groups = new Map();
      for (const c of G.solids("fire")) if (c.kind === "lean") { const key = c.kind + c.of; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(c); }
      let seed = 5;
      for (const list of groups.values()) {
        const m = beamMesh(list.map((c) => [[c.a[0], c.a[1], -c.a[2]], [c.b[0], c.b[1], -c.b[2]], c.r, seed += 13]), this.beamMat);
        m.userData.s = list[0].of; this.group.add(m); this.beams.push(m);
      }
      /* the columns that fall: built lying down, turned about their foot */
      this.fallers = G.solids("fire").filter((c) => c.kind === "fall").map((c, i) => {
        const side = c.a[0] > G.bend(c.of) ? 1 : -1, d = [c.b[0] - c.a[0], c.b[1] - c.a[1]];
        const m = beamMesh([[[0, 0, 0], [d[0], d[1], 0], c.r, 700 + i * 31]], this.beamMat);
        m.frustumCulled = false; m.position.set(c.a[0], c.a[1], -c.of); m.userData = { s: c.of, side, foot: c.a, rest: Math.atan2(d[1], d[0]) }; this.group.add(m); return m;
      });
      this.fallMat = fireShader(FALL_V, FALL_F, { side: T.DoubleSide });
      this.pours = G.FALLS.map((f) => { const m = new T.Mesh(fallGeometry(f), this.fallMat); m.userData.s = f[0]; this.group.add(m); return m; });
      this.glow = glows(160); this.group.add(this.glow);
      this.spray = embers(this.low ? 130 : 260, true); this.group.add(this.spray);
      this.ember = embers(this.low ? 320 : 700, false); this.group.add(this.ember);
      this.bolt = boltMesh(); this.group.add(this.bolt);
      this.built = true;
    }
    chunk(n) {
      const s0 = n * FCHUNK + F0, NS = this.low ? 10 : 18, NU = this.low ? 14 : 24, m = [];
      /* the two walls: every column whose middle lies in this stretch */
      for (const side of [-1, 1]) {
        const mass = new Mass();
        for (let k = G.columnIndex(s0, side); ; k++) { const w = G.wallColumn(k, side); if (w.s >= s0 + FCHUNK) break; if (w.s >= s0) addColumn(mass, w); }
        const wall = mass.mesh(this.wallMat); this.group.add(wall); m.push(wall);
      }
      /* the river under this stretch, a little way under the walls */
      const P = new Float32Array((NS + 1) * (NU + 1) * 3), shore = new Float32Array((NS + 1) * (NU + 1)), idx = [];
      for (let j = 0; j <= NS; j++) {
        const s = s0 + j * FCHUNK / NS;
        const [l, r] = G.faces(s), [wl, wr] = [-1, 1].map((side) => G.wallColumn(G.columnIndex(s, side), side));
        const near = (side) => { const w = side < 0 ? wl : wr; return w.steps[0] ? G.STEP * w.steps.filter((h) => h > 0).length : 0; };
        const a = l + near(-1), b = r - near(1);
        for (let i = 0; i <= NU; i++) { const u = lerp(l - 7, r + 7, i / NU); P.set([u, 0.35, -s], (j * (NU + 1) + i) * 3); shore[j * (NU + 1) + i] = Math.min(u - a, b - u); }
      }
      for (let j = 0; j < NS; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("aShore", new T.BufferAttribute(shore, 1)); g.setIndex(idx);
      const lava = new T.Mesh(g, this.lavaMat); lava.frustumCulled = false; this.group.add(lava); m.push(lava);
      /* the plateau beyond the columns, both sides */
      const RS = 6, RU = 14, Q = [], qi = [];
      for (const side of [-1, 1]) {
        const base = Q.length / 3;
        for (let j = 0; j <= RS; j++) {
          const s = s0 + j * FCHUNK / RS, col = G.wallColumn(G.columnIndex(s, side), side), c = col.c, w = col.face, lip = Math.max(6, col.top + col.cap);
          for (let i = 0; i <= RU; i++) {
            const k = i / RU, d = 6 + Math.pow(k, 1.7) * 540;
            const y = i ? lip * (0.8 + 0.45 * k) + 80 * k * (1 - Math.abs(G.noise(s / 47 + side * 9, d / 55) * 2 - 1)) + 26 * k * (G.noise(s / 21, d / 17 + side * 7) - 0.5) - 26 * smooth(0.02, 0.3, k) - 3 - (i === RU ? 60 : 0) : lip - 2;
            Q.push(c + side * (w + d), y, -s);
          }
        }
        for (let j = 0; j < RS; j++) for (let i = 0; i < RU; i++) { const a = base + j * (RU + 1) + i, b = a + 1, c = a + RU + 1, d = c + 1; qi.push(a, b, c, b, d, c); }
      }
      const r = new T.BufferGeometry(); r.setAttribute("position", new T.Float32BufferAttribute(Q, 3)); r.setIndex(qi); r.computeBoundingSphere();
      const rim = new T.Mesh(r, this.rimMat); this.group.add(rim); m.push(rim);
      return m;
    }
    ground(s, all) {
      const from = Math.max(0, Math.floor((s - 80 - F0) / FCHUNK)), to = Math.floor((s + (this.low ? 700 : 1100) - F0) / FCHUNK);
      for (const [n, c] of this.chunks) if (n < from || n > to) { for (const m of c) { this.group.remove(m); m.geometry.dispose(); } this.chunks.delete(n); }
      let budget = all ? 999 : 1;
      for (let n = from; n <= to && budget > 0; n++) if (!this.chunks.has(n)) { this.chunks.set(n, this.chunk(n)); budget--; }
    }
    /* s: metres into the fire world, t: story second, time: seconds, ship: {x, y, z, u?}, snap after a jump */
    update(s, t, time, ship, snap) {
      if (!this.built) return;
      const l = this.light(t); this.exposure = l.exposure;
      const x0 = ship.u === undefined ? 0 : ship.x - ship.u, z0 = ship.z + s;
      this.group.position.set(x0, 0, z0); C.cOrg.value.set(x0, z0); C.cTime.value = time % 3600; F.fCam.value.set(ship.x - x0, ship.y, s);
      U.uTime.value = time; U.uSunDir.value.set(...l.dir); U.uSunCol.value.setRGB(...l.sun);
      U.uZen.value.setRGB(...l.mid); U.uHor.value.setRGB(...l.warm); U.uHaze.value.setRGB(...l.cool); U.uAmb.value.setRGB(...l.amb); U.uGnd.value.setRGB(...l.gnd);
      U.uDen.value = l.den; U.uCloud.value = 0; U.uSmoke.value = U.uFire.value = U.uEmber.value = U.uFlash.value = U.uBlast.value = 0;
      this.ground(s, snap);
      for (const m of this.beams) { const d = m.userData.s - s; m.visible = d > -60 && d < 900; }
      for (const m of this.pours) { const d = m.userData.s - s; m.visible = d > -60 && d < 1000; }
      /* the four falls that light the rock round the ship */
      const near = G.FALLS.map((f) => [Math.abs(f[0] - s - 60), f]).sort((p, q) => p[0] - q[0]).slice(0, 4);
      near.forEach(([, [fs, side, lip, width]], i) => F.fFall.value[i].set(fallFace(fs, side) - side * 4, fs, lip, 0.7 + width / 18));
      const gl = this.glow; gl.clear();
      for (const [fs, side, , width] of G.FALLS) {
        const d = fs - s; if (d < -40 || d > 800) continue;
        const u = fallFace(fs, side) - side * 4, n = width > 12 ? 24 : 10;
        for (let k = 0; k < n; k++) {
          const a = (time * (0.3 + 0.4 * hash(k, 12)) + hash(k, fs)) % 1, x = hash(fs, k + 3) - 0.5;
          gl.put(u - side * (a * 8 * hash(k, 9)), 0.8 + a * (1 - a * 0.4) * 16 * hash(fs, k + 9), -(fs + x * (width + 5) * (0.8 + 0.5 * a)), 1.8 + 4.5 * a, [2.3, 0.6 - 0.3 * a, 0.05], 0.55 * Math.sin(a * Math.PI) + 0.08);
        }
      }
      /* falling columns: still upright far off, down and at rest well before the ship arrives */
      for (const m of this.fallers) {
        const d = m.userData.s - s, { side, foot, rest } = m.userData;
        m.visible = d > -60 && d < 800;
        if (!m.visible) continue;
        const k = clamp((G.FALL_FROM - d) / (G.FALL_FROM - G.FALL_DONE), 0, 1);
        /* upright it leans just out of the wall; it goes over slowly, then fast, and rocks once as it lands */
        const up = Math.PI / 2 - side * 0.04, shake = k >= 1 ? Math.sin((G.FALL_DONE - d) * 0.35) * 0.018 * Math.exp(-(G.FALL_DONE - d) / 22) : 0;
        m.rotation.z = lerp(up, rest, k * k * k) + side * Math.abs(shake);
        if (k > 0 && d > 20) {
          const burst = smooth(0, 0.2, k) * (1 - 0.6 * smooth(0.7, 1, k));
          for (let i = 0; i < 6; i++) { const a = (time * 0.6 + hash(i, 61)) % 1; gl.put(foot[0] - side * (2 + 5 * a) + (hash(i, 62) - 0.5) * 6, foot[1] + (hash(i, 63) - 0.3) * 8 - a * 6, -(m.userData.s + (hash(i, 64) - 0.5) * 8), 3 + 5 * a, [1.5, 0.35, 0.05], 0.7 * burst * (1 - a)); }
        }
      }
      gl.done();
      /* lightning: a strike every 3.6 s, so never more than one flash in three seconds */
      const slot = Math.floor(time / 3.6), age = time - slot * 3.6 - 0.45 * hash(slot, 77);
      if (slot !== this.slot) { this.slot = slot; this.bolt.strike(slot % 512); }
      const soft = this.calm, grow = soft ? 1 : clamp(age / 0.32, 0, 1);
      const amp = age < 0 || hash(slot, 78) < 0.15 ? 0 : (age < 0.32 ? (soft ? smooth(0, 0.32, age) : 0.75) : Math.exp(-(age - 0.32) / (soft ? 0.9 : 0.5))) * (soft ? 0.4 : 1);
      this.bolt.uni.uGrow.value = grow; this.bolt.uni.uAmp.value = amp; this.bolt.visible = amp > 0.01;
      F.fFlash.value = amp * (age < 0.32 && !soft ? grow * 0.8 : 1);
    }
  }

  window.JourneyWormWorlds = { Fire, Coast };
})();
