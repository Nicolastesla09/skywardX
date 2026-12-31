// SKY-230. Everything far outside the ship: stars, the Milky Way, galaxies, the cosmic background.
// All of it lives in the rest frame of the stars and is carried into the ship's frame in the shaders: relativistic
// aberration and Doppler shift (Misner, Thorne & Wheeler; see optics() in voyage.mjs). The pure parts are exported
// for tests/voyage-sky.test.mjs. Scene axes: +X galactic centre, +Y galactic north, -Z towards l = 90; light-years.

import { galaxyFrame, hash, GALAXY_RADIUS } from "./galaxy-axis.mjs";
import { MAPS } from "./data/gal-table.mjs";
import { Starfield } from "./starfield.mjs";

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
export const volumeWeight = radiusPx => smooth(11, 30, radiusPx);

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
// One camera for the whole sky, a long exposure as for the Milky Way behind the stars: the light recorded of a star
// is its flux to the power .57 (a film's shoulder, the same for every star, so the order of brightness is true),
// a bright one spreads into a wider disc. starSize is for the bodies that worlds.mjs draws as points.
export const POINT = `
  float starFlux(float m){ return pow(10., -.30 * m); }
  float starSize(float f){ return clamp(1.25 + 2.7 * sqrt(f), 1.25, 9.); }
  float starLight(float m){ return min(4. * pow(10., -.226 * m), 10.); }`;
// Magnitude the camera still records, and stars the page may draw from Gaia, by device class.
export const FAINTEST = [8.8, 9.7, 9.7];

// A star's light is a share of the frame, not of pixels. Its size is set for a lens of LENS pixels (a frame of
// 1366x768) and follows the lens; a point is never drawn under FLOOR pixels, and held there its intensity falls by
// true area / drawn area, so that the sum of starlight is the same at every resolution.
export const LENS = 679, FLOOR = .55;
export function spread(sigma, scale) {
  const real = sigma * scale, drawn = Math.max(FLOOR, real);
  return { sigma: drawn, gain: (real / drawn) ** 2 };
}
// The faintest magnitude recorded. A frame of fewer pixels for its angle cannot tell the faint stars apart: they
// stay in the Milky Way's glow, which already holds their light. A lit body in the frame (`cover`: the share of it
// that is bright) closes the camera down, to about magnitude 6.5: the faint go first, the bright stay.
export function faintLimit(base, scale, cover) {
  const lens = base + Math.max(-1, Math.min(0, 2.5 * Math.log10(scale)));
  return lens + (Math.min(lens, 6.5) - lens) * smooth(.0006, .008, cover);
}

/* ---------------------------------------------------------------- the sky ----------------------------------- */
const IN_PHOTO = /^(LMC|SMC|M31|M33)$/;
const R0 = 26670;   // Sun to galactic centre, as cosmic-map.js
const deg = Math.PI / 180;
// Which photograph lends its face to a galaxy that has none of its own, by Hubble type.
const LENT = [[/^(S0|Sa)$/, ["M81"]], [/^Sab$/, ["M81", "M31"]], [/^Sb$/, ["M31", "M81"]], [/^Sbc$/, ["M51", "M101"]],
  [/^(Sc|Scd)$/, ["M101", "M33", "M51"]], [/^(Sd|Sm|dIrr|Irr)$/, ["LMC", "M33"]], [/./, ["M101", "M51", "M33"]]];
const NOISE = `uniform sampler3D uN;`;
const PIXEL = `uniform mat3 uCam; uniform vec2 uTan, uOff; in vec2 v; out vec4 o;
  vec3 pixelRay(){ return normalize(uCam * vec3((v * 2. - 1. + uOff) * uTan, -1.)); }`;
