/* SKY-225: pictures for "The life of the Sun": the cold cloud, the protostar, the ringed disc, the Sun's face with its loops,
   the giant, the cut-open star, the planetary nebula, rocks, wakes and small glows. Everything is a function of the film
   time t (the story) and of s (seconds of real time, for boiling, flowing and turning). Nothing is remembered between frames. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, { clamp, mat, full, FULL, NOISE, rng, noise } = K;
  const V3 = (x, y, z) => new T.Vector3(x, y, z), U = (v) => ({ value: v });
  const ADD = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  const OVER = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };

  /* cellular noise that repeats: r = distance to the nearest centre, g = distance to the border, b = a number for the cell */
  let cells = null;
  function cellBlock() {
    if (cells) return cells;
    const n = 64, C = 8, r = rng(17), pt = new Float32Array(C * C * C * 4), d = new Uint8Array(n * n * n * 4);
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

  /* ---------------------------------------------------------------- the baked files (SKY-227) ----------------------- */
  /* granulation, red-giant face, birth cloud, disc and nebula are computed offline (tools/films/bake-sun-*.py). A scene
     is drawn the old, light way until its file is here. want(name) returns {t, ok}: ok.value turns 1 on arrival. */
  const baked = {}, empty3 = new T.Data3DTexture(new Uint8Array(4), 1, 1, 1); empty3.needsUpdate = true; empty3.unpackAlignment = 1;
  /* weak phones take the half-size files (tools/films/bake-sun-lo.py) */
  const FIXED = typeof location !== "undefined" && /[?&]fixed\b/.test(location.search);
  /* a file that has come in fades into the picture over a second or so of real time; a held capture takes it at once */
  function arrive(b) {
    const t0 = performance.now();
    (function step() { b.ok.value = FIXED ? 1 : Math.min(1, Math.max(.01, (performance.now() - t0) / 1200)); if (K.touch) K.touch(); if (b.ok.value < 1) requestAnimationFrame(step); })();
  }
  function want(name, opts) {
    if (baked[name]) return baked[name];
    const b = baked[name] = { t: { value: empty3 }, ok: { value: 0 } };
    b.ready = !K.volume ? Promise.resolve() : K.volume(K.tier === 0 ? name + "-lo" : name, opts).then((v) => { b.t.value = v; b.head = v.userData; arrive(b); }, (e) => console.info("sun film: " + e.message));
    return b;
  }
  function picture(name) {
    if (baked[name]) return baked[name];
    const b = baked[name] = { t: { value: new T.DataTexture(new Uint8Array(4), 1, 1) }, ok: { value: 0 } }; b.t.value.needsUpdate = true;
    if (K.map) { const t = K.map(K.tier === 0 ? name + "-lo" : name, { linear: true, sizes: ["2k"] }); b.ready = t.userData.ready.then(() => { b.t.value = t; arrive(b); }); } else b.ready = Promise.resolve();
    return b;
  }
  /* starts every file; the film does not wait for them (a held capture does) */
  const load = () => Promise.all([want("sun-gran", { repeat: true }), want("sun-giant", { repeat: true }), picture("sun-spots"), picture("sun-corona"), want("sun-disc"), want("nebula-sun")].map((b) => b.ready));

  /* ---------------------------------------------------------------- full-screen pictures ------------------------------- */
  const RAY = `in vec2 v; out vec4 o; uniform vec3 uCam, uX, uY, uZ; uniform float uT, uS, uJit; uniform int uSteps;
    float jdith(){ return fract(dith(gl_FragCoord.xy) + uJit); }
    vec3 ray(){ return normalize(uZ + uX * (v.x * 2. - 1.) + uY * (v.y * 2. - 1.)); }
    /* a point of light at P, seen along rd: core, soft halo and four thin rays */
    float pin(vec3 rd, vec3 P, float size, float rays){ vec3 d = P - uCam; float L = length(d); d /= L; float c = dot(rd, d); if (c < .5) return 0.; vec3 q = rd / c - d; float a = length(q) / size; vec2 s = vec2(dot(q, normalize(uX)), dot(q, normalize(uY))) / size;
      return exp(-a * a * 9.) * 4. + .16 / (a * a * 3. + .25) * exp(-a * .35) + rays * (exp(-s.x * s.x * 160.) * exp(-abs(s.y) * .7) + exp(-s.y * s.y * 160.) * exp(-abs(s.x) * .7)) * .5; }`;

  /* The cold cloud: far gas that depends only on the direction of the look, three dark pillars lit from behind and above
     (their rims are being boiled off), a few young stars, and a thin wisp close to the camera. */
  const CLOUD = `
    uniform float uDim;
    float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
    float cap(vec3 p, vec3 a, vec3 b, float ra, float rb){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - mix(ra, rb, h); }
    float pillars(vec3 p){
      vec3 w = vec3(texture(uN, p * .21).r, texture(uN, p * .21 + .37).r, texture(uN, p * .21 + .71).r) - .5; vec3 q = p + w * .85;
      float d = cap(q, vec3(-1.95, -4.2, -.3), vec3(-.82, .80, 0.), .82, .17); d = smin(d, length((q - vec3(-.76, .90, 0.)) * vec3(1., 1.25, 1.)) - .27, .13); d = smin(d, cap(q, vec3(-1.02, -.15, 0.), vec3(-.42, .24, .1), .16, .05), .14);
      d = smin(d, cap(q, vec3(.20, -4.2, -.9), vec3(.42, .16, -.7), .62, .14), .22); d = smin(d, length(q - vec3(.45, .2, -.7)) - .19, .1);
      d = smin(d, cap(q, vec3(2.05, -4.2, .4), vec3(1.30, -.62, .45), .66, .11), .2);
      d = smin(d, q.y + 2.25 + (texture(uN, q * .12).r - .5) * 2.2, .7);
      d += (texture(uN, q * .83).r - .5) * .40 + (texture(uN, q * 2.3).r - .5) * .19 + (texture(uN, q * 5.9).b - .5) * .06;
      return d;
    }
    vec3 far(vec3 rd){
      vec3 L = normalize(vec3(.22, .34, -1.)); vec3 p = rd * .9 + uCam * .014 + vec3(0., uS * .0016, 0.);
      vec3 w = vec3(texture(uN, p * .5).r, texture(uN, p * .5 + .4).r, texture(uN, p * .5 + .8).r) - .5; vec3 q = p + w * .10;
      float a = fbm(q * .95), b = fbm(q * 2.6 + .2), c2 = fbm(q * 6.7 + .5), d2 = fbm(q * 15. + .9);
      float n = a * .52 + b * .27 + c2 * .14 + d2 * .07; float dn = smoothstep(.40, .66, n), fine = c2 * .65 + d2 * .35;
      float fil = pow(ridge(q * 3.4 + b * .25), 9.) * smoothstep(.42, .62, a);
      vec3 qL = q + L * .03; float e = a * .52 + b * .27 - fbm(qL * .95) * .52 - fbm(qL * 2.6 + .2) * .27; float edge = clamp(e * 8., 0., 1.);
      float near = max(dot(rd, L), 0.), glow = pow(near, 9.), h = smoothstep(-.35, .45, rd.y + (a - .5) * .7);
      vec3 cool = vec3(.006, .050, .080), warm = vec3(.100, .034, .014), tone = mix(warm, cool, h);
      vec3 col = vec3(.0035, .0055, .012) + tone * (.12 + 1.5 * dn * dn) * (.55 + .9 * fine) + tone * fil * .55;
      col += mix(vec3(.55, .25, .09), vec3(.14, .42, .46), h) * edge * edge * (.05 + .45 * glow);
      col += vec3(.14, .30, .34) * glow * (.18 + 1.1 * b * b) * (.6 + .8 * fine) + vec3(.9, .72, .46) * pow(near, 60.) * (.08 + .6 * fine * fine);
      float lane = smoothstep(.50, .62, fbm(q * 1.9 + 5.1) * .6 + b * .22 + c2 * .18); col *= 1. - .80 * lane * (1. - .5 * glow);
      vec3 sp = rd * 46.; vec3 cell = floor(sp); float hh = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453); if (hh > .93) col += vec3(1., .9, .8) * smoothstep(.20, .02, length(fract(sp) - .5)) * (hh - .93) * 9. * (1. - lane);
      return col * uDim;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 lit = normalize(vec3(.30, .85, -.42));
      vec3 col = vec3(0.); float tr = 1.; float hitT = 1e5;
      vec3 oc = ro - vec3(0., -1.2, 0.); float b = dot(oc, rd), h = b * b - dot(oc, oc) + 17.;
      if (h > 0.) {
        h = sqrt(h); float t = max(-b - h, .1) + jdith() * .06, t1 = -b + h;
        for (int i = 0; i < uSteps; i++) {
          if (t > t1 || tr < .03) break; vec3 p = ro + rd * t; float d = pillars(p), stp = clamp(d * .62, .045, .7);
          if (d < .34) {
            float d2 = pillars(p + lit * .17), face = clamp((d2 - d) / .15, 0., 1.), up = smoothstep(-1.8, .7, p.y);
            vec3 rim = mix(vec3(1.25, .50, .16), vec3(1.35, 1.05, .70), smoothstep(-.2, 1.1, p.y));
            if (d > .02) col += tr * rim * exp(-d * 15.) * face * face * up * stp * 2.1 * (.35 + 1.3 * texture(uN, p * 3.1 - vec3(0., uS * .02, 0.)).r);
            float a = smoothstep(.05, -.05, d); if (a > 0.) {
              float tex = fbm(p * 1.9); vec3 dust = vec3(.020, .009, .005) * (.15 + 2.2 * tex * tex) + vec3(.004, .009, .016) * clamp(1. + d * 4., 0., 1.);
              dust += rim * pow(face, 3.2) * up * clamp(1. + d * 12., 0., 1.) * (.2 + 2.6 * tex * tex) * 1.25;
              col += tr * a * dust; tr *= 1. - a; if (hitT > 9e4) hitT = t; }
          }
          t += stp;
        }
      }
      col += tr * far(rd);
      /* young stars still wrapped in their birth gas */
      for (int i = 0; i < 6; i++) {
        vec3 P = i == 0 ? vec3(.95, .95, -1.9) : i == 1 ? vec3(-1.95, .55, -1.2) : i == 2 ? vec3(-.62, .50, .45) : i == 3 ? vec3(1.75, .10, -.8) : i == 4 ? vec3(.05, 1.55, -2.4) : vec3(.62, -.42, .1);
        float k = i == 0 ? 1.5 : i == 2 || i == 5 ? .45 : .8; float vis = length(P - ro) > hitT ? tr : 1.;
        vec3 c = i == 2 || i == 5 ? vec3(1.6, .62, .22) : vec3(.75, .9, 1.35); col += c * pin(rd, P, .018 * k, i < 2 ? 1. : .25) * k * (.85 + .15 * sin(uS * 1.7 + float(i) * 2.)) * vis;
      }
      /* a near wisp: the camera slides past it */
      if (rd.z < -.05) { float tw = (3.3 - ro.z) / rd.z; if (tw > 0.) { vec3 p = ro + rd * tw; vec3 q = vec3(p.x * .30 + uS * .004, p.y * .62 - p.x * .2, .3); q.xy += (vec2(texture(uN, q * .9).r, texture(uN, q * .9 + .5).r) - .5) * .4;
          float d = smoothstep(.52, .80, fbm(q * .9) * .7 + ridge(q * 2.1) * .3) * smoothstep(.5, 2.1, length((p.xy - vec2(.1, .15)) * vec2(.8, 1.))); col = mix(col, vec3(.016, .011, .012) + vec3(.10, .075, .06) * smoothstep(.75, .25, d), d * .62); } }
      o = vec4(col, 1.);
    }`;

  /* The protostar: an envelope falling in along spiral streams, a flared disc whose middle plane is dark, the hourglass the
     jets have blown open, knots running up the jets and bow shocks where they hit the old cloud. 1 unit = disc radius / 1.3. */
  const PROTO = `uniform float uJet, uIn, uGlow;
    vec4 dust(vec3 p){
      float R = length(p.xz), r = length(p), y = abs(p.y), az = atan(p.z, p.x); vec3 c = vec3(0.); float a = 0.;
      /* disc: bright where the star's light grazes the two faces, black in the middle */
      float H = .035 + .15 * pow(R, 1.35), e = y / H;
      if (R < 1.9 && e < 2.6) { float w = az * 1. + 2.6 * log(R + .08) - uS * .05; float n = fbm(vec3(cos(w) * R, sin(w) * R, p.y * 2.5) * 1.5 + 2.);
        float d = exp(-pow(e, 2.6)) * smoothstep(.07, .16, R) * smoothstep(1.75, 1.05, R + (n - .5) * .55) * (.35 + 1.4 * n * n);
        float face = smoothstep(.75, 1.55, e + (n - .5) * .9); vec3 glow = mix(vec3(2.1, .75, .20), vec3(1.5, 1.05, .70), smoothstep(.15, .9, R)) * face * face / (.3 + R * R * 2.2) * .62;
        float dens = d * 15.; a += dens; c += dens * (glow * (.5 + n) + vec3(.006, .0015, .001)); }
      /* envelope and the walls of the two cavities */
      float Rc = .10 + .52 * pow(y, .72), env = smoothstep(Rc - .10, Rc + .06, R) * smoothstep(2.35, 1.2, r) * smoothstep(.10, .45, y + R * .15);
      if (env > .002) {
        float n = fbm(vec3(cos(az) * R, sin(az) * R, p.y * .8 + uS * .012) * 1.15 + 7.), wall = exp(-pow((R - Rc - .05 - (n - .5) * .25) / .085, 2.));
        float fall = fract(uS * .06); float sw = az * 2. + 5.2 * log(r + .1) + p.y * 1.6 + uS * .32; float stream = pow(.5 + .5 * cos(sw), 6.) * smoothstep(.38, .72, texture(uN, vec3(r * 1.5 + uS * .09, az * .32, p.y * .5)).r);
        float lit = 1. / (.22 + r * r * 1.5);
        float dens = env * (wall * (.5 + 2. * n) + .10 * n + stream * 4.2 * smoothstep(2.3, .7, r)) * uIn;
        a += dens * .75; c += dens * (vec3(.62, .28, .11) * lit * (wall * .9 + .12) + mix(vec3(.10, .13, .17), vec3(.95, .50, .20), smoothstep(1.6, .4, r)) * stream * (lit * 1.1 + .25));
      }
      return vec4(c, a);
    }
    /* The jets, after HH 212 and HH 47: a narrow beam, and along it shocks that are lumpy, filled, uneven bows, nested
       one behind another with torn wisps trailing; a broad ragged one where each jet runs into the cloud. Marched. */
    float h1(float n){ return fract(sin(n * 91.7) * 437.5); }
    vec3 jet(vec3 ro, vec3 rd){
      if (uJet < .01) return vec3(0.);
      const float RC = .55; float A = dot(rd.xz, rd.xz), B = dot(ro.xz, rd.xz), C = dot(ro.xz, ro.xz) - RC * RC, D = B * B - A * C; if (D <= 0. || A < 1e-4) return vec3(0.);
      float t0 = max((-B - sqrt(D)) / A, 0.), t1 = (-B + sqrt(D)) / A; float len = 2.45 * uJet;
      if (abs(rd.y) > 1e-4) { float a = (-len - .25 - ro.y) / rd.y, b = (len + .25 - ro.y) / rd.y; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); }
      if (t1 <= t0) return vec3(0.);
      const int N = 56; float stp = (t1 - t0) / float(N), t = t0 + stp * jdith(); vec3 sum = vec3(0.);
      for (int i = 0; i < N; i++, t += stp) {
        vec3 p = ro + rd * t; float y = abs(p.y), side = p.y < 0. ? -1. : 1.; if (y < .05 || y > len + .2) continue;
        vec2 w = vec2(sin(y * 5.3 - uS * 1.4 + side), cos(y * 4.1 - uS * 1.1)) * .016 * y; p.xz -= w; float r2 = dot(p.xz, p.xz);
        vec3 q = vec3(p.x, p.y - side * uS * .09, p.z);
        float n1 = texture(uN, q * 2.4 + side * .3).r, n2 = texture(uN, q * 6.5).r, lumps = smoothstep(.40, .72, n1 * .55 + n2 * .45);
        float wd = .013 + .012 * y, core = exp(-r2 / (wd * wd)) * (.55 + .9 * smoothstep(.45, .7, texture(uN, vec3(.3, (y - uS * .2) * 1.7, side * .2)).r));
        float dens = 0.;
        /* knots: each was thrown out at its own moment, with its own size and lean */
        float u_ = y - uS * .11, id = floor(u_ / .34);
        for (int j = 0; j < 2; j++) {
          float k = id + float(j), h = h1(k * 1.37 + 5.), yk = k * .34 + uS * .11 + (h - .5) * .16; if (yk < .18 || yk > len - .1) continue;
          vec2 lean = vec2(h1(k + 11.) - .5, h1(k + 23.) - .5) * .06; vec2 d = p.xz - lean * yk; float rr = dot(d, d);
          float wk = (.046 + .085 * h1(k + 3.) * h1(k + 3.)) * (.6 + .55 * yk);
          float cap = y - (yk - rr / (wk * 1.5) * .55 + (n2 - .5) * .09);
          float shell = exp(-cap * cap / (.0009 + .0016 * h)) * exp(-rr / (wk * wk));
          float wake = cap < 0. ? exp(cap / .11) * exp(-rr / (wk * wk * .7)) * smoothstep(.52, .78, n2) : 0.;
          dens += (shell * (.25 + 2.4 * lumps) + wake * 1.5) * (.35 + 1.1 * h1(k + 41.));
        }
        /* the working surface at the end: a wide torn bow, filled behind with debris */
        float cap = y - (len - r2 * 1.9 + (n1 - .5) * .26 + (n2 - .5) * .10);
        float tip = exp(-cap * cap / .0035) * exp(-r2 / .085) * (.08 + 1.8 * lumps * lumps) + (cap < 0. ? exp(cap / .22) * exp(-r2 / .05) * smoothstep(.56, .80, n2 * .6 + n1 * .4) * .9 : 0.);
        tip *= smoothstep(.25, .6, uJet);
        float fade = smoothstep(.05, .2, y);
        vec3 col = mix(vec3(.50, .82, 1.6), vec3(1.55, .36, .20), smoothstep(.55, 1.7, y));
        sum += (col * (core * 12. + dens * 10.) + mix(vec3(1.35, .34, .18), vec3(.7, .9, 1.2), smoothstep(.12, 0., r2) * .6) * tip * 6.5) * fade * smoothstep(len + .2, len - .05, y - tip * .2) * stp;
      }
      return sum * min(uJet * 1.5, 1.);
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(0.); float tr = 1.;
      float b = dot(ro, rd), h = b * b - dot(ro, ro) + 5.8; float mid = -b, starTr = 1.;
      if (h > 0.) {
        h = sqrt(h); float t0 = max(0., -b - h), t1 = -b + h, j = jdith(); float m = clamp(mid, t0, t1); float n = float(uSteps);
        for (int i = 0; i < uSteps; i++) {
          float x = (float(i) + j) / n * 2. - 1., g = x * (.35 + .65 * x * x), dg = .35 + 1.95 * x * x; float span = g < 0. ? m - t0 : t1 - m, t = m + g * span, w = dg * 2. / n * span;
          vec4 q = dust(ro + rd * t); if (q.a < .001) continue; float a = 1. - exp(-q.a * w); col += tr * q.rgb / q.a * a; tr *= 1. - a; if (t < mid) starTr = tr; if (tr < .015) break;
        }
      }
      col += far(rd) * tr;
      col += jet(ro, rd) * (.45 + .55 * max(tr, starTr));
      col += vec3(1.5, .80, .36) * pin(rd, vec3(0.), .045, 0.) * uGlow * (starTr * .85 + .02);
      o = vec4(col, 1.);
    }`;
  const DEEP = `vec3 far(vec3 rd){ vec3 p = rd * .8; float a = fbm(p + (texture(uN, p * .6).r - .5) * .6), b = fbm(p * 3.1 + .4);
      vec3 c = vec3(.0025, .0035, .007) + mix(vec3(.050, .020, .012), vec3(.010, .034, .048), smoothstep(-.3, .4, rd.y)) * smoothstep(.45, .75, a) * (.4 + 1.2 * b * b);
      vec3 sp = rd * 52.; float hh = fract(sin(dot(floor(sp), vec3(12.9898, 78.233, 37.719))) * 43758.5453); if (hh > .94) c += vec3(.9, .92, 1.) * smoothstep(.20, .02, length(fract(sp) - .5)) * (hh - .94) * 9.; return c; }`;

  /* The young Sun's disc: flat, so the look is simply met with its plane. Rings and gaps as in HL Tauri, a planet in three of
     them, each dragging a spiral wake through the dust. */
  const DISC = `uniform float uGap, uClear, uStar, uFade;
    const vec3 PL = vec3(.60, .98, 1.45);
    float gap(float R, float c, float w){ float x = (R - c) / w; return exp(-x * x * x * x); }
    float lip(float R, float c, float w){ float x = (R - c) / w; return exp(-x * x); }
    float orbit(float r){ return uS * .16 / pow(r, 1.5) + r * 4.7; }
    /* A flared disc seen by the starlight its upper skin scatters (as Webb sees young discs), with the soft uneven rings
       and gaps ALMA finds. The height of that skin gives the light: a slope facing the star is bright, one behind a
       swell or a gap's edge lies in shadow. */
    mat2 turn(){ float a = uS * .045; return mat2(cos(a), sin(a), -sin(a), cos(a)); }
    float surf(float R, float az, float lump){
      float e = R + (lump - .5) * .17 + (.040 * sin(az + 1.3 + R * 2.1) + .024 * sin(az * 3. - R * 4.)) * R;
      float g = 1. - uGap * clamp(.88 * gap(e, .60, .060) + .80 * gap(e, .98, .070) + .92 * gap(e, 1.45, .11) + .35 * gap(e, .36, .030) + .45 * gap(e, 1.93, .060), 0., .95);
      float base = .016 + .100 * R * sqrt(R);
      return base * (.42 + .58 * g) * smoothstep(.115, .17, R + (lump - .5) * .02) * smoothstep(2.45, 1.70, e)
        + uGap * base * (.20 * lip(e, .75, .06) + .17 * lip(e, 1.14, .07) + .19 * lip(e, 1.66, .09)) + .030 * lip(R, .185, .030) + (lump - .5) * base * .42;
    }
    float lumpAt(vec2 x){ vec2 q = turn() * x; return texture(uN, vec3(q * 1.05, .2)).r * .62 + texture(uN, vec3(q * 3.1 + .4, .7)).r * .38; }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = far(rd); float ts = dot(-ro, rd); float starSeen = 1.;
      float ya = .40, t0 = 0., t1 = -1.;
      if (abs(rd.y) > 1e-4) { float a = (ya - ro.y) / rd.y, b = (-ya - ro.y) / rd.y; t0 = max(min(a, b), 0.); t1 = max(a, b); }
      float A = dot(rd.xz, rd.xz), B = dot(ro.xz, rd.xz), D = B * B - A * (dot(ro.xz, ro.xz) - 6.4);
      if (D > 0. && A > 1e-4) { t0 = max(t0, (-B - sqrt(D)) / A); t1 = min(t1, (-B + sqrt(D)) / A); } else t1 = -1.;
      float haze = 0., hazeStar = 0.;
      if (t1 > t0) {
        const int N = 44; float stp = (t1 - t0) / float(N), t = t0 + stp * jdith(), prev = t0; float hit = -1.;
        for (int i = 0; i < N; i++, t += stp) {
          vec3 p = ro + rd * t; float R = length(p.xz); float h = surf(R, atan(p.z, p.x), lumpAt(p.xz));
          if (h > .002 && abs(p.y) < h) { float lo = prev, hi = t; for (int j = 0; j < 5; j++) { float m = (lo + hi) * .5; vec3 pm = ro + rd * m; float Rm = length(pm.xz); if (abs(pm.y) < surf(Rm, atan(pm.z, pm.x), lumpAt(pm.xz))) hi = m; else lo = m; } hit = hi; break; }
          /* a thin haze of small grains stands above the skin */
          float over = max(abs(p.y) - h, 0.); float hz = exp(-over / (.018 + .03 * R)) * smoothstep(2.3, 1.4, R) * smoothstep(.14, .24, R) * stp; haze += hz / (.25 + R * R * 2.5); if (t < ts) hazeStar += hz;
          prev = t;
        }
        if (hit > 0.) {
          vec3 p = ro + rd * hit; float R = length(p.xz), az = atan(p.z, p.x), lump = lumpAt(p.xz);
          float h = surf(R, az, lump), dR = .016, h2 = surf(R + dR, az, lump), graze = (h2 - h) / dR - h / max(R, .12);
          vec2 q = turn() * p.xz; float fine = texture(uN, vec3(q * 7.5, .4)).a, cloud = texture(uN, vec3(q * 2.2 + fine * .12, .9)).r;
          /* the shadow that swells nearer the star throw outward */
          float shade = 1.; for (int j = 1; j <= 4; j++) { float Rs = R * (1. - .11 * float(j)); if (Rs < .14) break; vec2 xs = p.xz * (Rs / R); float hs = surf(Rs, az, lumpAt(xs)); shade *= 1. - .55 * smoothstep(-.004, .016, hs - h * Rs / R - .004); }
          float wake = 0., hole = 0.;
          for (int i = 0; i < 3; i++) {
            float rp = i == 0 ? PL.x : i == 1 ? PL.y : PL.z; float ap = orbit(rp), dr = R - rp; float arm = ap - sign(dr) * 3.6 * pow(abs(dr), .72) / (.45 + rp * .4);
            float da = atan(sin(az - arm), cos(az - arm)) * R; float w = .026 + .085 * abs(dr); wake += exp(-da * da / (w * w)) * exp(-abs(dr) * 2.8) * smoothstep(.02, .09, abs(dr));
            float dp = atan(sin(az - ap), cos(az - ap)) * R; hole += exp(-(dp * dp + dr * dr) / .0018);
          }
          float light = clamp(.16 + max(graze, -.14) * 4.2, .015, 2.2) * shade / (.30 + R * R * 1.15);
          float warm = exp(-R * 1.5);
          vec3 tint = mix(mix(vec3(.55, .24, .105), vec3(.82, .36, .13), smoothstep(.03, .30, warm)), vec3(1.55, 1.0, .55), smoothstep(.25, .75, warm));
          float grain = .62 + .50 * cloud + .42 * (fine - .5) + (lump - .5) * .7;
          vec3 H = normalize(-p); float fwd = .72 + .9 * pow(max(dot(rd, H), 0.), 4.);
          vec3 c = tint * (light * .92 + .065) * grain * fwd * (1. - .75 * hole * uGap);
          /* each planet trails and leads a spiral wave */
          c += tint * wake * uGap * (.55 + .9 * cloud) * .75 / (.45 + R * R);
          /* dust gathers in lopsided arcs */
          c *= 1. + .55 * smoothstep(.55, .85, texture(uN, vec3(q * .75 + .31, .55)).r) - .22;
          c += vec3(1.9, 1.15, .55) * lip(R, .175, .022) * (.45 + 1.2 * cloud) * .8;
          c += vec3(.030, .016, .022) * smoothstep(1.2, .1, light);
          float edge = smoothstep(2.45, 1.75, R + (lump - .5) * .7) * smoothstep(.0015, .012, h);
          float al = edge * mix(1., smoothstep(uClear * 2.2 - .4, uClear * 2.2 + .3, R + (cloud - .5)), step(.001, uClear)) * uFade;
          col = mix(col, c, al); if (hit < ts) starSeen *= 1. - al * .92;
        }
      }
      col += vec3(1.1, .55, .24) * haze * .10 * uFade * (1. - .8 * uClear);
      col += vec3(1.55, 1.0, .55) * pin(rd, vec3(0.), .040, .35) * uStar * (.25 + .75 * starSeen) * exp(-hazeStar * 1.5);
      /* the growing planets: tiny points, lit on the side of the star, each in the gap it has cleared */
      for (int i = 0; i < 3; i++) { float rp = i == 0 ? PL.x : i == 1 ? PL.y : PL.z; float ap = orbit(rp); vec3 P = vec3(cos(ap) * rp, .012, sin(ap) * rp); col += vec3(1.3, .95, .70) * pin(rd, P, .0055, 0.) * .60 * uGap; }
      o = vec4(col, 1.);
    }`;

  /* The star cut open, drawn exactly: the surface where the look meets the ball, the two flat faces where a quarter has been
     taken away. The inner parts are drawn far larger than they are; the film says so. */
  const CUT = `uniform float uR, uFlash, uWave, uCut; uniform sampler3D uC;
    vec3 skin(vec3 n, float mu){
      vec3 w = vec3(texture(uN, n * .7 + uS * .006).r, texture(uN, n * .7 + .4).r, texture(uN, n * .7 + .8).r) - .5; vec4 c = texture(uC, n * .34 + w * .16 + vec3(0., uS * .0035, 0.));
      float f = fbm(n * 2.4 + uS * .008); float l = smoothstep(.0, .55, c.g + (f - .5) * .5) * (.55 + .9 * f) * (1.25 - c.r * .6);
      vec3 col = mix(vec3(.075, .006, .001), vec3(.82, .17, .022), l); col += vec3(.9, .46, .12) * smoothstep(.75, 1.15, l);
      return col * (.20 + .80 * pow(mu, .7));
    }
    vec3 inside(vec3 p){
      float r = length(p) / uR; vec3 u = p / max(length(p), 1e-4); float th = atan(length(p.xz), p.y);
      float n = fbm(p * 2.3 + uS * .02), n2 = fbm(p * 5.5 - uS * .015);
      /* convection: rolls that carry hot gas up and cool gas down */
      float roll = sin(th * 17. + 3.2 * (texture(uN, p * .55 + uS * .012).r - .5) * 4.) * sin(r * 14. - uS * .9 + n * 5.);
      float conv = smoothstep(.46, .54, r + (n - .5) * .06);
      vec3 env = mix(vec3(.10, .006, .001), vec3(.78, .11, .012), clamp(.5 + .55 * roll + (n2 - .5) * 1.3, 0., 1.)) * (.45 + .75 * smoothstep(1., .5, r));
      float rip = .5 + .5 * sin(r * 85. - uS * 1.6 + n * 4.);
      vec3 rad = mix(vec3(1.5, .62, .10), vec3(.92, .32, .035), smoothstep(.2, .5, r)) * (.80 + .26 * rip * n2 + .25 * n);
      vec3 col = mix(rad, env, conv); col = mix(col, vec3(.10, .012, .002), exp(-pow((r - .50 - (n - .5) * .06) / .007, 2.)) * .7);
      float shell = exp(-pow((r - .212 - (n2 - .5) * .018) / .022, 2.)); col = mix(col, vec3(2.6, 1.5, .45), shell * .95);
      float core = smoothstep(.178, .160, r); vec3 he = mix(vec3(1.0, .80, .66), vec3(1.5, 1.45, 1.6), smoothstep(.15, .02, r)) * (.55 + .9 * fbm(p * 9. + uS * .10)) + vec3(4., 3.5, 2.8) * uFlash * smoothstep(.17, 0., r);
      col = mix(col, he, core); col = mix(col, vec3(.30, .06, .01), exp(-pow((r - .176) / .006, 2.)));
      col += vec3(2.8, 2.1, 1.2) * exp(-pow((r - uWave - (n - .5) * .07) / .032, 2.)) * smoothstep(1.02, .9, r) * step(.001, uWave) + vec3(.9, .42, .10) * exp(-pow((r - uWave + .07) / .085, 2.)) * step(.001, uWave);
      col *= 1. - .35 * smoothstep(.96, 1., r); col += vec3(1.2, .45, .10) * exp(-pow((r - .992) / .006, 2.));
      return col;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = far(rd) * .7; float b = dot(ro, rd), c = dot(ro, ro) - uR * uR, h = b * b - c; float miss = sqrt(max(dot(ro, ro) - b * b, 0.));
      float tHit = 1e5; vec3 surf = vec3(0.);
      if (h > 0.) {
        h = sqrt(h); float t0 = -b - h, t1 = -b + h; vec3 p = ro + rd * t0;
        /* the quarter x > 0 and z > 0 is gone */
        bool gone = uCut > .001 && p.x > (1. - uCut) * uR && p.z > (1. - uCut) * uR;
        if (!gone) { tHit = t0; vec3 n = p / uR; surf = skin(n, max(dot(n, -rd), 0.)); }
        else {
          float o2 = (1. - uCut) * uR;
          /* leave the removed block through one of its faces, or through the ball */
          float tx = rd.x < 0. ? (o2 - ro.x) / rd.x : 1e5, tz = rd.z < 0. ? (o2 - ro.z) / rd.z : 1e5; float te = min(tx, tz);
          if (te < t1) { vec3 q = ro + rd * te; tHit = te; surf = inside(q); float edge = tx < tz ? q.z - o2 : q.x - o2; surf *= (tx < tz ? .82 : 1.08) * (.72 + .28 * smoothstep(0., .12, edge)); }
          else { vec3 q = ro + rd * t1; vec3 n = q / uR; tHit = t1; surf = skin(n, max(dot(-n, -rd), 0.)) * .35 + vec3(.05, .006, 0.); }
        }
        col = surf;
      }
      float x = miss / uR;
      if (tHit > 9e4) { vec3 q = ro - rd * b; float an = fbm(normalize(q) * 1.3 + vec3(0., 0., x * .3 - uS * .03)); col += vec3(.55, .12, .018) * exp(-(x - 1.) * 11.) * (.35 + 1.4 * an) + vec3(.16, .028, .006) * exp(-(x - 1.) * 2.8) * an; }
      /* the flash seen from outside: a thin bright ball running outwards */
      if (uWave > .9) { float rw = (uWave) * uR; float z = 1. - pow(miss / rw, 2.); float g = fbm(rd * 9. + uS * .1); col += vec3(1.5, .85, .40) * (z > 0. ? min(.10 / sqrt(z + .012), .75) : .5 * exp(-(miss - rw) * 14.)) * smoothstep(2.3, 1.1, uWave) * (.4 + 1.2 * g); }
      /* light of the core shining through the gas in front */
      float g = exp(-miss * miss / (uR * uR * .030)); col += vec3(1.4, .80, .40) * g * uFlash * .9;
      o = vec4(col, 1.);
    }`;

  /* The planetary nebula: blue-green gas inside, a ragged red-orange ring around the waist, two thin lobes along the axis and
     faint older shells far outside. */
  const NEB = `uniform float uR, uK; uniform vec3 uAx;
    vec4 neb(vec3 p){
      vec3 q = p / uR; float h = dot(q, uAx); vec3 side = q - uAx * h; float rad = length(side), r = length(q);
      vec3 wq = q + (vec3(texture(uN, q * .55).r, texture(uN, q * .55 + .37).r, texture(uN, q * .55 + .71).r) - .5) * .42;
      float n = fbm(wq * 1.35), f = ridge(wq * 1.1 + n * .4), fine = texture(uN, wq * 4.6 - vec3(uS * .012)).r;
      float rw = length(vec2(rad, h)) ; vec3 dirn = side / max(rad, 1e-4);
      float spoke = smoothstep(.36, .70, texture(uN, dirn * 1.55 + rw * .12).r);
      float hw = dot(wq, uAx), radw = length(wq - uAx * hw);
      float tor = length(vec2(radw - .80 * (1. - .4 * hw * hw), hw * .80));
      float rim = exp(-pow(tor / .095, 2.)) * (.12 + 1.8 * smoothstep(.48, .80, f) * (.3 + spoke) + .5 * fine * fine);
      float inner = smoothstep(.14, .42, rw) * smoothstep(.90, .64, length(vec2(radw, hw * 1.15)));
      float lobe = length(vec2(radw * 1.55, (abs(hw) - .70) * 1.05)); float wall = exp(-pow((lobe - .74) / .075, 2.)) * smoothstep(.12, .45, abs(h));
      float body = smoothstep(.80, .35, lobe) * smoothstep(.2, .5, abs(h));
      float ray = smoothstep(.42, .72, texture(uN, dirn * 3.1 + vec3(h * .4)).r) * exp(-pow((rw - 1.10) / .20, 2.));
      float halo = exp(-pow((r - 1.34 - (n - .5) * .20) / .060, 2.)) + .7 * exp(-pow((r - 1.66 - (n - .5) * .30) / .075, 2.));
      vec3 c = vec3(0.);
      c += mix(vec3(.0, .20, .40), vec3(.01, .46, .24), smoothstep(.40, .62, n)) * inner * (.04 + 11. * pow(max(f - .55, 0.), 2.) + 2.6 * pow(max(n - .45, 0.), 1.3)) * .95;
      c += vec3(.05, .16, .85) * inner * smoothstep(.62, .25, rw) * (.12 + .45 * n);
      c += mix(vec3(1.25, .10, .055), vec3(1.15, .55, .10), smoothstep(.84, .70, radw + (n - .5) * .3)) * rim * .80;
      c += mix(vec3(.02, .34, .42), vec3(.80, .10, .12), smoothstep(.90, 1.30, r)) * (wall * (.3 + 3.6 * f * f * f * f) + body * .08 * n);
      c += vec3(.36, .055, .085) * halo * smoothstep(.40, .72, f) * .55 + vec3(.30, .06, .04) * ray * (.10 + f * f);
      return vec4(c * vec3(1., 1., 1.), rim * .55);
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(0.); float tr = 1.; float Rm = uR * 1.95; float b = dot(ro, rd), h = b * b - dot(ro, ro) + Rm * Rm;
      if (h > 0. && uK > .001) {
        h = sqrt(h); float t0 = max(0., -b - h), t1 = -b + h, dt = (t1 - t0) / float(uSteps); float t = t0 + dt * jdith();
        for (int i = 0; i < uSteps; i++) { vec4 g = neb(ro + rd * t); float w = dt / uR; col += tr * g.rgb * w * 1.30 * uK; tr *= exp(-g.a * w * 1.6 * uK); t += dt; }
      }
      col += far(rd) * tr;
      o = vec4(col, 1.);
    }`;

  const REMAINS = `uniform float uK, uR;
    vec3 sheet(vec3 ro, vec3 rd, float R, float seed){
      float b = dot(ro, rd), h = b * b - dot(ro, ro) + R * R; if (h <= 0.) return vec3(0.); h = sqrt(h); vec3 c = vec3(0.);
      for (int i = 0; i < 2; i++) { float t = -b + (i == 0 ? -h : h); if (t < 0.) continue; vec3 p = (ro + rd * t) / R;
        vec3 q = p + (vec3(texture(uN, p * .6 + seed).r, texture(uN, p * .6 + seed + .37).r, texture(uN, p * .6 + seed + .71).r) - .5) * .35;
        float n = fbm(q * 1.1 + seed + vec3(0., uS * .002, 0.)), m = fbm(q * 3.2 + seed), f = pow(ridge(q * 2.1 + n * .5 + seed), 7.), f2 = pow(ridge(q * 5.3 + m * .4), 8.);
        float patch_ = smoothstep(.42, .66, n); float graze = min(R / (h + .12 * R), 2.6);
        vec3 tone = mix(vec3(.02, .17, .20), vec3(.42, .07, .045), smoothstep(.40, .62, texture(uN, q * .45 + seed).r));
        c += tone * patch_ * (.10 + .6 * m * m + 1.7 * f + .8 * f2) * graze * .5; }
      return c;
    }
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = far(rd) * .75;
      col += (sheet(ro, rd, uR, .13) + sheet(ro, rd, uR * 1.55, .57) * .6) * uK;
      o = vec4(col, 1.);
    }`;

  /* SKY-227: scenes from the baked volumes (tools/films/bake-sun-disc, -nebula). */
  /* protostar: envelope and cavity walls as before; the disc is the baked volume, with the shadows its dust throws */
  const PROTO2 = "uniform sampler3D uV;\n" + (() => {
    const i = PROTO.indexOf("      /* disc: bright"), j = PROTO.indexOf("      /* envelope and the walls");
    return PROTO.slice(0, i) + `      /* disc: density and starlight computed once (tools/films/bake-sun-disc.py); the system turns slowly */
      if (R < 2.35 && y < 1.15) {
        float an = -uS * .035; vec3 q = p; q.xz = mat2(cos(an), sin(an), -sin(an), cos(an)) * p.xz;
        vec3 wq = q + (vec3(texture(uN, q * 1.4).r, texture(uN, q * 1.4 + .37).r, texture(uN, q * 1.4 + .71).r) - .5) * .06;
        vec2 v_ = texture(uV, wq / vec3(4.8, 2.4, 4.8) + .5).rg;
        if (v_.r > .012) {
          float det = texture(uN, q * 5.3 + vec3(0., uS * .014, 0.)).r;
          float dens = -log(max(1. - v_.r, .004)) / .55 * clamp(1. + (det - .5) * 1.9, .05, 2.4) * 6.5 * smoothstep(2.35, 1.7, R);
          float L = v_.g * v_.g;
          vec3 lit = mix(vec3(.20, .30, .50), mix(vec3(1.05, .46, .15), vec3(1.8, 1.2, .66), smoothstep(.9, .15, r)), smoothstep(2.1, .7, r));
          a += dens; c += dens * (lit * L * L / (.22 + r * r * 1.1) + vec3(.006, .0018, .001));
        }
      }
` + PROTO.slice(j);
  })();

  /* planetary nebula: emission of [O III], H-alpha with [N II], He II and the neutral dust, computed once */
  const NEB2 = `uniform float uR, uK; uniform vec3 uAx; uniform sampler3D uV;
    void main(){
      vec3 rd = ray(), ro = uCam; vec3 col = vec3(0.); float tr = 1.; float Rm = uR * 1.9; float b = dot(ro, rd), h = b * b - dot(ro, ro) + Rm * Rm;
      if (h > 0. && uK > .001) {
        h = sqrt(h); float t0 = max(0., -b - h), t1 = -b + h, dt = (t1 - t0) / float(uSteps); float t = t0 + dt * jdith();
        vec3 Z = uAx, X = normalize(cross(vec3(0., 1., 0.), Z)), Y = cross(Z, X); mat3 M = transpose(mat3(X, Y, Z));
        for (int i = 0; i < uSteps; i++) {
          vec3 q = M * (ro + rd * t) / uR; t += dt; float r = length(q);
          vec3 wq = q + (vec3(texture(uN, q * 1.1).r, texture(uN, q * 1.1 + .37).r, texture(uN, q * 1.1 + .71).r) - .5) * .09;
          vec4 v_ = texture(uV, wq / 3.8 + .5); v_ *= v_;
          if (v_.r + v_.g + v_.b + v_.a < .0004) continue;
          vec3 dir = q / max(r, 1e-3);
          float fine = texture(uN, wq * 5.2 - vec3(uS * .006)).r, spoke = texture(uN, dir * 2.6 + r * .18).r, thread = texture(uN, wq * 2.7 + .2).g;
          float grain = clamp(.25 + 2.6 * fine * fine + 1.1 * thread * thread * thread, 0., 2.6), ray_ = .45 + 1.6 * smoothstep(.32, .72, spoke);
          vec3 c = vec3(.008, .55, .50) * v_.r * (.25 + .85 * grain)
                 + mix(vec3(1.05, .075, .035), vec3(1.10, .40, .06), smoothstep(.10, .60, v_.g) * fine) * v_.g * grain * ray_ * 1.35
                 + vec3(.035, .11, .85) * v_.b * (.35 + .65 * grain);
          float w = dt / uR;
          col += tr * c * w * 1.05 * uK; tr *= exp(-v_.a * w * 3.0 * min(uK, 1.) * grain);
        }
      }
      col += far(rd) * tr;
      o = vec4(col, 1.);
    }`;

  /* draws one of the pictures above into its own small target, sharper than the kit's gas buffer, and lays it over the sky */
  class Volume {
    constructor(low) {
      this.on = true; this.low = low; this.steps = low ? 30 : K.tier === 2 ? 68 : 46; this.cur = null; this.warm = null; this.rt = null; this.c = new T.Camera();
      const common = { uN: U(K.noiseBlock()), uCam: U(V3()), uX: U(V3()), uY: U(V3()), uZ: U(V3()), uT: U(0), uS: U(0), uSteps: U(28), uJit: U(0) };
      /* res: share of the full picture; k: share of the step budget */
      const make = (body, u, res, k) => { const uni = Object.assign({}, common, u), m = mat({ depthTest: false, depthWrite: false, uniforms: uni, vertexShader: FULL, fragmentShader: NOISE + RAY + body }), s = new T.Scene(); s.add(full(m)); return { s, u: uni, res, k }; };
      this.kinds = {
        cloud: make(CLOUD, { uDim: U(1) }, low ? 0.55 : 0.72, 1.25),
        proto: make(DEEP + PROTO, { uJet: U(1), uIn: U(1), uGlow: U(1) }, low ? 0.6 : 0.75, 1),
        disc: make(DEEP + DISC, { uGap: U(1), uClear: U(0), uStar: U(1), uFade: U(1) }, low ? 0.75 : 0.95, 1),
        cut: make(DEEP + CUT, { uR: U(1), uFlash: U(0), uWave: U(0), uCut: U(1), uC: U(cellBlock()) }, low ? 0.75 : 0.95, 1),
        remains: make(DEEP + REMAINS, { uK: U(1), uR: U(12) }, low ? 0.75 : 0.95, 1),
        neb: make(DEEP + NEB, { uR: U(1), uK: U(1), uAx: U(V3(0, 0, 1)) }, low ? 0.6 : 0.78, 1),
      };
      /* the baked versions take over as soon as their volumes are in */
      const over = (name, vol, body, extra, res, k) => { const b = want(vol), x = make(body, Object.assign({ uV: b.t }, extra), res, k); x.ok = b.ok; this.kinds[name].hd = x; };
      over("proto", "sun-disc", DEEP + PROTO2, { uJet: U(1), uIn: U(1), uGlow: U(1) }, low ? 0.6 : 0.8, 1.15);
      over("neb", "nebula-sun", DEEP + NEB2, { uR: U(1), uK: U(1), uAx: U(V3(0, 0, 1)) }, low ? 0.6 : 0.8, 1.25);
      this.none = new T.DataTexture(new Uint8Array(4), 1, 1); this.none.needsUpdate = true; this.lay = { uPic: U(null), uPic2: U(null), uMix: U(0) }; this.over = new T.Scene(); this.over.add(full(mat(Object.assign({ depthTest: false, uniforms: this.lay, vertexShader: FULL, fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic, uPic2; uniform float uMix; void main(){ o = texture(uPic, v); if (uMix > 0.) o = mix(o, texture(uPic2, v), uMix); }" }, OVER))));
    }
    /* while a baked volume is arriving both pictures are drawn and the new one fades in over the old */
    show(name, o) {
      const base = name ? this.kinds[name] : null, hd = base && base.hd && base.hd.ok.value > 0 ? base.hd : null;
      this.cur = hd && hd.ok.value >= 1 ? hd : base; this.next = hd && this.cur === base ? hd : null;
      for (const kind of [this.cur, this.next]) if (kind && o) for (const k in o) { const u = kind.u[k]; if (o[k] && o[k].isVector3) u.value.copy(o[k]); else u.value = o[k]; }
      this.on = !!this.cur || !this.warmed;
    }
    draw(r, cam, rt) {
      if (!this.warmed) { this.warmed = true; r.setRenderTarget(rt); for (const k in this.kinds) { r.compile(this.kinds[k].s, this.c); if (this.kinds[k].hd) r.compile(this.kinds[k].hd.s, this.c); } if (this.warm) for (const s of this.warm) r.compile(s, cam); r.compile(this.over, this.c); }
      const k = this.cur; if (!k) { this.lay.uPic.value = this.none; this.lay.uMix.value = 0; return; }
      const full_ = rt.width / (this.low ? 0.34 : 0.45), w = Math.max(2, Math.round(full_ * k.res)), h = Math.max(2, Math.round(w * rt.height / rt.width));
      const target = (name) => { let t = this[name]; if (!t) t = this[name] = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false }); else if (t.width !== w || t.height !== h) t.setSize(w, h); return t; };
      const paint = (kind, to) => { const u = kind.u, e = cam.matrixWorld.elements, f = Math.tan(cam.fov * Math.PI / 360); u.uCam.value.setFromMatrixPosition(cam.matrixWorld); u.uX.value.set(e[0], e[1], e[2]).multiplyScalar(f * cam.aspect); u.uY.value.set(e[4], e[5], e[6]).multiplyScalar(f); u.uZ.value.set(-e[8], -e[9], -e[10]); u.uSteps.value = Math.max(18, Math.round(this.steps * kind.k)); u.uJit.value = K.jitter ? K.jitter() : 0; r.setRenderTarget(to); r.render(kind.s, this.c); return to.texture; };
      this.lay.uPic.value = paint(k, target("rt")); this.lay.uMix.value = 0;
      if (this.next) { this.lay.uPic2.value = paint(this.next, target("rt2")); this.lay.uMix.value = this.next.ok.value; }
    }
  }

  /* ---------------------------------------------------------------- balls of gas ------------------------------- */
  const BALL_VS = "out vec3 p, n, e; void main(){ p = normalize(position); n = normalize(mat3(modelMatrix) * position); vec4 w = modelMatrix * vec4(position, 1.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
  const ball = (seg, m) => new T.Mesh(new T.SphereGeometry(1, seg, Math.round(seg * 0.66)), m);

  /* the Sun today, in the colour the SDO telescope gives its extreme ultraviolet: grains, bright active regions, dark
     filaments, a coronal hole. Directions are in the Sun's own frame (+z towards the camera of this shot). */
  function dirLL(lat, lon) { const a = lat * Math.PI / 180, o = lon * Math.PI / 180; return V3(Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)); }
  const REG = [[18, -28, 0.17], [-20, 24, 0.14], [10, 74, 0.15], [-14, -84, 0.16], [-34, -40, 0.08], [30, 52, 0.09]].map((r) => ({ d: dirLL(r[0], r[1]), s: r[2] }));
  const FIL = [[-6, -62, 8, -30, 0.05], [-38, 4, -30, 46, -0.07], [34, -2, 26, 30, 0.06], [2, 36, 30, 72, -0.04]].map((f) => ({ a: dirLL(f[0], f[1]), b: dirLL(f[2], f[3]), bend: f[4] }));
  /* Where a region's spots lie: x east, y north from its centre, in units of the half width of the spot picture */
  const SPOT = [[0, 1.0], [1, 0.72], [2, 0.8], [3, 0.6]];
  function sunBall(low) {
    const gran = want("sun-gran", { repeat: true }), spots = picture("sun-spots");
    const u = { uN: U(K.noiseBlock()), uC: U(cellBlock()), uS: U(0), uK: U(1), uReg: U(REG.map((r) => new T.Vector4(r.d.x, r.d.y, r.d.z, r.s))), uFA: U(FIL.map((f) => new T.Vector4(f.a.x, f.a.y, f.a.z, f.bend))), uFB: U(FIL.map((f) => f.b)), uFlare: U(0),
      uG: gran.t, uHaveG: gran.ok, uP: spots.t, uHaveP: spots.ok, uVis: U(0), uOld: U(0) };
    const m = mat({ uniforms: u, vertexShader: BALL_VS, fragmentShader: NOISE + `in vec3 p, n, e; out vec4 o; uniform sampler3D uC, uG; uniform sampler2D uP; uniform float uS, uK, uFlare, uVis, uHaveG, uHaveP, uOld; uniform vec4 uReg[6], uFA[4]; uniform vec3 uFB[4];
      vec3 euv(float x){ vec3 c = mix(vec3(.018, .003, .000), vec3(.26, .060, .004), smoothstep(0., .34, x)); c = mix(c, vec3(.82, .31, .020), smoothstep(.28, .64, x)); c = mix(c, vec3(1.55, .84, .12), smoothstep(.6, 1.05, x)); return mix(c, vec3(3.2, 2.5, 1.15), smoothstep(1.05, 1.9, x)); }
      /* the visible surface, in the warm tint of the solar telescopes */
      vec3 white(float x){ vec3 c = mix(vec3(.010, .0012, .0), vec3(.20, .030, .001), smoothstep(.02, .30, x)); c = mix(c, vec3(.70, .19, .008), smoothstep(.28, .62, x)); c = mix(c, vec3(1.22, .55, .045), smoothstep(.62, .98, x)); return mix(c, vec3(2.0, 1.45, .50), smoothstep(.98, 1.45, x)); }
      vec3 h3(vec2 c){ vec3 q = fract(vec3(c.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      float mean_ = .62;
      /* the granulation tile laid without repeats: three copies, each shifted, turned and late by its own amount, mixed
         on a triangle grid; the contrast is kept in the overlaps */
      float tile(vec2 uv, float tm){
        vec2 sk = vec2(uv.x - uv.y * .57735, uv.y * 1.15470) * 1.7; vec2 i = floor(sk), f = fract(sk); vec3 w; vec2 a, b, c;
        if (f.x + f.y < 1.) { w = vec3(1. - f.x - f.y, f.x, f.y); a = i; b = i + vec2(1., 0.); c = i + vec2(0., 1.); } else { w = vec3(f.x + f.y - 1., 1. - f.x, 1. - f.y); a = i + 1.; b = i + vec2(0., 1.); c = i + vec2(1., 0.); }
        w = w * w * w * w * w; w /= w.x + w.y + w.z; vec2 dx = dFdx(uv), dy = dFdy(uv); float sum = 0.;
        for (int k = 0; k < 3; k++) { vec3 h = h3(k == 0 ? a : k == 1 ? b : c); float an = h.z * 6.2831853; mat2 R = mat2(cos(an), sin(an), -sin(an), cos(an)); float wk = k == 0 ? w.x : k == 1 ? w.y : w.z;
          if (wk > .004) sum += wk * (textureGrad(uG, vec3(R * uv + h.xy, tm + h.x * 7.), vec3(R * dx, 0.), vec3(R * dy, 0.)).r - mean_); }
        return sum / length(w) + mean_;
      }
      float granules(vec3 q, float tm, float sz){
        vec3 w = pow(abs(q), vec3(16.)); w /= w.x + w.y + w.z; float g = 0.;
        if (w.x > .02) g += w.x * tile(q.zy / sz, tm); else g += w.x * mean_;
        if (w.y > .02) g += w.y * tile(q.xz / sz + 3.7, tm); else g += w.y * mean_;
        if (w.z > .02) g += w.z * tile(q.xy / sz + 9.1, tm); else g += w.z * mean_;
        return g;
      }
      /* the colours SDO gives its 171 and 193 angstrom pictures: black, bronze, gold, then almost white */
      vec3 aia(float x){ x = max(.36 + (x - .37) * 1.22, 0.); vec3 c = mix(vec3(.0022, .0005, .0001), vec3(.060, .016, .0010), smoothstep(0., .30, x)); c = mix(c, vec3(.50, .185, .004), smoothstep(.24, .66, x)); c = mix(c, vec3(1.30, .66, .030), smoothstep(.62, 1.15, x)); return mix(c, vec3(3.0, 2.8, 2.0), smoothstep(1.10, 2.1, x)); }
      /* noise whose grains stay one to three pixels wide at any distance: two octaves, the finer taking over */
      float grain(vec3 q){ float e = clamp(log2(1. / (16. * 2.6 * max(length(fwidth(q)), 1e-6))), -1., 11.), i = floor(e), f = e - i;
        float a = texture(uN, q * exp2(i) + .13).a, b = texture(uN, q.zxy * exp2(i + 1.) + .57).a; return .5 + (mix(a, b, f) - .5) / sqrt((1. - f) * (1. - f) + f * f); }
      void main(){
        vec3 q = normalize(p); float mu = clamp(dot(normalize(n), normalize(e)), 0., 1.);
        vec3 w = vec3(texture(uN, q * 1.6 + uS * .006).r, texture(uN, q * 1.6 + .4).r, texture(uN, q * 1.6 + .8).r) - .5;
        vec3 w2 = vec3(texture(uN, q * 6. + .2).r, texture(uN, q * 6. + .5 - uS * .004).r, texture(uN, q * 6. + .9).r) - .5;
        float broad = fbm(q * .8 + .6 + w * .2), mid = fbm(q * 3.1 + w * .25 + uS * .003), g1 = grain(q);
        /* the baked spot groups */
        float spotI = 1., cover = 0., plage = 0.; vec3 sq = q + w * .012;
        if (uHaveP > .001) for (int i = 0; i < 4; i++) {
          vec3 d = uReg[i].xyz; float half_ = uReg[i].w * (i == 0 ? .52 : i == 1 ? .42 : .46); if (dot(q, d) < cos(half_ * 1.5)) continue;
          vec3 east = normalize(cross(vec3(0., 1., 0.), d)), north = cross(d, east); vec2 c = vec2(dot(q - d, east), dot(q - d, north)) / half_; if (i == 1 || i == 3) c.x = -c.x;
          if (max(abs(c.x), abs(c.y)) < 1.) { vec3 s = texture(uP, c * .5 + .5).rgb; spotI = mix(spotI, s.r * 1.25, s.g * uHaveP); cover = max(cover, s.g * uHaveP); plage = max(plage, s.b * uHaveP); }
        }
        float px = length(fwidth(q)) / .019, see = (1. - smoothstep(.035, .16, px)) * uHaveG * smoothstep(.07, .50, mu);
        vec3 col = vec3(0.);
        if (uVis < .999) {
          /* the million degree gas: a dim, finely mottled quiet Sun. Short bright strands, swept about, and bright points */
          vec3 sw = q + w * .05 + w2 * .035;
          float fib = texture(uN, sw * vec3(5.5, 8.5, 5.5) + w2 * .9).a, fib2 = texture(uN, sw.yzx * 17. + w2 * 1.6).a;
          float x = .34 + (broad - .5) * .55 + (mid - .5) * .50 + (fib - .5) * .42 + (fib2 - .5) * .26 + (g1 - .5) * .42;
          x += smoothstep(.74, .93, texture(uN, q * 9. + .31).a) * smoothstep(.45, .7, mid) * (.55 + g1) * .8;
          /* coronal holes over both poles, uneven, where only small points are left */
          float ch = smoothstep(.66, .90, abs(q.y) + (mid - .5) * .55 + (broad - .5) * .35); x *= 1. - .74 * ch;
          x += ch * smoothstep(.80, .95, texture(uN, q * 14.).a) * .5;
          /* active regions: many thin loops from one polarity to the other, bright moss at their feet */
          for (int i = 0; i < 6; i++) {
            vec3 d = uReg[i].xyz; float R = uReg[i].w * 1.25; if (dot(q, d) < cos(R * 2.6)) continue;
            vec3 east = normalize(cross(vec3(0., 1., 0.), d)), north = cross(d, east);
            vec2 c = vec2(dot(q - d, east), dot(q - d, north)) / R + w2.xy * .22;
            vec2 a_ = c + vec2(.5, 0.), b_ = c - vec2(.5, 0.); float da = dot(a_, a_), db = dot(b_, b_), env = exp(-dot(c, c) * .75);
            /* the angle seen from the two poles is the same all along one loop */
            float phi = atan(c.y, b_.x) - atan(c.y, a_.x);
            float th = texture(uN, vec3(cos(phi) * 1.25, sin(phi) * 1.25, float(i) * .17 + uS * .004 + length(c) * .08)).a;
            float th2 = texture(uN, vec3(cos(phi) * 2.9 + .4, sin(phi) * 2.9, float(i) * .29)).a;
            float loops_ = pow(smoothstep(.36, .82, th * .6 + th2 * .4), 2.);
            float feet = exp(-da * 9.) + exp(-db * 9.);
            x += env * (.10 + 1.05 * loops_ + .30 * (g1 - .5)) + feet * (.35 + 1.5 * g1 * g1) * .75;
            if (i == 2) x += uFlare * exp(-dot(c, c) * 3.) * 2.6;
          }
          /* filaments: thin ragged dark threads with barbs */
          float dark = 0.;
          for (int i = 0; i < 4; i++) { vec3 a = uFA[i].xyz, b = uFB[i]; vec3 ab = b - a; float h = clamp(dot(q - a, ab) / dot(ab, ab), 0., 1.); vec3 c = normalize(a + ab * h); vec3 side = normalize(cross(c, ab)); c += side * (uFA[i].w * sin(h * 3.14159) + (texture(uN, vec3(h * 1.3, float(i) * .27, .2)).r - .5) * .10); float d = length(q - normalize(c) + w2 * .022); float wd = .016 * sin(h * 3.14159) * (.4 + 1.3 * fib2) + .003; dark = max(dark, smoothstep(wd * 2.1, wd * .2, d)); }
          x = max(x, 0.) * (1. - dark * (.62 + .5 * (g1 - .5))) * mix(1., clamp(spotI, .3, 1.), cover * .7);
          /* thin hot gas adds up along the line of sight: the limb is brighter than the middle */
          x *= 1. + .50 * pow(1. - mu, 2.) * (1. - .6 * ch);
          col = aia(x) + vec3(.34, .145, .008) * pow(1. - mu, 3.5) * (1. - .7 * ch) * (.6 + .8 * g1);
        }
        if (uVis > .001) {
          float ga = mean_; if (see > .001 && uOld < .5) ga = granules(q, uS / 17., .0235);
          float I = .80 + (ga - mean_) * 1.22 * see + (1. - see) * ((g1 - .5) * .085);
          /* supergranulation only as a faint unevenness, never as lines */
          I *= 1. + (texture(uN, q * 4.2 + w * .2).r - .5) * .06 + (mid - .5) * .05;
          /* faculae: small bright specks round the groups and here and there, seen best toward the limb */
          float speck = smoothstep(.58, .82, grain(q * 1.37 + .4));
          float fac = clamp(plage + smoothstep(.55, .75, mid) * .4, 0., 1.) * speck;
          I += fac * (.05 + .62 * (1. - mu) * (1. - mu)) * (1. - cover);
          I = mix(I, spotI * (.92 + (ga - mean_) * .10), cover);
          I += uFlare * exp(-pow(length(q - uReg[2].xyz) / (uReg[2].w * .35), 2.)) * 1.2;
          if (uOld > .001) {
            /* an ageing, swelling star: far bigger cells, soft edged, and no sharp lanes */
            vec3 qo = q + w2 * .10 + w * .08;
            float c1 = texture(uN, qo * 2.1 + uS * .006).r, c2 = texture(uN, qo.yzx * 4.6 - uS * .008).r;
            float Io = .82 + (c1 - .5) * .42 + (c2 - .5) * .22 + (g1 - .5) * .06;
            I = mix(I, Io + (c1 - .5) * .40 + (c2 - .5) * .16 - .04, uOld);
          }
          /* limb darkening of the Sun, stronger in blue than in red (Neckel and Labs) */
          float ld = .30 + .93 * mu - .23 * mu * mu;
          vec3 v = white(I) * vec3(mix(ld, 1., .12), ld, ld * ld);
          /* inside a spot: one brown gold, darker to almost black, so that the penumbra does not turn orange */
          v = mix(v, vec3(1.22, .57, .062) * pow(clamp(I, 0., 1.3), 1.9) * vec3(mix(ld, 1., .12), ld, ld * ld), cover * (1. - uOld));
          v *= mix(vec3(1.), vec3(1.02, .80, .60) * (.45 + .55 * mu), uOld);
          col = mix(col, v, uVis);
        }
        o = vec4(col * uK, 1.);
      }` });
    const mesh = ball(low ? 160 : 256, m); mesh.u = u; return mesh;
  }

  /* a swollen, cool giant: a few huge convection cells from a star-in-a-box run (tools/films/bake-sun-giant.py), with
     finer boiling inside them, strongly darker towards a soft edge; it stays round to within a few per cent */
  function giantBall(low) {
    const sim = want("sun-giant", { repeat: true });
    const u = { uN: U(K.noiseBlock()), uC: U(cellBlock()), uS: U(0), uK: U(1), uLump: U(1), uV: sim.t, uHave: sim.ok, uNear: U(0) };
    const m = mat({ transparent: true, uniforms: u, vertexShader: `uniform sampler3D uN; uniform float uS, uLump; out vec3 p, n, e;
      void main(){ vec3 q = normalize(position); float a = texture(uN, q * .28 + vec3(uS * .004, 0., 0.)).r - .5, b = texture(uN, q * .7 - vec3(0., uS * .006, 0.) + .3).r - .5;
        float r = 1. + clamp(a * .07 + b * .028, -.032, .032) * uLump; p = q; vec4 w = modelMatrix * vec4(q * r, 1.); n = normalize(mat3(modelMatrix) * q); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: NOISE + `in vec3 p, n, e; out vec4 o; uniform sampler3D uC, uV; uniform float uS, uK, uHave, uNear;
      /* the run on a map of longitude and latitude; time is the third direction */
      float cell(vec3 q, float tm){ return textureLod(uV, vec3(atan(q.x, q.z) / 6.2831853 + .5, .5 - asin(clamp(q.y, -1., 1.)) / 3.14159265, tm), 0.).r; }
      /* the run, seen through the star's own deep soft atmosphere: blurred, so that only the great blobs are left */
      float soft(vec3 q, float tm, float r){ vec3 a = normalize(cross(q, vec3(.31, .91, .27))), b = cross(q, a);
        return cell(q, tm) * .28 + (cell(normalize(q + a * r), tm) + cell(normalize(q - a * r), tm) + cell(normalize(q + b * r), tm) + cell(normalize(q - b * r), tm)) * .18; }
      void main(){ vec3 q = normalize(p); float mu = clamp(dot(normalize(n), normalize(e)), 0., 1.);
        vec3 w = vec3(texture(uN, q * .55 + uS * .006).r, texture(uN, q * .55 + .4 - uS * .005).r, texture(uN, q * .55 + .8).r) - .5;
        vec3 w2 = vec3(texture(uN, q * 1.7 + uS * .008).r, texture(uN, q * 1.7 + .4).r, texture(uN, q * 1.7 + .8 - uS * .007).r) - .5;
        float m1 = texture(uN, q * 1.15 + w * .5 + uS * .004).r, m2 = texture(uN, q * 2.7 + w2 * .6 - uS * .006).r, m3 = texture(uN, q * 8. + w2 + uS * .01).r;
        float l;
        vec4 big = texture(uC, q * .20 + w * .075 + vec3(uS * .0011, uS * .0024, 0.));
        l = .34 + .36 * exp(-big.r * big.r * 2.2) + (m1 - .5) * .55 + (m2 - .5) * .24 + (m3 - .5) * .07;
        if (uHave > .001) {
          float a = soft(normalize(q + w * .10 + w2 * .05), uS / 80., .075), b = soft(normalize(q.zxy * vec3(1., -1., 1.) + w2 * .12), uS / 46. + .37, .055);
          l = mix(l, .50 + (a - .52) * .78 + (b - .52) * .46 + (m1 - .5) * .34 + (m2 - .5) * .20 + (m3 - .5) * .07, uHave);
        }
        /* close by, the blobs keep their weight: more contrast and a second, smaller size of cloudiness */
        l = .55 + (l - .55) * (1. + .55 * uNear) + uNear * (texture(uN, q * 4.3 + w2 * .9 - uS * .006).r - .5) * .26;
        vec3 col = mix(vec3(.17, .016, .002), vec3(.62, .095, .008), smoothstep(.10, .48, l)); col = mix(col, vec3(1.28, .34, .026), smoothstep(.42, .72, l)); col = mix(col, vec3(2.05, .88, .15), smoothstep(.66, 1.02, l));
        /* limb: dimmer and redder, then a warm haze of molecules lit from inside, with no hard edge */
        col *= mix(.30, .30, uNear) + mix(.70, .95, uNear) * pow(mu, mix(.62, .9, uNear)); col = mix(col * vec3(1., .62, .50), col, smoothstep(0., .6, mu));
        col += vec3(.62, .115, .012) * pow(1. - mu, 2.6) * (.55 + .9 * m2) * (1. - .55 * uNear);
        o = vec4(col * uK, smoothstep(.0, mix(.55, .72, uNear), mu + w2.x * .30 * uNear + (m2 - .5) * .12 * uNear + w2.x * .06)); }` });
    /* the extended molecular layer and the dust plumes round the limb, by how close each sight line passes the centre */
    const halo = mat(Object.assign({ side: T.BackSide, uniforms: u, vertexShader: `out vec3 wp; out float Rs; out mat3 toBall; void main(){ vec4 w = modelMatrix * vec4(position * 1.55, 1.); wp = w.xyz; Rs = length(modelMatrix[0].xyz); toBall = transpose(mat3(modelMatrix) / Rs); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: NOISE + `in vec3 wp; in float Rs; in mat3 toBall; out vec4 o; uniform float uS, uK, uNear; uniform mat4 modelMatrix, projectionMatrix;
      void main(){ vec3 c = modelMatrix[3].xyz, rd = normalize(wp - cameraPosition), oc = c - cameraPosition; float tm = dot(oc, rd); if (tm <= 0.) discard; vec3 cl = rd * tm - oc; float b = length(cl) / Rs;
        float h = b - 1.; if (h < -.22 || h > .55) discard;
        /* the haze has the depth of the star's near side: it lies over the star's own edge, and nearer things still hide it */
        { vec4 at = projectionMatrix * viewMatrix * vec4(cameraPosition + rd * max(tm - sqrt(max(1.14 - b * b, 0.)) * Rs, .05), 1.); gl_FragDepth = clamp(at.z / at.w * .5 + .5, 0., 1.); } vec3 d = toBall * normalize(cl);
        vec3 w = vec3(texture(uN, d * 1.6 + uS * .006).r, texture(uN, d * 1.6 + .4).r, texture(uN, d * 1.6 + .8).r) - .5;
        float out_ = max(h, 0.), m = texture(uN, d * 3.2 + w * .8 + vec3(0., uS * .01, 0.)).r;
        float mol = exp(-out_ / ((.028 + .05 * smoothstep(.35, .7, m)) * (1. - .30 * uNear))) * smoothstep(-.05, .0, h);
        /* over the edge itself the same gas, thinning inwards and unevenly */
        float rim = exp(-abs(h + (m - .5) * .045) / (h < 0. ? .05 : .045)) * (.55 + .9 * m) * (1. - .75 * uNear);
        float wide = exp(-out_ / mix(.16, .065, uNear)) * smoothstep(-.02, .02, h);
        vec3 glow = vec3(.78, .14, .014) * mol * mix(.45 + 1.1 * m, 1.05, uNear * .6) * (1. - .75 * uNear) + vec3(.62, .135, .016) * rim * mix(.35, 1., uNear) + vec3(.20, .030, .004) * wide * mix(.4 + 1.2 * m, .9, uNear);
        /* plumes: here and there gas has been thrown far out and has made dust, lumpy, moving outward */
        float where_ = smoothstep(.50, .72, texture(uN, d * 1.25 + .2 + uS * .002).r);
        float lump = fbm(d * 3.0 + w * 1.4 + vec3(out_ * 2.6 - uS * .03)), dens = where_ * smoothstep(.40, .74, lump) * exp(-out_ / .24) * smoothstep(.01, .09, h) * smoothstep(.55, .35, h);
        dens *= mix(1., exp(-out_ / .09) * .14, uNear); float al = clamp(dens * 1.5, 0., .72);
        vec3 dust = mix(vec3(.55, .13, .022), vec3(.075, .020, .008), smoothstep(.1, .7, al)) * (1.15 - out_ * 1.4);
        float fade = uK * smoothstep(.55, .40, h);
        float cover = al + (1. - al) * .42 * uNear * smoothstep(-.20, -.01, h) * smoothstep(.10, -.01, h);
        o = vec4((glow * (1. - al) + dust * al) * fade, cover * fade); }` }, OVER));
    const mesh = ball(low ? 96 : 160, m); mesh.u = u; const air = ball(48, halo); air.renderOrder = 2; mesh.add(air); return mesh;
  }

  /* what is left: a small smooth ball */
  function dwarfBall() {
    const u = { uN: U(K.noiseBlock()), uS: U(0), uC: U(V3(1, 1, 1)), uK: U(1) };
    const m = mat({ uniforms: u, vertexShader: BALL_VS, fragmentShader: NOISE + `in vec3 p, n, e; out vec4 o; uniform vec3 uC; uniform float uS, uK;
      void main(){ vec3 q = normalize(p); float mu = clamp(dot(normalize(n), normalize(e)), 0., 1.), a = atan(q.x, q.z) + uS * .05; float r = length(q.xz); vec3 t = vec3(r * sin(a), q.y, r * cos(a));
        float f = fbm(t * 1.3) - .5, g = fbm(t * 4. + uS * .012) - .5, k = texture(uN, t * 11. - uS * .015).r - .5; float l = .13 + .87 * pow(mu, .85);
        vec3 c = uC * (1. + f * .55 + g * .28 + k * .12) * l; c = mix(c * vec3(.62, .76, 1.12), c, smoothstep(0., .8, mu)); c += (uC * .5 + .5) * pow(mu, 5.) * .16; o = vec4(c * uK, 1.); }` });
    const mesh = ball(96, m); mesh.u = u; return mesh;
  }

  /* ---------------------------------------------------------------- flat glows ------------------------------- */
  const BILL = "uniform float uSize; out vec2 v; void main(){ v = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize; gl_Position = projectionMatrix * c; }";
  function billboard(uniforms, fs, size, o) { const u = Object.assign({ uN: U(K.noiseBlock()), uSize: U(size), uC: U(V3(1, 1, 1)), uK: U(1), uS: U(0) }, uniforms), m = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ uniforms: u, vertexShader: BILL, fragmentShader: NOISE + "in vec2 v; out vec4 o; uniform vec3 uC; uniform float uK, uS, uSize;" + fs }, ADD, o))); m.frustumCulled = false; m.u = u; return m; }
  /* soft round glow; uRing > 0 draws a thin expanding ring instead */
  const glow = (o) => billboard({ uRing: U(0) }, `uniform float uRing; void main(){ float r = length(v); if (r > 1.) discard; float a = uRing > 0. ? exp(-pow((r - uRing) / .045, 2.)) * (1. - uRing) : exp(-r * r * 60.) * 2.5 + .12 / (r * r * 9. + .12) * (1. - r); o = vec4(uC * a * uK * smoothstep(1., .7, r), 1.); }`, 1, o);
  /* a cross-dissolve: just before this mesh (drawn last) the same scene is drawn once more, from another camera and
     with the other view's settings, into a picture that is then laid over the first with weight uK */
  function dissolve() {
    const u = { uN: U(K.noiseBlock()), uK: U(0), uPic: U(null) }, keep = new T.Color();
    const m = new T.Mesh(new T.PlaneGeometry(2, 2), mat(Object.assign({ uniforms: u, depthTest: false, vertexShader: "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic; uniform float uK; void main(){ o = vec4(texture(uPic, v).rgb * uK, uK); }" }, OVER)));
    m.frustumCulled = false; m.renderOrder = 20; m.u = u; let rt = null;
    /* m.other = { cam, enter, leave } is given by the film each frame it is wanted */
    m.onBeforeRender = (R, scene) => {
      const main = R.getRenderTarget(), o = m.other; if (!o || !main) return;
      if (!rt) rt = new T.WebGLRenderTarget(main.width, main.height, { type: main.texture.type, samples: main.samples });
      else if (rt.width !== main.width || rt.height !== main.height) rt.setSize(main.width, main.height);
      const auto = R.autoClear, alpha = R.getClearAlpha(); R.getClearColor(keep);
      m.visible = false; o.enter(); R.autoClear = true; R.setClearColor(0, 0); R.setRenderTarget(rt); R.state.buffers.depth.setMask(true); R.render(scene, o.cam);   /* the mask first: what was drawn last left it off, and the clear would keep old depths */
      o.leave(); m.visible = true; R.autoClear = auto; R.setClearColor(keep, alpha); R.setRenderTarget(main); u.uPic.value = rt.texture;
    };
    return m;
  }
  /* the air around a star: uR is the star's radius as a share of the square */
  const halo = () => billboard({ uFall: U(9) }, `uniform float uFall; void main(){ float R = 1. / 3.2, r = length(v) / R; if (r < .80 || r > 3.2) discard; vec2 d = normalize(v); float n = fbm(vec3(d * .8, r * .16 - uS * .02)), n2 = fbm(vec3(d * 1.25, r * .55 - uS * .035));
      float x = max(r - .96, 0.); float a = exp(-x * uFall) * (.55 + .8 * n2 * n2) + .22 * exp(-x * 2.1) * smoothstep(.35, .75, n); o = vec4(uC * a * uK * smoothstep(.80, .99, r) * smoothstep(3.2, 2.0, r), 1.); }`, 3.2);
  /* the corona of today's Sun: helmet streamers that narrow to thin stalks, fine rays, short plumes over the poles */
  const corona = () => { const pic = picture("sun-corona"); return billboard({ uPic: pic.t, uHave: pic.ok }, `uniform sampler2D uPic; uniform float uHave; void main(){ float r = length(v) * uSize; if (r < .97 || r > uSize) discard; float a = atan(v.y, v.x); float x = r - 1.;
      float bend = (texture(uN, vec3(r * .22 - uS * .006, a * .35, .1)).r - .5) * .34; float st = 0.; float rays = 0.;
      vec2 dd = vec2(cos(a + bend * x), sin(a + bend * x));
      for (int i = 0; i < 11; i++) { float fi = float(i), h1 = fract(sin(fi * 12.9898 + 4.1) * 43758.5453), h2 = fract(sin(fi * 78.233 + 1.7) * 24634.6345), h3 = fract(sin(fi * 39.425 + 2.9) * 14375.85);
        float c = (fi + h1 * 1.6) * .5712 ; float wd = .025 + .17 * h2 * h2; float d = atan(sin(a + bend * x * (.5 + h3) - c), cos(a + bend * x * (.5 + h3) - c)) / (wd * (1. + x * .5)); rays += exp(-d * d) * (.18 + .75 * h3 * h3) * exp(-x * (1.2 + 4.5 * h1)) * (.7 + .6 * texture(uN, vec3(dd * 1.7, r * .2 - uS * .015)).r); }
      for (int i = 0; i < 4; i++) { float c = i == 0 ? .12 : i == 1 ? 2.72 : i == 2 ? 3.62 : -.62; float wd = (i == 3 ? .16 : .30) / (1. + x * 2.6) + .035; float d = atan(sin(a + bend * x - c), cos(a + bend * x - c)); st += exp(-d * d / (wd * wd)) * (i == 3 ? .6 : 1.) * (.55 + .45 * exp(-pow((abs(d) - wd * .8) / (wd * .35), 2.))); }
      float polar = smoothstep(.6, .95, abs(sin(a))) * smoothstep(.40, .80, texture(uN, vec3(a * 1.9, .2, uS * .01)).r);
      float I = exp(-x * 8.5) * .55 + st * exp(-x * 1.35) * (.36 + .2 * rays) * smoothstep(0., .12, x) + polar * exp(-x * 5.5) * .12 + rays * .30 * smoothstep(0., .08, x) + exp(-x * 2.4) * .06;
      o = vec4(uC * I * uK * smoothstep(.97, 1.01, r) * smoothstep(uSize, uSize * .65, r), 1.);
      /* the baked corona takes over as it arrives */
      if (uHave > .001) { vec2 c = v * uSize / 6.8 + .5; float flow = texture(uN, vec3(normalize(v) * 2.4, r * .35 - uS * .03)).r; float J = texture(uPic, c).r; J *= J;
        o.rgb = mix(o.rgb, uC * uK * (J * (.55 + .9 * flow) * 1.15 + exp(-x * 11.) * .30) * smoothstep(.97, 1.01, r) * smoothstep(uSize, uSize * .65, r), uHave); } }`, 3.4); };

  /* the molecular layer above the giant's surface and the dust it throws off: a few uneven plumes (as VLTI and ALMA
     see around Betelgeuse and R Doradus) that drift outwards and dim what lies behind them; the star has radius 1 */
  const shells = () => billboard({}, `void main(){ float r = length(v) * 3.4; if (r < .86 || r > 3.4) discard; vec2 d = normalize(v); float a = atan(v.y, v.x);
      vec2 p = v * 3.4; vec2 w = vec2(texture(uN, vec3(p * .45, uS * .007)).r, texture(uN, vec3(p * .45 + .5, -uS * .006)).r) - .5; vec2 q = p + w * .55; float rq = length(q); vec2 dq = q / max(rq, 1e-3);
      /* molecules: a mottled skin just above the surface */
      float mol = exp(-pow((r - 1.04 - w.x * .12) / .10, 2.)) * smoothstep(.30, .72, fbm(vec3(q * 1.7, uS * .02)));
      vec3 c = vec3(.50, .070, .010) * mol * .65 + vec3(.20, .030, .006) * exp(-max(r - 1., 0.) * 3.2) * (.4 + fbm(vec3(dq * 1.1, rq * .5 - uS * .03)));
      /* plumes: where the surface has thrown gas, seen as clumps that move out */
      float where_ = smoothstep(.46, .70, texture(uN, vec3(dq * .62, uS * .0025 + .2)).r);
      float clump = fbm(vec3(dq * 1.6, rq * .62 - uS * .035)), fine = ridge(vec3(q * 1.5 - dq * uS * .05, .4));
      float dens = where_ * smoothstep(.42, .70, clump) * (.45 + 1.1 * fine * fine) * smoothstep(.98, 1.22, rq) * smoothstep(3.0, 1.5, rq);
      float al = clamp(dens * 1.5, 0., .80);
      vec3 dust = mix(vec3(.30, .075, .018), vec3(.035, .012, .008), smoothstep(.15, .9, al)) * (1.5 / (rq * rq));
      float fade = uK * smoothstep(3.4, 2.7, r) * smoothstep(.86, 1., r);
      o = vec4((c * (1. - al) + dust * al) * fade, al * fade); }`, 3.4, OVER);

  /* ---------------------------------------------------------------- ribbons: loops, spicules, wakes -------------- */
  function strip(seg, n) {
    const g = new T.InstancedBufferGeometry(), pos = new Float32Array((seg + 1) * 6), idx = []; for (let i = 0; i <= seg; i++) pos.set([i / seg, -1, 0, i / seg, 1, 0], i * 6); for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.instanceCount = n; return g;
  }
  const RIB_FS = NOISE + `in vec3 c; in float u, side, seed, amp; out vec4 o; uniform float uS, uK, uRun; void main(){ float x = max(1. - side * side, 0.); float flow = texture(uN, vec3(u * 1.4 - uS * uRun * (.6 + .8 * fract(seed * 7.)) + seed, seed * 3.7, .3)).r; float blob = smoothstep(.38, .80, flow); o = vec4(clamp(c, 0., 4.) * x * x * clamp(amp, 0., 4.) * (.75 + 1.3 * blob) * uK, 1.); }`;
  /* The magnetic field of the spot groups as a potential field: under each group a pair of opposite magnetic charges
     (and a few weaker ones around them), plus the weak field of the whole Sun. Field lines are traced from the positive
     feet until they come down again; gas glows along them. Returns rows of SAMPLES points (x, y, z, height). */
  const SAMPLES = 48;
  function fieldLines(low) {
    const r = rng(41), Q = [], feet = [];
    REG.forEach((g, i) => {
      const east = V3(0, 1, 0).cross(g.d).normalize(), north = g.d.clone().cross(east).normalize(), half = g.s * 0.40, q = g.s * g.s;
      const limb = i === 2 || i === 3, e = limb ? north.clone().multiplyScalar(0.82).addScaledVector(east, 0.57).normalize() : east, no = limb ? east.clone().multiplyScalar(0.82).addScaledVector(north, -0.57).normalize() : north;
      const put = (x, y, k, depth) => { const d = g.d.clone().addScaledVector(e, x).addScaledVector(no, y).normalize(); Q.push({ p: d.multiplyScalar(1 - depth), q: k * q }); };
      for (const side of [1, -1]) { put(side * half, side * half * 0.15, side, half * 0.8); for (let k = 0; k < 3; k++) put(side * half * (0.5 + r()), (r() - 0.5) * half * 2.2, side * 0.18 * r(), half * 0.4); }
      feet.push({ d: g.d, e, no, half, s: g.s, i });
    });
    const B = (p, o) => {
      let x = 0, y = 0, z = 0;
      for (const c of Q) { const dx = p.x - c.p.x, dy = p.y - c.p.y, dz = p.z - c.p.z, d2 = dx * dx + dy * dy + dz * dz, k = c.q / (d2 * Math.sqrt(d2)); x += dx * k; y += dy * k; z += dz * k; }
      const l = p.length(), my = p.y / l, k = 0.0016 / (l * l * l); x += k * 3 * my * p.x / l; y += k * (3 * my * p.y / l - 1); z += k * 3 * my * p.z / l;
      return o.set(x, y, z).normalize();
    };
    const lines = [], v = V3(), m = V3();
    for (const f of feet) {
      const n = Math.round((f.i < 4 ? 120 : 36) * (low ? 0.6 : 1));
      for (let k = 0; k < n; k++) {
        const a = r() * 6.2832, rad = f.half * 0.75 * Math.sqrt(r());
        const p = f.d.clone().addScaledVector(f.e, f.half * 0.9 + Math.cos(a) * rad).addScaledVector(f.no, f.half * 0.15 + Math.sin(a) * rad * 1.3).normalize().multiplyScalar(1.001);
        const pts = [p.clone()]; const step = f.s * 0.022;
        for (let j = 0; j < 220; j++) { B(p, v); m.copy(p).addScaledVector(v, step * 0.5); B(m, v); p.addScaledVector(v, step); pts.push(p.clone()); if (p.length() < 1 || p.length() > 1.55) break; }
        if (pts.length < 8) continue;
        const open_ = p.length() > 1.5, len = pts.length - 1;
        if (open_ && r() > 0.25) continue;
        const row = new Float32Array(SAMPLES * 4);
        for (let j = 0; j < SAMPLES; j++) { const x = j / (SAMPLES - 1) * len, i0 = Math.min(len - 1, x | 0), c = pts[i0].clone().lerp(pts[i0 + 1], x - i0); row.set([c.x, c.y, c.z, Math.max(0, c.length() - 1)], j * 4); }
        lines.push({ row, open: open_, a: (open_ ? 0.22 : 0.3 + 1.2 * r() * r()), w: f.s * (0.008 + 0.016 * r() * r()), seed: r() });
      }
    }
    return lines;
  }
  /* loops along the field lines, and the rope of the eruption (uFlare lifts it, opens it and tears its ends loose) */
  function loops(low) {
    const r = rng(43), lines = fieldLines(low), list = [];
    const nL = lines.length, data = new Float32Array(SAMPLES * nL * 4);
    lines.forEach((l, i) => data.set(l.row, i * SAMPLES * 4));
    const tex = new T.DataTexture(data, SAMPLES, nL, T.RGBAFormat, T.FloatType); tex.needsUpdate = true;
    /* each line is a bundle: many very thin strands of differing height, tilt, width and brightness */
    lines.forEach((l, i) => { for (let k = 0; k < (low ? 3 : 6); k++) { const br = r(); list.push({ a: V3(i, 0, 0), b: V3((r() - .5), (r() - .5), (r() - .5)).multiplyScalar(k ? .012 + .035 * r() * r() : 0), h: k ? .65 + .75 * r() : 1, w: l.w * (.12 + .5 * r() * r()), flag: -1, amp: l.a * (.22 + 1.9 * br * br * br), seed: r() }); } });
    const g2 = REG[2], e1 = V3(0, 1, 0).cross(g2.d).normalize(), n1 = g2.d.clone().cross(e1).normalize(), e2 = n1.clone().multiplyScalar(0.82).addScaledVector(e1, 0.57).normalize(), n2 = e1.clone().multiplyScalar(0.82).addScaledVector(n1, -0.57).normalize();
    const foot = (x, y) => g2.d.clone().addScaledVector(e2, x).addScaledVector(n2, y).normalize();
    /* the rope: five braids of thin strands twisted round one another; cool dark gas lies between the bright, and a
       thin bright front runs ahead of it (flag 2), as the 304 angstrom films show eruptions */
    const rope = low ? 150 : 320, dark = [];
    for (let k = 0; k < rope; k++) { const thick = r(), braid = k % 5; list.push({ a: foot(-.15 - .05 * r() - .02 * (braid % 3), (r() - .5) * .07), b: foot(.15 + .05 * r() + .02 * (braid % 2), .04 + (r() - .5) * .07), h: 0.14 + 0.025 * braid + .03 * r(), w: 0.0007 + .0042 * thick * thick * thick, flag: 1, amp: 0.10 + 1.0 * r() * r() * r(), seed: (braid + .8 * r()) / 5 }); }
    for (let k = 0; k < (low ? 40 : 90); k++) list.push({ a: foot(-.19 - .07 * r(), (r() - .5) * .09), b: foot(.19 + .07 * r(), .04 + (r() - .5) * .09), h: 0.285 + .035 * r() * r(), w: .0008 + .0030 * r() * r(), flag: 2, amp: .10 + .8 * r() * r(), seed: r() });
    for (let k = 0; k < (low ? 40 : 80); k++) { const braid = k % 5; dark.push({ a: foot(-.15 - .05 * r(), (r() - .5) * .06), b: foot(.15 + .05 * r(), .04 + (r() - .5) * .06), h: 0.13 + 0.025 * braid + .03 * r(), w: .0016 + .0045 * r() * r(), flag: 3, amp: .5 + .5 * r(), seed: (braid + .8 * r()) / 5 }); }
    const ribbons = (list) => { const n = list.length, g = strip(low ? 32 : 40, n), A = new Float32Array(n * 3), Bb = new Float32Array(n * 3), H = new Float32Array(n * 4), M = new Float32Array(n);
      list.forEach((l, i) => { A.set([l.a.x, l.a.y, l.a.z], i * 3); Bb.set([l.b.x, l.b.y, l.b.z], i * 3); H.set([l.h, l.w, l.flag, l.seed], i * 4); M[i] = l.amp; });
      g.setAttribute("aA", new T.InstancedBufferAttribute(A, 3)); g.setAttribute("aB", new T.InstancedBufferAttribute(Bb, 3)); g.setAttribute("aH", new T.InstancedBufferAttribute(H, 4)); g.setAttribute("aM", new T.InstancedBufferAttribute(M, 1)); return g; };
    const u = { uN: U(K.noiseBlock()), uS: U(0), uK: U(1), uRun: U(0.22), uFlare: U(0), uL: U(tex), uThin: U(1) };
    const vs = `in vec3 aA, aB; in vec4 aH; in float aM; uniform float uFlare, uS, uThin; uniform sampler2D uL; out vec3 c; out float u, side, seed, amp;
      vec3 at(float t){
        if (aH.z < 0.) { float x = clamp(t, 0., 1.) * ${SAMPLES - 1}.; int i = int(min(x, ${SAMPLES - 2}.)), row = int(aA.x + .5); vec3 p = mix(texelFetch(uL, ivec2(i, row), 0).xyz, texelFetch(uL, ivec2(i + 1, row), 0).xyz, x - float(i)); float l_ = length(p); p *= (1. + (l_ - 1.) * aH.x) / l_; return p + aB * sin(3.14159265 * clamp(t, 0., 1.)) * (.35 + 3. * max(l_ - 1., 0.)); }
        float fl = uFlare; float s = max(sin(3.14159265 * t), 0.); float x = t - .11 * sin(6.2831853 * t); vec3 nn = normalize(mix(aA, aB, x)); float grow = aH.z > 1.5 && aH.z < 2.5 ? 1.7 : .65; vec3 d = nn * (.996 + aH.x * (1. + fl * grow) * pow(s, .75) * (1. + .03 * sin(uS * .7 + aH.w * 40.)));
        vec3 ax = normalize(aB - aA), sd = cross(ax, normalize(aA + aB)), up = normalize(aA + aB);
        float front = step(1.5, aH.z) * step(aH.z, 2.5), braid = floor(aH.w * 5.), own = fract(aH.w * 41.);
        /* five braids wound round the common axis, each strand a little off its braid */
        float ph = t * (10. + 4. * fl) + braid * 1.2566 - uS * .35; float rad = (.016 + .050 * fl) * pow(max(s, 0.), .5) * (1. - front);
        float ph2 = t * 23. + own * 6.2831853 - uS * .5; float rad2 = (.004 + .016 * fract(aH.w * 7.)) * (.5 + fl) * pow(max(s, 0.), .4);
        d += (sd * cos(ph) + up * sin(ph)) * rad + (sd * cos(ph2) + up * sin(ph2)) * rad2 + up * (fl * fl * s * .04) + ax * (t - .5) * s * fl * fl * (.18 + .5 * front) + ax * sin(6.2831853 * t + braid * 1.3 + own) * fl * (1. - fl) * .06; return d; }
      void main(){ u = position.x; side = position.y; seed = aH.w; float isRope = step(.5, aH.z), fl = isRope * uFlare; vec3 p = at(u), q = at(min(u + .012, 1.)); if (u > .98) q = p + (p - at(u - .012));
        vec4 P = modelViewMatrix * vec4(p, 1.), Q = modelViewMatrix * vec4(q, 1.); vec3 tg = normalize(Q.xyz - P.xyz + 1e-6); vec3 s = normalize(cross(tg, normalize(P.xyz)));
        float wd = aH.y * (1. + fl * (aH.z > 1.5 && aH.z < 2.5 ? -.35 : .8)) * mix(1., uThin, 1. - .5 * isRope) * length(modelMatrix[0].xyz); P.xyz += s * side * wd;
        float h = length(p) - 1.; float footK = exp(-max(h, 0.) * 38.);
        /* clots of gas drain down both legs from the top */
        float clot = pow(fract(abs(u - .5) * 2.6 - uS * (.09 + .09 * fract(seed * 13.)) + seed * 7.), 7.);
        c = mix(vec3(1.35, .46, .040), vec3(2.6, 1.7, .55), footK); amp = aM * (.26 + .9 * footK + 1.5 * clot * (1. - isRope)) * smoothstep(.0, .05, u) * smoothstep(1., .95, u);
        if (isRope > .5) { float e = min(u, 1. - u); float cut = smoothstep(.93, 1., uFlare) * (.06 + .16 * fract(aH.w * 29.)); float torn = smoothstep(.93, .97, uFlare) * (1. - smoothstep(cut, cut + .14, e));
          float front = step(1.5, aH.z) * step(aH.z, 2.5);
          float knot = smoothstep(.45, .75, fract(sin(floor(u * 14. - uS * .8 + aH.w * 31.) * 91.7 + aH.w * 57.) * 437.5));
          c = mix(vec3(1.9, .40, .03), vec3(3.2, 2.0, .65), max(max(footK, front * .8), step(.84, fract(aH.w * 13.))));
          amp = aM * (.35 + .8 * footK + .7 * knot) * (1. + .8 * step(.001, uFlare)) * mix(1., smoothstep(.04, .3, uFlare), front) * (1. - .55 * smoothstep(.85, 1., uFlare)) * (1. - torn) * smoothstep(.02, .2, uFlare + .12); }
        if (aH.z > 2.5) amp = aM;
        gl_Position = projectionMatrix * P; }`;
    const m = mat(Object.assign({ side: T.DoubleSide, uniforms: u, vertexShader: vs, fragmentShader: RIB_FS }, ADD));
    
    const bright = new T.Mesh(ribbons(list), m); bright.frustumCulled = false;
    const cool = new T.Mesh(ribbons(dark), mat(Object.assign({ side: T.DoubleSide, uniforms: u, vertexShader: vs, fragmentShader: "in float u, side, seed, amp; out vec4 o; uniform float uK, uS, uFlare; void main(){ float x = max(1. - side * side, 0.); float a = clamp(x * amp * smoothstep(.0, .12, u) * smoothstep(1., .88, u) * smoothstep(.03, .3, uFlare) * (1. - smoothstep(.8, 1., uFlare)) * (.55 + .45 * sin(u * 37. + seed * 90. - uS)), 0., .9) * uK; o = vec4(vec3(.055, .008, .001) * a, a); }" }, OVER)));
    cool.frustumCulled = false; cool.renderOrder = 1;
    const mesh = new T.Group(); mesh.add(bright, cool); mesh.u = u; return mesh;
  }
  /* the chromosphere: a thin uneven fringe of short spicules, standing all over and showing where the look grazes */
  function spicules(low) {
    const n = low ? 9000 : 16000, r = rng(5), g = strip(3, n), D = new Float32Array(n * 3), H = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z), d = [q * Math.cos(a), z, q * Math.sin(a)]; D.set(d, i * 3); const patch = clamp(0.55 + 1.5 * noise(d[0] * 5, d[1] * 5, d[2] * 5), 0.15, 1.4); H.set([(0.014 + 0.032 * r() * r()) * patch, (r() - .5) * 2, (r() - .5) * 2, r()], i * 4); }
    g.setAttribute("aD", new T.InstancedBufferAttribute(D, 3)); g.setAttribute("aH", new T.InstancedBufferAttribute(H, 4));
    const u = { uN: U(K.noiseBlock()), uS: U(0), uK: U(1) };
    const m = mat(Object.assign({ side: T.DoubleSide, uniforms: u, vertexShader: `in vec3 aD; in vec4 aH; uniform float uS; out float u, side, amp;
      void main(){ u = position.x; side = position.y; vec3 t1 = normalize(cross(aD, vec3(.37, .91, .18))), t2 = cross(aD, t1); float life = fract(uS * (.05 + .05 * aH.w) + aH.w * 9.);
        float h = aH.x * (.45 + .55 * sin(3.14159 * life)); vec3 p = aD * (.996 + h * u) + (t1 * aH.y + t2 * aH.z) * h * u * .7; vec4 P = modelViewMatrix * vec4(p, 1.); vec3 d = normalize(mat3(modelViewMatrix) * aD); vec3 s = normalize(cross(d, normalize(P.xyz)));
        P.xyz += s * side * .0046 * (1. - u * .7) * length(modelMatrix[0].xyz); float edge = 1. - abs(dot(d, normalize(P.xyz))); amp = smoothstep(.76, .96, edge); gl_Position = projectionMatrix * P; }`,
      fragmentShader: "in float u, side, amp; out vec4 o; uniform float uK; void main(){ o = vec4(vec3(1.0, .33, .028) * max(1. - side * side, 0.) * clamp(1. - u, 0., 1.) * clamp(amp, 0., 1.) * uK, 1.); }" }, ADD));
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.u = u; return mesh;
  }
  /* a glowing wake: set(fn) gives the path, fn(f) = point for f from 0 (head) to 1 (tail) */
  function trail(seg) {
    const g = new T.BufferGeometry(), n = seg + 1, P = new Float32Array(n * 6), Tg = new Float32Array(n * 6), S = new Float32Array(n * 4), idx = [];
    for (let i = 0; i < n; i++) S.set([i / seg, -1, i / seg, 1], i * 4); for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("aT", new T.BufferAttribute(Tg, 3)); g.setAttribute("aS", new T.BufferAttribute(S, 2)); g.setIndex(idx);
    const u = { uN: U(K.noiseBlock()), uS: U(0), uK: U(1), uRun: U(0.6), uW: U(0.03), uC: U(V3(2, .8, .2)) };
    const m = mat(Object.assign({ side: T.DoubleSide, uniforms: u, vertexShader: `in vec3 aT; in vec2 aS; uniform float uW; uniform vec3 uC; out vec3 c; out float u, side, seed, amp;
      void main(){ u = aS.x; side = aS.y; seed = .31; vec4 P = modelViewMatrix * vec4(position, 1.); vec3 tg = normalize(mat3(modelViewMatrix) * aT); vec3 s = normalize(cross(tg, normalize(P.xyz))); P.xyz += s * side * uW * (.35 + 2.0 * u); c = mix(uC * 1.5, uC * vec3(.7, .3, .2), u); amp = pow(1. - u, 1.5) * smoothstep(0., .04, u); gl_Position = projectionMatrix * P; }`, fragmentShader: RIB_FS }, ADD));
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.u = u;
    const a = V3(), b = V3();
    mesh.set = (fn) => { for (let i = 0; i < n; i++) { const f = i / seg; fn(f, a); fn(f + 0.01, b); b.sub(a); for (let k = 0; k < 2; k++) { a.toArray(P, i * 6 + k * 3); b.toArray(Tg, i * 6 + k * 3); } } g.attributes.position.needsUpdate = true; g.attributes.aT.needsUpdate = true; };
    return mesh;
  }

  /* ---------------------------------------------------------------- rocks ------------------------------- */
  function rockGeo(seed) {
    const g = new T.SphereGeometry(1, 40, 28), p = g.attributes.position, r = rng(seed), v = V3(), craters = Array.from({ length: 9 }, () => ({ d: V3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(), s: 0.18 + 0.45 * r() * r() })), sq = [1, 0.62 + 0.25 * r(), 0.75 + 0.2 * r()];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); const x = v.x, y = v.y, z = v.z;
      let h = 1 + 0.55 * noise(x * 1.4 + seed, y * 1.4, z * 1.4) + 0.24 * noise(x * 3.3, y * 3.3 + seed, z * 3.3) + 0.08 * noise(x * 7, y * 7, z * 7 + seed);
      for (const c of craters) { const d = v.distanceTo(c.d) / c.s; if (d < 1.3) h += c.s * (d < 1 ? (d * d - 1) * 0.28 : 0) + c.s * 0.07 * Math.exp(-Math.pow((d - 1) / 0.16, 2)); }
      p.setXYZ(i, x * h * sq[0], y * h * sq[1], z * h * sq[2]);
    }
    g.computeVertexNormals(); return g;
  }
  let stonesData = null;
  function stoneModels(low) {
    return stonesData || (stonesData = (async () => {
      const DATA = "./assets/films/data/", get = async (f, how) => { const r = await fetch(DATA + f); if (!r.ok) throw Error(f + " " + r.status); return r[how](); };
      const map = (name) => new Promise((ok, no) => new T.TextureLoader().load(DATA + name + ".webp", (t) => { const max = low ? 512 : 1024; if (t.image.width > max) { const c = document.createElement("canvas"); c.width = c.height = max; c.getContext("2d").drawImage(t.image, 0, 0, max, max); t.image = c; } t.anisotropy = 4; t.needsUpdate = true; ok(t); }, undefined, no));
      try {
        const [info, bin, nm, ao] = await Promise.all([get("earth-models.json", "json"), get("earth-models.bin", "arrayBuffer"), map("earth-rocks-n"), map("earth-rocks-ao")]);
        const geo = info.meshes.filter((m) => /^rock\d/.test(m.name)).map((m) => {
          const g = new T.BufferGeometry(), p = new Int16Array(bin, m.pos, m.verts * 3), n = new Int8Array(bin, m.nor, m.verts * 4), uv = new Uint16Array(bin, m.uv, m.verts * 2), nn = new Float32Array(m.verts * 3);
          for (let i = 0; i < m.verts; i++) for (let k = 0; k < 3; k++) nn[i * 3 + k] = n[i * 4 + k] / 127;
          g.setAttribute("position", new T.BufferAttribute(Float32Array.from(p, (x) => x * m.scale), 3)); g.setAttribute("normal", new T.BufferAttribute(nn, 3)); g.setAttribute("uv", new T.BufferAttribute(Float32Array.from(uv, (x) => x / 65535), 2)); g.setIndex(new T.BufferAttribute(new Uint16Array(bin, m.idx, m.indices), 1)); return g;
        });
        if (!geo.length) throw Error("no rocks"); return { geo, nm, ao };
      } catch (e) { console.info("sun film: own rocks (" + e.message + ")"); return { geo: [rockGeo(3), rockGeo(11), rockGeo(29)], nm: null, ao: null }; }
    })());
  }
  /* list: [{p: [x, y, z] in the camera's own frame, s: size, w: spin}]; lit from the side by the star, hazier far off */
  function rocks(list, data) {
    const u = { uN: U(K.noiseBlock()), uStar: U(V3()), uK: U(1), uNm: U(data.nm), uAo: U(data.ao), uMaps: U(data.nm ? 1 : 0) };
    const m = mat({ uniforms: u, vertexShader: "out vec3 n, w, q; out vec2 vU; out mat3 vM; void main(){ q = position; vU = uv; mat4 m = modelMatrix * instanceMatrix; vM = mat3(normalize(m[0].xyz), normalize(m[1].xyz), normalize(m[2].xyz)); vec4 p = m * vec4(position, 1.); w = p.xyz; n = vM * normal; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: NOISE + `in vec3 n, w, q; in vec2 vU; in mat3 vM; out vec4 o; uniform sampler2D uNm, uAo; uniform vec3 uStar; uniform float uK, uMaps;
      void main(){ vec3 N = normalize(n); float ao = 1.; if (uMaps > .5) { N = normalize(vM * (texture(uNm, vU).xyz * 2. - 1.)); ao = pow(texture(uAo, vU).r, 2.2); }
        vec3 V = normalize(cameraPosition - w), S = normalize(uStar - w); vec3 side = S - V * dot(S, V); vec3 L = normalize(normalize(side + vec3(0., .001, 0.)) + V * .12);
        float a = fbm(q * .6 + .2), b = texture(uN, q * 2.4).b; N = normalize(N + (vec3(texture(uN, q * 4.6).b, texture(uN, q * 4.6 + .4).b, texture(uN, q * 4.6 + .7).b) - .5) * .45);
        float nl = dot(N, L); float d = smoothstep(-.12, 1., nl); d *= sqrt(d);
        vec3 alb = mix(vec3(.030, .024, .021), vec3(.075, .056, .043), smoothstep(.35, .68, a)) * (.65 + .7 * b);
        float under = max(dot(N, normalize(vec3(0., -1., .2))), 0.);
        vec3 c = alb * (vec3(7.0, 4.7, 2.8) * d * (.4 + .6 * ao) + (vec3(.55, .30, .16) * under + vec3(.11, .10, .14)) * ao);
        float dist = distance(cameraPosition, w); c = mix(c, vec3(.020, .013, .010), smoothstep(1.9, 4.6, dist) * .72); o = vec4(c * uK, 1.); }` });
    const meshes = data.geo.map((g, i) => { const n = list.filter((_, j) => j % data.geo.length === i).length, mm = new T.InstancedMesh(g, m, Math.max(1, n)); mm.frustumCulled = false; return mm; });
    const group = new T.Group(); meshes.forEach((x) => group.add(x)); const o = new T.Object3D(), p = V3();
    group.u = u;
    group.place = (cam, s, narrow) => {
      const count = meshes.map(() => 0);
      list.forEach((r, j) => { const k = j % meshes.length, drift = Math.sin(s * 0.11 + j * 2.1) * 0.02; p.set((r.p[0] + drift) * narrow, r.p[1] + Math.cos(s * 0.09 + j) * 0.012, r.p[2]).applyMatrix4(cam.matrixWorld); o.position.copy(p); o.rotation.set(j * 1.3 + s * r.w, j * 2.7 + s * r.w * 0.73, j * 0.9); o.scale.setScalar(r.s * (narrow < 1 ? 0.8 : 1)); o.updateMatrix(); meshes[k].setMatrixAt(count[k]++, o.matrix); });
      for (const mm of meshes) mm.instanceMatrix.needsUpdate = true;
    };
    return group;
  }

  /* ---------------------------------------------------------------- the drying Earth ------------------------------- */
  /* salt left on the floor of the seas, lit like the globe under it (the uniforms are the globe's own) */
  function salt(earth) {
    const u = earth.u, uni = { uN: u.uN, uA: u.uA, uSun: u.uSun, uSea: u.uSea, uEye: u.uEye, uSalt: U(0), uCloud: u.uCloud };
    const m = mat(Object.assign({ uniforms: uni, vertexShader: "out vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: NOISE + `in vec3 p; out vec4 o; uniform sampler2D uA; uniform vec3 uSun; uniform float uSea, uSalt, uCloud;
      void main(){ vec3 n = normalize(p); vec2 c = vec2(atan(n.x, n.z) / 6.2831853 + .5, .5 - asin(clamp(n.y, -1., 1.)) / 3.14159265); float h = textureLod(uA, c, 0.).r; float f = fbm(n * 5.), g = texture(uN, n * 17.).b;
        float above = h - uSea; float shore = smoothstep(-.12, .02, above) * smoothstep(1.0, .10, above); float deep = smoothstep(.05, -.6, above);
        float flat_ = smoothstep(.50, .66, f * .7 + g * .3) * (shore * .9 + deep * .35) + smoothstep(.47, .60, f) * shore * .5; flat_ *= step(h, -.02);
        float mu = dot(n, normalize(uSun)); float crack = .75 + .5 * g; vec3 col = vec3(1.0, .93, .80) * crack * max(mu, 0.) * 1.35; float a = clamp(flat_ * uSalt * (1. - uCloud * .6), 0., 1.) * smoothstep(-.05, .15, mu); o = vec4(col * a, a); }` }, OVER));
    const mesh = new T.Mesh(new T.SphereGeometry(1.0022, 128, 80), m); mesh.u = uni; return mesh;
  }
  /* the air blown off the day side and dragged away behind the planet; in the Earth's own units, sun = direction to the Sun */
  function leak(n) {
    const r = rng(9), g = new T.BufferGeometry(), p = new Float32Array(n * 3), a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { p.set([r() * 2 - 1, r() * 2 - 1, r() * 2 - 1], i * 3); a.set([r(), r(), r(), r()], i * 4); }
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aR", new T.BufferAttribute(a, 4));
    const u = { uS: U(0), uK: U(0), uPx: U(1), uSun: U(V3(1, 0, 0)), uFar: U(V3(.35, .55, 1)) };
    const m = mat(Object.assign({ uniforms: u, vertexShader: `in vec4 aR; uniform float uS, uK, uPx; uniform vec3 uSun, uFar; out vec4 c;
      void main(){ vec3 S = normalize(uSun); vec3 d = normalize(position); d = normalize(d + S * (.9 + .6 * aR.w)); float f = fract(aR.x + uS * (.035 + .03 * aR.y));
        vec3 q = d * (1.015 + .62 * f + .1 * aR.z * f); q -= S * f * f * (2.4 + aR.z); q += (position - d * .5) * f * .18; vec4 P = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * P;
        gl_PointSize = (.016 + .085 * f) * uPx * (.4 + .6 * aR.z) * 1.3 / -P.z; float a = sin(3.14159 * f) * (1. - f * .5) * uK; c = vec4(mix(vec3(1., .72, .45), uFar, smoothstep(0., .6, f)), a * (.05 + .05 * aR.y)); }`,
      fragmentShader: "in vec4 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c.rgb * c.a * smoothstep(1., 0., d), 1.); }" }, ADD));
    const pts = new T.Points(g, m); pts.frustumCulled = false; pts.u = u; return pts;
  }

  /* the Earth beside the giant: on the side that faces it, seas of molten rock in the old ocean basins and a close net of
     glowing cracks; on the far side a dark crust with only a few. uA = heights (km), uSun = towards the giant, in the globe's frame */
  function scorched(earthU) {
    const uni = { uN: earthU.uN, uC: U(cellBlock()), uA: earthU.uA, uSun: earthU.uSun, uEye: earthU.uEye, uS: U(0) };
    const m = mat({ uniforms: uni, vertexShader: "out vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: NOISE + `in vec3 p; out vec4 o; uniform sampler2D uA; uniform sampler3D uC; uniform vec3 uSun, uEye; uniform float uS;
      vec3 ember(float k){ return mix(mix(vec3(.10, .004, .0), vec3(.95, .10, .006), smoothstep(0., .45, k)), mix(vec3(2.4, .58, .04), vec3(4.2, 2.2, .50), smoothstep(.75, 1.1, k)), smoothstep(.4, .8, k)); }
      void main(){
        vec3 n = normalize(p), L = normalize(uSun), e = normalize(uEye - n); vec2 c = vec2(atan(n.x, n.z) / 6.2831853 + .5, .5 - asin(clamp(n.y, -1., 1.)) / 3.14159265);
        vec3 w = vec3(texture(uN, n * 1.7).r, texture(uN, n * 1.7 + .4).r, texture(uN, n * 1.7 + .8).r) - .5;
        float f = fbm(n * 1.6 + 3.), f2 = fbm(n * 5.5 + 1.), g = texture(uN, n * 17.).b; float mu = dot(n, L);
        float hot_ = smoothstep(-.30, .85, mu + (f - .5) * .9);
        float h = textureLod(uA, c, 0.).r;
        float c1 = texture(uC, n * .55 + w * .11).g, c2 = texture(uC, n * 1.15 + w * .16).g, c3 = texture(uC, n * 2.4 + w * .2).g;
        float k = smoothstep(.02 + .12 * hot_, 0., c1) * smoothstep(.02, .45, hot_ + (f2 - .5));
        k = max(k, smoothstep(.02 + .03 * hot_, 0., c1) * .42); k = max(k, smoothstep(.015 + .10 * hot_, 0., c2) * smoothstep(.22, .65, hot_ + (f2 - .5) * .5));
        k = max(k, smoothstep(.01 + .07 * hot_, 0., c3) * smoothstep(.65, 1., hot_) * .6);
        float sea = smoothstep(.2, -1.4, h + (f2 - .5) * 1.6 + w.x) * smoothstep(.38, .72, hot_);
        float churn = fbm(n * 3.2 + w * 1.5 + uS * .006); float plate = smoothstep(.12, .03, c2 + (churn - .5) * .4);
        vec3 rock = mix(vec3(.022, .016, .013), vec3(.085, .048, .030), f2) * (.6 + .8 * g); float lit = max(mu + (g - .5) * .35 + (f2 - .5) * .5, 0.);
        vec3 col = rock * (vec3(3.4, 1.35, .45) * lit + vec3(.07, .06, .07));
        col += ember(.25 + .75 * hot_ * (.5 + f2)) * k * (.12 + .95 * hot_);
        vec3 lava = ember(clamp(.42 + .42 * smoothstep(.32, .72, churn) + .40 * plate, 0., 1.0));
        col = mix(col, lava, sea); col += vec3(.20, .026, .003) * hot_ * hot_ * (.4 + f);
        float v0 = max(dot(n, e), 0.); col *= .45 + .55 * sqrt(v0); col += vec3(1.3, .22, .03) * pow(1. - v0, 3.5) * (.12 + hot_);
        o = vec4(col, 1.);
      }` });
    const mesh = new T.Mesh(new T.SphereGeometry(1, 128, 80), m); mesh.u = uni; return mesh;
  }

  /* ---------------------------------------------------------------- cometary knots of the nebula ------------------- */
  /* cometary knots, as in the Helix: a small rounded head lit on the side of the star, a soft tail that narrows away from it.
     Never thinner than about two pixels (uPix = world size of a pixel at unit distance): fainter instead. */
  function knots(low) {
    const n = low ? 520 : 900, r = rng(23), g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const P = new Float32Array(n * 3), H = new Float32Array(n * 4), ax = V3(0, 0, 1), v = V3();
    for (let i = 0; i < n; i++) {
      /* in the frame where the axis is z: a thick barrel, so that it never closes into a line when seen from the side */
      const a = r() * 6.2832, clump = 0.5 + 0.5 * Math.sin(a * 7 + Math.sin(a * 3) * 2), z = (r() + r() - 1) * 0.52, rad = (0.62 + 0.32 * Math.pow(r(), 1.5) + 0.05 * Math.sin(a * 3 + 1) + 0.03 * clump) * (1 - 0.45 * z * z);
      P.set([Math.cos(a) * rad, Math.sin(a) * rad, z], i * 3); const big = Math.pow(r(), 2.6), inner = clamp((Math.hypot(rad, z) - 0.62) / 0.22, 0, 1);
      H.set([0.008 + 0.026 * big, 0.05 + 0.18 * r() * (0.35 + clump), r(), (0.28 + 0.72 * r()) * (0.35 + 0.65 * inner)], i * 4);
    }
    g.setAttribute("aP", new T.InstancedBufferAttribute(P, 3)); g.setAttribute("aH", new T.InstancedBufferAttribute(H, 4)); g.instanceCount = n;
    const u = { uS: U(0), uK: U(1), uR: U(1), uPix: U(0.001), uRot: U(new T.Matrix3()) };
    const m = mat(Object.assign({ side: T.DoubleSide, depthTest: false, uniforms: u, vertexShader: `in vec3 aP; in vec4 aH; uniform float uR, uS, uPix; uniform mat3 uRot; out vec2 v; out vec3 h;
      void main(){ vec3 c = uRot * aP * uR * (1. + .006 * sin(uS * .6 + aH.z * 30.)); vec3 out_ = normalize(c); vec4 A = viewMatrix * vec4(c, 1.), B = viewMatrix * vec4(c + out_ * aH.y * uR, 1.);
        vec2 d = B.xy / -B.z - A.xy / -A.z; float len = length(d) * -A.z; d = length(d) > 1e-5 ? normalize(d) : vec2(0., 1.); vec2 s = vec2(-d.y, d.x);
        float w = aH.x * uR, least = 1.7 * uPix * -A.z, fade = min(1., w / least); w = max(w, least);
        float x = position.x, t = position.y * .5 + .5; A.xy += s * x * w * 1.5 + d * mix(-1.5 * w, len + w, t); v = vec2(x * 1.5, mix(-1.5, len / w + 1., t)); h = vec3(max(len / w, .6), aH.z, aH.w * fade); gl_Position = projectionMatrix * A; }`,
      fragmentShader: `in vec2 v; in vec3 h; out vec4 o; uniform float uK;
      void main(){ float L = h.x; float head = length(v); float k = clamp(v.y / L, 0., 1.);
        float wt = mix(.80, .16, k); float tail = exp(-v.x * v.x / (wt * wt) * 1.6) * smoothstep(-.1, 1.0, v.y) * pow(1. - k, 1.3);
        float ball = exp(-head * head * 1.7); float cap = ball * smoothstep(.55, -.65, v.y / (head + .25));
        vec3 c = vec3(1.35, .78, .38) * cap * .95 + vec3(.55, .24, .13) * ball * .28 + mix(vec3(.62, .26, .13), vec3(.40, .07, .07), k) * tail * .42;
        c *= h.z * uK; float a = smoothstep(1.05, .25, head) * .38 * h.z * min(uK, 1.); o = vec4(c * (1. - a * .3), a); }` }, OVER));
    const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.u = u;
    mesh.orient = (axis) => { const z = v.copy(axis).normalize(), x = ax.set(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x); u.uRot.value.set(x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z); };
    return mesh;
  }

  /* a small lit planet */
  function pearl(col) {
    const u = { uN: U(K.noiseBlock()), uC: U(new T.Color(col)), uHot: U(0), uStar: U(V3()) };
    const m = mat({ uniforms: u, vertexShader: "out vec3 n, w, q; void main(){ q = position; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = normalize(mat3(modelMatrix) * position); gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: NOISE + "in vec3 n, w, q; out vec4 o; uniform vec3 uC, uStar; uniform float uHot; void main(){ vec3 N = normalize(n); float a = fbm(q * 1.3); float d = max(dot(N, normalize(uStar - w)), 0.); vec3 c = pow(uC, vec3(2.2)) * (.6 + .9 * a) * (d * 2.6 + .05) + vec3(2.6, .7, .1) * uHot * (d * d * .9 + smoothstep(.55, .75, a) * .5); o = vec4(c, 1.); }" });
    const mesh = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); mesh.u = u; return mesh;
  }

  window.FilmFxSun = { load, want, picture, Volume, sunBall, giantBall, dwarfBall, dissolve, glow, halo, corona, shells, loops, spicules, trail, rocks, stoneModels, scorched, salt, leak, knots, pearl, dirLL, REG };
})();
