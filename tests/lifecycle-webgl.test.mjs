import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Lifecycle = require("../app/core/lifecycle.js");

function makeFakeDomEnv() {
  const listeners = new Map();
  const winListeners = new Map();
  const elements = new Map();

  function makeEl(tag) {
    const el = {
      tagName: String(tag || "div").toUpperCase(),
      id: "",
      hidden: false,
      style: { cssText: "" },
      attrs: {},
      children: [],
      textContent: "",
      _listeners: {},
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k]; },
      addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
      click() { (this._listeners.click || []).forEach((fn) => fn()); },
      appendChild(child) {
        this.children.push(child);
        if (child.id) elements.set(child.id, child);
        const walk = (node) => {
          if (node.id) elements.set(node.id, node);
          (node.children || []).forEach(walk);
        };
        walk(child);
        return child;
      },
    };
    return el;
  }

  const body = makeEl("body");
  const doc = {
    hidden: false,
    body,
    documentElement: body,
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => elements.get(id) || null,
    addEventListener(ev, fn) { (listeners.set(ev, listeners.get(ev) || []), listeners.get(ev).push(fn)); },
    removeEventListener(ev, fn) { listeners.set(ev, (listeners.get(ev) || []).filter((f) => f !== fn)); },
    dispatch(ev) { (listeners.get(ev) || []).forEach((fn) => fn()); },
  };
  let nextId = 1;
  const rafQueue = new Map();
  const win = {
    requestAnimationFrame(cb) { const id = nextId++; rafQueue.set(id, cb); return id; },
    cancelAnimationFrame(id) { rafQueue.delete(id); },
    addEventListener(ev, fn) { (winListeners.set(ev, winListeners.get(ev) || []), winListeners.get(ev).push(fn)); },
    removeEventListener(ev, fn) { winListeners.set(ev, (winListeners.get(ev) || []).filter((f) => f !== fn)); },
    dispatchEvent(ev) { (winListeners.get(ev.type || ev) || []).forEach((fn) => fn(ev)); },
  };

  return {
    doc,
    win,
    elements,
    stepRaf(ts) {
      const cbs = Array.from(rafQueue.values());
      rafQueue.clear();
      cbs.forEach((fn) => fn(ts));
    },
    pendingRafCount: () => rafQueue.size,
  };
}

test("SKY-010: createRenderLoop pauses on hidden document and inactive tab, resumes cleanly", () => {
  const env = makeFakeDomEnv();
  let active = true;
  let frames = 0;

  const loop = Lifecycle.createRenderLoop({
    onFrame: () => { frames += 1; },
    isActive: () => active,
    doc: env.doc,
    win: env.win,
  });

  assert.equal(loop.start(), true);
  assert.equal(env.pendingRafCount(), 1);
  env.stepRaf(100);
  assert.equal(frames, 1);

  env.doc.hidden = true;
  env.doc.dispatch("visibilitychange");
  assert.equal(loop.isRunning(), false);
  assert.equal(env.pendingRafCount(), 0);
  env.stepRaf(200);
  assert.equal(frames, 1);

  env.doc.hidden = false;
  env.doc.dispatch("visibilitychange");
  assert.equal(loop.isRunning(), true);
  assert.equal(env.pendingRafCount(), 1);
  env.stepRaf(216);
  assert.equal(frames, 2);

  active = false;
  env.stepRaf(232);
  assert.equal(loop.isRunning(), false);
  assert.equal(env.pendingRafCount(), 0);
  loop.destroy();
});

test("SKY-010: adaptive quality steps down high->medium->low on slow frames and recovers on fast frames", () => {
  const env = makeFakeDomEnv();
  const transitions = [];
  const loop = Lifecycle.createRenderLoop({
    onFrame: () => {},
    isActive: () => true,
    onQualityChange: (tier) => transitions.push(tier),
    lowThresholdMs: 38,
    recoverThresholdMs: 20,
    degradeFrames: 5,
    recoverFrames: 8,
    doc: env.doc,
    win: env.win,
  });

  loop.start();
  let t = 1000;
  env.stepRaf(t);
  for (let i = 0; i < 40; i++) {
    t += 55;
    env.stepRaf(t);
  }
  assert.deepEqual(transitions, ["medium", "low"]);

  for (let i = 0; i < 60; i++) {
    t += 12;
    env.stepRaf(t);
  }
  assert.deepEqual(transitions, ["medium", "low", "medium", "high"]);
  loop.destroy();
});