// The Milky Way. Near the Sun this is the photograph itself. Elsewhere in the disc it is the same photograph seen
// towards the true direction of the galactic centre (uTurn), the centre growing as the ship nears it (uNear), the band
// sinking as the ship rises above the plane (uDrop), with other dust clouds in front (uFar). A model away from the Sun.
// Then the frame of the star map: ICRS equator of a scene direction (transpose of equatorial() in navigation.mjs).
const PANO = `uniform sampler2D uPic; uniform sampler3D uN; uniform vec2 uTurn; uniform float uLight, uNear, uDrop, uFar; uniform vec3 uAt;
  void main(){ float D; vec3 rest = toRest(pixelRay(), D), n = rest;
    n = vec3(n.x * uTurn.x + n.z * uTurn.y, n.y, n.z * uTurn.x - n.x * uTurn.y);
    n = normalize(n + vec3(0., uDrop, 0.));
    if (uNear != 1.) { float c = n.x; vec3 p = n - vec3(c, 0., 0.); float l = length(p), t = (c >= 0. ? l / (1. + c) : (1. - c) / max(l, 1e-6)) / uNear;
      n = vec3((1. - t * t) / (1. + t * t), 0., 0.) + p / max(l, 1e-6) * (2. * t / (1. + t * t)); }
    vec3 q = vec3(dot(n, vec3(-.0548755604, -.8676661490, -.4941094279)), dot(n, vec3(-.8734370902, -.1980763734, .4448296300)),
      dot(n, vec3(-.4838350155, .4559837762, -.7469822445)));
    vec3 e = vec3(q.x, q.z, -q.y);
    vec2 c = vec2(.5 + atan(e.z, e.x) / 6.2831853, .5 + asin(clamp(e.y, -1., 1.)) / 3.14159265);
    vec2 c2 = vec2(fract(c.x + .5) - .5, c.y), dx = dFdx(c), dy = dFdy(c), ex = dFdx(c2), ey = dFdy(c2);
    if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
    vec3 t = textureGrad(uPic, c, dx, dy).rgb;
    t = max(t + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., 0.);
    vec3 col = max(t * t * .25 - .0046, 0.);
    if (uFar > 0.) {   /* dark clouds that the Sun does not see in this shape: several octaves of turbulence, drawn out along the plane */
      float tau = 0.;
      for (int i = 0; i < 4; i++) { float d = i == 0 ? 500. : i == 1 ? 1300. : i == 2 ? 3000. : 6500.;
        vec3 p = (uAt + rest * d) * vec3(1., 2.6, 1.) / 1700.;
        float a = texture(uN, p * .37).r, b = texture(uN, p * 1.13 + a * .4).r, f = texture(uN, p * 3.7 + b * .5).r, g = texture(uN, p * 11. + f * .4).r;
        float v = a * .34 + b * .32 + f * .22 + g * .12, fil = 1. - abs(2. * texture(uN, p * 2.3 + b * .6).r - 1.);
        tau += (pow(smoothstep(.50, .74, v), 1.5) * 1.1 + pow(fil, 7.) * smoothstep(.42, .66, v) * .45) * exp(-abs(uAt.y + rest.y * d) / 330.); }
      col *= exp(-tau * uFar * vec3(.55, .72, .95)) * (1. + .22 * uFar); }
    o = vec4(shifted(col * uLight, 5200., D), 1.); }`;

// The cosmic background, false colour (our own Gaussian sky with the measured spectrum, contrast far stronger than
// real). Shown towards the edge of the map: what we see at that distance is the glow of that place as it was then.
const EDGE = `uniform sampler2D uPic; uniform float uLight;
  void main(){ float D; vec3 n = toRest(pixelRay(), D); vec3 q = vec3(n.x, n.z * .8 - n.y * .6, n.y * .8 + n.z * .6);
    vec2 uv = vec2(atan(q.x, -q.z) / 6.2831853 + .5, asin(clamp(q.y, -1., 1.)) / 3.14159265 + .5);
    float x = clamp(.5 + (textureLod(uPic, uv, 0.).r - .502) * 1.08, 0., 1.);
    vec3 c = mix(mix(vec3(.022, .002, .001), vec3(.20, .028, .006), smoothstep(.04, .42, x)), mix(vec3(.46, .13, .022), vec3(.80, .46, .18), smoothstep(.64, .96, x)), smoothstep(.34, .68, x));
    o = vec4(shifted(c * uLight, 2900., D), 1.); }`;

