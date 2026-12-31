/* SKY-229 package C: the ship and the assembly hall of the workshop. Shapes and light are baked by
   tools/ship/model_ship.py and model_hall.py; this file unpacks them and gives every station the same objects.

   ShipModel.hall(kit) -> { group, env, light, floorY, box }
       group   floor, far walls (thrown on a box, so they move as walls do), stand, scaffolds, lamps, pickup, people
       env     half-float equirectangular light of the hall: scene.environment = env (or material.envMap)
       light   { dir (towards the low sun in the great door), color, key (towards the flood bank) }
   ShipModel.load(kit) -> { group, parts, explode(k), cut(k, azimuth?), setMaterial(id), people, pick(ray),
                            fill(lox, ch4), flow(k), update(dt, t), surface(opts) }
       group   the whole ship in the coordinates of core.js (y up from the aft edge, +z belly)
       parts   id -> Object3D: skirt loxwall ch4wall bay nose door raceway tps flap_aft flap_fore stringers frames
               dome_aft dome_common dome_fwd downcomer headers feeds payload puck engines_sea engines_vac lox ch4
       surface(o) a new material of the hall's kind for a station's own meshes (needs attributes aCol vec4, aMat)
   One instance is shared by all stations: in enter() add hall.group and model.group to your own scene and set
   explode(0), cut(0), fill(0, 0), flow(0). The lights of the hall are inside hall.group. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit;

  /* ---------- reading ---------- */
  async function inflate(buf) {
    const b = new Uint8Array(buf);
    if (b[0] !== 31 || b[1] !== 139) return buf;            // the server has unpacked it already
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  async function unpack(kit, file) {
    const buf = await inflate((await kit.bin(file)).slice(0));
    const len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
    const at = 4 + len;
    head.list = head.meshes.map((e) => {
      let o = at + e.off;
      const n = e.n, P = new Int16Array(buf, o, n * 4); o += n * 8;
      const N = new Int8Array(buf, o, n * 4); o += n * 4;
      const C = new Uint8Array(buf, o, n * 4); o += n * 4;
      let uv = null; if (e.uv) { uv = new Float32Array(buf, o, n * 2); o += n * 8; }
      const I = n < 65536 ? new Uint16Array(buf, o, e.ni) : new Uint32Array(buf, o, e.ni);
      const pos = new Float32Array(n * 3), nrm = new Int8Array(n * 3), col = new Float32Array(n * 4), mat = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) { pos[i * 3 + k] = P[i * 4 + k] * e.sc[k] + e.mid[k]; nrm[i * 3 + k] = N[i * 4 + k]; col[i * 4 + k] = (C[i * 4 + k] / 255) ** 2; }
        col[i * 4 + 3] = C[i * 4 + 3] / 255; mat[i] = N[i * 4 + 3];
      }
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.BufferAttribute(pos, 3));
      g.setAttribute("normal", new T.BufferAttribute(nrm, 3, true));
      g.setAttribute("aCol", new T.BufferAttribute(col, 4));
      g.setAttribute("aMat", new T.BufferAttribute(mat, 1));
      g.setAttribute("uv", new T.BufferAttribute(uv ? uv.slice() : new Float32Array(n * 2), 2));
      g.setIndex(new T.BufferAttribute(I.slice(), 1));
      return { e, g };
    });
    return head;
  }
  const picture = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("no picture " + url)); i.src = url; });

  /* ---------- the surface of everything in the hall ----------
     metal and roughness by material id (tools/ship/model_lib.py) */
  const MR = [[1, .22], [1, .42], [1, .46], [1, .40], [1, .34], [1, .36], [1, .27], [0, .45], [0, .85], [0, .55], [0, .5], [0, .85], [.15, .2], [0, .06], [0, .9], [0, .75], [.35, .3], [.7, .24], [1, .34], [0, .7]];
  /* how each skin material looks: colour, metalness, roughness, waviness of the thin wall, heat tint, weave, nacre */
  const SKINS = {
    steel: [[.60, .585, .56], 1, .2, 1, 1, 0, 0], alli: [[.78, .79, .80], 1, .38, .35, 0, 0, 0], titanium: [[.44, .40, .36], 1, .36, .45, .5, 0, 0],
    carbon: [[.018, .019, .022], .25, .22, .25, 0, 1, 0], inconel: [[.50, .46, .40], 1, .3, .7, .8, 0, 0], copper: [[.92, .55, .38], 1, .28, .6, .4, 0, 0],
    ceramic: [[.62, .60, .55], 0, .5, 0, 0, 0, 0], cmc: [[.035, .035, .038], .1, .55, .1, 0, 1, 0], max: [[.34, .33, .34], .8, .45, .1, 0, 0, 0], akasha: [[.62, .66, .68], .75, .24, .2, 0, 0, 1],
  };
  const DECL_V = `
    attribute vec4 aCol; attribute float aMat;
    varying vec4 vCol; varying float vMat; varying vec3 vO, vTA, vTU; varying vec2 vTile;`;
  const BODY_V = `
    vCol = aCol; vMat = aMat; vO = transformed; vTile = uv;
    { float ph = atan(transformed.x, transformed.z); vTA = normalize(normalMatrix * vec3(cos(ph), 0., -sin(ph))); vTU = normalize(normalMatrix * vec3(0., 1., 0.)); }`;
  const DECL_F = `
    precision highp sampler3D;
    varying vec4 vCol; varying float vMat; varying vec3 vO, vTA, vTU; varying vec2 vTile;
    uniform sampler3D uN3;
    uniform vec3 uSkin; uniform vec4 uLook; uniform vec3 uKind; uniform float uCut, uRings, uTps, uFrostK, uGlowY, uGlowK, uTime;
    uniform vec2 uCutDir; uniform vec4 uFrost;
    float n3(vec3 p){ return texture(uN3, p).r; }
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;
  /* the hexagons of the heat shield, .225 m across the flats */
  const HEX = `
    vec2 hexP = vTile, hexR = vec2(1., 1.7320508) * .225, hexH = hexR * .5;
    vec2 hexA = mod(hexP, hexR) - hexH, hexB = mod(hexP - hexH, hexR) - hexH, hexG = dot(hexA, hexA) < dot(hexB, hexB) ? hexA : hexB, hexC = hexP - hexG;
    vec2 hexAG = abs(hexG); float hexE = .1125 - max(hexAG.x, dot(hexAG, vec2(.5, .8660254)));
    vec2 hexOut = hexAG.x > dot(hexAG, vec2(.5, .8660254)) ? vec2(sign(hexG.x), 0.) : sign(hexG) * vec2(.5, .8660254);
    float hexF = max(fwidth(hexP.x), fwidth(hexP.y)) + 1e-5, hexFar = smoothstep(.05, .14, hexF);
    float hexGap = mix(1. - smoothstep(.0035 - hexF * .6, .0035 + hexF * .6, hexE), .07, hexFar);
    float hexH1 = h21(floor(hexC * 37.) + .5), hexH2 = h21(floor(hexC * 53.) + 7.5);`;

  function surface(u, o) {
    o = o || {};
    const m = new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .3, envMap: o.env, side: o.side != null ? o.side : T.FrontSide });
    const own = { uCut: { value: 0 }, uRings: { value: o.rings ? 1 : 0 }, uTps: { value: o.tps ? 1 : 0 } };
    m.userData.u = own;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, own);
      s.vertexShader = DECL_V + "\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + BODY_V);
      s.fragmentShader = DECL_F + "\n" + s.fragmentShader
        .replace("#include <color_fragment>", `#include <color_fragment>
          int mi = int(vMat + .5);
          float mr[20] = float[20](${MR.map((a) => a[0].toFixed(2)).join(",")}), rr[20] = float[20](${MR.map((a) => a[1].toFixed(2)).join(",")});
          float mMet = mr[mi], mRough = rr[mi], mAO = vCol.a; vec3 mCol = vCol.rgb; vec2 mTilt = vec2(0.); vec3 mGlow = vec3(0.);
          float phi = atan(vO.x, vO.z), rad = length(vO.xz), arc = phi * max(rad, .5);
          ${o.cut ? "if (dot(vO.xz / max(rad, 1e-4), uCutDir) > cos(uCut)) discard;" : ""}
          float inside = gl_FrontFacing ? 0. : 1.;
          if (mi <= 2) {
            /* mill-finish sheet: each ring its own batch of coil, streaked along the rolling */
            float ringI = floor(vO.y / 1.83), batch = h21(vec2(ringI, 3.7));
            float streak = n3(vec3(arc * .021, vO.y * 2.3, .3)) - .5, blot = n3(vec3(arc * .09, vO.y * .11, rad * .05)) - .5;
            mCol = uSkin * (mi == 1 ? .82 : .93 + .14 * batch) * (1. + .10 * blot);
            mMet = uLook.x; mRough = uLook.y * (mi == 1 ? 1.8 : 1.) + .10 * streak + .07 * blot + .05 * (batch - .5);
            float d = vO.y - 1.83 * floor(vO.y / 1.83 + .5);
            if (uRings > .5 && inside < .5) {
              /* the thin wall is never flat: shallow dents between the welds, and a pull towards each weld */
              float w = uLook.z;
              mTilt.x = w * (.030 * (n3(vec3(arc * .075, vO.y * .09, .61)) - .5) + .012 * (n3(vec3(arc * .26, vO.y * .1, .17)) - .5));
              mTilt.y = w * (.050 * (n3(vec3(arc * .035, vO.y * .23, .29)) - .5) + .012 * sin(vO.y * 6.8677 + 3. * n3(vec3(arc * .05, ringI * .13, .8)))
                + .030 * d / .09 * exp(-d * d / .0081) * (.6 + .8 * n3(vec3(arc * .3, ringI * .31, .5))));
              /* heat tint beside the weld: straw, then purple, then blue */
              float x = abs(d) - .035 - .03 * (n3(vec3(arc * .4, ringI * .7, .2)) - .5);
              float straw = exp(-pow((x - .025) / .022, 2.)), blue = exp(-pow((x - .062) / .018, 2.));
              vec3 tint = mix(vec3(1.), vec3(1.08, .86, .55), straw); tint = mix(tint, vec3(.62, .62, .98), blue * .8);
              mCol *= mix(vec3(1.), tint, uLook.w); mRough += .10 * exp(-pow(x / .05, 2.));
            }
            if (uKind.x > .5) { float wv = (step(.5, fract(arc * 14.)) - step(.5, fract(vO.y * 14.))); wv = mix(wv * wv, .5, clamp(fwidth(arc) * 20., 0., 1.)); mCol *= .7 + .8 * wv; mTilt += (wv - .5) * vec2(.02, -.02); }
            if (uKind.y > .5) { vec3 V = normalize(vViewPosition); float a = 1. - abs(dot(V, normalize(vNormal))); float ph = a * 3.2 + n3(vec3(arc * .05, vO.y * .06, .4)) * 4.; mCol = uSkin * (.82 + .28 * cos(6.2831 * (ph + vec3(0., .33, .67)))); }
            /* grime that ran down from above, more of it near the floor */
            float run = smoothstep(.52, .78, n3(vec3(arc * .7, vO.y * .035, .9))) * smoothstep(.35, .7, n3(vec3(arc * .05, vO.y * .08, .1)));
            mRough += .12 * run; mCol *= 1. - .07 * run;
            if (inside > .5) { mCol *= vec3(.30, .28, .26); mRough = .52 + .2 * blot; mMet = uLook.x; mAO *= .55; }
            /* frost where cold liquid stands behind the wall */
            if (uFrostK > 0. && rad > 4.2 && inside < .5) {
              float cold = max(step(uFrost.x, vO.y) * step(vO.y, uFrost.y), step(uFrost.z, vO.y) * step(vO.y, uFrost.w));
              float f = cold * uFrostK * smoothstep(.28, .72, n3(vec3(arc * .35, vO.y * .3, .7)) * .65 + n3(vec3(arc * 1.9, vO.y * 1.4, .2)) * .35 + .18);
              mCol = mix(mCol, vec3(.62, .68, .76), f); mMet *= 1. - f; mRough = mix(mRough, .82, f);
            }
          } else if (mi == 9) {
            ${HEX}
            if (uTps > .5) {
              float pc = hexC.x / max(rad, .6), lim = 1.66 + .0 * vO.y;
              if (abs(pc) > lim) discard;
            }
            float repl = step(.985, hexH2);
            mCol = vec3(.0105 + .0105 * hexH1) * (1. + repl * 2.6);
            mRough = .34 + .24 * hexH2 + .25 * (n3(vec3(hexP * .9, .3)) - .5);
            mCol *= .85 + .3 * n3(vec3(hexP * 2.7, .6));
            mCol = mix(mCol, vec3(.0025), hexGap); mRough = mix(mRough, .9, hexGap);
            mTilt = ((vec2(hexH1, hexH2) - .5) * .085 + hexOut * .32 * (1. - smoothstep(.004, .022, hexE))) * (1. - hexFar);
            mAO *= 1. - .5 * hexGap;
            /* from behind: the fibre blanket and the rows of pins under the tiles */
            if (inside > .5) { mCol = vec3(.20, .19, .17) * (.8 + .4 * n3(vec3(hexP * 1.7, .2))) * (1. - .6 * hexGap); mCol = mix(mCol, vec3(.5), (1. - smoothstep(.012, .022, length(hexG))) * (1. - hexFar)); mRough = .85; mTilt *= 0.; }
          } else {
            float gr = n3(vec3(vO.x * .9 + vO.z * .7, vO.y * 1.3, vO.z * .9)) - .5, fine = n3(vO * 3.1) - .5;
            mCol *= 1. + .22 * gr + .12 * fine;
            mRough += .18 * gr + .08 * fine;
            if (mi == 5) { float band = n3(vec3(vO.y * 1.7, .2, .4)); vec3 tint = mix(vec3(1.05, .8, .55), vec3(.55, .5, .8), smoothstep(.45, .62, band)); mCol *= mix(vec3(1.), tint, .7); }
            if (mi == 14) { mGlow = vCol.rgb; mCol = vec3(0.); }
            if (mi == 16) { float wv = (step(.5, fract(vTile.x * 90.)) - step(.5, fract(vTile.y * 90.))); wv = mix(wv * wv, .5, clamp(fwidth(vTile.x) * 140., 0., 1.)); mCol *= .55 + 1.1 * wv; mTilt = (wv - .5) * vec2(.05, -.05); }
            if (mi == 17) { float a = 1. - abs(dot(normalize(vViewPosition), normalize(vNormal))); mCol *= .8 + .3 * cos(6.2831 * (a * 2.4 + n3(vO * 2.) * 2.5 + vec3(0., .33, .67))); }
            if (mi == 18) { mRough += .2 * (n3(vec3(vO.x * .4, vO.y * 24., vO.z * 24.)) - .5); }
            if (mi == 19) { mCol *= .65 + .7 * n3(vec3(vO.x * .7, vO.y * 14., vO.z * 14.)); }
          }
          if (uGlowK > 0.) { float g = exp(-pow((vO.y - uGlowY) / 2.2, 2.)); mGlow += vec3(1.0, .5, .12) * g * uGlowK * step(rad, 4.45); }
          diffuseColor.rgb = mCol;`)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(mRough, .12, 1.);")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mMet;")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n normal = normalize(normal + (vTA * mTilt.x + vTU * mTilt.y) * faceDirection);")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += mGlow;")
        /* a sun glint on a flat plate is thousands of times white and rings in the lens; hold it to a few */
        .replace("#include <output_fragment>", "outgoingLight = min(outgoingLight, vec3(7.));\n#include <output_fragment>")
        .replace("#include <aomap_fragment>", "reflectedLight.indirectDiffuse *= mAO; reflectedLight.indirectSpecular *= mix(mAO, 1., .12); reflectedLight.directDiffuse *= mix(1., mAO, .6); reflectedLight.directSpecular *= mAO;");
    };
    m.customProgramCacheKey = () => "ship" + (o.cut ? "c" : "");
    return m;
  }

  function uniforms() {
    return {
      uN3: { value: K.noiseBlock() }, uSkin: { value: new T.Vector3(.6, .585, .56) }, uLook: { value: new T.Vector4(1, .2, 1, 1) }, uKind: { value: new T.Vector3() },
      uCutDir: { value: new T.Vector2(0, -1) }, uFrost: { value: new T.Vector4(0, 0, 0, 0) }, uFrostK: { value: 0 }, uGlowY: { value: 0 }, uGlowK: { value: 0 }, uTime: { value: 0 },
    };
  }

  /* ---------- the hall ---------- */
  const DECODE = "vec3 lin(vec3 d){ vec3 c = pow(d, vec3(2.2)); return c / (1. - min(c, vec3(.975))); }";
  const EQUI = `vec2 equi(vec3 d){ return vec2(atan(d.z, d.x) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5); }
    vec3 pano(sampler2D s, vec3 d, float bias){ vec2 c = equi(d), c2 = vec2(fract(c.x + .5) - .5, c.y), dx = dFdx(c), dy = dFdy(c), ex = dFdx(c2), ey = dFdy(c2);
      if (abs(ex.x) + abs(ey.x) < abs(dx.x) + abs(dy.x)) { dx = ex; dy = ey; } return lin(textureGrad(s, c, dx * bias, dy * bias).rgb); }`;

  /* the light map for the materials: the same picture, smaller, as real radiance */
  function envFrom(img) {
    const W = 1024, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
    const src = g.getImageData(0, 0, W, H).data, out = new Uint16Array(W * H * 4), lut = new Uint16Array(256);
    for (let i = 0; i < 256; i++) { const d = Math.min(.975, (i / 255) ** 2.2); lut[i] = T.DataUtils.toHalfFloat(d / (1 - d)); }
    const one = T.DataUtils.toHalfFloat(1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 4;
      out[b] = lut[src[a]]; out[b + 1] = lut[src[a + 1]]; out[b + 2] = lut[src[a + 2]]; out[b + 3] = one;
    }
    const t = new T.DataTexture(out, W, H, T.RGBAFormat, T.HalfFloatType);
    t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true;
    return t;
  }
  const texOf = (img) => { const t = new T.Texture(img); t.wrapS = T.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };

  async function hall(kit) {
    const BASE = "./assets/lab/ship/data/";
    const [head, panoImg, floorImg] = await Promise.all([unpack(kit, "hall.bin"), window.SkyPacks.src(BASE + "hall_pano.webp").then(picture), window.SkyPacks.src(BASE + "hall_floor.webp").then(picture)]);
    const [HX, HZ, HH] = head.box, F = head.floor, EYE = new T.Vector3(...head.eye), span = head.floorSpan;
    const env = envFrom(panoImg), back = texOf(panoImg), floorTex = texOf(floorImg);
    floorTex.wrapS = T.ClampToEdgeWrapping;
    const group = new T.Group();
    const u = { uPic: { value: back }, uEye: { value: EYE }, uFloor: { value: floorTex }, uN: { value: K.noiseBlock() }, uSpan: { value: span }, uK: { value: 1 }, uT: { value: 0 } };

    /* walls, roof and what is far: the path-traced picture thrown back onto the box it was taken in */
    const box = new T.Mesh(new T.BoxGeometry(HX * 2, HH, HZ * 2), K.mat({ uniforms: u, side: T.BackSide,
      vertexShader: "out vec3 p; out float d; void main(){ p = position + vec3(0., " + (F + HH / 2).toFixed(2) + ", 0.); vec4 v = modelViewMatrix * vec4(position, 1.); d = -v.z; gl_Position = projectionMatrix * v; }",
      fragmentShader: DECODE + EQUI + `uniform sampler2D uPic; uniform vec3 uEye; uniform float uK; in vec3 p; in float d; out vec4 o;
        void main(){ vec3 c = pano(uPic, normalize(p - uEye), 1.);
          /* the air of a great shed at dusk: far things lift towards its warm grey */
          c = mix(c, vec3(.105, .085, .08), 1. - exp(-max(d - 40., 0.) / 420.)); o = vec4(c * uK, 1.); }` }));
    box.position.y = F + HH / 2; box.frustumCulled = false; box.renderOrder = -5; group.add(box);

    const floor = new T.Mesh(new T.PlaneGeometry(span, span).rotateX(-Math.PI / 2), K.mat({ uniforms: u,
      vertexShader: "out vec3 p, e; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = position + vec3(0., " + F.toFixed(2) + ", 0.); e = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: "precision highp sampler3D;\n" + DECODE + EQUI + `uniform sampler2D uPic, uFloor; uniform sampler3D uN; uniform vec3 uEye; uniform float uK, uSpan; in vec3 p, e; out vec4 o;
        void main(){ vec3 c = lin(texture(uFloor, vec2(p.x / uSpan + .5, .5 - p.z / uSpan)).rgb);
          float a = texture(uN, vec3(p.xz * .011, .3)).r, b = texture(uN, vec3(p.xz * .09, .7)).r, f = texture(uN, vec3(p.xz * .71, .1)).r, s = texture(uN, vec3(p.xz * 3.3, .5)).r;
          c *= (.80 + .40 * a) * (.86 + .28 * b) * (.90 + .20 * f) * (1. + .5 * (s - .5));
          /* sealed concrete gives back the lamps at a low angle, more where it has been polished by wheels */
          vec3 V = normalize(e), N = normalize(vec3((f - .5) * .05, 1., (s - .5) * .05)), R = reflect(-V, N);
          float gloss = smoothstep(.42, .66, texture(uN, vec3(p.xz * .027, .9)).r), fr = .025 + .6 * pow(1. - max(dot(V, N), 0.), 5.);
          float contact = smoothstep(.015, .09, dot(c, vec3(.3, .6, .1)));
          c += pano(uPic, normalize(R), mix(26., 7., gloss)) * fr * (.25 + .75 * gloss) * contact * .8;
          float edge = smoothstep(uSpan * .36, uSpan * .495, max(abs(p.x), abs(p.z)));
          if (edge > 0.) c = mix(c, pano(uPic, normalize(p - uEye), 1.), edge);
          o = vec4(c * uK, 1.); }` }));
    floor.position.y = F; group.add(floor);

    /* what stands near the ship */
    const su = uniforms(), mat = surface(su, { env });
    const gear = {};
    for (const { e, g } of head.list) { const m = new T.Mesh(g, mat); m.frustumCulled = false; gear[e.name] = m; group.add(m); }

    /* the low sun through the great door, the flood bank behind the eye, and a little from the roof */
    const sunDir = new T.Vector3(-1, .24, .2).normalize(), keyDir = new T.Vector3(.55, .38, -.74).normalize();
    const sun = new T.DirectionalLight(new T.Color(1, .56, .28), 2.1); sun.position.copy(sunDir).multiplyScalar(100);
    const key = new T.DirectionalLight(new T.Color(.82, .89, 1), .75); key.position.copy(keyDir).multiplyScalar(100);
    const top = new T.DirectionalLight(new T.Color(1, .88, .7), .35); top.position.set(10, 80, 20);
    group.add(sun, key, top);

    /* light standing in the dusty air: the doorway, and soft rays falling in */
    const beamMat = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: u,
      vertexShader: "out vec2 v; out vec3 w; void main(){ v = uv; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }",
      fragmentShader: "precision highp sampler3D; uniform sampler3D uN; uniform float uT, uK; in vec2 v; in vec3 w; out vec4 o; void main(){ float across = smoothstep(0., .42, v.x) * smoothstep(1., .58, v.x), along = smoothstep(0., .12, v.y) * pow(1. - v.y, 1.3); float n = texture(uN, vec3(w.xz * .05, w.y * .03 - uT * .006)).r; vec3 e = normalize(cameraPosition - w); float near = smoothstep(4., 22., distance(cameraPosition, w)); o = vec4(vec3(1., .58, .30) * across * along * (.3 + 1.4 * n * n) * .085 * near * uK, 1.); }" });
    for (const [z, y, w] of [[-17, 40, 7], [-3, 52, 10], [12, 36, 6], [21, 55, 8]]) {
      const g = new T.PlaneGeometry(w, 92), m = new T.Mesh(g, beamMat);
      const from = new T.Vector3(-HX + 1, y, z), dir = sunDir.clone().negate(), down = new T.Vector3(1, -.62, -.12).normalize();
      m.position.copy(from).addScaledVector(down, 46);
      const side = new T.Vector3().crossVectors(down, new T.Vector3(.25, .15, 1)).normalize();
      m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, down.clone().negate(), new T.Vector3().crossVectors(side, down.clone().negate()).normalize()));
      m.renderOrder = 4; group.add(m); dir.set(0, 0, 0);
    }
    group.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = true; });
    return {
      group, env, gear, box: [HX, HZ, HH], floorY: F,
      light: { dir: sunDir, color: [1, .56, .28], key: keyDir },
      update(t) { u.uT.value = t; },
      dim(k) { u.uK.value = k; },
    };
  }

  /* ---------- the ship ---------- */
  const SECTION = ["engines", "puck", "dome_aft", "skirt", "loxwall", "dome_common", "ch4wall", "dome_fwd", "bay", "nose"];
  const LIFT = { engines: 0, puck: 3, dome_aft: 6, skirt: 10, loxwall: 14.5, dome_common: 18.5, ch4wall: 22.5, dome_fwd: 27, bay: 30, nose: 35.5 };
  const HIDDEN = new Set(["frames", "stringers", "dome_aft", "dome_common", "dome_fwd", "downcomer", "headers", "feeds", "payload", "puck"]);
  const CUTS = new Set(["skirt", "loxwall", "ch4wall", "bay", "nose", "door", "raceway", "tps", "stringers", "frames", "dome_aft", "dome_common", "dome_fwd"]);

  /* the liquid in a tank: a body of turning, between the domes, up to the share f of its height */
  function tankShape(C, id, f) {
    const G = C.GEO, R = G.R - .12, H = G.domeH, pts = [];
    if (id === "lox") {
      const y0 = G.lox[0] - H, y1 = G.lox[1] + H * .85, top = y0 + (y1 - y0) * f;
      const rAt = (y) => (y < G.lox[0] ? R * Math.sqrt(Math.max(0, 1 - ((G.lox[0] - y) / H) ** 2)) : y > G.lox[1] ? R * Math.sqrt(Math.max(0, 1 - ((y - G.lox[1]) / H) ** 2)) : R);
      for (let i = 0; i <= 48; i++) { const y = y0 + (top - y0) * i / 48; pts.push(new T.Vector2(Math.max(.01, rAt(y)), y)); }
      pts.push(new T.Vector2(.01, top));
      return { pts, top, bottom: y0 };
    }
    const y0 = G.ch4[0], y1 = G.ch4[1] + H * .7, top = y0 + .1 + (y1 - y0) * f;
    const rIn = top < y0 + H ? R * Math.sqrt(Math.max(0, 1 - ((top - y0) / H) ** 2)) : .01;
    for (let i = 0; i <= 16; i++) { const r = rIn + (R - rIn) * i / 16; pts.push(new T.Vector2(r, y0 + .03 + H * Math.sqrt(Math.max(0, 1 - (r / R) ** 2)))); }
    for (let i = 1; i <= 24; i++) { const y = y0 + .03 + (top - y0) * i / 24; pts.push(new T.Vector2(y > G.ch4[1] ? R * Math.sqrt(Math.max(0, 1 - ((y - G.ch4[1]) / H) ** 2)) : R, Math.min(y, top))); }
    pts.push(new T.Vector2(rIn, Math.max(top, y0 + H * (top < y0 + H ? 0 : 1))));
    return { pts, top, bottom: y0 };
  }

  async function load(kit) {
    const C = kit.C;
    const [h, head] = await Promise.all([kit.hall(), unpack(kit, K.tier === 0 ? "model_lo.bin" : "model.bin")]);
    const u = uniforms(), env = h.env;
    const make = (o) => surface(u, Object.assign({ env }, o));
    const M = {
      wall: make({ cut: true, rings: true, side: T.DoubleSide }), tps: make({ cut: true, tps: true, side: T.DoubleSide }),
      inner: make({ cut: true, side: T.DoubleSide }), solid: make({}), flap: make({}),
    };
    const group = new T.Group(), parts = {}, meshes = [];
    for (const { e, g } of head.list) {
      const wall = /^wall_|^door$|^raceway$/.test(e.name);
      const m = new T.Mesh(g, e.name === "tps" ? M.tps : wall ? M.wall : CUTS.has(e.part) ? M.inner : /^flap/.test(e.name) ? M.flap : M.solid);
      m.userData = { part: e.part, sec: e.sec, side: e.side || 0 };
      m.frustumCulled = false; m.visible = !HIDDEN.has(e.part);
      g.computeBoundingSphere();
      if (!parts[e.part]) { parts[e.part] = new T.Group(); parts[e.part].userData.part = e.part; group.add(parts[e.part]); }
      parts[e.part].add(m); meshes.push(m);
    }

    /* the two faces that the cut leaves in the wall, so that it reads as a wall with a thickness */
    const lip = new T.Group(); group.add(lip);
    const lipMat = new T.MeshStandardMaterial({ color: 0xd9a86a, metalness: 1, roughness: .34, envMap: env, side: T.DoubleSide, emissive: 0x3a1c05 });
    const lips = [];
    for (const s of [-1, 1]) for (const sec of [["skirt", 0, C.GEO.lox[0]], ["loxwall", ...C.GEO.lox], ["ch4wall", ...C.GEO.ch4], ["bay", ...C.GEO.bay], ["nose", C.GEO.bay[1], C.GEO.L - .1]]) {
      const pos = [], idx = [], n = 40;
      for (let i = 0; i <= n; i++) { const y = sec[1] + (sec[2] - sec[1]) * i / n, r = C.radius(y); pos.push(0, y, r - .11, 0, y, r + .012); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, lipMat); m.userData = { sec: sec[0], s }; lip.add(m); lips.push(m);
    }
    lip.visible = false;

    /* liquids */
    const liquid = (color, emit) => new T.MeshStandardMaterial({ color, metalness: 0, roughness: .06, envMap: env, transparent: true, opacity: .55, depthWrite: false, side: T.DoubleSide, emissive: emit });
    const tanks = {};
    for (const [id, col, emit] of [["lox", 0x5b9fe0, 0x041628], ["ch4", 0xb7a4d6, 0x100a1c]]) {
      const m = new T.Mesh(new T.BufferGeometry(), liquid(col, emit)); m.visible = false; m.renderOrder = 2; m.userData = { part: id, sec: id === "lox" ? "loxwall" : "ch4wall", f: -1 };
      parts[id] = new T.Group(); parts[id].add(m); group.add(parts[id]); tanks[id] = m;
    }

    let exK = 0, cutK = 0, cutAz = 2.6;
    function place() {
      for (const m of meshes) {
        const { part, sec, side } = m.userData;
        let x = 0, y = (LIFT[sec] || 0) * exK, z = 0;
        m.rotation.y = 0;
        if (part === "tps") {     // the shield swings round and stands beside the ship, face to the eye
          const a = cutAz - .15, to = a + 1.72; m.rotation.y = (a - .5) * exK; x = Math.sin(to) * 12 * exK; z = Math.cos(to) * 12 * exK; y = 0;
        }
        if (side) { x = side * 6.5 * exK; y = (sec === "skirt" ? 10 : 35.5) * exK; }
        if (part === "downcomer") { y = 14.5 * exK; x = 8.5 * exK; }
        if (part === "headers") { y = 35.5 * exK; x = -8 * exK; }
        if (part === "payload") { y = 30 * exK; x = 9 * exK; }
        if (part === "feeds") { y = 30 * exK; x = -9 * exK; }
        if (part === "raceway") { y = 14.5 * exK; x = -7 * exK; }
        if (part === "door") { y = 30 * exK; z = -7 * exK; }
        m.position.set(x, y, z);
        m.visible = !HIDDEN.has(part) || cutK > .01 || exK > .01;
      }
      for (const id in tanks) tanks[id].position.y = (LIFT[tanks[id].userData.sec] || 0) * exK;
      lip.visible = cutK > .01;
      const half = cutK * 1.22;
      u.uCutDir.value.set(Math.sin(cutAz), Math.cos(cutAz));
      for (const m of [M.wall, M.tps, M.inner]) m.userData.u.uCut.value = half;
      for (const m of lips) { m.rotation.y = cutAz + m.userData.s * half; m.position.y = (LIFT[m.userData.sec] || 0) * exK; }
    }

    const ray = new T.Raycaster(), hits = [];
    const model = {
      group, parts, people: h.gear.people, uniforms: u, materials: M,
      surface: (o) => make(o),
      explode(k) { exK = K.clamp(k, 0, 1); place(); },
      cut(k, az) { cutK = K.clamp(k, 0, 1); if (az != null) cutAz = az; place(); },
      get state() { return { explode: exK, cut: cutK, azimuth: cutAz }; },
      setMaterial(id) {
        const s = SKINS[id] || SKINS.steel;
        u.uSkin.value.set(...s[0]); u.uLook.value.set(s[1], s[2], s[3], s[4]); u.uKind.value.set(s[5], s[6], 0);
      },
      /* shares 0..1 of each tank; frost follows the level on the outside */
      fill(lox, ch4) {
        const lv = [0, 0, 0, 0];
        for (const [id, f, at] of [["lox", lox, 0], ["ch4", ch4, 2]]) {
          const m = tanks[id];
          m.visible = f > .002 && (cutK > .01 || exK > .01);
          if (f <= .002) continue;
          const q = Math.round(f * 200) / 200, s = tankShape(C, id, Math.max(.02, q));
          if (m.userData.f !== q) { m.userData.f = q; m.geometry.dispose(); m.geometry = new T.LatheGeometry(s.pts, 72); }
          lv[at] = s.bottom + .2; lv[at + 1] = s.top;
        }
        u.uFrost.value.set(...lv); u.uFrostK.value = lox > 0 || ch4 > 0 ? .9 : 0;
      },
      /* a band of light inside at height y */
      glow(y, k) { u.uGlowY.value = y; u.uGlowK.value = k; },
      update(dt, t) { u.uTime.value = t; h.update(t); },
      /* which part is under the ray: hits inside the opened wedge of the wall do not count */
      pick(r) {
        ray.ray.copy(r.ray || r); ray.near = 0; ray.far = 500; hits.length = 0;
        for (const m of meshes) if (m.visible) ray.intersectObject(m, false, hits);
        hits.sort((a, b) => a.distance - b.distance);
        for (const x of hits) {
          const m = x.object, p = x.point.clone().sub(m.position);
          if (CUTS.has(m.userData.part) && cutK > 0 && Math.cos(Math.atan2(p.x, p.z) - cutAz) > Math.cos(cutK * 1.22)) continue;
          if (m.userData.part === "tps" && !m.rotation.y && Math.abs(Math.atan2(p.x, p.z)) > 1.66) continue;
          return { part: m.userData.part, point: x.point };
        }
        return null;
      },
    };
    model.setMaterial(kit.mem.mat); place();
    return model;
  }

  window.ShipModel = { load, hall, unpack, surface, uniforms, SKINS };
})();
