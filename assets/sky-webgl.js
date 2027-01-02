/* ==========================================================================
   SKYWARD WebGL + GLSL Rendering Engine (Three.js r149 MIT)
   - NASA SVS 4851 4K Milky Way skybox (Public Domain)
   - GPU Airy-Disk + Exponential Bloom Starfield (~5,000+ stars in 1 draw call)
   - Rayleigh/Mie Atmospheric Twilight + Horizon Shader
   - 3D Textured Planets, Radial Saturn Rings, Animated Stellar Plasma & Exoplanets
   - Volumetric 3D Spiral Galaxies & Nebulae in Space Cockpit (Mode 3)
   ========================================================================== */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const GLOBE_CAM_DIST = 3.2;

  const engine = {
    ready: false,
    contextLost: false,
    canvas: null,
    snapshotCanvas: null,
    cachedStarArgs: null,
    cachedSkyStars: null,
    skyStarMode: "legacy",
    _skyMags: null,
    _skyLimit: 0,
    _skyDrawn: 0,
    lastParams: null,
    renderer: null,
    cw: 1,
    ch: 1,
    dpr: 1,
    texturesLoaded: 0,
    totalTextures: 0,
    textures: {},
    lastMode: "globe3d",
    starCount: 0,
    heroKey: "",

    // Scenes & Cameras
    globe: {},
    dome: {},
    cockpit: {},
    orbit: {},
  };

  function hashStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || "SKYWARD");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededRand(seed) {
    let x = (seed >>> 0) || 1234567;
    return function () {
      x = (Math.imul(1664525, x) + 1013904223) >>> 0;
      return x / 4294967296;
    };
  }

  function bvToRgbArray(bv) {
    const t = typeof bv === "number" ? bv : 0.4;
    if (t < -0.05) return [0.64, 0.79, 1.0];
    if (t < 0.15) return [0.78, 0.87, 1.0];
    if (t < 0.45) return [0.94, 0.96, 1.0];
    if (t < 0.80) return [1.0, 0.95, 0.84];
    if (t < 1.25) return [1.0, 0.83, 0.58];
    return [1.0, 0.67, 0.44];
  }

  function raDecToLocalVec(raDeg, decDeg) {
    const r = (raDeg || 0) * DEG;
    const d = (decDeg || 0) * DEG;
    const cd = Math.cos(d);
    return [cd * Math.cos(r), Math.sin(d), cd * Math.sin(r)];
  }

  /* SKY-026: sky-group children are J2000; precLocal (row-major 3x3 in local axes) carries them to
     the mean equator of date before the of-date horizon matrix. */
  let _precM4 = null;
  function applyPrecession(group, L) {
    if (!L || L.length !== 9 || !global.THREE) return;
    const m = _precM4 || (_precM4 = new global.THREE.Matrix4());
    m.set(L[0], L[1], L[2], 0, L[3], L[4], L[5], 0, L[6], L[7], L[8], 0, 0, 0, 0, 1);
    group.matrix.multiply(m);
  }

  function altAzToHorizVec(azDeg, altDeg, northSign) {
    const a = (azDeg || 0) * DEG;
    const h = (altDeg || 0) * DEG;
    const ch = Math.cos(h);
    return [
      ch * Math.sin(a),
      Math.sin(h),
      northSign * ch * Math.cos(a),
    ];
  }

  /* =================================================================
     GLSL SHADERS
     ================================================================= */

  // Precess an equatorial unit vector v=(Xeq, Zeq, Yeq) by axial precession
  const GLSL_PRECESS = `
    vec3 precessEq(vec3 localEq, float yrOff) {
      if (abs(yrOff) < 1.0) return localEq;
      float x = localEq.x;
      float y = localEq.z;
      float z = localEq.y;
      const float eps = 0.4090928;
      float ce = cos(eps), se = sin(eps);
      float yE = y * ce + z * se;
      float zE = -y * se + z * ce;
      float dLon = (6.28318530718 / 25772.0) * yrOff;
      float cl = cos(dLon), sl = sin(dLon);
      float x2 = x * cl - yE * sl;
      float y2 = x * sl + yE * cl;
      float yOut = y2 * ce - zE * se;
      float zOut = y2 * se + zE * ce;
      return normalize(vec3(x2, zOut, yOut));
    }
  `;

  // 1. Equirectangular NASA Milky Way + Multi-Wavelength (ICRS<->Galactic) + Relativistic + Atmospheric Sky Shader
  const SKY_VERT = `
    varying vec3 vLocalDir;
    varying vec3 vWorldDir;
    void main() {
      vLocalDir = normalize(position);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(mat3(modelMatrix) * normalize(position));
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const SKY_FRAG = `
    uniform sampler2D uMilkyWayMap;
    uniform sampler2D uSpecTex;
    uniform float uHasMap;
    uniform float uHasSpecTex;
    uniform float uAlpha;
    uniform float uExposure;
    uniform float uModeGlobe;
    uniform float uXray;
    uniform float uAtmo;
    uniform float uYearOffset;
    uniform vec3 uSunDir;
    uniform vec3 uCosmicTint;
    uniform float uGamma;
    uniform vec3 uFloor;
    uniform float uSpecOn;
    uniform float uSpecEnergy;
    uniform float uNightVision;
    uniform float uRelBeta;
    uniform float uRelGamma;
    uniform float uRelVisibleOnly;
    uniform vec3 uRelNoseWorld;
    uniform mat3 uSkyInvMat;
    varying vec3 vLocalDir;
    varying vec3 vWorldDir;

    float sHash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float sVnoise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(sHash21(i), sHash21(i + vec2(1.0, 0.0)), f.x),
                 mix(sHash21(i + vec2(0.0, 1.0)), sHash21(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    vec3 skyBbCol(float Tk) {
      float T = clamp(Tk, 1000.0, 40000.0) / 100.0;
      float r = T <= 66.0 ? 1.0 : clamp(1.292936 * pow(T - 60.0, -0.1332047), 0.0, 1.0);
      float g = T <= 66.0 ? clamp(0.3900816 * log(T) - 0.6318414, 0.0, 1.0)
                          : clamp(1.1298909 * pow(T - 60.0, -0.0755148), 0.0, 1.0);
      float b = T >= 66.0 ? 1.0 : (T <= 19.0 ? 0.0 : clamp(0.5432068 * log(T - 10.0) - 1.1962541, 0.0, 1.0));
      return vec3(r, g, b);
    }
    float skyPlanckCh(float lamM, float T) {
      float x = clamp(0.01438777 / (lamM * max(60.0, T)), 0.001, 50.0);
      return 1.0 / max(1e-20, exp(x) - 1.0);
    }
    vec3 eqLocalToGal(vec3 dEq) {
      vec3 ic = vec3(dEq.x, dEq.z, dEq.y);
      return normalize(vec3(
        -0.05487556 * ic.x - 0.87343709 * ic.y - 0.48383502 * ic.z,
         0.49410943 * ic.x - 0.44482963 * ic.y + 0.74698224 * ic.z,
        -0.86766615 * ic.x - 0.19807637 * ic.y + 0.45598378 * ic.z
      ));
    }
    vec3 sampleSpecSky(vec3 dEq) {
      vec3 g = eqLocalToGal(dEq);
      float glon = atan(g.y, g.x);
      float glat = asin(clamp(g.z, -0.9999, 0.9999));
      float plane = exp(-pow(glat / 0.11, 2.0));
      float bulge = exp(-pow(glat / 0.24, 2.0) - pow(abs(glon) / 0.38, 2.0));
      float s1 = sVnoise(vec2(glon * 4.0, glat * 7.0) + 1.3);
      float s2 = sVnoise(vec2(glon * 11.0, glat * 15.0) + 5.7);

      // HI 21 cm cold atomic gas (HI4PI)
      vec3 hi21Col = mix(vec3(0.012, 0.032, 0.075), vec3(0.18, 0.62, 0.96), clamp(plane * (0.55 + 0.55 * s1) + 0.14 * s2 * exp(-abs(glat) * 2.5), 0.0, 1.0));
      hi21Col += vec3(0.95, 0.55, 0.18) * pow(clamp(plane * s1, 0.0, 1.0), 2.2) * 0.75;

      // Planck CMB 2.725 K
      float dip = dot(g, normalize(vec3(-0.07, -0.66, 0.75)));
      float cnoise = 0.45 * sVnoise(vec2(glon * 5.0, glat * 5.0) + 2.1) + 0.35 * sVnoise(vec2(glon * 13.0, glat * 13.0) + 8.4) + 0.20 * s2;
      vec3 cmbCol = mix(vec3(0.08, 0.32, 0.78), mix(vec3(0.92, 0.78, 0.36), vec3(0.86, 0.26, 0.10), clamp((cnoise - 0.52) * 2.4, 0.0, 1.0)), clamp(cnoise * 1.15 + dip * 0.08, 0.0, 1.0));

      // Soft X-Ray (ROSAT / eROSITA Polar Spurs)
      float spur = exp(-pow((glon - 0.52) / 0.42, 2.0)) * smoothstep(-0.1, 0.85, glat);
      vec3 xrayCol = vec3(0.02, 0.03, 0.08) + vec3(0.15, 0.72, 0.95) * (0.25 * s2 + 0.85 * spur * (0.6 + 0.4 * s1)) + vec3(0.75, 0.48, 0.98) * pow(clamp(bulge * s1, 0.0, 1.0), 1.4);

      // Gamma-Ray (Fermi-LAT plane + twin +-50 deg Fermi Bubbles centered on Sgr A*)
      float bAxis = pow(abs(glon) / 0.38, 2.0) + pow((abs(glat) - 0.44) / 0.44, 2.0);
      float bubbles = exp(-pow(max(0.0, bAxis - 0.15) * 1.4, 2.0)) * smoothstep(0.05, 0.25, abs(glat));
      vec3 gammaCol = vec3(0.02, 0.01, 0.05) + vec3(0.95, 0.22, 0.45) * bubbles * (0.65 + 0.35 * s1) + vec3(1.0, 0.72, 0.24) * pow(clamp(plane * (0.6 + 0.4 * s2) + bulge * 0.8, 0.0, 1.0), 1.3);

      float e = uSpecEnergy;
      vec3 bandCol = e < -4.1 ? hi21Col : (e < -1.5 ? cmbCol : (e < 6.0 ? xrayCol : gammaCol));
      if (uHasSpecTex > 0.5) {
        vec2 guv = vec2(fract(0.5 - glon / 6.2831853), 0.5 + glat / 3.1415927);
        bandCol = mix(bandCol, texture2D(uSpecTex, guv).rgb, 0.82);
      }
      return bandCol;
    }

    void main() {
      vec3 d = normalize(vLocalDir);
      float relDelta = 1.0;
      if (uRelBeta > 0.005) {
        vec3 nObs = normalize(vWorldDir);
        vec3 nose = normalize(uRelNoseWorld);
        float cp = dot(nObs, nose);
        vec3 perp = nObs - nose * cp;
        vec3 nRest = normalize(nose * (cp - uRelBeta) + perp / uRelGamma);
        d = normalize(uSkyInvMat * nRest);
        relDelta = 1.0 / (uRelGamma * max(1e-5, 1.0 - uRelBeta * cp));
      }

      if (abs(uYearOffset) >= 1.0) {
        float x = d.x, y = d.z, z = d.y;
        const float eps = 0.4090928;
        float ce = cos(eps), se = sin(eps);
        float yE = y * ce + z * se;
        float zE = -y * se + z * ce;
        float dLon = -(6.28318530718 / 25772.0) * uYearOffset;
        float cl = cos(dLon), sl = sin(dLon);
        float x2 = x * cl - yE * sl;
        float y2 = x * sl + yE * cl;
        float yOut = y2 * ce - zE * se;
        float zOut = y2 * se + zE * ce;
        d = normalize(vec3(x2, zOut, yOut));
      }

      // NASA SVS 4851 mapping: RA=0 at u=0.5, RA increases left
      float ra = atan(d.z, d.x);
      float u = fract(0.5 - ra / 6.28318530718);
      float v = 0.5 + asin(clamp(d.y, -0.9995, 0.9995)) / 3.14159265359;

      vec3 mwCol = vec3(0.015, 0.026, 0.058);
      if (uHasMap > 0.5) {
        vec3 tex = texture2D(uMilkyWayMap, vec2(u, v)).rgb;
        tex = pow(tex, vec3(uGamma));
        mwCol = tex * uExposure * uCosmicTint;
      }

      if (uSpecOn > 0.5 && (uSpecEnergy < -0.7 || uSpecEnergy > 0.7)) {
        float fadeEdge = uSpecEnergy < 0.0 ? smoothstep(-0.65, -1.45, uSpecEnergy) : smoothstep(0.65, 1.45, uSpecEnergy);
        mwCol = mix(mwCol * 0.55, sampleSpecSky(d) * uExposure * 1.25, fadeEdge);
      }

      if (uRelBeta > 0.005) {
        float T0 = 5200.0;
        float Tp = clamp(T0 * relDelta, 80.0, 2.0e7);
        vec3 shiftTint = mix(vec3(0.85, 0.25, 0.06), skyBbCol(Tp), smoothstep(900.0, 2600.0, Tp));
        if (uRelVisibleOnly > 0.5) {
          float num = 0.28 * skyPlanckCh(610e-9, Tp) + 0.50 * skyPlanckCh(545e-9, Tp) + 0.22 * skyPlanckCh(450e-9, Tp);
          float den = 0.28 * skyPlanckCh(610e-9, T0) + 0.50 * skyPlanckCh(545e-9, T0) + 0.22 * skyPlanckCh(450e-9, T0);
          float visRatio = num / max(1e-25, den);
          float uvFade = Tp > 16000.0 ? max(0.02, pow(16000.0 / Tp, 2.5)) : 1.0;
          mwCol = mwCol * shiftTint * min(3.0, visRatio * uvFade);
        } else {
          float b4 = min(pow(relDelta, 4.0), 48.0);
          vec3 beam = mwCol * shiftTint * b4;
          mwCol = beam / (1.0 + beam * 0.28);
        }
      }

      vec3 wd = normalize(vWorldDir);
      vec3 finalCol = mwCol;

      if (uModeGlobe < 0.5) {
        float altSin = wd.y;
        float sunAlt = uSunDir.y;
        float daylight = smoothstep(-0.14, 0.18, sunAlt);
        float twilight = smoothstep(-0.22, 0.02, sunAlt) * (1.0 - smoothstep(0.02, 0.25, sunAlt));

        if (uAtmo > 0.5) {
          float zenFactor = pow(max(0.0, altSin), 0.55);
          vec3 dayZen = vec3(0.075, 0.21, 0.44);
          vec3 dayHor = vec3(0.24, 0.44, 0.68);
          vec3 twiHor = vec3(0.45, 0.22, 0.14);

          vec3 daySky = mix(dayHor, dayZen, zenFactor);
          float sunAlign = pow(max(0.0, dot(wd, normalize(uSunDir))), 5.0);
          daySky += vec3(0.32, 0.18, 0.08) * twilight * (0.4 + 0.6 * sunAlign);
          daySky = mix(daySky, twiHor, twilight * (1.0 - zenFactor) * 0.55);

          finalCol = mix(mwCol, daySky + mwCol * 0.15, max(daylight * 0.92, twilight * 0.65));
        }

        if (altSin < 0.0) {
          float below = smoothstep(0.0, -0.06, altSin);
          vec3 groundCol = uXray > 0.5
            ? mix(finalCol * 0.52, vec3(0.025, 0.085, 0.075), 0.32)
            : mix(finalCol * 0.28, vec3(0.02, 0.032, 0.058), 0.85);
          finalCol = mix(finalCol, groundCol, below);
        } else if (altSin < 0.08) {
          float haze = 1.0 - smoothstep(0.0, 0.08, altSin);
          finalCol += vec3(0.05, 0.07, 0.12) * haze * (uXray > 0.5 ? 0.35 : 0.7);
        }
      }

      finalCol += uFloor;
      if (uNightVision > 0.5) {
        float lum = dot(finalCol, vec3(0.299, 0.587, 0.114));
        finalCol = vec3(lum * 1.08, lum * 0.12, lum * 0.12);
      }
      gl_FragColor = vec4(finalCol, uAlpha);
    }
  `;

  // 2. GPU Airy-Disk + Bloom + Diffraction Spikes Starfield Shader
  const STAR_VERT = `
    attribute float aMag;
    attribute float aSeed;
    attribute vec3 aColor;
    attribute vec2 aPm;
    uniform float uDpr;
    uniform float uTime;
    uniform float uSizeScale;
    uniform float uYearOffset;
    uniform float uGlobeMode;
    uniform float uFadeDay;
    uniform float uNightVision;
    uniform float uBloomBoost;
    varying vec3 vColor;
    varying float vAlpha;
    varying float vBright;
    varying float vSeed;
    varying float vNightVision;
    varying float vBloom;

    ${GLSL_PRECESS}

    void main() {
      vec3 baseEq = normalize(position);
      float cosD = max(0.18, length(vec2(baseEq.x, baseEq.z)));
      if (abs(uYearOffset) >= 1.0 && (abs(aPm.x) > 0.001 || abs(aPm.y) > 0.001)) {
        float dRa = (aPm.x * uYearOffset) / (3600000.0 * cosD) * 0.0174532925;
        float dDec = (aPm.y * uYearOffset) / 3600000.0 * 0.0174532925;
        float ra = atan(baseEq.z, baseEq.x) + dRa;
        float dec = clamp(asin(clamp(baseEq.y, -0.999, 0.999)) + dDec, -1.565, 1.565);
        baseEq = vec3(cos(dec) * cos(ra), sin(dec), cos(dec) * sin(ra));
      }
      vec3 precessed = precessEq(baseEq, uYearOffset) * length(position);
      vec4 mvPos = modelViewMatrix * vec4(precessed, 1.0);
      gl_Position = projectionMatrix * mvPos;

      float tw = 0.84 + 0.16 * sin(uTime * (1.7 + mod(aSeed * 3.1, 2.2)) + aSeed * 19.0);
      float normBright = clamp((5.6 - aMag) / 6.8, 0.0, 1.0);
      float px = (2.1 + pow(normBright, 1.55) * 16.5) * uSizeScale * uDpr * (0.94 + 0.08 * tw);
      gl_PointSize = clamp(px, 1.8 * uDpr, 46.0 * uDpr);

      float hemi = 1.0;
      if (uGlobeMode > 0.5) {
        vec4 worldPos = modelMatrix * vec4(precessed, 1.0);
        vec3 toCam = normalize(cameraPosition);
        float frontDot = dot(normalize(worldPos.xyz), toCam);
        hemi = mix(0.24, 1.0, smoothstep(-0.22, 0.18, frontDot));
      }

      vColor = aColor;
      vBright = normBright;
      vSeed = aSeed;
      vNightVision = uNightVision;
      vBloom = max(0.5, uBloomBoost);
      vAlpha = clamp((0.36 + normBright * 0.64) * tw * hemi * uFadeDay, 0.03, 1.0);
    }
  `;

  const STAR_FRAG = `
    varying vec3 vColor;
    varying float vAlpha;
    varying float vBright;
    varying float vSeed;
    varying float vNightVision;
    varying float vBloom;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float r2 = dot(uv, uv) * 4.0;
      if (r2 > 1.0) discard;

      float r = sqrt(r2);
      float core = exp(-r2 * 26.0);
      float airy = exp(-pow(r - 0.54, 2.0) * 34.0) * 0.18 * vBright * vBloom;
      float bloom = exp(-r2 * 4.2) * (0.58 + 0.42 * vBright) * vBloom;
      float spike = 0.0;
      if (vBright > 0.56) {
        float spX = exp(-abs(uv.x) * 36.0) * exp(-abs(uv.y) * 6.5);
        float spY = exp(-abs(uv.y) * 36.0) * exp(-abs(uv.x) * 6.5);
        spike = (spX + spY) * (vBright - 0.52) * 1.55 * vBloom;
      }

      vec3 col = vColor * (bloom + spike + airy) + vec3(1.0) * (core * 1.15);
      if (vNightVision > 0.5) {
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = vec3(l * 1.05, l * 0.12, l * 0.12);
      }
      float a = clamp((core + bloom + airy + spike) * vAlpha, 0.0, 1.0);
      gl_FragColor = vec4(col, a);
    }
  `;

  // 2b. Catalogue starfield (real HIP stars): Airy disk + flux model + horizon extinction + scintillation.
  const SKYSTAR_VERT = `
    attribute float aMag;
    attribute float aSeed;
    attribute vec3 aColor;
    attribute vec2 aPm;
    uniform float uLimit;
    uniform float uDpr;
    uniform float uTime;
    uniform float uYearOffset;
    uniform float uGlobeMode;
    uniform float uFadeDay;
    uniform float uSizeK;
    uniform float uHorizonMode;
    uniform float uBelowDim;
    uniform float uExtK;
    uniform float uTwinkle;
    uniform float uNightVision;
    uniform float uBloomBoost;
    varying vec3 vColor;
    varying float vAlpha;
    varying float vHalo;
    varying float vSpike;
    varying float vSize;
    varying float vNightVision;
    varying float vBloom;

    ${GLSL_PRECESS}

    void main() {
      vec3 baseEq = normalize(position);
      float cosD = max(0.18, length(vec2(baseEq.x, baseEq.z)));
      if (abs(uYearOffset) >= 1.0 && (abs(aPm.x) > 0.001 || abs(aPm.y) > 0.001)) {
        float dRa = (aPm.x * uYearOffset) / (3600000.0 * cosD) * 0.0174532925;
        float dDec = (aPm.y * uYearOffset) / 3600000.0 * 0.0174532925;
        float ra = atan(baseEq.z, baseEq.x) + dRa;
        float dec = clamp(asin(clamp(baseEq.y, -0.999, 0.999)) + dDec, -1.565, 1.565);
        baseEq = vec3(cos(dec) * cos(ra), sin(dec), cos(dec) * sin(ra));
      }
      vec3 precessed = precessEq(baseEq, uYearOffset) * length(position);
      vec4 mvPos = modelViewMatrix * vec4(precessed, 1.0);
      gl_Position = projectionMatrix * mvPos;

      vec4 wp = modelMatrix * vec4(precessed, 1.0);
      float sa = normalize(wp.xyz).y; // sin(altitude): row 1 of the sky basis is Up in globe and dome
      float sp = max(sa, 0.0);
      float X = 1.0 / (sp + 0.025 * exp(-11.0 * sp));
      float mEff = aMag + uExtK * min(X - 1.0, 16.0);
      float rel = uLimit - mEff;
      float vis = smoothstep(-0.25, 0.35, rel);
      float flux = pow(10.0, 0.4 * rel);
      float lg = log2(1.0 + flux);
      float px = (1.3 + 1.0 * lg) * uSizeK * uDpr;
      px = clamp(px, 1.0 * uDpr, 26.0 * uDpr);
      gl_PointSize = px;
      vSize = px;

      float a = vis * clamp(0.18 + 0.20 * lg, 0.0, 1.0);

      if (uHorizonMode > 0.5 && uHorizonMode < 1.5) {
        a *= smoothstep(-0.005, 0.02, sa);
      } else if (uHorizonMode > 1.5) {
        float below = 1.0 - smoothstep(-0.012, 0.012, sa);
        a *= mix(1.0, smoothstep(1.5, 2.5, rel) * uBelowDim, below);
      }

      if (uGlobeMode > 0.5) {
        vec3 toCam = normalize(cameraPosition);
        float frontDot = dot(normalize(wp.xyz), toCam);
        float back = smoothstep(3.0, 4.0, rel) * 0.18;
        a *= mix(back, 1.0, smoothstep(-0.22, 0.18, frontDot)) * mix(0.35, 1.0, smoothstep(0.0, 0.6, frontDot));
      }

      float tw = 1.0 + uTwinkle * 0.10 * smoothstep(0.5, 0.05, sa) * sin(uTime * (1.7 + aSeed * 2.2) + aSeed * 19.0);
      vec3 c = aColor;
      if (uExtK > 0.001) c = mix(c, c * vec3(1.0, 0.82, 0.62), clamp((X - 1.0) / 20.0, 0.0, 0.6));

      vColor = c;
      vAlpha = clamp(a * tw * uFadeDay, 0.0, 1.0);
      vHalo = smoothstep(3.5, 7.0, rel);
      vSpike = smoothstep(6.8, 9.0, rel) * 0.72;
      vNightVision = uNightVision;
      vBloom = max(0.5, uBloomBoost);
    }
  `;

  const SKYSTAR_FRAG = `
    varying vec3 vColor;
    varying float vAlpha;
    varying float vHalo;
    varying float vSpike;
    varying float vSize;
    varying float vNightVision;
    varying float vBloom;

    void main() {
      if (vAlpha < 0.004) discard;
      vec2 uv = gl_PointCoord - vec2(0.5);
      float r2 = dot(uv, uv) * 4.0;
      if (r2 > 1.0) discard;
      float r = sqrt(r2);
      float dpx2 = r2 * 0.25 * vSize * vSize;
      float core = exp(-dpx2 / (0.5 + 0.10 * vSize));
      float body = exp(-dpx2 / (1.0 + 0.45 * vSize)) * 0.55 * clamp((vSize - 3.0) / 6.0, 0.0, 1.0);
      float airy = exp(-pow(r - 0.54, 2.0) * 32.0) * 0.18 * vHalo * vBloom;
      float halo = exp(-r2 * 3.8) * 0.54 * vHalo * vBloom;
      float spike = 0.0;
      if (vSpike > 0.001) {
        float spX = exp(-abs(uv.x) * 42.0) * exp(-abs(uv.y) * 5.0);
        float spY = exp(-abs(uv.y) * 42.0) * exp(-abs(uv.x) * 5.0);
        spike = (spX + spY) * vSpike * 0.65 * vBloom;
      }
      vec3 col = mix(vColor, vec3(1.0), core * 0.45) + vColor * airy;
      if (vNightVision > 0.5) {
        float l = dot(col, vec3(0.299, 0.587, 0.114));
        col = vec3(l * 1.05, l * 0.12, l * 0.12);
      }
      gl_FragColor = vec4(col, clamp((core + body + airy + halo + spike) * vAlpha, 0.0, 1.0));
    }
  `;

  // 3. Fresnel Atmosphere Rim Shader (for 3D Sphere bezel & Earth/Exoplanet limb)
  const FRESNEL_VERT = `
    varying vec3 vNorm;
    varying vec3 vView;
    void main() {
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vNorm = normalize(normalMatrix * normal);
      vView = normalize(-mvPos.xyz);
      gl_Position = projectionMatrix * mvPos;
    }
  `;

  const FRESNEL_FRAG = `
    uniform vec3 uColor;
    uniform float uPower;
    uniform float uIntensity;
    varying vec3 vNorm;
    varying vec3 vView;
    void main() {
      float ndv = abs(dot(normalize(vNorm), normalize(vView)));
      float fres = pow(clamp(1.0 - ndv, 0.0, 1.0), uPower) * uIntensity;
      gl_FragColor = vec4(uColor * fres, fres);
    }
  `;

  /* Soft limb glow for a shell of radius R around a body of radius 1 (drawn BackSide, so the body hides
     the part in front of it). Brightest at the body's limb (n·v = uLimb = sqrt(1 - 1/R²)) and fading to
     nothing at the shell's own edge, so there is no hard "bubble" outline. */
  const LIMB_FRAG = `
    uniform vec3 uColor;
    uniform float uLimb, uPower, uIntensity;
    varying vec3 vNorm;
    varying vec3 vView;
    void main() {
      float ndv = abs(dot(normalize(vNorm), normalize(vView)));
      float a = pow(clamp(ndv / max(uLimb, 1e-3), 0.0, 1.0), uPower) * uIntensity;
      gl_FragColor = vec4(uColor * a, a);
    }
  `;
  const limbOf = (R) => Math.sqrt(Math.max(0, 1 - 1 / (R * R)));
  function limbGlowMaterial(THREE, color, R, power, intensity) {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uLimb: { value: limbOf(R) }, uPower: { value: power }, uIntensity: { value: intensity } },
      vertexShader: FRESNEL_VERT,
      fragmentShader: LIMB_FRAG,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  // 4. Illuminated Planet / LROC Moon Shader (sunlit day/night terminator)
  const PLANET_VERT = `
    varying vec2 vUv;
    varying vec3 vWorldNorm;
    void main() {
      vUv = uv;
      vWorldNorm = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const PLANET_FRAG = `
    uniform sampler2D uMap;
    uniform float uHasMap;
    uniform vec3 uBaseColor;
    uniform vec3 uSunDir;
    uniform vec3 uRimColor;
    uniform float uAmbient;
    uniform float uEmissive;
    varying vec2 vUv;
    varying vec3 vWorldNorm;
    void main() {
      vec3 alb = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uBaseColor;
      float ndl = dot(normalize(vWorldNorm), normalize(uSunDir));
      float lit = mix(uAmbient, 1.08, smoothstep(-0.14, 0.42, ndl));
      vec3 col = alb * mix(lit, 1.0, uEmissive) + uRimColor * 0.08 * max(0.0, lit);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ---- Solar System orrery (system3d) shaders: Sun at the world origin is the only light ----
  const SYS_PLANET_VERT = `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vP;
    void main() {
      vUv = uv;
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const SYS_PLANET_FRAG = `
    uniform sampler2D uMap;
    uniform float uHasMap;
    uniform float uAmbient;
    uniform float uEmissive;
    uniform vec3 uBaseColor;
    uniform vec3 uTint;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vP;
    void main() {
      vec3 alb = (uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uBaseColor) * uTint;
      float ndl = dot(normalize(vN), normalize(-vP));
      float lit = mix(uAmbient, 1.1, smoothstep(-0.08, 0.3, ndl));
      gl_FragColor = vec4(alb * mix(lit, 1.35, uEmissive), 1.0);
    }
  `;
  const SYS_ORBIT_VERT = `
    attribute float aPhase;
    uniform float uHead;
    uniform float uDir;
    uniform float uTrail;
    varying float vTr;
    varying float vDepth;
    varying vec3 vNfW;
    void main() {
      float behind = fract(uDir * (uHead - aPhase));
      vTr = uTrail * (1.0 - smoothstep(0.0, 0.12, behind));
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mv.z;
      vNfW = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * mv;
    }
  `;

  /* SKY-040 line fades shared by the orbit shader and the patched grid / heliopause / dwarf-planet materials:
     - near: SkySolarSystem.nearFade, segments much nearer than the focus (sweeping past the lens) fade out;
     - grazing: SkySolarSystem.edgeOnFade per fragment, a segment seen along a sight line within a few degrees of the
       reference plane collapses into a streak, so it dims to 20 % (off in the deliberate edge-on view, uEdgeOn = 0). */
  const SYS_FADE_GLSL = `
    uniform float uCamDist;
    uniform vec3 uPlaneN;
    uniform float uEdgeOn;
    float sysLineFade(float depth, vec3 wpos) {
      float nf = smoothstep(0.2, 0.7, depth / max(uCamDist, 1e-6));
      float el = degrees(asin(clamp(abs(dot(normalize(wpos - cameraPosition), uPlaneN)), 0.0, 1.0)));
      float k = clamp((el - 3.0) / 9.0, 0.0, 1.0);
      float ge = 0.2 + 0.8 * k * k * (3.0 - 2.0 * k);
      return nf * mix(1.0, ge, uEdgeOn);
    }
  `;
  const SYS_ORBIT_FRAG = SYS_FADE_GLSL + `
    uniform vec3 uColor;
    uniform float uAlpha;
    uniform float uDim;
    varying float vTr;
    varying float vDepth;
    varying vec3 vNfW;
    void main() {
      gl_FragColor = vec4(uColor * (1.0 + 0.5 * vTr), clamp(uAlpha + 0.7 * vTr, 0.0, 1.0) * uDim * sysLineFade(vDepth, vNfW));
    }
  `;

  // 5. Animated GLSL Stellar Plasma Photosphere Shader (Sun & Bright Stars in Cockpit)
  const STELLAR_VERT = `
    varying vec3 vPos;
    varying vec3 vNorm;
    varying vec3 vView;
    void main() {
      vPos = normalize(position);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vNorm = normalize(normalMatrix * normal);
      vView = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `;

  const STELLAR_FRAG = `
    uniform float uTime;
    uniform vec3 uStarColor;
    uniform sampler2D uMap;
    uniform float uUseTex;
    uniform float uOrbit;
    uniform float uSpotN;
    uniform float uGran;
    uniform vec4 uSpots[8];
    uniform float uSpotsLive;
    varying vec3 vPos;
    varying vec3 vNorm;
    varying vec3 vView;

    float sunSpot(vec3 p, vec3 c, float r, float t) {
      vec3 o = p - c * dot(p, c);
      float d = (dot(p, c) > 0.0 ? length(o) : 9.0) / r;
      if (d > 2.2) return 1.0;
      vec3 e1 = normalize(cross(abs(c.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), c));
      vec3 e2 = cross(c, e1);
      float ang = atan(dot(o, e2), dot(o, e1));
      float fil = 0.5 + 0.5 * sin(ang * 13.0 + sin(ang * 5.0) * 2.0);
      float pen = 1.0 - 0.42 * (1.0 - smoothstep(1.05, 2.0 - 0.25 * fil, d));
      float umb = 1.0 - 0.80 * (1.0 - smoothstep(0.42, 0.62, d));
      return min(pen, umb);
    }

    float hash3(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise3(vec3 x) {
      vec3 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x),
            mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
            mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
        f.z
      );
    }
    float fbm(vec3 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise3(p);
        p = p * 2.05 + vec3(0.7, -0.4, 0.5);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      float n1 = fbm(vPos * 5.2 + vec3(uTime * 0.12, -uTime * 0.08, uTime * 0.05));
      float n2 = fbm(vPos * 11.5 - vec3(uTime * 0.16, 0.0, uTime * 0.1));
      float cells = smoothstep(0.28, 0.82, n1 * 0.65 + n2 * 0.45);
      vec3 base = uStarColor;
      if (uUseTex > 0.5) {
        float u = fract(0.5 + atan(vPos.z, vPos.x) / 6.2831853 + uTime * 0.008);
        float v = 0.5 + asin(clamp(vPos.y, -0.999, 0.999)) / 3.1415926;
        vec3 tex = texture2D(uMap, vec2(u, v)).rgb;
        base = mix(base, tex * 1.18, 0.65);
      }
      float ndv = clamp(dot(normalize(vNorm), normalize(vView)), 0.0, 1.0);
      float limb = mix(0.45, 1.15, pow(ndv, 0.52));
      vec3 coreCol = mix(base * 0.78, vec3(1.0, 0.90, 0.68), cells * 0.76);
      vec3 rimGlow = uStarColor * pow(1.0 - ndv, 2.5) * 0.85;
      if (uOrbit > 0.5) {
        // physical limb darkening + redder limb, granulation, sunspots
        float I = 1.0 - 0.6 * (1.0 - ndv);
        vec3 limbTint = mix(vec3(1.0, 0.78, 0.55), vec3(1.0), ndv);
        float gran = 0.88 + 0.24 * (noise3(vPos * 120.0 + uTime * 0.1) * 0.6 + noise3(vPos * 260.0 - uTime * 0.15) * 0.4);
        vec3 c2 = coreCol * 1.12 * I * limbTint * mix(1.0, gran, uGran);
        float sp = 1.0;
        if (uSpotsLive > 0.5) {
          for (int i = 0; i < 8; i++) {
            if (uSpots[i].w > 0.0) sp = min(sp, sunSpot(vPos, uSpots[i].xyz, uSpots[i].w, uTime));
          }
        } else if (uSpotN > 0.5) {
          sp = min(sp, sunSpot(vPos, normalize(vec3(0.55, 0.30, 0.78)), 0.085, uTime));
          sp = min(sp, sunSpot(vPos, normalize(vec3(-0.35, -0.38, 0.86)), 0.065, uTime));
        }
        if (uSpotN > 2.5) {
          sp = min(sp, sunSpot(vPos, normalize(vec3(0.20, 0.42, 0.88)), 0.05, uTime));
          sp = min(sp, sunSpot(vPos, normalize(vec3(-0.70, 0.30, 0.64)), 0.075, uTime));
          sp = min(sp, sunSpot(vPos, normalize(vec3(0.72, -0.28, 0.63)), 0.055, uTime));
        }
        gl_FragColor = vec4(c2 * sp + rimGlow * 0.6, 1.0);
      } else {
        gl_FragColor = vec4(coreCol * limb + rimGlow, 1.0);
      }
    }
  `;

  // 6. Procedural GLSL Biosphere Exoplanet Shader (Habitable Worlds in Cockpit)
  const EXO_FRAG = `
    uniform float uTime;
    uniform float uSeed;
    uniform vec3 uOceanColor;
    uniform vec3 uLandColor;
    uniform vec3 uAtmoColor;
    varying vec3 vPos;
    varying vec3 vNorm;
    varying vec3 vView;

    float hash3(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.13, 0.19, 0.29));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise3(vec3 x) {
      vec3 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x),
            mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
            mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
        f.z
      );
    }
    float fbm(vec3 p) {
      float v = 0.0, a = 0.52;
      for (int i = 0; i < 4; i++) {
        v += a * noise3(p);
        p = p * 2.1 + vec3(1.3, 0.7, -0.9);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 p = normalize(vPos);
      float spin = uTime * 0.08;
      vec3 sp = vec3(p.x * cos(spin) - p.z * sin(spin), p.y, p.x * sin(spin) + p.z * cos(spin));
      float cont = fbm(sp * 3.1 + vec3(uSeed * 1.7, uSeed * 0.9, uSeed * 2.3));
      float landMask = smoothstep(0.49, 0.55, cont);
      float clouds = smoothstep(0.54, 0.76, fbm(sp * 5.2 + vec3(uTime * 0.04, 0.0, uSeed * 4.1)));

      vec3 nrm = normalize(vNorm);
      vec3 vw = normalize(vView);
      vec3 sunDir = normalize(vec3(0.62, 0.38, 0.68));
      float ndl = dot(nrm, sunDir);
      float dayLit = mix(0.14, 1.05, smoothstep(-0.18, 0.45, ndl));

      vec3 surf = mix(uOceanColor * (0.72 + cont * 0.6), uLandColor * (0.75 + cont * 0.55), landMask);
      // Specular ocean glint
      vec3 halfV = normalize(sunDir + vw);
      float spec = pow(max(0.0, dot(nrm, halfV)), 28.0) * (1.0 - landMask) * 0.45;
      surf = mix(surf + vec3(spec), vec3(0.95, 0.98, 1.0), clouds * 0.78);

      float fres = pow(clamp(1.0 - dot(nrm, vw), 0.0, 1.0), 3.0);
      vec3 col = surf * dayLit + uAtmoColor * fres * (0.45 + 0.75 * max(0.0, ndl));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // 8. Orbit 3D Deep-Zoom Planetary Surface, Shadowed Rings & Exoplanet Shaders
  const ORBIT_PLANET_VERT = `
    varying vec2 vUv;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    varying vec3 vWorldTan;
    varying vec3 vWorldBit;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec3 p = normalize(position);
      vObjPos = p;
      vec3 upRef = abs(p.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 oT = normalize(cross(upRef, p));
      vec3 oB = normalize(cross(p, oT));
      vWorldNorm = normalize(mat3(modelMatrix) * normal);
      vWorldTan  = normalize(mat3(modelMatrix) * oT);
      vWorldBit  = normalize(mat3(modelMatrix) * oB);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos  = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const ORBIT_NOISE_GLSL = `
    float oHash(vec3 p) {
      p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float oNoise(vec3 x) {
      vec3 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(oHash(i), oHash(i + vec3(1.0, 0.0, 0.0)), f.x),
            mix(oHash(i + vec3(0.0, 1.0, 0.0)), oHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
        mix(mix(oHash(i + vec3(0.0, 0.0, 1.0)), oHash(i + vec3(1.0, 0.0, 1.0)), f.x),
            mix(oHash(i + vec3(0.0, 1.0, 1.0)), oHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
        f.z
      );
    }
    float oFbm(vec3 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 3; i++) {
        v += a * oNoise(p);
        p = p * 2.07 + vec3(0.71, -0.43, 0.53);
        a *= 0.5;
      }
      return v;
    }
    float oRidged(vec3 p) {
      float v = 0.0, a = 0.55;
      for (int i = 0; i < 2; i++) {
        float n = 1.0 - abs(oNoise(p) * 2.0 - 1.0);
        v += a * n * n;
        p = p * 2.13 + vec3(-0.67, 0.81, -0.49);
        a *= 0.5;
      }
      return v;
    }
    float oRidged1(vec3 p) {
      float n = 1.0 - abs(oNoise(p) * 2.0 - 1.0);
      return n * n;
    }
    float craterLayer(vec3 p, float scale) {
      vec3 sp = p * scale;
      vec3 cell = floor(sp);
      if (oHash(cell + vec3(11.3, 4.9, 8.1)) < 0.46) return 0.0;
      vec3 f = fract(sp);
      vec3 hOff = vec3(
        oHash(cell + vec3(1.3, 2.7, 4.1)),
        oHash(cell + vec3(5.7, 1.9, 3.3)),
        oHash(cell + vec3(2.9, 6.1, 0.7))
      );
      vec3 center = 0.34 + 0.32 * hOff;
      vec3 diff = (f - center) * vec3(1.0, 1.12, 0.93);
      float d = length(diff);
      float rad = 0.11 + 0.08 * oHash(cell + vec3(7.1, 3.7, 9.2));
      float q = d / rad;
      if (q >= 1.50) return 0.0;
      float bowlT = max(0.0, 1.0 - q * q);
      float bowl = -0.24 * bowlT * bowlT;
      float tRim = (q - 1.04) * 2.4;
      float rim = 0.055 * exp(-(tRim * tRim)) * (1.0 - smoothstep(1.26, 1.50, q));
      return bowl + rim;
    }
  `;

  const ORBIT_PLANET_FRAG = `
    uniform sampler2D uMap;
    uniform float uHasMap;
    uniform vec3 uBaseColor;
    uniform vec3 uRimColor;
    uniform vec3 uAtmoColor;
    uniform vec3 uSunDir;
    uniform float uAmbient;
    uniform float uFullLight;
    uniform float uSurfaceType;
    uniform float uTime;
    uniform float uCamDist;
    uniform float uSeed;
    varying vec2 vUv;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    varying vec3 vWorldTan;
    varying vec3 vWorldBit;
    varying vec3 vWorldPos;

    ${ORBIT_NOISE_GLSL}

    float planetRelief(vec3 p, float sType, float wMeso, float wMicro, float wUltra) {
      if (sType < 0.5) {
        // Earth mountain belts, foothills & micro terrain
        float h = oRidged(p * 18.0 + vec3(1.2)) * 0.42;
        if (wMeso > 0.01) h += oRidged(p * 62.0 + vec3(2.8)) * 0.22 * wMeso;
        if (wMicro > 0.01) h += oRidged1(p * 190.0) * 0.095 * wMicro;
        if (wUltra > 0.01) h += oNoise(p * 460.0) * 0.038 * wUltra;
        return h;
      } else if (sType < 1.5) {
        // Cratered rocky worlds (Moon / Mercury)
        vec3 r = vec3(p.x * 0.8 - p.y * 0.6 + 1.7, p.x * 0.6 + p.y * 0.8 - 2.3, p.z + 0.9);
        float h = craterLayer(p + vec3(uSeed), 10.0) * 0.45
          + craterLayer(r + vec3(uSeed), 16.0) * 0.30
          + oFbm(p * 28.0 + vec3(uSeed)) * 0.28;
        if (wMeso > 0.01) h += craterLayer(p + vec3(uSeed * 1.9), 38.0) * 0.18 * wMeso;
        if (wMicro > 0.01) h += (craterLayer(r + vec3(uSeed * 3.1), 95.0) * 0.08 + oRidged1(p * 165.0) * 0.09) * wMicro;
        if (wUltra > 0.01) h += oNoise(p * 420.0) * 0.04 * wUltra;
        return h;
      } else if (sType < 2.5) {
        // Mars tectonic canyons, fractured mesas, eroded craters & wind dunes
        float h = oRidged(p * 14.0 + vec3(uSeed)) * 0.48 + craterLayer(p + vec3(uSeed * 1.4), 12.0) * 0.28;
        if (wMeso > 0.01) h += (oRidged(p * 56.0 + vec3(uSeed * 2.1)) * 0.24 + craterLayer(p + vec3(uSeed * 2.9), 34.0) * 0.10) * wMeso;
        if (wMicro > 0.01) h += oRidged1(p * 210.0 + vec3(uSeed * 3.7)) * 0.11 * wMicro;
        if (wUltra > 0.01) h += oNoise(vec3(p.x * 480.0 + sin(p.y * 120.0) * 1.4, p.y * 380.0, p.z * 480.0) + vec3(uSeed)) * 0.045 * wUltra;
        return h;
      } else {
        // Gas giant / dense atmosphere swirling zonal belts & cloud filaments
        vec3 sw = vec3(oNoise(p * 7.0 + vec3(uTime * 0.012)) - 0.5, oNoise(p * 11.0 + vec3(4.1)) - 0.5, 0.0) * 0.14;
        vec3 bp = vec3(p.x * 4.5 + uTime * 0.014, p.y * 24.0, p.z * 4.5) + sw;
        float h = oFbm(bp) * 0.46;
        if (wMeso > 0.01) h += oNoise(vec3(bp.x * 2.3, p.y * 78.0, bp.z * 2.3) + sw * 1.8) * 0.18 * wMeso;
        if (wMicro > 0.01) h += oNoise(vec3(bp.x * 5.0, p.y * 210.0, bp.z * 5.0)) * 0.085 * wMicro;
        return h;
      }
    }

    void main() {
      vec3 p = normalize(vObjPos);
      vec3 alb = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uBaseColor;
      float alt = max(0.04, uCamDist - 1.0);
      float zoomDetail = smoothstep(2.6, 1.06, uCamDist);
      float wMeso  = smoothstep(2.35, 1.35, uCamDist);
      float wMicro = smoothstep(1.55, 1.12, uCamDist);
      float wUltra = smoothstep(1.24, 1.06, uCamDist);

      vec3 upRef = abs(p.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 oT = normalize(cross(upRef, p));
      vec3 oB = normalize(cross(p, oT));

      float eps = clamp(alt * 0.0042, 0.00022, 0.0075);
      float h0 = planetRelief(p, uSurfaceType, wMeso, wMicro, wUltra);
      float hx = planetRelief(normalize(p + oT * eps), uSurfaceType, wMeso, wMicro, wUltra);
      float hy = planetRelief(normalize(p + oB * eps), uSurfaceType, wMeso, wMicro, wUltra);

      vec3 wN = normalize(vWorldNorm);
      vec3 wT = normalize(vWorldTan);
      vec3 wB = normalize(vWorldBit);

      float isOcean = 0.0;
      if (uSurfaceType < 0.5) {
        isOcean = smoothstep(0.02, 0.14, alb.b - max(alb.r, alb.g * 0.95));
      }

      float gradScale = clamp(alt * 0.36, 0.022, 0.30);
      float bumpMul = uSurfaceType > 2.5 ? 0.38 : (uSurfaceType < 0.5 ? mix(0.75, 0.12, isOcean) : 1.05);
      float gx = clamp(((hx - h0) / eps) * gradScale * bumpMul, -0.70, 0.70);
      float gy = clamp(((hy - h0) / eps) * gradScale * bumpMul, -0.70, 0.70);
      vec3 nrm = normalize(wN - wT * gx - wB * gy);

      // Rich mineral albedo modulation & relief cavity ambient occlusion
      if (uSurfaceType < 0.5) {
        float landTex = mix(0.84, 1.20, clamp(h0 * 1.1 + 0.15, 0.0, 1.0));
        alb = mix(alb * mix(1.0, landTex, 0.22 + 0.45 * zoomDetail), alb, isOcean);
      } else if (uSurfaceType < 1.5) {
        float ejecta = mix(0.62, 1.30, clamp(h0 * 0.9 + 0.52, 0.0, 1.0));
        alb *= mix(1.0, ejecta, 0.35 + 0.55 * zoomDetail);
      } else if (uSurfaceType < 2.5) {
        float basalt = smoothstep(0.28, 0.68, oFbm(p * 26.0 + vec3(uSeed * 2.7)) * 0.65 + (wMicro > 0.01 ? oNoise(p * 145.0) * 0.35 * wMicro : 0.18));
        vec3 darkBasalt = alb * vec3(0.48, 0.36, 0.32);
        vec3 brightSediment = mix(alb, vec3(0.96, 0.68, 0.45), 0.44);
        vec3 marsVar = mix(darkBasalt, brightSediment, basalt);
        alb = mix(alb, marsVar, 0.46 + 0.46 * zoomDetail);
        float iceCap = smoothstep(0.84, 0.95, abs(p.y) + (h0 - 0.5) * 0.07);
        alb = mix(alb, vec3(0.95, 0.93, 0.91), iceCap * 0.75);
      } else {
        float eddy = mix(0.80, 1.18, clamp(h0 * 0.85 + 0.5, 0.0, 1.0));
        alb *= mix(1.0, eddy, 0.26 + 0.42 * zoomDetail);
      }

      float ao = clamp(0.68 + 0.58 * h0, 0.50, 1.22);
      alb *= mix(1.0, ao, 0.28 + 0.62 * zoomDetail);

      vec3 sDir = normalize(uSunDir);
      vec3 vw = normalize(cameraPosition - vWorldPos);
      float gNdl = dot(wN, sDir);
      float bNdl = dot(nrm, sDir);
      float dayEnv = smoothstep(-0.16, 0.14, gNdl);

      vec3 rakeDir = normalize(vw * 0.42 + wT * 0.78 + wB * 0.46);
      float rakeLit = 0.64 + 0.56 * max(0.0, dot(nrm, rakeDir));
      float phaseLit = uAmbient + dayEnv * (0.18 + 0.96 * max(0.0, bNdl)) * mix(1.0, rakeLit, 0.25 * smoothstep(0.55, 0.98, gNdl) * zoomDetail);
      float fullLit = clamp(0.58 + 0.58 * max(0.0, dot(nrm, rakeDir)), 0.52, 1.18);
      float finalLit = mix(phaseLit, fullLit, uFullLight);

      vec3 col = alb * finalLit;

      // Earth ocean wave sun glint & night-side city lights
      if (uSurfaceType < 0.5) {
        vec3 halfV = normalize(sDir + vw);
        float spec = pow(max(0.0001, dot(nrm, halfV)), 38.0) * isOcean * 0.48 * max(0.0, smoothstep(-0.1, 0.2, bNdl));
        col += vec3(0.85, 0.94, 1.0) * spec;

        float nightMask = smoothstep(0.05, -0.22, gNdl) * (1.0 - uFullLight);
        float tempZone = 1.0 - smoothstep(0.55, 0.88, abs(p.y));
        float cityClusters = smoothstep(0.65, 0.84, oNoise(p * 34.0)) * smoothstep(0.55, 0.78, oNoise(p * 110.0));
        col += vec3(1.0, 0.78, 0.38) * nightMask * tempZone * (1.0 - isOcean) * cityClusters * 0.95;
      }

      float ndv = clamp(dot(wN, vw), 0.0, 1.0);
      float rim = pow(max(0.0001, 1.0 - ndv), 3.1);
      col += uAtmoColor * rim * (0.12 + 0.42 * max(0.0, gNdl + 0.28));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const ORBIT_EXO_FRAG = `
    uniform float uTime;
    uniform float uSeed;
    uniform float uCamDist;
    uniform float uFullLight;
    uniform vec3 uSunDir;
    uniform vec3 uOceanColor;
    uniform vec3 uLandColor;
    uniform vec3 uAtmoColor;
    varying vec2 vUv;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    varying vec3 vWorldTan;
    varying vec3 vWorldBit;
    varying vec3 vWorldPos;

    ${ORBIT_NOISE_GLSL}

    float exoTerrain(vec3 p, float wMeso, float wMicro, out float macroVal) {
      float macro = oFbm(p * 3.1 + vec3(uSeed * 1.7, uSeed * 0.9, uSeed * 2.3));
      macroVal = macro;
      float landW = smoothstep(0.42, 0.68, macro);
      float h = oFbm(p * 18.0 + vec3(uSeed * 3.1)) * 0.22;
      if (wMeso > 0.01) h += oRidged(p * 54.0 + vec3(uSeed * 1.3)) * 0.20 * wMeso;
      if (wMicro > 0.01) h += oRidged1(p * 185.0 + vec3(uSeed * 2.9)) * 0.085 * wMicro;
      return macro + h * landW;
    }

    void main() {
      vec3 p = normalize(vObjPos);
      float alt = max(0.04, uCamDist - 1.0);
      float zoomDetail = smoothstep(2.6, 1.06, uCamDist);
      float wMeso  = smoothstep(2.35, 1.35, uCamDist);
      float wMicro = smoothstep(1.55, 1.12, uCamDist);

      vec3 upRef = abs(p.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 oT = normalize(cross(upRef, p));
      vec3 oB = normalize(cross(p, oT));

      float eps = clamp(alt * 0.0042, 0.00022, 0.0075);
      float m0 = 0.0, mx = 0.0, my = 0.0;
      float h0 = exoTerrain(p, wMeso, wMicro, m0);
      float hx = exoTerrain(normalize(p + oT * eps), wMeso, wMicro, mx);
      float hy = exoTerrain(normalize(p + oB * eps), wMeso, wMicro, my);

      float landMask = smoothstep(0.51, 0.56, m0);
      vec3 wN = normalize(vWorldNorm);
      vec3 wT = normalize(vWorldTan);
      vec3 wB = normalize(vWorldBit);

      float gradScale = clamp(alt * 0.30, 0.018, 0.26) * (0.18 + 0.88 * landMask);
      float gx = clamp(((hx - h0) / eps) * gradScale, -0.68, 0.68);
      float gy = clamp(((hy - h0) / eps) * gradScale, -0.68, 0.68);
      vec3 nrm = normalize(wN - wT * gx - wB * gy);

      vec3 deepSea = uOceanColor * (0.58 + h0 * 0.65);
      vec3 coastSea = mix(uOceanColor, vec3(0.18, 0.72, 0.75), 0.55);
      vec3 waterCol = mix(deepSea, coastSea, smoothstep(0.45, 0.52, m0));

      vec3 lowLand = uLandColor * (0.76 + (h0 - m0) * 1.4 + m0 * 0.35);
      vec3 highRock = mix(vec3(0.52, 0.46, 0.40), vec3(0.92, 0.96, 1.0), smoothstep(0.75, 0.90, h0));
      vec3 landCol = mix(lowLand, highRock, smoothstep(0.62, 0.82, h0));

      vec3 surf = mix(waterCol, landCol, landMask);
      float polarIce = smoothstep(0.80, 0.91, abs(p.y) + (h0 - 0.5) * 0.14);
      surf = mix(surf, vec3(0.92, 0.96, 1.0), polarIce);

      vec3 sDir = normalize(uSunDir);
      vec3 vw = normalize(cameraPosition - vWorldPos);
      float gNdl = dot(wN, sDir);
      float bNdl = dot(nrm, sDir);
      float dayEnv = smoothstep(-0.16, 0.14, gNdl);

      vec3 rakeDir = normalize(vw * 0.42 + wT * 0.78 + wB * 0.46);
      float rakeLit = 0.66 + 0.52 * max(0.0, dot(nrm, rakeDir));
      float phaseLit = 0.12 + dayEnv * (0.18 + 0.96 * max(0.0, bNdl)) * mix(1.0, rakeLit, 0.25 * smoothstep(0.55, 0.98, gNdl) * zoomDetail);
      float fullLit = clamp(0.60 + 0.56 * max(0.0, dot(nrm, rakeDir)), 0.52, 1.18);
      float dayLit = mix(phaseLit, fullLit, uFullLight);

      vec3 halfV = normalize(sDir + vw);
      float spec = pow(max(0.0001, dot(nrm, halfV)), 34.0) * (1.0 - landMask) * 0.52 * max(0.0, smoothstep(-0.1, 0.2, bNdl));

      float ndv = clamp(dot(wN, vw), 0.0, 1.0);
      float fres = pow(max(0.0001, 1.0 - ndv), 3.0);
      vec3 col = surf * dayLit + vec3(spec) * (0.35 + 0.65 * dayEnv) + uAtmoColor * fres * (0.32 + 0.62 * max(0.0, gNdl + 0.3));
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const ORBIT_CLOUD_FRAG = `
    uniform float uTime;
    uniform float uSeed;
    uniform float uFullLight;
    uniform vec3 uSunDir;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;

    ${ORBIT_NOISE_GLSL}

    void main() {
      vec3 p = normalize(vObjPos);
      float baseC = oFbm(p * 4.8 + vec3(uTime * 0.018, 0.0, uSeed * 3.7));
      float wispC = oNoise(p * 16.0 + vec3(uTime * 0.024, 1.3, uSeed * 2.1));
      float c = baseC * 0.72 + wispC * 0.28;
      float alpha = smoothstep(0.54, 0.78, c) * 0.72;
      if (alpha < 0.02) discard;
      float ndl = dot(normalize(vWorldNorm), normalize(uSunDir));
      float lit = mix(mix(0.14, 1.02, smoothstep(-0.18, 0.38, ndl)), 1.0, uFullLight);
      gl_FragColor = vec4(vec3(0.95, 0.98, 1.0) * lit, alpha);
    }
  `;

  /* =================================================================
     TEXTURE LOADER (SAME-ORIGIN, ZERO CORS ISSUES)
     ================================================================= */
  function loadTex(THREE, key, url, isMilkyWay, opts) {
    const isHd = !!(opts && opts.hd);
    if (!isHd) engine.totalTextures++;
    const loader = new THREE.TextureLoader();
    return loader.load(
      url,
      (tex) => {
        if (isMilkyWay) {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.generateMipmaps = false;
        } else {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          try {
            tex.anisotropy = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy());
          } catch (_) {}
        }
        if (key === "saturn_ring") global.SkyRings.configureTexture(THREE, tex, engine.renderer);   // clamped, not repeated
        tex.needsUpdate = true;
        if (isHd) {
          // lazily loaded orbit-only textures: never touch globe/dome/cockpit
          delete engine.hdPending[key];
          if (engine.hdAbort && engine.hdAbort[key]) {
            delete engine.hdAbort[key];
            tex.dispose();
            return;
          }
          engine.textures[key] = tex;
          return;
        }
        engine.textures[key] = tex;
        engine.texturesLoaded++;
        onTextureReady(key, tex);
      },
      undefined,
      () => {
        // A failed Pro map retries the bundled file once; otherwise fall back to procedural shader colors.
        if (isHd && opts.fallbackUrl && !(engine.hdAbort && engine.hdAbort[key])) {
          loadTex(THREE, key, opts.fallbackUrl, false, { hd: true });
          return;
        }
        if (isHd && engine.hdPending) delete engine.hdPending[key];
      }
    );
  }

  /* Optional HD albedo / data maps per body, loaded lazily the first time a body is
     viewed in orbit3d (LRU of 3 bodies). To upgrade a body later, just drop the
     files into assets/planets/ and add / uncomment its entry here:
       map   = equirect albedo (sRGB)      nrm = tangent-space normal map (OpenGL, +Y up)
       night = city-light map (Earth)      brc = R bump / G roughness / B clouds (Earth)
     When no 'nrm' is listed the shader keeps its procedural relief path. */
  const ORBIT_BODY_TEXTURES = {
    Earth:   { map: "./assets/planets/earth_day_2k.webp", night: "./assets/planets/earth_night_2k.webp", brc: "./assets/planets/earth_brc_2k.webp" },
    Jupiter: { map: "./assets/planets/jupiter_2k.webp" },
    Saturn:  { map: "./assets/planets/saturn_2k.webp" },   // the ring profile is one small file, loaded at start (SkyRings.MAP_URL)
    Neptune: { map: "./assets/planets/neptune_2k.webp" },
    Pluto:   { map: "./assets/planets/pluto_2k.webp" },   // SKY-159: New Horizons
    Moon:    { map: "./assets/planets/moon_2k.jpg",    nrm: "./assets/planets/moon_nrm_1k.png" },
    Mars:    { map: "./assets/planets/mars_2k.jpg",    nrm: "./assets/planets/mars_nrm_1k.png" },
    Mercury: { map: "./assets/planets/mercury_2k.jpg", nrm: "./assets/planets/mercury_nrm_1k.png" },
    // Venus: the Celestia venus.jpg is a surface (radar) map, not cloud tops, so the shader keeps the 1k cloud-deck texture.
  };
  const ORBIT_HD_MAX_BODIES = 3;
  const hdKey = (bodyId, slot) => `${String(bodyId).toLowerCase()}_${slot}_hd`;

  engine.setOrbitTextureResolver = function (fn) {
    engine.orbitTextureResolver = typeof fn === "function" ? fn : null;
  };

  engine.ensureOrbitTextures = function (bodyId) {
    const spec = ORBIT_BODY_TEXTURES[bodyId];
    if (!spec || !global.THREE || !engine.renderer) return;
    if (!engine.hdLru) engine.hdLru = [];
    if (!engine.hdPending) engine.hdPending = {};
    if (!engine.hdAbort) engine.hdAbort = {};
    const i = engine.hdLru.indexOf(bodyId);
    if (i >= 0) engine.hdLru.splice(i, 1);
    engine.hdLru.push(bodyId); // most recent last
    Object.keys(spec).forEach((slot) => {
      const key = hdKey(bodyId, slot);
      if (engine.textures[key] || engine.hdPending[key]) {
        if (engine.hdAbort[key]) delete engine.hdAbort[key];
        return;
      }
      engine.hdPending[key] = true;
      const resolver = engine.orbitTextureResolver;
      if (!resolver) { loadTex(global.THREE, key, spec[slot], false, { hd: true }); return; }
      // Pro 4K maps come from signed URLs; anything but a URL falls back to the bundled 2K file.
      Promise.resolve().then(() => resolver(bodyId, slot)).catch(() => null)
        .then((url) => loadTex(global.THREE, key, url || spec[slot], false, url ? { hd: true, fallbackUrl: spec[slot] } : { hd: true }));
    });
    while (engine.hdLru.length > ORBIT_HD_MAX_BODIES) {
      const old = engine.hdLru.shift();
      const oldSpec = ORBIT_BODY_TEXTURES[old] || {};
      Object.keys(oldSpec).forEach((slot) => {
        const key = hdKey(old, slot);
        const tex = engine.textures[key];
        if (tex) {
          const orb = engine.orbit;
          if (orb && orb.planetMats) {
            Object.keys(orb.planetMats).forEach((k) => {
              const u = orb.planetMats[k].uniforms;
              ["uMap", "uNight", "uBrc", "uNrm"].forEach((un) => { if (u[un] && u[un].value === tex) u[un].value = null; });
            });
          }
          tex.dispose();
          delete engine.textures[key];
        } else if (engine.hdPending[key]) {
          engine.hdAbort[key] = true;
        }
      });
    }
  };

  /* SKY-067: swap in the 4K Milky Way once the app is idle, only when SkyDeviceTier says the device can afford it. */
  function scheduleMilkyWay4k(THREE) {
    const T = global.SkyDeviceTier;
    let maxTex = 0;
    try { maxTex = engine.renderer.capabilities.maxTextureSize; } catch (_) {}
    if (!T || !T.wants4kSky(T.readEnv(maxTex))) return;
    const idle = global.requestIdleCallback || ((fn) => setTimeout(fn, 1));
    setTimeout(() => idle(() => {
      new THREE.TextureLoader().load("./assets/nasa_milkyway_4k.webp", (tex) => {
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        const old = engine.textures.milkyway;
        engine.textures.milkyway = tex;
        engine.mwRes = "4k";
        onTextureReady("milkyway", tex);
        if (old && old !== tex) { try { old.dispose(); } catch (_) {} }
      });
    }, { timeout: 4000 }), 6000);
  }

  /* SKY-112: the universe map's backdrop. Magnified on a PC the sky photo breaks into grain that competes with the map, so
     that scene alone gets a small smoothed copy (halved in steps); its stars stay separate points. Built once. */
  function softSkyTexture(THREE, img) {
    if (engine.softSky) return engine.softSky;
    let src = img;
    for (const w of [1024, 512]) {
      const c = global.document.createElement("canvas");
      c.width = w; c.height = w / 2;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
      g.drawImage(src, 0, 0, c.width, c.height);
      src = c;
    }
    const t = new THREE.CanvasTexture(src);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return (engine.softSky = t);
  }

  function applyTextureToScene(key, tex, sceneKey) {
    if (key.endsWith("_hd")) return;
    if (key === "milkyway") {
      if (sceneKey === "system" && engine.system && engine.system.skyUniforms) {
        const u = engine.system.skyUniforms;
        let soft = tex;
        try { soft = softSkyTexture(global.THREE, tex.image); } catch (_) {}
        u.uMilkyWayMap.value = soft;
        u.uHasMap.value = 1.0;
      }
      const sc = engine[sceneKey];
      if (sceneKey !== "system" && sc && sc.skyUniforms) {
        sc.skyUniforms.uMilkyWayMap.value = tex;
        sc.skyUniforms.uHasMap.value = 1.0;
      }
    } else if (key === "earth") {
      if (sceneKey === "globe" && engine.globe && engine.globe.earthMat && engine.globe.earthMat.uniforms) {
        engine.globe.earthMat.uniforms.uMap.value = tex;
        engine.globe.earthMat.uniforms.uHasMap.value = 1.0;
      }
      if (sceneKey === "cockpit" && engine.cockpit && engine.cockpit.origEarthMat && engine.cockpit.origEarthMat.uniforms) {
        engine.cockpit.origEarthMat.uniforms.uMap.value = tex;
        engine.cockpit.origEarthMat.uniforms.uHasMap.value = 1.0;
      }
      if (sceneKey === "system" && engine.system && engine.system.mats.Earth) {
        engine.system.mats.Earth.uniforms.uMap.value = tex;
        engine.system.mats.Earth.uniforms.uHasMap.value = 1.0;
      }
    } else if (key === "earth_clouds") {
      if (sceneKey === "globe" && engine.globe && engine.globe.earthCloudMat) {
        engine.globe.earthCloudMat.map = tex;
        engine.globe.earthCloudMat.needsUpdate = true;
        if (engine.globe.earthClouds) engine.globe.earthClouds.visible = true;
      }
      if (sceneKey === "cockpit" && engine.cockpit && engine.cockpit.origCloudMat) {
        engine.cockpit.origCloudMat.map = tex;
        engine.cockpit.origCloudMat.needsUpdate = true;
        if (engine.cockpit.origClouds) engine.cockpit.origClouds.visible = true;
      }
      if (sceneKey === "orbit" && engine.orbit && engine.orbit.earthCloudMat) {
        engine.orbit.earthCloudMat.map = tex;
        engine.orbit.earthCloudMat.needsUpdate = true;
      }
    } else if (key === "saturn_ring") {
      const sc = engine[sceneKey];
      const u = sc && sc.saturnRingMat && sc.saturnRingMat.uniforms;
      if (u) { u.uMap.value = tex; u.uHasMap.value = 1; }
    } else {
      // Planetary maps: sun, moon, mercury, venus, mars, jupiter, saturn
      const cap = key.charAt(0).toUpperCase() + key.slice(1);
      if (sceneKey === "globe" && engine.globe && engine.globe.planets && engine.globe.planets[cap]) {
        const mat = engine.globe.planets[cap];
        if (mat.uniforms) {
          mat.uniforms.uMap.value = tex;
          if (mat.uniforms.uHasMap) mat.uniforms.uHasMap.value = 1.0;
          if (mat.uniforms.uUseTex) mat.uniforms.uUseTex.value = 1.0;
        }
      }
      if (sceneKey === "dome" && engine.dome && engine.dome.planets && engine.dome.planets[cap]) {
        const mat = engine.dome.planets[cap];
        if (mat.uniforms) {
          mat.uniforms.uMap.value = tex;
          if (mat.uniforms.uHasMap) mat.uniforms.uHasMap.value = 1.0;
          if (mat.uniforms.uUseTex) mat.uniforms.uUseTex.value = 1.0;
        }
      }
      if (sceneKey === "cockpit" && engine.cockpit && engine.cockpit.planetMaterials && engine.cockpit.planetMaterials[cap]) {
        const mat = engine.cockpit.planetMaterials[cap];
        if (mat.uniforms) {
          mat.uniforms.uMap.value = tex;
          if (mat.uniforms.uHasMap) mat.uniforms.uHasMap.value = 1.0;
          if (mat.uniforms.uUseTex) mat.uniforms.uUseTex.value = 1.0;
        }
      }
      if (sceneKey === "system" && engine.system && engine.system.mats[cap] && engine.system.mats[cap].uniforms) {
        engine.system.mats[cap].uniforms.uMap.value = tex;
        engine.system.mats[cap].uniforms.uHasMap.value = 1.0;
      }
      if (sceneKey === "orbit" && key === "sun" && engine.orbit && engine.orbit.stellarMat && engine.orbit.stellarMat.uniforms) {
        engine.orbit.stellarMat.uniforms.uMap.value = tex;
        engine.orbit.stellarMat.uniforms.uUseTex.value = 1.0;
      }
    }
  }

  function onTextureReady(key, tex) {
    if (key.endsWith("_hd")) return;
    ["globe", "dome", "cockpit", "orbit", "system"].forEach((scName) => {
      if (engine[scName]) applyTextureToScene(key, tex, scName);
    });
  }

  function ensurePlanetTextures(THREE) {
    if (engine.planetTexStarted || !THREE || !engine.renderer) return;
    engine.planetTexStarted = true;
    loadTex(THREE, "earth", "./assets/planets/earth.webp", false);
    loadTex(THREE, "earth_clouds", "./assets/planets/earth_clouds.webp", false);
    loadTex(THREE, "moon", "./assets/planets/moon.webp", false);
    loadTex(THREE, "mars", "./assets/planets/mars.webp", false);
    loadTex(THREE, "jupiter", "./assets/planets/jupiter.webp", false);
    loadTex(THREE, "saturn", "./assets/planets/saturn.webp", false);
    loadTex(THREE, "saturn_ring", global.SkyRings.MAP_URL, false);
    loadTex(THREE, "venus", "./assets/planets/venus.webp", false);
    loadTex(THREE, "mercury", "./assets/planets/mercury.webp", false);
    loadTex(THREE, "sun", "./assets/planets/sun.webp", false);
  }

  function ensureScene(sceneKey) {
    const THREE = global.THREE;
    if (!THREE || !engine.renderer) return null;
    if (engine[sceneKey]) return engine[sceneKey];
    if (sceneKey === "dome") initDomeScene(THREE);
    else if (sceneKey === "globe") initGlobeScene(THREE);
    else if (sceneKey === "cockpit") initCockpitScene(THREE);
    else if (sceneKey === "orbit") initOrbitScene(THREE);
    else if (sceneKey === "system") {
      try { initSystemScene(THREE); } catch (e) { engine.system = null; }
    }
    if (!engine[sceneKey]) return null;
    if (!engine.initializedScenes) engine.initializedScenes = new Set();
    engine.initializedScenes.add(sceneKey);
    if (sceneKey !== "dome") ensurePlanetTextures(THREE);
    Object.keys(engine.textures || {}).forEach((k) => {
      applyTextureToScene(k, engine.textures[k], sceneKey);
    });
    if (sceneKey === "globe" || sceneKey === "dome") {
      if (engine.cachedSkyStars) {
        engine.setSkyStars(engine.cachedSkyStars);
      } else if (engine.cachedStarArgs) {
        engine.setStarCatalog.apply(engine, engine.cachedStarArgs);
      }
    }
    return engine[sceneKey];
  }

  /* =================================================================
     STAR BUFFER BUILDER
     ================================================================= */
  function upperBoundMags(sorted, m) {
    let lo = 0, hi = sorted ? sorted.length : 0;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] <= m) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  function buildStarAttributes(masterStars, offlineStars, githubStars, randSeed) {
    const seen = new Set();
    const list = [];

    const addStar = (ra, dec, mag, bv, pmRA, pmDec) => {
      if (!Number.isFinite(ra) || !Number.isFinite(dec)) return;
      const key = `${Math.round(((ra % 360) + 360) % 360 * 6)}_${Math.round(dec * 6)}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push({
        ra: ((ra % 360) + 360) % 360,
        dec: Math.max(-89.9, Math.min(89.9, dec)),
        mag: Number.isFinite(mag) ? mag : 4.2,
        bv: Number.isFinite(bv) ? bv : 0.35,
        pmRA: pmRA || 0,
        pmDec: pmDec || 0,
      });
    };

    if (Array.isArray(masterStars)) {
      masterStars.forEach((s) => addStar(s.ra, s.dec, s.mag, s.bv, s.pmRA, s.pmDec));
    }
    if (Array.isArray(offlineStars)) {
      offlineStars.forEach((s) => addStar(s.ra, s.dec, s.mag, s.bv, 0, 0));
    }
    if (Array.isArray(githubStars)) {
      githubStars.forEach((s) => addStar(s.ra, s.dec, s.mag, s.bv != null ? s.bv : 0.25, 0, 0));
    }

    // SKY-196: plot only real catalogue stars (no synthetic random background dots).
    const rand = seededRand(randSeed || 90210);
    const n = list.length;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const mags = new Float32Array(n);
    const seeds = new Float32Array(n);
    const pms = new Float32Array(n * 2);

    for (let i = 0; i < n; i++) {
      const st = list[i];
      const v = raDecToLocalVec(st.ra, st.dec);
      positions[i * 3] = v[0];
      positions[i * 3 + 1] = v[1];
      positions[i * 3 + 2] = v[2];

      const rgb = bvToRgbArray(st.bv);
      colors[i * 3] = rgb[0];
      colors[i * 3 + 1] = rgb[1];
      colors[i * 3 + 2] = rgb[2];

      mags[i] = st.mag;
      seeds[i] = rand();
      pms[i * 2] = st.pmRA;
      pms[i * 2 + 1] = st.pmDec;
    }

    return { n, positions, colors, mags, seeds, pms };
  }

  function createPlanetMaterial(THREE, baseHex, rimHex, ambient, emissive) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0.0 },
        uBaseColor: { value: new THREE.Color(baseHex) },
        uSunDir: { value: new THREE.Vector3(0.6, 0.4, 0.7) },
        uRimColor: { value: new THREE.Color(rimHex) },
        uAmbient: { value: ambient },
        uEmissive: { value: emissive || 0.0 },
      },
      vertexShader: PLANET_VERT,
      fragmentShader: PLANET_FRAG,
    });
  }

  function createPlanetRegistry(THREE, radiusBase, withSaturnRingMatTarget, extraIds) {
    const sphereGeo = new THREE.SphereGeometry(radiusBase, 32, 24);
    const defs = {
      Sun:     { base: "#FFD98E", rim: "#FFAA44", amb: 1.0, em: 1.0 },
      Moon:    { base: "#E8E6DF", rim: "#D4D2CA", amb: 0.14, em: 0.0 },
      Mercury: { base: "#B8C4D4", rim: "#96A2B4", amb: 0.25, em: 0.0 },
      Venus:   { base: "#F7E7C4", rim: "#FFD99B", amb: 0.42, em: 0.0 },
      Mars:    { base: "#E06A4E", rim: "#F08C6A", amb: 0.24, em: 0.0 },
      Jupiter: { base: "#E6C79C", rim: "#F5DCBC", amb: 0.34, em: 0.0 },
      Saturn:  { base: "#DFC896", rim: "#F0DFA8", amb: 0.36, em: 0.0 },
    };
    /* SKY-121: worlds only the cockpit flies to; the globe and the dome draw what they drew */
    const extras = {
      Uranus:  { base: "#86B6BD", rim: "#A9DDE3", amb: 0.34, em: 0.0 },
      Neptune: { base: "#4F74D9", rim: "#7F9CEB", amb: 0.32, em: 0.0 },
      Pluto:   { base: "#A8937B", rim: "#CDB59A", amb: 0.24, em: 0.0 },
      Earth:   { base: "#3D6FB6", rim: "#8FC0FF", amb: 0.26, em: 0.0 },
    };
    (extraIds || []).forEach((k) => { defs[k] = extras[k]; });
    const mats = {};
    const groups = {};
    Object.keys(defs).forEach((k) => {
      const d = defs[k];
      const g = new THREE.Group();
      const mat = createPlanetMaterial(THREE, d.base, d.rim, d.amb, d.em);
      const mesh = new THREE.Mesh(sphereGeo, mat);
      g.add(mesh);

      if (k === "Saturn") {
        // SKY-123: the measured rings, the same shader in every scene
        const R = global.SkyRings;
        const ringMat = R.material(THREE, { unit: radiusBase, fromModel: true });
        ringMat.uniforms.uSunDir.value.set(0.68, 0.35, 0.64).normalize();
        const ringMesh = new THREE.Mesh(new THREE.RingGeometry(radiusBase * R.INNER, radiusBase * R.OUTER, 96, 1), ringMat);
        ringMesh.rotation.x = Math.PI * 0.5 - 26.7 * DEG;
        ringMesh.rotation.y = 0.28;
        g.add(ringMesh);
        withSaturnRingMatTarget.saturnRingMat = ringMat;
      }

      if (k === "Sun") {
        const coronaMat = limbGlowMaterial(THREE, "#FFCC66", 1.28, 1.6, 1.05);
        const corona = new THREE.Mesh(new THREE.SphereGeometry(radiusBase * 1.28, 24, 16), coronaMat);
        g.add(corona);
      }

      mats[k] = mat;
      groups[k] = g;
    });
    return { mats, groups };
  }

  /* =================================================================
     INITIALIZE GLOBE (3D), DOME (2D) & COCKPIT SCENES
     ================================================================= */

  // ---------------------------------------------------------------------------
  // Realistic space starfield (cockpit + orbit): real HIP stars to mag 7 (hip7.bin)
  // plus procedural faint stars concentrated along the galactic plane.
  // ---------------------------------------------------------------------------
  const SPACE_STAR_VERT = `
    attribute vec3 aColor;
    attribute float aMag;
    uniform float uDpr, uExposure, uLimit, uLensOn, uLensRs;
    uniform float uRelBeta, uRelGamma, uRelVisibleOnly, uSpecOn, uSpecEnergy, uNightVision;
    uniform vec3 uLensPos, uRelNoseWorld;
    varying vec3 vColor;
    varying float vAlpha, vHalo, vNightVision;

    vec3 spaceBbCol(float Tk) {
      float T = clamp(Tk, 1000.0, 40000.0) / 100.0;
      float r = T <= 66.0 ? 1.0 : clamp(1.292936 * pow(T - 60.0, -0.1332047), 0.0, 1.0);
      float g = T <= 66.0 ? clamp(0.3900816 * log(T) - 0.6318414, 0.0, 1.0)
                          : clamp(1.1298909 * pow(T - 60.0, -0.0755148), 0.0, 1.0);
      float b = T >= 66.0 ? 1.0 : (T <= 19.0 ? 0.0 : clamp(0.5432068 * log(T - 10.0) - 1.1962541, 0.0, 1.0));
      return vec3(r, g, b);
    }
    float planckChannel(float lamM, float T) {
      float x = clamp(0.01438777 / (lamM * max(80.0, T)), 0.001, 50.0);
      return 1.0 / max(1e-20, exp(x) - 1.0);
    }

    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float gain = 1.0;
      vec3 col = aColor;
      if (uLensOn > 0.5) {
        vec3 toL = uLensPos - cameraPosition;
        float D = length(toL);
        vec3 l = toL / D;
        vec3 s = normalize(wp.xyz - cameraPosition);
        float cb = dot(s, l);
        if (cb > 0.0) {
          float beta = acos(clamp(cb, -1.0, 1.0));
          float thE2 = 2.0 * uLensRs / D;
          float th = min(3.1, 0.5 * (beta + sqrt(beta * beta + 4.0 * thE2)));
          vec3 pp = s - l * cb;
          float pl = length(pp);
          pp = pl > 1e-6 ? pp / pl : vec3(0.0);
          float u = beta / sqrt(thE2);
          gain = min(6.0, (u * u + 2.0) / (u * sqrt(u * u + 4.0) + 1e-4));
          if (th < asin(min(1.0, 2.598 * uLensRs / D)) * 1.02) gain = 0.0;
          wp.xyz = cameraPosition + (l * cos(th) + pp * sin(th)) * 900.0;
        }
      }
      if (uRelBeta > 0.005) {
        vec3 nose = normalize(uRelNoseWorld);
        vec3 s = normalize(wp.xyz - cameraPosition);
        float ct = dot(s, nose);
        vec3 perp = s - nose * ct;
        vec3 sPrime = normalize(nose * (ct + uRelBeta) + perp / uRelGamma);
        wp.xyz = cameraPosition + sPrime * 900.0;
        float delta = uRelGamma * (1.0 + uRelBeta * ct);
        float T0 = mix(3600.0, 14000.0, clamp(aColor.b - aColor.r + 0.5, 0.0, 1.0));
        float Tp = clamp(T0 * delta, 60.0, 2.0e7);
        col = mix(vec3(0.8, 0.25, 0.08), spaceBbCol(Tp), smoothstep(900.0, 2400.0, Tp));
        if (uRelVisibleOnly > 0.5) {
          float num = 0.28 * planckChannel(610e-9, Tp) + 0.50 * planckChannel(545e-9, Tp) + 0.22 * planckChannel(450e-9, Tp);
          float den = 0.28 * planckChannel(610e-9, T0) + 0.50 * planckChannel(545e-9, T0) + 0.22 * planckChannel(450e-9, T0);
          float visRatio = num / max(1e-25, den);
          gain *= clamp(visRatio / max(1e-4, delta * delta), 0.0, 6.0);
        } else {
          gain *= clamp(delta * delta, 0.0, 40.0);
        }
      }
      if (uSpecOn > 0.5 && (uSpecEnergy < -1.5 || uSpecEnergy > 1.5)) {
        gain *= 0.22;
      }
      gl_Position = projectionMatrix * viewMatrix * wp;
      float flux = pow(10.0, -0.4 * (aMag - 6.0)) * uExposure * gain;
      gl_PointSize = clamp((1.35 + 0.9 * log2(1.0 + flux)) * uDpr, 1.0 * uDpr, 14.0 * uDpr);
      vAlpha = clamp(flux * 0.9, 0.05, 1.0) * smoothstep(uLimit + 0.5, uLimit - 0.5, aMag);
      if (gain <= 0.002) vAlpha = 0.0;
      vHalo = smoothstep(1.5, -1.0, aMag);
      vColor = col;
      vNightVision = uNightVision;
    }
  `;
  const SPACE_STAR_FRAG = `
    varying vec3 vColor;
    varying float vAlpha, vHalo, vNightVision;
    void main() {
      vec2 q = gl_PointCoord - 0.5;
      float r2 = dot(q, q) * 4.0;
      if (r2 > 1.0) discard;
      float core = exp(-r2 * 16.0), halo = exp(-r2 * 3.5) * 0.28 * vHalo;
      float airy = exp(-pow(sqrt(r2) - 0.52, 2.0) * 32.0) * 0.16 * vHalo;
      vec3 c = mix(vColor, vec3(1.0), core * 0.5);
      if (vNightVision > 0.5) {
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = vec3(l * 1.05, l * 0.12, l * 0.12);
      }
      gl_FragColor = vec4(c, clamp((core + halo + airy) * vAlpha, 0.0, 1.0));
    }
  `;

  // Helland blackbody fit, T in K -> linear-ish rgb 0..1
  function bbColorJS(T) {
    const t = Math.max(1000, Math.min(40000, T)) / 100;
    const r = t <= 66 ? 1 : Math.max(0, Math.min(1, 1.292936 * Math.pow(t - 60, -0.1332047)));
    const g = t <= 66 ? Math.max(0, Math.min(1, 0.3900816 * Math.log(t) - 0.6318414))
                      : Math.max(0, Math.min(1, 1.1298909 * Math.pow(t - 60, -0.0755148)));
    const b = t >= 66 ? 1 : (t <= 19 ? 0 : Math.max(0, Math.min(1, 0.5432068 * Math.log(t - 10) - 1.1962541)));
    return [r, g, b];
  }
  function bvToStarRgb(bv) {
    const b = Math.max(-0.4, Math.min(2.0, bv));
    const T = 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62));
    const c = bbColorJS(T);
    return [c[0] * 0.65 + 0.35, c[1] * 0.65 + 0.35, c[2] * 0.65 + 0.35];
  }

  function galToLocal(l, b, R) {
    const cb = Math.cos(b);
    const gx = cb * Math.cos(l), gy = cb * Math.sin(l), gz = Math.sin(b);
    const x = -0.0548756 * gx + 0.4941094 * gy - 0.8676661 * gz;
    const y = -0.8734371 * gx - 0.4448296 * gy - 0.1980764 * gz;
    const z = -0.4838350 * gx + 0.7469822 * gy + 0.4559838 * gz;
    return [x * R, z * R, y * R];
  }

  // realStars: array of [ra, dec, mag, bv] (flat Float32Array of 4*n or array of arrays)
  function buildSpaceStarGeometry(THREE, realStars, nFaint, seed) {
    const nReal = realStars ? realStars.length / 4 : 0;
    const N = nReal + nFaint;
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), mag = new Float32Array(N);
    const R = 900;
    for (let i = 0; i < nReal; i++) {
      const v = raDecToLocalVec(realStars[i * 4], realStars[i * 4 + 1]);
      pos[i * 3] = v[0] * R; pos[i * 3 + 1] = v[1] * R; pos[i * 3 + 2] = v[2] * R;
      mag[i] = realStars[i * 4 + 2];
      const c = bvToStarRgb(realStars[i * 4 + 3]);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const rand = seededRand(seed || 5521);
    const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rand()))) * Math.cos(6.2831853 * rand());
    const k = Math.pow(10, 0.42 * 1.5) - 1;
    for (let j = 0; j < nFaint; j++) {
      const i = nReal + j;
      const sel = rand();
      let l, b;
      if (sel < 0.55) { l = rand() * 6.2831853; b = (rand() < 0.5 ? -1 : 1) * (-9 * Math.log(Math.max(1e-6, rand()))) * DEG; }
      else if (sel < 0.65) { l = gauss() * 12 * DEG; b = gauss() * 8 * DEG; }
      else { l = rand() * 6.2831853; b = Math.asin(rand() * 2 - 1); }
      b = Math.max(-1.5, Math.min(1.5, b));
      const v = galToLocal(l, b, R);
      pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2];
      mag[i] = 7 + Math.log10(1 + rand() * k) / 0.42;
      const q = rand();
      const bv = q < 0.3 ? -0.1 + rand() * 0.5 : (q < 0.8 ? 0.5 + rand() * 0.6 : 1.1 + rand() * 0.5);
      const c = bvToStarRgb(bv);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aMag", new THREE.BufferAttribute(mag, 1));
    return g;
  }

  function fallbackRealStars() {
    const a = engine.cachedStarArgs;
    const out = [];
    if (a) {
      [a[0], a[2]].forEach((arr) => {
        if (Array.isArray(arr)) arr.forEach((s) => {
          if (s && Number.isFinite(s.ra) && Number.isFinite(s.dec)) out.push(s.ra, s.dec, Number.isFinite(s.mag) ? s.mag : 5, Number.isFinite(s.bv) ? s.bv : 0.65);
        });
      });
    }
    return Float32Array.from(out);
  }

  function spaceFaintCount() {
    try { return global.matchMedia && global.matchMedia("(pointer:coarse)").matches ? 14000 : 26000; } catch (e) { return 14000; }
  }

  function makeSpaceStarMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uDpr: { value: 1 }, uExposure: { value: 1.8 }, uLimit: { value: 8.3 },
        uLensOn: { value: 0 }, uLensRs: { value: 0.4 }, uLensPos: { value: new THREE.Vector3() },
        uRelBeta: { value: 0 }, uRelGamma: { value: 1 }, uRelVisibleOnly: { value: 1 },
        uRelNoseWorld: { value: new THREE.Vector3(0, 0, -1) },
        uSpecOn: { value: 0 }, uSpecEnergy: { value: 0.35 }, uNightVision: { value: 0 },
      },
      vertexShader: SPACE_STAR_VERT,
      fragmentShader: SPACE_STAR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  function makeSpaceStarPoints(THREE) {
    if (!engine._spaceGeo) engine._spaceGeo = buildSpaceStarGeometry(THREE, engine._hip7 || fallbackRealStars(), spaceFaintCount(), 5521);
    const mat = makeSpaceStarMaterial(THREE);
    const pts = new THREE.Points(engine._spaceGeo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = -50;
    (engine._spacePts = engine._spacePts || []).push(pts);
    return { pts, mat };
  }

  function ensureHip7(THREE) {
    if (engine._hip7State) return;
    engine._hip7State = "loading";
    try {
      fetch("./assets/stars/hip7.bin").then((r) => { if (!r.ok) throw new Error("hip7 " + r.status); return r.arrayBuffer(); }).then((buf) => {
        const dv = new DataView(buf);
        const n = dv.getUint32(4, true);
        const arr = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          const o = 8 + i * 8;
          arr[i * 4] = (dv.getInt16(o, true) + 18000) / 100;
          arr[i * 4 + 1] = dv.getInt16(o + 2, true) / 100;
          arr[i * 4 + 2] = dv.getInt16(o + 4, true) / 1000;
          arr[i * 4 + 3] = dv.getInt16(o + 6, true) / 1000;
        }
        engine._hip7 = arr;
        engine._hip7State = "ready";
        const old = engine._spaceGeo;
        engine._spaceGeo = buildSpaceStarGeometry(THREE, arr, spaceFaintCount(), 5521);
        (engine._spacePts || []).forEach((p) => { p.geometry = engine._spaceGeo; });
        if (old) old.dispose();
      }).catch(() => { engine._hip7State = "error"; });
    } catch (e) { engine._hip7State = "error"; }
  }

  // Rotate a celestial root so that the target's real RA/Dec lies on -Z with celestial north up.
  const _oc = {};
  function orientCelestial(THREE, root, ra, dec) {
    if (!_oc.v) { _oc.f = new THREE.Vector3(); _oc.pole = new THREE.Vector3(); _oc.r = new THREE.Vector3(); _oc.u = new THREE.Vector3(); _oc.m = new THREE.Matrix4(); }
    const t = raDecToLocalVec(ra || 0, dec || 0);
    const f = _oc.f.set(t[0], t[1], t[2]).normalize();
    const pole = Math.abs(f.y) > 0.98 ? _oc.pole.set(1, 0, 0) : _oc.pole.set(0, 1, 0);
    const r = _oc.r.crossVectors(f, pole).normalize();
    const u = _oc.u.crossVectors(r, f).normalize();
    // The local sky frame (cos d cos a, sin d, cos d sin a) is the true EQJ frame with y/z swapped
    // (det -1), so a proper rotation alone mirrors the sky. world = rows(-r, u, -f) . local gives the
    // true sky (east to the left when looking out with north up): rows(-r,u,-f) . diag(1,1,-1) is a
    // proper rotation and the scale (1,1,-1) restores the swap.
    _oc.m.set(-r.x, -r.y, r.z, 0, u.x, u.y, -u.z, 0, -f.x, -f.y, f.z, 0, 0, 0, 0, 1);
    _oc.v = 1;
    root.quaternion.setFromRotationMatrix(_oc.m);
    root.scale.set(1, 1, -1);
  }

  /* SKY-159: Pluto's IAU north points below the ecliptic. Its whole anchored frame (sky, Sun, globe, moon) is turned so that
     north is up on screen; drags and lat / lon readouts then work as for any other world. */
  const NORTH_UP = { Pluto: 1 };
  function northUpTurn(THREE, poleWorld) {
    return new THREE.Quaternion().setFromUnitVectors(poleWorld.clone().normalize(), new THREE.Vector3(0, 1, 0));
  }

  // Pure helper: EQJ vector -> orbit/cockpit world frame, for a sky anchored on (raDeg, decDeg).
  // Returns a Matrix3 whose rows are (-r, u, -f) applied after the EQJ->local y/z swap (det +1).
  function eqjToWorldMat(THREE, raDeg, decDeg, out) {
    const t = raDecToLocalVec(raDeg || 0, decDeg || 0);
    const f = new THREE.Vector3(t[0], t[1], t[2]).normalize();
    const pole = Math.abs(f.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const r = new THREE.Vector3().crossVectors(f, pole).normalize();
    const u = new THREE.Vector3().crossVectors(r, f).normalize();
    const m = out || new THREE.Matrix3();
    // rows(-r,u,-f) . PSWAP(x,y,z -> x,z,y)
    m.set(-r.x, -r.z, -r.y, u.x, u.z, u.y, -f.x, -f.z, -f.y);
    return m;
  }
  const _rtTmp = {};
  function rtTmp(THREE) {
    if (!_rtTmp.v) {
      _rtTmp.v = new THREE.Vector3(); _rtTmp.a = new THREE.Vector3(); _rtTmp.b = new THREE.Vector3(); _rtTmp.c = new THREE.Vector3();
      _rtTmp.m4 = new THREE.Matrix4(); _rtTmp.q = new THREE.Quaternion(); _rtTmp.q2 = new THREE.Quaternion();
      _rtTmp.pswap = new THREE.Matrix3().set(1, 0, 0, 0, 0, 1, 0, 1, 0);
      _rtTmp.up = new THREE.Vector3(0, 1, 0);
    }
    return _rtTmp;
  }
  /* planetRoot frame: real-time pole/node basis, or the stylised axial tilt about world Z */
  function setPlanetFrame(orb, tiltDeg, rt) {
    if (rt && orb.rtQuat) orb.planetRoot.quaternion.copy(orb.rtQuat);
    else orb.planetRoot.rotation.set(0, 0, (tiltDeg || 0) * DEG);
  }


  // ---------------------------------------------------------------------------
  // Black hole full-screen lensing pass (see blackhole-shaders.js)
  // ---------------------------------------------------------------------------
  function getBhLutTexture(THREE) {
    if (engine._bhLutTex) return engine._bhLutTex;
    const PC = global.SkyPhysicsCore;
    if (!PC || !PC.buildSchwarzschildLUT) return null;
    const L = PC.buildSchwarzschildLUT(512);
    const tex = new THREE.DataTexture(L.rgba, L.size, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    engine._bhLutMeta = L;
    engine._bhLutTex = tex;
    return tex;
  }

  function makeBlackHolePass(THREE, skyUniforms) {
    const BS = global.SkyBlackHoleShaders;
    if (!BS) return null;
    const coarse = (() => { try { return global.matchMedia && global.matchMedia("(pointer:coarse)").matches; } catch (e) { return false; } })();
    const steps = coarse ? 56 : 120;
    const lutTex = getBhLutTexture(THREE);
    const L = engine._bhLutMeta;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMilkyWayMap: skyUniforms.uMilkyWayMap, uHasMap: skyUniforms.uHasMap,
        uDeflectLut: { value: lutTex }, uHasLut: { value: lutTex ? 1.0 : 0.0 },
        uLutLogMin: { value: L ? L.logMin : -9.21034 },
        uLutLogMax: { value: L ? L.logMax : 4.78749 },
        uLutMaxPhi: { value: L ? L.maxPhi : 12.0 },
        uSpecTex: { value: null }, uHasSpecTex: { value: 0.0 },
        uHawkingGlow: { value: 0.0 }, uSpecOn: { value: 0.0 }, uSpecEnergy: { value: 0.35 }, uNightVision: { value: 0.0 },
        uExposure: skyUniforms.uExposure, uGamma: skyUniforms.uGamma,
        uCosmicTint: skyUniforms.uCosmicTint, uFloor: skyUniforms.uFloor,
        uSteps: { value: steps }, uDtK: { value: 120 / steps },
        uDiskI: { value: 0 }, uDiskT: { value: 9000 }, uDiskOut: { value: 14 }, uTime: { value: 0 }, uRs: { value: 0.4 },
        uCamPos: { value: new THREE.Vector3() }, uBhPos: { value: new THREE.Vector3() },
        uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
        uToDisk: { value: new THREE.Matrix3() }, uFromDisk: { value: new THREE.Matrix3() }, uSkyInv: { value: new THREE.Matrix3() },
      },
      vertexShader: BS.VERT, fragmentShader: BS.FRAG,
      depthTest: false, depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -100;
    mesh.visible = false;
    return mesh;
  }

  const _bh = {};
  /* Feed the pass + star lens for the current frame. normal = disk normal (world). */
  function setBlackHoleFrame(THREE, scene, pass, cam, spaceMat, skyBox, celestialRoot, bhPos, rs, bhData, normal, timeSec, opts) {
    if (!_bh.m4) { _bh.m4 = new THREE.Matrix4(); _bh.ex = new THREE.Vector3(); _bh.ez = new THREE.Vector3(); _bh.n = new THREE.Vector3(); _bh.m3 = new THREE.Matrix3(); _bh.m3b = new THREE.Matrix3(); }
    cam.updateMatrixWorld(true);
    const u = pass.material.uniforms;
    u.uCamPos.value.copy(cam.position);
    u.uInvProj.value.copy(cam.projectionMatrixInverse);
    u.uCamWorld.value.copy(cam.matrixWorld);
    u.uBhPos.value.copy(bhPos);
    u.uRs.value = rs;
    u.uTime.value = timeSec;
    u.uDiskI.value = bhData.diskI || 0;
    u.uDiskT.value = bhData.diskT || 9000;
    u.uDiskOut.value = bhData.diskOut || 14;
    if (opts) {
      if (u.uHawkingGlow) u.uHawkingGlow.value = opts.hawkingGlow || 0;
      if (u.uSpecOn) u.uSpecOn.value = opts.specOn || 0;
      if (u.uSpecEnergy) u.uSpecEnergy.value = opts.specEnergy != null ? opts.specEnergy : 0.35;
      if (u.uSpecTex) u.uSpecTex.value = opts.specTex || null;
      if (u.uHasSpecTex) u.uHasSpecTex.value = opts.hasSpecTex || 0;
      if (u.uNightVision) u.uNightVision.value = opts.nightVis || 0;
    }
    const n = _bh.n.copy(normal).normalize();
    const ref = Math.abs(n.x) < 0.9 ? _bh.ez.set(1, 0, 0) : _bh.ez.set(0, 0, 1);
    const ex = _bh.ex.crossVectors(n, ref).normalize();
    const ez = _bh.ez.crossVectors(ex, n).normalize();
    u.uToDisk.value.set(ex.x, ex.y, ex.z, n.x, n.y, n.z, ez.x, ez.y, ez.z);
    u.uFromDisk.value.copy(u.uToDisk.value).transpose();
    celestialRoot.updateMatrixWorld(true);
    u.uSkyInv.value.setFromMatrix4(celestialRoot.matrixWorld).transpose();
    pass.visible = true;
    skyBox.visible = false;
    const sm = spaceMat.uniforms;
    sm.uLensOn.value = 1;
    sm.uLensPos.value.copy(bhPos);
    sm.uLensRs.value = rs;
  }
  function clearBlackHoleFrame(pass, skyBox, spaceMat) {
    if (pass) pass.visible = false;
    skyBox.visible = true;
    spaceMat.uniforms.uLensOn.value = 0;
  }

  // Adaptive resolution: drop pixel ratio when frames run slow, recover when fast
  function adaptPixelRatio(maxPr) {
    const prCap = maxPr || engine.dpr;
    const nowMs = (typeof performance !== "undefined" ? performance.now() : Date.now());
    const dtMs = nowMs - (engine.orbPerfLast || nowMs);
    engine.orbPerfLast = nowMs;
    if (dtMs >= 6 && dtMs < 500) {
      engine.orbEma = engine.orbEma ? engine.orbEma * 0.9 + dtMs * 0.1 : dtMs;
      const pr = engine.renderer.getPixelRatio();
      if (engine.orbEma > 25 && pr > 1.0) {
        engine.orbSlow = (engine.orbSlow || 0) + dtMs;
        if (engine.orbSlow > 1500) { engine.renderer.setPixelRatio(Math.max(1, pr - 0.25)); engine.orbSlow = 0; engine.orbFast = 0; }
      } else if (engine.orbEma < 18 && pr < prCap) {
        engine.orbFast = (engine.orbFast || 0) + dtMs;
        if (engine.orbFast > 4000) { engine.renderer.setPixelRatio(Math.min(prCap, pr + 0.25)); engine.orbFast = 0; engine.orbSlow = 0; }
      } else { engine.orbSlow = 0; engine.orbFast = 0; }
    }
  }

  function initGlobeScene(THREE) {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

    // Outer parallax background starfield (radius 18)
    const rand = seededRand(4411);
    const bgN = 450;
    const bgPos = new Float32Array(bgN * 3);
    const bgCol = new Float32Array(bgN * 3);
    const bgMag = new Float32Array(bgN);
    const bgSeed = new Float32Array(bgN);
    const bgPm = new Float32Array(bgN * 2);
    for (let i = 0; i < bgN; i++) {
      const th = rand() * Math.PI * 2;
      const ph = Math.acos(rand() * 2 - 1);
      const R = 14 + rand() * 8;
      bgPos[i * 3] = R * Math.sin(ph) * Math.cos(th);
      bgPos[i * 3 + 1] = R * Math.cos(ph);
      bgPos[i * 3 + 2] = R * Math.sin(ph) * Math.sin(th);
      bgCol[i * 3] = 0.85; bgCol[i * 3 + 1] = 0.90; bgCol[i * 3 + 2] = 1.0;
      bgMag[i] = 2.8 + rand() * 2.5;
      bgSeed[i] = rand();
    }
    const bgGeo = new THREE.BufferGeometry();
    bgGeo.setAttribute("position", new THREE.BufferAttribute(bgPos, 3));
    bgGeo.setAttribute("aColor", new THREE.BufferAttribute(bgCol, 3));
    bgGeo.setAttribute("aMag", new THREE.BufferAttribute(bgMag, 1));
    bgGeo.setAttribute("aSeed", new THREE.BufferAttribute(bgSeed, 1));
    bgGeo.setAttribute("aPm", new THREE.BufferAttribute(bgPm, 2));
    const bgMat = new THREE.ShaderMaterial({
      uniforms: {
        uDpr: { value: 1 },
        uTime: { value: 0 },
        uSizeScale: { value: 0.72 },
        uYearOffset: { value: 0 },
        uGlobeMode: { value: 0 },
        uFadeDay: { value: 0.65 },
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bgStars = new THREE.Points(bgGeo, bgMat);
    scene.add(bgStars);

    // Outer Luxury Crystal Fresnel Rim
    const rimGeo = new THREE.SphereGeometry(1.005, 64, 48);
    const rimMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color("#9CC8FF") },
        uPower: { value: 3.4 },
        uIntensity: { value: 0.55 },
      },
      vertexShader: FRESNEL_VERT,
      fragmentShader: FRESNEL_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);
    scene.add(rimMesh);

    // Inner Equatorial Sky Group (matrixAutoUpdate = false)
    const skyGroup = new THREE.Group();
    skyGroup.matrixAutoUpdate = false;
    scene.add(skyGroup);

    const skyUniforms = {
      uMilkyWayMap: { value: null },
      uHasMap: { value: 0 },
      uSpecTex: { value: null },
      uHasSpecTex: { value: 0 },
      uAlpha: { value: 0.72 },
      uExposure: { value: 1.05 },
      uModeGlobe: { value: 1.0 },
      uXray: { value: 0 },
      uAtmo: { value: 0 },
      uYearOffset: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uCosmicTint: { value: new THREE.Vector3(1, 1, 1) },
      uGamma: { value: 1.0 },
      uFloor: { value: new THREE.Vector3(0, 0, 0) },
      uSpecOn: { value: 0 },
      uSpecEnergy: { value: 0.35 },
      uNightVision: { value: 0 },
      uRelBeta: { value: 0 },
      uRelGamma: { value: 1 },
      uRelVisibleOnly: { value: 1 },
      uRelNoseWorld: { value: new THREE.Vector3(0, 0, -1) },
      uSkyInvMat: { value: new THREE.Matrix3() },
    };
    const milkyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const milkyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.985, 64, 48), milkyMat);
    skyGroup.add(milkyMesh);

    const starMat = new THREE.ShaderMaterial({
      uniforms: {
        uDpr: { value: 1 },
        uTime: { value: 0 },
        uSizeScale: { value: 0.85 },
        uYearOffset: { value: 0 },
        uGlobeMode: { value: 1.0 },
        uFadeDay: { value: 1.0 },
        uNightVision: { value: 0.0 },
        uBloomBoost: { value: 1.0 },
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(new THREE.BufferGeometry(), starMat);
    starPoints.scale.setScalar(0.968);
    skyGroup.add(starPoints);

    // 3D Textured Earth Core inside center of Celestial Sphere (radius 0.165)
    const earthGroup = new THREE.Group();
    const earthMat = createPlanetMaterial(THREE, "#2B74B8", "#6EB9FF", 0.36, 0.0);
    const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(0.165, 36, 24), earthMat);
    earthGroup.add(earthMesh);

    const earthCloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const earthClouds = new THREE.Mesh(new THREE.SphereGeometry(0.169, 32, 20), earthCloudMat);
    earthClouds.visible = false;   // shown once the cloud map loads
    earthGroup.add(earthClouds);

    const earthAtmoMat = limbGlowMaterial(THREE, "#68B6FF", 1.03, 2.0, 0.8);
    earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.165 * 1.03, 32, 20), earthAtmoMat));
    scene.add(earthGroup);

    // Planets placed directly in horizontal world coords (det=+1) on radius 0.945
    const globeObj = {
      scene, cam, bgStars, bgMat, rimMesh, skyGroup, skyUniforms, milkyMesh, starPoints, starMat,
      earthGroup, earthMesh, earthClouds, earthMat, earthCloudMat, planets: {}, planetGroups: {}, saturnRingMat: null,
    };
    const pReg = createPlanetRegistry(THREE, 1.0, globeObj);
    globeObj.planets = pReg.mats;
    globeObj.planetGroups = pReg.groups;
    Object.keys(pReg.groups).forEach((k) => {
      pReg.groups[k].visible = false;
      scene.add(pReg.groups[k]);
    });

    engine.globe = globeObj;
  }

  function initDomeScene(THREE) {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(64, 1, 0.5, 2500);
    cam.position.set(0, 0, 0);

    const skyGroup = new THREE.Group();
    skyGroup.matrixAutoUpdate = false;
    scene.add(skyGroup);

    const skyUniforms = {
      uMilkyWayMap: { value: null },
      uHasMap: { value: 0 },
      uSpecTex: { value: null },
      uHasSpecTex: { value: 0 },
      uAlpha: { value: 1.0 },
      uExposure: { value: 1.15 },
      uModeGlobe: { value: 0.0 },
      uXray: { value: 0 },
      uAtmo: { value: 0 },
      uYearOffset: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uCosmicTint: { value: new THREE.Vector3(1, 1, 1) },
      uGamma: { value: 1.0 },
      uFloor: { value: new THREE.Vector3(0, 0, 0) },
      uSpecOn: { value: 0 },
      uSpecEnergy: { value: 0.35 },
      uNightVision: { value: 0 },
      uRelBeta: { value: 0 },
      uRelGamma: { value: 1 },
      uRelVisibleOnly: { value: 1 },
      uRelNoseWorld: { value: new THREE.Vector3(0, 0, -1) },
      uSkyInvMat: { value: new THREE.Matrix3() },
    };
    const milkyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const milkyMesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 72, 48), milkyMat);
    skyGroup.add(milkyMesh);

    const starMat = new THREE.ShaderMaterial({
      uniforms: {
        uDpr: { value: 1 },
        uTime: { value: 0 },
        uSizeScale: { value: 1.18 },
        uYearOffset: { value: 0 },
        uGlobeMode: { value: 0.0 },
        uFadeDay: { value: 1.0 },
        uNightVision: { value: 0.0 },
        uBloomBoost: { value: 1.0 },
      },
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(new THREE.BufferGeometry(), starMat);
    starPoints.scale.setScalar(900);
    skyGroup.add(starPoints);

    const domeObj = {
      scene, cam, skyGroup, skyUniforms, milkyMesh, starPoints, starMat,
      planets: {}, planetGroups: {}, saturnRingMat: null,
    };
    const pReg = createPlanetRegistry(THREE, 1.0, domeObj);
    domeObj.planets = pReg.mats;
    domeObj.planetGroups = pReg.groups;
    Object.keys(pReg.groups).forEach((k) => {
      pReg.groups[k].visible = false;
      scene.add(pReg.groups[k]);
    });

    engine.dome = domeObj;
  }

  function initCockpitScene(THREE) {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(60, 1, 0.05, 3000);
    cam.position.set(0, 0, 0);
    cam.rotation.order = "YXZ";

    const skyUniforms = {
      uMilkyWayMap: { value: null },
      uHasMap: { value: 0 },
      uSpecTex: { value: null },
      uHasSpecTex: { value: 0 },
      uAlpha: { value: 0.96 },
      uExposure: { value: 0.72 },
      uModeGlobe: { value: 1.0 },
      uXray: { value: 0 },
      uAtmo: { value: 0 },
      uYearOffset: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4) },
      uCosmicTint: { value: new THREE.Vector3(1, 1, 1) },
      uGamma: { value: 0.9 },
      uFloor: { value: new THREE.Vector3(0.004, 0.006, 0.012) },
      uSpecOn: { value: 0 },
      uSpecEnergy: { value: 0.35 },
      uNightVision: { value: 0 },
      uRelBeta: { value: 0 },
      uRelGamma: { value: 1 },
      uRelVisibleOnly: { value: 1 },
      uRelNoseWorld: { value: new THREE.Vector3(0, 0, -1) },
      uSkyInvMat: { value: new THREE.Matrix3() },
    };
    const skyBox = new THREE.Mesh(
      new THREE.SphereGeometry(1200, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    const celestialRoot = new THREE.Group();
    celestialRoot.add(skyBox);
    scene.add(celestialRoot);
    const rig = new THREE.Group();
    scene.add(rig);
    const rand = seededRand(7703);
    const ss = makeSpaceStarPoints(THREE);
    const deepStarMat = ss.mat;
    celestialRoot.add(ss.pts);
    const bhPass = makeBlackHolePass(THREE, skyUniforms);
    if (bhPass) scene.add(bhPass);

    // 260 3D Warp Streaks (LineSegments rushing along +Z)
    const warpN = 260;
    const warpMeta = [];
    const warpPos = new Float32Array(warpN * 6);
    const warpCol = new Float32Array(warpN * 6);
    for (let i = 0; i < warpN; i++) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.8 + rand() * 9.5;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      const z = -22 + rand() * 38;
      warpMeta.push({ x, y, z });
      const rgb = bvToRgbArray(-0.2 + rand() * 1.4);
      warpCol[i * 6] = rgb[0]; warpCol[i * 6 + 1] = rgb[1]; warpCol[i * 6 + 2] = rgb[2];
      warpCol[i * 6 + 3] = rgb[0] * 0.2; warpCol[i * 6 + 4] = rgb[1] * 0.25; warpCol[i * 6 + 5] = rgb[2] * 0.35;
    }
    const warpGeo = new THREE.BufferGeometry();
    warpGeo.setAttribute("position", new THREE.BufferAttribute(warpPos, 3));
    warpGeo.setAttribute("color", new THREE.BufferAttribute(warpCol, 3));
    const warpLines = new THREE.LineSegments(
      warpGeo,
      new THREE.LineBasicMaterial({ vertexColors: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    // opaque queue, after the sky (-3) and before everything else: nothing of the drifting dust shows on a solid body
    skyBox.renderOrder = -3;
    warpLines.renderOrder = -2;
    rig.add(warpLines);

    // Receding Origin Earth behind canopy (+Z axis)
    const origGroup = new THREE.Group();
    const origEarthMat = createPlanetMaterial(THREE, "#2B74B8", "#6EB9FF", 0.34, 0.0);
    origGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.0, 36, 24), origEarthMat));
    const origCloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const origClouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 32, 20), origCloudMat);
    origClouds.visible = false;    // shown once the cloud map loads
    origGroup.add(origClouds);
    // thin atmosphere hugging the surface (was a 7% shell with a bright outer edge that read as a bubble)
    origGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.03, 48, 32), limbGlowMaterial(THREE, "#68B6FF", 1.03, 2.0, 0.8)));
    scene.add(origGroup);

    // Destination Hero Holder (-Z axis ahead)
    const heroGroup = new THREE.Group();
    scene.add(heroGroup);

    const cockpitObj = {
      scene, cam, skyBox, skyUniforms, deepStarMat, celestialRoot, rig, spaceStars: ss.pts, bhPass,
      warpLines, warpPos, warpMeta,
      origGroup, origEarthMat, origClouds, origCloudMat,
      heroGroup,
      planetMaterials: {},
      planetMeshes: {},
      saturnRingMat: null,
      stellarMat: null,
      stellarGroup: null,
      exoMat: null,
      exoMesh: null,
    };

    // Planet meshes inside heroGroup
    const pReg = createPlanetRegistry(THREE, 1.0, cockpitObj, ["Uranus", "Neptune", "Pluto", "Earth"]);
    cockpitObj.planetMaterials = pReg.mats;
    cockpitObj.planetMeshes = pReg.groups;
    Object.keys(pReg.groups).forEach((k) => {
      if (k === "Sun") return; // Sun uses animated plasma shader below
      pReg.groups[k].visible = false;
      heroGroup.add(pReg.groups[k]);
    });

    // Animated GLSL Stellar Plasma Photosphere (for Sun + Stars + Custom Destinations)
    const stellarGroup = new THREE.Group();
    const stellarMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uStarColor: { value: new THREE.Color("#FFCC66") },
        uMap: { value: null },
        uUseTex: { value: 0.0 },
        uOrbit: { value: 0.0 },
        uSpotN: { value: 2.0 },
        uGran: { value: 0.0 },
        uSpots: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 1, 0, 0)) },
        uSpotsLive: { value: 0.0 },
      },
      vertexShader: STELLAR_VERT,
      fragmentShader: STELLAR_FRAG,
    });
    cockpitObj.planetMaterials.Sun = stellarMat; // receive sun.webp texture when loaded
    stellarGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.0, 64, 48), stellarMat));
    const starCoronaMat = limbGlowMaterial(THREE, "#FFCC66", 1.34, 1.85, 1.25);
    stellarGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.34, 36, 24), starCoronaMat));
    stellarGroup.visible = false;
    heroGroup.add(stellarGroup);
    cockpitObj.stellarGroup = stellarGroup;
    cockpitObj.stellarMat = stellarMat;
    cockpitObj.starCoronaMat = starCoronaMat;

    // SKY-264: 3D multi-galaxy cluster group (e.g., Perseus Galaxy Cluster) — never drawn as a single star!
    const clusterGroup = new THREE.Group();
    {
      const gCount = 280;
      const gPos = new Float32Array(gCount * 3);
      const gCol = new Float32Array(gCount * 3);
      const gSize = new Float32Array(gCount);
      const gTilt = new Float32Array(gCount);
      const gAsp = new Float32Array(gCount);
      const gKind = new Float32Array(gCount); // 0 = elliptical, 1 = spiral
      let s0 = 2641093;
      const rnd = () => { s0 = (s0 * 1664525 + 1013904223) >>> 0; return s0 / 4294967296; };
      const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-6, rnd()))) * Math.cos(6.2831853 * rnd());
      for (let i = 0; i < gCount; i++) {
        if (i === 0) {
          // Dominant central cD elliptical (NGC 1275 analogue)
          gPos[0] = 0; gPos[1] = 0; gPos[2] = 0;
          gCol[0] = 1.0; gCol[1] = 0.80; gCol[2] = 0.52;
          gSize[0] = 2.65; gTilt[0] = 0.42; gAsp[0] = 1.18; gKind[0] = 0.0;
          continue;
        }
        const core = i < 42 ? 0.52 : (i < 155 ? 1.18 : 2.35);
        gPos[i * 3] = gauss() * core;
        gPos[i * 3 + 1] = gauss() * core * 0.66;
        gPos[i * 3 + 2] = gauss() * core * 0.88;
        const isSpiral = i >= 20 && rnd() > 0.52;
        gKind[i] = isSpiral ? 1.0 : 0.0;
        if (!isSpiral) { // warm elliptical / S0 galaxies
          const t = rnd();
          gCol[i * 3] = 1.0;
          gCol[i * 3 + 1] = 0.78 + t * 0.14;
          gCol[i * 3 + 2] = 0.48 + t * 0.22;
        } else { // blue-white spiral galaxies
          const t = rnd();
          gCol[i * 3] = 0.56 + t * 0.22;
          gCol[i * 3 + 1] = 0.76 + t * 0.16;
          gCol[i * 3 + 2] = 1.0;
        }
        gSize[i] = i < 16 ? (0.85 + rnd() * 0.55) : (i < 85 ? 0.40 + rnd() * 0.36 : 0.14 + rnd() * 0.20);
        gTilt[i] = rnd() * 3.14159;
        gAsp[i] = isSpiral ? (1.25 + rnd() * 1.15) : (1.05 + rnd() * 0.55);
      }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute("position", new THREE.BufferAttribute(gPos, 3));
      cg.setAttribute("aColor", new THREE.BufferAttribute(gCol, 3));
      cg.setAttribute("aSize", new THREE.BufferAttribute(gSize, 1));
      cg.setAttribute("aTilt", new THREE.BufferAttribute(gTilt, 1));
      cg.setAttribute("aAsp", new THREE.BufferAttribute(gAsp, 1));
      cg.setAttribute("aKind", new THREE.BufferAttribute(gKind, 1));
      const cMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          attribute vec3 aColor;
          attribute float aSize;
          attribute float aTilt;
          attribute float aAsp;
          attribute float aKind;
          varying vec3 vColor;
          varying float vTilt;
          varying float vAsp;
          varying float vKind;
          void main() {
            vColor = aColor;
            vTilt = aTilt;
            vAsp = aAsp;
            vKind = aKind;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_PointSize = clamp(aSize * 640.0 / max(1.5, -mv.z), 4.0, 148.0);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          varying vec3 vColor;
          varying float vTilt;
          varying float vAsp;
          varying float vKind;
          void main() {
            vec2 q = gl_PointCoord - 0.5;
            float cs = cos(vTilt), sn = sin(vTilt);
            vec2 r = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
            r.y *= vAsp;
            float d = length(r) * 2.0;
            if (d > 1.0) discard;
            float bulge = exp(-d * d * 9.0);
            float disk = exp(-d * 3.1) * 0.42;
            float arms = 0.0;
            if (vKind > 0.5) {
              float ang = atan(r.y, r.x);
              float sw = 0.5 + 0.5 * cos(ang * 2.0 - d * 6.8);
              arms = pow(sw, 2.2) * exp(-d * 2.2) * smoothstep(0.08, 0.28, d) * 0.55;
            }
            float I = bulge * 1.15 + disk + arms;
            vec3 col = mix(vColor, vec3(1.0, 0.95, 0.86), bulge * 0.55);
            gl_FragColor = vec4(col * I, clamp(I * 0.82, 0.0, 1.0));
          }
        `,
      });
      clusterGroup.add(new THREE.Points(cg, cMat));
      // Subtle anisotropic two-tone ICM X-ray glow (never a flat hard blue ball)
      const hOuter = limbGlowMaterial(THREE, "#3F67A8", 2.9, 2.6, 0.16);
      const outerM = new THREE.Mesh(new THREE.SphereGeometry(2.9, 24, 18), hOuter);
      outerM.scale.set(1.22, 0.78, 0.94);
      clusterGroup.add(outerM);
      const hInner = limbGlowMaterial(THREE, "#C79662", 1.35, 2.4, 0.20);
      const innerM = new THREE.Mesh(new THREE.SphereGeometry(1.35, 20, 16), hInner);
      innerM.scale.set(1.15, 0.85, 0.92);
      clusterGroup.add(innerM);
      clusterGroup.visible = false;
      heroGroup.add(clusterGroup);
      cockpitObj.clusterGroup = clusterGroup;
    }

    // Procedural GLSL Biosphere Exoplanet
    const exoMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: 1.0 },
        uOceanColor: { value: new THREE.Color("#0F4E88") },
        uLandColor: { value: new THREE.Color("#3D8B68") },
        uAtmoColor: { value: new THREE.Color("#4AC29A") },
      },
      vertexShader: STELLAR_VERT,
      fragmentShader: EXO_FRAG,
    });
    const exoMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 48, 32), exoMat);
    exoMesh.visible = false;
    heroGroup.add(exoMesh);
    cockpitObj.exoMat = exoMat;
    cockpitObj.exoMesh = exoMesh;

    engine.cockpit = cockpitObj;
  }

  /* =================================================================
     WP7 spacecraft: small gold diamond sprites (+ one optional track line) for orbit3d / system3d,
     projected every frame for the 2D label overlay. Index.html passes plain arrays; nothing here is required.
     ================================================================= */
  const CRAFT_MAX = 24;
  function makeCraftLayer(THREE, scene, trackN) {
    const pos = new Float32Array(CRAFT_MAX * 3), col = new Float32Array(CRAFT_MAX * 3), sz = new Float32Array(CRAFT_MAX);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sz, 1));
    geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 1 } },
      vertexShader: "attribute vec3 aColor; attribute float aSize; uniform float uPx; varying vec3 vC; void main(){ vC = aColor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, aSize * uPx); }",
      fragmentShader: "varying vec3 vC; void main(){ vec2 q = abs(gl_PointCoord - 0.5) * 2.0; float d = q.x + q.y; if (d > 1.0) discard; gl_FragColor = vec4(vC * (1.15 - 0.45 * d), 1.0); }",
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 5;
    scene.add(pts);
    const L = { pts, geo, pos, col, sz, mat, colors: {}, out: { n: 0, items: [] }, line: null, linePos: null };
    for (let i = 0; i < CRAFT_MAX; i++) L.out.items.push({ id: "", x: 0, y: 0, vis: false, sel: false });
    if (trackN) {
      L.linePos = new Float32Array(trackN * 3);
      const lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.BufferAttribute(L.linePos, 3));
      lg.setDrawRange(0, 0);
      L.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xdfbc72, transparent: true, opacity: 0.35, depthWrite: false }));
      L.line.frustumCulled = false; L.line.visible = false;
      scene.add(L.line);
    }
    return L;
  }
  /* list: [{ id, p:[x,y,z], c:"#hex", sel }], xf: optional Matrix3 applied to p (EQJ -> world) */
  function craftLayerUpdate(THREE, L, list, xf, track) {
    const n = Math.min(CRAFT_MAX, list ? list.length : 0), T = rtTmp(THREE);
    for (let i = 0; i < n; i++) {
      const it = list[i];
      T.v.set(it.p[0], it.p[1], it.p[2]);
      if (xf) T.v.applyMatrix3(xf);
      L.pos[i * 3] = T.v.x; L.pos[i * 3 + 1] = T.v.y; L.pos[i * 3 + 2] = T.v.z;
      let c = L.colors[it.c];
      if (!c) { c = L.colors[it.c] = new THREE.Color(it.c || "#DFBC72"); }
      L.col[i * 3] = c.r; L.col[i * 3 + 1] = c.g; L.col[i * 3 + 2] = c.b;
      L.sz[i] = it.sel ? 13 : 9;
    }
    L.geo.attributes.position.needsUpdate = true; L.geo.attributes.aColor.needsUpdate = true; L.geo.attributes.aSize.needsUpdate = true;
    L.geo.setDrawRange(0, n);
    L.mat.uniforms.uPx.value = engine.renderer.getPixelRatio();
    L.pts.visible = n > 0;
    if (L.line) {
      const m = track ? Math.min(track.length / 3, L.linePos.length / 3) : 0;
      for (let i = 0; i < m; i++) {
        T.v.set(track[i * 3], track[i * 3 + 1], track[i * 3 + 2]);
        if (xf) T.v.applyMatrix3(xf);
        L.linePos[i * 3] = T.v.x; L.linePos[i * 3 + 1] = T.v.y; L.linePos[i * 3 + 2] = T.v.z;
      }
      L.line.geometry.attributes.position.needsUpdate = true;
      L.line.geometry.setDrawRange(0, m);
      L.line.visible = m > 1;
    }
    L.out.n = n;
  }
  /* screen positions after the render; sphereR > 0 hides craft behind a body of that radius centred at the origin */
  function craftLayerProject(THREE, L, list, cam, cw, ch, sphereR) {
    const n = L.out.n;
    for (let i = 0; i < n; i++) {
      const o = L.out.items[i], it = list[i];
      const px = L.pos[i * 3], py = L.pos[i * 3 + 1], pz = L.pos[i * 3 + 2];
      const v = rtTmp(THREE).v.set(px, py, pz).project(cam);
      o.id = it.id; o.sel = !!it.sel;
      o.x = (v.x + 1) * 0.5 * cw; o.y = (1 - v.y) * 0.5 * ch;
      let vis = v.z > -1 && v.z < 1;
      o.depth = -rtTmp(THREE).v.set(px, py, pz).applyMatrix4(cam.matrixWorldInverse).z;   // SKY-103; SKY-114: reuses the vector `v` points to, so `vis` is read first
      if (vis && sphereR > 0) {
        const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
        const dx = px - cx, dy = py - cy, dz = pz - cz;
        const a = dx * dx + dy * dy + dz * dz, b = 2 * (cx * dx + cy * dy + cz * dz), c = cx * cx + cy * cy + cz * cz - sphereR * sphereR;
        const disc = b * b - 4 * a * c;
        if (disc > 0) { const t1 = (-b - Math.sqrt(disc)) / (2 * a); if (t1 > 0 && t1 < 1) vis = false; }
      }
      o.vis = vis;
    }
  }
  /* @craft-models:begin
     SKY-155 cockpit spacecraft heroes: one procedural model per catalogue craft, built from the target ID.
     Self-contained (needs only THREE; `document` only for three tiny canvas textures) so tests/craft-models.test.mjs
     can lift this block out and build every model under node. Units are metres; build() fits the result.
     Every part of a model is merged into ONE BufferGeometry per material (≈8–12 draw calls for the ISS), the source
     geometries are disposed straight after the merge, and model.dispose() frees the merged buffers. Materials and
     textures live in a shared kit that is created once per cockpit scene. */
  const SkyCraftModels = (function () {
    const TARGET_R = 2.1;    // hero units (a planet is radius 1): the bounding sphere of the craft body; at arrival ≈ 0.3 × the short screen side
    const MAX_R = 3.0;       // thin booms may reach this far; still on screen at arrival whichever way it turns
    const ARCH = {
      ISS: "iss", CSS: "tiangong", HST: "hubble", JWST: "webb", Voyager1: "voyager", Voyager2: "voyager",
      NewHorizons: "newhorizons", Parker: "parker", Chandra: "chandra", XMM: "xmm", Fermi: "fermi", TESS: "tess",
      Gaia: "gaia", Euclid: "euclid",
    };
    // [tilt toward the viewer (rad), yaw at arrival (rad)] — a readable three-quarter view for each design
    const POSE = {
      iss: [0.42, -0.55], tiangong: [0.46, -0.6], hubble: [0.3, -0.75], webb: [0.4, -0.7], voyager: [0.55, -0.45],
      newhorizons: [0.5, -0.6], parker: [0.25, -0.95], chandra: [0.3, -0.8], xmm: [0.3, -0.8], fermi: [0.38, -0.6],
      tess: [0.36, -0.6], gaia: [0.55, -0.3], euclid: [0.3, -0.7], satellite: [0.36, -0.6],
    };
    const PI = Math.PI;
    function archetypeFor(id) { return ARCH[id] || "satellite"; }

    /* ---------- shared kit: standard (metal / roughness) materials + three small canvas textures. SKY-160: craftHeroFrame gives
       them the same ending and surroundings as NASA's own models (assets/craft-models.js) ---------- */
    function canvasTex(THREE, doc, w, h, draw, aniso) {
      if (!doc || typeof doc.createElement !== "function") return null;
      try {
        const c = doc.createElement("canvas");
        c.width = w; c.height = h;
        const g = c.getContext && c.getContext("2d");
        if (!g) return null;
        draw(g, w, h);
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.encoding = THREE.sRGBEncoding;
        t.anisotropy = Math.max(1, aniso || 1);
        return t;
      } catch (_) { return null; }
    }
    /* one tile = 2 × 4 solar cells, each split into a 3 × 4 grid of strings; the bottom gap is the hinge line */
    function drawCells(base, hi, line, hinge) {
      return function (g, w, h) {
        g.fillStyle = line; g.fillRect(0, 0, w, h);
        const cw = w / 2, chh = h / 4, gap = 2;
        for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
          const x = c * cw + gap / 2, y = r * chh + gap / 2, ww = cw - gap, hh = chh - gap - (r === 3 ? 2 : 0);
          const gr = g.createLinearGradient(x, y, x + ww, y + hh);
          gr.addColorStop(0, hi); gr.addColorStop(1, base);
          g.fillStyle = gr; g.fillRect(x, y, ww, hh);
          g.fillStyle = "rgba(0,0,0,0.22)";
          for (let k = 1; k < 4; k++) g.fillRect(x, Math.round(y + (hh * k) / 4), ww, 1);
          for (let k = 1; k < 3; k++) g.fillRect(Math.round(x + (ww * k) / 3), y, 1, hh);
        }
        g.fillStyle = hinge; g.fillRect(0, h - 2, w, 1);
      };
    }
    function drawFoil(g, w, h) {
      g.fillStyle = "#dadada"; g.fillRect(0, 0, w, h);
      let s = 20240611;
      const rnd = () => ((s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < 240; i++) {
        const x = rnd() * w, y = rnd() * h, r = 4 + rnd() * 16, v = (150 + rnd() * 105) | 0;
        g.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.4)";
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + r, y + rnd() * r - r / 2); g.lineTo(x + rnd() * r - r / 2, y + r); g.closePath(); g.fill();
      }
      g.fillStyle = "rgba(120,120,120,0.55)"; g.fillRect(0, 0, w, 1); g.fillRect(0, 0, 1, h);   // blanket seams
    }
    function createKit(THREE, opts) {
      opts = opts || {};
      const doc = opts.document !== undefined ? opts.document : (typeof document !== "undefined" ? document : null);
      const an = Math.min(4, opts.anisotropy || 1);
      const tex = {
        foil: canvasTex(THREE, doc, 128, 128, drawFoil, an),
        gold: canvasTex(THREE, doc, 64, 128, drawCells("#6e4216", "#c88f40", "#26180a", "rgba(240,220,170,0.6)"), an),
        blue: canvasTex(THREE, doc, 64, 128, drawCells("#111d44", "#3b5fae", "#080c18", "rgba(180,200,240,0.5)"), an),
      };
      /* colours are written as they look (sRGB); the lighting wants them linear */
      const P = (o) => {
        const m = new THREE.MeshStandardMaterial(o);
        m.color.convertSRGBToLinear();
        return m;
      };
      const D = THREE.DoubleSide;
      const mat = {
        white: P({ color: 0xe8e6df, metalness: 0.1, roughness: 0.6, map: tex.foil }),
        silver: P({ color: 0xc2c7cf, metalness: 0.85, roughness: 0.4 }),   // wrinkles come from the relief, not a patchy map
        gold: P({ color: 0xffcf5a, metalness: 1, roughness: 0.3 }),   // bright yellow Kapton foil, as in the clean-room photographs
        soyuz: P({ color: 0x8f9877, metalness: 0.1, roughness: 0.7, map: tex.foil }),
        truss: P({ color: 0xb6bac2, metalness: 0.6, roughness: 0.5 }),
        dark: P({ color: 0x2b2f36, metalness: 0.3, roughness: 0.6, side: D }),
        black: P({ color: 0x17191e, metalness: 0.2, roughness: 0.45 }),
        radiator: P({ color: 0xf2f1eb, metalness: 0.05, roughness: 0.55 }),
        dish: P({ color: 0xeeebe2, metalness: 0.1, roughness: 0.55, side: D }),
        solarGold: P({ color: tex.gold ? 0xffffff : 0xa0662a, metalness: 0.45, roughness: 0.34, map: tex.gold }),
        solarBlue: P({ color: tex.blue ? 0xffffff : 0x22386e, metalness: 0.45, roughness: 0.28, map: tex.blue }),
        solarBack: P({ color: 0xcdc7b6, metalness: 0.1, roughness: 0.7 }),
        mirror: P({ color: 0xf3be46, metalness: 1, roughness: 0.14, emissive: 0x0a0600 }),
        kapton: P({ color: 0xb4c0d2, metalness: 0.85, roughness: 0.32, map: tex.foil, side: D }),
      };
      return {
        mat, tex,
        dispose() {
          Object.keys(mat).forEach((k) => mat[k].dispose());
          Object.keys(tex).forEach((k) => { if (tex[k]) tex[k].dispose(); });
        },
      };
    }

    /* ---------- batch builder: collects transformed primitives per material, then merges them ---------- */
    function makeBatch(THREE, low) {
      const items = [], stack = [new THREE.Matrix4()], parts = {}, protos = {};
      const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
      const _y = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
      const top = () => stack[stack.length - 1];
      function local(x, y, z, rx, ry, rz, sc) {
        _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0));
        _s.set(sc ? sc[0] : 1, sc ? sc[1] : 1, sc ? sc[2] : 1);
        return new THREE.Matrix4().compose(_p.set(x || 0, y || 0, z || 0), _q, _s);
      }
      const B = {
        THREE, low,
        seg(n) { return low ? Math.max(6, Math.round(n * 0.6)) : n; },
        tag(name, n) { parts[name] = (parts[name] || 0) + (n == null ? 1 : n); },
        push(x, y, z, rx, ry, rz) { stack.push(top().clone().multiply(local(x, y, z, rx, ry, rz))); },
        /* frame whose +Y points along (dx, dy, dz) */
        pushDir(x, y, z, dx, dy, dz) {
          _q.setFromUnitVectors(_y, _d.set(dx, dy, dz).normalize());
          stack.push(top().clone().multiply(new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(1, 1, 1))));
        },
        pop() { if (stack.length > 1) stack.pop(); },
        addM(key, geo, m, o) {
          items.push({ key, geo, m: top().clone().multiply(m), nofit: !!(o && o.nofit), uv: (o && o.uv) || null });
        },
        add(key, geo, x, y, z, rx, ry, rz, o) { B.addM(key, geo, local(x, y, z, rx, ry, rz, o && o.scale), o); },
        box(key, w, h, d, x, y, z, rx, ry, rz, o) {
          const t = Math.max(1, Math.round(Math.max(w, h, d) / 3));
          B.add(key, new THREE.BoxGeometry(Math.abs(w), Math.abs(h), Math.abs(d)), x, y, z, rx, ry, rz, Object.assign({ uv: [t, t] }, o));
        },
        /* cylinder along "x" | "y" | "z"; r1 is the radius at the + end */
        cyl(key, r1, r2, len, axis, x, y, z, o) {
          o = o || {};
          const g = new THREE.CylinderGeometry(r1, r2, len, o.seg || B.seg(20), 1, !!o.open, o.t0 || 0, o.tl || PI * 2);
          const uv = o.uv || [Math.max(1, Math.round((PI * (r1 + r2)) / 3)), Math.max(1, Math.round(len / 3))];
          B.add(key, g, x, y, z, axis === "z" ? PI / 2 : 0, 0, axis === "x" ? -PI / 2 : 0, { uv, nofit: o.nofit, scale: o.scale });
        },
        sphere(key, r, x, y, z, o) {
          o = o || {};
          B.add(key, new THREE.SphereGeometry(r, B.seg(o.ws || 18), B.seg(o.hs || 12)), x, y, z, 0, 0, 0, { uv: [2, 1], scale: o.scale, nofit: o.nofit });
        },
        /* open cylinder between two points (shared unit prototype per segment count) */
        strut(key, a, b, r, o) {
          _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          const len = _d.length();
          if (len < 1e-6) return;
          const seg = (o && o.seg) || 4;
          let g = protos[seg];
          if (!g) { g = protos[seg] = new THREE.CylinderGeometry(1, 1, 1, seg, 1, true); g._shared = true; }
          _q.setFromUnitVectors(_y, _d.multiplyScalar(1 / len));
          const m = new THREE.Matrix4().compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(r, len, r));
          B.addM(key, g, m, o);
        },
        /* a thin two-sided sheet: make() returns geometry in the local XY plane facing +Z; the back faces −Z */
        sheet(front, back, make, x, y, z, rx, ry, rz, o) {
          B.push(x, y, z, rx, ry, rz);
          B.add(front, make(), 0, 0, 0.006, 0, 0, 0, { uv: o && o.uv, nofit: o && o.nofit });
          if (back) B.add(back, make(), 0, 0, -0.006, 0, PI, 0, { nofit: o && o.nofit });
          B.pop();
        },
        panel(front, back, w, h, x, y, z, rx, ry, rz, o) {
          B.sheet(front, back, () => new THREE.PlaneGeometry(w, h), x, y, z, rx, ry, rz, o);
        },
        finish(kit) {
          const buckets = {};
          items.forEach((it) => { (buckets[it.key] = buckets[it.key] || []).push(it); });
          const group = new THREE.Group(), geos = [], ranges = [];
          const cMin = new THREE.Vector3(Infinity, Infinity, Infinity), cMax = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
          const v = new THREE.Vector3(), nm = new THREE.Matrix3();
          let verts = 0;
          Object.keys(buckets).forEach((key) => {
            const list = buckets[key];
            let i = 0;
            while (i < list.length) {
              let nv = 0, ni = 0, j = i;
              while (j < list.length) {
                const g = list[j].geo, c = g.attributes.position.count;
                if (nv > 0 && nv + c > 65535) break;
                nv += c; ni += g.index ? g.index.count : c; j++;
              }
              const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2);
              const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
              let vo = 0, io = 0;
              for (let k = i; k < j; k++) {
                const it = list[k], g = it.geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, c = P.count;
                const su = it.uv ? it.uv[0] : 1, sv = it.uv ? it.uv[1] : 1;
                nm.getNormalMatrix(it.m);
                for (let q = 0; q < c; q++) {
                  const o3 = (vo + q) * 3;
                  v.fromBufferAttribute(P, q).applyMatrix4(it.m);
                  pos[o3] = v.x; pos[o3 + 1] = v.y; pos[o3 + 2] = v.z;
                  if (!it.nofit) { cMin.min(v); cMax.max(v); }
                  if (N) { v.fromBufferAttribute(N, q).applyMatrix3(nm).normalize(); nor[o3] = v.x; nor[o3 + 1] = v.y; nor[o3 + 2] = v.z; }
                  if (U) { uvs[(vo + q) * 2] = U.getX(q) * su; uvs[(vo + q) * 2 + 1] = U.getY(q) * sv; }
                }
                if (g.index) { const I = g.index; for (let q = 0; q < I.count; q++) idx[io++] = I.getX(q) + vo; }
                else for (let q = 0; q < c; q++) idx[io++] = q + vo;
                ranges.push({ pos, a: vo, b: vo + c, nofit: it.nofit });
                vo += c;
                if (!g._shared) g.dispose();
              }
              const out = new THREE.BufferGeometry();
              out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
              out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
              out.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
              out.setIndex(new THREE.BufferAttribute(idx, 1));
              out.computeBoundingSphere();
              geos.push(out);
              const mesh = new THREE.Mesh(out, (kit && kit.mat[key]) || (kit && kit.mat.silver));
              mesh.name = "craft:" + key;
              group.add(mesh);
              verts += nv;
              i = j;
            }
          });
          Object.keys(protos).forEach((k) => protos[k].dispose());
          items.length = 0;
          const center = isFinite(cMin.x) ? new THREE.Vector3().addVectors(cMin, cMax).multiplyScalar(0.5) : new THREE.Vector3();
          let core2 = 0, full2 = 0;
          ranges.forEach((r) => {
            for (let q = r.a; q < r.b; q++) {
              const dx = r.pos[q * 3] - center.x, dy = r.pos[q * 3 + 1] - center.y, dz = r.pos[q * 3 + 2] - center.z;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 > full2) full2 = d2;
              if (!r.nofit && d2 > core2) core2 = d2;
            }
          });
          const coreR = Math.sqrt(core2) || 1, fullR = Math.max(Math.sqrt(full2), coreR);
          group.position.copy(center).negate();   // the model turns about its own middle, so it never swings off screen
          let alive = true;
          return {
            group, center, coreR, fullR, parts, verts, draws: group.children.length,
            boxSize: [cMax.x - cMin.x, cMax.y - cMin.y, cMax.z - cMin.z],
            fitScale: Math.min(TARGET_R / coreR, MAX_R / fullR),
            dispose() {
              if (!alive) return;
              alive = false;
              if (group.parent) group.parent.remove(group);
              geos.forEach((g) => g.dispose());
            },
          };
        },
      };
      return B;
    }

    /* ---------- reusable parts ---------- */
    const cellsUV = (w, h, c) => [w / (2 * c), h / (4 * c)];
    function mod(B, key, r, len, axis, x, y, z, bands) {
      B.cyl(key, r, r, len, axis, x, y, z);
      const n = bands == null ? Math.max(1, Math.round(len / 3)) : bands;
      for (let i = 0; i <= n; i++) {
        const t = -len / 2 + (len * i) / n;
        B.cyl("silver", r * 1.025, r * 1.025, i === 0 || i === n ? 0.3 : 0.16, axis,
          axis === "x" ? x + t : x, axis === "y" ? y + t : y, axis === "z" ? z + t : z, { open: true });
      }
      B.tag("module");
    }
    /* parabolic dish, concave along (dx, dy, dz); `feed` adds a tripod and a feed horn */
    function dish(B, key, r, depth, x, y, z, dx, dy, dz, feed) {
      const T = B.THREE, pts = [];
      B.pushDir(x, y, z, dx, dy, dz);
      for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new T.Vector2(Math.max(0.001, r * t), depth * t * t)); }
      B.add(key, new T.LatheGeometry(pts, B.seg(24)), 0, 0, 0);
      if (feed) {
        for (let k = 0; k < 3; k++) {
          const a = (k * 2 * PI) / 3;
          B.strut("dark", [Math.cos(a) * r * 0.72, depth * 0.52, Math.sin(a) * r * 0.72], [0, r * 0.72, 0], Math.max(0.012, r * 0.018));
        }
        B.cyl("white", r * 0.05, r * 0.13, r * 0.16, "y", 0, r * 0.78, 0, { seg: 12 });
      }
      B.pop();
      B.tag("antenna");
    }
    /* rigid array: n framed panels running out along +X from the origin, faces +Y, tilted `tilt` about X */
    function rigidWing(B, key, n, pw, ph, root, tilt) {
      B.strut("truss", [0, 0, 0], [root, 0, 0], Math.max(0.03, ph * 0.03));
      B.push(root, 0, 0, tilt || 0, 0, 0);
      const gap = pw * 0.04, rail = ph * 0.025;
      for (let i = 0; i < n; i++) {
        B.panel(key, "solarBack", pw, ph, i * (pw + gap) + pw / 2, 0, 0, -PI / 2, 0, 0, { uv: cellsUV(pw, ph, ph / 5) });
        B.tag("solarPanel");
      }
      const L = n * (pw + gap) - gap;
      [-1, 1].forEach((s) => B.box("dark", L, rail, rail, L / 2, 0, s * (ph / 2 + rail / 2)));
      B.pop();
    }
    /* runs `fn` once on each side: local +X points outward (a half-turn about Y, so faces stay up) */
    function bothSides(B, x, y, z, fn) {
      [-1, 1].forEach((s) => { B.push(s * x, y, z, 0, s < 0 ? PI : 0, 0); fn(s); B.pop(); });
    }
    /* lattice truss along X: four longerons, square frames, alternating face diagonals, equipment boxes inside */
    function latticeX(B, x0, x1, bays, cy, cz, h, d, rL, rD) {
      const y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2, L = (x1 - x0) / bays;
      [[y0, z0], [y0, z1], [y1, z0], [y1, z1]].forEach((c) => B.strut("truss", [x0, c[0], c[1]], [x1, c[0], c[1]], rL));
      for (let i = 0; i <= bays; i++) {
        const x = x0 + i * L;
        B.strut("truss", [x, y0, z0], [x, y1, z0], rD); B.strut("truss", [x, y0, z1], [x, y1, z1], rD);
        B.strut("truss", [x, y0, z0], [x, y0, z1], rD); B.strut("truss", [x, y1, z0], [x, y1, z1], rD);
      }
      for (let i = 0; i < bays; i++) {
        const a = x0 + i * L, b = a + L, f = i % 2;
        B.strut("truss", [a, f ? y0 : y1, z1], [b, f ? y1 : y0, z1], rD);
        B.strut("truss", [a, f ? y1 : y0, z0], [b, f ? y0 : y1, z0], rD);
        B.strut("truss", [a, y1, f ? z0 : z1], [b, y1, f ? z1 : z0], rD);
        B.strut("truss", [a, y0, f ? z1 : z0], [b, y0, f ? z0 : z1], rD);
        if (i % 2 === 0) B.box(i % 4 === 0 ? "silver" : "white", Math.abs(L) * 0.7, h * 0.5, d * 0.55, a + L / 2, cy, cz);
      }
      B.tag("trussBay", bays);
    }
    /* Soyuz / Progress, docking probe at the origin, body along +Z */
    function soyuz(B, progress) {
      B.cyl("silver", 0.35, 0.35, 0.5, "z", 0, 0, 0.25);
      if (progress) { B.cyl("soyuz", 1.1, 1.1, 2.3, "z", 0, 0, 1.75); B.sphere("soyuz", 1.1, 0, 0, 0.6, { scale: [1, 1, 0.4] }); }
      else B.sphere("soyuz", 1.1, 0, 0, 1.7, { scale: [1, 1, 1.15] });
      if (progress) B.cyl("silver", 1.1, 1.1, 1.9, "z", 0, 0, 3.85);
      else B.cyl("soyuz", 1.1, 0.72, 1.9, "z", 0, 0, 3.85);
      B.cyl("white", 1.36, 1.36, 2.3, "z", 0, 0, 6.0);
      B.cyl("dark", 1.0, 0.7, 0.5, "z", 0, 0, 7.4);
      bothSides(B, 1.36, 0, 6.2, () => {
        B.strut("truss", [0, 0, 0], [0.35, 0, 0], 0.06);
        B.panel("solarBlue", "solarBack", 3.6, 1.1, 0.35 + 1.8, 0, 0, -PI / 2, 0, 0, { uv: cellsUV(3.6, 1.1, 0.27) });
      });
      B.tag("dockedCraft");
    }
    function dragon(B) {
      B.cyl("silver", 0.62, 0.62, 0.5, "z", 0, 0, 0.25);
      B.cyl("white", 1.85, 0.95, 3.1, "z", 0, 0, 2.05);
      B.cyl("black", 1.87, 1.87, 0.22, "z", 0, 0, 3.65);
      B.cyl("white", 1.85, 1.85, 2.7, "z", 0, 0, 5.1);
      B.cyl("solarBlue", 1.9, 1.9, 2.3, "z", 0, 0, 5.1, { open: true, tl: PI, uv: [6, 1.2] });
      [0, PI].forEach((a) => B.box("white", 0.7, 0.06, 1.0, Math.cos(a) * 2.2, Math.sin(a) * 2.2, 6.0, 0, 0, a));   // trunk fins
      B.tag("dockedCraft");
    }
    function cygnus(B) {
      B.cyl("silver", 1.62, 1.62, 0.35, "z", 0, 0, 0.18);
      B.cyl("white", 1.53, 1.53, 4.6, "z", 0, 0, 2.65);
      B.cyl("dark", 1.53, 1.53, 1.3, "z", 0, 0, 5.6);
      bothSides(B, 1.53, 0, 5.6, () => {
        B.strut("truss", [0, 0, 0], [0.45, 0, 0], 0.07);
        B.sheet("solarBlue", "solarBack", () => new B.THREE.CircleGeometry(1.85, 10), 2.3, 0, 0, -PI / 2, 0, 0, { uv: [4, 2] });   // UltraFlex fans
      });
      B.tag("dockedCraft");
    }
    function shenzhou(B) {
      B.cyl("silver", 0.45, 0.45, 0.4, "z", 0, 0, 0.2);
      B.sphere("white", 1.12, 0, 0, 1.75, { scale: [1, 1, 1.35] });
      B.cyl("silver", 1.25, 0.8, 2.2, "z", 0, 0, 4.35);
      B.cyl("white", 1.4, 1.4, 2.9, "z", 0, 0, 6.95);
      B.cyl("dark", 0.9, 0.6, 0.5, "z", 0, 0, 8.65);
      bothSides(B, 1.4, 0, 7.0, () => {
        B.strut("truss", [0, 0, 0], [0.4, 0, 0], 0.07);
        B.panel("solarBlue", "solarBack", 7.0, 2.0, 0.4 + 3.5, 0, 0, -PI / 2, 0, 0, { uv: cellsUV(7, 2, 0.5) });
      });
      B.tag("dockedCraft");
    }
    function tianzhou(B) {
      B.cyl("silver", 0.5, 0.5, 0.4, "z", 0, 0, 0.2);
      B.cyl("white", 1.68, 1.0, 0.9, "z", 0, 0, 0.85);
      mod(B, "white", 1.68, 5.0, "z", 0, 0, 3.8, 2);
      B.cyl("silver", 1.68, 1.68, 4.2, "z", 0, 0, 8.4);
      bothSides(B, 1.68, 0, 8.6, () => {
        B.strut("truss", [0, 0, 0], [0.4, 0, 0], 0.07);
        B.panel("solarBlue", "solarBack", 6.2, 1.9, 0.4 + 3.1, 0, 0, -PI / 2, 0, 0, { uv: cellsUV(6.2, 1.9, 0.48) });
      });
      B.tag("dockedCraft");
    }

    /* ---------- the craft ---------- */
    /* ISS: 109 m integrated truss with four SARJ-turned wing pairs (8 wings × 2 gridded blankets), PVR + HRS
       radiators, the US/European/Japanese and Russian pressurised modules, Canadarm2, antennas, and five visiting craft */
    function issWing(B) {   // from the beta gimbal at the origin along +Z, blankets face +Y
      B.box("silver", 1.3, 1.1, 1.6, 0, 0, 1.0);
      B.box("white", 10.6, 0.45, 0.7, 0, 0, 2.2);
      const z0 = 2.6, L = 33.4;
      B.strut("truss", [0, 0, z0], [0, 0, z0 + L], 0.2);
      [-1, 1].forEach((s) => {
        B.panel("solarGold", "solarBack", 4.6, L, s * 2.95, 0, z0 + L / 2, -PI / 2, 0, 0, { uv: [2, L / 4.6] });
        B.tag("solarBlanket");
      });
      B.box("silver", 10.8, 0.22, 0.32, 0, 0, z0 + L + 0.12);
      B.tag("solarWing");
    }
    function buildISS(B) {
      const TY = 4.15, TZ = -0.8, alpha = 0.32;
      latticeX(B, -23, 23, 10, TY, TZ, 3.2, 4.4, 0.24, 0.13);
      [-1, 1].forEach((s) => {
        latticeX(B, s * 23, s * 29.4, 2, TY, TZ, 2.8, 3.4, 0.22, 0.12);
        B.cyl("silver", 2.0, 2.0, 1.2, "x", s * 30.0, TY, TZ, { seg: B.seg(24) });                 // SARJ
        B.cyl("dark", 2.06, 2.06, 0.28, "x", s * 30.0, TY, TZ, { seg: B.seg(24), open: true });
        latticeX(B, s * 30.6, s * 55, 6, TY, TZ, 2.6, 3.0, 0.2, 0.11);
        [[36, [0.18, -0.12]], [50.5, [-0.1, 0.22]]].forEach((w) => {
          B.box("silver", 3.6, 2.3, 2.6, s * w[0], TY, TZ);                                         // IEA batteries/electronics
          B.push(s * w[0], TY, TZ, alpha, 0, 0);
          B.push(0, 0, 0, 0, 0, w[1][0]); issWing(B); B.pop();
          B.push(0, 0, 0, 0, PI, w[1][1]); issWing(B); B.pop();
          B.strut("truss", [0, -1.2, 0], [0, -15.6, 0], 0.12);                                       // PVR radiator
          for (let i = 0; i < 7; i++) B.box("radiator", 3.0, 1.85, 0.1, 0, -1.9 - i * 1.95 - 0.93, 0);
          B.tag("radiator");
          B.pop();
        });
        for (let k = 0; k < 3; k++) {                                                               // HRS main radiators
          B.push(s * (13.6 + k * 3.4), TY, TZ, -0.5, 0, 0);
          B.strut("truss", [0, 0, -1.4], [0, 0, -24.6], 0.12);
          for (let i = 0; i < 8; i++) B.box("radiator", 3.1, 0.1, 2.6, 0, 0, -2.6 - i * 2.75 - 1.3);
          B.pop();
          B.tag("radiator");
        }
      });
      // truss stand-offs onto Destiny, Mobile Base System
      [[-1.4, -3.0], [1.4, -3.0], [-1.4, 1.4], [1.4, 1.4]].forEach((c) => B.strut("truss", [c[0], 1.55, c[1]], [c[0], TY - 1.6, c[1]], 0.16));
      B.box("white", 5.0, 1.0, 4.2, 8, TY + 2.1, TZ);
      // US orbital segment (+Z forward): Unity, Destiny, Harmony, PMA-2/IDA + Dragon
      mod(B, "silver", 2.28, 5.5, "z", 0, 0, -7.85, 2);
      B.cyl("silver", 1.45, 1.0, 2.0, "z", 0, 0, -11.6);                                            // PMA-1
      mod(B, "white", 2.14, 8.5, "z", 0, 0, -0.85, 3);
      mod(B, "white", 2.2, 7.2, "z", 0, 0, 7.0, 2);
      B.cyl("silver", 0.95, 1.3, 2.2, "z", 0, 0, 11.7);
      B.cyl("dark", 1.0, 1.0, 0.4, "z", 0, 0, 12.9);
      B.push(0, 0, 13.1); dragon(B); B.pop();
      mod(B, "white", 2.24, 6.9, "x", 5.65, 0, 7.0, 2);                                             // Columbus
      B.box("silver", 0.9, 1.4, 1.1, 9.6, 0.9, 7.0); B.box("gold", 0.8, 1.0, 1.0, 9.6, -0.9, 7.6);
      mod(B, "white", 2.2, 11.2, "x", -7.8, 0, 7.0, 3);                                             // Kibo PM
      mod(B, "white", 2.2, 4.2, "y", -6.5, 4.3, 7.0, 1);                                            // Kibo ELM-PS
      B.box("silver", 5.6, 0.9, 5.0, -16.2, -0.6, 7.0);                                             // Kibo exposed facility
      [[-14.6, 6.2, "gold"], [-16.4, 7.6, "white"], [-18.0, 6.0, "silver"], [-16.8, 5.4, "white"]].forEach((pl) => B.box(pl[2], 1.2, 0.9, 1.1, pl[0], 0.3, pl[1]));
      mod(B, "white", 2.25, 6.7, "x", -5.65, 0, -7.85, 2);                                          // Tranquility
      B.cyl("silver", 1.5, 1.05, 1.2, "y", -6.0, -2.85, -7.85, { seg: 7 });                         // Cupola
      B.cyl("black", 0.6, 0.6, 0.06, "y", -6.0, -3.47, -7.85, { seg: 16 });
      mod(B, "white", 2.25, 6.6, "z", -6.4, 0, -2.3, 2);                                            // Leonardo PMM
      B.sphere("white", 1.6, -6.4, 0, -12.1, { scale: [1, 1, 1.25] });                              // BEAM
      B.cyl("white", 2.0, 2.0, 2.9, "x", 3.75, 0, -7.85);                                           // Quest
      B.cyl("white", 1.0, 1.0, 2.6, "x", 6.5, 0, -7.85);
      B.push(0, -2.28, -7.85, PI / 2, 0, 0); cygnus(B); B.pop();                                    // Cygnus at Unity nadir
      // Z1 with Ku-band dish; S-band dishes on S1/P1
      B.box("silver", 3.6, 3.0, 4.0, 0, 3.8, -7.85);
      B.strut("truss", [1.0, 5.3, -8.4], [1.8, 8.6, -9.4], 0.12);
      dish(B, "dish", 1.0, 0.28, 1.8, 8.7, -9.4, 0.3, 1, -0.4, true);
      [-1, 1].forEach((s) => dish(B, "dish", 0.5, 0.14, s * 16.2, TY + 1.9, TZ + 1.2, 0, 1, 0.5, false));
      // Russian segment (aft): Zarya, Zvezda + arrays, Poisk, Nauka/Prichal, Rassvet; Progress ×2 and Soyuz
      mod(B, "white", 2.05, 9.6, "z", 0, 0, -20.4, 3);
      B.cyl("white", 1.4, 2.05, 1.7, "z", 0, 0, -14.75);
      B.cyl("white", 1.4, 1.4, 1.3, "z", 0, 0, -13.25);
      B.push(0, 0, -18, PI / 2, 0, 0); B.cyl("white", 1.17, 1.17, 6.0, "z", 0, 0, 5.05); B.push(0, 0, 8.05); soyuz(B, false); B.pop(); B.pop();
      B.sphere("white", 1.3, 0, 0, -25.9);
      B.cyl("white", 1.45, 1.45, 2.1, "z", 0, 0, -28.25);
      B.cyl("white", 1.45, 2.07, 1.5, "z", 0, 0, -30.05);
      mod(B, "white", 2.07, 7.5, "z", 0, 0, -34.55, 2);
      B.push(0, 0, -38.3, 0, PI, 0); soyuz(B, true); B.pop();
      bothSides(B, 2.07, 0, -33.5, () => {
        B.strut("truss", [0, 0, 0], [0.5, 0, 0], 0.1);
        B.panel("solarBlue", "solarBack", 12.3, 3.3, 0.5 + 6.15, 0, 0, -PI / 2, 0, 0, { uv: cellsUV(12.3, 3.3, 0.8) });
      });
      mod(B, "white", 1.28, 4.0, "y", 0, 3.3, -25.9, 1);                                            // Poisk
      B.push(0, 5.3, -25.9, -PI / 2, 0, 0); soyuz(B, true); B.pop();
      mod(B, "white", 2.12, 13.0, "y", 0, -7.8, -25.9, 4);                                          // Nauka
      B.sphere("silver", 1.6, 0, -15.9, -25.9);                                                     // Prichal
      // Canadarm2
      B.cyl("white", 0.45, 0.45, 1.2, "y", 8, TY + 3.2, 0.4, { seg: 12 });
      B.strut("white", [8, TY + 3.8, 0.4], [5, 13.6, 3.8], 0.22, { seg: 10 });
      B.sphere("silver", 0.5, 5, 13.6, 3.8);
      B.strut("white", [5, 13.6, 3.8], [-1, 10.5, 9.5], 0.22, { seg: 10 });
      B.sphere("silver", 0.42, -1, 10.5, 9.5);
      B.strut("dark", [-1, 10.5, 9.5], [-1.2, 9.3, 10.2], 0.32, { seg: 10 });
      B.tag("canadarm");
    }
    /* Tiangong: Tianhe core + Wentian/Mengtian labs in a T, each lab carrying a ~55 m flexible wing pair */
    function cssWing(B) {
      B.box("silver", 0.9, 0.9, 1.6, 0, 0, 1.6);
      const z0 = 2.4, L = 26;
      B.strut("truss", [0, 0, z0], [0, 0, z0 + L], 0.14);
      [-1, 1].forEach((s) => {
        B.panel("solarBlue", "solarBack", 2.15, L, s * 1.2, 0, z0 + L / 2, -PI / 2, 0, 0, { uv: cellsUV(2.15, L, 0.54) });
        B.tag("solarBlanket");
      });
      B.box("silver", 4.7, 0.16, 0.26, 0, 0, z0 + L + 0.1);
      B.tag("solarWing");
    }
    function buildTiangong(B) {
      mod(B, "white", 2.1, 8.6, "z", 0, 0, -5.3, 3);
      B.cyl("white", 1.4, 2.1, 1.4, "z", 0, 0, -0.3);
      mod(B, "white", 1.4, 4.0, "z", 0, 0, 2.4, 2);
      B.sphere("silver", 1.45, 0, 0, 5.8);
      [-1, 1].forEach((s) => B.box("radiator", 2.8, 0.08, 5.0, s * 3.5, 0, -6.2));
      bothSides(B, 0, 0, 5.8, (s) => {
        B.cyl("silver", 1.25, 1.25, 1.2, "x", 1.9, 0, 0);
        B.cyl("white", 2.1, 1.4, 1.3, "x", 3.15, 0, 0);
        mod(B, "white", 2.1, 9.0, "x", 8.3, 0, 0, 3);
        B.cyl("silver", 1.6, 2.1, 0.8, "x", 13.2, 0, 0);
        mod(B, "silver", 1.6, 5.0, "x", 16.1, 0, 0, 2);
        [6.2, 10.4].forEach((x) => B.strut("truss", [x, 2.0, 0], [x, 2.6, 0], 0.1));
        B.box("radiator", 6.0, 0.1, 2.6, 8.3, 2.65, 0);
        B.push(16.6, 0, 0, 0.22 * s, 0, 0);
        B.push(0, 0, 0, 0, 0, 0.1); cssWing(B); B.pop();
        B.push(0, 0, 0, 0, PI, -0.12); cssWing(B); B.pop();
        B.pop();
      });
      B.push(0, 0, 7.25); shenzhou(B); B.pop();
      B.push(0, -1.45, 5.8, PI / 2, 0, 0); shenzhou(B); B.pop();
      B.push(0, 0, -9.6, 0, PI, 0); tianzhou(B); B.pop();
      B.strut("white", [0, 1.4, 2.6], [0.4, 5.0, -1.5], 0.18, { seg: 8 });
      B.sphere("silver", 0.3, 0.4, 5.0, -1.5);
      B.strut("white", [0.4, 5.0, -1.5], [0.3, 2.9, -6.5], 0.18, { seg: 8 });
      B.tag("roboticArm");
    }
    function buildHubble(B) {
      mod(B, "silver", 2.13, 3.6, "z", 0, 0, -4.8, 2);
      B.cyl("dark", 1.9, 1.9, 0.08, "z", 0, 0, -6.64);
      B.cyl("silver", 2.16, 2.16, 3.0, "z", 0, 0, -1.5, { seg: 10 });
      for (let k = 0; k < 10; k += 3) {                                              // a few darker equipment-bay doors
        const a = (k + 0.5) * (PI / 5);
        B.box("dark", 1.0, 0.04, 1.6, Math.sin(a) * 2.07, -Math.cos(a) * 2.07, -1.5, 0, 0, a + PI, { uv: [1, 1] });
      }
      B.cyl("silver", 1.6, 2.13, 0.5, "z", 0, 0, 0.25);
      B.cyl("silver", 1.6, 1.6, 6.1, "z", 0, 0, 3.55, { open: true });
      B.cyl("silver", 1.64, 1.64, 0.2, "z", 0, 0, 6.5, { open: true });
      B.cyl("dark", 1.52, 1.52, 4.0, "z", 0, 0, 4.6, { open: true });
      B.cyl("black", 1.52, 1.52, 0.05, "z", 0, 0, 2.6);
      B.push(0, 1.6, 6.6, -1.83, 0, 0); B.cyl("silver", 1.62, 1.62, 0.1, "z", 0, -1.62, 0.05); B.pop();   // aperture door, open
      bothSides(B, 1.6, 0, 1.8, (s) => rigidWing(B, "solarBlue", 2, 3.5, 2.45, 1.0, 0.35 * s));
      [-1, 1].forEach((s) => {
        B.strut("silver", [0, s * 2.1, -1.2], [0, s * 4.4, -1.2], 0.05, { seg: 6 });
        dish(B, "dish", 0.66, 0.2, 0, s * 4.45, -1.2, 0.5, s * 0.7, 0.4, true);
      });
    }
    /* JWST: 18 gold hexagons on a curved backplane, tripod secondary, 5-layer kite sunshield, bus + array below */
    function buildWebb(B) {
      const T = B.THREE;
      /* tensioned foil kite in the XZ plane: 12-point rim (corners + sagging edge midpoints), an inner ring with
         alternating fold heights and a raised centre, flat-shaded so each panel catches light differently */
      const kite = (k, ph) => {
        const C = [[0, 10.6], [7.08, 3.2], [7.08, -3.2], [0, -10.6], [-7.08, -3.2], [-7.08, 3.2]], rim = [], inn = [];
        for (let j = 0; j < 6; j++) {
          const a = C[j], b = C[(j + 1) % 6];
          rim.push([a[0] * k, 0, -a[1] * k], [((a[0] + b[0]) / 2) * k * 0.97, -0.07, (-(a[1] + b[1]) / 2) * k * 0.97]);
        }
        rim.forEach((p, j) => inn.push([p[0] * 0.55, ((j + ph) % 2 ? 0.07 : -0.03) + 0.05, p[2] * 0.55]));
        const c = [0, 0.11, 0], pos = [], uv = [];
        const tri = (a, b, d) => {
          const n = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]);   // y of (b−a)×(d−a)
          (n >= 0 ? [a, b, d] : [a, d, b]).forEach((p) => { pos.push(p[0], p[1], p[2]); uv.push(p[0] / 3.5, p[2] / 3.5); });
        };
        for (let j = 0; j < 12; j++) {
          const j1 = (j + 1) % 12;
          tri(c, inn[j], inn[j1]); tri(inn[j], rim[j], rim[j1]); tri(inn[j], rim[j1], inn[j1]);
        }
        const g = new T.BufferGeometry();
        g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
        g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return g;
      };
      // each layer is inset more than the one below so all five rims show as stepped edges; 0.3 spacing > fold depth
      for (let i = 0; i < 5; i++) { B.add("kapton", kite(1 - i * 0.055, i), 0, 0.3 + i * 0.3, 0, 0, 0, 0, { uv: [1, 1] }); B.tag("sunshieldLayer"); }
      [-1, 1].forEach((s) => B.strut("dark", [s * 0.5, 0.12, 0], [s * 7.1, 0.12, 0], 0.08));
      B.strut("dark", [0, 0.12, -10.4], [0, 0.12, 10.4], 0.08);
      B.box("dark", 2.2, 0.05, 1.4, 0, 0.6, -11.3, -0.35, 0, 0);                    // momentum trim flap
      B.cyl("dark", 0.35, 0.35, 1.3, "y", 0, 1.85, -2.6, { seg: 8 });               // deployable tower
      B.box("black", 2.0, 0.9, 2.0, 0, 2.3, -2.6);
      B.push(0, 6.0, -1.4, -0.08, 0, 0);
      const D = 1.36, R = 16, rc = 1.3 / Math.sqrt(3);
      for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
        const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
        if (ring < 1 || ring > 2) continue;
        const cx = ((D * Math.sqrt(3)) / 2) * q, cy = D * (r + q / 2);
        const g = new T.CylinderGeometry(rc, rc, 0.12, 6);
        g.rotateX(PI / 2); g.rotateZ(PI / 6);
        B.add("mirror", g, cx, cy, (cx * cx + cy * cy) / (2 * R), cy / R, -cx / R, 0);
        B.tag("mirrorSegment");
      }
      B.box("black", 4.4, 5.4, 0.5, 0, 0, -0.45);                                    // backplane
      B.cyl("black", 0.32, 0.42, 0.9, "z", 0, 0, 0.35, { seg: 12 });                 // aft optics
      B.box("black", 2.2, 2.4, 2.0, 0, -1.0, -1.7);                                  // ISIM
      [[-2.6, -2.3, 0.4], [2.6, -2.3, 0.4], [0, 3.4, 0.55]].forEach((a) => B.strut("dark", a, [0, 0, 7.0], 0.09));
      B.cyl("black", 0.45, 0.45, 0.3, "z", 0, 0, 7.15, { seg: 12 });
      B.cyl("mirror", 0.37, 0.37, 0.06, "z", 0, 0, 6.98, { seg: 6 });
      B.pop();
      B.box("dark", 3.2, 1.6, 3.2, 0, -1.0, -0.8);                                   // spacecraft bus (sun side)
      B.panel("solarBlue", "solarBack", 2.5, 6.0, 0, -1.85, -5.4, PI / 2, 0, 0, { uv: cellsUV(2.5, 6, 0.5) });
      dish(B, "dish", 0.32, 0.1, 1.2, -2.0, 1.4, 0.2, -1, 0.3, false);
    }
    function buildVoyager(B) {
      dish(B, "dish", 1.83, 0.42, 0, 0.12, 0, 0, 1, 0, true);
      B.cyl("silver", 0.89, 0.89, 0.47, "y", 0, -0.12, 0, { seg: 10 });
      B.cyl("gold", 0.91, 0.91, 0.12, "y", 0, -0.3, 0, { seg: 10, open: true });
      B.cyl("gold", 0.16, 0.16, 0.02, "x", 0.86, -0.12, 0, { seg: 16 });            // the Golden Record
      B.tag("goldenRecord");
      B.sphere("silver", 0.36, 0, -0.7, 0);
      B.pushDir(-0.8, -0.15, 0.1, -1, -0.15, 0.3);                                   // RTG boom
      B.strut("truss", [0.06, 0, 0], [0.06, 3.0, 0], 0.035); B.strut("truss", [-0.06, 0, 0], [-0.06, 3.0, 0], 0.035);
      [1.6, 2.15, 2.7].forEach((t) => {
        B.cyl("black", 0.2, 0.2, 0.5, "y", 0, t, 0, { seg: 12 });
        for (let k = 0; k < 3; k++) B.box("black", 0.72, 0.48, 0.025, 0, t, 0, 0, (k * PI) / 3, 0);
        B.tag("rtg");
      });
      B.pop();
      B.pushDir(0.8, -0.1, -0.1, 1, 0.08, -0.2);                                     // science boom + scan platform
      B.strut("truss", [0.05, 0, 0], [0.05, 2.4, 0], 0.035); B.strut("truss", [-0.05, 0, 0], [-0.05, 2.4, 0], 0.035);
      B.box("gold", 0.35, 0.35, 0.35, 0, 1.0, 0);
      B.cyl("silver", 0.2, 0.2, 0.3, "x", 0, 1.55, 0.2, { seg: 12 });
      B.box("silver", 0.5, 0.4, 0.45, 0, 2.5, 0);
      B.cyl("silver", 0.1, 0.1, 0.95, "z", 0.12, 2.62, 0.3, { seg: 12 });
      B.cyl("silver", 0.07, 0.07, 0.5, "z", -0.12, 2.62, 0.2, { seg: 12 });
      B.cyl("gold", 0.24, 0.24, 0.42, "z", 0, 2.32, -0.35, { seg: 14 });
      B.pop();
      // magnetometer boom, drawn at ~40 % of its 13 m so the spacecraft itself stays readable
      B.pushDir(0.2, -0.3, -0.75, 0.35, -0.25, -1);
      B.strut("silver", [0, 0, 0], [0, 5.5, 0], 0.03, { nofit: true });
      B.box("silver", 0.12, 0.12, 0.12, 0, 2.8, 0, 0, 0, 0, { nofit: true });
      B.box("silver", 0.14, 0.14, 0.14, 0, 5.5, 0, 0, 0, 0, { nofit: true });
      B.pop();
    }
    function buildNewHorizons(B) {
      B.cyl("gold", 1.25, 1.25, 0.72, "y", 0, 0, 0, { seg: 3, scale: [0.95, 1, 1.1], t0: PI });   // flat short side toward the RTG
      B.cyl("silver", 0.3, 0.42, 0.22, "y", 0, 0.47, 0);
      dish(B, "dish", 1.05, 0.3, 0, 0.58, 0, 0, 1, 0, true);
      B.cyl("gold", 0.99, 0.38, 0.27, "y", 0, 0.68, 0, { seg: B.seg(24), open: true });   // foil blanket under the dish
      B.strut("truss", [0, 0, 0.66], [0, -0.06, 1.45], 0.08, { seg: 6 });
      B.push(0, -0.08, 1.95);
      B.cyl("black", 0.21, 0.21, 1.05, "z", 0, 0, 0, { seg: 12 });
      for (let k = 0; k < 4; k++) B.box("black", 0.64, 0.025, 0.95, 0, 0, 0, 0, 0, (k * PI) / 4);
      B.pop();
      B.tag("rtg");
      B.cyl("silver", 0.11, 0.11, 0.62, "x", -0.7, -0.12, 0.1, { seg: 12 });       // LORRI
      B.box("gold", 0.32, 0.3, 0.4, 0.62, -0.12, 0.08);                             // Ralph
      B.box("silver", 0.22, 0.2, 0.3, -0.25, -0.12, -0.5);                          // Alice
      dish(B, "dish", 0.2, 0.06, 0.95, -0.2, 0.3, 1, 0, -0.3, false);               // SWAP
    }
    function buildParker(B) {
      B.cyl("radiator", 1.15, 1.15, 0.115, "z", 0, 0, 1.1, { seg: B.seg(32) });     // heat shield, white sun face
      B.cyl("dark", 1.13, 1.13, 0.02, "z", 0, 0, 1.03, { seg: B.seg(32) });
      B.tag("heatShield");
      for (let k = 0; k < 6; k++) {
        const a = (k * PI) / 3;
        B.strut("dark", [Math.cos(a) * 0.9, Math.sin(a) * 0.9, 1.02], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.42], 0.03);
      }
      B.cyl("black", 0.6, 0.6, 1.0, "z", 0, 0, -0.1, { seg: 6 });
      B.cyl("gold", 0.62, 0.62, 0.12, "z", 0, 0, 0.35, { seg: 6 });
      [-1, 1].forEach((s) => B.box("radiator", 0.08, 0.7, 0.9, s * 0.3, 0.85, -0.15, 0, 0, s * 0.35));
      bothSides(B, 0.6, 0, -0.1, (s) => {                                             // swept back into the shadow, cells sunward
        B.push(0, 0, 0, 0, s, 0);
        B.strut("truss", [0, 0, 0], [0.15, 0, 0], 0.03);
        B.panel("solarBlue", "solarBack", 1.1, 0.7, 0.7, 0, 0, 0, s < 0 ? PI : 0, 0, { uv: cellsUV(1.1, 0.7, 0.12) });
        B.pop();
      });
      dish(B, "dish", 0.3, 0.09, 0, -0.95, -0.4, 0, -1, -0.5, false);
      B.strut("silver", [0, 0, -0.6], [0, 0, -3.0], 0.025, { nofit: true });
      [-1.6, -2.4, -3.0].forEach((z) => B.box("silver", 0.08, 0.08, 0.08, 0, 0, z, 0, 0, 0, { nofit: true }));
      for (let k = 0; k < 4; k++) {                                                   // FIELDS antennas past the shield rim
        const a = PI / 4 + (k * PI) / 2;
        B.strut("radiator", [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.3], [Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0.2], 0.012, { nofit: true });
      }
    }
    function buildChandra(B) {
      B.box("silver", 1.4, 1.4, 1.3, 0, 0, -6.0);
      B.box("radiator", 1.2, 0.08, 1.1, 0, 0.75, -6.0);
      B.cyl("silver", 0.85, 0.65, 8.2, "z", 0, 0, -1.25);
      [-4.4, -2.0, 0.4].forEach((z) => B.cyl("dark", 0.8, 0.8, 0.12, "z", 0, 0, z, { open: true }));
      B.cyl("gold", 1.95, 1.95, 1.9, "z", 0, 0, 3.8, { seg: 8 });
      B.cyl("silver", 1.2, 1.2, 2.4, "z", 0, 0, 5.95, { open: true });
      B.cyl("dark", 1.12, 1.12, 2.4, "z", 0, 0, 5.95, { open: true });
      B.cyl("black", 1.12, 1.12, 0.05, "z", 0, 0, 4.9);
      B.push(0, 1.2, 7.15, -1.9, 0, 0); B.cyl("silver", 1.22, 1.22, 0.08, "z", 0, -1.22, 0.04); B.pop();
      bothSides(B, 1.95, 0, 3.8, (s) => rigidWing(B, "solarBlue", 3, 2.5, 1.5, 0.6, 0.5 * s));
    }
    function buildXMM(B) {
      B.box("gold", 1.9, 1.9, 1.3, 0, 0, -5.3);
      [[-0.45, 0.4], [0.45, 0.4], [0, -0.5]].forEach((c) => B.cyl("black", 0.25, 0.25, 0.5, "z", c[0], c[1], -6.2, { seg: 12 }));
      [-1, 1].forEach((s) => B.box("radiator", 0.08, 1.4, 1.0, s * 1.0, 0, -5.3));
      B.cyl("white", 0.95, 0.95, 6.8, "z", 0, 0, -1.25, { seg: 16 });
      [-3.5, -1.25, 1.0].forEach((z) => B.cyl("silver", 0.98, 0.98, 0.14, "z", 0, 0, z, { seg: 16, open: true }));
      B.cyl("silver", 1.6, 1.6, 1.4, "z", 0, 0, 2.9, { seg: 16 });
      [[0, 0.62], [-0.62, -0.38], [0.62, -0.38]].forEach((c) => {
        B.cyl("silver", 0.5, 0.5, 1.6, "z", c[0], c[1], 4.4, { seg: 16 });
        B.cyl("black", 0.42, 0.42, 0.04, "z", c[0], c[1], 5.21, { seg: 16 });
        B.tag("mirrorModule");
      });
      B.box("silver", 3.4, 0.08, 2.6, 0, 1.7, 4.3);
      bothSides(B, 1.6, 0, 2.9, () => rigidWing(B, "solarBlue", 3, 2.0, 1.9, 0.5, 0));
    }
    function buildFermi(B) {
      B.box("silver", 1.8, 0.72, 1.8, 0, 0.56, 0);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) B.box("radiator", 0.41, 0.03, 0.41, -0.675 + i * 0.45, 0.935, -0.675 + j * 0.45);
      B.tag("latTower", 16);
      B.box("gold", 1.4, 1.1, 1.4, 0, -0.35, 0);
      [-1, 1].forEach((s) => B.cyl("white", 0.13, 0.13, 0.3, "y", s * 0.82, -0.2, 0.45, { seg: 12 }));
      [-0.45, 0.45].forEach((x) => [-1, 1].forEach((s) => B.cyl("radiator", 0.08, 0.08, 0.06, "z", x, -0.1, s * 0.72, { seg: 10 })));   // GBM NaI
      bothSides(B, 0.7, -0.35, 0, (s) => rigidWing(B, "solarBlue", 2, 1.5, 1.5, 0.35, 0.2 * s));
      B.strut("silver", [0.3, -0.9, -0.4], [0.5, -1.5, -0.6], 0.03);
      dish(B, "dish", 0.3, 0.09, 0.5, -1.55, -0.6, 0.3, -1, -0.2, false);
    }
    function buildTESS(B) {
      B.box("gold", 1.2, 1.0, 1.2, 0, 0, 0);
      B.box("silver", 0.7, 0.12, 1.7, 0, 0.56, 0);
      for (let k = 0; k < 4; k++) {
        const f = -1.5 + k;
        B.push(0, 0.62, f * 0.42, f * 0.42, 0, 0);
        B.cyl("silver", 0.17, 0.17, 0.35, "y", 0, 0.18, 0, { seg: 14 });
        B.cyl("black", 0.27, 0.16, 0.55, "y", 0, 0.62, 0, { seg: 14 });
        B.pop();
        B.tag("camera");
      }
      bothSides(B, 0.6, 0, 0, () => rigidWing(B, "solarBlue", 2, 0.95, 1.1, 0.2, 0));
      B.strut("silver", [0, -0.5, 0], [0, -0.75, 0], 0.04);
      dish(B, "dish", 0.36, 0.1, 0, -0.78, 0, 0, -1, 0, true);
    }
    function buildGaia(B) {
      const T = B.THREE, n = 12, tl = (2 * PI) / n;
      for (let i = 0; i < n; i++) {
        const a = i * tl + 0.01, l = tl - 0.02;
        B.add("dark", new T.RingGeometry(1.9, 5.1, 1, 1, a, l), 0, 0.02, 0, -PI / 2, 0, 0);
        B.add("solarBlue", new T.RingGeometry(1.9, 3.5, 1, 1, -a - l, l), 0, -0.02, 0, PI / 2, 0, 0, { uv: [3, 3] });
        B.add("silver", new T.RingGeometry(3.5, 5.1, 1, 1, -a - l, l), 0, -0.02, 0, PI / 2, 0, 0);
        B.strut("silver", [Math.cos(a) * 1.9, 0.04, -Math.sin(a) * 1.9], [Math.cos(a) * 5.1, 0.04, -Math.sin(a) * 5.1], 0.03);
        B.tag("sunshieldPanel");
      }
      B.cyl("gold", 1.9, 1.9, 0.9, "y", 0, 0.47, 0, { seg: 12 });
      B.cyl("black", 1.45, 1.75, 2.1, "y", 0, 1.97, 0, { seg: 12 });
      [-1, 1].forEach((s) => B.box("silver", 1.1, 0.72, 0.05, 0, 2.45, s * 1.58, s * 0.14, 0, 0));
      B.cyl("silver", 0.8, 0.8, 0.06, "y", 0, -0.08, 0, { seg: 8 });
    }
    function buildEuclid(B) {
      B.cyl("gold", 1.6, 1.6, 1.0, "y", 0, -1.9, 0, { seg: 6 });
      B.cyl("silver", 1.3, 1.3, 3.0, "y", 0, 0.1, 0);
      B.cyl("dark", 0.65, 0.65, 0.7, "z", 0, 1.0, 1.25, { seg: 16 });
      B.cyl("black", 0.6, 0.6, 0.04, "z", 0, 1.0, 1.61, { seg: 16 });
      B.panel("solarBlue", "silver", 3.4, 3.9, -1.55, -0.45, 0, 0, -PI / 2, 0, { uv: cellsUV(3.4, 3.9, 0.42) });
      B.push(-1.55, 1.5, 0, 0, 0, -PI / 4);
      B.panel("solarBlue", "silver", 3.4, 1.2, 0, 0.6, 0, 0, -PI / 2, 0, { uv: cellsUV(3.4, 1.2, 0.42) });
      B.pop();
      B.tag("sunshield");
      dish(B, "dish", 0.35, 0.1, 0.8, -2.5, 0.8, 0.2, -1, 0.2, false);
    }
    function buildSatellite(B) {
      B.box("gold", 1.6, 1.6, 2.0, 0, 0, 0);
      bothSides(B, 0.8, 0, 0, () => rigidWing(B, "solarBlue", 3, 1.6, 1.3, 0.6, 0));
      dish(B, "dish", 0.6, 0.18, 0, 0.85, 0.3, 0, 1, 0.3, true);
    }
    const BUILD = {
      iss: buildISS, tiangong: buildTiangong, hubble: buildHubble, webb: buildWebb, voyager: buildVoyager,
      newhorizons: buildNewHorizons, parker: buildParker, chandra: buildChandra, xmm: buildXMM, fermi: buildFermi,
      tess: buildTESS, gaia: buildGaia, euclid: buildEuclid, satellite: buildSatellite,
    };

    /* model = { group (add to a pivot), fitScale (pivot scale), tilt, phase, dispose(), … } */
    function build(THREE, id, kit, opts) {
      const arch = archetypeFor(id);
      const B = makeBatch(THREE, !!(opts && opts.low));
      BUILD[arch](B);
      const out = B.finish(kit);
      out.id = id; out.arch = arch;
      out.tilt = POSE[arch][0]; out.phase = POSE[arch][1];
      out.group.name = "craft-model:" + arch;
      return out;
    }
    return { ARCH, POSE, TARGET_R, MAX_R, archetypeFor, createKit, build };
  })();
  /* @craft-models:end */

  /* cockpit hero for a spacecraft: lights stay put while the pivot turns; one model kept in memory at a time.
     SKY-160: the procedural model shows at once; where NASA published one, its file is fetched and takes over when in. */
  function craftHeroFrame(THREE, ck, obj, timeSec, spinRad, p) {
    const CF = global.SkyCraftFiles;
    if (!ck.craftHero) {
      const root = new THREE.Group(), pivot = new THREE.Group(), aim = new THREE.Object3D();
      // hard sunlight from one side, a faint cold return and just enough fill for the shadow side to be read
      const key = new THREE.DirectionalLight(0xfff2de, 1.0); key.position.set(-3, 2.6, 4); key.target = aim;
      const rim = new THREE.DirectionalLight(0xc6d2ea, 0.2); rim.position.set(3.5, 0.8, -3); rim.target = aim;
      root.add(pivot, aim, key, rim, new THREE.HemisphereLight(0xaaaeb8, 0x27292e, 0.16));
      root.visible = false;
      ck.heroGroup.add(root);
      ck.craftHero = root; ck.craftPivot = pivot; ck.craftModel = null; ck.craftFile = null;
    }
    const low = engine.qualityTier === "low", mkey = obj.id + (low ? ":low" : "");
    const env = CF ? CF.environment(THREE, engine.renderer, !!CF.NEAR_EARTH[obj.id]) : null;
    const anisotropy = engine.renderer && engine.renderer.capabilities ? Math.min(4, engine.renderer.capabilities.getMaxAnisotropy()) : 1;
    if (!ck.craftModel || ck.craftModel.key !== mkey) {
      if (ck.craftModel) ck.craftModel.dispose();
      if (!ck.craftKit) {
        ck.craftKit = SkyCraftModels.createKit(THREE, { anisotropy });
        if (CF) Object.keys(ck.craftKit.mat).forEach((k) => CF.dress(THREE, ck.craftKit.mat[k], { relief: k === "gold" || k === "kapton" || k === "silver" ? "foil" : "", freq: k === "gold" ? 34 : 14 }));
      }
      Object.keys(ck.craftKit.mat).forEach((k) => {
        const m = ck.craftKit.mat[k];
        if (!m.envMap !== !env) m.needsUpdate = true;
        m.envMap = env;
      });
      const m = SkyCraftModels.build(THREE, obj.id, ck.craftKit, { low });
      m.key = mkey;
      if (!ck.craftModel || ck.craftModel.id !== obj.id) ck.craftArriveT = ck.craftSpin0 = null;   // a tier change keeps the pose
      ck.craftModel = m;
      ck.craftPivot.add(m.group);
    }
    // the file model wanted now (Voyager 1 and 2 share one); the ISS is too heavy to start on a weak phone, but one already
    // loaded is not thrown away when the frame rate dips
    let name = CF ? CF.fileFor(obj.id) : null;
    if (low && name === "iss" && !(ck.craftFile && ck.craftFile.name === "iss")) name = null;
    if ((ck.craftFile ? ck.craftFile.name : null) !== name) {
      if (ck.craftFile && ck.craftFile.model) ck.craftFile.model.dispose();
      const want = (ck.craftFile = name ? { name, model: null, failed: false } : null);
      if (want) CF.load(THREE, name, { env, anisotropy }).then(
        (model) => { if (ck.craftFile === want) { want.model = model; ck.craftPivot.add(model.group); ck.craftSpin0 = ck.craftArriveT = null; } else model.dispose(); },   // the chosen pose, from now
        () => { want.failed = true; });   // the procedural model stays; asked again only after another craft was shown
    }
    const F = ck.craftFile && ck.craftFile.model, M = ck.craftModel, prog = (p && p.ckProgress) || 0;
    M.group.visible = !F;
    ck.craftPivot.scale.setScalar(F ? F.fit : M.fitScale);
    if (prog >= 0.99) { if (ck.craftArriveT == null) ck.craftArriveT = timeSec; } else ck.craftArriveT = null;
    // arrive on the curated three-quarter view, then turn slowly; on the way in it only sways. The app's spin angle has
    // been running since it opened, so only what it turns after this arrival counts.
    const phase = F ? F.view.yaw : M.phase;
    if (spinRad != null && (ck.craftSpin0 == null || prog < 0.99)) ck.craftSpin0 = spinRad;
    const yaw = spinRad != null ? phase + spinRad - ck.craftSpin0 + (prog < 0.99 ? 0.16 * Math.sin(timeSec * 0.35) : 0)
      : phase + (ck.craftArriveT != null ? (timeSec - ck.craftArriveT) * 0.12 : 0.16 * Math.sin(timeSec * 0.35));
    ck.craftPivot.rotation.set(F ? F.view.tilt : M.tilt, yaw, 0);
    ck.craftHero.visible = true;
  }

  function computeDeepSpaceBackdrop(opts) {
    const fn = global.SkyDsoRender && global.SkyDsoRender.math && global.SkyDsoRender.math.deepSpaceBackdrop;
    if (fn) return fn(opts);
    const o = opts || {}, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const d = Math.max(0, Number(o.distLy) || 0), logD = d > 1e-6 ? Math.log10(d) : -6;
    const mwByDist = 1 - smooth(2.0, 3.6, logD), starByDist = 1 - smooth(3.3, 4.7, logD);
    const arr = Math.max(0, Math.min(1, Number(o.arrival) || 0)), specOn = !!o.specOn;
    let mwExp = 0, starExp = 0, starLimit = 8.1, floor = [0, 0, 0], showSkyBox = false;
    if (o.isBlackHole) { mwExp = 0.28 * (1 - smooth(4.2, 5.2, logD)); starExp = 0.9 * starByDist; starLimit = 7.4; }
    else if (o.isDso) { mwExp = 0.48 * mwByDist * (1 - arr); starExp = (0.28 + 1.22 * (1 - arr)) * starByDist; starLimit = 5.8 + 2.5 * (1 - arr); floor = mwExp > 0.05 ? [0.004 * mwByDist, 0.006 * mwByDist, 0.012 * mwByDist] : [0, 0, 0]; showSkyBox = specOn || mwExp > 0.004; }
    else { mwExp = 0.50 * mwByDist; starExp = 1.65 * starByDist; floor = [0.003 * mwByDist, 0.005 * mwByDist, 0.010 * mwByDist]; showSkyBox = specOn || mwExp > 0.004; }
    if (specOn) { showSkyBox = !o.isBlackHole; mwExp = Math.max(mwExp, 0.45); }
    return { mwExp, starExp, starLimit, floor, showSkyBox, starByDist, mwByDist };
  }
  engine.deepSpaceBackdrop = computeDeepSpaceBackdrop;

  function dsoFrame(THREE, slot, parent, camera, obj, timeSec, nightVis) {
    const A = global.SkyDsoApp;
    if (!A) return;
    camera.updateMatrixWorld(true);
    A.frame(slot, { THREE, parent, camera, obj, ts: timeSec, lowTier: engine.qualityTier === "low", nightVis: nightVis ? 1 : 0 });
  }

  /* SKY-159: the longitude and latitude a world shows on arrival (Pluto: the heart; the Moon: the side we know) */
  const COCKPIT_FACE = { Pluto: { lat: 18, lon: 175 }, Moon: { lat: 0, lon: 0 } };
  /* SKY-161: the destination planet drawn as Bề Mặt draws it: its own surface shader, Earth's clouds, the air on the limb,
     lit from the cockpit's fixed Sun. Returns false where the simple ball must do (no shaders, weak phone). */
  function cockpitPlanet(THREE, ck, id, group, spin, timeSec, sun) {
    const orb = engine.orbit, look = BODY_LOOK[id];
    if (ck.plainFor !== id) { ck.plainFor = id; ck.plain = engine.qualityTier === "low"; }   // not switched mid-view
    if (!look || !orb || !orb.useOS || ck.plain) return false;
    let g = group.userData.full;
    if (!g) {
      const pole = new THREE.Group(), turn = new THREE.Group();
      pole.add(turn);
      const mat = getOrbitPlanetMaterial(THREE, look.kind, ck.surfaceMats || (ck.surfaceMats = {}));
      turn.add(new THREE.Mesh(orb.planetMesh.geometry, mat));
      let cloud = null, atmo = null;
      if (id === "Earth") {
        cloud = orb.earthCloudMat.clone();
        turn.add(new THREE.Mesh(orb.earthCloudMesh.geometry, cloud));
      }
      if (look.atmo) {
        atmo = orb.atmoMat.clone();
        const shell = new THREE.Mesh(orb.atmoMesh.geometry, atmo);
        shell.scale.setScalar(look.atmo.scale);
        pole.add(shell);
      }
      const ring = id === "Saturn" ? group.children[1] : null;
      const ringN = new THREE.Vector3(0, 0, 1);
      if (ring) {
        ringN.applyEuler(ring.rotation);
        if (ringN.y < 0) ringN.negate();
        pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ringN);
      } else if (COCKPIT_FACE[id]) pole.rotation.x = COCKPIT_FACE[id].lat * DEG;
      else pole.rotation.z = look.tilt * DEG;
      group.add(pole);
      g = group.userData.full = { pole, turn, mat, cloud, atmo, ringN };
    }
    g.turn.rotation.y = spin;
    const u = g.mat.uniforms, tex = (k) => engine.textures[k] || null, lc = id.toLowerCase();
    const map = tex(lc + "_map_hd") || (look.tex ? tex(look.tex) : null);
    u.uMap.value = map; u.uHasMap.value = map ? 1 : 0;
    const nrm = tex(lc + "_nrm_hd");
    u.uNrm.value = nrm; u.uHasNrm.value = nrm ? 1 : 0;
    u.uBaseColor.value.set(look.base);
    u.uSunDir.value.copy(sun);
    u.uTime.value = timeSec; u.uCamDist.value = 6;   // seen from well off: no close-up grain
    u.uSeed.value = look.seed; u.uExposure.value = look.exp; u.uSunI.value = look.sunI;
    if (look.tint) u.uTint.value.set(look.tint[0], look.tint[1], look.tint[2]);
    u.uSat.value = look.sat || 1;
    if (look.atmo) { u.uAtmoDay.value.set(look.atmo.day); u.uAtmoTwi.value.set(look.atmo.twi); }
    u.uAtmoAmt.value = look.surfAtmo || 0;
    if (look.jet) { u.uJetAmp.value = look.jet.amp; u.uJetFreq.value = look.jet.freq; u.uFlowRate.value = look.jet.rate; }
    if (look.kind === "jupiter") u.uGrsSpin.value = tex("jupiter_map_hd") ? 0.25 : 0;
    if (id === "Saturn") {
      const ringTex = tex("saturn_ring");
      u.uHexAmp.value = 0.2;
      u.uRingMap.value = ringTex; u.uHasRing.value = ringTex ? 1 : 0;
      u.uRingN.value.copy(g.ringN);
      const c = ck.heroGroup.position;
      u.uBody.value.set(c.x, c.y, c.z, ck.heroGroup.scale.x);
    }
    if (g.cloud) {
      const night = tex("earth_night_hd"), brc = tex("earth_brc_hd"), drift = timeSec * 0.0015;
      u.uNight.value = night; u.uHasNight.value = night ? 1 : 0;
      u.uBrc.value = brc; u.uHasBrc.value = brc ? 1 : 0;
      if (brc && brc.image) u.uTexel.value.set(1 / brc.image.width, 1 / brc.image.height);
      u.uCloudDrift.value = drift;
      const cu = g.cloud.uniforms;
      cu.uBrc.value = brc; cu.uHasBrc.value = brc ? 1 : 0;
      cu.uCloudMap.value = tex("earth_clouds");
      cu.uHasLive.value = 0; cu.uLiveCloud.value = null; cu.uFx.value = 0; cu.uFullLight.value = 0;
      cu.uCloudDrift.value = drift; cu.uTime.value = timeSec; cu.uSunI.value = look.sunI;
      cu.uSunDir.value.copy(sun);
    }
    if (g.atmo) {
      const au = g.atmo.uniforms;
      au.uSunDir.value.copy(sun);
      au.uDay.value.set(look.atmo.day); au.uTwi.value.set(look.atmo.twi);
      au.uInner.value = look.atmo.inner; au.uIntensity.value = look.atmo.int;
    }
    return true;
  }

  function updateHeroTarget(THREE, targetObj, typeColorHex, timeSec, p) {
    const ck = engine.cockpit;
    Object.keys(ck.planetMeshes).forEach((k) => { ck.planetMeshes[k].visible = false; });
    ck.stellarGroup.visible = false;
    ck.exoMesh.visible = false;
    if (ck.clusterGroup) ck.clusterGroup.visible = false;
    if (ck.craftHero) ck.craftHero.visible = false;
    ck.bhActive = false;
    const spinRad = p && p.ckSpinRad != null ? p.ckSpinRad : null;
    if (!targetObj || targetObj.type !== "planet") ck.hdFor = "";
    ck.stellarGroup.rotation.y = spinRad || 0;
    ck.exoMesh.rotation.y = spinRad || 0;

    if (!targetObj) {
      clearBlackHoleFrame(ck.bhPass, ck.skyBox, ck.deepStarMat);
      ck.stellarGroup.visible = true;
      return;
    }

    const tType = targetObj.type;
    if (tType === "blackhole" && ck.bhPass && targetObj.bh) {
      const inc = (targetObj.bh.incl || 16) * DEG;
      const rs = ck.heroGroup.scale.x / 2.598;
      const n = (_bh.cn || (_bh.cn = new THREE.Vector3())).set(0, Math.cos(inc), Math.sin(inc)).normalize();
      const specTex = p && p.specBandId && engine.specTextures && engine.specTextures[p.specBandId] || null;
      setBlackHoleFrame(THREE, ck.scene, ck.bhPass, ck.cam, ck.deepStarMat, ck.skyBox, ck.celestialRoot, ck.heroGroup.position, rs, targetObj.bh, n, timeSec,
        p ? { hawkingGlow: p.bhHawkingGlow || 0, specOn: p.specOn ? 1 : 0, specEnergy: p.specEnergy != null ? p.specEnergy : 0.35, specTex, hasSpecTex: specTex ? 1 : 0, nightVis: p.nightVision ? 1 : 0 } : null);
      ck.bhActive = true;
      return;
    }
    clearBlackHoleFrame(ck.bhPass, ck.skyBox, ck.deepStarMat);
    if (tType === "planet" && targetObj.id === "Sun") {
      const rg = !!(p && p.solarEpochRedGiant);
      ck.stellarGroup.visible = true;
      const u = ck.stellarMat.uniforms;
      u.uTime.value = timeSec;
      u.uStarColor.value.set(rg ? "#FF5B38" : "#FFCE6B");
      u.uOrbit.value = 1.0;
      u.uSpotN.value = 0.0;
      u.uGran.value = rg ? 0.0 : 0.45;
      u.uUseTex.value = !rg && engine.textures.sun ? 1.0 : 0.0;
      if (!rg && engine.textures.sun) u.uMap.value = engine.textures.sun;
      const sl = engine.sunLive;
      if (!rg && sl && sl.spots && u.uSpots) {
        u.uSpotsLive.value = 1.0;
        const sp = u.uSpots.value;
        for (let i = 0; i < 8; i++) {
          const s0 = sl.spots[i];
          if (s0) { latLonToObj(THREE, s0.lat, s0.lon, _tmpV.v || (_tmpV.v = new THREE.Vector3())); sp[i].set(_tmpV.v.x, _tmpV.v.y, _tmpV.v.z, s0.r); }
          else sp[i].set(0, 1, 0, 0);
        }
      } else if (u.uSpotsLive) {
        u.uSpotsLive.value = 0.0;
      }
      ck.starCoronaMat.uniforms.uColor.value.set(rg ? "#FF4222" : "#FFA83A");
      ck.starCoronaMat.uniforms.uIntensity.value = rg ? 1.45 : 1.25;
    } else if (tType === "planet" && ck.planetMeshes[targetObj.id]) {
      const m = ck.planetMeshes[targetObj.id];
      m.visible = true;
      // the ball turns; Saturn's tilted ring stays where it is instead of wobbling round with it
      let spin = spinRad != null ? spinRad : timeSec * 0.14;
      const face = COCKPIT_FACE[targetObj.id];
      if (face) {   // held on that longitude until the ship is there, turning from then on
        if (ck.faceFor !== targetObj.id || ((p && p.ckProgress) || 0) < 0.99) { ck.faceFor = targetObj.id; ck.faceSpin0 = spin; }
        spin = (-90 - face.lon) * DEG + spin - ck.faceSpin0;
      } else ck.faceFor = null;
      m.children[0].rotation.y = spin;
      if (face) m.children[0].rotation.order = "XYZ", m.children[0].rotation.x = face.lat * DEG;
      const mat = ck.planetMaterials[targetObj.id];
      // SKY-121: the 2K map is asked for once per destination, and worn while it is in memory
      if (ck.hdFor !== targetObj.id) { ck.hdFor = targetObj.id; engine.ensureOrbitTextures(targetObj.id); }
      const lc = targetObj.id.toLowerCase(), map = engine.textures[lc + "_map_hd"] || engine.textures[lc] || null;
      if (mat && mat.uniforms && mat.uniforms.uMap.value !== map) {
        mat.uniforms.uMap.value = map;
        mat.uniforms.uHasMap.value = map ? 1.0 : 0.0;
      }
      if (mat && mat.uniforms && mat.uniforms.uSunDir) {
        const sLen = Math.hypot(0.86, 0.28, 0.42);
        mat.uniforms.uSunDir.value.set(0.86 / sLen, 0.28 / sLen, 0.42 / sLen);
      }
      const full = cockpitPlanet(THREE, ck, targetObj.id, m, spin, timeSec, mat.uniforms.uSunDir.value);
      m.children[0].visible = !full;
      if (m.userData.full) m.userData.full.pole.visible = full;
    } else if (tType === "spacecraft") {
      craftHeroFrame(THREE, ck, targetObj, timeSec, spinRad, p);   // SKY-155: the real design of this craft, by ID
    } else if (tType === "exoplanet") {
      ck.exoMesh.visible = true;
      ck.exoMat.uniforms.uTime.value = spinRad != null ? 0 : timeSec;
      ck.exoMat.uniforms.uSeed.value = (hashStr(targetObj.id) % 1000) * 0.017;
      const c = new THREE.Color(targetObj.color || "#4AC29A");
      ck.exoMat.uniforms.uAtmoColor.value.copy(c);
      ck.exoMat.uniforms.uOceanColor.value.set("#114B86");
      ck.exoMat.uniforms.uLandColor.value.set("#3C8D64").lerp(c, 0.25);
    } else if (tType === "galaxy_cluster") {
      // SKY-264: Multi-galaxy cluster rendered as many galaxies + faint intracluster haze
      if (ck.clusterGroup) {
        ck.clusterGroup.visible = true;
        ck.clusterGroup.rotation.y = spinRad != null ? spinRad : timeSec * 0.03;
        ck.clusterGroup.rotation.x = 0.24;
      }
    } else if (tType === "waypoint" || targetObj.emptyCoords) {
      // SKY-264: Empty or generic coordinate waypoint draws NO fabricated star
    } else if (tType === "galaxy" || tType === "nebula" || tType === "cluster") {
      dsoFrame(THREE, "ck", ck.heroGroup, ck.cam, targetObj, timeSec, p && p.nightVision ? 1 : 0);   // SKY-127: the real photograph with depth
    } else {
      ck.stellarGroup.visible = true;
      ck.stellarMat.uniforms.uTime.value = timeSec;
      if (ck.stellarMat.uniforms.uOrbit) ck.stellarMat.uniforms.uOrbit.value = 0.0;
      if (ck.stellarMat.uniforms.uSpotsLive) ck.stellarMat.uniforms.uSpotsLive.value = 0.0;
      const sc = typeColorHex || targetObj.color || "#9CC8FF";
      ck.stellarMat.uniforms.uStarColor.value.set(sc);
      ck.stellarMat.uniforms.uUseTex.value = 0.0;
      ck.starCoronaMat.uniforms.uColor.value.set(sc);
    }
  }

  function initOrbitScene(THREE) {
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(46, 1, 0.01, 4000);
    cam.position.set(0, 0.6, 2.8);

    const skyUniforms = {
      uMilkyWayMap: { value: null },
      uHasMap: { value: 0 },
      uSpecTex: { value: null },
      uHasSpecTex: { value: 0 },
      uAlpha: { value: 0.96 },
      uExposure: { value: 0.72 },
      uModeGlobe: { value: 1.0 },
      uXray: { value: 0 },
      uAtmo: { value: 0 },
      uYearOffset: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.6, 0.3, 0.7) },
      uCosmicTint: { value: new THREE.Vector3(1, 1, 1) },
      uGamma: { value: 0.9 },
      uFloor: { value: new THREE.Vector3(0.004, 0.006, 0.012) },
      uSpecOn: { value: 0 },
      uSpecEnergy: { value: 0.35 },
      uNightVision: { value: 0 },
      uRelBeta: { value: 0 },
      uRelGamma: { value: 1 },
      uRelVisibleOnly: { value: 1 },
      uRelNoseWorld: { value: new THREE.Vector3(0, 0, -1) },
      uSkyInvMat: { value: new THREE.Matrix3() },
    };
    const skyBox = new THREE.Mesh(
      new THREE.SphereGeometry(1400, 64, 48),
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    const celestialRoot = new THREE.Group();
    celestialRoot.add(skyBox);
    scene.add(celestialRoot);
    const ssO = makeSpaceStarPoints(THREE);
    const deepStarMat = ssO.mat;
    celestialRoot.add(ssO.pts);
    const bhPass = makeBlackHolePass(THREE, skyUniforms);
    if (bhPass) scene.add(bhPass);

    const OS = global.SkyOrbitShaders || null;
    const planetRoot = new THREE.Group();       // axial tilt (rotation.z)
    scene.add(planetRoot);
    const spinRoot = new THREE.Group();         // planetary spin (rotation.y)
    planetRoot.add(spinRoot);

    const sunInit = new THREE.Vector3(0.66, 0.30, 0.69).normalize();
    // Legacy planet material (used until a lazily-built per-kind material takes over, or if orbit-shaders.js is missing)
    const planetMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uHasMap: { value: 0.0 },
        uBaseColor: { value: new THREE.Color("#DF6A49") },
        uRimColor: { value: new THREE.Color("#F08C6A") },
        uAtmoColor: { value: new THREE.Color("#E88B5A") },
        uSunDir: { value: sunInit.clone() },
        uAmbient: { value: 0.16 },
        uFullLight: { value: 0.0 },
        uSurfaceType: { value: 2.0 },
        uTime: { value: 0.0 },
        uCamDist: { value: 2.85 },
        uSeed: { value: 2.4 },
      },
      vertexShader: ORBIT_PLANET_VERT,
      fragmentShader: ORBIT_PLANET_FRAG,
    });
    const planetMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 96, 64), planetMat);
    spinRoot.add(planetMesh);

    let earthCloudMat;
    if (OS) {
      earthCloudMat = new THREE.ShaderMaterial({
        uniforms: {
          uBrc: { value: null },
          uCloudMap: { value: null },
          uLiveCloud: { value: null },
          uHasLive: { value: 0.0 },
          uHasBrc: { value: 0.0 },
          uCloudDrift: { value: 0.0 },
          uTime: { value: 0.0 },
          uFx: { value: 0.0 },
          uFxT: { value: 0.0 },
          uFullLight: { value: 0.0 },
          uSunI: { value: 1.0 },
          uSunDir: { value: sunInit.clone() },
          uStorm0: { value: new THREE.Vector4(0, 1, 0, 0.001) },
          uStorm1: { value: new THREE.Vector4(0, 1, 0, 0.001) },
          uStorm2: { value: new THREE.Vector4(0, 1, 0, 0.001) },
          uHemi: { value: new THREE.Vector3(-1, -1, 1) },
        },
        vertexShader: OS.VERT,
        fragmentShader: OS.EARTH_CLOUD_FRAG,
        transparent: true,
        depthWrite: false,
      });
    } else {
      earthCloudMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    }
    const earthCloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.008, 96, 64), earthCloudMat);
    earthCloudMesh.visible = false;
    spinRoot.add(earthCloudMesh);

    const exoMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSeed: { value: 1.0 },
        uCamDist: { value: 2.85 },
        uFullLight: { value: 0.0 },
        uFx: { value: 0.0 },
        uFxT: { value: 0.0 },
        uSunI: { value: 1.0 },
        uSunDir: { value: sunInit.clone() },
        uOceanColor: { value: new THREE.Color("#0F4E88") },
        uLandColor: { value: new THREE.Color("#3D8B68") },
        uAtmoColor: { value: new THREE.Color("#4AC29A") },
      },
      vertexShader: ORBIT_PLANET_VERT,
      fragmentShader: OS ? OS.EXO_FRAG : ORBIT_EXO_FRAG,
    });
    const exoMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 96, 64), exoMat);
    exoMesh.visible = false;
    spinRoot.add(exoMesh);

    const exoCloudMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0.0 },
        uSeed: { value: 1.0 },
        uFullLight: { value: 0.0 },
        uFx: { value: 0.0 },
        uFxT: { value: 0.0 },
        uSunDir: { value: sunInit.clone() },
      },
      vertexShader: ORBIT_PLANET_VERT,
      fragmentShader: OS ? OS.EXO_CLOUD_FRAG : ORBIT_CLOUD_FRAG,
      transparent: true,
      depthWrite: false,
    });
    const exoCloudMesh = new THREE.Mesh(new THREE.SphereGeometry(1.015, 72, 48), exoCloudMat);
    exoCloudMesh.visible = false;
    spinRoot.add(exoCloudMesh);

    // Atmosphere: legacy additive Fresnel shell, or BackSide limb-glow shell (orbit-shaders.js)
    let atmoMat;
    if (OS) {
      atmoMat = new THREE.ShaderMaterial({
        uniforms: {
          uSunDir: { value: sunInit.clone() },
          uDay: { value: new THREE.Color("#4DB2FF") },
          uTwi: { value: new THREE.Color("#BC490B") },
          uIntensity: { value: 1.0 },
          uInner: { value: 0.73 },
          uColor: { value: new THREE.Color("#68B6FF") },
          uPower: { value: 2.9 },
        },
        vertexShader: OS.VERT,
        fragmentShader: OS.ATMO_FRAG,
        side: THREE.BackSide,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    } else {
      atmoMat = limbGlowMaterial(THREE, "#68B6FF", 1.03, 2.9, 0.85);
    }
    const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(OS ? 1.0 : 1.03, 96, 64), atmoMat);
    planetRoot.add(atmoMesh);

    const saturnRingGeo = new THREE.RingGeometry(global.SkyRings.INNER, global.SkyRings.OUTER, 256, 1);
    const saturnRingMat = global.SkyRings.material(THREE, { fromModel: true });
    saturnRingMat.uniforms.uSunDir.value.copy(sunInit);
    const saturnRingMesh = new THREE.Mesh(saturnRingGeo, saturnRingMat);
    // equatorial plane of the (tilted) planet; does not spin
    saturnRingMesh.rotation.x = -Math.PI * 0.5;
    saturnRingMesh.visible = false;
    planetRoot.add(saturnRingMesh);

    // Aurora oval shell (additive), shown only while an aurora FX is active
    const auroraMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sunInit.clone() },
        uPole: { value: new THREE.Vector3(0, 1, 0) },
        uColLow: { value: new THREE.Color("#36FF7A") },
        uColHigh: { value: new THREE.Color("#FF4A6A") },
        uOvalLat: { value: 1.17 },
        uTime: { value: 0.0 },
        uIntensity: { value: 1.4 },
        uNightBias: { value: 1.0 },
        uGrid: { value: null },
        uHasGrid: { value: 0.0 },
      },
      vertexShader: OS ? OS.VERT : ORBIT_PLANET_VERT,
      fragmentShader: OS ? OS.AURORA_FRAG : "void main(){ discard; }",
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const auroraMesh = new THREE.Mesh(new THREE.SphereGeometry(1.03, 96, 64), auroraMat);
    auroraMesh.visible = false;
    spinRoot.add(auroraMesh);

    // Escaping-gas tail (Mercury sodium tail, GJ 436 b hydrogen tail) in world space
    const tailMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color("#FFB347") },
        uIntensity: { value: 1.0 },
        uTime: { value: 0.0 },
      },
      vertexShader: OS ? OS.TAIL_VERT : "void main(){ gl_Position = vec4(2.0); }",
      fragmentShader: OS ? OS.TAIL_FRAG : "void main(){ discard; }",
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const tailGeo = new THREE.ConeGeometry(1, 1, 32, 1, true);
    tailGeo.rotateX(Math.PI);
    tailGeo.translate(0, -0.5, 0);
    const tailMesh = new THREE.Mesh(tailGeo, tailMat);
    tailMesh.visible = false;
    scene.add(tailMesh);

    // Solar prominence arch / coronal rain
    const promMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(1.0, 0.45, 0.2) },
        uIntensity: { value: 1.6 },
        uTime: { value: 0.0 },
        uRain: { value: 0.0 },
      },
      vertexShader: OS ? OS.PROM_VERT : "void main(){ gl_Position = vec4(2.0); }",
      fragmentShader: OS ? OS.PROM_FRAG : "void main(){ discard; }",
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const promMesh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.018, 10, 64, Math.PI), promMat);
    promMesh.visible = false;
    scene.add(promMesh);

    // Stellar plasma photosphere for Sun / Bright Stars in Orbit mode
    const stellarGroup = new THREE.Group();
    const stellarMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uStarColor: { value: new THREE.Color("#FFCC66") },
        uMap: { value: null },
        uUseTex: { value: 0.0 },
        uOrbit: { value: 1.0 },
        uSpotN: { value: 2.0 },
        uGran: { value: 0.0 },
        uSpots: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 1, 0, 0)) },
        uSpotsLive: { value: 0.0 },
      },
      vertexShader: STELLAR_VERT,
      fragmentShader: STELLAR_FRAG,
    });
    stellarGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.0, 80, 56), stellarMat));
    const starCoronaMat = limbGlowMaterial(THREE, "#FFCC66", 1.34, 1.85, 1.25);
    stellarGroup.add(new THREE.Mesh(new THREE.SphereGeometry(1.34, 40, 28), starCoronaMat));
    stellarGroup.visible = false;
    spinRoot.add(stellarGroup);

    // Particle cloud for Galaxies / Nebulae / Clusters in Orbit mode

    // Orbiting Moons Pool & Circular Track Rings (world-space so camera 360° orbits cleanly)
    const moonGroup = new THREE.Group();
    scene.add(moonGroup);
    const moonMeshes = [];
    const moonMats = [];
    const moonTracks = [];
    const segN = 96;
    for (let i = 0; i < 7; i++) {
      const mMat = createPlanetMaterial(THREE, "#DDDAD0", "#B8B6AE", 0.16, 0.0);
      const mMesh = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 16), mMat);
      mMesh.visible = false;
      moonGroup.add(mMesh);
      moonMeshes.push(mMesh);
      moonMats.push(mMat);

      const tPts = new Float32Array(segN * 3);
      for (let j = 0; j < segN; j++) {
        const a = (j / segN) * Math.PI * 2;
        tPts[j * 3] = Math.cos(a);
        tPts[j * 3 + 1] = 0;
        tPts[j * 3 + 2] = Math.sin(a);
      }
      const tGeo = new THREE.BufferGeometry();
      tGeo.setAttribute("position", new THREE.BufferAttribute(tPts, 3));
      const tLine = new THREE.LineLoop(tGeo, new THREE.LineBasicMaterial({
        color: 0xdfbc72,
        transparent: true,
        opacity: 0.22,
      }));
      tLine.visible = false;
      moonGroup.add(tLine);
      moonTracks.push(tLine);
    }

    // Observer pin (Earth, real-time): gold dot + zenith line + ring, child of spinRoot (body-fixed)
    const pinGroup = new THREE.Group();
    pinGroup.visible = false;
    {
      const pinMat = (o) => new THREE.MeshBasicMaterial({ color: 0xdfbc72, transparent: true, opacity: o, depthWrite: false });
      pinGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), new THREE.MeshBasicMaterial({ color: 0xdfbc72 })));
      const lg = new THREE.BufferGeometry();
      lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0, 0, 0.25]), 3));
      pinGroup.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xdfbc72, transparent: true, opacity: 0.8 })));
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.018, 0.024, 32), pinMat(0.9));
      ring.material.side = THREE.DoubleSide;
      pinGroup.add(ring);
      spinRoot.add(pinGroup);
    }

    let craftL = null;
    try { craftL = makeCraftLayer(THREE, scene, 181); } catch (e) { craftL = null; }

    engine.orbit = {
      craft: craftL, pinGroup, rtQuat: new THREE.Quaternion(), cEqj: new THREE.Matrix3(), lastSun: null, info: null,
      scene, cam, skyBox, skyUniforms, deepStarMat, celestialRoot, spaceStars: ssO.pts, bhPass,
      planetRoot, spinRoot, planetMat, planetMesh, planetMats: {}, useOS: !!OS,
      earthCloudMat, earthCloudMesh,
      exoMat, exoMesh, exoCloudMat, exoCloudMesh,
      atmoMat, atmoMesh, saturnRingMat, saturnRingMesh,
      auroraMat, auroraMesh, tailMat, tailMesh, promMat, promMesh,
      stellarGroup, stellarMat, starCoronaMat,
      moonGroup, moonMeshes, moonMats, moonTracks,
    };
  }

  /* =================================================================
     SOLAR SYSTEM ORRERY (system3d)
     World frame: Y = ecliptic north, X = vernal equinox. Radial scale mapping keeps directions.
     ================================================================= */
  /* SKY-101: the Milky Way behind the map is kept dim, and dimmer still while a planet fills the view */
  const SYS_SKY_EXPOSURE = 0.26;
  function initSystemScene(THREE) {
    const SS = global.SkySolarSystem;
    if (!SS) { engine.system = null; return; }
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(50, 1, 0.05, 4000);
    cam.position.set(0, 120, 300);

    const skyUniforms = {
      uMilkyWayMap: { value: null },
      uHasMap: { value: 0 },
      uSpecTex: { value: null },
      uHasSpecTex: { value: 0 },
      uAlpha: { value: 0.96 },
      uExposure: { value: SYS_SKY_EXPOSURE },
      uModeGlobe: { value: 1.0 },
      uXray: { value: 0 },
      uAtmo: { value: 0 },
      uYearOffset: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.6, 0.3, 0.7) },
      uCosmicTint: { value: new THREE.Vector3(1, 1, 1) },
      uGamma: { value: 0.9 },
      uFloor: { value: new THREE.Vector3(0.004, 0.006, 0.012) },
      uSpecOn: { value: 0 },
      uSpecEnergy: { value: 0.35 },
      uNightVision: { value: 0 },
      uRelBeta: { value: 0 },
      uRelGamma: { value: 1 },
      uRelVisibleOnly: { value: 1 },
      uRelNoseWorld: { value: new THREE.Vector3(0, 0, -1) },
      uSkyInvMat: { value: new THREE.Matrix3() },
    };
    const skyBox = new THREE.Mesh(
      new THREE.SphereGeometry(1400, 48, 32),
      new THREE.ShaderMaterial({ uniforms: skyUniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false })
    );
    const celestialRoot = new THREE.Group();
    celestialRoot.add(skyBox);
    const ssS = makeSpaceStarPoints(THREE);
    const deepStarMat = ssS.mat;
    celestialRoot.add(ssS.pts);
    // Fixed registration of the EQJ sky in the ecliptic world frame: M3(root) . PSWAP = Wmap . R(EQJ->ECL)
    celestialRoot.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -SS.OBL);
    celestialRoot.scale.set(1, 1, -1);
    scene.add(celestialRoot);

    // ecliptic grid: 7 rings + 12 spokes
    const GR = SS.GRID_AU.log.length, GSEG = 128;
    const gridPos = new Float32Array((GR * GSEG * 2 + 12 * 2) * 3);
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute("position", new THREE.BufferAttribute(gridPos, 3));
    const grid = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x6f88b8, transparent: true, opacity: 0.16, depthWrite: false }));
    grid.frustumCulled = false;
    scene.add(grid);

    // small-body zones (illustrative distributions, static): asteroid belt, Kuiper belt, heliopause, Oort cloud
    const zones = sysMakeZones(THREE, SS, scene);
    const tno = sysMakeTno(THREE, scene);
    const worlds = global.SkySmallWorldsGL ? global.SkySmallWorldsGL.create(THREE, scene, { vert: SMALL_VERT, frag: SMALL_FRAG }) : null;   // SKY-237
    // line fades (SYS_FADE_GLSL) for the orbits, the grid, the heliopause and the dwarf-planet orbits: shared uniforms
    const nfU = { camDist: { value: 1 }, planeN: { value: new THREE.Vector3(0, 1, 0) }, edgeOn: { value: 1 } };
    sysNearFadeMat(grid.material, nfU);
    if (zones && zones.helio) sysNearFadeMat(zones.helio.material, nfU);
    if (tno) tno.forEach((t) => sysNearFadeMat(t.line.material, nfU));

    // drop-lines: one segment per orbiter from its world position to its foot on the reference plane
    const dropPos = new Float32Array(SS.ORBITERS.length * 6);
    const dropGeo = new THREE.BufferGeometry();
    dropGeo.setAttribute("position", new THREE.BufferAttribute(dropPos, 3));
    const drop = new THREE.LineSegments(dropGeo, new THREE.LineBasicMaterial({ color: 0xb4c6f0, transparent: true, opacity: 0.6, depthWrite: false }));
    drop.frustumCulled = false; drop.visible = false;
    scene.add(drop);

    // galactic-motion trails (one polyline per planet); positions are filled by sysBuildMotion when the frame's motion seq changes
    // SKY-105: one ribbon per planet and one for the Sun (index ORBITERS.length)
    const MOT_N = 1536, motLines = [], motPos = [];
    const motRes = { value: new THREE.Vector2(1, 1) }, motWidth = { value: 2.5 };
    for (let i = 0; i <= SS.ORBITERS.length; i++) {
      const sun = i === SS.ORBITERS.length;
      const col = sun ? "#FFC54D" : ((SS.BODIES.find((b) => b.id === SS.ORBITERS[i]) || {}).color || "#ffffff");
      const ln = makeMotionRibbon(THREE, MOT_N, col, motRes, motWidth);
      scene.add(ln);
      motLines.push(ln); motPos.push(new Float32Array(MOT_N * 3));
    }

    // orbit lines
    const N = SS.ORBIT_N;
    const orbits = [];
    const orbitById = {};
    SS.ORBITERS.forEach((id) => {
      const def = SS.byId[id];
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N * 3);
      const ph = new Float32Array(N);
      for (let i = 0; i < N; i++) ph[i] = i / N;
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
      const base = id === "Earth" ? 0.24 : 0.18;   // SKY-106: faint ellipses, bright near the planet (trail)
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(def.color) }, uAlpha: { value: base }, uHead: { value: 0 }, uDir: { value: 1 }, uTrail: { value: 1 }, uDim: { value: 1 }, uCamDist: nfU.camDist, uPlaneN: nfU.planeN, uEdgeOn: nfU.edgeOn },
        vertexShader: SYS_ORBIT_VERT, fragmentShader: SYS_ORBIT_FRAG, transparent: true, depthWrite: false,
      });
      const line = new THREE.LineLoop(geo, mat);
      line.visible = false; line.frustumCulled = false;
      scene.add(line);
      const o = { id, line, geo, pos, raw: new Float32Array(N * 3), mat, base, ready: false, scale: "" };
      orbits.push(o); orbitById[id] = o;
    });

    // bodies
    // SKY-096: 96x64 segments so a planet filling the screen in a deep zoom keeps a round limb
    const SB = global.SkyBodies || null;
    const sphereGeo = new THREE.SphereGeometry(1, SB ? 96 : 32, SB ? 64 : 20);
    const bodies = [];
    const mats = {};
    const byBody = {};
    const dc = document.createElement("canvas");
    dc.width = dc.height = 64;
    const dx2 = dc.getContext("2d"), dg = dx2.createRadialGradient(32, 32, 0, 32, 32, 32);
    dg.addColorStop(0, "rgba(255,255,255,1)"); dg.addColorStop(0.22, "rgba(255,255,255,0.9)"); dg.addColorStop(0.5, "rgba(255,255,255,0.22)"); dg.addColorStop(1, "rgba(255,255,255,0)");
    dx2.fillStyle = dg; dx2.fillRect(0, 0, 64, 64);
    const dotTex = new THREE.CanvasTexture(dc);
    SS.BODIES.forEach((def) => {
      const group = new THREE.Group();
      const orient = new THREE.Group();
      const spin = new THREE.Group();
      const mat = SB ? SB.bodyMaterial(THREE, def.id, def.color) : new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: null }, uHasMap: { value: 0 }, uBaseColor: { value: new THREE.Color(def.color) },
          // SKY-040: night side at 16 % (was 6 %): the bodies are drawn many times their true size, and at 6 % a planet seen
          // from its dark side read as a black hole in the picture
          uAmbient: { value: 0.16 }, uEmissive: { value: def.id === "Sun" ? 1.0 : 0.0 }, uTint: { value: new THREE.Color(1, 1, 1) },
        },
        vertexShader: SYS_PLANET_VERT, fragmentShader: SYS_PLANET_FRAG,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      spin.add(mesh); orient.add(spin); group.add(orient);
      let atmo = null;   // SKY-097: thin glowing shell outside the limb
      const am = SB ? SB.atmoMaterial(THREE, def.id) : null;
      if (am) { atmo = new THREE.Mesh(sphereGeo, am); atmo.scale.setScalar(SB.ATMO_SCALE[def.id] || 1.03); group.add(atmo); }
      group.visible = false;
      scene.add(group);
      const tex = def.tex && engine.textures ? engine.textures[def.tex] : null;
      if (tex) { mat.uniforms.uMap.value = tex; mat.uniforms.uHasMap.value = 1; }
      mats[def.id] = mat;
      const flat = (SB && SB.LOOK[def.id] && SB.LOOK[def.id].flat) || 0;   // SKY-101: the giants are visibly oblate
      if (flat) { mesh.scale.y = 1 - flat; if (atmo) atmo.scale.y *= 1 - flat; }
      let dot = null;   // SKY-106: a body under 12 px across is a point of light, not a marble
      if (def.id !== "Sun") {
        dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: new THREE.Color(def.color), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        dot.scale.setScalar(4.5); dot.visible = false; group.add(dot);
      }
      const b = { dot, id: def.id, def, group, orient, spin, mesh, mat, atmo, world: new THREE.Vector3(), pxR: def.pxR, axis: def.id === "Sun" ? null : sysMakeAxis(THREE, group) };
      bodies.push(b); byBody[def.id] = b;
    });
    // Saturn ring (child of orient: equatorial plane, not spinning)
    const ringGeo = new THREE.RingGeometry(global.SkyRings.INNER, global.SkyRings.OUTER, 256, 1);
    const saturnRingMat = global.SkyRings.material(THREE);
    const saturnRing = new THREE.Mesh(ringGeo, saturnRingMat);
    saturnRing.rotation.x = -Math.PI / 2;
    byBody.Saturn.orient.add(saturnRing);
    if (engine.textures && engine.textures.saturn_ring) {
      saturnRingMat.uniforms.uMap.value = engine.textures.saturn_ring; saturnRingMat.uniforms.uHasMap.value = 1;
    }

    // SKY-108: faint rings of the other giants (equatorial plane, not spinning)
    const ML = global.SkyMoonLooks || null, faintRings = {};
    if (ML) ["Jupiter", "Uranus", "Neptune"].forEach((id) => { const r = ML.faintRing(THREE, id); if (r) { r.visible = false; byBody[id].orient.add(r); faintRings[id] = r; } });

    // Sun glow sprite
    const gc = document.createElement("canvas");
    gc.width = gc.height = 128;
    const gx = gc.getContext("2d");
    const grad = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,226,160,1)");
    grad.addColorStop(0.35, "rgba(255,170,60,0.35)");
    grad.addColorStop(1, "rgba(255,150,40,0)");
    gx.fillStyle = grad; gx.fillRect(0, 0, 128, 128);
    const glowTex = new THREE.CanvasTexture(gc);
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    sunGlow.frustumCulled = false;
    scene.add(sunGlow);

    // Moon ring (unit circle in XZ)
    const mrPos = new Float32Array(64 * 3);
    for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; mrPos[i * 3] = Math.cos(a); mrPos[i * 3 + 2] = Math.sin(a); }
    const mrGeo = new THREE.BufferGeometry();
    mrGeo.setAttribute("position", new THREE.BufferAttribute(mrPos, 3));
    const moonRing = new THREE.LineLoop(mrGeo, new THREE.LineBasicMaterial({ color: 0xbdc7da, transparent: true, opacity: 0.25, depthWrite: false }));
    moonRing.frustumCulled = false; moonRing.visible = false;
    scene.add(moonRing);

    const screen = SS.BODIES.map((b) => ({ id: b.id, x: 0, y: 0, r: 0, vis: false }));
    const screenById = {};
    screen.forEach((e) => { screenById[e.id] = e; });
    const aux = { gamma: { x: 0, y: 0, vis: false }, rings: [] };
    for (let k = 0; k < GR; k++) aux.rings.push({ au: SS.GRID_AU.log[k], x: 0, y: 0, vis: false, rpx: 0 });
    aux.zones = SYS_ZONES.map((z) => ({ id: z.id, x: 0, y: 0, vis: false }));
    aux.tno = tno ? tno.map((t) => ({ id: t.id, x: 0, y: 0, vis: false, rAU: 0 })) : [];
    aux.small = zones && zones.gpu ? { inner: zones.gpu.inner.count, outer: zones.gpu.outer.count, on: false, source: "synthetic", named: [] } : null;   // SKY-098 / SKY-110
    let coarse = false;
    try { coarse = !!(global.matchMedia && global.matchMedia("(pointer:coarse)").matches); } catch (_) {}

    engine.system = {
      scene, cam, skyBox, skyUniforms, deepStarMat, celestialRoot, grid, gridPos, gridGeo, gridScale: "", drop, dropPos, dropGeo, pn: [0, 1, 0], dropN: 0, motLines, motPos, motRes, motWidth, motN: MOT_N, motCount: 0, motSeq: -1, motOn: false,
      craft: (function () { try { return makeCraftLayer(THREE, scene, 0); } catch (e) { return null; } })(),
      nfU, orbits, orbitById, bodies, byBody, mats, faintRings, moonMeshes: {}, moonGeo: null, saturnRingMat, sunGlow, moonRing, screen, screenById, aux, coarse, zones, zoneScale: "", worlds, tno, tnoScale: "",
      focus: new THREE.Vector3(), focusId: "", focusSnapAt: 0, basisSeq: -1, lastTs: 0,
      moonWorld: new THREE.Vector3(), scaleKey: "", lastScale: "",
      f3: new Float64Array(3),
      T: { v: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), n: new THREE.Vector3(), m4: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0) },
    };
  }

  /* SKY-096/097: per-frame inputs of the SkyBodies shaders. A body drawn large (a deep zoom) gets the bundled 2K maps,
     the normal map and, for the Earth, city lights and clouds; the small symbols keep the 1K maps. */
  const SYS_HD_PX = 48;
  function sysBodyLooks(S, f, cam, wpp, ts) {
    const tx = engine.textures || {}, time = (ts || 0) / 1000, T = S.T;
    for (let i = 0; i < S.bodies.length; i++) {
      const b = S.bodies[i], u = b.mat.uniforms;
      if (!u.uCenter || !b.group.visible) continue;
      const d = Math.max(1e-9, b.world.distanceTo(cam.position)), px = b.group.scale.x / (wpp * d);
      u.uTime.value = time;
      u.uDetail.value = Math.max(0, Math.min(1, (px - 40) / 260));
      const lc = b.id.toLowerCase();
      if (px > SYS_HD_PX && engine.ensureOrbitTextures && b.id !== "Sun") engine.ensureOrbitTextures(b.id);
      const map = tx[lc + "_map_hd"] || (b.def.tex ? tx[b.def.tex] : null) || null;
      if (u.uMap.value !== map) { u.uMap.value = map; u.uHasMap.value = map ? 1 : 0; }
      const look = u.uKey && global.SkyBodies && global.SkyBodies.LOOK[b.id];
      if (look && look.key) u.uKey.value = look.key * (tx[lc + "_map_hd"] ? 1 : look.low || 1);   // SKY-101
      const nrm = tx[lc + "_nrm_hd"] || null;
      if (u.uNrm.value !== nrm) { u.uNrm.value = nrm; u.uHasNrm.value = nrm ? 1 : 0; }
      if (b.id === "Earth") {
        const nt = tx.earth_night_hd || null, br = tx.earth_brc_hd || null;
        if (u.uNight.value !== nt) { u.uNight.value = nt; u.uHasNight.value = nt ? 1 : 0; }
        if (u.uBrc.value !== br) { u.uBrc.value = br; u.uHasBrc.value = br ? 1 : 0; }
      }
      if (b.id === "Saturn") {
        T.n.set(0, 1, 0).applyQuaternion(b.orient.quaternion);
        const rt = tx.saturn_ring || null;
        u.uCenter.value.copy(b.world); u.uRadius.value = b.group.scale.x; u.uRingN.value.copy(T.n);
        if (u.uRingMap.value !== rt) { u.uRingMap.value = rt; u.uHasRing.value = rt ? 1 : 0; }
        const rm = S.saturnRingMat && S.saturnRingMat.uniforms;
        if (rm) {
          rm.uCenter.value.copy(b.world); rm.uRadius.value = b.group.scale.x; rm.uRingN.value.copy(T.n);
          if (rt && rm.uMap.value !== rt) { rm.uMap.value = rt; rm.uHasMap.value = 1; }
        }
      }
      if (b.atmo) b.atmo.visible = px > 3;
      const fr = S.faintRings && S.faintRings[b.id];
      if (fr) { fr.visible = px > 24; if (fr.visible) { fr.material.uniforms.uCenter.value.copy(b.world); fr.material.uniforms.uRadius.value = b.group.scale.x; } }
      if (b.id === "Jupiter") { u.uCenter.value.copy(b.world); u.uRadius.value = b.group.scale.x; }
    }
  }

  /* SKY-040: spin axis (north half bright), precession axis (dashed gold) and the cone the north pole sweeps.
     Child of the body group (uniform scale = the body's radius on screen); positions are unit directions in world axes,
     rewritten by sysSetAxis when the axis data changes. AX_N points on the cone circle. */
  const AX_N = 64;
  /* SKY-040: the near-camera fade of SYS_ORBIT_FRAG (SkySolarSystem.nearFade) patched into a built-in line material;
     U is a shared { value: focus distance } uniform updated once per frame */
  function sysNearFadeMat(mat, U) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uCamDist = U.camDist; sh.uniforms.uPlaneN = U.planeN; sh.uniforms.uEdgeOn = U.edgeOn;
      sh.vertexShader = "varying float vNfDepth;\nvarying vec3 vNfW;\n" + sh.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\n  vNfDepth = -mvPosition.z;\n  vNfW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = SYS_FADE_GLSL + "varying float vNfDepth;\nvarying vec3 vNfW;\n" + sh.fragmentShader.replace("#include <output_fragment>",
        "#include <output_fragment>\n  gl_FragColor.a *= sysLineFade(vNfDepth, vNfW);");
    };
    mat.needsUpdate = true;
    return mat;
  }
  function sysMakeAxis(THREE, group) {
    const root = new THREE.Group();
    root.visible = false;
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3));
    sGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array([1, 1, 1, 1, 1, 1, 0.45, 0.5, 0.6, 0.45, 0.5, 0.6]), 3));
    const spinL = new THREE.LineSegments(sGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }));
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    const precL = new THREE.Line(pGeo, new THREE.LineDashedMaterial({ color: 0xdfbc72, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0.9 }));
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(AX_N * 3), 3));
    const cone = new THREE.LineLoop(cGeo, new THREE.LineDashedMaterial({ color: 0xdfbc72, dashSize: 0.1, gapSize: 0.08, transparent: true, opacity: 0.6, depthWrite: false }));
    [spinL, precL, cone].forEach((o) => { o.frustumCulled = false; root.add(o); });
    group.add(root);
    return { root, spinL, precL, cone, key: "" };
  }
  /* spin, prec: unit world vectors; spin length 1, precession axis 1.3 through the centre; the cone at the north tip */
  function sysSetAxis(ax, spin, prec) {
    const sp = ax.spinL.geometry.attributes.position.array;
    sp[0] = 0; sp[1] = 0; sp[2] = 0; sp[3] = spin[0]; sp[4] = spin[1]; sp[5] = spin[2];
    sp[6] = 0; sp[7] = 0; sp[8] = 0; sp[9] = -spin[0]; sp[10] = -spin[1]; sp[11] = -spin[2];
    ax.spinL.geometry.attributes.position.needsUpdate = true;
    const pp = ax.precL.geometry.attributes.position.array, P = 1.3;
    pp[0] = -P * prec[0]; pp[1] = -P * prec[1]; pp[2] = -P * prec[2]; pp[3] = P * prec[0]; pp[4] = P * prec[1]; pp[5] = P * prec[2];
    ax.precL.geometry.attributes.position.needsUpdate = true;
    ax.precL.computeLineDistances();
    // cone: circle of the north tip around the precession axis, at the obliquity
    const c = Math.max(-1, Math.min(1, spin[0] * prec[0] + spin[1] * prec[1] + spin[2] * prec[2]));
    let ux = spin[0] - c * prec[0], uy = spin[1] - c * prec[1], uz = spin[2] - c * prec[2];
    const ul = Math.hypot(ux, uy, uz), sn = Math.sqrt(Math.max(0, 1 - c * c));
    if (ul < 1e-9) { ux = 0; uy = 0; uz = 0; } else { ux /= ul; uy /= ul; uz /= ul; }
    const vx = prec[1] * uz - prec[2] * uy, vy = prec[2] * ux - prec[0] * uz, vz = prec[0] * uy - prec[1] * ux;
    const cp = ax.cone.geometry.attributes.position.array;
    for (let i = 0; i < AX_N; i++) {
      const a = (i / AX_N) * Math.PI * 2, ca = Math.cos(a) * sn, sa = Math.sin(a) * sn;
      cp[i * 3] = c * prec[0] + ca * ux + sa * vx; cp[i * 3 + 1] = c * prec[1] + ca * uy + sa * vy; cp[i * 3 + 2] = c * prec[2] + ca * uz + sa * vz;
    }
    ax.cone.geometry.attributes.position.needsUpdate = true;
    ax.cone.computeLineDistances();
    ax.cone.visible = sn > 0.01;
  }

  /* SKY-105: a trail drawn as a strip of constant width on screen (a GL line is 1 px), brightest at the planet and fading
     with age, additive. Two vertices per sample; each knows its neighbours so the shader can offset it sideways. */
  const MOT_VERT = `
    attribute vec3 aPrev, aNext;
    attribute float aSide, aAge;
    uniform vec2 uRes;
    uniform float uWidth;
    varying float vT;
    void main() {
      mat4 m = projectionMatrix * modelViewMatrix;
      vec4 c = m * vec4(position, 1.0), p = m * vec4(aPrev, 1.0), n = m * vec4(aNext, 1.0);
      vec2 d = (n.xy / max(n.w, 1e-4) - p.xy / max(p.w, 1e-4)) * uRes;
      float l = length(d);
      vec2 nrm = l > 1e-4 ? vec2(-d.y, d.x) / l : vec2(0.0);
      c.xy += nrm * aSide * uWidth / uRes * c.w;
      vT = aAge;
      gl_Position = c;
    }
  `;
  const MOT_FRAG = `
    uniform vec3 uColor;
    varying float vT;
    void main() { gl_FragColor = vec4(uColor * (0.12 + 0.88 * vT * vT), 1.0); }
  `;
  function makeMotionRibbon(THREE, n, color, uRes, uWidth) {
    const g = new THREE.BufferGeometry();
    ["position", "aPrev", "aNext"].forEach((k) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 6), 3)));
    const side = new Float32Array(n * 2), age = new Float32Array(n * 2), idx = new Uint16Array((n - 1) * 6);
    for (let j = 0; j < n; j++) { side[2 * j] = 1; side[2 * j + 1] = -1; }
    for (let j = 0; j < n - 1; j++) idx.set([2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 1, 2 * j + 3, 2 * j + 2], j * 6);
    g.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    g.setAttribute("aAge", new THREE.BufferAttribute(age, 1));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color(color) }, uRes, uWidth }, vertexShader: MOT_VERT, fragmentShader: MOT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.visible = false;
    return mesh;
  }
  function motionRibbonSet(mesh, pts, n) {
    const g = mesh.geometry, at = g.attributes;
    const pos = at.position.array, prev = at.aPrev.array, next = at.aNext.array, age = at.aAge.array;
    for (let j = 0; j < n; j++) {
      const p = Math.max(0, j - 1) * 3, q = Math.min(n - 1, j + 1) * 3;
      for (let e = 0; e < 2; e++) {
        const o = (2 * j + e) * 3;
        for (let c = 0; c < 3; c++) { pos[o + c] = pts[j * 3 + c]; prev[o + c] = pts[p + c]; next[o + c] = pts[q + c]; }
        age[2 * j + e] = j / (n - 1);
      }
    }
    at.position.needsUpdate = at.aPrev.needsUpdate = at.aNext.needsUpdate = at.aAge.needsUpdate = true;
    g.setDrawRange(0, (n - 1) * 6);
  }

  /* galactic-motion trails: where each planet was over the last `span` years in a frame that does not move with the Sun.
     Planet position then = orbit sample at its phase (no ephemeris calls), minus the Sun's displacement v * age. */
  function sysBuildMotion(SS, S, f, M) {
    const N = Math.min(S.motN, M.n || S.motN), f3 = S.f3, spanMs = M.spanYr * 365.25 * 864e5, vE = M.vE, scale = f.scale;
    for (let i = 0; i < SS.ORBITERS.length; i++) {
      const id = SS.ORBITERS[i], o = S.orbitById[id], meta = M.meta && M.meta[id], a = S.motPos[i], ln = S.motLines[i];
      if (!o || !o.ready || !meta || !f.pos[id]) { ln.userData.ok = false; continue; }
      const raw = o.raw, RN = SS.ORBIT_N, pn = f.pos[id];
      // trail end aligned with the planet's drawn position
      let ph = SS.orbitPhase(meta, M.simMs) * RN, i0 = Math.floor(ph) % RN, fr = ph - Math.floor(ph), i1 = (i0 + 1) % RN;
      const ex = pn[0] - (raw[i0 * 3] + (raw[i1 * 3] - raw[i0 * 3]) * fr), ey = pn[1] - (raw[i0 * 3 + 1] + (raw[i1 * 3 + 1] - raw[i0 * 3 + 1]) * fr), ez = pn[2] - (raw[i0 * 3 + 2] + (raw[i1 * 3 + 2] - raw[i0 * 3 + 2]) * fr);
      for (let j = 0; j < N; j++) {
        const age = spanMs * (1 - j / (N - 1));               // ms before now
        ph = SS.orbitPhase(meta, M.simMs - age) * RN; i0 = Math.floor(ph) % RN; fr = ph - Math.floor(ph); i1 = (i0 + 1) % RN;
        const ay = age / (365.25 * 864e5);
        const x = raw[i0 * 3] + (raw[i1 * 3] - raw[i0 * 3]) * fr + ex - vE[0] * ay;
        const y = raw[i0 * 3 + 1] + (raw[i1 * 3 + 1] - raw[i0 * 3 + 1]) * fr + ey - vE[1] * ay;
        const z = raw[i0 * 3 + 2] + (raw[i1 * 3 + 2] - raw[i0 * 3 + 2]) * fr + ez - vE[2] * ay;
        SS.mapEclToWorld(scale, x, y, z, f3, 0);
        a[j * 3] = f3[0]; a[j * 3 + 1] = f3[1]; a[j * 3 + 2] = f3[2];
      }
      motionRibbonSet(ln, a, N);
      ln.userData.ok = true;
    }
    {   // the Sun's track: it is at the origin now and was v * age behind
      const k = SS.ORBITERS.length, a = S.motPos[k], ln = S.motLines[k];
      for (let j = 0; j < N; j++) {
        const ay = spanMs * (1 - j / (N - 1)) / (365.25 * 864e5);
        SS.mapEclToWorld(scale, -vE[0] * ay, -vE[1] * ay, -vE[2] * ay, f3, 0);
        a[j * 3] = f3[0]; a[j * 3 + 1] = f3[1]; a[j * 3 + 2] = f3[2];
      }
      motionRibbonSet(ln, a, N);
      ln.userData.ok = true;
    }
    S.motCount = N;
  }
  /* SKY-062: the dusty disc the planets form in (0.05–45 AU, thin, warm) and the planetary nebula (a glowing shell) */
  function sysDeepLayers(THREE, SS, S, f, scale, dt, on) {
    const d = on && f.deep ? f.deep : null;
    if (!d && !S.deepL) return;
    if (!S.deepL) {
      const N = 2600, ecl = new Float32Array(N * 3), pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      let a = 20261217;
      const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      for (let i = 0; i < N; i++) {
        const r = 0.05 * Math.pow(900, rnd()), L = rnd() * Math.PI * 2, h = (rnd() - 0.5) * 0.08 * r;
        ecl[i * 3] = r * Math.cos(L); ecl[i * 3 + 1] = r * Math.sin(L); ecl[i * 3 + 2] = h;
        const w = Math.min(1, 0.6 / Math.sqrt(r));   // hotter inside, icy outside
        col[i * 3] = 0.75 + 0.25 * w; col[i * 3 + 1] = 0.55 + 0.25 * w; col[i * 3 + 2] = 0.42 + 0.2 * (1 - w);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const disk = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      disk.frustumCulled = false; disk.visible = false;
      S.scene.add(disk);
      const neb = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: 0x5fe0c8, transparent: true, opacity: 0, side: THREE.FrontSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      neb.frustumCulled = false; neb.visible = false;
      S.scene.add(neb);
      S.deepL = { disk, ecl, pos, geo, neb, scale: "", rot: 0 };
    }
    const L = S.deepL;
    L.disk.visible = !!d && d.disk > 0.01;
    L.neb.visible = !!d && d.neb > 0.01;
    if (L.disk.visible) {
      if (L.scale !== scale) {
        for (let i = 0; i < L.ecl.length / 3; i++) { SS.mapEclToWorld(scale, L.ecl[i * 3], L.ecl[i * 3 + 1], L.ecl[i * 3 + 2], S.f3, 0); L.pos[i * 3] = S.f3[0]; L.pos[i * 3 + 1] = S.f3[1]; L.pos[i * 3 + 2] = S.f3[2]; }
        L.geo.attributes.position.needsUpdate = true; L.scale = scale;
      }
      L.rot += dt * 0.08; L.disk.rotation.y = L.rot;
      L.disk.material.opacity = 0.85 * d.disk;
    }
    if (L.neb.visible) { L.neb.scale.setScalar(SS.mapRadius(scale, d.nebAU || 100)); L.neb.material.opacity = 0.14 * d.neb; }
  }
  function sysRemapOrbit(SS, o, scale) {
    const raw = o.raw, pos = o.pos, f3 = engine.system.f3;
    for (let i = 0; i < SS.ORBIT_N; i++) {
      SS.mapEclToWorld(scale, raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2], f3, 0);
      pos[i * 3] = f3[0]; pos[i * 3 + 1] = f3[1]; pos[i * 3 + 2] = f3[2];
    }
    o.geo.attributes.position.needsUpdate = true;
    o.scale = scale;
  }

  /* Small-body zones of the Solar System. Ranges (AU): main asteroid belt 2.1–3.3; Kuiper belt 30–50;
     heliopause ~120 (Voyager 1 crossed it at 121.6 AU in 2012, Voyager 2 at 119 AU in 2018); Oort cloud
     ~2,000–100,000 AU (never observed directly: an estimate). The dots show where the bodies are, not real objects. */
  const SYS_ZONES = [
    { id: "belt", vi: "Vành đai tiểu hành tinh (2,1–3,3 AU)", en: "Asteroid belt (2.1–3.3 AU)", au: 2.75, ang: 205, color: [0.78, 0.70, 0.58] },
    { id: "kuiper", vi: "Vành đai Kuiper (30–50 AU)", en: "Kuiper belt (30–50 AU)", au: 44, ang: 150, color: [0.55, 0.72, 0.95] },
    { id: "helio", vi: "Ranh giới nhật quyển (~120 AU)", en: "Heliopause (~120 AU)", au: 120, ang: 110, color: [0.45, 0.62, 0.95] },
    { id: "oort", vi: "Đám mây Oort (ước lượng, ~2.000–100.000 AU)", en: "Oort cloud (estimate, ~2,000–100,000 AU)", au: 6000, ang: 60, color: [0.6, 0.66, 0.8] },
  ];
  function sysMakeZones(THREE, SS, scene) {
    const rnd = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(20261215);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
    const make = (n, rFn, sigInc, color, size) => {
      const ecl = new Float32Array(n * 3), pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const r = rFn(), L = rnd() * 2 * Math.PI, inc = sigInc * gauss();
        ecl[i * 3] = r * Math.cos(L) * Math.cos(inc); ecl[i * 3 + 1] = r * Math.sin(L) * Math.cos(inc); ecl[i * 3 + 2] = r * Math.sin(inc);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color: new THREE.Color(color[0], color[1], color[2]), size, sizeAttenuation: false, transparent: true, opacity: 0.32, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false; pts.visible = false;
      scene.add(pts);
      return { pts, ecl, pos, geo, n };
    };
    // main belt: semi-major axes 2.1–3.3 AU, thinned in the 3:1 (2.50 AU) and 5:2 (2.82 AU) Kirkwood gaps
    const beltR = () => { for (;;) { const a = 2.1 + 1.2 * rnd(); if (Math.abs(a - 2.50) < 0.03 || Math.abs(a - 2.82) < 0.025) continue; return a * (1 + 0.08 * gauss()); } };
    // SKY-098: moving Keplerian populations (app/astronomy/small-bodies.js) on the GPU; the old static dots are the fallback
    const gpu = sysMakeSmallBodies(THREE, scene);
    const belt = gpu ? gpu.inner : make(1100, beltR, 8 * DEG, SYS_ZONES[0].color, 1.2);
    const kuiper = gpu ? gpu.outer : make(1000, () => 30 + 20 * Math.pow(rnd(), 0.8), 10 * DEG, SYS_ZONES[1].color, 1.2);
    // Oort cloud: a spherical shell (isotropic), log-uniform in radius
    const oort = make(1400, () => 2000 * Math.pow(50, rnd()), Math.PI, SYS_ZONES[3].color, 1.4);
    for (let i = 0; i < oort.n; i++) {   // re-draw isotropically (the inclination trick above is only for discs)
      const r = Math.hypot(oort.ecl[i * 3], oort.ecl[i * 3 + 1], oort.ecl[i * 3 + 2]), z = 2 * rnd() - 1, ph = 2 * Math.PI * rnd(), q = Math.sqrt(1 - z * z);
      oort.ecl[i * 3] = r * q * Math.cos(ph); oort.ecl[i * 3 + 1] = r * q * Math.sin(ph); oort.ecl[i * 3 + 2] = r * z;
    }
    oort.pts.material.opacity = 0.22;
    // heliopause: a circle in the ecliptic (the real boundary is a blunt, comet-like shape)
    const hpPos = new Float32Array(128 * 6), hpGeo = new THREE.BufferGeometry();
    hpGeo.setAttribute("position", new THREE.BufferAttribute(hpPos, 3));
    const helio = new THREE.LineSegments(hpGeo, new THREE.LineBasicMaterial({ color: 0x7396f0, transparent: true, opacity: 0.35, depthWrite: false }));
    helio.frustumCulled = false; helio.visible = false;
    scene.add(helio);
    return { belt, kuiper, oort, helio, hpPos, hpGeo, gpu };
  }
  /* SKY-098: small bodies as GPU points. Each vertex carries its orbit (a, e, i, Ω, ω, M0, n); the vertex shader solves
     Kepler's equation for the simulation time and applies the map's distance scale, so the belt turns at the real
     rates (inner belt ~3.5 years, Trojans with Jupiter, Kuiper belt ~250-300 years). Close to the camera a point
     becomes a small lit rock. */
  const SMALL_VERT = `
    attribute vec4 aEl0;   // a (au), e, i, node
    attribute vec4 aEl1;   // peri, M0, n (rad/yr), size
    attribute float aPop;
    uniform float uT, uMode, uK, uR0, uDk, uPxH, uDpr, uWorld, uBase;
    varying vec3 vCol;
    varying vec3 vL;
    varying float vSize, vSeed, vB;
    void main() {
      float a = aEl0.x, e = aEl0.y, inc = aEl0.z, Om = aEl0.w, w = aEl1.x;
      float M = mod(aEl1.y + aEl1.z * uT, 6.2831853);
      float E = M + e * sin(M);
      for (int k = 0; k < 8; k++) E -= (E - e * sin(E) - M) / (1.0 - e * cos(E));
      float xp = a * (cos(E) - e), yp = a * sqrt(1.0 - e * e) * sin(E);
      float cO = cos(Om), sO = sin(Om), cw = cos(w), sw = sin(w), ci = cos(inc), si = sin(inc);
      vec3 ecl = vec3((cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp,
                      (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp,
                      (sw * si) * xp + (cw * si) * yp) * uDk;
      float r = length(ecl);
      float R = uMode < 0.5 ? uK * log(1.0 + r / uR0) / 2.302585 : uK * r;
      vec3 wp = vec3(ecl.x, ecl.z, -ecl.y) * (R / max(r, 1e-6));
      vec4 mv = modelViewMatrix * vec4(wp, 1.0);
      float d = max(-mv.z, 1e-4);
      float px = max(uBase * (0.7 + 0.3 * aEl1.w), uWorld * aEl1.w * uPxH / d);
      vSize = min(px, 44.0);
      gl_PointSize = vSize * uDpr;
      vL = normalize((viewMatrix * vec4(-wp, 0.0)).xyz);
      vSeed = fract(a * 91.7 + aEl1.y * 13.1);
      vB = clamp(1.7 / sqrt(max(r, 0.5)), 0.6, 1.15);
      // colours: S-types (inner belt) warm grey, C-types (outer belt) dark grey, Trojans and Hildas reddish D-types,
      // cold classical Kuiper belt red, hot classical and scattered disc more neutral
      vec3 c = mix(vec3(0.78, 0.68, 0.56), vec3(0.55, 0.53, 0.52), smoothstep(2.4, 3.1, a));
      if (aPop > 4.5) c = vec3(0.98, 0.66, 0.36);   // SKY-237: near-Earth asteroids
      else if (aPop > 0.5 && aPop < 2.5) c = vec3(0.72, 0.52, 0.42);
      else if (aPop > 2.5 && aPop < 3.5) c = vec3(0.86, 0.56, 0.42);
      else if (aPop > 3.5) c = vec3(0.68, 0.64, 0.66);
      vCol = c * (0.85 + 0.3 * vSeed);
      gl_Position = projectionMatrix * mv;
    }
  `;
  const SMALL_FRAG = `
    uniform float uAlpha;
    varying vec3 vCol;
    varying vec3 vL;
    varying float vSize, vSeed, vB;
    void main() {
      vec2 c = gl_PointCoord * 2.0 - 1.0;
      c.y = -c.y;
      float r2 = dot(c, c);
      if (vSize < 3.5) {
        float a = (1.0 - smoothstep(0.25, 1.0, r2)) * uAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCol * vB, a);
        return;
      }
      // an irregular rock: lumpy outline, bumpy normal, lit from the Sun
      float ang = atan(c.y, c.x);
      float lump = 0.78 + 0.1 * sin(ang * 3.0 + vSeed * 31.0) + 0.07 * sin(ang * 5.0 + vSeed * 17.0) + 0.05 * sin(ang * 9.0 + vSeed * 7.0);
      float rr = sqrt(r2) / lump;
      if (rr > 1.0) discard;
      vec3 n = normalize(vec3(c / lump, sqrt(max(0.0, 1.0 - rr * rr))));
      n = normalize(n + 0.25 * vec3(sin(c.x * 9.0 + vSeed * 40.0), sin(c.y * 11.0 + vSeed * 23.0), 0.0));
      float lit = max(dot(n, vL), 0.0);
      vec3 col = vCol * (0.04 + 1.1 * lit) * vB;
      gl_FragColor = vec4(pow(col, vec3(1.0 / 1.1)), 1.0);
    }
  `;
  function sysMakeSmallBodies(THREE, scene) {
    const G = global.SkySmallBodies;
    if (!G) return null;
    let coarse = false;
    try { coarse = !!(global.matchMedia && global.matchMedia("(pointer:coarse)").matches); } catch (_) {}
    const k = coarse ? 0.6 : 1;   // phones: fewer points
    const synth = () => G.generate({ belt: Math.round(12000 * k), hilda: Math.round(600 * k), trojan: Math.round(1500 * k), cold: Math.round(1800 * k), hot: Math.round(900 * k), plutino: Math.round(700 * k), scattered: Math.round(500 * k) });
    const U = { uT: { value: 0 }, uMode: { value: 0 }, uK: { value: 40 }, uR0: { value: 0.25 }, uDk: { value: 1 }, uPxH: { value: 800 }, uDpr: { value: 1 }, uWorld: { value: 0.0025 }, uBase: { value: 1.3 }, uAlpha: { value: 0.55 } };
    const P = G.POP;
    const isInner = (p) => p === P.BELT || p === P.HILDA || p === P.TROJAN;
    const geometry = (g, sel) => {
      const idx = []; for (let i = 0; i < g.n; i++) if (sel(g.pop[i])) idx.push(i);
      const n = idx.length, e0 = new Float32Array(n * 4), e1 = new Float32Array(n * 4), pp = new Float32Array(n), pos = new Float32Array(n * 3);
      idx.forEach((j, m) => {
        e0[m * 4] = g.el[j * 6]; e0[m * 4 + 1] = g.el[j * 6 + 1]; e0[m * 4 + 2] = g.el[j * 6 + 2]; e0[m * 4 + 3] = g.el[j * 6 + 3];
        e1[m * 4] = g.el[j * 6 + 4]; e1[m * 4 + 1] = g.el[j * 6 + 5]; e1[m * 4 + 2] = g.nn[j]; e1[m * 4 + 3] = g.size[j];
        pp[m] = g.pop[j];
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aEl0", new THREE.BufferAttribute(e0, 4));
      geo.setAttribute("aEl1", new THREE.BufferAttribute(e1, 4));
      geo.setAttribute("aPop", new THREE.BufferAttribute(pp, 1));
      return { geo, count: n };
    };
    const build = (g, inner) => {
      const { geo, count } = geometry(g, (p) => isInner(p) === inner);
      const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, { uAlpha: { value: inner ? 0.55 : 0.8 }, uBase: { value: inner ? 1.3 : 1.6 } }), vertexShader: SMALL_VERT, fragmentShader: SMALL_FRAG, transparent: true, depthWrite: false });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false; pts.visible = false;
      scene.add(pts);
      return { pts, ecl: new Float32Array(0), pos: new Float32Array(0), geo, n: 0, count, mat };
    };
    const g0 = synth();
    const Z = { inner: build(g0, true), outer: build(g0, false), U, G, source: "synthetic", cat: null };
    /* SKY-110: swap in the real catalogue (same orbit format) once it has loaded */
    Z.useCatalogue = (data) => {
      const g = G.fromCatalogue(data, k);
      [[Z.inner, true], [Z.outer, false]].forEach(([L, inner]) => {
        const { geo, count } = geometry(g, (p) => isInner(p) === inner);
        L.pts.geometry.dispose(); L.pts.geometry = geo; L.geo = geo; L.count = count;
      });
      Z.cat = g; Z.source = "jpl";
    };
    return Z;
  }
  /* per frame: simulation time, the map's distance scale, pixel scale */
  function sysSmallBodiesFrame(SS, S, f, scale, ch) {
    const Z = S.zones && S.zones.gpu;
    if (!Z) return;
    if (!Z.cat && global.SkySmallBodyData) { try { Z.useCatalogue(global.SkySmallBodyData); } catch (e) { global.SkySmallBodyData = null; } }
    const sc = SS.SCALES[scale] || SS.SCALES.log, log = scale === "log" || !SS.SCALES[scale];
    const t = Z.G.yearsSinceJ2000(Number.isFinite(f.simMs) ? f.simMs : Date.now()), dk = f.deep && f.deep.orbit ? f.deep.orbit : 1;
    const pxh = ch / (2 * Math.tan(25 * DEG)), dpr = engine.renderer ? engine.renderer.getPixelRatio() : 1;
    [Z.inner.mat, Z.outer.mat].forEach((m) => {
      const u = m.uniforms;
      u.uT.value = t; u.uMode.value = log ? 0 : 1; u.uK.value = sc.k; u.uR0.value = sc.r0 || 0.25; u.uDk.value = dk;
      u.uPxH.value = pxh; u.uDpr.value = dpr;
    });
  }
  /* SKY-110: where the named catalogue asteroids are on screen (for their labels and for a tap). Same orbit maths as the GPU. */
  function sysSmallNamed(SS, S, f, scale, cam, cw, ch) {
    const Z = S.zones && S.zones.gpu, A = S.aux.small;
    if (!Z || !A || !Z.cat) return;
    if (A.named.length !== Z.cat.named.length) A.named = Z.cat.named.map((o) => ({ name: o.name, number: o.number, H: o.H, a: o.a, e: o.e, i: o.i, idx: o.idx, group: o.group, x: 0, y: 0, vis: false, depth: 0, rAU: 0 }));
    A.source = Z.source; A.inner = Z.inner.count; A.outer = Z.outer.count;
    if (!A.on) { A.named.forEach((o) => { o.vis = false; }); return; }
    const t = Z.U.uT.value, dk = Z.U.uDk.value || 1, p = [0, 0, 0], w = [0, 0, 0];
    A.named.forEach((o) => {
      Z.G.position(Z.cat.el, Z.cat.nn, o.idx, t, p);
      o.rAU = Math.hypot(p[0], p[1], p[2]) * dk;
      SS.mapEclToWorld(scale, p[0] * dk, p[1] * dk, p[2] * dk, w, 0);
      sysProject(S, cam, w[0], w[1], w[2], cw, ch, o);
      o.vis = o.vis && o.x >= 0 && o.x <= cw && o.y >= 0 && o.y <= ch && (o.group !== "tno" || scale !== "inner");
    });
  }
  /* Distant dwarf planets + TESS TNO-2 (app/astronomy/tno.js): orbit loops and a dot each; label anchors in aux.tno.
     The reconstructed TESS TNO-2 orbit is dashed. */
  function sysMakeTno(THREE, scene) {
    const T = global.SkyTno;
    if (!T) return null;
    return T.OBJECTS.map((o) => {
      const N = 256, ecl = T.orbitPoints(o.id, N), pos = new Float32Array(N * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const col = new THREE.Color(o.color);
      const mat = o.reconstructed
        ? new THREE.LineDashedMaterial({ color: col, dashSize: 1, gapSize: 1, transparent: true, opacity: 0.55, depthWrite: false })
        : new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.32, depthWrite: false });
      const line = new THREE.LineLoop(geo, mat);
      line.frustumCulled = false; line.visible = false;
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));
      const dot = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: col, size: o.reconstructed ? 6 : 5, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false }));
      dot.frustumCulled = false; dot.visible = false;
      scene.add(line); scene.add(dot);
      return { id: o.id, o, N, ecl, pos, geo, line, dot, dGeo, eclNow: [0, 0, 0], w: [0, 0, 0] };
    });
  }
  function sysRemapTno(SS, S, scale) {
    const w = [0, 0, 0];
    S.tno.forEach((t) => {
      for (let i = 0; i < t.N; i++) {
        SS.mapEclToWorld(scale, t.ecl[i * 3], t.ecl[i * 3 + 1], t.ecl[i * 3 + 2], w, 0);
        t.pos[i * 3] = w[0]; t.pos[i * 3 + 1] = w[1]; t.pos[i * 3 + 2] = w[2];
      }
      t.geo.attributes.position.needsUpdate = true;
      if (t.line.material.isLineDashedMaterial) {
        t.line.computeLineDistances();
        const d = t.geo.attributes.lineDistance, L = d ? d.array[d.count - 1] : 1;
        t.line.material.dashSize = L / 160; t.line.material.gapSize = L / 220;
      }
    });
    S.tnoScale = scale;
  }
  function sysRemapZones(SS, S, scale) {
    const Z = S.zones, w = [0, 0, 0];
    [Z.belt, Z.kuiper, Z.oort].forEach((L) => {
      for (let i = 0; i < L.n; i++) {
        SS.mapEclToWorld(scale, L.ecl[i * 3], L.ecl[i * 3 + 1], L.ecl[i * 3 + 2], w, 0);
        L.pos[i * 3] = w[0]; L.pos[i * 3 + 1] = w[1]; L.pos[i * 3 + 2] = w[2];
      }
      L.geo.attributes.position.needsUpdate = true;
    });
    const R = SS.mapRadius(scale, 120);
    for (let i = 0; i < 128; i++) {
      const a0 = (i / 128) * Math.PI * 2, a1 = ((i + 1) / 128) * Math.PI * 2;
      Z.hpPos.set([R * Math.cos(a0), 0, -R * Math.sin(a0), R * Math.cos(a1), 0, -R * Math.sin(a1)], i * 6);
    }
    Z.hpGeo.attributes.position.needsUpdate = true;
    S.zoneScale = scale;
  }

  function sysBuildGrid(SS, S, scale) {
    const rings = SS.GRID_AU[scale] || SS.GRID_AU.log;
    const pos = S.gridPos;
    const SEG = 128;
    let k = 0;
    let R0 = 0, R6 = 0;
    for (let r = 0; r < rings.length; r++) {
      const R = SS.mapRadius(scale, rings[r]);
      if (r === 0) R0 = R;
      R6 = R;
      for (let i = 0; i < SEG; i++) {
        const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
        pos[k++] = R * Math.cos(a0); pos[k++] = 0; pos[k++] = -R * Math.sin(a0);
        pos[k++] = R * Math.cos(a1); pos[k++] = 0; pos[k++] = -R * Math.sin(a1);
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 30 * DEG, c = Math.cos(a), sn = Math.sin(a);
      pos[k++] = R0 * c; pos[k++] = 0; pos[k++] = -R0 * sn;
      pos[k++] = R6 * c; pos[k++] = 0; pos[k++] = -R6 * sn;
    }
    S.gridGeo.attributes.position.needsUpdate = true;
    S.gridScale = scale;
  }

  /* SKY-108: one moon as a globe: true size ratio to its planet (never under 2 px), one face always to the planet.
     The distances stay spread out (the card says so); the shadows of Jupiter's moons use the true geometry. */
  function sysMoonMesh(THREE, S, f, pb, m, wx, wy, wz, cam, wpp, ts) {
    const ML = global.SkyMoonLooks, SM = global.SkyMoons;
    if (!ML || !SM || !m.rKm) return null;
    let mesh = S.moonMeshes[m.id];
    const SH = global.SkyShapes;
    if (SH && SH.MOONS[m.id] && !(mesh && mesh.userData.shape)) {   // SKY-109: NASA's shape model once its file is in
      SH.load(m.id);
      const real3 = SH.mesh(THREE, m.id);
      if (real3) { if (mesh) { S.scene.remove(mesh); mesh.material.dispose(); } mesh = S.moonMeshes[m.id] = real3; mesh.frustumCulled = false; S.scene.add(mesh); }
    }
    if (!mesh) {
      if (!S.moonGeo) S.moonGeo = new THREE.SphereGeometry(1, 64, 48);
      mesh = S.moonMeshes[m.id] = new THREE.Mesh(ML.lumpGeometry(THREE, m.id) || S.moonGeo, ML.moonMaterial(THREE, m.id));
      mesh.frustumCulled = false; S.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.position.set(wx, wy, wz);
    const parentKm = SM.PARENT_KM[pb.id], real = pb.group.scale.x * m.rKm / parentKm;
    const d = Math.max(1e-9, mesh.position.distanceTo(cam.position));
    const R = Math.max(real, 2 * wpp * d);
    const ax = SM.AXES_KM[m.id];
    if (ax && !mesh.userData.shape) mesh.scale.set(R * ax[0] / m.rKm, R * ax[2] / m.rKm, R * ax[1] / m.rKm); else mesh.scale.setScalar(R);
    const T = S.T;
    T.a.set(pb.world.x - wx, pb.world.y - wy, pb.world.z - wz).normalize();   // +x to the planet (tidal lock)
    T.b.set(0, 1, 0).applyQuaternion(pb.orient.quaternion);
    T.c.crossVectors(T.a, T.b).normalize(); T.b.crossVectors(T.c, T.a);
    T.m4.makeBasis(T.a, T.b, T.c);
    mesh.quaternion.setFromRotationMatrix(T.m4);
    const px = R / (wpp * d);
    mesh.material.uniforms.uDetail.value = Math.max(0, Math.min(1, (px - 30) / 90));
    if (pb.id === "Jupiter") {
      const i = ["Io", "Europa", "Ganymede", "Callisto"].indexOf(m.id), u = pb.mat.uniforms.uShadow;
      if (i >= 0 && u) { const k = 149597870.7 / parentKm; u.value[i].set(m.x * k, m.z * k, -m.y * k, m.rKm / parentKm); }
    }
    return mesh;
  }

  /* SKY-109: the one asteroid being visited, as a globe at its place on the map. Its drawn size is symbolic
     (the true one is far below a pixel); it turns once per rotation period, about a pole that is not modelled. */
  const AST_R = 0.004;
  function sysAstMesh(THREE, SS, S, f, scale) {
    const SH = global.SkyShapes, id = f.focusMoon && f.focusMoon.indexOf("ast:") === 0 ? f.focusMoon.slice(4) : "";
    if (!SH || !id || !SH.byId(id)) return;
    let mesh = S.moonMeshes[f.focusMoon];
    if (!mesh) {
      SH.load(id);
      mesh = SH.mesh(THREE, id);
      if (!mesh) return;
      S.moonMeshes[f.focusMoon] = mesh; mesh.frustumCulled = false; S.scene.add(mesh);
    }
    const ms = Number.isFinite(f.simMs) ? f.simMs : Date.now(), p = SH.position(id, ms), w = [0, 0, 0];
    const dk = f.deep && f.deep.orbit ? f.deep.orbit : 1;
    SS.mapEclToWorld(scale, p[0] * dk, p[1] * dk, p[2] * dk, w, 0);
    mesh.visible = true;
    mesh.position.set(w[0], w[1], w[2]);
    mesh.scale.setScalar(AST_R);
    mesh.rotation.set(0, ((ms / 36e5 / SH.byId(id).P) % 1) * 2 * Math.PI, 0);
  }

  /* SKY-103: length of a drawn axis from the centre: the usual multiple of the symbol, and only 40 px past the limb
     once the body is a globe */
  function sysAxisLen(b, cam, wpp) {
    const R = b.group.scale.x, d = b.world.distanceTo(cam.position);
    return R / (wpp * Math.max(1e-9, d)) > 60 ? R + 40 * wpp * d : R * b.axis.root.scale.x;
  }

  function sysProject(S, cam, wx, wy, wz, cw, ch, out) {
    const v = S.T.v;
    v.set(wx, wy, wz).project(cam);
    const d = S.T.d;
    out.x = (v.x + 1) * 0.5 * cw;
    out.y = (1 - v.y) * 0.5 * ch;
    out.depth = (wx - cam.position.x) * d.x + (wy - cam.position.y) * d.y + (wz - cam.position.z) * d.z;   // SKY-103
    out.vis = v.z < 1 && v.z > -1 && out.depth > 0;
    return out;
  }

  /* =================================================================
     UNIVERSE MAP (levels beyond the orrery): earth, neigh, galaxy, local, lani, universe.
     Each level is a group built lazily in world units (Wmap: galactic (x,y,z) -> world (x,z,-y)),
     scaled so that the level's radiusLy maps to the orrery frame radius. Maths/data: assets/cosmic-map.js.
     ================================================================= */
  const UNI_ITEMS_CAP = 1024;   // projected items per level (the neighbourhood has 110, the local volume about 300)
  const DEG_WORLD_TAN25 = Math.tan(25 * Math.PI / 180);
  const UNI_KM_PER_LY = 9.4607304725808e12;
  function uniMakePointMat(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uPx: { value: 1 } },
      vertexShader: "attribute vec3 aColor; attribute float aSize; uniform float uPx; varying vec3 vC; void main(){ vC = aColor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, aSize * uPx); }",
      fragmentShader: "uniform float uFade; varying vec3 vC; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = clamp(1.0 - r, 0.0, 1.0); a = a * a * (3.0 - 2.0 * a); gl_FragColor = vec4(vC, a * uFade); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
  }
  /* real galaxies: soft Gaussian discs. aSize = minimum diameter in px, aRad = physical diameter in world units
     (grows on zoom-in, so a dwarf galaxy becomes a visible glow instead of staying a dot); additive blending */
  function uniMakeGalMat(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uPx: { value: 1 }, uProj: { value: 500 } },
      vertexShader: "attribute vec3 aColor; attribute float aSize; attribute float aRad; uniform float uPx; uniform float uProj; varying vec3 vC; varying float vK; void main(){ vC = aColor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float px = aRad * uProj / max(-mv.z, 1e-4); float s = max(aSize, px); vK = clamp(aSize / max(s, 1e-3), 0.2, 1.0); gl_PointSize = clamp(s, 1.0, 96.0) * uPx; }",
      fragmentShader: "uniform float uFade; varying vec3 vC; varying float vK; void main(){ vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0; if (r2 > 1.0) discard; float a = exp(-r2 * 3.5) * vK; gl_FragColor = vec4(vC, a * uFade); }",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
  }
  /* galaxy points of a level (CM.levelPoints) as a Points object; world = ly * s (or Mly when asked for the shared geometry) */
  function uniGalaxyPoints(THREE, U, g, P, s, withRad) {
    const n = P.n, pos = new Float32Array(n * 3), rad = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = P.pos[i * 3] * s; pos[i * 3 + 1] = P.pos[i * 3 + 2] * s; pos[i * 3 + 2] = -P.pos[i * 3 + 1] * s;
      rad[i] = P.rad[i] * s;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(P.col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(P.size, 1));
    let pts;
    if (withRad) { geo.setAttribute("aRad", new THREE.BufferAttribute(rad, 1)); pts = new THREE.Points(geo, U.galMat); } else pts = new THREE.Points(geo, U.pointMat);
    pts.frustumCulled = false;
    g.add(pts);
    U.pointCount += n;
    return { pts, pos, geo };
  }
  /* galaxies of lani/universe: one geometry in Mly shared by both levels (positions are scaled by the Points object) */
  function uniSharedGalaxies(THREE, U, g, CM, P, s) {
    if (!U.galGeo) {
      const r = uniGalaxyPoints(THREE, U, new THREE.Group(), P, 1e-6, false);
      r.geo._shared = true; r.pts.geometry = r.geo;
      U.galGeo = r;
      U.pointCount -= P.n;
    }
    const pts = new THREE.Points(U.galGeo.geo, U.pointMat);
    pts.frustumCulled = false;
    pts.scale.setScalar(s * 1e6);
    g.add(pts);
    U.pointCount += P.n;
    return { pts, pos: U.galGeo.pos, k: s * 1e6 };
  }
  /* direction-only backdrop: unit vectors placed 1000 world units from the camera (the group follows the camera each frame) */
  function uniBackdrop(THREE, U, g, B) {
    const n = B.n, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = B.dir[i * 3] * 1000; pos[i * 3 + 1] = B.dir[i * 3 + 2] * 1000; pos[i * 3 + 2] = -B.dir[i * 3 + 1] * 1000; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(B.col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(B.size, 1));
    const pts = new THREE.Points(geo, U.pointMat);
    pts.frustumCulled = false;
    g.add(pts);
    U.pointCount += n;
    return pts;
  }
  function uniEarthMat(THREE, color) {
    return new THREE.ShaderMaterial({
      uniforms: { uMap: { value: null }, uHasMap: { value: 0 }, uBaseColor: { value: new THREE.Color(color) }, uSunDir: { value: new THREE.Vector3(1, 0, 0) }, uFade: { value: 1 } },
      vertexShader: "varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D uMap; uniform float uHasMap; uniform vec3 uBaseColor; uniform vec3 uSunDir; uniform float uFade; varying vec2 vUv; varying vec3 vN; void main(){ vec3 alb = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : uBaseColor; float ndl = dot(normalize(vN), uSunDir); float lit = mix(0.05, 1.1, smoothstep(-0.08, 0.3, ndl)); gl_FragColor = vec4(alb * lit * uFade, 1.0); }",
    });
  }
  /* push a point cloud (ly, galactic Cartesian, optional offset) into group g as world units */
  function uniPoints(THREE, U, g, d, s, off, sizeMul) {
    const n = d.n, pos = new Float32Array(n * 3), sz = sizeMul && sizeMul !== 1 ? new Float32Array(n) : d.size;
    const ox = off ? off[0] : 0, oy = off ? off[1] : 0, oz = off ? off[2] : 0;
    for (let i = 0; i < n; i++) {
      const x = d.pos[i * 3] + ox, y = d.pos[i * 3 + 1] + oy, z = d.pos[i * 3 + 2] + oz;
      pos[i * 3] = x * s; pos[i * 3 + 1] = z * s; pos[i * 3 + 2] = -y * s;
      if (sz !== d.size) sz[i] = d.size[i] * sizeMul;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(d.col, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sz, 1));
    const pts = new THREE.Points(geo, U.pointMat);
    pts.frustumCulled = false;
    g.add(pts);
    U.pointCount += n;
    return pts;
  }
  /* big soft blobs: list of {p:[x,y,z] ly, c:[r,g,b], size px} */
  function uniGlows(THREE, U, g, list, s) {
    const n = list.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const e = list[i];
      pos[i * 3] = e.p[0]; pos[i * 3 + 1] = e.p[1]; pos[i * 3 + 2] = e.p[2];
      col[i * 3] = e.c[0]; col[i * 3 + 1] = e.c[1]; col[i * 3 + 2] = e.c[2]; sz[i] = e.size;
    }
    return uniPoints(THREE, U, g, { n, pos, col, size: sz }, s, null, 1);
  }
  /* aid lines: positions already in world units; kind "grid" or "orbits" decides which toggle shows them */
  function uniLines(THREE, U, g, pos, color, opacity, kind) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const ln = new THREE.LineSegments(geo, mat);
    ln.frustumCulled = false;
    g.add(ln);
    U.fades.push({ obj: ln, mat, base: opacity, kind });
    return ln;
  }
  /* a see-through shell: alpha `mid` where it is seen face on, rising to `rim` at its silhouette (vertex colours) */
  function uniRimMaterial(THREE, mid, rim) {
    return new THREE.ShaderMaterial({
      uniforms: { uOp: { value: 1 }, uMid: { value: mid }, uRim: { value: rim } },
      vertexShader: "attribute vec3 color; varying vec3 vCol; varying vec3 vN; varying vec3 vV; void main() { vCol = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform float uOp; uniform float uMid; uniform float uRim; varying vec3 vCol; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(vCol, (uMid + (uRim - uMid) * f * f * f) * uOp); }",
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
  }
  function uniCircle(out, k, R, y) {
    const SEG = 96;
    for (let i = 0; i < SEG; i++) {
      const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
      out[k++] = R * Math.cos(a0); out[k++] = y; out[k++] = -R * Math.sin(a0);
      out[k++] = R * Math.cos(a1); out[k++] = y; out[k++] = -R * Math.sin(a1);
    }
    return k;
  }
  /* the rim of a plane: radius R (ly) centred at c (galactic Cartesian), unit normal n (galactic). SKY-112: only the
     outline — a filled disc greyed half the screen and read as an object */
  function uniPlaneRing(THREE, U, g, c, n, R, s, color, opacity) {
    const SEG = 192, pos = new Float32Array(SEG * 3);
    for (let i = 0; i < SEG; i++) { const a = (i / SEG) * Math.PI * 2; pos[i * 3] = R * s * Math.cos(a); pos[i * 3 + 1] = R * s * Math.sin(a); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const m = new THREE.LineLoop(geo, mat);
    m.frustumCulled = false;
    m.position.set(c[0] * s, c[2] * s, -c[1] * s);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(n[0], n[2], -n[1]).normalize());   // galactic -> world (x, z, -y)
    m.renderOrder = -1;
    g.add(m);
    U.fades.push({ obj: m, mat, base: opacity, kind: "grid" });
    return m;
  }
  /* the ecliptic as a ring in the galactic frame: radius R (ly) around c (galactic Cartesian), plus an arrow towards the north ecliptic pole */
  function uniEclRing(THREE, U, g, CM, c, R, s, arrowLen) {
    const M = CM.ECL_TO_GAL, SEG = 96;
    const ux = M[0][0], uy = M[1][0], uz = M[2][0], vx = M[0][1], vy = M[1][1], vz = M[2][1], nx = M[0][2], ny = M[1][2], nz = M[2][2];
    const pos = new Float32Array((SEG + 3) * 6);
    let k = 0;
    const put = (x, y, z) => { pos[k++] = (c[0] + x) * s; pos[k++] = (c[2] + z) * s; pos[k++] = -(c[1] + y) * s; };   // galactic -> world
    const pt = (a, o) => {
      const ca = Math.cos(a) * R, sa = Math.sin(a) * R;
      o[0] = ca * ux + sa * vx; o[1] = ca * uy + sa * vy; o[2] = ca * uz + sa * vz;
    };
    const q = [0, 0, 0], q2 = [0, 0, 0];
    for (let i = 0; i < SEG; i++) {
      pt((i / SEG) * Math.PI * 2, q); pt(((i + 1) / SEG) * Math.PI * 2, q2);
      put(q[0], q[1], q[2]); put(q2[0], q2[1], q2[2]);
    }
    const L = arrowLen, hx = nx * L, hy = ny * L, hz = nz * L, b = L * 0.12;
    put(0, 0, 0); put(hx, hy, hz);                                   // shaft
    put(hx, hy, hz); put(hx * 0.88 + ux * b, hy * 0.88 + uy * b, hz * 0.88 + uz * b);
    put(hx, hy, hz); put(hx * 0.88 - ux * b, hy * 0.88 - uy * b, hz * 0.88 - uz * b);
    return uniLines(THREE, U, g, pos, 0xe8b25a, 0.55, "grid");
  }
  function uniSpecColor(spec) {
    const c = String(spec || "M").charAt(0);
    if (c === "O" || c === "B") return [0.65, 0.78, 1.0];
    if (c === "A") return [0.9, 0.93, 1.0];
    if (c === "F") return [1.0, 0.97, 0.88];
    if (c === "G") return [1.0, 0.9, 0.6];
    if (c === "K") return [1.0, 0.72, 0.4];
    if (c === "D") return [0.85, 0.9, 1.0];
    if (c === "L" || c === "T" || c === "Y") return [0.8, 0.35, 0.25];
    return [1.0, 0.5, 0.35];
  }
  function uniTilt(d, incDeg, paDeg) {
    const ci = Math.cos(incDeg * DEG), si = Math.sin(incDeg * DEG), cp = Math.cos(paDeg * DEG), sp = Math.sin(paDeg * DEG);
    for (let i = 0; i < d.n; i++) {
      const x = d.pos[i * 3], y = d.pos[i * 3 + 1], z = d.pos[i * 3 + 2];
      const y1 = y * ci - z * si, z1 = y * si + z * ci;
      d.pos[i * 3] = x * cp - y1 * sp; d.pos[i * 3 + 1] = x * sp + y1 * cp; d.pos[i * 3 + 2] = z1;
    }
  }

  function initUniverse(THREE, S) {
    const SS = global.SkySolarSystem, CM = global.SkyCosmicMap;
    if (!SS || !CM) return null;
    const root = new THREE.Group();
    root.visible = false;
    S.scene.add(root);
    const Rf = SS.mapRadius("log", SS.SCALES.log.frameAU);
    // EQJ backdrop registered in the galactic frame: M3(root).PSWAP = Wmap.G  =>  root quaternion from columns [A0, A2, -A1]
    const G = CM.ICRS_TO_GAL;
    const A = [[G[0][0], G[0][1], G[0][2]], [G[2][0], G[2][1], G[2][2]], [-G[1][0], -G[1][1], -G[1][2]]]; // Wmap.G rows: x, z, -y
    const m4 = new THREE.Matrix4().set(
      A[0][0], A[0][2], -A[0][1], 0,
      A[1][0], A[1][2], -A[1][1], 0,
      A[2][0], A[2][2], -A[2][1], 0,
      0, 0, 0, 1);
    const galQuat = new THREE.Quaternion().setFromRotationMatrix(m4);
    const eclQuat = new THREE.Quaternion().copy(S.celestialRoot.quaternion);
    const out = { level: "solar", n: 0, items: [] };
    for (let i = 0; i < 128; i++) out.items.push({ id: "", k: -1, x: 0, y: 0, vis: false, you: false, kind: "" });
    out.src = null;
    return { root, Rf, galQuat, eclQuat, pointMat: uniMakePointMat(THREE), galMat: uniMakeGalMat(THREE), galGeo: null, fades: [], levels: {}, out, pointCount: 0, cur: "", failed: "", buildMs: {}, cw: 1, ch: 1 };
  }

  /* SKY-172: spiral galaxies as volumes (assets/galaxy-volume.js). null where the device cannot do it: the plain dots stay */
  const GAL_PLAN = {
    MW: { arms: 4, pitch: Math.tan(12 * Math.PI / 180), phase: Math.PI, bar: 1.3, barA: Math.PI - 27 * Math.PI / 180, spur: true, seed: 3 },
    M31: { arms: 2, pitch: Math.tan(8 * Math.PI / 180), phase: 0.6, bar: 0.5, barA: 0.4, spur: false, seed: 31 },   // illustrative
    M33: { arms: 2, pitch: Math.tan(24 * Math.PI / 180), phase: 1.9, bar: 0, barA: 0, spur: false, seed: 33 },       // illustrative
  };
  function uniVolume(THREE, S) {
    const r = engine.renderer, low = engine.qualityTier === "low"; if (!global.SkyGalaxy || !r.capabilities.isWebGL2) return null;
    const v = new global.SkyGalaxy.Field(THREE, r, { scale: low ? 0.4 : S.coarse ? 0.5 : 0.6, pixels: low ? 90000 : S.coarse ? 260000 : 620000 });
    v.steps = low ? 10 : S.coarse ? 18 : 30; v.stars = low ? 9000 : S.coarse ? 34000 : 70000; v.map = low ? 512 : 1024; return v;
  }
  function uniBuildLevel(THREE, S, U, id) {
    const CM = global.SkyCosmicMap, lv = CM.levelById[id];
    const g = new THREE.Group();
    g.visible = false;
    U.root.add(g);
    const L = { id, group: g, wpos: null, items: CM.levelItems(id), earth: null, fadeStart: U.fades.length, bg: null, pick: null, points: 0, layers: { ngc: 0, lv: 0, bg: 0 } };
    const s = U.Rf / lv.radiusLy;               // ly -> world units
    const coarse = !!S.coarse;
    const t0 = performance.now(), pc0 = U.pointCount;
    const real = CM.hasGalaxyData();            // real galaxy catalogue loaded (assets/catalog/galaxies.js)
    const addLayer = (P, r, k) => {              // register a galaxy layer for picking
      const nl = P.src.reduce((a, v) => a + (v === 0 ? 1 : 0), 0);
      L.layers.ngc += nl; L.layers.lv += P.n - nl;
      L.pick = { pos: r.pos, k, n: P.n, src: P.src, ref: P.ref, size: P.size, idx: null };
    };
    if (id === "earth") {
      const RE = U.Rf * 6371 / (lv.radiusLy * UNI_KM_PER_LY);
      const sph = new THREE.SphereGeometry(1, 48, 32);
      // SKY-096: the true-scale Earth and Moon use the same look as the map (city lights, clouds, atmosphere)
      const SBk = global.SkyBodies;
      const eMat = SBk ? SBk.bodyMaterial(THREE, "Earth", "#4DA8FF") : uniEarthMat(THREE, "#4DA8FF");
      const mMat = SBk ? SBk.bodyMaterial(THREE, "Moon", "#D8D5CC") : uniEarthMat(THREE, "#D8D5CC");
      const eOrient = new THREE.Group(), eSpin = new THREE.Group();
      const eMesh = new THREE.Mesh(SBk ? new THREE.SphereGeometry(1, 96, 64) : sph, eMat);
      eMesh.scale.setScalar(RE);
      eSpin.add(eMesh); eOrient.add(eSpin); g.add(eOrient);
      const eAtmoMat = SBk ? SBk.atmoMaterial(THREE, "Earth") : null;
      if (eAtmoMat) { const ea = new THREE.Mesh(eMesh.geometry, eAtmoMat); ea.scale.setScalar(SBk.ATMO_SCALE.Earth); eMesh.add(ea); eMat.userData.atmo = eAtmoMat; }
      const mMesh = new THREE.Mesh(sph, mMat);
      mMesh.scale.setScalar(RE * 0.2727);
      g.add(mMesh);
      const mrPos = new Float32Array(128 * 6);
      const mring = uniLines(THREE, U, g, mrPos, 0xbdc7da, 0.3, "orbits");
      for (let i = 0; i < 128; i++) {
        const a0 = (i / 128) * Math.PI * 2, a1 = ((i + 1) / 128) * Math.PI * 2;
        mrPos[i * 6] = Math.cos(a0); mrPos[i * 6 + 2] = Math.sin(a0); mrPos[i * 6 + 3] = Math.cos(a1); mrPos[i * 6 + 5] = Math.sin(a1);
      }
      // far-away markers for Earth and Moon (the true-scale spheres are sub-pixel from afar)
      const dPos = new Float32Array(6), dCol = new Float32Array([0.4, 0.7, 1, 0.85, 0.85, 0.8]), dSz = new Float32Array(2);
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute("position", new THREE.BufferAttribute(dPos, 3));
      dGeo.setAttribute("aColor", new THREE.BufferAttribute(dCol, 3));
      dGeo.setAttribute("aSize", new THREE.BufferAttribute(dSz, 1));
      const dots = new THREE.Points(dGeo, U.pointMat);
      dots.frustumCulled = false;
      g.add(dots);
      const kmRf = U.Rf / (lv.radiusLy * UNI_KM_PER_LY);
      // orbit zones around Earth's equator (LEO / GPS / GEO) and the Sun–Earth L1 / L2 points
      const ZN = (CM.EARTH_ZONES || []), zRings = [], zIdx = {};
      ZN.forEach((z) => {
        const k = L.items.findIndex((it) => it.id === z.id);
        if (k >= 0) zIdx[z.id] = k;
        if (!z.rKm) return;
        const rp = new Float32Array(96 * 6);
        uniCircle(rp, 0, z.rKm * kmRf, 0);
        const holder = new THREE.Group();
        holder.rotation.x = z.incl * DEG;
        eOrient.add(holder);
        uniLines(THREE, U, holder, rp, z.id === "GEO" ? 0xdfbc72 : (z.id === "MEO" ? 0x8fd3b0 : 0x9fb8ff), 0.42, "orbits");
        zRings.push({ id: z.id, R: z.rKm * kmRf, holder });
      });
      const lPos = new Float32Array(6), lCol = new Float32Array([0.95, 0.8, 0.45, 0.95, 0.8, 0.45]), lSz = new Float32Array([5, 5]);
      const lGeo = new THREE.BufferGeometry();
      lGeo.setAttribute("position", new THREE.BufferAttribute(lPos, 3));
      lGeo.setAttribute("aColor", new THREE.BufferAttribute(lCol, 3));
      lGeo.setAttribute("aSize", new THREE.BufferAttribute(lSz, 1));
      const lDots = new THREE.Points(lGeo, U.pointMat);
      lDots.frustumCulled = false;
      g.add(lDots);
      L.earth = { RE, eMat, mMat, eOrient, eSpin, mMesh, mring, dPos, dSz, dGeo, kmRf, zRings, zIdx, lPos, lGeo, lKm: { L1: -1.5e6, L2: 1.5e6 }, v: new THREE.Vector3() };
    } else if (id === "neigh") {
      const items = L.items, sc = s;
      const MOT = CM.nearMotion && CM.nearMotion();
      let mi = null;
      if (MOT) { mi = new Int32Array(items.length).fill(-1); items.forEach((it, k) => { if (it.kind === "star" && it.id !== "Sun") mi[k] = CM.motionIndex(it); }); }
      const glows = MOT ? [] : [{ p: [0, 0, 0], c: [1, 0.85, 0.5], size: 20 * (1 + 0.0) }];
      items.forEach((it, k) => {
        if (it.kind !== "star" || it.id === "Sun") return;
        if (mi && mi[k] >= 0) return;          // drawn by the motion layer
        const c = uniSpecColor(it.spec);
        glows.push({ p: it.p, c, size: it.dist < 10 ? 9 : 7 });
      });
      if (glows.length) uniGlows(THREE, U, g, glows, s);
      // SKY-112: the height line of the picked star only (one per star was a forest); uniSelStalk moves it
      L.stalk = uniLines(THREE, U, g, new Float32Array(6), 0x9fb4e8, 0.6, "grid");
      if (MOT) {
        // every star within 50 ly with its space motion; positions are rewritten when the epoch changes (uniMotionUpdate)
        const N = MOT.n + 1, mpos = new Float32Array(N * 3), mcol = new Float32Array(N * 3), msz = new Float32Array(N), base = new Float32Array(N * 3);
        for (let i = 0; i < MOT.n; i++) { const c = uniSpecColor(MOT.spec[i]), k = MOT.flag[i] === 2 ? 0.45 : 1; base[i * 3] = c[0] * k; base[i * 3 + 1] = c[1] * k; base[i * 3 + 2] = c[2] * k; }
        base[MOT.n * 3] = 1; base[MOT.n * 3 + 1] = 0.85; base[MOT.n * 3 + 2] = 0.5;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(mpos, 3));
        geo.setAttribute("aColor", new THREE.BufferAttribute(mcol, 3));
        geo.setAttribute("aSize", new THREE.BufferAttribute(msz, 1));
        const pts = new THREE.Points(geo, U.pointMat);
        pts.frustumCulled = false; g.add(pts); U.pointCount += N;
        L.mot = { N, mpos, mcol, msz, base, geo, mi, s: sc, T: NaN, F: "", tmp: [0, 0, 0], MOT, sunIdx: items.findIndex((x) => x.id === "Sun") };
      }
      const rp = new Float32Array(4 * 96 * 6);
      let k = 0;
      [5, 10, 15, 20].forEach((r) => { k = uniCircle(rp, k, r * s, 0); });
      uniLines(THREE, U, g, rp, 0x6f88b8, 0.3, "grid");
      uniEclRing(THREE, U, g, CM, [0, 0, 0], 1.5, s, 2);
    } else if (id === "galaxy") {
      const vol = L.vol = uniVolume(THREE, S);
      if (vol) U.pointCount += vol.add(g, s, { key: "MW" + vol.map, size: vol.map, plan: GAL_PLAN.MW, edge: 50000, steps: vol.steps, stars: vol.stars });
      else uniPoints(THREE, U, g, CM.buildGalaxy(coarse ? 12000 : 14000, 20240607), s, null, 1);
      const glows = [
        { p: [0, 0, 0], c: [1, 0.8, 0.45], size: vol ? 5 : 26 },
        { p: CM.helioToGalacto([0, 0, 0]), c: [1, 0.95, 0.7], size: 9 },
      ];
      if (real) {
        const P = CM.levelPoints("galaxy"), r = uniGalaxyPoints(THREE, U, g, P, s, true);
        addLayer(P, r, 1);
        const B = CM.galaxyBackdrop("galaxy");
        L.bg = uniBackdrop(THREE, U, g, B);
        L.layers.bg = B.n;
      } else {
        ["LMC", "SMC", "SgrDSph"].forEach((k) => {
          const q = CM.LOCAL_GROUP.find((x) => x.id === k), v = CM.helioToGalacto(CM.galToCart(q.l, q.b, q.dist));
          glows.push({ p: v, c: k === "SgrDSph" ? [1, 0.85, 0.6] : [0.7, 0.85, 1], size: k === "LMC" ? 30 : (k === "SMC" ? 22 : 12) });
        });
      }
      uniGlows(THREE, U, g, glows, s);
      const rp = new Float32Array(5 * 96 * 6);
      let k = 0;
      [10000, 20000, 30000, 40000, 50000].forEach((r) => { k = uniCircle(rp, k, r * s, 0); });
      uniLines(THREE, U, g, rp, 0x6f88b8, 0.22, "grid");
      uniEclRing(THREE, U, g, CM, CM.helioToGalacto([0, 0, 0]), 1500, s, 2000);
      if (real) { const sp = CM.satPlane(); if (sp) L.satRing = uniPlaneRing(THREE, U, g, sp.c, sp.n, 300000, s, 0x9fc4ff, 0.3); }
      {   // the Sun's orbit around the centre (circle of radius R0 at the Sun's height) and its direction of travel (towards l = 90 deg)
        const sun = CM.helioToGalacto([0, 0, 0]), R = CM.R0_LY, SEG = 128, pos = new Float32Array((SEG + 3) * 6);
        let k = 0;
        const put = (x, y, z) => { pos[k++] = x * s; pos[k++] = z * s; pos[k++] = -y * s; };
        for (let i = 0; i < SEG; i++) { const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2; put(R * Math.cos(a0), R * Math.sin(a0), sun[2]); put(R * Math.cos(a1), R * Math.sin(a1), sun[2]); }
        const L = 4000;
        put(sun[0], sun[1], sun[2]); put(sun[0], sun[1] + L, sun[2]);
        put(sun[0], sun[1] + L, sun[2]); put(sun[0] + 500, sun[1] + L - 800, sun[2]);
        put(sun[0], sun[1] + L, sun[2]); put(sun[0] - 500, sun[1] + L - 800, sun[2]);
        uniLines(THREE, U, g, pos, 0xe8b25a, 0.4, "grid");
      }
    } else if (id === "local") {
      const LG = global.SkyLocalGroup;
      const off = [CM.R0_LY, 0, -CM.Z_SUN_LY];
      const homeD = Math.max(1, (U.Rf * 1.9) / Math.max(0.25, lv.frameLy ? lv.frameLy / lv.radiusLy : 1));
      const vol = L.vol = uniVolume(THREE, S), few = vol ? Math.round(vol.stars / 8) : 0;
      const mwHold = new THREE.Group();
      mwHold.position.set(off[0] * s, off[2] * s, -off[1] * s);
      g.add(mwHold);
      L.mwHold = mwHold;
      L.mwBaseWorld = 100000 * s;
      L.lgHome = homeD;
      if (vol) {
        U.pointCount += vol.add(mwHold, s, { key: "MW" + vol.map, size: vol.map, plan: GAL_PLAN.MW, at: [0, 0, 0], edge: 50000, steps: vol.steps, stars: Math.max(few, 6000), gain: 1.75 });
        // vol.add attaches vol.mesh to its parent; keep it unscaled at g so mwHold only scales the MW body + stars
        if (vol.mesh && vol.mesh.parent === mwHold) { mwHold.remove(vol.mesh); g.add(vol.mesh); }
      } else uniPoints(THREE, U, mwHold, CM.buildGalaxy(coarse ? 2200 : 3000, 99), s, [0, 0, 0], 0.8);

      const heroList = real
        ? L.items.filter((q) => q.id === "M31" || q.id === "M33" || q.id === "LMC" || q.id === "SMC")
        : CM.LOCAL_GROUP.filter((q) => q.id === "M31" || q.id === "M33" || q.id === "LMC" || q.id === "SMC").map((q) => ({ id: q.id, type: q.type, dist: q.dist, p: CM.galToCart(q.l, q.b, q.dist) }));
      const glows = [];
      if (LG) {
        L.lgHeroes = LG.createHeroGroup(THREE, g, heroList, s, homeD);
        if (L.lgHeroes && L.lgHeroes.entries) U.pointCount += L.lgHeroes.entries.reduce((a, e) => a + (e.spec.stars || 0), 0);
        L.dwarfMat = LG.makeDwarfMaterial(THREE);
        L.bgMat = LG.makeDeepFieldMaterial(THREE);
      } else {
        glows.push({ p: off, c: [1, 0.9, 0.7], size: vol ? 11 : 16 });
      }
      if (real) {
        const P0 = CM.levelPoints("local");
        // Filter out hero sprites (LMC, SMC, M31, M33) so they never render a duplicate dot behind real images
        const keepIdx = [];
        for (let i = 0; i < P0.n; i++) {
          const refObj = P0.src[i] === 1 && CM.galaxyData ? (CM.galaxyData().lv || [])[P0.ref[i]] : null;
          if (refObj && (refObj.id === "M31" || refObj.id === "M33" || refObj.id === "LMC" || refObj.id === "SMC")) continue;
          keepIdx.push(i);
        }
        const m = keepIdx.length;
        const pos = new Float32Array(m * 3), col = new Float32Array(m * 3), sz = new Float32Array(m), rad = new Float32Array(m);
        for (let k = 0; k < m; k++) {
          const i = keepIdx[k];
          pos[k * 3] = P0.pos[i * 3] * s; pos[k * 3 + 1] = P0.pos[i * 3 + 2] * s; pos[k * 3 + 2] = -P0.pos[i * 3 + 1] * s;
          col[k * 3] = P0.col[i * 3]; col[k * 3 + 1] = P0.col[i * 3 + 1]; col[k * 3 + 2] = P0.col[i * 3 + 2];
          sz[k] = P0.size[i]; rad[k] = P0.rad[i] * s;
        }
        const dGeo = new THREE.BufferGeometry();
        dGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        dGeo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
        dGeo.setAttribute("aSize", new THREE.BufferAttribute(sz, 1));
        dGeo.setAttribute("aRad", new THREE.BufferAttribute(rad, 1));
        const dPts = new THREE.Points(dGeo, L.dwarfMat || U.galMat);
        dPts.frustumCulled = false;
        g.add(dPts);
        U.pointCount += m;
        L.layers.lv += m;
        // Preserve full picking support over P0
        const pPos = new Float32Array(P0.n * 3);
        for (let i = 0; i < P0.n; i++) { pPos[i * 3] = P0.pos[i * 3] * s; pPos[i * 3 + 1] = P0.pos[i * 3 + 2] * s; pPos[i * 3 + 2] = -P0.pos[i * 3 + 1] * s; }
        L.pick = { pos: pPos, k: 1, n: P0.n, src: P0.src, ref: P0.ref, size: P0.size, idx: null };

        const B = CM.galaxyBackdrop("local");
        L.bg = LG ? LG.buildDeepFieldFromBackdrop(THREE, B, L.bgMat) : uniBackdrop(THREE, U, g, B);
        if (LG) { g.add(L.bg); U.pointCount += B.n; L.bgFadeT0 = performance.now(); }
        L.layers.bg = B.n;
      } else {
        // Placeholder deep-field + faint dwarfs while assets/catalog/galaxies.js loads
        if (LG && L.bgMat) { L.bg = LG.buildPlaceholderDeepField(THREE, L.bgMat); g.add(L.bg); }
        CM.LOCAL_GROUP.forEach((q) => {
          if (q.id === "M31" || q.id === "M33" || q.id === "LMC" || q.id === "SMC") return;
          glows.push({ p: CM.galToCart(q.l, q.b, q.dist), c: [0.72, 0.82, 0.96], size: q.dist > 200000 ? 6 : 8 });
        });
      }
      if (glows.length) uniGlows(THREE, U, g, glows, s);
      if (real) {
        uniPlaneRing(THREE, U, g, [0, 0, 0], CM.SG_N, 0.6 * lv.radiusLy, s, 0xe8b25a, 0.06);
        const m31 = L.items.find((x) => x.id === "M31");   // M31 approaches: subtle shortened arrow outside M31's bright nucleus
        if (m31) {
          const gc = [CM.R0_LY, 0, -CM.Z_SUN_LY], dx = gc[0] - m31.p[0], dy = gc[1] - m31.p[1], dz = gc[2] - m31.p[2], dl = Math.hypot(dx, dy, dz) || 1;
          const ux = dx / dl, uy = dy / dl, uz = dz / dl;
          const p0 = [m31.p[0] + ux * 280000, m31.p[1] + uy * 280000, m31.p[2] + uz * 280000];
          const A = 300000, p1 = [p0[0] + ux * A, p0[1] + uy * A, p0[2] + uz * A];
          const pos = new Float32Array(18), put = (k, q) => { pos[k] = q[0] * s; pos[k + 1] = q[2] * s; pos[k + 2] = -q[1] * s; };
          const bx = (ang) => [p1[0] - A * 0.24 * (ux * Math.cos(ang) - uy * Math.sin(ang)), p1[1] - A * 0.24 * (ux * Math.sin(ang) + uy * Math.cos(ang)), p1[2] - A * 0.24 * uz];
          put(0, p0); put(3, p1); put(6, p1); put(9, bx(0.45)); put(12, p1); put(15, bx(-0.45));
          uniLines(THREE, U, g, pos, 0xe8b25a, 0.34, "grid");
        }
      }
    } else if (id === "lani") {
      const cn = CM.CLUSTERS.find((c) => c.id === CM.LANIAKEA.toward), cv = CM.galToCart(cn.l, cn.b, CM.LANIAKEA.centreLy);
      const flows = CM.buildLaniakeaFlows({ count: coarse ? 140 : 260, outerCount: coarse ? 50 : 95, dots: coarse ? 1200 : 2400 });
      const glows = [
        // Crimson-red Milky Way outskirts beacon (enlarged for visibility)
        { p: [0, 0, 0], c: [1.0, 0.14, 0.10], size: 22 },
        { p: [0, 0, 0], c: [1.0, 0.54, 0.42], size: 8 },
        // Radiant Great Attractor (Norma) core glow
        { p: flows.attractor, c: [1.0, 0.66, 0.24], size: 36 },
        { p: flows.attractor, c: [1.0, 0.94, 0.76], size: 15 },
      ];
      if (real) {
        // the data is the content: the real galaxies replace the procedural web and the cluster glows
        const P = CM.levelPoints("lani"), r = uniSharedGalaxies(THREE, U, g, CM, P, s);
        addLayer(P, r, r.k);
      } else {
        const web = CM.buildWeb(coarse ? 2200 : 3000, 4242, lv.radiusLy * 0.75);
        uniPoints(THREE, U, g, web, s, null, 0.9);
        CM.CLUSTERS.forEach((c) => { glows.push({ p: CM.galToCart(c.l, c.b, c.dist), c: c.id === "Shapley" ? [1, 0.7, 0.5] : [0.8, 0.88, 1], size: 12 }); });
      }
      uniGlows(THREE, U, g, glows, s);
      if (real) uniPlaneRing(THREE, U, g, [0, 0, 0], CM.SG_N, 0.6 * lv.radiusLy, s, 0xe8b25a, 0.28);
      // illustrative Laniakea boundary: an ellipsoid seen only at its soft edge (no hard ring)
      const ax = CM.LANIAKEA.axes, rr = CM.LANIAKEA.radiusLy * s;
      const bGeo = new THREE.SphereGeometry(1, 96, 64);
      const bCol = new Float32Array(bGeo.attributes.position.count * 3);
      for (let i = 0; i < bCol.length; i += 3) { bCol[i] = 0.92; bCol[i + 1] = 0.66; bCol[i + 2] = 0.34; }
      bGeo.setAttribute("color", new THREE.BufferAttribute(bCol, 3));
      const bm = uniRimMaterial(THREE, 0, 0.18);
      const bmesh = new THREE.Mesh(bGeo, bm);
      bmesh.scale.set(rr * ax[0], rr * ax[2], rr * ax[1]);
      bmesh.position.set(cv[0] * s, cv[2] * s, -cv[1] * s);
      g.add(bmesh);
      U.fades.push({ obj: bmesh, mat: bm, base: 1, kind: "orbits" });
      // curved 3D velocity streamlines (illustrative, Tully et al. 2014 style): gold converging on Norma + outer blue basins
      const flN = flows.lines.segs, fp = new Float32Array(flN * 6), fc = flows.lines.col;
      for (let i = 0; i < flN * 2; i++) {
        const x = flows.lines.pos[i * 3], y = flows.lines.pos[i * 3 + 1], z = flows.lines.pos[i * 3 + 2];
        fp[i * 3] = x * s; fp[i * 3 + 1] = z * s; fp[i * 3 + 2] = -y * s;
      }
      const flGeo = new THREE.BufferGeometry();
      flGeo.setAttribute("position", new THREE.BufferAttribute(fp, 3));
      flGeo.setAttribute("color", new THREE.BufferAttribute(fc, 3));
      const flBaseOp = real ? 0.56 : 0.78;
      const flMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: flBaseOp, depthWrite: false, blending: THREE.AdditiveBlending });
      const flowLines = new THREE.LineSegments(flGeo, flMat);
      flowLines.frustumCulled = false;
      g.add(flowLines);
      U.fades.push({ obj: flowLines, mat: flMat, base: flBaseOp, kind: "orbits" });
      // velvety galaxy-knot tracer cloud along streamlines (toggled & faded with orbits)
      const dn = flows.dots.n, dp = new Float32Array(dn * 3);
      for (let i = 0; i < dn; i++) {
        const x = flows.dots.pos[i * 3], y = flows.dots.pos[i * 3 + 1], z = flows.dots.pos[i * 3 + 2];
        dp[i * 3] = x * s; dp[i * 3 + 1] = z * s; dp[i * 3 + 2] = -y * s;
      }
      const fpGeo = new THREE.BufferGeometry();
      fpGeo.setAttribute("position", new THREE.BufferAttribute(dp, 3));
      fpGeo.setAttribute("aColor", new THREE.BufferAttribute(flows.dots.col, 3));
      fpGeo.setAttribute("aSize", new THREE.BufferAttribute(flows.dots.size, 1));
      const fpBaseOp = real ? 0.38 : 0.72;
      const fpMat = new THREE.ShaderMaterial({
        uniforms: { uOp: { value: fpBaseOp }, uPx: { value: 1 } },
        vertexShader: "attribute vec3 aColor; attribute float aSize; uniform float uPx; varying vec3 vC; void main(){ vC = aColor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.0, aSize * 1.15 * uPx); }",
        fragmentShader: "uniform float uOp; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0; if (r2 > 1.0) discard; float a = exp(-r2 * 3.8); gl_FragColor = vec4(vC * a * uOp, a * uOp); }",
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const flowPts = new THREE.Points(fpGeo, fpMat);
      flowPts.frustumCulled = false;
      g.add(flowPts);
      L.flowPtMat = fpMat;
      U.pointCount += dn;
      U.fades.push({ obj: flowPts, mat: fpMat, base: fpBaseOp, kind: "orbits" });
    } else if (id === "universe") {
      const web = CM.buildWeb(coarse ? 6500 : 8000, 1313, CM.UNIVERSE.horizonLy);
      uniPoints(THREE, U, g, web, s, null, 1);
      uniGlows(THREE, U, g, [{ p: [0, 0, 0], c: [1, 0.9, 0.6], size: 8 }], s);
      if (real) {   // the whole real catalogue (< 6% of the radius) is the bright dot at the centre
        const P = CM.levelPoints("universe"), r = uniSharedGalaxies(THREE, U, g, CM, P, s);
        addLayer(P, r, r.k);
      }
      // CMB shell: a sphere with a deterministic noise colouring (illustrative anisotropies), bright at the rim and
      // nearly clear in the middle so the galaxies inside stay readable (SKY-112)
      const geo = new THREE.SphereGeometry(CM.UNIVERSE.cmbLy * s, 128, 80);
      const pa = geo.attributes.position, cols = new Float32Array(pa.count * 3);
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i) / (CM.UNIVERSE.cmbLy * s), y = pa.getY(i) / (CM.UNIVERSE.cmbLy * s), z = pa.getZ(i) / (CM.UNIVERSE.cmbLy * s);
        let v = Math.sin(7 * x + 3 * y) * Math.sin(5 * y - 2 * z) + 0.7 * Math.sin(11 * z + 4 * x) * Math.cos(9 * y) + 0.5 * Math.sin(17 * x - 13 * z + 5 * y);
        v = 0.5 + 0.28 * v;
        v = v < 0 ? 0 : (v > 1 ? 1 : v);
        cols[i * 3] = 0.15 + 0.85 * v; cols[i * 3 + 1] = 0.25 + 0.2 * v; cols[i * 3 + 2] = 0.85 - 0.75 * v;
      }
      geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      const cm = uniRimMaterial(THREE, 0.04, 0.5);
      g.add(new THREE.Mesh(geo, cm));
      U.fades.push({ obj: null, mat: cm, base: 1, kind: "" });
    }
    L.fadeEnd = U.fades.length;
    // world positions of the labelled items
    const wp = new Float32Array(L.items.length * 3);
    for (let i = 0; i < L.items.length; i++) {
      const p = L.items[i].p;
      wp[i * 3] = p[0] * s; wp[i * 3 + 1] = p[2] * s; wp[i * 3 + 2] = -p[1] * s;
    }
    {   // SKY-238: exoplanet systems at their true places, one draw call; engine.uniExtra gives them in the level's frame
      const d = engine.uniExtra ? engine.uniExtra(id) : null;
      if (d) L.exo = uniPoints(THREE, U, g, d, s, null, 1);
    }
    L.wpos = wp;
    L.points = U.pointCount - pc0;
    U.buildMs[id] = Math.round((performance.now() - t0) * 10) / 10;
    U.levels[id] = L;
    return L;
  }

  /* per-frame universe update: builds the level on first use, sets visibility, fades and the Earth/Moon pair */
  /* neighbourhood epoch: positions p0 + v t of the 50 ly sample (no allocations; runs only when the epoch or frame changes) */
  function uniMotionUpdate(L, t, frame) {
    const M = L.mot, CM = global.SkyCosmicMap, MOT = M.MOT, s = M.s, tmp = M.tmp, mp = M.mpos, mc = M.mcol, ms = M.msz, wp = L.wpos;
    M.T = t; M.F = frame;
    const n = MOT.n;
    for (let i = 0; i <= n; i++) {
      if (i < n) CM.motionPos(i, t, frame, tmp); else CM.sunPos(t, frame, tmp);
      const x = tmp[0], y = tmp[1], z = tmp[2], r = Math.sqrt(x * x + y * y + z * z), on = r <= 22;
      const wx = x * s, wy = z * s, wz = -y * s;
      mp[i * 3] = wx; mp[i * 3 + 1] = wy; mp[i * 3 + 2] = wz;
      const k = on ? 1 : 0;
      mc[i * 3] = M.base[i * 3] * k; mc[i * 3 + 1] = M.base[i * 3 + 1] * k; mc[i * 3 + 2] = M.base[i * 3 + 2] * k;
      ms[i] = i === n ? 20 : (r < 10 ? 9 : 7);
    }
    if (wp && M.mi) {
      for (let k = 0; k < M.mi.length; k++) {
        const j = M.mi[k] >= 0 ? M.mi[k] : (k === M.sunIdx ? n : -1);
        if (j < 0) continue;
        wp[k * 3] = mp[j * 3]; wp[k * 3 + 1] = mp[j * 3 + 1]; wp[k * 3 + 2] = mp[j * 3 + 2];
      }
    }
    M.geo.attributes.position.needsUpdate = true; M.geo.attributes.aColor.needsUpdate = true; M.geo.attributes.aSize.needsUpdate = true;
  }
  /* from the picked star straight down to the plane of the distance rings */
  function uniSelStalk(L, id) {
    const a = L.stalk.geometry.attributes.position, p = a.array;
    let k = -1;
    if (id && id !== "Sun") for (let i = 0; i < L.items.length; i++) if (L.items[i].id === id && L.items[i].kind === "star") { k = i; break; }
    let x = 0, y = 0, z = 0;
    if (k >= 0) {
      const m = L.mot && L.mot.mi ? L.mot.mi[k] : -1, src = m >= 0 ? L.mot.mpos : L.wpos, j = (m >= 0 ? m : k) * 3;
      x = src[j]; y = src[j + 1]; z = src[j + 2];
    }
    if (p[0] === x && p[1] === y && p[2] === z) return;
    p[0] = p[3] = x; p[1] = y; p[4] = 0; p[2] = p[5] = z;
    a.needsUpdate = true;
  }
  function uniFrame(THREE, S, U, f, lv, SS) {
    let L = U.levels[lv];
    if (!L) {
      try { L = uniBuildLevel(THREE, S, U, lv); U.levelList = (U.levelList || []).concat([L]); }
      catch (e) { U.failed = lv; U.failMsg = String(e && e.message || e); U.levels[lv] = { id: lv, group: new THREE.Group(), wpos: null, items: [], fadeStart: 0, fadeEnd: 0, earth: null, failed: true }; L = U.levels[lv]; U.levelList = (U.levelList || []).concat([L]); }
    }
    const list = U.levelList || [];
    for (let i = 0; i < list.length; i++) list[i].group.visible = list[i] === L;
    const fade = f.fade === undefined ? 1 : Math.max(0, Math.min(1, f.fade));
    U.pointMat.uniforms.uFade.value = fade;
    const prr = engine.renderer.getPixelRatio();
    U.pointMat.uniforms.uPx.value = prr;
    U.galMat.uniforms.uFade.value = fade;
    U.galMat.uniforms.uPx.value = prr;
    if (L.flowPtMat) L.flowPtMat.uniforms.uPx.value = prr;
    U.galMat.uniforms.uProj.value = (engine.renderer.domElement.height / prr) / (2 * DEG_WORLD_TAN25);
    if (L.vol) L.vol.frame(fade, prr, U.galMat.uniforms.uProj.value, U.Rf * 1.9);
    if (lv === "local" && global.SkyLocalGroup) {
      const LG = global.SkyLocalGroup, proj = U.galMat.uniforms.uProj.value, dCam = f.camDist || L.lgHome || 133;
      const homeRef = L.lgHome || 133;
      if (L.mwHold && L.mwBaseWorld) {
        const mwPx = (global.innerWidth || 1366) <= 520 ? LG.MW_TARGET_PX * 0.58 : LG.MW_TARGET_PX;
        const mwF = LG.enlargeFactor(L.mwBaseWorld, mwPx, dCam, homeRef, proj);
        L.mwHold.scale.setScalar(mwF);
        L.mwHold.updateMatrixWorld(true);
      }
      if (L.lgHeroes) {
        L.lgHeroes.update(S.cam, dCam, fade, prr, proj);
      }
      if (L.dwarfMat) { L.dwarfMat.uniforms.uFade.value = fade; L.dwarfMat.uniforms.uPx.value = prr; L.dwarfMat.uniforms.uProj.value = proj; }
      if (L.bgMat) {
        const bgK = L.bgFadeT0 ? Math.min(1, (performance.now() - L.bgFadeT0) / 600) : 1;
        L.bgMat.uniforms.uFade.value = fade * bgK;
        L.bgMat.uniforms.uPx.value = prr;
      }
    }
    {   // SKY-065: deep time on the map — the universe expands (scale = a(t)), the Milky Way turns (about its centre, world Y)
      const xf = f.uniXf, sc = xf ? xf.scale : 1, rot = xf ? xf.rot : 0, g = L.group;
      if (g.scale.x !== sc || g.rotation.y !== rot) { g.scale.setScalar(sc); g.rotation.set(0, rot, 0); g.updateMatrix(); g.updateMatrixWorld(true); }
      L.xfOn = sc !== 1 || rot !== 0;
    }
    if (L.mot && lv === "neigh" && ((f.neighT || 0) !== L.mot.T || (f.neighFrame || "sun") !== L.mot.F)) uniMotionUpdate(L, f.neighT || 0, f.neighFrame || "sun");
    if (L.stalk) uniSelStalk(L, f.uniSel || "");
    if (L.exo) L.exo.visible = !(lv === "neigh" && f.neighT);   // SKY-238: their places are today's
    if (L.bg) {   // direction-only backdrop follows the camera (undo the level's deep-time transform)
      if (L.xfOn) { L.bg.position.copy(S.cam.position); L.group.worldToLocal(L.bg.position); L.bg.scale.setScalar(1 / L.group.scale.x); L.bg.rotation.set(0, -L.group.rotation.y, 0); }
      else { L.bg.position.copy(S.cam.position); if (L.bg.scale.x !== 1) L.bg.scale.setScalar(1); if (L.bg.rotation.y !== 0) L.bg.rotation.set(0, 0, 0); }
    }
    const aidsOn = true;
    for (let i = L.fadeStart; i < L.fadeEnd; i++) {
      const e = U.fades[i];
      e.mat.opacity = e.base * fade;
      if (e.mat.uniforms && e.mat.uniforms.uOp) e.mat.uniforms.uOp.value = e.base * fade;
      if (e.obj) e.obj.visible = aidsOn && (e.kind === "grid" ? !!f.show.grid : !!f.show.orbits);
    }
    // SKY-112: from the home view this ring is far wider than the screen, a stray line through the Galaxy: only while its label is picked
    if (L.satRing && f.uniSel !== "SatPlane") L.satRing.visible = false;
    const E = L.earth;
    if (E) {
      const bs = S.byBody, T = S.T, ew = bs.Earth.world, el = ew.length() || 1;
      E.eOrient.quaternion.copy(bs.Earth.orient.quaternion);
      E.eSpin.rotation.y = bs.Earth.spin.rotation.y;
      const um = S.mats.Earth.uniforms, mm = S.mats.Moon.uniforms;
      E.eMat.uniforms.uMap.value = um.uMap.value; E.eMat.uniforms.uHasMap.value = um.uHasMap.value;
      E.mMat.uniforms.uMap.value = mm.uMap.value; E.mMat.uniforms.uHasMap.value = mm.uHasMap.value;
      if (E.eMat.uniforms.uSunPos) {   // SKY-096: the Sun far away along the real direction; the 2K maps once the Earth is big on screen
        const eu = E.eMat.uniforms, mu = E.mMat.uniforms, tx = engine.textures || {};
        eu.uSunPos.value.set(-ew.x / el, -ew.y / el, -ew.z / el).multiplyScalar(1e6); mu.uSunPos.value.copy(eu.uSunPos.value);
        E.eMat.userData.atmo && (E.eMat.userData.atmo.uniforms.uSunPos.value.copy(eu.uSunPos.value));
        if (f.camDist < 120 && engine.ensureOrbitTextures) { engine.ensureOrbitTextures("Earth"); if (f.camDist < 40) engine.ensureOrbitTextures("Moon"); }
        const hd = tx.earth_map_hd; if (hd) { eu.uMap.value = hd; eu.uHasMap.value = 1; }
        const nt = tx.earth_night_hd || null, br = tx.earth_brc_hd || null;
        if (eu.uNight.value !== nt) { eu.uNight.value = nt; eu.uHasNight.value = nt ? 1 : 0; }
        if (eu.uBrc.value !== br) { eu.uBrc.value = br; eu.uHasBrc.value = br ? 1 : 0; }
        const mh = tx.moon_map_hd, mn = tx.moon_nrm_hd || null; if (mh) { mu.uMap.value = mh; mu.uHasMap.value = 1; }
        if (mu.uNrm.value !== mn) { mu.uNrm.value = mn; mu.uHasNrm.value = mn ? 1 : 0; }
        eu.uTime.value = mu.uTime.value = performance.now() / 1000;
        eu.uDetail.value = Math.max(0, Math.min(1, (60 - f.camDist) / 50));
      } else {
        E.eMat.uniforms.uSunDir.value.set(-ew.x / el, -ew.y / el, -ew.z / el);
        E.mMat.uniforms.uSunDir.value.copy(E.eMat.uniforms.uSunDir.value);
      }
      E.eMat.uniforms.uFade.value = fade; E.mMat.uniforms.uFade.value = fade;
      const mv = f.moon, mx = mv[0], my = mv[2], mz = -mv[1];
      const ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1, d = ml * SS.KM_PER_AU * E.kmRf;
      E.mMesh.position.set((mx / ml) * d, (my / ml) * d, (mz / ml) * d);
      E.dPos[3] = E.mMesh.position.x; E.dPos[4] = E.mMesh.position.y; E.dPos[5] = E.mMesh.position.z;
      const far = f.camDist > 70 ? 6 : 0;
      E.dSz[0] = far; E.dSz[1] = far ? 5 : 0;
      E.dGeo.attributes.position.needsUpdate = true; E.dGeo.attributes.aSize.needsUpdate = true;
      L.wpos[3] = E.dPos[3]; L.wpos[4] = E.dPos[4]; L.wpos[5] = E.dPos[5];
      // zone labels: a point on each ring (rotated with Earth's axis), and L1 / L2 on the Sun–Earth line
      for (let z = 0; z < E.zRings.length; z++) {
        const zr = E.zRings[z], k = E.zIdx[zr.id];
        if (k === undefined) continue;
        E.v.set(zr.R * Math.cos(0.7), 0, -zr.R * Math.sin(0.7)).applyEuler(zr.holder.rotation).applyQuaternion(E.eOrient.quaternion);
        L.wpos[k * 3] = E.v.x; L.wpos[k * 3 + 1] = E.v.y; L.wpos[k * 3 + 2] = E.v.z;
      }
      ["L1", "L2"].forEach((id, j) => {
        const r = E.lKm[id] * E.kmRf, k = E.zIdx[id];
        const x = (ew.x / el) * r, y = (ew.y / el) * r, z = (ew.z / el) * r;
        E.lPos[j * 3] = x; E.lPos[j * 3 + 1] = y; E.lPos[j * 3 + 2] = z;
        if (k !== undefined) { L.wpos[k * 3] = x; L.wpos[k * 3 + 1] = y; L.wpos[k * 3 + 2] = z; }
      });
      E.lGeo.attributes.position.needsUpdate = true;
      const ring = E.mring;
      ring.scale.setScalar(d);
      T.a.set(f.moonN[0], f.moonN[2], -f.moonN[1]).normalize();
      ring.quaternion.setFromUnitVectors(T.up, T.a);
    }
  }
  function uniProject(S, U, f, lv, cw, ch) {
    const out = U.out;
    out.level = lv;
    U.cw = cw; U.ch = ch;
    let n = 0;
    if (lv === "solar") {
      out.src = null;
      const e = S.screenById.Earth, o = out.items[0];
      o.id = "you"; o.k = 0; o.x = e.x; o.y = e.y; o.vis = !!e.vis; o.you = true; o.kind = "you";
      n = 1;
    } else {
      const L = U.levels[lv];
      if (L && L.wpos) {
        const items = L.items, wp = L.wpos, m = Math.min(items.length, UNI_ITEMS_CAP);
        while (out.items.length < m) out.items.push({ id: "", k: -1, x: 0, y: 0, vis: false, you: false, kind: "" });
        out.src = items;   // the overlay and the hit test index into this array (it stays valid if the level is rebuilt later)
        const xm = L.xfOn ? L.group.matrixWorld.elements : null;   // SKY-065: labels follow the expanded / turned level
        for (let k = 0; k < m; k++) {
          const o = out.items[n++], it = items[k];
          if (xm) {
            const x = wp[k * 3], y = wp[k * 3 + 1], z = wp[k * 3 + 2];
            sysProject(S, S.cam, xm[0] * x + xm[4] * y + xm[8] * z + xm[12], xm[1] * x + xm[5] * y + xm[9] * z + xm[13], xm[2] * x + xm[6] * y + xm[10] * z + xm[14], cw, ch, o);
          } else sysProject(S, S.cam, wp[k * 3], wp[k * 3 + 1], wp[k * 3 + 2], cw, ch, o);
          o.id = it.id; o.k = k; o.you = !!it.you; o.kind = it.kind;
        }
      }
    }
    out.n = n;
  }

  function renderSystem(THREE, p, cw, ch) {
    const S = engine.system, f = p.sysFrame, SS = global.SkySolarSystem;
    if (!S || !f || !SS) { engine.renderer.clear(); return; }
    const T = S.T, cam = S.cam, f3 = S.f3;
    ensureHip7(THREE);
    const scale = f.scale;
    S.lastScale = scale;
    if (S.gridScale !== scale) sysBuildGrid(SS, S, scale);
    for (let i = 0; i < S.orbits.length; i++) {
      const o = S.orbits[i];
      if (o.ready && o.scale !== scale) sysRemapOrbit(SS, o, scale);
    }
    const ts = p.ts || 0;
    const dt = S.lastTs ? Math.min(0.1, Math.max(0, (ts - S.lastTs) / 1000)) : 0;
    S.lastTs = ts;

    // world positions of the Sun and planets
    const bs = S.byBody;
    bs.Sun.world.set(0, 0, 0);
    const dk = f.deep && f.deep.orbit ? f.deep.orbit : 1;   // SKY-062: orbits widen as the Sun loses mass
    for (let i = 0; i < SS.ORBITERS.length; i++) {
      const id = SS.ORBITERS[i], pp = f.pos[id];
      SS.mapEclToWorld(scale, pp[0] * dk, pp[1] * dk, pp[2] * dk, f3, 0);
      bs[id].world.set(f3[0], f3[1], f3[2]);
    }

    // focus target (the Moon uses last frame's position: its offset depends on the camera)
    const fid = f.focusId || "Sun";
    // SKY-076: a free point to look at (Nhập vai stands at a body and looks around from there)
    const tgt = f.focusAt ? (S.focusAtV || (S.focusAtV = new THREE.Vector3())).set(f.focusAt[0], f.focusAt[1], f.focusAt[2])
      : f.focusMoon && S.moonMeshes[f.focusMoon] ? S.moonMeshes[f.focusMoon].position
      : fid === "Moon" ? S.moonWorld : (bs[fid] ? bs[fid].world : bs.Sun.world);
    const fkey = fid + (f.focusMoon || "");
    if (fkey !== S.focusId) {
      S.focusId = fkey;
      if (f.snapFocus) { S.focus.copy(tgt); S.focusSnapAt = 0; }
      else S.focusSnapAt = ts + 700;
    }
    if (f.snapFocus) { S.focus.copy(tgt); S.focusSnapAt = 0; }
    if (S.uni === undefined) { try { S.uni = initUniverse(THREE, S); } catch (e) { S.uni = null; } }
    const U = S.uni || null;
    const lv = U && f.level ? f.level : "solar";   // universe map level (orrery stays the default)
    if (lv !== "solar") S.focus.set(0, 0, 0);
    else if (ts < S.focusSnapAt) S.focus.lerp(tgt, 1 - Math.exp(-dt * 6));
    else S.focus.copy(tgt);

    // camera
    const camDist = f.camDist, latR = f.camLat * DEG, lonR = f.camLon * DEG;
    cam.fov = 50; cam.aspect = cw / ch;
    // SKY-096: a deep zoom brings the camera within a few hundredths of a unit of a planet's surface
    cam.near = f.focusMoon ? Math.max(0.000002, camDist * 0.08) : camDist >= 5 ? camDist * 0.004 : Math.max(0.0004, Math.min(0.02, camDist * 0.12)); cam.far = f.motion && f.motion.on && f.motion.trackWorld ? Math.max(4000, 1.2 * f.motion.trackWorld + camDist) : 4000;
    {   // SKY-045: the focus sits in the middle of the part of the screen no card or sheet covers (fraction of the height)
      const vs = Math.max(0, Math.min(0.4, f.viewShift || 0)), hx = Math.max(-0.3, Math.min(0.3, f.viewShiftX || 0));   // SKY-099: side panels shift it sideways
      const px = f.panX || 0, py = f.panY || 0;   // SKY-170: moved by hand
      if (vs > 0.002 || Math.abs(hx) > 0.002 || px || py) cam.setViewOffset(cw, ch, Math.round(-(hx + px) * cw), Math.round((vs - py) * ch), cw, ch);
      else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    }
    cam.updateProjectionMatrix();
    const cl = Math.cos(latR);
    cam.position.set(S.focus.x + camDist * cl * Math.sin(lonR), S.focus.y + camDist * Math.sin(latR), S.focus.z + camDist * cl * Math.cos(lonR));
    cam.up.set(0, 1, 0);
    if (f.up) {   // rolled camera (level change / plane alignment); fall back to Y when looking along it
      T.a.set(f.up[0], f.up[1], f.up[2]).normalize();
      T.b.set(S.focus.x - cam.position.x, S.focus.y - cam.position.y, S.focus.z - cam.position.z).normalize();
      if (T.c.crossVectors(T.a, T.b).length() > 0.05) cam.up.copy(T.a);
    }
    cam.lookAt(S.focus);
    cam.updateMatrixWorld();
    cam.getWorldDirection(T.d);
    S.celestialRoot.position.copy(cam.position);
    {
      const bd = lv === "solar" || lv === "earth" || lv === "neigh";   // outside the galaxy there is no sky backdrop
      S.celestialRoot.visible = bd;
      if (bd && U) S.celestialRoot.quaternion.copy(lv === "neigh" ? U.galQuat : U.eclQuat);
    }
    S.celestialRoot.updateMatrixWorld(true);

    // Moon: fixed pixel offset from Earth along the real geocentric direction
    const wpp = (2 * Math.tan(25 * DEG)) / ch;
    const lockD = f.lockDist > 0 ? f.lockDist : 0;
    const earth = bs.Earth;
    {
      const mv = f.moon;
      const mx = mv[0], my = mv[2], mz = -mv[1];
      const ml = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
      const off = (earth.pxR * f.gain + 9) * wpp * Math.max(earth.world.distanceTo(cam.position), lockD);
      S.moonOff = off;
      bs.Moon.world.set(earth.world.x + (mx / ml) * off, earth.world.y + (my / ml) * off, earth.world.z + (mz / ml) * off);
      S.moonWorld.copy(bs.Moon.world);
    }

    // sizes, visibility
    for (let i = 0; i < S.bodies.length; i++) {
      const b = S.bodies[i];
      let vis = !!f.vis[b.id];
      if (b.id === "Moon") vis = vis && !!f.vis.Earth;
      b.group.visible = vis;
      b.group.position.copy(b.world);
      // SKY-096: closer than lockD the body stops shrinking with distance and becomes a globe the camera flies up to
      let bsz = b.pxR * f.gain * wpp * Math.max(b.world.distanceTo(cam.position), lockD);
      if (f.deep) {   // SKY-062: the Sun's real size once it outgrows its symbol; planets grow from the disc
        if (b.id === "Sun") {
          bsz = Math.max(bsz * (f.deep.sunPx || 1), SS.mapRadius(scale, f.deep.sunAU || 0));
          const tn = f.deep.sunRGB; if (tn) b.mat.uniforms.uTint.value.setRGB(tn[0], tn[1], tn[2]);
        } else if (f.deep.grow && f.deep.grow[b.id] != null) bsz *= Math.max(0.05, f.deep.grow[b.id]);
      } else if (b.id === "Sun" && b.mat.uniforms.uTint.value.r !== 1) b.mat.uniforms.uTint.value.setRGB(1, 1, 1);
      if (b.id === "Sun") S.sunWorldR = bsz;
      b.group.scale.setScalar(bsz);
      if (b.dot) {
        const tiny = !f.deep && bsz / (wpp * Math.max(1e-9, b.world.distanceTo(cam.position))) < 6;
        b.dot.visible = tiny; b.orient.visible = !tiny; if (b.atmo && tiny) b.atmo.visible = false;
      }
      if (b.axis) {   // SKY-040: axes of the bodies the frame asks for; at least ~22 px long on screen (44 px for the selected one)
        const ad = f.axes && f.axes[b.id];
        // SKY-096: a body drawn as a globe (deep zoom) shows its axes only with ⟂ Trục on "all": a line across the face hides it
        const pxB = bsz / (wpp * Math.max(1e-9, b.world.distanceTo(cam.position)));
        const on = !!ad && vis && lv === "solar";
        b.axis.root.visible = on && pxB <= 60 && !!f.axisCone;   // the overlay draws the axis; GL only the millennia cone   // SKY-103: on a globe only the overlay draws them, outside the disc
        b.axis.want = on;
        if (on) {
          const k = ad.spin.join(",") + "|" + ad.prec.join(",");
          if (b.axis.key !== k) { b.axis.key = k; sysSetAxis(b.axis, ad.spin, ad.prec); }
          // the selected body's axes are drawn long enough to read; SKY-060: the others (⟂ Axes on) are short spin ticks,
          // no precession axis or cone (every planet's is within a few degrees of the ecliptic pole: nine parallel dashes say nothing)
          const big = b.id === f.axisLabel, minPx = big ? 44 : 15;
          b.axis.precL.visible = big;
          b.axis.cone.material.visible = big;
          b.axis.root.scale.setScalar(Math.max(big ? 2.2 : 1.6, minPx / Math.max(1, b.pxR * f.gain)) * (b.id === "Saturn" ? 1.25 : 1));
        }
      }
    }
    {
      let sg = 2 * 26 * f.gain * wpp * cam.position.length();
      if (f.deep) { sg = Math.max(sg * (f.deep.sunPx || 1), (S.sunWorldR || 0) * 2.6); const tn = f.deep.sunRGB; if (tn) S.sunGlow.material.color.setRGB(tn[0], tn[1], tn[2]); }
      else if (S.sunGlow.material.color.r !== 1 || S.sunGlow.material.color.b !== 1) S.sunGlow.material.color.setRGB(1, 1, 1);
      S.sunGlow.scale.set(sg, sg, 1);
      S.sunGlow.visible = !!f.vis.Sun;
      sysDeepLayers(THREE, SS, S, f, scale, dt, lv === "solar");
    }
    {
      const mr = S.moonRing;
      mr.position.copy(earth.world);
      mr.scale.setScalar(S.moonOff);
      T.a.set(f.moonN[0], f.moonN[2], -f.moonN[1]).normalize();
      mr.quaternion.setFromUnitVectors(T.up, T.a);
      mr.visible = !!f.show.orbits && !!f.vis.Earth;
    }

    // orientation basis (EQJ -> world), refreshed when the sampler resamples
    if (f.basisSeq !== S.basisSeq) {
      for (let i = 0; i < S.bodies.length; i++) {
        const b = S.bodies[i], fb = f.bases[b.id];
        if (!fb) continue;
        SS.eqjToWorld(fb.Q[0], fb.Q[1], fb.Q[2], f3, 0); T.a.set(f3[0], f3[1], f3[2]);
        SS.eqjToWorld(fb.P[0], fb.P[1], fb.P[2], f3, 0); T.b.set(f3[0], f3[1], f3[2]);
        SS.eqjToWorld(fb.PQ[0], fb.PQ[1], fb.PQ[2], f3, 0); T.c.set(-f3[0], -f3[1], -f3[2]);
        T.m4.makeBasis(T.a, T.b, T.c);
        b.orient.quaternion.setFromRotationMatrix(T.m4);
      }
      S.basisSeq = f.basisSeq;
    }
    const RT = global.SkyOrbitRealtime;
    for (let i = 0; i < S.bodies.length; i++) {
      const b = S.bodies[i];
      const w = f.W[b.id];
      if (w !== undefined) b.spin.rotation.y = (w + ((RT && RT.TEX_LON0 && RT.TEX_LON0[b.id]) || 0)) * DEG;
      if (f.spin && f.spin.id === b.id) { S.spinId = b.id; if (f.spin.rad != null) b.spin.rotation.y = f.spin.rad; }
    }
    sysBodyLooks(S, f, cam, wpp, ts);
    {
      const fb = lv === "solar" ? bs[fid] : null;
      const px = fb && fb.group.visible ? fb.group.scale.x / (wpp * Math.max(1e-9, fb.world.distanceTo(cam.position))) : 0;
      S.skyUniforms.uExposure.value = SYS_SKY_EXPOSURE * (1 - 0.86 * Math.max(0, Math.min(1, (px - 30) / 120)));
      // SKY-112: looking closely at a body, the guide lines and region names give way to it (saved choices are kept)
      S.closeUp = px >= 24; S.aux.closeUp = S.closeUp;
    }

    // orbits and grid. SKY-040: the lines fade per fragment (SYS_FADE_GLSL); the whole-view elevation below only decides
    // whether the AU ring labels are worth drawing
    let ef = 1;
    {
      const pn = f.planeN || S.pn, dx = cam.position.x - S.focus.x, dy = cam.position.y - S.focus.y, dz = cam.position.z - S.focus.z;
      const dl = Math.hypot(dx, dy, dz) || 1, el = Math.asin(Math.min(1, Math.abs(dx * pn[0] + dy * pn[1] + dz * pn[2]) / dl)) / DEG;
      if (!f.edgeView && SS.edgeOnFade) ef = SS.edgeOnFade(el);
      S.edgeFade = ef; S.aux.edgeFade = ef;
    }
    for (let i = 0; i < S.orbits.length; i++) {
      const o = S.orbits[i], u = o.mat.uniforms;
      o.line.visible = o.ready && !!f.show.orbits && !!f.vis[o.id] && (o.id !== "Pluto" || f.selectedId === "Pluto" || f.focusId === "Pluto");
      if (o.ready) {   // SKY-062: widened orbit, drawn at the ratio of the mapped radii at its mean distance
        if (!o.aAU) { let sr = 0; for (let k = 0; k < SS.ORBIT_N; k++) sr += Math.hypot(o.raw[k * 3], o.raw[k * 3 + 1], o.raw[k * 3 + 2]); o.aAU = sr / SS.ORBIT_N || 1; }
        const kk = dk !== 1 ? SS.mapRadius(scale, o.aAU * dk) / Math.max(1e-9, SS.mapRadius(scale, o.aAU)) : 1;
        if (o.line.scale.x !== kk) o.line.scale.setScalar(kk);
      }
      u.uHead.value = f.heads[o.id] || 0;
      u.uDir.value = f.trailDir;
      u.uTrail.value = f.show.trails ? 1 : 0;
      u.uAlpha.value = o.id === f.selectedId ? 0.7 : o.base;
      u.uDim.value = S.closeUp ? 0.25 : 1;
    }
    S.nfU.camDist.value = camDist;
    S.nfU.edgeOn.value = f.edgeView ? 0 : 1;
    { const pn = f.planeN || S.pn; S.nfU.planeN.value.set(pn[0], pn[1], pn[2]).normalize(); }
    S.grid.visible = !!f.show.grid;
    if (S.zones) {
      if (S.zoneScale !== scale) sysRemapZones(SS, S, scale);
      const zOn = lv === "solar" && !!f.show.orbits;
      S.zones.belt.pts.visible = zOn;
      S.zones.kuiper.pts.visible = zOn && scale !== "inner";
      S.zones.helio.visible = zOn && scale !== "inner";
      S.zones.oort.pts.visible = zOn && scale === "log";
      if (zOn) sysSmallBodiesFrame(SS, S, f, scale, ch);
      if (S.aux.small) S.aux.small.on = zOn;
    }
    if (S.worlds) S.worlds.frame({ on: lv === "solar" && !!f.show.comets, scale, simMs: Number.isFinite(f.simMs) ? f.simMs : Date.now(), cam, cw, ch, dpr: engine.renderer.getPixelRatio(), coarse: S.coarse, selected: f.worldSel, ts });   // SKY-237
    if (S.tno) {
      // beyond 34 AU: only the log scale frames them; the dots follow the simulation clock
      if (S.tnoScale !== scale) sysRemapTno(SS, S, scale);
      const tOn = lv === "solar" && !!f.show.orbits && scale === "log";
      const T = global.SkyTno, ms = Number.isFinite(f.simMs) ? f.simMs : Date.now();
      S.tno.forEach((t) => {
        t.line.visible = tOn && f.tnoSel === t.id; t.dot.visible = tOn;   // SKY-106: a dwarf planet's orbit when it is picked
        if (!tOn || !T) return;
        T.helioEcl(t.id, ms, t.eclNow);
        SS.mapEclToWorld(scale, t.eclNow[0], t.eclNow[1], t.eclNow[2], t.w, 0);
        t.dGeo.attributes.position.array.set(t.w);
        t.dGeo.attributes.position.needsUpdate = true;
      });
    }
    {
      const M = f.motion, on = !!(M && M.on) && lv === "solar" && f.scale === "true";
      if (on && (M.seq !== S.motSeq || !S.motOn)) { sysBuildMotion(SS, S, f, M); S.motSeq = M.seq; }
      if (on !== S.motOn || on) { for (let i = 0; i < S.motLines.length; i++) S.motLines[i].visible = on && !!S.motLines[i].userData.ok && !!f.vis[SS.ORBITERS[i] || "Sun"]; }
      if (on) { const pr = engine.renderer.getPixelRatio(); S.motRes.value.set(cw * pr, ch * pr); S.motWidth.value = 2.5 * pr; }
      S.motOn = on;
    }
    {
      const pn = f.planeN, sp = S.pn;
      if (pn && (Math.abs(pn[0] - sp[0]) + Math.abs(pn[1] - sp[1]) + Math.abs(pn[2] - sp[2]) > 1e-9)) {
        sp[0] = pn[0]; sp[1] = pn[1]; sp[2] = pn[2];
        S.grid.quaternion.setFromUnitVectors(T.up, T.n.set(sp[0], sp[1], sp[2]).normalize());
      } else if (!pn && (sp[0] !== 0 || sp[1] !== 1 || sp[2] !== 0)) { sp[0] = 0; sp[1] = 1; sp[2] = 0; S.grid.quaternion.set(0, 0, 0, 1); }
      const dv = !!f.drop && !!f.show.grid && lv === "solar" && !S.closeUp;
      if (dv) {
        const dp = S.dropPos;
        for (let i = 0; i < SS.ORBITERS.length; i++) {
          const id = SS.ORBITERS[i], w = bs[id].world, o = i * 6;
          if (!f.vis[id]) { dp[o] = dp[o + 3] = 0; dp[o + 1] = dp[o + 4] = 0; dp[o + 2] = dp[o + 5] = 0; continue; }
          const h = w.x * sp[0] + w.y * sp[1] + w.z * sp[2];
          dp[o] = w.x; dp[o + 1] = w.y; dp[o + 2] = w.z;
          dp[o + 3] = w.x - h * sp[0]; dp[o + 4] = w.y - h * sp[1]; dp[o + 5] = w.z - h * sp[2];
        }
        S.dropGeo.attributes.position.needsUpdate = true;
      }
      S.drop.visible = dv;
    }

    // universe levels: the orrery is hidden, the level group is shown
    if (lv !== "solar") {
      for (let i = 0; i < S.bodies.length; i++) S.bodies[i].group.visible = false;
      S.sunGlow.visible = false; S.moonRing.visible = false; S.grid.visible = false;
      for (let i = 0; i < S.orbits.length; i++) S.orbits[i].line.visible = false;
      for (let i = 0; i < S.motLines.length; i++) S.motLines[i].visible = false;
    }

    // pixel-ratio cap (engine.resize resets it, so re-apply every frame)
    const cap = engine.isSoftwareGL ? 1 : (S.coarse ? 1.5 : 2);
    const maxPr = Math.min(engine.dpr, cap);
    if (engine.renderer.getPixelRatio() > maxPr) engine.renderer.setPixelRatio(maxPr);
    adaptPixelRatio(maxPr);
    engine.orbPerfActive = true;
    S.deepStarMat.uniforms.uDpr.value = engine.renderer.getPixelRatio();
    if (U) {
      U.root.visible = lv !== "solar";
      if (lv !== "solar") { try { uniFrame(THREE, S, U, f, lv, SS); } catch (e) { U.failed = lv; U.failMsg = String(e && e.message || e); U.root.visible = false; } }
    }

    if (S.craft) {
      try { S.craftList = Array.isArray(f.craft) && f.craft.length ? f.craft : null; craftLayerUpdate(THREE, S.craft, S.craftList, null, null); }
      catch (e) { S.craft.pts.visible = false; S.craft.out.n = 0; S.craftList = null; }
    }
    engine.renderer.render(S.scene, cam);
    if (global.SkyRadarHud && global.SkyRadarHud.syncNow) global.SkyRadarHud.syncNow("system3d");
    if (S.craft && S.craftList) { try { craftLayerProject(THREE, S.craft, S.craftList, cam, cw, ch, 0); } catch (e) { S.craft.out.n = 0; } }
    else if (S.craft) S.craft.out.n = 0;

    // screen positions (CSS px) for the 2D overlay and picking
    for (let i = 0; i < S.bodies.length; i++) {
      const b = S.bodies[i], e = S.screen[i];
      sysProject(S, cam, b.world.x, b.world.y, b.world.z, cw, ch, e);
      e.vis = e.vis && b.group.visible;
      e.r = b.group.scale.x / (wpp * Math.max(1e-9, b.world.distanceTo(cam.position)));   // SKY-096: the drawn radius (a globe in a deep zoom)
    }
    {   // SKY-103: the discs that hide overlay labels and dots behind them
      const occ = S.aux.occ || (S.aux.occ = []);
      let m = 0;
      if (lv === "solar") for (let i = 0; i < S.screen.length; i++) {
        const e = S.screen[i];
        if (e.vis && e.r > 24) { const q = occ[m] || (occ[m] = {}); q.id = e.id; q.x = e.x; q.y = e.y; q.r = e.r; q.depth = e.depth; m++; }
      }
      const UE = lv === "earth" && U && U.root.visible && U.levels && U.levels.earth && U.levels.earth.earth;
      if (UE) {
        const ws = UE.ws || (UE.ws = new THREE.Vector3()), wc = UE.wc || (UE.wc = new THREE.Vector3());
        UE.eOrient.getWorldPosition(wc); UE.eOrient.getWorldScale(ws);
        const q = occ[m] || (occ[m] = {});
        sysProject(S, cam, wc.x, wc.y, wc.z, cw, ch, q);
        q.id = "Earth"; q.r = (UE.RE * ws.x) / (wpp * Math.max(1e-9, wc.distanceTo(cam.position)));
        if (q.vis && q.r > 24) m++;
      }
      occ.length = m;
    }
    {   // SKY-040: screen tips of the labelled body's spin axis (north) and precession axis
      const ax = S.aux.axis || (S.aux.axis = { id: "", s: { x: 0, y: 0, vis: false }, p: { x: 0, y: 0, vis: false } });
      const aid = f.axisLabel || "", ab = aid ? bs[aid] : null, ad = aid && f.axes ? f.axes[aid] : null;
      ax.id = aid;
      if (ab && ad && ab.axis && ab.axis.want) {
        const L = sysAxisLen(ab, cam, wpp), w = ab.world;
        sysProject(S, cam, w.x + ad.spin[0] * L, w.y + ad.spin[1] * L, w.z + ad.spin[2] * L, cw, ch, ax.s);
        sysProject(S, cam, w.x + ad.prec[0] * 1.3 * L, w.y + ad.prec[1] * 1.3 * L, w.z + ad.prec[2] * 1.3 * L, cw, ch, ax.p);
      } else { ax.s.vis = false; ax.p.vis = false; }
      // SKY-045: screen ends of every drawn axis (the overlay strokes them thicker than a 1 px GL line)
      const list = S.aux.axes || (S.aux.axes = []);
      let n = 0;
      for (let i = 0; i < S.bodies.length; i++) {
        const b = S.bodies[i], d2 = f.axes && f.axes[b.id];
        if (!b.axis || !b.axis.want || !d2) continue;
        const o = list[n] || (list[n] = { id: "", c: {}, n: {}, s: {}, p1: {}, p2: {}, ns: {}, ss: {} });
        const L = sysAxisLen(b, cam, wpp), w = b.world, R = b.group.scale.x;
        o.id = b.id;
        sysProject(S, cam, w.x + d2.spin[0] * R, w.y + d2.spin[1] * R, w.z + d2.spin[2] * R, cw, ch, o.ns);
        sysProject(S, cam, w.x - d2.spin[0] * R, w.y - d2.spin[1] * R, w.z - d2.spin[2] * R, cw, ch, o.ss);
        sysProject(S, cam, w.x, w.y, w.z, cw, ch, o.c);
        sysProject(S, cam, w.x + d2.spin[0] * L, w.y + d2.spin[1] * L, w.z + d2.spin[2] * L, cw, ch, o.n);
        sysProject(S, cam, w.x - d2.spin[0] * L, w.y - d2.spin[1] * L, w.z - d2.spin[2] * L, cw, ch, o.s);
        sysProject(S, cam, w.x + d2.prec[0] * 1.3 * L, w.y + d2.prec[1] * 1.3 * L, w.z + d2.prec[2] * 1.3 * L, cw, ch, o.p1);
        sysProject(S, cam, w.x - d2.prec[0] * 1.3 * L, w.y - d2.prec[1] * 1.3 * L, w.z - d2.prec[2] * 1.3 * L, cw, ch, o.p2);
        n++;
      }
      // SKY-046: zooming in on the Earth lands in the Earth–Moon view, which draws its own Earth; its axes go on that Earth
      const UE = lv === "earth" && U && U.root.visible && U.levels && U.levels.earth && U.levels.earth.earth, dE = f.axes && f.axes.Earth;
      if (UE && dE) {
        const ws = UE.ws || (UE.ws = new THREE.Vector3()), wc = UE.wc || (UE.wc = new THREE.Vector3());
        UE.eOrient.getWorldPosition(wc); UE.eOrient.getWorldScale(ws);
        const R = UE.RE * ws.x, dw = wc.distanceTo(cam.position);
        const L = R / (wpp * dw) > 60 ? R + 40 * wpp * dw : Math.max(R * 2.2, 48 * wpp * dw);
        const o = list[n] || (list[n] = { id: "", c: {}, n: {}, s: {}, p1: {}, p2: {}, ns: {}, ss: {} });
        o.id = "Earth";
        sysProject(S, cam, wc.x + dE.spin[0] * R, wc.y + dE.spin[1] * R, wc.z + dE.spin[2] * R, cw, ch, o.ns);
        sysProject(S, cam, wc.x - dE.spin[0] * R, wc.y - dE.spin[1] * R, wc.z - dE.spin[2] * R, cw, ch, o.ss);
        sysProject(S, cam, wc.x, wc.y, wc.z, cw, ch, o.c);
        sysProject(S, cam, wc.x + dE.spin[0] * L, wc.y + dE.spin[1] * L, wc.z + dE.spin[2] * L, cw, ch, o.n);
        sysProject(S, cam, wc.x - dE.spin[0] * L, wc.y - dE.spin[1] * L, wc.z - dE.spin[2] * L, cw, ch, o.s);
        sysProject(S, cam, wc.x + dE.prec[0] * 1.3 * L, wc.y + dE.prec[1] * 1.3 * L, wc.z + dE.prec[2] * 1.3 * L, cw, ch, o.p1);
        sysProject(S, cam, wc.x - dE.prec[0] * 1.3 * L, wc.y - dE.prec[1] * 1.3 * L, wc.z - dE.prec[2] * 1.3 * L, cw, ch, o.p2);
        n++;
        // SKY-056: name them here too (zoomed in, these are the only axes on screen)
        ax.id = "Earth";
        ax.s.x = o.n.x; ax.s.y = o.n.y; ax.s.vis = o.n.vis; ax.s.depth = o.n.depth;
        ax.p.x = o.p1.x; ax.p.y = o.p1.y; ax.p.vis = o.p1.vis; ax.p.depth = o.p1.depth;
      }
      list.length = n;
    }
    {   // SKY-056: the major moons of the focused/selected planet, spaced like the Moon (pixel offsets) along their real directions
      const mo = S.aux.moons || (S.aux.moons = { parent: "", exact: false, n: 0, list: [] });
      mo.n = 0; mo.parent = "";
      for (const k in S.moonMeshes) S.moonMeshes[k].visible = false;
      const jup = S.byBody.Jupiter && S.byBody.Jupiter.mat.uniforms.uShadow;
      if (jup) for (let i = 0; i < 4; i++) jup.value[i].set(0, 0, 0, 0);
      if (lv === "solar") sysAstMesh(THREE, SS, S, f, scale);
      const fm = f.moons, pb = fm && fm.parent ? bs[fm.parent] : null;
      if (pb && lv === "solar" && pb.group.visible && fm.list && fm.list.length) {
        let base = (pb.pxR * f.gain * (/Saturn|Uranus|Neptune/.test(pb.id) ? 2.3 : 1.3) + 13) * wpp * Math.max(pb.world.distanceTo(cam.position), lockD);
        if (pb.id === "Pluto") base = Math.max(base, pb.group.scale.x * 2.5);   // SKY-159: Charon (half its size) never touches the disc
        const w = pb.world;
        const dPl = w.distanceTo(cam.position), pe = S.screenById[pb.id], RN = 40;
        const SM = global.SkyMoons;
        mo.parent = pb.id; mo.exact = fm.list.every((m) => m.exact);
        for (let i = 0; i < fm.list.length; i++) {
          const m = fm.list[i], o = mo.list[i] || (mo.list[i] = { id: "", x: 0, y: 0, vis: false, behind: false, ring: new Float32Array(RN * 2), rd: new Float32Array(RN), rn: 0 });
          const l = Math.hypot(m.x, m.y, m.z) || 1, r = base * m.k;
          const wx = w.x + (m.x / l) * r, wy = w.y + (m.z / l) * r, wz = w.z - (m.y / l) * r;
          o.id = m.id;
          o.major = m.major;
          // SKY-236: the many small moons are dots until chosen, or close enough to have a face
          const chosen = m.id === f.focusMoon;
          const seen = m.major || chosen || pb.group.scale.x * m.rKm / (SM.PARENT_KM[pb.id] * wpp * Math.max(1e-9, Math.hypot(wx - cam.position.x, wy - cam.position.y, wz - cam.position.z))) >= 2;
          const globe = seen ? sysMoonMesh(THREE, S, f, pb, m, wx, wy, wz, cam, wpp, ts) : null;
          o.r = globe ? globe.scale.y / (wpp * Math.max(1e-9, globe.position.distanceTo(cam.position))) : 0;
          sysProject(S, cam, wx, wy, wz, cw, ch, o);
          o.behind = Math.hypot(wx - cam.position.x, wy - cam.position.y, wz - cam.position.z) > dPl;
          if (o.behind && pe && Math.hypot(o.x - pe.x, o.y - pe.y) < pe.r + 2) o.vis = false;   // hidden behind the planet's disc
          o.rn = 0;
          if (f.show.orbits && m.n && (m.major || chosen)) {   // each moon's own orbit plane (world = (x, z, -y) of the ecliptic)
            T.a.set(m.n.x, m.n.z, -m.n.y).normalize();
            T.b.set(0, 1, 0); if (Math.abs(T.a.y) > 0.9) T.b.set(1, 0, 0);
            T.c.crossVectors(T.a, T.b).normalize(); T.b.crossVectors(T.c, T.a).normalize();
            const e1x = T.c.x, e1y = T.c.y, e1z = T.c.z, e2x = T.b.x, e2y = T.b.y, e2z = T.b.z;
            const P = S.T.v;
            for (let k = 0; k < RN; k++) {
              const a = (k / RN) * Math.PI * 2, c = Math.cos(a) * r, s2 = Math.sin(a) * r;
              P.set(w.x + c * e1x + s2 * e2x, w.y + c * e1y + s2 * e2y, w.z + c * e1z + s2 * e2z);
              o.rd[k] = (P.x - cam.position.x) * S.T.d.x + (P.y - cam.position.y) * S.T.d.y + (P.z - cam.position.z) * S.T.d.z;   // SKY-103
              P.project(cam);
              if (!(P.z < 1 && P.z > -1)) { o.rn = 0; break; }
              o.ring[k * 2] = (P.x + 1) * 0.5 * cw; o.ring[k * 2 + 1] = (1 - P.y) * 0.5 * ch; o.rn = k + 1;
            }
          }
        }
        mo.n = fm.list.length;
      }
    }
    const sunE = S.screenById.Sun;
    const rings = SS.GRID_AU[scale] || SS.GRID_AU.log;
    const c315 = Math.cos(315 * DEG), s315 = Math.sin(315 * DEG);
    for (let k = 0; k < S.aux.rings.length; k++) {
      const a = S.aux.rings[k], R = SS.mapRadius(scale, rings[k]);
      a.au = rings[k];
      sysProject(S, cam, R * c315, 0, -R * s315, cw, ch, a);
      a.rpx = Math.hypot(a.x - sunE.x, a.y - sunE.y);
      if (S.closeUp) a.vis = false;   // SKY-112
    }
    {
      const R6 = SS.mapRadius(scale, rings[rings.length - 1]) * 1.07;
      sysProject(S, cam, R6, 0, 0, cw, ch, S.aux.gamma);
    }
    if (S.aux.zones) {
      for (let k = 0; k < SYS_ZONES.length; k++) {
        const z = SYS_ZONES[k], a = S.aux.zones[k], R = SS.mapRadius(scale, z.au), an = z.ang * DEG;
        sysProject(S, cam, R * Math.cos(an), 0, -R * Math.sin(an), cw, ch, a);
        const on = S.zones && (k === 0 ? S.zones.belt.pts.visible : k === 1 ? S.zones.kuiper.pts.visible : k === 2 ? S.zones.helio.visible : S.zones.oort.pts.visible);
        a.vis = a.vis && !!on && !S.closeUp;
      }
    }
    sysSmallNamed(SS, S, f, scale, cam, cw, ch);
    if (S.aux.tno && S.tno) {
      for (let k = 0; k < S.tno.length; k++) {
        const t = S.tno[k], a = S.aux.tno[k];
        sysProject(S, cam, t.w[0], t.w[1], t.w[2], cw, ch, a);
        a.vis = a.vis && t.dot.visible;
        a.rAU = Math.hypot(t.eclNow[0], t.eclNow[1], t.eclNow[2]);
      }
    }
    if (U) { try { uniProject(S, U, f, lv, cw, ch); } catch (e) { U.out.n = 0; } }
  }

  /* SKY-120: the moons of the 3D planet view. Earth and Jupiter keep their own distances (their real places are used in
     real time); the others come from SkyMoons, the distance compressed as d0 * (a / a0)^0.45 and the size to scale. */
  const ORBIT_FIXED_MOONS = {
    Earth:   [{ id: "Moon", dist: 2.35, r: 0.145, speed: 0.14, tilt: 0.09, phase0: 0.4, tex: "moon", base: "#DDDAD0" }],
    Jupiter: [{ id: "Io", dist: 1.56, r: 0.055, speed: 0.36, tilt: 0.03, phase0: 0.2, base: "#EAD078" },
              { id: "Europa", dist: 1.92, r: 0.048, speed: 0.26, tilt: -0.04, phase0: 1.9, base: "#DCE6F2" },
              { id: "Ganymede", dist: 2.36, r: 0.072, speed: 0.19, tilt: 0.05, phase0: 3.7, base: "#C8BBA8" },
              { id: "Callisto", dist: 2.86, r: 0.065, speed: 0.13, tilt: -0.03, phase0: 5.1, base: "#A09A92" }],
  };
  const orbitMoonLists = {};
  function orbitMoonList(planet) {
    if (ORBIT_FIXED_MOONS[planet]) return ORBIT_FIXED_MOONS[planet];
    const SM = global.SkyMoons; if (!SM) return [];
    if (orbitMoonLists[planet]) return orbitMoonLists[planet];
    const list = SM.listFor(planet), d0 = planet === "Saturn" ? 2.6 : planet === "Pluto" ? 2.5 : 1.6;   // SKY-159: Charon is half Pluto's size
    return (orbitMoonLists[planet] = list.map((mo, i) => ({
      id: mo.id, base: "#CFCBC2",
      dist: d0 * Math.pow(mo.aKm / list[0].aKm, 0.45),
      r: Math.max(0.03, mo.rKm / SM.PARENT_KM[planet]),
      speed: (mo.retro ? -1 : 1) * Math.max(0.04, 0.34 * Math.sqrt(list[0].periodD / mo.periodD)),
      tilt: 0.02, phase0: 0.8 + i * 2.4, locked: mo.id === "Charon",
    })));
  }

  function configureOrbitMoons(orb, targetId, timeSec, fullLight, sunX, sunY, sunZ, rt) {
    const list = orbitMoonList(targetId);
    for (let i = 0; i < orb.moonMeshes.length; i++) {
      const m = orb.moonMeshes[i];
      const trk = orb.moonTracks[i];
      const sp = moonsShown ? list[i] : null;
      if (!sp) {
        m.visible = false;
        trk.visible = false;
        continue;
      }
      // SKY-120: each moon wears its own look from sky-moons.js; the Moon keeps its photo map
      const ML = global.SkyMoonLooks, own = ML && !sp.tex;
      if (own) {
        const cache = orb.moonLooks || (orb.moonLooks = {});
        m.material = cache[sp.id] || (cache[sp.id] = ML.moonMaterial(global.THREE, sp.id));
      } else m.material = orb.moonMats[i];
      const mat = m.material;
      m.userData.moonId = sp.id;
      const ang = sp.phase0 + timeSec * sp.speed;
      m.visible = true;
      m.scale.setScalar(sp.r);
      const real = rt && rt.moons && rt.moons[i] && orb.cEqj && (targetId === "Earth" || targetId === "Jupiter");
      if (sp.locked) {
        // SKY-159: Charon stays over longitude 0 of the drawn globe and turns its own longitude 0 back to Pluto
        orb.planetRoot.updateMatrixWorld(true);
        orb.spinRoot.getWorldQuaternion(m.quaternion);
        m.position.set(sp.dist, 0, 0).applyQuaternion(m.quaternion);
        m.rotateY(Math.PI);
        trk.quaternion.copy(orb.planetRoot.quaternion);
      } else if (real) {
        // real direction + orbital plane, display radius compressed by (r / mean r)
        const T = rtTmp(global.THREE), C = orb.cEqj, mo = rt.moons[i];
        const ratio = Math.max(0.85, Math.min(1.15, mo.distRatio || 1));
        T.v.set(mo.pos[0], mo.pos[1], mo.pos[2]).applyMatrix3(C).normalize().multiplyScalar(sp.dist * ratio);
        m.position.copy(T.v);
        if (targetId === "Earth" && rt.moonBasis) {
          // tidally locked: the Moon's prime meridian faces Earth (lon 0 -> +X, north -> +Y, east -> -Z)
          const mb = rt.moonBasis, cw = Math.cos(mb.W * DEG), sw = Math.sin(mb.W * DEG);
          T.a.set(mb.Q[0] * cw + mb.PQ[0] * sw, mb.Q[1] * cw + mb.PQ[1] * sw, mb.Q[2] * cw + mb.PQ[2] * sw).applyMatrix3(C);
          T.b.set(mb.P[0], mb.P[1], mb.P[2]).applyMatrix3(C);
          T.c.set(-(-mb.Q[0] * sw + mb.PQ[0] * cw), -(-mb.Q[1] * sw + mb.PQ[1] * cw), -(-mb.Q[2] * sw + mb.PQ[2] * cw)).applyMatrix3(C);
          T.m4.makeBasis(T.a, T.b, T.c);
          m.quaternion.setFromRotationMatrix(T.m4);
        } else {
          m.rotation.set(0, 0, 0);
        }
      } else if (rt && orb.rtQuat && targetId) {
        // stylised orbit placed in the body's real equatorial plane
        m.position.set(sp.dist * Math.cos(ang), sp.dist * Math.sin(ang) * Math.sin(sp.tilt), sp.dist * Math.sin(ang) * Math.cos(sp.tilt)).applyQuaternion(orb.rtQuat);
        m.rotation.set(0, ang + Math.PI * 0.5, 0);
      } else {
        m.position.set(
          sp.dist * Math.cos(ang),
          sp.dist * Math.sin(ang) * Math.sin(sp.tilt),
          sp.dist * Math.sin(ang) * Math.cos(sp.tilt)
        );
        m.rotation.set(0, ang + Math.PI * 0.5, 0);
      }
      if (own) {
        // the look is lit from a point far along the Sun's direction, or from the camera when everything is lit
        if (fullLight > 0.5) mat.uniforms.uSunPos.value.copy(orb.cam.position).multiplyScalar(100);
        else mat.uniforms.uSunPos.value.set(sunX, sunY, sunZ).multiplyScalar(1000);
      } else {
      if (sp.tex && engine.textures[sp.tex]) {
        mat.uniforms.uMap.value = engine.textures[sp.tex];
        mat.uniforms.uHasMap.value = 1.0;
      } else {
        mat.uniforms.uHasMap.value = 0.0;
      }
      mat.uniforms.uBaseColor.value.set(sp.base);
      mat.uniforms.uAmbient.value = fullLight > 0.5 ? 0.96 : 0.18;
      mat.uniforms.uSunDir.value.set(sunX, sunY, sunZ);
      }

      trk.visible = orbitAidsOn;
      trk.scale.setScalar(sp.dist);
      if (real) {
        const T = rtTmp(global.THREE), mo = rt.moons[i];
        T.v.set(mo.normal[0], mo.normal[1], mo.normal[2]).applyMatrix3(orb.cEqj).normalize();
        trk.quaternion.setFromUnitVectors(T.up, T.v);
      } else if (rt && orb.rtQuat && targetId) {
        const T = rtTmp(global.THREE);
        T.q2.setFromAxisAngle(new global.THREE.Vector3(1, 0, 0), sp.tilt);
        trk.quaternion.copy(orb.rtQuat).multiply(T.q2);
      } else {
        trk.rotation.set(sp.tilt, 0, 0);
      }
    }
  }

  /* =================================================================
     ORBIT: per-body look table, FX table, lazily-built per-kind materials
     ================================================================= */
  const ORBIT_KIND_DEFINES = {
    earth:   { SURF_EARTH: 1 },
    moon:    { SURF_ROCKY: 1, MOON: 1 },
    mercury: { SURF_ROCKY: 1 },
    mars:    { SURF_MARS: 1 },
    venus:   { SURF_VENUS: 1 },
    jupiter: { SURF_GIANT: 1, JUPITER: 1 },
    saturn:  { SURF_GIANT: 1, SATURN: 1 },
    neptune: { SURF_ICE: 1, NEPTUNE: 1 },
    uranus:  { SURF_ICE: 1, URANUS: 1 },
    pluto:   { SURF_ROCKY: 1, SMOOTH_ROCK: 1 },   // SKY-159: the map only, no invented craters or grain
  };

  // Measured offline on jupiter_2k.webp (see CREDITS / notes): GRS centre u,v and half-extents (radians)
  const GRS_UV = [0.3518, 0.6200, 0.120, 0.090];

  const BODY_LOOK = {
    Earth:   { kind: "earth",   tilt: 23.44, exp: 1.0, sunI: 1.55, seed: 0.5, base: "#2B74B8", tex: "earth",
               atmo: { day: "#4DB2FF", twi: "#BC490B", int: 1.0, scale: 1.045, inner: 0.73 }, surfAtmo: 1.0 },
    Moon:    { kind: "moon",    tilt: 1.54,  exp: 1.0, sunI: 1.3,  seed: 1.2, base: "#DEDBD2", tex: "moon", surfAtmo: 0 },
    Mercury: { kind: "mercury", tilt: 0.03,  exp: 1.0, sunI: 1.35,  seed: 3.7, base: "#B8C4D4", tex: "mercury", surfAtmo: 0 },
    Mars:    { kind: "mars", sat: 0.78, tint: [0.96, 1.08, 0.8],    tilt: 25.19, exp: 1.0, sunI: 1.4,  seed: 2.4, base: "#DF6A49", tex: "mars",
               atmo: { day: "#E8C9A8", twi: "#7FA0C8", int: 0.45, scale: 1.035, inner: 0.70 }, surfAtmo: 0.35 },
    Venus:   { kind: "venus", sat: 0.72,   tilt: 2.64,  exp: 0.95, sunI: 1.2, seed: 4.5, base: "#F5DFB0", tex: "venus", retro: true,
               atmo: { day: "#FFE8B8", twi: "#FFB070", int: 0.9, scale: 1.05, inner: 0.70 }, surfAtmo: 0.6,
               jet: { amp: 0.03, freq: 1.0, rate: 0.03 } },
    Jupiter: { kind: "jupiter", sat: 1.45, tilt: 3.13,  exp: 0.85, sunI: 1.1,  seed: 6.1, base: "#E6C79C", tex: "jupiter",
               atmo: { day: "#F2D4AA", twi: "#C78F5A", int: 0.30, scale: 1.04, inner: 0.72 }, surfAtmo: 0.3,
               jet: { amp: 0.015, freq: 13, rate: 0.04 } },
    Saturn:  { kind: "saturn", sat: 1.3,  tilt: -26.73, exp: 0.9, sunI: 1.1,  seed: 8.3, base: "#DFC896", tex: "saturn",
               atmo: { day: "#F0DFAC", twi: "#C79A5A", int: 0.28, scale: 1.04, inner: 0.72 }, surfAtmo: 0.3,
               jet: { amp: 0.02, freq: 7, rate: 0.03 } },
    Uranus:  { kind: "uranus",  tilt: -97.77, exp: 1.0, sunI: 1.15,  seed: 9.1, base: "#A8D8E0",
               atmo: { day: "#9FE0E8", twi: "#5A8FA0", int: 0.35, scale: 1.04, inner: 0.72 }, surfAtmo: 0.4,
               jet: { amp: 0.0, freq: 5, rate: 0.02 } },
    Neptune: { kind: "neptune", tilt: 28.32, exp: 0.8, sunI: 1.15,  seed: 9.9, base: "#8DB9D6", tex: "neptune", tint: [0.8, 0.96, 1.0], sat: 0.85,   // pale blue-green, a little bluer than Uranus (Irwin et al. 2024)
               atmo: { day: "#8FC4F0", twi: "#3F6E9E", int: 0.36, scale: 1.04, inner: 0.72 }, surfAtmo: 0.4,
               jet: { amp: 0.02, freq: 6, rate: 0.03 } },
    // SKY-159: the IAU north pole (map top) points below the orbit plane, as the negative tilt of Uranus does; a very thin blue haze on the limb only
    Pluto:   { kind: "pluto",   tilt: -119.6, exp: 1.0, sunI: 0.85, seed: 1.0, base: "#A8937B", surfAtmo: 0,
               atmo: { day: "#6F9BE0", twi: "#35528A", int: 0.14, scale: 1.015, inner: 0.72 } },
  };
  /* a body without an entry is a plain grey ball, never another planet's surface */
  const NEUTRAL_LOOK = { kind: "pluto", tilt: 0, exp: 1.0, sunI: 1.2, seed: 1.0, base: "#8C8C8C", surfAtmo: 0 };

  // FX id -> engine code (value of uFx inside that body's material). Aurora / tail / prom are aux meshes.
  const ORBIT_FX_TABLE = {
    earth_hurricane:       { body: "Earth", code: 1 },
    earth_lightning:       { body: "Earth", code: 2 },
    earth_aurora:          { body: "Earth", code: 3, aurora: { pole: [80.7, -72.7], oval: 67, low: "#36FF7A", high: "#FF4A6A", night: 1.0, int: 1.5 } },
    earth_itcz:            { body: "Earth", code: 4 },
    earth_winter_storm:    { body: "Earth", code: 5 },
    mars_global_dust:      { body: "Mars", code: 1 },
    mars_regional_dust:    { body: "Mars", code: 2 },
    mars_polar_caps:       { body: "Mars", code: 3 },
    mars_arsia_cloud:      { body: "Mars", code: 4 },
    venus_superrotation:   { body: "Venus", code: 1 },
    venus_acid_clouds:     { body: "Venus", code: 2 },
    venus_polar_vortex:    { body: "Venus", code: 3 },
    jupiter_grs:           { body: "Jupiter", code: 1 },
    jupiter_lightning:     { body: "Jupiter", code: 2 },
    jupiter_polar_cyclones:{ body: "Jupiter", code: 3 },
    jupiter_aurora:        { body: "Jupiter", code: 4, aurora: { pole: [80, 200], oval: 75, low: "#B07CFF", high: "#5FD0FF", night: 0.4, int: 1.8 } },
    saturn_hexagon:        { body: "Saturn", code: 1 },
    saturn_white_spot:     { body: "Saturn", code: 2 },
    saturn_aurora:         { body: "Saturn", code: 3, aurora: { pole: [90, 0], oval: 75, low: "#B07CFF", high: "#7FD8FF", night: 0.4, int: 1.8 } },
    neptune_dark_spot:     { body: "Neptune", code: 1 },
    neptune_bright_clouds: { body: "Neptune", code: 2 },
    uranus_polar_cap:      { body: "Uranus", code: 1 },
    moon_impact_flashes:   { body: "Moon", code: 1 },
    mercury_sodium_tail:   { body: "Mercury", code: 1, tail: { color: "#FFB347", scale: [0.85, 8.0, 0.85], int: 1.1 } },
    sun_sunspots:          { body: "Sun", code: 1 },
    sun_flare:             { body: "Sun", code: 2, prom: { rain: 0 } },
    sun_coronal_rain:      { body: "Sun", code: 3, prom: { rain: 1 } },
    earth_live:            { body: "Earth", code: 0, live: true },
    sun_live:              { body: "Sun", code: 0, live: true },
    mars_live:             { body: "Mars", code: 0, live: true },
    moon_live:             { body: "Moon", code: 0, live: true },
    mercury_live:          { body: "Mercury", code: 0, live: true },
    venus_live:            { body: "Venus", code: 0, live: true },
    jupiter_live:          { body: "Jupiter", code: 0, live: true },
    saturn_live:           { body: "Saturn", code: 0, live: true },
    uranus_live:           { body: "Uranus", code: 0, live: true },
    neptune_live:          { body: "Neptune", code: 0, live: true },
    hd189733b_glass_winds: { body: "HD_189733_b", code: 1 },
    wasp76b_iron_rain:     { body: "WASP_76_b", code: 2 },
    cancri55e_lava:        { body: "55_Cancri_e", code: 3 },
    gj436b_hydrogen_tail:  { body: "Gliese_436_b", code: 4, tail: { color: "#7FB8FF", scale: [1.0, 6.0, 1.0], int: 1.0 } },
    proxima_aurora:        { body: "Proxima_b", code: 8, aurora: { pole: [78, 40], oval: 65, low: "#36FF7A", high: "#FF4A6A", night: 1.0, int: 1.8 } },
    trappist1e_storms:     { body: "TRAPPIST_1e", code: 5 },
    kepler452b_storms:     { body: "Kepler_452b", code: 6 },
  };

  // equirect lat/lon (deg) -> object-space unit vector (matches SphereGeometry UVs)
  function latLonToObj(THREE, latDeg, lonDeg, out) {
    const la = latDeg * DEG, lo = lonDeg * DEG;
    return out.set(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
  }

  const _tmpV = { v: null };
  function getOrbitPlanetMaterial(THREE, kind, cache) {   // cache: another scene's own set (uniforms are per scene)
    const store = cache || engine.orbit.planetMats;
    if (store[kind]) return store[kind];
    const OS = global.SkyOrbitShaders;
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null }, uNight: { value: null }, uBrc: { value: null }, uNrm: { value: null }, uRingMap: { value: null },
        uHasMap: { value: 0 }, uHasNight: { value: 0 }, uHasBrc: { value: 0 }, uHasNrm: { value: 0 }, uHasRing: { value: 0 },
        uLiveCloud: { value: null }, uHasLive: { value: 0 },
        uSeasonal: { value: 0 }, uCapN: { value: 0.86 }, uCapS: { value: 0.9 }, uAcb: { value: 0 },
        uBaseColor: { value: new THREE.Color("#888888") },
        uAtmoDay: { value: new THREE.Color("#4DB2FF") }, uAtmoTwi: { value: new THREE.Color("#BC490B") },
        uAtmoAmt: { value: 0 },
        uSunDir: { value: V3(0.66, 0.30, 0.69).normalize() },
        uAmbient: { value: 0.0 }, uFullLight: { value: 0 }, uTime: { value: 0 }, uCamDist: { value: 2.85 },
        uSeed: { value: 1 }, uExposure: { value: 1 }, uSunI: { value: 1.5 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSat: { value: 1.0 },
        uTexel: { value: new THREE.Vector2(1 / 2048, 1 / 1024) },
        uBumpScale: { value: 3 }, uCloudDrift: { value: 0 }, uCloudHeight: { value: 0.006 }, uNightGain: { value: 1.6 },
        uFx: { value: 0 }, uFxT: { value: 0 },
        uDustO: { value: V3(0, 0, 1) }, uDustFront: { value: 0.3 },
        uRingN: { value: V3(0, 1, 0) }, uRingR: { value: new THREE.Vector2(1.24, 2.33) },
        uBody: { value: new THREE.Vector4(0, 0, 0, 1) },   // globe centre + radius in the world (ring shadow)
        uJetAmp: { value: 0.015 }, uJetFreq: { value: 13 }, uFlowRate: { value: 0.04 },
        uGrs: { value: new THREE.Vector4(GRS_UV[0], GRS_UV[1], GRS_UV[2], GRS_UV[3]) },
        uGrsSpin: { value: 0.25 }, uHexAmp: { value: 0.35 },
        uStorm0: { value: new THREE.Vector4(0, 1, 0, 0.001) }, uStorm1: { value: new THREE.Vector4(0, 1, 0, 0.001) }, uStorm2: { value: new THREE.Vector4(0, 1, 0, 0.001) }, uHemi: { value: new THREE.Vector3(-1, -1, 1) },
      },
      vertexShader: OS.VERT,
      fragmentShader: OS.PLANET_FRAG,
      defines: ORBIT_KIND_DEFINES[kind] || {},
    });
    store[kind] = mat;
    return mat;
  }

  function updateOrbitAux(THREE, orb, id, fxDef, timeSec, fxT, sunX, sunY, sunZ, camDist) {
    // live aurora (NOAA OVATION grid and/or Kp) on Earth
    if (fxDef && fxDef.live && id === "Earth") {
      const la = engine.liveAurora, u = orb.auroraMat.uniforms;
      if (la && (la.tex || la.kp != null)) {
        const kp = la.kp != null ? la.kp : 3;
        orb.auroraMesh.visible = true;
        latLonToObj(THREE, 80.7, -72.7, u.uPole.value);
        u.uColLow.value.set("#36FF7A"); u.uColHigh.value.set("#FF4A6A");
        u.uNightBias.value = 1.0;
        u.uOvalLat.value = (67 - 1.8 * kp) * DEG;
        u.uIntensity.value = Math.min(2.4, 0.6 + 0.25 * kp);
        u.uTime.value = timeSec;
        u.uSunDir.value.set(sunX, sunY, sunZ);
        u.uGrid.value = la.tex || null;
        u.uHasGrid.value = la.tex ? 1.0 : 0.0;
      }
      return;
    }
    // aurora shell
    if (fxDef && fxDef.aurora) {
      orb.auroraMat.uniforms.uHasGrid.value = 0.0;
      const a = fxDef.aurora, u = orb.auroraMat.uniforms;
      orb.auroraMesh.visible = true;
      latLonToObj(THREE, a.pole[0], a.pole[1], u.uPole.value);
      u.uOvalLat.value = a.oval * DEG;
      u.uColLow.value.set(a.low);
      u.uColHigh.value.set(a.high);
      u.uNightBias.value = a.night;
      u.uIntensity.value = a.int * Math.min(1, 0.25 + fxT * 0.5);
      u.uTime.value = timeSec;
      u.uSunDir.value.set(sunX, sunY, sunZ);
    }
    // escaping-gas tail (world space, away from the Sun)
    if (fxDef && fxDef.tail) {
      const t = fxDef.tail;
      orb.tailMesh.visible = true;
      const anti = new THREE.Vector3(-sunX, -sunY, -sunZ).normalize();
      orb.tailMesh.position.copy(anti).multiplyScalar(0.9);
      orb.tailMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), anti);
      orb.tailMesh.scale.set(t.scale[0], t.scale[1], t.scale[2]);
      orb.tailMat.uniforms.uColor.value.set(t.color);
      orb.tailMat.uniforms.uIntensity.value = t.int * Math.min(1, 0.2 + fxT * 0.4);
      orb.tailMat.uniforms.uTime.value = timeSec;
    }
  }

  function updateOrbitTarget(THREE, targetObj, typeColorHex, timeSec, camDist, fullLight, sunX, sunY, sunZ, fxId, fxT, rt, nightVis) {
    const orb = engine.orbit;
    if (!orb.useOS) {
      updateOrbitTargetLegacy(THREE, targetObj, typeColorHex, timeSec, camDist, fullLight, sunX, sunY, sunZ, nightVis);
      return;
    }
    fxT = fxT || 0;
    orb.planetMesh.visible = false;
    orb.earthCloudMesh.visible = false;
    orb.exoMesh.visible = false;
    orb.exoCloudMesh.visible = false;
    orb.atmoMesh.visible = false;
    orb.saturnRingMesh.visible = false;
    orb.stellarGroup.visible = false;
    orb.auroraMesh.visible = false;
    orb.tailMesh.visible = false;
    orb.promMesh.visible = false;
    setPlanetFrame(orb, 0, null);

    const id = targetObj ? targetObj.id : "Saturn";
    const tType = targetObj ? targetObj.type : "planet";
    const fxDef = fxId && ORBIT_FX_TABLE[fxId] && ORBIT_FX_TABLE[fxId].body === id ? ORBIT_FX_TABLE[fxId] : null;
    const code = fxDef ? fxDef.code : 0;
    const tex = (k) => engine.textures[k] || null;

    if (tType === "planet" && id === "Sun") {
      setPlanetFrame(orb, 7.25, rt);
      orb.stellarGroup.visible = true;
      const u = orb.stellarMat.uniforms;
      u.uTime.value = timeSec;
      u.uStarColor.value.set("#FFCE6B");
      u.uOrbit.value = 1.0;
      u.uSpotN.value = code === 1 ? 4.0 : 0.0;
      u.uGran.value = Math.max(0, Math.min(1, (3.2 - camDist) / 1.6)) * (code === 1 ? 1.0 : 0.7);
      if (engine.textures.sun) {
        u.uMap.value = engine.textures.sun;
        u.uUseTex.value = 1.0;
      } else {
        u.uUseTex.value = 0.0;
      }
      orb.starCoronaMat.uniforms.uColor.value.set("#FFA83A");
      let coronaI = 1.25;
      if (code === 2 || code === 3) {
        const ph = 0.5 - 0.5 * Math.cos((fxT / 8) * Math.PI * 2);
        coronaI = code === 2 ? 1.25 + 0.95 * ph : 1.45;
        orb.promMesh.visible = true;
        orb.promMat.uniforms.uTime.value = timeSec;
        orb.promMat.uniforms.uRain.value = fxDef.prom.rain;
        orb.promMat.uniforms.uIntensity.value = (code === 2 ? 1.4 + 0.9 * ph : 1.1) * Math.min(1, 0.2 + fxT * 0.6);
      }
      // live Sun: real active regions (NOAA SWPC) and flare level (X-ray flux), only with data in hand
      const sl = engine.sunLive;
      if (fxDef && fxDef.live && sl && sl.spots) {
        u.uSpotsLive.value = 1.0;
        u.uSpotN.value = 2.0;
        const sp = u.uSpots.value;
        for (let i = 0; i < 8; i++) {
          const s0 = sl.spots[i];
          if (s0) { latLonToObj(THREE, s0.lat, s0.lon - (rt ? (rt.texLon0 || 0) : 0), _tmpV.v || (_tmpV.v = new THREE.Vector3())); sp[i].set(_tmpV.v.x, _tmpV.v.y, _tmpV.v.z, s0.r); }
          else sp[i].set(0, 1, 0, 0);
        }
        const lvl = sl.level || 0;
        coronaI = 1.25 + (lvl === 1 ? 0.15 : lvl === 2 ? 0.5 : lvl >= 3 ? 0.95 : 0);
        if (lvl >= 2) {
          orb.promMesh.visible = true;
          orb.promMat.uniforms.uTime.value = timeSec;
          orb.promMat.uniforms.uRain.value = 0;
          orb.promMat.uniforms.uIntensity.value = lvl >= 3 ? 1.9 : 1.3;
        }
      } else {
        u.uSpotsLive.value = 0.0;
      }
      orb.starCoronaMat.uniforms.uIntensity.value = coronaI;
      configureOrbitMoons(orb, "", timeSec, fullLight, sunX, sunY, sunZ);
      return;
    }

    if (tType === "planet") {
      const look = BODY_LOOK[id] || NEUTRAL_LOOK;
      engine.ensureOrbitTextures(id);
      setPlanetFrame(orb, NORTH_UP[id] ? 0 : look.tilt, rt);
      const mat = getOrbitPlanetMaterial(THREE, look.kind);
      if (orb.planetMesh.material !== mat) orb.planetMesh.material = mat;
      orb.planetMesh.visible = true;
      const u = mat.uniforms;
      const lc = String(id).toLowerCase();
      const hdMap = tex(`${lc}_map_hd`);
      const lowMap = look.tex ? tex(look.tex) : null;
      const map = hdMap || lowMap;
      u.uMap.value = map;
      u.uHasMap.value = map ? 1.0 : 0.0;
      const nrm = tex(`${lc}_nrm_hd`);
      u.uNrm.value = nrm;
      u.uHasNrm.value = nrm ? 1.0 : 0.0;
      u.uBaseColor.value.set(look.base);
      u.uSunDir.value.set(sunX, sunY, sunZ);
      u.uFullLight.value = fullLight;
      u.uTime.value = timeSec;
      u.uCamDist.value = camDist;
      u.uSeed.value = look.seed;
      u.uExposure.value = look.exp;
      u.uSunI.value = look.sunI;
      if (look.tint) u.uTint.value.set(look.tint[0], look.tint[1], look.tint[2]); else u.uTint.value.set(1, 1, 1);
      u.uSat.value = look.sat || 1.0;
      u.uFx.value = code;
      u.uFxT.value = fxT;
      const at = look.atmo;
      if (at) {
        u.uAtmoDay.value.set(at.day);
        u.uAtmoTwi.value.set(at.twi);
      }
      u.uAtmoAmt.value = look.surfAtmo || 0;
      if (look.jet) {
        u.uJetAmp.value = look.jet.amp;
        u.uJetFreq.value = look.jet.freq;
        u.uFlowRate.value = look.jet.rate;
      }

      if (id === "Earth") {
        const day = tex("earth_map_hd"), night = tex("earth_night_hd"), brc = tex("earth_brc_hd");
        u.uNight.value = night; u.uHasNight.value = night ? 1.0 : 0.0;
        u.uBrc.value = brc; u.uHasBrc.value = brc ? 1.0 : 0.0;
        if (brc && brc.image) u.uTexel.value.set(1 / brc.image.width, 1 / brc.image.height);
        u.uBumpScale.value = 3.0;
        let drift = timeSec * 0.0015;
        const liveTex = fxDef && fxDef.live ? engine.textures.earth_live_clouds : null;
        if (liveTex) drift = 0;
        u.uLiveCloud.value = liveTex || null; u.uHasLive.value = liveTex ? 1.0 : 0.0;
        u.uCloudDrift.value = drift;
        orb.earthCloudMesh.visible = true;
        const cu = orb.earthCloudMat.uniforms;
        cu.uBrc.value = brc; cu.uHasBrc.value = brc ? 1.0 : 0.0;
        cu.uCloudMap.value = tex("earth_clouds");
        cu.uCloudDrift.value = drift;
        cu.uLiveCloud.value = liveTex || null; cu.uHasLive.value = liveTex ? 1.0 : 0.0;
        cu.uTime.value = timeSec;
        cu.uFx.value = code;
        cu.uFxT.value = fxT;
        cu.uFullLight.value = fullLight;
        cu.uSunI.value = look.sunI;
        cu.uSunDir.value.set(sunX, sunY, sunZ);
        u.uStorm0.value = cu.uStorm0.value; u.uStorm1.value = cu.uStorm1.value; u.uStorm2.value = cu.uStorm2.value; u.uHemi.value = cu.uHemi.value;
        // storm tracks (object space), drifting west, looping every 40 s
        const HN = -1, HS = 1; // counter-clockwise in the north, clockwise in the south (seen from above)
        const setStorm = (vec4, lat0, lon0, R, dlon, ph0) => {
          const per = 40, ph = ((fxT / per) + ph0) % 1;
          const env = Math.max(0.02, Math.min(1, ph / 0.08, (1 - ph) / 0.08));
          const lat = lat0 + 1.5 * Math.sin(ph * Math.PI * 2);
          const lon = lon0 + dlon * ph * per;
          latLonToObj(THREE, lat, lon, _tmpV.v || (_tmpV.v = new THREE.Vector3()));
          vec4.set(_tmpV.v.x, _tmpV.v.y, _tmpV.v.z, R * env);
        };
        if (code === 1) {
          setStorm(cu.uStorm0.value, 20, -78, 0.075, -0.04, 0.0);
          setStorm(cu.uStorm1.value, 16, 135, 0.075, -0.2, 0.35);
          setStorm(cu.uStorm2.value, -15, 70, 0.050, -0.2, 0.65);
          cu.uHemi.value.set(HN, HN, HS);
        } else if (code === 5) {
          latLonToObj(THREE, 45, -40 + 1.0 * Math.min(fxT, 60), _tmpV.v || (_tmpV.v = new THREE.Vector3()));
          cu.uStorm0.value.set(_tmpV.v.x, _tmpV.v.y, _tmpV.v.z, 0.18 * Math.min(1, 0.2 + fxT * 0.3));
          cu.uHemi.value.set(HN, HN, HS);
        }
      }
      u.uSeasonal.value = 0.0;
      if (id === "Mars" && fxDef && fxDef.live && engine.marsSeason) {
        const ms = engine.marsSeason;
        u.uSeasonal.value = 1.0; u.uCapN.value = ms.capN; u.uCapS.value = ms.capS; u.uAcb.value = ms.acb || 0;
      }
      if (id === "Mars") {
        if (code === 1) {
          latLonToObj(THREE, -15, -30, u.uDustO.value);
          u.uDustFront.value = Math.min(3.4, 0.25 + fxT * 0.12);
        } else if (code === 2) {
          latLonToObj(THREE, -42.4, 70.5, u.uDustO.value);
          u.uDustFront.value = 0.3 + 0.1 * Math.sin(fxT * 0.1);
        }
      }
      if (look.kind === "jupiter") {
        u.uGrsSpin.value = hdMap ? 0.25 : 0.0;
      }
      if (look.kind === "saturn") {
        u.uHexAmp.value = code === 1 ? 1.0 : 0.2;
        const ringMat = orb.saturnRingMat.uniforms;
        orb.saturnRingMesh.visible = true;
        const ringTex = engine.textures.saturn_ring;
        if (ringTex) {
          ringMat.uMap.value = ringTex;
          ringMat.uHasMap.value = 1.0;
          u.uRingMap.value = ringTex;
          u.uHasRing.value = 1.0;
        }
        orb.planetRoot.updateMatrixWorld(true);
        const rn = new THREE.Vector3(0, 1, 0).applyQuaternion(orb.planetRoot.getWorldQuaternion(new THREE.Quaternion()));
        ringMat.uRingN.value.copy(rn);
        u.uRingN.value.copy(rn);
        ringMat.uSunDir.value.set(sunX, sunY, sunZ);
        ringMat.uFullLight.value = fullLight;
        ringMat.uExposure.value = look.exp;
        ringMat.uSunI.value = look.sunI;
      }

      if (at && (at.int > 0.01)) {
        orb.atmoMesh.visible = true;
        orb.atmoMesh.scale.setScalar(at.scale);
        const au = orb.atmoMat.uniforms;
        au.uSunDir.value.set(sunX, sunY, sunZ);
        au.uDay.value.set(at.day);
        au.uTwi.value.set(at.twi);
        au.uInner.value = at.inner;
        let ai = at.int;
        if (id === "Mars" && (code === 1 || code === 2)) {
          au.uDay.value.lerp(new THREE.Color("#D9A878"), Math.min(1, fxT / 8));
          ai *= 1 + 0.6 * Math.min(1, fxT / 10);
        } else if (id === "Mars" && fxDef && fxDef.live && engine.marsSeason && engine.marsSeason.dust) {
          au.uDay.value.lerp(new THREE.Color("#D9A878"), 0.3);
          ai *= 1.2;
        }
        au.uIntensity.value = ai;
      }
      updateOrbitAux(THREE, orb, id, fxDef, timeSec, fxT, sunX, sunY, sunZ, camDist);
      configureOrbitMoons(orb, id, timeSec, fullLight, sunX, sunY, sunZ, rt);
      return;
    }

    if (tType === "exoplanet") {
      setPlanetFrame(orb, 0, null);
      const seed = (hashStr(id) % 1000) * 0.017;
      const exoticPalettes = {
        HD_189733_b: { ocean: "#0B357A", land: "#1E66C8", atmo: "#3D98FF" },
        WASP_76_b:   { ocean: "#240B08", land: "#E8561A", atmo: "#FF6A2B" },
        "55_Cancri_e": { ocean: "#19090A", land: "#F06422", atmo: "#FF9048" },
        Gliese_436_b: { ocean: "#245A88", land: "#8CC8E8", atmo: "#8AD4FF" },
      };
      const pal = exoticPalettes[id];
      const c = new THREE.Color((pal && pal.atmo) || (targetObj && targetObj.color) || "#4AC29A");
      orb.exoMesh.visible = true;
      orb.exoCloudMesh.visible = true;
      orb.atmoMesh.visible = true;

      orb.exoMat.uniforms.uTime.value = timeSec;
      orb.exoMat.uniforms.uSeed.value = seed;
      orb.exoMat.uniforms.uCamDist.value = camDist;
      orb.exoMat.uniforms.uFullLight.value = fullLight;
      orb.exoMat.uniforms.uFx.value = code;
      orb.exoMat.uniforms.uFxT.value = fxT;
      orb.exoMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ);
      orb.exoMat.uniforms.uAtmoColor.value.copy(c);
      if (pal) {
        orb.exoMat.uniforms.uOceanColor.value.set(pal.ocean);
        orb.exoMat.uniforms.uLandColor.value.set(pal.land);
      } else {
        orb.exoMat.uniforms.uOceanColor.value.set("#114B86");
        orb.exoMat.uniforms.uLandColor.value.set("#3C8D64").lerp(c, 0.25);
      }

      orb.exoCloudMat.uniforms.uTime.value = timeSec;
      orb.exoCloudMat.uniforms.uSeed.value = seed;
      orb.exoCloudMat.uniforms.uFullLight.value = fullLight;
      orb.exoCloudMat.uniforms.uFx.value = code;
      orb.exoCloudMat.uniforms.uFxT.value = fxT;
      orb.exoCloudMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ);

      const au = orb.atmoMat.uniforms;
      au.uSunDir.value.set(sunX, sunY, sunZ);
      au.uDay.value.copy(c);
      au.uTwi.value.copy(c).multiplyScalar(0.55);
      au.uInner.value = 0.72;
      au.uIntensity.value = pal ? 0.95 : 0.8;
      orb.atmoMesh.scale.setScalar(1.045);
      updateOrbitAux(THREE, orb, id, fxDef, timeSec, fxT, sunX, sunY, sunZ, camDist);
      configureOrbitMoons(orb, "", timeSec, fullLight, sunX, sunY, sunZ);
      return;
    }

    // galaxies / nebulae / clusters / generic stars: legacy path
    updateOrbitTargetLegacy(THREE, targetObj, typeColorHex, timeSec, camDist, fullLight, sunX, sunY, sunZ, nightVis);
  }

  function updateOrbitTargetLegacy(THREE, targetObj, typeColorHex, timeSec, camDist, fullLight, sunX, sunY, sunZ, nightVis) {
    const orb = engine.orbit;
    orb.planetMesh.visible = false;
    orb.earthCloudMesh.visible = false;
    orb.exoMesh.visible = false;
    orb.exoCloudMesh.visible = false;
    orb.atmoMesh.visible = false;
    orb.saturnRingMesh.visible = false;
    orb.stellarGroup.visible = false;

    const id = targetObj ? targetObj.id : "Saturn";
    const tType = targetObj ? targetObj.type : "planet";

    if (tType === "planet" && id === "Sun") {
      orb.stellarGroup.visible = true;
      orb.stellarMat.uniforms.uTime.value = timeSec;
      orb.stellarMat.uniforms.uStarColor.value.set("#FFCE6B");
      if (engine.textures.sun) {
        orb.stellarMat.uniforms.uMap.value = engine.textures.sun;
        orb.stellarMat.uniforms.uUseTex.value = 1.0;
      } else {
        orb.stellarMat.uniforms.uUseTex.value = 0.0;
      }
      orb.starCoronaMat.uniforms.uColor.value.set("#FFA83A");
      configureOrbitMoons(orb, "", timeSec, fullLight, sunX, sunY, sunZ);
      return;
    }

    if (tType === "planet") {
      const specs = {
        Earth:   { st: 0, base: "#2B74B8", rim: "#6EB9FF", atmo: "#5EB4FF", ai: 0.92, ap: 2.9, amb: 0.14, seed: 0.5, tex: "earth" },
        Moon:    { st: 1, base: "#DEDBD2", rim: "#C8C5BC", atmo: "#DEDBD2", ai: 0.0,  ap: 3.0, amb: 0.12, seed: 1.2, tex: "moon" },
        Mercury: { st: 1, base: "#B8C4D4", rim: "#9AA7BA", atmo: "#B8C4D4", ai: 0.0,  ap: 3.0, amb: 0.14, seed: 3.7, tex: "mercury" },
        Mars:    { st: 2, base: "#DF6A49", rim: "#F08C6A", atmo: "#E88B5A", ai: 0.58, ap: 3.2, amb: 0.16, seed: 2.4, tex: "mars" },
        Venus:   { st: 3, base: "#F5DFB0", rim: "#FFD99B", atmo: "#FFE29A", ai: 0.72, ap: 2.7, amb: 0.24, seed: 4.5, tex: "venus" },
        Jupiter: { st: 3, base: "#E6C79C", rim: "#F5DCBC", atmo: "#F2D4AA", ai: 0.42, ap: 3.4, amb: 0.20, seed: 6.1, tex: "jupiter" },
        Saturn:  { st: 3, base: "#DFC896", rim: "#F0DFA8", atmo: "#F0DFAC", ai: 0.42, ap: 3.3, amb: 0.20, seed: 8.3, tex: "saturn" },
      };
      const sp = specs[id] || specs.Mars;
      orb.planetMesh.visible = true;
      const tex = engine.textures[sp.tex];
      orb.planetMat.uniforms.uMap.value = tex || null;
      orb.planetMat.uniforms.uHasMap.value = tex ? 1.0 : 0.0;
      orb.planetMat.uniforms.uBaseColor.value.set(sp.base);
      orb.planetMat.uniforms.uRimColor.value.set(sp.rim);
      orb.planetMat.uniforms.uAtmoColor.value.set(sp.atmo);
      orb.planetMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ);
      orb.planetMat.uniforms.uAmbient.value = sp.amb;
      orb.planetMat.uniforms.uFullLight.value = fullLight;
      orb.planetMat.uniforms.uSurfaceType.value = sp.st;
      orb.planetMat.uniforms.uTime.value = timeSec;
      orb.planetMat.uniforms.uCamDist.value = camDist;
      orb.planetMat.uniforms.uSeed.value = sp.seed;

      if (id === "Earth") {
        orb.earthCloudMesh.visible = true;
        if (engine.textures.earth_clouds && orb.earthCloudMat.map !== engine.textures.earth_clouds) {
          orb.earthCloudMat.map = engine.textures.earth_clouds;
          orb.earthCloudMat.needsUpdate = true;
        }
      }
      if (sp.ai > 0.01) {
        orb.atmoMesh.visible = true;
        orb.atmoMat.uniforms.uColor.value.set(sp.atmo);
        orb.atmoMat.uniforms.uPower.value = sp.ap;
        orb.atmoMat.uniforms.uIntensity.value = sp.ai;
      }
      if (id === "Saturn") {
        orb.saturnRingMesh.visible = true;
        if (engine.textures.saturn_ring) {
          orb.saturnRingMat.uniforms.uMap.value = engine.textures.saturn_ring;
          orb.saturnRingMat.uniforms.uHasMap.value = 1.0;
        }
        orb.saturnRingMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ);
        orb.saturnRingMat.uniforms.uFullLight.value = fullLight;
      }
      configureOrbitMoons(orb, id, timeSec, fullLight, sunX, sunY, sunZ);
      return;
    }

    if (tType === "exoplanet") {
      const seed = (hashStr(id) % 1000) * 0.017;
      const exoticPalettes = {
        HD_189733_b: { ocean: "#0B357A", land: "#1E66C8", atmo: "#3D98FF" },
        WASP_76_b:   { ocean: "#240B08", land: "#E8561A", atmo: "#FF6A2B" },
        "55_Cancri_e": { ocean: "#19090A", land: "#F06422", atmo: "#FF9048" },
        Gliese_436_b: { ocean: "#245A88", land: "#8CC8E8", atmo: "#8AD4FF" },
      };
      const pal = exoticPalettes[id];
      const c = new THREE.Color((pal && pal.atmo) || (targetObj && targetObj.color) || "#4AC29A");
      orb.exoMesh.visible = true;
      orb.exoCloudMesh.visible = true;
      orb.atmoMesh.visible = true;

      orb.exoMat.uniforms.uTime.value = timeSec;
      orb.exoMat.uniforms.uSeed.value = seed;
      orb.exoMat.uniforms.uCamDist.value = camDist;
      orb.exoMat.uniforms.uFullLight.value = fullLight;
      orb.exoMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ);
      orb.exoMat.uniforms.uAtmoColor.value.copy(c);
      if (pal) {
        orb.exoMat.uniforms.uOceanColor.value.set(pal.ocean);
        orb.exoMat.uniforms.uLandColor.value.set(pal.land);
      } else {
        orb.exoMat.uniforms.uOceanColor.value.set("#114B86");
        orb.exoMat.uniforms.uLandColor.value.set("#3C8D64").lerp(c, 0.25);
      }

      orb.exoCloudMat.uniforms.uTime.value = timeSec;
      orb.exoCloudMat.uniforms.uSeed.value = seed;
      orb.exoCloudMat.uniforms.uFullLight.value = fullLight;
      orb.exoCloudMat.uniforms.uSunDir.value.set(sunX, sunY, sunZ);

      orb.atmoMat.uniforms.uColor.value.copy(c);
      orb.atmoMat.uniforms.uPower.value = 3.0;
      orb.atmoMat.uniforms.uIntensity.value = pal ? 0.90 : 0.78;
      configureOrbitMoons(orb, "", timeSec, fullLight, sunX, sunY, sunZ);
      return;
    }

    if (tType === "galaxy_cluster" || tType === "waypoint" || (targetObj && targetObj.emptyCoords)) {
      // SKY-264: Never draw a single fabricated star for a galaxy cluster or empty coordinate waypoint
      configureOrbitMoons(orb, "", timeSec, fullLight, sunX, sunY, sunZ);
      return;
    }

    if (tType === "galaxy" || tType === "nebula" || tType === "cluster") {
      dsoFrame(THREE, "orb", orb.scene, orb.cam, targetObj, timeSec, nightVis ? 1 : 0);   // SKY-128
      configureOrbitMoons(orb, "", timeSec, fullLight, sunX, sunY, sunZ);
      return;
    }

    orb.stellarGroup.visible = true;
    orb.stellarMat.uniforms.uTime.value = timeSec;
    const sc = typeColorHex || (targetObj && targetObj.color) || "#9CC8FF";
    orb.stellarMat.uniforms.uStarColor.value.set(sc);
    orb.stellarMat.uniforms.uUseTex.value = 0.0;
    orb.starCoronaMat.uniforms.uColor.value.set(sc);
    configureOrbitMoons(orb, "", timeSec, fullLight, sunX, sunY, sunZ);
  }

  /* =================================================================
     PUBLIC ENGINE METHODS
     ================================================================= */
  engine.init = function (canvasEl) {
    if (!canvasEl || !global.THREE) return false;
    try {
      const THREE = global.THREE;
      engine.canvas = canvasEl;
      engine.contextLost = false;
      canvasEl.style.visibility = "visible";

      if (!canvasEl.__skyGlListenersBound) {
        canvasEl.__skyGlListenersBound = true;
        canvasEl.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          engine.contextLost = true;
          engine.ready = false;
          canvasEl.style.visibility = "hidden";
          try { global.dispatchEvent(new Event("skyglcontextlost")); } catch (_) {}
        }, false);
        canvasEl.addEventListener("webglcontextrestored", () => {
          if (engine.init(canvasEl)) {
            if (engine.cachedStarArgs) engine.setStarCatalog(...engine.cachedStarArgs);
            if (engine.cachedSkyStars) engine.setSkyStars(engine.cachedSkyStars);
            try { global.dispatchEvent(new Event("skyglrestored")); } catch (_) {}
            if (engine.cw > 1 && engine.ch > 1) engine.resize(engine.cw, engine.ch, engine.dpr);
          }
        }, false);
      }

      if (engine.renderer) {
        try { engine.renderer.dispose(); } catch (_) {}
      }
      engine.texturesLoaded = 0;
      engine.totalTextures = 0;
      engine.textures = {};
      engine.softSky = null;
      engine.specTextures = {};
      engine.specPending = {};
      engine.hdPending = {};
      engine.hdAbort = {};
      engine.hdLru = [];

      engine.renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        // SKY-051: phones run hot. At devicePixelRatio ≥ 2 the pixels are too small for MSAA to show, so skip it;
        // the drawing buffer is not kept between frames (every capture path renders right before it reads the canvas);
        // let the browser pick the GPU instead of forcing the discrete / high-clock one.
        antialias: !((typeof window !== "undefined" && window.devicePixelRatio) >= 2),
        alpha: true,
        preserveDrawingBuffer: false,
        powerPreference: "default",
      });
      engine.renderer.setClearColor(0x04070e, 1);

      engine.isSoftwareGL = false;
      engine.glBackend = "WebGL1";
      try {
        const gl = engine.renderer.getContext();
        if (gl && typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext) {
          engine.glBackend = "WebGL2";
        }
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const rStr = String((dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || "");
        engine.isSoftwareGL = /swiftshader|llvmpipe|software|basic render/i.test(rStr);
      } catch (_) {}

      // SKY-197: lazy-init WebGL scenes — boot only the active startup sky dome + 2K Milky Way.
      engine.globe = null;
      engine.dome = null;
      engine.cockpit = null;
      engine.orbit = null;
      engine.system = null;
      engine.planetTexStarted = false;
      engine.initializedScenes = new Set();
      ensureScene("dome");

      // NASA Milky Way: 2K first (fast first sky), 4K later on devices that can afford it (SKY-067)
      engine.mwRes = "2k";
      loadTex(THREE, "milkyway", "./assets/nasa_milkyway_2k.webp", true);
      scheduleMilkyWay4k(THREE);
      // Defer planet maps until idle so first frame paints immediately without blocking network/decode.
      setTimeout(() => ensurePlanetTextures(THREE), 1200);

      engine.ready = true;
      return true;
    } catch (e) {
      engine.ready = false;
      return false;
    }
  };

  engine.qualityTier = "high";

  engine.resize = function (cw, ch, dpr) {
    if (!engine.ready || !engine.renderer) return;
    engine.cw = Math.max(1, cw);
    engine.ch = Math.max(1, ch);
    const tierCap = engine.qualityTier === "low" ? 1.0 : (engine.qualityTier === "medium" ? 1.5 : 2.0);
    const maxDpr = engine.isSoftwareGL ? 1.0 : tierCap;
    engine.dpr = Math.max(1, Math.min(maxDpr, dpr || 1));
    engine.renderer.setPixelRatio(engine.dpr);
    engine.renderer.setSize(engine.cw, engine.ch, false);
  };

  engine.setStarCatalog = function (masterStars, offlineStars, githubStars) {
    engine.cachedStarArgs = [masterStars, offlineStars, githubStars];
    if (!engine.isReady() || !global.THREE) return;
    if (engine.skyStarMode === "catalog") return; // real catalogue already installed
    const THREE = global.THREE;
    const data = buildStarAttributes(masterStars, offlineStars, githubStars, 2026);
    engine.starCount = data.n;

    [engine.globe && engine.globe.starPoints, engine.dome && engine.dome.starPoints].forEach((pts) => {
      if (!pts) return;
      const oldGeo = pts.geometry;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(data.positions, 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(data.colors, 3));
      geo.setAttribute("aMag", new THREE.BufferAttribute(data.mags, 1));
      geo.setAttribute("aSeed", new THREE.BufferAttribute(data.seeds, 1));
      geo.setAttribute("aPm", new THREE.BufferAttribute(data.pms, 2));
      pts.geometry = geo;
      if (oldGeo && oldGeo !== geo) oldGeo.dispose();
    });
  };

  // Real catalogue stars (SKS2 columns, mag-ascending). Replaces the procedural starfield in globe3d / dome2d.
  let skyStarColorLut = null;
  function skyStarColor(bv) {
    if (!skyStarColorLut) {
      skyStarColorLut = new Float32Array(241 * 3);
      for (let k = 0; k <= 240; k++) {
        const c = bvToStarRgb(-0.4 + k * 0.01);
        skyStarColorLut[k * 3] = c[0]; skyStarColorLut[k * 3 + 1] = c[1]; skyStarColorLut[k * 3 + 2] = c[2];
      }
    }
    const k = Math.max(0, Math.min(240, Math.round((bv + 0.4) * 100)));
    return k * 3;
  }

  function makeSkyStarMaterial(THREE, globeMode) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uLimit: { value: 6.3 },
        uDpr: { value: 1 },
        uTime: { value: 0 },
        uYearOffset: { value: 0 },
        uGlobeMode: { value: globeMode ? 1.0 : 0.0 },
        uFadeDay: { value: 1.0 },
        uSizeK: { value: 1.0 },
        uHorizonMode: { value: globeMode ? 2.0 : 1.0 },
        uBelowDim: { value: 0.28 },
        uExtK: { value: 0.0 },
        uTwinkle: { value: 0.0 },
        uNightVision: { value: 0.0 },
        uBloomBoost: { value: 1.0 },
      },
      vertexShader: SKYSTAR_VERT,
      fragmentShader: SKYSTAR_FRAG,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  engine.setSkyStars = function (cols) {
    if (!cols || !(cols.n > 0)) return;
    engine.cachedSkyStars = cols;
    if (!engine.isReady() || !global.THREE) return;
    const THREE = global.THREE;
    const n = cols.n;
    const positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const mags = new Float32Array(n);
    const seeds = new Float32Array(n);
    const pms = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const r = cols.ra[i] * DEG, d = cols.dec[i] * DEG, cd = Math.cos(d);
      positions[i * 3] = cd * Math.cos(r);
      positions[i * 3 + 1] = Math.sin(d);
      positions[i * 3 + 2] = cd * Math.sin(r);
      const k = skyStarColor(cols.bv[i]);
      colors[i * 3] = skyStarColorLut[k]; colors[i * 3 + 1] = skyStarColorLut[k + 1]; colors[i * 3 + 2] = skyStarColorLut[k + 2];
      mags[i] = cols.mag[i];
      seeds[i] = (i * 0.6180339887) % 1;
      pms[i * 2] = cols.pmra[i];
      pms[i * 2 + 1] = cols.pmdec[i];
    }
    const attrs = {
      position: new THREE.BufferAttribute(positions, 3),
      aColor: new THREE.BufferAttribute(colors, 3),
      aMag: new THREE.BufferAttribute(mags, 1),
      aSeed: new THREE.BufferAttribute(seeds, 1),
      aPm: new THREE.BufferAttribute(pms, 2),
    };
    [["globe", true], ["dome", false]].forEach(([k, isGlobe]) => {
      const sc = engine[k];
      if (!sc || !sc.starPoints) return;
      const pts = sc.starPoints;
      const oldGeo = pts.geometry;
      const geo = new THREE.BufferGeometry();
      Object.keys(attrs).forEach((a) => geo.setAttribute(a, attrs[a]));
      geo.setDrawRange(0, n);
      pts.geometry = geo;
      if (!sc.skyStarMat) sc.skyStarMat = makeSkyStarMaterial(THREE, isGlobe);
      pts.material = sc.skyStarMat;
      pts.frustumCulled = false;
      if (oldGeo && oldGeo !== geo) oldGeo.dispose();
    });
    engine.skyStarMode = "catalog";
    engine.starCount = n;
    engine._skyMags = mags;
  };

  engine.skyStarStats = function () {
    return {
      mode: engine.skyStarMode,
      loaded: engine.skyStarMode === "catalog" ? engine.starCount : 0,
      drawn: engine._skyDrawn,
      limit: engine._skyLimit,
    };
  };

  // Nearest catalogue star to (ra, dec) within rDeg (default 0.5), or null.
  engine.debugStarNear = function (ra, dec, rDeg) {
    const c = engine.cachedSkyStars;
    if (!c) return null;
    const lim = rDeg || 0.5;
    const d0 = dec * DEG;
    let best = -1, bd = 1e9;
    for (let i = 0; i < c.n; i++) {
      const dd = c.dec[i] * DEG;
      let dra = Math.abs(c.ra[i] - ra); if (dra > 180) dra = 360 - dra;
      const cs = Math.sin(d0) * Math.sin(dd) + Math.cos(d0) * Math.cos(dd) * Math.cos(dra * DEG);
      const ang = Math.acos(Math.max(-1, Math.min(1, cs))) * RAD;
      if (ang < bd) { bd = ang; best = i; }
    }
    if (best < 0 || bd > lim) return null;
    return { ra: c.ra[best], dec: c.dec[best], mag: c.mag[best], bv: c.bv[best], pmra: c.pmra[best], pmdec: c.pmdec[best], sep: bd };
  };

  engine.isReady = function () {
    if (!engine.ready || engine.contextLost || !engine.renderer) return false;
    try {
      const gl = engine.renderer.getContext();
      if (!gl || gl.isContextLost()) {
        engine.contextLost = true;
        engine.ready = false;
        if (engine.canvas) engine.canvas.style.visibility = "hidden";
        return false;
      }
    } catch (_) {
      return false;
    }
    return true;
  };

  let orbitAidsOn = false; // optional gold moon-track rings in orbit3d (pref: target rings)
  let moonsShown = true;   // the satellites switch
  engine.render = function (p) {
    if (!engine.isReady() || !global.THREE || !p) return;
    engine.lastParams = p;
    orbitAidsOn = !!p.orbitAids;
    moonsShown = p.orbitMoons !== false;
    const THREE = global.THREE;
    const cw = Math.max(1, p.cw || engine.cw);
    const ch = Math.max(1, p.ch || engine.ch);
    const dpr = Math.max(1, Math.min(2, engine.dpr || 1));
    const timeSec = (p.ts || 0) * 0.001;
    const mode = p.skyMode || "globe3d";
    engine.lastMode = mode;
    if (global.SkyDsoApp) global.SkyDsoApp.begin();
    if (mode !== "orbit3d" && mode !== "system3d" && engine.orbPerfActive) {
      engine.orbPerfActive = false;
      engine.orbPerfLast = 0;
      if (engine.renderer.getPixelRatio() !== engine.dpr) engine.renderer.setPixelRatio(engine.dpr);
    }

    // Transparent canvas clear when rear AR camera is active
    engine.renderer.setClearColor(0x04070e, p.cameraOn ? 0.0 : 1.0);

    const latR = (p.latDeg || 0) * DEG;
    const lstR = (p.lstDeg || 0) * DEG;
    const cosLat = Math.cos(latR), sinLat = Math.sin(latR);
    const cosL = Math.cos(lstR), sinL = Math.sin(lstR);
    const yrOff = p.yearOffset || 0;
    const cosmicTint = p.cosmicTint || [1.0, 1.0, 1.0];
    const specOn = p.specOn ? 1.0 : 0.0;
    const specEnergy = p.specEnergy != null ? p.specEnergy : 0.35;
    const specTex = (p.specBandId && engine.specTextures && engine.specTextures[p.specBandId]) || null;
    const nightVis = p.nightVision ? 1.0 : 0.0;
    const bloomBoost = p.bloomBoost != null ? p.bloomBoost : 1.0;
    const relBeta = p.relBeta ? Math.max(0, Math.min(0.99999, p.relBeta)) : 0.0;
    const relGamma = relBeta > 0.001 ? 1 / Math.sqrt(Math.max(1e-12, 1 - relBeta * relBeta)) : 1.0;
    const relVis = p.relVisibleOnly !== false ? 1.0 : 0.0;

    // Solar direction in horizontal coords
    const sunObj = p.bodies && p.bodies.Sun ? p.bodies.Sun : { az: 180, alt: -30 };

    if (mode === "globe3d") {
      const g = ensureScene("globe");
      if (!g) return;
      const R_vis = Math.min(cw, ch) * (p.isFullscreen ? 0.42 : 0.405) * (p.globeZoom || 1);
      g.cam.aspect = cw / ch;
      g.cam.fov = 2 * Math.atan(ch / (2 * R_vis * Math.sqrt(GLOBE_CAM_DIST * GLOBE_CAM_DIST - 1))) * RAD;
      g.cam.updateProjectionMatrix();

      const az0 = (p.viewAz || 0) * DEG;
      const alt0 = Math.max(-89.5, Math.min(89.5, p.viewAlt || 0)) * DEG;
      g.cam.position.set(
        GLOBE_CAM_DIST * Math.cos(alt0) * Math.sin(az0),
        GLOBE_CAM_DIST * Math.sin(alt0),
        GLOBE_CAM_DIST * Math.cos(alt0) * Math.cos(az0)
      );
      g.cam.lookAt(0, 0, 0);

      // Basis (East, Up, +North) matching project3DSphere
      g.skyGroup.matrix.set(
        -sinL,          0,       cosL,          0,
        cosLat * cosL,  sinLat,  cosLat * sinL, 0,
        -sinLat * cosL, cosLat, -sinLat * sinL, 0,
        0,              0,       0,             1
      );
      applyPrecession(g.skyGroup, p.precLocal);

      const sVec = altAzToHorizVec(sunObj.az, sunObj.alt, +1);
      g.milkyMesh.visible = !p.cameraOn;
      g.rimMesh.visible = true;
      g.skyUniforms.uAtmo.value = p.atmosphereOn ? 1.0 : 0.0;
      g.skyUniforms.uXray.value = p.xrayMode ? 1.0 : 0.0;
      g.skyUniforms.uYearOffset.value = yrOff;
      g.skyUniforms.uSunDir.value.set(sVec[0], sVec[1], sVec[2]);
      g.skyUniforms.uCosmicTint.value.set(cosmicTint[0], cosmicTint[1], cosmicTint[2]);
      g.skyUniforms.uExposure.value = p.atmosphereOn && sunObj.alt > -6 ? 0.52 : 1.02;
      g.skyUniforms.uSpecOn.value = specOn;
      g.skyUniforms.uSpecEnergy.value = specEnergy;
      g.skyUniforms.uSpecTex.value = specTex;
      g.skyUniforms.uHasSpecTex.value = specTex ? 1.0 : 0.0;
      g.skyUniforms.uNightVision.value = nightVis;
      const T = engine._tmp || (engine._tmp = { v1: new THREE.Vector3(), v2: new THREE.Vector3(), v3: new THREE.Vector3(), e1: new THREE.Euler(), e2: new THREE.Euler(), q1: new THREE.Quaternion(), m4: new THREE.Matrix4() });
      if (!T.v3) T.v3 = new THREE.Vector3();
      if (!T.m4) T.m4 = new THREE.Matrix4();
      T.m4.copy(g.skyGroup.matrix).invert();
      g.skyUniforms.uRelBeta.value = relBeta;
      g.skyUniforms.uRelGamma.value = relGamma;
      g.skyUniforms.uRelVisibleOnly.value = relVis;
      g.skyUniforms.uRelNoseWorld.value.copy(g.cam.position).normalize();
      g.skyUniforms.uSkyInvMat.value.setFromMatrix4(T.m4);

      g.starMat.uniforms.uDpr.value = dpr;
      g.starMat.uniforms.uTime.value = timeSec;
      g.starMat.uniforms.uYearOffset.value = yrOff;
      g.starMat.uniforms.uSizeScale.value = 0.78 * Math.sqrt(p.globeZoom || 1);
      g.starMat.uniforms.uNightVision.value = nightVis;
      g.starMat.uniforms.uBloomBoost.value = bloomBoost;
      if (engine.skyStarMode === "catalog" && g.skyStarMat) {
        const u = g.skyStarMat.uniforms;
        const L = Number.isFinite(p.starLimit) ? p.starLimit : 6.0;
        const gz = p.globeZoom || 1;
        u.uLimit.value = L;
        u.uDpr.value = dpr;
        u.uTime.value = timeSec;
        u.uYearOffset.value = yrOff;
        u.uHorizonMode.value = p.xrayMode ? 0.0 : 2.0;
        u.uSizeK.value = 0.85 + 0.15 * Math.min(1, Math.max(0, gz - 1));
        u.uExtK.value = 0.0;
        u.uTwinkle.value = 0.0;
        u.uNightVision.value = nightVis;
        u.uBloomBoost.value = bloomBoost;
        const nd = upperBoundMags(engine._skyMags, L + 0.3);
        g.starPoints.geometry.setDrawRange(0, nd);
        engine._skyLimit = L;
        engine._skyDrawn = nd;
      }
      g.bgMat.uniforms.uDpr.value = dpr;
      g.bgMat.uniforms.uTime.value = timeSec;
      g.bgStars && (g.bgStars.visible = !p.cameraOn);

      // Rotate Earth core subtly
      g.earthMesh.rotation.y = (p.lstDeg || 0) * DEG + timeSec * 0.03;
      g.earthClouds.rotation.y = g.earthMesh.rotation.y + timeSec * 0.015;
      g.earthMat.uniforms.uSunDir.value.set(sVec[0], sVec[1], sVec[2]);

      // Position Solar System planets on radius 0.945 (visible front/above)
      const camFwd = g.cam.position.clone().normalize();
      const spherePxUnit = R_vis * Math.sqrt(GLOBE_CAM_DIST * GLOBE_CAM_DIST - 1) / GLOBE_CAM_DIST;
      const globePxScales = { Sun: 9, Moon: 8.5, Mercury: 4.5, Venus: 6.2, Mars: 5.5, Jupiter: 7.2, Saturn: 6.8 };
      Object.keys(g.planetGroups).forEach((k) => {
        const grp = g.planetGroups[k];
        const b = p.bodies && p.bodies[k];
        if (!b) { grp.visible = false; return; }
        const below = !p.xrayMode && b.alt < 0;
        const isLocked = p.lockedId === k;
        if (below && !isLocked) { grp.visible = false; return; }

        const pos = altAzToHorizVec(b.az, b.alt, +1);
        const vec = new THREE.Vector3(pos[0], pos[1], pos[2]).multiplyScalar(0.945);
        const frontDot = vec.clone().normalize().dot(camFwd);
        if (frontDot < -0.1 && !isLocked) { grp.visible = false; return; }

        grp.visible = true;
        grp.position.copy(vec);
        const cz = frontDot * 0.945;
        const persp = GLOBE_CAM_DIST / Math.max(0.5, GLOBE_CAM_DIST - cz);
        const baseR = globePxScales[k] || 5.5;
        const pxR = baseR * (isLocked ? 1.52 : 1.06) * Math.max(0.85, Math.sqrt(p.globeZoom || 1));
        const worldR = Math.max(0.014, pxR / Math.max(40, spherePxUnit * persp));
        grp.scale.setScalar(worldR);

        if (k === "Saturn") {
          grp.lookAt(g.cam.position);
          grp.rotateY(timeSec * 0.12);
        } else {
          grp.rotation.y = timeSec * 0.15;
        }
        const mat = g.planets[k];
        if (mat && mat.uniforms && mat.uniforms.uSunDir) {
          mat.uniforms.uSunDir.value.set(sVec[0], sVec[1], sVec[2]);
        }
      });
      if (g.saturnRingMat) g.saturnRingMat.uniforms.uSunDir.value.set(sVec[0], sVec[1], sVec[2]);

      engine.renderer.render(g.scene, g.cam);
      return;
    }

    if (mode === "dome2d") {
      const d = ensureScene("dome");
      if (!d) return;
      const fov = Math.max(20, Math.min(92, p.fov || 64));
      const vFov = 2 * Math.atan((ch / Math.min(cw, ch)) * Math.tan(fov * 0.5 * DEG)) * RAD;
      d.cam.aspect = cw / ch;
      d.cam.fov = vFov;
      d.cam.updateProjectionMatrix();

      const lookVec = altAzToHorizVec(p.viewAz || 0, Math.max(-89.5, Math.min(89.5, p.viewAlt || 0)), -1);
      d.cam.position.set(0, 0, 0);
      d.cam.lookAt(lookVec[0] * 100, lookVec[1] * 100, lookVec[2] * 100);

      // Horizontal basis (East, Up, -North) -> det = +1
      d.skyGroup.matrix.set(
        -sinL,         0,       cosL,         0,
        cosLat * cosL, sinLat,  cosLat * sinL,0,
        sinLat * cosL, -cosLat, sinLat * sinL,0,
        0,             0,       0,            1
      );
      applyPrecession(d.skyGroup, p.precLocal);

      const sVec = altAzToHorizVec(sunObj.az, sunObj.alt, -1);
      const dayFade = p.atmosphereOn && sunObj.alt > -6
        ? Math.max(0.08, 1.0 - Math.min(1, (sunObj.alt + 6) / 18) * 0.92)
        : 1.0;

      d.milkyMesh.visible = !p.cameraOn;
      d.skyUniforms.uAtmo.value = p.atmosphereOn ? 1.0 : 0.0;
      d.skyUniforms.uXray.value = p.xrayMode ? 1.0 : 0.0;
      d.skyUniforms.uYearOffset.value = yrOff;
      d.skyUniforms.uSunDir.value.set(sVec[0], sVec[1], sVec[2]);
      d.skyUniforms.uCosmicTint.value.set(cosmicTint[0], cosmicTint[1], cosmicTint[2]);
      d.skyUniforms.uSpecOn.value = specOn;
      d.skyUniforms.uSpecEnergy.value = specEnergy;
      d.skyUniforms.uSpecTex.value = specTex;
      d.skyUniforms.uHasSpecTex.value = specTex ? 1.0 : 0.0;
      d.skyUniforms.uNightVision.value = nightVis;
      const T = engine._tmp || (engine._tmp = { v1: new THREE.Vector3(), v2: new THREE.Vector3(), v3: new THREE.Vector3(), e1: new THREE.Euler(), e2: new THREE.Euler(), q1: new THREE.Quaternion(), m4: new THREE.Matrix4() });
      if (!T.v3) T.v3 = new THREE.Vector3();
      if (!T.m4) T.m4 = new THREE.Matrix4();
      T.m4.copy(d.skyGroup.matrix).invert();
      d.skyUniforms.uRelBeta.value = relBeta;
      d.skyUniforms.uRelGamma.value = relGamma;
      d.skyUniforms.uRelVisibleOnly.value = relVis;
      d.skyUniforms.uRelNoseWorld.value.set(lookVec[0], lookVec[1], lookVec[2]).normalize();
      d.skyUniforms.uSkyInvMat.value.setFromMatrix4(T.m4);

      d.starMat.uniforms.uDpr.value = dpr;
      d.starMat.uniforms.uTime.value = timeSec;
      d.starMat.uniforms.uYearOffset.value = yrOff;
      d.starMat.uniforms.uFadeDay.value = dayFade;
      d.starMat.uniforms.uSizeScale.value = 1.12 * Math.sqrt(64 / fov);
      d.starMat.uniforms.uNightVision.value = nightVis;
      d.starMat.uniforms.uBloomBoost.value = bloomBoost;
      if (engine.skyStarMode === "catalog" && d.skyStarMat) {
        const u = d.skyStarMat.uniforms;
        const L = Number.isFinite(p.starLimit) ? p.starLimit : 6.3;
        u.uLimit.value = L;
        u.uDpr.value = dpr;
        u.uTime.value = timeSec;
        u.uYearOffset.value = yrOff;
        u.uFadeDay.value = dayFade;
        u.uHorizonMode.value = p.xrayMode ? 0.0 : 1.0;
        u.uSizeK.value = 1.0;
        u.uExtK.value = p.atmosphereOn ? 0.25 : 0.0;
        u.uTwinkle.value = p.atmosphereOn ? 1.0 : 0.0;
        u.uNightVision.value = nightVis;
        u.uBloomBoost.value = bloomBoost;
        const nd = upperBoundMags(engine._skyMags, L + 0.3);
        d.starPoints.geometry.setDrawRange(0, nd);
        engine._skyLimit = L;
        engine._skyDrawn = nd;
      }

      const domeR = 620;
      const domePxFactor = (2 * domeR * Math.tan(fov * 0.5 * DEG)) / Math.min(cw, ch);
      const domePxScales = { Sun: 9, Moon: 8.5, Mercury: 4.5, Venus: 6.2, Mars: 5.5, Jupiter: 7.2, Saturn: 6.8 };
      Object.keys(d.planetGroups).forEach((k) => {
        const grp = d.planetGroups[k];
        const b = p.bodies && p.bodies[k];
        if (!b) { grp.visible = false; return; }
        const below = !p.xrayMode && b.alt < 0;
        const isLocked = p.lockedId === k;
        if (below && !isLocked) { grp.visible = false; return; }

        const pos = altAzToHorizVec(b.az, b.alt, -1);
        grp.visible = true;
        grp.position.set(pos[0] * domeR, pos[1] * domeR, pos[2] * domeR);
        const baseR = domePxScales[k] || 5.5;
        const pxR = Math.max(4.5, baseR * (64 / fov)) * (isLocked ? 1.38 : 1.0);
        grp.scale.setScalar(pxR * domePxFactor * 0.5);
        grp.lookAt(0, 0, 0);
        if (k === "Saturn") grp.rotateY(timeSec * 0.08);
        const mat = d.planets[k];
        if (mat && mat.uniforms && mat.uniforms.uSunDir) {
          mat.uniforms.uSunDir.value.set(sVec[0], sVec[1], sVec[2]);
        }
      });
      if (d.saturnRingMat) d.saturnRingMat.uniforms.uSunDir.value.set(sVec[0], sVec[1], sVec[2]);

      engine.renderer.render(d.scene, d.cam);
      return;
    }

    if (mode === "cockpit3d") {
      const ck = ensureScene("cockpit");
      if (!ck) return;
      const focalPx = Math.min(cw, ch) * 0.72;
      ck.cam.aspect = cw / ch;
      ck.cam.fov = 2 * Math.atan(ch / (2 * focalPx)) * RAD;
      ck.cam.setViewOffset(cw, ch, 0, Math.round(ch * 0.05), cw, ch);
      ck.cam.updateProjectionMatrix();

      ensureHip7(THREE);
      const T = engine._tmp || (engine._tmp = { v1: new THREE.Vector3(), v2: new THREE.Vector3(), v3: new THREE.Vector3(), e1: new THREE.Euler(), e2: new THREE.Euler(), q1: new THREE.Quaternion(), m4: new THREE.Matrix4() });
      if (!T.v3) T.v3 = new THREE.Vector3();
      if (!T.m4) T.m4 = new THREE.Matrix4();
      // Orbit rig around the destination at (0,0,-22). At lon=lat=0, zoom=1 it equals the old fixed cockpit view.
      const oLo = (p.ckOrbitLonDeg || 0) * DEG, oLa = (p.ckOrbitLatDeg || 0) * DEG;
      const camD = 22 / Math.max(0.25, p.ckCamZoom || 1);   // SKY-168: CK_MIN_ZOOM of index.html
      const rigP = T.v1.set(Math.cos(oLa) * Math.sin(oLo), Math.sin(oLa), Math.cos(oLa) * Math.cos(oLo)).multiplyScalar(camD).add(T.v2.set(0, 0, -22));
      ck.rig.position.copy(rigP);
      ck.rig.quaternion.setFromEuler(T.e1.set(-oLa, oLo, 0, "YXZ"));
      ck.cam.position.copy(rigP);
      ck.cam.quaternion.copy(ck.rig.quaternion).multiply(
        T.q1.setFromEuler(T.e2.set(-(p.ckPitchDeg || 0) * DEG, (p.ckYawDeg || 0) * DEG, (p.ckRollDeg || 0) * DEG, "YXZ"))
      );
      ck.cam.updateMatrixWorld(true);
      ck.celestialRoot.position.copy(rigP);

      // Orient background Milky Way toward destination RA/Dec
      const tObj = p.ckTargetObj;
      if (tObj) orientCelestial(THREE, ck.celestialRoot, tObj.ra, tObj.dec);
      ck.celestialRoot.updateMatrixWorld(true);
      T.m4.copy(ck.celestialRoot.matrixWorld).invert();
      const noseW = T.v3.set(0, 0, -1).normalize();

      ck.skyUniforms.uTime && (ck.skyUniforms.uTime.value = timeSec);
      ck.skyUniforms.uCosmicTint.value.set(cosmicTint[0], cosmicTint[1], cosmicTint[2]);
      ck.skyUniforms.uSpecOn.value = specOn;
      ck.skyUniforms.uSpecEnergy.value = specEnergy;
      ck.skyUniforms.uSpecTex.value = specTex;
      ck.skyUniforms.uHasSpecTex.value = specTex ? 1.0 : 0.0;
      ck.skyUniforms.uNightVision.value = nightVis;
      ck.skyUniforms.uRelBeta.value = relBeta;
      ck.skyUniforms.uRelGamma.value = relGamma;
      ck.skyUniforms.uRelVisibleOnly.value = relVis;
      ck.skyUniforms.uRelNoseWorld.value.copy(noseW);
      ck.skyUniforms.uSkyInvMat.value.setFromMatrix4(T.m4);

      ck.deepStarMat.uniforms.uDpr.value = dpr;
      ck.deepStarMat.uniforms.uRelBeta.value = relBeta;
      ck.deepStarMat.uniforms.uRelGamma.value = relGamma;
      ck.deepStarMat.uniforms.uRelVisibleOnly.value = relVis;
      ck.deepStarMat.uniforms.uRelNoseWorld.value.copy(noseW);
      ck.deepStarMat.uniforms.uNightVision.value = nightVis;
      ck.deepStarMat.uniforms.uSpecOn.value = specOn;
      ck.deepStarMat.uniforms.uSpecEnergy.value = specEnergy;
  
      // Advance 3D warp lines (dynamically accelerated by relativistic beta)
      const dt = Math.min(0.05, Math.max(0.004, p.dt || 0.016));
      const relBoost = relBeta > 0.05 ? relBeta : 0;
      const speed = p.ckFlying
        ? (11.5 * (p.ckSpeedMult || 1) * (1 + relBoost * 1.45))
        : (0.45 + relBoost * 9.5);
      const streakLen = p.ckFlying
        ? Math.min(6.4, 0.45 * (p.ckSpeedMult || 1) + relBoost * 2.6)
        : (0.14 + relBoost * 1.4);
      for (let i = 0; i < ck.warpMeta.length; i++) {
        const m = ck.warpMeta[i];
        m.z += dt * speed;
        if (m.z > 16) m.z -= 38;
        ck.warpPos[i * 6]     = m.x;
        ck.warpPos[i * 6 + 1] = m.y;
        ck.warpPos[i * 6 + 2] = m.z;
        ck.warpPos[i * 6 + 3] = m.x;
        ck.warpPos[i * 6 + 4] = m.y;
        ck.warpPos[i * 6 + 5] = m.z - streakLen;
      }
      ck.warpLines.geometry.attributes.position.needsUpdate = true;

      // Receding Origin Earth behind ship (+Z)
      const prog = Math.max(0, Math.min(1, p.ckProgress || 0));
      if (p.ckParked) {
        // SKY-170: zooming goes to and from the Earth itself (radius 2.4), low in the window at zoom 1 and nearer its middle
        // on either side; it is placed in the ship's own frame, so turning the view keeps it there
        const z = Math.max(0.25, Math.min(2, p.ckCamZoom || 1)), eD = 2.62 + (5.334 / z - 2.667) * (2.714 / 2.667), low = 0.5308 * Math.max(0, 1 - Math.abs(Math.log(z)) / 1.1);
        ck.origGroup.position.set(0, -Math.sin(low) * eD, -Math.cos(low) * eD).applyQuaternion(ck.rig.quaternion).add(ck.rig.position);
        ck.origGroup.scale.setScalar(2.4);
        ck.origGroup.visible = true;
      } else {
      // SKY-158: gone once the Earth could no longer be seen from the ship
      const origFade = p.ckOrigFade == null ? 1 : p.ckOrigFade;
      ck.origGroup.position.set(0, 0, 3.6 + prog * 18.0 + Math.max(0, camD - 22));   // SKY-170: stays behind a camera that backs off, not between it and the destination
      ck.origGroup.scale.setScalar(Math.max(0.28, 1.0 - prog * 0.65) * origFade);
      ck.origGroup.visible = origFade > 0;
      }
      ck.origGroup.rotation.y = timeSec * 0.16;
      ck.origClouds.rotation.y = timeSec * 0.06;

      // Destination Hero Object ahead (-Z) matching projectCockpitVec framing
      const tgtPx = 9 + Math.pow(prog, 2.1) * Math.min(cw, ch) * 0.22;
      const distAhead = 22.0;
      const heroR = (tgtPx * 0.65 * distAhead) / Math.max(120, focalPx);
      ck.heroGroup.position.set(0, 0, -distAhead);
      ck.heroGroup.scale.setScalar(heroR * (p.solarEpochRedGiant && tObj && tObj.id === "Sun" ? 1.65 : 1.0));
      if (p.ckParked) {
        clearBlackHoleFrame(ck.bhPass, ck.skyBox, ck.deepStarMat);
        ck.bhActive = false;
        ck.heroGroup.visible = false;
      } else {
        ck.heroGroup.visible = true;
        updateHeroTarget(THREE, tObj, p.ckTargetColor, timeSec, p);
      }
      {
        const tType = tObj ? tObj.type : "";
        const isDso = tType === "galaxy" || tType === "nebula" || tType === "cluster" || tType === "galaxy_cluster";
        const curDistLy = p.ckParked ? 0 : (Number.isFinite(p.ckCurDistLy) ? p.ckCurDistLy : 0);
        const arrLin = p.ckParked ? 0 : Math.min(1, Math.max(0, (prog - 0.35) / 0.50));
        const arr = arrLin * arrLin * (3 - 2 * arrLin);
        const bd = computeDeepSpaceBackdrop({ distLy: curDistLy, isDso, isBlackHole: !!ck.bhActive, arrival: arr, specOn: specOn > 0.5 });
        const mwScale = (global.SkyOneSpace && global.SkyOneSpace.SHARED_MW_SCALE) || 0.36;
        ck.skyUniforms.uExposure.value = bd.mwExp * mwScale;
        ck.skyUniforms.uFloor.value.set(bd.floor[0], bd.floor[1], bd.floor[2]);
        ck.skyBox.visible = !ck.bhActive && bd.showSkyBox;
        ck.deepStarMat.uniforms.uExposure.value = bd.starExp;
        ck.deepStarMat.uniforms.uLimit.value = bd.starLimit;
        if (ck.spaceStars) ck.spaceStars.visible = bd.starExp > 0.01;
        engine.renderer.setClearColor(bd.showSkyBox ? 0x04070e : 0x000000, p.cameraOn ? 0.0 : 1.0);
        const warpOp = p.ckFlying ? 0.62 * (0.15 + 0.85 * bd.starByDist) : 0;
        ck.warpLines.material.opacity = warpOp;
        ck.warpLines.visible = warpOp > 0.01;
      }
      if (ck.bhActive) { adaptPixelRatio(); engine.orbPerfActive = true; }

      engine.renderer.render(ck.scene, ck.cam);
      if (global.SkyRadarHud && global.SkyRadarHud.syncNow) global.SkyRadarHud.syncNow("cockpit3d");
      return;
    }

    if (mode === "system3d") {
      if (!ensureScene("system")) return;
      renderSystem(THREE, p, cw, ch);
      return;
    }

    if (mode === "orbit3d") {
      const orb = ensureScene("orbit");
      if (!orb) return;
      const dist = Math.max(1.03, Math.min(60, p.orbitDist || 2.85));
      const latR = Math.max(-89, Math.min(89, p.orbitLatDeg || 0)) * DEG;
      const lonR = (p.orbitLonDeg || 0) * DEG;

      orb.cam.near = dist < 1.35 ? 0.004 : (dist < 6 ? 0.02 : 0.2);
      orb.cam.far = 4000;
      const zoomT = Math.max(0, Math.min(1, (1.6 - dist) / 0.545));
      orb.cam.fov = 46 - zoomT * 7;
      orb.cam.aspect = cw / ch;
      orb.cam.updateProjectionMatrix();

      orb.cam.position.set(
        dist * Math.cos(latR) * Math.sin(lonR),
        dist * Math.sin(latR),
        dist * Math.cos(latR) * Math.cos(lonR)
      );
      orb.cam.lookAt(0, 0, 0);

      orb.skyUniforms.uCosmicTint.value.set(cosmicTint[0], cosmicTint[1], cosmicTint[2]);
      orb.skyUniforms.uSpecOn.value = specOn;
      orb.skyUniforms.uSpecEnergy.value = specEnergy;
      orb.skyUniforms.uSpecTex.value = specTex;
      orb.skyUniforms.uHasSpecTex.value = specTex ? 1.0 : 0.0;
      orb.skyUniforms.uNightVision.value = nightVis;

      orb.deepStarMat.uniforms.uDpr.value = dpr;
      orb.deepStarMat.uniforms.uRelBeta.value = 0.0;
      orb.deepStarMat.uniforms.uRelGamma.value = 1.0;
      orb.deepStarMat.uniforms.uNightVision.value = nightVis;
      orb.deepStarMat.uniforms.uSpecOn.value = specOn;
      orb.deepStarMat.uniforms.uSpecEnergy.value = specEnergy;
      
      const tObj = p.orbitTargetObj;
      ensureHip7(THREE);
      orb.celestialRoot.position.copy(orb.cam.position);
      const skyRD = p.orbitSkyRaDec || (tObj ? [tObj.ra, tObj.dec] : null);
      if (skyRD) orientCelestial(THREE, orb.celestialRoot, skyRD[0], skyRD[1]);
      orb.celestialRoot.updateMatrixWorld(true);
      const T = rtTmp(THREE);
      orb.cEqj.setFromMatrix4(orb.celestialRoot.matrixWorld).multiply(T.pswap);   // EQJ -> world, det +1

      const rt = p.orbitRt && tObj && p.orbitRt.bodyId === tObj.id ? p.orbitRt : null;
      if (rt && skyRD && NORTH_UP[tObj.id]) {
        orb.celestialRoot.quaternion.premultiply(northUpTurn(THREE, T.a.set(rt.P[0], rt.P[1], rt.P[2]).applyMatrix3(orb.cEqj)));
        orb.celestialRoot.updateMatrixWorld(true);
        orb.cEqj.setFromMatrix4(orb.celestialRoot.matrixWorld).multiply(T.pswap);
      }
      const retro = tObj && tObj.id === "Venus" ? -1 : 1;
      orb.exoCloudMesh.rotation.y = timeSec * 0.012;

      const sLen = Math.hypot(0.86, 0.28, 0.42);
      let sunX = 0.86 / sLen, sunY = 0.28 / sLen, sunZ = 0.42 / sLen;
      orb.rtActive = !!rt;
      if (rt) {
        const C = orb.cEqj;
        if (rt.sun) {
          T.v.set(rt.sun[0], rt.sun[1], rt.sun[2]).applyMatrix3(C).normalize();
          sunX = T.v.x; sunY = T.v.y; sunZ = T.v.z;
        }
        // planetRoot basis: X = node (lon 0 at W=0), Y = pole, Z = -PQ (east = -Z); spin = W about Y
        T.a.set(rt.Q[0], rt.Q[1], rt.Q[2]).applyMatrix3(C);
        T.b.set(rt.P[0], rt.P[1], rt.P[2]).applyMatrix3(C);
        T.c.set(-rt.PQ[0], -rt.PQ[1], -rt.PQ[2]).applyMatrix3(C);
        T.m4.makeBasis(T.a, T.b, T.c);
        orb.rtQuat.setFromRotationMatrix(T.m4);
        const over = p.orbitSpinOverride;   // SKY-122: the spin control turns the drawn globe only
        orb.spinRoot.rotation.set(0, over != null ? over : ((rt.W || 0) + (rt.texLon0 || 0)) * DEG, 0);
      } else {
        orb.spinRoot.rotation.set(0, retro * (p.orbitSpinRad || 0), 0);
      }
      orb.lastSun = { x: sunX, y: sunY, z: sunZ };
      if (tObj && tObj.type === "blackhole" && tObj.bh && orb.bhPass) {
        ["planetMesh", "earthCloudMesh", "exoMesh", "exoCloudMesh", "atmoMesh", "saturnRingMesh", "stellarGroup", "auroraMesh", "tailMesh", "promMesh"].forEach((k) => { if (orb[k]) orb[k].visible = false; });
        configureOrbitMoons(orb, "", timeSec, 0, sunX, sunY, sunZ);
        setPlanetFrame(orb, 0, null);
        orb.celestialRoot.updateMatrixWorld(true);
        setBlackHoleFrame(THREE, orb.scene, orb.bhPass, orb.cam, orb.deepStarMat, orb.skyBox, orb.celestialRoot,
          (_bh.zero || (_bh.zero = new THREE.Vector3())), 1 / 2.598, tObj.bh, (_bh.up || (_bh.up = new THREE.Vector3(0, 1, 0))), timeSec,
          { hawkingGlow: p.bhHawkingGlow || 0, specOn, specEnergy, specTex, hasSpecTex: specTex ? 1.0 : 0.0, nightVis });
        orb.bhActive = true;
      } else {
        orb.bhActive = false;
        clearBlackHoleFrame(orb.bhPass, orb.skyBox, orb.deepStarMat);
        updateOrbitTarget(THREE, tObj, p.orbitTargetColor, timeSec, dist, p.orbitFullLight ? 1.0 : 0.0, sunX, sunY, sunZ, p.orbitFxId || "", p.orbitFxT || 0, rt, nightVis);
        if (p.solarEpochRedGiant && tObj && tObj.id === "Sun") {
          orb.stellarGroup.scale.setScalar(1.58);
          if (orb.stellarMat && orb.stellarMat.uniforms && orb.stellarMat.uniforms.uStarColor) {
            orb.stellarMat.uniforms.uStarColor.value.set("#FF5B38");
            orb.stellarMat.uniforms.uUseTex.value = 0.0;
          }
          if (orb.starCoronaMat && orb.starCoronaMat.uniforms && orb.starCoronaMat.uniforms.uColor) {
            orb.starCoronaMat.uniforms.uColor.value.set("#FF4222");
          }
        } else if (orb.stellarGroup) {
          orb.stellarGroup.scale.setScalar(1.0);
        }
      }

      {
        const isDso = !!(tObj && (tObj.type === "galaxy" || tObj.type === "nebula" || tObj.type === "cluster"));
        const orbDistLy = Number.isFinite(p.orbitDistLy) ? p.orbitDistLy : 0;
        const bd = computeDeepSpaceBackdrop({ distLy: orbDistLy, isDso, isBlackHole: !!orb.bhActive, arrival: 1, specOn: specOn > 0.5 });
        const mwScale = (global.SkyOneSpace && global.SkyOneSpace.SHARED_MW_SCALE) || 0.36;
        orb.skyUniforms.uExposure.value = bd.mwExp * mwScale;
        orb.skyUniforms.uFloor.value.set(bd.floor[0], bd.floor[1], bd.floor[2]);
        orb.skyBox.visible = !orb.bhActive && bd.showSkyBox;
        orb.deepStarMat.uniforms.uExposure.value = bd.starExp;
        orb.deepStarMat.uniforms.uLimit.value = bd.starLimit;
        if (orb.spaceStars) orb.spaceStars.visible = bd.starExp > 0.01;
        engine.renderer.setClearColor(bd.showSkyBox ? 0x04070e : 0x000000, p.cameraOn ? 0.0 : 1.0);
      }

      // Pin (real-time only): the observer on Earth, or a landmark / observatory on the body being shown
      if (rt && tObj && p.orbitPin && !orb.bhActive) {
        latLonToObj(THREE, p.orbitPin.lat, p.orbitPin.lon - (rt.texLon0 || 0), T.v).multiplyScalar(1.003);
        orb.pinGroup.position.copy(T.v);
        orb.pinGroup.quaternion.setFromUnitVectors(T.a.set(0, 0, 1), T.v.normalize());
        orb.pinGroup.scale.setScalar(Math.max(0.35, Math.min(1.8, (dist - 1) * 0.45)));
        orb.pinGroup.visible = true;
      } else {
        orb.pinGroup.visible = false;
      }

      // Spacecraft sprites (Earth + real-time only): EQJ positions in Earth radii -> world through the same cEqj the Moon uses
      if (orb.craft) {
        try {
          const cl = rt && tObj && tObj.id === "Earth" && !orb.bhActive && Array.isArray(p.orbitCraft) ? p.orbitCraft : null;
          craftLayerUpdate(THREE, orb.craft, cl, orb.cEqj, cl ? p.orbitCraftTrack : null);
          orb.craftList = cl;
        } catch (e) { orb.craft.pts.visible = false; if (orb.craft.line) orb.craft.line.visible = false; orb.craft.out.n = 0; orb.craftList = null; }
      }

      // Per-frame info for the HUD / picking / debug (world sun, pole, camera + subsolar in body coordinates)
      orb.planetRoot.updateMatrixWorld(true);
      {
        const q = orb.spinRoot.getWorldQuaternion(T.q).invert();
        const lon0 = rt ? (rt.texLon0 || 0) : 0;
        const toBody = (vec, out) => {
          T.c.copy(vec).applyQuaternion(q);
          out.lat = Math.asin(Math.max(-1, Math.min(1, T.c.y))) * RAD;
          out.lon = Math.atan2(-T.c.z, T.c.x) * RAD + lon0;
          return out;
        };
        const camBody = toBody(T.b.copy(orb.cam.position).normalize(), {});
        const subsolarBody = toBody(T.b.set(sunX, sunY, sunZ), {});
        const pole = T.b.set(0, 1, 0).applyQuaternion(orb.planetRoot.getWorldQuaternion(T.q2));
        orb.info = { rt: !!rt, sunWorld: [sunX, sunY, sunZ], poleWorld: [pole.x, pole.y, pole.z], camBody, subsolarBody };
      }

      // Solar prominence arch: sits on the limb, facing the camera
      if (orb.promMesh.visible) {
        const camDir = orb.cam.position.clone().normalize();
        const right = new THREE.Vector3().crossVectors(camDir, new THREE.Vector3(0, 1, 0)).normalize();
        orb.promMesh.position.copy(right).multiplyScalar(0.99);
        orb.promMesh.lookAt(orb.cam.position);
        orb.promMesh.rotateZ(Math.PI / 2);
      }

      // Adaptive resolution (orbit only): drop pixel ratio when frames run slow, recover when fast
      adaptPixelRatio();
      engine.orbPerfActive = true;

      engine.renderer.render(orb.scene, orb.cam);
      if (global.SkyRadarHud && global.SkyRadarHud.syncNow) global.SkyRadarHud.syncNow("orbit3d");
      if (orb.craft && orb.craftList) { try { craftLayerProject(THREE, orb.craft, orb.craftList, orb.cam, cw, ch, 1); } catch (e) { orb.craft.out.n = 0; } }
      else if (orb.craft) orb.craft.out.n = 0;
    }
  };

  /* Sun direction used by the orbit renderer, in the camera lon/lat convention */
  engine.getOrbitSunLonLat = function () {
    const ls = engine.orbit && engine.orbit.lastSun;
    if (ls) return { lon: Math.atan2(ls.x, ls.z) * RAD, lat: Math.asin(Math.max(-1, Math.min(1, ls.y))) * RAD };
    const sLen = Math.hypot(0.86, 0.28, 0.42);
    return { lon: Math.atan2(0.86, 0.42) * RAD, lat: Math.asin(0.28 / sLen) * RAD };
  };

  /* Camera lon/lat (deg) that faces the equirect texture coordinate (u,v) of body `bodyId`,
     accounting for axial tilt and the current spin. */
  engine.getOrbitViewForUv = function (u, v, bodyId, spinRadOverride) {
    const THREE = global.THREE;
    if (!THREE) return null;
    const look = BODY_LOOK[bodyId] || { tilt: 0 };
    const p = engine.lastParams || {};
    const retro = bodyId === "Venus" ? -1 : 1;
    const lat = (v - 0.5) * 180;
    const lon = u * 360 - 180;
    const d = latLonToObj(THREE, lat, lon, new THREE.Vector3());
    if (p.orbitRt && engine.orbit && engine.orbit.rtActive && typeof spinRadOverride !== "number") {
      engine.orbit.spinRoot.updateMatrixWorld(true);
      const w = engine.orbit.spinRoot.localToWorld(d);
      return { latDeg: Math.asin(Math.max(-1, Math.min(1, w.y))) * RAD, lonDeg: Math.atan2(w.x, w.z) * RAD };
    }
    const spin = typeof spinRadOverride === "number" ? spinRadOverride : (p.orbitSpinRad || 0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, retro * spin, 0));
    const qt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, (NORTH_UP[bodyId] ? 0 : look.tilt) * DEG));
    d.applyQuaternion(q).applyQuaternion(qt);
    return { latDeg: Math.asin(Math.max(-1, Math.min(1, d.y))) * RAD, lonDeg: Math.atan2(d.x, d.z) * RAD };
  };

  /* ---- real-time orbit helpers (see assets/orbit-realtime.js) ---- */
  engine.getOrbitInfo = function () {
    const o = engine.orbit;
    return o && o.info ? JSON.parse(JSON.stringify(o.info)) : null;
  };
  /* camera lat/lon (deg, orbit convention) that looks at the body-fixed point (lat, lon) given the current spin */
  engine.worldDirForBodyLatLon = function (lat, lon) {
    const THREE = global.THREE, o = engine.orbit;
    if (!THREE || !o) return null;
    o.spinRoot.updateMatrixWorld(true);
    const lon0 = (engine.lastParams && engine.lastParams.orbitRt && engine.lastParams.orbitRt.texLon0) || 0;
    const w = o.spinRoot.localToWorld(latLonToObj(THREE, lat, lon - lon0, new THREE.Vector3()));
    return { latDeg: Math.asin(Math.max(-1, Math.min(1, w.y))) * RAD, lonDeg: Math.atan2(w.x, w.z) * RAD };
  };
  /* ray from the camera through NDC (x, y) against the unit sphere -> body-fixed {lat, lon} or null */
  engine.pickOrbitSurface = function (ndcX, ndcY) {
    const THREE = global.THREE, o = engine.orbit;
    if (!THREE || !o || !o.info || !o.info.rt) return null;
    o.cam.updateMatrixWorld(true);
    o.spinRoot.updateMatrixWorld(true);
    const ray = new THREE.Ray(o.cam.position.clone(), new THREE.Vector3(ndcX, ndcY, 0.5).unproject(o.cam).sub(o.cam.position).normalize());
    const hit = ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), new THREE.Vector3());
    if (!hit) return null;
    const l = o.spinRoot.worldToLocal(hit.clone()).normalize();
    const lon0 = (engine.lastParams && engine.lastParams.orbitRt && engine.lastParams.orbitRt.texLon0) || 0;
    return { lat: Math.asin(Math.max(-1, Math.min(1, l.y))) * RAD, lon: Math.atan2(-l.z, l.x) * RAD + lon0 };
  };
  /* camera lat/lon that looks at EQJ unit vector v when the sky is anchored on (raA, decA) */
  engine.orbitViewForEqj = function (raA, decA, v, northEqj) {   // northEqj: that body's pole, for a north-up frame
    const THREE = global.THREE;
    if (!THREE) return null;
    const m = eqjToWorldMat(THREE, raA, decA);
    const w = new THREE.Vector3(v[0] != null ? v[0] : v.x, v[1] != null ? v[1] : v.y, v[2] != null ? v[2] : v.z).applyMatrix3(m).normalize();
    if (northEqj) w.applyQuaternion(northUpTurn(THREE, new THREE.Vector3(northEqj.x, northEqj.y, northEqj.z).applyMatrix3(m)));
    return { latDeg: Math.asin(Math.max(-1, Math.min(1, w.y))) * RAD, lonDeg: Math.atan2(w.x, w.z) * RAD };
  };
  /* ---- Solar System orrery API ---- */
  engine.setSystemOrbit = function (id, buf) {
    const S = engine.system, SS = global.SkySolarSystem;
    if (!S || !SS || !S.orbitById[id]) return false;
    const o = S.orbitById[id];
    o.raw.set(buf);
    sysRemapOrbit(SS, o, S.lastScale || (engine.lastParams && engine.lastParams.sysFrame && engine.lastParams.sysFrame.scale) || "log");
    o.ready = true;
    return true;
  };
  engine.SYS_ZONES = SYS_ZONES;
  /* SKY-108: drawn radius of a moon's globe in world units (0 when not drawn) */
  engine.moonRadiusWorld = function (id) {
    const S = engine.system, m = S && S.moonMeshes[id];
    if (String(id).indexOf("ast:") === 0) return AST_R;   // SKY-109: known before the mesh is in
    const pb = S && global.SkyMoons && global.SkyMoons.byId(id);
    // SKY-236: a small moon has no globe until it is chosen, so its size is answered without one
    if (!pb || (pb.major && (!m || !m.visible))) return 0;
    return S.byBody[pb.parent].group.scale.x * pb.rKm / global.SkyMoons.PARENT_KM[pb.parent];
  };
  /* SKY-102: world radius of the true-scale Earth (universe level "earth"), 0 until built */
  engine.earthRadiusWorld = function () {
    const S = engine.system, L = S && S.uni && S.uni.levels && S.uni.levels.earth;
    return L && L.earth ? L.earth.RE : 0;
  };
  /* SKY-101 (tests): redraw the map and read one body's disc back in the same task (the buffer is not preserved).
     Returns the share of burnt pixels (top channel >= 250), mean and standard deviation of luminance inside 93 % of the
     radius, the centre and outer-ring means, and the share of pixels brighter than 40. */
  engine.readBodyPixels = function (id) {
    const S = engine.system, b = S && S.byBody[id], p = engine.lastParams;
    if (!b || !p || p.skyMode !== "system3d") return null;
    engine.render(p);
    const gl = engine.renderer.getContext(), cam = S.cam, ch = Math.max(1, p.ch || engine.ch);
    const v = b.world.clone().project(cam), d = Math.max(1e-9, b.world.distanceTo(cam.position));
    const wpp = (2 * Math.tan(25 * DEG)) / ch, k = gl.drawingBufferHeight / ch;
    const rad = (b.group.scale.x / (wpp * d)) * k, W2 = gl.drawingBufferWidth, H2 = gl.drawingBufferHeight;
    const cx = (v.x + 1) * 0.5 * W2, cy = (v.y + 1) * 0.5 * H2, R = rad * 0.93;   // GL rows run bottom-up, like NDC y
    const x0 = Math.max(0, Math.floor(cx - R)), y0 = Math.max(0, Math.floor(cy - R));
    const w = Math.min(W2, Math.ceil(cx + R)) - x0, h = Math.min(H2, Math.ceil(cy + R)) - y0;
    if (w < 2 || h < 2) return null;
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(x0, y0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const flat = 1 - (((global.SkyBodies && global.SkyBodies.LOOK[id]) || {}).flat || 0);
    let n = 0, burnt = 0, sum = 0, sq = 0, lit = 0, cn = 0, cs = 0, en = 0, es = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x + x0 + 0.5 - cx, dy = (y + y0 + 0.5 - cy) / flat, q = Math.hypot(dx, dy) / Math.max(1, R);
      if (q > 1) continue;
      const i = (y * w + x) * 4, r = buf[i], g = buf[i + 1], bl = buf[i + 2], lum = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
      n++; sum += lum; sq += lum * lum;
      if (Math.max(r, g, bl) >= 250) burnt++;
      if (lum > 40) lit++;
      if (q < 0.35) { cn++; cs += lum; } else if (q > 0.85) { en++; es += lum; }
    }
    if (!n) return null;
    const mean = sum / n;
    return { r: rad, burnt: burnt / n, mean, sd: Math.sqrt(Math.max(0, sq / n - mean * mean)), lit: lit / n, center: cn ? cs / cn : 0, edge: en ? es / en : 0, hasMap: !!(b.mat.uniforms.uHasMap && b.mat.uniforms.uHasMap.value) };
  };
  engine.getSystemScreen = function () {
    const S = engine.system;
    if (!S) return { bodies: [], aux: null };
    return S.screenOut || (S.screenOut = { bodies: S.screen, aux: S.aux });
  };
  /* WP7: projected spacecraft sprites of the active scene ("orbit" | "system"), CSS px */
  engine.getCraftScreen = function (scope) {
    const L = scope === "orbit" ? (engine.orbit && engine.orbit.craft) : (engine.system && engine.system.craft);
    return L ? L.out : { n: 0, items: [] };
  };
  engine.debugCraft = function () {
    const o = engine.orbit, S = engine.system, ck = engine.cockpit;
    return {
      orbit: o && o.craft ? { n: o.craft.out.n, visible: o.craft.pts.visible, line: !!(o.craft.line && o.craft.line.visible), pin: !!(o.pinGroup && o.pinGroup.visible) } : null,
      system: S && S.craft ? { n: S.craft.out.n, visible: S.craft.pts.visible } : null,
      hero: ck ? {
        craft: !!(ck.craftHero && ck.craftHero.visible), stellar: !!(ck.stellarGroup && ck.stellarGroup.visible),
        model: ck.craftModel ? { id: ck.craftModel.id, arch: ck.craftModel.arch, verts: ck.craftModel.verts, draws: ck.craftModel.draws, parts: ck.craftModel.parts } : null,
        file: ck.craftFile ? { name: ck.craftFile.name, ready: !!ck.craftFile.model, failed: ck.craftFile.failed, triangles: ck.craftFile.model ? ck.craftFile.model.triangles : 0 } : null,
      } : null,
    };
  };
  engine.getUniverseScreen = function () {
    const S = engine.system;
    return (S && S.uni && S.uni.out) || { level: "solar", n: 0, items: [] };
  };
  engine.uniClearFail = function () { const S = engine.system, U = S && S.uni; if (U) { delete U.levels[U.failed]; U.failed = ""; } };
  engine.uniStatus = function () {
    const S = engine.system, U = S && S.uni;
    if (!U) return { ready: false, failed: "", level: "solar" };
    const L = U.levels[U.out.level];
    return { ready: true, failed: U.failed || "", failMsg: U.failMsg || "", level: U.out.level, points: U.pointCount, built: Object.keys(U.levels), pr: engine.renderer.getPixelRatio(),
      buildMs: U.buildMs, layers: L && L.layers ? L.layers : { ngc: 0, lv: 0, bg: 0 } };
  };
  /* drop the built levels in `ids` (their data changed); they are rebuilt on the next frame that shows them. Returns the count. */
  engine.uniInvalidate = function (ids) {
    const S = engine.system, U = S && S.uni;
    if (!U) return 0;
    let n = 0;
    (ids || []).forEach((id) => {
      const L = U.levels[id];
      if (!L) return;
      if (L.lgHeroes) { L.lgHeroes.dispose(); L.lgHeroes = null; }
      if (L.group) {
        U.root.remove(L.group);
        L.group.traverse((o) => {
          if (o.geometry && !o.geometry._shared) o.geometry.dispose();
          const m = o.material;
          if (m && m !== U.pointMat && m !== U.galMat) m.dispose();
        });
      }
      U.pointCount -= L.points || 0;
      delete U.levels[id];
      delete U.buildMs[id];
      U.levelList = (U.levelList || []).filter((x) => x !== L);
      n++;
    });
    if (U.galGeo && (ids || []).some((id) => id === "lani" || id === "universe")) { U.galGeo.geo.dispose(); U.galGeo = null; }
    return n;
  };
  /* nearest galaxy point of the current level within rPx CSS px of (x, y); null if none. Costs one projection per point: taps only. */
  function uniPointXY(S, U, pk, j, out) {
    const cam = S.cam, e = cam.matrixWorldInverse.elements, k = pk.k, pos = pk.pos;
    let x = pos[j * 3] * k, y = pos[j * 3 + 1] * k, z = pos[j * 3 + 2] * k;
    const L = U.levels[U.out.level];
    if (L && L.xfOn) { const m = L.group.matrixWorld.elements, x0 = x, y0 = y, z0 = z; x = m[0] * x0 + m[4] * y0 + m[8] * z0 + m[12]; y = m[1] * x0 + m[5] * y0 + m[9] * z0 + m[13]; z = m[2] * x0 + m[6] * y0 + m[10] * z0 + m[14]; }   // SKY-065
    const cx = e[0] * x + e[4] * y + e[8] * z + e[12], cy = e[1] * x + e[5] * y + e[9] * z + e[13], cz = e[2] * x + e[6] * y + e[10] * z + e[14];
    if (cz >= -1e-6) { out.vis = false; return false; }
    const P = cam.projectionMatrix.elements, w = -cz;
    const nx = (P[0] * cx) / w, ny = (P[5] * cy) / w;
    out.x = (nx * 0.5 + 0.5) * U.cw; out.y = (0.5 - ny * 0.5) * U.ch;
    out.vis = Math.abs(nx) <= 1.05 && Math.abs(ny) <= 1.05 && w < cam.far;
    return true;
  }
  /* SKY-238: the nearest point of engine.uniExtra to a tap, as its index; -1 if none */
  engine.uniExtraPick = function (x, y, rPx) {
    const S = engine.system, U = S && S.uni, L = U && U.levels[U.out.level];
    if (!L || !L.exo || !L.exo.visible) return -1;
    const pos = L.exo.geometry.attributes.position, pk = { pos: pos.array, k: 1 }, o = { x: 0, y: 0, vis: false };
    let best = -1, bd = rPx;
    for (let j = 0; j < pos.count; j++) {
      if (!uniPointXY(S, U, pk, j, o) || !o.vis) continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < bd) { bd = d; best = j; }
    }
    return best;
  };
  engine.uniPick = function (x, y, rPx) {
    const S = engine.system, U = S && S.uni, L = U && U.levels[U.out.level], pk = L && L.pick;
    if (!pk) return null;
    const o = { x: 0, y: 0, vis: false };
    let best = -1, bd = 1e9, bs = 0;
    for (let j = 0; j < pk.n; j++) {
      if (!uniPointXY(S, U, pk, j, o) || !o.vis) continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d > rPx) continue;
      if (d < bd - 1 || (d <= bd + 1 && pk.size[j] > bs)) { best = j; bd = d; bs = pk.size[j]; }
    }
    return best < 0 ? null : { src: pk.src[best], i: pk.ref[best], x: 0, y: 0, d: bd };
  };
  engine.uniPointScreen = function (src, i) {
    const S = engine.system, U = S && S.uni, L = U && U.levels[U.out.level], pk = L && L.pick;
    if (!pk) return null;
    if (!pk.idx) { pk.idx = new Map(); for (let j = 0; j < pk.n; j++) pk.idx.set(pk.src[j] * 1e7 + pk.ref[j], j); }
    const j = pk.idx.get(src * 1e7 + i);
    if (j === undefined) return null;
    const o = { x: 0, y: 0, vis: false };
    if (!uniPointXY(S, U, pk, j, o)) return { x: 0, y: 0, vis: false };
    return o;
  };
  /* SKY-262: expose exact rendered world radius of a system body (for pixel-matched orbit3d <-> system3d seam) */
  engine.getSystemBodyRadius = function (id, level, ch) {
    if (level === "earth") {
      if (id === "Earth") {
        if (engine.earthRadiusWorld) {
          const r = engine.earthRadiusWorld();
          if (r > 0) return r;
        }
        const SS = global.SkySolarSystem, CM = global.SkyCosmicMap;
        const lv = CM && CM.levelById && CM.levelById.earth;
        if (SS && lv && lv.radiusLy) {
          const Rf = SS.mapRadius("log", SS.SCALES.log.frameAU);
          return Rf * 6371 / (lv.radiusLy * UNI_KM_PER_LY);
        }
      }
      return 0;
    }
    const S = engine.system;
    if (!S) return 0;
    const b = S.byBody && S.byBody[id];
    if (!b) return 0;
    const lockD = 1.2;
    const h = Math.max(1, ch || (engine.renderer && engine.renderer.domElement ? engine.renderer.domElement.clientHeight : 768));
    const wpp = (2 * Math.tan(25 * DEG)) / h;
    return b.pxR * 2.4 * wpp * lockD;
  };
  engine.debugSystem = function () {
    const S = engine.system, SS = global.SkySolarSystem;
    if (!S || !SS) return null;
    const f = engine.lastParams && engine.lastParams.sysFrame;
    const bodies = {};
    S.bodies.forEach((b) => {
      const pole = new global.THREE.Vector3(0, 1, 0).applyQuaternion(b.orient.quaternion);
      bodies[b.id] = { world: [b.world.x, b.world.y, b.world.z], r: b.group.scale.x, visible: b.group.visible, pole: [pole.x, pole.y, pole.z] };
    });
    return {
      scale: S.gridScale, pr: engine.renderer.getPixelRatio(), focus: [S.focus.x, S.focus.y, S.focus.z],
      cam: { pos: [S.cam.position.x, S.cam.position.y, S.cam.position.z], fov: S.cam.fov },
      mot: S.motLines ? { on: S.motOn, seq: S.motSeq, visible: S.motLines.filter((l) => l.visible).length, n: S.motN, drawN: S.motCount, first: Array.from(S.motPos[2].subarray(0, 3)), last: Array.from(S.motPos[2].subarray(Math.max(0, S.motCount - 1) * 3, S.motCount * 3)) } : null, far: S.cam.far,
      orbitsVisible: S.orbits.filter((o) => o.line.visible).length,
      bodies, orbitsReady: S.orbits.filter((o) => o.ready).map((o) => o.id), gridVisible: S.grid.visible, frameScale: f ? f.scale : null,
      gridAngleDeg: new global.THREE.Vector3(0, 1, 0).applyQuaternion(S.grid.quaternion).angleTo(new global.THREE.Vector3(0, 1, 0)) / DEG,
      gridNormal: (function () { const v = new global.THREE.Vector3(0, 1, 0).applyQuaternion(S.grid.quaternion); return [v.x, v.y, v.z]; })(),
      drop: { visible: S.drop.visible, seg: Array.from(S.dropPos) },
      up: [S.cam.up.x, S.cam.up.y, S.cam.up.z], farPlane: S.cam.far,
    };
  };
  /* debug: the system camera's view direction as an ICRS unit vector (the backdrop is registered to the EQJ sky) */
  engine.debugUniMotion = function () {
    const U = engine.system && engine.system.uni, L = U && U.levels.neigh;
    if (!L || !L.mot) return null;
    const M = L.mot; let lit = 0;
    for (let i = 0; i < M.N; i++) if (M.mcol[i * 3] + M.mcol[i * 3 + 1] + M.mcol[i * 3 + 2] > 0) lit++;
    return { N: M.N, lit, T: M.T, F: M.F, matched: M.mi ? M.mi.filter((x) => x >= 0).length : 0 };
  };
  engine.debugSysCamInertial = function () {
    const THREE = global.THREE, S = engine.system;
    if (!THREE || !S) return null;
    const T = rtTmp(THREE);
    const m = new THREE.Matrix3().setFromMatrix4(S.celestialRoot.matrixWorld).multiply(T.pswap);
    const w = new THREE.Vector3(); S.cam.getWorldDirection(w);
    const v = w.applyMatrix3(m.clone().invert()).normalize();
    return [v.x, v.y, v.z];
  };
  engine.debugProjectRaDecSys = function (ra, dec) {
    const THREE = global.THREE, S = engine.system;
    if (!THREE || !S) return null;
    const T = rtTmp(THREE), r = ra * DEG, d = dec * DEG;
    const m = new THREE.Matrix3().setFromMatrix4(S.celestialRoot.matrixWorld).multiply(T.pswap);
    const w = new THREE.Vector3(Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)).applyMatrix3(m).normalize();
    const pr = S.cam.position.clone().add(w.clone().multiplyScalar(1000)).project(S.cam);
    return { x: pr.x, y: pr.y, z: pr.z, world: [w.x, w.y, w.z] };
  };
  /* debug: NDC of the J2000 direction (ra, dec in degrees) in the last rendered orbit frame */
  engine.debugProjectRaDec = function (ra, dec) {
    const THREE = global.THREE, o = engine.orbit;
    if (!THREE || !o) return null;
    const r = ra * DEG, d = dec * DEG;
    const w = new THREE.Vector3(Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)).applyMatrix3(o.cEqj).normalize();
    const pr = o.cam.position.clone().add(w.clone().multiplyScalar(1000)).project(o.cam);
    return { x: pr.x, y: pr.y, z: pr.z, world: [w.x, w.y, w.z] };
  };
  /* debug: NDC of a J2000 direction in the last rendered cockpit frame */
  engine.debugProjectRaDecCk = function (ra, dec) {
    const THREE = global.THREE, ck = engine.cockpit;
    if (!THREE || !ck) return null;
    const T = rtTmp(THREE), r = ra * DEG, d = dec * DEG;
    const m = new THREE.Matrix3().setFromMatrix4(ck.celestialRoot.matrixWorld).multiply(T.pswap);
    const w = new THREE.Vector3(Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)).applyMatrix3(m).normalize();
    const pr = ck.cam.getWorldPosition(new THREE.Vector3()).add(w.multiplyScalar(1000)).project(ck.cam);
    return { x: pr.x, y: pr.y, z: pr.z };
  };
  /* debug: dome2d horizon-frame vector (x east?, y up, z) of a catalogue RA/Dec using the last dome skyGroup matrix */
  engine.debugDomeLocalToWorld = function (ra, dec) {
    const THREE = global.THREE, d = engine.dome;
    if (!THREE || !d) return null;
    const l = raDecToLocalVec(ra, dec);
    const w = new THREE.Vector3(l[0], l[1], l[2]).applyMatrix4(d.skyGroup.matrix);
    return [w.x, w.y, w.z];
  };
  engine.getOrbitCamDir = function () {
    const o = engine.orbit; if (!o) return null;
    const d = o.cam.position.clone().normalize();
    return [d.x, d.y, d.z];
  };
  /* project a body-fixed point (lat, lon) / a moon to NDC for debugging */
  engine.debugProjectBody = function (lat, lon) {
    const THREE = global.THREE, o = engine.orbit; if (!THREE || !o) return null;
    o.spinRoot.updateMatrixWorld(true);
    const w = o.spinRoot.localToWorld(latLonToObj(THREE, lat, lon, new THREE.Vector3()));
    const pr = w.clone().project(o.cam);
    return { x: pr.x, y: pr.y, z: pr.z, world: [w.x, w.y, w.z] };
  };
  /* where each drawn moon is on a cw x ch screen; vis is false while the planet (radius 1) is in front of it */
  engine.getOrbitMoonScreen = function (cw, ch) {
    const THREE = global.THREE, o = engine.orbit; if (!THREE || !o) return [];
    const out = [], pr = new THREE.Vector3(), d = new THREE.Vector3();
    o.cam.updateMatrixWorld(true);
    const eye = o.cam.position;
    for (const m of o.moonMeshes) {
      if (!m.visible) continue;
      pr.copy(m.position).project(o.cam);
      d.copy(m.position).sub(eye);
      const len = d.length(); d.divideScalar(len);
      const along = -eye.dot(d), miss2 = eye.lengthSq() - along * along;
      const hidden = along > 0 && miss2 < 1 && along - Math.sqrt(1 - miss2) < len;
      const px = (m.scale.x / (len * Math.tan((o.cam.fov * Math.PI) / 360))) * (ch / 2);
      out.push({ id: m.userData.moonId, x: ((pr.x + 1) / 2) * cw, y: ((1 - pr.y) / 2) * ch, r: px, vis: !hidden && pr.z < 1 });
    }
    return out;
  };
  /* SKY-123: what a tap at (x, y) on a cw x ch screen hits on Saturn's rings in the 3D planet view: {km} from the
     planet's centre, or null when it misses them or the globe is in front */
  engine.pickOrbitRing = function (x, y, cw, ch) {
    const THREE = global.THREE, o = engine.orbit, R = global.SkyRings;
    if (!THREE || !o || !o.saturnRingMesh.visible) return null;
    o.cam.updateMatrixWorld(true);
    o.planetRoot.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2((x / cw) * 2 - 1, 1 - (y / ch) * 2), o.cam);
    const ray = rc.ray.clone().applyMatrix4(new THREE.Matrix4().copy(o.saturnRingMesh.matrixWorld).invert());
    const t = -ray.origin.z / ray.direction.z;   // the ring lies in its own XY plane, units are planet radii
    if (!(t > 0)) return null;
    const at = ray.origin.clone().addScaledVector(ray.direction, t), r = Math.hypot(at.x, at.y);
    if (r < R.INNER || r > R.OUTER) return null;
    const hit = o.planetMesh.visible ? rc.intersectObject(o.planetMesh)[0] : null;
    if (hit && hit.distance < at.applyMatrix4(o.saturnRingMesh.matrixWorld).distanceTo(rc.ray.origin)) return null;
    return { km: r * R.R_SATURN_KM };
  };
  /* SKY-159 (tests): the picture the globe of the 3D surface view is wearing */
  engine.debugOrbitBody = function () {
    const m = engine.orbit && engine.orbit.planetMesh, u = m && m.visible && m.material.uniforms, t = u && u.uMap && u.uMap.value;
    return u ? { defines: Object.keys(m.material.defines || {}), map: (t && t.image && t.image.src) || "" } : null;
  };
  engine.debugCockpitHero = function () {
    const ck = engine.cockpit; if (!ck || !ck.planetMeshes) return null;
    const planet = Object.keys(ck.planetMeshes).find((k) => ck.planetMeshes[k].visible) || null;
    const mat = planet && ck.planetMaterials[planet], tex = mat && mat.uniforms && mat.uniforms.uMap.value;
    return { planet, stellar: ck.stellarGroup.visible, hd: !!tex && tex === engine.textures[planet.toLowerCase() + "_map_hd"],
      shared: Object.keys((engine.globe && engine.globe.planets) || {}).concat(Object.keys((engine.dome && engine.dome.planets) || {})) };
  };
  /* the angle each scene is drawing its globe at (rad) */
  engine.debugSpin = function () {
    const o = engine.orbit, ck = engine.cockpit, S = engine.system;
    const k = ck && ck.planetMeshes && Object.keys(ck.planetMeshes).find((id) => ck.planetMeshes[id].visible);
    const hero = k ? ck.planetMeshes[k].children[0].rotation.y : null;
    return { orbit: o ? o.spinRoot.rotation.y : null, cockpit: hero, system: S && S.spinId && S.byBody[S.spinId] ? S.byBody[S.spinId].spin.rotation.y : null };
  };
  engine.debugMoonNdc = function () {
    const o = engine.orbit; if (!o) return [];
    return o.moonMeshes.map((m, i) => { if (!m.visible) return null; const pr = m.position.clone().project(o.cam); return { x: pr.x, y: pr.y, wp: [m.position.x, m.position.y, m.position.z] }; });
  };
  engine.debugOrbitUniforms = function () {
    const o = engine.orbit; if (!o) return null;
    const out = { planet: {}, aurora: {}, cloud: {}, stellar: {}, ring: null, aurVisible: o.auroraMesh.visible, promVisible: o.promMesh.visible };
    Object.keys(o.planetMats).forEach((k) => { const u = o.planetMats[k].uniforms; out.planet[k] = { uHasLive: u.uHasLive.value, uSeasonal: u.uSeasonal.value, uCapN: u.uCapN.value, uCapS: u.uCapS.value, uAcb: u.uAcb.value, uCloudDrift: u.uCloudDrift.value, uSunDir: u.uSunDir.value.toArray() }; });
    const a = o.auroraMat.uniforms; out.aurora = { uHasGrid: a.uHasGrid.value, uIntensity: a.uIntensity.value, uOvalLat: a.uOvalLat.value };
    out.cloud = { uHasLive: o.earthCloudMat.uniforms.uHasLive.value };
    const s = o.stellarMat.uniforms; out.stellar = { uSpotsLive: s.uSpotsLive.value, uSpots: s.uSpots.value.map((v) => [v.x, v.y, v.z, v.w]) };
    out.ringN = o.saturnRingMat.uniforms.uRingN.value.toArray();
    return out;
  };

  /* ---- live data setters (textures / small state pushed from index.html) ---- */
  engine.setEarthLiveClouds = function (canvas, meta) {
    const THREE = global.THREE;
    if (!THREE || !canvas) return;
    engine.textures = engine.textures || {};
    const old = engine.textures.earth_live_clouds;
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    engine.textures.earth_live_clouds = tex;
    engine.liveClouds = meta || {};
    if (old && old.dispose) old.dispose();
  };
  engine.setEarthLiveAurora = function (d) {
    const THREE = global.THREE;
    if (!THREE) return;
    const old = engine.liveAurora && engine.liveAurora.tex;
    if (!d || (!d.grid && d.kp == null)) { engine.liveAurora = null; if (old) old.dispose(); return; }
    let tex = null;
    if (d.grid) {
      tex = new THREE.DataTexture(d.grid.data, d.grid.w, d.grid.h, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
    }
    engine.liveAurora = { tex, kp: d.kp != null ? d.kp : null, obsTime: d.obsTime || null };
    if (old) old.dispose();
  };
  engine.setSunLive = function (d) { engine.sunLive = d && d.spots ? d : null; };
  engine.setMarsSeason = function (d) { engine.marsSeason = d || null; };

  engine.setSpectrumTexture = function (bandId, url) {
    if (!bandId || !url || !engine.isReady() || !global.THREE) return;
    engine.specTextures = engine.specTextures || {};
    engine.specPending = engine.specPending || {};
    if (engine.specTextures[bandId] || engine.specPending[bandId] === url) return;
    engine.specPending[bandId] = url;
    try {
      const THREE = global.THREE;
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      loader.load(url, (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        engine.specTextures[bandId] = tex;
        delete engine.specPending[bandId];
      }, undefined, () => {
        delete engine.specPending[bandId];
      });
    } catch (_) { delete engine.specPending[bandId]; }
  };

  engine.renderOffscreenSnapshot = function (targetW, targetH) {
    if (!engine.isReady() || !engine.renderer || !engine.lastParams) return null;
    const prevW = engine.cw, prevH = engine.ch, prevDpr = engine.dpr;
    try {
      const w = Math.max(64, Math.round(targetW || 3840));
      const h = Math.max(64, Math.round(targetH || 2160));
      engine.renderer.setPixelRatio(1);
      engine.renderer.setSize(w, h, false);
      const pClone = Object.assign({}, engine.lastParams, { cw: w, ch: h });
      engine.render(pClone);
      if (!engine.snapshotCanvas) engine.snapshotCanvas = document.createElement("canvas");
      engine.snapshotCanvas.width = engine.canvas.width;
      engine.snapshotCanvas.height = engine.canvas.height;
      const sctx = engine.snapshotCanvas.getContext("2d");
      if (sctx) {
        sctx.clearRect(0, 0, engine.snapshotCanvas.width, engine.snapshotCanvas.height);
        sctx.drawImage(engine.canvas, 0, 0);
      }
      return engine.snapshotCanvas;
    } catch (_) {
      return null;
    } finally {
      try {
        engine.renderer.setPixelRatio(prevDpr);
        engine.renderer.setSize(prevW, prevH, false);
        if (engine.lastParams) engine.render(engine.lastParams);
      } catch (_) {}
    }
  };

  engine.getOrbitPerf = function () {
    return { emaMs: engine.orbEma || 0, pixelRatio: engine.renderer ? engine.renderer.getPixelRatio() : 0, hdLru: (engine.hdLru || []).slice() };
  };

  engine.getCanvas = function () {
    return engine.canvas;
  };

  engine.captureSnapshot = function () {
    if (!engine.isReady() || !engine.canvas || engine.canvas.width < 2 || engine.canvas.height < 2) return null;
    try {
      if (engine.lastParams) engine.render(engine.lastParams);
      if (!engine.snapshotCanvas) engine.snapshotCanvas = document.createElement("canvas");
      if (engine.snapshotCanvas.width !== engine.canvas.width || engine.snapshotCanvas.height !== engine.canvas.height) {
        engine.snapshotCanvas.width = engine.canvas.width;
        engine.snapshotCanvas.height = engine.canvas.height;
      }
      const sctx = engine.snapshotCanvas.getContext("2d");
      if (sctx) {
        sctx.clearRect(0, 0, engine.snapshotCanvas.width, engine.snapshotCanvas.height);
        sctx.drawImage(engine.canvas, 0, 0);
        return engine.snapshotCanvas;
      }
    } catch (_) {}
    return null;
  };

  engine.getCompositeSource = function (isSkyVisible) {
    if (isSkyVisible && engine.isReady()) {
      try {
        if (engine.lastParams) engine.render(engine.lastParams);
      } catch (_) {}
      return engine.canvas;
    }
    if (engine.snapshotCanvas && engine.snapshotCanvas.width > 0 && engine.snapshotCanvas.height > 0) {
      return engine.snapshotCanvas;
    }
    return engine.isReady() ? engine.canvas : null;
  };

  engine.setQualityTier = function (tier) {
    const normalized = tier === "low" || tier === "medium" ? tier : "high";
    if (engine.qualityTier === normalized) return normalized;
    engine.qualityTier = normalized;
    if (engine.ready && engine.cw > 1 && engine.ch > 1) {
      engine.resize(engine.cw, engine.ch, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    }
    return normalized;
  };

  engine.getPerformanceReport = function () {
    return {
      ready: engine.isReady(),
      contextLost: !!engine.contextLost,
      qualityTier: engine.qualityTier || "high",
      dpr: engine.dpr || 1,
      isSoftwareGL: !!engine.isSoftwareGL,
      glBackend: engine.glBackend || "WebGL1",
      starCount: engine.starCount || 0,
      initializedScenes: engine.initializedScenes ? Array.from(engine.initializedScenes) : [],
    };
  };

  engine.disposeResources = function () {
    try {
      Object.values(engine.textures || {}).forEach((t) => { if (t && t.dispose) t.dispose(); });
      Object.values(engine.specTextures || {}).forEach((t) => { if (t && t.dispose) t.dispose(); });
      if (engine.softSky) engine.softSky.dispose();
      if (engine.renderer) engine.renderer.dispose();
    } catch (_) {}
    engine.softSky = null;
    engine.textures = {};
    engine.specTextures = {};
    engine.globe = null;
    engine.dome = null;
    engine.cockpit = null;
    engine.orbit = null;
    engine.system = null;
    engine.planetTexStarted = false;
    engine.initializedScenes = new Set();
    engine.ready = false;
  };

  /* SKY-267 / SKY-273: Unified exact projected screen center & TRUE body-globe radius (CSS px inside #sky-stage)
     across orbit3d, cockpit3d, system3d — NO corona inflation, NO Saturn padMul mismatch, NO zoomedIn snap! */
  const DSO_RIM_SCALE = { M42: 0.78, M16: 0.85, M31: 0.92 };
  engine.getOrbitScreenBounds = function (extent) {
    const THREE = global.THREE, o = engine.orbit;
    const st = global.document && global.document.getElementById("sky-stage");
    const cw = (st && st.clientWidth) || global.innerWidth || 1;
    const ch = (st && st.clientHeight) || global.innerHeight || 1;
    if (!THREE || !o || !o.cam) return { cx: cw * 0.5, cy: ch * 0.5, objR: 80, D: 5, visible: true };
    o.cam.updateMatrixWorld(true);
    const dist = Math.max(0.05, o.cam.position.length());
    const tObj = (engine.lastParams && engine.lastParams.orbitTargetObj) || {};
    const tId = String(tObj.id || "");
    const tType = String(tObj.type || "");
    const isBh = !!(o.bhActive || tType === "blackhole");
    const dsoS = DSO_RIM_SCALE[tId];
    // Planets, Sun, stars use TRUE globe radius 1.0 (rings reported separately as ringOuterR for Saturn!).
    // Black holes frame the photon shadow / inner lensing ring (~1.08) instead of outer flared disk!
    const bodyRad = isBh ? 1.08 : (dsoS ? dsoS : 1.0);
    const v = new THREE.Vector3(0, 0, 0).project(o.cam);
    const focalPx = (ch * 0.5) / Math.tan((o.cam.fov * 0.5) * Math.PI / 180);
    const D = dist / Math.max(0.01, bodyRad);
    const sinA = D > 1.005 ? Math.min(0.999, 1.0 / D) : 0.999;
    const objR = Math.tan(Math.asin(sinA)) * focalPx;
    const ringOuterR = tId === "Saturn" ? Math.tan(Math.asin(Math.min(0.999, 2.25 / Math.max(2.26, dist)))) * focalPx : 0;
    return { cx: (v.x * 0.5 + 0.5) * cw, cy: (-v.y * 0.5 + 0.5) * ch, objR, ringOuterR, D, visible: v.z < 1 && v.z > -1 };
  };

  engine.getCockpitScreenBounds = function (bodyId) {
    const THREE = global.THREE, ck = engine.cockpit;
    const st = global.document && global.document.getElementById("sky-stage");
    const cw = (st && st.clientWidth) || global.innerWidth || 1;
    const ch = (st && st.clientHeight) || global.innerHeight || 1;
    if (!THREE || !ck || !ck.cam || !ck.heroGroup || !ck.heroGroup.visible) return { cx: cw * 0.5, cy: ch * 0.5, objR: 0, D: 99, visible: false };
    ck.cam.updateMatrixWorld(true);
    const pos = new THREE.Vector3();
    ck.heroGroup.getWorldPosition(pos);
    const dist = Math.max(0.05, ck.cam.position.distanceTo(pos));
    const id = String(bodyId || "");
    const dsoS = DSO_RIM_SCALE[id];
    const baseRad = Math.max(0.1, ck.heroGroup.scale.x || 1.0);
    const rad = dsoS ? baseRad * dsoS : baseRad;
    const v = pos.clone().project(ck.cam);
    const focalPx = (ch * 0.5) / Math.tan((ck.cam.fov * 0.5) * Math.PI / 180);
    const D = dist / Math.max(0.01, rad);
    const sinA = D > 1.005 ? Math.min(0.999, 1.0 / D) : 0.999;
    const objR = Math.tan(Math.asin(sinA)) * focalPx;
    const ringOuterR = id === "Saturn" ? Math.tan(Math.asin(Math.min(0.999, (baseRad * 2.25) / Math.max(baseRad * 2.26, dist)))) * focalPx : 0;
    return { cx: (v.x * 0.5 + 0.5) * cw, cy: (-v.y * 0.5 + 0.5) * ch, objR, ringOuterR, D, visible: v.z < 1 && v.z > -1 && objR > 4 };
  };

  engine.getSystemScreenBounds = function (bodyId) {
    const THREE = global.THREE, S = engine.system;
    const st = global.document && global.document.getElementById("sky-stage");
    const cw = (st && st.clientWidth) || global.innerWidth || 1;
    const ch = (st && st.clientHeight) || global.innerHeight || 1;
    if (!THREE || !S || !S.cam || !bodyId) return { cx: cw * 0.5, cy: ch * 0.5, objR: 0, D: 99, visible: false };
    S.cam.updateMatrixWorld(true);
    const bPos = engine.getSystemBodyPos ? engine.getSystemBodyPos(bodyId) : null;
    const bRad = engine.getSystemBodyRadius ? engine.getSystemBodyRadius(bodyId) : 0;
    if (!bPos || !(bRad > 0)) return { cx: cw * 0.5, cy: ch * 0.5, objR: 0, D: 99, visible: false };
    const pos = new THREE.Vector3(bPos[0] || bPos.x || 0, bPos[1] || bPos.y || 0, bPos[2] || bPos.z || 0);
    const dist = Math.max(1e-4, S.cam.position.distanceTo(pos));
    const v = pos.clone().project(S.cam);
    const focalPx = (ch * 0.5) / Math.tan((S.cam.fov * 0.5) * Math.PI / 180);
    const D = dist / Math.max(1e-5, bRad);
    const sinA = D > 1.005 ? Math.min(0.999, 1.0 / D) : 0.999;
    const objR = Math.tan(Math.asin(sinA)) * focalPx;
    const ringOuterR = bodyId === "Saturn" ? Math.tan(Math.asin(Math.min(0.999, (bRad * 2.25) / Math.max(bRad * 2.26, dist)))) * focalPx : 0;
    return { cx: (v.x * 0.5 + 0.5) * cw, cy: (-v.y * 0.5 + 0.5) * ch, objR, ringOuterR, D, visible: v.z < 1 && v.z > -1 };
  };

  engine.getStats = function () {
    return {
      ready: engine.isReady(),
      glBackend: engine.glBackend || "WebGL1",
      hasWebGPU: !!(typeof navigator !== "undefined" && navigator.gpu),
      bhLutReady: !!(engine.cockpit && engine.cockpit.bhPass && engine.cockpit.bhPass.material.uniforms.uHasLut && engine.cockpit.bhPass.material.uniforms.uHasLut.value > 0.5),
      mode: engine.lastMode,
      starCount: engine.starCount,
      texturesLoaded: engine.texturesLoaded,
      totalTextures: engine.totalTextures,
    };
  };

  global.SkyWebGLEngine = engine;
})(window);
