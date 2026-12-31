// SKY-230. The near things, at their true places and sizes: Sun, Earth, Moon, planets, rings, the stars one can fly
// to, the black hole Sgr A* and the nebulae. Lit from the Sun's true direction, exposed like a camera.
// Positions come from the Flight (double precision); here every body is drawn in units of its own radius.
import { REL, DEPTH, POINT, smoothstep } from "./heavens.mjs";
import { equatorial, galactic } from "./navigation.mjs";

const AU_LY = 149597870.7 / 9.46073047258e12;
const deg = Math.PI / 180;
// Rotation axis (J2000 RA, Dec; IAU WGCCRE 2015), rotation period in days, V magnitude at 1 AU from Sun and viewer,
// flattening (NASA fact sheets).
const PHYS = {
  Sun: { pole: [286.13, 63.87], day: 25.4 },
  Mercury: { pole: [281.01, 61.41], day: 58.65, H: -.61 },
  Venus: { pole: [272.76, 67.16], day: -243, H: -4.38 },
  earth: { pole: [0, 90], day: .99727, H: -3.99, flat: .00335 },
  Moon: { pole: [269.99, 66.54], day: 27.32, H: .21 },
  Mars: { pole: [317.68, 52.89], day: 1.026, H: -1.6, flat: .0059 },
  Jupiter: { pole: [268.06, 64.5], day: .4135, H: -9.4, flat: .0649 },
  Saturn: { pole: [40.59, 83.54], day: .444, H: -8.95, flat: .098 },
  Uranus: { pole: [257.31, -15.18], day: -.718, H: -7.11, flat: .023 },
  Neptune: { pole: [299.36, 43.46], day: .671, H: -7, flat: .017 },
  Pluto: { pole: [132.99, -6.16], day: -6.387, H: -.45 },
  // SKY-240: moons turn one face to their planet (`of`), about nearly the planet's axis.
  Io: { pole: [268.05, 64.5], of: "Jupiter", H: -1.68 }, Europa: { pole: [268.08, 64.51], of: "Jupiter", H: -1.41 },
  Ganymede: { pole: [268.2, 64.57], of: "Jupiter", H: -2.09 }, Callisto: { pole: [268.72, 64.83], of: "Jupiter", H: -1.05 },
  Titan: { pole: [39.48, 83.43], of: "Saturn", H: -1.2 }, Enceladus: { pole: [40.66, 83.52], of: "Saturn", H: 2.1 },
  Triton: { pole: [299.36, 41.17], of: "Neptune", H: -1.24 }, Charon: { pole: [132.99, -6.16], of: "Pluto", H: .9 },
  Ceres: { pole: [291.42, 66.76], day: .3781, H: 3.34 }
};
const BASE = { Mercury: "#8c8880", Venus: "#d8c79a", Moon: "#8a8782", Mars: "#a5643f", Jupiter: "#b6a48a", Saturn: "#c9b48a",
  Uranus: "#9fc9cf", Neptune: "#4f74c4", Pluto: "#b7a48d", earth: "#2a4a6e", Io: "#b9a457", Europa: "#b3aea2", Ganymede: "#8d857a",
  Callisto: "#5c574f", Titan: "#b4823f", Enceladus: "#d9dcdf", Triton: "#aab0a2", Charon: "#8a847c", Ceres: "#7d7b76" };
const KELVIN = { O: 30000, B: 16000, A: 9300, F: 6800, G: 5770, K: 4500, M: 3200, D: 14000, s: 3400 };
export const temperature = spectrum => KELVIN[String(spectrum || "")[0]] || 4500;

// Apparent magnitude of a body without light of its own: H at 1 AU, Lambert phase law.
export function planetMagnitude(H, sunAU, viewAU, phase) {
  const lambert = (Math.sin(phase) + (Math.PI - phase) * Math.cos(phase)) / Math.PI;
  return H + 5 * Math.log10(Math.max(1e-9, sunAU * viewAU)) - 2.5 * Math.log10(Math.max(1e-4, lambert));
}

const SURFACE_V = `${REL} ${DEPTH} uniform vec3 uRel, uInvS2; uniform mat3 uBody; uniform float uLy; out vec3 vN, vP, vW, vObj; out vec2 vUv; out float vD;
  void main(){ vec3 p = uBody * position, w = uRel + p; float d = length(w), D; vec3 dir = toShip(w / d, D);
    vN = uBody * (position * uInvS2); vP = p; vW = w; vObj = position; vUv = uv; vD = D;
    vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.); q.z = logDepth(d * uLy) * q.w; gl_Position = q; }`;
const HEAD = `${REL} in vec3 vN, vP, vW, vObj; in vec2 vUv; in float vD; out vec4 o;`;

