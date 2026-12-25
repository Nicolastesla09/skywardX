// SKY-165: Earth through time. The land must be where geologists put it, and the pictures must follow the era.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
const W = 1440, H = 720, root = new URL("../", import.meta.url), text = (p) => readFileSync(new URL(p, root), "utf8"), sb = {};
new Function("window", text("assets/explore/eras.js"))(sb); const E = sb.ExploreEras, cache = {};
function grid(age) {
  if (cache[age]) return cache[age]; const b = inflateSync(readFileSync(new URL(`assets/explore/data/earth${age}_h.bin`, root))), n = b.length / 2, h = new Int16Array(n);
  for (let i = 0; i < n; i++) h[i] = (b[i] | (b[n + i] << 8)) + (i % W ? h[i - 1] : 0); return (cache[age] = h);
}
const idx = (la, lo) => Math.floor((90 - la) * 4) * W + Math.floor((lo + 180) * 4), at = (age, la, lo) => grid(age)[idx(la, lo)], area = Float64Array.from({ length: H }, (_, y) => Math.cos((y + 0.5 - H / 2) * Math.PI / H));

test("SKY-165: today's map has known places in the right spot", () => {
  assert.ok(at(0, 28, 87) > 4500, "Everest region"); assert.ok(at(0, 33, 88) > 4300, "Tibet"); assert.ok(at(0, -19.5, -67.5) > 3400, "Altiplano"); assert.ok(at(0, 21.03, 105.85) >= 0 && at(0, 21.03, 105.85) < 100, "Hanoi");
  assert.ok(at(0, 0, -150) < -3000, "Pacific"); assert.ok(at(0, 20, 107.8) < 0, "Gulf of Tonkin"); assert.ok(at(0, 48.9, 2.4) > 0 && at(0, 52, -40) < 0);
});
test("SKY-165: land covers a believable share of every era, without a seam at longitude 180", () => {
  for (const e of E.list) { const h = grid(e.age); assert.equal(h.length, W * H); let l = 0, a = 0, seam = 0, all = 0; for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) { a += area[y]; if (h[y * W + x] >= 0) l += area[y]; } if (y > 60 && y < 660) { seam += Math.abs(h[y * W] - h[y * W + W - 1]); all += Math.abs(h[y * W + 9] - h[y * W + 8]) + Math.abs(h[y * W + W - 9] - h[y * W + W - 10]); } } const k = l / a; assert.ok(k > 0.17 && k < 0.34, `${e.age} Ma land ${k}`); assert.ok(seam < all * 2 + 90000, `${e.age} Ma seam ${seam} / ${all}`); }
});
test("SKY-165: continents join and part in the right order", () => {
  const largest = (age) => { const h = grid(age), seen = new Uint8Array(W * H); let best = 0, all = 0; for (let s = 0; s < h.length; s++) { if (h[s] < 0 || seen[s]) continue; let sum = 0; const st = [s]; seen[s] = 1; while (st.length) { const i = st.pop(), y = (i / W) | 0, x = i % W; sum += area[y]; for (const j of [y * W + (x + 1) % W, y * W + (x + W - 1) % W, y ? i - W : i, y < H - 1 ? i + W : i]) if (!seen[j] && h[j] >= 0) { seen[j] = 1; st.push(j); } } all += sum; best = Math.max(best, sum); } return best / all; };
  assert.ok(largest(250) > 0.85, "Pangaea is one piece"); assert.ok(largest(66) < 0.6 && largest(0) < 0.65);
  assert.ok(at(50, 9.75, 81.4) < 0 && at(50, 5, 80) >= 0 && at(50, 13, 82) > 0, "a strait between India and Asia 50 million years ago"); assert.ok(at(100, 54, -53) < 0 && at(100, 46, -72) > 500, "a sea inside North America, mountains to its west"); assert.ok(at(100, -9, -3) < 0 && at(150, -9, -8) >= 0, "the South Atlantic opens between 150 and 100 million years ago");
});
test("SKY-165: no plants 540 million years ago, ice on the southern land 300 million years ago, dry Pangaea", () => {
  const cover = (age) => { const e = E.get(age), h = grid(age), px = E.paint(h, e); return { h, px, mean: (n, s) => { let v = 0, w = 0, c = 0; for (let i = Math.floor((90 - n) * 4) * W; i < Math.floor((90 - s) * 4) * W; i++) if (h[i] >= 0) { c++; v += px[i * 4 + 3] / 255; w += px[i * 4 + 2] > 200 ? 1 : 0; } return [v / c, w / c]; } }; };
  const a = cover(540); assert.ok(a.px.every((v, i) => i % 4 !== 3 || v === 0)); const b = cover(300); assert.ok(b.mean(-68, -80)[1] > 0.9, "southern ice"); assert.ok(b.mean(5, -5)[0] > 0.5, "coal forests"); assert.ok(b.mean(5, -5)[1] < 0.02);
  const c = cover(250); assert.ok(c.mean(35, -35)[0] < 0.2, "dry middle"); const d = cover(50); assert.ok(d.mean(80, 70)[0] > 0.4, "Arctic forest"); assert.ok(d.mean(90, 60)[1] < 0.01, "no Arctic ice");
});
test("SKY-165: every route starts near land, and every text exists in both languages", () => {
  assert.deepEqual(E.list.map((e) => e.age), [0, 50, 66, 100, 150, 250, 300, 540]);
  for (const e of E.list) { assert.ok(e.when.vi && e.when.en); if (e.photo) assert.ok(existsSync(new URL(e.photo, root))); assert.ok(e.sites.length >= 2);
    for (const s of e.sites) { for (const o of [s.n, s.d]) assert.ok(o.vi && o.en && !/—/.test(o.vi + o.en)); let land = 0; const n = s.path.length; for (let i = 0; i < n; i++) { const p = s.path[i], q = s.path[(i + 1) % n]; assert.ok(Math.abs(p[0]) < 85 && Math.abs(p[1]) < 180); for (let k = 0; k < 20; k++) if (at(e.age, p[0] + (q[0] - p[0]) * k / 20, p[1] + (q[1] - p[1]) * k / 20) >= 0) land++; }
      assert.ok(land / (n * 20) > 0.3, `${e.age} Ma ${s.n.en}: ${land / (n * 20)} land`); const [p, q] = s.path, km = Math.hypot((p[0] - q[0]) * 111, (p[1] - q[1]) * 111 * Math.cos(p[0] * Math.PI / 180)); let first = 1e9; for (let k = 0; k <= 60; k++) if (at(e.age, p[0] + (q[0] - p[0]) * k / 60, p[1] + (q[1] - p[1]) * k / 60) >= 0) { first = km * k / 60; break; } assert.ok(first < 90, `${e.age} Ma ${s.n.en}: land after ${first} km`); } }
});
test("SKY-165: the page says what is reconstructed and credits the authors", () => {
  const js = text("assets/explore/explore.js"); for (const r of [/Quay về quá khứ là giả định/, /Travel to the past is hypothetical/, /Cảnh dựng lại từ nghiên cứu địa chất/, /minh họa, tính từ mô hình khí hậu/]) assert.match(js, r);
  // SKY-166: names and licences are listed on the app's one sources page, not in the tool
  assert.doesNotMatch(js, /zenodo/); const app = text("index.html"); for (const r of [/id="explore-credits"[^\n]*Scotese/, /exploreCredits: "Low flight[^\n]*Scotese[^\n]*CC BY 4\.0/, /exploreCredits: "Bay sát[^\n]*Wieczorek/]) assert.match(app, r);
  assert.match(text("assets/planets/CREDITS.md"), /zenodo\.5460860/);
});
