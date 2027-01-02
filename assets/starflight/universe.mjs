// SKY-230. What is seen through the glass. heavens.mjs draws the far sky (stars, Milky Way, galaxies, cosmic
// background), worlds.mjs the near things; here they meet one camera. view "true" shows what the ship would see at
// its speed (aberration, Doppler shift); "plain" leaves relativity out of the picture.
import { Heavens, flight, smoothstep } from "./heavens.mjs";
import { frameBudget } from "./frame-budget.mjs";
import { Worlds } from "./worlds.mjs";

const T = window.THREE, K = window.FilmKit;

// Scripts this picture needs that the page may not have loaded yet.
function need(global, src) {
  if (global()) return Promise.resolve();
  return new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = src; s.onload = () => ok(); s.onerror = () => no(Error("No script " + src));
    document.head.append(s);
  });
}

export async function universe(canvas, ship, low, warn) {
  await Promise.all([
    need(() => K.map, "./assets/films/hd.js"),
    need(() => window.SkyPhysicsCore, "./assets/physics-core.js"),
    need(() => window.SkyBlackHoleShaders, "./assets/blackhole-shaders.js"),
    need(() => window.SkyNebulaSoul, "./assets/nebula/soul.js")
  ]);
  if (low && K.tier > 1) K.tier = 1;
  const film = new K.Camera(canvas, low);
  const { cam, r } = film;
  if (!r.capabilities.isWebGL2) throw Error("WebGL2");
  r.info.autoReset = false;
  const tier = K.tier ?? (low ? 0 : 2);

  const pending = new Set();
  let drawn = 0;
  const track = promise => {
    pending.add(promise);
    promise.catch(warn).finally(() => pending.delete(promise));
  };
  const heavens = new Heavens({ T, K, r, tier, map: window.SkyCosmicMap, list: ship.list, track });
  const worlds = new Worlds({ T, K, r, tier, list: ship.list, rel: heavens.rel, astronomy: window.Astronomy, nearStars: window.SkyNearStarsHYG, track, warn });
  track(heavens.load(ship.list));
  const scene = { back: heavens.scene, front: worlds.scene, gas: null, bloom: .085, expo: 1 };

  /* ---- the nebula one can fly into ---- */
  const cloud = window.NebulaCloud && new window.NebulaCloud.Cloud(tier === 0);
  const veil = { uPic: { value: null }, uFade: { value: 1 } }, veilScene = new T.Scene();
  veilScene.add(K.full(K.mat({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor, uniforms: veil, vertexShader: K.FULL,
    fragmentShader: "in vec2 v; out vec4 o; uniform sampler2D uPic; uniform float uFade; void main(){ vec2 s = .8 / vec2(textureSize(uPic, 0)); o = .25 * (texture(uPic, v + s) + texture(uPic, v - s) + texture(uPic, v + vec2(s.x, -s.y)) + texture(uPic, v - vec2(s.x, -s.y))); float l = max(o.r, max(o.g, o.b)); o.rgb *= mix(.42, 1.22, smoothstep(0., .5, l)); o *= uFade; }" })));
  const gas = cloud && {
    on: true, over: veilScene,
    draw(renderer, camera, target, t) { cloud.draw(renderer, camera, target, t); veil.uPic.value = cloud.lay.uPic.value; }
  };
  let loaded = null, loading = null, stars = null, failed = null, soulNeb = null;
  function prepare(body) {
    if (body === loaded || body === loading || body === failed) return;
    loading = body;
    track((async () => {
      try {
        const SA = window.SkyNebulaSoul;
        if (SA && SA.hasSoul(body.id)) {
          const sd = await SA.loadSoulData(body.id, { base: "./assets/nebula/soul/" });
          if (loading !== body) return;
          if (soulNeb) { worlds.scene.remove(soulNeb.group); soulNeb.dispose(); soulNeb = null; }
          if (stars) { worlds.scene.remove(stars); stars.geometry.dispose(); stars.material.dispose(); stars = null; }
          soulNeb = SA.createSoulObject(T, sd, { low: tier === 0 });
          soulNeb.group.renderOrder = 1;
          worlds.scene.add(soulNeb.group);
          loaded = body;
          return;
        }
        const image = new Image();
        image.src = "./assets/dso/" + body.id + "-m.webp";
        await image.decode();
        if (loading !== body) return;
        if (soulNeb) { worlds.scene.remove(soulNeb.group); soulNeb.dispose(); soulNeb = null; }
        const block = cloud.build(r, image, body.cloud);
        if (stars) { worlds.scene.remove(stars); stars.geometry.dispose(); stars.material.dispose(); }
        stars = window.NebulaCloud.stars(cloud, block, body.cloud);
        stars.renderOrder = 1;
        worlds.scene.add(stars);
        cloud.fresh = true;
        loaded = body;
      } catch (error) {
        if (loading === body) { failed = body; warn(error); }
      } finally { if (loading === body) loading = null; }
    })());
  }
  const nebulae = ship.list.filter(p => p.type === "gas" && p.cloud);
  function nebula(beta) {
    let body = null, units = Infinity;
    for (const p of nebulae) {
      const u = ship.to(p, offset).length() / p.unit;
      if (u < units) { units = u; body = p; }
    }
    const useSoul = !!(body && window.SkyNebulaSoul && window.SkyNebulaSoul.hasSoul(body.id));
    const fade = (cloud || useSoul) && units < 10 ? smoothstep(10, 5.5, units) * (1 - smoothstep(.2, .5, beta)) : 0;
    if (fade > 0) prepare(body); else failed = null;
    const on = fade > .001 && loaded === body;
    if (useSoul && soulNeb) {
      scene.gas = null;
      soulNeb.group.visible = on;
      if (on) {
        cam.position.copy(ship.to(body, offset)).divideScalar(-body.unit);
        soulNeb.update(performance.now() * 0.001, cam.position, film.H, false, 0.016);
      } else cam.position.set(0, 0, 0);
      return on ? fade : 0;
    }
    scene.gas = on ? gas : null;
    if (on) {
      veil.uFade.value = fade;
      cam.position.copy(ship.to(body, offset)).divideScalar(-body.unit);
    } else cam.position.set(0, 0, 0);
    if (stars) { stars.visible = on; stars.material.uniforms.uPx.value = film.H * fade; }
    return on ? fade : 0;
  }

  /* ---- the sky as Sgr A* bends it: a picture of all directions, taken from the ship ---- */
  let cube = null, cubeCamera = null, cubeAt = new T.Vector3(), cubeTime = -1e9, cubeWaiting = 0;
  function takeCube(time) {
    const size = [256, 384, 640][tier];
    if (!cube) {
      cube = new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
      cubeCamera = new T.CubeCamera(.01, 1e4, cube);
      cubeCamera.updateMatrixWorld(true);
    }
    const hole = worlds.hole, far = ship.to(hole, offset).length();
    if (worlds.cube.value && cubeAt.distanceTo(ship.position) < .02 * far && time - cubeTime < 30 && cubeWaiting === pending.size) return;
    cubeAt.copy(ship.position); cubeTime = time; cubeWaiting = pending.size;
    const rest = flight(null);
    cubeCamera.children.forEach((face, i) => {
      heavens.update(ship, face, rest, 1, size);
      heavens.prepare(face, size, size);
      r.setRenderTarget(cube, i); r.clear(); r.render(heavens.scene, face);
    });
    r.setRenderTarget(null);
    worlds.cube.value = cube.texture;
  }

  const budget = frameBudget();
  const maxPixels = film.px;
  let prior = 0;
  function resize() {
    film.px = budget.limited ? Math.min(maxPixels, 180000) : maxPixels;
    film.size(innerWidth, innerHeight, devicePixelRatio || 1);
    // Keep cockpit instruments sharp even if the expensive HDR sky is downsampled.
    // Limit the final pass on large displays to avoid undoing the mobile budget.
    const crisp = Math.min(1, Math.sqrt((budget.limited ? 360000 : 1000000) / (innerWidth * innerHeight)));
    if (film.W < innerWidth * crisp) r.setSize(Math.round(innerWidth * crisp), Math.round(innerHeight * crisp), false);
  }
  resize();

  const offset = new T.Vector3();
  let cover = 0, override = null, held = null;
  const api = { film, draw, resize, ready, view: "true", worlds, tier, low: null,
    yieldTerrain: () => budget.yieldTerrain(api.low, performance.now()) };

  // SKY-245: the jump's charge runs the sky's own relativity for a few seconds: a share of the speed of light and a
  // heading; 0 gives the sky back to the ship's true motion.
  api.boost = (beta, dir) => { override = beta > 0 ? { beta, gamma: 1 / Math.sqrt((1 - beta) * (1 + beta)), dir: dir.clone() } : null; };

  function draw(time, wide = 0, look, date) {
    // The normal quality guard takes 30 frames. At a few frames per second the
    // terrain worker would wait seconds just to hand over each group of tiles.
    const now = performance.now();
    if (!film.fixed && !held && prior && budget.sample((now - prior) / 1000)) resize();
    prior = now;
    r.info.reset();
    if (held) { look = held.look; wide = 0; time = held.time ?? time; }
    const motion = api.view === "true" ? override || ship.motion() : null;
    const f = flight(motion);
    cam.quaternion.copy(ship.orientation);
    if (look) cam.quaternion.multiply(look);
    cam.fov = (innerWidth < innerHeight ? 79 : 59) + wide;
    cam.near = .003; cam.far = 35000;
    cam.updateProjectionMatrix();
    // SKY-240: in low orbit the ship lends its place and heading to the picture, and takes them back after it
    const low = api.low, ms = held?.date ?? date ?? Date.now();
    if (low?.on) {
      low.borrow(ms, cam.fov);
      cam.quaternion.copy(ship.orientation);
      if (look) cam.quaternion.multiply(look);
    }
    const fade = nebula(f.beta);
    cam.updateMatrixWorld();
    const light = 1 / (1 + 2.8 * cover);
    cover = worlds.update(ship, cam, f, film.W, film.H, ms, time);
    if (low?.on) { low.draw(cam); cover = low.cover ?? cover; }
    if (worlds.holeWeight > .002) takeCube(time);
    heavens.update(ship, cam, f, 1 / (1 + 2.8 * cover), film.H);
    heavens.prepare(cam, film.W, film.H);
    along();
    scene.expo = (1 + .12 * fade) * (low?.on ? low.expo : 1);
    // the ground moves under a camera that the gathering believes to be still: gathered frames would smear it
    if (low?.on) film.reset();
    film.draw(scene, time);
    low?.giveBack();
    drawn++;
    return light;
  }

  // SKY-241: on a voyage the stars of the places ahead are fetched before the ship is there.
  let road = null, asked = 0;
  function along() {
    const c = ship.course, now = performance.now();
    if (!c) { if (road !== null) { road = null; heavens.field.ahead([]); } return; }
    if (c.began === road && now - asked < 15000) return;
    road = c.began; asked = now;
    heavens.field.ahead([.15, .4, .7, 1].map(f => offset.copy(c.end).sub(ship.position).multiplyScalar(f).add(ship.position).clone())
      .filter(p => p.length() > 60 && p.length() < 12000));
  }

  // Resolves when what `place` needs has arrived and been drawn (tests and pictures).
  function ready(place) {
    const from = drawn;
    let still = 0;
    return new Promise(done => {
      const look = () => {
        still = drawn > from + 1 && !pending.size && heavens.field.settled() && (!place?.cloud || loaded === place || failed === place) ? still + 1 : 0;
        if (still > 2) done(); else setTimeout(look, 60);
      };
      look();
    });
  }

  // For the Starflight launch from the Pacific, which lights its own planet.
  let ground = null;
  Object.defineProperty(api, "earth", {
    get() {
      const load = name => ({ value: new T.TextureLoader().load("./assets/planets/earth_" + name + ".webp") });
      return ground ||= { day: load("day_2k"), weather: load("clouds") };
    }
  });

  if (new URLSearchParams(location.search).get("debug") === "1") hook();
  // A handle for pictures and tests, only with ?debug=1: put the ship anywhere, give it any speed.
  function hook() {
    const byId = id => ship.list.find(p => p.id === id);
    window.__voyageSky = {
      tune: heavens,
      ids: ship.list.map(p => p.id),
      place: id => { const p = byId(id); return p && { id, catId: p.catId, type: p.type, pos: p.pos.toArray(), unit: p.unit }; },
      // o: {id | at:[x,y,z], dist (units from the place), from:[x,y,z] (direction from the place to the ship),
      //     aim:[x,y,z] | aimId, yaw, pitch (radians), beta, view, time, date}
      async set(o = {}) {
        const p = o.id ? byId(o.id) : null;
        ship.stop();
        if (p) {
          ship.arrive(p);
          if (o.from || o.dist) {
            const from = o.from ? new T.Vector3(...o.from).normalize() : ship.local.clone().normalize();
            const d = o.dist ? o.dist * p.unit : ship.local.length();
            ship.local.copy(from.multiplyScalar(d));
            ship.sync();
          }
        }
        if (o.at) { ship.position.set(...o.at); ship.sync(); }
        const aim = o.aimId ? ship.to(byId(o.aimId)) : o.aim ? new T.Vector3(...o.aim) : p ? ship.to(p) : null;
        if (aim && aim.lengthSq() > 0) ship.orientation.setFromRotationMatrix(new T.Matrix4().lookAt(new T.Vector3(), aim, new T.Vector3(0, 1, 0)));
        const look = new T.Quaternion().setFromEuler(new T.Euler(o.pitch || 0, o.yaw || 0, 0, "YXZ"));
        held = { look, time: o.time ?? 7, date: o.date };
        const beta = o.gamma ? Math.sqrt(1 - 1 / (o.gamma * o.gamma)) : o.beta || 0;
        heavens.force = o.photo;
        override = beta ? { beta, gamma: o.gamma || 1 / Math.sqrt(1 - beta * beta), dir: new T.Vector3(0, 0, -1).applyQuaternion(ship.orientation) } : null;
        api.view = o.view || "true";
      },
      release() { held = null; override = null; },
      ready: id => ready(byId(id)),
      // one picture now: its mean brightness (0..1, display values) and what it cost
      frame({ picture = false, settle = 1 } = {}) {
        for (let i = 0; i < settle; i++) draw(held?.time ?? 7, 0, held?.look);
        const gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
        r.setRenderTarget(null);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += .299 * px[i] + .587 * px[i + 1] + .114 * px[i + 2];
        return { mean: sum / (w * h) / 255, calls: r.info.render.calls, triangles: r.info.render.triangles, points: r.info.render.points,
          textures: r.info.memory.textures, geometries: r.info.memory.geometries, width: w, height: h, tier,
          picture: picture ? r.domElement.toDataURL("image/png") : null };
      }
    };
  }
  return api;
}
