// SKY-240. Real ground seen from low orbit: a quadtree of tiles (see tools/build-surface.py), each a mesh displaced by
// true heights, lit per pixel from those heights and the Sun's true direction, with the shadows of the relief.
// Everything is computed in the body's own frame in km, relative to the eye, so nothing jitters near the ground;
// `rot` turns that frame into the scene's.
import { DEPTH } from "./heavens.mjs";
import { KM_PER_LY } from "./navigation.mjs";
import { SEG, key, parent, visible, screenError } from "./quadtree.mjs";

const ROOT = "./assets/surface/";
// by device class: how coarse the picture may get, and the most tiles held
const CLASS = [{ error: 2.3, most: 60, steps: 12, sky: 10 }, { error: 1.7, most: 90, steps: 18, sky: 14 }, { error: 1.25, most: 160, steps: 28, sky: 20 }];
// scatter and extinction per km at the ground, scale heights km, how far forward the haze throws light
const AIRS = {
  earth: { top: 80, R: [.0058, .0135, .0331], HR: 8, M: [.0032, .0032, .0032], Mx: [.0036, .0036, .0036], HM: 1.2, g: .76, fill: [.07, .11, .2] },
  Mars: { top: 90, R: [.0001, .00018, .0004], HR: 11, M: [.0048, .0036, .0023], Mx: [.0052, .0048, .0043], HM: 11, g: .7, fill: [.05, .032, .022] }
};


// Light scattered by the air between the eye and a point, or along a ray that leaves the planet (single scattering).
const AIR = `
  uniform vec3 uBR, uBM, uBX, uSun; uniform float uHR, uHM, uG, uR, uTop;
  float chap(float x, float mu){ float c = sqrt(1.5708 * x); if (mu >= 0.) return c / ((c - 1.) * mu + 1.);
    float x0 = x * sqrt(max(0., 1. - mu * mu)); return 2. * sqrt(1.5708 * x0) * exp(min(30., x - x0)) - c / ((c - 1.) * -mu + 1.); }
  vec3 sunThrough(vec3 p){ float r = length(p), mu = dot(p, uSun) / r, h = max(r - uR, 0.);
    if (mu < 0. && r * sqrt(1. - mu * mu) < uR) return vec3(0.);
    return exp(-(uBR * uHR * exp(-h / uHR) * chap(r / uHR, mu) + uBX * uHM * exp(-h / uHM) * chap(r / uHM, mu))); }
  /* from eye e along d between t0 and t1: the light gathered, and what is left of what lies behind */
  vec3 scatter(vec3 e, vec3 d, float t0, float t1, int N, out vec3 left){
    float c = dot(d, uSun), pr = .0597 * (1. + c * c), g2 = uG * uG, pm = .1194 * (1. - g2) * (1. + c * c) / ((2. + g2) * pow(1. + g2 - 2. * uG * c, 1.5));
    vec3 L = vec3(0.), tau = vec3(0.); float prev = 0.;
    for (int i = 0; i < N; i++) {
      float f = (float(i) + .5) / float(N), t = mix(t0, t1, f), ds = (t1 - t0) / float(N);
      vec3 p = e + d * t; float h = max(length(p) - uR, 0.), a = exp(-h / uHR), m = exp(-h / uHM);
      vec3 step_ = (uBR * a + uBX * m) * ds, mid = exp(-tau - .5 * step_); tau += step_;
      vec3 sun = sunThrough(p), many = vec3(.045) * smoothstep(-.15, .3, dot(normalize(p), uSun));
      vec3 lobe = vec3(1.);
      #ifdef MARS
      lobe = mix(lobe, vec3(.5, .85, 1.7), smoothstep(.45, .95, c) * (1. - smoothstep(.08, .4, dot(normalize(p), uSun))));
      #endif
      L += mid * (sun * (uBR * a * pr + uBM * lobe * m * pm) + many * (uBR * a + uBM * m)) * ds;
    }
    left = exp(-tau); return L * 4.5; }`;

const VERT = `${DEPTH} uniform vec3 uOff; uniform mat3 uRot; out vec2 vUv; out vec3 vE, vTr, vIn;
  #ifdef AIR
  ${AIR}
  uniform vec3 uEye; uniform float uHaze;
  #endif
  void main(){ vUv = uv; vec3 e = uOff + position; vE = e; vec3 w = uRot * e; float d = length(w);
    vTr = vec3(1.); vIn = vec3(0.);
    #ifdef AIR
    vec3 dir = e / max(length(e), 1e-4); float b = dot(uEye, dir), top = uR + uTop, q = b * b - dot(uEye, uEye) + top * top;
    float t0 = q > 0. ? max(-b - sqrt(q), 0.) : d; vIn = scatter(uEye, dir, min(t0, d), d, 8, vTr);
    // the veil over the ground is drawn thinner than it is: true single scattering washes the colours out
    vIn *= uHaze; vTr = mix(vec3(1.), vTr, uHaze);
    #endif
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * w, 1.); p.z = logDepth(d / ${KM_PER_LY.toExponential(8)}) * p.w; gl_Position = p; }`;

