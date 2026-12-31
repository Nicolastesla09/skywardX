/* SKY-227: how good the machine is, and the large pictures and volumes of the films.
   Adds to FilmKit (load after kit.js, before the scenes):
     K.tier            0 weak phone, 1 good phone, 2 computer (?tier=0|1|2 forces it, ?low means 0)
     K.map(name, o)    T.Texture at once; holds hd/<name>_2k.webp, then _4k/_8k by tier and texture limit.
                       Colour maps are sRGB (the shader reads LINEAR light); o.linear: raw numbers, no decoding.
                       o.fallback: a light picture to show first; o.sizes: files that exist, default ["2k","4k","8k"];
                       o.color: [r,g,b] 0..255 before anything has arrived. t.userData.ready: promise of the first picture.
     K.volume(name, o) promise of a T.Data3DTexture from hd/<name>.vol.bin + <name>.vol.json
                       {size: n or [x,y,z], channels: 1|2|4, scale, bias, type?: "half"}; t.userData = the header.
     K.sky(o)          the real sky (see below)
     K.jitter()        0..1, changes every frame: add it to the start of a march (fract(dith + j)); 0 on tier 0.
     K.touch()         something loaded late: the camera forgets what it has gathered.
   The pure parts also load in node for the tests. */
(function (root) {
  "use strict";
  const KEY = "skyward_gfx_v1", SIZES = { "2k": 2048, "4k": 4096, "8k": 8192 };
  const WEAK = /SwiftShader|llvmpipe|softpipe|Basic Render|VideoCore|PowerVR|Mali-(4\d\d|T\d\d\d|G31|G5[0-2])|Adreno \(TM\) ([2-5]\d\d|60\d|61[0-2])|Apple A[4-9]\b/i;
  const OLD_DESK = /Intel.*(HD Graphics [2-5]\d{3}|HD Graphics\b(?! [67]))|GMA /i;

  /* info: { gpu, maxTex, memory (GB, may be missing), touch } */
  function baseTier(info) {
    if ((info.memory || 8) < 4 || (info.maxTex || 4096) < 4096 || WEAK.test(info.gpu || "")) return 0;
    if (info.touch || OLD_DESK.test(info.gpu || "")) return 1;
    return 2;
  }
  /* mem: { fails, skip } kept between visits. A device that had to step down starts lower for a few visits, then tries again. */
  function chooseTier(info, mem, query) {
    const m = { fails: (mem && mem.fails) || 0, skip: (mem && mem.skip) || 0 };
    const q = query || {};
    if (q.tier === "0" || q.tier === "1" || q.tier === "2") return { tier: +q.tier, base: +q.tier, mem: m, forced: true };
    if (q.low != null) return { tier: 0, base: 0, mem: m, forced: true };
    const base = baseTier(info); let tier = base;
    if (m.skip > 0 && base > 0) { tier = base - 1; m.skip--; }
    return { tier, base, mem: m, forced: false };
  }
  /* after a run: ok = it held the frame rate; else it had to step down. One bad run: try again next time; more: wait. */
  function remember(mem, ok) {
    if (ok) return { fails: 0, skip: 0 };
    const fails = Math.min(((mem && mem.fails) || 0) + 1, 6);
    return { fails, skip: fails < 2 ? 0 : fails - 1 };
  }
  /* which file: the largest of `sizes` that the tier asks for and the GPU can hold */
  function mapSize(tier, maxTex, sizes) {
    const want = [2048, 4096, 8192][tier], have = (sizes || ["2k", "4k", "8k"]).slice().sort((a, b) => SIZES[a] - SIZES[b]);
    let best = have[0];
    for (const s of have) if (SIZES[s] <= want && SIZES[s] <= (maxTex || 4096)) best = s;
    return best;
  }
  function volumeHeader(h, bytes) {
    const size = Array.isArray(h.size) ? h.size : [h.size, h.size, h.size], channels = h.channels || 1, half = h.type === "half";
    if (size.length !== 3 || !size.every((n) => Number.isInteger(n) && n > 0 && n <= 2048)) throw new Error("volume size " + h.size);
    if (![1, 2, 4].includes(channels)) throw new Error("volume channels " + channels);
    const need = size[0] * size[1] * size[2] * channels * (half ? 2 : 1);
    if (bytes != null && bytes !== need) throw new Error("volume bytes " + bytes + ", expected " + need);
    return { size, channels, half, need, scale: h.scale == null ? 1 : h.scale, bias: h.bias || 0 };
  }

  /* gzip in plain JS, for browsers without DecompressionStream (RFC 1951/1952) */
  function gunzip(src) {
    if (src[0] !== 31 || src[1] !== 139 || src[2] !== 8) throw new Error("not gzip");
    const flg = src[3]; let p = 10;
    if (flg & 4) p += 2 + src[p] + (src[p + 1] << 8);
    if (flg & 8) while (src[p++]);
    if (flg & 16) while (src[p++]);
    if (flg & 2) p += 2;
    const n = src.length, size = (src[n - 4] | (src[n - 3] << 8) | (src[n - 2] << 16) | (src[n - 1] << 24)) >>> 0, out = new Uint8Array(size);
    let o = 0, bit = 0, buf = 0;
    const bits = (k) => { while (bit < k) { buf |= src[p++] << bit; bit += 8; } const v = buf & ((1 << k) - 1); buf >>>= k; bit -= k; return v; };
    const table = (lens) => { const count = new Uint16Array(16), sym = new Uint16Array(lens.length), off = new Uint16Array(16); for (const l of lens) count[l]++; count[0] = 0; for (let i = 1; i < 16; i++) off[i] = off[i - 1] + count[i - 1]; lens.forEach((l, i) => { if (l) sym[off[l]++] = i; }); return { count, sym }; };
    const read = (t) => { let code = 0, first = 0, index = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.count[l]; if (code - first < c) return t.sym[index + code - first]; index += c; first = (first + c) << 1; code <<= 1; } throw new Error("bad gzip"); };
    const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    for (let last = 0; !last;) {
      last = bits(1); const type = bits(2); let lit, dist;
      if (type === 0) { buf = 0; bit = 0; const len = src[p] | (src[p + 1] << 8); p += 4; out.set(src.subarray(p, p + len), o); o += len; p += len; continue; }
      if (type === 1) { const l = new Array(288); for (let i = 0; i < 288; i++) l[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; lit = table(l); dist = table(new Array(30).fill(5)); }
      else if (type === 2) {
        const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15], cl = new Array(19).fill(0);
        for (let i = 0; i < hc; i++) cl[order[i]] = bits(3);
        const ct = table(cl), l = [];
        while (l.length < hl + hd) { const s = read(ct); if (s < 16) l.push(s); else { const v = s === 16 ? l[l.length - 1] : 0; let k = s === 16 ? bits(2) + 3 : s === 17 ? bits(3) + 3 : bits(7) + 11; while (k--) l.push(v); } }
        lit = table(l.slice(0, hl)); dist = table(l.slice(hl));
      } else throw new Error("bad gzip");
      for (;;) {
        const s = read(lit);
        if (s === 256) break;
        if (s < 256) out[o++] = s;
        else { let len = LB[s - 257] + bits(LX[s - 257]); const d = read(dist), back = DB[d] + bits(DX[d]); while (len--) { out[o] = out[o - back]; o++; } }
      }
    }
    if (o !== size) throw new Error("gzip size");
    return out;
  }

  const api = { baseTier, chooseTier, remember, mapSize, volumeHeader, gunzip };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root || !root.FilmKit) return;

  /* ------------------------------------------------------------- in the browser ---------------------------------- */
  const T = root.THREE, K = root.FilmKit, Q = new URLSearchParams(root.location.search);
  const BASE = "./assets/films/data/hd/";
  const read = () => { try { return JSON.parse(root.localStorage.getItem(KEY)) || {}; } catch (_) { return {}; } };
  const write = (m) => { try { root.localStorage.setItem(KEY, JSON.stringify(m)); } catch (_) {} };
  function probe() {
    const info = { gpu: "", maxTex: 4096, memory: root.navigator.deviceMemory, touch: root.matchMedia("(pointer: coarse)").matches };
    try {
      const c = document.createElement("canvas"), gl = c.getContext("webgl2", { powerPreference: "high-performance" });
      if (!gl) return info;
      const d = gl.getExtension("WEBGL_debug_renderer_info");
      info.gpu = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); info.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      const lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
    } catch (_) {}
    return info;
  }
  const info = probe(), query = { tier: Q.get("tier"), low: Q.has("low") ? "" : null };
  const pick = chooseTier(info, read(), query);
  if (!pick.forced) write(pick.mem);
  K.tier = pick.tier; K.tierForced = pick.forced; K.gpu = info;
  /* the frame guard reports here: false once when it had to step down, true after a long smooth run */
  K.note = (ok) => { if (!pick.forced) write(remember(pick.mem, ok)); };

  let version = 0, jit = 0;
  K.touch = () => { version++; };
  K.version = () => version;
  K.jitter = () => jit;
  K.setJitter = (j) => { jit = j; };

  /* ---- maps ---- */
  const maps = new Map();
  const image = (url) => root.SkyPacks.src(url).then((src) => new Promise((ok, no) => { const i = new root.Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => no(new Error("no picture " + url)); i.src = src; }));
  K.map = function (name, o) {
    o = o || {};
    const key = name + (o.linear ? "|l" : "");
    if (maps.has(key)) return maps.get(key);
    const top = mapSize(K.tier, info.maxTex, o.sizes), dot = document.createElement("canvas");
    dot.width = dot.height = 2;
    const g = dot.getContext("2d"), col = o.color || [0, 0, 0];
    g.fillStyle = "rgb(" + col.join(",") + ")"; g.fillRect(0, 0, 2, 2);
    const t = new T.Texture(dot);
    t.wrapS = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.encoding = o.linear ? T.LinearEncoding : T.sRGBEncoding; t.needsUpdate = true;
    t.userData = { level: "", name };
    let have = 0, first;
    t.userData.ready = new Promise((ok) => { first = ok; });
    const put = (img, level) => {
      if (img.width <= have) return;
      let src = img;
      if (img.width > info.maxTex) { src = document.createElement("canvas"); src.width = info.maxTex; src.height = Math.round(img.height * info.maxTex / img.width); src.getContext("2d").drawImage(img, 0, 0, src.width, src.height); }
      have = img.width; t.dispose(); t.image = src; t.needsUpdate = true; t.userData.level = level; version++; first(t);
    };
    const get = (url, level) => image(url).then((img) => put(img, level)).catch((e) => console.warn(e.message));
    (async () => {
      if (o.fallback) await get(o.fallback, "fallback");
      if (top !== "2k" && !o.fallback) await get(BASE + name + "_2k.webp", "2k");
      await get(BASE + name + "_" + top + ".webp", top);
      if (!have && top !== "2k") await get(BASE + name + "_2k.webp", "2k");
    })();
    maps.set(key, t);
    return t;
  };

  /* ---- volumes ---- */
  K.volume = async function (name, o) {
    const [h, r] = await Promise.all([root.SkyPacks.fetch(BASE + name + ".vol.json"), root.SkyPacks.fetch(BASE + name + ".vol.bin")]);
    if (!h.ok || !r.ok) throw new Error("volume " + name);
    const head = await h.json();
    let bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes[0] === 31 && bytes[1] === 139) { // some servers have already unpacked it
      bytes = root.DecompressionStream ? new Uint8Array(await new root.Response(new root.Blob([bytes]).stream().pipeThrough(new root.DecompressionStream("gzip"))).arrayBuffer()) : gunzip(bytes);
    }
    const v = volumeHeader(head, bytes.length);
    const t = new T.Data3DTexture(v.half ? new Uint16Array(bytes.buffer, bytes.byteOffset, v.need / 2) : bytes, v.size[0], v.size[1], v.size[2]);
    t.format = v.channels === 4 ? T.RGBAFormat : v.channels === 2 ? T.RGFormat : T.RedFormat;
    t.type = v.half ? T.HalfFloatType : T.UnsignedByteType;
    t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1;
    if (o && o.repeat) t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping;
    t.needsUpdate = true; t.userData = Object.assign({}, head, v); version++;
    return t;
  };

  /* ---- the real sky ----
     A T.Points to add to a background scene, a drop-in for K.stars(): material.uniforms.uK (brightness), uPx (point size,
     set by itself), uMW (brightness of the Milky Way). Directions are J2000 equatorial: +y the north celestial pole,
     +x to RA 0h, -z to RA 6h; turn the object to put the sky where the scene wants it. o.mw = false: stars only. */
  const EQ = (ra, dec) => [Math.cos(dec) * Math.cos(ra), Math.sin(dec), -Math.cos(dec) * Math.sin(ra)];
  let starData = null;
  function stars() {
    return starData || (starData = (async () => {
      const get = (u) => (root.SkyPacks.large(u) ? root.SkyPacks.fetch(u) : root.fetch(u)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
      const [bright, faint] = await Promise.all([get("./assets/stars/hip7.bin"), K.tier ? get(BASE + "sky_faint.bin") : null]);
      const pos = [], col = [];
      for (const buf of [bright, faint]) {
        if (!buf) continue;
        const d = new DataView(buf), n = d.getUint32(4, true);
        for (let i = 0, at = 8; i < n; i++, at += 8) {
          const ra = (d.getInt16(at, true) / 100 + 180) * Math.PI / 180, dec = d.getInt16(at + 2, true) / 100 * Math.PI / 180, mag = d.getInt16(at + 4, true) / 1000, bv = d.getInt16(at + 6, true) / 1000;
          pos.push(...EQ(ra, dec));
          // B-V to temperature (Ballesteros 2012), then the colour of that hot body
          const k = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)), c = K.hot(k);
          col.push(c[0], c[1], c[2], mag);
        }
      }
      return { pos: new Float32Array(pos), col: new Float32Array(col) };
    })());
  }
  K.sky = function (o) {
    o = o || {};
    const u = { uK: { value: 1 }, uPx: { value: 1 }, uMW: { value: 1 } };
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(3), 3)); g.setAttribute("aC", new T.BufferAttribute(new Float32Array(4), 4)); g.setDrawRange(0, 0);
    const m = K.mat({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: u,
      vertexShader: `in vec4 aC; uniform float uPx, uK; out vec3 c;
        void main(){ vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * (mat3(modelMatrix) * position), 1.); q.z = q.w * .9999; gl_Position = q;
          // light follows the magnitude, a little compressed (a screen has no room for 1 to 4000)
          float f = pow(10., -.30 * aC.a), s = clamp(1.3 + 2.9 * sqrt(f), 1.3, 8.) * uPx; gl_PointSize = max(s, 1.5);
          c = aC.rgb * min(2.6 * f + .012, 6.) * uK * min(1., s * s / 2.25); }`,
      fragmentShader: "in vec3 c; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(c * smoothstep(1., .15, d), 1.); }" });
    const s = new T.Points(g, m);
    s.frustumCulled = false; s.renderOrder = -10;
    const size = new T.Vector2();
    s.onBeforeRender = (r) => { const rt = r.getRenderTarget(); const h = rt ? rt.height : r.getDrawingBufferSize(size).y; u.uPx.value = Math.max(0.8, h / 1000); };
    s.userData.ready = stars().then((d) => { g.setAttribute("position", new T.BufferAttribute(d.pos, 3)); g.setAttribute("aC", new T.BufferAttribute(d.col, 4)); g.setDrawRange(0, d.pos.length / 3); version++; });
    if (o.mw !== false) {
      const map = K.map("sky_mw", { linear: true, sizes: ["2k", "4k"] });
      const mu = { uPic: { value: map }, uK: u.uK, uMW: u.uMW, uInv: { value: new T.Matrix3() }, uTan: { value: new T.Vector2() }, uOff: { value: new T.Vector2() } };
      const q = K.full(K.mat({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: mu,
        vertexShader: "uniform mat3 uInv; uniform vec2 uTan, uOff; out vec3 d; void main(){ d = uInv * vec3((position.xy + uOff) * uTan, -1.); gl_Position = vec4(position.xy, .9999, 1.); }",
        fragmentShader: `in vec3 d; out vec4 o; uniform sampler2D uPic; uniform float uK, uMW;
          void main(){ vec3 n = normalize(d); vec2 c = vec2(.5 + atan(n.z, n.x) / 6.2831853, .5 + asin(clamp(n.y, -1., 1.)) / 3.14159265);
            // the seam at RA 12h: take the slope of whichever copy of the coordinate does not jump
            vec2 c2 = vec2(fract(c.x + .5) - .5, c.y), dx = dFdx(c), dy = dFdy(c), ex = dFdx(c2), ey = dFdy(c2);
            if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; }
            vec3 v = textureGrad(uPic, c, dx, dy).rgb;
            float h = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
            v = max(v + h / 255., 0.); o = vec4(max(v * v * .22 - .0024, 0.) * .72 * uK * uMW, 1.); }` }));
      q.renderOrder = -11;
      const inv = new T.Matrix4(), m3 = new T.Matrix4();
      q.onBeforeRender = (r, scene, cam) => {
        m3.copy(s.matrixWorld).invert(); inv.multiplyMatrices(m3, cam.matrixWorld); mu.uInv.value.setFromMatrix4(inv);
        const p = cam.projectionMatrix.elements; mu.uTan.value.set(1 / p[0], 1 / p[5]); mu.uOff.value.set(p[8], p[9]);
      };
      s.add(q);
    }
    return s;
  };
})(typeof window !== "undefined" ? window : null);
