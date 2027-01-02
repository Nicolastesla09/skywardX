/* SKY-261: Pure helpers & DOM formatter for the compact #detail-sheet celestial profile card. */
(function (global) {
  "use strict";

  const COMPASS_VI = ["B", "ĐB", "Đ", "ĐN", "N", "TN", "T", "TB"];
  const COMPASS_EN = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

  function normalizeTitle(s) {
    return String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function shouldHideSub(title, sub) {
    const t = normalizeTitle(title);
    const s = normalizeTitle(sub);
    if (!s || s === "-" || s === "--") return true;
    if (!t) return false;
    if (s === t) return true;
    // Also hide when title already contains the full subtitle word sequence (e.g. "Pluto — Sao Diêm Vương" vs "Pluto")
    return (" " + t + " ").includes(" " + s + " ");
  }

  function formatShortCompass(az, lang) {
    if (!Number.isFinite(az)) return "";
    const norm = ((az % 360) + 360) % 360;
    const idx = Math.round(norm / 45) % 8;
    return lang === "en" ? COMPASS_EN[idx] : COMPASS_VI[idx];
  }

  function formatVisibilityHint(mag, alt, lang) {
    const en = lang === "en";
    if (!Number.isFinite(alt)) return "";
    if (alt < 0) return en ? "Below the horizon" : "Đang ở dưới chân trời";
    if (!Number.isFinite(mag)) return en ? "Above the horizon" : "Đang ở trên chân trời";
    if (mag <= 4.5) return en ? "Easily visible to the naked eye" : "Mắt thường thấy rõ";
    if (mag <= 6.0) return en ? "Visible to the naked eye under dark skies" : "Mắt thường thấy được ở nơi trời tối";
    if (mag <= 9.5) return en ? "Needs binoculars" : "Cần ống nhòm";
    return en ? "Needs a telescope" : "Cần kính thiên văn";
  }

  function formatSubDayDuration(mins, lang) {
    const en = lang === "en";
    if (!Number.isFinite(mins) || mins <= 0) return "";
    if (mins < 2) {
      const sec = Math.max(1, Math.round(mins * 60));
      return en ? `${sec} sec` : `${sec} giây`;
    }
    if (mins < 120) {
      return en ? `${Math.round(mins)} min` : `${Math.round(mins)} phút`;
    }
    const hrs = (mins / 60).toFixed(1);
    const hrsFmt = en ? hrs : hrs.replace(".", ",");
    return en ? `${hrsFmt} hr` : `${hrsFmt} giờ`;
  }

  function fmtMag(mag, lang) {
    if (!Number.isFinite(mag)) return "";
    const s = mag.toFixed(1);
    return lang === "en" ? s : s.replace(".", ",");
  }

  function applyMetrics(opts) {
    const doc = global.document;
    if (!doc) return;
    const { mag, az, alt, lang } = opts || {};
    const en = lang === "en";
    const $ = (id) => doc.getElementById(id);

    const hasMag = Number.isFinite(mag);
    const hasAz = Number.isFinite(az);
    const hasAlt = Number.isFinite(alt);

    const setLbl = (id, txt) => { const el = $(id); if (el) el.textContent = txt; };
    setLbl("det-lbl-mag", en ? "Mag" : "Độ sáng");
    setLbl("det-lbl-az", en ? "Az" : "Hướng");
    setLbl("det-lbl-alt", en ? "Alt" : "Cao");

    const setItem = (wrapId, valId, show, val) => {
      const w = $(wrapId);
      const v = $(valId);
      if (v) v.textContent = show ? val : "";
      if (w) w.hidden = !show;
    };

    const dir = hasAz ? formatShortCompass(az, lang) : "";
    setItem("det-m-mag", "det-mag", hasMag, hasMag ? fmtMag(mag, lang) : "");
    setItem("det-m-az", "det-az", hasAz, hasAz ? `${Math.round(((az % 360) + 360) % 360)}°${dir ? " " + dir : ""}` : "");
    setItem("det-m-alt", "det-alt", hasAlt, hasAlt ? `${Math.round(alt)}°` : "");

    const sep1 = $("det-m-sep-1");
    const sep2 = $("det-m-sep-2");
    if (sep1) sep1.hidden = !(hasMag && (hasAz || hasAlt));
    if (sep2) sep2.hidden = !(hasAz && hasAlt);

    const line = $("det-metrics-line");
    if (line) line.hidden = !(hasMag || hasAz || hasAlt);

    const hintEl = $("det-vis-hint");
    if (hintEl) {
      const hint = formatVisibilityHint(mag, alt, lang);
      hintEl.textContent = hint;
      hintEl.hidden = !hint;
    }
  }

  const api = {
    shouldHideSub,
    formatShortCompass,
    formatVisibilityHint,
    formatSubDayDuration,
    applyMetrics,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyDetailCard = api;
})(typeof window !== "undefined" ? window : globalThis);
