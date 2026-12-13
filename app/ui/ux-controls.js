(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyUXControls = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const UI_MODE_KEY = "skyward_ui_complexity";
  const UI_MODES = ["basic", "advanced"];

  function normalizeUiMode(mode) {
    return mode === "advanced" ? "advanced" : "basic";
  }

  function getUiMode() {
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        return normalizeUiMode(localStorage.getItem(UI_MODE_KEY));
      }
    } catch (_) {}
    return "basic";
  }

  function setUiMode(mode) {
    const next = normalizeUiMode(mode);
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        localStorage.setItem(UI_MODE_KEY, next);
      }
    } catch (_) {}
    return next;
  }

  function applyUiMode(doc, mode) {
    const m = normalizeUiMode(mode);
    if (!doc) return m;
    const rootEl = doc.documentElement;
    if (rootEl && rootEl.classList) {
      rootEl.classList.toggle("ui-basic", m === "basic");
      rootEl.classList.toggle("ui-advanced", m === "advanced");
    }
    const basicBtn = doc.getElementById("set-ui-basic");
    const advBtn = doc.getElementById("set-ui-advanced");
    if (basicBtn) basicBtn.setAttribute("aria-pressed", String(m === "basic"));
    if (advBtn) advBtn.setAttribute("aria-pressed", String(m === "advanced"));
    return m;
  }

  function syncSettingsUXStrings(doc, lang, appMode, i18n) {
    if (!doc || !i18n) return;
    const setText = (id, txt) => {
      const el = doc.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText("account-section-heading", i18n.t("accountSectionHeading", lang));
    setText("set-ui-lbl", i18n.t("uiComplexityLabel", lang));
    setText("set-ui-desc", i18n.t("uiComplexityDesc", lang));
    setText("set-ui-basic", i18n.t("uiModeBasic", lang));
    setText("set-ui-advanced", i18n.t("uiModeAdvanced", lang));
    const descKey = appMode === "eastern" ? "modeEasternDesc" : (appMode === "ceiling" ? "modeCeilingDesc" : "modeAstroDesc");
    setText("set-mode-desc", i18n.t(descKey, lang));
  }

  return {
    UI_MODE_KEY,
    UI_MODES,
    normalizeUiMode,
    getUiMode,
    setUiMode,
    applyUiMode,
    syncSettingsUXStrings,
  };
});
