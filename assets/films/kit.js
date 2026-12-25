/* SKY-174: shared tools of the films: noise, colours, stars, glowing gas drawn as a volume, and the camera effects.
   Every scene is a function of the film's time, so the bar can be dragged to any moment. */
(function () {
  "use strict";
  const T = window.THREE, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = (a, b, x) => { const f = clamp((x - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };
  /* value between keys [[t, v], ...]; v is a number or a list of numbers */
  function key(K, t) {
    if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const a = K[i - 1], b = K[i], f = ease(a[0], b[0], t); return Array.isArray(a[1]) ? a[1].map((v, j) => mix(v, b[1][j], f)) : mix(a[1], b[1], f); }
    return K[K.length - 1][1];
  }
  const rng = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  /* colour of a hot body, linear light, brightest channel 1 (fit of the Planck curve by T. Helland) */
  function hot(K) {
    const t = clamp(K, 800, 40000) / 100; let r, g, b; if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; } else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
    return [r, g, b].map((x) => Math.pow(clamp(x, 0, 255) / 255, 2.2));
  }
  /* smooth noise that repeats, used on the processor (land of the first ages) and to fill the noise block */
  const PERM = (() => { const r = rng(7), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return new Uint8Array(p.concat(p)); })();
  const GR = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
  function noise(x, y, z, per) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10), m = per || 256, W = (a) => ((a % m) + m) % m & 255;
    const x0 = W(X), x1 = W(X + 1), y0 = W(Y), y1 = W(Y + 1), z0 = W(Z), z1 = W(Z + 1), at = (i, j, k, a, b, c) => { const g = GR[PERM[PERM[PERM[i] + j] + k] % 12]; return g[0] * a + g[1] * b + g[2] * c; };
    const l = (a, b, f) => a + (b - a) * f; return l(l(l(at(x0, y0, z0, fx, fy, fz), at(x1, y0, z0, fx - 1, fy, fz), u), l(at(x0, y1, z0, fx, fy - 1, fz), at(x1, y1, z0, fx - 1, fy - 1, fz), u), v), l(l(at(x0, y0, z1, fx, fy, fz - 1), at(x1, y0, z1, fx - 1, fy, fz - 1), u), l(at(x0, y1, z1, fx, fy - 1, fz - 1), at(x1, y1, z1, fx - 1, fy - 1, fz - 1), u), v), w);
  }
  let block = null;
  function noiseBlock() {
    if (block) return block; const n = 64, d = new Uint8Array(n * n * n * 4); let i = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
      const a = noise(x / 16, y / 16, z / 16, 4), b = noise(x / 8 + 0.5, y / 8, z / 8, 8), c = noise(x / 4, y / 4 + 0.5, z / 4, 16);
      d[i] = clamp(127.5 + 150 * (a + 0.5 * b + 0.25 * c), 0, 255); d[i + 1] = clamp(255 * (1 - Math.abs(a * 1.5 + b * 0.5) * 2.1), 0, 255); d[i + 2] = clamp(127.5 + 170 * (b + 0.5 * c), 0, 255); d[i + 3] = clamp(127.5 + 180 * c, 0, 255);
    }
    block = new T.Data3DTexture(d, n, n, n); block.format = T.RGBAFormat; block.minFilter = block.magFilter = T.LinearFilter; block.wrapS = block.wrapT = block.wrapR = T.RepeatWrapping; block.unpackAlignment = 1; block.needsUpdate = true; return block;
  }
  const HEAD = "precision highp float; precision highp sampler3D;\n", NOISE = `uniform sampler3D uN;
    float fbm(vec3 p){ return texture(uN, p).r * .60 + texture(uN, p * 2.13 + .31).r * .26 + texture(uN, p * 4.37 + .73).r * .14; }
    float ridge(vec3 p){ return texture(uN, p).g * .62 + texture(uN, p * 2.21 + .17).g * .25 + texture(uN, p * 4.6 + .41).g * .13; }
    float dith(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;
  const mat = (o) => new T.ShaderMaterial(Object.assign({ glslVersion: T.GLSL3, toneMapped: false }, o, { vertexShader: HEAD + o.vertexShader, fragmentShader: HEAD + o.fragmentShader }));
  const TRI = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); return g; }, FULL = "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";
  const full = (m) => { const q = new T.Mesh(TRI(), m); q.frustumCulled = false; return q; };

  /* a sky of far stars that follows the camera */
  function stars(n, seed) {
    const r = rng(seed || 3), p = new Float32Array(n * 3), c = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); p.set([q * Math.cos(a), z, q * Math.sin(a)], i * 3); const k = hot(2900 + 9000 * Math.pow(r(), 2.2)), b = 0.05 * Math.pow(r() + 0.012, -0.72); c.set([k[0], k[1], k[2], Math.min(b, 1.7)], i * 4); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aC", new T.BufferAttribute(c, 4));
    const m = mat({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: { uK: { value: 1 }, uPx: { value: 1 } },
      vertexShader: "in vec4 aC; uniform float uPx, uK; out vec3 c; void main(){ vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); q.z = q.w * .9999; gl_Position = q; float s = (1.1 + 1.5 * sqrt(aC.a)) * uPx; gl_PointSize = max(s, 1.5); c = aC.rgb * aC.a * uK * min(1., s * s / 2.25); }",
      fragmentShader: "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .1, d), 1.); }" });
    const s = new T.Points(g, m); s.frustumCulled = false; s.renderOrder = -10; return s;
  }

  /* gas: a cloud, a turning disc with jets, and the thrown-off shell of a dying star; all in one march through the volume */
  class Gas {
    constructor() {
      this.on = false; this.scale = 1; this.steps = 44; const v3 = () => ({ value: new T.Vector3() }), f = (x) => ({ value: x });
      this.u = { uN: { value: noiseBlock() }, uCam: v3(), uX: v3(), uY: v3(), uZ: v3(), uT: f(0), uCloud: f(0), uIn: f(0), uDisc: f(0), uHole: f(0.05), uJet: f(0), uShell: f(0), uShellR: f(1), uFog: f(0), uGap: f(0), uLight: v3(), uAmb: v3(), uTintA: { value: new T.Vector3(.10, .20, .24) }, uTintB: { value: new T.Vector3(.42, .20, .11) }, uStop: f(0), uSteps: { value: 44 } };
      this.mesh = full(mat({ depthTest: false, depthWrite: false, uniforms: this.u, vertexShader: FULL, fragmentShader: NOISE + `
        in vec2 v; out vec4 o; uniform vec3 uCam, uX, uY, uZ, uLight, uAmb, uTintA, uTintB; uniform float uT, uCloud, uIn, uDisc, uHole, uJet, uShell, uShellR, uFog, uGap, uStop; uniform int uSteps;
        mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
        /* the disc turns faster inside: two copies of the pattern take over from each other so that it never winds up */
        float swirl(vec3 p, float r){ float w = 1.1 * pow(r + .06, -1.5), a = fract(uT * .05), b = fract(uT * .05 + .5), s = 0.; vec3 q = p; q.xz = rot(w * (a - .5) * 1.9) * p.xz; s += fbm(vec3(q.xz * 1.3, q.y * 2.) + 3.1) * (1. - abs(a * 2. - 1.)); q = p; q.xz = rot(w * (b - .5) * 1.9) * p.xz; s += fbm(vec3(q.xz * 1.3, q.y * 2.) + 7.7) * (1. - abs(b * 2. - 1.)); return s; }
        /* rgb: light given off, a: how thick */
        vec4 gas(vec3 p){
          float r = length(p), R = length(p.xz); vec4 g = vec4(0.);
          if (uCloud > .001) { vec3 q = p; q.xz = rot(uIn * 2.6 * exp(-r * 1.6)) * q.xz; q *= 1. + uIn * .9 * exp(-r * 1.2); q.y *= 1. + uIn * .8;
            float n = fbm(q * .42 + vec3(0., uT * .004, 0.)), f = ridge(q * .37 + n * .5 + 5.), d = smoothstep(.47, .86, n * .66 + f * .30 + .13 * exp(-r * r * .5) - .05 * smoothstep(1.5, 3.2, r)); d *= smoothstep(3.5, 1.9, r); d *= mix(1., .10 + 1.5 * exp(-r * r * 1.1), uIn);
            float hueK = smoothstep(.38, .62, texture(uN, p * .19 + .4).r); g.a += d * 3.4 * uCloud; g.rgb += d * uCloud * mix(uTintA, uTintB, hueK) * (.55 + 1.5 * f) ; }
          if (uDisc > .001 && R < 2.6) { float h = .018 + .085 * R * sqrt(R + .05), e = exp(-p.y * p.y / (h * h)); if (e > .004) { float s = swirl(p, R), d = e * smoothstep(uHole, uHole * 1.8 + .04, R) * smoothstep(2.5, 1.2, R) * (.18 + 1.9 * smoothstep(.36, .72, s)) / (.35 + R); float gap = 1. - uGap * .93 * (exp(-pow((R - .62) / .045, 2.)) + exp(-pow((R - 1.05) / .07, 2.)) + .8 * exp(-pow((R - .36) / .025, 2.)) + .8 * exp(-pow((R - 1.6) / .07, 2.))); d *= clamp(gap, .04, 1.) * uDisc; g.a += d * 9.; g.rgb += d * vec3(1.6, .62, .2) * exp(-R * 5.) * 5.; } }
          if (uJet > .001 && R < .5) { float a = abs(p.y), w = .012 + .05 * a, k = exp(-R * R / (w * w)) * smoothstep(.02, .1, a) * smoothstep(2.7, .8, a), n = texture(uN, vec3(p.xz * 2.2, a * .9 - uT * .16)).r; g.rgb += k * uJet * mix(vec3(.55, .75, 1.6), vec3(1.5, .5, .5), smoothstep(.4, 1.8, a)) * (.35 + 2.6 * smoothstep(.48, .75, n)); }
          if (uShell > .001) { vec3 q = p / uShellR; float c = abs(q.y) / (length(q) + 1e-4), L = length(q) / (.72 + .42 * c * c), n = fbm(q * .55 + 2.), f = ridge(q * .8 + n * .7), in1 = smoothstep(.35, .72, L) * smoothstep(1.02, .78, L), rim = exp(-pow((L - .93 - (n - .5) * .5) / .085, 2.)), far = smoothstep(.9, 1.1, L) * smoothstep(1.9, 1.1, L) * smoothstep(.45, .8, f);
            g.rgb += uShell * (vec3(.03, .40, .46) * in1 * (.02 + 2.6 * pow(max(n - .28, 0.), 1.6) + .8 * f * f * f) + mix(vec3(1.3, .22, .10), vec3(.95, .55, .15), n) * rim * (.25 + 2.1 * f * f) + vec3(.55, .07, .09) * far * .5) * .8; g.a += uShell * (rim * .8 * f + .05 * in1); }
          if (uFog > .001) { float n = fbm(p * .5 + vec3(0., 0., uT * .05)), f = ridge(p * .6 + n + uT * .02); g.a += uFog * (.35 + .9 * n); g.rgb += uFog * uAmb * (.2 + 1.1 * n * n + 1.6 * f * f * f); }
          return g;
        }
        void main(){
          vec3 rd = normalize(uZ + uX * (v.x * 2. - 1.) + uY * (v.y * 2. - 1.)), ro = uCam; float R = 3.5; if (uShell > .001) R = max(uCloud > .001 ? 3.5 : 0., uShellR * 2.05);
          float b = dot(ro, rd), c = dot(ro, ro) - R * R, h = b * b - c; if (h < 0.) { o = vec4(0.); return; } h = sqrt(h); float t0 = max(0., -b - h), t1 = -b + h; if (t1 <= 0.) { o = vec4(0.); return; }
          if (uStop > 0.) { float cs = dot(ro, ro) - uStop * uStop, hs = b * b - cs; if (hs > 0.) { float ts = -b - sqrt(hs); if (ts > 0.) t1 = min(t1, ts); } }
          float mid = clamp(-b, t0, t1), dt = (t1 - t0) / float(uSteps), tr = 1.; vec3 L = vec3(0.); float j = dith(gl_FragCoord.xy);
          // steps are closer together near the middle, where the disc is thin
          for (int i = 0; i < uSteps; i++) {
            float x = (float(i) + j) / float(uSteps), y = x * 2. - 1., t, w; float k = uDisc > .001 ? .75 : .2, g = y * (1. - k + k * y * y), dg = (1. - k + 3. * k * y * y); t = g < 0. ? mid + g * (mid - t0) : mid + g * (t1 - mid); w = dg * 2. / float(uSteps) * (g < 0. ? mid - t0 : t1 - mid);
            if (w <= 0.) continue; vec3 p = ro + rd * t; vec4 q = gas(p); if (q.a + q.r + q.g + q.b < .0005) continue; float r2 = dot(p, p);
            vec3 lit = uLight / (r2 * 6. + .02) * exp(-min(q.a, 6.) * .28); float phase = .7 + .6 * pow(max(dot(rd, -normalize(p)), 0.), 6.); vec3 e = q.rgb + q.a * lit * vec3(1., .78, .58) * phase * .055 + q.a * uAmb * .02; float a = 1. - exp(-q.a * w); L += tr * (q.a > .001 ? e / q.a * a : e * w); tr *= 1. - a; if (tr < .01) break;
          }
          o = vec4(L, 1. - tr);
        }` })); this.scene = new T.Scene(); this.scene.add(this.mesh); this.c = new T.Camera(); this.lay = { uPic: { value: null } };
      this.over = new T.Scene(); this.over.add(full(mat({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: this.lay, vertexShader: FULL, fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic; void main(){ o = texture(uPic, v); }" })));
    }
    set(o) { for (const k in o) { const u = this.u[k]; if (Array.isArray(o[k])) u.value.set(...o[k]); else u.value = o[k]; } }
    draw(r, cam, rt, t) { const u = this.u, e = cam.matrixWorld.elements, f = Math.tan(cam.fov * Math.PI / 360); u.uCam.value.setFromMatrixPosition(cam.matrixWorld).divideScalar(this.scale); u.uX.value.set(e[0], e[1], e[2]).multiplyScalar(f * cam.aspect); u.uY.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uZ.value.set(-e[8], -e[9], -e[10]); u.uT.value = t; u.uSteps.value = this.steps; r.setRenderTarget(rt); r.render(this.scene, this.c); this.lay.uPic.value = rt.texture; }
  }

  /* the camera: light above white is kept, bright things bleed into five smaller pictures, then film-like tones */
  class Camera {
    constructor(canvas, low) {
      const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false, stencil: false }); r.autoClear = false; r.outputEncoding = T.LinearEncoding; r.setClearColor(0, 1); this.low = low; this.q = low ? 0.8 : 1; this.gasK = low ? 0.34 : 0.45; this.t = []; this.cam = new T.PerspectiveCamera(45, 1, 0.01, 1e4); this.flat = new T.Camera(); this.time = 0;
      const P = (fs, u) => { const s = new T.Scene(), m = mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: FULL, fragmentShader: "in vec2 v; out vec4 o;" + fs }); s.add(full(m)); return { s, u }; };
      this.down = P(`uniform sampler2D uPic; uniform vec2 uPx; uniform float uFirst; vec3 s(vec2 d){ vec3 c = min(texture(uPic, v + d * uPx).rgb, 40.); return uFirst > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .12) : c; } void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1., -1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1., 1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .0625; o = vec4(c, 1.); }`, { uPic: { value: null }, uPx: { value: new T.Vector2() }, uFirst: { value: 0 } });
      this.up = P(`uniform sampler2D uPic, uBig; uniform vec2 uPx; uniform float uW; void main(){ vec3 c = vec3(0.); for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) c += texture(uPic, v + vec2(i, j) * uPx).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); o = vec4(texture(uBig, v).rgb + c / 16. * uW, 1.); }`, { uPic: { value: null }, uBig: { value: null }, uPx: { value: new T.Vector2() }, uW: { value: 1 } });
      this.end = P(`uniform sampler2D uPic, uGlow; uniform float uExpo, uBloom, uFade, uTime, uWhite, uAsp; ${"float dith(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }"}
        vec3 tone(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        void main(){ vec3 c = texture(uPic, v).rgb + texture(uGlow, v).rgb * uBloom; c *= uExpo; vec2 q = (v - .5) * vec2(min(uAsp, 1.5), 1.); c *= 1. - .30 * smoothstep(.25, .95, length(q)); c *= .82; float mx = max(c.r, max(c.g, c.b)) + 1e-5; c = mix(tone(c), c / mx * tone(vec3(mx)).r, .62 * smoothstep(7., .8, mx)); c = pow(c, vec3(1. / 2.2)); c = mix(c, vec3(1., .985, .95), uWhite) * uFade; o = vec4(c + (dith(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .014, 1.); }`, { uPic: { value: null }, uGlow: { value: null }, uExpo: { value: 1 }, uBloom: { value: 0.1 }, uFade: { value: 1 }, uTime: { value: 0 }, uWhite: { value: 0 }, uAsp: { value: 1 } });
    }
    size(w, h, dpr) {
      this.w = w; this.h = h; this.dpr = dpr; const k = Math.min(dpr, this.low ? 1.6 : 1.5) * this.q, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); this.cam.aspect = w / h; if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.cam.aspect = w / h; this.cam.__h = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false); for (const t of this.t) t.dispose();
      const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false }, R = (a, b, x) => { const t = new T.WebGLRenderTarget(Math.max(2, Math.round(a)), Math.max(2, Math.round(b)), Object.assign({}, o, x)); this.t.push(t); return t; }; this.t = []; this.hdr = R(W, H, { depthBuffer: true, samples: this.low ? 2 : 4 }); this.gas = R(W * this.gasK, H * this.gasK); this.d = []; this.p = []; for (let i = 1; i <= 6; i++) { const s = 1 << i; this.d.push(R(W / s, H / s)); if (i < 6) this.p.push(R(W / s, H / s)); }
    }
    pass(p, to) { this.r.setRenderTarget(to || null); this.r.render(p.s, this.flat); }
    /* S: { back, gas, front, expo, bloom, fade, white } */
    draw(S, t) {
      const r = this.r, c = this.cam; c.updateProjectionMatrix(); c.updateMatrixWorld(); if (S.gas && S.gas.on) S.gas.draw(r, c, this.gas, t);
      r.setRenderTarget(this.hdr); r.clear(); r.render(S.back, c); if (S.gas && S.gas.on) r.render(S.gas.over, this.flat); if (S.front) r.render(S.front, c);
      let src = this.hdr; for (let i = 0; i < 6; i++) { const u = this.down.u; u.uPic.value = src.texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uFirst.value = i ? 0 : 1; this.pass(this.down, this.d[i]); src = this.d[i]; }
      for (let i = 4; i >= 0; i--) { const u = this.up.u; u.uPic.value = src.texture; u.uBig.value = this.d[i].texture; u.uPx.value.set(1 / src.width, 1 / src.height); u.uW.value = 1.15; this.pass(this.up, this.p[i]); src = this.p[i]; }
      const u = this.end.u; u.uPic.value = this.hdr.texture; u.uGlow.value = this.p[0].texture; u.uExpo.value = S.expo == null ? 1 : S.expo; u.uBloom.value = S.bloom == null ? 0.07 : S.bloom; u.uFade.value = S.fade == null ? 1 : S.fade; u.uWhite.value = S.white || 0; u.uTime.value = this.time += 0.137; u.uAsp.value = this.w / this.h; this.pass(this.end, null);
    }
  }

  /* a star seen close: boiling surface, darker edge, spots, and the thin glow around it */
  class Star {
    constructor() {
      this.g = new T.Group(); this.u = { uN: { value: noiseBlock() }, uT: { value: 0 }, uC: { value: new T.Vector3(1, .9, .8) }, uGain: { value: 3 }, uCell: { value: 1 }, uSpot: { value: 1 }, uK: { value: 1 }, uSoft: { value: 0 } };
      this.ball = new T.Mesh(new T.SphereGeometry(1, 96, 64), mat({ transparent: true, uniforms: this.u, vertexShader: "out vec3 p, n, e; void main(){ p = position; n = normalize(mat3(modelMatrix) * position); vec4 w = modelMatrix * vec4(position, 1.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: NOISE + `in vec3 p, n, e; out vec4 o; uniform vec3 uC; uniform float uT, uGain, uCell, uSpot, uSoft;
        void main(){ vec3 q = normalize(p); float m = clamp(dot(normalize(n), normalize(e)), 0., 1.); float w = fbm(q * .35 * uCell + uT * .004), g = fbm(q * 1.7 * uCell + w * .7 + vec3(0., uT * .012, 0.)), f = texture(uN, q * 5.1 * uCell + w + uT * .02).b, fil = ridge(q * .8 * uCell + w * 1.3 - uT * .003);
          float s = .62 + .75 * smoothstep(.3, .74, g) + .35 * (f - .5) + .42 * pow(fil, 5.); float sp = texture(uN, q * 1.9 + 9.3).r + .10 * (f - .5), belt = smoothstep(.10, .22, abs(q.y)) * smoothstep(.60, .45, abs(q.y)) * uSpot; s *= 1. - belt * (.5 * smoothstep(.755, .78, sp) + .42 * smoothstep(.785, .80, sp)); s += belt * .5 * smoothstep(.70, .75, sp) * (1. - smoothstep(.75, .77, sp)); float limb = .34 + .66 * pow(m, .55); vec3 c = uC * s * limb; c = mix(c, c * vec3(1.05, .72, .45), (1. - m) * .8); c *= uGain; o = vec4(c, mix(1., smoothstep(0., .45, m), uSoft)); }` }));
      this.glow = new T.Mesh(new T.PlaneGeometry(2, 2), mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: Object.assign({ uR: { value: 0.2 } }, this.u), vertexShader: "uniform float uR; out vec2 v; void main(){ v = position.xy / uR; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); float s = length(modelMatrix[0].xyz); c.xy += position.xy * s / uR; gl_Position = projectionMatrix * c; }", fragmentShader: NOISE + `in vec2 v; out vec4 o; uniform vec3 uC; uniform float uT, uK, uR, uCell; void main(){ float r = length(v); if (r < .93) discard; vec2 d = v / r; float n = fbm(vec3(d * .55, r * .12 - uT * .006)), a = pow(max(1. / r, 0.), 3.4) * (.35 + 1.7 * smoothstep(.36, .7, n)) + .9 * exp(-(r - 1.) * 16.); o = vec4(uC * a * uK * smoothstep(1. / uR, .55 / uR, r), 1.); }` })); this.glow.frustumCulled = false; this.g.add(this.ball, this.glow);
      /* seen from afar the ball is smaller than a pixel: this keeps a point of light */
      this.dot = new T.Mesh(new T.PlaneGeometry(2, 2), mat({ transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, uniforms: { uC: this.u.uC, uS: { value: 0.02 }, uB: { value: 0 } }, vertexShader: "uniform float uS; out vec2 v; void main(){ v = position.xy; vec4 c = viewMatrix * vec4(modelMatrix[3].xyz, 1.); c.xy += position.xy * uS * -c.z; gl_Position = projectionMatrix * c; }", fragmentShader: "in vec2 v; out vec4 o; uniform vec3 uC; uniform float uB; void main(){ float r = length(v); o = vec4(uC * uB * (exp(-r * r * 90.) * 6. + .10 * pow(max(1. - r, 0.), 3.) / (r + .05)), 1.); }" })); this.dot.frustumCulled = false; this.g.add(this.dot);
    }
    set(o) { const u = this.u; if (o.R != null) { this.ball.scale.setScalar(o.R); this.glow.scale.setScalar(o.R); } if (o.K) u.uC.value.set(...hot(o.K)); if (o.col) u.uC.value.set(...o.col); if (o.gain != null) u.uGain.value = o.gain; if (o.cell != null) u.uCell.value = o.cell; if (o.spot != null) u.uSpot.value = o.spot; if (o.glow != null) u.uK.value = o.glow; if (o.dot != null) this.dot.material.uniforms.uB.value = o.dot; if (o.dotS != null) this.dot.material.uniforms.uS.value = o.dotS; if (o.soft != null) u.uSoft.value = o.soft; if (o.t != null) u.uT.value = o.t; this.dot.visible = this.dot.material.uniforms.uB.value > 0.001; }
  }
  window.FilmKit = { clamp, mix, ease, key, rng, hot, noise, noiseBlock, NOISE, mat, full, FULL, stars, Gas, Camera, Star };
})();
