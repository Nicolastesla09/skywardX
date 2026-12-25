/* SKY-163: flight over measured ground (SKY-165 adds an Earth with sea, forest, snow and clouds, for any era in eras.js). Heights come from the MOLA / LOLA / MESSENGER shape models (about 15 km per detail);
   finer relief is GENERATED (tile_*.bin) and only fills the gaps. The planet is a true sphere: the ground curves away.
   SKY-169: famous places have a sharp patch (patches.js: 240 m to 1.1 km per detail) laid into the coarse globe; the Sun stands where it stands now; shots dig craters. */
(function () {
  "use strict";
  const T = window.THREE, W = 1440, H = 720, N = 1024;
  /* detail layers: tile size (m), height range (m), rotation */
  const HITS = 12, DET = [[47000, 1250, 0.35], [8300, 270, 1.21], [1450, 40, 2.47], [230, 4.5, 0.83]];

  async function unpack(url, w, signed) {
    const r = await fetch(url); if (!r.ok) throw Error(url + " " + r.status);
    const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
    const n = b.length / 2, o = signed ? new Int16Array(n) : new Uint16Array(n);
    for (let i = 0; i < n; i++) o[i] = (b[i] | (b[n + i] << 8)) + (i % w ? o[i - 1] : 0);
    return o;
  }
  const half = T.DataUtils.toHalfFloat;
  async function loadTile(name) {
    const raw = await unpack("./assets/explore/data/" + name, N, false), M = N - 1, h = new Float32Array(N * N), px = new Uint16Array(N * N * 4);
    let mean = 0; for (const v of raw) mean += v; mean /= raw.length;
    for (let i = 0; i < h.length; i++) h[i] = (raw[i] - mean) / 4095;
    const at = (x, y) => h[(y & M) * N + (x & M)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4, c = at(x, y);
      px[i] = half(c); px[i + 1] = half((at(x + 1, y) - at(x - 1, y)) * N / 2); px[i + 2] = half((at(x, y + 1) - at(x, y - 1)) * N / 2);
      px[i + 3] = half((at(x + 5, y) + at(x - 5, y) + at(x, y + 5) + at(x, y - 5)) / 4 - c);   // > 0 in hollows
    }
    const t = new T.DataTexture(px, N, N, T.RGBAFormat, T.HalfFloatType);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return { tex: t, h };
  }
  let tiles = null; const grids = {};
  const loadTiles = () => tiles || (tiles = Promise.all([loadTile("tile_ridge.bin"), loadTile("tile_crater.bin")]));
  const loadGrid = (b) => grids[b] || (grids[b] = unpack("./assets/explore/data/" + b + "_h.bin", W, true).then((h) => {
    const f = new Float32Array(h), a = new T.DataTexture(f, W, H, T.RedFormat, T.FloatType); a.needsUpdate = true;
    const g = new Uint16Array(h.length); for (let i = 0; i < g.length; i++) g[i] = half(h[i]);
    const l = new T.DataTexture(g, W, H, T.RedFormat, T.HalfFloatType); l.wrapS = T.RepeatWrapping; l.magFilter = l.minFilter = T.LinearFilter; l.needsUpdate = true;
    return { h: f, exact: a, soft: l };
  }));

  /* a sharp patch: heights in steps of q metres, each stored as the difference from what its three neighbours suggest */
  const patches = {};
  async function loadPatch(p) {
    if (patches[p.id]) return patches[p.id]; const base = "./assets/explore/data/p_" + p.id, r = await fetch(base + ".bin"); if (!r.ok) throw Error(base + " " + r.status);
    const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()), f = unpatch(b, p), a = new T.DataTexture(f, p.w, p.h, T.RedFormat, T.FloatType); a.needsUpdate = true; const g = new Uint16Array(f.length); for (let i = 0; i < g.length; i++) g[i] = half(f[i]); const l = new T.DataTexture(g, p.w, p.h, T.RedFormat, T.HalfFloatType); l.magFilter = l.minFilter = T.LinearFilter; l.needsUpdate = true;
    const c = await new T.TextureLoader().loadAsync(base + ".webp"); c.minFilter = T.LinearMipmapLinearFilter; c.generateMipmaps = true; c.anisotropy = 4; const ids = Object.keys(patches); if (ids.length > 2) { const o = patches[ids[0]]; o.t.dispose(); o.c.dispose(); o.l.dispose(); delete patches[ids[0]]; }
    return (patches[p.id] = { p, h: f, t: a, l, c });
  }
  function unpatch(b, p) {
    const n = p.w * p.h, o = new Int16Array(n), f = new Float32Array(n), w = p.w;
    for (let i = 0; i < n; i++) { const x = i % w, up = i >= w ? o[i - w] : 0, l = x ? o[i - 1] : up, ul = x && i >= w ? o[i - w - 1] : up; o[i] = (b[i] | (b[n + i] << 8)) + (i < w ? (x ? l : 0) : l + up - ul); f[i] = o[i] * p.q; }
    return f;
  }
  /* ---- the same height on the processor, for the autopilot and so that the ship never goes underground ---- */
  const cr = (t) => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (t * t * t - t * t) / 2];
  const dcr = (t) => [(-1 + 4 * t - 3 * t * t) / 2, (-10 * t + 9 * t * t) / 2, (1 + 8 * t - 9 * t * t) / 2, (3 * t * t - 2 * t) / 2];
  function macro(g, R, d) {
    const x = (Math.atan2(d[1], d[0]) / (2 * Math.PI) + 0.5) * W - 0.5, cl = Math.hypot(d[0], d[1]), y = (0.5 - Math.atan2(d[2], cl) / Math.PI) * H - 0.5;
    const i = Math.floor(x), j = Math.floor(y), a = cr(x - i), b = cr(y - j), da = dcr(x - i), db = dcr(y - j); let h = 0, hx = 0, hy = 0;
    for (let q = 0; q < 4; q++) { const row = Math.min(H - 1, Math.max(0, j + q - 1)) * W; for (let p = 0; p < 4; p++) { const v = g[row + ((i + p - 1) % W + W) % W]; h += v * a[p] * b[q]; hx += v * da[p] * b[q]; hy += v * a[p] * db[q]; } }
    return [h, Math.hypot(hx * W / (2 * Math.PI * R * Math.max(cl, 0.02)), hy * H / (Math.PI * R))];
  }
  /* the same inside a patch; [height, slope, weight], weight 0 outside */
  function fine(P, R, d) {
    const p = P.p, lon = Math.atan2(d[1], d[0]), la = Math.atan2(d[2], Math.hypot(d[0], d[1])), tau = 2 * Math.PI, u = (((lon - p.b[0]) % tau + tau) % tau) / p.b[2], v = (p.b[1] - la) / p.b[3], k = ss(0, 0.07, Math.min(u, v, 1 - u, 1 - v)); if (!(k > 0)) return null;
    const x = u * p.w - 0.5, y = v * p.h - 0.5, i = Math.floor(x), j = Math.floor(y), a = cr(x - i), b = cr(y - j), da = dcr(x - i), db = dcr(y - j), g = P.h; let h = 0, hx = 0, hy = 0;
    for (let q = 0; q < 4; q++) { const row = Math.min(p.h - 1, Math.max(0, j + q - 1)) * p.w; for (let m = 0; m < 4; m++) { const z = g[row + Math.min(p.w - 1, Math.max(0, i + m - 1))]; h += z * a[m] * b[q]; hx += z * da[m] * b[q]; hy += z * a[m] * db[q]; } }
    return [h, Math.hypot(hx * p.w / (p.b[2] * R * Math.max(Math.cos(la), 0.02)), hy * p.h / (p.b[3] * R)), k];
  }
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function bil(h, u, v) {
    u = (u - Math.floor(u)) * N - 0.5; v = (v - Math.floor(v)) * N - 0.5; const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, M = N - 1, A = (x, y) => h[(y & M) * N + (x & M)];
    return (A(i, j) * (1 - a) + A(i + 1, j) * a) * (1 - b) + (A(i, j + 1) * (1 - a) + A(i + 1, j + 1) * a) * b;
  }

  const COMMON = `
  precision highp float; precision highp sampler2D;
  uniform sampler2D uH, uHL, uRidge, uCrater, uMap; uniform float uRad, uRidgy, uRough, uSea; uniform vec3 uE, uN, uU; uniform vec4 uDet[4]; uniform vec2 uOff[4];
  uniform sampler2D uP; uniform vec4 uPB; uniform vec2 uPN; uniform float uPF; uniform vec4 uHit[HITS]; uniform int uHits; float gIn = 0.;
  const float PI = 3.14159265;
  vec3 dirAt(vec2 L){ float d = max(length(L), .001), a = d / uRad; return uU * cos(a) + (uE * L.x + uN * L.y) / d * sin(a); }
  vec2 patchAt(vec3 d){ return vec2(mod(atan(d.y, d.x) - uPB.x, 2. * PI) / uPB.z, (uPB.y - atan(d.z, length(d.xy))) / uPB.w); }
  vec3 sharp(vec2 q, float cl){
    vec2 p = q * uPN - .5, f = fract(p); ivec2 i = ivec2(floor(p)), hi = ivec2(uPN) - 1;
    vec4 X = vec4(1., f.x, f.x * f.x, f.x * f.x * f.x), Y = vec4(1., f.y, f.y * f.y, f.y * f.y * f.y); mat4 B = mat4(0., 1., 0., 0., -.5, 0., .5, 0., 1., -2.5, 2., -.5, -.5, 1.5, -1.5, .5);
    vec4 a = B * X, b = B * Y, da = B * vec4(0., 1., 2. * f.x, 3. * f.x * f.x), db = B * vec4(0., 1., 2. * f.y, 3. * f.y * f.y); vec3 r = vec3(0.);
    for (int k = 0; k < 4; k++) { vec4 v; for (int m = 0; m < 4; m++) v[m] = texelFetch(uP, clamp(i + ivec2(m - 1, k - 1), ivec2(0), hi), 0).r; float s = dot(v, a); r += vec3(s * b[k], dot(v, da) * b[k], s * db[k]); }
    return vec3(r.x, r.y * uPN.x / (uPB.z * uRad * max(cl, .02)), -r.z * uPN.y / (uPB.w * uRad));
  }
  // height and its slope towards east and north
  vec3 globe(vec3 d);
  vec3 macro(vec3 d){
    gIn = 0.; if (uPN.x > 1.) { vec2 q = patchAt(d), e = min(q, 1. - q); gIn = smoothstep(0., .07, min(e.x, e.y)); if (gIn > 0.) { vec3 s = sharp(q, length(d.xy)); return gIn >= 1. ? s : mix(globe(d), s, gIn); } }
    return globe(d);
  }
  // craters dug by the ship: x, y, radius, age; returns height and its slope
  vec3 pits(vec2 L){ vec3 o = vec3(0.); for (int i = 0; i < HITS; i++) { if (i >= uHits) break; vec4 c = uHit[i]; vec2 q = (L - c.xy) / c.z; float r = length(q); if (r > 2.6) continue; float g = min(1., c.w * 3.), D = c.z * .34 * g, e = exp(-(r - 1.) * (r - 1.) * 9.), in1 = step(r, 1.); o += vec3(D * (-(1. - r * r) * in1 + .30 * e), D * (2. * r * in1 - 5.4 * (r - 1.) * e) * q / max(r, .01) / c.z); } return o; }
  vec3 globe(vec3 d){
    float cl = length(d.xy); vec2 p = vec2((atan(d.y, d.x) / (2. * PI) + .5) * 1440. - .5, (.5 - atan(d.z, cl) / PI) * 720. - .5), f = fract(p); ivec2 i = ivec2(floor(p));
    vec4 X = vec4(1., f.x, f.x * f.x, f.x * f.x * f.x), Y = vec4(1., f.y, f.y * f.y, f.y * f.y * f.y);
    mat4 B = mat4(0., 1., 0., 0., -.5, 0., .5, 0., 1., -2.5, 2., -.5, -.5, 1.5, -1.5, .5);
    vec4 a = B * X, b = B * Y, da = B * vec4(0., 1., 2. * f.x, 3. * f.x * f.x), db = B * vec4(0., 1., 2. * f.y, 3. * f.y * f.y); vec3 r = vec3(0.);
    for (int q = 0; q < 4; q++) { int y = clamp(i.y + q - 1, 0, 719); vec4 v;
      for (int k = 0; k < 4; k++) v[k] = texelFetch(uH, ivec2((i.x + k - 1 + 1440) % 1440, y), 0).r;
      float s = dot(v, a); r += vec3(s * b[q], dot(v, da) * b[q], s * db[q]); }
    return vec3(r.x, r.y * 1440. / (2. * PI * uRad * max(cl, .02)), -r.z * 720. / (PI * uRad));
  }
  // x: share of gullied relief, y: strength. Steep measured ground gets ridges and gullies, flat ground gets craters.
  // On Earth water and wind wore the craters away, and lowlands are nearly flat: relief grows with height above the sea.
  vec2 relief(float slope, float h){ slope *= mix(1., .4, gIn); return vec2(max(uSea, uRidgy * smoothstep(.012, .07, slope)), uRough * mix(.3, 1.35, smoothstep(.01, .13, slope)) * mix(1., mix(.05, 1., smoothstep(0., 1100., h)) * (1. + 1.1 * smoothstep(.015, .08, slope)), uSea)); }
  // small ripples of the ground fade out at the shore, or the coastline would repeat like a print
  // inside a sharp patch the measurements already hold the large shapes, so only what is finer than them is generated
  float shore(int k, float h){ float c = mix(1., .15 + .85 * smoothstep(8., 90., h), uSea); return k < 2 ? mix(1., (k == 0 ? 0. : uPF) * c, gIn) : c; }
  vec2 duv(int k, vec2 L){ vec4 D = uDet[k]; return vec2(D.z * L.x - D.w * L.y, D.w * L.x + D.z * L.y) / D.x + uOff[k]; }
  vec2 back(int k, vec2 g){ vec4 D = uDet[k]; return vec2(D.z * g.x + D.w * g.y, -D.w * g.x + D.z * g.y) * D.y / D.x; }`;
  const VERT = COMMON + `
  uniform float uCell, uHalf, uCam; uniform vec2 uOrg; out vec2 vL; out float vH; out vec3 vP;
  float lift(vec2 L, float cell){ vec3 m = macro(dirAt(L)); vec2 w = relief(length(m.yz), m.x); float h = m.x;
    for (int k = 0; k < 3; k++) { float lod = max(0., log2(cell * 1024. / uDet[k].x)); vec2 u = duv(k, L); h += w.y * shore(k, m.x) * uDet[k].y * mix(textureLod(uCrater, u, lod).r, textureLod(uRidge, u, lod).r, w.x); }
    if (uHits > 0 && cell < 70.) h += pits(L).x;
    return h; }
  void main(){
    vec2 g = position.xy, a = abs(g) / uHalf; float m = clamp((max(a.x, a.y) - .72) / .2, 0., 1.);
    g -= mod(g, 2.) * m;                                    // melt into the coarser ring, so no cracks and no popping
    vec2 L = g * uCell + uOrg; float raw = lift(L, uCell * (1. + m)), h = uSea > 0. ? max(raw, 0.) : raw, d = max(length(L), .001), A = d / uRad, s = sin(A * .5);
    vec3 P = vec3((uRad + h) * sin(A) * L.x / d, h * cos(A) - 2. * uRad * s * s - uCam, -(uRad + h) * sin(A) * L.y / d);
    vL = L; vH = raw; vP = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
  }`;
  const SKY = `
  uniform vec3 uSun, uZen, uHor, uSunCol, uGlowHi, uGlowLo; uniform float uAir, uSunSize, uStars, uCloud, uCam, uStorm, uBall, uAirH; uniform sampler2D uClouds; uniform vec2 uCloudAt;
  float hash3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  vec3 sky(vec3 d, float disk){
    float c = max(dot(d, uSun), 0.), y = max(d.y, 0.), low = 1. - smoothstep(-.02, .42, uSun.y), day = smoothstep(-.12, .22, uSun.y);
    vec3 col = vec3(0.);
    if (uAir > 0.) {
      col = mix(uHor, uZen, pow(clamp(y * 1.15, 0., 1.), .55)) * mix(.018, 1., day); col = mix(col, vec3(dot(col, vec3(.3, .6, .1))) * .62, uStorm);
      // fine dust sends blue light forward, so the sky near a low Sun is blue on Mars; on Earth it is orange
      col = mix(col, mix(uGlowHi, uGlowLo, low) * mix(.75, 1.1, day), (pow(c, 5.) * .55 + pow(c, 48.) * .4) * mix(.16, .95, low) * smoothstep(-.22, -.02, uSun.y) * (1. - .8 * uStorm));
      // high up the air lies below: black sky, and a thin bright band along the edge of the globe
      if (disk > 0.) { float low1 = (uBall + uCam) * sqrt(max(0., 1. - d.y * d.y)) - uBall; col *= d.y < 0. ? min(1., 5. * exp(-max(low1, 0.) / uAirH)) : min(1., exp(-uCam / uAirH) * (1. + 4. * exp(-d.y * 7.))); }
      col += uSunCol * (1. - uStorm) * (pow(c, 900.) * .9 + pow(c, 90.) * .12);
    }
    if (uStars > 0. && disk > 0.) { vec3 q = d * 190., i = floor(q); float r = hash3(i); vec3 o = fract(q) - .5; col += vec3(.85, .9, 1.) * step(.9955, r) * smoothstep(.34, .02, length(o)) * (.25 + 1.4 * fract(r * 913.)) * uStars; }
    float cover = 0.;
    if (uCloud > 0. && disk > 0. && d.y > .004) { vec2 q = d.xz / d.y * max(13000. - uCam, 2500.) * vec2(1., -1.) / 90000. + uCloudAt; float n = texture(uClouds, q).r * .62 + texture(uClouds, q * 3. + .37).r * .28 + texture(uClouds, q * 9.).r * .10;
      cover = smoothstep(1. - uCloud, 1.25 - uCloud * .8, n) * smoothstep(.004, .09, d.y) * .85; col = mix(col, (mix(uHor, vec3(1.), .55) * (.62 + .5 * (1. - n)) + uSunCol * pow(c, 6.) * .5) * mix(vec3(.02), mix(vec3(1.), uGlowLo, low * .6), day) * (1. - .5 * uStorm), cover); }
    if (disk > 0.) { disk = (1. - cover) * (1. - .97 * uStorm); float a = acos(min(c, 1.)); col += (uSunCol * 26. * smoothstep(uSunSize * 1.12, uSunSize, a) + uSunCol * .5 * exp(-a * 34.)) * disk; }
    return col;
  }
  vec3 film(vec3 x){ x *= .82; x = clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); return pow(x, vec3(1. / 2.2)); }`;
  const FRAG = COMMON + SKY + `
  uniform mat3 uF; uniform float uHaze, uHazeH, uDusty, uNight, uTime, uLamp, uSoft, uMist, uExpo, uPunch; uniform sampler2D uPC, uPL; uniform vec3 uFwd; uniform vec3 uTint; uniform vec2 uHeat; uniform float uBare, uSeas, uDry; in vec2 vL; in float vH; in vec3 vP; out vec4 o;
  void main(){
    vec3 d = dirAt(vL), e = normalize(vec3(-d.y, d.x, 1e-6)), n = cross(d, e), m = macro(d); float slope = length(m.yz); vec2 w = relief(slope, m.x), g = vec2(0.); float hol = 0., fine = 0.;
    float inside = gIn, eye = length(vP);
    for (int k = 0; k < 4; k++) { vec2 u = duv(k, vL); vec4 t = mix(texture(uCrater, u), texture(uRidge, u), w.x); float q = shore(k, vH); g += back(k, t.gb) * w.y * q; float see = q * (k == 0 ? 1. : smoothstep(uDet[k].x * 22., uDet[k].x * 5., eye)); hol += t.a * (k == 0 ? 1.5 : 1.) * mix(1., see, inside); if (k > 0) fine += t.r * mix(mix(1., q, .75 * uSea), see, inside); }
    // close to the ground: stones and grains, GENERATED
    float close = smoothstep(1500., 120., eye), grit = 0.; if (close > 0.) { vec2 u = duv(3, vL) * 7.3 + .21, v2 = duv(3, vL) * 31. + .57; vec4 a = texture(uCrater, u), b = texture(uRidge, v2); g += (back(3, a.gb) * .16 + back(3, b.gb) * .035) * close * mix(1., .3, uSea); grit = (a.r * .8 + b.r * .7) * close; hol += a.a * close * .8; }
    vec3 pit = uHits > 0 && eye < 9000. ? pits(vL) : vec3(0.); g += pit.yz;
    vec3 G = e * m.y + n * m.z + uE * g.x + uN * g.y, Nn = uF * normalize(d - G), Up = uF * d; float up = dot(Nn, Up), dist = length(vP);
    vec2 uv = vec2(atan(d.y, d.x) / (2. * PI) + .5, .5 + atan(d.z, length(d.xy)) / PI);
    vec4 pic = textureLod(uMap, uv, 0.); if (inside > 0.) { vec4 c = texture(uPC, patchAt(d)); if (uSea > 0.) c.a = smoothstep(-.03, .16, (c.g - c.r) / (c.g + .004)) * (1. - smoothstep(.47, .75, c.r)); if (uAir < .5) c.rgb = mix(vec3(dot(c.rgb, vec3(.3, .6, .1))), c.rgb, .2); pic = mix(pic, c, inside); if (uAir < .5) pic.rgb = min(pic.rgb * 1.15, 1.); } vec3 alb = pow(pic.rgb, vec3(2.2)) * uTint; float lum = dot(alb, vec3(.3, .6, .1));
    // bare rock on steep ground, in layers; dust on the flats
    float cliff = smoothstep(.93, .74, up), band = textureLod(uRidge, vec2(.37, vH / 2100.), 2.).r + .6 * textureLod(uRidge, vec2(.81, vH / 520. + fine * .05), 2.).r;
    vec3 rock = alb * (vec3(.74, .66, .62) + band * 1.15 * uDusty); alb = mix(mix(alb, vec3(lum) * vec3(1.32, .98, .72), .18 * uDusty), rock, cliff);
    float water = 0., snow = 0., river = 0.;
    if (uSea > 0.) {
      // forest: crowns in the fine texture, thicker in hollows, thinner on ridges and steep walls
      float veg = clamp(pic.a * (1. + clamp(hol, -.2, .2) * 2.2) + (pic.a - .5) * .3 * step(.02, pic.a), 0., 1.) * smoothstep(.62, .84, up), crown = texture(uCrater, duv(3, vL) * 5.).r + .7 * texture(uCrater, duv(3, vL) * 17. + .3).r;
      // woods and clearings
      float patchy = texture(uClouds, duv(1, vL) * 2.).r * .6 + texture(uClouds, duv(2, vL) * 3.).r * .4; veg *= smoothstep(.12, .42, patchy + pic.a * .22);
      alb = mix(alb * mix(1., 1.35, pic.a), pow(pic.rgb, vec3(2.2)) * (.92 - crown * 1.1), veg); alb *= .78 + .44 * patchy; alb = mix(alb, vec3(dot(alb, vec3(.3, .6, .1))) * vec3(1.04, 1.02, .80), .34 * pic.a);
      float warm = uHeat.x - uHeat.y * d.z * d.z - vH * .006 + fine * 9. + uSeas * d.z + uDry;   // season, and dry ranges that keep little snow
       snow = (1. - smoothstep(-14., -11., warm)) * smoothstep(.55, .80, up);
      water = smoothstep(1.5, -1.5, vH); alb = mix(alb, vec3(.62, .52, .38) * (.7 + .3 * uTint), (1. - smoothstep(0., 7., vH)) * .55 * (1. - snow));   // a strip of beach
      // rivers wind along the level lines of a noise field; their courses are GENERATED
      float low = (1. - smoothstep(150., 420., vH)) * (1. - smoothstep(.006, .016, slope)) * max(smoothstep(.12, .35, pic.a), uBare) * (1. - snow);
      if (low > 0. && water < 1.) { vec2 u = duv(0, vL) + vec2(texture(uClouds, duv(1, vL)).r - .5, texture(uClouds, duv(1, vL) + .37).r - .5) * .016; const float e = 1. / 256.; float n = texture(uClouds, u).r, gx = textureLod(uClouds, u + vec2(e, 0.), 0.).r - textureLod(uClouds, u - vec2(e, 0.), 0.).r, gy = textureLod(uClouds, u + vec2(0., e), 0.).r - textureLod(uClouds, u - vec2(0., e), 0.).r;
        float away = abs(n - .5) / max(length(vec2(gx, gy)) / (2. * e * uDet[0].x), 1e-6), wide = 150. * low, px = length(vP) * .0016; river = low * (1. - smoothstep(wide - px, wide + px + 12., away)); alb = mix(alb, vec3(.50, .42, .30), (1. - smoothstep(wide, wide * 1.9, away)) * low * .6); water = max(water, river); }
    }
    alb *= 1. + fine * .42 + grit * .55 - clamp(hol, -.1, .16) * 1.5; alb *= 1. - .45 * smoothstep(0., -14., pit.x); alb = clamp(mix(alb, vec3(.56, .60, .67), snow), .006, .9); if (uSea > .5) { float wh = smoothstep(.30, .50, min(alb.r, min(alb.g, alb.b))) * (1. - water); alb = mix(alb, vec3(.56, .60, .67), wh * .9); alb = mix(alb, vec3(.20, .18, .165) * (.8 + .4 * uTint), wh * (1. - smoothstep(.78, .93, up + fine * .4)) * .92); }
    if (uPunch > 0.) { float q = dot(alb, vec3(.3, .6, .1)); alb *= mix(1., clamp(pow(q / .30, 1.5), .25, 1.7), uPunch * smoothstep(.2, .8, uSun.y)); }   // a high Sun casts no shadows: what is left to see is light and dark ground
    float sh = 1.; vec3 S = transpose(uF) * uSun; float t = mix(1600., 380., inside), grow = mix(1.55, SHADOW > 8 ? 1.68 : 2.3, inside);
    for (int i = 0; i < SHADOW; i++) { vec3 q = normalize(d + S * t / uRad); float ray = max(vH, uSea > 0. ? 0. : vH) + mix(60., 25., inside) + eye * .006 + t * dot(S, d) + t * t / (2. * uRad); vec2 v = vec2(atan(q.y, q.x) / (2. * PI) + .5, .5 - atan(q.z, length(q.xy)) / PI);
      float top = textureLod(uHL, v, 0.).r; if (inside > 0.) { vec2 z = patchAt(q); if (z.x < 1. && z.y > 0. && z.y < 1.) top = mix(top, textureLod(uPL, z, 0.).r, inside); }
      sh = min(sh, 1. + (ray - top) / (t * .035)); t *= grow; }
    sh = clamp(sh, 0., 1.); float nl = max(dot(Nn, uSun), 0.) * smoothstep(-.03, .05, uSun.y), ao = clamp(1. - hol * 3.2, .35, 1.15), day = smoothstep(-.12, .22, uSun.y);
    vec3 amb = (uAir > 0. ? mix(uHor, uZen, .35) * uSoft * mix(.02, 1., day) : vec3(.016)) * (.55 + .45 * up) * ao;
    // the ship's own lamps, and faint starlight when the Sun is down
    float beam = uLamp * smoothstep(.72, .97, dot(vP / dist, uFwd)) * 5.5 / (1. + dist * dist / 7e5) * max(dot(Nn, -vP / dist), 0.); vec3 night = vec3(.26, .33, .47) * (1. - day) * (.4 + .6 * max(Nn.y, 0.)) * ao;
    vec3 col = alb * (uSunCol * 2.9 * nl * sh * mix(1., ao, .4) * (1. - .85 * uStorm) + amb * (1. - .35 * uStorm) + vec3(.035, .042, .06) * uNight + night + vec3(.92, .96, 1.) * beam);
    if (uCloud > 0.) { vec2 q = (vL + vec2(uSun.x, -uSun.z) / max(uSun.y, .15) * 9000.) / 90000. + uCloudAt; float n = texture(uClouds, q).r * .62 + texture(uClouds, q * 3. + .37).r * .38; col *= 1. - .42 * smoothstep(1. - uCloud, 1.25 - uCloud * .8, n) * day; }
    if (water > 0.) {
      // three wave trains with unrelated lengths and headings, stronger where gusts pass
      float gust = .35 + 1.3 * texture(uClouds, duv(1, vL) * 1. + uTime * .0006).r; vec2 a = back(3, texture(uRidge, duv(3, vL) * 2. + vec2(uTime * .011, uTime * .007)).gb) * 230., b = back(2, texture(uRidge, duv(2, vL) * 11. - vec2(uTime * .012, -uTime * .008)).gb) * 1450., big = back(1, texture(uRidge, duv(1, vL) * 43. + uTime * .009).gb) * 8300.;
      a *= .22; b *= .025; big *= .0037;
      vec3 v = -vP / dist, Nw = normalize(Up + uF * (uE * (a.x + b.x + big.x) + uN * (a.y + b.y + big.y)) * .0085 * gust * (1. - .8 * river)), r = reflect(-v, Nw); r.y = abs(r.y); float deep = max(max(-vH, 0.), river * 5.), fr = .02 + .98 * pow(1. - max(dot(v, Nw), 0.), 5.) * .8, far = smoothstep(4e3, 9e4, dist);
      vec3 body = mix(alb * vec3(.32, .70, .66) + vec3(0., .02, .02), vec3(.022, .125, .145), 1. - exp(-deep / 9.)); body = mix(body, vec3(.006, .040, .085), 1. - exp(-deep / 160.)); body = mix(body, vec3(.055, .085, .060), river);
      vec3 sea = body * (uSunCol * 2.3 * max(uSun.y, 0.) + mix(uHor, uZen, .5) * .5 * day) * mix(1., .8, fr) + sky(normalize(r), 0.) * fr;
      float s = max(dot(normalize(r), uSun), 0.); sea += uSunCol * (pow(s, mix(700., 90., far)) * mix(5., .9, far) + pow(s, 24.) * .10) * smoothstep(-.02, .06, uSun.y);
      sea = mix(sea, vec3(.85, .9, .92) * (uSunCol * max(uSun.y, .05) * 1.6 + .25 * day), (1. - step(.01, river)) * smoothstep(1.1, 0., deep) * smoothstep(.45, .75, texture(uClouds, duv(2, vL) * 5. + uTime * .004).r * .6 + texture(uClouds, duv(1, vL) * 7.).r * .4) * .4);   // surf
      col = mix(col, sea, water);
    }
    col *= uExpo;   // the camera stops down when the Sun stands high
    // SKY-171: mist that lies in valleys while the Sun is low, thicker the deeper the ground is below its surroundings; its shape is GENERATED
    if (uMist > 0. && water < .5) { float mean = textureLod(uHL, vec2(uv.x, 1. - uv.y), 0.).r; vec2 q = (vL / 90000. + uCloudAt) * 4.; float n = texture(uClouds, q).r * .6 + texture(uClouds, q * 4. + .2).r * .3 + texture(uClouds, q * 13.).r * .1;
      float f = smoothstep(40., 620., mean - vH - 260. * (n - .5)) * smoothstep(.28, .62, n) * uMist * smoothstep(250., 2600., dist); vec3 lit = mix(uHor, vec3(1.), .35) * (.34 + .30 * day) * mix(.03, 1., day) + uSunCol * .34 * max(uSun.y, 0.) + uSunCol * .30 * pow(max(dot(vP / dist, uSun), 0.), 6.) * smoothstep(-.05, .1, uSun.y); col = mix(col, lit, clamp(f, 0., .93)); }
    if (uHaze > 0.) { float dy = vP.y, k = dy / uHazeH, dens = uHaze * exp(-max(uCam, 0.) / uHazeH) * (abs(k) < .001 ? 1. : (1. - exp(-k)) / k), f = 1. - exp(-dens * dist);
      vec3 v = vP / dist; col = mix(col, sky(normalize(vec3(v.x, max(v.y, .015), v.z)), 0.), clamp(f, 0., 1.)); }
    o = vec4(film(col), 1.);
  }`;

  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, p, b, q) => a.map((v, i) => v * p + b[i] * q);
  const D2R = Math.PI / 180, dirOf = (lat, lon) => [Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R)];

  /* a repeating sheet of cloud, GENERATED */
  function clouds() {
    const n = 256, o = new Float32Array(n * n), px = new Uint8Array(n * n * 4); let seed = 77; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let P = 4, A = 1; P <= 64; P *= 2, A *= 0.56) { const g = Float32Array.from({ length: P * P }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x * P / n, v = y * P / n, i = u | 0, j = v | 0, a = ss(0, 1, u - i), b = ss(0, 1, v - j), k = (p, q) => g[(q % P) * P + p % P]; o[y * n + x] += A * ((k(i, j) * (1 - a) + k(i + 1, j) * a) * (1 - b) + (k(i, j + 1) * (1 - a) + k(i + 1, j + 1) * a) * b); } }
    let lo = 9, hi = -9; for (const v of o) { lo = Math.min(lo, v); hi = Math.max(hi, v); } o.forEach((v, i) => { px[i * 4] = 255 * (v - lo) / (hi - lo); px[i * 4 + 3] = 255; });
    const t = new T.DataTexture(px, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  /* Earth's colours are worked out here from the heights and the climate of the era */
  async function earthMap(w, h) {
    const E = window.ExploreEras; let photo = null; if (w.photo) { const im = await new T.ImageLoader().loadAsync(w.photo), g = canvas(W, H).getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, W, H); photo = g.getImageData(0, 0, W, H).data; }
    const px = await E.paintSoft(h, w, photo), c = canvas(W, H); c.getContext("2d").putImageData(new ImageData(E.chart(h, px), W, H), 0, 0);
    const t = new T.DataTexture(px, W, H); t.flipY = true; t.magFilter = T.LinearFilter; t.needsUpdate = true; return { t, c };
  }

  class Flight {
    constructor(renderer, lowEnd) {
      this.scene = new T.Scene(); this.lowEnd = lowEnd; this.rings = []; this.manual = false; this.input = { x: 0, y: 0 }; this.hits = []; this.murk = 0; this.patch = null;
      this.n = lowEnd ? 96 : 144; this.levels = lowEnd ? 11 : 11; this.cell0 = lowEnd ? 22 : 13;
      const u = this.u = { uH: { value: null }, uHL: { value: null }, uRidge: { value: null }, uCrater: { value: null }, uMap: { value: null }, uRad: { value: 1 }, uRidgy: { value: 1 }, uRough: { value: 1 },
        uE: { value: new T.Vector3() }, uN: { value: new T.Vector3() }, uU: { value: new T.Vector3() }, uF: { value: new T.Matrix3() }, uCam: { value: 0 },
        uDet: { value: DET.map((d) => new T.Vector4(d[0], d[1], Math.cos(d[2]), Math.sin(d[2]))) }, uOff: { value: DET.map(() => new T.Vector2()) },
        uSun: { value: new T.Vector3(0, 1, 0) }, uZen: { value: new T.Color() }, uHor: { value: new T.Color() }, uSunCol: { value: new T.Color() }, uAir: { value: 1 }, uSunSize: { value: 0.004 }, uStars: { value: 0 },
        uHaze: { value: 0 }, uHazeH: { value: 11000 }, uDusty: { value: 1 }, uTint: { value: new T.Vector3(1, 1, 1) }, uNight: { value: 0 },
        uSea: { value: 0 }, uHeat: { value: new T.Vector2() }, uBare: { value: 0 }, uSeas: { value: 0 }, uDry: { value: 0 }, uTime: { value: 0 }, uP: { value: null }, uPC: { value: null }, uPL: { value: null }, uPB: { value: new T.Vector4() }, uPN: { value: new T.Vector2() }, uPF: { value: 0.3 }, uHit: { value: Array.from({ length: HITS }, () => new T.Vector4(0, 0, 1, 0)) }, uHits: { value: 0 }, uStorm: { value: 0 }, uBall: { value: 1 }, uAirH: { value: 11000 }, uLamp: { value: 0 }, uMist: { value: 0 }, uExpo: { value: 1 }, uPunch: { value: 0 }, uSoft: { value: 0.42 }, uFwd: { value: new T.Vector3(0, 0, -1) }, uGlowHi: { value: new T.Color() }, uGlowLo: { value: new T.Color() }, uCloud: { value: 0 }, uClouds: { value: clouds() }, uCloudAt: { value: new T.Vector2() } };
      const grid = (hole) => { const n = this.n, q = n / 2, p = new Float32Array((n + 1) * (n + 1) * 3), ix = []; let k = 0;
        for (let y = 0; y <= n; y++) for (let x = 0; x <= n; x++) { p[k++] = x - q; p[k++] = y - q; p[k++] = 0; }
        const r = q / 2 - 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x - q, Y = y - q; if (hole && X >= -r && X < r && Y >= -r && Y < r) continue; const a = y * (n + 1) + x, b = a + 1, c = a + n + 1; ix.push(a, b, c, b, c + 1, c); }
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setIndex(ix); return g; };
      const full = grid(false), ring = grid(true), frag = FRAG.replaceAll("SHADOW", lowEnd ? "6" : "11").replaceAll("HITS", String(HITS)), vert = VERT.replace("precision highp float;", "").replaceAll("HITS", String(HITS));
      for (let l = 0; l < this.levels; l++) {
        const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms: Object.assign({}, u, { uCell: { value: this.cell0 * 2 ** l }, uHalf: { value: this.n / 2 }, uOrg: { value: new T.Vector2() } }) });
        const mesh = new T.Mesh(l ? ring : full, mat); mesh.frustumCulled = false; mesh.renderOrder = 1 + l; this.scene.add(mesh); this.rings.push(mesh);
      }
      const dome = new T.Mesh(new T.SphereGeometry(4e5, 32, 24), new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, depthWrite: false, depthTest: false, uniforms: u,
        vertexShader: "out vec3 v; void main(){ v = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }", fragmentShader: "precision highp float; in vec3 v; out vec4 o;" + SKY + "void main(){ o = vec4(film(sky(normalize(v), 1.)), 1.); }" }));
      dome.frustumCulled = false; dome.renderOrder = 0; this.scene.add(dome);
      this.moonGlobe = new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { uMap: { value: null }, uSun: u.uSun }, depthTest: false, depthWrite: false,
        vertexShader: "out vec2 t; out vec3 n; void main(){ t = uv; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "precision highp float; uniform sampler2D uMap; uniform vec3 uSun; in vec2 t; in vec3 n; out vec4 o; void main(){ vec3 c = texture(uMap, t).rgb; float l = smoothstep(-.05, .5, dot(normalize(n), uSun)); o = vec4(c * l * 1.25 + vec3(.25, .45, .8) * pow(1. - abs(n.z), 3.) * l * .4, 1.); }" }));
      this.moonGlobe.renderOrder = 0.5; this.moonGlobe.visible = false; this.scene.add(this.moonGlobe);
    }
    async load(w) {
      const [g, t, pic] = await Promise.all([loadGrid(w.grid), loadTiles(), w.sea ? loadGrid(w.grid).then((q) => earthMap(w, q.h)) : new T.TextureLoader().loadAsync(w.map)]), map = pic.t || pic;
      map.wrapS = T.RepeatWrapping; map.minFilter = T.LinearFilter; map.generateMipmaps = false;
      this.world = w; this.g = g; this.t = t; this.mapImage = pic.c || map.image; const u = this.u;
      u.uH.value = g.exact; u.uHL.value = g.soft; u.uRidge.value = t[0].tex; u.uCrater.value = t[1].tex; if (u.uMap.value) u.uMap.value.dispose(); u.uMap.value = map; u.uRad.value = w.R;
      u.uRidgy.value = w.ridgy; u.uRough.value = w.rough; u.uZen.value.setRGB(...w.zen); u.uHor.value.setRGB(...w.hor); u.uSunCol.value.setRGB(...w.sunCol); u.uAir.value = w.air; u.uSunSize.value = w.sunSize;
      u.uStars.value = w.stars; u.uHaze.value = w.haze; u.uDusty.value = w.dusty; u.uTint.value.set(...w.tint); u.uNight.value = w.air ? 0 : 1; u.uHazeH.value = w.hazeH || 11000; u.uAirH.value = (w.hazeH || 11000) * 0.9; u.uBall.value = w.R; u.uSoft.value = w.soft || 0.42; u.uSea.value = w.sea || 0; u.uCloud.value = w.cloud || 0; u.uBare.value = w.veg === 0 ? 1 : 0; if (w.heat) u.uHeat.value.set(...w.heat);
      this.patch = null; this.wanted = null; u.uPN.value.set(0, 0); this.sub = null; this.murk = 0; this.hazy = 1;
      const [hi, low] = w.glow || [[.42, .60, .80], [.42, .60, .80]]; u.uGlowHi.value.setRGB(...hi); u.uGlowLo.value.setRGB(...low);
      if (w.earth) { if (!this.moonGlobe.material.uniforms.uMap.value) this.moonGlobe.material.uniforms.uMap.value = await new T.TextureLoader().loadAsync("./assets/planets/earth_day_2k.webp"); }
    }
    async chart(w) { const q = await loadGrid(w.grid), m = await earthMap(w, q.h); m.t.dispose(); return m.c; }
    /* site.view: [lat, lon, metres above ground, lat, lon looked at]: the picture people know the place by */
    start(site) {
      this.site = site; this.leg = 0; const V = site.view, p = V || site.path[0], q = V ? V.slice(3) : site.path[1]; if (!V) this.leg = 1;
      this.U = dirOf(p[0], p[1]); const E = norm([-this.U[1], this.U[0], 1e-9]); this.E = E; this.N = cross(this.U, E);
      this.off = DET.map((d, k) => [((p[0] * 37.31 + k * 0.37) % 1 + 1) % 1, ((p[1] * 21.77 + k * 0.61) % 1 + 1) % 1]);   // the same place always gets the same generated detail
      this.x = 0; this.y = 0; this.time = 0; this.head = this.bearing(dirOf(q[0], q[1])); this.roll = 0; this.pitch = 0; this.turn = 0; this.boost = 0; this.hits = []; this.setSun(site.sunEl == null ? 24 : site.sunEl);
      this.gnd = this.ground(0, 0); this.alt = this.gnd + (V ? V[2] : site.clear); this.speed = this.cruise(); this.vs = 0; this.travel = 0; this.hold = V ? 7 : 0;
    }
    /* today's Sun stands where it really is: sub = [lat, lon] of the point right below it. Eras of the past keep the light their scene was made for */
    setSun(el) { const u = this.u; u.uSeas.value = this.sub && this.world.sea ? this.sub[0] / 23.44 * 16 : 0; u.uDry.value = (this.site && this.site.dry) || 0; if (this.sub) { this.sunDir = dirOf(this.sub[0], this.sub[1]); return; } const az = (this.site.sunAz || 120) * D2R, e = el * D2R, E0 = norm([-this.U[1], this.U[0], 1e-9]), N0 = cross(this.U, E0); this.sunDir = norm(mix(mix(E0, Math.sin(az) * Math.cos(e), N0, Math.cos(az) * Math.cos(e)), 1, this.U, Math.sin(e))); }
    /* degrees of the Sun above the horizon here */
    sunEl() { return Math.asin(Math.max(-1, Math.min(1, dot(this.sunDir, this.U)))) / D2R; }
    /* higher means faster, so that crossing a continent does not take hours */
    cruise() { const c = Math.max(0, this.alt - this.gnd); return Math.min(12000, 150 + 0.33 * Math.min(c, 2000) + 0.13 * Math.max(0, c - 2000)); }
    /* which sharp patch lies here; loaded in the background */
    async near(all) {
      const u = this.u, w = this.world, [la, lo] = this.latlon(), p = (w.patches || []).find((q) => { const x = ((lo * D2R - q.b[0]) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), y = q.b[1] - la * D2R; return x < q.b[2] && y > 0 && y < q.b[3]; });
      if ((this.patch && this.patch.p.id) === (p && p.id)) return; if (this.wanted === (p && p.id) && !all) return; this.wanted = p && p.id; let P = null; if (p) { try { P = await loadPatch(p); } catch (e) { console.warn(e); return; } if (this.world !== w || this.wanted !== p.id) return; }
      this.patch = P; if (P) { u.uP.value = P.t; u.uPL.value = P.l; u.uPC.value = P.c; u.uPB.value.set(...p.b); u.uPN.value.set(p.w, p.h); u.uPF.value = p.f; } else u.uPN.value.set(0, 0);
    }
    bearing(d) { return Math.atan2(dot(d, this.E), dot(d, this.N)); }
    at(x, y) { const d = Math.max(Math.hypot(x, y), 1e-3), a = d / this.world.R; return mix(mix(this.E, x / d, this.N, y / d), Math.sin(a), this.U, Math.cos(a)); }
    ground(x, y) {
      const w = this.world, d = this.at(x, y), m = macro(this.g.h, w.R, d), P = this.patch && fine(this.patch, w.R, d), k0 = P ? P[2] : 0; if (P) { m[0] += (P[0] - m[0]) * k0; m[1] += (P[1] - m[1]) * k0; }
      const sl = m[1] * (1 - 0.6 * k0), r0 = w.ridgy * ss(0.012, 0.07, sl), s = w.rough * (0.3 + 1.05 * ss(0.01, 0.13, sl)) * (w.sea ? (0.05 + 0.95 * ss(0, 1100, m[0])) * (1 + 1.1 * ss(0.015, 0.08, sl)) : 1), r = w.sea ? 1 : r0, sh = w.sea ? 0.15 + 0.85 * ss(8, 90, m[0]) : 1; let h = m[0];
      for (let k = 0; k < 3; k++) { const q = k < 2 ? 1 + ((k ? this.patch ? this.patch.p.f : 1 : 0) * sh - 1) * k0 : sh; if (q < 0.01) continue; const D = DET[k], c = Math.cos(D[2]), z = Math.sin(D[2]), u = (c * x - z * y) / D[0] + this.off[k][0], v = (z * x + c * y) / D[0] + this.off[k][1]; h += s * q * D[1] * (bil(this.t[1].h, u, v) * (1 - r) + bil(this.t[0].h, u, v) * r); }
      return w.sea ? Math.max(h, 0) : h;
    }
    /* where a line from the ship in direction d (x east, y up, z south) meets the ground: [x, y north, height, distance] or null */
    aim(d, far) { const R = this.world.R; let t = 4; for (let i = 0; i < 90 && t < (far || 9000); i++) { const x = d.x * t, y = -d.z * t, h = this.alt + d.y * t + (x * x + y * y) / (2 * R), g = this.ground(x, y); if (h - g < 1.5) return [x, y, g, t]; t += Math.max(3, Math.min(400, (h - g) * 0.55)); } return null; }
    /* a crater where a shot lands */
    dig(x, y, r) { this.hits.push({ d: this.at(x, y), r, t: 0 }); if (this.hits.length > HITS) this.hits.shift(); }
    local(d) { const e = dot(d, this.E), n = dot(d, this.N), l = Math.max(1e-9, Math.hypot(e, n)), a = Math.atan2(l, dot(d, this.U)) * this.world.R; return [e / l * a, n / l * a]; }
    latlon() { const u = this.U; return [Math.atan2(u[2], Math.hypot(u[0], u[1])) / D2R, Math.atan2(u[1], u[0]) / D2R]; }
    step(dt) {
      const s = this.site, R = this.world.R, b = this.boosting && !this.brake ? 1 : 0, br = this.brake || 0; this.boost += (b - this.boost) * (1 - Math.exp(-dt * (b ? 2.2 : 1.2))); this.time += dt; let want, climb;
      this.speed += (this.cruise() * (this.pace == null ? 1 : this.pace) * (1 + 4 * this.boost) * (1 - 0.72 * br) - this.speed) * (1 - Math.exp(-dt * (br > 0.1 ? 2.4 : this.boost > 0.3 ? 1.9 : 1.4))); const v = this.speed;
      const ahead = (list, drop) => { let top = -1e9; for (const f of list) top = Math.max(top, this.ground(Math.sin(this.head) * v * f, Math.cos(this.head) * v * f) - f * drop); return top; };
      if (!this.manual) {
        const q = s.path[this.leg % s.path.length], T1 = dirOf(q[0], q[1]);
        if (Math.acos(Math.min(1, dot(T1, this.U))) * R < Math.max(6000, v * 6)) this.leg++;
        want = this.bearing(T1) - this.head; want = Math.atan2(Math.sin(want), Math.cos(want)); want = Math.max(-1, Math.min(1, want * 1.6)) * 0.16;
        this.hold = Math.max(0, this.hold - dt); if (this.hold > 0) want *= 0.15;      // first a moment to take in the view
        climb = this.hold > 0 ? 0 : Math.max(-v * 0.24, Math.min(v * 0.5, (ahead([0, 1.2, 2.6, 4.5, 7, 10], 60) + s.clear * 0.6 - this.alt) * 0.42));
      } else {
        want = this.input.x * (0.70 + 0.45 * br); climb = this.input.y * Math.max(70, v * 0.6);   // braking turns tighter
        /* SKY-171: the ship helps a pilot who flies level, less so at full boost, and not one who dives: then it hits the ground */
        const help = this.input.y < -0.15 ? 0 : 1 - 0.55 * this.boost, top = ahead([0, 0.5, 1.1, 1.9, 3], 25) + 30; if (help && this.alt + climb * 0.6 < top) climb = Math.max(climb, Math.min(v * 0.9 + 60, (top - this.alt) * 1.5) * help);
      }
      const k = 1 - Math.exp(-dt * (this.manual ? 3.4 : 1.7)); this.turn += (want - this.turn) * k; this.vs += (climb - this.vs) * k; this.head += this.turn * dt; for (const h of this.hits) h.t += dt;
      this.roll += (Math.max(-0.85, Math.min(0.85, this.turn * 1.45)) - this.roll) * k; this.pitch += (Math.atan2(this.vs, v) * 0.75 - this.pitch) * k; this.alt += this.vs * dt; this.travel += v * dt;
      const dx = Math.sin(this.head) * v * dt, dy = Math.cos(this.head) * v * dt, a = v * dt / R, F = mix(this.E, Math.sin(this.head), this.N, Math.cos(this.head)), S = mix(this.E, Math.cos(this.head), this.N, -Math.sin(this.head));
      const U2 = norm(mix(this.U, Math.cos(a), F, Math.sin(a))), F2 = norm(mix(F, Math.cos(a), this.U, -Math.sin(a)));   // carry the frame along the sphere without turning it
      this.U = U2; this.E = norm(mix(F2, Math.sin(this.head), S, Math.cos(this.head))); this.N = cross(this.U, this.E); this.x += dx; this.y += dy;
      DET.forEach((D, i) => { const c = Math.cos(D[2]), z = Math.sin(D[2]), o = this.off[i]; o[0] = (o[0] + (c * dx - z * dy) / D[0]) % 1; o[1] = (o[1] + (z * dx + c * dy) / D[0]) % 1; });
      const g0 = this.gnd, g1 = this.gnd = this.ground(0, 0); this.scrape = Math.max(0, (this.scrape || 0) - dt * 3.5); this.bump = Math.max(0, (this.bump || 0) - dt);
      if (this.manual && this.time > 1.5) {
        const min = g1 + 11; if (this.alt < min) {
          const rise = Math.max(-v, Math.min(v * 0.9, (g1 - g0) / Math.max(dt, 1e-3))), into = rise - this.vs; this.alt = min;
          if (into > 24 && !this.bump) { const q = window.ExploreRace.knock(into, v); this.crash = Math.max(this.crash || 0, q.k); this.speed *= q.keep; this.vs = Math.max(rise, 0) + q.up; this.turn += (Math.random() - 0.5) * 0.9 * q.k; this.roll += (Math.random() - 0.5) * 0.9 * q.k; this.bump = 0.28; }
          else { this.vs = Math.max(this.vs, rise, 0); this.speed *= Math.exp(-dt * 0.9); this.scrape = 1; }
        }
      } else { const min = g1 + 34; if (this.alt < min) { this.alt += (min - this.alt) * Math.min(1, dt * 7); if (this.alt < g1 + 14) this.alt = g1 + 14; this.vs = Math.max(this.vs, 0); } }
    }
    pose(cam, yaw, pitch) {
      const u = this.u; u.uU.value.set(...this.U); u.uE.value.set(...this.E); u.uN.value.set(...this.N); u.uCam.value = this.alt; u.uTime.value = this.time; const k1 = 1 / 90000; u.uCloudAt.value.set((this.x * k1 + this.time * 0.00012) % 1, (this.y * k1) % 1);
      u.uF.value.set(...this.E, ...this.U, -this.N[0], -this.N[1], -this.N[2]); u.uSun.value.set(dot(this.sunDir, this.E), dot(this.sunDir, this.U), -dot(this.sunDir, this.N)).normalize();
      this.off.forEach((o, i) => u.uOff.value[i].set(o[0], o[1]));
      for (const m of this.rings) { const c = m.material.uniforms.uCell.value * 2; m.material.uniforms.uOrg.value.set(Math.round(this.x / c) * c - this.x, Math.round(this.y / c) * c - this.y); }
      const up = Math.max(0, this.alt - this.gnd), tilt = this.tilt = (this.site.look || -0.17) - 0.16 * ss(6000, 60000, up); cam.position.set(0, 0, 0); cam.rotation.set(this.pitch + tilt + pitch, -this.head + yaw, -this.roll, "YXZ");
      const near = Math.max(1.5, Math.min(25, up * 0.12)); if (Math.abs(near - cam.near) > near * 0.1) { cam.near = near; cam.updateProjectionMatrix(); }
      const el = u.uSun.value.y, w = this.world, dark = 1 - ss(-0.14, 0.02, el); u.uFwd.value.set(0, 0, -1).applyEuler(new T.Euler(this.pitch + tilt - 0.1, -this.head, 0, "YXZ")); u.uLamp.value = 1 - ss(-0.02, 0.10, el); u.uStars.value = w.air ? Math.max(0, dark - 0.2) * 0.7 * (1 - this.murk) : w.stars; u.uHaze.value = w.haze * (0.62 + ((this.hazy || 1) - 1) * Math.exp(-up / 6000)); u.uStars.value = Math.max(u.uStars.value, w.air ? 0.45 * ss(25000, 70000, up) : 0); u.uStorm.value = this.murk; { const hi = ss(0.12, 0.80, el); u.uExpo.value = 1 - hi * (w.sea ? 0.14 : w.air ? 0.42 : 0.74); u.uPunch.value = w.sea ? 0 : w.air ? 0.7 : 1; } u.uMist.value = w.air ? (w.sea ? 0.9 : 0.45) * (1 - 0.75 * ss(0.35, 0.75, el)) * (this.lowEnd ? 0 : 1) : 0;
      u.uHits.value = this.hits.length; this.hits.forEach((h, i) => { const [x, y] = this.local(h.d); u.uHit.value[i].set(x, y, h.r, h.t); });
      if (this.world.earth) { const e = this.world.earth, d = dirOf(e[0], e[1]), g = this.moonGlobe; g.visible = true; g.position.set(dot(d, this.E), dot(d, this.U), -dot(d, this.N)).multiplyScalar(3e5); g.scale.setScalar(3e5 * 0.0166 * 1.6); if (dot(d, this.U) < -0.02) g.visible = false; } else this.moonGlobe.visible = false;
    }
  }
  window.ExploreFlight = Flight; window.ExploreFlight.unpatch = unpatch; Object.assign(Flight, { COMMON: COMMON.replace("HITS", String(HITS)).split("HITS").join(String(HITS)), SKY }); window.ExploreTiles = loadTiles;
})();
