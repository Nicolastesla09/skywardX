// SKY-245. The jump as seen from the deck. FICTION: nothing known can do this.
//   charge (2.5 s): the ship's own sky at a speed running up to .9999 of light — real stars gathering ahead (this part
//     is the page's relativity, drawn by universe.mjs from `beta`);
//   passage: the old sky, bent round the ship as by a point lens, shrinks to one brilliant point ahead; a dark stretch
//     with a few long threads in the colours of the two skies; then the new sky opens out of the point, the goal
//     swelling to its true size.
// Brightness changes only smoothly: no flashes, no strobing. With reduced motion: a slow dissolve.
const CHARGE = 2.5, PASS = 3.4, DISSOLVE = 1.8;
const RAPIDITY = Math.atanh(.9999);
const SWAP = .46;          // share of the passage at which the new sky must be there
const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

const VERT = "out vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }";
// Both skies are copies of the picture as it stood on the screen: they are drawn back as they are.
const FRAG = `precision highp float; in vec2 v; out vec4 o;
uniform sampler2D uOld, uNew; uniform float uU, uAsp, uCalm, uHas; uniform vec3 uCore;
float soft(float a, float b, float x){ float k = clamp((x - a) / (b - a), 0., 1.); return k * k * (3. - 2. * k); }
float dith(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453) - .5; }
// A copy of a sky, what stood at radius far shown at radius r: beyond the edge of the copy there is only the dark.
vec3 sky(sampler2D pic, vec2 p, float from){
  vec2 t = p / max(length(p), 1e-4) * from / vec2(uAsp, 1.) + .5;
  float beyond = max(max(-t.x, t.x - 1.), max(-t.y, t.y - 1.));
  return texture(pic, 1. - abs(1. - mod(t, 2.))).rgb * (1. - soft(0., .08, beyond));
}
void main(){
  vec2 p = (v - .5) * vec2(uAsp, 1.); float r = length(p), diag = .5 * length(vec2(uAsp, 1.)), u = uU;
  if (uCalm > .5) { vec3 old = texture(uOld, v).rgb; o = vec4(mix(old, uHas > .5 ? texture(uNew, v).rgb : old, soft(0., 1., u)), 1.); return; }
  vec3 col = vec3(0.);
  // The old sky, drawn into a point. It is bent on the way as by a point lens (Einstein radius e): what lay behind the
  // point stands in a ring around it, and surface brightness is kept, as lensing keeps it.
  float a = clamp(u / .46, 0., 1.);
  if (a < 1.) {
    float m = 1. - soft(0., 1., a), e = .085 * sin(3.14159265 * a) * (.3 + .7 * m);
    float from = (r - e * e / max(r, 1e-4)) / max(m, 1e-3);
    float inside = 1. - soft(m * diag * .75, m * diag * 1.3 + e * 1.6, r);
    col = sky(uOld, p, from) * inside * (1. - soft(.84, 1., a));
  }
  // the dark stretch, with the faintest breath of the two skies' own colour about the point
  float dark = soft(.2, .45, u) * (1. - soft(.64, .92, u));
  col += uCore * dark * .018 * exp(-r * 2.6);
  // the point ahead: there from before the old sky is gone until the new one has opened
  float point = soft(.1, .42, u) * (1. - soft(.62, .84, u));
  if (point > 0.) {
    float grow = 1. + 1.3 * soft(.45, .62, u);
    col += uCore * point * (1.5 * exp(-r * r * 30000. / grow) + .34 * exp(-r * 42. / grow) + .06 * exp(-r * 8.)
      + .18 * exp(-abs(p.y) * 520.) * exp(-abs(p.x) * 6.));
  }
  // The new sky opens out of the point, the goal swelling to its true size.
  float b = clamp((u - .52) / .48, 0., 1.);
  if (b > 0. && uHas > .5) {
    // The opening is shaped like the picture itself and stays inside the copy while the copy is small.
    float grown = soft(0., 1., b), m = mix(.22, 1., grown), E = m * .96 + soft(.72, 1., grown) * .9, far = 2. * length(p / vec2(uAsp, 1.));
    // near the rim the light is drawn outward a little; never folded over
    float pull = 1. + .16 * (1. - grown) * soft(0., E, far);
    float window_ = (1. - soft(E - .12 - .26 * E, E, far)) * soft(0., .12, b);
    col = col * (1. - window_) + sky(uNew, p, r * pull / m) * window_;
    col = mix(col, texture(uNew, v).rgb, soft(.9, 1., b));
  }
  o = vec4(col + dith(gl_FragCoord.xy) / 255., 1.);
}`;

