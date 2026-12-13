(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.SkyPhysicsLabSheet = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const SNAP_STATES = Object.freeze(["peek", "half", "full"]);

  function normalizeSnap(snap) {
    return SNAP_STATES.includes(snap) ? snap : "half";
  }

  function nextSnapCycle(currentSnap) {
    const cur = normalizeSnap(currentSnap);
    const idx = SNAP_STATES.indexOf(cur);
    return SNAP_STATES[(idx + 1) % SNAP_STATES.length];
  }

  function resolveDragSnap({ currentSnap, heightRatio, velocityY, deltaPx }) {
    const cur = normalizeSnap(currentSnap);
    const ratio = Number.isFinite(heightRatio) ? heightRatio : 0.41;
    const vy = Number.isFinite(velocityY) ? velocityY : 0;
    const moved = Math.abs(Number.isFinite(deltaPx) ? deltaPx : 0);

    // Quick tap on handle cycles snaps
    if (moved < 8) {
      return nextSnapCycle(cur);
    }

    // Directional flick velocity thresholds (positive = downward collapse, negative = upward expand)
    if (vy > 0.45) {
      if (cur === "full") return ratio < 0.34 ? "peek" : "half";
      return "peek";
    }
    if (vy < -0.45) {
      if (cur === "peek") return ratio > 0.56 ? "full" : "half";
      return "full";
    }

    // Static position snap thresholds
    if (ratio < 0.25) return "peek";
    if (ratio < 0.58) return "half";
    return "full";
  }

  function applySnapClasses(dockEl, snap) {
    if (!dockEl || !dockEl.classList) return normalizeSnap(snap);
    const next = normalizeSnap(snap);
    for (const s of SNAP_STATES) {
      dockEl.classList.toggle("lab-snap-" + s, s === next);
    }
    dockEl.dataset.snap = next;
    return next;
  }

  function createLabSheet(options) {
    const opts = options || {};
    const dockEl = opts.dockEl || null;
    const handleEl = opts.handleEl || null;
    const headEl = opts.headEl || null;
    const bodyEl = opts.bodyEl || null;
    const snapBtnEl = opts.snapBtnEl || null;
    const onSnapChange = typeof opts.onSnapChange === "function" ? opts.onSnapChange : null;

    let currentSnap = normalizeSnap(opts.initialSnap || "half");
    let dragState = null;

    function syncSnapButton(snap) {
      if (!snapBtnEl) return;
      snapBtnEl.dataset.snap = snap;
      snapBtnEl.setAttribute("aria-expanded", snap === "peek" ? "false" : "true");
    }

    function setSnap(nextSnap, meta) {
      const normalized = applySnapClasses(dockEl, nextSnap);
      const changed = normalized !== currentSnap;
      currentSnap = normalized;
      syncSnapButton(normalized);
      if (onSnapChange && (changed || (meta && meta.force))) {
        onSnapChange(normalized, meta || {});
      }
      return normalized;
    }

    function cycleSnap() {
      return setSnap(nextSnapCycle(currentSnap), { reason: "cycle" });
    }

    function getContainerHeight() {
      const parentH = dockEl && dockEl.parentElement ? dockEl.parentElement.clientHeight : 0;
      const winH = typeof window !== "undefined" ? window.innerHeight : 0;
      return Math.max(320, parentH || winH || 720);
    }

    // Isolate pointer/touch/wheel events from the underlying 3D sky canvas
    if (dockEl && typeof dockEl.addEventListener === "function") {
      const stop = (e) => {
        if (e && typeof e.stopPropagation === "function") e.stopPropagation();
      };
      dockEl.addEventListener("pointerdown", stop, { passive: true });
      dockEl.addEventListener("touchstart", stop, { passive: true });
      dockEl.addEventListener("wheel", stop, { passive: true });
    }

    if (snapBtnEl && typeof snapBtnEl.addEventListener === "function") {
      snapBtnEl.addEventListener("click", (e) => {
        if (e && typeof e.stopPropagation === "function") e.stopPropagation();
        cycleSnap();
      });
    }

    const dragTarget = headEl || handleEl;
    if (dragTarget && dockEl && typeof dragTarget.addEventListener === "function") {
      dragTarget.addEventListener("pointerdown", (e) => {
        if (e && typeof e.stopPropagation === "function") e.stopPropagation();
        if (e && e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
        const hitBtn = e && e.target && e.target.closest ? e.target.closest("button") : null;
        if (hitBtn && hitBtn !== handleEl) return;
        const rect = dockEl.getBoundingClientRect ? dockEl.getBoundingClientRect() : { height: 280 };
        const containerH = getContainerHeight();
        const now = typeof performance !== "undefined" ? performance.now() : Date.now();
        dragState = {
          pointerId: e.pointerId,
          startY: e.clientY,
          lastY: e.clientY,
          lastTime: now,
          velocityY: 0,
          startHeight: Math.max(84, rect.height || Math.round(containerH * 0.41)),
          containerH,
          maxAllowedH: Math.round(containerH * 0.82),
          minAllowedH: 96,
        };
        dockEl.classList.add("is-dragging");
        if (typeof dragTarget.setPointerCapture === "function" && e.pointerId !== undefined) {
          try {
            dragTarget.setPointerCapture(e.pointerId);
          } catch (_) {}
        }
      });

      dragTarget.addEventListener("pointermove", (e) => {
        if (!dragState || (e.pointerId !== undefined && dragState.pointerId !== e.pointerId)) return;
        if (e && typeof e.stopPropagation === "function") e.stopPropagation();
        const now = typeof performance !== "undefined" ? performance.now() : Date.now();
        const dyFromLast = e.clientY - dragState.lastY;
        const dt = Math.max(8, now - dragState.lastTime);
        dragState.velocityY = 0.6 * dragState.velocityY + 0.4 * (dyFromLast / dt);
        dragState.lastY = e.clientY;
        dragState.lastTime = now;

        const totalDeltaY = e.clientY - dragState.startY;
        const liveHeight = Math.max(
          dragState.minAllowedH,
          Math.min(dragState.maxAllowedH, dragState.startHeight - totalDeltaY)
        );
        dockEl.style.maxHeight = Math.round(liveHeight) + "px";
      });

      const endDrag = (e) => {
        if (!dragState || (e.pointerId !== undefined && dragState.pointerId !== e.pointerId)) return;
        if (e && typeof e.stopPropagation === "function") e.stopPropagation();
        const deltaPx = e.clientY - dragState.startY;
        const finalHeight = Math.max(
          dragState.minAllowedH,
          Math.min(dragState.maxAllowedH, dragState.startHeight - deltaPx)
        );
        const heightRatio = finalHeight / dragState.containerH;
        const velocityY = dragState.velocityY;
        dragState = null;

        dockEl.classList.remove("is-dragging");
        dockEl.style.maxHeight = "";
        if (typeof dragTarget.releasePointerCapture === "function" && e.pointerId !== undefined) {
          try {
            dragTarget.releasePointerCapture(e.pointerId);
          } catch (_) {}
        }

        const next = resolveDragSnap({
          currentSnap,
          heightRatio,
          velocityY,
          deltaPx,
        });
        setSnap(next, { reason: "drag" });
      };

      dragTarget.addEventListener("pointerup", endDrag);
      dragTarget.addEventListener("pointercancel", endDrag);
    }

    // Apply initial snap immediately
    setSnap(currentSnap, { force: true, reason: "init" });

    return {
      getSnap: () => currentSnap,
      setSnap,
      cycleSnap,
      scrollToTop: () => {
        if (bodyEl) bodyEl.scrollTop = 0;
      },
    };
  }

  return {
    SNAP_STATES,
    normalizeSnap,
    nextSnapCycle,
    resolveDragSnap,
    applySnapClasses,
    createLabSheet,
  };
});
