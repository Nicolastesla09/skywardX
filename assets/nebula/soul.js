/* SKY-263: Three-Layer Photo-Faithful 3D Nebula Engine ("Tinh vân có hồn")
   Layer A: Multi-slice volumetric gas shaped by research depth maps (sums back to real photo from Earth +Z)
   Layer B: 180k (desktop) / 58k (mobile) fine pixel-colored micro-particles (CDF luminosity + Sobel edge sampling)
   Layer C: Multi-depth real starfield extracted from the photograph (NST1), occluded by molecular dust pillars

   Honest provenance: "Màu và vân khí từ ảnh thật, chiều sâu minh hoạ"
                      / "Colours & filaments from real photo, illustrative depth"
*/
(function (global) {
  "use strict";

  const SOUL_META = {
    M16: {
      id: "M16",
      kind: "pillars",
      deep: 0.44,
      slices: 1,
      twoShell: false,
      ptsDesktop: 210000,
      ptsMobile: 62000,
      gainGas: 0.56,
      gainPts: 0.92,
      gainStars: 0.78,
      starGlow: 0.36,
      dustOcc: 0.86,
      drift: 0.006,
      labelVi: "Cột Sáng Tạo · M16 (JWST)",
      labelEn: "Pillars of Creation · M16 (JWST)",
      credit: "ESA/Webb, NASA, CSA, STScI · CC BY 4.0",
      depthRef: "McLeod et al. (2015), ESO eso1518",
    },
    M42: {
      id: "M42",
      kind: "bowl",
      deep: 0.46,
      slices: 1,
      twoShell: false,
      ptsDesktop: 185000,
      ptsMobile: 56000,
      gainGas: 0.52,
      gainPts: 0.86,
      gainStars: 0.76,
      starGlow: 0.34,
      dustOcc: 0.72,
      drift: 0.006,
      labelVi: "Tinh vân Lạp Hộ · M42 (ESO)",
      labelEn: "Orion Nebula · M42 (ESO)",
      credit: "ESO / G. Beccari · CC BY 4.0",
      depthRef: "Wen & O'Dell (1995), ApJ 438, 784",
    },
    M1: {
      id: "M1",
      kind: "shell",
      deep: 0.52,
      slices: 1,
      twoShell: true,
      ptsDesktop: 190000,
      ptsMobile: 58000,
      gainGas: 0.44,
      gainPts: 0.78,
      gainStars: 0.74,
      starGlow: 0.32,
      dustOcc: 0.50,
      drift: 0.008,
      labelVi: "Tinh vân Con Cua · M1 (JWST)",
      labelEn: "Crab Nebula · M1 (JWST)",
      credit: "NASA, ESA, CSA, STScI · CC BY 4.0",
      depthRef: "Martin et al. (2021), MNRAS 502, 1864",
    },
    NGC7293: {
      id: "NGC7293",
      kind: "shell",
      deep: 0.50,
      slices: 1,
      twoShell: true,
      ptsDesktop: 175000,
      ptsMobile: 54000,
      gainGas: 0.50,
      gainPts: 0.84,
      gainStars: 0.74,
      starGlow: 0.32,
      dustOcc: 0.54,
      drift: 0.006,
      labelVi: "Tinh vân Xoắn Ốc · NGC 7293 (ESO)",
      labelEn: "Helix Nebula · NGC 7293 (ESO)",
      credit: "ESO · CC BY 4.0",
      depthRef: "O'Dell et al. (2004), AJ 128, 2339",
    },
    NGC3372: {
      id: "NGC3372",
      kind: "cavern",
      deep: 0.46,
      slices: 1,
      twoShell: false,
      ptsDesktop: 190000,
      ptsMobile: 58000,
      gainGas: 0.34,
      gainPts: 0.62,
      gainStars: 0.72,
      starGlow: 0.34,
      dustOcc: 0.80,
      drift: 0.006,
      labelVi: "Tinh vân Carina · NGC 3372 (ESO)",
      labelEn: "Carina Nebula · NGC 3372 (ESO)",
      credit: "ESO / VPHAS+ · CC BY 4.0",
      depthRef: "Smith et al. HST Carina",
    },
    M20: {
      id: "M20",
      kind: "lanes",
      deep: 0.46,
      slices: 1,
      twoShell: false,
      ptsDesktop: 180000,
      ptsMobile: 55000,
      gainGas: 0.36,
      gainPts: 0.66,
      gainStars: 0.74,
      starGlow: 0.34,
      dustOcc: 0.86,
      drift: 0.006,
      labelVi: "Tinh vân Chẻ Ba · M20 (ESO)",
      labelEn: "Trifid Nebula · M20 (ESO)",
      credit: "ESO · CC BY 4.0",
      depthRef: "Rho et al. (2006), ESO eso0930a",
    },
  };

  const NOTE = {
    vi: "Màu và vân khí từ ảnh thật, chiều sâu minh hoạ",
    en: "Colours & filaments from real photo, illustrative depth",
  };

  function hasSoul(id) {
    return !!SOUL_META[String(id || "").toUpperCase()];
  }

  function getMeta(id) {
    return SOUL_META[String(id || "").toUpperCase()] || null;
  }

  /* Deterministic mulberry32 PRNG */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function parseStarsBin(buf) {
    const dv = new DataView(buf);
    if (buf.byteLength < 16) return null;
    const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (magic !== "NST1") return null;
    const count = dv.getUint32(4, true);
    const hx = dv.getFloat32(8, true);
    const hy = dv.getFloat32(12, true);
    const expected = 16 + count * 32;
    if (buf.byteLength < expected) return null;
    const f = new Float32Array(buf, 16, count * 8);
    return { count, hx, hy, data: f };
  }

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to load " + url));
      img.src = url;
    });
  }

  async function loadSoulData(id, opts) {
    const key = String(id || "").toUpperCase();
    const meta = SOUL_META[key];
    if (!meta) throw new Error("No soul nebula for " + key);
    const base = (opts && opts.base) || "./assets/nebula/soul/";
    const [gasImg, depImg, stBuf] = await Promise.all([
      loadImage(`${base}${key}-gas.webp`),
      loadImage(`${base}${key}-depth.webp`),
      fetch(`${base}${key}-stars.bin`).then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.arrayBuffer();
      }),
    ]);
    const stars = parseStarsBin(stBuf);
    if (!stars) throw new Error("Invalid NST1 star file for " + key);
    return { id: key, meta, gasImg, depImg, stars };
  }

  /* Sample pixel buffers from loaded images using a small offscreen canvas for CDF importance sampling */
  function samplePixels(gasImg, depImg, maxSide) {
    const scale = Math.min(1, (maxSide || 320) / Math.max(gasImg.width, gasImg.height));
    const w = Math.max(16, Math.round(gasImg.width * scale));
    const h = Math.max(16, Math.round(gasImg.height * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(gasImg, 0, 0, w, h);
    const gas = ctx.getImageData(0, 0, w, h).data;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(depImg, 0, 0, w, h);
    const dep = ctx.getImageData(0, 0, w, h).data;
    return { w, h, gas, dep };
  }

  /* Build CDF-weighted fine gas/dust micro-particles inspired by vawe.dev/blog/image-points */
  function buildMicroParticles(THREE, data, lowTier) {
    const { meta, gasImg, depImg } = data;
    const targetCount = lowTier ? meta.ptsMobile : meta.ptsDesktop;
    const { w, h, gas, dep } = samplePixels(gasImg, depImg, lowTier ? 240 : 340);
    const n = w * h;
    const lum = new Float32Array(n);
    const weights = new Float32Array(n);
    const hx = gasImg.width / Math.max(gasImg.width, gasImg.height);
    const hy = gasImg.height / Math.max(gasImg.width, gasImg.height);

    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const r = gas[o] / 255;
      const g = gas[o + 1] / 255;
      const b = gas[o + 2] / 255;
      lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }

    // Sobel edge boost so filaments, pillar rims, and ionization fronts bristle with crisp particles
    let total = 0;
    const cdf = new Float32Array(n);
    for (let y = 0; y < h; y++) {
      const ym = Math.max(0, y - 1) * w;
      const yc = y * w;
      const yp = Math.min(h - 1, y + 1) * w;
      const vy = (y / Math.max(1, h - 1)) * 2.0 - 1.0;
      for (let x = 0; x < w; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(w - 1, x + 1);
        const gx = lum[yc + xp] - lum[yc + xm];
        const gy = lum[yp + x] - lum[ym + x];
        const edge = Math.min(1, Math.hypot(gx, gy) * 8.0);
        const i = yc + x;
        const vx = (x / Math.max(1, w - 1)) * 2.0 - 1.0;
        // Soft border feather ONLY at the very outer frame edge (never carves tight pills/circles!)
        const borderFade = (1.0 - Math.pow(Math.max(0, (Math.abs(vx) - 0.72) / 0.28), 2.0))
                         * (1.0 - Math.pow(Math.max(0, (Math.abs(vy) - 0.72) / 0.28), 2.0));
        const emask = (dep[i * 4 + 3] / 255) * Math.max(0, Math.min(1, borderFade));
        const l = Math.max(0, lum[i] - 0.05);
        // Stronger density at bright golden/crimson rims & filaments, sparse in dark background void
        const wt = Math.pow(l, 1.05) * (1.0 + edge * 3.4) * emask;
        weights[i] = wt;
        total += wt;
        cdf[i] = total;
      }
    }

    const pos = new Float32Array(targetCount * 3);
    const col = new Float32Array(targetCount * 3);
    const seedAttr = new Float32Array(targetCount * 2); // [sizeScale, phase]
    const rng = mulberry32(data.id.charCodeAt(0) * 9973 + data.id.length * 131 + targetCount);

    for (let p = 0; p < targetCount; p++) {
      // Binary search CDF for deterministic pixel index
      const rVal = rng() * total;
      let lo = 0, hi = n - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (cdf[mid] < rVal) lo = mid + 1; else hi = mid;
      }
      const py = Math.floor(lo / w);
      const px = lo - py * w;
      const u = (px + rng()) / w;
      const v = (py + rng()) / h;
      const o = lo * 4;

      const zNorm = (dep[o] / 255) * 2.0 - 1.0; // -1..+1 research depth
      const thick = Math.max(0.06, dep[o + 1] / 255);
      // Continuous 3D volume fill: ZERO hollow () or || gaps, ZERO thin vertical pancake walls!
      const gRand = (rng() + rng() + rng() - 1.5) * 0.95;
      let z;
      if (meta.twoShell) {
        // Fill a genuine continuous 3D ellipsoidal/toroidal shell + soft interior mist!
        const rad = Math.min(0.98, Math.hypot((u - 0.5) * 2, (v - 0.5) * 2));
        const dome = Math.sqrt(Math.max(0.04, 1.0 - rad * rad));
        const mode = rng();
        if (mode < 0.56) {
          // Dense continuous interior glow bridges front & back shells seamlessly (ZERO () or || gap!)
          z = (zNorm * 0.22 + (rng() * 2.0 - 1.0) * dome * 0.96) * meta.deep * 1.15;
        } else {
          const sign = rng() < 0.5 ? -1 : 1;
          z = (zNorm * 0.24 + sign * dome * (0.38 + rng() * 0.55) + gRand * 0.16) * meta.deep * 1.15;
        }
      } else {
        // Continuous sculpted 3D pillar/cavern volume with thick billowing depth
        const volSpread = rng() < 0.42 ? 1.15 : 0.62;
        z = (zNorm + gRand * Math.max(0.32, thick) * volSpread) * meta.deep * 1.2;
      }

      // Earth-vantage perspective compensation (zCam = 2.45): guarantees EXACT photo silhouette from Earth!
      const pScale = Math.max(0.55, Math.min(1.45, (2.45 - z) / 2.45));
      const jx = (rng() - 0.5) * 0.014 * (0.5 + thick);
      const jy = (rng() - 0.5) * 0.014 * (0.5 + thick);
      pos[p * 3] = ((u * 2.0 - 1.0) * hx + jx) * pScale;
      pos[p * 3 + 1] = ((1.0 - v * 2.0) * hy + jy) * pScale;
      pos[p * 3 + 2] = z;

      // Rich deep saturated JWST/ESO linear colour (zero chalky pastel blow-out!)
      const br = 0.72 + rng() * 0.42;
      let cr = Math.pow(gas[o] / 255, 2.05) * br;
      let cg = Math.pow(gas[o + 1] / 255, 2.05) * br;
      let cb = Math.pow(gas[o + 2] / 255, 2.05) * br;
      const lm = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
      cr = Math.max(0, lm + (cr - lm) * 1.38);
      cg = Math.max(0, lm + (cg - lm) * 1.38);
      cb = Math.max(0, lm + (cb - lm) * 1.38);
      col[p * 3] = Math.min(1.0, cr);
      col[p * 3 + 1] = Math.min(1.0, cg);
      col[p * 3 + 2] = Math.min(1.0, cb);

      seedAttr[p * 2] = 0.65 + rng() * 0.95; // particle size variation
      seedAttr[p * 2 + 1] = rng() * Math.PI * 2.0; // drift phase
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seedAttr, 2));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: meta.gainPts },
        uPx: { value: 768 },
        uDrift: { value: meta.drift },
        uNight: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute vec2 aSeed;
        uniform float uTime;
        uniform float uPx;
        uniform float uDrift;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          float ph = aSeed.y;
          p.x += sin(uTime * 0.22 + ph + p.z * 2.2) * uDrift;
          p.y += cos(uTime * 0.19 + ph * 1.3 + p.x * 2.0) * uDrift;
          p.z += sin(uTime * 0.16 + ph * 0.7 + p.y * 2.4) * uDrift * 0.7;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = max(0.02, -mv.z);
          gl_Position = projectionMatrix * mv;
          // Close-up magic: NEVER bloat into big puffy circles! Clamp razor-fine (1.0 - 2.6 px)
          float sz = (uPx * 0.0040 * aSeed.x) / d;
          gl_PointSize = clamp(sz, 1.0, 2.6);
          // Smooth near-camera fade + crisp close-up sparkle + brighter when viewing from the side!
          float nearFade = smoothstep(0.05, 0.26, d);
          float farBoost = mix(1.25, 0.72, smoothstep(0.65, 2.2, d));
          float fineTwinkle = 0.88 + 0.12 * sin(uTime * 1.1 + ph * 5.0);
          vColor = aColor;
          vAlpha = nearFade * farBoost * fineTwinkle * 0.34;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform float uNight;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord * 2.0 - 1.0;
          float r2 = dot(c, c);
          if (r2 > 1.0) discard;
          // Razor-fine luminous mote core (never a hard flat circle!)
          float core = exp(-r2 * 4.8);
          vec3 col = vColor;
          if (uNight > 0.5) {
            float l = dot(col, vec3(0.299, 0.587, 0.114));
            col = vec3(l * 1.05, l * 0.08, l * 0.04);
          }
          gl_FragColor = vec4(col * core * vAlpha * uOpacity, 1.0);
        }
      `,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 2;
    return { mesh: pts, geo, mat, maxCount: targetCount };
  }

  /* Layer A: Continuous subdivided 3D relief gas mesh(es) displaced by research depth map.
     ZERO stacked cardboard slices! Perspective-compensated to match the real photograph EXACTLY from Earth (+Z),
     and smoothly cross-fades into the 200,000-particle 3D volume as the camera orbits past 45-90 degrees! */
  function buildGasSlices(THREE, data, gasTex, depTex) {
    const { meta, gasImg } = data;
    const hx = gasImg.width / Math.max(gasImg.width, gasImg.height);
    const hy = gasImg.height / Math.max(gasImg.width, gasImg.height);
    const shells = meta.twoShell ? [+1.0, -1.0] : [0.0];
    const sliceGroup = new THREE.Group();
    const disposables = [];
    const mats = [];

    const seg = 96;
    const planeGeo = new THREE.PlaneGeometry(hx * 2.0, hy * 2.0, seg, seg);
    disposables.push(planeGeo);

    for (let i = 0; i < shells.length; i++) {
      const shellSign = shells[i];
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uGas: { value: gasTex },
          uDep: { value: depTex },
          uDeep: { value: meta.deep },
          uShellSign: { value: shellSign },
          uShellCount: { value: shells.length },
          uTime: { value: 0 },
          uGain: { value: meta.gainGas },
          uCamAbsZ: { value: 1.0 },
          uNight: { value: 0 },
        },
        vertexShader: `
          uniform sampler2D uDep;
          uniform float uDeep;
          uniform float uShellSign;
          varying vec2 vUv;
          varying float vCamDist;
          varying float vSlope;
          void main() {
            vUv = uv;
            vec4 dp = texture2D(uDep, uv);
            float zNorm = dp.r * 2.0 - 1.0;
            // Local depth gradient to feather steep cliff edges seamlessly into particles
            float zx = (texture2D(uDep, uv + vec2(0.015, 0.0)).r - texture2D(uDep, uv - vec2(0.015, 0.0)).r);
            float zy = (texture2D(uDep, uv + vec2(0.0, 0.015)).r - texture2D(uDep, uv - vec2(0.0, 0.015)).r);
            vSlope = length(vec2(zx, zy)) * 18.0;
            // Gentle silky displacement keeps mesh 100% crease-free (ZERO faceted spikes in close-up!)
            float z;
            if (abs(uShellSign) > 0.5) {
              float rad = length((uv - 0.5) * 2.0);
              float dome = sqrt(max(0.02, 1.0 - min(0.98, rad * rad)));
              z = (zNorm * 0.14 + uShellSign * dome * 0.24) * uDeep;
            } else {
              z = zNorm * uDeep * 0.38;
            }
            // Earth-vantage perspective compensation (zCam = 2.45): EXACT photo silhouette from +Z!
            float pScale = clamp((2.45 - z) / 2.45, 0.55, 1.45);
            vec3 pos = vec3(position.xy * pScale, z);
            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            vCamDist = max(0.01, -mv.z);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform sampler2D uGas;
          uniform sampler2D uDep;
          uniform float uShellCount;
          uniform float uGain;
          uniform float uCamAbsZ;
          uniform float uNight;
          varying vec2 vUv;
          varying float vCamDist;
          varying float vSlope;

          float h21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          void main() {
            // Soft organic border feather kills ALL straight rectangular crop edges (M16, M20, NGC3372, M1)
            vec2 cUv = abs((vUv - 0.5) * 2.0);
            float nOrg = (sin(vUv.x * 11.0 + vUv.y * 8.0) + cos(vUv.y * 15.0 - vUv.x * 9.0)) * 0.085;
            float bx = 1.0 - smoothstep(0.54, 0.96, cUv.x + nOrg);
            float by = 1.0 - smoothstep(0.58, 0.98, cUv.y - nOrg * 0.8);
            float borderFade = bx * by;
            if (borderFade < 0.005) discard;

            vec4 dp = texture2D(uDep, vUv);
            float edge = dp.a * borderFade;
            if (edge < 0.005) discard;

            // Rich, deep linear HDR colour preserving copper/crimson/magenta/teal drama (zero chalky bleach!)
            vec3 raw = texture2D(uGas, vUv).rgb;
            vec3 gasCol = pow(max(raw, vec3(0.0)), vec3(2.05));
            float lumG = dot(gasCol, vec3(0.2126, 0.7152, 0.0722));
            gasCol *= mix(0.20, 1.0, smoothstep(0.015, 0.14, lumG));
            gasCol = max(mix(vec3(lumG), gasCol, 1.38), vec3(0.0));

            // Smoothly hand off to the continuous 200k-particle 3D volume as camera rotates sideways
            float angleFade = smoothstep(0.55, 0.92, uCamAbsZ);
            float sideCliff = mix(1.0 - smoothstep(0.25, 0.85, vSlope), 1.0, smoothstep(0.88, 0.99, uCamAbsZ));
            float nearFade = smoothstep(0.10, 0.45, vCamDist);
            float shellWt = 1.0 / max(1.0, uShellCount);

            if (uNight > 0.5) {
              float l = dot(gasCol, vec3(0.299, 0.587, 0.114));
              gasCol = vec3(l * 1.0, l * 0.07, l * 0.03);
            }

            float alpha = edge * angleFade * sideCliff * nearFade * shellWt * uGain;
            if (alpha < 0.002) discard;
            gl_FragColor = vec4(gasCol * alpha, 1.0);
          }
        `,
      });
      mats.push(mat);
      disposables.push(mat);
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      sliceGroup.add(mesh);
    }

    return { group: sliceGroup, mats, disposables };
  }

  /* Layer C: Real multi-depth starfield extracted from photograph (NST1), occluded by dust! */
  function buildStarLayer(THREE, data, depTex) {
    const { meta, stars, gasImg } = data;
    const count = stars.count;
    const extraHalo = 2400; // Full 360-deg spherical ambient field stars kill any rectangular star box!
    const totalCount = count + extraHalo;
    const hx = gasImg.width / Math.max(gasImg.width, gasImg.height);
    const hy = gasImg.height / Math.max(gasImg.width, gasImg.height);
    const pos = new Float32Array(totalCount * 3);
    const col = new Float32Array(totalCount * 3);
    const lum = new Float32Array(totalCount);

    for (let i = 0; i < count; i++) {
      const b = i * 8;
      pos[i * 3] = stars.data[b];
      pos[i * 3 + 1] = stars.data[b + 1];
      pos[i * 3 + 2] = stars.data[b + 2];
      col[i * 3] = stars.data[b + 3];
      col[i * 3 + 1] = stars.data[b + 4];
      col[i * 3 + 2] = stars.data[b + 5];
      lum[i] = stars.data[b + 6];
    }
    const hRng = mulberry32(data.id.charCodeAt(0) * 3571 + 77);
    for (let j = 0; j < extraHalo; j++) {
      const idx = count + j;
      const th = hRng() * Math.PI * 2.0;
      const ph = Math.acos(hRng() * 2.0 - 1.0);
      const r = 1.05 + hRng() * 2.35;
      pos[idx * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[idx * 3 + 1] = r * Math.cos(ph);
      pos[idx * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const warm = hRng();
      col[idx * 3] = 0.78 + 0.22 * warm;
      col[idx * 3 + 1] = 0.84 + 0.10 * (1.0 - Math.abs(warm - 0.5) * 2.0);
      col[idx * 3 + 2] = 1.0 - 0.28 * warm;
      lum[idx] = Math.pow(hRng(), 2.4) * 0.72;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aLum", new THREE.BufferAttribute(lum, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uDep: { value: depTex },
        uHalf: { value: new THREE.Vector2(hx, hy) },
        uDeep: { value: meta.deep },
        uDustOcc: { value: meta.dustOcc },
        uPx: { value: 768 },
        uGain: { value: meta.gainStars },
        uGlow: { value: meta.starGlow },
        uTime: { value: 0 },
        uNight: { value: 0 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aLum;
        uniform sampler2D uDep;
        uniform vec2 uHalf;
        uniform float uDeep;
        uniform float uDustOcc;
        uniform float uPx;
        uniform float uTime;
        varying vec3 vColor;
        varying float vHero;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float d = max(0.02, -mv.z);
          gl_Position = projectionMatrix * mv;

          // True circular soft falloff relative to min(uHalf.x, uHalf.y) kills tall portrait star boxes (M16, M20)!
          vec2 uv = (position.xy / uHalf) * 0.5 + 0.5;
          float rad3d = length(position);
          float edgeR = length(position.xy / min(uHalf.x, uHalf.y));
          float starEdge = rad3d > 1.08 ? 1.0 : (1.0 - smoothstep(0.52, 1.05, edgeR));
          // Dust occlusion: stars positioned BEHIND dense pillars / dust lanes attenuate naturally!
          float occ = 1.0;
          if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) {
            vec4 dp = texture2D(uDep, uv);
            float zPillar = (dp.r * 2.0 - 1.0) * uDeep;
            float behind = smoothstep(zPillar + 0.14, zPillar - 0.18, position.z);
            occ = 1.0 - behind * dp.b * uDustOcc;
          }

          // Razor-crisp pinpoint stars (NO snowball blizzard!); only rarest top ~2% get JWST glint
          float hero = smoothstep(0.88, 1.0, aLum);
          float sz = (uPx * mix(0.0022, 0.011, pow(aLum, 2.2)) * (1.0 + hero * 1.45)) / d;
          gl_PointSize = clamp(sz, 1.1, hero > 0.1 ? uPx * 0.034 : 3.8);

          float twinkle = 0.90 + 0.10 * sin(uTime * 1.8 + position.x * 23.0 + position.y * 19.0);
          float nearFade = smoothstep(0.03, 0.15, d);
          vColor = aColor;
          vHero = hero;
          vAlpha = mix(0.14, 0.85, pow(aLum, 1.3)) * occ * starEdge * twinkle * nearFade;
        }
      `,
      fragmentShader: `
        uniform float uGain;
        uniform float uGlow;
        uniform float uNight;
        varying vec3 vColor;
        varying float vHero;
        varying float vAlpha;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          // Crisp Airy pinpoint core + delicate halo
          float core = exp(-r * r * mix(14.0, 58.0, vHero));
          float halo = pow(max(0.0, 1.0 - r), 3.0) * mix(0.18, 0.34, vHero) * uGlow;
          // Subtle 6-point JWST glint strictly on hero bright cluster stars
          vec2 a1 = abs(p);
          vec2 a2 = abs(vec2(p.x * 0.5 - p.y * 0.866, p.x * 0.866 + p.y * 0.5));
          vec2 a3 = abs(vec2(p.x * 0.5 + p.y * 0.866, -p.x * 0.866 + p.y * 0.5));
          float spike = (exp(-a1.y * 42.0) * pow(max(0.0, 1.0 - a1.x), 3.2)
                       + exp(-a2.y * 42.0) * pow(max(0.0, 1.0 - a2.x), 3.2)
                       + exp(-a3.y * 42.0) * pow(max(0.0, 1.0 - a3.x), 3.2)) * vHero * 0.42;
          float intensity = (core * 1.45 + halo + spike) * vAlpha * uGain;
          vec3 col = mix(vColor, vec3(max(vColor.r, max(vColor.g, vColor.b))), exp(-r * r * 28.0) * 0.55);
          if (uNight > 0.5) {
            float l = dot(col, vec3(0.299, 0.587, 0.114));
            col = vec3(l * 1.08, l * 0.08, l * 0.04);
          }
          gl_FragColor = vec4(col * intensity, 1.0);
        }
      `,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    return { mesh: pts, geo, mat, count };
  }

  function createSoulObject(THREE, data, opts) {
    const o = opts || {};
    const lowTier = !!o.low;
    const group = new THREE.Group();
    group.name = "soul-nebula-" + data.id;

    const gasTex = new THREE.Texture(data.gasImg);
    gasTex.minFilter = THREE.LinearMipmapLinearFilter;
    gasTex.magFilter = THREE.LinearFilter;
    gasTex.wrapS = gasTex.wrapT = THREE.ClampToEdgeWrapping;
    gasTex.needsUpdate = true;

    const depTex = new THREE.Texture(data.depImg);
    depTex.minFilter = THREE.LinearFilter;
    depTex.magFilter = THREE.LinearFilter;
    depTex.wrapS = depTex.wrapT = THREE.ClampToEdgeWrapping;
    depTex.needsUpdate = true;

    const slices = buildGasSlices(THREE, data, gasTex, depTex);
    const micro = buildMicroParticles(THREE, data, lowTier);
    const stars = buildStarLayer(THREE, data, depTex);

    group.add(slices.group);
    group.add(micro.mesh);
    group.add(stars.mesh);

    // Cross-billboard silhouette softening planes rotated +/-90 deg for extra side-view depth volume
    const hx = data.gasImg.width / Math.max(data.gasImg.width, data.gasImg.height);
    const hy = data.gasImg.height / Math.max(data.gasImg.width, data.gasImg.height);
    const halfMax = Math.max(hx, hy);

    // Adaptive FPS budget: smoothly scales micro-particle count down only if frame times spike
    let emaDt = lowTier ? 0.025 : 0.016;
    let curFrac = 1.0;

    function update(t, camDir, pxHeight, nightVis, dt) {
      const len = camDir ? Math.hypot(camDir.x, camDir.y, camDir.z) || 1 : 1;
      const absZ = camDir ? Math.abs(camDir.z / len) : 1;
      const px = Math.max(200, pxHeight || 768);
      const nv = nightVis ? 1.0 : 0.0;

      for (let i = 0; i < slices.mats.length; i++) {
        const u = slices.mats[i].uniforms;
        u.uTime.value = t;
        u.uCamAbsZ.value = absZ;
        u.uNight.value = nv;
      }
      micro.mat.uniforms.uTime.value = t;
      micro.mat.uniforms.uPx.value = px;
      micro.mat.uniforms.uNight.value = nv;

      stars.mat.uniforms.uTime.value = t;
      stars.mat.uniforms.uPx.value = px;
      stars.mat.uniforms.uNight.value = nv;

      if (dt && dt > 0 && dt < 0.25) {
        emaDt = emaDt * 0.9 + dt * 0.1;
        const targetDt = lowTier ? 0.036 : 0.020; // 28 fps floor on phone, 50 fps floor on PC
        if (emaDt > targetDt * 1.15) curFrac = Math.max(0.38, curFrac - 0.03);
        else if (emaDt < targetDt * 0.85 && curFrac < 1.0) curFrac = Math.min(1.0, curFrac + 0.015);
        micro.geo.setDrawRange(0, Math.round(micro.maxCount * curFrac));
      }
    }

    function dispose() {
      gasTex.dispose();
      depTex.dispose();
      for (const d of slices.disposables) d.dispose();
      micro.geo.dispose();
      micro.mat.dispose();
      stars.geo.dispose();
      stars.mat.dispose();
    }

    return {
      id: data.id,
      meta: data.meta,
      group,
      radius: Math.max(halfMax, data.meta.deep),
      particleCount: micro.maxCount,
      starCount: stars.count,
      note: NOTE,
      update,
      dispose,
    };
  }

  const api = {
    SOUL_META,
    NOTE,
    hasSoul,
    getMeta,
    parseStarsBin,
    loadSoulData,
    createSoulObject,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyNebulaSoul = api;
})(typeof window !== "undefined" ? window : globalThis);
