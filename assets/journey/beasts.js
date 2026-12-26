/* SKY-179: the animals. Each kind is drawn as instances of one modelled mesh; TEXCOORD_0 says which part a vertex belongs to
   and how far along it, rig.json where the joints are, and the vertex shader swings them. A missing file gets a plain stand-in. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRoute, W = window.JourneyWorld, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const DIR = "./assets/journey/models/";

  /* ---------------- reading the model files ---------------- */
  const KIND = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 0], 5126: [Float32Array, 0] }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  function parse(buffer) {
    const dv = new DataView(buffer); if (dv.getUint32(0, true) !== 0x46546c67) throw new Error("not a glb");
    const len = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, len))), bin = 20 + len + 8;
    const read = (i, keep) => {
      const a = json.accessors[i], v = json.bufferViews[a.bufferView], Type = KIND[a.componentType][0], max = a.normalized ? KIND[a.componentType][1] : 0, n = SIZE[a.type], step = (v.byteStride || n * Type.BYTES_PER_ELEMENT);
      const out = new (keep ? Type : Float32Array)(a.count * n), view = new DataView(buffer, bin + (v.byteOffset || 0) + (a.byteOffset || 0));
      const get = { 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }[a.componentType];
      for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) { const x = view[get](e * step + c * Type.BYTES_PER_ELEMENT, true); out[e * n + c] = max ? Math.max(x / max, -1) : x; }
      return { array: out, size: n };
    };
    const node = json.nodes.find((q) => q.mesh != null), pr = json.meshes[node.mesh].primitives[0], at = pr.attributes, g = new T.BufferGeometry();
    const pos = read(at.POSITION).array, s = node.scale || [1, 1, 1], t = node.translation || [0, 0, 0];
    for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * s[i % 3] + t[i % 3];
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    const nor = read(at.NORMAL).array; g.setAttribute("normal", new T.BufferAttribute(nor, 3));
    const col = new Float32Array(pos.length); if (at.COLOR_0 != null) { const c = read(at.COLOR_0); for (let i = 0; i < pos.length / 3; i++) for (let k = 0; k < 3; k++) col[i * 3 + k] = c.array[i * c.size + k]; } else col.fill(0.2);
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    g.setAttribute("uv", new T.BufferAttribute(at.TEXCOORD_0 != null ? read(at.TEXCOORD_0).array : new Float32Array(pos.length / 3 * 2), 2));
    if (at.TEXCOORD_1 != null) g.setAttribute("card", new T.BufferAttribute(read(at.TEXCOORD_1).array, 2));   // leaf cards: across and stem to tip
    if (pr.indices != null) g.setIndex(new T.BufferAttribute(read(pr.indices, true).array, 1));
    return g;
  }
  /* null when the file is not there or cannot be read */
  async function load(name) {
    try {
      const res = await fetch(DIR + name + ".skm"); if (!res.ok) return null;
      return parse(await window.SkyCraftFiles.unpack(await res.arrayBuffer()));
    } catch (e) { console.warn("model", name, e && e.message); return null; }
  }
  const rig = async () => { try { const r = await fetch(DIR + "rig.json"); return r.ok ? await r.json() : {}; } catch (_) { return {}; } };

  /* ---------------- drawing ---------------- */
  const VERT = `
    attribute vec4 aAnim; attribute float aJaw; uniform vec3 uPivot[10];
    varying vec3 vP, vC, vN, vO;
    #ifdef CARDS
    attribute vec2 card; varying vec2 vCard;
    #endif
    #ifdef SELF
    varying float vSelf;
    #endif
    vec3 rx(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
    vec3 ry(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
    vec3 rz(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
    void main(){
      vec3 p = position, n = normal; int id = int(uv.x + 0.5); float v = uv.y, ph = aAnim.x, gait = aAnim.y;
      p.y += sin(ph * 2.0) * 0.06 * gait;
      if (id >= 1 && id <= 4) {
        // diagonal legs move together
        float off = (id == 1 || id == 4) ? 0.0 : 3.14159, a = sin(ph + off) * 0.42 * gait * smoothstep(0.0, 0.3, v), knee = max(0.0, cos(ph + off)) * 0.55 * gait * smoothstep(0.42, 0.75, v);
        vec3 o = uPivot[id]; p = rx(p - o, a) + o; vec3 k = o - vec3(0.0, o.y * 0.5, 0.0); k = rx(k - o, a) + o; p = rx(p - k, id <= 2 ? knee : -knee) + k; n = rx(n, a);
      } else if (id == 5 || id == 9) {
        // the jaw hangs from the head: open it about its hinge, then carry it with the neck
        if (id == 9) { vec3 h = uPivot[9]; float open = -aJaw * v; p = rx(p - h, open) + h; n = rx(n, open); }
        float w = id == 9 ? 1.0 : v; vec3 o = uPivot[5];
        float yaw = aAnim.z * w, pitch = aAnim.w * w + sin(ph * 2.0 + 1.0) * 0.03 * gait * w;
        p = ry(rx(p - o, pitch), yaw) + o; n = ry(rx(n, pitch), yaw);
      } else if (id == 6) {
        vec3 o = uPivot[6]; float a = sin(ph * 0.5 - v * 2.5) * (0.10 + 0.14 * gait) * v; p = ry(p - o, a) + o; n = ry(n, a);
      } else if (id == 7 || id == 8) {
        float sg = id == 7 ? -1.0 : 1.0; vec3 o = uPivot[id]; float a = sg * (sin(ph) * 0.30 * gait + 0.08) * smoothstep(0.0, 0.25, v), tip = sg * sin(ph - 1.1) * 0.25 * gait * smoothstep(0.35, 1.0, v);
        p = rz(p - o, a + tip) + o; n = rz(n, a + tip);
      }
    #ifdef CARDS
      vCard = card;
    #endif
    #ifdef SELF
      vSelf = step(20.0, uv.x);
    #endif
      vec4 w = instanceMatrix * vec4(p, 1.0);
      vP = w.xyz; vC = color; vN = normalize(mat3(instanceMatrix) * n); vO = position;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const FRAG = `
    varying vec3 vP, vC, vN, vO;
    #ifdef CARDS
    uniform float uLeaflets; varying vec2 vCard;
    /* the spray of leaflets cut out of a card (models/README.md) */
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
    #endif
    #ifdef SELF
    uniform float uSelf; varying float vSelf;
    #endif
    void main(){
    #ifdef CARDS
      if (spray(vCard, uLeaflets) < 0.5) discard;
    #endif
      vec3 N = normalize(vN);
    #ifndef SHEET
      if (!gl_FrontFacing) N = -N;   // thin sheets keep their own normal on the back
    #endif
      vec3 V = normalize(cameraPosition - vP);
      // skin: folds and small scales, tied to the body so they do not swim; gone at a distance
      float close = exp(-distance(cameraPosition, vP) / 110.0);
      vec2 q = vec2(vO.z + vO.x * 0.63, vO.y + vO.x * 0.41);
      float fold = texture2D(uNoise, q * vec2(0.55, 0.22)).b, scale = texture2D(uNoise, q * 0.9).g, fine = texture2D(uNoise, q * 3.7).a;
      float sx = texture2D(uNoise, q * 0.9 + vec2(0.012, 0.0)).g - scale, sy = texture2D(uNoise, q * 0.9 + vec2(0.0, 0.012)).g - scale;
      N = normalize(N + vec3(sx, sy, -sx) * 2.2 * close);
      vec3 col = vC * (1.18 + ((scale - 0.5) * 0.7 + (fine - 0.5) * 0.35 - smoothstep(0.55, 1.0, fold) * 0.35) * close);
      float wrap = clamp(dot(N, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
      vec3 lit = col * (uSunCol * wrap + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.3 + uGlow * 0.7);
      lit += col * uBlastL * max(dot(N, uImpact) * 0.8 + 0.2, 0.0);
      // a rim of sky around the outline lifts the animal off the ground behind it
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      lit += (uSunCol * 0.07 * max(dot(-V, uSunDir), 0.0) + uHor * 0.05) * rim * (0.5 + N.y * 0.5);
    #ifdef SELF
      lit += vC * uSelf * vSelf;   // parts that shine by themselves
    #endif
      gl_FragColor = vec4(haze(lit, vP), 1.0);${W.END}
    }`;
  /* o, all optional: cards (leaflets per card: cut-out leaves), self (strength of the self-lit parts, u = 22), sheet (thin, two-sided) */
  function material(pivots, o) {
    o = o || {}; const defines = {}, u = Object.assign({}, W.U, { uPivot: { value: pivots } });
    if (o.cards) { defines.CARDS = ""; u.uLeaflets = { value: o.cards }; }
    if (o.self) { defines.SELF = ""; u.uSelf = { value: o.self }; }
    if (o.sheet || o.cards) defines.SHEET = "";
    return new T.ShaderMaterial({ uniforms: u, defines, extensions: { derivatives: !!o.cards }, vertexShader: VERT, fragmentShader: "precision highp float;\n" + W.COMMON + FRAG, vertexColors: true, side: T.DoubleSide });
  }

  /* plain shapes for a kind whose file is missing */
  function standIn(kind) {
    const M = W.M, box = (x, y, z, c) => [new T.BoxGeometry(x, y, z), c || [0.12, 0.09, 0.05]], part = (list) => list.map(([g, c, m, id]) => ({ g: W.join([[g, c, m]]), id }));
    const big = { alamosaurus: 1.8, trex: 1.0, triceratops: 0.8, edmontosaurus: 0.9, quetzalcoatlus: 0.6 }[kind] || 1;
    const fly = kind === "quetzalcoatlus", bits = fly ? [[...box(0.8, 0.6, 2), M(0, 0, 0), 0], [...box(4.6, 0.08, 1.2), M(-2.6, 0.1, -0.3), 7], [...box(4.6, 0.08, 1.2), M(2.6, 0.1, -0.3), 8], [...box(0.25, 0.25, 3.2), M(0, 0.3, -2.4), 5]] : [[...box(2, 2, 5), M(0, 3, 0), 0], [...box(0.6, 2.2, 0.6), M(-0.8, 1.1, -1.6), 1], [...box(0.6, 2.2, 0.6), M(0.8, 1.1, -1.6), 2], [...box(0.7, 2.2, 0.7), M(-0.8, 1.1, 1.6), 3], [...box(0.7, 2.2, 0.7), M(0.8, 1.1, 1.6), 4], [...box(0.7, 0.8, 3), M(0, 4, -3.6), 5], [...box(0.6, 0.6, 3.6), M(0, 3, 4), 6]];
    const P = [], N = [], C = [], uv = [];
    for (const { g, id } of part(bits)) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i++) { P.push(p[i] * big); N.push(g.attributes.normal.array[i]); C.push(g.attributes.color.array[i]); } for (let i = 0; i < p.length / 3; i++) uv.push(id, id ? 0.8 : 0); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); return g;
  }

  const FLOCK = [{ du: 11, dy: 2.5, dz: -17, size: 1.25, ph: 0 }, { du: -14, dy: 4.5, dz: -31, size: 1.15, ph: 2 }, { du: 19, dy: 8, dz: -55, size: 1.2, ph: 4 }];

  class Beasts {
    constructor(scene, low) {
      this.scene = scene; this.kinds = {}; this.low = low;
      this.m4 = new T.Matrix4(); this.p = new T.Vector3(); this.q = new T.Quaternion(); this.e = new T.Euler(0, 0, 0, "YXZ"); this.s = new T.Vector3();
      const birdGeo = new T.BufferGeometry(); birdGeo.setAttribute("position", new T.Float32BufferAttribute([0, 0, -0.6, 0, 0, 0.6, -1.2, 0, 0.5, 0, 0, -0.6, 1.2, 0, 0.5, 0, 0, 0.6], 3));
      birdGeo.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); birdGeo.setAttribute("color", new T.Float32BufferAttribute(new Array(18).fill(0.03), 3)); birdGeo.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 0, 0, 7, 1, 0, 0, 8, 1, 0, 0], 2));
      this.birds = this.mesh(birdGeo, material(pivots(null)), 18);
      /* dust kicked up by running feet: soft puffs that trail behind each animal */
      const n = this.dustN = low ? 60 : 110, dg = new T.InstancedBufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); dg.setIndex([0, 1, 2, 0, 2, 3]);
      this.dustA = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); dg.setAttribute("aPuff", this.dustA); dg.instanceCount = 0;
      this.dust = new T.Mesh(dg, new T.ShaderMaterial({ uniforms: W.U, transparent: true, depthWrite: false,
        vertexShader: "attribute vec4 aPuff; varying vec2 v; varying vec3 vW; void main(){ v = position.xy; vec4 mv = viewMatrix * vec4(aPuff.xyz, 1.0); mv.xy += position.xy * aPuff.w; vW = aPuff.xyz; gl_Position = projectionMatrix * mv; }",
        fragmentShader: "precision highp float;\n" + W.COMMON + "varying vec2 v; varying vec3 vW; void main(){ float n = texture2D(uNoise, v * 0.22 + vW.xz * 0.013).g; float a = smoothstep(1.0, 0.1, length(v) + (n - 0.5) * 0.9) * 0.5 * smoothstep(8.0, 28.0, distance(vW, cameraPosition)); if (a < 0.01) discard; vec3 c = vec3(0.34, 0.24, 0.13) * (uSunCol * 0.45 + uAmb * 1.4) * (0.8 + 0.4 * n); gl_FragColor = vec4(haze(c, vW), a);" + W.END + "}" }));
      this.dust.frustumCulled = false; this.dust.renderOrder = 25; scene.add(this.dust); this.pose = {};
    }
    puff(x, y, z, size) { const g = this.dust.geometry, i = g.instanceCount; if (i >= this.dustN) return; this.dustA.array.set([x, y, z, size], i * 4); g.instanceCount = i + 1; }
    mesh(geo, mat, cap) {
      const m = new T.InstancedMesh(geo, mat, cap); for (const [name, n] of [["aAnim", 4], ["aJaw", 1]]) geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(cap * n), n).setUsage(T.DynamicDrawUsage)); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; this.scene.add(m); return { m, cap };
    }
    async build() {
      const table = await rig(), names = ["alamosaurus", "trex", "triceratops", "edmontosaurus", "quetzalcoatlus"];
      await Promise.all(names.map(async (k) => {
        const [near, far] = await Promise.all([load(k), load(k + "_low")]), mat = material(pivots(table[k] && table[k].parts)), a = near || far || standIn(k);
        const hip = table[k] && table[k].parts && table[k].parts["3"];
        this.kinds[k] = { near: this.mesh(a, mat, this.low ? 3 : 4), far: this.mesh(far || a.clone(), mat, 30), leg: hip ? hip.pivot[1] : 2.5 };
      }));
      return this;
    }
    add(set, x, y, z, yaw, pitch, roll, size, ph, gait, turn, neck, jaw) {
      const i = set.m.count; if (i >= set.cap) return; set.m.count = i + 1;
      this.p.set(x, y, z); this.e.set(pitch, yaw, roll); this.q.setFromEuler(this.e); this.s.set(size, size, size); this.m4.compose(this.p, this.q, this.s); this.m4.toArray(set.m.instanceMatrix.array, i * 16);
      const a = set.m.geometry.attributes.aAnim.array; a[i * 4] = ph; a[i * 4 + 1] = gait; a[i * 4 + 2] = turn; a[i * 4 + 3] = neck; set.m.geometry.attributes.aJaw.array[i] = jaw || 0;
    }
    /* t story second, time wall seconds, ship: x, y, z, yaw */
    update(t, time, ship) {
      const HERD = R.HERD;   // who lives where is in route.js, where the flight lane is tested
      if (!this.sets) this.sets = [this.birds, ...Object.values(this.kinds).flatMap((k) => [k.near, k.far])];
      for (const k of this.sets) k.m.count = 0;
      this.dust.geometry.instanceCount = 0;
      if (t < 90) for (let i = 0; i < HERD.length; i++) {
        const a = HERD[i], K = this.kinds[a.kind]; if (!K) continue;
        const o = R.herdAt(a, t, this.pose), ahead = o.s - ship.s; if (ahead < -35 || ahead > 700) continue;
        const big = a.kind === "alamosaurus", running = o.running, x = R.midX(o.s) + o.u, z = -o.s, yaw = o.yaw;
        /* one stride covers this much ground: the legs turn by the distance travelled */
        const L = K.leg * a.size, omega = (v, g) => 6.283 * v / (4 * L * Math.sin(0.42 * g)), gait = running ? 1 : o.walk ? 0.7 : 0.05;
        const ph = a.ph + (o.walk ? omega(o.walk, 0.7) * o.before : t * 0.8) + (running ? omega(o.dash, 1) * o.went : 0);
        /* waders stand on the bed with the water round their legs */
        const y = Math.max(R.height(x, o.s), a.wade ? -1.6 : -0.6);
        const d = Math.hypot(x - ship.x, z - ship.z), close = clamp((150 - d) / 70, 0, 1);
        /* the head follows the ship when it is near; the long necks only a little */
        const to = Math.atan2(-(ship.x - x), -(ship.z - z)), lim = big ? 0.3 : a.hunter ? 1.1 : 0.9;
        const turn = running ? 0 : clamp(Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)), -lim, lim) * (a.drink ? 0.25 : 1) * clamp((190 - d) / 80, 0, 1);
        let neck = 0, jaw = 0.02;
        if (running) { jaw = 0.22; neck = big ? 0.1 : 0; }
        else if (a.hunter) { neck = 0.12 * close; jaw = 0.7 * clamp((110 - d) / 45, 0, 1) * (0.8 + 0.2 * Math.sin(t * 9)); }
        else if (a.drink) { neck = -0.72 + 0.34 * close * Math.max(0, Math.sin(t * 0.9 + a.ph)); jaw = 0.1 + 0.08 * Math.sin(time * 5 + a.ph); }
        else if (a.graze) { neck = big ? -0.28 + 0.2 * Math.sin(t * 0.5 + a.ph) : -0.4 + 0.3 * close; jaw = 0.07 + 0.07 * Math.sin(time * 5 + a.ph); }
        else neck = big ? 0.05 : 0;
        const set = d < 115 && K.near.m.count < K.near.cap ? K.near : K.far;
        this.add(set, x, y - 0.05, z, yaw, 0, 0, a.size, ph, gait, turn, neck, jaw);
        if (running && o.went > 0.3 && ahead < 320) for (let j = 0; j < 3; j++) { const age = (time * 1.1 + j / 3 + a.ph) % 1; this.puff(x + Math.sin(yaw) * (2 + 11 * age) + (j - 1) * 1.2, Math.max(y, 0) + 0.8 + 3.5 * age, z + Math.cos(yaw) * (2 + 11 * age), (1.4 + 4.2 * age) * a.size * (1 - 0.5 * age * age)); }
      }
      if (this.dust.geometry.instanceCount) this.dustA.needsUpdate = true;
      /* Quetzalcoatlus alongside in the first scene, then they bank away */
      const Q = this.kinds.quetzalcoatlus;
      if (Q && t > 4 && t < 44) for (const f of FLOCK) {
        const come = clamp((t - 4 - f.ph * 0.3) / 5, 0, 1), go = clamp((t - 38 - f.ph * 0.3) / 5, 0, 1), side = Math.sign(f.du), k = come * come * (3 - 2 * come);
        const du = f.du + side * ((1 - k) * 80 + go * go * 120) + 2.5 * Math.sin(time * 0.5 + f.ph), dy = f.dy + (1 - k) * 18 + go * 30 + 1.4 * Math.sin(time * 0.8 + f.ph * 2), dz = f.dz - (1 - k) * 90 - 4 * Math.sin(time * 0.33 + f.ph);
        const c = Math.cos(ship.yaw), s = Math.sin(ship.yaw), x = ship.x + du * c + dz * s, z = ship.z - du * s + dz * c;
        const flap = Math.sin(time * 0.45 + f.ph) > 0.35 || k < 0.9 || go > 0 ? 1 : 0.12;
        this.add(Q.near, x, Math.max(ship.y + dy, R.surface(x, -z) + 8), z, ship.yaw - side * go * 0.7, 0.02 + go * 0.15, side * go * 0.7 + 0.06 * Math.sin(time * 0.6 + f.ph), f.size * 1.05, f.ph + time * 2.6, flap, -side * 0.35 * Math.sin(time * 0.27 + f.ph) - side * 0.2, 0);
      }
      /* at the end, birds: the dinosaurs that lived */
      const B = this.birds;
      if (t > 171) for (let i = 0; i < B.cap; i++) {
        const h = R.hash(i, 91), h2 = R.hash(i, 17), in_ = clamp((t - 171) / 6, 0, 1), du = (i % 2 ? 1 : -1) * (7 + 30 * h) + (1 - in_) * 60, dz = -30 - 90 * h2, c = Math.cos(ship.yaw), s = Math.sin(ship.yaw);
        this.add(B, ship.x + du * c + dz * s, ship.y - 5 + 14 * R.hash(i, 5) + Math.sin(time * 1.3 + i), ship.z - du * s + dz * c, ship.yaw, 0, 0.3 * Math.sin(time * 1.1 + i * 3), 0.45 + 0.4 * h, i * 1.7 + time * (9 + 3 * h2), 1.6, 0, 0);
      }
      for (const k of this.sets) { k.m.visible = k.m.count > 0; if (k.m.visible) { k.m.instanceMatrix.needsUpdate = true; k.m.geometry.attributes.aAnim.needsUpdate = true; } }
    }
  }
  function pivots(parts) { const out = []; for (let i = 0; i < 10; i++) { const p = parts && parts[i] && parts[i].pivot; out.push(new T.Vector3(p ? p[0] : 0, p ? p[1] : 2, p ? p[2] : 0)); } return out; }

  window.JourneyBeasts = { Beasts, load, rig, parse, material, pivots };
})();
