import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(root, "assets/rim-layout.js"), "utf8");
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(src, ctx);
const RL = ctx.window.SkyRimLayout;

function overlaps(a, b) {
  return !(a.lx + a.w <= b.lx + 0.5 || b.lx + b.w <= a.lx + 0.5 || a.ly + a.h <= b.ly + 0.5 || b.ly + b.h <= a.ly + 0.5);
}

test("SKY-273: desktop R=20..1400 sweep (0.25px step): zero overlaps, in-bounds, <=2px shift per 1px R", () => {
  const safe = { left: 16, right: 1350, top: 64, bottom: 690 };
  const labels = Array.from({ length: 6 }, () => ({ w: 120, h: 38 }));
  let prev = null;
  let maxSlope = 0;
  for (let R = 20; R <= 1400; R += 0.25) {
    const out = RL.layoutAll({ cx: 683, cy: 384, R, safe, labels, portrait: false });
    assert.equal(out.length, 6);
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      // In bounds
      assert.ok(a.lx >= safe.left - 0.5 && a.lx + a.w <= safe.right + 0.5, `R=${R} i=${i} x out of bounds: ${a.lx}..${a.lx + a.w}`);
      assert.ok(a.ly >= safe.top - 0.5 && a.ly + a.h <= safe.bottom + 0.5, `R=${R} i=${i} y out of bounds: ${a.ly}..${a.ly + a.h}`);
      // Anchor lies strictly on ring = R + 9
      const dRing = Math.hypot(a.ax - 683, a.ay - 384);
      assert.ok(Math.abs(dRing - (R + 9)) < 0.01, `R=${R} anchor off ring: ${dRing} vs ${R + 9}`);
      // No overlap with any other label
      for (let j = i + 1; j < out.length; j++) {
        assert.ok(!overlaps(a, out[j]), `R=${R} overlap ${i} vs ${j}`);
      }
      // Continuity slope check (dPos / dR <= 2.0)
      if (prev) {
        const dp = Math.hypot(a.lx - prev[i].lx, a.ly - prev[i].ly);
        const slope = dp / 0.25;
        if (slope > maxSlope) maxSlope = slope;
        assert.ok(slope <= 2.05, `R=${R} i=${i} jump slope=${slope.toFixed(3)} > 2.0`);
      }
    }
    prev = out;
  }
  assert.ok(maxSlope <= 2.05, `maxSlope=${maxSlope}`);
});

test("SKY-273: portrait 390x844 and 360x640 R=20..900 sweep (0.25px step): zero overlaps & in-bounds", () => {
  for (const [vw, vh] of [[390, 844], [360, 640]]) {
    const safe = { left: 10, right: vw - 10, top: 64, bottom: vh - 86 };
    const labels = Array.from({ length: 4 }, () => ({ w: 132, h: 38 }));
    let prev = null;
    for (let R = 20; R <= 900; R += 0.25) {
      const out = RL.layoutAll({ cx: vw * 0.5, cy: vh * 0.48, R, safe, labels, portrait: true });
      for (let i = 0; i < out.length; i++) {
        const a = out[i];
        assert.ok(a.lx >= safe.left - 0.5 && a.lx + a.w <= safe.right + 0.5, `${vw}x${vh} R=${R} x OOB`);
        assert.ok(a.ly >= safe.top - 0.5 && a.ly + a.h <= safe.bottom + 0.5, `${vw}x${vh} R=${R} y OOB`);
        for (let j = i + 1; j < out.length; j++) {
          assert.ok(!overlaps(a, out[j]), `${vw}x${vh} R=${R} overlap ${i} vs ${j}`);
        }
        if (prev) {
          const dp = Math.hypot(a.lx - prev[i].lx, a.ly - prev[i].ly);
          assert.ok(dp / 0.25 <= 2.05, `${vw}x${vh} R=${R} jump slope=${(dp / 0.25).toFixed(3)}`);
        }
      }
      prev = out;
    }
  }
});

test("SKY-273: off-center ellipsoid silhouette & D near 1.0 fade smoothly", () => {
  // Identity orthographic-like check for oblate Saturn-like ellipsoid (rx=1, ry=0.9, rz=1)
  const radii = [1.0, 0.9, 1.0];
  const sInside = RL.silhouetteUnitPoints([0.5, 0.2, 0.2], 72, radii);
  assert.equal(sInside.count, 0);
  assert.equal(sInside.insideFade, 0);

  const sMid = RL.silhouetteUnitPoints([1.40, 0, 0], 72, radii);
  assert.ok(sMid.insideFade > 0.4 && sMid.insideFade < 0.6, `expected mid fade, got ${sMid.insideFade}`);
  assert.equal(sMid.count, 72);

  const sFar = RL.silhouetteUnitPoints([5.0, 0.8, 1.2], 96, radii);
  assert.equal(sFar.insideFade, 1);
  assert.equal(sFar.count, 96);

  // Hysteresis visibility (show 18, hide 14)
  assert.equal(RL.updateRimVis(false, 17, 5).visible, false);
  assert.equal(RL.updateRimVis(false, 18, 5).visible, true);
  assert.equal(RL.updateRimVis(true, 14, 5).visible, true);
  assert.equal(RL.updateRimVis(true, 13.9, 5).visible, false);
  assert.equal(RL.updateRimVis(true, 200, 0.99).visible, false);
});