const PLANET_F = `${HEAD} uniform sampler2D uMap, uNight, uCloud, uHeight, uRing; uniform float uKind, uHas, uRingOn, uTime; uniform vec3 uSun, uBase, uPole;
  float tau(float r){ float u = (r - 1.24) / 1.09; if (u <= 0. || u >= 1.) return 0.; float t = texture(uRing, vec2(u, .5)).r; return 6. * t * t; }
  void main(){ vec3 N = normalize(vN), V = normalize(-vW), S = uSun;
    vec3 albedo = uHas > .5 ? texture(uMap, vUv).rgb : uBase; float mu0 = dot(N, S), mu = max(dot(N, V), 0.); vec3 c;
    if (uKind > 2.5) {          /* Uranus: no useful map; faint bands and a brighter polar hood, as Voyager 2 saw */
      float lat = asin(clamp(dot(N, uPole), -1., 1.)); albedo = uBase * (.95 + .05 * sin(lat * 9.) * cos(lat * 4.) + .12 * smoothstep(.7, 1.2, lat)); }
    if (uKind > 1.5 && uKind < 2.5) {   /* Earth */
      float cloud = smoothstep(.06, .92, texture(uCloud, vUv + vec2(uTime * .000004, 0.)).r);
      float sea = smoothstep(.004, .03, albedo.b - albedo.r);
      vec3 ground = mix(albedo * 1.12, vec3(.86), cloud);
      float day = max(mu0, 0.), wrap = smoothstep(-.09, .25, mu0);
      vec3 sunlight = mix(vec3(1., .42, .18), vec3(1.), smoothstep(-.02, .32, mu0));
      c = ground * sunlight * (day * .96 + .04 * wrap) * 1.25;
      float g = max(dot(reflect(-S, N), V), 0.); c += vec3(1., .86, .62) * sea * (1. - cloud) * (pow(g, 220.) * 2.2 + pow(g, 18.) * .12) * smoothstep(0., .15, mu0);
      vec3 lamps = texture(uNight, vUv).rgb; c += lamps * vec3(1.25, .95, .62) * (1. - smoothstep(-.16, .03, mu0)) * (1. - cloud * .85) * 1.1;
      c += ground * .0035;
    } else if (uKind > .5) {     /* clouds of a giant: soft terminator, darker limb */
      c = albedo * smoothstep(-.06, .5, mu0) * max(mu0 + .06, 0.) * (.3 + .7 * pow(mu, .55)) * .98;
    } else {                     /* bare rock: the dust gives back light evenly (Lommel-Seeliger), relief at the terminator */
      if (uKind < -.5) { vec2 e = vec2(1. / 2048., 0.); float hx = texture(uHeight, vUv + e).r - texture(uHeight, vUv - e).r, hy = texture(uHeight, vUv + e.yx * 2.).r - texture(uHeight, vUv - e.yx * 2.).r;
        vec3 east = normalize(cross(uPole, N)), north = cross(N, east); N = normalize(N - (east * hx / max(.25, sqrt(1. - pow(dot(N, uPole), 2.))) + north * hy) * 5.5); mu0 = dot(N, S) * smoothstep(-.02, .08, dot(normalize(vN), S)); mu = max(dot(N, V), 0.); }
      float m = max(mu0, 0.); c = albedo * mix(m, 1.7 * m / (m + mu + .08), .55) * 1.45;
    }
    if (uRingOn > .5) { float k = dot(S, uPole); float t = -dot(vP, uPole) / (abs(k) < 1e-4 ? 1e-4 : k); if (t > 0.) c *= mix(.06, 1., exp(-tau(length(vP + S * t)) / max(abs(k), .02))); }
    o = vec4(shifted(c, 5600., vD), 1.); }`;

const AIR_F = `${HEAD} uniform vec3 uRel, uSun, uTau, uTint; uniform float uTop, uH;
  void main(){ vec3 eye = -uRel, d = normalize(vP - eye); float b = dot(eye, d), c = dot(eye, eye) - uTop * uTop, h = b * b - c; if (h <= 0.) discard; h = sqrt(h);
    float t0 = max(-b - h, 0.), t1 = -b + h; float cg = dot(eye, eye) - 1., hg = b * b - cg; if (hg > 0. && -b - sqrt(hg) > 0.) t1 = -b - sqrt(hg);
    float dt = (t1 - t0) / 16., depth = 0.; vec3 L = vec3(0.); float cosS = dot(d, uSun), phase = .75 * (1. + cosS * cosS), mie = .02 * pow(max(cosS, 0.), 12.);
    for (int i = 0; i < 16; i++) { vec3 x = eye + d * (t0 + dt * (float(i) + .5)); float r = length(x), rho = exp(-max(r - 1., 0.) / uH), ds = rho * dt / uH * .16, mus = dot(x / r, uSun);
      float lit = smoothstep(-.16, .04, mus); float air = 1. / (max(mus, 0.) + .12);
      vec3 sunT = exp(-uTau * air * rho * 2.2); depth += ds; L += (uTau * phase + mie) * uTint * sunT * ds * lit * exp(-uTau * depth); }
    vec3 col = L * 1.5; o = vec4(shifted(col, 9000., vD), clamp((1. - exp(-depth * dot(uTau, vec3(.33)))) * .85, 0., 1.)); }`;

