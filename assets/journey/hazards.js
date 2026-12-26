/* SKY-180: what falls in Challenge, in any chapter: rocks with a hot face underneath, burning lumps, their tails, and a mark
   where each one will cross the ship's height. */
(function () {
  "use strict";
  const T = window.THREE, W = window.JourneyWorld, U = W.U, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const head = (uniforms, vert, frag, opts) => new T.ShaderMaterial(Object.assign({ uniforms: Object.assign({}, U, uniforms), vertexShader: "uniform float uTime;\n" + vert, fragmentShader: "precision highp float;\n" + W.COMMON + frag + "", transparent: true, depthWrite: false }, opts));
  const mesh = (scene, g, m, order) => { const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; q.visible = false; scene.add(q); return q; };
  /* n small squares */
  function quads(n) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g;
  }

  class Hazards {
    /* R: the chapter's route, for where the middle line and the floor are */
    constructor(scene, R) {
      this.R = R;
      const N = this.N = 24, rock = W.lumpy(1, 2, 0.38, 9);
      const solid = (hot) => { const m = new T.InstancedMesh(rock, head({ uHot: { value: hot } }, `
          varying vec3 vN, vP, vL; void main(){ vL = position; mat4 m = modelMatrix * instanceMatrix; vec4 w = m * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`, `
          uniform float uHot; varying vec3 vN, vP, vL;
          void main(){ vec3 N = normalize(vN); float n = texture2D(uNoise, vL.xy * 0.9 + vL.z * 0.7).g, v = texture2D(uNoise, vL.zy * 0.55 - vL.x * 0.4).b;
            vec3 col = vec3(0.075, 0.050, 0.038) * (0.6 + 0.9 * n) * (uSunCol * max(dot(N, uSunDir), 0.0) * 0.9 + uAmb * 1.5 + uGlow * 1.4 + 0.12);
            float under = clamp(-N.y * 0.8 + 0.35, 0.0, 1.0), seam = smoothstep(mix(0.66, 0.52, uHot), mix(0.95, 0.80, uHot), v + (n - 0.5) * 0.5);
            col *= 1.0 - 0.5 * uHot;
            col += vec3(1.7, 0.22, 0.012) * (seam * (0.9 - 0.15 * uHot) + under * under * (0.7 - 0.35 * uHot) * (0.3 + n));
            gl_FragColor = vec4(haze(col, vP), 1.0);${W.END} }`, { transparent: false, depthWrite: true }), N); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
      this.rock = solid(0); this.ember = solid(1);
      const inst = (n) => { const g = quads(n), a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); b.setUsage(T.DynamicDrawUsage); g.setAttribute("aAt", a); g.setAttribute("aWay", b); g.instanceCount = 0; return { g, a, b }; };
      this.tail = inst(N); this.mark = inst(N * 2); this.beam = inst(N);
      this.tail.m = mesh(scene, this.tail.g, head({}, `
        attribute vec4 aAt, aWay; varying vec2 v; varying float vHot;
        void main(){ v = vec2(position.x, position.y * 0.5 + 0.5); vHot = aWay.w; vec4 a = viewMatrix * vec4(aAt.xyz, 1.0), b = viewMatrix * vec4(aAt.xyz + aWay.xyz * aAt.w * (4.0 + 3.0 * aWay.w), 1.0); vec2 along = normalize(b.xy - a.xy + vec2(1e-4)); vec4 p = mix(a, b, v.y); p.xy += vec2(-along.y, along.x) * position.x * aAt.w * (1.0 - 0.45 * v.y); gl_Position = projectionMatrix * p; }`, `
        varying vec2 v; varying float vHot;
        void main(){ float n = texture2D(uNoise, vec2(v.x * 0.7, v.y * 0.9 - uTime * 1.7)).g; float a = smoothstep(1.0, 0.2, abs(v.x) + (n - 0.5) * 1.1) * (1.0 - v.y) * (1.0 - v.y) * smoothstep(0.0, 0.12, v.y);
          if (a < 0.01) discard; vec3 c = mix(vec3(0.40, 0.27, 0.19) * (uAmb + uSunCol * 0.3 + 0.2), mix(vec3(3.0, 0.5, 0.04), vec3(6.0, 2.8, 0.6), 1.0 - v.y), vHot);
          gl_FragColor = vec4(c, a * (0.55 + 0.4 * vHot));${W.END} }`, { side: T.DoubleSide }), 30);
      /* a shadow that sharpens on the ground, ringed in light that closes on it */
      this.mark.m = mesh(scene, this.mark.g, head({}, `
        attribute vec4 aAt, aWay; varying vec2 v; varying float vK;
        varying float vUp;
        void main(){ v = position.xy; vK = aWay.w; vUp = aWay.x; float far = clamp(distance(cameraPosition, aAt.xyz) / 100.0, 1.0, mix(2.6, 1.5, aWay.x));   // a far mark is drawn bigger
          vec3 p = aAt.xyz + mix(vec3(position.x, 0.0, position.y), vec3(position.x, position.y, 0.0), aWay.x) * aAt.w * 2.4 * far; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
        varying vec2 v; varying float vK; varying float vUp;
        void main(){ float r = length(v) * 2.4; float shade = smoothstep(1.1, 0.5, r) * (0.35 + 0.45 * (1.0 - vK)) * (1.0 - vUp);
          float ring = smoothstep(0.34, 0.08, abs(r - 1.0 - vK * 1.25)) + 0.7 * smoothstep(0.26, 0.05, abs(r - 1.0));
          ring *= 1.0 - vUp * (0.25 + 0.55 * smoothstep(0.1, 0.5, abs(sin(atan(v.y, v.x) * 4.0))));   // the standing one is broken into arcs
          float a = clamp(max(shade, ring), 0.0, 1.0); if (a < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.02, 0.004, 0.0), vec3(5.5, 0.95, 0.04), clamp(ring, 0.0, 1.0)), a);${W.END} }`, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: T.DoubleSide }), 21);
      /* a faint shaft from the mark up to where it will cross the ship's height */
      this.beam.m = mesh(scene, this.beam.g, head({}, `
        attribute vec4 aAt, aWay; varying vec2 v; varying float vK;
        void main(){ v = vec2(position.x, position.y * 0.5 + 0.5); vK = aWay.w; vec3 p = aAt.xyz + vec3(0.0, aWay.y * v.y, 0.0); vec3 side = normalize(vec3(p.z - cameraPosition.z, 0.0, cameraPosition.x - p.x)); p += side * position.x * aAt.w * 0.55; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
        varying vec2 v; varying float vK;
        void main(){ float a = (1.0 - abs(v.x)) * (0.22 + 0.45 * (1.0 - vK)) * smoothstep(1.0, 0.8, v.y) * (0.75 + 0.25 * sin(v.y * 40.0 + uTime * 6.0)); gl_FragColor = vec4(3.2, 0.9, 0.08, a);${W.END} }`, { side: T.DoubleSide }), 29);
      this.m4 = new T.Matrix4(); this.p = new T.Vector3(); this.q = new T.Quaternion(); this.s = new T.Vector3(); this.e = new T.Euler(); this.d = new T.Vector3();
    }
    update(list, time) {
      const R = this.R;
      let nr = 0, ne = 0, n = 0, nm = 0;
      for (let i = 0; i < list.length && n < this.N; i++, n++) {
        const h = list[i], x = R.midX(h.s) + h.u, ember = h.kind === "ember", spin = R.hash(n, 3) + h.r;
        this.p.set(x, h.y, -h.s); this.e.set(time * 1.3 + spin, time * 0.9 + spin * 2, spin); this.q.setFromEuler(this.e); this.s.setScalar(h.r); this.m4.compose(this.p, this.q, this.s);
        if (ember) this.ember.setMatrixAt(ne++, this.m4); else this.rock.setMatrixAt(nr++, this.m4);
        /* the tail points back the way it came */
        this.d.set(ember ? Math.sign(h.u - h.hitU || 1) * 0.6 : 0, 1, -0.12).normalize();
        this.tail.a.array.set([x, h.y, -h.s, h.r], n * 4); this.tail.b.array.set([this.d.x, this.d.y, this.d.z, ember ? 1 : 0], n * 4);
        const gx = R.midX(h.s) + h.hitU, floor = R.surface(gx, h.s) + 0.7, k = clamp(h.k, 0, 1);
        this.mark.a.array.set([gx, floor, -h.s, h.r * 1.3], nm * 4); this.mark.b.array.set([0, 0, 0, k], nm * 4); nm++;
        if (h.k > 0.02) { this.mark.a.array.set([gx, h.hitY, -h.s, h.r / 1.4], nm * 4); this.mark.b.array.set([1, 0, 0, k], nm * 4); nm++; }
        this.beam.a.array.set([gx, floor, -h.s, h.r], n * 4); this.beam.b.array.set([0, h.k > -0.05 ? Math.max(0, h.hitY + h.r - floor) : 0, 0, k], n * 4);
      }
      this.rock.count = nr; this.ember.count = ne; this.rock.visible = nr > 0; this.ember.visible = ne > 0; this.rock.instanceMatrix.needsUpdate = this.ember.instanceMatrix.needsUpdate = true;
      for (const set of [this.tail, this.mark, this.beam]) { set.g.instanceCount = set === this.mark ? nm : n; set.m.visible = n > 0; set.a.needsUpdate = set.b.needsUpdate = true; }
    }
  }

  window.JourneyHazards = { Hazards };
})();
