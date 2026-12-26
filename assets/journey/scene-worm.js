/* SKY-182: everything on the page that belongs to chapter 3 alone (through the wormhole). The sky and the things in space
   are worm-space.js, the two worlds worm-worlds.js; this answers journey.js's questions the way scene-dino.js does. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRouteWorm, W = window.JourneyWorld, U = W.U, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = R.smooth;

  /* ---------------- plain stand-ins for the two worlds ---------------- */
  const LAND_V = `attribute vec3 color; varying vec3 vP, vC; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vC = color; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const LAND_F = `varying vec3 vP, vC; void main(){ vec3 N = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(N, cameraPosition - vP) < 0.0) N = -N;
    float n = texture2D(uNoise, vP.xz / 37.0).g; vec3 c = vC * (0.75 + 0.5 * n) * (uSunCol * max(dot(N, uSunDir), 0.0) + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.5);
    if (vC.r > 0.9) c = vC * (0.4 + 1.8 * n * n);
    gl_FragColor = vec4(haze(c, vP), 1.0);${W.END} }`;
  const SKY_V = `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`;
  const SKY_F = `varying vec3 vD; void main(){ vec3 d = normalize(vD); vec3 c = skyBase(d) + uSunCol * smoothstep(0.9993, 0.9996, dot(d, uSunDir)) * 3.0; gl_FragColor = vec4(c, 1.0);${W.END} }`;
  class Stand {
    constructor(scene, Q) { this.scene = scene; this.Q = Q; this.group = new T.Group(); this.group.visible = false; scene.add(this.group); }
    set visible(v) { this.group.visible = v; }
    get visible() { return this.group.visible; }
    async build() {
      const mat = (v, f, o) => new T.ShaderMaterial(Object.assign({ uniforms: U, vertexShader: v, fragmentShader: "precision highp float;\n" + W.COMMON + f }, o));
      const s0 = this.from, len = this.to - this.from, nu = 48, nv = Math.ceil(len / 16), P = [], C = [], idx = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const k = i / nu * 2 - 1, x = Math.sign(k) * k * k * 700, s = s0 + j / nv * len, y = R.floor(x, s);
        P.push(x, y, -s); C.push(...this.colour(x, y, s));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, 3)); g.setIndex(idx); g.computeBoundingSphere();
      this.group.add(new T.Mesh(g, mat(LAND_V, LAND_F, { side: T.DoubleSide })));
      const sky = new T.Mesh(new T.SphereGeometry(3000, 24, 16), mat(SKY_V, SKY_F, { side: T.BackSide, depthWrite: false })); sky.frustumCulled = false; sky.renderOrder = -90; this.group.add(sky);
    }
    update() {}
  }
  class Fire extends Stand {
    get from() { return R.S_FIRE - 60; } get to() { return R.S_HOLE + 200; }
    colour(x, y) { return y < 0.5 && Math.abs(x) < 30 + 6 * Math.sin(y + x) ? [1.4, 0.28, 0.02] : [0.030, 0.022, 0.022]; }
    light() { return { sunDir: new T.Vector3(-0.4, 0.3, -0.86).normalize(), sunCol: [1.1, 0.4, 0.15], zen: [0.006, 0.004, 0.008], hor: [0.34, 0.07, 0.02], haze: [0.14, 0.030, 0.012], amb: [0.10, 0.05, 0.06], gnd: [0.34, 0.09, 0.02], den: 0.0009, exposure: 1 }; }
  }
  class Coast extends Stand {
    get from() { return R.S_COAST - 100; } get to() { return R.S_END + 600; }
    colour(x, y) { return y < 0.2 ? [0.02, 0.07, 0.10] : y < 4 ? [0.10, 0.07, 0.045] : [0.09, 0.075, 0.022]; }
    light(t) { const d = smooth(224, 240, t); return { sunDir: new T.Vector3(-0.62, 0.16 - 0.1 * d, -0.77).normalize(), sunCol: [2.8 - 1.6 * d, 1.55 - 1.1 * d, 0.62 - 0.4 * d], zen: [0.04, 0.10, 0.24], hor: [0.85, 0.42, 0.18], haze: [0.40, 0.26, 0.20], amb: [0.16, 0.22, 0.34], gnd: [0.16, 0.09, 0.05], den: 0.00045, exposure: 1 }; }
  }

  function make(env) {
    const { scene, Q, ship } = env, space = new window.JourneyWormSpace.Space(scene, Q, ship);
    const worlds = window.JourneyWormWorlds || {};
    const fire = new (worlds.Fire || Fire)(scene, Q), coast = new (worlds.Coast || Coast)(scene, Q);
    let exposure = 1, tNow = 0;
    const spaceAt = (t) => t < 82 || (t >= 130 && t < 168);
    /* what a world says about its light, into the shared uniforms that light the ship and the cabin */
    function lightFrom(L) {
      if (!L) return;
      const set = (u, v) => { if (!v) return; if (v.isColor) u.value.copy(v); else if (Array.isArray(v)) u.value.setRGB(v[0], v[1], v[2]); };
      if (L.sunDir) U.uSunDir.value.copy(L.sunDir);
      set(U.uSunCol, L.sunCol); set(U.uZen, L.zen); set(U.uHor, L.hor); set(U.uHaze, L.haze); set(U.uAmb, L.amb); set(U.uGnd, L.gnd);
      U.uDen.value = L.den; exposure = L.exposure;
    }
    const cabinSky = (t) => (R.sceneAt(t) === "rings" ? 0.1 : 0.05);
    return {
      sun: U.uSunDir.value, low: 0.3,
      /* over the coast the Sun is out, so post.js draws its shafts; they weaken towards dusk */
      sunlit: () => { const L = coast.visible && coast.light(tNow); return L ? 1 - 0.6 * (L.dusk || 0) : 0; },
      async build() {
        const B = window.JourneyBeasts;
        await Promise.all([space.texture(), Promise.all([B.load("ship"), B.rig()]).then(([g, r]) => ship.model(g, r.ship)), fire.build(), coast.build()]);
        /* paint the far sky and trace the black hole now, behind the loading card, when the page hands over its renderer */
        if (env.renderer) space.prepare(env.renderer);
      },
      land(S, time, sh, snap) {
        const t = tNow = S.t, id = R.sceneAt(t), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        exposure = 1;
        fire.visible = id === "fire"; coast.visible = id === "coast" || id === "dusk";
        space.pixels(innerHeight * Math.min(1.5, devicePixelRatio || 1));
        space.update(S.s, t, time, snap, spaceAt(t), calm);
        const world = fire.visible ? fire : coast.visible ? coast : null;
        if (world) { world.update(S.s - (world === fire ? R.S_FIRE : R.S_COAST), t, time, sh, snap);
          /* the real worlds set the shared light themselves; the stand-ins only say what it is */
          if (world instanceof Stand) lightFrom(world.light(t)); else if (world.exposure) exposure = world.exposure; }
        return exposure;
      },
      events(S, time, sh, still) {
        const through = clamp(1 - Math.abs(S.t - R.THROAT_T) / 2.4, 0, 1), air = smooth(152, 156, S.t) * (1 - smooth(165, 169, S.t));
        const hush = S.t > R.THROAT_T - 0.9 && S.t < R.THROAT_T + 0.4;
        return { shake: still ? 0 : through * 0.12 + air * 0.6, flash: 0, roar: air * 0.8, quake: hush ? 0 : through * 0.35 };
      },
      life() {},
      reset() {},
      lamp: (S) => cabinSky(S.t),
      hull: (S) => ({ soot: 0, damp: 0 }),
      glance: (S) => R.glance(S.t),
      rear: () => false,
      spray: () => 0,
      glass: () => ({ wet: 0, dirt: 0 }),
      heat: () => 0,
      pages(S, vi, num, alt) {
        const lang = vi ? "vi" : "en", id = R.sceneAt(S.t), c = R.CAPTIONS.filter((q) => S.t >= q.t).pop(), tunnel = Math.abs(R.lOfT(Math.min(S.t, 82)));
        const place = id === "rings" ? (vi ? "Vành đai Sao Thổ" : "Saturn's rings") : R.TEXT.savedAt[id][lang];
        const near = id === "worm" ? [[vi ? "Lỗ sâu (giả thuyết)" : "Wormhole (hypothesis)", "ℓ = " + num(tunnel, 1) + " ρ"], [vi ? "Góc quả cầu" : "Ball across", num(2 * R.rim(R.lOfT(S.t)) * 57.3) + "°"]] : [[vi ? "Cách đáy" : "Above the floor", id === "rings" || id === "fire" || id === "coast" || id === "dusk" ? num(alt) + " m" : "-"]];
        return {
          trip: [vi ? "XUYÊN LỖ SÂU" : "THROUGH THE WORMHOLE", [[vi ? "Nơi" : "Place", place], [vi ? "Đã bay" : "Flown", num(S.s / 1000, 1) + " km", S.s / R.S_END], ...near]],
          outside: [vi ? "BÊN NGOÀI" : "OUTSIDE", [[vi ? "Địa điểm" : "Place", place], [vi ? "Độ tin" : "Status", c ? R.BADGE[c.badge][lang] : "-"]]],
        };
      },
      /* quiet by the wormhole, then one deep chord on the other side */
      cues: (sound) => [[51, () => sound.beep(110, 164, 0.05, 6, "sine")], [58, () => sound.beep(73, 110, 0.08, 7, "sine")],
        /* a second of near silence in the throat, then the chord */
        [R.THROAT_T - 0.9, () => { const g = sound.out && sound.out.gain; if (!g) return; const now = sound.c.currentTime, v = g.value; g.setTargetAtTime(v * 0.05, now, 0.12); g.setTargetAtTime(v, now + 1.1, 0.15); }],
        [R.THROAT_T + 0.5, () => { for (const [f, v] of [[55, 0.2], [82.4, 0.12], [110, 0.1], [164.8, 0.06], [277.2, 0.03]]) sound.beep(f, f * 1.003, v, 7, "sine"); }]],
      wind: (fx) => fx.shake + fx.roar * 0.4,
      lighter: () => false,
      richer: () => false,
    };
  }
  window.JourneyScene = { R, make };
})();