const SUN_F = `${HEAD} uniform sampler3D uN; uniform vec3 uCol; uniform float uGain, uTime, uSpot, uCell;
  void main(){ vec3 q = normalize(vObj), N = normalize(vN), V = normalize(-vW); float mu = clamp(dot(N, V), 0., 1.);
    float w = texture(uN, q * .9 + uTime * .0006).r, super_ = texture(uN, q * 3.1 * uCell + w * .4).r;
    vec3 flow = q * 17. * uCell + (texture(uN, q * 4. * uCell).rgb - .5) * .35 + vec3(0., uTime * .006, 0.);
    float gran = texture(uN, flow).b, fine = texture(uN, flow * 2.7).b, net = texture(uN, q * 7. * uCell + w).g;
    float s = 1. + .62 * (gran - .5) + .3 * (fine - .5) + .3 * (super_ - .5);
    float belt = smoothstep(.08, .2, abs(q.y)) * smoothstep(.55, .38, abs(q.y)), sp = texture(uN, q * 2.3 + 9.3).r + .08 * (gran - .5);
    s *= 1. - uSpot * belt * (.42 * smoothstep(.73, .76, sp) + .4 * smoothstep(.775, .80, sp));
    s += .5 * pow(net, 6.) * (1. - mu) * uSpot;                                  /* faculae show near the limb */
    float limb = 1. - .6 * (1. - mu) - .1 * (1. - mu) * (1. - mu);              /* linear limb darkening, visible light */
    vec3 c = uCol * s * limb; c = mix(c, c * vec3(1.04, .78, .55), (1. - mu) * .75);
    o = vec4(shifted(c * uGain, 5772., vD), 1.); }`;

const RING_V = `${REL} ${DEPTH} uniform vec3 uRel; uniform mat3 uBody; uniform float uLy; out vec3 vP, vW; out float vD;
  void main(){ vec3 p = uBody * position, w = uRel + p; float d = length(w), D; vec3 dir = toShip(w / d, D); vP = p; vW = w; vD = D;
    vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.); q.z = logDepth(d * uLy) * q.w; gl_Position = q; }`;
const RING_F = `${REL} in vec3 vP, vW; in float vD; out vec4 o; uniform sampler2D uRing; uniform vec3 uSun, uPole;
  void main(){ float r = length(vP), u = (r - 1.24) / 1.09; if (u <= 0. || u >= 1.) discard; vec3 t = texture(uRing, vec2(u, .5)).rgb; float tau = 6. * t.r * t.r;
    vec3 V = normalize(-vW); float nv = dot(uPole, V), nl = dot(uPole, uSun), mu = max(abs(nv), .03), mu0 = max(abs(nl), .03), alpha = 1. - exp(-tau / mu);
    float b = dot(vP, uSun), shade = b >= 0. ? 1. : smoothstep(.99, 1.012, length(vP - uSun * b));
    float I; if (nv * nl > 0.) I = mu0 / (mu + mu0) * (1. - exp(-tau * (1. / mu + 1. / mu0))) * min(2.4, .5 * (mu + mu0) / mu0 + .7);
    else { float a = abs(mu - mu0) < .01 ? mu0 * tau / (mu * mu) * exp(-tau / mu) : mu0 / (mu - mu0) * (exp(-tau / mu) - exp(-tau / mu0)); I = a * 1.1 + .012 * alpha; }
    vec3 c = vec3(1., .93, .82) * mix(vec3(1.), vec3(1., .78, .55), t.b) * pow(vec3(t.g), vec3(1.6)) * (I * shade * 1.05 + .004 * alpha);
    o = vec4(shifted(c, 5600., vD), alpha); }`;

// The corona, a computed picture (potential field, tools/films); its dark disc is 0.29 of the half width.
const CORONA_V = `${REL} ${DEPTH} uniform vec3 uDir; uniform float uHalf, uLy; out vec2 vUv; out float vD;
  void main(){ float D; vec3 c = toShip(uDir, D), x = normalize(cross(c, vec3(0., 1., .013))), y = cross(x, c); vD = D;
    vec3 d = normalize(c + (x * position.x + y * position.y) * uHalf); vUv = position.xy * .5 + .5;
    vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.); q.z = logDepth(uLy) * q.w; gl_Position = q; }`;
const CORONA_F = `${REL} in vec2 vUv; in float vD; out vec4 o; uniform sampler2D uPic; uniform float uK_; uniform vec3 uCol;
  void main(){ float r = length(vUv - .5) * 2., g = texture(uPic, .5 + (vUv - .5) * max(1., .315 / max(r, 1e-3))).r; o = vec4(shifted(uCol * pow(g, 1.9) * uK_ * smoothstep(1., .7, r) * smoothstep(.255, .283, r), 5800., vD), 1.); }`;

