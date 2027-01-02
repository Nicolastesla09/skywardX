/* SKY-269 round 3 (M16 WISPY COSMIC GAS & DUST — NOT stone, NOT milky bath-foam):
 * Complete material & astronomical-realism overhaul grounded in ESA/Webb NIRCam (weic2216a) & NASA/STScI 2024 STL:
 *   - NASA 2024 4-pillar volume (`m16-vol-pc.bin` / `m16-vol-lo.bin`) used as density skeleton guide
 *   - Deep burnt-umber / dark-charcoal optical dust cores framed by razor-thin golden/copper & electric-cyan ionization curtains
 *   - Crisp high-frequency ridged domain-warped turbulence + vertically rising photoevaporation striations
 *   - Wide anchored sloping molecular cloud wall (bottom-left) + unmistakable wispy Pillar 2–3 ionized dust bridge
 *   - Signature deep-crimson/magenta embedded YSO protostar knots with tight amber bow shocks (Pillar 2 & 3 tips)
 *   - Strong core star extinction, power-law magnitude distribution, and subtle 6-point JWST diffraction spikes on hero stars
 *   - Dual-layer procedural wispy smoke cards (no milky additive laundry-suds base!)
 */
(function (global) {
  "use strict";

  const MAGIC = 0x314c564d;

  function decodeMvl1(buffer) {
    const dv = new DataView(buffer);
    if (dv.byteLength < 28 || dv.getUint32(0, true) !== MAGIC) throw new Error("Invalid MVL1 volume header");
    const nx = dv.getUint16(4, true), ny = dv.getUint16(6, true), nz = dv.getUint16(8, true), brick = dv.getUint16(10, true);
    const bx = dv.getFloat32(12, true), by = dv.getFloat32(16, true), bz = dv.getFloat32(20, true), nBricks = dv.getUint32(24, true);
    const data = new Uint8Array(nx * ny * nz * 4), src = new Uint8Array(buffer);
    const bStride = brick * brick * brick * 4;
    let off = 28;
    for (let b = 0; b < nBricks; b++) {
      const bi = dv.getUint16(off, true), bj = dv.getUint16(off + 2, true), bk = dv.getUint16(off + 4, true);
      off += 6;
      const x0 = bi * brick, y0 = bj * brick, z0 = bk * brick;
      let p = off;
      for (let lx = 0; lx < brick; lx++) {
        const x = x0 + lx;
        for (let ly = 0; ly < brick; ly++) {
          const y = y0 + ly, rowBase = (y * nx + x) * 4;
          for (let lz = 0; lz < brick; lz++) {
            const z = z0 + lz, dst = z * nx * ny * 4 + rowBase;
            data[dst] = src[p]; data[dst + 1] = src[p + 1]; data[dst + 2] = src[p + 2]; data[dst + 3] = src[p + 3];
            p += 4;
          }
        }
      }
      off += bStride;
    }
    return { nx, ny, nz, bx, by, bz, nBricks, data };
  }

  function makeVolumeTexture(T, vol) {
    const tex = new T.Data3DTexture(vol.data, vol.nx, vol.ny, vol.nz);
    tex.format = T.RGBAFormat; tex.type = T.UnsignedByteType;
    tex.minFilter = T.LinearFilter; tex.magFilter = T.LinearFilter;
    tex.unpackAlignment = 1;
    tex.wrapS = tex.wrapT = tex.wrapR = T.ClampToEdgeWrapping;
    tex.generateMipmaps = false; tex.needsUpdate = true;
    return tex;
  }

  function seededRng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  // Crisp wispy filament ribbon sprite (NOT soft Gaussian cotton ball!)
  function makeWispTexture(T) {
    const sz = 128, cv = document.createElement("canvas");
    cv.width = sz; cv.height = sz;
    const x = cv.getContext("2d");
    const img = x.createImageData(sz, sz), d = img.data;
    const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (px, py) => {
      const ix = Math.floor(px), iy = Math.floor(py), fx = px - ix, fy = py - iy;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      return (h(ix, iy) * (1 - ux) + h(ix + 1, iy) * ux) * (1 - uy) + (h(ix, iy + 1) * (1 - ux) + h(ix + 1, iy + 1) * ux) * uy;
    };
    const rfbm = (px, py) => {
      let v = 0, a = 0.55;
      for (let i = 0; i < 6; i++) {
        const n = vn(px, py);
        const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
        v += a * ridge * ridge;
        px = px * 2.18 + 3.7; py = py * 2.08 - 2.3; a *= 0.52;
      }
      return v;
    };
    for (let y = 0; y < sz; y++) {
      for (let xx = 0; xx < sz; xx++) {
        const u = (xx / sz) * 2 - 1, v = (y / sz) * 2 - 1;
        // Elongated ribbon envelope for sweeping smoke filaments
        const r = Math.hypot(u * 1.15, v * 0.85);
        const rad = Math.max(0, 1 - r);
        const w1 = rfbm(u * 2.4 + 3.1, v * 1.8 - 1.7);
        const w2 = rfbm(u * 5.2 + w1 * 1.9, v * 3.4 - w1 * 1.5);
        const fil = Math.max(0, (w2 - 0.34) * 1.85);
        const alpha = Math.pow(rad, 1.55) * Math.pow(fil, 1.45);
        const i = (y * sz + xx) * 4;
        d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = Math.round(Math.min(1, alpha) * 255);
      }
    }
    x.putImageData(img, 0, 0);
    const tex = new T.CanvasTexture(cv);
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  const FULL_VERT = /* glsl */ `
    precision highp float;
    in vec3 position; in vec2 uv; out vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `;

  // High-contrast JWST-inspired volumetric gas & dust raymarcher
  const MARCH_FRAG = /* glsl */ `
    precision highp float;
    precision highp sampler3D;

    in vec2 vUv;
    out vec4 outColor;

    uniform sampler3D uVol;
    uniform sampler2D uPrev;
    uniform vec3 uBox;
    uniform vec3 uCamPos;
    uniform mat3 uCamRot;
    uniform float uTanHalfFov;
    uniform float uAspect;
    uniform float uTime;
    uniform float uSteps;
    uniform float uFrame;
    uniform float uBlend;
    uniform float uNightVision;
    uniform float uReduced;

    const vec3 LIGHT_DIR = normalize(vec3(-0.18, 0.94, 0.28));
    // Translucent ionized dust/gas bridge uniting Pillar 2 base to Pillar 3
    const vec3 BR_A = vec3(0.08, -0.34, -0.06);
    const vec3 BR_B = vec3(0.46, -0.14, -0.22);

    float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    float hash31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float vnoise(vec3 p) {
      vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      float n000 = hash31(i), n100 = hash31(i + vec3(1,0,0)), n010 = hash31(i + vec3(0,1,0)), n110 = hash31(i + vec3(1,1,0));
      float n001 = hash31(i + vec3(0,0,1)), n101 = hash31(i + vec3(1,0,1)), n011 = hash31(i + vec3(0,1,1)), n111 = hash31(i + vec3(1,1,1));
      return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y), mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
    }

    // Sharp ridged domain-warped cosmic filaments (eliminates soapy Gaussian mush!)
    float gasFilaments(vec3 p, float dist) {
      vec3 flow = vec3(0.0, -uTime * 0.006, 0.0);
      vec3 q = p + flow;
      vec3 warp = vec3(
        vnoise(q * 6.8 + vec3(1.1, 2.3, -1.7)),
        vnoise(q * 6.8 + vec3(-2.7, 0.8, 3.1)),
        vnoise(q * 6.8 + vec3(3.4, -1.9, 0.6))
      ) - 0.5;
      // Vertically elongated photoevaporation tendrils with sharp ridges
      vec3 w = (q + warp * 0.12) * vec3(15.5, 8.8, 15.5);
      float r = 0.0, a = 0.54;
      float oct = dist < 1.05 ? 4.0 : 3.0;
      for (int i = 0; i < 4; i++) {
        if (float(i) >= oct) break;
        float n = vnoise(w);
        float ridge = 1.0 - abs(n * 2.0 - 1.0);
        r += a * pow(ridge, 2.05);
        w = w * 2.14 + vec3(2.9, -1.7, 2.1);
        a *= 0.50;
      }
      return clamp(r * 1.18, 0.0, 1.0);
    }

    // Fine internal dust striations for close-up inspection
    float dustStreaks(vec3 p) {
      vec3 s = p * vec3(26.0, 11.5, 26.0);
      float n1 = 1.0 - abs(vnoise(s) * 2.0 - 1.0);
      float n2 = 1.0 - abs(vnoise(s * 2.15 + 4.3) * 2.0 - 1.0);
      return pow(clamp(n1 * 0.65 + n2 * 0.35, 0.0, 1.0), 2.1);
    }

    float segDist(vec3 p, vec3 a, vec3 b) {
      vec3 pa = p - a, ba = b - a;
      float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      return length(pa - ba * h);
    }

    float skyFbm(vec3 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.09 + vec3(1.7, -2.1, 1.3); a *= 0.5; }
      return v;
    }

    // Rich Webb-style cobalt-sapphire Eagle Nebula cavity (zero pitch-black dead void, zero milky wash)
    vec3 nebulaSky(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 q = rd * 2.2 + vec3(skyFbm(rd * 1.5), skyFbm(rd * 1.5 + 4.3), skyFbm(rd * 1.5 - 2.9)) * 1.15;
      float c1 = smoothstep(0.24, 0.84, skyFbm(q));
      float c2 = smoothstep(0.36, 0.88, skyFbm(q * 2.5 + 6.4));
      float c3 = smoothstep(0.46, 0.92, skyFbm(q * 4.4 - 3.2));
      vec3 voidCol = vec3(0.012, 0.028, 0.074);
      vec3 deepIndigo = vec3(0.036, 0.105, 0.275);
      float upperMask = smoothstep(0.22, 0.95, up);
      vec3 tealGlow = vec3(0.042, 0.205, 0.420) * (c2 * 0.72 + c3 * 0.45) * upperMask;
      vec3 warmDustBg = vec3(0.068, 0.028, 0.012) * pow(1.0 - up, 1.9) * c1;
      float ngc = pow(clamp(dot(rd, LIGHT_DIR), 0.0, 1.0), 3.6);
      return mix(voidCol, deepIndigo, c1 * (0.45 + 0.55 * upperMask)) + tealGlow + warmDustBg + vec3(0.075, 0.225, 0.465) * ngc;
    }

    float hgPhase(float cosTheta, float g) {
      float g2 = g * g;
      return (1.0 - g2) / (4.0 * 3.14159265 * pow(max(0.001, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
    }

    vec3 acesFilm(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    vec2 boxHit(vec3 ro, vec3 rd, vec3 b) {
      vec3 inv = 1.0 / (rd + sign(rd) * 1e-6);
      vec3 t0 = (-b - ro) * inv, t1 = (b - ro) * inv;
      vec3 tn = min(t0, t1), tx = max(t0, t1);
      return vec2(max(max(max(tn.x, tn.y), tn.z), 0.0), min(min(tx.x, tx.y), tx.z));
    }

    void main() {
      vec2 ndc = vUv * 2.0 - 1.0;
      vec3 rd = normalize(uCamRot * normalize(vec3(ndc.x * uTanHalfFov * uAspect, ndc.y * uTanHalfFov, -1.0)));
      vec3 ro = uCamPos;
      vec3 bg = nebulaSky(rd);
      // Generous bounding box for wide anchored molecular cloud wall + cavity mist
      vec3 expBox = uBox * vec3(1.42, 1.24, 1.28);
      vec2 ht = boxHit(ro, rd, expBox);
      vec3 col = vec3(0.0);
      vec3 T = vec3(1.0);

      if (ht.y > ht.x) {
        float span = ht.y - ht.x;
        float dt = span / uSteps;
        float jit = uReduced > 0.5 ? 0.5 : hash12(gl_FragCoord.xy + fract(uFrame * 0.6180339) * 113.7);
        float t = ht.x + dt * jit;
        float phase = mix(0.60, 2.35, hgPhase(dot(rd, LIGHT_DIR), 0.56));

        int maxS = int(uSteps);
        for (int i = 0; i < 144; i++) {
          if (i >= maxS || t > ht.y || (T.r + T.g + T.b) < 0.015) break;
          vec3 p = ro + rd * t;
          vec3 uvw = (p / uBox) * 0.5 + 0.5;
          bool inCore = all(greaterThanEqual(uvw, vec3(0.0))) && all(lessThanEqual(uvw, vec3(1.0)));
          vec4 s = inCore ? texture(uVol, uvw) : vec4(0.0);
          float dSkel = s.a;

          // Anchored sloping bottom-left molecular cloud wall (rich burnt-umber base, NOT blinding mustard!)
          float slopeH = -0.44 - (p.x + 0.25) * 0.38 + (p.z * 0.08);
          float wallMask = smoothstep(0.14, -0.28, p.y - slopeH) * smoothstep(1.25, 0.22, abs(p.x + 0.20)) * smoothstep(0.95, 0.15, abs(p.z));
          float fil = gasFilaments(p, t);
          float wallD = wallMask * smoothstep(0.28, 0.82, fil) * 0.58;

          // Subtle translucent amber/teal wispy bridge uniting Pillar 2 and Pillar 3 (no white cotton candy!)
          float bd = segDist(p, BR_A, BR_B);
          float bridge = smoothstep(0.26, 0.04, bd) * smoothstep(0.24, 0.84, fil) * 0.42;

          // Subtle upper ionized cavity streamers
          float cavityVeil = smoothstep(1.0, 0.14, length(p / expBox)) * smoothstep(0.46, 0.90, fil) * smoothstep(-0.18, 0.58, p.y) * 0.11;

          // Eroded pillar skeleton with crisp wispy tendrils + dense internal dust core!
          float core = smoothstep(0.02, 0.72, dSkel);
          float fine = (t < 1.35 && dSkel > 0.03) ? dustStreaks(p) : 0.5;
          float erosion = mix(0.42, 1.44, fil * 0.74 + fine * 0.26);
          float pillarD = max(0.0, core * erosion - (1.0 - fil) * 0.38 * smoothstep(0.01, 0.38, dSkel));

          float totalD = max(pillarD, wallD) + bridge;

          if (totalD > 0.016 || cavityVeil > 0.012) {
            float s1 = inCore ? texture(uVol, clamp(uvw + LIGHT_DIR * 0.048, 0.0, 1.0)).a : 0.0;
            float s2 = inCore ? texture(uVol, clamp(uvw + LIGHT_DIR * 0.125, 0.0, 1.0)).a : 0.0;
            float optL = s1 * 1.55 + s2 * 1.15;
            vec3 sunT = exp(-vec3(0.65, 1.42, 2.55) * optL);

            float rimMask = smoothstep(0.02, 0.22, totalD) * (1.0 - smoothstep(0.24, 0.58, totalD));
            float crispFil = smoothstep(0.30, 0.88, fil * 0.74 + fine * 0.26);

            // JWST palette: deep umber interior -> copper-rust -> warm amber-gold edge -> subtle blue-cyan ionized rim
            vec3 deepUmber = vec3(0.045, 0.018, 0.010);
            vec3 copperRust = vec3(0.42, 0.145, 0.042);
            vec3 goldEdge = vec3(1.22, 0.58, 0.18);
            float baseDim = mix(0.48, 1.0, smoothstep(-0.72, 0.08, p.y));
            float litAmt = clamp(pow(sunT.r, 1.35) * 1.12 + crispFil * 0.34 * sunT.g, 0.0, 1.0);
            vec3 dustCol = mix(deepUmber, mix(copperRust, goldEdge, crispFil), litAmt) * baseDim;
            vec3 cyanRim = vec3(0.16, 0.58, 1.12) * rimMask * (0.28 + 1.02 * sunT.g) * crispFil * smoothstep(-0.55, 0.32, p.y);
            // Embedded crimson H-alpha glow strictly INSIDE real pillar crowns (never floating in empty space!)
            float tipWarm = smoothstep(0.18, 0.62, dSkel) * smoothstep(0.12, 0.58, p.y) * smoothstep(0.65, 0.92, crispFil);
            vec3 hAlpha = vec3(1.05, 0.16, 0.20) * tipWarm * 0.45;
            vec3 scatterCol = dustCol * (0.22 + 1.05 * sunT) * phase * 0.72 + cyanRim * 1.05 + hAlpha;

            if (bridge > max(pillarD, wallD) * 0.85) {
              vec3 brCol = mix(vec3(0.10, 0.38, 0.74), vec3(0.76, 0.34, 0.12), crispFil * 0.68 + 0.15);
              scatterCol = mix(scatterCol, brCol * (0.34 + 0.78 * sunT.r), 0.72);
            }

            float sigma = mix(1.02, 7.6, smoothstep(0.06, 0.86, totalD));
            vec3 kd = vec3(0.66, 1.14, 1.88) * totalD * sigma;
            vec3 tr = exp(-kd * dt);
            col += T * scatterCol * (1.0 - tr) * 1.18;

            if (cavityVeil > 0.012) {
              vec3 veilCol = mix(vec3(0.04, 0.24, 0.56), vec3(0.18, 0.58, 0.96), crispFil);
              float vOp = 1.0 - exp(-cavityVeil * dt * 1.25);
              col += T * veilCol * vOp * 0.48;
              T *= (1.0 - vOp * 0.16);
            }
            T = max(T * tr, vec3(0.025, 0.018, 0.016));
          }
          t += dt * (totalD < 0.024 ? 1.35 : 0.82);
        }
      }

      vec3 hdr = col + bg * T;
      vec3 finalRgb = acesFilm(hdr * 1.42);
      if (uNightVision > 0.5) {
        float lum = dot(finalRgb, vec3(0.299, 0.587, 0.114));
        float soft = pow(max(lum, 0.0), 0.85) * 0.88;
        finalRgb = vec3(soft, soft * 0.08, soft * 0.045);
      }
      vec3 prevRgb = texture(uPrev, vUv).rgb;
      outColor = vec4(mix(prevRgb, finalRgb, clamp(uBlend, 0.14, 1.0)), (T.r + T.g + T.b) / 3.0);
    }
  `;

  const UP_FRAG = /* glsl */ `
    precision highp float;
    in vec2 vUv; out vec4 outColor;
    uniform sampler2D uLow; uniform vec2 uTexel;
    void main() {
      vec4 c = texture(uLow, vUv);
      vec3 sum = c.rgb * 4.0; float wsum = 4.0;
      vec2 offs[4] = vec2[4](vec2(1,0), vec2(-1,0), vec2(0,1), vec2(0,-1));
      for (int i = 0; i < 4; i++) {
        vec4 s = texture(uLow, vUv + offs[i] * uTexel);
        float w = exp(-abs(s.a - c.a) * 20.0 - dot(abs(s.rgb - c.rgb), vec3(4.5)));
        sum += s.rgb * w; wsum += w;
      }
      outColor = vec4(max(sum / wsum, 0.0), 1.0);
    }
  `;

  // Crisp backlit ionization wisps ONLY on bright upper rims & bridge (ZERO milky laundry-suds base!)
  const WISP_VERT = /* glsl */ `
    precision highp float;
    in vec3 position; in vec3 aCol; in float aSz; in float aRot;
    uniform mat4 modelViewMatrix, projectionMatrix;
    uniform float uPx, uTime, uNightVision;
    out vec3 vCol; out float vRot; out float vFade;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float z = -mv.z;
      if (z < 0.08) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
      gl_Position = projectionMatrix * mv;
      vFade = smoothstep(0.12, 0.42, z) * smoothstep(5.0, 1.8, z);
      vec3 c = aCol;
      if (uNightVision > 0.5) { float l = dot(c, vec3(0.299, 0.587, 0.114)); c = vec3(l * 0.9, l * 0.08, l * 0.04); }
      vCol = c;
      vRot = aRot + uTime * 0.012;
      gl_PointSize = clamp(aSz * (uPx / 768.0) * (1.7 / z), 8.0, 138.0);
    }
  `;
  const WISP_FRAG = /* glsl */ `
    precision highp float;
    in vec3 vCol; in float vRot; in float vFade;
    uniform sampler2D uWisp;
    out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float cs = cos(vRot), sn = sin(vRot);
      vec2 uv = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs) + 0.5;
      float a = texture(uWisp, uv).a * vFade * 0.095;
      if (a < 0.004) discard;
      outColor = vec4(vCol * a, a);
    }
  `;

  // Real astronomical starfield: power-law magnitudes, strong pillar core extinction, JWST 6-point spikes on bright hero stars!
  const STAR_VERT = /* glsl */ `
    precision highp float; precision highp sampler3D;
    in vec3 position; in vec3 aCol; in float aSz; in float aSpike;
    uniform mat4 modelViewMatrix, projectionMatrix;
    uniform sampler3D uVol; uniform vec3 uBox, uCamPos; uniform float uPx, uNightVision;
    out vec3 vCol; out float vAlpha; out float vSpike;
    void main() {
      vec3 dir = position - uCamPos;
      float tau = 0.0;
      for (int i = 1; i <= 10; i++) {
        vec3 uvw = ((uCamPos + dir * (float(i) / 11.0)) / uBox) * 0.5 + 0.5;
        if (all(greaterThanEqual(uvw, vec3(0.0))) && all(lessThanEqual(uvw, vec3(1.0)))) {
          tau += texture(uVol, uvw).a * 1.15;
        }
      }
      // Thick dust pillar cores genuinely obscure background stars and redden surviving ones!
      vec3 ext = exp(-vec3(tau * 0.95, tau * 1.95, tau * 3.35));
      vec3 col = aCol * ext;
      if (uNightVision > 0.5) { float l = dot(col, vec3(0.299, 0.587, 0.114)); col = vec3(l * 1.0, l * 0.07, l * 0.04); }
      vCol = col;
      vAlpha = clamp((ext.r * 0.6 + ext.g * 0.4), 0.0, 1.0);
      vSpike = aSpike;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float scale = aSpike > 0.5 ? (aSz * 3.2) : aSz;
      gl_PointSize = clamp(scale * (uPx / 768.0) * (3.0 / max(1.0, -mv.z)), 1.0, aSpike > 0.5 ? 28.0 : 5.4);
    }
  `;
  const STAR_FRAG = /* glsl */ `
    precision highp float; in vec3 vCol; in float vAlpha; in float vSpike; out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0; if (r > 1.0) discard;
      float core = exp(-r * r * (vSpike > 0.5 ? 72.0 : 22.0));
      float halo = exp(-r * r * (vSpike > 0.5 ? 12.0 : 5.5)) * 0.24;
      float spikes = 0.0;
      if (vSpike > 0.5) {
        float ang = atan(p.y, p.x);
        float sp6 = pow(abs(cos(ang * 3.0)), 44.0) * exp(-r * 2.6) * 0.72;
        spikes = sp6;
      }
      float a = (core + halo + spikes) * pow(1.0 - r, 0.9) * vAlpha;
      outColor = vec4(vCol * a * (vSpike > 0.5 ? 2.15 : 1.35), a);
    }
  `;

  const DUST_VERT = /* glsl */ `
    precision highp float; precision highp sampler3D;
    in vec3 position; in float aSeed;
    uniform mat4 modelViewMatrix, projectionMatrix;
    uniform sampler3D uVol; uniform vec3 uBox, uCamPos; uniform float uSpan, uTime, uPx, uNightVision;
    out vec3 vCol; out float vAlpha;
    void main() {
      vec3 drift = vec3(sin(aSeed * 31.4 + uTime * 0.12), cos(aSeed * 21.7 + uTime * 0.10), sin(aSeed * 43.1 + uTime * 0.08)) * 0.02;
      vec3 rel = mod(position + drift - uCamPos + uSpan * 0.5, uSpan) - uSpan * 0.5;
      vec3 wp = uCamPos + rel;
      vec3 uvw = (wp / uBox) * 0.5 + 0.5;
      float inBox = (all(greaterThanEqual(uvw, vec3(0.0))) && all(lessThanEqual(uvw, vec3(1.0)))) ? 1.0 : 0.0;
      vec4 vs = inBox > 0.5 ? texture(uVol, uvw) : vec4(0.18, 0.52, 0.95, 0.04);
      float ef = smoothstep(uSpan * 0.5, uSpan * 0.22, length(rel)) * smoothstep(0.06, 0.20, length(rel));
      vAlpha = ef * (0.14 + 0.65 * smoothstep(0.02, 0.35, vs.a)) * (0.30 + 0.55 * fract(aSeed * 17.3));
      vec3 col = mix(vec3(0.24, 0.62, 1.0), mix(vec3(1.0, 0.56, 0.24), vs.rgb * 1.2, 0.45), inBox * smoothstep(0.04, 0.32, vs.a));
      if (uNightVision > 0.5) { float l = dot(col, vec3(0.299, 0.587, 0.114)); col = vec3(l * 1.0, l * 0.08, l * 0.04); }
      vCol = col;
      vec4 mv = modelViewMatrix * vec4(wp, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((0.8 + 1.6 * fract(aSeed * 7.13)) * (uPx / 768.0) / max(0.35, -mv.z * 0.8), 1.0, 3.2);
    }
  `;
  const DUST_FRAG = /* glsl */ `
    precision highp float; in vec3 vCol; in float vAlpha; out vec4 outColor;
    void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; float a = pow(1.0 - r * 2.0, 2.2) * vAlpha; outColor = vec4(vCol * a, a); }
  `;

  function createEngine(T, canvas, opts) {
    const low = !!(opts && opts.low), night = !!(opts && opts.night), reduced = !!(opts && opts.reduced);
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.4 : 2));
    renderer.autoClear = false;
    renderer.outputEncoding = T.LinearEncoding;

    const cam = new T.PerspectiveCamera(52, 1, 0.01, 60);
    const quadGeo = new T.PlaneGeometry(2, 2);
    const orthoCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const hasHalfFloat = !!(renderer.capabilities.isWebGL2 && (renderer.extensions.get("EXT_color_buffer_float") || renderer.extensions.get("EXT_color_buffer_half_float")));

    let volTex = null, volMeta = null, wispTex = null, box = new T.Vector3(0.88, 1.0, 0.88);
    let rtA = null, rtB = null, lowW = 640, lowH = 360, fullW = 1280, fullH = 720;
    let marchMat = null, upMat = null, dustPts = null, starPts = null, wispPts = null;
    const marchScene = new T.Scene(), upScene = new T.Scene(), overScene = new T.Scene();
    let frameNum = 0, lastPos = new T.Vector3(99, 99, 99), lastQuat = new T.Quaternion(), curNight = night ? 1 : 0;

    function buildRts(w, h) {
      if (rtA) rtA.dispose(); if (rtB) rtB.dispose();
      const k = low ? 0.52 : 0.72;
      lowW = Math.max(200, Math.round(w * k)); lowH = Math.max(150, Math.round(h * k));
      const p = { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, type: hasHalfFloat ? T.HalfFloatType : T.UnsignedByteType, depthBuffer: false, stencilBuffer: false };
      rtA = new T.WebGLRenderTarget(lowW, lowH, p);
      rtB = new T.WebGLRenderTarget(lowW, lowH, p);
      if (upMat) upMat.uniforms.uTexel.value.set(1 / lowW, 1 / lowH);
      frameNum = 0;
    }

    function size(w, h) {
      fullW = Math.max(1, Math.round(w)); fullH = Math.max(1, Math.round(h));
      renderer.setSize(fullW, fullH, false);
      cam.aspect = fullW / fullH; cam.fov = fullH > fullW ? 66 : 52; cam.updateProjectionMatrix();
      buildRts(fullW, fullH);
      for (const p of [dustPts, starPts, wispPts]) if (p) p.material.uniforms.uPx.value = fullH;
    }

    // Sparse crisp filament ribbons ONLY along ionized outer edges & Pillar 2-3 bridge (NO frothy base!)
    function buildWispsFromVolume(vol) {
      wispTex = makeWispTexture(T);
      const maxW = low ? 750 : 1800, rng = seededRng(26977);
      const wp = [], wc = [], ws = [], wr = [];
      const { nx, ny, nz, bx, by, bz, data } = vol;
      for (let attempt = 0; attempt < maxW * 24 && ws.length < maxW; attempt++) {
        const ix = (rng() * nx) | 0, iy = (rng() * ny) | 0, iz = (rng() * nz) | 0;
        const a = data[(iz * nx * ny + iy * nx + ix) * 4 + 3] / 255;
        if (a < 0.08 || a > 0.44) continue; // strict thin outer ionization shell!
        const px = ((ix / nx) * 2 - 1) * bx, py = ((iy / ny) * 2 - 1) * by, pz = ((iz / nz) * 2 - 1) * bz;
        if (py < -0.34) continue; // keep base dark & dusty, never laundry-suds white!
        wp.push(px + (rng() - 0.5) * 0.03, py + (rng() - 0.5) * 0.03, pz + (rng() - 0.5) * 0.03);
        const hi = Math.max(0, Math.min(1, (py + 0.25) / 0.78));
        if (rng() < 0.34 + 0.28 * hi) {
          wc.push(0.20 + 0.16 * rng(), 0.68 + 0.22 * rng(), 1.0); // crisp [O III] wisp
        } else {
          wc.push(1.0, 0.48 + 0.28 * hi, 0.14 + 0.10 * hi); // rich amber-copper wisp
        }
        ws.push(36 + rng() * 58);
        wr.push(rng() * Math.PI * 2);
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(new Float32Array(wp), 3));
      g.setAttribute("aCol", new T.BufferAttribute(new Float32Array(wc), 3));
      g.setAttribute("aSz", new T.BufferAttribute(new Float32Array(ws), 1));
      g.setAttribute("aRot", new T.BufferAttribute(new Float32Array(wr), 1));
      wispPts = new T.Points(g, new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: WISP_VERT, fragmentShader: WISP_FRAG,
        uniforms: { uWisp: { value: wispTex }, uPx: { value: fullH }, uTime: { value: 0 }, uNightVision: { value: curNight } },
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      }));
      wispPts.frustumCulled = false;
      overScene.add(wispPts);
    }

    function buildStarsAndDust() {
      const n = low ? 10000 : 28000, rng = seededRng(26999);
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), spk = new Float32Array(n);
      const pal = [[0.58,0.80,1.0],[0.90,0.95,1.0],[1.0,0.94,0.82],[1.0,0.72,0.42],[1.0,0.50,0.28]];
      for (let i = 0; i < n; i++) {
        let x, y, z, pIdx, s, b, isHero = 0;
        if (i < 26) {
          // Bright JWST hero foreground/midground stars with 6-point diffraction spikes (framing, not piercing pillar cores!)
          const ang = rng() * Math.PI * 2, rad = 0.85 + rng() * 1.45;
          x = Math.cos(ang) * rad; y = (rng() - 0.36) * 1.75 + 0.18; z = (rng() - 0.5) * 2.2 + 0.75;
          pIdx = rng() < 0.45 ? 0 : (rng() < 0.75 ? 2 : 3);
          s = 3.2 + rng() * 2.6; b = 1.15 + rng() * 0.75; isHero = 1;
        } else if (i < n * 0.16) {
          x = (rng()-0.5)*3.8 - 0.1; y = (rng()-0.38)*2.8 + 0.32; z = (rng()-0.5)*3.6 + 0.12;
          pIdx = rng() < 0.56 ? 0 : (rng() < 0.82 ? 1 : 2);
          const m = Math.pow(rng(), 3.6);
          s = 0.85 + m * 3.8; b = 0.16 + m * 1.35;
        } else {
          const th = rng() * Math.PI * 2, ph = Math.acos(2 * rng() - 1), r = 1.6 + Math.pow(rng(), 0.74) * 9.0;
          x = r*Math.sin(ph)*Math.cos(th); y = r*Math.cos(ph); z = r*Math.sin(ph)*Math.sin(th);
          const rc = rng(); pIdx = rc<0.26?0:rc<0.55?1:rc<0.80?2:rc<0.93?3:4;
          const m = Math.pow(rng(), 4.2);
          s = 0.75 + m * 4.0; b = 0.14 + m * 1.45;
        }
        pos[i*3] = x; pos[i*3+1] = y; pos[i*3+2] = z;
        const c = pal[pIdx];
        col[i*3] = c[0]*b; col[i*3+1] = c[1]*b; col[i*3+2] = c[2]*b; sz[i] = s; spk[i] = isHero;
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3));
      g.setAttribute("aCol", new T.BufferAttribute(col, 3));
      g.setAttribute("aSz", new T.BufferAttribute(sz, 1));
      g.setAttribute("aSpike", new T.BufferAttribute(spk, 1));
      starPts = new T.Points(g, new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
        uniforms: { uVol: { value: volTex }, uBox: { value: box }, uCamPos: { value: cam.position }, uPx: { value: fullH }, uNightVision: { value: curNight } },
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      }));
      starPts.frustumCulled = false; overScene.add(starPts);

      const dn = low ? 5000 : 12000, drng = seededRng(26901), span = 1.65;
      const dp = new Float32Array(dn * 3), ds = new Float32Array(dn);
      for (let i = 0; i < dn; i++) { dp[i*3] = (drng()-0.5)*span; dp[i*3+1] = (drng()-0.5)*span; dp[i*3+2] = (drng()-0.5)*span; ds[i] = drng(); }
      const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.BufferAttribute(dp, 3)); dg.setAttribute("aSeed", new T.BufferAttribute(ds, 1));
      dustPts = new T.Points(dg, new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
        uniforms: { uVol: { value: volTex }, uBox: { value: box }, uCamPos: { value: cam.position }, uSpan: { value: span }, uTime: { value: 0 }, uPx: { value: fullH }, uNightVision: { value: curNight } },
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      }));
      dustPts.frustumCulled = false; overScene.add(dustPts);
    }

    async function load(baseUrl) {
      const base = baseUrl || "./assets/nebula/m16/";
      volMeta = await (await fetch(base + "m16-meta.json")).json();
      const pick = low ? volMeta.lo : volMeta.pc;
      const vol = decodeMvl1(await (await fetch(base + pick.file)).arrayBuffer());
      box.set(vol.bx, vol.by, vol.bz);
      volTex = makeVolumeTexture(T, vol);

      marchMat = new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: FULL_VERT, fragmentShader: MARCH_FRAG,
        uniforms: {
          uVol: { value: volTex }, uPrev: { value: null }, uBox: { value: box },
          uCamPos: { value: cam.position }, uCamRot: { value: new T.Matrix3() },
          uTanHalfFov: { value: Math.tan(T.MathUtils.degToRad(26)) }, uAspect: { value: 1 },
          uTime: { value: 0 }, uSteps: { value: low ? 64 : 104 }, uFrame: { value: 0 },
          uBlend: { value: 1.0 }, uNightVision: { value: curNight }, uReduced: { value: reduced ? 1.0 : 0.0 },
        },
        depthTest: false, depthWrite: false,
      });
      marchScene.add(new T.Mesh(quadGeo, marchMat));

      upMat = new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: FULL_VERT, fragmentShader: UP_FRAG,
        uniforms: { uLow: { value: null }, uTexel: { value: new T.Vector2(1 / lowW, 1 / lowH) } },
        depthTest: false, depthWrite: false,
      });
      upScene.add(new T.Mesh(quadGeo, upMat));

      buildStarsAndDust();
      buildWispsFromVolume(vol);
      size(innerWidth, innerHeight);
      return volMeta;
    }

    const tmpMat3 = new T.Matrix3();
    function render(pos, quat, timeSec) {
      if (!marchMat || !rtA || !rtB) return;
      cam.position.copy(pos); cam.quaternion.copy(quat); cam.updateMatrixWorld(true);
      tmpMat3.setFromMatrix4(cam.matrixWorld);
      const moved = pos.distanceTo(lastPos) > 0.0015 || (1 - Math.abs(quat.dot(lastQuat))) > 0.00015;
      lastPos.copy(pos); lastQuat.copy(quat);

      const srcRt = (frameNum % 2 === 0) ? rtA : rtB, dstRt = (frameNum % 2 === 0) ? rtB : rtA;
      marchMat.uniforms.uPrev.value = srcRt.texture;
      marchMat.uniforms.uCamRot.value.copy(tmpMat3);
      marchMat.uniforms.uTanHalfFov.value = Math.tan(T.MathUtils.degToRad(cam.fov * 0.5));
      marchMat.uniforms.uAspect.value = cam.aspect;
      marchMat.uniforms.uTime.value = reduced ? 0 : timeSec;
      marchMat.uniforms.uFrame.value = frameNum;
      marchMat.uniforms.uBlend.value = (frameNum < 2 || moved) ? 1.0 : 0.28;
      marchMat.uniforms.uNightVision.value = curNight;

      renderer.setRenderTarget(dstRt); renderer.render(marchScene, orthoCam);
      renderer.setRenderTarget(null); upMat.uniforms.uLow.value = dstRt.texture; renderer.render(upScene, orthoCam);
      if (wispPts) { wispPts.material.uniforms.uTime.value = reduced ? 0 : timeSec; wispPts.material.uniforms.uNightVision.value = curNight; }
      if (dustPts) { dustPts.material.uniforms.uTime.value = reduced ? 0 : timeSec; dustPts.material.uniforms.uNightVision.value = curNight; }
      if (starPts) starPts.material.uniforms.uNightVision.value = curNight;
      renderer.render(overScene, cam);
      frameNum++;
    }

    function setNight(on) { curNight = on ? 1 : 0; frameNum = 0; }
    function resetAccum() { frameNum = 0; }

    function buildAutopilotRoute() {
      const V = (x, y, z) => new T.Vector3(x, y, z);
      return new T.CatmullRomCurve3([
        V( 0.02, 0.12,  2.08), V(-0.22, 0.18,  1.66), V(-0.36, 0.34,  1.22), V( 0.08, 0.56,  0.96),
        V( 0.72, 0.42,  0.88), V( 1.08, 0.24,  0.34), V( 0.96, 0.28, -0.78), V( 0.22, 0.36, -1.62),
        V(-0.68, 0.24, -1.32), V(-1.12, 0.22, -0.32), V(-0.92, 0.28,  0.94), V(-0.38, 0.20,  1.72),
      ], true, "centripetal");
    }

    function dispose() {
      if (rtA) rtA.dispose(); if (rtB) rtB.dispose(); if (volTex) volTex.dispose(); if (wispTex) wispTex.dispose(); quadGeo.dispose();
      if (marchMat) marchMat.dispose(); if (upMat) upMat.dispose();
      for (const p of [dustPts, starPts, wispPts]) if (p) { p.geometry.dispose(); p.material.dispose(); }
      renderer.dispose();
    }

    return {
      cam, load, size, render, setNight, resetAccum, buildAutopilotRoute, dispose,
      get meta() { return volMeta; }, get box() { return box; }, get lowSize() { return [lowW, lowH]; },
    };
  }

  global.SkyM16Vol = { decodeMvl1, createEngine };
})(typeof window !== "undefined" ? window : globalThis);
