/* SKY-229, package E: the two proofs. First an ultrasonic probe walks a weld and its screen shows the echoes; then the
   tank is filled with liquid nitrogen and pressed until the steel yields a little (cold stretching): it stays larger and
   stronger. The stress and strain are the representative curve of make-phys.js; the swelling can be drawn five times. */
(function () {
  "use strict";
  const T = window.THREE, M = window.ShipMake;
  const L = (vi, en) => ({ vi, en });
  const TAU = Math.PI * 2;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const clamp01 = (x) => Math.min(1, Math.max(0, x));

  M.proc.test = function (env) {
    const { lib, make, phys, st } = env, { V3, rig, light, mat, floor, smoke, screen, withAo } = lib;
    const o = { bar: 7, big: 3 };
    const back = new T.Scene(), G = rig({ key: [0.3, 0.72, 0.62], keyC: [1.05, 1.02, 0.98], amb: 0.85 });
    const R = 4.5, TH = 0.004, Y0 = 0.66, HC = 5.5, DH = 2.2, A0 = 0.35, FLAW = 2.62;
    back.add(floor(G, [[0, 0, 0.1, 0.1, 0]], { ring: 4.75, lane: 7.8 }));
    for (const x of [-19, 1, 21]) { const hall = make("hall", "all", G); hall.position.set(x, 0, -1.6); hall.scale.y = 1.35; back.add(hall); }
    back.add(make("test", "all", G));
    const U = { uLevel: { value: 0 }, uFrost: { value: 0 }, uGrow: { value: 0 }, uProbe: { value: -9 } };
    const tankMat = mat({
      rig: G, color: [0.36, 0.355, 0.34], rough: 0.34, metal: 1, uniforms: U,
      vhead: "uniform float uGrow; out float vH;",
      vert: `vH = position.y; float t = clamp((position.y - ${Y0}) / ${HC}, 0., 1.);
        p.xz *= 1. + uGrow / ${R.toFixed(1)} * smoothstep(0., .12, t) * (1. - .8 * smoothstep(.9, 1., t));`,
      head: `uniform float uLevel, uFrost, uProbe; in float vH;
        float grain(vec2 w, float cell){ vec2 g = w / cell; vec3 p = fract(vec3(floor(g).xyx) * .1031); p += dot(p, p.yzx + 33.33); return (fract((p.x + p.y) * p.z) - .5) * clamp(1.6 - length(fwidth(g)), 0., 1.); }`,
      frag: M.share.STEEL + `float a = atan(vO.x, vO.z);
        for (int i = 1; i <= 2; i++) { float d = abs(vH - (${Y0} + float(i) * ${(HC / 3).toFixed(4)}) ); if (d < .012) { albedo *= .7; rough = .45; } else if (d < .03) albedo = tint(albedo, 700.); }
        float vs = abs(a - ${A0}) * ${R.toFixed(1)}; if (vs < .009 && vH < ${(Y0 + HC).toFixed(2)}) { float rip = fract(vH * 260.); albedo *= .75 + .4 * rip; rough = .3; N = normalize(N + vec3(cos(a), 0., -sin(a)) * (vs / .009) * sign(a - ${A0}) * .6); } else if (vs < .03) albedo = tint(albedo, 700.);
        float wet = (1. - smoothstep(.04, .11, length(vec2(vs * .8, vH - uProbe)) + (fbm(vO * 30.) - .5) * .05)); if (uProbe > -8.) { albedo *= 1. - .25 * wet; rough *= 1. - .6 * wet; }   /* couplant */
        /* frost: matt white, fine grained, in soft patches; thinner where the wall is warmer (just under the liquid's
           surface, and over the thicker welds); it ends sharply at the liquid level and is bare steel above */
        vec3 w = vec3(a * ${R.toFixed(1)}, vH, 0.);                                  /* metres along and up the wall */
        float rag = (texture(uN, vO * 1.9).b - .5) * .10 + (texture(uN, vO * 7.).a - .5) * .05;
        float below = smoothstep(.012, -.012, vH - uLevel + rag);
        float patchy = texture(uN, vO * .34 + .2).r * .65 + texture(uN, vO * 1.3).r * .35;
        float thick = uFrost * (.93 - .55 * smoothstep(uLevel - 1.3, uLevel, vH)) + (patchy - .5) * .9;
        float weld = max(1. - smoothstep(.012, .035, vs), max(1. - smoothstep(.012, .035, abs(vH - ${(Y0 + HC / 3).toFixed(4)})), 1. - smoothstep(.012, .035, abs(vH - ${(Y0 + 2 * HC / 3).toFixed(4)}))));
        float ice = below * clamp(thick * 1.45 - .12, 0., 1.) * (1. - .38 * weld);
        float g1 = grain(w.xy, .045), g2 = grain(w.xy + 5.3, .014);
        albedo = mix(albedo, vec3(.57, .61, .66) * (.95 + .22 * g1 + .2 * g2 + .1 * (patchy - .5)), ice); rough = mix(rough, .97, ice); metal = mix(metal, 0., ice);
        N = normalize(N + vec3(g1, g2, grain(w.xy + 9.1, .03)) * .22 * ice);
        /* a few runs of water where the edge is warmest */
        float col = floor(w.x / .23), seed = fract(sin(col * 91.3) * 4375.5), off = (fract(w.x / .23) - .5) * .23 + .03 * sin(vH * 9. + seed * 40.);
        float len = .25 + .9 * fract(seed * 13.7), run = step(.8, seed) * (1. - smoothstep(.006, .016, abs(off))) * smoothstep(uLevel - len, uLevel - len + .08, vH) * step(vH, uLevel + .02) * step(.35, uFrost);
        albedo = mix(albedo, vec3(.16, .19, .23), run * .8); rough = mix(rough, .08, run); metal = mix(metal, .5, run);
        ao *= .6 + .4 * smoothstep(.3, 1.6, vH);`,
    });
    const skin = (g) => { const m = new T.Mesh(withAo(g), tankMat); m.frustumCulled = false; back.add(m); return m; };
    skin(new T.CylinderGeometry(R, R, HC, 180, 30, true).translate(0, Y0 + HC / 2, 0));
    skin(new T.SphereGeometry(R, 96, 20, 0, TAU, 0, Math.PI / 2).scale(1, DH / R, 1).translate(0, Y0 + HC, 0));
    /* the size it had before: three thin red hoops that stay put */
    const red = env.K.mat({ uniforms: {}, depthTest: false, depthWrite: false, transparent: true, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "out vec4 o; void main(){ o = vec4(.75, .04, .02, .75); }" });
    const hoops = new T.Group();                        /* drawn as the old outline seen from the far camera */
    {
      const half = Math.acos(R / 19.5), side = (s_) => { const a = 0.22 + s_ * half; return [R * Math.sin(a), R * Math.cos(a)]; };
      const pts = [], l = side(-1), r = side(1);
      for (let i = 0; i <= 10; i++) pts.push(V3(l[0], Y0 + HC * i / 10, l[1]));
      for (let i = 1; i < 30; i++) { const f = i / 30 * Math.PI, c = Math.cos(f), k = Math.sin(f); pts.push(V3(l[0] * (1 + c) / 2 + r[0] * (1 - c) / 2, Y0 + HC + DH * k, l[1] * (1 + c) / 2 + r[1] * (1 - c) / 2)); }
      for (let i = 10; i >= 0; i--) pts.push(V3(r[0], Y0 + HC * i / 10, r[1]));
      hoops.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, "catmullrom", 0.1), 240, 0.022, 6), red));
    }
    back.add(hoops);
    const fog = smoke({ n: env.low ? 40 : 130, rig: G, vel: [0, -0.55, 0.12], spread: 0.12, life: 3.6, size: 0.26, grow: 3.5, alpha: 0.2, box: [3.4, 0.9, 0.25], col: [1.7, 1.8, 2], seed: 51 });
    const vent = smoke({ n: env.low ? 20 : 60, rig: G, vel: [0.35, 0.5, 0.1], spread: 0.2, life: 2.5, size: 0.14, grow: 6, alpha: 0.2, col: [0.95, 0.98, 1.05], seed: 53 });
    const roll = smoke({ n: env.low ? 40 : 150, rig: G, vel: [0, 0.015, 0.5], spread: 0.16, life: 5, size: 0.34, grow: 3, alpha: 0.3, box: [3.8, 0.08, 0.5], col: [1.8, 1.9, 2.1], seed: 57 });
    back.add(fog.mesh, vent.mesh, roll.mesh);
    const person = (x, z, ry) => { const g = make("person", "all", G); g.position.set(x, 0, z); g.rotation.y = ry; back.add(g); return g; };
    person(-7.4, 3.6, 2.2); person(5.9, 4.2, -2.3);
    const inspector = person(0, 0, 0);
    /* the probe on the wall, and its instrument */
    const out = V3(Math.sin(A0), 0, Math.cos(A0)), tan = V3(Math.cos(A0), 0, -Math.sin(A0)), up = V3(0, 1, 0);
    const probe = make("probe", "ut", G); probe.scale.setScalar(1.6); back.add(probe);
    probe.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(tan, out, tan.clone().cross(out)));
    const scr = screen(512, 384), plot = screen(640, 480);
    const flat = (s) => env.K.mat({ uniforms: { uT: { value: s.t } }, vertexShader: "out vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uT; void main(){ o = vec4(pow(texture(uT, v).rgb, vec3(2.2)) * 1.15, 1.); }" });
    const panel = (s, w, h) => {
      const g = new T.Group();
      g.add(new T.Mesh(withAo(new T.BoxGeometry(w * 1.1, h * 1.14, w * 0.09)), lib.paint("paint_dark", G)));
      const face = new T.Mesh(new T.PlaneGeometry(w, h), flat(s)); face.position.z = w * 0.047; g.add(face);
      back.add(g); return g;
    };
    const inst = panel(scr, 0.28, 0.21), board = panel(plot, 3.4, 2.55);
    inst.rotation.y = A0 + 0.22; inst.rotation.order = "YXZ";
    board.position.set(7.2, 2.9, 3.6); board.rotation.y = 0.15;
    const stand = new T.Mesh(withAo(new T.BoxGeometry(0.1, 1.6, 0.1)), lib.paint("steel", G)); stand.position.set(7.2, 0.8, 3.5); back.add(stand);

    const amp = [];                                     /* the C-scan strip as the probe has walked it */
    const state = { phase: "ut", y: 2.2, p: 0, s: 0, strain: 0, grow: 0, level: 0, yield: phys.COLD.y0, max: 0, drawn: "" };
    function drawScope(y, found) {
      const g = scr.g, W = 512, H = 384;
      g.fillStyle = "#04121a"; g.fillRect(0, 0, W, H);
      g.strokeStyle = "#12374a"; g.lineWidth = 1; for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(i * W / 10, 0); g.lineTo(i * W / 10, 250); g.stroke(); } for (let i = 0; i <= 5; i++) { g.beginPath(); g.moveTo(0, i * 50); g.lineTo(W, i * 50); g.stroke(); }
      /* A-scan: the pulse sent, the far wall, and between them whatever answers early */
      const near = Math.max(0, 1 - Math.abs(y - FLAW) / 0.05);
      g.strokeStyle = "#6dffb0"; g.lineWidth = 3; g.beginPath();
      for (let x = 0; x <= W; x++) {
        const e = (c, h, w) => h * Math.exp(-(((x - c) / w) ** 2));
        const a = e(30, 190, 10) + e(400, 150 * (1 - 0.6 * near), 9) + e(236, 170 * near, 8) + 4 + 4 * Math.abs(Math.sin(x * 1.7 + y * 90) * Math.sin(x * 0.31));
        g[x ? "lineTo" : "moveTo"](x, 235 - a * (0.75 + 0.25 * Math.cos(x * 1.25)));
      }
      g.stroke();
      for (let i = 0; i < 128; i++) { const v = amp[i]; if (v == null) continue; g.fillStyle = v > 0.1 ? "rgb(255," + Math.round(220 - 180 * v) + ",40)" : "rgb(20,90,150)"; g.fillRect(i * 4, 268, 4, 70); }
      g.fillStyle = "#bfe8ff"; g.font = "bold 30px system-ui, sans-serif"; g.fillText(st.lang === "en" ? (found ? "POROSITY" : "scanning weld") : (found ? "CÓ RỖ KHÍ" : "đang dò mối hàn"), 14, 372);
      scr.t.needsUpdate = true;
    }
    function drawPlot() {
      const g = plot.g, W = 640, H = 480, X = (e) => 70 + e / 0.14 * 540, Y = (s) => 410 - s / 1200e6 * 370;
      g.fillStyle = "#0b1016"; g.fillRect(0, 0, W, H);
      g.strokeStyle = "#26323f"; g.lineWidth = 1; g.fillStyle = "#8fa2b5"; g.font = "22px system-ui, sans-serif";
      for (let s = 0; s <= 1200; s += 300) { g.beginPath(); g.moveTo(70, Y(s * 1e6)); g.lineTo(610, Y(s * 1e6)); g.stroke(); g.fillText(String(s), 14, Y(s * 1e6) + 7); }
      g.fillText("MPa", 14, 28); g.fillText(st.lang === "en" ? "strain %" : "biến dạng %", 460, 462);
      g.font = "bold 28px system-ui, sans-serif"; for (let e = 0; e <= 12; e += 4) g.fillText(String(e), X(e / 100) - 6, 438);
      g.strokeStyle = "#4b6074"; g.lineWidth = 3; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(phys.COLD.y0 / phys.COLD.E), Y(phys.COLD.y0));
      for (let i = 0; i <= 60; i++) { const s = phys.COLD.y0 + i / 60 * 750e6; g.lineTo(X(s / phys.COLD.E + phys.hoopStrain(s)), Y(s)); } g.stroke();
      /* the path walked: up the curve, then straight down the elastic slope */
      const ep = phys.hoopStrain(state.max);
      g.strokeStyle = "#ffb13d"; g.lineWidth = 6; g.beginPath(); g.moveTo(X(0), Y(0));
      const top = state.max; if (top > phys.COLD.y0) { g.lineTo(X(phys.COLD.y0 / phys.COLD.E), Y(phys.COLD.y0)); for (let i = 1; i <= 40; i++) { const s = phys.COLD.y0 + (top - phys.COLD.y0) * i / 40; g.lineTo(X(s / phys.COLD.E + phys.hoopStrain(s)), Y(s)); } }
      g.lineTo(X(ep + state.s / phys.COLD.E), Y(state.s)); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(X(ep + state.s / phys.COLD.E), Y(state.s), 10, 0, TAU); g.fill();
      if (top > phys.COLD.y0) { g.setLineDash([8, 8]); g.strokeStyle = "#6dffb0"; g.lineWidth = 3; g.beginPath(); g.moveTo(70, Y(state.yield)); g.lineTo(610, Y(state.yield)); g.stroke(); g.setLineDash([]); g.fillStyle = "#6dffb0"; g.font = "bold 24px system-ui, sans-serif"; g.fillText((st.lang === "en" ? "new yield " : "chảy mới ") + Math.round(state.yield / 1e6), 340, Y(state.yield) - 12); }
      plot.t.needsUpdate = true;
    }
    let maxSeen = 0;
    const P = {
      back, get expo() { return state.phase === "ut" ? 0.95 : 0.78; }, bloom: 0.035, dur: 56,
      update(p, dt, t) {
        const ut = p < 0.3;
        state.phase = ut ? "ut" : p < 0.52 ? "fill" : p < 0.74 ? "up" : p < 0.86 ? "hold" : "down";
        /* probe walks up the seam */
        const y = 2.25 + clamp01(p / 0.27) * 0.62;
        state.y = y;
        const found = y >= FLAW - 0.03;
        probe.visible = inst.visible = inspector.visible = ut; U.uProbe.value = ut ? y : -9;
        const onWall = out.clone().multiplyScalar(R).setY(y).addScaledVector(tan, -0.075);
        probe.position.copy(onWall).addScaledVector(up, 0.003 * Math.sin(t * 9));
        inst.position.copy(out).multiplyScalar(R + 0.16).addScaledVector(tan, 0.22).setY(y + 0.07);
        inspector.position.copy(out).multiplyScalar(R + 0.62).addScaledVector(tan, -0.55); inspector.position.y = 1.0; inspector.rotation.y = A0 + Math.PI - 0.6;
        inspector.visible = false;
        if (ut) {
          amp.length = 0; for (let i = 0; i < 128 && 2.25 + i / 127 * 0.62 <= y; i++) amp[i] = Math.max(0, 1 - Math.abs(2.25 + i / 127 * 0.62 - FLAW) / 0.04);
          const key = "u" + y.toFixed(3) + st.lang; if (key !== state.drawn) { drawScope(y, found); state.drawn = key; }
        }
        /* fill, press, hold, let go */
        const level = sm(0.32, 0.5, p), press = p < 0.52 ? 0 : p < 0.74 ? sm(0.52, 0.74, p) : p < 0.86 ? 1 : 1 - sm(0.86, 0.97, p);
        const bar = o.bar * press, s = bar * 1e5 * R / TH;
        const top = p < 0.52 ? 0 : o.bar * 1e5 * R / TH * (p < 0.74 ? press : 1);
        maxSeen = top; state.max = maxSeen; state.s = s; state.p = bar; state.level = level;
        state.strain = phys.hoopStrain(state.max) + s / phys.COLD.E;
        state.yield = Math.max(phys.COLD.y0, state.max);
        state.grow = R * state.strain;
        U.uLevel.value = Y0 - 0.4 + level * (HC + DH + 0.6); U.uFrost.value = sm(0.31, 0.42, p); U.uGrow.value = state.grow * o.big;
        /* a tall screen has no room beside the tank: the graph stands in front of it */
        const tall = window.innerHeight > window.innerWidth;
        board.position.set(tall ? 2.2 : 7.2, tall ? 1.5 : 2.9, tall ? 7 : 3.6); stand.position.set(board.position.x, 0.8, board.position.z - 0.1); board.scale.setScalar(tall ? 0.8 : 1);
        board.visible = !ut; stand.visible = !ut; hoops.visible = !ut;
        if (!ut) { const key = "p" + Math.round(state.s / 1e6) + "|" + Math.round(state.max / 1e6) + st.lang; if (key !== state.drawn) { drawPlot(); state.drawn = key; } }
        fog.mesh.visible = p > 0.34; fog.u.uT.value = t; fog.u.uFrom.value.set(0.4, 2.5, R + state.grow * o.big + 0.4); roll.mesh.visible = fog.mesh.visible; roll.u.uT.value = t; roll.u.uFrom.value.set(0.5, 0.3, R + state.grow * o.big + 0.7);
        vent.mesh.visible = (p > 0.34 && p < 0.52) || p > 0.87; vent.u.uT.value = t; vent.u.uFrom.value.set(0.2, Y0 + HC + DH + 0.05, 0);
        light(G, 0, ut ? onWall.clone().addScaledVector(out, 0.3).addScaledVector(up, 0.2) : V3(4, 1.2, 6.5), ut ? [1, 0.93, 0.83] : [1, 0.7, 0.4], ut ? 0.12 : 5);
        light(G, 1, [-7, 7, 7], [0.8, 0.89, 1], 22);
        light(G, 2, [8, 3, 1], [1, 0.68, 0.38], 9);
        light(G, 3, [1, 10, 3], [1, 0.96, 0.9], 16);
      },
      view(p) {
        if (p < 0.3) return { at: out.clone().multiplyScalar(R).addScaledVector(tan, 0.04).setY(state.y).toArray(), dist: 0.95, yaw: A0 - 0.28, pitch: 0.12, fov: 34, floor: 0.3, min: 0.4, max: 6 };
        return { at: [0.9, 3.1, 1], dist: 19.5, yaw: 0.22, pitch: 0.27, fov: 36, floor: 0.3, min: 8, max: 34 };
      },
      dof(p, cam) { return p < 0.3 ? { focus: cam.dist, range: 0.16, amount: 0.012 } : { focus: cam.dist, range: 6, amount: 0.004 }; },
      labels: (p) => {
        const set = (i, v, s) => { lab[i][0].copy(v); lab[i][2] = s; return lab[i]; };
        if (p < 0.3) return [set(0, probe.position.clone().addScaledVector(out, 0.09), L("Đầu dò siêu âm", "Ultrasonic probe")), set(1, inst.position.clone().addScaledVector(up, 0.15), L("Màn hiện tiếng vọng", "Echo screen")), set(2, out.clone().multiplyScalar(R).setY(state.y - 0.16), L("Mối hàn dọc", "Vertical seam"))];
        const list = [set(0, board.position.clone().setY(board.position.y + 1.5 * board.scale.y), L("Đường ứng suất, biến dạng", "Stress and strain"))];
        if (p > 0.36) list.push(set(1, V3(-1.6, Math.min(U.uLevel.value, 5.6), R * 0.94), L("Sương giá theo mức nitơ lỏng", "Frost up to the liquid nitrogen")));
        if (p > 0.55) list.push(set(2, V3(3.2, Y0 + HC * 0.75, R * 0.72), o.big > 1 ? L("Phồng vẽ to 3 lần, vạch đỏ là cỡ cũ", "Swell drawn 3 times, red is the old size") : L("Vòng đỏ là cỡ cũ", "Red is the old size")));
        return list;
      },
    };
    const lab = [[V3(), 0, L("", "")], [V3(), 0, L("", "")], [V3(), 0, L("", "")]];
    P.read = (p, num) => {
      if (state.phase === "ut") return {
        big: state.y >= FLAW - 0.03 ? L("Siêu âm thấy một chỗ rỗ trong mối hàn", "Ultrasound finds a pore inside the weld") : L("Không nhìn được vào trong thép, nên nghe tiếng vọng", "Nobody can look into steel, so one listens for echoes"),
        why: L("Xung siêu âm gặp chỗ rỗng thì dội về sớm hơn đáy tấm; chỗ lỗi được mài ra, hàn lại và dò lại. Tia X cũng làm việc này.", "A pulse meeting a void returns sooner than from the far face; the flaw is ground out, rewelded and checked again. X-rays do the same job."),
        lines: [[L("Vận tốc âm trong thép (đại diện)", "Speed of sound in steel (representative)"), "5 900 m/s"], [L("Đã dò", "Scanned"), num((state.y - 2.25) * 1000, 0) + " mm"], [L("Thành dày", "Wall"), num(TH * 1000, 0) + " mm"]],
      };
      return {
        big: state.max > phys.COLD.y0 * 1.02 ? L("Kéo quá điểm chảy khi lạnh, thép khỏe lên", "Stretched past yield while cold, the steel gets stronger") : L("Thử áp lạnh: đầy nitơ lỏng rồi nén", "Cold proof test: fill with liquid nitrogen, then press"),
        why: L("Ở nhiệt độ rất thấp, thép austenit bị kéo sẽ chuyển dần sang cấu trúc cứng hơn; thả ra, giới hạn chảy mới bằng mức đã kéo.", "Very cold, a stretched austenitic steel turns partly into a harder structure; unloaded, it now yields only at the level it was taken to."),
        lines: [
          [L("Áp suất", "Pressure"), num(state.p, 1) + " bar"],
          [L("Ứng suất vòng, pR/t", "Hoop stress, pR/t"), num(state.s / 1e6, 0) + " MPa"],
          [L("Giới hạn chảy bây giờ (đường đại diện)", "Yield now (representative curve)"), num(state.yield / 1e6, 0) + " MPa"],
          [L("Bán kính lớn thêm", "Radius grown by"), num(state.grow * 1000, 0) + " mm"],
          [L("Nhiệt độ nitơ lỏng", "Liquid nitrogen"), "−196 °C"],
        ],
      };
    };
    P.controls = () => [
      { type: "range", label: L("Áp suất thử lớn nhất", "Highest test pressure"), min: 4, max: 9, step: 0.5, get: () => o.bar, set: (v) => { o.bar = v; }, fmt: (v) => v.toFixed(1) + " bar" },
      { type: "opts", label: L("Độ phồng vẽ", "Swelling drawn"), options: [[3, L("To 3 lần", "3 times")], [1, L("Đúng cỡ", "True size")]], get: () => o.big, set: (v) => { o.big = v; } },
    ];
    P.clock = (p, lang) => { const vi = lang === "vi"; return state.phase === "ut" ? (vi ? "dò siêu âm" : "ultrasound") : state.phase === "fill" ? (vi ? "nạp nitơ " : "filling ") + Math.round(state.level * 100) + " %" : state.p.toFixed(1) + " bar"; };
    return P;
  };
})();
