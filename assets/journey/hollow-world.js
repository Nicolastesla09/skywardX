/* SKY-180 chapter 2: the land above ground (rainforest, gorge, falls) and the things shared with hollow-deep.js:
   noise, sky, the reader of the .skm models, the one material they are drawn with, and the instance pools.
   It uses the shared light and haze of world.js (window.JourneyWorld) and the route in route-hollow.js. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRouteHollow, W = window.JourneyWorld, U = W.U, COMMON = W.COMMON, END = W.END;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = R.smooth, hash = R.hash, noise = R.noise, TAU = Math.PI * 2;
  const DIR = "assets/journey/";

  /* uniforms of this chapter only */
  const H = {
    uLamp: { value: new T.Vector3() }, uLampCol: { value: new T.Color(0, 0, 0) },            // the ship's lamps
    uLit: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 0, 1)) },                        // xyz of glowing things, w radius
    uLitCol: { value: [0, 1, 2, 3].map(() => new T.Color(0, 0, 0)) },
    uBend: { value: new T.Vector4(0, -320, 520, 0) },                                          // inner world: x of the axis, ground y, radius, on
    uBendZ: { value: 0 },
    uRockTex: { value: null }, uRimCol: { value: new T.Color(0, 0, 0) },
  };
  /* inside the hollow Earth the land is bent round the axis: flat (du, height) becomes (angle, distance from the axis) */
  const BEND = `
    uniform vec4 uBend; uniform float uBendZ;
    vec3 bendWorld(vec3 p){
      if (uBend.w < 0.5) return p;
      float du = p.x - uBend.x, a = du / uBend.z, r = uBend.z - (p.y - uBend.y), ahead = max(uBendZ - p.z, 0.0);
      r -= ahead * ahead / 9000.0;
      return vec3(uBend.x + r * sin(a), uBend.y + uBend.z - r * cos(a), p.z);
    }
    vec3 bendDir(vec3 n, vec3 p){
      if (uBend.w < 0.5) return n;
      float a = (p.x - uBend.x) / uBend.z;
      return vec3(n.x * cos(a) - n.y * sin(a), n.x * sin(a) + n.y * cos(a), n.z);
    }`;
  const LIGHTS = `
    uniform vec3 uLamp, uLampCol; uniform vec4 uLit[4]; uniform vec3 uLitCol[4];
    vec3 points(vec3 p, vec3 n){
      vec3 d = uLamp - p; float l = length(d), k = 1.0 / (1.0 + l * l / 900.0);
      vec3 c = uLampCol * k * clamp(dot(n, d / l) * 0.8 + 0.2, 0.0, 1.0);
      for (int i = 0; i < 4; i++) { d = uLit[i].xyz - p; l = length(d); k = clamp(1.0 - l / uLit[i].w, 0.0, 1.0); c += uLitCol[i] * k * k * clamp(dot(n, d / max(l, 0.01)) * 0.7 + 0.3, 0.0, 1.0); }
      return c;
    }`;
  const uniforms = (more) => Object.assign({}, U, H, more);
  const shader = (vert, frag, opts, more) => new T.ShaderMaterial(Object.assign({ uniforms: uniforms(more), vertexShader: "uniform float uTime;\n" + BEND + vert, fragmentShader: "precision highp float;\n" + COMMON + LIGHTS + frag }, opts));

  function noiseTexture() {
    const N = 256, d = new Uint8Array(N * N * 4);
    const layer = (x, y, p, seed) => { const fx = x * p / N, fy = y * p / N, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (m, n) => hash((m % p) + seed * 977, (n % p) + seed * 131); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
    const fbm = (x, y, p, seed, n) => { let s = 0, a = 0.5, all = 0; for (let o = 0; o < n; o++) { s += layer(x, y, p << o, seed + o) * a; all += a; a *= 0.55; } return s / all; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, sharp = (v) => clamp((v - 0.5) * 1.7 + 0.5, 0, 1);
      d[k] = 255 * sharp(fbm(x, y, 4, 1, 5)); d[k + 1] = 255 * sharp(fbm(x, y, 16, 7, 4)); d[k + 2] = 255 * clamp(1 - Math.abs(fbm(x, y, 8, 19, 4) - 0.5) * 5, 0, 1); d[k + 3] = 255 * hash(x + 911, y + 357);
    }
    const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  }

  /* fractured rock: beds of uneven thickness cut by joints that stand at their own places in each bed. r, g: the
     slope of the surface; b: 0 down a crack, 1 on a face; a: the tone of the block */
  function rockTexture() {
    const N = 512, H0 = new Float32Array(N * N), open = new Float32Array(N * N), tone = new Float32Array(N * N);
    const wrap = (v, p) => ((v % p) + p) % p, hash = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    const per = (x, y, p, seed) => { const fx = x * p / N, fy = y * p / N, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (m, n) => hash(wrap(m, p) + seed * 977, wrap(n, p) + seed * 131); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
    const beds = []; for (let y = 0, i = 0; y < N; i++) { let t = 18 + Math.floor(62 * hash(i, 301) * hash(i, 302) + 14 * hash(i, 303)); if (N - y - t < 20) t = N - y; const joints = []; for (let x = Math.floor(60 * hash(i, 304)), k = 0; x < N - 14; k++) { joints.push(x); x += 24 + Math.floor(120 * hash(i * 31 + k, 305) * hash(i, 306) + 26 * hash(k, i)); } beds.push({ y, t, joints, i }); y += t; }
    const row = new Int16Array(N); for (const b of beds) for (let y = b.y; y < b.y + b.t; y++) row[y] = b.i;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wy = wrap(y + (per(x, y, 4, 1) - 0.5) * 74 + (per(x, y, 12, 8) - 0.5) * 30 + (per(x, y, 32, 2) - 0.5) * 9, N), wx = wrap(x + (per(x, y, 5, 3) - 0.5) * 66 + (per(x, y, 16, 9) - 0.5) * 30 + (per(x, y, 48, 4) - 0.5) * 8, N);
      const b = beds[row[Math.floor(wy)]], J = b.joints, n = J.length;
      let k = n - 1; while (k >= 0 && J[k] > wx) k--;
      const left = k < 0 ? J[n - 1] - N : J[k], right = k + 1 < n ? J[k + 1] : J[0] + N, id = k < 0 ? n - 1 : k;
      const de = Math.min(wy - b.y, b.y + b.t - wy, wx - left, right - wx), h1 = hash(b.i * 71 + id, 311), h2 = hash(b.i * 71 + id, 312), h3 = hash(b.i * 71 + id, 313);
      const cx = (wx - (left + right) / 2) / (right - left), cy = (wy - b.y - b.t / 2) / b.t, at = y * N + x;
      H0[at] = h1 * 5 + Math.min(1, de / 6) * 3 + cx * (h2 - 0.5) * 9 + cy * (h3 - 0.35) * 7 + (per(x, y, 32, 5) - 0.5) * 2.6 + (per(x, y, 128, 6) - 0.5) * 1.1;
      /* long splits that run down through several beds, and places where a bed edge has healed */
      const split = Math.abs(per(x + (per(x, y, 8, 10) - 0.5) * 46, y * 0.22, 7, 11) - 0.5) * 34, heal = clamp((per(x, y, 9, 12) - 0.42) * 4, 0, 1);
      H0[at] += Math.min(1, split / 5) * 4; open[at] = Math.min(clamp(split / 2.6, 0, 1), lerp(clamp(de / 3.2, 0, 1), 1, heal * 0.85)); tone[at] = clamp(0.2 + 0.6 * h2 + (per(x, y, 64, 7) - 0.5) * 0.45 + (hash(b.i, 314) - 0.5) * 0.4, 0, 1);
    }
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const at = y * N + x, dx = H0[y * N + (x + 1) % N] - H0[y * N + (x + N - 1) % N], dy = H0[((y + 1) % N) * N + x] - H0[((y + N - 1) % N) * N + x];
      d[at * 4] = clamp(128 - dx * 55, 0, 255); d[at * 4 + 1] = clamp(128 - dy * 55, 0, 255); d[at * 4 + 2] = open[at] * 255; d[at * 4 + 3] = tone[at] * 255;
    }
    const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
  }
  /* three flat readings of it; turns the normal and gives (open: 0 in cracks, tone) */
  const ROCK = `
    uniform sampler2D uRockTex;
    vec2 rockAt(vec3 p, vec3 G, inout vec3 N, float size, float depth){
      vec3 k = G * G; k *= k; k /= k.x + k.y + k.z;
      vec4 a = texture2D(uRockTex, vec2(p.z, p.y + p.z * 0.09) / size), b = texture2D(uRockTex, p.xz / size + 0.37), c = texture2D(uRockTex, vec2(p.x, p.y - p.x * 0.07) / size + 0.71);
      vec2 na = a.rg - 0.5, nb = b.rg - 0.5, nc = c.rg - 0.5;
      N = normalize(N + (vec3(0.0, na.y, na.x) * k.x + vec3(nb.x, 0.0, nb.y) * k.y + vec3(nc.x, nc.y, 0.0) * k.z) * depth);
      return a.ba * k.x + b.ba * k.y + c.ba * k.z;
    }`;

  /* ---------------- models ---------------- */
  /* a .skm is a gzipped glb; beasts.js has a reader too, but drops TEXCOORD_1 (the leaf card coordinates) */
  function readGlb(buf) {
    const dv = new DataView(buf), jl = dv.getUint32(12, true), js = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), bin = 28 + jl;
    const TYPES = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 0], 5126: [Float32Array, 0] }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const read = (i, raw) => {
      const a = js.accessors[i], v = js.bufferViews[a.bufferView], [A, top] = TYPES[a.componentType], n = N[a.type], stride = (v.byteStride || n * A.BYTES_PER_ELEMENT) / A.BYTES_PER_ELEMENT;
      const src = new A(buf.slice(bin + (v.byteOffset || 0) + (a.byteOffset || 0), bin + (v.byteOffset || 0) + v.byteLength)), out = raw ? new A(a.count * n) : new Float32Array(a.count * n);
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const q = src[k * stride + c]; out[k * n + c] = a.normalized && !raw ? Math.max(-1, q / top) : q; }
      return { array: out, size: n };
    };
    const node = js.nodes.find((q) => q.mesh != null), pr = js.meshes[node.mesh].primitives[0], at = pr.attributes, t = node.translation || [0, 0, 0], sc = node.scale || [1, 1, 1];
    const pos = read(at.POSITION).array; for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * sc[i % 3] + t[i % 3];
    const g = new T.BufferGeometry(), count = pos.length / 3, attr = (name, arr, size) => g.setAttribute(name, new T.BufferAttribute(arr, size));
    attr("position", pos, 3); attr("normal", read(at.NORMAL).array, 3);
    const col = new Float32Array(count * 3); if (at.COLOR_0 != null) { const c = read(at.COLOR_0); for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) col[i * 3 + k] = c.array[i * c.size + k]; }
    attr("color", col, 3); attr("uv", at.TEXCOORD_0 != null ? read(at.TEXCOORD_0).array : new Float32Array(count * 2), 2);
    attr("card", at.TEXCOORD_1 != null ? read(at.TEXCOORD_1).array : new Float32Array(count * 2).fill(-1), 2);
    if (pr.indices != null) g.setIndex(new T.BufferAttribute(read(pr.indices, true).array, 1));
    g.computeBoundingSphere(); return g;
  }
  async function load(name) {
    const res = await fetch(DIR + "models/" + name + ".skm"); if (!res.ok) throw new Error("model " + name);
    return readGlb(await window.SkyCraftFiles.unpack(await res.arrayBuffer()));
  }

  const PROP_V = `
    attribute vec3 color; attribute vec2 card;
    uniform float uSway;
    #ifdef PARTS
    uniform vec3 uPivot[10]; attribute vec2 aAnim;
    vec3 rx(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
    vec3 ry(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
    vec3 rz(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
    #endif
    varying vec3 vP, vC, vN; varying vec2 vCard; varying float vSelf;
    void main(){
      vec3 p = position, n = normal; vSelf = step(20.0, uv.x); vCard = card;
    #ifdef PARTS
      int id = int(uv.x + 0.5); float v = uv.y, ph = aAnim.x;
      if (id >= 1 && id <= 4) { float off = id == 1 ? 0.0 : id == 4 ? 1.57 : id == 2 ? 3.14 : 4.71; vec3 o = uPivot[id]; float a = sin(ph + off) * 0.17 * smoothstep(0.0, 0.3, v); p = rx(p - o, a) + o; n = rx(n, a); }
      else if (id == 5 && uv.x < 20.0) { vec3 o = uPivot[5]; float a = sin(ph * 0.5) * 0.14 * v; p = ry(p - o, a) + o; n = ry(n, a); }
      else if (id == 6) { vec3 o = uPivot[6]; float a = sin(ph * 0.7 - v * 2.5) * 0.2 * v; p = ry(p - o, a) + o; n = ry(n, a); }
      else if (id == 7 || id == 8) { float sg = id == 7 ? -1.0 : 1.0; vec3 o = uPivot[id]; float a = sg * (sin(ph) * 0.34 + 0.06) * smoothstep(0.0, 0.25, v) + sg * sin(ph - 1.1) * 0.2 * smoothstep(0.35, 1.0, v); p = rz(p - o, a) + o; n = rz(n, a); }
    #else
      float sway = uv.x < 0.5 || vSelf > 0.5 ? uv.y : 0.0;
    #endif
      vec4 w = vec4(p, 1.0);
    #ifdef USE_INSTANCING
      w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
    #endif
      w = modelMatrix * w; n = mat3(modelMatrix) * n;
    #ifndef PARTS
      w.x += sin(uTime * 1.3 + w.z * 0.11 + w.y * 0.3) * sway * uSway; w.z += cos(uTime * 1.1 + w.x * 0.13) * sway * uSway;
    #endif
      vN = normalize(bendDir(n, w.xyz)); w.xyz = bendWorld(w.xyz); vP = w.xyz; vC = color;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const PROP_F = `
    uniform float uCards, uSelf, uRough, uLeaf, uRag, uRim; uniform vec3 uRimCol;
    varying vec3 vP, vC, vN; varying vec2 vCard; varying float vSelf;
    ${ROCK}
    float spray(vec2 c, float k) {
      if (c.x < -0.5) return 1.0;
      float x = abs(c.x - 0.5) * 2.0;
      float w = pow(max(sin(3.14159 * clamp(c.y * 0.90 + 0.07, 0.0, 1.0)), 0.0), 0.6);
      if (x > w) return 0.0;
      if (x < 0.09 && c.y < 0.9) return 1.0;
      float e = x / max(w, 1e-4);
      float gap = abs(fract((c.y - 0.34 * x) * k) - 0.5) * 2.0;
      float far = smoothstep(0.25, 0.6, fwidth(c.y) * k);
      return gap <= mix(0.95 * sqrt(1.0 - e * e) + 0.08, 1.0, far) ? 1.0 : 0.0;
    }
    void main(){
      if (uCards > 0.0 && spray(vCard, uCards) < 0.5) discard;
      vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(cameraPosition - vP);
      if (uRag > 0.0 && texture2D(uNoise, vec2(vP.x + vP.y * 0.7, vP.z + vP.y * 0.4) * 0.047).g < (1.0 - abs(dot(N, V))) * uRag * smoothstep(420.0, 160.0, distance(vP, cameraPosition))) discard;   // leafy edges
      vec3 col = vC;
      if (uRough > 0.0) {
        vec3 G = N;
        vec2 big = rockAt(vP, G, N, 23.0, uRough * 1.3), fine = rockAt(vP, G, N, 6.0, uRough * 0.9);
        col *= mix(1.0, (0.55 + 0.9 * big.y) * (0.7 + 0.6 * fine.y) * (0.3 + 0.7 * big.x) * (0.55 + 0.45 * fine.x), min(1.0, uRough));
      }
      float wrap = clamp(dot(N, uSunDir) * 0.7 + 0.3, 0.0, 1.0);
      vec3 lit = col * (uSunCol * wrap + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.25 + points(vP, N));
      float back = pow(max(dot(-V, uSunDir), 0.0), 3.0);
      lit += col * uSunCol * back * uLeaf * step(-0.5, vCard.x) * 0.45;
      if (uCards > 0.0 && vCard.x > -0.5) lit *= 0.78;                       // light through leaves
      lit += (uSunCol * 0.05 * back + uHor * 0.035) * pow(1.0 - max(dot(N, V), 0.0), 3.0);  // rim
      lit += vC * uSelf * vSelf * (0.85 + 0.15 * sin(uTime * 1.7 + vP.x * 0.2 + vP.z * 0.13));
      gl_FragColor = vec4(haze(lit, vP) + uRimCol * uRim * pow(1.0 - abs(dot(N, V)), 2.2) * exp(-distance(vP, cameraPosition) * 0.006), 1.0);${END}
    }`;
  function propMaterial(o) {
    o = o || {};
    const more = { uSway: { value: o.sway == null ? 0 : o.sway }, uCards: { value: o.cards || 0 }, uSelf: { value: o.self || 0 }, uRough: { value: o.rough || 0 }, uLeaf: { value: o.leaf || 0 }, uRag: { value: o.rag || 0 }, uRim: { value: o.rim || 0 } };
    if (o.pivots) more.uPivot = { value: o.pivots };
    return shader(PROP_V, PROP_F, { side: T.DoubleSide, defines: o.pivots ? { PARTS: "" } : {}, extensions: { derivatives: true } }, more);
  }

  /* instances of one geometry, filled again as the ship moves */
  const M4 = new T.Matrix4(), P3 = new T.Vector3(), Q4 = new T.Quaternion(), E3 = new T.Euler(0, 0, 0, "YXZ"), S3 = new T.Vector3();
  function matrix(x, y, z, yaw, sx, sy, sz, pitch, roll) { P3.set(x, y, z); E3.set(pitch || 0, yaw || 0, roll || 0); Q4.setFromEuler(E3); S3.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); return M4.compose(P3, Q4, S3); }
  class Pool {
    constructor(parent, geo, mat, cap) { this.cap = cap; this.mesh = new T.InstancedMesh(geo, mat, cap); this.mesh.frustumCulled = false; this.mesh.count = 0; parent.add(this.mesh); }
    reset() { this.mesh.count = 0; this.mesh.visible = false; }
    add(x, y, z, yaw, sx, sy, sz, pitch, roll) { const i = this.mesh.count; if (i >= this.cap) return false; matrix(x, y, z, yaw, sx, sy, sz, pitch, roll).toArray(this.mesh.instanceMatrix.array, i * 16); this.mesh.count = i + 1; this.mesh.visible = true; return true; }
    done() { this.mesh.instanceMatrix.needsUpdate = true; }
  }

  /* a lumpy stone of radius 1 with its own colour */
  function stone(detail, amp, seed, colour) {
    const g = W.lumpy(1, detail, amp, seed), n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = 0.75 + 0.5 * hash(i, seed); c[i * 3] = colour[0] * k; c[i * 3 + 1] = colour[1] * k; c[i * 3 + 2] = colour[2] * k; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); g.setAttribute("card", new T.BufferAttribute(new Float32Array(n * 2).fill(-1), 2)); return g;
  }
  /* a tapering rock from a to b, radius ra to rb */
  function spar(a, b, ra, rb, colour, seed) {
    const g = new T.CylinderGeometry(rb, ra, 1, 9, 9, false), p = g.attributes.position, A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.45 + 1.1 * noise(x * 1.7 / ra + seed + y * 9, z * 1.7 / ra + y * 6); p.setXYZ(i, x * k * 1.2, (y + 0.5) * len, z * k * 0.75); }
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate(...a); g.computeVertexNormals();
    const n = p.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = 0.7 + 0.6 * hash(i, seed + 3); c[i * 3] = colour[0] * k; c[i * 3 + 1] = colour[1] * k; c[i * 3 + 2] = colour[2] * k; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); g.setAttribute("card", new T.BufferAttribute(new Float32Array(n * 2).fill(-1), 2)); return g;
  }

  /* ---------------- the light of each place, by story second. Linear colours ---------------- */
  const sunLow = [0.34, 0.2, -0.92], sunIn = [0.0, 0.22, -0.975];
  const day = { dir: sunLow, sun: [3.4, 2.3, 1.15], zen: [0.05, 0.17, 0.40], hor: [0.85, 0.62, 0.30], haze: [0.30, 0.45, 0.42], amb: [0.22, 0.36, 0.44], gnd: [0.10, 0.11, 0.05], den: 0.0011, cloud: 0.45, lamp: 0, exp: 1.0 };
  const gorge = { dir: [0.14, 0.42, -0.9], sun: [3.2, 2.35, 1.35], zen: [0.06, 0.18, 0.44], hor: [0.62, 0.60, 0.48], haze: [0.26, 0.38, 0.45], amb: [0.26, 0.38, 0.52], gnd: [0.14, 0.12, 0.08], den: 0.0009, cloud: 0.4, lamp: 0, exp: 1.05 };
  const under = { dir: [0.1, 0.9, -0.4], sun: [0.05, 0.06, 0.09], zen: [0.004, 0.006, 0.012], hor: [0.07, 0.14, 0.20], haze: [0.040, 0.095, 0.135], amb: [0.13, 0.19, 0.30], gnd: [0.20, 0.09, 0.05], den: 0.0052, cloud: 0, lamp: 1, exp: 1.2 };
  const gem = { dir: [0.1, 0.9, -0.4], sun: [0.08, 0.08, 0.12], zen: [0.01, 0.006, 0.02], hor: [0.14, 0.09, 0.26], haze: [0.085, 0.055, 0.17], amb: [0.17, 0.18, 0.28], gnd: [0.10, 0.08, 0.10], den: 0.0026, cloud: 0, lamp: 0.6, exp: 1.2 };
  const inner = { dir: sunIn, sun: [2.7, 1.9, 1.05], zen: [0.10, 0.24, 0.30], hor: [0.95, 0.70, 0.40], haze: [0.20, 0.42, 0.40], amb: [0.22, 0.40, 0.44], gnd: [0.14, 0.16, 0.10], den: 0.00062, cloud: 0.4, lamp: 0, exp: 1.0 };
  const ice = { dir: [0.45, 0.17, -0.88], sun: [2.9, 1.9, 1.15], zen: [0.012, 0.07, 0.28], hor: [0.66, 0.46, 0.40], haze: [0.22, 0.36, 0.60], amb: [0.14, 0.24, 0.46], gnd: [0.26, 0.32, 0.46], den: 0.0004, cloud: 0.32, lamp: 0, exp: 0.82 };
  const PAL = [[0, day], [36, day], [42, gorge], [92, gorge], [100, gorge], [106, under], [134, under], [139, gem], [147, gem], [153, inner], [191, inner], [197, under], [209, under], [214, ice], [240, ice]];
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  function light(t) {
    let i = 0; while (i < PAL.length - 2 && t >= PAL[i + 1][0]) i++;
    const a = PAL[i][1], b = PAL[i + 1][1], k = clamp((t - PAL[i][0]) / (PAL[i + 1][0] - PAL[i][0]), 0, 1);
    for (const [u, key] of [[U.uSunCol, "sun"], [U.uZen, "zen"], [U.uHor, "hor"], [U.uHaze, "haze"], [U.uAmb, "amb"], [U.uGnd, "gnd"]]) u.value.setRGB(...mix3(a[key], b[key], k));
    U.uSunDir.value.set(...mix3(a.dir, b.dir, k)).normalize();
    U.uDen.value = lerp(a.den, b.den, k); U.uCloud.value = lerp(a.cloud, b.cloud, k);
    U.uSmoke.value = U.uFire.value = U.uEmber.value = 0;
    return { lamp: lerp(a.lamp, b.lamp, k), exposure: lerp(a.exp, b.exp, k) };
  }

  /* ---------------- sky ---------------- */
  function skyMesh(low) {
    const m = shader("varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }", `
      uniform float uInner, uIce; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); vec3 c = skyBase(d); float mu = max(dot(d, uSunDir), 0.0);
        if (uInner < 0.5 || uInner > 1.5) {
          c += uSunCol * smoothstep(0.9993, 0.9997, mu) * 5.0;
          if (d.y > 0.0) {
            vec2 p = d.xz / (d.y + 0.14) * 0.2 + vec2(uTime * 0.0015, 0.0);
            float n = texture2D(uNoise, p * 0.55).r * 0.6 + texture2D(uNoise, p * 1.9 + 0.31).g * 0.3 + texture2D(uNoise, p * 6.0).g * 0.1;
            float cov = smoothstep(1.0 - uCloud - 0.05, 1.0 - uCloud + 0.22, n);
            vec3 cl = mix(uHor * 0.75 + uSunCol * (0.2 + 0.7 * pow(mu, 6.0)), uZen * 0.8 + uHaze * 0.4, cov);
            c = mix(c, cl, cov * smoothstep(0.02, 0.16, d.y) * 0.92);
          }
          float a = atan(d.x, -d.z) / 6.2832;
          // a volcano far off, without snow, with a little steam
          float cone = max(0.0, 0.16 - abs(a + 0.055) * 1.9); cone = min(cone, 0.128 + 0.008 * texture2D(uNoise, vec2(a * 9.0, 0.3)).r);
          float r1 = 0.006 + 0.07 * max(0.0, texture2D(uNoise, vec2(a * 6.0, 0.21)).r - 0.3) + 0.01 * texture2D(uNoise, vec2(a * 41.0, 0.6)).r;
          vec3 far = mix(uHaze, skyBase(normalize(vec3(d.x, 0.02, d.z))), 0.5);
          if (uIce < 0.5) {
            if (d.y < cone) c = mix(c, far * 0.62, 0.8);
            float st = texture2D(uNoise, vec2(a * 18.0 - d.y * 4.0 - uTime * 0.01, d.y * 3.0)).r;
            c = mix(c, far * 1.35 + uSunCol * 0.06, smoothstep(0.45, 0.75, st) * smoothstep(0.2, 0.12, d.y) * step(0.12, d.y) * smoothstep(0.06, 0.0, abs(a + 0.055 - (d.y - 0.12) * 0.5) - (d.y - 0.12) * 0.6));
          }
          if (d.y < r1) c = mix(c, far * (uIce > 0.5 ? 1.05 : 0.78), 0.85);
          if (d.y < 0.0) c = mix(c, far, smoothstep(0.0, -0.03, d.y));
        } else {
          // the far side of the inner world, lost in its own air, and the small sun in the middle of it
          float ang = atan(d.x, d.y);
          float land = texture2D(uNoise, vec2(ang * 0.9, d.z * 0.8)).r * 0.6 + texture2D(uNoise, vec2(ang * 3.1, d.z * 2.7)).g * 0.4;
          vec3 far = mix(uHaze * vec3(0.55, 0.8, 0.7), uHaze * 1.25, smoothstep(0.35, 0.65, land));
          c = mix(far, c, pow(mu, 3.0) * 0.8 + 0.12);
          float ray = texture2D(uNoise, vec2(atan(d.x - uSunDir.x, d.y - uSunDir.y) * 2.2, uTime * 0.01)).r;
          c += uSunCol * (pow(mu, 120.0) * (0.45 + ray * 0.7) + smoothstep(0.9987, 0.9992, mu) * 6.0);
          vec2 q = vec2(d.x - uSunDir.x, (d.y - uSunDir.y) * 2.4);
          float cl = smoothstep(0.52, 0.72, texture2D(uNoise, q * 1.3 + vec2(uTime * 0.004, 0.0)).r * 0.65 + texture2D(uNoise, q * 5.0).g * 0.35) * smoothstep(0.55, 0.12, length(q)) * smoothstep(0.02, 0.07, length(q));
          c = mix(c, uHor * 0.8 + uSunCol * 0.45 * pow(mu, 20.0), cl * 0.85);
        }
        if (uInner > 1.5) c = uHaze;   // down in the rock there is no sky: only the dim air at the end of the tube
        gl_FragColor = vec4(c, 1.0);${END}
      }`, { side: T.DoubleSide, depthWrite: false }, { uInner: { value: 0 }, uIce: { value: 0 } });
    const s = new T.Mesh(new T.SphereGeometry(10, low ? 24 : 48, low ? 16 : 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
  }

  /* ---------------- the land of the forest and the gorge ---------------- */
  const CHUNK = 120, ROWS = 40;
  const DS = [0, 0.7, 1.5, 2.4, 3.3, 4.2, 5.1, 6, 7, 8, 9, 10.2, 11.5, 13, 14.5, 16, 18, 20.5, 23, 27, 32, 38, 46, 56, 68, 84, 104, 130, 165, 215, 285, 385, 520, 720, 1000];
  const gorgeK = (s) => smooth(R.S_GORGE - 220, R.S_GORGE + 120, s);
  const bedHalf = (s) => lerp(25, R.floorHalf(s), gorgeK(s));
  function columns(s) {
    const h = bedHalf(s), out = [];
    for (let i = DS.length - 1; i >= 0; i--) out.push(-(h + DS[i]));
    for (let i = 1; i < 10; i++) out.push(-h + (2 * h * i) / 10);
    for (let i = 0; i < DS.length; i++) out.push(h + DS[i]);
    return out;
  }
  function gridIndex(cols, rows) {
    const idx = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols - 1; i++) { const a = j * cols + i, b = a + 1, c = a + cols, d = c + 1; idx.push(a, b, c, b, d, c); }
    return idx;
  }
  const LAND_V = `
    attribute vec2 st; varying vec3 vP, vN; varying vec2 vSt;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normal; vSt = st; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const LAND_F = `
    varying vec3 vP, vN; varying vec2 vSt;
    ${ROCK}
    void main(){
      vec3 G = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(G, cameraPosition - vP) < 0.0) G = -G;
      float kg = vSt.y, gorge = smoothstep(0.02, 0.6, kg);
      vec3 N = normalize(mix(vN, G, 0.35 + 0.45 * gorge));
      float n = texture2D(uNoise, vP.xz * 0.011).g, f = mix(texture2D(uNoise, vP.xz * 0.07).b, texture2D(uNoise, vP.zy * 0.07).b, clamp(abs(G.x) * 1.4, 0.0, 1.0));
      vec3 R0 = N;
      vec2 big = rockAt(vP, R0, N, 41.0, 1.7 * gorge), fine = rockAt(vP, R0, N, 9.5, 1.25 * gorge);
      // bands of different rock that run with the beds
      float bed = texture2D(uNoise, vec2(vP.z * 0.0013, (vP.y + vP.z * 0.09) * 0.0085)).r;
      vec3 rock = mix(mix(vec3(0.085, 0.082, 0.085), vec3(0.24, 0.215, 0.185), smoothstep(0.3, 0.55, bed)), vec3(0.27, 0.155, 0.085), smoothstep(0.62, 0.75, bed));
      rock *= (0.55 + 0.9 * big.y) * (0.65 + 0.7 * fine.y) * (0.34 + 0.66 * big.x) * (0.58 + 0.42 * fine.x);
      // water running down the face: dark, shining
      float wet = smoothstep(0.55, 0.7, texture2D(uNoise, vec2(vP.z * 0.031, vP.y * 0.0035)).r) * (1.0 - smoothstep(0.4, 0.7, G.y));
      wet = max(wet, smoothstep(11.0 + n * 9.0, 2.0, vP.y)) * gorge;
      rock *= 1.0 - 0.62 * wet;
      // green only where something can lie: ledges and flats
      float up = smoothstep(0.56, 0.8, G.y + (f - 0.5) * 0.35 + (n - 0.5) * 0.2) * (0.15 + 0.85 * smoothstep(0.36, 0.55, texture2D(uNoise, vP.xz * 0.019 + vP.y * 0.004).r));
      vec3 moss = mix(vec3(0.022, 0.065, 0.012), vec3(0.11, 0.17, 0.025), texture2D(uNoise, vP.xz * 0.033).r) * (0.45 + 1.1 * f) * (0.7 + 0.5 * fine.y);
      vec3 col = mix(rock, moss, mix(1.0, up, gorge));
      col = mix(col, vec3(0.16, 0.13, 0.085) * (0.7 + 0.6 * f), smoothstep(2.2, 0.4, vP.y) * (1.0 - kg) * step(-2.0, vP.y));   // gravel bars
      float wrap = clamp(dot(N, uSunDir) * 0.62 + 0.38, 0.0, 1.0);
      float deep = mix(1.0, 0.55 + 0.45 * smoothstep(0.0, 90.0, vP.y), kg);
      vec3 V = normalize(cameraPosition - vP);
      vec3 lit = col * (uSunCol * wrap * (0.6 + 0.4 * deep) + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.35 * deep + points(vP, N));
      lit += wet * pow(max(dot(reflect(-V, N), normalize(vec3(uSunDir.x, 0.7, uSunDir.z))), 0.0), 18.0) * uSunCol * 0.13 * big.x;
      lit *= 1.0 - 0.9 * smoothstep(-8.0, -90.0, vP.y) * kg;                                  // the dark of the pit
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;
  const WAVES = `
    float waves(vec2 p, float wild){
      float a = sin(p.y * 0.42 + sin(p.x * 0.27) * 2.4) * sin(p.x * 0.33 + p.y * 0.07), b = sin(p.y * 0.19 - p.x * 0.21 + 2.0) * sin(p.x * 0.11 + p.y * 0.053);
      return (max(a, 0.0) * 1.5 + b * 0.9) * wild * wild + sin(p.y * 1.3 + p.x * 0.9 - uTime * 9.0) * 0.16 * wild;
    }`;
  const WATER_V = `
    attribute vec2 st; attribute float aWild; varying vec3 vP, vN; varying vec2 vSt; varying float vWild, vH;
    ${WAVES}
    void main(){ vec3 p = position; vec2 q = vec2(st.x, p.z); float h = waves(q, aWild); p.y += h;
      vN = normalize(vec3(waves(q - vec2(0.7, 0.0), aWild) - waves(q + vec2(0.7, 0.0), aWild), 1.4, waves(q - vec2(0.0, 0.7), aWild) - waves(q + vec2(0.0, 0.7), aWild)));
      vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vSt = st; vWild = aWild; vH = h; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const WATER_F = `
    varying vec3 vP, vN; varying vec2 vSt; varying float vWild, vH;
    void main(){
      vec2 q = vec2(vSt.x, vP.z);
      float flow = uTime * (6.0 + 16.0 * vWild);
      float a = texture2D(uNoise, vec2(q.x * 0.045, (q.y - flow) * 0.018)).g, b = texture2D(uNoise, vec2(q.x * 0.13 + 0.4, (q.y - flow * 1.4) * 0.06)).g;
      float fine = texture2D(uNoise, vec2(q.x * 0.41, (q.y - flow * 1.1) * 0.23)).g;
      vec3 N = normalize(vN + vec3((a - 0.5) * (0.25 + vWild) + (fine - 0.5) * 0.45, 0.0, (b - 0.5) * (0.3 + vWild) + (fine - 0.5) * 0.3));
      vec3 V = normalize(cameraPosition - vP), R2 = reflect(-V, N); R2.y = abs(R2.y);
      float fr = 0.04 + 0.96 * pow(1.0 - max(dot(V, N), 0.0), 5.0);
      vec3 deep = mix(vec3(0.008, 0.035, 0.028), vec3(0.022, 0.135, 0.10), vWild) * (uSunCol * 0.35 + uAmb * 1.5);
      vec3 col = mix(deep, skyBase(R2) * 0.8, fr) + uSunCol * pow(max(dot(R2, uSunDir), 0.0), 90.0) * 1.4;
      float edge = smoothstep(0.66, 1.0, abs(vSt.y)), patchy = texture2D(uNoise, vec2(q.x * 0.021, (q.y - flow * 0.35) * 0.011)).r;
      // foam rides the crests and lies in ragged tongues; the holes between stay dark and glassy
      float foam = smoothstep(0.62, 1.05, max(vH, 0.0) * 0.55 + (b - 0.5) * 1.1 + (fine - 0.5) * 0.9 + (patchy - 0.5) * 1.5 + vWild * 0.45 + edge * 0.5);
      vec3 white = vec3(0.74, 0.80, 0.78) * (uSunCol * 0.34 + uAmb * 1.25) * (0.55 + 0.6 * clamp(N.y * 0.5 + dot(N, uSunDir) * 0.5, 0.0, 1.0) + (fine - 0.5) * 0.7);
      col = mix(col, white, foam);
      col += points(vP, N) * 0.1;
      gl_FragColor = vec4(haze(col, vP), 1.0);${END}
    }`;

  /* a sheet of falling water: uv.x across 0..1, uv.y 0 top .. 1 bottom, aLen the drop in metres */
  const FALL_V = `
    attribute float aLen; varying vec3 vP; varying vec2 v; varying float vLen;
    void main(){ v = uv; vLen = aLen; vec4 w = modelMatrix * vec4(position, 1.0); w.xyz = bendWorld(w.xyz); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const FALL_F = `
    uniform vec3 uTint; uniform float uFire2; varying vec3 vP; varying vec2 v; varying float vLen;
    void main(){
      float run = v.y * vLen * 0.012 - uTime * (0.55 - 0.42 * uFire2);
      float a = texture2D(uNoise, vec2(v.x * 1.3, run * 0.55)).g, b = texture2D(uNoise, vec2(v.x * 4.1 + 0.3, run * 1.3)).g;
      float side = smoothstep(0.0, 0.22, v.x + (b - 0.5) * 0.3) * smoothstep(1.0, 0.78, v.x + (a - 0.5) * 0.3);
      float alpha = side * clamp(0.25 + (a * 0.7 + b * 0.6 - 0.45) * 1.8 + v.y * 0.25, 0.0, 1.0) * smoothstep(0.0, 0.05, v.y) * 0.93;
      if (alpha < 0.02) discard;
      vec3 water = uTint * (uSunCol * 0.42 + uAmb * 1.5 + points(vP, vec3(0.0, 0.3, 1.0))) * (0.7 + 0.7 * b);
      vec3 lava = mix(vec3(1.4, 0.10, 0.005), vec3(7.0, 2.6, 0.25), smoothstep(0.45, 0.85, a * 0.6 + b * 0.5)) * (0.7 + 0.6 * b);
      vec3 col = mix(water, lava, uFire2);
      gl_FragColor = vec4(mix(haze(col, vP), col, uFire2 * 0.7), mix(alpha, side * 0.97, uFire2));${END}
    }`;
  const fallMaterial = (tint, lava) => shader(FALL_V, FALL_F, { transparent: true, depthWrite: false, side: T.DoubleSide }, { uTint: { value: new T.Color(...tint) }, uFire2: { value: lava ? 1 : 0 } });
  /* many sheets in one mesh; each is a list of rows [left point, right point] from the top down */
  function sheets(list, mat) {
    const P = [], uv = [], len = [], idx = [];
    for (const rows of list) {
      const base = P.length / 3; let drop = 0; for (let j = 1; j < rows.length; j++) drop += Math.hypot(rows[j][0][1] - rows[j - 1][0][1], rows[j][0][0] - rows[j - 1][0][0], rows[j][0][2] - rows[j - 1][0][2]);
      rows.forEach((r, j) => { for (let k = 0; k < 2; k++) { P.push(...r[k]); uv.push(k, j / (rows.length - 1)); len.push(drop); } if (j) { const a = base + j * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("aLen", new T.Float32BufferAttribute(len, 1)); g.setIndex(idx);
    const m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 10; return m;
  }

  /* the horseshoe's water. st: metres along the lip, metres fallen. It leaves the lip green and whole, then breaks
     into veils and threads that gather speed, with holes where the wet rock behind shows */
  const HORSE_V = `
    attribute vec2 st; attribute float aLayer; varying vec3 vP; varying vec2 v; varying float vL;
    void main(){ v = st; vL = aLayer; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const HORSE_F = `
    uniform float uLen; varying vec3 vP; varying vec2 v; varying float vL;
    void main(){
      float a = v.x + vL * 37.0, d = v.y, q = sqrt(d + 5.0) * 13.0 - uTime * (11.0 + vL * 4.0);
      float n1 = texture2D(uNoise, vec2(a * 0.017, q * 0.006)).g;
      float n2 = texture2D(uNoise, vec2(a * 0.075 + n1 * 0.2, q * 0.017)).g;
      float n3 = texture2D(uNoise, vec2(a * 0.31 + n2 * 0.1, q * 0.035)).b;
      float body = (n1 - 0.5) * 1.5 + (n2 - 0.5) * 1.3 + (n3 - 0.5) * 0.9 + 0.5;
      float th = mix(0.22, 0.80, smoothstep(6.0, 90.0, d)) + vL * 0.22;
      float alpha = smoothstep(th - 0.16, th + 0.30, body);
      float green = smoothstep(32.0, 8.0, d + (n2 - 0.5) * 22.0) * (1.0 - vL);
      // buttresses of rock split the fall into separate cascades
      float split = smoothstep(0.54, 0.66, texture2D(uNoise, vec2(v.x * 0.0052, 0.37 + d * 0.0006)).r);
      vec3 light = uSunCol * 0.40 + uAmb * 1.35;
      vec3 white = vec3(0.80, 0.88, 0.91) * light * clamp(0.30 + 0.70 * n3 + 1.1 * (n2 - 0.4) + 0.9 * (n1 - 0.4), 0.12, 1.15);
      vec3 V = normalize(cameraPosition - vP);
      vec3 lip = vec3(0.035, 0.24, 0.17) * light * (0.6 + 1.0 * n2) + skyBase(normalize(vec3(-V.x, 0.7, -V.z))) * 0.12;
      lip = mix(lip, white, smoothstep(0.60, 0.78, n3 * 0.7 + n1 * 0.4) * 0.8);
      vec3 col = mix(white, lip, green);
      alpha = max(alpha * 0.94, green * 0.93) * (1.0 - 0.96 * split * smoothstep(5.0, 30.0, d + (n2 - 0.5) * 20.0));
      alpha *= smoothstep(0.0, 26.0, v.x) * smoothstep(0.0, 26.0, uLen - v.x) * mix(1.0, smoothstep(7.0, 26.0, d) * 0.85, vL) * smoothstep(150.0, 80.0, d + (n1 - 0.5) * 60.0);
      if (alpha < 0.015) discard;
      col *= mix(1.0, 0.55, smoothstep(30.0, 130.0, d));
      col += points(vP, V) * 0.15;
      gl_FragColor = vec4(haze(col, vP), alpha);${END}
    }`;
  const BOW_F = `
    uniform float uOn; varying vec2 v;
    void main(){
      float k = (length(v) - 0.86) / 0.14; if (k < 0.0 || k > 1.0) discard;
      vec3 c = clamp(vec3(1.5 - abs(k - 0.82) * 4.0, 1.5 - abs(k - 0.52) * 4.0, 1.5 - abs(k - 0.20) * 4.0), 0.0, 1.0);
      float a = sin(k * 3.14159) * smoothstep(-0.05, 0.5, v.y) * (0.6 + 0.6 * texture2D(uNoise, v * 0.7 + uTime * 0.01).r);
      gl_FragColor = vec4(c * a * 0.085 * uOn, 1.0);${END}
    }`;

  /* soft puffs (mist, spray, motes): aAt = place and size, aLook = colour and strength */
  function puffs(n, additive) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(n * 4), look = new Float32Array(n * 4);
    g.setAttribute("aAt", new T.InstancedBufferAttribute(at, 4)); g.setAttribute("aLook", new T.InstancedBufferAttribute(look, 4));
    const m = new T.Mesh(g, shader(`
      attribute vec4 aAt, aLook; uniform float uDrift, uTall; varying vec2 v; varying vec4 vL; varying vec3 vW;
      void main(){ v = position.xy; vL = aLook; vec3 c = aAt.xyz; c.x += sin(uTime * 0.11 + aAt.z) * uDrift; c.y += sin(uTime * 0.23 + aAt.x) * uDrift * 0.3; c = bendWorld(c); vW = c; vec4 mv = viewMatrix * vec4(c, 1.0); mv.xy += position.xy * aAt.w * vec2(1.0, uTall); gl_Position = projectionMatrix * mv; }`, `
      uniform float uAdd; varying vec2 v; varying vec4 vL; varying vec3 vW;
      void main(){ float n = texture2D(uNoise, v * 0.2 + vW.xz * 0.007 + vec2(uTime * 0.006, 0.0)).r; float d = distance(vW, cameraPosition);
        float a = smoothstep(1.0, 0.05, length(v) + (n - 0.5) * 1.2) * vL.a * smoothstep(6.0, 45.0, d); if (a < 0.006) discard;
        vec3 c = uAdd > 0.5 ? vL.rgb : haze(vL.rgb * (uSunCol * 0.42 + uAmb * 1.1) * (1.0 + pow(max(dot(normalize(vW - cameraPosition), uSunDir), 0.0), 6.0)), vW);
        gl_FragColor = vec4(c, a);${END} }`, { transparent: true, depthWrite: false, blending: additive ? T.AdditiveBlending : T.NormalBlending }, { uDrift: { value: 3 }, uTall: { value: 0.55 }, uAdd: { value: additive ? 1 : 0 } }));
    m.frustumCulled = false; m.renderOrder = 20; g.instanceCount = 0;
    m.clear = () => { g.instanceCount = 0; };
    m.put = (x, y, z, size, r, gr, b, a) => { const i = g.instanceCount; if (i >= n) return; at.set([x, y, z, size], i * 4); look.set([r, gr, b, a], i * 4); g.instanceCount = i + 1; };
    m.done = () => { g.attributes.aAt.needsUpdate = true; g.attributes.aLook.needsUpdate = true; };
    return m;
  }

  /* ---------------- the old map card: our own sketch on an old sheet, never a copy of the real one ---------------- */
  function drawMap(canvas, lang) {
    const w = canvas.width = 640, h = canvas.height = 440, c = canvas.getContext("2d"), r = (i) => hash(i, 4242);
    const g = c.createRadialGradient(w * 0.45, h * 0.45, 60, w / 2, h / 2, 440); g.addColorStop(0, "#e9d3a0"); g.addColorStop(0.7, "#cfae70"); g.addColorStop(1, "#8a6a3a");
    c.fillStyle = g; c.beginPath(); c.moveTo(8, 14); for (let i = 1; i <= 40; i++) c.lineTo(8 + (w - 16) * i / 40, 8 + 10 * r(i)); for (let i = 1; i <= 30; i++) c.lineTo(w - 8 - 9 * r(i + 50), 8 + (h - 16) * i / 30); for (let i = 39; i >= 0; i--) c.lineTo(8 + (w - 16) * i / 40, h - 8 - 10 * r(i + 90)); c.closePath(); c.fill();
    for (let i = 0; i < 900; i++) { c.fillStyle = "rgba(90,60,25," + (0.04 + 0.1 * r(i + 3)) + ")"; c.fillRect(r(i + 100) * w, r(i + 2100) * h, 1 + 2 * r(i), 1 + 2 * r(i + 7)); }
    /* rhumb lines from two roses */
    c.lineWidth = 0.7; for (const [x, y] of [[150, 300], [470, 150]]) { c.strokeStyle = "rgba(120,60,30,.35)"; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(i * TAU / 16) * 700, y + Math.sin(i * TAU / 16) * 700); c.stroke(); } c.fillStyle = "#7a2f1d"; for (let i = 0; i < 8; i++) { const a = i * TAU / 8, l = i % 2 ? 14 : 26; c.beginPath(); c.moveTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.lineTo(x + Math.cos(a + 0.6) * 6, y + Math.sin(a + 0.6) * 6); c.lineTo(x + Math.cos(a - 0.6) * 6, y + Math.sin(a - 0.6) * 6); c.fill(); } }
    /* a coast that bends along the foot of the sheet */
    const coast = (pts) => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; for (let k = 1; k <= 12; k++) { const q = k / 12, j = k === 12 ? 0 : (r(i * 31 + k) - 0.5) * 11; c.lineTo(x0 + (x1 - x0) * q + j, y0 + (y1 - y0) * q - j * 0.7); } } };
    const land = [[250, 30], [285, 90], [262, 150], [230, 205], [215, 265], [255, 315], [330, 345], [400, 330], [460, 372], [545, 360], [620, 392]];
    coast(land); c.lineTo(626, 428); c.lineTo(180, 428); c.lineTo(150, 30); c.closePath(); c.fillStyle = "rgba(128,104,52,.33)"; c.fill();
    coast(land); c.strokeStyle = "#3d2a14"; c.lineWidth = 2.2; c.stroke();
    for (let i = 0; i < 26; i++) { const x = 185 + r(i + 400) * 55 + (i % 3) * 8, y = 60 + i * 13; c.strokeStyle = "rgba(61,42,20,.8)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 9, y + 6); c.lineTo(x, y - 7); c.lineTo(x + 9, y + 6); c.stroke(); }
    for (let i = 0; i < 9; i++) { const x = 350 + r(i + 700) * 250, y = 60 + r(i + 800) * 250; c.fillStyle = "rgba(110,45,25,.75)"; c.beginPath(); c.ellipse(x, y, 5 + 12 * r(i), 3 + 6 * r(i + 1), r(i + 2) * 3, 0, TAU); c.fill(); }
    c.fillStyle = "#3d2a14"; c.font = "italic 21px Georgia, serif"; c.textAlign = "right"; c.fillText(R.TEXT.mapTitle[lang === "en" ? "en" : "vi"], w - 26, h - 24);
    return canvas;
  }

  /* ---------------- everything above ground, and the whole chapter's scene ---------------- */
  class World {
    constructor(scene, q) {
      U.uNoise.value = U.uNoise.value || noiseTexture();
      H.uRockTex.value = H.uRockTex.value || rockTexture();
      this.q = q; this.scene = scene; this.sky = skyMesh(q.low); scene.add(this.sky);
      this.up = new T.Group(); scene.add(this.up);
      this.landMat = shader(LAND_V, LAND_F, { extensions: { derivatives: true }, side: T.DoubleSide });
      this.waterMat = shader(WATER_V, WATER_F, {});
      this.chunks = new Map(); this.kit = null; this.planted = -1e9;
      this.mist = puffs(q.low ? 50 : 100); this.up.add(this.mist);
      this.spray = puffs(q.low ? 90 : 220); this.up.add(this.spray);
      this.shafts = this.makeShafts(q.low ? 7 : 14); this.up.add(this.shafts);
      this.deep = window.JourneyHollowDeep ? new window.JourneyHollowDeep.Deep(this) : null;
      this.exposure = 1;
    }
    async build(gorge) {
      if (!R.hasGorge()) R.setGorge(gorge || await fetch(DIR + "gorge.bin").then((res) => { if (!res.ok) throw new Error("gorge.bin " + res.status); return res.arrayBuffer(); }));
      const names = ["podocarp", "beech", "tree_fern", "fernbed", "mossboulder", "logbridge", "conifer"], low = {}, full = {};
      await Promise.all(names.map(async (n) => { const none = n === "conifer"; full[n] = await load(n); low[n] = none ? full[n] : await load(n + "_low"); }));
      const rig = await (await fetch(DIR + "models/rig.json")).json(), k = (n) => (rig[n] && rig[n].cards && rig[n].cards.leaflets) || 0;
      const mats = { podocarp: propMaterial({ cards: k("podocarp") || 10, sway: 0.5, leaf: 0.8, rough: 0.25 }), beech: propMaterial({ cards: k("beech") || 6, sway: 0.35, leaf: 0.8, rough: 0.2 }), tree_fern: propMaterial({ cards: k("tree_fern") || 12, sway: 0.5, leaf: 1 }), fernbed: propMaterial({ sway: 0.25, leaf: 0.6 }), mossboulder: propMaterial({ rough: 0.6 }), logbridge: propMaterial({ rough: 0.5 }), conifer: propMaterial({ sway: 0.3, rough: 0.3 }) };
      const lo = this.q.low, pool = (n, geo, cap) => new Pool(this.up, geo, mats[n], cap);
      this.kit = {
        near: { podocarp: pool("podocarp", lo ? low.podocarp : full.podocarp, 6), beech: pool("beech", lo ? low.beech : full.beech, 8), tree_fern: pool("tree_fern", lo ? low.tree_fern : full.tree_fern, 26), fernbed: pool("fernbed", lo ? low.fernbed : full.fernbed, 22) },
        far: { podocarp: pool("podocarp", low.podocarp, lo ? 40 : 66), beech: pool("beech", low.beech, lo ? 40 : 72), tree_fern: pool("tree_fern", low.tree_fern, lo ? 110 : 220), fernbed: pool("fernbed", low.fernbed, lo ? 60 : 100), mossboulder: pool("mossboulder", low.mossboulder, 50), conifer: pool("conifer", full.conifer, lo ? 40 : 90) },
      };
      const green = new T.ConeGeometry(1, 1, 6, 1, true); green.translate(0, 0.5, 0);
      { const n = green.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([0.028, 0.068, 0.030], i * 3); green.setAttribute("color", new T.BufferAttribute(c, 3)); green.setAttribute("card", new T.BufferAttribute(new Float32Array(n * 2).fill(-1), 2)); }
      this.kit.far.dot = new Pool(this.up, green, propMaterial({ rough: 0.8 }), lo ? 700 : 1800);
      this.solids(full, mats);
      this.falls();
      this.amphitheatre(low, mats);
      if (this.deep) await this.deep.build(rig);
    }
    /* what can be hit above ground, drawn exactly where route-hollow.js has it */
    solids(full, mats) {
      const rockMat = propMaterial({ rough: 0.9 });
      this.big = [];
      for (const o of R.OBSTACLES) {
        if (o.s > R.S_LIP + 40) continue;
        const x = R.midX(o.s) + o.u, z = -o.s;
        let m = null;
        if (o.kind === "trunk") { m = new T.Mesh(full.podocarp, mats.podocarp); m.position.set(x, o.y - 0.5, z); m.scale.set(o.scale, o.scale * 1.45, o.scale); m.rotation.y = o.yaw; }
        else if (o.kind === "log") { m = new T.Mesh(full.logbridge, mats.logbridge); m.position.set(x, o.y, z); m.scale.setScalar(o.scale); m.rotation.y = o.yaw; }
        else if (o.kind === "boulder") { m = new T.Mesh(full.mossboulder, mats.mossboulder); m.position.set(x, o.y, z); m.scale.setScalar(o.scale); m.rotation.y = o.yaw; }
        else if (o.kind === "slab") { const a = [R.midX(o.a[2]) + o.a[0], o.a[1], -o.a[2]], b = [R.midX(o.b[2]) + o.b[0], o.b[1], -o.b[2]]; m = new T.Mesh(spar(a, b, o.r * 1.25, o.r * 0.85, [0.16, 0.12, 0.085], Math.round(o.s)), rockMat); }
        if (m) { m.userData.s = o.s; this.up.add(m); this.big.push(m); }
      }
    }
    /* the many small falls of the forest and the gorge, and the horseshoe */
    falls() {
      const list = [], foot = [];
      const fall = (s, side, top, width) => {
        let u = bedHalf(s) * 0.9; while (u < 420 && R.floor(R.midX(s) + side * u, s) < top) u += 1.5;
        const rows = []; for (let j = 0; j <= 10; j++) { const uu = u + (bedHalf(s) * 0.85 - u) * (j / 10), y = Math.max(0.8, R.floor(R.midX(s) + side * uu, s)) + 1.6, y2 = Math.max(0.8, R.floor(R.midX(s + width) + side * uu, s + width)) + 1.6, spread = 1 + j * 0.06; rows.push([[R.midX(s) + side * (uu - 1), y, -(s - width * (spread - 1) * 0.5)], [R.midX(s + width) + side * (uu - 1), y2, -(s + width * spread)]]); }
        list.push(rows); foot.push([side * bedHalf(s) * 0.9, s + width / 2, width]);
      };
      for (let i = 0, s = 160; s < R.S_LIP - 80; s += 90 + 80 * hash(i, 61), i++) fall(s, hash(i, 62) < 0.5 ? -1 : 1, s < R.S_GORGE ? 14 + 26 * hash(i, 63) : 60 + 110 * hash(i, 63), 3 + 8 * hash(i, 64));
      this.foot = foot; this.up.add(sheets(list, fallMaterial([0.75, 0.85, 0.86])));
      /* the horseshoe: a ring of water round the pit, its far end the curtain the ship goes through */
      const deep = R.S_TUBE - R.S_LIP - 6, N = 110;
      const at = (a, y, f) => { const k = f === undefined ? 0.92 : f, s = R.S_LIP + deep * Math.sin(a) * (1 - (0.92 - k) * 0.12); return [R.midX(s) - Math.cos(a) * R.HOLE * k, y, -s]; };
      /* (share of the radius, height): back on the river, over the edge, and down */
      const PATH = [[1.02, 0.9], [0.975, 1.5], [0.945, 0.7], [0.925, -1.8], [0.912, -6], [0.903, -12], [0.896, -20], [0.890, -30], [0.884, -44], [0.878, -60], [0.872, -80], [0.866, -102], [0.862, -126], [0.860, -148]];
      const P = [], st = [], layer = [], idx = [];
      let len = 0;
      for (const L of [0, 1]) {
        const base = P.length / 3; let arc = 0, last = null;
        for (let i = 0; i <= N; i++) {
          const a = Math.PI * i / N, top = at(a, 0); if (last) arc += Math.hypot(top[0] - last[0], top[2] - last[2]); last = top;
          let drop = 0, prev = null;
          for (const [f, y] of PATH) {
            const p = at(a, y - L * 2, f - L * 0.028 + (y < -2 ? 0.018 * (noise(i / 3.5, y / 17 + L * 5) - 0.5) : 0));
            if (prev) drop += Math.hypot((f - prev[0]) * R.HOLE, y - prev[1]); prev = [f, y];
            if (y < -5) p[2] += 4 + L * 3;
            P.push(...p); st.push(arc, drop); layer.push(L);
          }
        }
        len = arc;
        const M = PATH.length; for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = base + i * M + j; idx.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); }
      }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("st", new T.Float32BufferAttribute(st, 2)); g.setAttribute("aLayer", new T.Float32BufferAttribute(layer, 1)); g.setIndex(idx);
      this.horse = new T.Mesh(g, shader(HORSE_V, HORSE_F, { transparent: true, depthWrite: false, side: T.DoubleSide }, { uLen: { value: len } })); this.horse.frustumCulled = false; this.horse.renderOrder = 10; this.up.add(this.horse);
      this.pit = at;
      const rock = stone(3, 0.42, 51, [0.12, 0.095, 0.072]);
      { rock.computeVertexNormals(); const c = rock.attributes.color.array, q = rock.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > 0.45 + 0.3 * noise(q.getX(i) * 3, q.getZ(i) * 3)) c.set([0.035, 0.10, 0.018], i * 3); }
      const lip = new Pool(this.up, rock, propMaterial({ rough: 1.2 }), 40);
      for (let i = 0; i < 34; i++) { const a = (i < 17 ? i / 17 * 0.38 : 1 - (i - 17) / 17 * 0.38) * Math.PI, p = at(a, 0), r = 2.5 + 7 * hash(i, 57); lip.add(p[0], r * 0.1, p[2], i * 2, r, r * (0.45 + 0.6 * hash(i, 58)), r * 1.3); }
      lip.done();
    }
    /* the wet rock behind the water: ledges, ferns on them, and the bank beyond the far lip; a rainbow in the spray */
    amphitheatre(low, mats) {
      this.gulf = new T.Group(); this.up.add(this.gulf);
      const rock = propMaterial({ rough: 1.25 }), P = [], C = [], idx = [];
      const fern = new Pool(this.gulf, low.fernbed, mats.fernbed, 110), tree = new Pool(this.gulf, low.tree_fern, mats.tree_fern, 60);
      for (const [from, to, along] of [[0, 1, 96]]) {
        const N = along, mouth = R.midY(R.S_TUBE), hole = (x, y, s) => s > R.S_TUBE - 40 && Math.abs(x - R.midX(s)) < R.tubeW(R.S_TUBE) + 2 && Math.abs(y - mouth) < R.tubeH(R.S_TUBE, true) + 4;
        const base = P.length / 3, Y = []; for (let y = 0.6; y > -150; y -= 3.2) Y.push(y);
        for (let i = 0; i <= N; i++) {
          const a = Math.PI * lerp(from, to, i / N);
          Y.forEach((y, j) => {
            const shift = noise(a * 9, 3.3) * 11, ph = ((y + shift) / 15) % 1, step = ((ph % 1) + 1) % 1, ledge = step > 0.72 ? 1 : 0;
            const f = 0.962 + 0.07 * (noise(a * 21, y / 14) - 0.5) + 0.04 * (noise(a * 63, y / 5.5) - 0.5) - ledge * 0.045 * noise(a * 13 + 7, Math.floor((y + shift) / 15)) + (j ? 0 : 0.06);
            const p = this.pit(a, y, f); P.push(...p);
            const bed = noise(y / 3.3 + noise(a * 6, 1) * 2, 7), moss = ledge && noise(a * 40, y / 3) > 0.42;
            C.push(...(moss ? [0.035, 0.10 + 0.07 * bed, 0.018] : [0.045 + 0.085 * bed, 0.042 + 0.065 * bed, 0.040 + 0.048 * bed]));
            if (moss && j > 2 && y > -80) { const h = hash(i * 57 + j, from * 10 + 3); const q = this.pit(a, y, f - 0.008); if (hole(q[0], q[1], -q[2])) return; if (h < 0.34) fern.add(q[0], q[1], q[2], h * 40, 0.8 + h * 2.4); else if (h > 0.91) tree.add(q[0], q[1] - 0.5, q[2], h * 40, 0.35 + (h - 0.91) * 5); }
          });
        }
        const M = Y.length; for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = base + i * M + j; if ([a, a + M, a + 1, a + M + 1].some((k) => hole(P[k * 3], P[k * 3 + 1], -P[k * 3 + 2]))) continue; idx.push(a, a + M, a + 1, a + 1, a + M, a + M + 1); }
      }
      /* the bank beyond the far lip */
      { const base = P.length / 3, NX = 40, NS = 8, lip = R.S_TUBE - 8;
        for (let j = 0; j <= NS; j++) for (let i = 0; i <= NX; i++) {
          const u = -170 + 340 * i / NX, s = lip + j * j * 3.2 + 5 * noise(i * 0.7, j), x = R.midX(s) + u, y = (j ? -1 + Math.min(6, j * 1.6) * noise(u / 23, j * 0.8) : -3) + Math.max(0, Math.abs(u) - 70) * 0.35 * Math.min(1, j / 3);
          P.push(x, y, -s); const k = noise(u / 9, j * 1.3); C.push(...(j > 1 ? [0.03 + 0.03 * k, 0.085 + 0.07 * k, 0.02] : [0.07 + 0.05 * k, 0.06 + 0.04 * k, 0.045]));
          if (j > 0 && j < 6) { const h = hash(i * 13 + j, 77); if (h < 0.4) fern.add(x, y - 0.4, -s, h * 40, 1 + h * 2); else if (h > 0.6) tree.add(x, y - 0.5, -s, h * 40, 0.7 + (h - 0.6) * 1.8); }
        }
        for (let j = 0; j < NS; j++) for (let i = 0; i < NX; i++) { const a = base + j * (NX + 1) + i; idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); }
      }
      fern.done(); tree.done();
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("card", new T.BufferAttribute(new Float32Array(P.length / 3 * 2).fill(-1), 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, rock); m.frustumCulled = false; this.gulf.add(m);
      const bg = new T.PlaneGeometry(2, 2), bow = new T.Mesh(bg, shader(`varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`, BOW_F, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }, { uOn: { value: 1 } }));
      const bs = R.S_LIP + (R.S_TUBE - R.S_LIP) * 0.55; bow.position.set(R.midX(bs) + 8, -34, -bs); bow.scale.set(62, 62, 1); bow.renderOrder = 21; this.up.add(bow); this.bow = bow;
    }
    makeShafts(n) {
      const P = [], uv = [], idx = [];
      for (let i = 0; i < n; i++) { const a = i * 4; for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { P.push(i, 0, 0); uv.push(x, y); } idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new T.Mesh(g, shader(`
        uniform float uS; uniform vec3 uSunDir; varying vec2 v; varying float vK;
        float h(float a){ return fract(sin(a * 91.7) * 43758.5); }
        void main(){
          float i = position.x, s = floor((uS + i * 43.0) / 602.0) * 602.0 - i * 43.0 + 602.0;
          vec3 foot = vec3((h(i) - 0.5) * 120.0, 0.0, -s);
          vec3 p = foot + uSunDir / max(uSunDir.y, 0.2) * (uv.y * 90.0);
          vec3 side = normalize(cross(uSunDir, p - cameraPosition));
          p += side * (uv.x - 0.5) * (6.0 + 14.0 * h(i + 3.0)); v = uv; vK = h(i + 7.0);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
        uniform float uOn; varying vec2 v; varying float vK;
        void main(){ float a = sin(v.x * 3.14159); a *= a * smoothstep(0.0, 0.25, v.y) * (1.0 - v.y) * (0.6 + 0.4 * texture2D(uNoise, vec2(v.x * 0.8 + vK, uTime * 0.02)).r);
          gl_FragColor = vec4(uSunCol * a * 0.11 * uOn * (0.4 + vK), 1.0);${END} }`, { transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, side: T.DoubleSide }, { uS: { value: 0 }, uOn: { value: 1 } }));
      m.frustumCulled = false; m.renderOrder = 22; return m;
    }

    chunk(n) {
      const s0 = n * CHUNK, g = new T.Group(), rows = s0 > R.S_GORGE - 340 ? ROWS : 20;   // the forest floor needs less
      const C = columns(s0).length, P = [], st = [];
      for (let j = 0; j <= rows; j++) {
        const s = s0 + j * CHUNK / rows, us = columns(s), x0 = R.midX(s), k = gorgeK(s);
        for (let i = 0; i < C; i++) {
          let u = us[i];
          const y = R.floor(x0 + u, s), side = u < 0 ? -1 : 1;
          /* blocks standing out of the face: always away from the river, never into the lane */
          if (k > 0 && y > 3) u += side * k * Math.min(1, (y - 3) / 8) * (Math.max(0, noise(s / 6.5 + side * 9, y / 8.5) - 0.45) * 7 + Math.max(0, noise(s / 2.6, y / 3.1 + side * 4) - 0.5) * 2.4);
          P.push(x0 + u, y, -s); st.push(us[i], k);
        }
      }
      const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(P, 3)); geo.setAttribute("st", new T.Float32BufferAttribute(st, 2)); geo.setIndex(gridIndex(C, rows)); geo.computeVertexNormals();
      /* the grid runs u then s (z falling), so the computed normals look down: turn them */
      const nn = geo.attributes.normal.array; if (nn[1 + 3 * 30] < 0) for (let i = 0; i < nn.length; i++) nn[i] = -nn[i];
      const land = new T.Mesh(geo, this.landMat); land.frustumCulled = false; g.add(land);
      if (s0 < R.S_LIP) {
        const wp = [], ws = [], wild = [], COLS = 25;
        for (let j = 0; j <= rows; j++) {
          const s = Math.min(R.S_LIP, s0 + j * CHUNK / rows), k = gorgeK(s), h = bedHalf(s) + 3, x0 = R.midX(s), w = clamp((48 - R.floorHalf(s)) / 30, 0, 1) * k;
          for (let i = 0; i < COLS; i++) { const a = i / (COLS - 1) * 2 - 1; wp.push(x0 + a * h, 0.6, -s); ws.push(a * h, a); wild.push(clamp(0.04 + 0.34 * k + 0.75 * w + 0.5 * smooth(R.S_LIP - 160, R.S_LIP, s), 0, 1)); }
        }
        const wg = new T.BufferGeometry(); wg.setAttribute("position", new T.Float32BufferAttribute(wp, 3)); wg.setAttribute("st", new T.Float32BufferAttribute(ws, 2)); wg.setAttribute("aWild", new T.Float32BufferAttribute(wild, 1)); wg.setIndex(gridIndex(COLS, rows));
        const water = new T.Mesh(wg, this.waterMat); water.material.side = T.DoubleSide; water.frustumCulled = false; g.add(water);
      }
      this.up.add(g); this.chunks.set(n, g);
    }
    land(s, all) {
      const from = Math.floor((s - 120) / CHUNK), to = Math.floor(Math.min(s + (this.q.low ? 800 : 1300), R.S_TUBE + 10) / CHUNK);
      for (const [n, g] of this.chunks) if (n < from || n > to) { this.up.remove(g); g.traverse((o) => o.geometry && o.geometry.dispose()); this.chunks.delete(n); }
      let budget = all ? 99 : 1;
      for (let n = from; n <= to && budget > 0; n++) if (!this.chunks.has(n)) { this.chunk(n); budget--; }
    }

    /* trees, ferns and stones round the ship: the same places every time */
    plant(s) {
      const K = this.kit; if (!K) return;
      this.planted = s;
      for (const set of [K.near, K.far]) for (const p of Object.values(set)) p.reset();
      const lo = this.q.low, reach = lo ? 420 : 620;
      const scatter = (cell, seed, from, to, uMin, uMax, fn) => {
        for (let is = Math.floor((s + from) / cell); is <= Math.floor((s + to) / cell); is++) for (let iu = -Math.ceil(uMax / cell); iu < Math.ceil(uMax / cell); iu++) {
          const ss = (is + hash(is, iu + seed)) * cell, u = (iu + hash(iu + seed * 7, is)) * cell;
          if (Math.abs(u) < uMin || Math.abs(u) > uMax || ss < 0 || ss > R.S_LIP - 30) continue;
          if (Math.abs(u) > 75 + Math.max(0, ss - s) * 1.15) continue;
          const x = R.midX(ss) + u; fn(x, R.floor(x, ss), ss, u, hash(is + seed, iu), Math.abs(ss - s - 20));
        }
      };
      const put = (name, x, y, ss, k, sc, near, sy) => { const yaw = k * 91; if (!(near && K.near[name] && K.near[name].add(x, y, -ss, yaw, sc, sy || sc, sc))) K.far[name] && K.far[name].add(x, y, -ss, yaw, sc, sy || sc, sc); };
      const valley = (ss) => 1 - gorgeK(ss);
      /* the giants, clear of the lane */
      scatter(34, 1, -30, reach * 0.75, 44, 260, (x, y, ss, u, k, d) => { if (k < 0.62 * valley(ss)) put("podocarp", x, y - 1, ss, k, 0.85 + k * 0.9, d < 75 && Math.abs(u) < 70); });
      scatter(27, 2, -30, reach * 0.65, 54, 230, (x, y, ss, u, k, d) => { if (k < 0.55 * valley(ss)) put("beech", x, y - 1, ss, k, 0.8 + k * 0.7, d < 60 && Math.abs(u) < 55); });
      scatter(15, 3, -30, lo ? 220 : 340, 27, 120, (x, y, ss, u, k, d) => { if (k < 0.6 * valley(ss) + 0.06 && y > 0.7 && y < 70) put("tree_fern", x, y - 0.4, ss, k, 0.6 + k * 0.9, d < 55 && Math.abs(u) < 45); });
      scatter(14, 4, -25, lo ? 160 : 260, 14, 90, (x, y, ss, u, k, d) => { if (k < 0.8 && y > 0.8 && y < 45) put("fernbed", x, y - 0.3, ss, k, 1 + k * 0.6, d < 45 && Math.abs(u) < 40, 0.8 + k); });
      scatter(31, 5, -25, 320, 9, 70, (x, y, ss, u, k) => { if (k < 0.4 && y < 25) K.far.mossboulder.add(x, y - 1, -ss, k * 80, 0.35 + k * 1.6); });
      /* what clings to the gorge walls */
      scatter(16, 6, -30, reach, 30, 190, (x, y, ss, u, k) => {
        if (gorgeK(ss) < 0.5 || y < 9 || y > 300) return;
        const d = Math.abs(u) - R.floorHalf(ss); if (d < 7) return;
        if (k < 0.16) K.far.conifer.add(x, y - 3, -ss, k * 40, 0.35 + k * 2.4);
        else if (k < 0.3) K.far.tree_fern.add(x, y - 1.5, -ss, k * 40, 0.8 + k);
        else if (k < 0.4) K.far.fernbed.add(x, y - 1, -ss, k * 40, 1.1);
      });
      /* the forest on the hills */
      scatter(17, 7, 40, this.q.low ? 700 : 1100, 90, 420, (x, y, ss, u, k, d) => { if (gorgeK(ss) < 0.6 && (Math.abs(u) > 230 || d > reach * 0.6)) K.far.dot.add(x, y - 3, -ss, k * 40, 5 + 6 * k, 13 + 17 * k, 5 + 6 * k); });
      scatter(22, 8, -20, 700, 40, 340, (x, y, ss, u, k) => { if (gorgeK(ss) > 0.6 && y > 60 && k < 0.7) K.far.dot.add(x, y - 3, -ss, k * 40, 4 + 5 * k, 9 + 12 * k, 4 + 5 * k); });
      for (const set of [K.near, K.far]) for (const p of Object.values(set)) p.done();
      this.counts = Object.entries(K.near).concat(Object.entries(K.far)).map(([n, p]) => n + ' ' + p.mesh.count + 'x' + (p.mesh.geometry.index.count / 3));
    }
    air(s) {
      const m = this.mist, sp = this.spray; m.clear(); sp.clear();
      for (let i = Math.floor((s - 40) / 34); i < Math.floor((s + 900) / 34) ; i++) {
        const ss = i * 34 + 20 * hash(i, 71); if (ss < 60 || ss > R.S_LIP) continue;
        const g = gorgeK(ss), u = (hash(i, 72) - 0.5) * lerp(230, R.floorHalf(ss) * 1.7, g);
        m.put(R.midX(ss) + u, lerp(7, 9, g) + 8 * hash(i, 73), -ss, lerp(46, 26, g), 0.75, 0.82, 0.86, lerp(0.42, 0.2, g));
      }
      for (const [u, ss, w] of this.foot || []) if (ss > s - 30 && ss < s + 600) sp.put(R.midX(ss) + u, 4, -ss, 5 + w * 1.2, 0.95, 0.98, 1, 0.45);
      /* cloud caught between the walls, high up */
      for (let i = Math.floor((s + 120) / 130); i < Math.floor((s + 1100) / 130); i++) {
        const ss = i * 130 + 60 * hash(i, 81); if (ss < R.S_GORGE + 100 || ss > R.S_LIP - 250) continue;
        for (let k = 0; k < 3; k++) m.put(R.midX(ss) + (k - 1) * 30 + 16 * (hash(i, 82 + k) - 0.5), 88 + 55 * hash(i, 85) + 12 * k, -ss - 14 * k, 30 + 16 * hash(i, 86 + k), 0.9, 0.93, 0.96, 0.4);
      }
      /* water flung off the rocks in the narrows */
      for (let i = Math.floor((s - 30) / 21); i < Math.floor((s + 420) / 21); i++) {
        const ss = i * 21; if (ss < R.S_GORGE + 200 || ss > R.S_LIP || R.floorHalf(ss) > 34) continue;
        const side = i % 2 ? 1 : -1, k = hash(i, 74);
        sp.put(R.midX(ss) + side * (R.floorHalf(ss) - 2), 2 + 3 * k, -ss, 4 + 5 * k, 0.95, 0.98, 1, 0.5);
      }
      /* in the horseshoe: water falling in clumps, and the great cloud that boils up out of it */
      if (this.pit && s > R.S_LIP - 900) {
        const t = U.uTime.value;
        for (let i = 0; i < (this.q.low ? 24 : 70); i++) { const k = (t * (0.28 + 0.12 * hash(i, 79)) + hash(i, 80)) % 1, p = this.pit(Math.PI * (0.06 + 0.88 * hash(i, 75)), 1 - 130 * k * k, 0.90 - 0.07 * k - 0.04 * hash(i, 76)); sp.put(p[0], p[1], p[2] + 6, 1.4 + 4 * k * hash(i, 77), 0.93, 0.97, 1, 0.75 * Math.min(1, k * 6)); }
        for (let i = 0; i < (this.q.low ? 16 : 40); i++) { const k = (t * (0.035 + 0.03 * hash(i, 83)) + hash(i, 84)) % 1, p = this.pit(Math.PI * hash(i, 85), -108 + 118 * k, 0.78 - 0.45 * hash(i, 86) * (1 - k)); sp.put(p[0] + 6 * Math.sin(t * 0.3 + i), p[1], p[2], 11 + 27 * k, 0.93, 0.97, 1, 0.5 * Math.sin(Math.PI * k)); }
      }
      m.done(); sp.done();
    }
    /* the falling rock of Challenge (doom.js Hazards) is plain stone here, not fire from the sky; it is cut away
       right in front of the camera so that one going past never blinds */
    dress(hazards) {
      hazards.rock.material = shader(`
        varying vec3 vN, vP, vL;
        void main(){ vL = position; mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); vec3 n = mat3(m) * normal;
          if (cameraPosition.y < -20.0) {   // under ground what falls is a spike broken off the roof: point downwards, no tumbling
            float size = length(m[0].xyz), k = clamp(0.55 + 0.5 * position.y, 0.06, 1.0);
            w = vec4(m[3].xyz + vec3(position.x * k * 0.95, position.y * 2.5 + 0.4, position.z * k * 0.95) * size, 1.0); n = vec3(normal.x, normal.y * 0.4 - 0.25, normal.z); }
          vP = w.xyz; vN = normalize(n); gl_Position = projectionMatrix * viewMatrix * w; }`, `
        varying vec3 vN, vP, vL;
        void main(){ if (distance(vP, cameraPosition) < 16.0) discard; vec3 N = normalize(vN); float n = texture2D(uNoise, vL.xy * 0.9 + vL.z * 0.7).g, v = texture2D(uNoise, vL.zy * 0.55 - vL.x * 0.4).b;
          vec3 col = vec3(0.16, 0.115, 0.08) * (0.5 + n - 0.4 * v);
          vec3 lit = col * (uSunCol * max(dot(N, uSunDir), 0.0) * 0.9 + uAmb * 1.6 + uGnd + points(vP, N));
          lit += (uHor + uLampCol * 0.25) * pow(1.0 - max(dot(N, normalize(cameraPosition - vP)), 0.0), 3.0) * 0.7;   // a pale edge, so it is seen in the dark
          gl_FragColor = vec4(haze(lit, vP), 1.0);${END} }`, {});
    }
    /* s of the ship, story second t, wall time, the ship's place {x,y,z}, snap after a jump */
    update(s, t, time, ship, snap) {
      U.uTime.value = time;
      const l = light(t); this.exposure = l.exposure;
      H.uLamp.value.set(ship.x, ship.y + 2, ship.z - 9); H.uLampCol.value.setRGB(2.6 * l.lamp, 2.25 * l.lamp, 1.8 * l.lamp);
      for (const c of H.uLitCol.value) c.setRGB(0, 0, 0);
      H.uBend.value.w = 0;
      const above = s < R.S_TUBE + 5, iceOn = s > R.S_OUT - 60;
      this.up.visible = above;
      this.sky.material.uniforms.uInner.value = !above && s > R.S_TUBE && s < R.sOfT(139) || s >= R.S_CLIMB + 120 && s < R.S_OUT - 90 ? 2 : !above && s < R.S_CLIMB + 120 ? 1 : 0;
      this.sky.material.uniforms.uIce.value = iceOn ? 1 : 0;
      if (above) {
        this.land(s, snap);
        if (snap || Math.abs(s - this.planted) > 14) this.plant(s);
        this.air(s);
        if (this.gulf) this.gulf.visible = s > R.S_LIP - 800;
        const sh = this.shafts.material.uniforms; sh.uS.value = s; sh.uOn.value = 1 - gorgeK(s) * 0.55; this.shafts.visible = s < R.S_LIP - 120;
        for (const m of this.big || []) m.visible = m.userData.s > s - 90 && m.userData.s < s + 800;
      }
      if (this.deep) this.deep.update(s, t, time, ship);
      /* through the curtain: a moment of nothing but white water, then the dark */
      const through = clamp(1 - Math.abs(s - (R.S_TUBE - 6)) / 42, 0, 1);
      this.exposure *= 1 + 2.6 * through * through;
    }
  }

  window.JourneyHollow = { World, H, BEND, LIGHTS, shader, propMaterial, readGlb, load, Pool, matrix, stone, spar, sheets, fallMaterial, puffs, drawMap, light, gridIndex, ROCK };
})();
