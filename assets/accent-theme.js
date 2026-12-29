/* SKY-223: Full-app accent colour theme controller (UMD).
   Pure helpers allow Node testing; in the browser it immediately applies the saved
   accent key from skw_sel_color_v1 (strict allowlist) before first paint. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyAccentTheme = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STORAGE_KEY = "skw_sel_color_v1";
  const PALETTE = {
    gold: { rgb: [223, 188, 114], hover: [244, 213, 154], tint: "#ffe8b5", vi: "Vàng", en: "Gold" },
    jade: { rgb: [74, 194, 154], hover: [110, 217, 181], tint: "#c9f7e7", vi: "Ngọc", en: "Jade" },
    sky: { rgb: [120, 170, 255], hover: [156, 194, 255], tint: "#d8e7ff", vi: "Xanh trời", en: "Sky blue" },
    violet: { rgb: [190, 150, 255], hover: [211, 182, 255], tint: "#eadcff", vi: "Tím", en: "Violet" },
    rose: { rgb: [255, 143, 177], hover: [255, 176, 200], tint: "#ffd9e5", vi: "Hồng", en: "Rose" },
    ember: { rgb: [255, 159, 90], hover: [255, 184, 132], tint: "#ffe0c7", vi: "Cam", en: "Ember" },
  };

  function normalizeKey(k) {
    return typeof k === "string" && Object.prototype.hasOwnProperty.call(PALETTE, k) ? k : "gold";
  }

  function loadKey(storage) {
    const s = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!s || typeof s.getItem !== "function") return "gold";
    try {
      return normalizeKey(s.getItem(STORAGE_KEY));
    } catch (e) {
      return "gold";
    }
  }

  function applyAccent(k, doc) {
    const key = normalizeKey(k);
    const c = PALETTE[key];
    const d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || !d.documentElement || !d.documentElement.style) return key;
    const rgbStr = c.rgb.join(", ");
    const spaceStr = c.rgb.join(" ");
    const hoverStr = c.hover.join(", ");
    const st = d.documentElement.style;
    st.setProperty("--sel", "rgb(" + rgbStr + ")");
    st.setProperty("--sel-bg", "rgba(" + rgbStr + ", 0.16)");
    st.setProperty("--sel-rgb", rgbStr);
    st.setProperty("--sel-space", spaceStr);
    st.setProperty("--sel-hover", "rgb(" + hoverStr + ")");
    st.setProperty("--sel-tint", c.tint);
    st.setProperty("--gold", "rgb(" + rgbStr + ")");
    st.setProperty("--accent", "rgb(" + rgbStr + ")");
    if (d.documentElement.dataset) {
      d.documentElement.dataset.accent = key;
    }
    return key;
  }

  if (typeof document !== "undefined" && document.documentElement) {
    try {
      applyAccent(loadKey(), document);
    } catch (e) { /* safe fallback */ }
  }

  return {
    STORAGE_KEY,
    PALETTE,
    normalizeKey,
    loadKey,
    applyAccent,
  };
});
