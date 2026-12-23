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