// The threads: long thin streaks of light leaving the point, bending as they go.
const THREAD_V = `precision highp float; uniform float uU, uTime, uAsp; uniform vec3 uPal[12]; out vec3 c; out float w; out float side;
float h(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
void main(){
  float i = position.z, t = position.x; side = position.y;
  float a = h(i) * 6.2831853, speed = .45 + .55 * h(i + 3.), phase = fract(h(i + 7.) + uTime * speed * .55);
  float head = .012 * exp(phase * 4.7), rr = head * (1. - (.35 + .3 * h(i + 11.)) * t);
  // all bent the same way round, most near the point: light going about the ship
  float bend = .55 + .75 * h(i + 13.), ang = a + bend * .085 / (rr + .07);
  float ang2 = a + bend * .085 / (rr * 1.03 + .07);
  vec2 at = vec2(cos(ang), sin(ang)) * rr, next = vec2(cos(ang2), sin(ang2)) * rr * 1.03, along = normalize(next - at);
  float width = (.0009 + .005 * rr) * (.5 + h(i + 17.)) * (1. - .8 * t);
  vec2 p = at + vec2(-along.y, along.x) * side * width;
  int k = int(mod(i, 6.)) + (h(i + 23.) < smoothstep(.3, .7, uU) ? 6 : 0);
  // the hue of the sky it comes from, a little fuller than the eye would see it
  c = clamp(mix(vec3(dot(uPal[k], vec3(.3, .6, .1))), uPal[k], 1.7), 0., 1.2);
  w = smoothstep(0., .14, phase) * (1. - smoothstep(.8, 1., phase)) * (1. - t) * smoothstep(.16, .36, uU) * (1. - smoothstep(.6, .8, uU)) * (.45 + .55 * h(i + 19.));
  // as the new sky opens (the same growth as in the sky's shader) the threads are left outside it
  float grown = smoothstep(0., 1., (uU - .52) / .48), E = mix(.22, 1., grown) * .96 + smoothstep(.72, 1., grown) * .9;
  if (grown > 0.) w *= smoothstep(E * .5, E * 1.05, 2. * length(vec2(cos(ang), sin(ang)) * rr / vec2(uAsp, 1.)));
  gl_Position = vec4(p / vec2(uAsp, 1.) * 2., 0., 1.);
}`;
const THREAD_F = "precision highp float; in vec3 c; in float w; in float side; out vec4 o; void main(){ float s = 1. - side * side; o = vec4(c * w * s * 1.15, 1.); }";

// Six colours of a sky, from the picture of it: the brighter the pixel the likelier its colour is taken.
const PLAIN = ["#cfe0ff", "#ffffff", "#ffe9c4", "#ffd2a0", "#b9d2ff", "#fff4e6"];
export function palette(data, fallback = PLAIN) {
  const picks = [];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], top = Math.max(r, g, b);
    if (top > 24) picks.push([top + 2 * (top - Math.min(r, g, b)), r / top, g / top, b / top]);
  }
  picks.sort((p, q) => q[0] - p[0]);
  const out = [];
  for (const [, r, g, b] of picks) {
    if (out.every(c => Math.abs(c[0] - r) + Math.abs(c[1] - g) + Math.abs(c[2] - b) > .12)) out.push([r, g, b]);
    if (out.length === 6) break;
  }
  for (let i = 0; out.length < 6; i++) {
    const n = parseInt(fallback[i % fallback.length].slice(1), 16);
    out.push([(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]);
  }
  return out;
}

