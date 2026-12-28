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
  const PROFILE_SUBTABS = ["account", "natal"];

  function normalizeProfileSubtab(tab) {
    return tab === "natal" ? "natal" : "account";
  }

  function applyProfileSubtab(doc, tab) {
    const next = normalizeProfileSubtab(tab);
    if (!doc) return next;
    const accPane = doc.getElementById("pf-pane-account");
    const natPane = doc.getElementById("pf-pane-natal");
    const accBtn = doc.getElementById("pf-subtab-account");
    const natBtn = doc.getElementById("pf-subtab-natal");
    if (accPane && accPane.classList) accPane.classList.toggle("hidden", next !== "account");
    if (natPane && natPane.classList) natPane.classList.toggle("hidden", next !== "natal");
    if (accBtn) {
      if (accBtn.classList) accBtn.classList.toggle("is-active", next === "account");
      accBtn.setAttribute("aria-selected", String(next === "account"));
    }
    if (natBtn) {
      if (natBtn.classList) natBtn.classList.toggle("is-active", next === "natal");
      natBtn.setAttribute("aria-selected", String(next === "natal"));
    }
    const panel = doc.getElementById("tab-panel-profile");
    if (panel) panel.scrollTop = 0;
    return next;
  }

  function normalizeUiMode(mode) {
    return (mode === "advanced" || mode === "pro") ? "advanced" : "basic";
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
    const syncPair = (basicId, proId) => {
      const b = doc.getElementById(basicId);
      const p = doc.getElementById(proId);
      if (b) {
        b.setAttribute("aria-pressed", String(m === "basic"));
        if (b.classList) b.classList.toggle("is-active", m === "basic");
      }
      if (p) {
        p.setAttribute("aria-pressed", String(m === "advanced"));
        if (p.classList) p.classList.toggle("is-active", m === "advanced");
      }
    };
    syncPair("set-ui-basic", "set-ui-advanced");
    syncPair("ui-mode-basic", "ui-mode-pro");
    syncPair("lab-ui-basic", "lab-ui-pro");
    return m;
  }

  function toggleUiMode(doc) {
    const next = setUiMode(getUiMode() === "advanced" ? "basic" : "advanced");
    return applyUiMode(doc, next);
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
    setText("pf-subtab-account", i18n.t("subtabAccount", lang));
    setText("pf-subtab-natal", i18n.t("subtabNatal", lang));
    setText("natal-privacy-badge", i18n.t("natalPrivacyBadge", lang));
    setText("natal-privacy-title", i18n.t("natalPrivacyTitle", lang));
    setText("natal-privacy-body", i18n.t("natalPrivacyBody", lang));
  }

  function computeCompassClearance({ stageHeight, baseBottom, overlayOcclusion, topLimit, maxH = 144, minH = 96, gap = 10 }) {
    const H = Number.isFinite(Number(stageHeight)) ? Number(stageHeight) : 0;
    const base = Number.isFinite(Number(baseBottom)) ? Number(baseBottom) : 14;
    const occ = Number.isFinite(Number(overlayOcclusion)) ? Math.max(0, Number(overlayOcclusion)) : 0;
    const top = Number.isFinite(Number(topLimit)) ? Number(topLimit) : 60;
    const g = Number.isFinite(Number(gap)) ? Number(gap) : 10;
    const maxCap = Number.isFinite(Number(maxH)) ? Number(maxH) : 144;
    const minCap = Number.isFinite(Number(minH)) ? Number(minH) : 96;
    const bottomPx = occ > 0 ? Math.max(base, occ + g) : base;
    const heightPx = Math.max(0, Math.min(maxCap, Math.floor(H - bottomPx - top)));
    return {
      bottomPx,
      heightPx,
      tiny: heightPx < minCap,
    };
  }

  return {
    UI_MODE_KEY,
    UI_MODES,
    PROFILE_SUBTABS,
    normalizeProfileSubtab,
    applyProfileSubtab,
    normalizeUiMode,
    getUiMode,
    setUiMode,
    applyUiMode,
    toggleUiMode,
    syncSettingsUXStrings,
    computeCompassClearance,
  };
});
