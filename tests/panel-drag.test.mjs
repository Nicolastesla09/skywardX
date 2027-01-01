import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const D = createRequire(import.meta.url)("../app/ui/panel-drag.js");
const B = { w: 400, h: 700 }, S = { w: 256, h: 500 };

test("clamp keeps the whole panel, so its title bar and close button, inside the sky", () => {
  assert.deepEqual(D.clamp({ left: -90, top: -40 }, S, B), { left: 0, top: 0 });
  assert.deepEqual(D.clamp({ left: 900, top: 900 }, S, B), { left: 144, top: 200 });
  assert.deepEqual(D.clamp({ left: 20.4, top: 30.6 }, S, B), { left: 20, top: 31 });
});

test("clamp: a panel bigger than the sky sits at the top left and scrolls inside", () => {
  assert.deepEqual(D.clamp({ left: 50, top: 50 }, { w: 500, h: 900 }, B), { left: 0, top: 0 });
});

test("parse reads only a saved place made of two numbers", () => {
  assert.deepEqual(D.parse('{"left":10,"top":20}'), { left: 10, top: 20 });
  for (const bad of [null, "", "x", "{}", '{"left":"1","top":2}', '{"left":1}', "[1,2]"]) assert.equal(D.parse(bad), null, String(bad));
});

test("SKY-258: clampRect enforces 320x240 minimum and viewport bounds", () => {
  const box = { w: 1366, h: 700 };
  assert.deepEqual(D.clampRect({ left: 100, top: 100, width: 120, height: 80 }, box, 320, 240), { left: 100, top: 100, width: 320, height: 240 });
  assert.deepEqual(D.clampRect({ left: 1200, top: 600, width: 500, height: 400 }, box, 320, 240), { left: 866, top: 300, width: 500, height: 400 });
  assert.deepEqual(D.clampRect({ left: -20, top: -30, width: 2000, height: 1200 }, box, 320, 240), { left: 0, top: 0, width: 1366, height: 700 });
});

test("SKY-258: parseRect rejects bad payloads and accepts valid finite rectangles", () => {
  assert.deepEqual(D.parseRect('{"left":12,"top":24,"width":480,"height":360}'), { left: 12, top: 24, width: 480, height: 360 });
  for (const bad of [null, "", "{}", '{"left":1,"top":2}', '{"left":1,"top":2,"width":-5,"height":100}', '{"left":1,"top":2,"width":400,"height":0}']) {
    assert.equal(D.parseRect(bad), null, String(bad));
  }
});

test("SKY-258: resizeFromEdge adjusts all 8 directions without drifting opposite edge", () => {
  const box = { w: 1200, h: 700 };
  const s = { left: 200, top: 150, width: 400, height: 300 };
  // East drag +100
  assert.deepEqual(D.resizeFromEdge(s, "e", 100, 0, box, 320, 240), { left: 200, top: 150, width: 500, height: 300 });
  // West drag past min width locks right edge at 600
  assert.deepEqual(D.resizeFromEdge(s, "w", 250, 0, box, 320, 240), { left: 280, top: 150, width: 320, height: 300 });
  // North drag past 0 locks top at 0 and bottom at 450
  assert.deepEqual(D.resizeFromEdge(s, "n", 0, -250, box, 320, 240), { left: 200, top: 0, width: 400, height: 450 });
  // South-East drag clamps inside bounds
  assert.deepEqual(D.resizeFromEdge(s, "se", 900, 500, box, 320, 240), { left: 200, top: 150, width: 1000, height: 550 });
  // North-West drag diagonally
  assert.deepEqual(D.resizeFromEdge(s, "nw", -50, -40, box, 320, 240), { left: 150, top: 110, width: 450, height: 340 });
});