const FRAG = `uniform sampler2D uCol, uH, uFar; uniform vec4 uColAt, uFarAt, uBox; uniform vec3 uSun, uEyeB, uGain, uNight;
  uniform float uR, uN, uFarN, uC, uLo, uHi, uTop_, uBump, uPixel;
  in vec2 vUv; in vec3 vE, vTr, vIn; out vec4 o;
  #ifdef CLOUDS
  uniform sampler2D uCloud, uLamps;
  #endif
  #if defined(CLOUDS) || defined(FINE)
  uniform sampler3D uNoise;
  #endif
  #ifdef FINE
  uniform vec2 uFine;          // km: the largest made-up feature, and how rough
  vec4 hash4(vec3 c){ uvec3 q = uvec3(ivec3(c)) * uvec3(1597334673u, 3812015801u, 2798796415u);
    uint n = (q.x ^ q.y ^ q.z) * 1597334673u; return vec4(uvec4(n, n * 16807u, n * 48271u, n * 69621u) >> 16u) / 65535.; }
  /* small craters below what was measured: one layer of cells s km wide, the same number in each layer's cells, so
     that there are four times as many of half the size. g gathers the slope, bright the pale rims of young ones. */
  void craters(vec3 p, vec3 up, float s, float w, inout vec3 g, inout float bright){
    vec3 q = p / s, base = floor(q - .5);
    for (int i = 0; i < 8; i++) {
      vec3 c = base + vec3(i & 1, (i >> 1) & 1, i >> 2); vec4 h = hash4(c);
      if (h.w > .75) continue;
      vec3 d = q - (c + .25 + .5 * h.xyz); float deep = dot(d, up); vec3 t = d - up * deep;
      vec4 k = hash4(c + vec3(311., 57., 911.)); float r = .13 + .22 * k.x * k.x, x = length(t) / r;
      if (x > 2. || abs(deep) > .4) continue;
      float a = w * (1. - smoothstep(.25, .4, abs(deep))), young = k.y * k.y;
      g += t / max(length(t), 1e-6) * (x < 1. ? .8 * x : -.4 * exp(-(x - 1.) * 4.)) * a * (.45 + .55 * young);
      bright += a * young * young * exp(-(x - 1.) * (x - 1.) * 7.);
    }
  }
  #endif
  float height(vec2 p){ return texture(uH, (clamp(p, -.5 / (uN - 3.), 1. + .5 / (uN - 3.)) * (uN - 3.) + 1.5) / uN).r; }
  float farHeight(vec2 p){ vec2 q = uFarAt.xy + p * uFarAt.z; return texture(uFar, (clamp(q, 0., 1.) * (uFarN - 3.) + 1.5) / uFarN).r; }
  float rnd(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
  #ifdef CLOUDS
  vec2 lonlat(vec3 u){ return vec2(atan(u.y, u.x) / 6.2831853 + .5, .5 - asin(clamp(u.z, -1., 1.)) / 3.14159265); }
  /* Blue Marble's cloud map is coarse from this height: finer billows are added where it is neither clear nor full */
  float cover(vec3 p, float lod){ vec3 u = normalize(p); float c = textureLod(uCloud, lonlat(u), lod).r;
    float a = texture(uNoise, p / 173.).r, b = texture(uNoise, p / 41. + .37).b, f = texture(uNoise, p / 11.3 + .71).a;
    float n = (a - .5) * .9 + (b - .5) * .55 + (f - .5) * .3 * (1. - smoothstep(.6, 2.5, lod + 2.));
    return smoothstep(.2, .96, c + n * 1.25 * smoothstep(.01, .25, c) * (1.15 - c)); }
  #endif
  void main(){
    float dit = rnd(gl_FragCoord.xy);
    if (dit < uLo || dit >= uHi) discard;
    float lat = uBox.y - uBox.w * vUv.y, lon = uBox.x + uBox.z * vUv.x, cl = cos(lat);
    vec3 up = vec3(cl * cos(lon), cl * sin(lon), sin(lat)), east = vec3(-sin(lon), cos(lon), 0.), north = cross(up, east);
    /* slopes over one post's width, no wider: half the detail would be lost */
    float e = .5 / (uN - 3.), sx = uBox.z * max(cl, .02) * uR * 1000., sy = uBox.w * uR * 1000.;
    float dhe = (height(vUv + vec2(e, 0.)) - height(vUv - vec2(e, 0.))) / (2. * e * sx);
    float dhn = (height(vUv - vec2(0., e)) - height(vUv + vec2(0., e))) / (2. * e * sy);
    vec3 slope = (east * dhe + north * dhn) * uBump, V = -normalize(vE), S = uSun;
    vec2 cp = uColAt.xy + vUv * uColAt.z, tc = (cp * uC + 1.) / (uC + 2.);
    vec3 albedo = texture(uCol, tc).rgb;
    float pix = length(vE) * uPixel;          // km of ground in one pixel
    // where the picture is coarser than the screen its edges are drawn a little firmer
    float grown = uBox.w * uR / max(uC * uColAt.z, 1.) / max(pix, 1e-4);
    if (grown > 1.1) {
      float o1 = 1. / (uC + 2.);
      vec3 round_ = (texture(uCol, tc + vec2(o1, 0.)).rgb + texture(uCol, tc - vec2(o1, 0.)).rgb + texture(uCol, tc + vec2(0., o1)).rgb + texture(uCol, tc - vec2(0., o1)).rgb) * .25;
      albedo = max(albedo + (albedo - round_) * min(1.2, (grown - 1.1) * 1.), albedo * .5);
    }
    #ifdef FINE
    {
      vec3 p = uEyeB + vE, g = vec3(0.); float bright = 0.;
      for (int k = 0; k < 4; k++) {
        float s = uFine.x * 1.45 / float(1 << k), seen = smoothstep(1.6, 3.6, s * .6 / pix);
        if (seen <= 0.) break;
        craters(p, up, s, seen * uFine.y, g, bright);
      }
      float near = smoothstep(2., 5., uFine.x / pix);      // none where a pixel is as wide as the features
      if (near > 0.) {
        vec4 n1 = texture(uNoise, p / (uFine.x * 5.3)), n2 = texture(uNoise, p / (uFine.x * 1.7) + .37);
        vec3 j = (n1.rgb - .5) * .5 + (n2.gba - .5) * .5;
        g += (j - up * dot(j, up)) * .36 * near * uFine.y;
        albedo *= 1. + (n2.r - .5) * .07 * near * uFine.y;
      }
      slope += g;
      albedo *= 1. + .16 * min(bright, 1.);
    }
    #endif
    #ifdef MARS
    // the mosaic's colours are pale: dust and dark basalt are drawn further apart, as the eye sees them
    float grey = dot(albedo, vec3(.3, .59, .11));
    albedo = max(grey + (albedo - grey) * 1.2, 0.) * pow(max(grey, .004) / .14, .55) * vec3(1.06, .9, .6);
    #endif
    vec3 N = normalize(up - slope);
    float su = dot(up, S), lit = 1.;
    /* the shadow of the relief: walk towards the Sun along the ground, which falls away with the body's curve */
    if (su < .7) {
      vec2 sh = vec2(dot(S, east), dot(S, north)); float hz = max(length(sh), 1e-4), rise = su / hz;
      float span = uTop_ / max(rise + sqrt(max(0., rise * rise + 2. * uTop_ / (uR * 1000.))), 1e-3) * 2.;
      float first = min(sy * e, sx * e) * .9, last = clamp(span, first * 8., 260000.);
      if (su < -sqrt(2. * uTop_ / (uR * 1000.)) - .01) lit = 0.;
      else {
        vec2 go = vec2(sh.x / (hz * sx), -sh.y / (hz * sy));
        // far ground: a shadow finer than a few pixels only flickers
        float soft = length(vE) * uPixel * 900.;
        float h0 = height(vUv), grow = pow(last / first, 1. / float(STEPS)), d = first * (.9 + .2 * rnd(gl_FragCoord.yx)), hid = 0.;
        for (int i = 0; i < STEPS; i++) {
          vec2 p = vUv + go * d;
          float h = (p.x < 0. || p.y < 0. || p.x > 1. || p.y > 1.) ? farHeight(p) - farHeight(vUv) + h0 : height(p);
          float over = h - h0 - d * rise - d * d / (2000. * uR);
          /* the Sun is half a degree wide, and a post's width blurs the edge a little more */
          hid = max(hid, over / (d * .0093 + first * .12 + 6. + soft));
          if (hid >= .5) break;
          d *= grow;
        }
        lit = 1. - clamp(hid + .5 * step(.001, hid), 0., 1.);
      }
    }
    #ifdef CLOUDS
    float seaAt = (1. - step(.5, height(vUv))) * smoothstep(.0, .025, albedo.b - albedo.r);
    // land keeps its colours through the air; open water is dark but where it mirrors the Sun
    float tone = dot(albedo, vec3(.3, .59, .11));
    albedo = max(tone + (albedo - tone) * 1.28, 0.) * mix(1.05, .6, seaAt);
    #endif
    float mu = max(dot(N, V), 0.), m = max(dot(N, S), 0.) * lit;
    float unseen = 1. - step(.0006, albedo.r + albedo.g);
    albedo = mix(albedo * uGain, vec3(.035, .035, .04), unseen);
    vec3 c;
    #ifdef AIR
      float low = smoothstep(-.1, .16, su);
      vec3 sunlight = sunLight(up);
      c = albedo * (sunlight * m * 1.3 + fillLight * smoothstep(-.14, .35, su) * (.6 + .4 * dot(N, up)) + .0015);
    #else
      /* bare rock: the dust gives light back evenly (Lommel-Seeliger), and a little more straight from behind */
      c = albedo * mix(m, 1.7 * m / (m + mu + .08), .55) * 1.45 * (1. + .22 * smoothstep(.95, 1., dot(S, V)));
      /* sunlit slopes all round fill the shadows a little; the night side has only the light of its neighbour */
      c += albedo * (.02 * smoothstep(-.02, .25, su) * (.5 + .5 * dot(N, up)) + uNight);
    #endif
    #ifdef CLOUDS
      vec3 eye = uEyeB, ray = -V; float dist = length(vE);
      float b = dot(eye, ray), rc = uR + 6., q = b * b - dot(eye, eye) + rc * rc;
      vec3 at = eye + ray * (q > 0. ? -b - sqrt(q) : dist);
      float lod = clamp(log2(max(dist * uPixel / max(.35, dot(up, V)), 1.) / 9.8), 0., 7.);
      float cov = cover(at, lod);
      vec3 ground = vE + eye;
      float shade = cover(ground + S * (6. / max(su, .12)), lod + .6);
      float sea = seaAt;
      float glint = max(dot(reflect(-S, up), V), 0.);
      c += sunlight * sea * (pow(glint, 260.) * 2.4 + pow(glint, 24.) * .12) * smoothstep(0., .15, su);
      c *= 1. - .75 * shade * smoothstep(0., .12, su);
      // the night lights are a few kilometres to the texel: drawn sharper, and broken into districts by noise
      vec3 lamps = textureLod(uLamps, lonlat(up), clamp(lod - 1., 0., 6.)).rgb;
      float lit_ = dot(lamps, vec3(.33));
      float town = .2 + 2.6 * smoothstep(.46, .68, texture(uNoise, ground / 23.).a) * smoothstep(.3, .75, texture(uNoise, ground / 6.1).a + .25 * smoothstep(1.5, 4., lod));
      c += lamps * sqrt(lit_) * 2.4 * vec3(1.25, .95, .62) * (1. - smoothstep(-.14, .04, su)) * town;
      vec3 cu = normalize(at);
      vec3 cloud = sunLight(cu) * max(dot(cu, S) + .03, 0.) * 1.02 + fillLight * 1.3 * smoothstep(-.12, .3, su) + .0012;
      // thick cloud is brighter than thin, and its tops are uneven
      float thick = texture(uNoise, ground / 211.).r * .65 + texture(uNoise, ground / 67. + .2).r * .35;
      c = mix(c, cloud * (.42 + .3 * cov) * (.75 + .5 * thick), cov * .93);
    #endif
    o = vec4(c * vTr + vIn, 1.);
  }`;

