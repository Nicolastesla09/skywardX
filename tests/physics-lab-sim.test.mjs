import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const LabSheet = require("../app/physics/lab-sheet.js");
const LiveSim = require("../app/physics/live-sim-canvas.js");

function makeMockElement(tag = "div") {
  const classes = new Set();
  const listeners = new Map();
  const attrs = new Map();
  return {
    tagName: tag.toUpperCase(),
    dataset: {},
    style: {},
    scrollTop: 0,
    clientHeight: 680,
    parentElement: { clientHeight: 780 },
    classList: {
      add: (...xs) => xs.forEach((x) => classes.add(x)),
      remove: (...xs) => xs.forEach((x) => classes.delete(x)),
      toggle: (x, force) => {
        if (force === undefined) {
          if (classes.has(x)) { classes.delete(x); return false; }
          classes.add(x); return true;
        }
        if (force) classes.add(x); else classes.delete(x);
        return !!force;
      },
      contains: (x) => classes.has(x),
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) || null,
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatchEvent: (type, ev) => {
      for (const fn of listeners.get(type) || []) fn(ev);
    },
    getBoundingClientRect: () => ({ height: 320, width: 370 }),
  };
}

function makeMockCanvasCtx() {
  const ops = [];
  const makeGrad = () => ({ addColorStop: () => {} });
  return {
    ops,
    clearRect: (...a) => ops.push(["clearRect", ...a]),
    fillRect: (...a) => ops.push(["fillRect", ...a]),
    beginPath: () => ops.push(["beginPath"]),
    closePath: () => ops.push(["closePath"]),
    moveTo: (...a) => ops.push(["moveTo", ...a]),
    lineTo: (...a) => ops.push(["lineTo", ...a]),
    arc: (...a) => ops.push(["arc", ...a]),
    ellipse: (...a) => ops.push(["ellipse", ...a]),
    bezierCurveTo: (...a) => ops.push(["bezierCurveTo", ...a]),
    stroke: () => ops.push(["stroke"]),
    fill: () => ops.push(["fill"]),
    fillText: (...a) => ops.push(["fillText", ...a]),
    setLineDash: () => {},
    save: () => ops.push(["save"]),
    restore: () => ops.push(["restore"]),
    translate: () => {},
    rotate: () => {},
    setTransform: () => {},
    createLinearGradient: makeGrad,
  };
}

test("SkyPhysicsLabSheet: normalizeSnap, nextSnapCycle, and resolveDragSnap handle flicks, taps, and bounds", () => {
  assert.deepEqual(LabSheet.SNAP_STATES, ["peek", "half", "full"]);
  assert.equal(LabSheet.normalizeSnap("peek"), "peek");
  assert.equal(LabSheet.normalizeSnap("half"), "half");
  assert.equal(LabSheet.normalizeSnap("full"), "full");
  assert.equal(LabSheet.normalizeSnap("invalid"), "half");

  assert.equal(LabSheet.nextSnapCycle("peek"), "half");
  assert.equal(LabSheet.nextSnapCycle("half"), "full");
  assert.equal(LabSheet.nextSnapCycle("full"), "peek");

  // Quick tap cycles snap
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "half", heightRatio: 0.41, velocityY: 0, deltaPx: 2 }), "full");
  // Downward flick collapses
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "full", heightRatio: 0.65, velocityY: 0.85, deltaPx: 70 }), "half");
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "half", heightRatio: 0.35, velocityY: 0.75, deltaPx: 50 }), "peek");
  // Upward flick expands
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "peek", heightRatio: 0.3, velocityY: -0.75, deltaPx: -50 }), "half");
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "half", heightRatio: 0.52, velocityY: -0.75, deltaPx: -50 }), "full");
  // Static release ratios
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "half", heightRatio: 0.19, velocityY: 0.05, deltaPx: 60 }), "peek");
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "full", heightRatio: 0.42, velocityY: 0.05, deltaPx: 60 }), "half");
  assert.equal(LabSheet.resolveDragSnap({ currentSnap: "half", heightRatio: 0.72, velocityY: -0.05, deltaPx: -60 }), "full");
});

