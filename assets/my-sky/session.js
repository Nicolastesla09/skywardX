/* SkyMySkySession (SKY-204 A2): Temporary session controller for My Cosmic Journey.
   Captures a minimal deliberate snapshot before entering My Sky (never clones full state or WebGL objects).
   Switching between events does NOT overwrite the original snapshot.
   Tab switches cancel the session cleanly without forcing return to the old tab.
   Back restores the exact prior state (LIVE -> live clock, PAUSED -> previous custom instant).
   Pure UMD: module.exports under Node, window.SkyMySkySession in the browser. */
(function (global) {
  "use strict";

  let host = null;
  let seq = 0;
  let snapshot = null;
  let session = null;
  const listeners = new Set();

  function emit() {
    const cur = getState();
    listeners.forEach((fn) => {
      try { fn(cur); } catch (_) { /* listener isolation */ }
    });
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function attach(h) {
    host = h || null;
  }

  function takeSnapshot() {
    if (!host || typeof host.captureSnapshot !== "function") return null;
    const raw = host.captureSnapshot();
    if (!raw || typeof raw !== "object") return null;
    // Deliberate minimal copy of plain scalar/string fields only.
    return {
      tab: raw.tab || "via",
      skyMode: raw.skyMode || "dome2d",
      viewAz: Number.isFinite(raw.viewAz) ? raw.viewAz : 180,
      viewAlt: Number.isFinite(raw.viewAlt) ? raw.viewAlt : 26,
      fov: Number.isFinite(raw.fov) ? raw.fov : 64,
      globeZoom: Number.isFinite(raw.globeZoom) ? raw.globeZoom : 1,
      targetGlobeZoom: Number.isFinite(raw.targetGlobeZoom) ? raw.targetGlobeZoom : 1,
      lockedTargetId: raw.lockedTargetId || null,
      isLive: !!raw.isLive,
      customBaseMs: raw.customBaseMs === null || !Number.isFinite(raw.customBaseMs) ? null : raw.customBaseMs,
      timeOffsetMin: Number.isFinite(raw.timeOffsetMin) ? raw.timeOffsetMin : 0,
      yearOffset: Number.isFinite(raw.yearOffset) ? raw.yearOffset : 0,
      cosmicEpoch: raw.cosmicEpoch || "now",
      cosmicEpochYears: Number.isFinite(raw.cosmicEpochYears) ? raw.cosmicEpochYears : 0,
      timelapseOn: !!raw.timelapseOn,
      xrayMode: !!raw.xrayMode,
      atmosphereOn: !!raw.atmosphereOn,
      showConstellations: !!raw.showConstellations,
      showConstellationArt: !!raw.showConstellationArt,
      showLabels: !!raw.showLabels,
      showEcliptic: !!raw.showEcliptic,
      scrollTop: Number.isFinite(raw.scrollTop) ? raw.scrollTop : 0,
      focusId: raw.focusId || "",
      observer: raw.observer ? {
        lat: Number(raw.observer.lat),
        lon: Number(raw.observer.lon),
        tz: raw.observer.tz || "",
        locName: raw.observer.locName || "",
        cc: raw.observer.cc || "",
      } : null,
    };
  }

  function restoreSnapshot(snap, opts) {
    if (!snap || !host || typeof host.applyRestore !== "function") return;
    host.applyRestore(snap, opts || { restoreTab: true, restoreScroll: true, restoreFocus: true });
  }

  function openMySky(opts) {
    opts = opts || {};
    seq++;
    if (!session) {
      snapshot = takeSnapshot();
    }
    const nowMs = Number.isFinite(opts.capturedNowMs) ? opts.capturedNowMs : Date.now();
    const targetMs = Number.isFinite(opts.instantMs) ? opts.instantMs : nowMs;
    const rangeDays = Number.isFinite(opts.rangeDays) && opts.rangeDays > 0
      ? opts.rangeDays
      : (opts.bodyId === "Moon" ? 30 : 30);

    const prevMode = session && session.trackMode ? session.trackMode : "stars";
    session = {
      seq,
      source: opts.source || "mystar", // mystar | birth | two_skies | shared
      kind: opts.kind || "event",      // event | find | birth | compare | shared
      personId: opts.personId || "",
      bodyId: opts.bodyId || "Sun",
      eventId: opts.eventId || null,
      selectedEvent: opts.selectedEvent || null,
      events: Array.isArray(opts.events) ? opts.events.slice() : [],
      capturedNowMs: nowMs,
      eventMs: opts.selectedEvent && Number.isFinite(opts.selectedEvent.at) ? opts.selectedEvent.at : targetMs,
      cursorMs: targetMs,
      isLive: opts.isLive === true,
      rangeDays,
      trackMode: opts.trackMode === "tonight" ? "tonight" : (opts.kind === "birth" ? "stars" : prevMode),
      followPaused: false,
      fullView: false,
      playing: false,
      playSpeedMsPerSec: opts.bodyId === "Moon" ? 6 * 3600e3 : 2 * 86400e3,
      observerOverride: opts.observerOverride ? {
        lat: Number(opts.observerOverride.lat),
        lon: Number(opts.observerOverride.lon),
        tz: opts.observerOverride.tz || "",
        locName: opts.observerOverride.locName || "",
        cc: opts.observerOverride.cc || "",
        isSample: !!opts.observerOverride.isSample,
      } : null,
      birthContext: opts.birthContext || null,
      starsBehindDaylight: false,
      showBirthMarkers: opts.kind === "birth",
      showRealConstellations: false,
      showTropicalBands: false,
      layers: {
        astronomy: true,
        vietnamese: !!opts.vietnameseLayer,
        western: !!opts.westernLayer,
      },
      moonMonthOffset: 0,
      bestViewActive: false,
      bestViewInfo: null,
      privateSession: opts.privateSession !== undefined
        ? !!opts.privateSession
        : (opts.kind === "birth" || opts.kind === "compare" || opts.source === "birth" || opts.source === "two_skies"),
      twoSkies: opts.twoSkies || null,
      tetNotice: null,
      topic: opts.topic || "general",
    };

    if (host && typeof host.applySession === "function") {
      host.applySession(getState(), { initial: true, focusBody: true, calmIntro: !!opts.calmIntro });
    }
    emit();
    return session.seq;
  }

  function selectEvent(ev) {
    if (!session || !ev || !Number.isFinite(ev.at)) return false;
    session.selectedEvent = ev;
    session.eventId = ev.id || null;
    session.eventMs = ev.at;
    session.cursorMs = ev.at;
    session.isLive = false;
    session.playing = false;
    session.bestViewActive = false;
    session.followPaused = false;
    if (host && typeof host.applySession === "function") {
      host.applySession(getState(), { initial: false, focusBody: true });
    }
    emit();
    return true;
  }

  function setCursorMs(ms, opts) {
    if (!session || !Number.isFinite(ms)) return false;
    opts = opts || {};
    session.cursorMs = Math.round(ms);
    session.isLive = false;
    session.bestViewActive = false;
    if (opts.pausePlay) session.playing = false;
    if (host && typeof host.applyCursor === "function") {
      host.applyCursor(getState(), opts);
    }
    emit();
    return true;
  }

  function setBestViewingMoment(info) {
    if (!session) return false;
    session.bestViewInfo = info || null;
    if (info && info.ok && Number.isFinite(info.ms)) {
      session.cursorMs = info.ms;
      session.isLive = false;
      session.playing = false;
      session.bestViewActive = true;
      session.followPaused = false;
      if (host && typeof host.applySession === "function") {
        host.applySession(getState(), { initial: false, focusBody: true });
      }
    }
    emit();
    return !!(info && info.ok);
  }

  function returnToEvent() {
    if (!session || !Number.isFinite(session.eventMs)) return false;
    session.cursorMs = session.eventMs;
    session.isLive = false;
    session.playing = false;
    session.bestViewActive = false;
    session.followPaused = false;
    if (host && typeof host.applySession === "function") {
      host.applySession(getState(), { initial: false, focusBody: true });
    }
    emit();
    return true;
  }

  function setTrackMode(mode) {
    if (!session) return false;
    session.trackMode = mode === "tonight" ? "tonight" : "stars";
    emit();
    return true;
  }

  function setRangeDays(days) {
    if (!session || !Number.isFinite(days) || days <= 0) return false;
    session.rangeDays = days;
    emit();
    return true;
  }

  function setLayer(name, on) {
    if (!session || !(name in session.layers)) return false;
    session.layers[name] = !!on;
    emit();
    return true;
  }

  function patch(obj) {
    if (!session || !obj || typeof obj !== "object") return false;
    Object.keys(obj).forEach((k) => {
      if (k === "seq" || k === "layers") return;
      session[k] = obj[k];
    });
    if (obj.layers && typeof obj.layers === "object") {
      Object.assign(session.layers, obj.layers);
    }
    if (host && typeof host.applySessionFlags === "function") {
      host.applySessionFlags(getState());
    }
    emit();
    return true;
  }

  function onUserSkyDrag() {
    if (!session || session.followPaused) return;
    session.followPaused = true;
    emit();
  }

  function recenter() {
    if (!session) return false;
    session.followPaused = false;
    if (host && typeof host.focusCurrentBody === "function") {
      host.focusCurrentBody(getState());
    }
    emit();
    return true;
  }

  function goNow() {
    if (!session) return false;
    const now = Date.now();
    session.cursorMs = now;
    session.capturedNowMs = now;
    session.isLive = true;
    session.playing = false;
    session.privateSession = false;
    session.bestViewActive = false;
    session.followPaused = false;
    if (host && typeof host.applyNow === "function") {
      host.applyNow(getState());
    }
    emit();
    return true;
  }

  function setFullView(on) {
    if (!session) return false;
    const next = !!on;
    if (session.fullView === next) return true;
    session.fullView = next;
    if (host && typeof host.applyFullView === "function") {
      host.applyFullView(next, getState());
    }
    emit();
    return true;
  }

  function back() {
    if (!session) return false;
    if (session.fullView) {
      setFullView(false);
      return true;
    }
    seq++;
    const snap = snapshot;
    session = null;
    snapshot = null;
    restoreSnapshot(snap, { restoreTab: true, restoreScroll: true, restoreFocus: true });
    emit();
    return true;
  }

  function cancel(reason) {
    if (!session) return false;
    if (session.fullView && host && typeof host.applyFullView === "function") {
      host.applyFullView(false, null);
    }
    seq++;
    const snap = snapshot;
    session = null;
    snapshot = null;
    // Active tab switch keeps destination tab; only restore sky/time/observer/layers!
    const keepTab = reason === "tab_switch";
    restoreSnapshot(snap, { restoreTab: !keepTab, restoreScroll: !keepTab, restoreFocus: !keepTab, reason: reason || "cancel" });
    emit();
    return true;
  }

  function getState() {
    return session ? Object.assign({}, session, { layers: Object.assign({}, session.layers) }) : null;
  }

  function getSnapshot() {
    return snapshot ? Object.assign({}, snapshot, { observer: snapshot.observer ? Object.assign({}, snapshot.observer) : null }) : null;
  }

  function getObserverOverride() {
    return session && session.observerOverride ? session.observerOverride : null;
  }

  function isActive() { return !!session; }
  function isPrivateSession() { return !!(session && session.privateSession); }
  function isFollowPaused() { return !!(session && session.followPaused); }
  function isFullView() { return !!(session && session.fullView); }
  function isStale(s) { return s !== seq; }

  const api = {
    attach,
    onChange,
    openMySky,
    selectEvent,
    setCursorMs,
    setBestViewingMoment,
    returnToEvent,
    setTrackMode,
    setRangeDays,
    setLayer,
    patch,
    onUserSkyDrag,
    recenter,
    setFullView,
    goNow,
    back,
    cancel,
    getState,
    getSnapshot,
    getObserverOverride,
    isActive,
    isPrivateSession,
    isFollowPaused,
    isFullView,
    isStale,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMySkySession = api;
})(typeof window !== "undefined" ? window : globalThis);