export class Leap {
  constructor() { this.stop(); this.gl = null; }
  get on() { return this.stage !== ""; }
  get charging() { return this.stage === "charge"; }
  // True once the old sky has been copied: the ship may be moved.
  get covered() { return this.stage === "passage" && this.old; }
  start(calm = false) {
    this.stop(); this.calm = calm; this.stage = "charge";
  }
  arrive() { this.there = true; }
  skip() { if (this.on) this.hurry = true; }
  stop() {
    Object.assign(this, { stage: "", t: 0, time: 0, u: 0, old: false, there: false, hurry: false, fresh: false, k: 0, wide: 0, beta: 0, charge: 0 });
  }
  progress() { return this.stage === "charge" ? this.t / CHARGE * .4 : this.stage === "passage" ? .4 + .6 * this.u : 0; }
  /* One frame of dt seconds; true in the step that ends the jump. */
  step(dt) {
    if (!this.on) return false;
    if (this.hurry) dt *= 3;
    this.t += dt; this.time += dt;
    if (this.stage === "charge") {
      const x = Math.min(1, this.t / CHARGE);
      this.charge = x;
      // The speed runs up evenly in rapidity, so the sky keeps gathering from the first moment to the last.
      this.beta = this.calm ? 0 : Math.tanh(RAPIDITY * Math.pow(x, 1.3));
      this.wide = this.calm ? 0 : 9 * ease(x);
      this.k = .65 * ease(x);
      if (x >= 1) { this.stage = "passage"; this.t = 0; }
      return false;
    }
    const length = this.calm ? DISSOLVE : PASS;
    let u = this.t / length;
    // The dark stretch lasts as long as the next place takes to be there.
    if (!this.there && u > SWAP * (this.calm ? 0 : 1)) { u = this.calm ? 0 : SWAP; this.t = u * length; }
    this.u = Math.min(1, u);
    if (this.old) { this.beta = 0; this.wide = 0; }
    this.k = this.calm ? .4 * (1 - this.u) : this.u < .5 ? .65 + .35 * ease(this.u * 4) : 1 - ease((this.u - .5) * 2);
    this.charge = 1 - ease(this.u * 3);
    if (u >= 1) { this.stop(); return true; }
    return false;
  }
  build(renderer) {
    const T = window.THREE;
    const uniforms = { uOld: { value: null }, uNew: { value: null }, uU: { value: 0 }, uAsp: { value: 1 }, uCalm: { value: 0 }, uHas: { value: 0 },
      uCore: { value: new T.Vector3(.86, .92, 1) }, uTime: { value: 0 }, uPal: { value: Array.from({ length: 12 }, () => new T.Vector3(1, 1, 1)) } };
    const material = options => new T.ShaderMaterial(Object.assign({ glslVersion: T.GLSL3, uniforms, depthTest: false, depthWrite: false }, options));
    const scene = new T.Scene(), sky = new T.Mesh(new T.PlaneGeometry(2, 2), material({ vertexShader: VERT, fragmentShader: FRAG }));
    sky.frustumCulled = false; scene.add(sky);
    const points = [], index = [], COUNT = 84, PARTS = 18;
    for (let i = 0; i < COUNT; i++) for (let j = 0; j <= PARTS; j++) {
      const at = points.length / 3;
      points.push(j / PARTS, -1, i, j / PARTS, 1, i);
      if (j < PARTS) index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setIndex(index);
    const threads = new T.Mesh(geometry, material({ vertexShader: THREAD_V, fragmentShader: THREAD_F, transparent: true, blending: T.AdditiveBlending, side: T.DoubleSide }));
    threads.frustumCulled = false; threads.renderOrder = 1; scene.add(threads);
    this.gl = { uniforms, scene, threads, cam: new T.Camera(), size: new T.Vector2(), old: null, next: null, at: new T.Vector2() };
    this.colours(renderer, 0);
    this.colours(renderer, 6);
  }
  // The colours of what is on the screen now, into the threads' palette from place `from`.
  colours(renderer, from) {
    let data = [];
    try {
      const c = document.createElement("canvas");
      c.width = 160; c.height = 90;
      const g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(renderer.domElement, 0, 0, c.width, c.height);
      data = g.getImageData(0, 0, c.width, c.height).data;
    } catch {}
    palette(data).forEach((c, i) => this.gl.uniforms.uPal.value[from + i].set(...c));
  }
  grab(renderer, name) {
    const g = this.gl, T = window.THREE;
    renderer.getDrawingBufferSize(g.size);
    let t = g[name];
    if (!t || t.image.width !== g.size.x || t.image.height !== g.size.y) {
      t?.dispose();
      t = g[name] = new T.FramebufferTexture(g.size.x, g.size.y, T.RGBAFormat);
      t.minFilter = t.magFilter = T.LinearFilter;
    }
    renderer.setRenderTarget(null);
    renderer.copyFramebufferToTexture(g.at, t);
    return t;
  }
  /* Called after the sky is on the screen and before the deck is drawn over it. */
  draw(renderer) {
    if (this.stage !== "passage") return;
    if (!this.gl) this.build(renderer);
    const g = this.gl, u = g.uniforms;
    if (!this.old) {
      u.uOld.value = this.grab(renderer, "old");
      this.colours(renderer, 0);
      this.old = true;
    } else if (this.there) {
      // the live sky of the new place, as it is in this frame
      u.uNew.value = this.grab(renderer, "next");
      if (!this.fresh) { this.colours(renderer, 6); this.fresh = true; }
    }
    renderer.getDrawingBufferSize(g.size);
    u.uU.value = this.u; u.uTime.value = this.time; u.uAsp.value = g.size.x / g.size.y; u.uCalm.value = this.calm ? 1 : 0; u.uHas.value = this.fresh ? 1 : 0;
    if (!this.fresh) u.uNew.value = u.uOld.value;
    g.threads.visible = !this.calm;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(g.scene, g.cam);
    renderer.autoClear = auto;
  }
}
