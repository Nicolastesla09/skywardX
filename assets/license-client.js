/* ==========================================================================
   SKYWARD v3.1 — Client License Gatekeeper, Signed R2 Asset Loader,
   Clean 4K PNG / 1080p Clip Exporter & Shareable Preset Encoder
   ========================================================================== */
(function (global) {
  "use strict";

  const ACT_KEY = "skyward_v31_activation_id";
  const LIC_CACHE_KEY = "skyward_v31_license_cache";
  const PORTAL_URL = "https://polar.sh/purchases";

  function defaultApiBase() {
    if (global && global.SKYWARD_API_BASE) return String(global.SKYWARD_API_BASE).replace(/\/+$/, "");
    try {
      const h = global.location && global.location.hostname || "";
      if (h === "skywardx.app" || h.endsWith(".skywardx.app")) return "https://api.skywardx.app";
    } catch (_) {}
    return "https://api.skywardx.app";
  }

  function randomUuid() {
    try {
      if (global.crypto && typeof global.crypto.randomUUID === "function") return global.crypto.randomUUID();
    } catch (_) {}
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function storageGet(k) { try { return global.localStorage ? global.localStorage.getItem(k) : null; } catch (_) { return null; } }
  function storageSet(k, v) { try { if (global.localStorage) global.localStorage.setItem(k, v); } catch (_) {} }
  function storageDel(k) { try { if (global.localStorage) global.localStorage.removeItem(k); } catch (_) {} }

  function getOrCreateActivationId() {
    let id = storageGet(ACT_KEY);
    if (!id || id.length < 8) {
      id = randomUuid();
      storageSet(ACT_KEY, id);
    }
    return id;
  }

  const TIER_CAPS = {
    explorer: new Set(["eastern_sky", "spec_cmb", "spec_visible", "bh_default", "guided_free"]),
    founder: new Set([
      "eastern_sky", "spec_cmb", "spec_visible", "spec_pro", "bh_default", "bh_custom",
      "flight_extreme", "rocket_1g", "clean_export", "ceiling_mode", "equations_full", "guided_free", "guided_pro",
    ]),
    educator: new Set([
      "eastern_sky", "spec_cmb", "spec_visible", "spec_pro", "bh_default", "bh_custom",
      "flight_extreme", "rocket_1g", "clean_export", "ceiling_mode", "equations_full", "guided_free", "guided_pro",
      "presentation_mode", "share_preset", "commercial_rights",
    ]),
  };

  const state = {
    tier: "explorer",
    maskedKey: "",
    previewDemo: false,
    devicesUsed: 0,
    maxDevices: 3,
    expiresAt: 0,
    signedAssetCache: {},
    renewTimers: {},
    listeners: [],
  };

  function loadInitialCache() {
    try {
      const raw = storageGet(LIC_CACHE_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p && p.previewDemo && (p.tier === "founder" || p.tier === "educator")) {
        state.tier = p.tier;
        state.previewDemo = true;
        state.maskedKey = p.maskedKey || "PREVIEW-LOCAL";
      } else if (p && (p.tier === "founder" || p.tier === "educator")) {
        state.tier = p.tier;
        state.maskedKey = p.maskedKey || "";
        state.devicesUsed = p.devicesUsed || 1;
      }
    } catch (_) {}
  }
  loadInitialCache();

  function emitChange() {
    state.listeners.forEach((fn) => { try { fn(getInfo()); } catch (_) {} });
  }

  function onChange(fn) {
    if (typeof fn === "function") state.listeners.push(fn);
  }

  function getInfo() {
    return {
      tier: state.tier,
      isPro: state.tier === "founder" || state.tier === "educator",
      isEducator: state.tier === "educator",
      previewDemo: state.previewDemo,
      maskedKey: state.maskedKey,
      activationId: getOrCreateActivationId(),
      devicesUsed: state.devicesUsed,
      maxDevices: state.maxDevices,
      portalUrl: PORTAL_URL,
    };
  }

  function can(feature) {
    if (feature === "eastern_sky") return true; // Always 1-tap FREE per project policy
    const set = TIER_CAPS[state.tier] || TIER_CAPS.explorer;
    return set.has(feature);
  }

  function getMaxBeta() {
    return can("flight_extreme") ? 0.9999 : 0.85;
  }

  function isBandAllowed(bandId) {
    if (!bandId || bandId === "visible" || bandId === "cmb") return true;
    return can("spec_pro");
  }

  function saveCache() {
    storageSet(LIC_CACHE_KEY, JSON.stringify({
      tier: state.tier,
      previewDemo: state.previewDemo,
      maskedKey: state.maskedKey,
      devicesUsed: state.devicesUsed,
    }));
  }

  function enablePreviewDemo(tierRaw) {
    const tier = tierRaw === "educator" ? "educator" : "founder";
    state.tier = tier;
    state.previewDemo = true;
    state.maskedKey = tier === "educator" ? "DEMO-EDUCATOR" : "DEMO-FOUNDER";
    state.devicesUsed = 1;
    saveCache();
    emitChange();
    return { ok: true, tier, previewDemo: true };
  }

  function disablePreviewDemo() {
    state.tier = "explorer";
    state.previewDemo = false;
    state.maskedKey = "";
    state.devicesUsed = 0;
    storageDel(LIC_CACHE_KEY);
    emitChange();
  }

  async function checkSession() {
    if (state.previewDemo) return getInfo();
    try {
      const res = await fetch(`${defaultApiBase()}/api/session`, { credentials: "include" });
      if (!res.ok) return getInfo();
      const data = await res.json();
      if (data && data.active && (data.tier === "founder" || data.tier === "educator")) {
        state.tier = data.tier;
        state.maskedKey = data.maskedKey || "";
        state.devicesUsed = data.devicesUsed || 1;
        state.maxDevices = data.maxDevices || 3;
        state.previewDemo = false;
        saveCache();
        emitChange();
      } else if (data && data.active === false && !state.previewDemo) {
        state.tier = "explorer";
        state.maskedKey = "";
        storageDel(LIC_CACHE_KEY);
        emitChange();
      }
      return getInfo();
    } catch (_) {
      return getInfo();
    }
  }

  async function activateKey(rawKey) {
    const key = String(rawKey || "").trim().toUpperCase();
    if (!/^SKYW-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}(-[A-Z0-9]{4,8})?$/.test(key)) {
      return { ok: false, error: "invalid_format" };
    }
    const actId = getOrCreateActivationId();
    try {
      const res = await fetch(`${defaultApiBase()}/api/activate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ key, activation_id: actId, label: (global.navigator && global.navigator.platform) || "Web" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        return { ok: false, error: data.error || `http_${res.status}`, status: res.status };
      }
      state.tier = data.tier || "founder";
      state.previewDemo = false;
      state.maskedKey = data.maskedKey || `${key.slice(0, 9)}****`;
      state.devicesUsed = data.devicesUsed || 1;
      state.maxDevices = data.maxDevices || 3;
      saveCache();
      emitChange();
      return { ok: true, tier: state.tier, devicesUsed: state.devicesUsed, maxDevices: state.maxDevices };
    } catch (e) {
      return { ok: false, error: "network_unreachable" };
    }
  }

  async function deactivateDevice() {
    if (state.previewDemo) {
      disablePreviewDemo();
      return { ok: true, previewDemo: true };
    }
    const actId = getOrCreateActivationId();
    try {
      const res = await fetch(`${defaultApiBase()}/api/deactivate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ activation_id: actId }),
      });
      const data = await res.json().catch(() => ({}));
      state.tier = "explorer";
      state.maskedKey = "";
      state.devicesUsed = 0;
      storageDel(LIC_CACHE_KEY);
      emitChange();
      return { ok: res.ok && data.ok !== false, remainingDevices: data.remainingDevices };
    } catch (_) {
      return { ok: false, error: "network_unreachable" };
    }
  }

  async function getSignedAssetUrl(assetKey, onRenewed) {
    if (!assetKey) return null;
    if (state.previewDemo) return null; // Local preview renders high-precision procedural Galactic shader without R2 bucket
    const now = Date.now();
    const cached = state.signedAssetCache[assetKey];
    if (cached && cached.expiresAt - now > 45000) return cached.url;
    try {
      const res = await fetch(`${defaultApiBase()}/api/asset-url?asset=${encodeURIComponent(assetKey)}`, { credentials: "include" });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.url) {
        const ttlMs = (data.expiresIn || 300) * 1000;
        state.signedAssetCache[assetKey] = { url: data.url, expiresAt: now + ttlMs };
        if (state.renewTimers[assetKey]) clearTimeout(state.renewTimers[assetKey]);
        state.renewTimers[assetKey] = setTimeout(() => {
          getSignedAssetUrl(assetKey, onRenewed).then((fresh) => { if (fresh && onRenewed) onRenewed(fresh); });
        }, Math.max(30000, ttlMs - 45000));
        return data.url;
      }
      return null;
    } catch (_) {
      return null;
    }
  }

  function getCheckoutUrl(planRaw, currencyRaw, providerRaw) {
    const plan = planRaw === "educator" ? "educator" : "founder";
    const currency = currencyRaw === "VND" ? "VND" : "USD";
    const provider = currency === "VND" ? "payos" : (providerRaw || "polar");
    return `${defaultApiBase()}/api/checkout?plan=${plan}&currency=${currency}&provider=${provider}&activation_id=${encodeURIComponent(getOrCreateActivationId())}`;
  }

  // Clean Export 4K PNG (respecting aspect ratio around 3840 wide; watermark if Explorer)
  function export4kPng(opts) {
    const { webglCanvas, hudCanvas, offscreenRender, watermark, filename, metaLine } = opts || {};
    const outW = 3840;
    const outH = 2160;
    const srcGl = typeof offscreenRender === "function" ? (offscreenRender(outW, outH) || webglCanvas) : webglCanvas;
    if (!srcGl && !hudCanvas) return { ok: false, error: "no_canvas" };
    try {
      const c = document.createElement("canvas");
      c.width = outW;
      c.height = outH;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#04060B";
      ctx.fillRect(0, 0, outW, outH);
      const drawCover = (src) => {
        if (!src || !src.width || !src.height) return;
        const sc = Math.max(outW / src.width, outH / src.height);
        const dw = src.width * sc, dh = src.height * sc;
        ctx.drawImage(src, (outW - dw) * 0.5, (outH - dh) * 0.5, dw, dh);
      };
      drawCover(srcGl);
      drawCover(hudCanvas);
      if (metaLine) {
        ctx.fillStyle = "rgba(223, 188, 114, 0.85)";
        ctx.font = '600 28px "JetBrains Mono", monospace';
        ctx.fillText(metaLine, 64, outH - 56);
      }
      if (watermark) {
        ctx.fillStyle = "rgba(244, 240, 232, 0.72)";
        ctx.font = '700 32px "JetBrains Mono", monospace';
        ctx.textAlign = "right";
        ctx.fillText("skywardx.app", outW - 64, outH - 54);
        ctx.textAlign = "left";
      }
      const fname = filename || `skywardx-4k-${new Date().toISOString().slice(0, 10)}.png`;
      c.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.download = fname;
        a.href = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }, "image/png");
      return { ok: true, width: outW, height: outH, watermarked: !!watermark };
    } catch (e) {
      return { ok: false, error: String(e && e.message || e) };
    }
  }

  function record1080pClip(opts) {
    const { webglCanvas, hudCanvas, durationSec, watermark, onTick, onDone, onError } = opts || {};
    const sec = Math.max(5, Math.min(15, durationSec || 10));
    if (typeof MediaRecorder === "undefined") {
      if (onError) onError("mediarecorder_unsupported");
      return null;
    }
    try {
      const c = document.createElement("canvas");
      c.width = 1920;
      c.height = 1080;
      const ctx = c.getContext("2d");
      const drawCover = (src) => {
        if (!src || !src.width || !src.height) return;
        const sc = Math.max(1920 / src.width, 1080 / src.height);
        const dw = src.width * sc, dh = src.height * sc;
        ctx.drawImage(src, (1920 - dw) * 0.5, (1080 - dh) * 0.5, dw, dh);
      };
      const stream = c.captureStream(30);
      const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || "video/webm";
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
      const chunks = [];
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks, { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.download = `skywardx-1080p-${new Date().toISOString().slice(0, 10)}.webm`;
        a.href = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        if (onDone) onDone({ size: blob.size, mime });
      };
      let stopped = false;
      const t0 = performance.now();
      const step = () => {
        if (stopped) return;
        ctx.fillStyle = "#04060B";
        ctx.fillRect(0, 0, 1920, 1080);
        drawCover(webglCanvas);
        drawCover(hudCanvas);
        if (watermark) {
          ctx.fillStyle = "rgba(244, 240, 232, 0.72)";
          ctx.font = '700 24px "JetBrains Mono", monospace';
          ctx.textAlign = "right";
          ctx.fillText("skywardx.app", 1870, 1044);
          ctx.textAlign = "left";
        }
        const elapsed = (performance.now() - t0) / 1000;
        if (onTick) onTick(Math.max(0, sec - elapsed));
        if (elapsed >= sec) {
          stopped = true;
          try { rec.stop(); } catch (_) {}
          return;
        }
        requestAnimationFrame(step);
      };
      rec.start(250);
      requestAnimationFrame(step);
      return () => { stopped = true; try { rec.stop(); } catch (_) {} };
    } catch (e) {
      if (onError) onError(String(e && e.message || e));
      return null;
    }
  }

  function encodePresetHash(obj) {
    try {
      const json = JSON.stringify(obj);
      const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      return `#preset=${b64}`;
    } catch (_) { return ""; }
  }

  function decodePresetHash(hashStr) {
    try {
      const s = String(hashStr || (global.location && global.location.hash) || "");
      const m = s.match(/preset=([A-Za-z0-9_-]+)/);
      if (!m) return null;
      let b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      return JSON.parse(decodeURIComponent(escape(atob(b64))));
    } catch (_) { return null; }
  }

  const api = {
    getInfo,
    can,
    getMaxBeta,
    isBandAllowed,
    enablePreviewDemo,
    disablePreviewDemo,
    checkSession,
    activateKey,
    deactivateDevice,
    getSignedAssetUrl,
    getCheckoutUrl,
    export4kPng,
    record1080pClip,
    encodePresetHash,
    decodePresetHash,
    onChange,
  };
  if (global) global.SkyLicense = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
