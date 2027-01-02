/* SKY-275 Part A: Living Local Group & Hubble-Deep-Field NGC/IC Backdrop.
   - 5 hero galaxies sized for clear legibility at the default Local Group view
     (Milky Way & M31: 115–135 px; M33, LMC, SMC: 46–56 px) and smoothly shrinking
     back to true physical scale when zooming in. Positions are ALWAYS real.
   - Textures derived from official CC BY 4.0 ESA/Hubble/ESO releases (see CREDITS.md).
   - 10,111+ real NGC/IC background galaxies drawn as tiny tilted ellipticals & spirals
     (Hubble-Deep-Field style), strictly dimmer than Local Group members. Zero fake dust.
   - Graceful seeded placeholder while assets/catalog/galaxies.js loads, fading cleanly. */
(function (global) {
  "use strict";

  const PRIMARY_LABELS = new Set(["MilkyWay", "M31", "M33", "LMC", "SMC"]);
  const HERO_IDS = ["M31", "M33", "LMC", "SMC"];
  const HERO_SPEC = {
    M31: { file: "./assets/galaxies/m31-real.webp", px: 132, trueLy: 152000, stars: 0, tint: [1.06, 0.96, 0.88], gain: 0.90, rotDeg: 0, aspect: 1.0, core: [1.0, 0.86, 0.62], arm: [0.68, 0.82, 1.0] },
    // De-pink M33 to crisp blue-white spiral with delicate H-II knots, zero confetti dots
    M33: { file: "./assets/galaxies/m33-real.webp", px: 52, trueLy: 61000, stars: 0, tint: [0.84, 0.96, 1.18], gain: 0.82, rotDeg: 0, aspect: 1.0, core: [0.84, 0.93, 1.0], arm: [0.66, 0.84, 1.0] },
    // Balanced non-clipped Magellanic Clouds (true positions, soft photographic roll-off)
    LMC: { file: "./assets/galaxies/lmc-real.webp", px: 42, trueLy: 32200, stars: 0, tint: [0.92, 0.96, 1.04], gain: 0.62, rotDeg: 0, aspect: 1.0, core: [0.88, 0.94, 1.0], arm: [0.88, 0.66, 0.78] },
    SMC: { file: "./assets/galaxies/smc-real.webp", px: 46, trueLy: 18900, stars: 0, tint: [0.94, 0.98, 1.08], gain: 1.25, rotDeg: 0, aspect: 1.0, core: [0.88, 0.94, 1.0], arm: [0.96, 0.72, 0.82] },
  };
  const MW_TARGET_PX = 114;

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function smoothstep(a, b, x) {
    const t = clamp((x - a) / (b - a || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function mul(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Pure helper: returns whether a Local Group item should show a label at this camera zoom.
     At default distance (camDist >= 0.62 * homeDist), ONLY the 5 primary hero names (+ pin/sel) show. */
  function shouldShowLabel(id, camDist, homeDist, isSelected, isYou) {
    if (isYou || isSelected) return true;
    if (PRIMARY_LABELS.has(id)) return true;
    if (!homeDist || !Number.isFinite(camDist)) return false;
    return camDist < homeDist * 0.50;
  }

  /* Pure helper: display-size enlargement factor for Milky Way / hero galaxies.
     At default view (ratio >= 0.68), returns scale yielding targetPx; shrinks smoothly to 1.0 as user zooms in. */
  function enlargeFactor(trueWorldSize, targetPx, camDist, homeDist, projScale) {
    if (!trueWorldSize || !projScale || !homeDist) return 1;
    const dist = Math.max(camDist || homeDist, 1e-4);
    const desiredWorld = (targetPx * dist) / projScale;
    const maxF = Math.max(1, desiredWorld / trueWorldSize);
    const t = smoothstep(homeDist * 0.16, homeDist * 0.68, dist);
    return 1 + (maxF - 1) * t;
  }

  /* Stippled faint star-cloud shader for Local Volume dwarf galaxies (replaces hard 2px circular dots). */
  function makeDwarfMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uPx: { value: 1 }, uProj: { value: 500 } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aRad;
        uniform float uPx, uProj;
        varying vec3 vC;
        varying float vK;
        varying float vSeed;
        void main() {
          vC = aColor;
          vSeed = fract(sin(dot(position.xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float px = aRad * uProj / max(-mv.z, 1e-4);
          // Keep dwarfs subtle & grainy so none turn into bright cyan snowballs over MW or M31
          float s = max(aSize * 1.45, px * 1.10);
          vK = clamp(aSize / max(s, 1e-3), 0.16, 0.55);
          gl_PointSize = clamp(s, 2.5, 14.0) * uPx;
        }`,
      fragmentShader: `
        uniform float uFade;
        varying vec3 vC;
        varying float vK;
        varying float vSeed;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float ang = vSeed * 3.1415926;
          float ca = cos(ang), sa = sin(ang);
          vec2 q = vec2(d.x * ca - d.y * sa, (d.x * sa + d.y * ca) * (1.25 + vSeed * 0.7));
          float r2 = dot(q, q) * 4.0;
          if (r2 > 1.0) discard;
          // Soft resolved granular stellar halo + tiny speckled stars inside the dwarf
          float halo = exp(-r2 * 4.2);
          vec2 g = floor((q + 0.5) * 10.0 + vSeed * 17.0);
          float grain = h2(g);
          float speck = smoothstep(0.68, 0.98, grain) * exp(-r2 * 2.4) * 0.75;
          float a = (halo * 0.62 + speck * 0.38) * vK;
          gl_FragColor = vec4(vC * (0.78 + 0.22 * speck), a * uFade * 0.44);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  /* Hubble-Deep-Field-inspired shader for the 10,111+ real NGC/IC background galaxies.
     Each point becomes a tiny tilted elliptical or miniature spiral disc (zero intergalactic dust!). */
  function makeDeepFieldMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uPx: { value: 1 } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aMorph; // 0 = elliptical, 1 = spiral/disc, 2 = irregular
        attribute float aAngle;
        attribute float aAxis;  // minor/major ratio 0.25..0.95
        uniform float uPx;
        varying vec3 vC;
        varying float vMorph;
        varying float vAng;
        varying float vAxis;
        void main() {
          vC = aColor;
          vMorph = aMorph;
          vAng = aAngle;
          vAxis = aAxis;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize, 2.6, 13.5) * uPx;
        }`,
      fragmentShader: `
        uniform float uFade;
        varying vec3 vC;
        varying float vMorph;
        varying float vAng;
        varying float vAxis;
        void main() {
          vec2 d = (gl_PointCoord - 0.5) * 2.0;
          float ca = cos(vAng), sa = sin(vAng);
          vec2 p = vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);
          vec2 e = vec2(p.x, p.y / max(0.24, vAxis));
          float r2 = dot(e, e);
          if (r2 > 1.0) discard;
          float r = sqrt(r2);
          float prof = exp(-r2 * 5.2);
          float core = exp(-r2 * 18.0);
          float intensity = prof * 0.62 + core * 0.58;
          if (vMorph > 0.5 && vMorph < 1.5) {
            // Subtle 2-arm logarithmic spiral twist for tiny background spiral galaxies
            float th = atan(e.y, e.x);
            float arm = 0.5 + 0.5 * cos(2.0 * (th + log(max(r, 0.08)) * 2.7));
            intensity = core * 0.72 + prof * (0.34 + 0.52 * pow(arm, 2.0));
          } else if (vMorph >= 1.5) {
            // Clumpy faint irregular smudge
            float cl = 0.65 + 0.35 * sin(e.x * 11.0 + vAng * 5.0) * cos(e.y * 9.0);
            intensity = prof * 0.72 * cl;
          }
          // Soft Hubble-Deep-Field presence — smooth tonal falloff, no harsh pixel sparks
          gl_FragColor = vec4(vC * intensity * 1.15, clamp(intensity * 0.92, 0.0, 1.0) * uFade * 0.66);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  /* Build a real NGC/IC deep-field Points object from CM.galaxyBackdrop("local"). */
  function buildDeepFieldFromBackdrop(THREE, B, mat) {
    // Append 1,200 very faint isotropically distributed distant galaxies so upper quadrants aren't barren
    const extra = 1200;
    const n = B.n + extra;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const sz = new Float32Array(n);
    const morph = new Float32Array(n);
    const ang = new Float32Array(n);
    const axis = new Float32Array(n);
    const rnd = mul(275011);
    for (let i = 0; i < n; i++) {
      let r0, g0, b0, baseSz;
      if (i < B.n) {
        pos[i * 3] = B.dir[i * 3] * 1000;
        pos[i * 3 + 1] = B.dir[i * 3 + 2] * 1000;
        pos[i * 3 + 2] = -B.dir[i * 3 + 1] * 1000;
        r0 = B.col[i * 3]; g0 = B.col[i * 3 + 1]; b0 = B.col[i * 3 + 2];
        baseSz = B.size[i];
      } else {
        const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        pos[i * 3] = s * Math.cos(th) * 1000;
        pos[i * 3 + 1] = u * 1000;
        pos[i * 3 + 2] = -s * Math.sin(th) * 1000;
        const w = rnd() < 0.45;
        r0 = w ? 0.85 : 0.62; g0 = w ? 0.78 : 0.74; b0 = w ? 0.66 : 0.96;
        baseSz = 1.0 + rnd() * 0.5;
      }
      const lum = Math.max(r0, g0, b0, 0.001);
      const pw = Math.pow(rnd(), 2.2);
      const br = (i < B.n ? 0.28 : 0.22) + (i < B.n ? 0.36 : 0.28) * pw;
      const warm = rnd() < 0.45;
      col[i * 3] = clamp((r0 / lum) * br * (warm ? 1.04 : 0.86), 0, 1);
      col[i * 3 + 1] = clamp((g0 / lum) * br * (warm ? 0.96 : 0.94), 0, 1);
      col[i * 3 + 2] = clamp((b0 / lum) * br * (warm ? 0.78 : 1.12), 0, 1);
      sz[i] = 3.2 + Math.pow(rnd(), 2.4) * 7.8 + (baseSz - 1.0) * 1.4;
      const m = rnd();
      morph[i] = m < 0.46 ? 0 : (m < 0.88 ? 1 : 2);
      ang[i] = rnd() * Math.PI * 2;
      axis[i] = morph[i] === 0 ? (0.48 + rnd() * 0.44) : (0.32 + rnd() * 0.52);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sz, 1));
    geo.setAttribute("aMorph", new THREE.BufferAttribute(morph, 1));
    geo.setAttribute("aAngle", new THREE.BufferAttribute(ang, 1));
    geo.setAttribute("aAxis", new THREE.BufferAttribute(axis, 1));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -20;
    return pts;
  }

  /* Seeded lightweight placeholder deep-field shown while assets/catalog/galaxies.js loads. */
  function buildPlaceholderDeepField(THREE, mat) {
    const n = 1600;
    const dir = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    const rnd = mul(275999);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      dir[i * 3] = s * Math.cos(th);
      dir[i * 3 + 1] = s * Math.sin(th);
      dir[i * 3 + 2] = u;
      const warm = rnd() < 0.48;
      col[i * 3] = warm ? 0.30 : 0.22;
      col[i * 3 + 1] = warm ? 0.26 : 0.25;
      col[i * 3 + 2] = warm ? 0.19 : 0.32;
      size[i] = 1.0 + rnd() * 0.8;
    }
    return buildDeepFieldFromBackdrop(THREE, { n, dir, col, size }, mat);
  }

  /* Create 4 hero galaxy sprite assemblies (M31, M33, LMC, SMC) with 3D star-swarm depth halos. */
  function createHeroGroup(THREE, parent, list, s, homeDist, texLoader) {
    const entries = [];
    const loader = texLoader || new THREE.TextureLoader();

    const spriteMatFor = (tex, spec) => new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex },
        uFade: { value: 1 },
        uGain: { value: spec.gain },
        uTint: { value: new THREE.Vector3(spec.tint[0], spec.tint[1], spec.tint[2]) },
        uHasTex: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uFade, uGain, uHasTex;
        uniform vec3 uTint;
        varying vec2 vUv;
        void main() {
          if (uHasTex < 0.5) {
            // Instant crisp elliptical glow fallback before texture decodes
            vec2 d = (vUv - 0.5) * 2.0;
            float r2 = dot(d, d);
            if (r2 > 1.0) discard;
            float g = exp(-r2 * 4.5);
            gl_FragColor = vec4(uTint * vec3(0.95, 0.85, 0.72) * g, g * uFade);
            return;
          }
          vec4 tx = texture2D(uMap, vUv);
          // Edge feather guarantees zero visible quad boundary
          vec2 e = abs(vUv - 0.5) * 2.0;
          float rim = 1.0 - smoothstep(0.76, 1.0, max(e.x, e.y));
          // Gentle filmic shoulder so golden core stays detailed, zero blown-white hotspots
          vec3 rgb = (1.0 - exp(-tx.rgb * 1.18)) * uTint * uGain * rim;
          float a = clamp(tx.a * 1.06, 0.0, 1.0) * rim * uFade;
          if (a < 0.004 && dot(rgb, rgb) < 1e-5) discard;
          gl_FragColor = vec4(rgb, a);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    const starMat = new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uPx: { value: 1 } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        uniform float uPx;
        varying vec3 vC;
        void main() {
          vC = aColor;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize, 1.0, 4.5) * uPx;
        }`,
      fragmentShader: `
        uniform float uFade;
        varying vec3 vC;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r2 = dot(d, d) * 4.0;
          if (r2 > 1.0) discard;
          gl_FragColor = vec4(vC * exp(-r2 * 4.5), exp(-r2 * 3.8) * uFade * 0.85);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const planeGeo = new THREE.PlaneGeometry(1, 1);

    HERO_IDS.forEach((id) => {
      const q = list.find((x) => x.id === id);
      if (!q) return;
      const spec = HERO_SPEC[id];
      const holder = new THREE.Group();
      // Exact real galactic position (x, z, -y in world space)
      holder.position.set(q.p[0] * s, q.p[2] * s, -q.p[1] * s);
      parent.add(holder);

      const mat = spriteMatFor(null, spec);
      const quad = new THREE.Mesh(planeGeo, mat);
      quad.frustumCulled = false;
      quad.renderOrder = id === "M31" ? 2 : 1;
      holder.add(quad);

      // Load real CC BY 4.0 WebP texture cleanly (fallback glow shows immediately with zero pop!)
      loader.load(spec.file, (tex) => {
        tex.colorSpace = tex.colorSpace || undefined;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        mat.uniforms.uMap.value = tex;
        mat.uniforms.uHasTex.value = 1;
      });

      // Tiny 3D star-swarm halo so orbiting the Local Group gives real parallax depth around each galaxy
      const nS = spec.stars;
      const sPos = new Float32Array(nS * 3);
      const sCol = new Float32Array(nS * 3);
      const sSz = new Float32Array(nS);
      const rnd = mul(id.charCodeAt(0) * 997 + id.charCodeAt(id.length - 1) * 131);
      for (let i = 0; i < nS; i++) {
        const r = Math.pow(rnd(), 1.65) * 0.46;
        const a = rnd() * Math.PI * 2;
        const flat = id === "M31" ? 0.34 : (id === "M33" ? 0.72 : 0.78);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r * flat;
        const z = (rnd() - 0.5) * 0.14 * (1 - r * 1.4);
        // Align rough star-swarm plane with M31 visual angle
        const tilt = id === "M31" ? -0.92 : 0;
        const ct = Math.cos(tilt), st = Math.sin(tilt);
        sPos[i * 3] = x * ct - y * st;
        sPos[i * 3 + 1] = x * st + y * ct;
        sPos[i * 3 + 2] = z;
        const coreMix = Math.exp(-r * 6.5);
        const br = 0.25 + 0.75 * Math.pow(rnd(), 3.2);
        sCol[i * 3] = (spec.core[0] * coreMix + spec.arm[0] * (1 - coreMix)) * br;
        sCol[i * 3 + 1] = (spec.core[1] * coreMix + spec.arm[1] * (1 - coreMix)) * br;
        sCol[i * 3 + 2] = (spec.core[2] * coreMix + spec.arm[2] * (1 - coreMix)) * br;
        sSz[i] = 1.0 + Math.pow(rnd(), 4.0) * 2.1;
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
      sg.setAttribute("aColor", new THREE.BufferAttribute(sCol, 3));
      sg.setAttribute("aSize", new THREE.BufferAttribute(sSz, 1));
      const pts = new THREE.Points(sg, starMat);
      pts.frustumCulled = false;
      holder.add(pts);

      entries.push({ id, spec, holder, quad, mat, pts, trueWorld: spec.trueLy * s });
    });

    return {
      entries,
      starMat,
      update(cam, camDist, fade, pr, proj) {
        starMat.uniforms.uFade.value = fade;
        starMat.uniforms.uPx.value = pr;
        // Scale down hero sprite target px on narrow portrait phones so M33/LMC/SMC never collide into M31/MW!
        const mobileK = (global.innerWidth || 1366) <= 520 ? 0.56 : 1.0;
        for (let i = 0; i < entries.length; i++) {
          const e = entries[i];
          e.mat.uniforms.uFade.value = fade;
          e.quad.quaternion.copy(cam.quaternion);
          const f = enlargeFactor(e.trueWorld, e.spec.px * mobileK, camDist, homeDist, proj);
          const w = e.trueWorld * f;
          e.quad.scale.set(w, w, 1);
          e.pts.scale.setScalar(w);
        }
      },
      dispose() {
        planeGeo.dispose();
        starMat.dispose();
        for (const e of entries) {
          if (e.mat.uniforms.uMap.value) e.mat.uniforms.uMap.value.dispose();
          e.mat.dispose();
          e.pts.geometry.dispose();
        }
      },
    };
  }

  global.SkyLocalGroup = {
    PRIMARY_LABELS,
    HERO_SPEC,
    MW_TARGET_PX,
    shouldShowLabel,
    enlargeFactor,
    makeDwarfMaterial,
    makeDeepFieldMaterial,
    buildDeepFieldFromBackdrop,
    buildPlaceholderDeepField,
    createHeroGroup,
  };
})(typeof window !== "undefined" ? window : globalThis);
