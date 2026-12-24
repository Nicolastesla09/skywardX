/* SKY-108: the major moons as lit globes, and the faint rings of Jupiter, Uranus and Neptune.
   The surfaces are drawn in the shader after each moon's known appearance (colour, craters, Europa's cracks, Iapetus'
   dark leading face, Titan's haze) and the info card says they are illustrative. Charon (SKY-159) alone wears a real
   map (New Horizons), fetched the first time it is drawn; it looks procedural until the picture is in.
   Loaded after sky-bodies.js and before sky-webgl.js; exposes window.SkyMoonLooks. */
(function (global) {
  "use strict";

  /* kind: 0 cratered, 1 Io, 2 Europa, 3 Ganymede, 4 Callisto, 5 haze (Titan), 6 two-faced (Iapetus), 7 bright ice (Enceladus) */
  const LOOK = {
    Phobos: { kind: 0, a: 0x8a7d72, b: 0x655a52 }, Deimos: { kind: 0, a: 0x9b8d7e, b: 0x7b6e63 },
    Io: { kind: 1, a: 0xd9c25a, b: 0xb0652a }, Europa: { kind: 2, a: 0xd8d2c4, b: 0x8f6a4c },
    Ganymede: { kind: 3, a: 0xb3ab9e, b: 0x6f675d }, Callisto: { kind: 4, a: 0x6e6458, b: 0xc9c3b6 },
    Mimas: { kind: 0, a: 0xbfbfbc, b: 0x989896 }, Enceladus: { kind: 7, a: 0xf2f4f5, b: 0xaac4d4 },
    Tethys: { kind: 0, a: 0xd6d4cf, b: 0xaeaca6 }, Dione: { kind: 0, a: 0xc6c4bf, b: 0x8f8d88 },
    Rhea: { kind: 0, a: 0xbcb9b2, b: 0x8d8981 }, Titan: { kind: 5, a: 0xd59a45, b: 0xb87a2c },
    Iapetus: { kind: 6, a: 0xcfcbc0, b: 0x3f3226 }, Miranda: { kind: 0, a: 0xb4b6b8, b: 0x808386 },
    Ariel: { kind: 0, a: 0xbdb8b2, b: 0x8c8780 }, Umbriel: { kind: 0, a: 0x716e6b, b: 0x56534f },
    Titania: { kind: 0, a: 0xa89f97, b: 0x7c746d }, Oberon: { kind: 0, a: 0x96877c, b: 0x6b5e55 },
    Triton: { kind: 7, a: 0xd9c3bc, b: 0x9fa9a6 }, Charon: { kind: 0, a: 0xa6a19c, b: 0x74665f, map: "./assets/planets/charon_1k.webp" },
  };

  const VERT = `
    varying vec3 vN, vP, vO;
    void main() {
      vO = normalize(position);
      vN = normalize((vec4(normalMatrix * normal, 0.0) * viewMatrix).xyz);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const NOISE = `
    float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vnoise(vec3 x){
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
    // one layer of craters: x = floor (dark), y = rim (bright)
    vec2 craters(vec3 p){
      vec3 i = floor(p), f = fract(p); vec2 c = vec2(0.0);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
        vec3 g = vec3(float(x), float(y), float(z)), q = i + g;
        float rnd = h31(q * 1.7 + 3.1);
        if (rnd > 0.55) continue;
        float r = 0.18 + 0.55 * rnd;
        float d = length(g + vec3(h31(q), h31(q + 11.0), h31(q + 23.0)) - f) / r;
        c.x = max(c.x, 1.0 - smoothstep(0.55, 0.95, d));
        c.y = max(c.y, smoothstep(0.75, 0.95, d) * (1.0 - smoothstep(1.0, 1.25, d)));
      }
      return c;
    }
  `;
  const FRAG = NOISE + `
    uniform vec3 uA, uB, uSunPos;
    uniform float uKind, uDetail, uHasMap;
    uniform sampler2D uMap;
    varying vec3 vN, vP, vO;
    vec3 toLin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
    void main() {
      vec3 N = normalize(vN), L = normalize(uSunPos - vP), V = normalize(cameraPosition - vP), p = vO;
      float n = fbm(p * 3.0 + uKind * 7.0), fine = uDetail > 0.0 ? fbm(p * 24.0) : 0.5;
      vec3 alb = mix(uB, uA, smoothstep(0.32, 0.68, n));
      if (uKind < 0.5 || (uKind > 2.5 && uKind < 4.5) || uKind > 5.5 && uKind < 6.5) {
        vec2 c = craters(p * 5.0);
        if (uDetail > 0.0) c += 0.6 * craters(p * 16.0) * uDetail;
        alb *= 1.0 - 0.22 * c.x;
        alb += (uKind > 3.5 && uKind < 4.5 ? uB * 0.55 : uA * 0.18) * c.y;
      }
      if (uKind > 0.5 && uKind < 1.5) {          // Io: sulphur plains, red-orange rings and dark vents
        alb = mix(uA, uB, smoothstep(0.52, 0.66, fbm(p * 5.0 + 2.0)));
        alb = mix(alb, vec3(0.93, 0.9, 0.7), smoothstep(0.6, 0.72, fbm(p * 2.2 + 9.0)));
        alb = mix(alb, vec3(0.16, 0.11, 0.07), smoothstep(0.73, 0.8, fbm(p * 9.0 + 4.0)));
      }
      if (uKind > 1.5 && uKind < 2.5) {          // Europa: long reddish cracks in young ice
        float l1 = 1.0 - smoothstep(0.0, 0.025, abs(fbm(p * 4.0 + 1.0) - 0.5));
        float l2 = 1.0 - smoothstep(0.0, 0.018, abs(fbm(p * 7.0 + 5.0) - 0.47));
        alb = mix(uA * (0.92 + 0.16 * n), uB, max(l1 * 0.75, l2 * 0.5));
      }
      if (uKind > 4.5 && uKind < 5.5) alb = mix(uB, uA, 0.5 + 0.5 * sin(p.y * 3.0 + n));   // Titan: smooth orange haze
      if (uKind > 5.5 && uKind < 6.5) alb = mix(alb, uB, smoothstep(-0.15, 0.35, p.z + 0.4 * (n - 0.5)));   // leading face dark
      if (uKind > 6.5) {                          // bright ice with a few young fractures in the south
        alb = mix(uA, uB, smoothstep(0.55, 0.75, fbm(p * 6.0)) * 0.6);
        alb = mix(alb, uB, (1.0 - smoothstep(0.0, 0.03, abs(sin(p.x * 14.0 + 2.0 * n)))) * smoothstep(-0.55, -0.8, p.y));
      }
      alb = toLin(alb) * (uKind > 4.5 && uKind < 5.5 ? 1.0 : 0.82 + 0.36 * fine);
      if (uHasMap > 0.5) {
        // equirect lookup as latLonToObj (longitude 0 on +X, in the middle of the map). u has a jump on one meridian:
        // take whichever of two wrappings is continuous here, so no mip level leaps and no seam shows
        vec3 q = normalize(p);
        float u0 = atan(-q.z, q.x) * 0.15915494 + 0.5, u1 = fract(u0), u2 = fract(u0 + 0.5) - 0.5;
        float u = fwidth(u1) <= fwidth(u2) + 1e-5 ? u1 : u2;
        alb = toLin(texture2D(uMap, vec2(u, asin(clamp(q.y, -1.0, 1.0)) * 0.31830989 + 0.5)).rgb);
      }
      float mu0 = dot(N, L), mu = max(dot(N, V), 0.0);
      float lit = uKind > 4.5 && uKind < 5.5 ? pow(max(mu0, 0.0), 0.9) : 1.2 * max(mu0, 0.0) / (max(mu0, 0.0) + mu + 1e-3) + 0.4 * max(mu0, 0.0);
      vec3 col = alb * lit * 1.35 + alb * 0.015;
      if (uKind > 4.5 && uKind < 5.5) col += toLin(uA) * pow(1.0 - mu, 3.0) * smoothstep(-0.2, 0.5, mu0) * 0.6;
      col = mix(col, 0.55 + 0.45 * (1.0 - exp(-(col - 0.55) / 0.45)), step(0.55, col));
      gl_FragColor = vec4(pow(max(col, 0.0), vec3(1.0 / 2.2)), 1.0);
    }
  `;

  const maps = {};   // url -> {tex, waiting: [material]}: one download, shared by every scene that draws the moon
  function wearMap(THREE, mat, url) {
    if (!global.document || !THREE.TextureLoader) return;
    const wear = (m, tex) => { m.uniforms.uMap.value = tex; m.uniforms.uHasMap.value = 1; };
    let e = maps[url];
    if (e && e.tex) { wear(mat, e.tex); return; }
    if (e) { e.waiting.push(mat); return; }
    e = maps[url] = { tex: null, waiting: [mat] };
    new THREE.TextureLoader().load(url, (tex) => {
      tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
      e.tex = tex;
      e.waiting.splice(0).forEach((m) => wear(m, tex));
    }, undefined, () => { delete maps[url]; });   // the drawn look stays
  }
  function moonMaterial(THREE, id) {
    const k = LOOK[id] || { kind: 0, a: 0xbbbbbb, b: 0x888888 };
    const v = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: v(k.a) }, uB: { value: v(k.b) }, uKind: { value: k.kind }, uDetail: { value: 0 }, uSunPos: { value: new THREE.Vector3() },
        uMap: { value: null }, uHasMap: { value: 0 } },
      vertexShader: VERT, fragmentShader: FRAG, extensions: { derivatives: true },
    });
    if (k.map) wearMap(THREE, mat, k.map);
    return mat;
  }

  /* faint rings: [radius in planet equatorial radii, width, opacity]. The radii are the measured ones; the narrow rings
     are widened and all are brightened so they can be seen (they are far fainter than Saturn's). */
  const RINGS = {
    Jupiter: { color: 0xb08a6a, bands: [[1.60, 0.24, 0.05], [1.765, 0.09, 0.2]] },
    Uranus: { color: 0x9aa6ad, bands: [[1.637, 0.008, 0.3], [1.750, 0.008, 0.32], [1.786, 0.008, 0.32], [1.846, 0.008, 0.25], [1.863, 0.008, 0.3], [1.890, 0.008, 0.3], [2.001, 0.022, 0.75]] },
    Neptune: { color: 0x8c95a6, bands: [[1.69, 0.08, 0.07], [2.148, 0.018, 0.36], [2.542, 0.02, 0.45]] },
  };
  const RING_FRAG = `
    uniform vec3 uColor, uCenter;
    uniform float uRadius;
    uniform vec3 uBands[7];
    varying vec3 vP;
    varying float vR;
    void main() {
      float px = max(fwidth(vR), 1e-5), a = 0.0;
      for (int i = 0; i < 7; i++) {
        vec3 b = uBands[i];
        if (b.z <= 0.0) continue;
        float half_ = max(b.y * 0.5, px * 0.6);
        a = max(a, b.z * (1.0 - smoothstep(half_ - px * 0.6, half_ + px * 0.6, abs(vR - b.x))) * min(1.0, b.y / (px * 0.7) + 0.35));
      }
      if (a < 0.01) discard;
      vec3 L = normalize(-vP), d = vP - uCenter;
      float proj = dot(d, L), sh = 1.0;
      if (proj < 0.0) sh = mix(0.08, 1.0, smoothstep(0.97, 1.03, length(d - L * proj) / uRadius));   // in the planet's shadow
      gl_FragColor = vec4(uColor * sh, a);
    }
  `;
  const RING_VERT = `
    varying vec3 vP;
    varying float vR;
    void main() {
      vR = length(position.xy);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  function faintRing(THREE, id) {
    const d = RINGS[id];
    if (!d) return null;
    const bands = [];
    for (let i = 0; i < 7; i++) { const b = d.bands[i] || [0, 0, 0]; bands.push(new THREE.Vector3(b[0], b[1], b[2])); }
    const lo = Math.min(...d.bands.map((b) => b[0] - b[1])), hi = Math.max(...d.bands.map((b) => b[0] + b[1]));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(d.color) }, uCenter: { value: new THREE.Vector3() }, uRadius: { value: 1 }, uBands: { value: bands } },
      vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, extensions: { derivatives: true },
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(lo, hi, 128, 1), mat);
    mesh.rotation.x = -Math.PI / 2;   // the equatorial plane
    return mesh;
  }

  const api = { LOOK, RINGS, moonMaterial, faintRing };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMoonLooks = api;
})(typeof window !== "undefined" ? window : globalThis);
