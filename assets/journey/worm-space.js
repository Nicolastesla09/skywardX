/* SKY-182: the space half of chapter 3. The whole sky is one full-screen pass: each pixel's ray is bent by the wormhole
   (a table of turn against angle, made on the CPU from route-worm.js), then looked up in one of two skies. Sky one is the
   NASA picture of the Milky Way with Saturn drawn into it; sky two is our own nebula, painted once into a cube map, with a
   black hole traced once into a small picture. Stars are points computed in the pass, so they stay sharp however the sky is
   stretched. A small cube of the same sky lights the ship and everything near it. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRouteWorm, W = window.JourneyWorld, U = W.U, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = R.smooth, hash = R.hash;
  const V = (x, y, z) => new T.Vector3(x, y, z), N3 = (x, y, z) => V(x, y, z).normalize();
  const FWD = N3(0, 0.082, -1);                                   // where the wormhole is
  const SUN_A = N3(-0.62, 0.46, 0.34), KEY_B = N3(0.72, 0.42, -0.36);
  const HOLE = N3(0.31, 0.11, -0.95), CLUSTER = N3(-0.14, 0.03, -0.99), HOLE_TALL = N3(0.12, 0.17, -0.97);
  const ROLL = -0.13;                                             // the lean of the disc, the same as the coast draws it
  const RING_SUN = N3(-0.75, 0.36, 0.25);                        // over the rings: first from the side, for crisp grooves
  const RING_BACK = N3(-0.34, -0.075, -0.94);                     // then low ahead, behind the sheet, so that the ice glows
  const UP = V(0, 1, 0);
  /* how far the ship is above the sheet, second by second: gliding, in it from 25 s, out of the far side at 42 s */
  const DEPTH = [[0, 34], [11, 24], [20, 16], [23, 13], [28, 0], [39, 0], [45, -26], [60, -40]];
  /* what each level costs: far-sky size, black-hole size, width of the galaxy picture, pieces of ice */
  const LEVELS = {
    low: { q: 0, steps: 5, cube: 256, hole: 384, milky: 1024, grains: 4000, bits: 600, drift: 300, thin: 70, detail: 2, dust: 1200 },
    mid: { q: 1, steps: 8, cube: 480, hole: 512, milky: 1536, grains: 9000, bits: 1400, drift: 650, thin: 140, detail: 3, dust: 3200 },
    high: { q: 2, steps: 12, cube: 1024, hole: 768, milky: 2048, grains: 14000, bits: 2600, drift: 1100, thin: 140, detail: 3, dust: 3200 }
  };
  const LIGHT = { sun: [[2.5, 2.25, 1.9], [3.0, 1.75, 0.75]], zen: [[0.006, 0.009, 0.016], [0.02, 0.07, 0.09]], hor: [[0.05, 0.045, 0.04], [0.30, 0.17, 0.08]], haze: [[0, 0, 0], [0, 0, 0]], amb: [[0.030, 0.038, 0.060], [0.07, 0.13, 0.15]], gnd: [[0.045, 0.035, 0.028], [0.16, 0.085, 0.040]] };
  const blend = (c, pair, k) => { const a = pair[0], b = pair[1]; c.setRGB(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k); };
  const END = W.END;

  /* ---------------- noise ---------------- */
  function noise3() {
    const n = 64, d = new Uint8Array(n * n * n); let s = 1234567;
    for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24; }
    const t = new T.Data3DTexture(d, n, n, n); t.format = T.RedFormat; t.unpackAlignment = 1; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.needsUpdate = true; return t;
  }
  /* for the ship's soot and scratches (world.js makes one only for the chapters with land of its own) */
  function noise2() {
    const n = 128, d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = (y * n + x) * 4, v = (p, q) => { const fx = x / n * p, fy = y / n * p, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, h = (m, o) => hash(m % p + q, o % p); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; }; d[k] = 255 * (v(8, 1) * 0.65 + v(32, 2) * 0.35); d[k + 1] = 255 * v(48, 3); d[k + 2] = 255 * v(16, 4); d[k + 3] = 255 * hash(x + 5, y + 9); }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  const NOISE = `
    precision highp sampler3D; uniform sampler3D uN3;
    float n3(vec3 p){ return texture(uN3, p / 64.0).r; }
    float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p.yzx * 2.07 + 11.3; a *= 0.52; } return s * 1.03; }
    float ridged(vec3 p){ float s = 0.0, a = 0.55; for (int i = 0; i < 4; i++) { float v = 1.0 - abs(2.0 * n3(p) - 1.0); s += a * v * v; p = p.zxy * 2.13 + 5.7; a *= 0.5; } return s; }`;

  /* ---------------- sky two: the far side, painted once in three layers so that they can slide past one another ---------------- */
  const NEBULA = `
    precision highp float; varying vec3 vD; uniform vec3 uCluster; uniform int uLayer; ${NOISE}
    float soft(vec3 p){ return fbm(p * 1.55 + 2.0) * 0.86 + fbm(p * 5.0 + 8.0) * 0.17 + fbm(p * 17.0) * 0.045 - 0.035; }
    /* a standing column of dust from a to b: how much of it is in front (x), and how much of its lit flank (y) */
    vec2 pillar(vec3 p, vec3 a, vec3 b, float w){ a = normalize(a); b = normalize(b); vec3 ab = b - a; float k = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
      vec3 off = p - a - ab * k; float d = length(off) + (fbm(p * 8.0) - 0.5) * 0.11 + (fbm(p * 31.0) - 0.5) * 0.018;
      float r = w * (1.2 - 0.55 * k) * (0.72 + 0.6 * n3(p * 9.0 + 3.0)) * (1.0 + 0.45 * smoothstep(0.78, 0.95, k));
      float cov = smoothstep(r, r * 0.80, d) * smoothstep(1.02, 0.94, k);
      float side = dot(off / max(length(off), 1e-4), normalize(uCluster - (a + ab * k)));
      return vec2(cov, cov * smoothstep(-0.35, 1.0, side) * smoothstep(0.25, 1.0, d / r)); }
    vec4 paint(int lay, vec3 d){
      vec3 w = vec3(fbm(d * 2.1), fbm(d * 2.1 + 5.2), fbm(d * 2.1 + 9.1)) - 0.5;
      vec3 p = normalize(d + w * 0.26);
      vec3 c2 = normalize(vec3(0.55, 0.30, 0.78)), c1 = dot(p, uCluster) > dot(p, c2) - 0.15 ? uCluster : c2;
      float far = acos(clamp(dot(p, c1), -1.0, 1.0)) + (fbm(p * 2.4 + 11.0) - 0.5) * 0.6;
      vec3 to = normalize(c1 - p * dot(c1, p));
      /* one side of the sky is full, the other left dark and quiet (the black hole stands against it) */
      float full = smoothstep(-0.45, 0.45, dot(p, normalize(vec3(0.70, -0.45, -0.15))) + (fbm(p * 1.3 + 71.0) - 0.5) * 0.9);
      vec3 col = vec3(0.0); float a = 1.0;
      if (lay == 0) {
        /* the depth of it: deep blue, a faint far band, the thin blue-green gas of the hollow, one warm glow */
        vec3 n0 = normalize(vec3(0.35, 0.9, 0.2)); float band = exp(-pow(dot(d, n0) * 2.6, 2.0));
        col = vec3(0.0085, 0.0115, 0.024) + vec3(0.006, 0.010, 0.022) * band * (0.3 + 1.4 * fbm(d * 7.0));
        float hollow = exp(-far * far * 2.2);
        col += vec3(0.006, 0.085, 0.125) * hollow * (0.35 + 1.5 * smoothstep(0.30, 0.75, fbm(p * 2.8 + w * 2.0)));
        col += vec3(0.085, 0.032, 0.012) * full * smoothstep(0.42, 0.80, fbm(p * 1.4 + 61.0)) * smoothstep(0.3, 0.8, far);
        col += vec3(0.035, 0.006, 0.020) * smoothstep(0.50, 0.80, fbm(p * 1.7 + 41.0)) * smoothstep(0.7, 1.4, far);
      } else if (lay == 1) {
        /* the walls of the hollow: a few great soft billows, lit from the cluster */
        float D = soft(p), Dl = soft(normalize(p + to * 0.09));
        float wall = smoothstep(0.34, 0.66, far) * smoothstep(1.85, 0.90, far) * full;
        float body = smoothstep(0.43, 0.68, D) * wall, lit = clamp((D - Dl) * 4.2, 0.0, 1.0), shade = exp(-max(Dl - 0.47, 0.0) * 5.0);
        float fine = fbm(p * 21.0), tooth = fbm(p * 55.0 + 4.0);
        vec3 amber = mix(vec3(0.052, 0.014, 0.012), vec3(0.62, 0.270, 0.066), clamp(shade * (0.28 + (D - 0.46) * 2.2 + (fine - 0.5) * 1.4), 0.0, 1.0)) * (0.40 + 0.80 * fine + 0.40 * tooth);
        col = (amber + vec3(1.60, 0.95, 0.40) * lit * (0.25 + 1.3 * fine * fine)) * body * 0.93; a = 1.0 - body * 0.93;
        /* a thin teal veil across the mouth of the hollow */
        float veil = smoothstep(0.48, 0.74, fbm(p * 3.0 + w * 1.6 + 17.0)) * smoothstep(1.0, 0.35, far) * smoothstep(0.10, 0.38, far);
        col += vec3(0.020, 0.205, 0.235) * veil * a * 0.75; a *= 1.0 - 0.35 * veil;
      } else {
        /* near: great pillars, dark, the flank towards the cluster rimmed with its light */
        vec2 q = pillar(p, vec3(0.56, -0.70, -0.55), vec3(0.36, 0.02, -0.93), 0.150);
        q = max(q, pillar(p, vec3(0.80, -0.62, -0.22), vec3(0.66, -0.10, -0.74), 0.125));
        q = max(q, pillar(p, vec3(0.24, -0.74, -0.63), vec3(0.14, -0.24, -0.96), 0.072));
        q = max(q, pillar(p, vec3(-0.82, -0.52, -0.26), vec3(-0.62, -0.22, -0.75), 0.070));
        q = max(q, pillar(p, vec3(-0.3, -0.8, 0.5), vec3(-0.45, -0.1, 0.89), 0.12));
        float D = fbm(p * 2.6 + 33.0) * 0.8 + fbm(p * 9.0) * 0.25;
        float clump = smoothstep(0.58, 0.80, D) * full * smoothstep(0.7, 1.2, far) * 0.55;
        float cov = max(q.x, clump), grain = fbm(p * 26.0);
        col = vec3(0.0085, 0.0048, 0.0048) * (0.5 + 1.5 * grain) * cov
          + vec3(0.115, 0.042, 0.014) * q.y * (0.2 + 2.6 * grain * grain)
          + vec3(2.3, 1.05, 0.32) * pow(q.y, 2.2) * (0.25 + 1.5 * grain)
          + vec3(0.004, 0.018, 0.026) * cov * (1.0 - q.y) * smoothstep(0.25, 0.85, fbm(p * 4.0 + 5.0));
        a = 1.0 - cov * 0.97;
      }
      return vec4(col, a);
    }
    void main(){
      vec3 d = normalize(vD); vec4 o;
      if (uLayer < 3) o = paint(uLayer, d); else { vec4 m = paint(1, d), n = paint(2, d); o = vec4(m.rgb * n.a + n.rgb, m.a * n.a); }
      gl_FragColor = vec4(sqrt(clamp(o.rgb / 4.0, 0.0, 1.0)), o.a);
    }`;

  /* ---------------- the black hole, traced once (the formulas of assets/lab/bent.js) ---------------- */
  const HOLE_TAN = 0.36;
  const HOLE_F = `
    precision highp float; varying vec2 vUv; uniform float uExit; ${NOISE}
    /* deep red to gold, the colours the coast uses for it; white only at the very hottest */
    vec3 heat(float t){ return mix(mix(vec3(0.62, 0.085, 0.014), vec3(1.12, 0.52, 0.11), smoothstep(0.2, 0.95, t)), vec3(1.0, 0.82, 0.50), smoothstep(1.15, 1.7, t)); }
    void main(){
      vec3 p = vec3(0.0, 34.0 * sin(0.15), 34.0 * cos(0.15)), f = -normalize(p), rt = vec3(1.0, 0.0, 0.0), up = cross(rt, f);
      vec2 xy = vUv * 2.0 - 1.0; vec3 v = normalize(f + (rt * xy.x + up * xy.y) * ${HOLE_TAN.toFixed(3)});
      float h2 = dot(cross(p, v), cross(p, v)), pass = 1.0; vec3 sum = vec3(0.0); bool fell = false; vec4 hit = vec4(0.0);
      for (int i = 0; i < 320; i++) {
        float r = length(p); if (r < 1.0) { fell = true; break; } if (r > 40.0 && dot(p, v) > 0.0) break;
        float s = clamp(0.085 * (r - 0.75), 0.025, 1.6); vec3 a = -1.5 * h2 * p / pow(r, 5.0), q = p; v += a * s * 0.5; p += v * s; r = length(p); v += -1.5 * h2 * p / pow(r, 5.0) * s * 0.5;
        if (q.y * p.y < 0.0) { vec3 c = mix(q, p, q.y / (q.y - p.y)); float rr = length(c.xz);
          if (rr > 2.7 && rr < 11.5) {
            float raw = atan(c.z, c.x), an = raw + 9.0 / pow(rr, 0.75);
            float n = n3(vec3(rr * 5.0, cos(an) * 6.0, sin(an) * 6.0)), fn = n3(vec3(rr * 17.0, cos(an) * 14.0, sin(an) * 14.0 + 9.0)), g = n3(vec3(rr * 1.9, cos(an) * 2.0, sin(an) * 2.0 + 4.0));
            float e = smoothstep(2.7, 3.4, rr) * smoothstep(11.5, 6.0, rr) * (0.12 + 2.2 * n * n * g * 1.7 + 0.7 * fn * fn);
            vec3 dirv = normalize(vec3(c.z, 0.0, -c.x)); float be = sqrt(0.5 / (rr - 1.0)), D = sqrt(1.0 - be * be) / (1.0 + be * dot(dirv, normalize(v))) * sqrt(1.0 - 1.0 / rr);
            float t = pow(3.0 / rr, 0.72) * D * 1.2; sum += pass * heat(t) * e * pow(D, 2.4) * 4.4 * pow(3.2 / rr, 1.25); pass *= 1.0 - 0.92 * min(e * 1.6, 1.0);
            if (hit.a == 0.0) hit = vec4(rr, cos(raw), sin(raw), smoothstep(2.7, 3.2, rr) * smoothstep(11.5, 8.0, rr));
          } }
      }
      if (fell) pass = 0.0;
      /* the thin ring of light that has been round the hole */
      if (uExit > 1.5) gl_FragColor = hit;
      else if (uExit > 0.5) { vec3 n = normalize(v); gl_FragColor = vec4(dot(n, rt), dot(n, up), dot(n, f), 1.0); }
      else gl_FragColor = vec4(sqrt(clamp(sum / 8.0, 0.0, 1.0)), pass);
    }`;

  /* how thick the ring is across it: grooves, gaps, and the small moon's gap with the wave behind it. uRing: height of the
     sheet, strength, the moon's x and z */
  const RING = `
    uniform vec4 uRing;
    float line(float x, float f, float fw, float seed){ return mix(0.5, n3(vec3(x * f, seed, 0.5)), clamp(1.5 - fw * f * 1.6, 0.0, 1.0)); }
    float slot(float x, float c, float w, float fw){ return smoothstep(-0.5, 0.5, (w - abs(x - c)) / max(fw * 1.5, w * 0.16)); }
    float ringX(float wx, float wz, float rz){
      float x = wx + rz * rz / 5200.0, dz = wz - uRing.w;
      return x + 17.0 * sin(dz * 0.045) * exp(-max(dz, 0.0) / 520.0) * smoothstep(-20.0, 40.0, dz) * exp(-abs(x - uRing.z) / 90.0);
    }
    vec2 ringAt(float x, float fw){
      float big = line(x, 0.0065, fw, 1.0), mid = line(x, 0.031, fw, 4.0), thin = line(x, 0.135, fw, 9.0), hair = line(x, 0.57, fw, 13.0);
      float d = clamp(0.62 + (big - 0.5) * 1.3 + (smoothstep(0.30, 0.70, mid) - 0.5) * 0.75 + (smoothstep(0.32, 0.68, thin) - 0.5) * 0.60 + (hair - 0.5) * 0.65, 0.0, 1.0);
      float gaps = max(max(slot(x, uRing.z, 56.0, fw), slot(x, -150.0, 17.0, fw)), max(slot(x, -420.0, 9.0, fw), slot(x, 330.0, 36.0, fw)));
      return vec2(d * (1.0 - 0.93 * gaps), big);
    }`;

  /* ---------------- the sky pass ---------------- */
  const SKY_V = `varying vec2 vXY; void main(){ vXY = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const BLOCKS = 14;
  const SKY_F = `
    precision highp float; varying vec2 vXY;
    uniform mat4 uProjInv; uniform mat3 uRot, uMilkyRot; uniform vec3 uF, uSunA, uSatSun, uSatDir, uSatN, uHoleDir, uHoleR, uHoleU, uDown;
    uniform float uTc, uPix, uEnvPass, uSatR, uHoleTan, uTime, uBend, uFar, uRimK, uAdv, uHoleOn, uSmoke, uPlanet, uRho, uDeck, uDeckK, uMist, uSize, uBack;
    uniform vec4 uBlk[${BLOCKS}]; uniform float uLow, uHaze, uStarC, uSheath;
    uniform sampler2D uLens, uMilky, uHoleC, uHoleE, uHoleD; uniform samplerCube uNeb0, uNeb1, uNeb2; ${NOISE} ${RING}
    const float PI = 3.14159265, HALF = ${R.HALF}.0, EPS = ${R.EPS.toExponential()};
    float gg(float x){ return log(1.0 + max(x, 0.0) / EPS); }
    vec2 lens(float th){
      float x, lo; if (th < uTc) { x = (1.0 - gg(uTc - th) / gg(uTc)) * (HALF - 1.0); lo = 0.0; } else { x = HALF + gg(th - uTc) / gg(PI - uTc) * (HALF - 1.0); lo = HALF; }
      float i = clamp(floor(x), lo, lo + HALF - 2.0); vec4 a = texelFetch(uLens, ivec2(int(i), 0), 0), b = texelFetch(uLens, ivec2(int(i) + 1, 0), 0);
      return normalize(mix(a.xy, b.xy, clamp(x - i, 0.0, 1.0)));
    }
    vec3 cubeDir(vec3 d){ return vec3(-d.x, d.y, d.z); }
    /* ---- stars: one possible point in each cell of a cube round the sky, drawn round in the picture whatever the bending ---- */
    uvec3 h3(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
    vec3 stars(vec3 d, vec3 ex, vec3 ey, float N, float keep, float gain, float power, float spikes, uint seed){
      vec3 a = abs(d); int f; vec2 uv;
      if (a.x >= a.y && a.x >= a.z) { f = d.x > 0.0 ? 0 : 1; uv = d.yz / a.x; } else if (a.y >= a.z) { f = d.y > 0.0 ? 2 : 3; uv = d.xz / a.y; } else { f = d.z > 0.0 ? 4 : 5; uv = d.xy / a.z; }
      vec2 cell = floor((uv * 0.5 + 0.5) * N);
      uvec3 h = h3(uvec3(uint(cell.x), uint(cell.y), uint(f) + seed * 6u)), k = h3(h + seed);
      vec3 r = vec3(h >> 8u) / 16777216.0; if (r.x > keep) return vec3(0.0);
      vec2 su = (cell + 0.18 + 0.64 * r.yz) / N * 2.0 - 1.0; float sg = (f == 0 || f == 2 || f == 4) ? 1.0 : -1.0;
      vec3 s = normalize(f < 2 ? vec3(sg, su.x, su.y) : f < 4 ? vec3(su.x, sg, su.y) : vec3(su.x, su.y, sg));
      vec3 del = s - d; float A = dot(ex, ex), B = dot(ex, ey), C = dot(ey, ey), det = max(A * C - B * B, 1e-18);
      vec2 q = vec2(dot(ex, del), dot(ey, del)), px = vec2(C * q.x - B * q.y, A * q.y - B * q.x) / det;
      vec3 r2 = vec3(k >> 8u) / 16777216.0;
      float flux = gain * (0.035 + pow(r2.x, power) * 3.0);
      float mag = clamp(uPix / sqrt(sqrt(det)), 0.45, 2.2);
      /* when a cell is squeezed below a few pixels its stars melt into a faint glow */
      float fit = smoothstep(0.75, 0.3, (sqrt(A) + sqrt(C)) * 1.6 * N * 0.5);
      float rad = 0.62 + min(flux, 3.0) * 0.20, core = exp(-dot(px, px) / (rad * rad));
      if (spikes > 0.0) { vec2 ap = abs(px); core += spikes * (exp(-ap.y * ap.y * 1.6 - ap.x * 0.16) + exp(-ap.x * ap.x * 1.6 - ap.y * 0.16)) * 0.22 + spikes * 0.05 * exp(-dot(px, px) * 0.02); }
      vec3 tint = r2.y < 0.22 ? vec3(1.0, 0.66, 0.40) : r2.y < 0.5 ? vec3(1.0, 0.90, 0.72) : r2.y < 0.8 ? vec3(0.95, 0.97, 1.0) : vec3(0.62, 0.77, 1.0);
      return tint * (flux * mag * core * fit + (1.0 - fit) * keep * gain * 0.018);
    }
    float bandOf(float r){
      float ring = 0.16 * smoothstep(1.23, 1.27, r) * step(r, 1.52) + step(1.52, r) * step(r, 1.95) * (0.82 + 0.18 * n3(vec3(r * 40.0))) + step(2.02, r) * smoothstep(2.28, 2.24, r) * 0.6;
      return ring * (0.55 + 0.9 * n3(vec3(r * 95.0, 1.0, 2.0)) * n3(vec3(r * 27.0, 3.0, 5.0)) * 1.7);
    }
    /* Saturn: a globe and its rings, far off in sky one */
    vec4 saturn(vec3 d){
      if (dot(d, uSatDir) < cos(min(uSatR * 2.6, 1.5))) return vec4(0.0);
      float D = 1.0 / sin(uSatR), b = dot(d, uSatDir) * D, disc = b * b - (D * D - 1.0), ts = b - sqrt(max(disc, 0.0));
      vec3 C = uSatDir * D; vec4 o = vec4(0.0);
      if (disc > -0.05) {
        vec3 n = normalize(d * ts - C); float lat = dot(n, uSatN) + (n3(n * 9.0) - 0.5) * 0.022 + (n3(n * 34.0) - 0.5) * 0.006;
        /* belts and zones of several widths, and the blue-grey haze over the pole */
        vec3 col = mix(vec3(0.40, 0.25, 0.12), vec3(0.86, 0.70, 0.44), smoothstep(0.32, 0.68, n3(vec3(lat * 15.0, 2.0, 7.0)) * 0.6 + n3(vec3(lat * 47.0, 5.0, 1.0)) * 0.4));
        col = mix(col, vec3(0.93, 0.82, 0.60), exp(-lat * lat * 90.0) * 0.6); col *= 0.86 + 0.28 * n3(vec3(lat * 130.0, n3(n * 19.0) * 0.9, 4.0));
        col = mix(col, vec3(0.34, 0.31, 0.27), smoothstep(0.50, 0.78, abs(lat))); col = mix(col, vec3(0.17, 0.26, 0.36), smoothstep(0.74, 0.95, abs(lat)));
        float sun = dot(n, uSatSun), k = -dot(n, uSatN) / dot(uSatSun, uSatN), sh = 1.0; if (k > 0.0) sh = 1.0 - 0.92 * clamp(bandOf(length(n + uSatSun * k)) * 1.2, 0.0, 1.0);
        float limb = max(dot(n, -d), 0.0);
        col *= smoothstep(-0.06, 0.62, sun) * sh * 1.05 * (0.55 + 0.45 * sqrt(limb)) + 0.010; col += vec3(0.30, 0.34, 0.42) * pow(1.0 - limb, 4.0) * smoothstep(-0.05, 0.4, sun) * 0.45;
        o = vec4(col, smoothstep(0.0, D * uPix * 2.0, disc));
      }
      float den = dot(d, uSatN), tr = dot(C, uSatN) / den; vec3 q = d * tr - C; float rr = length(q);
      if (tr > 0.0 && rr > 1.2 && rr < 2.3 && (disc <= 0.0 || tr < ts)) {
        float a = clamp(bandOf(rr), 0.0, 1.0), bq = dot(q, uSatSun), sh = (bq < 0.0 && dot(q, q) - bq * bq < 1.0) ? 0.05 : 1.0;
        vec3 col = mix(vec3(0.34, 0.27, 0.20), vec3(0.88, 0.79, 0.63), n3(vec3(rr * 17.0, 8.0, 1.0))) * (0.28 + 0.62 * abs(dot(uSatSun, uSatN)) + 0.3 * pow(max(dot(d, uSatSun), 0.0), 8.0)) * sh;
        o = vec4(mix(o.rgb, col, a), o.a + a * (1.0 - o.a));
      }
      return o;
    }
    /* the ring we glide over, seen as a flat sheet far off; near the ship it gives way to the pieces themselves */
    vec3 sheet(vec3 n, vec3 behind){
      float h = cameraPosition.y - uRing.x;
      float ay = max(abs(n.y), 1e-4), t = abs(h) / ay; vec3 p = n * t; float wx = cameraPosition.x + p.x, wz = cameraPosition.z + p.z;
      vec3 col = behind; vec2 az = normalize(uSunA.xz + vec2(1e-4, 0.0));
      if (n.y * h < 0.0) {
        float x = ringX(wx, wz, p.z), fw = min(fwidth(x), 400.0);
        vec2 r = ringAt(x, fw); float dens = r.x;
        float under = step(h, 0.0), lit = 0.16 + 0.95 * abs(uSunA.y), thru = pow(max(dot(n, uSunA), 0.0), 3.0);
        vec3 ice = mix(vec3(0.10, 0.075, 0.058), vec3(0.74, 0.65, 0.50), dens * dens * (0.55 + 0.6 * r.y));
        ice = mix(ice, ice * vec3(0.78, 0.90, 1.18), smoothstep(0.55, 0.25, r.y));
        ice *= lit * 1.2;
        /* lit from behind: thin parts glow blue-white, thick ones go dark */
        ice += vec3(0.36, 0.56, 0.95) * thru * uHaze * dens * (1.25 - dens) * 1.6 + vec3(1.0, 0.78, 0.5) * thru * (1.0 - dens) * 0.30;
        ice *= mix(1.0, 0.55 + 0.45 * dens, under);
        /* the shadows of the blocks, long under a low Sun */
        for (int i = 0; i < ${BLOCKS}; i++) { if (uBlk[i].w <= 0.0) continue; vec3 q = uBlk[i].xyz - cameraPosition - p; float along = dot(q, uSunA); if (along <= 0.0) continue; float m = length(q - uSunA * along); ice *= 1.0 - 0.7 * smoothstep(uBlk[i].w * 1.25, uBlk[i].w * 0.55, m) * smoothstep(520.0, 160.0, along); }
        /* and of all that lies up-Sun, as streaks across */
        float across = dot(vec2(wx, wz), vec2(-az.y, az.x));
        ice *= 1.0 - 0.6 * uHaze * smoothstep(0.50, 0.68, n3(vec3(across * 0.055, dot(vec2(wx, wz), az) * 0.003, 31.0))) * smoothstep(3000.0, 200.0, t);
        float alpha = clamp(dens * 1.2, 0.0, 0.97) * smoothstep(16000.0, 1500.0, t) * smoothstep(0.0, 0.006, ay) * smoothstep(45.0, 240.0, t);
        col = mix(col, ice, alpha);
      }
      /* the bright haze of fine grains, thickest looking along the sheet */
      float along = exp(-ay * 22.0) * exp(-abs(h) / 60.0) + uHaze * 0.55 * exp(-ay * 6.0) * exp(-abs(h) / 14.0);
      if (along > 0.004) {
        float toSun = pow(max(dot(n, uSunA), 0.0), 3.0), a2 = atan(n.x, -n.z);
        float wisp = 0.55 + 0.9 * n3(vec3(a2 * 9.0, n.y * 60.0 + h * 0.05, cameraPosition.z * 0.004));
        float rays = 1.0 - 0.55 * uHaze * smoothstep(0.48, 0.70, n3(vec3((a2 - atan(az.x, -az.y)) * 16.0 / (0.25 + abs(n.y) * 3.0), 3.0, 7.0)));
        vec3 haze = mix(vec3(0.20, 0.17, 0.14), vec3(0.42, 0.60, 0.98), toSun) * (0.55 + 1.2 * toSun * uHaze) * wisp * rays;
        col = mix(col, haze, clamp(along * 0.62, 0.0, 0.85));
      }
      return mix(behind, col, uRing.y);
    }
    vec3 skyOne(vec3 d, vec3 ex, vec3 ey, float flatK){
      vec3 q = uMilkyRot * d, qx = uMilkyRot * ex, qy = uMilkyRot * ey;
      vec2 t = vec2(atan(q.z, q.x) * 0.15915494 + 0.5, asin(clamp(q.y, -1.0, 1.0)) * 0.31830989 + 0.5);
      float w = max(q.x * q.x + q.z * q.z, 1e-4), cl = sqrt(w);
      vec2 gx = vec2((q.x * qx.z - q.z * qx.x) / w * 0.15915494, qx.y / cl * 0.31830989), gy = vec2((q.x * qy.z - q.z * qy.x) / w * 0.15915494, qy.y / cl * 0.31830989);
      /* read softer than the screen: the picture gives the soft band and its dust, the stars are drawn sharp below */
      float soften = 1.5 * (1.0 + 10.0 * flatK);
      vec3 pic = textureGrad(uMilky, t, gx * soften, gy * soften).rgb; pic *= pic;
      float lum = dot(pic, vec3(0.3, 0.55, 0.15));
      /* the band: thin and soft, pale gold towards the heart of the galaxy (behind the wormhole) and cool blue away from it,
         a dark rift down its middle; the picture gives its patchiness */
      vec3 pole = normalize(vec3(0.492, 0.851, 0.072)), heart = normalize(vec3(-0.192, 0.192, -0.962));
      vec3 warp = vec3(fbm(d * 3.0), fbm(d * 3.0 + 5.0), fbm(d * 3.0 + 9.0)) - 0.5;
      float off = dot(normalize(d + warp * 0.22), pole), gold = smoothstep(0.35, 0.96, max(dot(d, heart), dot(d, vec3(0.36, -0.06, 0.93))) + warp.x * 0.3);
      float wide = 0.10 + 0.09 * gold, env = exp(-off * off / (wide * wide));
      float clot = smoothstep(0.32, 0.72, fbm(d * 11.0 + warp * 2.0)), lane = fbm(d * 17.0 + warp * 5.0 + 3.0);
      float rift = exp(-pow((off + 0.018 + warp.y * 0.07) / 0.032, 2.0)) * smoothstep(0.34, 0.56, fbm(d * 8.0 + 21.0));
      float glow = env * (0.30 + 0.70 * clot) * (0.55 + 0.9 * smoothstep(0.01, 0.22, lum)) * (0.016 + (0.040 + 0.135 * uBack) * gold);
      glow *= (1.0 - 0.85 * rift) * (1.0 - 0.6 * smoothstep(0.52, 0.68, lane));
      vec3 hue = mix(vec3(0.26, 0.66, 2.05), vec3(1.62, 1.05, 0.40), gold);
      vec3 c = vec3(0.0088, 0.0118, 0.0228) + glow * hue + vec3(0.004, 0.009, 0.022) * exp(-off * off * 12.0) * (0.5 + clot) + vec3(0.020, 0.022, 0.030) * smoothstep(0.03, 0.30, lum) * (1.0 - env);
      if (uEnvPass > 0.5) return c;
      float thick = env * (0.4 + 0.6 * clot) * (1.0 - 0.7 * rift), calm = 1.0 - flatK;
      #if QUAL > 0
      c += stars(d, ex, ey, 210.0, 0.08 + 0.50 * thick, 0.26, 5.0, 0.0, 1u) * calm;
#endif
      c += (stars(d, ex, ey, 74.0, 0.20 + 0.3 * thick, 0.75, 7.0, 0.0, 2u) + stars(d, ex, ey, 17.0, 0.045, 1.6, 2.5, 0.8, 3u)) * calm;
      vec4 s = saturn(d); c = mix(c, s.rgb, s.a);
      float su = max(dot(d, uSunA), 0.0); c += vec3(1.0, 0.93, 0.82) * (smoothstep(0.99996, 0.99999, su) * 14.0 + pow(su, 900.0) * 0.5 + pow(su, 60.0) * 0.025);
      return c;
    }
    vec4 layer(samplerCube s, vec3 d, float push, float lod){ vec4 t = textureLod(s, cubeDir(normalize(d + uHoleDir * push * uAdv)), lod); return vec4(t.rgb * t.rgb * 4.0, t.a); }
    vec3 nebula(vec3 d, float lod){
      vec3 c = layer(uNeb0, d, 0.03, lod).rgb; vec4 m;
#if QUAL > 0
      m = layer(uNeb1, d, 0.11, lod); c = c * m.a + m.rgb;
#endif
      m = layer(uNeb2, d, 0.20, lod); return c * m.a + m.rgb;
    }
    vec3 skyTwo(vec3 d, vec3 ex, vec3 ey, float s1, float flatK){
      /* the black hole bends what is behind it, and its disc stands in front */
      vec3 glow = vec3(0.0), bg = d; float pass = 1.0, cz = dot(d, uHoleDir);
      if (cz > 0.6 && uHoleOn > 0.0) {
        vec2 uv = vec2(dot(d, uHoleR), dot(d, uHoleU)) / cz / uHoleTan; float e = max(abs(uv.x), abs(uv.y));
        if (e < 1.0) {
          vec2 at = uv * 0.5 + 0.5; vec4 h = texture(uHoleC, at), on = texture(uHoleD, at);
          vec3 x = texture(uHoleE, at).xyz, out_ = normalize(uHoleR * x.x + uHoleU * x.y + uHoleDir * x.z);
          bg = normalize(mix(d, mix(out_, d, smoothstep(0.62, 0.98, length(uv))), uHoleOn));
          float fade = smoothstep(1.0, 0.82, length(uv)) * uHoleOn;
          glow = h.rgb * h.rgb * 8.0 * fade; pass = mix(1.0, h.a, smoothstep(1.0, 0.9, e) * uHoleOn);
          /* knots and streaks that go round, faster nearer in (two copies cross-faded, so they never wind up) */
          if (on.a > 0.01) { float a0 = atan(on.z, on.y), rr = max(on.x, 2.7), w = 9.0 / pow(rr, 1.5), m = 0.0;
            for (int i = 0; i < 2; i++) { float ph = fract(uTime / 5.0 + float(i) * 0.5), a = a0 + 9.0 / pow(rr, 0.75) + w * ph * 5.0; m += (1.0 - abs(2.0 * ph - 1.0)) * (n3(vec3(rr * 3.2 + float(i) * 11.0, cos(a) * 4.0, sin(a) * 4.0)) * 0.65 + n3(vec3(rr * 9.0, cos(a) * 11.0, sin(a) * 11.0)) * 0.35); }
            glow *= mix(1.0, 0.25 + 2.6 * m * m, on.a * 0.9); }
        }
      }
      /* squeezed sky is read from a small copy, evenly in every direction, so that it turns to a smooth glow and not to rings */
      float lod = clamp(log2(s1 * uSize / 1.57) - 1.1, 0.0, 8.0);
      vec3 c = nebula(bg, lod + 2.6 * flatK);
      if (uEnvPass > 0.5) return glow + c * pass;
      float lum = dot(c, vec3(0.3, 0.55, 0.15)), clear = 0.4 + 0.6 * smoothstep(0.0, 0.03, lum), calm = 1.0 - flatK;
      #if QUAL > 0
      c += stars(bg, ex, ey, 230.0, 0.24, 0.20, 5.0, 0.0, 11u) * clear * calm;
#endif
      c += (stars(bg, ex, ey, 80.0, 0.30, 0.60, 7.0, 0.0, 12u) + stars(bg, ex, ey, 19.0, 0.05, 1.9, 2.0, 1.0, 13u)) * calm;
      /* the young cluster at the heart of the golden cloud, and its light where nothing dark stands before it */
      float toC = dot(bg, normalize(vec3(0.14, 0.03, -0.99))), cl = pow(max(toC, 0.0), 110.0) * uStarC;
      if (cl > 0.02) {
        float near = 1.0 - min(toC, 1.0);
        c += (vec3(0.80, 0.78, 0.70) * exp(-near * 140.0) * 0.20 + vec3(0.55, 0.72, 1.0) * exp(-near * 900.0) * 0.8) * uStarC * smoothstep(0.004, 0.03, lum);
#if QUAL > 0
        c += (stars(bg, ex, ey, 95.0, 0.55 * cl, 1.3, 3.0, 0.5, 14u) + stars(bg, ex, ey, 160.0, 0.6 * cl, 0.6, 4.0, 0.0, 15u)) * calm;
#endif
      }
      return (glow + c * pass) * uFar;
    }
    /* the second world from above: sea, land, weather and the line of dawn */
    float fb(vec3 p){ return fbm(p) ; }
    vec3 planet(vec3 n, vec3 behind){
      float D = 1.0 / sin(uRho), b = dot(n, uDown) * D, disc = b * b - (D * D - 1.0);
      vec3 sun = normalize(vec3(-0.62, 0.40, -0.66));
      if (disc <= 0.0 || b <= 0.0) {
        /* the Sun itself, just over the edge of the world */
        float el = uRho - 1.107 + 0.075, toS = max(dot(n, normalize(vec3(-0.42, sin(el), -cos(el)))), 0.0);
        behind += vec3(1.0, 0.84, 0.60) * (smoothstep(0.99990, 0.99996, toS) * 9.0 + pow(toS, 700.0) * 0.8 + pow(toS, 60.0) * 0.16 + pow(toS, 8.0) * 0.035);
        /* air at the limb */
        float miss = sqrt(max(D * D - b * b, 0.0)) - 1.0; vec3 edge = normalize(n * max(b, 0.0) - uDown * D);
        float day = dot(edge, sun), a = exp(-max(miss, 0.0) / 0.018) * smoothstep(0.0, 0.6, b / D);
        vec3 air = mix(vec3(1.0, 0.36, 0.10), vec3(0.16, 0.42, 1.0), smoothstep(0.0, 0.42, day)) * smoothstep(-0.22, 0.12, day);
        return behind + air * a * 0.9 + vec3(0.5, 0.75, 1.0) * exp(-abs(miss) / 0.003) * smoothstep(-0.1, 0.3, day) * 0.7;
      }
      vec3 P = normalize(n * (b - sqrt(disc)) - uDown * D);
      /* the ground slides past underneath */
      float a = uTime * 0.006, ca = cos(a), sa = sin(a); vec3 q = vec3(P.x, ca * P.y - sa * P.z, sa * P.y + ca * P.z);
      float land = fb(q * 2.6 + 4.0) + (fb(q * 11.0) - 0.5) * 0.28 + (fb(q * 47.0) - 0.5) * 0.10;
      vec3 sea = mix(vec3(0.006, 0.040, 0.095), vec3(0.012, 0.095, 0.150), fb(q * 6.0 + 21.0));
      vec3 soil = mix(vec3(0.060, 0.085, 0.028), vec3(0.230, 0.150, 0.070), smoothstep(0.35, 0.7, fb(q * 8.0 + 31.0))) * (0.6 + 0.9 * fb(q * 63.0));
      float isLand = smoothstep(0.545, 0.56, land);
      vec3 col = mix(sea, soil, isLand); col = mix(col, vec3(0.05, 0.19, 0.20), smoothstep(0.515, 0.545, land) * (1.0 - isLand) * 0.7);
      vec3 w = vec3(fb(q * 3.0), fb(q * 3.0 + 7.0), fb(q * 3.0 + 13.0)) - 0.5;
      float cloud = smoothstep(0.50, 0.74, fb(q * 5.0 + w * 2.4 + 51.0) + (fb(q * 23.0 + w * 3.0) - 0.5) * 0.42 + (fb(q * 97.0) - 0.5) * 0.16);
      float cs = smoothstep(0.50, 0.74, fb((q + sun * 0.006) * 5.0 + w * 2.4 + 51.0) + (fb((q + sun * 0.006) * 23.0 + w * 3.0) - 0.5) * 0.42);
      float ndl = dot(P, sun), day = smoothstep(-0.06, 0.40, ndl); vec3 sc = mix(vec3(1.5, 0.52, 0.16), vec3(1.15, 1.08, 1.0), smoothstep(0.02, 0.45, ndl));
      vec3 lit = col * (sc * day * (1.0 - 0.6 * cs) + vec3(0.010, 0.016, 0.035));
      float gl = pow(max(dot(reflect(n, P), sun), 0.0), 60.0);
      lit += sc * gl * (1.0 - isLand) * day * 1.6 * (0.5 + fb(q * 140.0));
      lit = mix(lit, vec3(0.62) * sc * day * (0.75 + 0.5 * fb(q * 41.0)) + vec3(0.008, 0.011, 0.022), cloud * 0.93);
      float graze = 1.0 - max(dot(P, -n), 0.0);
      vec3 air = mix(vec3(0.75, 0.28, 0.10), vec3(0.16, 0.34, 0.72), smoothstep(0.02, 0.40, ndl)) * smoothstep(-0.2, 0.2, ndl);
      return mix(lit, air, clamp(pow(graze, 2.6) * 0.92 + 0.05, 0.0, 1.0));
    }
    /* the cloud deck we come down through: heaps with a shape, lit warm on one side and violet in shade, then the grey inside */
    float billow(vec2 x){
      float f = n3(vec3(x * 0.0065, 1.0)) * 0.68 + n3(vec3(x * 0.019, 5.0)) * 0.32, puff = abs(2.0 * n3(vec3(x * 0.047, 9.0)) - 1.0);
      return smoothstep(0.34, 0.72, f) * (115.0 + 75.0 * puff * puff);
    }
    vec3 deck(vec3 n, vec3 col){
      if (uDeckK > 0.0 && (n.y < -0.002 || uDeck < 150.0)) {
        float down = -n.y, t0 = uDeck > 165.0 ? (uDeck - 165.0) / max(down, 0.002) : 0.0, floorT = down > 0.0 ? uDeck / max(down, 0.002) : 1e5, t1 = min(floorT, t0 + 1500.0);
        /* far off, the heaps run together into one bank that fades into the horizon */
        if (down > 0.0 && uDeck > 0.0) col = mix(col, mix(vec3(0.42, 0.30, 0.40), vec3(0.50, 0.33, 0.33), n3(vec3(n.x / (down + 0.03) * 2.0, n.z / (down + 0.03) * 2.0, 4.0))), uDeckK * smoothstep(0.0, 0.05, down));
        if (t0 < min(t1, 4000.0)) {
          float t = t0, clear = 1.0, far = 0.0, dt = (t1 - t0) / float(STEPS); vec3 sum = vec3(0.0);
          float j = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.0058))));
          for (int i = 0; i < STEPS; i++) {
            float step_ = max(dt * (0.4 + 1.2 * float(i) / float(STEPS)), 9.0), at = t + step_ * (0.40 + 0.2 * j); t += step_;
            vec2 x = cameraPosition.xz + n.xz * at; float y = uDeck + n.y * at, H = billow(x), rough = (n3(vec3(x * 0.055, y * 0.075)) - 0.5) * 46.0;
            float a = smoothstep(-18.0, 34.0, H - y + rough) * clamp(step_ / 26.0, 0.0, 1.0);
            if (a > 0.01) {
              float lit = clamp(0.40 + (H - billow(x + vec2(-30.0, -20.0))) / 42.0 + rough / 70.0, 0.0, 1.0), high = clamp((y - H + 60.0) / 70.0, 0.0, 1.0) * clamp(y / 110.0 + 0.25, 0.0, 1.0);
              vec3 c = mix(vec3(0.075, 0.052, 0.165), vec3(1.10, 0.62, 0.36), lit * lit * (3.0 - 2.0 * lit)) * (0.45 + 0.75 * high) + vec3(0.34, 0.22, 0.16) * high * high * lit;
              sum += c * a * clear; far += at * a * clear; clear *= 1.0 - a; if (clear < 0.04) break;
            }
          }
          if (floorT < t0 + 1500.0) { vec2 x = cameraPosition.xz + n.xz * floorT; vec3 c = mix(vec3(0.10, 0.075, 0.20), vec3(0.34, 0.22, 0.30), n3(vec3(x * 0.012, 3.0))); sum += c * clear; far += floorT * clear; clear = 0.0; }
          float a = 1.0 - clear;
          if (a > 0.001) { float d = far / a; col = mix(col, mix(sum / a, vec3(0.42, 0.30, 0.40), 1.0 - exp(-d / 2400.0)), a * uDeckK * smoothstep(4000.0, 1600.0, d)); }
        }
      }
      if (uMist > 0.0) {
        float r = length(vXY), an = atan(vXY.y, vXY.x);
        float puff = fbm(vec3(vXY * 3.0 / (0.35 + r), uTime * 2.2)) + (fbm(vec3(vXY * 9.0 / (0.35 + r), uTime * 3.6)) - 0.5) * 0.35, rush = n3(vec3(cos(an) * 9.0, sin(an) * 9.0, r * 3.0 - uTime * 9.0));
        vec3 m = mix(vec3(0.13, 0.10, 0.22), vec3(0.86, 0.62, 0.48), smoothstep(0.30, 0.70, puff + n.y * 0.35)) + vec3(0.20, 0.17, 0.16) * smoothstep(0.55, 0.9, rush) * r;
        col = mix(col, m, clamp(uMist * (0.30 + 2.6 * smoothstep(0.30, 0.68, puff)), 0.0, 1.0));
      }
      return col;
    }
    void main(){
      vec4 pv = uProjInv * vec4(vXY, 1.0, 1.0); vec3 n = normalize(uRot * (pv.xyz / pv.w));
      float cz = dot(n, uF); vec3 side = n - uF * cz; float sl = length(side); side /= max(sl, 1e-6);
      float th = atan(sl, cz), edge = fwidth(th);
      bool far = th < uTc;
      vec3 d = n;
      float bend = far ? 1.0 : uBend * mix(1.0, smoothstep(uTc * 2.0 + 0.30, uTc * 1.3 + 0.10, th), uLow);
      if (bend > 0.0) { vec2 cs = lens(th); d = normalize((far ? uF : -uF) * cs.x + side * cs.y); if (bend < 0.999) d = normalize(mix(n, d, bend)); }
      vec3 ex = dFdx(d), ey = dFdy(d);
      /* how much sky this pixel covers, the long way (s1) and the short way (s2) */
      float A = dot(ex, ex), B = dot(ex, ey), C = dot(ey, ey), mid = 0.5 * (A + C), dev = sqrt(0.25 * (A - C) * (A - C) + B * B);
      float s1 = sqrt(mid + dev), s2 = sqrt(max(mid - dev, 0.0));
      float flatK = smoothstep(2.2, 9.0, s1 / max(s2, uPix * 0.3)) * smoothstep(1.5, 4.0, s1 / uPix);
      /* across the rim the two skies meet: the slopes there mean nothing */
      float most = uPix * 14.0, lx = length(ex), ly = length(ey); if (lx > most) ex *= most / lx; if (ly > most) ey *= most / ly;
      if (lx < uPix * 0.02) ex = dFdx(n); if (ly < uPix * 0.02) ey = dFdy(n);
      vec3 col = far ? skyTwo(d, ex, ey, s1, flatK) : skyOne(d, ex, ey, flatK);
      float mixEdge = uTc > 0.0 ? clamp(0.5 - (th - uTc) / max(edge, 1e-5), 0.0, 1.0) : 0.0;
      if (mixEdge > 0.02 && mixEdge < 0.98 && uEnvPass < 0.5) {
        vec2 o = lens(far ? uTc + edge : uTc - edge); vec3 e = normalize((far ? -uF : uF) * o.x + side * o.y);
        vec3 other = far ? skyOne(e, ex, ey, 1.0) : skyTwo(e, ex, ey, uPix * 40.0, 1.0); col = mix(col, other, far ? 1.0 - mixEdge : mixEdge);
      }
      /* the thin ring of light at the edge of the ball, and its soft glow */
      if (uTc > 0.0 && uEnvPass < 0.5) {
        float w = max(edge * 1.15, uTc * 0.004), off = th - uTc, run = 0.75 + 0.5 * n3(vec3(side * 5.0 + uTime * 0.12));
        col += vec3(1.0, 0.86, 0.62) * exp(-off * off / (w * w)) * uRimK * run;
        col += mix(vec3(0.16, 0.30, 0.52), vec3(0.50, 0.34, 0.18), step(off, 0.0)) * exp(-abs(off) / (min(uTc, 0.8) * 0.10 + 0.008)) * uRimK * 0.16;
      }
      if (uRing.y > 0.0 && uEnvPass < 0.5) col = sheet(n, col);
      /* in the cabin the hot gas is seen licking up past the windows */
      if (uSheath > 0.001) { float e = smoothstep(0.22, 1.05, length(vXY * vec2(0.85, 1.0)) + 0.25 * max(-vXY.y, 0.0)), f = fbm(vec3(vXY.x * 3.0, vXY.y * 2.0 - uTime * 4.5, uTime * 0.7)), k = e * smoothstep(0.38, 0.62, f) * 1.8 * uSheath;
        col = mix(col, mix(vec3(1.7, 0.35, 0.62), vec3(2.2, 1.6, 0.8), smoothstep(0.55, 0.75, f)), clamp(k, 0.0, 0.85)) + vec3(0.5, 0.12, 0.22) * e * uSheath * 0.35; }
      if (uPlanet > 0.0) col = mix(col, planet(n, col), uPlanet);
      if (uDeckK > 0.0 || uMist > 0.0) col = deck(n, col);
      /* the smoke of the world just left, thinning */
      if (uSmoke > 0.0) { float r = length(vXY); vec3 q = vec3(vXY * 2.6 / (0.55 + 0.6 * r + 0.8 * (1.0 - uSmoke)), uTime * 0.35);
        float f = fbm(q * 2.0) + (fbm(q * 7.0 + 3.0) - 0.5) * 0.45, up = fbm(q * 2.0 + vec3(-0.10, -0.22, 0.0)) + (fbm(q * 7.0 + 3.0 + vec3(-0.35, -0.75, 0.0)) - 0.5) * 0.45;
        float k = clamp(uSmoke * 1.9 - 0.45 + (f - 0.5) * 2.6, 0.0, 1.0), lit = clamp((up - f) * 3.5 + 0.25, 0.0, 1.0);
        vec3 smoke = mix(vec3(0.010, 0.006, 0.008), vec3(0.085, 0.045, 0.038), smoothstep(0.35, 0.75, f)) + vec3(0.55, 0.14, 0.025) * lit * lit * smoothstep(0.7, -1.0, vXY.y);
        col = mix(col, smoke, k); }
      if (uEnvPass > 0.5) { gl_FragColor = vec4(sqrt(clamp(col / 4.0, 0.0, 1.0)), 1.0); return; }
      col += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.0016;
      gl_FragColor = vec4(max(col, 0.0), 1.0);${END}
    }`;

  /* ---------------- things near the ship ---------------- */
  /* light for them: the key, and the sky round about from the small cube */
  const LIT = `
    uniform samplerCube uEnv; uniform vec3 uSunDir, uSunCol, uRingUp; uniform float uTime;
    vec3 env(vec3 d, float l){ vec3 s = textureLod(uEnv, vec3(-d.x, d.y, d.z), l).rgb; return s * s * 4.0; }`;
  const ICE_V = `
    attribute vec4 aSpin; attribute float aFr; varying vec3 vP, vN, vL; varying float vF;
    mat3 turn(vec3 a, float t){ float c = cos(t), s = sin(t); vec3 k = a * (1.0 - c);
      return mat3(c + k.x * a.x, k.x * a.y + s * a.z, k.x * a.z - s * a.y, k.y * a.x - s * a.z, c + k.y * a.y, k.y * a.z + s * a.x, k.z * a.x + s * a.y, k.z * a.y - s * a.x, c + k.z * a.z); }
    uniform float uTime;
    void main(){ mat3 m = turn(normalize(aSpin.xyz), uTime * aSpin.w); mat4 I = modelMatrix * instanceMatrix; vec3 c = I[3].xyz, q = mat3(I) * (m * position); vP = c + q; vL = position * length(I[0].xyz); vN = normalize(mat3(I) * (m * normal)); vF = aFr; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`;
  const ICE_F = `
    precision highp float; varying vec3 vP, vN, vL; varying float vF; ${LIT} ${NOISE}
    void main(){
      vec3 V = normalize(cameraPosition - vP);
      vec3 q = vL * 2.1; float a = n3(q * 0.55), b = n3(q.yzx * 1.6 + 7.0), c = n3(q.zxy * 13.0 + 3.0);
      vec3 flat_ = normalize(cross(dFdx(vP), dFdy(vP)));
      vec3 N = normalize(mix(normalize(vN), flat_, 0.22 + 0.45 * vF) + (vec3(a, b, n3(q * 3.1 + 11.0)) - 0.5) * (0.55 - 0.40 * vF) + (vec3(c, n3(q * 11.0 + 5.0), n3(q * 12.0 + 29.0)) - 0.5) * 0.22);
      /* white frost lies on top; fresh faces and hollows are clear blue */
      float frost = smoothstep(-0.55, 0.75, N.y + (b - 0.5) * 0.7 + (a - 0.5) * 0.5) * (1.0 - vF);
      vec3 clear = mix(vec3(0.15, 0.27, 0.40), vec3(0.40, 0.55, 0.68), smoothstep(0.30, 0.72, a));
      vec3 alb = mix(clear, vec3(0.80, 0.84, 0.88), clamp(frost * 0.92 + smoothstep(0.66, 0.90, b) * 0.2, 0.0, 1.0)) * (0.94 + 0.12 * c);
      float nd = dot(N, uSunDir), wrap = max(nd * 0.62 + 0.38, 0.0), fr = pow(1.0 - max(dot(N, V), 0.0), 2.4), back = pow(max(dot(-V, uSunDir), 0.0), 3.0);
      vec3 r = reflect(-V, N);
      vec3 col = alb * (uSunCol * wrap * wrap * 0.46 + uRingUp * (0.55 - 0.45 * N.y) + env(N, 5.0) * 1.5 + 0.012);
      /* light coming through, most at thin edges and against the Sun */
      col += vec3(0.24, 0.55, 0.95) * uSunCol.g * (back * (0.05 + 1.1 * fr) + fr * 0.08) * (0.7 + 0.6 * a);
      col += alb * vec3(0.30, 0.27, 0.23) * pow(max(dot(N, vec3(-0.64, 0.60, 0.48)), 0.0), 1.5) * step(0.001, uRingUp.r);
      col += env(r, 2.0) * (0.06 + 0.7 * fr) + uSunCol * pow(max(dot(r, uSunDir), 0.0), mix(24.0, 160.0, vF)) * (0.18 + 1.8 * vF) * (0.3 + c);
      gl_FragColor = vec4(col, 1.0);${END}
    }`;
  /* three shapes of broken ice: a lumpy ball, worn smooth, with a few flat faces where it broke */
  function iceGeometry(detail, seed) {
    const t = (1 + Math.sqrt(5)) / 2, P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((v) => { const l = Math.hypot(...v); return v.map((x) => x / l); });
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let d = 0; d < detail; d++) {
      const seen = new Map(), mid = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (!seen.has(k)) { const v = [0, 1, 2].map((i) => P[a][i] + P[b][i]), l = Math.hypot(...v); seen.set(k, P.push(v.map((x) => x / l)) - 1); } return seen.get(k); }, next = [];
      for (const [a, b, c] of F) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); next.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
      F = next;
    }
    const value = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = [x - i, y - j, z - k].map((v) => v * v * (3 - 2 * v)), h = (a, b, c) => hash(i + a + 17 * (k + c), j + b + seed); const mix = (a, b, w) => a + (b - a) * w; return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), f[0]), mix(h(0, 1, 0), h(1, 1, 0), f[0]), f[1]), mix(mix(h(0, 0, 1), h(1, 0, 1), f[0]), mix(h(0, 1, 1), h(1, 1, 1), f[0]), f[1]), f[2]); };
    const cuts = [0, 1, 2, 3].map((k) => { const n = [hash(k, seed + 1) - 0.5, hash(k, seed + 2) - 0.5, hash(k, seed + 3) - 0.5], l = Math.hypot(...n); return { n: n.map((v) => v / l), d: 0.60 + 0.22 * hash(k, seed + 4) }; });
    const pos = new Float32Array(P.length * 3), fr = new Float32Array(P.length);
    P.forEach((v, i) => {
      const k = 1 + 0.62 * (value(v[0] * 1.6 + 9, v[1] * 1.6 + 9, v[2] * 1.6 + 9) - 0.5) + 0.22 * (value(v[0] * 4 + 9, v[1] * 4 + 9, v[2] * 4 + 9) - 0.5);
      const p = v.map((x) => x * k);
      for (const c of cuts) { const over = p[0] * c.n[0] + p[1] * c.n[1] + p[2] * c.n[2] - c.d; if (over > 0) { for (let a = 0; a < 3; a++) p[a] -= c.n[a] * over * 0.96; fr[i] = Math.min(1, fr[i] + over * 14); } }
      pos.set(p, i * 3);
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aFr", new T.BufferAttribute(fr, 1)); g.setIndex(F.flat()); g.computeVertexNormals(); return g;
  }
  /* the pieces of the ring round the ship: fixed in space (each comes round again as we move on), thick where the ring is */
  const BIT_V = (points) => `precision highp float; precision highp sampler3D; attribute vec4 aD; uniform sampler3D uN3; uniform float uTime, uPx; uniform vec3 uBox, uSunDir;
    float n3(vec3 p){ return texture(uN3, p / 64.0).r; }
    ${RING}
    ${points ? "varying float vA, vG;" : "varying vec3 vP, vN; varying float vG;"}
    void main(){
      vec3 p; p.xz = mod(aD.xz * uBox.xz - cameraPosition.xz, uBox.xz) - uBox.xz * 0.5 + cameraPosition.xz;
      float h = fract(aD.y * 7.31 + aD.w * 3.7), h2 = fract(aD.w * 17.17);
      p.y = uRing.x + (aD.y * 2.0 - 1.0) * abs(aD.y * 2.0 - 1.0) * uBox.y;
      float x = ringX(p.x, p.z, p.z - cameraPosition.z), keep = step(h2, ringAt(x, 0.7).x * 1.15) * uRing.y;
      vec2 edge = abs(p.xz - cameraPosition.xz) / (uBox.xz * 0.5); keep *= smoothstep(1.0, 0.82, max(edge.x, edge.y));
      vec3 V = normalize(p - cameraPosition);
      ${points ? `vec4 mv = viewMatrix * vec4(p, 1.0); float dist = -mv.z; gl_Position = projectionMatrix * mv;
      float px = uPx * (0.08 + 0.26 * h * h * h) / max(dist, 1.0); gl_PointSize = clamp(px, 1.0, 11.0) * step(0.001, keep);
      vA = keep * min(px * 0.9, 1.0) * smoothstep(1.5, 7.0, dist);
      vG = pow(max(0.5 + 0.5 * sin(uTime * (2.0 + 5.0 * h2) + aD.w * 190.0 + dist * 0.11), 0.0), 18.0) * 2.6 + pow(max(dot(V, uSunDir), 0.0), 4.0);`
      : `float an = uTime * (h2 - 0.5) * 1.6 + aD.w * 6.28, c = cos(an), s = sin(an); vec3 ax = normalize(vec3(h - 0.5, aD.w - 0.5, h2 - 0.5) + 1e-3);
      vec3 q = position * vec3(1.0, 0.68, 0.85), nq = normal;
      q = q * c + cross(ax, q) * s + ax * dot(ax, q) * (1.0 - c); nq = nq * c + cross(ax, nq) * s + ax * dot(ax, nq) * (1.0 - c);
      float r = (0.10 + 1.25 * h * h * h * h) * step(0.001, keep) * smoothstep(3.0, 10.0, length(p - cameraPosition)) * (0.35 + 0.65 * keep);
      vP = p + q * r; vN = nq; vG = pow(max(sin(uTime * (1.5 + 3.0 * h2) + aD.w * 90.0), 0.0), 24.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);`}
    }`;
  const BIT_F = `
    precision highp float; varying vec3 vP, vN; varying float vG; ${LIT}
    void main(){
      vec3 V = normalize(cameraPosition - vP), N = normalize(mix(normalize(vN), normalize(cross(dFdx(vP), dFdy(vP))), 0.38));
      float back = pow(max(dot(-V, uSunDir), 0.0), 3.0), fr = 1.0 - abs(dot(N, V)), key = max(dot(N, vec3(-0.64, 0.60, 0.48)), 0.0);
      vec3 col = vec3(0.52, 0.62, 0.74) * (uSunCol * max(dot(N, uSunDir), 0.0) * 0.36 + vec3(0.62, 0.55, 0.46) * key * key * step(0.001, uRingUp.r) + uRingUp * (0.20 - 0.18 * N.y) + env(N, 5.0) * 1.1 + 0.012);
      col += vec3(0.22, 0.50, 0.95) * uSunCol.g * back * (0.04 + 0.85 * fr * fr) + uSunCol * (pow(max(dot(reflect(-V, N), uSunDir), 0.0), 30.0) * 0.6 + vG * 0.8) + vec3(0.55, 0.6, 0.7) * pow(max(dot(reflect(-V, N), vec3(-0.64, 0.60, 0.48)), 0.0), 40.0) * step(0.001, uRingUp.r);
      col = mix(col, mix(vec3(0.16, 0.14, 0.12), vec3(0.34, 0.48, 0.80), back), 1.0 - exp(-length(vP - cameraPosition) / 330.0));
      gl_FragColor = vec4(col, 1.0);${END}
    }`;
  const GRAIN_F = `
    precision highp float; varying float vA, vG; ${LIT}
    void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); if (d > 1.0) discard;
      vec3 c = vec3(0.66, 0.76, 0.95) * (uSunCol * (0.14 + vG * 0.85) + uRingUp * 0.5 + 0.02);
      gl_FragColor = vec4(c, vA * (1.0 - d * d) * 0.9);${END}
    }`;

  const MOON_V = "varying vec3 vP, vN, vL; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * (normal / vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)) * length(modelMatrix[0].xyz))); gl_Position = projectionMatrix * viewMatrix * w; }";
  const MOON_F = `
    precision highp float; varying vec3 vP, vN, vL; ${LIT} ${NOISE}
    void main(){
      vec3 q = vL * 14.0; float a = n3(q), b = n3(q.yzx * 3.1 + 7.0), c = n3(q.zxy * 9.0 + 3.0);
      vec3 N = normalize(vN + (vec3(n3(q * 1.6), n3(q * 1.6 + 9.0), n3(q * 1.6 + 17.0)) - 0.5) * 0.9 + (vec3(a, b, c) - 0.5) * 0.35);
      float pit = smoothstep(0.62, 0.70, n3(q * 0.9 + 21.0));
      vec3 alb = mix(vec3(0.30, 0.25, 0.20), vec3(0.62, 0.57, 0.48), a * 0.6 + b * 0.4) * (0.8 + 0.4 * c) * (1.0 - 0.35 * pit);
      vec3 col = alb * (uSunCol * max(dot(N, uSunDir), 0.0) * 0.55 + vec3(1.05, 0.90, 0.72) * max(dot(N, vec3(-0.80, 0.52, 0.30)), 0.0) + uRingUp * (0.45 - 0.40 * N.y) + env(N, 5.0) * 1.5 + 0.01)
        + vec3(0.30, 0.52, 0.95) * pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vP))), 5.0) * max(dot(normalize(vP - cameraPosition), uSunDir), 0.0) * 0.35;
      gl_FragColor = vec4(col, 1.0);${END}
    }`;
  const DUST_V = `
    attribute vec4 aD; uniform vec3 uBox; uniform float uPx, uSize; varying float vA, vG;
    uniform float uTime, uLayerY, uGlint; uniform vec3 uSunDir;
    void main(){
      vec3 p = mod(aD.xyz * uBox - cameraPosition + vec3(0.0, sin(uTime * 0.2 + aD.w * 40.0), 0.0), uBox) - uBox * 0.5 + cameraPosition;
      if (uLayerY > -9000.0) p.y = uLayerY + (aD.y * 2.0 - 1.0) * abs(aD.y * 2.0 - 1.0) * uBox.y * 0.5;
      vec4 mv = viewMatrix * vec4(p, 1.0); float dist = -mv.z; gl_Position = projectionMatrix * mv;
      float px = uPx * (0.035 + 0.11 * aD.w * aD.w * aD.w) * uSize / max(dist, 1.0); gl_PointSize = clamp(px, 1.0, 9.0);
      vA = min(px, 1.0) * smoothstep(uBox.z * 0.5, uBox.z * 0.2, dist) * smoothstep(3.0, 14.0, dist);
      vec3 V = normalize(p - cameraPosition); vG = uGlint * pow(max(0.5 + 0.5 * sin(uTime * 2.3 * (0.3 + aD.w) + aD.w * 190.0), 0.0), 14.0) + pow(max(dot(V, uSunDir), 0.0), 6.0);
    }`;
  const DUST_F = `
    precision highp float; varying float vA, vG; ${LIT}
    void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q); if (d > 1.0) discard;
      vec3 c = vec3(0.60, 0.70, 0.84) * (uSunCol * (0.10 + vG * 1.5) + env(vec3(0.0, 1.0, 0.0), 6.0));
      gl_FragColor = vec4(c, vA * (1.0 - d) * 0.75);${END}
    }`;
  const PROP_V = `attribute vec3 color; attribute float aKind; varying vec3 vP, vN, vC, vL; varying float vK; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); vC = color; vK = aKind; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const PROP_F = `
    precision highp float; varying vec3 vP, vN, vC, vL; varying float vK; ${LIT} ${NOISE}
    void main(){
      vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (!gl_FrontFacing) N = -N;
      if (vK > 1.5) { gl_FragColor = vec4(vC * (1.0 + 3.0 * smoothstep(0.85, 1.0, sin(uTime * 1.3))), 1.0);${END} return; }
      float a = n3(vL * 1.3), b = n3(vL * 6.0 + 9.0), foil = step(0.5, vK);
      /* seams of the plates, and years of pitting */
      vec3 g = abs(fract(vL * 0.55) - 0.5); float seam = 1.0 - 0.45 * step(0.47, max(g.x, max(g.y, g.z))) * (1.0 - foil);
      N = normalize(N + (vec3(a, b, n3(vL * 3.0 + 3.0)) - 0.5) * (0.12 + 0.5 * foil));
      vec3 col = vC * (0.6 + 0.8 * a) * (0.85 + 0.3 * b) * seam, r = reflect(-V, N);
      float sun = max(dot(N, uSunDir), 0.0), fr = pow(1.0 - max(dot(N, V), 0.0), 4.0);
      vec3 lit = col * (uSunCol * sun * 0.7 + env(N, 5.0) * 1.6 + 0.01) + env(r, 1.5) * mix(vec3(0.05 + 0.5 * fr), col * 1.6 + 0.08, foil) + uSunCol * pow(max(dot(r, uSunDir), 0.0), mix(30.0, 90.0, foil)) * (col + 0.05) * (0.6 + foil * 2.0);
      gl_FragColor = vec4(lit, 1.0);${END}
    }`;
  /* our own dead survey buoy: a drum, a lattice mast, a torn dish, fins of gold foil */
  function probeParts(broken) {
    const M = W.M, P = [], add = (g, col, kind, m) => { g = g.toNonIndexed(); g.applyMatrix4(m); P.push({ g, col, kind }); };
    const grey = [0.34, 0.35, 0.37], dark = [0.07, 0.08, 0.10], gold = [0.62, 0.40, 0.10], white = [0.60, 0.58, 0.54];
    const strut = (a, b, r, col) => { const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), 5), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); add(g, col, 0, new T.Matrix4().compose(a.clone().addScaledVector(d, 0.5), q, V(1, 1, 1))); };
    if (!broken) {
      add(new T.CylinderGeometry(1.7, 1.7, 2.6, 10), grey, 0, M(0, 0, 0)); add(new T.CylinderGeometry(1.25, 1.7, 0.6, 10), dark, 0, M(0, 1.6, 0)); add(new T.CylinderGeometry(1.75, 1.75, 0.5, 10), gold, 1, M(0, -0.7, 0));
      for (let i = 0; i < 6; i++) add(new T.BoxGeometry(0.5, 0.7, 0.25), i % 2 ? dark : white, 0, new T.Matrix4().makeRotationY(i * 1.047).multiply(M(0, 0.3, 1.72)));
      /* the mast and what hangs on it */
      const c = [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]];
      for (let k = 0; k < 4; k++) { strut(V(c[k][0], -1.3, c[k][1]), V(c[k][0], -9.5, c[k][1]), 0.055, grey); for (let j = 0; j < 7; j++) { const y = -1.4 - j * 1.15, n = c[(k + 1) % 4]; strut(V(c[k][0], y, c[k][1]), V(n[0], y - 1.15, n[1]), 0.03, grey); strut(V(c[k][0], y, c[k][1]), V(n[0], y, n[1]), 0.03, grey); } }
      add(new T.SphereGeometry(0.75, 12, 8), gold, 1, M(0, -9.9, 0));
      const pts = []; for (let i = 0; i <= 8; i++) { const r = i / 8 * 3.3; pts.push(new T.Vector2(r, r * r * 0.11)); }
      add(new T.LatheGeometry(pts, 22, 0.5, 5.3), white, 0, M(0.2, 2.6, 0, 1, 1, 1, 0.35, 0, -0.2));
      for (let i = 0; i < 3; i++) strut(V(0.2 + Math.cos(i * 2.1) * 2.2, 3.1, Math.sin(i * 2.1) * 2.2), V(0.2, 4.7, 0), 0.04, grey);
      add(new T.BoxGeometry(0.3, 0.4, 0.3), dark, 0, M(0.2, 4.7, 0));
      strut(V(1.6, 0.6, 0), V(5.4, 1.8, 0.4), 0.05, grey); strut(V(-1.6, 0.2, 0), V(-3.6, -0.4, 0), 0.08, grey);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if (!(i === 3 && j === 1)) add(new T.BoxGeometry(1.45, 1.05, 0.06), gold, 1, M(-4.5 - i * 1.55, -0.55 + j * 1.15 + (i === 2 && j === 1 ? 0.12 : 0), 0, 1, 1, 1, i === 2 ? 0.14 : 0, 0, i === 3 ? -0.09 : 0));
      add(new T.SphereGeometry(0.17, 8, 6), [1.0, 0.2, 0.05], 2, M(5.4, 1.8, 0.4));
    } else {
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if (i + j < 3) add(new T.BoxGeometry(1.45, 1.05, 0.06), gold, 1, M(i * 1.55 - 1.5 + j * 0.2, j * 1.15, j * 0.15, 1, 1, 1, 0.08 * i, 0, 0.05 * j));
      strut(V(-3.4, -0.6, 0), V(2.6, -0.5, 0.2), 0.08, grey); strut(V(2.6, -0.5, 0.2), V(3.4, 0.9, -0.3), 0.06, grey);
    }
    const pos = [], nor = [], col = [], kind = [];
    for (const p of P) { pos.push(...p.g.attributes.position.array); nor.push(...p.g.attributes.normal.array); for (let i = 0; i < p.g.attributes.position.count; i++) { col.push(...p.col); kind.push(p.kind); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setAttribute("aKind", new T.Float32BufferAttribute(kind, 1)); g.computeBoundingSphere(); return g;
  }
  /* ---------------- the way down into the air: hot gas that hugs the hull and streams back ---------------- */
  const HOT = `vec3 hot(float k){ return k < 0.22 ? mix(vec3(2.6, 2.25, 1.6), vec3(2.5, 1.45, 0.45), k / 0.22) : k < 0.55 ? mix(vec3(2.5, 1.45, 0.45), vec3(1.9, 0.30, 0.66), (k - 0.22) / 0.33) : mix(vec3(1.9, 0.30, 0.66), vec3(0.36, 0.10, 1.05), (k - 0.55) / 0.45); }`;
  /* the shock standing off the nose */
  const BOW_V = `varying vec3 vL; varying float vF; void main(){ vL = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vF = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`;
  const BOW_F = `precision highp float; precision highp sampler3D; uniform float uTime, uHeat, uWide; uniform sampler3D uN3; varying vec3 vL; varying float vF; ${HOT}
    void main(){ float r = length(vL.xy) / uWide, an = atan(vL.y, vL.x);
      float a = texture(uN3, vec3(cos(an) * 1.6, sin(an) * 1.6, r * 5.0 - uTime * 11.0) / 64.0 * 3.0).r;
      float arc = exp(-pow((r - 0.70) * 7.0, 2.0)) * (0.18 + 0.82 * smoothstep(0.55, -0.65, vL.y / uWide));
      float I = uHeat * ((0.04 + 0.7 * pow(1.0 - vF, 3.0) + 0.45 * exp(-r * r * 45.0)) * smoothstep(1.0, 0.45, r) + arc * 0.75) * (0.75 + 0.5 * a);
      gl_FragColor = vec4(hot(clamp(r * 0.55 + (0.5 - a) * 0.12, 0.0, 1.0)) * I * 0.6, 1.0); }`;
  /* the hull's own shape again, pushed out a little and drawn back where it faces away from the wind */
  const COAT_V = `precision highp sampler3D; uniform float uTime, uOut, uTail; uniform sampler3D uN3; varying float vK, vLead, vF; varying vec3 vL;
    void main(){
      vec3 n = normalize(normal), p = position; float a = texture(uN3, (p * vec3(1.7, 1.7, 0.55) - vec3(0.0, 0.0, uTime * 19.0)) / 64.0).r;
      float lead = max(-n.z, 0.0), side = 1.0 - abs(n.z), lee = smoothstep(0.35, -0.3, n.z);
      p += n * uOut * (0.4 + 1.2 * a); float back = uTail * (1.0 - lee) * pow(a, 2.0) * (0.35 + side); p.z += back;
      vK = clamp(back / max(uTail, 0.01) * 0.9 + uOut * 1.3, 0.0, 1.0); vLead = lead; vL = position;
      vec4 mv = modelViewMatrix * vec4(p, 1.0); vec3 N = normalize(normalMatrix * n); vF = 1.0 - abs(dot(N, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`;
  const COAT_F = `precision highp float; precision highp sampler3D; uniform float uTime, uHeat, uTail; uniform sampler3D uN3; varying float vK, vLead, vF; varying vec3 vL; ${HOT}
    void main(){
      float a = texture(uN3, (vL * vec3(3.1, 3.1, 0.8) - vec3(0.0, 0.0, uTime * 31.0)) / 64.0).r, lick = smoothstep(0.32, 0.78, a);
      float I = uHeat * (pow(vLead, 1.6) * 0.75 + pow(vF, 3.0) * 0.55 + uTail * 0.012) * (0.12 + 1.5 * lick * lick) * (uTail > 0.0 ? 1.0 - vK * 0.65 : 1.0);
      gl_FragColor = vec4(hot(clamp(vK + (1.0 - vLead) * 0.18 - lick * 0.15, 0.0, 1.0)) * I, 1.0); }`;
  /* streamers from the nose and the wing edges */
  const TAIL_V = `attribute vec2 aR; uniform float uTime; varying vec2 vR; varying vec3 vN; void main(){ vR = aR; float k = aR.y * aR.y; vec3 p = position + vec3(sin(aR.y * 11.0 - uTime * 29.0 + position.x * 3.0) + 0.4 * sin(aR.y * 23.0 - uTime * 47.0), sin(aR.y * 9.0 - uTime * 23.0 + position.x), 0.0) * k * 0.9; vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = vec3(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`;
  const TAIL_F = `precision highp float; precision highp sampler3D; uniform float uTime, uHeat; uniform sampler3D uN3; varying vec2 vR; varying vec3 vN; ${HOT}
    void main(){ float a = texture(uN3, vec3(vR.x * 9.0, vR.y * 3.0 - uTime * 11.0, 2.0) / 64.0 * 2.0).r, soft = pow(abs(vN.x), 1.6);
      float b = texture(uN3, vec3(vR.x * 23.0, vR.y * 9.0 - uTime * 23.0, 11.0) / 64.0 * 2.0).r;
      float I = uHeat * soft * pow(1.0 - vR.y, 1.1) * smoothstep(0.0, 0.04, vR.y) * smoothstep(0.46, 0.62, a * 0.6 + b * 0.4 + (1.0 - vR.y) * 0.09) * 1.8;
      gl_FragColor = vec4(hot(clamp(vR.y * 1.25, 0.0, 1.0)) * I, 1.0); }`;
  const SPARK_V = `attribute vec4 aD; attribute float aEnd; uniform float uTime, uHeat; varying float vA;
    void main(){ float t = fract(uTime * (0.9 + 1.6 * aD.x) + aD.y) + aEnd * (0.035 + 0.05 * aD.z), an = aD.z * 6.283;
      vec3 p = vec3(cos(an) * (1.2 + 6.5 * aD.y) * (0.3 + t), sin(an) * (0.6 + 2.6 * aD.y) * (0.3 + t) - t * t * 2.0, -6.0 + t * (22.0 + 30.0 * aD.w));
      vA = uHeat * max(1.0 - t * t, 0.0) * (1.0 - aEnd * 0.9); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
  const SPARK_F = `precision highp float; varying float vA; void main(){ gl_FragColor = vec4(vec3(4.0, 2.2, 1.0) * vA, 1.0); }`;
  function streamers() {
    const pos = [], nor = [], ar = [];
    const cone = (x, y, z, r, len, spread) => {
      const N = 10, M = 10;
      for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const u = (i + a) / N * Math.PI * 2, v = (j + b) / M, w = r * (0.35 + Math.pow(v, 0.7) * spread);
        pos.push(x + Math.cos(u) * w * 1.6, y + Math.sin(u) * w * 0.7 + v * v * 0.5, z + v * len); nor.push(Math.cos(u), Math.sin(u), 0); ar.push((i + a) / N, v);
      }
    };
    return { cone, done() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("aR", new T.Float32BufferAttribute(ar, 2)); return g; } };
  }

  class Space {
    constructor(scene, Q, ship) {
      this.scene = scene; this.Q = Q; this.ship = ship; const lv = this.level = LEVELS[Q.low ? "low" : Q.far > 900 ? "high" : "mid"]; this.size = lv.cube;
      this.rx = V(0, 0, 0);
      U.uNoise.value = U.uNoise.value || noise2();
      this.n3 = noise3(); this.baked = false; this.frame = 0; this.envEvery = 4;
      const lens = new T.DataTexture(new Float32Array(R.HALF * 2 * 4), R.HALF * 2, 1, T.RGBAFormat, T.FloatType); lens.minFilter = lens.magFilter = T.NearestFilter; lens.needsUpdate = true;
      this.lens = lens; this.lensL = null; this.tmp = V(0, 0, 0); this.lean = V(0.55, 0.5, 0);
      /* targets */
      const cube = (size) => new T.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
      /* far gas is soft, so its picture is small; the pillars get the sharp one */
      const third = Math.round(this.size / 3);
      /* low paints the two near layers as one picture */
      this.neb = [cube(lv.q ? third : 128), lv.q ? cube(third * 2) : null, cube(this.size)]; this.env = cube(64);
      const flat = (type) => new T.WebGLRenderTarget(lv.hole, lv.hole, { type, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
      this.holeC = flat(T.UnsignedByteType); this.holeE = flat(T.HalfFloatType); this.holeD = flat(T.HalfFloatType);
      const u = this.u = { uProjInv: { value: new T.Matrix4() }, uRot: { value: new T.Matrix3() }, uMilkyRot: { value: new T.Matrix3() }, uF: { value: FWD.clone() }, uSunA: { value: SUN_A.clone() }, uSatSun: { value: SUN_A.clone() }, uSatDir: { value: V(0, 0, -1) }, uSatN: { value: N3(0.16, 0.94, 0.30) },
        uHoleDir: { value: HOLE.clone() }, uHoleR: { value: V(1, 0, 0) }, uHoleU: { value: V(0, 1, 0) }, uTc: { value: 0.01 }, uPix: { value: 0.002 }, uEnvPass: { value: 0 }, uSatR: { value: 0.3 }, uHoleTan: { value: HOLE_TAN }, uTime: U.uTime, uBend: { value: 1 }, uFar: { value: 1 }, uRimK: { value: 0 }, uAdv: { value: 0 }, uHoleOn: { value: 1 }, uSmoke: { value: 0 }, uPlanet: { value: 0 }, uRho: { value: 0.9 }, uDown: { value: N3(0, -1, -0.5) }, uDeck: { value: 0 }, uDeckK: { value: 0 }, uMist: { value: 0 }, uSize: { value: this.size }, uBack: { value: 0 },
        uLow: { value: lv.q ? 0 : 1 }, uHaze: { value: 0 }, uStarC: { value: 1 }, uSheath: { value: 0 }, uRing: { value: new T.Vector4(0, 0, 0, 0) }, uBlk: { value: Array.from({ length: BLOCKS }, () => new T.Vector4()) },
        uLens: { value: lens }, uMilky: { value: null }, uHoleC: { value: this.holeC.texture }, uHoleE: { value: this.holeE.texture }, uHoleD: { value: this.holeD.texture }, uNeb0: { value: this.neb[0].texture }, uNeb1: { value: (this.neb[1] || this.neb[2]).texture }, uNeb2: { value: this.neb[2].texture }, uN3: { value: this.n3 } };
      this.milkyRot();
      const tri = new T.BufferGeometry(); tri.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      const sky = (uniforms) => {
        const m = new T.ShaderMaterial({ uniforms, defines: { QUAL: lv.q, STEPS: lv.steps }, vertexShader: SKY_V, fragmentShader: SKY_F, depthTest: false, depthWrite: false });
        const mesh = new T.Mesh(tri, m); mesh.frustumCulled = false; mesh.renderOrder = -100; return mesh;
      };
      this.sky = sky(u);
      const eu = Object.assign({}, u, { uProjInv: { value: new T.Matrix4() }, uRot: { value: new T.Matrix3() }, uEnvPass: { value: 1 } });
      this.envSky = sky(eu); this.envScene = new T.Scene(); this.envScene.add(this.envSky); this.envCam = new T.CubeCamera(0.1, 10, this.env);
      const aim = (mesh) => (r, s, cam) => { const m = mesh.material.uniforms; m.uProjInv.value.copy(cam.projectionMatrixInverse); m.uRot.value.setFromMatrix4(cam.matrixWorld); mesh.material.uniformsNeedUpdate = true; };
      this.envSky.onBeforeRender = aim(this.envSky);
      const mine = aim(this.sky), size = new T.Vector2(), view = new T.Vector4();
      this.sky.onBeforeRender = (renderer, s, cam) => {
        this.prepare(renderer);
        mine(renderer, s, cam);
        renderer.getCurrentViewport(view); u.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / Math.max(1, view.w);
        void size;
      };
      scene.add(this.sky);
      this.near = {};
      this.build3D();
    }
    /* sky one turned so that the bright heart of the galaxy lies behind the wormhole and the band crosses the view */
    milkyRot() {
      const dir = (x, y) => { const lon = (x / 1600 - 0.5) * 2 * Math.PI, lat = (0.5 - y / 800) * Math.PI; return V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)); };
      const frame = (f, along) => { const a = along.clone().addScaledVector(f, -along.dot(f)).normalize(), n = new T.Vector3().crossVectors(f, a); return new T.Matrix4().makeBasis(a, n, f); };
      const g = dir(1096, 350), tex = frame(g, dir(1180, 520).sub(g)), world = frame(N3(-0.2, 0.2, -1), V(0.86, -0.5, 0));
      this.u.uMilkyRot.value.setFromMatrix4(tex.multiply(world.transpose()));
    }
    /* once, with the renderer in hand: paint sky two and trace the black hole; then every few frames the small cube */
    prepare(renderer) {
      if (!this.baked) {
        this.baked = true;
        const was = renderer.getRenderTarget(), shadow = new T.Scene(), cam = new T.Camera();
        const tri = this.sky.geometry, quad = new T.Mesh(tri); quad.frustumCulled = false; shadow.add(quad);
        const holeM = new T.ShaderMaterial({ uniforms: { uN3: { value: this.n3 }, uExit: { value: 0 } }, vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: HOLE_F, depthTest: false, depthWrite: false, toneMapped: false });
        quad.material = holeM; renderer.setRenderTarget(this.holeC); renderer.render(shadow, cam);
        holeM.uniforms.uExit.value = 1; holeM.uniformsNeedUpdate = true; renderer.setRenderTarget(this.holeE); renderer.render(shadow, cam);
        holeM.uniforms.uExit.value = 2; holeM.uniformsNeedUpdate = true; renderer.setRenderTarget(this.holeD); renderer.render(shadow, cam);
        const nebM = new T.ShaderMaterial({ uniforms: { uN3: { value: this.n3 }, uCluster: { value: CLUSTER }, uLayer: { value: 0 } }, vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: NEBULA, side: T.BackSide, depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending });
        const ball = new T.Mesh(new T.IcosahedronGeometry(5, 4), nebM), ns = new T.Scene(); ns.add(ball);
        this.neb.forEach((target, k) => { if (!target) return; nebM.uniforms.uLayer.value = !this.level.q && k === 2 ? 3 : k; nebM.uniformsNeedUpdate = true; new T.CubeCamera(0.1, 20, target).update(renderer, ns); });
        ball.geometry.dispose(); nebM.dispose(); holeM.dispose();
        /* the same black hole, for anyone else who draws it (see hole below) */
        window.JourneyWormSpace.hole = { map: this.holeC.texture, tan: HOLE_TAN, roll: ROLL };
        renderer.setRenderTarget(was); this.frame = 0;
      }
      if (this.frame >= this.envEvery) { this.frame = 0; const was = renderer.getRenderTarget(); this.envCam.update(renderer, this.envScene); renderer.setRenderTarget(was); }
    }
    async texture() {
      let t = await new T.TextureLoader().loadAsync("./assets/nasa_milkyway_2k.webp");
      const w = this.level.milky;
      if (w < t.image.width) { const c = document.createElement("canvas"); c.width = w; c.height = w / 2; c.getContext("2d").drawImage(t.image, 0, 0, w, w / 2); t.dispose(); t = new T.CanvasTexture(c); }
      t.wrapS = T.RepeatWrapping; t.anisotropy = 4; this.u.uMilky.value = t;
    }
    /* ---------------- the near things ---------------- */
    lit(extra) { return Object.assign({ uEnv: { value: this.env.texture }, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uTime: U.uTime, uRingUp: this.ringUp || (this.ringUp = { value: V(0, 0, 0) }), uN3: { value: this.n3 } }, extra); }
    build3D() {
      const scene = this.scene, low = this.Q.low;
      /* ice: the blocks that can be hit, then drifts of pieces that cannot; three shapes */
      const lv = this.level, iceM = new T.ShaderMaterial({ uniforms: this.lit(), vertexShader: ICE_V, fragmentShader: ICE_F });
      const list = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
      let i = 0;
      this.shade = [];
      const place = (near, s, u, y, r, squash, speed) => {
        if (r > 1.4 && s < R.sOfT(46)) this.shade.push({ s, x: R.midX(s) + u, y, r });
        e.set(hash(i, 3) * 6, hash(i, 4) * 6, hash(i, 5) * 6); q.setFromEuler(e);
        m.compose(V(R.midX(s) + u, y, -s), q, V(r * (0.75 + 0.5 * hash(i, 6)), r * squash, r * (0.75 + 0.5 * hash(i, 7))));
        list.push({ near, shape: i % 3, m: m.clone(), spin: [hash(i, 8) - 0.5, hash(i, 9) - 0.5, hash(i, 10) - 0.5, (hash(i, 11) - 0.5) * speed] }); i++;
      };
      for (const o of R.OBSTACLES) if (o.kind === "ice") place(true, o.s, o.u, o.y, o.r, 0.8, 0.25);
      /* big ones farther out: in the sheet, and all round the ship while it is inside */
      for (let k = 0; k < lv.drift; k++) {
        const t = 1 + 47 * hash(k, 31), s = R.sOfT(t), h = hash(k, 34), inside = smooth(22, 28, t) * (1 - smooth(39, 44, t)), side = hash(k, 32) < 0.5 ? -1 : 1;
        const u = side * (10 + 34 * inside + Math.pow(hash(k, 33), 1.5) * (190 - 90 * inside)), sheet = R.midY(s) - R.curve(DEPTH, t);
        place(false, s, u, sheet - 1 + (hash(k, 35) - 0.5) * (5 + 34 * inside), 0.3 + 4.2 * h * h * h * h + inside * h * h * 1.5, 0.75, 0.7);
      }
      /* thin ice on the way to the wormhole, to feel the speed and the size */
      for (let k = 0; k < lv.thin; k++) { const s = R.sOfT(48 + 16 * hash(k, 41)), side = hash(k, 42) < 0.5 ? -1 : 1, u = side * (9 + Math.pow(hash(k, 43), 1.6) * 75), h = hash(k, 44); place(false, s, u, R.midY(s) - 22 + 40 * hash(k, 45) - (Math.abs(u) < 22 ? 9 : 0), 0.1 + 1.1 * h * h * h, 0.6, 1.2); }
      this.shade.sort((a, b) => a.s - b.s);
      this.ice = new T.Group(); scene.add(this.ice);
      for (let shape = 0; shape < 3; shape++) for (const near of [true, false]) {
        const set = list.filter((p) => p.shape === shape && p.near === near), geo = iceGeometry(near ? lv.detail : lv.detail - 1, 17 + shape * 14), spin = new Float32Array(set.length * 4);
        const mesh = new T.InstancedMesh(geo, iceM, set.length); mesh.frustumCulled = false;
        set.forEach((p, k) => { mesh.setMatrixAt(k, p.m); spin.set(p.spin, k * 4); });
        geo.setAttribute("aSpin", new T.InstancedBufferAttribute(spin, 4)); this.ice.add(mesh);
      }
      /* near the ship the sheet is its pieces: pebbles, and thousands of grains */
      const rand = (n, seed) => { const d = new Float32Array(n * 4); for (let k = 0; k < n * 4; k++) d[k] = hash(k, seed); return d; };
      this.bitU = this.lit({ uBox: { value: V(110, 5.5, 170) }, uPx: { value: 600 }, uRing: this.u.uRing });
      this.grainU = this.lit({ uBox: { value: V(90, 8, 130) }, uPx: this.bitU.uPx, uRing: this.u.uRing });
      const pebble = iceGeometry(1, 71), pg = new T.InstancedBufferGeometry(); pg.index = pebble.index; pg.setAttribute("position", pebble.attributes.position); pg.setAttribute("normal", pebble.attributes.normal);
      pg.setAttribute("aD", new T.InstancedBufferAttribute(rand(lv.bits, 61), 4)); pg.instanceCount = lv.bits;
      this.small = new T.Mesh(pg, new T.ShaderMaterial({ uniforms: this.bitU, vertexShader: BIT_V(false), fragmentShader: BIT_F })); this.small.frustumCulled = false; scene.add(this.small);
      const gg = new T.BufferGeometry(); gg.setAttribute("position", new T.BufferAttribute(new Float32Array(lv.grains * 3), 3)); gg.setAttribute("aD", new T.BufferAttribute(rand(lv.grains, 63), 4));
      this.grains = new T.Points(gg, new T.ShaderMaterial({ uniforms: this.grainU, vertexShader: BIT_V(true), fragmentShader: GRAIN_F, transparent: true, depthWrite: false })); this.grains.frustumCulled = false; this.grains.renderOrder = 9; scene.add(this.grains);
      /* glitter round the ship, out in space */
      const nd = lv.dust, dg = new T.BufferGeometry(); dg.setAttribute("position", new T.BufferAttribute(new Float32Array(nd * 3), 3)); dg.setAttribute("aD", new T.BufferAttribute(rand(nd, 51), 4));
      this.dustU = this.lit({ uBox: { value: V(180, 90, 240) }, uPx: { value: 600 }, uSize: { value: 1 }, uLayerY: { value: -9999 }, uGlint: { value: 1 } });
      this.dust = new T.Points(dg, new T.ShaderMaterial({ uniforms: this.dustU, vertexShader: DUST_V, fragmentShader: DUST_F, transparent: true, depthWrite: false })); this.dust.frustumCulled = false; this.dust.renderOrder = 10; scene.add(this.dust);
      /* the shepherd moon, in its own gap */
      /* a walnut of a moon: round, with a ridge of swept-up ice round its middle */
      const mg = new T.SphereGeometry(1, 72, 48), mp = mg.attributes.position;
      for (let i = 0; i < mp.count; i++) {
        const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i);
        const k = 1 + 0.06 * (Math.sin(3.1 * x + 1.7 * z) * Math.sin(2.7 * y - 2.2 * x) + 0.5 * Math.sin(6.3 * z + 4.1 * y) * Math.sin(5.7 * x - 3.0 * z)), ridge = 1 + 0.2 * Math.exp(-y * y * 70);
        mp.setXYZ(i, x * k * ridge, y * k, z * k * ridge);
      }
      mg.computeVertexNormals();
      const moon = new T.Mesh(mg, new T.ShaderMaterial({ uniforms: this.lit(), vertexShader: MOON_V, fragmentShader: MOON_F }));
      moon.scale.set(34, 26, 38); scene.add(moon); this.moon = moon;
      /* the buoy */
      const pm = new T.ShaderMaterial({ uniforms: this.lit(), vertexShader: PROP_V, fragmentShader: PROP_F, side: T.DoubleSide });
      const prop = (broken, at) => { const o = R.OBSTACLES.find((b) => b.kind === at), mesh = new T.Mesh(probeParts(broken), pm); mesh.position.set(R.midX(o.s) + o.u, o.y, -o.s); scene.add(mesh); return mesh; };
      this.probe = prop(false, "probe"); this.shard = prop(true, "shard");
      this.buildHeat();
      this.hookShip();
    }
    buildHeat() {
      const ship = this.ship, add = (parent, geo, uniforms, v, f) => { const m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms, vertexShader: v, fragmentShader: f, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = 20; parent.add(m); return m; };
      this.heatU = { uTime: U.uTime, uHeat: { value: 0 }, uN3: { value: this.n3 } };
      const hot = this.hot = new T.Group(); hot.visible = false; ship.group.add(hot);
      this.coats = [[0.05, 0], [0.12, 2.6], [0.24, 7.5]].map(([out, tail]) => add(hot, ship.body.geometry, Object.assign({ uOut: { value: out }, uTail: { value: tail } }, this.heatU), COAT_V, COAT_F));
      this.streams = add(hot, new T.BufferGeometry(), this.heatU, TAIL_V, TAIL_F);
      const profile = []; for (let k = 0; k <= 12; k++) { const r = 9 * k / 12; profile.push(new T.Vector2(r + 0.001, r * r * 0.12)); }
      const bowG = new T.LatheGeometry(profile, 40); bowG.rotateX(Math.PI / 2);
      this.bow = add(hot, bowG, Object.assign({ uWide: { value: 9 } }, this.heatU), BOW_V, BOW_F);
      const n = 320, d = new Float32Array(n * 8), end = new Float32Array(n * 2);
      for (let k = 0; k < n * 4; k++) { const v = hash(k, 91), at = Math.floor(k / 4) * 8 + k % 4; d[at] = d[at + 4] = v; }
      for (let k = 0; k < n; k++) end[k * 2 + 1] = 1;
      const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 6), 3)); sg.setAttribute("aD", new T.BufferAttribute(d, 4)); sg.setAttribute("aEnd", new T.BufferAttribute(end, 1));
      const sparks = new T.LineSegments(sg, new T.ShaderMaterial({ uniforms: this.heatU, vertexShader: SPARK_V, fragmentShader: SPARK_F, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sparks.frustumCulled = false; sparks.renderOrder = 21; hot.add(sparks);
    }
    /* the ship's shape arrives after the scene is made */
    fitHeat() {
      const ship = this.ship, geo = ship.body.geometry; if (this.fitted === geo) return; this.fitted = geo;
      for (const c of this.coats) c.geometry = geo;
      geo.computeBoundingBox(); const b = geo.boundingBox, tip = b.max.x, set = streamers();
      this.bow.position.set(0, b.min.y * 0.3, b.min.z - 1.8);
      set.cone(0, b.min.y * 0.3, b.min.z, 0.45, 15, 2.6);
      for (const sg of [-1, 1]) { set.cone(sg * tip * 0.97, ship.size ? ship.size.tipY : 0, (ship.size ? ship.size.tipZ : 1) - 0.4, 0.14, 19, 3.0); set.cone(sg * tip * 0.55, 0, 0.2, 0.18, 13, 2.4); set.cone(sg * tip * 0.3, b.min.y, -0.6, 0.10, 22, 4.5); set.cone(sg * tip * 0.75, -0.2, 0.9, 0.07, 26, 3.5); }
      this.streams.geometry.dispose(); this.streams.geometry = set.done();
    }
    /* the ship reflects and is filled by this sky instead of the day sky of the other chapters. The hull shader belongs to
       ship.js: two of its terms are swapped here, and if it changes the ship simply keeps its own */
    hookShip() {
      const mat = this.ship.material, a = "vec3 env = r.y > 0.0 ? skyBase(r) : mix(skyBase(vec3(r.x, 0.02, r.z)), uGnd * 1.6, clamp(-r.y * 3.0, 0.0, 1.0));", b = "mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.6";
      this.hooked = mat.fragmentShader.includes(a) && mat.fragmentShader.includes(b);
      if (!this.hooked) return;
      this.ship.u.uEnv = { value: this.env.texture }; this.ship.u.uSpace = { value: 1 };
      const two = this.two = { uWarm: { value: new T.Color(0, 0, 0) }, uCold: { value: new T.Color(0, 0, 0) } }; Object.assign(this.ship.u, two);
      mat.fragmentShader = mat.fragmentShader
        .replace("precision highp float;\n", "precision highp float;\nuniform samplerCube uEnv; uniform float uSpace; uniform vec3 uWarm, uCold;\nvec3 wormEnv(vec3 d, float l){ vec3 s = textureLod(uEnv, vec3(-d.x, d.y, d.z), l).rgb; return s * s * 4.0; }\n")
        .replace(a, a.replace("vec3 env = ", "vec3 env0 = ") + " vec3 env = mix(env0, wormEnv(r, 1.0) * 1.5 + 0.004, uSpace);")
        .replace(b, "mix(" + b + ", wormEnv(N, 5.5) * 2.0 + 0.012, uSpace)")
        .replace("gl_FragColor = vec4(haze(lit, vP), 1.0);", "lit += uSpace * wormEnv(r, 2.0) * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 1.6; lit += uSpace * (col * 0.8 + 0.06) * (uWarm * max(dot(N, vec3(-0.90, 0.25, 0.36)), 0.0) + uCold * max(dot(N, vec3(0.86, 0.30, -0.42)), 0.0)); gl_FragColor = vec4(haze(lit, vP), 1.0);");
      mat.needsUpdate = true;
    }
    /* every frame: the light, the sky and the near things at story second t. on: is this scene one of ours */
    update(s, t, time, snap, on, calm) {
      const u = this.u, entry = t >= 130 && t < 168.5;
      this.sky.visible = on; this.ice.visible = t < 66; this.dust.visible = on && t < 84; this.grains.visible = this.moon.visible = this.small.visible = t < 50; this.probe.visible = this.shard.visible = t > 40 && t < 75;
      if (this.ship.u.uSpace) this.ship.u.uSpace.value = on ? 1 : 0;
      const heat = on ? smooth(148.6, 151.5, t) * (1 - smooth(163, 166.5, t)) : 0;
      this.hot.visible = heat > 0.001; this.heatU.uHeat.value = heat; if (this.hot.visible) this.fitHeat();
      if (!on) { if (this.two) { this.two.uWarm.value.setRGB(0, 0, 0); this.two.uCold.value.setRGB(0, 0, 0); } return; }
      /* in the cabin (the hull is not drawn) the flames reach round the windows */
      u.uSheath.value = this.ship.group.visible ? 0 : heat;
      this.frame++; if (snap || (t > 63 && t < 70.5)) this.frame = this.envEvery;
      U.uTime.value = time;
      /* the lens */
      let tc, l = null;
      if (t < 82) l = R.lOfT(t); else l = -R.lOfT(20) * 3;
      /* a few milliseconds of work, so at most every second frame */
      this.age = (this.age || 0) + 1;
      if (this.lensL === null || (snap || this.age > 1) && Math.abs(l - this.lensL) > Math.max(0.0004, Math.abs(l) * 0.002)) { this.age = 0; R.lensTable(l, this.lens.image.data); this.lens.needsUpdate = true; this.lensL = l; }
      /* over the rings there is no wormhole to see yet: it fades in as we come near */
      u.uBend.value = smooth(43, 49.5, t); tc = t < 43 ? -1 : R.rim(this.lensL) * u.uBend.value; u.uTc.value = tc;
      /* the ball is a jewel while it is small: its light gathered up, and a fine ring round it, which flares on the way through */
      const through = clamp(1 - Math.abs(t - R.THROAT_T) / 2.2, 0, 1);
      u.uFar.value = t < 82 ? 1 + 2.2 * (1 - smooth(0.07, 0.62, Math.max(tc, 0))) : 1;
      u.uRimK.value = t < 82 ? (0.85 + 1.1 * through) * Math.pow(u.uBend.value, 3) * (1 - 0.6 * smooth(68.6, 70.5, t)) : 0;
      u.uBack.value = smooth(68.4, 70, t) * (1 - smooth(130, 131, t));
      /* after the crossing: a slow push on towards the black hole, the near pillars sliding by */
      const push = smooth(68.5, 82, t);
      u.uAdv.value = t < 130 ? smooth(58, 84, t) : 0.25 + 0.5 * smooth(130, 150, t);
      /* Saturn: ahead over the rings, then left behind */
      const turn = smooth(34, 52, t), az = -0.50 + turn * (-2.45), el = 0.13 - turn * 0.17;
      u.uSatDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); u.uSatR.value = (21 - 5 * turn) * Math.PI / 180;
      /* lit from our side, a little from above and one side */
      u.uSunA.value.copy(RING_SUN).lerp(RING_BACK, smooth(9, 17, t)).lerp(SUN_A, smooth(40, 49, t)).normalize();
      u.uHaze.value = smooth(9, 17, t) * (1 - smooth(40, 47, t));
      u.uStarC.value = t < 130 ? 1 : 1 - smooth(146, 148.8, t);
      u.uSatSun.value.copy(u.uSatDir.value).multiplyScalar(-0.62).add(this.tmp.set(-0.66, 0.42, -0.1)).lerp(this.tmp.copy(u.uSatDir.value).multiplyScalar(-0.75).add(this.lean), turn).normalize();
      /* the black hole: a sight in the far sky, then filling a third of it; none once we are in the air */
      const big = smooth(130, 146, t), past = t > 128;
      const h = u.uHoleDir.value.copy(innerWidth < innerHeight ? HOLE_TALL : HOLE).lerp(FWD, past ? 0.85 : 0.22 * push).normalize(), right = u.uHoleR.value.crossVectors(h, UP).normalize(), up = u.uHoleU.value.crossVectors(right, h);
      const c = Math.cos(ROLL), sn = Math.sin(ROLL), rx = this.rx.copy(right); right.multiplyScalar(c).addScaledVector(up, sn); up.multiplyScalar(c).addScaledVector(rx, -sn);
      u.uHoleTan.value = past ? 0.55 + 0.5 * big : HOLE_TAN * (1 + 0.55 * push);
      u.uHoleOn.value = 1 - smooth(146, 148.8, t);
      u.uSmoke.value = t >= 130 && t < 137 ? 1 - smooth(130, 136.5, t) : 0;
      /* down into the air: the world rises to fill the view, then its cloud deck comes up and we go through */
      u.uPlanet.value = entry ? smooth(147.5, 151, t) : 0;
      u.uRho.value = (44 + 37 * smooth(149, 165, t)) * Math.PI / 180;
      u.uDeckK.value = entry ? smooth(158.5, 161.5, t) : 0; u.uDeck.value = 380 - 190 * smooth(160, 164, t) - 230 * smooth(164, 167.6, t);
      u.uMist.value = entry ? smooth(165, 166.4, t) * (1 - 0.8 * smooth(167.2, 168.4, t)) : 0;
      this.rings(s, t);
      this.ringUp.value.set(0.34, 0.31, 0.27).multiplyScalar(1 - smooth(41, 49, t));
      /* light: the Sun on this side, the glow of the far side beyond; it slides over the hull on the way through */
      const k = smooth(R.THROAT_T - 1.5, R.THROAT_T + 1.5, t), dir = U.uSunDir.value.copy(u.uSunA.value).lerp(KEY_B, k); dir.y += Math.sin(k * Math.PI) * 0.75; dir.x += Math.sin(k * Math.PI * 2) * 0.35; dir.normalize();
      blend(U.uSunCol.value, LIGHT.sun, k); U.uSunCol.value.multiplyScalar(1 - 0.35 * through);
      /* in the throat both skies light the hull at once, one warm, one cold */
      if (this.two) { const both = smooth(R.THROAT_T - 3.5, R.THROAT_T - 1, t) * (1 - smooth(R.THROAT_T + 1.5, R.THROAT_T + 4, t)); this.two.uWarm.value.setRGB(2.6, 1.15, 0.30).multiplyScalar(both); this.two.uCold.value.setRGB(0.25, 1.05, 2.3).multiplyScalar(both); }
      blend(U.uZen.value, LIGHT.zen, k); blend(U.uHor.value, LIGHT.hor, k); blend(U.uHaze.value, LIGHT.haze, k); blend(U.uAmb.value, LIGHT.amb, k); blend(U.uGnd.value, LIGHT.gnd, k);
      U.uDen.value = 0; U.uCloud.value = U.uSmoke.value = U.uFire.value = U.uEmber.value = 0; U.uFlash.value = 0;
      /* the drifting things */
      const spin = calm ? 0.3 : 1;
      this.probe.rotation.set(0.25 + Math.sin(time * 0.11 * spin) * 0.2, 0.9 + time * 0.07 * spin, -0.45);
      this.shard.rotation.set(time * 0.21 * spin, 0.6 + time * 0.13 * spin, 0.4);
      /* the ice left behind glitters as we move on */
      const gl = smooth(66, 70, t); this.dustU.uGlint.value = 1 + 5 * gl; this.dustU.uSize.value = 1 + 0.9 * gl;
      /* hot gas lights the world round the ship from below and ahead */
      if (heat > 0) { const f = 0.85 + 0.15 * Math.sin(time * 23); U.uSunDir.value.set(-0.25, -0.55, -0.8).normalize(); U.uSunCol.value.setRGB(2.3 * f, 0.95 * f, 0.66 * f); U.uGnd.value.setRGB(0.55, 0.12, 0.28); }
    }
    /* the sheet of ice: where it lies, its moon, and the blocks that throw shadows on it */
    rings(s, t) {
      const on = t < 50, u = this.u;
      const y = R.midY(s) - R.curve(DEPTH, t);
      const ms = R.sOfT(20), mx = R.midX(ms) + 96;
      u.uRing.value.set(y, on ? 1 - smooth(43, 49.5, t) : 0, mx, -ms);
      this.moon.position.set(mx, y, -ms); this.moon.rotation.set(0.3, t * 0.05, 0.1);
      if (!on) return;
      let i = 0; while (i < this.shade.length && this.shade[i].s < s - 40) i++;
      const list = u.uBlk.value;
      for (let k = 0; k < list.length; k++) { const b = this.shade[i + k]; if (b) list[k].set(b.x, b.y, -b.s, b.r); else list[k].set(0, 0, 0, 0); }
    }
    /* the screen size, for the glitter */
    pixels(h) { this.dustU.uPx.value = this.bitU.uPx.value = h; }
  }

  window.JourneyWormSpace = { Space, FWD };
})();
