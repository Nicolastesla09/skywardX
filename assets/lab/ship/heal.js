/* SKY-229 D: Self-healing, after ancient building.
   Two sets. The site: a Doric column, a drum joint taken apart, an ashlar wall and one clamp joint sawn open (baked by
   tools/ship/heal_greek.py). The wall: a cut through a hull skin, struck by a pellet; every crack in it comes from the
   peridynamics runs of tools/ship/heal_pd.c, packed by heal_bake.py. What is drawn by eye: colours, the flash, sparks,
   the ice, the gauge, the pellet's run-up and the hex skin behind the cut.
   The pure part (healing time, air loss) also loads in node for the tests. */
(function (root) {
  "use strict";
  /* ---------- the numbers ---------- */
  const RG = 8.314, Q = 160e3, T_REF = 1273, W_MAX = 20, SEAM_MELT = 933;   // Q fitted to 16 h / 4 h / 1 h at 800 / 900 / 1000 degC
  const P0 = 101325, P_LOW = 70000, AIR_V = 1000, JOINT_GAP = 5e-6, SKIN = 500, DEPTH = 0.024, MU = 1.8e-5;
  /* seconds for the oxide to fill a ceramic crack of the widest kind it can fill, at T kelvin */
  const fullTime = (T) => 3600 * Math.exp(Q / RG * (1 / T - 1 / T_REF));
  /* widest crack closed after t seconds at T, micrometres: oxide grows as the square root of time */
  const closedWidth = (T, t) => (T < 800 ? 0 : W_MAX * Math.min(1, Math.sqrt(Math.max(0, t) / fullTime(T))));
  /* air leaking through dry joints of hexagon blocks 30 mm across, kg/s per square metre of skin (slow flow in a slit) */
  const jointFlow = (gap) => (2 / 0.030) * Math.pow(gap, 3) * P0 * P0 / (24 * MU * 287 * 293 * DEPTH);
  /* e-folding time of the cabin pressure, s: a hole of width w mm (round), and / or dry joints */
  function leakTau(throat, joints, C) {
    const hole = throat > 0 ? 1 / C.leakTime(AIR_V, Math.PI * Math.pow(throat / 2000, 2), 293) : 0;
    const slit = joints ? jointFlow(JOINT_GAP) * SKIN / (P0 / (287 * 293) * AIR_V) : 0;
    return hole + slit > 0 ? 1 / (hole + slit) : Infinity;
  }
  const lowTime = (tau) => tau * Math.log(P0 / P_LOW);
  const openCode = (um) => (um < 1 ? 0 : 1 + 254 * Math.min(1, Math.log(um) / Math.log(2000)));
  /* Fast impact: an aluminium Whipple shield, normal hit above 7 km/s. Christiansen's equations (Meteoroid/Debris
     Shielding, NASA TP-2003-210788), with their form seen only in search excerpts. d mm, v km/s, standoff S cm,
     sig the rear wall's yield strength in ksi, rho g/cm3 of pellet, bumper and wall. */
  const WHIP = { d: 8, v: 10, S: 10, sig: 40, rho: 2.7 };
  const bumperFor = (d, S) => (S / (d / 10) < 30 ? 0.25 : 0.20) * d;                              // mm
  const wallFor = (d, v, S) => 10 * 0.16 * Math.sqrt(d / 10) * Math.pow(WHIP.rho * WHIP.rho, 1 / 6) * Math.cbrt(Math.PI / 6 * WHIP.rho * Math.pow(d / 10, 3)) * v * Math.sqrt(70 / WHIP.sig) / Math.sqrt(S);   // mm
  const critical = (tw, v, S) => 10 * 3.918 * Math.pow(tw / 10, 2 / 3) * Math.cbrt(S) * Math.cbrt(WHIP.sig / 70) / (Math.cbrt(WHIP.rho) * Math.pow(WHIP.rho, 1 / 9) * Math.pow(v, 2 / 3));   // mm
  const impactJ = (d, v) => 0.5 * WHIP.rho * 1000 * Math.PI / 6 * Math.pow(d / 1000, 3) * v * v;   // v in m/s
  const shield = (() => { const tb = bumperFor(WHIP.d, WHIP.S), tw = wallFor(WHIP.d, WHIP.v, WHIP.S); return { tb, tw, S: WHIP.S, holds: critical(tw, WHIP.v, WHIP.S), kgm2: (tb + tw) * WHIP.rho }; })();
  const pure = { WHIP, bumperFor, wallFor, critical, impactJ, shield, fullTime, closedWidth, jointFlow, leakTau, lowTime, openCode, W_MAX, SEAM_MELT, AIR_V };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  root.ShipHeal = pure;

  const S = 100;                                 // the cut is drawn in centimetres
  const SIZES = [5, 8, 12], SPEEDS = [80, 150, 300], HV = 10000;

  function build(kit) {
    const { T, K, L, ctx } = kit;
    const calm = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = { set: "site", view: "all", wall: 2, d: 8, v: 150, play: -1, frame: 0, temp: 1100, heat: -1, liner: false, dip: 1, after: 0 };
    let meta = null, clock = 0, shake = 0, sent = 0;
    const runs = {};
    const uN = { value: K.noiseBlock() };
    const V = (x, y, z) => new T.Vector3(x, y, z);

    const unzip = async (buf) => {
      const b = new Uint8Array(buf);
      if (b[0] !== 31 || b[1] !== 139) return buf;            // the server has unpacked it already
      return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    };

    /* ================================================================ the site ====================================== */
    const site = new T.Scene();
    const SUN = V(-0.62, 0.56, 0.55).normalize();
    const skyGLSL = `
      vec3 skyc(vec3 d){
        float h = d.y, s = max(dot(d, uSun), 0.);
        vec3 c = mix(vec3(.66, .47, .33), vec3(.06, .15, .38), smoothstep(-.02, .45, h));
        c = mix(c, vec3(.30, .40, .60), smoothstep(.0, .16, h) * (1. - smoothstep(.16, .5, h)) * .55);
        c += vec3(1., .66, .35) * (pow(s, 6.) * .28 + pow(s, 900.) * 9.);
        return c;
      }`;
    const skyMat = K.mat({ side: T.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN }, uN },
      vertexShader: "out vec3 d; void main(){ d = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }",
      fragmentShader: K.NOISE + "uniform vec3 uSun; in vec3 d; out vec4 o;" + skyGLSL + `
        void main(){ vec3 n = normalize(d); vec3 c = skyc(n);
          float cl = fbm(vec3(n.x / (n.y + .25), 0., n.z / (n.y + .25)) * .23);
          c = mix(c, vec3(.92, .70, .50), smoothstep(.52, .72, cl) * smoothstep(.02, .18, n.y) * .7);
          float a = atan(n.z, n.x);
          float r1 = .035 + .055 * fbm(vec3(cos(a), .3, sin(a)) * .9) , r2 = .012 + .05 * fbm(vec3(cos(a), .7, sin(a)) * 1.7);
          c = mix(c, vec3(.24, .24, .34), smoothstep(r1 + .002, r1 - .002, n.y));
          c = mix(c, vec3(.15, .115, .11) * (.8 + .5 * fbm(n * 14.)), smoothstep(r2 + .002, r2 - .002, n.y));
          o = vec4(c, 1.); }` });
    const skyDome = new T.Mesh(new T.SphereGeometry(400, 48, 24), skyMat);
    skyDome.frustumCulled = false; skyDome.renderOrder = -5;
    site.add(skyDome);

    const stone = K.mat({ side: T.DoubleSide, uniforms: { uSun: { value: SUN }, uN },
      vertexShader: "in vec3 aN; in float aSun, aSky, aMat; out vec3 p, n; out float vs, va, vm; void main(){ p = position; n = aN; vs = aSun; va = aSky; vm = aMat; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: K.NOISE + "uniform vec3 uSun; in vec3 p, n; in float vs, va, vm; out vec4 o;" + skyGLSL + `
        float nz(vec3 q){ return texture(uN, q).r; }
        void main(){
          int m = int(vm + .5);
          vec3 N = normalize(n), E = normalize(cameraPosition - p);
          if (dot(N, E) < -.2) N = -N;
          float big = fbm(p * .16), mid = fbm(p * .9 + 3.1), fine = fbm(p * 5.3), grain = texture(uN, p * 6.7).b;
          vec3 alb; float rough = .6, spec = .04, thin = 0.;
          vec3 bump = vec3(nz(p * 2.3) - .5, nz(p * 2.3 + .37) - .5, nz(p * 2.3 + .71) - .5) * .5 + vec3(nz(p * 9.) - .5, nz(p * 9. + .2) - .5, nz(p * 9. + .6) - .5) * .35;
          if (m == 0 || m == 5) {
            /* Pentelic marble: warm white, grey veins with a green cast, the honey skin of iron on the weather side */
            alb = vec3(.70, .64, .53);
            float vein = 1. - abs(fbm(vec3(p.x * .35, p.y * 1.6, p.z * .35) + mid * .5) - .5) * 2.;
            alb = mix(alb, vec3(.33, .36, .33), smoothstep(.93, .998, vein) * (m == 5 ? .22 : .5));
            if (m == 0) {
              float patina = smoothstep(.44, .72, big * .7 + mid * .45) ;
              alb = mix(alb, vec3(.60, .41, .22), patina * .66);
              alb = mix(alb, vec3(.30, .22, .15), smoothstep(.62, .80, fbm(p * 1.9 + 9.)) * .4);
              alb *= .86 + .28 * fine;
              /* claw chisel: fine parallel furrows, turning from stone to stone */
              float a = floor(p.x * .8) * 1.7 + floor(p.y * 2.) * 2.3;
              float t = dot(p, vec3(cos(a), sin(a), .6)) * 240.;
              float fw = clamp(1. - fwidth(t) * .5, 0., 1.);
              N = normalize(N + bump * .16 + vec3(cos(a), sin(a), 0.) * sin(t + fine * 9.) * .09 * fw * smoothstep(.45, .65, mid));
              alb *= 1. - .18 * smoothstep(.70, .78, nz(p * 3.7 + 1.3));   // small knocks and pits
            } else { alb *= (.82 + .36 * nz(p * 31.)) * (.88 + .24 * nz(p * 7. + .5)); N = normalize(N + bump * .12 + (vec3(nz(p * 29.), nz(p * 29. + .3), nz(p * 29. + .6)) - .5) * .35); rough = .35; spec = .12; }
            thin = .35; spec = .05;
          } else if (m == 1) { alb = mix(vec3(.022, .019, .019), vec3(.085, .030, .012), smoothstep(.58, .78, fbm(p * 14.))); spec = .30; rough = .5; N = normalize(N + bump * .3); }
          else if (m == 2) { alb = vec3(.085, .125, .22) * (.8 + .45 * mid); spec = .7; rough = .32; N = normalize(N + bump * .25); }
          else if (m == 3) {
            float ring = fract(length(p.xz - vec2(-.55, -.35)) * 80. + fine * 2.);
            alb = mix(vec3(.20, .095, .04), vec3(.40, .22, .10), ring) * (.75 + .5 * grain); N = normalize(N + bump * .2);
          } else if (m == 4) {
            vec3 r = mat3(.80, .36, -.48, -.60, .48, -.64, 0., .80, .60) * p;
            float peb = smoothstep(.36, .46, nz(r * .71) * nz(p * .93 + .4) + .12 * grain), dry = fbm(r * .23 + 5.);
            alb = mix(vec3(.36, .25, .145), vec3(.52, .41, .27), dry) * (.75 + .5 * fine);
            alb = mix(alb, vec3(.56, .49, .39), peb * .6);
            alb = mix(alb, vec3(.17, .17, .08), smoothstep(.62, .76, fbm(p * .8 + 2.)) * .7);
            N = normalize(N + bump * 1.1);
          } else { alb = m == 6 ? vec3(.55, .05, .03) : vec3(.72, .70, .64); spec = .1; }
          float nl = dot(N, uSun);
          float sun = max(nl, 0.) * vs;
          vec3 c = alb * (vec3(1., .76, .49) * 2.25 * sun
            + vec3(.30, .43, .74) * .52 * va * (.55 + .45 * N.y)
            + vec3(.62, .40, .20) * .34 * va * (.5 - .5 * N.y)
            + vec3(.045) * va);
          /* marble lets light in a little: warm where the sun grazes an edge and in the shade of thin parts */
          c += alb * vec3(1., .55, .28) * thin * pow(max(0., 1. - abs(nl)), 3.) * vs * .8;
          vec3 H = normalize(uSun + E);
          c += vec3(1., .85, .65) * spec * vs * pow(max(dot(N, H), 0.), mix(260., 14., rough)) * 5. * step(0., nl);
          if (m == 1 || m == 2) c += skyc(reflect(-E, N)) * spec * .35 * va;
          float dist = length(cameraPosition - p);
          c = mix(c, skyc(normalize(vec3(-E.x, .03, -E.z))) * .8, 1. - exp(-max(dist - 24., 0.) * .009));
          o = vec4(c, 1.); }` });

    /* a sawn block of Roman mortar (drawn by eye after the photographs' description in the paper): gravel of tuff and
       brick in a grey paste, white lumps of lime, and a crack through a lump that new calcite fills when water comes */
    const lime = { uSun: { value: SUN }, uN, uFill: { value: 0 } };
    {
      const m = new T.Mesh(new T.BoxGeometry(0.9, 0.62, 0.42, 2, 2, 2), K.mat({ uniforms: lime,
        vertexShader: "out vec3 p, n, l; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; l = position; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: K.NOISE + `uniform vec3 uSun; uniform float uFill; in vec3 p, n, l; out vec4 o;
          float hash(vec2 c){ return fract(sin(dot(c, vec2(41.3, 289.1))) * 43758.5453); }
          void main(){
            vec2 q = l.xy + vec2(l.z, l.z * .4);
            float g = fbm(vec3(q * 2.1, .3)), fine = texture(uN, vec3(q * 9., .5)).b;
            vec3 alb = vec3(.34, .30, .25) * (.75 + .5 * fine);
            /* pieces of tuff and brick: rounded, of two sizes, each lit at its upper edge */
            for (int k = 0; k < 2; k++) {
              vec2 c = q * (k == 0 ? 7. : 17.) + float(k) * 3.7, id = floor(c), who = id, at = vec2(0.); float best = 9.;
              for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 t = id + vec2(i, j), dv = c - t - .2 - .6 * vec2(hash(t), hash(t + 7.)); float d = length(dv * vec2(.85 + .4 * hash(t + 1.), 1.)) + (g - .5) * .35; if (d < best) { best = d; who = t; at = dv; } }
              float h = hash(who + 3.), r = .22 + .22 * hash(who + 5.);
              if (h > .42) alb = mix(alb, (h > .86 ? vec3(.30, .13, .07) : h > .62 ? vec3(.17, .15, .13) : vec3(.40, .32, .21)) * (.82 + .36 * fine) * (1. + .5 * at.y), smoothstep(r + .03, r - .03, best));
            }
            /* lumps of lime */
            float lump = 0.;
            vec2 L[4] = vec2[4](vec2(-.02, .04), vec2(-.27, -.13), vec2(.25, .17), vec2(.20, -.19));
            float R[4] = float[4](.085, .045, .04, .032);
            for (int i = 0; i < 4; i++) lump = max(lump, smoothstep(R[i], R[i] * .8, length(q - L[i]) + (g - .5) * .05));
            alb = mix(alb, vec3(.86, .84, .78) * (.85 + .3 * fine), lump);
            /* the crack, through the large lump */
            float x = q.x + .05 * sin(q.y * 17.) + (fbm(vec3(q * 5., .7)) - .5) * .11 + .015;
            float crack = smoothstep(.013, .004, abs(x)) * step(abs(q.y), .31);
            float filled = smoothstep(.0, .25, uFill * 1.35 - length(q - L[0]) - (fine - .5) * .1);
            alb = mix(alb, mix(vec3(.012, .009, .007), vec3(.82, .83, .80) * (.8 + .5 * texture(uN, vec3(q * 31., .1)).r), filled), crack);
            float nl = max(dot(n, uSun), 0.);
            vec3 col = alb * (vec3(1., .76, .49) * 2.0 * nl + vec3(.30, .43, .74) * .55 + vec3(.62, .40, .20) * .3 * (.5 - .5 * n.y));
            /* the water that wakes it: a wet sheen near the crack */
            vec3 H = normalize(uSun + normalize(cameraPosition - p));
            float wet = smoothstep(.12, .0, abs(x)) * step(.02, uFill) * (1. - smoothstep(.85, 1., uFill));
            col = mix(col, col * vec3(.62, .66, .72), wet) + vec3(.7, .8, 1.) * wet * (.05 + pow(max(dot(n, H), 0.), 30.) * .8);
            o = vec4(col, 1.); }` }));
      m.position.set(3.75, 0.31, 0.75); m.rotation.y = -0.12;
      site.add(m);
    }
    async function loadSite() {
      const b = await unzip(await kit.bin("heal_greek.bin"));
      const [nv, ni] = new Int32Array(b, 0, 2), scale = new Float32Array(b, 8, 1)[0];
      let at = 12;
      const q = new Int16Array(b.slice(at, at + nv * 6)); at += nv * 6;
      const nn = new Int8Array(b, at, nv * 3); at += nv * 3;
      const sun = new Uint8Array(b, at, nv); at += nv;
      const sky = new Uint8Array(b, at, nv); at += nv;
      const mat = new Uint8Array(b, at, nv); at += nv;
      const di = new Int32Array(b.slice(at, at + ni * 4)), idx = new Uint32Array(ni);
      for (let i = 0, a = 0; i < ni; i++) idx[i] = a += di[i];
      const pos = new Float32Array(nv * 3);
      for (let i = 0; i < nv * 3; i++) pos[i] = q[i] * scale;
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3));
      g.setAttribute("aN", new T.BufferAttribute(nn, 3, true));
      g.setAttribute("aSun", new T.BufferAttribute(sun, 1, true));
      g.setAttribute("aSky", new T.BufferAttribute(sky, 1, true));
      g.setAttribute("aMat", new T.BufferAttribute(mat, 1));
      g.setIndex(new T.BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      site.add(new T.Mesh(g, stone));
    }
    /* dust in the low sun */
    const motes = (() => {
      const n = ctx.low ? 250 : 900, a = new Float32Array(n * 3), r = K.rng(5);
      for (let i = 0; i < n; i++) { a[i * 3] = (r() - 0.5) * 16; a[i * 3 + 1] = -1 + r() * 6; a[i * 3 + 2] = (r() - 0.4) * 10; }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(a, 3));
      const m = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT: { value: 0 } },
        vertexShader: "uniform float uT; out float k; void main(){ vec3 p = position; p.x += .25 * sin(uT * .11 + position.y * 3.); p.y += .2 * sin(uT * .17 + position.x * 2.); vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(14. / -q.z, 1., 4.); k = .5 + .5 * sin(position.x * 37. + uT); }",
        fragmentShader: "in float k; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(vec3(1., .75, .45) * .22 * k * smoothstep(1., 0., d), 1.); }" });
      const pts = new T.Points(g, m); pts.frustumCulled = false; site.add(pts); return m;
    })();

    /* ================================================================ the wall ====================================== */
    const hull = new T.Scene();
    const uW = { uN, uT: { value: 0 }, uFlash: { value: 0 }, uHit: { value: V(0, 2.4, 0) } };
    /* the dark of orbit with the lit limb of the Earth under the skin's edge */
    const space = new T.Mesh(new T.SphereGeometry(500, 48, 24), K.mat({ side: T.BackSide, depthWrite: false, uniforms: { uN, uLimb: { value: 0.34 } },
      vertexShader: "out vec3 d; void main(){ d = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }",
      fragmentShader: K.NOISE + `uniform float uLimb; in vec3 d; out vec4 o; void main(){ vec3 n = normalize(d);
        vec3 cell = floor(n * 240.); float r = fract(sin(dot(cell, vec3(12.99, 78.23, 37.72))) * 43758.5);
        vec3 c = vec3(.003, .005, .010) + step(.9975, r) * .55 * fract(r * 977.) * smoothstep(.5, .15, length(fract(n * 240.) - .5));
        float h = n.y + uLimb + .12 * n.x;
        float land = smoothstep(.47, .60, fbm(n * .55)), cl = smoothstep(.46, .78, fbm(n * .9 + vec3(fbm(n * 1.7) * .5) + 3.));
        vec3 earth = mix(mix(vec3(.010, .045, .12), vec3(.060, .055, .035), land), vec3(.28, .32, .38), cl) * smoothstep(-1.2, .0, h + .3) * .7;
        c = mix(c, earth, smoothstep(.003, -.003, h));
        c += vec3(.14, .34, .80) * (exp(-abs(h) * 45.) * .8 + exp(-max(h, 0.) * 11.) * .07 * step(0., h));
        o = vec4(c, 1.); }` }));
    space.frustumCulled = false; space.renderOrder = -5; hull.add(space);

    /* the rest of the skin running back from the cut: hex blocks (the pattern is drawn; the cut in front is solved) */
    const lightGLSL = `
      uniform vec3 uHit; uniform float uFlash;
      vec3 lit(vec3 alb, vec3 N, vec3 P, float metal, float rough){
        vec3 E = normalize(cameraPosition - P);
        vec3 K1 = normalize(vec3(-.55, .7, .48)), K2 = normalize(vec3(.8, .15, .3));
        float d1 = max(dot(N, K1), 0.), d2 = max(dot(N, K2), 0.);
        vec3 c = alb * (1. - metal * .7) * (vec3(1., .93, .83) * 2.1 * d1 + vec3(.25, .42, .8) * .8 * d2 + vec3(.10, .14, .22) * (1.2 - .5 * N.y));
        vec3 f = mix(vec3(.04), alb, metal);
        float p = mix(220., 12., rough);
        c += f * (vec3(1., .93, .83) * pow(max(dot(N, normalize(K1 + E)), 0.), p) * (p + 8.) * .06 + vec3(.25, .42, .8) * pow(max(dot(N, normalize(K2 + E)), 0.), p) * (p + 8.) * .03);
        vec3 r = reflect(-E, N);
        c += f * mix(vec3(.04, .06, .10), vec3(.55, .62, .75), smoothstep(-.1, .8, r.y)) * (1. - rough) * 1.4;
        vec3 h = uHit - P; float q = dot(h, h);
        c += alb * vec3(1., .6, .3) * uFlash * max(dot(N, h) / sqrt(q + .01), 0.) * 14. / (1. + q);
        return c;
      }`;
    {
      const r = 1.5 * 2 / Math.sqrt(3), geo = new T.CylinderGeometry(r * 0.965, r * 0.975, 2.4, 6, 1);
      const list = [];
      for (let j = 0; j < (ctx.low ? 6 : 11); j++) for (let i = -9; i <= 9; i++) {
        const x = i * 3 + (j & 1 ? 1.5 : 0), z = -3.3 - 1.3 - j * r * 1.5;
        list.push([x, z]);
      }
      const m = new T.InstancedMesh(geo, K.mat({ uniforms: uW,
        vertexShader: "out vec3 p, n, l; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); p = w.xyz; l = position; n = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: K.NOISE + "in vec3 p, n, l; out vec4 o;" + lightGLSL + `
          void main(){ float g = fbm(p * .21), s = texture(uN, p * .9).b;
            vec3 alb = mix(vec3(.035, .038, .045), vec3(.085, .075, .065), smoothstep(.4, .65, g)) * (.8 + .4 * s);
            vec3 N = normalize(n + (vec3(texture(uN, p * .3).r, texture(uN, p * .3 + .4).r, texture(uN, p * .3 + .7).r) - .5) * .22);
            vec3 c = lit(alb, N, p, .15, .42 + .3 * s);
            c *= exp(-max(-p.z - 6., 0.) * .035);
            o = vec4(c, 1.); }` }), list.length);
      const M = new T.Matrix4();
      list.forEach(([x, z], i) => m.setMatrixAt(i, M.makeTranslation(x, 1.2 - 0.0006 * x * x * 10 + Math.sin(i * 12.9) * 0.02, z)));
      m.frustumCulled = false;
      hull.add(m);
    }

    /* the cut itself. Unbroken stone is one smooth face: a sheet whose points are the solver's particles, carried where
       the solver put them, with their damage in a texture that the shader reads with a cubic filter. Only particles that
       came loose are drawn one by one, as angular chips (their shapes, turn and thickness by eye). */
    const DEEP = 3.2, ZS = 8;
    const sectionMat = (tex, wall) => K.mat({ side: T.DoubleSide, uniforms: Object.assign({ uMap: { value: tex }, uWall: wall, uGlow: { value: 0 } }, uW),
      vertexShader: "in vec2 aRef; in float aFace; out vec3 p, n; out vec2 ref; out float face; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = normal; ref = aRef; face = aFace; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + "uniform sampler2D uMap; uniform float uWall, uGlow, uT; in vec3 p, n; in vec2 ref; in float face; out vec4 o;" + lightGLSL + `
        const vec2 RES = vec2(360., 48.);
        /* cubic B-spline through four bilinear taps */
        vec4 cubic(vec2 uv){
          vec2 x = uv * RES - .5, i = floor(x), f = x - i, f2 = f * f, f3 = f2 * f;
          vec2 w0 = (1. - 3. * f + 3. * f2 - f3) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
          vec2 g0 = w0 + w1, g1 = w2 + w3, h0 = (i - .5 + w1 / g0) / RES, h1 = (i + 1.5 + w3 / g1) / RES;
          return g0.y * (g0.x * texture(uMap, h0) + g1.x * texture(uMap, vec2(h1.x, h0.y))) + g1.y * (g0.x * texture(uMap, vec2(h0.x, h1.y)) + g1.x * texture(uMap, h1));
        }
        vec2 shard(vec2 x){ vec2 i = floor(x), f = x - i; float d1 = 9., d2 = 9., id = 0.;
          for (int u = -1; u < 2; u++) for (int v = -1; v < 2; v++) { vec2 g = vec2(u, v), c = i + g; vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); float d = length(g + h - f);
            if (d < d1) { d2 = d1; d1 = d; id = fract(h.x * 7.3 + h.y * 3.1); } else if (d < d2) d2 = d; }
          return vec2(d2 - d1, id); }
        float blockX(float j, float y){ return (j - 3.5) * 3. + (mod(j, 2.) > .5 ? -.3 : .3) * sin(6.2831853 * y / 2.4); }
        void main(){
          /* a piece that has flown off is not joined to the rest by a stretched skin */
          if (length(fwidth(p.xy)) > 3.6 * length(fwidth(ref)) + .02) discard;
          float top = step(.5, face) * step(face, 1.5), depth = -p.z;
          vec3 q = vec3(ref, p.z);
          vec2 at = ref;
          if (face > .5 && face < 2.5) at.x += (texture(uN, vec3(ref.x * .4, p.z * .9, .3)).r - .5) * depth * .9;   // on the outer faces a crack wanders
          /* grain: the edge of a break follows the grains */
          float fine = texture(uN, q * 3.1).b - .5, fine2 = texture(uN, q * 7.7 + .3).b - .5;
          at += vec2(texture(uN, q * 2.3).r - .5, texture(uN, q * 2.3 + .5).r - .5) * .07;
          vec2 uv = vec2((at.x + 9.) / 18., at.y / 2.4);
          vec4 s = cubic(uv);
          float fade = 1.;
          if (face > .5 && face < 2.5) fade = 1. - smoothstep(.25, 1.5, depth + fine * 1.4);     // the slice says nothing about the depth: by eye
          if (s.g * fade > .5 + fine * .35) discard;                                            // gone: its chips are drawn apart
          float D = s.r * fade + fine * .07 + fine2 * .04;
          /* the slope of the same field gives the broken lips their lit and shaded sides */
          vec2 e = vec2(1.2 / RES.x, 1.2 / RES.y);
          vec2 slope = vec2(texture(uMap, uv + vec2(e.x, 0.)).r - texture(uMap, uv - vec2(e.x, 0.)).r, texture(uMap, uv + vec2(0., e.y)).r - texture(uMap, uv - vec2(0., e.y)).r) * fade;

          float metal = 0., joint = 9.;
          for (int j = 1; j <= 6; j++) joint = min(joint, abs(ref.x - blockX(float(j), ref.y)));
          float aa = max(fwidth(ref.x), .006);
          if (uWall > 1.5) metal = 1. - smoothstep(.075 - aa, .075 + aa, joint);
          vec3 alb = vec3(.140, .128, .108) * (.96 + .09 * fine2) * (.96 + .09 * texture(uN, q * .55).b);
          alb *= 1. - .16 * smoothstep(.20, .34, texture(uN, q * 9.).r - .5);
          float m = .03, rough = .72;
          if (metal > 0.) { alb = mix(alb, vec3(.70, .71, .74) * (.9 + .2 * fine), metal); m = mix(m, .9, metal); rough = mix(rough, .36, metal); }
          if (uWall > 1.5) alb *= 1. - .55 * (1. - smoothstep(0., aa * 1.6, abs(joint - .085)));
          if (uWall > .5 && uWall < 1.5) alb *= 1. - .85 * (1. - smoothstep(.012, .012 + aa * 1.3, joint));
          vec3 N = normalize(n + (vec3(fine, fine2, fine - fine2)) * .10);
          /* the outer face carries a black glassy coat */
          if (face > .5) { alb *= .75; rough = .8; }
          if (top > .5) { alb = vec3(.03, .032, .04) * (.9 + .3 * fine2); rough = .38; m = 0.; }
          else if (face < .5) { float coat = smoothstep(2.27, 2.29, ref.y) * (1. - metal); alb = mix(alb, vec3(.035, .036, .045), coat); rough = mix(rough, .3, coat); }
          vec3 c = lit(alb, N, p, m, rough);

          float chip = smoothstep(.15, .21, D) * (1. - smoothstep(.22, .27, D));
          float core = smoothstep(.228, .278, D);
          if (chip + core > 0.) {
            c = mix(c, lit(vec3(.27, .245, .20) * (.85 + .4 * fine2), normalize(n + vec3(slope * 2.2, 0.)), p, .03, .8), chip * .85);
            /* the inside: dark, darker the further from the lips */
            vec3 inside = vec3(.022, .018, .014) * (1. - smoothstep(.25, .42, D)) + vec3(.004, .003, .003);
            inside += vec3(.05, .042, .032) * max(0., slope.y * 1.6 - slope.x * .8) * (1. - smoothstep(.3, .45, D));
            float crushed = smoothstep(.58, .76, D);
            if (crushed > 0.) {
              vec2 big = shard(ref * 3.6 + .7), small = shard(ref * 11.);
              vec2 sh = big.y > .55 ? big : small;
              vec3 tilt = vec3(fract(sh.y * 17.), fract(sh.y * 31.), .5) - .5;
              vec3 piece = lit(vec3(.135, .120, .096) * (.45 + .9 * fract(sh.y * 5.)), normalize(n + tilt * 1.3), p, .03, .8);
              vec3 powder = lit(vec3(.19, .170, .138) * (.6 + .8 * (fine2 + .5)), normalize(n + vec3(fine, fine2, .0) * 2.), p, .03, .9) * .7;
              vec3 heap = mix(inside, sh.y > .25 ? piece : powder, smoothstep(.02, .12, sh.x));
              inside = mix(inside, heap, crushed);
            }
            float closes = smoothstep(.3, .6, s.b / max(s.r, .05));
            if (closes > 0.) {
              /* filled by new oxide: pale, a little glassy, and still hot while the heat is on */
              vec3 fill = lit(vec3(.66, .63, .54) * (.85 + .5 * fine2), N, p, .05, .35) * .8;
              fill += vec3(1., .36, .06) * uGlow * (2.2 + 1.6 * sin(uT * 7. + ref.x * 9. + ref.y * 13.) + 4. * max(fine2, 0.));
              inside = mix(inside, mix(fill, inside, crushed * .6), closes);
            }
            inside += vec3(1., .22, .03) * uGlow * .03;
            c = mix(c, inside, core);
          }
          c += vec3(1., .40, .08) * uGlow * smoothstep(.06, .24, D) * smoothstep(0., .5, s.b / max(s.r, .05)) * (1. - core) * .55;
          o = vec4(c, 1.); }` });

    /* three shapes of chip: a few-sided solid with its corners pushed about */
    const chipGeo = [new T.TetrahedronGeometry(0.8), new T.OctahedronGeometry(0.68), new T.IcosahedronGeometry(0.6)].map((g0, k) => {
      const g = g0.index ? g0.toNonIndexed() : g0, a = g.attributes.position;
      const h = (x) => { const v = Math.sin(x) * 43758.5453; return v - Math.floor(v); };
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i), y = a.getY(i), z = a.getZ(i), id = Math.round(x * 50) * 7.1 + Math.round(y * 50) * 13.7 + Math.round(z * 50) * 29.3 + k;
        const f = 0.55 + 0.9 * h(id);
        a.setXYZ(i, x * f * 1.25, y * f * 0.8, z * f);
      }
      g.computeVertexNormals();
      return g;
    });
    const chipMat = K.mat({ uniforms: uW,
      vertexShader: "in float aM; out vec3 p, n; out float metal; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); p = w.xyz; n = normalize(mat3(instanceMatrix) * normal); metal = aM; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + "in vec3 p, n; in float metal; out vec4 o;" + lightGLSL + "void main(){ float f = texture(uN, p * 3.).b; vec3 alb = mix(vec3(.19, .17, .138) * (.55 + .9 * f), vec3(.6, .61, .64), metal); o = vec4(lit(alb, n, p, metal * .85 + .03, mix(.8, .4, metal)), 1.); }" });

    class Cut {
      constructor() {
        const { nx, ny } = meta, n = nx * ny;
        this.tex = new T.DataTexture(new Uint8Array(n * 4), nx, ny, T.RGBAFormat);
        this.tex.magFilter = this.tex.minFilter = T.LinearFilter;
        /* points of the sheet: the face, then the outer and inner surfaces running back, then the two ends */
        const map = [], z = [], face = [], idx = [];
        const grid = (cols, rows, at) => {
          const base = map.length;
          for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = at(c, r); map.push(v[0]); z.push(v[1]); face.push(v[2]); }
          for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) { const a = base + r * cols + c; idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols); }
        };
        grid(nx, ny, (c, r) => [r * nx + c, 0, 0]);
        grid(nx, ZS + 1, (c, r) => [(ny - 1) * nx + c, -DEEP * r / ZS, 1]);
        grid(nx, 2, (c, r) => [c, -DEEP * (1 - r), 2]);
        for (const c0 of [0, nx - 1]) grid(ny, 2, (c, r) => [c * nx + c0, -DEEP * r, 3]);
        this.map = Int32Array.from(map);
        const g = this.g = new T.BufferGeometry(), V_ = map.length;
        const ref = new Float32Array(V_ * 2), nor = new Float32Array(V_ * 3), pos = new Float32Array(V_ * 3);
        this.edge = new Float32Array(V_ * 2);                    // half a spacing outwards at the rim
        for (let i = 0; i < V_; i++) {
          const p = map[i], ix = p % nx, iy = (p / nx) | 0, d = meta.dx * S, f = face[i];
          this.edge[i * 2] = (ix === 0 ? -d / 2 : ix === nx - 1 ? d / 2 : 0); this.edge[i * 2 + 1] = (iy === 0 ? -d / 2 : iy === ny - 1 ? d / 2 : 0);
          ref[i * 2] = -9 + (ix + 0.5) * d + this.edge[i * 2]; ref[i * 2 + 1] = (iy + 0.5) * d + this.edge[i * 2 + 1];
          if (f === 0) nor[i * 3 + 2] = 1; else if (f === 1) nor[i * 3 + 1] = 1; else if (f === 2) nor[i * 3 + 1] = -1; else nor[i * 3] = ix ? 1 : -1;
          pos[i * 3 + 2] = z[i];
        }
        g.setIndex(idx);
        g.setAttribute("position", this.aPos = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage));
        g.setAttribute("normal", new T.BufferAttribute(nor, 3));
        g.setAttribute("aRef", new T.BufferAttribute(ref, 2));
        g.setAttribute("aFace", new T.BufferAttribute(Float32Array.from(face), 1));
        this.wall = { value: 0 };
        this.mat = sectionMat(this.tex, this.wall);
        const skin = new T.Mesh(g, this.mat); skin.frustumCulled = false;
        this.mesh = new T.Group(); this.mesh.add(skin);
        this.at_ = new Float32Array(n * 2); this.free = new Uint8Array(n); this.angle = new Float32Array(n);
        this.chips = []; this.key = ""; this.paint = "";
        this.um = 0; this.seamUm = 0;
      }
      load(run, wall) {
        this.run = run; this.wall.value = wall; this.key = this.paint = "";
        const { nx, ny } = meta, n = nx * ny;
        this.metal = new Uint8Array(n);
        for (let i = 0; i < n; i++) this.metal[i] = seamAt(wall, -9 + (i % nx + 0.5) * meta.dx * S, (Math.floor(i / nx) + 0.5) * meta.dx * S);
        /* particles that are not part of any piece, ordered from the rim of each hole inwards */
        const done = new Uint8Array(n), near = (i) => [i % nx ? i - 1 : -1, i % nx < nx - 1 ? i + 1 : -1, i - nx, i + nx].filter((j) => j >= 0 && j < n);
        let left = [];
        for (let i = 0; i < n; i++) if (run.piece[i] === 65535) left.push(i); else done[i] = 1;
        this.loose = left.slice(); this.fill = [];
        while (left.length) {
          const now = [], later = [];
          for (const i of left) { const js = near(i).filter((j) => done[j]); if (js.length) now.push([i, js]); else later.push(i); }
          if (!now.length) break;
          for (const [i, js] of now) { done[i] = 1; this.fill.push([i, js]); }
          left = later;
        }
        for (const m of this.chips) this.mesh.remove(m);
        this.chips = chipGeo.map((g0, k) => {
          const count = Math.ceil(this.loose.length / 3) + 1, g = g0.clone(), aM = new Float32Array(count);
          for (let j = k, c = 0; j < this.loose.length; j += 3, c++) aM[c] = this.metal[this.loose[j]];
          g.setAttribute("aM", new T.InstancedBufferAttribute(aM, 1));
          const m = new T.InstancedMesh(g, chipMat, count);
          m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.count = 0;
          this.mesh.add(m);
          return m;
        });
      }
      /* f: frame as a number with a fraction; extra: seconds of flight beyond the last frame */
      pose(f, extra, shown) {
        const run = this.run, key = f.toFixed(3) + "," + extra.toExponential(2);
        const paint = shown.toFixed(2) + "," + this.um.toFixed(2) + "," + this.seamUm.toFixed(2);
        const moved = key !== this.key;
        if (!moved && paint === this.paint) return;
        this.key = key; this.paint = paint;
        const { nx, ny, gx, gy, step } = meta, n = nx * ny, at = this.at_, free = this.free;
        if (moved) {
          const k0 = Math.min(run.F - 1, Math.floor(f)), k1 = Math.min(run.F - 1, k0 + 1), w = f - k0;
          const t = run.t[k0] + (run.t[k1] - run.t[k0]) * w + extra;
          const P = run.cen.length / 2, mo = run.mo, cs = new Float32Array(P), sn = new Float32Array(P), ox = new Float32Array(P), oy = new Float32Array(P);
          for (let p = 0; p < P; p++) {
            const a = (k0 * P + p) * 3, b = (k1 * P + p) * 3, th = (mo[a + 2] + (mo[b + 2] - mo[a + 2]) * w) * 2e-4;
            cs[p] = Math.cos(th); sn[p] = Math.sin(th);
            ox[p] = run.cen[p * 2] + (mo[a] + (mo[b] - mo[a]) * w) * 2e-6;
            oy[p] = run.cen[p * 2 + 1] + (mo[a + 1] + (mo[b + 1] - mo[a + 1]) * w) * 2e-6;
          }
          const res = run.res, r0 = k0 * gx * gy * 2, r1 = k1 * gx * gy * 2;
          let loose = 0;
          free.fill(0);
          for (let i = 0; i < n; i++) {
            const ix = i % nx, iy = (i / nx) | 0, X = -0.09 + (ix + 0.5) * meta.dx, Y = (iy + 0.5) * meta.dx, p = run.piece[i];
            let x = X, y = Y;
            if (p === 65535) {
              const j = loose++, t0 = run.on[i] === 255 ? 0 : run.t[run.on[i]], dt = Math.max(0, t - t0);
              x += run.vel[j * 2] * 0.02 * dt; y += run.vel[j * 2 + 1] * 0.02 * dt;
              this.angle[i] = dt * run.vel[j * 2] * 20;          // tumbling, by eye
              free[i] = Math.abs(x - X) + Math.abs(y - Y) > 2.5e-4 ? 1 : 0;
            } else {
              const qx = X - run.cen[p * 2], qy = Y - run.cen[p * 2 + 1];
              x = ox[p] + cs[p] * qx - sn[p] * qy; y = oy[p] + sn[p] * qx + cs[p] * qy;
              const u = Math.min(gx - 1.001, (ix + 0.5) / step), v = Math.min(gy - 1.001, (iy + 0.5) / step), u0 = u | 0, v0 = v | 0, fu = u - u0, fv = v - v0;
              for (let c = 0; c < 2; c++) {
                let s = 0;
                for (let q = 0; q < 4; q++) {
                  const o = ((v0 + (q >> 1)) * gx + u0 + (q & 1)) * 2 + c;
                  s += (res[r0 + o] + (res[r1 + o] - res[r0 + o]) * w) * ((q & 1) ? fu : 1 - fu) * ((q >> 1) ? fv : 1 - fv);
                }
                if (c === 0) x += s * 4e-6; else y += s * 4e-6;
              }
            }
            at[i * 2] = x * S; at[i * 2 + 1] = y * S;
          }
          this.scatter();
          /* the sheet under a hole takes its neighbours' movement, so that nothing is stretched after a chip */
          const rest = (i, c) => (c ? (Math.floor(i / nx) + 0.5) * meta.dx * S : -9 + (i % nx + 0.5) * meta.dx * S);
          const sheet = Float32Array.from(at);
          for (const [i, js] of this.fill) for (let c = 0; c < 2; c++) { let s = 0; for (const j of js) s += sheet[j * 2 + c] - rest(j, c); sheet[i * 2 + c] = rest(i, c) + s / js.length; }
          const pos = this.aPos.array, map = this.map, edge = this.edge;
          for (let v = 0; v < map.length; v++) { const i = map[v]; pos[v * 3] = sheet[i * 2] + edge[v * 2]; pos[v * 3 + 1] = sheet[i * 2 + 1] + edge[v * 2 + 1]; }
          this.aPos.needsUpdate = true;
        }
        /* red: damage so far; green: gone from the sheet; blue: damage that the oxide (or the soft metal) has closed */
        const px = this.tex.image.data, um = this.um > 0 ? pure.openCode(this.um) + 0.5 : -1, sm = this.seamUm > 0 ? pure.openCode(this.seamUm) + 0.5 : -1;
        for (let i = 0; i < n; i++) {
          const on = run.on[i] === 255 ? 1e4 : run.on[i], d = shown < 0 ? 0 : run.dam[i] * Math.min(1, Math.max(0, shown - on + 1));
          px[i * 4] = d; px[i * 4 + 1] = free[i] ? 255 : 0; px[i * 4 + 2] = run.open[i] < (this.metal[i] ? sm : um) ? d : 0; px[i * 4 + 3] = 255;
        }
        this.tex.needsUpdate = true;
      }
      scatter() {
        const at = this.at_, d = meta.dx * S, M = new T.Matrix4(), Q = new T.Quaternion(), P = V(0, 0, 0), Sc = V(1, 1, 1), axis = V(0, 0, 0);
        const count = [0, 0, 0];
        this.loose.forEach((i, j) => {
          const k = j % 3, m = this.chips[k], c = count[k]++;
          const h1 = (i * 0.6180339887) % 1, h2 = (i * 0.7548776662) % 1, h3 = (i * 0.5698402909) % 1;
          if (!this.free[i]) { M.makeScale(0, 0, 0); m.setMatrixAt(c, M); return; }
          axis.set(h1 - 0.5, h2 - 0.5, h3 - 0.5).normalize();
          Q.setFromAxisAngle(axis, h3 * 12 + this.angle[i]);
          const s = d * (0.45 + 2.1 * h1 * h1 * h1 * h1);
          P.set(at[i * 2] + (h3 - 0.5) * d, at[i * 2 + 1] + (h2 - 0.5) * d, -0.05 - DEEP * 0.5 * h2 * h2);
          m.setMatrixAt(c, M.compose(P, Q, Sc.set(s, s, s)));
        });
        this.chips.forEach((m, k) => { m.count = count[k]; m.instanceMatrix.needsUpdate = true; });
      }
    }
    const blockX = (j, y) => (j - 3.5) * 3 + ((j & 1) ? -1 : 1) * 0.3 * Math.sin(2 * Math.PI * y / 2.4);
    const seamAt = (wall, x, y) => { if (wall !== 2) return 0; for (let j = 1; j <= 6; j++) if (Math.abs(x - blockX(j, y)) < 0.075) return 1; return 0; };

    const cuts = [];
    const cutFor = (i) => { while (cuts.length <= i) { const c = new Cut(); cuts.push(c); hull.add(c.mesh); } return cuts[i]; };

    const keyOf = (w) => w + "_" + st.d + "_" + st.v;
    const loading = {};
    function loadRun(key) {
      return runs[key] ? Promise.resolve(runs[key]) : loading[key] || (loading[key] = kit.bin("heal_" + key + ".bin").then(unzip).then((b) => {
        const [F, P, nd] = new Int32Array(b, 0, 4), n = meta.nx * meta.ny, G = meta.gx * meta.gy;
        let at = 16;
        const head = new Float32Array(b, at, F * 3); at += F * 12;
        const cen = new Float32Array(b, at, P * 2); at += P * 8;
        const piece = new Uint16Array(b, at, n); at += n * 2;
        const dam = new Uint8Array(b, at, n); at += n;
        const on = new Uint8Array(b, at, n); at += n;
        const open = new Uint8Array(b, at, n); at += n;
        const i16 = (len) => { const a = new Int16Array(b.slice(at, at + len * 2)); at += len * 2; return a; };
        const mo = i16(F * P * 3), res = i16(F * G * 2), vel = i16(nd * 2);
        for (let i = P * 3; i < mo.length; i++) mo[i] += mo[i - P * 3];
        for (let i = G * 2; i < res.length; i++) res[i] += res[i - G * 2];
        const t = [], px = [], py = [];
        for (let k = 0; k < F; k++) { t.push(head[k * 3]); px.push(head[k * 3 + 1]); py.push(head[k * 3 + 2]); }
        return (runs[key] = { F, t, px, py, cen, piece, dam, on, open, mo, res, vel });
      }).finally(() => delete loading[key]));
    }

    /* the pellet: aluminium, as most debris is */
    const pellet = new T.Mesh(new T.SphereGeometry(1, 40, 28), K.mat({ uniforms: uW,
      vertexShader: "out vec3 p, n; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + "in vec3 p, n; out vec4 o;" + lightGLSL + "void main(){ float s = texture(uN, n * 1.7).b; o = vec4(lit(vec3(.72, .72, .74) * (.75 + .4 * s), normalize(n + (s - .5) * .15), p, .92, .3), 1.); }" }));
    hull.add(pellet);

    /* sparks at the strike and, after it, frost of the air going out: both drawn by eye */
    function spray(n, color, size) {
      const seed = new Float32Array(n * 4), r = K.rng(n);
      for (let i = 0; i < n * 4; i++) seed[i] = r();
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute("aS", new T.BufferAttribute(seed, 4));
      const u = { uT: { value: 0 }, uK: { value: 0 }, uAt: { value: V(0, 2.4, 0) }, uIce: { value: color === "ice" ? 1 : 0 }, uSize: { value: size } };
      const m = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
        vertexShader: `in vec4 aS; uniform float uT, uK, uIce, uSize; uniform vec3 uAt; out float k; out float tw;
          void main(){
            float life = uIce > .5 ? fract(uT * (.35 + .4 * aS.w) + aS.z) : clamp(uT / (.25 + .9 * aS.w * aS.w), 0., 1.);
            float a = (aS.x - .5) * (uIce > .5 ? .9 : 2.9), sp = uIce > .5 ? 7. + 9. * aS.y : 3. + 26. * aS.y * aS.y;
            vec3 v = vec3(sin(a) * sp, cos(a) * sp, (aS.z - .5) * sp * .7);
            float t = uIce > .5 ? life : life * (.25 + .9 * aS.w * aS.w);
            vec3 p = uAt + v * t * (uIce > .5 ? .9 : 1.) + (uIce > .5 ? vec3((aS.w - .5) * .25, 0., (aS.y - .5) * 1.4) : vec3(0.));
            vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q;
            gl_PointSize = clamp(uSize * (uIce > .5 ? .4 + life * 1.8 : 1. - life * .5) * 420. / -q.z, 1.5, 16.);
            k = uK * (1. - life) * step(.001, uT); tw = .5 + .5 * sin(aS.w * 90. + uT * (9. + 14. * aS.x)); }`,
        fragmentShader: "in float k, tw; uniform float uIce; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; vec3 c = uIce > .5 ? vec3(.55, .72, 1.) * (.25 + tw * tw * tw * 1.6) : vec3(3.2, 1.5, .45) * (.5 + tw); o = vec4(c * k * smoothstep(1., .1, d), 1.); }" });
      const pts = new T.Points(g, m); pts.frustumCulled = false; hull.add(pts); return u;
    }
    const sparks = spray(ctx.low ? 250 : 700, "fire", 0.3), ice = spray(ctx.low ? 300 : 1100, "ice", 0.28);

    /* the polymer liner on the cabin face: an ionomer film that shuts behind a pellet */
    const liner = new T.Mesh(new T.BoxGeometry(18, 0.7, DEEP), K.mat({ uniforms: Object.assign({ uHole: { value: 0 } }, uW),
      vertexShader: "out vec3 p, n; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + "uniform float uHole; in vec3 p, n; out vec4 o;" + lightGLSL + "void main(){ if (abs(p.x) < uHole) discard; vec3 c = lit(vec3(.80, .36, .05), n, p, .1, .15) + vec3(.10, .045, .004); c += vec3(.35, .15, .02) * (1. - smoothstep(uHole, uHole + .5, abs(p.x))) * step(.001, uHole); o = vec4(c, 1.); }" }));
    liner.position.set(0, -0.46, -DEEP / 2 + 0.01); liner.renderOrder = 3; hull.add(liner);

    /* the frame that holds the wall in compression */
    const frameMat = K.mat({ uniforms: uW, vertexShader: "out vec3 p, n; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + "in vec3 p, n; out vec4 o;" + lightGLSL + "void main(){ float b = texture(uN, vec3(p.x * .2, p.y * 7., p.z * .2)).b; o = vec4(lit(vec3(.34, .33, .32) * (.8 + .4 * b), n, p, .85, .42), 1.); }" });
    const frames = [];
    for (let i = 0; i < 3; i++) {
      const g = new T.Group();
      for (const s of [-1, 1]) {
        const post = new T.Mesh(new T.BoxGeometry(1.8, 3.0, DEEP + 0.4), frameMat); post.position.set(s * 9.35, 1.2, -DEEP / 2); g.add(post);
        for (const y of [0.3, 2.1]) { const bolt = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.2, 6), frameMat); bolt.rotation.x = Math.PI / 2; bolt.position.set(s * 9.35, y, 0.3); g.add(bolt); }
      }
      frames.push(g); hull.add(g);
    }

    /* the Whipple shield for the fast case: plate sizes from Christiansen; the cloud, the holes and the pits are drawn by eye */
    const whip = new T.Group(); hull.add(whip); whip.visible = false;
    const WB = 10.9, WR = 0.75;                                   // heights of the bumper and of the rear wall's top face, cm
    const plate = (t, y, pits) => {
      const u = Object.assign({ uHole: { value: 0 }, uPit: { value: 0 }, uSpread: { value: 4 }, uPits: { value: pits } }, uW);
      const m = new T.Mesh(new T.BoxGeometry(18, t, DEEP), K.mat({ uniforms: u,
        vertexShader: "out vec3 p, n, l; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; l = position; n = normal; gl_Position = projectionMatrix * viewMatrix * w; }",
        fragmentShader: K.NOISE + "uniform float uHole, uPit, uSpread, uPits; in vec3 p, n, l; out vec4 o;" + lightGLSL + `
          void main(){
            float g = texture(uN, p * 2.3).b, b = texture(uN, vec3(p.x * .3, p.y * 9., p.z * .3)).b;
            float jag = (texture(uN, p * 1.1).r - .5) * .35;
            float r = length(vec2(l.x, l.z + .0)) + jag;
            if (uHole > 0. && abs(l.x) + jag < uHole) discard;
            vec3 c = lit(vec3(.42, .43, .45) * (.85 + .3 * b), n, p, .85, .40);
            c = mix(c, vec3(.55, .50, .42) * (.5 + g), step(.001, uHole) * (1. - smoothstep(uHole, uHole + .35, abs(l.x) + jag)));
            if (uPits > .5 && uPit > 0. && n.y > .5) {
              /* small craters where the cloud lands, thickest in the middle, and soot round them */
              vec2 q = l.xz * 2.6, id = floor(q); float h = fract(sin(dot(id, vec2(41.3, 289.1))) * 43758.5), d = length(q - id - .5 - (vec2(h, fract(h * 17.)) - .5) * .5);
              float fall = exp(-dot(l.xz, l.xz) / (uSpread * uSpread)), R = .1 + .3 * fract(h * 7.), on = step(1. - fall * .9, fract(h * 3.)) * uPit;
              c *= 1. - .45 * fall * uPit * (.5 + .7 * g);
              c = mix(c, vec3(.015, .012, .01), on * smoothstep(R, R * .6, d));
              c += vec3(.5, .46, .40) * on * smoothstep(.09, .0, abs(d - R)) * .7;
            }
            o = vec4(c, 1.); }` }));
      m.position.set(0, y, -DEEP / 2); whip.add(m); return u;
    };
    const tb = shield.tb / 10, tw = shield.tw / 10;
    const bumper = plate(tb, WB - tb / 2, 0), rear = plate(tw, WR - tw / 2, 1);
    for (const s of [-1, 1]) {
      const post = new T.Mesh(new T.BoxGeometry(0.8, WB + 0.4, 0.8), frameMat); post.position.set(s * 9.4, (WB - tw) / 2, -DEEP / 2); whip.add(post);
      for (const y of [WR - tw / 2, WB - tb / 2]) { const bolt = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 0.9, 6), frameMat); bolt.rotation.x = Math.PI / 2; bolt.position.set(s * 9.4, y, -DEEP / 2); whip.add(bolt); }
    }
    const debris = (() => {
      const n = ctx.low ? 900 : 3200, a = new Float32Array(n * 4), r = K.rng(11);
      for (let i = 0; i < a.length; i++) a[i] = r();
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute("aS", new T.BufferAttribute(a, 4));
      const u = { uU: { value: 0 }, uTop: { value: WB - tb }, uDrop: { value: WB - tb - WR }, uScale: { value: 1 } };
      const m = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
        vertexShader: `in vec4 aS; uniform float uU, uTop, uDrop, uScale; out vec3 col;
          void main(){
            float back = step(.9, aS.w);                                   // a little is thrown back out of the bumper
            float th = sqrt(-2. * log(max(aS.x, .002))) * .17, ph = 6.2832 * aS.y;
            float sp = mix(.55, 1.25, pow(aS.z, .6)) * (1. - .8 * th);      // the middle of the cloud runs ahead
            vec3 v = vec3(sin(th) * cos(ph), -cos(th), sin(th) * sin(ph)) * sp;
            if (back > .5) v = vec3(v.x * 2.2, .45 * sp, v.z);
            float t = uU * uDrop * 1.5;
            vec3 p = vec3(0., uTop, -1.6) + v * t;
            float floorY = uTop - uDrop + .04, landed = step(p.y, floorY);
            if (landed > .5) { float tl = uDrop / max(-v.y, .01); p = vec3(v.x * tl, floorY, -1.6 + v.z * tl); }
            p.z = clamp(p.z, -3.1, .15);
            vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q;
            float heat = clamp(1. - uU * 1.25 + .35 * aS.z - landed * .35, 0., 1.);
            col = mix(vec3(.30, .26, .24), mix(vec3(1.6, .45, .08), vec3(3.0, 2.4, 1.5), smoothstep(.45, 1., heat)), smoothstep(0., .6, heat));
            col *= step(.001, uU) * (1. - landed * smoothstep(.45, 1., uU)) * (1. - back * uU);
            gl_PointSize = clamp((.05 + .22 * aS.w * aS.w * aS.w) * uScale / -q.z, 1.5, 22.); }`,
        fragmentShader: "in vec3 col; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(col * smoothstep(1., .2, d) * .8, 1.); }" });
      const pts = new T.Points(g, m); pts.frustumCulled = false; whip.add(pts); return u;
    })();

    /* the cabin pressure needle */
    const dial = (() => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const x = c.getContext("2d"), tex = new T.CanvasTexture(c);
      tex.encoding = T.sRGBEncoding;
      const m = new T.Mesh(new T.PlaneGeometry(3.9, 3.9), new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, toneMapped: false }));
      m.renderOrder = 5; hull.add(m);
      let shown = -1, word = "";
      return { mesh: m, set(kPa, label) {
        const v = Math.round(kPa * 2) / 2;
        if (v === shown && label === word) return;
        shown = v; word = label;
        x.clearRect(0, 0, 256, 256);
        x.fillStyle = "#0a0e16"; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill();
        x.lineWidth = 7; x.strokeStyle = "#8b8f98"; x.stroke();
        const ang = (p) => Math.PI * (0.75 + 1.5 * p / 110);
        x.lineWidth = 14; x.strokeStyle = "#a8382a"; x.beginPath(); x.arc(128, 128, 96, ang(0), ang(70)); x.stroke();
        x.strokeStyle = "#5c9a72"; x.beginPath(); x.arc(128, 128, 96, ang(70), ang(110)); x.stroke();
        x.fillStyle = "#c9ccd2"; x.font = "600 20px system-ui"; x.textAlign = "center"; x.textBaseline = "middle";
        for (let p = 0; p <= 100; p += 20) x.fillText(String(p), 128 + 72 * Math.cos(ang(p)), 128 + 72 * Math.sin(ang(p)));
        x.strokeStyle = "#ffd9a0"; x.lineWidth = 6; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + 92 * Math.cos(ang(v)), 128 + 92 * Math.sin(ang(v))); x.stroke();
        x.fillStyle = "#ffd9a0"; x.beginPath(); x.arc(128, 128, 10, 0, 7); x.fill();
        x.fillStyle = "#fff"; x.font = "700 40px system-ui"; x.fillText(Math.round(v) + " kPa", 128, 186);
        x.font = "22px system-ui"; x.fillStyle = "#cbd"; x.fillText(label, 128, 214);
        tex.needsUpdate = true; K.touch && K.touch();
      } };
    })();

    /* ================================================================ state ========================================= */
    const hv = () => st.v === HV;
    const walls = () => (st.wall === 3 ? [0, 1, 2] : [st.wall]);
    const main = () => (st.wall === 3 ? 2 : st.wall);
    const info = (w) => meta.runs[keyOf(w)];
    const TOP = [6.6, 1.8, -3.0], TOP_TALL = [9.6, 1.8, -6.0];                   // heights of the three walls when compared
    let ready3 = false;
    async function arm() {
      if (hv()) return ctx.refresh();
      const want = walls().map(keyOf).join();
      ready3 = false;
      const got = await Promise.all(walls().map((w) => loadRun(keyOf(w))));
      if (want !== walls().map(keyOf).join()) return;
      walls().forEach((w, i) => cutFor(i).load(got[i], w));
      ready3 = true; ctx.refresh();
    }
    function still() { st.play = -1; st.frame = 0; st.heat = -1; st.after = 0; sparks.uT.value = 0; uW.uFlash.value = 0; }
    function fire() {
      if (st.set !== "wall") go("wall");
      st.heat = -1; st.after = 0; st.play = 0; st.frame = 0; sent = 0;
      arm();
      if (ctx.sound && ctx.sound.whoosh) ctx.sound.whoosh();
    }
    function heal() {
      if (st.set !== "wall") go("wall");
      if (st.play < 0) { st.play = 99; arm(); }
      st.heat = 0; st.hold = false;
    }
    function go(set) {
      if (st.set === set) return;
      st.set = set; st.dip = 0; ctx.cut();
      if (set === "wall") arm();
    }
    const struck = () => st.play >= 0 && st.frame > 3;

    /* the healing clock runs in the story of the crew: 0..1 of the bar is 1 s .. 30 h, evenly in decades */
    const healSeconds = (h) => (h <= 0 ? 0 : Math.pow(10, h * 5.04));

    const sharePx = (w) => { const r = info(w); if (!r) return 0; const um = pure.closedWidth(st.temp + 273.15, healSeconds(st.heat)), B = [0, 1, 2, 5, 10, 20]; if (um <= 0) return 0; const v = [0, ...r.widths.slice(0, 5)]; let i = 0; while (i < 5 && B[i + 1] < um) i++; return v[i] + (v[i + 1] - v[i]) * Math.min(1, (um - B[i]) / (B[i + 1] - B[i])); };

    function crew(w) {
      const r = info(w), C = kit.C;
      const hit = struck(), throat = hit ? r.throat_mm : 0;
      /* did the pellet come out of the inner face? A liner that was never pierced simply holds; a pierced ionomer
         shuts itself, which the laboratory has seen for shots from 300 m/s */
      const run = runs[keyOf(w)], passed = !!run && Math.min(...run.py) * 1000 < st.d / 2;
      const shut = st.liner && (!passed || st.v >= 300);
      const tau = pure.leakTau(shut ? 0 : throat, w === 1 && !shut, C);
      return { throat, shut, passed, tau, low: pure.lowTime(tau) };
    }

    const station = {
      back: site, expo: 1, bloom: 0.045, dof: null, grade: null, shutter: 0.4, labels: [],
      ready: null,
      enter() { st.dip = 0; },
      leave() {},
      frame(dt, t, view, cam) {
        clock += dt;
        st.dip = Math.min(1, st.dip + dt * 2.2);
        const drift = calm ? 0 : Math.sin(clock * 0.13) * 0.035;
        const tall = root.innerHeight > root.innerWidth;
        let at, dist, yaw, pitch, fov, floor = null;
        if (st.set === "site") {
          const V_ = {
            all: [[-0.55, tall ? 2.6 : 3.4, -0.4], tall ? 11 : 18.5, 0.22, 0.045, 42],
            lime: [[3.75, 0.33, 0.85], 1.9, -0.05, 0.2, 34],
            drum: [[-0.55, 1.62, -0.35], 5.2, 0.5, 0.40, 34],
            wall: [[2.5, 0.9, -1.1], 5.6, -0.34, 0.40, 36],
            clamp: [[1.65, 0.23, 0.93], 1.08, 0.14, 0.52, 32],
          }[st.view];
          [at, dist, yaw, pitch, fov] = V_;
          floor = -0.9;
          station.back = site;
          station.expo = st.dip * (st.view === "all" ? 0.9 : 0.74);
          station.grade = { gamma: [0.93, 0.92, 0.91], gain: [1.02, 1.0, 0.96], sat: 1.03 };
          motes.uniforms.uT.value = calm ? 0 : clock;
          /* cracked, then water, then filled: the two weeks of the test in fourteen seconds, round and round */
          if (st.view === "lime" && !st.held) { const was = st.days; st.wet = (st.wet || 0) + dt; st.days = Math.min(14, Math.max(0, st.wet - 3)); if (st.wet > 22) st.wet = 0; if (Math.floor(st.days) !== Math.floor(was || 0)) ctx.refresh(true); }
          lime.uFill.value = st.view === "lime" ? (st.days || 0) / 14 : 0;
        } else {
          const cmp = st.wall === 3;
          at = [0, hv() ? 5.4 : cmp ? 3.0 : 1.3, -0.6];
          dist = hv() ? (tall ? 32 : root.innerHeight < 500 ? 44 : 40) : cmp ? (tall ? 34 : 36) : tall ? 27 : root.innerHeight < 500 ? 25 : 30; yaw = tall && cmp && !hv() ? 0.34 : 0.13; pitch = hv() ? 0.07 : cmp ? 0.10 : tall ? 0.26 : 0.24; fov = 30;
          space.material.uniforms.uLimb.value = tall ? 0.56 : 0.34;
          station.back = hull;
          if (tall) TOP.splice(0, 3, ...TOP_TALL);
          station.expo = st.dip * 1.05;
          station.grade = { lift: [0.006, 0.01, 0.022], sat: 1.04 };
          step(dt, cam);
        }
        if (!calm && shake > 0.001) { at = [at[0] + Math.sin(clock * 83) * shake, at[1] + Math.cos(clock * 71) * shake, at[2]]; shake *= Math.exp(-dt * 7); }
        view({ at, dist, yaw: yaw + drift, pitch, fov, min: dist * 0.3, max: dist * 3.5, floor });
        /* a tall screen: the camera rolls (there is no up in orbit) and the wall runs from corner to corner */
        if (tall && st.set === "wall" && st.wall !== 3 && !hv()) cam.rotateZ(0.86);
        const d = cam.position.distanceTo(tmp.set(at[0], at[1], at[2]));
        if (st.set === "wall") { cam.updateMatrixWorld(); placeDial(cam, d); }
        station.dof = st.set === "wall" && hv() ? { focus: d, range: 9, amount: 0.008 } : st.set === "site" ? (st.view === "all" ? { focus: d, range: d * 0.35, amount: 0.006 } : { focus: d, range: d * 0.11, amount: 0.014 })
          : { focus: d, range: st.wall === 3 ? 6 : 2.6, amount: 0.011 };
        labels();
      },
    };
    const tmp = V(0, 0, 0);

    let pressure = P0 / 1000;
    function step(dt, cam) {
      uW.uT.value = clock;
      uW.uFlash.value *= Math.exp(-dt * 8);
      whip.visible = hv();
      if (hv()) return fast(dt);
      if (!ready3 || !meta) { for (const c of cuts) c.mesh.visible = false; pellet.visible = false; return; }
      const list = walls(), w0 = main(), run = runs[keyOf(w0)];
      if (!run) return;
      const F = run.F, lead = 0.9;                        // seconds of run-up before the first contact frame
      let extra = 0, pelletUp = 0;
      if (st.play >= 0) {
        st.play += dt;
        const u = Math.max(0, st.play - lead) / 7;        // the strike's 160 millionths of a second spread over seven seconds
        st.frame = Math.min(F - 1, 3 + u * (F - 4));
        pelletUp = Math.max(0, lead - st.play) * 4.5;
        if (st.play < lead) st.frame = 3 * st.play / lead;
        if (!sent && st.frame > 4.2) { sent = 1; uW.uFlash.value = 1; shake = 0.12 * st.v / 300 + 0.03; if (ctx.sound) ctx.sound.thud(0.5 + st.v / 500); }
        if (st.frame >= F - 1) { st.after += dt; extra = Math.min(st.after, 6) * 18e-6; }
      }
      if (st.heat >= 0 && st.heat < 1 && !st.hold) { st.heat = Math.min(1, st.heat + dt / 9); if (Math.floor(st.heat * 40) !== Math.floor((st.heat - dt / 9) * 40)) ctx.refresh(true); }
      const um = st.heat >= 0 ? pure.closedWidth(st.temp + 273.15, healSeconds(st.heat)) : 0;
      const hot = st.heat >= 0 && um > 0;
      list.forEach((w, i) => {
        const c = cutFor(i);
        if (!c.run) return;
        c.mesh.visible = true;
        c.mesh.position.y = list.length > 1 ? TOP[i] - 0.4 : 0;
        c.um = um;
        c.seamUm = st.heat >= 0 && st.temp + 273.15 > SEAM_MELT ? 150 * Math.min(1, st.heat * 3) : 0;
        c.pose(st.play >= 0 ? st.frame : 0, extra, st.play >= 0 ? st.frame : -1);
        c.mat.uniforms.uGlow.value = hot ? (st.heat < 1 ? Math.min(1, st.heat * 8) : 0.12) : 0;
      });
      for (let i = list.length; i < cuts.length; i++) cuts[i].mesh.visible = false;
      frames.forEach((g, i) => { g.visible = i < list.length; g.position.y = list.length > 1 ? TOP[i] - 0.4 : 0; });
      /* pellet */
      const k = st.play >= 0 ? st.frame : 0, k0 = Math.min(F - 2, Math.floor(k)), f = Math.min(1, k - k0);
      let px = run.px[k0] + (run.px[k0 + 1] - run.px[k0]) * f, py = run.py[k0] + (run.py[k0 + 1] - run.py[k0]) * f;
      py += extra * Math.min(0, (run.py[F - 2] - run.py[F - 3]) / (run.t[F - 2] - run.t[F - 3])) * 0.3;
      const rr = st.d / 2 / 10;
      /* in the runs the rigid pellet rebounds; after the deepest point it is carried on, out of the picture (by eye) */
      const gone = st.play >= 0 ? Math.min(1, Math.max(0, (st.frame - F * 0.5) / (F * 0.42))) : 0;
      pellet.visible = list.length === 1 && (st.play >= 0 ? gone < 1 : st.heat < 0);
      pellet.scale.setScalar(rr);
      pellet.position.set(px * S, (st.play >= 0 ? py * S + 16 * gone * gone : run.py[0] * S + 2.2) + pelletUp, -0.02);
      sparks.uT.value = st.play >= 0 && st.frame > 4 ? (st.play - lead - 7 * 1.2 / (F - 4)) : 0;
      sparks.uK.value = st.v / 300 + 0.25;
      uW.uHit.value.set(0, (list.length > 1 ? TOP[0] - 0.4 : 0) + 2.7, 0.3);
      sparks.uAt.value.set(0, (list.length > 1 ? TOP[2] - 0.4 : 0) + 2.45, -0.1);
      /* air out, the liner, the needle */
      const r = info(w0), cr = crew(w0);
      const through = struck() && r.throat_mm > 0 && list.length === 1;
      liner.visible = st.liner && list.length === 1;
      liner.material.uniforms.uHole.value = liner.visible && through && cr.passed ? (st.d / 20) * (cr.shut ? Math.max(0, 1 - Math.max(0, st.frame - 14) / 10) : 1) : 0;
      const open = through && !cr.shut && st.frame > 16;
      ice.uT.value = open ? clock : 0;
      ice.uK.value = open ? Math.min(1, r.throat_mm / 6 + 0.35) : 0;
      ice.uAt.value.set(0, 2.5, -0.15);
      /* the crew's clock: seconds since the strike, then the healing bar */
      const sec = st.heat >= 0 ? healSeconds(st.heat) : struck() ? Math.max(0, st.play - lead) * 4 + st.after : 0;
      pressure = struck() && isFinite(cr.tau) ? P0 / 1000 * Math.exp(-sec / cr.tau) : P0 / 1000;
      dial.mesh.visible = list.length === 1;
      dial.set(pressure, kit.ctx.say(L("khoang người", "cabin")));
    }
    /* ten kilometres a second: the pellet is gone at the bumper, what goes on is a cloud (drawn by eye) */
    function fast(dt) {
      for (const c of cuts) c.mesh.visible = false;
      frames.forEach((g) => { g.visible = false; });
      liner.visible = dial.mesh.visible = false; sparks.uT.value = 0; ice.uT.value = 0;
      if (st.play >= 0) st.play += dt;
      const lead = 0.9, u = st.play < 0 ? 0 : Math.min(1, Math.max(0, st.play - lead) / 6);
      st.frame = st.play < 0 ? 0 : st.play < lead ? 3 * st.play / lead : 3 + 29 * u;
      if (!sent && st.play >= lead) { sent = 1; uW.uFlash.value = 1.6; shake = 0.16; if (ctx.sound) ctx.sound.thud(2); }
      uW.uHit.value.set(0, WB + 0.3, 0.3);
      pellet.visible = st.play < lead;
      pellet.scale.setScalar(st.d / 20);
      pellet.position.set(0, WB + st.d / 20 + (st.play < 0 ? 2.4 : Math.max(0, lead - st.play) * 5), -DEEP / 2);
      debris.uU.value = st.play < lead ? 0 : u + 0.02;
      debris.uScale.value = root.innerHeight * (root.devicePixelRatio || 1) * 0.9;
      const open = st.d > shield.holds + 0.05, land = Math.min(1, Math.max(0, (u - 0.5) * 3));
      bumper.uHole.value = st.play >= lead ? st.d / 20 * 2.2 * Math.min(1, 0.4 + u * 3) : 0;      // hole size by eye
      rear.uPit.value = land; rear.uSpread.value = 2.2 + st.d * 0.12;
      rear.uHole.value = open ? st.d / 20 * 1.6 * land : 0;
    }
    /* the gauge keeps its place on the screen and stands at the depth that is in focus */
    function placeDial(cam, d) {
      const W = root.innerWidth, H = root.innerHeight, tall = H > W, px = tall ? 92 : H < 500 ? 84 : 132;
      const at = tall ? [W - 58, H * 0.25] : [px / 2 + 14, H < 500 ? H - px / 2 - 6 : H * 0.34];
      if (tall) at[1] = H * 0.165;
      tmp.set(at[0] / W * 2 - 1, 1 - at[1] / H * 2, 0.5).unproject(cam).sub(cam.position).normalize();
      dial.mesh.position.copy(cam.position).addScaledVector(tmp, d);
      dial.mesh.scale.setScalar(2 * d * Math.tan(cam.fov * Math.PI / 360) / H * px / 3.9);
      dial.mesh.quaternion.copy(cam.quaternion);
    }

    const num1 = (v) => v.toFixed(1).replace(".", ",");
    function labels() {
      const out = station.labels; out.length = 0;
      const tag = (x, y, z, vi, en, lift) => out.push([V(x, y, z), lift || 0, L(vi, en)]);
      if (st.set === "site") {
        if (st.view === "drum") {
          tag(-0.55, 1.36, -0.35, "chốt gỗ tròn", "round wooden pin", 0.06);
          tag(-0.47, 1.16, -0.27, "khối gỗ vuông trong lỗ", "square wooden block in its socket");
          tag(0.1, 1.15, 0.0, "vành mài phẳng, giữa lõm nhẹ", "rim ground flat, middle sunk");
          tag(-0.55, 2.55, -0.35, "khúc cột trên, nhấc ra", "upper drum, lifted off", 0.1);
        } else if (st.view === "clamp") {
          tag(1.54, 0.25, 0.952, "đai sắt chữ đôi T", "double-T iron clamp");
          tag(1.78, 0.29, 0.93, "chì rót quanh sắt", "lead poured round it", 0.02);
          tag(1.22, 0.30, 0.82, "đá cẩm thạch", "marble", 0.02);
        } else if (st.view === "wall") {
          tag(2.83, 1.0, -1.15, "đai nối hai khối", "clamp across a joint", 0.05);
          tag(1.4, 1.5, -1.0, "khối xếp khô, không vữa", "blocks laid dry", 0.05);
        } else if (st.view === "lime") {
          tag(3.73, 0.40, 0.97, "cục vôi", "lime lump", 0.02);
          tag(3.73, 0.14, 0.97, (st.days || 0) > 9 ? "canxit mới trong vết nứt" : "vết nứt", (st.days || 0) > 9 ? "new calcite in the crack" : "crack");
          tag(4.04, 0.62, 0.9, "vữa La Mã, cắt đôi", "Roman mortar, sawn", 0.04);
        } else {
          tag(-3.3, 9.6, -0.7, "đầu cột Doric", "Doric capital", 0.2);
          tag(-0.55, 2.55, -0.35, "cột ghép từ từng khúc", "a column built of drums", 0.15);
          tag(2.0, 1.5, -1.0, "tường khối đá", "ashlar wall", 0.15);
          tag(3.05, 0.9, 0.35, "mia 2 m", "2 m staff");
        }
        return;
      }
      if (st.wall === 3) {
        const names = [L("tấm liền", "one plate"), L("khối xếp khô", "dry blocks"), L("khối có mạch mềm", "blocks with soft seams")];
        const lx = root.innerHeight > root.innerWidth ? -3.4 : -7.5;
        names.forEach((n, i) => out.push([V(lx, TOP[i] - 0.4 + 2.5, 0.1), 0.1, n]));
        return;
      }
      if (hv()) {
        const x = root.innerHeight > root.innerWidth ? -4.5 : -5.5;
        tag(x, WB + 0.1, 0.05, "tấm chắn nhôm mỏng " + num1(shield.tb) + " mm", "thin aluminium bumper " + shield.tb.toFixed(1) + " mm");
        tag(x, WR - 0.6, 0.05, "vách trong " + num1(shield.tw) + " mm", "rear wall " + shield.tw.toFixed(1) + " mm");
        tag(4.5, 5.6, 0.05, "khoảng hở " + shield.S + " cm", shield.S + " cm gap");
        if (st.play > 1.6) tag(-1, 4.2, 0.05, "mây mảnh vụn", "debris cloud");
        return;
      }
      const lx = root.innerHeight > root.innerWidth ? -4.2 : -5, rx = root.innerHeight > root.innerWidth ? 4.2 : 4.5;
      const tl = root.innerHeight > root.innerWidth;
      if (!(tl && st.heat > 0.05)) tag(tl ? -3.4 : lx, tl ? 3.0 : 2.45, 0.05, "mặt ngoài, giáp chân không", "outer face, vacuum", 0.15);
      if (!(tl && st.heat > 0.05)) tag(tl ? 1.6 : lx, tl ? -0.9 : st.liner ? -0.45 : 0, 0.05, "mặt trong, giáp khoang người", "inner face, cabin", -0.9);
      if (st.wall === 2) tag(tl ? -3.6 : rx, tl ? -0.7 : 1.8, 0.05, "mạch kim loại mềm", "soft metal seam", 0.1);
      if (st.wall === 1) tag(tl ? -3.6 : rx, tl ? -0.7 : 1.8, 0.05, "mạch khô", "dry joint", 0.1);
      if (st.liner) tag(5.5, -0.3, 0.05, "lót polyme tự khép", "self-closing polymer", -0.9);
      if (ice.uK.value > 0 && struck()) tag(root.innerHeight > root.innerWidth ? 2.4 : 0.2, root.innerHeight > root.innerWidth ? 3.0 : 3.9, 0, "khí thoát thành băng", "air escaping as ice", 0.2);
      if (st.heat > 0.05) tag(root.innerHeight > root.innerWidth ? 3.6 : 1.4, root.innerHeight > root.innerWidth ? -0.8 : 1.0, 0.1, st.temp >= 800 ? "oxit mới lấp vết nứt" : "quá nguội: vết nứt còn nguyên", st.temp >= 800 ? "new oxide fills the cracks" : "too cold: cracks stay", 0);
    }

    /* ---------- words ---------- */
    const WALL_NAMES = [L("Tấm liền", "One plate"), L("Khối khô", "Dry blocks"), L("Khối có mạch mềm", "Soft seams"), L("So cả ba", "All three")];
    const span = (num, s) => !isFinite(s) ? "∞" : s < 100 ? num(s, s < 10 ? 1 : 0) + " s" : s < 5400 ? num(s / 60, 0) + " min" : s < 172800 ? num(s / 3600, 1) + " h" : num(s / 86400, 0) + " d";
    station.read = (num) => {
      const r = { big: L("", ""), why: L("", ""), lines: [] };
      if (!meta) return r;
      if (st.set === "site") {
        const T_ = {
          all: [L("Người Hy Lạp xây để chỗ nối chịu trước đá", "The Greeks let the joint give before the stone"), L("Khối đá xếp khô, mài khít; cột ghép từ từng khúc nên lắc, trượt rồi ngồi lại được.", "Blocks laid dry and ground to fit; a column of drums can rock, slide and settle again.")],
          drum: [L("Chốt gỗ giữ tâm, không khoá cứng cột", "A wooden pin centres the drum and does not lock it"), L("Hai khúc chỉ chạm nhau ở vành mài phẳng, được phép lắc và trượt khi động đất.", "Drums touch on a ground rim and are free to rock and slide in an earthquake.")],
          clamp: [L("Chì mềm nhường trước, lại giữ sắt khỏi gỉ", "Soft lead gives first and keeps the iron from rust"), L("Khi người đời sau thay bằng sắt trần, sắt gỉ nở ra và làm vỡ đá.", "When later repairers used bare iron, it rusted, swelled and split the marble.")],
          wall: [L("Tường không vữa: hỏng khối nào thay khối ấy", "A wall without mortar: replace the block that breaks"), L("Đai chỉ giữ các khối khỏi trôi xa; lực nén do chính trọng lượng đá.", "The clamps only stop blocks drifting apart; the squeeze comes from the stone's own weight.")],
          lime: [L("Vôi giấu trong vữa lấp vết nứt khi nước vào", "Lime hidden in the mortar fills a crack when water comes"), L("Đây là người La Mã, không phải người Hy Lạp: vữa của họ còn những cục vôi chưa tan.", "These are the Romans, not the Greeks: their mortar still holds lumps of lime.")],
        }[st.view];
        r.big = T_[0]; r.why = T_[1];
        r.lines = st.view === "lime" ? [[L("Thử nghiệm", "Test"), num(st.days || 0) + ctx.say(L(" / 14 ngày có nước", " / 14 days with water"))], [L("Nguồn", "Source"), "Seymour et al., Science Advances 2023"]] : [
          [L("Có bằng chứng", "Evidence"), ctx.say(L("đai sắt bọc chì, chốt gỗ, khối xếp khô", "leaded clamps, wooden pins, dry blocks"))],
          [L("Người La Mã", "The Romans"), ctx.say(L("vữa có cục vôi: gặp nước thì lấp vết nứt (thử hai tuần)", "lime lumps in mortar fill cracks when water comes (two weeks in a test)"))],
          [L("Đem lên tàu", "Carried to a ship"), ctx.say(L("ý tưởng; hãy thử ở “Vách tàu”", "an idea; try it under “Hull wall”"))],
        ];
        return r;
      }
      const ratio = Math.round(impactJ(8, HV) / impactJ(8, 150) / 100) * 100;
      const energy = [L("Năng lượng", "Energy"), ctx.say(L("cùng viên 8 mm, 10 km/s mang gấp khoảng " + num(ratio) + " lần 150 m/s", "the same 8 mm pellet at 10 km/s carries about " + num(ratio) + " times what it does at 150 m/s"))];
      if (hv()) {
        const open = st.d > shield.holds + 0.05, hit = st.play >= 0 && st.frame >= 18;
        r.big = !hit ? L("Ở 10 km/s phải đỡ bằng cách khác: hai lớp đặt tách nhau", "At 10 km/s the defence is different: two layers set apart")
          : open ? L("Viên quá to: vách trong bị thủng", "The pellet is too big: the rear wall is pierced")
          : L("Tấm chắn mỏng đập vụn viên đạn, vách trong đỡ được", "The thin bumper shatters the pellet, the rear wall holds");
        r.why = L("Ở tốc độ này đạn và kim loại chảy, bốc hơi; lời giải gốm vỡ không còn đúng, nên đây là công thức thử nghiệm, không phải mô phỏng.", "At this speed pellet and metal melt and vaporise; the brittle fracture solver no longer holds, so this is a test-based equation, not a simulation.");
        r.lines = [
          [L("Tính theo công thức", "From the equation"), ctx.say(L("đỡ được viên nhôm tới ", "stops an aluminium pellet up to ")) + num(shield.holds, 1) + " mm"],
          [L("Tấm chắn / hở / vách trong", "Bumper / gap / rear wall"), num(shield.tb, 1) + " mm / " + shield.S + " cm / " + num(shield.tw, 1) + " mm"],
          [L("Nặng", "Weight"), num(shield.kgm2) + ctx.say(L(" kg mỗi m² nhôm", " kg per m² of aluminium"))],
          [L("Năng lượng viên này", "Energy of this pellet"), num(impactJ(st.d, HV) / 1000) + " kJ"],
          energy,
          [L("Vẽ bằng mắt", "Drawn by eye"), ctx.say(L("mây mảnh vụn, lỗ và vết rỗ", "the cloud, the holes and the pits"))],
          [L("Công thức", "Equation"), "Christiansen, NASA TP-2003-210788"]];
        return r;
      }
      const list = walls(), w = main(), R = info(w), I = meta.intact[w];
      if (!R) return r;
      const hit = st.play >= 0 && st.frame >= F_END(), cr = crew(w);
      if (list.length === 3) {
        const x = [0, 1, 2].map(info);
        r.big = hit ? L("Mạch mềm giữ vết nứt trong một khối", "Soft seams keep the cracks inside one block") : L("Cùng một viên đạn vào ba kiểu vách", "One pellet, three walls");
        if (hit && !(x[2].crack_mm < x[0].crack_mm && x[2].crack_mm < x[1].crack_mm)) r.big = L("Lần này mạch mềm không ít nứt nhất", "This time the soft seams did not crack least");
        r.why = hit ? L("Mạch chặn sóng và vết nứt; cái giá là vách khối uốn yếu hơn tấm liền khi còn lành.", "Joints stop waves and cracks; the price is that an unstruck block wall bends more weakly than one plate.") : L("Bấm Bắn để xem lời giải chạy.", "Press Fire to watch the solution run.");
        if (hit) r.lines = [0, 1, 2].map((i) => [WALL_NAMES[i], num(x[i].crack_mm) + " mm " + ctx.say(L("nứt", "crack")) + " · " + num(x[i].bend_struck) + " kN/m"]);
        r.lines.push([L("Còn lành, chịu uốn", "Unstruck, in bending"), meta.intact.map((q) => num(q.bend)).join(" / ") + " kN/m"]);
        return r;
      }
      if (!hit) {
        r.big = L("Viên " + st.d + " mm, " + st.v + " mét mỗi giây", ([8].includes(st.d) ? "An " : "A ") + st.d + " mm pellet at " + st.v + " metres a second");
        r.why = L("Tốc độ cỡ đá băng lúc phóng, dụng cụ văng hay mảnh đã bị tấm chắn hãm; mảnh vụn quỹ đạo lao khoảng 10 km/s, thiên thạch 20 km/s, là chuyện khác hẳn.", "These are the speeds of launch ice and stones, a flung tool or a fragment slowed by a bumper; orbital debris moves at about 10 km/s and meteoroids at 20, which is another regime.");
      } else if (st.heat < 0) {
        r.big = cr.throat > 0 ? (cr.shut ? (cr.passed ? L("Thủng, lớp polyme đã tự khép", "Pierced, and the polymer has closed itself") : L("Gốm thủng, lớp lót phía trong giữ được khí", "The ceramic is holed, the liner behind holds the air")) : L("Thủng: còn " + span(num, cr.low) + " trước khi thiếu ô xy", "Pierced: " + span(num, cr.low) + " before the air is too thin"))
          : w === 1 && !cr.shut ? L("Không thủng, nhưng mạch khô vẫn rò", "Not pierced, but the dry joints still leak") : L("Không thủng: vết nứt ở lại trong vách", "Not pierced: the cracks stay in the wall");
        r.why = w === 2 ? L("Kim loại mềm chịu biến dạng và chặn vết nứt ở hai mạch.", "The soft metal deforms and stops the cracks at two seams.") : w === 1 ? L("Vết nứt chết ở mạch khô, nhưng mạch khô để không khí lọt qua.", "Cracks die at a dry joint, but a dry joint lets air through.") : L("Không có mạch nào, vết nứt chạy khắp tấm.", "With no joint to stop them, cracks run across the whole plate.");
      } else {
        const share = sharePx(w), um = pure.closedWidth(st.temp + 273.15, healSeconds(st.heat));
        const back = R.bend_struck + (R.bend_healed - R.bend_struck) * Math.min(1, share / Math.max(0.01, R.widths[4]));
        const got = back / I.bend;
        const part = got < 0.25 ? L("chưa tới một phần tư", "less than a quarter of") : got < 0.5 ? L("chưa tới một nửa", "less than half of") : got < 0.75 ? L("chưa tới ba phần tư", "less than three quarters of") : got < 0.97 ? L("phần lớn", "most of") : L("gần như toàn bộ", "about all of");
        r.big = um <= 0 ? L("Ở nhiệt độ này gốm không tự liền", "At this heat the ceramic does not heal") : L("Vết nứt liền được " + (share > 0.9 ? "gần hết" : "một phần") + ", vách mới lấy lại " + part.vi + " sức chịu", (share > 0.9 ? "Nearly all cracks close" : "Some cracks close") + ", and the wall has " + part.en + " its strength back");
        r.why = um <= 0 ? L("Ô xy hoá quá chậm khi nguội: cần lửa khí quyển lúc trở về, hoặc lò sưởi trong vách.", "Oxidation is too slow when cold: it needs the heat of entry, or heaters in the wall.") : L("Oxit chỉ lấp được khe hẹp cỡ sợi tóc chẻ năm; khe rộng và lỗ thủng vẫn hở.", "Oxide only fills cracks finer than a fifth of a hair; wide gaps and holes stay open.");
        r.lines.push([L("Vết nứt đã liền", "Cracked points closed"), num(share * 100) + "%"], [L("Sức chịu uốn: nay / lúc lành", "Bending: now / whole"), num(back) + " / " + num(I.bend) + " kN/m"]);
        r.lines.push([L("Đã nung", "Heated for"), span(num, healSeconds(st.heat)) + " · " + num(st.temp) + " °C"], [L("Khe liền được", "Width closed"), "≤ " + num(um, 1) + " µm"]);
      }
      r.lines.push([L("Tốc độ này là", "These speeds are"), ctx.say(L("đá, băng lúc phóng, dụng cụ văng, mảnh chậm sau tấm chắn", "launch stones and ice, flung tools, slow fragments behind a bumper"))], energy);
      if (hit) {
        r.lines.push(
          [L("Chiều dài vết nứt trong lát cắt", "Crack length in the cut"), num(R.crack_mm) + " mm"],
          [L("Năng lượng viên đạn mất", "Energy taken from the pellet"), num(R.energy_taken) + " J/m"],
          [L("Chịu uốn: lành / trúng / đã liền", "Bending: whole / struck / healed"), num(I.bend) + " / " + num(R.bend_struck) + " / " + num(R.bend_healed) + " kN/m"],
          [L("Vật liệu văng mất", "Material lost"), num(R.lost_pct, 1) + "%"],
          [L("Lỗ xuyên", "Through hole"), cr.throat > 0 ? num(cr.throat, 1) + " mm" + (cr.shut ? ctx.say(L(" (lót giữ khí)", " (liner holds)")) : "") : ctx.say(L("không", "none"))],
          [L("Áp suất còn 70 kPa sau", "Cabin down to 70 kPa after"), isFinite(cr.tau) ? span(num, cr.low) : ctx.say(L("không rò", "no leak"))]);
        if (R.blocks) r.lines.push([L("Số khối bị nứt", "Blocks cracked"), num(R.blocks) + " / 7"]);
      }
      r.lines.push([L("Giá phải trả", "The price"), ctx.say(L("gốm dày 24 mm nặng 99 kg mỗi m², gấp ba vỏ thép 4 mm; còn phải có đai ép", "24 mm of ceramic weighs 99 kg per m², three times a 4 mm steel skin, plus the bands that squeeze it"))]);
      r.lines.push([L("Độ chín", "How real"), ctx.say([L("gốm tự liền: trong phòng thí nghiệm", "self-healing ceramic: in the laboratory"), L("khối khớp cong: phòng thí nghiệm; dùng cho tàu: ý tưởng", "interlocking blocks: laboratory; on a ship: an idea"), L("mạch mềm nóng chảy tự khép: ý tưởng", "a seam that remelts shut: an idea")][w])]);
      if (st.liner) r.lines.push([L("Lót polyme", "Polymer liner"), ctx.say(L("chưa thủng lót thì giữ khí; bị xuyên thì ionomer tự khép (thử trong phòng thí nghiệm, đạn từ 300 m/s)", "unpierced it holds; pierced, an ionomer closes itself (laboratory, shots from 300 m/s)"))]);
      return r;
    };
    const F_END = () => { const r = runs[keyOf(main())]; return r ? r.F - 6 : 1e9; };

    station.controls = () => {
      const pick = (label, options, get, set) => ({ type: "seg", label, options, get, set });
      const C = [pick(L("Cảnh", "Scene"), [["site", L("Đền Hy Lạp", "Greek site")], ["wall", L("Vách tàu", "Hull wall")]], () => st.set, (v) => { go(v); ctx.refresh(); })];
      if (st.set === "site") {
        C.push(pick(L("Nhìn", "Look at"), [["all", L("Toàn cảnh", "All")], ["drum", L("Khớp cột", "Drum joint")], ["wall", L("Tường", "Wall")], ["clamp", L("Đai sắt", "Clamp")], ["lime", L("Vữa La Mã", "Roman mortar")]], () => st.view, (v) => { st.view = v; st.dip = 0.3; st.wet = st.days = 0; st.held = false; ctx.cut(); }));
        if (st.view === "lime") C.push({ type: "range", label: L("Số ngày có nước", "Days with water"), min: 0, max: 14, step: 1, get: () => Math.round(st.days || 0), set: (v) => { st.days = v; st.wet = v + 3; st.held = true; }, fmt: (v) => String(v) });
        C.push({ type: "btn", main: true, label: L("Đem khớp này lên tàu", "Carry this joint to the ship"), act: () => go("wall") });
        return C;
      }
      const speed = pick(L("Tốc độ", "Speed"), [...SPEEDS.map((v) => [v, L(v + " m/s", v + " m/s")]), [HV, L("10 km/s", "10 km/s")]], () => st.v, (v) => { st.v = v; still(); arm(); ctx.cut(); });
      const size = pick(L("Cỡ đạn", "Pellet"), SIZES.map((d) => [d, L(d + " mm", d + " mm")]), () => st.d, (v) => { st.d = v; still(); arm(); });
      const scrub = (fmt) => ({ type: "range", label: L("Kéo chậm cú va", "Scrub the strike"), min: 0, max: 100, step: 1, get: () => Math.round(100 * st.frame / 32), set: (v) => { st.play = 0.9 + Math.max(0, v / 100 * 32 - 3) / 29 * (hv() ? 6 : 7); st.after = 0; st.heat = -1; sent = 1; }, fmt });
      if (hv()) {
        C.push(size, speed, { type: "btn", main: true, label: L("Bắn", "Fire"), act: fire });
        if (st.play >= 0) C.push(scrub((v) => v + " %"));
        return C;
      }
      C.push(
        pick(L("Vách", "Wall"), WALL_NAMES.map((n, i) => [i, n]), () => st.wall, (v) => { st.wall = v; still(); arm(); ctx.cut(); }),
        size, speed,
        { type: "btn", main: true, label: L("Bắn", "Fire"), act: fire },
        { type: "btn", label: L("Nung cho tự liền", "Heat and heal"), act: heal },
        { type: "range", label: L("Nhiệt độ nung", "Healing heat"), min: 400, max: 1300, step: 50, get: () => st.temp, set: (v) => { st.temp = v; if (st.heat >= 1) { st.heat = 0; st.hold = false; } }, fmt: (v) => v + " °C" },
        ...(st.heat >= 0 ? [{ type: "range", label: L("Đã nung bao lâu", "Time heated"), min: 0, max: 100, step: 1, get: () => Math.round(st.heat * 100), set: (v) => { st.heat = v / 100; st.hold = true; }, fmt: (v) => { const x = healSeconds(v / 100); return x < 100 ? Math.round(x) + " s" : x < 5400 ? Math.round(x / 60) + " min" : Math.round(x / 3600) + " h"; } }] : []),
        { type: "check", label: L("Thêm lớp lót polyme tự khép ở mặt trong", "Add a self-closing polymer liner inside"), get: () => st.liner, set: (v) => { st.liner = v; } });
      if (st.play >= 0) C.push(scrub((v) => { const r = runs[keyOf(main())]; if (!r) return ""; const k = Math.min(r.F - 1, Math.round(v / 100 * (r.F - 1))); return Math.round(r.t[k] * 1e6) + " µs"; }));
      return C;
    };

    station.legend = () => (st.set === "wall" && !hv() && st.heat >= 0 ? { title: L("Vết nứt", "Cracks"), css: "linear-gradient(90deg, #090707 0 33%, #ff7a1c 33% 66%, #d9d2bf 66%)", ticks: [ctx.say(L("còn hở", "open")), ctx.say(L("đang liền", "healing")), ctx.say(L("đã lấp", "filled"))] } : null);

    station.tap = (ray) => {
      if (st.set !== "site") return false;
      let best = null, dBest = 0.5;
      for (const [v, p] of [["drum", V(-0.55, 1.5, -0.35)], ["clamp", V(1.65, 0.25, 0.9)], ["wall", V(2.8, 1.0, -1.15)], ["lime", V(3.75, 0.35, 0.95)]]) {
        const d = Math.sqrt(ray.ray.distanceSqToPoint(p));
        if (d < dBest) { best = v; dBest = d; }
      }
      if (!best) return false;
      st.view = best; st.dip = 0.3; ctx.cut();
      return true;
    };

    station.onChapter = (ch) => {
      if (ch.set === "site") { go("site"); st.view = ch.view || "all"; st.dip = 0.2; st.wet = st.days = 0; st.held = false; ctx.cut(); }
      else if (ch.set === "wall") {
        go("wall");
        st.wall = ch.wall == null ? 2 : ch.wall; st.d = ch.d || 8; st.v = ch.v || 150; st.liner = !!ch.liner; st.temp = ch.temp || 1100;
        still(); ctx.cut();
        if (ch.do === "fire") fire(); else if (ch.do === "heal") { st.play = 0.9 + 7; st.heat = 0; sent = 1; arm(); } else arm();
      }
      ctx.refresh();
    };

    station.ready = (async () => {
      meta = await kit.json("heal.json");
      await loadSite();
    })();
    return station;
  }

  root.ShipStations.heal = { build };
})(typeof window !== "undefined" ? window : {});
