import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const S = require("../assets/my-sky/session.js");

function makeHarness(initial) {
  const state = Object.assign({
    tab: "via",
    skyMode: "globe3d",
    viewAz: 123,
    viewAlt: 42,
    fov: 55,
    globeZoom: 1.4,
    targetGlobeZoom: 1.4,
    lockedTargetId: "Mars",
    isLive: false,
    customBaseMs: Date.UTC(2025, 0, 1, 12),
    timeOffsetMin: 180,
    yearOffset: 2,
    cosmicEpoch: "now",
    cosmicEpochYears: 0,
    timelapseOn: true,
    xrayMode: false,
    atmosphereOn: false,
    showConstellations: true,
    showConstellationArt: true,
    showLabels: true,
    showEcliptic: true,
    scrollTop: 310,
    focusId: "ev-btn-1",
    observer: { lat: 10.8231, lon: 106.6297, tz: "Asia/Ho_Chi_Minh", locName: "HCMC", cc: "VN" },
  }, initial || {});

  const calls = [];
  S.attach({
    captureSnapshot: () => JSON.parse(JSON.stringify(state)),
    applySession: (st, opts) => calls.push({ fn: "applySession", st, opts }),
    applyCursor: (st) => calls.push({ fn: "applyCursor", st }),
    applySessionFlags: (st) => calls.push({ fn: "applySessionFlags", st }),
    focusCurrentBody: (st) => calls.push({ fn: "focusCurrentBody", st }),
    applyNow: (st) => calls.push({ fn: "applyNow", st }),
    applyRestore: (snap, opts) => {
      calls.push({ fn: "applyRestore", snap, opts });
      if (opts.restoreTab) state.tab = snap.tab;
      state.skyMode = snap.skyMode;
      state.viewAz = snap.viewAz;
      state.viewAlt = snap.viewAlt;
      state.fov = snap.fov;
      state.isLive = snap.isLive;
      state.customBaseMs = snap.customBaseMs;
      state.timeOffsetMin = snap.timeOffsetMin;
      state.yearOffset = snap.yearOffset;
      state.timelapseOn = snap.timelapseOn;
      state.scrollTop = snap.scrollTop;
      state.focusId = snap.focusId;
    },
  });
  return { state, calls };
}

test("A2: snapshot & Back restores PAUSED custom time, globe3d, scroll, and focus exactly", () => {
  const { state, calls } = makeHarness();
  const ev1 = { id: "Venus:ingress:9:100", kind: "ingress", sign: 9, at: Date.UTC(2027, 0, 7, 8, 48) };
  const ev2 = { id: "Venus:ingress:10:200", kind: "ingress", sign: 10, at: Date.UTC(2027, 1, 2, 10, 0) };

  const seq1 = S.openMySky({ source: "mystar", kind: "event", bodyId: "Venus", eventId: ev1.id, selectedEvent: ev1, events: [ev1, ev2], instantMs: ev1.at });
  assert.equal(S.isActive(), true);
  assert.equal(S.getState().cursorMs, ev1.at, "must land at exact ev.at");

  // Switching to a second event must NOT overwrite original snapshot
  S.selectEvent(ev2);
  assert.equal(S.getState().cursorMs, ev2.at);
  assert.equal(S.getSnapshot().customBaseMs, Date.UTC(2025, 0, 1, 12));
  assert.equal(S.getSnapshot().scrollTop, 310);

  // Drag pauses follow; recenter clears pause
  S.onUserSkyDrag();
  assert.equal(S.isFollowPaused(), true);
  S.recenter();
  assert.equal(S.isFollowPaused(), false);

  // New session bumps seq so old async work is detected stale
  const seq2 = S.openMySky({ source: "mystar", kind: "event", bodyId: "Venus", eventId: ev1.id, selectedEvent: ev1, events: [ev1, ev2], instantMs: ev1.at });
  assert.equal(S.isStale(seq1), true);
  assert.equal(S.isStale(seq2), false);

  // Back restores original state completely
  assert.equal(S.back(), true);
  assert.equal(S.isActive(), false);
  assert.equal(state.tab, "via");
  assert.equal(state.skyMode, "globe3d");
  assert.equal(state.customBaseMs, Date.UTC(2025, 0, 1, 12));
  assert.equal(state.timeOffsetMin, 180);
  assert.equal(state.yearOffset, 2);
  assert.equal(state.timelapseOn, true);
  assert.equal(state.scrollTop, 310);
  assert.equal(state.focusId, "ev-btn-1");
  assert.ok(calls.some((c) => c.fn === "applyRestore" && c.opts.restoreTab === true));
});

test("A2: LIVE session restores LIVE, Now exits private mode, tab-switch cancel keeps destination tab", () => {
  const { state, calls } = makeHarness({ isLive: true, customBaseMs: null, timeOffsetMin: 0, yearOffset: 0, timelapseOn: false, skyMode: "system3d" });

  S.openMySky({
    source: "birth",
    kind: "birth",
    bodyId: "Sun",
    instantMs: Date.UTC(2000, 0, 10, 3, 30),
    observerOverride: { lat: 10.8231, lon: 106.6297, tz: "Asia/Ho_Chi_Minh", locName: "HCMC" },
  });
  assert.equal(S.isPrivateSession(), true);
  assert.equal(S.getObserverOverride().tz, "Asia/Ho_Chi_Minh");

  // Going Now exits private mode and sets LIVE
  S.goNow();
  assert.equal(S.isPrivateSession(), false);
  assert.equal(S.getState().isLive, true);

  // Active tab switch cancels session and preserves destination tab
  S.cancel("tab_switch");
  assert.equal(S.isActive(), false);
  const restoreCall = calls.filter((c) => c.fn === "applyRestore").pop();
  assert.equal(restoreCall.opts.restoreTab, false);
  assert.equal(state.isLive, true);
  assert.equal(state.customBaseMs, null);
});

test("SKY-214: fullView toggles cleanly, Back exits fullView before exiting session, and cancel cleans up", () => {
  const fullCalls = [];
  const { state } = makeHarness();
  S.attach({
    captureSnapshot: () => JSON.parse(JSON.stringify(state)),
    applySession: () => {},
    applyCursor: () => {},
    applySessionFlags: () => {},
    focusCurrentBody: () => {},
    applyNow: () => {},
    applyFullView: (on) => fullCalls.push(on),
    applyRestore: () => {},
  });

  S.openMySky({ source: "birth", kind: "birth", bodyId: "Moon", instantMs: Date.UTC(2000, 0, 10, 3, 30) });
  assert.equal(S.getState().fullView, false);
  assert.equal(S.isFullView(), false);

  S.setFullView(true);
  assert.equal(S.isFullView(), true);
  assert.deepEqual(fullCalls, [true]);

  // First Back exits fullView only, keeping session active
  assert.equal(S.back(), true);
  assert.equal(S.isFullView(), false);
  assert.equal(S.isActive(), true);
  assert.deepEqual(fullCalls, [true, false]);

  // Re-enter fullView, then cancel cleans it up
  S.setFullView(true);
  assert.equal(S.isFullView(), true);
  S.cancel("tab_switch");
  assert.equal(S.isActive(), false);
  assert.equal(S.isFullView(), false);
  assert.deepEqual(fullCalls, [true, false, true, false]);
});
