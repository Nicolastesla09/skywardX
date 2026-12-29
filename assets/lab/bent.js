/* SKY-200: Relativistic gravity scenes.
   1) hole: Smooth Schwarzschild raymarched black hole with Doppler-beamed accretion disk,
      3D planetary/stellar tidal disruption (Roche limit spaghettification + molten magma cracks
      + twin S-shaped geodesic debris streams), and optional anti-aliased Ribbon guides.
   2) worm: Morris–Thorne traversable wormhole (hypothesis) with BOTH 3D spherical lensing portal
      AND textbook Flamm/Morris–Thorne curved spacetime embedding diagram + bent light-ray geodesics. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, P = window.LabPhysics, FX = window.LabFX;
  const L = (vi, en) => ({ vi, en }), D2R = Math.PI / 180;
  const RAY = "uniform mat4 uInv; out vec3 d; void main(){ vec4 p = uInv * vec4(position.xy, 1., 1.); d = p.xyz / p.w; gl_Position = vec4(position.xy, 0., 1.); }";
  const SKY = "vec3 sky(sampler2D s, vec3 q){ q = normalize(q); vec2 t = vec2(atan(q.z, q.x) * .15915494 + .5, asin(clamp(q.y, -1., 1.)) * .31830989 + .5); vec3 c = textureLod(s, t, 0.).rgb; return c * c * 1.45; }";
  let milky = null;
  const milk = () => milky || (milky = new T.TextureLoader().loadAsync("./assets/nasa_milkyway_2k.webp").then((t) => {
    t.wrapS = T.RepeatWrapping; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
  }));
  const quad = (u, fs) => {
    const m = K.full(K.mat({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: RAY, fragmentShader: "in vec3 d; out vec4 o;" + SKY + fs }));
    m.renderOrder = -20; return m;
  };

  /* ---------- black hole & planetary tidal disruption ---------- */
  const HOLES = { stellar: [10, L("10 Mặt Trời", "10 Suns")], sgr: [4.3e6, L("Sgr A*", "Sgr A*")], m87: [6.5e9, L("M87*", "M87*")] };

  function buildHole(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.0, bloom: 0.11, labels: [], fade: 1 };
    const st = {
      hole: "sgr", what: "planet", bodyType: "earth",
      r: 12.2, v: 0.21, a: 74, far: false, disc: true, guides: false, camMode: "overview",
      run: false, end: "", torn: false, shedAcc: 0,
    };
    const u = {
      uInv: ctx.inv,
      uSky: { value: null },
      uCam: { value: new T.Vector3() },
      uT: { value: 0 },
      uDisc: { value: 1 },
      uN: { value: K.noiseBlock() },
    };

    // High-accuracy Schwarzschild raymarcher with volumetric multi-band Doppler disk & photon ring
    back.add(quad(u, K.NOISE + `
      uniform sampler2D uSky; uniform vec3 uCam; uniform float uT, uDisc;
      vec3 heat(float t){
        vec3 deep = vec3(0.68, 0.08, 0.015);
        vec3 mid = vec3(1.15, 0.48, 0.09);
        vec3 hot = vec3(1.0, 0.88, 0.62);
        vec3 blue = vec3(0.76, 0.90, 1.35);
        vec3 c = mix(deep, mid, smoothstep(0.15, 0.72, t));
        c = mix(c, hot, smoothstep(0.68, 1.35, t));
        return mix(c, blue, smoothstep(1.30, 2.05, t));
      }
      void main(){
        vec3 p = uCam, v = normalize(d), sum = vec3(0.);
        float h2 = dot(cross(p, v), cross(p, v)), pass = 1., minR = 999.;
        bool in1 = false;
        vec3 q;
        float j = dith(gl_FragCoord.xy);
        for (int i = 0; i < STEPS; i++) {
          float r = length(p);
          minR = min(minR, r);
          if (r < 1.0) { in1 = true; break; }
          if (r > 32. && dot(p, v) > 0.) break;
          float s = clamp(0.105 * (r - 0.78), 0.028, 2.2) * (i == 0 ? 0.45 + j * 0.6 : 1.0);
          vec3 a = -1.5 * h2 * p / (r * r * r * r * r);
          q = p; v += a * s * 0.5; p += v * s; r = length(p);
          v += -1.5 * h2 * p / (r * r * r * r * r) * s * 0.5;
          if (uDisc > 0.01 && q.y * p.y < 0.) {
            vec3 c = mix(q, p, q.y / (q.y - p.y));
            float R = length(c.xz);
            if (R > 2.65 && R < 12.2) {
              float w = 1. / pow(R, 1.5) * 0.7071;
              float an = atan(c.z, c.x) - uT * w * 3.8;
              float spiral = sin(an * 3.0 + R * 1.45) * 0.5 + 0.5;
              float n = texture(uN, vec3(R * 0.48, cos(an) * 0.34, sin(an) * 0.34)).r;
              float f = texture(uN, vec3(R * 1.65, cos(an) * 0.72, sin(an) * 0.72 + 0.25)).g;
              float band = smoothstep(2.65, 3.35, R) * smoothstep(12.2, 5.2, R);
              float dens = band * (0.20 + 1.45 * n * n + 0.55 * f * n + 0.24 * spiral * n);
              vec3 dirv = normalize(vec3(-c.z, 0., c.x));
              float be = min(0.85, sqrt(0.5 / max(R - 1., 0.15)));
              float D = sqrt(1. - be * be) / max(0.22, 1. + be * dot(dirv, normalize(v))) * sqrt(max(0.01, 1. - 1. / R));
              float temp = pow(3.0 / R, 0.72) * D * 1.18;
              float bright = pow(D, 2.85) * 1.25 * pow(3.1 / R, 1.42) * uDisc;
              sum += pass * heat(temp) * dens * bright;
              pass *= 1. - clamp(0.76 * dens * uDisc, 0., 0.96);
            }
          }
        }
        // Subtle crisp luminous photon ring hugging r_min ~= 1.5 Rs (impact parameter ~2.598 Rs)
        if (!in1) {
          float pr = exp(-pow((minR - 1.52) / 0.085, 2.0));
          sum += heat(1.35) * pr * 0.42 * (0.45 + 0.55 * uDisc);
        }
        vec3 c = in1 ? vec3(0.) : sky(uSky, v) * 0.26;
        o = vec4(sum + c * pass, 1.);
      }`.replace("STEPS", ctx.low ? "115" : "185")));

    // Invisible occluder sphere matching the black hole shadow
    const hide = new T.Mesh(new T.SphereGeometry(1.0, 48, 32), new T.MeshBasicMaterial({ colorWrite: false }));
    hide.renderOrder = -5;
    front.add(hide);

    // Optional smooth anti-aliased Ribbon guides (1.5 Rs photon, 3 Rs ISCO, predicted geodesic, trail)
    const makeRing = (r, col) => {
      const pts = [];
      for (let i = 0; i <= 96; i++) pts.push([Math.cos(i / 96 * 6.2832) * r, 0, Math.sin(i / 96 * 6.2832) * r]);
      const rib = new FX.Ribbon(98, { width: 0.008, screenSpace: true, color: col });
      rib.setPoints(pts, pts.length, true);
      front.add(rib.mesh);
      return rib;
    };
    const photonRing = makeRing(1.5, [1.6, 1.25, 0.42, 0.5]);
    const iscoRing = makeRing(3.0, [0.35, 1.5, 1.0, 0.45]);
    const NP = 360;
    const planRib = new FX.Ribbon(NP, { width: 0.010, screenSpace: true, color: [1.5, 1.5, 1.5, 0.35], pulse: 0.45, pulseSpeed: 0.35, pulseFreq: 2.5 });
    const trailRib = new FX.Ribbon(NP, { width: 0.012, screenSpace: true, color: [0.4, 1.65, 1.15, 0.85] });
    front.add(planRib.mesh, trailRib.mesh);

    // 3D bodies: Earth-like planet, boiling Star, glowing Clock probe
    const planet = FX.createEarthGlobe({ radius: 0.52, low: ctx.low, rim: 1.2 });
    front.add(planet.group);
    const starObj = new K.Star();
    starObj.set({ R: 0.58, K: 5600, gain: 3.4, glow: 0.9, dot: 0, spot: 1, cell: 1.2 });
    front.add(starObj.g);
    const dot = new K.Star();
    dot.set({ R: 0.12, col: [0.6, 1, 0.85], gain: 4, glow: 0.45, dot: 0.9, dotS: 0.055, spot: 0 });
    front.add(dot.g);

    // Continuous Twin S-shaped Tidal Debris Stream Particles
    const NS = ctx.low ? 1800 : 3600;
    const sg = new T.BufferGeometry();
    const sp = new Float32Array(NS * 3);
    const sc = new Float32Array(NS * 3);
    const ss = new Float32Array(NS);
    sg.setAttribute("position", new T.BufferAttribute(sp, 3));
    sg.setAttribute("aCol", new T.BufferAttribute(sc, 3));
    sg.setAttribute("aSz", new T.BufferAttribute(ss, 1));
    const cloud = new T.Points(sg, K.mat({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uPx: { value: 6 } },
      vertexShader: `
        in vec3 aCol; in float aSz; uniform float uPx; out vec3 vC;
        void main(){
          vC = aCol;
          vec4 q = viewMatrix * modelMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * q;
          gl_PointSize = aSz > 0.01 ? clamp(aSz * uPx / max(-q.z, 0.5), 1.4, 22.0) : 0.0;
        }`,
      fragmentShader: `
        in vec3 vC; out vec4 o;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float g = exp(-d * d * 4.2) + 0.25 * (1.0 - d);
          o = vec4(vC * g, g);
        }`,
    }));
    cloud.frustumCulled = false;
    front.add(cloud);

    const bits = [];
    let bitCursor = 0;
    let core = null, trailN = 0;
    const trailBuf = new Float32Array(NP * 3);

    const kg = () => HOLES[st.hole][0] * P.SUN;
    const unit = () => P.rs(kg()) / P.C;
    const tideInfo = () => {
      if (st.what === "star") return P.tide(kg());
      if (st.what === "planet") return st.bodyType === "jupiter"
        ? P.rocheBody(kg(), P.JUPITER_KG, P.JUPITER_R)
        : P.rocheBody(kg(), P.EARTH_KG, P.EARTH_R);
      return { at: 0, size: 0 };
    };
    const isLight = () => st.what === "light";
    const posOf = (s) => [Math.cos(s.phi) * s.r, 0, -Math.sin(s.phi) * s.r];
    const begin = () => P.thrown(st.r, st.v, st.a * D2R, isLight());

    const planBuf = new Float32Array(NP * 3);
    function predict() {
      const s = begin(), pts = [];
      st.end = "";
      for (let i = 0; i < 40000; i++) {
        if (i % 12 === 0 && pts.length < NP) pts.push(posOf(s));
        P.ride(s, P.hstep(s.r) * (isLight() ? 1 : 1.25));
        if (s.r < 1.001) { st.end = "in"; break; }
        if (s.r > 60) { st.end = "out"; break; }
        if (s.phi > 18.85) { st.end = "orbit"; break; }
      }
      if (!st.end) st.end = "orbit";
      let n = 0;
      for (const q of pts) { planBuf[n * 3] = q[0]; planBuf[n * 3 + 1] = q[1]; planBuf[n * 3 + 2] = q[2]; n++; }
      planRib.setPoints(planBuf, n, false);
    }

    function clearBits() {
      bits.length = 0; bitCursor = 0;
      ss.fill(0);
      sg.attributes.aSz.needsUpdate = true;
    }

    function spawnTidalParticles(c, count, intensity) {
      const bRad = st.what === "star" ? 0.58 : 0.48;
      const isPlanet = st.what === "planet";
      for (let i = 0; i < count; i++) {
        // Alternate inner (Lagrange L1 -> spirals in & shock-heats) and outer (L2 -> flung outward tail)
        const lobe = i % 2 === 0 ? -1 : 1;
        const spread = (Math.random() - 0.5) * 2;
        const rr = Math.max(1.06, c.r + lobe * bRad * (0.45 + Math.random() * 0.85));
        const dphi = spread * 0.032;
        const kind = Math.random(); // atmosphere vs crust/magma vs hot core
        const vScale = rr / Math.max(c.r, 1.05);
        const p = {
          s: {
            r: rr,
            phi: c.phi + dphi,
            pr: c.pr + lobe * (0.012 + Math.random() * 0.018) * intensity,
            L: c.L * (0.94 + Math.random() * 0.12) * Math.pow(vScale, 0.85),
            E: c.E,
            tau: 0, t: 0, light: false,
          },
          yOff: (Math.random() - 0.5) * bRad * 0.8,
          vy: (Math.random() - 0.5) * 0.08,
          kind: isPlanet ? (kind < 0.25 ? "atmo" : kind < 0.72 ? "magma" : "core") : "star",
          sz: 0.75 + Math.random() * 1.45,
          life: 1.0,
        };
        if (bits.length < NS) bits.push(p);
        else { bits[bitCursor++ % NS] = p; }
      }
    }

    function reset() {
      st.run = false; core = null; clearBits();
      trailN = 0; trailRib.setPoints(trailBuf, 0, false);
      st.torn = false; st.said = false; st.shedAcc = 0;
      planet.setMelt(0);
    }

    function go() {
      reset();
      core = begin();
      st.run = true;
      st.trailAt = 0;
      ctx.sound.whoosh();
      ctx.refresh();
    }

    S.ready = Promise.all([milk().then((t) => { u.uSky.value = t; }), planet.ready]);
    predict();
    // Auto-start dramatic planetary tidal disruption immediately upon opening!
    go();

    const redo = (f) => (v) => { f(v); reset(); predict(); go(); };

    S.onChapter = (chapter) => {
      if (!chapter) return;
      if (chapter.cam === "overview" || chapter.cam === "chase") st.camMode = chapter.cam;
      const throwPlanet = (hole) => redo(() => Object.assign(st, { hole, what: "planet", r: 12.2, v: 0.21, a: 74 }))();
      if (chapter.do === "tear") throwPlanet("sgr");
      else if (chapter.do === "swallow") throwPlanet("m87");
      else if (chapter.do === "clock") redo(() => Object.assign(st, { hole: "sgr", what: "clock", r: 8, v: 0, a: 90, far: true }))();
      ctx.refresh();
    };

    S.controls = () => [
      {
        type: "seg", label: L("Hố đen", "Black hole"),
        get: () => st.hole,
        set: redo((v) => { st.hole = v; }),
        options: Object.entries(HOLES).map(([k, v]) => [k, v[1]]),
      },
      {
        type: "seg", label: L("Ném", "Throw"),
        get: () => st.what,
        set: redo((v) => {
          st.what = v;
          if (v === "planet") { st.r = 12.2; st.v = 0.21; st.a = 74; }
          else if (v === "star") { st.r = 10.5; st.v = 0.24; st.a = 78; }
          else { st.r = 8.0; st.v = 0.27; st.a = 90; }
        }),
        options: [
          ["planet", L("Hành tinh", "Planet")],
          ["star", L("Ngôi sao", "Star")],
          ["clock", L("Đồng hồ", "Clock")],
          ["light", L("Tia sáng", "Light")],
        ],
      },
      {
        type: "seg", label: L("Thử nhanh", "Try"),
        get: () => "",
        set: redo((v) => {
          if (v === "tear") { st.r = 12.2; st.v = 0.21; st.a = 74; }
          else if (v === "fall") { st.v = 0; st.a = 90; }
          else if (v === "circle") { st.r = Math.max(4, st.r); st.v = Math.round(P.circV(st.r) * 1000) / 1000; st.a = 90; }
          else { st.r = 12; st.v = 0.21; st.a = 88; }
        }),
        options: [["tear", L("Xé thủy triều", "Tidal tear")], ["fall", L("Rơi thẳng", "Straight in")], ["circle", L("Vòng tròn", "Circle")], ["rose", L("Hoa thị", "Rosette")]],
      },
      {
        type: "seg", label: L("Góc máy", "Camera"),
        get: () => st.camMode,
        set: (v) => { st.camMode = v; },
        options: [["overview", L("Toàn cảnh", "Overview")], ["chase", L("Theo sát", "Chase body")]],
      },
      {
        type: "range", label: L("Thả từ", "Start at"), min: 1.8, max: 16, step: 0.1,
        get: () => st.r, set: redo((v) => { st.r = v; }),
        fmt: (v, n) => n(v, 1) + " Rₛ",
      },
      {
        type: "range", label: L("Tốc độ ném", "Speed"), min: 0, max: 0.95, step: 0.005, off: isLight(),
        get: () => (isLight() ? 0.95 : st.v), set: redo((v) => { st.v = v; }),
        fmt: (v, n) => (isLight() ? "c" : n(st.v, 2) + " c"),
      },
      {
        type: "range", label: L("Hướng ném", "Direction"), min: 0, max: 180, step: 1,
        get: () => st.a, set: redo((v) => { st.a = v; }),
        fmt: (v) => v + "°",
      },
      {
        type: "seg", label: L("Tính giờ theo", "Watch by"),
        get: () => (st.far ? "far" : "own"),
        set: (v) => { st.far = v === "far"; if (st.run) go(); },
        options: [["own", L("Đồng hồ rơi", "Falling clock")], ["far", L("Người đứng xa", "Far observer")]],
      },
      { type: "check", label: L("Đĩa khí nóng", "Hot gas disc"), get: () => st.disc, set: (v) => { st.disc = v; } },
      { type: "check", label: L("Đường quỹ đạo", "Orbit guides"), get: () => st.guides, set: (v) => { st.guides = v; } },
      { type: "btn", main: true, label: st.run ? L("Ném lại", "Throw again") : L("Ném", "Throw"), act: go },
      ctx.storyButton("hole"),
    ];

    const dur = (s, n) => {
      const a = Math.abs(s);
      const k = a < 0.001 ? [a * 1e6, 0, "µs", "µs"] : a < 1 ? [a * 1000, 2, "mili giây", "ms"] : a < 120 ? [a, 1, "giây", "s"] : a < 7200 ? [a / 60, 1, "phút", "min"] : a < 172800 ? [a / 3600, 1, "giờ", "h"] : [a / 86400, 1, "ngày", "days"];
      return L(n(k[0], k[1]) + " " + k[2], n(k[0], k[1]) + " " + k[3]);
    };

    S.read = (n) => {
      const s = core, r = s ? s.r : st.r, sl = P.slow(r), W = tideInfo();
      const far = s ? dur(s.t * unit(), n) : null, own = s ? dur(s.tau * unit(), n) : null;
      const inn = s && s.r <= 1.03;
      const e = { in: L("Sẽ rơi vào hố đen", "It will fall in"), out: L("Sẽ thoát ra ngoài", "It will get away"), orbit: L("Sẽ bay quanh hố đen", "It will stay in orbit") }[st.end];
      const big = !s ? e
        : st.torn ? (st.what === "planet" ? L("Hành tinh bị xé thành hai dải plasma", "Planet torn into twin tidal streams") : L("Ngôi sao bị xé thành dải khí", "The star is torn into a stream"))
          : inn ? (st.far ? L("Với người đứng xa, nó mờ dần và dừng ở mép", "For the far observer it fades at the edge") : L("Đã qua chân trời sự kiện", "Past the event horizon"))
            : isLight() ? e : L("Đồng hồ rơi " + own.vi + ", xa " + far.vi, "Falling " + own.en + ", far " + far.en);
      const why = (st.what === "planet" || st.what === "star")
        ? (W.at > 1
          ? L(`Giới hạn Roche xé ${st.what === "planet" ? "Trái Đất" : "sao"} ở ~${n(W.at, 1)} Rₛ (thời gian/kích thước hiển thị phóng đại để dễ quan sát).`, `Roche limit tears ${st.what === "planet" ? "Earth" : "star"} apart at ~${n(W.at, 1)} Rₛ (visual size exaggerated).`)
          : L("Hố đen siêu nặng này lớn đến mức nuốt trọn thiên thể trước khi kịp xé nát.", "This supermassive black hole swallows the body whole before tidal forces can tear it."))
        : L("Bật Đường quỹ đạo để xem vành photon 1,5 Rₛ và quỹ đạo tròn bền cuối cùng 3 Rₛ.", "Enable Orbit guides to show the 1.5 Rₛ photon ring and 3 Rₛ ISCO.");
      return {
        big, why,
        lines: [
          ["Rₛ = 2GM / c²", P.rs(kg()) > 1e9 ? n(P.rs(kg()) / 1e9, 1) + (ctx.lang() === "vi" ? " triệu km" : "M km") : n(P.rs(kg()) / 1000, 1) + " km"],
          ["r", n(r, 2) + " Rₛ"],
          [L("Giới hạn Roche", "Roche limit"), W.at > 0 ? n(W.at, 1) + " Rₛ" : "–"],
          [L("Đồng hồ √(1 − Rₛ/r)", "Clock √(1 − Rₛ/r)"), "× " + n(sl, 3)],
          [L("Hạt vật chất", "Debris particles"), String(bits.length)],
        ],
      };
    };

    const bodyPos = new T.Vector3();
    S.frame = (dt, t, view, cam) => {
      u.uT.value = t;
      u.uDisc.value += ((st.disc ? 1 : 0) - u.uDisc.value) * Math.min(1, dt * 3);
      photonRing.mesh.visible = iscoRing.mesh.visible = planRib.mesh.visible = st.guides;
      trailRib.mesh.visible = st.guides || st.what === "clock" || st.what === "light";
      photonRing.update(t, cam); iscoRing.update(t, cam); planRib.update(t, cam); trailRib.update(t, cam);

      const W = tideInfo();
      if (core && st.run) {
        const adv = dt * (isLight() ? 4.5 : 5.2);
        let left = adv, iter = 0;
        while (left > 1e-6 && iter++ < 600 && core.r > 0.02 && core.r < 70) {
          let h = Math.min(P.hstep(core.r) * 0.65, left);
          if (st.far && core.r > 1) {
            const rate = core.E / (1 - 1 / core.r);
            h = Math.min(P.hstep(core.r) * 0.65, (core.r - 1) * 0.08, left / rate);
            left -= h * rate;
            if (core.r < 1.0005) break;
          } else left -= h;
          P.ride(core, h);
          if (core.r > 1 && trailN < NP && core.tau - st.trailAt > 0.09) {
            st.trailAt = core.tau;
            const pq = posOf(core);
            trailBuf[trailN * 3] = pq[0]; trailBuf[trailN * 3 + 1] = pq[1]; trailBuf[trailN * 3 + 2] = pq[2];
            trailN++;
            trailRib.setPoints(trailBuf, trailN, false);
          }
          for (let i = 0; i < bits.length; i++) {
            const b = bits[i];
            if (b.s.r > 0.92) {
              P.ride(b.s, h * 1.02);
              b.yOff += b.vy * h * 0.3;
              b.yOff *= Math.exp(-h * 0.14);
            }
          }
        }

        // Continuous tidal stripping once inside 1.35 * Roche radius (when Roche > 1 Rs)
        if ((st.what === "planet" || st.what === "star") && W.at > 1.0 && core.r > 1.05 && core.r < W.at * 1.35) {
          if (!st.torn && core.r < W.at * 1.05) { st.torn = true; ctx.refresh(); }
          const intensity = K.clamp((W.at * 1.35 - core.r) / (W.at * 0.85), 0.15, 1.8);
          st.shedAcc += dt * (ctx.low ? 150 : 280) * intensity;
          const emit = Math.min(48, Math.floor(st.shedAcc));
          if (emit > 0) { st.shedAcc -= emit; spawnTidalParticles(core, emit, intensity); }
        }
        if (core.r <= 1 && !st.said) { st.said = true; ctx.sound.thud(0.5); ctx.refresh(); }
        if (core.r > 1) st.said = false;
      }

      const c = core || begin(), q = posOf(c);
      bodyPos.set(q[0], q[1], q[2]);
      const show = c.r > 1.0;
      const f = P.slow(c.r);
      const stretch = ((st.what === "planet" || st.what === "star") && W.at > 1.0)
        ? 1.0 + 2.85 * Math.pow(K.clamp((W.at * 1.45 - c.r) / (W.at * 0.95), 0, 1), 1.4)
        : 1.0;
      const melt = ((st.what === "planet") && W.at > 1.0)
        ? K.clamp((W.at * 1.45 - c.r) / (W.at * 0.75), 0, 1)
        : 0;
      const shrink = st.torn ? Math.max(0.28, K.clamp((c.r - 1.0) / Math.max(2.0, W.at * 0.6), 0.25, 1.0)) : 1.0;
      const sq = 1.0 / Math.sqrt(stretch);

      planet.group.visible = show && st.what === "planet";
      if (planet.group.visible) {
        planet.group.position.copy(bodyPos);
        planet.group.rotation.set(0, c.phi, 0);
        planet.group.scale.set(stretch * shrink, sq * shrink, sq * shrink);
        planet.setSun(new T.Vector3(-q[0], 2.5, -q[2]));
        planet.setMelt(melt);
        planet.update(t);
      }

      starObj.g.visible = show && st.what === "star";
      if (starObj.g.visible) {
        starObj.g.position.copy(bodyPos);
        starObj.g.rotation.set(0, c.phi, 0);
        starObj.g.scale.set(stretch * shrink, sq * shrink, sq * shrink);
        starObj.set({ gain: 3.4 * f, glow: 0.9 * f, t });
      }

      dot.g.visible = show && (st.what === "clock" || st.what === "light");
      if (dot.g.visible) {
        dot.g.position.copy(bodyPos);
        dot.set({ col: isLight() ? [1, 0.95, 0.7] : [0.6 + 0.4 * (1 - f), f, 0.85 * f * f], dot: 0.9 * f, gain: 4 * f, t });
      }

      // Upload twin tidal stream particles colored by species & temperature near horizon
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        if (b.s.r <= 1.02) { ss[i] = 0; continue; }
        const p2 = posOf(b.s);
        sp[i * 3] = p2[0]; sp[i * 3 + 1] = b.yOff; sp[i * 3 + 2] = p2[2];
        const red = P.slow(b.s.r);
        const heat = K.clamp((10.0 - b.s.r) / 6.5, 0, 1);
        if (b.kind === "atmo") {
          sc[i * 3] = (0.28 + heat * 1.1) * red;
          sc[i * 3 + 1] = (0.78 + heat * 0.4) * red;
          sc[i * 3 + 2] = (1.65 - heat * 0.7) * red;
        } else if (b.kind === "magma") {
          sc[i * 3] = (1.45 + heat * 0.8) * red;
          sc[i * 3 + 1] = (0.35 + heat * 0.85) * red;
          sc[i * 3 + 2] = (0.08 + heat * 0.65) * red;
        } else {
          sc[i * 3] = (1.95 + heat * 0.4) * red;
          sc[i * 3 + 1] = (1.15 + heat * 0.6) * red;
          sc[i * 3 + 2] = (0.45 + heat * 0.95) * red;
        }
        ss[i] = b.sz * (0.65 + 0.55 * heat);
      }
      sg.attributes.position.needsUpdate = true;
      sg.attributes.aCol.needsUpdate = true;
      sg.attributes.aSz.needsUpdate = true;
      cloud.material.uniforms.uPx.value = (cam.__h || 720) * 0.025;

      S.labels = show ? [[bodyPos, 0.95, { planet: L("Hành tinh", "Planet"), star: L("Ngôi sao", "Star"), clock: L("Đồng hồ", "Clock"), light: L("Tia sáng", "Light") }[st.what]]] : [];
      if (st.camMode === "chase" && show) {
        view({ at: [bodyPos.x * 0.55, 0.2, bodyPos.z * 0.55], dist: Math.max(8, c.r * 1.45), yaw: Math.atan2(bodyPos.x, bodyPos.z) + 0.55, pitch: 0.34, fov: 46, min: 5, max: 52 });
      } else {
        view({ at: [0, 0, 0], dist: 25.5, yaw: 2.05 + t * 0.008, pitch: 0.34, fov: 46, min: 6, max: 60 });
      }
      u.uCam.value.copy(cam.position);
    };

    S.state = st; S.go = go; S.core = () => core;
    return S;
  }

  /* ---------- wormhole: 3D spherical lensing portal + textbook embedding funnel ---------- */
  function farSky() {
    const W = 1024, H = 512, d = new Uint8Array(W * H * 4), r = K.rng(77);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const la = (y / H - 0.5) * Math.PI, lo = x / W * 2 * Math.PI, c = Math.cos(la);
      const X = c * Math.cos(lo), Y = Math.sin(la), Z = c * Math.sin(lo);
      let a = 0, b = 0, f = 1.6, k = 0.5;
      for (let i = 0; i < 4; i++) {
        a += k * K.noise(X * f + 40, Y * f + 40, Z * f + 40);
        b += k * (1 - Math.abs(K.noise(X * f + 90, Y * f + 60, Z * f + 30)) * 2);
        f *= 2.1; k *= 0.5;
      }
      const band = Math.exp(-((Y + 0.32 * X) ** 2) * 5.2);
      const n = K.clamp(a * 1.55 + 0.38, 0, 1) * (0.35 + band);
      const m = K.clamp(b - 0.40, 0, 1) * band;
      const i = (y * W + x) * 4;
      d[i] = K.clamp(14 + 165 * n * n + 190 * m, 0, 255);
      d[i + 1] = K.clamp(22 + 125 * n * n * 0.85 + 75 * m + 75 * n * band, 0, 255);
      d[i + 2] = K.clamp(42 + 215 * n * (1 - 0.35 * m), 0, 255);
      d[i + 3] = 255;
    }
    for (let s = 0; s < 5800; s++) {
      const z = r() * 2 - 1, y = Math.floor((Math.asin(z) / Math.PI + 0.5) * H), x = Math.floor(r() * W);
      const b = 95 + 160 * r() ** 3, i = (Math.min(H - 1, y) * W + x) * 4, h = r();
      d[i] = Math.max(d[i], b * (h < 0.5 ? 1 : 0.72));
      d[i + 1] = Math.max(d[i + 1], b * 0.88);
      d[i + 2] = Math.max(d[i + 2], b * (h < 0.5 ? 0.72 : 1));
    }
    const t = new T.DataTexture(d, W, H);
    t.wrapS = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
    return t;
  }

  function buildWorm(ctx) {
    const back = new T.Scene(), front = new T.Scene();
    const S = { back, front, expo: 1.06, bloom: 0.09, labels: [], fade: 1 };
    const st = { mode: "embed", l: 6.0, a: 0.55, m: 0.42, fly: 0 };
    const u = { uInv: ctx.inv, uA: { value: null }, uB: { value: farSky() }, uL: { value: 6 }, uW: { value: new T.Vector3(1, 0.55, 0.42) } };

    // 1) Raytraced spherical wormhole portal (James, von Tunzelmann, Franklin & Thorne 2015)
    const portalQuad = quad(u, `
      uniform sampler2D uA, uB; uniform float uL; uniform vec3 uW;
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
        vec3 col = l > 0. ? sky(uA, vec3(q.z, q.y, q.x)) : sky(uB, vec3(q.z, q.y, q.x)) * 1.45;
        // Subtle luminous Einstein rim right on the photon transition around the throat
        float rim = exp(-pow(abs(B - uW.x * 1.03) / 0.14, 2.0));
        col += vec3(0.45, 0.82, 1.35) * rim * (crossed ? 0.35 : 0.15);
        o = vec4(col, 1.);
      }`.replace("STEPS", ctx.low ? "170" : "280"));
    back.add(portalQuad);

    // Stars behind the embedding diagram
    const embStars = K.stars(ctx.low ? 2200 : 4200, 31);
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
          // Color grades from Milky Way gold-blue (top sheet) -> cyan throat -> deep violet (lower sheet)
          float throat = exp(-l * l * 22.0);
          vec3 topC = vec3(0.32, 0.72, 1.45);
          vec3 botC = vec3(0.85, 0.42, 1.55);
          vec3 col = mix(botC, topC, smoothstep(-0.25, 0.25, l));
          col = mix(col, vec3(0.35, 1.75, 1.65), throat * 0.85);
          float pulse = 0.65 + 0.35 * sin(vUv.y * 28.0 - uT * 2.2);
          float fade = smoothstep(1.0, 0.68, abs(l));
          float alpha = (0.08 + 0.68 * line * pulse + 0.32 * throat) * fade;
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
    const craftMarker = new T.Mesh(
      new T.SphereGeometry(0.18, 24, 18),
      K.mat({ uniforms: {}, vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "out vec4 o; void main(){ o = vec4(2.2, 1.75, 0.7, 1.); }" })
    );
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

    S.ready = milk().then((t) => { u.uA.value = t; });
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
    { id: "hole", kind: "mod", icon: "M12 8.500a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM2.500 13.500c3-3.500 16-6 19-2.500-1 4-15 6.500-19 2.500z", name: L("Hố đen hút hành tinh", "Black hole eats planet"), build: buildHole },
    { id: "worm", kind: "hyp", icon: "M3 4c5 3 5 13 0 16M21 4c-5 3-5 13 0 16M7 9.500h10M7 14.500h10", name: L("Lỗ giun", "Wormhole"), build: buildWorm },
  ];
})();
