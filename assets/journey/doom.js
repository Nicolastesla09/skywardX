/* SKY-179: what happens to the world: the second Sun and its trail, the flash, the plume on the horizon, the ground and air
   waves, the falling beads and rocks, the fires, and the sea that comes up the gorge. Everything follows the story clock,
   so a jump in time shows the same picture. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRoute, W = window.JourneyWorld, U = W.U, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const IMP = W.IMPACT, ASIDE = new T.Vector3(-IMP.z, 0, IMP.x);
  const head = (uniforms, vert, frag, opts) => new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, uniforms), vertexShader: "uniform float uTime;\n" + vert, fragmentShader: "precision highp float;\n" + W.COMMON + frag + "", transparent: true, depthWrite: false }, opts));
  /* n small squares, each with four random numbers of its own */
  function quads(n, seed) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = R.hash(i, seed); g.setAttribute("aSeed", new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g;
  }
  const mesh = (scene, g, m, order) => { const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; q.visible = false; scene.add(q); return q; };

  /* the direction of the asteroid at story second t: from high on the right down to the horizon ahead on the left */
  const A0 = new T.Vector3(0.66, 0.37, -0.58).normalize(), A1 = new T.Vector3(IMP.x, -0.012, IMP.z).normalize(), TA = 37.5;
  const skyAt = (t, out) => { const k = clamp((t - TA) / (R.IMPACT - TA), 0, 1); return out.copy(A0).lerp(A1, k * (0.55 + 0.45 * k)).normalize(); };

  class Doom {
    constructor(scene, q) {
      const low = q.low;
      /* ---- the second Sun: a white-hot head and a smoking trail that stays in the sky ---- */
      this.headU = { uDir: { value: new T.Vector3() }, uK: { value: 0 } };
      this.head = mesh(scene, quads(1, 3), head(this.headU, `
        uniform vec3 uDir; uniform float uK; varying vec2 v;
        void main(){ v = position.xy; vec3 c = cameraPosition + uDir * 3400.0; vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * (150.0 + 260.0 * uK); gl_Position = projectionMatrix * mv; }`, `
        uniform float uK; varying vec2 v;
        void main(){ float r = length(v); float core = smoothstep(0.20, 0.08, r), glow = exp(-r * 5.0) * (1.0 - r); float ray = exp(-abs(v.y) * 60.0) * exp(-abs(v.x) * 3.0);
          vec3 c = vec3(7.0, 6.0, 4.6) * core + vec3(2.6, 1.35, 0.5) * glow * 1.6 + vec3(1.0, 0.7, 0.4) * ray * 0.5; gl_FragColor = vec4(c, clamp(core + glow * 1.4 + ray * 0.5, 0.0, 1.0));${W.END} }`), 24);
      const N = 48, tp = new Float32Array((N + 1) * 2 * 3), ta = new Float32Array((N + 1) * 2 * 2), ti = [];
      for (let i = 0; i <= N; i++) { for (let j = 0; j < 2; j++) { ta[(i * 2 + j) * 2] = i / N; ta[(i * 2 + j) * 2 + 1] = j * 2 - 1; } if (i < N) { const a = i * 2; ti.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const tg = new T.BufferGeometry(); tg.setAttribute("position", new T.BufferAttribute(tp, 3)); tg.setAttribute("aK", new T.BufferAttribute(ta, 2)); tg.setIndex(ti);
      this.trailU = { uNow: { value: 0 }, uFade: { value: 1 } };
      this.trail = mesh(scene, tg, head(this.trailU, `
        attribute vec2 aK; uniform float uNow; varying vec2 v; varying float vAge;
        void main(){ v = aK; vAge = uNow - aK.x; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p; }`, `
        uniform float uNow, uFade; varying vec2 v; varying float vAge;
        void main(){ if (vAge < 0.0) discard; float n = texture2D(uNoise, vec2(v.x * 5.0 - uTime * 0.02, v.y * 0.13 + 0.4)).g;
          float a = smoothstep(1.0, 0.15, abs(v.y) + (n - 0.5) * 1.2) * smoothstep(0.0, 0.15, v.x) * uFade;
          vec3 c = mix(vec3(5.0, 2.6, 0.8), mix(vec3(0.55, 0.40, 0.34), uHor, 0.4), smoothstep(0.0, 0.22, vAge));
          gl_FragColor = vec4(c, a * (0.95 - 0.35 * smoothstep(0.2, 0.8, vAge)));${W.END} }`, { side: T.DoubleSide }), 23);
      { const d = new T.Vector3(), e = new T.Vector3(), n = new T.Vector3(); for (let i = 0; i <= N; i++) { const k = i / N, t = TA + (R.IMPACT - TA) * k; skyAt(t, d); skyAt(t + 0.1, e); n.copy(e).sub(d).cross(d).normalize(); const w = 0.009 + 0.032 * (1 - k); for (let j = 0; j < 2; j++) { e.copy(d).addScaledVector(n, (j * 2 - 1) * w).multiplyScalar(3450); tp.set([e.x, e.y, e.z], (i * 2 + j) * 3); } } }

      /* ---- the fireball: blinding for a few seconds, before the soft white of the flash ---- */
      this.ballU = { uK: { value: 0 }, uAge: { value: 0 } };
      this.ball = mesh(scene, quads(1, 7), head(this.ballU, `
        uniform float uAge; uniform vec3 uImpact; varying vec2 v;
        void main(){ v = position.xy; vec3 c = cameraPosition * vec3(1.0, 0.0, 1.0) + uImpact * 3400.0 + vec3(0.0, 90.0 + 70.0 * min(uAge, 6.0), 0.0); vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * 2100.0; gl_Position = projectionMatrix * mv; }`, `
        uniform float uK, uAge; varying vec2 v;
        void main(){
          float r = length(v), size = 0.07 + 0.16 * smoothstep(0.0, 4.0, uAge);
          float boil = texture2D(uNoise, v * 1.6 + vec2(0.0, -uAge * 0.07)).g - 0.5;
          float core = smoothstep(size, size * 0.35, r + boil * size * 0.7), glow = exp(-r * 6.5) * (1.0 - r);
          float rays = exp(-abs(v.y) * 85.0) * exp(-abs(v.x) * 2.2) + 0.35 * exp(-abs(v.x + v.y * 0.4) * 110.0) * exp(-r * 4.0) + 0.35 * exp(-abs(v.x - v.y * 0.4) * 110.0) * exp(-r * 4.0);
          vec3 c = mix(vec3(9.0, 8.0, 6.0), vec3(5.0, 1.9, 0.35), smoothstep(2.0, 6.0, uAge)) * core + vec3(3.4, 2.0, 0.8) * glow + vec3(2.2, 1.6, 1.0) * rays;
          gl_FragColor = vec4(c, clamp((core + glow * 1.5 + rays * 0.8) * uK, 0.0, 1.0));${W.END} }`, { blending: T.AdditiveBlending }), 31);
      /* ---- ash coming down through the dark ---- */
      this.ashU = { uMuch: { value: 0 }, uShip: { value: new T.Vector3() } };
      this.ash = mesh(scene, quads(low ? 280 : 520, 37), head(this.ashU, `
        attribute vec4 aSeed; uniform float uMuch; uniform vec3 uShip; varying vec2 v; varying float vK;
        void main(){ v = position.xy; vec3 box = vec3(150.0, 90.0, 170.0);
          vec3 base = aSeed.xyz * box + vec3(sin(uTime * 0.7 + aSeed.w * 30.0) * 3.0, -uTime * (3.0 + 4.0 * aSeed.w), 0.0);
          vec3 o = vec3(uShip.x, uShip.y, uShip.z - 55.0) - box * 0.5, c = o + mod(base - o, box);
          vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * (0.10 + 0.22 * fract(aSeed.w * 7.0));
          vK = smoothstep(6.0, 16.0, -mv.z) * step(fract(aSeed.w * 13.0), uMuch); gl_Position = projectionMatrix * mv; }`, `
        varying vec2 v; varying float vK;
        void main(){ float a = smoothstep(1.0, 0.3, length(v)) * vK * 0.75; if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.17, 0.17, 0.19), a);${W.END} }`), 32);

      /* ---- the plume: a column of vapour and rock standing on the horizon. A density of soft round billows, stirred by
         noise, so that it has a lit side, a shadow side and no hard edge. It spreads into the dark ceiling of the sky ---- */
      this.plumeU = { uGrow: { value: 0 }, uAge: { value: 0 }, uFade: { value: 1 } };
      this.plume = mesh(scene, quads(1, 5), head(this.plumeU, `
        uniform float uGrow; uniform vec3 uImpact; varying vec2 v;
        void main(){ v = vec2(position.x * 1.5, position.y * 0.62 + 0.55); vec3 dir = uImpact, side = normalize(vec3(-dir.z, 0.0, dir.x));
          float H = 1050.0 + 950.0 * uGrow, Wd = 780.0 + 1100.0 * uGrow;
          vec3 p = cameraPosition * vec3(1.0, 0.0, 1.0) + dir * 4600.0 + side * v.x * Wd + vec3(0.0, -80.0 + v.y * H, 0.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
        uniform float uGrow, uAge, uFade; varying vec2 v;
        void main(){
          float t = uAge * 0.02;
          vec2 q = v * vec2(0.55, 0.75);
          vec2 warp = vec2(texture2D(uNoise, q * 0.9 + vec2(0.0, -t)).r, texture2D(uNoise, q * 0.9 + vec2(0.37, -t * 1.3)).r) - 0.5;
          vec2 fine = vec2(texture2D(uNoise, q * 3.1 + vec2(t, -t * 2.1)).g, texture2D(uNoise, q * 3.1 + vec2(0.51, -t * 1.6)).g) - 0.5;
          vec2 p = v + warp * 0.34 + fine * 0.05;
          float wide = smoothstep(0.1, 0.9, uGrow);
          float dens = 0.0; vec2 n = vec2(0.0);
          for (int i = 0; i < 16; i++) {
            float k = float(i); vec2 c; float r;
            if (i < 7) { float y = k / 7.0 * 0.66; c = vec2(sin(k * 2.3 + t * 3.0) * 0.04, y); r = 0.16 + 0.11 * (1.0 - y) * (1.0 - y) + (i == 0 ? 0.18 : 0.0); }
            else { float a = (k - 7.0) / 8.0; float x = (a - 0.5) * (1.1 + 0.9 * wide); c = vec2(x, 0.74 + 0.10 * cos(x * 2.6) + 0.04 * sin(k * 4.1 + t * 2.0) - 0.05 * wide); r = 0.20 + 0.07 * sin(k * 1.7) - 0.05 * abs(x); }
            vec2 d = (p - c) / r; float w = exp(-dot(d, d) * 1.6); dens += w; n += d * w;
          }
          n /= max(dens, 0.001);
          float a = smoothstep(0.05, 0.72, dens + warp.x * 0.3 + fine.y * 0.12);
          a *= smoothstep(-0.02, 0.10, v.y) * smoothstep(1.16, 0.98, v.y) * uFade;
          if (a < 0.01) discard;
          vec3 N = normalize(vec3(n * 0.95 + fine * 0.55 + warp * 0.8, 0.75));
          float lit = smoothstep(-0.45, 0.85, dot(N, normalize(vec3(0.75, 0.45, 0.45))));
          vec3 dark = mix(vec3(0.040, 0.022, 0.022), uHaze * 0.3, 0.3), bright = mix(vec3(0.42, 0.24, 0.14), uSunCol * 0.19, 0.4);
          vec3 c = mix(dark, bright, lit * (1.0 - 0.6 * uSmoke)) * (1.0 + 0.14 * fine.x);
          float fire = exp(-v.y * 3.6) * exp(-v.x * v.x * 14.0) * (1.0 - 0.85 * smoothstep(0.1, 0.8, uGrow));
          c += vec3(2.4, 0.75, 0.12) * fire * (0.8 + warp.y);
          c = mix(c, skyBase(uImpact), 0.07 + 0.82 * exp(-max(v.y, 0.0) * 11.0));
          c = mix(c, vec3(1.3, 1.2, 1.05), uFlash * 0.6);
          gl_FragColor = vec4(c, a * 0.96);${W.END}
        }`), 22);

      /* ---- the two walls of dust that sweep over the land ---- */
      const ringG = new T.CylinderGeometry(1, 1, 1, 96, 1, true); ringG.translate(0, 0.5, 0);
      this.rings = [0, 1].map((i) => { const u = { uR: { value: 1 }, uMid: { value: new T.Vector2() }, uHigh: { value: i ? 120 : 250 }, uAlpha: { value: i ? 0.8 : 0.9 }, uPale: { value: i ? 0 : 1 } };
        const m = mesh(scene, ringG, head(u, `
          uniform float uR, uHigh; uniform vec2 uMid; varying vec2 v; varying vec3 vW;
          void main(){ v = vec2(uv.x, position.y); vec3 p = vec3(uMid.x + position.x * uR, position.y * uHigh * (1.0 + 0.3 * sin(uv.x * 138.0) * sin(uv.x * 44.0 + 1.0)) - 3.0, uMid.y + position.z * uR); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
          uniform float uR, uAlpha, uPale; uniform vec2 uMid; varying vec2 v; varying vec3 vW;
          void main(){ float n = texture2D(uNoise, vec2(v.x * uR / 190.0, v.y * 0.4 - uTime * 0.12)).g; float near = smoothstep(30.0, 300.0, distance(vW, cameraPosition));
            float a = uAlpha * smoothstep(1.0, 0.1, v.y + (n - 0.5) * 0.9) * near * smoothstep(0.02, 0.45, abs(dot(normalize(vW.xz - uMid), normalize(vW.xz - cameraPosition.xz)))); vec3 dust = mix(vec3(0.16, 0.095, 0.050), vec3(0.62, 0.45, 0.28), smoothstep(0.0, 0.8, v.y + (n - 0.5))) * (uSunCol * 0.2 + uAmb + 0.2) * (0.6 + 0.8 * n); dust = mix(dust, (vec3(0.80, 0.76, 0.70) * (uSunCol * 0.22 + uAmb + 0.15)) * (0.8 + 0.4 * n), uPale); gl_FragColor = vec4(mix(dust, haze(dust, vW), 1.0 - 0.6 * uPale), a);${W.END} }`, { side: T.DoubleSide }), 26);
        return { m, u }; });

      /* ---- beads of melted rock falling back, each drawing a line of light ---- */
      this.beadU = { uMuch: { value: 0 }, uShip: { value: new T.Vector3() } };
      this.beads = mesh(scene, quads(low ? 260 : 520, 11), head(this.beadU, `
        attribute vec4 aSeed; uniform float uMuch; uniform vec3 uShip, uImpact; varying vec2 v; varying float vK;
        void main(){
          v = position.xy;
          vec3 box = vec3(460.0, 260.0, 800.0), dir = normalize(vec3(-uImpact.x * 0.55, -0.82, -uImpact.z * 0.55));
          float sp = 70.0 + 80.0 * aSeed.w;
          vec3 base = aSeed.xyz * box + dir * sp * uTime;
          vec3 rel = mod(base - vec3(uShip.x, 0.0, uShip.z - 250.0) + vec3(box.x * 0.5, 0.0, box.z * 0.5), box) - vec3(box.x * 0.5, 0.0, box.z * 0.5);
          vec3 c = vec3(uShip.x, 0.0, uShip.z - 250.0) + rel; c.y = mod(base.y, box.y) - 10.0;
          vK = step(fract(aSeed.w * 13.7), uMuch);
          float len = 7.0 + 17.0 * fract(aSeed.x * 7.0), wide = 0.22 + 0.34 * fract(aSeed.y * 9.0);
          vec4 a = viewMatrix * vec4(c, 1.0), b = viewMatrix * vec4(c - dir * len, 1.0);
          vec2 along = normalize(b.xy / max(-b.z, 1.0) - a.xy / max(-a.z, 1.0) + vec2(1e-5));
          vec4 p = mix(a, b, position.y * 0.5 + 0.5); p.xy += vec2(-along.y, along.x) * position.x * wide * (1.0 + 2.2 * smoothstep(-0.5, -1.0, position.y));
          vK *= smoothstep(25.0, 90.0, -a.z);
          gl_Position = vK > 0.01 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
        }`, `
        varying vec2 v; varying float vK;
        void main(){ float t = v.y * 0.5 + 0.5; float a = (1.0 - abs(v.x)) * (1.0 - t) * (1.0 - t) + smoothstep(1.0, 0.2, length(vec2(v.x, t * 14.0))); vec3 c = mix(vec3(5.0, 2.1, 0.45), vec3(1.5, 0.28, 0.03), smoothstep(0.0, 0.35, t)); gl_FragColor = vec4(c, a * vK);${W.END} }`, { blending: T.AdditiveBlending, side: T.DoubleSide }), 30);

      /* ---- fires with their smoke ---- */
      const spots = [];
      for (let i = 0, s = R.sOfT(70); s < R.sOfT(176); i++, s += 230 + 180 * R.hash(i, 41)) { const sg = i % 2 ? 1 : -1, H = R.wallHeight(s), u = sg * (H > 30 ? R.floorHalf(s) + 50 + 110 * R.hash(i, 42) * R.hash(i, 45) : 100 + 220 * R.hash(i, 43)), x = R.midX(s) + u; spots.push([x, Math.max(0, R.height(x, s)), -s, 0.7 + 0.8 * R.hash(i, 44)]); }
      const per = low ? 9 : 14, smokeG = quads(spots.length * per, 17), sa = new Float32Array(spots.length * per * 4), ord = new Float32Array(spots.length * per);
      spots.forEach((p, i) => { for (let j = 0; j < per; j++) { sa.set(p, (i * per + j) * 4); ord[i * per + j] = j / per; } });
      smokeG.setAttribute("aSpot", new T.InstancedBufferAttribute(sa, 4)); smokeG.setAttribute("aOrd", new T.InstancedBufferAttribute(ord, 1));
      this.smokeU = { uMuch: { value: 0 } };
      this.smoke = mesh(scene, smokeG, head(this.smokeU, `
        attribute vec4 aSeed, aSpot; attribute float aOrd; uniform float uMuch; varying vec2 v; varying float vAge, vSeed; varying vec3 vW;
        void main(){
          v = position.xy; float age = fract(aOrd + uTime * 0.035 + aSeed.x * 0.04); vAge = age; vSeed = aSeed.y;
          vec3 c = aSpot.xyz + vec3(age * age * 130.0 + (aSeed.z - 0.5) * 14.0, age * 260.0 * aSpot.w + 4.0, age * age * 50.0 + (aSeed.w - 0.5) * 14.0);
          float size = (9.0 + 70.0 * age) * aSpot.w * uMuch;
          vec4 mv = viewMatrix * vec4(c, 1.0); float turn = aSeed.y * 6.28 + uTime * 0.05; mv.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size; vW = c; gl_Position = projectionMatrix * mv;
        }`, `
        varying vec2 v; varying float vAge, vSeed; varying vec3 vW;
        void main(){ float n = texture2D(uNoise, v * 0.23 + vSeed * 3.0).r; float r = length(v) + (n - 0.5) * 0.9; float a = smoothstep(1.0, 0.45, r) * (1.0 - smoothstep(0.55, 1.0, vAge)) * 0.85 * smoothstep(20.0, 80.0, distance(vW, cameraPosition));
          if (a < 0.01) discard; vec3 c = mix(vec3(0.020, 0.014, 0.014), uHaze * 0.7, vAge * 0.6) * (0.7 + 0.8 * n);
          c += vec3(1.8, 0.45, 0.05) * pow(1.0 - vAge, 6.0) * (0.5 + n) + vec3(0.5, 0.12, 0.02) * max(-v.y, 0.0) * (1.0 - vAge);
          gl_FragColor = vec4(haze(c, vW), a);${W.END} }`), 27);
      const flameG = quads(spots.length * 6, 23), fa = new Float32Array(spots.length * 6 * 4); spots.forEach((p, i) => { for (let j = 0; j < 6; j++) fa.set(p, (i * 6 + j) * 4); }); flameG.setAttribute("aSpot", new T.InstancedBufferAttribute(fa, 4));
      this.flames = mesh(scene, flameG, head(this.smokeU, `
        attribute vec4 aSeed, aSpot; uniform float uMuch; varying vec2 v; varying float vSeed; varying vec3 vW;
        void main(){ v = position.xy; vSeed = aSeed.x; float size = (11.0 + 17.0 * aSeed.y) * aSpot.w * uMuch;
          vec3 c = aSpot.xyz + vec3((aSeed.z - 0.5) * 46.0, size * 0.7, (aSeed.w - 0.5) * 46.0);
          vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * vec2(size * 0.6, size * 1.2); vW = c; gl_Position = projectionMatrix * mv; }`, `
        varying vec2 v; varying float vSeed; varying vec3 vW;
        void main(){ float n = texture2D(uNoise, vec2(v.x * 0.5 + vSeed, v.y * 0.35 - uTime * 0.55)).g; float d = length(vec2(v.x * (1.2 + max(v.y, 0.0)), v.y * 0.85)) + (n - 0.5) * 1.3;
          float a = smoothstep(0.9, 0.25, d); if (a < 0.01) discard; vec3 c = mix(vec3(2.0, 0.30, 0.02), vec3(5.0, 2.4, 0.5), smoothstep(0.6, 0.0, d));
          float far = exp(-distance(vW, cameraPosition) / 2200.0); gl_FragColor = vec4(c * far, a);${W.END} }`, { blending: T.AdditiveBlending }), 28);

      /* ---- rocks shaken off the walls, outside the flying lane ---- */
      const rockG = W.stand("rock", 1); rockG.setAttribute("aInst", new T.InstancedBufferAttribute(new Float32Array(30 * 3).fill(1), 3));
      this.falls = null; this.rockN = 30; this.rockG = rockG;

      this.wave = new Wave(scene, low);
      this.m4 = new T.Matrix4(); this.v = new T.Vector3(); this.d = new T.Vector3(); this.qt = new T.Quaternion(); this.sc = new T.Vector3(); this.eu = new T.Euler(); this.out = { shake: 0, flash: 0, roar: 0, quake: 0 };
      this.scene = scene;
    }
    rocks(material) { const m = new T.InstancedMesh(this.rockG, material, this.rockN); m.frustumCulled = false; m.visible = false; this.scene.add(m); this.falls = m; }
    /* ring round a point far towards the impact, arriving where the ship is at second `when` */
    ring(i, t, when, speed, ringU) {
      const dt = t - when, rad = 2400 + dt * speed, on = dt > (i ? -3.4 : -7) && dt < 9, o = this.rings[i];
      const s = R.sOfT(when), mx = R.midX(s) + IMP.x * 2400, mz = -s + IMP.z * 2400;
      o.m.visible = on; ringU.value.set(mx, mz, on ? rad : -1); if (on) { o.u.uR.value = rad; o.u.uMid.value.set(mx, mz); }
    }
    update(t, time, ship, st, calm) {
      const o = this.out, flying = t > TA && t < R.IMPACT + 0.3;
      this.head.visible = flying; if (flying) { skyAt(t, this.headU.uDir.value); this.headU.uK.value = smooth(TA, R.IMPACT, t); }
      this.trail.visible = t > TA && t < 80; this.trailU.uNow.value = clamp((t - TA) / (R.IMPACT - TA), 0, 1) + Math.max(0, t - R.IMPACT) * 0.05; this.trailU.uFade.value = smooth(TA, TA + 1.5, t) * (1 - smooth(60, 80, t));
      /* one soft rise and fall of white; much weaker when the person asked for calm */
      const f = smooth(R.IMPACT - 0.15, R.IMPACT + 0.9, t) * (1 - smooth(R.IMPACT + 1.2, R.IMPACT + 5.5, t));
      U.uFlash.value = f * (calm ? 0.18 : 0.82); o.flash = U.uFlash.value;
      U.uBlast.value = smooth(R.IMPACT, R.IMPACT + 3, t) * (1.1 - 0.75 * smooth(70, 130, t)) * (1 - smooth(145, 160, t));
      /* by the time the clock says hours the column has collapsed into a layer over the whole sky */
      U.uCeil.value = 0.55 * smooth(72, 118, t) + 0.45 * smooth(118, 160, t); U.uClosed.value = smooth(150, 161, t);
      this.plume.visible = t > R.IMPACT + 0.2 && t < 160; this.plumeU.uFade.value = 1 - smooth(140, 159, t); if (this.plume.visible) { this.plumeU.uGrow.value = 0.45 * smooth(R.IMPACT, 55, t) + 0.55 * smooth(55, 150, t); this.plumeU.uAge.value = t - R.IMPACT + time * 0.15; }
      this.ring(0, t, R.SHOCK - 0.6, 330, U.uShock); this.ring(1, t, R.BLAST, 520, U.uAir);
      /* the fireball and the light it throws; a second, hard sunrise from the wrong side */
      const ball = smooth(R.IMPACT - 0.1, R.IMPACT + 0.15, t) * (1 - smooth(R.IMPACT + 2.5, R.IMPACT + 7.5, t));
      this.ball.visible = ball > 0.01; this.ballU.uK.value = ball * (calm ? 0.35 : 1); this.ballU.uAge.value = Math.max(0, t - R.IMPACT);
      U.uBlastL.value.setRGB(7, 4.2, 1.9).multiplyScalar(ball * (calm ? 0.3 : 1));
      /* ash */
      const ash = smooth(156, 168, t); this.ash.visible = ash > 0.01; this.ashU.uMuch.value = ash; this.ashU.uShip.value.set(ship.x, ship.y, ship.z);
      U.uWet.value = smooth(150, 158, t);
      /* beads */
      const much = smooth(74, 92, t) * (1 - 0.75 * smooth(118, 140, t)) * (1 - smooth(155, 168, t));
      this.beads.visible = much > 0.01; this.beadU.uMuch.value = much; this.beadU.uShip.value.set(ship.x, ship.y, ship.z);
      /* fires */
      const fire = smooth(82, 104, t) * (1 - 0.58 * smooth(155, 164, t));
      this.smoke.visible = this.flames.visible = fire > 0.01; this.smokeU.uMuch.value = fire;
      /* light thrown by all of it; it breathes slowly, never flickers */
      const glow = much * 0.5 + fire * 0.35;
      U.uGlow.value.setRGB(0.55, 0.16, 0.03).multiplyScalar(glow * (1 + (calm ? 0 : 0.12 * Math.sin(time * 1.7) * Math.sin(time * 0.9))) * (1 - 0.55 * smooth(130, 160, t)));
      /* falling rocks */
      const m = this.falls, rocks = t > R.SHOCK && t < 100;
      if (m) {
        m.visible = rocks;
        if (rocks) {
          for (let i = 0; i < this.rockN; i++) {
            const span = 34, k = Math.floor((ship.s - 60) / span) + i, h = R.hash(k, 61), h2 = R.hash(k, 62), s = k * span, H = R.wallHeight(s), sg = k % 2 ? 1 : -1;
            const fall = (time * (0.22 + 0.2 * h) + h2) % 1, size = H > 25 ? 1.2 + 4.5 * h * h : 0;
            const u = sg * (R.floorHalf(s) + 12 - 14 * fall), y = H * 0.95 * (1 - fall * fall);
            this.v.set(R.midX(s) + u, y, -s); this.eu.set(time * 2 * h, time * 3 * h2, i); this.qt.setFromEuler(this.eu); this.sc.setScalar(size); this.m4.compose(this.v, this.qt, this.sc); m.setMatrixAt(i, this.m4);
          }
          m.instanceMatrix.needsUpdate = true;
        }
      }
      this.wave.update(st, time, ship);
      /* what the ship feels */
      const quake = smooth(R.SHOCK - 1.5, R.SHOCK, t) * (1 - smooth(R.SHOCK + 3, 74, t)), air = Math.exp(-((t - R.BLAST) * (t - R.BLAST)) / 0.8) + Math.exp(-((t - R.SHOCK + 0.6) * (t - R.SHOCK + 0.6)) / 0.35);
      o.quake = quake; o.roar = st.wave === null ? 0 : clamp(1 - (st.gap - 45) / 750, 0.08, 1);
      o.shake = calm ? 0 : clamp(quake * 0.45 + air * 0.8 + o.roar * o.roar * 0.4, 0, 1);
      return o;
    }
  }

  /* ---------------- the wave ---------------- */
  /* its shape along the flow: metres ahead of the wave's place, and height. Face, curling lip, top, long back */
  const SHAPE = [[26, -2], [13, 7], [5, 24], [0, 48], [1, 72], [8, 92], [20, 101], [33, 99], [39, 88], [42, 97], [36, 111], [20, 120], [-6, 118], [-45, 100], [-105, 55], [-190, -2]];
  class Wave {
    constructor(scene, low) {
      const nu = low ? 56 : 84, curve = new T.CatmullRomCurve3(SHAPE.map(([a, h]) => new T.Vector3(a, h, 0))), nq = low ? 34 : 52, pts = curve.getSpacedPoints(nq);
      const pos = new Float32Array((nu + 1) * (nq + 1) * 3), ix = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nq; j++) pos.set([i / nu * 2 - 1, pts[j].x, pts[j].y], (i * (nq + 1) + j) * 3);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nq; j++) { const a = i * (nq + 1) + j, b = a + nq + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(ix);
      const u = this.u = { uS: { value: 0 }, uHalf: { value: 80 }, uMidA: { value: new T.Vector3() } };
      this.body = mesh(scene, g, head(u, `
        uniform float uS, uHalf; uniform vec3 uMidA; uniform sampler2D uNoise; varying vec3 vW, vN; varying vec2 v; varying float vA;
        vec3 at(float un, float a, float h){
          float x = un * (uHalf + 72.0);
          float n = texture2D(uNoise, vec2(un * 0.9 + 0.13, uTime * 0.035)).r - 0.5, n2 = texture2D(uNoise, vec2(un * 3.1, h * 0.012 - uTime * 0.11)).g - 0.5;
          float up = clamp(h / 100.0, 0.0, 1.3);
          a += n * 34.0 * up + n2 * 11.0 - un * un * 26.0 * up;
          h *= 1.0 + n * 0.22 + n2 * 0.09;
          return vec3(x, h, -(uS + a));
        }
        void main(){
          float un = position.x, a = position.y, h = position.z; vA = a;
          vec3 p = at(un, a, h), du = at(un + 0.015, a, h) - p, dq = at(un, a - 2.0, h + 1.0) - p;
          /* the middle of the gorge: straight line through two samples */
          float mx = uMidA.x + uMidA.y * a;
          p.x += mx; vW = p; v = vec2(un * (uHalf + 72.0), h); vN = normalize(cross(du, dq));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`, `
        varying vec3 vW, vN; varying vec2 v; varying float vA;
        void main(){
          vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
          vec2 flow = vec2(v.x / 70.0, v.y / 55.0 - uTime * 0.16);
          float n = texture2D(uNoise, flow).r, f = texture2D(uNoise, flow * 3.3 + vec2(0.3, -uTime * 0.1)).g, s = texture2D(uNoise, vec2(v.x / 19.0, v.y / 150.0 - uTime * 0.09)).g;
          N = normalize(N + vec3(n - 0.5, f - 0.5, s - 0.5) * 0.9);
          float fres = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
          vec3 r = reflect(-V, N); r.y = abs(r.y);
          vec3 light = uSunCol * 0.45 + uAmb * 1.6 + uGlow * 0.8;
          vec3 body = mix(vec3(0.080, 0.050, 0.028), vec3(0.23, 0.155, 0.080), n) * light * 1.2;
          body *= 0.75 + 0.5 * texture2D(uNoise, vec2(v.x / 33.0, v.y / 120.0 - uTime * 0.13)).r;
          body = mix(body, vec3(0.055, 0.075, 0.048) * light * 1.8, smoothstep(55.0, 100.0, v.y) * 0.4);
          vec3 c = mix(body, skyBase(r), fres * 0.7);
          float foam = smoothstep(86.0, 118.0, v.y + (f - 0.5) * 60.0 + (s - 0.5) * 30.0) * 0.85 + smoothstep(16.0, 0.0, v.y + (f - 0.5) * 24.0) * 0.8 + smoothstep(0.66, 0.95, s) * smoothstep(0.35, 0.75, f) * 0.4;
          c = mix(c, (uSunCol * 0.24 + uAmb * 1.4 + uGlow * 0.6) * vec3(1.05, 0.93, 0.76) * (0.35 + 0.75 * f), clamp(foam, 0.0, 1.0) * 0.78);
          gl_FragColor = vec4(haze(c, vW), 1.0);${W.END}
        }`, { transparent: false, depthWrite: true, side: T.DoubleSide }), 0);
      /* spray thrown off the lip and boiling at the foot */
      const n = low ? 190 : 380;
      this.spray = mesh(scene, quads(n, 29), head(u, `
        attribute vec4 aSeed; uniform float uS, uHalf; uniform vec3 uMidA; varying vec2 v; varying float vAge, vSeed; varying vec3 vW;
        void main(){
          v = position.xy; vSeed = aSeed.z; float age = fract(uTime * (0.45 + 0.5 * aSeed.w) + aSeed.y); vAge = age;
          bool lip = aSeed.z < 0.5, mist = aSeed.z > 0.82; vSeed = mist ? -aSeed.x : aSeed.z; float x = (aSeed.x * 2.0 - 1.0) * (uHalf + (mist ? -4.0 : 26.0));
          float a = (lip ? 36.0 : 26.0) + age * (lip ? 30.0 : 24.0) - (x * x) / ((uHalf + 34.0) * (uHalf + 34.0)) * 26.0;
          float h = lip ? 100.0 + 26.0 * age - 42.0 * age * age + aSeed.w * 14.0 : 2.0 + 22.0 * age * (1.0 - age * 0.5);
          if (mist) { a = 34.0 + age * 62.0; h = 4.0 + aSeed.w * 34.0 * (1.0 - 0.5 * age); }
          vec3 c = vec3(uMidA.x + uMidA.y * a + x, h, -(uS + a));
          float size = mist ? 9.0 + 16.0 * age : (lip ? 3.0 + 13.0 * age : 4.0 + 15.0 * age);
          vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * size; vW = c; gl_Position = projectionMatrix * mv;
        }`, `
        varying vec2 v; varying float vAge, vSeed; varying vec3 vW;
        void main(){ float n = texture2D(uNoise, v * 0.3 + vSeed * 7.0).g; float a = smoothstep(1.0, 0.2, length(v) + (n - 0.5)) * (1.0 - vAge) * (vSeed < 0.0 ? 0.28 : 0.6) * smoothstep(4.0, 30.0, distance(vW, cameraPosition));
          if (a < 0.01) discard; gl_FragColor = vec4(haze((uSunCol * 0.26 + uAmb * 1.5 + uGlow * 0.7) * vec3(1.05, 0.93, 0.78) * (0.7 + 0.5 * n), vW), a);${W.END} }`), 29);
      /* broken trunks tumbling in the face */
      const trunk = new T.CylinderGeometry(1.1, 1.6, 22, 7); this.logs = new T.InstancedMesh(trunk, W.material("varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }", "varying vec3 vN, vW; void main(){ vec3 N = normalize(vN); float n = texture2D(uNoise, vW.xy / 7.0).g; vec3 c = vec3(0.085, 0.045, 0.022) * (0.6 + 0.9 * n) * (uSunCol * max(dot(N, uSunDir), 0.15) + uAmb * 2.0 + uGlow); gl_FragColor = vec4(haze(c, vW), 1.0);" + W.END + "}"), 18); this.logs.frustumCulled = false; this.logs.visible = false; scene.add(this.logs);
      this.m4 = new T.Matrix4(); this.v = new T.Vector3(); this.one = new T.Vector3(1, 1, 1); this.qt = new T.Quaternion(); this.eu = new T.Euler();
    }
    update(st, time) {
      const on = st.wave !== null && st.gap < 1500; this.body.visible = this.spray.visible = this.logs.visible = on; if (!on) return;
      const s = st.wave, half = R.floorHalf(s), m0 = R.midX(s), slope = (R.midX(s + 40) - m0) / 40;
      this.u.uS.value = s; this.u.uHalf.value = half; this.u.uMidA.value.set(m0, slope, 0);
      for (let i = 0; i < 18; i++) {
        const h = R.hash(i, 71), h2 = R.hash(i, 72), k = (time * (0.12 + 0.1 * h) + h2) % 1, a = 30 - 24 * Math.sin(k * 3.14) + 4, y = 4 + 80 * Math.sin(k * 3.14) * h;
        this.v.set(m0 + slope * a + (h2 * 2 - 1) * half, y, -(s + a)); this.eu.set(time * (1 + h) + i, i * 2.1, time * (0.6 + h2) + i); this.qt.setFromEuler(this.eu); this.m4.compose(this.v, this.qt, this.one); this.logs.setMatrixAt(i, this.m4);
      }
      this.logs.instanceMatrix.needsUpdate = true;
    }
  }

  /* ---------------- SKY-180: what falls in Challenge ---------------- */
  /* rocks with a hot face underneath, burning lumps, their tails, and a mark on the ground where each one will cross */
  class Hazards {
    constructor(scene) {
      const N = this.N = 24, rock = W.lumpy(1, 2, 0.38, 9);
      const solid = (hot) => { const m = new T.InstancedMesh(rock, head({ uHot: { value: hot } }, `
          varying vec3 vN, vP, vL; void main(){ vL = position; mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, `
          uniform float uHot; varying vec3 vN, vP, vL;
          void main(){ vec3 N = normalize(vN); float n = texture2D(uNoise, vL.xy * 0.9 + vL.z * 0.7).g, v = texture2D(uNoise, vL.zy * 0.55 - vL.x * 0.4).b;
            vec3 col = vec3(0.075, 0.050, 0.038) * (0.6 + 0.9 * n) * (uSunCol * max(dot(N, uSunDir), 0.0) * 0.9 + uAmb * 1.5 + uGlow * 1.4 + 0.12);
            float under = clamp(-N.y * 0.8 + 0.35, 0.0, 1.0), seam = smoothstep(mix(0.66, 0.52, uHot), mix(0.95, 0.80, uHot), v + (n - 0.5) * 0.5);
            col *= 1.0 - 0.5 * uHot;
            col += vec3(1.7, 0.22, 0.012) * (seam * (0.9 - 0.15 * uHot) + under * under * (0.7 - 0.35 * uHot) * (0.3 + n));
            gl_FragColor = vec4(haze(col, vP), 1.0);${W.END} }`, { transparent: false, depthWrite: true }), N); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
      this.rock = solid(0); this.ember = solid(1);
      const inst = (n) => { const g = quads(n, 51), a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); b.setUsage(T.DynamicDrawUsage); g.setAttribute("aAt", a); g.setAttribute("aWay", b); g.instanceCount = 0; return { g, a, b }; };
      this.tail = inst(N); this.mark = inst(N * 2); this.beam = inst(N);
      this.tail.m = mesh(scene, this.tail.g, head({}, `
        attribute vec4 aAt, aWay; varying vec2 v; varying float vHot;
        void main(){ v = vec2(position.x, position.y * 0.5 + 0.5); vHot = aWay.w; vec4 a = viewMatrix * vec4(aAt.xyz, 1.0), b = viewMatrix * vec4(aAt.xyz + aWay.xyz * aAt.w * (4.0 + 3.0 * aWay.w), 1.0); vec2 along = normalize(b.xy - a.xy + vec2(1e-4)); vec4 p = mix(a, b, v.y); p.xy += vec2(-along.y, along.x) * position.x * aAt.w * (1.0 - 0.45 * v.y); gl_Position = projectionMatrix * p; }`, `
        varying vec2 v; varying float vHot;
        void main(){ float n = texture2D(uNoise, vec2(v.x * 0.7, v.y * 0.9 - uTime * 1.7)).g; float a = smoothstep(1.0, 0.2, abs(v.x) + (n - 0.5) * 1.1) * (1.0 - v.y) * (1.0 - v.y) * smoothstep(0.0, 0.12, v.y);
          if (a < 0.01) discard; vec3 c = mix(vec3(0.40, 0.27, 0.19) * (uAmb + uSunCol * 0.3 + 0.2), mix(vec3(3.0, 0.5, 0.04), vec3(6.0, 2.8, 0.6), 1.0 - v.y), vHot);
          gl_FragColor = vec4(c, a * (0.55 + 0.4 * vHot));${W.END} }`, { side: T.DoubleSide }), 30);
      /* a shadow that sharpens on the ground, ringed in light that closes on it */
      this.mark.m = mesh(scene, this.mark.g, head({}, `
        attribute vec4 aAt, aWay; varying vec2 v; varying float vK;
        varying float vUp;
        void main(){ v = position.xy; vK = aWay.w; vUp = aWay.x; vec3 p = aAt.xyz + mix(vec3(position.x, 0.0, position.y), vec3(position.x, position.y, 0.0), aWay.x) * aAt.w * 2.4; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
        varying vec2 v; varying float vK; varying float vUp;
        void main(){ float r = length(v) * 2.4; float shade = smoothstep(1.1, 0.5, r) * (0.35 + 0.45 * (1.0 - vK)) * (1.0 - vUp);
          float ring = smoothstep(0.34, 0.08, abs(r - 1.0 - vK * 1.25)) + 0.7 * smoothstep(0.26, 0.05, abs(r - 1.0));
          ring *= 1.0 - vUp * (0.25 + 0.55 * smoothstep(0.1, 0.5, abs(sin(atan(v.y, v.x) * 4.0))));   // the standing one is broken into arcs
          float a = clamp(max(shade, ring), 0.0, 1.0); if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.02, 0.004, 0.0), vec3(3.0, 0.40, 0.02), clamp(ring, 0.0, 1.0)), a);${W.END} }`, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: T.DoubleSide }), 21);
      /* a faint shaft from the mark up to where it will cross the ship's height */
      this.beam.m = mesh(scene, this.beam.g, head({}, `
        attribute vec4 aAt, aWay; varying vec2 v; varying float vK;
        void main(){ v = vec2(position.x, position.y * 0.5 + 0.5); vK = aWay.w; vec3 p = aAt.xyz + vec3(0.0, aWay.y * v.y, 0.0); vec3 side = normalize(vec3(p.z - cameraPosition.z, 0.0, cameraPosition.x - p.x)); p += side * position.x * aAt.w * 0.55; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
        varying vec2 v; varying float vK;
        void main(){ float a = (1.0 - abs(v.x)) * (0.22 + 0.45 * (1.0 - vK)) * smoothstep(1.0, 0.8, v.y) * (0.75 + 0.25 * sin(v.y * 40.0 + uTime * 6.0)); gl_FragColor = vec4(3.2, 0.9, 0.08, a);${W.END} }`, { side: T.DoubleSide }), 29);
      this.m4 = new T.Matrix4(); this.p = new T.Vector3(); this.q = new T.Quaternion(); this.s = new T.Vector3(); this.e = new T.Euler(); this.d = new T.Vector3();
    }
    update(list, time) {
      let nr = 0, ne = 0, n = 0, nm = 0;
      for (let i = 0; i < list.length && n < this.N; i++, n++) {
        const h = list[i], x = R.midX(h.s) + h.u, ember = h.kind === "ember", spin = R.hash(n, 3) + h.r;
        this.p.set(x, h.y, -h.s); this.e.set(time * 1.3 + spin, time * 0.9 + spin * 2, spin); this.q.setFromEuler(this.e); this.s.setScalar(h.r); this.m4.compose(this.p, this.q, this.s);
        if (ember) this.ember.setMatrixAt(ne++, this.m4); else this.rock.setMatrixAt(nr++, this.m4);
        /* the tail points back the way it came */
        this.d.set(ember ? Math.sign(h.u - h.hitU || 1) * 0.6 : 0, 1, -0.12).normalize();
        this.tail.a.array.set([x, h.y, -h.s, h.r], n * 4); this.tail.b.array.set([this.d.x, this.d.y, this.d.z, ember ? 1 : 0], n * 4);
        const gx = R.midX(h.s) + h.hitU, floor = R.surface(gx, h.s) + 0.7, k = clamp(h.k, 0, 1);
        this.mark.a.array.set([gx, floor, -h.s, h.r * 1.3], nm * 4); this.mark.b.array.set([0, 0, 0, k], nm * 4); nm++;
        if (h.k > 0.02) { this.mark.a.array.set([gx, h.hitY, -h.s, h.r / 1.4], nm * 4); this.mark.b.array.set([1, 0, 0, k], nm * 4); nm++; }
        this.beam.a.array.set([gx, floor, -h.s, h.r], n * 4); this.beam.b.array.set([0, h.k > -0.05 ? Math.max(0, h.hitY + h.r - floor) : 0, 0, k], n * 4);
      }
      this.rock.count = nr; this.ember.count = ne; this.rock.visible = nr > 0; this.ember.visible = ne > 0; this.rock.instanceMatrix.needsUpdate = this.ember.instanceMatrix.needsUpdate = true;
      for (const set of [this.tail, this.mark, this.beam]) { set.g.instanceCount = set === this.mark ? nm : n; set.m.visible = n > 0; set.a.needsUpdate = set.b.needsUpdate = true; }
    }
  }

  window.JourneyDoom = { Doom, Hazards, skyAt };
})();
