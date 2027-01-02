/* SKY-262: Seamless orbit3d <-> system3d zoom math, anti-bounce accumulator,
   moon/non-solar routing, cross-dissolve overlay, and Galactic Motion return ticket.
   Pure functions exported for Node unit tests. */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const ORB_FOV_WIDE_DEG = 46;
  const SYS_FOV_DEG = 50;
  const TAN_SYS_HALF = Math.tan((SYS_FOV_DEG * 0.5) * DEG);

  function orbitFovDeg(dist) {
    const d = Math.max(1.03, Number(dist) || 2.85);
    const zoomT = Math.max(0, Math.min(1, (1.6 - d) / 0.545));
    return ORB_FOV_WIDE_DEG - zoomT * 7;
  }

  /* Match apparent angular radius (planet px diameter / screen height) across orbit3d <-> system3d.
     In orbit3d, planet radius R_orb = 1.0 at distance orbDist with fov = orbitFovDeg(orbDist).
     In system3d, body world radius = bodyWorldR at distance sysDist with fov = 50 deg. */
  function matchSysDist(opts) {
    const orbDist = Math.max(1.03, Number(opts && opts.orbDist) || 3);
    const bodyWorldR = Math.max(1e-6, Number(opts && opts.bodyWorldR) || 0.05);
    const oFov = (opts && opts.orbFovDeg) || orbitFovDeg(orbDist);
    const sFov = (opts && opts.sysFovDeg) || SYS_FOV_DEG;
    const tanO = Math.tan((oFov * 0.5) * DEG);
    const tanS = Math.tan((sFov * 0.5) * DEG);
    return orbDist * bodyWorldR * (tanO / tanS);
  }

  function matchOrbDist(opts) {
    const sysDist = Math.max(1e-6, Number(opts && opts.sysDist) || 1);
    const bodyWorldR = Math.max(1e-6, Number(opts && opts.bodyWorldR) || 0.05);
    const sFov = (opts && opts.sysFovDeg) || SYS_FOV_DEG;
    const tanS = Math.tan((sFov * 0.5) * DEG);
    // Start with wide orbit FOV; refine via monotonic bisection when dist < 1.6 (exact to < 1e-6)
    const wide = (sysDist / bodyWorldR) * (tanS / Math.tan((ORB_FOV_WIDE_DEG * 0.5) * DEG));
    if (wide >= 1.6) return wide;
    const targetH = bodyWorldR / (sysDist * tanS);
    let lo = 1.03, hi = 1.6;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) * 0.5;
      const hMid = 1.0 / (mid * Math.tan((orbitFovDeg(mid) * 0.5) * DEG));
      if (hMid > targetH) lo = mid; else hi = mid;
    }
    return (lo + hi) * 0.5;
  }

  /* Route zoom-out from orbit3d:
     - Earth's Moon -> system3d level "earth" (shows Earth-Moon system first)
     - Planetary moons in SkyMoons -> system3d level "solar" focused on parent planet first
     - Solar System bodies (Sun, planets, Pluto) -> system3d level "solar" focused on that body
     - Non-Solar objects (nebulae, black holes, exoplanets, galaxies) -> "none" (keep old limit) */
  function resolveZoomOutTarget(bodyId, moonsApi, sysIds) {
    const id = String(bodyId || "");
    if (!id) return { kind: "none" };
    if (id === "Earth") return { kind: "solar", bodyId: "Earth", parent: "Earth", level: "earth" };
    if (id === "Moon") return { kind: "moon", bodyId: "Moon", parent: "Earth", level: "earth" };
    if (moonsApi && typeof moonsApi.byId === "function") {
      const m = moonsApi.byId(id);
      if (m && m.parent) {
        return { kind: "moon", bodyId: id, parent: m.parent, level: "solar", moonFocus: id };
      }
    }
    const isSys = sysIds && typeof sysIds.has === "function" ? sysIds.has(id) : false;
    if (isSys) return { kind: "solar", bodyId: id, parent: id, level: "solar" };
    return { kind: "none" };
  }

  /* Anti-bounce cumulative zoom accumulator shared by wheel, pinch, +/- buttons, keyboard, dbltap, slider. */
  function createAccumulator(cfg) {
    const threshold = (cfg && cfg.threshold) || 1.25;
    const resetMs = (cfg && cfg.resetMs) || 700;
    const cooldownMs = (cfg && cfg.cooldownMs) || 550;
    let acc = 1;
    let dir = 0;       // +1 out, -1 in
    let lastAt = 0;
    let lockDir = 0;   // blocked reverse direction during cooldown after a crossing
    let lockUntil = 0;

    return {
      step(wantDir, ratio, now) {
        const t = now != null ? now : Date.now();
        const r = Math.max(1, Number(ratio) || 1);
        if (wantDir !== dir || (t - lastAt) > resetMs) {
          acc = 1;
          dir = wantDir;
        }
        lastAt = t;
        // Anti-bounce: ignore tiny reverse-crossing triggers right after a seam handoff
        if (lockDir && wantDir === lockDir && t < lockUntil) {
          return false;
        }
        acc *= r;
        if (acc >= threshold) {
          acc = 1;
          lockDir = -wantDir;
          lockUntil = t + cooldownMs;
          return true;
        }
        return false;
      },
      reset() {
        acc = 1;
        dir = 0;
        lastAt = 0;
      },
      markCrossed(crossedDir, now) {
        const t = now != null ? now : Date.now();
        acc = 1;
        dir = 0;
        lockDir = -crossedDir;
        lockUntil = t + cooldownMs;
      },
      state() {
        return { acc, dir, lastAt, lockDir, lockUntil };
      },
    };
  }

  /* Return ticket when entering Galactic Motion from orbit3d.
     Automatically cleared if the user manually moves the camera or selects another body. */
  function createMotionTicket() {
    let ticket = null;
    return {
      save(snapshot) {
        ticket = snapshot ? Object.assign({}, snapshot) : null;
        return ticket;
      },
      peek() { return ticket; },
      take() {
        const t = ticket;
        ticket = null;
        return t;
      },
      cancel() { ticket = null; },
    };
  }

  /* Single reusable canvas cross-dissolve overlay (zero allocations per transition, zero leak). */
  let fadeEl = null;
  let fadeTimer = 0;
  let fadeAnim = null;

  function ensureFadeCanvas(stage) {
    if (!stage || !global.document) return null;
    if (fadeEl && fadeEl.parentNode === stage) return fadeEl;
    if (fadeEl && fadeEl.parentNode) fadeEl.parentNode.removeChild(fadeEl);
    fadeEl = global.document.createElement("canvas");
    fadeEl.id = "uz-fade";
    fadeEl.className = "uz-fade";
    fadeEl.setAttribute("aria-hidden", "true");
    fadeEl.hidden = true;
    stage.appendChild(fadeEl);
    return fadeEl;
  }

  function snapshotAndFade(opts) {
    if (!global.document) return;
    const o = opts || {};
    if (o.reduced) return;
    const stage = o.stage || global.document.getElementById("sky-stage");
    const src = o.source || global.document.getElementById("sky-webgl-canvas");
    if (!stage || !src || !src.width || !src.height) return;
    const ov = ensureFadeCanvas(stage);
    if (!ov) return;
    try {
      if (fadeAnim) { fadeAnim.cancel(); fadeAnim = null; }
      clearTimeout(fadeTimer);
      ov.width = src.width;
      ov.height = src.height;
      const ctx = ov.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, ov.width, ov.height);
      ctx.drawImage(src, 0, 0, ov.width, ov.height);
      ov.style.opacity = "1";
      ov.hidden = false;
      const dur = o.durationMs || 260;
      if (typeof ov.animate === "function") {
        fadeAnim = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" });
        fadeAnim.onfinish = () => {
          ov.hidden = true;
          ctx.clearRect(0, 0, ov.width, ov.height);
          fadeAnim = null;
        };
      }
      fadeTimer = setTimeout(() => {
        ov.hidden = true;
        try { ctx.clearRect(0, 0, ov.width, ov.height); } catch (_) {}
        fadeAnim = null;
      }, dur + 80);
    } catch (_) {
      if (ov) ov.hidden = true;
    }
  }

  const MOTION_ICON = '<svg class="uz-motion-ic" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12c0-1.6 1.3-2.9 2.9-2.9 2.6 0 4.3 2.5 3.6 5.2-.9 3.6-4.7 5.7-8.4 4.8-4.7-1.1-7.4-6-6.1-10.6C5.5 3.5 11.1.8 16.2 2.4"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>';

  const api = {
    ORB_FOV_WIDE_DEG,
    SYS_FOV_DEG,
    TAN_SYS_HALF,
    orbitFovDeg,
    matchSysDist,
    matchOrbDist,
    resolveZoomOutTarget,
    createAccumulator,
    createMotionTicket,
    snapshotAndFade,
    MOTION_ICON,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyUnifiedZoom = api;
})(typeof window !== "undefined" ? window : globalThis);
