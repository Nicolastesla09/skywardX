// SKY-241. The measured stars far from the Sun: Gaia DR3, baked into an octree by tools/build-gaia-stars.py
// (assets/stars/gaia/). A node holds the brightest stars of its cube, its children the fainter ones, so a node is
// asked for only when its brightest star could be seen from the ship. The HYG catalogue of heavens.mjs stays the base:
// these are the stars it does not hold, drawn with the same law. The pure parts are tested in tests/gaia-stars.test.mjs.

export const ROOT = "assets/stars/gaia/";
// By device class: a node is wanted when its brightest star reaches the first magnitude, or its 40th brightest the
// second. With the second the faint dust is complete to the same degree in every direction (over 95 % of what is drawn).
export const LIMIT = [[7.5, 8.4], [8, 9.1], [8, 9.1]];
export const LOADED = [600000, 1200000, 1200000];  // stars held in memory (8 bytes each)
export const CEILING = [180000, 520000, 700000];   // stars drawn: past it the faintest seen from the ship go first
export const BYTES = 8;                       // one star: 3 x u16 place in the cube, u8 (M + 10) * 10, u8 (B-V + .5) * 100
const TEN_PC = 32.6156;                       // light-years

export const apparent = (M, ly) => M + 5 * Math.log10(Math.max(ly, 1e-3) / TEN_PC);

// the cube of the node with this path of octants (bit 0: +x, bit 1: +y, bit 2: +z)
export function cube(path, side) {
  let x = 0, y = 0, z = 0, half = side / 2;
  for (const c of path) {
    const o = +c; half /= 2;
    x += o & 1 ? half : -half; y += o & 2 ? half : -half; z += o & 4 ? half : -half;
  }
  return { x, y, z, half };
}

export function readIndex(json) {
  if (json?.version !== 1 || !(json.side > 0) || !Array.isArray(json.nodes)) throw Error("Not a star index");
  const nodes = new Map();
  for (const [path, count, M, many] of json.nodes) {
    if (!/^[0-7]*$/.test(path) || !(count > 0 && count < 1e5) || !Number.isFinite(M) || !Number.isFinite(many)) throw Error("Bad star node");
    nodes.set(path, { path, count, M, many, box: cube(path, json.side), kids: [] });
  }
  for (const n of nodes.values()) if (n.path) {
    const up = nodes.get(n.path.slice(0, -1));
    if (!up) throw Error("Star node without a parent");
    up.kids.push(n);
  }
  if (!nodes.has("")) throw Error("No root node");
  return { side: json.side, stars: json.stars, nodes };
}

// Which nodes could show stars from p, the most telling first, within the ceiling of points.
export function wanted(index, p, { limit = LIMIT[1], points = Infinity } = {}) {
  const [one, many] = limit;
  const found = [], walk = n => {
    const b = n.box, gap = v => Math.max(0, Math.abs(v) - b.half);
    const d = Math.hypot(gap(p.x - b.x), gap(p.y - b.y), gap(p.z - b.z));
    if (d > 0 && apparent(n.M, d) > Math.max(one, many)) return;      // the children are fainter and no nearer
    // for the order only: inside a cube, the typical star of it is some way off
    const off = Math.max(d, b.half * .5), first = apparent(n.M, off);
    if (d === 0 || apparent(n.M, d) <= one || apparent(n.many, d) <= many)
      found.push({ node: n, m: first < 6 ? first - 100 : apparent(n.many, off) });
    n.kids.forEach(walk);
  };
  walk(index.nodes.get(""));
  found.sort((a, b) => a.m - b.m || a.node.path.length - b.node.path.length);
  let sum = 0;
  return found.filter(x => sum + x.node.count <= points && (sum += x.node.count)).map(x => x.node);
}

// A node's file, checked.
export function readNode(buffer, node) {
  if (buffer.byteLength !== node.count * BYTES) throw Error("Star node cut short");
  return new DataView(buffer);
}