// A named or large galaxy as a volume: a thin disc whose face is a map (a photograph turned face-on, data/gal-*.webp,
// or one of those lent to a galaxy of the same type), dust lying in the middle of the disc, a round bulge or an
// elliptical body in closed form, the jet of M87, the wind of M82. Lengths in units of the drawn radius.
const GALAXY = `uniform sampler2D uMap; uniform sampler3D uN; uniform vec3 uEye, uCore, uTint, uCast; uniform mat3 uLocal, uSpin;
  uniform vec2 uBulge; uniform float uFade, uGain, uDisc, uDust, uThick, uBall, uFine, uJet, uWind, uRing, uJit, uPix;
  float ball(vec3 eye, vec3 d, float s){ float tc = -dot(eye, d), b2 = max(dot(eye, eye) - tc * tc, 0.);
    return exp(-b2 / (s * s)) * smoothstep(-1.6 * s, 1.6 * s, tc); }
  float soft(vec3 eye, vec3 d, float a){ float tc = -dot(eye, d), b2 = max(dot(eye, eye) - tc * tc, 0.), A = a * a + b2;
    return .5 * a * a / A * (1. + tc / sqrt(A + tc * tc)) * exp(-b2 / (.45)); }
  void main(){ float D; vec3 d = uLocal * toRest(pixelRay(), D);
    float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uJit);
    vec3 col = vec3(0.), T = vec3(1.); float tm = abs(d.z) > 1e-5 ? -uEye.z / d.z : 1e9;
    vec3 Tm = vec3(1.); bool past = false;
    if (uDisc > 0.) {
      float H = uThick * 7., dz = abs(d.z) > 1e-5 ? d.z : 1e-5, za = (-H - uEye.z) / dz, zb = (H - uEye.z) / dz;
      float A = dot(d.xy, d.xy), B = dot(uEye.xy, d.xy), C = dot(uEye.xy, uEye.xy) - 1.03 * 1.03, q = B * B - A * C;
      float t0 = max(min(za, zb), 0.), t1 = max(za, zb);
      if (A > 1e-7) { if (q > 0.) { t0 = max(t0, (-B - sqrt(q)) / A); t1 = min(t1, (-B + sqrt(q)) / A); } else t1 = -1.; }
      else if (C > 0.) t1 = -1.;
      if (t1 > t0) {
        /* samples gather where the ray crosses the middle of the disc */
        float mid = clamp(tm, t0, t1), L = max(max(t1 - mid, mid - t0), 1e-5), k = 2.6, sk = sinh(k);
        float u0 = asinh((t0 - mid) / L * sk) / k, u1 = asinh((t1 - mid) / L * sk) / k, was = t0, flatness = abs(d.z);
        for (int i = 0; i < STEPS; i++) {
          float x1 = mid + L * sinh(k * mix(u0, u1, float(i + 1) / float(STEPS))) / sk, t = mix(was, x1, jit), dt = x1 - was; was = x1;
          vec3 p = uEye + d * t; float z = abs(p.z);
          float texel = t * uPix * float(textureSize(uMap, 0).x) * .5, along = dt * length(d.xy) * float(textureSize(uMap, 0).x) * .05;
          vec2 uv = (uSpin * vec3(p.xy, 0.)).xy * .5 + .5;
          vec4 m = textureLod(uMap, uv, clamp(log2(max(max(texel, along), 1.)) - .4, 0., 7.));
          vec3 c = m.rgb * m.rgb * uCast; float dust = clamp((1. - m.a) / .75, 0., 1.);
          /* finer than the photograph, seen only from close by: star clouds and dust in wisps */
          float near = uFine * smoothstep(1.6, .25, texel);
          if (near > 0.) { float a = texture(uN, p * vec3(3.1, 3.1, 6.)).r, b = texture(uN, p * vec3(11., 11., 18.) + a * .5).r, e = texture(uN, p * 41. + b * .5).r;
            float grain = (a - .5) * .6 + (b - .5) * 1. + (e - .5) * .9; c *= max(1. + near * grain * 1.1, 0.); dust *= max(1. + near * (.5 - b) * 2.2 + near * (.5 - e), 0.); }
          float young = smoothstep(-.02, .22, (m.b - m.g) + .4 * (m.r - m.g));   /* blue stars and pink gas lie flatter */
          float h = uThick * mix(1.7, .65, young), hd = uThick * .42;
          float ez = exp(-z / h) / (2. * h) * smoothstep(1.03, .9, length(p.xy));
          float kd = uDust * (dust * 1.5 + .12 * dot(c, vec3(1.6))) * exp(-z / hd) / (2. * hd);
          if (uRing > 0.) { float rr = (length(p.xy) - .68) / .09; kd += uRing * 5. * exp(-rr * rr) * (.55 + .9 * texture(uN, vec3(p.xy * 5., .4)).r) * exp(-z / (hd * 5.)) / (10. * hd); }
          vec3 ext = vec3(.72, 1., 1.32) * kd, tr = exp(-ext * dt);
          if (!past && t > tm) { Tm = T; past = true; }
          /* what the dust takes from a face-on view is already in the photograph: give it back */
          vec3 back = .5 + .5 * exp(-vec3(.72, 1., 1.32) * uDust * (dust * 1.5 + .12 * dot(c, vec3(1.6))));
          col += T * c / back * ez * dt * (1. + tr) * .5 * min(1., .35 + flatness * 2.) * uDisc; T *= tr;
        }
        /* a flat disc seen almost edge-on is a long path: the eye of the camera closes a little */
      }
    }
    if (!past) Tm = T;
    vec3 through = tm > 0. ? mix(Tm, T, .5) : vec3(1.);
    if (uBulge.x + uBulge.y > 0.) { vec3 sq = vec3(1., 1., 1.5);
      col += through * uCore * (ball(uEye * sq, normalize(d * sq), .06) * uBulge.x + ball(uEye * sq, normalize(d * sq), .17) * uBulge.y); }
    if (uBall > 0.) { vec3 sq = vec3(1., 1., 1.28); vec3 e = uEye * sq, n = normalize(d * sq);
      float light = soft(e, n, .045) * .55 + soft(e, n, .2) * .5 + soft(e, n, .5) * .12;
      col += uTint * light * uBall * (.94 + .12 * texture(uN, (e + n * max(-dot(e, n), 0.)) * 9.).r); }
    if (uJet > 0.) { vec3 axis = normalize(vec3(.55, .25, .8)); float c = dot(d, axis), den = 1. - c * c * .999, tr_ = (c * dot(uEye, axis) - dot(uEye, d)) / den, s = (dot(uEye, axis) - c * dot(uEye, d)) / den;
      if (tr_ > 0. && s > .02 && s < .55) { float r = length(uEye + d * tr_ - axis * s), w = .006 + .012 * s; col += vec3(.45, .62, 1.) * uJet * exp(-r * r / (w * w)) * smoothstep(.55, .25, s) * (.3 + 1.4 * texture(uN, vec3(s * 9., .3, .6)).r) / (1. + s * 6.); } }
    if (uWind > 0. && abs(d.z) < 2.) for (int i = 0; i < 20; i++) {
      float t = max(-dot(uEye, d), 0.) + (float(i) + jit - 10.) * .06; if (t < 0.) continue; vec3 p = uEye + d * t; float z = abs(p.z), r = length(p.xy), w = .09 + .55 * z;
      float e = exp(-r * r / (w * w)) * smoothstep(.02, .14, z) * smoothstep(.75, .2, z); if (e < .01) continue;
      float f = texture(uN, vec3(p.xy / w * .7, z * 1.6)).r * .65 + texture(uN, p * 9.).r * .35;
      col += vec3(1., .2, .16) * e * pow(smoothstep(.42, .75, f), 2.) * uWind * .06 * through; }
    col *= uGain; col = col / (1. + col * .38);
    col = max(col + (jit - .5) / 500. * step(.002, col), 0.);
    o = vec4(shifted(col, 5200., D) * uFade, (1. - dot(T, vec3(.3333))) * uFade * uDisc); }`;

