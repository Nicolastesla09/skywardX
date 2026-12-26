/* SKY-179: what the ship flies over: sky, clouds, land, water, forest, and the light that changes through the day.
   One shared set of uniforms and one piece of GLSL for haze, so that everything sinks into the same air. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRoute || window.JourneyRouteHollow || window.JourneyRouteWorm, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const SUN = new T.Vector3(0.80, 0.36, -0.47).normalize(), IMPACT = new T.Vector3(-0.50, 0, -0.866).normalize();

  /* tileable value noise: r broad, g fine, b ridged cracks, a speckle */
  function noiseTexture() {
    const N = 256, d = new Uint8Array(N * N * 4);
    const layer = (x, y, p, seed) => { const fx = x * p / N, fy = y * p / N, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (m, n) => R.hash(((m % p) + p) % p + seed * 977, ((n % p) + p) % p + seed * 131); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
    const fbm = (x, y, p, seed, n) => { let s = 0, a = 0.5, all = 0; for (let o = 0; o < n; o++) { s += layer(x, y, p << o, seed + o) * a; all += a; a *= 0.55; } return s / all; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, sharp = (v) => clamp((v - 0.5) * 1.7 + 0.5, 0, 1);
      d[k] = 255 * sharp(fbm(x, y, 4, 1, 5)); d[k + 1] = 255 * sharp(fbm(x, y, 16, 7, 4)); d[k + 2] = 255 * clamp(1 - Math.abs(fbm(x, y, 8, 19, 4) - 0.5) * 5, 0, 1); d[k + 3] = 255 * R.hash(x + 911, y + 357);
    }
    const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }

  const V = (x, y, z) => new T.Vector3(x, y, z), C = (r, g, b) => new T.Color(r, g, b);
  /* the light of each part of the day, by story second. Linear colours */
  const PAL = [
    { t: 0, sun: [3.0, 2.15, 1.25], zen: [0.045, 0.16, 0.44], hor: [0.68, 0.54, 0.28], haze: [0.22, 0.36, 0.34], amb: [0.26, 0.36, 0.45], gnd: [0.14, 0.12, 0.06], den: 0.00036, cloud: 0.46, smoke: 0, fire: 0, ember: 0 },
    { t: 46, sun: [3.0, 2.15, 1.25], zen: [0.045, 0.16, 0.44], hor: [0.72, 0.54, 0.28], haze: [0.24, 0.35, 0.33], amb: [0.26, 0.36, 0.45], gnd: [0.14, 0.12, 0.06], den: 0.00036, cloud: 0.46, smoke: 0, fire: 0, ember: 0 },
    { t: 58, sun: [2.6, 1.75, 1.0], zen: [0.10, 0.16, 0.28], hor: [0.82, 0.50, 0.26], haze: [0.44, 0.34, 0.24], amb: [0.30, 0.28, 0.30], gnd: [0.16, 0.10, 0.05], den: 0.00042, cloud: 0.5, smoke: 0.08, fire: 0, ember: 0.05 },
    { t: 84, sun: [1.9, 0.72, 0.30], zen: [0.055, 0.016, 0.022], hor: [0.80, 0.20, 0.045], haze: [0.36, 0.095, 0.035], amb: [0.20, 0.085, 0.11], gnd: [0.24, 0.07, 0.02], den: 0.00056, cloud: 0.66, smoke: 0.35, fire: 0.55, ember: 1 },
    { t: 110, sun: [1.3, 0.45, 0.20], zen: [0.052, 0.015, 0.014], hor: [0.55, 0.12, 0.03], haze: [0.22, 0.062, 0.03], amb: [0.24, 0.12, 0.15], gnd: [0.30, 0.10, 0.03], den: 0.00066, cloud: 0.75, smoke: 0.7, fire: 1, ember: 0.7 },
    { t: 128, sun: [0.95, 0.55, 0.38], zen: [0.006, 0.010, 0.022], hor: [0.19, 0.075, 0.045], haze: [0.060, 0.043, 0.050], amb: [0.14, 0.17, 0.27], gnd: [0.26, 0.11, 0.04], den: 0.00072, cloud: 0.8, smoke: 1, fire: 1, ember: 0.25 },
    { t: 158, sun: [0.85, 0.55, 0.42], zen: [0.005, 0.009, 0.022], hor: [0.14, 0.085, 0.07], haze: [0.050, 0.043, 0.055], amb: [0.14, 0.19, 0.30], gnd: [0.14, 0.07, 0.04], den: 0.00066, cloud: 0.8, smoke: 1, fire: 0.8, ember: 0.1 },
    { t: 164, sun: [0.30, 0.36, 0.50], zen: [0.006, 0.008, 0.014], hor: [0.095, 0.100, 0.125], haze: [0.042, 0.048, 0.066], amb: [0.120, 0.155, 0.240], gnd: [0.070, 0.052, 0.048], den: 0.00052, cloud: 0.3, smoke: 1, fire: 0.45, ember: 0 },
    { t: 185, sun: [0.24, 0.31, 0.46], zen: [0.005, 0.007, 0.013], hor: [0.085, 0.096, 0.125], haze: [0.038, 0.045, 0.066], amb: [0.105, 0.140, 0.230], gnd: [0.042, 0.038, 0.044], den: 0.00048, cloud: 0.3, smoke: 1, fire: 0.3, ember: 0 },
  ];

  const U = {
    uNoise: { value: null }, uSunDir: { value: SUN.clone() }, uSunCol: { value: C(1, 1, 1) }, uZen: { value: C(0, 0, 0) }, uHor: { value: C(0, 0, 0) }, uHaze: { value: C(0, 0, 0) }, uAmb: { value: C(0, 0, 0) }, uGnd: { value: C(0, 0, 0) },
    uDen: { value: 0.0003 }, uTime: { value: 0 }, uCloud: { value: 0.4 }, uSmoke: { value: 0 }, uFire: { value: 0 }, uEmber: { value: 0 },
    uImpact: { value: IMPACT.clone() }, uBlast: { value: 0 }, uCeil: { value: 0 }, uClosed: { value: 0 }, uBlastL: { value: C(0, 0, 0) }, uFlash: { value: 0 }, uWet: { value: 0 },
    uShock: { value: V(0, 0, -1) }, uAir: { value: V(0, 0, -1) },   // x, z of the middle of the ring and its radius (below zero: none)
    uGlow: { value: C(0, 0, 0) },   // light thrown on the land by the things falling and burning around
  };

  const COMMON = `
    uniform sampler2D uNoise; uniform vec3 uSunDir, uSunCol, uZen, uHor, uHaze, uAmb, uGnd, uImpact, uShock, uAir, uGlow;
    uniform float uDen, uTime, uCloud, uSmoke, uFire, uEmber, uBlast, uFlash, uWet, uCeil, uClosed; uniform vec3 uBlastL;
    vec3 skyBase(vec3 d){
      float h = max(d.y, 0.0); vec3 c = mix(uHor, uZen, pow(h, 0.42)); float mu = max(dot(d, uSunDir), 0.0);
      c += uSunCol * (pow(mu, 6.0) * 0.07 + pow(mu, 48.0) * 0.16) * (1.0 - 0.8 * uSmoke);
      float to = max(dot(d.xz / max(length(d.xz), 0.001), uImpact.xz), 0.0);
      c += vec3(1.3, 0.48, 0.10) * uBlast * pow(to, 7.0) * exp(-h * 7.0);
      return c;
    }
    vec3 haze(vec3 col, vec3 wp){
      vec3 d = wp - cameraPosition; float dist = length(d); vec3 dir = d / dist;
      float k = 1.0 - exp(-pow(dist * uDen * (0.45 + 0.55 * exp(-max(wp.y, 0.0) * 0.012)), 1.25));
      vec3 hz = mix(uHaze, skyBase(normalize(vec3(dir.x, 0.04, dir.z))), smoothstep(0.35, 1.0, k));
      col = mix(col, hz, k);
      return mix(col, vec3(1.25, 1.12, 0.95), uFlash * 0.62);
    }`;
  const END = "\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n";
  const material = (vert, frag, extra) => new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, extra && extra.uniforms), vertexShader: vert, fragmentShader: "precision highp float;\n" + COMMON + frag }, extra && extra.opts));

  /* ---------------- sky ---------------- */
  function skyMesh(low) {
    const m = material("varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }", `
      varying vec3 vD;
      float ridge(float a, float f, float seed){ return texture2D(uNoise, vec2(a * f, seed)).r; }
      void main(){
        vec3 d = normalize(vD); vec3 c = skyBase(d);
        float mu = max(dot(d, uSunDir), 0.0);
        c += uSunCol * smoothstep(0.99935, 0.9997, mu) * 6.0 * (1.0 - uSmoke);
        float to = max(dot(normalize(vec2(d.x, d.z)), uImpact.xz), 0.0);
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.16) * 0.19 + vec2(uTime * 0.0012, uTime * 0.0004);
          float n = texture2D(uNoise, p * 0.55).r * 0.62 + texture2D(uNoise, p * 1.9 + 0.31).g * 0.28 + texture2D(uNoise, p * 6.0).g * 0.10;
          float n2 = texture2D(uNoise, (p + uSunDir.xz * 0.02) * 0.55).r * 0.62 + texture2D(uNoise, (p + uSunDir.xz * 0.02) * 1.9 + 0.31).g * 0.28 + 0.05;
          float cov = smoothstep(1.0 - uCloud - 0.06, 1.0 - uCloud + 0.20, n);
          vec3 lit = mix(uHor * 0.80 + uSunCol * (0.20 + 0.5 * pow(mu, 6.0)), uZen * 0.75 + uHaze * 0.35, clamp(cov * 0.9 + (n2 - n) * 2.5, 0.0, 1.0));
          lit = mix(lit, uHaze * 0.22 + uZen * 0.3 + vec3(0.9, 0.22, 0.03) * uFire * exp(-d.y * 5.0) * (0.12 + 0.5 * texture2D(uNoise, p * 3.0).r), uSmoke);
          c = mix(c, lit, cov * smoothstep(0.015, 0.14, d.y) * mix(0.92, 0.97, uSmoke));
          // long high streaks
          float st = texture2D(uNoise, vec2(p.x * 0.35 + p.y * 0.12, p.y * 2.6)).g;
          c = mix(c, uSunCol * 0.24 + uHor * 0.8, smoothstep(0.58, 0.85, st) * 0.45 * smoothstep(0.05, 0.3, d.y) * (1.0 - cov) * (1.0 - uSmoke));
        }
        // two rows of far hills, so that the land does not simply stop
        float a = atan(d.x, -d.z) / 6.2832;
        float h1 = 0.004 + 0.075 * max(0.0, ridge(a, 6.0, 0.21) - 0.3) + 0.008 * ridge(a, 41.0, 0.6);
        float h2 = -0.004 + 0.042 * max(0.0, ridge(a, 11.0, 0.77) - 0.3) + 0.006 * ridge(a, 67.0, 0.4);
        vec3 far = mix(uHaze, skyBase(normalize(vec3(d.x, 0.02, d.z))), 0.55);
        if (d.y < h1) c = mix(c, far * 0.90, 0.9);
        if (d.y < h2) c = mix(c, far * 0.76, 0.9);
        if (d.y < 0.0) c = mix(c, far, smoothstep(0.0, -0.03, d.y));
        // the layer of dust and soot: it comes over from the impact and ends by closing the whole sky
        if (uCeil > 0.001 && d.y > -0.01) {
          vec2 p = d.xz / (max(d.y, 0.0) + 0.11) * 0.16 + vec2(uTime * 0.004, uTime * 0.0015);
          float n = texture2D(uNoise, p * 0.45).r * 0.6 + texture2D(uNoise, p * 1.4 + 0.2).g * 0.28 + texture2D(uNoise, p * 4.0).g * 0.12;
          float reach = dot(normalize(vec3(d.x, d.y * 0.6, d.z)), uImpact) * 0.5 + 0.5;
          float cov = smoothstep(-0.12, 0.28, reach - 1.0 + uCeil * 1.15 + (n - 0.5) * 0.7);
          vec3 soot = mix(vec3(0.020, 0.012, 0.012), vec3(0.085, 0.040, 0.026), smoothstep(0.42, 0.75, n)) + vec3(0.30, 0.07, 0.01) * uFire * smoothstep(0.5, 0.8, n) * exp(-max(d.y, 0.0) * 6.0) * (1.0 - uClosed);
          soot = mix(soot, mix(vec3(0.008, 0.009, 0.012), vec3(0.042, 0.045, 0.056), smoothstep(0.35, 0.72, n)), uClosed);
          c = mix(c, soot, cov * smoothstep(-0.005, 0.07 - 0.04 * uClosed, d.y) * (0.88 + 0.12 * uClosed));
          // the Sun behind it, only a faint disc
          float md = dot(d, normalize(vec3(0.20, 0.23, -0.95)));
          c += vec3(0.11, 0.085, 0.065) * uClosed * (smoothstep(0.99955, 0.9998, md) * (0.6 + 0.8 * n) + pow(max(md, 0.0), 300.0) * 0.25);
        }
        c = mix(c, vec3(1.25, 1.12, 0.95), uFlash * (0.42 + 0.28 * pow(to, 3.0)));
        gl_FragColor = vec4(c, 1.0);${END}
      }`, { opts: { depthWrite: false } });
    const sky = new T.Mesh(new T.SphereGeometry(1000, low ? 24 : 40, low ? 12 : 20), m); m.side = T.BackSide; sky.frustumCulled = false; sky.renderOrder = 20; return sky;
  }

  /* ---------------- land and water ---------------- */
  const landMaterial = () => material(`
    attribute vec4 aData; attribute float aSun; varying vec3 vP, vN; varying vec4 vD; varying float vSun;
    void main(){ vD = aData; vSun = aSun; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, `
    varying vec3 vP, vN; varying vec4 vD; varying float vSun;
    float ring(vec3 q){ if (q.z < 0.0) return 0.0; float r = length(vP.xz - q.xy); return exp(-pow((r - q.z) / 34.0, 2.0)); }
    void main(){
      vec3 N = normalize(vN), toEye = cameraPosition - vP; float dist = length(toEye); vec3 V = toEye / dist;
      vec4 nA = texture2D(uNoise, vP.xz / 310.0), nB = texture2D(uNoise, vP.xz / 47.0), nC = texture2D(uNoise, vP.xz / 7.3);
      float gorge = vD.x, depth = vD.z + (nC.g - 0.5) * 0.7;
      float steep = smoothstep(0.90, 0.62, N.y);
      // ground of the plain: meadow, damp earth, dry patches, sand by the water
      vec3 col = mix(vec3(0.034, 0.062, 0.015), vec3(0.115, 0.135, 0.030), smoothstep(0.3, 0.7, nA.r));
      col = mix(col, vec3(0.20, 0.145, 0.055), smoothstep(0.52, 0.72, nB.r) * 0.75);
      col = mix(col, vec3(0.030, 0.052, 0.020), smoothstep(0.55, 0.75, nA.g));
      col *= 0.70 + 0.55 * nC.g + 0.20 * (texture2D(uNoise, vP.xz / 1.9).a - 0.5);
      col = mix(col, vec3(0.012, 0.028, 0.010) * (0.6 + 1.4 * texture2D(uNoise, vP.xz / 29.0).g), vD.w * 0.85);
      vec3 sand = mix(vec3(0.22, 0.16, 0.085), vec3(0.34, 0.26, 0.14), nB.g) * (0.8 + 0.4 * nC.a);
      col = mix(col, sand, smoothstep(2.6, 0.8, vP.y + (nB.g - 0.5) * 2.0));
      // the walls: beds of red, ochre and pale rock, cracked and streaked
      vec2 side = abs(N.x) > abs(N.z) ? vec2(vP.z, vP.y) : vec2(vP.x, vP.y);
      float reachZ = vP.z / 1300.0;
      float warp = (nA.g - 0.5) * 7.0 + texture2D(uNoise, side / 173.0).r * 6.0 + (texture2D(uNoise, side / 31.0).g - 0.5) * 1.6;
      // beds are not all one thickness: the height is stretched and squeezed, differently along the gorge
      float yb = vP.y + warp + (texture2D(uNoise, vec2(vP.y / 113.0, vP.z / 1900.0 + 0.11)).r - 0.5) * 52.0;
      float bed = texture2D(uNoise, vec2(yb / 210.0, 0.37 + floor(reachZ) * 0.13)).r, thin = texture2D(uNoise, vec2(yb / 47.0, 0.71 + side.x / 2600.0)).g;
      vec3 rock = mix(vec3(0.20, 0.078, 0.038), vec3(0.37, 0.170, 0.068), smoothstep(0.30, 0.62, bed));
      rock = mix(rock, vec3(0.48, 0.33, 0.19), smoothstep(0.62, 0.80, thin) * 0.7);
      rock = mix(rock, vec3(0.095, 0.040, 0.032), smoothstep(0.42, 0.28, thin) * 0.6);
      float crack = texture2D(uNoise, vec2(side.x / 43.0, side.y / 190.0)).b, grain = texture2D(uNoise, side / 9.0).g;
      rock *= (0.72 + 0.56 * grain) * (1.0 - 0.45 * smoothstep(0.55, 1.0, crack));
      // weathering that runs down the face, and whole stretches of another colour
      float run = texture2D(uNoise, vec2(side.x / 67.0, side.y / 900.0 + 0.2)).g, patchy = texture2D(uNoise, side / 143.0).r;
      rock = mix(rock, vec3(0.20, 0.095, 0.058) * (0.7 + 0.6 * grain), smoothstep(0.45, 0.75, patchy) * 0.6);
      rock *= 1.0 - 0.5 * smoothstep(0.55, 0.8, run) * (0.4 + 0.6 * steep);
      // whole stretches differ: pale limestone, then dark, then red again
      float reach = texture2D(uNoise, vec2(vP.z / 2300.0, 0.53)).r;
      rock = mix(rock, vec3(dot(rock, vec3(0.45, 0.45, 0.10))) * vec3(1.35, 1.12, 0.86), smoothstep(0.52, 0.72, reach) * 0.75);
      rock = mix(rock, rock * vec3(0.55, 0.52, 0.66), smoothstep(0.48, 0.28, reach) * 0.8);
      float shelf = smoothstep(0.085, 0.02, abs(texture2D(uNoise, vec2(yb / 58.0, 0.15 + side.x / 1700.0)).g - 0.5));
      // large blotches of rust, ash-violet and cream, and black varnish under the ledges
      float blot = texture2D(uNoise, side / vec2(260.0, 150.0) + 0.3).r, blot2 = texture2D(uNoise, vec2(side.x / 210.0, yb / 41.0) + 0.7).r;
      rock = mix(rock, rock * vec3(1.45, 0.75, 0.55), smoothstep(0.55, 0.75, blot) * 0.8);
      rock = mix(rock, vec3(0.15, 0.10, 0.13) * (0.7 + 0.6 * grain), smoothstep(0.44, 0.24, blot) * 0.75);
      rock = mix(rock, vec3(0.50, 0.37, 0.23) * (0.75 + 0.5 * grain), smoothstep(0.60, 0.85, blot2) * 0.32);
      rock *= 1.0 - 0.28 * shelf;
      vec3 floorC = mix(vec3(0.15, 0.078, 0.042), vec3(0.28, 0.17, 0.085), nB.r) * (0.7 + 0.6 * nC.g);
      floorC = mix(floorC, vec3(0.055, 0.070, 0.022), smoothstep(0.55, 0.72, nA.r) * step(vP.y, 14.0));
      vec3 canyon = mix(floorC, rock, max(steep, smoothstep(9.0, 22.0, vP.y)));
      col = mix(col, mix(mix(canyon, canyon * 0.45, smoothstep(2.2, 0.3, vP.y)), col, smoothstep(0.93, 0.99, N.y) * smoothstep(60.0, 100.0, vP.y) * 0.5), gorge);
      col = mix(col, rock * 0.8, steep * (1.0 - gorge) * 0.7);
      // broken light over the stone and the soil
      vec2 p = mix(vP.xz, side, steep) / 17.0;
      float h0 = texture2D(uNoise, p).r + 0.35 * texture2D(uNoise, p * 4.0).g;
      float hx = texture2D(uNoise, p + vec2(0.012, 0.0)).r + 0.35 * texture2D(uNoise, p * 4.0 + vec2(0.048, 0.0)).g;
      float hy = texture2D(uNoise, p + vec2(0.0, 0.012)).r + 0.35 * texture2D(uNoise, p * 4.0 + vec2(0.0, 0.048)).g;
      vec3 tx = steep > 0.5 ? (abs(N.x) > abs(N.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)) : vec3(1.0, 0.0, 0.0), ty = steep > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
      N = normalize(N + (tx * (h0 - hx) + ty * (h0 - hy)) * (2.6 + 3.5 * steep) * exp(-dist / 900.0) + (steep > 0.5 ? ty * shelf * 0.35 : vec3(0.0)));
      // wet ground near the water and after the sea has been
      float damp = max(smoothstep(-1.6, -0.1, depth), uWet * smoothstep(30.0, 4.0, vP.y));
      col *= 1.0 - 0.45 * damp;
      float sun = max(dot(N, uSunDir), 0.0) * vSun;
      vec3 lit = col * (uSunCol * sun + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * (0.55 + 0.45 * vD.y) * 1.25 + uGlow * (0.4 + 0.6 * max(dot(N, uImpact), 0.0)));
      lit += uSunCol * damp * pow(max(dot(N, normalize(uSunDir + V)), 0.0), 60.0) * 0.25 * vSun;
      lit += (col + 0.02) * uBlastL * max(dot(N, normalize(uImpact + vec3(0.0, 0.16, 0.0))), 0.0) * step(0.5, texture2D(uNoise, vP.xz / 900.0).r + 0.55);
      // embers where the forest burns
      if (uFire > 0.01) {
        float burn = smoothstep(0.62, 0.80, texture2D(uNoise, vP.xz / 170.0).g) * max(vD.w, gorge * step(55.0, vP.y) * step(0.8, N.y));
        float lick = texture2D(uNoise, vP.xz / 13.0 + vec2(uTime * 0.018, uTime * 0.011)).g;
        lit += vec3(2.6, 0.62, 0.07) * burn * uFire * smoothstep(0.42, 0.75, lick);
      }
      // water
      if (depth > 0.0) {
        vec2 w = vP.xz;
        vec2 g = texture2D(uNoise, w / 37.0 + vec2(uTime * 0.012, uTime * 0.007)).gr + texture2D(uNoise, w / 9.3 - vec2(uTime * 0.021, -uTime * 0.013)).gg - 1.0;
        float breeze = 0.04 + 0.22 * smoothstep(0.3, 0.75, texture2D(uNoise, w / 260.0 + uTime * 0.004).r);
        g += (texture2D(uNoise, w / 101.0 - uTime * 0.006).rg - 0.5) * 0.6;
        vec3 Nw = normalize(vec3(g.x * breeze, 1.0, g.y * breeze)), r = reflect(-V, Nw); r.y = abs(r.y);
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(V, Nw), 0.0), 4.0);
        vec3 refl = skyBase(r);
        refl = mix(refl, vec3(0.14, 0.055, 0.026) * (uSunCol * 0.35 + uAmb), gorge * smoothstep(0.42, 0.22, r.y));
        float bank = smoothstep(2.6, 0.2, depth + (texture2D(uNoise, w / vec2(9.0, 23.0)).g - 0.5) * 2.5);
        refl = mix(refl, vec3(0.012, 0.030, 0.012) * (uSunCol * 0.4 + uAmb * 2.0), (1.0 - gorge) * max(smoothstep(0.10, 0.02, r.y), bank * 0.9));
        vec3 body = mix(vec3(0.085, 0.070, 0.030), vec3(0.010, 0.032, 0.028), smoothstep(0.0, 3.5, depth)) * (uSunCol * 0.4 + uAmb * 1.3);
        vec3 wat = mix(body, refl, fres) + uSunCol * pow(max(dot(r, uSunDir), 0.0), 140.0) * 3.0 * vSun + uGlow * 0.06;
        float foam = smoothstep(0.55, 0.05, depth) * smoothstep(0.45, 0.75, texture2D(uNoise, w / 6.0 + uTime * 0.03).g);
        wat = mix(wat, (uSunCol * 0.35 + uAmb) * 0.7, foam * 0.6);
        lit = mix(lit, wat, smoothstep(0.0, 0.18, depth));
      }
      // the ground wave and the air wave passing
      float q = ring(uShock), q2 = ring(uAir);
      lit = mix(lit, uHaze * 1.5 + vec3(0.12, 0.09, 0.05), clamp(q * smoothstep(0.3, 0.6, nB.r) + q2 * smoothstep(0.35, 0.75, nB.g) * 0.3, 0.0, 0.9));
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`);

  /* how much of the Sun reaches a point of the land: a few steps towards it along the same height function */
  const SX = SUN.x / Math.hypot(SUN.x, SUN.z), SZ = SUN.z / Math.hypot(SUN.x, SUN.z), RISE = SUN.y / Math.hypot(SUN.x, SUN.z);
  function sunAt(x, y, s) {
    if (R.wallHeight(s) < 5) return 1;
    let k = 1;
    for (const d of [7, 20, 44, 90, 180]) { const over = y + 1.5 + d * RISE - R.height(x + SX * d, s - SZ * d); if (over < 0) k = Math.min(k, clamp(1 + over / (3 + d * 0.12), 0, 1)); if (k <= 0) break; }
    return k;
  }

  class Land {
    constructor(scene, ahead) {
      this.ahead = ahead; this.pool = []; this.byN = new Map(); this.job = null; this.material = landMaterial();
      const cols = R.COLS, rows = R.ROWS, index = new Uint16Array((rows - 1) * (cols - 1) * 6);
      let k = 0;
      for (let r = 0; r < rows - 1; r++) for (let j = 0; j < cols - 1; j++) { const a = r * cols + j, b = a + 1, c = a + cols, d = c + 1; index.set([a, b, c, b, d, c], k); k += 6; }
      this.index = new T.BufferAttribute(index, 1);
      this.scratch = new Float32Array((rows + 2) * cols * 3); this.sdata = new Float32Array((rows + 2) * cols * 4);
      for (let i = 0; i < ahead + 5; i++) {
        const g = new T.BufferGeometry();
        for (const [name, n] of [["position", 3], ["normal", 3], ["aData", 4], ["aSun", 1]]) g.setAttribute(name, new T.BufferAttribute(new Float32Array(rows * cols * n), n).setUsage(T.DynamicDrawUsage));
        g.setIndex(this.index); g.boundingSphere = new T.Sphere();
        const mesh = new T.Mesh(g, this.material); mesh.visible = false; mesh.matrixAutoUpdate = false; scene.add(mesh); this.pool.push({ n: null, mesh });
      }
      this.onChunk = null;
    }
    /* work on the chunk being built for at most `rows` rows; true when it is finished */
    work(rows) {
      const J = this.job, cols = R.COLS, g = J.slot.mesh.geometry, P = this.scratch, D = this.sdata, s0 = J.n * R.CHUNK;
      while (rows-- > 0) {
        if (J.row < R.ROWS + 2) { R.row(s0 + (J.row - 1) * R.ROW, P, D, J.row * cols); J.row++; continue; }
        const r = J.done, pos = g.attributes.position.array, nor = g.attributes.normal.array, data = g.attributes.aData.array, sun = g.attributes.aSun.array, s = s0 + r * R.ROW;
        for (let j = 0; j < cols; j++) {
          const o = (r * cols + j) * 3, i = ((r + 1) * cols + j) * 3, l = i - (j > 0 ? 3 : 0), rr = i + (j < cols - 1 ? 3 : 0), back = i - cols * 3, fwd = i + cols * 3;
          const ux = P[rr] - P[l], uy = P[rr + 1] - P[l + 1], uz = P[rr + 2] - P[l + 2], vx = P[fwd] - P[back], vy = P[fwd + 1] - P[back + 1], vz = P[fwd + 2] - P[back + 2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const len = Math.hypot(nx, ny, nz) || 1;
          pos[o] = P[i]; pos[o + 1] = P[i + 1]; pos[o + 2] = P[i + 2]; nor[o] = nx / len; nor[o + 1] = ny / len; nor[o + 2] = nz / len;
          const k = r * cols + j, ki = (r + 1) * cols + j; for (let c = 0; c < 4; c++) data[k * 4 + c] = D[ki * 4 + c];
          sun[k] = Math.abs(j - (cols >> 1)) < 27 ? sunAt(P[i], P[i + 1], s) : 1;
        }
        J.done++;
        if (J.done >= R.ROWS) { this.finish(J); return true; }
      }
      return false;
    }
    finish(J) {
      const g = J.slot.mesh.geometry, pos = g.attributes.position.array;
      for (const k in g.attributes) g.attributes[k].needsUpdate = true;
      let x0 = Infinity, x1 = -Infinity, y1 = 0; for (let i = 0; i < pos.length; i += 3) { if (pos[i] < x0) x0 = pos[i]; if (pos[i] > x1) x1 = pos[i]; if (pos[i + 1] > y1) y1 = pos[i + 1]; }
      const cz = -(J.n + 0.5) * R.CHUNK; g.boundingSphere.center.set((x0 + x1) / 2, y1 / 2, cz); g.boundingSphere.radius = Math.hypot((x1 - x0) / 2, y1 / 2, R.CHUNK / 2 + 1);
      J.slot.mesh.visible = true; this.byN.set(J.n, J.slot); this.job = null; if (this.onChunk) this.onChunk(J.n, J.slot);
    }
    start(n, first, last) {
      let slot = this.pool.find((p) => p.n === null); if (!slot) slot = this.pool.find((p) => p.n < first || p.n > last);
      if (!slot) return false;
      if (slot.n !== null) { this.byN.delete(slot.n); if (this.onDrop) this.onDrop(slot.n); }
      slot.n = n; slot.mesh.visible = false; this.job = { n, slot, row: 0, done: 0 }; return true;
    }
    /* keep the chunks around the ship; all = build everything at once (start, seek) */
    update(s, all) {
      const here = Math.floor(s / R.CHUNK), first = here - 3, last = here + this.ahead;   // three behind: the sea and the look back need ground
      if (all && this.job) this.work(1e9);
      for (;;) {
        if (!this.job) { let want = null; for (let n = here; n <= last && want === null; n++) if (!this.byN.has(n)) want = n; for (let n = here - 1; n >= first && want === null; n--) if (!this.byN.has(n)) want = n; if (want === null || !this.start(want, first, last)) return; }
        if (all) this.work(1e9); else { this.work(9); return; }
      }
    }
  }

  /* ---------------- forest and boulders ---------------- */
  const PLANT = `
    attribute vec3 aInst; varying vec3 vP, vC, vN; varying float vBurn, vSun, vH;
    uniform float uTime, uFire; uniform vec3 uShock, uAir;
    void main(){
      vec4 base = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vec4 w = instanceMatrix * vec4(position, 1.0);
      float h = max(position.y, 0.0), sway = h * h * 0.0016 * aInst.z;
      w.x += sin(uTime * 1.4 + base.x * 0.06 + base.z * 0.09) * sway; w.z += cos(uTime * 1.1 + base.x * 0.05) * sway * 0.6;
      for (int i = 0; i < 2; i++) {
        vec3 q = i == 0 ? uShock : uAir; if (q.z < 0.0) continue;
        vec2 away = base.xz - q.xy; float r = length(away), past = q.z - r;
        if (past > 0.0) { float k = exp(-past / 420.0) * smoothstep(0.0, 25.0, past) * (i == 0 ? 0.35 : 1.0); w.xz += away / max(r, 1.0) * h * h * 0.010 * k * (0.8 + 0.2 * sin(uTime * 9.0 + base.x)) * aInst.z; w.y -= h * h * 0.003 * k * aInst.z; }
      }
      vP = w.xyz; vC = aInst.z < 0.0 ? color * vec3(0.85, 0.42, 0.28) : color; vN = normalize(mat3(instanceMatrix) * normal); vH = position.y;
      vBurn = aInst.z > 0.5 ? uFire * step(0.80, fract(aInst.y * 7.31)) : 0.0; vSun = aInst.x;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const PLANT_F = `
    varying vec3 vP, vC, vN; varying float vBurn, vSun, vH;
    void main(){
      vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
      vec3 col = vC * (0.75 + 0.5 * texture2D(uNoise, vP.xz / 3.1 + vP.y / 5.0).g);
      float wrap = clamp(dot(N, uSunDir) * 0.65 + 0.35, 0.0, 1.0);
      vec3 V = normalize(cameraPosition - vP);
      vec3 lit = col * (uSunCol * wrap * vSun + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.15 + uGlow * 0.6);
      lit += col * uSunCol * pow(max(dot(-V, uSunDir), 0.0), 3.0) * 0.5 * vSun;
      lit = mix(lit, col * uGnd * 0.6, vBurn * 0.6);
      lit += col * uBlastL * max(dot(N, uImpact) * 0.7 + 0.3, 0.0);
      lit += vec3(2.8, 0.7, 0.08) * vBurn * smoothstep(0.55, 0.85, texture2D(uNoise, vec2(vP.x + vP.z, vP.y - uTime * 7.0) / 9.0).g);
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;
  const plantMaterial = () => new T.ShaderMaterial({ uniforms: U, vertexShader: PLANT, fragmentShader: "precision highp float;\n" + COMMON + PLANT_F, vertexColors: true, side: T.DoubleSide });

  /* stand-ins drawn in code, used until the modelled files have loaded (and if one is missing) */
  function join(parts) {
    const P = [], N = [], Cc = [];
    for (const [g0, colour, m] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0; if (m) g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); Cc.push(colour[i % 3]); }
    }
    const out = new T.BufferGeometry(); out.setAttribute("position", new T.Float32BufferAttribute(P, 3)); out.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); out.setAttribute("color", new T.Float32BufferAttribute(Cc, 3)); return out;
  }
  const M = (x, y, z, sx, sy, sz, rx, ry, rz) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, "YXZ")), V(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  function lumpy(r, detail, amp, seed) { const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * (R.noise(x * 2.1 / r + seed, y * 2.3 / r + z * 1.7 / r) - 0.5) * 2; p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }
  const BARK = [0.10, 0.060, 0.032], PINE = [0.022, 0.062, 0.028], LEAF = [0.065, 0.115, 0.022], FROND = [0.060, 0.125, 0.030];
  function stand(kind, lod) {
    const cyl = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n, 1, true), cone = (r, h, n) => new T.ConeGeometry(r, h, n, 1, true);
    if (kind === "conifer") return lod === 2 ? join([[cone(3.6, 15, 5), PINE, M(0, 8.5, 0)]]) : join([[cyl(0.25, 0.6, 7, lod ? 4 : 7), BARK, M(0, 3.5, 0)], ...[[4.4, 6, 6.2], [3.6, 5.5, 9.3], [2.7, 4.8, 12.2], [1.7, 4, 15]].slice(0, lod ? 3 : 4).map(([r, h, y], i) => [cone(r, h, lod ? 6 : 11), PINE.map((v) => v * (0.85 + i * 0.12)), M(0, y, 0, 1, 1, 1, 0, i * 0.7, 0)])]);
    if (kind === "palm") {
      if (lod === 2) return join([[cone(3, 3.5, 5), FROND, M(0, 10, 0)], [cyl(0.3, 0.4, 9, 3), BARK, M(0, 4.5, 0)]]);
      const parts = [[cyl(0.24, 0.45, 10, lod ? 4 : 7), BARK, M(0.3, 5, 0, 1, 1, 1, 0, 0, -0.06)]];
      for (let i = 0; i < (lod ? 5 : 9); i++) { const a = i * 2.4, f = new T.PlaneGeometry(1.5, 5.4, 1, 3), p = f.attributes.position; for (let k = 0; k < p.count; k++) { const q = (p.getY(k) + 2.7) / 5.4; p.setXYZ(k, p.getX(k) * (1 - q * 0.85), 1.5 * q - 3.2 * q * q, -q * 5); } f.computeVertexNormals(); parts.push([f, FROND.map((v) => v * (0.8 + (i % 3) * 0.2)), M(0.6, 10, 0, 1, 1, 1, 0, a, 0)]); }
      return join(parts);
    }
    if (kind === "rock") return join([[lumpy(1, lod ? 1 : 2, 0.45, 3), [0.20, 0.105, 0.060], M(0, 0.35, 0, 1, 0.75, 1)]]);
    if (lod === 2) return join([[lumpy(3.6, 0, 0.3, 5), LEAF, M(0, 6, 0, 1, 0.85, 1)]]);
    return join([[cyl(0.3, 0.65, 6, lod ? 4 : 7), BARK, M(0, 3, 0)], ...[[0, 8, 0, 3.6], [2.4, 6.4, 0.6, 2.4], [-2.1, 6.8, -1.1, 2.6], [0.3, 6.6, 2.3, 2.2]].slice(0, lod ? 2 : 4).map(([x, y, z, r], i) => [lumpy(r, lod ? 0 : 1, 0.5, i), LEAF.map((v) => v * (0.8 + i * 0.14)), M(x, y, z, 1, 0.8, 1)])]);
  }
  const KINDS = ["conifer", "palm", "broadleaf"];

  class Forest {
    constructor(scene, q) {
      this.lists = new Map(); this.mat = plantMaterial(); this.q = q; this.at = -1e9;
      const make = (kind, lod, cap) => {
        const g = stand(kind, lod), m = new T.InstancedMesh(g, this.mat, cap); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0;
        g.setAttribute("aInst", new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(T.DynamicDrawUsage)); scene.add(m); return { m, cap };
      };
      this.sets = KINDS.map((k) => [make(k, 0, k === "broadleaf" ? q.near * 2 : q.near), make(k, 1, q.mid), make(k, 2, q.far)]);
      this.rock = make("rock", 0, 260);
      this.m4 = new T.Matrix4(); this.p = V(0, 0, 0); this.s = V(1, 1, 1); this.qt = new T.Quaternion(); this.up = V(0, 1, 0);
    }
    /* swap in a modelled tree; lod 0 near, 1 far */
    model(name, lod, geo) {
      const set = name === "rock" ? this.rock : this.sets[KINDS.indexOf(name)] && this.sets[KINDS.indexOf(name)][lod]; if (!set || !geo) return;
      geo.setAttribute("aInst", set.m.geometry.getAttribute("aInst")); set.m.geometry.dispose(); set.m.geometry = geo; this.at = -1e9;
    }
    /* what grows on one chunk; the same every time */
    plant(n) {
      const trees = [], rocks = [], s0 = n * R.CHUNK, step = 15;
      const near = R.HERD.filter((a) => a.s > s0 - 130 && a.s < s0 + R.CHUNK + 130);
      for (let cs = 0; cs < R.CHUNK; cs += step) for (let cu = -430; cu < 430; cu += step) {
        const ix = Math.round(cu / step), iz = Math.round((s0 + cs) / step), h1 = R.hash(ix, iz), h2 = R.hash(ix + 77, iz - 13), h3 = R.hash(ix - 31, iz + 57);
        const s = s0 + cs + h2 * step, mx = R.midX(s), u = cu + h3 * step, x = mx + u, H = R.wallHeight(s), y = R.height(x, s);
        if (y < 1.2) continue;
        const bank = Math.abs(u - R.riverAt(s)), W = R.floorHalf(s), rim = H > 20 && Math.abs(u) > W + 56, floor = H > 20 && Math.abs(u) < W - 6;
        let keep = 0, kind = 0;
        if (H <= 20) { const patch = R.noise(x / 130, s / 130); keep = bank < 46 ? (bank > 30 ? 0.18 : 0) : Math.abs(u) < 55 ? 0.05 : patch > 0.47 ? 0.85 : 0.07; kind = y < 6 && h3 < 0.55 ? 1 : patch > 0.6 ? (h3 < 0.75 ? 0 : 2) : h3 < 0.4 ? 0 : h3 < 0.75 ? 2 : 1; }
        else if (rim) { keep = R.noise(x / 150, s / 150) > 0.45 ? 0.55 : 0.05; kind = h2 < 0.7 ? 0 : 2; }
        else if (floor && bank > 20) { keep = Math.abs(u) > W - 26 ? 0.22 : 0.02; kind = h2 < 0.5 ? 1 : 0; }
        /* nothing tall in the lane where the ship flies low, and open ground between it and each animal */
        const low = R.lowK(s); if (low > 0.2) { if (Math.abs(u) < 34) keep = 0; else if (Math.abs(u) < 90) keep *= 1 - 0.65 * low; }
        for (let i = 0; i < near.length; i++) { const a = near[i], du = u - a.u, ds = s - a.s + 28; if (du * du + ds * ds * 0.3 < 15 * 15 || Math.abs(ds - 14) < 26 && u * a.u > 0 && Math.abs(u) < Math.abs(a.u) + 6) { keep = 0; break; } }
        if (h1 < keep) { const big = (0.6 + 0.75 * R.hash(iz, ix)) * (kind === 0 ? 0.72 : 1); trees.push(x, y - 0.5, -s, big * (floor ? 0.65 : 1), h2 * 6.283, kind, H > 20 ? 1 : 1, h1 / keep); }
        else if (R.hash(iz + 5, ix) < (floor && Math.abs(u) > W - 30 ? 0.3 : bank < 36 && H <= 20 ? 0.03 : 0.012) && bank > 14) rocks.push(x, y - 0.4, -s, (floor ? 1.4 : 0.8) + 4.5 * h2 * h2, h3 * 6.283);
      }
      /* fallen blocks heaped where a wall has come down */
      for (let cs = 8; cs < R.CHUNK; cs += 64) for (const sg of [-1, 1]) {
        const s = s0 + cs, H = R.wallHeight(s); if (H < 45 || R.hash(n * 31 + cs, sg * 3) < 0.5) continue;
        for (let k = 0; k < 7; k++) { const h = R.hash(cs + k, n * 11 + sg), h2 = R.hash(n + k * 17, cs - sg), u = sg * (R.floorHalf(s) - 2 - 13 * h), x = R.midX(s + (h2 - 0.5) * 26) + u; rocks.push(x, R.surface(x, s + (h2 - 0.5) * 26) - 0.8, -(s + (h2 - 0.5) * 26), 1.6 + 6.5 * h2 * h2 * (1 - h * 0.5), h * 6.283); }
      }
      /* boulders and overhanging blocks on the walls, above the height the ship flies */
      for (let cs = 0; cs < R.CHUNK; cs += 22) for (const sg of [-1, 1]) {
        const s = s0 + cs + 9 * R.hash(cs, n * 7 + sg), H = R.wallHeight(s); if (H < 80) continue;
        const h = R.hash(n * 13 + cs, sg * 5); if (h < 0.45) continue;
        const up = 0.62 + 0.3 * R.hash(cs, n), u = sg * (R.floorHalf(s) + 30 + 26 * up), x = R.midX(s) + u; rocks.push(x, Math.min(H * up, R.height(x, s) - 1), -s, 4 + 6 * h * h, h * 40);
      }
      this.lists.set(n, { trees, rocks }); this.at = -1e9;
    }
    drop(n) { this.lists.delete(n); }
    put(set, x, y, z, sc, rot, sun, seed, wind) {
      const m = set.m, i = m.count; if (i >= set.cap) return; m.count = i + 1;
      this.p.set(x, y, z); this.s.set(sc, sc, sc); this.qt.setFromAxisAngle(this.up, rot); this.m4.compose(this.p, this.qt, this.s); this.m4.toArray(m.instanceMatrix.array, i * 16);
      const a = m.geometry.attributes.aInst.array; a[i * 3] = sun; a[i * 3 + 1] = seed; a[i * 3 + 2] = wind;
    }
    /* refill the instance lists as the ship moves: near models, far models, then only shapes */
    update(s, density) {
      if (Math.abs(s - this.at) < 24) return; this.at = s;
      for (const set of this.sets) for (const l of set) l.m.count = 0; this.rock.m.count = 0;
      const here = Math.floor(s / R.CHUNK), z = -s, x = R.midX(s);
      for (let k = 0; k <= 8; k++) {
        const n = k < 8 ? here + k : here - 1;   // what is ahead takes the fine models first
        const L = this.lists.get(n); if (!L) continue;
        const t = L.trees;
        for (let i = 0; i < t.length; i += 8) {
          const ahead = z - t[i + 2]; if (ahead < -90) continue;
          if (t[i + 7] > density) continue;
          const d = Math.hypot(t[i] - x, ahead), set = this.sets[t[i + 5]];
          const l = d < 190 && ahead > -35 && set[0].m.count < set[0].cap ? 0 : d < 520 && set[1].m.count < set[1].cap ? 1 : 2; if (l === 2 && d > 1900) continue;
          this.put(set[l], t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 1] > 40 || R.wallHeight(-t[i + 2]) < 30 ? 1 : 0.35, t[i + 7] + t[i + 4], 1);
        }
        const r = L.rocks;
        for (let i = 0; i < r.length; i += 5) { const ahead = z - r[i + 2]; if (ahead < -90 || ahead > 1100 || (ahead > 450 && r[i + 3] < 3)) continue; this.put(this.rock, r[i], r[i + 1], r[i + 2], r[i + 3], r[i + 4], r[i + 1] > 40 ? 0.7 : 0.4, r[i + 4], R.wallHeight(-r[i + 2]) > 20 ? -0.2 : 0); }
      }
      for (const set of [...this.sets.flat(), this.rock]) { set.m.instanceMatrix.needsUpdate = true; set.m.geometry.attributes.aInst.needsUpdate = true; }
    }
  }

  /* arches across the gorge: the same rock as the walls, thick and rough */
  function arches(scene, mat) {
    return R.ARCHES.map((a, n) => {
      const nu = 64, nv = 18, pos = new Float32Array((nu + 1) * (nv + 1) * 3), data = new Float32Array((nu + 1) * (nv + 1) * 4), sun = new Float32Array((nu + 1) * (nv + 1)), idx = [];
      const half = a.half + 30, mx = R.midX(a.s);
      for (let i = 0; i <= nu; i++) {
        const u = -half + 2 * half * i / nu, under = R.underArch(a, u), edge = Math.pow(Math.min(1, Math.abs(u) / a.half), 4), top = a.apex + a.thick + 18 * edge + 9 * (R.noise(u / 19, n * 7) - 0.35);
        for (let j = 0; j <= nv; j++) {
          /* round the four corners of the section */
          const q = j / nv * Math.PI * 2, c = Math.cos(q), sn = Math.sin(q), sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.55);
          const bottom = under - 1.5 - 4 * edge * edge + 3.0 * (R.noise(u / 11 + n, j) - 0.5), y = (top + bottom) / 2 + sq(sn) * (top - bottom) / 2;
          const z = sq(c) * (a.depth / 2 + 4 * R.noise(u / 14, j * 1.7 + n) - 1 + 7 * edge), k = i * (nv + 1) + j;
          pos[k * 3] = mx + u; pos[k * 3 + 1] = y; pos[k * 3 + 2] = -a.s + z; data[k * 4] = 1; data[k * 4 + 1] = sn < -0.3 ? 0.55 : 1; data[k * 4 + 2] = -4; sun[k] = sn < -0.2 ? 0.25 : 1;
        }
      }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const p = i * (nv + 1) + j, q = p + nv + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aData", new T.BufferAttribute(data, 4)); g.setAttribute("aSun", new T.BufferAttribute(sun, 1)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; scene.add(m); return { m, s: a.s };
    });
  }

  /* needles of stone standing off the walls; route.js knows them too, so they can be hit */
  function needles(scene, mat) {
    return R.NEEDLES.map((n, i) => {
      const nu = 18, nv = 22, pos = new Float32Array((nu + 1) * (nv + 1) * 3), data = new Float32Array((nu + 1) * (nv + 1) * 4), sun = new Float32Array((nu + 1) * (nv + 1)), idx = [], x = R.midX(n.s) + n.u;
      for (let a = 0; a <= nv; a++) {
        const k = a / nv, y = -4 + (n.high + 4) * k, step = 1 + 0.22 * (R.noise(a * 0.9, i * 5) - 0.5) * 2, r = n.r * (1.35 - 0.6 * k + 0.35 * Math.exp(-((k - 0.92) * (k - 0.92)) / 0.003)) * step * (a === nv ? 0.05 : 1);
        for (let b = 0; b <= nu; b++) { const th = b / nu * Math.PI * 2, q = r * (1 + 0.45 * (R.noise((b % nu) * 0.8, a * 0.45 + i) - 0.5)), o = a * (nu + 1) + b; pos[o * 3] = x + Math.cos(th) * q; pos[o * 3 + 1] = y; pos[o * 3 + 2] = -n.s + Math.sin(th) * q; data[o * 4] = 1; data[o * 4 + 1] = 0.6 + 0.4 * k; data[o * 4 + 2] = -4; sun[o] = 0.35 + 0.65 * k; }
      }
      for (let a = 0; a < nv; a++) for (let b = 0; b < nu; b++) { const p = a * (nu + 1) + b, q = p + nu + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aData", new T.BufferAttribute(data, 4)); g.setAttribute("aSun", new T.BufferAttribute(sun, 1)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; scene.add(m); return { m, s: n.s };
    });
  }

  class World {
    constructor(scene, q) {
      U.uNoise.value = U.uNoise.value || noiseTexture();
      this.q = q; this.sky = skyMesh(q.low); scene.add(this.sky);
      this.land = new Land(scene, q.ahead); this.forest = new Forest(scene, q); this.arches = arches(scene, this.land.material).concat(needles(scene, this.land.material));
      this.land.onChunk = (n) => this.forest.plant(n); this.land.onDrop = (n) => this.forest.drop(n);
      this.density = 1;
    }
    /* the light at story second t */
    light(t) {
      let i = 0; while (i < PAL.length - 2 && t >= PAL[i + 1].t) i++;
      const a = PAL[i], b = PAL[i + 1], k = clamp((t - a.t) / (b.t - a.t), 0, 1), mixC = (u, key) => u.value.setRGB(a[key][0] + (b[key][0] - a[key][0]) * k, a[key][1] + (b[key][1] - a[key][1]) * k, a[key][2] + (b[key][2] - a[key][2]) * k), mix = (key) => a[key] + (b[key] - a[key]) * k;
      mixC(U.uSunCol, "sun"); mixC(U.uZen, "zen"); mixC(U.uHor, "hor"); mixC(U.uHaze, "haze"); mixC(U.uAmb, "amb"); mixC(U.uGnd, "gnd");
      U.uDen.value = mix("den"); U.uCloud.value = mix("cloud"); U.uSmoke.value = mix("smoke"); U.uFire.value = mix("fire"); U.uEmber.value = mix("ember");
    }
    update(s, t, time, all) {
      U.uTime.value = time; this.light(t); this.land.update(s, all); this.forest.update(s, this.density);
      for (const a of this.arches) a.m.visible = a.s > s - 120 && a.s < s + 2600;
    }
  }

  window.JourneyWorld = { World, U, COMMON, END, material, join, lumpy, stand, M, SUN, IMPACT };
})();
