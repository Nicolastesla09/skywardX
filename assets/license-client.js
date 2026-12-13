/* ==========================================================================
   SKYWARD v3.1 — Client License Gatekeeper, Signed R2 Asset Loader,
   Clean 4K PNG / 1080p Clip Exporter & Shareable Preset Encoder
   ========================================================================== */
(function (global) {
  "use strict";

  const ACT_KEY = "skyward_v31_activation_id";
  function defaultApiBase() {
    // Production uses the Netlify /api rewrite and a first-party HttpOnly cookie.
    const dev = global.location?.origin === "http://127.0.0.1:3000";
    return String(global.SKYWARD_API_BASE || (dev ? "http://127.0.0.1:8787" : "")).replace(/\/+$/, "");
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

  const nativeStore = global.Capacitor?.isNativePlatform?.() && global.SkyAccount?.onAccess;
  if (nativeStore) TIER_CAPS.pro = TIER_CAPS.founder;

  // Never restore privileges from localStorage, including legacy "preview" tiers.
  storageDel("skyward_v31_license_cache");
  const state = {
    tier: "explorer", owner: false, maskedKey: "", devicesUsed: 0, maxDevices: 3,
    methods: [], loginReady: false, signedAssetCache: {}, renewTimers: {}, listeners: [],
  };
  let revision = 0;

  function onChange(fn) {
    if (typeof fn === "function") state.listeners.push(fn);
  }

  function getInfo() {
    return {
      tier: state.tier, owner: state.owner, loginReady: state.loginReady, methods: [...state.methods],
      isPro: state.tier !== "explorer",
      isEducator: state.tier === "educator", maskedKey: state.maskedKey,
      devicesUsed: state.devicesUsed, maxDevices: state.maxDevices,
    };
  }

  function applySession(data) {
    revision++;
    const active = data.active && (nativeStore ? data.tier === "pro" : ["founder", "educator"].includes(data.tier));
    state.tier = active ? data.tier : "explorer";
    state.owner = !!(active && data.owner);
    state.maskedKey = active ? data.maskedKey || "" : "";
    state.devicesUsed = active ? data.devicesUsed || 0 : 0;
    state.maxDevices = data.maxDevices || 3;
    if (typeof data.loginReady === "boolean") state.loginReady = data.loginReady;
    if (Array.isArray(data.methods)) state.methods = data.methods;
    if (!active) {
      Object.values(state.renewTimers).forEach(clearTimeout);
      state.signedAssetCache = {};
      state.renewTimers = {};
    }
    for (const fn of state.listeners) fn(getInfo());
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

  async function callApi(path, body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(defaultApiBase() + "/api/" + path, {
        credentials: "include", cache: "no-store", signal: controller.signal, redirect: "error",
        ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      const data = await res.json();
      return res.ok && data?.ok === true ? data : { ok: false, error: data?.error || "unavailable" };
    } catch {
      return { ok: false, error: "network_unreachable" };
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkSession() {
    const stamp = revision;
    const data = await callApi("session");
    if (stamp === revision && data.ok) applySession(data);
    return getInfo();
  }

  async function changeSession(path, body) {
    ++revision;
    const data = await callApi(path, body);
    if (data.ok) applySession(data);
    return data;
  }

  function device() {
    return { activation_id: getOrCreateActivationId(), label: global.navigator?.platform || "Web" };
  }
  const login = (email, password) => changeSession("login", { email, password });
  const deactivateDevice = () => changeSession("deactivate", {});
  const startCheckout = (plan, provider) => callApi("checkout", { plan, provider });
  const finishCheckout = order => changeSession("checkout/complete", { order, ...device() });

  async function activateKey(rawKey) {
    const key = String(rawKey || "").trim().toUpperCase();
    if (!/^SKYW-[A-Z0-9]{4,8}-[A-Z0-9]{4,8}(-[A-Z0-9]{4,8})?$/.test(key)) {
      return { ok: false, error: "invalid_format" };
    }
    return changeSession("activate", { key, ...device() });
  }

  async function getSignedAssetUrl(assetKey, onRenewed) {
    if (!assetKey || !getInfo().isPro) return null;
    const stamp = revision;
    const now = Date.now();
    const cached = state.signedAssetCache[assetKey];
    if (cached && cached.expiresAt - now > 45000) return cached.url;
    try {
      const res = await fetch(`${defaultApiBase()}/api/asset-url?asset=${encodeURIComponent(assetKey)}`, { credentials: "include" });
      if (!res.ok) return null;
      const data = await res.json();
      if (stamp === revision && data && data.url) {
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
    login,
    startCheckout,
    finishCheckout,
    checkSession,
    activateKey,
    deactivateDevice,
    getSignedAssetUrl,
    export4kPng,
    record1080pClip,
    encodePresetHash,
    decodePresetHash,
    onChange,
  };
  // On native builds only RevenueCat's verified Pro entitlement drives device features.
  if (nativeStore) {
    global.SkyAccount.onAccess(active => applySession({ active, tier: active ? "pro" : "explorer" }));
    // Cloud assets need a separately authenticated backend session.
    api.getSignedAssetUrl = async () => null;
  }
  if (global) global.SkyLicense = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
