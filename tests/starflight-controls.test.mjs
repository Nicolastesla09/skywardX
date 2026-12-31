// SKY-245: tapping a physical key underneath a stick is different from steering.
import test from "node:test";
import assert from "node:assert/strict";
import { controls } from "../assets/starflight/controls.mjs";

test("a covered key answers a tap, a drag steers, and cancelling clears the controls", t => {
  for (const name of ["document", "addEventListener", "ExploreTilt"]) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const pad = () => ({
    classList: new Set(), setPointerCapture() {}, querySelector: () => ({ style: {} }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
  });
  const translation = pad(), rotation = pad(), space = {};
  for (const p of [translation, rotation]) p.classList.remove = p.classList.delete;
  globalThis.document = { getElementById: id => ({ translation, rotation, space })[id], addEventListener() {} };
  globalThis.addEventListener = () => {};
  globalThis.ExploreTilt = { Tilt: class { x = 0; y = 0; center() {} } };
  const taps = [], event = y => ({ pointerId: 1, clientX: 50, clientY: y });
  const input = controls(() => true, () => {}, { identity() {} }, null, null, null,
    { gain: 1 }, null, null, null, () => "jump", key => taps.push(key));
  translation.onpointerdown(event(10));
  assert.equal(input.read().thrust, 0);
  translation.onpointerup(event(12));
  assert.deepEqual(taps, ["jump"]);
  translation.onpointerdown(event(50));
  translation.onpointermove(event(10));
  assert.ok(translation.classList.has("held"));
  assert.equal(input.read().thrust, 1);
  translation.onpointerup(event(50));
  assert.equal(input.read().thrust, 0);
  translation.onpointerdown(event(40));
  translation.onpointercancel(event(40));
  translation.onpointerup(event(40));
  assert.equal(translation.classList.has("held"), false);
  assert.deepEqual(taps, ["jump"]);
});
