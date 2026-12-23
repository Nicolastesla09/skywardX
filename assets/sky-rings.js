/* =====================================================================
   SkyRings (SKY-123): Saturn's rings from Cassini measurements, shared by every scene.
   Load before orbit-shaders.js, sky-bodies.js and sky-webgl.js; exposes window.SkyRings.
   - Profile assets/planets/saturn_rings_uvis.png (tools/build-ring-profile.mjs), 4096x1, 1.24-2.33 Saturn radii:
     R = sqrt(tau / 6) MEASURED (Cassini UVIS occultations), G = particle brightness and B = warmth TUNED BY EYE.
   - Single scattering in a thin slab (Chandrasekhar): lit side and unlit side have their own formulas, so the dense
     B ring turns dark seen from the unlit side while the C ring and the Cassini Division glow.
   - Planet shadow on the rings: analytic oblate spheroid. Ring shadow on the globe: exp(-tau / mu0).
   - No invented ringlets: all radial structure comes from the profile, and mipmaps keep it from shimmering.
   ===================================================================== */
(function (global) {
  "use strict";

  const R_SATURN_KM = 60268, INNER = 1.24, OUTER = 2.33, FLATTENING = 0.09796, TAU_MAX = 6, SAMPLES = 4096, MU_MIN = 0.02;
  const INNER_KM = INNER * R_SATURN_KM, OUTER_KM = OUTER * R_SATURN_KM;
  const MAP_URL = "./assets/planets/saturn_rings_uvis.png";

  /* ---- the same optics in JS, for tests ---- */
  const decodeTau = (byte) => TAU_MAX * (byte / 255) * (byte / 255);
  const radiusOfSample = (i) => INNER_KM + (i + 0.5) * (OUTER_KM - INNER_KM) / SAMPLES;
  const coverage = (mu, tau) => 1 - Math.exp(-tau / Math.max(MU_MIN, Math.abs(mu)));
  /* reflected (lit) or transmitted (unlit) light of a slab for a unit particle albedo; mu: viewer, mu0: Sun */
  function radiance(mu, mu0, tau, lit) {
    const m = Math.max(MU_MIN, Math.abs(mu)), s = Math.max(MU_MIN, Math.abs(mu0));
    if (lit) return s / (m + s) * (1 - Math.exp(-tau * (1 / m + 1 / s)));
    if (Math.abs(m - s) < 0.01) { const c = (m + s) / 2; return s * tau / (c * c) * Math.exp(-tau / c); }   // the limit, taken midway
    return s / (m - s) * (Math.exp(-tau / m) - Math.exp(-tau / s));
  }

  /* ---- GLSL chunk: pure functions, no uniforms, safe to paste into any fragment shader ---- */
  const GLSL = `
    float skyRingTau(vec4 texel) { return 6.0 * texel.r * texel.r; }
    // light factor (linear) that the rings leave on the globe; u = (r - inner) / (outer - inner), mu0 = |dot(sunDir, ringNormal)|
    float skyRingShade(sampler2D map, float u, float mu0) {
      float tau = skyRingTau(texture2D(map, vec2(clamp(u, 0.0, 1.0), 0.5)));
      if (u <= 0.0 || u >= 1.0) return 1.0;
      return mix(0.05, 1.0, exp(-tau / max(abs(mu0), 0.02)));
    }
    // 0 inside the planet's shadow, 1 in sunlight; p in planet radii from the centre, L to the Sun, N the polar axis
    float skyRingGlobeShadow(vec3 p, vec3 L, vec3 N) {
      float s = 1.0 / (1.0 - ${FLATTENING}) - 1.0;
      vec3 q = p + N * (dot(p, N) * s), d = normalize(L + N * (dot(L, N) * s));
      float t = dot(q, d);
      if (t >= 0.0) return 1.0;
      return smoothstep(0.994, 1.006, length(q - d * t));
    }
  `;

  /* The radius comes from the vertex position, not from uv: uv interpolated across a ring segment would bend the
     ringlets into a polygon. uRadius > 0: the caller gives centre, normal and planet radius (world);
     uRadius == 0: all three come from the mesh's own matrix (a ring in its local XY plane). */
  const VERT = `
    uniform vec3 uCenter, uRingN;
    uniform float uRadius, uUnit;
    varying vec2 vLocal;
    varying vec3 vP, vC, vN;
    varying float vR;
    void main() {
      vLocal = position.xy / uUnit;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      if (uRadius > 0.0) { vC = uCenter; vN = uRingN; vR = uRadius; }
      else {
        vC = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vN = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
        vR = length(mat3(modelMatrix) * vec3(uUnit, 0.0, 0.0));
      }
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  /* Output is premultiplied (ONE, ONE_MINUS_SRC_ALPHA). The frame buffer holds sRGB, so the share of the background
     that survives is chosen to give the linear-light result on black space and on a bright globe (0.75 sRGB). */
  const FRAG = `
    uniform sampler2D uMap;
    uniform float uHasMap, uFull, uFullLight, uExposure, uSunI;
    uniform vec3 uSunDir, uSunPos;
    varying vec2 vLocal;
    varying vec3 vP, vC, vN;
    varying float vR;
    ${GLSL}
    vec3 srgb(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }
    vec3 shoulder(vec3 x) { return mix(x, 0.55 + 0.45 * (1.0 - exp(-(x - 0.55) / 0.45)), step(0.55, x)); }
    void main() {
      if (uHasMap < 0.5) discard;
      float u = (length(vLocal) - ${INNER}) / ${(OUTER - INNER).toFixed(2)};
      vec4 t = texture2D(uMap, vec2(clamp(u, 0.0, 1.0), 0.5));
      if (u < 0.0 || u > 1.0) discard;
      float tau = skyRingTau(t);

      vec3 N = normalize(vN), V = normalize(cameraPosition - vP);
      vec3 L = dot(uSunDir, uSunDir) > 0.25 ? normalize(uSunDir) : normalize(uSunPos - vP);
      float nv = dot(N, V), nl = dot(N, L);
      float mu = max(abs(nv), 0.02), mu0 = max(abs(nl), 0.02);
      float alpha = 1.0 - exp(-tau / mu);

      vec3 tint = mix(vec3(1.0), vec3(1.0, 0.72, 0.45), t.b);
      vec3 albedo = tint * t.g;
      float expo = clamp(0.5 * (mu + mu0) / mu0, 1.0, 2.5);   // for the eye: keeps a low Sun from blacking the rings out

      vec3 I;
      if (nv * nl >= 0.0) {
        I = albedo * (mu0 / (mu + mu0)) * (1.0 - exp(-tau * (1.0 / mu + 1.0 / mu0))) * 0.9 * expo;   // 0.9: as bright beside the globe as in Cassini pictures
      } else {
        float c2 = 0.5 * (mu + mu0);
        float tr = abs(mu - mu0) < 0.01 ? mu0 * tau / (c2 * c2) * exp(-tau / c2) : mu0 / (mu - mu0) * (exp(-tau / mu) - exp(-tau / mu0));
        I = albedo * (tr * 0.84 * expo + 0.012 * alpha);   // the second term: a little light from the planet
      }
      I *= mix(0.55, 1.0, smoothstep(0.02, 0.2, mu));   // grazing views: real clumps shade each other (tuned by eye)

      // fine grains scatter forward: thin parts light up against the Sun; nothing where there is nothing
      I += tint * 0.9 * pow(max(0.0, dot(-L, V)), 8.0) * alpha * (1.0 - alpha);

      float sun = skyRingGlobeShadow((vP - vC) / vR, L, N);
      I *= mix(0.002, 1.0, sun);   // in the shadow only a trace of light from the planet is left
      I = mix(I * uExposure * uSunI, albedo * alpha * 0.85, max(uFull, uFullLight));

      vec3 c = shoulder(I);
      vec3 src = srgb(c);
      float keep = clamp((srgb(c + vec3(0.531) * (1.0 - alpha)).g - src.g) / 0.75, 0.0, 1.0);
      gl_FragColor = vec4(src, 1.0 - keep);
    }
  `;

  /* opts.unit: geometry units per planet radius. opts.fromModel: centre / normal / radius from the mesh matrix. */
  function material(THREE, opts) {
    const o = opts || {};
    return new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null }, uHasMap: { value: 0 },
        uFull: { value: 0 }, uFullLight: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0, 0, 0) },   // zero: the Sun is at uSunPos (the world origin in the orrery)
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
        uCenter: { value: new THREE.Vector3(0, 0, 0) }, uRingN: { value: new THREE.Vector3(0, 1, 0) },
        uRadius: { value: o.fromModel ? 0 : 1 }, uUnit: { value: o.unit || 1 },
        uExposure: { value: 1 }, uSunI: { value: 1 },
      },
      vertexShader: VERT, fragmentShader: FRAG,
      side: THREE.DoubleSide, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
  }

  /* clamped (the generic loader repeats), mipmapped and anisotropic: that is what stops moire at a distance */
  function configureTexture(THREE, tex, renderer) {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    const max = renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 1;
    tex.anisotropy = Math.min(8, max);
    tex.needsUpdate = true;
    return tex;
  }

  /* lo/hi: limits in km (PDS Ring-Moon Systems / NASA). tau: from our profile over `sample` (mean; F: brightest sample) */
  const ZONES = [
    { id: "C", lo: 74658, hi: 92000, sample: [74700, 92000], tau: 0.106,
      vi: { name: "Vành C", text: "Mỏng và tối: phần lớn ánh sáng sao lọt qua. Gồm băng nước lẫn nhiều tạp chất hơn vành B." },
      en: { name: "C ring", text: "Thin and dim: most starlight passes through. Water ice with more impurities than the B ring." } },
    { id: "B", lo: 92000, hi: 117580, sample: [92100, 117500], tau: 3.21,
      vi: { name: "Vành B", text: "Vành sáng và đặc nhất. Ở chỗ dày nhất gần như không tia nào lọt qua, nên mặt khuất Mặt Trời trông tối." },
      en: { name: "B ring", text: "The brightest and densest ring. Hardly any light gets through its thickest parts, so its unlit side looks dark." } },
    { id: "cassini", lo: 117580, hi: 122170, sample: [117700, 122000], tau: 0.117,
      vi: { name: "Khe Cassini", text: "Không trống hẳn: vẫn có hạt băng thưa. Cộng hưởng quỹ đạo với vệ tinh Mimas dọn mép trong của khe." },
      en: { name: "Cassini Division", text: "Not empty: it still holds sparse ice. An orbital resonance with the moon Mimas clears its inner edge." } },
    { id: "A", lo: 122170, hi: 136775, sample: [122200, 133400], tau: 0.752,
      vi: { name: "Vành A", text: "Vành ngoài cùng trong các vành chính, thưa hơn vành B. Hạt băng tụ thành các dải nghiêng rất nhỏ." },
      en: { name: "A ring", text: "The outermost of the main rings, thinner than the B ring. Its ice gathers into tiny slanted wakes." } },
    { id: "encke", lo: 133427, hi: 133752, sample: [133440, 133740], tau: 0.002,
      vi: { name: "Khe Encke", text: "Rộng khoảng 325 km, được vệ tinh nhỏ Pan quét sạch khi bay bên trong." },
      en: { name: "Encke Gap", text: "About 325 km wide, swept clean by the small moon Pan orbiting inside it." } },
    { id: "keeler", lo: 136487, hi: 136522, sample: [136497, 136505], tau: 0.003,
      vi: { name: "Khe Keeler", text: "Khe hẹp chỉ vài chục km, do vệ tinh tí hon Daphnis giữ mở và tạo gợn sóng ở hai mép." },
      en: { name: "Keeler Gap", text: "Only a few tens of km wide, held open by the tiny moon Daphnis, which raises waves on its edges." } },
    { id: "F", lo: 139800, hi: 140424, sample: [140000, 140420], tau: 0.107, peak: true,
      vi: { name: "Vành F", text: "Sợi hẹp, lệch tâm, giàu hạt băng li ti, bị các vệ tinh như Prometheus khuấy động. Vị trí lõi thay đổi theo kinh độ." },
      en: { name: "F ring", text: "A narrow, eccentric strand rich in tiny ice grains, stirred by moons such as Prometheus. Its core sits at a different radius around the planet." } },
  ];
  /* narrow gaps first: they lie inside the A ring */
  function zoneAt(km) {
    const hit = (z) => km >= z.lo && km < z.hi;
    return ZONES.find((z) => (z.id === "encke" || z.id === "keeler") && hit(z)) || ZONES.find(hit) || null;
  }

  const CARD = {
    sourceUrl: "https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/",
    vi: {
      title: "Băng hay bụi?",
      intro: "Các vành chính của Sao Thổ gần như toàn băng nước, không phải bụi. Hạt to từ cỡ vài cm đến khoảng 10 m, còn lớp vành thường chỉ dày cỡ 10 m. Vành bụi thật sự là các vành mờ D, E, G, Phoebe và vành của Sao Mộc.",
      distance: "Cách tâm Sao Thổ",
      tau: "Độ sâu quang học đo được (τ, giá trị tiêu biểu của vùng)",
      note: "τ và cấu trúc vành là số đo của tàu Cassini. Màu sắc và độ sáng được chỉnh theo ảnh, không phải số đo.",
      source: "Nguồn: Cassini UVIS, NASA PDS (Colwell và cộng sự, 2010)",
    },
    en: {
      title: "Ice or dust?",
      intro: "Saturn's main rings are almost entirely water ice, not dust. The pieces range from a few cm to about 10 m, and the sheet is typically only about 10 m thick. The truly dusty rings are the faint D, E, G and Phoebe rings, and Jupiter's ring.",
      distance: "Distance from Saturn's centre",
      tau: "Measured optical depth (τ, typical for this zone)",
      note: "τ and the ring structure are Cassini measurements. Colour and brightness are tuned to pictures, not measured.",
      source: "Source: Cassini UVIS, NASA PDS (Colwell et al., 2010)",
    },
  };

  const api = {
    R_SATURN_KM, INNER, OUTER, INNER_KM, OUTER_KM, FLATTENING, SAMPLES, MAP_URL,
    decodeTau, radiusOfSample, coverage, radiance, GLSL, VERT, FRAG, material, configureTexture, ZONES, zoneAt, CARD,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyRings = api;
})(typeof window !== "undefined" ? window : globalThis);