// The stars of a node that the camera at p could record (apparent magnitude up to `limit`), as positions
// (light-years, scene axes) and (absolute magnitude, B-V), as parseStars gives them. Only these go to the graphics
// chip. `hide` are places drawn as bodies: {x, y, z} unit direction and d, distance from the Sun. `hist` counts them by apparent magnitude in steps of HIST.step, for the ceiling of points.
export const HIST = { from: 6, step: .1, bins: 60 };
const near2 = new Float64Array(256);                // for each stored M: the square of the distance it reaches
export function pick(view, node, p, limit, hide = [], hist) {
  const pos = new Float32Array(node.count * 3), data = new Float32Array(node.count * 2);
  const { x, y, z, half } = node.box, step = half / 32768;
  for (let k = 0; k < 256; k++) near2[k] = (TEN_PC * 10 ** ((limit - (k / 10 - 10)) / 5)) ** 2;
  hist?.fill(0);
  let n = 0;
  for (let i = 0; i < node.count; i++) {
    const at = i * BYTES, code = view.getUint8(at + 6);
    const px = x - half + (view.getUint16(at, true) + .5) * step, py = y - half + (view.getUint16(at + 2, true) + .5) * step,
      pz = z - half + (view.getUint16(at + 4, true) + .5) * step;
    const r2 = (px - p.x) ** 2 + (py - p.y) ** 2 + (pz - p.z) ** 2;
    if (r2 > near2[code]) continue;
    if (hide.length) {
      const d = Math.hypot(px, py, pz);
      if (hide.some(h => Math.abs(d - h.d) < .1 * h.d && (px * h.x + py * h.y + pz * h.z) / d > .9999999)) continue;   // within 1.5'
    }
    pos[n * 3] = px; pos[n * 3 + 1] = py; pos[n * 3 + 2] = pz;
    data[n * 2] = code / 10 - 10; data[n * 2 + 1] = view.getUint8(at + 7) / 100 - .5;
    if (hist) {
      const m = code / 10 - 10 + 2.5 * Math.log10(Math.max(r2, 1e-6) / (TEN_PC * TEN_PC));
      hist[Math.max(0, Math.min(HIST.bins - 1, Math.floor((m - HIST.from) / HIST.step)))]++;
    }
    n++;
  }
  return { count: n, pos: pos.slice(0, n * 3), data: data.slice(0, n * 2) };
}

// All the stars of a node (tests).
export const parseNode = (buffer, node, hide) => pick(readNode(buffer, node), node, { x: node.box.x, y: node.box.y, z: node.box.z }, 99, hide);

// The faintest magnitude at which the stars of these histograms stay within `ceiling`: one cut for the whole sky,
// so that no direction thins out before another.
export function cutFor(hists, ceiling, faintest) {
  let sum = 0;
  for (let k = 0; k < HIST.bins; k++) {
    for (const h of hists) sum += h[k];
    if (sum > ceiling) return Math.min(faintest, HIST.from + k * HIST.step - .5);
  }
  return faintest;
}

const FADE = 1.2, ASK = 8, AGAIN = 20000;
const BUDGET = 5;                              // ms a frame for choosing the stars to draw

export class Starfield {
  // env: {make(pos, data) -> Points with uniforms .u, drop(points), tier, faintest, hide, onDistances(Uint16Array)}
  constructor(env) {
    this.env = env;
    this.index = null;
    this.loaded = new Map();     // path -> {node, view, born, points, hist, at, limit}
    this.asked = new Map();      // path -> AbortController
    this.ready = [];             // answers waiting for their turn to become buffers
    this.broken = new Map();     // path -> when to try again
    this.want = [];
    this.cover = 0;              // share of the wanted stars that are on screen, for the model sky to give way
    this.at = null;
    this.when = -1e9;
    this.retry = 0;
    this.misses = 0;             // failures in a row; from the third on nothing is asked for until `rest`
    this.rest = 0;
    this.pauses = 0;
    globalThis.addEventListener?.("online", () => this.awake());
    this.bytes = 0;
    this.opening = false;
    this.cut = env.faintest;
    this.stale = 0;
    this.aheadStop = null;
    this.on = false;
  }

