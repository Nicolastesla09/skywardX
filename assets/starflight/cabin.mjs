// SKY-243: the cockpit, an observation deck one flies. A metre-scale camera of its own keeps it steady when the sky
// outside changes scale. The model, its placards and its baked light come from tools/models/starflight/cockpit.py and
// are fetched after the first picture; until then the window is simply clear.
//
// cockpit() -> { ready, draw(renderer, aspect, look, thrust, warp, seat, light), display(...), screens, controls(), hit(), hover() }
//   light = { sun: unit vector in ship axes towards the Sun, sunK: 0..1, planet: { dir, color: [r,g,b] 0..1, k } }
//   screens.left|centre|right = { canvas, ctx, width, height, scale, rect, dirty() }: draw in width x height CSS pixels
//   (the context is already scaled), then call dirty(). A screen that was once dirtied is no longer painted from here.
import { readModel } from "./cockpit/model.mjs";
import { paintSpeed, paintGoal, paintHeading } from "./cockpit/panels.mjs";
import * as S from "./cockpit/shaders.mjs";

const NAMES = { L: "left", C: "centre", R: "right" };
const MAPS = ["front", "left", "right", "top", "lamp", "screen"];
const PANES = ["front", "left", "right", "top"];
const HOVER = { speed: 24, jump: 25, map: 26, log: 27 };

function tierOf() {
  const q = new URLSearchParams(location.search);
  if (/^[012]$/.test(q.get("tier") || "")) return +q.get("tier");
  if (q.has("low")) return 0;
  if (window.FilmKit?.tier != null) return window.FilmKit.tier;
  const touch = matchMedia("(pointer:coarse)").matches, weak = (navigator.deviceMemory || 8) <= 4 || navigator.hardwareConcurrency <= 4;
  return touch ? (weak ? 0 : 1) : 2;
}

async function bytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Missing " + url);
  return new Uint8Array(await res.arrayBuffer());
}
async function unzip(data) {
  if (data[0] !== 31 || data[1] !== 139) return data;       // a server may have unpacked it already
  if (globalThis.DecompressionStream)
    return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  return window.FilmKit.gunzip(data);
}
function picture(url) {
  return new Promise((ok, no) => {
    const image = new Image();
    image.onload = () => ok(image);
    image.onerror = () => no(new Error("Missing " + url));
    image.src = url;
  });
}

// two relief and grain maps of paint, one of woven cloth, one of brushed metal: made here, the same every time
function detailData(size = 256) {
  let seed = 41;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = (fx, fy) => {
    const g = new Float32Array(fx * fy);
    for (let i = 0; i < g.length; i++) g[i] = random();
    const smooth = t => t * t * (3 - 2 * t);
    return (x, y) => {                                        // x, y in 0..1, periodic
      const px = x * fx, py = y * fy, x0 = Math.floor(px), y0 = Math.floor(py), tx = smooth(px - x0), ty = smooth(py - y0);
      const at = (i, j) => g[((j % fy + fy) % fy) * fx + (i % fx + fx) % fx];
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      return a + (b - a) * ty;
    };
  };
  const out = new Uint8Array(size * size * 4 * 3);
  const make = (layer, height, grain, strength) => {
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = (layer * size * size + y * size + x) * 4;
      const dx = h[y * size + (x + 1) % size] - h[y * size + (x + size - 1) % size];
      const dy = h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x];
      out[i] = Math.max(0, Math.min(255, 128 - dx * strength * 127));
      out[i + 1] = Math.max(0, Math.min(255, 128 - dy * strength * 127));
      out[i + 2] = Math.max(0, Math.min(255, grain(x / size, y / size) * 255));
      out[i + 3] = 255;
    }
  };
  const p1 = noise(48, 48), p2 = noise(96, 96), g1 = noise(5, 5), g2 = noise(13, 13), g3 = noise(41, 41);
  const grain = (x, y) => .5 + (g1(x, y) - .5) * .55 + (g2(x, y) - .5) * .35 + (g3(x, y) - .5) * .3;
  make(0, (x, y) => p1(x, y) * .7 + p2(x, y) * .3, grain, .55);
  const threads = 48, w1 = noise(64, 64);
  make(1, (x, y) => {
    const i = Math.floor(x * threads), j = Math.floor(y * threads), fx = x * threads - i, fy = y * threads - j;
    return (i + j) % 2 ? Math.sin(Math.PI * fx) * .8 + w1(x, y) * .3 : Math.sin(Math.PI * fy) * .8 + w1(y, x) * .3;
  }, grain, .75);
  const b1 = noise(6, 128), b2 = noise(12, 64);
  make(2, (x, y) => b1(x, y) * .7 + b2(x, y) * .3, (x, y) => .5 + (b1(x, y) - .5) * .5 + (g2(x, y) - .5) * .5, .35);
  return out;
}