const SKY_V = `${DEPTH} uniform vec3 uRight, uUp, uFwd; out vec3 vRay;
  void main(){ vRay = uFwd + uRight * position.x + uUp * position.y; gl_Position = vec4(position.xy, .99999, 1.); }`;
const SKY_F = `${AIR} uniform vec3 uEye; in vec3 vRay; out vec4 o;
  void main(){ vec3 d = normalize(vRay); float b = dot(uEye, d), ee = dot(uEye, uEye), rg = uR - 6.;
    if (b < 0. && ee - b * b < rg * rg) discard;
    vec3 glow = vec3(0.);
    #ifdef GLOW
    // airglow: oxygen shines green in a thin shell about 95 km up, seen edge on above the night limb
    if (b < 0.) { vec3 near = uEye - d * b; float up_ = (length(near) - uR - 95.) / 4.5;
      glow = vec3(.012, .05, .022) * exp(-up_ * up_) * (1. - smoothstep(-.2, .08, dot(normalize(near), uSun))); }
    #endif
    float top = uR + uTop, q = b * b - ee + top * top; if (q <= 0.) { if (glow.g < 1e-4) discard; o = vec4(glow, 0.); return; }
    q = sqrt(q); float t0 = max(-b - q, 0.), t1 = -b + q; if (t1 <= t0) discard;
    float g = b * b - ee + uR * uR; if (b < 0. && g > 0.) t1 = -b - sqrt(g);
    vec3 left; vec3 L = scatter(uEye, d, t0, t1, SKY_STEPS, left);
    o = vec4(L + glow, 1. - dot(left, vec3(.333))); }`;

