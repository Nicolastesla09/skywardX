/* SKY-163: the cabin around the viewer: canopy frame, dashboard with three working screens, glass. Built in code, no model files. */
(function () {
  "use strict";
  const T = window.THREE;
  function screen(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return { c, g: c.getContext("2d"), t }; }
  class Cockpit {
    constructor() {
      const s = this.scene = new T.Scene(), body = this.body = new T.Group(); s.add(body);
      const grain = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 118 + Math.random() * 40 + (Math.random() < 0.012 ? 55 : 0); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(7, 2); return t; })();
      const dark = new T.MeshStandardMaterial({ color: 0x23272c, roughness: 0.82, metalness: 0.15, roughnessMap: grain, bumpMap: grain, bumpScale: 0.0012, side: T.DoubleSide });
      const metal = new T.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.42, metalness: 0.75, roughnessMap: grain }), trim = new T.MeshStandardMaterial({ color: 0x8d9299, roughness: 0.32, metalness: 0.9 }), rubber = new T.MeshStandardMaterial({ color: 0x0e1012, roughness: 0.95 });
      const lathe = (pts, a, m) => { const g = new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), 72, Math.PI - a, 2 * a), o = new T.Mesh(g, m); body.add(o); return o; };
      lathe([[1.02, -0.385], [1.0, -0.345], [0.95, -0.325], [0.87, -0.322], [0.80, -0.332], [0.785, -0.35]], 1.95, dark);        // hood
      lathe([[0.785, -0.35], [0.80, -0.365], [0.735, -0.60], [0.70, -0.625], [0.60, -0.64], [0.56, -0.70], [0.55, -0.95]], 1.95, dark);
      lathe([[0.788, -0.348], [0.792, -0.353], [0.786, -0.357]], 1.95, trim); lathe([[1.06, -0.40], [1.04, -0.36], [1.0, -0.345]], 1.95, metal);
      /* canopy frame: flat bars swept along curves */
      const bar = (pts, w, d, m) => { const cv = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), sh = new T.Shape(), r = Math.min(w, d) * 0.45; sh.moveTo(-w + r, -d); sh.lineTo(w - r, -d); sh.quadraticCurveTo(w, -d, w, -d + r); sh.lineTo(w, d - r); sh.quadraticCurveTo(w, d, w - r, d); sh.lineTo(-w + r, d); sh.quadraticCurveTo(-w, d, -w, d - r); sh.lineTo(-w, -d + r); sh.quadraticCurveTo(-w, -d, -w + r, -d);
        const o = new T.Mesh(new T.ExtrudeGeometry(sh, { steps: 40, curveSegments: 4, extrudePath: cv, bevelEnabled: false }), m); body.add(o); return o; };
      for (const k of [-1, 1]) {
        bar([[k * 0.80, -0.38, -0.66], [k * 0.79, -0.02, -0.68], [k * 0.68, 0.34, -0.62], [k * 0.44, 0.62, -0.46], [k * 0.2, 0.74, -0.3]], 0.026, 0.02, metal);
        bar([[k * 0.775, -0.38, -0.65], [k * 0.765, -0.02, -0.67], [k * 0.658, 0.33, -0.61], [k * 0.425, 0.605, -0.45], [k * 0.19, 0.72, -0.29]], 0.008, 0.007, rubber);
        bar([[k * 1.0, -0.37, -0.25], [k * 1.03, -0.3, 0.1], [k * 1.0, -0.3, 0.5]], 0.03, 0.04, metal);
      }
      bar([[-0.72, 0.22, -0.65], [-0.38, 0.375, -0.82], [0, 0.42, -0.88], [0.38, 0.375, -0.82], [0.72, 0.22, -0.65]], 0.02, 0.018, metal);
      const bolt = new T.InstancedMesh(new T.CylinderGeometry(0.0055, 0.0055, 0.006, 8), trim, 44), M = new T.Matrix4(), Q = new T.Quaternion(); let n = 0;
      for (let i = 0; i < 44; i++) { const a = -1.5 + 3 * i / 43; M.compose(new T.Vector3(Math.sin(a) * 0.905, -0.3215, -Math.cos(a) * 0.905), Q, new T.Vector3(1, 1, 1)); bolt.setMatrixAt(n++, M); } body.add(bolt);
      /* three screens on the dashboard face */
      this.screens = [-0.52, 0, 0.52].map((a, i) => {
        const S = screen(512, i === 1 ? 288 : 300), g = new T.Group(), w = i === 1 ? 0.34 : 0.27, h = w * S.c.height / 512;
        const p = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: S.t, toneMapped: false })); p.position.z = 0.0075; const b = new T.Mesh(new T.BoxGeometry(w + 0.026, h + 0.026, 0.012), rubber); g.add(b, p);
        g.position.set(Math.sin(a) * 0.752, -0.468, -Math.cos(a) * 0.752); g.rotation.set(0, -a, 0, "YXZ"); g.rotation.x = -0.27; body.add(g); return S;
      });
      const btn = new T.InstancedMesh(new T.BoxGeometry(0.013, 0.008, 0.006), new T.MeshBasicMaterial({ toneMapped: false }), 60), col = new T.Color(); n = 0;
      for (const a0 of [-0.94, -0.27, 0.27, 0.94]) for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { const a = a0 + (c - 1) * 0.026, R = 0.785 - r * 0.0066; Q.setFromEuler(new T.Euler(-0.27, -a, 0, "YXZ")); M.compose(new T.Vector3(Math.sin(a) * R, -0.405 - r * 0.026, -Math.cos(a) * R), Q, new T.Vector3(1, 1, 1)); btn.setMatrixAt(n, M); const q = (r * 7 + c * 3 + Math.round(a0 * 10)) % 6; btn.setColorAt(n++, col.setHex(q === 0 ? 0xffb347 : q === 1 ? 0x5fd3a5 : q === 2 ? 0xd9e6f2 : 0x39424c)); } body.add(btn);
      /* glass: a faint reflection that grows towards the edges and catches the Sun */
      this.glass = new T.Mesh(new T.SphereGeometry(1.5, 40, 28), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uSun: { value: new T.Vector3() }, uCol: { value: new T.Color(1, 1, 1) }, uAmt: { value: 1 } },
        vertexShader: "varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: "varying vec3 v; uniform vec3 uSun, uCol; uniform float uAmt; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } void main(){ vec3 d = normalize(v); float c = max(dot(d, uSun), 0.); float edge = pow(clamp(1. + d.z * .98, 0., 1.), 1.6) * .05; float streak = smoothstep(.02, .0, abs(d.x * .8 + d.y - .52)) * .018 + smoothstep(.05, .0, abs(d.x * .8 + d.y - .66)) * .012; vec2 q = floor(d.xy * 420.); float dust = step(.9965, h(q)) * pow(c, 3.) * .16; gl_FragColor = vec4(uCol * (edge + streak + dust + pow(c, 22.) * .07) * uAmt, 1.); }" }));
      s.add(this.glass);
      this.sun = new T.DirectionalLight(0xffffff, 2.2); this.hemi = new T.HemisphereLight(0xffffff, 0x443322, 0.55); this.panel = new T.PointLight(0x9fd8ff, 0.25, 1.3); this.panel.position.set(0, -0.3, -0.45); s.add(this.sun, this.hemi, this.panel);
    }
    light(dirCam, sunColor, sunPower, skyColor, groundColor, amb) { this.sun.position.copy(dirCam).multiplyScalar(5); this.sun.color.copy(sunColor); this.sun.intensity = sunPower; this.hemi.color.copy(skyColor); this.hemi.groundColor.copy(groundColor); this.hemi.intensity = amb; this.glass.material.uniforms.uSun.value.copy(dirCam); this.glass.material.uniforms.uCol.value.copy(skyColor).lerp(sunColor, 0.4); this.glass.material.uniforms.uAmt.value = sunPower > 0 ? 1 : 0.35; }
    sway(t, k, roll) { this.body.position.set(Math.sin(t * 1.7) * 0.0022 * k - roll * 0.012, 0.082 + Math.sin(t * 2.3) * 0.0028 * k, 0); this.body.rotation.z = Math.sin(t * 1.1) * 0.0016 * k; }
  }
  window.ExploreCockpit = Cockpit;
})();
