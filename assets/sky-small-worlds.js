/* SKY-237: the drawing of comets and near-Earth asteroids on the Solar System map (maths: app/astronomy/small-worlds.js).
   Four draw calls: near-Earth asteroids (orbits solved on the GPU, like the belt), comets as points, their comae,
   and all the tails in one ribbon mesh. Places are computed; coma and tails are a drawing. */
(function (global) {
  "use strict";
  const TAILS = 9, SEG = 32, DEG = Math.PI / 180;

  const DOT_VERT = `
    attribute float aSize; attribute float aGlow;
    uniform float uDpr;
    varying float vGlow, vSize;
    void main() {
      vGlow = aGlow; vSize = aSize;
      gl_PointSize = aSize * uDpr;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const DOT_FRAG = `
    varying float vGlow, vSize;
    void main() {
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      float a = (1.0 - smoothstep(0.2, 1.0, dot(c, c))) * vGlow;
      if (a < 0.01) discard;
      gl_FragColor = vec4(0.72, 0.84, 0.98, a);
    }
  `;
  // the asteroids worth finding: the famous and those passing the Earth in the next weeks
  const MARK_FRAG = `
    varying float vGlow, vSize;
    void main() {
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      float a = (1.0 - smoothstep(0.2, 1.0, dot(c, c))) * vGlow;
      if (a < 0.01) discard;
      gl_FragColor = vec4(1.0, 0.72, 0.42, a);
    }
  `;
  // coma in layers: a hard small nucleus, the greenish inner gas (C2 glows green), a wide faint dust halo
  const COMA_FRAG = `
    varying float vGlow, vSize;
    void main() {
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      float r = length(c);
      if (r > 1.0) discard;
      float core = exp(-r * r * 110.0), inner = exp(-r * r * 17.0), halo = exp(-r * 4.2);
      vec3 col = vec3(1.0, 0.97, 0.92) * core + vec3(0.55, 0.92, 0.82) * inner * 0.62 + vec3(0.62, 0.72, 0.86) * halo * 0.42;
      float fade = 1.0 - smoothstep(0.65, 1.0, r);
      gl_FragColor = vec4(col * fade * vGlow, 1.0);
    }
  `;
  const TAIL_VERT = `
    attribute vec3 aTan; attribute float aHalf; attribute vec4 aUv;   // s, side, kind (0 dust, 1 ion), strength
    varying vec4 vUv;
    void main() {
      vUv = aUv;
      vec3 side = cross(aTan, cameraPosition - position);
      float l = length(side);
      // seen nearly end-on a ribbon twists into a cross: fade it there instead
      vUv.w *= smoothstep(0.04, 0.3, l / max(1e-9, length(aTan) * length(cameraPosition - position)));
      side = l > 1e-9 ? side / l : vec3(0.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(position + side * aUv.y * aHalf, 1.0);
    }
  `;
  const TAIL_FRAG = `
    uniform float uTime;
    varying vec4 vUv;
    void main() {
      float s = vUv.x, v = vUv.y, strength = vUv.w;
      float start = smoothstep(0.0, 0.035, s);
      vec3 col; float a;
      if (vUv.z < 0.5) {
        // dust: broad, warm, soft, with faint streaks of different grain sizes
        float across = exp(-pow(v + 0.12, 2.0) * 3.6) * (1.0 - smoothstep(0.7, 1.0, abs(v)));
        float streak = 0.86 + 0.14 * sin(v * 13.0 + s * 4.0) * sin(s * 27.0 - v * 6.0) + 0.08 * sin(v * 29.0 + s * 9.0);
        a = across * pow(1.0 - s, 1.5) * streak * 0.78;
        col = mix(vec3(1.0, 0.93, 0.80), vec3(0.92, 0.66, 0.42), smoothstep(0.0, 0.8, s));
      } else {
        // ion gas: a thin straight blue ray, with two faint filaments that stir with the solar wind
        float core = exp(-v * v * 26.0);
        float f1 = exp(-pow(v - 0.46 * sin(s * 7.0 - uTime * 0.6), 2.0) * 55.0);
        float f2 = exp(-pow(v + 0.38 * sin(s * 11.0 - uTime * 0.85 + 2.0), 2.0) * 70.0);
        a = (core * 0.75 + (f1 + f2) * 0.26 * smoothstep(0.02, 0.3, s)) * pow(1.0 - s, 1.15) * (1.0 - smoothstep(0.8, 1.0, abs(v)));
        col = mix(vec3(0.72, 0.86, 1.0), vec3(0.30, 0.52, 1.0), smoothstep(0.0, 0.5, s));
      }
      gl_FragColor = vec4(col * a * start * strength, 1.0);
    }
  `;

  function create(THREE, scene, small) {
    const add = (o) => { o.frustumCulled = false; o.visible = false; scene.add(o); return o; };
    const attr = (geo, name, size, n) => { const a = new THREE.BufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
    const points = (n, frag, additive) => {
      const geo = new THREE.BufferGeometry();
      attr(geo, "position", 3, n); attr(geo, "aSize", 1, n); attr(geo, "aGlow", 1, n);
      const mat = new THREE.ShaderMaterial({ uniforms: { uDpr: { value: 1 } }, vertexShader: DOT_VERT, fragmentShader: frag, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      return add(new THREE.Points(geo, mat));
    };
    const tailGeo = new THREE.BufferGeometry();
    const nv = TAILS * 2 * (SEG + 1) * 2;
    attr(tailGeo, "position", 3, nv); attr(tailGeo, "aTan", 3, nv); attr(tailGeo, "aHalf", 1, nv); attr(tailGeo, "aUv", 4, nv);
    const index = [];
    for (let t = 0; t < TAILS * 2; t++) {
      const base = t * (SEG + 1) * 2;
      for (let k = 0; k < SEG; k++) { const a = base + k * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    tailGeo.setIndex(index);
    const tailMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: TAIL_VERT, fragmentShader: TAIL_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const tails = add(new THREE.Mesh(tailGeo, tailMat));
    const lineGeo = new THREE.BufferGeometry();
    attr(lineGeo, "position", 3, 361); attr(lineGeo, "color", 3, 361);
    const line = add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending })));

    const W = { db: null, comets: null, comae: points(64, COMA_FRAG, true), tails, line, neos: null, list: [], active: [], jd: NaN, scale: "", next: 0, lineKey: "", on: false, cam: null, cw: 0, ch: 0 };
    const tmp = [0, 0, 0], w = [0, 0, 0], v = new THREE.Vector3();

    function build(SW, db, coarse) {
      W.db = db;
      W.list = db.comets.map((o) => ({ o, w: [0, 0, 0], r: 0, shown: false }));
      W.byPdes = new Map(W.list.map((c) => [c.o.pdes, c]));
      W.comets = points(W.list.length, DOT_FRAG, false);
      // near-Earth asteroids: the belt's own shader, one more colour
      const list = db.neos.filter((o) => !o.famous), n = list.length;
      W.picked = db.neos.filter((o) => o.famous);
      W.marks = points(96, MARK_FRAG, false);
      const e0 = new Float32Array(n * 4), e1 = new Float32Array(n * 4), pop = new Float32Array(n).fill(5);
      list.forEach((o, k) => {
        const a = o.q / (1 - o.e), nn = SW.K * 365.25 / Math.pow(a, 1.5);
        e0.set([a, o.e, o.i * DEG, o.om * DEG], k * 4);
        const M0 = (nn * (SW.J2000 - o.tp) / 365.25) % (2 * Math.PI);
        e1.set([o.w * DEG, M0 < 0 ? M0 + 2 * Math.PI : M0, nn, Math.max(0.6, Math.min(1.8, (24 - (o.H == null ? 20 : o.H)) / 6))], k * 4);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute("aEl0", new THREE.BufferAttribute(e0, 4));
      geo.setAttribute("aEl1", new THREE.BufferAttribute(e1, 4));
      geo.setAttribute("aPop", new THREE.BufferAttribute(pop, 1));
      const U = { uT: { value: 0 }, uMode: { value: 0 }, uK: { value: 40 }, uR0: { value: 0.25 }, uDk: { value: 1 }, uPxH: { value: 800 }, uDpr: { value: 1 }, uWorld: { value: 0.0012 }, uBase: { value: 1.7 }, uAlpha: { value: 0.6 } };
      W.coarse = coarse;
      W.neos = add(new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: small.vert, fragmentShader: small.frag, transparent: true, depthWrite: false })));
    }

    /* comet places; a few thousand solves, so spread over frames when the clock runs */
    function place(SW, SS, jd, scale, all) {
      const n = W.list.length, size = W.comets.geometry.attributes.aSize.array, glow = W.comets.geometry.attributes.aGlow.array, pos = W.comets.geometry.attributes.position.array;
      const count = all ? n : Math.min(n, 700);
      for (let c = 0; c < count; c++) {
        const k = W.next; W.next = (W.next + 1) % n;
        const item = W.list[k], o = item.o;
        SW.position(o, jd, tmp);
        item.r = Math.hypot(tmp[0], tmp[1], tmp[2]);
        item.shown = SW.drawable(o, jd, item.r);
        SS.mapEclToWorld(scale, tmp[0], tmp[1], tmp[2], item.w, 0);
        pos[k * 3] = item.w[0]; pos[k * 3 + 1] = item.w[1]; pos[k * 3 + 2] = item.w[2];
        // far from the Sun a comet is a cold, inactive lump: a faint small point
        const near = item.r < 4;
        size[k] = item.shown ? (near ? 2.5 : 1.8) : 0;
        glow[k] = item.shown ? (near ? 0.55 : 0.26) : 0;
      }
      for (const name of ["position", "aSize", "aGlow"]) W.comets.geometry.attributes[name].needsUpdate = true;
    }

    /* comae and tails of the brightest active comets, computed every frame so they follow without steps */
    function dress(SW, SS, f, scale, jd, cam, ch, selected) {
      const act = [];
      for (const item of W.list) {
        if (!item.shown || item.r > 3.5) continue;
        const s = SW.activity(item.o, item.r, jd);
        if (s > 0.02 || item.o.pdes === selected) act.push({ item, s, m: item.o.M1 == null ? 99 : SW.magnitude(item.o, item.r, 1, jd) });
      }
      // the chosen one first, then the brightest
      act.sort((a, b) => (b.item.o.pdes === selected) - (a.item.o.pdes === selected) || a.m - b.m);
      const cp = W.comae.geometry.attributes, tp = tailGeo.attributes;
      const wpp = (2 * Math.tan(25 * DEG)) / ch;
      let nc = 0, nt = 0;
      W.active = [];
      for (const a of act) {
        if (nc >= 64) break;
        const o = a.item.o, chosen = o.pdes === selected;
        SW.position(o, jd, tmp);
        const r = Math.hypot(tmp[0], tmp[1], tmp[2]);
        SS.mapEclToWorld(scale, tmp[0], tmp[1], tmp[2], w, 0);
        const big = nt < TAILS && (chosen ? r < 3.5 && a.s > 0 : a.s > 0.3);
        const s = a.s;
        cp.position.array.set(w, nc * 3);
        cp.aSize.array[nc] = big ? 16 + 44 * s : 7 + 14 * s;
        cp.aGlow.array[nc] = big ? 0.6 + 0.4 * s : 0.35 + 0.4 * s;
        nc++;
        W.active.push({ o, s, tail: big });
        if (big) tail(SW, SS, scale, jd, o, tmp, r, w, s, chosen, cam, wpp, ch, nt++);
      }
      W.comae.geometry.setDrawRange(0, nc);
      tailGeo.setDrawRange(0, nt * 2 * SEG * 6);
      for (const name of ["position", "aSize", "aGlow"]) cp[name].needsUpdate = true;
      for (const name of ["position", "aTan", "aHalf", "aUv"]) tp[name].needsUpdate = true;
    }

    const later = [0, 0, 0], path = new Float64Array((SEG + 1) * 3);
    function tail(SW, SS, scale, jd, o, p, r, head, s, chosen, cam, wpp, ch, slot) {
      const ux = p[0] / r, uy = p[1] / r, uz = p[2] / r;
      SW.position(o, jd + 0.5, later);
      let vx = later[0] - p[0], vy = later[1] - p[1], vz = later[2] - p[2];
      const along = vx * ux + vy * uy + vz * uz;
      vx -= along * ux; vy -= along * uy; vz -= along * uz;   // the sideways part of the motion: where the dust is left behind
      const vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl;
      const dist = Math.hypot(cam.position.x - head[0], cam.position.y - head[1], cam.position.z - head[2]);
      for (let kind = 0; kind < 2; kind++) {
        // lengths in au, grown with closeness and brightness; then held to a readable size on screen
        const len = (0.12 + 0.75 * Math.pow(s, 1.4)) * (kind ? 1.25 : 0.85), bend = kind ? 0 : 0.62;
        for (let k = 0; k <= SEG; k++) {
          const t = k / SEG, a = len * t, b = len * bend * t * t;
          SS.mapEclToWorld(scale, p[0] + ux * a - vx * b, p[1] + uy * a - vy * b, p[2] + uz * a - vz * b, path, k * 3);
        }
        const ex = path[SEG * 3] - head[0], ey = path[SEG * 3 + 1] - head[1], ez = path[SEG * 3 + 2] - head[2];
        const px = Math.hypot(ex, ey, ez) / (wpp * Math.max(1e-6, dist));
        const want = Math.max(chosen ? 0.22 * ch * (0.5 + s / 2) : 46 * s, Math.min(0.5 * ch, px));
        const grow = want / Math.max(1e-6, px), lenW = want * wpp * dist;
        for (let k = 0; k <= SEG; k++) for (let j = 0; j < 3; j++) path[k * 3 + j] = head[j] + (path[k * 3 + j] - head[j]) * grow;
        const base = (slot * 2 + kind) * (SEG + 1) * 2, A = tailGeo.attributes;
        for (let k = 0; k <= SEG; k++) {
          const t = k / SEG, a = Math.max(0, k - 1) * 3, b = Math.min(SEG, k + 1) * 3;
          let tx = path[b] - path[a], ty = path[b + 1] - path[a + 1], tz = path[b + 2] - path[a + 2];
          const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
          const half = lenW * (kind ? 0.022 + 0.05 * t : 0.025 + 0.2 * Math.pow(t, 0.75));
          for (let side = 0; side < 2; side++) {
            const v = base + k * 2 + side;
            A.position.array[v * 3] = path[k * 3]; A.position.array[v * 3 + 1] = path[k * 3 + 1]; A.position.array[v * 3 + 2] = path[k * 3 + 2];
            A.aTan.array[v * 3] = tx; A.aTan.array[v * 3 + 1] = ty; A.aTan.array[v * 3 + 2] = tz;
            A.aHalf.array[v] = half;
            A.aUv.array.set([t, side ? 1 : -1, kind, Math.min(1, 0.45 + 0.6 * s)], v * 4);
          }
        }
      }
    }

    /* the chosen object's path: brighter behind it than ahead */
    function orbit(SW, SS, scale, jd, o) {
      const el = o ? SW.orbitAt(o, jd) : null;
      const key = o ? o.id + scale + Math.round(jd) + "@" + (el.epoch || 0) : "";
      line.visible = !!o;
      if (!o || key === W.lineKey) return;
      W.lineKey = key;
      const pts = SW.orbitLine(el, el.e < 1 ? 250 : 45, 360), pos = lineGeo.attributes.position.array, col = lineGeo.attributes.color.array;
      const now = SW.position(o, jd, tmp);
      let at = 0, best = Infinity;
      for (let k = 0; k <= 360; k++) {
        const d = Math.hypot(pts[k * 3] - now[0], pts[k * 3 + 1] - now[1], pts[k * 3 + 2] - now[2]);
        if (d < best) { best = d; at = k; }
        SS.mapEclToWorld(scale, pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2], pos, k * 3);
      }
      const rgb = o.kind === "neo" ? [0.95, 0.66, 0.38] : o.kind === "visitor" ? [0.82, 0.62, 1.0] : [0.5, 0.74, 1.0];
      for (let k = 0; k <= 360; k++) {
        const gone = k <= at ? 0.75 : 0.34;
        col[k * 3] = rgb[0] * gone; col[k * 3 + 1] = rgb[1] * gone; col[k * 3 + 2] = rgb[2] * gone;
      }
      lineGeo.attributes.position.needsUpdate = true; lineGeo.attributes.color.needsUpdate = true;
    }

    function marks(SW, SS, jd, scale) {
      const a = W.marks.geometry.attributes, list = W.passes.length ? W.picked.concat(W.passes) : W.picked, n = Math.min(96, list.length);
      for (let k = 0; k < n; k++) {
        SW.position(list[k], jd, tmp);
        SS.mapEclToWorld(scale, tmp[0], tmp[1], tmp[2], a.position.array, k * 3);
        a.aSize.array[k] = 4; a.aGlow.array[k] = 0.85;
      }
      W.marks.geometry.setDrawRange(0, n);
      for (const name of ["position", "aSize", "aGlow"]) a[name].needsUpdate = true;
    }
    /* the designations of the coming close passes (assets/live/daily.json), when there is a copy */
    W.passes = [];
    function askPasses(db) {
      if (!global.SkyLive) return;
      global.SkyLive.load("daily").then((d) => {
        if (d && Array.isArray(d.close)) W.passes = d.close.map((p) => db.byKey.get(global.SkySmallWorlds.norm(p.id))).filter((o) => o && o.kind === "neo" && !o.famous);
      });
    }

    W.hide = () => { W.on = false; [W.comets, W.neos, W.marks, W.comae, W.tails, W.line].forEach((m) => { if (m) m.visible = false; }); };
    /* p: {on, scale, simMs, cam, cw, ch, dpr, coarse, selected, ts} */
    W.frame = (p) => {
      const SW = global.SkySmallWorlds, SS = global.SkySolarSystem, db = SW && SW.db;
      if (!p.on || !db || !SS) { W.hide(); return; }
      if (db !== W.db) { build(SW, db, p.coarse); askPasses(db); }
      W.on = true; W.cam = p.cam; W.cw = p.cw; W.ch = p.ch; W.scale2 = p.scale;
      const jd = SW.jdOfMs(p.simMs), jumped = p.scale !== W.scale || !(Math.abs(jd - W.jd) < 1.5);
      // at the live clock a full pass every half hour is plenty; a running clock is served in slices
      if (jumped) { W.next = 0; place(SW, SS, jd, p.scale, true); W.jd = jd; W.scale = p.scale; W.due = 0; }
      else if (Math.abs(jd - W.jd) > 0.02) { W.jd = jd; W.due = W.list.length; }
      if (W.due > 0) { place(SW, SS, jd, p.scale, false); W.due -= 700; }
      const chosen = p.selected ? db.byKey.get(SW.norm(p.selected)) : null;
      dress(SW, SS, null, p.scale, jd, p.cam, p.ch, chosen ? chosen.pdes : "");
      orbit(SW, SS, p.scale, jd, chosen);
      const sc = SS.SCALES[p.scale] || SS.SCALES.log, log = p.scale === "log" || !SS.SCALES[p.scale];
      const u = W.neos.material.uniforms;
      u.uT.value = (jd - SW.J2000) / 365.25; u.uMode.value = log ? 0 : 1; u.uK.value = sc.k; u.uR0.value = sc.r0 || 0.25;
      u.uPxH.value = p.ch / (2 * Math.tan(25 * DEG)); u.uDpr.value = p.dpr;
      // packed into a small ring by the log scale the whole crowd hid the sky: there it is barely a haze, and only the
      // famous and the coming passes stand out. At true distances it is all there, small and faint.
      u.uBase.value = (log ? 1.1 : 1.9) * (W.coarse ? 0.9 : 1); u.uAlpha.value = log ? 0.12 : 0.6;
      marks(SW, SS, jd, p.scale);
      W.marks.material.uniforms.uDpr.value = p.dpr;
      W.comets.material.uniforms.uDpr.value = p.dpr; W.comae.material.uniforms.uDpr.value = p.dpr;
      tailMat.uniforms.uTime.value = (p.ts || 0) / 1000;
      W.comets.visible = W.neos.visible = W.marks.visible = W.comae.visible = W.tails.visible = true;
      W.jdNow = jd;
    };
    /* where an object is on screen now (CSS px) */
    W.screen = (o, out) => {
      const SW = global.SkySmallWorlds, SS = global.SkySolarSystem;
      out = out || {};
      if (!W.on || !W.cam) { out.vis = false; return out; }
      SW.position(o, W.jdNow, tmp);
      out.rAU = Math.hypot(tmp[0], tmp[1], tmp[2]);
      SS.mapEclToWorld(W.scale2, tmp[0], tmp[1], tmp[2], w, 0);
      v.set(w[0], w[1], w[2]);
      out.depth = v.distanceTo(W.cam.position);
      v.project(W.cam);
      out.x = (v.x + 1) * 0.5 * W.cw; out.y = (1 - v.y) * 0.5 * W.ch;
      out.vis = v.z > -1 && v.z < 1 && out.x >= 0 && out.x <= W.cw && out.y >= 0 && out.y <= W.ch && SW.drawable(o, W.jdNow, out.rAU);
      return out;
    };
    /* the object nearest to a point of the screen, within reach px */
    W.pick = (x, y, reach) => {
      if (!W.on || !W.db) return null;
      let best = null, bd = reach;
      const e = {};
      for (const o of W.db.list) {
        W.screen(o, e);
        if (!e.vis) continue;
        // a comet or a famous name wins over the crowd of small asteroids around it
        const d = Math.hypot(e.x - x, e.y - y) * (o.famous ? 0.5 : o.kind === "neo" ? 1.2 : 1);
        if (d < bd) { bd = d; best = o; }
      }
      return best ? { o: best, d: bd } : null;
    };
    api.current = W;
    return W;
  }

  const api = { create, current: null };
  global.SkySmallWorldsGL = api;
})(typeof window !== "undefined" ? window : globalThis);
