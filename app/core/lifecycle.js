(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyLifecycle = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const QUALITY_PRESETS = {
    high: { maxDpr: 2.0 },
    medium: { maxDpr: 1.5 },
    low: { maxDpr: 1.0 },
  };
  const TIER_ORDER = ["low", "medium", "high"];

  function createRenderLoop(opts) {
    const cfg = opts || {};
    const onFrame = typeof cfg.onFrame === "function" ? cfg.onFrame : function () {};
    const isActive = typeof cfg.isActive === "function" ? cfg.isActive : function () { return true; };
    const onQualityChange = typeof cfg.onQualityChange === "function" ? cfg.onQualityChange : function () {};
    // SKY-051: frames per second to draw at most (0 = every refresh). A 120 Hz phone otherwise renders 120 frames a second and heats up.
    const fpsCap = typeof cfg.fpsCap === "function" ? cfg.fpsCap : function () { return 0; };
    const lowThresholdMs = typeof cfg.lowThresholdMs === "number" ? cfg.lowThresholdMs : 38;
    const recoverThresholdMs = typeof cfg.recoverThresholdMs === "number" ? cfg.recoverThresholdMs : 20;
    const degradeFrames = typeof cfg.degradeFrames === "number" ? cfg.degradeFrames : 20;
    const recoverFrames = typeof cfg.recoverFrames === "number" ? cfg.recoverFrames : 60;
    const doc = cfg.doc !== undefined ? cfg.doc : (typeof document !== "undefined" ? document : null);
    const win = cfg.win !== undefined ? cfg.win : (typeof window !== "undefined" ? window : globalThis);

    const raf = (win && typeof win.requestAnimationFrame === "function")
      ? win.requestAnimationFrame.bind(win)
      : (cb) => setTimeout(() => cb(Date.now()), 16);
    const caf = (win && typeof win.cancelAnimationFrame === "function")
      ? win.cancelAnimationFrame.bind(win)
      : (id) => clearTimeout(id);

    let rafId = null;
    let running = false;
    let destroyed = false;
    let qualityTier = "high";
    let emaMs = 16.7;
    let lastTs = 0;
    let slowStreak = 0;
    let fastStreak = 0;

    function canRunNow() {
      if (destroyed) return false;
      if (doc && doc.hidden) return false;
      return Boolean(isActive());
    }

    function stop() {
      if (rafId !== null) {
        try { caf(rafId); } catch (_) {}
        rafId = null;
      }
      running = false;
      lastTs = 0;
    }

    function stepQuality(nextTier) {
      if (nextTier === qualityTier) return;
      qualityTier = nextTier;
      slowStreak = 0;
      fastStreak = 0;
      try { onQualityChange(qualityTier); } catch (_) {}
    }

    function tick(ts) {
      rafId = null;
      if (!canRunNow()) {
        stop();
        return;
      }
      const nowTs = typeof ts === "number" ? ts : Date.now();
      let cap = 0;
      try { cap = Number(fpsCap()) || 0; } catch (_) { cap = 0; }
      const targetMs = cap > 0 ? 1000 / cap : 0;
      // skip this refresh: too soon after the last drawn frame (2 ms slack so a 60 Hz screen keeps every frame at cap 60)
      if (targetMs > 0 && lastTs > 0 && nowTs - lastTs < targetMs - 2) {
        if (canRunNow() && running) rafId = raf(tick); else stop();
        return;
      }
      if (lastTs > 0) {
        const dtMs = nowTs - lastTs;
        if (dtMs > 0 && dtMs <= 250) {
          emaMs = 0.2 * dtMs + 0.8 * emaMs;
          if (emaMs > Math.max(lowThresholdMs, targetMs * 1.4)) {
            slowStreak += 1;
            fastStreak = 0;
            if (slowStreak >= degradeFrames) {
              const idx = TIER_ORDER.indexOf(qualityTier);
              if (idx > 0) stepQuality(TIER_ORDER[idx - 1]);
              else slowStreak = 0;
            }
          } else if (emaMs < Math.max(recoverThresholdMs, targetMs * 1.15)) {
            fastStreak += 1;
            slowStreak = 0;
            if (fastStreak >= recoverFrames) {
              const idx = TIER_ORDER.indexOf(qualityTier);
              if (idx < TIER_ORDER.length - 1) stepQuality(TIER_ORDER[idx + 1]);
              else fastStreak = 0;
            }
          } else {
            slowStreak = 0;
            fastStreak = 0;
          }
        }
      }
      lastTs = nowTs;
      try {
        onFrame(nowTs);
      } finally {
        if (canRunNow() && running) {
          rafId = raf(tick);
        } else {
          stop();
        }
      }
    }

    function start() {
      if (!canRunNow()) {
        stop();
        return false;
      }
      if (!running) {
        running = true;
        lastTs = 0;
        rafId = raf(tick);
      }
      return true;
    }

    function wake() {
      return start();
    }

    function handleVisibility() {
      if (doc && doc.hidden) stop();
      else wake();
    }

    if (doc && typeof doc.addEventListener === "function") {
      doc.addEventListener("visibilitychange", handleVisibility);
    }

    function destroy() {
      destroyed = true;
      stop();
      if (doc && typeof doc.removeEventListener === "function") {
        doc.removeEventListener("visibilitychange", handleVisibility);
      }
    }

    return {
      start,
      stop,
      wake,
      destroy,
      isRunning: () => running,
      getState: () => ({ running, qualityTier, emaMs, slowStreak, fastStreak }),
    };
  }

  function attachWebGLRecovery(opts) {
    const cfg = opts || {};
    const win = cfg.win || (typeof window !== "undefined" ? window : globalThis);
    const doc = cfg.doc || (typeof document !== "undefined" ? document : null);
    const getLang = typeof cfg.getLang === "function" ? cfg.getLang : function () { return "vi"; };
    const onRetry = typeof cfg.onRetry === "function" ? cfg.onRetry : function () {};
    if (!win || !doc) return { detach: function () {} };

    function ensureBanner() {
      let banner = doc.getElementById("webgl-recovery-banner");
      if (banner) return banner;
      banner = doc.createElement("div");
      banner.id = "webgl-recovery-banner";
      banner.setAttribute("role", "status");
      banner.setAttribute("aria-live", "polite");
      banner.style.cssText = "position:fixed;inset:auto 12px 74px 12px;z-index:80;padding:12px 14px;border-radius:14px;background:rgba(7,9,15,0.95);border:1px solid rgba(223,188,114,0.55);color:#f4f0e8;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 12px 30px rgba(0,0,0,0.55);";

      const msg = doc.createElement("span");
      msg.id = "webgl-recovery-msg";
      msg.style.cssText = "font-size:13.5px;line-height:1.4;";

      const btn = doc.createElement("button");
      btn.id = "btn-webgl-retry";
      btn.type = "button";
      btn.style.cssText = "min-height:44px;min-width:96px;padding:8px 14px;border-radius:10px;border:none;background:#dfbc72;color:#07090f;font-weight:700;font-size:13px;cursor:pointer;flex-shrink:0;";
      btn.addEventListener("click", () => { onRetry(); });

      banner.appendChild(msg);
      banner.appendChild(btn);
      (doc.body || doc.documentElement).appendChild(banner);
      return banner;
    }

    function showBanner() {
      const banner = ensureBanner();
      const isEn = getLang() === "en";
      const msg = doc.getElementById("webgl-recovery-msg");
      const btn = doc.getElementById("btn-webgl-retry");
      if (msg) {
        msg.textContent = isEn
          ? "3D WebGL context was paused by the OS. Tap Retry to restore the night sky."
          : "Ngữ cảnh đồ họa 3D WebGL vừa tạm ngưng. Nhấn Thử lại để khôi phục bầu trời.";
      }
      if (btn) btn.textContent = isEn ? "Retry 3D" : "Thử lại 3D";
      banner.hidden = false;
      banner.style.display = "flex";
    }

    function hideBanner() {
      const banner = doc.getElementById("webgl-recovery-banner");
      if (banner) {
        banner.hidden = true;
        banner.style.display = "none";
      }
    }

    win.addEventListener("skyglcontextlost", showBanner);
    win.addEventListener("skyglrestored", hideBanner);

    return {
      showBanner,
      hideBanner,
      detach() {
        win.removeEventListener("skyglcontextlost", showBanner);
        win.removeEventListener("skyglrestored", hideBanner);
      },
    };
  }

  async function clearAppCachesPreservingProfile(opts) {
    const cfg = opts || {};
    const cachesObj = cfg.cachesObj !== undefined ? cfg.cachesObj : (typeof caches !== "undefined" ? caches : null);
    const swNavigator = cfg.swNavigator !== undefined ? cfg.swNavigator : (typeof navigator !== "undefined" ? navigator : null);
    const deletedCaches = [];
    let unregisteredWorkers = 0;

    if (cachesObj && typeof cachesObj.keys === "function") {
      const keys = await cachesObj.keys();
      for (const k of keys) {
        if (String(k).startsWith("skywardx-")) {
          const ok = await cachesObj.delete(k);
          if (ok !== false) deletedCaches.push(k);
        }
      }
    }

    if (swNavigator && swNavigator.serviceWorker && typeof swNavigator.serviceWorker.getRegistrations === "function") {
      const regs = await swNavigator.serviceWorker.getRegistrations();
      for (const r of regs) {
        if (r && typeof r.unregister === "function") {
          await r.unregister();
          unregisteredWorkers += 1;
        }
      }
    }

    return { deletedCaches, unregisteredWorkers };
  }

  function renderBootRecoveryScreen(doc, lang, err, onRetry, onClearCache) {
    if (!doc) return null;
    const isEn = lang === "en";
    let screen = doc.getElementById("boot-recovery-screen");
    if (!screen) {
      screen = doc.createElement("div");
      screen.id = "boot-recovery-screen";
      screen.setAttribute("role", "alertdialog");
      screen.style.cssText = "position:fixed;inset:0;z-index:999;background:#07090f;color:#f4f0e8;display:flex;align-items:center;justify-content:center;padding:24px;";
      const card = doc.createElement("div");
      card.style.cssText = "max-width:420px;width:100%;padding:20px;border-radius:16px;background:#0f1524;border:1px solid rgba(223,188,114,0.45);display:flex;flex-direction:column;gap:12px;";

      const title = doc.createElement("h2");
      title.id = "boot-recovery-title";
      title.style.cssText = "margin:0;font-size:18px;font-weight:700;color:#dfbc72;";

      const body = doc.createElement("p");
      body.id = "boot-recovery-body";
      body.style.cssText = "margin:0;font-size:14px;line-height:1.5;color:#d6deed;";

      const errLine = doc.createElement("p");
      errLine.id = "boot-recovery-err";
      errLine.style.cssText = "margin:0;padding:8px 10px;border-radius:8px;background:rgba(255,90,90,0.12);font-family:monospace;font-size:12px;color:#ffb4b4;word-break:break-word;";

      const actions = doc.createElement("div");
      actions.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;";

      const retryBtn = doc.createElement("button");
      retryBtn.id = "btn-boot-retry";
      retryBtn.type = "button";
      retryBtn.style.cssText = "flex:1;min-height:44px;padding:10px 14px;border-radius:10px;border:none;background:#dfbc72;color:#07090f;font-weight:700;font-size:14px;cursor:pointer;";
      retryBtn.addEventListener("click", () => { if (onRetry) onRetry(); });

      const resetBtn = doc.createElement("button");
      resetBtn.id = "btn-boot-clear-cache";
      resetBtn.type = "button";
      resetBtn.style.cssText = "flex:1;min-height:44px;padding:10px 14px;border-radius:10px;border:1px solid rgba(65,200,168,0.55);background:rgba(65,200,168,0.14);color:#6ce3c5;font-weight:700;font-size:14px;cursor:pointer;";
      resetBtn.addEventListener("click", () => { if (onClearCache) onClearCache(); });

      actions.appendChild(retryBtn);
      actions.appendChild(resetBtn);
      card.appendChild(title);
      card.appendChild(body);
      card.appendChild(errLine);
      card.appendChild(actions);
      screen.appendChild(card);
      (doc.body || doc.documentElement).appendChild(screen);
    }

    const titleEl = doc.getElementById("boot-recovery-title");
    const bodyEl = doc.getElementById("boot-recovery-body");
    const errEl = doc.getElementById("boot-recovery-err");
    const retryEl = doc.getElementById("btn-boot-retry");
    const resetEl = doc.getElementById("btn-boot-clear-cache");
    if (titleEl) titleEl.textContent = isEn ? "Safe Startup Recovery" : "Khôi phục Khởi động An toàn";
    if (bodyEl) {
      bodyEl.textContent = isEn
        ? "SkywardX hit an unexpected startup error. Your saved profiles and local charts remain untouched."
        : "SkywardX gặp sự cố khi khởi động. Hồ sơ bản mệnh và dữ liệu cá nhân trên máy vẫn được giữ nguyên.";
    }
    if (errEl) errEl.textContent = String((err && err.message) || err || "boot_failed").slice(0, 180);
    if (retryEl) retryEl.textContent = isEn ? "Reload App" : "Tải lại ứng dụng";
    if (resetEl) resetEl.textContent = isEn ? "Clear App Cache" : "Xóa Cache ứng dụng";
    return screen;
  }

  function runSafeBoot(bootFn, opts) {
    const cfg = opts || {};
    const doc = cfg.doc !== undefined ? cfg.doc : (typeof document !== "undefined" ? document : null);
    const getLang = typeof cfg.getLang === "function" ? cfg.getLang : function () { return "vi"; };
    const reloadFn = typeof cfg.reloadFn === "function"
      ? cfg.reloadFn
      : function () { if (typeof location !== "undefined" && location.reload) location.reload(); };
    try {
      bootFn();
      return { ok: true };
    } catch (err) {
      try { console.error("SkywardX safe boot caught error:", err); } catch (_) {}
      renderBootRecoveryScreen(
        doc,
        getLang(),
        err,
        reloadFn,
        async () => {
          await clearAppCachesPreservingProfile({
            cachesObj: cfg.cachesObj,
            swNavigator: cfg.swNavigator,
          });
          if (typeof cfg.onResetCache === "function") cfg.onResetCache();
          reloadFn();
        }
      );
      return { ok: false, error: err };
    }
  }

  return {
    QUALITY_PRESETS,
    createRenderLoop,
    attachWebGLRecovery,
    clearAppCachesPreservingProfile,
    renderBootRecoveryScreen,
    runSafeBoot,
  };
});
