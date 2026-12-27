/* SKY-200: Shared visual utilities for the SkywardX Physics Lab.
   Provides framerate-independent damping, anti-aliased camera-facing GLSL3 Ribbons,
   a photorealistic Earth globe (day/night/clouds/Rayleigh rim), and a NASA LRO/LOLA lunar DEM patch decoder. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit;

  function damp(cur, target, lambda, dt) {
    if (!Number.isFinite(cur)) return target;
    if (!Number.isFinite(dt) || dt <= 0) return cur;
    return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
  }

  /* Camera-facing triangle-strip ribbon eliminating jagged 1px WebGL lines. */
  class Ribbon {
    constructor(maxPts, opts) {
      opts = opts || {};
      this.maxPts = Math.max(2, maxPts | 0);
      this.count = 0;
      const n = this.maxPts;
      this.pos = new Float32Array(n * 2 * 3);
      this.prev = new Float32Array(n * 2 * 3);
      this.next = new Float32Array(n * 2 * 3);
      this.side = new Float32Array(n * 2);
      this.u = new Float32Array(n * 2);
      const idx = [];
      for (let i = 0; i < n - 1; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.BufferAttribute(this.pos, 3));
      geo.setAttribute("aPrev", new T.BufferAttribute(this.prev, 3));
      geo.setAttribute("aNext", new T.BufferAttribute(this.next, 3));
      geo.setAttribute("aSide", new T.BufferAttribute(this.side, 1));
      geo.setAttribute("aU", new T.BufferAttribute(this.u, 1));
      geo.setIndex(idx);
      geo.setDrawRange(0, 0);

      for (let i = 0; i < n; i++) {
        this.side[i * 2] = -1;
        this.side[i * 2 + 1] = 1;
      }

      const col = opts.color || [1, 1, 1, 1];
      this.uniforms = {
        uColor: { value: new T.Vector4(col[0], col[1], col[2], col[3] == null ? 1 : col[3]) },
        uWidth: { value: opts.width == null ? 0.04 : opts.width },
        uTime: { value: 0 },
        uPulse: { value: opts.pulse == null ? 0 : opts.pulse },
        uPulseSpeed: { value: opts.pulseSpeed == null ? 1.5 : opts.pulseSpeed },
        uPulseFreq: { value: opts.pulseFreq == null ? 6.0 : opts.pulseFreq },
        uAspect: { value: 1.77 },
      };
      const worldMode = opts.screenSpace ? 0 : 1;
      this.material = K.mat({
        transparent: true,
        depthWrite: false,
        depthTest: opts.depthTest !== false,
        side: T.DoubleSide,
        blending: opts.additive === false ? T.NormalBlending : T.AdditiveBlending,
        uniforms: this.uniforms,
        vertexShader: `
          in vec3 aPrev, aNext;
          in float aSide, aU;
          uniform float uWidth, uAspect;
          out float vSide, vU;
          void main(){
            vSide = aSide;
            vU = aU;
            vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            vec4 p = projectionMatrix * modelViewMatrix * vec4(aPrev, 1.);
            vec4 n = projectionMatrix * modelViewMatrix * vec4(aNext, 1.);
            vec2 sc = c.xy / max(abs(c.w), 1e-4);
            vec2 sp = p.xy / max(abs(p.w), 1e-4);
            vec2 sn = n.xy / max(abs(n.w), 1e-4);
            vec2 dir = sn - sp;
            dir.x *= uAspect;
            float len = length(dir);
            dir = len > 1e-5 ? dir / len : vec2(1., 0.);
            vec2 perp = vec2(-dir.y, dir.x);
            perp.x /= max(uAspect, 0.2);
            ${worldMode
              ? "float w = uWidth * max(c.w, 0.2) * 0.55; c.xy += perp * aSide * min(w, 0.09 * max(c.w, 0.2));"
              : "c.xy += perp * aSide * uWidth * max(c.w, 0.001);"}
            gl_Position = c;
          }`,
        fragmentShader: `
          in float vSide, vU;
          out vec4 o;
          uniform vec4 uColor;
          uniform float uTime, uPulse, uPulseSpeed, uPulseFreq;
          void main(){
            float v = abs(vSide);
            float core = exp(-v * v * 8.0) + 0.35 * exp(-v * v * 2.0);
            float pulse = 1.0;
            if (uPulse > 0.001) {
              float w = fract(vU * uPulseFreq - uTime * uPulseSpeed);
              float bead = exp(-pow((w - 0.5) * 4.5, 2.0));
              pulse = mix(1.0, 0.35 + 1.85 * bead, uPulse);
            }
            float edge = smoothstep(1.0, 0.65, v);
            o = vec4(uColor.rgb * core * pulse * edge * uColor.a, uColor.a * core * edge);
          }`,
      });
      this.mesh = new T.Mesh(geo, this.material);
      this.mesh.frustumCulled = false;
      this.mesh.renderOrder = opts.renderOrder == null ? 2 : opts.renderOrder;
      this._tmp = new Float32Array(n * 3);
    }

    setColor(r, g, b, a) {
      this.uniforms.uColor.value.set(r, g, b, a == null ? this.uniforms.uColor.value.w : a);
    }

    setWidth(w) {
      this.uniforms.uWidth.value = w;
    }

    setPoints(pts, count, closed) {
      const isFlat = ArrayBuffer.isView(pts) || (pts.length && typeof pts[0] === "number");
      const n = Math.min(this.maxPts, count != null ? count : isFlat ? Math.floor(pts.length / 3) : pts.length);
      this.count = n;
      if (n < 2) {
        this.mesh.geometry.setDrawRange(0, 0);
        return;
      }
      const tmp = this._tmp;
      if (isFlat) {
        for (let i = 0; i < n * 3; i++) tmp[i] = pts[i];
      } else {
        for (let i = 0; i < n; i++) {
          const p = pts[i];
          if (Array.isArray(p)) {
            tmp[i * 3] = p[0]; tmp[i * 3 + 1] = p[1]; tmp[i * 3 + 2] = p[2];
          } else {
            tmp[i * 3] = p.x; tmp[i * 3 + 1] = p.y; tmp[i * 3 + 2] = p.z;
          }
        }
      }
      const pos = this.pos, prev = this.prev, next = this.next, ua = this.u;
      const denom = Math.max(1, n - 1);
      for (let i = 0; i < n; i++) {
        const cx = tmp[i * 3], cy = tmp[i * 3 + 1], cz = tmp[i * 3 + 2];
        const ip = i === 0 ? (closed ? n - 2 : 0) : i - 1;
        const inx = i === n - 1 ? (closed ? 1 : n - 1) : i + 1;
        const px = tmp[ip * 3], py = tmp[ip * 3 + 1], pz = tmp[ip * 3 + 2];
        const nx = tmp[inx * 3], ny = tmp[inx * 3 + 1], nz = tmp[inx * 3 + 2];
        const o0 = i * 6, o1 = o0 + 3;
        pos[o0] = pos[o1] = cx; pos[o0 + 1] = pos[o1 + 1] = cy; pos[o0 + 2] = pos[o1 + 2] = cz;
        prev[o0] = prev[o1] = px; prev[o0 + 1] = prev[o1 + 1] = py; prev[o0 + 2] = prev[o1 + 2] = pz;
        next[o0] = next[o1] = nx; next[o0 + 1] = next[o1 + 1] = ny; next[o0 + 2] = next[o1 + 2] = nz;
        ua[i * 2] = ua[i * 2 + 1] = i / denom;
      }
      const geo = this.mesh.geometry;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aPrev.needsUpdate = true;
      geo.attributes.aNext.needsUpdate = true;
      geo.attributes.aU.needsUpdate = true;
      geo.setDrawRange(0, (n - 1) * 6);
    }

    update(time, cam) {
      this.uniforms.uTime.value = time;
      if (cam && cam.aspect) this.uniforms.uAspect.value = cam.aspect;
    }

    dispose() {
      this.mesh.geometry.dispose();
      this.material.dispose();
    }
  }

  /* Shared Earth texture promise cache so all scenes share GPU memory cleanly. */
  let earthTexPromise = null;
  function loadEarthTextures() {
    if (!earthTexPromise) {
      const loader = new T.TextureLoader();
      const loadOne = (url) => loader.loadAsync(url).then((t) => {
        t.wrapS = T.RepeatWrapping;
        t.anisotropy = 4;
        return t;
      }).catch(() => null);
      earthTexPromise = Promise.all([
        loadOne("./assets/planets/earth_day_2k.webp"),
        loadOne("./assets/planets/earth_night_2k.webp"),
        loadOne("./assets/planets/earth_clouds.webp"),
      ]).then(([day, night, clouds]) => ({ day, night, clouds }));
    }
    return earthTexPromise;
  }

  /* Fallback 1x1 texture if an asset fails to fetch offline. */
  function solidTex(r, g, b) {
    const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  }

  function createEarthGlobe(opts) {
    opts = opts || {};
    const radius = opts.radius == null ? 1 : opts.radius;
    const segs = opts.low ? [64, 48] : [96, 64];
    const group = new T.Group();
    const fallbackDay = solidTex(25, 72, 148), fallbackNight = solidTex(0, 0, 0), fallbackCloud = solidTex(0, 0, 0);
    const u = {
      uN: { value: K.noiseBlock() },
      uDay: { value: fallbackDay },
      uNight: { value: fallbackNight },
      uCloud: { value: fallbackCloud },
      uSun: { value: (opts.sunDir ? opts.sunDir.clone() : new T.Vector3(-0.62, 0.35, 0.7)).normalize() },
      uT: { value: 0 },
      uMelt: { value: 0 },
      uCloudAmt: { value: opts.clouds == null ? 0.85 : opts.clouds },
      uAlpha: { value: 1 },
      uRimColor: { value: new T.Color(0.24, 0.58, 1.0) },
      uRimStrength: { value: opts.rim == null ? 1.0 : opts.rim },
    };
    const mat = K.mat({
      transparent: !!opts.transparent,
      depthWrite: opts.depthWrite !== false,
      uniforms: u,
      vertexShader: `
        out vec2 vUv;
        out vec3 vN, vW, vE, vP;
        void main(){
          vUv = uv;
          vP = position;
          vec4 w = modelMatrix * vec4(position, 1.);
          vW = w.xyz;
          vN = normalize(mat3(modelMatrix) * normal);
          vE = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: K.NOISE + `
        in vec2 vUv; in vec3 vN, vW, vE, vP;
        out vec4 o;
        uniform sampler2D uDay, uNight, uCloud;
        uniform vec3 uSun, uRimColor;
        uniform float uT, uMelt, uCloudAmt, uAlpha, uRimStrength;
        void main(){
          vec3 N = normalize(vN), V = normalize(vE);
          float ndl = dot(N, uSun);
          float dayK = smoothstep(-0.14, 0.35, ndl);
          float nightK = smoothstep(0.08, -0.25, ndl);
          vec3 dayRaw = texture(uDay, vUv).rgb;
          vec3 day = pow(dayRaw, vec3(2.2));
          vec3 night = pow(texture(uNight, vUv).rgb, vec3(2.2));
          vec2 cuv = vec2(fract(vUv.x + uT * 0.0045), vUv.y);
          float cl = texture(uCloud, cuv).r * uCloudAmt;
          vec2 suv = vec2(fract(cuv.x - 0.003), cuv.y);
          float clSh = texture(uCloud, suv).r * uCloudAmt * 0.38;
          // Ocean mask: blue-dominant regions get crisp solar Fresnel glint
          float ocean = smoothstep(0.02, 0.14, dayRaw.b - max(dayRaw.r, dayRaw.g * 0.92));
          vec3 H = normalize(V + uSun);
          float spec = pow(max(dot(N, H), 0.), 42.) * ocean * (1. - cl * 0.85) * smoothstep(0.0, 0.4, ndl);
          vec3 lit = day * (1. - clSh) * dayK * 2.15 + day * 0.015;
          lit = mix(lit, vec3(0.95, 0.97, 1.0) * (dayK * 2.05 + 0.025), cl * 0.88);
          lit += vec3(1.0, 0.95, 0.86) * spec * 1.15;
          // Warm glowing city lights on night hemisphere
          lit += night * vec3(1.45, 0.95, 0.48) * nightK * (1. - cl * 0.65) * 1.9;
          // Atmospheric scattering & twilight amber tint along terminator
          float ndv = max(dot(N, V), 0.);
          float fres = pow(1. - ndv, 3.2);
          float twi = exp(-pow(ndl * 4.5, 2.));
          lit = mix(lit, uRimColor * 1.65 * smoothstep(-0.28, 0.55, ndl), fres * 0.72 * uRimStrength);
          lit += vec3(1.0, 0.42, 0.16) * twi * fres * 0.55 * uRimStrength;
          // Tidal magma fracture overlay (used in black hole disruption)
          if (uMelt > 0.001) {
            float cr = ridge(normalize(vP) * 2.8 + vec3(uT * 0.03, 0., 0.));
            float crack = smoothstep(0.58 - uMelt * 0.25, 0.82 - uMelt * 0.15, cr);
            vec3 magma = mix(vec3(1.6, 0.22, 0.02), vec3(2.8, 1.35, 0.35), smoothstep(0.3, 1.0, uMelt) * crack);
            lit = mix(lit, magma * (1.2 + crack * 2.4), clamp(uMelt * (0.28 + 0.95 * crack), 0., 1.));
          }
          o = vec4(lit, uAlpha);
        }`,
    });
    const mesh = new T.Mesh(new T.SphereGeometry(radius, segs[0], segs[1]), mat);
    const haloMat = K.mat({
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
      blending: T.AdditiveBlending,
      uniforms: {
        uSun: u.uSun,
        uRimColor: u.uRimColor,
        uRimStrength: u.uRimStrength,
        uAlpha: u.uAlpha,
      },
      vertexShader: `
        out vec3 vN, vE;
        void main(){
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.);
          vE = cameraPosition - w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        in vec3 vN, vE; out vec4 o;
        uniform vec3 uSun, uRimColor;
        uniform float uRimStrength, uAlpha;
        void main(){
          float k = pow(max(-dot(normalize(vN), normalize(vE)) * 3.9, 0.), 2.0);
          float lit = smoothstep(-0.35, 0.55, dot(normalize(vN), uSun));
          o = vec4(uRimColor * k * (0.18 + 1.55 * lit) * uRimStrength * uAlpha, 1.);
        }`,
    });
    const halo = new T.Mesh(new T.SphereGeometry(radius * 1.055, segs[0], segs[1]), haloMat);
    group.add(mesh, halo);

    const ready = loadEarthTextures().then((tex) => {
      if (tex.day) { u.uDay.value = tex.day; fallbackDay.dispose(); }
      if (tex.night) { u.uNight.value = tex.night; fallbackNight.dispose(); }
      if (tex.clouds) { u.uCloud.value = tex.clouds; fallbackCloud.dispose(); }
      return tex;
    });

    return {
      group, mesh, halo, uniforms: u, ready,
      setSun(v) { u.uSun.value.copy(v).normalize(); },
      setMelt(m) { u.uMelt.value = m; },
      setAlpha(a) { u.uAlpha.value = a; },
      update(t) { u.uT.value = t; },
    };
  }

  /* Real NASA LRO/LOLA lunar DEM patch specs (matches assets/explore/patches.js). */
  const LUNAR_SITES = {
    apollo11: { id: "apollo11", w: 704, h: 544, q: 2, vi: "Biển Tĩnh Lặng (Apollo 11)", en: "Sea of Tranquility (Apollo 11)", relief: 15 },
    tycho: { id: "tycho", w: 576, h: 544, q: 3, vi: "Hố va chạm Tycho", en: "Tycho Crater", relief: 24 },
    copernicus: { id: "copernicus", w: 704, h: 640, q: 3, vi: "Hố va chạm Copernicus", en: "Copernicus Crater", relief: 22 },
  };
  const patchCache = {};

  function unpatch(b, w, h, q) {
    const n = w * h, o = new Int16Array(n), f = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i % w, up = i >= w ? o[i - w] : 0, l = x ? o[i - 1] : up, ul = x && i >= w ? o[i - w - 1] : up;
      o[i] = (b[i] | (b[n + i] << 8)) + (i < w ? (x ? l : 0) : l + up - ul);
      f[i] = o[i] * q;
    }
    return f;
  }

  function makeFallbackLunar(siteId, arenaSize) {
    const N = 128, grid = new Float32Array(N * N);
    const seed = siteId === "tycho" ? 21 : siteId === "copernicus" ? 37 : 11;
    const rng = K.rng(seed);
    const craters = [];
    for (let i = 0; i < 18; i++) {
      craters.push([rng() * N, rng() * N, 6 + rng() * 18, 0.8 + rng() * 2.2]);
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let h = K.noise(x * 0.04, y * 0.04, seed) * 2.5 + K.noise(x * 0.12, y * 0.12, seed + 5) * 0.6;
      for (let k = 0; k < craters.length; k++) {
        const c = craters[k], d = Math.hypot(x - c[0], y - c[1]) / c[2];
        if (d < 1.35) {
          h += d < 1 ? -c[3] * (1 - d * d) : c[3] * 0.32 * Math.exp(-((d - 1) ** 2) * 18);
        }
      }
      grid[y * N + x] = h;
    }
    return buildLunarSampler(grid, N, N, arenaSize || 240, null, LUNAR_SITES[siteId] || LUNAR_SITES.apollo11);
  }

  function buildLunarSampler(grid, gw, gh, arenaSize, albedoTex, spec) {
    const half = arenaSize * 0.5;
    function sampleHeight(x, z) {
      const u = Math.min(1, Math.max(0, (x + half) / arenaSize)) * (gw - 1);
      const v = Math.min(1, Math.max(0, (z + half) / arenaSize)) * (gh - 1);
      const x0 = Math.floor(u), z0 = Math.floor(v);
      const x1 = Math.min(gw - 1, x0 + 1), z1 = Math.min(gh - 1, z0 + 1);
      const fx = u - x0, fz = v - z0;
      const h00 = grid[z0 * gw + x0], h10 = grid[z0 * gw + x1];
      const h01 = grid[z1 * gw + x0], h11 = grid[z1 * gw + x1];
      return (h00 * (1 - fx) + h10 * fx) * (1 - fz) + (h01 * (1 - fx) + h11 * fx) * fz;
    }
    function sampleNormal(x, z, out) {
      const e = 1.2;
      const hx = sampleHeight(x + e, z) - sampleHeight(x - e, z);
      const hz = sampleHeight(x, z + e) - sampleHeight(x, z - e);
      const n = out || new T.Vector3();
      return n.set(-hx, 2 * e, -hz).normalize();
    }
    return { grid, gw, gh, arenaSize, albedoTex, spec, sampleHeight, sampleNormal };
  }

  async function loadLunarPatch(siteId, arenaSize) {
    const id = LUNAR_SITES[siteId] ? siteId : "apollo11";
    const size = arenaSize || 240;
    if (patchCache[id]) return patchCache[id];
    const spec = LUNAR_SITES[id];
    patchCache[id] = (async () => {
      try {
        const base = "./assets/explore/data/p_" + spec.id;
        const r = await fetch(base + ".bin");
        if (!r.ok) throw new Error(base + " " + r.status);
        const buf = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
        const raw = unpatch(buf, spec.w, spec.h, spec.q);
        // Extract central 256x256 window so slopes & crater rims sit right around the walkable site
        const cw = Math.min(256, spec.w), ch = Math.min(256, spec.h);
        const ox = Math.floor((spec.w - cw) * 0.5), oy = Math.floor((spec.h - ch) * 0.5);
        const crop = new Float32Array(cw * ch);
        let mn = Infinity, mx = -Infinity;
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          const val = raw[(oy + y) * spec.w + (ox + x)];
          crop[y * cw + x] = val;
          if (val < mn) mn = val;
          if (val > mx) mx = val;
        }
        const span = Math.max(1, mx - mn);
        // Center height at (0,0) = 0 and scale relief to a dramatic, walkable vertical range
        const centerRaw = crop[Math.floor(ch * 0.5) * cw + Math.floor(cw * 0.5)];
        const scale = spec.relief / span;
        for (let i = 0; i < crop.length; i++) crop[i] = (crop[i] - centerRaw) * scale;
        // Blend subtle crater/basin micro-relief so the flattest Mare floor still catches Apollo low-sun light
        const rngNoise = K.noise;
        for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
          const wx = (x / (cw - 1) - 0.5) * size, wz = (y / (ch - 1) - 0.5) * size;
          const dist0 = Math.hypot(wx, wz);
          const padFlat = Math.min(1, Math.max(0, (dist0 - 6) / 14));
          crop[y * cw + x] += padFlat * (rngNoise(wx * 0.045, wz * 0.045, 7) * 1.1 + rngNoise(wx * 0.14, wz * 0.14, 13) * 0.25);
          // Flatten exact drop tower pad (r < 4m) smoothly to y=0
          crop[y * cw + x] *= Math.min(1, Math.max(0, (dist0 - 2.5) / 8));
        }
        let albedoTex = null;
        try {
          albedoTex = await new T.TextureLoader().loadAsync(base + ".webp");
          albedoTex.wrapS = albedoTex.wrapT = T.ClampToEdgeWrapping;
          albedoTex.anisotropy = 4;
          // Crop UVs on the mesh to match the central window
          albedoTex.userData = { uvOffset: [ox / spec.w, 1 - (oy + ch) / spec.h], uvScale: [cw / spec.w, ch / spec.h] };
        } catch (_) { albedoTex = null; }
        return buildLunarSampler(crop, cw, ch, size, albedoTex, spec);
      } catch (err) {
        console.warn("Lunar DEM fallback for " + id, err);
        return makeFallbackLunar(id, size);
      }
    })();
    return patchCache[id];
  }

  window.LabFX = { damp, Ribbon, loadEarthTextures, createEarthGlobe, LUNAR_SITES, loadLunarPatch };
})();