  // The network is away: ask less and less often instead of going through every node again and again.
  missed(now = performance.now()) {
    if (++this.misses < 3 || now < this.rest) return;
    this.rest = now + Math.min(AGAIN * 2 ** this.pauses++, 300000);
  }
  awake() { this.misses = this.pauses = this.rest = this.retry = 0; this.broken.clear(); }

  get(path, signal) {
    const packs = globalThis.SkyPacks;
    return (packs ? packs.fetch(ROOT + path, { signal }) : fetch("./" + ROOT + path, { signal }))
      .then(r => { if (!r.ok) throw Error(path + " " + r.status); return r; });
  }

  async open() {
    if (this.index || this.opening || performance.now() < this.retry) return;
    this.opening = true;
    try {
      this.index = readIndex(await (await this.get("index.json")).json());
      // better distances of the HYG stars themselves; without them the sky is still right
      this.get("hyg.bin").then(r => r.arrayBuffer()).then(b => this.env.onDistances?.(new Uint16Array(b)), () => {});
    } catch (_) { this.retry = performance.now() + AGAIN; }   // no network: the model sky stays
    this.opening = false;
  }

  // weight 0: close to the Sun on a weak device, where HYG alone serves; nothing is asked for or drawn.
  // k: gamma (1 + beta). At speed the light ahead is brightened, so fainter stars are kept ready.
  update(p, weight, px, light, k = 1, now = performance.now()) {
    this.on = weight > .002;
    if (!this.on) {
      this.stop();
      for (const e of this.loaded.values()) if (e.points) e.points.visible = false;
      this.cover = 0;
      return;
    }
    if (!this.index) { this.open(); return; }
    const tier = this.env.tier;
    const moved = !this.at || Math.hypot(p.x - this.at.x, p.y - this.at.y, p.z - this.at.z);
    if (moved === true || (now - this.when > 200 && moved > .5) || now - this.when > 2000) {
      this.at = { x: p.x, y: p.y, z: p.z }; this.when = now;
      const limit = LIMIT[tier], points = LOADED[tier];
      this.want = wanted(this.index, p, { limit, points });
      // a node stays a little longer than it is asked for, so that the edge does not flicker
      const keep = new Set(wanted(this.index, p, { limit: limit.map(m => m + .4), points: points * 1.15 }).map(n => n.path));
      const need = new Set(this.want.map(n => n.path));
      for (const [path, e] of this.loaded) if (!keep.has(path) && !need.has(path)) { if (e.points) this.env.drop(e.points); this.loaded.delete(path); }
      for (const [path, stop] of this.asked) if (!need.has(path)) { stop.abort(); this.asked.delete(path); }
      this.ready = this.ready.filter(a => need.has(a.node.path));
    }
    this.pump(now);
    for (const { node, buffer } of this.ready.splice(0)) {
      try { this.loaded.set(node.path, { node, view: readNode(buffer, node), born: 0, points: null, hist: new Uint32Array(HIST.bins), at: null, limit: 0 }); }
      catch (_) { this.broken.set(node.path, now + AGAIN); }
    }
    this.build(p, Math.ceil((this.env.faintest + .5) * 4) / 4 + (k > 1.05 ? Math.min(3.5, 5 * Math.log10(k)) : 0), now);
    let all = 0, have = 0;
    for (const n of this.want) {
      all += n.count;
      const e = this.loaded.get(n.path);
      if (e?.born) have += n.count * Math.min(1, (now - e.born) / 1000 / FADE);
    }
    this.cover = all ? have / all : 0;
    this.cut = cutFor([...this.loaded.values()].map(e => e.hist), CEILING[tier], this.env.faintest);
    for (const e of this.loaded.values()) {
      if (!e.points) continue;
      const t = Math.min(1, (now - e.born) / 1000 / FADE), u = e.points.u;
      e.points.visible = true;
      u.uShip.value.copy(p); u.uPx.value = px; u.uCut.value = this.cut; u.uScale.value = this.env.scale ?? 1; u.uLight.value = light * weight * t * t * (3 - 2 * t);
    }
  }

