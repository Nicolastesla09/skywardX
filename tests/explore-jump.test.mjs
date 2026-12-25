// SKY-164: the jump hides loading, can be re-aimed or skipped, and quotes honest distances.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const root = new URL("../", import.meta.url), text = (p) => readFileSync(new URL(p, root), "utf8");
function make() {
  const any = class { constructor() { this.value = 0; } set() { return this; } add() {} setFromMatrix4() { return this; } makeRotationFromEuler() { return this; } };
  const w = { THREE: new Proxy({}, { get: () => any }) }; new Function("window", text("assets/explore/jump.js"))(w); return new w.ExploreJump();
}
const run = (j, s) => { let end = false; for (let i = 0; i < s * 50; i++) end = j.step(0.02) || end; return end; };

test("SKY-164: the old place stays until the view is covered, the new one shows only when it is ready", async () => {
  const j = make(); assert.equal(j.on, false); j.aim(); assert.equal(j.covered, false); const full = j.full(); run(j, 2.2); await full;
  assert.equal(j.stage, "tunnel"); run(j, 60); assert.equal(j.stage, "tunnel", "waits for a slow download"); assert.ok(j.covered);
  j.arrive(); run(j, 0.1); assert.equal(j.stage, "out"); assert.equal(j.covered, false); assert.equal(run(j, 2), true); assert.equal(j.on, false); assert.equal(j.k, 0); assert.equal(j.wide, 0);
});
test("SKY-164: a new target in the tunnel waits again, and Skip never shows an unfinished place", () => {
  const j = make(); j.aim(); run(j, 2.2); j.arrive(); j.aim(); run(j, 10); assert.equal(j.stage, "tunnel"); j.skip(); run(j, 1); assert.equal(j.stage, "tunnel"); j.arrive(); run(j, 0.1); assert.equal(j.stage, "out");
});
test("SKY-164: distances between planets match known oppositions of Mars", () => {
  const js = text("assets/explore/explore.js"), orb = js.match(/const ORB = .*;/)[0], fn = js.match(/function sunXY\(id\) \{.*\}/)[0];
  const au = (a, b, when) => { const f = new Function("Date", "D2R", `${orb} ${fn} return sunXY;`)({ now: () => Date.parse(when) }, Math.PI / 180), p = f(a), q = f(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  assert.ok(Math.abs(au("mars", "earth", "2020-10-06T14:00Z") - 0.4149) < 0.008); assert.ok(Math.abs(au("mars", "earth", "2027-02-19T16:00Z") - 0.678) < 0.01); assert.equal(au("moon", "earth", "2027-01-01T00:00Z"), 0);
});
test("SKY-164: the jump is labelled hypothetical and respects reduced motion", () => {
  const js = text("assets/explore/explore.js"); assert.match(js, /Bước nhảy không gian là giả định/); assert.match(js, /GIẢ ĐỊNH/); assert.match(js, /prefers-reduced-motion/); assert.match(text("index.html"), /Không liên kết với SpaceX/);
});