test("SkyPhysicsLabSheet: createLabSheet wires 3-snap classes, event isolation, and head dragging", () => {
  const dockEl = makeMockElement("div");
  const headEl = makeMockElement("div");
  const handleEl = makeMockElement("button");
  const bodyEl = makeMockElement("div");
  const snapBtnEl = makeMockElement("button");
  const snaps = [];

  const ctrl = LabSheet.createLabSheet({
    dockEl,
    headEl,
    handleEl,
    bodyEl,
    snapBtnEl,
    initialSnap: "half",
    onSnapChange: (s) => snaps.push(s),
  });

  assert.equal(ctrl.getSnap(), "half");
  assert.equal(dockEl.classList.contains("lab-snap-half"), true);
  assert.equal(dockEl.dataset.snap, "half");

  // Event propagation stopped from bubbling to 3D sky canvas
  let stopped = false;
  dockEl.dispatchEvent("wheel", { stopPropagation: () => { stopped = true; } });
  assert.equal(stopped, true);

  // Clicking inner button (other than handle) inside headEl must not trigger drag
  headEl.dispatchEvent("pointerdown", {
    pointerId: 1,
    button: 0,
    clientY: 400,
    target: { closest: () => snapBtnEl },
    stopPropagation: () => {},
  });
  assert.equal(dockEl.classList.contains("is-dragging"), false);

  // Dragging upward on handle/head transitions half -> full
  headEl.dispatchEvent("pointerdown", {
    pointerId: 2,
    button: 0,
    clientY: 420,
    target: { closest: () => handleEl },
    stopPropagation: () => {},
  });
  assert.equal(dockEl.classList.contains("is-dragging"), true);
  headEl.dispatchEvent("pointermove", { pointerId: 2, clientY: 220, stopPropagation: () => {} });
  headEl.dispatchEvent("pointerup", { pointerId: 2, clientY: 220, stopPropagation: () => {} });

  assert.equal(dockEl.classList.contains("is-dragging"), false);
  assert.equal(ctrl.getSnap(), "full");
  assert.equal(dockEl.classList.contains("lab-snap-full"), true);
  assert.equal(snaps.at(-1), "full");

  ctrl.cycleSnap();
  assert.equal(ctrl.getSnap(), "peek");
  assert.equal(snapBtnEl.getAttribute("aria-expanded"), "false");
});

test("SkyPhysicsLiveSim: preserves 0 rest frame, -6..12 spectrum range, and renders all 4 tabs cleanly", () => {
  const restNorm = LiveSim.normalizeSimState({ tab: "relativity", relOn: false, relBeta: 0, specLogEv: 0 });
  assert.equal(restNorm.relBeta, 0);
  assert.equal(restNorm.specLogEv, 0);

  const gammaNorm = LiveSim.normalizeSimState({ tab: "spectrum", specLogEv: 11 });
  assert.equal(gammaNorm.specLogEv, 11);

  const restHud = LiveSim.computePhysicsHudBadge({ tab: "relativity", relOn: false, relBeta: 0.85 });
  assert.equal(restHud.chip, "REST FRAME");
  assert.equal(restHud.badge, "β=0.00c • γ=1.00");

  const activeHud = LiveSim.computePhysicsHudBadge({ tab: "relativity", relOn: true, relBeta: 0.85 });
  assert.equal(activeHud.chip, "LORENTZ ACTIVE");
  assert.match(activeHud.badge, /^β=0\.85c • γ=1\.90$/);

  const gammaHud = LiveSim.computePhysicsHudBadge({ tab: "spectrum", specLogEv: 9 });
  assert.equal(gammaHud.chip, "GAMMA WAVE");
  assert.equal(gammaHud.badge, "10^9.0 eV");

  const primHud = LiveSim.computePhysicsHudBadge({ tab: "bh", bhMassSolar: 1e-18 });
  assert.equal(primHud.chip, "PRIMORDIAL HAWKING");

  const scenarios = [
    { tab: "spectrum", specLogEv: -5.23, nightVision: false },
    { tab: "spectrum", specLogEv: 10.5, nightVision: true },
    { tab: "relativity", relOn: false, relBeta: 0, nightVision: false },
    { tab: "relativity", relOn: true, relBeta: 0.99, nightVision: false },
    { tab: "bh", bhId: "M87BH", bhMassSolar: 6.5e9, bhSpin: 0.9, bhIncl: 17 },
    { tab: "bh", bhId: "SgrA", bhMassSolar: 1e-18, bhSpin: 0.72, bhIncl: 70, nightVision: true },
    { tab: "media", sonifyOn: true, sonifySource: "crab" },
    { tab: "media", sonifyOn: true, sonifySource: "gw" },
  ];

  for (const state of scenarios) {
    const ctx = makeMockCanvasCtx();
    LiveSim.renderFrame(ctx, 340, 112, 1.25, state);
    assert.ok(ctx.ops.length > 25, `expected rich canvas ops for ${JSON.stringify(state)}`);
  }
});

