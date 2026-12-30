/* SKY-229, package E: (1) friction stir welding of two Al-Li plates: a turning pin stirs them together without melting;
   (2) wire-arc deposition of a ring: an arm holds a welding torch still while the ring turns under it and grows. */
(function () {
  "use strict";
  const T = window.THREE, M = window.ShipMake;
  const L = (vi, en) => ({ vi, en });
  const TAU = Math.PI * 2;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  /* ============================================================== friction stir ============================== */
  /* the tool, turning about y, shoulder face at y = 0: threaded pin, shoulder, turned grooves, clamp collar with screws */
  function stirTool(env, G, RS) {
    const { mat, withAo } = env.lib, group = new T.Group();
    const steel = mat({
      rig: G, color: [0.27, 0.27, 0.28], rough: 0.3, metal: 1, side: T.DoubleSide,
      frag: `float a = atan(vO.z, vO.x), k = 1. - smoothstep(.25, .7, fwidth(vO.y / .0011));
        float turn = sin((vO.y / .0011 + .22 * sin(a) + a / 6.2831853) * 6.2831853) * k;      /* lathe marks, a shade out of true */
        float smear = fbm(vec3(cos(a) * 3., vO.y * 160., sin(a) * 3.));
        albedo *= .9 + .12 * turn + .3 * (smear - .5); rough = clamp(.3 + .07 * turn + .2 * (smear - .5), .14, .6);
        float scribe = 1. - smoothstep(.03, .07, abs(a - 1.2)); if (vO.y > .012) albedo = mix(albedo, vec3(.75), scribe * .7);   /* a witness line */
        N = normalize(N + vec3(0., turn * .12, 0.));`,
    });
    const lathe = (pts, m) => {
      for (let i = 1; i < pts.length; i++) {
        const g = new T.LatheGeometry([new T.Vector2(...pts[i - 1]), new T.Vector2(...pts[i])], 64);
        const mesh = new T.Mesh(withAo(g), m || steel); mesh.frustumCulled = false; group.add(mesh);
      }
    };
    lathe([[0.0001, 0.0004], [RS - 0.0012, 0], [RS, 0.0012], [RS, 0.006], [RS - 0.0012, 0.0068], [RS - 0.0012, 0.0086], [RS, 0.0094], [RS, 0.0135],
      [RS - 0.0012, 0.0143], [RS - 0.0012, 0.0161], [RS, 0.0169], [RS, 0.022], [0.0185, 0.028], [0.0185, 0.036], [0.025, 0.036], [0.026, 0.037], [0.026, 0.054], [0.025, 0.055], [0.019, 0.055], [0.019, 0.075], [0.0001, 0.075]]);
    const dark = mat({ rig: G, color: [0.05, 0.05, 0.055], rough: 0.35, metal: 0.9 });
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + 0.4;
      for (const [r, h, x, m] of [[0.0043, 0.0024, 0.0268, steel], [0.0022, 0.0026, 0.0274, dark]]) {
        const s = new T.Mesh(withAo(new T.CylinderGeometry(r, r, h, x > 0.027 ? 6 : 20)), m);
        s.position.set(Math.cos(a) * x, 0.0455, Math.sin(a) * x); s.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(Math.cos(a), 0, Math.sin(a))); group.add(s);
      }
    }
    /* aluminium wiped on to the shoulder's rim: the thin bright line where it rides on the plate */
    lathe([[RS - 0.0006, -0.00005], [RS + 0.00015, 0.00025], [RS, 0.0007]], mat({ rig: G, color: [0.7, 0.72, 0.74], rough: 0.35, metal: 1, side: T.DoubleSide }));
    /* the pin: a left hand thread on a taper, cut as one surface */
    {
      const na = 48, ny = 90, pos = [], idx = [];
      for (let j = 0; j <= ny; j++) {
        const y = -0.0076 + 0.0078 * j / ny;
        for (let i = 0; i <= na; i++) {
          const a = i / na * TAU, f = (y / 0.0014 - i / na) % 1, tooth = Math.min(1, Math.abs(((f + 1) % 1) - 0.5) * 2.6);
          const r = j === 0 ? 0.0001 : (0.0038 + 0.0022 * (y + 0.0076) / 0.0076) + 0.0009 * (tooth - 0.6);
          pos.push(r * Math.cos(a), y, r * Math.sin(a));
        }
      }
      for (let j = 0; j < ny; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const mesh = new T.Mesh(withAo(g), steel); mesh.frustumCulled = false; group.add(mesh);
    }
    return group;
  }

  M.proc.fsw = function (env) {
    const { lib, make } = env, { V3, rig, light, mat, floor, sparks, withAo } = lib;
    const o = { rpm: 400, v: 300, fast: 1, view: "work" };
    const back = new T.Scene(), G = rig({ key: [0.45, 0.7, 0.55], keyC: [1.15, 1.1, 1.05], amb: 0.85 });
    const X0 = -0.55, X1 = 0.55, RS = 0.0135, TH = 0.008;
    const fl = floor(G, [[0, 0, 1.25, 0.7, 0.75]]); fl.position.y = -0.9; back.add(fl);
    const hall = make("hall", "all", G); hall.position.set(0, -0.9, 2); hall.scale.setScalar(0.8); back.add(hall);
    back.add(make("fsw", "bed", G));
    const legs = new T.Mesh(withAo(new T.BoxGeometry(1.8, 0.56, 0.6)), lib.paint("paint_dark", G)); legs.position.y = -0.62; back.add(legs);
    const U = { uX: { value: X0 }, uPitch: { value: 0.00075 }, uDown: { value: 0 }, uEnd: { value: 0 }, uCut: { value: 0 } };
    const plateMat = mat({
      rig: G, color: [0.45, 0.46, 0.47], rough: 0.4, metal: 1, uniforms: U,
      head: "uniform float uX, uPitch, uDown, uEnd, uCut;",
      frag: `if (uCut > .5 && vW.x > uX) discard;
        float roll = texture(uN, vec3(vW.x * 1.6, vW.z * 55., .4)).b, st = fbm(vW * 9.);
        albedo *= .91 + .1 * roll + .05 * st; rough += (st - .5) * .07 + (roll - .5) * .04;
        if (vW.y > -.0005) {
          float z = vW.z, az = abs(z);
          if (az < .00045 && !(vW.x < uX && vW.x > ${X0} && uDown > 0.)) { albedo *= .18; rough = .7; }                  /* the butt joint, still open ahead */
          if (az < ${RS}) {
            float c = sqrt(${RS * RS} - z * z), inside = step(vW.x, uX + c) * step(${X0} - c, vW.x) * step(.5, uDown);
            if (inside > 0.) {
              /* every turn the back edge of the shoulder leaves one half round ridge, one advance per turn apart:
                 low, soft edged, and averaged away as it gets finer than the pixels */
              float ph = min(vW.x + c, uX + c) / uPitch, keep = 1. - smoothstep(.3, .65, fwidth((vW.x + c) / uPitch));
              float f = fract(ph), ridge = (smoothstep(.0, .7, f) - smoothstep(.7, 1., f) - .5) * keep;
              vec2 dir = normalize(vec2(c, z));
              N = normalize(N + vec3(dir.x, 0., dir.y) * ridge * .2);
              albedo = vec3(.50, .51, .53) * (1. + .2 * ridge + .10 * (st - .5)); rough = .44 + .02 * ridge;
              albedo *= 1. - .3 * smoothstep(${RS * 0.86}, ${RS}, az);
              ao *= 1. - .22 * smoothstep(${RS * 0.8}, ${RS}, az);
            }
          }
          if (uEnd > .5) { float d = length(vW.xz - vec2(${X1}, 0.)); if (d < .0062) { float r = d / .0062; albedo *= .1 + .5 * r * r * (.8 + .2 * sin(r * 34.)); N = normalize(N - vec3(vW.x - ${X1}, 0., vW.z) * 190. * r); ao *= .35 + .65 * r; } }
        }`,
    });
    for (const s of [-1, 1]) { const m = new T.Mesh(withAo(new T.BoxGeometry(1.4, TH, 0.249)), plateMat); m.position.set(0, -TH / 2, s * 0.1245); back.add(m); }
    /* flash: a ragged curl thrown up on the retreating side */
    const flash = (() => {
      const n = 2200, m = 6, pos = [], idx = [];
      const h = (i) => { const s = Math.sin(i * 127.1) * 43758.5; return s - Math.floor(s); };
      for (let i = 0; i <= n; i++) {
        const x = X0 + (X1 - X0) * i / n, r = 0.0008 * (0.45 + 0.8 * h(i >> 2) + 0.35 * h(i));
        for (let j = 0; j <= m; j++) { const a = j / m * 3.9 - 0.3; pos.push(x, Math.max(0, Math.sin(a)) * r * 1.1, -RS - 0.0002 - (1 - Math.cos(a)) * r * 0.8); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const mesh = new T.Mesh(withAo(g), mat({ rig: G, color: [0.55, 0.56, 0.58], rough: 0.28, metal: 1, side: T.DoubleSide }));
      mesh.frustumCulled = false; return { mesh, g, per: m * 6, n };
    })();
    back.add(flash.mesh);
    const tool = stirTool(env, G, RS), head = make("fsw", "head", G); back.add(tool, head);
    /* the cut face across the joint, polished and etched, at the tool's axis */
    const cutU = { uX: U.uX };
    const face = new T.Mesh(withAo(new T.PlaneGeometry(0.498, TH)), mat({
      rig: G, color: [0.02, 0.02, 0.022], rough: 0.8, metal: 0, uniforms: cutU,
      /* a macrograph: its tones are its own, the shop's lamps hardly touch it */
      frag: `float z = vW.z, y = vW.y, az = abs(z);
        float w = mix(.0108, ${RS.toFixed(5)}, smoothstep(-.0036, 0., y)) + (fbm(vW * 700.) - .5) * .0008;   /* basin: wide under the shoulder */
        float d = az - w;
        /* rolled grain of the parent sheet: flat, level streaks, swept upwards beside the stirred zone */
        float bend = .0030 * exp(-max(d, 0.) / .0025);
        float g = texture(uN, vec3(z * 14., (y - bend) * 300., .3)).r - .5;
        vec3 c = vec3(.25, .26, .28) * (1. + .7 * g);
        float haz = 1. - smoothstep(.0085, .0092, d); c = mix(c, vec3(.155, .11, .085) * (1. + .5 * g), haz);     /* heat affected: etches brown */
        float tm = 1. - smoothstep(.0031, .0035, d); float flow = sin((y - bend * 1.6) / .00075 * 6.2831853);
        c = mix(c, vec3(.11, .12, .15) * (1. + .55 * flow + .5 * g), tm);                                       /* dragged, not remade */
        float r = length(vec2(z * .8, (y + .004) * 1.45)) + (fbm(vW * 500.) - .5) * .00025;
        float ring = sin(r / .00125 * 6.2831853) * (1. - smoothstep(.35, .8, fwidth(r / .00125)));
        vec3 nug = vec3(.40, .42, .45) * (1. + .55 * ring + .14 * (fbm(vW * 2400.) - .5));                      /* fine new grain, in rings */
        c = mix(c, nug, 1. - smoothstep(-.00015, .00015, d));
        if (y > -.00016 || y < -${(TH - 0.00016).toFixed(5)}) c = vec3(.75, .77, .8);                           /* the plate's two skins */
        emit = c;`,
    }));
    face.rotation.y = Math.PI / 2; face.visible = false; back.add(face);
    const man = make("person", "all", G); man.position.set(-1.6, -0.9, 0.7); man.rotation.y = 1.9; back.add(man);
    const pitch = () => o.v / 1000 / o.rpm;
    const state = { x: X0, down: 0, y: 0.03 };
    const P = {
      back, expo: 0.78, bloom: 0.015, grade: { sat: 1.04, lift: [0, 0, 0] },
      get dur() { return (X1 - X0) / (o.v / 60000) / (o.fast * 0.82); },
      update(p, dt, t) {
        const cut = o.view === "cut";
        /* less movement asked for: the cut is shown still, half way along */
        const x = cut && env.calm ? 0 : X0 + (X1 - X0) * clamp01((p - 0.08) / 0.84), inP = sm(0.015, 0.075, p), outP = sm(0.93, 0.975, p);
        const y = cut ? -0.0002 : 0.045 * (1 - inP) + 0.05 * outP - 0.0002;
        U.uCut.value = cut ? 1 : 0; face.visible = cut; face.position.set(x, -TH / 2, 0);
        state.x = x; state.y = y; state.down = p > 0.055 || cut ? 1 : 0;
        U.uX.value = x; U.uPitch.value = pitch(); U.uDown.value = state.down; U.uEnd.value = p > 0.94 ? 1 : 0;
        tool.position.set(x, y, 0); head.position.set(x, y, 0);
        tool.rotation.y = t * o.rpm / 60 * TAU;
        flash.g.setDrawRange(0, Math.max(0, Math.floor((x - X0 - RS) / (X1 - X0) * flash.n)) * flash.per);
        light(G, 0, [x + 0.2, 0.22, 0.16], [1, 0.94, 0.84], 0.035);
        light(G, 1, [-0.9, 0.7, 0.6], [0.75, 0.85, 1], 0.7);
        light(G, 2, [0.8, 0.25, -0.6], [1, 0.68, 0.38], 0.45);
        light(G, 3, [0.2, 1.3, 0.3], [1, 0.96, 0.9], 0.8);
      },
      view() {
        if (o.view === "far") return { at: [0, 0.05, 0], dist: 3, yaw: 0.55, pitch: 0.42, fov: 36, min: 1, max: 6 };
        if (env.calm) return { at: [0, 0.006, 0], dist: 1.35, yaw: -0.4, pitch: 0.6, fov: 36, min: 0.3, max: 4 };
        const up = window.innerHeight > window.innerWidth;
        if (o.view === "cut") return { at: [state.x, -0.005, 0], dist: up ? 0.062 : 0.07, yaw: 1.42, pitch: 0.13, fov: 34, min: 0.035, max: 1 };
        /* low and well back: the tool, the joint ahead and the ridges behind in one look */
        return { at: [state.x - 0.012, 0.012, 0], dist: up ? 0.27 : 0.25, yaw: up ? -0.95 : -0.5, pitch: up ? 0.56 : 0.44, fov: 34, min: 0.08, max: 2.5 };
      },
      dof(p, cam) { return o.view === "far" ? { focus: cam.dist, range: 0.5, amount: 0.006 } : { focus: cam.dist, range: o.view === "cut" ? 0.03 : 0.09, amount: 0.009 }; },
      labels: (p) => {
        const x = state.x;
        if (o.view === "cut") { cutLab[0][0].set(x + 0.005, 0.006, 0); cutLab[1][0].set(x, -0.012, 0.006); cutLab[2][0].set(x, -0.019, -0.012); return cutLab; }
        lab[0][0].set(x, state.y + 0.045, 0.02); lab[1][0].set(x - 0.075, 0.001, 0.004); lab[2][0].set(x - 0.045, 0.002, -RS - 0.002); lab[3][0].set(x + (window.innerHeight > window.innerWidth ? 0.012 : 0.04), 0, 0.012);
        if (o.view === "far" || env.calm) return [lab[0], lab[1]];
        return p > 0.94 ? [[lab[4][0].set(X1, 0.001, 0), 0, lab[4][2]], lab[1]] : lab.slice(0, 4);
      },
    };
    const cutLab = [[V3(), 0, L("Chốt có ren", "Threaded pin")], [V3(), 0, L("Vùng khuấy, vân vòng", "Stir zone, onion rings")], [V3(), 0, L("Vùng ảnh hưởng nhiệt", "Heat-affected zone")]];
    const lab = [[V3(), 0, L("Vai dao và chốt khuấy", "Shoulder and stirring pin")], [V3(), 0, L("Vết bán nguyệt", "Half-moon marks")], [V3(), 0, L("Ba via", "Flash")], [V3(), 0, L("Khe ghép chưa hàn", "Joint not yet welded")], [V3(), 0, L("Lỗ chốt để lại", "Keyhole left by the pin")]];
    P.read = (p, num) => ({
      big: L("Hàn mà kim loại không hề nóng chảy", "A weld in which nothing melts"),
      why: L("Ma sát chỉ làm hợp kim mềm ra, chốt quay khuấy hai mép thành một; không có vũng lỏng nên không rỗ khí, không nứt nóng.", "Friction only softens the alloy and the pin stirs the edges into one; with no liquid there is no porosity and no hot cracking."),
      lines: [
        [L("Mỗi vòng dao tiến", "Advance per turn"), num(pitch() * 1000, 2) + " mm"],
        [L("Tấm dày", "Plate thickness"), num(TH * 1000, 0) + " mm"],
        [L("Đường hàn đã đi", "Welded so far"), num((state.x - X0) * 1000, 0) + " mm"],
        [L("Thời gian cho một mét", "Time for one metre"), num(1000 / o.v, 1) + " min"],
        [L("Giữ được so với tấm: khuấy (đại diện)", "Strength kept: stir (representative)"), Math.round(env.phys.JOINT.fsw * 100) + " %"],
        [L("Hàn chảy cùng hợp kim (đại diện)", "Fusion weld, same alloy (representative)"), Math.round(env.phys.JOINT.fusionAlLi * 100) + " %"],
      ],
    });
    P.controls = () => [
      { type: "opts", label: L("Nhìn", "View"), options: [["work", L("Sát dao", "At the tool")], ["cut", L("Cắt mở", "Cut open")], ["far", L("Cả bàn", "The bench")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } },
      { type: "opts", label: L("Phát nhanh", "Play speed"), options: [[1, L("Đúng thực", "Real time")], [5, L("×5", "×5")]], get: () => o.fast, set: (v) => { o.fast = v; } },
      { type: "range", label: L("Tốc độ quay", "Rotation"), min: 200, max: 800, step: 50, get: () => o.rpm, set: (v) => { o.rpm = v; }, fmt: (v) => v + " rpm" },
      { type: "range", label: L("Tốc độ đi", "Travel"), min: 100, max: 600, step: 25, get: () => o.v, set: (v) => { o.v = v; }, fmt: (v) => v + " mm/min" },
    ];
    P.clock = (p, lang) => (lang === "vi" ? "đã hàn " : "welded ") + Math.round((state.x - X0) * 1000) + " mm";
    return P;
  };

  /* ================================================================ wire arc ================================= */
  M.proc.waam = function (env) {
    const { lib, make, phys } = env, { V3, rig, light, mat, floor, sparks, smoke, flare, withAo } = lib;
    const o = { wfs: 6, travel: 8, fast: 60, view: "work" };
    const back = new T.Scene(), G = rig({ key: [-0.4, 0.72, 0.56], keyC: [0.95, 0.92, 0.88], amb: 0.65 });
    const R = 0.6, W = 0.0072, LH = 0.0025, Y0 = 0.66, N = 100, H = N * LH;
    const fl = floor(G, [[0, 0, 0.85, 0.85, 0.8], [2.1, 0, 0.45, 0.45, 0.7]]); back.add(fl);
    const hall = make("hall", "all", G); hall.position.set(-0.5, 0, -0.5); back.add(hall);
    const table = new T.Group(); back.add(table);
    const post = new T.Mesh(withAo(new T.CylinderGeometry(0.25, 0.32, 0.55, 40)), lib.paint("paint_dark", G)); post.position.y = 0.275; back.add(post);
    const disc = new T.Mesh(withAo(new T.CylinderGeometry(0.75, 0.75, 0.09, 72)), mat({ rig: G, surf: "plain", color: [0.14, 0.135, 0.13], rough: 0.55, metal: 0.8 })); disc.position.y = Y0 - 0.045; table.add(disc);
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, c = new T.Mesh(withAo(new T.BoxGeometry(0.11, 0.035, 0.05)), lib.paint("steel", G)); c.position.set(Math.cos(a) * 0.68, Y0 + 0.017, Math.sin(a) * 0.68); c.rotation.y = -a; table.add(c); }
    /* the ring: its top is a helix, one layer higher each turn. uTurns = turns laid so far */
    const U = { uTurns: { value: 30 }, uArc: { value: 1 } };
    const bead = (top) => mat({
      rig: G, color: [0.3, 0.29, 0.27], rough: 0.42, metal: 1, side: T.DoubleSide, uniforms: U,
      vhead: "uniform float uTurns, uArc; out vec3 vL;",
      vert: `float a = fract(atan(position.z, position.x) / 6.2831853);      /* angle in the ring's own frame */
        float torch = fract(uTurns), behind = fract(torch - a);                /* turns since the torch was here */
        float laid = floor(uTurns) + (behind <= torch ? torch - behind : torch - behind);
        ${top ? `p.y = ${Y0.toFixed(3)} + max(floor(uTurns - a) + 1., 0.) * ${LH} + position.y * ${LH};` : ""}
        vL = vec3(position.x, ${top ? "p.y" : "position.y"}, position.z); vO = vL;`,
      head: "uniform float uTurns, uArc; in vec3 vL;",
      frag: `float a = fract(atan(vL.z, vL.x) / 6.2831853);
        float have = floor(uTurns - a) + 1.;                                     /* layers standing at this angle */
        float lay = (vL.y - ${Y0.toFixed(3)}) / ${LH};
        ${top ? "" : "if (lay > have) discard;"}
        float layer = ${top ? "max(have - 1., 0.)" : "floor(lay)"};
        float age = max(uTurns - (layer + a), 0.);                               /* turns since this bit was molten */
        float st = fbm(vL * 60.), ripple = fract(a * 260. + st * 1.4 + (vL.y * 700.));
        ${top
          ? `float r = (length(vL.xz) - ${R}) / ${W / 2}; N = normalize(N + vec3(vL.x, 0., vL.z) / ${R} * r * .9 + vec3(-vL.z, 0., vL.x) / ${R} * (ripple - .5) * .5);`
          : `float f = fract(lay + .25 * (st - .5)); N = normalize(N + vec3(0., (f - .5) * 1.7, 0.) + vec3(-vL.z, 0., vL.x) / ${R} * (st - .5) * .5); ao *= .7 + .3 * sin(f * 3.14159);`}
        albedo *= .8 + .5 * (st - .3); rough += (st - .5) * .3;
        albedo = tint(albedo, clamp(1500. - 330. * log(1. + age * 9. + (have - 1. - layer) * 1.8), 300., 980.));
        float K = 420. + 1500. * exp(-age * 16.) + 420. * exp(-age * 1.1 - (have - 1. - layer) * .35);
        emit += glow(K) * .8 * uArc;
        if (lay < .02) discard;`,
    });
    const ringMeshes = [];
    for (const r of [R + W / 2, R - W / 2]) {
      const g = new T.CylinderGeometry(r, r, H, 360, 1, true); g.translate(0, Y0 + H / 2, 0);
      if (r < R) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), 0, -n.getZ(i)); }
      const m = new T.Mesh(withAo(g), bead(false)); m.frustumCulled = false; table.add(m); ringMeshes.push(m);
    }
    {
      const g = new T.RingGeometry(R - W / 2, R + W / 2, 1440, 2); g.rotateX(-Math.PI / 2);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, Math.sqrt(Math.max(0, 1 - ((r - R) / (W / 2)) ** 2)) - 0.45); }
      const m = new T.Mesh(withAo(g), bead(true)); m.frustumCulled = false; table.add(m);
    }
    /* the arm: joints solved in its own upright plane */
    const robot = new T.Group(); robot.position.set(2.1, 0, 0); robot.rotation.y = Math.PI; back.add(robot);
    const base = make("robot", "base", G), turret = make("robot", "turret", G), aL = make("robot", "a", G), bL = make("robot", "b", G), wr = make("robot", "w", G), mig = make("robot", "mig", G);
    turret.position.y = 0.45; robot.add(base, turret, aL, bL, wr, mig);
    function reach(tx, ty) {                                  // wire tip to (tx, ty) in the arm's plane, torch upright
      const f = -0.655, c = Math.cos(f), s = Math.sin(f), ex = 0.18 + 0.352, ey = -0.137;
      const wx = tx - (c * ex - s * ey), wy = ty - (s * ex + c * ey), sy = 0.67, L1 = 1.1, L2 = 1.15;
      const d = Math.min(L1 + L2 - 0.001, Math.hypot(wx, wy - sy)), th1 = Math.atan2(wy - sy, wx) + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
      const elx = L1 * Math.cos(th1), ely = sy + L1 * Math.sin(th1);
      aL.position.set(0, sy, 0); aL.rotation.z = th1 - Math.PI / 2;
      bL.position.set(elx, ely, 0); bL.rotation.z = Math.atan2(wy - ely, wx - elx);
      wr.position.set(wx, wy, 0); wr.rotation.z = f;
      mig.position.set(wx + c * 0.18, wy + s * 0.18, 0); mig.rotation.z = f;
    }
    const cab = make("probe", "ut", G); cab.visible = false;
    const man = make("person", "all", G); man.position.set(-0.3, 0, 1.45); man.rotation.y = 3.0; back.add(man);
    const spat = sparks({ n: env.low ? 50 : 150, vel: [0, 0.35, 0], spread: 1.1, life: 0.45, floor: Y0, width: 0.0022, streak: 0.012, gain: 1, seed: 45 });
    const fume = smoke({ n: env.low ? 16 : 44, rig: G, vel: [0, 0.22, 0], spread: 0.05, life: 2.2, size: 0.014, grow: 8, alpha: 0.09, box: [0.01, 0.005, 0.01], col: [0.75, 0.78, 0.85], seed: 47 });
    const star = flare([0.8, 1.15, 2.1], 0.1);
    back.add(spat.mesh, fume.mesh, star.mesh);
    const rate = () => phys.waam({ d: 0.0012, wfs: o.wfs / 60, travel: o.travel / 1000, h: LH, rho: 4430 });
    const layerTime = () => TAU * R / (o.travel / 1000);
    const state = { turns: 30, tip: V3() };
    const P = {
      back, expo: 0.9, bloom: 0.07,
      get dur() { return (N - 4) * layerTime() / o.fast; },
      update(p, dt, t) {
        const turns = 4 + (N - 4) * p, done = p >= 0.999;
        state.turns = turns;
        U.uTurns.value = turns; U.uArc.value = done ? 0 : 1;
        /* the ring turns so that the bead being laid is always under the torch, on the +x side */
        table.rotation.y = fract(turns) * TAU;
        const y = Y0 + (turns) * LH + 0.001, tip = state.tip.set(R, y, 0);
        const lift = done ? 0.18 : 0;
        reach(2.1 - R, y + lift);
        const flick = 0.75 + 0.25 * Math.sin(t * 83) * Math.sin(t * 47 + 1);
        spat.mesh.visible = fume.mesh.visible = star.mesh.visible = !done;
        spat.u.uT.value = t; spat.u.uFrom.value.copy(tip); fume.u.uT.value = t; fume.u.uFrom.value.copy(tip);
        star.u.uAt.value.copy(tip).add(V3(0, 0.006, 0)); star.u.uK.value = flick; star.u.uS.value = 0.11;
        light(G, 0, [R + 0.01, y + 0.07, 0.04], [0.6, 0.75, 1], done ? 0 : 0.09 * flick);
        light(G, 1, [-2, 2.5, 2], [0.8, 0.88, 1], 3);
        light(G, 2, [2.2, 1.2, 1.6], [1, 0.68, 0.38], 2);
        light(G, 3, [0.3, 2.8, -0.6], [1, 0.96, 0.9], 3);
      },
      view() {
        if (o.view === "far") return { at: [0.55, 0.85, 0], dist: 4.6, yaw: 0.4, pitch: 0.3, fov: 36, floor: 0.2, min: 2, max: 9 };
        return { at: [R - 0.02, env.calm ? Y0 + H / 2 : state.tip.y - 0.03, 0], dist: 0.62, yaw: 0.34, pitch: 0.3, fov: 34, floor: 0.2, min: 0.2, max: 4 };
      },
      dof(p, cam) { return o.view === "far" ? { focus: cam.dist, range: 0.8, amount: 0.006 } : { focus: cam.dist, range: 0.12, amount: 0.012 }; },
      labels: () => {
        const y = state.tip.y;
        lab[0][0].set(R + 0.07, y + 0.09, 0); lab[1][0].set(R * Math.cos(0.45) + W, y - 0.045, R * Math.sin(0.45)); lab[2][0].set(0.45, Y0, 0.55);
        return o.view === "far" ? [[lab[3][0].set(1.5, 1.75, 0), 0, lab[3][2]], lab[2]] : lab.slice(0, 3);
      },
    };
    const fract = (x) => x - Math.floor(x);
    const lab = [[V3(), 0, L("Mỏ hàn đứng yên, dây tự cấp", "Torch holds still, wire feeds")], [V3(), 0, L("Mỗi vòng một lớp", "One turn, one layer")], [V3(), 0, L("Bàn xoay", "Turntable")], [V3(), 0, L("Cánh tay sáu trục", "Six axis arm")]];
    P.read = (p, num) => {
      const r = rate(), mass = TAU * R * W * H * 4430;
      return {
        big: L("Đắp nhanh gấp hàng chục lần in trong bột, nhưng thô", "Tens of times faster than powder printing, but rough"),
        why: L("Dây kim loại nóng chảy bằng hồ quang; bề mặt gợn sóng nên còn phải phay lại.", "An arc melts wire; the rippled surface must still be machined."),
        lines: [
          [L("Tốc độ đắp", "Deposition rate"), num(r.rate, 1) + " kg/h"],
          [L("Bề rộng đường đắp", "Bead width"), num(r.width * 1000, 1) + " mm"],
          [L("Một vòng mất", "One turn takes"), num(layerTime() / 60, 1) + " min"],
          [L("Lớp đang đắp", "Layer being laid"), num(Math.floor(state.turns) + 1, 0) + " / " + N],
          [L("Vành titan cao " + num(H * 100, 0) + " cm nặng", "This titanium ring, " + num(H * 100, 0) + " cm tall, weighs"), num(mass, 1) + " kg"],
          [L("Giờ hồ quang cháy", "Hours of arc"), num(N * layerTime() / 3600, 1) + " h"],
        ],
      };
    };
    P.controls = () => [
      { type: "opts", label: L("Nhìn", "View"), options: [["work", L("Sát hồ quang", "At the arc")], ["far", L("Cả ô làm việc", "The whole cell")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } },
      { type: "opts", label: L("Phát nhanh", "Play speed"), options: [[1, L("Đúng thực", "Real time")], [10, L("×10", "×10")], [60, L("×60", "×60")]], get: () => o.fast, set: (v) => { o.fast = v; } },
      { type: "range", label: L("Tốc độ cấp dây", "Wire feed"), min: 3, max: 10, step: 0.5, get: () => o.wfs, set: (v) => { o.wfs = v; }, fmt: (v) => v + " m/min" },
      { type: "range", label: L("Tốc độ đi", "Travel"), min: 4, max: 12, step: 1, get: () => o.travel, set: (v) => { o.travel = v; }, fmt: (v) => v + " mm/s" },
    ];
    P.clock = (p, lang) => (lang === "vi" ? "lớp " : "layer ") + (Math.floor(state.turns) + 1) + " / " + N;
    return P;
  };
})();
