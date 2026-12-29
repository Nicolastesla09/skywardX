// SKY-226: the picture of a star's life is a pure function of the slider's state (assets/star-life-view.js).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const V = require("../assets/star-life-view.js");
const L = require("../app/astronomy/star-life.js");

/* the same model index.html hands to the view */
const at = (life, t) => { const s = L.stageAt(life, t), st = L.stateAt(life, t); return { stage: st.stage, k: st.k, R: st.R, T: st.T, fate: life.fate.key, prev: s.start > 0 ? L.stateAt(life, s.start * (1 - 1e-9)) : null }; };
const end = (life, e) => { const z = L.stateAt(life, life.total * (1 - 1e-9)); return { stage: "end", k: 1, R: z.R, T: z.T, fate: life.fate.key, e }; };
const mid = (life, key) => { const s = life.stages.find((x) => x.key === key); return V.params(at(life, s.start + s.dur / 2)); };

test("stages in order: cloud that clears, a star, then the ending", () => {
  for (const M of [0.122, 1, 2.06, 17.75]) {
    const life = L.lifeOf(M);
    const modes = life.stages.map((s) => V.params(at(life, s.start + s.dur / 2)).mode).concat(V.params(end(life, 0.5)).mode);
    assert.equal(modes[0], "cloud", "M " + M);
    assert.ok(modes.slice(1, -1).every((m) => m === "star"), "M " + M + " " + modes);
    assert.equal(modes.at(-1), "end");
  }
  const life = L.lifeOf(1), pms = (k) => V.params(at(life, life.stages[0].dur * k));
  assert.ok(pms(0.1).cloud > pms(0.5).cloud && pms(0.5).cloud > pms(0.95).cloud, "the cloud clears");
  assert.ok(pms(0.3).disk > 0.9 && pms(0.999).disk < 0.01 && pms(0.3).jet > 0.9 && pms(0.999).jet < 0.01, "disc and jets come and go");
  assert.deepEqual(pms(0.4), pms(0.4), "same position, same picture");
});

test("colour follows the temperature: blue-white when hot, orange-red when cool", () => {
  const [ob, sun, m] = [V.tempColor(25000), V.tempColor(5772), V.tempColor(3000)];
  assert.ok(ob[2] > ob[0] + 0.3, "O/B is blue");
  assert.ok(sun[0] > sun[2] && sun[1] > 0.75, "the Sun is yellow-white");
  assert.ok(m[0] > 0.95 && m[1] < 0.5 && m[2] < 0.2, "M is orange-red");
  const dwarf = mid(L.lifeOf(0.122), "ms"), hot = mid(L.lifeOf(17.75), "ms");
  assert.ok(dwarf.spot > 0.8 && dwarf.flare > 0.8, "a red dwarf is spotted and flaring");
  assert.ok(hot.spot === 0 && hot.flare === 0 && hot.hot === 1 && hot.contrast < dwarf.contrast, "a hot star is smooth and fierce");
});

test("a swollen star: few large cells, soft edge, gas thrown off", () => {
  const life = L.lifeOf(17.75), ms = mid(life, "ms"), heb = mid(life, "heb");
  assert.ok(heb.cell < ms.cell / 3 && heb.fuzz > 0.05 && heb.shell > 0.9 && ms.shell === 0);
  assert.ok(heb.rs > ms.rs && heb.rs <= 0.9, "bigger on screen, still inside the frame");
});

test("the ending follows the mass", () => {
  const last = (M) => V.params(end(L.lifeOf(M), 1));
  for (const M of [1, 2.06]) { const p = last(M); assert.equal(p.rem, 1, "white dwarf"); assert.ok(p.neb > 0.3 && p.sn === 0, "nebula"); }
  const he = last(0.122); assert.equal(he.rem, 1); assert.ok(he.neb === 0 && he.sn === 0, "a red dwarf just shrinks");
  for (const [M, rem] of [[17.75, 2], [25, 2], [60, 3]]) { const p = last(M); assert.equal(p.rem, rem, "M " + M); assert.ok(p.sn > 0.3 && p.neb === 0); }
  const life = L.lifeOf(17.75), flash = V.params(end(life, 0.15));
  assert.ok(flash.flash > 0.9, "the flash");
  const a = V.params(end(life, 0)), b = V.params(at(life, life.total * (1 - 1e-9)));
  assert.ok(Math.abs(a.rs - b.rs) < 1e-3 && a.starA === 1 && a.sn === 0, "the ending starts from the last star");
});

test("dragging morphs without jumps, the helium flash included", () => {
  for (const M of [1, 2.06, 17.75]) {
    const life = L.lifeOf(M);
    for (const s of life.stages.slice(2)) {
      const a = V.params(at(life, s.start * (1 - 1e-9))), b = V.params(at(life, s.start + s.dur * 1e-6));
      assert.ok(Math.abs(a.rs - b.rs) < 0.01 && a.color.every((c, i) => Math.abs(c - b.color[i]) < 0.02), M + " " + s.key);
    }
  }
});

test("the Sun beside the star: true ratio of radii, never on top of it", () => {
  for (const [M, stage] of [[0.122, "ms"], [1, "ms"], [2.06, "ms"], [17.75, "heb"]]) {
    const P = mid(L.lifeOf(M), stage), l = V.layout(358, 283, P);
    assert.ok(Math.abs(l.r / l.sunR - P.R) < 1e-6 * P.R);
    assert.ok(Math.hypot(l.sun.x - l.cx, l.sun.y - l.cy) >= l.r + l.sun.r - 0.5, M + " overlaps");
    assert.equal(l.sun.dot, P.R > 100);
  }
});
