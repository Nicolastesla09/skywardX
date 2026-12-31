/* SKY-200: Relativistic gravity scenes.
   1) hole: a star torn apart by a black hole (assets/lab/tide.js).
   2) worm: Morris–Thorne traversable wormhole (hypothesis) with BOTH 3D spherical lensing portal
      AND textbook Flamm/Morris–Thorne curved spacetime embedding diagram + bent light-ray geodesics. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, P = window.LabPhysics, FX = window.LabFX;
  const L = (vi, en) => ({ vi, en }), D2R = Math.PI / 180;
  const RAY = "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); d = p.xyz / p.w; gl_Position = vec4(position.xy, 0., 1.); }";
  /* the real sky in a direction: the Milky Way picture plus the catalogue stars, seam-safe */
  const FAR = `uniform sampler2D uSky, uStar; uniform mat3 uTurn;
      vec3 farB(vec3 dir, float band, float lo, float hi){
        vec3 n = uTurn * normalize(dir);
        vec2 c = vec2(.5 + atan(n.z, n.x) * .15915494, .5 + asin(clamp(n.y, -1., 1.)) * .31830989);
        vec2 c2 = vec2(fract(c.x + .5) - .5, c.y), dx = dFdx(c), dy = dFdy(c), ex = dFdx(c2), ey = dFdy(c2);
        if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
        float l = max(length(dx), length(dy)), w = clamp(l, lo, hi);
        if (l < 1e-7) { dx = vec2(w, 0.); dy = vec2(0., w); } else { dx *= w / l; dy *= w / l; }
        vec3 m = textureGrad(uSky, c, dx, dy).rgb, st = textureLod(uStar, c, 0.).rgb;
        return max(m * m * .22 - .0024, 0.) * .55 * band + st * st * 1.9;
      }
      vec3 far(vec3 dir, float band){ return farB(dir, band, 0., .004); }
`;
  const quad = (u, fs) => {
    const m = K.full(K.mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: RAY, fragmentShader: "in vec3 d; out vec4 o;" + fs }));
    m.renderOrder = -20; return m;
  };

  /* the real sky behind the hole: how to turn a direction in the scene into J2000 equatorial coordinates, so that
     the hole is first seen against a field of stars far from the galactic plane (a lensed bright band would draw rings
     round it that read as a fault) */
  function skyTurn() {
    const eq = (ra, dec) => new T.Vector3(Math.cos(dec) * Math.cos(ra), Math.sin(dec), -Math.cos(dec) * Math.sin(ra));
    const pole = eq(192.859 * D2R, 27.128 * D2R), centre = eq(266.405 * D2R, -28.936 * D2R);
    const galY = pole.clone().cross(centre);
    const at = (l, b) => centre.clone().multiplyScalar(Math.cos(b) * Math.cos(l)).addScaledVector(galY, Math.cos(b) * Math.sin(l)).addScaledVector(pole, Math.sin(b));
    // the first view: from yaw 2.05, pitch 0.34, looking at the hole
    const f = new T.Vector3(-Math.sin(2.05) * Math.cos(0.34), -Math.sin(0.34), -Math.cos(2.05) * Math.cos(0.34)).normalize();
    const r = f.clone().cross(new T.Vector3(0, 1, 0)).normalize(), up = r.clone().cross(f);
    const tilt = 0.42, f2 = at(75 * D2R, -64 * D2R), r0 = f2.clone().cross(pole).normalize(), u0 = r0.clone().cross(f2);
    const r2 = r0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(u0, -Math.sin(tilt));
    const u2 = u0.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(r0, Math.sin(tilt));
    const scene = new T.Matrix4().makeBasis(r, up, f), sky = new T.Matrix4().makeBasis(r2, u2, f2);
    return new T.Matrix3().setFromMatrix4(sky.multiply(scene.transpose()));
  }
  /* the catalogue stars painted once onto a whole-sky picture (square root of the light), so that rays can be bent to them */
  let starPic = null;
  function starSky(width) {
    return starPic || (starPic = (async () => {
      const W = width, H = W / 2, px = new Uint8Array(W * H * 4);
      const get = (u) => fetch(u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      const sets = await Promise.all([get("./assets/stars/hip7.bin"), window.SkyPacks.fetch("./assets/films/data/hd/sky_faint.bin").then((r) => r.arrayBuffer()).catch(() => null)]);
      for (const buf of sets) {
        if (!buf) continue;
        const d = new DataView(buf), n = d.getUint32(4, true);
        for (let i = 0, o = 8; i < n; i++, o += 8) {
          const ra = (d.getInt16(o, true) / 100 + 180) / 360, dec = d.getInt16(o + 2, true) / 100 / 180, mag = d.getInt16(o + 4, true) / 1000, bv = d.getInt16(o + 6, true) / 1000;
          const col = K.hot(4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)));
          const light = Math.min(1.6, 0.85 * Math.pow(10, -0.27 * (mag - 2)));
          const x = ((0.5 - ra) % 1 + 1) % 1 * W - 0.5, y = (0.5 + dec) * H - 0.5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
          for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
            const w = (a ? fx : 1 - fx) * (b ? fy : 1 - fy), k = ((Math.min(H - 1, Math.max(0, y0 + b))) * W + ((x0 + a + W) % W)) * 4;
            for (let c = 0; c < 3; c++) { const old = (px[k + c] / 255) ** 2; px[k + c] = Math.round(255 * Math.sqrt(Math.min(1, old + col[c] * light * w))); }
            px[k + 3] = 255;
          }
        }
      }
      const t = new T.DataTexture(px, W, H, T.RGBAFormat);
      t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
      return t;
    })());
  }

  /* SKY-250: the star torn apart by the hole is its own module, assets/lab/tide.js */
  function buildHole(ctx) { return window.LabTide.build(ctx); }

  /* ---------- wormhole: 3D spherical lensing portal + textbook embedding funnel ---------- */
  /* a small ship for the diagram: hull, crew ring, dish, radiator panels and a lit nozzle */
  function makeCraft() {
    const g = new T.Group();
    const mat = (col, glow) => K.mat({
      uniforms: { uC: { value: new T.Vector3(...col) }, uG: { value: glow || 0 } },
      vertexShader: "out vec3 n, e; out vec2 vU; void main(){ vU = uv; n = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "in vec3 n, e; in vec2 vU; out vec4 o; uniform vec3 uC; uniform float uG; void main(){ vec3 N = normalize(n), V = normalize(e), S = normalize(vec3(.6, .7, .4)); float d = max(dot(N, S), 0.), sp = pow(max(dot(N, normalize(S + V)), 0.), 40.); float seam = step(.05, fract(vU.y * 9.)) * step(.04, fract(vU.x * 12.)); o = vec4(uC * (.14 + 1.15 * d) * (.75 + .25 * seam) + sp * .8 + uC * uG, 1.); }",
    });
    const hull = mat([0.62, 0.64, 0.68]), dark = mat([0.07, 0.09, 0.16]), gold = mat([0.75, 0.48, 0.16]);
    const add = (geo, m, x, y, z, rx, rz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx || 0, 0, rz || 0); g.add(o); };
    add(new T.CylinderGeometry(0.055, 0.055, 0.5, 20), hull, 0, 0, 0);
    add(new T.ConeGeometry(0.055, 0.13, 20), hull, 0, 0.315, 0);
    add(new T.TorusGeometry(0.19, 0.035, 12, 40), hull, 0, 0.06, 0, Math.PI / 2);
    add(new T.BoxGeometry(0.36, 0.012, 0.014), gold, 0, 0.06, 0);
    add(new T.BoxGeometry(0.014, 0.012, 0.36), gold, 0, 0.06, 0);
    add(new T.BoxGeometry(0.5, 0.17, 0.006), dark, 0, -0.14, 0);
    add(new T.CylinderGeometry(0.075, 0.075, 0.09, 20), gold, 0, -0.2, 0);
    add(new T.CylinderGeometry(0.035, 0.07, 0.08, 20), dark, 0, -0.29, 0);
    add(new T.CircleGeometry(0.052, 20), mat([0.5, 0.8, 1.6], 2.5), 0, -0.332, 0, Math.PI / 2);
    g.rotation.set(0.35, 0, -1.0);
    return g;
  }

  function buildWorm(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.06, bloom: 0.09, labels: [], fade: 1 };
    const st = { mode: "embed", l: 6.0, a: 0.55, m: 0.42, fly: 0 };
    const skyMap = K.map("sky_mw", { linear: true, sizes: ["2k", "4k"] }), stars0 = new T.DataTexture(new Uint8Array(4), 1, 1); stars0.needsUpdate = true;
    // through the middle of the mouth one looks towards +x: put the bright heart of the Milky Way there
    const turnB = new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(-0.0549, -0.4838, 0.8734))));
    const u = { uInv: ctx.inv, uSky: { value: skyMap }, uStar: { value: stars0 }, uTurn: { value: skyTurn() }, uTurnB: { value: turnB }, uL: { value: 6 }, uW: { value: new T.Vector3(1, 0.55, 0.42) } };

    // 1) Raytraced spherical wormhole portal (James, von Tunzelmann, Franklin & Thorne 2015)
    const portalQuad = quad(u, FAR + `
      uniform mat3 uTurnB; uniform float uL; uniform vec3 uW;
      vec2 worm(float l){
        float q = abs(l) - uW.y;
        if (q <= 0.) return vec2(uW.x, 0.);
        float x = 2. * q / (3.14159265 * uW.z);
        return vec2(uW.x + uW.z * (x * atan(x) - 0.5 * log(1. + x * x)), sign(l) * 0.63661977 * atan(x));
      }
      void main(){
        vec3 n = normalize(d); float l = uL, p = n.z, tn = length(n.xy);
        vec3 side = tn > 1e-5 ? vec3(n.xy / tn, 0.) : vec3(1., 0., 0.);
        vec2 w = worm(l); float B = w.x * tn, psi = 0.;
        bool crossed = false; float prevSign = sign(l);
        for (int i = 0; i < STEPS; i++) {
          if (abs(l) > 28. && l * p > 0.) break;
          float h = 0.062 * w.x * (1. + 0.018 * w.x);
          float pm = p + h * 0.5 * B * B * w.y / (w.x * w.x * w.x);
          float lm = l + h * 0.5 * p;
          vec2 m = worm(lm);
          psi += h * B / (m.x * m.x);
          p += h * B * B * m.y / (m.x * m.x * m.x);
          l += h * pm;
          if (sign(l) != prevSign) crossed = true;
          w = worm(l);
        }
        float c = cos(psi), s = sin(psi);
        vec3 ur = vec3(0., 0., 1.) * c + side * s;
        vec3 up = vec3(0., 0., -1.) * s + side * c;
        float k = l > 0. ? p : -p;
        vec3 q = ur * k + up * (B / w.x);
        vec3 w3 = normalize(vec3(q.z, q.y, q.x));
        // our side: the real sky; the far side is nobody's to know: the same stars turned another way and warmer (chosen)
        vec3 col = l > 0. ? far(w3, 1.) * 2.2 : far(transpose(uTurn) * (uTurnB * w3), 1.) * vec3(17., 11., 8.) + vec3(.030, .022, .052);
        // Subtle luminous Einstein rim right on the photon transition around the throat
        float rim = exp(-pow(abs(B - uW.x * 1.015) / 0.045, 2.0));
        col += vec3(0.45, 0.82, 1.35) * rim * (crossed ? 0.22 : 0.12);
        o = vec4(col, 1.);
      }`.replace("STEPS", ctx.low ? "170" : "280"));
    back.add(portalQuad);

    // Stars behind the embedding diagram
    const embStars = K.sky ? K.sky() : K.stars(ctx.low ? 2200 : 4200, 31);
    if (K.sky) { embStars.rotation.set(1.1, 2.2, 0.4); embStars.material.uniforms.uK.value = 0.6; embStars.material.uniforms.uMW.value = 0.35; }
    back.add(embStars);

    // 2) Textbook Flamm / Morris–Thorne curved spacetime embedding diagram
    const embGroup = new T.Group();
    front.add(embGroup);
    const L_ROWS = 72, PHI_COLS = 64;
    const embGeo = new T.BufferGeometry();
    const ePos = new Float32Array((L_ROWS + 1) * (PHI_COLS + 1) * 3);
    const eUv = new Float32Array((L_ROWS + 1) * (PHI_COLS + 1) * 2);
    const eIdx = [];
    for (let i = 0; i < L_ROWS; i++) for (let j = 0; j < PHI_COLS; j++) {
      const a = i * (PHI_COLS + 1) + j, b = a + 1, c = a + PHI_COLS + 1, d = c + 1;
      eIdx.push(a, c, b, b, c, d);
    }
    embGeo.setAttribute("position", new T.BufferAttribute(ePos, 3));
    embGeo.setAttribute("uv", new T.BufferAttribute(eUv, 2));
    embGeo.setIndex(eIdx);
    const embU = { uT: { value: 0 }, uA: { value: st.a } };
    const embMesh = new T.Mesh(embGeo, K.mat({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: embU,
      vertexShader: "out vec2 vUv; out vec3 vP, vE; void main(){ vUv = uv; vP = position; vec4 w = modelMatrix * vec4(position, 1.); vE = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `
        in vec2 vUv; in vec3 vP, vE; out vec4 o;
        uniform float uT, uA;
        void main(){
          float l = (vUv.y - 0.5) * 2.0;
          // Crisp anti-aliased radial meridians and circular parallels
          float gp = abs(fract(vUv.x * 24.0) - 0.5);
          float gl = abs(fract(vUv.y * 22.0) - 0.5);
          float line = smoothstep(0.06, 0.012, min(gp, gl));
          vec2 sub = abs(fract(vUv * vec2(96.0, 88.0)) - 0.5);
          float fine = smoothstep(0.09, 0.02, min(sub.x, sub.y)) * 0.11;
          vec3 nn = normalize(cross(dFdx(vP), dFdy(vP)));
          float skin = pow(1.0 - abs(dot(nn, normalize(vE))), 3.0) * 0.22;
          // Color grades from Milky Way gold-blue (top sheet) -> cyan throat -> deep violet (lower sheet)
          float throat = exp(-l * l * 22.0);
          vec3 topC = vec3(0.32, 0.72, 1.45);
          vec3 botC = vec3(0.85, 0.42, 1.55);
          vec3 col = mix(botC, topC, smoothstep(-0.25, 0.25, l));
          col = mix(col, vec3(0.35, 1.75, 1.65), throat * 0.85);
          float pulse = 0.65 + 0.35 * sin(vUv.y * 28.0 - uT * 2.2);
          float fade = smoothstep(1.0, 0.68, abs(l));
          float alpha = (0.045 + 0.68 * line * pulse + fine + skin + 0.32 * throat) * fade;
          o = vec4(col * alpha, alpha);
        }`,
    }));
    embGroup.add(embMesh);

    // Exotic matter throat stabilization ring (clearly labeled hypothesis)
    const throatRib = new FX.Ribbon(72, { width: 0.016, screenSpace: true, color: [0.3, 1.9, 1.75, 0.9], pulse: 0.7, pulseSpeed: 1.4, pulseFreq: 4.0 });
    embGroup.add(throatRib.mesh);

    // Animated light-ray geodesics traversing the curved manifold
    const rays = [
      new FX.Ribbon(80, { width: 0.015, screenSpace: true, color: [1.9, 1.45, 0.42, 0.95], pulse: 0.8, pulseSpeed: 0.75, pulseFreq: 2.0 }),
      new FX.Ribbon(80, { width: 0.013, screenSpace: true, color: [1.9, 0.92, 0.35, 0.85], pulse: 0.8, pulseSpeed: 0.65, pulseFreq: 2.0 }),
      new FX.Ribbon(80, { width: 0.013, screenSpace: true, color: [0.55, 1.8, 1.2, 0.85], pulse: 0.8, pulseSpeed: 0.7, pulseFreq: 2.0 }),
    ];
    rays.forEach((r) => embGroup.add(r.mesh));

    // Spacecraft position beacon riding the curved funnel
    const craftMarker = makeCraft();
    embGroup.add(craftMarker);

    function rebuildEmbed() {
      const LMAX = 6.5;
      const posAttr = embGeo.attributes.position, uvAttr = embGeo.attributes.uv;
      for (let i = 0; i <= L_ROWS; i++) {
        const l = -LMAX + (2 * LMAX * i) / L_ROWS;
        const w = P.wormEmbed(l, 1.0, st.a, st.m, 64);
        const y = w.z * 0.78;
        const rad = w.r * 0.88;
        for (let j = 0; j <= PHI_COLS; j++) {
          const idx = i * (PHI_COLS + 1) + j;
          const phi = (j / PHI_COLS) * Math.PI * 2;
          posAttr.setXYZ(idx, Math.cos(phi) * rad, y, Math.sin(phi) * rad);
          uvAttr.setXY(idx, j / PHI_COLS, i / L_ROWS);
        }
      }
      posAttr.needsUpdate = true;
      uvAttr.needsUpdate = true;
      embGeo.computeVertexNormals();

      const tPts = [];
      for (let i = 0; i <= 64; i++) {
        const ph = (i / 64) * Math.PI * 2;
        tPts.push([Math.cos(ph) * 0.89, 0, Math.sin(ph) * 0.89]);
      }
      throatRib.setPoints(tPts, tPts.length, true);

      // Build three glowing curved light-ray paths passing down through the wormhole throat
      rays.forEach((rib, k) => {
        const pts = [];
        const basePhi = (k * 2.094) + 0.4;
        for (let i = 0; i <= 70; i++) {
          const l = -LMAX * 0.92 + (2 * LMAX * 0.92 * i) / 70;
          const w = P.wormEmbed(l, 1.0, st.a, st.m, 48);
          const phi = basePhi + (k === 0 ? 0.55 : k === 1 ? -0.45 : 0.25) * Math.atan(l * 0.65);
          pts.push([Math.cos(phi) * w.r * 0.90, w.z * 0.78, Math.sin(phi) * w.r * 0.90]);
        }
        rib.setPoints(pts, pts.length, false);
      });
    }
    rebuildEmbed();

    S.ready = Promise.all([skyMap.userData.ready, starSky(K.tier === 0 ? 2048 : 4096).then((t) => { u.uStar.value = t; if (K.touch) K.touch(); })]);
    S.controls = () => [
      {
        type: "seg", label: L("Chế độ hiển thị", "View mode"),
        get: () => st.mode,
        set: (v) => { st.mode = v; },
        options: [["embed", L("Sơ đồ bẻ cong không gian", "Curved embedding")], ["portal", L("Cổng cầu 3D", "3D portal")]],
      },
      {
        type: "range", label: L("Vị trí của bạn", "Where you are"), min: -6.5, max: 6.5, step: 0.02,
        get: () => -st.l, set: (v) => { st.l = -v; st.fly = 0; },
        fmt: () => (Math.abs(st.l) <= st.a ? ctx.say(L("trong đường hầm", "inside the tunnel")) : ctx.say(st.l > 0 ? L("phía Ngân Hà", "Milky Way side") : L("phía bên kia", "the other side"))),
      },
      {
        type: "range", label: L("Chiều dài đường hầm", "Tunnel length"), min: 0.04, max: 4.5, step: 0.02,
        get: () => st.a * 2, set: (v) => { st.a = v / 2; rebuildEmbed(); },
        fmt: (v, n) => n(v, 1) + " ρ",
      },
      {
        type: "range", label: L("Độ loe miệng", "Flare softness"), min: 0.08, max: 1.4, step: 0.02,
        get: () => st.m, set: (v) => { st.m = v; rebuildEmbed(); },
        fmt: (v, n) => n(v, 2),
      },
      {
        type: "btn", main: true,
        label: st.l > 0 ? L("Bay qua", "Fly through") : L("Bay về", "Fly back"),
        act: () => { st.fly = st.l > 0 ? -1 : 1; ctx.sound.whoosh(); },
      },
      ctx.storyButton("worm"),
    ];

    S.onChapter = (ch) => {
      if (!ch) return;
      if (ch.cam === "portal" || ch.cam === "embed") st.mode = ch.cam;
      if (ch.do === "fly") { st.fly = st.l > 0 ? -1 : 1; ctx.sound.whoosh(); }
      ctx.refresh();
    };

    S.read = (n) => {
      const w = P.worm(st.l, 1, st.a, st.m);
      const ins = Math.abs(st.l) <= st.a;
      const rhoExotic = P.wormExoticDensity(1000); // hypothetical 1 km throat
      return {
        big: ins ? L("Trong họng lỗ giun: hai vũ trụ ở hai đầu", "Inside the throat: one universe at each end")
          : st.mode === "embed" ? L("Sơ đồ nhúng Morris–Thorne: không gian bị uốn cong", "Morris–Thorne embedding: curved spacetime")
            : L("Quả cầu kia là một bầu trời khác", "That sphere is another sky"),
        why: L("Giả thuyết (Morris & Thorne 1988; Kip Thorne). Lỗ giun mở được cần vật chất ngoại lai có năng lượng âm — chưa ai quan sát thấy ở quy mô lớn.", "Hypothesis (Morris & Thorne 1988; Kip Thorne). Holding the throat open requires exotic negative-energy matter, never observed macroscopically."),
        lines: [
          ["ds² = −c²dt² + dℓ² + r(ℓ)² dΩ²", ""],
          [L("Vị trí ℓ", "Position ℓ"), n(st.l, 2) + " ρ"],
          [L("Bán kính r(ℓ)", "Radius r(ℓ)"), n(w.r, 2) + " ρ"],
          [L("Năng lượng âm (ρ=1km)", "Exotic ρ (1km throat)"), rhoExotic.toExponential(1) + " J/m³"],
        ],
      };
    };

    let slowRef = 0;
    const throatLabelPos = new T.Vector3(1.15, 0.25, 0);
    S.frame = (dt, t, view, cam) => {
      if (st.fly) {
        const sp = 0.75 + 0.45 * Math.abs(st.l);
        st.l += st.fly * dt * sp;
        if (Math.abs(st.l) > 6 && st.l * st.fly > 0) { st.l = 6 * st.fly; st.fly = 0; ctx.refresh(); }
        if (t - slowRef > 0.16) { slowRef = t; ctx.refresh(true); }
      }
      u.uL.value = st.l;
      u.uW.value.set(1, st.a, st.m);
      embU.uT.value = t; embU.uA.value = st.a;

      const isEmbed = st.mode === "embed";
      portalQuad.visible = !isEmbed;
      embStars.visible = isEmbed;
      embGroup.visible = isEmbed;

      if (isEmbed) {
        throatRib.update(t, cam);
        rays.forEach((r) => r.update(t, cam));
        const cw = P.wormEmbed(st.l, 1.0, st.a, st.m, 48);
        craftMarker.position.set(cw.r * 0.90, cw.z * 0.78, 0);
        S.labels = [
          [throatLabelPos, 0.2, L("Họng lỗ giun (Giả thuyết)", "Wormhole throat (Hypothesis)")],
          [craftMarker.position, 0.4, L("Tàu của bạn", "Your ship")],
        ];
        view({ at: [0, 0, 0], dist: 12.2, yaw: 0.42 + t * 0.05, pitch: 0.32, fov: 46, min: 4.5, max: 30 });
      } else {
        S.labels = [];
        view({ look: true, yaw: 0, pitch: 0, fov: 62 });
      }
    };

    S.state = st;
    return S;
  }

  window.LabBent = [
    { id: "hole", kind: "mod", icon: "M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM2.500 13.500c3-3.500 16-6 19-2.500-1 4-15 6.500-19 2.500z", name: L("Hố đen xé sao", "Black hole tears a star"), build: buildHole },
    { id: "worm", kind: "hyp", icon: "M3 4c5 3 5 13 0 16M21 4c-5 3-5 13 0 16M7 9.500h10M7 14.500h10", name: L("Lỗ giun", "Wormhole"), build: buildWorm },
  ];
})();
