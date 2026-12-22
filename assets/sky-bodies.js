/* =====================================================================
   SkyBodies (SKY-096/097): the look of the Sun, planets, moons and rings in the
   universe map (system3d). Loaded before sky-webgl.js; exposes window.SkyBodies.
   - Linear light, a filmic (ACES fit) tone curve and sRGB out, like the close-up view.
   - Sun at the world origin is the only light. Per-body looks are #defines:
     EARTH (day map, city lights on the night side, clouds, ocean glint), GAS (limb
     darkening), ICE (Uranus / Neptune haze), VENUS (featureless cloud deck: that is how it
     looks in visible light), ROCK (lunar-Lambert + normal map), SUN (limb darkening +
     granulation), DWARF (Pluto, procedural albedo).
   - Saturn: the rings shade the planet and the planet shades the rings (analytic, no
     shadow maps). Atmospheres are a thin additive shell outside the limb.
   If this file is missing, sky-webgl.js keeps its legacy flat shader.
   ===================================================================== */
(function (global) {
  "use strict";

  const COMMON = `
    vec3 toLin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
    vec3 toSrgb(vec3 c){ return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
    vec3 filmic(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vnoise(vec3 x){
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
    // SKY-101: soft shoulder. Unchanged up to 0.55 (textures keep their own colours), then rolls off to 1
    vec3 shoulder(vec3 x){ return mix(x, 0.55 + 0.45 * (1.0 - exp(-(x - 0.55) / 0.45)), step(0.55, x)); }
  `;

  const VERT = `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vP;
    varying vec3 vO;
    varying vec3 vT;
    varying vec3 vB;
    void main() {
      vUv = uv;
      vec3 p = normalize(position);
      vO = p;
      vec3 upRef = abs(p.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 oT = normalize(cross(upRef, p)), oB = normalize(cross(p, oT));
      vN = normalize((vec4(normalMatrix * normal, 0.0) * viewMatrix).xyz);   // inverse transpose: right for a flattened globe
      vT = normalize(mat3(modelMatrix) * oT);
      vB = normalize(mat3(modelMatrix) * oB);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const FRAG = COMMON + `
    uniform sampler2D uMap, uNight, uBrc, uNrm, uRingMap;
    uniform float uHasMap, uHasNight, uHasBrc, uHasNrm, uHasRing;
    uniform vec3 uBaseColor, uTint, uAtmo;
    uniform float uTime, uDetail, uFull, uKey, uAtmoIn;
    uniform vec4 uShadow[4];   // SKY-108: moons casting shadows: position (planet radii, world axes), radius
    uniform vec3 uCenter, uRingN;
    uniform float uRadius;
    uniform vec2 uRingR;
    uniform vec3 uSunPos;
    uniform float uFade;
    varying vec2 vUv;
    varying vec3 vN, vP, vO, vT, vB;
    void main() {
      vec3 N = normalize(vN);
      vec3 L = normalize(uSunPos - vP);              // the Sun: the world origin in the map, far away in the Earth view
      vec3 V = normalize(cameraPosition - vP);
      float mu0 = dot(N, L), mu = max(dot(N, V), 0.0);
      vec3 alb = uHasMap > 0.5 ? toLin(texture2D(uMap, vUv).rgb) : toLin(uBaseColor);
      alb *= uTint;
      vec3 col;
    #ifdef SUN
      // SKY-101: limb darkening per channel (stronger in the blue), two octaves of granulation, low-latitude spots
      vec3 I = pow(vec3(mu), vec3(0.42, 0.62, 0.95));
      float g = fbm(vO * 38.0 + vec3(0.0, uTime * 0.05, 0.0)), g2 = fbm(vO * 90.0 + vec3(0.0, 0.0, uTime * 0.03));
      float sp = fbm(vO * 6.4 + 7.0) * smoothstep(0.6, 0.2, abs(vO.y));
      float spot = 1.0 - 0.75 * smoothstep(0.62, 0.70, sp);
      col = vec3(1.0, 0.80, 0.52) * uTint * I * (0.86 + 0.28 * g2 * g + 0.10 * g) * spot * 0.95;
      gl_FragColor = vec4(toSrgb(shoulder(col)) * uFade, 1.0);
      return;
    #else
      float lit;
    #ifdef ROCK
      if (uHasNrm > 0.5) {
        vec3 tn = texture2D(uNrm, vUv).xyz * 2.0 - 1.0;
        N = normalize(vT * tn.x * 2.4 + vB * tn.y * 2.4 + N * tn.z);
        mu0 = dot(N, L);
      }
      float alpha = acos(clamp(dot(L, V), -1.0, 1.0));
      float Lw = mix(1.0, 0.4, smoothstep(0.0, 2.2, alpha));
      lit = 2.0 * Lw * max(mu0, 0.0) / (max(mu0, 0.0) + mu + 1e-3) + (1.0 - Lw) * max(mu0, 0.0);
    #elif defined(GAS) || defined(ICE) || defined(VENUS)
      // Minnaert limb darkening (k ~ 0.9 for cloud decks)
      lit = pow(max(mu0, 0.0), 0.9) * pow(max(mu, 0.05), -0.1);
    #else
      lit = max(mu0, 0.0);
    #endif
    #ifdef VENUS
      float v = fbm(vO * 6.0 + vec3(uTime * 0.01, 0.0, 0.0));
      alb = toLin(vec3(0.93, 0.86, 0.68)) * (0.94 + 0.08 * v);
    #endif
    #ifdef ICE
      if (uHasMap < 0.5) { float b = 0.5 + 0.5 * sin(vO.y * 18.0 + fbm(vO * 4.0) * 2.0); alb *= 0.95 + 0.06 * b; }
    #endif
    #ifdef DWARF
      float d = fbm(vO * 5.0);
      alb *= 0.65 + 0.7 * d;
      if (vO.x > 0.2 && vO.y < 0.35 && vO.y > -0.45) alb = mix(alb, toLin(vec3(0.93, 0.9, 0.85)), smoothstep(0.3, 0.7, d + 0.3 * vO.x));
    #endif
      float shade = 1.0;
    #ifdef GAS
      {
        vec3 sp = (vP - uCenter) / max(uRadius, 1e-9);
        for (int i = 0; i < 4; i++) {
          vec4 m = uShadow[i];
          float t = dot(m.xyz - sp, L);
          if (m.w > 0.0 && t > 0.0) shade *= mix(0.12, 1.0, smoothstep(m.w * 0.75, m.w * 1.25, length(m.xyz - sp - L * t)));
        }
      }
    #endif
    #ifdef RINGED
      if (uHasRing > 0.5) {   // ring shadow: the ray toward the Sun crosses the ring plane inside the rings
        float den = dot(L, uRingN);
        if (abs(den) > 1e-4) {
          float t = dot(uCenter - vP, uRingN) / den;
          if (t > 0.0) {
            float r = length(vP + L * t - uCenter) / uRadius;
            if (r > uRingR.x && r < uRingR.y) shade *= 1.0 - 0.85 * texture2D(uRingMap, vec2((r - uRingR.x) / (uRingR.y - uRingR.x), 0.5)).a;
          }
        }
      }
    #endif
      col = alb * lit * shade * uKey;
    #ifdef EARTH
      float ocean = 0.0, cloud = 0.0;
      if (uHasBrc > 0.5) {
        vec3 brc = texture2D(uBrc, vUv).rgb;
        ocean = 1.0 - smoothstep(0.30, 0.55, brc.g);
        cloud = texture2D(uBrc, vUv + vec2(uTime * 0.0004, 0.0)).b;
      }
      vec3 H = normalize(L + V);
      col += vec3(1.0, 0.92, 0.8) * ocean * (1.0 - cloud) * pow(max(dot(N, H), 0.0), 90.0) * 2.2 * step(0.0, mu0);
      col = mix(col, vec3(lit * 3.0) * shade, cloud * 0.85);
      if (uHasNight > 0.5) {
        float dark = 1.0 - smoothstep(-0.12, 0.08, mu0);
        col += toLin(texture2D(uNight, vUv).rgb) * vec3(1.0, 0.82, 0.55) * dark * (1.0 - cloud * 0.8) * 1.6;
      }
    #endif
      // atmosphere seen inside the limb: blue by day, warm at the terminator
      float fres = pow(1.0 - mu, 4.0) * uAtmoIn;
      vec3 sky = mix(uAtmo * vec3(1.4, 0.7, 0.45), uAtmo, smoothstep(-0.15, 0.5, mu0));
      col += sky * fres * smoothstep(-0.1, 0.5, mu0) * 0.5;
      col += alb * uKey * mix(0.07, 0.004, smoothstep(0.0, 0.15, uDetail));   // night side: almost black on a globe, readable on a small symbol
      col = mix(col, alb * 2.2, uFull);
      gl_FragColor = vec4(toSrgb(shoulder(col)) * uFade, 1.0);
    #endif
    }
  `;

  /* glow outside the limb: an additive shell (scale ATMO_SCALE). Each fragment measures how close its sight line passes
     to the planet: brightest just above the limb, fading out to the shell, faint over the disc; lit where the Sun is up. */
  const ATMO_FRAG = `
    uniform vec3 uColor, uSunPos;
    uniform float uAmt, uShell;
    varying vec3 vP, vC;
    varying float vR;
    void main() {
      vec3 dir = normalize(vP - cameraPosition), oc = vC - cameraPosition;
      float tc = dot(oc, dir);
      vec3 pc = cameraPosition + dir * tc;
      float b = length(pc - vC), Rb = vR / uShell;
      float h = (b - Rb) / max(vR - Rb, 1e-6);
      float g = b < Rb ? 0.18 * pow(b / Rb, 6.0) : pow(clamp(1.0 - h, 0.0, 1.0), 2.4);
      vec3 n = normalize(pc - vC), L = normalize(uSunPos - pc);
      float sl = dot(n, L);
      float day = smoothstep(-0.35, 0.35, sl);
      vec3 c = mix(uColor * vec3(1.35, 0.62, 0.38), uColor, smoothstep(0.0, 0.5, sl));
      float a = g * day * uAmt;
      gl_FragColor = vec4(c * a, 1.0);
    }
  `;
  const ATMO_VERT = `
    varying vec3 vP, vC;
    varying float vR;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      vC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      vR = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  /* Saturn's rings: profile texture (radius -> grey brightness/opacity), the planet's shadow,
     the unlit face dimmer, forward scattering when seen against the Sun */
  const RING_VERT = `
    varying vec2 vUv;
    varying vec3 vP;
    void main() { vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
  `;
  const RING_FRAG = COMMON + `
    uniform sampler2D uMap;
    uniform float uHasMap, uFull;
    uniform vec3 uCenter, uRingN;
    uniform float uRadius;
    varying vec2 vUv;
    varying vec3 vP;
    void main() {
      vec4 t = uHasMap > 0.5 ? texture2D(uMap, vec2(vUv.x, 0.5))
        : vec4(0.9, 0.82, 0.64, smoothstep(0.02, 0.14, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x)) * (0.7 + 0.25 * sin(vUv.x * 58.0)));
      if (t.a < 0.03) discard;
      if (uHasMap > 0.5) t.rgb = clamp(t.rgb * vec3(1.2, 1.05, 0.86) * 1.5, 0.0, 1.0);
      vec3 L = normalize(-vP), V = normalize(cameraPosition - vP);
      // planet shadow: distance of the point from the planet-Sun line, behind the planet
      vec3 d = vP - uCenter;
      float proj = dot(d, L), sh = 1.0;
      if (proj < 0.0) sh = mix(0.04, 1.0, smoothstep(0.97, 1.03, length(d - L * proj) / uRadius));
      bool same = sign(dot(L, uRingN)) == sign(dot(V, uRingN));
      float lit = same ? 1.0 : 0.1 + 0.4 * (1.0 - t.a);
      lit += 0.6 * pow(max(0.0, dot(-L, V)), 8.0) * (1.0 - t.a);
      float ringlet = 0.93 + 0.09 * sin(vUv.x * 240.0) * cos(vUv.x * 67.0);
      vec3 col = toLin(t.rgb) * ringlet * lit * (0.05 + 0.95 * sh) * 0.85;
      col = mix(col, toLin(t.rgb) * 1.8, uFull);
      gl_FragColor = vec4(toSrgb(shoulder(col)), t.a);
    }
  `;

  /* per-body look: shader defines and atmosphere. SKY-101: `key` is the light on the surface, set per body from the
     mean brightness of its 2K map so no disc burns to white or turns grey (`low` rescales it for the brighter 1K maps drawn while the body is small); `inner` is the haze seen inside the limb;
     `flat` is the flattening (NASA fact sheets). */
  const LOOK = {
    Sun: { def: "SUN" },
    Mercury: { def: "ROCK", key: 5.2, low: 0.38 },
    Venus: { def: "VENUS", atmo: [1.0, 0.86, 0.55], amt: 0.7, inner: 0.3, key: 0.62 },
    Earth: { def: "EARTH", atmo: [0.32, 0.6, 1.0], amt: 1.25, inner: 1, key: 1.55, flat: 0.0034 },
    Moon: { def: "ROCK", key: 5.6, low: 0.27 },
    Mars: { def: "ROCK", atmo: [1.0, 0.62, 0.45], amt: 0.35, inner: 0.35, key: 3.4, flat: 0.0059, low: 0.47 },
    Jupiter: { def: "GAS", key: 0.72, flat: 0.06487, low: 1.68 },
    Saturn: { def: "GAS", ringed: true, key: 0.78, flat: 0.09796, low: 1.23 },
    Uranus: { def: "ICE", atmo: [0.6, 0.9, 1.0], amt: 0.55, key: 1.0, flat: 0.0229 },
    Neptune: { def: "ICE", atmo: [0.45, 0.62, 1.0], amt: 0.55, key: 1.05, flat: 0.0171, low: 0.8 },
    Pluto: { def: "DWARF", atmo: [0.6, 0.7, 1.0], amt: 0.12, key: 1.0 },
  };

  function bodyMaterial(THREE, id, color) {
    const look = LOOK[id] || { def: "ROCK" };
    const defines = {}; defines[look.def] = "";
    if (look.ringed) defines.RINGED = "";
    const at = look.atmo || [0, 0, 0];
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null }, uNight: { value: null }, uBrc: { value: null }, uNrm: { value: null }, uRingMap: { value: null },
        uHasMap: { value: 0 }, uHasNight: { value: 0 }, uHasBrc: { value: 0 }, uHasNrm: { value: 0 }, uHasRing: { value: 0 },
        uBaseColor: { value: new THREE.Color(color) }, uTint: { value: new THREE.Color(1, 1, 1) }, uAtmo: { value: new THREE.Color(at[0], at[1], at[2]) },
        uKey: { value: look.key || 1 }, uAtmoIn: { value: look.inner || 0 }, uTime: { value: 0 }, uDetail: { value: 0 }, uFull: { value: 0 },
        uCenter: { value: new THREE.Vector3() }, uRingN: { value: new THREE.Vector3(0, 1, 0) }, uRadius: { value: 1 }, uRingR: { value: new THREE.Vector2(1.24, 2.33) },
        // legacy name kept so existing code that sets uEmissive keeps compiling (unused here)
        uEmissive: { value: id === "Sun" ? 1 : 0 },
        uSunPos: { value: new THREE.Vector3() }, uFade: { value: 1 },
        uShadow: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      },
      defines, vertexShader: VERT, fragmentShader: FRAG,
    });
  }
  function atmoMaterial(THREE, id) {
    const look = LOOK[id];
    if (!look || !look.amt) return null;
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(look.atmo[0], look.atmo[1], look.atmo[2]) }, uAmt: { value: look.amt }, uSunPos: { value: new THREE.Vector3() }, uShell: { value: ATMO_SCALE[id] || 1.03 } },
      vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG,
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
  }
  function ringMaterial(THREE) {
    return new THREE.ShaderMaterial({
      uniforms: { uMap: { value: null }, uHasMap: { value: 0 }, uFull: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uRingN: { value: new THREE.Vector3(0, 1, 0) }, uRadius: { value: 1 } },
      vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
  }
  /* shell scale per body: thicker for the hazy giants and Venus, thin for Mars and Pluto */
  const ATMO_SCALE = { Venus: 1.05, Earth: 1.035, Mars: 1.02, Uranus: 1.03, Neptune: 1.03, Pluto: 1.015 };

  const api = { LOOK, ATMO_SCALE, bodyMaterial, atmoMaterial, ringMaterial, VERT, FRAG, RING_FRAG, ATMO_FRAG };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyBodies = api;
})(typeof window !== "undefined" ? window : globalThis);