  // Which stars of each node go to the graphics chip: new nodes first, then those the ship has moved away from.
  // A few milliseconds a frame, so that nothing stutters.
  build(p, limit, now) {
    const began = performance.now(), todo = [];
    for (const e of this.loaded.values()) {
      if (!e.at) { todo.unshift(e); continue; }
      const b = e.node.box, gap = v => Math.max(0, Math.abs(v) - b.half);
      const d = Math.hypot(gap(p.x - b.x), gap(p.y - b.y), gap(p.z - b.z));
      const gone = Math.hypot(p.x - e.at.x, p.y - e.at.y, p.z - e.at.z);
      if (gone > Math.max(Math.min(8, b.half / 8), .12 * d) || limit > e.limit + .01 || limit < e.limit - 1) todo.push(e);
    }
    let done = 0;
    for (const e of todo) {
      if (done && performance.now() - began > BUDGET) break;
      const s = pick(e.view, e.node, p, limit, this.env.hide, e.hist);
      if (e.points) this.env.drop(e.points);
      e.points = s.count ? this.env.make(s.pos, s.data) : null;
      e.at = { x: p.x, y: p.y, z: p.z }; e.limit = limit;
      e.born ||= now;
      done++;
    }
    this.stale = todo.length - done;
  }

  pump(now) {
    if (now < this.rest) return;
    const most = this.misses ? 1 : ASK;                  // after a failure one node tries the network for all
    for (const node of this.want) {
      if (this.asked.size >= most) return;
      const path = node.path;
      if (this.loaded.has(path) || this.asked.has(path) || (this.broken.get(path) || 0) > now || this.ready.some(a => a.node === node)) continue;
      const stop = new AbortController();
      this.asked.set(path, stop);
      this.get("r" + path + ".bin", stop.signal).then(r => r.arrayBuffer()).then(buffer => {
        if (this.asked.get(path) !== stop) return;       // the ship has gone elsewhere
        this.asked.delete(path); this.bytes += buffer.byteLength; this.misses = this.pauses = this.rest = 0;
        this.ready.push({ node, buffer });
      }, () => {
        if (this.asked.get(path) !== stop) return;
        this.asked.delete(path); this.broken.set(path, performance.now() + AGAIN); this.missed();
      });
    }
  }

  // The nodes of places further along a voyage, fetched quietly into the lasting cache before the ship is there.
  // Each call drops what is left of the one before, so places already passed are not asked for any more.
  async ahead(places) {
    this.aheadStop?.abort();
    const stop = this.aheadStop = new AbortController();
    if (!places.length || !globalThis.SkyPacks) return;
    if (!this.index) await this.open();
    if (!this.index || stop.signal.aborted) return;
    const paths = new Set();
    for (const p of places) for (const n of wanted(this.index, p, { limit: LIMIT[this.env.tier], points: LOADED[this.env.tier] / 2 }))
      if (!this.loaded.has(n.path)) paths.add(ROOT + "r" + n.path + ".bin");
    await globalThis.SkyPacks.ahead([...paths], { signal: stop.signal });
  }

  stop() {
    for (const stop of this.asked.values()) stop.abort();
    this.asked.clear(); this.ready.length = 0; this.at = null;
  }

  // Nothing on the way and every node fully there (tests and pictures).
  settled(now = performance.now()) {
    if (!this.on) return true;
    if (!this.index) return !this.opening && now < this.retry;
    return this.at !== null && !this.asked.size && !this.ready.length && !this.stale
      && this.want.every(n => (now < this.rest && !this.loaded.has(n.path)) || this.broken.has(n.path) || (this.loaded.get(n.path)?.born || now) <= now - FADE * 1000);
  }

  stats() {
    let points = 0, held = 0;
    for (const e of this.loaded.values()) { held += e.node.count; points += e.points?.geometry.attributes.aS.count || 0; }
    return { nodes: this.loaded.size, points, held, cut: this.cut, wanted: this.want.length, bytes: this.bytes, cover: this.cover, asked: this.asked.size };
  }
}
