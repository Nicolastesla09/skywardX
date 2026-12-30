// SKY-230. Everything far outside the ship: stars, the Milky Way, galaxies, the cosmic background.
// All of it lives in the rest frame of the stars and is carried into the ship's frame in the shaders: relativistic
// aberration and Doppler shift (Misner, Thorne & Wheeler; see optics() in voyage.mjs). The pure parts are exported
// for tests/voyage-sky.test.mjs. Scene axes: +X galactic centre, +Y galactic north, -Z towards l = 90; light-years.

/* ---------------------------------------------------------------- pure --------------------------------------- */
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const smoothstep = smooth;

// k = gamma (1 + beta) is all the shaders need: tan(theta_ship / 2) = tan(theta_rest / 2) / k, exact also at gamma 1000.
export function flight(motion) {
  const beta = motion?.beta > 0 ? motion.beta : 0;
  if (!beta || !motion.dir) return { beta: 0, k: 1, v: [1, 0, 0] };
  const gamma = motion.gamma || 1 / Math.sqrt((1 - beta) * (1 + beta)), d = motion.dir, l = Math.hypot(d.x, d.y, d.z) || 1;
  return { beta, k: gamma * (1 + beta), v: [d.x / l, d.y / l, d.z / l] };
}
// Direction n (unit) between the two frames. doppler = seen / sent frequency. Same code as GLSL toShip / toRest.
function warp(n, v, k, back) {
  const c = n[0] * v[0] + n[1] * v[1] + n[2] * v[2], p = n.map((x, i) => x - v[i] * c), s = Math.hypot(...p);
  const t = c >= 0 ? s / (1 + c) : (1 - c) / Math.max(s, 1e-9);
  const rest = back ? t * k : t, doppler = (k + rest * rest / k) / (1 + rest * rest);
  const u = back ? t * k : t / k, cos = (1 - u * u) / (1 + u * u), sin = 2 * u / (1 + u * u);
  return { dir: v.map((x, i) => x * cos + (s > 1e-9 ? p[i] / s : 0) * sin), doppler };
}
export const toShip = (n, f) => warp(n, f.v, f.k, false);
export const toRest = (n, f) => warp(n, f.v, f.k, true);
// Light in the visible band (550 nm, c2 / lambda = 26160 K) of a black body at T whose frequencies are all
// multiplied by d, compared with the same body at rest.
export function visibleRatio(T, d) {
  return Math.expm1(Math.min(80, 26160 / T)) / Math.expm1(Math.min(80, 26160 / (T * d)));
}
// How much of the sky is the photograph taken from here (1) and how much the model of the galaxy seen from the
// ship's true place (0). The photograph is only right close to the Sun.
export const photoWeight = dSun => 1 - smooth(Math.log10(120), Math.log10(4000), Math.log10(Math.max(1, dSun)));
// The cosmic background takes over towards the edge of what can be seen.
export const edgeWeight = dSun => smooth(Math.log10(3e9), Math.log10(3e10), Math.log10(Math.max(1, dSun)));
// A galaxy is a soft point of the catalogue until it covers some pixels, then a volume.
export const volumeWeight = radiusPx => smooth(14, 44, radiusPx);

export function parseStars(buffer) {
  const d = new DataView(buffer);
  if (buffer.byteLength < 8 || d.getUint32(0) !== 0x534b5631) throw Error("Not a star file");
  const count = d.getUint32(4, true);
  if (buffer.byteLength !== 8 + count * 16) throw Error("Star file cut short");
  const pos = new Float32Array(count * 3), data = new Float32Array(count * 2);
  for (let i = 0, at = 8; i < count; i++, at += 16) {
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = d.getFloat32(at + k * 4, true);
    data[i * 2] = d.getInt16(at + 12, true) / 100;
    data[i * 2 + 1] = d.getUint8(at + 14) / 100 - .5;
  }
  return { count, pos, data };
}

/* ---------------------------------------------------------------- shared GLSL ------------------------------- */
export const REL = `
  uniform vec3 uVel; uniform float uK;
  vec3 warp(vec3 n, out float D, bool back){
    float c = dot(n, uVel); vec3 p = n - uVel * c; float s = length(p), t = c >= 0. ? s / (1. + c) : (1. - c) / max(s, 1e-7);
    float r = back ? t * uK : t, u = back ? t * uK : t / uK; D = (uK + r * r / uK) / (1. + r * r);
    return uVel * ((1. - u * u) / (1. + u * u)) + (s > 1e-7 ? p / s : vec3(0.)) * (2. * u / (1. + u * u)); }
  vec3 toShip(vec3 n, out float D){ if (uK == 1.) { D = 1.; return n; } return warp(n, D, false); }
  vec3 toRest(vec3 n, out float D){ if (uK == 1.) { D = 1.; return n; } return warp(n, D, true); }
  float visRatio(float T, float D){ return (exp(min(80., 26160. / T)) - 1.) / max(exp(min(80., 26160. / (T * D))) - 1., 1e-6); }
  vec3 bbody(float K){ float t = clamp(K, 1000., 40000.) / 100.; vec3 c;
    c.r = t <= 66. ? 255. : 329.7 * pow(t - 60., -.1332); c.g = t <= 66. ? 99.47 * log(t) - 161.12 : 288.12 * pow(t - 60., -.0755);
    c.b = t >= 66. ? 255. : (t <= 19. ? 0. : 138.52 * log(t - 10.) - 305.04); return pow(clamp(c / 255., 0., 1.), vec3(2.2)); }
  /* light c of something that looks like a body at T, seen with Doppler factor D; brightness compressed for the screen */
  vec3 shifted(vec3 c, float T, float D){ if (D == 1.) return c; return c * bbody(T * D) / max(bbody(T), vec3(.03)) * min(pow(visRatio(T, D), .5), 14.); }`;
