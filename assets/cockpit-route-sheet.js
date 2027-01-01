/* SKY-255: Pure formatter & compact collapse controller for #cockpit-route-sheet.
   UMD: module.exports under Node, window.SkyRouteSheet in browser. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SkyRouteSheet = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const AU_PER_LY = 63241.077;
  const MIN_PER_LY = 525960;
  const VOYAGER_YR_PER_LY = 17635;

  function fmtNum(n, decimals, lang) {
    const fixed = n.toFixed(decimals);
    return lang === "en" ? fixed : fixed.replace(".", ",");
  }

  function formatDist(ly, lang) {
    const isEn = lang === "en";
    if (!Number.isFinite(ly) || ly <= 0) return "--";
    if (ly < 0.0001) {
      const km = Math.round(ly * 9.4607e12);
      return `${km.toLocaleString(isEn ? "en-US" : "vi-VN")} km`;
    }
    if (ly < 0.05) {
      const au = ly * AU_PER_LY;
      return `${fmtNum(au, au >= 10 ? 1 : 2, lang)} AU`;
    }
    if (ly >= 1e6) return `${fmtNum(ly / 1e6, 2, lang)}M ${isEn ? "ly" : "năm ánh sáng"}`;
    const dec = ly >= 100 ? 0 : ly >= 10 ? 1 : 2;
    return `${fmtNum(ly, dec, lang)} ${isEn ? "ly" : "năm ánh sáng"}`;
  }

  function formatLight(ly, lang) {
    const isEn = lang === "en";
    const mins = ly * MIN_PER_LY;
    if (mins < 2) {
      const sec = Math.max(1, Math.round(mins * 60));
      return isEn ? `Light ${sec} sec` : `Ánh sáng ${sec} giây`;
    }
    if (mins < 120) {
      const m = Math.round(mins);
      return isEn ? `Light ${m} min` : `Ánh sáng ${m} phút`;
    }
    const hrs = mins / 60;
    if (hrs < 48) {
      const h = Math.round(hrs);
      return isEn ? `Light ${h} hr` : `Ánh sáng ${h} giờ`;
    }
    if (ly >= 1e6) return isEn ? `Light ${fmtNum(ly / 1e6, 2, lang)}M yr` : `Ánh sáng ${fmtNum(ly / 1e6, 2, lang)} triệu năm`;
    const yStr = ly >= 100 ? Math.round(ly).toLocaleString(isEn ? "en-US" : "vi-VN") : fmtNum(ly, 1, lang);
    return isEn ? `Light ${yStr} yr` : `Ánh sáng ${yStr} năm`;
  }

  function formatVoyager(ly, lang) {
    const isEn = lang === "en";
    const yrs = ly * VOYAGER_YR_PER_LY;
    if (yrs < 1) {
      const d = Math.max(1, Math.round(yrs * 365));
      return isEn ? `Voyager ${d} days` : `Voyager ${d} ngày`;
    }
    if (yrs >= 1e9) return isEn ? `Voyager ${fmtNum(yrs / 1e9, 1, lang)}B yr` : `Voyager ${fmtNum(yrs / 1e9, 1, lang)} tỷ năm`;
    if (yrs >= 1e6) return isEn ? `Voyager ${fmtNum(yrs / 1e6, 1, lang)}M yr` : `Voyager ${fmtNum(yrs / 1e6, 1, lang)} triệu năm`;
    if (yrs >= 1000) return isEn ? `Voyager ${Math.round(yrs).toLocaleString("en-US")} yr` : `Voyager ${Math.round(yrs).toLocaleString("vi-VN")} năm`;
    return isEn ? `Voyager ${Math.round(yrs)} yr` : `Voyager ${Math.round(yrs)} năm`;
  }

  // Exact single-line route summary: e.g. "9,55 AU · Ánh sáng 79 phút · Voyager 3 năm"
  function formatCompactRoute(ly, lang) {
    if (!Number.isFinite(ly) || ly <= 0) return "--";
    return `${formatDist(ly, lang)} · ${formatLight(ly, lang)} · ${formatVoyager(ly, lang)}`;
  }

  function setExpanded(btnId, panelId, open) {
    const btn = document.getElementById(btnId);
    const pan = document.getElementById(panelId);
    if (btn) btn.setAttribute("aria-expanded", String(!!open));
    if (pan) pan.classList.toggle("hidden", !open);
  }

  function resetCollapsed() {
    setExpanded("ck-origin-change", "ck-origin-edit-panel", false);
    setExpanded("ck-dest-change", "ck-dest-edit-panel", false);
    setExpanded("ck-more-toggle", "ck-more-panel", false);
  }

  function wire() {
    const bindToggle = (btnId, panelId, focusId) => {
      const btn = document.getElementById(btnId);
      const pan = document.getElementById(panelId);
      if (!btn || !pan || btn.dataset.rsWired) return;
      btn.dataset.rsWired = "1";
      btn.addEventListener("click", () => {
        const next = pan.classList.contains("hidden");
        setExpanded(btnId, panelId, next);
        if (next && focusId) {
          const el = document.getElementById(focusId);
          if (el) setTimeout(() => el.focus(), 20);
        }
      });
    };
    bindToggle("ck-origin-change", "ck-origin-edit-panel", "ck-orig-address");
    bindToggle("ck-dest-change", "ck-dest-edit-panel", "ck-pick-search");
    bindToggle("ck-more-toggle", "ck-more-panel", null);
  }

  function syncLabels(lang, originLabel, destLabel) {
    const isEn = lang === "en";
    const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setText("ck-lbl-from-k", isEn ? "From" : "Từ");
    setText("ck-lbl-to-k", isEn ? "To" : "Tới");
    setText("ck-origin-change", isEn ? "Change" : "Đổi");
    setText("ck-dest-change", isEn ? "Change" : "Đổi");
    setText("ck-more-label", isEn ? "More options" : "Tùy chọn thêm");
    setText("ck-origin-summary-val", originLabel || (isEn ? "Earth" : "Trái Đất"));
    setText("ck-dest-summary-val", destLabel || (isEn ? "Not chosen" : "Chưa chọn"));
  }

  return { formatCompactRoute, formatDist, formatLight, formatVoyager, setExpanded, resetCollapsed, wire, syncLabels };
});
