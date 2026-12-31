/* SKY-200: Relativistic gravity scenes. (The wormhole has its own file, worm.js, since SKY-251.)
   1) hole: Smooth Schwarzschild raymarched black hole with Doppler-beamed accretion disk,
      3D planetary/stellar tidal disruption (Roche limit spaghettification + molten magma cracks
      + twin S-shaped geodesic debris streams), and optional anti-aliased Ribbon guides. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, P = window.LabPhysics, FX = window.LabFX;
  const L = (vi, en) => ({ vi, en }), D2R = Math.PI / 180;
  const RAY = "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); d = p.xyz / p.w; gl_Position = vec4(position.xy, 0., 1.); }";
  /* the real sky in a direction: the Milky Way picture plus the catalogue stars, seam-safe */
  const FAR = `uniform sampler2D uSky, uStar; uniform mat3 uTurn;
      vec3 farB(vec3 dir, float band, float lo, float hi){
        vec3 n = uTurn * normalize(dir);
        vec2 c = vec2(.5 + atan(n.z, n.x) * .15915494, .5 + asin(clamp(n.y, -1., 1.)) * .31830989);
        vec2 c2 = vec2(fract(c.x + .5) - .5, c.y), dx = dFdx(c), dy = dFdy(c), ex = dFdx(c2), ey = dFdy(c2);
        if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
        float l = max(length(dx), length(dy)), w = clamp(l, lo, hi);
        if (l < 1e-7) { dx = vec2(w, 0.); dy = vec2(0., w); } else { dx *= w / l; dy *= w / l; }
        vec3 m = textureGrad(uSky, c, dx, dy).rgb, st = textureLod(uStar, c, 0.).rgb;
        return max(m * m * .22 - .0024, 0.) * .55 * band + st * st * 1.9;
      }
      vec3 far(vec3 dir, float band){ return farB(dir, band, 0., .004); }
`;
  const quad = (u, fs) => {
    const m = K.full(K.mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: RAY, fragmentShader: "in vec3 d; out vec4 o;" + fs }));
    m.renderOrder = -20; return m;
  };

  /* the real sky behind the hole: how to turn a direction in the scene into J2000 equatorial coordinates, so that
     the hole is first seen against a field of stars far from the galactic plane (a lensed bright band would draw rings
     round it that read as a fault) */
  function skyTurn() {
    const eq = (ra, dec) => new T.Vector3(Math.cos(dec) * Math.cos(ra), Math.sin(dec), -Math.cos(dec) * Math.sin(ra));
    const pole = eq(192.859 * D2R, 27.128 * D2R), centre = eq(266.405 * D2R, -28.936 * D2R);
    const galY = pole.clone().cross(centre);
    const at = (l, b) => centre.clone().multiplyScalar(Math.cos(b) * Math.cos(l)).addScaledVector(galY, Math.cos(b) * Math.sin(l)).addScaledVector(pole, Math.sin(b));
    // the first view: from yaw 2.05, pitch 0.34, looking at the hole
    const f = new T.Vector3(-Math.sin(2.05) * Math.cos(0.34), -Math.sin(0.34), -Math.cos(2.05) * Math.cos(0.34)).normalize();
    const r = f.clone().cross(new T.Vector3(0, 1, 0)).normalize(), up = r.clone().cross(f);
    const tilt = 0.42, f2 = at(75 * D2R, -64 * D2R), r0 = f2.clone().cross(pole).normalize(), u0 = r0.clone().cross(f2);
    const r2 = r0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(u0, -Math.sin(tilt));
    const u2 = u0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(r0, Math.sin(tilt));
    const scene = new T.Matrix4().makeBasis(r, up, f), sky = new T.Matrix4().makeBasis(r2, u2, f2);
    return new T.Matrix3().setFromMatrix4(sky.multiply(scene.transpose()));
  }
  /* the catalogue stars painted once onto a whole-sky picture (square root of the light), so that rays can be bent to them */
  let starPic = null;
  function starSky(width) {
    return starPic || (starPic = (async () => {
      const W = width, H = W / 2, px = new Uint8Array(W * H * 4);
      const get = (u) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      const sets = await Promise.all([get("./assets/stars/hip7.bin"), window.SkyPacks.fetch("./assets/films/data/hd/sky_faint.bin").then((r) => r.arrayBuffer()).catch(() => null)]);
      for (const buf of sets) {
        if (!buf) continue;
        const d = new DataView(buf), n = d.getUint32(4, true);
        for (let i = 0, o = 8; i < n; i++, o += 8) {
          const ra = (d.getInt16(o, true) / 100 + 180) / 360, dec = d.getInt16(o + 2, true) / 100 / 180, mag = d.getInt16(o + 4, true) / 1000, bv = d.getInt16(o + 6, true) / 1000;
          const col = K.hot(4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)));
          const light = Math.min(1.6, 0.85 * Math.pow(10, -0.27 * (mag - 2)));
          const x = ((0.5 - ra) % 1 + 1) % 1 * W - 0.5, y = (0.5 + dec) * H - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
          for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
            const w = (a ? fx : 1 - fx) * (b ? fy : 1 - fy), k = ((Math.min(H - 1, Math.max(0, y0 + b))) * W + ((x0 + a + W) % W)) * 4;
            for (let c = 0; c < 3; c++) { const old = (px[k + c] / 255) ** 2; px[k + c] = Math.round(255 * Math.sqrt(Math.min(1, old + col[c] * light * w))); }
            px[k + 3] = 255;
          }
        }
      }
      const t = new T.DataTexture(px, W, H, T.RGBAFormat);
      t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
      return t;
    })());
  }

  /* the Earth thrown at the hole (real day map), lit by the hot disc; as the tide works it, the crust breaks into
     glowing cracks and its matter is drawn out along the line to the hole */
  function makeDoomedPlanet(radius, low) {
    const group = new T.Group();
    const u = { uN: { value: K.noiseBlock() }, uDay: { value: K.map("earth-day", { sizes: ["2k"], color: [30, 60, 120] }) }, uCl: { value: K.map("earth-cloud", { linear: true, sizes: ["2k"] }) }, uSun: { value: new T.Vector3(1, 0, 0) }, uMelt: { value: 0 }, uT: { value: 0 } };
    group.add(new T.Mesh(new T.SphereGeometry(radius, low ? 64 : 112, low ? 48 : 80), K.mat({
      uniforms: u,
      vertexShader: K.NOISE + `
        uniform float uMelt; out vec3 vP, vN, vE; out vec2 vUv;
        void main(){
          vec3 n = normalize(position);
          // the tide pulls hardest on the two ends, and the broken crust is uneven
          float end = n.x * n.x, lump = texture(uN, n * .45 + .31).r - .5;
          vec3 p = position * (1. + uMelt * (lump * .4 * (.35 + end) + .10 * end * end * end));
          vP = n; vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(p, 1.); vE = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: K.NOISE + `
        in vec3 vP, vN, vE; in vec2 vUv; out vec4 o; uniform sampler2D uDay, uCl; uniform vec3 uSun; uniform float uMelt, uT;
        void main(){
          vec3 N = normalize(vN), V = normalize(vE), S = normalize(uSun);
          float mu = max(dot(N, S), 0.), end = vP.x * vP.x;
          float cl = smoothstep(.1, .9, texture(uCl, vUv).r) * (1. - uMelt);
          vec3 alb = mix(texture(uDay, vUv).rgb, vec3(.8), cl);
          vec3 light = vec3(1.5, 1.08, .72) * (smoothstep(-.1, .25, dot(N, S)) * mu * 1.7) + vec3(.012, .016, .03);
          alb = mix(alb, vec3(.035, .022, .018), smoothstep(.05, .7, uMelt));
          vec3 c = alb * light;
          c += vec3(.12, .28, .75) * pow(1. - max(dot(N, V), 0.), 3.) * (.3 + mu) * (1. - uMelt);
          // a dark crust in a few big plates; the hot inside shows only in the seams, wider towards the stretched ends
          vec3 q = vP + (texture(uN, vP * .33).rgb - .5) * .45;
          float a = abs(texture(uN, q * .15 + .2).r - .5), b = abs(texture(uN, q * .26 + .6).r - .5);
          float wide = .022 + .07 * uMelt * end;
          float crack = max(1. - smoothstep(wide * .3, wide, a), .55 * (1. - smoothstep(wide * .2, wide * .8, b)));
          float open = smoothstep(0., .5, uMelt * (.6 + .8 * end));
          float T = crack * open;
          c *= 1. - .5 * open;
          c += T * mix(vec3(1.7, .18, .01), vec3(4.5, 2.0, .4), smoothstep(.4, 1., T) * (.4 + .6 * end));
          c += vec3(.5, .05, .004) * pow(1. - max(dot(N, V), 0.), 2.) * uMelt;
          o = vec4(c, 1.);
        }`,
    })));
    return {
      group, ready: Promise.all([u.uDay.value.userData.ready, u.uCl.value.userData.ready]),
      setSun(v) { u.uSun.value.copy(v).normalize(); }, setMelt(m) { u.uMelt.value = m; }, update(t) { u.uT.value = t; },
    };
  }

  /* ---------- black hole & planetary tidal disruption ---------- */
  const HOLES = { stellar: [10, L("10 Mặt Trời", "10 Suns")], sgr: [4.3e6, L("Sgr A*", "Sgr A*")], m87: [6.5e9, L("M87*", "M87*")] };

  function buildHole(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.007, labels: [], fade: 1 };
    const st = {
      hole: "sgr", what: "planet", bodyType: "earth",
      r: 12.2, v: 0.21, a: 74, far: false, disc: true, guides: false, camMode: "overview",
      run: false, end: "", torn: false, shedAcc: 0,
    };
    const u = {
      uInv: ctx.inv,
      uSky: { value: null },
      uStar: { value: new T.DataTexture(new Uint8Array(4), 1, 1) },
      uTurn: { value: skyTurn() },
      uCam: { value: new T.Vector3() },
      uT: { value: 0 },
      uDisc: { value: 1 },
      uN: { value: K.noiseBlock() },
    };
    u.uStar.value.needsUpdate = true;

    /* Schwarzschild ray tracer (lengths in Rs). Light paths: d2x/dl2 = -1.5 h^2 x / r^5, which holds the exact
       orbit equation, so the shadow (critical impact 2.6 Rs) and the images of the far side come out of it. The thin
       disc starts at the last stable orbit (3 Rs); its gas turns at the Kepler speed, its temperature follows the
       thin-disc law r^-3/4 (1 - sqrt(3/r))^1/4, and what is seen is shifted by g = Doppler x sqrt(1 - Rs/r):
       colour of a body at g T, brightness as g^4 (compressed for the screen). The peak colour, the exposure and the
       fine structure of the gas are chosen by eye. The stars behind are the real ones, bent by the same paths. */
    back.add(quad(u, K.NOISE + FAR + `
      uniform vec3 uCam; uniform float uT, uDisc;
      vec3 heat(float t){        // deep red, orange, amber, white-yellow (grading chosen by eye)
        vec3 c = mix(vec3(.16, .006, .001), vec3(.80, .13, .004), smoothstep(.16, .42, t));
        c = mix(c, vec3(1.08, .45, .045), smoothstep(.40, .70, t));
        c = mix(c, vec3(1.12, .86, .44), smoothstep(.68, 1.02, t));
        return mix(c, vec3(1.06, 1.03, .92), smoothstep(1.0, 1.45, t));
      }
      /* streaks drawn out along the orbit: fine in radius, long in angle */
      float streaks(float R, float an){
        vec2 cs = vec2(cos(an), sin(an));
        float warp = texture(uN, vec3(R * .093, cs * .21)).r - .5;
        float x = R + warp * 1.3;
        float a = texture(uN, vec3(x * .41, cs * .23 + .11)).r;
        float b = texture(uN, vec3(x * 1.13 + .37, cs * .51)).b;
        float c = texture(uN, vec3(x * 2.87 + .71, cs * 1.19 + .53)).b;
        float e = texture(uN, vec3(x * 7.3 + .19, cs * 2.6 + .29)).a;
        return (a - .5) * .9 + (b - .5) * .8 + (c - .5) * .65 + (e - .5) * .35;
      }
      void main(){
        vec3 p = uCam, v = normalize(d), sum = vec3(0.);
        float h2 = dot(cross(p, v), cross(p, v)), pass = 1.;
        bool in1 = false;
        int hits = 0;
        vec3 q;
        // no jitter near the critical rays: there it would decide at random who falls in and draw dotted arcs
        float j = mix(.5, dith(gl_FragCoord.xy), smoothstep(9., 14., h2));
        for (int i = 0; i < STEPS; i++) {
          float r = length(p);
          if (r < 1.0) { in1 = true; break; }
          if (r > 32. && dot(p, v) > 0.) break;
          float s = clamp(0.105 * (r - 0.78), 0.028, 2.2) * (i == 0 ? 0.45 + j * 0.6 : 1.0);
          vec3 a = -1.5 * h2 * p / (r * r * r * r * r);
          q = p; v += a * s * 0.5; p += v * s; r = length(p);
          v += -1.5 * h2 * p / (r * r * r * r * r) * s * 0.5;
          if (uDisc > 0.01 && q.y * p.y < 0.) {
            vec3 c = mix(q, p, q.y / (q.y - p.y));
            float R = length(c.xz);
            hits++;                       // every pass through the disc's plane counts, on the gas or not
            if (R > 3.0 && R < 13. && (hits < 2 || (hits == 2 && h2 > 6.9))) {
              float w = .7071 / pow(R, 1.5);
              float an = atan(c.z, c.x);
              // two copies of the pattern take over from each other, so the shear never winds them up
              float T0 = 34., f1 = fract(uT / T0), f2 = fract(uT / T0 + .5), k1 = 1. - abs(2. * f1 - 1.);
              float turb = streaks(R, an - w * 3.8 * (f1 - .5) * T0 - uT * .02) * k1
                         + streaks(R + 3.7, an - w * 3.8 * (f2 - .5) * T0 + 2.4) * (1. - k1);
              turb /= sqrt(k1 * k1 + (1. - k1) * (1. - k1));
              float band = smoothstep(3.0, 3.2, R) * smoothstep(11.5, 5.0, R);
              float dens = band * clamp(.72 + .9 * turb + .55 * turb * turb, .08, 1.9);
              vec3 dirv = vec3(-c.z, 0., c.x) / R;
              float be = min(0.85, sqrt(0.5 / max(R - 1., 0.15)));
              float D = sqrt(1. - be * be) / max(0.22, 1. + be * dot(dirv, normalize(v)));
              float g = D * sqrt(max(0.01, 1. - 1. / R));
              float seen = g * pow(3.7 / R, .85) * (1. + .12 * turb);
              float bright = 1.25 * pow(3.7 / R, 1.7) * pow(g, 3.2) * smoothstep(3.0, 3.6, R);
              sum += pass * heat(seen) * dens * bright * uDisc;
              pass *= 1. - clamp(1.15 * dens * uDisc, 0., 0.97);
            }
          }
        }
        // the sky kept very faint (the exposure is the disc's), softened where the bending stretches it
        vec3 c = in1 || (length(p) < 6. && dot(p, v) < 0.) ? vec3(0.) : farB(v, .006, .0025, .05) * .7;
        o = vec4(sum + c * pass, 1.);
      }`.replace("STEPS", ctx.low ? "130" : K.tier === 2 ? "240" : "190")));

    // Invisible occluder sphere matching the black hole shadow
    const hide = new T.Mesh(new T.SphereGeometry(1.0, 48, 32), new T.MeshBasicMaterial({ colorWrite: false }));
    hide.renderOrder = -5;
    front.add(hide);

    // Optional smooth anti-aliased Ribbon guides (1.5 Rs photon, 3 Rs ISCO, predicted geodesic, trail)
    const makeRing = (r, col) => {
      const pts = [];
      for (let i = 0; i <= 96; i++) pts.push([Math.cos(i / 96 * 6.2832) * r, 0, Math.sin(i / 96 * 6.2832) * r]);
      const rib = new FX.Ribbon(98, { width: 0.008, screenSpace: true, color: col });
      rib.setPoints(pts, pts.length, true);
      front.add(rib.mesh);
      return rib;
    };
    const photonRing = makeRing(1.5, [1.6, 1.25, 0.42, 0.5]);
    const iscoRing = makeRing(3.0, [0.35, 1.5, 1.0, 0.45]);
    const NP = 360;
    const planRib = new FX.Ribbon(NP, { width: 0.010, screenSpace: true, color: [1.5, 1.5, 1.5, 0.35], pulse: 0.45, pulseSpeed: 0.35, pulseFreq: 2.5 });
    const trailRib = new FX.Ribbon(NP, { width: 0.012, screenSpace: true, color: [0.4, 1.65, 1.15, 0.85] });
    front.add(planRib.mesh, trailRib.mesh);

    // 3D bodies: Earth-like planet, boiling Star, glowing Clock probe
    const planet = makeDoomedPlanet(0.52, ctx.low);
    front.add(planet.group);
    const starObj = new K.Star();
    starObj.set({ R: 0.58, K: 5600, gain: 3.4, glow: 0.9, dot: 0, spot: 1, cell: 1.2 });
    front.add(starObj.g);
    const dot = new K.Star();
    dot.set({ R: 0.12, col: [0.6, 1, 0.85], gain: 4, glow: 0.45, dot: 0.9, dotS: 0.055, spot: 0 });
    front.add(dot.g);

    // Continuous Twin S-shaped Tidal Debris Stream Particles
    const NS = ctx.low ? 2600 : 7000;
    const sg = new T.BufferGeometry();
    const sp = new Float32Array(NS * 3);
    const sc = new Float32Array(NS * 3);
    const ss = new Float32Array(NS);
    sg.setAttribute("position", new T.BufferAttribute(sp, 3));
    sg.setAttribute("aCol", new T.BufferAttribute(sc, 3));
    sg.setAttribute("aSz", new T.BufferAttribute(ss, 1));
    const sd = new Float32Array(NS * 3);
    sg.setAttribute("aDir", new T.BufferAttribute(sd, 3));
    const cloud = new T.Points(sg, K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uPx: { value: 6 } },
      vertexShader: `
        in vec3 aCol, aDir; in float aSz; uniform float uPx; out vec3 vC; out vec2 vDir;
        void main(){
          vC = aCol;
          vec4 q = viewMatrix * modelMatrix * vec4(position, 1.), q2 = viewMatrix * modelMatrix * vec4(position + aDir * .05, 1.);
          gl_Position = projectionMatrix * q;
          vec4 c2 = projectionMatrix * q2;
          vec2 a = c2.xy / c2.w - gl_Position.xy / gl_Position.w; a.x *= projectionMatrix[1][1] / projectionMatrix[0][0];
          vDir = normalize(vec2(a.x, -a.y) + 1e-6);
          gl_PointSize = aSz > 0.01 ? clamp(aSz * uPx * 3.0 / max(-q.z, 0.5), 2.0, 56.0) : 0.0;
        }`,
      fragmentShader: `
        in vec3 vC; in vec2 vDir; out vec4 o;
        void main(){
          vec2 c = (gl_PointCoord - 0.5) * 2.0;
          float along = dot(c, vDir), across = dot(c, vec2(-vDir.y, vDir.x));
          float g = exp(-along * along * 4.5 - across * across * 38.) + .12 * exp(-dot(c, c) * 5.);
          if (dot(c, c) > 1.0 || g < .004) discard;
          o = vec4(vC * g * .7, g * .7);
        }`,
    }));
    cloud.frustumCulled = false;
    front.add(cloud);

    const bits = [];
    let bitCursor = 0;
    /* the stream: a chain of pieces of the planet, set free together where the tide wins, each then falling on its own
       path (a small spread of angular momentum and radial speed across the body); the ribbon through them is drawn */
    const NQ = 220, chain = [];
    const qPos = new Float32Array(NQ * 6), qData = new Float32Array(NQ * 8), qIdx = [];
    for (let i = 0; i < NQ - 1; i++) { const a = i * 2; qIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const qg = new T.BufferGeometry();
    qg.setAttribute("position", new T.BufferAttribute(qPos, 3));
    qg.setAttribute("aD", new T.BufferAttribute(qData, 4));
    qg.setIndex(qIdx);
    const streamU = { uN: u.uN, uT: u.uT };
    const stream = new T.Mesh(qg, K.mat({
      transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: streamU,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: "in vec4 aD; out vec4 vD; void main(){ vD = aD; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }",
      fragmentShader: K.NOISE + `
        in vec4 vD; out vec4 o; uniform float uT;
        void main(){
          float l = vD.y, thin = vD.z, seen = vD.w;               // along (-1..1), how thin, frequency ratio seen
          float n = texture(uN, vec3(l * 2.1, .37, uT * .02)).r, f = texture(uN, vec3(l * 3.1 - uT * .1, vD.x * .22, .6)).b;
          float x = vD.x + (f - .5) * .9 + (n - .5) * .5;         // ragged edges, a wandering middle
          float body = 1.35 * exp(-x * x * 4.) * (1. - smoothstep(.7, 1., abs(vD.x))) * (1. - smoothstep(.55, 1., abs(l)));
          float clump = .5 + 1.7 * smoothstep(.38, .68, texture(uN, vec3(l * 5.4 + .3, vD.x * .18, uT * .04)).r);
          float outer = smoothstep(.05, .8, l);                   // the far arm spreads out into the disc
          float heat = clamp(1. - .6 * abs(x) - .25 * thin + .9 * (f - .5), 0., 1.) * mix(1., .55, outer);
          vec3 c = mix(vec3(.62, .09, .004), vec3(1.35, .46, .045), smoothstep(.2, .7, heat));
          c = mix(c, vec3(2.3, 1.4, .55), smoothstep(.75, 1., heat) * (1. - outer));
          // gravitational redshift and beaming: the light falls off steeply and turns deep red
          float k = smoothstep(.6, 1.02, seen);
          c = mix(vec3(.62, .018, .0), c, k) * min(2.6, 2.1 * pow(seen, 3.6));
          float a = clamp(body * clump, 0., 1.) * mix(1., .6, thin) * mix(1., .55, outer) * (.25 + .75 * k);
          o = vec4(c * a, a * .85 * k);
        }`,
    }));
    stream.frustumCulled = false; stream.visible = false; stream.renderOrder = 3;
    front.add(stream);
    function breakUp(c) {
      chain.length = 0;
      for (let i = 0; i < NQ; i++) {
        const l = i / (NQ - 1) * 2 - 1;
        chain.push({ r: Math.max(1.08, c.r + l * 0.55), phi: c.phi, pr: c.pr + l * 0.040, L: c.L * (1 + l * 0.13), E: c.E, tau: 0, t: 0, light: false });
      }
    }
    const qa = new T.Vector3(), qb = new T.Vector3(), qt = new T.Vector3(), qe = new T.Vector3();
    function drawStream(cam) {
      stream.visible = chain.length > 0 && st.what === "planet";
      if (!stream.visible) return;
      for (let i = 0; i < NQ; i++) {
        const p = chain[i], a = chain[Math.max(0, i - 1)], b = chain[Math.min(NQ - 1, i + 1)], l = i / (NQ - 1) * 2 - 1;
        const at = posOf(p); qa.set(...posOf(a)); qb.set(...posOf(b));
        qt.subVectors(qb, qa);
        const gap = qt.length() / 2;
        qe.set(cam.position.x - at[0], cam.position.y - at[1], cam.position.z - at[2]).normalize();
        qt.cross(qe).normalize();
        // the same matter over a longer length makes a narrower stream
        const thin = K.clamp(1 - Math.sqrt(0.012 / Math.max(gap, 0.005)), 0, 1);
        const gone = p.r <= 1.03 || a.r <= 1.03 || b.r <= 1.03 || gap > 0.9;
        // narrow while the pieces are still close together; the far arm fans out only as it is drawn out
        const w = gone ? 0 : 0.44 * K.clamp(gap / 0.03, 0.4, 1) * (1 - 0.55 * thin) * (l > 0 ? 1 + 3.2 * l * l * K.clamp(thin * 2.5, 0, 1) : 1 - 0.6 * l * l);
        // frequency seen over frequency sent: the depth in the well and the motion towards or away from the eye
        const sl = gone ? 0 : P.slow(p.r), be = Math.min(0.75, Math.sqrt(0.5 / Math.max(p.r - 1, 0.2)));
        const turn = p.L >= 0 ? 1 : -1, toEye = turn * (-Math.sin(p.phi) * qe.x - Math.cos(p.phi) * qe.z);
        const seen = sl * Math.sqrt(1 - be * be) / Math.max(0.3, 1 - be * toEye * 0.6);
        for (let s2 = 0; s2 < 2; s2++) {
          const k = i * 2 + s2, side = s2 ? 1 : -1;
          qPos[k * 3] = at[0] + qt.x * w * side; qPos[k * 3 + 1] = at[1] + qt.y * w * side; qPos[k * 3 + 2] = at[2] + qt.z * w * side;
          qData[k * 4] = side; qData[k * 4 + 1] = l; qData[k * 4 + 2] = thin; qData[k * 4 + 3] = seen;
        }
      }
      qg.attributes.position.needsUpdate = true; qg.attributes.aD.needsUpdate = true;
    }
    let core = null, trailN = 0;
    const trailBuf = new Float32Array(NP * 3);

    const kg = () => HOLES[st.hole][0] * P.SUN;
    const unit = () => P.rs(kg()) / P.C;
    const tideInfo = () => {
      if (st.what === "star") return P.tide(kg());
      if (st.what === "planet") return st.bodyType === "jupiter"
        ? P.rocheBody(kg(), P.JUPITER_KG, P.JUPITER_R)
        : P.rocheBody(kg(), P.EARTH_KG, P.EARTH_R);
      return { at: 0, size: 0 };
    };
    const isLight = () => st.what === "light";
    const posOf = (s) => [Math.cos(s.phi) * s.r, 0, -Math.sin(s.phi) * s.r];
    const begin = () => P.thrown(st.r, st.v, st.a * D2R, isLight());

    const planBuf = new Float32Array(NP * 3);
    function predict() {
      const s = begin(), pts = [];
      st.end = "";
      for (let i = 0; i < 40000; i++) {
        if (i % 12 === 0 && pts.length < NP) pts.push(posOf(s));
        P.ride(s, P.hstep(s.r) * (isLight() ? 1 : 1.25));
        if (s.r < 1.001) { st.end = "in"; break; }
        if (s.r > 60) { st.end = "out"; break; }
        if (s.phi > 18.85) { st.end = "orbit"; break; }
      }
      if (!st.end) st.end = "orbit";
      let n = 0;
      for (const q of pts) { planBuf[n * 3] = q[0]; planBuf[n * 3 + 1] = q[1]; planBuf[n * 3 + 2] = q[2]; n++; }
      planRib.setPoints(planBuf, n, false);
    }

    function clearBits() {
      bits.length = 0; bitCursor = 0; chain.length = 0; stream.visible = false;
      ss.fill(0);
      sg.attributes.aSz.needsUpdate = true;
    }

    function spawnTidalParticles(c, count, intensity) {
      const bRad = st.what === "star" ? 0.58 : 0.48;
      const isPlanet = st.what === "planet";
      for (let i = 0; i < count; i++) {
        // Alternate inner (Lagrange L1 -> spirals in & shock-heats) and outer (L2 -> flung outward tail)
        const lobe = i % 2 === 0 ? -1 : 1;
        const spread = (Math.random() - 0.5) * 2;
        const rr = Math.max(1.06, c.r + lobe * bRad * (0.45 + Math.random() * 0.85));
        const dphi = spread * 0.032;
        const kind = Math.random(); // atmosphere vs crust/magma vs hot core
        const vScale = rr / Math.max(c.r, 1.05);
        const p = {
          s: {
            r: rr,
            phi: c.phi + dphi,
            pr: c.pr + lobe * (0.012 + Math.random() * 0.018) * intensity,
            L: c.L * (0.94 + Math.random() * 0.12) * Math.pow(vScale, 0.85),
            E: c.E,
            tau: 0, t: 0, light: false,
          },
          yOff: (Math.random() - 0.5) * (Math.random() + 0.15) * bRad * 0.55,
          vy: (Math.random() - 0.5) * 0.08,
          kind: isPlanet ? (kind < 0.25 ? "atmo" : kind < 0.72 ? "magma" : "core") : "star",
          sz: 0.75 + Math.random() * 1.45,
          life: 1.0,
        };
        if (bits.length < NS) bits.push(p);
        else { bits[bitCursor++ % NS] = p; }
      }
    }

    function reset() {
      st.run = false; core = null; clearBits();
      trailN = 0; trailRib.setPoints(trailBuf, 0, false);
      st.torn = false; st.said = false; st.shedAcc = 0;
      planet.setMelt(0);
    }

    function go() {
      reset();
      core = begin();
      st.run = true;
      st.trailAt = 0;
      ctx.sound.whoosh();
      ctx.refresh();
    }

    const mw = K.map("sky_mw", { linear: true, sizes: ["2k", "4k"] });
    u.uSky.value = mw;
    S.ready = Promise.all([mw.userData.ready, starSky(K.tier === 0 ? 2048 : 4096).then((t) => { u.uStar.value = t; if (K.touch) K.touch(); }), planet.ready]);
    predict();
    // Auto-start dramatic planetary tidal disruption immediately upon opening!
    go();

    const redo = (f) => (v) => { f(v); reset(); predict(); go(); };

    S.onChapter = (chapter) => {
      if (!chapter) return;
      if (chapter.cam === "overview" || chapter.cam === "chase") st.camMode = chapter.cam;
      const throwPlanet = (hole) => redo(() => Object.assign(st, { hole, what: "planet", r: 12.2, v: 0.21, a: 74 }))();
      if (chapter.do === "tear") throwPlanet("sgr");
      else if (chapter.do === "swallow") throwPlanet("m87");
      else if (chapter.do === "clock") redo(() => Object.assign(st, { hole: "sgr", what: "clock", r: 8, v: 0, a: 90, far: true }))();
      ctx.refresh();
    };

    S.controls = () => [
      {
        type: "seg", label: L("Hố đen", "Black hole"),
        get: () => st.hole,
        set: redo((v) => { st.hole = v; }),
        options: Object.entries(HOLES).map(([k, v]) => [k, v[1]]),
      },
      {
        type: "seg", label: L("Ném", "Throw"),
        get: () => st.what,
        set: redo((v) => {
          st.what = v;
          if (v === "planet") { st.r = 12.2; st.v = 0.21; st.a = 74; }
          else if (v === "star") { st.r = 10.5; st.v = 0.24; st.a = 78; }
          else { st.r = 8.0; st.v = 0.27; st.a = 90; }
        }),
        options: [
          ["planet", L("Hành tinh", "Planet")],
          ["star", L("Ngôi sao", "Star")],
          ["clock", L("Đồng hồ", "Clock")],
          ["light", L("Tia sáng", "Light")],
        ],
      },
      {
        type: "seg", label: L("Thử nhanh", "Try"),
        get: () => "",
        set: redo((v) => {
          if (v === "tear") { st.r = 12.2; st.v = 0.21; st.a = 74; }
          else if (v === "fall") { st.v = 0; st.a = 90; }
          else if (v === "circle") { st.r = Math.max(4, st.r); st.v = Math.round(P.circV(st.r) * 1000) / 1000; st.a = 90; }
          else { st.r = 12; st.v = 0.21; st.a = 88; }
        }),
        options: [["tear", L("Xé thủy triều", "Tidal tear")], ["fall", L("Rơi thẳng", "Straight in")], ["circle", L("Vòng tròn", "Circle")], ["rose", L("Hoa thị", "Rosette")]],
      },
      {
        type: "seg", label: L("Góc máy", "Camera"),
        get: () => st.camMode,
        set: (v) => { st.camMode = v; },
        options: [["overview", L("Toàn cảnh", "Overview")], ["chase", L("Theo sát", "Chase body")]],
      },
      {
        type: "range", label: L("Thả từ", "Start at"), min: 1.8, max: 16, step: 0.1,
        get: () => st.r, set: redo((v) => { st.r = v; }),
        fmt: (v, n) => n(v, 1) + " Rₛ",
      },
      {
        type: "range", label: L("Tốc độ ném", "Speed"), min: 0, max: 0.95, step: 0.005, off: isLight(),
        get: () => (isLight() ? 0.95 : st.v), set: redo((v) => { st.v = v; }),
        fmt: (v, n) => (isLight() ? "c" : n(st.v, 2) + " c"),
      },
      {
        type: "range", label: L("Hướng ném", "Direction"), min: 0, max: 180, step: 1,
        get: () => st.a, set: redo((v) => { st.a = v; }),
        fmt: (v) => v + "°",
      },
      {
        type: "seg", label: L("Tính giờ theo", "Watch by"),
        get: () => (st.far ? "far" : "own"),
        set: (v) => { st.far = v === "far"; if (st.run) go(); },
        options: [["own", L("Đồng hồ rơi", "Falling clock")], ["far", L("Người đứng xa", "Far observer")]],
      },
      { type: "check", label: L("Đĩa khí nóng", "Hot gas disc"), get: () => st.disc, set: (v) => { st.disc = v; } },
      { type: "check", label: L("Đường quỹ đạo", "Orbit guides"), get: () => st.guides, set: (v) => { st.guides = v; } },
      { type: "btn", main: true, label: st.run ? L("Ném lại", "Throw again") : L("Ném", "Throw"), act: go },
      ctx.storyButton("hole"),
    ];

    const dur = (s, n) => {
      const a = Math.abs(s);
      const k = a < 0.001 ? [a * 1e6, 0, "µs", "µs"] : a < 1 ? [a * 1000, 2, "mili giây", "ms"] : a < 120 ? [a, 1, "giây", "s"] : a < 7200 ? [a / 60, 1, "phút", "min"] : a < 172800 ? [a / 3600, 1, "giờ", "h"] : [a / 86400, 1, "ngày", "days"];
      return L(n(k[0], k[1]) + " " + k[2], n(k[0], k[1]) + " " + k[3]);
    };

    S.read = (n) => {
      const s = core, r = s ? s.r : st.r, sl = P.slow(r), W = tideInfo();
      const far = s ? dur(s.t * unit(), n) : null, own = s ? dur(s.tau * unit(), n) : null;
      const inn = s && s.r <= 1.03;
      const e = { in: L("Sẽ rơi vào hố đen", "It will fall in"), out: L("Sẽ thoát ra ngoài", "It will get away"), orbit: L("Sẽ bay quanh hố đen", "It will stay in orbit") }[st.end];
      const big = !s ? e
        : st.torn ? (st.what === "planet" ? L("Hành tinh bị xé thành hai dải plasma", "Planet torn into twin tidal streams") : L("Ngôi sao bị xé thành dải khí", "The star is torn into a stream"))
          : inn ? (st.far ? L("Với người đứng xa, nó mờ dần và dừng ở mép", "For the far observer it fades at the edge") : L("Đã qua chân trời sự kiện", "Past the event horizon"))
            : isLight() ? e : L("Đồng hồ rơi " + own.vi + ", xa " + far.vi, "Falling " + own.en + ", far " + far.en);
      const why = (st.what === "planet" || st.what === "star")
        ? (W.at > 1
          ? L(`Giới hạn Roche xé ${st.what === "planet" ? "Trái Đất" : "sao"} ở ~${n(W.at, 1)} Rₛ (thời gian/kích thước hiển thị phóng đại để dễ quan sát).`, `Roche limit tears ${st.what === "planet" ? "Earth" : "star"} apart at ~${n(W.at, 1)} Rₛ (visual size exaggerated).`)
          : L("Hố đen siêu nặng này lớn đến mức nuốt trọn thiên thể trước khi kịp xé nát.", "This supermassive black hole swallows the body whole before tidal forces can tear it."))
        : L("Bật Đường quỹ đạo để xem vành photon 1,5 Rₛ và quỹ đạo tròn bền cuối cùng 3 Rₛ.", "Enable Orbit guides to show the 1.5 Rₛ photon ring and 3 Rₛ ISCO.");
      return {
        big, why,
        lines: [
          ["Rₛ = 2GM / c²", P.rs(kg()) > 1e9 ? n(P.rs(kg()) / 1e9, 1) + (ctx.lang() === "vi" ? " triệu km" : "M km") : n(P.rs(kg()) / 1000, 1) + " km"],
          ["r", n(r, 2) + " Rₛ"],
          [L("Giới hạn Roche", "Roche limit"), W.at > 0 ? n(W.at, 1) + " Rₛ" : "–"],
          [L("Đồng hồ √(1 − Rₛ/r)", "Clock √(1 − Rₛ/r)"), "× " + n(sl, 3)],
          [L("Hạt vật chất", "Debris particles"), String(bits.length)],
        ],
      };
    };

    const bodyPos = new T.Vector3();
    S.frame = (dt, t, view, cam) => {
      u.uT.value = t;
      u.uDisc.value += ((st.disc ? 1 : 0) - u.uDisc.value) * Math.min(1, dt * 3);
      photonRing.mesh.visible = iscoRing.mesh.visible = planRib.mesh.visible = st.guides;
      trailRib.mesh.visible = st.guides || st.what === "clock" || st.what === "light";
      photonRing.update(t, cam); iscoRing.update(t, cam); planRib.update(t, cam); trailRib.update(t, cam);

      const W = tideInfo();
      if (core && st.run) {
        const adv = dt * (isLight() ? 4.5 : 5.2);
        let left = adv, iter = 0;
        while (left > 1e-6 && iter++ < 600 && core.r > 0.02 && core.r < 70) {
          let h = Math.min(P.hstep(core.r) * 0.65, left);
          if (st.far && core.r > 1) {
            const rate = core.E / (1 - 1 / core.r);
            h = Math.min(P.hstep(core.r) * 0.65, (core.r - 1) * 0.08, left / rate);
            left -= h * rate;
            if (core.r < 1.0005) break;
          } else left -= h;
          P.ride(core, h);
          if (core.r > 1 && trailN < NP && core.tau - st.trailAt > 0.09) {
            st.trailAt = core.tau;
            const pq = posOf(core);
            trailBuf[trailN * 3] = pq[0]; trailBuf[trailN * 3 + 1] = pq[1]; trailBuf[trailN * 3 + 2] = pq[2];
            trailN++;
            trailRib.setPoints(trailBuf, trailN, false);
          }
          for (let i = 0; i < chain.length; i++) if (chain[i].r > 1.01) P.ride(chain[i], h);
          for (let i = 0; i < bits.length; i++) {
            const b = bits[i];
            if (b.s.r > 0.92) {
              P.ride(b.s, h * 1.02);
              b.yOff += b.vy * h * 0.3;
              b.yOff *= Math.exp(-h * 0.14);
            }
          }
        }

        // Continuous tidal stripping once inside 1.35 * Roche radius (when Roche > 1 Rs)
        if ((st.what === "planet" || st.what === "star") && W.at > 1.0 && core.r > 1.05 && core.r < W.at * 1.35) {
          if (!st.torn && core.r < W.at * 1.05) { st.torn = true; if (st.what === "planet") breakUp(core); ctx.refresh(); }
          const intensity = K.clamp((W.at * 1.35 - core.r) / (W.at * 0.85), 0.15, 1.8);
          st.shedAcc += dt * (ctx.low ? 260 : 620) * intensity;
          const emit = Math.min(96, Math.floor(st.shedAcc));
          if (emit > 0) { st.shedAcc -= emit; spawnTidalParticles(core, emit, intensity); }
        }
        if (core.r <= 1 && !st.said) { st.said = true; ctx.sound.thud(0.5); ctx.refresh(); }
        if (core.r > 1) st.said = false;
      }

      const c = core || begin(), q = posOf(c);
      bodyPos.set(q[0], q[1], q[2]);
      const show = c.r > 1.0;
      const f = P.slow(c.r);
      const stretch = ((st.what === "planet" || st.what === "star") && W.at > 1.0)
        ? 1.0 + 2.85 * Math.pow(K.clamp((W.at * 1.45 - c.r) / (W.at * 0.95), 0, 1), 1.4)
        : 1.0;
      const melt = ((st.what === "planet") && W.at > 1.0)
        ? K.clamp((W.at * 1.45 - c.r) / (W.at * 0.75), 0, 1)
        : 0;
      const shrink = st.torn ? Math.max(0.28, K.clamp((c.r - 1.0) / Math.max(2.0, W.at * 0.6), 0.25, 1.0)) : 1.0;
      // once torn, the body that is left is smaller and rounder: the length is in the stream
      const long = st.torn && st.what === "planet" ? Math.min(stretch, 1.6) : stretch;
      const sq = 1.0 / Math.sqrt(long);

      planet.group.visible = show && st.what === "planet";
      if (planet.group.visible) {
        planet.group.position.copy(bodyPos);
        planet.group.rotation.set(0, c.phi, 0);
        const left = st.torn ? Math.min(shrink, K.clamp(1 - (W.at * 1.05 - c.r) / (W.at * 0.45), 0.9, 1)) : shrink;
        planet.group.scale.set(long * left, sq * left, sq * left);
        planet.setSun(new T.Vector3(-q[0], 0.35 * c.r, -q[2]));
        planet.setMelt(melt);
        planet.update(t);
      }

      starObj.g.visible = show && st.what === "star";
      if (starObj.g.visible) {
        starObj.g.position.copy(bodyPos);
        starObj.g.rotation.set(0, c.phi, 0);
        starObj.g.scale.set(stretch * shrink, sq * shrink, sq * shrink);
        starObj.set({ gain: 3.4 * f, glow: 0.9 * f, t });
      }

      dot.g.visible = show && (st.what === "clock" || st.what === "light");
      if (dot.g.visible) {
        dot.g.position.copy(bodyPos);
        dot.set({ col: isLight() ? [1, 0.95, 0.7] : [0.6 + 0.4 * (1 - f), f, 0.85 * f * f], dot: 0.9 * f, gain: 4 * f, t });
      }

      // Upload twin tidal stream particles colored by species & temperature near horizon
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        if (b.s.r <= 1.02) { ss[i] = 0; continue; }
        const p2 = posOf(b.s);
        // the way it is moving: radial part pr, angular part L / r
        const cs = Math.cos(b.s.phi), sn = Math.sin(b.s.phi), vr = b.s.pr || 0, vt = (b.s.L || 0) / Math.max(1, b.s.r);
        sd[i * 3] = cs * vr - sn * vt; sd[i * 3 + 1] = 0; sd[i * 3 + 2] = -sn * vr - cs * vt;
        sp[i * 3] = p2[0]; sp[i * 3 + 1] = b.yOff; sp[i * 3 + 2] = p2[2];
        const red = P.slow(b.s.r);
        const heat = K.clamp((10.0 - b.s.r) / 6.5, 0, 1);
        if (b.kind === "atmo") {
          // thin outer gas, stripped first
          sc[i * 3] = (0.16 + heat * 0.42) * red;
          sc[i * 3 + 1] = (0.24 + heat * 0.2) * red;
          sc[i * 3 + 2] = (0.42 - heat * 0.2) * red;
        } else if (b.kind === "magma") {
          sc[i * 3] = (0.62 + heat * 0.55) * red;
          sc[i * 3 + 1] = (0.10 + heat * 0.34) * red;
          sc[i * 3 + 2] = (0.012 + heat * 0.18) * red;
        } else {
          sc[i * 3] = (1.05 + heat * 0.35) * red;
          sc[i * 3 + 1] = (0.52 + heat * 0.42) * red;
          sc[i * 3 + 2] = (0.15 + heat * 0.5) * red;
        }
        ss[i] = b.sz * (0.65 + 0.55 * heat);
      }
      // for a planet the stream is the ribbon; loose sparks stay only for a star's gas
      cloud.visible = st.what !== "planet";
      drawStream(cam);
      sg.attributes.position.needsUpdate = true;
      sg.attributes.aDir.needsUpdate = true;
      sg.attributes.aCol.needsUpdate = true;
      sg.attributes.aSz.needsUpdate = true;
      cloud.material.uniforms.uPx.value = (cam.__h || 720) * 0.025;

      S.labels = show ? [[bodyPos, 0.95, { planet: L("Hành tinh", "Planet"), star: L("Ngôi sao", "Star"), clock: L("Đồng hồ", "Clock"), light: L("Tia sáng", "Light") }[st.what]]] : [];
      if (st.camMode === "chase" && show) {
        view({ at: [bodyPos.x * 0.55, 0.2, bodyPos.z * 0.55], dist: Math.max(8, c.r * 1.45), yaw: Math.atan2(bodyPos.x, bodyPos.z) + 0.55, pitch: 0.34, fov: 46, min: 5, max: 52 });
      } else {
        view({ at: [0, 0, 0], dist: 25.5, yaw: 2.05 + t * 0.008, pitch: 0.34, fov: 46, min: 6, max: 60 });
      }
      u.uCam.value.copy(cam.position);
    };

    S.state = st; S.go = go; S.core = () => core;
    return S;
  }

  window.LabBent = [
    { id: "hole", kind: "mod", icon: "M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM2.500 13.500c3-3.500 16-6 19-2.500-1 4-15 6.500-19 2.500z", name: L("Hố đen hút hành tinh", "Black hole eats planet"), build: buildHole },
  ];
})();