// Depth from the true distance, one scale for everything from a moon to the horizon.
export const DEPTH = "float logDepth(float ly){ return clamp((log2(max(ly, 1e-12)) * .30103 + 12.) / 24., 0., 1.) * 2. - 1.; }";
// A star as a camera records it: light falls with magnitude, a little compressed; size grows only for bright ones.
export const POINT = `
  float starFlux(float m){ return pow(10., -.30 * m); }
  float starSize(float f){ return clamp(1.25 + 2.7 * sqrt(f), 1.25, 9.); }
  float starLight(float m){ return min(2.6 * starFlux(m), 7.) + .011 * smoothstep(10.2, 7.6, m); }`;

/* ---------------------------------------------------------------- the sky ----------------------------------- */
const IN_PHOTO = /^(LMC|SMC|M31|M33)$/;
const R0 = 26670;   // Sun to galactic centre, as cosmic-map.js
// Inclination and position angle of the line of nodes, degrees, for the best known galaxies (NED / HyperLEDA, rounded).
// Everything else gets a tilt made from its name: the catalogue does not carry it.
const TILT = { LMC: [35, 123], SMC: [60, 45], M31: [77, 38], M33: [54, 23], M51: [22, 170], M81: [59, 157], M82: [80, 65],
  M101: [18, 39], M104: [84, 89], M64: [60, 115], M63: [59, 105], M106: [68, 160], NGC253: [78, 52], M83: [25, 45] };
// Arms of the generated discs (parameters as in the universe map, sky-webgl.js GAL_PLAN). Illustrative.
const deg = Math.PI / 180;
const PLANS = {
  MW: { arms: 4, pitch: Math.tan(12 * deg), phase: Math.PI, bar: 1.3, barA: Math.PI - 27 * deg, spur: true, seed: 3 },
  M31: { arms: 2, pitch: Math.tan(8 * deg), phase: .6, bar: .5, barA: .4, spur: false, seed: 31 },
  M33: { arms: 2, pitch: Math.tan(24 * deg), phase: 1.9, bar: 0, barA: 0, spur: false, seed: 33 },
  M51: { arms: 2, pitch: Math.tan(19 * deg), phase: .2, bar: 0, barA: 0, spur: false, seed: 51 },
  LMC: { arms: 1, pitch: Math.tan(26 * deg), phase: 2.4, bar: 1.5, barA: .5, spur: false, seed: 12 },
  many: { arms: 4, pitch: Math.tan(17 * deg), phase: 1.1, bar: 0, barA: 0, spur: false, seed: 77 }
};
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

const NOISE = `uniform sampler3D uN;`;
const PIXEL = `uniform mat3 uCam; uniform vec2 uTan, uOff; in vec2 v; out vec4 o;
  vec3 pixelRay(){ return normalize(uCam * vec3((v * 2. - 1. + uOff) * uTan, -1.)); }`;
// ICRS equator of a scene direction (transpose of equatorial() in navigation.mjs), then the frame of the star map.
const PANO = `uniform sampler2D uPic; uniform float uLight;
  void main(){ float D; vec3 n = toRest(pixelRay(), D);
    vec3 q = vec3(dot(n, vec3(-.0548755604, -.8676661490, -.4941094279)), dot(n, vec3(-.8734370902, -.1980763734, .4448296300)),
      dot(n, vec3(-.4838350155, .4559837762, -.7469822445)));
    vec3 e = vec3(q.x, q.z, -q.y);
    vec2 c = vec2(.5 + atan(e.z, e.x) / 6.2831853, .5 + asin(clamp(e.y, -1., 1.)) / 3.14159265);
    vec2 c2 = vec2(fract(c.x + .5) - .5, c.y), dx = dFdx(c), dy = dFdy(c), ex = dFdx(c2), ey = dFdy(c2);
    if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
    vec3 t = textureGrad(uPic, c, dx, dy).rgb;
    t = max(t + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 0.);
    vec3 col = max(t * t * .25 - .0046, 0.) * uLight;
    o = vec4(shifted(col, 5200., D), 1.); }`;

// The cosmic background, false colour (our own Gaussian sky with the measured spectrum, contrast far stronger than
// real). Shown towards the edge of the map: what we see at that distance is the glow of that place as it was then.
const EDGE = `uniform sampler2D uPic; uniform float uLight;
  void main(){ float D; vec3 n = toRest(pixelRay(), D); vec3 q = vec3(n.x, n.z * .8 - n.y * .6, n.y * .8 + n.z * .6);
    vec2 uv = vec2(atan(q.x, -q.z) / 6.2831853 + .5, asin(clamp(q.y, -1., 1.)) / 3.14159265 + .5);
    float x = clamp(.5 + (textureLod(uPic, uv, 0.).r - .502) * 1.08, 0., 1.);
    vec3 c = mix(mix(vec3(.022, .002, .001), vec3(.20, .028, .006), smoothstep(.04, .42, x)), mix(vec3(.46, .13, .022), vec3(.80, .46, .18), smoothstep(.64, .96, x)), smoothstep(.34, .68, x));
    o = vec4(shifted(c * uLight, 2900., D), 1.); }`;

