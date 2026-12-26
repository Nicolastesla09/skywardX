import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const text = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const load = (extra) => { const w = Object.assign({ addEventListener() {}, removeEventListener() {}, screen: { orientation: { angle: 0 } } }, extra); new Function("window", text("assets/explore/tilt.js"))(w); return w; };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, m + ": " + a + " is not " + b);

test("SKY-181: the way a phone is held is read the same in portrait and in both landscapes", () => {
  const { pose } = load().ExploreTilt;
  let p = pose(90, 0, 0); near(p.lean, 0, "upright"); near(p.bank, 0, "upright, not banked");
  near(pose(50, 0, 0).lean, 40, "portrait, leaning back 40"); near(pose(110, 0, 0).lean, -20, "top edge towards the face");
  p = pose(0, -50, 90); near(p.lean, 40, "landscape, leaning back 40"); near(p.bank, 0, "landscape, level");
  p = pose(0, 50, 270); near(p.lean, 40, "the other landscape"); near(p.bank, 0, "the other landscape, level");
  assert.ok(pose(20, 0, 0).bank < 0.01 && pose(30, 20, 0).bank > 5, "right side down is positive in portrait");
  assert.ok(pose(15, -50, 90).bank * pose(-15, 50, 270).bank > 0, "both landscapes agree on which side is down");
});
test("SKY-181: top edge towards you climbs, away dives, right side down turns right; small shakes do nothing", () => {
  const { pose, steer } = load().ExploreTilt, level = pose(50, 0, 0);
  assert.deepEqual(steer(pose(51.5, 0, 0), level), { x: 0, y: 0 }, "a hand that shakes a little");
  assert.ok(steer(pose(62, 0, 0), level).y > 0.3); assert.ok(steer(pose(38, 0, 0), level).y < -0.3); assert.equal(steer(pose(90, 0, 0), level).y, 1); assert.ok(steer(pose(50, 25, 0), level).x > 0.3);
  const flat = pose(0, -50, 90); assert.ok(steer(pose(0, -62, 90), flat).y > 0.3, "landscape climbs too"); assert.ok(steer(pose(-12, -50, 90), flat).x * steer(pose(12, -50, 90), flat).x < 0);
});
test("SKY-181: level is taken when the view opens and again when the screen turns; a refused sensor leaves the finger in charge", async () => {
  const w = load({ DeviceOrientationEvent: function () {} }), t = new w.ExploreTilt.Tilt(); assert.equal(await t.start(), true);
  for (let i = 0; i < 30; i++) t.read({ beta: 35, gamma: 0 }); assert.equal(t.y, 0); for (let i = 0; i < 30; i++) t.read({ beta: 60, gamma: 0 }); assert.ok(t.y > 0.9);
  w.screen.orientation.angle = 90; for (let i = 0; i < 30; i++) t.read({ beta: 0, gamma: -40 }); assert.equal(t.y, 0); t.stop(); t.read({ beta: 0, gamma: -80 }); assert.equal(t.y, 0);
  const no = load({ DeviceOrientationEvent: { requestPermission: async () => "denied" } }), q = new no.ExploreTilt.Tilt(); assert.equal(await q.start(), false); assert.equal(q.on, false);
  t.read({ beta: null, gamma: null }); assert.equal(await new (load().ExploreTilt.Tilt)().start(), false, "a PC without the sensor");
});
