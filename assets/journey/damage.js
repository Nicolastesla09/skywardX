/* SKY-180: damage that looks real. One fracture picture, broken like real plate and pane (a crushed middle of small
   shards, long jagged cracks running out, branches, arcs between them), laid on the hull and the cabin glass, turned and
   sized for each knock. Also the sparks, smoke and engine fire of a hurt ship. The picture is made in code from a seed. */
(function (global) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

  /* RGBA, size x size, the blow at the middle: r open gap, g broken edge beside it, b and a the lean of each shard.
     pane: glass breaks straighter and finer than plate, in a web of rays and chords */
  function fracture(size, seed, pane) {
    const data = new Uint8Array(size * size * 4), rnd = (i, k) => hash(i + seed * 131, k);
    /* cracks as chains of short straight pieces that wander, thinning towards their ends */
    const segs = [];
    const run = (x, y, a, len, w, id, depth) => {
      const n = Math.max(2, Math.round(len / 0.085));
      for (let i = 0; i < n; i++) {
        a += (rnd(id * 17 + i, 3) - 0.5) * (pane ? 0.2 : 0.75);
        const nx = x + Math.cos(a) * len / n, ny = y + Math.sin(a) * len / n, w0 = w * (1 - i / n), w1 = w * (1 - (i + 1) / n);
        segs.push([x, y, nx, ny, w0, w1]); x = nx; y = ny;
        if (depth < 2 && rnd(id * 29 + i, 5) < (depth ? 0.16 : pane ? 0.14 : 0.3) / (pane && depth ? 2 : 1)) run(x, y, a + (rnd(id + i, 6) < 0.5 ? -1 : 1) * (pane ? 0.25 + 0.4 * rnd(id + i, 7) : 0.5 + 0.7 * rnd(id + i, 7)), len * (0.22 + 0.3 * rnd(id + i, 8)), w1 * 0.7, id * 31 + i + 1, depth + 1);
      }
    };
    const rays = pane ? 13 : 9;
    for (let i = 0; i < rays; i++) run(0, 0, (i + 0.7 * rnd(i, 1)) / rays * 6.2832, 0.42 + 0.55 * rnd(i, 2), pane ? 0.0042 + 0.003 * rnd(i, 4) : 0.019 + 0.01 * rnd(i, 4), i + 1, 0);
    /* glass: straight chords from ray to ray, ring on ring */
    if (pane) for (let ring = 0; ring < 4; ring++) for (let i = 0; i < rays; i++) {
      if (rnd(i + ring * 31, 15) < ring * 0.2) continue;
      const at = (j) => { const k = (j + rays) % rays, a = (k + 0.7 * rnd(k, 1)) / rays * 6.2832, q = [0.11, 0.2, 0.33, 0.5][ring] * (0.75 + 0.5 * rnd(k + ring * 57, 16)); return [Math.cos(a) * q, Math.sin(a) * q]; };
      const p = at(i), q = at(i + 1), w = 0.0036 * (1 - ring * 0.18); segs.push([p[0], p[1], q[0], q[1], w, w]);
    }
    /* arcs where rings of the plate gave way */
    for (let i = 0; i < (pane ? 0 : 14); i++) {
      const r = [0.14, 0.24, 0.38, 0.55][i % 4] * (0.85 + 0.3 * rnd(i, 11)), a = rnd(i, 12) * 6.2832, span = 0.5 + 0.8 * rnd(i, 13);
      let px = Math.cos(a) * r, py = Math.sin(a) * r;
      for (let k = 1; k <= 6; k++) { const b = a + span * k / 6, q = r * (1 + 0.16 * (rnd(i * 9 + k, 14) - 0.5)), x = Math.cos(b) * q, y = Math.sin(b) * q; segs.push([px, py, x, y, 0.0085 * (1 - 0.6 * r), 0.0085 * (1 - 0.6 * r)]); px = x; py = y; }
    }
    /* shard middles, crowded where the blow landed */
    const cells = [];
    for (let i = 0; i < 95; i++) { const a = rnd(i, 21) * 6.2832, r = 0.6 * Math.pow(rnd(i, 22), 1.7); cells.push([Math.cos(a) * r, Math.sin(a) * r, rnd(i, 23) - 0.5, rnd(i, 24) - 0.5]); }
    /* bucket the pieces so that each texel only looks at its own corner */
    const G = 16, buckets = Array.from({ length: G * G }, () => []), cell = (v) => clamp(Math.floor((v + 1) / 2 * G), 0, G - 1);
    for (const s of segs) for (let j = cell(Math.min(s[1], s[3]) - 0.08); j <= cell(Math.max(s[1], s[3]) + 0.08); j++) for (let i = cell(Math.min(s[0], s[2]) - 0.08); i <= cell(Math.max(s[0], s[2]) + 0.08); i++) buckets[j * G + i].push(s);
    const px = 2 / size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const bx = (x + 0.5) * px - 1, by = (y + 0.5) * px - 1;
      /* jagged: the picture itself is shaken a little */
      const j1 = pane ? 0.009 : 0.04, j2 = pane ? 0.005 : 0.017;
      const wx = bx + (noise(bx * 14, by * 14) - 0.5) * j1 + (noise(bx * 41, by * 41) - 0.5) * j2, wy = by + (noise(bx * 14 + 7, by * 14) - 0.5) * j1 + (noise(bx * 41, by * 41 + 9) - 0.5) * j2;
      const r = Math.hypot(wx, wy);
      let gap = 0, rim = 0;
      for (const s of buckets[cell(wy) * G + cell(wx)]) {
        const dx = s[2] - s[0], dy = s[3] - s[1], k = clamp(((wx - s[0]) * dx + (wy - s[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(wx - s[0] - dx * k, wy - s[1] - dy * k), w = s[4] + (s[5] - s[4]) * k;
        if (d < w + 0.045) { gap = Math.max(gap, clamp((w - d) / px + 0.5, 0, 1) * clamp(w / px * 1.4, 0, 1)); rim = Math.max(rim, clamp(1.2 - (d - w) / (0.012 + w), 0, 1) * clamp(w * 160, 0, 1)); }
      }
      let f1 = 9, f2 = 9, near = 0;
      if (r < 0.82) for (let i = 0; i < cells.length; i++) { const d = (wx - cells[i][0]) * (wx - cells[i][0]) + (wy - cells[i][1]) * (wy - cells[i][1]); if (d < f1) { f2 = f1; f1 = d; near = i; } else if (d < f2) f2 = d; }
      const inside = clamp(((pane ? 0.3 : 0.5) - r) / (pane ? 0.16 : 0.22), 0, 1);
      if (inside > 0) {
        const edge = Math.sqrt(f2) - Math.sqrt(f1), w = (pane ? 0.0035 : 0.009) * inside * inside + 0.001;
        gap = Math.max(gap, clamp((w - edge) / px + 0.5, 0, 1) * (0.35 + 0.65 * inside));
        rim = Math.max(rim, clamp(1.2 - (edge - w) / 0.016, 0, 1) * clamp(inside * 1.6, 0, 1));
      }
      /* the punched middle */
      const hole = (pane ? 0.022 : 0.045) + (pane ? 0.03 : 0.06) * (noise(wx * 17 + 3, wy * 17) - 0.5);
      if (r < hole) gap = 1; else if (r < hole + 0.04) rim = 1;
      const lean = clamp((0.78 - r) / 0.45, 0, 1), o = (y * size + x) * 4;
      data[o] = Math.round(255 * gap); data[o + 1] = Math.round(255 * clamp(rim - gap, 0, 1)); data[o + 2] = Math.round(128 + 254 * cells[near][2] * lean); data[o + 3] = Math.round(128 + 254 * cells[near][3] * lean);
    }
    return data;
  }

  const api = { fracture, noise, hash };
  if (typeof module === "object" && module.exports) { module.exports = api; return; }
  global.JourneyDamage = api;
  const T = global.THREE;
  const made = {};
  api.texture = (pane) => {
    const key = pane ? "pane" : "plate"; if (made[key]) return made[key];
    const n = pane ? 512 : 384, tex = made[key] = new T.DataTexture(fracture(n, pane ? 11 : 5, pane), n, n, T.RGBAFormat); tex.magFilter = T.LinearFilter; tex.minFilter = T.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true; return tex;
  };

  /* ---------------- the hull: uniforms and GLSL that ship.js builds in ---------------- */
  api.hullUniforms = () => ({ uFrac: { value: api.texture() }, uHitP: { value: Array.from({ length: 10 }, () => new T.Vector4()) }, uHitN: { value: Array.from({ length: 10 }, () => new T.Vector4(0, 1, 0, 0)) }, uHitA: { value: Array.from({ length: 10 }, () => new T.Vector4()) }, uEye: { value: new T.Vector3() }, uTurn: { value: new T.Matrix3() } });
  /* declares `Broken broken(vec3 local)`; needs uNoise from the common code */
  api.HULL_GLSL = `
    uniform sampler2D uFrac; uniform vec4 uHitP[10], uHitN[10], uHitA[10]; uniform vec3 uEye; uniform mat3 uTurn; uniform float uFar;
    struct Broken { float gap; float wall; float rim; float soot; float hot; float scratch; float bare; vec3 lean; };
    Broken broken(vec3 at){
      Broken b = Broken(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, vec3(0.0));
      for (int i = 0; i < 10; i++) {
        float rad = uHitP[i].w; if (rad <= 0.0) continue;
        vec3 d = at - uHitP[i].xyz, n = uHitN[i].xyz; float along = dot(d, n);
        if (dot(d, d) > rad * rad * 2.6 || abs(along) > rad * 0.75) continue;
        vec3 t1 = normalize(cross(n, abs(n.z) > 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0))), t2 = cross(n, t1);
        float c = cos(uHitN[i].w), s = sin(uHitN[i].w); vec3 a1 = t1 * c + t2 * s, a2 = t2 * c - t1 * s;
        vec2 q = vec2(dot(d, a1), dot(d, a2)) / rad; float r = length(q);
        float age = uHitA[i].x, open = smoothstep(r - 0.25, r, age * 4.0);   // the crack runs outwards as it happens
        float n1 = texture2D(uNoise, q * 0.42 + uHitN[i].w).g, n2 = texture2D(uNoise, q * 1.7 - uHitN[i].w).g;
        // scorch: a soft burn round the blow, thrown outwards in tongues
        float ray = texture2D(uNoise, q / (r + 0.06) * 0.32 + uHitN[i].w + r * 0.05).g;
        float burn = smoothstep(1.25, 0.15, r + (ray - 0.5) * 1.1 + (n1 - 0.5) * 0.3 + (n2 - 0.5) * 0.12) * open;
        b.soot = max(b.soot, burn * burn * (3.0 - 2.0 * burn));
        // scratches dragged the way the thing went past
        vec2 sq = vec2(dot(q, uHitA[i].yz), dot(q, vec2(-uHitA[i].z, uHitA[i].y)));
        float line = texture2D(uNoise, vec2(sq.x * 0.11, sq.y * 2.3) + uHitN[i].w).g;
        b.scratch = max(b.scratch, smoothstep(0.045, 0.0, abs(line - 0.5)) * smoothstep(1.5, 0.4, abs(sq.x) * 0.8 + abs(sq.y) * 2.2) * smoothstep(0.42, 0.6, n1) * open);
        if (r > 1.0) continue;
        vec2 uv = q * 0.5 + 0.5;
        vec4 f = texture2D(uFrac, uv);
        // looking into the gap: the floor of it lies deeper, so it shifts with the eye and one wall shows
        vec3 v = normalize(uEye - at); vec2 shift = vec2(dot(v, a1), dot(v, a2)) / max(abs(dot(v, n)), 0.35);
        float deep = texture2D(uFrac, uv - shift * 0.014).r;
        float gap = smoothstep(0.25 - 0.17 * uFar, 0.75 - 0.35 * uFar, f.r) * open;   // thin lines survive distance
        b.gap = max(b.gap, gap * smoothstep(0.1, 0.6, deep));
        b.wall = max(b.wall, gap * (1.0 - smoothstep(0.1, 0.6, deep)));
        b.rim = max(b.rim, f.g * open);
        b.hot = max(b.hot, f.g * open * exp(-age / 2.2) * smoothstep(0.85, 0.05, r));
        // paint flaked off near the middle
        b.bare = max(b.bare, smoothstep(0.42, 0.28, r + (n2 - 0.5) * 0.55 + (n1 - 0.5) * 0.4) * open);
        vec2 lean = (f.ba - 0.5) * open * smoothstep(1.0, 0.45, r);
        // and the whole spot is dished in
        lean -= q * 0.55 * smoothstep(0.55, 0.0, r) * open;
        b.lean += a1 * lean.x + a2 * lean.y;
      }
      return b;
    }`;

  /* ---------------- the cabin glass ---------------- */
  class Glass {
    constructor() {
      this.u = { uScene: { value: null }, uFrac: { value: api.texture(true) }, uHit: { value: Array.from({ length: 6 }, () => new T.Vector4()) }, uAge: { value: new Float32Array(6) }, uAspect: { value: 1 }, uClear: { value: 1 } };
      this.scene = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
      const m = new T.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, transparent: true,
        vertexShader: "varying vec2 v; void main(){ v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `precision highp float; uniform sampler2D uScene, uFrac; uniform vec4 uHit[6]; uniform float uAge[6], uAspect, uClear; varying vec2 v;
          void main(){
            float line = 0.0, edge = 0.0, milk = 0.0, shade = 0.0, any = 0.0; vec2 bend = vec2(0.0);
            // the middle third stays clean until the ship is nearly done for
            float keep = 1.0 - uClear * smoothstep(0.205, 0.165, abs(v.x - 0.5));
            for (int i = 0; i < 6; i++) {
              float rad = uHit[i].z; if (rad <= 0.0) continue;
              vec2 d = (v - uHit[i].xy) * vec2(uAspect, 1.0) / (rad * min(1.0, uAspect + 0.2));  /* smaller on an upright screen */  float c = cos(uHit[i].w), s = sin(uHit[i].w); vec2 q = mat2(c, -s, s, c) * d; float r = length(q);
              if (r > 1.0) continue;
              float open = smoothstep(r - 0.12, r, 0.25 + uAge[i] * 0.42) * keep;   // it creeps
              vec4 f = texture2D(uFrac, q * 0.5 + 0.5);
              float lit = texture2D(uFrac, q * 0.5 + 0.5 + vec2(0.0035, -0.0045)).r;
              // each stretch of a crack catches the light more or less than the next
              float catchL = 0.18 + 0.82 * smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(q.x * 11.0 + q.y * 5.0 + uHit[i].w) * sin(q.y * 13.0 - q.x * 3.0 + 1.7));
              line = max(line, f.r * open * (catchL + 0.5 * smoothstep(0.35, 0.0, r))); shade = max(shade, clamp(lit - f.r, 0.0, 1.0) * open); edge = max(edge, f.g * open * (0.35 + 0.65 * smoothstep(0.55, 0.0, r)));
              vec2 lean = (f.ba - 0.5) * open * smoothstep(0.9, 0.2, r); bend += mat2(c, s, -s, c) * lean * 0.05;
              milk = max(milk, open * smoothstep(0.17, 0.02, r) * (0.3 + abs(f.b - 0.5) * 1.3));
              any = max(any, open * smoothstep(1.0, 0.8, r) * step(0.012, abs(f.b - 0.5) + abs(f.a - 0.5) + f.r + f.g));
            }
            if (any + line + edge < 0.004) discard;
            vec2 at = v + bend / vec2(uAspect, 1.0);
            vec3 col = vec3(texture2D(uScene, at + vec2(0.0009, 0.0) * step(0.001, length(bend))).r, texture2D(uScene, at).g, texture2D(uScene, at - vec2(0.0009, 0.0) * step(0.001, length(bend))).b);
            float glint = dot(bend, vec2(9.0, 13.0));
            col += vec3(0.16, 0.19, 0.22) * clamp(glint, -0.4, 0.8);   // each shard catches the light its own way
            col *= 1.0 - 0.55 * shade;
            col = mix(col, vec3(0.80, 0.86, 0.90), milk * 0.6);
            col = mix(col, vec3(0.86, 0.93, 0.97), clamp(line * 0.8 + edge * 0.10, 0.0, 0.9));
            gl_FragColor = vec4(col, 1.0);
          }` });
      this.scene.add(new T.Mesh(g, m)); this.size = new T.Vector2(); this.at = new T.Vector2(); this.n = 0;
    }
    /* cracks: from the flight state; clock: its clock now; hull decides whether the middle may be crossed */
    set(cracks, clock, hull) {
      const list = cracks.slice(-6); this.n = list.length; this.u.uClear.value = hull < 30 ? 0 : 1;
      for (let i = 0; i < 6; i++) {
        const c = list[i], h = this.u.uHit.value[i];
        if (!c) { h.set(0, 0, 0, 0); continue; }
        const a = c.seed, b = hash(Math.floor(c.seed * 1e6), 3), side = c.part === "left" ? -1 : c.part === "right" ? 1 : b < 0.5 ? -1 : 1;
        const x = 0.5 + side * (c.part === "left" || c.part === "right" ? 0.29 + 0.11 * a : 0.2 + 0.14 * a), y = c.part === "nose" ? 0.74 + 0.1 * b : c.part === "belly" ? 0.47 + 0.07 * b : 0.52 + 0.22 * b;
        h.set(x, y, 0.24 + 0.14 * c.size, c.seed * 6.2832);
        this.u.uAge.value[i] = Math.min(30, Math.max(0, clock - c.t));
      }
    }
    draw(renderer) {
      if (!this.n) return;
      renderer.getDrawingBufferSize(this.size);
      if (!this.u.uScene.value || this.u.uScene.value.image.width !== this.size.x || this.u.uScene.value.image.height !== this.size.y) {
        if (this.u.uScene.value) this.u.uScene.value.dispose();
        this.u.uScene.value = new T.FramebufferTexture(this.size.x, this.size.y, T.RGBAFormat); this.u.uScene.value.minFilter = this.u.uScene.value.magFilter = T.LinearFilter;
      }
      renderer.copyFramebufferToTexture(this.at, this.u.uScene.value);
      this.u.uAspect.value = this.size.x / this.size.y;
      renderer.render(this.scene, this.cam);
    }
  }

  /* ---------------- sparks, smoke and fire from the wounds ---------------- */
  class Wounds {
    constructor(scene, common, shared) {
      const quad = (n) => { const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage), v = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute("aAt", a); g.setAttribute("aVel", v); g.instanceCount = 0; return { g, a, v, n, next: 0, born: new Float32Array(n).fill(-99), life: new Float32Array(n), p: new Float32Array(n * 3), d: new Float32Array(n * 3) }; };
      const make = (set, vert, frag, extra) => { const m = new T.Mesh(set.g, new T.ShaderMaterial(Object.assign({ uniforms: shared, transparent: true, depthWrite: false, vertexShader: vert, fragmentShader: "precision highp float;\n" + common + frag }, extra))); m.frustumCulled = false; m.renderOrder = 33; scene.add(m); set.m = m; return set; };
      const END = "\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n";
      /* sparks: thin streaks along their own flight */
      this.sparks = make(quad(90), "attribute vec4 aAt, aVel; varying vec2 v; varying float vK; void main(){ v = position.xy; vK = aAt.w; vec4 a = viewMatrix * vec4(aAt.xyz, 1.0), b = viewMatrix * vec4(aAt.xyz - aVel.xyz * 0.035, 1.0); vec4 p = mix(a, b, position.y * 0.5 + 0.5); vec2 along = normalize(a.xy - b.xy + vec2(1e-4)); p.xy += vec2(-along.y, along.x) * position.x * 0.055; gl_Position = projectionMatrix * p; }",
        "varying vec2 v; varying float vK; void main(){ float a = (1.0 - abs(v.x)) * vK; if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(2.2, 0.35, 0.02), vec3(4.0, 1.9, 0.35), vK), a);" + END + "}", { blending: T.AdditiveBlending, side: T.DoubleSide });
      /* smoke and flame: soft round puffs; aVel.w says which */
      this.puffs = make(quad(120), "attribute vec4 aAt, aVel; varying vec2 v; varying vec2 vK; varying vec3 vW; void main(){ v = position.xy; vK = vec2(aAt.w, aVel.w); vec4 mv = viewMatrix * vec4(aAt.xyz, 1.0); float size = aVel.w > 0.5 ? 0.5 + 0.95 * aAt.w : 0.4 + 2.4 * (1.0 - aAt.w); mv.xy += position.xy * size; vW = aAt.xyz; gl_Position = projectionMatrix * mv; }",
        "varying vec2 v; varying vec2 vK; varying vec3 vW; void main(){ float n = texture2D(uNoise, v * 0.3 + vW.xy * 0.11).g; float a = smoothstep(1.0, 0.15, length(v) + (n - 0.5) * 1.1) * vK.x; if (a < 0.01) discard; vec3 c = vK.y > 0.5 ? mix(vec3(2.4, 0.35, 0.02), vec3(6.0, 3.2, 0.8), vK.x * n) : vec3(0.030, 0.024, 0.022) * (uSunCol * 0.4 + uAmb * 1.5 + 0.3); gl_FragColor = vec4(c, a * (vK.y > 0.5 ? 0.95 : 0.55));" + END + "}");
      this.t = 0; this.wait = 0;
    }
    spawn(set, x, y, z, vx, vy, vz, life, kind) { const i = set.next; set.next = (i + 1) % set.n; set.born[i] = this.t; set.life[i] = life; set.p.set([x, y, z], i * 3); set.d.set([vx, vy, vz], i * 3); set.v.array[i * 4 + 3] = kind || 0; }
    /* a burst where the knock landed. p: world point, ship: its velocity (metres a second) */
    burst(p, speed, calm) { for (let i = 0; i < (calm ? 14 : 42); i++) { const a = hash(i, this.t * 1000 | 0) * 6.283, k = 6 + 22 * hash(i, 77 + (this.t * 100 | 0)), up = hash(i, 5) * 16; this.spawn(this.sparks, p.x, p.y, p.z, Math.cos(a) * k, up, Math.sin(a) * k - speed * 0.82, 0.35 + 0.5 * hash(i, 9)); } }
    /* each frame: smoke from torn places below 60, fire at one engine below 30 */
    update(dt, hull, wounds, engine, speed) {
      this.t += dt; this.wait -= dt;
      if (this.wait <= 0 && dt > 0) {
        this.wait = 0.03;
        if (hull < 60) for (let i = 0; i < Math.min(wounds.length, 3); i++) { const p = wounds[wounds.length - 1 - i]; this.spawn(this.puffs, p.x, p.y + 0.2, p.z, (hash(i, this.t * 997 | 0) - 0.5) * 3, 2.5, -speed * 0.86, hull < 40 ? 1.1 : 0.7, 0); }
        if (hull < 30 && engine) for (let i = 0; i < 2; i++) this.spawn(this.puffs, engine.x + (hash(i, this.t * 881 | 0) - 0.5) * 0.7, engine.y + 0.35 * i, engine.z - 0.4, 0, 2.5 + 2 * hash(i + 3, this.t * 773 | 0), -speed * 0.93, 0.22 + 0.2 * hash(i, this.t * 599 | 0), 1);
      }
      for (const set of [this.sparks, this.puffs]) {
        let n = 0;
        for (let i = 0; i < set.n; i++) {
          const age = this.t - set.born[i], k = 1 - age / (set.life[i] || 1); if (k <= 0) continue;
          const o = n * 4, fall = set === this.sparks ? 30 : 0, vy = set.d[i * 3 + 1] - fall * age;
          set.a.array[o] = set.p[i * 3] + set.d[i * 3] * age; set.a.array[o + 1] = set.p[i * 3 + 1] + set.d[i * 3 + 1] * age - fall * age * age / 2; set.a.array[o + 2] = set.p[i * 3 + 2] + set.d[i * 3 + 2] * age; set.a.array[o + 3] = k;
          set.v.array[o] = set.d[i * 3]; set.v.array[o + 1] = vy; set.v.array[o + 2] = set.d[i * 3 + 2] + (set === this.sparks ? speed * 0.82 : 0); n++;
        }
        set.g.instanceCount = n; set.a.needsUpdate = set.v.needsUpdate = true; set.m.visible = n > 0;
      }
    }
    clear() { this.sparks.born.fill(-99); this.puffs.born.fill(-99); this.sparks.g.instanceCount = this.puffs.g.instanceCount = 0; }
  }

  api.Glass = Glass; api.Wounds = Wounds;
})(typeof window !== "undefined" ? window : globalThis);