// A galaxy as a volume: old and young stars, gas and dust of a thin disc (plan baked by galaxy-volume.js), a bulge
// or an elliptical body in closed form, the jet of M87. All structure inside is generated, not observed.
const VOLUME = `uniform sampler2D uPlan, uGrain; uniform vec3 uEye; uniform mat3 uLocal; uniform float uRagged, uFade, uGain, uBulge, uBulgeA, uFlat, uDisc, uDust, uPix, uJet; uniform vec3 uYoung, uOld, uCore;
  float ball(vec3 o_, vec3 d, float a){ float l = length(d); vec3 n = d / l; float tc = -dot(o_, n), b2 = max(dot(o_, o_) - tc * tc, 0.), A = a * a + b2;
    return a / A * (1. + tc / sqrt(A + tc * tc)) * exp(-b2 / (64. * a * a)) / l; }
  void main(){ float D; vec3 rest = toRest(pixelRay(), D), d = uLocal * rest, inv = 1. / (d + vec3(1e-6) * (step(0., d) * 2. - 1.)), H = vec3(6., 6., .17), a = (-H - uEye) * inv, b = (H - uEye) * inv, lo = min(a, b), hi = max(a, b);
    float t0 = max(max(lo.x, lo.y), max(lo.z, 0.)), t1 = min(hi.x, min(hi.y, hi.z)), jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    vec3 S = vec3(1. / uBulgeA), T = vec3(1.), col = vec3(0.), Tm = vec3(1.);
    float bul = ball(uEye * vec3(1., 1., uFlat), d * vec3(1., 1., uFlat), uBulgeA) * uBulge, tm = -dot(uEye, d);
    if (uDisc > 0. && t1 > t0) { float len = t1 - t0, p = t0 > 0. ? 1. : 1.9; bool past = false; float was = 0.;
      for (int i = 0; i < STEPS; i++) {
        float x = pow((float(i) + 1.) / float(STEPS), p) * len, dt = x - was, t = t0 + was + dt * jit; was = x;
        vec3 q = uEye + d * t; float z = abs(q.z), lod = clamp(log2(t * uPix * 85.), 0., 6.);
        vec4 m = textureLod(uPlan, q.xy / 12. + .5, lod); float gl = log2(max(1e-4, t * uPix * float(textureSize(uGrain, 0).x)));   /* the grain's own level of detail, so it never tiles */
        vec2 g1 = textureLod(uGrain, q.xy * 1.15 + q.z * 2.1, max(0., gl + 1.)).rg, g2 = textureLod(uGrain, q.xy * 4.7 - q.z * 5., max(0., gl + 3.)).rg;
        float puff = .35 + 1.3 * g1.x * (.5 + g2.x), thin = .35 + 1.3 * g1.y * (.45 + 1.1 * g2.y);
        if (uRagged > 0.) { float k1 = textureLod(uGrain, q.xy * .23 + .37, max(0., lod - 2.)).r, k2 = textureLod(uGrain, q.xy * .43 + .11, lod).g;   /* dwarfs: knots and holes, no order */
          float lump = smoothstep(.2, .85, k1); m.r *= .6 + .8 * lump; m.g = m.g * (.55 + 1.1 * lump) + .55 * pow(smoothstep(.5, .9, k2), 2.) * m.r; m.a += .8 * pow(smoothstep(.6, .9, k2 * (.4 + k1)), 2.) * m.r; m.b *= .5; }
        float rim = smoothstep(5.3, 3., length(q.xy)); m.g *= rim * rim; m.a *= rim; m.r *= .4 + .6 * rim;
        vec3 j = uOld * m.r * 1.6 * exp(-z / .055) + uYoung * m.g * puff * 3.1 * exp(-z / .030) + vec3(.95, .34, .42) * m.a * puff * 1.6 * exp(-z / .022);
        vec3 kd = vec3(.60, 1., 1.55) * m.b * thin * 62. * uDust * exp(-z / .019), tr = exp(-kd * dt);
        if (!past && t > tm) { Tm = T; past = true; }
        col += T * j * dt * 4.6 * (1. + tr) * .5; T *= tr;
      }
      if (!past) Tm = T;
    }
    col *= uDisc; col += mix(vec3(1.), Tm, .8) * bul * uCore;
    if (uJet > 0.) { vec3 axis = normalize(vec3(.55, .25, .8)); float c = dot(d, axis), den = 1. - c * c * .999, tr_ = (c * dot(uEye, axis) - dot(uEye, d)) / den, s = (dot(uEye, axis) - c * dot(uEye, d)) / den;
      if (tr_ > 0. && s > .05 && s < 2.6) { float r = length(uEye + d * tr_ - axis * s), w = .02 + .03 * s; col += vec3(.45, .62, 1.) * uJet * exp(-r * r / (w * w)) * smoothstep(2.6, 1.2, s) * (.45 + 1.1 * texture(uGrain, vec2(s * 1.7, .3)).g) / (.4 + s); } }
    col = 1. - exp(-col * uGain); float l = dot(col, vec3(.3, .6, .1)), hide = (1. - dot(T, vec3(.3333))) * uDisc;
    col = max(mix(vec3(l), col, 1.12), 0.) + (jit - .5) / 700. * step(.004, l);
    o = vec4(shifted(max(col, 0.), 4800., D), clamp(hide * .9, 0., 1.)) * uFade; }`;

