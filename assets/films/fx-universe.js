/* SKY-225: pictures for "The universe": the foam before the beginning, the ripples of inflation, the hot sea and the nuclei
   that form in it, the first light, the dark ages, the first stars, the baked cosmic web, galaxies, a red dwarf, a lone black
   hole and the last silence. Everything is a function of the film time t (the story) and of s (seconds of real time, for
   boiling, flowing and turning). Nothing is remembered between frames. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, { clamp, mat, full, FULL, NOISE, rng } = K;
  const V3 = (x, y, z) => new T.Vector3(x, y, z), U = (v) => ({ value: v });
  const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  const OVER = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };

  /* cellular noise that repeats: r = distance to the nearest centre, g = distance to the border, b = a number for the cell */
  let cells = null;
  function cellBlock() {
    if (cells) return cells;
    const n = 48, C = 6, r = rng(23), pt = new Float32Array(C * C * C * 4), d = new Uint8Array(n * n * n * 4);
    for (let i = 0; i < pt.length; i++) pt[i] = r();
    let o = 0;
    for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
      const fx = x / n * C, fy = y / n * C, fz = z / n * C, X = fx | 0, Y = fy | 0, Z = fz | 0; let a = 9, b = 9, id = 0;
      for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
        const p = ((((Z + k + C) % C) * C + ((Y + j + C) % C)) * C + ((X + i + C) % C)) * 4, dx = X + i + pt[p] - fx, dy = Y + j + pt[p + 1] - fy, dz = Z + k + pt[p + 2] - fz, q = dx * dx + dy * dy + dz * dz;
        if (q < a) { b = a; a = q; id = pt[p + 3]; } else if (q < b) b = q;
      }
      a = Math.sqrt(a); b = Math.sqrt(b); d[o] = clamp(a * 220, 0, 255); d[o + 1] = clamp((b - a) * 300, 0, 255); d[o + 2] = id * 255; d[o + 3] = 255;
    }
    cells = new T.Data3DTexture(d, n, n, n); cells.format = T.RGBAFormat; cells.minFilter = cells.magFilter = T.LinearFilter; cells.wrapS = cells.wrapT = cells.wrapR = T.RepeatWrapping; cells.unpackAlignment = 1; cells.needsUpdate = true; return cells;
  }

  /* ---------------------------------------------------------------- full-screen pictures ------------------------------- */
  const RAY = `in vec2 v; out vec4 o; uniform vec3 uCam, uX, uY, uZ; uniform float uT, uS, uAsp, uLift; uniform int uSteps;
    vec3 ray(){ return normalize(uZ + uX * (v.x * 2. - 1.) + uY * (v.y * 2. - 1.)); }
    /* screen place counted from where the subject stands, in picture heights */
    vec2 mid(){ return (v - vec2(.5, .5 + uLift)) * vec2(uAsp, 1.); }
    float h11(float n){ return fract(sin(n * 127.1 + 1.7) * 43758.5453); }
    float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
    /* far stars in a direction */
    vec3 sky(vec3 rd, float scale, float few){ vec3 sp = rd * scale, c = floor(sp); float h = h31(c); if (h < few) return vec3(0.); vec3 q = fract(sp) - .5 - (vec3(h31(c + 1.3), h31(c + 2.1), h31(c + 3.7)) - .5) * .5; float k = (h - few) / (1. - few);
      return mix(vec3(.75, .85, 1.2), vec3(1.2, .85, .6), h31(c + 9.)) * smoothstep(.16, .0, length(q)) * (.15 + 1.2 * k * k * k); }`;

  /* 0. before: a trembling foam of space in deep indigo, faint caustic light; five sheets come towards us one after another */
  const FOAM = `uniform float uK;
    vec2 h22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
    /* cells that shiver: r = distance to the nearest centre, g = distance to the wall */
    vec2 cells(vec2 p, float t){ vec2 n = floor(p), f = fract(p); float a = 8., b = 8.;
      for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 g = vec2(i, j), h = h22(n + g), q = g + .5 + .40 * sin(t * (.6 + h) + h.yx * 6.283) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      return vec2(sqrt(a), sqrt(b) - sqrt(a)); }
    void main(){
      vec2 c = mid(); vec3 col = vec3(.0014, .0009, .0058) + vec3(.008, .0035, .030) * exp(-dot(c, c) * 3.5);
      for (int i = 4; i >= 0; i--) {
        float f = fract((float(i) + .5) / 5. - uT * .085), depth = .30 + 2.6 * f * f, w = smoothstep(.0, .20, f) * smoothstep(1., .55, f), near = smoothstep(.45, .05, f);
        vec2 p = c * depth * 4.6 + vec2(float(i) * 7.3, float(i) * 3.9);
        p += (vec2(texture(uN, vec3(p * .16, uS * .05)).r, texture(uN, vec3(p * .16 + .4, uS * .045)).r) - .5) * 1.0;
        p += (vec2(texture(uN, vec3(p * .55, uS * .16)).b, texture(uN, vec3(p * .55 + .7, uS * .14)).b) - .5) * .30;
        vec2 q = cells(p, uS * 1.3 + float(i) * 2.);
        float light = smoothstep(.40, .72, texture(uN, vec3(p * .10, uS * .03 + float(i) * .3)).r);
        float wall = exp(-q.y * q.y * mix(380., 130., near)), halo = exp(-q.y * 9.);
        vec3 tint = mix(vec3(.10, .06, .55), vec3(.38, .14, .80), h11(float(i) * 3.1));
        col += w * (tint * (wall * (.004 + .085 * light) * (1. - .5 * near) + halo * .018 * light + smoothstep(.6, .0, q.x) * .006) + vec3(.45, .55, 1.35) * wall * pow(light, 3.) * .13 * (1. - .92 * near)) / (.55 + depth * .35);
        /* pairs that live for an instant */
        vec2 pr = c * depth * 4.6 + vec2(float(i) * 7.3, float(i) * 3.9), g = floor(pr * 1.7); float h = h11(dot(g, vec2(1., 57.)) + float(i)); if (h > .84) { float life = fract(uS * (.25 + .4 * h) + h * 9.); vec2 d = fract(pr * 1.7) - .5 - (h22(g) - .5) * .5; col += vec3(.55, .65, 1.5) * w * exp(-dot(d, d) * 240.) * sin(3.14159 * life) * .55; }
      }
      col += vec3(.18, .16, .60) * exp(-dot(c, c) * 30.) * .09;
      o = vec4(col * uK, 1.);
    }`;

  /* 1. inflation: ripples in the fabric, each one born tiny and stretched until it is wider than the picture */
  const INFL = `uniform float uZoom, uK, uWarm;
    vec2 h22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
    /* the ripples of the sheet at p: each generation is born as fine as sand and is stretched without end.
       returns height; grad = slope; crest = bright lines on the wave tops */
    float waves(vec2 p, float px, out vec2 grad, out float crest){
      float hgt = 0.; grad = vec2(0.); crest = 0.;
      for (int i = 0; i < 5; i++) {
        float x = float(i) / 5. + uZoom, f = fract(x), id = floor(x) * 5. + float(i), w = sin(3.14159 * f); w *= w;
        float S = exp2(mix(-3.6, 1.7, f)); vec2 q = p / S + h22(vec2(id, 3.)) * 17.; vec2 n = floor(q);
        float aa = smoothstep(.18, .60, px / S * 17.);
        for (int k = 0; k < 4; k++) {
          vec2 g = n + vec2(k & 1, k >> 1) - step(fract(q), vec2(.5)) , h = h22(g + id), d = q - g - .2 - .6 * h; float r = length(d) + 1e-4;
          float env = smoothstep(.85, .10, r); if (env <= 0.) continue;
          float ph = r * 19. - uS * (1.6 + h.x) + h.y * 6.283, sn = sin(ph);
          env *= env * w * (.4 + .9 * h.x);
          hgt += sn * env * (1. - aa); grad += cos(ph) * env * d / r * (1. - aa);
          crest += pow(.5 + .5 * sn, 14.) * env * (1. - aa);
        }
      }
      return hgt;
    }
    /* a woven grid drawn in the sheet: when the cells have doubled, new lines have appeared between */
    float weave(vec2 p, float px){ float f = fract(uZoom * 2.), S = .22 * exp2(f); float fine = 0.;
      for (int k = 0; k < 2; k++) { vec2 q = p / (S * (k == 0 ? 1. : .5)); vec2 d = abs(fract(q) - .5); float ww = px / (S * (k == 0 ? 1. : .5)); vec2 l = smoothstep(.5 - ww * 1.6 - .006, .5, d) / (1. + ww * 9.); fine += max(l.x, l.y) * (k == 0 ? 1. - f : f); }
      return fine; }
    void main(){
      vec2 c = mid();
      vec3 rd = ray(); 
      /* the sheet is seen from above and a little ahead; it runs to a horizon near the top of the picture */
      float a = c.y - .46; vec3 col = mix(vec3(.0018, .0014, .010), vec3(.018, .006, .016), uWarm);
      vec3 hz = mix(vec3(.16, .13, .62), vec3(.75, .36, .22), uWarm);
      col += hz * (exp(-abs(a) * 16.) * .14 + exp(-abs(a) * 4.) * .035);
      col += hz * exp(-(c.x * c.x * 3. + a * a * 40.)) * .30;
      for (int pl = 0; pl < 2; pl++) {
        float below = pl == 0 ? -a : a; if (below <= .004) continue;
        float H = pl == 0 ? 1. : .8, dist = H / below * .62; vec2 p = vec2(c.x * dist * 1.55, dist * 1.55);
        p += vec2(sin(uS * .05) * .1 + (pl == 1 ? 9.3 : 0.), uS * .030);
        float px = dist * dist * .0042 + dist * .0012;
        vec2 grad; float crest; float h = waves(p, px, grad, crest);
        vec2 grad2; float crest2; float h2 = waves(p - grad * .035, px, grad2, crest2);
        vec3 n = normalize(vec3(-grad2 * 1.05, 1.)), L = normalize(vec3(-.45, .75, .50));
        float dif = max(dot(n, L), 0.), spec = pow(max(dot(n, normalize(L + vec3(0., -.35, 1.))), 0.), 40.);
        float fog = exp(-dist * .34) * smoothstep(.004, .06, below), lively = smoothstep(.0, .30, length(grad2));
        vec3 deep = mix(vec3(.020, .016, .12), vec3(.11, .035, .085), uWarm), lit = mix(vec3(.13, .13, .62), vec3(.70, .28, .28), uWarm), hot = mix(vec3(.75, .80, 1.7), vec3(1.6, 1.05, .60), uWarm);
        vec3 s = deep * (.5 + dif) + lit * pow(dif, 3.) * (.10 + .55 * lively) + hot * spec * lively * .75;
        s += hot * crest2 * (.20 + .80 * dif) * .65;
        s += lit * weave(p - grad2 * .09, px) * .30;
        s += lit * max(h2, 0.) * .10;
        col = mix(col, s, fog * (pl == 0 ? 1. : .55));
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 2. the furnace: a glowing sea at three depths; its colour is its temperature (given from outside) */
  const SEA = `uniform vec3 uHot, uDeep; uniform float uK, uFlow;
    void main(){
      vec3 rd = ray(); vec3 col = uDeep * .28;
      for (int i = 0; i < 3; i++) {
        float z = 1.15 + float(i) * 1.55; vec3 p = (rd * z + uCam * .55) * (.30 + float(i) * .015) + vec3(float(i) * .37, float(i) * .71, uFlow * (.55 + .2 * float(i)));
        vec3 w = vec3(texture(uN, p * .9 + uS * .012).r, texture(uN, p * .9 + .37 - uS * .010).r, texture(uN, p * .9 + .71).r) - .5;
        float n = fbm(p * 1.35 + w * 1.1), f = ridge(p * 1.05 + w * .8 + n * .35), cell = fbm(p * 3.3 - w);
        float body = smoothstep(.34, .70, n), fil = pow(f, 6.), k = i == 0 ? .55 : i == 1 ? .75 : 1.;
        col += mix(uDeep, uHot, body) * (body * body * .34 + fil * 1.05 * smoothstep(.45, .62, cell)) * .34 * k;
      }
      /* light bumping from particle to particle: short bright dashes */
      vec2 c = mid() * 9.; vec2 g = floor(c); float h = fract(sin(dot(g, vec2(41.3, 289.1))) * 43758.5), ph = fract(uS * (.5 + h) + h * 7.);
      vec2 q = fract(c) - .5; float a = h * 63.; vec2 d = vec2(cos(a), sin(a)); float al = dot(q, d) - (ph - .5) * .7, ac = dot(q, vec2(-d.y, d.x));
      col += uHot * exp(-al * al * 60. - ac * ac * 900.) * sin(3.14159 * ph) * step(.45, h) * .75;
      col *= 1. - .22 * smoothstep(.2, .9, length(mid()));
      o = vec4(col * uK, 1.);
    }`;

  /* 3. light breaks free: we stand inside the glowing wall of the first light; the last fog thins before it */
  const CMB = `uniform float uFog, uRed, uK;
    /* smooth round patches: noise computed, not read, so that it stays soft when we look closely */
    vec3 hg(vec3 p){ p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return fract(sin(p) * 43758.5453) * 2. - 1.; }
    float gd(vec3 i, vec3 f, vec3 c){ return dot(hg(i + c), f - c); }
    float vn(vec3 p){ vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
      return 1.55 * mix(mix(mix(gd(i, f, vec3(0)), gd(i, f, vec3(1, 0, 0)), u.x), mix(gd(i, f, vec3(0, 1, 0)), gd(i, f, vec3(1, 1, 0)), u.x), u.y),
                 mix(mix(gd(i, f, vec3(0, 0, 1)), gd(i, f, vec3(1, 0, 1)), u.x), mix(gd(i, f, vec3(0, 1, 1)), gd(i, f, vec3(1, 1, 1)), u.x), u.y), u.z); }
    /* the glowing sphere all round us: structure at several sizes, most of it about one degree across */
    vec3 wall(vec3 q){
      const mat3 M = mat3(.00, .80, .60, -.80, .36, -.48, -.60, -.48, .64);      /* turned each time, so no grid shows */
      vec3 p = M * q; float m = vn(p * 4.5 + 1.7) * .26; p = M * p; m += vn(p * 11. + 5.1) * .34; p = M * p; m += vn(p * 27. + 2.9) * .50; p = M * p; m += vn(p * 55. + 8.3) * .16; p = M * p; m += vn(p * 110. + 4.4) * .05;
      float x = clamp(.5 + m * .68, 0., 1.);
      vec3 orange = mix(mix(vec3(.46, .085, .010), vec3(.90, .29, .035), smoothstep(.0, .5, x)), vec3(1.28, .66, .22), smoothstep(.5, 1., x));
      vec3 red = mix(mix(vec3(.075, .005, .004), vec3(.27, .022, .008), smoothstep(.0, .5, x)), vec3(.58, .085, .020), smoothstep(.5, 1., x));
      return mix(orange, red, uRed);
    }
    void main(){
      vec3 rd = ray(), ro = uCam;
      /* we are inside the sphere and not quite at its middle: patches nearer to us look larger and are seen aslant */
      vec3 eye = -.55 * normalize(uZ); float be = dot(eye, rd), te = -be + sqrt(be * be - dot(eye, eye) + 1.); vec3 q = eye + rd * te; float aslant = dot(q, rd);
      vec2 c = mid(); float r = length(c), an = atan(c.y, c.x);
      vec3 col = wall(q) * (.45 + .55 * aslant * aslant) * (1.02 - .42 * smoothstep(.15, 1., r)) * (.92 - .14 * uRed);
      /* straight rays of light, free at last */
      for (int i = 0; i < 2; i++) {
        float n = 23. + 18. * float(i), a = (an / 6.2832 + .5) * n, id = floor(a), h = h11(id + float(i) * 91.), x = fract(uS * (.16 + .2 * h) + h * 5.);
        float across = (fract(a) - .5 - (h - .5) * .5) * r * 6.2832 / n, along = r - x * 1.15;
        col += vec3(1.5, 1.05, .65) * exp(-across * across * 120000.) * smoothstep(.075, .0, abs(along)) * step(.80, h) * (1. - uFog) * smoothstep(.03, .2, r) * .22;
      }
      /* the fog: soft billows behind billows, brighter the deeper we look; the nearest ones are the blurriest and clear first */
      if (uFog > .002) {
        float gone = 1. - uFog;
        vec3 pool = normalize(uY * .5 - uX * .3 - uZ);
        vec2 in_ = mid() - vec2(-.04, .06); float rr = dot(in_, in_), pl = exp(-rr * 22.), wide_ = exp(-rr * 5.);
        col = mix(col, vec3(.13, .022, .002) + vec3(.55, .20, .025) * wide_ + vec3(.75, .48, .18) * pl, smoothstep(.20, .90, uFog));
        for (int i = 3; i >= 0; i--) {
          float fi = float(i), near = 1. - fi / 3., sc = 4.6 - near * 2.3;
          vec3 p = rd * sc + vec3(fi * 3.7, fi * 7.1, fi * 1.3) + vec3(uS * .050, uS * .016, -uS * .030) * (.6 + near) + uZ * gone * (.3 + .5 * near);
          float detail = .34 - .26 * near;
          float n = vn(p) + detail * vn(p * 2.3 + 11.);
          float n2 = vn(p + pool * .45 + vec3(0., .25, 0.)) + detail * vn(p * 2.3 + 11.);
          float thin = clamp(gone * 2.2 - (1. - near) * .7, 0., 1.);
          float d = smoothstep(-.08 - .14 * near, .42 + .12 * near, n - thin * .6) * (1. - thin * thin);
          float lit = smoothstep(-.28, .34, n - n2);
          vec3 shade = mix(vec3(.20, .038, .004), vec3(.030, .004, .001), near), shine = mix(vec3(.62, .22, .030), vec3(.36, .090, .010), near);
          vec3 e = mix(shade, shine, lit) * (.65 + .75 * wide_) + vec3(.60, .36, .12) * wide_ * lit * (1. - .55 * near);
          col = mix(col, e, d * (.88 - .18 * near));
        }
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 4. the dark ages: dim cold wisps of gas, soft and clumpy, slowly drawing together */
  const DARK = `uniform float uG, uK;
    void main(){
      vec3 rd = ray(); vec3 col = vec3(.0012, .0010, .0055) + vec3(.004, .002, .015) * smoothstep(-.6, .7, dot(rd, normalize(vec3(.3, .5, -.8))));
      col += sky(rd, 90., .985) * .08;
      for (int i = 0; i < 4; i++) {
        float z = .9 + float(i) * 1.05; vec3 p = (rd * z + uCam * 2.2) * .27 + vec3(float(i) * .53, float(i) * .29, float(i) * .83);
        vec3 w = vec3(texture(uN, p * .42 + uS * .004).r, texture(uN, p * .42 + .37).r, texture(uN, p * .42 + .71 - uS * .003).r) - .5;
        vec3 q = p + w * .95;
        float a = texture(uN, q * .62).r - .5, b = texture(uN, q * .62 + vec3(.5, .21, .77)).r - .5;
        float width = mix(.135, .060, uG);
        float thread = exp(-(a * a + b * b * .30) / (width * width)), clump = smoothstep(.38, .70, texture(uN, q * 1.25 + .2).r), knot = exp(-(a * a + b * b) / (width * width * .50));
        float cloud = smoothstep(.44, .76, texture(uN, q * .48 + .63).r);
        float k = i == 0 ? .50 : i == 1 ? 1. : i == 2 ? .80 : .60;
        vec3 tint = mix(vec3(.022, .045, .17), vec3(.085, .060, .23), smoothstep(.35, .65, texture(uN, q * .4).b));
        col += (tint * (thread * (.10 + 1.25 * clump * clump) * (.45 + .75 * uG) + cloud * .07 * (1. - .7 * uG)) + vec3(.22, .30, .70) * knot * clump * clump * uG * .60) * k;
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 5. the first stars: gas with stars inside it; each star clears a bubble whose edge glows; one of them bursts */
  const STARS = `uniform vec4 uSt[5]; uniform float uSB[5]; uniform float uK;
    float gas(vec3 p, out float rim, out vec3 lit){
      vec3 w = vec3(texture(uN, p * .16 + uS * .002).r, texture(uN, p * .16 + .37).r, texture(uN, p * .16 + .71).r) - .5; vec3 q = p + w * 1.7;
      float a = texture(uN, q * .21).r - .5, b = texture(uN, q * .21 + vec3(.5, .2, .8)).r - .5;
      float n = fbm(q * .46), f = ridge(q * .55 + n * .4);
      float d = exp(-(a * a + b * b * .5) * 55.) * (.15 + 2.4 * f * f * f) + smoothstep(.56, .80, n) * (.3 + 1.2 * f * f);
      d *= smoothstep(4.4, 2.6, length(p * vec3(.8, 1., .9))) * exp(-p.z * p.z * .20);
      rim = 0.; lit = vec3(0.); float whole = d, shell = 0.;
      for (int i = 0; i < 5; i++) {
        if (uSB[i] <= 0.) continue; vec3 e = p - uSt[i].xyz; float r = length(e), R = uSt[i].w;
        if (R > .01) { float rr = r + (texture(uN, p * .55 + float(i) * .2).r - .5) * .55 + (texture(uN, p * 1.9 + float(i) * .4).b - .5) * .16; d *= .02 + .98 * smoothstep(R * .84, R * 1.02, rr); shell += exp(-pow((rr - R * 1.02) / .065, 2.)); }
        float g = uSB[i] / (.14 + r * r * 2.2); lit += mix(vec3(.28, .55, 1.6), vec3(.62, .30, 1.1), smoothstep(.3, 1.7, r)) * g;
      }
      rim = shell * (whole + .06);
      return d;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(0.); float tr = 1.; vec3 seen[5]; float tS[5];
      for (int i = 0; i < 5; i++) { tS[i] = dot(uSt[i].xyz - ro, rd); seen[i] = vec3(1.); }
      float b = dot(ro, rd), h = b * b - dot(ro, ro) + 21.;
      if (h > 0.) {
        h = sqrt(h); float t0 = max(.25, -b - h), t1 = -b + h, dt = (t1 - t0) / float(uSteps), t = t0 + dt * (.2 + .6 * dith(gl_FragCoord.xy));
        for (int i = 0; i < uSteps; i++) {
          vec3 p = ro + rd * t; float rim; vec3 lit; float d = gas(p, rim, lit);
          float near = smoothstep(.25, 1.8, t); d *= near;
          float a = 1. - exp(-d * dt * 1.7);
          vec3 e = lit * (.015 + .34 * d * d) + vec3(.006, .004, .022) * (.4 + d);
          col += tr * a * e * 1.25;
          col += tr * rim * near * dt * vec3(1.05, .26, .46) * 1.9 * min(dot(lit, vec3(.4)) + .2, 1.);
          for (int j = 0; j < 5; j++) if (t < tS[j]) seen[j] = vec3(tr);
          tr *= 1. - a * .9; if (tr < .02) break; t += dt;
        }
      }
      col += (vec3(.003, .002, .012) + sky(rd, 75., .975) * .10) * tr;
      for (int i = 0; i < 5; i++) {
        if (uSB[i] <= 0. || tS[i] <= 0.) continue; vec3 q = rd - normalize(uSt[i].xyz - ro); float dist = length(uSt[i].xyz - ro), a = length(q) * dist;
        float boil = texture(uN, normalize(q + 1e-5) * .7 + vec3(uS * .03, float(i) * .3, 0.)).r, fine = texture(uN, q * dist * 3.5 + vec3(0., 0., uS * .12 + float(i))).b;
        float R = .085, core = smoothstep(R, R * .72, a), limb = sqrt(max(1. - a * a / (R * R), 0.));
        vec3 c = vec3(1.4, 1.75, 2.8) * core * (.55 + .7 * limb) * (.75 + .6 * fine);
        c += vec3(.45, .72, 1.9) * (exp(-max(a - R, 0.) * 13.) * .85 + exp(-a * 3.4) * .22) * (.45 + 1.15 * boil) * (1. - core);
        col += c * min(uSB[i], 1.3) * (.3 + .7 * seen[i].x);
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 7. a cluster: the hot gas between the galaxies, far galaxies, and the thin arcs into which the mass bends them */
  const CLUSTER = `uniform float uK, uArc;
    void main(){
      vec3 rd = ray(), ro = uCam; float tm = -dot(ro, rd); vec3 q = ro + rd * max(tm, 0.); float b = length(q);
      vec3 col = vec3(.0026, .0028, .0085) + sky(rd, 80., .972) * .35;
      /* far smudges behind the city */
      vec3 sp = rd * 16. + 3.; vec3 g = floor(sp); float h = h31(g); if (h > .80) { vec3 f = fract(sp) - .5 - (vec3(h31(g + 1.), h31(g + 2.), h31(g + 3.)) - .5) * .5; vec3 ax = normalize(vec3(h31(g + 4.), h31(g + 5.), h31(g + 6.)) - .5); f += ax * dot(f, ax) * 1.6;
        col += mix(vec3(.55, .62, 1.), vec3(1., .62, .36), h31(g + 7.)) * exp(-dot(f, f) * 90.) * .16; }
      float glow = pow(1. + b * b / .34, -1.35), n = fbm(q * .55 + vec3(0., uS * .004, 0.)), n2 = ridge(q * .9 + n);
      col += mix(vec3(.16, .040, .20), vec3(.07, .07, .25), smoothstep(.1, 1.4, b)) * glow * (.35 + 1.3 * n * n + .7 * n2 * n2 * n2) * .85;
      /* arcs: stretched pictures of galaxies far behind, all centred on the heart of the cluster */
      if (tm > 0. && uArc > 0.) {
        vec3 right = normalize(uX), up = normalize(uY); float an = atan(dot(q, up), dot(q, right));
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float R = i == 0 ? .52 : i == 1 ? .66 : i == 2 ? .91 : i == 3 ? 1.22 : i == 4 ? .78 : 1.04;
          float a0 = i == 0 ? .5 : i == 1 ? 3.5 : i == 2 ? 5.6 : i == 3 ? 2.2 : i == 4 ? 1.5 : 4.3;
          float len = i == 0 ? .58 : i == 1 ? .40 : i == 2 ? .46 : i == 3 ? .22 : i == 4 ? .20 : .30;
          float da = atan(sin(an - a0), cos(an - a0)), w = 1. - smoothstep(len * .25, len, abs(da));
          if (w <= 0.) continue;
          float x = (b - R - .05 * da * da - .03 * da * (h11(fi * 4.1) - .5)) / (.0030 + .0052 * w);
          float n = texture(uN, vec3(da * 4.5 + fi * 1.7, fi * .31, .4)).b, knot = .12 + 2.6 * pow(smoothstep(.30, .78, n), 2.);
          vec3 tint = i == 2 ? vec3(1.3, .62, .36) : mix(vec3(.45, .70, 1.5), vec3(.90, .96, 1.3), h11(fi));
          col += tint * exp(-x * x) * w * (knot * .55 + .30) * uArc * (i == 3 || i == 4 ? .85 : 1.25);
        }
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 8-9. one galaxy, seen from any side: a disc in five thin sheets (stars above and below, dust in the middle), a bulge,
     and, when uMerge is 1, the smooth giant that our galaxy and Andromeda will have become */
  const GALAXY = `uniform float uK, uMerge, uRed;
    const float BAR = -.45;
    float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    /* computed noise: it never repeats, so no pattern shows across the disc */
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1., 0.)), f.x), mix(hash2(i + vec2(0., 1.)), hash2(i + vec2(1., 1.)), f.x), f.y); }
    float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(17., 59.); float z = i.z;
      return mix(vn(i.xy + z * o + f.xy), vn(i.xy + (z + 1.) * o + f.xy), f.z); }
    /* a barred spiral: two main arms from the ends of the bar, two weaker between them, all wound tightly */
    void disc(vec3 p, float layer, out vec3 e, out float a){
      e = vec3(0.); a = 0.; float R = length(p.xz); if (R > 1.45) return;
      float az = atan(p.z, p.x) + uS * .003;
      vec2 sp = vec2(cos(az), sin(az)) * R;
      vec3 q = vec3(sp * .55, layer * .11);
      float w1 = texture(uN, q * .8).r - .5, w2 = texture(uN, q * 2.1 + .4).r - .5;
      vec2 wp = sp + vec2(w1, w2) * .055;
      float lr = log(R + .04), ph = 2. * (az - BAR) + 8.4 * (lr - log(.34)) + w1 * 1.3 + w2 * .7;
      float c2 = .5 + .5 * cos(ph), c4 = .5 + .5 * cos(2. * ph + .4 + w2 * 3.);
      float from = smoothstep(.22, .40, R), edge = smoothstep(1.32, .62, R + w1 * .45);
      float arm = (pow(c2, 3.5) + .34 * pow(c4, 3.) * smoothstep(.38, .6, R)) * from;
      /* the bar */
      vec2 bp = mat2(cos(BAR), -sin(BAR), sin(BAR), cos(BAR)) * sp; float br = length(bp / vec2(.28, .11)), bar = exp(-br * br);
      float fine = vn(wp * 34. + layer * 7.) * .55 + vn(mat2(.8, -.6, .6, .8) * wp * 79.) * .45;
      /* dust: a thin lane on the inner edge of each arm, feathers branching off it, and two lanes along the bar */
      vec3 sc = vec3(cos(ph) * 2.3, sin(ph) * 2.3, lr * 17. + az * 1.3);
      float wob = vn3(sc * 1.7) - .5, lane = atan(sin(ph + 1.05 + wob * 1.5), cos(ph + 1.05 + wob * 1.5));
      float thin = exp(-lane * lane * 5.5);
      float th1 = 1. - abs(vn3(vec3(cos(az) * 9., sin(az) * 9., lr * 9. - az * 2.) + wob * 2.) * 2. - 1.), th2 = 1. - abs(vn(wp * 46.) * 2. - 1.);
      float feather = pow(th1, 7.) * smoothstep(.1, 1., c2 + .25) * .75 + pow(th2, 8.) * arm * .5;
      float broken = smoothstep(.22, .72, vn(wp * 8.5 + 3.));
      float dark = clamp((thin * (.45 + .9 * th2 * th2) + feather) * broken * from * smoothstep(1.15, .7, R), 0., 1.);
      vec3 warm = vec3(1.0, .72, .42), pale = vec3(.55, .60, .78);
      if (abs(layer) > .5) {       /* the old stars, a smooth light above and below the dust */
        e = mix(warm, pale * .8, smoothstep(.15, .9, R)) * (exp(-R * 2.7) * (.24 + .10 * arm)) * edge * (1. - .68 * dark);
      } else if (layer == 0.) {    /* young light in the arms, nurseries, dust */
        e = mix(vec3(.66, .66, .78), vec3(.33, .52, 1.05), smoothstep(.3, .9, R)) * arm * exp(-R * 1.15) * (.62 + .76 * fine) * edge * .80;
        e += warm * exp(-R * 3.0) * (.16 + .16 * arm) * edge;
        vec2 hg = wp * 52., hi = floor(hg); float h = hash2(hi + 5.3);
        if (h > .76) { vec2 d = fract(hg) - .5 - (vec2(hash2(hi + 1.7), hash2(hi + 9.1)) - .5) * .5; float on = smoothstep(.30, .75, max(c2 * c2, c4 * c4 * c4 * .85) * from) * smoothstep(.45, .7, vn(wp * 9.)) * edge;
          e += vec3(2.1, .34, .66) * exp(-dot(d, d) * 14.) * (.35 + (h - .76) * 5.) * on; }
        e *= 1. - .80 * dark; a = dark * .80;
      } else {                     /* the thin sheet of the youngest stars */
        vec2 hg = wp * 68., hi = floor(hg); float h = hash2(hi + 2.1);
        if (h > .80) { vec2 d = fract(hg) - .5 - (vec2(hash2(hi + 4.), hash2(hi + 8.)) - .5) * .6; e = vec3(.55, .75, 1.6) * exp(-dot(d, d) * 26.) * (h - .80) * 9. * pow(c2, 3.) * from * edge * (1. - .7 * dark); }
      }
      /* fine grain of single stars, clearer as we come close */
      vec2 g = sp * 150. + layer * 37.; vec2 id = floor(g); float h = hash2(id); if (h > .88) { vec2 f = fract(g) - .5 - (vec2(hash2(id + 3.1), hash2(id + 7.7)) - .5) * .6;
        float near = smoothstep(2.8, .6, length(uCam - p)); e += mix(vec3(1.2, .88, .60), vec3(.72, .84, 1.35), step(.95, h)) * exp(-dot(f, f) * 46.) * (h - .88) * 5.5 * edge * (.25 + arm + bar) * near * (1. - .7 * dark); }
      e *= 1. - uMerge; a *= 1. - uMerge;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(.0022, .0026, .0075) + sky(rd, 85., .968) * .42;
      vec3 sp = rd * 13. + 7.; vec3 gid = floor(sp); float hh = h31(gid); if (hh > .84) { vec3 f = fract(sp) - .5 - (vec3(h31(gid + 1.), h31(gid + 2.), h31(gid + 3.)) - .5) * .5; vec3 ax = normalize(vec3(h31(gid + 4.), h31(gid + 5.), h31(gid + 6.)) - .5); f += ax * dot(f, ax) * 1.8;
        col += mix(vec3(.55, .62, 1.), vec3(1., .66, .40), h31(gid + 7.)) * exp(-dot(f, f) * 110.) * .14 * (1. - uMerge); }
      float tMid = abs(rd.y) > 1e-4 ? -ro.y / rd.y : -1.;
      /* bulge and halo: light added up along the whole look, partly in front of the dust, partly behind */
      vec3 s = vec3(1., 1.75, 1.), o2 = ro * s, d2 = rd * s; float dl = length(d2); d2 /= dl; float tc = -dot(o2, d2), b2 = dot(o2 + d2 * tc, o2 + d2 * tc), ahead = smoothstep(-.25, .25, tc);
      vec3 bulge = (vec3(1.55, 1.04, .60) * exp(-b2 / .0036) * .55 + vec3(1.0, .62, .30) * exp(-sqrt(b2) * 10.) * .30) * ahead;
      /* the bar: a long soft egg of old stars lying in the plane of the disc, seen through its whole depth */
      float ba = BAR - uS * .003; vec3 bx = vec3(cos(ba), 0., sin(ba)), bz = vec3(-sin(ba), 0., cos(ba));
      vec3 bo = vec3(dot(ro, bx) / .34, ro.y / .060, dot(ro, bz) / .078), bd = vec3(dot(rd, bx) / .34, rd.y / .060, dot(rd, bz) / .078);
      float bl = length(bd); bd /= bl; float bt = -dot(bo, bd); vec3 bc = bo + bd * bt;
      bulge += vec3(1.12, .74, .38) * exp(-dot(bc, bc) * .85) * min(15. / bl, 1.6) * .50 * step(0., bt) * (1. - uMerge);
      vec3 e; float a; vec3 disc_ = vec3(0.); float trans = 1., dust = 0.;
      if (abs(rd.y) > .006) {
        float sg = rd.y > 0. ? 1. : -1.;           /* from the far sheet to the near one */
        for (int i = 4; i >= 0; i--) {
          float layer = (i == 4 ? 1. : i == 3 ? .25 : i == 2 ? 0. : i == 1 ? -.25 : -1.), y = layer * sg * (abs(layer) > .5 ? .030 : .022);
          float t = (y - ro.y) / rd.y; if (t <= 0.) continue; disc(ro + rd * t, abs(layer) > .5 ? layer * sg : abs(layer) > .1 ? .25 : 0., e, a);
          float slant = clamp(.20 / abs(rd.y), .5, 1.7);
          disc_ = disc_ * (1. - a) + e * slant + vec3(.022, .010, .005) * a; trans *= 1. - a; dust = max(dust, a);
        }
      }
      col = col * trans + disc_ + bulge * (1. - dust * .62);
      if (uMerge > .001) {
        vec3 se = vec3(1.12, 1.45, 1.), o3 = ro * se, d3 = normalize(rd * se); float t3 = -dot(o3, d3); vec3 p = o3 + d3 * max(t3, 0.); float r = length(p);
        float n = fbm(p * 1.6), shell = 0.; for (int i = 0; i < 4; i++) { float rs = .34 + .19 * float(i); float x = r - rs - (n - .5) * .16; shell += (x > 0. ? exp(-x * x * 6000.) : exp(x * 26.) * .45) * smoothstep(.55, .95, abs(dot(normalize(p + 1e-4), normalize(vec3(1., .5 * float(i) - .7, .9 - .6 * float(i)))))) * smoothstep(.35, .65, fbm(p * 2.7 + float(i))) * (1. - .17 * float(i)); }
        vec3 ell = vec3(1.45, .90, .50) * (exp(-r * r / .006) * 1.0 + exp(-r * 6.2) * .85 + exp(-r * 2.9) * .10) + vec3(1.0, .68, .40) * shell * .085;
        float lane = smoothstep(.50, .70, fbm(vec3(p.x * 2.4, p.y * 9., p.z * 2.4))) * exp(-r * r * 6.) * exp(-pow(p.y / .05, 2.));
        vec3 sq = p * 60.; vec3 id = floor(sq); float h = h31(id); float spk = h > .93 ? smoothstep(.3, .0, length(fract(sq) - .5)) * (h - .93) * 14. : 0.;
        col += (ell * (1. - lane * .75) + vec3(1.2, .85, .6) * spk * exp(-r * 4.)) * uMerge * step(0., t3);
      }
      col = mix(col, col * vec3(1.05, .62, .46), uRed);
      o = vec4(col * uK, 1.);
    }`;

  /* 10. a red dwarf close up: churning grains, dark spots, loops and flares; a dark world beside us; other dwarfs far off */
  const DWARF = `uniform sampler3D uC; uniform float uDim, uFlare, uOut, uK; uniform vec4 uRock; uniform vec3 uAct[3];
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(.0022, .0014, .0034) + sky(rd, 95., .982) * .16 * (1. - .7 * uOut);
      /* other red dwarfs, far away, going out one after another */
      for (int i = 0; i < 14; i++) {
        float fi = float(i); vec2 at = vec2(h11(fi * 3.7) - .5, h11(fi * 8.3) - .5) * vec2(uAsp * 1.05, .72) + vec2(0., .04); if (length(at) < .24) at *= .26 / max(length(at), .01);
        float on = 1. - smoothstep(.0, .06, uOut - h11(fi * 1.9) * .92); vec2 q = mid() - at; float r = length(q);
        float m = .18 + 1.3 * pow(h11(fi * 5.1), 3.); col += vec3(1.5, .36, .12) * (exp(-r * r * 200000. / (.4 + m)) * 1.5 + exp(-r * 130.) * .10) * on * m;
      }
      float b = dot(ro, rd), c = dot(ro, ro) - 1., h = b * b - c, miss = sqrt(max(dot(ro, ro) - b * b, 0.));
      vec3 heat = mix(vec3(.36, .10, .045), vec3(1., 1., 1.), uDim); vec3 F = uAct[0];
      if (h > 0.) {
        float t = -b - sqrt(h); vec3 n = ro + rd * t; float mu = max(dot(n, -rd), 0.);
        float sp = uS * .002; vec3 nr = vec3(n.x * cos(sp) - n.z * sin(sp), n.y, n.x * sin(sp) + n.z * cos(sp));
        vec3 w = vec3(texture(uN, nr * 1.9 + uS * .006).r, texture(uN, nr * 1.9 + .4).r, texture(uN, nr * 1.9 + .8 - uS * .005).r) - .5;
        /* fine granulation: small bright cells with dark lanes */
        float g1 = texture(uC, nr * 2.9 + w * .20 + vec3(0., uS * .006, 0.)).g, g2 = texture(uC, nr * 6.3 - w * .12 + vec3(uS * .011, 0., .3)).g;
        float soft = fbm(nr * 1.3 + w * .5);
        float gran = .70 + .30 * smoothstep(.02, .34, g1) + .22 * smoothstep(.02, .36, g2) - .22 + (soft - .5) * .45;
        vec3 base = vec3(.70, .122, .019) * gran * gran * 1.08 + vec3(.55, .18, .028) * pow(clamp(gran - .66, 0., 1.), 1.5);
        /* a few large spot groups: dark middles, lighter rims, bright ground round them */
        vec3 jag = (vec3(texture(uN, n * 3.6).r, texture(uN, n * 3.6 + .37).r, texture(uN, n * 3.6 + .71).r) - .5) * .17;
        float umbra = 0., pen = 0., fac = 0.;
        for (int i = 0; i < 3; i++) {
          vec3 A = uAct[i], T1 = normalize(cross(A, vec3(.1, 1., .2))), T2 = cross(A, T1);
          float big = i == 0 ? 1. : i == 1 ? 1.15 : .8;
          for (int j = 0; j < 3; j++) {
            vec3 ce = normalize(A + big * (j == 0 ? -T1 * .10 : j == 1 ? T1 * .13 + T2 * .04 : T2 * -.12 + T1 * .02));
            float d = length(n + jag - ce) / (big * (j == 0 ? .150 : j == 1 ? .105 : .060));
            umbra = max(umbra, smoothstep(.62, .42, d)); pen = max(pen, smoothstep(1.25, 1.0, d));
          }
          float da = length(n + jag * 2. - A) / big; fac = max(fac, exp(-da * da * 10.));
        }
        float spoke = texture(uN, n * 9. + jag * 3.).b;
        base *= 1. + fac * smoothstep(.45, .75, spoke) * .9;
        base = mix(base, vec3(.36, .058, .008) * (.45 + 1.3 * spoke), pen);
        base = mix(base, vec3(.030, .004, .001), umbra);
        base += vec3(.9, .34, .06) * smoothstep(.18, .0, abs(pen - .35)) * .0;
        float limb = .07 + .93 * pow(mu, 1.35);
        col = base * mix(vec3(.75, .45, .35), vec3(1.), mu) * limb * heat * (.25 + .95 * uDim);
        /* the flare lights the ground about it */
        float df = length(n - F);
        col += uFlare * (vec3(3.0, 1.9, .9) * exp(-df * df * 420.) + vec3(1.3, .55, .16) * exp(-df * df * 22.) * (.5 + gran) + vec3(.35, .10, .02) * exp(-df * 2.2));
      } else {
        vec3 q = ro - rd * b; float an = fbm(normalize(q) * 1.7 + vec3(0., 0., miss * .6 - uS * .025)), fine = texture(uN, normalize(q) * 7.).b, x = miss - 1.;
        col += vec3(.72, .095, .016) * (exp(-x * 38.) * (.3 + 1.2 * fine) * .8 + exp(-x * 9.) * (.10 + .50 * an) + exp(-x * 2.6) * .12 * an * an) * uDim * (1. + .7 * uFlare);
      }
      if (uFlare > .01) { float t = max(dot(F * 1.02 - ro, rd), 0.); float d = length(ro + rd * t - F * 1.02); col += vec3(2.2, 1.15, .45) * (exp(-d * d * 900.) * 1.6 + exp(-d * 13.) * .28 + exp(-d * 3.5) * .05) * uFlare; }
      /* a dark world nearer to us, lit only by its ember of a sun */
      if (uRock.w > 0.) {
        vec3 oc = ro - uRock.xyz; float bb = dot(oc, rd), hh = bb * bb - dot(oc, oc) + uRock.w * uRock.w;
        if (hh > 0. && -bb > 0.) {
          float t = -bb - sqrt(hh); vec3 n = normalize(ro + rd * t - uRock.xyz); vec3 L = normalize(-uRock.xyz);
          vec3 m = n * 1.4; float a0 = fbm(m), a1 = fbm(m + L * .05), c0 = texture(uC, m * .9).r, c1 = texture(uC, (m + L * .05) * .9).r;
          float relief = clamp(1. + (a0 - a1) * 9. + (c1 - c0) * 3.5, .2, 2.2); float dif = smoothstep(-.12, .5, dot(n, L));
          vec3 rock = mix(vec3(.10, .060, .050), vec3(.30, .14, .085), a0) * (.45 + 1.1 * texture(uN, m * 3.3).b);
          col = rock * vec3(3.4, 1.15, .55) * dif * relief * (.2 + .8 * uDim + 1.2 * uFlare) + vec3(.004, .0024, .004) * (.3 + 1.6 * a0 * relief) + vec3(1.0, .20, .04) * pow(1. - max(dot(n, -rd), 0.), 3.5) * smoothstep(-.4, .3, dot(n, L)) * (.35 + .9 * uDim + uFlare);
        }
      }
      o = vec4(col * uK, 1.);
    }`;

  /* 11. a lone black hole: the last light of the sky is bent round it into a thin ring; it shrinks, warms, and ends in a flash */
  const HOLE = `uniform float uR, uHeat, uFlash, uBoom, uK;
    vec3 beyond(vec3 d){
      vec3 c = vec3(.0030, .0028, .0060) + sky(d, 60., .955) * .55;
      vec3 n = normalize(vec3(.18, .93, .31)); float y = dot(d, n), a = fbm(d * 2.2), f = fbm(d * 6.5 + a);
      c += mix(vec3(.20, .040, .022), vec3(.34, .12, .045), f) * exp(-pow((y + (a - .5) * .28) / .10, 2.)) * smoothstep(.34, .72, a * .55 + f * .45) * .85;
      c += vec3(.030, .016, .055) * smoothstep(.45, .75, fbm(d * 1.4 + 3.));
      return c;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; float tc = -dot(ro, rd); vec3 q = ro + rd * tc; float b = length(q), x = b / max(uR, 1e-4);
      vec3 col = vec3(0.);
      if (tc <= 0. || uR < .002) col = beyond(rd);
      else {
        vec3 toC = -q / max(b, 1e-5);
        float al = min(2. * uR / b + .9 * max(0., -log(max(x - 2.55, 1e-3)) * .35) * step(x, 4.6), 6.);
        vec3 d = normalize(rd * cos(al) + toC * sin(al));
        if (x > 2.6) col = beyond(d) * (1. + .9 * exp(-pow((x - 3.3) / .9, 2.)));
        /* the ring of light that went round the hole before it reached us */
        vec3 right = normalize(uX), up = normalize(uY); float an = atan(dot(q, up), dot(q, right));
        float turn = .55 + .45 * cos(an - 2.4) + .5 * (texture(uN, vec3(cos(an), sin(an), uS * .025) * .7).r - .5);
        col += mix(vec3(1.0, .42, .16), vec3(1.0, .90, .82), uHeat) * exp(-pow((x - 2.66) / (.055 + .03 * uHeat), 2.)) * turn * (.75 + 1.1 * uHeat);
        col += vec3(.55, .20, .10) * exp(-pow((x - 3.05) / .025, 2.)) * turn * .5;
        /* Hawking's warmth, drawn far brighter than it would be */
        float out_ = smoothstep(2.55, 2.75, x), n = fbm(vec3(cos(an), sin(an), x * .35 - uS * .12) * 1.4);
        vec3 warm = mix(mix(vec3(.55, .075, .030), vec3(1.2, .55, .18), smoothstep(.0, .5, uHeat)), vec3(.70, .85, 1.5), smoothstep(.5, 1., uHeat));
        col += warm * out_ * (exp(-(x - 2.6) * 1.7) * (.10 + 1.0 * uHeat) + exp(-(x - 2.6) * .45) * .05 * uHeat) * (.35 + 1.5 * n);
        col += warm * exp(-pow((x - 2.5) / .09, 2.)) * .16;
      }
      vec2 c = mid(); float r = length(c);
      if (uFlash > 0.) col += vec3(.85, .92, 1.25) * uFlash * (exp(-r * r * 2600.) * 7. + exp(-r * 26.) * 1.1 + exp(-r * 6.) * .16);
      if (uBoom > 0.) { float rw = uBoom * .55, n = texture(uN, vec3(normalize(c + 1e-5) * .8, uBoom * .2)).r; col += mix(vec3(.55, .70, 1.4), vec3(1.2, .55, .30), uBoom) * exp(-pow((r - rw * (.93 + .14 * n)) / (.005 + .028 * uBoom), 2.)) * (1. - uBoom) * (1. - uBoom) * 1.4; }
      /* the last dust, near us */
      for (int i = 0; i < 2; i++) { vec2 g = (c + vec2(uS * (.004 + .006 * float(i)), uS * .002)) * (7. + 6. * float(i)); vec2 id = floor(g); float h = h31(vec3(id, float(i) + 4.)); if (h > .80) { vec2 f = fract(g) - .5 - (vec2(h31(vec3(id, 1.)), h31(vec3(id, 2.))) - .5) * .6; col += vec3(.45, .26, .24) * exp(-dot(f, f) * (i == 0 ? 90. : 180.)) * (i == 0 ? .10 : .07); } }
      o = vec4(col * uK, 1.);
    }`;

  /* 12. silence: a breath of indigo, a few lonely particles, one ray of light crossing, and at the end a warm point: now */
  const SILENCE = `uniform float uPhoton, uHome, uK;
    void main(){
      vec3 rd = ray(); vec2 c = mid(); float n = fbm(rd * 1.1 + uS * .002), n2 = fbm(rd * 3. + n);
      vec3 col = vec3(.0016, .0017, .0046) + vec3(.0045, .0030, .012) * smoothstep(.42, .75, n) * (.5 + n2);
      for (int i = 0; i < 3; i++) { float fi = float(i); vec2 g = (c + vec2(uS * .0025 * (fi + 1.), uT * .002 * fi)) * (5. + 4. * fi); vec2 id = floor(g); float h = h31(vec3(id, fi)); if (h > .86) { vec2 f = fract(g) - .5 - (vec2(h31(vec3(id, 5.)), h31(vec3(id, 6.))) - .5) * .6;
            col += mix(vec3(.30, .34, .60), vec3(.55, .30, .22), h31(vec3(id, 7.))) * exp(-dot(f, f) * (140. + 120. * fi)) * (.22 - .05 * fi) * (.7 + .3 * sin(uS * .7 + h * 40.)); } }
      /* the photon: a small bright head with a fading wake, on its way across */
      if (uPhoton > 0. && uPhoton < 1.) {
        vec2 a = vec2(-uAsp * .62, -.05), b = vec2(uAsp * .62, .17), head = mix(a, b, uPhoton), dir = normalize(b - a); vec2 q = c - head; float al = dot(q, dir), ac = dot(q, vec2(-dir.y, dir.x));
        float wave = sin(al * 420. - uS * 5.) * .0012 * smoothstep(.0, -.05, al) * smoothstep(-.3, -.05, al);
        col += vec3(1.2, .55, .32) * exp(-pow((ac - wave) / .0024, 2.)) * exp(al * 9.) * step(al, 0.) * .75 + vec3(1.6, 1.15, .85) * (exp(-dot(q, q) * 90000.) * 3. + exp(-length(q) * 70.) * .22);
      }
      if (uHome > 0.) {
        float r = length(c), br = 1. + .06 * sin(uS * 2.1);
        col += vec3(1.6, 1.08, .55) * uHome * (exp(-r * r * 9000. / (.2 + uHome)) * 3.6 + exp(-r * 30.) * .55 * br + exp(-r * 8.) * .08 + exp(-r * 2.6) * .009);
        col += vec3(1.1, .70, .38) * exp(-pow((r - .02 - fract(uS * .16) * .26) / .0022, 2.)) * (1. - fract(uS * .16)) * .25 * smoothstep(.5, 1., uHome);
      }
      o = vec4(col * uK, 1.);
    }`;

  /* the red dwarf's active places: spots and arcades stand here */
  const ACT = [[0.52, 0.36, 0.77], [-0.66, -0.20, 0.72], [-0.06, 0.70, 0.71]];

  /* draws one of the pictures above into its own target and lays it over the (empty) sky; the player treats it as its gas */
  class Stage {
    constructor(low) {
      this.on = true; this.low = low; this.steps = low ? 28 : 48; this.cur = null; this.rt = null; this.c = new T.Camera(); this.warm = []; this.lift = 0;
      const common = { uN: U(K.noiseBlock()), uCam: U(V3()), uX: U(V3()), uY: U(V3()), uZ: U(V3()), uT: U(0), uS: U(0), uAsp: U(1), uLift: U(0), uSteps: U(28) }, C = cellBlock();
      /* res: share of the full picture */
      const make = (body, u, res) => { const uni = Object.assign({}, common, u), m = mat({ depthTest: false, depthWrite: false, uniforms: uni, vertexShader: FULL, fragmentShader: NOISE + RAY + body }), s = new T.Scene(); s.add(full(m)); return { s, u: uni, res: low ? res : Math.min(1, res * 1.3) }; };
      this.kinds = {
        foam: make(FOAM, { uC: U(C), uK: U(1) }, 0.7),
        infl: make(INFL, { uZoom: U(0), uK: U(1), uWarm: U(0) }, 0.8),
        sea: make(SEA, { uHot: U(V3(1, 1, 1)), uDeep: U(V3()), uK: U(1), uFlow: U(0) }, 0.55),
        cmb: make(CMB, { uFog: U(1), uRed: U(0), uK: U(1) }, 1.0),
        dark: make(DARK, { uG: U(0), uK: U(1) }, 0.55),
        stars: make(STARS, { uSt: U([0, 1, 2, 3, 4].map(() => new T.Vector4())), uSB: U([0, 0, 0, 0, 0]), uK: U(1) }, 0.55),
        cluster: make(CLUSTER, { uK: U(1), uArc: U(1) }, 0.9),
        galaxy: make(GALAXY, { uK: U(1), uMerge: U(0), uRed: U(0) }, 0.95),
        dwarf: make(DWARF, { uC: U(C), uDim: U(1), uFlare: U(0), uOut: U(0), uK: U(1), uRock: U(new T.Vector4()), uAct: U(ACT.map((a) => new T.Vector3(...a).normalize())) }, 0.9),
        hole: make(HOLE, { uR: U(0.3), uHeat: U(0), uFlash: U(0), uBoom: U(0), uK: U(1) }, 0.85),
        silence: make(SILENCE, { uPhoton: U(0), uHome: U(0), uK: U(1) }, 0.85),
      };
      this.none = new T.DataTexture(new Uint8Array(4), 1, 1); this.none.needsUpdate = true; this.lay = { uPic: U(null) }; this.over = new T.Scene(); this.over.add(full(mat(Object.assign({ depthTest: false, uniforms: this.lay, vertexShader: FULL, fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic; void main(){ o = texture(uPic, v); }" }, OVER))));
    }
    show(name, o) { this.cur = name ? this.kinds[name] : null; if (this.cur && o) for (const k in o) { const u = this.cur.u[k]; if (o[k] && o[k].isVector3) u.value.copy(o[k]); else u.value = o[k]; } this.on = !!this.cur || !this.warmed; }
    draw(r, cam, rt) {
      if (!this.warmed) { this.warmed = true; r.setRenderTarget(rt); for (const k in this.kinds) r.compile(this.kinds[k].s, this.c); for (const s of this.warm) r.compile(s, cam); r.compile(this.over, this.c); }
      const k = this.cur; if (!k) { this.lay.uPic.value = this.none; return; }
      const whole = rt.width / (this.low ? 0.34 : 0.45), w = Math.max(2, Math.round(whole * k.res)), h = Math.max(2, Math.round(w * rt.height / rt.width));
      if (!this.rt) this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
      const u = k.u, e = cam.matrixWorld.elements, f = Math.tan(cam.fov * Math.PI / 360); u.uCam.value.setFromMatrixPosition(cam.matrixWorld); u.uX.value.set(e[0], e[1], e[2]).multiplyScalar(f * cam.aspect); u.uY.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uZ.value.set(-e[8], -e[9], -e[10]); u.uAsp.value = cam.aspect; u.uLift.value = this.lift; u.uSteps.value = Math.max(18, Math.round(this.steps));
      r.setRenderTarget(this.rt); r.render(k.s, this.c); this.lay.uPic.value = this.rt.texture;
    }
  }

  /* ---------------------------------------------------------------- things in space ------------------------------- */
  const quad = (count, attrs) => { const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k in attrs) g.setAttribute(k, new T.InstancedBufferAttribute(attrs[k][0], attrs[k][1])); g.instanceCount = count; return g; };
  const mesh = (g, m, order) => { const x = new T.Mesh(g, m); x.frustumCulled = false; if (order != null) x.renderOrder = order; return x; };

  /* space itself: a lattice whose knots move apart; new knots appear between them, so it can grow for ever */
  function lattice(low) {
    const n = low ? 6 : 8, seg = [];                                       // half-spacing knots from -n to n
    for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) for (let z = -n; z <= n; z++) for (let a = 0; a < 3; a++) {
      const p = [x, y, z], q = [x, y, z]; q[a] += 1; if (q[a] > n) continue;
      seg.push(...p, ...q);
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(seg), 3));
    const u = { uF: U(0), uS: U(0), uK: U(1), uWarm: U(0), uN: U(K.noiseBlock()) };
    const vs = `uniform float uF, uS, uK, uWarm; uniform sampler3D uN; out vec3 c;
      void main(){ float f = fract(uF); vec3 i = position; vec3 odd = mod(abs(i), 2.); float fine = max(odd.x, max(odd.y, odd.z));
        vec3 p = i * .30 * exp2(f);
        vec3 w = vec3(textureLod(uN, i * .061 + .1, 0.).r, textureLod(uN, i * .061 + .45, 0.).r, textureLod(uN, i * .061 + .8, 0.).r) - .5;
        p += w * .55 + .03 * sin(uS * 1.3 + i.yzx * 1.7);
        vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float d = -v.z;
        float a = mix(1., f, fine) * smoothstep(.15, .9, d) * smoothstep(4.2, 1.6, d) * smoothstep(float(${n}) * .30, float(${n}) * .12, length(p) * .5);
        c = mix(vec3(.16, .17, .75), vec3(.95, .55, .34), uWarm) * a * uK;
        gl_PointSize = 2.6 / max(d, .5); }`;
    const lines = new T.LineSegments(g, mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: vs, fragmentShader: "in vec3 c; out vec4 o; void main(){ o = vec4(c * .16, 1.); }" }, ADD)));
    const dots = new T.Points(g, mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: vs, fragmentShader: "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .2, d) * .30, 1.); }" }, ADD)));
    const grp = new T.Group(); lines.frustumCulled = dots.frustumCulled = false; grp.add(lines, dots); grp.u = u; return grp;
  }

  /* protons and neutrons: soft glowing bodies seen through the plasma. Before about two minutes only single ones (and pairs
     that light breaks again); after that they come together four by four into helium, with a warm flash and a ripple. */
  function nuclei(low) {
    const C = low ? 30 : 52, free = low ? 340 : 620, lens = 9, N = C * 4 + free + lens, r = rng(41), home = new Float32Array(N * 3), off = new Float32Array(N * 3), tet = new Float32Array(N * 3), inf = new Float32Array(N * 4), fh = new Float32Array(C * 4);
    const TET = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];
    for (let c = 0; c < C; c++) {
      /* the first few are close to the camera and in the middle of the picture, so that the joining is plain to see */
      const hero = c < 5, p = hero ? [[0.02, 0.14, 1.60], [0.30, 0.42, 1.05], [0.10, -0.10, 1.95], [-0.40, 0.55, 0.5], [0.42, 0.02, 1.3]][c] : [(r() - 0.5) * 5.6, (r() - 0.45) * 4.6, -3.4 + r() * 4.8];
      const tj = hero ? [25.8, 26.7, 27.5, 28.3, 29.0][c] : 25.6 + Math.pow(r(), 0.9) * 4.6; fh.set([p[0], p[1], p[2], tj], c * 4);
      for (let i = 0; i < 4; i++) { const k = c * 4 + i, a = r() * 6.283, z = r() * 2 - 1, q = Math.sqrt(1 - z * z), d = 0.30 + r() * 0.50; home.set(p, k * 3); off.set([q * Math.cos(a) * d, z * d, q * Math.sin(a) * d], k * 3); tet.set(TET[i], k * 3); inf.set([tj, i < 2 ? 0 : 1, r(), c + r() * 0.001], k * 4); }
    }
    for (let k = C * 4; k < N - lens; k++) {
      const i = k - C * 4, pair = i < 40, far = i > free * 0.45;
      if (pair && i % 2) { home.set(home.subarray((k - 1) * 3, k * 3), k * 3); off.set([-off[(k - 1) * 3], -off[(k - 1) * 3 + 1], -off[(k - 1) * 3 + 2]], k * 3); inf.set([1e6, 1, inf[(k - 1) * 4 + 2], -3], k * 4); continue; }
      home.set([(r() - 0.5) * (far ? 13 : 6), (r() - 0.45) * (far ? 10 : 5), far ? -8 + r() * 5 : pair ? -0.2 + r() * 2 : -3 + r() * 5], k * 3); off.set([r() - 0.5, r() - 0.5, r() - 0.5], k * 3); inf.set([1e6, pair ? 0 : r() < 0.875 ? 0 : 1, r(), pair ? -3 : -1], k * 4);
    }
    /* a few very close to the lens, large and out of focus: placed in the camera's own space */
    [[-0.34, 0.42, 0.95], [0.40, 0.20, 0.80], [0.30, -0.45, 1.05], [-0.46, -0.20, 0.85], [0.12, 0.55, 1.2], [-0.95, 0.30, 1.1], [0.98, -0.12, 1.15], [0.80, 0.50, 1.0], [-0.75, -0.40, 1.2]].forEach((p, i) => { const k = N - lens + i; home.set(p, k * 3); off.set([r(), r(), r()], k * 3); inf.set([1e6, i % 3 ? 0 : 1, r(), -2], k * 4); });
    const u = { uT: U(0), uS: U(0), uK: U(1), uAmb: U(V3(0.6, 0.6, 0.8)), uFocus: U(1.6), uN: U(K.noiseBlock()) };
    const GLSL = `uniform float uT, uS;
      vec3 jit(float k, float f){ return vec3(sin(uS * f + k * 61.), sin(uS * f * 1.13 + k * 37.), sin(uS * f * .91 + k * 17.)); }
      mat3 turn(float a, float b){ float s = sin(a), c = cos(a), s2 = sin(b), c2 = cos(b); return mat3(c, 0., -s, 0., 1., 0., s, 0., c) * mat3(1., 0., 0., 0., c2, s2, 0., -s2, c2); }`;
    const body = mat({ transparent: true, depthWrite: false, depthTest: false, uniforms: u, vertexShader: GLSL + `in vec3 aH, aO, aE; in vec4 aI; uniform float uFocus; out vec2 v; out vec3 col; out float al, soft, haze; out float seed;
        void main(){ float tj = aI.x, type = aI.y, k = aI.z, mode = aI.w; float j = smoothstep(tj - 1.2, tj, uT), R = .062, gain = 1.; vec4 mv;
          if (mode < -1.5 && mode > -2.5) {             /* by the lens */
            vec3 p = aH + .05 * jit(k * 9., .21); mv = vec4(p.x * p.z * .52, p.y * p.z * .52, -p.z, 1.); R = .085;
          } else {
            vec3 drift = jit(floor(max(mode, 0.)) * .123 + (mode < 0. ? k * 7. : 0.), .23) * (mode < 0. ? .22 : .10);
            vec3 loose = aO * (mode < 0. ? .5 : 1.) + jit(k, 1.7 + k) * (.10 * (1. - j));
            if (mode < -2.5) {                          /* a pair of light deuterium: it holds for a while, then a ray of light breaks it */
              float ph = fract(uS * (.11 + .09 * k) + k * 7.), held = smoothstep(.18, .32, ph) * (1. - smoothstep(.68, .70, ph));
              loose = aO * mix(.34, .0, held) + (type < .5 ? -1. : 1.) * vec3(.022, .014, 0.) * held; gain = 1. + 1.6 * exp(-pow((ph - .70) / .025, 2.)); drift = jit(k * 7., .23) * .22; R = .050;
            }
            vec3 bound = turn(uS * .6 + floor(mode), uS * .47 + floor(mode) * 2.) * aE * .033;
            vec3 p = aH + drift + (mode < -.5 ? loose : mix(loose, bound, j * j));
            mv = viewMatrix * vec4(p, 1.);
            if (mode >= 0.) gain += 1.5 * exp(-pow((uT - tj - .1) / .35, 2.));
            if (mode > -2.5 && mode < -.5) R = .034;
          }
          float d = -mv.z, blur = clamp((abs(d - uFocus) / max(d, .3) - .12) * (d < uFocus ? .95 : .48), 0., 1.);
          soft = .05 + .95 * blur; haze = smoothstep(uFocus, uFocus + 7., d); seed = k;
          al = smoothstep(.18, .5, d) * (1. - .72 * haze) * (mode < -1.5 && mode > -2.5 ? .40 : 1. - .35 * blur);
          v = position.xy * 1.5; mv.xy += v * R * (1. + .35 * blur); gl_Position = projectionMatrix * mv;
          col = (type < .5 ? vec3(.92, .45, .16) : vec3(.34, .55, .92)) * gain; }`,
      fragmentShader: `precision highp sampler3D; in vec2 v; in vec3 col; in float al, soft, haze, seed; out vec4 o; uniform float uK, uS; uniform vec3 uAmb; uniform sampler3D uN;
        void main(){ float r = length(v); if (r > 1.5) discard;
          float z = sqrt(max(1. - r * r, 0.)), edge = smoothstep(1. + soft * .38, 1. - soft * .90 - .03, r);
          /* a turbulent glow inside, turning slowly on a ball */
          vec3 n = vec3(v, z);
          float a1 = texture(uN, n * .34 + seed + vec3(uS * .045, -uS * .03, 0.)).r, a2 = texture(uN, n * .85 + a1 * .5 + seed * 2.).r;
          float mott = clamp(.5 + (a1 - .5) * 1.6 + (a2 - .5) * 1.2, 0., 1.);
          float fres = pow(clamp(r, 0., 1.), 4.) * smoothstep(1.07, .97, r) * (1. - soft * .85);
          float core = exp(-r * r * 3.2);
          vec3 c = col * (.12 + .42 * core + .46 * mott * mott * (1. - soft * .6)) + (col * .9 + vec3(.16)) * fres * .95;
          c = mix(c, uAmb, clamp(haze * .75 + soft * .22 + .06, 0., 1.));
          float halo = exp(-max(r - .9, 0.) * 6.) * (1. - smoothstep(1.2, 1.5, r)) * smoothstep(.85, 1.1, r) * .20;
          float a = edge * mix(.93, .72, soft);
          float A = clamp(a + halo * (1. - a), 0., 1.) * al; if (A < .012) discard;
          vec3 rgb = (c * a + col * halo * (1. - a) * 1.3) / max(a + halo * (1. - a), 1e-3);
          o = vec4(rgb * uK, A * uK); }` });
    const balls = mesh(quad(N, { aH: [home, 3], aO: [off, 3], aE: [tet, 3], aI: [inf, 4] }), body);
    const flash = mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: GLSL + `in vec4 aF; out vec2 v; out float k, x;
        void main(){ float dt = uT - aF.w; k = dt > -.25 ? exp(-pow(dt / .55, 2.)) : 0.; x = clamp(dt * .9, 0., 1.);
          vec4 mv = viewMatrix * vec4(aF.xyz + jit(float(gl_InstanceID) * .123, .23) * .10, 1.); v = position.xy; mv.xy += v * (.18 + .42 * x); k *= smoothstep(.3, .9, -mv.z); gl_Position = k < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
      fragmentShader: `in vec2 v; in float k, x; out vec4 o; uniform float uK; void main(){ float r = length(v); if (r > 1.) discard;
          float ring = exp(-pow((r - .18 - .72 * x) / .060, 2.)) + .5 * exp(-pow((r - .08 - .50 * x) / .045, 2.));
          vec3 c = vec3(1.6, .95, .45) * (exp(-r * r * 26.) * 1.1 + exp(-r * 5.) * .28) + vec3(1.2, .80, .45) * ring * (1. - x) * .55;
          o = vec4(c * k * uK * smoothstep(1., .75, r), 1.); }` }, ADD));
    const fl = mesh(quad(C, { aF: [fh, 4] }), flash, 2), grp = new T.Group(); grp.add(balls, fl); grp.u = u; return grp;
  }

  /* the burst of the first star: a ragged shell of torn threads, drawn at full sharpness in front of the gas */
  function nova(low) {
    const u = { uR: U(0.1), uK: U(0), uN: U(K.noiseBlock()) };
    const SM = `uniform float uR;
      float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float sm(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1., 0., 0.)), f.x), mix(h31(i + vec3(0., 1., 0.)), h31(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(h31(i + vec3(0., 0., 1.)), h31(i + vec3(1., 0., 1.)), f.x), mix(h31(i + vec3(0., 1., 1.)), h31(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }`;
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: SM + `uniform float uInner; out vec3 n0, wp, wn;
        void main(){ vec3 n = normalize(position); n0 = n; float bump = .66 + .34 * sm(n * 2.3 + 5.) + .20 * sm(n * 5.1) + .16 * pow(sm(n * 9. + 2.), 4.);
          vec4 w = modelMatrix * vec4(n * bump, 1.); wp = w.xyz; wn = n; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: SM + `uniform float uK; in vec3 n0, wp, wn; out vec4 o;
        float ridge(vec3 q){ return 1. - abs(sm(q) * 1.34 + sm(q * 2.3 + 7.) * .66 - 1.); }
        void main(){
          vec3 n = normalize(n0), view = normalize(cameraPosition - wp);
          float mu = abs(dot(view, normalize(wn)));
          vec3 w = vec3(sm(n * 2.2), sm(n * 2.2 + 9.), sm(n * 2.2 + 17.)) - .5;
          float c1 = ridge(n * 3.1 + w * 2.4 + uR * .7), c2 = ridge(n * 6.6 - w * 2.2 + 4.);
          float torn = smoothstep(.22, .78, sm(n * 2.4 + w * 3.));
          float f1 = pow(c1, 11.), f2 = pow(c2, 18.);
          float limb = min(1. / (mu + .34), 2.2) * smoothstep(.02, .34, mu);
          vec3 c = vec3(1.9, .46, .11) * f1 * (.12 + 1.2 * torn) + vec3(1.8, 1.15, .50) * f2 * torn * .8 + vec3(2.6, 1.8, .9) * f1 * f2 * 1.8;
          c += vec3(.40, .06, .05) * pow(c1, 3.) * .20 + vec3(.04, .22, .30) * (.3 + .7 * sm(n * 4. + w)) * .20;
          o = vec4(c * limb * uK * .62, 1.); }` }, ADD));
    const x = mesh(new T.IcosahedronGeometry(1, low ? 20 : 32), m, 3); x.u = u; return x;
  }

  /* thin ribbons of light along line pieces: the threads of the web */
  function strands(set, meta) {
    const n = set.n / 2, A = new Float32Array(n * 3), B = new Float32Array(n * 3), DA = new Float32Array(n * 3), DB = new Float32Array(n * 3), E = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { A.set(set.q.subarray(i * 6, i * 6 + 3), i * 3); B.set(set.q.subarray(i * 6 + 3, i * 6 + 6), i * 3); DA.set(set.d.subarray(i * 6, i * 6 + 3), i * 3); DB.set(set.d.subarray(i * 6 + 3, i * 6 + 6), i * 3); E[i * 2] = set.e[i * 4]; E[i * 2 + 1] = set.e[i * 4 + 2]; }
    const u = { uG: U(0), uPx: U(500), uK: U(1), uS: U(0), uTint: U(0), uNear: U(0.02), uFar: U(0.6), uFocus: U(1), uRes: U(new T.Vector2(400, 700)) };
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: WEB + `in vec3 aA, aB, aDA, aDB; in vec2 aE; uniform float uPx, uK, uS, uTint, uNear, uFar, uFocus; uniform vec2 uRes; out vec3 c; out vec2 v;
        void main(){ vec3 a = aA + aDA * uG, b = aB + aDB * uG, m = (a + b) * .5;
          vec4 ca = projectionMatrix * viewMatrix * vec4(a, 1.), cb = projectionMatrix * viewMatrix * vec4(b, 1.);
          if (ca.w < .012 || cb.w < .012) { gl_Position = vec4(2., 2., 2., 1.); c = vec3(0.); v = vec2(0.); return; }
          vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes * .5; float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.);
          float t = position.x * .5 + .5, rho = mix(aE.x, aE.y, t); vec4 p = mix(ca, cb, t);
          float depth = p.w, w = (.0014 + .0030 * rho * rho) * uPx / depth, thin = min(w / 1.5, 1.), big = max(w / (uPx * .008), 1.); w = clamp(w, 1.5, uPx * .008);
          vec2 off = vec2(-d.y, d.x) * position.y * w + d * position.x * .4; p.xy += off / (uRes * .5) * p.w; gl_Position = p; v = position.xy;
          vec3 cold = mix(vec3(.16, .11, .62), vec3(.52, .36, 1.15), rho), warm = mix(vec3(.42, .18, .55), vec3(1.30, .76, .42), smoothstep(.3, .9, rho));
          vec3 col = mix(cold, warm, uTint);
          float haze = smoothstep(uFocus, uFocus * 2.6 + .25, depth); col = mix(col, col * vec3(.28, .36, .80), haze);
          c = col * uK * round_(m) * (.10 + .55 * rho * rho) * thin / sqrt(big) * smoothstep(uFar, uFar * .55, length(m - cameraPosition)) * smoothstep(uNear, uNear * 3., depth) * (.85 + .15 * sin(uS * .7 + rho * 40.)); }`,
      fragmentShader: "in vec3 c; in vec2 v; out vec4 o; void main(){ float y = v.y * v.y; o = vec4(c * (exp(-y * 9.) + .30 * exp(-y * 2.5)) * smoothstep(1., .7, abs(v.y)), 1.); }" }, ADD));
    const x = mesh(quad(n, { aA: [A, 3], aB: [B, 3], aDA: [DA, 3], aDB: [DB, 3], aE: [E, 2] }), m); x.u = u; return x;
  }

  /* arcades of hot gas over the red dwarf's active places: many thin strands, hidden where the star or the dark world is in front */
  function arcades(low) {
    const r = rng(77), seg = 26, per = low ? 16 : 26, n = seg * per * 3, A = new Float32Array(n * 3), B = new Float32Array(n * 3), E = new Float32Array(n * 4); let i = 0;
    const act = ACT.map((a) => V3(...a).normalize()), up = V3(0.1, 1, 0.2), P = (A0, t1, t2, span, hi, lean, off, x) => { const an = (x - 0.5) * 2 * span, d = A0.clone().multiplyScalar(Math.cos(an)).addScaledVector(t1, Math.sin(an)).addScaledVector(t2, off * (0.5 + 0.5 * Math.sin(3.1416 * x))).normalize(), h = Math.pow(Math.sin(3.1416 * x), 0.8) * hi; return d.multiplyScalar(1.0 + h).addScaledVector(t2, lean * h); };
    act.forEach((A0, k) => { const t1 = new T.Vector3().crossVectors(A0, up).normalize(), t2 = new T.Vector3().crossVectors(A0, t1), tw = [0.5, 1.9, -0.3][k], e1 = t1.clone().multiplyScalar(Math.cos(tw)).addScaledVector(t2, Math.sin(tw)), e2 = new T.Vector3().crossVectors(A0, e1);
      for (let j = 0; j < per; j++) { const span = [0.19, 0.22, 0.17][k] * (0.55 + r() * 0.75), hi = span * (0.55 + r() * 0.75), lean = (r() - 0.5) * 0.5, off = (j / per - 0.5) * 0.24 + (r() - 0.5) * 0.05, br = 0.25 + r() * r() * 1.3, ph = r();
        for (let s = 0; s < seg; s++, i++) { const a = P(A0, e1, e2, span, hi, lean, off, s / seg), b = P(A0, e1, e2, span, hi, lean, off, (s + 1) / seg); A.set([a.x, a.y, a.z], i * 3); B.set([b.x, b.y, b.z], i * 3); E.set([s / seg, ph, br, k], i * 4); } } });
    const u = { uS: U(0), uK: U(1), uFlare: U(0), uRes: U(new T.Vector2(400, 700)), uRock: U(new T.Vector4()) };
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: `in vec3 aA, aB; in vec4 aE; uniform float uS, uK, uFlare; uniform vec2 uRes; out vec3 c, w; out float y;
        void main(){ vec4 ca = projectionMatrix * viewMatrix * vec4(aA, 1.), cb = projectionMatrix * viewMatrix * vec4(aB, 1.); vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes * .5; float L = length(d); d = L > 1e-4 ? d / L : vec2(1., 0.);
          float t = position.x * .5 + .5; vec4 p = mix(ca, cb, t); w = mix(aA, aB, t); y = position.y;
          float wd = max(uRes.y * .0026, 1.3); p.xy += (vec2(-d.y, d.x) * position.y * wd + d * position.x * .5) / (uRes * .5) * p.w; gl_Position = p;
          float x = aE.x + t / 26., h = length(w) - 1., flow = .35 + 1.5 * pow(.5 + .5 * sin(x * 9. + aE.y * 31. - uS * (1.1 + aE.y)), 3.), foot = exp(-h * 16.);
          float hot = aE.w < .5 ? uFlare : 0.;
          c = (vec3(1.20, .27, .045) * flow * .55 + vec3(1.3, .60, .18) * foot * .65 + vec3(1.6, 1.0, .45) * hot * (.5 + flow)) * aE.z * uK; }`,
      fragmentShader: `in vec3 c, w; in float y; out vec4 o; uniform vec4 uRock; void main(){ vec3 d = w - cameraPosition; float L = length(d); d /= L; float b = dot(cameraPosition, d), h = b * b - dot(cameraPosition, cameraPosition) + .994; if (h > 0. && -b - sqrt(h) < L) discard;
          vec3 oc = cameraPosition - uRock.xyz; float rb = dot(oc, d), rh = rb * rb - dot(oc, oc) + uRock.w * uRock.w; if (rh > 0. && -rb > 0. && -rb < L) discard;
          o = vec4(c * exp(-y * y * 3.) * .55, 1.); }` }, ADD));
    const x = mesh(quad(n, { aA: [A, 3], aB: [B, 3], aE: [E, 4] }), m); x.u = u; return x;
  }

  /* the cosmic web from the baked file (tools/films/bake-universe-web.py): a slab of a box of side 1, round in outline. */
  async function loadWeb(low) {
    const meta = await (await fetch("./assets/films/data/universe-web.json")).json(), buf = await (await fetch("./assets/films/data/universe-web.bin")).arrayBuffer(), dv = new DataView(buf);
    const read = (from, n) => { const q = new Float32Array(n * 3), d = new Float32Array(n * 3), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const o = (from + i) * 14; for (let k = 0; k < 3; k++) { q[i * 3 + k] = dv.getUint16(o + k * 2, true) / 65536; d[i * 3 + k] = dv.getInt16(o + 6 + k * 2, true) / 32767 * meta.dmax; } e[i * 2] = dv.getUint8(o + 12) / 255; e[i * 2 + 1] = dv.getUint8(o + 13) / 255; } return { q, d, e, n }; };
    return { pts: read(0, Math.min(meta.count, low ? 44000 : 60000)), nodes: read(meta.count, meta.nodes), lines: read(meta.count + meta.nodes, meta.segments * 2), half: meta.half, path: meta.path.map((p) => V3(...p)) };
  }
  const WEB = `uniform float uG; float round_(vec3 p){ return smoothstep(.52, .34, length(p.xy - .5)) * smoothstep(.17, .09, abs(p.z - .5)); }`;
  function webPoints(w, low) {
    const u = { uG: U(0), uPx: U(500), uK: U(1), uDot: U(1), uS: U(0), uTint: U(0), uNear: U(0.02), uFar: U(0.5) };
    const geo = (d, idx) => { const g = new T.BufferGeometry(), n = idx ? idx.length : d.n, q = new Float32Array(n * 3), s = new Float32Array(n * 3), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const j = idx ? idx[i] : i; for (let k = 0; k < 3; k++) { q[i * 3 + k] = d.q[j * 3 + k]; s[i * 3 + k] = d.d[j * 3 + k]; } e[i * 2] = d.e[j * 2]; e[i * 2 + 1] = d.e[j * 2 + 1]; } g.setAttribute("position", new T.BufferAttribute(q, 3)); g.setAttribute("aD", new T.BufferAttribute(s, 3)); g.setAttribute("aE", new T.BufferAttribute(e, 2)); return g; };
    const P = (haze) => mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: WEB + `in vec3 aD; in vec2 aE; uniform float uPx, uK, uDot, uS, uTint, uNear, uFar; out vec3 c;
        void main(){ vec3 p = position + aD * uG; p += .0007 * vec3(sin(uS * .8 + aE.y * 40.), sin(uS * .7 + aE.y * 91.), sin(uS * .9 + aE.y * 17.));
          vec4 v = viewMatrix * vec4(p, 1.); float d = max(-v.z, 1e-4), far = length(p - cameraPosition); gl_Position = projectionMatrix * v;
          float rho = mix(.30, aE.x, clamp(uG * 1.15, 0., 1.));
          float s = ${haze ? ".0125" : ".00125"} * uPx / d * (${haze ? ".6 + .8 * aE.y" : ".55 + .9 * aE.y * aE.y"}), b = 1.; if (s < 1.5) { b = max(s * s / 2.25, .45); s = 1.5; } s = min(s, ${haze ? "46." : "6."});
          vec3 thin = mix(vec3(.10, .09, .55), vec3(.14, .20, .70), uTint), mid = mix(vec3(.38, .13, .70), vec3(.62, .26, .55), uTint), knot = mix(vec3(.60, .42, 1.3), vec3(1.35, .78, .38), uTint);
          vec3 e = mix(thin, mid, smoothstep(.22, .52, rho)); e = mix(e, knot, smoothstep(.55, .88, rho));
          c = e * b * uK * round_(p) * smoothstep(uFar, uFar * .55, far) * smoothstep(uNear * .3, uNear * 1.6, d) * (${haze ? ".016 + .060 * rho * rho" : "uDot * (.14 + .80 * rho * rho)"}); gl_PointSize = s; }`,
      fragmentShader: haze ? "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * exp(-d * d * 3.5) * smoothstep(1., .6, d), 1.); }" : "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .15, d), 1.); }" }, ADD));
    const dense = []; for (let i = 0; i < w.pts.n && dense.length < (low ? 2600 : 4500); i++) if (w.pts.e[i * 2] > 0.5) dense.push(i);
    const a = new T.Points(geo(w.pts), P(false)), b = new T.Points(geo(w.pts, dense), P(true)), grp = new T.Group(); a.frustumCulled = b.frustumCulled = false; grp.add(b, a); grp.u = u; return grp;
  }

  /* galaxies as small oriented pictures: 0 spiral, 1 elliptical, 2 seen edge on, 3 ragged.
     list: { p: [x,y,z], n: [x,y,z], s: size, type, seed, born (growth) , d: [dx,dy,dz] shift with growth, out: fade moment } */
  function galaxies(list, o) {
    const n = list.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), D = new Float32Array(n * 4), S = new Float32Array(n * 4);
    list.forEach((g, i) => { P.set(g.p, i * 3); N.set(g.n, i * 3); D.set([g.s, g.type, g.seed, g.born || 0], i * 4); S.set([...(g.d || [0, 0, 0]), g.out == null ? 1e9 : g.out], i * 4); });
    const u = { uG: U(0), uPx: U(500), uK: U(1), uS: U(0), uT: U(0), uBorn: U(1), uExp: U(1), uSq: U(1), uRed: U(0), uFar: U(99), uN: U(K.noiseBlock()) };
    const m = mat(Object.assign({ uniforms: u, depthTest: false, side: T.DoubleSide, vertexShader: (o && o.web ? WEB : "uniform float uG; float round_(vec3 p){ return 1.; }") + `in vec3 aP, aN; in vec4 aD, aS; uniform float uPx, uK, uT, uBorn, uExp, uSq, uRed, uFar; out vec2 v; out vec4 x; out float k, red;
        void main(){ vec3 p = (aP + aS.xyz * uG) * uExp; p.x *= uSq; vec3 nn = normalize(aN), e = normalize(cameraPosition - p); vec3 a, b; float type = aD.y;
          if (type > .5 && type < 2.5) { a = normalize(cross(vec3(0., 1., 0.), e)); b = cross(e, a); float an = aD.z * 6.283; vec3 a2 = a * cos(an) + b * sin(an); b = b * cos(an) - a * sin(an); a = a2; }
          else { a = normalize(cross(nn, abs(nn.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))); b = cross(nn, a); }
          float d = length(cameraPosition - p); v = position.xy; x = vec4(type, aD.z, aD.w, dot(nn, e));
          gl_Position = projectionMatrix * viewMatrix * vec4(p + (a * v.x + b * v.y) * aD.x, 1.);
          float px = aD.x * uPx / max(d, 1e-4); k = uK * clamp(px / 2.5, 0., 1.) * smoothstep(.1, .5, uBorn * 1.6 - aD.w) * smoothstep(uFar, uFar * .5, d) * smoothstep(aD.x * .4, aD.x * 2.2, d);
          float gone = smoothstep(aS.w, aS.w + 2.2, uT); k *= (1. - gone) * round_(p); red = clamp(uRed + smoothstep(aS.w - 4., aS.w + 1., uT), 0., 1.); }`,
      fragmentShader: NOISE + `in vec2 v; in vec4 x; in float k, red; out vec4 o; uniform float uS;
        void main(){ float r = length(v); if (r > 1. || k < .004) discard; float type = x.x, seed = x.y, end = smoothstep(1., .7, r); vec3 c;
          if (type < .5) {
            float an = atan(v.y, v.x) + uS * .02, w = 2.6 + 1.8 * fract(seed * 7.), n1 = fbm(vec3(v * 1.2, seed * 9.)), n2 = texture(uN, vec3(v * 4.2, seed * 7.)).b;
            float ph = 2. * an + w * 2. * log(r + .08) + (n1 - .5) * 4.;
            float arm = pow(.5 + .5 * cos(ph), 2.), disc = exp(-r * 3.2), lane = pow(.5 + .5 * cos(ph + 1.1), 4.) * smoothstep(.10, .25, r);
            vec3 blue = mix(vec3(.30, .50, 1.25), vec3(.70, .66, .80), fract(seed * 3.));
            c = blue * disc * (.20 + 2.4 * arm * smoothstep(.34, .70, n2)) + vec3(1.7, .28, .50) * disc * arm * smoothstep(.70, .80, n2) * 2. + vec3(1.0, .66, .36) * exp(-r * 4.5) * .45;
            c *= 1. - .78 * lane * smoothstep(.35, .65, n2 + n1 * .4);
            c += vec3(1.5, 1.0, .55) * (exp(-r * r * 75.) * 1.7 + exp(-r * 10.) * .45);
          } else if (type < 1.5) {
            vec2 q = v * vec2(1., 1.25 + .5 * fract(seed * 5.)); float rr = length(q);
            c = vec3(1.15, .76, .46) * (exp(-rr * rr * 45.) * 1.0 + exp(-rr * 6.) * .80 + exp(-rr * 3.) * .09) * (.93 + .14 * texture(uN, vec3(v * 3., seed)).b);
          } else if (type < 2.5) {
            float n2 = texture(uN, vec3(v.x * 3., v.y * 9., seed * 5.)).b;
            float disc = exp(-abs(v.x) * 2.8) * exp(-pow(v.y / (.045 + .02 * n2), 2.)), bul = exp(-dot(v * vec2(1., 1.6), v * vec2(1., 1.6)) * 30.);
            c = vec3(.72, .68, .92) * disc * (.5 + 1.2 * n2) + vec3(1.35, .92, .52) * (bul * 1.3 + exp(-r * 8.) * .18);
            c *= 1. - .88 * exp(-pow((v.y + .012 + (n2 - .5) * .045) / .022, 2.)) * smoothstep(.95, .3, abs(v.x));
          } else {
            float n1 = fbm(vec3(v * 1.6, seed * 4.)), n2 = texture(uN, vec3(v * 4., seed * 3.)).b;
            c = (vec3(.34, .55, 1.3) * smoothstep(.40, .70, n1) * 1.1 + vec3(1.6, .3, .5) * smoothstep(.70, .82, n2) * 1.2) * exp(-r * r * 4.);
          }
          c = mix(c, vec3(1., .13, .030) * dot(c, vec3(.40)), red * .92);
          o = vec4(c * end * k, 1.); }` }, ADD));
    const x = mesh(quad(n, { aP: [P, 3], aN: [N, 3], aD: [D, 4], aS: [S, 4] }), m, 1); x.u = u; return x;
  }

  window.FxUniverse = { Stage, lattice, nuclei, loadWeb, webPoints, strands, nova, arcades, galaxies, cellBlock };
})();
