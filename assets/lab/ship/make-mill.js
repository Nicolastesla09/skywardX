/* SKY-229, package E: an isogrid panel cut out of a thick aluminium plate. The tool follows a real pocketing path at its
   real feed (the play speed can be raised); a map remembers when the cutter first reached each 2 mm of the plate, and the
   plate is drawn by marching rays against that map, so floors, ribs and walls appear exactly where the tool has been.
   Chips are born at the tool and fall; coolant washes them. */
(function () {
  "use strict";
  const T = window.THREE, M = window.ShipMake;
  const L = (vi, en) => ({ vi, en });
  const W = 1.2, D = 0.8, STOCK = 0.025, SKIN = 0.003, DEEP = STOCK - SKIN, TRI = 0.15, RIB = 0.003, RT = 0.008, NX = 640, NZ = 427;

  /* triangles of the grid that fit on the plate, row by row, to and fro */
  function pockets() {
    const s = TRI * 2 / Math.sqrt(3), rows = Math.floor((D - 0.06) / TRI), out = [], z0 = -rows * TRI / 2, mx = W / 2 - 0.03;
    for (let r = 0; r < rows; r++) {
      const row = [], za = z0 + r * TRI, zb = za + TRI;
      for (let k = -12; k <= 12; k++) {
        const x = k * s / 2 + ((r % 2) * s / 2), up = ((k % 2) + 2) % 2 === 0;
        const v = up ? [[x - s / 2, za], [x + s / 2, za], [x, zb]] : [[x - s / 2, zb], [x, za], [x + s / 2, zb]];
        if (Math.max(...v.map((q) => Math.abs(q[0]))) <= mx) row.push(v);
      }
      out.push(...(r % 2 ? row.reverse() : row));
    }
    return out;
  }
  /* the path of the tool's centre: in each pocket two depth passes, rings from the middle out, the last on the wall */
  function toolPath() {
    const pts = [];       // x, y, z, length so far, cutting?
    let len = 0, at = [-0.75, 0.08, -0.5];
    const go = (x, y, z, cut) => { len += Math.hypot(x - at[0], y - at[1], z - at[2]) / (cut ? 1 : 5); at = [x, y, z]; pts.push([x, y, z, len, cut]); };
    for (const v of pockets()) {
      const cx = (v[0][0] + v[1][0] + v[2][0]) / 3, cz = (v[0][1] + v[1][1] + v[2][1]) / 3, inR = TRI / 3, last = 1 - (RT + RIB / 2) / inR, n = Math.ceil(last * inR / 0.0095);
      for (let pass = 1; pass <= 2; pass++) {
        const y = -DEEP * pass / 2;
        go(cx, 0.015, cz, false); go(cx, y, cz, true);
        for (let i = 1; i <= n; i++) { const f = last * i / n; for (let c = 0; c <= 3; c++) { const q = v[c % 3]; go(cx + (q[0] - cx) * f, y, cz + (q[1] - cz) * f, true); } }
        go(cx, y + 0.02, cz, false);
      }
    }
    return { pts, len };
  }

  M.proc.mill = function (env) {
    const { lib, phys, make } = env, { V3, rig, light, mat, floor, sparks, smoke, withAo } = lib;
    const o = { rpm: 24000, fz: 0.1, ae: 6, speed: 1, view: "work" };
    const back = new T.Scene();
    const G = rig({ key: [0.25, 0.8, 0.55], keyC: [1.2, 1.15, 1.1], amb: 0.9 });
    const path = toolPath(), P_ = path.pts;
    /* where the tool is after `l` metres of path */
    function where(l) {
      let lo = 0, hi = P_.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (P_[m][3] < l) lo = m + 1; else hi = m; }
      const b = P_[lo], a = P_[Math.max(0, lo - 1)], f = b[3] > a[3] ? Math.min(1, Math.max(0, (l - a[3]) / (b[3] - a[3]))) : 1;
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, z: a[2] + (b[2] - a[2]) * f, dx: b[0] - a[0], dz: b[2] - a[2], cut: b[4] && b[1] < -0.001 };
    }
    /* when each square of the plate was first reached, by depth pass (metres of path) */
    const map = new Float32Array(NX * NZ * 2).fill(1e9);
    for (let i = 1; i < P_.length; i++) {
      const a = P_[i - 1], b = P_[i];
      if (!b[4] || b[1] > -0.001) continue;
      const pass = b[1] < -DEEP * 0.75 ? 1 : 0, seg = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(seg / 0.0022));
      for (let k = 0; k <= n; k++) {
        const x = a[0] + (b[0] - a[0]) * k / n, z = a[2] + (b[2] - a[2]) * k / n, l = a[3] + (b[3] - a[3]) * k / n;
        const ix = (x / W + 0.5) * NX, iz = (z / D + 0.5) * NZ, rx = RT / W * NX, rz = RT / D * NZ;
        for (let q = Math.max(0, Math.floor(iz - rz)); q <= Math.min(NZ - 1, iz + rz); q++) {
          for (let p = Math.max(0, Math.floor(ix - rx)); p <= Math.min(NX - 1, ix + rx); p++) {
            const u = (p + 0.5 - ix) / rx, v = (q + 0.5 - iz) / rz, j = (q * NX + p) * 2 + pass;
            if (u * u + v * v <= 1 && l < map[j]) map[j] = l;
          }
        }
      }
    }
    const tex = new T.DataTexture(map, NX, NZ, T.RGFormat, T.FloatType);
    tex.magFilter = tex.minFilter = T.NearestFilter; tex.needsUpdate = true;
    const depthAt = (x, z, l) => { const p = Math.floor((x / W + 0.5) * NX), q = Math.floor((z / D + 0.5) * NZ); if (p < 0 || q < 0 || p >= NX || q >= NZ) return 0; const j = (q * NX + p) * 2; return map[j + 1] <= l ? -DEEP : map[j] <= l ? -DEEP / 2 : 0; };

    const U = { uMap: { value: tex }, uL: { value: 0 } };
    const plateMat = mat({
      rig: G, color: [0.48, 0.49, 0.51], rough: 0.36, metal: 1, uniforms: U, side: T.BackSide,
      head: `uniform highp sampler2D uMap; uniform float uL;
        vec2 cut(vec2 p){                                        /* share of the two passes done here, smoothed between texels */
          vec2 g = (p / vec2(${W}, ${D}) + .5) * vec2(${NX}., ${NZ}.) - .5; ivec2 i = ivec2(floor(g)); vec2 f = g - floor(g); ivec2 M2 = ivec2(${NX - 1}, ${NZ - 1});
          vec2 a = step(texelFetch(uMap, clamp(i, ivec2(0), M2), 0).rg, vec2(uL)), b = step(texelFetch(uMap, clamp(i + ivec2(1, 0), ivec2(0), M2), 0).rg, vec2(uL)),
               c = step(texelFetch(uMap, clamp(i + ivec2(0, 1), ivec2(0), M2), 0).rg, vec2(uL)), d = step(texelFetch(uMap, clamp(i + ivec2(1), ivec2(0), M2), 0).rg, vec2(uL));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
        float height(vec2 p){ if (abs(p.x) > ${W / 2} || abs(p.y) > ${D / 2}) return 0.; vec2 c = cut(p); return c.y > .5 ? ${(-DEEP).toFixed(4)} : c.x > .5 ? ${(-DEEP / 2).toFixed(4)} : 0.; }`,
      frag: `vec3 ro = cameraPosition, rd = normalize(vW - ro);
        vec3 lo = vec3(${-W / 2}, ${-STOCK}, ${-D / 2}), hi = vec3(${W / 2}, 0., ${D / 2}), t0 = (lo - ro) / rd, t1 = (hi - ro) / rd, tn = min(t0, t1), tf = max(t0, t1);
        float a = max(max(tn.x, tn.y), max(tn.z, 0.)), b = min(min(tf.x, tf.y), tf.z);
        if (b <= a) discard;
        float tPrev = a, t = a; bool hit = false; vec3 p = ro + rd * a;
        float side = p.y <= height(p.xz) - 1e-4 && (tn.x > tn.y || tn.z > tn.y) ? 1. : 0.;   /* entered through an outer edge of the plate */
        if (side < .5) {
          for (int i = 0; i <= 56; i++) { t = mix(a, b, (float(i) + dith(gl_FragCoord.xy) * .0) / 56.); p = ro + rd * t; if (p.y <= height(p.xz) + 1e-5) { hit = true; break; } tPrev = t; }
          if (!hit) { p = ro + rd * b; t = b; if (p.y > ${-STOCK} + 1e-4) discard; }
          for (int i = 0; i < 7; i++) { float m = .5 * (tPrev + t); p = ro + rd * m; if (p.y <= height(p.xz) + 1e-5) t = m; else tPrev = m; }
          p = ro + rd * t;
        }
        float h = height(p.xz);
        vec3 wall = vec3(0.);
        if (side > .5) N = tn.x > tn.z ? vec3(-sign(rd.x), 0., 0.) : vec3(0., 0., -sign(rd.z));
        else if (p.y < h - .00035) {                             /* a wall: face away from the higher side */
          float e = .0022; vec2 g = vec2(height(p.xz + vec2(e, 0.)) - height(p.xz - vec2(e, 0.)), height(p.xz + vec2(0., e)) - height(p.xz - vec2(0., e)));
          if (dot(g, g) < 1e-9) g = -rd.xz; N = normalize(vec3(-g.x, 0., -g.y)); wall = vec3(1.); }
        else N = vec3(0., 1., 0.);
        W_ = p; V = normalize(cameraPosition - p);
        float near = 0.; for (int i = 0; i < 6; i++) { float an = float(i) * 1.047; vec2 d = vec2(cos(an), sin(an)); near += step(p.y + .002, height(p.xz + d * .006)) + step(p.y + .006, height(p.xz + d * .016)); }
        ao = (1. - .06 * near) * (1. + min(p.y, 0.) * 14.);
        if (wall.x > 0.) { float s = texture(uN, vec3(p.y * 260., (p.x + p.z) * 3., .3)).b; albedo *= .8 + .3 * s; rough = .26; }
        else if (h < -.001 && side < .5) {                       /* a machined floor: the arcs of the teeth, in the order they were cut */
          vec2 g = (p.xz / vec2(${W}, ${D}) + .5) * vec2(${NX}., ${NZ}.) - .5; ivec2 i0 = ivec2(floor(g)); vec2 fr = g - floor(g); float sum = 0., wsum = 0.; bool deep = h < ${(-DEEP * 0.75).toFixed(4)};
          for (int k = 0; k < 4; k++) { ivec2 off = ivec2(k & 1, k >> 1); vec2 tm = texelFetch(uMap, clamp(i0 + off, ivec2(0), ivec2(${NX - 1}, ${NZ - 1})), 0).rg; float v = deep ? tm.y : tm.x; float wk = (off.x == 1 ? fr.x : 1. - fr.x) * (off.y == 1 ? fr.y : 1. - fr.y); if (v < 1e8) { sum += v * wk; wsum += wk; } }
          float when = wsum > 0. ? sum / wsum : 0.;
          float ripple = sin(when * 1100.) * clamp(1.6 - fwidth(when * 1100.), 0., 1.); albedo *= .97 + .03 * ripple + .14 * (fbm(vec3(p.xz * 30., .2)) - .5); rough = .26 + .04 * ripple + .1 * (fbm(vec3(p.xz * 8., .9)) - .5);
          N = normalize(N + vec3(sin(when * 1100. + 1.6) * ripple, 0., cos(when * 260.)) * .018);
          albedo *= 1. + .25 * step(uL - when, .25);             /* wet and fresh just behind the tool */ }
        else { float roll = texture(uN, vec3(p.x * 3., p.z * 70., .6)).b, st = fbm(vec3(p.xz * 5., .7)); albedo *= .70 + .2 * roll + .2 * st; rough = .42 + .2 * (st - .5);
          /* layout lines scribed in blue */
          float ed = max(abs(p.x) - ${W / 2 - 0.012}, abs(p.z) - ${D / 2 - 0.012}); albedo = mix(albedo, vec3(.03, .09, .28), 1. - smoothstep(0., .0012, abs(ed))); }
        vec4 cp = projectionMatrix * viewMatrix * vec4(p, 1.); gl_FragDepth = cp.z / cp.w * .5 + .5;`,
    });
    /* the hit point must light the surface, not the box's face */
    plateMat.fragmentShader = plateMat.fragmentShader.replace("vec3 q = vO * uScale;", "vec3 q = vO * uScale; vec3 W_ = vW; mat4 projectionMatrix_ = mat4(1.);").replace("shade(albedo, rough, metal, N, V, vW, ao)", "shade(albedo, rough, metal, N, V, W_, ao)");
    plateMat.fragmentShader = plateMat.fragmentShader.replace("uniform vec3 uCol", "uniform mat4 projectionMatrix; uniform vec3 uCol").replace(" mat4 projectionMatrix_ = mat4(1.);", "");
    const plate = new T.Mesh(withAo(new T.BoxGeometry(W, STOCK, D).translate(0, -STOCK / 2, 0)), plateMat);
    plate.frustumCulled = false;
    back.add(plate);

    const fl = floor(G, [[0, 0, 1.3, 0.85, 0.75]]); fl.position.y = -0.7; back.add(fl);
    const hall = make("hall", "all", G); hall.position.set(0, -0.7, 2.2); hall.scale.setScalar(0.8); back.add(hall);
    back.add(make("mill", "base", G));
    const bridge = make("mill", "bridge", G), car = make("mill", "car", G), ram = make("mill", "ram", G), tool = make("tool", "all", G);
    back.add(bridge, car, ram, tool);
    const man = make("person", "all", G); man.position.set(-1.75, -0.7, 0.75); man.rotation.y = 1.9; back.add(man);
    /* the spinning flutes seen as a soft ghost */
    const blur = new T.Mesh(withAo(new T.CylinderGeometry(RT * 1.03, RT * 1.03, 0.055, 32, 1, true)), env.K.mat({
      transparent: true, depthWrite: false, uniforms: {},
      vertexShader: "out vec3 n, v; out float y; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; y = position.y; gl_Position = projectionMatrix * p; }",
      fragmentShader: "in vec3 n, v; in float y; out vec4 o; void main(){ float f = abs(dot(normalize(n), normalize(v))); o = vec4(vec3(.22, .19, .14) * (.6 + .8 * pow(f, 6.)), .34 * f); }",
    }));
    back.add(blur);

    /* ---- chips: curled ribbons ---- */
    const curl = (() => {
      const pos = [], nrm = [], idx = [], n = 18;
      for (let i = 0; i <= n; i++) { const f = i / n, a = f * 4.4, r = 0.0026 * (1 - 0.35 * f); for (const s of [-1, 1]) { pos.push(Math.cos(a) * r, s * 0.0014 + f * 0.0022, Math.sin(a) * r); nrm.push(Math.cos(a), 0, Math.sin(a)); } }
      for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
      return withAo(g);
    })();
    const NC = env.low ? 220 : 650, LIFE = 9;
    const chips = new T.InstancedMesh(curl, mat({ rig: G, color: [0.72, 0.73, 0.76], rough: 0.24, metal: 1, side: T.DoubleSide }), NC);
    chips.frustumCulled = false; back.add(chips);
    const seed = lib.seeds(NC, 77), m4 = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(), vp = V3(), vs = V3();

    const jet = (s) => sparks({ n: env.low ? 70 : 190, spread: 0.09, life: 0.11, g: 9.81, width: 0.0022, streak: 0.012, gain: 0.34, col: [0.55, 0.68, 0.8], wet: true, floor: -DEEP, seed: 90 + s });
    const jetA = jet(1), jetB = jet(2);
    const splash = sparks({ n: env.low ? 60 : 160, vel: [0, 0.45, 0], spread: 0.75, life: 0.22, g: 9.81, width: 0.0014, streak: 0.008, gain: 0.3, col: [0.6, 0.72, 0.85], wet: true, floor: -DEEP, seed: 93 });
    const mist = smoke({ n: env.low ? 14 : 36, rig: G, vel: [0, 0.07, 0], spread: 0.08, life: 1.4, size: 0.015, grow: 4, alpha: 0.035, box: [0.01, 0.005, 0.01], col: [1.6, 1.7, 1.9], seed: 95 });
    back.add(jetA.mesh, jetB.mesh, splash.mesh, mist.mesh);

    const cutNow = () => phys.milling({ rpm: o.rpm, teeth: 3, fz: o.fz / 1000, ae: o.ae / 1000, ap: DEEP / 2 });
    const state = { at: where(0), l: 0, total: 0, seconds: 1 };
    const smooth = V3(); let first = true;
    const P = {
      back, expo: 0.88, bloom: 0.045,
      get dur() { return path.len / cutNow().feed / o.speed; },
      update(p, dt, t) {
        const c = cutNow(), l = p * path.len, a = where(l);
        state.at = a; state.l = l; state.seconds = path.len / c.feed;
        U.uL.value = l;
        ram.position.set(a.x, a.y, a.z); tool.position.set(a.x, a.y, a.z); tool.rotation.y = -t * 47; blur.position.set(a.x, a.y + 0.028, a.z);
        car.position.set(a.x - 0.2, a.y, a.z); car.position.y = 0; bridge.position.set(a.x - 0.2, 0, 0);
        /* chips born along the last few seconds of path, each where the cutter then was */
        const now = l / c.feed;                                /* seconds of cutting */
        for (let i = 0; i < NC; i++) {
          const s0 = seed[i * 4], s1 = seed[i * 4 + 1], s2 = seed[i * 4 + 2], s3 = seed[i * 4 + 3];
          const k = Math.floor((now + s0 * LIFE) / LIFE), born = k * LIFE - s0 * LIFE, age = (now - born) / Math.max(1, o.speed * 0.35);
          const b = born > 0 ? where(born * c.feed) : null;
          if (!b || !b.cut) { chips.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; }
          const h1 = (s1 * 7919 + k * 0.618) % 1, h2 = (s2 * 6007 + k * 0.414) % 1, h3 = (s3 * 4801 + k * 0.732) % 1;
          /* thrown off the cutting edge: ahead of the tool, turning with it */
          const head = Math.atan2(b.dz, b.dx), ang = head - 1.57 + (h1 - 0.3) * 2.2, v = 0.25 + 1.1 * h2 * h2, vy = 0.25 + 0.9 * h3;
          let x = b.x + Math.cos(head + h1 * 2 - 1) * RT, z = b.z + Math.sin(head + h1 * 2 - 1) * RT;
          const y0 = b.y + 0.004, g = 9.81, rest = (xx, zz) => depthAt(xx, zz, l) + 0.0022;
          let land = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, y0 + DEEP * 0.3))) / g;
          const tt = Math.min(age, land);
          x += Math.cos(ang) * v * tt; z += Math.sin(ang) * v * tt;
          let y = y0 + vy * tt - 0.5 * g * tt * tt;
          if (age >= land) { y = rest(x, z); x += (x > 0 ? 1 : -1) * Math.max(0, age - 2) * 0.012 * h2; }
          y = Math.max(y, rest(x, z));
          const onPlate = Math.abs(x) < W / 2 && Math.abs(z) < D / 2;
          if (!onPlate && age >= land) y = -0.03;
          const spin = Math.min(age, land) * (20 + 30 * h1);
          e3.set(age >= land ? (h1 - 0.5) * 0.8 : spin, h3 * 6.3 + spin * 0.4, age >= land ? (h2 - 0.5) * 0.8 : spin * 0.7);
          const size = (0.55 + 0.9 * h3) * Math.min(1, (LIFE - (now - born)) * 1.5);
          chips.setMatrixAt(i, m4.compose(vp.set(x, y, z), q4.setFromEuler(e3), vs.setScalar(Math.max(0, size))));
        }
        chips.instanceMatrix.needsUpdate = true;
        const tip = V3(a.x, a.y + 0.004, a.z);
        for (const [j, s] of [[jetA, -1], [jetB, 1]]) {
          const from = V3(a.x + s * 0.085, a.y + 0.095, a.z + 0.042);
          j.u.uT.value = t + s; j.u.uFrom.value.copy(from); j.u.uVel.value.copy(tip).sub(from).multiplyScalar(8.5);
          j.mesh.visible = a.cut;
        }
        splash.u.uT.value = t; splash.u.uFrom.value.copy(tip); splash.u.uFloor.value = a.y - 0.001; mist.u.uT.value = t; mist.u.uFrom.value.set(a.x, a.y + 0.02, a.z);
        splash.mesh.visible = mist.mesh.visible = a.cut;
        if (first) { smooth.set(a.x, 0, a.z); first = false; }
        smooth.lerp(V3(a.x, 0, a.z), Math.min(1, dt * 1.6));
        light(G, 0, [a.x + 0.16, a.y + 0.2, a.z + 0.14], [1, 0.95, 0.85], 0.05);
        light(G, 1, [-0.9, 0.8, 0.5], [0.75, 0.85, 1], 0.7);
        light(G, 2, [0.8, 0.35, -0.6], [1, 0.68, 0.38], 0.5);
        light(G, 3, [0.3, 1.3, 0.2], [1, 0.96, 0.9], 0.8);
      },
      view() {
        if (o.view === "far") return { at: [0, 0.1, 0], dist: 2.9, yaw: 0.62, pitch: 0.52, fov: 36, min: 1, max: 6 };
        /* less movement asked for: the eye stays put over the whole plate and only the tool travels */
        if (env.calm) return { at: [0, -0.005, 0], dist: 1.75, yaw: 0.62, pitch: 0.72, fov: 36, min: 0.5, max: 4 };
        return { at: [smooth.x + 0.02, -0.005, smooth.z], dist: 0.52, yaw: 0.78, pitch: 0.58, fov: 34, min: 0.18, max: 2.5 };
      },
      dof(p, cam) { return o.view === "far" ? { focus: cam.dist, range: 0.5, amount: 0.006 } : { focus: cam.dist, range: 0.07, amount: 0.014 }; },
      labels: () => {
        const a = state.at;
        lab[0][0].set(a.x, a.y + 0.11, a.z); lab[1][0].set(a.x + 0.1, a.y + 0.075, a.z + 0.05); lab[2][0].set(a.x - TRI * 0.75, -0.003, a.z + 0.05); lab[3][0].set(a.x + 0.19, 0.004, a.z - 0.1);
        return o.view === "far" || env.calm ? [lab[0], lab[2]] : lab;
      },
    };
    const lab = [[V3(), 0, L("Dao phay 16 mm", "16 mm end mill")], [V3(), 0, L("Dung dịch tưới nguội", "Coolant")], [V3(), 0, L("Gân và hốc tam giác", "Ribs and triangle pockets")], [V3(), 0, L("Phoi nhôm", "Aluminium chips")]];
    P.read = (p, num) => {
      const c = cutNow(), m = phys.millTime({ w: W, l: D, stock: STOCK, skin: SKIN, b: RIB, h: TRI }, c);
      return {
        big: L("Trong 6 phần nhôm mua về, gần 5 phần thành phoi", "Of 6 parts of aluminium bought, nearly 5 become chips"),
        why: L("Đổi lại, gân và vỏ là một khối: không mối nối nào để nứt.", "In return rib and skin are one piece: no joint to crack."),
        lines: [
          [L("Phôi mua / tấm xong", "Buy-to-fly"), num(m.buyToFly, 1) + " : 1"],
          [L("Bề dày tương đương khối lượng", "Mass-equivalent thickness"), num(phys.isoThickness(SKIN, RIB, DEEP, TRI) * 1000, 1) + " mm"],
          [L("Tấm xong nặng", "Finished panel"), num(m.mass, 1) + " kg"],
          [L("Bóc đi mỗi phút", "Metal removed per minute"), num(c.mrr * 6e7, 0) + " cm³"],
          [L("Công suất cắt", "Cutting power"), num(c.power / 1000, 1) + " kW"],
          [L("Tốc độ ăn dao", "Feed"), num(c.feed * 60, 1) + " m/min"],
          [L("Cả tấm này mất chừng", "This whole panel takes about"), num(Math.max(state.seconds, m.seconds) / 60, 0) + " min"],
        ],
      };
    };
    P.controls = () => [
      { type: "opts", label: L("Nhìn", "View"), options: [["work", L("Sát dao", "At the tool")], ["far", L("Cả máy", "The machine")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } },
      { type: "opts", label: L("Phát nhanh", "Play speed"), options: [[1, L("Đúng thực", "Real time")], [8, L("×8", "×8")], [40, L("×40", "×40")]], get: () => o.speed, set: (v) => { o.speed = v; } },
      { type: "range", label: L("Tốc độ trục chính", "Spindle speed"), min: 8000, max: 30000, step: 1000, get: () => o.rpm, set: (v) => { o.rpm = v; }, fmt: (v) => v + " rpm" },
      { type: "range", label: L("Ăn dao mỗi răng", "Feed per tooth"), min: 0.03, max: 0.2, step: 0.01, get: () => o.fz, set: (v) => { o.fz = v; }, fmt: (v) => v.toFixed(2) + " mm" },
      { type: "range", label: L("Bề rộng cắt", "Width of cut"), min: 2, max: 12, step: 1, get: () => o.ae, set: (v) => { o.ae = v; }, fmt: (v) => v + " mm" },
    ];
    P.clock = (p, lang) => { const s = p * state.seconds; return (lang === "vi" ? "phút " : "minute ") + Math.floor(s / 60) + " / " + Math.round(state.seconds / 60); };
    return P;
  };
})();