export class Ground {
  // env: {T, K, tier, scene, load(path) -> Promise<Response>, warn, touched()}
  constructor(env) {
    Object.assign(this, env);
    this.spec = CLASS[this.tier] || CLASS[1];
    const T = this.T;
    this.group = new T.Group(); this.group.visible = false;
    this.scene.add(this.group);
    this.index = new T.BufferAttribute(gridIndex(), 1);
    this.tiles = new Map();
    this.jobs = new Map();
    this.generation = 0; this.job = 0; this.frame = 0; this.bytes = 0; this.fetched = 0;
    this.world = null;
  }

  // Start on a world: its index, then the two coarsest levels, which are never given back.
  async open(id, dir) {
    if (this.world?.id === id) return this.world.ready;
    this.close();
    const generation = this.generation, T = this.T;
    const world = this.world = { id, dir, failed: new Set(), misses: 0, files: new Map(), textures: [] };
    world.ready = (async () => {
      const response = await this.load(ROOT + dir + "/index.json");
      const index = await response.json();
      if (generation !== this.generation) return false;
      world.index = index;
      world.has = index.tiles.map(ids => new Set(ids));
      const blank = world.blank = new T.DataTexture(new Uint8Array([120, 120, 120, 255]), 1, 1);
      blank.needsUpdate = true;
      world.shared = { uSun: { value: new T.Vector3(1, 0, 0) }, uEyeB: { value: new T.Vector3() }, uEye: { value: new T.Vector3() }, uRot: { value: new T.Matrix3() },
        uGain: { value: new T.Vector3(...(GAIN[id] || [1, 1, 1])) }, uNight: { value: new T.Vector3(...(NIGHT[id] || [0, 0, 0])) },
        uR: { value: index.radius }, uTop_: { value: 9000 }, uBump: { value: 1 }, uPixel: { value: .001 } };
      if (AIRS[id]) { this.air(world, AIRS[id]); world.shared.uHaze = { value: id === "earth" ? .55 : .8 }; }
      if (FINE[id]) Object.assign(world.shared, { uFine: { value: new T.Vector2(FINE[id][0] / 1000, FINE[id][1]) }, uNoise: { value: this.K.noiseBlock() } });
      if (id === "earth") await this.clouds(world);
      world.shared.uTop_.value = TOP[id] || 9000;
      world.loaded = true;                   // every uniform is there: tiles may be made
      return true;
    })();
    return world.ready;
  }

