/* SKY-200: Ground & orbital experiments.
   1) drop: Real NASA LRO/LOLA lunar DEM terrain with an articulated walking/bounding astronaut,
      ballistic vacuum dust plumes, Earthrise, and Galileo's free-fall drop tower.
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

  /* ---------- falling & lunar DEM walking ---------- */
  const LOOK = {
    earth: [[0.10, 0.17, 0.055], [0.22, 0.21, 0.11], [0.42, 0.62, 0.95], [0.11, 0.25, 0.66]],
    moon: [[0.20, 0.20, 0.205], [0.42, 0.415, 0.405], [0, 0, 0], [0, 0, 0]],
    mars: [[0.33, 0.12, 0.05], [0.58, 0.26, 0.12], [0.72, 0.47, 0.30], [0.36, 0.23, 0.16]],
    venus: [[0.28, 0.15, 0.05], [0.46, 0.27, 0.10], [0.85, 0.50, 0.16], [0.62, 0.33, 0.08]],
    mercury: [[0.19, 0.175, 0.16], [0.36, 0.34, 0.31], [0, 0, 0], [0, 0, 0]],
    titan: [[0.20, 0.115, 0.035], [0.34, 0.21, 0.08], [0.62, 0.38, 0.12], [0.38, 0.21, 0.05]],
    pluto: [[0.42, 0.33, 0.27], [0.68, 0.60, 0.53], [0.02, 0.03, 0.06], [0, 0, 0]],
  };

  function makeAstronaut(mats) {
    const root = new T.Group();
    const pelvis = new T.Group();
    pelvis.position.y = 0.92;
    root.add(pelvis);

    const torso = new T.Group();
    pelvis.add(torso);
    const chest = new T.Mesh(new T.CapsuleGeometry(0.21, 0.30, 8, 18), mats.white);
    chest.position.set(0, 0.24, 0);
    chest.scale.set(1.06, 1, 0.88);
    torso.add(chest);
    // PLSS backpack & chest control unit
    const plss = new T.Mesh(new T.BoxGeometry(0.40, 0.56, 0.24), mats.grey);
    plss.position.set(0, 0.27, -0.24);
    torso.add(plss);
    const plssTop = new T.Mesh(new T.BoxGeometry(0.30, 0.10, 0.18), mats.gold);
    plssTop.position.set(0, 0.56, -0.22);
    torso.add(plssTop);
    const ant = new T.Mesh(new T.CylinderGeometry(0.008, 0.011, 0.55, 8), mats.steel);
    ant.position.set(0.14, 0.78, -0.25);
    torso.add(ant);
    const ccu = new T.Mesh(new T.BoxGeometry(0.22, 0.17, 0.08), mats.grey);
    ccu.position.set(0, 0.29, 0.20);
    torso.add(ccu);
    const led = new T.Mesh(new T.BoxGeometry(0.06, 0.025, 0.015), mats.lamp);
    led.position.set(-0.05, 0.32, 0.245);
    torso.add(led);
    // Helmet + reflective gold visor + headlamp
    const head = new T.Group();
    head.position.set(0, 0.62, 0.02);
    torso.add(head);
    const helm = new T.Mesh(new T.SphereGeometry(0.19, 32, 24), mats.white);
    const visor = new T.Mesh(new T.SphereGeometry(0.162, 32, 20), mats.visor);
    visor.position.set(0, 0.01, 0.062);
    visor.scale.set(1.0, 0.84, 0.96);
    const collar = new T.Mesh(new T.TorusGeometry(0.16, 0.026, 10, 24), mats.grey);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.14, 0);
    const lamp = new T.Mesh(new T.BoxGeometry(0.07, 0.04, 0.05), mats.lamp);
    lamp.position.set(0.16, 0.06, 0.08);
    head.add(helm, visor, collar, lamp);

    // Legs (hip -> thigh -> knee -> shin -> boot)
    function makeLeg(side) {
      const hip = new T.Group();
      hip.position.set(side * 0.135, 0.02, 0);
      pelvis.add(hip);
      const thigh = new T.Mesh(new T.CapsuleGeometry(0.095, 0.28, 8, 14), mats.white);
      thigh.position.set(0, -0.22, 0);
      hip.add(thigh);
      const ring = new T.Mesh(new T.TorusGeometry(0.092, 0.016, 8, 16), mats.grey);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, -0.39, 0);
      hip.add(ring);
      const knee = new T.Group();
      knee.position.set(0, -0.43, 0);
      hip.add(knee);
      const shin = new T.Mesh(new T.CapsuleGeometry(0.084, 0.26, 8, 14), mats.white);
      shin.position.set(0, -0.20, 0);
      knee.add(shin);
      const boot = new T.Mesh(new T.BoxGeometry(0.15, 0.11, 0.28), mats.grey);
      boot.position.set(0, -0.42, 0.06);
      const sole = new T.Mesh(new T.BoxGeometry(0.155, 0.03, 0.29), mats.steel);
      sole.position.set(0, -0.47, 0.06);
      knee.add(boot, sole);
      return { hip, knee, boot };
    }
    function makeArm(side) {
      const sh = new T.Group();
      sh.position.set(side * 0.28, 0.41, 0.01);
      torso.add(sh);
      const upper = new T.Mesh(new T.CapsuleGeometry(0.072, 0.20, 8, 14), mats.white);
      upper.position.set(side * 0.02, -0.15, 0);
      sh.add(upper);
      const elbow = new T.Group();
      elbow.position.set(side * 0.03, -0.30, 0);
      sh.add(elbow);
      const fore = new T.Mesh(new T.CapsuleGeometry(0.064, 0.18, 8, 14), mats.white);
      fore.position.set(0, -0.13, 0.04);
      fore.rotation.x = -0.32;
      const glove = new T.Mesh(new T.SphereGeometry(0.062, 12, 10), mats.grey);
      glove.position.set(0, -0.25, 0.09);
      elbow.add(fore, glove);
      return { sh, elbow };
    }
    const legL = makeLeg(-1), legR = makeLeg(1);
    const armL = makeArm(-1), armR = makeArm(1);
    return { root, pelvis, torso, head, legL, legR, armL, armR };
  }

  function buildDrop(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.06, labels: [], fade: 1 };
    const st = {
      world: "moon", site: "apollo11", h: 10, air: true,
      run: false, done: null, t: 0, walk: true, camMode: "astronaut",
    };
    const u = {
      uN: { value: K.noiseBlock() },
      uHor: { value: new T.Vector3() },
      uZen: { value: new T.Vector3() },
      uSun: { value: SUNV },
      uInv: ctx.inv,
    };

    // Atmospheric / starfield backdrop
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
          c += (vec3(1., .95, .86) * 28. * smoothstep(.99962, .99982, s)) + uHor * .45 * pow(max(s, 0.), 22.) * step(.05, a);
          o = vec4(c, 1.);
        }`,
    })));
    const stars = K.stars(ctx.low ? 2600 : 4800, 17);
    stars.renderOrder = 1;
    back.add(stars);

    // Earthrise in the lunar sky!
    const earthrise = FX.createEarthGlobe({ radius: 1, low: ctx.low, rim: 1.25 });
    earthrise.group.position.set(14, 15, -125);
    earthrise.group.scale.setScalar(16.0);
    earthrise.setSun(new T.Vector3(-0.6, 0.35, 0.65));
    back.add(earthrise.group);

    // Real 3D displaced terrain mesh (240m x 240m, 128x128 or 144x144)
    const ARENA = 240, SEG = ctx.low ? 96 : 144;
    const tGeo = new T.PlaneGeometry(ARENA, ARENA, SEG, SEG);
    tGeo.rotateX(-Math.PI / 2);
    const terrU = {
      uN: { value: K.noiseBlock() },
      uA: { value: new T.Vector3(0.20, 0.20, 0.205) },
      uB: { value: new T.Vector3(0.42, 0.415, 0.405) },
      uHor: u.uHor,
      uSun: { value: SUNV },
      uAlb: { value: null },
      uHasAlb: { value: 0 },
      uUvOff: { value: new T.Vector2(0, 0) },
      uUvScl: { value: new T.Vector2(1, 1) },
      uDots: { value: Array.from({ length: 5 }, () => new T.Vector4(0, 0, 1, 0)) },
    };
    const terrain = new T.Mesh(tGeo, K.mat({
      uniforms: terrU,
      vertexShader: `
        out vec3 vW, vN; out vec2 vUv;
        void main(){
          vW = position;
          vN = normalize(normal);
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: K.NOISE + `
        in vec3 vW, vN; in vec2 vUv; out vec4 o;
        uniform sampler2D uAlb;
        uniform vec3 uA, uB, uHor, uSun;
        uniform float uHasAlb;
        uniform vec2 uUvOff, uUvScl;
        uniform vec4 uDots[5];
        void main(){
          vec2 p = vW.xz;
          float d = length(p - cameraPosition.xz);
          float f = exp(-d * 0.025);
          // Micro regolith bump perturbation
          float bx = (texture(uN, vec3(p * 0.55, 0.1)).b - 0.5) * 0.35 + (texture(uN, vec3(p * 2.7, 0.4)).b - 0.5) * 0.22;
          float bz = (texture(uN, vec3(p * 0.55 + 0.31, 0.2)).b - 0.5) * 0.35 + (texture(uN, vec3(p * 2.7 + 0.17, 0.5)).b - 0.5) * 0.22;
          vec3 N = normalize(vN + vec3(bx * f, 0., bz * f));
          float grain = 0.85 + 0.32 * (texture(uN, vec3(p * 1.9, 0.6)).a - 0.5) * f;
          float macroM = smoothstep(0.30, 0.72, fbm(vec3(p * 0.045, 0.9)));
          vec3 base = mix(uA, uB, macroM) * grain;
          if (uHasAlb > 0.5) {
            vec2 auv = uUvOff + vUv * uUvScl;
            vec3 alb = pow(texture(uAlb, clamp(auv, 0.0, 1.0)).rgb, vec3(2.2));
            float lum = dot(alb, vec3(0.3, 0.59, 0.11));
            base = mix(base, vec3(lum * 0.68 + 0.12) * grain, 0.72);
          }
          // Lommel-Seeliger-like regolith scattering + crisp solar shadows
          float ndl = max(dot(N, uSun), 0.);
          float sh = 1.0;
          for (int i = 0; i < 5; i++) {
            vec2 q = p - uDots[i].xy;
            sh *= 1. - uDots[i].w * smoothstep(1.3, 0.3, length(q) / uDots[i].z);
          }
          float lit = pow(ndl, 0.92) * 2.45 * sh + 0.055 + dot(uHor, vec3(0.33)) * 0.35;
          vec3 col = base * lit;
          float hasAir = step(0.05, dot(uHor, vec3(1.)));
          float fog = mix(smoothstep(85., 118., d), smoothstep(42., 116., d), hasAir);
          vec3 fogC = hasAir > 0.5 ? uHor : vec3(0.0);
          o = vec4(mix(col, fogC, fog), 1.);
        }`,
    }));
    front.add(terrain);

    // Instanced boulders seated accurately on terrain height
    const rnd = K.rng(19);
    const rockG = new T.IcosahedronGeometry(1, 2);
    const rp = rockG.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(rp, i);
      const k = 1 + 0.45 * K.noise(v.x * 1.4, v.y * 1.4, v.z * 1.4) + 0.22 * K.noise(v.x * 3.1, v.y * 3.1, v.z * 3.1);
      rp.setXYZ(i, v.x * k, v.y * k * 0.68, v.z * k);
    }
    rockG.computeVertexNormals();
    const ROCK_N = 160;
    const rockData = [];
    for (let i = 0; i < ROCK_N; i++) {
      const a = rnd() * 6.2832, d = 6 + 96 * Math.pow(rnd(), 1.25);
      const sc = 0.07 + 0.9 * Math.pow(rnd(), 4.2) * (1 + d * 0.015);
      rockData.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, sc, rx: rnd() * 3, ry: rnd() * 6, rz: rnd() });
    }
    const rocks = new T.InstancedMesh(rockG, lit([0.32, 0.32, 0.32], { spec: 0.1 }), ROCK_N);
    front.add(rocks);

    // Height sampler shared by terrain, rocks, tower, astronaut, dust
    let activeSampler = null;
    function procHeight(x, z) {
      const dist0 = Math.hypot(x, z);
      const flat = Math.min(1, Math.max(0, (dist0 - 3) / 10));
      return flat * (K.noise(x * 0.032, z * 0.032, 2.3) * 3.6 + K.noise(x * 0.09, z * 0.09, 5.1) * 0.9);
    }
    function sampleH(x, z) {
      return st.world === "moon" && activeSampler ? activeSampler.sampleHeight(x, z) : procHeight(x, z);
    }
    const tmpNorm = new T.Vector3();
    function sampleN(x, z) {
      if (st.world === "moon" && activeSampler) return activeSampler.sampleNormal(x, z, tmpNorm);
      const e = 1.0;
      return tmpNorm.set(procHeight(x - e, z) - procHeight(x + e, z), 2 * e, procHeight(x, z - e) - procHeight(x, z + e)).normalize();
    }

    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler();
    function rebuildTerrain() {
      const pos = tGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        pos.setY(i, sampleH(pos.getX(i), pos.getZ(i)));
      }
      pos.needsUpdate = true;
      tGeo.computeVertexNormals();
      if (st.world === "moon" && activeSampler && activeSampler.albedoTex) {
        terrU.uAlb.value = activeSampler.albedoTex;
        terrU.uHasAlb.value = 1;
        const ud = activeSampler.albedoTex.userData || {};
        if (ud.uvOffset) terrU.uUvOff.value.set(ud.uvOffset[0], ud.uvOffset[1]);
        if (ud.uvScale) terrU.uUvScl.value.set(ud.uvScale[0], ud.uvScale[1]);
      } else {
        terrU.uHasAlb.value = 0;
      }
      for (let i = 0; i < ROCK_N; i++) {
        const rd = rockData[i], ry = sampleH(rd.x, rd.z);
        rocks.setMatrixAt(i, m4.compose(
          new T.Vector3(rd.x, ry + rd.sc * 0.12, rd.z),
          q4.setFromEuler(e3.set(rd.rx, rd.ry, rd.rz)),
          new T.Vector3(rd.sc, rd.sc, rd.sc)
        ));
      }
      rocks.instanceMatrix.needsUpdate = true;
      tower.position.set(0, sampleH(0, 0), 0);
    }

    // Materials
    const steel = lit([0.46, 0.49, 0.54], { spec: 0.9 });
    const gold = lit([0.82, 0.62, 0.25], { spec: 1.0 });
    const white = lit([0.84, 0.84, 0.82], { spec: 0.28 });
    const grey = lit([0.30, 0.32, 0.36], { spec: 0.45 });
    const visor = lit([0.78, 0.52, 0.12], { glow: 0.22, spec: 1.4 });
    const lamp = lit([0.85, 0.95, 1.0], { glow: 2.2, spec: 0 });
    const mats = { steel, gold, white, grey, visor, lamp };

    // Drop gantry tower
    const tower = new T.Group();
    front.add(tower);
    const bar = (g, m, x, y, z, w, h, d) => {
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      g.add(b);
      return b;
    };
    function raise() {
      for (const c of tower.children) c.geometry.dispose();
      tower.clear();
      const h = st.h + 0.5;
      bar(tower, grey, 0, 0.08, 0, 1.4, 0.16, 1.4);
      for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) bar(tower, steel, x, h / 2, z, 0.075, h, 0.075);
      const n = Math.ceil(h);
      for (let i = 0; i < n; i++) {
        for (const z of [-0.36, 0.36]) {
          const b = bar(tower, steel, 0, i + 0.5, z, 1.22, 0.035, 0.035);
          b.rotation.z = (i % 2 ? 1 : -1) * 0.95;
        }
        if (i) bar(tower, i % 5 ? steel : gold, 0.55, i, 0.36, i % 5 ? 0.35 : 0.68, 0.055, 0.055);
      }
      bar(tower, steel, 1.15, st.h + 0.34, 0, 2.6, 0.095, 0.16);
      bar(tower, gold, 1.35, st.h + 0.24, 0, 0.32, 0.14, 0.20);
      bar(tower, gold, 2.15, st.h + 0.24, 0, 0.32, 0.14, 0.20);
    }

    const ball = new T.Mesh(new T.SphereGeometry(0.17, 32, 24), lit([0.62, 0.65, 0.72], { spec: 1.2 }));
    const fg = new T.PlaneGeometry(0.17, 0.64, 6, 24), fp = fg.attributes.position;
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i), y = fp.getY(i) / 0.32;
      const w = Math.max(0.05, Math.sqrt(Math.max(0, 1 - y * y)) * (y < -0.55 ? 0.35 : 1));
      fp.setXYZ(i, x * w, y * 0.32, 0.10 * y * y + 0.6 * Math.abs(x * w));
    }
    fg.computeVertexNormals();
    const feather = new T.Mesh(fg, lit([0.94, 0.92, 0.88], { spec: 0.15 }));
    const ghost = new T.Mesh(
      new T.TorusGeometry(0.26, 0.025, 12, 48),
      K.mat({
        uniforms: {}, transparent: true, depthWrite: false,
        vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "out vec4 o; void main(){ o = vec4(.4, 1.5, 1.1, .92); }",
      })
    );
    front.add(ball, feather, ghost);

    // Articulated lunar explorer astronaut
    const astro = makeAstronaut(mats);
    front.add(astro.root);
    const walkState = { x: -3.8, z: 4.5, yaw: 0.6, theta: 0.2, phase: 0, speed: 0, hop: null, lastFoot: 0 };
    const keys = new Set();

    // Ballistic lunar regolith dust plume particles (exact y = vy*t - 0.5*g*t^2)
    const DUST_N = ctx.low ? 140 : 280;
    const dustPos = new Float32Array(DUST_N * 3);
    const dustLife = new Float32Array(DUST_N);
    const dustPool = Array.from({ length: DUST_N }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1 }));
    let dustCursor = 0;
    const dustGeo = new T.BufferGeometry();
    dustGeo.setAttribute("position", new T.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute("aLife", new T.BufferAttribute(dustLife, 1));
    const dustPts = new T.Points(dustGeo, K.mat({
      transparent: true, depthWrite: false,
      uniforms: { uPx: { value: 6 } },
      vertexShader: `
        in float aLife; uniform float uPx; out float vA;
        void main(){
          vA = aLife;
          vec4 q = viewMatrix * modelMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * q;
          gl_PointSize = aLife > 0.01 ? clamp(uPx * (0.28 / max(-q.z, 0.5)), 1.5, 14.0) : 0.0;
        }`,
      fragmentShader: `
        in float vA; out vec4 o;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0 || vA <= 0.01) discard;
          o = vec4(vec3(0.58, 0.56, 0.52), vA * 0.55 * smoothstep(1.0, 0.15, d));
        }`,
    }));
    dustPts.frustumCulled = false;
    front.add(dustPts);

    function kickDust(x, y, z, n, energy) {
      for (let i = 0; i < n; i++) {
        const p = dustPool[dustCursor++ % DUST_N];
        const a = Math.random() * 6.2832, r = (0.4 + Math.random() * 1.4) * energy;
        p.x = x + Math.cos(a) * 0.12;
        p.y = y + 0.04;
        p.z = z + Math.sin(a) * 0.12;
        p.vx = Math.cos(a) * r;
        p.vy = (0.65 + Math.random() * 1.65) * energy;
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
    function look() {
      const c = LOOK[st.world], thin = st.air || !W().air ? 1 : 0;
      terrU.uA.value.set(c[0][0], c[0][1], c[0][2]);
      terrU.uB.value.set(c[1][0], c[1][1], c[1][2]);
      u.uHor.value.set(c[2][0], c[2][1], c[2][2]).multiplyScalar(thin);
      u.uZen.value.set(c[3][0], c[3][1], c[3][2]).multiplyScalar(thin);
      const dark = c[2][0] + c[2][1] < 0.1 || !thin;
      stars.visible = dark;
      earthrise.group.visible = st.world === "moon";
      rocks.material.uniforms.uC.value.setRGB(c[1][0], c[1][1], c[1][2]).multiplyScalar(0.88);
      for (const m of [steel, gold, white, grey, visor, rocks.material, ball.material, feather.material]) {
        m.uniforms.uAmb.value.setRGB(0.05 + u.uHor.value.x * 0.22, 0.05 + u.uHor.value.y * 0.22, 0.055 + u.uHor.value.z * 0.22);
      }
      rebuildTerrain();
    }

    async function loadSite(siteId) {
      st.site = siteId;
      activeSampler = await FX.loadLunarPatch(siteId, ARENA);
      if (st.world === "moon") rebuildTerrain();
    }
    S.ready = Promise.all([earthrise.ready, loadSite(st.site)]);
    raise(); reset(); look();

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
          set: (v) => { st.world = v; reset(); look(); },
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
          : st.world === "moon" && activeSampler
            ? L(activeSampler.spec.vi, activeSampler.spec.en)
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
      earthrise.update(t);
      const baseH = sampleH(0, 0);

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
                  kickDust(1.35, baseH, 0, 26, 1.5);
                  ctx.sound.thud(0.75);
                }
              }
            }
          }
        }
        if (A.t != null && B.t != null) { st.run = false; st.done = true; ctx.refresh(); }
      }

      // Astronaut manual steering or scenic auto-walk along the DEM craters
      let mx = 0, mz = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) mz -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) mz += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) mx -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) mx += 1;
      const manual = mx !== 0 || mz !== 0;
      const maxSpd = st.world === "moon" ? 2.4 : 1.9;
      let targetSpd = 0;
      if (manual) {
        const len = Math.hypot(mx, mz);
        mx /= len; mz /= len;
        walkState.x = K.clamp(walkState.x + mx * maxSpd * dt, -55, 55);
        walkState.z = K.clamp(walkState.z + mz * maxSpd * dt, -55, 55);
        const wantYaw = Math.atan2(mx, mz);
        let dy = wantYaw - walkState.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        walkState.yaw += dy * (1 - Math.exp(-8 * dt));
        targetSpd = maxSpd;
      } else if (st.walk && !walkState.hop) {
        walkState.theta += dt * 0.14;
        const rx = Math.cos(walkState.theta) * 9.5 + Math.sin(walkState.theta * 2) * 3.0;
        const rz = Math.sin(walkState.theta) * 9.5 + 2.0;
        const vx = rx - walkState.x, vz = rz - walkState.z;
        const dist = Math.hypot(vx, vz);
        if (dist > 0.01) {
          const step = Math.min(dist, (st.world === "moon" ? 1.85 : 1.45) * dt);
          walkState.x += (vx / dist) * step;
          walkState.z += (vz / dist) * step;
          const wantYaw = Math.atan2(vx, vz);
          let dy = wantYaw - walkState.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          walkState.yaw += dy * (1 - Math.exp(-5 * dt));
          targetSpd = st.world === "moon" ? 1.85 : 1.45;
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
          ctx.sound.thud(0.28);
        }
      }

      // Gravity-authentic bounding/loping gait animation
      const strideFreq = st.world === "moon" ? 2.5 : 3.8;
      walkState.phase += dt * strideFreq * (walkState.speed / 1.8 + 0.04);
      const ph = walkState.phase;
      const moveAmt = K.clamp(walkState.speed / 1.5, 0, 1);
      const bounce = st.world === "moon" && moveAmt > 0.1 && !walkState.hop
        ? Math.max(0, Math.sin(ph * 2)) * 0.24 * moveAmt
        : Math.abs(Math.sin(ph)) * 0.06 * moveAmt;
      const footEvent = Math.sin(ph * 2);
      if (moveAmt > 0.25 && !walkState.hop && footEvent < -0.82 && walkState.lastFoot >= -0.82) {
        kickDust(walkState.x - Math.sin(walkState.yaw) * 0.2, groundY, walkState.z - Math.cos(walkState.yaw) * 0.2, 7, st.world === "moon" ? 0.85 : 0.45);
      }
      walkState.lastFoot = footEvent;

      astro.root.position.set(walkState.x, groundY + (walkState.hop ? walkState.hop.y : 0) + bounce, walkState.z);
      astro.root.rotation.set(0, walkState.yaw, 0);
      astro.pelvis.position.y = 0.92 - 0.04 * moveAmt;
      astro.torso.rotation.x = 0.08 * moveAmt + nrm.z * 0.15;
      astro.torso.rotation.z = -nrm.x * 0.15 + Math.sin(ph) * 0.03 * moveAmt;
      astro.head.rotation.y = Math.sin(ph * 0.5) * 0.12;
      const swing = (st.world === "moon" ? 0.62 : 0.48) * moveAmt;
      if (walkState.hop) {
        astro.legL.hip.rotation.x = -0.35; astro.legL.knee.rotation.x = 0.65;
        astro.legR.hip.rotation.x = -0.18; astro.legR.knee.rotation.x = 0.45;
        astro.armL.sh.rotation.x = -0.9; astro.armR.sh.rotation.x = -0.75;
      } else {
        astro.legL.hip.rotation.x = Math.sin(ph) * swing;
        astro.legR.hip.rotation.x = -Math.sin(ph) * swing;
        astro.legL.knee.rotation.x = Math.max(0, -Math.cos(ph)) * 0.65 * moveAmt + 0.08;
        astro.legR.knee.rotation.x = Math.max(0, Math.cos(ph)) * 0.65 * moveAmt + 0.08;
        astro.armL.sh.rotation.x = -Math.sin(ph) * swing * 0.85;
        astro.armR.sh.rotation.x = Math.sin(ph) * swing * 0.85;
        astro.armL.elbow.rotation.x = -0.35 - 0.2 * moveAmt;
        astro.armR.elbow.rotation.x = -0.35 - 0.2 * moveAmt;
      }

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
      dustPts.material.uniforms.uPx.value = (cam.__h || 720) * 0.03;

      puff *= Math.exp(-dt * 2.5);
      ball.position.set(1.35, baseH + A.y + 0.17, 0);
      const sw = st.run && B.t == null && kr ? Math.min(1, st.t) : 0;
      feather.position.set(2.15 + 0.24 * sw * Math.sin(st.t * 2.6), baseH + B.y + (B.t != null ? 0.05 : 0.32), 0.1 * sw * Math.cos(st.t * 1.9));
      feather.rotation.set(B.t != null ? -1.5 : 0.5 * sw * Math.sin(st.t * 2.1), st.t * sw * 0.9, 0.7 * sw * Math.sin(st.t * 2.6 + 0.8));
      ghost.visible = st.world !== "earth" && (st.run || st.done) && C.t == null;
      ghost.position.set(1.35, baseH + C.y + 0.17, 0);

      // Soft ground contact shadows
      const D = terrU.uDots.value;
      const sh = (i, x, z, y, r, k) => {
        const dy = Math.max(0, y - sampleH(x, z));
        D[i].set(x - SUNV.x / SUNV.y * dy, z - SUNV.z / SUNV.y * dy, r * (1 + dy * 0.04), k * Math.exp(-dy * 0.06));
      };
      sh(0, 1.35, 0, baseH + A.y, 0.24, 0.85);
      sh(1, feather.position.x, 0, baseH + B.y, 0.22, 0.6);
      sh(2, walkState.x, walkState.z, astro.root.position.y, 0.52, 0.9);
      sh(3, 0, 0, baseH, 0.85, 0.58);
      D[4].set(1.35, 0, 0.45 + (1 - puff) * 1.8, -puff * 0.35);

      S.labels = [
        [ball.position, 0.46, L("Bi thép", "Steel ball")],
        [feather.position, 0.64, L("Lông chim", "Feather")],
        [atVec.set(walkState.x, astro.root.position.y + 1.88, walkState.z), 0.15, L("Phi hành gia", "Astronaut")],
      ];
      if (ghost.visible) S.labels.push([ghost.position, 0.45, L("Ở Trái Đất", "On Earth")]);

      if (st.camMode === "astronaut") {
        view({
          at: [walkState.x * 0.72, groundY + 1.45, walkState.z * 0.72],
          dist: 9.8, yaw: walkState.yaw * 0.2 + 0.55 + Math.sin(t * 0.11) * 0.15,
          pitch: 0.14, fov: 46, min: 3.2, max: 60, floor: groundY + 0.55,
        });
      } else {
        const c = st.h;
        view({
          at: [0.4, baseH + c * 0.46 + 0.8, 0],
          dist: 6.2 + c * 1.15, yaw: 0.38, pitch: 0.10, fov: 48, min: 3, max: 90, floor: baseH + 0.5,
        });
      }
    };

    S.state = st;
    return S;
  }

  /* ---------- Point Nemo 3D ascent -> photorealistic Earth orbit ---------- */
  const PIC = { moon: "moon_2k.jpg", mars: "mars_2k.jpg", jupiter: "jupiter_2k.webp" };
  const RIM = { moon: [0, 0, 0, 0], mars: [0.85, 0.46, 0.24, 0.48], jupiter: [0.82, 0.66, 0.45, 0.38] };

  function buildOrbit(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.08, labels: [], fade: 1 };
    const Cat = window.SkyFleetCatalog;
    const initShip = Cat ? Cat.loadSavedShip() : "elytra";
    const initShipDef = Cat ? Cat.getShip(initShip) : { id: "elytra", defaultMat: "titanium", defaultV: 1.0, scaleOrbit: 0.017 };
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
    back.add(K.stars(ctx.low ? 3200 : 5800, 14));

    // Photorealistic Earth globe + non-Earth textured globe
    const earth = FX.createEarthGlobe({ radius: 1, low: ctx.low, sunDir: sun });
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

    // Exhaust plume template shared by active orbiting vehicles
    const plumeGeo = new T.ConeGeometry(0.022, 0.16, 14);
    const plumeMat = K.mat({
      uniforms: {}, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: "out float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "in float vY; out vec4 o; void main(){ vec3 c = mix(vec3(1.0, 0.45, 0.12), vec3(0.45, 0.88, 2.0), vY); o = vec4(c * pow(1. - vY, 1.25), 1.); }",
    });
    const makePlume = (tailOffset) => {
      const pm = new T.Mesh(plumeGeo, plumeMat);
      pm.rotation.x = Math.PI;
      pm.position.set(0, tailOffset - 0.08, 0);
      return pm;
    };

    // Ship container builder (bow -> +Y in orbital frame, dorsal -> +Z toward camera)
    const hullCache = new Map();
    let extModRef = null;
    let shipTemplate = new T.Group();
    let activeTailOffset = -0.10;
    const hullFallback = new T.Group();
    hullFallback.add(
      new T.Mesh(new T.BoxGeometry(0.036, 0.075, 0.036), lit([0.85, 0.78, 0.62], { glow: 0.35 })),
      new T.Mesh(new T.BoxGeometry(0.18, 0.042, 0.004), lit([0.10, 0.26, 0.68], { glow: 0.55 }))
    );
    shipTemplate.add(hullFallback);

    const tip = new T.Mesh(new T.SphereGeometry(1, 20, 14), lit([1, 0.85, 0.42], { glow: 1.8 }));
    const pad = new T.Group();
    pad.add(shipTemplate.clone());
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
      const sDef = Cat ? Cat.getShip(sid) : { id: "elytra", kind: "skm", scaleOrbit: 0.017, tailZ: 7.75 };
      const mid = Cat ? Cat.getMaterial(matId || sDef.defaultMat).id : "titanium";
      const mDef = Cat ? Cat.getMaterial(mid) : null;

      let inner = null;
      let tailOffset = -0.10;
      if (sDef.kind === "rocket" && Cat) {
        const rObj = Cat.buildRocketGroup(T, sid, mDef, { linear: true, sunDir: sun, power: 0.72 });
        inner = rObj.group;
        const sc = sDef.scaleOrbit || 0.018;
        inner.scale.setScalar(sc);
        inner.rotation.set(Math.PI / 2, 0, 0);
        tailOffset = -rObj.tailZ * sc;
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
          const sc = sDef.scaleOrbit || 0.015;
          inner.scale.setScalar(sc);
          inner.rotation.set(Math.PI / 2, 0, 0);
          tailOffset = -(sDef.tailZ || 8.0) * sc;
        } catch (err) {
          console.warn("Hull load fallback:", sid, err);
        }
      }
      if (myJob !== shipJob) return;
      if (inner) {
        shipTemplate = new T.Group();
        shipTemplate.add(inner);
        activeTailOffset = tailOffset;
        pad.clear();
        pad.add(inner.clone());
        for (const sat of sats) {
          sat.g.clear();
          sat.g.add(inner.clone());
          sat.g.add(makePlume(activeTailOffset));
        }
      }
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
      const s = start(), g = shipTemplate.clone();
      g.add(makePlume(activeTailOffset));
      const c = cols[sats.length % cols.length];
      const rib = new FX.Ribbon(240, { width: 0.011, screenSpace: true, color: [c[0], c[1], c[2], 0.72], pulse: 0.35, pulseSpeed: 0.6, pulseFreq: 2.0 });
      front.add(g, rib.mesh);
      const sat = { s, g, rib, buf: new Float32Array(240 * 3), n: 0, live: true, kind: st.o.kind, k: 0, acc: 0 };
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
      if (st.phase === "nemo") return;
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

    let camD = 6;
    const shaftBuf = new Float32Array(6);
    S.frame = (dt, t, view, cam) => {
      if (S.fade < 1) S.fade = Math.min(1, S.fade + dt * 2.2);
      earth.group.rotation.y = 4.2 + t * 0.025;
      earth.update(t);
      otherBall.rotation.y = 4.2 + t * 0.02;
      arrows.visible = st.field;
      planRib.update(t, cam);
      shaftRib.update(t, cam);

      const sp = 1.05 * Math.max(1, Math.pow(r0(), 1.1));
      const shipScale = st.camFocus === "ship" ? 1.35 : Math.max(0.85, camD * 0.165);
      for (const o of sats) {
        o.rib.update(t, cam);
        if (!o.live) { o.k += dt; o.g.scale.setScalar(Math.max(0.001, 1 - o.k * 2.5)); continue; }
        P.swing(1, o.s, dt * sp);
        const d = Math.hypot(o.s.r[0], o.s.r[1]);
        o.g.position.set(o.s.r[0], o.s.r[1], 0);
        o.g.rotation.z = Math.atan2(o.s.v[1], o.s.v[0]) - Math.PI / 2;
        o.g.scale.setScalar(shipScale);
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
      pad.scale.setScalar(shipScale);
      const l = Math.hypot(sInit.v[0], sInit.v[1]) || 1, len = st.v / 0.9;
      tip.position.set(sInit.v[0] / l * len, r0() + sInit.v[1] / l * len, 0);
      tip.scale.setScalar(camD * 0.015);
      shaftBuf[0] = 0; shaftBuf[1] = r0(); shaftBuf[2] = 0;
      shaftBuf[3] = tip.position.x; shaftBuf[4] = tip.position.y; shaftBuf[5] = 0;
      shaftRib.setPoints(shaftBuf, 2, false);
      S.labels = (st.phase === "nemo" || st.camFocus === "ship") ? [] : [[tip.position, 0.12, L("Kéo để ngắm", "Drag to aim")]];

      if (st.camFocus === "ship") {
        const active = st.last && st.last.live ? st.last.g.position : pad.position;
        view({ at: [active.x, active.y, active.z], dist: 0.78, yaw: 0.36, pitch: 0.24, fov: 44, min: 0.38, max: 6 });
      } else {
        view({ at: [0, 0, 0], dist: camD * 1.25, yaw: 0, pitch: 0.0, fov: 42, min: 1.6, max: 60 });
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