export function cockpit() {
  const T = window.THREE;
  const tier = tierOf();
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const lang = () => (document.documentElement.lang || "vi").startsWith("vi");

  /* ---- the displays exist from the start: the trip may draw before the model has arrived ---- */
  const screens = {}, units = {};
  for (const [key, name] of Object.entries(NAMES)) {
    const canvas = document.createElement("canvas");
    canvas.width = 320; canvas.height = 200;
    const texture = new T.CanvasTexture(canvas);
    texture.anisotropy = 8;
    const screen = screens[name] = {
      canvas, ctx: canvas.getContext("2d"), width: 320, height: 200, scale: 1, rect: { x: 0, y: 0, width: 0, height: 0 }, owned: false,
      dirty() { screen.owned = true; texture.needsUpdate = true; }
    };
    units[key] = { screen, texture };
  }

  let state = null, painted = -1;
  function paint() {
    if (!state) return;
    for (const [name, draw] of [["left", paintSpeed], ["centre", paintGoal], ["right", paintHeading]]) {
      const s = screens[name];
      if (s.owned) continue;
      s.ctx.setTransform(s.scale, 0, 0, s.scale, 0, 0);
      draw(s.ctx, s.width, s.height, state, lang());
      units[{ left: "L", centre: "C", right: "R" }[name]].texture.needsUpdate = true;
    }
  }
  function display(t, ship, range, speed, label, launch = null, word = "") {
    if (t >= painted && t - painted < .11) return;
    painted = t;
    const value = launch ? launch.wind : Math.min(1, ship.velocity.length() / Math.max(1e-12, ship.position.distanceTo(ship.closest().pos)));
    const forward = new T.Vector3(0, 0, -1).applyQuaternion(ship.orientation);
    const course = ship.course, vi = lang();
    state = {
      speed, range, label, value: Math.max(0, Math.min(1, value || 0)), craft: launch ? "Elytra" : ship.craft.name,
      word: launch ? launch.q.toFixed(1) + " kPa" : word,
      bearing: launch ? launch.pitch : Math.atan2(forward.x, -forward.z) * 180 / Math.PI,
      course: !!course,
      share: course?.length ? Math.max(0, Math.min(1, course.state.x / course.length)) : null,
      from: course ? course.origin.name[vi ? "vi" : "en"] : (vi ? "Tàu" : "Ship"),
      to: course ? course.target.name[vi ? "vi" : "en"] : label
    };
    paint();
  }

  /* ---- the moving things ---- */
  const want = { speed: 0, armed: false, charge: 0 }, have = { speed: 0, armed: 0, charge: 0 };
  function controls({ speed = want.speed, armed = want.armed, charge = want.charge } = {}) {
    want.speed = Math.max(0, Math.min(1, speed)); want.armed = !!armed; want.charge = Math.max(0, Math.min(1, charge));
  }
  let hovered = 0;
  function hover(name) { hovered = HOVER[name] || 0; }

  /* ---- loading ---- */
  let loading = null, ready = false, built = null;
  async function load(renderer) {
    const url = name => new URL("./cockpit/" + name, import.meta.url).href;
    const light = tier === 2 ? "" : "-lo";
    const [model, labels, ...maps] = await Promise.all([
      bytes(url("cockpit" + light + ".skc")).then(unzip).then(data => readModel(data.buffer)),
      picture(url("labels.webp")),
      ...MAPS.map(name => picture(url("lm" + light + "-" + name + ".webp")))
    ]);
    built = assemble(renderer, model, labels, maps);
    ready = true;
  }

  function lightTexture(three, size) {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = size;
    const g = sheet.getContext("2d", { willReadFrequently: true });
    const data = new Uint8Array(size * size * 4).fill(255);
    three.forEach((image, c) => {
      g.drawImage(image, 0, 0, size, size);
      const px = g.getImageData(0, 0, size, size).data;
      for (let y = 0; y < size; y++) {
        const from = (size - 1 - y) * size * 4, to = y * size * 4;     // the sheet's first row is v = 1
        for (let x = 0; x < size * 4; x += 4) data[to + x + c] = px[from + x];
      }
    });
    const t = new T.DataTexture(data, size, size, T.RGBAFormat);
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }

  function assemble(renderer, model, labelImage, maps) {
    const { head, meshes } = model;
    const size = maps[0].naturalWidth;
    const lm1 = lightTexture(maps.slice(0, 3), size), lm2 = lightTexture(maps.slice(3), size);
    const labels = new T.Texture(labelImage);
    labels.flipY = false; labels.anisotropy = 8; labels.needsUpdate = true;
    const detail = new T.DataArrayTexture(detailData(), 256, 256, 3);
    detail.wrapS = detail.wrapT = T.RepeatWrapping; detail.magFilter = T.LinearFilter; detail.minFilter = T.LinearMipmapLinearFilter;
    detail.generateMipmaps = true; detail.anisotropy = 4; detail.needsUpdate = true;

    const scale = k => head.scales[k];
    const vecs = n => Array.from({ length: n }, () => new T.Vector3());
    const pad = (list, n) => list.concat(Array.from({ length: n - list.length }, () => new T.Vector4()));

    /* the openings, in their own planes */
    const panes = PANES.map(name => head.panes.find(p => p.name === name));
    const edges = [];
    for (const p of panes) {
      const pts = [0, 1, 2, 3].map(i => new T.Vector2(p.corners[2 * i], p.corners[2 * i + 1]));
      const found = pts.map((a, i) => {
        const b = pts[(i + 1) % 4], e = b.clone().sub(a).normalize(), n = new T.Vector2(e.y, -e.x);
        return new T.Vector3(n.x, n.y, n.dot(a));
      });
      const pick = score => found.slice().sort((a, b) => score(b) - score(a))[0];
      edges.push(pick(n => -n.y), pick(n => n.x), pick(n => n.y), pick(n => -n.x));
    }
    const lamps = head.lamps.slice(0, S.LAMPS);
    while (lamps.length < S.LAMPS) lamps.push({ p: [0, 2, 0], n: [0, -1, 0], w: .01, h: .01, power: 0 });

    const shadows = tier > 0;
    const shared = {
      uLm1: { value: lm1 }, uLm2: { value: lm2 }, uLabels: { value: labels }, uDetail: { value: detail },
      uScale1: { value: new T.Vector3(scale("front"), scale("left"), scale("right")) },
      uScale2: { value: new T.Vector3(scale("top"), scale("lamp"), scale("screen")) },
      uSky: { value: vecs(4) }, uBounce: { value: new T.Vector3() }, uBounceW: { value: new T.Vector4() },
      uLampCol: { value: new T.Vector3() }, uGlow: { value: new T.Vector3() }, uScreenCol: { value: new T.Vector3() }, uAmbient: { value: new T.Vector3() },
      uSunDir: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Vector3() },
      uMatC: { value: pad(head.mats.map(m => new T.Vector4(...m.c, m.r)), S.MATS_MAX) },
      uMatP: { value: pad(head.mats.map(m => new T.Vector4(m.m, m.d, m.s, 0)), S.MATS_MAX) },
      uLed: { value: new Array(S.LEDS).fill(0) }, uHover: { value: 0 }, uBack: { value: .13 }, uTime: { value: 0 },
      uLampP: { value: lamps.map(l => new T.Vector3(...l.p)) }, uLampN: { value: lamps.map(l => new T.Vector3(...l.n)) },
      uLampS: { value: lamps.map(l => l.w * l.h * (l.power ? 1 : 0)) },
      uPaneO: { value: panes.map(p => new T.Vector3(...p.O)) }, uPaneR: { value: panes.map(p => new T.Vector3(...p.r)) },
      uPaneU: { value: panes.map(p => new T.Vector3(...p.u)) }, uPaneN: { value: panes.map(p => new T.Vector3(...p.n)) },
      uEdge: { value: edges }, uPaneRad: { value: panes.map(p => p.radius) },
      uShadow: { value: null }, uShadowMat: { value: new T.Matrix4() }, uShadowTexel: { value: 1 }
    };
    const shader = (vertexShader, fragmentShader, uniforms, more = {}) =>
      new T.RawShaderMaterial(Object.assign({ glslVersion: T.GLSL3, vertexShader, fragmentShader, uniforms }, more));
    const defines = shadows ? { SHADOWS: 1 } : {};
    const solidMat = shader(S.VERT, S.FRAG, shared, { defines, side: T.DoubleSide });
    const decalMat = shader(S.VERT, S.FRAG, shared, { defines: { ...defines, DECAL: 1 }, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });

    const scene = new T.Scene(), root = new T.Group();
    scene.add(root);
    const casters = [], others = [];
    let triangles = 0;
    function holder(name) {
      const data = meshes[name], group = new T.Group();
      const attributes = {
        position: new T.BufferAttribute(data.position, 3), normal: new T.BufferAttribute(data.normal, 3, true),
        uv1: new T.BufferAttribute(data.uv1, 2, true), uv0: new T.BufferAttribute(data.uv0, 2, true), attr: new T.BufferAttribute(data.attr, 3)
      };
      for (const [first, count, material, list] of [[0, data.solid, solidMat, casters], [data.solid, data.tris - data.solid, decalMat, others]]) {
        if (!count) continue;
        const geometry = new T.BufferGeometry();
        for (const [id, a] of Object.entries(attributes)) geometry.setAttribute(id, a);
        geometry.setIndex(new T.BufferAttribute(data.index.subarray(first * 3, (first + count) * 3), 1));
        const mesh = new T.Mesh(geometry, material);
        mesh.frustumCulled = false;
        group.add(mesh);
        list.push(mesh);
      }
      triangles += data.tris;
      return group;
    }
    root.add(holder("main"));

    const basis = R => new T.Matrix4().makeBasis(new T.Vector3(R[0], R[3], R[6]), new T.Vector3(R[1], R[4], R[7]), new T.Vector3(R[2], R[5], R[8]));

    /* the display units with their glass */
    const unitParts = {};
    for (const key of ["L", "C", "R"]) {
      const info = head.units[key], group = holder("unit" + key);
      const uniforms = { uMap: { value: units[key].texture }, uExpo: { value: .82 }, uDim: { value: 1 }, uHot: { value: 0 },
        uSunDir: shared.uSunDir, uSunCol: shared.uSunCol, uPlanet: { value: new T.Vector3() } };
      const glass = new T.Mesh(new T.PlaneGeometry(info.w, info.h), shader(S.SCREEN_VERT, S.SCREEN_FRAG, uniforms));
      glass.position.z = .0012;
      group.add(glass);
      others.push(glass);
      root.add(group);
      const home = { position: new T.Vector3(...info.pos), quaternion: new T.Quaternion().setFromRotationMatrix(basis(info.R)) };
      unitParts[key] = { group, info, uniforms, home };
    }

    /* lever, guard, handle: each turns or slides about its own place */
    const moving = {};
    for (const [name, info] of Object.entries(head.parts)) {
      const place = new T.Group(), turn = new T.Group();
      place.position.set(...info.pos);
      place.quaternion.setFromRotationMatrix(basis(info.R));
      turn.add(holder(name));
      place.add(turn);
      root.add(place);
      moving[name] = { turn, info };
    }

    /* soft light round the lamps */
    const spots = [];
    for (const l of head.lamps) {
      const long = l.w > l.h * 2 || l.h > l.w * 2, n = long ? 5 : 1;
      for (let i = 0; i < n; i++) {
        const along = long ? (i / (n - 1) - .5) * Math.max(l.w, l.h) * .85 : 0;
        const at = new T.Vector3(...l.p);
        if (Math.abs(l.n[1]) > .9) at.z += along; else at.z += along;
        spots.push([at, long ? Math.max(l.w, l.h) * .16 : Math.max(l.w, l.h) * .55]);
      }
    }
    const glow = new T.BufferGeometry(), gp = [], gu = [], gs = [], gi = [];
    spots.forEach(([p, s], i) => {
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { gp.push(p.x, p.y, p.z); gu.push(u, v); gs.push(s); }
      gi.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    glow.setAttribute("position", new T.Float32BufferAttribute(gp, 3));
    glow.setAttribute("uv", new T.Float32BufferAttribute(gu, 2));
    glow.setAttribute("size", new T.Float32BufferAttribute(gs, 1));
    glow.setIndex(gi);
    const glows = new T.Mesh(glow, shader(S.GLOW_VERT, S.GLOW_FRAG, { uLampCol: shared.uGlow },
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    glows.frustumCulled = false;
    root.add(glows);
    others.push(glows);

    /* the panes, drawn onto the finished picture */
    const glassScene = new T.Scene(), glassRoot = new T.Group();
    glassScene.add(glassRoot);
    const screenO = vecs(3), screenR = vecs(3), screenU = vecs(3);
    const glassShared = {
      uSunDir: shared.uSunDir, uSunCol: shared.uSunCol, uLampCol: shared.uGlow, uDetail: shared.uDetail, uCover: { value: null },
      uRes: { value: new T.Vector2() }, uMap0: { value: units.L.texture }, uMap1: { value: units.C.texture }, uMap2: { value: units.R.texture },
      uScrO: { value: screenO }, uScrR: { value: screenR }, uScrU: { value: screenU }, uDim: { value: 1 },
      uLampP: shared.uLampP, uLampS: shared.uLampS, uLampH: { value: lamps.map(l => new T.Vector2(Math.max(.02, l.w / 2), Math.max(.012, l.h / 2))) }
    };
    const glasses = panes.map((p, i) => {
      const O = new T.Vector3(...p.O), r = new T.Vector3(...p.r), u = new T.Vector3(...p.u), n = new T.Vector3(...p.n);
      const loop = [];
      for (let k = 0; k < p.loop.length; k += 2) loop.push(new T.Vector2(p.loop[k], p.loop[k + 1]));
      const mid = loop.reduce((a, q) => a.add(q), new T.Vector2()).divideScalar(loop.length);
      const inner = loop.map(q => q.clone().add(mid.clone().sub(q).setLength(.018)));
      const points = [], uv = [], index = [], count = loop.length;
      const put = (q, edge) => { const at = O.clone().addScaledVector(r, q.x).addScaledVector(u, q.y); points.push(at.x, at.y, at.z); uv.push(edge, 0); };
      loop.forEach(q => put(q, 0));
      inner.forEach(q => put(q, 1));
      put(mid, 1);
      for (let k = 0; k < count; k++) {
        const j = (k + 1) % count;
        index.push(k, j, count + j, k, count + j, count + k, count + k, count + j, 2 * count);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.setIndex(index);
      const uniforms = { ...glassShared, uN: { value: n }, uR: { value: r }, uU: { value: u }, uSkyHere: { value: shared.uSky.value[i] } };
      const mesh = new T.Mesh(geometry, shader(S.GLASS_VERT, S.GLASS_FRAG, uniforms,
        { transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor,
          blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }));
      mesh.frustumCulled = false;
      glassRoot.add(mesh);
      return mesh;
    });

    /* composite */
    const flat = new T.Camera(), full = new T.BufferGeometry();
    full.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const end = { uPic: { value: null }, uExpo: { value: .82 }, uAsp: { value: 1 } };
    const endScene = new T.Scene();
    const endMesh = new T.Mesh(full, shader(S.FULL_VERT, S.FULL_FRAG, end, { depthTest: false, depthWrite: false, transparent: true,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
    endMesh.frustumCulled = false;
    endScene.add(endMesh);

    /* the Sun's shadow: redrawn only when the Sun or a moving part has moved */
    let shadow = null;
    if (shadows) {
      const side = Math.min(tier === 2 ? 2048 : 1024, renderer.capabilities.maxTextureSize);
      const target = new T.WebGLRenderTarget(side, side, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
      target.depthTexture = new T.DepthTexture(side, side, T.UnsignedIntType);
      const view = new T.OrthographicCamera(-1.75, 1.75, 1.75, -1.75, .5, 7.5);
      const depth = shader(S.DEPTH_VERT, S.DEPTH_FRAG, {}, { side: T.DoubleSide });
      shared.uShadow.value = target.depthTexture;
      shared.uShadowTexel.value = 1 / side;
      shadow = { target, view, depth, sun: new T.Vector3(), moved: 1e9 };
    }

    return { head, shared, scene, root, casters, others, unitParts, moving, glassScene, glassRoot, glassShared, glasses, screenO, screenR, screenU,
      end, endScene, flat, shadow, rt: null, triangles, lamps: head.lamps };
  }

  /* ---- layout: where the eye sits and the displays go, by the shape of the window ---- */
  const cam = new T.PerspectiveCamera(59, 1, .03, 6), rest = new T.PerspectiveCamera(59, 1, .03, 6);
  const eye = new T.Vector3();
  let shape = "", cssW = 0, cssH = 0, dpr = 1;
  const LAYOUT = {
    wide: { fov: 59, eye: [0, 0, 0], units: null },
    short: { fov: 59, eye: [0, -.106, 0], units: { C: [0, -.228, -.70, 1.18], L: [-.343, -.228, -.70, 1.18], R: [.343, -.228, -.70, 1.18] } },
    tall: { fov: 74, eye: [0, -.13, 0], units: { C: [0, -.2275, -.70, .95], L: [-.2195, -.2275, -.70, .685], R: [.2195, -.2275, -.70, .685] } }
  };
  function layout(renderer, aspect) {
    const el = renderer.domElement;
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight, ratio = Math.min(devicePixelRatio || 1, tier === 2 ? 2 : 1.5);
    const kind = aspect < 1 ? "tall" : h < 500 ? "short" : "wide";
    if (kind === shape && w === cssW && h === cssH && ratio === dpr && built.aspect === aspect) return;
    shape = kind; cssW = w; cssH = h; dpr = ratio; built.aspect = aspect;
    const L = LAYOUT[kind];
    eye.set(...L.eye);
    cam.fov = rest.fov = L.fov;
    cam.aspect = rest.aspect = aspect;
    cam.updateProjectionMatrix(); rest.updateProjectionMatrix();
    rest.position.copy(eye); rest.quaternion.identity(); rest.updateMatrixWorld();
    for (const [key, part] of Object.entries(built.unitParts)) {
      const at = L.units?.[key];
      if (at) {
        part.group.position.set(at[0], at[1], at[2]);
        part.group.scale.setScalar(at[3]);
        const look = new T.Matrix4().lookAt(eye, part.group.position, new T.Vector3(0, 1, 0));
        part.group.quaternion.setFromRotationMatrix(look);
      } else {
        part.group.position.copy(part.home.position);
        part.group.quaternion.copy(part.home.quaternion);
        part.group.scale.setScalar(1);
      }
      part.group.updateMatrixWorld(true);
    }
    /* the canvases follow the pixels the displays cover */
    let index = 0;
    for (const [key, part] of Object.entries(built.unitParts)) {
      const { w: sw, h: sh } = part.info, m = part.group.matrixWorld;
      const corner = (x, y) => new T.Vector3(x * sw / 2, y * sh / 2, .0012).applyMatrix4(m);
      const projected = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => corner(x, y).project(rest));
      const xs = projected.map(p => (p.x + 1) / 2 * w), ys = projected.map(p => (1 - p.y) / 2 * h);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const screen = units[key].screen;
      screen.rect = { x: Math.round(x0), y: Math.round(y0), width: Math.round(x1 - x0), height: Math.round(y1 - y0) };
      // the drawing keeps the display's own shape, whatever the slant at which it is seen
      const width = Math.max(64, Math.round(x1 - x0)), height = Math.max(48, Math.round(width * sh / sw));
      const cw = Math.round(width * ratio), ch = Math.round(height * ratio);
      if (screen.canvas.width !== cw || screen.canvas.height !== ch) {
        const old = document.createElement("canvas");
        old.width = screen.canvas.width; old.height = screen.canvas.height;
        old.getContext("2d").drawImage(screen.canvas, 0, 0);
        screen.canvas.width = cw; screen.canvas.height = ch;
        screen.ctx.drawImage(old, 0, 0, cw, ch);
        units[key].texture.dispose();
        units[key].texture.needsUpdate = true;
      }
      screen.width = width; screen.height = height; screen.scale = cw / width;
      screen.ctx.setTransform(screen.scale, 0, 0, screen.scale, 0, 0);
      const o = corner(-1, -1);
      built.screenO[index].copy(o);
      built.screenR[index].copy(corner(1, -1)).sub(o);
      built.screenU[index].copy(corner(-1, 1)).sub(o);
      index++;
    }
    paint();
    if (built.shadow) built.shadow.moved = 1e9;
  }

  /* ---- the light of the moment ---- */
  const sunDir = new T.Vector3(), planetDir = new T.Vector3(), out = new T.Vector3();
  const DEFAULT = { sun: new T.Vector3(-.42, .62, -.66), sunK: 1, planet: { dir: new T.Vector3(0, -.45, -.9), color: [.40, .56, .86], k: .55 } };
  function lightUp(light, warp) {
    const u = built.shared;
    sunDir.copy(light?.sun || DEFAULT.sun).normalize();
    const sunK = light ? Math.max(0, light.sunK ?? 1) : DEFAULT.sunK;
    const planet = light?.planet || DEFAULT.planet;
    planetDir.copy(planet.dir || DEFAULT.planet.dir).normalize();
    const colour = planet.color || DEFAULT.planet.color, k = Math.max(0, planet.k ?? 0);
    // what a planet throws in is far paler than it looks from here: half its colour is taken out
    const linear = colour.map(c => Math.pow(Math.max(0, c), 2.2));
    const grey = .25 * linear[0] + .65 * linear[1] + .10 * linear[2];
    for (let i = 0; i < 3; i++) linear[i] += (grey - linear[i]) * .5;
    u.uSunDir.value.copy(sunDir);
    u.uSunCol.value.set(1, .955, .89).multiplyScalar(4.2 * Math.min(1.4, sunK));
    const bounce = [0, 0, 0, 0];
    built.head.panes.forEach(p => {
      const i = PANES.indexOf(p.name);
      out.set(-p.n[0], -p.n[1], -p.n[2]);
      const facing = Math.pow(Math.max(0, .42 + .58 * planetDir.dot(out)), 1.6) + .04;
      const haze = .025 * sunK * Math.max(0, sunDir.dot(out));
      u.uSky.value[i].set(linear[0], linear[1], linear[2]).multiplyScalar(7.5 * k * facing)
        .add(out.set(.030 + haze * 4, .036 + haze * 4, .055 + haze * 4));
      out.set(-p.n[0], -p.n[1], -p.n[2]);
      bounce[i] = Math.max(0, sunDir.dot(out));
    });
    u.uBounceW.value.set(...bounce);
    u.uBounce.value.set(1, .93, .84).multiplyScalar(.8 * sunK);
    // the lamps are turned down when it is dark outside, so that the eyes keep the stars
    const bright = Math.min(1, k * 1.1 + sunK * .45);
    // Keep the console legible far from a star, without raising the window glare.
    const lamp = 3.1 + 1.3 * bright;
    u.uGlow.value.set(1, .735, .47).multiplyScalar(.55 + .45 * bright);
    u.uLampCol.value.set(1, .735, .47).multiplyScalar(lamp);
    if (warp > 0) {
      u.uLampCol.value.lerp(out.set(.36, .52, 1).multiplyScalar(lamp * 1.9), Math.min(1, warp));
      u.uGlow.value.lerp(out.set(.36, .52, 1), Math.min(1, warp));
    }
    u.uScreenCol.value.set(.20, .36, .50).multiplyScalar(.9);
    u.uAmbient.value.set(.48, .56, .67).multiplyScalar(1 - .955 * bright);
    for (const part of Object.values(built.unitParts)) part.uniforms.uPlanet.value.set(linear[0], linear[1], linear[2]).multiplyScalar(k);
    built.sunK = sunK;
  }

  /* ---- a frame ---- */
  const euler = new T.Euler(0, 0, 0, "YXZ"), size = new T.Vector2(), clear = new T.Color();
  let then = 0;
  function animate(dt) {
    const k = 1 - Math.exp(-7 * dt);
    const before = have.speed + have.armed + have.charge;
    have.speed += (want.speed - have.speed) * k;
    have.armed += ((want.armed ? 1 : 0) - have.armed) * k;
    have.charge += (want.charge - have.charge) * k;
    const { lever, guard, handle } = built.moving;
    const deg = Math.PI / 180;
    if (lever) lever.turn.rotation.x = -(have.speed * 2 - 1) * lever.info.swing * deg;
    if (guard) guard.turn.rotation.x = -have.armed * guard.info.swing * deg;
    if (handle) handle.turn.position.z = have.charge * handle.info.pull;
    const led = built.shared.uLed.value;
    for (let i = 0; i < 8; i++) led[1 + i] = .035 + Math.max(0, Math.min(1, have.charge * 8 - i));
    led[9] = .05 + .95 * have.armed;
    led[10] = .45; led[11] = .28; led[12] = 1;
    if (built.shadow) built.shadow.moved += Math.abs(have.speed + have.armed + have.charge - before);
  }

  function castShadow(renderer) {
    const s = built.shadow;
    if (!s || built.sunK <= .002) return;
    if (s.moved < .02 && s.sun.dot(sunDir) > .99998) return;
    s.moved = 0; s.sun.copy(sunDir);
    const centre = out.set(0, -.1, -.35);
    s.view.position.copy(centre).addScaledVector(sunDir, 4);
    s.view.up.set(0, Math.abs(sunDir.y) > .95 ? 0 : 1, Math.abs(sunDir.y) > .95 ? 1 : 0);
    s.view.lookAt(centre);
    s.view.updateMatrixWorld();
    built.shared.uShadowMat.value.multiplyMatrices(s.view.projectionMatrix, s.view.matrixWorldInverse);
    const at = built.root.position.clone();
    built.root.position.set(0, 0, 0);
    for (const m of built.others) m.visible = false;
    built.scene.overrideMaterial = s.depth;
    built.shared.uShadow.value = null;                        // not read while it is written
    renderer.setRenderTarget(s.target);
    renderer.clear();
    renderer.render(built.scene, s.view);
    built.shared.uShadow.value = s.target.depthTexture;
    built.scene.overrideMaterial = null;
    for (const m of built.others) m.visible = true;
    built.root.position.copy(at);
  }

  function draw(renderer, aspect, look, thrust = 0, warp = 0, seat = 1, light = null) {
    if (!loading) {
      // after the first picture
      loading = new Promise(done => setTimeout(done, 0)).then(() => load(renderer)).catch(error => console.warn("cockpit", error));
    }
    if (!ready) return;
    const now = performance.now() / 1000, dt = Math.min(.1, Math.max(0, now - then));
    then = now;
    layout(renderer, aspect);
    lightUp(light, warp);
    animate(dt);
    built.shared.uHover.value = hovered;
    built.shared.uTime.value = now % 1000;
    built.unitParts.L.uniforms.uHot.value = hovered === 24 ? 1 : 0;
    built.unitParts.C.uniforms.uHot.value = hovered === 26 ? 1 : 0;

    euler.setFromQuaternion(look, "YXZ");
    euler.y = Math.max(-.7854, Math.min(.7854, euler.y));
    euler.x = Math.max(-.454, Math.min(.611, euler.x));
    euler.z = Math.max(-.12, Math.min(.12, euler.z));
    cam.quaternion.setFromEuler(euler);
    cam.position.set(eye.x, eye.y + .1 * (1 - seat), eye.z + .46 * (1 - seat));
    cam.updateMatrixWorld();

    // the ship shudders in a jump, never more than 4 mm, and not for those who asked for stillness
    const still = calm.matches ? 0 : Math.min(1, warp);
    built.root.position.set(Math.sin(now * 71) * .0016 * still + Math.sin(now * 43) * .0009 * still,
      Math.sin(now * 57 + 1) * .0018 * still, -thrust * (calm.matches ? 0 : .004));
    built.glassRoot.position.copy(built.root.position);

    const was = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    renderer.autoClear = false;
    renderer.setClearColor(0, 0);
    castShadow(renderer);

    if (was) size.set(was.width, was.height); else renderer.getDrawingBufferSize(size);
    if (!built.rt || built.rt.width !== size.x || built.rt.height !== size.y) {
      built.rt?.dispose();
      built.rt = new T.WebGLRenderTarget(size.x, size.y, { type: T.HalfFloatType, samples: tier === 0 ? 2 : 4 });
    }
    renderer.setRenderTarget(built.rt);
    renderer.clear();
    renderer.render(built.scene, cam);

    renderer.setRenderTarget(was);
    built.end.uPic.value = built.rt.texture;
    built.end.uAsp.value = aspect;
    renderer.render(built.endScene, built.flat);
    built.glassShared.uCover.value = built.rt.texture;
    built.glassShared.uRes.value.copy(size);
    renderer.render(built.glassScene, cam);

    renderer.setClearColor(clear, alpha);
    renderer.autoClear = auto;
  }

  /* ---- what is under the finger ---- */
  const origin = new T.Vector3(), dir = new T.Vector3();
  // ray against a box given by centre, three axes and half sizes; distance or Infinity
  function against(c, axes, half) {
    let near = 0, far = Infinity;
    for (let i = 0; i < 3; i++) {
      const o = (origin.x - c.x) * axes[i].x + (origin.y - c.y) * axes[i].y + (origin.z - c.z) * axes[i].z;
      const d = dir.dot(axes[i]);
      if (Math.abs(d) < 1e-9) { if (Math.abs(o) > half[i]) return Infinity; continue; }
      const a = (-half[i] - o) / d, b = (half[i] - o) / d;
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
      if (near > far) return Infinity;
    }
    return near;
  }
  function hit(x, y) {
    if (!ready || !shape) return null;
    origin.copy(cam.position);
    dir.set(x, y, .5).unproject(cam).sub(origin).normalize();
    let best = null, at = Infinity;
    const test = (name, c, axes, half) => { const t = against(c, axes, half); if (t < at) { at = t; best = name; } };
    for (const [id, box] of Object.entries(built.head.hit)) {
      const name = id === "mapKey" ? "map" : id === "logKey" ? "log" : id;
      test(name, new T.Vector3(...box.c), [new T.Vector3(...box.r), new T.Vector3(...box.u), new T.Vector3(...box.n)], box.half);
    }
    // where the small "log" key stands behind the moved displays (phones), the right display answers for it
    for (const [key, name] of [["L", "speed"], ["C", "map"], ["R", shape === "wide" ? null : "log"]]) {
      if (!name) continue;
      const part = built.unitParts[key], m = part.group.matrixWorld, s = part.group.scale.x;
      const axes = [0, 1, 2].map(i => new T.Vector3().setFromMatrixColumn(m, i).normalize());
      test(name, part.group.position, axes, [part.info.w / 2 * s, part.info.h / 2 * s, .006]);
    }
    return best;
  }

  return {
    get ready() { return ready; },
    get loading() { return loading; },
    get info() { return built && { tier, triangles: built.triangles, layout: shape }; },
    screens, draw, display, controls, hit, hover
  };
}