// Stars and clusters of a galaxy, sharp when the ship is near: drawn in proportion to the light of the map.
const CLUSTER_V = `${REL} in vec3 aC; in float aS; uniform vec3 uEye; uniform mat3 uBack; uniform float uUnit, uLight, uPx; out vec3 c; out float big;
  void main(){ vec3 rel = uBack * (position - uEye); float d = max(length(rel), 1e-5), D; vec3 dir = toShip(rel / d, D);
    vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.); q.z = q.w * .9999; gl_Position = q;
    float f = aS * min(.55 / (d * d + .04), 6.);
    big = clamp(.6 + sqrt(f) * .9, 1., 4.); gl_PointSize = big * uPx + 1.;
    c = shifted(aC * min(f, 1.6) * uLight, 6500., D) * smoothstep(.002, .03, d);
    if (max(c.r, max(c.g, c.b)) < .004) gl_Position = vec4(2., 2., 2., 1.); }`;
const CLUSTER_F = `in vec3 c; in float big; out vec4 o; void main(){ vec2 p = gl_PointCoord * 2. - 1.; o = vec4(c * exp(-dot(p, p) * 3.2), 1.); }`;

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
    if (type < .5) { float n1 = texture(uN, vec3(v * 1.3, seed * 9.)).r, n2 = texture(uN, vec3(v * 3.7 + n1 * .6, seed * 7.)).r;
      float ph = 2. * atan(v.y, v.x) + (4.5 + 2. * seed) * log(r + .09) + (n1 - .5) * 7. + (n2 - .5) * 3., arm = .5 + .5 * cos(ph);
      float core = exp(-r * r * 40.) * 1.1 + exp(-r * 9.) * .25; i = exp(-r * 3.4) * (.45 + .55 * arm * smoothstep(.25, .8, n2)) + core;
      c *= mix(vec3(.84, .92, 1.08), vec3(1.12, 1., .84), clamp(core * 1.6, 0., 1.));
    } else if (type < 1.5) i = exp(-r * r * 30.) * .8 + exp(-r * 5.5) * .55;
    else i = exp(-r * r * 4.5) * (.35 + .5 * smoothstep(.25, .8, texture(uN, vec3(v * .55 + seed, seed * 4.)).r) + .15 * texture(uN, vec3(v * 1.1, seed * 2.)).g);
    o = vec4(c * i * end * .85, 1.); }`;

// Points: the catalogue stars, the unmeasured stars between far places, the faint galaxies beyond the catalogue.
const STARS_V = `${REL} ${POINT} in vec2 aS; uniform vec3 uShip; uniform float uPx, uLight, uSpan, uMode; uniform vec3 uShift; uniform vec2 uRot; uniform float uCut, uScale; out vec3 c; out float big, sigma, size;
  void main(){ float fade = 1.; vec3 rel;
    if (uMode < .5) { rel = position - uShip; rel.xz = vec2(rel.x * uRot.x - rel.z * uRot.y, rel.x * uRot.y + rel.z * uRot.x); }
    else { rel = (fract(position - uShift + .5) - .5) * uSpan; fade = smoothstep(.5, .3, length(rel) / uSpan) * smoothstep(.004, .03, length(rel) / uSpan); }
    float d = max(length(rel), 1e-4), D; vec3 dir = toShip(rel / d, D);
    vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.); q.z = q.w * .9999; gl_Position = q;
    float T = 4600. * (1. / (.92 * aS.y + 1.7) + 1. / (.92 * aS.y + .62));
    float m, L, sat = .3, gain = 1.; big = 0.; sigma = .6; size = 3.;
    if (uMode < 1.5) { m = aS.x + 5. * log(d / 32.6156) / 2.302585;
      if (D != 1.) m -= 2.5 * log(max(visRatio(T, D) / (D * D), 1e-12)) / 2.302585;
      L = starLight(m); fade *= 1. - smoothstep(uCut - .6, uCut + .5, m);
      float real = max(${FLOOR}, (.62 + .15 * clamp(6. - m, 0., 9.)) * .853) * uScale;       /* spread() */
      sigma = max(${FLOOR}, real); gain = (real / sigma) * (real / sigma);
      sat = mix(.15, 1.3, smoothstep(6.5, 3.5, m));   /* the eye and the film see colour in the bright ones */
      big = smoothstep(2.5, -2.5, m);                 /* the soft glow of the lens round the bright ones */
      size = max(3., 6. * sigma) + 61. * big * uScale; }
    else { size = max((1.3 + aS.x) * uPx, 1.5); sigma = size * .33; L = .035 * aS.x * aS.x + .006; if (D != 1.) L *= min(pow(visRatio(T, D), .5) / D, 14.); }
    gl_PointSize = size; vec3 hue = bbody(T * D); hue = max(mix(vec3(dot(hue, vec3(.3, .55, .15))), hue, sat), 0.);
    c = hue * L * gain * uLight * fade;
    if (max(c.r, max(c.g, c.b)) < .0022 * min(1., uScale * uScale)) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const STARS_F = `in vec3 c; in float big, sigma, size; out vec4 o;
  void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
    float p = r * size * .5, a = exp(-p * p / (2. * sigma * sigma));
    if (big > 0.) a += big * (.20 * exp(-r * r * 28.) + .016 * (1. - r) * (1. - r) / (r + .05));
    o = vec4(c * a, 1.); }`;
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
    this.photo = full(PANO, { uPic: U(null), uN: U(K.noiseBlock()), uLight: U(1), uTurn: U(new T.Vector2(1, 0)), uNear: U(1), uDrop: U(0), uFar: U(0), uAt: U(V3()) }, -30);
    this.edge = full(EDGE, { uPic: U(null), uLight: U(1) }, -28);
    this.photo.visible = this.edge.visible = false;
    this.scene.add(this.photo, this.edge);

    // Volumes are drawn into their own, smaller picture and laid under the stars.
    this.volScene = new T.Scene();
    this.volTarget = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.over = K.full(K.mat({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uPic: U(this.volTarget.texture) }, vertexShader: K.FULL,
      fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic; void main(){ o = texture(uPic, v); }" }));
    this.over.renderOrder = -20;
    this.scene.add(this.over);
    this.volumes = new Map();

    // stars drawn as bodies: no point of a catalogue beside them
    this.hide = list.filter(p => p.type === "star" && p.pos.length() > 1).map(p => { const d = p.pos.length(); return { x: p.pos.x / d, y: p.pos.y / d, z: p.pos.z / d, d }; });
    this.galaxies(env);
    this.points();
    this.maps = new Map();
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
    const listed = new Map(list.filter(p => p.type === "galaxy").map(p => [p.id, p]));
    const add = (id, pos, R, M, code, name = id) => { const at = listed.get(id); if (at) { pos = [at.pos.x, at.pos.y, at.pos.z]; name = at.catId || at.id; } all.push({ id, name, pos, R, M, type: typeOf(code), code, col: colour(code), seed: hash(id), face: face(M, R, typeOf(code)) }); };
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
    this.units = new Map(this.candidates.map(({ p }) => [p.id, p.unit]));
    this.faded = [];
  }

  normal(g) {
    const f = galaxyFrame(g);
    g.major = f.major;
    return f.normal;
  }

  map(name) {
    let m = this.maps.get(name);
    if (m) return m;
    const T = this.T, t = new T.Texture();
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4;
    m = { texture: t, ready: false, image: null };
    this.maps.set(name, m);
    this.track(new Promise(done => {
      const img = new Image();
      img.onload = () => { t.image = img; t.needsUpdate = true; m.ready = true; m.image = img; done(); };
      img.onerror = () => done();
      img.src = `./assets/starflight/data/gal-${name}.webp`;
    }));
    return m;
  }

  // Stars and clusters drawn from the light of the map, in the galaxy's own frame.
  clusters(v) {
    const T = this.T, size = 192, canvas = document.createElement("canvas"), rnd = this.K.rng(Math.floor(v.seed * 1e6) + 7);
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(v.source.image, 0, 0, size, size);
    const data = g.getImageData(0, 0, size, size).data, sum = new Float32Array(size * size);
    let total = 0;
    for (let i = 0; i < sum.length; i++) { total += data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]; sum[i] = total; }
    const n = this.tier ? 14000 : 6000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), flux = new Float32Array(n);
    const turn = v.u.uSpin.value.elements, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd());
    for (let i = 0; i < n; i++) {
      let lo = 0, hi = sum.length - 1;
      const want = rnd() * total;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (sum[mid] < want) lo = mid + 1; else hi = mid; }
      const u = ((lo % size) + rnd()) / size * 2 - 1, w = 1 - (Math.floor(lo / size) + rnd()) / size * 2;
      // the map is drawn turned by uSpin (rows of the matrix): turn the point back into the galaxy's frame
      pos.set([turn[0] * u + turn[1] * w, turn[3] * u + turn[4] * w, gauss() * v.u.uThick.value], i * 3);
      const rgb = [data[lo * 4], data[lo * 4 + 1], data[lo * 4 + 2]], top = Math.max(1, ...rgb), bright = rnd() < .03;
      for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.pow(rgb[k] / top, bright ? 2.6 : 1.3);
      flux[i] = bright ? .8 + 2 * rnd() ** 3 : .1 + .4 * rnd() ** 4;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(pos, 3));
    geo.setAttribute("aC", new T.BufferAttribute(col, 3));
    geo.setAttribute("aS", new T.BufferAttribute(flux, 1));
    const u = { ...this.rel, uEye: v.u.uEye, uBack: { value: v.local.clone().transpose() }, uUnit: { value: v.unit }, uLight: { value: 1 }, uPx: { value: 1 } };
    const points = new T.Points(geo, this.K.mat({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: CLUSTER_V, fragmentShader: CLUSTER_F }));
    points.frustumCulled = false; points.renderOrder = -10; points.u = u; points.visible = false;
    this.scene.add(points);
    return points;
  }

  volume(id) {
    let v = this.volumes.get(id);
    if (v) return v;
    const T = this.T, K = this.K, U = x => ({ value: x });
    const mw = id === "MW", g = mw ? null : this.gal[this.galIndex.get(id)], name = mw ? "" : g.name;
    const sphere = !mw && (g.type === 1 || g.code === "dSph"), own = !mw && MAPS[name] ? name : null;
    const lent = mw ? "M51" : (LENT.find(([re]) => re.test(g.code)) || LENT[LENT.length - 1])[1];
    const seed = mw ? .31 : g.seed, key = own || (name === "M82" ? "LMC" : Array.isArray(lent) ? lent[Math.floor(seed * lent.length)] : lent);
    const source = sphere ? null : this.map(key);
    // local frame: x, y in the disc (x along the major axis), z along its axis; one unit = the drawn radius
    const local = new T.Matrix3();
    let centre, unit;
    if (mw) { local.set(1, 0, 0, 0, 0, -1, 0, 1, 0); centre = this.home; unit = 55000; }
    else {
      const n = new T.Vector3(...g.normal), x = new T.Vector3(...g.major), y = n.clone().cross(x);
      local.set(x.x, x.y, x.z, y.x, y.y, y.z, n.x, n.y, n.z); centre = new T.Vector3(...g.pos); unit = (this.units.get(id) || g.R) * GALAXY_RADIUS;
    }
    // a lent face is turned (and mirrored for half of them) so that two galaxies of one type do not look alike
    const a = own ? 0 : seed * 6.2831853 * 7, flip = !own && !mw && seed * 16 % 1 < .5 ? -1 : 1, spin = new T.Matrix3();
    spin.set(Math.cos(a), -Math.sin(a), 0, Math.sin(a) * flip, Math.cos(a) * flip, 0, 0, 0, 1);
    const irregular = !mw && g.type === 2, dSph = !mw && g.code === "dSph";
    const bulge = mw ? [.12, .2] : name === "M104" ? [.5, .42] : own ? MAPS[own].bulge : irregular ? [0, 0] : [.05, .08];
    const material = K.mat({
      transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      defines: { STEPS: this.tier === 2 ? 56 : this.tier ? 40 : 28 },
      uniforms: {
        ...this.rel, ...this.pix, uMap: U(source?.texture || null), uN: U(K.noiseBlock()), uEye: U(new T.Vector3()), uLocal: U(local), uSpin: U(spin),
        uCore: U(new T.Vector3(...(own ? MAPS[own].core : [1, .82, .58]).map(x => x * x))), uBulge: U(new T.Vector2(...bulge)),
        uTint: U(dSph ? new T.Vector3(.60, .54, .50) : new T.Vector3(1, .74, .48)),
        uCast: U(mw ? new T.Vector3(1.05, .86, .66) : new T.Vector3(1, 1, 1)), uFade: U(1), uPix: U(.002), uJit: U(0), uGain: U(mw ? .34 : .62), uDisc: U(sphere ? 0 : name === "M104" ? .55 : 1),
        uDust: U(name === "M104" ? 2.4 : irregular ? .25 : .8), uThick: U(irregular && name !== "NGC292" ? .022 : irregular ? .0065 : .0055), uBall: U(sphere ? 1 : name === "M104" ? .5 : 0),
        uFine: U(1), uJet: U(name === "M87" ? 1.1 : 0), uWind: U(name === "M82" ? 1 : 0), uRing: U(name === "M104" ? 1 : 0)
      },
      vertexShader: K.FULL, fragmentShader: REL + PIXEL + GALAXY
    });
    const mesh = K.full(material);
    mesh.visible = false;
    this.volScene.add(mesh);
    v = { id, mesh, centre, unit, local, source, seed, u: material.uniforms, stars: null };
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
      const u = { ...this.rel, uShip: U(new T.Vector3()), uPx: U(1), uLight: U(1), uSpan: U(1), uMode: U(mode), uShift: U(new T.Vector3()), uRot: U(new T.Vector2(1, 0)), uCut: U(FAINTEST[this.tier]), uScale: U(1) };
      const m = K.mat({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: STARS_V, fragmentShader: STARS_F });
      const p = new T.Points(geo, m);
      p.frustumCulled = false; p.renderOrder = order; p.u = u;
      this.scene.add(p);
      return p;
    };
    // SKY-241: each node of measured stars is a layer of its own, drawn like the catalogue up to its faintest reach
    this.field = new Starfield({
      tier: this.tier, faintest: FAINTEST[this.tier], hide: this.hide, onDistances: d => this.truer(d),
      make: (pos, data) => {
        const p = layer(0, -8), geo = p.geometry;
        geo.setAttribute("position", new T.BufferAttribute(pos, 3));
        geo.setAttribute("aS", new T.BufferAttribute(data, 2));
        geo.setDrawRange(0, data.length / 2);
        return p;
      },
      drop: p => { this.scene.remove(p); p.geometry.dispose(); p.material.dispose(); }
    });
    this.stars = layer(0, -8);
    this.round = layer(0, -8);
    this.round.u.uShip.value.set(0, 0, 0);
    this.round.visible = false;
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
    const from = this.from = new Int32Array(s.count);     // the line of stars.bin each star came from
    for (let i = 0; i < s.count; i++) {
      const x = s.pos[i * 3], y = s.pos[i * 3 + 1], z = s.pos[i * 3 + 2], d = Math.hypot(x, y, z);
      if (d < 22 && near.some(p => Math.hypot(x - p.x, y - p.y, z - p.z) < .03 * d + .1)) continue;
      from[n] = i;
      s.pos.copyWithin(n * 3, i * 3, i * 3 + 3); s.data.copyWithin(n * 2, i * 2, i * 2 + 2); n++;
    }
    const T = this.T, geo = this.stars.geometry;
    geo.dispose();
    geo.setAttribute("position", new T.BufferAttribute(s.pos, 3));
    geo.setAttribute("aS", new T.BufferAttribute(s.data, 2));
    geo.setDrawRange(0, n);
    this.round.geometry.dispose();
    this.round.geometry = geo;
    this.count = n;
    if (this.distances) this.truer(this.distances);
  }

  // SKY-241: Gaia's distances for the catalogue's own stars. Direction and brightness seen from the Sun stay.
  truer(distances) {
    this.distances = distances;
    if (!this.from) return;                              // the catalogue is not here yet: load() calls again
    const geo = this.stars.geometry, pos = geo.attributes.position, data = geo.attributes.aS;
    for (let i = 0; i < this.count; i++) {
      const v = distances[this.from[i]];
      if (!v) continue;
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), d = Math.hypot(x, y, z), to = 10 ** (v / 10000), k = to / d;
      if (this.hide.some(h => (x * h.x + y * h.y + z * h.z) / d > .9999999 && Math.abs(d - h.d) < .2 * h.d)) continue;
      pos.setXYZ(i, x * k, y * k, z * k);
      data.setX(i, data.getX(i) - 5 * Math.log10(k));
    }
    pos.needsUpdate = data.needsUpdate = true;
    this.distances = null; this.from = null;             // once
  }

  // ship: the Flight; cam: the sky camera, already turned; f: flight(); light: exposure of the sky; H: picture height.
  update(ship, cam, f, light, H) {
    const p = ship.position, dSun = p.length(), photo = this.force ?? photoWeight(dSun), edge = edgeWeight(dSun);
    this.rel.uVel.value.set(...f.v); this.rel.uK.value = f.k;
    const focal = H / 2 / Math.abs(Math.tan(cam.fov * Math.PI / 360)), px = Math.max(.8, H / 900);

    // Inside the disc the sky is the photograph; outside it the galaxy is a body of its own.
    const c = this.tmp.subVectors(p, this.home), R = Math.hypot(c.x, c.z);
    const inside = this.force ?? smooth(7000, 1800, Math.abs(c.y)) * smooth(52000, 38000, R);
    const away = smooth(100, 5000, dSun);
    this.photo.visible = inside > .002;
    if (this.photo.visible) {
      this.picture(this.photo, "sky_mw", ["2k", "4k"]);
      const u = this.photo.material.uniforms, turn = smooth(30, 2000, dSun), at = turn * Math.atan2(-c.z, -c.x);
      // turn the pixel's direction so that the true bearing of the centre lands on the centre of the photograph
      u.uTurn.value.set(Math.cos(at), Math.sin(at));
      u.uNear.value = 1 + away * (Math.min(2.6, Math.max(.75, Math.pow(R0 / Math.max(R, 1), .7))) - 1);
      u.uDrop.value = away * Math.max(-1.2, Math.min(1.2, c.y / (R * .45 + 6000)));
      u.uFar.value = smooth(150, 6000, dSun); u.uAt.value.copy(p);
      u.uLight.value = .85 * inside * light * (1 - .25 * smooth(12000, 500, R));
    }
    this.edge.visible = edge > .002;
    if (this.edge.visible) { this.picture(this.edge, "cmb-sky", ["2k", "4k"]); this.edge.material.uniforms.uLight.value = .3 * edge * light; }

    this.stars.u.uShip.value.copy(p);
    this.stars.u.uPx.value = px; this.stars.u.uLight.value = light;
    // Away from the Sun the catalogue is left behind, but a sky from inside the disc is just as full of stars: the
    // same sky, turned as the photograph is, stands in for the stars nobody has measured from there.
    // SKY-241: where Gaia measured enough (and its nodes are here) the stand-in sky and the model stars give way.
    // Near the Sun HYG alone holds what a weak device or a metered connection is given; a better one adds Gaia's
    // fainter stars there too, so that no seam shows anywhere.
    const net = globalThis.navigator?.connection, spare = this.tier === 0 || net?.saveData || /2g/.test(net?.effectiveType || "");
    // The exposure the sky already gets (light = 1 / (1 + 2.8 cover)) also sets how faint the points go.
    const scale = focal / LENS, faintest = faintLimit(FAINTEST[this.tier], scale, (1 / light - 1) / 2.8);
    this.stars.u.uCut.value = this.round.u.uCut.value = this.field.env.faintest = faintest;
    this.stars.u.uScale.value = this.round.u.uScale.value = this.field.env.scale = scale;
    this.field.update(p, (spare ? smooth(15, 60, dSun) : 1) * (1 - edge), px, light, f.k);
    const measured = this.field.cover * (1 - smooth(3000, 6000, dSun));
    const round = smooth(300, 3000, dSun) * inside * (1 - measured);
    this.round.visible = round > .003;
    if (this.round.visible) {
      this.round.u.uPx.value = px; this.round.u.uLight.value = light * round;
      const at = smooth(30, 2000, dSun) * Math.atan2(-c.z, -c.x);
      this.round.u.uRot.value.set(Math.cos(at), Math.sin(at));
    }
    // the model stars of the disc between the measured ones: they give the flight its parallax
    const density = Math.min(2.4, Math.exp(-(R - R0) / 11000)) * Math.exp(-Math.abs(c.y) / 1400) * smooth(60000, 45000, R);
    const wrap = (layer, span, weight) => {
      layer.visible = weight > .003;
      if (!layer.visible) return;
      const frac = x => x / span - Math.floor(x / span);
      layer.u.uShift.value.set(frac(p.x), frac(p.y), frac(p.z)); layer.u.uSpan.value = span;
      layer.u.uPx.value = px; layer.u.uLight.value = light * weight;
    };
    wrap(this.field2, 2200, density * smooth(90, 900, dSun) * (1 - measured));
    wrap(this.deep, 6e8, smooth(2.5e8, 1e9, dSun) * (1 - .8 * edge));
    this.beacon.visible = f.k > 100;
    this.beacon.material.uniforms.uPx.value = px;

    this.galU.uShip.value.copy(p);
    this.galU.uFocal.value = focal; this.galU.uPhoto.value = photo; this.galU.uLight.value = light * (1 - .9 * edge);
    this.galU.uMin.value = 1.6 * px;

    // Which galaxies are volumes now: the Milky Way from outside, and the three that look largest.
    const want = [];
    if (inside < .998) want.push({ id: "MW", w: 1 - inside, dist: c.length(), px: 1e9 });
    const big = [];
    for (const { g } of this.candidates) {
      const d = Math.hypot(g.pos[0] - p.x, g.pos[1] - p.y, g.pos[2] - p.z), r = this.units.get(g.id) * GALAXY_RADIUS / Math.max(d, 1) * focal;
      if (r > 11 * px) big.push({ id: g.id, w: volumeWeight(r / px), dist: d, px: r });
    }
    big.sort((a, b) => b.px - a.px);
    want.push(...big.slice(0, 3));
    want.sort((a, b) => b.dist - a.dist);

    const V = this.sprites.geometry.getAttribute("aV");
    const now = want.filter(x => x.id !== "MW").map(x => [this.galIndex.get(x.id), Math.round(x.w * 100) / 100]);
    const key = now.join(";");
    if (key !== this.fadeKey) {
      for (const [i] of this.faded) V.array[i * 2] = 0;
      for (const [i, w] of now) V.array[i * 2] = w;
      V.needsUpdate = true; this.faded = now; this.fadeKey = key;
    }
    for (const v of this.volumes.values()) { v.mesh.visible = false; if (v.stars) v.stars.visible = false; }
    let shown = 0;
    want.forEach((x, order) => {
      const v = this.volume(x.id), g = x.id === "MW" ? null : this.gal[this.galIndex.get(x.id)];
      if (v.source && !v.source.ready) return;
      v.mesh.visible = true; v.mesh.renderOrder = order; shown++;
      const known = g && IN_PHOTO.test(g.name) ? 1 - .85 * photo : 1;
      v.u.uFade.value = x.w * light * (g ? Math.max(g.face, g.code === "dSph" ? .2 : .03) : 1) * known * (1 - edge);
      v.u.uEye.value.subVectors(p, v.centre).divideScalar(v.unit).applyMatrix3(v.local);
      // near by, the stars take over from the smooth light
      const close = v.source ? smooth(60, 420, x.px / px) : 0;
      if (close > .003) {
        v.stars ||= this.clusters(v);
        v.stars.visible = true; v.stars.u.uPx.value = px; v.stars.u.uLight.value = close * v.u.uFade.value;
      }
    });
    this.over.visible = shown > 0;
  }

  // Set the pixel rays for this camera and draw the volumes. Call before the scene is rendered.
  prepare(cam, W, H) {
    const p = cam.projectionMatrix.elements, e = cam.matrixWorld.elements;
    this.pix.uCam.value.set(e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]);
    this.pix.uTan.value.set(1 / p[0], 1 / p[5]);
    this.pix.uOff.value.set(p[8], p[9]);
    if (!this.over.visible) return;
    const k = [.75, .85, 1][this.tier], w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)), r = this.r;
    if (this.volTarget.width !== w || this.volTarget.height !== h) this.volTarget.setSize(w, h);
    const jit = window.FilmKit.jitter();
    for (const v of this.volumes.values()) { v.u.uPix.value = 2 * this.pix.uTan.value.y / h; v.u.uJit.value = jit; }
    const old = r.getRenderTarget(), a = r.getClearAlpha();
    r.setClearAlpha(0); r.setRenderTarget(this.volTarget); r.clear(); r.render(this.volScene, cam); r.setRenderTarget(old); r.setClearAlpha(a);
  }
}
