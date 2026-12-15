/* =====================================================================
   SKYWARD orbit shaders: linear-light planet shaders, orbital weather FX,
   atmosphere shells, aurora / tail / prominence meshes.
   Loaded before sky-webgl.js; exposes window.SkyOrbitShaders.
   If this file is missing, sky-webgl.js falls back to its legacy shaders.
   ===================================================================== */
(function (global) {
  "use strict";

  const VERT = `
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

  const NOISE = `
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

  const LIGHT = `
    vec3 toLin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
    vec3 toSrgb(vec3 c){ return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
    vec3 filmic(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float minnaert(float mu0, float mu, float k){ return pow(max(mu0, 0.0), k) * pow(max(mu, 0.05), k - 1.0); }
    float lunarLambert(float mu0, float mu, float alpha){
      float L = mix(1.0, 0.4, smoothstep(0.0, 2.2, alpha));
      return 2.0 * L * mu0 / (mu0 + mu + 1e-4) + (1.0 - L) * mu0;
    }
    float oppositionSurge(float alpha){ return 1.0 + 0.45 / (1.0 + tan(min(alpha, 3.0) * 0.5) / 0.06); }
    vec3 atmoSurface(vec3 col, vec3 dayC, vec3 twiC, float gNdl, float fres, float amt){
      vec3 a = mix(twiC, dayC, smoothstep(-0.25, 0.75, gNdl));
      return mix(col, a, clamp(smoothstep(-0.5, 1.0, gNdl) * fres * fres * amt, 0.0, 1.0));
    }
  `;

  const FX = `
    float cycloneCover(vec3 p, vec3 c, float R, float hemi, float t){
      float d = acos(clamp(dot(p, c), -1.0, 1.0));
      if (d > R * 1.5) return 0.0;
      vec3 e1 = normalize(cross(abs(c.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), c));
      vec3 e2 = cross(c, e1);
      float r = d / R, a = atan(dot(p, e2), dot(p, e1));
      float arms = sin(2.0 * a - hemi * log(max(r, 0.03)) * 5.5 + hemi * t * 0.9);
      float spiral = smoothstep(-0.2, 0.9, arms) * (1.0 - smoothstep(0.55, 1.45, r));
      float nz = oFbm(p * 38.0 + c * 13.0 + vec3(0.0, t * 0.03, 0.0));
      float core = 1.0 - smoothstep(0.15, 0.95, r);
      float wall = exp(-pow((r - 0.085) / 0.04, 2.0));
      return clamp((core * 0.75 + spiral * 0.7 + wall) * (0.6 + 0.6 * nz), 0.0, 1.0) * smoothstep(0.035, 0.065, r);
    }
    float gHurr = 0.0;
    float hurricaneCover(vec3 p, vec3 c, float R, float hemi, float t){
      float d = acos(clamp(dot(p, c), -1.0, 1.0));
      if (d > R * 2.0) return 0.0;
      vec3 e1 = normalize(cross(abs(c.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), c));
      vec3 e2 = cross(c, e1);
      float r = d / R, a = atan(dot(p, e2), dot(p, e1));
      float n1 = oFbm(p * 42.0 + c * 7.0);
      float n2 = oFbm(p * 105.0 + vec3(t * 0.02));
      float n3 = oFbm(p * 240.0);
      // dense overcast that brightens smoothly toward the eyewall
      float dens = smoothstep(0.66, 0.10, r + (n1 - 0.45) * 0.30);
      float cdo = 0.80 * smoothstep(0.15, 0.50, dens * (0.75 + 0.6 * n2) + 0.15 * n3) + 0.20 * smoothstep(0.5, 0.9, dens);
      gHurr = max(gHurr, smoothstep(0.60, 0.12, r) * clamp(0.25 + 1.5 * n2 + 0.6 * n3 - 0.35, 0.0, 1.0));
      // small dark eye with an irregular edge
      float eyeR = 0.075 * (1.0 + 0.55 * (n2 - 0.45) + 0.25 * sin(a * 3.0 + n1 * 6.0));
      float eye = 1.0 - smoothstep(0.80, 1.20, r / max(eyeR, 0.03));
      // curved, broken, wispy rainbands
      float s1 = sin(3.0 * a - hemi * 5.0 * log(max(r, 0.05)) + hemi * t * 0.25 + (n1 - 0.5) * 2.2);
      float bandMask = smoothstep(0.1, 0.65, s1) * smoothstep(0.20, 0.40, r) * (1.0 - smoothstep(0.9, 1.9, r));
      float thr = mix(0.30, 0.50, smoothstep(0.5, 1.7, r));
      float cumulus = smoothstep(thr, thr + 0.13, 0.52 * n2 + 0.33 * n3 + 0.32 * n1);
      float bands = bandMask * (0.25 + 0.75 * cumulus) * 0.95;
      // asymmetric cirrus outflow, sheared downwind
      vec3 cs = normalize(c + e1 * 0.9 * R);
      float dc = acos(clamp(dot(p, cs), -1.0, 1.0)) / R;
      float streak = oFbm(vec3(dot(p, e1) * 12.0, dot(p, e2) * 95.0, 1.7));
      float cirrus = (1.0 - smoothstep(0.35, 1.8, dc)) * (0.20 + 0.80 * smoothstep(0.28, 0.62, streak));
      float cov = max(max(cdo, bands), cirrus * 0.32);
      cov *= 1.0 - 0.97 * eye;
      return clamp(cov, 0.0, 1.0);
    }
    float lightningFlash(vec3 p, float scale, float t, float density, float decay, float sharp){
      vec3 g = p * scale, cell = floor(g);
      float h = oHash(cell + 3.1);
      if (h > density) return 0.0;
      float period = 1.4 + 3.6 * oHash(cell + 7.7);
      float ph = fract(t / period + h * 13.0);
      float flash = exp(-ph * period * decay) * (0.55 + 0.45 * step(0.5, fract(t * 23.0 + h * 5.0)));
      vec3 f = fract(g) - 0.5 - (vec3(oHash(cell + 1.3), oHash(cell + 2.9), oHash(cell + 5.1)) - 0.5) * 0.5;
      float f2 = dot(f, f);
      return flash * exp(-f2 * sharp) * (1.0 - smoothstep(0.10, 0.20, f2));
    }
    float sdHexagon(vec2 q, float r){
      const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
      q = abs(q);
      q -= 2.0 * min(dot(k.xy, q), 0.0) * k.xy;
      q -= vec2(clamp(q.x, -k.z * r, k.z * r), r);
      return length(q) * sign(q.y);
    }
    float dustCover(vec3 p, vec3 o, float front, float t){
      float ang = acos(clamp(dot(p, o), -1.0, 1.0));
      float edge = (oFbm(p * 4.0 + vec3(t * 0.02, 0.0, -t * 0.015)) - 0.5) * 0.9;
      return 1.0 - smoothstep(front - 0.45, front + 0.05, ang + edge);
    }
    vec2 latLonOf(vec3 p){
      // texture-space lon/lat (radians): lon = atan(-z, x)
      return vec2(atan(-p.z, p.x), asin(clamp(p.y, -1.0, 1.0)));
    }
    float wrapPi(float a){ return a - 6.2831853 * floor((a + 3.1415927) / 6.2831853); }
  `;

  /* ---------------------------------------------------------------
     Main planet fragment. Kind selected by defines:
     SURF_EARTH, SURF_ROCKY (+MOON), SURF_MARS, SURF_VENUS,
     SURF_GIANT (+JUPITER | SATURN), SURF_ICE (+NEPTUNE | URANUS)
     --------------------------------------------------------------- */
  const PLANET_FRAG = `
    uniform sampler2D uMap;
    uniform sampler2D uNight;
    uniform sampler2D uBrc;
    uniform sampler2D uNrm;
    uniform sampler2D uRingMap;
    uniform sampler2D uLiveCloud;
    uniform float uHasMap, uHasNight, uHasBrc, uHasNrm, uHasRing;
    uniform float uHasLive;
    uniform float uSeasonal, uCapN, uCapS, uAcb;
    uniform vec4 uStorm0, uStorm1, uStorm2;
    uniform vec3 uHemi;
    uniform vec3 uBaseColor;
    uniform vec3 uAtmoDay, uAtmoTwi;
    uniform float uAtmoAmt;
    uniform vec3 uSunDir;
    uniform float uAmbient, uFullLight, uTime, uCamDist, uSeed, uExposure;
    uniform vec2 uTexel;
    uniform float uBumpScale, uCloudDrift, uCloudHeight, uNightGain;
    uniform float uFx, uFxT;
    uniform vec3 uDustO;
    uniform float uDustFront;
    uniform vec3 uRingN;
    uniform vec2 uRingR;
    uniform float uJetAmp, uJetFreq, uFlowRate;
    uniform vec4 uGrs;
    uniform float uGrsSpin, uHexAmp;
    uniform float uSunI;
    uniform vec3 uTint;
    uniform float uSat;
    varying vec2 vUv;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    varying vec3 vWorldTan;
    varying vec3 vWorldBit;
    varying vec3 vWorldPos;

    ${NOISE}
    ${LIGHT}
    ${FX}

    #define TEX(s, uv) textureGrad(s, uv, uvDx, uvDy)

    #if defined(SURF_ROCKY) || defined(SURF_MARS)
    float planetRelief(vec3 p, float wMeso, float wMicro, float wUltra) {
      #if defined(SURF_ROCKY)
        vec3 r = vec3(p.x * 0.8 - p.y * 0.6 + 1.7, p.x * 0.6 + p.y * 0.8 - 2.3, p.z + 0.9);
        float h = craterLayer(p + vec3(uSeed), 10.0) * 0.45
          + craterLayer(r + vec3(uSeed), 16.0) * 0.30
          + oFbm(p * 28.0 + vec3(uSeed)) * 0.28;
        if (wMeso > 0.01) h += craterLayer(p + vec3(uSeed * 1.9), 38.0) * 0.18 * wMeso;
        if (wMicro > 0.01) h += (craterLayer(r + vec3(uSeed * 3.1), 95.0) * 0.08 + oRidged1(p * 165.0) * 0.09) * wMicro;
        if (wUltra > 0.01) h += oNoise(p * 420.0) * 0.04 * wUltra;
        return h;
      #else
        float h = oRidged(p * 14.0 + vec3(uSeed)) * 0.48 + craterLayer(p + vec3(uSeed * 1.4), 12.0) * 0.28;
        if (wMeso > 0.01) h += (oRidged(p * 56.0 + vec3(uSeed * 2.1)) * 0.24 + craterLayer(p + vec3(uSeed * 2.9), 34.0) * 0.10) * wMeso;
        if (wMicro > 0.01) h += oRidged1(p * 210.0 + vec3(uSeed * 3.7)) * 0.11 * wMicro;
        if (wUltra > 0.01) h += oNoise(vec3(p.x * 480.0 + sin(p.y * 120.0) * 1.4, p.y * 380.0, p.z * 480.0) + vec3(uSeed)) * 0.045 * wUltra;
        return h;
      #endif
    }
    #endif

    void main() {
      vec2 uvDx = dFdx(vUv), uvDy = dFdy(vUv);
      vec3 p = normalize(vObjPos);
      vec3 wN = normalize(vWorldNorm);
      vec3 wT = normalize(vWorldTan);
      vec3 wB = normalize(vWorldBit);
      vec3 sDir = normalize(uSunDir);
      vec3 vw = normalize(cameraPosition - vWorldPos);
      float gNdl = dot(wN, sDir);
      float mu = clamp(dot(wN, vw), 0.0, 1.0);
      float alt = max(0.04, uCamDist - 1.0);
      float zoomDetail = smoothstep(2.6, 1.06, uCamDist);
      vec3 SUNC = vec3(1.0, 0.975, 0.94) * uSunI;
      float fx = uFx;
      vec3 col = vec3(0.0);

    #if defined(SURF_EARTH)
      // ---------------------------------------------------------------- EARTH
      vec3 rawDay = uHasMap > 0.5 ? TEX(uMap, vUv).rgb : uBaseColor;
      vec3 dayC = toLin(rawDay);
      vec3 brc = vec3(0.0, 0.5, 0.0);
      float ocean = smoothstep(0.02, 0.14, rawDay.b - max(rawDay.r, rawDay.g * 0.95));
      vec3 n = wN;
      if (uHasBrc > 0.5) {
        brc = TEX(uBrc, vUv).rgb;
        ocean = 1.0 - smoothstep(0.30, 0.55, brc.g);
        float hx = TEX(uBrc, vUv + vec2(uTexel.x, 0.0)).r;
        float hy = TEX(uBrc, vUv + vec2(0.0, uTexel.y)).r;
        n = normalize(wN - (wT * (hx - brc.r) + wB * (hy - brc.r)) * mix(2.5, 7.0, zoomDetail) * (1.0 - ocean));
      }
      float mu0 = max(dot(n, sDir), 0.0);
      float dayMask = smoothstep(-0.08, 0.12, gNdl);
      col = dayC * mu0 * dayMask * SUNC;

      // cloud shadows: offset along the sun direction by the cloud height
      if (uHasBrc > 0.5 && dayMask > 0.01) {
        float cosLat = max(0.12, sqrt(1.0 - p.y * p.y));
        vec2 shOff = vec2(dot(sDir, wT) / (6.2831853 * cosLat), dot(sDir, wB) / 3.1415927) * (uCloudHeight / max(0.15, dot(sDir, wN)));
        float cb = TEX(uBrc, vUv + vec2(uCloudDrift, 0.0) + shOff).b;
        if (uHasLive > 0.5) { vec4 lc = TEX(uLiveCloud, vUv + shOff); cb = mix(cb, 0.2 + 0.8 * lc.r, lc.g); }
        float cl = smoothstep(0.2, 1.0, cb);
        col *= 1.0 - 0.5 * cl;
        if (fx > 0.5 && fx < 1.5) {
          vec3 upR = abs(p.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
          vec3 oT = normalize(cross(upR, p));
          vec3 oB = cross(p, oT);
          vec3 sh = (oT * dot(sDir, wT) + oB * dot(sDir, wB)) / max(0.15, dot(sDir, wN)) * 0.022;
          vec3 ps = normalize(p + sh);
          float sc = hurricaneCover(ps, uStorm0.xyz, uStorm0.w, uHemi.x, uFxT);
          sc = max(sc, hurricaneCover(ps, uStorm1.xyz, uStorm1.w, uHemi.y, uFxT));
          sc = max(sc, hurricaneCover(ps, uStorm2.xyz, uStorm2.w, uHemi.z, uFxT));
          col *= 1.0 - 0.70 * sc * ocean;
        }
      }

      // ocean sun glint (Blinn-Phong, Schlick Fresnel)
      vec3 hv = normalize(sDir + vw);
      float nh = max(dot(wN, hv), 0.0);
      float ex = mix(260.0, 30.0, clamp(brc.g, 0.0, 1.0));
      float F = 0.02 + 0.98 * pow(1.0 - max(dot(hv, vw), 0.0), 5.0);
      float spec = F * (ex + 8.0) / 25.13274 * pow(nh, ex) * ocean * max(gNdl, 0.0) * 0.7;
      col += vec3(1.0, 0.97, 0.9) * spec * uSunI;

      // dim earthshine / airglow so the night side is never pure black
      col += dayC * 0.012;

      // city lights (night side only)
      if (uHasNight > 0.5 && gNdl < 0.15) {
        vec3 nl = toLin(TEX(uNight, vUv).rgb);
        col += nl * uNightGain * smoothstep(0.02, -0.18, gNdl) * (1.0 - uFullLight);
      }

      float fres = pow(1.0 - mu, 3.0);
      col = atmoSurface(col, toLin(uAtmoDay) * 0.8 * uSunI, toLin(uAtmoTwi) * 0.7, gNdl, fres, uAtmoAmt);
      vec3 fullC = dayC * (0.55 + 0.45 * max(dot(n, vw), 0.0)) * 1.1;
      col = mix(col, fullC, uFullLight);

    #elif defined(SURF_ROCKY) || defined(SURF_MARS)
      // ------------------------------------------------------ MOON / MERCURY / MARS
      vec3 rawAlb = uHasMap > 0.5 ? TEX(uMap, vUv).rgb : uBaseColor;
      vec3 alb = toLin(rawAlb);
      #if defined(MOON)
        alb = pow(alb, vec3(1.08));
      #endif
      vec3 n = wN;
      float wMeso  = smoothstep(2.35, 1.35, uCamDist);
      float wMicro = smoothstep(1.55, 1.12, uCamDist);
      float wUltra = smoothstep(1.24, 1.06, uCamDist);
      float h0 = 0.5;
      if (uHasNrm > 0.5) {
        vec3 tn = TEX(uNrm, vUv).xyz * 2.0 - 1.0;
        tn.y = -tn.y; // Celestia normal maps: +x east, green channel points to image-down (south)
        tn.xy *= 1.4;
        n = normalize(wT * tn.x + wB * tn.y + wN * max(tn.z, 0.25));
      } else if (uCamDist < 2.2) {
        vec3 upRef = abs(p.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 oT = normalize(cross(upRef, p));
        vec3 oB = normalize(cross(p, oT));
        float eps = clamp(alt * 0.0042, 0.00022, 0.0075);
        h0 = planetRelief(p, wMeso, wMicro, wUltra);
        float hx = planetRelief(normalize(p + oT * eps), wMeso, wMicro, wUltra);
        float hy = planetRelief(normalize(p + oB * eps), wMeso, wMicro, wUltra);
        float gradScale = clamp(alt * 0.36, 0.022, 0.30);
        float gx = clamp(((hx - h0) / eps) * gradScale * 1.05, -0.70, 0.70);
        float gy = clamp(((hy - h0) / eps) * gradScale * 1.05, -0.70, 0.70);
        float dz = smoothstep(2.2, 1.5, uCamDist);
        n = normalize(wN - (wT * gx + wB * gy) * dz);
      }
      // procedural albedo detail stands in for sub-pixel texture resolution
      float detail = oFbm(p * 70.0 + vec3(uSeed)) - 0.5;
      if (uHasMap > 0.5) alb *= 1.0 + detail * 0.06 * smoothstep(1.6, 1.2, uCamDist);
      else alb *= 1.0 + detail * 0.42 * smoothstep(2.9, 1.3, uCamDist) * (1.0 + 0.5 * (1.0 - uHasNrm));
      float ejecta = mix(0.80, 1.18, clamp(h0 * 0.9 + 0.35, 0.0, 1.0));
      alb *= mix(1.0, ejecta, 0.5 * zoomDetail);
      float ao = clamp(0.80 + 0.40 * h0, 0.62, 1.15);
      alb *= mix(1.0, ao, 0.4 * zoomDetail);

      #if defined(SURF_MARS)
        // surface mineral variation + polar caps (north larger than south)
        float basalt = smoothstep(0.28, 0.68, oFbm(p * 26.0 + vec3(uSeed * 2.7)));
        vec3 darkBasalt = alb * vec3(0.62, 0.52, 0.48);
        vec3 brightSed = mix(alb, toLin(vec3(0.96, 0.68, 0.45)), 0.30);
        if (uHasMap < 0.5) alb = mix(alb, mix(darkBasalt, brightSed, basalt), 0.40 + 0.35 * zoomDetail);
        float capEdge = p.y > 0.0 ? 0.86 : 0.90;
        float frost = 0.0;
        if (uSeasonal > 0.5) {
          capEdge = p.y > 0.0 ? uCapN : uCapS;
          frost = 1.0;
        } else if (fx > 2.5 && fx < 3.5) {
          float season = 0.5 - 0.5 * cos(uFxT * 0.2094395);
          capEdge = mix(capEdge, 0.56, season);
          frost = 1.0;
        }
        // cap edge: a few degrees of ragged boundary (TES/MOC show a crisp, patchy edge), not a soft blur
        float capN = (oFbm(p * 26.0 + vec3(uSeed)) - 0.5) * 0.035;
        float cap = smoothstep(capEdge, capEdge + 0.03, abs(p.y) + capN);
        // spring CO2 frost is dusty (albedo ~0.4-0.5) against ~0.15-0.3 for the ground: bright, but not blown out,
        // and the map's own relief (troughs, crater rims) still reads through it
        float lumA = dot(alb, vec3(0.2126, 0.7152, 0.0722));
        vec3 iceC = toLin(vec3(0.68, 0.67, 0.66));
        if (frost > 0.5) iceC = toLin(vec3(0.66, 0.67, 0.71));
        iceC *= clamp(0.78 + lumA * 1.1, 0.78, 1.05);
        if (uHasMap < 0.5 || frost > 0.5) alb = mix(alb, iceC, cap * 0.85);
        if (uSeasonal > 0.5 && uAcb > 0.01) {
          // aphelion cloud belt (Ls ~ 40-140): equatorial water-ice clouds
          float lt = asin(clamp(p.y, -1.0, 1.0));
          float belt = smoothstep(-0.26, -0.10, lt) * (1.0 - smoothstep(0.35, 0.55, lt));
          alb = mix(alb, toLin(vec3(0.92, 0.94, 1.0)), uAcb * belt * smoothstep(0.45, 0.75, oFbm(p * 7.0)) * 0.35);
        }
        float dustCov = 0.0;
        if (fx > 0.5 && fx < 2.5) {
          vec3 o = normalize(uDustO);
          float front = uDustFront;
          dustCov = dustCover(p, o, front, uFxT);
          float haze = fx < 1.5 ? clamp(uFxT / 22.0, 0.0, 1.0) : 0.35;
          vec3 dustCol = toLin(vec3(0.80, 0.60, 0.42));
          alb = mix(alb, dustCol * (0.75 + 0.5 * haze), dustCov * mix(0.55, 0.92, haze));
          n = normalize(mix(n, wN, dustCov * 0.8));
        } else if (fx > 3.5) {
          vec2 ll = latLonOf(p);
          float lon0 = -2.0962, lat0 = -0.1449;
          float dl = mod(lon0 - ll.x + 6.2831853, 6.2831853);
          float L = 0.53 / max(0.4, cos(lat0)) * clamp(uFxT * 0.25, 0.25, 1.0);
          float dlat = abs(ll.y - lat0 - 0.012 * sin(dl * 14.0));
          float streak = smoothstep(0.0, 0.05, dl) * (1.0 - smoothstep(L * 0.55, L, dl)) * (1.0 - smoothstep(0.016, 0.045, dlat));
          streak *= 0.7 + 0.5 * oNoise(p * 90.0);
          alb = mix(alb, vec3(0.92, 0.94, 0.98), clamp(streak, 0.0, 1.0) * 0.85);
        }
      #endif

      float mu0 = max(dot(n, sDir), 0.0);
      float term = smoothstep(-0.02, 0.06, gNdl);
      #if defined(SURF_ROCKY)
        float alphaPh = acos(clamp(dot(sDir, vw), -1.0, 1.0));
        float refl = lunarLambert(mu0, mu, alphaPh) * oppositionSurge(alphaPh) * term;
        col = alb * refl * SUNC * 1.35;
        #if defined(MOON)
          col += alb * 0.012;
          // meteoroid impact flashes on the night side
          if (fx > 0.5 && fx < 1.5) {
            float fl = lightningFlash(p, 9.0, uFxT, 0.45, 12.0, 18.0);
            float nightM = smoothstep(0.05, -0.15, gNdl);
            col += vec3(1.0, 0.92, 0.78) * fl * nightM * 14.0 + alb * 0.035 * nightM;
          }
        #endif
      #else
        float refl = minnaert(mu0, mu, 0.9) * term;
        col = alb * refl * SUNC * 1.15 + alb * 0.012;
        float fres = pow(1.0 - mu, 3.0);
        float dustMix = fx > 0.5 && fx < 2.5 ? dustCov : 0.0;
        col = atmoSurface(col, toLin(mix(uAtmoDay, vec3(0.85, 0.66, 0.47), dustMix)) * 0.8 * uSunI, toLin(uAtmoTwi) * 0.6, gNdl, fres, uAtmoAmt);
      #endif
      col = mix(col, alb * (0.55 + 0.45 * max(dot(n, vw), 0.0)) * 1.1, uFullLight);

    #else
      // ------------------------------------------------ VENUS / GAS & ICE GIANTS
      float latR = (vUv.y - 0.5) * 3.1415927;
      float cl = cos(latR);
      vec2 uvc = vUv;
      float rate = uFlowRate;
      float jetAmp = uJetAmp;
      #if defined(SURF_VENUS)
        if (fx > 0.5 && fx < 1.5) rate *= 6.0;
      #endif
      vec3 emis = vec3(0.0);
      vec3 grsRaw = vec3(0.0);
      bool grsHit = false;
      float tt = uTime * rate;
      float ph0 = fract(tt), ph1 = fract(tt + 0.5);
      float w0 = 1.0 - abs(1.0 - 2.0 * ph0);
      float jet = jetAmp * sin(latR * uJetFreq) * cl;
      #if defined(SURF_VENUS)
        jet = jetAmp * cl;
      #endif
      vec2 o0 = vec2(jet * ph0, 0.0);
      vec2 o1 = vec2(jet * ph1, 0.0);
      // edge turbulence on the jet boundaries
      #if defined(SURF_GIANT) || defined(SURF_ICE)
        float edgeT = pow(abs(cos(latR * uJetFreq)), 6.0);
        vec2 turb = (vec2(oNoise(vec3(vUv * vec2(60.0, 120.0), uTime * 0.05)), oNoise(vec3(vUv * vec2(90.0, 150.0) + 7.0, uTime * 0.05))) - 0.5) * 0.0035 * edgeT * smoothstep(3.0, 1.4, uCamDist);
        o0 += turb; o1 += turb;
      #endif

      // ---- Jupiter Great Red Spot: enhance + gently animate the oval already present in the texture
      #if defined(JUPITER)
        {
          vec2 gc = uGrs.xy;
          float kx = 6.2831853 * cos((gc.y - 0.5) * 3.1415927);
          vec2 dd = vec2((vUv.x - gc.x) * kx / (uGrs.z * 1.29), (vUv.y - gc.y) * 3.1415927 / (uGrs.w * 1.29));
          float rr = length(dd);
          if (rr < 2.2) {
            bool on = fx > 0.5 && fx < 1.5;
            float eN = oFbm(vec3(dd * 2.6, 3.0)) - 0.44;
            float rrD = rr * (1.0 + 0.30 * eN) + 0.12 * (oNoise(vec3(dd * 7.0, uTime * 0.03)) - 0.5);
            float inside = 1.0 - smoothstep(0.55, 1.18, rrD);
            // slow anticyclonic (counter-clockwise, southern hemisphere) rotation inside the oval: small, bounded angle
            float ang = (0.30 * sin(uTime * 0.11) + 0.12) * (1.0 - smoothstep(0.0, 1.0, rr)) * (on ? 1.0 : 0.35) * uGrsSpin * 4.0;
            float ca = cos(ang), sa = sin(ang);
            vec2 rd = vec2(ca * dd.x - sa * dd.y, sa * dd.x + ca * dd.y);
            vec2 uR = gc + vec2(rd.x * (uGrs.z * 1.29) / kx, rd.y * (uGrs.w * 1.29) / 3.1415927);
            vec2 uS = mix(vUv, uR, inside);
            // turbulent wake to the west (left in texture u)
            float wk = smoothstep(0.0, 0.03, gc.x - vUv.x) * (1.0 - smoothstep(0.03, 0.16, gc.x - vUv.x)) * (1.0 - smoothstep(0.7, 1.6, abs(dd.y)));
            vec2 wv = (vec2(oNoise(vec3(vUv * vec2(90.0, 160.0), uTime * 0.04)), oNoise(vec3(vUv * vec2(120.0, 200.0) + 5.0, uTime * 0.04))) - 0.5) * 0.010 * wk * (on ? 1.6 : 0.6);
            vec3 cA = TEX(uMap, uS + o0 + wv).rgb;
            vec3 cB = TEX(uMap, uS + o1 + wv).rgb;
            vec3 colJ = cA * w0 + cB * (1.0 - w0);
            if (on) {
              float lum = dot(colJ, vec3(0.299, 0.587, 0.114));
              float sw = oFbm(vec3(rd * 5.5, uTime * 0.04));
              // modulate (not replace) the texture: muted salmon, keep its own detail
              vec3 salmon = mix(vec3(lum), colJ, 1.6) * vec3(1.06, 0.88, 0.80);
              salmon *= 0.92 + 0.16 * (sw - 0.4);
              colJ = mix(colJ, salmon, inside * 0.80);
              // pale collar (Red Spot Hollow) just outside the oval
              float collar = exp(-pow((rrD - 1.22) / 0.20, 2.0)) * (0.55 + 0.9 * oNoise(vec3(dd * 4.0, 1.0)));
              colJ = mix(colJ, colJ * 1.08 + vec3(0.07, 0.06, 0.04), clamp(collar, 0.0, 1.0) * 0.55);
              // turbulent filamentary wake to the west, advected streaks
              float streak = oNoise(vec3(vUv.x * 26.0 + uTime * 0.04, vUv.y * 240.0, 4.0)) - 0.45;
              colJ *= 1.0 + 0.26 * streak * wk;
            }
            grsHit = true;
            grsRaw = colJ;
          }
        }
      #endif

      vec3 raw;
      if (grsHit) {
        raw = grsRaw;
      } else if (uHasMap > 0.5) {
        raw = TEX(uMap, vUv + o0).rgb * w0 + TEX(uMap, vUv + o1).rgb * (1.0 - w0);
      } else {
        raw = uBaseColor;
      }
      vec3 alb = toLin(raw) * uTint;
      { float l0 = dot(alb, vec3(0.2126, 0.7152, 0.0722)); alb = max(mix(vec3(l0), alb, uSat), 0.0); }

      #if defined(SURF_ICE) && defined(URANUS)
        {
          float lat = asin(clamp(p.y, -1.0, 1.0));
          float bands = oNoise(vec3(p.y * 9.0, 1.7, 0.3)) * 0.5 + oNoise(vec3(p.y * 22.0, 4.1, 0.7)) * 0.25;
          vec3 cyan = toLin(vec3(0.62, 0.84, 0.88));
          alb = cyan * (0.90 + 0.14 * bands);
          float hood = smoothstep(0.55, 0.95, p.y);
          alb = mix(alb, toLin(vec3(0.78, 0.92, 0.93)), hood * (0.55 + (fx > 0.5 && fx < 1.5 ? 0.25 : 0.0)));
          if (fx > 0.5 && fx < 1.5) alb *= 1.0 - 0.14 * exp(-pow((p.y - 0.52) / 0.06, 2.0));
          float lowHood = smoothstep(0.50, 0.40, p.y) * smoothstep(-0.2, -0.6, p.y);
          alb *= 1.0 - 0.06 * lowHood;
        }
      #endif

      #if defined(SURF_VENUS)
        {
          // low-contrast visible light; faint chevron
          float lum = dot(alb, vec3(0.299, 0.587, 0.114));
          alb = mix(vec3(lum), alb, 1.0) * (1.0 + 0.03 * sin((atan(p.z, -p.x) + uTime * 0.02) * 2.0 + abs(latR) * 4.5));
          if (fx > 1.5 && fx < 2.5) {
            // false-colour ultraviolet view with the Y-shaped dark band
            float lon = atan(p.z, -p.x);
            float chev = sin((lon + uFxT * 0.12) * 2.0 + abs(latR) * 4.5 + (oNoise(p * 5.0) - 0.5) * 0.9);
            float bandM = (1.0 - smoothstep(0.9, 1.3, abs(latR)));
            float uvm = 1.0 - 0.55 * smoothstep(-0.2, 0.9, chev) * bandM;
            vec3 uvt = vec3(0.78, 0.84, 1.0);
            alb = vec3(lum) * uvt * uvm * 1.12;
          } else if (fx > 2.5) {
            float lonA = uFxT * 0.5;
            vec3 c1 = normalize(vec3(sin(lonA) * 0.10, -1.0, cos(lonA) * 0.10));
            vec3 c2 = normalize(vec3(-sin(lonA) * 0.10, -1.0, -cos(lonA) * 0.10));
            float cov = max(cycloneCover(p, c1, 0.30, 1.0, uFxT), cycloneCover(p, c2, 0.30, 1.0, uFxT));
            float shell = smoothstep(-0.4, -0.97, p.y);
            alb = mix(alb, alb * 0.55 + toLin(vec3(1.0, 0.95, 0.8)) * 0.45, cov * shell * 0.8);
            // infrared (thermal) view: the vortex glows even on the night side
            emis += vec3(1.0, 0.50, 0.18) * cov * shell * 0.9;
          } else if (fx > 0.5) {
            float streak = oNoise(vec3(p.x * 3.0 + uFxT * 0.3, p.y * 18.0, p.z * 3.0));
            alb *= 0.90 + 0.22 * streak;
          }
        }
      #endif

      #if defined(SATURN)
        {
          // north polar hexagon (faint in the base look, strong with the FX)
          vec2 q = p.xz / (1.0 + max(p.y, 0.0));
          float hx = sdHexagon(q, 0.100);
          float amt = uHexAmp;
          float jetB = exp(-pow(hx / 0.010, 2.0));
          float inside = 1.0 - smoothstep(-0.004, 0.004, hx);
          float north = smoothstep(0.80, 0.9, p.y);
          alb = mix(alb, alb * 1.35 + 0.02, jetB * amt * north);
          float rq = length(q) / 0.100;
          float am = clamp(amt * 1.15, 0.0, 1.0) * north;
          // flow-sheared fbm: gently turbulent, no hard lines
          float ang = atan(q.y, q.x);
          float shear = oFbm(vec3(ang * 1.6 + rq * 3.0 + uTime * 0.01, rq * 9.0, 2.0));
          float turb = oFbm(vec3(q * 55.0 + shear * 2.5, 4.0)) - 0.44;
          // soft ~2 degree wide darker blue-grey/green band along the hexagon
          float band = exp(-pow((hx + 0.002) / 0.012, 2.0));
          vec3 bandC = toLin(vec3(0.66, 0.72, 0.70));
          alb = mix(alb, alb * bandC * 1.25, band * 0.55 * am * (0.8 + 0.8 * turb));
          // small eddies along the edge
          float eddy = oNoise(vec3(ang * 9.0, hx * 120.0, 7.0)) * exp(-pow(hx / 0.02, 2.0));
          alb *= 1.0 + 0.10 * (eddy - 0.3) * am;
          // inside: soft concentric cloud bands with a little turbulence, slight cool tint
          float inM = (1.0 - smoothstep(-0.012, 0.012, hx));
          float cb = sin(rq * 22.0 + shear * 4.0) * 0.5 + 0.5;
          alb *= 1.0 + inM * am * (0.07 * (cb - 0.5) + 0.12 * turb);
          alb = mix(alb, alb * toLin(vec3(0.78, 0.85, 0.84)) * 1.25, inM * 0.30 * am);
          // compact dark vortex with a faint lighter ring
          float core = 1.0 - smoothstep(0.05, 0.16, rq + 0.04 * turb);
          float rim = exp(-pow((rq - 0.20) / 0.06, 2.0));
          alb *= 1.0 - 0.38 * core * am;
          alb *= 1.0 + 0.10 * rim * am;
          if (fx > 0.5 && fx < 1.5) {
            alb *= 1.0 - 0.08 * (1.0 - smoothstep(0.0, 0.5, rq)) * north;
          }
          if (fx > 1.5 && fx < 2.5) {
            // Great White Spot: bright head with a tail that wraps the planet
            vec2 ll = latLonOf(p);
            float lat0 = 0.6109, lon0 = 0.9;
            float band = exp(-pow((ll.y - lat0 - 0.03 * sin(ll.x * 5.0)) / 0.075, 2.0));
            float dlon = mod(lon0 - ll.x + 6.2831853, 6.2831853);
            float len = clamp(uFxT * 0.22, 0.3, 6.1);
            float tail = smoothstep(len, len - 0.7, dlon) * smoothstep(-0.02, 0.15, dlon);
            float nz = 0.55 + 0.7 * oFbm(p * vec3(14.0, 30.0, 14.0) + vec3(uFxT * 0.1));
            float head = exp(-(pow((ll.y - lat0) / 0.14, 2.0) + pow(wrapPi(ll.x - lon0) / 0.22, 2.0)));
            float w = clamp((band * tail * nz * 1.1 + head * 1.4), 0.0, 1.0);
            alb = mix(alb, toLin(vec3(1.0, 0.98, 0.92)) * 1.25, w * 0.95);
          }
        }
      #endif

      #if defined(JUPITER)
        if (fx > 1.5 && fx < 2.5) {
          float nightM = smoothstep(0.04, -0.12, gNdl);
          float fl = lightningFlash(p, 10.0, uFxT, 0.45, 8.0, 14.0) * smoothstep(0.5, 0.72, abs(p.y)) * nightM;
          emis += vec3(0.78, 0.85, 1.0) * fl * 5.0;
        }
        if (fx > 2.5 && fx < 3.5 && p.y > 0.96) {
          float cov = cycloneCover(p, vec3(0.0, 1.0, 0.0), 0.055, -1.0, uFxT);
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.7853982 + uFxT * 0.02;
            float cs = cos(0.1222), sn = sin(0.1222);
            vec3 c = vec3(sn * cos(a), cs, sn * sin(a));
            cov = max(cov, cycloneCover(p, c, 0.05, -1.0, uFxT));
          }
          alb = mix(alb, toLin(vec3(0.82, 0.86, 0.92)), cov * 0.85);
        }
      #endif

      #if defined(SURF_ICE) && defined(NEPTUNE)
        if (fx > 0.5 && fx < 1.5) {
          vec2 ll = latLonOf(p);
          float lat0 = -0.384, lon0 = 0.6;
          vec2 d = vec2(wrapPi(ll.x - lon0) / 0.19, (ll.y - lat0) / 0.11);
          float dark = exp(-dot(d, d) * 1.6);
          alb *= 1.0 - 0.80 * dark;
          vec2 d2 = vec2(wrapPi(ll.x - lon0 - 0.55) / 0.13, (ll.y - lat0 - 0.2) / 0.035);
          float br = exp(-dot(d2, d2) * 1.2) * (0.6 + 0.6 * oNoise(p * 40.0));
          vec2 d3 = vec2(wrapPi(ll.x - lon0 + 0.30) / 0.10, (ll.y - lat0 + 0.16) / 0.03);
          br = max(br, exp(-dot(d3, d3)) * 0.9);
          alb = mix(alb, vec3(0.95, 0.98, 1.0), clamp(br, 0.0, 1.0) * 0.9);
        } else if (fx > 1.5) {
          vec2 ll = latLonOf(p);
          float acc = 0.0;
          for (int i = 0; i < 4; i++) {
            float fi = float(i);
            float la = -0.75 + fi * 0.33;
            float lo = 0.5 + fi * 1.55 + uFxT * (0.02 + 0.006 * fi);
            vec2 d = vec2(wrapPi(ll.x - lo) / (0.28 + 0.05 * fi), (ll.y - la) / 0.028);
            acc = max(acc, exp(-dot(d, d)) * (0.7 + 0.6 * oNoise(p * 35.0 + fi)));
          }
          alb = mix(alb, vec3(0.92, 0.97, 1.0), clamp(acc, 0.0, 1.0) * 0.8);
        }
      #endif

      // ---- lighting
      vec3 n = wN;
      float mu0 = max(dot(n, sDir), 0.0);
      float lit;
      #if defined(SURF_VENUS)
        lit = max((dot(n, sDir) + 0.15) / 1.15, 0.0);
        col = alb * lit * SUNC * 1.15;
        float fres = pow(1.0 - mu, 3.0);
        col = atmoSurface(col, toLin(uAtmoDay) * 0.9 * uSunI, toLin(uAtmoTwi) * 0.8, gNdl, fres, uAtmoAmt);
      #else
        lit = minnaert(mu0, mu, 0.92) * smoothstep(-0.03, 0.10, gNdl);
        vec3 lc = alb * lit * SUNC * 1.12;
        #if defined(SATURN)
          if (uHasRing > 0.5) {
            float denom = dot(sDir, uRingN);
            if (abs(denom) > 1e-3) {
              float tHit = -dot(vWorldPos, uRingN) / denom;
              if (tHit > 0.0) {
                float ru = (length(vWorldPos + sDir * tHit) - uRingR.x) / (uRingR.y - uRingR.x);
                if (ru > 0.0 && ru < 1.0) lc *= 1.0 - 0.85 * textureLod(uRingMap, vec2(ru, 0.5), 0.0).a;
              }
            }
          }
        #endif
        col = lc + alb * 0.008;
        float fres = pow(1.0 - mu, 3.0);
        col = atmoSurface(col, toLin(uAtmoDay) * 0.6 * uSunI, toLin(uAtmoTwi) * 0.5, gNdl, fres, uAtmoAmt);
      #endif
      col = mix(col, alb * (0.55 + 0.45 * max(dot(n, vw), 0.0)) * 1.1, uFullLight);
      col += emis;
    #endif

      // faint cool ambient floor (2-4% albedo) so the night hemisphere keeps a dim silhouette and terrain
      #if defined(SURF_EARTH)
        vec3 ambA = dayC;
      #else
        vec3 ambA = alb;
      #endif
      #if defined(SURF_ROCKY) || defined(SURF_MARS)
        float ambK = 0.30; // dark rock: earthshine / sky-light floor
      #else
        float ambK = 0.05;
      #endif
      col += ambA * ambK * vec3(0.62, 0.78, 1.0) * (0.15 + 0.85 * pow(max(dot(n, vw), 0.0), 3.0)) * (1.0 - uFullLight);
      col += vec3(0.45, 0.60, 0.90) * 0.010 * pow(1.0 - mu, 3.0) * (1.0 - uFullLight);

      gl_FragColor = vec4(toSrgb(filmic(col * uExposure)), 1.0);
    }
  `;

  /* ---------------------------------------------------------------
     Earth cloud shell (alpha-blended, lit, no night glow)
     --------------------------------------------------------------- */
  const EARTH_CLOUD_FRAG = `
    uniform sampler2D uBrc;
    uniform sampler2D uCloudMap;
    uniform sampler2D uLiveCloud;
    uniform float uHasBrc, uHasLive;
    uniform float uCloudDrift, uTime, uFx, uFxT, uFullLight, uSunI;
    uniform vec3 uSunDir;
    uniform vec4 uStorm0, uStorm1, uStorm2;
    uniform vec3 uHemi;
    varying vec2 vUv;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    ${NOISE}
    ${LIGHT}
    ${FX}
    void main() {
      vec2 uvDx = dFdx(vUv), uvDy = dFdy(vUv);
      vec3 p = normalize(vObjPos);
      vec2 cuv = vUv + vec2(uCloudDrift, 0.0);
      float cc = uHasBrc > 0.5 ? textureGrad(uBrc, cuv, uvDx, uvDy).b : dot(textureGrad(uCloudMap, cuv, uvDx, uvDy).rgb, vec3(0.333));
      if (uHasLive > 0.5) { vec4 lc = textureGrad(uLiveCloud, vUv, uvDx, uvDy); cc = mix(cc, 0.2 + 0.8 * lc.r, lc.g); }
      float alpha = smoothstep(0.2, 1.0, cc) * 0.92;
      vec3 sDir = normalize(uSunDir);
      float ndl = dot(normalize(vWorldNorm), sDir);
      float fx = uFx;
      float flash = 0.0;
      float nightM = smoothstep(0.10, -0.12, ndl);

      if (fx > 0.5 && fx < 1.5) {
        float cov = hurricaneCover(p, uStorm0.xyz, uStorm0.w, uHemi.x, uFxT);
        cov = max(cov, hurricaneCover(p, uStorm1.xyz, uStorm1.w, uHemi.y, uFxT));
        cov = max(cov, hurricaneCover(p, uStorm2.xyz, uStorm2.w, uHemi.z, uFxT));
        alpha = max(alpha, cov * 0.96);
      } else if (fx > 1.5 && fx < 2.5) {
        float tropics = 1.0 - smoothstep(0.45, 0.70, abs(p.y));
        float fl = lightningFlash(p, 12.0, uFxT, 0.55, 6.0, 12.0) * tropics * (0.8 + 0.6 * alpha) * nightM;
        flash = fl;
      } else if (fx > 3.5 && fx < 4.5) {
        float lat = asin(clamp(p.y, -1.0, 1.0));
        float band = exp(-pow((lat - 0.08 + 0.03 * sin(atan(p.z, p.x) * 2.0 + uFxT * 0.05)) / 0.07, 2.0));
        float cells = oFbm(p * 26.0 + vec3(uFxT * 0.02, 0.0, 0.0)) * 0.7 + oNoise(p * 70.0) * 0.3;
        float clump = smoothstep(0.42, 0.62, cells);
        alpha = max(alpha, band * clump * 0.97);
      } else if (fx > 4.5 && fx < 5.5) {
        vec3 c = uStorm0.xyz;
        float cov = cycloneCover(p, c, uStorm0.w, uHemi.x, uFxT);
        vec3 e1 = normalize(cross(vec3(0.0, 1.0, 0.0), c));
        vec3 tc = normalize(c + e1 * 0.55);
        float tailD = acos(clamp(dot(p, tc), -1.0, 1.0));
        float tail = (1.0 - smoothstep(0.05, 0.25, tailD)) * (0.5 + 0.7 * oFbm(p * 20.0));
        alpha = max(alpha, max(cov, tail * 0.8) * 0.96);
      }

      float dayVis = smoothstep(-0.12, 0.25, ndl);
      vec3 sunCol = mix(vec3(1.0, 0.55, 0.3), vec3(1.0), smoothstep(0.0, 0.35, ndl));
      vec3 lit = 0.97 * sunCol * (0.06 + 0.95 * max(ndl, 0.0)) * dayVis * (0.55 + 0.45 * uSunI);
      lit = mix(lit, vec3(0.9), uFullLight);
      alpha *= mix(0.16, 1.0, dayVis);
      alpha = mix(alpha, alpha * 0.9, uFullLight);
      vec3 col = toSrgb(filmic(lit * (0.72 + 0.16 * gHurr)));
      col += vec3(0.01, 0.014, 0.022) * (1.0 - dayVis);
      if (flash > 0.0) {
        col += vec3(0.78, 0.85, 1.0) * flash * 5.0;
        alpha = max(alpha, clamp(flash * 1.4, 0.0, 1.0));
      }
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `;

  /* Atmosphere shell: BackSide, additive, day/twilight tint */
  const ATMO_FRAG = `
    uniform vec3 uSunDir, uDay, uTwi;
    uniform float uIntensity, uInner;
    varying vec3 vWorldNorm;
    varying vec3 vWorldPos;
    void main() {
      vec3 n = normalize(vWorldNorm);
      vec3 v = normalize(cameraPosition - vWorldPos);
      float fres = 1.0 - abs(dot(n, v));
      float sunO = dot(n, normalize(uSunDir));
      vec3 c = mix(uTwi, uDay, smoothstep(-0.25, 0.75, sunO));
      float a = pow(1.0 - clamp((fres - uInner) / (1.0 - uInner), 0.0, 1.0), 3.0);
      a *= smoothstep(-0.5, 1.0, sunO) * uIntensity;
      a = clamp(a, 0.0, 1.0);
      gl_FragColor = vec4(c * a, a);
    }
  `;

  /* Aurora oval shell (additive) */
  const AURORA_FRAG = `
    uniform vec3 uSunDir, uPole, uColLow, uColHigh;
    uniform float uOvalLat, uTime, uIntensity, uNightBias;
    uniform sampler2D uGrid;
    uniform float uHasGrid;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    varying vec3 vWorldPos;
    ${NOISE}
    void main() {
      vec3 p = normalize(vObjPos);
      vec3 n = normalize(vWorldNorm);
      vec3 v = normalize(cameraPosition - vWorldPos);
      float mlat = asin(clamp(abs(dot(p, uPole)), 0.0, 1.0));
      vec3 pl = dot(p, uPole) >= 0.0 ? uPole : -uPole;
      vec3 e1 = normalize(cross(abs(pl.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), pl));
      vec3 e2 = cross(pl, e1);
      float az = atan(dot(p, e2), dot(p, e1));
      float wob = 0.035 * sin(az * 3.0 + oNoise(p * 2.0) * 5.0 + uTime * 0.12) + 0.018 * sin(az * 7.0 - uTime * 0.2 + oNoise(p * 4.0) * 4.0) + 0.014 * (oNoise(p * 6.0 + vec3(uTime * 0.1)) - 0.5);
      float dl = (mlat - (uOvalLat + wob)) / 0.018;
      // continuous curtains: noise-varying ray density, brightness and height
      float r1 = 0.62 * oNoise(vec3(az * 38.0, uTime * 0.32, 1.0)) + 0.38 * oNoise(vec3(az * 105.0 + 3.0, uTime * 0.55, 2.0));
      float rays = 0.25 + 0.95 * smoothstep(0.18, 0.78, r1);
      float bright = 0.30 + 1.15 * oNoise(vec3(az * 3.5 + uTime * 0.02, uTime * 0.18, 3.0));
      float ext = mix(0.7, 1.9, oNoise(vec3(az * 12.0, uTime * 0.12, 5.0)));
      float green = (dl < 0.0 ? exp(-dl * dl / 0.30) : exp(-pow(dl / ext, 2.0))) * rays * bright;
      float red = exp(-pow((dl - 2.0 * ext) / 1.4, 2.0)) * (0.20 + 0.45 * oNoise(vec3(az * 9.0, uTime * 0.15, 8.0))) * bright * 0.7 * smoothstep(0.7, 1.3, ext);
      if (uHasGrid > 0.5) {
        // NOAA OVATION probability grid (body-fixed: lon east from +X, row j = lat -90+j)
        float lonE = atan(-p.z, p.x), lat = asin(clamp(p.y, -1.0, 1.0));
        vec2 g = vec2((mod(lonE * 57.29578 + 360.0, 360.0) + 0.5) / 360.0, (lat * 57.29578 + 90.5) / 181.0);
        float prob = texture2D(uGrid, g).r;
        float poleP = texture2D(uGrid, g + vec2(0.0, sign(lat) * 4.0 / 181.0)).r;
        green = smoothstep(0.03, 0.5, prob) * rays * (0.6 + 0.6 * bright);
        red = smoothstep(0.03, 0.4, poleP) * (1.0 - smoothstep(0.03, 0.5, prob)) * 0.5 * bright;
      }
      float nightM = smoothstep(0.15, -0.25, dot(n, normalize(uSunDir)));
      float night = mix(1.0, nightM, uNightBias);
      float ndv = clamp(dot(n, v), 0.0, 1.0);
      float limb = 1.0 + 2.2 * pow(1.0 - ndv, 2.0);
      float tot = (green + red * 0.9) * night * limb * uIntensity;
      vec3 c = (uColLow * green + uColHigh * red * 0.9) / max(green + red * 0.9, 1e-3);
      gl_FragColor = vec4(c, clamp(tot, 0.0, 1.0));
    }
  `;

  const TAIL_FRAG = `
    uniform vec3 uColor;
    uniform float uIntensity, uTime;
    varying vec3 vN;
    varying vec3 vV;
    varying float vAlong;
    ${NOISE}
    void main() {
      float along = clamp(vAlong, 0.0, 1.0);
      float a = pow(1.0 - along, 1.5) * smoothstep(0.0, 0.08, along) * abs(dot(normalize(vN), normalize(vV)));
      a *= 0.75 + 0.5 * oNoise(vec3(along * 9.0 - uTime * 0.4, vN.x * 3.0, vN.z * 3.0));
      a *= uIntensity * 2.4;
      gl_FragColor = vec4(uColor * a, clamp(a, 0.0, 1.0));
    }
  `;
  const TAIL_VERT = `
    varying vec3 vN;
    varying vec3 vV;
    varying float vAlong;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      vAlong = -position.y;
      gl_Position = projectionMatrix * mv;
    }
  `;

  const PROM_VERT = `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }
  `;
  const PROM_FRAG = `
    uniform vec3 uColor;
    uniform float uIntensity, uTime, uRain;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      float ndv = abs(dot(normalize(vN), normalize(vV)));
      float a = pow(ndv, 0.7) * uIntensity;
      float d = abs(vUv.x - 0.5) * 2.0;
      if (uRain > 0.5) {
        float blob = smoothstep(0.85, 1.0, fract(d * 6.0 - uTime * 0.25));
        a *= 0.25 + 1.1 * blob;
      } else {
        a *= 0.85 + 0.25 * sin(vUv.x * 40.0 - uTime * 1.5);
      }
      gl_FragColor = vec4(uColor * a, clamp(a, 0.0, 1.0));
    }
  `;

  /* ---------------------------------------------------------------
     Saturn rings: planet shadow, lit/unlit side, forward scatter
     --------------------------------------------------------------- */
  const RING_FRAG = `
    uniform sampler2D uMap;
    uniform float uHasMap;
    uniform vec3 uSunDir;
    uniform vec3 uRingN;
    uniform float uFullLight, uExposure, uSunI;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    ${LIGHT}
    void main() {
      vec4 ringTex = uHasMap > 0.5
        ? texture2D(uMap, vec2(vUv.x, 0.5))
        : vec4(0.92, 0.84, 0.66, smoothstep(0.02, 0.14, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x)) * (0.72 + 0.25 * sin(vUv.x * 58.0)));
      if (ringTex.a < 0.03) discard;
      float ringlet = 0.92 + 0.10 * sin(vUv.x * 240.0) * cos(vUv.x * 67.0);
      if (uHasMap > 0.5) {
        // the shipped profile is a grey opacity/brightness map: tint it cream/tan (B ring brightest, C faint, Cassini gap dark)
        ringTex.rgb = clamp(ringTex.rgb * vec3(1.20, 1.05, 0.86) * 1.55, 0.0, 1.0);
      }
      vec3 sDir = normalize(uSunDir);
      float proj = dot(vWorldPos, sDir);
      float shadow = 1.0;
      if (proj < 0.0) {
        float perp = length(vWorldPos - sDir * proj);
        shadow = mix(0.04, 1.0, smoothstep(0.96, 1.03, perp));
      }
      shadow = mix(shadow, 1.0, uFullLight);
      vec3 toCam = normalize(cameraPosition - vWorldPos);
      bool same = sign(dot(sDir, uRingN)) == sign(dot(toCam, uRingN));
      float lit = same ? 1.0 : (0.08 + 0.35 * (1.0 - ringTex.a));
      lit += 0.5 * pow(max(0.0, dot(-sDir, -toCam)), 8.0) * (1.0 - ringTex.a);
      lit = mix(lit, 1.0, uFullLight);
      vec3 col = toLin(ringTex.rgb) * ringlet * lit * (0.06 + 0.94 * shadow) * uSunI * 1.15;
      gl_FragColor = vec4(toSrgb(filmic(col * uExposure)), clamp(ringTex.a, 0.0, 1.0));
    }
  `;

  /* ---------------------------------------------------------------
     Exoplanets (procedural) with FX; cloud shell with FX
     --------------------------------------------------------------- */
  const EXO_FRAG = `
    uniform float uTime, uSeed, uCamDist, uFullLight, uFx, uFxT, uSunI;
    uniform vec3 uSunDir, uOceanColor, uLandColor, uAtmoColor;
    varying vec2 vUv;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    varying vec3 vWorldTan;
    varying vec3 vWorldBit;
    varying vec3 vWorldPos;
    ${NOISE}
    ${LIGHT}
    ${FX}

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

      // lava ocean (55 Cnc e): glowing ridged cracks on the day side
      vec3 emis = vec3(0.0);
      if (uFx > 2.5 && uFx < 3.5) {
        float crack = oRidged(p * 9.0 + vec3(uFxT * 0.01)) ;
        float crack2 = oRidged1(p * 26.0 + vec3(3.0));
        float lava = smoothstep(0.55, 0.95, crack * 0.8 + crack2 * 0.5);
        surf = mix(surf * 0.35, vec3(0.05, 0.02, 0.02), 0.5);
        emis = vec3(1.0, 0.35, 0.08) * lava * (0.6 + 0.9 * dayEnv) * 1.4;
      }
      // WASP-76b night-side glow
      if (uFx > 1.5 && uFx < 2.5) {
        emis += vec3(0.9, 0.3, 0.06) * 0.10 * (1.0 - dayEnv);
      }

      vec3 rakeDir = normalize(vw * 0.42 + wT * 0.78 + wB * 0.46);
      float rakeLit = 0.66 + 0.52 * max(0.0, dot(nrm, rakeDir));
      float phaseLit = 0.12 + dayEnv * (0.18 + 0.96 * max(0.0, bNdl)) * mix(1.0, rakeLit, 0.25 * smoothstep(0.55, 0.98, gNdl) * zoomDetail);
      float fullLit = clamp(0.60 + 0.56 * max(0.0, dot(nrm, rakeDir)), 0.52, 1.18);
      float dayLit = mix(phaseLit, fullLit, uFullLight);
      vec3 halfV = normalize(sDir + vw);
      float spec = pow(max(0.0001, dot(nrm, halfV)), 34.0) * (1.0 - landMask) * 0.52 * max(0.0, smoothstep(-0.1, 0.2, bNdl));
      float ndv = clamp(dot(wN, vw), 0.0, 1.0);
      float fres = pow(max(0.0001, 1.0 - ndv), 3.0);
      vec3 col = toLin(surf) * dayLit * 1.35 + vec3(spec) * (0.35 + 0.65 * dayEnv) + toLin(uAtmoColor) * fres * (0.32 + 0.62 * max(0.0, gNdl + 0.3)) + emis;
      gl_FragColor = vec4(toSrgb(filmic(col)), 1.0);
    }
  `;

  const EXO_CLOUD_FRAG = `
    uniform float uTime, uSeed, uFullLight, uFx, uFxT;
    uniform vec3 uSunDir;
    varying vec3 vObjPos;
    varying vec3 vWorldNorm;
    ${NOISE}
    ${FX}
    void main() {
      vec3 p = normalize(vObjPos);
      float baseC = oFbm(p * 4.8 + vec3(uTime * 0.018, 0.0, uSeed * 3.7));
      float wispC = oNoise(p * 16.0 + vec3(uTime * 0.024, 1.3, uSeed * 2.1));
      float c = baseC * 0.72 + wispC * 0.28;
      float alpha = smoothstep(0.54, 0.78, c) * 0.72;
      float ndl = dot(normalize(vWorldNorm), normalize(uSunDir));
      float lit = mix(mix(0.14, 1.02, smoothstep(-0.18, 0.38, ndl)), 1.0, uFullLight);
      vec3 tint = vec3(0.95, 0.98, 1.0);
      vec3 emis = vec3(0.0);
      float fx = uFx;
      vec2 ll = vec2(atan(-p.z, p.x), asin(clamp(p.y, -1.0, 1.0)));
      if (fx > 0.5 && fx < 1.5) {
        // glass-rain winds: fast zonal blue-white streaks
        float s = oNoise(vec3(ll.x * 2.0 + uFxT * 1.5, ll.y * 40.0, 0.0));
        float st = smoothstep(0.55, 0.85, s) * (1.0 - smoothstep(0.9, 1.3, abs(ll.y)));
        alpha = max(alpha, st * 0.65);
        tint = mix(tint, vec3(0.55, 0.78, 1.0), st);
        emis = vec3(0.2, 0.45, 0.9) * st * 0.35;
      } else if (fx > 1.5 && fx < 2.5) {
        // iron rain: orange streaks near the evening terminator
        float term = exp(-pow(ndl / 0.28, 2.0));
        float s = oNoise(vec3(p.x * 30.0, p.y * 45.0 - uFxT * 0.8, p.z * 30.0));
        float st = smoothstep(0.55, 0.9, s) * term;
        alpha = max(alpha, st * 0.7);
        tint = mix(tint, vec3(1.0, 0.55, 0.2), st);
        emis = vec3(1.0, 0.4, 0.1) * st * 0.9;
        lit = max(lit, 0.5 * st);
      } else if (fx > 4.5 && fx < 5.5) {
        float cov = cycloneCover(p, normalize(vec3(0.7, 0.45, 0.55)), 0.30, -1.0, uFxT);
        alpha = max(alpha, cov * 0.9);
      } else if (fx > 5.5 && fx < 6.5) {
        float cov = cycloneCover(p, normalize(vec3(0.6, 0.55, 0.58)), 0.30, -1.0, uFxT);
        float band = exp(-pow((ll.y - 0.15) / 0.09, 2.0)) * smoothstep(0.5, 0.8, oFbm(p * 16.0 + vec3(uFxT * 0.03)));
        alpha = max(alpha, max(cov * 0.9, band * 0.6));
      }
      if (alpha < 0.02) discard;
      gl_FragColor = vec4(tint * lit + emis, alpha);
    }
  `;

  global.SkyOrbitShaders = {
    VERT, NOISE, LIGHT, FX,
    PLANET_FRAG, EARTH_CLOUD_FRAG, ATMO_FRAG, AURORA_FRAG,
    TAIL_FRAG, TAIL_VERT, PROM_VERT, PROM_FRAG,
    RING_FRAG, EXO_FRAG, EXO_CLOUD_FRAG,
  };
})(window);
