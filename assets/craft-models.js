/* SKY-160: NASA's own 3D models of the spacecraft (assets/craft/*.skm = gzipped GLB, see assets/craft/CREDITS.md), and
   the light they share with the procedural craft: an ACES-like ending of their own (the renderer stays linear, the app's
   shaders encode by themselves) and one small drawn environment so foil, mirrors and metal have something to reflect.
   A small GLB reader, only what those files use: a flat list of nodes, one mesh each, quantised attributes, embedded webp.
   No wasm and no blob: URL (the CSP allows neither). Loaded before sky-webgl.js; window.SkyCraftFiles.
   parse() is pure and runs under node (tests/craft-files.test.mjs). */
(function (global) {
  "use strict";

  const DIR = "./assets/craft/";
  const FILES = { ISS: "iss", HST: "hst", JWST: "jwst", Voyager1: "voyager", Voyager2: "voyager", Fermi: "fermi", Chandra: "chandra", Parker: "parker", TESS: "tess" };
  const fileFor = (id) => (Object.prototype.hasOwnProperty.call(FILES, id) ? FILES[id] : null);
  const NEAR_EARTH = { ISS: 1, CSS: 1, HST: 1, Fermi: 1, Chandra: 1, XMM: 1 };

  /* Each file has its own axes. base = turn (Euler XYZ, rad) that stands the model up; tilt / yaw = the three-quarter
     view at arrival; r = its bounding radius in hero units (a planet is 1; never above 3, so nothing leaves the screen) */
  const VIEW = {
    iss: { base: [0, 0, 0], tilt: 0.5, yaw: -0.8, r: 2.6 },
    hst: { base: [0, 0, 0], tilt: 0.72, yaw: -0.75, r: 2.5 },
    jwst: { base: [0, 0, 0], tilt: 0.4, yaw: -0.9, r: 2.45 },
    voyager: { base: [0, 0, 0], tilt: 0.95, yaw: -0.3, r: 2.9 },
    fermi: { base: [0, 0, 0], tilt: 0.38, yaw: -0.6, r: 2.9 },
    chandra: { base: [0, 0, 0], tilt: 0.3, yaw: -0.8, r: 2.8 },
    parker: { base: [0, 0, 0], tilt: 0.3, yaw: -2.3, r: 2.8 },
    tess: { base: [0, 0, 0], tilt: 0.36, yaw: -0.6, r: 2.4 },
  };

  /* ---------------- reading ---------------- */
  const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const TYPES = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 0], 5126: [Float32Array, 0] };

  /* accessor i as a tightly packed array; Float32 (normalised integers decoded) unless `asIndex` */
  function read(json, bin, i, asIndex) {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView];
    const T = TYPES[a.componentType][0], max = TYPES[a.componentType][1], n = COMPONENTS[a.type];
    const size = T.BYTES_PER_ELEMENT, stride = v.byteStride || n * size;
    let off = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), buf = bin.buffer;
    if (a.count && off + stride * (a.count - 1) + n * size > bin.byteOffset + bin.byteLength) throw new Error("glb: accessor out of range");
    if (off % size) { buf = buf.slice(off, off + stride * (a.count - 1) + n * size); off = 0; }
    const src = new T(buf, off, a.count ? (stride / size) * (a.count - 1) + n : 0), step = stride / size;
    const out = asIndex ? new (a.componentType === 5125 ? Uint32Array : Uint16Array)(a.count) : new Float32Array(a.count * n);
    for (let e = 0; e < a.count; e++) for (let c = 0; c < n; c++) {
      const x = src[e * step + c];
      out[e * n + c] = !asIndex && a.normalized && max ? Math.max(x / max, -1) : x;
    }
    return out;
  }

  /* node transform as a 4x4 column-major array */
  function matrixOf(node) {
    if (node.matrix) return node.matrix;
    const t = node.translation || [0, 0, 0], q = node.rotation || [0, 0, 0, 1], s = node.scale || [1, 1, 1];
    const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z;
    const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
    return [(1 - yy - zz) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0,
      (xy - wz) * s[1], (1 - xx - zz) * s[1], (yz + wx) * s[1], 0,
      (xz + wy) * s[2], (yz - wx) * s[2], (1 - xx - yy) * s[2], 0,
      t[0], t[1], t[2], 1];
  }

  /* GLB (ArrayBuffer) -> {materials, textures, images, prims, triangles, min, max}; node transforms are applied */
  function parse(buffer, { vertexColors = false } = {}) {
    const dv = new DataView(buffer);
    if (buffer.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2) throw new Error("glb: not a glTF 2.0 binary");
    const jsonLen = dv.getUint32(12, true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
    const binAt = 20 + jsonLen;
    const bin = new Uint8Array(buffer, binAt + 8, dv.getUint32(binAt, true));

    const images = (json.images || []).map((im) => {
      const v = json.bufferViews[im.bufferView];
      return { mime: im.mimeType, bytes: bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength) };
    });
    const textures = (json.textures || []).map((t) => {
      const s = (json.samplers || [])[t.sampler] || {}, webp = t.extensions && t.extensions.EXT_texture_webp;
      return { image: webp ? webp.source : t.source, wrapS: s.wrapS || 10497, wrapT: s.wrapT || 10497 };
    });
    const materials = (json.materials || []).map((m) => {
      const p = m.pbrMetallicRoughness || {};
      return {
        name: m.name || "", color: (p.baseColorFactor || [1, 1, 1, 1]).slice(0, 3),
        metalness: p.metallicFactor == null ? 1 : p.metallicFactor, roughness: p.roughnessFactor == null ? 1 : p.roughnessFactor,
        texture: p.baseColorTexture ? p.baseColorTexture.index : -1,
        alphaTest: m.alphaMode === "MASK" ? (m.alphaCutoff == null ? 0.5 : m.alphaCutoff) : 0,
        doubleSided: !!m.doubleSided,
      };
    });

    const plain = materials.length;   // a primitive without a material gets glTF's default
    materials.push({ name: "", color: [1, 1, 1], metalness: 0.2, roughness: 0.6, texture: -1, alphaTest: 0, doubleSided: true });
    const prims = [], min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    let triangles = 0;
    (json.nodes || []).forEach((node) => {
      if (node.mesh == null) return;
      if (node.children && node.children.length) throw new Error("glb: node hierarchy is not supported");
      const M = matrixOf(node);
      // cofactors of the upper 3x3: the normal matrix up to a positive or negative scale
      const a = M[0], b = M[1], c = M[2], d = M[4], e = M[5], f = M[6], g = M[8], h = M[9], i = M[10];
      const C = [e * i - f * h, f * g - d * i, d * h - e * g, c * h - b * i, a * i - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d];
      const flip = a * C[0] + b * C[1] + c * C[2] < 0;
      json.meshes[node.mesh].primitives.forEach((pr) => {
        if (pr.mode != null && pr.mode !== 4) return;
        const P = read(json, bin, pr.attributes.POSITION), N = read(json, bin, pr.attributes.NORMAL);
        const uv = pr.attributes.TEXCOORD_0 != null ? read(json, bin, pr.attributes.TEXCOORD_0) : null;
        const index = read(json, bin, pr.indices, true), count = P.length / 3;
        for (let k = 0; k < index.length; k++) if (index[k] >= count) throw new Error("glb: index out of range");
        for (let k = 0; k < P.length; k += 3) {
          const x = P[k], y = P[k + 1], z = P[k + 2];
          P[k] = M[0] * x + M[4] * y + M[8] * z + M[12];
          P[k + 1] = M[1] * x + M[5] * y + M[9] * z + M[13];
          P[k + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
          for (let j = 0; j < 3; j++) { if (P[k + j] < min[j]) min[j] = P[k + j]; if (P[k + j] > max[j]) max[j] = P[k + j]; }
          const nx = N[k], ny = N[k + 1], nz = N[k + 2];
          let u = C[0] * nx + C[1] * ny + C[2] * nz, v = C[3] * nx + C[4] * ny + C[5] * nz, w = C[6] * nx + C[7] * ny + C[8] * nz;
          const l = (Math.hypot(u, v, w) || 1) * (flip ? -1 : 1);
          N[k] = u / l; N[k + 1] = v / l; N[k + 2] = w / l;
        }
        if (flip) for (let k = 0; k < index.length; k += 3) { const t = index[k + 1]; index[k + 1] = index[k + 2]; index[k + 2] = t; }
        triangles += index.length / 3;
        const primitive = { material: pr.material == null ? plain : pr.material, position: P, normal: N, uv, index };
        if (vertexColors && pr.attributes.COLOR_0 != null) {
          primitive.color = read(json, bin, pr.attributes.COLOR_0);
        }
        prims.push(primitive);
      });
    });
    return { materials, textures, images, prims, triangles, min, max };
  }

  /* the file as served: still gzipped, or already unpacked on the way (a proxy may do that) */
  async function unpack(buffer) {
    const b = new Uint8Array(buffer);
    if (b[0] === 0x1f && b[1] === 0x8b) {
      const s = new Response(buffer).body.pipeThrough(new global.DecompressionStream("gzip"));
      return new Response(s).arrayBuffer();
    }
    if (b[0] === 0x67 && b[1] === 0x6c && b[2] === 0x54 && b[3] === 0x46) return buffer;
    throw new Error("craft file: neither gzip nor glTF");
  }

  /* ---------------- materials ---------------- */
  /* Surface relief, as a small tilt of the normal in model space (all smooth: hard-edged cells read as camouflage).
     foil: the fine soft wrinkles of MLI. film: a stretched sunshield, nearly smooth with faint long creases.
     mirror: a slightly dished reflector, so its surroundings run across it. */
  const RELIEF = {
    foil: `vec3 q = vCraftP * uFreq; q += 0.9 * sin(q.yzx * 0.53);
      vec3 r = (sin(q.yzx + 1.7 * sin(q.zxy * 0.61)) + 0.5 * sin(q.zxy * 2.3 + q.xyz)) * 0.055;`,
    film: `float a = dot(vCraftP, vec3(0.89, 0.0, 0.45)) * uFreq, b = dot(vCraftP, vec3(-0.45, 0.0, 0.89)) * uFreq;
      vec3 r = vec3(0.89, 0.0, 0.45) * sin(a + 1.6 * sin(b * 0.11) + 0.8 * sin(a * 0.37)) * 0.03;`,
    mirror: `vec3 r = -(vCraftP - uCentre) * uFreq;`,
  };

  /* its own ending (ACES fit, then sRGB) and, where asked, one of the reliefs above */
  function dress(THREE, mat, o) {
    const relief = (o && o.relief) || "";
    const freq = { value: (o && o.freq) || 1 }, centre = { value: new THREE.Vector3().fromArray((o && o.centre) || [0, 0, 0]) };
    mat.toneMapped = false;
    mat.userData.craftFreq = freq;
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <encodings_fragment>", `
        { vec3 x = max(gl_FragColor.rgb, 0.0);
          x = clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
          gl_FragColor.rgb = pow(x, vec3(1.0 / 2.2)); }`);
      if (!relief) return;
      sh.uniforms.uFreq = freq;
      sh.uniforms.uCentre = centre;
      sh.vertexShader = "varying vec3 vCraftP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vCraftP = position;");
      sh.fragmentShader = "uniform mat3 normalMatrix;\nuniform float uFreq;\nuniform vec3 uCentre;\nvarying vec3 vCraftP;\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { ${RELIEF[relief]}
          normal = normalize(normal + normalMatrix * r); }`);
    };
    mat.customProgramCacheKey = () => "craft-" + relief;
    return mat;
  }

  /* One drawn surrounding, prefiltered once per renderer: black space, a soft glow and a tiny very bright Sun where the
     key light stands, and near the Earth its blue-white shine from below. */
  const SUN_DIR = [-3, 2.6, 4];
  function environment(THREE, renderer, nearEarth) {
    if (!renderer || !THREE.PMREMGenerator) return null;
    const cache = renderer.userData_craftEnv || (renderer.userData_craftEnv = {});
    const key = nearEarth ? "earth" : "deep";
    if (cache[key]) return cache[key].texture;
    const scene = new THREE.Scene();
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 32), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uSun: { value: new THREE.Vector3(SUN_DIR[0], SUN_DIR[1], SUN_DIR[2]).normalize() }, uEarth: { value: nearEarth ? 1 : 0 } },
      vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 uSun; uniform float uEarth; varying vec3 vD;
        void main(){
          vec3 d = normalize(vD); float s = max(dot(d, uSun), 0.0);
          vec3 c = vec3(0.042, 0.043, 0.047) + vec3(0.16, 0.15, 0.13) * pow(max(d.y, 0.0), 2.0);
          c += vec3(30.0, 28.0, 24.0) * pow(s, 600.0) + vec3(1.3, 1.18, 1.0) * pow(s, 5.0);
          c += vec3(0.3, 0.31, 0.33) * pow(max(dot(d, normalize(vec3(0.85, 0.15, 0.5))), 0.0), 4.0);
          // a broad warm glow on the viewer's side, so a mirror or a foil face turned to the camera is not black
          c += vec3(0.75, 0.66, 0.5) * pow(max(dot(d, normalize(vec3(-0.25, 0.3, 0.92))), 0.0), 3.0);
          float e = smoothstep(0.05, -0.75, d.y);
          c += uEarth * e * mix(vec3(0.3, 0.38, 0.52), vec3(0.72, 0.75, 0.8), 0.5 + 0.5 * sin(d.x * 7.0 + 2.0 * sin(d.z * 5.0))) * 0.42;
          // two soft bright bars: something for polished faces to show
          c += vec3(1.1, 1.0, 0.85) * exp(-pow((d.y - 0.45 - 0.2 * d.x) * 9.0, 2.0)) * max(d.z, 0.0);
          c += vec3(0.5, 0.5, 0.52) * exp(-pow((d.x + 0.55) * 8.0, 2.0)) * max(d.z, 0.0);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    scene.add(sky);
    const clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), target = renderer.getRenderTarget(), auto = renderer.autoClear;
    const gen = new THREE.PMREMGenerator(renderer);
    try {
      cache[key] = gen.fromScene(scene, 0, 0.1, 40);
    } finally {
      gen.dispose(); sky.geometry.dispose(); sky.material.dispose();
      renderer.setRenderTarget(target); renderer.setClearColor(clear, alpha); renderer.autoClear = auto;
    }
    return cache[key].texture;
  }

  /* ---------------- building ---------------- */
  /* The ISS file leaves metalness at glTF's default of 1; its painted modules and blankets are not mirrors */
  const ISS_PBR = [[/IROSA/, 0.45, 0.38], [/Truss/, 0.3, 0.48], [/./, 0.12, 0.55]];
  const CRINKLED = /foil|MLI/i, FILM = /FoilLayer/i, MIRROR = /JWST-(mirror|TopReflector)/;

  /* parsed file + decoded pictures (one per image, may be null) -> {group, view, fit, triangles, materials, dispose()} */
  function build(THREE, file, data, pictures, o) {
    const view = VIEW[file];
    const centre = [0, 1, 2].map((j) => (data.min[j] + data.max[j]) / 2);
    let r2 = 0;
    data.prims.forEach((p) => {
      const P = p.position;
      for (let k = 0; k < P.length; k += 3) {
        const x = (P[k] -= centre[0]), y = (P[k + 1] -= centre[1]), z = (P[k + 2] -= centre[2]);
        const d = x * x + y * y + z * z;
        if (d > r2) r2 = d;
      }
    });
    const radius = Math.sqrt(r2) || 1;
    const textures = data.textures.map((t) => {
      const img = pictures[t.image];
      if (!img) return null;
      const tex = new THREE.Texture(img);
      const wrap = (w) => (w === 33071 ? THREE.ClampToEdgeWrapping : w === 33648 ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping);
      tex.wrapS = wrap(t.wrapS); tex.wrapT = wrap(t.wrapT);
      tex.flipY = false; tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = (o && o.anisotropy) || 1;
      tex.needsUpdate = true;
      return tex;
    });
    const middleOf = (i) => {   // centre of the box around one material's vertices (already re-centred above)
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      data.prims.forEach((p) => {
        if (p.material === i) for (let k = 0; k < p.position.length; k++) { const j = k % 3, v = p.position[k]; if (v < lo[j]) lo[j] = v; if (v > hi[j]) hi[j] = v; }
      });
      return lo.map((v, j) => (Number.isFinite(v) ? (v + hi[j]) / 2 : 0));
    };
    const materials = data.materials.map((m, i) => {
      const fix = file === "iss" ? ISS_PBR.find((q) => q[0].test(m.name)) : null;
      const mat = new THREE.MeshStandardMaterial({
        metalness: fix ? fix[1] : m.metalness, roughness: fix ? fix[2] : m.roughness,
        map: textures[m.texture] || null, alphaTest: m.alphaTest, side: m.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      });
      mat.color.setRGB(m.color[0], m.color[1], m.color[2]);   // glTF factors are linear
      mat.name = m.name;
      if (o && o.env) mat.envMap = o.env;
      if (file === "hst" && m.texture >= 0) { mat.metalness = 0.75; mat.roughness = 0.34; }   // bright silver blankets
      if (FILM.test(m.name)) { mat.roughness = 0.36; return dress(THREE, mat, { relief: "film", freq: 120 / radius }); }
      if (MIRROR.test(m.name)) {
        mat.roughness = 0.07; mat.envMapIntensity = 2.2; mat.emissive.setRGB(0.05, 0.028, 0.004);
        return dress(THREE, mat, { relief: "mirror", centre: middleOf(i), freq: 1.6 / radius });
      }
      return dress(THREE, mat, CRINKLED.test(m.name) ? { relief: "foil", freq: 170 / radius } : null);
    });
    const group = new THREE.Group();
    group.name = "craft-file:" + file;
    const inner = new THREE.Group();
    inner.rotation.set(view.base[0], view.base[1], view.base[2]);
    group.add(inner);
    const geometries = data.prims.map((p) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(p.position, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(p.normal, 3));
      if (p.uv) g.setAttribute("uv", new THREE.BufferAttribute(p.uv, 2));
      g.setIndex(new THREE.BufferAttribute(p.index, 1));
      g.computeBoundingSphere();
      inner.add(new THREE.Mesh(g, materials[p.material]));
      return g;
    });
    let alive = true;
    return {
      file, group, view, radius, fit: view.r / radius, triangles: data.triangles, materials,
      dispose() {
        if (!alive) return;
        alive = false;
        if (group.parent) group.parent.remove(group);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        textures.forEach((t) => { if (t) t.dispose(); });
        pictures.forEach((p) => { if (p && p.close) p.close(); });
      },
    };
  }

  /* fetch, unpack, read and build one craft file; rejects when it cannot be had (the procedural model stays) */
  async function load(THREE, file, o) {
    if (global.location && global.location.protocol === "file:") throw new Error("craft files need http");
    const res = await global.fetch(DIR + file + ".skm");
    if (!res.ok) throw new Error("craft file " + res.status);
    const data = parse(await unpack(await res.arrayBuffer()));
    const pictures = await Promise.all(data.images.map((im) =>
      global.createImageBitmap(new Blob([im.bytes], { type: im.mime }), { premultiplyAlpha: "none", colorSpaceConversion: "none" }).catch(() => null)));
    return build(THREE, file, data, pictures, o);
  }

  const api = { DIR, FILES, VIEW, NEAR_EARTH, SUN_DIR, fileFor, parse, unpack, build, load, dress, environment };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyCraftFiles = api;
})(typeof window !== "undefined" ? window : globalThis);
