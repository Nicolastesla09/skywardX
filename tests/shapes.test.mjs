// SKY-109: real small-body shapes (assets/sky-shapes.js, assets/shapes/*.js)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const SH = require("../assets/sky-shapes.js");

test("every shape file decodes to a closed-size, mean-radius-1 mesh", () => {
  for (const id of [...SH.AST.map((o) => o.id), ...Object.keys(SH.MOONS)]) {
    const src = readFileSync(new URL(`../assets/shapes/${id}.js`, import.meta.url), "utf8");
    const w = {}; new Function("window", src)(w);
    const d = w.SkyShapeData[id], g = SH.decode(d);
    assert.ok(g.tris > 1000 && g.tris <= 11000, `${id} ${g.tris}`);
    assert.ok(Math.max(...g.idx) < g.n, id);
    let s = 0; for (let i = 0; i < g.n; i++) s += Math.hypot(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]);
    assert.ok(Math.abs(s / g.n - 1) < 0.02, `${id} mean radius ${s / g.n}`);
    assert.match(d.tex, /^data:image\/jpeg;base64,/);
    assert.ok(src.length < 400 * 1024, `${id} ${src.length}`);
  }
});

test("the visited asteroids sit where JPL Horizons puts them on the element date", () => {
  const ref = { Ceres: [-0.5801300, 2.5429392, 0.1873644], Vesta: [2.0097758, 1.4914842, -0.2889994] };
  for (const [id, v] of Object.entries(ref)) {
    const p = SH.position(id, Date.UTC(2026, 11, 22));
    assert.ok(Math.hypot(p[0] - v[0], p[1] - v[1], p[2] - v[2]) < 0.002, `${id} ${p}`);
  }
});
