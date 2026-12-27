import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const MS = require("../app/astronomy/my-star.js");
const OVL = require("../assets/my-sky/overlay.js");

const ctx = { window: {}, console };
ctx.self = ctx.window;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../assets/vendor/astronomy.browser.min.js", import.meta.url), "utf8"), ctx);
const A = ctx.Astronomy || ctx.window.Astronomy;
const HCMC = { lat: 10.8231, lon: 106.6297 };

test("A3: segmentPoints breaks on null (horizon/behind-camera) and projection wrap jumps", () => {
  const pts = [
    { ok: true, x: 10, y: 10 },
    { ok: true, x: 30, y: 20 },
    null,
    { ok: true, x: 80, y: 40 },
    { ok: true, x: 390, y: 40 }, // > 200px jump
    { ok: true, x: 410, y: 45 },
  ];
  const segs = OVL.segmentPoints(pts, { maxJumpPx: 200 });
  assert.equal(segs.length, 2);
  assert.equal(segs[0].length, 2);
  assert.equal(segs[1].length, 2);
  assert.equal(segs[1][0].x, 390);
});

test("A3: Mercury April 2024 EQJ track reverses direction cleanly across both stations", () => {
  const start = Date.UTC(2024, 2, 25);
  const end = start + 40 * 86400e3;
  const st = MS.path(A, "Mercury", start, 40).filter((e) => e.kind === "station");
  assert.equal(st.length, 2);
  const tr = MS.sampleTrack(A, "Mercury", start, end, { mode: "stars", topocentric: true, observer: HCMC, stations: st.map((e) => e.at) });
  assert.ok(tr.length > 20);
  // Compare ecliptic longitude direction before, during, and after retrograde
  const lonAt = (ms) => MS.eclLon(A, "Mercury", ms, false);
  const dBefore = MS.dLon(lonAt(st[0].at - 2 * 86400e3), lonAt(st[0].at - 4 * 86400e3));
  const dRetro = MS.dLon(lonAt(st[0].at + 5 * 86400e3), lonAt(st[0].at + 3 * 86400e3));
  const dAfter = MS.dLon(lonAt(st[1].at + 4 * 86400e3), lonAt(st[1].at + 2 * 86400e3));
  assert.ok(dBefore > 0 && dRetro < 0 && dAfter > 0, `expected +,-,+ motion, got ${dBefore}, ${dRetro}, ${dAfter}`);
});

test("A3: Moon monthly chunking keeps 1-year mode cleanly split into 30-day windows", () => {
  const base = Date.UTC(2026, 11, 27);
  globalThis.SkyLicense = { can: (cap) => cap === "my_star_forecast" };
  try {
    const w0 = OVL.trackWindow({ bodyId: "Moon", trackMode: "stars", rangeDays: 365, capturedNowMs: base, moonMonthOffset: 0 });
    const w1 = OVL.trackWindow({ bodyId: "Moon", trackMode: "stars", rangeDays: 365, capturedNowMs: base, moonMonthOffset: 1 });
    assert.equal(w0.end - w0.start, 30 * 86400e3);
    assert.equal(w1.start, w0.end);
    // Explorer caps window at 7 days
    globalThis.SkyLicense = { can: () => false };
    const wFree = OVL.trackWindow({ bodyId: "Venus", trackMode: "stars", rangeDays: 365, capturedNowMs: base, eventMs: base + 20 * 86400e3 });
    assert.equal(wFree.end - wFree.start, 7 * 86400e3);
  } finally {
    delete globalThis.SkyLicense;
  }
});
