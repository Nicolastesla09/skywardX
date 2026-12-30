/* SKY-229, package E: a cooled copper chamber growing in a powder bed. The part's top stays at the laser's plane and the
   build plate sinks; the metal appears where the laser has been, sector by sector; a quarter of the powder and a wedge
   of the part are cut away to show the cooling channels. "Melt pool" is the same spot a few hundred times larger, its
   temperature Rosenthal's solution evaluated on every pixel. */
(function () {
  "use strict";
  const T = window.THREE, M = window.ShipMake;
  const L = (vi, en) => ({ vi, en });

  const H = 0.22, HALF = 0.16, CH = 40, TL = 0.0026, HC = 0.0072, TJ = 0.0040, CYCLE = 7;
  /* inner radius of the gas side, bottom (injector end) to top (nozzle) */
  const PROF = [[0, 0.070], [0.085, 0.070], [0.105, 0.064], [0.140, 0.040], [0.155, 0.033], [0.170, 0.037], [0.195, 0.051], [0.22, 0.063]];
  const rIn = (z) => { let i = 0; while (i < PROF.length - 2 && z > PROF[i + 1][0]) i++; const [a, ra] = PROF[i], [b, rb] = PROF[i + 1]; return ra + (rb - ra) * Math.min(1, Math.max(0, (z - a) / (b - a))); };
  const WEDGE = [0, Math.PI / 2];      // the quarter nearest the eye is taken out of powder and part alike
  const GLSL_PROF = `
    float rin(float z){ float r = ${PROF[0][1]};
      ${PROF.slice(1).map((p, i) => `if (z > ${PROF[i][0].toFixed(3)}) r = mix(${PROF[i][1].toFixed(4)}, ${p[1].toFixed(4)}, clamp((z - ${PROF[i][0].toFixed(3)}) / ${(p[0] - PROF[i][0]).toFixed(4)}, 0., 1.));`).join("\n      ")}
      return r; }
    /* 1 metal, 0 powder, at radius r, angle a, height z of the part; chan: inside the channel band */
    float solid(float r, float a, float z, out float chan){ float d = r - rin(z); chan = 0.;
      if (d < 0. || d > ${(TL + HC + TJ).toFixed(4)}) return 0.;
      if (d > ${TL.toFixed(4)} && d < ${(TL + HC).toFixed(4)}) { chan = 1.; return step(.56, fract(a * ${(CH / (2 * Math.PI)).toFixed(4)} + .28)); }
      return 1.; }`;
  const GRAIN = `
    /* loose powder: a matt grain with no direction, the same from every side; it fades out before it can shimmer */
    float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float grain(vec3 w, float cell){ vec3 g = w / cell; float keep = clamp(1.6 - length(fwidth(g)), 0., 1.); return (h13(floor(g)) - .5) * keep; }
    void powder(vec3 w, inout vec3 albedo, inout float rough, inout float metal, inout vec3 N, vec3 col){
      albedo = col * (.90 + .55 * grain(w, .0007) + .3 * grain(w + 3.7, .0017) + .06 * (texture(uN, w * 2.).r - .5)); rough = .93; metal = .05;
      N = normalize(N + vec3(grain(w + 1.3, .0012), grain(w + 7.1, .0012), grain(w + 9.9, .0012)) * .28);
    }
    /* printed metal in section: flat layers, and on each the half round ends of the tracks (drawn far larger than life) */
    vec2 weldCut(float u, float v){
      const float W = .0036, T_ = .0021;
      float row = floor(v / T_), keep = clamp(1.5 - fwidth(v / T_) * 2., 0., 1.), arc = 0.;
      for (int k = 0; k < 2; k++) { float rw = row + float(k), x = fract(u / W + .5 * mod(rw, 2.) + .13 * h13(vec3(rw, 2., 5.))) - .5, top = rw * T_;
        float d = length(vec2(x * W, (top - v) * .78)) - W * .5; if (v <= top) arc = max(arc, 1. - smoothstep(0., max(.00035, fwidth(d) * 1.2), abs(d))); }
      return vec2(arc * keep, (1. - smoothstep(.0, .22, abs(fract(v / T_) - .5) * 2. - .72 + .0)) * keep);
    }`;

  M.proc.print = function (env) {
    const { lib, phys, make, st } = env, { V3, rig, light, mat, floor, sparks, smoke, flare, withAo } = lib;
    const o = { alloy: "grcop", P: 500, v: 0.6, hatch: 80, layer: 30, view: "part", cut: true };
    const back = new T.Scene(), partScene = new T.Group(), poolScene = new T.Group();
    back.add(partScene, poolScene);
    const R = rig({ key: [0.55, 0.72, 0.05], keyC: [1.0, 0.95, 0.88], amb: 0.55 });

    const U = { uZ: { value: 0.1 }, uS: { value: 0 }, uSector: { value: 0 }, uRecoat: { value: 1 }, uGone: { value: 0 }, uCut: { value: 1 }, uSpot: { value: new T.Vector2() }, uBad: { value: new T.Vector2() }, uPowder: { value: V3(0.2, 0.1, 0.06) }, uMet: { value: V3(0.72, 0.36, 0.22) } };
    const COLS = { grcop: [[0.19, 0.095, 0.055], [0.95, 0.5, 0.32]], in718: [[0.17, 0.165, 0.16], [0.42, 0.4, 0.37]], ti64: [[0.17, 0.17, 0.18], [0.38, 0.36, 0.35]], s316: [[0.19, 0.185, 0.18], [0.48, 0.46, 0.43]], alsi: [[0.3, 0.3, 0.31], [0.62, 0.63, 0.65]] };

    /* ---- the machine ---- */
    const deckMats = {};
    for (const [name, col, rough, metal] of [["steel", [0.16, 0.155, 0.15], 0.48, 1], ["paint_dark", [0.022, 0.025, 0.03], 0.45, 0], ["dark", [0.02, 0.02, 0.022], 0.5, 0.2]]) {
      deckMats[name] = mat({ rig: R, surf: name === "steel" ? "brushed" : "paint", color: col, rough, metal, uniforms: { uCut: U.uCut }, head: "uniform float uCut;", frag: "if (uCut > .5 && vW.x > 0. && vW.z > 0. && vW.y < .05) discard; if (vW.y < .004) { float d = max(abs(vW.x), abs(vW.z)); albedo = mix(albedo, vec3(.33, .2, .125), .75 * smoothstep(.62, .8, fbm(vW * 7.)) * (1. - smoothstep(.18, .34, d))); }" });
    }
    const deck = make("printer", "deck", R, deckMats), recoater = make("printer", "recoater", R);
    recoater.scale.y = 0.6;
    partScene.add(deck, recoater);
    const hall = make("hall", "all", R); hall.position.set(0, -1.3, -1.6); hall.scale.setScalar(0.6); partScene.add(hall);
    const fl = floor(R, [[0, 0, 0.45, 0.45, 0.7]]); fl.position.y = -0.95; partScene.add(fl);
    /* the cabinet under the deck, seen through the cut */
    const inner = mat({ rig: R, surf: "brushed", color: [0.12, 0.12, 0.125], rough: 0.45, metal: 0.9, brush: [0, 1, 0], side: T.DoubleSide, frag: "ao *= .25 + .75 * smoothstep(-.3, 0., vW.y);" });
    const wall = (w, h, x, y, z, ry) => { const m = new T.Mesh(withAo(new T.PlaneGeometry(w, h)), inner); m.position.set(x, y, z); m.rotation.y = ry; partScene.add(m); };
    wall(HALF * 2, 0.34, 0, -0.17, -HALF - 0.001, 0); wall(HALF * 2, 0.34, -HALF - 0.001, -0.17, 0, Math.PI / 2);
    const plate = new T.Mesh(withAo(new T.BoxGeometry(HALF * 1.98, 0.022, HALF * 1.98)), mat({ rig: R, surf: "brushed", color: [0.12, 0.12, 0.125], rough: 0.55, metal: 0.9 }));
    const rod = new T.Mesh(withAo(new T.CylinderGeometry(0.035, 0.035, 0.6, 32)), plate.material);
    partScene.add(plate, rod);

    /* ---- the powder's faces where the quarter is cut ---- */
    const sectionMat = (ang) => mat({
      rig: R, side: T.DoubleSide, uniforms: Object.assign({ uAng: { value: ang } }, U),
      head: "uniform float uZ, uGone, uAng; uniform vec2 uBad; uniform vec3 uPowder, uMet;" + GLSL_PROF + GRAIN,
      frag: `float depth = -vW.y, z = uZ - depth; if (depth < 0. || z < 0.) discard;
        float r = length(vW.xz), chan; float s = solid(r, uAng, z, chan);
        if (s < .5 && r < rin(z)) discard;   /* the bore's powder is drawn out too, to show the gas face */
        if (s > .5) { vec2 wc = weldCut(r, z); albedo = uMet * (1.42 + .08 * grain(vW, .0009)) * (1. - .62 * wc.x - .14 * wc.y); metal = 1.; rough = .24 + .12 * wc.x; emit = uMet * .34 * (1. - .75 * wc.x) + vec3(1.6, .3, .02) * exp(-depth * 260.) * .25 * (1. - step(.001, uGone));
          float pores = step(.78 - .3 * uBad.x - .22 * uBad.y, texture(uN, vW * 23.).g) * step(.02, uBad.x + uBad.y); albedo *= 1. - .85 * pores; }
        else { if (uGone > 0. && fbm(vW * 14.) * .7 + depth * 1.4 < uGone * 1.15) discard; powder(vW, albedo, rough, metal, N, uPowder * (chan > .5 ? .5 : 1.)); }
        ao *= .45 + .55 * smoothstep(-.28, 0., vW.y);`,
    });
    const secX = new T.Mesh(withAo(new T.PlaneGeometry(HALF, 0.34)), sectionMat(Math.PI / 2 + 0.072));   // the face x = 0, cut through a rib
    secX.rotation.y = Math.PI / 2; secX.position.set(0, -0.17, HALF / 2);
    const secZ = new T.Mesh(withAo(new T.PlaneGeometry(HALF, 0.34)), sectionMat(0));             // the face z = 0, cut along a channel
    secZ.position.set(HALF / 2, -0.17, 0);
    partScene.add(secX, secZ);

    /* ---- the part below the top: its skin outside, gas face inside, and the two faces of the wedge ---- */
    const skinMat = mat({
      rig: R, side: T.DoubleSide, uniforms: U,
      head: "uniform float uZ, uGone, uCut; uniform vec3 uMet;" + GLSL_PROF,
      frag: `if (vW.y > .0002) discard; float z = uZ + vW.y;
        float fz = z / .0016, line = sin(fz * 6.2831853) * clamp(1.5 - fwidth(fz) * 2.5, 0., 1.);        /* layer lines */
        albedo = uMet * (.93 + .06 * line + .05 * (fbm(vO * 9.) - .5)); metal = 1.; rough = .36 + .05 * line;
        N = normalize(N + vec3(0., line * .09, 0.));
        ao *= .5 + .5 * smoothstep(-.3, 0., vW.y) + .25 * uGone; if (length(vW.xz) < rin(z) + .0008) { emit += uMet * (.05 + .09 * smoothstep(.2, .8, texture(uN, vec3(vO.y * 60., .5, .5)).r)); albedo *= 1.3; }
        emit += vec3(1.6, .28, .02) * exp(vW.y * 240.) * .10 * (1. - step(.001, uGone));`,
    });
    const lathe = (off, a0, a1) => {
      const pts = []; for (let i = 0; i <= 88; i++) { const z = H * i / 88; pts.push([rIn(z) + off, z]); }
      const n = 120, pos = [], nrm = [], idx = [];
      for (let k = 0; k <= n; k++) {
        const a = a0 + (a1 - a0) * k / n, c = Math.cos(a), s = Math.sin(a);
        pts.forEach(([r, z], i) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], sl = (q[0] - p[0]) / (q[1] - p[1] || 1), d = 1 / Math.hypot(1, sl), f = off > 0 ? 1 : -1; pos.push(r * c, z, r * s); nrm.push(f * c * d, -f * sl * d, f * s * d); });
      }
      const m = pts.length;
      for (let k = 0; k < n; k++) for (let i = 0; i < m - 1; i++) { const a = k * m + i; idx.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
      return withAo(g);
    };
    const partG = new T.Group();
    partG.add(new T.Mesh(lathe(TL + HC + TJ, WEDGE[1], WEDGE[0] + 2 * Math.PI), skinMat), new T.Mesh(lathe(0, WEDGE[1], WEDGE[0] + 2 * Math.PI), skinMat));
    partScene.add(partG);

    /* ---- the top: powder, the laser's track, cooling metal ---- */
    const topMat = mat({
      rig: R, side: T.DoubleSide, uniforms: U,
      head: "uniform float uZ, uS, uSector, uRecoat, uGone, uCut; uniform vec2 uSpot, uBad; uniform vec3 uPowder, uMet;" + GLSL_PROF + GRAIN,
      frag: `float r = length(vW.xz), a = atan(vW.z, vW.x); if (a < 0.) a += 6.2831853; float chan; float s = solid(r, a, uZ, chan);
        float outer = rin(uZ) + ${(TL + HC + TJ).toFixed(4)};
        bool quad = uCut > .5 && vW.x > 0. && vW.z > 0.;
                if (quad) discard;
        /* sectors are melted one after another; inside one, short radial strokes side by side */
        float sec = a * ${(24 / (2 * Math.PI)).toFixed(5)}, isec = floor(sec), order = mod(isec * 7. + uSector, 24.);
        float when = (order + fract(sec)) / 24.;
        bool fresh = vW.x < uRecoat;
        float age = uS - when;
        if (s > .5 && (!fresh || age > 0.)) {
          float line = sec * 9., ripple = abs(fract(line) - .5);
          albedo = uMet * (.62 + .25 * fbm(vW * 160.) + .22 * ripple); metal = 1.; rough = .34;
          vec3 tang = vec3(-sin(a), 0., cos(a)); N = normalize(N + tang * (fract(line) - .5) * .5 + (texture(uN, vW * 190.).rgb - .5) * .18);
          float gap = step(.5 - uBad.x * .34, ripple) * step(.02, uBad.x); albedo = mix(albedo, uPowder * .2, gap);
          float pit = step(.83 - .2 * uBad.y, texture(uN, vW * 47.).g) * step(.02, uBad.y); albedo *= 1. - .8 * pit;
          if (fresh) { float K = 750. + 1750. * exp(-age * 90.) + 260. * exp(-age * 9.); emit = glow(K) * .8; }
        } else {
          if (uGone > 0. && fbm(vW * 14.) * .7 < uGone * 1.15) discard;
          powder(vW, albedo, rough, metal, N, uPowder);
          albedo *= 1. + .11 * (texture(uN, vec3(vW.z * 9., .37, .5)).b - .5) + .06 * (texture(uN, vec3(vW.z * 37., .11, .2)).b - .5);   /* wiped by the blade */
          /* the powder beside a fresh track is darkened by its spatter and soot */
          if (s > .5) albedo *= .9;   /* the layer below shows faintly through */
          if (r > rin(uZ) - .006 && r < outer + .006) albedo *= 1. - .18 * step(0., age) * step(.5, float(fresh));
        }
        float d = length(vW.xz - uSpot); emit += vec3(5., 2.2, .5) * exp(-d * d / 4e-6) * step(vW.x, uRecoat);`,
    });
    const top = new T.Mesh(withAo(new T.PlaneGeometry(HALF * 2, HALF * 2, 1, 1).rotateX(-Math.PI / 2)), topMat);
    partScene.add(top);
    /* a heap of powder pushed ahead of the blade */
    const heap = new T.Mesh(withAo(new T.CylinderGeometry(0.008, 0.008, HALF * 2, 12, 1).rotateX(Math.PI / 2)), mat({ rig: R, uniforms: U, head: "uniform float uCut; uniform vec3 uPowder;" + GRAIN, frag: "if (uCut > .5 && vW.x > 0. && vW.z > 0.) discard; powder(vW, albedo, rough, metal, N, uPowder);" }));
    heap.scale.y = 0.55; partScene.add(heap);

    /* ---- spot, spatter, fume ---- */
    const spatter = sparks({ n: env.low ? 70 : 220, vel: [-0.22, 0.5, 0.02], spread: 0.45, life: 0.28, g: 3.6, floor: 0, width: 0.0006, streak: 0.012, gain: 0.55, seed: 11 });
    const fume = smoke({ n: env.low ? 24 : 60, rig: R, vel: [-0.09, 0.022, 0], spread: 0.02, life: 1.6, size: 0.004, grow: 4, alpha: 0.11, box: [0.002, 0, 0.002], col: [0.75, 0.72, 0.7], seed: 23 });
    const star = flare([1.3, 1.05, 0.9], 0.014);
    partScene.add(spatter.mesh, fume.mesh, star.mesh);

    /* ---- the melt pool, 1 unit = 1 mm ---- */
    const PU = { uPw: { value: 500 }, uV: { value: 0.6 }, uK: { value: 310 }, uAl: { value: 8e-5 }, uTm: { value: 1350 }, uEta: { value: 0.36 }, uH: { value: 0.08 }, uLy: { value: 0.03 }, uX: { value: 0 }, uDeep: { value: 0 }, uMet: U.uMet, uPowder: U.uPowder };
    const poolMat = mat({
      rig: R, uniforms: PU,
      head: `uniform float uPw, uV, uK, uAl, uTm, uEta, uH, uLy, uX, uDeep; uniform vec3 uMet, uPowder;
        ${GRAIN}
        /* Rosenthal: a point of heat running over a half space. x ahead, y aside, z down, in mm */
        float ros(vec3 d){ float R = max(length(d), .004) * 1e-3; return 300. + uEta * uPw / (6.2831853 * uK * R) * exp(-uV * (R + d.x * 1e-3) / (2. * uAl)); }`,
      frag: `bool front = vN.z > .5 && abs(vN.y) < .5;
        float x = vW.x - uX, depth = -vW.y, z = vW.z;
        /* the finished tracks beside this one: each left a half disc of melt as wide as the pool */
        float wide = uDeep;                                   /* the true widest half width, from the same solution */
        float solidAt = 0.;
        for (int i = 0; i < 5; i++) { float zc = -float(i) * uH; if (i == 0 && x > 0.) continue; if (length(vec2(z - zc, depth)) < wide) solidAt = 1.; }
        bool powderZone = depth < uLy;
        float here = ros(vec3(x, z, depth));
        if (front) here = ros(vec3(x, 0., depth));
        if (solidAt > .5 || !powderZone) { albedo = uMet * (.6 + .3 * fbm(vW * 9.)); metal = 1.; rough = .34;
          if (solidAt > .5) { albedo *= 1.18; float ring = 0.; for (int i = 0; i < 5; i++) { float d = length(vec2(z + float(i) * uH, depth)); ring = max(ring, 1. - smoothstep(.001, .004, abs(d - wide))); } albedo *= 1. - .5 * ring;
            if (!front) { float s = fract((vW.x + .3 * abs(fract(z / uH + .5) - .5)) * 28.); N = normalize(N + vec3((s - .5) * .35, 0., 0.)); } }
          else N = normalize(N + (texture(uN, vW * 6.).rgb - .5) * .25); }
        else if (front) { vec2 g = vec2(vW.x, vW.y) / .038; vec2 c = floor(g + vec2(0., .5 * mod(floor(g.x), 2.))), f = fract(g + vec2(0., .5 * mod(floor(g.x), 2.))) - .5;
          float grain = smoothstep(.52, .40, length(f)); albedo = uPowder * mix(.12, .9 + .5 * texture(uN, vec3(c * .13, .5)).r, grain); rough = .5; metal = .6; N = normalize(N + vec3(f * 1.8 * grain, 0.)); }
        else powder(vW * .11, albedo, rough, metal, N, uPowder);
        /* temperature now */
        emit = glow(min(here, 3200.)) * .55;
        float iso = 1. - smoothstep(0., 1.5 * fwidth(here), abs(here - uTm));
        emit += vec3(1.4, 2.2, 3.4) * iso * .8;
        if (front && x < 0. && depth < .0) emit = vec3(0.);`,
    });
    const slab = new T.Mesh(withAo(new T.BoxGeometry(0.9, 0.3, 0.5).translate(0, -0.15, -0.25)), poolMat);
    poolScene.add(slab);
    /* the bed around the block, far out of focus, and the shop's lamps beyond it: no drop into nothing */
    const bed = new T.Mesh(withAo(new T.PlaneGeometry(30, 30).rotateX(-Math.PI / 2)), mat({ rig: R, uniforms: PU, head: "uniform vec3 uPowder;" + GRAIN, frag: "powder(vW * .12, albedo, rough, metal, N, uPowder * .8); float d = length(vW.xz); ao *= .25 + .75 * smoothstep(.2, 1.1, d); emit = vec3(.004, .006, .012) * smoothstep(2., 9., d);" }));
    bed.position.y = -0.3005; poolScene.add(bed);
    const hall2 = make("hall", "all", R); hall2.position.set(0, -0.6, -2.5); hall2.scale.setScalar(0.6); poolScene.add(hall2);
    const grains = (() => {   // loose grains lying on the layer, swept into the pool as it passes
      const n = env.low ? 500 : 1400, m = new T.InstancedMesh(withAo(new T.IcosahedronGeometry(1, 1)), mat({ rig: R, color: [0.5, 0.29, 0.17], rough: 0.42, metal: 0.8 }), n);
      const r = env.K.rng(91), at = [], q = new T.Matrix4();
      for (let i = 0; i < n; i++) { const s = 0.008 + r() * 0.012; at.push([(r() - 0.5) * 0.9, -r() * 0.48, s]); }
      m.userData.at = at; m.userData.q = q; return m;
    })();
    poolScene.add(grains);
    const beam = new T.Mesh(withAo(new T.CylinderGeometry(0.05, 0.04, 0.7, 24, 1, true)), env.K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: {},
      vertexShader: "out vec3 n, v; out float y; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; y = position.y; gl_Position = projectionMatrix * p; }",
      fragmentShader: "in vec3 n, v; in float y; out vec4 o; void main(){ float f = pow(abs(dot(normalize(n), normalize(v))), 3.); o = vec4(vec3(1.5, .25, .12) * f * .16 * (1. - smoothstep(0., .35, y)), 1.); }",
    }));
    const pspat = sparks({ n: env.low ? 50 : 140, vel: [-0.35, 0.55, 0], spread: 0.35, life: 0.45, g: 1.6, floor: 0, width: 0.004, streak: 0.02, gain: 0.5, seed: 41 });
    const pfume = smoke({ n: env.low ? 20 : 44, rig: R, vel: [-0.25, 0.1, 0], spread: 0.04, life: 1.6, size: 0.02, grow: 3.5, alpha: 0.16, box: [0.02, 0, 0.02], col: [0.8, 0.75, 0.72], seed: 43 });
    poolScene.add(beam, pspat.mesh, pfume.mesh);

    /* ---- the numbers ---- */
    let cache = "", info = null;
    function numbers() {
      const key = [o.alloy, o.P, o.v, o.hatch, o.layer].join();
      if (key === cache) return info;
      cache = key;
      const c = phys.printCheck({ alloy: o.alloy, P: o.P, v: o.v, hatch: o.hatch * 1e-6, layer: o.layer * 1e-6 });
      /* the chamber's metal: ring area times height, over one laser's rate; 9 s to spread each layer */
      let vol = 0; for (let i = 0; i < 220; i++) { const r = rIn(H * (i + 0.5) / 220); vol += Math.PI * ((r + TL) ** 2 - r * r + (r + TL + HC + TJ) ** 2 - (r + TL + HC) ** 2 + 0.56 * 0 + ((r + TL + HC) ** 2 - (r + TL) ** 2) * 0.44) * H / 220; }
      const hours = (vol / c.rate + H / (o.layer * 1e-6) * 9) / 3600;
      info = Object.assign({ vol, hours, mass: vol * phys.alloy(o.alloy).rho }, c);
      return info;
    }

    const spot = new T.Vector2(), tmp = new T.Matrix4(), tq = new T.Quaternion(), ts = V3(), tp = V3();
    const P = {
      back, expo: 1.0, bloom: 0.06, dur: 84,
      update(p, dt, t) {
        const n = numbers(), bad = U.uBad.value;
        const [pc, mc] = COLS[o.alloy]; U.uPowder.value.set(...pc); U.uMet.value.set(...mc);
        bad.set(n.fusion > 1 ? Math.min(1, (n.fusion - 1) * 0.8 + 0.25) : 0, n.verdict === "keyhole" ? Math.min(1, (n.enthalpy - phys.KEYHOLE) / 30 + 0.3) : 0);
        partScene.visible = o.view === "part"; poolScene.visible = o.view === "pool";
        if (o.view === "part") {
          const build = Math.min(1, p / 0.9), z = Math.max(0.004, H * build), out = Math.max(0, (p - 0.9) / 0.1), e = out * out * (3 - 2 * out);
          const rise = e * H;                          // at the end the plate comes up and the powder is taken away
          U.uZ.value = z; U.uGone.value = out > 0 ? e : 0; U.uCut.value = o.cut ? 1 : 0;
          partG.position.y = rise - z;
          partG.visible = o.cut || out > 0; partG.children.forEach((m) => { m.visible = true; });
          secX.visible = secZ.visible = o.cut && out < 0.15;
          plate.position.y = rise - z - 0.011; rod.position.y = plate.position.y - 0.31;
          const cyc = t / CYCLE + 0.6, k = cyc - Math.floor(cyc), recoat = Math.min(1, k / 0.16), s = Math.min(1, Math.max(0, (k - 0.18) / 0.72));
          U.uSector.value = (Math.floor(cyc) * 11) % 24;
          U.uRecoat.value = out > 0 ? -1 : k < 0.16 ? -0.2 + recoat * 0.42 : 1;
          recoater.position.set(out > 0 ? -0.235 : k < 0.16 ? -0.2 + recoat * 0.435 : k < 0.3 ? 0.235 - 0.47 * (k - 0.16) / 0.14 : -0.235, 0.002, 0);
          heap.visible = k < 0.16 && out <= 0; heap.position.set(recoater.position.x + 0.008, 0.0005, 0);
          top.visible = out < 0.6; top.position.y = 0;
          U.uS.value = s;
          /* where the beam is: the sector whose turn it is, then the stroke within it */
          const turn = Math.floor(s * 24), frac = s * 24 - turn;
          let isec = 0; for (let i = 0; i < 24; i++) if ((i * 7 + U.uSector.value) % 24 === turn) isec = i;
          const a = (isec + frac) / 24 * Math.PI * 2, stroke = frac * 9 * 3, u = Math.abs((stroke % 2) - 1), rr = rIn(z) + u * (TL + HC + TJ);
          const inChan = rr - rIn(z) > TL && rr - rIn(z) < TL + HC && ((a * CH / (2 * Math.PI) + 0.28) % 1) < 0.56;
          const inWedge = o.cut && a > WEDGE[0] && a < WEDGE[1];
          const on = out <= 0 && k > 0.18 && k < 0.9 && !inWedge;
          spot.set(rr * Math.cos(a), rr * Math.sin(a));
          U.uSpot.value.copy(on && !inChan ? spot : spot.set(9, 9));
          const lit = on && !inChan, flick = 0.75 + 0.25 * Math.sin(t * 97) * Math.sin(t * 53);
          spot.set(rr * Math.cos(a), rr * Math.sin(a));
          spatter.mesh.visible = fume.mesh.visible = star.mesh.visible = on;
          spatter.u.uT.value = t; spatter.u.uFrom.value.set(spot.x, 0.0015, spot.y); spatter.u.uGain.value = (0.35 + 0.0005 * o.P) * (n.verdict === "keyhole" ? 1.8 : 1);
          fume.u.uT.value = t; fume.u.uFrom.value.set(spot.x, 0.004, spot.y);
          star.u.uAt.value.set(spot.x, 0.0015, spot.y); star.u.uK.value = (lit ? 1 : 0.25) * flick * (0.4 + o.P / 900);
          light(R, 0, [spot.x, 0.02, spot.y], [1, 0.62, 0.3], on ? 0.004 * flick * o.P / 500 : 0);
          light(R, 1, [-0.38, 0.4, -0.3], [0.8, 0.88, 1], 0.09);
          light(R, 2, [0.5, 0.25, 0.35], [1, 0.7, 0.42], 0.07);
          light(R, 3, [0.38, 0.05, -0.25], [0.5, 0.65, 1], 0.03);
          P.at = [spot.x, spot.y];
        } else {
          const al = phys.alloy(o.alloy);
          PU.uPw.value = o.P; PU.uV.value = o.v; PU.uK.value = al.k; PU.uAl.value = phys.alpha(al); PU.uTm.value = al.Tm; PU.uEta.value = al.eta;
          PU.uH.value = o.hatch / 1000; PU.uLy.value = o.layer / 1000; PU.uDeep.value = n.pool.depth * 1000;
          const k = (t / 5) % 1, x = -0.36 + 0.72 * k;
          PU.uX.value = x;
          /* grains on the layer that the pool has not yet taken */
          const at = grains.userData.at;
          for (let i = 0; i < at.length; i++) {
            const [gx, gz, gs] = at[i], done = -gz < n.pool.depth * 1000 * 1.1 ? gx < x + 0.01 : false;
            let tz = gz, taken = done;
            for (let j = 1; j < 5 && !taken; j++) if (Math.abs(gz + j * o.hatch / 1000) < n.pool.depth * 1000) taken = true;
            const s = taken ? 0 : gs;
            grains.setMatrixAt(i, tmp.compose(tp.set(gx, s * 0.6, tz - 0.001), tq, ts.set(s, s, s)));
          }
          grains.instanceMatrix.needsUpdate = true;
          beam.position.set(x, 0.35, 0);
          pspat.u.uT.value = t; pspat.u.uFrom.value.set(x, 0.01, -0.01); pspat.u.uGain.value = n.verdict === "keyhole" ? 1.1 : 0.5;
          pfume.u.uT.value = t; pfume.u.uFrom.value.set(x, 0.02, -0.02);
          light(R, 0, [x, 0.06, 0.02], [1, 0.6, 0.3], 0.012);
          light(R, 1, [-0.7, 0.6, 0.5], [0.8, 0.88, 1], 0.6);
          light(R, 2, [0.8, 0.3, 0.6], [1, 0.72, 0.45], 0.4);
          light(R, 3, [0, 0, 0], [0, 0, 0], 0);
          P.at = [x, 0];
        }
      },
      view(p) {
        if (o.view === "pool") return { at: [0, -0.05, -0.08], dist: 1.62, yaw: 0.32, pitch: 0.42, fov: 30, min: 0.4, max: 4 };
        const out = Math.max(0, (p - 0.9) / 0.1);
        return { at: [0.02, -0.042 + 0.08 * out, 0.02], dist: 0.38 + 0.06 * out, yaw: 0.74, pitch: 0.62 - 0.2 * out, fov: 33, min: 0.2, max: 1.6 };
      },
      dof(p, cam) { return o.view === "pool" ? { focus: cam.dist, range: 0.22, amount: 0.008 } : { focus: cam.dist, range: 0.13, amount: 0.009 }; },
      get labels() { return undefined; },
    };
    const labelsPart = [[V3(), 0, L("Vũng chảy dưới tia laser", "Melt pool under the laser")], [V3(), 0, L("Kênh làm mát", "Cooling channels")], [V3(), 0, L("Bột kim loại chưa nung", "Loose metal powder")], [V3(), 0, L("Dao gạt bột", "Powder recoater")]];
    const labelsPool = [[V3(), 0, L("Đường nóng chảy (đẳng nhiệt)", "Melting isotherm")], [V3(), 0, L("Vệt đã đông đặc", "Solid earlier tracks")], [V3(), 0, L("Lớp bột mới", "Fresh powder layer")]];
    delete P.labels;
    P.labels = (p) => {
      if (o.view === "pool") {
        labelsPool[0][0].set(P.at[0] - 0.04, 0.02, 0); labelsPool[1][0].set(0.28, -0.05, 0); labelsPool[2][0].set(-0.28, 0.02, -0.3);
        return labelsPool;
      }
      if (p > 0.9) return [];
      const z = H * Math.min(1, p / 0.9), r = rIn(z * 0.55) + TL + HC / 2;
      labelsPart[0][0].set(P.at[0], 0.008, P.at[1]); labelsPart[1][0].set(r, -0.45 * z, 0); labelsPart[2][0].set(-0.12, 0.004, 0.09); labelsPart[3][0].set(recoater.position.x, 0.085, -0.12);
      return o.cut ? labelsPart : [labelsPart[0], labelsPart[2], labelsPart[3]];
    };
    P.read = (p, num) => {
      const n = numbers(), al = phys.alloy(o.alloy);
      const big = n.verdict === "keyhole" ? L("Quá nhiều năng lượng: vũng chảy khoan thành lỗ, để lại rỗ khí", "Too much energy: the pool drills a keyhole and leaves pores")
        : n.verdict === "lack" ? L("Không ngấu: giữa các vệt còn khe hở", "Lack of fusion: gaps are left between the tracks") : L("Các vệt chồng lên nhau, kim loại đặc", "Tracks overlap: the metal comes out dense");
      const why = n.verdict === "keyhole" ? L("Kim loại dưới tia bốc hơi và ép thành một hốc sâu; hốc sập lại thì nhốt khí.", "Metal boils under the beam and is pushed into a deep cavity, which traps gas when it closes.")
        : n.verdict === "lack" ? L("Vũng chảy nhỏ hơn khoảng cách giữa các vệt hoặc nông so với lớp bột.", "The pool is too small for the track spacing, or too shallow for the layer.")
          : L("Mỗi vệt nung lại một phần vệt bên cạnh và lớp bên dưới.", "Each track remelts part of its neighbour and of the layer below.");
      return { big, why, lines: [
        [L("Vũng chảy: rộng", "Melt pool width"), num(n.pool.width * 1e6, 0) + " µm"],
        [L("sâu", "depth"), num(n.pool.depth * 1e6, 0) + " µm"],
        [L("dài", "length"), num((n.pool.front + n.pool.tail) * 1e6, 0) + " µm"],
        [L("Chỉ số ngấu (phải ≤ 1)", "Fusion index (must be ≤ 1)"), num(n.fusion, 2)],
        [L("Năng lượng so với mức làm chảy (lỗ khóa trên " + phys.KEYHOLE + ")", "Energy over melting (keyhole above " + phys.KEYHOLE + ")"), num(n.enthalpy, 0)],
        [L("Một laser in buồng đốt này mất", "One laser prints this chamber in"), num(n.hours, 0) + " h"],
        [L("Số lớp", "Layers"), num(H / (o.layer * 1e-6), 0)],
        [L("Khối lượng thành buồng đốt", "Mass of the chamber wall"), num(n.mass, 1) + " kg"],
        [L("Vũng chảy tính theo Rosenthal (nguồn điểm, không kể bay hơi)", "Pool from Rosenthal's point source, no boiling"), ""],
      ] };
    };
    P.controls = () => {
      const R_ = (label, key, min, max, step, unit) => ({ type: "range", label, min, max, step, get: () => o[key], set: (v) => { o[key] = v; }, fmt: (v) => (key === "v" ? v.toFixed(2) : Math.round(v)) + " " + unit });
      return [
        { type: "opts", label: L("Nhìn", "View"), options: [["part", L("Cả chi tiết", "The part")], ["pool", L("Vũng chảy, phóng to", "Melt pool, magnified")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } },
        R_(L("Công suất laser", "Laser power"), "P", 100, 1000, 10, "W"),
        R_(L("Tốc độ quét", "Scan speed"), "v", 0.2, 2.5, 0.05, "m/s"),
        R_(L("Khoảng cách vệt", "Track spacing"), "hatch", 40, 200, 5, "µm"),
        R_(L("Bề dày lớp", "Layer"), "layer", 20, 100, 5, "µm"),
        { type: "opts", label: L("Vật liệu", "Alloy"), options: phys.ALLOYS.map((a) => [a.id, a.name]), get: () => o.alloy, set: (v) => { o.alloy = v; } },
        { type: "check", label: L("Cắt một góc", "Cut a corner away"), get: () => o.cut, set: (v) => { o.cut = v; } },
      ];
    };
    P.clock = (p, lang) => {
      const n = numbers();
      if (p > 0.9) return lang === "vi" ? "Dỡ chi tiết" : "Unpacking";
      return (lang === "vi" ? "giờ " : "hour ") + Math.round(n.hours * p / 0.9) + " / " + Math.round(n.hours);
    };
    P.onChapter = (ch) => { o.view = ch.view || "part"; if (ch.set) Object.assign(o, { P: 500, v: 0.6, hatch: 80, layer: 30, alloy: "grcop" }, ch.set); };
    return P;
  };
})();
