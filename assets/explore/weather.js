/* SKY-169: the weather of each world. It is a SIMULATION from the climate of the place, the season and the hour, not a forecast and not a live report.
   Moon and Mercury have no air, so no weather either: only the temperature swings with the Sun. */
(function () {
  "use strict";
  const T = window.THREE, L = (vi, en) => ({ vi, en }), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rnd = (...a) => { let h = 2166136261; for (const v of a) { h ^= Math.round(v * 97) | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } h = Math.imul(h ^ (h >>> 15), 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
  const NAMES = { clear: L("Quang đãng", "Clear"), cloud: L("Có mây", "Cloudy"), rain: L("Mưa", "Rain"), storm: L("Dông", "Thunderstorm"), snow: L("Tuyết rơi", "Snow"), sand: L("Gió cát", "Blowing sand"), haze: L("Bụi mù nhẹ", "Light dust haze"), blow: L("Gió cuốn bụi", "Blowing dust"), dust: L("Bão bụi", "Dust storm"), none: L("Không có khí quyển", "No atmosphere") };
  /* p: { world, age, lat, lon, h (m), el (Sun, degrees), ls (Mars season), veg 0..1, heat, slot } -> what it is like there */
  function report(p) {
    const s = Math.sin(p.el * Math.PI / 180);
    if (p.world === "moon" || p.world === "mercury") { const hot = p.world === "moon" ? 394 : 700, cold = p.world === "moon" ? 95 : 100, k = s > 0 ? Math.max(cold, hot * s ** 0.25) : cold; return { kind: "none", name: NAMES.none, temp: Math.round(k - 273), wind: 0, amount: 0, murk: 0, haze: 1, cloud: 0 }; }
    const a = rnd(p.lat * 0.5, p.lon * 0.5, p.slot, 3), b = rnd(p.lat, p.lon, p.slot, 7), c = rnd(p.slot, p.lat + p.lon, 11);
    if (p.world === "mars") {
      const season = p.ls >= 180 && p.ls <= 330 ? 1 : 0.35, temp = -78 + 62 * Math.max(0, s) * Math.max(0.2, 1 - Math.abs(p.lat) / 90) + 12 * (season - 0.35) - Math.max(0, p.h) * 0.0009 + (s < 0 ? -8 : 0), kind = a < 0.16 * season ? "dust" : a < 0.30 + 0.35 * season ? "blow" : "haze";
      return { kind, name: NAMES[kind], temp: Math.round(temp), wind: Math.round(kind === "dust" ? 18 + b * 12 : kind === "blow" ? 8 + b * 8 : 2 + b * 5), amount: kind === "dust" ? 1 : kind === "blow" ? 0.45 : 0.12, murk: kind === "dust" ? 0.62 : 0, haze: kind === "dust" ? 9 : kind === "blow" ? 2.1 : 1, cloud: 0, devils: kind !== "dust" && p.el > 22 && p.h < 9000 };
    }
    const q = Math.sin(p.lat * Math.PI / 180) ** 2, temp = p.heat[0] - p.heat[1] * q - Math.max(0, p.h) * 0.0062 + 5 * Math.max(0, s) - 2 + (b - 0.5) * 6 + (p.decl || 0) / 23.44 * 14 * Math.sin(p.lat * Math.PI / 180), wet = p.veg * 0.62 + 0.10, dry = p.veg < 0.12 && temp > 12; let kind = "clear";
    if (dry) kind = a < 0.22 ? "sand" : "clear"; else if (a < wet * 0.55) kind = temp < 0.5 ? "snow" : temp > 20 && a < wet * 0.17 ? "storm" : "rain"; else if (a < wet * 0.55 + 0.33) kind = "cloud"; else if (temp < -6 && a < 0.45) kind = "snow";
    return { kind, name: NAMES[kind], temp: Math.round(temp), wind: Math.round(({ storm: 14, rain: 6, snow: 7, sand: 12, cloud: 4, clear: 2 })[kind] + c * 6), amount: ({ storm: 1, rain: 0.6, snow: 0.7, sand: 0.8 })[kind] || 0, murk: ({ storm: 0.82, rain: 0.5, snow: 0.45, sand: 0.35 })[kind] || 0, haze: ({ storm: 5, rain: 3.6, snow: 5, sand: 7, cloud: 1.4 })[kind] || 1, cloud: ({ clear: 0.32, sand: 0.2, cloud: 0.72 })[kind] || 0.92 };
  }
  const N = 2600, BOX = 46;
  class Weather {
    constructor(lowEnd) {
      const n = lowEnd ? 1100 : N, p = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const q = [Math.random(), Math.random(), Math.random()]; p.set(q, i * 6); p.set(q, i * 6 + 3); e[i * 2 + 1] = 1; }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("e", new T.BufferAttribute(e, 1));
      this.u = { uOff: { value: new T.Vector3() }, uV: { value: new T.Vector3() }, uCol: { value: new T.Vector4() }, uBox: { value: BOX }, uAmt: { value: 0 } }; this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(60, 1, 0.3, 120); this.now = null; this.k = { amount: 0, murk: 0, haze: 1, cloud: 0.4, wind: 0 }; this.flash = 0; this.next = 6; this.low = 1; this.off = new T.Vector3();
      const m = this.mesh = new T.LineSegments(g, new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false,
        vertexShader: "attribute float e; uniform vec3 uOff, uV; uniform float uBox, uAmt; varying float a; void main(){ vec3 q = (fract(position + uOff / uBox) - .5) * uBox; float d = length(q); a = smoothstep(uBox * .5, uBox * .2, d) * smoothstep(1.2, 4., d) * step(fract(position.x * 91.7 + position.y * 37.3), uAmt); gl_Position = projectionMatrix * viewMatrix * vec4(q + uV * e, 1.); }",
        fragmentShader: "uniform vec4 uCol; varying float a; void main(){ gl_FragColor = vec4(uCol.rgb, uCol.a * a); }" })); m.frustumCulled = false; this.scene.add(m);
    }
    set(r, jump) { this.now = r; if (jump) Object.assign(this.k, { amount: r.amount, murk: r.murk, haze: r.haze, cloud: r.cloud, wind: r.wind }); }
    get rain() { return this.now && (this.now.kind === "rain" || this.now.kind === "storm") ? this.k.amount * this.low : 0; }
    get sand() { return this.now && /dust|blow|sand/.test(this.now.kind) ? this.k.amount * this.low : 0; }
    /* v: speed of the ship as x east, y up, z south (m/s); returns true when lightning strikes */
    step(dt, v, day, warm, low) {
      const r = this.now; if (!r) return false; const f = 1 - Math.exp(-dt * 0.5), k = this.k; for (const n of ["amount", "murk", "haze", "cloud", "wind"]) k[n] += (r[n] - k[n]) * f;
      const fall = { rain: 9, storm: 11, snow: 1.6 }[r.kind] || 0.4, slow = Math.min(1, 85 / Math.max(1, v.length())), wx = k.wind * 0.8, rel = this.u.uV.value.set(wx - v.x * slow, -fall - v.y * slow, k.wind * 0.35 - v.z * slow);   // drops cannot be followed at full speed, so the stream is slowed for the eye
      this.off.addScaledVector(rel, dt); for (const a of ["x", "y", "z"]) this.off[a] %= BOX; this.u.uOff.value.copy(this.off); rel.multiplyScalar(r.kind === "snow" ? 0.012 : 0.022); const l = rel.length(), min = r.kind === "snow" ? 0.09 : 0.12; if (l < min) rel.multiplyScalar(min / Math.max(l, 1e-4));
      const b = 0.12 + 0.88 * day, c = { rain: [0.72, 0.80, 0.90, 0.30], storm: [0.72, 0.80, 0.90, 0.36], snow: [0.96, 0.98, 1, 0.75] }[r.kind] || (warm ? [0.86, 0.58, 0.36, 0.34] : [0.80, 0.68, 0.50, 0.34]); this.u.uCol.value.set(c[0] * b, c[1] * b, c[2] * b, c[3]); this.low = low; this.u.uAmt.value = k.amount * low; this.mesh.visible = k.amount * low > 0.02;
      this.flash *= Math.exp(-dt * 5); if (r.kind === "storm") { this.next -= dt; if (this.next < 0) { this.next = 7 + Math.random() * 11; this.flash = 1; return true; } } return false;
    }
    draw(renderer, cam) { if (!this.mesh.visible) return; const c = this.cam; c.quaternion.copy(cam.quaternion); if (c.aspect !== cam.aspect || c.fov !== cam.fov) { c.aspect = cam.aspect; c.fov = cam.fov; c.updateProjectionMatrix(); } renderer.clearDepth(); renderer.render(this.scene, c); }
  }
  window.ExploreWeather = Weather; Weather.report = report; Weather.NAMES = NAMES; Weather.ss = ss;
})();
