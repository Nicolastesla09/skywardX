/* SKY-200: Continuous Relativistic Flight — Earth LEO (100 km) -> 46.5 Gly Particle Horizon.
   Reuses SkyCosmicMap (assets/cosmic-map.js) catalogs directly with zero duplication.
   Smooth velocity control spans 0 -> Mach 1 (343 m/s + Prandtl-Glauert cone & sonic boom)
   -> escape velocity -> relativistic beta -> gamma > 1e10, with live aberration & Doppler shift. */
(function () {
  "use strict";
  const G = typeof window !== "undefined" ? window : globalThis;
  const T = G.THREE, K = G.FilmKit, P = G.LabPhysics, FX = G.LabFX, CM = G.SkyCosmicMap;
  const HORIZON_LY = (P && P.HORIZON_LY) ? P.HORIZON_LY : 46.5e9;
  const L = (vi, en) => ({ vi, en });
  const LOG_MIN = -10.9; // ~120 km LEO in light-years
  const LOG_MAX = Math.log10(HORIZON_LY); // ~10.667

  const JUMP_LY = {
    earth: 1.5e-9,
    solar: 0.0008,
    proxima: 4.2465,
    galaxy: 26673,
    andromeda: 2.54e6,
    lani: 2.2e8,
    horizon: HORIZON_LY,
  };

  const SPEED_PRESETS = [
    ["0", 0.0, L("0", "0")],
    ["mach1", 0.13, L("Mach 1", "Mach 1")],
    ["esc", 0.2784, L("11,2 km/s", "11.2 km/s")],
    ["0.5c", 0.5265, L("0,5 c", "0.5 c")],
    ["0.99c", 0.6168, L("0,99 c", "0.99 c")],
    ["nearC", 0.99, L("Sát c", "Near c")],
  ];

  let milky = null;
  const milk = () => milky || (milky = new T.TextureLoader().loadAsync("./assets/nasa_milkyway_2k.webp").then((t) => {
    t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  }));

  function makePointsCloud(data, opts) {
    opts = opts || {};
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(data.n * 3);
    for (let i = 0; i < data.n; i++) {
      // Scale to unit-ish radius
      const sc = opts.scale || 1;
      pos[i * 3] = data.pos[i * 3] * sc;
      pos[i * 3 + 1] = data.pos[i * 3 + 2] * sc; // galactic z -> three y
      pos[i * 3 + 2] = -data.pos[i * 3 + 1] * sc;
    }
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setAttribute("aCol", new T.BufferAttribute(data.col, 3));
    geo.setAttribute("aSz", new T.BufferAttribute(data.size, 1));
    const u = { uAlpha: { value: 1 }, uPx: { value: 6 }, uSizeK: { value: opts.sizeK || 1.2 }, uShift: { value: 0 } };
    const mat = K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
      vertexShader: `
        in vec3 aCol; in float aSz;
        uniform float uPx, uSizeK, uShift;
        out vec3 vC;
        void main(){
          vC = aCol;
          vec4 q = viewMatrix * modelMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * q;
          float d = max(-q.z, 0.25);
          // Slight relativistic blue/red tint when streaking forward
          vC = mix(vC, vec3(dot(vC, vec3(.3, .55, .15))) * vec3(0.58, 0.84, 1.55), clamp(uShift, 0., 0.65));
          gl_PointSize = clamp(aSz * uSizeK * uPx / pow(d, 0.52), 1.4, 18.0);
        }`,
      fragmentShader: `
        in vec3 vC; out vec4 o; uniform float uAlpha;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float g = exp(-d * d * 4.2) + 0.22 * (1.0 - d);
          o = vec4(vC * g * uAlpha, g * uAlpha);
        }`,
    });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    return { pts, u };
  }

  function layerWeight(logD, a, b, c, d) {
    const up = Math.min(1, Math.max(0, (logD - a) / Math.max(1e-5, b - a)));
    const dn = Math.min(1, Math.max(0, (d - logD) / Math.max(1e-5, d - c)));
    const s = (x) => x * x * (3 - 2 * x);
    return s(up) * s(dn);
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function backdropWeights(logD) {
    return {
      milky: 1 - smoothstep(2.6, 3.8, logD),
      stars: 1 - smoothstep(3.2, 4.4, logD),
    };
  }

  // One step of flight. While a story holds the place, the speed and both clocks run but the distance does not.
  function advanceFlight(st, dt, sp) {
    if (!st.flying || !(sp.v > 0)) return false;
    if (st.hold) {
      st.shipSec += dt;
      st.earthSec += dt * sp.gamma;
      return false;
    }
    if (st.mode === "cruise") {
      const logRate = (0.12 + st.u * 1.15) * (sp.mach >= 1 ? 1.0 : 0.45);
      const prev = st.distLy;
      st.logD = Math.min(LOG_MAX, st.logD + logRate * dt);
      st.distLy = Math.pow(10, st.logD);
      const dEarth = Math.max(0, st.distLy - prev) / Math.max(1e-9, sp.beta);
      st.earthSec += dEarth * P.YEAR;
      st.shipSec += (dEarth / Math.max(1, sp.gamma)) * P.YEAR;
    } else {
      // Real proper-time travel: delta_d = gamma * beta * c * delta_tau
      const dShipS = dt * (sp.beta < 1e-4 ? 1.0 : sp.gamma > 100 ? 1e5 : 100);
      const dEarthS = dShipS * sp.gamma;
      st.shipSec += dShipS;
      st.earthSec += dEarthS;
      st.distLy = Math.min(HORIZON_LY, st.distLy + (dEarthS * sp.v) / P.LY);
      st.logD = Math.max(LOG_MIN, Math.log10(Math.max(1e-12, st.distLy)));
    }
    if (st.distLy >= HORIZON_LY * 0.998 || st.logD >= LOG_MAX - 1e-4) {
      st.logD = LOG_MAX;
      st.distLy = HORIZON_LY;
      st.flying = false;
      return true; // arrived
    }
    return false;
  }

  // The slider position that gives this Mach number or this beta (the curve only rises).
  function controlFor(key, value) {
    let a = 0, b = 1;
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (P.speedFromControl(m)[key] < value) a = m; else b = m;
    }
    return (a + b) / 2;
  }

  // How fast the story is flying at this sentence: Yeager goes through Mach 1, the starship climbs towards c.
  function storySpeed(scene, line, lines) {
    const f = lines > 1 ? Math.min(1, Math.max(0, line / (lines - 1))) : 0;
    if (scene === "mach") return [0.8, 0.85, 0.92, 0.99, 1.07, 1.1][Math.round(f * 5)];
    if (scene === "nearc") return 0.9 + 0.09 * f;
    return null;
  }

  /* ---------- story pictures: built for the chapters the scale layers cannot show ---------- */
  const QUAD_VS = "out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";

  // High above the Mojave by day, from about 13 km, looking north as the plane flies east: real colour (Sentinel-2,
  // Blue Marble beyond) on real relief (Terrain Tiles), a round Earth, and air computed by single scattering. The
  // pressure waves are not drawn: they bend the light of what lies behind them, as a schlieren photograph shows them.
  function makeDayLimb() {
    const u = {
      uN: { value: K.noiseBlock() }, uDay: { value: null }, uHgt: { value: null }, uFar: { value: null }, uFarH: { value: null },
      uY: { value: -0.1 }, uAsp: { value: 1 }, uT: { value: 0 }, uAt: { value: new T.Vector2(4, -86) },
      uNose: { value: new T.Vector2() }, uAxis: { value: new T.Vector2(1, 0) }, uLen: { value: 0.3 }, uM: { value: 0.8 }, uPh: { value: 0 },
    };
    let asked = false;
    const load = () => {
      if (asked) return;
      asked = true;
      u.uDay.value = K.map("lab-mojave", { linear: true, sizes: ["2k", "4k"], color: [150, 118, 84] });
      u.uHgt.value = K.map("lab-mojave-h", { linear: true, sizes: ["2k"], color: [40, 128, 128] });
      u.uFar.value = K.map("lab-mojave-far", { linear: true, sizes: ["2k"], color: [130, 105, 80] });
      u.uFarH.value = K.map("lab-mojave-farh", { linear: true, sizes: ["2k"], color: [30, 128, 128] });
      for (const k of ["uDay", "uHgt", "uFar", "uFarH"]) { u[k].value.wrapS = T.ClampToEdgeWrapping; u[k].value.anisotropy = 16; }
    };
    const mesh = K.full(K.mat({
      depthTest: false, depthWrite: false, uniforms: u,
      defines: { STEPS: (K.tier === 0 ? 26 : K.tier === 2 ? 72 : 48) },
      vertexShader: "out vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: K.NOISE + `
        in vec2 p; out vec4 o;
        uniform sampler2D uDay, uHgt, uFar, uFarH;
        uniform float uY, uAsp, uT, uLen, uM, uPh;
        uniform vec2 uAt, uNose, uAxis;
        const float R = 6371., ALT = 13.1, TOP = 4.6, F = 1.92, PI = 3.14159265;
        const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3); const float BM = 1.6e-3, HR = 8., HM = 1.2;
        const vec3 SUN = normalize(vec3(-.72, .31, .55));      // a low morning sun over the left shoulder, so that the ridges cast shadows

        /* ---- the pressure field of the flight, seen from the side; lengths in plane lengths ---- */
        float wig(float s){ return 2.33 * s * exp(-s * s); }  // a compression followed by a rarefaction, peaks of one
        vec3 waves(vec2 sp){
          vec2 d = (sp - uNose) * vec2(uAsp, 1.) / uLen;
          vec2 ax = normalize(uAxis * vec2(uAsp, 1.)), ay = vec2(-ax.y, ax.x);
          vec2 q = vec2(dot(d, ax), dot(d, ay));
          vec2 g = vec2(0.); float shade = 0.;
          // sound sent out earlier: each pulse is a sphere about the place it left
          for (int k = 0; k < 8; k++) {
            float r = (float(k) + uPh) * .23;
            vec2 v = q - vec2(-uM * r, 0.); float l = length(v) + 1e-5;
            // the fronts are thinner where they crowd together
            float w = (.018 + .008 * r) * clamp(1. - uM * v.x / l, .38, 1.5), s = (l - r) / w;
            float a = wig(s) * smoothstep(.02, .2, r) * (1. - smoothstep(1.2, 1.84, r)) * (1. - .75 * smoothstep(1.0, 1.08, uM));
            g += v / l * a; shade += a;
          }
          // above the speed of sound they pile up into cones: one from the nose, one from the tail
          if (uM > 1.001) {
            float mu = asin(1. / uM), c = cos(mu), s1 = sin(mu), on = smoothstep(1.001, 1.03, uM);
            for (int j = 0; j < 2; j++) {
              vec2 v = q + vec2(float(j) * 1.02, 0.); float side = sign(v.y);
              vec2 n = vec2(s1, c * side);
              float dist = dot(v, n), along = dot(v, vec2(-c, s1 * side));
              float w = .018 + .008 * max(along, 0.), s = dist / w;
              float a = wig(s) * smoothstep(-.02, .06, along) * exp(-max(along, 0.) * .3) * on * (j == 0 ? 1.8 : 1.4);
              g += n * a; shade += a;
            }
          }
          vec2 scr = (ax * g.x + ay * g.y) / vec2(uAsp, 1.);
          return vec3(scr * uLen * .007, shade);
        }

        /* ---- the ground ---- */
        vec2 ground(vec3 q){ return uAt + vec2(q.x, -q.z) / q.y * R; }    // km east, north of the middle of the picture
        float nearness(vec2 k){ return smoothstep(128., 112., max(abs(k.x), abs(k.y))); }
        float height(vec2 k, float lod){
          float w = nearness(k);
          float f = textureLod(uFarH, k / 1400. + .5, max(lod - 2.4, 0.)).r;
          float n = w > 0. ? textureLod(uHgt, k / 260. + .5, lod).r : 0.;
          return mix(f, n, w) * 4.6;
        }
        float alt(vec3 q){ return length(q) - R; }

        /* ---- the air ---- */
        vec2 depthTo(float h){ return vec2(HR * exp(-max(h, 0.) / HR), HM * exp(-max(h, 0.) / HM)); }
        vec3 sunThrough(float h, float up){ vec2 d = depthTo(h) / max(up + .06, .03); return exp(-(BR * d.x + vec3(BM * 1.1) * d.y)); }
        vec3 air(vec3 ro, vec3 rd, float far, out vec3 through){
          const int N = 14; vec2 od = vec2(0.); vec3 L = vec3(0.); float mu = dot(rd, SUN);
          float pr = 3. / (16. * PI) * (1. + mu * mu), pm = 3. / (8. * PI) * (1. - .58) * (1. + mu * mu) / (2. + .58) / pow(1. + .58 - 1.52 * mu, 1.5);
          float prev = 0.;
          for (int i = 0; i < N; i++) {
            float a = float(i + 1) / float(N), t = far * a * a, dt = t - prev; vec3 q = ro + rd * (prev + dt * .5); prev = t;
            float h = max(alt(q), 0.); vec2 den = vec2(exp(-h / HR), exp(-h / HM)) * dt;
            od += den * .5;
            vec3 T = exp(-(BR * od.x + vec3(BM * 1.1) * od.y));
            L += T * sunThrough(h, dot(normalize(q), SUN)) * (BR * den.x * (pr * 1.0 + .022) + BM * den.y * (pm + .02));
            od += den * .5;
          }
          through = exp(-(BR * od.x + vec3(BM * 1.1) * od.y));
          return L * 2.3;
        }
        void main(){
          vec3 w = waves(p);
          vec2 sp = p + w.xy;
          float camR = R + ALT;
          float th = acos(R / camR) + atan(uY / F);
          vec3 c0 = normalize(vec3(sp.x * uAsp, sp.y, -F));
          vec3 rd = vec3(c0.x, c0.y * cos(th) + c0.z * sin(th), c0.z * cos(th) - c0.y * sin(th));
          vec3 ro = vec3(0., camR, 0.);
          float b = dot(ro, rd), c2 = camR * camR;
          float qT = b * b - c2 + (R + TOP) * (R + TOP), qG = b * b - c2 + R * R;
          vec3 sunC = vec3(1., .955, .89) * 2.7;
          vec3 col = vec3(0.); float far = 0.; bool hit = false;
          float px = 2. * length(fwidth(p)) * .5 / F;               // angle of one pixel
          vec2 at = vec2(0.);
          if (qT > 0. && b < 0.) {
            float t0 = -b - sqrt(qT), t1 = qG > 0. ? -b - sqrt(qG) : min(-b + sqrt(qT), t0 + 520.);
            t1 = min(t1, t0 + 620.);
            float prevT = t0, prevD = 1., j = dith(gl_FragCoord.xy) * .0;
            for (int i = 1; i <= STEPS; i++) {
              float a = (float(i) + j) / float(STEPS), t = t0 + (t1 - t0) * mix(a, a * a, .45);
              vec3 q = ro + rd * t; vec2 k = ground(q);
              float lod = log2(max(t * px / .127, 1.)) + .5;
              float d = alt(q) - height(k, lod);
              if (d < 0. || i == STEPS && qG > 0.) {
                float lo = prevT, hi = t;
                for (int n = 0; n < 5; n++) { float m = (lo + hi) * .5; vec3 qm = ro + rd * m; if (alt(qm) - height(ground(qm), lod) < 0.) hi = m; else lo = m; }
                far = (lo + hi) * .5; hit = true; break;
              }
              prevT = t; prevD = d;
            }
          }
          if (hit) {
            vec3 q = ro + rd * far; vec2 k = ground(q); vec3 up = normalize(q);
            float nw = nearness(k), mu = max(dot(-rd, up), .03);
            // texture derivatives from the pixel's footprint on the ground
            vec3 ex = normalize(cross(rd, up)), fw = normalize(cross(up, ex));
            vec2 dx = vec2(ex.x, -ex.z) * far * px, dy = vec2(fw.x, -fw.z) * far * px / mu;
            vec4 hn = textureGrad(uHgt, k / 260. + .5, dx / 260., dy / 260.), hf = textureGrad(uFarH, k / 1400. + .5, dx / 1400., dy / 1400.);
            vec2 sl = (mix(hf.gb, hn.gb, nw) - .502) * 2.;
            vec3 day = textureGrad(uDay, k / 260. + .5, dx / 260., dy / 260.).rgb;
            vec3 dfar = textureGrad(uFar, k / 1400. + .5, dx / 1400., dy / 1400.).rgb;
            vec3 pic = mix(dfar, day, nw);
            // fine grain of the desert below the picture's resolution
            float grain = texture(uN, vec3(k * .9, .3)).r + texture(uN, vec3(k * 3.7, .7)).b - 1.;
            // washes, scrub and fan lines between a few hundred metres and a few kilometres
            float land = (texture(uN, vec3(k * .11, .15)).g - .5) + .7 * (texture(uN, vec3(k * .37 + .2, .55)).r - .5);
            float px60 = far * px * 60.;
            vec3 albedo = pow(pic, vec3(2.3)) * .36 * (1. + .42 * grain * smoothstep(60., 8., px60) + .38 * land * smoothstep(140., 20., px60));
            bool sea = height(k, 0.) < .004 && pic.b > pic.r * 1.15;
            albedo *= 1. + 1.1 * smoothstep(.60, .80, pic.b) * nw;          // the dry lake beds, pale salt and clay
            vec3 n = normalize(vec3(-sl.x * 2.6, 1., sl.y * 2.6));
            // hills throw shadows
            float sh = 1.; float h0 = height(k, 1.);
            for (int i = 1; i <= 8; i++) { float s = .09 * float(i * i); vec2 kk = k + vec2(SUN.x, -SUN.z) * s; float over = height(kk, 1.) - (h0 + s * SUN.y / length(SUN.xz)); sh = min(sh, 1. - smoothstep(0., .08, over)); }
            vec3 sl0 = sunThrough(h0, SUN.y);
            col = albedo * (sunC * 1.9 * sl0 * max(dot(n, SUN), 0.) * sh + vec3(.16, .28, .56) * (.62 + .38 * n.y)) / PI * 1.5;
            if (sea) { col = vec3(.006, .022, .05) + sunC * sl0 * pow(max(dot(reflect(rd, up), SUN), 0.), 90.) * .5; }
          }
          float reach = hit ? far : (b < 0. && qT > 0. ? -b + 400. : 520.);
          vec3 T; vec3 L = air(ro, rd, min(reach, 900.), T);
          if (hit) { L *= .55; T = pow(T, vec3(.62)); }     // the veil over the ground, thinned as a haze filter would
          col = col * T + L;
          // schlieren: air squeezed or thinned bends the light and shades what is behind, softly
          float z = clamp(w.z, -1.1, 1.5);
          col = max(col * (1. + z * .13) + vec3(.008, .012, .020) * z, 0.);
          o = vec4(col, 1.);
        }`,
    }));
    mesh.renderOrder = 2;
    return { mesh, u, load };
  }

  // The Bell X-1 (tools/films/bake-lab-x1.py). Its own length is 1, nose towards +x.
  function makeRocketPlane() {
    const g = new T.Group();
    const pu = { uN: { value: K.noiseBlock() } };
    const paint = K.mat({
      side: T.DoubleSide, uniforms: pu,
      vertexShader: "in vec4 aCol; in float aMat; out vec3 vN, vE, vP, vO, vS, vA; out vec4 vC; out float vM; void main(){ vP = position; vO = normal; vS = normalize(vec3(-.72, .31, .55) * mat3(modelMatrix)); vA = normalize(mat3(modelMatrix) * vec3(1., 0., 0.)); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vE = cameraPosition - w.xyz; vC = aCol; vM = aMat; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + `
        in vec3 vN, vE, vP, vO, vS, vA; in vec4 vC; in float vM; out vec4 o;
        /* shadows of the flat surfaces on the aircraft itself: the wing and tailplane (level) and the fin (upright) */
        float level(vec3 p, float y, float z0, float z1, float xl, float chord, float sweep){
          float t = (y - p.y) / (abs(vS.y) < 1e-3 ? 1e-3 : vS.y); if (t < .05) return 1.;
          vec3 q = p + vS * t; float az = abs(q.z), f = (az - z0) / (z1 - z0), le = xl - sweep * f, c = chord * (1. - .45 * f);
          return 1. - smoothstep(0., .06, min(min(az - z0, z1 - az), min(le - q.x, q.x - (le - c))));
        }
        float fin(vec3 p){
          float t = -p.z / (abs(vS.z) < 1e-3 ? 1e-3 : vS.z); if (t < .05) return 1.;
          vec3 q = p + vS * t; float f = (q.y - .45) / 1.8, le = -2.55 - 1.35 * f, c = 2. - 1.28 * f;
          return 1. - smoothstep(0., .06, min(min(f, 1. - f) * 1.8, min(le - q.x, q.x - (le - c))));
        }
        float seam(float v, float at){ float w = max(fwidth(v), .004); return 1. - smoothstep(.009, .009 + w * 1.2, abs(v - at)); }
        float every(float v, float step){ return seam(mod(v + step * .5, step) - step * .5, 0.); }
        float star(vec2 q, float r){ float a = atan(q.x, q.y), k = 1.2566371; a = abs(mod(a + k * .5, k) - k * .5); vec2 s = length(q) * vec2(cos(a), sin(a)); vec2 A = vec2(r, 0.), B = vec2(r * .382 * cos(k * .5), r * .382 * sin(k * .5)); return step(0., (B.x - A.x) * (s.y - A.y) - (B.y - A.y) * (s.x - A.x)); }
        vec3 sky(vec3 r){
          // what the paint mirrors: dark blue overhead, pale at the horizon, the sunlit desert below
          vec3 c = mix(vec3(.30, .46, .70), vec3(.012, .035, .12), smoothstep(0., .7, r.y));
          return mix(vec3(.20, .14, .085), c, smoothstep(-.12, .04, r.y));
        }
        void main(){
          vec3 E = normalize(vE), N = normalize(vN); if (dot(N, E) < 0.) N = -N;
          vec3 S = normalize(vec3(-.72, .31, .55)), H = normalize(S + E);
          int m = int(vM + .5); vec3 base = vC.rgb; float gloss = m == 1 ? .7 : .35, metal = m == 1 ? 1. : 0.;
          vec3 p = vP, on = normalize(vO);
          float rad = length(p.yz), ang = atan(p.z, p.y);               // round the body, 0 at the top
          bool body = abs(rad - length(vec2(p.y, p.z))) < .01 && rad < .72;
          if (m == 0) {
            float panel = 0.;
            if (body) {
              panel = max(every(p.x + .13, .62), max(every(ang, 1.0472) * .7, 0.));
              // the canopy: flush with the body, in two panes with a frame
              // a long teardrop that narrows with the nose
              float along = (p.x - 1.45) / 1.75, wide = .78 * sqrt(max(0., 1. - pow(along * 2. - 1., 2.))) * (1.12 - .45 * along);
              if (along > 0. && along < 1. && abs(ang) < wide) {
                float frame = max(max(seam(along, .50) * step(.006, wide), seam(along, .17)), max(seam(abs(ang), wide - .05), seam(ang, 0.)));
                if (frame < .5) { base = vec3(.012, .018, .026); gloss = 1.; metal = .5; }
                else base = vec3(.30, .32, .34);
              }
              panel = max(panel, seam(length(vec2(p.x - .75, (ang - 1.25) * .65)), .30));       // the side hatch
            } else if (abs(p.z) > .6 && abs(p.y) < .35) {
              // wings: spar, ribs, flap and aileron
              float az = abs(p.z), te = -1.0 - .0 * az;
              panel = max(seam(p.x + .10 * az, .28), max(every(az, .72) * .8, seam(p.x - .037 * az, -.52) * step(az, 3.9)));
              vec2 q = vec2(p.z - 2.95, p.x - .22);
              float d = length(q);
              float bar = step(abs(q.y), .13) * step(abs(q.x), .76);
              if (on.y > .3 && (p.z > 0.) && (d < .40 || bar > 0.)) {
                base = vec3(.012, .03, .16);
                if (bar > 0. && d > .40 && abs(q.x) < .71 && abs(q.y) < .085) base = abs(q.y) < .03 ? vec3(.45, .02, .015) : vec3(.72);
                if (star(vec2(q.y, -q.x), .36) > .5) base = vec3(.78);
              }
            } else {
              panel = max(every(p.y, .55), seam(p.x + 1.15 * max(p.y, 0.), -2.6));      // fin, tailplane, rudder line
            }
            base *= 1. - .42 * panel;
            // each skin panel its own shade, rivet rows, grime drawn out along the airflow, chips on the leading edges
            float tile = fract(sin(dot(floor(vec3((p.x + .13) / .62, ang * .955, p.z / .72)), vec3(12.9, 78.2, 37.7))) * 4375.8);
            float rivet = step(.6, fract(p.x * 14.)) * (body ? max(every(ang + .07, 1.0472), 0.) : every(p.z + .08, .72)) + step(.6, fract((body ? ang * rad : p.z) * 14.)) * every(p.x + .19, .62);
            float grime = texture(uN, vec3(p.x * .09, (body ? ang : p.z) * 1.6, p.y * 1.4)).g;
            base *= .9 + .2 * tile;
            base *= (1. - .14 * rivet) * (.95 + .09 * smoothstep(.2, .72, grime));
            base *= .9 + .2 * texture(uN, p * 1.7).b;
            // frost on the skin round the liquid oxygen tank, just behind the wing
            float frost = 0.;
            if (body) {
              float n1 = texture(uN, vec3(p.x * .5, ang * .5, .2)).r - .5, n2 = texture(uN, p * 2.4).b - .5;
              frost = smoothstep(-2.9, -2.0, p.x + n1 * .9 + n2 * .45) * (1. - smoothstep(-1.35, -.9, p.x + n1 * .45 + n2 * .35));
              base = mix(base, vec3(.60, .66, .74) * (.85 + .5 * n2), frost * .88);
              gloss *= 1. - .7 * frost;
            }
            // scorched by the rocket flame: dark streaks drawn forward from the tail
            float streak = texture(uN, vec3(p.x * .22, (body ? ang : p.y) * 2.2, .5)).r;
            float burn = smoothstep(-3.4, -4.6, p.x + (streak - .5) * (body ? 1.3 : .3));
            base = mix(base, mix(vec3(.11, .045, .018), vec3(.012, .009, .008), smoothstep(.4, 1., burn)), burn * .92);
            gloss *= 1. - .6 * burn;
          }
          if (m == 3) { gloss = .1; }
          float lit = 1.;
          if (m != 3) lit = min(min(level(p, -.06, .62, 4.26, .85, 1.85, .40), level(p, .72, .10, 1.73, -3.45, 1.05, .40)), abs(p.z) > .06 ? fin(p) : 1.);
          float nd = max(dot(N, S), 0.) * lit, nv = max(dot(N, E), 0.);
          float fres = mix(metal > .5 ? .5 : .06, 1., pow(1. - nv, 5.));
          float wear = .75 + .5 * texture(uN, p * .8).r;
          // blue light from the sky above, warm light thrown up by the desert, and little of either low on the sides
          // round the body the light goes from the lit shoulder down into a dark belly
          float belly = body ? mix(.2, 1., smoothstep(-.6, .65, on.y)) : 1.;
          vec3 amb = vec3(.13, .25, .58) * pow(max(N.y * .5 + .5, 0.), 2.) + vec3(.20, .11, .05) * pow(max(-N.y, 0.), 1.5);
          vec3 diff = base * (amb * vC.a * mix(.55, 1., belly) + vec3(1.2, 1.08, .9) * pow(nd, 1.8) * (.55 + .45 * vC.a) * belly);
          if (body) diff += base * (vec3(.05, .13, .42) * smoothstep(.2, .95, on.y) + vec3(.10, .05, .02) * smoothstep(-.7, -1., on.y)) * vC.a;
          vec3 c = diff * (1. - .6 * metal);
          c += sky(reflect(-E, N)) * (metal > .5 ? base * 2.2 + .1 : vec3(fres * 1.5)) * vC.a * (gloss + .25) * wear;
          c += vec3(1., .93, .82) * (pow(max(dot(N, H), 0.), 420.) * 5. + pow(max(dot(N, H), 0.), 48.) * .42) * gloss * wear * lit * step(0., dot(N, S));
          // the sun's line along the round body
          if (body && m != 3) {
            vec3 A = normalize(vA), Hp = normalize(H - A * dot(H, A));
            float line = pow(max(dot(N, Hp), 0.), 260.);
            c += vec3(1., .9, .74) * line * 1.25 * gloss * lit * step(0., dot(N, S)) * (1. - .6 * smoothstep(1.6, 3.6, p.x) - .6 * smoothstep(-1., -3., p.x));
          }
          o = vec4(c, 1.);
        }`,
    });
    const body = new T.Group();
    body.scale.setScalar(1 / 9.45);
    g.add(body);
    const ready = (async () => {
      const r = await window.SkyPacks.fetch("./assets/films/data/hd/lab-x1.bin");
      if (!r.ok) throw new Error("x1 " + r.status);
      let bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes[0] === 31 && bytes[1] === 139) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
      const buf = bytes.slice().buffer, len = new DataView(buf).getUint32(0, true), e = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)))[0];
      let o = 4 + len + e.off;
      const P0 = new Int16Array(buf, o, e.n * 4); o += e.n * 8;
      const N0 = new Int8Array(buf, o, e.n * 4); o += e.n * 4;
      const C0 = new Uint8Array(buf, o, e.n * 4); o += e.n * 4;
      const pos = new Float32Array(e.n * 3), nrm = new Float32Array(e.n * 3), col = new Float32Array(e.n * 4), mat = new Float32Array(e.n);
      for (let i = 0; i < e.n; i++) {
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P0[i * 4 + k] * e.scale; nrm[i * 3 + k] = N0[i * 4 + k] / 127; col[i * 4 + k] = (C0[i * 4 + k] / 255) ** 2; }
        col[i * 4 + 3] = C0[i * 4 + 3] / 255; mat[i] = N0[i * 4 + 3];
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(pos, 3));
      geo.setAttribute("normal", new T.BufferAttribute(nrm, 3));
      geo.setAttribute("aCol", new T.BufferAttribute(col, 4));
      geo.setAttribute("aMat", new T.BufferAttribute(mat, 1));
      geo.setIndex(new T.BufferAttribute(new Uint16Array(buf, o, e.ni).slice(), 1));
      const mesh = new T.Mesh(geo, paint);
      mesh.frustumCulled = false;
      body.add(mesh);
    })().catch((e) => console.warn(e.message));

    // four rocket chambers: each plume with its standing shock diamonds
    const fu = { uT: { value: 0 } };
    const jet = K.mat({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: fu,
      vertexShader: "out vec2 q; out vec3 vN, vE; void main(){ q = vec2(position.x, position.y); vN = normalMatrix * normal; vec4 c = modelViewMatrix * vec4(position, 1.); vE = -c.xyz; gl_Position = projectionMatrix * c; }",
      fragmentShader: `
        in vec2 q; in vec3 vN, vE; out vec4 o; uniform float uT;
        void main(){
          float x = -q.x;                                   // metres behind the nozzle
          float face = abs(dot(normalize(vN), normalize(vE)));
          float cell = x / .34 + .12 * sin(uT * 37. + x * 3.);
          float knot = pow(abs(cos(cell * 3.14159)), 14.) * exp(-x * .85);
          float body = exp(-x * 1.15) * (.55 + .45 * sin(x * 23. - uT * 61.) * sin(x * 9. - uT * 29.));
          vec3 c = vec3(1.0, .42, .20) * body * pow(face, 1.6) * .9 + vec3(.55, .65, 1.6) * exp(-x * 2.4) * pow(face, 3.) * 2.4 + vec3(1.7, 1.25, 1.5) * knot * pow(face, 4.) * 3.6;
          o = vec4(c * smoothstep(3.9, 2.2, x), 1.);
        }`,
    });
    const plume = [];
    for (let i = 0; i <= 40; i++) { const x = i / 40 * 3.9; plume.push(new T.Vector2(0.075 * (1 + x * 0.55) * (0.9 + 0.1 * Math.cos(x / 0.34 * 6.283)), x)); }
    const plumeGeo = new T.LatheGeometry(plume, 20);
    plumeGeo.rotateZ(Math.PI / 2);                             // the axis points back
    for (const [dy, dz] of [[0.115, 0], [-0.115, 0], [0, 0.115], [0, -0.115]]) {
      const m = new T.Mesh(plumeGeo, jet);
      m.position.set(-4.86, dy, dz);
      m.frustumCulled = false;
      body.add(m);
    }
    // the cloud that stands on the aircraft as it nears Mach 1: water condensing where the pressure has dropped
    const cu = { uA: { value: 0 }, uT: { value: 0 }, uN: pu.uN };
    const collar = new T.Group();
    for (const [x0, size] of [[0.02, 1], [-0.34, 0.58]]) for (let k = 0; k < 6; k++) {
      const w = (1 - k * 0.1) * size;
      const geo = new T.LatheGeometry([[0.075, 0.05], [0.16, -0.01], [0.245, -0.09], [0.31, -0.19]].map(([r, y]) => new T.Vector2(r * w, y * size)), 56);
      geo.rotateZ(-Math.PI / 2);
      const m = new T.Mesh(geo, K.mat({
        transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uA: cu.uA, uT: cu.uT, uN: cu.uN, uS: { value: size } },
        vertexShader: "out vec3 q, vN, vE; void main(){ q = position; vN = normalMatrix * normal; vec4 c = modelViewMatrix * vec4(position, 1.); vE = -c.xyz; gl_Position = projectionMatrix * c; }",
        fragmentShader: K.NOISE + `
          in vec3 q, vN, vE; out vec4 o; uniform float uA, uT, uS;
          void main(){
            float face = abs(dot(normalize(vN), normalize(vE)));
            float ang = atan(q.z, q.y), x = q.x / uS;
            float n = fbm(vec3(ang * .55, x * 5. + uT * 2.3, length(q.yz) * 7.));
            float a = uA * smoothstep(.05, -.02, x) * smoothstep(-.19, -.03, x) * smoothstep(.22, .8, n) * smoothstep(0., .35, face) * .30;
            o = vec4(vec3(.82, .86, .93), a);
          }`,
      }));
      m.position.x = x0;
      collar.add(m);
    }
    g.add(collar);
    return { g, flame: fu, collar: cu, ready };
  }

  // A tilted spiral galaxy drawn on one disc: warm bulge, blue arms, the ring of young stars and dust lanes.
  function makeGalaxy(gain) {
    const u = { uN: { value: K.noiseBlock() }, uG: { value: gain } };
    const tilt = new T.Group();
    const disc = new T.Mesh(new T.PlaneGeometry(2, 2), K.mat({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u,
      vertexShader: QUAD_VS,
      fragmentShader: `
        in vec2 vUv; out vec4 o; uniform float uG;
        vec2 hash(vec2 c){ return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
        float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash(i).x, hash(i + vec2(1., 0.)).x, f.x), mix(hash(i + vec2(0., 1.)).x, hash(i + 1.).x, f.x), f.y); }
        float soft(vec2 x){ const mat2 m = mat2(.8, .6, -.6, .8); return vn(x) * .57 + vn(m * x * 2.1) * .29 + vn(m * m * x * 4.3) * .14; }
        // one star, sometimes, in each cell of a grid; faded out when a cell is smaller than a few pixels
        float grain(vec2 p, float k, float keep){
          vec2 c = floor(p * k), f = fract(p * k) - .5, h = hash(c);
          float px = max(fwidth(p.x * k), fwidth(p.y * k));
          return smoothstep(max(.16, px), 0., length(f - (h - .5) * .6)) * step(keep, fract(h.x * 7.13 + h.y * 3.7)) * (.3 + fract(h.y * 11.3)) * clamp(1.4 - px * 1.6, 0., 1.);
        }
        float band(float ph, float w){ return exp(-pow(atan(sin(ph), cos(ph)) / w, 2.)); }
        void main(){
          vec2 p = (vUv - .5) * 2.; float r = length(p); if (r >= 1.) discard;
          float w = soft(p * 3.1) - .5, w2 = soft(p * 7. + 4.) - .5;
          float ph = 2. * atan(p.y, p.x) - 7.5 * log(r + .06) + w * 1.6;
          float arm = .5 + .5 * cos(ph); arm *= arm;
          float edge = smoothstep(1., .55, r);
          // unresolved starlight, smooth
          vec3 c = mix(vec3(.34, .28, .27), vec3(.24, .36, .66), smoothstep(.15, .62, r)) * exp(-r * 2.1) * (.6 + 1.05 * arm);
          float ring = exp(-pow((r - .57 - w * .09) / .075, 2.));
          c += vec3(.30, .48, .92) * ring * (.34 + .5 * soft(p * 13.));
          c += vec3(.30, .46, .86) * arm * smoothstep(.22, .45, r) * smoothstep(.95, .6, r) * (.14 + .42 * smoothstep(.45, .75, soft(p * 11. + 9.)));
          // dust: two continuous spiral lanes, a finer pair and a broken ring
          float inR = smoothstep(.07, .2, r) * smoothstep(.93, .55, r);
          float lane = band(ph + 1.7 + w2 * .9, .50) * inR;
          float thin = band(2. * ph + 2.6 + w2 * 2.2, .55) * inR * .5;
          float dring = exp(-pow((r - .41 - w * .10) / .028, 2.)) * (.55 + .45 * soft(p * 9. + 2.));
          float dust = clamp((lane * .85 + thin * .7 + dring * .75) * (.7 + .6 * soft(p * 19.)), 0., .9);
          c *= mix(vec3(1.), vec3(.20, .12, .085), dust);
          // warm bulge, only lightly crossed by the dust
          c += (vec3(1.25, .86, .46) * exp(-r * r * 60.) + vec3(.60, .39, .22) * exp(-r * 7.5)) * (1. - .45 * dust);
          // fine grain of bright stars
          float lit = exp(-r * 1.7) * (.35 + arm + ring) * (1. - .8 * dust);
          c *= .80 + .40 * soft(p * 34.);
          c += vec3(.78, .85, 1.) * (grain(p, 46., .60) + .7 * grain(p + .37, 83., .55)) * lit * 2.4;
          // a few pink star-forming regions on the ring and the arms
          vec2 hc = floor(p * 17.), hh = hash(hc + 31.);
          float spot = exp(-dot(fract(p * 17.) - .3 - .4 * hh, fract(p * 17.) - .3 - .4 * hh) * 26.);
          c += vec3(.95, .28, .42) * spot * step(.80, fract(hh.x * 9.7)) * clamp(ring + arm * smoothstep(.3, .5, r) * smoothstep(.85, .6, r), 0., 1.) * .75;
          o = vec4(c * edge * uG, edge);
        }`,
    }));
    tilt.add(disc);
    return { g: tilt, disc };
  }

  function buildFast(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.11, labels: [], fade: 1 };
    const st = {
      u: 0.62,
      mode: "cruise", // "cruise" | "proper"
      flying: false,
      logD: LOG_MIN,
      distLy: Math.pow(10, LOG_MIN),
      shipSec: 0,
      earthSec: 0,
      lastMach: 0,
      coneAlpha: 0,
      hold: false,  // a story chapter keeps the place while the speed effects run
      scene: "",    // "mach" | "nearc" | "andromeda": the story has its own picture
    };
    const release = () => { st.hold = false; st.scene = ""; };

    // Relativistic starfield & aberration backdrop (fades to pure void outside the galaxy)
    const skyU = { uInv: ctx.inv, uA: { value: null }, uB: { value: 0 }, uG: { value: 1 }, uT: { value: 0 }, uMilkyFade: { value: 1 }, uStarFade: { value: 1 }, uBoost: { value: 1 } };
    back.add(K.full(K.mat({
      depthTest: false, depthWrite: false, uniforms: skyU,
      vertexShader: "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); d = p.xyz / p.w; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `
        in vec3 d; out vec4 o;
        uniform sampler2D uA; uniform float uB, uG, uT, uMilkyFade, uStarFade, uBoost;
        vec3 sky(sampler2D s, vec3 q){ q = normalize(q); vec2 t = vec2(atan(q.z, q.x) * .15915494 + .5, asin(clamp(q.y, -1., 1.)) * .31830989 + .5); vec3 c = textureLod(s, t, 0.).rgb; return c * c * 1.3; }
        float h1(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        vec3 dots(vec3 n){
          vec3 s = vec3(0.); vec3 a = abs(n); vec2 q; float f;
          if (a.x > a.y && a.x > a.z) { q = n.yz / a.x; f = n.x > 0. ? 1. : 2.; }
          else if (a.y > a.z) { q = n.xz / a.y; f = n.y > 0. ? 3. : 4.; }
          else { q = n.xy / a.z; f = n.z > 0. ? 5. : 6.; }
          q *= 44.; vec2 c = floor(q);
          for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
            vec2 k = c + vec2(i, j); float r = h1(vec3(k, f)); if (r < .72) continue;
            vec2 o2 = k + vec2(h1(vec3(k, f + 7.)), h1(vec3(k, f + 13.)));
            float e = length(q - o2), b = pow(h1(vec3(k, f + 21.)), 8.) * 8. + .12;
            s += mix(vec3(1., .74, .48), vec3(.65, .82, 1.), h1(vec3(k, f + 31.))) * b * smoothstep(.09, .0, e / max(1., b * .32));
          }
          return s;
        }
        void main(){
          if (uMilkyFade <= 0.001 && uStarFade <= 0.001) {
            o = vec4(0.0, 0.0, 0.0, 1.0);
            return;
          }
          vec3 n = normalize(d);
          float c = -n.z;
          float b = clamp(uB, 0., 0.9999);
          float q = clamp((c - b) / max(1e-4, 1. - b * c), -1., 1.);
          float sn = sqrt(max(0., 1. - q * q));
          vec2 t = length(n.xy) > 1e-5 ? normalize(n.xy) : vec2(1., 0.);
          vec3 r = vec3(t * sn, -q);
          float D = 1. / max(1e-4, uG * (1. - b * c));
          vec3 s = sky(uA, vec3(r.z, r.y, r.x)) * (0.35 * uBoost * uMilkyFade) + dots(r) * (0.85 * (0.6 + 0.4 * uBoost) * uStarFade);
          float l = dot(s, vec3(.3, .55, .15)), x = log2(max(D, 1e-4));
          vec3 shift = mix(s, x > 0. ? l * vec3(.52, .80, 1.65) : l * vec3(1.65, .42, .12), clamp(abs(x) * 0.72, 0., 0.9));
          float vis = x > 0. ? min(pow(D, 1.05), 3.0) * exp(-max(x - 2.2, 0.) * 0.5) : pow(D, 2.8);
          o = vec4(shift * vis, 1.);
        }`,
    })));

    // Dynamic warp streaks around camera when flying fast
    const STREAK_N = ctx.low ? 90 : 180;
    const stPos = new Float32Array(STREAK_N * 6);
    const stSeeds = Array.from({ length: STREAK_N }, () => ({
      a: Math.random() * Math.PI * 2,
      r: 1.5 + Math.random() * 14,
      z: -Math.random() * 48,
      spd: 0.7 + Math.random() * 0.9,
    }));
    const stGeo = new T.BufferGeometry();
    stGeo.setAttribute("position", new T.BufferAttribute(stPos, 3));
    const stMat = K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uA: { value: 0 }, uBlue: { value: 0.6 } },
      vertexShader: "void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
      fragmentShader: "out vec4 o; uniform float uA, uBlue; void main(){ o = vec4(mix(vec3(1., .92, .75), vec3(.55, .85, 1.8), uBlue) * uA, uA); }",
    });
    const streaks = new T.LineSegments(stGeo, stMat);
    streaks.frustumCulled = false;
    front.add(streaks);

    // Prandtl-Glauert Mach 1 shock cone around the forward view
    const machU = { uN: { value: K.noiseBlock() }, uA: { value: 0 }, uT: { value: 0 } };
    const machCone = new T.Mesh(
      new T.ConeGeometry(4.2, 6.2, 48, 1, true),
      K.mat({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: machU,
        vertexShader: "out vec2 vUv; out float vEdge; void main(){ vUv = uv; vec4 q = modelViewMatrix * vec4(position, 1.); vEdge = 1. - abs(dot(normalize(normalMatrix * normal), normalize(q.xyz))); gl_Position = projectionMatrix * q; }",
        fragmentShader: K.NOISE + `
          in vec2 vUv; in float vEdge; out vec4 o;
          uniform float uA, uT;
          void main(){
            float n = fbm(vec3(vUv.x * 8.0, vUv.y * 5.0 + uT * 4.0, uT * 0.6));
            float lip = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
            vec3 c = mix(vec3(0.65, 0.85, 1.2), vec3(1.0, 1.0, 1.15), n);
            float a = uA * lip * (0.28 + 0.72 * vEdge) * (0.55 + 0.6 * n);
            o = vec4(c * a, a);
          }`,
      })
    );
    machCone.rotation.x = Math.PI / 2;
    machCone.position.set(0, 0, -4.5);
    front.add(machCone);

    // ---------- Layer 0: Photorealistic Earth & Moon ----------
    const earthGroup = new T.Group();
    const earth = FX.createEarthGlobe({ radius: 2.2, low: ctx.low, rim: 1.25, transparent: true });
    earth.setSun(new T.Vector3(-0.7, 0.35, 0.6));
    const moon = new T.Mesh(
      new T.SphereGeometry(0.6, 48, 32),
      K.mat({
        uniforms: { uP: { value: null }, uSun: { value: new T.Vector3(-0.7, 0.35, 0.6).normalize() } },
        vertexShader: "out vec2 vUv; out vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "in vec2 vUv; in vec3 vN; out vec4 o; uniform sampler2D uP; uniform vec3 uSun; void main(){ vec3 c = pow(texture(uP, vUv).rgb, vec3(2.2)); o = vec4(c * (max(dot(normalize(vN), uSun), 0.) * 2.1 + 0.03), 1.); }",
      })
    );
    moon.position.set(6.5, 1.6, -9.0);
    earthGroup.add(earth.group, moon);
    front.add(earthGroup);

    // ---------- Layer 1: Solar System (Sun + orbital rings + planets + Saturn rings) ----------
    const solarGroup = new T.Group();
    const solStar = new K.Star();
    solStar.set({ R: 1.15, K: 5772, gain: 3.4, glow: 1.15, spot: 0.5, dot: 0 });
    solarGroup.add(solStar.g);
    const planetSpecs = [
      [2.1, 0.14, 0xa89f96, 1.0],
      [2.9, 0.22, 0xe8d09e, 0.62],
      [3.9, 0.25, 0x4e9eff, 0.35],
      [5.0, 0.18, 0xd86e46, 0.19],
      [7.2, 0.56, 0xd8b48c, 0.08],
      [9.4, 0.48, 0xe8cf9c, 0.04, true],
      [11.4, 0.30, 0x7fd4e6, 0.02],
      [13.2, 0.29, 0x4e75e8, 0.015],
    ];
    const solarPlanets = [];
    planetSpecs.forEach(([r, sz, col, spd, hasRings], idx) => {
      const rp = [];
      for (let i = 0; i <= 64; i++) rp.push([Math.cos(i / 64 * Math.PI * 2) * r, 0, Math.sin(i / 64 * Math.PI * 2) * r]);
      const rib = new FX.Ribbon(66, { width: 0.0045, screenSpace: true, color: [0.42, 0.62, 0.95, 0.35] });
      rib.setPoints(rp, rp.length, true);
      solarGroup.add(rib.mesh);
      const pm = new T.Mesh(
        new T.SphereGeometry(sz, 24, 16),
        K.mat({
          uniforms: { uC: { value: new T.Color(col) } },
          vertexShader: "out vec3 vN, vP; void main(){ vN = normalize(normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
          fragmentShader: "in vec3 vN, vP; out vec4 o; uniform vec3 uC; void main(){ o = vec4(uC * (0.45 + 1.5 * max(dot(normalize(vN), normalize(-vP)), 0.)), 1.); }",
        })
      );
      if (hasRings) {
        const satRing = new T.Mesh(
          new T.RingGeometry(sz * 1.35, sz * 2.35, 48),
          K.mat({
            transparent: true, side: T.DoubleSide, depthWrite: false,
            uniforms: {},
            vertexShader: "out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
            fragmentShader: "in vec2 vUv; out vec4 o; void main(){ float r = length(vUv - 0.5) * 2.0; float band = 0.5 + 0.5 * sin(r * 38.0); o = vec4(vec3(0.88, 0.78, 0.58) * (0.55 + 0.45 * band), 0.72); }",
          })
        );
        satRing.rotation.x = Math.PI / 2.4;
        pm.add(satRing);
      }
      solarGroup.add(pm);
      solarPlanets.push({ r, spd, ang: idx * 1.15, mesh: pm, rib });
    });
    front.add(solarGroup);

    // ---------- Layer 2: Real Nearby Stars (SkyCosmicMap.NEARBY_STARS) ----------
    const nbData = { n: CM.NEARBY_STARS.length, pos: new Float32Array(CM.NEARBY_STARS.length * 3), col: new Float32Array(CM.NEARBY_STARS.length * 3), size: new Float32Array(CM.NEARBY_STARS.length) };
    const nbAnchors = [];
    CM.NEARBY_STARS.forEach((s, i) => {
      const v = CM.raDecToGalVec(s.ra, s.dec);
      nbData.pos[i * 3] = v[0] * s.ly;
      nbData.pos[i * 3 + 1] = v[1] * s.ly;
      nbData.pos[i * 3 + 2] = v[2] * s.ly;
      const spec = String(s.spec || "G")[0];
      const rgb = spec === "O" || spec === "B" ? [0.65, 0.82, 1.3] : spec === "A" || spec === "F" ? [1.1, 1.1, 1.15] : spec === "K" ? [1.3, 0.85, 0.48] : spec === "M" ? [1.35, 0.58, 0.35] : [1.2, 1.05, 0.75];
      nbData.col.set(rgb, i * 3);
      nbData.size[i] = s.catId ? 3.4 : 2.1;
      if (["Proxima", "Sirius", "Procyon", "Altair", "Barnard"].includes(s.id)) {
        nbAnchors.push({ name: L(s.vi, s.en), p: new T.Vector3(v[0] * s.ly, v[2] * s.ly, -v[1] * s.ly) });
      }
    });
    const nbCloud = makePointsCloud(nbData, { scale: 1.0, sizeK: 2.2 });
    front.add(nbCloud.pts);

    // ---------- Layer 3: Milky Way Galaxy (SkyCosmicMap.buildGalaxy) ----------
    const mwCloud = makePointsCloud(CM.buildGalaxy(ctx.low ? 6500 : 13500, 20240607), { scale: 1 / 50000, sizeK: 1.15 });
    front.add(mwCloud.pts);

    // ---------- Layer 4: Local Group (Milky Way + Andromeda M31 + M33) ----------
    const lgGroup = new T.Group();
    const m31 = makePointsCloud(CM.buildDisc(ctx.low ? 3200 : 6500, 31, 1.0, 2), { scale: 1.0, sizeK: 1.1 });
    m31.pts.position.set(1.6, 0.4, -3.2);
    m31.pts.rotation.set(0.55, 0.2, 0.4);
    const mwSmall = makePointsCloud(CM.buildGalaxy(ctx.low ? 2200 : 4200, 9), { scale: 1 / 65000, sizeK: 1.0 });
    mwSmall.pts.position.set(-0.9, -0.1, 0.6);
    const m33 = makePointsCloud(CM.buildDisc(900, 33, 0.48, 2), { scale: 1.0, sizeK: 1.0 });
    m33.pts.position.set(2.8, -0.25, -2.5);
    lgGroup.add(m31.pts, mwSmall.pts, m33.pts);
    front.add(lgGroup);

    // ---------- Layer 5: Laniakea Supercluster (velocity streamlines + Great Attractor + red Milky Way dot) ----------
    const laniGroup = new T.Group();
    const laniFlows = CM.buildLaniakeaFlows({
      count: ctx.low ? 170 : 320,
      outerCount: ctx.low ? 65 : 115,
      dots: ctx.low ? 2200 : 4600,
    });
    const LANI_SC = 1 / 1.05e8;
    const laniOff = laniFlows.centre;
    const toLaniVec = (v) => new T.Vector3(
      (v[0] - laniOff[0]) * LANI_SC,
      (v[2] - laniOff[2]) * LANI_SC,
      -(v[1] - laniOff[1]) * LANI_SC
    );
    const laniPosAttr = new Float32Array(laniFlows.lines.segs * 6);
    for (let i = 0; i < laniFlows.lines.segs * 2; i++) {
      const lx = laniFlows.lines.pos[i * 3] - laniOff[0];
      const ly = laniFlows.lines.pos[i * 3 + 1] - laniOff[1];
      const lz = laniFlows.lines.pos[i * 3 + 2] - laniOff[2];
      laniPosAttr[i * 3] = lx * LANI_SC;
      laniPosAttr[i * 3 + 1] = lz * LANI_SC;
      laniPosAttr[i * 3 + 2] = -ly * LANI_SC;
    }
    const laniLineGeo = new T.BufferGeometry();
    laniLineGeo.setAttribute("position", new T.BufferAttribute(laniPosAttr, 3));
    laniLineGeo.setAttribute("aCol", new T.BufferAttribute(laniFlows.lines.col, 3));
    laniLineGeo.setAttribute("aProg", new T.BufferAttribute(laniFlows.lines.prog, 1));
    laniLineGeo.setAttribute("aPhase", new T.BufferAttribute(laniFlows.lines.phase, 1));
    const laniLineU = { uAlpha: { value: 1 }, uT: { value: 0 } };
    const laniLines = new T.LineSegments(
      laniLineGeo,
      K.mat({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: laniLineU,
        vertexShader: `
          in vec3 aCol; in float aProg; in float aPhase;
          uniform float uT;
          out vec3 vC;
          void main(){
            float pulse = 0.80 + 0.34 * sin(aProg * 14.0 - uT * 2.1 + aPhase);
            vC = aCol * pulse * 1.32;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          }`,
        fragmentShader: "in vec3 vC; out vec4 o; uniform float uAlpha; void main(){ o = vec4(vC * uAlpha, clamp(0.72 * uAlpha, 0., 1.)); }",
      })
    );
    laniLines.frustumCulled = false;
    laniGroup.add(laniLines);

    // Velvety galaxy-knot tracer cloud along streamlines (pre-shifted into galactic frame for makePointsCloud)
    const laniDotPos = new Float32Array(laniFlows.dots.n * 3);
    for (let i = 0; i < laniFlows.dots.n; i++) {
      laniDotPos[i * 3] = (laniFlows.dots.pos[i * 3] - laniOff[0]) * LANI_SC;
      laniDotPos[i * 3 + 1] = (laniFlows.dots.pos[i * 3 + 1] - laniOff[1]) * LANI_SC;
      laniDotPos[i * 3 + 2] = (laniFlows.dots.pos[i * 3 + 2] - laniOff[2]) * LANI_SC;
    }
    const laniDots = makePointsCloud({ n: laniFlows.dots.n, pos: laniDotPos, col: laniFlows.dots.col, size: laniFlows.dots.size }, { scale: 1.0, sizeK: 1.05 });
    laniGroup.add(laniDots.pts);

    // Radiant Great Attractor (Norma) core dual-shell halo
    const gaPos = toLaniVec(laniFlows.attractor);
    const gaU = { uAlpha: { value: 1 }, uT: { value: 0 } };
    const gaCore = new T.Mesh(
      new T.SphereGeometry(0.18, 24, 16),
      K.mat({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: gaU,
        vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "out vec4 o; uniform float uAlpha, uT; void main(){ float p = 0.92 + 0.08 * sin(uT * 2.4); o = vec4(vec3(1.5, 1.18, 0.72) * p * uAlpha, uAlpha); }",
      })
    );
    const gaHalo = new T.Mesh(
      new T.SphereGeometry(0.95, 32, 24),
      K.mat({
        transparent: true, depthWrite: false, side: T.FrontSide, blending: T.AdditiveBlending, uniforms: gaU,
        vertexShader: "out vec3 vN, vE; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vE = -mv.xyz; gl_Position = projectionMatrix * mv; }",
        fragmentShader: "in vec3 vN, vE; out vec4 o; uniform float uAlpha, uT; void main(){ float d = max(dot(normalize(vN), normalize(vE)), 0.); float g = pow(d, 3.0) * (0.94 + 0.06 * sin(uT * 1.8)); o = vec4(vec3(1.35, 0.74, 0.24) * g * uAlpha, g * uAlpha); }",
      })
    );
    gaCore.position.copy(gaPos);
    gaHalo.position.copy(gaPos);
    laniGroup.add(gaCore, gaHalo);

    // Unmistakable pulsing crimson-red Milky Way outskirts beacon (enlarged for visibility)
    const mwPos = toLaniVec(laniFlows.milkyWay);
    const mwU = { uAlpha: { value: 1 }, uT: { value: 0 } };
    const mwCore = new T.Mesh(
      new T.SphereGeometry(0.085, 24, 16),
      K.mat({
        transparent: true, depthWrite: false, uniforms: mwU,
        vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "out vec4 o; uniform float uAlpha; void main(){ o = vec4(1.0, 0.12, 0.08, clamp(uAlpha, 0., 1.)); }",
      })
    );
    const mwHalo = new T.Mesh(
      new T.SphereGeometry(0.28, 24, 16),
      K.mat({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: mwU,
        vertexShader: "out vec3 vN, vE; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.); vE = -mv.xyz; gl_Position = projectionMatrix * mv; }",
        fragmentShader: "in vec3 vN, vE; out vec4 o; uniform float uAlpha, uT; void main(){ float d = max(dot(normalize(vN), normalize(vE)), 0.); float pulse = 0.82 + 0.28 * sin(uT * 3.2); float g = pow(d, 2.2) * pulse; o = vec4(vec3(1.7, 0.18, 0.12) * g * uAlpha, g * uAlpha); }",
      })
    );
    const mwRing = new T.Mesh(
      new T.RingGeometry(0.145, 0.182, 48),
      K.mat({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: mwU,
        vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "out vec4 o; uniform float uAlpha, uT; void main(){ float p = 0.62 + 0.38 * sin(uT * 3.2); o = vec4(vec3(1.4, 0.26, 0.18) * p * uAlpha, clamp(0.85 * p * uAlpha, 0., 1.)); }",
      })
    );
    mwCore.position.copy(mwPos);
    mwHalo.position.copy(mwPos);
    mwRing.position.copy(mwPos);
    for (const m of [mwCore, mwHalo, mwRing]) m.scale.setScalar(1.5);
    const dotU = { uS: { value: new T.Vector2() }, uAlpha: mwU.uAlpha };
    const mwDot = new T.Mesh(new T.PlaneGeometry(2, 2), K.mat({
      transparent: true, depthWrite: false, depthTest: false, uniforms: dotU,
      vertexShader: "out vec2 p; uniform vec2 uS; void main(){ p = position.xy; vec4 c = projectionMatrix * modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uS * c.w; gl_Position = c; }",
      fragmentShader: "in vec2 p; out vec4 o; uniform float uAlpha; void main(){ float r = length(p); vec3 c = mix(vec3(1., .03, .01), vec3(.05, 0., 0.), smoothstep(.45, .55, r)); o = vec4(c, smoothstep(1., .75, r) * clamp(uAlpha, 0., 1.)); }",
    }));
    mwDot.renderOrder = 30;
    mwDot.frustumCulled = false;
    mwDot.position.copy(mwPos);
    laniGroup.add(mwCore, mwHalo, mwRing, mwDot);

    const clAnchorById = {};
    CM.CLUSTERS.forEach((c) => {
      clAnchorById[c.id] = { name: L(c.vi, c.en), p: toLaniVec(CM.galToCart(c.l, c.b, c.dist)) };
    });
    const laniBannerLocal = new T.Vector3(0, 2.15, 0);
    front.add(laniGroup);

    // ---------- Layer 6: Cosmic Web + CMB Shell (45.7 Gly) + Particle Horizon (46.5 Gly) ----------
    const webGroup = new T.Group();
    const webCloud = makePointsCloud(CM.buildWeb(ctx.low ? 6500 : 13500, 777, 10.0), { scale: 1.0, sizeK: 1.15 });
    webGroup.add(webCloud.pts);
    const cmbU = { uN: { value: K.noiseBlock() }, uT: { value: 0 }, uA: { value: 0 } };
    const cmbShell = new T.Mesh(
      new T.SphereGeometry(9.8, 48, 32),
      K.mat({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: cmbU,
        vertexShader: "out vec3 vN, vE; out vec3 vP; void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: K.NOISE + `
          in vec3 vN, vE, vP; out vec4 o;
          uniform float uT, uA;
          void main(){
            float f = pow(1. - abs(dot(normalize(vN), normalize(vE))), 2.2);
            float pAmt = fbm(normalize(vP) * 3.4 + vec3(uT * 0.02, 0., 0.));
            vec3 c = mix(vec3(1.15, 0.25, 0.05), vec3(1.85, 0.92, 0.35), smoothstep(0.32, 0.72, pAmt));
            o = vec4(c * (0.28 + 1.35 * f) * uA, clamp((0.18 + 0.65 * f) * uA, 0., 1.));
          }`,
      })
    );
    const horU = { uA: { value: 0 } };
    const horizonShell = new T.Mesh(
      new T.SphereGeometry(10.35, 48, 32),
      K.mat({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: horU,
        vertexShader: "out vec3 vN, vE; out vec2 vUv; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: `
          in vec3 vN, vE; in vec2 vUv; out vec4 o;
          uniform float uA;
          void main(){
            float f = pow(1. - abs(dot(normalize(vN), normalize(vE))), 2.4);
            float g = smoothstep(0.05, 0.01, min(abs(fract(vUv.x * 24.) - 0.5), abs(fract(vUv.y * 12.) - 0.5)));
            vec3 c = vec3(0.42, 0.88, 1.65) * (0.2 + 1.2 * f + 0.45 * g) * uA;
            o = vec4(c, clamp((0.15 + 0.55 * f + 0.25 * g) * uA, 0., 1.));
          }`,
      })
    );
    webGroup.add(cmbShell, horizonShell);
    front.add(webGroup);

    const limb = makeDayLimb();
    back.add(limb.mesh);
    const plane = makeRocketPlane(), machShot = new T.Group();
    machShot.add(plane.g);
    plane.g.rotation.set(0.30, -0.42, 0.06);
    const nose = new T.Vector3(), tail = new T.Vector3();
    const andro = makeGalaxy(1.0), home = makeGalaxy(1.5), deepStars = K.stars(ctx.low ? 1400 : 2600, 57);
    andro.g.rotation.set(-1.12, 0, 0.6, "ZXY");
    home.g.rotation.set(-0.8, 0.3, -0.4, "ZXY");
    front.add(machShot, andro.g, home.g);
    back.add(deepStars);
    let collarK = 0, told = 0;
    const lblAndro = new T.Vector3(), lblHome = new T.Vector3(), camAt = new T.Vector3(), camX = new T.Vector3(), camY = new T.Vector3(), camZ = new T.Vector3();

    // Puts an object in front of the camera, in screen pixels from the middle of the free part of the screen.
    function place(obj, cam, x, y, size) {
      const depth = 10, unit = 2 * depth * Math.tan(cam.fov * Math.PI / 360) / innerHeight;
      cam.matrixWorld.extractBasis(camX, camY, camZ);
      camAt.setFromMatrixPosition(cam.matrixWorld);
      obj.position.copy(camAt).addScaledVector(camZ, -depth).addScaledVector(camX, x * unit).addScaledVector(camY, y * unit);
      obj.scale.setScalar(size * unit);
    }

    function stage(dt, t, cam) {
      const scene = st.scene, w = innerWidth, free = Math.max(160, innerHeight - 2 * (ctx.viewShift || 0));
      machShot.visible = limb.mesh.visible = scene === "mach";
      andro.g.visible = home.g.visible = deepStars.visible = scene === "andromeda";
      if (scene === "mach") {
        limb.load();
        const mach = P.speedFromControl(st.u).mach, size = Math.min(w * 0.5, free * 0.55);
        place(machShot, cam, w * 0.1, Math.sin(t * 1.3) * 2 + free * 0.04, size);
        // where the nose and the tail are on the screen, for the waves that bend the view behind them
        machShot.updateMatrixWorld(true);
        nose.set(0.5, 0, 0).applyMatrix4(plane.g.matrixWorld).project(cam);
        tail.set(-0.5, 0, 0).applyMatrix4(plane.g.matrixWorld).project(cam);
        limb.u.uNose.value.set(nose.x, nose.y);
        limb.u.uAxis.value.set(nose.x - tail.x, nose.y - tail.y);
        limb.u.uLen.value = 2 * size / innerHeight;
        limb.u.uM.value = mach;
        limb.u.uPh.value = (t * 0.55) % 1;
        limb.u.uAt.value.set(Math.abs(((t * 0.3 + 12) % 40) - 20) - 6, -86);
        plane.flame.uT.value = t;
        plane.collar.uT.value = t;
        collarK = Math.max(0, collarK - dt / 7);
        plane.collar.uA.value = Math.exp(-(((mach - 1) / 0.045) ** 2));
        // the horizon sits a little under the plane
        limb.u.uY.value = (2 * (ctx.viewShift || 0)) / innerHeight - (free * 0.34) / innerHeight;
        limb.u.uAsp.value = w / innerHeight;
        limb.u.uT.value = t;
      } else if (scene === "andromeda") {
        const wide = w > innerHeight;
        const size = Math.min(w * 0.94, free * (wide ? 1.2 : 1.5)) / 2;
        place(andro.g, cam, w * 0.04, free * (wide ? 0.05 : -0.01), size);
        andro.disc.rotation.z = 0.4 + t * 0.012;
        place(home.g, cam, -Math.min(w * 0.3, size * 1.05), -free * (wide ? 0.2 : 0.27), size * 0.2);
        home.disc.rotation.z = -t * 0.02;
        lblAndro.copy(andro.g.position).addScaledVector(camY, andro.g.scale.x * 0.62);
        lblHome.copy(home.g.position);
        S.labels.push([lblAndro, 0, L("Andromeda (M31)", "Andromeda (M31)")]);
        S.labels.push([lblHome, -home.g.scale.x * 1.6, L("Dải Ngân Hà", "Milky Way")]);
      }
    }

    const moonLoad = new T.TextureLoader().loadAsync("./assets/planets/moon_2k.jpg").then((t) => {
      moon.material.uniforms.uP.value = t;
    }).catch(() => {});
    S.ready = Promise.all([milk().then((t) => { skyU.uA.value = t; }), earth.ready, moonLoad, plane.ready]);

    function fmtSpeed(sp, n) {
      if (sp.v <= 0) return ctx.lang() === "vi" ? "0 km/h (Đứng yên)" : "0 km/h (Rest)";
      if (sp.v < 1000) return `Mach ${n(sp.mach, 2)} · ${n(sp.v * 3.6, 0)} km/h`;
      if (sp.beta < 0.01) return `Mach ${n(sp.mach, 1)} · ${n(sp.v / 1000, 1)} km/s`;
      const k = sp.beta > 0.99 ? Math.min(9, Math.ceil(-Math.log10(1 - sp.beta)) + 1) : 2;
      return n(Math.floor(sp.beta * 10 ** k) / 10 ** k, k) + " c";
    }

    function fmtDist(ly, n) {
      const vi = ctx.lang() === "vi";
      if (ly < 1e-4) {
        const km = ly * P.LY / 1000;
        return n(km, km < 1000 ? 0 : 0) + " km";
      }
      if (ly < 0.05) {
        return n(ly * P.LY / P.AU, 2) + " AU";
      }
      if (ly < 1e6) return n(ly, ly < 100 ? 2 : 0) + (vi ? " năm ánh sáng" : " ly");
      if (ly < 1e9) return n(ly / 1e6, 2) + (vi ? " triệu ly" : " Mly");
      return n(ly / 1e9, 2) + (vi ? " tỷ ly" : " Gly");
    }

    function fmtTime(sec, n) {
      const vi = ctx.lang() === "vi";
      if (sec < 60) return n(sec, 1) + (vi ? " giây" : " s");
      if (sec < 3600) return n(sec / 60, 1) + (vi ? " phút" : " min");
      if (sec < 86400) return n(sec / 3600, 1) + (vi ? " giờ" : " h");
      const yr = sec / P.YEAR;
      if (yr < 1) return n(sec / 86400, 1) + (vi ? " ngày" : " days");
      if (yr < 1e6) return n(yr, yr < 100 ? 1 : 0) + (vi ? " năm" : " yr");
      if (yr < 1e9) return n(yr / 1e6, 2) + (vi ? " triệu năm" : " Myr");
      return n(yr / 1e9, 2) + (vi ? " tỷ năm" : " Gyr");
    }

    function jumpTo(ly) {
      st.distLy = Math.max(Math.pow(10, LOG_MIN), Math.min(P.HORIZON_LY, ly));
      st.logD = Math.log10(st.distLy);
      ctx.refresh();
    }

    function depart() {
      if (st.u < 0.01) st.u = 0.62;
      if (st.distLy >= P.HORIZON_LY * 0.96) {
        st.logD = LOG_MIN;
        st.distLy = Math.pow(10, LOG_MIN);
        st.shipSec = 0; st.earthSec = 0;
      }
      release();
      st.flying = true;
      ctx.sound.whoosh();
      ctx.refresh();
    }

    S.controls = () => [
      {
        type: "seg", label: L("Chế độ đồng hồ", "Flight mode"),
        get: () => st.mode,
        set: (v) => { release(); st.mode = v; },
        options: [["cruise", L("Tua khám phá", "Scale cruise")], ["proper", L("Giờ tàu thực (Δτ)", "Ship proper time")]],
      },
      {
        type: "seg", label: L("Chọn tốc độ nhanh", "Speed presets"),
        get: () => "",
        set: (k) => {
          release();
          const hit = SPEED_PRESETS.find((p) => p[0] === k);
          if (hit) { st.u = hit[1]; if (hit[1] > 0) st.flying = true; }
        },
        options: SPEED_PRESETS.map(([k, , lbl]) => [k, lbl]),
      },
      {
        type: "range", label: L("Vận tốc (0 → Mach 1 → sát c)", "Velocity (0 → Mach 1 → c)"),
        min: 0, max: 1, step: 0.002,
        get: () => st.u,
        set: (v) => { release(); st.u = v; },
        fmt: (v, n) => fmtSpeed(P.speedFromControl(v), n),
      },
      {
        type: "seg", label: L("Nhảy tới mốc vũ trụ", "Jump to scale"),
        get: () => "",
        set: (k) => { if (JUMP_LY[k] != null) { release(); jumpTo(JUMP_LY[k]); } },
        options: [
          ["earth", L("Trái Đất", "Earth")],
          ["solar", L("Hệ Mặt Trời", "Solar")],
          ["proxima", L("Proxima", "Proxima")],
          ["galaxy", L("Ngân Hà", "Milky Way")],
          ["andromeda", L("Andromeda", "M31")],
          ["lani", L("Laniakea", "Laniakea")],
          ["horizon", L("46,5 tỷ ly", "46.5 Gly")],
        ],
      },
      {
        type: "btn", main: true,
        label: st.flying ? L("Bay lại", "Fly again") : L("Khởi hành", "Depart"),
        act: depart,
      },
      {
        type: "btn", label: st.flying ? L("Dừng", "Pause") : L("Tiếp tục", "Resume"),
        act: () => { release(); st.flying = !st.flying; },
      },
      ctx.storyButton("fast"),
    ];

    S.read = (n) => {
      const sp = P.speedFromControl(st.u);
      const ms = P.cosmicMilestone(st.distLy);
      const regimeName = {
        rest: L("Đứng yên", "At rest"),
        subsonic: L("Dưới âm thanh", "Subsonic"),
        supersonic: L("Siêu thanh (Mach 1+)", "Supersonic (Mach 1+)"),
        hypersonic: L("Cực siêu thanh", "Hypersonic"),
        orbital: L("Tốc độ quỹ đạo / thoát", "Orbital / escape"),
        interplanetary: L("Liên hành tinh", "Interplanetary"),
        relativistic: L("Tương đối tính", "Relativistic"),
        ultrarelativistic: L("Siêu tương đối tính", "Ultra-relativistic"),
      }[sp.regime];
      const why = ms.id === "lani"
        ? L(
          "Laniakea: lưu vực dòng vận tốc rộng ~520 triệu năm ánh sáng, chứa ~100.000 thiên hà lớn (~10¹⁷ M☉). Sợi vàng cam là dòng chảy đổ về Vật Hút Lớn (Norma), sợi xanh là lưu vực lân cận; chấm đỏ là vị trí Dải Ngân Hà ở vùng rìa.",
          "Laniakea: a ~520 Mly velocity basin holding ~100,000 large galaxies (~10¹⁷ M☉). Golden streams trace flows converging on the Great Attractor (Norma), outer blue streams trace neighboring basins, and the red dot marks the Milky Way on the outskirts."
        )
        : ms.id === "horizon"
          ? L(
            "Bên ngoài chân trời hạt ~46,5 tỷ năm ánh sáng, ánh sáng chưa kịp tới Trái Đất kể từ Vụ Nổ Lớn nên vùng ngoài được vẽ là khoảng không đen tuyệt đối — không có Dải Ngân Hà hay nền sao tiền cảnh. Vũ trụ giãn nở tăng tốc khiến chân trời sự kiện chỉ ~16,5 tỷ ly.",
            "Beyond the ~46.5 Gly particle horizon, light has not had time to reach Earth since the Big Bang, so the exterior is rendered as pure black cosmic void with no Milky Way or foreground star backdrop. Dark energy limits our cosmic event horizon to ~16.5 Gly."
          )
          : L(
            "Khi vượt Mach 1 có sóng nén âm thanh; gần c có co độ dài Lorentz γ và dịch xanh Doppler. Vũ trụ giãn nở tăng tốc khiến chân trời sự kiện chỉ ~16,5 tỷ ly.",
            "Crossing Mach 1 creates a sonic shock cone; near c relativistic aberration & Lorentz γ take over. Dark energy limits our cosmic event horizon to ~16.5 Gly."
          );
      return {
        big: L(`${fmtDist(st.distLy, n)} · ${ms.vi}`, `${fmtDist(st.distLy, n)} · ${ms.en}`),
        why,
        lines: [
          [L("Vận tốc / Chế độ", "Velocity / Regime"), fmtSpeed(sp, n)],
          [L("Trạng thái", "Phase"), ctx.say(regimeName)],
          ["γ = cosh(η)", sp.gamma < 1000 ? n(sp.gamma, 2) : sp.gamma.toExponential(2)],
          [L("Trên tàu (Δτ)", "Ship time (Δτ)"), fmtTime(st.shipSec, n)],
          [L("Ở Trái Đất (Δt)", "Earth time (Δt)"), fmtTime(st.earthSec, n)],
          [L("Khoảng cách co (d/γ)", "Contracted (d/γ)"), fmtDist(st.distLy / Math.max(1, sp.gamma), n)],
        ],
      };
    };

    S.onChapter = (ch) => {
      if (!ch) return;
      release();
      st.hold = true;
      told = 0;
      if (ch.do === "mach") {
        jumpTo(Math.pow(10, LOG_MIN));
        st.scene = "mach"; st.u = controlFor("mach", 0.8); st.lastMach = 0.8; st.flying = true; collarK = 0;
      } else if (ch.do === "nearc") {
        jumpTo(100); // a hundred light-years: still well inside the galaxy
        st.scene = "nearc"; st.u = controlFor("beta", 0.9); st.flying = true;
      } else if (ch.do === "andromeda") { jumpTo(JUMP_LY.andromeda); st.scene = "andromeda"; st.flying = false; }
      else if (ch.do === "lani") { jumpTo(JUMP_LY.lani); st.flying = false; }
      else if (ch.do === "horizon") { jumpTo(JUMP_LY.horizon); st.flying = false; }
      ctx.refresh();
    };

    const lblHor = new T.Vector3(0, 4.2, -9.2);
    const lblCmb = new T.Vector3(-4.5, -3.5, -8.5);
    const lblEarth = new T.Vector3(0, 2.75, 0);

    S.frame = (dt, t, view, cam) => {
      const nar = ctx.narration && ctx.narration.state;
      if (st.hold && !(nar && nar.active && nar.scriptId === "fast")) release(); // the story is over
      const target = st.scene && nar ? storySpeed(st.scene, nar.line, nar.lines) : null;
      if (target != null && st.flying) {
        const key = st.scene === "mach" ? "mach" : "beta";
        const now = P.speedFromControl(st.u)[key];
        st.u = controlFor(key, FX.damp(now, target, 0.7, dt));
        if (t - told > 0.3) { told = t; ctx.refresh(true); }
      }
      const sp = P.speedFromControl(st.u);
      // Fire sonic boom burst & Prandtl-Glauert cone when crossing Mach 1 upward!
      if (st.lastMach < 1.0 && sp.mach >= 1.0) {
        st.coneAlpha = 1.0;
        collarK = 1;
        if (ctx.narration) ctx.narration.sonicBoom();
      }
      st.lastMach = sp.mach;
      const targetCone = !st.scene && sp.mach >= 0.96 && sp.mach <= 5.5 && st.distLy < 1e-6 ? 0.85 : 0;
      st.coneAlpha = FX.damp(st.coneAlpha, targetCone, targetCone > st.coneAlpha ? 8 : 3.2, dt);
      machU.uA.value = st.coneAlpha;
      machU.uT.value = t;
      machCone.visible = !st.scene && st.coneAlpha > 0.01;

      if (advanceFlight(st, dt, sp)) ctx.refresh();

      const logD = st.logD;
      const bw = backdropWeights(logD);
      const wLaniPre = layerWeight(logD, 7.0, 7.8, 9.0, 9.8);
      const effB = (st.flying && wLaniPre < 0.3) ? Math.min(0.9995, sp.beta) : Math.min(0.9995, sp.beta) * (st.flying ? 0.25 : 0.08);
      const effG = 1 / Math.sqrt(Math.max(1e-8, 1 - effB * effB));
      skyU.uB.value = effB;
      skyU.uG.value = Math.min(1e4, effG);
      skyU.uT.value = t;
      const dark = st.scene === "mach" || st.scene === "andromeda";
      skyU.uMilkyFade.value = dark ? 0 : bw.milky;
      skyU.uStarFade.value = dark ? 0 : bw.stars;
      skyU.uBoost.value = st.scene === "nearc" ? 2.6 : 1;
      S.bloom = 0.035 + 0.075 * (1 - smoothstep(8.0, 9.6, logD));

      // Dynamic warp streaks fade out outside the galaxy and stop at the particle horizon
      const atHorizon = st.distLy >= HORIZON_LY * 0.998;
      const streakAmt = (st.flying && !atHorizon && !dark) ? K.clamp((st.u - 0.08) * 1.4, 0, 0.85) * bw.stars : 0;
      stMat.uniforms.uA.value = streakAmt;
      stMat.uniforms.uBlue.value = K.clamp((sp.beta - 0.1) * 1.5, 0, 1);
      streaks.visible = streakAmt > 0.02;
      if (streaks.visible) {
        const flow = (6 + st.u * 68) * dt;
        const len = 0.6 + st.u * 4.2;
        for (let i = 0; i < STREAK_N; i++) {
          const s = stSeeds[i];
          s.z += flow * s.spd;
          if (s.z > 2) s.z = -44 - Math.random() * 6;
          const x = Math.cos(s.a) * s.r, y = Math.sin(s.a) * s.r;
          stPos[i * 6] = x; stPos[i * 6 + 1] = y; stPos[i * 6 + 2] = s.z;
          stPos[i * 6 + 3] = x; stPos[i * 6 + 4] = y; stPos[i * 6 + 5] = s.z - len * s.spd;
        }
        stGeo.attributes.position.needsUpdate = true;
      }

      // Cross-fade all 7 cosmic scale layers smoothly around logD
      const px = (cam.__h || 720) * 0.015;
      S.labels = [];

      const wEarth = layerWeight(logD, -12, -10.5, -7.2, -5.0);
      earthGroup.visible = wEarth > 0.01;
      if (earthGroup.visible) {
        const sc = Math.pow(10, K.clamp((-9.4 - logD) * 0.8, -1.6, 0.65));
        earthGroup.scale.setScalar(sc);
        earthGroup.position.set(0, -0.3 * sc, -4.5 * sc - 2.0);
        earth.group.rotation.y = 3.5 + t * 0.08;
        earth.update(t);
        earth.setAlpha(wEarth);
        if (wEarth > 0.45) S.labels.push([earthGroup.position.clone().add(lblEarth.clone().multiplyScalar(sc)), 0.1, L("Trái Đất", "Earth")]);
      }

      const wSol = layerWeight(logD, -6.2, -4.2, -2.5, -0.9);
      solarGroup.visible = wSol > 0.01;
      if (solarGroup.visible) {
        const sc = Math.pow(10, K.clamp((-3.3 - logD) * 0.72, -1.1, 0.75));
        solarGroup.scale.setScalar(sc);
        solarGroup.position.set(0, -0.5, -3.5);
        solStar.set({ t, gain: 3.1 * wSol, glow: 1.0 * wSol });
        solarPlanets.forEach((p) => {
          p.ang += dt * p.spd;
          p.mesh.position.set(Math.cos(p.ang) * p.r, 0, Math.sin(p.ang) * p.r);
          p.rib.update(t, cam);
        });
      }

      const wNb = layerWeight(logD, -1.3, 0.2, 2.0, 3.2);
      nbCloud.pts.visible = wNb > 0.01;
      if (nbCloud.pts.visible) {
        const sc = Math.pow(10, K.clamp((1.0 - logD) * 0.72, -1.2, 1.0));
        nbCloud.pts.scale.setScalar(sc);
        nbCloud.pts.position.set(0, 0, -2.0);
        nbCloud.u.uAlpha.value = wNb;
        nbCloud.u.uPx.value = px;
        nbCloud.u.uShift.value = sp.beta * 0.8;
        if (wNb > 0.45) {
          for (let i = 0; i < Math.min(3, nbAnchors.length); i++) {
            const wp = nbAnchors[i].p.clone().multiplyScalar(sc).add(nbCloud.pts.position);
            S.labels.push([wp, 0.25, nbAnchors[i].name]);
          }
        }
      }

      const wMw = layerWeight(logD, 2.4, 3.7, 5.2, 6.2);
      mwCloud.pts.visible = wMw > 0.01;
      if (mwCloud.pts.visible) {
        const sc = Math.pow(10, K.clamp((4.6 - logD) * 0.85, -1.0, 1.15)) * 7.5;
        mwCloud.pts.scale.setScalar(sc);
        mwCloud.pts.rotation.set(0.55, t * 0.04, 0.15);
        mwCloud.u.uAlpha.value = wMw;
        mwCloud.u.uPx.value = px;
        mwCloud.u.uShift.value = sp.beta * 0.5;
      }

      const wLg = layerWeight(logD, 5.2, 6.0, 7.1, 8.0);
      lgGroup.visible = wLg > 0.01;
      if (lgGroup.visible) {
        const sc = Math.pow(10, K.clamp((6.4 - logD) * 0.75, -0.9, 0.75)) * 1.9;
        lgGroup.scale.setScalar(sc);
        lgGroup.rotation.y = t * 0.05;
        m31.u.uAlpha.value = mwSmall.u.uAlpha.value = m33.u.uAlpha.value = wLg;
        m31.u.uPx.value = mwSmall.u.uPx.value = m33.u.uPx.value = px;
      }

      const wLani = wLaniPre;
      laniGroup.visible = wLani > 0.01;
      if (laniGroup.visible) {
        const sc = Math.pow(10, K.clamp((8.34 - logD) * 0.75, -0.85, 0.75)) * 1.38;
        laniGroup.scale.setScalar(sc);
        laniGroup.rotation.set(0.24, 0.85 + t * 0.028, -0.06);
        laniGroup.updateMatrixWorld(true);
        laniLineU.uAlpha.value = wLani;
        laniLineU.uT.value = t;
        laniDots.u.uAlpha.value = wLani * 0.88;
        laniDots.u.uPx.value = px;
        gaU.uAlpha.value = wLani;
        gaU.uT.value = t;
        mwU.uAlpha.value = wLani;
        mwU.uT.value = t;
        mwRing.lookAt(cam.position);
        dotU.uS.value.set(22 / innerWidth, 22 / innerHeight);
        if (wLani > 0.45) {
          const mwWorld = mwPos.clone().applyMatrix4(laniGroup.matrixWorld);
          const gaWorld = gaPos.clone().applyMatrix4(laniGroup.matrixWorld);
          const virgo = clAnchorById.Virgo;
          const bannerWorld = laniBannerLocal.clone().applyMatrix4(laniGroup.matrixWorld);
          S.labels.push([mwWorld, -2.1, L("Dải Ngân Hà (vùng rìa)", "Milky Way (outskirts)")]);
          S.labels.push([gaWorld, 0.35, L("Vật Hút Lớn (Norma)", "Great Attractor (Norma)")]);
          if (virgo) S.labels.push([virgo.p.clone().applyMatrix4(laniGroup.matrixWorld), 0.25, virgo.name]);
          S.labels.push([bannerWorld, 0.15, L("Laniakea (~100.000 thiên hà · ~520 triệu ly)", "Laniakea (~100,000 galaxies · ~520 Mly)")]);
        }
      }

      const wWeb = layerWeight(logD, 8.7, 9.5, 11.2, 12.0);
      webGroup.visible = wWeb > 0.01;
      if (webGroup.visible) {
        const sc = Math.pow(10, K.clamp((10.55 - logD) * 0.85, -0.2, 1.3));
        webGroup.scale.setScalar(sc);
        webGroup.rotation.y = t * 0.02;
        webCloud.u.uAlpha.value = wWeb;
        webCloud.u.uPx.value = px;
        cmbU.uT.value = t; cmbU.uA.value = wWeb * 0.55;
        horU.uA.value = wWeb * 0.72;
        if (logD > 9.8) {
          S.labels.push([lblHor, 0.2, L("Chân trời hạt · 46,5 tỷ ly", "Particle horizon · 46.5 Gly")]);
          S.labels.push([lblCmb, 0.2, L("Bức xạ nền CMB · 45,7 tỷ ly", "CMB shell · 45.7 Gly")]);
        }
      }

      if (st.scene) {
        for (const layer of [earthGroup, solarGroup, nbCloud.pts, mwCloud.pts, lgGroup, laniGroup, webGroup]) layer.visible = false;
        S.labels = [];
        S.bloom = st.scene === "nearc" ? 0.1 : 0.045;
      }

      view({ at: [0, 0, 0], dist: 14.5, yaw: 0.12 * Math.sin(t * 0.12), pitch: 0.14, fov: 62, min: 4, max: 32 });
      stage(dt, t, cam);
    };

    S.state = st;
    return S;
  }

  const exp = {
    id: "fast",
    kind: "mod",
    icon: "M12 12L3 5M12 12l9-7M12 12L3 19M12 12l9 7M12 12V4M12 12v8",
    name: L("Gần tốc độ ánh sáng", "Near the speed of light"),
    build: buildFast,
    backdropWeights,
    advanceFlight,
    controlFor,
    storySpeed,
  };
  if (typeof window !== "undefined") window.LabCosmosFlight = exp;
  if (typeof module !== "undefined" && module.exports) module.exports = exp;
})();
