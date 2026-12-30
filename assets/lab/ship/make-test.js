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
    const { lib, make, phys, st } = env, { V3, rig, light, mat, floor, smoke, withAo } = lib;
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
        /* the probe on the wall, and its instrument */
    const out = V3(Math.sin(A0), 0, Math.cos(A0)), tan = V3(Math.cos(A0), 0, -Math.sin(A0)), up = V3(0, 1, 0);
    const probe = make("probe", "ut", G); probe.scale.setScalar(1.6); back.add(probe);
    probe.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(tan, out, tan.clone().cross(out)));
    /* ---- the instrument's screen and the curve ----
       a flat canvas over the picture: it keeps its pixels on a phone, whatever the lens does */
    const cv = document.createElement("canvas"); cv.id = "ship-chart-make"; cv.setAttribute("role", "img");
    cv.style.cssText = "position:fixed;z-index:2;pointer-events:none;border-radius:10px;background:rgba(8,11,18,.92);box-shadow:0 0 0 1px rgba(255,255,255,.12),0 10px 30px rgba(0,0,0,.45)";
    const g = cv.getContext("2d"), F = (px, bold) => (bold ? "600 " : "") + px + "px system-ui, sans-serif";
    let CW = 300, CH = 190, shift = [0, 0];
    const rectOf = (id) => { const e = document.getElementById(id); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? r : null; };
    /* where the chart goes in the free part of the screen, and how far (px) the subject must step aside for it */
    function place() {
      const w = window.innerWidth, h = window.innerHeight, tall = h > w, panel = rectOf("panel"), right = tall || !panel ? w : panel.left, bottom = tall && panel ? panel.top : h, top = 56;
      let x, y;
      if (tall) { CW = w - 16; CH = Math.round(Math.max(150, Math.min(210, (bottom - top) * 0.46))); x = 8; y = top; shift = [0, CH * 0.75]; }
      else if (h < 500) { CW = Math.round(Math.min(250, right * 0.48)); CH = Math.round(Math.min(200, bottom - top - 8)); x = 8; y = top; shift = [CW * 0.8, 10]; }
      else { CW = Math.round(Math.min(440, right * 0.4)); CH = Math.round(CW * 0.66); x = right - CW - 16; y = Math.round((h - CH) / 2); shift = [-CW * 0.35, 0]; }
      cv.style.left = x + "px"; cv.style.top = y + "px"; cv.style.width = CW + "px"; cv.style.height = CH + "px";
    }
    const amp = [];                                     /* the C-scan strip as the probe has walked it */
    const state = { phase: "ut", y: 2.2, p: 0, s: 0, strain: 0, grow: 0, level: 0, yield: phys.COLD.y0, max: 0, drawn: "" };
    function begin() {
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(CW * dpr) || cv.height !== Math.round(CH * dpr)) { cv.width = Math.round(CW * dpr); cv.height = Math.round(CH * dpr); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, CW, CH); g.textAlign = "left"; g.textBaseline = "alphabetic";
    }
    function drawScope(y, found) {
      const vi = env.kit.ctx.lang() !== "en", base = CH - 64, sx = (CW - 20) / 512, sy = (base - 30) / 235;
      begin();
      g.font = F(13, true); g.fillStyle = "#ffe8b5"; g.fillText(vi ? "Tiếng vọng tại đầu dò" : "Echoes at the probe", 10, 19, CW - 20);
      g.strokeStyle = "rgba(160,180,210,.18)"; g.lineWidth = 1; for (let i = 0; i <= 8; i++) { const x = 10 + i * (CW - 20) / 8; g.beginPath(); g.moveTo(x, 28); g.lineTo(x, base); g.stroke(); }
      /* A-scan: the pulse sent, the far wall, and between them whatever answers early */
      const near = Math.max(0, 1 - Math.abs(y - FLAW) / 0.05);
      g.strokeStyle = "#6dffb0"; g.lineWidth = 1.5; g.lineJoin = "round"; g.beginPath();
      for (let x = 0; x <= 512; x += 2) {
        const e = (c, h, w) => h * Math.exp(-(((x - c) / w) ** 2));
        const a = e(30, 190, 10) + e(400, 150 * (1 - 0.6 * near), 9) + e(236, 170 * near, 8) + 4 + 4 * Math.abs(Math.sin(x * 1.7 + y * 90) * Math.sin(x * 0.31));
        g[x ? "lineTo" : "moveTo"](10 + x * sx, base - a * (0.75 + 0.25 * Math.cos(x * 1.25)) * sy);
      }
      g.stroke();
      g.font = F(11); g.fillStyle = "#b9c6dc";
      g.fillText(vi ? "xung phát" : "pulse", 10, base + 14); g.textAlign = "right"; g.fillText(vi ? "đáy tấm" : "far face", 10 + 440 * sx, base + 14);
      if (found) { g.textAlign = "center"; g.fillStyle = "#ffb13d"; g.fillText(vi ? "chỗ rỗ" : "pore", 10 + 236 * sx, base + 14); }
      /* C-scan: the seam as far as it has been walked */
      for (let i = 0; i < 128; i++) { const v = amp[i]; if (v == null) continue; g.fillStyle = v > 0.1 ? "rgb(255," + Math.round(220 - 180 * v) + ",40)" : "rgb(30,105,170)"; g.fillRect(10 + i * (CW - 20) / 128, base + 22, (CW - 20) / 128 + 0.5, 18); }
      g.textAlign = "left"; g.font = F(13, true); g.fillStyle = found ? "#ffb13d" : "#bfe8ff";
      g.fillText(vi ? (found ? "Có rỗ khí trong mối hàn" : "Đang dò dọc mối hàn") : found ? "Porosity in the weld" : "Scanning along the weld", 10, CH - 8, CW - 20);
      cv.setAttribute("aria-label", found ? (vi ? "Có rỗ khí" : "Porosity") : vi ? "Đang dò" : "Scanning");
    }
    function drawPlot() {
      const vi = env.kit.ctx.lang() !== "en", X = (e) => 40 + e / 0.14 * (CW - 52), Y = (s) => CH - 36 - s / 1200e6 * (CH - 82);
      begin();
      const title = vi ? "Ứng suất và biến dạng, 77 K" : "Stress against strain, 77 K";
      g.font = F(13, true); g.fillStyle = "#ffe8b5"; g.fillText(title, 10, 19, CW - 20);
      g.font = F(11); g.fillStyle = "#b9c6dc"; g.fillText("MPa", 10, 35); g.textAlign = "right"; g.fillText(vi ? "biến dạng, %" : "strain, %", CW - 10, CH - 7);
      g.strokeStyle = "rgba(160,180,210,.2)"; g.lineWidth = 1;
      for (let s = 0; s <= 1200; s += 300) { g.beginPath(); g.moveTo(40, Y(s * 1e6)); g.lineTo(CW - 12, Y(s * 1e6)); g.stroke(); g.fillText(String(s), 35, Y(s * 1e6) + 4); }
      g.textAlign = "center"; for (let e = 0; e <= 12; e += 4) g.fillText(String(e), X(e / 100), CH - 22);
      g.lineJoin = g.lineCap = "round";
      g.strokeStyle = "#7c93aa"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(phys.COLD.y0 / phys.COLD.E), Y(phys.COLD.y0));
      for (let i = 0; i <= 60; i++) { const s = phys.COLD.y0 + i / 60 * 750e6; g.lineTo(X(s / phys.COLD.E + phys.hoopStrain(s)), Y(s)); } g.stroke();
      /* the path walked: up the curve, then straight down the elastic slope */
      const ep = phys.hoopStrain(state.max), top = state.max;
      g.strokeStyle = "#ffb13d"; g.lineWidth = 3; g.beginPath(); g.moveTo(X(0), Y(0));
      if (top > phys.COLD.y0) { g.lineTo(X(phys.COLD.y0 / phys.COLD.E), Y(phys.COLD.y0)); for (let i = 1; i <= 40; i++) { const s = phys.COLD.y0 + (top - phys.COLD.y0) * i / 40; g.lineTo(X(s / phys.COLD.E + phys.hoopStrain(s)), Y(s)); } }
      g.lineTo(X(ep + state.s / phys.COLD.E), Y(state.s)); g.stroke();
      g.fillStyle = "#fff"; g.beginPath(); g.arc(X(ep + state.s / phys.COLD.E), Y(state.s), 5, 0, TAU); g.fill();
      if (top > phys.COLD.y0) {
        g.setLineDash([5, 5]); g.strokeStyle = "#6dffb0"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(40, Y(state.yield)); g.lineTo(CW - 12, Y(state.yield)); g.stroke(); g.setLineDash([]);
        g.textAlign = "right"; g.font = F(12, true); g.fillStyle = "#6dffb0"; g.fillText((vi ? "giới hạn chảy mới " : "new yield ") + Math.round(state.yield / 1e6) + " MPa", CW - 12, Y(state.yield) - 7);
      }
      cv.setAttribute("aria-label", title);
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
        probe.visible = ut; U.uProbe.value = ut ? y : -9;
        const onWall = out.clone().multiplyScalar(R).setY(y).addScaledVector(tan, -0.075);
        probe.position.copy(onWall).addScaledVector(up, 0.003 * Math.sin(t * 9));
        place();
        if (ut) {
          amp.length = 0; for (let i = 0; i < 128 && 2.25 + i / 127 * 0.62 <= y; i++) amp[i] = Math.max(0, 1 - Math.abs(2.25 + i / 127 * 0.62 - FLAW) / 0.04);
        }
        /* fill, press, hold, let go */
        const level = sm(0.32, 0.5, p), press = p < 0.52 ? 0 : p < 0.74 ? sm(0.52, 0.74, p) : p < 0.86 ? 1 : 1 - sm(0.86, 0.97, p);
        const bar = o.bar * press, s = bar * 1e5 * R / TH;
        const top = p < 0.52 ? 0 : o.bar * 1e5 * R / TH * (p < 0.74 ? press : 1);
        maxSeen = top; state.max = maxSeen; state.s = s; state.p = bar; state.level = level;
        state.strain = phys.hoopStrain(state.max) + s / phys.COLD.E;
        state.yield = Math.max(phys.COLD.y0, state.max);
        state.grow = R * state.strain;
        const key = (ut ? "u" + y.toFixed(3) : "p" + Math.round(state.s / 1e6) + "|" + Math.round(state.max / 1e6)) + env.kit.ctx.lang() + "|" + CW + "x" + CH;
        if (key !== state.drawn) { if (ut) drawScope(y, found); else drawPlot(); state.drawn = key; }
        if (!cv.isConnected) document.body.appendChild(cv);
        U.uLevel.value = Y0 - 0.4 + level * (HC + DH + 0.6); U.uFrost.value = sm(0.31, 0.42, p); U.uGrow.value = state.grow * o.big;
        hoops.visible = !ut;
        fog.mesh.visible = p > 0.34; fog.u.uT.value = t; fog.u.uFrom.value.set(0.4, 2.5, R + state.grow * o.big + 0.4); roll.mesh.visible = fog.mesh.visible; roll.u.uT.value = t; roll.u.uFrom.value.set(0.5, 0.3, R + state.grow * o.big + 0.7);
        vent.mesh.visible = (p > 0.34 && p < 0.52) || p > 0.87; vent.u.uT.value = t; vent.u.uFrom.value.set(0.2, Y0 + HC + DH + 0.05, 0);
        light(G, 0, ut ? onWall.clone().addScaledVector(out, 0.3).addScaledVector(up, 0.2) : V3(4, 1.2, 6.5), ut ? [1, 0.93, 0.83] : [1, 0.7, 0.4], ut ? 0.12 : 5);
        light(G, 1, [-7, 7, 7], [0.8, 0.89, 1], 22);
        light(G, 2, [8, 3, 1], [1, 0.68, 0.38], 9);
        light(G, 3, [1, 10, 3], [1, 0.96, 0.9], 16);
      },
      hide() { cv.remove(); state.drawn = ""; },
      view(p) {
        /* step the subject aside from the chart: a shift of so many pixels, turned into metres at the eye's distance */
        const h = window.innerHeight, tall = h > window.innerWidth, aside = (at, dist, yaw) => {
          const m = dist * (tall ? 1.55 : 1) * 2 * Math.tan((tall ? 42.5 : 35) * Math.PI / 360) / h;
          return [at[0] - Math.cos(yaw) * shift[0] * m, at[1] + shift[1] * m, at[2] + Math.sin(yaw) * shift[0] * m];
        };
        if (p < 0.3) return { at: aside(out.clone().multiplyScalar(R).addScaledVector(tan, 0.04).setY(env.calm ? 2.55 : state.y).toArray(), env.calm ? 1.5 : 0.95, A0 - 0.28), dist: env.calm ? 1.5 : 0.95, yaw: A0 - 0.28, pitch: 0.12, fov: 34, floor: 0.3, min: 0.4, max: 6 };
        return { at: aside([0.9, 3.1, 1], 19.5, 0.22), dist: 19.5, yaw: 0.22, pitch: 0.27, fov: 36, floor: 0.3, min: 8, max: 34 };
      },
      dof(p, cam) { return p < 0.3 ? { focus: cam.dist, range: 0.16, amount: 0.012 } : { focus: cam.dist, range: 6, amount: 0.004 }; },
      labels: (p) => {
        const set = (i, v, s) => { lab[i][0].copy(v); lab[i][2] = s; return lab[i]; };
        if (p < 0.3) return [set(0, probe.position.clone().addScaledVector(out, 0.09), L("Đầu dò siêu âm", "Ultrasonic probe")), set(1, out.clone().multiplyScalar(R).setY(state.y - 0.16), L("Mối hàn dọc", "Vertical seam"))];
        const list = [];
        if (p > 0.36) list.push(set(0, V3(-1.6, Math.min(U.uLevel.value, 5.6), R * 0.94), L("Sương giá theo mức nitơ lỏng", "Frost up to the liquid nitrogen")));
        if (p > 0.55) list.push(set(1, V3(3.2, Y0 + HC * 0.75, R * 0.72), o.big > 1 ? L("Phồng vẽ to 3 lần, vạch đỏ là cỡ cũ", "Swell drawn 3 times, red is the old size") : L("Vòng đỏ là cỡ cũ", "Red is the old size")));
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
