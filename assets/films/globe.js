/* SKY-174: a planet through its ages: molten, under water, frozen, green. Land comes from height maps (the PALEOMAP reconstructions of
   Scotese & Wright 2018 from 540 million years ago on); before that no map exists and the land is made up.
   SKY-227: new G.Globe({ hd: true }) draws the Earth (or, with moon: true, the Moon) from the large maps in assets/films/data/hd/;
   without it the globe is the light one other films use. */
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
  const VS = "out vec3 p; uniform vec4 uBulge; void main(){ p = position; float lift = uBulge.w * pow(max(dot(normalize(position), uBulge.xyz), 0.), 5.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (1. + lift), 1.); }";
  /* ---------- SKY-227: the Earth of the Earth film, from real maps ----------
     Every age has a colour map and a height map (hd/earth-age-*, earth-alt-*; today's are NASA's Blue Marble and Terrain Tiles).
     On top: the cloud layer with its height, the sea with its glint, city lights, and air worked out from Rayleigh, Mie and ozone. */
  const RE = 6371, THICK = 1.7;  // the air is drawn a little thicker than it is, so that it can be seen from far off
  const HR = 8.0, HM = 1.2, TOP = 60, ozone = (h) => Math.max(0, 1 - Math.abs(h - 25) / 15);
  let lut = null;
  /* kilometres of air (Rayleigh, Mie, ozone) between a height and space, towards a sun at a given cosine */
  function sunColumns() {
    if (lut) return lut; const W = 128, H = 32, d = new Uint16Array(W * H * 4), r0 = RE;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const mu = -0.3 + 1.3 * i / (W - 1), h = TOP * (j / (H - 1)) ** 2, r = r0 + h, b = r * mu, far = -b + Math.sqrt(b * b - r * r + (r0 + TOP) ** 2), N = 96; let R = 0, M = 0, O = 0, hit = false;
      for (let k = 0; k < N; k++) { const a = (k / N) ** 2 * far, c = ((k + 1) / N) ** 2 * far, t = (a + c) / 2, z = Math.sqrt(r * r + t * t + 2 * r * t * mu) - r0; if (z < -0.5) { hit = true; break; } const ds = c - a; R += Math.exp(-Math.max(z, 0) / HR) * ds; M += Math.exp(-Math.max(z, 0) / HM) * ds; O += ozone(z) * ds; }
      if (hit) { R = 3000; M = 3000; O = 3000; }
      d.set([half(Math.min(R, 3000)), half(Math.min(M, 3000)), half(Math.min(O, 3000)), half(1)], (j * W + i) * 4);
    }
    lut = new T.DataTexture(d, W, H, T.RGBAFormat, T.HalfFloatType); lut.minFilter = lut.magFilter = T.LinearFilter; lut.needsUpdate = true; return lut;
  }
  const AIR = `uniform sampler2D uTrans; uniform vec3 uAir; uniform float uHaze;
    vec3 betaR(){ return vec3(.0058, .01356, .0331) * clamp(uAir / vec3(.26, .50, 1.), 0., 2.6); }
    const vec3 betaO = vec3(.00065, .00188, .000085);
    /* what is left of sunlight at height h (km) with the sun at cosine mu */
    vec3 sunlight(float mu, float h){ vec3 c = textureLod(uTrans, vec2((clamp((mu + .3) / 1.3, 0., 1.) * 127. + .5) / 128., (sqrt(clamp(h / 60., 0., 1.)) * 31. + .5) / 32.), 0.).rgb; return exp(-(betaR() * c.x + .0044 * (1. + uHaze * 14.) * c.y + betaO * c.z)); }`;
  /* derivative of the map coordinate taken from the direction itself: no seam at the date line */
  const UV = `vec2 uvOf(vec3 q){ return vec2(atan(q.x, q.z) / 6.2831853 + .5, .5 + asin(clamp(q.y, -1., 1.)) / 3.14159265); }
    vec2 duv(vec3 q, vec3 d){ float k = max(q.x * q.x + q.z * q.z, 1e-4); return vec2((d.x * q.z - d.z * q.x) / k / 6.2831853, d.y / sqrt(k) / 3.14159265); }`;

  const HD_FS = (steps) => K.NOISE + UV + AIR + `
    in vec3 p; out vec4 o;
    uniform sampler2D uA, uB, uCA, uCB, uHA, uHB, uCloudMap, uLights, uDayNear, uNightNear;
    uniform vec4 uHit; uniform vec2 uHeat; uniform vec3 uSun, uEye, uSunC, uBase, uWater, uShoal, uCloudC;
    uniform float uMix, uSea, uSunK, uT, uLava, uVeg, uCloud, uDry, uCity, uAirK, uRing, uAmb, uSnow, uRust, uAlgae, uStorm, uFireK, uVeilK, uSheet, uSpark, uOld, uTodayA, uTodayB, uShift, uNear, uIn, uThin;
    uniform vec4 uSweep, uImp[6], uFire, uVeil, uKT;
    vec3 h3(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
    vec2 cells(vec3 q){ vec3 c = floor(q), f = q - c, o = step(.5, f) * 2. - 1.; float a = 8., b = 8., id = 0.; for (int i = 0; i < 8; i++) { vec3 g = vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1) * o; vec3 h = h3(c + g); vec3 r = g + .18 + .64 * h - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = fract(h.x * 7.31 + h.y * 3.17); } else if (d < b) b = d; } return vec2(sqrt(b) - sqrt(a), id); }
    vec3 ember(float k){ return mix(mix(vec3(.16, .006, .0), vec3(1.15, .12, .008), smoothstep(0., .45, k)), mix(vec3(2.6, .62, .05), vec3(4.6, 2.3, .55), smoothstep(.75, 1.1, k)), smoothstep(.4, .8, k)); }
    float ang(vec3 a, vec3 b){ return acos(clamp(dot(a, b), -1., 1.)); }
    vec3 vnoise(vec3 q){ return vec3(texture(uN, q).r, texture(uN, q + .37).r, texture(uN, q + .71).r) - .5; }
    float km(float v){ float s = v * 2. - 1.; return s * abs(s) * 9.; }
    float heightAt(vec3 q, vec2 gx, vec2 gy){ vec2 c = uvOf(q); float a = km(textureGrad(uHA, c, gx, gy).r); if (uMix > .001) a = mix(a, km(textureGrad(uHB, c, gx, gy).r), uMix); return a; }
    float crag(vec3 q){ float a = 1. - abs(texture(uN, q * 6.3).r * 2. - 1.), b = 1. - abs(texture(uN, q * 15. + .4).r * 2. - 1.); return pow(a, 7.) * .75 + pow(b, 6.) * .45; }
    vec4 cyclone(int i){ vec4 S[7] = vec4[7](vec4(.55, .42, .72, .34), vec4(-.20, -.36, .91, .30), vec4(-.90, .30, .30, .36), vec4(.86, -.40, -.32, .28), vec4(.10, .55, -.83, .32), vec4(-.62, -.50, -.60, .34), vec4(.93, .28, .25, .24)); return vec4(normalize(S[i].xyz), S[i].w); }
    /* cloud cover in a direction of the turning globe; the weather drifts east in the middle latitudes and west in the tropics */
    float cover(vec3 q, vec2 gx, vec2 gy, float fine){
      float y2 = q.y * q.y, turn = uT * .0011 * (1. - 2.2 * exp(-y2 * 14.)) + uShift; float s = sin(turn), c = cos(turn); vec3 a = vec3(c * q.x + s * q.z, q.y, c * q.z - s * q.x);
      vec3 w = vnoise(a * 2.1 + vec3(0., uT * .0022, 0.)) * .016 + vnoise(a * 7. - vec3(uT * .004, 0., 0.)) * .0055;
      a = normalize(a + w);
      float m = textureGrad(uCloudMap, uvOf(a), gx, gy).r;
      m += ((texture(uN, a * 41.).b - .5) * .45 + (texture(uN, a * 97. + .3).a - .5) * .3) * fine * m * (1. - m * .6);
      float few = clamp(uCloud * 2., 0., 1.), many = smoothstep(.56, .9, uCloud);
      m *= few;
      if (many > .001) { // heavy weather: the same real cloud map laid twice more, turned to other places
        vec3 a2 = vec3(a.z, -a.y, a.x), a3 = vec3(-a.y, a.z, -a.x);
        float m2 = textureGrad(uCloudMap, uvOf(a2), gx, gy).r, m3 = textureGrad(uCloudMap, uvOf(a3), gx * 1.6, gy * 1.6).r;
        float storm = 1. - (1. - m) * (1. - m2) * (1. - m3 * .85); storm = min(1., storm * 1.25 + .22 * smoothstep(.3, .75, fbm(a * 1.2 + w * 5.)));
        m = mix(m, storm, many); }
      if (uStorm > .001) { // organised storms: cyclones with eyes and spiral rain bands, clearer air between them
        float mass = 0., eyes = 1., in_ = 0.;
        for (int i = 0; i < 7; i++) { vec4 S = cyclone(i); float d = distance(q, S.xyz); if (d > .62) continue;
          vec3 t1 = normalize(cross(S.xyz, vec3(0., 1., .0))), t2 = cross(S.xyz, t1); float th = atan(dot(q, t2), dot(q, t1)) * (S.y > 0. ? 1. : -1.), r = d / S.w, tw = th + 3.1 * log(r + .09) - uT * .10;
          vec3 b = S.xyz * cos(.0) + (t1 * cos(tw) + t2 * sin(tw)) * d; float grain = textureGrad(uCloudMap, uvOf(normalize(vec3(b.z, -b.y, b.x) + b * .2)), gx * 1.5, gy * 1.5).r, fuzz = texture(uN, b * 14.).b;
          float arm = smoothstep(.15, .95, .5 + .5 * cos(2. * tw + (grain - .5) * 2.6 + (fuzz - .5) * 2.));
          float body = exp(-pow(r / .46, 2.)), fall = exp(-r * r * .95);
          float v = clamp(body * (1.05 + .25 * grain) + fall * arm * (.55 + .75 * grain) + exp(-pow((r - .17) / .09, 2.)) * .5, 0., 1.);
          mass = max(mass, v); in_ = max(in_, exp(-r * r * .55)); eyes = min(eyes, mix(1., smoothstep(.045, .10, r + (fuzz - .5) * .04), .93)); }
        m = mix(m, clamp(max(m * (1. - .72 * in_), mass) * eyes, 0., 1.), uStorm); }
      return clamp((m - uThin) / (1. - uThin * .8), 0., 1.); }
    void main(){
      vec3 n = normalize(p), toEye = uEye - n, e = normalize(toEye), L = normalize(uSun), N = n; float s = abs(n.y), mu = dot(n, L), nv = max(dot(n, e), 0.);
      vec3 dx = dFdx(n), dy = dFdy(n); vec2 c = uvOf(n), gx = duv(n, dx), gy = duv(n, dy); float foot = max(length(dx), length(dy));
      vec3 glow = vec3(0.), col; float land = 1., h = 0.;
      float f1 = fbm(n * 1.1 + 3.), f2 = fbm(n * 4.3 + 1.), f3 = fbm(n * 13. + 2.);
      vec3 E = normalize(vec3(n.z, 0., -n.x) + vec3(1e-5, 0., 0.)), P = cross(n, E); if (dot(P, vec3(0., 1., 0.)) < 0.) P = -P;
      float rock = .75 + .5 * f2 + .35 * (f3 - .5);
      float today = mix(uTodayA, uTodayB, uMix), close = 1. - smoothstep(.0006, .004, foot);
      // ---- the ground: height, slope, coast
      float raw = heightAt(n, gx, gy);
      float fineH = (texture(uN, n * 23.).b - .5) * .09 + (texture(uN, n * 71. + .4).b - .5) * .05 * close;
      h = raw - uSea + fineH * (1. - today) * smoothstep(.6, .0, abs(raw - uSea));
      float fw = fwidth(h) * .8 + .001; land = smoothstep(-fw, fw, h);
      float step_ = max(.0013, foot * 1.1); vec3 nE = normalize(n + E * step_), nP = normalize(n + P * step_);
      float hE = heightAt(nE, gx, gy), hE2 = heightAt(normalize(n - E * step_), gx, gy), hP = heightAt(nP, gx, gy), hP2 = heightAt(normalize(n - P * step_), gx, gy);
      vec2 slope = vec2(max(hE, uSea) - max(hE2, uSea), max(hP, uSea) - max(hP2, uSea)) / (2. * step_ * 6371.);
      // small valleys and ridges under the size of the map, on high ground
      float rough = smoothstep(.1, 1.6, h) * (1. - today * .5);
      float r0 = ridge(n * 9.); vec2 gr = vec2(ridge(n * 9. + E * .02) - r0, ridge(n * 9. + P * .02) - r0);
      float b0 = texture(uN, n * 31.).b; vec2 gb = vec2(texture(uN, n * 31. + E * .006).b - b0, texture(uN, n * 31. + P * .006).b - b0) * close;
      slope = slope * 14. + (gr * 1.1 + gb * .55) * rough;
      slope /= 1. + length(slope) * .45;
      N = normalize(n - (E * slope.x + P * slope.y) * land);
      // ---- colour of the age
      vec3 ca = textureGrad(uCA, c, gx, gy).rgb; if (uMix > .001) ca = mix(ca, textureGrad(uCB, c, gx, gy).rgb, uMix);
      if (uNear > .001 && today > .001) { float lo = (c.x - .5) * 360., la = (c.y - .5) * 180.; vec2 q = vec2((lo + 20.) / 70., (la - 20.) / 42.); float in_ = smoothstep(0., .08, q.x) * smoothstep(1., .92, q.x) * smoothstep(0., .1, q.y) * smoothstep(1., .9, q.y);
        if (in_ > .001) ca = mix(ca, textureGrad(uDayNear, q, gx * vec2(360. / 70., 180. / 42.), gy * vec2(360. / 70., 180. / 42.)).rgb, in_ * today * uNear); }
      // grain of the ground under the size of the map
      ca *= 1. + ((texture(uN, n * 53.).b - .5) * .30 + (texture(uN, n * 131.).a - .5) * .22 * close) * close * (1. - today * .45);
      float T = uHeat.x - uHeat.y * pow(s, 2.1) - 6. * max(h, 0.) + (f1 - .5) * 16. + (f2 - .5) * 8.;
      // ---- the sea
      float depth = max(-h, 0.); vec3 sea = mix(uWater * .65, uWater * 1.25, exp(-depth * 1.1)); sea = mix(sea, uShoal * 1.05, exp(-depth * 3.2) * .95); sea = mix(sea, uShoal * 2.0 + vec3(.016, .026, .010), exp(-depth * 30.) * .85); sea *= .86 + .28 * f1;
      vec3 marble = ca * 1.45 + vec3(.0008, .0075, .030);
      sea = mix(sea, marble, today * (1. - step(.02, -uSea)));
      // shelves laid bare in the ice age
      ca = mix(ca, mix(vec3(.16, .13, .085), vec3(.075, .085, .04), smoothstep(.35, .65, f3)), today * step(raw, 0.) * step(uSea, raw));
      vec3 bed = vec3(.30, .24, .17) * rock * .7;
      if (uRust + uAlgae > .001) { float sh0 = exp(-depth * .9); vec3 fq = n; for (int i = 0; i < 2; i++) { float a0 = texture(uN, fq * .42).r; vec3 g3 = vec3(texture(uN, fq * .42 + vec3(.04, 0., 0.)).r, texture(uN, fq * .42 + vec3(0., .04, 0.)).r, texture(uN, fq * .42 + vec3(0., 0., .04)).r) - a0; fq += cross(n, g3) * (2.6 - float(i)); }
        float dye = texture(uN, fq * .62 + uT * .0008).r * .80 + texture(uN, fq * 1.5 + .3).r * .20, near = exp(-depth * .22); sea = mix(sea, vec3(.008, .060, .058), uRust * smoothstep(.30, .55, dye) * near * .85); sea = mix(sea, mix(vec3(.11, .023, .007), vec3(.22, .056, .012), smoothstep(.54, .70, dye)), uRust * smoothstep(.43, .60, dye + .16 * (near - .5)) * min(near * 1.4, 1.));
        sea = mix(sea, vec3(.018, .11, .042), clamp(uAlgae * sh0 * smoothstep(.40, .62, dye), 0., 1.)); }
      sea = mix(sea, bed, smoothstep(.35, .9, uDry));
      col = mix(sea, ca, land);
      col = max(mix(vec3(dot(col, vec3(.21, .72, .07))), col, 1.28), 0.) * (1.08 + .12 * today * land);
      // ---- ice: caps by temperature, sea ice
      float ice = smoothstep(-5., -9., T + (f3 - .5) * 9.) * (1. - today * (1. - step(.02, -uSea))), si = smoothstep(-8., -11.5, T + (f2 - .5) * 9.) * (1. - today * (1. - step(.02, -uSea)));
      float w = mix(si * (1. - smoothstep(.2, .5, uDry)), ice * max(uSnow, today), land);
      vec3 white = vec3(.70, .76, .83) * (.86 + .2 * f3);
      col = mix(col, white, w);
      float iceGloss = 0.;
      if (uSnow > .001 && w > .001) { vec3 wq = n + (vnoise(n * 4.) - .5) * .07 + (vnoise(n * 17.) - .5) * .016;
        float eq = exp(-pow((s + (f2 - .5) * .16) / .19, 2.)), px = smoothstep(.0012, .006, foot);
        vec2 c1 = cells(wq * 3.1), c2 = cells(wq * 8.3 + 4.), c3 = cells(wq * 23. + 9.);
        float lead = 1. - smoothstep(.006, .024 + .075 * eq * smoothstep(.40, .70, f1), c1.x), crack = (1. - smoothstep(.0, .030, c2.x)) * smoothstep(.34, .58, texture(uN, n * 1.9 + .6).r), hair = (1. - smoothstep(.0, .05, c3.x)) * smoothstep(.45, .65, f2) * (1. - px);
        vec3 floe = mix(vec3(.42, .57, .70), vec3(.74, .80, .86), smoothstep(.15, .85, c1.y * .6 + f2 * .7 - .15)) * (.90 + .20 * f3);
        floe = mix(floe, vec3(.20, .42, .58), smoothstep(.55, .75, fbm(n * 2.3 + 8.)) * .7);
        floe = mix(floe, vec3(.075, .175, .27) * (.85 + .5 * c2.y), eq * .85);
        // wind streaks of snow, drawn out along the parallels
        float streak = smoothstep(.56, .78, texture(uN, vec3(wq.x * 3., wq.y * 26., wq.z * 3.) + .3).r) * smoothstep(.40, .70, f1 + .1) * (1. - .7 * eq);
        floe = mix(floe, vec3(.86, .89, .93), streak * .75);
        // pressure ridges and broken rubble, lit from the side
        vec3 st = normalize(L - n * mu) * .006; float up = crag(wq), down = crag(wq + st), slope = clamp((up - down) * 2.6, -1., 1.);
        floe *= 1. + slope * (.55 - .25 * px) * (.5 + .5 * smoothstep(.6, .1, mu));
        floe = mix(floe, vec3(.88, .92, .95), up * .35 + hair * .35);
        floe = mix(floe, vec3(.07, .19, .30), crack * .85);
        floe = mix(floe, mix(vec3(.010, .040, .085), vec3(.035, .13, .21), c1.y), lead);
        floe = mix(floe, vec3(.36, .31, .27), smoothstep(.62, .76, fbm(n * vec3(1.2, 4., 1.2) + 5.)) * .25 * land);
        col = mix(col, floe, uSnow * w); iceGloss = uSnow * w * (1. - streak) * (1. - lead * .3);
        }
      if (uSheet > .001) { vec4 cap[6]; cap[0] = vec4(60., -92., .46, 0.); cap[1] = vec4(58., -128., .19, 0.); cap[2] = vec4(65., 24., .30, 0.); cap[3] = vec4(74., -40., .19, 0.); cap[4] = vec4(-86., 0., .40, 0.); cap[5] = vec4(68., 78., .22, 0.); float best = -1.; vec3 away = vec3(0.); float jag = (f2 - .5) * .30 + (f3 - .5) * .14 + (texture(uN, n * 9.).b - .5) * .22 + (texture(uN, n * 31.).b - .5) * .07;
        for (int i = 0; i < 6; i++) { float la = cap[i].x * .0174533, lo = cap[i].y * .0174533; vec3 cd = vec3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo)); float R = cap[i].z * (.55 + .45 * uSheet), q = 1. - ang(n, cd) / R + jag; if (q > best) { best = q; away = normalize(n - cd * dot(n, cd) + 1e-5); } }
        float on = smoothstep(.0, .025, best) * smoothstep(-.55, -.2, h) * smoothstep(0., .1, uSheet), sl = smoothstep(.85, .0, best); float rib = texture(uN, n * 2.4 + away * .5).r, flow = texture(uN, n * 4.5 - away * 1.1).r; vec3 ice4 = mix(vec3(.46, .56, .70), vec3(.72, .76, .82), smoothstep(0., .45, best)) * (.93 + .28 * (rib - .5)) * (.93 + .14 * texture(uN, n * 37.).b); ice4 = mix(vec3(.16, .34, .52), ice4, smoothstep(0., .10, best)); vec2 cr4 = cells(n * 17. + away * .8 + (flow - .5) * 2.); ice4 = mix(ice4, vec3(.14, .32, .52), (1. - smoothstep(0., .05, cr4.x)) * smoothstep(.40, .06, best) * .6);
        N = normalize(mix(N, normalize(n + away * sl * .9 + (E * (flow - .5) + P * (rib - .5)) * .35), on)); col = mix(col, ice4, on); float shd = smoothstep(-.09, -.005, best) * (1. - smoothstep(-.005, .015, best)) * smoothstep(.0, -.5, dot(away, L)); col *= 1. - .45 * shd * uSheet; land = max(land, on); }
      col = mix(col, uBase * rock, smoothstep(0., .35, uLava));
          // rock that melts: seas of open magma, great plates of crust with fine cracks between, rivers where they part
          if (uLava > .001) { float melt = clamp(uLava, 0., 1.2), drift = uT * .0035; vec3 q = n; q.xz = mat2(cos(drift), -sin(drift), sin(drift), cos(drift)) * q.xz; vec3 wob = vec3(texture(uN, q * .55).r, texture(uN, q * .55 + .33).r, texture(uN, q * .55 + .66).r) - .5, wob2 = vec3(texture(uN, q * 2.6).r, texture(uN, q * 2.6 + .5).r, texture(uN, q * 2.6 + .25).r) - .5;
            float fresh = 0.; for (int i = 0; i < 6; i++) { float age = uImp[i].w; if (age >= 0. && age < 9.) { vec3 d = n - uImp[i].xyz; fresh = max(fresh, exp(-dot(d, d) / .045) * exp(-age * .28)); } }
            float v0L = max(dot(n, e), 0.), edgeK = mix(.30, 1., smoothstep(.05, .65, v0L)), nightK2 = mix(.62, 1., smoothstep(-.35, .3, mu)), young = 1. - uOld;
            float region = texture(uN, q * .46 + wob * .25 + vec3(.13, .41, .77)).r * .84 + texture(uN, q * .95 + wob * .4).r * .16;
            float th = .84 - .26 * melt - .16 * fresh, sea = smoothstep(th - .010, th + .030, region + wob.x * .05) * young;
            vec2 big = cells(q * 1.85 + wob * .75 + wob2 * .13);
            float wn = texture(uN, q * 1.25 + wob * .7 + .5).r, river = smoothstep(.55, .76, wn), wide = (.007 + .15 * river * river) * smoothstep(.05, .9, melt) * (.6 + .4 * edgeK) + .10 * fresh;
            float c1 = 1. - smoothstep(wide * .35, wide + .006, big.x);
            vec2 fine = cells(q * 5.2 + wob * 2.2 + wob2 * .6); float fineOn = smoothstep(.48, .66, texture(uN, q * 2.9 + .2).r + .08 * fresh + .10 * (melt - .6)), c2 = (1. - smoothstep(0., .028 + .028 * melt, fine.x)) * fineOn;
            // slow overturning in the open seas
            vec3 cv = q * 1.5 + wob * 1.4 + vec3(uT * .005, 0., -uT * .003); cv += (vec3(texture(uN, cv * .32).r, texture(uN, cv * .32 + .4).r, texture(uN, cv * .32 + .8).r) - .5) * 1.1;
            float up1 = texture(uN, cv * .48).r, lake = .34 + .60 * smoothstep(.38, .68, up1) - .20 * smoothstep(.52, .70, texture(uN, cv * .80 + .7).r) + .26 * exp(-pow((texture(uN, cv * .55 + .2).r - .5) / .035, 2.));
            float pulse = .80 + .40 * texture(uN, q * 1.4 + vec3(uT * .011, 0., uT * .007)).r;
            float scar = mix(1., smoothstep(.54, .68, texture(uN, q * 1.3 + wob * .8 + .9).r) * 1.1, uOld);
            float k = max(c1 * (.50 + .30 * river + .25 * fresh), c2 * .46) * pulse * (1. - sea), rim = exp(-big.x / (wide * 1.5 + .010)) * smoothstep(.2, .8, melt) * (1. - sea) * young;
            float raft = smoothstep(.02, .11, cells(q * 12. + wob * 5. + wob2 * 1.5 + vec3(uT * .006, 0., uT * .004)).x) * smoothstep(.44, .60, texture(uN, q * 3.3 + wob * .6).r); float skin = .5 + 1.1 * smoothstep(.36, .66, texture(uN, q * 9. + wob2 * 1.4 + vec3(uT * .01)).r);
            vec3 hotc = ember(mix(k, lake * pulse * .92, sea)) * mix(1., skin * (1. - .86 * raft), sea) * max(max(c1, c2), sea) * smoothstep(0., .12, uLava) * scar;
            float shore = exp(-pow((region + wob.x * .05 - th) / .022, 2.)) * young * smoothstep(.2, .7, melt);
            vec3 basalt = uBase * (.18 + .55 * big.y) * (.55 + .9 * f3) * (.75 + .5 * f2) * (.8 + .4 * fine.y) * (.55 + .45 * edgeK); basalt = mix(basalt, basalt * vec3(.55, .5, .5), smoothstep(.55, .72, texture(uN, q * 3.7).r)); basalt = mix(basalt, mix(vec3(.020, .014, .011), vec3(.046, .034, .027), smoothstep(.35, .65, texture(uN, q * 2.2 + .3).r)) * (.75 + .5 * f3), uOld);
            col = mix(col, basalt, smoothstep(0., .3, uLava));
            float n0 = texture(uN, q * 7.).r; N = normalize(mix(N, normalize(n + (vec3(n0, texture(uN, q * 7. + .4).r, texture(uN, q * 7. + .7).r) - .5) * (.55 - .2 * uOld) + wob2 * .30), smoothstep(0., .2, uLava)));
            glow += (hotc + ember(.34 + .2 * big.y) * (rim * .10 + shore * .45) + vec3(.035, .003, .0004) * smoothstep(.35, 1., uLava) * young) * edgeK * nightK2; col *= 1. - sea * smoothstep(0., .2, uLava); }
      // ---- clouds: at their own height, casting shadows
      float cl = 0., clS = 0., edge = 0., hcl = .0045;
      vec3 rd = -e; float be = dot(uEye, rd), disc = be * be - dot(uEye, uEye) + (1. + hcl) * (1. + hcl); vec3 qc = normalize(uEye + rd * (-be - sqrt(max(disc, 0.))));
      float muC = dot(qc, L);
      if (uCloud > .001) { cl = cover(qc, gx, gy, close);
        vec3 toSun = L - qc * muC; clS = cover(normalize(n + (L - n * mu) * (hcl / max(mu, .18))), gx * 2.5, gy * 2.5, 0.);
        if (cl > .003) edge = cl - cover(normalize(qc + toSun * .0032), gx, gy, close * .6); }
      // ---- light on the ground
      vec3 sunG = sunlight(mu, max(h, 0.)) * smoothstep(-.035, .03, mu), day = uSunC * uSunK;
      float lit = max(dot(N, L), 0.) * smoothstep(-.02, .08, mu);
      vec3 skyL = mix(vec3(1.), uAir / vec3(.26, .50, 1.), .8) * vec3(.028, .055, .110) * min(uAirK, 1.3) * smoothstep(-.14, .35, mu) * uSunK + vec3(.05, .02, .008) * exp(-pow((mu - .03) / .08, 2.)) * uSunK * min(uAirK, 1.);
      float shade = 1. - .68 * clS;
      col = col * (day * sunG * lit * shade * (uLava > .001 ? 1. : 1.38) + skyL * (.75 + .25 * dot(N, n)) + uAmb * (1. + .6 * max(dot(N, e), 0.)));
      // ---- the sea as a mirror: sky at a glancing view, the sun in a patch of glitter that the wind spreads out
      float wat = (1. - land) * (1. - w) * (1. - smoothstep(.2, .6, uDry)) * (1. - smoothstep(0., .1, uLava));
      if (wat + iceGloss > .001) { float wind = 1.2 + 11. * smoothstep(.36, .70, texture(uN, n * 2.3 + vec3(uT * .0021, 0., 0.)).r * .7 + texture(uN, n * 8.7).r * .3) + 3. * exp(-pow((s - .75) / .15, 2.));
        float sig = .003 + .0051 * wind + .002; if (iceGloss > .001) sig = .012;
        vec3 ripple = vnoise(n * 61. + vec3(0., uT * .006, 0.)) * .05 * close + vnoise(n * 19. - vec3(uT * .002, 0., 0.)) * .035;
        vec3 Nw = normalize(n + ripple * (.4 + wind * .09)), H = normalize(L + e); float nh = max(dot(Nw, H), .05), t2 = (1. - nh * nh) / (nh * nh), D = exp(-t2 / sig) / (3.14159 * sig * nh * nh * nh * nh), F = .02 + .98 * pow(1. - max(dot(e, H), 0.), 5.);
        float gl = max(wat, iceGloss * .6);
        col += day * sunlight(mu, 0.) * gl * smoothstep(-.01, .08, mu) * min(3.14159 * D * F / (4. * max(nv, .12)), 12.) * (1. - clS * .9);
        float Fv = .02 + .98 * pow(1. - nv, 5.); col += skyL * gl * Fv * 2.4; }
      // ---- rock and fire thrown by impacts
          // a great impact: white hot at first, then a wave of glowing rock that runs around the world
          if (uHit.w > .001) { float a = ang(n, normalize(uHit.xyz)) + (f2 - .5) * .10 + (f3 - .5) * .05; glow += vec3(5., 2.4, .8) * uHit.w * exp(-pow(a / .09, 2.)) + vec3(3.4, .95, .14) * uHit.w * exp(-pow((a - uRing) / (.022 + uRing * .028), 2.)) * (.35 + 1.3 * f3) * exp(-uRing * .42) + ember(.35 + .5 * f3) * .55 * uHit.w * smoothstep(uRing, uRing - .35, a) * smoothstep(.38, .62, fbm(n * 6.)); col = mix(col, col * .35, uHit.w * .6 * smoothstep(uRing + .05, uRing - .1, a)); }
          // smaller blows: a white spot, a ring that widens and a glowing floor that cools
          for (int i = 0; i < 6; i++) { float age = uImp[i].w; if (age < 0. || age > 7.) continue; float a = ang(n, uImp[i].xyz) + (f3 - .5) * .035; if (a > .45) continue; float R = .030 + .022 * float(i == 0 || i == 3); glow += vec3(7., 3.4, 1.) * exp(-pow(a / (R * .8), 2.)) * exp(-age * 2.4) + ember(.75) * exp(-pow((a - R * (1.2 + age * 1.5)) / (.006 + .004 * age), 2.)) * exp(-age * .9) * (.4 + 1.2 * f3) + ember(.30 + .45 * texture(uN, n * 30.).b) * smoothstep(R * 1.5, R * .2, a) * exp(-age * .36) * 1.1; col = mix(col, col * .4, smoothstep(R * 4., R, a) * exp(-age * .2) * (.4 + f3)); }
          // fires where burning rock falls back: clusters, each with a tail of smoke
          float smoke = 0., smudge = 0.; if (uFireK > .001) { float a = ang(n, uFire.xyz), inR = smoothstep(uFire.w, uFire.w - .45, a + (f2 - .5) * .6); vec3 wind = normalize(vec3(n.z, .25, -n.x)); vec3 wq = n + (vec3(f2, f3, texture(uN, n * 5.).r) - .5) * .10;
            float cen = 0., tail = 0., glowS = 0.; for (int i = 0; i < 4; i++) { vec3 p = wq - wind * float(i) * .065; float raw = texture(uN, p * .95 + .2).r * .70 + texture(uN, p * 2.4 + .6).r * .30, c = smoothstep(.60, .76, raw); if (i == 0) glowS = smoothstep(.52, .84, raw); if (i == 0) cen = c; else tail = max(tail, c * (1. - float(i) * .2)); }
            float flick = .75 + .5 * texture(uN, n * 17. + vec3(0., uT * .05, 0.)).r, core = smoothstep(.45, .75, texture(uN, n * 19. + .4).r); vec3 fc = ember(.45 + .35 * core) * cen * (.30 + .9 * core * core) * flick * (.35 + .65 * land); float front = exp(-pow((a - uFire.w) / .045, 2.)) * smoothstep(2.6, 1.6, uFire.w);
            glow += (fc * inR + vec3(1.3, .36, .05) * front * (.3 + f3) * .6) * uFireK; smoke = max(tail * (1. - cen), 0.) * inR * min(uFireK * 1.5, 1.); smudge = glowS * glowS * (.45 + 1.1 * smoothstep(.35, .65, texture(uN, n * 4.5 + .1).r)) * inR * uFireK; }
          if (smoke > .001) col = mix(col, vec3(.045, .032, .025) * (.3 + max(mu, 0.) * 2.), smoke * .7);
      // ---- the clouds themselves
      cl *= 1. - min(uThin * 1.6, .4) * land;
      float alpha = smoothstep(.07, .90, cl);
      vec3 sunC = sunlight(muC + .012, 5.) * smoothstep(-.085, .045, muC);
      float self = clamp(1. + edge * 1.7, .55, 1.4);
      vec3 cc = uCloudC * vec3(.96, .97, .98) * (day * sunC * max(muC * .92 + .08, 0.) * self * (.86 + .14 * alpha) + skyL * 1.5 + uAmb * 1.3);
      col = mix(col, cc, alpha * .97);
      glow *= 1. - .6 * alpha;
          if (uStorm > .001) { vec3 q = n * 9.; vec3 id = floor(q); float fl = 0.; for (int i = 0; i < 8; i++) { vec3 o = vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1); vec3 c0 = id + o * (step(.5, q - id) * 2. - 1.), h = h3(c0); float tk = uT * (1.3 + h.y) + h.z * 17., on = step(.80, h3(c0 + floor(tk)).x) * exp(-fract(tk) * 5.) * (.55 + .45 * sin(tk * 61.)); vec3 r = q - c0 - .25 - .5 * h; fl += on * exp(-dot(r, r) * 16.); } glow += vec3(3.6, 3.9, 9.0) * fl * uStorm * alpha * (.5 + .9 * f3) * (.18 + .82 * smoothstep(.3, -.1, mu)); col *= 1. - .5 * uStorm * alpha * smoothstep(.55, .75, f1); }
      float nightK = smoothstep(.07, -.11, mu);
      if (uCity > .001 && nightK > .001) { float v = textureGrad(uLights, c, gx, gy).r, wide = textureGrad(uLights, c, gx * 9. + vec2(.0015, 0.), gy * 9. + vec2(0., .003)).r;
        if (uNear > .001) { float lo = (c.x - .5) * 360., la = (c.y - .5) * 180.; vec2 q = vec2((lo + 20.) / 70., (la - 20.) / 42.); float in_ = smoothstep(0., .08, q.x) * smoothstep(1., .92, q.x) * smoothstep(0., .1, q.y) * smoothstep(1., .9, q.y); if (in_ > .001) v = mix(v, textureGrad(uNightNear, q, gx * vec2(360. / 70., 180. / 42.), gy * vec2(360. / 70., 180. / 42.)).r, in_ * uNear); }
        float city = pow(v, 1.9); if (uSpark > .001) city *= mix(1., .55 + 1.9 * smoothstep(.42, .78, texture(uN, n * 83.).a * .6 + texture(uN, n * 190.).b * .4), uSpark * close);
        vec3 lamp = mix(vec3(1., .56, .20), vec3(1., .84, .62), smoothstep(.25, .9, city));
        vec3 q = lamp * (city * 2.6 * (1. - .82 * alpha) + pow(wide, 1.6) * (.22 + .9 * alpha * (1. - alpha * .7)));
        col += q * uCity * nightK * (.45 + .55 * sqrt(nv + .05)); }
          if (uVeilK > .001) { vec3 wv = n + (vec3(texture(uN, n * .7).r, texture(uN, n * .7 + .37).r, texture(uN, n * .7 + .71).r) - .5) * .55; vec3 c0 = normalize(uVeil.xyz), away = normalize(n - c0 * dot(n, c0) + 1e-4);
            float a = ang(n, c0) + (texture(uN, wv * .75).r - .5) * .80 + (texture(uN, wv * 2.0).r - .5) * .16, d = smoothstep(uVeil.w + .16, uVeil.w - .30, a) * uVeilK; float soft = texture(uN, wv * .36 + uT * .0012).r, streak = texture(uN, wv * .95 - away * ang(n, c0) * .55).r;
            vec3 dc = mix(vec3(.052, .040, .032), vec3(.20, .160, .122), smoothstep(.34, .66, soft * .65 + streak * .35)) * (day * sunG * (.02 + .30 * max(mu, 0.)) + uAmb * 2.5); dc += vec3(.22, .19, .165) * smoke * (.4 + 1.2 * streak) * (day * sunG * (.1 + .9 * max(mu, 0.)) + uAmb * 3.); col = mix(col, dc, d * (.95 + .04 * soft)); float thick = smoothstep(.40, .62, soft); glow *= 1. - d * (.80 + .12 * thick); glow += ember(.40) * smudge * d * (.34 - .22 * thick);
            float lip = exp(-pow((a - uVeil.w) / .10, 2.)) * smoothstep(3.0, 2.2, uVeil.w); col += vec3(.10, .070, .048) * lip * max(mu, 0.) * uVeilK * uSunK; 
            // the hole itself still burns through the dust
            float hole = ang(n, c0) + (f3 - .5) * .09 + (texture(uN, n * 11.).r - .5) * .08; glow += ember(.82 + 1.6 * (texture(uN, n * 5. + .5).r - .5)) * smoothstep(.15, .03, hole) * min(uHit.w * 3., 1.) * uVeilK; }
          // ---- the impact of 66 million years ago, at its true size: uKT = the place (turning globe) and the seconds since
          if (uKT.w > 0.) { float age = uKT.w, a = ang(n, uKT.xyz), a1 = a + (f3 - .5) * .004, seen = max(dot(n, normalize(uEye - n)), 0.);
            // the crater, 180 km across, white hot, and the hot blanket round it
            glow += (vec3(9., 6., 3.) * smoothstep(.016, .006, a1) * exp(-age * .22) + ember(.55 + .5 * (texture(uN, n * 90.).r - .5)) * smoothstep(.045, .012, a1) * exp(-age * .5)) * min(age * 4., 1.);
            // one thin ring of pressure running over cloud and sea
            float R = .02 + age * .17; float ring = exp(-pow((a - R) / (.0030 + .004 * age), 2.)) * exp(-age * .8); col = col * (1. - .5 * exp(-pow((a - R + .012) / .010, 2.)) * exp(-age * .8)) + vec3(1.5, 1.5, 1.55) * ring * (.35 + max(mu, 0.));
            // falling debris heats the upper air to a dull red as the front passes over
            float came = smoothstep(0., .8, age - .7 - a * 1.2), heat = came * (1. - smoothstep(4.2, 7., age));
            glow += vec3(.085, .011, .002) * heat * (.25 + .9 * (1. - seen)) * (.6 + .8 * texture(uN, n * 3. + uT * .01).r);
            // soot: a pall that closes over the world outward from the place, faster to the north, rolled into large curls by the winds, with a few jets running ahead
            vec3 sw = n + vnoise(n * .9 + uT * .002) * .75; sw += vnoise(sw * 2.1 - uT * .003) * .34; vec3 e1 = normalize(cross(uKT.xyz, vec3(.0, 1., .0))), e2 = cross(e1, uKT.xyz); float az = atan(dot(sw, e2), dot(sw, e1));
            float jets = pow(.5 + .5 * sin(az * 3. + 1.3 + 1.7 * sin(az * 2. + .4)), 4.), away = ang(normalize(sw), uKT.xyz) * (1. - .28 * clamp(n.y - uKT.y, -.6, .8)) - .42 * jets;
            float reach = max(age - 1.1, 0.) * .9, soot = smoothstep(reach + .35, reach - .45, away) * smoothstep(1.1, 1.9, age), thick = smoothstep(2.6, 4.3, age);
            float inside = texture(uN, sw * .85 + .2).r * .7 + texture(uN, sw * 2.3 + .6).r * .3;
            vec3 pall = mix(vec3(.018, .014, .012), vec3(.034, .027, .022), smoothstep(.3, .7, inside)) * (.16 + .95 * smoothstep(-.15, .7, mu));
            col = mix(col, pall, soot * mix(.72 + .12 * inside, .97, thick)); glow *= 1. - soot * (.45 + .35 * thick);
            glow += vec3(.030, .0045, .0010) * soot * thick * (.3 + pow(1. - seen, 2.) * 1.4);
            // forest fires: small points of light on the land, once the sky has grown hot enough
            vec3 g = n * 85., cg = floor(g), hs = h3(cg); float dot_ = smoothstep(.34, .08, length(g - cg - .25 - .5 * hs)) * step(.42, hs.x) * smoothstep(.40, .56, texture(uN, n * 2.6 + .4).r);
            glow += ember(.66 + .3 * sin(uT * 9. + hs.y * 40.)) * dot_ * land * came * (1. - smoothstep(5.5, 8., age)) * 1.5; }
      o = vec4(col + glow, uIn);
    }`;
  const AIR_FS = (steps) => UV + AIR + `
    in vec3 p; out vec4 o; uniform vec3 uEye, uSun, uSunC; uniform float uAirK, uSunK, uLava, uIn; uniform vec4 uSweep;
    void main(){ const float R = 1. + ${(TOP * THICK / RE).toFixed(6)}, KM = ${(RE / THICK).toFixed(2)};
      vec3 d = normalize(p - uEye), S = normalize(uSun); float b = dot(uEye, d), c = dot(uEye, uEye), da = max(b * b - c + R * R, 0.);
      float t0 = max(0., -b - sqrt(da)), t1 = -b + sqrt(da), dg = b * b - c + 1.; bool ground = dg > 0. && -b - sqrt(max(dg, 0.)) > 0.; if (ground) t1 = -b - sqrt(dg);
      float closest = sqrt(max(c - b * b, 0.)), cs = dot(d, S); vec3 br = betaR();
      float g = .76, phR = .0596831 * (1. + cs * cs), phM = .1193662 * (1. - g * g) * (1. + cs * cs) / ((2. + g * g) * pow(1. + g * g - 2. * g * cs, 1.5));
      vec3 mid = normalize(uEye + d * mix(t0, t1, ground ? 1. : .5));
      float hz = uHaze * (uSweep.w > -1.5 ? smoothstep(uSweep.w - .22, uSweep.w + .22, dot(mid, normalize(uSweep.xyz))) : 1.);
      vec3 mieC = mix(vec3(1.), uAir / max(uAir.r, max(uAir.g, uAir.b)), min(hz * 4., 1.)); float ms0 = .004, mieK = 1. + hz * 34.;
      vec3 L = vec3(0.), Tv = vec3(1.); float prev = t0;
      for (int i = 0; i < ${steps}; i++) {
        float x = (float(i) + 1.) / float(${steps}); float nextT = mix(t0, t1, ground ? 1. - (1. - x) * (1. - x) : x), ds = nextT - prev, t = prev + ds * .5; prev = nextT;
        vec3 q = uEye + d * t; float r = length(q), h = max((r - 1.) * KM, 0.), dk = ds * KM;
        float R_ = exp(-h / 8.) * (ground ? .38 : 1.), M = exp(-h / 1.2) * (ground ? .5 : 1.), Oz = max(0., 1. - abs(h - 25.) / 15.), muS = dot(q, S) / r;
        vec3 ext = br * R_ + ms0 * 1.1 * mieK * M + betaO * Oz, step_ = exp(-ext * dk * .5);
        Tv *= step_;
        vec3 sun = sunlight(muS, h) * smoothstep(-.33, -.12, muS), sr = br * R_, sm = ms0 * mieK * M * mieC;
        L += Tv * (sun * (sr * phR + sm * phM) + (sr + sm) * (ground ? .007 : .016) * smoothstep(-.22, .35, muS) * mix(vec3(1.), sun, .5)) * dk;
        Tv *= step_; }
      L *= 3.14159 * uSunK * uSunC * uAirK;
      // the faint glow of the upper air at night, seen edge on
      if (!ground) { float hm = (closest - 1.) * KM, night = smoothstep(.1, -.25, dot(mid, S)); L += (vec3(.010, .050, .024) * exp(-pow((hm - 52.) / 3.5, 2.)) + vec3(.014, .006, .002) * exp(-pow((hm - 38.) / 6., 2.))) * night * min(uAirK, 1.) * smoothstep(2.4, 1.5, length(uEye)); /* too thin to be seen from far off */
        float x = max(closest - 1., 0.); L += vec3(1.2, .22, .03) * uLava * uLava * (exp(-x * 30.) * .5 + exp(-x * 10.) * .07) * smoothstep(.98, 1.005, closest); }
      float a = clamp((1. - dot(Tv, vec3(.3333))) * min(uAirK, 1.), 0., 1.);
      // the bright limb: white-blue at the ground to deep blue above, orange and red where the sun sets
      float bb = length(uEye + d * max(-b, 0.));
      if (bb > .985) { vec3 q = normalize(uEye + d * max(-b, 0.)); float x = max(bb - 1., 0.), mu = dot(q, S), toward = pow(max(cs, 0.), 14.);
        vec3 low = mix(uAir * vec3(1.9, .55, .22) + vec3(.45, .07, 0.), uAir * vec3(1.05, 1.12, 1.), smoothstep(-.06, .30, mu)), high = uAir * vec3(.45, .70, 1.10) + uAir.b * vec3(0., .0, .08);
        vec3 g = (low * exp(-x * 95.) * .72 + mix(low, high, smoothstep(.003, .022, x)) * exp(-x * 42.) * .34 + high * exp(-x * 17.) * .020 * (1. + 12. * hz)) * uAirK * uSunK * smoothstep(-.22, .30, mu) * (1. + .5 * toward)
          + (vec3(3.2, 1.2, .35) * toward * toward * exp(-x * 120.) + vec3(.10, .34, 1.1) * toward * exp(-pow((x - .016) / .011, 2.))) * uAirK * smoothstep(-.3, .02, mu);
        L += g * smoothstep(1.155, 1.09, bb) * mix(.55, 1., smoothstep(.985, 1., bb)) * (ground ? .8 : 1.); }
      // and the veil over the ground that thickens towards the edge
      if (ground) { vec3 q = normalize(uEye + d * t1); float mu = dot(q, S), v0 = max(dot(q, -d), 0.), f = clamp(uAirK * (pow(1. - v0, 4.) * .60 + .012 + .09 * pow(1. - v0, 2.)), 0., 1.);
        vec3 tint = mix(uAir * vec3(.85, 1.02, 1.05), uAir * vec3(1.6, .75, .42) + vec3(.25, .05, 0.), smoothstep(.35, -.05, mu)); L = mix(L, tint * smoothstep(-.16, .4, mu) * uSunK * .44, f); a = mix(a, 1., f); }
      if (ground && hz > .001) { vec3 q = normalize(uEye + d * t1); float mu = dot(q, S), f = clamp(hz * (.28 + .6 * (1. - max(dot(q, -d), 0.))), 0., 1.); vec3 tint = mix(uAir, uAir * vec3(1.6, .75, .42) + vec3(.25, .05, 0.), smoothstep(.35, -.05, mu)); L = mix(L, tint * smoothstep(-.16, .4, mu) * uSunK * .42, f); a = mix(a, 1., f); }
      o = vec4(L, a) * uIn; }`;

  const MOON_FS = K.NOISE + UV + `
    in vec3 p; out vec4 o; uniform sampler2D uCA, uHA; uniform vec3 uSun, uEye, uSunC, uBase; uniform float uSunK, uLava, uMare, uT;
    vec3 ember(float k){ return mix(mix(vec3(.16, .006, .0), vec3(1.15, .12, .008), smoothstep(0., .45, k)), mix(vec3(2.6, .62, .05), vec3(4.6, 2.3, .55), smoothstep(.75, 1.1, k)), smoothstep(.4, .8, k)); }
    void main(){
      vec3 n = normalize(p), e = normalize(uEye - n), L = normalize(uSun); vec3 dx = dFdx(n), dy = dFdy(n); vec2 c = uvOf(n), gx = duv(n, dx), gy = duv(n, dy); float foot = max(length(dx), length(dy)), close = 1. - smoothstep(.001, .006, foot);
      vec3 E = normalize(vec3(n.z, 0., -n.x) + vec3(1e-5, 0., 0.)), P = cross(n, E); if (dot(P, vec3(0., 1., 0.)) < 0.) P = -P;
      float st = max(.0016, foot); float hx = textureGrad(uHA, uvOf(normalize(n + E * st)), gx, gy).r - textureGrad(uHA, uvOf(normalize(n - E * st)), gx, gy).r, hy = textureGrad(uHA, uvOf(normalize(n + P * st)), gx, gy).r - textureGrad(uHA, uvOf(normalize(n - P * st)), gx, gy).r;
      vec2 slope = vec2(hx, hy) * 20. / (2. * st * 1737.) * 4.5;
      float b0 = texture(uN, n * 37.).b; slope += vec2(texture(uN, n * 37. + E * .008).b - b0, texture(uN, n * 37. + P * .008).b - b0) * .9 * close;
      slope /= 1. + length(slope) * .35; vec3 N = normalize(n - E * slope.x - P * slope.y);
      vec3 col = textureGrad(uCA, c, gx, gy).rgb;
      // the dark seas of lava came later: in early ages they are not there yet
      float dark = 1. - smoothstep(.055, .12, dot(textureLod(uCA, c, 4.5).rgb, vec3(.3, .55, .15)));
      col = mix(col, vec3(.20, .19, .178) * (.75 + .5 * texture(uN, n * 9.).b) * (.85 + .3 * texture(uN, n * 29.).a), dark * (1. - uMare));
      col *= 1. + (texture(uN, n * 71.).a - .5) * .3 * close;
      float mu0 = max(dot(N, L), 0.), mv = max(dot(n, e), .02), ls = 2. * mu0 / (mu0 + mv) * mix(1., mu0, .12);
      vec3 lit = col * uSunC * uSunK * (.52 * ls * smoothstep(-.02, .07, dot(n, L))) + col * vec3(.004, .0055, .009);
      vec3 glow = vec3(0.);
      if (uLava > .001) { float m = clamp(uLava, 0., 1.); lit = mix(lit, lit * .35 + uBase * .2 * max(dot(N, L), 0.), m);
        vec3 w = vec3(texture(uN, n * .9).r, texture(uN, n * .9 + .3).r, texture(uN, n * .9 + .6).r) - .5; float sea = smoothstep(.62 - .2 * m, .70 - .2 * m, texture(uN, n * .75 + w * .6).r);
        float crack = pow(texture(uN, n * 2.6 + w * 1.4).g, 3.) * .8 + pow(texture(uN, n * 7. + w * 2.).g, 4.) * .35;
        glow = ember(.45 + .5 * texture(uN, n * 3.4 + w + vec3(uT * .006)).r) * sea * m * .9 + ember(.55) * crack * m * m * .8; }
      o = vec4(lit + glow, 1.); }`;

  /* the sharper of the two sizes only on a computer: a phone keeps within its graphics memory */
  const sharp = () => (K.tier === 2 ? ["2k", "4k"] : ["2k"]);
  /* the maps of an age: 0 is today (NASA), 'm0' and 'm1' the made-up land, else million years ago */
  const gray = (t) => { t.format = T.RedFormat; return t; };
  function ages(id) {
    const key = "hd" + id; if (cache[key]) return cache[key];
    const name = typeof id === "string" ? id : String(id), two = { sizes: sharp() };
    const c = id === 0 ? K.map("earth-day", { fallback: "./assets/planets/earth_day_2k.webp" }) : K.map("earth-age-" + name, Object.assign({ color: [90, 80, 66] }, two));
    const h = gray(K.map(id === 0 ? "earth-height" : "earth-alt-" + name, id === 0 ? { linear: true, color: [118, 118, 118] } : Object.assign({ linear: true, color: [118, 118, 118] }, two)));
    return (cache[key] = { c, h, today: id === 0 ? 1 : 0 });
  }
  /* wait for the first picture of each map, but never for long: a film that cannot load one still plays */
  const ready = (textures, ms) => Promise.race([Promise.all(textures.map((t) => (t.userData && t.userData.ready) || null)), new Promise((ok) => setTimeout(ok, ms || 20000))]);

  class Globe {
    /* o.moon: bare rock drawn from the Moon's own picture */
    constructor(o) {
      const v = (x) => ({ value: x }), V = (...a) => ({ value: new T.Vector3(...a) }), one = tex(new Uint16Array(4), 2, 2), dark = new T.DataTexture(new Uint8Array(16), 2, 2); dark.needsUpdate = true; this.g = new T.Group(); this.spin = new T.Group(); this.g.add(this.spin); this.sun = new T.Vector3(1, 0.2, 0.6); this.m = new T.Matrix4();
      const u = this.u = { uN: v(K.noiseBlock()), uA: v(one), uB: v(one), uMix: v(0), uSea: v(0), uSun: V(1, 0, 0), uEye: V(0, 0, 5), uSunC: V(1, .96, .9), uSunK: v(3.0), uT: v(0), uLava: v(0), uBase: V(.10, .085, .08), uHeat: { value: new T.Vector2(27, 45) }, uVeg: v(1), uWater: V(.008, .034, .085), uShoal: V(.03, .20, .22), uCloud: v(.5), uCloudC: V(1, 1, 1), uDry: v(0), uNight: v(dark), uCity: v(0), uDay: v(dark), uReal: v(0), uAir: V(.26, .50, 1.), uAirK: v(1), uHaze: v(0), uHit: { value: new T.Vector4(0, 1, 0, 0) }, uRing: v(0), uRock: v(o && o.moon ? 1 : 0), uMoon: v(dark), uAmb: v(.010), uSnow: v(0), uRust: v(0), uAlgae: v(0), uStorm: v(0), uSweep: { value: new T.Vector4(0, 1, 0, -2) }, uImp: { value: [0, 1, 2, 3, 4, 5].map(() => new T.Vector4(0, 1, 0, -1)) }, uFire: { value: new T.Vector4(0, 1, 0, 0) }, uFireK: v(0), uVeil: { value: new T.Vector4(0, 1, 0, 0) }, uVeilK: v(0), uKT: { value: new T.Vector4(0, 1, 0, 0) }, uBulge: { value: new T.Vector4(0, 1, 0, 0) }, uThin: v(0), uSheet: v(0), uSpark: v(0), uOld: v(0), uLod: v(0) };
      if (o && o.hd && o.moon) return this.real();
      this.ball = new T.Mesh(new T.SphereGeometry(1, 128, 80), K.mat({ uniforms: u, vertexShader: VS, fragmentShader: K.NOISE + `in vec3 p; out vec4 o; uniform sampler2D uA, uB, uNight, uDay, uMoon; uniform vec4 uHit; uniform vec2 uHeat; uniform vec3 uSun, uEye, uSunC, uBase, uWater, uShoal, uCloudC, uAir; uniform float uMix, uSea, uSunK, uT, uLava, uVeg, uCloud, uDry, uCity, uReal, uAirK, uHaze, uRing, uRock, uAmb, uSnow, uRust, uAlgae, uStorm, uFireK, uVeilK, uSheet, uSpark, uOld, uLod; uniform vec4 uSweep, uImp[6], uFire, uVeil, uKT;
        vec3 h3(vec3 q){ q = fract(q * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yxx) * q.zyx); }
        /* broken plates: distance to the nearest crack, and a number for each plate */
        vec2 cells(vec3 q){ vec3 c = floor(q), f = q - c, o = step(.5, f) * 2. - 1.; float a = 8., b = 8., id = 0.; for (int i = 0; i < 8; i++) { vec3 g = vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1) * o; vec3 h = h3(c + g); vec3 r = g + .18 + .64 * h - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = fract(h.x * 7.31 + h.y * 3.17); } else if (d < b) b = d; } return vec2(sqrt(b) - sqrt(a), id); }
        vec3 ember(float k){ return mix(mix(vec3(.16, .006, .0), vec3(1.15, .12, .008), smoothstep(0., .45, k)), mix(vec3(2.6, .62, .05), vec3(4.6, 2.3, .55), smoothstep(.75, 1.1, k)), smoothstep(.4, .8, k)); }
        float ang(vec3 a, vec3 b){ return acos(clamp(dot(a, b), -1., 1.)); }
        vec2 ll(vec3 q){ return vec2(atan(q.x, q.z) / 6.2831853 + .5, .5 - asin(clamp(q.y, -1., 1.)) / 3.14159265); }
        vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
        float raw(vec2 c){ return mix(textureLod(uA, c, 0.).r, textureLod(uB, c, 0.).r, uMix) - uSea; }
        float clouds(vec3 q){ float s = uT * .0016; vec3 a = q; a.xz = mat2(cos(s), -sin(s), sin(s), cos(s)) * a.xz; vec3 sw[4]; sw[0] = vec3(.42, .50, .76); sw[1] = vec3(-.80, -.45, .40); sw[2] = vec3(-.35, .34, -.87); sw[3] = vec3(.75, -.62, -.23); float eye = 0.; for (int i = 0; i < 4; i++) { vec3 k = normalize(sw[i]); float d = distance(a, k); if (d < .45) { float w = exp(-d * d / .020) * smoothstep(.45, .3, d), th = (k.y > 0. ? 1. : -1.) * (2.2 + .5 * float(i)) * w; a = a * cos(th) + cross(k, a) * sin(th) + k * dot(k, a) * (1. - cos(th)); eye += .075 * exp(-d * d / .012) - .18 * exp(-d * d / .0005); } } vec3 b = a + (vec3(texture(uN, a * .30 + .2).r, texture(uN, a * .4 + .6).r, texture(uN, a * .35 + .8).b) - .5) * vec3(.6, .35, .6); float n = fbm(b * vec3(.62, 1.15, .62)) * .60 + texture(uN, b * 3.1).b * .22 + texture(uN, b * 8.3).a * .12 + ((texture(uN, b * 21.).b - .5) * .055 + (texture(uN, b * 47.).a - .5) * .028) * smoothstep(.3, .7, uCloud) + eye, y = abs(q.y); n += .055 * exp(-y * y * 60.) - .06 * exp(-pow((y - .42) / .14, 2.)) + .05 * exp(-pow((y - .82) / .2, 2.)); float c0 = .70 - .30 * uCloud; return smoothstep(c0, c0 + .24, n) * smoothstep(0., .08, uCloud); }
        void main(){
          vec3 n = normalize(p), e = normalize(uEye - n), L = normalize(uSun), N = n; vec2 c = ll(n); float s = abs(n.y), mu = dot(n, L), h = 0., land = 1.; vec3 col, glow = vec3(0.);
          float f1 = fbm(n * 1.1 + 3.), f2 = fbm(n * 4.3 + 1.), f3 = fbm(n * 13. + 2.);
          vec3 E = normalize(vec3(n.z, 0., -n.x) + 1e-5), P = cross(n, E); if (dot(P, vec3(0., 1., 0.)) < 0.) P = -P;
          float rock = .75 + .5 * f2 + .35 * (f3 - .5);
          if (uRock > .5) { vec3 m = lin(textureLod(uMoon, vec2(c.x, 1. - c.y), uLod).rgb); col = mix(uBase * rock, m * .55, 1. - min(uLava * 3., 1.)); float a = texture(uN, n * 1.6).b, b = texture(uN, n * 1.6 + E * .012).b, d = texture(uN, n * 1.6 + P * .012).b; N = normalize(n - (E * (b - a) + P * (d - a)) * .75 / (1. + uLod)); }
          else {
            vec2 px = vec2(1. / 1440., 1. / 720.); h = raw(c); float hx = raw(c + vec2(px.x, 0.)) - raw(c - vec2(px.x, 0.)), hy = raw(c - vec2(0., px.y)) - raw(c + vec2(0., px.y)); h += (f3 - .5) * .22 * smoothstep(-.3, .3, h);
            land = smoothstep(-.02, .03, h); float cosl = max(.12, sqrt(1. - n.y * n.y)); vec2 g = clamp(vec2(hx / cosl, hy), -3., 3.) ; float hiA = texture(uN, n * 6.).b, hiX = texture(uN, n * 6. + E * .03).b - hiA, hiY = texture(uN, n * 6. + P * .03).b - hiA; float bare = mix(.45, 1., uVeg); N = normalize(n - (E * (g.x * .42 + hiX * .9 * bare) + P * (g.y * .42 + hiY * .9 * bare)) * land * .8);
            float T = uHeat.x - uHeat.y * pow(s, 2.1) - 6. * max(h, 0.) + (f1 - .5) * 16. + (f2 - .5) * 8.;
            float wet = exp(-pow(s / .22, 2.)) + .85 * exp(-pow((s - .80) / .26, 2.)) + (f1 - .5) * 1.5 + (f2 - .5) * .7 - uDry * 1.3 - smoothstep(1.5, 4., h) * .4;
            vec3 sand = vec3(.52, .33, .17), dry = vec3(.27, .20, .10), green = vec3(.065, .10, .035), lush = vec3(.022, .058, .017), cold = vec3(.17, .145, .10), stone = mix(vec3(.23, .17, .13), vec3(.33, .19, .11), f1);
            float gr = smoothstep(.18, .62, wet); vec3 live = mix(mix(sand, dry, smoothstep(-.1, .25, wet)), mix(green, lush, smoothstep(.55, 1.05, wet)), gr); live = mix(live, cold, smoothstep(7., -3., T)); col = mix(stone * (.45 + .55 * f2), live, uVeg) * (.8 + .4 * f3); col = mix(col, vec3(.20, .165, .13), smoothstep(2.2, 4.2, h) * .7);
            float depth = max(-h, 0.); vec3 sea = mix(uShoal, uWater, 1. - exp(-depth * 3.2)); sea *= .85 + .3 * f1; vec3 bed = vec3(.30, .24, .17) * rock * .7; if (uRust + uAlgae > .001) { float sh0 = exp(-depth * .9); vec3 fq = n; for (int i = 0; i < 2; i++) { float a0 = texture(uN, fq * .42).r; vec3 gr = vec3(texture(uN, fq * .42 + vec3(.04, 0., 0.)).r, texture(uN, fq * .42 + vec3(0., .04, 0.)).r, texture(uN, fq * .42 + vec3(0., 0., .04)).r) - a0; fq += cross(n, gr) * (2.6 - float(i)); }
              float dye = texture(uN, fq * .62 + uT * .0008).r * .80 + texture(uN, fq * 1.5 + .3).r * .20, near = exp(-depth * .22); sea = mix(sea, vec3(.014, .095, .090), uRust * smoothstep(.30, .55, dye) * near * .85); sea = mix(sea, mix(vec3(.17, .035, .010), vec3(.34, .085, .018), smoothstep(.54, .70, dye)), uRust * smoothstep(.43, .60, dye + .16 * (near - .5)) * min(near * 1.4, 1.));
              sea = mix(sea, vec3(.028, .17, .065), clamp(uAlgae * sh0 * smoothstep(.40, .62, dye), 0., 1.)); } sea = mix(sea, bed, smoothstep(.35, .9, uDry)); col = mix(sea, col, land);
            float ice = smoothstep(-5., -9., T + (f3 - .5) * 9.) , si = smoothstep(-8., -11.5, T + (f2 - .5) * 9.); float w = mix(si * (1. - smoothstep(.2, .5, uDry)), ice, land); col = mix(col, vec3(.74, .80, .86) * (.86 + .2 * f3), w);
            if (uReal > .001) { vec3 d = lin(textureLod(uDay, vec2(c.x, 1. - c.y), 0.).rgb); col = mix(col, d * 1.15, uReal); }
            if (uSnow > .001 && w > .001) { vec3 wq = n * 2.5 + (vec3(texture(uN, n * 1.1).r, texture(uN, n * 1.1 + .4).r, texture(uN, n * 1.1 + .8).r) - .5) * 2.6; vec2 c1 = cells(wq), c2 = cells(wq * 2.3 + 4.); float thin = exp(-pow(s / .20, 2.)), lead = 1. - smoothstep(.010, .030 + .12 * thin * smoothstep(.48, .62, f1), c1.x), hair = (1. - smoothstep(.0, .022, c2.x)) * smoothstep(.50, .66, texture(uN, n * 1.9 + .6).r);
              float coast = exp(-abs(h) * 2.6), blue = max(coast * .75, smoothstep(.56, .72, fbm(n * 1.5 + 8.))), grime = smoothstep(.60, .74, fbm(n * vec3(1.2, 4., 1.2) + 5.));
              vec3 ice3 = mix(vec3(.50, .57, .67), vec3(.66, .70, .75), smoothstep(.35, .65, texture(uN, n * 2.2 + .15).r)) * (.96 + .08 * c1.y); ice3 = mix(ice3, vec3(.16, .38, .60), blue * .72); ice3 = mix(ice3, vec3(.36, .31, .27), grime * .35); ice3 = mix(ice3, vec3(.07, .24, .46), max(hair * .8, lead * .85)); ice3 = mix(ice3, vec3(.006, .018, .040), lead * thin * (1. - land)); col = mix(col, ice3, uSnow * w);
              float r0 = texture(uN, n * 3.6).r, rx = texture(uN, n * 3.6 + E * .03).r - r0, ry = texture(uN, n * 3.6 + P * .03).r - r0; vec3 Ni = normalize(n - (E * rx + P * ry) * .55 - (E * hx + P * hy) * .05 * land); N = normalize(mix(N, Ni, uSnow * w * .93)); }
            if (uSheet > .001) { vec4 cap[6]; cap[0] = vec4(60., -92., .46, 0.); cap[1] = vec4(58., -128., .19, 0.); cap[2] = vec4(65., 24., .30, 0.); cap[3] = vec4(74., -40., .19, 0.); cap[4] = vec4(-86., 0., .40, 0.); cap[5] = vec4(68., 78., .22, 0.); float best = -1.; vec3 away = vec3(0.); float jag = (f2 - .5) * .30 + (f3 - .5) * .14 + (texture(uN, n * 9.).b - .5) * .22;
              for (int i = 0; i < 6; i++) { float la = cap[i].x * .0174533, lo = cap[i].y * .0174533; vec3 cd = vec3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo)); float R = cap[i].z * (.55 + .45 * uSheet), q = 1. - ang(n, cd) / R + jag; if (q > best) { best = q; away = normalize(n - cd * dot(n, cd) + 1e-5); } }
              float on = smoothstep(.0, .035, best) * smoothstep(-.55, -.2, h) * smoothstep(0., .1, uSheet), slope = smoothstep(.85, .0, best); float rib = texture(uN, n * 2.4 + away * .5).r, flow = texture(uN, n * 4.5 - away * 1.1).r; vec3 ice4 = mix(vec3(.38, .49, .64), vec3(.58, .63, .70), smoothstep(0., .6, best)) * (.93 + .28 * (rib - .5)); ice4 = mix(vec3(.13, .30, .50), ice4, smoothstep(0., .16, best)); vec2 cr4 = cells(n * 7. + away * .8 + (flow - .5) * 2.); ice4 = mix(ice4, vec3(.10, .28, .50), (1. - smoothstep(0., .035, cr4.x)) * smoothstep(.55, .08, best) * .75);
              N = normalize(mix(N, normalize(n + away * slope * 1.35 + (E * (flow - .5) + P * (rib - .5)) * .35), on)); col = mix(col, ice4, on); float shd = smoothstep(-.12, -.005, best) * (1. - smoothstep(-.005, .02, best)) * smoothstep(.0, -.5, dot(away, L)); col *= 1. - .55 * shd * uSheet; }
            col = mix(col, uBase * rock, smoothstep(0., .35, uLava));
            float gl = (1. - land) * (1. - w) * (1. - smoothstep(.2, .6, uDry)) * (1. - smoothstep(0., .1, uLava)); vec3 H = normalize(L + e); float nh = max(dot(normalize(n + (vec3(texture(uN, n * 31. + uT * .004).b, texture(uN, n * 37. + .3).b, texture(uN, n * 29. + .6 - uT * .003).b) - .5) * .09), H), 0.), fr = .35 + .65 * pow(1. - max(dot(e, H), 0.), 3.); glow += uSunC * gl * smoothstep(0., .14, mu) * (pow(nh, 150.) * .34 + pow(nh, 30.) * .055) * (.5 + 1.3 * fr);
          }
          // rock that melts: seas of open magma, great plates of crust with fine cracks between, rivers where they part
          if (uLava > .001) { float melt = clamp(uLava, 0., 1.2), drift = uT * .0035; vec3 q = n; q.xz = mat2(cos(drift), -sin(drift), sin(drift), cos(drift)) * q.xz; vec3 wob = vec3(texture(uN, q * .55).r, texture(uN, q * .55 + .33).r, texture(uN, q * .55 + .66).r) - .5, wob2 = vec3(texture(uN, q * 2.6).r, texture(uN, q * 2.6 + .5).r, texture(uN, q * 2.6 + .25).r) - .5;
            float fresh = 0.; for (int i = 0; i < 6; i++) { float age = uImp[i].w; if (age >= 0. && age < 9.) { vec3 d = n - uImp[i].xyz; fresh = max(fresh, exp(-dot(d, d) / .045) * exp(-age * .28)); } }
            float v0L = max(dot(n, e), 0.), edgeK = mix(.30, 1., smoothstep(.05, .65, v0L)), nightK2 = mix(.62, 1., smoothstep(-.35, .3, mu)), young = 1. - uOld;
            float region = texture(uN, q * .46 + wob * .25 + vec3(.13, .41, .77)).r * .84 + texture(uN, q * .95 + wob * .4).r * .16;
            float th = .84 - .26 * melt - .16 * fresh, sea = smoothstep(th - .010, th + .030, region + wob.x * .05) * young;
            vec2 big = cells(q * 1.85 + wob * .75 + wob2 * .13);
            float wn = texture(uN, q * 1.25 + wob * .7 + .5).r, river = smoothstep(.55, .76, wn), wide = (.007 + .15 * river * river) * smoothstep(.05, .9, melt) * (.6 + .4 * edgeK) + .10 * fresh;
            float c1 = 1. - smoothstep(wide * .35, wide + .006, big.x);
            vec2 fine = cells(q * 5.2 + wob * 2.2 + wob2 * .6); float fineOn = smoothstep(.48, .66, texture(uN, q * 2.9 + .2).r + .08 * fresh + .10 * (melt - .6)), c2 = (1. - smoothstep(0., .028 + .028 * melt, fine.x)) * fineOn;
            // slow overturning in the open seas
            vec3 cv = q * 1.5 + wob * 1.4 + vec3(uT * .005, 0., -uT * .003); cv += (vec3(texture(uN, cv * .32).r, texture(uN, cv * .32 + .4).r, texture(uN, cv * .32 + .8).r) - .5) * 1.1;
            float up1 = texture(uN, cv * .48).r, lake = .34 + .60 * smoothstep(.38, .68, up1) - .20 * smoothstep(.52, .70, texture(uN, cv * .80 + .7).r) + .26 * exp(-pow((texture(uN, cv * .55 + .2).r - .5) / .035, 2.));
            float pulse = .80 + .40 * texture(uN, q * 1.4 + vec3(uT * .011, 0., uT * .007)).r;
            float scar = mix(1., smoothstep(.54, .68, texture(uN, q * 1.3 + wob * .8 + .9).r) * 1.1, uOld);
            float k = max(c1 * (.50 + .30 * river + .25 * fresh), c2 * .46) * pulse * (1. - sea), rim = exp(-big.x / (wide * 1.5 + .010)) * smoothstep(.2, .8, melt) * (1. - sea) * young;
            float raft = smoothstep(.02, .11, cells(q * 12. + wob * 5. + wob2 * 1.5 + vec3(uT * .006, 0., uT * .004)).x) * smoothstep(.44, .60, texture(uN, q * 3.3 + wob * .6).r); float skin = .5 + 1.1 * smoothstep(.36, .66, texture(uN, q * 9. + wob2 * 1.4 + vec3(uT * .01)).r);
            vec3 hotc = ember(mix(k, lake * pulse * .92, sea)) * mix(1., skin * (1. - .86 * raft), sea) * max(max(c1, c2), sea) * smoothstep(0., .12, uLava) * scar;
            float shore = exp(-pow((region + wob.x * .05 - th) / .022, 2.)) * young * smoothstep(.2, .7, melt);
            vec3 basalt = uBase * (.18 + .55 * big.y) * (.55 + .9 * f3) * (.75 + .5 * f2) * (.8 + .4 * fine.y) * (.55 + .45 * edgeK); basalt = mix(basalt, basalt * vec3(.55, .5, .5), smoothstep(.55, .72, texture(uN, q * 3.7).r)); basalt = mix(basalt, mix(vec3(.020, .014, .011), vec3(.046, .034, .027), smoothstep(.35, .65, texture(uN, q * 2.2 + .3).r)) * (.75 + .5 * f3), uOld);
            col = mix(col, basalt, smoothstep(0., .3, uLava) * (1. - uRock));
            float n0 = texture(uN, q * 7.).r; N = normalize(mix(N, normalize(n + (vec3(n0, texture(uN, q * 7. + .4).r, texture(uN, q * 7. + .7).r) - .5) * (.55 - .2 * uOld) + wob2 * .30), smoothstep(0., .2, uLava) * (1. - uRock)));
            glow += (hotc + ember(.34 + .2 * big.y) * (rim * .10 + shore * .45) + vec3(.035, .003, .0004) * smoothstep(.35, 1., uLava) * young) * edgeK * nightK2; col *= 1. - sea * smoothstep(0., .2, uLava); }
          // a great impact: white hot at first, then a wave of glowing rock that runs around the world
          if (uHit.w > .001) { float a = ang(n, normalize(uHit.xyz)) + (f2 - .5) * .10 + (f3 - .5) * .05; glow += vec3(5., 2.4, .8) * uHit.w * exp(-pow(a / .09, 2.)) + vec3(3.4, .95, .14) * uHit.w * exp(-pow((a - uRing) / (.022 + uRing * .028), 2.)) * (.35 + 1.3 * f3) * exp(-uRing * .42) + ember(.35 + .5 * f3) * .55 * uHit.w * smoothstep(uRing, uRing - .35, a) * smoothstep(.38, .62, fbm(n * 6.)); col = mix(col, col * .35, uHit.w * .6 * smoothstep(uRing + .05, uRing - .1, a)); }
          // smaller blows: a white spot, a ring that widens and a glowing floor that cools
          for (int i = 0; i < 6; i++) { float age = uImp[i].w; if (age < 0. || age > 7.) continue; float a = ang(n, uImp[i].xyz) + (f3 - .5) * .035; if (a > .45) continue; float R = .030 + .022 * float(i == 0 || i == 3); glow += vec3(7., 3.4, 1.) * exp(-pow(a / (R * .8), 2.)) * exp(-age * 2.4) + ember(.75) * exp(-pow((a - R * (1.2 + age * 1.5)) / (.006 + .004 * age), 2.)) * exp(-age * .9) * (.4 + 1.2 * f3) + ember(.30 + .45 * texture(uN, n * 30.).b) * smoothstep(R * 1.5, R * .2, a) * exp(-age * .36) * 1.1; col = mix(col, col * .4, smoothstep(R * 4., R, a) * exp(-age * .2) * (.4 + f3)); }
          // fires where burning rock falls back: clusters, each with a tail of smoke
          float smoke = 0., smudge = 0.; if (uFireK > .001) { float a = ang(n, uFire.xyz), inR = smoothstep(uFire.w, uFire.w - .45, a + (f2 - .5) * .6); vec3 wind = normalize(vec3(n.z, .25, -n.x)); vec3 wq = n + (vec3(f2, f3, texture(uN, n * 5.).r) - .5) * .10;
            float cen = 0., tail = 0., glowS = 0.; for (int i = 0; i < 4; i++) { vec3 p = wq - wind * float(i) * .065; float raw = texture(uN, p * .95 + .2).r * .70 + texture(uN, p * 2.4 + .6).r * .30, c = smoothstep(.60, .76, raw); if (i == 0) glowS = smoothstep(.52, .84, raw); if (i == 0) cen = c; else tail = max(tail, c * (1. - float(i) * .2)); }
            float flick = .75 + .5 * texture(uN, n * 17. + vec3(0., uT * .05, 0.)).r, core = smoothstep(.45, .75, texture(uN, n * 19. + .4).r); vec3 fc = ember(.45 + .35 * core) * cen * (.30 + .9 * core * core) * flick * (.35 + .65 * land); float front = exp(-pow((a - uFire.w) / .045, 2.)) * smoothstep(2.6, 1.6, uFire.w);
            glow += (fc * inR + vec3(1.3, .36, .05) * front * (.3 + f3) * .6) * uFireK; smoke = max(tail * (1. - cen), 0.) * inR * min(uFireK * 1.5, 1.); smudge = glowS * glowS * (.45 + 1.1 * smoothstep(.35, .65, texture(uN, n * 4.5 + .1).r)) * inR * uFireK; }
          float cl = uRock > .5 ? 0. : clouds(n), sh = uRock > .5 ? 0. : clouds(normalize(n + (L - n * mu * .7) * .030)); float lit = max(dot(N, L), 0.) * smoothstep(-.02, .10, mu); vec3 day = uSunC * uSunK, sky = uAir * uAirK * .10 * smoothstep(-.15, .5, mu) * uSunK; vec3 term = mix(vec3(1.), mix(mix(vec3(.80, .20, .07), vec3(1., .60, .30), smoothstep(-.02, .14, mu)), vec3(1.), smoothstep(.10, .42, mu)), min(uAirK, 1.));
          col = col * (day * term * lit * (1. - .72 * sh) + sky + uAmb); float cm = smoothstep(-.06, .5, mu); vec3 cc = uCloudC * (day * term * cm * (.30 + .55 * max(dot(normalize(n + (n - N) * -.5), L), 0.)) * (.82 + .36 * texture(uN, n * 14. + L * .05).b) + sky * 1.4 + uAmb); col = mix(col, cc, cl * .93); glow *= 1. - .55 * cl; col += vec3(.008, .015, .040) * uAirK * exp(-pow((mu + .03) / .09, 2.)) * min(uSunK, 3.) * .5;
          if (smoke > .001) col = mix(col, vec3(.045, .032, .025) * (.3 + max(mu, 0.) * 2.), smoke * .7);
          if (uStorm > .001) { vec3 q = n * 9.; vec3 id = floor(q); float fl = 0.; for (int i = 0; i < 8; i++) { vec3 o = vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1); vec3 c0 = id + o * (step(.5, q - id) * 2. - 1.), h = h3(c0); float tk = uT * (1.3 + h.y) + h.z * 17., on = step(.80, h3(c0 + floor(tk)).x) * exp(-fract(tk) * 5.) * (.55 + .45 * sin(tk * 61.)); vec3 r = q - c0 - .25 - .5 * h; fl += on * exp(-dot(r, r) * 7.); } glow += vec3(2.4, 2.6, 6.0) * fl * uStorm * cl * (.5 + .9 * f3) * (.18 + .82 * smoothstep(.3, -.1, mu)); col *= 1. - .5 * uStorm * cl * smoothstep(.55, .75, f1); }
          if (uVeilK > .001) { vec3 wv = n + (vec3(texture(uN, n * .7).r, texture(uN, n * .7 + .37).r, texture(uN, n * .7 + .71).r) - .5) * .55; vec3 c0 = normalize(uVeil.xyz), away = normalize(n - c0 * dot(n, c0) + 1e-4);
            float a = ang(n, c0) + (texture(uN, wv * .75).r - .5) * .80 + (texture(uN, wv * 2.0).r - .5) * .16, d = smoothstep(uVeil.w + .16, uVeil.w - .30, a) * uVeilK; float soft = texture(uN, wv * .36 + uT * .0012).r, streak = texture(uN, wv * .95 - away * ang(n, c0) * .55).r;
            vec3 dc = mix(vec3(.052, .040, .032), vec3(.20, .160, .122), smoothstep(.34, .66, soft * .65 + streak * .35)) * (day * term * (.02 + .30 * max(mu, 0.)) + uAmb * 2.5); dc += vec3(.22, .19, .165) * smoke * (.4 + 1.2 * streak) * (day * term * (.1 + .9 * max(mu, 0.)) + uAmb * 3.); col = mix(col, dc, d * (.95 + .04 * soft)); float thick = smoothstep(.40, .62, soft); glow *= 1. - d * (.80 + .12 * thick); glow += ember(.40) * smudge * d * (.34 - .22 * thick);
            float lip = exp(-pow((a - uVeil.w) / .10, 2.)) * smoothstep(3.0, 2.2, uVeil.w); col += vec3(.10, .070, .048) * lip * max(mu, 0.) * uVeilK * uSunK; 
            // the hole itself still burns through the dust
            float hole = ang(n, c0) + (f3 - .5) * .09 + (texture(uN, n * 11.).r - .5) * .08; glow += ember(.82 + 1.6 * (texture(uN, n * 5. + .5).r - .5)) * smoothstep(.15, .03, hole) * min(uHit.w * 3., 1.) * uVeilK; }
          float nightK = smoothstep(.06, -.12, mu); if (uCity > .001) { vec3 q = lin(textureLod(uNight, vec2(c.x, 1. - c.y), 0.).rgb); if (uSpark > .001) q *= mix(1., .45 + 2.4 * smoothstep(.50, .80, texture(uN, n * 83.).a * .6 + texture(uN, n * 190.).b * .4), uSpark); col += q * vec3(1.6, 1.15, .7) * 2.6 * uCity * nightK * (1. - .7 * cl); }
          float v0 = max(dot(n, e), 0.), rim = pow(1. - v0, 4.6), hz = uHaze * (uSweep.w > -1.5 ? smoothstep(uSweep.w - .22, uSweep.w + .22, dot(n, normalize(uSweep.xyz)) + (f2 - .5) * .3) : 1.); vec3 air = mix(uAir, uAir * vec3(1.6, .75, .42) + vec3(.25, .05, 0.), smoothstep(.35, -.05, mu)); float am = smoothstep(-.16, .4, mu) * uSunK * .42; col = mix(col, air * am * mix(1., .75 + .5 * f2, min(hz * 2., 1.)), clamp(uAirK * (rim * .74 + .045 + .06 * pow(1. - v0, 2.)) + hz * (.35 + .6 * (1. - v0)), 0., 1.)); o = vec4(col + glow * (1. - hz * .5), 1.);
        }` })); this.spin.add(this.ball);
      const eye = this.eye = V(0, 0, 5), sun = this.sunW = V(1, 0, 0); this.air = new T.Mesh(new T.SphereGeometry(1.16, 64, 40), K.mat({ transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending, uniforms: { uEye: eye, uSun: sun, uAir: u.uAir, uAirK: u.uAirK, uSunK: u.uSunK, uHaze: u.uHaze, uLava: u.uLava, uRock: u.uRock }, vertexShader: VS, fragmentShader: `in vec3 p; out vec4 o; uniform vec3 uEye, uSun, uAir; uniform float uAirK, uSunK, uHaze, uLava, uRock; void main(){ vec3 d = normalize(p - uEye), S = normalize(uSun); float t = max(-dot(uEye, d), 0.); vec3 q = uEye + d * t; float b = length(q); if (b < .985) discard; float x = max(b - 1., 0.), mu = dot(normalize(q), S), edge = smoothstep(1.155, 1.09, b), up = smoothstep(.985, 1., b);
        vec3 low = mix(uAir * vec3(1.9, .55, .22) + vec3(.45, .07, 0.), uAir * vec3(1.15, 1.08, 1.), smoothstep(-.06, .30, mu)), high = uAir * vec3(.55, .75, 1.05) + uAir.b * vec3(0., .0, .06);
        float toward = pow(max(dot(d, S), 0.), 14.);
        vec3 c = (low * exp(-x * 95.) * .80 + mix(low, high, smoothstep(.003, .022, x)) * exp(-x * 42.) * .26 + high * exp(-x * 17.) * .018 * (1. + 12. * uHaze)) * uAirK * uSunK * smoothstep(-.22, .30, mu) * (1. + .5 * toward) + (vec3(3.2, 1.2, .35) * toward * toward * exp(-x * 120.) + vec3(.10, .34, 1.1) * toward * exp(-pow((x - .016) / .011, 2.))) * uAirK * smoothstep(-.3, .02, mu) + vec3(1.2, .22, .03) * uLava * uLava * (exp(-x * 30.) * .7 + exp(-x * 10.) * .10) * (1. - .6 * uRock); o = vec4(c * edge * mix(.55, 1., up), 1.); }` })); this.g.add(this.air);
    }
    real() {
      const u = this.u, v = (x) => ({ value: x });
      Object.assign(u, { uCA: v(u.uA.value), uHA: v(u.uA.value), uMare: v(1) });
      {
        const c = K.map("moon-color", { sizes: sharp(), fallback: "./assets/planets/moon_2k.jpg" }), h = gray(K.map("moon-height", { linear: true, sizes: sharp(), color: [128, 128, 128] }));
        u.uCA.value = c; u.uHA.value = h; this.maps = [c];
        this.ball = new T.Mesh(new T.SphereGeometry(1, 128, 80), K.mat({ uniforms: u, vertexShader: VS, fragmentShader: MOON_FS })); this.spin.add(this.ball); this.air = new T.Group(); this.eye = u.uEye; this.sunW = u.uSun;
      }
    }
    /* the Earth from the large maps, in the same globe: until the maps are here the light picture is shown */
    upgrade(first) {
      const u = this.u, v = (x) => ({ value: x }), low = K.tier === 0, dark = v(u.uA.value).value;
      Object.assign(u, { uCA: v(dark), uHA: v(dark), uCB: v(dark), uHB: v(dark), uTodayA: v(0), uTodayB: v(0), uShift: v(0), uTrans: v(sunColumns()), uCloudMap: v(dark), uLights: v(dark), uDayNear: v(dark), uNightNear: v(dark), uNear: v(low ? 0 : 1), uIn: v(0) });
      const sharpness = sharp(), lights = gray(K.map("earth-night", { linear: true, sizes: ["2k", "4k"] }));
      this.big = { uCloudMap: gray(K.map("earth-cloud", { linear: true, sizes: ["2k", "4k"] })), uLights: lights, uDayNear: low ? null : K.map("earth-day-near", { sizes: sharpness }), uNightNear: low ? null : gray(K.map("earth-night-near", { linear: true, sizes: sharpness })) };
      u.uCloudMap.value = this.big.uCloudMap;
      const ball = this.hdBall = new T.Mesh(new T.SphereGeometry(1, 192, 128), K.mat({ uniforms: u, vertexShader: VS, fragmentShader: HD_FS(low ? 8 : 16) })); this.spin.add(ball);
      const air = this.hdAir = new T.Mesh(new T.SphereGeometry(1.16, 128, 80), K.mat({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: { uEye: this.eye, uSun: this.sunW, uSunC: u.uSunC, uAir: u.uAir, uAirK: u.uAirK, uSunK: u.uSunK, uHaze: u.uHaze, uLava: u.uLava, uSweep: u.uSweep, uTrans: u.uTrans, uIn: u.uIn }, vertexShader: VS, fragmentShader: AIR_FS(low ? 10 : K.tier === 1 ? 16 : 24) }));
      this.g.add(air); ball.visible = air.visible = false; ball.renderOrder = -2; air.renderOrder = -1;
      this.arrived = false; this.since = 0; ready([this.big.uCloudMap, lights, ...first.flatMap((a) => [a.c, a.h])], 3e6).then(() => { this.arrived = true; });
    }
    /* call once a frame: how far the large maps have taken over (0..1) */
    swap() {
      if (!this.hdBall) return 0; if (this.arrived && !this.since) this.since = performance.now();
      const k = this.since ? Math.min(1, (performance.now() - this.since) / 1200) : 0, m = this.hdBall.material;
      this.u.uIn.value = k; this.hdBall.visible = k > 0; this.hdAir.visible = k >= .5; m.transparent = k < 1; this.hdBall.scale.setScalar(k < 1 ? 1.0008 : 1); this.ball.visible = k < 1; this.air.visible = k < .5; return k;
    }
    /* the ground of two ages (from ages()) and how far from the first to the second. Only the maps of the moment stay on the
       graphics chip; the others are sent again if the bar goes back to them */
    age(a, b, k) {
      const u = this.u, now = a.today || (b.today && k > 0); if (b !== a && k <= 0) b = a;
      u.uCA.value = a.c; u.uHA.value = a.h; u.uCB.value = b.c; u.uHB.value = b.h; u.uTodayA.value = a.today; u.uTodayB.value = b.today; u.uMix.value = k;
      for (const n of ["uLights", "uDayNear", "uNightNear"]) if (this.big[n]) { u[n].value = now ? this.big[n] : u.uA.value; if (!now && this.now) this.big[n].dispose(); }
      this.now = now;
      const held = this.held || (this.held = new Set()); if (this.arrived) { for (const x of [a, b]) held.add(x); for (const x of held) if (x !== a && x !== b) { x.c.dispose(); x.h.dispose(); held.delete(x); } }
    }
    set(o) { for (const k in o) { const u = this.u[k]; if (!u) throw Error("globe " + k); if (Array.isArray(o[k])) u.value.set(...o[k]); else u.value = o[k]; } }
    /* sun: direction towards the light in the world; cam: the camera */
    frame(cam, t) { this.g.updateMatrixWorld(true); const e = this.eye.value.setFromMatrixPosition(cam.matrixWorld), m = this.m; e.applyMatrix4(m.copy(this.g.matrixWorld).invert()); this.sunW.value.copy(this.sun).normalize(); m.copy(this.spin.matrixWorld).invert(); this.u.uEye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(m); this.u.uSun.value.copy(this.sun).transformDirection(m); this.u.uT.value = t; }
  }
  window.FilmGlobe = { land, made, pic, ages, ready, Globe };
})();
