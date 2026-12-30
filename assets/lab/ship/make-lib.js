/* SKY-229, package E: what the machine shop is drawn with. One shader for every surface (a shop's light is computed,
   not photographed: ceiling strips, the open door at dusk, a warm lamp, four moving point lights for arcs and lasers),
   the models baked by tools/ship/make_models.py, and particles that are functions of time, so the bar can be dragged. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit;
  const M = (window.ShipMake = window.ShipMake || { proc: {} });
  const V3 = (x, y, z) => new T.Vector3(x || 0, y || 0, z || 0);

  const ENV = `
    vec3 env(vec3 d, float r){
      float up = d.y, r2 = r * r;
      vec3 c = mix(vec3(.105, .088, .074), vec3(.120, .118, .128), smoothstep(-.3 - r, .3 + r, up));
      c = mix(c, vec3(.50, .45, .39), smoothstep(.2 + r, -.05 - r, up) * smoothstep(-.6 - r, -.15, up) * .34);   /* the lit floor, far off */
      /* tall white wall panels and windows round the shop: what polished metal shows */
      { float az = atan(d.x, d.z) * 1.43, f = abs(fract(az) - .5), w = .03 + r2 * .8;
        c += vec3(.66, .70, .80) * mix(1. - smoothstep(max(.13 - w, 0.), .13 + w, f), .26, smoothstep(.35, .9, r)) * smoothstep(-.04 - r, .08 + r, up) * (1. - smoothstep(.34, .52 + r, up)); }
      c = mix(c, vec3(.028, .030, .040), smoothstep(.45, .95, up));
      if (up > .12) { vec2 q = d.xz / up; float w = .05 + r2 * .9;
        float s = 1. - smoothstep(max(.14 - w, 0.), .14 + w, abs(fract(q.y * .62 + .5) - .5));
        c += vec3(1., .965, .91) * mix(s, .28, smoothstep(.3, .9, r)) * (1. - smoothstep(1.6, 3.2 + 3. * r, abs(q.x))) * 2.4 * smoothstep(.12, .4, up); }
      float a = atan(d.x, -d.z);
      c += vec3(.30, .48, .95) * 1.5 * (1. - smoothstep(.30 - r * .25, .36 + r * .9, abs(a + .75))) * (1. - smoothstep(.2, .3 + r, up)) * smoothstep(-.06 - r, .03, up);
      c += vec3(1., .60, .27) * pow(max(dot(d, vec3(.840, .346, .415)), 0.), mix(420., 6., r)) * mix(11., .8, r);
      c += vec3(.72, .80, 1.) * pow(max(dot(d, vec3(-.590, .443, .675)), 0.), mix(48., 3., r)) * mix(1.5, .45, r);
      return c;
    }`;

  /* one light rig per scene: the key, and four points (xyz, colour already times power) */
  function rig(o) {
    o = o || {};
    return {
      id: ++rigN, uKey: { value: V3(...(o.key || [-0.45, 0.8, 0.4])).normalize() }, uKeyC: { value: V3(...(o.keyC || [1.5, 1.45, 1.38])) },
      uP: { value: [V3(), V3(), V3(), V3()] }, uPC: { value: [V3(), V3(), V3(), V3()] }, uAmb: { value: o.amb == null ? 1 : o.amb }, uN: { value: K.noiseBlock() },
    };
  }
  let rigN = 0;
  const light = (R, i, at, col, k) => { R.uP.value[i].copy(at.isVector3 ? at : V3(...at)); R.uPC.value[i].set(col[0] * k, col[1] * k, col[2] * k); };

  const LIGHTS = `
    uniform vec3 uKey, uKeyC, uP[4], uPC[4]; uniform float uAmb;
    float gAniso = 0.;   /* how far fine sheet marks draw reflections out, up and down */
    float hline(float v){ return fract(sin(v * 91.345) * 47453.7) - .5; }
    /* cold rolled, brushed stainless: marks under a millimetre (gone once finer than the pixels), thin sheet's slow swells */
    void satin(float along, float across, inout vec3 albedo, inout float rough, inout vec3 N){
      float u = across / .0006 + along * .35, keep = 1. - smoothstep(.3, .9, fwidth(u));
      float line = mix(hline(floor(u)), hline(floor(u) + 1.), smoothstep(0., 1., fract(u))) * keep;
      float cloud = texture(uN, vec3(along * .3, across * .7, .37)).r - .5;
      albedo *= 1. + .035 * line + .03 * cloud; rough = .33 + .03 * line + .03 * cloud;
      N = normalize(N + (texture(uN, vec3(along * .19, across * .31, .21)).rgb - .5) * .04);
      gAniso = .22;
    }
    float ggx(vec3 N, vec3 V, vec3 L, float rough){ vec3 H = normalize(L + V); float a = max(rough * rough, .012), nh = max(dot(N, H), 0.), nl = max(dot(N, L), 0.), nv = max(dot(N, V), .05), a2 = a * a, q = nh * nh * (a2 - 1.) + 1.;
      return a2 / (3.14159 * q * q) * nl / (4. * (nv * (1. - a * .5) + a * .5) * (nl * (1. - a * .5) + a * .5) + 1e-4); }
    vec3 shade(vec3 albedo, float rough, float metal, vec3 N, vec3 V, vec3 W, float ao){
      vec3 F0 = mix(vec3(.04), albedo, metal), dif = albedo * (1. - metal);
      float nv = max(dot(N, V), 0.); vec3 F = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - nv, 5.);
      vec3 R = reflect(-V, N); float so = clamp(pow(nv + ao, 2.) - 1. + ao, 0., 1.);
      vec3 c = dif * (env(N, 1.) * 1.5 + vec3(.05, .046, .042) * (1. - .4 * N.y)) * ao * uAmb;
      vec3 seen = env(R, rough);
      if (gAniso > 0.) {
        vec3 along = normalize(vec3(1e-4, 1., 0.) - N * N.y); seen *= .2;
        for (int k = -2; k <= 2; k++) if (k != 0) seen += env(reflect(-V, normalize(N + along * (float(k) * gAniso * .5))), rough) * .2;
      }
      c += seen * F * so * uAmb;
      vec3 F1 = F0 + (1. - F0) * .02;
      c += (dif * max(dot(N, uKey), 0.) * .318 + F1 * ggx(N, V, uKey, rough)) * uKeyC * mix(1., ao, .5);
      for (int i = 0; i < 4; i++) { vec3 D = uP[i] - W; float d2 = dot(D, D); if (dot(uPC[i], uPC[i]) < 1e-10) continue; vec3 L = D * inversesqrt(d2 + 1e-8);
        c += (dif * max(dot(N, L) * .9 + .1, 0.) * .318 + F1 * ggx(N, V, L, max(rough, .18))) * uPC[i] / (d2 + .004) * mix(1., ao, .3); }
      return c;
    }`;

  /* colour of a body glowing at t kelvin (only above the Draper point does the eye see it), and the oxide tint of stainless by its peak */
  const HEAT = `
    vec3 glow(float t){ if (t < 750.) return vec3(0.); vec3 c = t < 1050. ? mix(vec3(.25, .0, .0), vec3(1.6, .14, .0), smoothstep(750., 1050., t)) : t < 1500. ? mix(vec3(1.6, .14, 0.), vec3(4., 1.25, .12), smoothstep(1050., 1500., t)) : mix(vec3(4., 1.25, .12), vec3(9., 7.5, 5.5), smoothstep(1500., 2100., t)); return c * smoothstep(750., 950., t); }
    vec3 tint(vec3 base, float peak){ // stainless: straw near 650 K, brown 750, purple 800, blue 850, grey above
      base = mix(base, vec3(.62, .44, .16), smoothstep(560., 650., peak));
      base = mix(base, vec3(.34, .17, .10), smoothstep(690., 760., peak));
      base = mix(base, vec3(.19, .09, .24), smoothstep(770., 830., peak));
      base = mix(base, vec3(.06, .15, .42), smoothstep(830., 880., peak));
      return mix(base, vec3(.23, .235, .245), smoothstep(930., 1040., peak)); }`;

  const SURF = {
    plain: 0, paint: 1, brushed: 2, floor: 3, powder: 4, carbon: 5, cast: 6,
  };
  /* o: { rig, color, rough, metal, surf, uniforms, vhead, vert, head, frag, side, transparent, emit, scale, brush } */
  function mat(o) {
    const u = {
      uCol: { value: V3(...(o.color || [0.5, 0.5, 0.5])) }, uRough: { value: o.rough == null ? 0.5 : o.rough }, uMetal: { value: o.metal || 0 },
      uEmit: { value: V3(...(o.emit || [0, 0, 0])) }, uScale: { value: o.scale || 1 }, uBrush: { value: V3(...(o.brush || [1, 0, 0])) },
    };
    Object.assign(u, o.rig, o.uniforms || {});
    delete u.id;
    const surf = SURF[o.surf || "plain"];
    const m = K.mat({
      uniforms: u, side: o.side == null ? T.FrontSide : o.side, transparent: !!o.transparent, depthWrite: !o.transparent,
      vertexShader: `in float aAo; out vec3 vW, vN, vO; out float vAo; ${o.vhead || ""}
        void main(){
          vec3 p = position, n = normal; vAo = aAo; vO = position;
          ${o.vert || ""}
          mat4 M = modelMatrix;
          #ifdef USE_INSTANCING
            M = M * instanceMatrix; vO += instanceMatrix[3].xyz;
          #endif
          vec4 w = M * vec4(p, 1.); vW = w.xyz; vN = mat3(M) * n;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `#define SURF ${surf}
        in vec3 vW, vN, vO; in float vAo; out vec4 o;
        uniform vec3 uCol, uEmit, uBrush; uniform float uRough, uMetal, uScale;
        ${K.NOISE} ${ENV} ${LIGHTS} ${HEAT} ${o.head || ""}
        void main(){
          vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
          #ifdef DOUBLE_SIDED
          if (dot(N, V) < 0.) N = -N;             /* a sheet seen from behind: whichever way its triangles wind */
          #endif
          vec3 albedo = uCol, emit = uEmit; float rough = uRough, metal = uMetal, ao = vAo, alpha = 1.;
          vec3 q = vO * uScale;
          #if SURF == 1
            float g = fbm(q * 1.7), f = fbm(q * 11. + 3.);
            albedo *= .80 + .42 * g; rough = clamp(rough + (f - .5) * .35, .1, 1.);
            float chip = smoothstep(.70, .78, ridge(q * 5.)) * smoothstep(.55, .75, f) ; albedo = mix(albedo, vec3(.10, .095, .09), chip); metal = mix(metal, .7, chip);
          #elif SURF == 2
            vec3 sq = q - uBrush * dot(q, uBrush) * .985;
            float s = texture(uN, sq * 9.).b, s2 = texture(uN, sq * 31.).a, bl = fbm(q * 2.3);
            albedo *= .86 + .14 * s + .14 * bl; rough = clamp(rough + (s - .5) * .22 + (s2 - .5) * .10 + (bl - .5) * .2, .06, 1.);
          #elif SURF == 6
            float g = fbm(q * 6.); albedo *= .7 + .6 * g; rough = clamp(rough + (g - .5) * .3, .2, 1.);
            N = normalize(N + (texture(uN, q * 7.).rgb - .5) * .22);
          #endif
          ${o.frag || ""}
          o = vec4(shade(albedo, rough, metal, N, V, vW, ao) + emit, alpha);
        }`,
    });
    return m;
  }

  /* the palette of the baked models */
  const PAL = {
    paint_grey: ["paint", [0.14, 0.155, 0.17], 0.42, 0], paint_white: ["paint", [0.48, 0.48, 0.45], 0.4, 0], paint_yellow: ["paint", [0.68, 0.36, 0.015], 0.4, 0],
    paint_blue: ["paint", [0.016, 0.065, 0.17], 0.36, 0], paint_red: ["paint", [0.3, 0.025, 0.016], 0.38, 0], paint_green: ["paint", [0.02, 0.095, 0.055], 0.36, 0],
    paint_orange: ["paint", [0.72, 0.14, 0.006], 0.34, 0], paint_dark: ["paint", [0.022, 0.025, 0.03], 0.4, 0],
    steel: ["brushed", [0.5, 0.49, 0.47], 0.3, 1], cast: ["cast", [0.085, 0.088, 0.092], 0.55, 0.45], dark: ["plain", [0.02, 0.02, 0.022], 0.46, 0.2],
    tool: ["brushed", [0.36, 0.31, 0.23], 0.2, 1], copper: ["brushed", [0.92, 0.44, 0.27], 0.28, 1], brass: ["brushed", [0.82, 0.57, 0.25], 0.3, 1],
    ceramic_pink: ["plain", [0.42, 0.17, 0.12], 0.3, 0], ceramic_tan: ["plain", [0.48, 0.3, 0.09], 0.25, 0], rubber: ["cast", [0.014, 0.014, 0.014], 0.65, 0],
    wall: ["paint", [0.085, 0.085, 0.082], 0.8, 0], wood: ["cast", [0.16, 0.08, 0.028], 0.7, 0], cloth: ["cast", [0.028, 0.055, 0.115], 0.85, 0], cloth_dark: ["cast", [0.016, 0.018, 0.024], 0.85, 0],
    hivis: ["plain", [0.55, 0.62, 0.01], 0.6, 0], skin: ["plain", [0.34, 0.16, 0.095], 0.55, 0], hat: ["plain", [0.74, 0.7, 0.62], 0.3, 0], glass: ["plain", [0.03, 0.03, 0.035], 0.06, 0.7],
    carbon: ["plain", [0.018, 0.018, 0.02], 0.32, 0.3],
  };
  const EMIT = { window: [0.16, 0.26, 0.55], window_dim: [0.02, 0.035, 0.07], lamp: [7, 6, 4.6], lamp_red: [5, 0.3, 0.1] };

  const cache = new Map();
  function paint(name, R) {
    const key = R.id + name;
    let m = cache.get(key);
    if (m) return m;
    if (EMIT[name]) {
      m = mat({
        rig: R, color: [0.02, 0.02, 0.025], rough: 0.1, metal: 0.3, emit: EMIT[name],
        frag: name === "window" ? "emit *= (.25 + 1.3 * smoothstep(2.6, 5.2, vW.y)) * (.55 + .9 * fbm(vW * .35)) * (1. - .85 * step(.93, fract(vW.y * 1.55)));" : "",
      });
    } else {
      const [surf, color, rough, metal] = PAL[name] || PAL.paint_grey;
      m = mat({ rig: R, surf, color, rough, metal, scale: 1, brush: [0, 1, 0] });
    }
    cache.set(key, m);
    return m;
  }

  /* every geometry drawn with these materials needs the occlusion attribute */
  function withAo(g, v) {
    if (!g.attributes.aAo) g.setAttribute("aAo", new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v == null ? 1 : v), 1));
    return g;
  }

  let models = null;
  function loadModels(kit) {
    return models || (models = Promise.all([kit.bin("make_models.bin"), kit.json("make_models.json")]).then(([bin, meta]) => {
      const geo = {};
      for (const k in meta) {
        geo[k] = {};
        for (const part in meta[k]) {
          geo[k][part] = meta[k][part].map((c) => {
            const q = new Int16Array(bin, c.p, c.nv * 3), na = new Int8Array(bin, c.n, c.nv * 4), nb = new Uint8Array(bin, c.n, c.nv * 4);
            const pos = new Float32Array(c.nv * 3), nrm = new Int8Array(c.nv * 3), ao = new Uint8Array(c.nv);
            for (let i = 0; i < c.nv; i++) {
              for (let j = 0; j < 3; j++) { pos[i * 3 + j] = c.c[j] + q[i * 3 + j] / 32767 * c.s; nrm[i * 3 + j] = na[i * 4 + j]; }
              ao[i] = nb[i * 4 + 3];
            }
            const g = new T.BufferGeometry();
            g.setAttribute("position", new T.BufferAttribute(pos, 3));
            g.setAttribute("normal", new T.BufferAttribute(nrm, 3, true));
            g.setAttribute("aAo", new T.BufferAttribute(ao, 1, true));
            g.setIndex(new T.BufferAttribute(new Uint16Array(bin.slice(c.i, c.i + c.ni * 2)), 1));
            g.computeBoundingSphere();
            return [c.mat, g];
          });
        }
      }
      /* a part of a kit as a group of meshes, lit by rig R; swap: {material: other} */
      return (kitName, part, R, swap) => {
        const g = new T.Group();
        for (const [name, geom] of geo[kitName][part]) g.add(new T.Mesh(geom, (swap && swap[name] && (typeof swap[name] === "string" ? paint(swap[name], R) : swap[name])) || paint(name, R)));
        return g;
      };
    }));
  }

  /* the shop's floor: concrete with stains and a painted lane; soft shade under the machines: [x, z, halfX, halfZ, strength] */
  function floor(R, shades, o) {
    o = o || {};
    const sh = []; for (let i = 0; i < 6; i++) { const s = (shades || [])[i] || [0, 0, 0, 0, 0]; sh.push(new T.Vector4(s[0], s[1], s[2], s[3])); }
    const str = []; for (let i = 0; i < 6; i++) str.push(((shades || [])[i] || [0, 0, 0, 0, 0])[4]);
    const m = mat({
      rig: R, surf: "floor", color: o.color || [0.07, 0.064, 0.058], rough: 0.5,
      uniforms: { uSh: { value: sh }, uShK: { value: str }, uLane: { value: o.lane == null ? 3.2 : o.lane }, uRing: { value: o.ring || 0 } },
      head: "uniform vec4 uSh[6]; uniform float uShK[6], uLane, uRing;",
      frag: `vec3 f = vW; float a = fbm(f * .11), b = fbm(f * .6 + 7.), c = texture(uN, f * 2.7).a, joint = 1. - smoothstep(0., .012, min(abs(fract(f.x / 4. + .5) - .5), abs(fract(f.z / 4. + .5) - .5)) * 4.);
        albedo *= .55 + .85 * a + .35 * (c - .5); albedo *= 1. - .45 * smoothstep(.56, .72, b) - .5 * joint;
        rough = clamp(.62 - .42 * smoothstep(.5, .72, b) + (c - .5) * .3, .14, .9);
        float lane = 1. - smoothstep(.04, .055, abs(f.z - uLane)); albedo = mix(albedo, vec3(.55, .34, .02) * (.4 + b), lane * step(.35, texture(uN, f * .9).g));
        N = normalize(N + (texture(uN, f * .8).rgb - .5) * .05);
        for (int i = 0; i < 6; i++) { if (uShK[i] <= 0.) continue; float d = length(max(abs(f.xz - uSh[i].xy) - uSh[i].zw, 0.)); ao *= 1. - uShK[i] * exp(-d * 2.6 / (.25 + .25 * min(uSh[i].z, uSh[i].w))); }
        if (uRing > 0.) { float d = abs(length(f.xz) - uRing); ao *= 1. - .6 * exp(-d * 4.); }`,
    });
    const g = withAo(new T.PlaneGeometry(o.size || 70, o.size || 70).rotateX(-Math.PI / 2));
    return new T.Mesh(g, m);
  }

  /* ---------- particles: every one a function of the time ---------- */
  const HASH = "vec3 h3(float n){ return fract(sin(vec3(n, n + 17.13, n + 41.7)) * vec3(43758.5453, 22578.1459, 19642.3490)); }";
  const seeds = (n, seed) => { const r = K.rng(seed || 5), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  function instanced(base, n, seed) {
    const g = new T.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute("position", base.attributes.position);
    if (base.attributes.normal) g.setAttribute("normal", base.attributes.normal);
    g.setAttribute("aS", new T.InstancedBufferAttribute(seeds(n, seed), 4));
    g.instanceCount = n;
    return g;
  }
  /* streaks on ballistic arcs from uFrom; o: {n, vel, spread, life, g, floor, width, streak, gain, col, seed} */
  function sparks(o) {
    const u = {
      uT: { value: 0 }, uFrom: { value: V3() }, uVel: { value: V3(...(o.vel || [0, 1, 0])) }, uSpread: { value: o.spread == null ? 1 : o.spread }, uLife: { value: o.life || 0.5 },
      uG: { value: o.g == null ? 9.81 : o.g }, uWet: { value: o.wet ? 1 : 0 }, uFloor: { value: o.floor == null ? -10 : o.floor }, uW: { value: o.width || 0.002 }, uStreak: { value: o.streak || 0.02 }, uGain: { value: o.gain == null ? 1 : o.gain }, uCol: { value: V3(...(o.col || [1, 1, 1])) },
    };
    const quad = new T.BufferGeometry();
    quad.setAttribute("position", new T.BufferAttribute(new Float32Array([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const m = K.mat({
      uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: `in vec4 aS; uniform float uT, uSpread, uLife, uG, uFloor, uW, uStreak; uniform vec3 uFrom, uVel; out vec2 q; out float vAge; ${HASH}
        vec3 at(vec3 v, float a){ vec3 p = uFrom + v * a - vec3(0., .5 * uG * a * a, 0.); if (p.y < uFloor) p.y = uFloor + (uFloor - p.y) * .22; return p; }
        void main(){
          float life = uLife * (.45 + aS.w), k = uT / life + aS.x, cyc = floor(k), age = fract(k) * life;
          vec3 h = h3(mod(cyc, 97.) * 7.31 + aS.y * 311.), h2 = h3(aS.z * 517. + mod(cyc, 89.) * 3.7);
          float z = h.x * 2. - 1., a = h.y * 6.2832; vec3 d = vec3(sqrt(1. - z * z) * cos(a), z, sqrt(1. - z * z) * sin(a));
          vec3 v = uVel * (.35 + 1.3 * h.z) + d * uSpread * (.2 + h2.x * h2.x * 1.4);
          vec3 A = (viewMatrix * vec4(at(v, age), 1.)).xyz, B = (viewMatrix * vec4(at(v, max(age - uStreak * (.5 + h2.y), 0.)), 1.)).xyz;
          vec2 s = A.xy / -A.z - B.xy / -B.z; s = length(s) > 1e-7 ? normalize(s) : vec2(1., 0.);
          vec3 P = mix(B, A, position.x) + vec3(-s.y, s.x, 0.) * position.y * uW * (.6 + h2.z) + vec3(s, 0.) * (position.x - .5) * uW;
          q = position.xy; vAge = age / life;
          gl_Position = projectionMatrix * vec4(P, 1.);
        }`,
      fragmentShader: `in vec2 q; in float vAge; out vec4 o; uniform float uGain, uWet; uniform vec3 uCol;
        void main(){ float e = 1. - abs(q.y) * 2.;
          if (uWet > .5) { o = vec4(uCol * e * sin(q.x * 3.14159) * (1. - smoothstep(.8, 1., vAge)) * uGain, 1.); return; }
          vec3 c = mix(vec3(9., 6.5, 3.), vec3(4., 1.1, .12), smoothstep(0., .45, vAge)); c = mix(c, vec3(.9, .1, .0), smoothstep(.5, 1., vAge));
          o = vec4(c * uCol * e * (.25 + .75 * q.x) * (1. - smoothstep(.75, 1., vAge)) * uGain, 1.); }`,
    });
    const s = new T.Mesh(instanced(quad, o.n || 200, o.seed), m);
    s.frustumCulled = false; s.renderOrder = 6;
    return { mesh: s, u };
  }
  /* soft puffs that rise, spread and are lit by the rig's point lights; o: {n, rig, vel, spread, life, size, grow, alpha, col, seed} */
  function smoke(o) {
    const u = Object.assign({
      uT: { value: 0 }, uFrom: { value: V3() }, uVel: { value: V3(...(o.vel || [0, 0.3, 0])) }, uBox: { value: V3(...(o.box || [0.02, 0, 0.02])) }, uLife: { value: o.life || 2 }, uSize: { value: o.size || 0.05 }, uGrow: { value: o.grow == null ? 3 : o.grow }, uA: { value: o.alpha == null ? 0.2 : o.alpha }, uSpread: { value: o.spread == null ? 0.08 : o.spread }, uCol: { value: V3(...(o.col || [0.5, 0.5, 0.52])) },
    }, o.rig);
    delete u.id;
    const quad = new T.PlaneGeometry(1, 1);
    const m = K.mat({
      uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      vertexShader: `in vec4 aS; uniform float uT, uLife, uSize, uGrow, uA, uSpread, uAmb; uniform vec3 uFrom, uVel, uBox, uCol, uP[4], uPC[4]; out vec2 q; out vec4 c; out vec2 vS; ${HASH}
        void main(){
          float life = uLife * (.7 + .6 * aS.w), k = uT / life + aS.x, cyc = floor(k), f = fract(k), age = f * life;
          vec3 h = h3(mod(cyc, 83.) * 5.17 + aS.y * 211.);
          vec3 w = uFrom + (h - .5) * uBox * 2. + uVel * age * (.6 + .8 * h.z) + uSpread * age * vec3(sin(age * 2.1 + aS.z * 9.), .5 * sin(age * 1.3 + aS.y * 7.), cos(age * 1.7 + aS.x * 5.)) * f;
          float r = uSize * (.6 + .8 * h.y) * (1. + uGrow * f);
          vec3 lit = vec3(.09, .095, .11) * uAmb; for (int i = 0; i < 4; i++) { vec3 D = uP[i] - w; lit += uPC[i] / (dot(D, D) + .02) * .05; }
          float a = uA * smoothstep(0., .12, f) * (1. - f) * (1. - f);
          c = vec4(min(lit, vec3(6.)) * uCol * a, a);
          vec4 P = viewMatrix * vec4(w, 1.); float spin = aS.z * 6.28 + age * .4 * (aS.w - .5); vec2 o2 = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy;
          P.xy += o2 * r * 2.; q = position.xy * 2.; vS = aS.xy * 7. + vec2(age * .07);
          gl_Position = projectionMatrix * P;
        }`,
      fragmentShader: `in vec2 q; in vec4 c; in vec2 vS; out vec4 o; ${K.NOISE}
        void main(){ float d = dot(q, q); if (d > 1.) discard; float n = fbm(vec3(q * .23 + vS, .37)); o = c * (1. - d) * (1. - d) * smoothstep(.25, .75, n + .12); }`,
    });
    m.uniforms.uN = o.rig.uN;
    const s = new T.Mesh(instanced(quad, o.n || 40, o.seed), m);
    s.frustumCulled = false; s.renderOrder = 8;
    return { mesh: s, u };
  }
  /* a small bright source seen through the lens */
  function flare(col, size) {
    const u = { uAt: { value: V3() }, uC: { value: V3(...col) }, uS: { value: size }, uK: { value: 1 } };
    const m = K.mat({
      uniforms: u, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      vertexShader: "uniform vec3 uAt; uniform float uS; out vec2 q; void main(){ vec4 p = viewMatrix * vec4(uAt, 1.); p.xy += position.xy * uS; p.z += uS * .25; q = position.xy; gl_Position = projectionMatrix * p; }",
      fragmentShader: "in vec2 q; out vec4 o; uniform vec3 uC; uniform float uK; void main(){ float d = length(q); if (d > 1.) discard; float c = exp(-d * d * 90.) * 3. + exp(-d * 9.) * .5 + .06 * (1. - d) * (1. - d) + .25 * exp(-abs(q.y) * 130.) * (1. - abs(q.x)); o = vec4(uC * c * uK, 1.); }",
    });
    const s = new T.Mesh(new T.PlaneGeometry(2, 2), m);
    s.frustumCulled = false; s.renderOrder = 9;
    return { mesh: s, u };
  }

  /* a canvas used as a picture on a screen in the scene */
  function screen(w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const t = new T.CanvasTexture(c); t.minFilter = T.LinearFilter; t.generateMipmaps = false;
    return { c, g: c.getContext("2d"), t };
  }

  /* what a mill and a fitter leave on the sheet: the maker's ink stencil (made up) and chalk, 4 m along by 1.83 m up */
  let marked = null;
  function marks() {
    if (marked) return marked;
    const s = screen(2048, 1024), g = s.g;
    g.fillStyle = "#000"; g.fillRect(0, 0, 2048, 1024);
    g.save(); g.scale(2048 / 4, 1024 / 1.83); g.lineCap = "round";
    const text = (t, x, y, size, col, font) => { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.fillStyle = col; g.font = font || "bold 100px monospace"; g.fillText(t, 0, 0); g.restore(); };
    for (const x of [0.25, 2.3]) { text("304L  4.0 x 1830  HEAT 71-204", x, 0.62, 0.055, "#00ff00"); text("ROLLING DIRECTION  >>>", x + 0.2, 1.37, 0.045, "#00ff00"); }
    g.strokeStyle = "#ff0000"; g.lineWidth = 0.008;
    text("R-02 / A", 1.35, 0.98, 0.14, "#ff0000", "italic 100px cursive");
    text("OK  12", 3.25, 0.5, 0.09, "#ff0000", "italic 100px cursive");
    g.beginPath(); g.ellipse(3.37, 0.47, 0.19, 0.1, 0.1, 0, 6.1); g.stroke();
    g.beginPath(); g.moveTo(1.1, 1.14); g.lineTo(1.9, 1.12); g.moveTo(1.82, 1.08); g.lineTo(1.9, 1.12); g.lineTo(1.82, 1.17); g.stroke();
    for (let x = 0.05; x < 4; x += 0.5) { g.beginPath(); g.moveTo(x, 1.7); g.lineTo(x + 0.01, 1.77); g.stroke(); }
    g.restore();
    s.t.wrapS = T.RepeatWrapping;
    return (marked = s.t);
  }
  const MARKS = `
    uniform sampler2D uMarks;
    /* m: metres along the sheet, h: metres up it */
    void marks(float m, float h, inout vec3 albedo, inout float rough, inout float metal){
      vec3 k = texture(uMarks, vec2(m / 4., h / 1.83)).rgb; float dust = .45 + .9 * texture(uN, vec3(m * 6., h * 6., .4)).b;
      float chalk = clamp(k.r * dust, 0., 1.), ink = k.g * clamp(dust + .2, 0., 1.);
      albedo = mix(albedo, vec3(.03, .035, .06), ink * .85); albedo = mix(albedo, vec3(.72, .72, .68), chalk * .85);
      metal *= 1. - .8 * max(ink, chalk); rough = mix(rough, .75, max(ink, chalk)); }`;

  M.lib = { marks, MARKS, V3, ENV, LIGHTS, HEAT, rig, light, mat, paint, PAL, withAo, loadModels, floor, sparks, smoke, flare, screen, instanced, seeds, HASH };
})();
