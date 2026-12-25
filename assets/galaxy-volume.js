/* SKY-172: spiral galaxies as real volumes of light and dust, for the universe map.
   The large plan of the Milky Way (four arms, the bar, the Orion Spur, the Sun's place) follows assets/cosmic-map.js.
   Clumps, dust filaments, clusters and pink clouds are GENERATED: nobody has seen our galaxy from outside.
   How: a plan of the disc is baked once into a texture (old stars, young stars, dust, glowing gas). Each frame a ray per pixel
   walks through the thin disc, adds light and loses it to dust. That is drawn at half size and laid under the stars. */
(function (global) {
  "use strict";
  const U_LY = 10000, EDGE = 6, SLAB = 0.17;   // shader unit = 10,000 light-years; half width of the plan; half height of the disc
  const NOISE = `
  float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + 1.), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .52; } return s; }
  float ridge(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * (1. - abs(2. * vn(p) - 1.)); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return s; }`;
  /* the plan: r old stars, g young stars, b dust, a glowing gas. uArms = number of arms, uPhase = azimuth of arm 0 at R = 3.26 */
  const BAKE = `precision highp float; in vec2 v; out vec4 o; uniform float uArms, uPitch, uPhase, uBar, uBarA, uSpur, uSeed, uEdge;` + NOISE + `
  void main(){
    vec2 p = (v * 2. - 1.) * ${EDGE.toFixed(1)}; float R = length(p) + 1e-4; vec2 w = vec2(fbm(p * .9 + uSeed), fbm(p * .9 + uSeed + 19.)) - .5, w2 = vec2(fbm(p * 3.2 + uSeed), fbm(p * 3.2 + uSeed + 11.)) - .5;
    vec2 q = p + w * .75 * smoothstep(.3, 2., R) + w2 * .22; float Rq = length(q) + 1e-4, th = atan(q.y, q.x), sp = sin(atan(uPitch)), step1 = 6.2831853 / uArms;
    float turn = th - uPhase - log(Rq / 3.26) / uPitch, id = floor(turn / step1 + .5), x = (turn - id * step1) * Rq * sp;   // x: distance across the arm, + is the outer side
    float major = uArms > 3.5 ? mix(.62, 1., step(.5, mod(id + 4000., 2.) < .5 ? 1. : 0.)) : 1.;
    float along = log(Rq) / uPitch, ends = smoothstep(uBar * .55, uBar * 1.05, Rq), wide = .080 + .038 * Rq;
    float arm = exp(-x * x / (2. * wide * wide)) * ends * major, broad = exp(-x * x / (9. * wide * wide)) * ends;
    if (uSpur > 0.) { float a = atan(q.y, -q.x), Rs = 2.67 - a * .57, d = (Rq - Rs) / .11; arm = max(arm, .75 * exp(-d * d) * smoothstep(.42, .2, abs(a))); }   // the short branch the Sun sits in
    float edge = 1. - smoothstep(uEdge * .62, uEdge, R + w.x * 1.6), disc = exp(-R / 1.9) * edge;
    float clump = fbm(p * 5.5 + w * 3. + uSeed), fine = fbm(p * 19. + uSeed), knots = (.42 + .80 * smoothstep(.34, .82, clump)) * (.25 + 1.35 * fine);
    vec2 b = vec2(cos(uBarA) * p.x + sin(uBarA) * p.y, -sin(uBarA) * p.x + cos(uBarA) * p.y); float bar = uBar > 0. ? exp(-pow(abs(b.x) / (uBar * .80), 3.) - b.y * b.y / .055) : 0.;
    float old = disc * (.62 + .30 * broad + .20 * clump) + bar * 1.05 + .16 * exp(-R * R / .30);
    float young = (arm * (.16 + .92 * knots) + broad * .20 * clump * fine * 2.) * edge * exp(-max(R - 1.4, 0.) / 2.6);
    // dust: a thin broken lane on the inner side of each arm, feathers reaching across, a ring and two lanes along the bar
    float xd = x + wide * 1.05 + w2.x * .10, lane = exp(-xd * xd / (.42 * wide * wide)) * ends, fil = ridge(vec2(along * 1.7, x * 5.) + w * 2.4 + uSeed), feather = pow(ridge(p * 3.3 + w * 2. + uSeed), 3.);
    float laneB = uBar > 0. ? exp(-pow((abs(b.y - sign(b.x) * .10) - .02) / .055, 2.)) * smoothstep(uBar, uBar * .5, abs(b.x)) * smoothstep(.10, .35, abs(b.x)) : 0.;
    float dust = (lane * (.55 + 1.5 * pow(fil, 2.)) * major + (.20 + .75 * broad) * feather * smoothstep(.4, 1.3, R) * 1.5 + laneB * .6) * edge * exp(-max(R - 2., 0.) / 3.2);
    float hii = arm * smoothstep(.60, .80, fbm(p * 11. + uSeed + 5.)) * smoothstep(.45, .7, clump) * edge;
    o = vec4(clamp(old * .72, 0., 1.), clamp(young * .85, 0., 1.), clamp(dust * .72, 0., 1.), clamp(hii * 1.5, 0., 1.));
  }`;
  const MARCH = `precision highp float; in vec3 vP; out vec4 o; uniform sampler2D uPlan, uGrain; uniform vec3 uEye; uniform float uFade, uGain, uBulge, uSpin; uniform vec3 uYoung;
  void main(){
    vec3 d = normalize(vP - uEye), inv = 1. / (d + vec3(1e-6) * (step(0., d) * 2. - 1.)), H = vec3(${EDGE.toFixed(1)}, ${EDGE.toFixed(1)}, ${SLAB}), a = (-H - uEye) * inv, b = (H - uEye) * inv, lo = min(a, b), hi = max(a, b);
    float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(hi.x, min(hi.y, hi.z)), n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    // the bulge: a flattened ball, its light along the ray in closed form; what lies behind the disc is dimmed by the dust in front
    vec3 k = vec3(1., 1., 1.45), e = uEye * k, g = d * k; float gg = dot(g, g), tm = max(-dot(e, g) / gg, 0.); vec3 c = e + g * tm; float r2 = dot(c, c), bul = (1.5 * exp(-r2 / .030) + .55 * exp(-r2 / .14) + .10 * exp(-r2 / .60) + .035 * exp(-r2 / 3.2)) * uBulge * smoothstep(-.3, .3, -dot(e, g) / gg + .3);
    vec3 col = vec3(0.), T = vec3(1.), Tm = vec3(1.); bool past = tm < t0;
    if (t1 > t0) {
      float dt = (t1 - t0) / float(STEPS), lod = clamp(log2(dt * length(d.xy) * ${(1024 / (2 * EDGE)).toFixed(3)} * .2), 0., 4.); float t = t0 + dt * n;
      for (int i = 0; i < STEPS; i++) {
        vec3 p = uEye + d * t; float z = abs(p.z), R = length(p.xy); vec4 m = textureLod(uPlan, p.xy / ${(2 * EDGE).toFixed(1)} + .5, lod); vec2 g1 = textureLod(uGrain, p.xy * 1.15 + p.z * 2.1, max(0., lod - 1.)).rg, g2 = textureLod(uGrain, p.xy * 4.7 - p.z * 5., max(0., lod + 1.)).rg;
        float puff = .35 + 1.3 * g1.x * (.5 + g2.x), thin = .35 + 1.3 * g1.y * (.45 + 1.1 * g2.y);
        vec3 j = vec3(1., .80, .56) * m.r * 1.75 * exp(-z / .055) + uYoung * m.g * puff * 3.3 * exp(-z / .030) + vec3(1., .28, .42) * m.a * puff * 2.6 * exp(-z / .022);
        vec3 kd = vec3(.60, 1., 1.55) * m.b * thin * 62. * exp(-z / .019), tr = exp(-kd * dt);
        if (!past && t > tm) { Tm = T; past = true; }
        col += T * j * dt * 5.2 * (1. + tr) * .5; T *= tr; t += dt;
      }
      if (!past) Tm = T;
    }
    col += Tm * bul * vec3(1., .77, .50); col = 1. - exp(-col * uGain * mix(.46, 1., smoothstep(.02, .55, abs(d.z)))); float l = dot(col, vec3(.3, .6, .1)); col = max(mix(vec3(l), col, 1.18), 0.);
    float hide = 1. - dot(T, vec3(.3333)); o = vec4(col + (n - .5) / 255. * step(.004, l), clamp(max(hide * .85, l * .5), 0., 1.)) * uFade;
  }`;
  const mul = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* stars in clusters along the arms, positions in light-years around the centre. kind: 0 old disc, 1 young, 2 pink cloud */
  function stars(o) {
    const rnd = mul(o.seed), gs = () => { let u = 0; while (u < 1e-9) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * rnd()); }, n = o.n, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), rad = new Float32Array(n), K = o.edge / 50000;
    let i = 0; const put = (x, y, z, r, g, b, s, w) => { if (i >= n) return; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; size[i] = s; rad[i] = w; i++; };
    const nOld = Math.round(n * 0.34); while (i < nOld) { const R = Math.min(-9800 * K * Math.log(1 - rnd() * 0.985), 48000 * K), t = rnd() * 6.2831853, m = (0.10 + 0.55 * rnd() ** 6) * (1 - 0.75 * Math.exp(-((R / (7000 * K)) ** 2))), k = rnd(); put(R * Math.cos(t), R * Math.sin(t), gs() * (260 + 300 * Math.exp(-R / 5000)), m, m * (0.72 + 0.18 * k), m * (0.42 + 0.45 * k), 0.9 + rnd() * 0.7, 0); }
    /* where the baked plan is known the associations are drawn from it, so stars, gas and dust agree */
    let pick = null; if (o.field) { const F = o.field, N = Math.sqrt(F.length / 4), sum = (c, pw) => { const q = new Float64Array(N * N); let t = 0; for (let j = 0; j < N * N; j++) q[j] = t += (F[j * 4 + c] / 255) ** pw; return q; }, A = sum(1, 1.7), B = sum(3, 1); pick = (q) => { const t = rnd() * q[N * N - 1]; let lo = 0, hi = N * N - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (q[m] < t) lo = m + 1; else hi = m; } return [((lo % N) + rnd()) / N, (Math.floor(lo / N) + rnd()) / N].map((v) => (v * 2 - 1) * EDGE * U_LY * K); }; pick.A = A; pick.B = B; }
    while (i < n) {   // one association: a knot of blue stars, sometimes with a pink cloud
      if (pick) { const pink = pick.B[pick.B.length - 1] > 0 && rnd() < 0.16, [x, y] = pick(pink ? pick.B : pick.A), z = gs() * 110; if (pink) put(x, y, z, 0.50, 0.13, 0.20, 2.2 + 2.2 * rnd(), 260 + 520 * rnd() ** 2); knot(x, y, z); continue; }
      const arm = (rnd() * o.arms) | 0, R = K * (o.bar * 0.75 + (46000 - o.bar * 0.75) * rnd() ** 1.25); if (o.arms === 4 && arm % 2 && rnd() < 0.35) continue; const spur = o.spur && rnd() < 0.045, a = spur ? (rnd() * 2 - 1) * 0.3 : 0;
      const th = spur ? Math.PI - a : o.theta(arm, R) + gs() * 1050 * K / (R * Math.sin(Math.atan(o.pitch))) * 0.75, Rr = spur ? 26700 + a * 5700 + gs() * 450 : R, cx = Rr * Math.cos(th), cy = Rr * Math.sin(th), cz = gs() * 110, pink = rnd() < 0.20;
      if (pink) put(cx, cy, cz, 0.50, 0.13, 0.20, 2.2 + 2.2 * rnd(), 330 + 560 * rnd() ** 2);
      knot(cx, cy, cz);
    }
    function knot(cx, cy, cz) { const w = (140 + 760 * rnd() ** 1.5) * K, c = 3 + ((rnd() ** 2 * 22) | 0);
      for (let q = 0; q < c; q++) { const m = 0.13 + 0.85 * rnd() ** 9, h = rnd(); if (rnd() < 0.05) put(cx + gs() * w, cy + gs() * w, cz + gs() * w * 0.4, m, m * 0.62, m * 0.40, 1 + rnd(), 0); else put(cx + gs() * w, cy + gs() * w, cz + gs() * w * 0.4, m * (0.55 + 0.35 * h), m * (0.72 + 0.2 * h), m, 0.85 + 1.5 * m * rnd(), 0); }
    }
    return { n, pos, col, size, rad };
  }

  /* one plan per kind of galaxy, kept for the life of the page */
  const plans = {}; let grain = null, bakeScene = null;
  function pass(THREE, renderer, target, frag, uniforms) {
    if (!bakeScene) { bakeScene = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new THREE.Mesh(g, null); m.frustumCulled = false; bakeScene.add(m); }
    const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: frag }), old = renderer.getRenderTarget(), auto = renderer.autoClear;
    bakeScene.children[0].material = mat; renderer.autoClear = false; renderer.setRenderTarget(target); renderer.render(bakeScene, new THREE.Camera()); renderer.setRenderTarget(old); renderer.autoClear = auto; mat.dispose();
  }
  const target = (THREE, n, wrap) => new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap, wrapT: wrap });
  function plan(THREE, renderer, key, o) {
    if (!grain) { grain = target(THREE, 256, THREE.RepeatWrapping); pass(THREE, renderer, grain, "precision highp float; in vec2 v; out vec4 o; float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(mod(i, w)), h(mod(i + vec2(1., 0.), w)), f.x), mix(h(mod(i + vec2(0., 1.), w)), h(mod(i + 1., w)), f.x), f.y); } void main(){ float a = 0., b = 0., k = .5, w = 5.; for (int i = 0; i < 6; i++) { a += k * n(v * w, w); b += k * (1. - abs(2. * n(v * w + 40. * w, w) - 1.)); w *= 2.; k *= .55; } o = vec4(smoothstep(.22, .85, a), pow(clamp(b, 0., 1.), 2.), 0., 1.); }", {}); }
    if (!plans[key]) { const t = plans[key] = target(THREE, o.size || 1024, THREE.ClampToEdgeWrapping), u = {}; for (const [k, v] of Object.entries(o.u)) u[k] = { value: v }; pass(THREE, renderer, t, BAKE, u);
      const small = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false }), px = new Uint8Array(256 * 256 * 4); pass(THREE, renderer, small, BAKE, u); renderer.readRenderTargetPixels(small, 0, 0, 256, 256, px); small.dispose(); t.field = px.some((v) => v > 0) ? px : null; }
    return plans[key];
  }

  /* Galaxies of one map level. add() places one; the volumes of a level are drawn together at a lower size just before the level itself. */
  class Field {
    constructor(THREE, renderer, o) {
      this.T = THREE; this.r = renderer; this.o = o; this.list = []; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.size = new THREE.Vector2(); this.fade = 1;
      this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: this.rt.texture } },
        vertexShader: "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; void main(){ vec2 p = 1. / vec2(textureSize(t, 0)); o = (texture(t, v) * 2. + texture(t, v + vec2(p.x, 0.) * .75) + texture(t, v - vec2(p.x, 0.) * .75) + texture(t, v + vec2(0., p.y) * .75) + texture(t, v - vec2(0., p.y) * .75)) / 6.; }" });
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const q = this.mesh = new THREE.Mesh(g, mat); q.frustumCulled = false; q.renderOrder = -5; q.onBeforeRender = (_r, _s, cam) => this.draw(cam); mat.addEventListener("dispose", () => this.dispose());
      this.box = new THREE.BoxGeometry(2 * EDGE, 2 * EDGE, 5); this.starMat = new THREE.ShaderMaterial({ uniforms: { uFade: { value: 1 }, uPx: { value: 1 }, uProj: { value: 500 }, uNear: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "attribute vec3 aColor; attribute float aSize, aRad, aEdge; uniform float uPx, uProj, uNear; varying vec3 vC; varying float vK; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; float z = max(-mv.z, 1e-4), near = clamp(uNear / z, .30, 2.2), px = max(aSize * mix(.75, 1.25, smoothstep(.5, 2., near)), aRad * uProj / z); vK = aRad > 0. ? clamp(aSize / px * 2.2, .22, .8) : 1.; vC = aColor * (aRad > 0. ? 1. : min(1.25, .30 + .62 * near)) * smoothstep(5., 150., aEdge * uProj / z); gl_PointSize = clamp(px * uPx, 1., 72.); }",
        fragmentShader: "uniform float uFade; varying vec3 vC; varying float vK; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d, d) * 4.; if (r > 1.) discard; gl_FragColor = vec4(vC * (exp(-r * 3.2) - .04) * vK * uFade, 1.); }" });
    }
    /* parent: a group of the level; s: light-years to world units; o: { key, at [x, y, z] ly, edge ly, steps, stars, plan, young, turn } */
    add(parent, s, o) {
      const T = this.T, P = o.plan, hold = new T.Group(), body = new T.Object3D(), K = o.edge / 50000; if (o.at) hold.position.set(o.at[0] * s, o.at[2] * s, -o.at[1] * s); if (o.turn) hold.rotation.set(...o.turn); body.matrixAutoUpdate = false;
      body.matrix.makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0)).scale(new T.Vector3(1, 1, 1).multiplyScalar(U_LY * K * s)); hold.add(body); parent.add(hold);   // x east, y north of the plan, z up
      const tex = plan(T, this.r, o.key, { size: o.size, u: { uArms: P.arms, uPitch: P.pitch, uPhase: P.phase, uBar: P.bar, uBarA: P.barA, uSpur: P.spur ? 1 : 0, uSeed: P.seed, uEdge: 5.2 } });
      const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, defines: { STEPS: o.steps }, vertexShader: "out vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: MARCH,
        uniforms: { uPlan: { value: tex.texture }, uGrain: { value: grain.texture }, uEye: { value: new T.Vector3() }, uFade: { value: 1 }, uGain: { value: o.gain || 1 }, uBulge: { value: o.bulge || 1 }, uSpin: { value: 0 }, uYoung: { value: new T.Vector3(...(o.young || [0.50, 0.68, 1])) } } });
      const m = new T.Mesh(this.box, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; this.scene.add(m); this.list.push({ body, m, inv: new T.Matrix4() });
      const S = stars({ field: tex.field, seed: P.seed * 97 + 5, n: o.stars, arms: P.arms, pitch: P.pitch, bar: P.bar * U_LY, spur: P.spur, edge: o.edge, theta: (i, R) => P.phase + i * 2 * Math.PI / P.arms + Math.log(R / K / 32600) / P.pitch }), pos = new Float32Array(S.n * 3); for (let i = 0; i < S.n; i++) { pos[i * 3] = S.pos[i * 3] * s; pos[i * 3 + 1] = S.pos[i * 3 + 2] * s * (o.edge < 50000 ? K : 1); pos[i * 3 + 2] = -S.pos[i * 3 + 1] * s; S.rad[i] *= s; }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aColor", new T.BufferAttribute(S.col, 3)); g.setAttribute("aSize", new T.BufferAttribute(S.size, 1)); g.setAttribute("aRad", new T.BufferAttribute(S.rad, 1)); g.setAttribute("aEdge", new T.BufferAttribute(new Float32Array(S.n).fill(o.edge * s), 1));   // a galaxy that is small on screen is drawn by its glow alone
      const pts = new T.Points(g, this.starMat); pts.frustumCulled = false; hold.add(pts); if (!this.mesh.parent) parent.add(this.mesh); return S.n;
    }
    frame(fade, px, proj, near) { this.fade = fade; const u = this.starMat.uniforms; u.uFade.value = fade; u.uPx.value = px; u.uProj.value = proj; u.uNear.value = near; }
    draw(cam) {
      const r = this.r, s = r.getDrawingBufferSize(this.size), k = Math.min(this.o.scale, Math.sqrt(this.o.pixels / Math.max(1, s.x * s.y))), w = Math.max(2, Math.round(s.x * k)), h = Math.max(2, Math.round(s.y * k)); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
      for (const q of this.list) { q.m.matrixWorld.copy(q.body.matrixWorld); q.inv.copy(q.body.matrixWorld).invert(); q.m.material.uniforms.uEye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(q.inv); q.m.material.uniforms.uFade.value = this.fade; }
      const old = r.getRenderTarget(), auto = r.autoClear, c = r.getClearColor(this.c || (this.c = new this.T.Color())), a = r.getClearAlpha(); r.setClearColor(0x000000, 0); r.autoClear = false; r.setRenderTarget(this.rt); r.clear(true, false, false); r.render(this.scene, cam); r.setRenderTarget(old); r.setClearColor(c, a); r.autoClear = auto;
    }
    dispose() { if (this.gone) return; this.gone = true; this.rt.dispose(); this.box.dispose(); this.starMat.dispose(); for (const q of this.list) q.m.material.dispose(); }
  }
  global.SkyGalaxy = { Field, stars };
})(typeof window !== "undefined" ? window : globalThis);
