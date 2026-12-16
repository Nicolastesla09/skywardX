import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const FR = require("../app/first-run.js");

const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test("shown once: a fresh device sees the card, then never again; a broken storage never throws", () => {
  const s = memStore();
  assert.equal(FR.shouldShow(s), true);
  FR.markSeen(s);
  assert.equal(FR.shouldShow(s), false);
  const bad = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(FR.shouldShow(bad), false, "no storage: do not nag on every load");
  assert.doesNotThrow(() => FR.markSeen(bad));
  assert.equal(FR.shouldShow(null), false);
});

const H = 3600e3, T0 = Date.UTC(2026, 11, 16, 12);
const SKY = {
  polar: null,
  planets: [
    { id: "Saturn", from: T0, to: T0 + 4 * H, bestAlt: 50, bestAz: 200, dir8: "SW", mag: 0.9 },
    { id: "Jupiter", from: T0 + 2 * H, to: T0 + 10 * H, bestAlt: 72, bestAz: 120, dir8: "SE", mag: -2.6 },
    { id: "Mars", from: T0 + 5 * H, to: T0 + 9 * H, bestAlt: 30, bestAz: 95, dir8: "E", mag: 1.2 },
  ],
};

test("pickTarget: the brightest planet of the night", () => {
  const p = FR.pickTarget(SKY, T0);
  assert.equal(p.id, "Jupiter");
  assert.equal(p.dir8, "SE");
  assert.equal(p.bestAlt, 72);
  assert.equal(p.upNow, false);
  assert.equal(FR.pickTarget(SKY, T0 + 3 * H).upNow, true);
  assert.equal(FR.pickTarget({ planets: [] }, T0), null);
  assert.equal(FR.pickTarget(null, T0), null);
});

test("dirName: compass points in both languages", () => {
  assert.equal(FR.dirName("SE", "vi"), "Đông Nam");
  assert.equal(FR.dirName("N", "vi"), "Bắc");
  assert.equal(FR.dirName("NW", "en"), "north-west");
  assert.equal(FR.dirName("?", "vi"), "?");
});

test("message: says where you are and where to look, in plain words", () => {
  const fmt = (ms) => new Date(ms).toISOString().slice(11, 16);
  const vi = FR.message(FR.pickTarget(SKY, T0), { lang: "vi", place: "TP.HCM", fmt, planetName: (id) => ({ Jupiter: "Sao Mộc" })[id] || id });
  assert.equal(vi.title, "Chào bạn ở TP.HCM 👋");
  assert.equal(vi.line, "Tối nay Sao Mộc là hành tinh sáng nhất: lên cao 72° về hướng Đông Nam, thấy được 14:00–22:00.");
  const now = FR.message(FR.pickTarget(SKY, T0 + 3 * H), { lang: "vi", place: "", fmt, planetName: () => "Sao Mộc" });
  assert.equal(now.title, "Chào bạn 👋");
  assert.match(now.line, /^Ngay lúc này Sao Mộc đang ở trên trời/);
  const en = FR.message(FR.pickTarget(SKY, T0), { lang: "en", place: "Hanoi", fmt, planetName: (id) => id });
  assert.equal(en.title, "Hi from Hanoi 👋");
  assert.equal(en.line, "Tonight Jupiter is the brightest planet: up to 72° high in the south-east, visible 14:00–22:00.");
  const none = FR.message(null, { lang: "vi", place: "Huế", fmt, planetName: (id) => id });
  assert.match(none.line, /không có hành tinh sáng/);
});

test("previewPlan: Explorer plays the life up to the end and stops there; Pro plays it all with the end scene", () => {
  assert.deepEqual(FR.previewPlan({ pro: true, cutU: 0.8, durMs: 12000 }), { stopU: 1, scene: true, durMs: 12000, locked: false });
  const ex = FR.previewPlan({ pro: false, cutU: 0.8, durMs: 12000 });
  assert.equal(ex.stopU, 0.8);
  assert.equal(ex.scene, false);
  assert.equal(ex.locked, true);
  assert.equal(ex.durMs, 9600, "same speed as the full playback");
  assert.equal(FR.previewPlan({ pro: false, cutU: NaN, durMs: 12000 }).stopU, 0.6, "unknown cut: a safe share of the life");
});