// The glare a camera records round anything bright, and the point of light of a body too small to have a disc.
const GLARE_V = `${REL} ${DEPTH} ${POINT} in vec3 aDir; in vec4 aL; in float aCore; uniform vec2 uView; uniform float uPx; out vec2 v; out vec3 c; out float core, halo, size;
  void main(){ float D; vec3 dir = toShip(aDir, D); float m = aL.x, T = aL.y;
    if (D != 1.) m -= 2.5 * log(max(visRatio(T, D) / (D * D), 1e-12)) / 2.302585;
    float f = starFlux(min(m, 1.)), s = (m < 1. ? clamp(3.4 + (1. - m) * .34, 3.4, 9.) : starSize(starFlux(m))) * uPx;
    core = aCore * min(starLight(m), 7.);
    halo = aL.z * clamp((1.5 - m) * .075, 0., 1.5); float hs = aL.z > .5 ? clamp((1.5 - m) * .024, 0., .62) * uView.y : 0.;
    size = min(max(s * 2.2, hs), 1400.); core *= min(1., s * s / 2.25);
    v = position.xy; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * dir, 1.);
    if (q.w <= 0. || core + halo < .002) { gl_Position = vec4(2., 2., 2., 1.); return; }
    gl_Position = vec4(q.xy / q.w + position.xy * size / uView, logDepth(aL.w), 1.);
    c = bbody(T * D); c = mix(c, vec3(1.), .08); size /= max(s, 1.5); }`;
const GLARE_F = `in vec2 v; in vec3 c; in float core, halo, size; out vec4 o;
  void main(){ float r = length(v); if (r > 1.) discard; float p = r * size;               /* p: distance in star sizes */
    float a = core * exp(-p * p * 5.);
    float h = halo * (.55 * exp(-r * r * 110.) + .030 * pow(1. - r, 2.5) / (r + .05) + .10 * exp(-r * r * 14.) * (1. - r));
    o = vec4(c * (a + h), 1.); }`;

const NEBULA_V = `${REL} uniform vec3 uDir; uniform float uHalf, uAspect; out vec2 vUv; out float vD;
  void main(){ float D; vec3 c0 = uDir, x = normalize(cross(c0, vec3(0., 1., .013))), y = cross(x, c0); vec3 d = toShip(normalize(c0 + (x * position.x + y * position.y / uAspect) * uHalf), D);
    vUv = position.xy * .5 + .5; vD = D; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.); q.z = q.w * .9998; gl_Position = q; }`;
const NEBULA_F = `${REL} in vec2 vUv; in float vD; out vec4 o; uniform sampler2D uPic; uniform float uK_;
  void main(){ vec2 p = vUv * 2. - 1.; float m = smoothstep(1., .45, length(p)); vec3 c = texture(uPic, vUv).rgb; c = max(c - .06, 0.) / .94;
    o = vec4(shifted(c * c * m * uK_, 6000., vD), 1.); }`;

export class Worlds {
  // env: {T, K, r, tier, list, astronomy, nearStars, track(promise), warn}
  constructor(env) {
    Object.assign(this, env);
    const { T, list } = env;
    this.scene = new T.Scene();
    this.rel = env.rel;
    this.textures = new Map();
    this.meshes = new Map();
    this.sphere = new T.SphereGeometry(1, this.tier ? 160 : 96, this.tier ? 112 : 64);
    this.quad = new T.PlaneGeometry(2, 2);
    this.bodies = list.filter(p => ["earth", "sun", "planet", "star"].includes(p.type));
    this.sun = list.find(p => p.id === "Sun");
    this.hole = list.find(p => p.type === "hole");
    this.nebulae = list.filter(p => p.type === "gas").map(p => ({ p }));
    // absolute magnitude of the stars that are places: from the same catalogue rows
    this.mag = new Map([["Sun", 4.83]]);
    const found = (env.nearStars || []).map(s => ({ pos: galactic(s[1], s[2], s[3]), M: s[5] - 5 * Math.log10(s[3] / 32.6156) }));
    for (const b of this.bodies) if (b.type === "star") {
      const s = found.find(x => x.pos.distanceTo(b.pos) < 1e-6);
      this.mag.set(b.id, s && Number.isFinite(s.M) ? s.M : 10);
    }
    this.glare();
    this.a = new T.Vector3(); this.b = new T.Vector3(); this.c = new T.Vector3(); this.m4 = new T.Matrix4();
  }

