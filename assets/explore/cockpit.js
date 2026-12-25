/* SKY-163/164: the cabin around the viewer. White moulded shell, one floating slab of three displays and touch-first controls in the
   spirit of today's crew capsules, with SkywardX's own twist: a pyramid-shaped window frame and a green pyramid as the jump core.
   Built in code, no model files, no logos of others. Units are about metres, the viewer's eye is at 0,0,0 looking to -z. */
(function () {
  "use strict";
  const T = window.THREE, SW = 512, SH = 300, SS = 1.5;
  function screen() { const c = document.createElement("canvas"); c.width = SW * SS; c.height = SH * SS; const t = new T.CanvasTexture(c), g = c.getContext("2d"); g.scale(SS, SS); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return { c, g, t, w: SW, h: SH }; }
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  /* the window opening, as azimuth and elevation; a = 0..2 pi around it */
  function rim(a) { const c = Math.cos(a), s = Math.sin(a), n = s > 0 ? 2.6 : 5; return [0.92 * Math.sign(c) * Math.abs(c) ** (2 / n), (s > 0 ? 0.475 : -0.262) * Math.abs(s) ** (2 / n)]; }
  const dir = (az, el, r) => [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, -Math.cos(az) * Math.cos(el) * r];
  function surf(nu, nv, f, mat) {                                  // f(u, v) gives x, y, z and a shade that stands in for soft shadow
    const p = [], c = [], uv = [], ix = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv), k = q[3] == null ? 1 : q[3]; p.push(q[0], q[1], q[2]); c.push(k, k, k); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1; ix.push(a, b, d, b, d + 1, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return new T.Mesh(g, mat);
  }
  /* what glossy parts reflect: a dim cabin with two soft light panels */
  function room(renderer) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 128; const g = c.getContext("2d"), l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, "#8d959e"); l.addColorStop(0.45, "#4a5058"); l.addColorStop(1, "#15181c"); g.fillStyle = l; g.fillRect(0, 0, 256, 128);
    g.filter = "blur(3px)"; g.fillStyle = "#fff"; g.fillRect(40, 18, 46, 9); g.fillRect(170, 18, 46, 9); const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding;
    const p = new T.PMREMGenerator(renderer), e = p.fromEquirectangular(t).texture; t.dispose(); p.dispose(); return e;
  }
  /* seams, fasteners and a faint weave on the white panels */
  function panels() {
    const c = document.createElement("canvas"); c.width = 2048; c.height = 1024; const g = c.getContext("2d"); g.fillStyle = "#f3f4f5"; g.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},.03)`; g.fillRect(Math.random() * 2048, Math.random() * 1024, 2, 1); }
    const line = (x0, y0, x1, y1) => { g.strokeStyle = "rgba(40,46,54,.62)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0 + 2.5, y0 + 2.5); g.lineTo(x1 + 2.5, y1 + 2.5); g.stroke(); };
    for (const y of [235, 520]) line(0, y, 2048, y);
    for (let i = 0; i < 16; i++) { const x = 64 + i * 128; line(x, i % 2 ? 235 : 90, x, i % 2 ? 1024 : 520); for (const y of [255, 500]) for (const o of [-14, 14]) { g.fillStyle = "rgba(60,66,74,.6)"; g.beginPath(); g.arc(x + o, y, 4, 0, 7); g.fill(); } }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.wrapS = T.RepeatWrapping; t.anisotropy = 8; return t;
  }

  class Cockpit {
    constructor(renderer) {
      const s = this.scene = new T.Scene(), body = this.body = new T.Group(), env = room(renderer), M = this.mats = []; s.add(body); this.k = 0;
      const mat = (o) => { const m = new T.MeshStandardMaterial(Object.assign({ envMap: env, side: T.DoubleSide }, o)); m.userData.env = o.envMapIntensity || 1; M.push(m); return m; }, add = (...o) => (body.add(...o), o[0]);
      const white = mat({ color: 0xc9cdd2, roughness: 0.6, metalness: 0, vertexColors: true, map: panels(), envMapIntensity: 0.55 }), plain = mat({ color: 0xc4c9ce, roughness: 0.45, metalness: 0, vertexColors: true, envMapIntensity: 0.6 });
      const black = mat({ color: 0x0a0c0f, roughness: 0.22, metalness: 0.1, envMapIntensity: 0.9 }), rubber = mat({ color: 0x14171b, roughness: 0.9, envMapIntensity: 0.3 }), steel = mat({ color: 0xaab1b8, roughness: 0.28, metalness: 0.95, envMapIntensity: 1.2 });
      const PI2 = Math.PI * 2, out = (a, k, r) => { const q = rim(a); return dir(q[0] * k, q[1] * k, r); };
      /* window reveal: dark seal, light line, then the white shell that wraps around and becomes the console below */
      add(surf(160, 3, (u, v) => out(u * PI2, 1 + v * 0.03, 1.27 - v * 0.05), rubber));
      this.strip = new T.MeshBasicMaterial({ color: 0xcfe6ff, toneMapped: false, side: T.DoubleSide }); add(surf(160, 1, (u, v) => out(u * PI2, 1.031 + v * 0.008, 1.219 - v * 0.004), this.strip));
      add(surf(160, 5, (u, v) => [...out(u * PI2, 1.04 + v * 0.06, 1.214 - 0.114 * ss(0, 1, v)), 0.62 + 0.38 * v], plain));
      add(surf(160, 40, (u, v) => { const a = u * PI2, low = ss(0.15, -0.75, Math.sin(a)), k = 1.10 + v * 2.05; return [...out(a, k, 1.10 - 0.24 * low * ss(0, 0.55, v) - 0.10 * v), (0.74 + 0.26 * ss(0, 0.10, v)) * (1 - 0.42 * low * ss(0.08, 0.5, v)) * (1 - 0.25 * ss(0.5, 1, v))]; }, white));
      const floor = add(new T.Mesh(new T.CircleGeometry(1.0, 40), rubber)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.64;
      /* pyramid frame: two slim pillars leaning towards each other */
      const bar = (pts, w, d, m) => { const cv = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), sh = new T.Shape(), r = Math.min(w, d) * 0.8; sh.moveTo(-w + r, -d); sh.lineTo(w - r, -d); sh.quadraticCurveTo(w, -d, w, -d + r); sh.lineTo(w, d - r); sh.quadraticCurveTo(w, d, w - r, d); sh.lineTo(-w + r, d); sh.quadraticCurveTo(-w, d, -w, d - r); sh.lineTo(-w, -d + r); sh.quadraticCurveTo(-w, -d, -w + r, -d); return add(new T.Mesh(new T.ExtrudeGeometry(sh, { steps: 36, curveSegments: 5, extrudePath: cv, bevelEnabled: false }), m)); };
      const pole = mat({ color: 0xbfc4ca, roughness: 0.42, metalness: 0, envMapIntensity: 0.6 }), lean = (k, r) => { const a = dir(k * 0.76, -0.31, r), b = dir(k * 0.17, 0.57, r); return [0, 0.25, 0.5, 0.75, 1].map((q) => { const b0 = 0.05 * 4 * q * (1 - q); return [a[0] + (b[0] - a[0]) * q + k * b0 * 0.5, a[1] + (b[1] - a[1]) * q + b0 * 0.4, a[2] + (b[2] - a[2]) * q - b0]; }); };
      for (const k of [-1, 1]) { bar(lean(k, 1.13), 0.0105, 0.016, pole); bar(lean(k, 1.15), 0.0155, 0.006, rubber); }
      /* the display slab: one gently curved sheet of black glass */
      const slab = this.slab = new T.Group(); body.add(slab); const RC = 1.6, at = (x, y, o) => { const a = x / RC, r = RC - o; return [Math.sin(a) * r, y, 0.0 - Math.cos(a) * r + RC]; }, sheet = (x0, x1, y0, y1, o, m) => surf(24, 1, (u, v) => at(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, o), m);
      const HW = 0.415, HH = 0.088, W = 0.262, H = W * SH / SW, rr = 0.010, line = [];
      for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { const q0 = line.length; for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2, u = [Math.cos(a), Math.sin(a)]; line.push([sx * (HW - rr + rr * u[0]), sy * (HH - rr + rr * u[1])]); } if (sx * sy < 0) line.push(...line.splice(q0).reverse()); }
      const loop = []; line.forEach((a, i) => { const b = line[(i + 1) % line.length], n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.03)); for (let k = 0; k < n; k++) loop.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }); loop.push(loop[0]);
      const lip = [[-0.0025, 0.0010], [0.0005, 0.0032], [0.0035, 0.0010], [0.0045, -0.004], [0.0035, -0.016]];
      slab.add(surf(loop.length - 1, 4, (u, v) => { const q = loop[Math.round(u * (loop.length - 1))], g = lip[Math.round(v * 4)]; return at(q[0] * (HW + g[0]) / HW, q[1] * (HH + g[0]) / HH, g[1]); }, mat({ color: 0xd9dde2, roughness: 0.35, metalness: 0.1, envMapIntensity: 0.8 })), sheet(-HW, HW, -HH, HH, 0.0002, black));
      this.screens = [-1, 0, 1].map((k) => { const S = screen(), x = k * (W + 0.007), m = new T.MeshBasicMaterial({ map: S.t, toneMapped: false }); slab.add(sheet(x - W / 2, x + W / 2, -H / 2, H / 2, 0.002, m)); return S; });
      this.under = new T.MeshBasicMaterial({ color: 0xcfe6ff, toneMapped: false, side: T.DoubleSide }); slab.add(sheet(-HW * 0.9, HW * 0.9, -HH - 0.0085, -HH - 0.0055, 0.001, this.under));
      slab.position.set(0, -0.258, -0.80); slab.rotation.x = -0.30;
      const arm = add(new T.Mesh(new T.BoxGeometry(0.20, 0.20, 0.03), rubber)); arm.position.set(0, -0.40, -0.81); arm.rotation.x = -0.3;
      /* jump core on the left, jump lever on the right */
      const base = (x) => { const b = add(new T.Mesh(new T.CylinderGeometry(0.052, 0.060, 0.022, 48), black)); b.position.set(x, -0.352, -0.74); const r = add(new T.Mesh(new T.TorusGeometry(0.053, 0.0022, 8, 64), steel)); r.rotation.x = Math.PI / 2; r.position.set(x, -0.341, -0.74); return b; }; base(-0.545); base(0.545);
      this.core = new T.MeshStandardMaterial({ color: 0x063a20, roughness: 0.14, metalness: 0.2, envMap: env, envMapIntensity: 0.45, emissive: 0x03803f, emissiveIntensity: 0.3, flatShading: true }); this.pyr = new T.Mesh(new T.ConeGeometry(0.046, 0.066, 4, 1), this.core); this.pyr.position.set(-0.545, -0.300, -0.74);
      const star = new T.Shape(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 0.0032 : 0.012; star[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r); } this.star = new T.Mesh(new T.ShapeGeometry(star), new T.MeshBasicMaterial({ color: 0xffe9b8, toneMapped: false, side: T.DoubleSide })); this.star.position.set(-0.545, -0.253, -0.74); add(this.pyr, this.star);
      this.lever = new T.Group(); this.lever.position.set(0.545, -0.345, -0.74); const stem = new T.Mesh(new T.CylinderGeometry(0.006, 0.008, 0.075, 16), steel), grip = new T.Mesh(new T.CapsuleGeometry(0.013, 0.05, 6, 16), rubber), ring = new T.Mesh(new T.TorusGeometry(0.0135, 0.0016, 8, 32), this.under); stem.position.y = 0.037; grip.rotation.z = Math.PI / 2; grip.position.y = 0.080; ring.rotation.y = Math.PI / 2; ring.position.y = 0.080; this.lever.add(stem, grip, ring); body.add(this.lever);
      /* glass: a faint reflection that grows towards the edges and catches the Sun */
      this.glass = new T.Mesh(new T.SphereGeometry(1.5, 40, 28), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uSun: { value: new T.Vector3() }, uCol: { value: new T.Color(1, 1, 1) }, uAmt: { value: 1 } },
        vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "varying vec3 v; uniform vec3 uSun, uCol; uniform float uAmt; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } void main(){ vec3 d = normalize(v); float c = max(dot(d, uSun), 0.); float edge = pow(clamp(1. + d.z * .98, 0., 1.), 1.6) * .05; float streak = smoothstep(.02, .0, abs(d.x * .8 + d.y - .52)) * .018 + smoothstep(.05, .0, abs(d.x * .8 + d.y - .66)) * .012; vec2 q = floor(d.xy * 420.); float dust = step(.9965, h(q)) * pow(c, 3.) * .16; gl_FragColor = vec4(uCol * (edge + streak + dust + pow(c, 22.) * .07) * uAmt, 1.); }" }));
      s.add(this.glass);
      this.sun = new T.DirectionalLight(0xffffff, 2.2); this.hemi = new T.HemisphereLight(0xffffff, 0x443322, 0.55); this.fill = new T.PointLight(0xcfe6ff, 0.12, 1.6); this.fill.position.set(0, -0.12, -0.55); this.glow = new T.PointLight(0x2fe39a, 0, 0.6); this.glow.position.set(-0.545, -0.25, -0.70); s.add(this.sun, this.hemi, this.fill, this.glow);
    }
    light(dirCam, sunColor, sunPower, skyColor, groundColor, amb) {
      this.sun.position.copy(dirCam).multiplyScalar(5); this.sun.color.copy(sunColor); this.sun.intensity = sunPower * 0.62 * ss(0.75, 0.1, dirCam.z);   // a Sun behind the ship cannot shine through the hull
      this.hemi.color.copy(skyColor); this.hemi.groundColor.copy(groundColor); this.hemi.intensity = amb * 0.46; const e = Math.min(1, 0.22 + amb * 0.4); for (const m of this.mats) m.envMapIntensity = m.userData.env * e;
      const u = this.glass.material.uniforms; u.uSun.value.copy(dirCam); u.uCol.value.copy(skyColor).lerp(sunColor, 0.4); u.uAmt.value = sunPower > 0 ? 1 : 0.35;
    }
    /* k = 0 cruising, 1 = in the jump */
    jump(k, t) {
      this.k = k; const c = this.strip.color.setRGB(0.80, 0.90, 1).lerp(new T.Color(0.18, 1, 0.62), k); this.under.color.copy(c); this.core.emissiveIntensity = 0.35 + 1.0 * k * (0.9 + 0.1 * Math.sin(t * 6)); this.glow.intensity = 0.05 + k * 0.7; this.fill.color.copy(c); this.fill.intensity = 0.12 + 0.2 * k;
      this.pyr.rotation.y = Math.PI / 4 + t * (0.25 + 2.2 * k); this.star.rotation.y = Math.sin(t * 0.7) * 0.6; this.lever.rotation.x = 0.35 - 0.95 * k;
    }
    sway(t, k, roll) { this.body.position.set(Math.sin(t * 1.7) * 0.0022 * k - roll * 0.012, Math.sin(t * 2.3) * 0.0028 * k, 0); this.body.rotation.z = Math.sin(t * 1.1) * 0.0016 * k; }
  }
  window.ExploreCockpit = Cockpit;
})();
