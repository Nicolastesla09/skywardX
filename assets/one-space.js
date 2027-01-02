/* SKY-267: Pure helpers & coordination layer unifying Du hành (cockpit3d), Bề mặt (orbit3d), and Vũ trụ (system3d).
   Exported cleanly for Node unit tests. */
(function (global) {
  "use strict";

  const MIN_SYSTEM_RADAR_PX = 18;
  const SHARED_MW_SCALE = 0.36; // Unified calm Milky Way dimming across orbit3d, cockpit3d, system3d

  function is3DMode(mode) {
    return mode === "orbit3d" || mode === "cockpit3d" || mode === "system3d";
  }

  /* Should the radar ring + numeric callouts be shown right now?
     - Never when immersive (#btn-immersive) is active
     - orbit3d: yes
     - cockpit3d: ONLY when arrived (progress >= 0.995 or phase === "arrived"); flying shows telemetry only
     - system3d: ONLY when an object is selected AND projected radius >= MIN_SYSTEM_RADAR_PX */
  function shouldShowRadar(opts) {
    const o = opts || {};
    if (o.immersive) return false;
    const m = o.skyMode;
    if (m === "orbit3d") return true;
    if (m === "cockpit3d") {
      if (o.ckPhase === "flying" || o.ckPhase === "parked") return false;
      return o.ckPhase === "arrived" || Number(o.ckProgress) >= 0.995;
    }
    if (m === "system3d") {
      return !!(o.sysSelectedId && Number(o.sysRadiusPx) >= MIN_SYSTEM_RADAR_PX);
    }
    return false;
  }

  /* Smart travel routing from Bề mặt or Vũ trụ:
     - Already at the exact destination -> do NOT re-fly from Earth; notify user & let them pick another target
     - Currently at another object -> fly directly FROM that current object
     - Otherwise -> normal Earth-based route */
  function resolveTravelAction(opts) {
    const o = opts || {};
    const destId = String(o.destId || "");
    const curId = String(o.currentBodyId || "");
    const m = o.currentMode;
    if (!destId) return { action: "pick" };
    if (m === "orbit3d" && curId && curId === destId) {
      return { action: "already_here", targetId: destId };
    }
    if (m === "cockpit3d" && (o.ckPhase === "arrived" || Number(o.ckProgress) >= 0.995) && curId === destId) {
      return { action: "already_here", targetId: destId };
    }
    if (m === "orbit3d" && curId && curId !== destId) {
      return { action: "fly_from_here", originId: curId, targetId: destId };
    }
    if (m === "system3d" && o.sysFocusId && o.sysFocusId !== destId) {
      return { action: "fly_from_here", originId: String(o.sysFocusId), targetId: destId };
    }
    return { action: "fly_normal", targetId: destId };
  }

  /* Replace blank "--" bottom bar readouts with truthful live text */
  function safeBottomMeta(raw, fallback) {
    const s = String(raw || "").trim();
    if (!s || s === "--" || s === "—" || /^⏳\s*--$/.test(s)) return fallback || "";
    return s;
  }

  /* Keep radar callouts out of UI obstacles (left cards, right rail, bottom bars, top bar). */
  function avoidObstacleRect(box, obs, bounds) {
    const pad = 8;
    const x0 = obs.left - pad, y0 = obs.top - pad, x1 = obs.right + pad, y1 = obs.bottom + pad;
    const hit = !(box.x + box.w <= x0 || box.x >= x1 || box.y + box.h <= y0 || box.y >= y1);
    if (!hit) return box;
    const next = { x: box.x, y: box.y, w: box.w, h: box.h };
    // Try shifting right if obstacle is on left half, else left; clamp inside stage bounds
    const obsCx = (obs.left + obs.right) * 0.5;
    const stageCx = (bounds.minX + bounds.maxX) * 0.5;
    if (obsCx < stageCx) {
      const rightX = x1;
      if (rightX + box.w <= bounds.maxX) { next.x = rightX; return next; }
    } else {
      const leftX = x0 - box.w;
      if (leftX >= bounds.minX) { next.x = leftX; return next; }
    }
    // Otherwise shift vertically clear of the obstacle
    const upY = y0 - box.h;
    const dnY = y1;
    if (Math.abs(box.y - upY) <= Math.abs(dnY - box.y) && upY >= bounds.minY) next.y = upY;
    else if (dnY + box.h <= bounds.maxY) next.y = dnY;
    else if (upY >= bounds.minY) next.y = upY;
    return next;
  }

  /* Inject pure-crimson luminance SVG filter (G=0, B=0) so red night vision never turns bright cream planets green/yellow */
  function ensureCrimsonFilter() {
    const doc = global.document;
    if (!doc || !doc.body || doc.getElementById("os-nv-svg")) return;
    const ns = "http://www.w3.org/2000/svg";
    const svg = doc.createElementNS(ns, "svg");
    svg.id = "os-nv-svg";
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;";
    const defs = doc.createElementNS(ns, "defs");
    const filt = doc.createElementNS(ns, "filter");
    filt.id = "os-crimson";
    filt.setAttribute("color-interpolation-filters", "sRGB");
    const mat = doc.createElementNS(ns, "feColorMatrix");
    mat.setAttribute("type", "matrix");
    mat.setAttribute("values", "0.2126 0.7152 0.0722 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0");
    filt.appendChild(mat);
    defs.appendChild(filt);
    svg.appendChild(defs);
    doc.body.appendChild(svg);
  }

  /* Shared mode-change sync hook (keeps html.os-3d & html.os-ck-arrived strictly accurate) */
  function syncModeClasses(opts) {
    const doc = global.document;
    if (!doc || !doc.documentElement) return;
    ensureCrimsonFilter();
    const o = opts || {};
    const html = doc.documentElement;
    html.classList.toggle("os-3d", is3DMode(o.skyMode));
    const arrived = o.skyMode === "cockpit3d" && (o.ckPhase === "arrived" || Number(o.ckProgress) >= 0.995);
    html.classList.toggle("os-ck-arrived", arrived);
    // Keep the single immersive toggle button accessible across all 3D modes
    const profBtn = doc.getElementById("sys-btn-profile");
    if (profBtn) {
      profBtn.hidden = !(o.skyMode === "system3d" && o.sysSelectedId);
      const lbl = profBtn.querySelector("span:last-child");
      if (lbl) lbl.textContent = o.lang === "en" ? "Profile" : "Hồ sơ";
    }
  }

  const api = {
    MIN_SYSTEM_RADAR_PX,
    SHARED_MW_SCALE,
    is3DMode,
    shouldShowRadar,
    resolveTravelAction,
    safeBottomMeta,
    avoidObstacleRect,
    syncModeClasses,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyOneSpace = api;
})(typeof window !== "undefined" ? window : globalThis);
