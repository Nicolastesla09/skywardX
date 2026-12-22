/* SkyBackNav (SKY-085): the Back button closes what is open before it leaves the app.
   The app passes `back()`: close the topmost layer (sheet, drawer, modal, camera…) or step back to the Sky tab, and
   return true; return false when there is nothing left to close.
   - Android app: MainActivity calls window.SkyBack.back() from its own back callback and exits when it gets false.
     No history entry is added there (the WebView history is not used for the native Back).
   - Browser / installed web app: one guard entry sits on top of the page's history. Back pops it; if the app had
     something to close, the guard is pushed again; otherwise the browser goes back past the page as usual.
     Entries pushed by others (full-screen mode pushes {imm:1}) are left to their own popstate handlers.
   Pure: module.exports under node, window.SkyBackNav in the browser. */
(function (global) {
  "use strict";
  const GUARD = "skyBackGuard";

  function isNative(win) {
    try { return !!(win.Capacitor && win.Capacitor.isNativePlatform && win.Capacitor.isNativePlatform()); } catch (e) { return false; }
  }

  function install(win, back) {
    const ctl = { native: isNative(win), leaving: false };
    const safeBack = () => { try { return !!back(); } catch (e) { return false; } };
    win.SkyBack = { back: safeBack };
    if (ctl.native || !win.history || !win.history.pushState) return ctl;
    const h = win.history;
    const guard = () => { try { h.pushState({ [GUARD]: 1 }, ""); } catch (e) { /* sandboxed frame */ } };
    try {
      const cur = h.state && typeof h.state === "object" ? h.state : {};
      if (!cur[GUARD]) { h.replaceState(Object.assign({}, cur, { skyBase: 1 }), ""); guard(); }
    } catch (e) { return ctl; }
    win.addEventListener("popstate", (e) => {
      if (ctl.leaving) return;
      const st = e.state && typeof e.state === "object" ? e.state : null;
      if (!st || !st.skyBase) return;           // not our guard that was popped (another entry, or a later page)
      if (safeBack()) { guard(); return; }
      ctl.leaving = true;                        // nothing to close: let the browser leave the page
      try { h.back(); } catch (err) { /* ignore */ }
    });
    return ctl;
  }

  const api = { install, isNative, GUARD };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyBackNav = api;
})(typeof window !== "undefined" ? window : globalThis);
