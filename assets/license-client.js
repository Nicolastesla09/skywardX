/* ==========================================================================
   SKYWARD v3.2 — Client License & Identity Gatekeeper, Signed R2 Asset Loader,
   Clean 4K PNG / 1080p Clip Exporter & Shareable Preset Encoder
   ========================================================================== */
(function (global) {
  "use strict";

  const ACT_KEY = "skyward_v31_activation_id";
  let apiBaseOverride = "";
  let nativeTokenProvider = null;

  function isNativePlatform() {
    return Boolean(global.Capacitor?.isNativePlatform?.());
  }

  function defaultApiBase() {
    if (apiBaseOverride) return apiBaseOverride;
    const explicit = String(global.SKYWARD_API_BASE || "").trim().replace(/\/+$/, "");
    if (explicit) return explicit;
    if (isNativePlatform()) return "";
    const origin = global.location?.origin || "";
    const dev = origin === "http://127.0.0.1:3000" || origin === "http://localhost:3000";
    return dev ? "http://127.0.0.1:8787" : "";
  }

  function setApiBase(url) {
    apiBaseOverride = String(url || "").trim().replace(/\/+$/, "");
  }

  function setNativeSessionTokenProvider(fn) {
    nativeTokenProvider = typeof fn === "function" ? fn : null;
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

  function storageGet(k) {
    if (global.SkyStorage && typeof global.SkyStorage.get === "function") return global.SkyStorage.get(k);
    try { return global.localStorage ? global.localStorage.getItem(k) : null; } catch (_) { return null; }
  }
  function storageSet(k, v) {
    if (global.SkyStorage && typeof global.SkyStorage.set === "function") { global.SkyStorage.set(k, v); return; }
    try { if (global.localStorage) global.localStorage.setItem(k, v); } catch (_) {}
  }
  function storageDel(k) {
    if (global.SkyStorage && typeof global.SkyStorage.remove === "function") { global.SkyStorage.remove(k); return; }
    try { if (global.localStorage) global.localStorage.removeItem(k); } catch (_) {}
  }

  function getOrCreateActivationId() {
    let id = storageGet(ACT_KEY);
    if (!id || id.length < 8) {
      id = randomUuid();
      storageSet(ACT_KEY, id);
    }
    return id;
  }

  const TIER_CAPS = {
    explorer: new Set(["eastern_sky", "spec_cmb", "spec_visible", "bh_default", "guided_free", "equations_full", "share_preset"]),
    pro: new Set([
      "eastern_sky", "spec_cmb", "spec_visible", "spec_pro", "bh_default", "bh_custom",
      "flight_extreme", "rocket_1g", "clean_export", "ceiling_mode", "equations_full", "guided_free", "guided_pro", "deep_catalog", "hd_planets",
      "presentation_mode", "share_preset", "star_life_scenes", "my_star_forecast",
      "deep_future", "embody_pro",   // SKY-071: the far future; becoming JWST, Hubble, Voyager 1 or a ray of light
    ]),
  };
  // The Educator tier is no longer sold. Legacy commercial Founder licences are Pro; a legacy Educator licence keeps
  // what it bought: Pro plus commercial rights.
  TIER_CAPS.founder = TIER_CAPS.pro;
  TIER_CAPS.educator = new Set([...TIER_CAPS.pro, "commercial_rights"]);

  const nativeStore = Boolean(isNativePlatform() && global.SkyAccount?.onAccess);

  // Never restore privileges from localStorage, including legacy "preview" tiers.
  storageDel("skyward_v31_license_cache");

  const state = {
    tier: "explorer",
    owner: false,
    authenticated: false,
    user: null,
    entitlementSource: "guest",
    maskedKey: "",
    devicesUsed: 0,
    maxDevices: 3,
    methods: [],
    loginReady: false,
    googleAuthReady: false,
    nativeGoogleReady: false,
    signedAssetCache: {},
    renewTimers: {},
    listeners: [],
    backendSession: {
      active: false,
      authenticated: false,
      owner: false,
      tier: "explorer",
      user: null,
      entitlementSource: "guest",
      maskedKey: "",
      devicesUsed: 0,
      maxDevices: 3,
    },
    nativeStorePro: false,
    expiresAt: null,
    // SKY-142: "pending" until the first answer, "confirmed" after one, "unverified" when the last check got none
    sessionCheck: "pending",
    tokenRejected: false,
  };
  let revision = 0;
  // SKY-142: retry an unanswered check: soon, then ever more rarely (15 min at most); at once when the browser is online
  const RETRY_MS = [5000, 15000, 60000, 300000, 900000];
  let retryTimer = null;
  let retryStep = 0;

  function stopRetry() {
    clearTimeout(retryTimer);
    retryTimer = null;
    retryStep = 0;
  }

  function scheduleRetry(reason) {
    clearTimeout(retryTimer);
    if (reason === "rate_limited") retryStep = Math.max(retryStep, 2);
    const delay = RETRY_MS[Math.min(retryStep, RETRY_MS.length - 1)];
    retryStep++;
    retryTimer = setTimeout(() => { retryTimer = null; checkSession(); }, delay);
    retryTimer?.unref?.();
  }

  function onChange(fn) {
    if (typeof fn === "function") state.listeners.push(fn);
  }

  function getInfo() {
    return {
      tier: state.tier,
      owner: state.owner,
      authenticated: state.authenticated,
      user: state.user ? { ...state.user } : null,
      entitlementSource: state.entitlementSource,
      loginReady: state.loginReady,
      googleAuthReady: state.googleAuthReady,
      nativeGoogleReady: state.nativeGoogleReady,
      methods: [...state.methods],
      isPro: state.tier !== "explorer",
      expiresAt: state.expiresAt,
      sessionCheck: state.sessionCheck,
      tokenRejected: state.tokenRejected,
      maskedKey: state.maskedKey,
      devicesUsed: state.devicesUsed,
      maxDevices: state.maxDevices,
    };
  }

  function recomputeEffectiveState() {
    const b = state.backendSession;
    state.expiresAt = null;
    if (b.owner) {
      state.tier = "founder";
      state.owner = true;
      state.authenticated = true;
      state.user = b.user;
      state.entitlementSource = b.entitlementSource || "founder_owner";
      state.maskedKey = "";
      state.devicesUsed = 0;
      state.maxDevices = b.maxDevices || 3;
    } else if (b.active && ["pro", "founder", "educator"].includes(b.tier)) {
      state.tier = b.tier;
      state.expiresAt = b.expiresAt;
      state.owner = false;
      state.authenticated = Boolean(b.authenticated);
      state.user = b.user;
      state.entitlementSource = b.entitlementSource || "account";
      state.maskedKey = b.maskedKey || "";
      state.devicesUsed = b.devicesUsed || 0;
      state.maxDevices = b.maxDevices || 3;
    } else if (nativeStore && state.nativeStorePro) {
      state.tier = "pro";
      state.owner = false;
      state.authenticated = Boolean(b.authenticated);
      state.user = b.user;
      state.entitlementSource = "revenuecat";
      state.maskedKey = "";
      state.devicesUsed = 0;
      state.maxDevices = 3;
    } else {
      state.tier = "explorer";
      state.owner = false;
      state.authenticated = Boolean(b.authenticated);
      state.user = b.user;
      state.entitlementSource = b.authenticated ? "free" : "guest";
      state.maskedKey = "";
      state.devicesUsed = 0;
      state.maxDevices = b.maxDevices || 3;
    }

    if (state.tier === "explorer") {
      Object.values(state.renewTimers).forEach(clearTimeout);
      state.signedAssetCache = {};
      state.renewTimers = {};
    }
    const info = getInfo();
    for (const fn of state.listeners) fn(info);
  }

  function applySession(data, sentToken) {
    revision++;
    stopRetry();
    state.sessionCheck = "confirmed";
    // only an answer to a request that carried the token is a verdict on that token
    state.tokenRejected = Boolean(sentToken && data?.authenticated === false);
    const validPaidTier = data?.active && ["pro", "founder", "educator"].includes(data.tier);
    state.backendSession = {
      active: Boolean(validPaidTier),
      authenticated: Boolean(data?.authenticated),
      owner: Boolean(validPaidTier && data?.owner),
      tier: validPaidTier ? data.tier : "explorer",
      user: data?.user && typeof data.user === "object" ? {
        id: String(data.user.id || ""),
        email: String(data.user.email || ""),
        name: String(data.user.name || ""),
        picture: String(data.user.picture || ""),
      } : null,
      entitlementSource: data?.entitlementSource || (data?.authenticated ? "free" : "guest"),
      maskedKey: validPaidTier ? data.maskedKey || "" : "",
      devicesUsed: validPaidTier ? data.devicesUsed || 0 : 0,
      maxDevices: data?.maxDevices || 3,
      expiresAt: validPaidTier && Number.isFinite(data?.expiresAt) ? data.expiresAt : null,
    };
    if (typeof data?.loginReady === "boolean") state.loginReady = data.loginReady;
    if (typeof data?.googleAuthReady === "boolean") state.googleAuthReady = data.googleAuthReady;
    if (typeof data?.nativeGoogleReady === "boolean") state.nativeGoogleReady = data.nativeGoogleReady;
    if (Array.isArray(data?.methods)) state.methods = data.methods;
    recomputeEffectiveState();
  }

  function applyNativeStoreAccess(active) {
    revision++;
    state.nativeStorePro = Boolean(active);
    recomputeEffectiveState();
  }

  function can(feature) {
    if (feature === "eastern_sky") return true; // Always 1-tap FREE per project policy
    if (state.owner) return true; // Verified Founder owns all Pro and Owner features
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

  async function authHeaders(hasBody) {
    const headers = {};
    if (hasBody) headers["Content-Type"] = "application/json";
    if (nativeTokenProvider) {
      try {
        const tok = await nativeTokenProvider();
        if (tok) headers.Authorization = `Bearer ${tok}`;
      } catch (_) {}
    }
    return headers;
  }

  /* A failure carries `reason` when the answer is unknown (network, timeout, server, rate_limited, bad_reply), so a
     session check can tell "no answer" from "no". `meta.sentToken` records that a bearer token went with the request. */
  async function callApi(path, body, meta) {
    const base = defaultApiBase();
    if (isNativePlatform() && !base) {
      return { ok: false, error: "unavailable" };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    let res = null;
    try {
      const headers = await authHeaders(Boolean(body));
      if (meta) meta.sentToken = Boolean(headers.Authorization);
      res = await fetch(`${base}/api/${path}`, {
        credentials: isNativePlatform() ? "omit" : "include",
        cache: "no-store",
        signal: controller.signal,
        redirect: "error",
        headers,
        ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
      });
      const data = await res.json();
      if (res.ok && data?.ok === true) return data;
      const reason = res.status === 429 ? "rate_limited" : res.status >= 500 ? "server" : res.ok ? "bad_reply" : undefined;
      return { ok: false, error: data?.error || "unavailable", ...(reason ? { reason } : {}) };
    } catch {
      return { ok: false, error: "network_unreachable", reason: controller.signal.aborted ? "timeout" : res ? "bad_reply" : "network" };
    } finally {
      clearTimeout(timer);
    }
  }

  async function checkSession() {
    const stamp = revision;
    const meta = {};
    const data = await callApi("session", undefined, meta);
    if (stamp !== revision) return getInfo();   // signed in or out meanwhile: this answer is about the past
    const answered = data.ok && (typeof data.authenticated === "boolean" || typeof data.active === "boolean");
    if (answered) {
      applySession(data, meta.sentToken);
    } else {
      const reason = data.ok ? "bad_reply" : data.reason;
      const b = state.backendSession;
      // Rights the server confirmed earlier in this run stay (they are never written to the device), except past their end.
      const ended = Boolean(b.active && b.expiresAt && b.expiresAt * 1000 <= Date.now());
      if (ended) Object.assign(b, { active: false, owner: false, tier: "explorer" });
      // tell listeners only about a change: a silent retry must not reset the screen again and again
      const changed = ended || state.sessionCheck !== "unverified";
      state.sessionCheck = "unverified";
      state.tokenRejected = false;
      if (changed) recomputeEffectiveState();
      if (reason) scheduleRetry(reason);
    }
    return getInfo();
  }

  // Sign-out on this device when the server cannot be told (Android offline): drop what is in memory.
  function forgetSession() {
    applySession({ active: false, authenticated: false, owner: false, tier: "explorer", user: null });
  }

  global.addEventListener?.("online", () => { if (state.sessionCheck === "unverified") { stopRetry(); checkSession(); } });

  async function changeSession(path, body) {
    ++revision;
    const data = await callApi(path, body);
    if (data.ok) applySession(data);
    return data;
  }

  function device() {
    return { activation_id: getOrCreateActivationId(), label: global.navigator?.platform || "Web" };
  }

  function startGoogleWebLogin() {
    const base = defaultApiBase();
    if (global.location?.assign) {
      global.location.assign(`${base}/api/auth/google/start`);
    }
  }

  // The nonce must come from the server and is consumed by the next native sign-in.
  async function requestNativeNonce() {
    const data = await callApi("auth/google/nonce", {});
    return data.ok && typeof data.nonce === "string" && data.nonce
      ? { ok: true, nonce: data.nonce }
      : { ok: false, error: data.error || "unavailable" };
  }

  async function listSessions() {
    const data = await callApi("auth/sessions");
    return data.ok && Array.isArray(data.sessions) ? { ok: true, sessions: data.sessions } : { ok: false, error: data.error || "unavailable" };
  }

  async function revokeOtherSessions() {
    const data = await callApi("auth/sessions/revoke-others", {});
    return data.ok ? { ok: true, revoked: Number(data.revoked) || 0 } : { ok: false, error: data.error || "unavailable" };
  }

  async function signInWithGoogleNative(idToken, nonce, platform = "android") {
    return changeSession("auth/google/native", {
      id_token: idToken,
      ...(nonce ? { nonce } : {}),
      platform,
      label: global.navigator?.platform || platform,
    });
  }

  async function logout() {
    const res = await changeSession("auth/logout", {});
    if (res.ok) {
      applySession({ active: false, authenticated: false, owner: false, tier: "explorer", user: null });
    }
    return res;
  }

  async function deleteAccount() {
    const res = await changeSession("auth/account/delete", {});
    if (res.ok) {
      applySession({ active: false, authenticated: false, owner: false, tier: "explorer", user: null });
    }
    return res;
  }

  const login = (email, password) => changeSession("login", { email, password });
  const deactivateDevice = () => logout();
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
    // On native builds without an authenticated backend session, never request cloud R2 URLs.
    if (nativeStore && !state.authenticated && !state.backendSession.active) return null;
    const base = defaultApiBase();
    if (isNativePlatform() && !base) return null;
    const stamp = revision;
    const now = Date.now();
    const cached = state.signedAssetCache[assetKey];
    if (cached && cached.expiresAt - now > 45000) return cached.url;
    try {
      const headers = await authHeaders(false);
      const res = await fetch(`${base}/api/asset-url?asset=${encodeURIComponent(assetKey)}`, {
        credentials: isNativePlatform() ? "omit" : "include",
        headers,
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (stamp === revision && data && data.url) {
        const ttlMs = (data.expiresIn || 300) * 1000;
        state.signedAssetCache[assetKey] = { url: data.url, expiresAt: now + ttlMs };
        if (state.renewTimers[assetKey]) clearTimeout(state.renewTimers[assetKey]);
        // One-shot downloads (star tier, planet maps) need no renewal; only live textures pass a callback.
        if (onRenewed) {
          state.renewTimers[assetKey] = setTimeout(() => {
            getSignedAssetUrl(assetKey, onRenewed).then((fresh) => { if (fresh) onRenewed(fresh); });
          }, Math.max(30000, ttlMs - 45000));
        }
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

  async function syncRevenueCatEntitlement() {
    const base = defaultApiBase();
    if (isNativePlatform() && !base) return { ok: false, error: "missing_api_base" };
    try {
      const headers = await authHeaders(true);
      const res = await fetch(`${base}/api/entitlements/revenuecat/sync`, {
        method: "POST",
        credentials: isNativePlatform() ? "omit" : "include",
        headers,
        body: "{}",
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data) {
        if (data.session) applySession(data.session);
        else await checkSession();
        return { ok: true, ...(data || {}) };
      }
      return { ok: false, status: res.status, error: (data && data.error) || "sync_failed" };
    } catch (_) {
      return { ok: false, error: "network_unreachable" };
    }
  }

  const api = {
    getInfo,
    can,
    getMaxBeta,
    isBandAllowed,
    setApiBase,
    setNativeSessionTokenProvider,
    startGoogleWebLogin,
    requestNativeNonce,
    listSessions,
    revokeOtherSessions,
    signInWithGoogleNative,
    logout,
    deleteAccount,
    login,
    startCheckout,
    finishCheckout,
    checkSession,
    forgetSession,
    activateKey,
    deactivateDevice,
    syncRevenueCatEntitlement,
    getSignedAssetUrl,
    export4kPng,
    record1080pClip,
    encodePresetHash,
    decodePresetHash,
    onChange,
  };

  // On native builds RevenueCat's verified Pro entitlement drives device features
  // unless an authenticated Founder/account backend session grants higher privileges.
  if (nativeStore) {
    global.SkyAccount.onAccess(active => applyNativeStoreAccess(active));
  }
  if (global) global.SkyLicense = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
