/* SKY-067: how much the device can afford. Pure decisions, so the policy is testable in Node.
   The sky starts from the 2K Milky Way (≈0.5 MB, 8 MB of GPU memory); the 4K map (2.25 MB, 32 MB of GPU memory,
   ≈0.3 s to decode and ≈0.45 s to upload on a slow CPU) is an upgrade for devices that can afford it. */
(function (global) {
  "use strict";
  function wants4kSky(env) {
    const e = env || {};
    if (e.saveData) return false;
    if (e.effectiveType && /(^|-)(slow-)?[23]g$/.test(e.effectiveType)) return false;
    if (!(e.maxTex >= 4096)) return false;
    if (typeof e.deviceMemory === "number") return e.deviceMemory >= 6;
    return e.coarse === false;   // no memory hint: desktops yes, phones (iOS reports none) no
  }
  function readEnv(maxTex) {
    const n = global.navigator || {}, c = n.connection || {};
    let coarse = null;
    try { coarse = !!(global.matchMedia && global.matchMedia("(pointer: coarse)").matches); } catch (_) {}
    return { saveData: !!c.saveData, effectiveType: c.effectiveType || "", deviceMemory: typeof n.deviceMemory === "number" ? n.deviceMemory : undefined, coarse, maxTex };
  }
  const api = { wants4kSky, readEnv };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyDeviceTier = api;
})(typeof window !== "undefined" ? window : globalThis);
