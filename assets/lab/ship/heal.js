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
  const pure = { fullTime, closedWidth, jointFlow, leakTau, lowTime, openCode, W_MAX, SEAM_MELT, AIR_V };
  if (typeof module !== "undefined" && module.exports) { module.exports = pure; return; }
  root.ShipHeal = pure;

  const S = 100;                                 // the cut is drawn in centimetres
  const SIZES = [5, 8, 12], SPEEDS = [80, 150, 300];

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
        vec3 c = mix(vec3(.86, .66, .46), vec3(.13, .27, .56), smoothstep(-.02, .5, h));
        c = mix(c, vec3(.45, .55, .72), smoothstep(.0, .16, h) * (1. - smoothstep(.16, .5, h)) * .55);
        c += vec3(1., .66, .35) * (pow(s, 6.) * .28 + pow(s, 900.) * 9.);
        return c;
      }`;
    const skyMat = K.mat({ side: T.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN }, uN },
      vertexShader: "out vec3 d; void main(){ d = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }",
      fragmentShader: K.NOISE + "uniform vec3 uSun; in vec3 d; out vec4 o;" + skyGLSL + `
        void main(){ vec3 n = normalize(d); vec3 c = skyc(n);
          float cl = fbm(vec3(n.x / (n.y + .25), 0., n.z / (n.y + .25)) * .23);
          c = mix(c, vec3(1.05, .86, .66), smoothstep(.52, .72, cl) * smoothstep(.02, .18, n.y) * .7);
          float a = atan(n.z, n.x);
          float r1 = .035 + .055 * fbm(vec3(cos(a), .3, sin(a)) * .9) , r2 = .012 + .05 * fbm(vec3(cos(a), .7, sin(a)) * 1.7);
          c = mix(c, vec3(.36, .36, .46), smoothstep(r1 + .002, r1 - .002, n.y));
          c = mix(c, vec3(.27, .21, .19) * (.8 + .5 * fbm(n * 14.)), smoothstep(r2 + .002, r2 - .002, n.y));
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
            alb = vec3(.74, .69, .60);
            float vein = 1. - abs(fbm(vec3(p.x * .35, p.y * 1.6, p.z * .35) + mid * .5) - .5) * 2.;
            alb = mix(alb, vec3(.33, .36, .33), smoothstep(.90, .995, vein) * .55);
            if (m == 0) {
              float patina = smoothstep(.44, .72, big * .7 + mid * .45) ;
              alb = mix(alb, vec3(.62, .40, .19), patina * .8);
              alb = mix(alb, vec3(.30, .22, .15), smoothstep(.62, .80, fbm(p * 1.9 + 9.)) * .4);
              alb *= .86 + .28 * fine;
              /* claw chisel: fine parallel furrows, turning from stone to stone */
              float a = floor(p.x * .8) * 1.7 + floor(p.y * 2.) * 2.3;
              float t = dot(p, vec3(cos(a), sin(a), .6)) * 240.;
              float fw = clamp(1. - fwidth(t) * .5, 0., 1.);
              N = normalize(N + bump * .16 + vec3(cos(a), sin(a), 0.) * sin(t + fine * 9.) * .09 * fw * smoothstep(.45, .65, mid));
              alb *= 1. - .18 * smoothstep(.70, .78, nz(p * 3.7 + 1.3));   // small knocks and pits
            } else { alb *= .93 + .14 * grain; N = normalize(N + bump * .03); rough = .35; }
            thin = .35; spec = .05;
          } else if (m == 1) { alb = mix(vec3(.10, .085, .08), vec3(.24, .10, .045), smoothstep(.55, .75, fine)); spec = .35; rough = .45; N = normalize(N + bump * .3); }
          else if (m == 2) { alb = vec3(.20, .215, .24) * (.8 + .45 * mid); spec = .45; rough = .38; N = normalize(N + bump * .45); }
          else if (m == 3) {
            float ring = fract(length(p.xz - vec2(-.55, -.35)) * 80. + fine * 2.);
            alb = mix(vec3(.20, .095, .04), vec3(.40, .22, .10), ring) * (.75 + .5 * grain); N = normalize(N + bump * .2);
          } else if (m == 4) {
            float peb = smoothstep(.58, .70, nz(p * 2.6)) , dry = fbm(p * .23 + 5.);
            alb = mix(vec3(.36, .25, .145), vec3(.52, .41, .27), dry) * (.75 + .5 * fine);
            alb = mix(alb, vec3(.62, .55, .45), peb * .7);
            alb = mix(alb, vec3(.17, .17, .08), smoothstep(.62, .76, fbm(p * .8 + 2.)) * .7);
            N = normalize(N + bump * 1.1);
          } else { alb = m == 6 ? vec3(.55, .05, .03) : vec3(.72, .70, .64); spec = .1; }
          float nl = dot(N, uSun);
          float sun = max(nl, 0.) * vs;
          vec3 c = alb * (vec3(1., .80, .56) * 2.9 * sun
            + vec3(.34, .47, .74) * .80 * va * (.55 + .45 * N.y)
            + vec3(.62, .42, .22) * .55 * va * (.5 - .5 * N.y)
            + vec3(.10) * va);
          /* marble lets light in a little: warm where the sun grazes an edge and in the shade of thin parts */
          c += alb * vec3(1., .55, .28) * thin * pow(max(0., 1. - abs(nl)), 3.) * vs * .8;
          vec3 H = normalize(uSun + E);
          c += vec3(1., .85, .65) * spec * vs * pow(max(dot(N, H), 0.), mix(260., 14., rough)) * 5. * step(0., nl);
          if (m == 1 || m == 2) c += skyc(reflect(-E, N)) * spec * .35 * va;
          float dist = length(cameraPosition - p);
          c = mix(c, skyc(normalize(vec3(-E.x, .03, -E.z))) * .8, 1. - exp(-max(dist - 14., 0.) * .012));
          o = vec4(c, 1.); }` });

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
    const space = new T.Mesh(new T.SphereGeometry(500, 48, 24), K.mat({ side: T.BackSide, depthWrite: false, uniforms: { uN },
      vertexShader: "out vec3 d; void main(){ d = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }",
      fragmentShader: K.NOISE + `in vec3 d; out vec4 o; void main(){ vec3 n = normalize(d);
        float st = smoothstep(.83, .9, texture(uN, n * 9.).b * texture(uN, n * 17.).r * 1.9);
        vec3 c = vec3(.004, .006, .012) + st * .5;
        float h = n.y + .22 + .10 * n.x;
        float land = smoothstep(.46, .6, fbm(n * 2.2)), cl = smoothstep(.48, .72, fbm(n * 5.1 + 3.));
        vec3 earth = mix(mix(vec3(.02, .09, .22), vec3(.11, .10, .06), land), vec3(.55, .6, .66), cl) * smoothstep(-1., -.05, h + .4) * .8;
        c = mix(c, earth, smoothstep(.004, -.004, h));
        c += vec3(.20, .45, .95) * (exp(-abs(h) * 38.) * .9 + exp(-max(h, 0.) * 9.) * .08 * step(0., h));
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

    /* the cut itself: one box per particle of the solver, carried where the solver put it */
    const DEEP = 3.2;
    const sectionMat = (ox) => K.mat({ uniforms: Object.assign({ uCode: { value: 0 }, uSeam: { value: 0 }, uGlow: { value: 0 }, uFrame: { value: 0 }, uDeep: { value: DEEP } }, uW),
      vertexShader: "in vec3 iPos; in vec2 iRef; in vec4 iA; out vec3 p, n, l; out vec2 ref; out vec4 a; uniform float uDeep; void main(){ float c = cos(iPos.z), s = sin(iPos.z); vec2 q = mat2(c, s, -s, c) * position.xy; vec3 w = vec3(iPos.xy + q, (position.z - .5) * uDeep); n = vec3(mat2(c, s, -s, c) * normal.xy, normal.z); p = (modelMatrix * vec4(w, 1.)).xyz; l = position; ref = iRef + position.xy; a = iA; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }",
      fragmentShader: K.NOISE + "uniform float uCode, uSeam, uGlow, uFrame, uT; in vec3 p, n, l; in vec2 ref; in vec4 a; out vec4 o;" + lightGLSL + `
        void main(){
          float dam = a.x, on = a.y, open = a.z, metal = a.w;
          vec3 q = vec3(ref, p.z) ;
          float g = fbm(q * .55), f = texture(uN, q * 1.9).b, f2 = texture(uN, q * 4.3 + .3).b;
          vec3 alb; float m = 0., rough = .45;
          if (metal > .5) { alb = vec3(.74, .75, .78) * (.8 + .3 * fbm(vec3(ref.x * 3., ref.y * .7, p.z))); m = .9; rough = .34; }
          else {
            /* a ground and polished section: dark grains of the carbide in a pale oxide matrix */
            alb = mix(vec3(.20, .19, .185), vec3(.34, .31, .27), smoothstep(.36, .62, g));
            alb = mix(alb, vec3(.055, .065, .085), smoothstep(.70, .76, f) * .8);
            alb = mix(alb, vec3(.55, .50, .42), smoothstep(.74, .80, f2) * .5);
            m = .25; rough = .30 + .25 * f;
          }
          vec3 N = normalize(n + (vec3(f, f2, g) - .5) * .06);
          /* the outer face carries a black glassy coat; the other faces out of the cut are fracture or joint surfaces */
          if (n.z < .5) { alb *= .55; rough = .8; m *= .4; if (ref.y > 2.35 && n.y > .7) { alb = vec3(.03, .032, .04); rough = .35; } }
          else if (ref.y > 2.28 && metal < .5) { alb = vec3(.035, .036, .045); rough = .3; }
          vec3 c = lit(alb, N, p, m, rough);
          float broke = step(on, uFrame) * smoothstep(.28, .55, dam);
          if (broke > 0.) {
            float closes = (open < (metal > .5 ? uSeam : uCode) + .5) ? 1. : 0.;
            float core = smoothstep(.3, .62, dam + (f2 - .5) * .35);
            vec3 crack = vec3(.006, .005, .005);
            if (closes > .5) {
              /* filled by new oxide: pale, a little glassy, and still hot while the heat is on */
              crack = lit(vec3(.80, .77, .68) * (.85 + .3 * f), N, p, .05, .35) * .8;
              crack += vec3(1., .36, .06) * uGlow * (2.2 + 1.6 * sin(uT * 7. + ref.x * 9. + ref.y * 13.) + 2.5 * f2);
              core *= .85;
            } else crack += vec3(1., .22, .03) * uGlow * .22;
            c = mix(c, crack, broke * core);
          }
          c += vec3(1., .45, .12) * uGlow * .05;
          o = vec4(c, 1.); }` });

    let boxGeo = null;
    function boxFor() {
      /* five faces: the back is never seen */
      const b = new T.BoxGeometry(1, 1, 1);
      const idx = Array.from(b.index.array).slice(0, 30);
      b.setIndex(idx); b.translate(0, 0, 0);
      const p = b.attributes.position, nr = b.attributes.normal;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.5);
      return { index: b.index, p, nr };
    }
    class Cut {
      constructor() {
        const n = meta.nx * meta.ny, d = meta.dx * S;
        const b = boxGeo || (boxGeo = boxFor());
        const g = this.g = new T.InstancedBufferGeometry();
        const p = new Float32Array(b.p.array.length);
        for (let i = 0; i < p.length; i += 3) { p[i] = b.p.array[i] * d * 1.06; p[i + 1] = b.p.array[i + 1] * d * 1.06; p[i + 2] = b.p.array[i + 2]; }
        g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("normal", b.nr); g.setIndex(b.index);
        this.pos = new Float32Array(n * 3); this.ref = new Float32Array(n * 2); this.a = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { this.ref[i * 2] = (-90 + (i % meta.nx + 0.5) * meta.dx * 1000) / 10; this.ref[i * 2 + 1] = (Math.floor(i / meta.nx) + 0.5) * meta.dx * S; }
        g.setAttribute("iPos", this.iPos = new T.InstancedBufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage));
        g.setAttribute("iRef", new T.InstancedBufferAttribute(this.ref, 2));
        g.setAttribute("iA", this.iA = new T.InstancedBufferAttribute(this.a, 4));
        g.instanceCount = n;
        this.mat = sectionMat();
        this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false;
        this.key = ""; this.at = -1;
      }
      /* the undamaged wall: particles in place, with the seam of wall 2 and the joints as fine gaps */
      load(run, wall) {
        this.run = run; this.at = -1;
        const n = meta.nx * meta.ny;
        for (let i = 0; i < n; i++) {
          this.a[i * 4] = run.dam[i] / 255; this.a[i * 4 + 1] = run.on[i] === 255 ? 1e4 : run.on[i];
          this.a[i * 4 + 2] = run.open[i]; this.a[i * 4 + 3] = seamAt(wall, this.ref[i * 2], this.ref[i * 2 + 1]);
        }
        this.iA.needsUpdate = true;
        this.joint = new Int8Array(n);
        if (wall) for (let i = 0; i < n; i++) this.joint[i] = blockAt(this.ref[i * 2], this.ref[i * 2 + 1]);
      }
      /* f: frame as a number with a fraction; extra: seconds of flight beyond the last frame */
      pose(f, extra, wall) {
        const run = this.run, key = f.toFixed(3) + "," + extra.toExponential(2) + "," + wall;
        if (key === this.key && this.at === run) return;
        this.key = key; this.at = run;
        const { nx, ny, gx, gy, step } = meta, k0 = Math.min(run.F - 1, Math.floor(f)), k1 = Math.min(run.F - 1, k0 + 1), w = f - k0;
        const t = run.t[k0] + (run.t[k1] - run.t[k0]) * w + extra;
        const P = run.cen.length / 2, mo = run.mo, cs = new Float32Array(P), sn = new Float32Array(P), ox = new Float32Array(P), oy = new Float32Array(P), th = new Float32Array(P);
        for (let p = 0; p < P; p++) {
          const a = (k0 * P + p) * 3, b = (k1 * P + p) * 3;
          th[p] = (mo[a + 2] + (mo[b + 2] - mo[a + 2]) * w) * 2e-4;
          cs[p] = Math.cos(th[p]); sn[p] = Math.sin(th[p]);
          ox[p] = run.cen[p * 2] + (mo[a] + (mo[b] - mo[a]) * w) * 2e-6;
          oy[p] = run.cen[p * 2 + 1] + (mo[a + 1] + (mo[b + 1] - mo[a + 1]) * w) * 2e-6;
        }
        const res = run.res, r0 = k0 * gx * gy * 2, r1 = k1 * gx * gy * 2;
        let loose = 0;
        for (let i = 0; i < nx * ny; i++) {
          const ix = i % nx, iy = (i / nx) | 0, X = -0.09 + (ix + 0.5) * meta.dx, Y = (iy + 0.5) * meta.dx, p = run.piece[i];
          let x = X, y = Y, a = 0;
          if (p === 65535) {
            const j = loose++, t0 = run.on[i] === 255 ? 0 : run.t[run.on[i]], dt = Math.max(0, t - t0);
            x += run.vel[j * 2] * 0.02 * dt; y += run.vel[j * 2 + 1] * 0.02 * dt;
            a = dt * run.vel[j * 2] * 20;                 // tumbling, by eye
          } else {
            const qx = X - run.cen[p * 2], qy = Y - run.cen[p * 2 + 1];
            x = ox[p] + cs[p] * qx - sn[p] * qy; y = oy[p] + sn[p] * qx + cs[p] * qy; a = th[p];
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
          /* the dry joint as a hair-line: each block drawn a shade inside its own outline */
          if (wall === 1) x += (this.joint[i] - 3) * 2.2e-4;
          this.pos[i * 3] = x * S; this.pos[i * 3 + 1] = y * S; this.pos[i * 3 + 2] = a;
        }
        this.iPos.needsUpdate = true;
      }
    }
    const blockX = (j, y) => (j - 3.5) * 3 + ((j & 1) ? -1 : 1) * 0.3 * Math.sin(2 * Math.PI * y / 2.4);
    const blockAt = (x, y) => { let b = 0; for (let j = 1; j <= 6; j++) if (x > blockX(j, y)) b = j; return b; };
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
            gl_PointSize = clamp(uSize * (uIce > .5 ? .4 + life * 1.8 : 1. - life * .5) * 30. / -q.z, 1., 14.);
            k = uK * (1. - life) * step(.001, uT); tw = .5 + .5 * sin(aS.w * 90. + uT * (9. + 14. * aS.x)); }`,
        fragmentShader: "in float k, tw; uniform float uIce; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; vec3 c = uIce > .5 ? vec3(.55, .72, 1.) * (.25 + tw * tw * tw * 1.6) : vec3(3.2, 1.5, .45) * (.5 + tw); o = vec4(c * k * smoothstep(1., .1, d), 1.); }" });
      const pts = new T.Points(g, m); pts.frustumCulled = false; hull.add(pts); return u;
    }
    const sparks = spray(ctx.low ? 250 : 700, "fire", 0.35), ice = spray(ctx.low ? 300 : 1100, "ice", 0.45);

    /* the polymer liner on the cabin face: an ionomer film that shuts behind a pellet */
    const liner = new T.Mesh(new T.BoxGeometry(18, 0.28, DEEP), K.mat({ transparent: true, depthWrite: false, uniforms: Object.assign({ uHole: { value: 0 } }, uW),
      vertexShader: "out vec3 p, n; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = normal; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + "uniform float uHole; in vec3 p, n; out vec4 o;" + lightGLSL + "void main(){ if (abs(p.x) < uHole) discard; vec3 c = lit(vec3(.80, .42, .09), n, p, .1, .15); c += vec3(.35, .15, .02) * (1. - smoothstep(uHole, uHole + .5, abs(p.x))) * step(.001, uHole); o = vec4(c * .7, .72); }" }));
    liner.position.set(0, -0.3, -DEEP / 2 + 0.01); liner.renderOrder = 3; hull.add(liner);

    /* the frame that holds the wall in compression */
    const frameMat = K.mat({ uniforms: uW, vertexShader: "out vec3 p, n; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: K.NOISE + "in vec3 p, n; out vec4 o;" + lightGLSL + "void main(){ float b = texture(uN, vec3(p.x * .2, p.y * 7., p.z * .2)).b; o = vec4(lit(vec3(.34, .33, .32) * (.8 + .4 * b), n, p, .85, .42), 1.); }" });
    const frames = [];
    for (let i = 0; i < 3; i++) {
      const g = new T.Group();
      for (const s of [-1, 1]) {
        const post = new T.Mesh(new T.BoxGeometry(1.2, 3.0, DEEP + 0.4), frameMat); post.position.set(s * 9.65, 1.2, -DEEP / 2); g.add(post);
        for (const y of [0.3, 2.1]) { const bolt = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 0.2, 6), frameMat); bolt.rotation.x = Math.PI / 2; bolt.position.set(s * 9.65, y, 0.3); g.add(bolt); }
      }
      frames.push(g); hull.add(g);
    }

    /* the cabin pressure needle */
    const dial = (() => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const x = c.getContext("2d"), tex = new T.CanvasTexture(c);
      tex.encoding = T.sRGBEncoding;
      const m = new T.Mesh(new T.PlaneGeometry(3.1, 3.1), new T.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
      m.renderOrder = 5; hull.add(m);
      let shown = -1, word = "";
      return { mesh: m, set(kPa, label) {
        const v = Math.round(kPa * 2) / 2;
        if (v === shown && label === word) return;
        shown = v; word = label;
        x.clearRect(0, 0, 256, 256);
        x.fillStyle = "rgba(10,14,22,.86)"; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill();
        x.lineWidth = 7; x.strokeStyle = "#8b8f98"; x.stroke();
        const ang = (p) => Math.PI * (0.75 + 1.5 * p / 110);
        x.lineWidth = 14; x.strokeStyle = "#a8382a"; x.beginPath(); x.arc(128, 128, 96, ang(0), ang(70)); x.stroke();
        x.strokeStyle = "#5c9a72"; x.beginPath(); x.arc(128, 128, 96, ang(70), ang(110)); x.stroke();
        x.fillStyle = "#c9ccd2"; x.font = "17px system-ui"; x.textAlign = "center"; x.textBaseline = "middle";
        for (let p = 0; p <= 100; p += 20) x.fillText(String(p), 128 + 72 * Math.cos(ang(p)), 128 + 72 * Math.sin(ang(p)));
        x.strokeStyle = "#ffd9a0"; x.lineWidth = 6; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + 92 * Math.cos(ang(v)), 128 + 92 * Math.sin(ang(v))); x.stroke();
        x.fillStyle = "#ffd9a0"; x.beginPath(); x.arc(128, 128, 10, 0, 7); x.fill();
        x.fillStyle = "#fff"; x.font = "600 30px system-ui"; x.fillText(Math.round(v) + " kPa", 128, 186);
        x.font = "17px system-ui"; x.fillStyle = "#aab"; x.fillText(label, 128, 214);
        tex.needsUpdate = true; K.touch && K.touch();
      } };
    })();

    /* ================================================================ state ========================================= */
    const walls = () => (st.wall === 3 ? [0, 1, 2] : [st.wall]);
    const main = () => (st.wall === 3 ? 2 : st.wall);
    const info = (w) => meta.runs[keyOf(w)];
    const TOP = [6.6, 1.8, -3.0];                   // heights of the three walls when compared
    let ready3 = false;
    async function arm() {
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
      st.heat = 0;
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
      const shut = st.liner && throat > 0;
      const tau = pure.leakTau(shut ? 0 : throat, w === 1, C);
      return { throat, shut, tau, low: pure.lowTime(tau) };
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
            all: [[-0.55, tall ? 2.6 : 2.5, -0.4], tall ? 11 : 15.5, 0.22, 0.05, 42],
            drum: [[-0.55, 1.62, -0.35], 5.2, 0.5, 0.40, 34],
            wall: [[2.5, 0.9, -1.1], 5.6, -0.34, 0.40, 36],
            clamp: [[1.65, 0.20, 0.93], 1.55, 0.22, 0.50, 32],
          }[st.view];
          [at, dist, yaw, pitch, fov] = V_;
          floor = -0.9;
          station.back = site;
          station.expo = st.dip;
          station.grade = { lift: [0.012, 0.008, 0.02], gain: [1.03, 1.0, 0.95], sat: 1.08 };
          motes.uniforms.uT.value = calm ? 0 : clock;
        } else {
          const cmp = st.wall === 3;
          at = [cmp ? 0 : tall ? 0 : 1.0, cmp ? 3.0 : 1.7, -0.6];
          dist = cmp ? (tall ? 27 : 36) : tall ? 17 : 25; yaw = 0.16; pitch = cmp ? 0.12 : 0.23; fov = 30;
          station.back = hull;
          station.expo = st.dip * 1.05;
          station.grade = { lift: [0.006, 0.01, 0.022], sat: 1.04 };
          step(dt, cam);
        }
        if (!calm && shake > 0.001) { at = [at[0] + Math.sin(clock * 83) * shake, at[1] + Math.cos(clock * 71) * shake, at[2]]; shake *= Math.exp(-dt * 7); }
        view({ at, dist, yaw: yaw + drift, pitch, fov, min: dist * 0.3, max: dist * 3.5, floor });
        const d = cam.position.distanceTo(tmp.set(at[0], at[1], at[2]));
        station.dof = st.set === "site" ? (st.view === "all" ? { focus: d, range: d * 0.35, amount: 0.006 } : { focus: d, range: d * 0.11, amount: 0.014 })
          : { focus: d, range: st.wall === 3 ? 6 : 2.6, amount: 0.011 };
        labels();
      },
    };
    const tmp = V(0, 0, 0);

    let pressure = P0 / 1000;
    function step(dt, cam) {
      uW.uT.value = clock;
      uW.uFlash.value *= Math.exp(-dt * 8);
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
      if (st.heat >= 0 && st.heat < 1) { st.heat = Math.min(1, st.heat + dt / 9); if (Math.floor(st.heat * 40) !== Math.floor((st.heat - dt / 9) * 40)) ctx.refresh(true); }
      const um = st.heat >= 0 ? pure.closedWidth(st.temp + 273.15, healSeconds(st.heat)) : 0;
      const hot = st.heat >= 0 && um > 0;
      list.forEach((w, i) => {
        const c = cutFor(i);
        if (!c.run) return;
        c.mesh.visible = true;
        c.mesh.position.y = list.length > 1 ? TOP[i] - 0.4 : 0;
        c.mat.uniforms.uFrame.value = st.play >= 0 ? st.frame : -1;
        c.pose(st.play >= 0 ? st.frame : 0, extra, w);
        c.mat.uniforms.uCode.value = um > 0 ? pure.openCode(um) : -5;
        c.mat.uniforms.uSeam.value = st.heat >= 0 && st.temp + 273.15 > SEAM_MELT ? pure.openCode(150 * Math.min(1, st.heat * 3)) : -5;
        c.mat.uniforms.uGlow.value = hot ? (st.heat < 1 ? Math.min(1, st.heat * 8) : Math.max(0, 1 - (st.after % 1e9) * 0 - 0.75)) : 0;
      });
      for (let i = list.length; i < cuts.length; i++) cuts[i].mesh.visible = false;
      frames.forEach((g, i) => { g.visible = i < list.length; g.position.y = list.length > 1 ? TOP[i] - 0.4 : 0; });
      /* pellet */
      const k = st.play >= 0 ? st.frame : 0, k0 = Math.min(F - 2, Math.floor(k)), f = Math.min(1, k - k0);
      let px = run.px[k0] + (run.px[k0 + 1] - run.px[k0]) * f, py = run.py[k0] + (run.py[k0 + 1] - run.py[k0]) * f;
      py += extra * Math.min(0, (run.py[F - 2] - run.py[F - 3]) / (run.t[F - 2] - run.t[F - 3])) * 0.3;
      const rr = st.d / 2 / 10;
      pellet.visible = list.length === 1 && (st.play >= 0 || st.heat < 0);
      pellet.scale.setScalar(rr);
      pellet.position.set(px * S, (st.play >= 0 ? py * S : run.py[0] * S + 2.2) + pelletUp, -0.02);
      sparks.uT.value = st.play >= 0 && st.frame > 4 ? (st.play - lead - 7 * 1.2 / (F - 4)) : 0;
      sparks.uK.value = st.v / 300 + 0.25;
      uW.uHit.value.set(0, (list.length > 1 ? TOP[0] - 0.4 : 0) + 2.7, 0.3);
      sparks.uAt.value.set(0, (list.length > 1 ? TOP[2] - 0.4 : 0) + 2.45, -0.1);
      /* air out, the liner, the needle */
      const r = info(w0), cr = crew(w0);
      const through = struck() && r.throat_mm > 0 && list.length === 1;
      liner.visible = st.liner && list.length === 1;
      liner.material.uniforms.uHole.value = liner.visible && through ? (st.d / 20) * Math.max(0, 1 - Math.max(0, st.frame - 14) / 10) : 0;
      const open = through && !cr.shut && st.frame > 16;
      ice.uT.value = open ? clock : 0;
      ice.uK.value = open ? Math.min(1, r.throat_mm / 6 + 0.35) : 0;
      ice.uAt.value.set(0, 2.5, -0.15);
      /* the crew's clock: seconds since the strike, then the healing bar */
      const sec = st.heat >= 0 ? healSeconds(st.heat) : struck() ? Math.max(0, st.play - lead) * 4 + st.after : 0;
      const stop = st.heat >= 0 && cr.throat > 0 && cr.throat < 0.02 && um >= W_MAX;
      pressure = struck() && isFinite(cr.tau) && !stop ? P0 / 1000 * Math.exp(-sec / cr.tau) : P0 / 1000;
      dial.mesh.visible = list.length === 1;
      dial.set(pressure, kit.ctx.say(L("khoang người", "cabin")));
      const tallView = root.innerHeight > root.innerWidth;
      dial.mesh.position.set(tallView ? 4.6 : 11.9, tallView ? -3.1 : 2.6, 0);
      dial.mesh.quaternion.copy(cam.quaternion);
    }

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
        names.forEach((n, i) => out.push([V(-7.5, TOP[i] - 0.4 + 2.5, 0.1), 0.1, n]));
        return;
      }
      tag(-6.5, 2.45, 0.05, "mặt ngoài, giáp chân không", "outer face, vacuum", 0.15);
      tag(-6.5, st.liner ? -0.45 : 0, 0.05, "mặt trong, giáp khoang người", "inner face, cabin", -0.9);
      if (st.wall === 2) tag(4.5, 1.8, 0.05, "mạch kim loại mềm", "soft metal seam", 0.1);
      if (st.wall === 1) tag(4.5, 1.8, 0.05, "mạch khô", "dry joint", 0.1);
      if (st.liner) tag(5.5, -0.3, 0.05, "lót polyme tự khép", "self-closing polymer", -0.9);
      if (ice.uK.value > 0 && struck()) tag(0.2, 3.9, 0, "khí thoát thành băng", "air escaping as ice", 0.2);
      if (st.heat > 0.05) tag(1.4, 1.0, 0.1, st.temp >= 800 ? "oxit mới lấp vết nứt" : "quá nguội: vết nứt còn nguyên", st.temp >= 800 ? "new oxide fills the cracks" : "too cold: cracks stay", 0);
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
        }[st.view];
        r.big = T_[0]; r.why = T_[1];
        r.lines = [
          [L("Có bằng chứng", "Evidence"), L("đai sắt bọc chì, chốt gỗ, khối xếp khô", "leaded clamps, wooden pins, dry blocks").vi && ctx.say(L("đai sắt bọc chì, chốt gỗ, khối xếp khô", "leaded clamps, wooden pins, dry blocks"))],
          [L("Người La Mã", "The Romans"), ctx.say(L("vữa có cục vôi: gặp nước thì lấp vết nứt (thử hai tuần)", "lime lumps in mortar fill cracks when water comes (two weeks in a test)"))],
          [L("Đem lên tàu", "Carried to a ship"), ctx.say(L("ý tưởng; hãy thử ở “Vách tàu”", "an idea; try it under “Hull wall”"))],
        ];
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
        r.big = L("Viên " + st.d + " mm, " + st.v + " mét mỗi giây", "A " + st.d + " mm pellet at " + st.v + " metres a second");
        r.why = L("Mảnh vụn thật ngoài quỹ đạo nhanh tới khoảng mười nghìn mét mỗi giây; mô hình này chỉ tính được va chạm chậm.", "Real orbital debris moves at about ten thousand metres a second; this model only computes slow strikes.");
      } else if (st.heat < 0) {
        r.big = cr.throat > 0 ? (cr.shut ? L("Thủng, lớp polyme đã khép lại", "Pierced, and the polymer has closed") : L("Thủng: còn " + span(num, cr.low) + " trước khi thiếu ô xy", "Pierced: " + span(num, cr.low) + " before the air is too thin"))
          : w === 1 ? L("Không thủng, nhưng mạch khô vẫn rò", "Not pierced, but the dry joints still leak") : L("Không thủng: vết nứt ở lại trong vách", "Not pierced: the cracks stay in the wall");
        r.why = w === 2 ? L("Kim loại mềm chịu biến dạng và chặn vết nứt ở hai mạch.", "The soft metal deforms and stops the cracks at two seams.") : w === 1 ? L("Vết nứt chết ở mạch khô, nhưng mạch khô để không khí lọt qua.", "Cracks die at a dry joint, but a dry joint lets air through.") : L("Không có mạch nào, vết nứt chạy khắp tấm.", "With no joint to stop them, cracks run across the whole plate.");
      } else {
        const share = sharePx(w), um = pure.closedWidth(st.temp + 273.15, healSeconds(st.heat));
        const back = R.bend_struck + (R.bend_healed - R.bend_struck) * Math.min(1, share / Math.max(0.01, R.widths[4]));
        r.big = um <= 0 ? L("Ở nhiệt độ này gốm không tự liền", "At this heat the ceramic does not heal") : L("Liền " + num(share * 100) + "% chỗ nứt, sức uốn " + num(back) + " / " + num(I.bend) + " kN/m", num(share * 100) + "% of the cracked points closed, bending " + num(back) + " / " + num(I.bend) + " kN/m");
        r.why = um <= 0 ? L("Ô xy hoá quá chậm khi nguội: cần lửa khí quyển lúc trở về, hoặc lò sưởi trong vách.", "Oxidation is too slow when cold: it needs the heat of entry, or heaters in the wall.") : L("Oxit chỉ lấp được khe hẹp cỡ sợi tóc chẻ năm; khe rộng và lỗ thủng vẫn hở.", "Oxide only fills cracks finer than a fifth of a hair; wide gaps and holes stay open.");
        r.lines.push([L("Đã nung", "Heated for"), span(num, healSeconds(st.heat)) + " · " + num(st.temp) + " °C"], [L("Khe liền được", "Width closed"), "≤ " + num(um, 1) + " µm"]);
      }
      if (hit) {
        r.lines.push(
          [L("Chiều dài vết nứt trong lát cắt", "Crack length in the cut"), num(R.crack_mm) + " mm"],
          [L("Năng lượng viên đạn mất", "Energy taken from the pellet"), num(R.energy_taken) + " J/m"],
          [L("Chịu uốn: lành / trúng / đã liền", "Bending: whole / struck / healed"), num(I.bend) + " / " + num(R.bend_struck) + " / " + num(R.bend_healed) + " kN/m"],
          [L("Vật liệu văng mất", "Material lost"), num(R.lost_pct, 1) + "%"],
          [L("Lỗ xuyên", "Through hole"), cr.throat > 0 ? num(cr.throat, 1) + " mm" + (cr.shut ? ctx.say(L(" (đã khép)", " (closed)")) : "") : ctx.say(L("không", "none"))],
          [L("Áp suất còn 70 kPa sau", "Cabin down to 70 kPa after"), isFinite(cr.tau) ? span(num, cr.low) : ctx.say(L("không rò", "no leak"))]);
        if (R.blocks) r.lines.push([L("Số khối bị nứt", "Blocks cracked"), num(R.blocks) + " / 7"]);
      }
      r.lines.push([L("Giá phải trả", "The price"), ctx.say(L("gốm dày 24 mm nặng 99 kg mỗi m², gấp ba vỏ thép 4 mm; còn phải có đai ép", "24 mm of ceramic weighs 99 kg per m², three times a 4 mm steel skin, plus the bands that squeeze it"))]);
      r.lines.push([L("Độ chín", "How real"), ctx.say([L("gốm tự liền: trong phòng thí nghiệm", "self-healing ceramic: in the laboratory"), L("khối khớp cong: phòng thí nghiệm; dùng cho tàu: ý tưởng", "interlocking blocks: laboratory; on a ship: an idea"), L("mạch mềm nóng chảy tự khép: ý tưởng", "a seam that remelts shut: an idea")][w])]);
      if (st.liner) r.lines.push([L("Lót polyme", "Polymer liner"), ctx.say(L("NASA đã thử ở mức phòng thí nghiệm, đạn nhanh từ 300 m/s", "NASA has shown it in the laboratory, for shots from 300 m/s"))]);
      return r;
    };
    const F_END = () => { const r = runs[keyOf(main())]; return r ? r.F - 6 : 1e9; };

    station.controls = () => {
      const pick = (label, options, get, set) => ({ type: "seg", label, options, get, set });
      const C = [pick(L("Cảnh", "Set"), [["site", L("Đền Hy Lạp", "Greek site")], ["wall", L("Vách tàu", "Hull wall")]], () => st.set, (v) => { go(v); ctx.refresh(); })];
      if (st.set === "site") {
        C.push(pick(L("Nhìn", "Look at"), [["all", L("Toàn cảnh", "All")], ["drum", L("Khớp cột", "Drum joint")], ["wall", L("Tường", "Wall")], ["clamp", L("Đai sắt", "Clamp")]], () => st.view, (v) => { st.view = v; st.dip = 0.3; ctx.cut(); }));
        C.push({ type: "btn", main: true, label: L("Đem khớp này lên tàu", "Carry this joint to the ship"), act: () => go("wall") });
        return C;
      }
      C.push(
        pick(L("Vách", "Wall"), WALL_NAMES.map((n, i) => [i, n]), () => st.wall, (v) => { st.wall = v; still(); arm(); ctx.cut(); }),
        pick(L("Cỡ đạn", "Pellet"), SIZES.map((d) => [d, L(d + " mm", d + " mm")]), () => st.d, (v) => { st.d = v; still(); arm(); }),
        pick(L("Tốc độ", "Speed"), SPEEDS.map((v) => [v, L(v + " m/s", v + " m/s")]), () => st.v, (v) => { st.v = v; still(); arm(); }),
        { type: "btn", main: true, label: L("Bắn", "Fire"), act: fire },
        { type: "btn", label: L("Nung cho tự liền", "Heat and heal"), act: heal },
        { type: "range", label: L("Nhiệt độ nung", "Healing heat"), min: 400, max: 1300, step: 50, get: () => st.temp, set: (v) => { st.temp = v; if (st.heat >= 1) st.heat = 0; }, fmt: (v) => v + " °C" },
        { type: "check", label: L("Thêm lớp lót polyme tự khép ở mặt trong", "Add a self-closing polymer liner inside"), get: () => st.liner, set: (v) => { st.liner = v; } });
      if (st.play >= 0) C.push({ type: "range", label: L("Kéo chậm cú va", "Scrub the strike"), min: 0, max: 100, step: 1, get: () => Math.round(100 * st.frame / 32), set: (v) => { st.play = 0.9 + Math.max(0, v / 100 * 32 - 3) / 29 * 7; st.after = 0; st.heat = -1; sent = 1; }, fmt: (v) => { const r = runs[keyOf(main())]; if (!r) return ""; const k = Math.min(r.F - 1, Math.round(v / 100 * (r.F - 1))); return Math.round(r.t[k] * 1e6) + " µs"; } });
      return C;
    };

    station.legend = () => (st.set === "wall" && st.heat >= 0 ? { title: L("Vết nứt", "Cracks"), css: "linear-gradient(90deg, #090707 0 33%, #ff7a1c 33% 66%, #d9d2bf 66%)", ticks: [ctx.say(L("còn hở", "open")), ctx.say(L("đang liền", "healing")), ctx.say(L("đã lấp", "filled"))] } : null);

    station.tap = (ray) => {
      if (st.set !== "site") return false;
      let best = null, dBest = 0.5;
      for (const [v, p] of [["drum", V(-0.55, 1.5, -0.35)], ["clamp", V(1.65, 0.25, 0.9)], ["wall", V(2.8, 1.0, -1.15)]]) {
        const d = Math.sqrt(ray.ray.distanceSqToPoint(p));
        if (d < dBest) { best = v; dBest = d; }
      }
      if (!best) return false;
      st.view = best; st.dip = 0.3; ctx.cut();
      return true;
    };

    station.onChapter = (ch) => {
      if (ch.set === "site") { go("site"); st.view = ch.view || "all"; st.dip = 0.2; ctx.cut(); }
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