test("index.html preserves Astro->Tử Vi->Ceiling order (SKY-063) and draggable Lab layout invariants", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

  const modeEast = html.indexOf('id="mode-pill-eastern"');
  const modeAstro = html.indexOf('id="mode-pill-astro"');
  const modeCeil = html.indexOf('id="mode-pill-ceiling"');
  assert.ok(modeAstro > 0 && modeAstro < modeEast && modeEast < modeCeil, "Top mode bar must order Thiên Văn -> Tử Vi -> Ceiling");

  const setEast = html.indexOf('id="set-mode-eastern"');
  const setAstro = html.indexOf('id="set-mode-astro"');
  const setCeil = html.indexOf('id="set-mode-ceiling"');
  assert.ok(setAstro > 0 && setAstro < setEast && setEast < setCeil, "Settings mode selector must order Thiên Văn -> Tử Vi -> Ceiling");

  const dockIdx = html.indexOf('id="physics-lab-dock"');
  const vizIdx = html.indexOf('id="pl-live-viz"');
  const paneIdx = html.indexOf('id="pl-pane-spectrum"');
  const explainIdx = html.indexOf('id="pl-explain-card"');
  assert.ok(dockIdx > 0 && vizIdx > dockIdx && paneIdx > vizIdx && explainIdx > paneIdx, "Lab dock must order #pl-live-viz before panes before explain card");

  assert.match(html, /id="pl-drag-handle"/);
  assert.match(html, /id="pl-btn-snap"/);
  assert.match(html, /id="pl-rel-launch-cockpit"/);
  assert.match(html, /lab-snap-half/);
  assert.match(html, /function tuckSceneSheetsForLab\(\)/);
});

test("SKY-051: the lab's live canvas draws at most 30 frames a second on a 120 Hz screen", () => {
  const LS = require("../app/physics/live-sim-canvas.js");
  const q = [];
  const saved = { raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame };
  globalThis.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
  globalThis.cancelAnimationFrame = () => {};
  let draws = 0;
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  const canvas = { width: 0, height: 0, clientWidth: 320, clientHeight: 112, getContext: () => ctx, getBoundingClientRect: () => ({ width: 320, height: 112 }) };
  try {
    const c = LS.createLiveSimController({ canvas, getState: () => { draws += 1; return {}; } });
    c.start();
    draws = 0;
    let t = 1000;
    for (let i = 0; i < 120; i++) { const cb = q.shift(); if (!cb) break; cb(t); t += 1000 / 120; }
    c.stop();
    assert.ok(draws >= 29 && draws <= 31, "about 30 draws in one second: " + draws);
  } finally {
    globalThis.requestAnimationFrame = saved.raf; globalThis.cancelAnimationFrame = saved.caf;
  }
});