// The Milky Way from inside its disc, seen from the ship's true place: a smooth disc and bulge of stars, arms from
// the same baked plan as the outside view, and dust in clouds of 4000, 1200 and 350 light-years. A model; its
// exposure was set by eye against the photograph at the Sun.
const INSIDE = `uniform sampler2D uPlan; uniform sampler3D uN; uniform vec3 uPos; uniform float uFade;
  void main(){ float D; vec3 d = toRest(pixelRay(), D);
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), far = 80000.;
    if (abs(d.y) > 1e-3) far = min(far, (7000. - uPos.y * sign(d.y)) / abs(d.y));
    float grow = log(1. + max(far, 100.) / 60.) / float(STEPS), was = 0.; vec3 col = vec3(0.), T = vec3(1.);
    for (int i = 0; i < STEPS; i++) {
      float x = 60. * (exp(grow * float(i + 1)) - 1.), dt = x - was, t = was + dt * jit; was = x;
      vec3 p = uPos + d * t; float R = length(p.xz), z = abs(p.y);
      vec4 m = textureLod(uPlan, vec2(p.x, -p.z) / 120000. + .5, clamp(log2(t / 1500.), 0., 4.));
      float disc = exp(-R / 9500.) * smoothstep(56000., 42000., R);
      float bulge = exp(-sqrt(R * R / 3.2e6 + z * z / 1.3e6));
      vec3 j = vec3(1., .82, .62) * (disc * (exp(-z / 650.) + .06 * exp(-z / 2600.)) * (.6 + .8 * m.r) + bulge * 2.6)
        + vec3(.55, .70, 1.) * m.g * exp(-z / 260.) * .55 + vec3(1., .36, .42) * m.a * exp(-z / 220.) * .45;
      vec3 w = p / 4300.; float n1 = texture(uN, w).r, n2 = texture(uN, w * 3.3 + .31 + n1 * .35).r, n3 = texture(uN, w * 12.7 + .7 + n2 * .4).r;
      float near = smoothstep(15000., 5000., t), n4 = texture(uN, w * 41. + n3 * .5).r, f = n1 * .36 + n2 * .34 + (n3 * .2 + n4 * .1) * near + .15 * (1. - near);
      float cloud = .05 + 13. * pow(smoothstep(.42, .70, f), 2.4);
      float k = 6.2e-4 * exp(-(R - 26670.) / 14000.) * smoothstep(52000., 36000., R) * exp(-z / 230.) * cloud * (.85 + .9 * m.b) * smoothstep(300., 5000., t);
      vec3 tr = exp(-vec3(.74, 1., 1.38) * k * dt);
      col += T * j * dt * (1. + tr) * .5; T *= tr;
    }
    col *= 1.25e-4 / (1. + 14. * exp(-length(uPos) / 6000.));   /* the camera closes down near the centre */ col = col * col * col / (col * col + .0042); col = col / (1. + col * 6.5);
    col = mix(vec3(dot(col, vec3(.3, .6, .1))), col, .72);
    col += (jit - .5) / 900. * step(.002, col);
    o = vec4(shifted(max(col, 0.), 5200., D) * uFade, 0.); }`;

// Galaxies of the catalogue: a small picture of a spiral, an elliptical or a ragged dwarf set in space.
const SPRITE_V = `${REL} in vec3 aP, aN, aC; in vec4 aD; in vec2 aV; uniform vec3 uShip; uniform float uFocal, uPhoto, uLight, uMin;
  out vec2 v; out vec3 col; out vec2 kind;
  void main(){ vec3 rel = aP - uShip; float d = max(length(rel), 1.), R = aD.x, px = R / d * uFocal, type = aD.z; vec3 n = rel / d;
    vec3 a, b;
    if (type < .5) { a = normalize(cross(aN, vec3(.31, .95, .07))); b = cross(aN, a); }
    else { a = normalize(cross(n, aN)); b = cross(n, a) * (type < 1.5 ? .72 : .85); }
    float size = R, k = 1.; if (px < uMin) { size = R * uMin / max(px, 1e-3); k = pow(px / uMin, 1.7); a = normalize(cross(n, aN)); b = cross(n, a); }
    v = position.xy; vec3 w = rel + (a * v.x + b * v.y) * size; float D; vec3 dir = toShip(normalize(w), D);
    vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.); q.z = q.w * .99995; gl_Position = q;
    float sb = clamp((-aD.y - 8.) / 11., .02, 1.) ;
    k *= sb * uLight * (1. - aV.x) * (1. - .85 * aV.y * uPhoto) * smoothstep(R * .9, R * 3., d) * (1. - smoothstep(380., 700., px));
    col = shifted(aC * k, 4800., D); kind = vec2(type, aD.w);
    if (max(col.r, max(col.g, col.b)) < .0012) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const SPRITE_F = `${NOISE} in vec2 v; in vec3 col; in vec2 kind; out vec4 o;
  void main(){ float r = length(v); if (r > 1.) discard; float type = kind.x, seed = kind.y, end = smoothstep(1., .65, r); float i; vec3 c = col;
    if (type < .5) { float n1 = texture(uN, vec3(v * 1.3, seed * 9.)).r, n2 = texture(uN, vec3(v * 4.1, seed * 7.)).b;
      float ph = 2. * atan(v.y, v.x) + (4.5 + 2. * seed) * log(r + .09) + (n1 - .5) * 4., arm = pow(.5 + .5 * cos(ph), 2.);
      float core = exp(-r * r * 40.) * 1.1 + exp(-r * 9.) * .25; i = exp(-r * 3.4) * (.22 + .9 * arm * smoothstep(.3, .75, n2)) + core;
      c *= mix(vec3(.80, .90, 1.12), vec3(1.15, 1., .80), clamp(core * 1.6, 0., 1.)); c *= 1. - .45 * pow(.5 + .5 * cos(ph + 1.2), 4.) * smoothstep(.1, .3, r) * n1;
    } else if (type < 1.5) i = exp(-r * r * 30.) * .8 + exp(-r * 5.5) * .55;
    else i = exp(-r * r * 4.5) * (.35 + .5 * smoothstep(.25, .8, texture(uN, vec3(v * .55 + seed, seed * 4.)).r) + .15 * texture(uN, vec3(v * 1.1, seed * 2.)).g);
    o = vec4(c * i * end * .85, 1.); }`;

// Points: the catalogue stars, the unmeasured stars between far places, the faint galaxies beyond the catalogue.
const STARS_V = `${REL} ${POINT} in vec2 aS; uniform vec3 uShip; uniform float uPx, uLight, uSpan, uMode; uniform vec3 uShift; out vec3 c; out float big;
  void main(){ vec3 rel; float fade = 1.;
    if (uMode < .5) rel = position - uShip;
    else { rel = (fract(position - uShift + .5) - .5) * uSpan; fade = smoothstep(.5, .3, length(rel) / uSpan) * smoothstep(.004, .03, length(rel) / uSpan); }
    float d = max(length(rel), 1e-4), D; vec3 dir = toShip(rel / d, D);
    vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.); q.z = q.w * .9999; gl_Position = q;
    float T = 4600. * (1. / (.92 * aS.y + 1.7) + 1. / (.92 * aS.y + .62));
    float m, L, s;
    if (uMode < 1.5) { m = aS.x + 5. * log(d / 32.6156) / 2.302585;
      if (D != 1.) m -= 2.5 * log(max(visRatio(T, D) / (D * D), 1e-12)) / 2.302585;
      float f = starFlux(m); s = starSize(f) * uPx; L = starLight(m); }
    else { s = (1.3 + aS.x) * uPx; L = .035 * aS.x * aS.x + .006; if (D != 1.) L *= min(pow(visRatio(T, D), .5) / D, 14.); }
    big = smoothstep(2.5, -.5, m) * step(uMode, 1.5); s *= 1. + 1.6 * big;
    gl_PointSize = max(s, 1.5); vec3 hue = bbody(T * D); hue = mix(vec3(dot(hue, vec3(.3, .55, .15))), hue, .88);
    c = hue * L * uLight * fade * min(1., s * s / 2.25);
    if (max(c.r, max(c.g, c.b)) < .0016) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const STARS_F = `in vec3 c; in float big; out vec4 o;
  void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float a = mix(smoothstep(1., .15, r), exp(-r * r * 16.) * 1.5 + .09 * pow(1. - r, 2.) / (r + .12), big); o = vec4(c * a, 1.); }`;
