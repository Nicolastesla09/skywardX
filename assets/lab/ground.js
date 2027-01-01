/* SKY-200: Ground & orbital experiments.
   1) drop: the Moon (LOLA heights, baked craters, an Apollo-style walker, footprints, dust, the Earth) and other
      worlds, with Galileo's free-fall drop tower.
   2) orbit: Live 60 FPS Point Nemo (Asteria + Elytra) ocean ascent seamlessly handing off to a
      photorealistic 3D Earth orbit sandbox with glowing anti-aliased Ribbon trajectories. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, P = window.LabPhysics, FX = window.LabFX;
  const L = (vi, en) => ({ vi, en });
  const NAMES = {
    earth: L("Trái Đất", "Earth"),
    moon: L("Mặt Trăng", "Moon"),
    mars: L("Sao Hỏa", "Mars"),
    venus: L("Sao Kim", "Venus"),
    mercury: L("Sao Thủy", "Mercury"),
    titan: L("Titan", "Titan"),
    pluto: L("Sao Diêm Vương", "Pluto"),
    jupiter: L("Sao Mộc", "Jupiter"),
  };
  const SUNV = new T.Vector3(-0.62, 0.36, 0.70).normalize();

  const lit = (col, o) => K.mat(Object.assign({
    uniforms: {
      uC: { value: new T.Color(col[0], col[1], col[2]) },
      uSun: { value: SUNV },
      uAmb: { value: new T.Color(0.1, 0.1, 0.12) },
      uK: { value: 2.3 },
      uGlow: { value: (o && o.glow) || 0 },
      uSpec: { value: (o && o.spec) == null ? 0.45 : o.spec },
    },
    vertexShader: `
      out vec3 vN, vE;
      void main(){
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        vN = normalize(mat3(m) * normal);
        vec4 w = m * vec4(position, 1.);
        vE = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      in vec3 vN, vE; out vec4 o;
      uniform vec3 uC, uSun, uAmb;
      uniform float uK, uGlow, uSpec;
      void main(){
        vec3 N = normalize(vN), V = normalize(vE);
        if (dot(N, V) < 0.) N = -N;
        float d = max(dot(N, uSun), 0.);
        float spec = pow(max(dot(N, normalize(V + uSun)), 0.), 48.) * uSpec * d;
        vec3 rim = uAmb * pow(1. - max(dot(N, V), 0.), 2.6) * 0.85;
        o = vec4(uC * (d * uK + uAmb * (1.2 + N.y * 0.6)) + spec + rim + uC * uGlow, 1.);
      }`,
    side: T.DoubleSide,
  }, o && o.mat));

  /* ---------- falling & lunar walking (SKY-227: the Moon as a photograph) ----------
     Ground: heights around the site from the LOLA patch (assets/explore/data, about 500 m a sample) with the Moon's
     curvature; within 64 m, where no data exists, craters drawn from their size-frequency law and baked offline
     (tools/films/bake-lab-moon.py). Models: tools/films/bake-lab-moon-props.py. Sun, shadows and brightness law are
     computed; the Sun's and the Earth's places in the sky are chosen so that both serve the picture. */
  const SKY = {
    earth: [[0.42, 0.62, 0.95], [0.11, 0.25, 0.66]], moon: [[0, 0, 0], [0, 0, 0]],
    mars: [[0.62, 0.40, 0.26], [0.30, 0.20, 0.15]], venus: [[0.62, 0.36, 0.11], [0.46, 0.24, 0.055]],
    mercury: [[0, 0, 0], [0, 0, 0]], titan: [[0.36, 0.20, 0.055], [0.24, 0.12, 0.025]],
    pluto: [[0.02, 0.03, 0.06], [0, 0, 0]],
  };
  /* two soil colours (linear albedo), relief: craters, hills (m), ripples; rocks: colour, how many, how flat; light */
  const GROUND = {
    moon: { a: [0.082, 0.077, 0.070], b: [0.102, 0.097, 0.089], crater: 1, hills: 0, tile: 1, ripple: 0, rock: [0.125, 0.12, 0.112], rocks: 1, flat: 1, sun: [1.52, 1.48, 1.41], ls: 1, sh: 1, haze: 0, detail: 1 },
    mercury: { a: [0.105, 0.092, 0.078], b: [0.145, 0.130, 0.112], crater: 1.15, hills: 40, tile: 1, ripple: 0, rock: [0.16, 0.14, 0.12], rocks: 0.8, flat: 1, sun: [2.2, 2.1, 1.95], ls: 1, sh: 1, haze: 0, detail: 1 },
    mars: { a: [0.23, 0.098, 0.040], b: [0.34, 0.165, 0.072], crater: 0.22, hills: 90, tile: 0.8, ripple: 1, rock: [0.14, 0.073, 0.045], rocks: 1.7, flat: 0.8, sun: [1.35, 1.14, 0.96], ls: 0.25, sh: 0.92, haze: 2600, detail: 1 },
    venus: { a: [0.11, 0.072, 0.038], b: [0.16, 0.105, 0.055], crater: 0.04, hills: 60, tile: 0.45, ripple: 0, rock: [0.10, 0.068, 0.040], rocks: 2.2, flat: 0.34, sun: [0.95, 0.56, 0.20], ls: 0, sh: 0.3, haze: 240, detail: 1 },
    titan: { a: [0.12, 0.072, 0.030], b: [0.19, 0.115, 0.050], crater: 0, hills: 45, tile: 0.55, ripple: 0.5, rock: [0.24, 0.17, 0.085], rocks: 2.4, flat: 0.55, sun: [0.80, 0.50, 0.20], ls: 0, sh: 0.3, haze: 190, detail: 0.6 },
    pluto: { a: [0.42, 0.34, 0.27], b: [0.66, 0.60, 0.53], crater: 0.4, hills: 120, tile: 0.4, ripple: 0.25, rock: [0.55, 0.53, 0.52], rocks: 0.5, flat: 0.7, sun: [0.62, 0.64, 0.70], ls: 0.3, sh: 1, haze: 0, detail: 0.7 },
    earth: { a: [0.30, 0.215, 0.125], b: [0.42, 0.32, 0.20], crater: 0, hills: 110, tile: 0.55, ripple: 0.35, rock: [0.20, 0.15, 0.10], rocks: 0.5, flat: 0.7, sun: [1.55, 1.48, 1.36], ls: 0, sh: 0.9, haze: 5200, detail: 0.8 },
  };
  /* LOLA patches (b: west edge, north edge, width, height in radians) and where we stand */
  const SITES = {
    apollo11: { w: 704, h: 544, q: 2, b: [0.31415927, 0.08726646, 0.20943951, 0.15358897], lon: 23.473, lat: 0.674, vi: "Biển Tĩnh Lặng (Apollo 11)", en: "Sea of Tranquility (Apollo 11)" },
    tycho: { w: 576, h: 544, q: 3, b: [-0.30543262, -0.66671577, 0.21816616, 0.15009832], lon: -11.05, lat: -43.72, vi: "Hố va chạm Tycho", en: "Tycho Crater" },
    copernicus: { w: 704, h: 640, q: 3, b: [-0.45378561, 0.25830873, 0.20943951, 0.1850049], lon: -19.93, lat: 9.22, vi: "Hố va chạm Copernicus", en: "Copernicus Crater" },
  };
  const RADIUS = { earth: 6371000, moon: 1737400, mars: 3389500, venus: 6051800, mercury: 2439700, titan: 2574700, pluto: 1188300 };
  const RM = 1737400, DEG = Math.PI / 180;
  const BASE = "./assets/films/data/hd/";

  async function inflate(url, kind) {
    const r = await (url.indexOf(BASE) === 0 ? window.SkyPacks.fetch(url) : fetch(url));
    if (!r.ok) throw new Error(url + " " + r.status);
    let bytes = new Uint8Array(await r.arrayBuffer());
    if (kind === "deflate" || (bytes[0] === 31 && bytes[1] === 139)) {
      bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(kind || "gzip"))).arrayBuffer());
    }
    return bytes;
  }

  /* heights (m) around a site from its patch; 0 where we stand */
  async function loadDem(id) {
    const s = SITES[id];
    const b = await inflate("./assets/explore/data/p_" + id + ".bin", "deflate");
    const n = s.w * s.h, o = new Int16Array(n), f = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i % s.w, up = i >= s.w ? o[i - s.w] : 0, l = x ? o[i - 1] : up, ul = x && i >= s.w ? o[i - s.w - 1] : up;
      o[i] = (b[i] | (b[n + i] << 8)) + (i < s.w ? (x ? l : 0) : l + up - ul);
      f[i] = o[i] * s.q;
    }
    // row 0 of the patch is its north edge
    const west = s.b[0], north = s.b[1], width = s.b[2], height = s.b[3];
    const at = (x, z) => {
      const lon = s.lon * DEG + x / (RM * Math.cos(s.lat * DEG)), lat = s.lat * DEG - z / RM;
      const u = Math.min(s.w - 1.001, Math.max(0, (lon - west) / width * (s.w - 1)));
      const v = Math.min(s.h - 1.001, Math.max(0, (north - lat) / height * (s.h - 1)));
      const i = Math.floor(u), j = Math.floor(v), a = u - i, c = v - j, k = j * s.w + i;
      return (f[k] * (1 - a) + f[k + 1] * a) * (1 - c) + (f[k + s.w] * (1 - a) + f[k + s.w + 1] * a) * c;
    };
    const h0 = at(0, 0);
    return (x, z) => at(x, z) - h0;
  }

  async function loadNearHeights() {
    const b = await inflate(BASE + "lab-moon-h.bin"), d = new DataView(b.buffer, b.byteOffset, b.byteLength), N = 1024 + 1;
    const h = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0, v = 0; x < N; x++) { v = (v + d.getInt16((y * N + x) * 2, true)) << 16 >> 16; h[y * N + x] = v / 1000; }
    return (x, z) => {
      const u = (x + 64) * 8, w = (z + 64) * 8;
      if (u < 0 || w < 0 || u >= 1024 || w >= 1024) return 0;
      const i = Math.floor(u), j = Math.floor(w), a = u - i, c = w - j, k = j * N + i;
      return (h[k] * (1 - a) + h[k + 1] * a) * (1 - c) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * c;
    };
  }

  async function loadProps() {
    const b = await inflate(BASE + "lab-moon-props.bin"), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    const len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
    const out = {};
    for (const e of head) {
      let o = 4 + len + e.off;
      const P = new Int16Array(buf, o, e.n * 4); o += e.n * 8;
      const N = new Int8Array(buf, o, e.n * 4); o += e.n * 4;
      const C = new Uint8Array(buf, o, e.n * 4); o += e.n * 4;
      const I = new Uint16Array(buf, o, e.ni);
      const pos = new Float32Array(e.n * 3), nrm = new Float32Array(e.n * 3), col = new Float32Array(e.n * 4), mat = new Float32Array(e.n);
      for (let i = 0; i < e.n; i++) {
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] * e.scale; nrm[i * 3 + k] = N[i * 4 + k] / 127; col[i * 4 + k] = (C[i * 4 + k] / 255) ** 2; }
        col[i * 4 + 3] = C[i * 4 + 3] / 255;
        mat[i] = N[i * 4 + 3];
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.BufferAttribute(nrm, 3));
      g.setAttribute("aCol", new T.BufferAttribute(col, 4));
      g.setAttribute("aMat", new T.BufferAttribute(mat, 1));
      g.setIndex(new T.BufferAttribute(I.slice(), 1));
      out[e.name] = g;
    }
    return out;
  }

  /* many simple shapes in one buffer: [geometry, colour, material, matrix] */
  function merge(list) {
    let nv = 0;
    const src = list.map(([g, c, m, x]) => { const h = g.index ? g.toNonIndexed() : g.clone(); if (x) h.applyMatrix4(x); nv += h.attributes.position.count; return [h, c, m]; });
    const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 4), mat = new Float32Array(nv);
    let o = 0;
    for (const [h, c, m] of src) {
      pos.set(h.attributes.position.array, o * 3); nrm.set(h.attributes.normal.array, o * 3);
      for (let i = 0; i < h.attributes.position.count; i++, o++) { col.set([c[0], c[1], c[2], 1], o * 4); mat[o] = m; }
      h.dispose();
    }
    for (const [g] of list) g.dispose();
    const out = new T.BufferGeometry();
    out.setAttribute("position", new T.BufferAttribute(pos, 3));
    out.setAttribute("normal", new T.BufferAttribute(nrm, 3));
    out.setAttribute("aCol", new T.BufferAttribute(col, 4));
    out.setAttribute("aMat", new T.BufferAttribute(mat, 1));
    return out;
  }

  const LIGHT = `
    uniform vec3 uSun, uSunC, uSky, uBounce, uHaze;
    uniform float uHazeL, uLS, uShK;
    uniform sampler2D uShA, uShB;
    uniform mat4 uShMA, uShMB;
    uniform vec2 uShPx;
    float pcf(sampler2D s, vec3 p, float bias){
      vec2 q = p.xy * uShPx.x - .5, f = fract(q); ivec2 i = ivec2(floor(q));
      float z = p.z - bias, a = 0.;
      for (int x = -1; x < 3; x++) for (int y = -1; y < 3; y++) {
        float lit = step(z, texelFetch(s, i + ivec2(x, y), 0).r);
        a += lit * (x == -1 ? 1. - f.x : x == 2 ? f.x : 1.) * (y == -1 ? 1. - f.y : y == 2 ? f.y : 1.);
      }
      return a / 9.;
    }
    float shadowAt(vec3 w, float k){
      vec3 p = (uShMA * vec4(w, 1.)).xyz * .5 + .5;
      float s = 1.;
      if (all(greaterThan(p.xy, vec2(.01))) && all(lessThan(p.xy, vec2(.99)))) s = pcf(uShA, p, .00005 * k);
      else {
        p = (uShMB * vec4(w, 1.)).xyz * .5 + .5;
        if (all(greaterThan(p.xy, vec2(.01))) && all(lessThan(p.xy, vec2(.99)))) s = pcf(uShB, p, .00022 * k);
      }
      return 1. - uShK * (1. - s);
    }
    /* how bright a surface looks from V, for its albedo: Lambert, or the Moon's law (Lommel-Seeliger with a
       backscatter phase curve and the opposition surge of Hapke) */
    float brdf(vec3 n, vec3 V){
      float mu0 = max(dot(n, uSun), 0.), mu = max(dot(n, V), 0.);
      float c = clamp(dot(V, uSun), -1., 1.), g = acos(c);
      float surge = 1. + .65 / (1. + tan(min(g, 3.) * .5) / .07);
      float moon = 2. * mu0 / (mu0 + mu + .06) * mix(.62, 1.12, .5 + .5 * c) * surge * smoothstep(0., .12, mu0);
      return mix(mu0, moon, uLS);
    }
    vec3 haze(vec3 col, float d){ return uHazeL > 0. ? mix(uHaze, col, exp(-d / uHazeL)) : col; }
  `;
  /* the far ground is drawn nearer than it is (same direction, same order) so that the camera's range holds it */
  const NEAR_FAR = `
    vec4 project(vec3 w){
      vec3 r = w - cameraPosition; float d = length(r);
      if (d > 500.) r *= (500. + 1300. * (1. - exp(-(d - 500.) / 9000.))) / d;
      return projectionMatrix * viewMatrix * vec4(cameraPosition + r, 1.);
    }
  `;
  const PROP_VS = NEAR_FAR + `
    in vec4 aCol; in float aMat;
    out vec3 vW, vN, vO, vON; out vec4 vC; out float vM;
    void main(){
      mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vec4 w = m * vec4(position, 1.);
      vW = w.xyz; vN = normalize(mat3(m) * normal); vC = aCol; vM = aMat; vO = position; vON = normal;
      gl_Position = project(w.xyz);
    }`;
  const PROP_FS = K.NOISE + LIGHT + `
    in vec3 vW, vN, vO, vON; in vec4 vC; in float vM; out vec4 o;
    uniform sampler2D uTile;
    uniform vec3 uRock, uSoil, uEarthDir;
    uniform float uGroundY, uDust, uRockK, uAir;
    vec3 env(vec3 r){
      vec3 ground = uBounce * 1.6 * (.75 + .5 * texture(uN, r * 1.7).r);
      vec3 sky = uSky * 1.2 + uHaze * uAir;
      vec3 c = mix(ground, sky, smoothstep(-.05, .02, r.y));
      c += uSunC * (pow(max(dot(r, uSun), 0.), 2600.) * 45. + pow(max(dot(r, uSun), 0.), 60.) * .25);
      c += vec3(.16, .30, .55) * smoothstep(.99955, .9998, dot(r, uEarthDir)) * (1. - uAir);
      return c;
    }
    void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
      int m = int(vM + .5);
      vec3 alb = vC.rgb;
      float ao = vC.a, sh = shadowAt(vW + N * .012, 1.);
      if (m == 4) {
        vec3 an = pow(abs(normalize(vON)), vec3(4.)); an /= an.x + an.y + an.z;
        vec3 p = vO * 1.3;
        vec4 tx = texture(uTile, p.zy * .9), ty = texture(uTile, p.xz * .9), tz = texture(uTile, p.xy * .9);
        vec4 t = tx * an.x + ty * an.y + tz * an.z;
        vec3 bump = vec3((ty.r - .5) * an.y + (tz.r - .5) * an.z, (tx.g - .5) * an.x + (tz.g - .5) * an.z, (tx.r - .5) * an.x + (ty.g - .5) * an.y);
        N = normalize(N + bump * 1.5);
        float speck = texture(uN, vO * 5.1).b;
        alb = uRock * (.55 + .9 * t.b) * (.82 + .36 * smoothstep(.3, .75, texture(uN, vO * 1.1).a)) * (1. + .7 * smoothstep(.72, .86, speck));
        alb = mix(alb, uSoil, smoothstep(.55, .95, N.y + (texture(uN, vO * 2.3).r - .5)) * .55);
        ao *= mix(.55, 1., smoothstep(0., .16, vW.y - uGroundY + .08));
        vec3 c = alb * (uSunC * brdf(N, V) * sh + (uSky + uBounce * (.6 - .4 * N.y)) * ao * 1.4);
        o = vec4(haze(c, distance(cameraPosition, vW)), 1.);
        return;
      }
      float mu0 = dot(N, uSun), nv = max(dot(N, V), 0.);
      vec3 H = normalize(V + uSun);
      if (m == 2) {                                   // gold visor: a curved mirror
        vec3 r = reflect(-V, N), f = vec3(1., .66, .26);
        f = mix(f, vec3(1.), pow(1. - nv, 5.));
        vec3 c = env(r) * f * (.55 + .45 * sh) + vec3(.012, .008, .003);
        o = vec4(c, 1.); return;
      }
      if (uDust > 0.) {                               // soil clings to the legs
        float k = smoothstep(.62, .02, vW.y - uGroundY) * smoothstep(.25, .75, texture(uN, vO * 4.3).r);
        alb = mix(alb, uSoil * 1.7, k * .75 * uDust);
      }
      float weave = 1.;
      if (m == 0) { weave = .93 + .14 * texture(uN, vO * 11.).b; N = normalize(N + (vec3(texture(uN, vO * 3.7).r, texture(uN, vO * 3.7 + .31).r, texture(uN, vO * 3.7 + .67).r) - .5) * .5); mu0 = dot(N, uSun); }
      float gloss = m == 1 ? 1. : m == 3 ? .12 : .04, rough = m == 1 ? 60. : 14.;
      vec3 diff = alb * weave * (m == 1 ? .45 : .72);
      vec3 c = diff * (uSunC * max((mu0 + .06) / 1.06, 0.) * sh + uSky * ao * 1.5 + uBounce * (.62 - .38 * N.y) * ao * 2.2);
      c += (m == 1 ? alb : vec3(1.)) * uSunC * pow(max(dot(N, H), 0.), rough) * gloss * sh * step(0., mu0) * (m == 1 ? 3. : 1.);
      if (m == 1) c += env(reflect(-V, N)) * alb * .45 * ao;
      o = vec4(haze(c, distance(cameraPosition, vW)), 1.);
    }`;

  function buildDrop(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.035, labels: [], fade: 1 };
    const st = {
      world: "moon", site: "apollo11", h: 10, air: true,
      run: false, done: null, t: 0, walk: true, camMode: "tower",
    };
    const tier = K.tier == null ? (ctx.low ? 0 : 1) : K.tier;
    // the Sun low, to the left and a little behind the walking camera: long hard shadows across the view
    const AHEAD = Math.atan2(-Math.sin(0.55), -Math.cos(0.55));
    const dirAt = (az, el) => new T.Vector3(Math.sin(AHEAD + az) * Math.cos(el), Math.sin(el), Math.cos(AHEAD + az) * Math.cos(el));
    const SUN = dirAt(112 * DEG, 21 * DEG), EARTH_DIR = dirAt(-18 * DEG, 14.5 * DEG);

    const u = {
      uHor: { value: new T.Vector3() }, uZen: { value: new T.Vector3() }, uSun: { value: SUN }, uInv: ctx.inv,
    };
    /* shared by everything that stands in the light */
    const L1 = {
      uN: { value: K.noiseBlock() }, uSun: { value: SUN }, uSunC: { value: new T.Vector3() }, uSky: { value: new T.Vector3() },
      uBounce: { value: new T.Vector3() }, uHaze: { value: new T.Vector3() }, uHazeL: { value: 0 }, uLS: { value: 1 }, uShK: { value: 1 },
      uShA: { value: null }, uShB: { value: null }, uShMA: { value: new T.Matrix4() }, uShMB: { value: new T.Matrix4() }, uShPx: { value: new T.Vector2() },
    };
    const tileMap = K.map("lab-regolith", { linear: true, sizes: ["2k"], color: [128, 128, 128] });
    const nearMap = K.map("lab-moon-near", { linear: true, sizes: ["2k"], color: [128, 128, 128] });
    for (const t of [tileMap, nearMap]) { t.wrapT = T.RepeatWrapping; t.anisotropy = 8; }

    /* ---- sky ---- */
    back.add(K.full(K.mat({
      depthTest: false, depthWrite: false, uniforms: u,
      vertexShader: "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); d = p.xyz / p.w; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `
        in vec3 d; out vec4 o;
        uniform vec3 uHor, uZen, uSun;
        void main(){
          vec3 q = normalize(d);
          float h = max(q.y, 0.), a = dot(uHor, vec3(1.));
          vec3 c = mix(uHor, uZen, pow(h, .44));
          float s = dot(q, uSun);
          c += (vec3(1., .95, .86) * 28. * smoothstep(.99999, .999993, s)) + uHor * .45 * pow(max(s, 0.), 22.) * step(.05, a);
          o = vec4(c, 1.);
        }`,
    })));
    const stars = K.stars(ctx.low ? 2600 : 4800, 17);
    stars.renderOrder = 1;
    back.add(stars);

    /* ---- the Earth: its true size (1.9 degrees across), lit by the same Sun, so its phase follows ---- */
    const eU = {
      uDay: { value: K.map("earth-day", { sizes: ["2k"], color: [30, 60, 120] }) },
      uCl: { value: K.map("earth-cloud", { linear: true, sizes: ["2k"] }) },
      uSun: { value: SUN }, uDir: { value: EARTH_DIR },
    };
    const earth = new T.Mesh(new T.SphereGeometry(1, 72, 48), K.mat({
      uniforms: eU, depthTest: false, depthWrite: false,
      vertexShader: "uniform vec3 uDir; out vec3 vN, vV; out vec2 vUv; void main(){ float r = 100. * .01658; vec3 p = uDir * 100. + position * r; vN = position; vUv = uv; vV = -p; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.); }",
      fragmentShader: `
        in vec3 vN, vV; in vec2 vUv; out vec4 o; uniform sampler2D uDay, uCl; uniform vec3 uSun;
        void main(){
          vec3 n = normalize(vN), v = normalize(vV);
          if (dot(n, v) < 0.) discard;
          vec2 m = vec2(vUv.x + .12, vUv.y);
          float mu = dot(n, uSun), lit = smoothstep(-.05, .22, mu) * max(mu, .0) + .06 * smoothstep(-.1, .1, mu);
          float cl = smoothstep(.08, .95, texture(uCl, m).r);
          vec3 c = mix(texture(uDay, m).rgb, vec3(.82), cl * .92) * lit * 1.9;
          float rim = pow(1. - max(dot(n, v), 0.), 2.6);
          c += vec3(.14, .34, .82) * (rim * .9 + .035) * smoothstep(-.25, .5, mu);
          o = vec4(c, 1.);
        }`,
    }));
    earth.frustumCulled = false;
    earth.renderOrder = 2;
    back.add(earth);

    /* ---- shadows: two square maps seen from the Sun, fine around the walker and wide beyond ---- */
    const shRes = tier === 0 ? 1024 : 2048;
    const shadowRT = () => new T.WebGLRenderTarget(shRes, shRes, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthTexture: new T.DepthTexture(shRes, shRes, T.UnsignedIntType) });
    const cascades = [{ r: 11, rt: shadowRT(), cam: new T.OrthographicCamera(), m: L1.uShMA, map: L1.uShA }, { r: 68, rt: shadowRT(), cam: new T.OrthographicCamera(), m: L1.uShMB, map: L1.uShB }];
    L1.uShPx.value.set(shRes, 1 / shRes);
    for (const c of cascades) { c.map.value = c.rt.depthTexture; }
    const depthMat = K.mat({
      side: T.DoubleSide, colorWrite: false,
      vertexShader: `void main(){ mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = m * instanceMatrix;
        #endif
        gl_Position = projectionMatrix * viewMatrix * m * vec4(position, 1.); }`,
      fragmentShader: "out vec4 o; void main(){ o = vec4(1.); }",
    });
    const noShadow = [];
    const focus = new T.Vector3();
    let inShadow = false;
    const caster = new T.Mesh(new T.PlaneGeometry(1e-3, 1e-3), K.mat({ depthTest: false, depthWrite: false, colorWrite: false, vertexShader: "void main(){ gl_Position = vec4(2., 2., 2., 1.); }", fragmentShader: "out vec4 o; void main(){ o = vec4(0.); }" }));
    caster.frustumCulled = false;
    caster.onBeforeRender = (r) => {
      if (inShadow) return;
      inShadow = true;
      const prev = r.getRenderTarget(), auto = r.autoClear;
      const shown = noShadow.map((m) => m.visible);
      for (const m of noShadow) m.visible = false;
      front.overrideMaterial = depthMat;
      r.autoClear = true;
      // the two depth textures must not be read while they are written
      L1.uShA.value = null; L1.uShB.value = null;
      for (const c of cascades) {
        const cam = c.cam, step = 2 * c.r / shRes;
        cam.left = cam.bottom = -c.r; cam.right = cam.top = c.r; cam.near = 1; cam.far = 600;
        cam.position.copy(focus).addScaledVector(SUN, 300);
        cam.lookAt(focus);
        cam.updateMatrixWorld();
        // move in whole texels only, so edges stay still
        const e = cam.matrixWorld.elements, rx = new T.Vector3(e[0], e[1], e[2]), uy = new T.Vector3(e[4], e[5], e[6]);
        const a = cam.position.dot(rx), b = cam.position.dot(uy);
        cam.position.addScaledVector(rx, Math.round(a / step) * step - a).addScaledVector(uy, Math.round(b / step) * step - b);
        cam.updateMatrixWorld();
        cam.updateProjectionMatrix();
        r.setRenderTarget(c.rt);
        r.clear();
        r.render(front, cam);
        c.m.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      }
      for (const c of cascades) c.map.value = c.rt.depthTexture;
      front.overrideMaterial = null;
      noShadow.forEach((m, i) => { m.visible = shown[i]; });
      r.autoClear = auto;
      r.setRenderTarget(prev);
      inShadow = false;
    };
    caster.renderOrder = -20;
    back.add(caster);

    /* ---- ground: one sheet, fine near the walker and stretched out to the horizon ---- */
    const step = [0.55, 0.36, 0.25][tier], core = [30, 36, 44][tier];
    const axis = (() => {
      const nc = Math.round(core / step), far = [];
      for (let x = core, d = step; x < 60000;) { d *= x < 64 ? 1.05 : [1.2, 1.15, 1.115][tier]; x += d; far.push(x); }
      const a = [];
      for (let i = far.length - 1; i >= 0; i--) a.push(-far[i]);
      for (let i = -nc; i <= nc; i++) a.push(i * step);
      return a.concat(far);
    })();
    const NA = axis.length;
    const tGeo = new T.BufferGeometry();
    {
      const pos = new Float32Array(NA * NA * 3), idx = new Uint32Array((NA - 1) * (NA - 1) * 6);
      for (let j = 0, k = 0; j < NA; j++) for (let i = 0; i < NA; i++, k += 3) { pos[k] = axis[i]; pos[k + 2] = axis[j]; }
      for (let j = 0, k = 0; j < NA - 1; j++) for (let i = 0; i < NA - 1; i++) {
        const a = j * NA + i;
        idx.set([a, a + NA, a + 1, a + 1, a + NA, a + NA + 1], k); k += 6;
      }
      tGeo.setAttribute("position", new T.BufferAttribute(pos, 3));
      tGeo.setAttribute("aN", new T.BufferAttribute(new Float32Array(NA * NA * 3), 3));
      tGeo.setIndex(new T.BufferAttribute(idx, 1));
    }
    const gU = Object.assign({
      uNear: { value: nearMap }, uTile: { value: tileMap }, uMoon: { value: null },
      uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uSite: { value: new T.Vector2() },
      uCrater: { value: 1 }, uDetail: { value: 1 }, uRipple: { value: 0 }, uMoonK: { value: 1 },
    }, L1);
    const terrain = new T.Mesh(tGeo, K.mat({
      uniforms: gU,
      vertexShader: NEAR_FAR + `
        in vec3 aN; out vec3 vW, vN;
        void main(){ vW = position; vN = aN; gl_Position = project(position); }`,
      fragmentShader: K.NOISE + LIGHT + `
        in vec3 vW, vN; out vec4 o;
        uniform sampler2D uNear, uTile, uMoon;
        uniform vec3 uA, uB; uniform vec2 uSite;
        uniform float uCrater, uDetail, uRipple, uMoonK;
        void main(){
          vec2 p = vW.xz;
          float d = distance(cameraPosition, vW);
          vec3 V = normalize(cameraPosition - vW);
          vec3 n0 = normalize(vN);
          float nearW = smoothstep(63., 50., max(abs(p.x), abs(p.y)));
          vec4 nr = texture(uNear, vec2(p.x / 128. + .5, .5 - p.y / 128.));
          // the tile at two sizes, turned against each other so that its repeat cannot be seen
          mat2 R = mat2(.819, .574, -.574, .819);
          vec4 t1 = texture(uTile, p / 4.), t2 = texture(uTile, R * p / 14.3 + .37), t0 = texture(uTile, transpose(R) * p / .93 + .61);
          vec2 g1 = t1.rg * 2. - 1., g2 = transpose(R) * (t2.rg * 2. - 1.), g0 = R * (t0.rg * 2. - 1.);
          g1.y = -g1.y; g2.y = -g2.y;
          vec2 gn = nr.rg * 2. - 1.;
          vec2 slope = gn * nearW * uCrater * 1.05 + (g1 * .9 + g2 * .55 + g0 * .45 * smoothstep(9., 2., d)) * uDetail;
          // beyond the baked square the same craters carry on at larger sizes
          vec4 fr = texture(uNear, R * p / 1130. + .13), mr = texture(uNear, transpose(R) * p / 277. + .57), vr = texture(uNear, p / 6900. + .29);
          slope += ((fr.rg * 2. - 1.) * 1.1 + (transpose(R) * (mr.rg * 2. - 1.)) * .9 + (vr.rg * 2. - 1.) * .8) * (1. - nearW) * uCrater;
          if (uRipple > 0.) {
            float w = texture(uN, vec3(p * .045, .2)).r * 9. + texture(uN, vec3(p * .2, .7)).r * 1.6;
            float ph = dot(p, vec2(.93, .36)) * 3.1 + w * 3.;
            float area = smoothstep(.46, .62, texture(uN, vec3(p * .021, .41)).r);
            slope += vec2(.93, .36) * cos(ph + .55 * sin(ph)) * .34 * uRipple * area * smoothstep(60., 6., d);
          }
          // no grain is steeper than the soil can stand: without this a low sun cuts hard black dashes out of the ground
          slope /= 1. + length(slope) * .8;
          slope *= mix(1., .8, smoothstep(6., 40., d) * nearW);
          vec3 n = normalize(vec3(n0.x / n0.y + slope.x, 1., n0.z / n0.y + slope.y));
          float al = mix(1., nr.b * 2., nearW * uCrater) * mix(1., t1.b * 2., .55 * uDetail) * mix(1., t2.b * 2., .45) * mix(1., t0.b * 2., .5 * smoothstep(12., 2., d) * uDetail);
          al *= mix(1., fr.b * 2., (1. - nearW) * .7) * mix(1., mr.b * 2., (1. - nearW) * .5);
          float patchy = smoothstep(.34, .68, fbm(vec3(p * .013, .9)));
          vec3 base = mix(uA, uB, patchy);
          if (uMoonK > 0.) {          // brightness of the land far away, from the orbiter's mosaic
            vec2 ll = uSite + vec2(p.x / (1737400. * cos(uSite.y)), -p.y / 1737400.);
            float here = dot(texture(uMoon, uSite / vec2(6.2831853, 3.1415927) + .5).rgb, vec3(.33));
            float there = dot(texture(uMoon, ll / vec2(6.2831853, 3.1415927) + .5).rgb, vec3(.33));
            base *= mix(1., clamp(there / max(here, .02), .55, 2.2), smoothstep(150., 2500., length(p)));
          }
          float sh = shadowAt(vW + n0 * (.012 + d * .001), 3.2);
          vec3 col = base * al * (uSunC * max(brdf(n, V), .28 * brdf(n0, V)) * sh + uSky * (.6 + .4 * n.y) + uBounce * .12);
          o = vec4(haze(col, d), 1.);
        }`,
    }));
    terrain.frustumCulled = false;
    front.add(terrain);

    /* ---- heights ---- */
    let near = null, dem = null;
    const G = () => GROUND[st.world];
    function hillsAt(x, z) {
      const a = G().hills;
      if (!a) return 0;
      const r = Math.hypot(x, z), far = K.clamp((r - 120) / 900, 0, 1);
      const big = K.noise(x * 0.00037 + 3.7, z * 0.00037 + 1.9, 2.3) * 1.6 + K.noise(x * 0.0013, z * 0.0013, 5.1) * 0.55 + K.noise(x * 0.006, z * 0.006, 8.2) * 0.09;
      const small = K.noise(x * 0.045, z * 0.045, 4.4) * 0.45 + K.noise(x * 0.14, z * 0.14, 6.6) * 0.1;
      return a * big * far + small * K.clamp((r - 4) / 16, 0, 1) * Math.min(1, a / 60);
    }
    /* the large shape of the land: data (or hills) and the curve of the world */
    function baseH(x, z) {
      const d2 = x * x + z * z, R = RADIUS[st.world];
      const land = st.world === "moon" ? (dem ? dem(x, z) : 0) : hillsAt(x, z);
      return land - d2 / (2 * R);
    }
    function sampleH(x, z) {
      let h = baseH(x, z);
      const g = G(), m = Math.max(Math.abs(x), Math.abs(z));
      if (near && g.crater && m < 64) {
        const pad = K.clamp((Math.hypot(x, z) - 1.6) / 3, 0, 1);
        h += near(x, z) * g.crater * pad * K.clamp((63 - m) / 13, 0, 1);
      }
      return h;
    }
    const tmpNorm = new T.Vector3();
    function sampleN(x, z) {
      const e = 0.5;
      return tmpNorm.set(sampleH(x - e, z) - sampleH(x + e, z), 2 * e, sampleH(x, z - e) - sampleH(x, z + e)).normalize();
    }
    function shapeTerrain() {
      const pos = tGeo.attributes.position.array, nrm = tGeo.attributes.aN.array;
      for (let j = 0, k = 0; j < NA; j++) for (let i = 0; i < NA; i++, k += 3) {
        const x = axis[i], z = axis[j];
        pos[k + 1] = sampleH(x, z);
        const e = Math.max(1, Math.abs(x) * 0.02, Math.abs(z) * 0.02);
        const nx = (baseH(x - e, z) - baseH(x + e, z)) / (2 * e), nz = (baseH(x, z - e) - baseH(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz);
        nrm[k] = nx / l; nrm[k + 1] = 1 / l; nrm[k + 2] = nz / l;
      }
      tGeo.attributes.position.needsUpdate = true;
      tGeo.attributes.aN.needsUpdate = true;
    }

    /* ---- walking path, rocks ---- */
    const pathAt = (th) => [1.0 + Math.cos(th) * 3.7 + Math.sin(th * 2) * 0.5, 0.8 + Math.sin(th) * 3.4];   // round the mast, close enough to share the frame
    const PATH = Array.from({ length: 160 }, (_, i) => pathAt(i / 160 * 6.2832));
    const rockU = Object.assign({
      uTile: { value: tileMap }, uRock: { value: new T.Vector3() }, uSoil: { value: new T.Vector3() }, uEarthDir: { value: EARTH_DIR },
      uGroundY: { value: 0 }, uDust: { value: 0 }, uRockK: { value: 1 }, uAir: { value: 0 },
    }, L1);
    const propMat = (own) => K.mat({ uniforms: Object.assign({}, rockU, own), vertexShader: PROP_VS, fragmentShader: PROP_FS, side: T.DoubleSide });
    // rocks bury themselves, so their own ground level is far below: no contact darkening from it
    const rockMat = propMat({ uGroundY: { value: -1e4 } });
    const rnd = K.rng(19);
    const rockSets = [];   // {mesh, list}
    let propGeo = null;
    function makeRocks() {
      const lists = Array.from({ length: 12 }, () => []);
      const add = (lod, x, z, sc) => lists[Math.floor(rnd() * 6) * 2 + lod].push({ x, z, sc, ry: rnd() * 6.283, rx: (rnd() - 0.5) * 0.7, rz: (rnd() - 0.5) * 0.7, sink: 0.12 + 0.3 * rnd() });
      const free = (x, z, r) => Math.hypot(x, z) > 3.2 + r && PATH.every((p) => Math.hypot(x - p[0], z - p[1]) > r + 0.55);
      const scatter = (n, lod, dmin, dmax, r0, r1, pow) => {
        for (let i = 0, k = 0; k < n && i < n * 4; i++) {
          const a = rnd() * 6.2832, d = r0 + (r1 - r0) * Math.pow(rnd(), pow);
          const u1 = rnd(), sc = Math.pow(dmin ** -1.8 - u1 * (dmin ** -1.8 - dmax ** -1.8), -1 / 1.8);
          const x = Math.cos(a) * d, z = Math.sin(a) * d;
          if (sc > 0.09 && !free(x, z, sc)) continue;
          add(sc > 0.17 && d < 45 ? 0 : lod, x, z, sc);
          k++;
        }
      };
      const f = [0.4, 0.8, 1][tier];
      scatter(Math.round(2400 * f), 1, 0.018, 0.16, 1, 26, 0.75);
      scatter(Math.round(1600 * f), 1, 0.04, 0.45, 10, 62, 0.85);
      scatter(34, 1, 0.22, 1.5, 6, 70, 1.1);
      scatter(Math.round(200 * f), 1, 0.3, 3.2, 60, 420, 1);
      // a few big blocks placed for the eye, as a geologist's camera would find them
      for (const [x, z, sc] of [[-9.6, -3.2, 0.95], [-11.0, -2.1, 0.32], [6.6, -8.5, 0.7], [-2.5, -15, 1.3], [-6.3, 7.4, 0.22]]) add(0, x, z, sc);
      return lists;
    }
    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3();
    function seatRocks() {
      const g = G();
      for (const s of rockSets) {
        const keep = Math.min(s.list.length, Math.round(s.list.length * Math.min(1, g.rocks / 2.4 + 0.04)));
        s.mesh.count = keep;
        for (let i = 0; i < keep; i++) {
          const r = s.list[i], sc = r.sc * (g.rocks > 1.5 && r.sc < 0.4 ? 1.35 : 1);
          s.mesh.setMatrixAt(i, m4.compose(
            v1.set(r.x, sampleH(r.x, r.z) + sc * g.flat * (0.38 - r.sink), r.z),
            q4.setFromEuler(e3.set(r.rx * g.flat, r.ry, r.rz * g.flat, "YXZ")),
            v2.set(sc, sc * g.flat, sc)));
        }
        s.mesh.instanceMatrix.needsUpdate = true;
      }
    }

    /* ---- footprints: ribbed soles pressed into the soil ---- */
    const PRINTS = 180;
    const printGeo = new T.PlaneGeometry(0.22, 0.40);
    printGeo.rotateX(-Math.PI / 2);
    const prints = new T.InstancedMesh(printGeo, K.mat({
      uniforms: L1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.ZeroFactor,
      vertexShader: NEAR_FAR + "out vec2 p; out vec3 vW, vX, vZ; void main(){ mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.); vW = w.xyz; vX = normalize(mat3(m) * vec3(1., 0., 0.)); vZ = normalize(mat3(m) * vec3(0., 0., 1.)); p = vec2(position.x / .11, position.z / .20); gl_Position = project(w.xyz); }",
      fragmentShader: K.NOISE + LIGHT + `
        in vec2 p; in vec3 vW, vX, vZ; out vec4 o;
        float sole(vec2 q){
          vec2 a = abs(q) - vec2(.66, .82) + .34;
          float d = length(max(a, 0.)) - .34;
          float press = smoothstep(.12, -.10, d);
          float rim = exp(-pow((d - .17) / .09, 2.));
          float rib = smoothstep(.15, .75, sin(q.y * 25.));
          return -.016 * press + .007 * rib * press + .005 * rim;
        }
        void main(){
          vec2 e = vec2(.02, 0.);
          float hx = (sole(p + e.xy) - sole(p - e.xy)) / (2. * e.x * .11), hz = (sole(p + e.yx) - sole(p - e.yx)) / (2. * e.x * .20);
          hx += (texture(uN, vW * 3.1).r - .5) * .25 * step(sole(p), -.002);
          vec3 N = normalize(cross(vZ, vX)), V = normalize(cameraPosition - vW);
          vec3 n = normalize(N - vX * hx * 1.3 - vZ * hz * 1.3);
          float inside = smoothstep(-.002, -.012, sole(p));
          float k = (brdf(n, V) + .05) / (brdf(N, V) + .05);
          k = mix(1., k, smoothstep(0., .6, shadowAt(vW + N * .03, 3.2)));
          k *= 1. - .10 * inside;
          float fade = smoothstep(1., .85, max(abs(p.x), abs(p.y))) * mix(.3, 1., smoothstep(22., 5., distance(cameraPosition, vW)));
          o = vec4(vec3(mix(1., clamp(k, .45, 1.9), fade)), 1.);
        }`,
    }), PRINTS);
    prints.frustumCulled = false;
    prints.count = 0;
    front.add(prints);
    noShadow.push(prints);
    let printCursor = 0;
    const printList = [];
    function setPrint(i) {
      const [x, z, yaw] = printList[i];
      const n = sampleN(x, z), c = Math.cos(yaw), s = Math.sin(yaw);
      const zAxis = v1.set(s, 0, c).addScaledVector(n, -(s * n.x + c * n.z)).normalize();
      const xAxis = v2.crossVectors(n, zAxis).normalize();
      m4.makeBasis(xAxis, n, zAxis);
      m4.setPosition(x, sampleH(x, z) + 0.012, z);
      prints.setMatrixAt(i, m4);
      prints.instanceMatrix.needsUpdate = true;
    }
    function stamp(x, z, yaw, side) {
      const i = printCursor++ % PRINTS;
      printList[i] = [x + Math.cos(yaw) * 0.14 * side, z - Math.sin(yaw) * 0.14 * side, yaw];
      prints.count = Math.max(prints.count, i + 1);
      setPrint(i);
    }

    /* ---- drop tower: a light lattice mast with its fittings ---- */
    const ALU = [0.62, 0.63, 0.66], FOIL = [0.80, 0.55, 0.18], BLACK = [0.03, 0.03, 0.035], WHITE = [0.8, 0.8, 0.78], RED = [0.5, 0.03, 0.02];
    const towerMat = propMat({});
    const tower = new T.Group();
    front.add(tower);
    // braces and wires: drawn, but not casting. So thin a rod some metres up leaves no hard shadow under a Sun half a
    // degree wide, only the legs do (with them in, the mast's shadow read as a zip fastener)
    const thin = new T.Group();
    front.add(thin);
    noShadow.push(thin);
    const Y = new T.Vector3(0, 1, 0);
    function rod(list, a, b, r, col, mat, seg) {
      const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length();
      const g = new T.CylinderGeometry(r, r, len, seg || 8, 1, false);
      const x = new T.Matrix4().compose(A.add(B).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(Y, d.normalize()), new T.Vector3(1, 1, 1));
      (list.fine && r < 0.0135 ? list.fine : list).push([g, col, mat, x]);
    }
    const slab = (list, p, s, col, mat) => list.push([new T.BoxGeometry(s[0], s[1], s[2]), col, mat, new T.Matrix4().makeTranslation(p[0], p[1], p[2])]);
    function raise() {
      for (const c of tower.children) c.geometry.dispose();
      tower.clear();
      const h = st.h + 0.5, w = 0.34, list = [];
      list.fine = [];
      for (const c of thin.children) c.geometry.dispose();
      thin.clear();
      const corner = [[-w, -w], [w, -w], [w, w], [-w, w]];
      for (const [x, z] of corner) {
        rod(list, [x * 2.1, 0.04, z * 2.1], [x, 0.85, z], 0.022, ALU, 1);
        list.push([new T.CylinderGeometry(0.11, 0.13, 0.035, 16), ALU, 1, new T.Matrix4().makeTranslation(x * 2.1, 0.02, z * 2.1)]);
        rod(list, [x, 0.0, z], [x, h, z], 0.028, ALU, 1, 10);
      }
      const n = Math.ceil(h / 0.8);
      for (let i = 0; i <= n; i++) {
        const y = Math.min(h, i * h / n + 0.02), y0 = (i - 1) * h / n + 0.02;
        for (let k = 0; k < 4; k++) {
          const a = corner[k], b = corner[(k + 1) % 4];
          rod(list, [a[0], y, a[1]], [b[0], y, b[1]], 0.012, ALU, 1, 6);
          if (i) { rod(list, [a[0], y0, a[1]], [b[0], y, b[1]], 0.0075, ALU, 1, 5); rod(list, [b[0], y0, b[1]], [a[0], y, a[1]], 0.0075, ALU, 1, 5); }
          rod(list, [a[0], y - 0.05, a[1]], [a[0], y + 0.05, a[1]], 0.040, BLACK, 3, 10);
        }
      }
      // ladder on the side away from the drop
      for (const z of [-0.16, 0.16]) rod(list, [-w - 0.07, 0.3, z], [-w - 0.07, h - 0.3, z], 0.011, ALU, 1, 6);
      for (let y = 0.45; y < h - 0.3; y += 0.3) rod(list, [-w - 0.07, y, -0.16], [-w - 0.07, y, 0.16], 0.008, ALU, 1, 5);
      // guy wires and stakes
      for (const [x, z] of corner) {
        rod(list, [x, h * 0.74, z], [x * 9, 0.02, z * 9], 0.0045, [0.3, 0.3, 0.32], 1, 4);
        rod(list, [x * 9, -0.05, z * 9], [x * 8.8, 0.16, z * 8.8], 0.018, ALU, 1, 6);
      }
      // platform, boom and the two release clamps
      slab(list, [0, h + 0.015, 0], [0.82, 0.03, 0.82], ALU, 1);
      slab(list, [-0.1, h + 0.12, 0], [0.30, 0.18, 0.34], FOIL, 1);
      for (const z of [-0.09, 0.09]) {
        rod(list, [w, h + 0.02, z], [2.45, h + 0.02, z], 0.018, ALU, 1);
        rod(list, [w, h - 0.85, z], [1.95, h - 0.01, z], 0.012, ALU, 1, 6);
      }
      for (let x = 0.55; x < 2.45; x += 0.3) rod(list, [x, h + 0.02, -0.09], [x + 0.15, h + 0.02, 0.09], 0.006, ALU, 1, 5);
      for (const x of [1.35, 2.15]) {
        slab(list, [x, h - 0.04, 0], [0.16, 0.09, 0.14], WHITE, 0);
        for (const s of [-1, 1]) rod(list, [x + s * 0.05, h - 0.08, 0], [x + s * (x > 2 ? 0.03 : 0.13), h - 0.19, 0], 0.009, ALU, 1, 6);
        rod(list, [x, h, 0.05], [x - 0.3, h + 0.09, 0.02], 0.005, BLACK, 3, 4);
      }
      rod(list, [2.45, h + 0.02, 0], [2.45, h + 0.5, 0], 0.008, ALU, 1, 6);
      list.push([new T.SphereGeometry(0.035, 12, 8), RED, 0, new T.Matrix4().makeTranslation(2.45, h + 0.52, 0)]);
      // a staff marked every half metre, as survey staffs are
      for (let y = 0, i = 0; y < st.h; y += 0.5, i++) rod(list, [0.62, y, 0.45], [0.62, Math.min(st.h, y + 0.5), 0.45], 0.022, i % 2 ? BLACK : WHITE, 0, 8);
      // cable reel and control box at the foot
      list.push([new T.TorusGeometry(0.13, 0.035, 8, 20), BLACK, 3, new T.Matrix4().makeTranslation(-0.95, 0.17, 0.7)]);
      slab(list, [-0.72, 0.13, 0.78], [0.3, 0.2, 0.22], FOIL, 1);
      rod(list, [-0.72, 0.05, 0.78], [w, 0.4, w], 0.008, BLACK, 3, 4);
      tower.add(new T.Mesh(merge(list), towerMat));
      thin.add(new T.Mesh(merge(list.fine), towerMat));
      tower.position.set(0, sampleH(0, 0), 0);
      thin.position.copy(tower.position);
      thin.position.copy(tower.position);
    }

    /* ---- the things that fall ---- */
    const plain = (g, c, m) => new T.Mesh(merge([[g, c, m]]), towerMat);
    const ball = plain(new T.SphereGeometry(0.17, 48, 32), [0.56, 0.57, 0.6], 1);
    const fg = new T.PlaneGeometry(0.17, 0.64, 6, 24), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), y = fp.getY(i) / 0.32;
      const wd = Math.max(0.05, Math.sqrt(Math.max(0, 1 - y * y)) * (y < -0.55 ? 0.35 : 1)) * (1 - 0.12 * ((i * 7) % 5 === 0));
      fp.setXYZ(i, x * wd, y * 0.32, 0.10 * y * y + 0.6 * Math.abs(x * wd));
    }
    fg.computeVertexNormals();
    const feather = plain(fg, [0.82, 0.80, 0.74], 0);
    const ghost = new T.Mesh(
      new T.TorusGeometry(0.22, 0.008, 8, 56),
      K.mat({
        uniforms: {}, transparent: true, depthWrite: false,
        vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "out vec4 o; void main(){ o = vec4(.25, .95, .7, .8); }",
      })
    );
    front.add(ball, feather, ghost);
    noShadow.push(ghost);

    /* ---- the walker: rigid parts of the baked suit on the same joints as before ---- */
    const suitMat = propMat({ uDust: { value: 1 } });
    const astro = (() => {
      const root = new T.Group(), pelvis = new T.Group(), torso = new T.Group(), head = new T.Group();
      pelvis.position.y = 0.92; root.add(pelvis); pelvis.add(torso);
      head.position.set(0, 0.655, 0.012); torso.add(head);
      const leg = (side) => {
        const hip = new T.Group(), knee = new T.Group();
        hip.position.set(side * 0.118, 0.02, 0); pelvis.add(hip);
        knee.position.set(0, -0.43, 0); hip.add(knee);
        return { hip, knee };
      };
      const arm = (side) => {
        const sh = new T.Group(), elbow = new T.Group();
        sh.position.set(side * 0.262, 0.40, 0.0); torso.add(sh);
        elbow.position.set(side * 0.03, -0.30, 0); sh.add(elbow);
        sh.rotation.z = side * 0.16;
        return { sh, elbow };
      };
      return { root, pelvis, torso, head, legL: leg(-1), legR: leg(1), armL: arm(-1), armR: arm(1) };
    })();
    function dress(geo) {
      const put = (g, n) => { const m = new T.Mesh(geo[n], suitMat); m.frustumCulled = false; g.add(m); };
      put(astro.pelvis, "pelvis"); put(astro.torso, "torso"); put(astro.head, "head");
      for (const s of ["L", "R"]) {
        put(astro["leg" + s].hip, "thigh" + s); put(astro["leg" + s].knee, "shin" + s);
        put(astro["arm" + s].sh, "upper" + s); put(astro["arm" + s].elbow, "fore" + s);
      }
    }
    front.add(astro.root);
    const walkState = { x: -3.8, z: 4.5, yaw: 0.6, theta: 1.9, phase: 0, speed: 0, hop: null, lastFoot: 0 };
    {
      const p = pathAt(walkState.theta);
      walkState.x = p[0]; walkState.z = p[1];
    }
    const keys = new Set();

    // Ballistic lunar regolith dust plume particles (exact y = vy*t - 0.5*g*t^2)
    const DUST_N = ctx.low ? 260 : 700;
    const dustPos = new Float32Array(DUST_N * 3);
    const dustLife = new Float32Array(DUST_N);
    const dustPool = Array.from({ length: DUST_N }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1 }));
    let dustCursor = 0;
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute("position", new T.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("aLife", new T.BufferAttribute(dustLife, 1));
    const dustCol = { value: new T.Vector3(0.2, 0.19, 0.18) };
    const dustPts = new T.Points(dustGeo, K.mat({
      transparent: true, depthWrite: false,
      uniforms: { uPx: { value: 720 }, uC: dustCol },
      vertexShader: `
        in float aLife; uniform float uPx; out float vA;
        void main(){
          vA = aLife;
          vec4 q = viewMatrix * modelMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * q;
          gl_PointSize = aLife > 0.01 ? clamp(uPx * (0.028 / max(-q.z, 0.5)), 1.0, 7.0) : 0.0;
        }`,
      fragmentShader: `
        in float vA; out vec4 o; uniform vec3 uC;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0 || vA <= 0.01) discard;
          o = vec4(uC, min(vA * 1.6, 1.) * 0.8 * smoothstep(1.0, 0.35, d));
        }`,
    }));
    dustPts.frustumCulled = false;
    front.add(dustPts);
    noShadow.push(dustPts);

    function kickDust(x, y, z, n, energy) {
      for (let i = 0; i < n * 2; i++) {
        const p = dustPool[dustCursor++ % DUST_N];
        const a = Math.random() * 6.2832, r = (0.2 + Math.random() * 1.1) * energy;
        p.x = x + Math.cos(a) * 0.12;
        p.y = y + 0.02;
        p.z = z + Math.sin(a) * 0.12;
        p.vx = Math.cos(a) * r;
        p.vy = (0.25 + Math.random() * 1.05) * energy;
        p.vz = Math.sin(a) * r;
        p.life = p.max = 0.8 + Math.random() * 0.9;
      }
    }

    const W = () => P.WORLDS[st.world], rho = () => (st.air ? W().air : 0);
    let A, B, C, puff = 0;
    function reset() {
      st.run = false; st.t = 0; st.done = null;
      A = { y: st.h, v: 0, t: null };
      B = { y: st.h, v: 0, t: null };
      C = { y: st.h, v: 0, t: null };
    }
    let ready = false;
    function look() {
      const g = G(), thin = st.air || !W().air ? 1 : 0, sky = SKY[st.world];
      u.uHor.value.fromArray(sky[0]).multiplyScalar(thin);
      u.uZen.value.fromArray(sky[1]).multiplyScalar(thin);
      const dark = sky[0][0] + sky[0][1] < 0.1 || !thin;
      // in sunlight the eye and the camera see no stars on the Moon
      stars.visible = dark && st.world !== "moon" && st.world !== "mercury";
      earth.visible = st.world === "moon";
      const air = thin && W().air ? 1 : 0;
      L1.uSunC.value.fromArray(air ? g.sun : [1.75, 1.70, 1.63].map((v, i) => (st.world === "pluto" ? g.sun[i] : v)));
      L1.uShK.value = air ? g.sh : 1;
      L1.uLS.value = g.ls;
      L1.uSky.value.set(0.006, 0.006, 0.007);
      if (air) L1.uSky.value.set(u.uHor.value.x * 0.5 + u.uZen.value.x * 0.3, u.uHor.value.y * 0.5 + u.uZen.value.y * 0.3, u.uHor.value.z * 0.5 + u.uZen.value.z * 0.3).multiplyScalar(g.sh < 0.5 ? 1.5 : 0.85);
      const mid = [(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2, (g.a[2] + g.b[2]) / 2], e = Math.max(0.2, SUN.y) * 1.2;
      L1.uBounce.value.set(mid[0] * L1.uSunC.value.x * e, mid[1] * L1.uSunC.value.y * e, mid[2] * L1.uSunC.value.z * e);
      L1.uHazeL.value = air ? g.haze : 0;
      L1.uHaze.value.copy(u.uHor.value);
      rockU.uAir.value = air;
      rockU.uRock.value.fromArray(g.rock);
      rockU.uSoil.value.fromArray(mid);
      gU.uA.value.fromArray(g.a);
      gU.uB.value.fromArray(g.b);
      gU.uCrater.value = g.crater;
      gU.uDetail.value = g.detail * g.tile;
      gU.uRipple.value = g.ripple;
      const s = SITES[st.site];
      gU.uSite.value.set(s.lon * DEG, s.lat * DEG);
      gU.uMoonK.value = st.world === "moon" ? 1 : 0;
      if (st.world === "moon" && !gU.uMoon.value) gU.uMoon.value = K.map("moon-color", { sizes: ["2k", "4k"], color: [80, 78, 76] });
      dustCol.value.set(mid[0] * 1.7, mid[1] * 1.7, mid[2] * 1.7);
      prints.visible = st.world !== "venus" && st.world !== "pluto";
      if (ready) reshape();
    }
    function reshape() {
      shapeTerrain();
      seatRocks();
      for (let i = 0; i < printList.length; i++) setPrint(i);
      tower.position.set(0, sampleH(0, 0), 0);
    }

    const demCache = {};
    async function loadSite(siteId) {
      st.site = siteId;
      let h = null;
      try { h = await (demCache[siteId] || (demCache[siteId] = loadDem(siteId))); }
      catch (e) { console.warn(e.message); delete demCache[siteId]; }
      if (st.site !== siteId) return;
      dem = h;
      if (ready) look();
    }
    S.ready = Promise.all([
      loadSite(st.site),
      loadNearHeights().then((f) => { near = f; }, (e) => console.warn(e.message)),
      loadProps().then((g) => { propGeo = g; }, (e) => console.warn(e.message)),
      nearMap.userData.ready, tileMap.userData.ready,
    ]).then(() => {
      if (propGeo) {
        dress(propGeo);
        makeRocks().forEach((list, i) => {
          if (!list.length) return;
          const mesh = new T.InstancedMesh(propGeo["rock" + (i >> 1) + "_" + (i & 1)], rockMat, list.length);
          mesh.frustumCulled = false;
          front.add(mesh);
          rockSets.push({ mesh, list });
        });
      }
      ready = true;
      look();
      raise();
      // the walk so far has left its trail
      for (let th = walkState.theta - 1.25, i = 0; th < walkState.theta - 0.1; th += 0.17 + 0.05 * Math.sin(i * 2.3), i++) {
        const a = pathAt(th), b = pathAt(th + 0.03), j = Math.sin(i * 12.9898) * 43758.5453 % 1, k = Math.sin(i * 78.233) * 43758.5453 % 1;
        stamp(a[0] + 0.11 * j, a[1] + 0.11 * k, Math.atan2(b[0] - a[0], b[1] - a[1]) + 0.3 * k, i % 2 ? 1 : -1);
      }
    });
    reset(); look();

    S.onChapter = (ch) => {
      if (!ch) return;
      const world = ch.world && P.WORLDS[ch.world] ? ch.world : null;
      if (world || typeof ch.air === "boolean") {
        if (world) st.world = world;
        if (typeof ch.air === "boolean") st.air = ch.air;
        reset(); look();
      }
      if (ch.cam === "tower" || ch.cam === "astronaut") st.camMode = ch.cam;
      if (ch.do === "drop") { reset(); st.run = true; st.camMode = "tower"; }
      ctx.refresh();
    };

    S.onKey = (code, down) => {
      if (down) keys.add(code); else keys.delete(code);
      if (down && code === "Space" && !walkState.hop) {
        walkState.hop = { y: 0, v: P.JUMP };
        kickDust(walkState.x, sampleH(walkState.x, walkState.z), walkState.z, 16, 1.15);
      }
    };

    S.controls = () => {
      const c = [
        {
          type: "seg", label: L("Nơi thử", "World"),
          get: () => st.world,
          set: (v) => { st.world = v; reset(); look(); if (ready) raise(); },
          options: ["earth", "moon", "mars", "venus", "mercury", "titan", "pluto"].map((k) => [k, NAMES[k]]),
        },
      ];
      if (st.world === "moon") {
        c.push({
          type: "seg", label: L("Địa điểm LRO", "Lunar site"),
          get: () => st.site,
          set: (v) => { loadSite(v); },
          options: [["apollo11", L("Apollo 11", "Apollo 11")], ["tycho", L("Tycho", "Tycho")], ["copernicus", L("Copernicus", "Copernicus")]],
        });
      }
      c.push(
        {
          type: "seg", label: L("Góc nhìn", "Camera"),
          get: () => st.camMode,
          set: (v) => { st.camMode = v; },
          options: [["astronaut", L("Theo phi hành gia", "Follow walker")], ["tower", L("Tháp thả", "Drop tower")]],
        },
        {
          type: "range", label: L("Độ cao thả", "Height"),
          min: 2, max: 30, step: 1,
          get: () => st.h,
          set: (v) => { st.h = v; raise(); reset(); },
          fmt: (v, n) => n(v) + " m",
        },
        {
          type: "check", label: L("Phi hành gia tự đi bộ", "Auto-walk"),
          get: () => st.walk,
          set: (v) => { st.walk = v; },
        },
        {
          type: "check", label: L("Có không khí", "Air"),
          get: () => st.air && !!W().air,
          off: !W().air,
          set: (v) => { st.air = v; reset(); look(); },
        },
        {
          type: "btn", main: true,
          label: st.run || st.done ? L("Thả lại", "Drop again") : L("Thả", "Drop"),
          act: () => { reset(); st.run = true; st.camMode = "tower"; },
        },
        {
          type: "btn", label: L("Nhảy", "Jump"),
          act: () => {
            if (!walkState.hop) {
              walkState.hop = { y: 0, v: P.JUMP };
              kickDust(walkState.x, sampleH(walkState.x, walkState.z), walkState.z, 18, 1.25);
            }
          },
        },
        ctx.storyButton("drop")
      );
      return c;
    };

    S.read = (n) => {
      const w = W(), g = w.g;
      const a = P.drop(st.h, g, P.BALL * rho()), b = P.drop(st.h, g, P.FEATHER * rho());
      const j = P.jump(g), je = P.jump(9.82);
      const f = (x, d) => n(x, d == null ? 2 : d);
      const big = st.done
        ? L("Bi thép " + f(A.t) + " giây, lông chim " + f(B.t) + " giây", "Steel ball " + f(A.t) + " s, feather " + f(B.t) + " s")
        : st.run
          ? L(f(st.t) + " giây", f(st.t) + " s")
          : st.world === "moon" && dem
            ? L(SITES[st.site].vi, SITES[st.site].en)
            : L("Đoán xem: bi thép hay lông chim chạm đất trước?", "Guess: which lands first, the steel ball or the feather?");
      return {
        big,
        why: rho()
          ? L("Không khí cản lông chim ở vận tốc đều " + f(Math.sqrt(g / (P.FEATHER * rho()))) + " m/s. Dùng WASD/Mũi tên hoặc bật tự đi bộ.", "Air slows the feather to " + f(Math.sqrt(g / (P.FEATHER * rho()))) + " m/s. Use WASD/Arrows or auto-walk.")
          : L("Không có không khí: mọi vật rơi như nhau. Dùng WASD/Mũi tên + Space để đi bộ & nhảy.", "Without air everything falls alike. Use WASD/Arrows + Space to walk & jump."),
        lines: [
          ["g = G M / R²", f(g) + " m/s²"],
          [rho() ? L("t của bi thép", "t of the steel ball") : "t = √(2h / g)", f(a.t) + " s"],
          [L("v khi chạm đất", "v at the ground"), f(a.v, 1) + " m/s"],
          [L("t của lông chim", "t of the feather"), f(b.t) + " s"],
          [L("Nhảy cao h = v² / 2g", "Jump height h = v² / 2g"), f(j.h) + " m (" + (st.world === "earth" ? "" : "× " + f(j.h / je.h, 1) + ", ") + f(j.t, 1) + " s)"],
          [L("Vị trí phi hành gia", "Walker position"), f(walkState.x, 1) + ", " + f(walkState.z, 1) + " m"],
        ],
      };
    };

    const atVec = new T.Vector3();
    S.frame = (dt, t, view, cam) => {
      const g = W().g, kr = rho();
      const baseY = sampleH(0, 0);

      // Drop physics
      if (st.run) {
        const n = 4;
        for (let i = 0; i < n; i++) {
          st.t += dt / n;
          for (const [s, k, gg2] of [[A, P.BALL * kr, g], [B, P.FEATHER * kr, g], [C, 0, 9.82]]) {
            if (s.t == null) {
              P.fall(s, dt / n, gg2, k);
              if (s.y <= 0) {
                s.y = 0; s.t = P.drop(st.h, gg2, k).t;
                if (s === A) {
                  puff = 1;
                  kickDust(1.35, sampleH(1.35, 0), 0, 26, 1.5);
                  ctx.sound.thud(0.75);
                }
              }
            }
          }
        }
        if (A.t != null && B.t != null) { st.run = false; st.done = true; ctx.refresh(); }
      }

      // Astronaut manual steering or scenic auto-walk
      let mx = 0, mz = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
      const manual = mx !== 0 || mz !== 0;
      const maxSpd = st.world === "moon" ? 2.4 : 1.9;
      let targetSpd = 0;
      const turn = (wantYaw, rate) => {
        let dy = wantYaw - walkState.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        walkState.yaw += dy * (1 - Math.exp(-rate * dt));
      };
      if (manual) {
        const len = Math.hypot(mx, mz);
        mx /= len; mz /= len;
        walkState.x = K.clamp(walkState.x + mx * maxSpd * dt, -45, 45);
        walkState.z = K.clamp(walkState.z + mz * maxSpd * dt, -45, 45);
        turn(Math.atan2(mx, mz), 8);
        targetSpd = maxSpd;
      } else if (st.walk && !walkState.hop) {
        walkState.theta += dt * 0.34;
        const [rx, rz] = pathAt(walkState.theta);
        const vx = rx - walkState.x, vz = rz - walkState.z;
        const dist = Math.hypot(vx, vz);
        if (dist > 0.01) {
          const way = Math.min(dist, (st.world === "moon" ? 1.5 : 1.3) * dt);
          walkState.x += (vx / dist) * way;
          walkState.z += (vz / dist) * way;
          turn(Math.atan2(vx, vz), 5);
          targetSpd = st.world === "moon" ? 1.5 : 1.3;
        }
      }
      walkState.speed = FX.damp(walkState.speed, targetSpd, 7, dt);

      const groundY = sampleH(walkState.x, walkState.z);
      const nrm = sampleN(walkState.x, walkState.z);
      if (walkState.hop) {
        walkState.hop.y += walkState.hop.v * dt;
        walkState.hop.v -= g * dt;
        if (walkState.hop.y <= 0) {
          walkState.hop = null;
          kickDust(walkState.x, groundY, walkState.z, 22, 1.3);
          for (const side of [-1, 1]) stamp(walkState.x, walkState.z, walkState.yaw, side);
          ctx.sound.thud(0.28);
        }
      }

      // Gravity-authentic bounding/loping gait: in low gravity each step is a slow, short flight
      const low = st.world === "moon" || st.world === "pluto" || st.world === "titan";
      const strideFreq = low ? 2.7 : 3.8;
      walkState.phase += dt * strideFreq * (walkState.speed / 1.5);
      const ph = walkState.phase;
      const moveAmt = K.clamp(walkState.speed / 1.3, 0, 1);
      const bounce = walkState.hop ? 0 : (low ? Math.pow(Math.abs(Math.sin(ph)), 1.4) * 0.11 : Math.abs(Math.sin(ph)) * 0.04) * moveAmt;
      const foot = Math.floor(ph / Math.PI);
      if (moveAmt > 0.25 && !walkState.hop && foot !== walkState.lastFoot) {
        const side = foot % 2 ? 1 : -1;
        stamp(walkState.x, walkState.z, walkState.yaw, side);
        kickDust(walkState.x + Math.cos(walkState.yaw) * 0.14 * side, groundY, walkState.z - Math.sin(walkState.yaw) * 0.14 * side, 7, low ? 0.75 : 0.4);
      }
      walkState.lastFoot = foot;

      astro.root.position.set(walkState.x, groundY + (walkState.hop ? walkState.hop.y : 0) + bounce + 0.005, walkState.z);
      astro.root.rotation.set(0, walkState.yaw, 0);
      astro.pelvis.position.y = 0.915 - 0.025 * moveAmt;
      astro.torso.rotation.x = 0.07 + 0.09 * moveAmt + nrm.z * 0.1;
      astro.torso.rotation.z = -nrm.x * 0.1 + Math.sin(ph) * 0.035 * moveAmt;
      astro.head.rotation.y = Math.sin(t * 0.37) * 0.14;
      astro.head.rotation.x = -0.05;
      const swing = 0.46 * moveAmt;
      if (walkState.hop) {
        astro.legL.hip.rotation.x = -0.42; astro.legL.knee.rotation.x = 0.7;
        astro.legR.hip.rotation.x = -0.12; astro.legR.knee.rotation.x = 0.4;
        astro.armL.sh.rotation.x = -0.75; astro.armR.sh.rotation.x = -0.6;
        astro.armL.elbow.rotation.x = -0.6; astro.armR.elbow.rotation.x = -0.6;
      } else {
        // the knee bends while the leg swings forward
        astro.legL.hip.rotation.x = -Math.cos(ph) * swing;
        astro.legR.hip.rotation.x = Math.cos(ph) * swing;
        astro.legL.knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.75 * moveAmt + 0.08;
        astro.legR.knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.75 * moveAmt + 0.08;
        // the stiff suit holds the arms out and a little forward
        astro.armL.sh.rotation.x = -0.12 + Math.cos(ph) * swing * 0.6;
        astro.armR.sh.rotation.x = -0.12 - Math.cos(ph) * swing * 0.6;
        astro.armL.elbow.rotation.x = -0.42 - 0.15 * moveAmt;
        astro.armR.elbow.rotation.x = -0.42 - 0.15 * moveAmt;
      }
      rockU.uGroundY.value = groundY;

      // Ballistic dust particle step
      for (let i = 0; i < DUST_N; i++) {
        const p = dustPool[i];
        if (p.life > 0) {
          p.life -= dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.vy -= g * dt;
          const gy = sampleH(p.x, p.z);
          if (p.y < gy) { p.y = gy; p.life = 0; }
          dustPos[i * 3] = p.x; dustPos[i * 3 + 1] = p.y; dustPos[i * 3 + 2] = p.z;
          dustLife[i] = Math.max(0, p.life / p.max);
        } else {
          dustLife[i] = 0;
        }
      }
      dustGeo.attributes.position.needsUpdate = true;
      dustGeo.attributes.aLife.needsUpdate = true;
      dustPts.material.uniforms.uPx.value = cam.__h || 720;

      puff *= Math.exp(-dt * 2.5);
      const gA = sampleH(1.35, 0), gB = sampleH(2.15, 0);
      ball.position.set(1.35, gA + A.y + 0.17, 0);
      const sw = st.run && B.t == null && kr ? Math.min(1, st.t) : 0;
      feather.position.set(2.15 + 0.24 * sw * Math.sin(st.t * 2.6), gB + B.y + (B.t != null ? 0.03 : 0.32), 0.1 * sw * Math.cos(st.t * 1.9));
      feather.rotation.set(B.t != null ? -1.5 : 0.5 * sw * Math.sin(st.t * 2.1), st.t * sw * 0.9, 0.7 * sw * Math.sin(st.t * 2.6 + 0.8));
      ghost.visible = st.world !== "earth" && (st.run || st.done) && C.t == null;
      ghost.position.set(1.35, gA + C.y + 0.17, 0);

      S.labels = [
        [ball.position, 0.46, L("Bi thép", "Steel ball")],
        [feather.position, 0.64, L("Lông chim", "Feather")],
        [atVec.set(walkState.x, astro.root.position.y + 2.0, walkState.z), 0.15, L("Phi hành gia", "Astronaut")],
      ];
      if (ghost.visible) S.labels.push([ghost.position, 0.45, L("Ở Trái Đất", "On Earth")]);

      if (st.camMode === "astronaut") {
        focus.set(walkState.x, groundY, walkState.z);
        view({
          at: [walkState.x * 0.9, groundY + 1.2, walkState.z * 0.9],
          dist: 5.6, yaw: 0.55 + Math.sin(t * 0.11) * 0.1,
          pitch: 0.055, fov: 46, min: 1.8, max: 60, floor: groundY + 0.4,
        });
      } else {
        // fit mast, fallers and walker to the screen, upright or wide
        focus.set(0.4, baseY, 0);
        const tall = innerWidth < innerHeight, fov = 48, tv = Math.tan(fov * (tall ? 1.18 : 1) * Math.PI / 360), th = tv * innerWidth / innerHeight;
        const yaw = 0.38, pitch = -0.17, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
        const rX = [cy, 0, -sy], uP = [-sy * sp, cp, -cy * sp], bk = [sy * cp, sp, cy * cp], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const top = baseY + st.h + 1.0, ay = astro.root.position.y;
        const pts = [[-0.2, baseY, 0], [-0.2, top, 0], [2.7, baseY, 0], [2.7, top, 0], [walkState.x - 0.5, ay, walkState.z], [walkState.x + 0.5, ay + 2.35, walkState.z]];
        const lo = [1e9, 1e9], hi = [-1e9, -1e9];
        for (const p of pts) { const x = dot(p, rX), y = dot(p, uP); lo[0] = Math.min(lo[0], x); hi[0] = Math.max(hi[0], x); lo[1] = Math.min(lo[1], y); hi[1] = Math.max(hi[1], y); }
        const mx = (lo[0] + hi[0]) / 2, my = (lo[1] + hi[1]) / 2, mz = dot([1, baseY + st.h / 2, 0.8], bk);
        const at = [rX[0] * mx + uP[0] * my + bk[0] * mz, rX[1] * mx + uP[1] * my + bk[1] * mz, rX[2] * mx + uP[2] * my + bk[2] * mz];
        let need = 3;
        for (const p of pts) { const q = [p[0] - at[0], p[1] - at[1], p[2] - at[2]], z = dot(q, bk); need = Math.max(need, z + Math.abs(dot(q, uP)) / tv, z + Math.abs(dot(q, rX)) / th); }
        view({ at, dist: need * (tall ? 1.1 / 1.4 : 1.12), yaw, pitch, fov, min: 3, max: 90, floor: baseY + 0.5 });
      }
    };

    S.state = st;
    return S;
  }

  /* ---------- Point Nemo 3D ascent -> photorealistic Earth orbit ---------- */
  const PIC = { moon: "moon_2k.jpg", mars: "mars_2k.jpg", jupiter: "jupiter_2k.webp" };
  const RIM = { moon: [0, 0, 0, 0], mars: [0.85, 0.46, 0.24, 0.48], jupiter: [0.82, 0.66, 0.45, 0.38] };

  /* The Earth seen from orbit: NASA day, night and cloud maps, one sun, clouds with their own shadows, the sun's glint
     on open sea, and the thin blue air on the limb (its strength and thickness are chosen by eye). */
  function makeGlobe(sunDir, low) {
    const group = new T.Group();
    const map = (n, o) => K.map(n, Object.assign({ sizes: ["2k", "4k"] }, o));
    const u = {
      uN: { value: K.noiseBlock() }, uDay: { value: map("earth-day", { color: [30, 60, 110] }) }, uNight: { value: map("earth-night", { color: [2, 2, 4] }) },
      uCl: { value: map("earth-cloud", { linear: true, color: [0, 0, 0] }) }, uSun: { value: sunDir }, uT: { value: 0 },
    };
    const VS = "out vec2 t; out vec3 n, e; void main(){ t = uv; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
    const ball = new T.Mesh(new T.SphereGeometry(1, low ? 96 : 160, low ? 64 : 112), K.mat({ uniforms: u, vertexShader: VS, fragmentShader: K.NOISE + `
      in vec2 t; in vec3 n, e; out vec4 o; uniform sampler2D uDay, uNight, uCl; uniform vec3 uSun; uniform float uT;
      void main(){
        vec3 N = normalize(n), V = normalize(e);
        float mu = dot(N, uSun), day = smoothstep(-.06, .12, mu), nv = max(dot(N, V), 0.);
        vec2 c = t + vec2(uT * .0004, 0.);
        float fine = (texture(uN, vec3(t * vec2(220., 110.), .4)).b - .5) * .35;
        float cl = clamp(texture(uCl, c).r * (1. + fine), 0., 1.), shade = 1. - .5 * texture(uCl, c - vec2(.0018, .0006)).r;
        vec3 alb = texture(uDay, t).rgb;
        float sea = smoothstep(.0, .025, alb.b - max(alb.r, alb.g * .9));
        vec3 sunC = mix(vec3(1., .46, .2), vec3(1., .97, .93), smoothstep(-.02, .28, mu)) * 1.55;
        vec3 col = alb * sunC * max(mu, 0.) * shade;
        col = mix(col, vec3(.78) * sunC * (max(mu, 0.) * .9 + .1 * day), cl);
        vec3 H = normalize(V + uSun); float g = max(dot(N, H), 0.);
        col += sunC * sea * (1. - cl) * day * (pow(g, 160.) * .9 + pow(g, 22.) * .10);
        col += texture(uNight, t).rgb * vec3(1.5, 1.1, .65) * (1. - day) * (1. - cl * .8) * 1.6;
        // the air between: blue, thickest at the edge
        float air = pow(1. - nv, 2.6);
        col = mix(col, vec3(.10, .26, .68) * smoothstep(-.12, .5, mu), clamp(.05 + air * .82, 0., 1.) * smoothstep(-.2, .15, mu));
        col += vec3(.9, .3, .08) * air * exp(-mu * mu * 30.) * .35;
        o = vec4(col, 1.);
      }` }));
    const rim = new T.Mesh(new T.SphereGeometry(1.026, 160, 112), K.mat({ uniforms: u, transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, vertexShader: VS,
      fragmentShader: `in vec2 t; in vec3 n, e; out vec4 o; uniform vec3 uSun;
        void main(){ vec3 N = normalize(n), V = normalize(e); float c = -dot(N, V), edge = sqrt(1. - 1. / (1.026 * 1.026));
          float h = clamp(c / edge, 0., 1.), lit = smoothstep(-.2, .35, dot(N, uSun));
          o = vec4(mix(vec3(.05, .14, .55), vec3(.22, .5, 1.), h) * pow(h, 2.2) * lit * 1.25, 1.); }` }));
    group.add(ball, rim);
    return { group, ready: Promise.all([u.uDay, u.uNight, u.uCl].map((x) => x.value.userData.ready)), update(t) { u.uT.value = t; } };
  }

  function buildOrbit(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.045, labels: [], fade: 1 };
    const Cat = window.SkyFleetCatalog;
    const initShip = Cat ? Cat.loadSavedShip() : "elytra";
    const initShipDef = Cat ? Cat.getShip(initShip) : { id: "elytra", defaultMat: "titanium", defaultV: 1.0 };
    const initMat = Cat ? Cat.loadSavedMaterial(initShipDef.defaultMat) : "titanium";

    const st = {
      world: "earth",
      h: 400,
      v: initShipDef.defaultV || 1,
      a: 90,
      field: false,
      nemo: true,
      phase: "orbit",
      nemoT: 0,
      nemoDur: 16.5,
      last: null,
      ship: initShip,
      mat: initMat,
      camFocus: "overview",
    };
    const sun = new T.Vector3(-0.62, 0.35, 0.70).normalize();
    if (K.sky) { const sky = K.sky(); sky.rotation.set(1.0, 0.3, 0.5); sky.material.uniforms.uK.value = 0.55; sky.material.uniforms.uMW.value = 0.5; back.add(sky); }
    else back.add(K.stars(ctx.low ? 3200 : 5800, 14));

    // Photorealistic Earth globe + non-Earth textured globe
    const earth = makeGlobe(sun, ctx.low);
    front.add(earth.group);
    const otherU = { uP: { value: null }, uSun: { value: sun }, uRim: { value: new T.Vector4(0, 0, 0, 0) } };
    const otherBall = new T.Mesh(
      new T.SphereGeometry(1, 96, 64),
      K.mat({
        uniforms: otherU,
        vertexShader: "out vec2 t; out vec3 n, e; void main(){ t = uv; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: "in vec2 t; in vec3 n, e; out vec4 o; uniform sampler2D uP; uniform vec3 uSun; uniform vec4 uRim; void main(){ vec3 c = pow(texture(uP, t).rgb, vec3(2.2)), N = normalize(n); float d = dot(N, uSun), f = pow(1. - max(dot(N, normalize(e)), 0.), 3.); c = c * smoothstep(-.06, .9, d) * 2.3 + c * .016; c = mix(c, uRim.rgb * 1.5 * smoothstep(-.25, .5, d), f * .75 * uRim.a); o = vec4(c, 1.); }",
      })
    );
    otherBall.visible = false;
    front.add(otherBall);

    // Gravity field arrows
    const ag = new T.ConeGeometry(0.028, 0.16, 10);
    const arrows = new T.InstancedMesh(ag, K.mat({
      uniforms: {},
      vertexShader: "out vec3 c; void main(){ c = instanceColor; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }",
      fragmentShader: "in vec3 c; out vec4 o; void main(){ o = vec4(c, 1.); }",
    }), 160);
    {
      let i = 0; const m = new T.Matrix4(), q = new T.Quaternion(), y = new T.Vector3(0, 1, 0), c = new T.Color();
      for (let r = 1.28; r < 5.2 && i < 160; r *= 1.27) {
        const n = Math.round(10 + r * 5);
        for (let k = 0; k < n && i < 160; k++, i++) {
          const a = (k + (Math.round(Math.log(r) * 9) % 2) / 2) / n * 6.2832;
          const d = new T.Vector3(-Math.cos(a), -Math.sin(a), 0), s = Math.max(0.28, 1.35 / r);
          arrows.setMatrixAt(i, m.compose(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0), q.setFromUnitVectors(y, d), new T.Vector3(s, s, s)));
          const h = Math.min(1, 1.6 / (r * r));
          arrows.setColorAt(i, c.setRGB(0.14 + 1.8 * h, 0.58 - 0.25 * h, 1.15 - 0.95 * h));
        }
      }
      arrows.count = i;
    }
    arrows.visible = false; arrows.frustumCulled = false;
    front.add(arrows);

    // Anti-aliased glowing Ribbons for predicted orbit & aim arrow
    const NP = 420;
    const planRib = new FX.Ribbon(NP, { width: 0.015, screenSpace: true, color: [0.35, 1.55, 1.0, 0.85], pulse: 0.55, pulseSpeed: 0.28, pulseFreq: 3.0 });
    const shaftRib = new FX.Ribbon(4, { width: 0.014, screenSpace: true, color: [1.8, 1.35, 0.55, 0.95], pulse: 0.5, pulseSpeed: 1.8, pulseFreq: 1.5 });
    front.add(planRib.mesh, shaftRib.mesh);

    // A point is a locator, not a hull at planetary scale. The same angular
    // projection is used for the actual hull, drawn in metres at the origin.
    const pointGeo = new T.BufferGeometry();
    pointGeo.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0], 3));
    const pointMat = K.mat({
      uniforms: {}, transparent: true, depthWrite: false,
      vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = 11.; }",
      fragmentShader: `out vec4 o; void main(){
        float d = length(gl_PointCoord - .5) * 2.;
        o = vec4(vec3(2.4, 1.95, .85), 1. - smoothstep(.24, 1., d));
      }`,
    });
    const marker = () => new T.Points(pointGeo, pointMat);
    const close = { scene: new T.Scene(), camera: new T.PerspectiveCamera() };
    const lengthM = () => Cat ? Cat.getShip(st.ship).lengthM : 48;
    const hull = new T.Group();
    close.scene.add(hull);
    function installHull(model) {
      // The catalogue meshes have different native units. Measure bow to tail
      // after the model has been rotated to face +Y, excluding any exhaust.
      const box = new T.Box3().setFromObject(model);
      const height = box.max.y - box.min.y;
      if (!(height > 0)) return;
      model.position.sub(box.getCenter(new T.Vector3()));
      hull.clear();
      hull.add(model);
      hull.scale.setScalar(lengthM() / height);
    }

    // Ship container builder (bow -> +Y in orbital frame, dorsal -> +Z toward camera)
    const hullCache = new Map();
    let extModRef = null;
    const hullFallback = new T.Group();
    hullFallback.add(
      new T.Mesh(new T.BoxGeometry(0.036, 0.075, 0.036), lit([0.85, 0.78, 0.62], { glow: 0.35 })),
      new T.Mesh(new T.BoxGeometry(0.18, 0.042, 0.004), lit([0.10, 0.26, 0.68], { glow: 0.55 }))
    );
    installHull(hullFallback);

    const tip = new T.Mesh(new T.SphereGeometry(1, 20, 14), lit([1, 0.85, 0.42], { glow: 1.8 }));
    const pad = marker();
    front.add(pad, tip);

    const sats = [], cols = [[1.4, 1.15, 0.48], [0.35, 1.45, 1.15], [1.45, 0.65, 1.2], [0.55, 1.0, 1.85]];
    const W = () => P.WORLDS[st.world], GM = () => P.G * W().m, r0 = () => 1 + st.h * 1000 / W().R, unit = () => Math.sqrt(GM() / W().R);
    const start = () => { const r = r0(), v = st.v / Math.sqrt(r), a = st.a * Math.PI / 180; return { r: [0, r], v: [v * Math.sin(a), v * Math.cos(a)] }; };

    const planBuf = new Float32Array(NP * 3);
    let planN = 0;
    function predict() {
      const s = start(), o = P.orbit(1, 1, s.r.slice(), s.v.slice());
      const T1 = o.kind === "orbit" ? o.T : 60;
      const dt = o.kind === "orbit" ? T1 / (NP - 2) : 0.036;
      let n = 0;
      for (; n < NP; n++) {
        const d = Math.hypot(s.r[0], s.r[1]);
        if (d < 1 && n) break;
        if (d > 60) break;
        planBuf[n * 3] = s.r[0]; planBuf[n * 3 + 1] = s.r[1]; planBuf[n * 3 + 2] = 0;
        P.swing(1, s, dt * (o.kind === "orbit" ? 1 : Math.max(1, d * 0.6)));
      }
      planN = n;
      planRib.setPoints(planBuf, n, o.kind === "orbit");
      if (o.kind === "hit") planRib.setColor(1.7, 0.36, 0.22, 0.88);
      else if (o.kind === "escape") planRib.setColor(0.42, 0.95, 1.9, 0.88);
      else planRib.setColor(0.32, 1.55, 1.0, 0.88);
      st.o = o;
    }

    // Build & refresh selected warship/rocket with selected hull material across orbit & Point Nemo
    let shipJob = 0;
    async function rebuildOrbitShip(shipId, matId) {
      const myJob = ++shipJob;
      const sid = Cat ? Cat.getShip(shipId).id : "elytra";
      const sDef = Cat ? Cat.getShip(sid) : { id: "elytra", kind: "skm" };
      const mid = Cat ? Cat.getMaterial(matId || sDef.defaultMat).id : "titanium";
      const mDef = Cat ? Cat.getMaterial(mid) : null;

      let inner = null;
      if (sDef.kind === "rocket" && Cat) {
        const rObj = Cat.buildRocketGroup(T, sid, mDef, { linear: true, sunDir: sun, power: 0.72 });
        inner = rObj.group;
        inner.rotation.set(Math.PI / 2, 0, 0);
      } else {
        try {
          if (!extModRef) extModRef = await import("../starflight/exterior.mjs");
          let cached = hullCache.get(sid);
          if (!cached) {
            cached = await extModRef.loadHull(sid);
            hullCache.set(sid, cached);
          }
          if (myJob !== shipJob) return;
          const skin = (Cat && mDef)
            ? Cat.createHullShaderMaterial(T, mDef, { linear: true, vertexColors: true, sunDir: sun, power: 0.55 })
            : lit([0.78, 0.81, 0.86], { spec: 1.0 });
          inner = new T.Mesh(cached.geo, skin);
          inner.rotation.set(Math.PI / 2, 0, 0);
        } catch (err) {
          console.warn("Hull load fallback:", sid, err);
        }
      }
      if (myJob !== shipJob) return;
      installHull(inner || hullFallback);
      if (nemoObj && nemoObj.ast && typeof nemoObj.ast.setVehicle === "function") {
        await nemoObj.ast.setVehicle(sid, mid);
      }
      ctx.refresh();
    }

    // Dynamic Point Nemo real-time 3D scene loader
    let nemoReady = null, nemoObj = null, nemoAudio = null;
    async function ensureNemo() {
      if (nemoObj) return nemoObj;
      if (nemoReady) return nemoReady;
      nemoReady = (async () => {
        try {
          const [pacMod, astMod, misMod, sndMod, livMod, extMod] = await Promise.all([
            import("../starflight/pacific.mjs"),
            import("../starflight/asteria.mjs"),
            import("../starflight/mission.mjs"),
            import("../starflight/launch-sound.mjs"),
            import("../starflight/living.mjs"),
            import("../starflight/exterior.mjs"),
          ]);
          extModRef = extMod;
          const tex = await FX.loadEarthTextures();
          const nScene = new T.Scene();
          const nCam = new T.PerspectiveCamera(48, 1, 0.1, 5000);
          const sky = pacMod.pacific(nScene, { weather: { value: tex.clouds }, day: { value: tex.day } });
          const ast = await astMod.asteria(nScene, { shipId: st.ship, matId: st.mat });
          const hull = livMod.mantle();
          nemoObj = { scene: nScene, cam: nCam, sky, ast, mis: misMod, liv: livMod, snd: sndMod, hull };
          await rebuildOrbitShip(st.ship, st.mat);
          return nemoObj;
        } catch (err) {
          console.warn("Point Nemo module unavailable, using orbital launch directly:", err);
          await rebuildOrbitShip(st.ship, st.mat);
          return null;
        }
      })();
      return nemoReady;
    }

    function spawnSatellite() {
      if (sats.length > 6) {
        const old = sats.shift();
        front.remove(old.g, old.rib.mesh);
        old.rib.dispose();
      }
      const s = start(), g = marker();
      const c = cols[sats.length % cols.length];
      const rib = new FX.Ribbon(240, { width: 0.011, screenSpace: true, color: [c[0], c[1], c[2], 0.72], pulse: 0.35, pulseSpeed: 0.6, pulseFreq: 2.0 });
      front.add(g, rib.mesh);
      const sat = { s, g, rib, buf: new Float32Array(240 * 3), n: 0, live: true, kind: st.o.kind, acc: 0 };
      sats.push(sat);
      st.last = sat;
      ctx.sound.whoosh();
      ctx.refresh();
    }

    function launch() {
      if (st.world === "earth" && st.nemo && nemoObj) {
        st.phase = "nemo";
        st.nemoT = 0;
        st.nemoStressed = false;
        nemoObj.hull = nemoObj.liv.mantle();
        if (ctx.sound.c) {
          const adapter = { on: true, c: ctx.sound.c, out: ctx.sound.c.destination };
          nemoAudio = nemoObj.snd.ascentAudio(adapter);
          nemoAudio.sync(0);
        }
        ctx.refresh();
      } else {
        st.phase = "orbit";
        spawnSatellite();
      }
    }

    function stopNemoAudio() {
      if (nemoAudio) { try { nemoAudio.stop(); } catch (_) {} nemoAudio = null; }
    }

    function clear() {
      stopNemoAudio();
      st.phase = "orbit";
      st.camFocus = "overview";
      for (const o of sats) { front.remove(o.g, o.rib.mesh); o.rib.dispose(); }
      sats.length = 0; st.last = null;
    }

    async function loadWorld() {
      const id = st.world;
      if (id === "earth") {
        earth.group.visible = true;
        otherBall.visible = false;
        return;
      }
      earth.group.visible = false;
      otherBall.visible = true;
      const t = await new T.TextureLoader().loadAsync("./assets/planets/" + PIC[id]);
      if (id !== st.world) return t.dispose();
      if (otherU.uP.value) otherU.uP.value.dispose();
      otherU.uP.value = t;
      otherU.uRim.value.set(RIM[id][0], RIM[id][1], RIM[id][2], RIM[id][3]);
    }

    // Initialize Space Tracker PiP mini-screen
    const pipEl = document.getElementById("orbit-pip");
    const pip = (window.LabOrbitPip && pipEl)
      ? window.LabOrbitPip.create(pipEl, {
          minimized: innerWidth < 900 || innerHeight <= 500,
          onToggleFocus: () => {
            st.camFocus = st.camFocus === "ship" ? "overview" : "ship";
            ctx.refresh();
          },
        })
      : null;

    S.ready = Promise.all([earth.ready, ensureNemo(), loadWorld()]);
    predict();

    S.onLeave = () => { stopNemoAudio(); };

    S.onChapter = (ch) => {
      if (!ch) return;
      if (ch.do === "nemo" && st.phase !== "nemo") {
        if (st.world !== "earth") { st.world = "earth"; clear(); loadWorld(); predict(); }
        st.nemo = true;
        st.camFocus = "overview";
        launch();
      } else if (ch.do === "orbit") {
        stopNemoAudio();
        st.phase = "orbit";
        st.camFocus = "overview";
        if (!sats.some((o) => o.live)) spawnSatellite();
      }
      ctx.refresh();
    };

    S.drag = (x, y) => {
      if (st.phase === "nemo" || focus > 0) return;
      const r = r0(), dx = x, dy = y - r, l = Math.hypot(dx, dy);
      if (l < 0.05) return;
      st.v = Math.round(Math.min(1.8, l * 0.9) * 100) / 100;
      st.a = Math.round((Math.atan2(dx, dy) * 180 / Math.PI + 360) % 360);
      if (st.a > 180) st.a = 360 - st.a;
      predict(); ctx.refresh();
    };

    const shipOptions = Cat ? Cat.SHIPS.map((sh) => [sh.id, { vi: sh.short.vi, en: sh.short.en }]) : [["elytra", L("Elytra", "Elytra")]];
    const matOptions = Cat ? Cat.MATERIALS.map((mt) => [mt.id, { vi: mt.short.vi, en: mt.short.en }]) : [["titanium", L("Titan", "Titanium")]];

    S.controls = () => [
      {
        type: "btn", main: true,
        label: st.phase === "nemo" ? L("Vào quỹ đạo ngay", "Skip to orbit") : L("Phóng", "Launch"),
        act: () => {
          if (st.phase === "nemo") {
            stopNemoAudio();
            st.phase = "orbit";
            spawnSatellite();
          } else {
            launch();
          }
        },
      },
      {
        type: "btn",
        label: st.camFocus === "ship" ? L("Toàn cảnh", "Overview") : L("Theo tàu", "Track ship"),
        act: () => { st.camFocus = st.camFocus === "ship" ? "overview" : "ship"; },
      },
      { type: "btn", label: L("Xóa hết", "Clear"), act: clear },
      ctx.storyButton("orbit"),
      {
        type: "seg", label: L("Tàu / Tên lửa", "Ship / Rocket"),
        get: () => st.ship,
        set: (v) => {
          st.ship = Cat ? Cat.saveShip(v) : v;
          if (Cat) {
            const def = Cat.getShip(st.ship);
            st.v = def.defaultV || st.v;
            predict();
          }
          rebuildOrbitShip(st.ship, st.mat);
        },
        options: shipOptions,
      },
      {
        type: "seg", label: L("Vật liệu vỏ", "Hull material"),
        get: () => st.mat,
        set: (v) => {
          st.mat = Cat ? Cat.saveMaterial(v) : v;
          rebuildOrbitShip(st.ship, st.mat);
        },
        options: matOptions,
      },
      {
        type: "specs",
        get: (n) => {
          if (!Cat) return { summary: L("Elytra · Ti-6Al-4V", "Elytra · Ti-6Al-4V"), cells: [] };
          const sp = Cat.computeVehicleSpecs(st.ship, st.mat, W().g);
          const lang = ctx.lang();
          return {
            summary: {
              vi: `${sp.ship.name} · ${sp.mat.short.vi} · ${n(sp.mat.densityGcm3, 2)} g/cm³ · ${n(sp.mat.maxTempC, 0)} °C · Δv ${n(sp.deltaVKms, 1)} km/s · TWR ${n(sp.twr, 2)}`,
              en: `${sp.ship.name} · ${sp.mat.short.en} · ${n(sp.mat.densityGcm3, 2)} g/cm³ · ${n(sp.mat.maxTempC, 0)} °C · Δv ${n(sp.deltaVKms, 1)} km/s · TWR ${n(sp.twr, 2)}`,
            },
            cells: [
              [L("Khối lượng riêng", "Density"), n(sp.mat.densityGcm3, 2) + " g/cm³"],
              [L("Độ bền kéo", "Tensile"), n(sp.mat.tensileMpa, 0) + " MPa"],
              [L("Nhiệt tối đa", "Max temp"), n(sp.mat.maxTempC, 0) + " °C"],
              [L("Lực đẩy / Isp", "Thrust / Isp"), `${n(sp.ship.thrustMN, sp.ship.thrustMN >= 100 ? 0 : 1)}MN·${sp.ship.ispS}s`],
              ["Δv (Tsiolkovsky)", n(sp.deltaVKms, 2) + " km/s"],
              [L("TWR / Tầng", "TWR / Stages"), `${n(sp.twr, 2)} / ${sp.ship.stages}`],
            ],
          };
        },
      },
      {
        type: "seg", label: L("Thử nhanh", "Try"),
        get: () => (st.a !== 90 ? "" : String(st.v)),
        set: (v) => { st.v = +v; st.a = 90; st.phase = "orbit"; stopNemoAudio(); predict(); },
        options: [["0.8", L("Rơi xuống", "Falls back")], ["1", L("Quỹ đạo tròn", "Circle")], ["1.25", L("Elip", "Ellipse")], ["1.42", L("Thoát đi", "Escapes")]],
      },
      {
        type: "seg", label: L("Chế độ phóng", "Launch mode"),
        get: () => (st.world === "earth" && st.nemo ? "nemo" : "direct"),
        set: (v) => { st.nemo = v === "nemo"; if (!st.nemo) { stopNemoAudio(); st.phase = "orbit"; } },
        options: st.world === "earth"
          ? [["nemo", L("Từ Điểm Nemo", "Point Nemo")], ["direct", L("Quỹ đạo trực tiếp", "Direct orbit")]]
          : [["direct", L("Quỹ đạo trực tiếp", "Direct orbit")]],
      },
      {
        type: "seg", proOnly: true, label: L("Phóng quanh", "World"),
        get: () => st.world,
        set: (v) => { st.world = v; clear(); loadWorld(); predict(); },
        options: ["earth", "moon", "mars", "jupiter"].map((k) => [k, NAMES[k]]),
      },
      {
        type: "range", proOnly: true, label: L("Tốc độ phóng", "Launch speed"), min: 0, max: 1.8, step: 0.01,
        get: () => st.v, set: (v) => { st.v = v; predict(); },
        fmt: (v, n) => n(v * P.circ(GM(), r0() * W().R) / 1000, 2) + " km/s",
      },
      {
        type: "range", proOnly: true, label: L("Hướng phóng", "Direction"), min: 0, max: 180, step: 1,
        get: () => st.a, set: (v) => { st.a = v; predict(); },
        fmt: (v, n) => n(90 - v) + "°",
      },
      {
        type: "range", proOnly: true, label: L("Độ cao", "Height"), min: 0, max: 100, step: 1,
        get: () => Math.round(Math.log(st.h / 200) / Math.log(200) * 100),
        set: (v) => { const h = 200 * 200 ** (v / 100); st.h = Math.round(h / (h < 2000 ? 50 : 500)) * (h < 2000 ? 50 : 500); predict(); },
        fmt: (v, n) => n(st.h) + " km",
      },
      {
        type: "check", proOnly: true, label: L("Hiện trường hấp dẫn", "Show the pull"),
        get: () => st.field, set: (v) => { st.field = v; },
      },
    ];

    function liveTelemetry() {
      const w = W(), R = w.R, u = unit();
      if (st.phase === "nemo" && nemoObj) {
        const sTime = Math.min(nemoObj.mis.duration, (st.nemoT / st.nemoDur) * nemoObj.mis.duration);
        const a = nemoObj.mis.ascent(sTime);
        return {
          phase: "nemo",
          a,
          altKm: a.km,
          speedMs: a.speed,
          speedKms: a.speed / 1000,
          mach: a.speed / P.SOUND_MS,
          latDeg: -48.9,
          lonDeg: -123.4,
          kind: "orbit",
          shipPos: [0, 1 + a.km * 1000 / R],
          shipVel: [0, 1],
        };
      }
      const sat = st.last && st.last.live ? st.last : null;
      const sr = sat ? sat.s.r : [0, r0()];
      const sv = sat ? sat.s.v : start().v;
      const rMag = Math.max(0.5, Math.hypot(sr[0], sr[1]));
      const altKm = Math.max(0, (rMag - 1) * R / 1000);
      const speedMs = Math.hypot(sv[0], sv[1]) * u;
      const angRad = Math.atan2(sr[1], sr[0]);
      const latDeg = Math.sin(angRad) * 51.6;
      const rot = earth.group.rotation.y || 0;
      let lonDeg = (((angRad - rot) * 180 / Math.PI) % 360 + 540) % 360 - 180;
      if (!Number.isFinite(lonDeg)) lonDeg = 0;
      return {
        phase: "orbit",
        sat,
        altKm,
        speedMs,
        speedKms: speedMs / 1000,
        mach: speedMs / P.SOUND_MS,
        latDeg,
        lonDeg,
        kind: sat ? sat.kind : (st.o ? st.o.kind : "orbit"),
        shipPos: sr,
        shipVel: sv,
      };
    }

    S.updateHud = (n, clockT) => {
      const hud = document.getElementById("flight-hud");
      if (!hud) return;
      const tel = liveTelemetry();
      const lang = ctx.lang();
      const sDef = Cat ? Cat.getShip(st.ship) : { name: "Elytra" };
      const mDef = Cat ? Cat.getMaterial(st.mat) : { short: { vi: "Titan", en: "Titanium" } };
      const shipEl = hud.querySelector("[data-hud='ship']");
      const phaseEl = hud.querySelector("[data-hud='phase']");
      const speedEl = hud.querySelector("[data-hud='speed']");
      const altEl = hud.querySelector("[data-hud='alt']");
      const sector = window.LabOrbitPip ? window.LabOrbitPip.classifySector(tel.altKm, tel.kind, lang) : "";

      if (shipEl) shipEl.textContent = `${sDef.name} · ${mDef.short[lang === "en" ? "en" : "vi"]}`;
      if (phaseEl) {
        if (tel.phase === "nemo") {
          phaseEl.textContent = tel.a.phase === "count" ? (lang === "en" ? "HOLD" : "NHẢ KẸP") : tel.a.phase === "maxq" ? "MAX-Q" : tel.altKm < 100 ? (lang === "en" ? "ASCENT" : "VƯỢT TRỜI") : "LEO";
        } else {
          phaseEl.textContent = tel.kind === "escape" ? (lang === "en" ? "ESCAPE" : "THOÁT") : tel.kind === "hit" ? (lang === "en" ? "SUB-ORB" : "RƠI") : (tel.altKm < 2000 ? "LEO" : tel.altKm < 35000 ? "MEO" : "HEO");
        }
      }
      if (speedEl) {
        speedEl.textContent = tel.phase === "nemo" && tel.speedMs < 1000
          ? `${n(tel.speedMs, 0)} m/s`
          : `${n(tel.speedKms, 2)} km/s`;
      }
      if (altEl) {
        altEl.textContent = tel.phase === "nemo"
          ? `${n(tel.altKm, tel.altKm < 1 ? 2 : 0)} km · Mach ${n(tel.mach, 1)}`
          : `${n(tel.altKm, 0)} km · ${n(tel.speedKms * 3600, 0)} km/h`;
      }
      if (pip) {
        pip.update({
          lang,
          phase: tel.phase,
          world: st.world,
          altKm: tel.altKm,
          latDeg: tel.latDeg,
          lonDeg: tel.lonDeg,
          kind: tel.kind,
          sector,
          camFocus: st.camFocus,
          r0: r0(),
          highR: st.o ? st.o.high : 2,
          rotRad: earth.group.rotation.y || 0,
          time: clockT || 0,
          planBuf,
          planCount: planN,
          trailBuf: tel.sat ? tel.sat.buf : null,
          trailCount: tel.sat ? tel.sat.n : 0,
          shipPos: tel.shipPos,
          shipVel: tel.shipVel,
        });
      }
    };

    S.read = (n) => {
      const sDef = Cat ? Cat.getShip(st.ship) : { name: "Elytra" };
      if (st.phase === "nemo" && nemoObj) {
        const sTime = (st.nemoT / st.nemoDur) * nemoObj.mis.duration;
        const a = nemoObj.mis.ascent(sTime);
        return {
          big: L(`${n(a.speed, 0)} m/s · Điểm Nemo → ${n(a.km, a.km < 1 ? 2 : 0)} km`, `${n(a.speed, 0)} m/s · Point Nemo → ${n(a.km, a.km < 1 ? 2 : 0)} km`),
          why: L(`${sDef.name} rời boong Asteria (48°52,6′N, 123°23,6′T), vượt Max-Q rồi bàn giao thẳng vào quỹ đạo.`, `${sDef.name} lifts off Asteria (48°52.6′S, 123°23.6′W), clears Max-Q, and inserts straight into orbit.`),
          lines: [
            [L("Giai đoạn", "Phase"), a.phase === "count" ? L("Nhả kẹp", "Clamps") : a.phase === "maxq" ? "Max-Q" : a.km < 100 ? L("Vượt khí quyển", "Ascent") : L("Tăng tốc quỹ đạo", "Orbital burn")],
            [L("Độ cao", "Altitude"), n(a.km, a.km < 1 ? 3 : 1) + " km"],
            [L("Vận tốc", "Speed"), `${n(a.speed, 0)} m/s (Mach ${n(a.speed / P.SOUND_MS, 1)})`],
            [L("Áp suất động q", "Dynamic pressure q"), n(a.q, 1) + " kPa"],
          ],
        };
      }
      const o = st.o, tel = liveTelemetry(), r = r0() * W().R, R = W().R;
      const hrs = (s) => { const m = s / 60; return m < 180 ? [n(m, 0) + " phút", n(m, 0) + " min"] : m < 4320 ? [n(m / 60, 1) + " giờ", n(m / 60, 1) + " h"] : [n(m / 1440, 1) + " ngày", n(m / 1440, 1) + " days"]; };
      const TT = o.T < 1e9 ? hrs(o.T * R / unit()) : null, km = (x) => n((x - 1) * R / 1000, 0) + " km";
      const spd = n(tel.speedKms, 2) + " km/s";
      return {
        big: o.kind === "hit" ? L(`${spd} · Quá chậm: rơi xuống`, `${spd} · Too slow: falls back`) : o.kind === "escape" ? L(`${spd} · Đủ nhanh thoát đi`, `${spd} · Escape velocity`) : L(`${spd} · Bay quanh, ${TT[0]}/vòng`, `${spd} · Orbit, ${TT[1]}/lap`),
        why: o.kind === "orbit"
          ? L(`${sDef.name} luôn rơi tự do nhưng bay ngang đủ nhanh để mặt đất cong đi kịp.`, `${sDef.name} keeps falling while moving sideways fast enough that the horizon curves away.`)
          : L("Kéo từ mũi tàu để đổi hướng và tốc độ phóng, hoặc chọn chế độ Từ Điểm Nemo.", "Drag from the aim bead to change direction and speed, or launch from Point Nemo."),
        lines: [
          [L("Tốc độ tức thời", "Live speed"), `${spd} (${n(tel.speedKms * 3600, 0)} km/h)`],
          [L("Tròn: v = √(GM / r)", "Circle: v = √(GM / r)"), n(P.circ(GM(), r) / 1000, 2) + " km/s"],
          [L("Thoát: v = √(2GM / r)", "Escape: v = √(2GM / r)"), n(P.esc(GM(), r) / 1000, 2) + " km/s"],
          ["g = GM / r²", n(GM() / r / r, 2) + " m/s²"],
          o.kind === "orbit" ? [L("Thấp nhất, cao nhất", "Lowest, highest"), km(o.low) + ", " + km(o.high)] : ["", ""],
        ].filter((x) => x[0]),
      };
    };

    // Custom sRGB draw during Point Nemo Phase 1
    S.customDraw = (cam3, dt, t) => {
      if (st.phase !== "nemo" || !nemoObj) return false;
      S.labels = [];
      st.nemoT += dt;
      const misDur = nemoObj.mis.duration;
      const sTime = Math.min(misDur, (st.nemoT / st.nemoDur) * misDur);
      const s = nemoObj.mis.ascent(sTime);
      if (nemoAudio) nemoAudio.sync(sTime);
      if (!st.nemoStressed && s.q >= 28) { st.nemoStressed = true; nemoObj.liv.strike(nemoObj.hull, 0.72); }
      nemoObj.liv.heal(nemoObj.hull, dt * (misDur / st.nemoDur));
      nemoObj.ast.animate(s, t, nemoObj.hull);

      const nCam = nemoObj.cam, aspect = innerWidth / innerHeight, ease = nemoObj.mis.ease;
      nCam.aspect = aspect;
      const y = 32 + s.km * 1000;
      nemoObj.ast.craft.visible = true;
      nemoObj.ast.craft.position.set(0, y, 0);
      nemoObj.ast.craft.rotation.set(Math.PI / 2, 0, 0);
      nemoObj.ast.base.visible = s.km < 0.45;
      if (sTime < 7.5) {
        const rise = ease(3.0, 7.5, sTime);
        nCam.position.set(76 + rise * 28, 22 + rise * (y - 16), aspect < 1 ? 112 : 78);
        nCam.lookAt(0, Math.max(12, y - 6), 0);
        nCam.fov = aspect < 1 ? 64 : 48;
      } else {
        const limb = ease(18, 30, sTime);
        const a = 0.55 + limb * 1.1;
        nCam.position.set(92 * Math.sin(a), 14 - limb * 6, 92 * Math.cos(a));
        nemoObj.ast.craft.position.set(0, 0, 0);
        nemoObj.ast.craft.rotation.set(s.pitch * Math.PI / 180, 0, -0.22);
        nCam.lookAt(0, 2, 0);
        nCam.fov = aspect < 1 ? 68 : 54;
      }
      const shift = Math.round(ctx.viewShift || 0);
      if (shift) nCam.setViewOffset(innerWidth, innerHeight, 0, shift, innerWidth, innerHeight);
      else nCam.clearViewOffset();
      nCam.updateProjectionMatrix();
      nemoObj.sky(nCam, t, s);
      const r = cam3.r;
      const prevEnc = r.outputEncoding;
      r.setRenderTarget(null);
      r.clear();
      r.outputEncoding = T.sRGBEncoding;
      r.render(nemoObj.scene, nCam);
      r.outputEncoding = prevEnc;

      // Smooth fade handoff into Phase 2 interactive Earth orbit
      if (st.nemoT >= st.nemoDur) {
        stopNemoAudio();
        st.phase = "orbit";
        S.fade = 0.05;
        spawnSatellite();
      }
      return true;
    };

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let camD = 6, focus = 0;
    const radial = new T.Quaternion(), tilt = new T.Quaternion();
    const zAxis = new T.Vector3(0, 0, 1), xAxis = new T.Vector3(1, 0, 0);
    const shaftBuf = new Float32Array(6);
    S.frame = (dt, t, view, cam) => {
      if (S.fade < 1) S.fade = Math.min(1, S.fade + dt * 2.2);
      earth.group.rotation.y = 4.2 + t * 0.025;
      earth.update(t);
      otherBall.rotation.y = 4.2 + t * 0.02;
      planRib.update(t, cam);
      shaftRib.update(t, cam);

      const sp = 1.05 * Math.max(1, Math.pow(r0(), 1.1));

      for (const o of sats) {
        o.rib.update(t, cam);
        if (!o.live) { o.g.visible = false; continue; }
        P.swing(1, o.s, dt * sp);
        const d = Math.hypot(o.s.r[0], o.s.r[1]);
        o.g.position.set(o.s.r[0], o.s.r[1], 0);
        o.g.rotation.z = Math.atan2(o.s.v[1], o.s.v[0]) - Math.PI / 2;
        o.acc += dt;
        if (o.acc > 0.03) {
          o.acc = 0;
          if (o.n < 240) { o.buf[o.n * 3] = o.s.r[0]; o.buf[o.n * 3 + 1] = o.s.r[1]; o.buf[o.n * 3 + 2] = 0; o.n++; }
          else { o.buf.copyWithin(0, 3); o.buf[239 * 3] = o.s.r[0]; o.buf[239 * 3 + 1] = o.s.r[1]; o.buf[239 * 3 + 2] = 0; }
          o.rib.setPoints(o.buf, o.n, false);
        }
        if (d < 1.001 || d > 120) { o.live = false; if (d < 2) ctx.sound.thud(0.6); }
      }
      const far = Math.max(r0(), st.o.kind === "orbit" ? Math.min(st.o.high, 9) : 2.4);
      camD = 2.6 + far * 1.5;
      const sInit = start();
      pad.position.set(0, r0(), 0);
      pad.rotation.z = Math.atan2(sInit.v[1], sInit.v[0]) - Math.PI / 2;
      const l = Math.hypot(sInit.v[0], sInit.v[1]) || 1, len = st.v / 0.9;
      tip.position.set(sInit.v[0] / l * len, r0() + sInit.v[1] / l * len, 0);
      tip.scale.setScalar(camD * 0.015);
      shaftBuf[0] = 0; shaftBuf[1] = r0(); shaftBuf[2] = 0;
      shaftBuf[3] = tip.position.x; shaftBuf[4] = tip.position.y; shaftBuf[5] = 0;
      shaftRib.setPoints(shaftBuf, 2, false);
      const live = st.last?.live;
      const tracked = live ? st.last.g : pad;
      const pos = tracked.position;
      const following = st.camFocus === "ship";
      focus = reduceMotion.matches ? Number(following) : K.clamp(focus + (following ? dt : -dt) / 1.55, 0, 1);
      view({ at: [0, 0, 0], dist: camD * 1.25, yaw: 0, pitch: 0, fov: 42, min: 1.6, max: 180 });
      const eye = window.LabOrbitPip.flightView(focus, cam.position.length(), W().R, pos.length(), lengthM(), cam.aspect);
      const wide = focus < .34;
      const showPoint = eye.distanceM > lengthM() * 130;
      pad.visible = !live && showPoint;
      for (const o of sats) {
        o.g.visible = o.live && (wide || (o === st.last && showPoint));
        o.rib.mesh.visible = wide;
      }
      arrows.visible = st.field && wide;
      planRib.mesh.visible = tip.visible = shaftRib.mesh.visible = wide;
      const name = Cat?.getShip(st.ship).name || "Elytra";
      S.labels = wide ? [[pos, camD * .025, L(name, name), false],
        [tip.position, .12, L("Kéo để ngắm", "Drag to aim")]] : [];

      // Radial up follows the ship around the world. Look down by the
      // geometric dip to put the limb just below the cabin, even on Jupiter.
      if (focus > 0) {
        radial.setFromAxisAngle(zAxis, -Math.atan2(pos.x, pos.y));
        tilt.setFromAxisAngle(xAxis, -Math.max(0, eye.dip - .055));
        cam.quaternion.slerp(radial.multiply(tilt), eye.centre);
        cam.position.set(0, 0, eye.distance).applyQuaternion(cam.quaternion).addScaledVector(pos, eye.centre);
        cam.near = Math.min(.05, Math.max(.00001, (cam.position.length() - 1) * .2));
        cam.__d = eye.distance;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld(true);
      }
      S.foreground = null;
      if (eye.distanceM < lengthM() * 1500 && eye.centre === 1) {
        const c = close.camera;
        c.copy(cam);
        c.near = eye.distanceM * .1;
        c.far = eye.distanceM * 2;
        c.position.set(0, 0, eye.distanceM).applyQuaternion(c.quaternion);
        c.updateProjectionMatrix();
        hull.rotation.z = tracked.rotation.z;
        S.foreground = close;
      }
    };

    S.state = st; S.sats = sats; S.launch = launch;
    return S;
  }

  window.LabGround = [
    { id: "drop", kind: "mod", icon: "M7 3v7M17 3v11M4 21h16M7 13l-2-3h4zM17 17l-2-3h4z", name: L("Rơi & Mặt Trăng", "Fall & Moon"), build: buildDrop },
    { id: "orbit", kind: "mod", icon: "M12 8a4 4 0 100 8 4 4 0 000-8zM3.5 16.5C1 12 8 4.500 15.500 4M20.500 7.500c2.500 4.500-4.500 12-12 12.500", name: L("Phóng vệ tinh", "Launch satellite"), build: buildOrbit },
  ];
})();
