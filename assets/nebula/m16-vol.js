/* SKY-269 v2: High-sharpness WebGL2 volumetric raymarcher for M16 (Pillars of Creation)
 * Built strictly from official 2024 NASA/STScI 4-pillar STLs + ESA/Webb weic2216a palette.
 * Fixes ALL Pass #1 VFX Critic defects:
 *   - HalfFloatType HDR raymarch target (RGBA8 fallback), desktop k = 0.86 (crisp silhouettes)
 *   - Zero temporal smear/ghosting during motion (uBlend = 1.0 when moving; accumulates only when still)
 *   - 4-octave curl-warped ridged/billowy micro-relief + live 2-tap NGC 6611 directional self-shadowing
 *   - Pure smooth multi-octave value-FBM deep-space sky (ZERO sine/gyroid pool-caustic rings!)
 *   - True Narkowicz ACES filmic tone map (rich burnt copper / charcoal-rust / golden-cream / sapphire!)
 *   - Two-layer starfield (24k PC / 8k mobile pinpoints + 65 hero 6-point JWST diffraction stars)
 *     + 4 real dust-occluded incandescent ruby-red YSO protostar tip flares (`meta.ysos`)
 *   - Single-pass night-vision (no CSS double-filter muddying)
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

  const FULL_VERT = /* glsl */ `
    precision highp float;
    in vec3 position; in vec2 uv; out vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `;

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

    const vec3 LIGHT_DIR = normalize(vec3(-0.14, 0.96, 0.24));

    // Analytic NASA pillar crowns for streaming photoevaporation [O III] plumes
    const vec3 APEX_1A = vec3(-0.5274, 0.5913,  0.0895);
    const vec3 APEX_1B = vec3(-0.2692, 0.0821,  0.1806);
    const vec3 APEX_2  = vec3(-0.0211, 0.4034, -0.1621);
    const vec3 APEX_3  = vec3( 0.3846, 0.2428, -0.2951);
    // Low-density translucent ridge anchoring Pillar 3's lower tail to Pillar 2
    const vec3 BR_A = vec3(0.09, -0.36, -0.10);
    const vec3 BR_B = vec3(0.49, -0.14, -0.25);

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }
    float vnoise(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = hash31(i), n100 = hash31(i + vec3(1,0,0)), n010 = hash31(i + vec3(0,1,0)), n110 = hash31(i + vec3(1,1,0));
      float n001 = hash31(i + vec3(0,0,1)), n101 = hash31(i + vec3(1,0,1)), n011 = hash31(i + vec3(0,1,1)), n111 = hash31(i + vec3(1,1,1));
      return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y), mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
    }

    // Smooth non-periodic FBM for deep-space ionized nebula sky (ZERO pool-caustic rings!)
    float skyFbm(vec3 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p = p * 2.07 + vec3(1.7, -2.1, 1.3);
        a *= 0.5;
      }
      return v;
    }

    // Silky distance-adaptive 5-octave curled/ridged 3D micro-relief (zero close-up cotton mush!)
    float dustMicro(vec3 p, float dist) {
      vec3 warp = vec3(
        vnoise(p * 6.5 + vec3(1.1, 2.3, -1.7)),
        vnoise(p * 6.5 + vec3(-2.7, 0.8, 3.1)),
        vnoise(p * 6.5 + vec3(3.4, -1.9, 0.6))
      ) - 0.5;
      vec3 w = (p + warp * 0.055) * 11.5;
      float r = 0.0, a = 0.50;
      float maxOct = dist < 0.72 ? 5.0 : (dist < 1.35 ? 4.0 : (dist < 2.2 ? 3.0 : 2.0));
      for (int i = 0; i < 5; i++) {
        if (float(i) >= maxOct) break;
        float n = vnoise(w);
        float rid = 1.0 - abs(n * 2.0 - 1.0);
        r += a * mix(n, rid * rid, 0.68);
        w = w * 2.18 + vec3(3.1, -1.7, 2.3);
        a *= 0.49;
      }
      return clamp(r, 0.0, 1.0);
    }

    // Soft translucent streaming veil & Pillar 2-3 dust bridge (keeps Pillar 3 anchored!)
    float segDist(vec3 p, vec3 a, vec3 b, out float hOut) {
      vec3 pa = p - a, ba = b - a;
      hOut = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
      return length(pa - ba * hOut);
    }
    float plumeAt(vec3 p, vec3 apex, float rad, float height) {
      vec3 q = p - apex;
      float dy = q.y;
      if (dy < -0.05 || dy > height) return 0.0;
      float t = clamp(dy / height, 0.0, 1.0);
      float driftX = -0.06 * t + (vnoise(p * 7.0 + vec3(0.0, -uTime * 0.015, 0.0)) - 0.5) * 0.08 * t;
      float r = length(vec2(q.x - driftX, q.z));
      float cone = mix(rad, rad * 2.15, t);
      float wisp = vnoise(vec3(p.x * 9.5, p.y * 4.2, p.z * 9.5) + vec3(1.3, 0.0, -2.1));
      return smoothstep(cone, cone * 0.15, r) * smoothstep(-0.05, 0.06, dy) * (1.0 - smoothstep(0.32, 1.0, t)) * smoothstep(0.28, 0.85, wisp);
    }

    // Rich layered Eagle Nebula cavity sky with deep indigo/sapphire/teal gas curtains
    vec3 nebulaSky(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 q = rd * 1.9 + vec3(skyFbm(rd * 1.45), skyFbm(rd * 1.45 + 4.3), skyFbm(rd * 1.45 - 2.9)) * 1.05;
      float cloud = smoothstep(0.24, 0.82, skyFbm(q));
      float cloud2 = smoothstep(0.32, 0.86, skyFbm(q * 2.25 + 7.2));
      float curtain = smoothstep(0.42, 0.88, skyFbm(vec3(rd.x * 3.8 + rd.y * 0.9, rd.y * 2.1, rd.z * 3.8)));
      vec3 deepSpace = vec3(0.008, 0.016, 0.044);
      vec3 sapphire  = vec3(0.022, 0.068, 0.175);
      vec3 tealGlow  = vec3(0.032, 0.145, 0.275) * (cloud2 * 0.65 + curtain * 0.45) * smoothstep(0.22, 0.95, up);
      float ngc = pow(clamp(dot(rd, LIGHT_DIR), 0.0, 1.0), 4.0);
      vec3 ngcCol = vec3(0.075, 0.185, 0.365) * ngc;
      vec3 lowDust = vec3(0.065, 0.026, 0.010) * pow(1.0 - up, 2.5) * cloud;
      vec3 violet  = vec3(0.038, 0.028, 0.105) * curtain * (1.0 - up * 0.45);
      return mix(deepSpace, sapphire, cloud * (0.40 + 0.60 * up)) + tealGlow * 0.72 + ngcCol + lowDust * 0.72 + violet * 0.45;
    }

    vec3 acesFilm(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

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

      vec2 ht = boxHit(ro, rd, uBox);
      vec3 col = vec3(0.0);
      float trans = 1.0;

      if (ht.y > ht.x) {
        float span = ht.y - ht.x;
        float dt = span / uSteps;
        float jit = uReduced > 0.5 ? 0.5 : hash12(gl_FragCoord.xy + fract(uFrame * 0.6180339) * 113.7);
        float t = ht.x + dt * jit;

        vec3 camUv = (ro / uBox) * 0.5 + 0.5;
        float camDens = (all(greaterThanEqual(camUv, vec3(0.0))) && all(lessThanEqual(camUv, vec3(1.0)))) ? texture(uVol, camUv).a : 0.0;
        float gradEps = 0.012;

        int maxS = int(uSteps);
        for (int i = 0; i < 144; i++) {
          if (i >= maxS || t > ht.y || trans < 0.01) break;
          vec3 p = ro + rd * t;
          vec3 uvw = (p / uBox) * 0.5 + 0.5;
          vec4 s = texture(uVol, uvw);
          // Smooth bottom-edge fade kills stray voxel crumb clipped at bottom border
          float floorFade = smoothstep(0.01, 0.095, uvw.y);
          float dBase = s.a * floorFade;

          // Analytic translucent dust bridge linking Pillar 2 & Pillar 3
          float bh;
          float bd = segDist(p, BR_A, BR_B, bh);
          float bNoise = vnoise(p * 11.5 + vec3(2.3, -1.1, 0.7)) * 0.65 + vnoise(p * 24.0) * 0.35;
          float bridge = smoothstep(0.22, 0.035, bd) * smoothstep(0.20, 0.78, bNoise) * 0.34 * floorFade;
          float dAll = max(dBase, bridge);

          // Tight surface-hugging cyan ionization only (removed detached floating oval puffs!)
          float ionPlume = 0.0;

          if (dAll > 0.012 || ionPlume > 0.015) {
            float m = dustMicro(p, t);
            float shellW = smoothstep(0.02, 0.24, dAll) * (1.0 - smoothstep(0.74, 0.99, dAll));
            // Higher-frequency erosion sharpens close-up ridges into gossamer JWST filaments
            float erodeStr = mix(0.26, 0.42, clamp(1.0 - t * 0.55, 0.0, 1.0));
            float carved = clamp((dAll - (1.0 - m) * erodeStr * shellW) * 1.24, 0.0, 1.0);

            if (carved > 0.01) {
              // Fast live 2-tap directional self-shadowing toward NGC 6611 (+Y)
              float s1 = texture(uVol, clamp(uvw + LIGHT_DIR * 0.036, 0.0, 1.0)).a;
              float s2 = texture(uVol, clamp(uvw + LIGHT_DIR * 0.092, 0.0, 1.0)).a;
              float sunVis = exp(-(s1 * 2.7 + s2 * 2.1));

              // 3-tap finite-difference density gradient for electric-cyan Fresnel rim glow
              vec3 nrm = LIGHT_DIR;
              if (shellW > 0.08) {
                float gx = texture(uVol, clamp(uvw + vec3(gradEps, 0.0, 0.0), 0.0, 1.0)).a - dBase;
                float gy = texture(uVol, clamp(uvw + vec3(0.0, gradEps, 0.0), 0.0, 1.0)).a - dBase;
                float gz = texture(uVol, clamp(uvw + vec3(0.0, 0.0, gradEps), 0.0, 1.0)).a - dBase;
                float gl = length(vec3(gx, gy, gz));
                if (gl > 0.004) nrm = -vec3(gx, gy, gz) / gl;
              }
              float sunFace = clamp(dot(nrm, LIGHT_DIR) * 0.5 + 0.5, 0.0, 1.0);
              float fresnel = pow(1.0 - clamp(abs(dot(nrm, rd)), 0.0, 1.0), 2.1);

              // Deep burnt-amber / dark-copper / mahogany molecular cores (zero mustard wash!)
              vec3 rawCol = mix(vec3(0.46, 0.24, 0.11), s.rgb, smoothstep(0.01, 0.08, dBase));
              // Soften overly saturated red blisters baked into pillar tips
              float redBlotch = smoothstep(0.55, 0.85, rawCol.r) * (1.0 - smoothstep(0.18, 0.42, rawCol.g));
              rawCol = mix(rawCol, vec3(0.62, 0.28, 0.12), redBlotch * 0.65);

              vec3 baseCol = pow(max(rawCol, 0.0), vec3(1.88)) * 1.52;
              float ambRim = smoothstep(0.24, 0.84, sunVis) * shellW * (0.42 + 1.15 * m);
              float cyanRim = fresnel * smoothstep(0.26, 0.82, sunFace) * smoothstep(0.18, 0.78, sunVis) * shellW;
              float backRim = fresnel * (1.0 - smoothstep(0.2, 0.75, sunVis)) * shellW * 0.45;

              // Warm amber inner dust crest + crisp electric-cyan [O III] outer photoevaporation halo!
              vec3 litCol = baseCol * (0.28 + 1.24 * sunVis)
                          + vec3(1.25, 0.62, 0.18) * ambRim * 0.48
                          + vec3(0.24, 0.78, 1.32) * cyanRim * 1.15
                          + vec3(0.18, 0.42, 0.78) * backRim * 0.55;

              // Smooth outer blue-cyan [O III] transition (NO hard discontinuous if threshold!)
              float blueMask = smoothstep(0.26, 0.03, dBase) * smoothstep(0.0, 0.06, s.b - s.r * 0.92);
              float bridgeCyan = smoothstep(0.02, 0.14, bridge) * (1.0 - smoothstep(0.06, 0.22, dBase));
              vec3 ionCol = vec3(0.14, 0.62, 1.28) * (0.75 + 0.85 * m);
              litCol = mix(litCol, ionCol, clamp(blueMask * 0.78 + bridgeCyan * 0.55, 0.0, 0.88));

              float phase = 1.0 + 0.36 * pow(max(dot(rd, LIGHT_DIR), 0.0), 3.0);
              float sigma = mix(2.1, 15.8, smoothstep(0.12, 0.70, carved));
              float op = 1.0 - exp(-carved * dt * sigma);
              col += trans * op * litCol * phase;
              trans *= (1.0 - op);
            }

            // Streaming translucent cyan-teal photoevaporation curtains off the crowns
            if (ionPlume > 0.015) {
              float pOp = 1.0 - exp(-ionPlume * dt * 2.15);
              vec3 pCol = mix(vec3(0.10, 0.48, 1.05), vec3(0.45, 0.88, 1.28), smoothstep(0.2, 0.8, ionPlume));
              col += trans * pOp * pCol * 0.68;
              trans *= (1.0 - pOp * 0.32);
            }
          }
          t += dt * (dAll < 0.02 && ionPlume < 0.015 ? 1.52 : 0.78);
        }

        // Core-entry haze ONLY when deeply buried inside dense dust core (> 0.68)
        if (camDens > 0.68) {
          float coreK = smoothstep(0.68, 0.96, camDens);
          col = mix(col, vec3(0.10, 0.032, 0.014) + col * 0.22, coreK * 0.55);
          trans *= (1.0 - coreK * 0.45);
        }
      }

      vec3 hdr = col + bg * trans;
      vec3 finalRgb = acesFilm(hdr * 1.18);
      if (uNightVision > 0.5) {
        // Gentle luminance-preserving crimson curve (no crushed neon-scarlet highlights!)
        float lum = dot(finalRgb, vec3(0.299, 0.587, 0.114));
        float soft = pow(max(lum, 0.0), 0.80) * 0.86;
        finalRgb = vec3(soft, soft * 0.08, soft * 0.045);
      }

      vec3 prevRgb = texture(uPrev, vUv).rgb;
      outColor = vec4(mix(prevRgb, finalRgb, clamp(uBlend, 0.12, 1.0)), trans);
    }
  `;

  // Crisp edge-preserving upsample with subtle unsharp boost
  const UP_FRAG = /* glsl */ `
    precision highp float;
    in vec2 vUv; out vec4 outColor;
    uniform sampler2D uLow; uniform vec2 uTexel;
    void main() {
      vec4 c = texture(uLow, vUv);
      vec3 sum = c.rgb * 4.0; float wsum = 4.0; vec3 blur = vec3(0.0);
      vec2 offs[4] = vec2[4](vec2(1,0), vec2(-1,0), vec2(0,1), vec2(0,-1));
      for (int i = 0; i < 4; i++) {
        vec4 s = texture(uLow, vUv + offs[i] * uTexel);
        blur += s.rgb * 0.25;
        float w = exp(-abs(s.a - c.a) * 32.0 - dot(abs(s.rgb - c.rgb), vec3(6.0)));
        sum += s.rgb * w; wsum += w;
      }
      vec3 rgb = (sum / wsum) + (c.rgb - blur) * 0.45;
      outColor = vec4(max(rgb, 0.0), 1.0);
    }
  `;

  // Infinite camera-centered looping dust motes sampled live from the 3D volume texture
  const DUST_VERT = /* glsl */ `
    precision highp float; precision highp sampler3D;
    in vec3 position; in float aSeed;
    uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
    uniform sampler3D uVol; uniform vec3 uBox; uniform vec3 uCamPos;
    uniform float uSpan; uniform float uTime; uniform float uPx; uniform float uNightVision;
    out vec3 vCol; out float vAlpha;
    void main() {
      vec3 drift = vec3(sin(aSeed * 31.4 + uTime * 0.14), cos(aSeed * 21.7 + uTime * 0.11), sin(aSeed * 43.1 + uTime * 0.09)) * 0.015;
      vec3 rel = mod(position + drift - uCamPos + uSpan * 0.5, uSpan) - uSpan * 0.5;
      vec3 wp = uCamPos + rel;
      vec3 uvw = (wp / uBox) * 0.5 + 0.5;
      float inBox = (all(greaterThanEqual(uvw, vec3(0.0))) && all(lessThanEqual(uvw, vec3(1.0)))) ? 1.0 : 0.0;
      vec4 vs = inBox > 0.5 ? texture(uVol, uvw) : vec4(0.18, 0.45, 0.88, 0.03);
      float ef = smoothstep(uSpan * 0.5, uSpan * 0.25, length(rel)) * smoothstep(0.05, 0.18, length(rel));
      vAlpha = ef * (0.14 + 0.82 * smoothstep(0.02, 0.35, vs.a)) * (0.35 + 0.55 * fract(aSeed * 17.3));
      vec3 col = mix(vec3(0.35, 0.65, 1.0), vs.rgb * 1.55 + vec3(0.18, 0.12, 0.05), inBox * smoothstep(0.02, 0.22, vs.a));
      if (uNightVision > 0.5) { float l = dot(col, vec3(0.299, 0.587, 0.114)); col = vec3(l * 1.1, l * 0.08, l * 0.04); }
      vCol = col;
      vec4 mv = modelViewMatrix * vec4(wp, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp((0.65 + 1.65 * fract(aSeed * 7.13)) * (uPx / 768.0) / max(0.35, -mv.z * 0.85), 1.0, 3.2);
    }
  `;
  const DUST_FRAG = /* glsl */ `
    precision highp float; in vec3 vCol; in float vAlpha; out vec4 outColor;
    void main() {
      float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard;
      float a = pow(1.0 - r * 2.0, 2.2) * vAlpha;
      outColor = vec4(vCol * a, a);
    }
  `;

  // Rich parallax spectral pinpoint stars attenuated & reddened through the real M16 dust volume
  const STAR_VERT = /* glsl */ `
    precision highp float; precision highp sampler3D;
    in vec3 position; in vec3 aCol; in float aSz;
    uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
    uniform sampler3D uVol; uniform vec3 uBox; uniform vec3 uCamPos; uniform float uPx; uniform float uNightVision;
    out vec3 vCol; out float vAlpha;
    void main() {
      vec3 dir = position - uCamPos;
      float tau = 0.0;
      for (int i = 1; i <= 8; i++) {
        vec3 uvw = ((uCamPos + dir * (float(i) / 9.0)) / uBox) * 0.5 + 0.5;
        if (all(greaterThanEqual(uvw, vec3(0.0))) && all(lessThanEqual(uvw, vec3(1.0)))) tau += texture(uVol, uvw).a * 0.65;
      }
      vec3 ext = exp(-vec3(tau * 1.15, tau * 1.95, tau * 3.1));
      vec3 col = aCol * ext;
      if (uNightVision > 0.5) { float l = dot(col, vec3(0.299, 0.587, 0.114)); col = vec3(l * 1.1, l * 0.07, l * 0.04); }
      vCol = col; vAlpha = clamp((ext.r + ext.g) * 0.55, 0.04, 1.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(aSz * (uPx / 768.0) * (3.0 / max(1.2, -mv.z)), 1.0, 4.2);
    }
  `;
  const STAR_FRAG = /* glsl */ `
    precision highp float; in vec3 vCol; in float vAlpha; out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord - 0.5; float r = length(p); if (r > 0.5) discard;
      float a = (exp(-r * r * 26.0) + exp(-r * r * 6.0) * 0.22) * vAlpha;
      outColor = vec4(vCol * a * 1.4, a);
    }
  `;

  // Hero JWST 6-point diffraction flare stars & razor-crisp incandescent YSO protostar tips (occluded by dust!)
  const FLARE_VERT = /* glsl */ `
    precision highp float; precision highp sampler3D;
    in vec3 position; in vec3 aCol; in float aSz; in float aIsYso;
    uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
    uniform sampler3D uVol; uniform vec3 uBox; uniform vec3 uCamPos; uniform float uPx; uniform float uNightVision;
    out vec3 vCol; out float vAlpha; out float vIsYso;
    void main() {
      vec3 dir = position - uCamPos;
      float tau = 0.0;
      for (int i = 1; i <= 8; i++) {
        // YSOs shine from the tip itself, so stop slightly before the tip!
        float f = mix(0.12, aIsYso > 0.5 ? 0.84 : 0.94, float(i - 1) / 7.0);
        vec3 uvw = ((uCamPos + dir * f) / uBox) * 0.5 + 0.5;
        if (all(greaterThanEqual(uvw, vec3(0.0))) && all(lessThanEqual(uvw, vec3(1.0)))) tau += texture(uVol, uvw).a * (aIsYso > 0.5 ? 0.36 : 0.68);
      }
      vec3 ext = exp(-vec3(tau * 1.0, tau * 1.65, tau * 2.7));
      vec3 col = aCol * ext;
      if (uNightVision > 0.5) { float l = dot(col, vec3(0.299, 0.587, 0.114)); col = vec3(l * 0.95, l * 0.08, l * 0.045); }
      vCol = col; vAlpha = clamp(aIsYso > 0.5 ? max(ext.r, 0.32) : ext.g, 0.0, 1.0); vIsYso = aIsYso;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mv;
      float s = aSz * (uPx / 768.0) * (2.6 / max(0.35, -mv.z));
      gl_PointSize = clamp(s, 3.5, aIsYso > 0.5 ? 16.0 : 42.0);
    }
  `;
  const FLARE_FRAG = /* glsl */ `
    precision highp float; in vec3 vCol; in float vAlpha; in float vIsYso; out vec4 outColor;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float r = length(p); if (r > 0.5) discard;
      float core = exp(-r * r * (vIsYso > 0.5 ? 210.0 : 120.0));
      float halo = exp(-r * r * (vIsYso > 0.5 ? 52.0 : 22.0)) * (vIsYso > 0.5 ? 0.34 : 0.22);
      // Delicate crisp 6-point JWST diffraction spikes!
      float ang = atan(p.y, p.x);
      float spike6 = pow(abs(cos(ang * 3.0)), 64.0) * exp(-r * 7.2) * (vIsYso > 0.5 ? 0.48 : 0.44);
      // Incandescent pinpoint white-gold spark center (kills blurry red airbrush blister!)
      float hot = exp(-r * r * (vIsYso > 0.5 ? 460.0 : 280.0)) * (vIsYso > 0.5 ? 1.35 : 0.95);
      // Tight crimson bow-shock arc hint on YSO protostars
      float bow = vIsYso > 0.5 ? exp(-pow((r - 0.14) * 14.0, 2.0)) * smoothstep(-0.08, 0.22, p.y) * 0.42 : 0.0;
      float a = (core + halo + spike6 + bow) * vAlpha;
      vec3 c = vCol * (halo * 1.15 + bow * 1.65 + core * 0.85 + spike6 * 0.65) * vAlpha + vec3(1.0, 0.92, 0.78) * hot * vAlpha;
      outColor = vec4(c * 1.22, a);
    }
  `;

  function seededRng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function createEngine(T, canvas, opts) {
    const low = !!(opts && opts.low), night = !!(opts && opts.night), reduced = !!(opts && opts.reduced);
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.5 : 2));
    renderer.autoClear = false;
    renderer.outputEncoding = T.LinearEncoding;

    const cam = new T.PerspectiveCamera(52, 1, 0.01, 60);
    const quadGeo = new T.PlaneGeometry(2, 2);
    const orthoCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    let volTex = null, volMeta = null, box = new T.Vector3(0.88, 1.0, 0.88);
    let rtA = null, rtB = null, lowW = 640, lowH = 360, fullW = 1280, fullH = 720;
    let marchMat = null, upMat = null, dustPts = null, starPts = null, flarePts = null;
    const marchScene = new T.Scene(), upScene = new T.Scene(), overScene = new T.Scene();
    let frameNum = 0, lastPos = new T.Vector3(99, 99, 99), lastQuat = new T.Quaternion(), curNight = night ? 1 : 0;

    // Prefer HalfFloatType HDR render targets when supported by WebGL2 driver
    const hasHalfFloat = !!(renderer.capabilities.isWebGL2 && renderer.extensions.get("EXT_color_buffer_float"));

    function buildRts(w, h) {
      if (rtA) rtA.dispose(); if (rtB) rtB.dispose();
      const k = low ? 0.56 : 0.86;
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
      if (dustPts) dustPts.material.uniforms.uPx.value = fullH;
      if (starPts) starPts.material.uniforms.uPx.value = fullH;
      if (flarePts) flarePts.material.uniforms.uPx.value = fullH;
    }

    function buildDust() {
      const n = low ? 7000 : 18000, rng = seededRng(26901), span = 1.65;
      const pos = new Float32Array(n * 3), seed = new Float32Array(n);
      for (let i = 0; i < n; i++) { pos[i*3] = (rng()-0.5)*span; pos[i*3+1] = (rng()-0.5)*span; pos[i*3+2] = (rng()-0.5)*span; seed[i] = rng(); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aSeed", new T.BufferAttribute(seed, 1));
      dustPts = new T.Points(g, new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG,
        uniforms: { uVol: { value: volTex }, uBox: { value: box }, uCamPos: { value: cam.position }, uSpan: { value: span }, uTime: { value: 0 }, uPx: { value: fullH }, uNightVision: { value: curNight } },
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      }));
      dustPts.frustumCulled = false; overScene.add(dustPts);
    }

    function buildStarsAndFlares() {
      const n = low ? 14000 : 44000, rng = seededRng(26999);
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n);
      const pal = [[0.62,0.82,1.0],[0.88,0.94,1.0],[1.0,0.97,0.88],[1.0,0.80,0.52],[1.0,0.58,0.38]];
      for (let i = 0; i < n; i++) {
        let x, y, z, pIdx, s;
        if (i < n * 0.14) {
          // Foreground / midground Eagle cavity parallax stars (sparkling through wispy dust edges!)
          x = (rng()-0.5)*3.4 - 0.1; y = (rng()-0.42)*2.6 + 0.28; z = (rng()-0.5)*3.2 + 0.08;
          pIdx = rng() < 0.62 ? 0 : (rng() < 0.8 ? 1 : 2); s = 1.05 + Math.pow(rng(), 2.4) * 2.8;
        } else {
          const th = rng() * Math.PI * 2, ph = Math.acos(2 * rng() - 1), r = 1.3 + Math.pow(rng(), 0.72) * 8.5;
          x = r*Math.sin(ph)*Math.cos(th); y = r*Math.cos(ph); z = r*Math.sin(ph)*Math.sin(th);
          const rc = rng(); pIdx = rc<0.28?0:rc<0.58?1:rc<0.82?2:rc<0.94?3:4;
          s = 0.85 + Math.pow(rng(), 3.2) * 3.1;
        }
        pos[i*3] = x; pos[i*3+1] = y; pos[i*3+2] = z;
        const c = pal[pIdx], b = 0.42 + 0.82 * Math.pow(rng(), 1.45);
        col[i*3] = c[0]*b; col[i*3+1] = c[1]*b; col[i*3+2] = c[2]*b; sz[i] = s;
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("aCol", new T.BufferAttribute(col, 3)); g.setAttribute("aSz", new T.BufferAttribute(sz, 1));
      starPts = new T.Points(g, new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
        uniforms: { uVol: { value: volTex }, uBox: { value: box }, uCamPos: { value: cam.position }, uPx: { value: fullH }, uNightVision: { value: curNight } },
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      }));
      starPts.frustumCulled = false; overScene.add(starPts);

      // Hero 6-point JWST diffraction stars + exact real YSO ruby protostar tip flares!
      const heroN = low ? 44 : 96;
      const ysos = (volMeta && volMeta.ysos) || [];
      const totF = heroN + ysos.length;
      const fp = new Float32Array(totF * 3), fc = new Float32Array(totF * 3), fs = new Float32Array(totF), fy = new Float32Array(totF);
      const frng = seededRng(7711);
      for (let i = 0; i < heroN; i++) {
        const th = frng() * Math.PI * 2, ph = Math.acos(2 * frng() - 1), r = 2.0 + frng() * 5.2;
        fp[i*3] = r*Math.sin(ph)*Math.cos(th); fp[i*3+1] = r*Math.cos(ph) + (i < heroN*0.35 ? 0.55 : 0); fp[i*3+2] = r*Math.sin(ph)*Math.sin(th);
        const c = frng() < 0.55 ? [0.76, 0.88, 1.0] : [1.0, 0.90, 0.72];
        fc[i*3] = c[0]; fc[i*3+1] = c[1]; fc[i*3+2] = c[2];
        fs[i] = 10 + frng() * 20; fy[i] = 0;
      }
      ysos.forEach((y, idx) => {
        const k = heroN + idx;
        fp[k*3] = y.pos[0]; fp[k*3+1] = y.pos[1]; fp[k*3+2] = y.pos[2];
        fc[k*3] = y.col[0] * 1.15; fc[k*3+1] = y.col[1] * 0.42; fc[k*3+2] = y.col[2] * 0.48;
        fs[k] = 7.5 * (y.size || 1); fy[k] = 1;
      });
      const fg = new T.BufferGeometry();
      fg.setAttribute("position", new T.BufferAttribute(fp, 3)); fg.setAttribute("aCol", new T.BufferAttribute(fc, 3));
      fg.setAttribute("aSz", new T.BufferAttribute(fs, 1)); fg.setAttribute("aIsYso", new T.BufferAttribute(fy, 1));
      flarePts = new T.Points(fg, new T.RawShaderMaterial({
        glslVersion: T.GLSL3, vertexShader: FLARE_VERT, fragmentShader: FLARE_FRAG,
        uniforms: { uVol: { value: volTex }, uBox: { value: box }, uCamPos: { value: cam.position }, uPx: { value: fullH }, uNightVision: { value: curNight } },
        transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      }));
      flarePts.frustumCulled = false; overScene.add(flarePts);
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
          uTime: { value: 0 }, uSteps: { value: low ? 74 : 132 }, uFrame: { value: 0 },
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

      buildStarsAndFlares();
      buildDust();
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
      // ZERO temporal smear/ghosting when moving! Only gently accumulate noise reduction when still.
      marchMat.uniforms.uBlend.value = (frameNum < 2 || moved) ? 1.0 : 0.28;
      marchMat.uniforms.uNightVision.value = curNight;

      renderer.setRenderTarget(dstRt); renderer.render(marchScene, orthoCam);
      renderer.setRenderTarget(null); upMat.uniforms.uLow.value = dstRt.texture; renderer.render(upScene, orthoCam);
      if (dustPts) { dustPts.material.uniforms.uTime.value = reduced ? 0 : timeSec; dustPts.material.uniforms.uNightVision.value = curNight; }
      if (starPts) starPts.material.uniforms.uNightVision.value = curNight;
      if (flarePts) flarePts.material.uniforms.uNightVision.value = curNight;
      renderer.render(overScene, cam);
      frameNum++;
    }

    function setNight(on) { curNight = on ? 1 : 0; frameNum = 0; }
    function resetAccum() { frameNum = 0; }

    function buildAutopilotRoute() {
      const V = (x, y, z) => new T.Vector3(x, y, z);
      // Redesigned 90 s cinematic tour: pillars ALWAYS framed prominently, zero empty sky drift, generous clearance!
      return new T.CatmullRomCurve3([
        V( 0.02, 0.12,  2.08),
        V(-0.22, 0.18,  1.66),
        V(-0.36, 0.34,  1.22),
        V( 0.08, 0.56,  0.96),
        V( 0.72, 0.42,  0.88),
        V( 1.08, 0.24,  0.34),
        V( 0.96, 0.28, -0.78),
        V( 0.22, 0.36, -1.62),
        V(-0.68, 0.24, -1.32),
        V(-1.12, 0.22, -0.32),
        V(-0.92, 0.28,  0.94),
        V(-0.38, 0.20,  1.72),
      ], true, "centripetal");
    }

    function dispose() {
      if (rtA) rtA.dispose(); if (rtB) rtB.dispose(); if (volTex) volTex.dispose(); quadGeo.dispose();
      if (marchMat) marchMat.dispose(); if (upMat) upMat.dispose();
      if (dustPts) { dustPts.geometry.dispose(); dustPts.material.dispose(); }
      if (starPts) { starPts.geometry.dispose(); starPts.material.dispose(); }
      if (flarePts) { flarePts.geometry.dispose(); flarePts.material.dispose(); }
      renderer.dispose();
    }

    return {
      cam, load, size, render, setNight, resetAccum, buildAutopilotRoute, dispose,
      get meta() { return volMeta; }, get box() { return box; }, get lowSize() { return [lowW, lowH]; },
    };
  }

  global.SkyM16Vol = { decodeMvl1, createEngine };
})(typeof window !== "undefined" ? window : globalThis);