// The cosmic background squeezed into a few pixels ahead: what a ship at gamma of some hundreds really sees.
const BEACON_V = `${REL} uniform float uPx; out vec3 c;
  void main(){ float T = 2.725 * uK; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * uVel, 1.); q.z = q.w * .9999; gl_Position = q;
    float x = max(visRatio(5800., T / 5800.), 0.); c = bbody(T) * 26. * pow(x, .25) * step(700., T);
    gl_PointSize = 40. * uPx * clamp(pow(x, .12), .15, 1.6); if (T < 700.) gl_Position = vec4(2., 2., 2., 1.); }`;
const BEACON_F = `in vec3 c; out vec4 o; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    o = vec4(c * (exp(-r * r * 260.) + .02 * pow(1. - r, 2.) / (r + .04)), 1.); }`;

export class Heavens {
  // env: {T, K, r (renderer), tier, map (SkyCosmicMap with galaxy data), list (places), track(promise)}
  constructor(env) {
    const { T, K, r, tier, list, track } = env;
    Object.assign(this, { T, K, r, tier, track });
    this.scene = new T.Scene();
    const U = v => ({ value: v }), V3 = () => new T.Vector3();
    this.rel = { uVel: U(new T.Vector3(1, 0, 0)), uK: U(1) };
    this.pix = { uCam: U(new T.Matrix3()), uTan: U(new T.Vector2()), uOff: U(new T.Vector2()) };
    const add = { transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending };
    const full = (frag, uniforms, order, extra) => {
      const m = K.mat({ ...add, ...extra, uniforms: { ...this.rel, ...this.pix, ...uniforms }, vertexShader: K.FULL, fragmentShader: REL + PIXEL + frag });
      const q = K.full(m); q.renderOrder = order; return q;
    };
    this.full = full;

    // The photograph around the Sun, and the background at the edge. Both load only when first wanted.
    this.photo = full(PANO, { uPic: U(null), uLight: U(1) }, -30);
    this.edge = full(EDGE, { uPic: U(null), uLight: U(1) }, -28);
    this.photo.visible = this.edge.visible = false;
    this.scene.add(this.photo, this.edge);

    // Volumes are drawn into their own, smaller picture and laid under the stars.
    this.volScene = new T.Scene();
    this.volTarget = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.over = K.full(K.mat({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uPic: U(this.volTarget.texture) }, vertexShader: K.FULL,
      fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic; void main(){ vec2 p = .6 / vec2(textureSize(uPic, 0)); o = texture(uPic, v) * .4 + .15 * (texture(uPic, v + p) + texture(uPic, v - p) + texture(uPic, v + vec2(p.x, -p.y)) + texture(uPic, v + vec2(-p.x, p.y))); }" }));
    this.over.renderOrder = -20;
    this.scene.add(this.over);
    this.volumes = new Map();

    this.galaxies(env);
    this.points();
    this.inside = full(INSIDE, { uPlan: U(null), uN: U(K.noiseBlock()), uPos: U(new T.Vector3()), uFade: U(0) }, 20, { defines: { STEPS: tier ? 56 : 36 }, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
    this.inside.visible = false;
    this.volScene.add(this.inside);
    const beacon = new T.BufferGeometry();
    beacon.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3));
    this.beacon = new T.Points(beacon, K.mat({ ...add, uniforms: { ...this.rel, uPx: U(1) }, vertexShader: BEACON_V, fragmentShader: BEACON_F }));
    this.beacon.frustumCulled = false; this.beacon.renderOrder = -5;
    this.scene.add(this.beacon);
    this.home = list.find(p => p.id === "SgrA")?.pos.clone() || new T.Vector3(R0, 0, 0);
    this.tmp = V3();
  }

  picture(mesh, name, sizes) {
    if (mesh.material.uniforms.uPic.value) return;
    const t = this.K.map(name, { linear: true, sizes });
    mesh.material.uniforms.uPic.value = t;
    this.track(t.userData.ready);
  }

  galaxies({ map, list }) {
    const T = this.T, data = map.galaxyData(), all = [];
    const scene = (l, b, d) => [Math.cos(b * deg) * Math.cos(l * deg) * d, Math.sin(b * deg) * d, -Math.cos(b * deg) * Math.sin(l * deg) * d];
    const typeOf = code => /^(E|dE|cE)$/.test(code) ? 1 : /^(dSph|dIrr|dTr|UFD|Irr|unk)$/.test(code) ? 2 : 0;
    // softer than the map's labels: integrated starlight is close to white
    const colour = code => { const c = (map.GAL_TYPES[code] || map.GAL_TYPES.unk).col; return c.map(x => .45 + .55 * x); };
    // Dwarfs are thin: how bright their face looks against that of a galaxy like the LMC (light over area, compressed).
    const face = (M, R, type) => type < 2 ? 1 : Math.max(.004, Math.min(1, Math.pow(Math.pow(10, -.4 * (M + 19)) * (3e4 / R) ** 2, .75)));
    const add = (id, pos, R, M, code, name = id) => all.push({ id, name, pos, R, M, type: typeOf(code), code, col: colour(code), seed: hash(id), face: face(M, R, typeOf(code)) });
    for (const o of data.lv) {
      const M = Number.isFinite(o.mv) ? o.mv : -8, R = o.rPc > 0 ? 2.5 * o.rPc * 3.26156 : 5e4 * Math.pow(10, -.2 * (M + 21));
      add(o.id, scene(o.l, o.b, o.dLy), R, M, map.hubbleType(o.type), o.catId || o.id);
    }
    const N = data.ngc, names = N.names;
    const known = new Set(data.lv.map(o => o.ngc).filter(Boolean));
    for (let i = 0; i < N.n; i++) {
      if (known.has(names[i])) continue;
      const m = Number.isFinite(N.m[i]) ? N.m[i] : 14.5, d = N.dLy[i], M = m - 5 * Math.log10(d / 3.26156) + 5;
      add("G:" + names[i], scene(N.l[i], N.b[i], d), Math.min(2e5, 7e4 * Math.pow(10, -.2 * (M + 21))), M, map.hubbleType(N.hubble[N.h[i]]), N.cat?.[i] || names[i]);
    }
    // Rich clusters hold thousands of galaxies; the catalogue only lists the brightest. The rest here is a model.
    const rnd = this.K.rng(230), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd());
    for (const c of list.filter(p => p.type === "cluster")) for (let i = 0; i < 320; i++) {
      const s = 9e5 * (.2 + 1.3 * rnd() * rnd()), M = -16 - 6 * Math.pow(rnd(), 2.2);
      add(c.id + "#" + i, [c.pos.x + gauss() * s, c.pos.y + gauss() * s, c.pos.z + gauss() * s],
        9e4 * Math.pow(10, -.2 * (M + 21)), M, rnd() < .65 ? "E" : rnd() < .5 ? "S0" : "Scd");
    }
    this.gal = all;
    this.galIndex = new Map(all.map((g, i) => [g.id, i]));
    const n = all.length, P = new Float32Array(n * 3), A = new Float32Array(n * 3), C = new Float32Array(n * 3), D = new Float32Array(n * 4), V = new Float32Array(n * 2);
    all.forEach((g, i) => {
      g.normal = this.normal(g);
      P.set(g.pos, i * 3); A.set(g.normal, i * 3); C.set(g.col.map(x => x * (g.type === 2 ? Math.sqrt(g.face) : 1)), i * 3); D.set([g.R, g.M, g.type, g.seed], i * 4);
      V[i * 2 + 1] = IN_PHOTO.test(g.name) ? 1 : 0;   // already in the photograph from here
    });
    const geo = new T.InstancedBufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, arr, size] of [["aP", P, 3], ["aN", A, 3], ["aC", C, 3], ["aD", D, 4], ["aV", V, 2]])
      geo.setAttribute(name, new T.InstancedBufferAttribute(arr, size));
    geo.instanceCount = n;
    this.galU = { ...this.rel, uShip: { value: new T.Vector3() }, uFocal: { value: 500 }, uPhoto: { value: 1 }, uLight: { value: 1 }, uMin: { value: 1.6 }, uN: { value: this.K.noiseBlock() } };
    this.sprites = new T.Mesh(geo, this.K.mat({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: this.galU, vertexShader: SPRITE_V, fragmentShader: SPRITE_F }));
    this.sprites.frustumCulled = false; this.sprites.renderOrder = -12;
    this.scene.add(this.sprites);
    // The galaxies that may become volumes: the Milky Way and every galaxy of the places list.
    this.candidates = list.filter(p => p.type === "galaxy" && this.galIndex.has(p.id)).map(p => ({ p, g: all[this.galIndex.get(p.id)] }));
    this.faded = [];
  }

  // Normal of a galaxy's disc, from inclination and position angle as seen from the Sun.
  normal(g) {
    const T = this.T, l = new T.Vector3(...g.pos).normalize(), pole = new T.Vector3(-.4838350155, .4559837762, -.7469822445);
    const north = pole.clone().addScaledVector(l, -pole.dot(l)).normalize(), east = pole.clone().cross(l).normalize();
    const [i, pa] = TILT[g.name] || [Math.acos(1 - .85 * hash(g.id + "i")) / deg, 360 * hash(g.id + "p")];
    const major = north.multiplyScalar(Math.cos(pa * deg)).addScaledVector(east, Math.sin(pa * deg));
    const n = l.clone().multiplyScalar(-Math.cos(i * deg)).addScaledVector(l.clone().cross(major), Math.sin(i * deg));
    g.major = major.toArray();
    return n.normalize().toArray();
  }

  volume(id) {
    let v = this.volumes.get(id);
    if (v) return v;
    const T = this.T, K = this.K, U = x => ({ value: x });
    const mw = id === "MW", g = mw ? null : this.gal[this.galIndex.get(id)];
    const name = mw ? "MW" : g.name, sphere = !mw && g.type === 1, key = PLANS[name] ? name : g.type === 2 ? "LMC" : /S0/.test(g.code) ? "M31" : "many";
    this.field ||= new window.SkyGalaxy.Field(T, this.r, { scale: .5, pixels: 1e5 });
    this.field.add(new T.Group(), 1, { key: "voyage" + key, size: this.tier ? 1024 : 512, plan: PLANS[key], edge: 50000, steps: 8, stars: 2 });
    const baked = this.field.list[this.field.list.length - 1].m.material.uniforms;
    // local frame: x, y in the disc, z along its axis, one unit = a fifth of the radius
    const local = new T.Matrix3();
    let centre, unit;
    if (mw) { local.set(1, 0, 0, 0, 0, -1, 0, 1, 0); centre = this.home; unit = 1e4; }
    else {
      const n = new T.Vector3(...g.normal), x = new T.Vector3(...g.major), y = n.clone().cross(x);
      local.set(x.x, x.y, x.z, y.x, y.y, y.z, n.x, n.y, n.z); centre = new T.Vector3(...g.pos); unit = g.R / 5;
    }
    const dwarf = !mw && g.type === 2;
    const material = K.mat({
      transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      defines: { STEPS: this.tier === 2 ? 56 : this.tier ? 36 : 24 },
      uniforms: {
        ...this.rel, ...this.pix, uPlan: baked.uPlan, uGrain: baked.uGrain, uEye: U(new T.Vector3()), uLocal: U(local), uFade: U(1), uPix: U(.002),
        uGain: U(mw ? .5 : .92), uDisc: U(sphere ? 0 : dwarf ? .75 : 1), uDust: U(mw ? 1.9 : dwarf ? .3 : /S0/.test(g.code) ? .5 : .85),
        uBulge: U(sphere ? 1.5 : mw ? .55 : dwarf ? .08 : name === "M33" ? .12 : .6), uBulgeA: U(sphere ? .55 : .28), uFlat: U(sphere ? 1.25 : 1.9),
        uJet: U(name === "M87" ? 1.3 : 0), uRagged: U(0),
        uOld: U(dwarf ? new T.Vector3(.80, .76, .78) : new T.Vector3(1, .80, .58)), uYoung: U(new T.Vector3(.52, .70, 1)), uCore: U(dwarf ? new T.Vector3(.8, .8, .85) : new T.Vector3(1, .79, .54))
      },
      vertexShader: K.FULL, fragmentShader: REL + PIXEL + VOLUME
    });
    const mesh = K.full(material);
    mesh.visible = false;
    this.volScene.add(mesh);
    v = { id, mesh, centre, unit, local, dwarf, u: material.uniforms };
    this.volumes.set(id, v);
    return v;
  }

  points() {
    const T = this.T, K = this.K, U = x => ({ value: x });
    const layer = (mode, order) => {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3));
      geo.setAttribute("aS", new T.BufferAttribute(new Float32Array(2), 2));
      geo.setDrawRange(0, 0);
      const u = { ...this.rel, uShip: U(new T.Vector3()), uPx: U(1), uLight: U(1), uSpan: U(1), uMode: U(mode), uShift: U(new T.Vector3()) };
      const m = K.mat({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: STARS_V, fragmentShader: STARS_F });
      const p = new T.Points(geo, m);
      p.frustumCulled = false; p.renderOrder = order; p.u = u;
      this.scene.add(p);
      return p;
    };
    this.stars = layer(0, -8);
    this.field2 = layer(1, -9);   // stars of the disc that no catalogue holds: a model
    this.deep = layer(2, -11);    // galaxies beyond the reach of the catalogue: a model
    const rnd = K.rng(31);
    const cloud = (p, n, attr) => {
      const pos = new Float32Array(n * 3), s = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { pos.set([rnd(), rnd(), rnd()], i * 3); s.set(attr(), i * 2); }
      p.geometry.setAttribute("position", new T.BufferAttribute(pos, 3));
      p.geometry.setAttribute("aS", new T.BufferAttribute(s, 2));
      p.geometry.setDrawRange(0, n);
    };
    cloud(this.field2, this.tier ? 34000 : 14000, () => [-5 + 11 * Math.pow(rnd(), .42), -.1 + 1.6 * Math.pow(rnd(), 1.3)]);
    cloud(this.deep, this.tier ? 9000 : 4000, () => [Math.pow(rnd(), 3), .5 + .5 * rnd()]);
  }

  // Read the catalogue; places that are drawn as bodies are left out here.
  async load(bodies) {
    const res = await fetch("./assets/starflight/data/stars.bin");
    if (!res.ok) throw Error("stars " + res.status);
    const s = parseStars(await res.arrayBuffer()), near = bodies.filter(b => b.type === "star").map(b => b.pos);
    let n = 0;
    for (let i = 0; i < s.count; i++) {
      const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2], d = Math.hypot(x, y, z);
      if (d < 22 && near.some(p => Math.hypot(x - p.x, y - p.y, z - p.z) < .03 * d + .1)) continue;
      s.pos.copyWithin(n * 3, i * 3, i * 3 + 3); s.data.copyWithin(n * 2, i * 2, i * 2 + 2); n++;
    }
    const T = this.T, geo = this.stars.geometry;
    geo.dispose();
    geo.setAttribute("position", new T.BufferAttribute(s.pos, 3));
    geo.setAttribute("aS", new T.BufferAttribute(s.data, 2));
    geo.setDrawRange(0, this.tier ? n : Math.min(n, 32000));
    this.count = n;
  }

  // ship: the Flight; cam: the sky camera, already turned; f: flight(); light: exposure of the sky; H: picture height.
  update(ship, cam, f, light, H) {
    const p = ship.position, dSun = p.length(), photo = this.force ?? photoWeight(dSun), edge = edgeWeight(dSun);
    this.rel.uVel.value.set(...f.v); this.rel.uK.value = f.k;
    const focal = H / 2 / Math.abs(Math.tan(cam.fov * Math.PI / 360)), px = Math.max(.8, H / 900);

    this.photo.visible = photo > .002;
    if (this.photo.visible) { this.picture(this.photo, "sky_mw", ["2k", "4k"]); this.photo.material.uniforms.uLight.value = .85 * photo * light; }
    this.edge.visible = edge > .002;
    if (this.edge.visible) { this.picture(this.edge, "cmb-sky", ["2k", "4k"]); this.edge.material.uniforms.uLight.value = .3 * edge * light; }

    this.stars.u.uShip.value.copy(p);
    this.stars.u.uPx.value = px; this.stars.u.uLight.value = light;
    // the model stars of the disc, thicker towards the centre, gone outside the galaxy and near the Sun
    const c = this.tmp.subVectors(p, this.home), R = Math.hypot(c.x, c.z);
    const density = Math.min(2.4, Math.exp(-(R - R0) / 11000)) * Math.exp(-Math.abs(c.y) / 1400) * smooth(60000, 45000, R);
    const wrap = (layer, span, weight) => {
      layer.visible = weight > .003;
      if (!layer.visible) return;
      const frac = x => x / span - Math.floor(x / span);
      layer.u.uShift.value.set(frac(p.x), frac(p.y), frac(p.z)); layer.u.uSpan.value = span;
      layer.u.uPx.value = px; layer.u.uLight.value = light * weight;
    };
    wrap(this.field2, 2200, density * smooth(90, 900, dSun));
    wrap(this.deep, 6e8, smooth(2.5e8, 1e9, dSun) * (1 - .8 * edge));
    this.beacon.visible = f.k > 100;
    this.beacon.material.uniforms.uPx.value = px;

    this.galU.uShip.value.copy(p);
    this.galU.uFocal.value = focal; this.galU.uPhoto.value = photo; this.galU.uLight.value = light * (1 - .9 * edge);
    this.galU.uMin.value = 1.6 * px;

    // Which galaxies are volumes now: the Milky Way once away from the Sun, and the two that look largest.
    const want = [];
    const mwFar = Math.hypot(c.x, c.y, c.z), inside = smooth(5000, 1200, Math.abs(c.y)) * smooth(52000, 38000, Math.hypot(c.x, c.z));
    if (photo < .998 && inside < .998) want.push({ id: "MW", w: (1 - photo) * (1 - inside), dist: mwFar, px: 1e9 });
    this.inside.visible = (1 - photo) * inside > .002;
    if (this.inside.visible) {
      const u = this.inside.material.uniforms;
      u.uPlan.value = this.volume("MW").u.uPlan.value;
      u.uPos.value.copy(c); u.uFade.value = (1 - photo) * inside * light * (1 - edge);
    }
    const big = [];
    for (const { g } of this.candidates) {
      const d = Math.hypot(g.pos[0] - p.x, g.pos[1] - p.y, g.pos[2] - p.z), r = g.R / Math.max(d, 1) * focal;
      if (r > 14 * px) big.push({ id: g.id, w: volumeWeight(r / px), dist: d, px: r });
    }
    big.sort((a, b) => b.px - a.px);
    want.push(...big.slice(0, 2));
    want.sort((a, b) => b.dist - a.dist);

    const V = this.sprites.geometry.getAttribute("aV");
    const now = want.filter(x => x.id !== "MW").map(x => [this.galIndex.get(x.id), Math.round(x.w * 100) / 100]);
    const key = now.join(";");
    if (key !== this.fadeKey) {
      for (const [i] of this.faded) V.array[i * 2] = 0;
      for (const [i, w] of now) V.array[i * 2] = w;
      V.needsUpdate = true; this.faded = now; this.fadeKey = key;
    }
    for (const v of this.volumes.values()) v.mesh.visible = false;
    want.forEach((x, order) => {
      const v = this.volume(x.id);
      v.mesh.visible = true; v.mesh.renderOrder = order;
      v.u.uFade.value = x.w * light * (x.id === "MW" ? 1 : this.gal[this.galIndex.get(x.id)].face) * (x.id !== "MW" && IN_PHOTO.test(this.gal[this.galIndex.get(x.id)].name) ? 1 - .85 * photo : 1) * (1 - edge);
      v.u.uEye.value.subVectors(p, v.centre).divideScalar(v.unit).applyMatrix3(v.local);
      v.u.uPix.value = 1 / focal;
      if (v.dwarf) v.u.uRagged.value = smooth(60, 260, x.px);   // knots only where there are pixels to draw them
    });
    this.active = want.length;
    this.over.visible = want.length > 0 || this.inside.visible;
  }

  // Set the pixel rays for this camera and draw the volumes. Call before the scene is rendered.
  prepare(cam, W, H) {
    const p = cam.projectionMatrix.elements, e = cam.matrixWorld.elements;
    this.pix.uCam.value.set(e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]);
    this.pix.uTan.value.set(1 / p[0], 1 / p[5]);
    this.pix.uOff.value.set(p[8], p[9]);
    if (!this.over.visible) return;
    const k = [.34, .45, .55][this.tier], w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)), r = this.r;
    if (this.volTarget.width !== w || this.volTarget.height !== h) this.volTarget.setSize(w, h);
    for (const v of this.volumes.values()) v.u.uPix.value = 2 * this.pix.uTan.value.y / h;
    const old = r.getRenderTarget(), a = r.getClearAlpha();
    r.setClearAlpha(0); r.setRenderTarget(this.volTarget); r.clear(); r.render(this.volScene, cam); r.setRenderTarget(old); r.setClearAlpha(a);
  }
}
