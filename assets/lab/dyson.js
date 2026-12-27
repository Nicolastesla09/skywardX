/* SKY-200: Dyson Solar Collector Dome -> Curved Spacetime Morris–Thorne Wormhole -> Earth Receiver.
   Features solar prominences, magnetically captured thermal flare rays hitting an instanced metallic geodesic
   hex dome, focused energy beam into spherical lensing wormhole mouths linked by a textbook curved metric grid,
   photorealistic Earth with orbital rectenna ring, and synchronized bilingual VI/EN audio tour. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, P = window.LabPhysics, FX = window.LabFX;
  const L = (vi, en) => ({ vi, en });

  const SUN_X = -6.8, APEX_X = -4.15, MA_X = -2.2, MB_X = 2.6, REC_X = 4.65, EARTH_X = 6.5;

  const CAM_PRESETS = {
    overview: { at: [0, 0, 0], dist: 16.5, yaw: 0.14, pitch: 0.24, fov: 46 },
    sun: { at: [-6.4, 0, 0], dist: 6.2, yaw: -0.58, pitch: 0.16, fov: 44 },
    dome: { at: [-5.1, 0, 0], dist: 6.4, yaw: 0.85, pitch: 0.24, fov: 46 },
    wormhole: { at: [0.2, 0, 0], dist: 8.6, yaw: 0.28, pitch: 0.28, fov: 45 },
    earth: { at: [5.6, 0, 0], dist: 5.8, yaw: -0.45, pitch: 0.18, fov: 44 },
  };

  function buildDyson(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.12, labels: [], fade: 1 };
    const st = {
      coverage: 0.62,
      flare: 1.25,
      throat: 0.92,
      showGrid: true,
      cam: "overview",
      audioMode: "both",
    };

    back.add(K.stars(ctx.low ? 2600 : 5200, 42));

    // ---------- 1) Sun & boiling corona ----------
    const sun = new K.Star();
    sun.g.position.set(SUN_X, 0, 0);
    sun.set({ R: 1.62, K: 5772, gain: 3.1, glow: 1.15, cell: 1.35, spot: 1, dot: 0 });
    front.add(sun.g);

    // 8 magnetic coronal prominence loops arcing off the Sun
    const promUniforms = { uT: { value: 0 }, uFlare: { value: st.flare } };
    const promMat = K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: promUniforms,
      vertexShader: "out vec2 vUv; out float vEdge; void main(){ vUv = uv; vec4 q = modelViewMatrix * vec4(position, 1.); vEdge = abs(dot(normalize(normalMatrix * normal), normalize(q.xyz))); gl_Position = projectionMatrix * q; }",
      fragmentShader: `
        in vec2 vUv; in float vEdge; out vec4 o;
        uniform float uT, uFlare;
        void main(){
          float flow = 0.55 + 0.45 * sin(vUv.x * 26.0 - uT * 5.2) * cos(vUv.x * 13.0 + uT * 3.1);
          float env = sin(vUv.x * 3.14159);
          vec3 c = mix(vec3(1.8, 0.38, 0.04), vec3(2.4, 1.45, 0.5), pow(env, 1.5) * flow);
          float a = env * (0.35 + 0.9 * vEdge) * flow * uFlare * 0.65;
          o = vec4(c * a, a);
        }`,
    });
    const rnd = K.rng(108);
    for (let i = 0; i < 8; i++) {
      const lat = (rnd() - 0.5) * 1.6;
      const lon = rnd() * Math.PI * 2;
      const arch = 0.38 + rnd() * 0.65;
      const span = 0.42 + rnd() * 0.36;
      const pts = [];
      for (let k = 0; k <= 20; k++) {
        const f = k / 20;
        const a = lat + (f - 0.5) * span;
        const r = 1.58 + Math.sin(f * Math.PI) * arch;
        const lo = lon + Math.sin(f * Math.PI) * 0.25;
        pts.push(new T.Vector3(SUN_X + Math.cos(a) * Math.cos(lo) * r, Math.sin(a) * r, Math.cos(a) * Math.sin(lo) * r));
      }
      const curve = new T.CatmullRomCurve3(pts);
      front.add(new T.Mesh(new T.TubeGeometry(curve, 24, 0.032 + rnd() * 0.025, 8, false), promMat));
    }

    // ---------- 2) Instanced metallic geodesic hexagonal Dyson Collector Dome ----------
    const DOME_R = 2.65;
    const PANEL_MAX = ctx.low ? 140 : 220;
    const hexGeo = new T.CylinderGeometry(0.24, 0.27, 0.065, 6, 1);
    hexGeo.rotateX(Math.PI / 2); // Align face normal along +Z for lookAt(sun)
    const domeU = { uT: { value: 0 }, uFlare: { value: st.flare } };
    const domeMat = K.mat({
      uniforms: domeU,
      vertexShader: `
        out vec3 vN, vE, vLoc, vW; out float vSeed;
        void main(){
          vLoc = position;
          vSeed = float(gl_InstanceID) * 0.6180339;
          mat4 m = modelMatrix * instanceMatrix;
          vN = normalize(mat3(m) * normal);
          vec4 w = m * vec4(position, 1.);
          vW = w.xyz;
          vE = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        in vec3 vN, vE, vLoc, vW; in float vSeed; out vec4 o;
        uniform float uT, uFlare;
        void main(){
          vec3 N = normalize(vN), V = normalize(vE);
          vec3 toSun = normalize(vec3(${SUN_X.toFixed(1)}, 0., 0.) - vW);
          float inner = smoothstep(0.0, 0.75, dot(N, toSun));
          float pulse = 0.65 + 0.35 * sin(uT * 3.4 + vSeed * 25.0);
          // Forged dark iron-titanium exterior with sharp metallic specular highlights
          vec3 iron = vec3(0.05, 0.062, 0.082);
          float rim = pow(1. - max(dot(N, V), 0.), 2.8);
          float spec = pow(max(dot(N, normalize(V + toSun)), 0.), 36.0);
          vec3 ext = iron * (0.4 + 0.8 * max(dot(N, normalize(vec3(0.5, 0.7, 0.5))), 0.)) + vec3(0.28, 0.42, 0.62) * rim * 0.75 + vec3(0.95, 0.82, 0.58) * spec * 0.55;
          // Molten amber-gold honeycomb heat collector facing the Sun
          float hexEdge = smoothstep(0.16, 0.25, length(vLoc.xy));
          vec3 heat = mix(vec3(1.55, 0.54, 0.06), vec3(2.2, 1.55, 0.45), pulse * (1.0 - hexEdge * 0.5)) * uFlare;
          vec3 col = mix(ext, mix(ext * 1.2, heat, 0.68 + 0.22 * hexEdge), inner);
          // Glowing conduit rim on each plate
          col += vec3(1.2, 0.62, 0.12) * hexEdge * 0.42 * pulse * uFlare;
          o = vec4(col, 1.);
        }`,
    });
    const panels = new T.InstancedMesh(hexGeo, domeMat, PANEL_MAX);
    const panelDirs = [];
    // Generate Fibonacci sphere directions ordered by dot product with +X (apex direction)
    const golden = Math.PI * (3 - Math.sqrt(5));
    const totalPts = Math.round(PANEL_MAX / 0.92);
    const allDirs = [];
    for (let i = 0; i < totalPts; i++) {
      const x = 1 - (i / (totalPts - 1)) * 2;
      const rad = Math.sqrt(Math.max(0, 1 - x * x));
      const th = golden * i;
      allDirs.push(new T.Vector3(x, Math.sin(th) * rad, Math.cos(th) * rad));
    }
    allDirs.sort((a, b) => b.x - a.x); // Apex (+X) first, opening outward over the Sun as coverage grows
    const m4 = new T.Matrix4(), dummy = new T.Object3D();
    for (let i = 0; i < PANEL_MAX; i++) {
      const dir = allDirs[i] || new T.Vector3(1, 0, 0);
      // Leave clean aperture hole at exact apex (+X) for the energy focusing ring
      if (dir.x > 0.965) { panelDirs.push(null); continue; }
      panelDirs.push(dir);
      dummy.position.set(SUN_X + dir.x * DOME_R, dir.y * DOME_R, dir.z * DOME_R);
      dummy.lookAt(SUN_X, 0, 0);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      panels.setMatrixAt(i, dummy.matrix);
    }
    // Re-pack without null apertures cleanly
    const validDirs = panelDirs.filter(Boolean);
    panels.count = validDirs.length;
    validDirs.forEach((dir, i) => {
      dummy.position.set(SUN_X + dir.x * DOME_R, dir.y * DOME_R, dir.z * DOME_R);
      dummy.lookAt(SUN_X, 0, 0);
      dummy.updateMatrix();
      panels.setMatrixAt(i, dummy.matrix);
    });
    panels.instanceMatrix.needsUpdate = true;
    front.add(panels);

    // Structural titanium ribs & collector rings + heavy Apex Energy Focusing Ring
    const ribMat = K.mat({
      uniforms: domeU,
      vertexShader: "out vec3 vN, vE; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "in vec3 vN, vE; out vec4 o; uniform float uT, uFlare; void main(){ vec3 N = normalize(vN), V = normalize(vE); float f = pow(1. - max(dot(N, V), 0.), 2.5); o = vec4(vec3(0.24, 0.27, 0.32) + vec3(1.2, 0.72, 0.25) * f * 0.55 * uFlare, 1.); }",
    });
    const apexRing = new T.Mesh(new T.TorusGeometry(0.62, 0.11, 16, 48), ribMat);
    apexRing.position.set(APEX_X, 0, 0);
    apexRing.rotation.y = Math.PI / 2;
    const apexCore = new T.Mesh(
      new T.TorusGeometry(0.54, 0.055, 12, 48),
      K.mat({ uniforms: domeU, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "out vec4 o; uniform float uT, uFlare; void main(){ float p = 0.8 + 0.3 * sin(uT * 7.0); o = vec4(vec3(2.8, 1.75, 0.55) * p * uFlare, 1.); }" })
    );
    apexCore.position.set(APEX_X + 0.02, 0, 0);
    apexCore.rotation.y = Math.PI / 2;
    front.add(apexRing, apexCore);

    // 6 glowing energy conduits running along the dome ribs into the Apex Ring
    const conduits = [];
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const pts = [];
      for (let i = 0; i <= 26; i++) {
        const th = 0.24 + (i / 26) * 1.45;
        pts.push([SUN_X + Math.cos(th) * (DOME_R + 0.09), Math.sin(th) * Math.sin(ang) * (DOME_R + 0.09), Math.sin(th) * Math.cos(ang) * (DOME_R + 0.09)]);
      }
      pts.reverse();
      const rib = new FX.Ribbon(28, { width: 0.015, screenSpace: true, color: [2.2, 1.35, 0.32, 0.9], pulse: 0.85, pulseSpeed: 1.45, pulseFreq: 2.5 });
      rib.setPoints(pts, pts.length, false);
      front.add(rib.mesh);
      conduits.push(rib);
    }

    function updateCoverage() {
      const n = Math.max(12, Math.floor(validDirs.length * st.coverage));
      panels.count = n;
      // Also match conduit length softly via opacity/coverage visibility
      conduits.forEach((c) => { c.setColor(2.2, 1.35, 0.32, 0.35 + 0.6 * st.coverage); });
    }
    updateCoverage();

    // ---------- 3) Solar Thermal Flare Rays captured magnetically into the Dyson Dome ----------
    const RAY_N = ctx.low ? 900 : 1800;
    const rPos = new Float32Array(RAY_N * 3);
    const rCol = new Float32Array(RAY_N * 3);
    const rPool = Array.from({ length: RAY_N }, () => ({
      dir: new T.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize(),
      t: Math.random(),
      spd: 0.28 + Math.random() * 0.42,
      captured: Math.random() < 0.72,
    }));
    const rGeo = new T.BufferGeometry();
    rGeo.setAttribute("position", new T.BufferAttribute(rPos, 3));
    rGeo.setAttribute("aCol", new T.BufferAttribute(rCol, 3));
    const flarePts = new T.Points(rGeo, K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uPx: { value: 6 } },
      vertexShader: "in vec3 aCol; uniform float uPx; out vec3 vC; void main(){ vC = aCol; vec4 q = viewMatrix * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(uPx * 0.5 / max(-q.z, 0.6), 1.5, 11.0); }",
      fragmentShader: "in vec3 vC; out vec4 o; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; o = vec4(vC * exp(-d * d * 4.5), exp(-d * d * 3.5)); }",
    }));
    flarePts.frustumCulled = false;
    front.add(flarePts);

    // ---------- 4) Coherent Energy Beam & Textbook Curved Spacetime Wormhole ----------
    const beamCore = new FX.Ribbon(24, { width: 0.042, screenSpace: true, color: [2.8, 1.85, 0.55, 0.95], pulse: 0.85, pulseSpeed: 3.2, pulseFreq: 3.0 });
    const bPts = [];
    for (let i = 0; i <= 20; i++) bPts.push([APEX_X + (MA_X - APEX_X) * (i / 20), 0, 0]);
    beamCore.setPoints(bPts, bPts.length, false);
    const outBeam = new FX.Ribbon(24, { width: 0.038, screenSpace: true, color: [0.95, 1.95, 2.6, 0.95], pulse: 0.85, pulseSpeed: 3.4, pulseFreq: 3.0 });
    const oPts = [];
    for (let i = 0; i <= 20; i++) oPts.push([MB_X + (REC_X - MB_X) * (i / 20), 0, 0]);
    outBeam.setPoints(oPts, oPts.length, false);
    front.add(beamCore.mesh, outBeam.mesh);

    // Helical magnetic containment ribbons around the incoming beam
    const helix = [0, 1].map((idx) => {
      const hPts = [];
      for (let i = 0; i <= 32; i++) {
        const f = i / 32, a = f * Math.PI * 5 + idx * Math.PI, r = 0.24 * (1 - 0.2 * Math.sin(f * Math.PI));
        hPts.push([APEX_X + (MA_X - APEX_X) * f, Math.sin(a) * r, Math.cos(a) * r]);
      }
      const rib = new FX.Ribbon(34, { width: 0.011, screenSpace: true, color: [2.4, 1.25, 0.28, 0.82], pulse: 0.75, pulseSpeed: 2.8, pulseFreq: 3.0 });
      rib.setPoints(hPts, hPts.length, false);
      front.add(rib.mesh);
      return rib;
    });

    // Textbook Curved Spacetime Embedding Manifold linking Mouth A and Mouth B!
    const W_ROWS = 64, W_COLS = 48;
    const wormGeo = new T.BufferGeometry();
    const wPos = new Float32Array((W_ROWS + 1) * (W_COLS + 1) * 3);
    const wUv = new Float32Array((W_ROWS + 1) * (W_COLS + 1) * 2);
    const wIdx = [];
    for (let i = 0; i < W_ROWS; i++) for (let j = 0; j < W_COLS; j++) {
      const a = i * (W_COLS + 1) + j, b = a + 1, c = a + W_COLS + 1, d = c + 1;
      wIdx.push(a, c, b, b, c, d);
    }
    wormGeo.setAttribute("position", new T.BufferAttribute(wPos, 3));
    wormGeo.setAttribute("uv", new T.BufferAttribute(wUv, 2));
    wormGeo.setIndex(wIdx);
    const wormGridU = { uT: { value: 0 }, uFlare: { value: st.flare } };
    const wormGrid = new T.Mesh(wormGeo, K.mat({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: wormGridU,
      vertexShader: "out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `
        in vec2 vUv; out vec4 o;
        uniform float uT, uFlare;
        void main(){
          float l = (vUv.y - 0.5) * 2.0;
          float gp = abs(fract(vUv.x * 20.0) - 0.5);
          float gl = abs(fract(vUv.y * 18.0 - uT * 0.35) - 0.5);
          float grid = smoothstep(0.065, 0.015, min(gp, gl));
          float throat = exp(-l * l * 10.0);
          vec3 col = mix(vec3(0.28, 0.62, 1.55), vec3(1.15, 0.48, 1.65), smoothstep(-0.3, 0.3, l));
          col = mix(col, vec3(0.35, 1.85, 1.75), throat * 0.85);
          col += vec3(1.9, 1.25, 0.35) * throat * 0.25 * uFlare;
          float wave = 0.6 + 0.4 * sin(vUv.y * 24.0 - uT * 4.5);
          float fade = smoothstep(1.0, 0.72, abs(l));
          float a = (0.09 + 0.62 * grid * wave + 0.28 * throat) * fade;
          o = vec4(col * a, a);
        }`,
    }));
    front.add(wormGrid);

    function rebuildWormhole() {
      const pAttr = wormGeo.attributes.position, uvAttr = wormGeo.attributes.uv;
      for (let i = 0; i <= W_ROWS; i++) {
        const f = i / W_ROWS; // 0 (Mouth A) -> 1 (Mouth B)
        const l = (f - 0.5) * 6.0;
        const w = P.worm(l, st.throat, 0.55, 0.52);
        const x = MA_X + f * (MB_X - MA_X);
        const rad = Math.min(2.85, w.r * 0.72);
        for (let j = 0; j <= W_COLS; j++) {
          const idx = i * (W_COLS + 1) + j;
          const phi = (j / W_COLS) * Math.PI * 2;
          pAttr.setXYZ(idx, x, Math.cos(phi) * rad, Math.sin(phi) * rad);
          uvAttr.setXY(idx, j / W_COLS, f);
        }
      }
      pAttr.needsUpdate = true;
      uvAttr.needsUpdate = true;
      wormGeo.computeVertexNormals();
    }
    rebuildWormhole();

    // Dual spherical gravitational lensing Wormhole Mouths A (hints blue Earth) and B (hints golden Sun)
    function makePortal(xPos, tintInner, tintRim) {
      const g = new T.Group();
      g.position.set(xPos, 0, 0);
      const uP = { uN: { value: K.noiseBlock() }, uT: { value: 0 }, uIn: { value: new T.Color(...tintInner) }, uRim: { value: new T.Color(...tintRim) } };
      const sphere = new T.Mesh(
        new T.SphereGeometry(0.76, 48, 32),
        K.mat({
          transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: uP,
          vertexShader: "out vec3 vN, vE; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
          fragmentShader: K.NOISE + `
            in vec3 vN, vE; out vec4 o;
            uniform float uT; uniform vec3 uIn, uRim;
            void main(){
              vec3 N = normalize(vN), V = normalize(vE);
              float ndv = max(dot(N, V), 0.);
              float fres = pow(1. - ndv, 2.2);
              float swirl = fbm(N * 2.2 + vec3(uT * 0.25, -uT * 0.18, uT * 0.12));
              vec3 col = uIn * (0.45 + 1.15 * swirl) * pow(ndv, 0.7) + uRim * fres * 2.4;
              float a = clamp(0.45 + fres * 0.85, 0., 1.);
              o = vec4(col * a, a);
            }`,
        })
      );
      const ring = new FX.Ribbon(64, { width: 0.015, screenSpace: true, color: [tintRim[0] * 1.4, tintRim[1] * 1.4, tintRim[2] * 1.4, 0.9], pulse: 0.7, pulseSpeed: 1.8, pulseFreq: 4.0 });
      const rp = [];
      for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2; rp.push([0, Math.sin(a) * 0.96, Math.cos(a) * 0.96]); }
      ring.setPoints(rp, rp.length, true);
      g.add(sphere, ring.mesh);
      front.add(g);
      return { g, sphere, uP, ring };
    }
    const mouthA = makePortal(MA_X, [0.22, 0.65, 1.55], [0.45, 1.4, 2.0]);
    const mouthB = makePortal(MB_X, [2.1, 1.15, 0.28], [1.9, 1.35, 0.45]);

    // Animated energy packets traveling Apex -> Mouth A -> Throat -> Mouth B -> Earth Receiver
    const PKT_N = ctx.low ? 600 : 1100;
    const pPos = new Float32Array(PKT_N * 3);
    const pCol = new Float32Array(PKT_N * 3);
    const pkts = Array.from({ length: PKT_N }, () => ({
      u: Math.random(),
      phi: Math.random() * Math.PI * 2,
      rad: Math.random(),
      spd: 0.16 + Math.random() * 0.18,
    }));
    const pGeo = new T.BufferGeometry();
    pGeo.setAttribute("position", new T.BufferAttribute(pPos, 3));
    pGeo.setAttribute("aCol", new T.BufferAttribute(pCol, 3));
    const pktPts = new T.Points(pGeo, K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uPx: { value: 7 } },
      vertexShader: "in vec3 aCol; uniform float uPx; out vec3 vC; void main(){ vC = aCol; vec4 q = viewMatrix * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(uPx * 0.52 / max(-q.z, 0.6), 1.8, 12.0); }",
      fragmentShader: "in vec3 vC; out vec4 o; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; o = vec4(vC * exp(-d * d * 4.0), exp(-d * d * 3.0)); }",
    }));
    pktPts.frustumCulled = false;
    front.add(pktPts);

    // ---------- 5) Photorealistic Earth & Orbital Rectenna Receiver ----------
    const earth = FX.createEarthGlobe({ radius: 1.32, low: ctx.low, sunDir: new T.Vector3(-1, 0.25, 0.5) });
    earth.group.position.set(EARTH_X, 0, 0);
    front.add(earth.group);

    const recRing = new T.Mesh(new T.TorusGeometry(0.56, 0.085, 16, 48), ribMat);
    recRing.position.set(REC_X, 0, 0);
    recRing.rotation.y = Math.PI / 2;
    const recGlow = new T.Mesh(
      new T.TorusGeometry(0.49, 0.04, 12, 48),
      K.mat({ uniforms: domeU, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "out vec4 o; uniform float uT, uFlare; void main(){ o = vec4(vec3(0.55, 1.75, 2.2) * (0.75 + 0.25 * sin(uT * 6.0)) * uFlare, 1.); }" })
    );
    recGlow.position.set(REC_X, 0, 0);
    recGlow.rotation.y = Math.PI / 2;
    front.add(recRing, recGlow);

    // Safe stepped-down distribution arcs from orbital receiver onto Earth
    const distArcs = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + 0.4;
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const f = k / 16;
        const x = REC_X + (EARTH_X - 1.15 - REC_X) * f;
        const r = (1 - f) * 0.45 + Math.sin(f * Math.PI) * 0.28 + f * 0.55;
        pts.push([x, Math.sin(ang) * r, Math.cos(ang) * r]);
      }
      const rib = new FX.Ribbon(18, { width: 0.011, screenSpace: true, color: [0.65, 1.85, 1.45, 0.8], pulse: 0.85, pulseSpeed: 2.2, pulseFreq: 2.5 });
      rib.setPoints(pts, pts.length, false);
      front.add(rib.mesh);
      distArcs.push(rib);
    }

    S.ready = earth.ready;

    S.onChapter = (ch) => {
      if (ch && CAM_PRESETS[ch.cam]) {
        st.cam = ch.cam;
        ctx.refresh();
      }
    };

    function toggleTour() {
      if (!ctx.narration) return;
      const ns = ctx.narration.state;
      if (ns.active && ns.scriptId === "dyson") {
        ctx.narration.togglePause();
      } else {
        ctx.narration.start("dyson", st.audioMode);
      }
      ctx.refresh();
    }

    S.controls = () => {
      const ns = ctx.narration ? ctx.narration.state : { active: false, paused: false };
      const tourOn = ns.active && ns.scriptId === "dyson" && !ns.paused;
      return [
        {
          type: "seg", label: L("Ngôn ngữ Audio", "Audio language"),
          get: () => st.audioMode,
          set: (v) => {
            st.audioMode = v;
            if (ctx.narration && ctx.narration.state.scriptId === "dyson") ctx.narration.setMode(v);
          },
          options: [["both", L("Song ngữ VI+EN", "Both VI+EN")], ["vi", L("Tiếng Việt", "Vietnamese")], ["en", L("English", "English")]],
        },
        {
          type: "seg", label: L("Góc máy", "Viewpoint"),
          get: () => st.cam,
          set: (v) => { st.cam = v; },
          options: [
            ["overview", L("Toàn cảnh", "Overview")],
            ["dome", L("Vòm Mặt Trời", "Solar Dome")],
            ["wormhole", L("Lỗ giun", "Wormhole")],
            ["earth", L("Trái Đất", "Earth")],
          ],
        },
        {
          type: "range", label: L("Độ phủ vòm sắt", "Dome coverage"), min: 0.2, max: 0.95, step: 0.01,
          get: () => st.coverage,
          set: (v) => { st.coverage = v; updateCoverage(); },
          fmt: (v, n) => n(v * 100, 0) + "%",
        },
        {
          type: "range", label: L("Cường độ tia nhiệt", "Solar flare power"), min: 0.3, max: 2.0, step: 0.05,
          get: () => st.flare,
          set: (v) => { st.flare = v; },
          fmt: (v, n) => n(v, 2) + "×",
        },
        {
          type: "range", label: L("Độ cong họng lỗ giun", "Throat radius ρ"), min: 0.45, max: 1.5, step: 0.02,
          get: () => st.throat,
          set: (v) => { st.throat = v; rebuildWormhole(); },
          fmt: (v, n) => n(v, 2),
        },
        {
          type: "check", label: L("Lưới cong không-thời gian", "Spacetime curvature grid"),
          get: () => st.showGrid,
          set: (v) => { st.showGrid = v; },
        },
        {
          type: "btn", main: true,
          label: tourOn ? L("Tạm dừng thuyết minh", "Pause tour") : L("Nghe & Tham quan", "Audio tour"),
          act: toggleTour,
        },
      ];
    };

    S.read = (n) => {
      const h = P.dysonHarvest(st.coverage, 0.35);
      const ex = P.wormExoticDensity(1000);
      return {
        big: L(`Thu ${n(h.watts / 1e25, 2)}×10²⁵ W · K = ${n(h.kardashev, 2)}`, `Harvest ${n(h.watts / 1e25, 2)}×10²⁵ W · K = ${n(h.kardashev, 2)}`),
        why: L("Ý tưởng giả thuyết: kết hợp vòm Dyson (1960) và lỗ giun Morris–Thorne (1988). Việc giữ họng mở đòi hỏi vật chất năng lượng âm chưa từng quan sát.", "Hypothetical concept combining a Dyson dome (1960) and a Morris–Thorne wormhole (1988). Keeping the throat open needs unobserved exotic negative-energy matter."),
        lines: [
          ["L☉ (Mặt Trời)", "3,83×10²⁶ W"],
          [L("Công suất thu P", "Harvested P"), h.watts.toExponential(2) + " W"],
          [L("Gấp Trái Đất (~20 TW)", "× Earth (~20 TW)"), h.earthMultiples.toExponential(2) + "×"],
          [L("Chỉ số Kardashev", "Kardashev index"), n(h.kardashev, 2)],
          [L("Năng lượng âm (giả thuyết)", "Exotic density (hyp.)"), ex.toExponential(1) + " J/m³"],
        ],
      };
    };

    const lblSun = new T.Vector3(SUN_X - 0.8, 2.35, 0);
    const lblDome = new T.Vector3(APEX_X - 0.7, -2.55, 0);
    const lblMA = new T.Vector3(MA_X, -1.65, 0);
    const lblThroat = new T.Vector3(0.2, 1.85, 0);
    const lblMB = new T.Vector3(MB_X, -1.65, 0);
    const lblEarth = new T.Vector3(EARTH_X, 1.95, 0);

    S.frame = (dt, t, view, cam) => {
      S.bloom = 0.072;
      sun.set({ t: t * 1.15, gain: 2.3 + 0.35 * st.flare, glow: 0.42 + 0.14 * st.flare });
      promUniforms.uT.value = t; promUniforms.uFlare.value = st.flare;
      domeU.uT.value = t; domeU.uFlare.value = st.flare;
      wormGridU.uT.value = t; wormGridU.uFlare.value = st.flare;
      wormGrid.visible = st.showGrid;
      earth.group.rotation.y = 3.8 + t * 0.08;
      earth.update(t);

      mouthA.uP.uT.value = t; mouthA.ring.update(t, cam);
      mouthB.uP.uT.value = t; mouthB.ring.update(t, cam);
      mouthA.ring.mesh.rotation.x = t * 0.35;
      mouthB.ring.mesh.rotation.x = -t * 0.42;
      beamCore.update(t, cam); outBeam.update(t, cam);
      helix.forEach((h, i) => { h.update(t, cam); h.mesh.rotation.x = (i === 0 ? 1 : -1) * t * 1.15; });
      conduits.forEach((c) => c.update(t, cam));
      distArcs.forEach((d) => d.update(t, cam));

      // Solar flare particles streaming outward & curving into Dyson dome panels
      const cosLimit = 1.0 - 2.0 * st.coverage;
      for (let i = 0; i < RAY_N; i++) {
        const p = rPool[i];
        p.t += dt * p.spd * (0.65 + 0.55 * st.flare);
        if (p.t >= 1) {
          p.t = 0;
          p.captured = Math.random() < Math.min(0.95, st.coverage + 0.15);
          if (p.captured) {
            const dx = cosLimit + Math.random() * (1 - cosLimit);
            const ang = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.max(0, 1 - dx * dx));
            p.dir.set(dx, Math.sin(ang) * rr, Math.cos(ang) * rr);
          } else {
            p.dir.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
          }
        }
        const f = p.t;
        const r = p.captured ? 1.6 + f * (DOME_R - 1.55) : 1.6 + f * 3.4;
        // Slight magnetic swirl curving captured rays cleanly into the metallic plates
        const bend = p.captured ? Math.sin(f * Math.PI) * 0.18 : 0;
        rPos[i * 3] = SUN_X + p.dir.x * r + bend * 0.6;
        rPos[i * 3 + 1] = p.dir.y * r;
        rPos[i * 3 + 2] = p.dir.z * r;
        const glow = Math.sin(f * Math.PI) * st.flare;
        rCol[i * 3] = 2.4 * glow;
        rCol[i * 3 + 1] = (p.captured ? 1.4 : 0.72) * glow;
        rCol[i * 3 + 2] = (p.captured ? 0.35 : 0.14) * glow;
      }
      rGeo.attributes.position.needsUpdate = true;
      rGeo.attributes.aCol.needsUpdate = true;
      flarePts.material.uniforms.uPx.value = (cam.__h || 720) * 0.025;

      // Energy packets rushing Apex -> Mouth A -> curved throat -> Mouth B -> Earth Receiver
      for (let i = 0; i < PKT_N; i++) {
        const p = pkts[i];
        p.u += dt * p.spd * (0.75 + 0.55 * st.flare);
        if (p.u >= 1) p.u -= 1;
        const u = p.u;
        let x, r, colR, colG, colB;
        if (u < 0.24) {
          const f = u / 0.24;
          x = APEX_X + (MA_X - APEX_X) * f;
          r = (0.34 - 0.14 * f) * p.rad;
          colR = 2.6; colG = 1.65; colB = 0.42;
        } else if (u < 0.78) {
          const f = (u - 0.24) / 0.54;
          x = MA_X + (MB_X - MA_X) * f;
          const l = (f - 0.5) * 6.0;
          r = P.worm(l, st.throat, 0.55, 0.52).r * 0.42 * p.rad;
          colR = K.mix(2.5, 0.55, f);
          colG = K.mix(1.5, 1.95, f);
          colB = K.mix(0.45, 2.35, f);
        } else {
          const f = (u - 0.78) / 0.22;
          x = MB_X + (REC_X - MB_X) * f;
          r = (0.18 + 0.24 * f) * p.rad;
          colR = 0.6; colG = 1.9; colB = 2.3;
        }
        const swirl = p.phi + u * 16.0 - t * 3.8;
        pPos[i * 3] = x; pPos[i * 3 + 1] = Math.sin(swirl) * r; pPos[i * 3 + 2] = Math.cos(swirl) * r;
        const k = 0.75 + 0.35 * st.flare;
        pCol[i * 3] = colR * k; pCol[i * 3 + 1] = colG * k; pCol[i * 3 + 2] = colB * k;
      }
      pGeo.attributes.position.needsUpdate = true;
      pGeo.attributes.aCol.needsUpdate = true;
      pktPts.material.uniforms.uPx.value = (cam.__h || 720) * 0.025;

      S.labels = [
        [lblSun, 0.1, L("Mặt Trời", "Sun")],
        [lblDome, 0.1, L("Vòm sắt Dyson", "Dyson Dome")],
        [lblMA, 0.1, L("Miệng lỗ giun A", "Mouth A")],
        [lblThroat, 0.1, L("Họng bẻ cong không gian", "Curved throat")],
        [lblMB, 0.1, L("Miệng lỗ giun B", "Mouth B")],
        [lblEarth, 0.1, L("Trạm nhận Trái Đất", "Earth Receiver")],
      ];

      const p = CAM_PRESETS[st.cam] || CAM_PRESETS.overview;
      view({ at: p.at, dist: p.dist, yaw: p.yaw + Math.sin(t * 0.16) * 0.06, pitch: p.pitch, fov: p.fov, min: 3.5, max: 36 });
    };

    S.state = st;
    return S;
  }

  window.LabDyson = {
    id: "dyson",
    kind: "hyp",
    icon: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7a5 5 0 015 5M7 12h10M16 7l3 5-3 5",
    name: L("Vòm Mặt Trời", "Solar Dome"),
    build: buildDyson,
  };
})();