  air(world, a) {
    const T = this.T, U = v => ({ value: v }), V = v => U(new T.Vector3(...v)), s = world.shared;
    Object.assign(s, { uBR: V(a.R), uBM: V(a.M), uBX: V(a.Mx), uHR: U(a.HR), uHM: U(a.HM), uG: U(a.g), uTop: U(a.top) });
    world.fill = a.fill;
    const u = { ...s, uRight: U(new T.Vector3()), uUp: U(new T.Vector3()), uFwd: U(new T.Vector3()) };
    const quad = new T.BufferGeometry();
    quad.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const mat = this.K.mat({ uniforms: u, vertexShader: SKY_V, fragmentShader: `#define SKY_STEPS ${this.spec.sky}\n` + (world.id === "Mars" ? "#define MARS\n" : "#define GLOW\n") + SKY_F,
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
    const sky = world.sky = new T.Mesh(quad, mat);
    sky.frustumCulled = false; sky.renderOrder = 3; sky.userData.u = u;
    this.group.add(sky);
  }

  async clouds(world) {
    const T = this.T, size = this.tier === 2 ? "_4k" : "_2k";
    const get = async name => {
      const response = await this.load("./assets/films/data/hd/earth-" + name + size + ".webp");
      const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
      const t = new T.Texture(bitmap);
      t.flipY = false; t.wrapS = T.RepeatWrapping; t.encoding = name === "night" ? T.sRGBEncoding : T.LinearEncoding; t.needsUpdate = true;
      world.textures.push(t);
      return t;
    };
    const [cloud, night] = await Promise.all([get("cloud"), get("night")]);
    Object.assign(world.shared, { uCloud: { value: cloud }, uLamps: { value: night }, uNoise: { value: this.K.noiseBlock() } });
  }

  material(world) {
    const T = this.T, U = v => ({ value: v });
    const air = !!AIRS[world.id];
    const defines = `#define STEPS ${this.spec.steps}\n` + (air ? "#define AIR\n" : "") + (world.id === "earth" ? "#define CLOUDS\n" : "") +
      (world.id === "Mars" ? "#define MARS\n" : "") + (FINE[world.id] ? "#define FINE\n" : "");
    const light = air ? AIR.replace(/uniform vec3 uBR, uBM, uBX, uSun; uniform float uHR, uHM, uG, uR, uTop;/,
      "uniform vec3 uBR, uBM, uBX; uniform float uHR, uHM, uG, uTop;") +
      `\n vec3 sunLight(vec3 u){ return sunThrough(u * (uR + 1.)); }\n const vec3 fillLight = vec3(${world.fill.join(",")});\n` : "";
    const head = air ? "uniform vec3 uSun; uniform float uR;\n" : "";
    const frag = defines + (air ? head + light + FRAG.replace("uniform vec3 uSun, uEyeB, uGain, uNight;", "uniform vec3 uEyeB, uGain, uNight;")
      .replace("uniform float uR, uN,", "uniform float uN,") : FRAG);
    return this.K.mat({
      uniforms: { ...world.shared, uOff: U(new T.Vector3()), uCol: U(world.blank), uH: U(null), uFar: U(null), uColAt: U(new T.Vector4(0, 0, 1, 0)),
        uFarAt: U(new T.Vector4(0, 0, 1, 0)), uBox: U(new T.Vector4()), uN: U(3), uFarN: U(3), uC: U(1), uLo: U(0), uHi: U(1) },
      vertexShader: (air ? "#define AIR\n" : "") + (world.id === "Mars" ? "#define MARS\n" : "") + VERT, fragmentShader: frag, side: T.DoubleSide
    });
  }

  exists(l, x, y) {
    return this.world.has[l]?.has(y * (2 << l) + x) || false;
  }

  request(tile) {
    if (this.jobs.has(tile.key) || this.world.failed.has(tile.key)) return;
    const world = this.world, generation = this.generation;
    const job = { id: ++this.job, tile, generation };
    this.jobs.set(tile.key, job);
    const fail = error => {
      this.jobs.delete(tile.key);
      if (generation !== this.generation) return;
      // ask again later, and later still while nothing at all comes: the network may be away
      world.failed.add(tile.key); setTimeout(() => world.failed.delete(tile.key), 8000 * 2 ** Math.min(4, Math.floor(world.misses++ / 20)));
      this.warn?.(error);
    };
    this.member(world, tile).then(buffer => {
      if (generation !== this.generation) return;          // the ship has gone elsewhere
      this.fetched++; world.misses = 0;
      this.decoder().postMessage({ id: job.id, buffer, level: tile.l, x: tile.x, y: tile.y, radius: world.index.radius }, [buffer]);
      job.fail = fail;
    }).catch(fail);
  }

  // A file holds the four children of a tile, one after the other (level 0: its two tiles). Siblings asked for
  // together share one request.
  member(world, tile) {
    const name = tile.l + "-" + (tile.x >> 1) + "-" + (tile.y >> 1);
    let file = world.files.get(name);
    if (!file) {
      file = this.load(ROOT + world.dir + "/" + name + ".bin").then(r => r.arrayBuffer()).then(b => { this.bytes += b.byteLength; return b; });
      world.files.set(name, file);
      file.catch(() => world.files.delete(name));
      for (const old of world.files.keys()) { if (world.files.size <= 6) break; world.files.delete(old); }
    }
    return file.then(buffer => {
      const d = new DataView(buffer), k = tile.l ? (tile.y & 1) * 2 + (tile.x & 1) : tile.x;
      let at = 0;
      for (let i = 0; ; i++) {
        const length = 26 + d.getUint32(at + 18, true) + d.getUint32(at + 22, true);
        if (i === k) return buffer.slice(at, at + length);
        at += length;
      }
    });
  }

  decoder() {
    if (this.worker) return this.worker;
    this.worker = new Worker(new URL("./ground-worker.js", import.meta.url));
    this.arrived = [];
    this.worker.onmessage = e => { this.arrived.push(e.data); this.touched?.(); };
    return this.worker;
  }

  // A split needs four siblings. Drain one ready batch, yielding early if mesh
  // preparation is expensive. Requests and memory still use the original caps.
  receiveReady(now = () => performance.now()) {
    if (!this.arrived?.length) return;
    const until = now() + 2;
    for (let i = 0; i < 4 && this.arrived.length; i++) {
      this.receive();
      if (now() >= until) break;
    }
  }

  receive() {
    const data = this.arrived?.shift();
    if (!data) return;
    const found = [...this.jobs.values()].find(j => j.id === data.id);
    if (!found) { data.bitmap?.close(); return; }
    if (data.error) { found.fail?.(Error(data.error)); return; }
    this.jobs.delete(found.tile.key);
    const T = this.T, world = this.world, tile = found.tile;
    const H = new T.DataTexture(data.h, data.n + 2, data.n + 2, T.RedFormat, T.HalfFloatType);
    H.minFilter = H.magFilter = T.LinearFilter; H.unpackAlignment = 2; H.needsUpdate = true;
    let colour = null;
    if (data.bitmap) {
      colour = new T.Texture(data.bitmap);
      colour.flipY = false; colour.encoding = T.sRGBEncoding; colour.minFilter = T.LinearMipmapLinearFilter;
      colour.anisotropy = 8; colour.needsUpdate = true;
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(data.pos, 3));
    geometry.setAttribute("uv", new T.BufferAttribute(data.uv, 2));
    geometry.setIndex(this.index);
    const mesh = new T.Mesh(geometry, this.material(world));
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1;
    this.group.add(mesh);
    Object.assign(tile, { mesh, H, colour, n: data.n, c: data.c, top: data.top, low: data.low, mid: data.mid, reach: data.reach, used: this.frame, split: false, fade: 0 });
    const u = mesh.material.uniforms, size = Math.PI / (1 << tile.l);
    u.uBox.value.set(-Math.PI + tile.x * size, Math.PI / 2 - tile.y * size, size, size);
    u.uH.value = H; u.uN.value = data.n + 2;
    // colour of its own, or a part of an ancestor's
    let a = tile, s = 1, ox = 0, oy = 0;
    while (!a.colour && a.l > 0) { ox = ox / 2 + (a.x & 1) / 2; oy = oy / 2 + (a.y & 1) / 2; s /= 2; a = this.tiles.get(parent(a)); if (!a?.mesh) break; }
    if (a?.colour) { u.uCol.value = a.colour; u.uC.value = a.c; u.uColAt.value.set(ox, oy, s, 0); }
    // the ground two levels up, for shadows that come from beyond the tile
    let f = tile, k = 1, fx = 0, fy = 0;
    for (let i = 0; i < 2 && f.l > 0; i++) {
      const up = this.tiles.get(parent(f));
      if (!up?.mesh) break;
      fx = fx / 2 + (f.x & 1) / 2; fy = fy / 2 + (f.y & 1) / 2; k /= 2; f = up;
    }
    u.uFar.value = f.mesh ? f.H : H; u.uFarN.value = (f.mesh ? f.n : data.n) + 2; u.uFarAt.value.set(fx, fy, k, 0);
    // the card has its own copy now: the decoded arrays are kept only as long as three.js needs them
    this.K.touch?.();
  }

  tile(l, x, y) {
    const k = key(l, x, y);
    let t = this.tiles.get(k);
    if (!t) { t = { key: k, l, x, y }; this.tiles.set(k, t); }
    return t;
  }

  // view: {eye [km, body frame], rot (Matrix3 body->scene), sun [body frame], camera, height (render px), dt, still}
  update(view) {
    const world = this.world;
    if (!world?.loaded) return;
    this.frame++;
    this.receiveReady();
    const s = world.shared, T = this.T, cam = view.camera;
    s.uRot.value.copy(view.rot); s.uSun.value.set(...view.sun).normalize(); s.uEyeB.value.set(...view.eye); s.uEye.value.set(...view.eye);
    // the camera's axes in the body frame, for culling
    const inv = view.rot.clone().transpose();
    const right = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).applyMatrix3(inv),
      upv = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion).applyMatrix3(inv),
      fwd = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).applyMatrix3(inv);
    const ty = Math.tan(cam.fov * Math.PI / 360), tx = ty * cam.aspect;
    const look = { eye: view.eye, radius: world.index.radius, right: right.toArray(), up: upv.toArray(), forward: fwd.toArray(), tx, ty, pixel: 2 * ty / view.height, top: (TOP[world.id] || 9000) / 1000 };
    s.uPixel.value = look.pixel;
    if (world.sky) {
      const u = world.sky.userData.u;
      u.uRight.value.copy(right).multiplyScalar(tx); u.uUp.value.copy(upv).multiplyScalar(ty); u.uFwd.value.copy(fwd);
    }
    for (const t of this.tiles.values()) if (t.mesh) t.mesh.visible = false;
    this.wanted = [];
    this.drawn = 0; this.triangles = 0;
    for (let y = 0; y < 1; y++) for (let x = 0; x < 2; x++) {
      const t = this.tile(0, x, y);
      if (t.mesh) this.visit(t, look, view, 0, 1);
      else this.wanted.push([1e9, t]);
    }
    // nearest to the eye and largest on the screen first; level 1 before anything finer
    this.wanted.sort((a, b) => b[0] - a[0]);
    for (const [, t] of this.wanted) {
      if (this.jobs.size >= 4) break;
      this.request(t);
    }
    this.evict();
  }

  visit(tile, look, view, lo, hi) {
    if (!visible(tile, look)) return;
    tile.used = this.frame;
    const l = tile.l + 1;
    let split = false;
    if (l < (this.most ?? this.world.index.levels.length) && this.exists(l, 2 * tile.x, 2 * tile.y)) {
      const error = screenError(tile, look);
      split = error > this.spec.error * (tile.split ? .85 : 1);
      if (split) {
        const children = [0, 1, 2, 3].map(i => this.tile(l, 2 * tile.x + (i & 1), 2 * tile.y + (i >> 1)));
        for (const c of children) if (!c.mesh) { this.wanted.push([error + (l < 2 ? 1e6 : 0), c]); split = false; }
        for (const c of children) if (c.mesh) c.used = this.frame;
      }
    }
    // a change of level runs through a half a second of dithering, so nothing pops
    if (split && !tile.split) { tile.split = true; tile.fade = view.still ? 1 : 0; }
    if (tile.split) {
      tile.fade = Math.max(0, Math.min(1, tile.fade + (split ? view.dt : -view.dt) / .5));
      if (!split && tile.fade <= 0) tile.split = false;
    }
    if (!tile.split) return this.draw(tile, look, lo, hi);
    const cut = lo + (hi - lo) * tile.fade;
    if (tile.fade < 1) this.draw(tile, look, cut, hi);
    for (let i = 0; i < 4; i++) {
      const c = this.tiles.get(key(l, 2 * tile.x + (i & 1), 2 * tile.y + (i >> 1)));
      if (c?.mesh) this.visit(c, look, view, lo, cut);
      else if (tile.fade >= 1) { tile.split = false; return this.draw(tile, look, lo, hi); }
    }
  }

  draw(tile, look, lo, hi) {
    const m = tile.mesh, u = m.material.uniforms, e = look.eye, c = tile.mid;
    m.visible = true;
    u.uOff.value.set(c[0] - e[0], c[1] - e[1], c[2] - e[2]);
    u.uLo.value = lo; u.uHi.value = hi;
    this.drawn++; this.triangles += this.index.count / 3;
  }

  free(tile) {
    if (tile.mesh) {
      this.group.remove(tile.mesh);
      tile.mesh.geometry.dispose(); tile.mesh.material.dispose();
      tile.H.dispose();
      if (tile.colour) { tile.colour.dispose(); tile.colour.image?.close?.(); }
    }
    this.tiles.delete(tile.key);
  }

  get held() {
    let n = 0;
    for (const t of this.tiles.values()) if (t.mesh) n++;
    return n;
  }

  // Over the ceiling, the longest unused leaves go; a tile stays while it has finer ones, which borrow from it.
  evict() {
    for (const t of this.tiles.values()) if (!t.mesh && t.used === undefined && !this.jobs.has(t.key)) this.tiles.delete(t.key);
    let extra = this.held - this.spec.most;
    if (extra <= 0) return;
    const busy = new Set();
    for (const t of this.tiles.values()) if (t.mesh && t.l) busy.add(parent(t));
    for (const job of this.jobs.values()) if (job.tile.l) busy.add(parent(job.tile));
    const old = [...this.tiles.values()].filter(t => t.mesh && t.l > 1 && t.used < this.frame && !busy.has(t.key)).sort((a, b) => a.used - b.used);
    for (const t of old) {
      if (extra-- <= 0) break;
      this.free(t);
    }
  }

  // Are the tiles this view asks for all here? (tests and pictures)
  get settled() {
    return !!this.world?.loaded && !this.jobs.size && !(this.arrived?.length) && !this.wanted?.length;
  }
  // Is there ground to show at all?
  get covered() {
    return !!this.world?.index && !!this.tiles.get("0-0-0")?.mesh && !!this.tiles.get("0-1-0")?.mesh;
  }

  close() {
    this.generation++;
    this.jobs.clear();
    for (const data of this.arrived || []) data.bitmap?.close();
    if (this.arrived) this.arrived.length = 0;
    for (const t of [...this.tiles.values()]) this.free(t);
    const world = this.world;
    if (world) {
      if (world.sky) { this.group.remove(world.sky); world.sky.geometry.dispose(); world.sky.material.dispose(); }
      for (const t of world.textures) { t.dispose(); t.image?.close?.(); }
      world.blank?.dispose();
    }
    this.world = null;
    this.group.visible = false;
    this.drawn = 0;
  }
}
// below this size (m) nothing was measured finely enough to show from the orbit: small craters and rough ground are
// made up there, lit by the same Sun. The second number is how rough. The panel and the credits say so.
export const FINE = { Moon: [1200, 1], Mars: [2000, .5], Mercury: [1800, .9], Pluto: [1200, .35], Enceladus: [1200, .6], Charon: [1500, .7], Ceres: [2000, .9] };
// tallest relief over the datum, m: how far shadows and the horizon have to be looked for
const TOP = { Moon: 11000, Mars: 22000, earth: 9000, Mercury: 10000, Pluto: 7000, Enceladus: 6000, Charon: 10000, Ceres: 12000 };
const GAIN = { Moon: [1, 1, 1], Mars: [1.22, 1.06, .92], earth: [1.1, 1.1, 1.1], Mercury: [.86, .85, .84], Pluto: [1, 1, 1],
  Charon: [.62, .62, .63], Enceladus: [.82, .82, .84] };
const NIGHT = { Moon: [.0016, .0022, .0032], Pluto: [.0006, .0007, .001] };

function gridIndex() {
  const side = SEG + 1, out = [];
  for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) {
    const a = j * side + i, b = a + 1, c = a + side, d = c + 1;
    out.push(a, c, b, b, c, d);
  }
  // the skirt: each edge of the grid joined to its ring
  const edges = [i => i, i => SEG * side + i, i => i * side, i => i * side + SEG];
  edges.forEach((edge, k) => {
    const ring = side * side + k * side;
    for (let i = 0; i < SEG; i++) out.push(edge(i), ring + i, edge(i + 1), edge(i + 1), ring + i, ring + i + 1);
  });
  return new Uint16Array(out);
}