  texture(url, srgb = true) {
    let t = this.textures.get(url);
    if (t) return t;
    const T = this.T;
    let done;
    const ready = new Promise(ok => { done = ok; });
    // SKY-239: in the phone app the large maps come through the store; without a network the _2k ones inside serve
    const ok = () => { t.userData.ok = true; this.K.touch?.(); done(); }, no = () => { this.warn(Error("No picture " + url)); done(); };
    t = window.SkyPacks ? window.SkyPacks.texture(T, url, ok, no, url.includes("/films/data/") ? url.replace(/_(4k|8k)\./, "_2k.") : null)
      : new T.TextureLoader().load(url, ok, undefined, no);
    t.encoding = srgb ? T.sRGBEncoding : T.LinearEncoding;
    t.wrapS = T.RepeatWrapping; t.anisotropy = 8;
    this.textures.set(url, t);
    this.track(ready);
    return t;
  }

  glare() {
    const T = this.T, n = this.bodies.length, geo = new T.InstancedBufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.gDir = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.gL = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.gCore = new T.InstancedBufferAttribute(new Float32Array(n), 1);
    geo.setAttribute("aDir", this.gDir); geo.setAttribute("aL", this.gL); geo.setAttribute("aCore", this.gCore);
    geo.instanceCount = n;
    this.glareU = { ...this.rel, uView: { value: new T.Vector2(1, 1) }, uPx: { value: 1 } };
    const mesh = new T.Mesh(geo, this.K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: this.glareU, vertexShader: GLARE_V, fragmentShader: GLARE_F }));
    mesh.frustumCulled = false; mesh.renderOrder = 10;
    this.scene.add(mesh);
  }

  // Meshes of one body, made when it first shows a disc.
  make(body) {
    const T = this.T, K = this.K, U = v => ({ value: v }), V3 = () => new T.Vector3();
    const base = { ...this.rel, uRel: U(V3()), uInvS2: U(new T.Vector3(1, 1, 1)), uBody: U(new T.Matrix3()), uLy: U(body.unit) };
    const group = new T.Group(), m = { group, base, parts: [], urls: [] };
    const phys = PHYS[body.id] || {};
    const add = (geometry, material, order) => {
      const mesh = new T.Mesh(geometry, material);
      mesh.frustumCulled = false; mesh.renderOrder = order || 0;
      group.add(mesh); m.parts.push(mesh);
      return mesh;
    };
    const tex = (url, srgb) => { m.urls.push(url); return this.texture(url, srgb); };
    if (body.type === "sun" || body.type === "star") {
      const k = body.type === "sun" ? 5772 : temperature(body.spectrum), c = this.K.hot(k);
      const col = body.type === "sun" ? [1, .88, .76] : c.map(x => x * .92 + .05);
      m.sun = add(this.sphere, K.mat({ uniforms: { ...base, uN: U(K.noiseBlock()), uCol: U(new T.Vector3(...col)), uGain: U(k < 4000 ? .8 : k > 8000 ? .78 : .72), uTime: U(0), uSpot: U(k < 6500 ? (k < 4000 ? 1.5 : 1) : 0), uCell: U(k < 4000 ? .55 : 1) }, vertexShader: SURFACE_V, fragmentShader: SUN_F })).material.uniforms;
      const pic = tex("./assets/films/data/hd/sun-corona" + (this.tier ? "_2k" : "-lo_2k") + ".webp", false);
      m.corona = add(this.quad, K.mat({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ...this.rel, uPic: U(pic), uDir: U(V3()), uHalf: U(.1), uLy: U(1), uK_: U(.55), uCol: U(new T.Vector3(...col)) }, vertexShader: CORONA_V, fragmentShader: CORONA_F }), 5).material.uniforms;
    } else {
      const big = this.tier === 2 ? "_4k" : "_2k", hd = "./assets/films/data/hd/";
      const earth = body.id === "earth", moon = body.id === "Moon";
      const url = earth ? hd + "earth-day" + big + ".webp" : moon ? hd + "moon-color" + big + ".webp"
        : body.id === "Uranus" ? null : body.map;
      const kind = earth ? 2 : moon ? -1 : body.id === "Uranus" ? 3 : /Jupiter|Saturn|Neptune|Venus/.test(body.id) ? 1 : 0;
      const ring = body.id === "Saturn" ? tex("./assets/planets/saturn_rings_uvis.png", false) : null;
      const uniforms = { ...base, uSun: U(V3()), uPole: U(V3()), uKind: U(kind), uHas: U(0), uRingOn: U(ring ? 1 : 0), uTime: U(0),
        uBase: U(new T.Color(BASE[body.id] || "#999999").convertSRGBToLinear()), uRing: U(ring),
        uMap: U(url ? tex(url) : null), uNight: U(earth ? tex(hd + "earth-night" + big + ".webp") : null),
        uCloud: U(earth ? tex(hd + "earth-cloud" + big + ".webp", false) : null), uHeight: U(moon ? tex(hd + "moon-height" + big + ".webp", false) : null) };
      m.surface = uniforms;
      add(this.sphere, K.mat({ uniforms, vertexShader: SURFACE_V, fragmentShader: PLANET_F }));
      const air = { earth: { tau: [.045, .105, .26], tint: [1, 1, 1], top: 1.03, h: .0042 }, Mars: { tau: [.07, .045, .03], tint: [1, .74, .55], top: 1.04, h: .007 } }[body.id];
      if (air) {
        const s = air.top;
        const u = { ...base, uBody: U(new T.Matrix3()), uInvS2: U(new T.Vector3(1, 1, 1)), uSun: uniforms.uSun, uTau: U(new T.Vector3(...air.tau)), uTint: U(new T.Vector3(...air.tint)), uTop: U(s), uH: U(air.h) };
        m.air = u;
        add(this.sphere, K.mat({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: u, vertexShader: SURFACE_V, fragmentShader: AIR_F }), 2);
      }
      if (ring) {
        const g = new T.RingGeometry(1.24, 2.33, 360, 6);
        g.rotateX(-Math.PI / 2);
        m.ring = { ...this.rel, uRel: base.uRel, uBody: U(new T.Matrix3()), uLy: base.uLy, uRing: U(ring), uSun: uniforms.uSun, uPole: uniforms.uPole };
        add(g, K.mat({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: m.ring, vertexShader: RING_V, fragmentShader: RING_F }), 3);
        m.ownGeometry = g;
      }
    }
    m.phys = phys;
    this.scene.add(group);
    this.meshes.set(body.id, m);
    return m;
  }

  drop(id) {
    const m = this.meshes.get(id);
    if (!m) return;
    this.scene.remove(m.group);
    for (const p of m.parts) p.material.dispose();
    m.ownGeometry?.dispose();
    this.meshes.delete(id);
    const used = new Set([...this.meshes.values()].flatMap(x => x.urls));
    for (const url of m.urls) if (!used.has(url)) { this.textures.get(url)?.dispose(); this.textures.delete(url); }
  }

  // The body's own axes at date ms, in the scene: x to longitude 0 on the equator, y to 90 E, z to the north pole.
  basis(body, ms) {
    const { prime, pole } = this.axes(body, PHYS[body.id] || {}, ms);
    return { x: prime, y: pole.clone().cross(prime), z: pole };
  }

  axes(body, phys, ms) {
    const T = this.T, [ra, dec] = phys.pole || [0, 90];
    const pole = equatorial(Math.cos(dec * deg) * Math.cos(ra * deg), Math.cos(dec * deg) * Math.sin(ra * deg), Math.sin(dec * deg)).normalize();
    let prime;
    if (body.id === "earth" && this.astronomy) {
      const a = this.astronomy.SiderealTime(new Date(ms)) * 15 * deg;
      prime = equatorial(Math.cos(a), Math.sin(a), 0);
    } else if (body.id === "Moon" || phys.of) {
      const planet = this.list.find(p => p.id === (phys.of || "earth"));
      prime = this.a.subVectors(planet.pos, body.pos).clone();
    } else {
      prime = new T.Vector3(1, 0, 0).applyAxisAngle(pole, ((ms / 86400000 / (phys.day || 1)) % 1) * 2 * Math.PI);
    }
    prime.addScaledVector(pole, -prime.dot(pole)).normalize();
    return { prime, pole };
  }

  // Orientation of a body at date ms: its axis, and which way longitude 0 points.
  orient(body, m, ms) {
    const phys = m.phys, { prime, pole } = this.axes(body, phys, ms);
    const side = prime.clone().cross(pole), k = 1 - (phys.flat || 0);
    const set = (matrix, s, sy) => matrix.set(prime.x * s, pole.x * sy, side.x * s, prime.y * s, pole.y * sy, side.y * s, prime.z * s, pole.z * sy, side.z * s);
    set(m.base.uBody.value, 1, k);
    m.base.uInvS2.value.set(1, 1 / (k * k), 1);
    if (m.air) { set(m.air.uBody.value, m.air.uTop.value, m.air.uTop.value * k); m.air.uInvS2.value.set(1, 1, 1); }
    if (m.ring) set(m.ring.uBody.value, 1, 1);
    if (m.surface) m.surface.uPole.value.copy(pole);
  }

  update(ship, cam, f, W, H, ms, time) {
    const focal = H / 2 / Math.tan(cam.fov * Math.PI / 360), px = Math.max(.8, H / 900);
    const forward = this.c.set(0, 0, -1).applyQuaternion(cam.quaternion);
    this.glareU.uView.value.set(W, H); this.glareU.uPx.value = px;
    let cover = 0;
    const keep = [];
    const to = this.b;
    this.bodies.forEach((body, i) => {
      ship.to(body, to);
      const d = Math.max(to.length(), body.unit * 1.02), dir = to.clone().divideScalar(d);
      const radius = focal * Math.tan(Math.asin(Math.min(.98, body.unit / d)));
      const shining = body.type === "sun" || body.type === "star";
      // how bright from here
      let m, k = 5772, lit = 1;
      if (shining) {
        m = this.mag.get(body.id) + 5 * Math.log10(d / 32.6156);
        k = body.type === "sun" ? 5772 : temperature(body.spectrum);
      } else {
        const sun = this.a.subVectors(this.sun.pos, body.pos), sunLy = sun.length();
        const phase = Math.acos(Math.max(-1, Math.min(1, sun.dot(to) / -(sunLy * d || 1))));
        m = planetMagnitude(PHYS[body.id]?.H ?? 0, sunLy / AU_LY, d / AU_LY, phase);
        lit = (1 + Math.cos(phase)) / 2;
        k = body.id === "Mars" ? 4300 : /Uranus|Neptune|earth/.test(body.id) ? 8000 : 5200;
      }
      const disc = body.id === this.landed ? 1 : smoothstep(.7, 2.2, radius);
      if (body.id === this.landed) m = 99;
      this.gDir.array.set([dir.x, dir.y, dir.z], i * 3);
      this.gL.array.set([m, k, shining ? 1 : 0, d], i * 4);
      this.gCore.array[i] = 1 - disc;
      // the disc itself
      let mesh = this.meshes.get(body.id);
      if (radius > .6) {
        mesh ||= this.make(body);
        keep.push(body.id);
      }
      if (mesh) {
        mesh.group.visible = radius > .6 && body.id !== this.landed;
        if (mesh.group.visible) {
          mesh.base.uRel.value.copy(to).divideScalar(body.unit);
          this.orient(body, mesh, ms);
          if (mesh.surface) {
            mesh.surface.uSun.value.subVectors(this.sun.pos, body.pos).normalize();
            mesh.surface.uTime.value = time;
            mesh.surface.uHas.value = mesh.surface.uMap.value?.userData.ok ? 1 : 0;
          }
          if (mesh.sun) mesh.sun.uTime.value = time;
          if (mesh.corona) {
            mesh.corona.uDir.value.copy(dir); mesh.corona.uHalf.value = Math.min(6, body.unit / Math.sqrt(Math.max(1e-30, d * d - body.unit * body.unit)) / .285);
            mesh.corona.uLy.value = d; mesh.corona.uK_.value = (body.type === "sun" ? .42 : .26) * smoothstep(2, 14, radius);
          }
        }
      }
      // what fills the picture makes the camera close down: the faint sky goes
      if (radius > 1) {
        const facing = smoothstep(.1, .8, forward.dot(dir) + Math.asin(Math.min(1, body.unit / d)) * .7);
        cover += Math.min(1, Math.PI * radius * radius / (W * H)) * (shining ? 4 : lit) * facing;
      }
      if (shining && m < -4) cover += smoothstep(-4, -28, m) * .9 * smoothstep(.3, .95, forward.dot(dir));
    });
    this.gDir.needsUpdate = this.gL.needsUpdate = this.gCore.needsUpdate = true;
    // Far behind: give the memory back. The two newest discs stay.
    for (const id of [...this.meshes.keys()]) if (!keep.includes(id) && this.meshes.size > 2) this.drop(id);
    this.nebula(ship, focal, f);
    this.blackHole(ship, cam, f, time);
    return Math.min(1.6, cover);
  }

  // A nebula far off: the photograph, in the direction it is seen in. Near: universe.mjs flies the volume.
  nebula(ship, focal, f) {
    const T = this.T;
    for (const n of this.nebulae) {
      const to = ship.to(n.p, this.b), d = to.length(), units = d / n.p.unit, radius = focal * n.p.unit / Math.max(d, n.p.unit);
      const weight = smoothstep(5.5, 9, units) * smoothstep(.6, 3, radius) * (n.p.id === "M42" ? 1 : .8);
      if (weight < .004) { if (n.mesh) n.mesh.visible = false; continue; }
      if (!n.mesh) {
        const pic = this.texture("./assets/dso/" + n.p.id + "-s.webp", false);
        n.u = { ...this.rel, uPic: { value: pic }, uDir: { value: new T.Vector3() }, uHalf: { value: .01 }, uAspect: { value: 1 }, uK_: { value: 1 } };
        n.mesh = new T.Mesh(this.quad, this.K.mat({ transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: n.u, vertexShader: NEBULA_V, fragmentShader: NEBULA_F }));
        n.mesh.frustumCulled = false; n.mesh.renderOrder = -1;
        this.scene.add(n.mesh);
      }
      const img = n.u.uPic.value.image;
      n.mesh.visible = !!n.u.uPic.value.userData.ok;
      n.u.uAspect.value = img?.width ? img.width / img.height : 1;
      n.u.uDir.value.copy(to).divideScalar(d);
      n.u.uHalf.value = n.p.unit / d * Math.min(1, n.u.uAspect.value);
      n.u.uK_.value = .75 * weight;
    }
  }

  // Sgr A*: the lensing shader of the app, bending the ship's own sky (a cube picture taken by universe.mjs).
  blackHole(ship, cam, f, time) {
    const hole = this.hole;
    if (!hole) return;
    const to = ship.to(hole, this.b), units = to.length() / hole.unit;
    this.holeWeight = smoothstep(Math.log10(9000), Math.log10(1500), Math.log10(units)) * (1 - smoothstep(.15, .4, f.beta));
    if (this.holeWeight < .002) { if (this.lens) this.lens.visible = false; return; }
    const T = this.T, U = v => ({ value: v });
    if (!this.lens) {
      const lut = window.SkyPhysicsCore.buildSchwarzschildLUT(512);
      const table = new T.DataTexture(lut.rgba, lut.size, 1, T.RGBAFormat);
      table.minFilter = table.magFilter = T.LinearFilter; table.needsUpdate = true;
      const sky = "vec3 skyCol(vec3 dW, float bOff) { vec3 d = normalize(dW); return textureCube(uCube, d).rgb; }\n\n    ";
      let frag = window.SkyBlackHoleShaders.FRAG;
      const from = frag.indexOf("vec3 skyCol("), until = frag.indexOf("float lookupLutPhi(");
      frag = frag.slice(0, from) + sky + frag.slice(until);
      frag = frag.replace("uniform sampler2D uMilkyWayMap;", "uniform samplerCube uCube; uniform float uFade, uSkyExpo;")
        .replace("vec3 bg = cap ? vec3(0.0) : skyCol(uFromDisk * outD, abs(b - BC)) * 0.5;", "vec3 bg = cap ? vec3(0.0) : skyCol(uFromDisk * outD, abs(b - BC));")
        .replace("vec3 finalCol = (1.0 - exp(-em * 1.2)) + trans * bg;", "vec3 finalCol = (1.0 - exp(-em * 0.9)) * 1.5 + trans * bg * uSkyExpo;")
        .replace("gl_FragColor = vec4(finalCol, 1.0);", "gl_FragColor = vec4(finalCol, uFade);");
      // the disc is tilted a little towards the way the ship comes from (+X is away from the Sun)
      const tilt = new T.Matrix4().makeRotationFromEuler(new T.Euler(.09, 0, -.16));
      const toDisk = new T.Matrix3().setFromMatrix4(tilt);
      this.cube = U(null);
      this.lensU = {
        uCube: this.cube, uFade: U(1), uSkyExpo: U(1), uDeflectLut: U(table), uSpecTex: U(null), uHasLut: U(1), uHasSpecTex: U(0), uHasMap: U(1),
        uLutLogMin: U(lut.logMin), uLutLogMax: U(lut.logMax), uLutMaxPhi: U(lut.maxPhi), uExposure: U(1), uGamma: U(2.2),
        uSteps: U(this.tier ? 130 : 70), uDtK: U(120 / (this.tier ? 130 : 70)), uDiskI: U(.85), uDiskT: U(5200), uDiskOut: U(11), uTime: U(0), uRs: U(1),
        uHawkingGlow: U(0), uSpecOn: U(0), uSpecEnergy: U(.35), uNightVision: U(0), uCosmicTint: U(new T.Vector3(1, 1, 1)), uFloor: U(new T.Vector3()),
        uCamPos: U(new T.Vector3()), uBhPos: U(new T.Vector3()), uInvProj: U(new T.Matrix4()), uCamWorld: U(new T.Matrix4()),
        uToDisk: U(toDisk), uFromDisk: U(toDisk.clone().transpose()), uSkyInv: U(new T.Matrix3())
      };
      this.lens = new T.Mesh(this.quad, new T.ShaderMaterial({ uniforms: this.lensU, vertexShader: window.SkyBlackHoleShaders.VERT, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false }));
      this.lens.frustumCulled = false; this.lens.renderOrder = -2;
      this.lens.onBeforeRender = (_r, _s, camera) => {
        this.lensU.uInvProj.value.copy(camera.projectionMatrixInverse);
        this.lensU.uCamWorld.value.extractRotation(camera.matrixWorld);
      };
      this.scene.add(this.lens);
    }
    this.lens.visible = !!this.cube.value;
    this.lensU.uCamPos.value.copy(to).divideScalar(-hole.unit);
    this.lensU.uFade.value = this.holeWeight;
    // the camera exposes for the disc over the last part of the approach: the sky darkens as the disc grows,
    // so the disc arrives nearly white on a dark sky without a jump of the picture's brightness
    const near = smoothstep(Math.log10(40), Math.log10(14), Math.log10(to.length() / hole.unit));
    this.lensU.uSkyExpo.value = 1 - .81 * near * near;
    this.lensU.uTime.value = time;
  }
}
