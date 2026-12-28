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
    };

    // Relativistic starfield & aberration backdrop (fades to pure void outside the galaxy)
    const skyU = { uInv: ctx.inv, uA: { value: null }, uB: { value: 0 }, uG: { value: 1 }, uT: { value: 0 }, uMilkyFade: { value: 1 }, uStarFade: { value: 1 } };
    back.add(K.full(K.mat({
      depthTest: false, depthWrite: false, uniforms: skyU,
      vertexShader: "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); d = p.xyz / p.w; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `
        in vec3 d; out vec4 o;
        uniform sampler2D uA; uniform float uB, uG, uT, uMilkyFade, uStarFade;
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
          vec3 s = sky(uA, vec3(r.z, r.y, r.x)) * (0.35 * uMilkyFade) + dots(r) * (0.85 * uStarFade);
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
    laniGroup.add(mwCore, mwHalo, mwRing);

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

    const moonLoad = new T.TextureLoader().loadAsync("./assets/planets/moon_2k.jpg").then((t) => {
      moon.material.uniforms.uP.value = t;
    }).catch(() => {});
    S.ready = Promise.all([milk().then((t) => { skyU.uA.value = t; }), earth.ready, moonLoad]);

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
      st.flying = true;
      ctx.sound.whoosh();
      ctx.refresh();
    }

    S.controls = () => [
      {
        type: "seg", label: L("Chế độ đồng hồ", "Flight mode"),
        get: () => st.mode,
        set: (v) => { st.mode = v; },
        options: [["cruise", L("Tua khám phá", "Scale cruise")], ["proper", L("Giờ tàu thực (Δτ)", "Ship proper time")]],
      },
      {
        type: "seg", label: L("Chọn tốc độ nhanh", "Speed presets"),
        get: () => "",
        set: (k) => {
          const hit = SPEED_PRESETS.find((p) => p[0] === k);
          if (hit) { st.u = hit[1]; if (hit[1] > 0) st.flying = true; }
        },
        options: SPEED_PRESETS.map(([k, , lbl]) => [k, lbl]),
      },
      {
        type: "range", label: L("Vận tốc (0 → Mach 1 → sát c)", "Velocity (0 → Mach 1 → c)"),
        min: 0, max: 1, step: 0.002,
        get: () => st.u,
        set: (v) => { st.u = v; },
        fmt: (v, n) => fmtSpeed(P.speedFromControl(v), n),
      },
      {
        type: "seg", label: L("Nhảy tới mốc vũ trụ", "Jump to scale"),
        get: () => "",
        set: (k) => { if (JUMP_LY[k] != null) jumpTo(JUMP_LY[k]); },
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
        act: () => { st.flying = !st.flying; },
      },
      {
        type: "btn", label: L("Audio", "Audio"),
        act: () => {
          if (!ctx.narration) return;
          if (ctx.narration.state.active && ctx.narration.state.scriptId === "fast") ctx.narration.stop();
          else ctx.narration.start("fast", ctx.lang());
        },
      },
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
          "Laniakea (Tully & cs. 2014, Nature · ĐH Hawaii): lưu vực dòng vận tốc rộng ~520 triệu năm ánh sáng, chứa ~100.000 thiên hà lớn (~10¹⁷ M☉). Sợi vàng cam minh họa dòng chảy đổ về Vật Hút Lớn (Norma), sợi xanh là lưu vực lân cận; chấm đỏ là Dải Ngân Hà ở vùng rìa (phóng to minh họa). Không liên kết hấp dẫn vĩnh viễn; Cosmicflows-4 (2024) gợi ý nó có thể thuộc lưu vực Shapley lớn hơn.",
          "Laniakea (Tully et al. 2014, Nature · Univ. of Hawaii): a ~520 Mly velocity basin holding ~100,000 large galaxies (~10¹⁷ M☉). Golden streams illustrate flows converging on the Great Attractor (Norma), outer blue streams trace neighboring basins, and the red dot marks the Milky Way on the outskirts (enlarged). Not permanently bound; Cosmicflows-4 (2024) suggests it may lie within the larger Shapley basin."
        )
        : ms.id === "horizon"
          ? L(
            "Bên ngoài chân trời hạt ~46,5 tỷ năm ánh sáng, ánh sáng chưa kịp tới Trái Đất kể từ Vụ Nổ Lớn nên vùng ngoài được vẽ là khoảng không đen tuyệt đối — không có Dải Ngân Hà hay nền sao tiền cảnh. Vũ trụ giãn nở tăng tốc khiến chân trời sự kiện chỉ ~16,5 tỷ ly.",
            "Beyond the ~46.5 Gly particle horizon, light has not had time to reach Earth since the Big Bang, so the exterior is rendered as pure black cosmic void with no Milky Way or foreground star backdrop. Dark energy limits our cosmic event horizon to ~16.5 Gly."
          )
          : L(
            "Tái sử dụng bản đồ SkyCosmicMap. Khi vượt Mach 1 có sóng nén âm thanh; gần c có co độ dài Lorentz γ và dịch xanh Doppler. Vũ trụ giãn nở tăng tốc khiến chân trời sự kiện chỉ ~16,5 tỷ ly.",
            "Built on SkyCosmicMap. Crossing Mach 1 creates a sonic shock cone; near c relativistic aberration & Lorentz γ take over. Dark energy limits our cosmic event horizon to ~16.5 Gly."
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
      if (ch.id === "mach") { jumpTo(JUMP_LY.earth); st.u = 0.14; st.flying = true; }
      else if (ch.id === "relativity") { jumpTo(JUMP_LY.galaxy); st.u = 0.62; st.flying = true; }
      else if (ch.id === "laniakea") { jumpTo(JUMP_LY.lani); st.flying = false; }
      else if (ch.id === "horizon") { jumpTo(JUMP_LY.horizon); st.flying = false; }
      ctx.refresh();
    };

    const lblHor = new T.Vector3(0, 4.2, -9.2);
    const lblCmb = new T.Vector3(-4.5, -3.5, -8.5);
    const lblEarth = new T.Vector3(0, 2.75, 0);

    S.frame = (dt, t, view, cam) => {
      const sp = P.speedFromControl(st.u);
      // Fire sonic boom burst & Prandtl-Glauert cone when crossing Mach 1 upward!
      if (st.lastMach < 1.0 && sp.mach >= 1.0) {
        st.coneAlpha = 1.0;
        if (ctx.narration) ctx.narration.sonicBoom();
      }
      st.lastMach = sp.mach;
      const targetCone = sp.mach >= 0.96 && sp.mach <= 5.5 && st.distLy < 1e-6 ? 0.85 : 0;
      st.coneAlpha = FX.damp(st.coneAlpha, targetCone, targetCone > st.coneAlpha ? 8 : 3.2, dt);
      machU.uA.value = st.coneAlpha;
      machU.uT.value = t;
      machCone.visible = st.coneAlpha > 0.01;

      if (st.flying && sp.v > 0) {
        if (st.mode === "cruise") {
          const logRate = (0.12 + st.u * 1.15) * (sp.mach >= 1 ? 1.0 : 0.45);
          const prev = st.distLy;
          st.logD = Math.min(LOG_MAX, st.logD + logRate * dt);
          st.distLy = Math.pow(10, st.logD);
          const dLy = Math.max(0, st.distLy - prev);
          const dEarth = dLy / Math.max(1e-9, sp.beta);
          st.earthSec += dEarth * P.YEAR;
          st.shipSec += (dEarth / Math.max(1, sp.gamma)) * P.YEAR;
        } else {
          // Real proper-time travel: delta_d = gamma * beta * c * delta_tau
          const dShipS = dt * (sp.beta < 1e-4 ? 1.0 : sp.gamma > 100 ? 1e5 : 100);
          const dEarthS = dShipS * sp.gamma;
          const dLy = (dEarthS * sp.v) / P.LY;
          st.shipSec += dShipS;
          st.earthSec += dEarthS;
          st.distLy = Math.min(HORIZON_LY, st.distLy + dLy);
          st.logD = Math.max(LOG_MIN, Math.log10(Math.max(1e-12, st.distLy)));
        }
        if (st.distLy >= HORIZON_LY * 0.998 || st.logD >= LOG_MAX - 1e-4) {
          st.logD = LOG_MAX;
          st.distLy = HORIZON_LY;
          st.flying = false;
          ctx.refresh();
        }
      }

      const logD = st.logD;
      const bw = backdropWeights(logD);
      const wLaniPre = layerWeight(logD, 7.0, 7.8, 9.0, 9.8);
      const effB = (st.flying && wLaniPre < 0.3) ? Math.min(0.9995, sp.beta) : Math.min(0.9995, sp.beta) * (st.flying ? 0.25 : 0.08);
      const effG = 1 / Math.sqrt(Math.max(1e-8, 1 - effB * effB));
      skyU.uB.value = effB;
      skyU.uG.value = Math.min(1e4, effG);
      skyU.uT.value = t;
      skyU.uMilkyFade.value = bw.milky;
      skyU.uStarFade.value = bw.stars;
      S.bloom = 0.035 + 0.075 * (1 - smoothstep(8.0, 9.6, logD));

      // Dynamic warp streaks fade out outside the galaxy and stop at the particle horizon
      const atHorizon = st.distLy >= HORIZON_LY * 0.998;
      const streakAmt = (st.flying && !atHorizon) ? K.clamp((st.u - 0.08) * 1.4, 0, 0.85) * bw.stars : 0;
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
        if (wLani > 0.45) {
          const mwWorld = mwPos.clone().applyMatrix4(laniGroup.matrixWorld);
          const gaWorld = gaPos.clone().applyMatrix4(laniGroup.matrixWorld);
          const virgo = clAnchorById.Virgo;
          const bannerWorld = laniBannerLocal.clone().applyMatrix4(laniGroup.matrixWorld);
          S.labels.push([mwWorld, 0.25, L("🔴 Dải Ngân Hà (vùng rìa)", "🔴 Milky Way (outskirts)")]);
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

      view({ at: [0, 0, 0], dist: 14.5, yaw: 0.12 * Math.sin(t * 0.12), pitch: 0.14, fov: 62, min: 4, max: 32 });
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
  };
  if (typeof window !== "undefined") window.LabCosmosFlight = exp;
  if (typeof module !== "undefined" && module.exports) module.exports = exp;
})();
