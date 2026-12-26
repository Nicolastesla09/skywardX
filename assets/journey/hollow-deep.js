/* SKY-180 chapter 2 under the ground: the twisting way down, the chamber of crystals, the world inside, the way out
   and the ice of today. The inner world is a story (badge "myth"); its creatures are our own. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRouteHollow, W = window.JourneyWorld, U = W.U, K = window.JourneyHollow;
  const { H, shader, propMaterial, load, Pool, matrix, stone, spar, sheets, puffs, gridIndex } = K;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = R.smooth, hash = R.hash, noise = R.noise, TAU = Math.PI * 2;
  const END = W.END, RB = 520, GY = R.DEEP_Y - 150, AXIS = GY + RB;
  const flat = { uBend: { value: new T.Vector4(0, 0, 1, 0) } };   // for things already placed in the bent world

  function colourise(g, colour, seed, spread) {
    const n = g.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = 1 - spread / 2 + spread * hash(i, seed); c[i * 3] = colour[0] * k; c[i * 3 + 1] = colour[1] * k; c[i * 3 + 2] = colour[2] * k; }
    g.setAttribute("color", new T.BufferAttribute(c, 3)); g.setAttribute("card", new T.BufferAttribute(new Float32Array(n * 2).fill(-1), 2)); return g;
  }
  function geometry(P, C, idx) {
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); if (C) g.setAttribute("color", new T.Float32BufferAttribute(C, 3));
    g.setAttribute("card", new T.BufferAttribute(new Float32Array(P.length / 3 * 2).fill(-1), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const RING = 60;
  /* a point of the cave's cross section: k 0..1 once round, starting at the right hand edge, floor first. Built from
     the same two heights the ship is flown against (route cave()) */
  function ringAt(s, k, grow) {
    const a = -k * TAU, c = Math.cos(a), side = c < 0 ? -1 : 1, up = Math.sin(a) > 0.001, edge = Math.abs(Math.sin(a)) <= 0.001;
    const w = R.tubeW(s, side), u = side * Math.pow(Math.abs(c), 0.7) * w, m = R.midY(s);
    const y = R.cave(edge ? side * w : u, s, up);
    return [R.midX(s) + u * grow, m + (y - m) * grow, -s];
  }
  function tubeChunk(s0, s1) {
    const rows = Math.max(1, Math.ceil((s1 - s0) / 2.6)), P = [], C = [], idx = [];
    for (let j = 0; j <= rows; j++) {
      const s = lerp(s0, s1, j / rows), inside = clamp(s, s0 + 0.01, s1 - 0.01);
      for (let i = 0; i <= RING; i++) {
        const q = i % RING, k = q / RING;
        /* folds and ribs: only ever outwards from the rock the ship can hit */
        const grow = 1 + 0.2 * Math.max(0, noise(s / 8, q * 0.33) - 0.4) + 0.13 * Math.max(0, noise(s / 2.7, q * 0.9) - 0.35) + 0.05 * noise(s / 1.9 + 9, q * 2.1);
        const p = ringAt(inside, k, grow);
        p[2] = -s + (noise(s / 5, q * 0.7 + 4) - 0.5) * 2; P.push(...p);
        const bed = noise((p[1] + p[2] * 0.12) / 3.4 + noise(s / 40, q * 0.1) * 2, 3.3), big = noise(s / 37 + 9, q * 0.11), dk = 0.55 + 0.9 * noise(s / 17 + 9, q * 0.33);
        const hue = big > 0.62 ? [0.20, 0.085, 0.055] : big < 0.38 ? [0.075, 0.09, 0.12] : [0.15, 0.12, 0.10];
        C.push(hue[0] * (0.45 + 1.1 * bed) * dk, hue[1] * (0.45 + 1.1 * bed) * dk, hue[2] * (0.45 + 1.1 * bed) * dk);
      }
    }
    const n = RING + 1; for (let j = 0; j < rows; j++) for (let i = 0; i < RING; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
    return geometry(P, C, idx);
  }
  /* rock round a mouth of the tube: a ragged ring from the opening outwards */
  function collar(s, out, depth, seed, mossy) {
    const P = [], C = [], idx = [], steps = 6, n = RING + 1;
    for (let j = 0; j <= steps; j++) for (let i = 0; i <= RING; i++) {
      const q = j / steps, p = ringAt(s, i / RING, 1), m = R.midY(s), x0 = R.midX(s), a = (i % RING) / RING * TAU;
      const k = noise(i % RING * 0.6 + seed, j * 1.7), x = lerp(p[0], x0 + Math.cos(a) * out, q * q), y = lerp(p[1], m - Math.sin(a) * out, q * q);
      P.push(x, y, p[2] + (j ? (k - 0.5) * depth : 0));
      const green = mossy && noise(i % RING * 0.9, j * 2.3 + 4) > 0.66;
      if (green) C.push(0.03 + 0.05 * k, 0.10 + 0.08 * k, 0.02); else C.push(0.09 + 0.1 * k, 0.065 + 0.07 * k, 0.05 + 0.05 * k);
    }
    for (let j = 0; j < steps; j++) for (let i = 0; i < RING; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
    return geometry(P, C, idx);
  }

  const CAVE_V = `
    attribute vec3 color; varying vec3 vP, vN, vC;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(bendDir(normal, w.xyz)); vC = color; w.xyz = bendWorld(w.xyz); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const CAVE_F = () => `
    varying vec3 vP, vN, vC; uniform vec3 uRimCol;
    ${K.ROCK}
    void main(){
      vec3 V = normalize(cameraPosition - vP);
      vec3 G = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(G, V) < 0.0) G = -G;
      vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
      N = normalize(mix(N, G, 0.6));
      vec3 R0 = N;
      vec2 big = rockAt(vP, R0, N, 31.0, 1.5), fine = rockAt(vP, R0, N, 7.7, 1.15);
      vec3 col = vC * (0.5 + 1.0 * big.y) * (0.6 + 0.8 * fine.y) * (0.24 + 0.76 * big.x) * (0.45 + 0.55 * fine.x);
      float wet = smoothstep(0.56, 0.72, texture2D(uNoise, vec2(vP.z * 0.027, vP.y * 0.006)).r);
      col *= 1.0 - 0.5 * wet;
      vec3 light = uSunCol * clamp(dot(N, uSunDir) * 0.7 + 0.3, 0.0, 1.0) + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.25 + points(vP, N);
      vec3 lit = col * light;
      lit += wet * points(vP, reflect(-V, N)) * 0.08 * big.x;
      lit += uRimCol * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.16 * big.x * exp(-distance(vP, cameraPosition) * 0.006);
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;
  /* selenite: the light seems to move about inside it */
  const CRYSTAL_V = `
    attribute vec3 color; varying vec3 vP, vC; varying vec2 v;
    void main(){ v = uv; vC = color; vec4 w = modelMatrix * vec4(position, 1.0); w.xyz = bendWorld(w.xyz); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const CRYSTAL_F = `
    varying vec3 vP, vC; varying vec2 v;
    void main(){
      vec3 V = normalize(cameraPosition - vP);
      vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(N, V) < 0.0) N = -N;
      float nv = max(dot(N, V), 0.0);
      // veils and growth bands inside, which shift as one passes
      float veil = texture2D(uNoise, vec2(v.x * 0.009 + nv * 0.35, v.y * 0.9 + nv * 0.25)).g;
      float cloud = texture2D(uNoise, vec2(v.x * 0.037 - nv * 0.2, v.y * 2.3 + 0.4)).r;
      float band = texture2D(uNoise, vec2(v.x * 0.11 + nv * 0.6, v.y * 0.23)).b;
      float crack = smoothstep(0.045, 0.0, abs(texture2D(uNoise, vec2(v.x * 0.05 - nv * 0.5, v.y * 1.9)).b - 0.52));
      float side = dot(N, normalize(vec3(0.45, 0.75, 0.3)));
      vec3 deep = vC * vec3(0.20, 0.30, 0.42);
      vec3 milk = vC * mix(vec3(0.62, 0.76, 0.92), vec3(1.05, 0.98, 0.90), veil);
      vec3 col = mix(deep, milk, clamp(smoothstep(0.38, 0.72, veil) * 0.6 + smoothstep(0.45, 0.75, cloud) * 0.5 + (band - 0.5) * 0.7, 0.0, 1.0));
      col *= 0.34 + 0.75 * clamp(side * 0.6 + 0.45, 0.0, 1.0);
      col += vC * pow(1.0 - nv, 3.0) * 0.85 + vec3(0.6, 0.7, 0.8) * crack * veil;
      col += vec3(1.0) * pow(max(dot(reflect(-V, N), normalize(vec3(-0.3, 0.6, -0.7))), 0.0), 30.0) * 0.9;
      col += vC * pow(max(sin(v.x * 0.13 - uTime * 1.3 + v.y * 9.0 + veil * 5.0), 0.0), 40.0) * 1.1;   // a glint running along
      col += points(vP, N) * 0.14 + points(vP, reflect(-V, N)) * 0.12;
      gl_FragColor = vec4(haze(col, vP), 1.0);${END}
    }`;
  /* lava: plates of crust carried along, bright where they part. st: metres across, metres along the flow */
  const LAVA_V = `
    attribute vec2 st; attribute float aEdge; varying vec3 vP; varying vec2 v; varying float vE;
    void main(){ v = st; vE = aEdge; vec4 w = modelMatrix * vec4(position, 1.0); w.xyz = bendWorld(w.xyz); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const LAVA_F = `
    uniform float uSpeed; varying vec3 vP; varying vec2 v; varying float vE;
    void main(){
      vec2 q = vec2(v.x * 0.045, (v.y - uTime * uSpeed) * (uSpeed > 9.0 ? 0.014 : 0.03));
      vec2 warp = texture2D(uNoise, q * 1.7).rg - 0.5;
      float n = texture2D(uNoise, q + warp * 0.16).g, m = texture2D(uNoise, q * 2.7 + 0.31 + warp * 0.3).g, f = texture2D(uNoise, q * 9.0).b;
      float crack = max(1.0 - smoothstep(0.0, 0.055, abs(n - 0.5)), (1.0 - smoothstep(0.0, 0.04, abs(m - 0.5))) * 0.7);
      float open = smoothstep(0.55, 0.72, texture2D(uNoise, q * 0.8 + 0.7).r + (uSpeed > 9.0 ? 0.12 : 0.0));
      float heat = clamp(max(crack, open * (0.6 + 0.7 * m)), 0.0, 1.0) * (1.0 - 0.6 * smoothstep(0.6, 1.0, vE));
      vec3 crust = vec3(0.030, 0.017, 0.015) * (0.4 + 2.2 * f * m) + vec3(0.30, 0.028, 0.0) * smoothstep(0.17, 0.0, abs(n - 0.5));
      vec3 hot = mix(vec3(1.3, 0.10, 0.004), vec3(6.0, 2.3, 0.22), smoothstep(0.55, 1.0, heat) * (0.55 + 0.7 * f));
      vec3 col = mix(crust, hot, smoothstep(0.08, 0.55, heat));
      gl_FragColor = vec4(mix(haze(col, vP), col, 0.7), 1.0);${END}
    }`;
  const lavaMaterial = (speed) => shader(LAVA_V, LAVA_F, { side: T.DoubleSide }, { uSpeed: { value: speed } });
  /* a ribbon from a list of rows of points; st in metres */
  function ribbon(rows, mat) {
    const P = [], st = [], edge = [], idx = [], n = rows[0].length;
    let along = 0;
    rows.forEach((row, j) => {
      if (j) along += Math.hypot(row[n >> 1][0] - rows[j - 1][n >> 1][0], row[n >> 1][1] - rows[j - 1][n >> 1][1], row[n >> 1][2] - rows[j - 1][n >> 1][2]);
      let across = 0; row.forEach((p, i) => { if (i) across += Math.hypot(p[0] - row[i - 1][0], p[1] - row[i - 1][1], p[2] - row[i - 1][2]); P.push(...p); st.push(across, along); edge.push(Math.abs(i / (n - 1) * 2 - 1)); });
    });
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("st", new T.Float32BufferAttribute(st, 2)); g.setAttribute("aEdge", new T.Float32BufferAttribute(edge, 1)); g.setIndex(idx);
    const m = new T.Mesh(g, mat); m.frustumCulled = false; return m;
  }

  /* ---------------- the ground of the inner world, and the ice ---------------- */
  const GROUND_V = `
    attribute vec2 st; varying vec3 vP, vF, vN; varying vec2 vSt;
    void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(bendDir(normal, w.xyz)); vF = w.xyz; vSt = st; w.xyz = bendWorld(w.xyz); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const INNER_F = `
    varying vec3 vP, vF, vN; varying vec2 vSt;
    void main(){
      vec2 q = vec2(vSt.x, vSt.y);
      float big = texture2D(uNoise, q * 0.00093).r, mid = texture2D(uNoise, q * 0.0041).g, fine = texture2D(uNoise, q * 0.019).g, grain = texture2D(uNoise, q * 0.083).b;
      vec3 col = mix(vec3(0.010, 0.048, 0.022), vec3(0.055, 0.14, 0.022), smoothstep(0.3, 0.7, mid)) * (0.45 + 1.2 * fine) * (1.0 - 0.3 * grain);
      col = mix(col, vec3(0.19, 0.17, 0.040), smoothstep(0.62, 0.72, big) * 0.7);                       // open meadows
      col = mix(col, vec3(0.012, 0.085, 0.072), smoothstep(0.60, 0.70, texture2D(uNoise, q * 0.0022 + 0.4).r) * 0.8);   // blue woods
      // rivers wind over the whole shell
      float bend = texture2D(uNoise, q * 0.00065 + 0.17).r;
      float rv = abs(fract(vSt.x / 620.0 + bend * 2.6) - 0.5), river = smoothstep(0.035, 0.018, rv);
      col = mix(col, vec3(0.16, 0.15, 0.085), smoothstep(0.065, 0.035, rv) * (1.0 - river));
      vec3 N = normalize(vN);
      float wrap = clamp(dot(N, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
      vec3 lit = col * (uSunCol * wrap + uAmb * 1.3);
      vec3 V = normalize(cameraPosition - vP);
      vec3 water = mix(vec3(0.015, 0.10, 0.11), uHor * 0.42, pow(1.0 - max(dot(V, N), 0.0), 3.0)) + uSunCol * pow(max(dot(reflect(-V, N), uSunDir), 0.0), 90.0) * 0.6;
      lit = mix(lit, water, river);
      // lights of the glowing plants under the trees
      lit += vec3(0.05, 0.75, 0.65) * smoothstep(0.80, 0.90, texture2D(uNoise, q * 0.011 + 0.63).g) * smoothstep(0.55, 0.75, grain);
      // air in layers: thick low down, and thicker with distance
      float d = distance(vP, cameraPosition), h = vF.y - ${GY.toFixed(1)};
      float low = (1.0 - exp(-d * 0.0022)) * smoothstep(48.0, 6.0, h + (texture2D(uNoise, q * 0.002 + uTime * 0.003).r - 0.5) * 60.0);
      lit = mix(lit, vec3(0.34, 0.62, 0.55) * (uSunCol * 0.2 + uAmb), low * 0.85);
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;
  /* the ice sheet of today: smooth wind-packed snow, ridges drawn out along the wind, blue only down in the cracks */
  const ICE_F = `
    varying vec3 vP, vF, vN; varying vec2 vSt;
    float drift(vec2 q){ return texture2D(uNoise, vec2(q.x * 0.022 + q.y * 0.004, q.y * 0.0042)).r * 1.0 + texture2D(uNoise, vec2(q.x * 0.075 + q.y * 0.014, q.y * 0.013)).r * 0.34; }
    void main(){
      vec3 V = normalize(cameraPosition - vP);
      vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
      float far = smoothstep(700.0, 120.0, distance(vP, cameraPosition));
      float h = drift(vSt), dx = drift(vSt + vec2(1.4, 0.0)) - h, dz = drift(vSt + vec2(0.0, 3.0)) - h;
      float flatness = smoothstep(0.4, 0.8, abs(N.y));
      N = normalize(N + vec3(-dx * 3.4, 0.0, dz * 1.1) * (0.4 + 0.6 * far) * flatness);
      float n = texture2D(uNoise, vSt * 0.0031).g, grain = texture2D(uNoise, vSt * 0.13).b;
      vec3 col = vec3(0.78, 0.81, 0.86) * (0.93 + 0.11 * n + 0.05 * (grain - 0.5) * far);
      // a few long crevasses
      vec2 w = texture2D(uNoise, vSt * 0.006).rg - 0.5;
      float line = abs(texture2D(uNoise, vec2(vSt.x * 0.0022, vSt.y * 0.0085) + w * 0.09).b - 0.5);
      float crack = (1.0 - smoothstep(0.004, 0.02, line)) * smoothstep(0.56, 0.68, texture2D(uNoise, vSt * 0.0016 + 0.3).r);
      col = mix(col, vec3(0.04, 0.19, 0.36), crack);
      // the walls of the opening: snow laid down year on year, going blue with depth
      float deep = smoothstep(${(R.ICE - 2).toFixed(1)}, ${(R.ICE - 75).toFixed(1)}, vF.y);
      float layer = texture2D(uNoise, vec2(vSt.y * 0.0012, vF.y * 0.045)).g;
      vec3 wall = mix(vec3(0.62, 0.72, 0.84), vec3(0.05, 0.20, 0.38), smoothstep(0.1, 0.9, deep)) * (0.75 + 0.5 * layer);
      col = mix(col, wall, max(1.0 - flatness, smoothstep(0.02, 0.2, deep)));
      float wrap = clamp(dot(N, uSunDir) * 0.75 + 0.25, 0.0, 1.0);
      vec3 lit = col * (uSunCol * wrap * 0.60 + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.05);
      lit += uSunCol * pow(max(dot(reflect(-V, N), uSunDir), 0.0), 26.0) * 0.16;
      gl_FragColor = vec4(haze(lit, vP), 1.0);${END}
    }`;
  /* a grid that moves with the ship: heights from the route */
  class Ground {
    constructor(parent, mat, cols, ds, height) {
      this.cols = cols; this.ds = ds; this.height = height; this.at = -1e9;
      const n = cols.length * ds.length, g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("st", new T.BufferAttribute(new Float32Array(n * 2), 2));
      g.setIndex(gridIndex(cols.length, ds.length - 1));
      this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; parent.add(this.mesh);
    }
    update(s, step) {
      const at = Math.floor(s / step) * step; if (at === this.at) return; this.at = at;
      const g = this.mesh.geometry, p = g.attributes.position.array, st = g.attributes.st.array, x0 = R.midX(at);
      let k = 0;
      for (const d of this.ds) for (const u of this.cols) { const ss = at + d; p[k * 3] = x0 + u; p[k * 3 + 1] = this.height(u, ss); p[k * 3 + 2] = -ss; st[k * 2] = u; st[k * 2 + 1] = ss; k++; }
      g.computeVertexNormals();
      const n = g.attributes.normal.array; if (n[(this.cols.length * 3 + (this.cols.length >> 1)) * 3 + 1] < 0) for (let i = 0; i < n.length; i++) n[i] = -n[i];
      g.attributes.position.needsUpdate = g.attributes.st.needsUpdate = g.attributes.normal.needsUpdate = true;
    }
  }
  const spaced = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  class Deep {
    constructor(world) {
      this.world = world; this.scene = world.scene; this.q = world.q;
      const group = () => { const g = new T.Group(); g.visible = false; this.scene.add(g); return g; };
      this.down = group(); this.inside = group(); this.out = group(); this.top = group();
    }
    async build(rig) {
      const names = ["spike1", "spike2", "spike3", "blade1", "blade2", "fang1", "fang2", "crystal1", "crystal2", "walker", "glider", "glow1_low", "glow2_low", "capplant_low", "podocarp_low", "tree_fern_low", "spike1_low", "spike2_low", "spike3_low", "blade1_low", "blade2_low", "fang1_low", "fang2_low"];
      const M = {}; await Promise.all(names.map(async (n) => { M[n] = await load(n); }));
      const lo = this.q.low;
      await Promise.all(["walker", "glider"].map(async (n) => { M[n + "_far"] = await load(n + "_low"); }));
      if (lo) for (const n of ["walker", "glider"]) M[n] = M[n + "_far"];
      const rock = propMaterial({ rough: 0.9 }), teeth = propMaterial({ rough: 1.1, rim: 1 }), cave = shader(CAVE_V, CAVE_F(), { side: T.DoubleSide, extensions: { derivatives: true } });
      this.rock = rock;
      this.tubes(cave); this.blocks(cave); this.teeth(M, teeth); this.chamber(M); this.lava(); this.halos();
      this.land(M, rig);
      this.way(rock);
      this.icefield();
    }
    tubes(mat) {
      this.pieces = [];
      const run = (group, from, to) => { for (let s = from; s < to - 1; s += 100) { const s1 = Math.min(to, s + 100), m = new T.Mesh(tubeChunk(s, s1), mat); group.add(m); this.pieces.push({ m, s0: s, s1 }); } };
      run(this.down, R.S_TUBE, R.S_HOLLOW); run(this.out, R.S_CLIMB, R.S_OUT);
      const mouth = collar(R.S_TUBE + 0.5, 300, 40, 3, true), mp = mouth.attributes.position;
      for (let i = 0; i < mp.count; i++) if (mp.getY(i) > -3) mp.setY(i, -3);
      mouth.computeVertexNormals(); this.down.add(new T.Mesh(mouth, mat));
      this.lip = new T.Mesh(collar(R.S_HOLLOW - 0.5, 68, 24, 11), mat); this.down.add(this.lip);
    }
    /* the spikes, fangs and blades are the route's own obstacles; the pools are filled with those near the ship */
    teeth(M, mat) {
      this.fixed = []; this.toothed = -1e9;
      this.jawGroup = new T.Group(); this.jawGroup.visible = false; this.scene.add(this.jawGroup);
      this.jaws = {};
      for (const k of Object.keys(R.TOOTH)) { this.jaws[k] = new Pool(this.jawGroup, this.q.low ? M[k + "_low"] : M[k], mat, this.q.low ? 40 : 46); this.jaws[k + "_far"] = new Pool(this.jawGroup, M[k + "_low"], mat, 60); }
      const q = new T.Quaternion(), spin = new T.Quaternion(), d = new T.Vector3(), up = new T.Vector3(0, 1, 0), down = new T.Vector3(0, -1, 0), at = new T.Vector3(), sc = new T.Vector3(), m = new T.Matrix4();
      this.teethList = R.OBSTACLES.filter((o) => o.tooth).sort((a, b) => a.s - b.s).map((o, i) => {
        const a = o.base, b = o.tip, x = R.midX(a[2]) + a[0]; d.set(R.midX(b[2]) + b[0] - x, b[1] - a[1], a[2] - b[2]);
        const len = d.length(), hangs = o.kind.startsWith("fang"); d.normalize();
        q.setFromUnitVectors(hangs ? down : up, d); spin.setFromAxisAngle(up, hash(i, 141) * (o.kind.startsWith("blade") ? 0.5 : 6)); q.multiply(spin);
        m.compose(at.set(x, a[1], -a[2]), q, sc.set(o.kw, len / R.TOOTH[o.kind][0], o.kw));
        return { s: a[2], kind: o.kind, m: m.toArray() };
      });
    }
    bite(s) {
      this.toothed = s;
      const P = this.jaws; for (const k in P) P[k].reset();
      for (const t of this.teethList) if (t.s > s - 30 && t.s < s + (this.q.low ? 250 : 350)) { const p = P[t.s < s + 130 ? t.kind : t.kind + "_far"]; if (p.mesh.count < p.cap) { p.mesh.instanceMatrix.array.set(t.m, p.mesh.count * 16); p.mesh.count++; p.mesh.visible = true; } }
      for (const k in P) P[k].done();
    }
    /* broken blocks heaped along the sides and jammed under the roof */
    blocks(mat) {
      for (const [group, from, to] of [[this.down, R.S_TUBE + 30, R.S_HOLLOW - 20], [this.out, R.S_CLIMB + 20, R.S_OUT - 40]]) {
        const geo = stone(1, 0.55, 23, [0.13, 0.105, 0.09]), pool = new Pool(group, geo.toNonIndexed ? (geo.index ? geo.toNonIndexed() : geo) : geo, mat, 700);
        pool.mesh.geometry.computeVertexNormals();
        for (let s = from, i = 0; s < to; s += 4.5, i++) {
          const side = hash(i, 151) < 0.5 ? -1 : 1, up = hash(i, 152) < 0.3, u = side * R.tubeW(s, side) * (0.8 + 0.18 * hash(i, 153)), r = 1.2 + 4.5 * Math.pow(hash(i, 154), 2.5);
          pool.add(R.midX(s) + u, R.cave(u, s, up) + (up ? 0.3 : -0.3) * r, -s, hash(i, 155) * 6, r, r * (0.5 + 0.5 * hash(i, 156)), r * 0.8, hash(i, 157) - 0.5, hash(i, 158) - 0.5);
        }
        pool.done();
      }
    }
    /* the hall of crystals: beams from wall to wall, the very ones of the route */
    chamber(M) {
      const P = [], C = [], uv = [], glows = [];
      const A = new T.Vector3(), B = new T.Vector3(), d = new T.Vector3(), e = new T.Vector3(), f = new T.Vector3(), SIDES = 6;
      const beams = R.OBSTACLES.filter((o) => o.kind === "crystal");
      beams.forEach((o, n) => {
        A.set(R.midX(o.a[2]) + o.a[0], o.a[1], -o.a[2]); B.set(R.midX(o.b[2]) + o.b[0], o.b[1], -o.b[2]); d.subVectors(B, A); const len = d.length(); d.normalize();
        A.addScaledVector(d, -4); B.addScaledVector(d, 4);
        e.set(0, 1, 0).cross(d); if (e.lengthSq() < 0.01) e.set(1, 0, 0); e.normalize(); f.crossVectors(d, e);
        const col = o.violet ? [0.55, 0.24, 0.90] : n % 4 === 0 ? [0.62, 0.80, 0.95] : [0.90, 0.92, 0.90];
        const ring = (q, k, r) => { const a = k / SIDES * TAU + n, rr = o.r * r * (0.85 + 0.35 * hash(n * 7 + (k % SIDES), 161)); return [A.x + (B.x - A.x) * q + (e.x * Math.cos(a) + f.x * Math.sin(a)) * rr, A.y + (B.y - A.y) * q + (e.y * Math.cos(a) + f.y * Math.sin(a)) * rr, A.z + (B.z - A.z) * q + (e.z * Math.cos(a) + f.z * Math.sin(a)) * rr]; };
        const rows = [[0, 0.55], [0.05, 1.12], [0.93, 1.08], [1, 0.3]];
        for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < SIDES; k++) {
          const q = [[j, k], [j + 1, k], [j, k + 1], [j, k + 1], [j + 1, k], [j + 1, k + 1]];
          for (const [jj, kk] of q) { P.push(...ring(rows[jj][0], kk, rows[jj][1])); C.push(...col); uv.push(rows[jj][0] * len + n * 13, kk / SIDES); }
        }
        /* shorter crystals grown out of the big one, pointed */
        for (let j = 0; j < 4; j++) {
          const h = (m) => hash(n * 11 + j, 180 + m), q = 0.08 + 0.84 * h(0), an = h(1) * TAU, ln = o.r * (1.6 + 3 * h(2)), rr = o.r * (0.38 + 0.32 * h(3));
          const side = [e.x * Math.cos(an) + f.x * Math.sin(an), e.y * Math.cos(an) + f.y * Math.sin(an), e.z * Math.cos(an) + f.z * Math.sin(an)], lean = h(4) - 0.5;
          const foot = [A.x + (B.x - A.x) * q, A.y + (B.y - A.y) * q, A.z + (B.z - A.z) * q], tip = foot.map((c, i) => c + (side[i] + d.getComponent(i) * lean) * (ln + o.r));
          const t1 = [d.x * rr, d.y * rr, d.z * rr], t2 = [(side[1] * d.z - side[2] * d.y) * rr, (side[2] * d.x - side[0] * d.z) * rr, (side[0] * d.y - side[1] * d.x) * rr];
          const ring = [t1, t2, t1.map((c) => -c), t2.map((c) => -c)].map((w) => foot.map((c, i) => c + w[i]));
          for (let k = 0; k < 4; k++) { P.push(...ring[k], ...ring[(k + 1) % 4], ...tip); C.push(...col, ...col, ...col); uv.push(n * 13 + j * 5, k / 4, n * 13 + j * 5, (k + 1) / 4, n * 13 + j * 5 + ln, k / 4); }
          /* kept out of the lane: the tip pulled back if it would reach in */
          const at = P.length - 4 * 9; if (Math.abs(tip[0] - R.midX(-tip[2])) < 13 && Math.abs(tip[1] - R.midY(-tip[2])) < 11) { P.length = at; C.length = at; uv.length = at / 3 * 2; }
        }
        if (n % 5 === 0) glows.push({ s: o.s, p: [(A.x + B.x) / 2, (A.y + B.y) / 2 + 6, (A.z + B.z) / 2], c: o.violet ? [0.8, 0.3, 1.4] : [0.8, 0.95, 1.1], r: 70 });
      });
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      const m = new T.Mesh(g, shader(CRYSTAL_V, CRYSTAL_F, { side: T.DoubleSide, extensions: { derivatives: true } })); m.frustumCulled = false; this.down.add(m);
      /* small clusters where beams meet the rock */
      const mats = { crystal1: propMaterial({ self: 0.3, rough: 0.2 }), crystal2: propMaterial({ self: 0.45, rough: 0.2 }) };
      for (const [kind, every, cap] of [["crystal1", 3, 30], ["crystal2", 11, 10]]) {
        const pool = new Pool(this.down, M[kind], mats[kind], cap);
        beams.forEach((o, i) => { if (i % every) return; const end = i % 2 ? o.a : o.b, side = end[0] < 0 ? -1 : 1, s = end[2], u = side * Math.min(Math.abs(end[0]), R.tubeW(s, side) * 0.9), low = end[1] < R.midY(s); pool.add(R.midX(s) + u, R.cave(u, s, !low), -s, i, 0.5 + 0.5 * hash(i, 162), undefined, undefined, low ? 0 : Math.PI, side * (low ? 0.5 : -0.5)); });
        pool.done();
      }
      this.glows = glows;
    }
    lava() {
      const river = lavaMaterial(5), fall = lavaMaterial(15), glows = [];
      this.falls = [];
      for (const [from, to, side] of [[120.5, 129, 1], [128.5, 135.5, -1]]) {
        const rows = [];
        for (let s = R.sOfT(from); s <= R.sOfT(to); s += 4) {
          const row = [], w = R.tubeW(s, side), in0 = 0.36 + 0.2 * noise(s / 23, side + 2);
          for (let i = 0; i <= 8; i++) { const u = side * w * lerp(in0, 0.97, i / 8); row.push([R.midX(s) + u, R.cave(u, s, false) + 1.1, -s]); }
          rows.push(row);
        }
        this.down.add(ribbon(rows, river));
        for (let s = R.sOfT(from) + 20; s < R.sOfT(to); s += 75) glows.push({ s, p: [R.midX(s) + side * R.tubeW(s, side) * 0.6, R.cave(side * R.tubeW(s, side) * 0.6, s, false) + 6, -s], c: [3.0, 0.7, 0.05], r: 75 });
      }
      for (const [t, side, width] of [[122.3, 1, 15], [126.4, 1, 24], [131, -1, 20]]) {
        const s = R.sOfT(t), rows = [], w = R.tubeW(s, side), u0 = side * w * 0.86, top = R.cave(u0, s, true) + 3, low = R.cave(u0, s, false);
        for (let j = 0; j <= 22; j++) {
          const k = j / 22, row = [];
          for (let i = 0; i <= 10; i++) {
            const a = i / 10 - 0.5, ss = s + a * width * (0.55 + 0.45 * k + 0.25 * noise(k * 5, i)), bulge = Math.cos(a * Math.PI) * 3.2 + (noise(i * 0.9 + t, k * 7) - 0.5) * 3 + k * k * 5;
            const u = u0 - side * bulge, y = lerp(top, Math.max(low, R.cave(u, ss, false)) + 0.8, k);
            row.push([R.midX(ss) + u, y, -ss]);
          }
          rows.push(row);
        }
        this.down.add(ribbon(rows, fall));
        this.falls.push({ s, x: R.midX(s) + u0 - side * 7, z: -s, top, low: low + 1, side, width });
        glows.push({ s, p: [R.midX(s) + u0 - side * 9, (top + low) / 2, -s], c: [3.4, 0.85, 0.06], r: 95 });
      }
      this.glows.push(...glows);
      this.drops = puffs(70, true); const u = this.drops.material.uniforms; u.uBend = flat.uBend; u.uDrift.value = 0; u.uTall.value = 1.4; this.down.add(this.drops);
    }
    splash(s, time) {
      const p = this.drops; p.clear();
      for (let i = 0; i < 70; i++) {
        const f = this.falls[i % this.falls.length]; if (Math.abs(f.s - s - 100) > 350) continue;
        const k = (time * (0.45 + 0.3 * hash(i, 171)) + hash(i, 172)) % 1, spark = i % 3 === 0;
        const x = f.x - f.side * (spark ? k * 6 : 5 * hash(i, 173) - 1), z = f.z + (hash(i, 174) - 0.5) * f.width * 1.2;
        const y = spark ? f.low + Math.sin(k * Math.PI) * (4 + 7 * hash(i, 175)) : lerp(f.top, f.low, k * k);
        p.put(x, y, z, spark ? 0.45 : 0.5 + 0.9 * hash(i, 176), 4.0, 1.1, 0.08, 0.9);
      }
      for (const f of this.falls) if (Math.abs(f.s - s - 100) < 350) p.put(f.x, f.low + 4, f.z, f.width * 0.8, 0.45, 0.09, 0.008, 0.9);
      p.done();
    }
    /* glow standing far off along the walls, so that whatever is nearer shows dark against it, and pale points of light */
    halos() {
      const hall = [R.sOfT(136), R.sOfT(148)];
      for (const [from, to, group, n] of [[R.S_TUBE, R.S_HOLLOW - 40, this.down, 120], [R.S_CLIMB, R.S_OUT - 60, this.out, 60]]) {
        const p = puffs(n, true), u = p.material.uniforms; u.uBend = flat.uBend; u.uDrift.value = 0; u.uTall.value = 1.2;
        for (let s = from + 50, i = 0; s < to; s += 46, i++) {
          const side = hash(i, 131) < 0.5 ? -1 : 1, inHall = s > hall[0] && s < hall[1], warm = !inHall && i % 3 === 1;
          const c = inHall ? (i % 4 === 2 ? [0.55, 0.22, 0.9] : [0.55, 0.7, 0.85]) : warm ? [1.3, 0.42, 0.07] : [0.10, 0.62, 0.80];
          const at = side * R.tubeW(s, side) * (0.45 + 0.3 * hash(i, 132)), y = R.midY(s) + (warm ? -13 : 11) * (0.4 + hash(i, 133));
          p.put(R.midX(s) + at, y, -s, 22 + 13 * hash(i, 134), c[0] * 0.12, c[1] * 0.12, c[2] * 0.12, 1);
          const wall = side * R.tubeW(s, side) * 0.92;
          for (let k = 0; k < 4; k++) p.put(R.midX(s) + wall, y + (hash(k, i) - 0.5) * 14, -s + (hash(i, k + 3) - 0.5) * 22, 0.6 + 0.8 * hash(k, i + 9), c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.9);
          if (i % 2 === 0 && !inHall) this.glows.push({ s, p: [R.midX(s) + at, y, -s], c: warm ? [2.0, 0.65, 0.1] : [0.15, 1.0, 1.3], r: 70 });
        }
        p.done(); group.add(p);
      }
    }
    /* the world inside */
    land(M, rig) {
      const lo = this.q.low, mat = shader(GROUND_V, INNER_F, { side: T.DoubleSide });
      const cols = spaced(lo ? 90 : 132, (a) => { const k = a * 2 - 1; return Math.sign(k) * Math.pow(Math.abs(k), 1.6) * Math.PI * RB; });
      this.ground = new Ground(this.inside, mat, cols, spaced(lo ? 70 : 100, (a) => -260 + 3300 * Math.pow(a, 1.5)), (u, s) => R.innerLand(u, s) - smooth(1300, 1600, Math.abs(u)) * (R.innerLand(u, s) - GY));
      /* crowns of the jungle, glow plants and a few great trees */
      const crown = stone(1, 0.5, 21, [0.055, 0.165, 0.045]);
      { const p = crown.attributes.position, n = crown.attributes.normal, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
      this.crowns = new Pool(this.inside, crown, propMaterial({ rough: 1.1, rag: 1.25 }), lo ? 700 : 1500);
      this.trees = new Pool(this.inside, M.podocarp_low, propMaterial({ cards: (rig.podocarp && rig.podocarp.cards && rig.podocarp.cards.leaflets) || 10, leaf: 0.8 }), lo ? 24 : 55);
      this.ferns = new Pool(this.inside, M.tree_fern_low, propMaterial({ cards: (rig.tree_fern && rig.tree_fern.cards && rig.tree_fern.cards.leaflets) || 12, leaf: 1 }), lo ? 60 : 140);
      this.plants = ["glow1_low", "glow2_low", "capplant_low"].map((n) => new Pool(this.inside, M[n], propMaterial({ self: n === "capplant_low" ? 1.2 : 2.2, sway: 0.4 }), lo ? 24 : 40));
      /* walkers as big as hills, slow */
      const pivots = (name) => { const list = []; const parts = (rig[name] && rig[name].parts) || {}; for (let i = 0; i < 10; i++) list.push(new T.Vector3(...((parts[i] && parts[i].pivot) || [0, 0, 0]))); return list; };
      const wm = propMaterial({ pivots: pivots("walker"), self: 1.5, rough: 0.5 }), gm = propMaterial({ pivots: pivots("glider"), self: 1.5 });
      const animated = (geo, m, cap) => { geo.setAttribute("aAnim", new T.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(T.DynamicDrawUsage)); return new Pool(this.inside, geo, m, cap); };
      this.walkers = animated(M.walker, wm, lo ? 2 : 3); this.walkersFar = animated(M.walker_far.clone(), wm, 6);
      this.gliders = animated(M.glider, gm, 3); this.glidersFar = animated(M.glider_far.clone(), gm, 24);
      /* mountains that stand up into the haze */
      const spire = propMaterial({ rough: 1 });
      const S0 = R.S_HOLLOW;
      for (const [ds, u, h, r] of [[520, -235, 230, 70], [700, 310, 330, 95], [1080, -420, 420, 120], [1350, 150, 190, 60], [1650, -180, 260, 85], [900, 620, 300, 110], [2100, 330, 480, 150]]) {
        const s = S0 + ds, x = R.midX(s) + u;
        this.inside.add(new T.Mesh(spar([x, GY - 20, -s], [x + u * 0.04, GY + h, -s], r, r * 0.16, [0.085, 0.11, 0.075], ds), spire));
      }
      /* water that falls from the land overhead to the land below: placed in the bent world, so plumb down here */
      const list = [];
      for (const [ds, du, width] of [[800, -300, 22], [1000, 250, 30], [1300, -110, 18], [1500, 420, 44], [1900, -390, 55], [2300, 130, 40], [600, 470, 20], [2000, 290, 24]]) {
        const s = S0 + ds, x = R.midX(s) + du, half = Math.sqrt(RB * RB - du * du), top = AXIS + half - 6, foot = AXIS - half + 8, rows = [];
        for (let j = 0; j <= 16; j++) { const k = j / 16, w = width * (0.35 + 0.9 * k * k), y = lerp(top, foot, k); rows.push([[x - w / 2, y, -s], [x + w / 2, y, -s]]); }
        list.push(rows);
        (this.fallFeet || (this.fallFeet = [])).push([x, foot, s, width]);
      }
      const fm = K.fallMaterial([0.85, 0.97, 0.98]); fm.uniforms.uBend = flat.uBend; this.inside.add(sheets(list, fm));
      this.clouds = puffs(lo ? 60 : 130); this.clouds.material.uniforms.uBend = flat.uBend; this.clouds.material.uniforms.uDrift.value = 9; this.inside.add(this.clouds);
      this.motes = puffs(lo ? 80 : 220, true); this.motes.material.uniforms.uBend = flat.uBend; this.motes.material.uniforms.uTall.value = 1; this.motes.material.uniforms.uDrift.value = 2; this.scene.add(this.motes);
      this.planted = -1e9;
      /* the small sun itself, in the middle of the world: the things in front of it cover it */
      const sm = shader(`
        uniform float uSize; varying vec2 v; varying vec3 vW;
        void main(){ v = position.xy; vec4 c = vec4(modelMatrix[3].xyz, 1.0); vW = c.xyz; vec4 mv = viewMatrix * c; mv.xy += position.xy * uSize; gl_Position = projectionMatrix * mv; }`, `
        varying vec2 v;
        void main(){ float r = length(v); if (r > 1.0) discard;
          float a = atan(v.y, v.x), flick = texture2D(uNoise, vec2(a * 0.8, r * 0.6 - uTime * 0.03)).r;
          vec3 c = vec3(9.0, 6.6, 3.2) * smoothstep(0.17, 0.13, r) + vec3(1.6, 0.95, 0.35) * pow(1.0 - r, 3.0) * (0.55 + flick);
          gl_FragColor = vec4(c, 1.0);${END}
        }`, { transparent: true, depthWrite: false, blending: T.AdditiveBlending }, { uSize: { value: 360 } });
      this.sun = new T.Mesh(new T.PlaneGeometry(2, 2), sm); this.sun.frustumCulled = false; this.sun.renderOrder = 8; this.inside.add(this.sun);
    }
    /* where (du, height above the inner ground) ends up once the land is bent */
    bent(x0, du, h, s, shipS) {
      const a = du / RB, ahead = Math.max(s - shipS, 0), r = RB - h - ahead * ahead / 9000;
      return [x0 + r * Math.sin(a), AXIS - r * Math.cos(a), -s];
    }
    plant(s) {
      this.planted = s;
      const pools = [this.crowns, this.trees, this.ferns, ...this.plants]; for (const p of pools) p.reset();
      const scatter = (cell, seed, from, to, uMax, fn) => {
        for (let is = Math.floor((s + from) / cell); is <= Math.floor((s + to) / cell); is++) for (let iu = -Math.ceil(uMax / cell); iu < Math.ceil(uMax / cell); iu++) {
          const ss = (is + hash(is, iu + seed)) * cell, u = (iu + hash(iu + seed * 7, is)) * cell;
          if (Math.abs(u) > uMax || ss < R.S_HOLLOW - 120) continue;
          fn(R.midX(ss) + u, R.innerLand(u, ss), ss, u, hash(is + seed, iu), ss - s);
        }
      };
      scatter(this.q.low ? 40 : 31, 1, -40, 800, 420, (x, y, ss, u, k) => { if (k < 0.85 && noise(u / 90, ss / 90) > 0.32) { const r = 7 + 13 * hash(Math.round(ss), 5); this.crowns.add(x, y + r * 0.3, -ss, k * 60, r * 1.15, r * (0.5 + k * 0.5), r * 1.15); } });
      scatter(62, 2, -40, 420, 180, (x, y, ss, u, k) => { if (k < 0.5) this.trees.add(x, y - 2, -ss, k * 40, 0.9 + k); });
      scatter(34, 3, -30, 340, 120, (x, y, ss, u, k) => { if (k < 0.65) this.ferns.add(x, y - 1, -ss, k * 40, 1.2 + k * 1.6); });
      this.plants.forEach((p, i) => scatter([46, 58, 74][i], 4 + i, -30, 440, 190, (x, y, ss, u, k) => { if (k < 0.6) p.add(x, y - 1, -ss, k * 40, (i === 2 ? 1.3 : 2) + k * 1.8); }));
      for (const p of pools) p.done();
    }
    beasts(s, time) {
      const t = R.tOfS(s), S0 = R.S_HOLLOW, walk = Math.max(0, t - 150);
      for (const p of [this.walkers, this.walkersFar, this.gliders, this.glidersFar]) p.reset();
      const anim = (pool, i, ph) => { pool.mesh.geometry.attributes.aAnim.array[i * 2] = ph; };
      /* where each walker stands: metres past the mouth, sideways, size, way it faces */
      const WALK = [[430, -150, 1.5, -0.5], [640, 190, 1.75, 0.7], [950, -120, 1.15, 0.3], [1120, 330, 1.9, -0.2], [1400, -300, 2.2, 1.4], [1750, 80, 1.3, -1.2], [820, -480, 1.6, 2.4], [300, 380, 1.2, 3.0], [1950, -90, 1.7, 0.1]];
      for (let i = 0; i < WALK.length; i++) {
        const [ds, du, size, yaw] = WALK[i], go = walk * 2.2, ss = S0 + ds + Math.cos(yaw) * go, u = du - Math.sin(yaw) * go * 0.5;
        const near = Math.hypot(ss - s, u) < 520, pool = near && this.walkers.mesh.count < this.walkers.cap ? this.walkers : this.walkersFar;
        const n = pool.mesh.count;
        if (pool.add(R.midX(ss) + u, R.innerLand(u, ss) - 1, -ss, yaw, size)) anim(pool, n, time * 0.55 + i * 1.9);
      }
      /* winged ones: a few near enough to measure the falls by, many tiny far off */
      for (let i = 0; i < 22; i++) {
        const big = i < 3, ds = big ? 320 + i * 260 : 420 + 1500 * hash(i, 81), du = (hash(i, 82) - 0.5) * (big ? 260 : 900), h = big ? 80 + 130 * hash(i, 83) : 60 + 360 * hash(i, 83);
        const a = time * (big ? 0.11 : 0.07) * (i % 2 ? 1 : -1) + i, rad = big ? 70 : 140, ss = S0 + ds + Math.sin(a) * rad, u = du + Math.cos(a) * rad;
        const pool = big ? this.gliders : this.glidersFar, n = pool.mesh.count, yaw = Math.atan2(Math.sin(a) * (i % 2 ? 1 : -1), -Math.cos(a) * (i % 2 ? 1 : -1));
        if (pool.add(R.midX(ss) + u, GY + h, -ss, yaw, big ? 1.1 : 0.5 + hash(i, 84), undefined, undefined, 0, (i % 2 ? -0.25 : 0.25))) anim(pool, n, time * (big ? 1.5 : 2.4) + i);
      }
      for (const p of [this.walkers, this.walkersFar, this.gliders, this.glidersFar]) { p.done(); p.mesh.geometry.attributes.aAnim.needsUpdate = true; }
    }
    /* clouds round the inner sun, spray under the great falls */
    weather(s, ship, time) {
      const c = this.clouds; c.clear();
      const S0 = R.S_HOLLOW;
      for (let i = 0; i < 70; i++) {
        const ds = 700 + 1900 * hash(i, 85), ss = S0 + ds, u = (hash(i, 86) - 0.5) * 620, y = AXIS + (hash(i, 87) - 0.62) * 300;
        c.put(R.midX(ss) + u, y, -ss, 40 + 80 * hash(i, 88), 0.95, 0.9, 0.8, 0.14 + 0.12 * hash(i, 89));
      }
      for (const [x, y, ss, w] of this.fallFeet || []) for (let i = 0; i < 4; i++) c.put(x + (i - 1.5) * w, y + 14 + 6 * i, -ss, w * 2.2, 0.85, 0.95, 0.95, 0.4);
      for (let i = Math.floor(s / 90); i < Math.floor((s + 1100) / 90); i++) { const u = (hash(i, 95) - 0.5) * 600; c.put(R.midX(i * 90) + u, GY + 30 + 25 * hash(i, 96), -i * 90, 70, 0.6, 0.85, 0.8, 0.22); }
      c.done();
    }
    dust(s, ship, time, colour, strength) {
      const m = this.motes; m.clear();
      for (let i = 0; i < m.material.uniforms.uDrift.value * 110; i++) {
        const step = 190, ss = Math.floor((s - 20 + (step - ((i * 37.7) % step))) / step) * step + ((i * 37.7) % step);
        const u = (hash(i, 97) - 0.5) * 56, v = (hash(i, 98) - 0.5) * 44;
        m.put(R.midX(ss) + u, R.midY(ss) + v + Math.sin(time * 0.6 + i) * 1.5, -ss, 0.12 + 0.22 * hash(i, 99), colour[0] * strength, colour[1] * strength, colour[2] * strength, 0.8);
      }
      m.done();
    }
    /* the rock at the foot of the way out: a pillar from the ground to the land overhead, with the mouth in it */
    way(mat) {
      const s = R.S_CLIMB, x0 = R.midX(s), m = R.midY(s), rad = 120;
      const g = new T.CylinderGeometry(1, 1, 1, 72, 90, true), p = g.attributes.position, P = [], C = [];
      const bottom = GY - 30, top = AXIS + RB + 20;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i)), y = lerp(bottom, top, p.getY(i) + 0.5), mid = (y - (bottom + top) / 2) / (top - bottom);
        const flare = 1 + 4.0 * mid * mid * mid * mid * 8 + 0.3 * (noise(a * 5 + 20, y / 50) - 0.5) + 0.12 * (noise(a * 19, y / 13) - 0.5);
        P.push(x0 + Math.cos(a) * rad * flare, y, -(s + rad) + Math.sin(a) * rad * flare);
        const bed = noise(y / 21 + noise(a * 3, y / 90) * 2, 9), dk = 0.6 + 0.8 * noise(a * 11, y / 31);
        C.push((0.07 + 0.11 * bed) * dk, (0.07 + 0.08 * bed) * dk, (0.055 + 0.05 * bed) * dk);
      }
      /* cut the mouth on the side that faces the ship */
      const idx = [], w = R.tubeW(s) + 3, h = R.tubeH(s) + 3, ix = g.index.array;
      for (let i = 0; i < ix.length; i += 3) {
        const c = [0, 1, 2].map((k) => [0, 1, 2].reduce((q, j) => q + P[ix[i + j] * 3 + k], 0) / 3);
        if (c[2] > -(s + rad) && Math.hypot((c[0] - x0) / w, (c[1] - m) / h) < 1.12) continue;
        idx.push(ix[i], ix[i + 1], ix[i + 2]);
      }
      this.pillar = new T.Mesh(geometry(P, C, idx), mat); this.inside.add(this.pillar);
      this.pillar.add(new T.Mesh(collar(s + 3, Math.max(w, h) + 34, 18, 29), mat));
    }
    icefield() {
      const lo = this.q.low, mat = shader(GROUND_V, ICE_F, { side: T.DoubleSide, extensions: { derivatives: true } });
      const cols = [-1100, -800, -560, -400, -300, -230, -180, -140, -110, -90, -76, -66, -61, -59, -54, -40, -20, 0, 20, 40, 54, 59, 61, 66, 76, 90, 110, 140, 180, 230, 300, 400, 560, 800, 1100];
      this.ice = new Ground(this.top, mat, cols, spaced(lo ? 80 : 130, (a) => -90 + 1700 * Math.pow(a, 1.35)), (u, s) => R.floor(R.midX(s) + u, Math.max(s, R.S_OUT)));
      /* rounded drifts: a lip of snow round the opening, and long low dunes laid along the wind */
      const mound = stone(3, 0.16, 33, [0.8, 0.83, 0.9]);
      { const c = mound.attributes.color.array; for (let i = 0; i < c.length; i += 3) { c[i] = 0.76; c[i + 1] = 0.79; c[i + 2] = 0.86; } }
      mound.computeVertexNormals();
      this.bergs = new Pool(this.top, mound, propMaterial({}), 90);
      for (let i = 0; i < 90; i++) { const rim = i < 30, s = rim ? R.S_OUT + (i >> 1) * 8 : R.S_OUT + 140 + 900 * hash(i, 41), u = rim ? (i % 2 ? 1 : -1) * (68 + 8 * hash(i, 42)) : (hash(i, 43) < 0.5 ? -1 : 1) * (80 + 420 * hash(i, 44)), r = rim ? 7 + 6 * hash(i, 45) : 8 + 20 * hash(i, 45); this.bergs.add(R.midX(s) + u, R.floor(R.midX(s) + u, s) - r * 0.06, -s, 0.25, r * 0.7, r * (rim ? 0.3 : 0.14 + 0.1 * hash(i, 46)), r * 2.2); }
      this.bergs.done();
      /* mountains that stick out of the ice sheet, dark rock with snow on their shoulders */
      const peak = new T.ConeGeometry(1, 1, 40, 24, true), p = peak.attributes.position, C = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + 0.5, z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 1.1 * (noise(a * 2.6 + 7, y * 4) - 0.5) + 0.5 * (noise(a * 9, y * 13) - 0.5); p.setXYZ(i, x * k, y * (0.85 + 0.3 * noise(a * 3, 2)), z * k); const snow = noise(a * 7, y * 5) + noise(a * 19, y * 15) * 0.5 > 0.82 - y * 0.25; C.push(...(snow ? [0.6, 0.68, 0.8] : [0.045, 0.04, 0.045])); }
      peak.computeVertexNormals(); peak.setAttribute("color", new T.Float32BufferAttribute(C, 3)); peak.setAttribute("card", new T.BufferAttribute(new Float32Array(p.count * 2).fill(-1), 2));
      const peaks = new Pool(this.top, peak, propMaterial({ rough: 0.7 }), 14);
      for (const [ds, u, h, r] of [[900, -380, 170, 190], [1150, -560, 260, 300], [1300, 300, 150, 180], [1500, 520, 290, 340], [1800, -180, 120, 200], [2100, 160, 210, 320], [700, 560, 130, 160], [1900, -620, 320, 380]]) peaks.add(R.midX(R.S_OUT + ds) + u, R.ICE - 12, -(R.S_OUT + ds), ds, r, h, r);
      peaks.done();
    }
    update(s, t, time, ship) {
      const inDown = s > R.S_LIP - 260 && s < R.S_HOLLOW + 40, inWorld = s > R.sOfT(139) && s < R.S_CLIMB + 40, inOut = s > R.sOfT(188) && s < R.S_OUT + 60, iceOn = s > R.S_OUT - 260;
      this.down.visible = inDown; this.inside.visible = inWorld; this.out.visible = inOut; this.top.visible = iceOn;
      const bend = H.uBend.value; bend.set(R.midX(s), GY, RB, inWorld && s > R.S_HOLLOW - 420 ? 1 : 0); H.uBendZ.value = -Math.max(s, R.S_HOLLOW);
      for (const p of this.pieces || []) p.m.visible = p.s1 > s - 60 && p.s0 < s + 520;
      for (const f of this.fixed || []) f.m.visible = f.s > s - 40 && f.s < s + (f.s < R.S_HOLLOW ? 420 : 520);
      if (this.jawGroup) { this.jawGroup.visible = inDown || inOut; if (this.jawGroup.visible && (Math.abs(s - this.toothed) > 18)) this.bite(s); }
      if (inDown && this.drops) this.splash(s, time);
      const lavaNear = clamp(1 - Math.abs(t - 127) / 9, 0, 1), hallNear = clamp(1 - Math.abs(t - 142) / 7, 0, 1);
      H.uRimCol.value.setRGB(lerp(lerp(0.12, 1.1, lavaNear), 0.7, hallNear), lerp(lerp(0.45, 0.3, lavaNear), 0.6, hallNear), lerp(lerp(0.62, 0.05, lavaNear), 1.0, hallNear));
      if (this.lip) this.lip.visible = s > R.S_HOLLOW - 700;
      if (inWorld && this.ground) {
        this.ground.update(s, 40);
        if (Math.abs(s - this.planted) > 40) this.plant(s);
        this.beasts(s, time); this.weather(s, ship, time);
        this.pillar.visible = t > 182;
        this.sun.position.set(R.midX(s), AXIS - 45, ship.z - 1500);
      }
      if (iceOn && this.ice) this.ice.update(s, 60);
      /* coloured light from the nearest glowing things */
      if ((inDown || inOut) && this.glows) {
        const near = this.glows.filter((g) => Math.abs(g.s - s - 30) < 190).sort((a, b) => Math.abs(a.s - s - 30) - Math.abs(b.s - s - 30)).slice(0, 4);
        near.forEach((g, i) => { const flick = 1 + 0.08 * Math.sin(time * 9 + i); H.uLit.value[i].set(g.p[0], g.p[1], g.p[2], g.r); H.uLitCol.value[i].setRGB(g.c[0] * flick, g.c[1] * flick, g.c[2] * flick); });
      }
      if (this.motes) {
        this.motes.visible = s > R.S_TUBE && s < R.S_OUT;
        if (this.motes.visible) { const w = t < 134 ? [0.5, 0.42, 0.3] : t < 150 ? [0.9, 0.55, 1.4] : t < 192 ? [1.5, 1.2, 0.45] : [0.5, 0.45, 0.4]; this.dust(s, ship, time, w, 1); }
      }
    }
  }

  window.JourneyHollowDeep = { Deep, RB, GY, AXIS };
})();
