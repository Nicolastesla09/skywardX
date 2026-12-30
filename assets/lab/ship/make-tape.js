/* SKY-229, package E: a robot lays carbon tape on a turning mandrel at 45 degrees, one band at a time, then the next
   ply at minus 45 over it. The roller presses the band down and turns without slipping. */
(function () {
  "use strict";
  const T = window.THREE, M = window.ShipMake;
  const L = (vi, en) => ({ vi, en });
  const TAU = Math.PI * 2;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const fract = (x) => x - Math.floor(x);

  M.proc.tape = function (env) {
    const { lib, make, phys } = env, { V3, rig, light, mat, floor, withAo } = lib;
    const o = { v: 0.5, fast: 4, view: "work" };
    const back = new T.Scene(), G = rig({ key: [0.35, 0.72, 0.6], keyC: [1.15, 1.1, 1.04], amb: 0.85 });
    const R = 0.55, AY = 1.0, LEN = 2.4, NC = 12, BAND = TAU * R / NC / Math.SQRT2, NT = 16, RR = 0.045;
    back.add(floor(G, [[0, 0, 1.6, 0.7, 0.75], [0, -1.6, 1.8, 0.35, 0.6]]));
    const hall = make("hall", "all", G); hall.position.set(0, 0, 0.3); back.add(hall);
    const U = { uCourse: { value: 3 }, uF: { value: 0.5 } };
    const skin = mat({
      rig: G, color: [0.2, 0.17, 0.12], rough: 0.34, metal: 0.55, uniforms: U,
      head: "uniform float uCourse, uF;",
      frag: `float ax = vO.x + ${(LEN / 2).toFixed(2)}, th = atan(vO.z, vO.y);                  /* along the axis, round it */
        float done = -1., across = 0.; vec2 fibre = vec2(1., 0.);
        for (int ply = 0; ply < 2; ply++) {
          float s = ply == 0 ? 1. : -1., u = fract((th + s * ax / ${R}) / 6.2831853) * ${NC}.;
          float c = floor(u), v = fract(u), order = c + float(ply) * ${NC}.;
          if (order < uCourse || (order == uCourse && vO.x + ${(LEN / 2).toFixed(2)} <= uF * ${LEN.toFixed(2)})) { done = float(ply); across = v; fibre = vec2(1., -s); }
        }
        if (done >= 0.) {
          float tow = across * ${NT}., gap = smoothstep(.0, .09, fract(tow)) * (1. - smoothstep(.91, 1., fract(tow)));
          float each = fract(sin(floor(tow) * 91.7 + done * 17.) * 4375.5), edge = smoothstep(0., .03, across) * (1. - smoothstep(.97, 1., across));
          float band = fract(sin(floor(dot(vec2(fract((th + (done < .5 ? 1. : -1.) * ax / ${R}) / 6.2831853) * ${NC}., done), vec2(1., 31.))) * 57.3) * 9631.7);
          float along = dot(vec2(vO.x, th * ${R}), fibre) * .7071, side = dot(vec2(vO.x, th * ${R}), vec2(-fibre.y, fibre.x)) * .7071;
          float fw = fwidth(side), hair = mix(.5, texture(uN, vec3(along * 1.5, side * 70., done)).b, clamp(1.4 - fw * 260., 0., 1.));
          albedo = vec3(.017, .018, .021) * (.45 + .6 * each + .9 * band + .9 * (hair - .5)) * (.35 + .65 * gap) * (.25 + .75 * edge);
          metal = .3; rough = .17 + .1 * each + .14 * band + .2 * (hair - .5);
          /* fibres shine across their length */
          vec3 across3 = normalize(vec3(-fibre.y, 0., 0.) * 1. + vec3(0., -sin(th), cos(th)) * fibre.x);
          N = normalize(N + across3 * ((hair - .5) * .5 + (fract(tow) - .5) * .12 * gap));
        } else {
          float st = fbm(vO * 7.); albedo *= .8 + .45 * st; rough += (st - .5) * .25;
          if (abs(fract(ax / .4) - .5) > .494 || abs(fract(th / 6.2831853 * 8.) - .5) > .497) albedo *= .45;      /* joints of the mould */
        }`,
    });
    const mandrel = new T.Group(); mandrel.position.y = AY; back.add(mandrel);
    const cylx = (r, h, m, seg) => new T.Mesh(withAo(new T.CylinderGeometry(r, r, h, seg || 96, 1).rotateZ(Math.PI / 2)), m);
    mandrel.add(cylx(R, LEN, skin, 160));
    for (const s of [-1, 1]) {
      const cap = cylx(R * 0.93, 0.07, lib.paint("steel", G)); cap.position.x = s * (LEN / 2 + 0.035); mandrel.add(cap);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = cylx(0.022, 0.03, lib.paint("dark", G), 10); b.position.set(s * (LEN / 2 + 0.085), Math.cos(a) * R * 0.75, Math.sin(a) * R * 0.75); mandrel.add(b); }
      const shaft = cylx(0.09, 0.36, lib.paint("steel", G), 32); shaft.position.x = s * (LEN / 2 + 0.24); mandrel.add(shaft);
      const stock = new T.Mesh(withAo(new T.BoxGeometry(0.28, AY + 0.14, 0.5)), lib.paint("paint_blue", G)); stock.position.set(s * (LEN / 2 + 0.52), (AY + 0.14) / 2, 0); back.add(stock);
      const hub = cylx(0.15, 0.05, lib.paint("paint_dark", G), 40); hub.position.set(s * (LEN / 2 + 0.36), AY, 0); back.add(hub);
    }
    for (const z of [-1.25, -1.75]) { const rail = new T.Mesh(withAo(new T.BoxGeometry(4.2, 0.07, 0.09)), lib.paint("steel", G)); rail.position.set(0, 0.035, z); back.add(rail); }
    const cart = new T.Mesh(withAo(new T.BoxGeometry(0.85, 0.09, 0.75)), lib.paint("paint_dark", G)); back.add(cart);
    /* the arm, in its own upright plane, reaching from behind */
    const robot = new T.Group(); robot.rotation.y = -Math.PI / 2; back.add(robot);
    const base = make("robot", "base", G), turret = make("robot", "turret", G), aL = make("robot", "a", G), bL = make("robot", "b", G), wr = make("robot", "w", G);
    turret.position.y = 0.45; robot.add(base, turret, aL, bL, wr);
    const RZ = -1.5, HANG = 0.48;
    function reach(wx, wy) {
      const sy = 0.67, L1 = 1.1, L2 = 1.15, d = Math.min(L1 + L2 - 0.001, Math.hypot(wx, wy - sy)), th1 = Math.atan2(wy - sy, wx) + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
      const ex = L1 * Math.cos(th1), ey = sy + L1 * Math.sin(th1);
      aL.position.set(0, sy, 0); aL.rotation.z = th1 - Math.PI / 2; bL.position.set(ex, ey, 0); bL.rotation.z = Math.atan2(wy - ey, wx - ex); wr.position.set(wx, wy, 0); wr.rotation.z = -Math.PI / 2;
    }
    /* the laying head hangs from the wrist: spools ahead, roller below */
    const headG = new T.Group(), inner = new T.Group(), afp = make("robot", "afp", G), roller = make("robot", "roller", G);
    afp.position.set(-0.3, 0, 0); inner.rotation.z = -Math.PI / 2; inner.add(afp); headG.add(inner, roller); headG.rotation.order = "YXZ"; back.add(headG);
    const WID = BAND / 0.34;
    roller.scale.z = WID; inner.scale.z = WID;
    /* the band of tows coming down from the spools to the roller */
    const feed = (() => {
      const g = new T.PlaneGeometry(1, BAND, 1, 1);
      const m = new T.Mesh(withAo(g), mat({ rig: G, surf: "carbon", color: [0.02, 0.021, 0.025], rough: 0.25, metal: 0.4, side: T.DoubleSide, head: "", frag: `float f = fract((vO.y / ${BAND.toFixed(4)} + .5) * ${NT}.); albedo *= .4 + .6 * smoothstep(0., .12, f) * (1. - smoothstep(.88, 1., f));` }));
      const a = V3(0.15, 0.2, 0), b = V3(0.046, 0.005, 0);
      const d = a.clone().sub(b); g.scale(d.length(), 1, 1); g.rotateX(-Math.PI / 2); g.rotateZ(Math.atan2(d.y, d.x)); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
      return m;
    })();
    headG.add(feed);
    const man = make("person", "all", G); man.position.set(-1.55, 0, 1.15); man.rotation.y = 2.5; back.add(man);
    const man2 = make("person", "all", G); man2.position.set(2.5, 0, -0.6); man2.rotation.y = -1.7; back.add(man2);

    const state = { course: 3, f: 0.5, x: 0, down: true };
    const P = {
      back, expo: 1.0, bloom: 0.035,
      get dur() { return 2 * NC * (LEN * Math.SQRT2 / o.v + 2.5) / o.fast; },
      update(p, dt, t) {
        const all = Math.min(2 * NC - 1e-4, p * 2 * NC), n = Math.floor(all), k = all - n;
        const run = k / 0.82, laying = run < 1, f = Math.min(1, run), back_ = sm(0.82, 1, k);
        const ply = n < NC ? 1 : -1, x = -LEN / 2 + LEN * (laying ? f : 1 - back_);
        const lift = laying ? 0 : Math.sin(back_ * Math.PI) * 0.16 + 0.02;
        state.course = n; state.f = f; state.x = x; state.down = laying;
        U.uCourse.value = n; U.uF.value = f;
        /* the mould turns so the band's centre is under the roller: theta = -rotation at the top */
        const centre = (i, s) => ((i % NC) + 0.5) / NC * TAU - s * (x + LEN / 2) / R;
        let th = centre(n, ply);
        if (!laying) { const n2 = Math.min(2 * NC - 1, n + 1), s2 = n2 < NC ? 1 : -1, a = centre(n, ply), b = centre(n2, s2); let d = b - a; d -= TAU * Math.round(d / TAU); th = a + d * back_; }
        mandrel.rotation.x = -th;
        const top = AY + R + RR + lift;
        headG.position.set(x, top, 0); headG.rotation.y = laying ? ply * Math.PI / 4 : (ply + (((n + 1) < NC ? 1 : -1) - ply) * back_) * Math.PI / 4;
        roller.rotation.z = -(x + LEN / 2) * Math.SQRT2 / RR;
        feed.visible = laying;
        robot.position.set(x, 0, RZ); cart.position.set(x, 0.1, RZ);
        reach(-RZ, top + HANG);
        light(G, 0, [x + 0.35, top + 0.25, 0.45], [1, 0.93, 0.83], 0.16);
        light(G, 1, [-2.2, 2.4, 1.6], [0.78, 0.87, 1], 3);
        light(G, 2, [2.2, 1.4, -0.4], [1, 0.68, 0.38], 1.8);
        light(G, 3, [0.2, 2.9, 0.4], [1, 0.96, 0.9], 2.4);
      },
      view() {
        if (o.view === "far") return { at: [0, 1.05, -0.4], dist: 5.2, yaw: 0.5, pitch: 0.34, fov: 36, floor: 0.2, min: 2.5, max: 9 };
        return { at: [env.calm ? 0 : state.x * 0.92, AY + R - 0.05, 0.03], dist: env.calm ? 2.9 : 1.35, yaw: 0.5, pitch: 0.66, fov: 34, floor: 0.2, min: 0.5, max: 6 };
      },
      dof(p, cam) { return o.view === "far" ? { focus: cam.dist, range: 1, amount: 0.005 } : { focus: cam.dist, range: 0.28, amount: 0.01 }; },
      labels: () => {
        const x = state.x, y = AY + R;
        lab[0][0].set(x, y + 0.045, 0.1); lab[1][0].set(x + 0.14, y + 0.3, 0.14); lab[2][0].set(x - 0.34, y - 0.02, 0.18); lab[3][0].set(LEN / 2 - 0.15, AY + 0.05, R);
        if (o.view === "far") return [[lab[4][0].set(x, 2.5, -0.9), 0, lab[4][2]], lab[3]];
        return lab.slice(0, 4);
      },
    };
    const lab = [[V3(), 0, L("Con lăn ép dải xuống", "Roller presses the band")], [V3(), 0, L("Cuộn dải sợi tẩm sẵn", "Spools of prepreg tape")], [V3(), 0, L("Lớp sợi ±45°", "Plies at ±45°")], [V3(), 0, L("Khuôn quay", "Turning mould")], [V3(), 0, L("Robot chạy trên ray", "Robot on a track")]];
    P.read = (p, num) => {
      const rate = phys.tapeRate(BAND, 0.000135, o.v, 1570), area = TAU * R * LEN, plyKg = area * 0.000135 * 1570;
      return {
        big: L("Đặt sợi đúng hướng chịu lực", "Fibres laid the way the load runs"),
        why: L("Sợi carbon khỏe dọc theo sợi và yếu ngang sợi, nên các lớp đổi hướng nhau.", "Carbon is strong along the fibre and weak across it, so the plies change direction."),
        lines: [
          [L("Bề rộng một dải 16 sợi", "Width of a 16 tow band"), num(BAND * 1000, 0) + " mm"],
          [L("Đang đặt dải", "Laying band"), num(state.course + 1, 0) + " / " + 2 * NC],
          [L("Một lớp nặng", "One ply weighs"), num(plyKg, 2) + " kg"],
          [L("Tốc độ đặt khi lăn", "Rate while the roller is down"), num(rate, 0) + " kg/h"],
          [L("Sau đó", "Afterwards"), env.kit.ctx.lang() === "vi" ? "nung trong nồi hấp" : "cure in an autoclave"],
        ],
      };
    };
    P.controls = () => [
      { type: "opts", label: L("Nhìn", "View"), options: [["work", L("Sát con lăn", "At the roller")], ["far", L("Cả ô làm việc", "The whole cell")]], get: () => o.view, set: (v) => { o.view = v; env.kit.ctx.cut(); } },
      { type: "opts", label: L("Phát nhanh", "Play speed"), options: [[1, L("Đúng thực", "Real time")], [4, L("×4", "×4")], [16, L("×16", "×16")]], get: () => o.fast, set: (v) => { o.fast = v; } },
      { type: "range", label: L("Tốc độ đặt", "Laying speed"), min: 0.1, max: 1, step: 0.05, get: () => o.v, set: (v) => { o.v = v; }, fmt: (v) => v.toFixed(2) + " m/s" },
    ];
    P.clock = (p, lang) => (lang === "vi" ? "dải " : "band ") + (state.course + 1) + " / " + 2 * NC;
    return P;
  };
})();
