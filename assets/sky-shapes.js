/* SKY-109: real shapes of small bodies, from NASA's 3D models (assets/shapes/<id>.js, built by tools/build_shapes.py,
   each loaded only when it is first needed). Five asteroids can be visited from the universe map; Phobos and Deimos
   use their real shape as moon globes. */
(function (global) {
  "use strict";

  /* osculating heliocentric J2000 ecliptic elements from JPL Horizons at JD 2461396.5 (2026-12-22 TDB); used two-body,
     so away from that date the place is approximate. D = mean diameter (km), P = rotation period (hours), JPL SBDB. */
  const EPOCH = 2461396.5;
  const AST = [
    { id: "Ceres", D: 939.4, P: 9.0742, a: 2.766610035849, e: 0.079891137881, i: 10.586243229186, om: 80.247440231309, w: 73.073064418253, ma: 316.641677726, craft: "Dawn (2015–2018)", tint: 0xd8d4cc },
    { id: "Vesta", D: 522.8, P: 5.3421, a: 2.361045549609, e: 0.090267474931, i: 7.143900033783, om: 103.699071657, w: 151.387575602, ma: 134.515763600, craft: "Dawn (2011–2012)", tint: 0xe6ddd0 },
    { id: "Eros", D: 16.84, P: 5.27, a: 1.458289516740, e: 0.222841897848, i: 10.828589906688, om: 304.267846647, w: 178.929995313, ma: 172.199240905, craft: "NEAR Shoemaker (2000–2001)", tint: 0xd9b98f },
    { id: "Itokawa", D: 0.33, P: 12.132, a: 1.324152441676, e: 0.280093759188, i: 1.620925879569, om: 69.074376609, w: 162.828446569, ma: 297.452733974, craft: "Hayabusa (2005)", tint: 0xd8c4a4 },
    { id: "Bennu", D: 0.4844, P: 4.2961, a: 1.125929952575, e: 0.203657733238, i: 6.032993264789, om: 1.965164223580, w: 66.403057857730, ma: 234.156679953, craft: "OSIRIS-REx (2018–2021)", tint: 0x8d8a86 },
  ];
  const MOONS = { Phobos: 0xd8cfc4, Deimos: 0xd6ccbd };
  const byId = (id) => AST.find((o) => o.id === id) || null;
  const DEG = Math.PI / 180;

  /* heliocentric ecliptic position (au) at a time (ms) */
  function position(id, ms, out) {
    const o = byId(id);
    out = out || [0, 0, 0];
    if (!o) return out;
    const days = ms / 864e5 + 2440587.5 - EPOCH;
    const M = o.ma * DEG + (0.01720209895 / Math.pow(o.a, 1.5)) * days;   // Gaussian mean motion, rad/day
    let E = M + o.e * Math.sin(M);
    for (let k = 0; k < 8; k++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E));
    const xp = o.a * (Math.cos(E) - o.e), yp = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
    const cO = Math.cos(o.om * DEG), sO = Math.sin(o.om * DEG), cw = Math.cos(o.w * DEG), sw = Math.sin(o.w * DEG), ci = Math.cos(o.i * DEG), si = Math.sin(o.i * DEG);
    out[0] = (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp;
    out[1] = (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp;
    out[2] = (sw * si) * xp + (cw * si) * yp;
    return out;
  }

  const bytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  /* typed arrays of a loaded shape: positions (mean radius 1), uv, triangle indices and smooth normals
     (averaged over vertices at the same place, so texture seams do not show as creases) */
  function decode(d) {
    const raw = new Int16Array(bytes(d.pos)), uvi = new Uint16Array(bytes(d.uv)), idx = new Uint16Array(bytes(d.idx));
    const n = raw.length / 3, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = (raw[i] / 32767) * d.ext;
    for (let i = 0; i < n * 2; i++) uv[i] = uvi[i] / 65535;
    const at = new Map(), of = new Int32Array(n);
    for (let i = 0; i < n; i++) { const k = raw[i * 3] + "," + raw[i * 3 + 1] + "," + raw[i * 3 + 2]; if (!at.has(k)) at.set(k, at.size); of[i] = at.get(k); }
    const sum = new Float64Array(at.size * 3);
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (let j = 0; j < 3; j++) { const q = of[idx[t + j]] * 3; sum[q] += x; sum[q + 1] += y; sum[q + 2] += z; }
    }
    for (let i = 0; i < n; i++) { const q = of[i] * 3, l = Math.hypot(sum[q], sum[q + 1], sum[q + 2]) || 1; nor[i * 3] = sum[q] / l; nor[i * 3 + 1] = sum[q + 1] / l; nor[i * 3 + 2] = sum[q + 2] / l; }
    return { n, tris: idx.length / 3, pos, uv, idx, nor };
  }

  const VERT = `
    varying vec3 vN, vP; varying vec2 vUv;
    void main() {
      vUv = uv;
      vN = normalize((vec4(normalMatrix * normal, 0.0) * viewMatrix).xyz);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vP = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;
  const FRAG = `
    uniform sampler2D uMap; uniform vec3 uTint, uSunPos;
    varying vec3 vN, vP; varying vec2 vUv;
    void main() {
      vec3 L = normalize(uSunPos - vP);
      float lit = max(dot(normalize(vN), L), 0.0);
      vec3 c = texture2D(uMap, vUv).rgb * uTint;
      gl_FragColor = vec4(c * (0.06 + 1.25 * lit), 1.0);
    }
  `;

  const _load = {};
  function load(id) {
    if (global.SkyShapeData && global.SkyShapeData[id]) return Promise.resolve(true);
    const SC = global.SkyCatalog;
    if (!SC || !(byId(id) || MOONS[id])) return Promise.resolve(false);
    if (!_load[id]) _load[id] = SC.loadScript("./assets/shapes/" + id + ".js").then(() => !!(global.SkyShapeData && global.SkyShapeData[id])).catch(() => { delete _load[id]; return false; });
    return _load[id];
  }
  /* a lit, textured mesh of the body (mean radius 1) once its file is in, else null */
  function mesh(THREE, id) {
    const d = global.SkyShapeData && global.SkyShapeData[id];
    if (!d) return null;
    const g = decode(d), geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(g.pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(g.nor, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(g.uv, 2));
    geo.setIndex(new THREE.BufferAttribute(g.idx, 1));
    const img = new Image(), tex = new THREE.Texture(img);
    tex.flipY = false;   // glTF texture coordinates start at the top
    img.onload = () => { tex.needsUpdate = true; };
    img.src = d.tex;
    const tint = (byId(id) || {}).tint || MOONS[id] || 0xffffff;
    const v = new THREE.Vector3(((tint >> 16) & 255) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255);
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: tex }, uTint: { value: v }, uSunPos: { value: new THREE.Vector3() }, uDetail: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG });
    const m = new THREE.Mesh(geo, mat);
    m.userData.shape = id;
    return m;
  }

  const api = { AST, MOONS, EPOCH, byId, position, decode, load, mesh };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyShapes = api;
})(typeof window !== "undefined" ? window : globalThis);
