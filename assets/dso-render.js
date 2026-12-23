/* The deep-sky object in Du hành and Soi 3D (SKY-127, SKY-128): the real photograph on a surface with depth, plus
   light particles sampled from the same photograph. Seen from Earth's direction both fall exactly on the picture; the
   depth is illustrative and is built from the object's catalogue shape (see assets/dso/manifest.js "depth").

   const view = SkyDsoRender.create(THREE, group, options);
   const info = view.show(obj);                 // obj = { id, sub, hubble, majAx, minAx, pa }
   const state = view.update(seconds, camDir);  // camDir: from the object to the camera, in the group's own axes
   camDir = view.settle(camDir, dt);            // when no finger is down: springs back inside info.maxAngle
   view.dispose();

   How far an object can be turned depends on its kind (discs 45 degrees, globular clusters freely, the rest 28). Up
   to that angle the whole photograph stays at full strength on its depth surface; particles are a light addition.

   Axes of the group: seen from Earth the camera is on +z, north is +y, east is -x. The longer side of the picture is
   2 * options.radius units. A camDir longer than 1.5 radii is also taken as the camera distance.
   options: creditContainer (an element with position:relative; the credit line is put there once the picture is up),
   radius (1), base ("./assets/dso/"), remoteBase (where -l comes from; default base),
   lowTier, reducedMotion, photos (window.SkyDsoPhotos), morph (window.DsoMorph).

   Pure parts are in api.math. Needs THREE r149 (WebGL2) only in create(). */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const DISTANCE = 4; // camera distance assumed when camDir is a unit vector
  const RELIEF = 0.3; // 15% of the width (the picture is 2 units wide)
  const TAN_MAX = 2; // deeper than this, the correction for the camera's perspective bends the disc out of shape
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function rng(str) {
    let a = 2166136261;
    for (const c of String(str)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = (R) => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(2 * Math.PI * R());

  /* ---------- depth maths ---------- */
  function geometry(item) {
    // A few card-only pictures have no sky scale (fw null): then only the shape of the frame is known.
    const fw = item.fw || item.w, fh = item.fh || item.h, m = item.fw ? item.morph : null;
    const S = Math.max(fw, fh) / 2, hw = fw / 2 / S, hh = fh / 2 / S;
    // Neighbours in the same picture (M32 and M110 with M31) as [x, y, radius] in scene units, x = west.
    const companions = (item.companions || []).map(([ra, dec, arcmin]) =>
      [(-(ra - item.ra) * Math.cos(dec * DEG) * 60) / S, ((dec - item.dec) * 60) / S, arcmin / S]);
    if (m && m.maj) {
      const min = m.min || m.maj;
      return { hw, hh, a: m.maj / 2 / S, b: min / 2 / S, pa: m.pa == null || !m.min ? 0 : m.pa, q: min / m.maj, companions };
    }
    const r = 0.8 * Math.min(hw, hh);
    return { hw, hh, a: r, b: r, pa: 0, q: 1, companions };
  }

  function tanIncl(q) {
    const cos2 = Math.min(1, Math.max(0, (q * q - 0.04) / 0.96));
    return cos2 > 0 ? Math.min(TAN_MAX, Math.sqrt(1 / cos2 - 1)) : TAN_MAX;
  }

  // Position of a point of the picture (x = west, y = north) along the catalogue's axes.
  function axes(g, x, y) {
    const s = Math.sin(g.pa * DEG), c = Math.cos(g.pa * DEG);
    return [-x * s + y * c, x * c + y * s]; // along the major axis, along the minor axis
  }

  // Depth toward the observer of the picture point (x, y). lum (0..1, smoothed) is used by "relief" only.
  // "shell" returns z (near side) and back (far side, null outside the sphere).
  function depth(kind, g, x, y, lum) {
    if (kind === "disc") {
      // Outside the catalogue ellipse the picture holds sky: it stays in the picture plane.
      const plane = (px, py) => {
        const [major, minor] = axes(g, px, py);
        return minor * tanIncl(g.q) * (1 - smooth(0.85, 1.25, Math.hypot(major / g.a, minor / g.b)));
      };
      let z = plane(x, y);
      // A neighbour beside the disc (M110) takes one depth over its whole area, so turning does not smear it.
      // One lying on the disc (M32) stays on it: a depth of its own would cut a ring into the arms.
      for (const [cx, cy, cr] of g.companions || []) {
        const d = Math.hypot(x - cx, y - cy) / cr;
        if (d >= 1.4) continue;
        const [major, minor] = axes(g, cx, cy);
        const k = (1 - smooth(0.8, 1.4, d)) * smooth(0.6, 1, Math.hypot(major / g.a, minor / g.b));
        z = z * (1 - k) + plane(cx, cy) * k;
      }
      return { z };
    }
    if (kind === "shell") {
      const [major, minor] = axes(g, x, y);
      const r = Math.hypot(major / g.a, minor / g.b);
      if (r >= 1) return { z: 0, back: null };
      const z = ((g.a + g.b) / 2) * Math.sqrt(1 - r * r);
      return { z, back: -z };
    }
    if (kind === "relief") return { z: RELIEF * (Math.min(1, Math.max(0, lum)) - 0.4) };
    return { z: 0 };
  }

  // Moving a point along its sight line from the camera at (0,0,D) keeps it on the picture as seen from Earth.
  function onRay(x, y, z, D) {
    const s = (D - z) / D;
    return [x * s, y * s, z];
  }

  // Degrees the view may leave Earth's direction. kind: the manifest's depth, or the morphology kind without a photo.
  const LIMIT = { disc: 45, spiral: 45, lenticular: 45, edge: 45, ball: 180, gc: 180, oc: 180, stars: 180 };
  const limitOf = (kind) => LIMIT[kind] || 28;

  // A disc turned toward its own plane becomes a line. From the camera direction (vx, vy: unit, x = west) a
  // photographed disc may turn 45 degrees, or less: until it is seen 80 degrees from face-on.
  function discLimit(vx, vy, g) {
    const tan = tanIncl(g.q), s = Math.sin(g.pa * DEG), c = Math.cos(g.pa * DEG);
    const norm = Math.hypot(1, tan), cap = Math.max(80, Math.atan(tan) / DEG);
    let best = 0;
    for (let t = 0; t <= 45; t += 0.5) {
      const dot = (Math.cos(t * DEG) - Math.sin(t * DEG) * tan * (vx * c + vy * s)) / norm;
      if (Math.acos(Math.min(1, Math.max(-1, dot))) / DEG > cap) break;
      best = t;
    }
    return best;
  }

  // No hard stop: the turn follows the finger up to 6 degrees short of the limit, then eases toward it.
  function softAngle(deg, limit) {
    const soft = Math.min(6, limit / 2), free = limit - soft;
    return limit >= 180 || deg <= free ? deg : free + soft * Math.tanh((deg - free) / (soft || 1));
  }

  // After the finger lifts, the camera eases back to the limit.
  const spring = (deg, limit, dt) => (deg <= limit ? deg : limit + (deg - limit) * Math.exp(-6 * dt));

  /* ---------- particles ---------- */
  function emptySamples(n) {
    return { n, u: new Float32Array(n), v: new Float32Array(n), rgb: new Uint8Array(n * 3), size: new Uint8Array(n) };
  }

  // assets/dso/<id>.pts.bin: int16 u (right = west), int16 v (up = north), uint8 r, g, b, size.
  function parsePts(buffer) {
    const d = new DataView(buffer), out = emptySamples(Math.floor(buffer.byteLength / 8));
    for (let i = 0; i < out.n; i++) {
      out.u[i] = d.getInt16(i * 8, true) / 32767;
      out.v[i] = d.getInt16(i * 8 + 2, true) / 32767;
      for (let c = 0; c < 3; c++) out.rgb[i * 3 + c] = d.getUint8(i * 8 + 4 + c);
      out.size[i] = d.getUint8(i * 8 + 7);
    }
    return out;
  }

  // The same samples taken from a decoded picture (RGBA, straight alpha): used offline and on weak devices.
  function sampleImage(data, w, h, n, seed) {
    const cum = new Float64Array(w * h), lum = new Float32Array(w * h);
    let total = 0;
    for (let i = 0; i < w * h; i++) {
      lum[i] = ((0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) * data[i * 4 + 3]) / 255;
      total += lum[i];
      cum[i] = total;
    }
    if (!total) return emptySamples(0);
    const R = rng(seed), out = emptySamples(n);
    for (let s = 0; s < n; s++) {
      const t = R() * total;
      let lo = 0, hi = w * h - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] > t) hi = mid; else lo = mid + 1; }
      out.u[s] = (((lo % w) + R()) / w) * 2 - 1;
      out.v[s] = 1 - ((Math.floor(lo / w) + R()) / h) * 2;
      for (let c = 0; c < 3; c++) out.rgb[s * 3 + c] = data[lo * 4 + c];
      out.size[s] = Math.max(1, Math.round(lum[lo]));
    }
    return out;
  }

  // 3D positions for the samples. lumAt(u, v) is the smoothed brightness of the picture.
  function placeSamples(samples, kind, g, seed, lumAt) {
    const R = rng(seed + "z"), pos = new Float32Array(samples.n * 3);
    let core = 0;
    if (kind === "ball") core = Array.from({ length: samples.n }, (_, i) => Math.hypot(samples.u[i] * g.hw, samples.v[i] * g.hh)).sort((p, q) => p - q)[samples.n >> 1] || 0.1;
    for (let i = 0; i < samples.n; i++) {
      const x = samples.u[i] * g.hw, y = samples.v[i] * g.hh;
      const lum = kind === "relief" ? lumAt(samples.u[i], samples.v[i]) : 0;
      const d = depth(kind, g, x, y, lum);
      let z = d.z;
      if (kind === "disc") z += gauss(R) * 0.04 * g.a;
      else if (kind === "relief") z += gauss(R) * 0.07;
      else if (kind === "shell") { const [major, minor] = axes(g, x, y), rim = smooth(0.4, 0.9, Math.hypot(major / g.a, minor / g.b));
        z = (d.back === null ? 0 : (R() < 0.6 ? d.z : d.back) * 0.65 * (1 - rim)) + gauss(R) * 0.1 * g.a; }
      else if (kind === "ellipsoid") {
        const [major, minor] = axes(g, x, y), r2 = (major / g.a) ** 2 + (minor / g.b) ** 2;
        z = gauss(R) * ((g.a + g.b) / 2) * 0.42 * Math.sqrt(Math.max(0.08, 1 - r2));
      } else if (kind === "ball") {
        // A round cluster of Plummer shape: the depth of a star at projected radius rho, for core radius a (the median
        // projected radius of the samples, so the depth comes from the picture).
        const v = Math.cos((Math.acos(1 - 2 * (0.01 + 0.98 * R())) + 4 * Math.PI) / 3) * 2;
        z = Math.max(-1, Math.min(1, (Math.hypot(core, x, y) * v) / Math.sqrt(Math.max(1e-6, 1 - v * v))));
      }
      pos.set([x, y, z], i * 3);
    }
    return pos;
  }

  function credit(item) {
    if (!item) return null;
    const licHref = item.lic === "CC BY 4.0" ? "https://creativecommons.org/licenses/by/4.0/"
      : item.lic === "CC0" ? "https://creativecommons.org/publicdomain/zero/1.0/" : null;
    return { text: item.credit + " · " + item.lic, href: item.page, licHref };
  }

  // One small line in the corner of the picture; it stays when the toolbars are hidden. A tap on the cut line opens
  // it, the next tap on the link opens the source page. Returns the element (remove() it on leaving).
  function mountCredit(container, item) {
    const c = credit(item);
    if (!c) return null;
    const doc = container.ownerDocument, el = doc.createElement("a");
    el.className = "dso-credit";
    el.href = c.href;
    el.target = "_blank";
    el.rel = "noopener";
    el.textContent = c.text;
    el.style.cssText = "position:absolute;right:6px;bottom:4px;max-width:calc(100% - 12px);white-space:nowrap;overflow:hidden;" +
      "text-overflow:ellipsis;font:11px/1.35 system-ui,sans-serif;color:rgba(244,240,232,.78);text-shadow:0 0 3px #000,0 0 3px #000;" +
      "text-decoration:none;pointer-events:auto;z-index:5";
    el.addEventListener("click", (e) => {
      if (el.scrollWidth > el.clientWidth) { e.preventDefault(); el.style.whiteSpace = "normal"; el.style.textAlign = "right"; }
    });
    container.appendChild(el);
    return el;
  }

  const LABEL = {
    real: { vi: "Ảnh thật", en: "Real photo" },
    depth: { vi: "Ảnh thật · chiều sâu minh hoạ", en: "Real photo · depth illustrative" },
    photo: { vi: "Góc nhìn này không ai chụp được: dựng minh hoạ từ ảnh", en: "No one can photograph this angle: illustration built from the photo" },
    morph: { vi: "Dựng theo loại thiên thể, minh hoạ", en: "Built from the object's type, illustration" },
  };

  /* ---------- drawing ---------- */
  const RAY = "uniform float uD; vec3 ray(vec3 p){ float s = (uD - p.z) / uD; return vec3(p.xy * s, p.z); }";
  const SURFACE_VS = RAY + `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(ray(position), 1.0); }`;
  const SURFACE_FS = `
    uniform sampler2D map, mapB; uniform float uMix, uOpacity; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(map, vUv);                             // premultiplied
      if (uMix > 0.0) c = mix(c, texture2D(mapB, vUv), uMix);   // the sharper file fading in
      if (c.a < 0.004) discard;
      gl_FragColor = c * uOpacity;
    }`;
  const POINT_VS = RAY + `
    attribute vec3 aColor; attribute float aSize; uniform float uH, uGrow; varying vec3 vColor;
    void main(){
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(ray(position), 1.0);
      gl_Position = projectionMatrix * mv;
      float px = aSize * uGrow * length(modelMatrix[0].xyz) * projectionMatrix[1][1] * uH * 0.5 / max(0.001, -mv.z);
      gl_PointSize = clamp(px, 1.0, 96.0);
    }`;
  const POINT_FS = `
    uniform float uOpacity, uSoft; varying vec3 vColor;
    void main(){
      vec2 p = gl_PointCoord * 2.0 - 1.0; float r2 = dot(p, p);
      if (r2 > 1.0) discard;
      float a = uSoft > 0.5 ? (exp(-r2 * 3.0) - 0.05) / 0.95 : 1.0 - smoothstep(0.25, 1.0, r2);
      gl_FragColor = vec4(vColor, 1.0) * (a * uOpacity);
    }`;

  function create(THREE, group, options) {
    const opt = options || {};
    const photos = opt.photos || global.SkyDsoPhotos;
    const morph = opt.morph || global.DsoMorph;
    const radius = opt.radius || 1;
    const base = opt.base || "./assets/dso/";
    const remote = opt.remoteBase || base;
    const COUNT = opt.lowTier ? 2000 : 6000;
    const KEEP = opt.lowTier ? 1 : 3;

    const root = new THREE.Group();
    root.scale.setScalar(radius);
    group.add(root);

    const kept = new Map(); // id -> { m, l, pts } most recently used last
    let gen = 0, cur = null;
    const size = new THREE.Vector2();
    const axis = new THREE.Vector3(), swing = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

    function remember(id) {
      let e = kept.get(id);
      if (e) kept.delete(id); else e = {};
      kept.set(id, e);
      for (const [key, old] of kept) {
        if (kept.size <= KEEP) break;
        if (old.m) old.m.dispose();
        if (old.l) old.l.dispose();
        kept.delete(key);
      }
      return e;
    }

    function loadTexture(url, done) {
      const img = new global.Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const t = new THREE.Texture(img);
        t.premultiplyAlpha = true;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.anisotropy = 4;
        t.needsUpdate = true;
        done(t);
      };
      img.onerror = () => done(null);
      img.src = url;
      return img;
    }

    // Smoothed brightness of the picture on a small grid, for the relief.
    function brightness(img) {
      const N = 48, c = global.document.createElement("canvas");
      c.width = c.height = N;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0, N, N);
      const d = x.getImageData(0, 0, N, N).data;
      let lum = new Float32Array(N * N);
      for (let i = 0; i < N * N; i++) lum[i] = ((0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) * d[i * 4 + 3]) / (255 * 255);
      for (let pass = 0; pass < 3; pass++) {
        const out = new Float32Array(N * N);
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          let s = 0, n = 0;
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
            const a = i + dx, b = j + dy;
            if (a >= 0 && b >= 0 && a < N && b < N) { s += lum[b * N + a]; n++; }
          }
          out[j * N + i] = s / n;
        }
        lum = out;
      }
      const top = Math.max(0.05, [...lum].sort((p, q) => p - q)[Math.floor(N * N * 0.97)]);
      return (u, v) => { // u, v in -1..1, v up
        const fx = Math.min(N - 1.001, Math.max(0, ((u + 1) / 2) * N - 0.5)), fy = Math.min(N - 1.001, Math.max(0, ((1 - v) / 2) * N - 0.5));
        const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j, at = (a, b) => lum[b * N + a];
        return Math.min(1, ((at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - ty) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * ty) / top);
      };
    }

    function imagePixels(img) {
      const c = global.document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      return x.getImageData(0, 0, img.width, img.height).data;
    }

    // The whole photograph on one surface, displaced in depth.
    function surface(state, tex, lumAt) {
      const g = state.g, kind = state.kind, N = kind === "shell" || kind === "disc" || kind === "relief" ? 112 : 1;
      const geo = new THREE.PlaneGeometry(2 * g.hw, 2 * g.hh, N, N);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const z = depth(kind, g, x, y, lumAt ? lumAt(x / g.hw, y / g.hh) : 0).z;
        p.setZ(i, kind === "shell" ? (0.45 * z * z) / ((g.a + g.b) / 2) : z); // a shallow bowl, no fold at the rim; the far side is particles
      }
      const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: tex }, mapB: { value: tex }, uMix: { value: 0 }, uOpacity: { value: 0 }, uD: { value: DISTANCE } },
        vertexShader: SURFACE_VS, fragmentShader: SURFACE_FS, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      root.add(mesh);
      state.meshes.push(mesh);
    }

    function points(state, pos, col, sizes, soft, grow, alpha) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
      geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uD: { value: DISTANCE }, uH: { value: 800 }, uGrow: { value: grow }, uOpacity: { value: 0 }, uSoft: { value: soft ? 1 : 0 } },
        vertexShader: POINT_VS, fragmentShader: POINT_FS, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true,
      });
      const p = new THREE.Points(geo, mat);
      p.frustumCulled = false;
      p.renderOrder = soft ? 9 : 10;
      p.userData = { alpha, soft };
      p.onBeforeRender = (renderer) => { renderer.getDrawingBufferSize(size); mat.uniforms.uH.value = size.y; };
      root.add(p);
      return p;
    }

    function drop(list) {
      for (const o of list) { root.remove(o); o.geometry.dispose(); o.material.dispose(); }
      list.length = 0;
    }

    // A light scatter of grains sampled from the photograph: parallax and the far side of shells and clusters.
    function photoParticles(state, samples) {
      drop(state.points);
      if (!samples.n) return;
      const n = Math.min(samples.n, COUNT), s = samples, kind = state.kind;
      const pos = placeSamples({ n, u: s.u, v: s.v }, kind, state.g, state.id, state.lumAt || (() => 0));
      const col = new Float32Array(n * 3), grain = new Float32Array(n);
      const R = rng(state.id + "s"), cluster = kind === "ball";
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) col[i * 3 + c] = s.rgb[i * 3 + c] / 255;
        grain[i] = cluster ? 0.003 + 0.016 * R() ** 5 + 0.002 * (s.size[i] / 255) : 0.005 + 0.006 * R() ** 3;
      }
      state.points.push(points(state, pos, col, grain, false, 1, cluster ? 0.35 : 0.25));
    }

    // No photograph (yet): the illustrative morphology of the object's type.
    function morphParticles(state, obj) {
      if (!morph || !obj) return;
      const cls = morph.classify(obj);
      if (!state.item) state.kind = cls.kind;
      const stars = (obj.id === "M45" || obj.id === "NGC869") && global.SkyHygIndex ? morph.fromStars(obj.id, global.SkyHygIndex.rows) : null;
      const galaxy = !!(cls.arms || cls.kind === "edge" || cls.kind === "irregular"); // arms need more points than a cloud to be read
      const pts = stars ? stars.points : morph.points(cls, galaxy ? COUNT * 3 : COUNT, state.id);
      const n = pts.length / 7;
      const scale = state.item ? state.g.a : 0.88;
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), haze = new Float32Array(n), grain = new Float32Array(n);
      const R = rng(state.id + "m"), few = Math.sqrt(6000 / Math.max(600, n));
      for (let i = 0; i < n; i++) {
        pos.set([pts[i * 7] * scale, pts[i * 7 + 1] * scale, pts[i * 7 + 2] * scale], i * 3);
        col.set([pts[i * 7 + 3], pts[i * 7 + 4], pts[i * 7 + 5]], i * 3);
        haze[i] = (galaxy ? 0.06 + 0.07 * R() : 0.11 + 0.14 * R()) * scale * few;
        grain[i] = (galaxy ? 0.006 : 0.008) * pts[i * 7 + 6] * scale;
      }
      const sharp = !!stars || cls.kind === "gc" || cls.kind === "oc";
      if (!sharp) state.points.push(points(state, pos, col, haze, true, 1, cls.kind === "dark" ? 0.06 : galaxy ? 0.045 : 0.014));
      state.points.push(points(state, pos.slice(), col.slice(), grain, false, 1, sharp ? 0.95 : 0.7));
      // Without a photograph nothing has to fall on a picture: the true shape, without the correction for perspective.
      for (const p of state.points) p.userData.true3d = true;
      state.morph = true;
    }

    function loadParticles(state, img) {
      const offline = () => sampleImage(imagePixels(img), img.width, img.height, COUNT, state.id);
      const set = (samples) => { if (state.gen === gen) { photoParticles(state, samples); state.morph = false; } };
      const cached = kept.get(state.id);
      if (cached && cached.pts) return set(cached.pts);
      if (!state.item.pts || opt.lowTier || !global.fetch) return set(offline());
      state.abort = global.AbortController ? new global.AbortController() : null;
      global.fetch(base + state.id + ".pts.bin", { signal: state.abort && state.abort.signal })
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => { const s = parsePts(b); if (kept.get(state.id)) kept.get(state.id).pts = s; set(s); })
        .catch(() => { if (state.gen === gen) set(offline()); });
    }

    function showPhoto(state, texture) {
      const img = texture.image;
      state.lumAt = state.kind === "relief" ? brightness(img) : null;
      surface(state, texture, state.lumAt);
      if (opt.creditContainer) state.line = mountCredit(opt.creditContainer, state.item);
      state.level = "m";
      if (state.kind === "flat") drop(state.points);
      else loadParticles(state, img);
      if (opt.lowTier) return;
      const e = remember(state.id);
      const upgrade = (t) => {
        if (!t || state.gen !== gen) { if (t && state.gen !== gen) t.dispose(); return; }
        e.l = t;
        state.sharp = t;
        state.sharpAt = null;
        for (const m of state.meshes) m.material.uniforms.mapB.value = t;
      };
      if (e.l) upgrade(e.l);
      else state.imgL = loadTexture(remote + state.id + "-l.webp", upgrade);
    }

    // The picture cannot be had (offline, blocked): the object becomes what it would be without one.
    function noPicture(state, obj, shape) {
      kept.delete(state.id);
      drop(state.points);
      state.item = null;
      state.g = geometry(shape);
      morphParticles(state, obj);
    }

    function clear() {
      if (!cur) return;
      if (cur.abort) cur.abort.abort();
      for (const i of [cur.imgM, cur.imgL]) if (i && !i.complete) { i.onload = i.onerror = null; i.src = ""; }
      drop(cur.meshes);
      drop(cur.points);
      if (cur.line) cur.line.remove();
      cur = null;
    }

    function show(obj) {
      clear();
      gen++;
      const item = photos && obj ? photos.get(obj.id) : null;
      const shape = obj && obj.majAx ? { fw: obj.majAx / 0.88, fh: obj.majAx / 0.88, morph: { maj: obj.majAx, min: obj.minAx, pa: obj.pa } } : { fw: 1, fh: 1, morph: null };
      const state = (cur = { gen, id: obj ? String(item ? item.id : obj.id) : "", item, g: geometry(item || shape), kind: item ? item.depth : "cloud", meshes: [], points: [], level: null, morph: false, shownAt: null, sharp: null, sharpAt: null });
      let ready = Promise.resolve();
      if (!item || (item.depth !== "flat" && obj.sub)) morphParticles(state, obj); // at once
      if (item) {
        const e = remember(state.id);
        ready = new Promise((resolve) => {
          const use = (t) => {
            if (state.gen !== gen) { if (t && e.m !== t) t.dispose(); return resolve(false); }
            if (!t) { noPicture(state, obj, shape); return resolve(false); }
            e.m = t;
            showPhoto(state, t);
            resolve(true);
          };
          if (e.m) use(e.m);
          else state.imgM = loadTexture(base + state.id + "-m.webp", use);
        });
      }
      return { id: state.id, src: item ? "photo" : "morph", depth: state.kind, maxAngle: limitOf(state.kind), band: item ? item.band : null, heroRot: item ? item.heroRot : 0, credit: credit(item), ready };
    }

    const angleOf = (d) => Math.acos(Math.min(1, Math.max(-1, d.z / (Math.hypot(d.x, d.y, d.z) || 1)))) / DEG;

    function limitToward(camDir) {
      const side = Math.hypot(camDir.x, camDir.y);
      return cur.kind === "disc" && cur.item && side > 1e-6 ? discLimit(camDir.x / side, camDir.y / side, cur.g) : limitOf(cur.kind);
    }

    function settle(camDir, dt) {
      const raw = angleOf(camDir);
      const next = cur ? spring(raw, limitToward(camDir), dt) : raw;
      if (next === raw) return camDir;
      const len = Math.hypot(camDir.x, camDir.y, camDir.z), side = Math.hypot(camDir.x, camDir.y);
      const s = side ? Math.sin(next * DEG) / side : 0;
      return new THREE.Vector3(side ? camDir.x * s : Math.sin(next * DEG), camDir.y * s, Math.cos(next * DEG)).multiplyScalar(len);
    }

    function update(t, camDir) {
      if (!cur) return null;
      const len = Math.hypot(camDir.x, camDir.y, camDir.z) || 1;
      const D = len > 1.5 * radius ? len / radius : DISTANCE;
      axis.set(camDir.x / len, camDir.y / len, camDir.z / len);
      const raw = angleOf(camDir), limit = limitToward(camDir);
      const angle = softAngle(raw, limit);
      // Past the limit the object turns with the camera.
      root.quaternion.identity();
      if (raw > angle) {
        axis.crossVectors(Z, axis).normalize();
        root.quaternion.setFromAxisAngle(axis, (raw - angle) * DEG);
      }
      if (!opt.reducedMotion) { // parallax of at most 4 degrees, never past the limit
        swing.setFromAxisAngle(Y, Math.sin(t * 0.45) * Math.min(4, limit - angle) * DEG);
        root.quaternion.multiply(swing);
      }
      const hasPhoto = cur.meshes.length > 0;
      if (hasPhoto && cur.shownAt === null) cur.shownAt = t;
      const appear = !hasPhoto || opt.reducedMotion ? 1 : Math.min(1, (t - cur.shownAt) / 0.3 + 0.001);
      let mix = 0;
      if (cur.sharp) {
        if (cur.sharpAt === null) cur.sharpAt = t;
        mix = Math.min(1, (t - cur.sharpAt) / 0.3);
        if (mix >= 1) cur.level = "l";
      }
      // A globular cluster is round: from every side it looks like its photograph, so the picture turns to the camera
      // and only its stars (the particles) move against it.
      if (cur.kind === "ball") {
        swing.copy(root.quaternion).invert();
        axis.set(camDir.x / len, camDir.y / len, camDir.z / len);
        for (const m of cur.meshes) m.quaternion.setFromUnitVectors(Z, axis).premultiply(swing);
      }
      for (const m of cur.meshes) {
        const u = m.material.uniforms;
        u.uOpacity.value = appear;
        u.uMix.value = mix;
        u.uD.value = D;
      }
      for (const p of cur.points) {
        p.material.uniforms.uOpacity.value = p.userData.alpha;
        p.material.uniforms.uD.value = p.userData.true3d ? 1e6 : D;
      }
      const label = !cur.item || !cur.meshes.length ? LABEL.morph : angle > 25 ? LABEL.photo : cur.kind === "flat" ? LABEL.real : LABEL.depth;
      return { angle, level: cur.level, label };
    }

    function dispose() {
      clear();
      gen++;
      for (const e of kept.values()) { if (e.m) e.m.dispose(); if (e.l) e.l.dispose(); }
      kept.clear();
      group.remove(root);
    }

    return { show, update, settle, dispose };
  }

  const api = { create, credit, mountCredit, math: { geometry, tanIncl, depth, onRay, limitOf, discLimit, softAngle, spring, parsePts, sampleImage, placeSamples } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyDsoRender = api;
})(typeof window !== "undefined" ? window : globalThis);
