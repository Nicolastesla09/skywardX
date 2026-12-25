/* SKY-164: the jump between places. HYPOTHETICAL: no known technology can do this. A mouth opens ahead and swallows the view, a tunnel
   hides the loading of the next place, and a second mouth opens on it. No strobing: brightness only changes smoothly. */
(function () {
  "use strict";
  const T = window.THREE, IN = 1.9, MIN = 3.4, OUT = 1.7, ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const FRAG = `precision highp float; in vec2 p; out vec4 o; uniform mat3 uR; uniform vec2 uTan; uniform float uT, uIn, uOut, uRush;
  float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){
    vec3 d = normalize(uR * vec3(p * uTan, -1.)), q = d; float th = acos(clamp(-d.z, -1., 1.));
    q.xy += vec2(sin(uT * .8), cos(uT * .6)) * .07 * smoothstep(.0, .5, th) * smoothstep(1.4, .5, th); float r = max(length(q.xy), 1e-3), z = -q.z / r, a = atan(q.y, q.x), s = a + z * .10 + uT * .12;
    vec3 w = vec3(cos(s), sin(s), 0.) * 1.7, f = vec3(0., 0., z * .55 + uT * 2.1); float n = n3(w * 1.3 + f) * .55 + n3(w * 2.9 + f * 2.1) * .28 + n3(w * 6.3 + f * 3.7) * .17, near = smoothstep(9., .6, z);
    vec3 col = mix(vec3(.0012, .003, .009), vec3(.004, .034, .055), n * near); col += vec3(.03, .46, .30) * pow(smoothstep(.50, .86, n), 1.6) * near * .9 + vec3(.95, .66, .28) * pow(smoothstep(.66, .92, n), 2.) * near * .5;
    for (int i = 0; i < 3; i++) { float fi = float(i), c = 64. + 58. * fi, x = (a / 6.2831853 + .5) * c, id = floor(x), h = h1(id + fi * 311.), u = fract(x) - .5, k = fract(z * (.05 + .05 * h) + uT * (.55 + .8 * h) + h * 9.);
      float line = smoothstep(.10 + .16 * h, 0., abs(u)) * smoothstep(.0, .75, k) * smoothstep(1., .93, k) * step(.42, h1(id * 3.7 + fi)); col += mix(vec3(.62, .82, 1.), vec3(.55, 1., .80), h1(id + 9.)) * line * smoothstep(14., 1.4, z) * (.85 - .18 * fi); }
    col += vec3(.55, .82, 1.) * exp(-th * 13.) * .8;                                        // light at the far end
    // the two mouths: the first one spreads over the old view, the second one opens on the new view
    float edge = .05 + .10 * n, cov = uIn >= 1. ? 1. : smoothstep(uIn * 2.9 + edge * .4, uIn * 2.9 - edge, th), hole = uOut <= 0. ? 0. : smoothstep(uOut * 2.9 + edge * .4, uOut * 2.9 - edge, th);
    float ri = uIn > 0. && uIn < 1. ? th - uIn * 2.9 : 9., ro = uOut > 0. && uOut < 1. ? th - uOut * 2.9 : 9.; float ring = exp(-abs(ri) * 26.) * smoothstep(0., .06, uIn) + exp(-abs(ro) * 26.) * smoothstep(0., .06, uOut);
    float al = cov * (1. - hole); vec3 add = mix(vec3(.45, .85, 1.), vec3(.5, 1., .75), n) * ring * .75;
    // thin streaks in front of the ship while it gathers speed
    { float x = (a / 6.2831853 + .5) * 150., id = floor(x), h = h1(id + 77.), k = fract(z * .06 + uT * (.8 + h) + h * 5.); add += vec3(.75, .88, 1.) * smoothstep(.16, 0., abs(fract(x) - .5)) * smoothstep(.3, .9, k) * smoothstep(1., .94, k) * step(.72, h) * smoothstep(.25, .9, th) * uRush * (1. - al) * .5; }
    col = col / (1. + col * .35); o = vec4(pow(max(col * al + add, 0.), vec3(1. / 2.)), al);
  }`;
  class Jump {
    constructor() {
      this.u = { uR: { value: new T.Matrix3() }, uTan: { value: new T.Vector2() }, uT: { value: 0 }, uIn: { value: 0 }, uOut: { value: 0 }, uRush: { value: 0 } }; this.scene = new T.Scene(); this.cam = new T.Camera(); this.stage = ""; this.wait = [];
      const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: this.u, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: "out vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: FRAG })); m.frustumCulled = false; this.scene.add(m); this.stop();
    }
    get on() { return this.stage !== ""; }
    get covered() { return this.stage === "in" && this.t >= IN || this.stage === "tunnel"; }
    start() { this.stage = "in"; this.t = 0; this.time = 0; this.ready = this.hurry = false; }
    aim() { if (this.stage === "in" || this.stage === "tunnel") this.ready = false; else this.start(); }   // a new target, also in the middle of a jump
    full() { return this.stage === "tunnel" ? Promise.resolve() : new Promise((r) => this.wait.push(r)); }
    arrive() { this.ready = true; }
    skip() { this.hurry = true; }
    stop() { this.stage = ""; this.t = 0; this.k = 0; this.wide = 0; }
    /* returns true in the step that ends the jump */
    step(dt) {
      if (!this.on) return false; if (this.hurry) dt *= 2.5; this.t += dt; this.time += dt; const u = this.u; u.uT.value = this.time;
      if (this.stage === "in") { const x = this.t / IN; this.k = ease(x * 1.6); this.wide = ease(x) ** 2 * 34; u.uRush.value = ease(x * 1.4); u.uIn.value = Math.max(0, x - 0.38) / 0.62 < 1 ? (Math.max(0, x - 0.38) / 0.62) ** 1.8 : 1; u.uOut.value = 0; if (x >= 1) { this.stage = "tunnel"; this.t = 0; for (const r of this.wait.splice(0)) r(); } }
      else if (this.stage === "tunnel") { this.k = 1; u.uIn.value = 1; u.uRush.value = 0; if (this.ready && (this.hurry || this.t >= MIN)) { this.stage = "out"; this.t = 0; } }
      else { const x = this.t / OUT; this.k = 1 - ease(x * 1.15); this.wide = (1 - ease(x)) ** 2 * 34; u.uRush.value = (1 - ease(x)) * 0.8; u.uIn.value = 1; u.uOut.value = Math.max(1e-4, Math.min(1, x / 0.72) ** 1.9); if (x >= 1) { this.stop(); return true; } }
      return false;
    }
    pose(tan, aspect, yaw, pitch, roll) { this.u.uTan.value.set(tan * aspect, tan); this.u.uR.value.setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch, yaw, roll || 0, "YXZ"))); }
    /* 0..1 for the instruments */
    progress() { return this.stage === "in" ? this.t / IN * 0.3 : this.stage === "tunnel" ? 0.3 + 0.5 * Math.min(1, this.t / MIN) : 0.8 + 0.2 * Math.min(1, this.t / OUT); }
  }
  window.ExploreJump = Jump;
})();
