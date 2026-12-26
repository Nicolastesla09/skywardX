/* SKY-180: the flight itself, the same for every chapter: steering, the land under and over, one list of solid things,
   knocks and the cracks they leave, checkpoints and score. Pure (no THREE, no DOM), so tests fly it under node.
   A chapter gives: END, sOfT, tOfS, speed(t), midX, midY, floor(x,s), roof(x,s) or null, halfWidth(s), CEIL, FLOOR, R,
   statics [{a:[u,y,s], b:[u,y,s], r}] sorted by s, hazards [{id,s,off,v,r,kind,side}], checkpoints [{id,t}], danger(t),
   and may give start(o) / after(o,dt,nominal) for something of its own. u is metres right of the middle line. */
(function (global) {
  "use strict";
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  const MAX_CRACKS = 10, LEAD = 1.35, DROP = { rock: 62, ember: 80 }, NEAR = 10;
  /* places on the hull that a knock can mark: ship space, x right, y up, nose towards -z; n points out of the surface */
  const SPOTS = {
    left: [[[-2.9, 0.15, 2.4], [0, 1, 0]], [[-1.7, 0.45, 1.0], [-0.35, 0.94, 0]], [[-3.6, 0.1, 3.3], [0, 1, 0]]],
    right: [[[2.9, 0.15, 2.4], [0, 1, 0]], [[1.7, 0.45, 1.0], [0.35, 0.94, 0]], [[3.6, 0.1, 3.3], [0, 1, 0]]],
    nose: [[[0.3, 0.55, -3.4], [0, 0.97, -0.25]], [[-0.55, 0.7, -0.6], [-0.3, 0.95, 0]], [[0.6, 0.4, -4.6], [0.2, 0.9, -0.38]]],
    tail: [[[0.5, 0.9, 3.6], [0, 0.95, 0.31]], [[-1.2, 0.6, 5.0], [-0.2, 0.9, 0.38]], [[1.2, 0.6, 4.6], [0.2, 0.9, 0.38]]],
    belly: [[[0.4, -0.7, 0.6], [0, -1, 0]], [[-1.4, -0.5, 2.8], [0, -1, 0]], [[1.3, -0.5, -1.2], [0, -1, 0]]],
  };

  function addCrack(o, part, hard) {
    const k = o.knocks++, list = SPOTS[part], spot = list[Math.floor(hash(k, 7) * list.length)];
    const p = spot[0].map((v, i) => v + (hash(k, 11 + i) - 0.5) * (i === 1 ? 0.15 : 0.9));
    /* a second blow close to an old one makes that one grow */
    const old = o.cracks.find((c) => c.part === part && Math.hypot(c.p[0] - p[0], c.p[2] - p[2]) < 1.1);
    if (old) { old.size = Math.min(1.9, old.size + 0.3 + 0.25 * hard); old.t = o.clock; return old; }
    const c = { part, p, n: spot[1].slice(), seed: hash(k, 23), size: 0.75 + 0.55 * clamp(hard, 0, 1) + 0.2 * hash(k, 29), t: o.clock };
    o.cracks.push(c); if (o.cracks.length > MAX_CRACKS) o.cracks.shift(); return c;
  }

  /* n points from what was hit towards the ship, in (u, up, back) */
  function partOf(o, nu, ny, ns) {
    if (Math.abs(ns) > 0.75) return ns > 0 ? "tail" : "nose";
    if (nu < -0.55) return "right"; if (nu > 0.55) return "left";
    if (ny > 0.55) return "belly";
    return hash(o.knocks, 3) < 0.5 ? "nose" : "tail";
  }

  function knock(o, k, part, long) {
    if (o.broken || o.safe > 0 || o.scrape > 0.6) { o.scrape = Math.max(o.scrape, o.broken ? 0 : 1); return false; }
    o.scrape = 1; o.hit = Math.max(0.05, k); o.hitPart = part; o.contacts++; o.since = 0;
    const cost = o.challenge ? 9 + 13 * k : 3 + 7 * k;
    o.hull = Math.max(o.challenge ? 0 : 10, o.hull - cost); o.speed *= 1 - 0.3 * k;
    if (o.challenge) { o.score = Math.max(0, o.score - 30); if (long) o.safe = 0.7; }
    addCrack(o, part, k);
    return true;
  }

  /* where a falling thing is, seen from where the ship is. It crosses the ship's height as the ship gets there, however fast */
  function hazardAt(ch, o, h, out) {
    const lead = ch.speed(ch.tOfS(h.s)) * LEAD, k = (h.s - o.s) / lead;
    if (k > 1 || k < -0.45) return null;
    let u = o.aim[h.id];
    if (u === undefined) { const w = Math.max(4, ch.halfWidth(h.s) - h.r - 2); u = o.aim[h.id] = clamp(o.u + h.off, -w, w); }
    const y = ch.midY(h.s) + h.v + DROP[h.kind] * k * (1 + k) * 0.5;
    out.id = h.id; out.kind = h.kind; out.k = k; out.r = h.r; out.s = h.s; out.u = u + (h.kind === "ember" ? h.side * 34 * Math.max(0, k) : 0); out.y = y; out.hitU = u; out.hitY = ch.midY(h.s) + h.v;
    return out;
  }
  const pool = [];
  /* everything falling that matters now; only Challenge has these */
  function hazards(ch, o) {
    const list = [];
    if (!o.challenge) return list;
    for (let i = 0; i < ch.hazards.length; i++) {
      const h = ch.hazards[i]; if (h.s < o.s - 120) continue; if (h.s > o.s + 600) break;
      const item = pool[list.length] || (pool[list.length] = {});
      if (hazardAt(ch, o, h, item)) list.push(item);
    }
    return list;
  }

  const sceneCap = (o) => Math.min(100, o.sceneHull + 15);
  function create(ch, t, opts) {
    const s = ch.sOfT(t || 0);
    const o = { s, t: ch.tOfS(s), u: 0, v: 0, vu: 0, vy: 0, speed: ch.speed(t || 0), boost: 0, brake: 0, idle: 9, wave: null, gap: 1e9, push: 0, hull: 100, contacts: 0, catches: 0, clock: 0, scrape: 0, hit: 0, hitPart: "", caught: 0, done: false, auto: true, minGap: 1e9,
      challenge: !!(opts && opts.challenge), cracks: [], knocks: 0, safe: 0, since: 9, score: 0, near: 0, nearNow: 0, aim: {}, checkpoint: null, saved: 0, broken: 0, breaks: 0, back: 0, pull: 0, sceneAt: -1, sceneHull: 100 };
    for (const c of ch.checkpoints) if (c.t <= o.t) o.checkpoint = c.id;
    if (ch.start) ch.start(o);
    return o;
  }

  /* one step. In: x, y -1..1, boost, brake, active (the person is touching a control), auto (forced autopilot) */
  function step(ch, o, inp, dt) {
    inp = inp || {}; o.hit = 0; o.caught = 0; o.back = 0; o.nearNow = 0; o.saved = 0; o.scrape = Math.max(0, o.scrape - dt * 3);
    if (o.done) return o;
    o.clock += dt; o.since += dt; o.safe = Math.max(0, o.safe - dt);
    if (o.broken) return fall(ch, o, dt);
    const risk = o.challenge && ch.danger(o.t);
    const active = !inp.auto && (inp.active || inp.x || inp.y || inp.boost || inp.brake);
    o.idle = active ? 0 : o.idle + dt; o.auto = !!inp.auto || (o.idle > 3 && !risk);
    o.boost += ((inp.boost && !o.auto ? 1 : 0) - o.boost) * Math.min(1, dt * 4); o.brake += ((inp.brake && !o.auto ? 1 : 0) - o.brake) * Math.min(1, dt * 5);
    o.push = Math.max(0, o.push - dt);
    const nom = ch.speed(o.t);
    let want = nom * (1 + 0.42 * o.boost - 0.36 * o.brake); if (o.push > 0) want = nom * 1.35;
    o.speed += (want - o.speed) * Math.min(1, dt * 2.6);
    const s0 = o.s; o.s += o.speed * dt; o.t = ch.tOfS(o.s);
    /* steering: the stick asks for a speed sideways, a bend throws the ship outwards a little */
    const hw = ch.halfWidth(o.s);
    let au, ay;
    if (o.auto) { au = clamp(-o.u * 1.5, -55, 55); ay = clamp(-o.v * 1.4, -30, 30); }
    else { au = (inp.x || 0) * 68; ay = (inp.y || 0) * 44; if (!inp.x) au -= o.u * 0.3; if (!inp.y) ay -= o.v * 0.3; const bend = ch.midX(o.s + 40) - 2 * ch.midX(o.s) + ch.midX(o.s - 40); au -= clamp(bend / 1600 * o.speed * o.speed * 0.09, -24, 24); }
    /* a torn hull drags to the side that is hurt */
    o.pull = 0; if (o.hull < 60 && !o.auto) { for (const c of o.cracks) o.pull += c.part === "left" ? -c.size : c.part === "right" ? c.size : 0; o.pull = clamp(o.pull * 3, -9, 9); au += o.pull; }
    if (Math.abs(o.u) > hw) au -= Math.sign(o.u) * (Math.abs(o.u) - hw) * 3.2;
    o.vu += (au - o.vu) * Math.min(1, dt * 7); o.vy += (ay - o.vy) * Math.min(1, dt * 7);
    o.u += o.vu * dt; o.v += o.vy * dt;
    if (o.v > ch.CEIL) { o.v = ch.CEIL; o.vy = Math.min(0, o.vy); }
    const base = ch.midY(o.s); if (o.v < ch.FLOOR - base) { o.v = ch.FLOOR - base; o.vy = Math.max(0, o.vy); }
    collide(ch, o, base, dt);
    falling(ch, o, ch.midY(o.s), s0);
    if (ch.after) ch.after(o, dt, nom, knock);
    goals(ch, o, dt);
    if (o.challenge && o.hull <= 0) { o.broken = 1e-6; o.breaks++; }
    if (o.t >= ch.END - 0.001) { o.done = true; if (o.challenge) o.score += Math.round(o.hull) * 5; }
    return o;
  }

  /* the ship breaks up: a slow fall, then back to the last saved place */
  function fall(ch, o, dt) {
    o.broken += dt; o.speed *= 1 - 0.9 * dt; o.s += o.speed * dt; o.t = ch.tOfS(o.s);
    o.vy -= 16 * dt; o.v = Math.max(ch.floor(ch.midX(o.s) + o.u, o.s) + 3 - ch.midY(o.s), o.v + o.vy * dt); o.vu *= 1 - dt;
    if (o.broken >= 2.6) rewind(ch, o);
    return o;
  }
  function rewind(ch, o) {
    const c = ch.checkpoints.find((p) => p.id === o.checkpoint), t = c ? c.t : 0;
    o.s = ch.sOfT(t); o.t = t; o.u = o.v = o.vu = o.vy = 0; o.speed = ch.speed(t); o.hull = 60; o.sceneHull = 60; o.broken = 0; o.safe = 1.5; o.scrape = 0; o.aim = {}; o.push = 0; o.back = 1; o.since = 9;
    o.score = Math.max(0, o.score - 200);
    o.cracks = o.cracks.slice(-2); for (const k of o.cracks) { k.size *= 0.7; k.t = -99; }
    if (ch.start) ch.start(o);
  }

  function collide(ch, o, base, dt) {
    const R = ch.R, x = ch.midX(o.s) + o.u, y = base + o.v, g = ch.floor(x, o.s), was = o.vu;
    /* rock beside the ship: push back towards the middle */
    const side = o.u === 0 ? 0 : Math.sign(o.u);
    if (side && ch.floor(x + side * (R + 2), o.s) > y - 1 && ch.floor(x + side * (R + 2), o.s) > ch.floor(x - side * R, o.s) + 3) { const k = clamp(Math.abs(was) / 70 + 0.2, 0, 1); o.u -= side * (2 + 40 * dt); o.vu = -side * (14 + 22 * k); o.vy = Math.max(o.vy, 10); knock(o, k, side > 0 ? "right" : "left"); }
    if (y - R < g) { const k = clamp(0.2 - o.vy / 45, 0.15, 1); o.v = g + R - base; o.vy = 14 + 18 * k; if (Math.abs(o.u) > 4 && g > 12) { o.u -= side * 3; o.vu = -side * 18; } knock(o, k, "belly"); }
    if (ch.roof) { const top = ch.roof(x, o.s); if (base + o.v + R > top) { const k = clamp(0.2 + o.vy / 45, 0.15, 1); o.v = top - R - base; o.vy = -(14 + 18 * k); knock(o, k, o.knocks % 2 ? "tail" : "nose"); } }
    const list = ch.statics;
    let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].a[2] < o.s - 40) lo = m + 1; else hi = m; }
    for (let i = lo; i < list.length && list[i].a[2] < o.s + 40; i++) solid(ch, o, base, list[i].a, list[i].b, list[i].r, 0.5, false);
  }
  /* a capsule from a to b, both in (u, height, s) */
  function solid(ch, o, base, a, b, r, k, long) {
    const px = o.u, py = base + o.v, pz = o.s, dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = dx * dx + dy * dy + dz * dz;
    const q = len ? clamp(((px - a[0]) * dx + (py - a[1]) * dy + (pz - a[2]) * dz) / len, 0, 1) : 0;
    let ex = px - a[0] - dx * q, ey = py - a[1] - dy * q; const ez = pz - a[2] - dz * q, reach = r + ch.R, d = Math.hypot(ex, ey, ez);
    if (d >= reach) return false;
    let flat = Math.hypot(ex, ey); if (flat < 0.01) { ex = o.u > 0 ? -1 : 1; ey = 0; flat = 1; }
    const need = Math.sqrt(Math.max(0, reach * reach - ez * ez)), nu = ex / flat, ny = ey / flat, move = Math.max(0, need - Math.hypot(px - a[0] - dx * q, py - a[1] - dy * q)) + 0.3;
    o.u += nu * move; o.v += ny * move; if (Math.abs(nu) > 0.2) o.vu = nu * 24; if (Math.abs(ny) > 0.2) o.vy = ny * 18;
    const n = d || 1;
    return knock(o, k, partOf(o, (px - a[0] - dx * q) / n, (py - a[1] - dy * q) / n, -ez / n), long);
  }

  /* falling rocks and embers: hit them, or pass close for points */
  function falling(ch, o, base, s0) {
    if (!o.challenge) return;
    const list = hazards(ch, o);
    for (let i = 0; i < list.length; i++) {
      const h = list[i], key = "x" + h.id;
      if (Math.abs(h.s - o.s) < h.r + ch.R) { const p = [h.u, h.y, h.s]; if (solid(ch, o, base, p, p, h.r, 0.45 + h.r / 14, true)) o.aim[key] = 1; }
      if (s0 < h.s && o.s >= h.s && !o.aim[key]) {
        const d = Math.hypot(o.u - h.u, base + o.v - h.y), reach = h.r + ch.R;
        if (d >= reach && d < reach + NEAR) near(o, 50);
      }
    }
    for (const c of ch.statics) if (c.near && s0 < c.a[2] && o.s >= c.a[2]) { const d = Math.abs(o.u - c.a[0]) - c.r - ch.R; if (d >= 0 && d < NEAR && base + o.v < c.b[1]) near(o, 30); }
  }
  function near(o, points) { if (o.since < 1) return; o.near++; o.score += points; o.nearNow = points; }

  /* checkpoints, and the slow mending of Scenic */
  function goals(ch, o, dt) {
    for (const c of ch.checkpoints) if (o.t >= c.t && o.checkpoint !== c.id && c.t > ((ch.checkpoints.find((p) => p.id === o.checkpoint) || {}).t || -1)) { o.checkpoint = c.id; if (o.challenge) { o.saved = 1; o.score += 100; } }
    const scene = ch.sceneAt(o.t); if (scene !== o.sceneAt) { o.sceneAt = scene; o.sceneHull = o.hull; }
    if (!o.challenge && o.since > 3 && o.hull < sceneCap(o)) o.hull = Math.min(sceneCap(o), o.hull + dt * 1.5);
  }

  const api = { create, step, knock, addCrack, hazards, hazardAt, rewind, MAX_CRACKS, SPOTS, LEAD };
  if (typeof module === "object" && module.exports) module.exports = api; else global.JourneyFlight = api;
})(typeof window !== "undefined" ? window : globalThis);
