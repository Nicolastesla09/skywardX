/* SKY-179: the ship seen from outside (hull, engine light, boost flame, lines off the wing tips, soot and wet), and the
   cameras: behind the ship with a little lag, a glance back at the sea, the seat in the cabin and the rear camera. */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRoute, W = window.JourneyWorld, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const HULL = `varying vec3 vP, vC, vN, vL; varying float vId; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vL = position; vC = color; vId = uv.x; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const HULL_F = `
    uniform float uSoot, uDamp; varying vec3 vP, vC, vN, vL; varying float vId;
    void main(){
      vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(cameraPosition - vP), r = reflect(-V, N);
      vec4 n = texture2D(uNoise, vL.xz / 4.3), m = texture2D(uNoise, vL.xz * 0.9 + vL.y);
      float soot = smoothstep(1.0 - uSoot * 0.75, 1.25 - uSoot * 0.6, n.r * 0.6 + m.g * 0.4) + uSoot * 0.18;
      int id = int(vId + 0.5);   // 0 paint, 20 glass, 21 engine mouth, 22 lamp, 23 bare metal
      if (id == 21 || id == 22) { gl_FragColor = vec4(haze(vC * (id == 21 ? 2.6 : 1.9), vP), 1.0);${W.END} return; }
      if (id == 20 || id == 23) soot *= 0.45;
      vec3 col = mix(vC * (0.92 + 0.16 * m.g), vec3(0.022, 0.018, 0.016), clamp(soot, 0.0, 0.85));
      float sun = max(dot(N, uSunDir), 0.0);
      vec3 env = r.y > 0.0 ? skyBase(r) : mix(skyBase(vec3(r.x, 0.02, r.z)), uGnd * 1.6, clamp(-r.y * 3.0, 0.0, 1.0));
      float fres = 0.07 + 0.93 * pow(1.0 - max(dot(N, V), 0.0), 4.0), gloss = 1.0 - 0.6 * soot + uDamp * 0.6;
      vec3 light = uSunCol * sun * 0.85 + mix(uGnd, uAmb, N.y * 0.5 + 0.5) * 1.6 + uGlow * 1.2, lit;
      float spark = pow(max(dot(r, uSunDir), 0.0), id == 20 ? 220.0 : 40.0);
      if (id == 20) lit = col * light * 0.35 + env * (0.16 + 0.84 * fres) * gloss + uSunCol * spark * 2.5;
      else if (id == 23) lit = col * light * 0.5 + col * env * 1.3 * gloss + env * fres * 0.4 + uSunCol * col * spark * 2.0;
      else lit = col * light + env * fres * 0.45 * gloss + uSunCol * spark * 0.5 * gloss;
      lit += col * uBlastL * max(dot(N, uImpact) * 0.8 + 0.2, 0.0);
      gl_FragColor = vec4(haze(lit, vP), 1.0);${W.END}
    }`;

  function stand() {
    const M = W.M, hull = [0.42, 0.43, 0.45], dark = [0.06, 0.07, 0.09], trim = [0.45, 0.28, 0.08];
    const body = new T.LatheGeometry([[0, -5], [0.45, -4.3], [0.95, -2.6], [1.25, -0.4], [1.2, 2.0], [0.85, 3.4], [0.02, 3.5]].map((a) => new T.Vector2(...a)), 18); body.rotateX(Math.PI / 2); body.scale(1.15, 0.72, 1);
    const wing = (sg) => { const s = new T.Shape(); s.moveTo(sg * 1.0, -0.6); s.lineTo(sg * 4.9, 2.4); s.lineTo(sg * 4.9, 3.1); s.lineTo(sg * 1.0, 2.8); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }); g.rotateX(Math.PI / 2); return g; };
    const pod = () => { const g = new T.CylinderGeometry(0.5, 0.62, 2.4, 12); g.rotateX(Math.PI / 2); return g; };
    return W.join([[body, hull], [wing(1), hull, M(0, 0.02, 0)], [wing(-1), hull, M(0, 0.02, 0)], [new T.SphereGeometry(0.75, 14, 10), dark, M(0, 0.62, -1.9, 0.9, 0.62, 1.8)], [pod(), trim, M(-1.55, -0.1, 2.2)], [pod(), trim, M(1.55, -0.1, 2.2)], [new T.BoxGeometry(0.12, 1.5, 1.3), hull, M(-1.0, 0.9, 2.7, 1, 1, 1, -0.5, 0, 0.35)], [new T.BoxGeometry(0.12, 1.5, 1.3), hull, M(1.0, 0.9, 2.7, 1, 1, 1, -0.5, 0, -0.35)]]);
  }

  class Ship {
    constructor(scene) {
      this.u = Object.assign({}, W.U, { uSoot: { value: 0 }, uDamp: { value: 0 } });
      this.material = new T.ShaderMaterial({ uniforms: this.u, vertexShader: HULL, fragmentShader: "precision highp float;\n" + W.COMMON + HULL_F, vertexColors: true, side: T.DoubleSide });
      this.group = new T.Group(); this.group.rotation.order = "YXZ"; scene.add(this.group);
      this.body = new T.Mesh(stand(), this.material); this.group.add(this.body);
      /* engine light: a hot disc and a flame that grows with boost */
      const flameU = this.flameU = { uTime: W.U.uTime, uNoise: W.U.uNoise, uPow: { value: 0 } };
      const flameG = new T.ConeGeometry(0.42, 1, 12, 8, true); flameG.rotateX(Math.PI / 2); flameG.translate(0, 0, 0.5);
      const flameM = new T.ShaderMaterial({ uniforms: flameU, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
        vertexShader: "varying vec2 v; varying float vK; void main(){ v = uv; vK = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform float uTime, uPow; uniform sampler2D uNoise; varying vec2 v; varying float vK; void main(){ float n = texture2D(uNoise, vec2(v.x * 3.0, vK * 0.6 - uTime * 3.0)).g; float a = pow(max(1.0 - vK, 0.0), 1.6) * (0.55 + 0.9 * n); vec3 c = mix(vec3(0.35, 0.65, 1.0), vec3(1.0, 0.55, 0.18), smoothstep(0.1, 0.8, vK) * uPow); gl_FragColor = vec4(c * (1.3 + 1.4 * uPow), a); }" });
      const disc = new T.MeshBasicMaterial({ color: 0x9fdcff, toneMapped: false });
      this.engines = [-1, 1].map((sg) => { const d = new T.Mesh(new T.CircleGeometry(0.36, 16), disc), f = new T.Mesh(flameG, flameM); this.group.add(d, f); return { d, f, sg }; });
      /* thin lines of vapour from the wing tips, laid along where the tips have been */
      this.N = 9; this.trails = [-1, 1].map((sg) => {
        const g = new T.BufferGeometry(), p = new Float32Array(this.N * 6), a = new Float32Array(this.N * 2), ix = [];
        for (let i = 0; i < this.N; i++) { a[i * 2] = a[i * 2 + 1] = 1 - i / (this.N - 1); if (i < this.N - 1) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
        g.setAttribute("position", new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute("aK", new T.BufferAttribute(a, 1)); g.setIndex(ix);
        const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: flameU, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: "attribute float aK; varying float vK; void main(){ vK = aK; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform float uPow; varying float vK; void main(){ gl_FragColor = vec4(0.85, 0.9, 0.95, vK * vK * (0.07 + 0.3 * uPow)); }" }));
        m.frustumCulled = false; scene.add(m); return { m, p, sg, tip: new T.Vector3(), started: false };
      });
      this.tmp = new T.Vector3(); this.fit();
    }
    /* where the engines and wing tips are, from the size of whatever hull is shown */
    fit() {
      const g = this.body.geometry; g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x, len = b.max.z - b.min.z;
      this.size = { w, len, back: b.max.z, tipX: b.max.x * 0.97, tipY: 0.05, tipZ: b.min.z + len * 0.8 };
      /* engine mouths: the rearmost points away from the middle line */
      const p = g.attributes.position; let n = 0, x = 0, y = 0, z = -1e9;
      for (let i = 0; i < p.count; i++) if (p.getZ(i) > b.max.z - len * 0.06 && Math.abs(p.getX(i)) > 0.2 && Math.abs(p.getX(i)) < w * 0.3) { x += Math.abs(p.getX(i)); y += p.getY(i); z = Math.max(z, p.getZ(i)); n++; }
      this.jet = n ? { x: x / n, y: y / n, z } : { x: w * 0.16, y: -0.1, z: b.max.z - 0.1 };
    }
    /* the modelled hull has its own glowing mouths; rig says where they are */
    model(geo, info) {
      if (!geo) return; this.body.geometry.dispose(); this.body.geometry = geo; this.fit();
      if (info && info.engines) { this.mouths = info.engines; this.mouth = info.nozzleRadius || 0.6; for (const e of this.engines) e.d.visible = false; }
    }
    update(x, y, z, yaw, pitch, roll, boost, time, soot, damp) {
      this.group.position.set(x, y, z); this.group.rotation.set(pitch, yaw, roll); this.group.updateMatrixWorld();
      this.u.uSoot.value = soot; this.u.uDamp.value = damp; this.flameU.uPow.value = boost;
      for (const e of this.engines) { const at = this.mouths && this.mouths[e.sg < 0 ? 0 : 1]; if (at) e.d.position.set(at[0], at[1], at[2]); else e.d.position.set(e.sg * this.jet.x, this.jet.y, this.jet.z + 0.03); e.f.position.copy(e.d.position); const flick = 1 + 0.06 * Math.sin(time * 37 + e.sg), wide = (this.mouth ? this.mouth / 0.46 : 1) * (0.85 + 0.2 * boost); e.f.scale.set(wide, wide, (1.5 + 4.5 * boost) * flick); }
      for (const t of this.trails) {
        this.tmp.set(t.sg * this.size.tipX, this.size.tipY, this.size.tipZ).applyMatrix4(this.group.matrixWorld);
        const p = t.p;
        if (!t.started || this.tmp.distanceToSquared(t.tip) > 900) { for (let i = 0; i < this.N; i++) p.set([this.tmp.x, this.tmp.y, this.tmp.z, this.tmp.x, this.tmp.y, this.tmp.z], i * 6); t.started = true; t.tip.copy(this.tmp); }
        else if (this.tmp.distanceToSquared(t.tip) > 1) { p.copyWithin(6, 0, (this.N - 1) * 6); t.tip.copy(this.tmp); }
        p[0] = this.tmp.x; p[1] = this.tmp.y + 0.05; p[2] = this.tmp.z; p[3] = this.tmp.x; p[4] = this.tmp.y - 0.05; p[5] = this.tmp.z;
        t.m.geometry.attributes.position.needsUpdate = true;
      }
    }
    show(on) { this.group.visible = on; for (const t of this.trails) t.m.visible = on; }
  }

  /* the cameras. s: ship state, head: yaw of the route, calm: little motion */
  class Cameras {
    constructor() {
      this.cam = new T.PerspectiveCamera(58, 1, 1.2, 9000); this.cam.rotation.order = "YXZ"; this.cam.layers.enable(1);
      this.rear = new T.PerspectiveCamera(36, 2.4, 2, 5000); this.rear.rotation.order = "YXZ";
      this.cab = new T.PerspectiveCamera(62, 1, 0.05, 5);
      this.at = new T.Vector3(); this.has = false; this.look = { yaw: 0, pitch: 0 }; this.glance = 0; this.fov = 58; this.base = 58; this.du = 0; this.dv = 0; this.yaw = 0;
    }
    size(w, h) { this.base = w < h ? 76 : 56; for (const c of [this.cam, this.cab]) { c.aspect = w / h; c.updateProjectionMatrix(); } this.cab.fov = w < h ? 74 : 62; this.cab.updateProjectionMatrix(); }
    /* sh: ship world position and heading */
    update(dt, sh, o) {
      const k = o.snap ? 1 : 1 - Math.exp(-dt * 6), ky = o.snap ? 1 : 1 - Math.exp(-dt * 4);
      this.du += (sh.u - this.du) * k; this.dv += (sh.v - this.dv) * k; this.yaw += (sh.yaw - this.yaw) * ky;
      const cam = this.cam, want = this.base - 7 * R.lowK(sh.s) + (o.calm ? 0 : 11 * o.boost - 3 * o.brake);
      this.fov = o.snap ? want : this.fov + (want - this.fov) * (1 - Math.exp(-dt * 5));
      if (o.cockpit) {
        const fov = this.fov + 4;
        if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== 1.2) { cam.fov = fov; cam.updateProjectionMatrix(); }
        cam.position.set(sh.x, sh.y + 1, sh.z);
        cam.rotation.set(sh.pitch - 0.05 + this.look.pitch + o.shy, sh.yaw + this.look.yaw + o.shx + o.glance * Math.PI, sh.roll * 0.75);
      } else {
        /* come in closer where the ship is down among the animals */
        const g = o.glance, low = R.lowK(sh.s) * (1 - g), back = (o.portrait ? 30 : 23) - (o.portrait ? 3 : 0) * low, up = (o.portrait ? 8 : 6) - 0.6 * low, yaw = this.yaw + this.look.yaw + g * Math.PI;
        const lag = R.midX(sh.s) - R.midX(sh.s - back);   // the camera trails along the same bend
        /* trail the ship sideways and in height, so that steering shows before the picture follows */
        const bx = sh.x + (this.du - sh.u) * 0.75, by = sh.y + (this.dv - sh.v) * 0.8, dist = back + g * 6;
        cam.position.set(bx + Math.sin(yaw) * dist - lag * 0.15 * (1 - g), by + up + g * 4, sh.z + Math.cos(yaw) * dist);
        const floor = R.surface(cam.position.x, -cam.position.z) + 3; if (cam.position.y < floor) cam.position.y = floor;
        if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
        cam.rotation.set((o.portrait ? -0.085 : -0.075) + sh.pitch * 0.6 + this.look.pitch + o.shy + g * 0.04, yaw + o.shx, sh.roll * 0.28);
      }
      const back = clamp(o.gap || 300, 60, 300), s1 = sh.s - back;
      const wide = 36 + 22 * clamp((170 - (o.gap || 300)) / 90, 0, 1); if (Math.abs(this.rear.fov - wide) > 0.2) { this.rear.fov = wide; this.rear.updateProjectionMatrix(); }
      this.rear.position.set(sh.x, sh.y + 10, sh.z + 6); this.rear.lookAt(R.midX(s1) + sh.u * 0.3, 46, -s1);
    }
  }

  window.JourneyShip = { Ship, Cameras };
})();
