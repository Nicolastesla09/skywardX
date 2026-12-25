// SKY-163: the elevation grids behind the flight page are measurements, so known places must read right.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
const W = 1440, H = 720, root = new URL("../", import.meta.url), text = (p) => readFileSync(new URL(p, root), "utf8");
function grid(name, w = W, signed = true) {
  const b = inflateSync(readFileSync(new URL("assets/explore/data/" + name, root))), n = b.length / 2, h = signed ? new Int16Array(n) : new Uint16Array(n);
  for (let i = 0; i < n; i++) h[i] = (b[i] | (b[n + i] << 8)) + (i % w ? h[i - 1] : 0);
  return h;
}
const at = (h, lat, lon) => h[Math.floor((90 - lat) * 4) * W + Math.floor((lon + 180) * 4)];
const near = (v, want, tol, what) => assert.ok(Math.abs(v - want) <= tol, `${what}: ${v} m, expected ${want} ± ${tol}`);

test("SKY-163: Mars heights match known places", () => {
  const h = grid("mars_h.bin"); assert.equal(h.length, W * H);
  near(Math.max(...h.subarray(0, 0), h.reduce((a, b) => Math.max(a, b), -1e9)), 21500, 2000, "highest point (Olympus Mons)");
  near(at(h, -42.4, 62), -7000, 2500, "Hellas floor"); near(at(h, -10, -72), -4700, 1200, "Melas Chasma floor");
  assert.ok(at(h, 18.5, -133.4) - at(h, 13, -136) > 18000, "Olympus Mons stands more than 18 km above its plain");
  assert.ok(at(h, -5, 138) - at(h, -4.5, 137) > 2000, "Mount Sharp stands inside Gale");
});
test("SKY-163: Moon and Mercury ranges, and no seam at longitude 180", () => {
  for (const [f, lo, hi] of [["moon_h.bin", -9200, 10900], ["mercury_h.bin", -5600, 4700]]) {
    const h = grid(f); let a = 1e9, b = -1e9, seam = 0, all = 0; for (const v of h) { a = Math.min(a, v); b = Math.max(b, v); } near(a, lo, 900, f + " lowest"); near(b, hi, 900, f + " highest");
    for (let y = 60; y < 660; y++) { seam += Math.abs(h[y * W] - h[y * W + W - 1]); all += Math.abs(h[y * W + 700] - h[y * W + 701]); } assert.ok(seam < all * 2, f + " seam");
  }
});
test("SKY-163: relief tiles repeat without an edge", () => {
  for (const f of ["tile_ridge.bin", "tile_crater.bin"]) { const N = 1024, h = grid(f, N, false); assert.equal(h.length, N * N); let e = 0, m = 0; for (let i = 0; i < N; i++) { e += Math.abs(h[i * N] - h[i * N + N - 1]) + Math.abs(h[i] - h[(N - 1) * N + i]); m += Math.abs(h[i * N + 511] - h[i * N + 512]) + Math.abs(h[511 * N + i] - h[512 * N + i]); } assert.ok(e < m * 1.6, `${f}: ${e} against ${m}`); }
});
test("SKY-163: layers go down in order and join up", () => {
  const sb = { THREE: {} }; new Function("window", text("assets/explore/dive.js"))(sb);
  for (const [id, b] of Object.entries(sb.ExploreDive.BODIES)) { let km = 0, T = null, P = null; for (const l of b.layers) { assert.ok(l.km > km, id + " depth"); assert.ok(l.n.vi && l.n.en && l.t.vi && l.t.en, id + " texts"); if (T != null) assert.ok(l.T[0] >= T - 1 && Math.abs(l.P[0] - P) < 1e-9, `${id} ${l.n.en} joins the layer above`); km = l.km; T = l.T[1]; P = l.P[1]; } assert.equal(km, b.ocean ? b.floor : b.R, id + " bottom"); }
});
test("SKY-163: the page names what is imagined and loads only files that exist", () => {
  const js = text("assets/explore/explore.js"), dive = text("assets/explore/dive.js"), html = text("explore.html");
  assert.match(text("index.html"), /chưa tìm thấy sự sống ngoài Trái Đất/); assert.match(dive, /GIẢ ĐỊNH/); assert.match(dive, /HYPOTHETICAL/);
  for (const m of (html + js).matchAll(/\.\/(assets\/[\w\/.-]+\.(?:js|css|webp|jpg|bin))/g)) assert.ok(readFileSync(new URL(m[1], root)).length, m[1]);
});
