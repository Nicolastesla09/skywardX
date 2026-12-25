import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const text = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8"), w = {}; new Function("window", text("assets/galaxy-volume.js"))(w); const { stars } = w.SkyGalaxy;
const pitch = 12 * Math.PI / 180, base = { seed: 7, n: 9000, arms: 4, pitch, bar: 13000, spur: true, edge: 50000, theta: (i, R) => i * Math.PI / 2 + Math.log(R / 32600) / pitch };

test("SKY-172: the galaxy is filled with exactly the asked number of stars, inside a flat disc, the same on every visit", () => {
  const a = stars(base), b = stars(base); assert.equal(a.n, 9000); assert.deepEqual(a.pos, b.pos); let wide = 0, z = 0, far = 0;
  for (let i = 0; i < a.n; i++) { const R = Math.hypot(a.pos[i * 3], a.pos[i * 3 + 1]); assert.ok(Number.isFinite(R) && Number.isFinite(a.pos[i * 3 + 2]) && a.size[i] > 0); wide += R; z += Math.abs(a.pos[i * 3 + 2]); if (R > 56000) far++; }
  assert.ok(z / wide < 0.05, "thickness " + z / wide); assert.ok(far < a.n * 0.01, "outside " + far);
});
test("SKY-172: where the plan of gas is known the young stars and pink clouds stand on it", () => {
  const N = 64, F = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 40; x < 48; x++) { F[(y * N + x) * 4 + 1] = 255; F[(y * N + x) * 4 + 3] = 255; }
  const s = stars({ ...base, field: F }), xs = []; let pink = 0; for (let i = Math.round(s.n * 0.34); i < s.n; i++) { xs.push(s.pos[i * 3]); if (s.rad[i] > 0) pink++; }
  xs.sort((p, q) => p - q); const lo = xs[Math.floor(xs.length * 0.05)], hi = xs[Math.floor(xs.length * 0.95)]; assert.ok(hi - lo < 18000, "band " + lo + " " + hi); assert.ok(lo > 5000, "side " + lo); assert.ok(pink > 20, "pink " + pink);
});
test("SKY-172: the page loads the galaxy before the scene that draws it, offline too, and keeps the old dots as a fallback", () => {
  const html = text("index.html"), gl = text("assets/sky-webgl.js"); assert.ok(html.indexOf("assets/galaxy-volume.js") > 0); assert.match(text("sw.js"), /assets\/galaxy-volume\.js/); assert.match(gl, /const GAL_PLAN = \{/); assert.match(gl, /if \(vol\) U\.pointCount \+= vol\.add/); assert.match(gl, /L\.vol\.frame\(/);
});
