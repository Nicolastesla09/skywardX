/* SKY-174: a planet through its ages: molten, under water, frozen, green. Land comes from height maps (the PALEOMAP reconstructions of
   Scotese & Wright 2018 from 540 million years ago on); before that no map exists and the land is made up. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, W = 1440, H = 720, cache = {}, half = T.DataUtils.toHalfFloat;
  const tex = (d, w, h) => { const t = new T.DataTexture(d, w, h, T.RedFormat, T.HalfFloatType); t.wrapS = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 2; t.needsUpdate = true; return t; };
  /* heights in kilometres; age in million years: 0, 50, 66, 100, 150, 250, 300, 540 */
  function land(age) {
    return cache[age] || (cache[age] = fetch("./assets/explore/data/earth" + age + "_h.bin").then(async (r) => { if (!r.ok) throw Error("earth" + age + " " + r.status); const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()), n = b.length / 2, o = new Uint16Array(n); let p = 0; for (let i = 0; i < n; i++) { p = ((b[i] | (b[n + i] << 8)) + (i % W ? p : 0)) << 16 >> 16; o[i] = half(p / 1000); } return tex(o, W, H); }));
  }
  /* made-up land: kind 0 = a few volcanic islands, 1 = one great continent */
  function made(kind) {
    const id = "m" + kind; if (cache[id]) return cache[id]; const w = 512, h = 256, o = new Uint16Array(w * h), n = K.noise; let i = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const la = (0.5 - (y + 0.5) / h) * Math.PI, lo = ((x + 0.5) / w - 0.5) * 2 * Math.PI, c = Math.cos(la), X = c * Math.sin(lo), Y = Math.sin(la), Z = c * Math.cos(lo), f = 1.3 + kind * 0.4, s = 20 + kind * 31; let v = 0, a = 1, q = f; for (let k = 0; k < 6; k++) { v += a * n(X * q + s, Y * q + s, Z * q + s); a *= 0.52; q *= 2.05; }
      const big = kind ? Math.exp(-((X - 0.35) ** 2 + (Y + 0.1) ** 2 + (Z - 0.92) ** 2) * 1.5) * 1.5 - 0.62 : -0.42; v = v * (kind ? 1.1 : 1.0) + big; o[i++] = half(v > 0 ? v * 2.6 : Math.max(-5.5, v * 9)); }
    return (cache[id] = Promise.resolve(tex(o, w, h)));
  }
  const pic = (url) => cache[url] || (cache[url] = new Promise((ok, no) => new T.TextureLoader().load(url, (t) => { t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearFilter; t.generateMipmaps = false; ok(t); }, undefined, no)));
  const VS = "out vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }";
  class Globe {
    /* o.moon: bare rock drawn from the Moon's own picture */
    constructor(o) {
      const v = (x) => ({ value: x }), V = (...a) => ({ value: new T.Vector3(...a) }), one = tex(new Uint16Array(4), 2, 2), dark = new T.DataTexture(new Uint8Array(16), 2, 2); dark.needsUpdate = true; this.g = new T.Group(); this.spin = new T.Group(); this.g.add(this.spin); this.sun = new T.Vector3(1, 0.2, 0.6); this.m = new T.Matrix4();
      const u = this.u = { uN: v(K.noiseBlock()), uA: v(one), uB: v(one), uMix: v(0), uSea: v(0), uSun: V(1, 0, 0), uEye: V(0, 0, 5), uSunC: V(1, .96, .9), uSunK: v(3.0), uT: v(0), uLava: v(0), uBase: V(.10, .085, .08), uHeat: { value: new T.Vector2(27, 45) }, uVeg: v(1), uWater: V(.008, .034, .085), uShoal: V(.03, .20, .22), uCloud: v(.5), uCloudC: V(1, 1, 1), uDry: v(0), uNight: v(dark), uCity: v(0), uDay: v(dark), uReal: v(0), uAir: V(.26, .50, 1.), uAirK: v(1), uHaze: v(0), uHit: { value: new T.Vector4(0, 1, 0, 0) }, uRing: v(0), uRock: v(o && o.moon ? 1 : 0), uMoon: v(dark), uAmb: v(.010) };
      this.ball = new T.Mesh(new T.SphereGeometry(1, 128, 80), K.mat({ uniforms: u, vertexShader: VS, fragmentShader: K.NOISE + `in vec3 p; out vec4 o; uniform sampler2D uA, uB, uNight, uDay, uMoon; uniform vec4 uHit; uniform vec2 uHeat; uniform vec3 uSun, uEye, uSunC, uBase, uWater, uShoal, uCloudC, uAir; uniform float uMix, uSea, uSunK, uT, uLava, uVeg, uCloud, uDry, uCity, uReal, uAirK, uHaze, uRing, uRock, uAmb;
        vec2 ll(vec3 q){ return vec2(atan(q.x, q.z) / 6.2831853 + .5, .5 - asin(clamp(q.y, -1., 1.)) / 3.14159265); }
        vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
        float raw(vec2 c){ return mix(textureLod(uA, c, 0.).r, textureLod(uB, c, 0.).r, uMix) - uSea; }
        float clouds(vec3 q){ float s = uT * .0016; vec3 a = q; a.xz = mat2(cos(s), -sin(s), sin(s), cos(s)) * a.xz; vec3 b = a + (vec3(texture(uN, a * .30 + .2).r, texture(uN, a * .4 + .6).r, texture(uN, a * .35 + .8).b) - .5) * vec3(.6, .35, .6); float n = fbm(b * vec3(.62, 1.15, .62)) * .60 + texture(uN, b * 3.1).b * .22 + texture(uN, b * 8.3).a * .12, y = abs(q.y); n += .055 * exp(-y * y * 60.) - .06 * exp(-pow((y - .42) / .14, 2.)) + .05 * exp(-pow((y - .82) / .2, 2.)); float c0 = .70 - .30 * uCloud; return smoothstep(c0, c0 + .22, n) * smoothstep(0., .08, uCloud); }
        void main(){
          vec3 n = normalize(p), e = normalize(uEye - n), L = normalize(uSun), N = n; vec2 c = ll(n); float s = abs(n.y), mu = dot(n, L), h = 0., land = 1.; vec3 col, glow = vec3(0.);
          float f1 = fbm(n * 1.1 + 3.), f2 = fbm(n * 4.3 + 1.), f3 = fbm(n * 13. + 2.);
          vec3 E = normalize(vec3(n.z, 0., -n.x) + 1e-5), P = cross(n, E); if (dot(P, vec3(0., 1., 0.)) < 0.) P = -P;
          float rock = .75 + .5 * f2 + .35 * (f3 - .5);
          if (uRock > .5) { vec3 m = lin(textureLod(uMoon, vec2(c.x, 1. - c.y), 0.).rgb); col = mix(uBase * rock, m * .55, 1. - min(uLava * 3., 1.)); float a = texture(uN, n * 1.6).b, b = texture(uN, n * 1.6 + E * .012).b, d = texture(uN, n * 1.6 + P * .012).b; N = normalize(n - (E * (b - a) + P * (d - a)) * 1.6); }
          else {
            vec2 px = vec2(1. / 1440., 1. / 720.); h = raw(c); float hx = raw(c + vec2(px.x, 0.)) - raw(c - vec2(px.x, 0.)), hy = raw(c - vec2(0., px.y)) - raw(c + vec2(0., px.y)); h += (f3 - .5) * .22 * smoothstep(-.3, .3, h);
            land = smoothstep(-.02, .03, h); float cosl = max(.12, sqrt(1. - n.y * n.y)); vec2 g = clamp(vec2(hx / cosl, hy), -3., 3.); float hiA = texture(uN, n * 6.).b, hiX = texture(uN, n * 6. + E * .03).b - hiA, hiY = texture(uN, n * 6. + P * .03).b - hiA; N = normalize(n - (E * (g.x * .42 + hiX * .9) + P * (g.y * .42 + hiY * .9)) * land * .8);
            float T = uHeat.x - uHeat.y * pow(s, 2.1) - 6. * max(h, 0.) + (f1 - .5) * 16. + (f2 - .5) * 8.;
            float wet = exp(-pow(s / .22, 2.)) + .85 * exp(-pow((s - .80) / .26, 2.)) + (f1 - .5) * 1.5 + (f2 - .5) * .7 - uDry * 1.3 - smoothstep(1.5, 4., h) * .4;
            vec3 sand = vec3(.52, .33, .17), dry = vec3(.27, .20, .10), green = vec3(.065, .10, .035), lush = vec3(.022, .058, .017), cold = vec3(.17, .145, .10), stone = mix(vec3(.23, .17, .13), vec3(.33, .19, .11), f1);
            float gr = smoothstep(.18, .62, wet); vec3 live = mix(mix(sand, dry, smoothstep(-.1, .25, wet)), mix(green, lush, smoothstep(.55, 1.05, wet)), gr); live = mix(live, cold, smoothstep(7., -3., T)); col = mix(stone, live, uVeg) * (.8 + .4 * f3); col = mix(col, vec3(.20, .165, .13), smoothstep(2.2, 4.2, h) * .7);
            float depth = max(-h, 0.); vec3 sea = mix(uShoal, uWater, 1. - exp(-depth * 3.2)); sea *= .85 + .3 * f1; vec3 bed = vec3(.30, .24, .17) * rock * .7; sea = mix(sea, bed, smoothstep(.35, .9, uDry)); col = mix(sea, col, land);
            float ice = smoothstep(-5., -9., T + (f3 - .5) * 9.) , si = smoothstep(-8., -11.5, T + (f2 - .5) * 9.); float w = mix(si * (1. - smoothstep(.2, .5, uDry)), ice, land); col = mix(col, vec3(.74, .80, .86) * (.86 + .2 * f3), w);
            if (uReal > .001) { vec3 d = lin(textureLod(uDay, vec2(c.x, 1. - c.y), 0.).rgb); col = mix(col, d * 1.15, uReal); }
            col = mix(col, uBase * rock, smoothstep(0., .35, uLava));
            float gl = (1. - land) * (1. - w) * (1. - smoothstep(.2, .6, uDry)) * (1. - smoothstep(0., .1, uLava)); vec3 H = normalize(L + e); glow += uSunC * gl * smoothstep(0., .1, mu) * (pow(max(dot(n, H), 0.), 420.) * 1.3 + pow(max(dot(n, H), 0.), 30.) * .07);
          }
          // rock that melts: dark plates float on it, bright cracks between them
          if (uLava > .001) { vec3 q = n * .55 + vec3(0., uT * .0008, 0.); vec3 wp = q + (vec3(texture(uN, q * 1.4).r, texture(uN, q * 1.4 + .3).r, texture(uN, q * 1.4 + .6).r) - .5) * .55; float cr = texture(uN, wp * 1.25).g * .62 + texture(uN, wp * 2.9 + .4).g * .30 + texture(uN, wp * 7.1).g * .14, x = cr + (fbm(wp * 1.7 + uT * .001) - .5) * .85, th = 1.12 - 1.22 * uLava, k = smoothstep(th - .10, th + .34, x); k *= .55 + .9 * texture(uN, wp * 9. + uT * .004).b; vec3 hotc = mix(vec3(.55, .035, .004), vec3(3.4, 1.05, .16), smoothstep(.10, .95, k)); glow += hotc * k * 1.5 + vec3(.30, .03, .004) * smoothstep(.2, 1., uLava) * .5; }
          // a great impact: white hot at first, then a ring of glowing rock and a wave that runs around the world
          if (uHit.w > .001) { float a = acos(clamp(dot(n, normalize(uHit.xyz)), -1., 1.)); glow += vec3(7., 2.6, .7) * uHit.w * exp(-pow(a / .055, 2.)) + vec3(3.2, .75, .12) * uHit.w * exp(-pow((a - uRing) / .05, 2.)) * (.4 + f3) * exp(-uRing * .9); }
          float cl = uRock > .5 ? 0. : clouds(n), sh = uRock > .5 ? 0. : clouds(normalize(n + L * .018)); float lit = max(dot(N, L), 0.) * smoothstep(-.02, .10, mu); vec3 day = uSunC * uSunK, sky = uAir * uAirK * .10 * smoothstep(-.15, .5, mu) * uSunK; vec3 term = mix(vec3(1., .42, .16), vec3(1.), smoothstep(0., .30, mu) * uAirK + (1. - uAirK));
          col = col * (day * term * lit * (1. - .62 * sh) + sky + uAmb); float cm = smoothstep(-.06, .5, mu); vec3 cc = uCloudC * (day * term * cm * (.30 + .55 * max(dot(normalize(n + (n - N) * -.5), L), 0.)) + sky * 1.4 + uAmb); col = mix(col, cc, cl * .93); glow *= 1. - .55 * cl;
          float nightK = smoothstep(.06, -.12, mu); if (uCity > .001) { vec3 q = lin(textureLod(uNight, vec2(c.x, 1. - c.y), 0.).rgb); col += q * vec3(1.6, 1.15, .7) * 2.6 * uCity * nightK * (1. - .7 * cl); }
          float v0 = max(dot(n, e), 0.), rim = pow(1. - v0, 3.2); vec3 air = mix(uAir, uAir * vec3(1.6, .75, .42) + vec3(.25, .05, 0.), smoothstep(.35, -.05, mu)); float am = smoothstep(-.16, .4, mu) * uSunK * .42; col = mix(col, air * am, clamp(uAirK * (rim * .85 + .05) + uHaze * (.35 + .6 * (1. - v0)), 0., 1.)); o = vec4(col + glow * (1. - uHaze * .5), 1.);
        }` })); this.spin.add(this.ball);
      const eye = this.eye = V(0, 0, 5), sun = this.sunW = V(1, 0, 0); this.air = new T.Mesh(new T.SphereGeometry(1.16, 64, 40), K.mat({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { uEye: eye, uSun: sun, uAir: u.uAir, uAirK: u.uAirK, uSunK: u.uSunK, uHaze: u.uHaze, uLava: u.uLava, uRock: u.uRock }, vertexShader: VS, fragmentShader: `in vec3 p; out vec4 o; uniform vec3 uEye, uSun, uAir; uniform float uAirK, uSunK, uHaze, uLava, uRock; void main(){ vec3 d = normalize(p - uEye); float t = -dot(uEye, d); vec3 q = uEye + d * t; float b = length(q); if (b < .985) discard; float x = max(b - 1., 0.), mu = dot(normalize(q), normalize(uSun)), edge = smoothstep(1.155, 1.09, b); vec3 a = mix(uAir * vec3(1.7, .7, .35) + vec3(.3, .05, 0.), uAir, smoothstep(-.10, .35, mu)); vec3 c = a * uAirK * uSunK * smoothstep(-.28, .35, mu) * (exp(-x * 62.) * .62 + exp(-x * 20.) * .10 * (1. + 3. * uHaze)) + vec3(1.2, .22, .03) * uLava * uLava * (exp(-x * 24.) * .8 + exp(-x * 9.) * .14) * (1. - .6 * uRock); o = vec4(c * edge, 1.); }` })); this.g.add(this.air);
    }
    set(o) { for (const k in o) { const u = this.u[k]; if (!u) throw Error("globe " + k); if (Array.isArray(o[k])) u.value.set(...o[k]); else u.value = o[k]; } }
    /* sun: direction towards the light in the world; cam: the camera */
    frame(cam, t) { this.g.updateMatrixWorld(true); const e = this.eye.value.setFromMatrixPosition(cam.matrixWorld), m = this.m; e.applyMatrix4(m.copy(this.g.matrixWorld).invert()); this.sunW.value.copy(this.sun).normalize(); m.copy(this.spin.matrixWorld).invert(); this.u.uEye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(m); this.u.uSun.value.copy(this.sun).transformDirection(m); this.u.uT.value = t; }
  }
  window.FilmGlobe = { land, made, pic, Globe };
})();