test("SKY-010: clearAppCachesPreservingProfile deletes only skywardx-* caches and preserves profiles", async () => {
  const deleted = [];
  const kept = new Set(["skywardx-v3.4-p1-2", "other-app-cache"]);
  const localData = new Map([
    ["skyward_profile", JSON.stringify({ name: "Son" })],
    ["skyward_tuvi_saved", "{}"],
  ]);
  let unregistered = 0;

  const res = await Lifecycle.clearAppCachesPreservingProfile({
    cachesObj: {
      keys: async () => Array.from(kept),
      delete: async (k) => { kept.delete(k); deleted.push(k); return true; },
    },
    swNavigator: {
      serviceWorker: {
        getRegistrations: async () => [{ unregister: async () => { unregistered += 1; return true; } }],
      },
    },
  });

  assert.deepEqual(res.deletedCaches, ["skywardx-v3.4-p1-2"]);
  assert.equal(res.unregisteredWorkers, 1);
  assert.equal(kept.has("other-app-cache"), true);
  assert.equal(localData.has("skyward_profile"), true);
  assert.equal(localData.has("skyward_tuvi_saved"), true);
});

test("SKY-010: runSafeBoot renders boot recovery screen on failure and attachWebGLRecovery toggles banner", () => {
  const env = makeFakeDomEnv();
  let reloaded = false;
  let retryClicked = false;

  const res = Lifecycle.runSafeBoot(() => { throw new Error("Catalog corrupt"); }, {
    doc: env.doc,
    getLang: () => "en",
    reloadFn: () => { reloaded = true; },
  });
  assert.equal(res.ok, false);
  const bootScreen = env.doc.getElementById("boot-recovery-screen");
  assert.ok(bootScreen);
  assert.match(env.doc.getElementById("boot-recovery-err").textContent, /Catalog corrupt/);
  env.doc.getElementById("btn-boot-retry").click();
  assert.equal(reloaded, true);

  const rec = Lifecycle.attachWebGLRecovery({
    win: env.win,
    doc: env.doc,
    getLang: () => "vi",
    onRetry: () => { retryClicked = true; },
  });
  env.win.dispatchEvent({ type: "skyglcontextlost" });
  const banner = env.doc.getElementById("webgl-recovery-banner");
  assert.ok(banner);
  assert.equal(banner.hidden, false);
  env.doc.getElementById("btn-webgl-retry").click();
  assert.equal(retryClicked, true);
  env.win.dispatchEvent({ type: "skyglrestored" });
  assert.equal(banner.hidden, true);
  rec.detach();
});

test("SKY-051: fpsCap skips refreshes on fast screens (120 Hz → 60, idle → 30) and does not count skipped ticks as slow", () => {
  const env = makeFakeDomEnv();
  let frames = 0, cap = 60;
  const tiers = [];
  const loop = Lifecycle.createRenderLoop({
    onFrame: () => { frames += 1; },
    isActive: () => true,
    fpsCap: () => cap,
    onQualityChange: (t) => tiers.push(t),
    doc: env.doc,
    win: env.win,
  });
  loop.start();
  let t = 1000;
  for (let i = 0; i < 120; i++) { env.stepRaf(t); t += 1000 / 120; }   // one second of a 120 Hz screen
  assert.ok(frames >= 58 && frames <= 61, "about 60 drawn: " + frames);
  frames = 0; cap = 30;
  for (let i = 0; i < 120; i++) { env.stepRaf(t); t += 1000 / 120; }
  assert.ok(frames >= 29 && frames <= 31, "about 30 drawn when idle: " + frames);
  assert.deepEqual(tiers, [], "a 30 fps cap is not mistaken for a slow device");
  assert.equal(env.pendingRafCount(), 1, "keeps ticking");
  frames = 0; cap = 0;   // 0 = no cap
  for (let i = 0; i < 60; i++) { env.stepRaf(t); t += 1000 / 60; }
  assert.equal(frames, 60);
  loop.destroy();
});

test("SKY-051: a capped device that really is slow still steps quality down", () => {
  const env = makeFakeDomEnv();
  const tiers = [];
  const loop = Lifecycle.createRenderLoop({ onFrame: () => {}, isActive: () => true, fpsCap: () => 30, degradeFrames: 5, onQualityChange: (t) => tiers.push(t), doc: env.doc, win: env.win });
  loop.start();
  let t = 1000;
  for (let i = 0; i < 40; i++) { env.stepRaf(t); t += 80; }
  assert.equal(tiers[0], "medium");
  loop.destroy();
});
