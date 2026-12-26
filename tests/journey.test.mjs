// SKY-179: the route of the journey page, tested without a browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const R = createRequire(import.meta.url)("../assets/journey/route.js");
const DT = 1 / 60;

function fly(input) {
  const o = R.create(0);
  let wall = 0;
  while (!o.done && wall < 500) {
    R.step(o, typeof input === "function" ? input(o) : input, DT);
    wall += DT;
    for (const k of ["s", "u", "v", "speed", "hull"]) if (!Number.isFinite(o[k])) assert.fail(k + " is not a number at " + wall);
  }
  return { o, wall };
}

test("time line only goes forward and s and t convert both ways", () => {
  let s = -1, r = -Infinity;
  for (let t = 0; t <= R.END; t += 0.1) {
    assert.ok(R.sOfT(t) > s); s = R.sOfT(t);
    assert.ok(R.realAt(t) >= r); r = R.realAt(t);
    assert.ok(Math.abs(R.tOfS(s) - t) < 1e-6);
  }
  assert.equal(R.sceneAt(0), 0); assert.equal(R.sceneAt(184), R.SCENES.length - 1);
});

test("the corridor is wide enough everywhere", () => {
  for (let s = 0; s <= R.S_END; s += 5) assert.ok(R.halfWidth(s) >= 18, "narrow at " + s);
});

test("the middle line never meets ground, rock or an arch", () => {
  for (let s = 0; s <= R.S_END; s += 2) {
    const y = R.midY(s);
    for (const du of [-12, -6, 0, 6, 12]) {
      const g = R.surface(R.midX(s) + du, s);
      assert.ok(g < y - R.R - 3, `ground ${g.toFixed(1)} under ${y.toFixed(1)} at s=${s} du=${du}`);
    }
  }
  for (const a of R.ARCHES) for (let s = a.s - a.depth; s <= a.s + a.depth; s += 1) for (const du of [-10, 0, 10]) assert.ok(R.underArch(a, du) - R.midY(s) > R.R + 4);
});

test("hands off: the ship reaches the end untouched and the wave stays back", () => {
  const { o, wall } = fly({});
  assert.ok(o.done);
  assert.ok(wall >= 170 && wall <= 200, "took " + wall);
  assert.equal(o.contacts, 0);
  assert.equal(o.catches, 0);
  assert.ok(o.minGap > 55 && o.minGap < 160, "the wave should come close and not touch: " + o.minGap);
});

test("braking all the way: the wave catches up, the ride still ends", () => {
  const { o, wall } = fly({ brake: true, active: true });
  assert.ok(o.done);
  assert.ok(o.catches > 0);
  assert.ok(wall > 200);
  assert.ok(o.hull >= 10);
});

test("boosting finishes sooner", () => {
  const quiet = fly({}).wall, fast = fly((o) => ({ boost: true, x: Math.max(-1, Math.min(1, -o.u / 20)), y: Math.max(-1, Math.min(1, -o.v / 10)) }));
  assert.ok(fast.o.done);
  assert.ok(fast.wall < quiet - 30, `${fast.wall} against ${quiet}`);
});

test("wild steering stays finite and inside the land", () => {
  const { o } = fly((s) => ({ x: Math.sin(s.clock * 0.7), y: Math.cos(s.clock * 1.1), boost: Math.sin(s.clock * 0.3) > 0, active: true }));
  assert.ok(o.done);
  assert.ok(Math.abs(o.u) < 200);
});

test("the mesh takes its heights from the same function the ship hits", () => {
  for (const n of [0, 12, 40, 70]) {
    const m = R.chunk(n);
    for (let k = 0; k < m.rows * m.cols; k += 37) {
      const x = m.pos[k * 3], y = m.pos[k * 3 + 1], s = -m.pos[k * 3 + 2];
      assert.ok(Math.abs(y - R.surface(x, s)) < 0.05, `chunk ${n} vertex ${k}: ${y} / ${R.surface(x, s)}`);
    }
    for (const v of m.pos) assert.ok(Number.isFinite(v));
    for (const v of m.data) assert.ok(Number.isFinite(v));
    for (let j = 1; j < m.cols; j++) assert.ok(R.column(j, 60) >= R.column(j - 1, 60), "columns out of order");
  }
});

test("chunks join without a step", () => {
  const a = R.chunk(20), b = R.chunk(21);
  for (let j = 0; j < a.cols; j++) for (let c = 0; c < 3; c++) assert.equal(a.pos[((a.rows - 1) * a.cols + j) * 3 + c], b.pos[j * 3 + c]);
});

test("every text has Vietnamese and English", () => {
  const seen = [];
  const walk = (v) => {
    if (v && typeof v === "object" && ("vi" in v || "en" in v)) { seen.push(v); assert.ok(v.vi && v.en, JSON.stringify(v)); return; }
    if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(R.TEXT); walk(R.BADGE);
  for (const c of R.CAPTIONS) { walk(c.text); assert.ok(R.BADGE[c.badge]); assert.ok(c.to > c.t && c.to <= R.END); }
  for (let i = 1; i < R.CAPTIONS.length; i++) assert.ok(R.CAPTIONS[i].t >= R.CAPTIONS[i - 1].to);
  assert.ok(seen.length > 40);
  assert.match(R.TEXT.source.en, /10\.1029\/2021AV000627/);
  for (const t of [0, 39, 45, 46, 60, 100, 140, 185]) for (const l of ["vi", "en"]) assert.match(R.clockText(t, l), /^T [−+] /);
});

test("animals keep out of the flight lane and stand on land unless they wade or drink", () => {
  const o = {};
  for (const a of R.HERD) {
    if (!a.wade && !a.drink) assert.ok(R.height(R.midX(a.s) + a.u, a.s) > 0, "born in water at " + a.s);
    for (let t = 0; t <= 90; t += 0.25) {
      R.herdAt(a, t, o);
      assert.ok(Math.abs(o.u) - R.across(a, o.yaw) >= 7.9, a.kind + " in the lane at t=" + t);
    }
  }
});

test("there is always an animal close ahead in the morning and while they run", () => {
  const o = {};
  for (const [from, to] of [[6, 40], [57, 68]]) for (let t = from; t <= to; t += 0.25) {
    const s = R.sOfT(t), near = R.HERD.filter((a) => { R.herdAt(a, t, o); return o.s - s > 5 && o.s - s < 130 && Math.abs(o.u) < 55; });
    assert.ok(near.length >= 1, "nobody at t=" + t);
  }
});

test("stone needles and arches leave the middle line free", () => {
  for (const n of R.NEEDLES) assert.ok(Math.abs(n.u) - n.r > R.R + 6);
});
