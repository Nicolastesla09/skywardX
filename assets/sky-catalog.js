/* =====================================================================
   SkyCatalog - pure helpers for the real-sky catalogue: SKS2 star tiers, magnitude limits that
   follow zoom and twilight, deep-sky sub-types and formatting, script injection.
   UMD-style: module.exports under node (unit tests), window.SkyCatalog in the browser.
   Star data: d3-celestial (BSD-3) + HYG v4.1 proper motions (CC BY-SA 4.0), see assets/SKY_DATA_CREDITS.md.
   ===================================================================== */
(function (global) {
  "use strict";

  // Tuning constants (kept named so the visual pass can adjust them in one place)
  const BASE_LIMIT_GLOBE = 6.0;   // naked-eye limit at globe zoom 1
  const BASE_LIMIT_DOME = 6.3;    // naked-eye limit at dome fov 64
  const MAX_STAR_LIMIT = 8.0;     // deepest tier shipped
  const LIMIT_PER_DECADE = 3.2;   // limiting magnitude gained per 10x zoom
  const DSO_BASE = 5.5;
  const DSO_PER_DECADE = 4.5;
  const DSO_MAX = 12;

  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  /* ---------------- SKS2 star tiers ---------------- */
  // Layout: "SKS2", uint32 n, float32 magMin, float32 magMax, then six int16 columns of length n:
  // ra*100-18000, dec*100, mag*1000, bv*1000, pmra (mas/yr, mu_alpha*cos dec), pmdec (mas/yr).
  function parseSks2(buf) {
    const dv = new DataView(buf);
    const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
    if (magic !== "SKS2") throw new Error("not an SKS2 file");
    const n = dv.getUint32(4, true);
    const magMin = dv.getFloat32(8, true);
    const magMax = dv.getFloat32(12, true);
    if (buf.byteLength < 16 + n * 12) throw new Error("SKS2 truncated");
    const col = (k) => {
      const out = new Float32Array(n);
      const base = 16 + k * n * 2;
      for (let i = 0; i < n; i++) out[i] = dv.getInt16(base + i * 2, true);
      return out;
    };
    const ra = col(0), dec = col(1), mag = col(2), bv = col(3), pmra = col(4), pmdec = col(5);
    for (let i = 0; i < n; i++) {
      ra[i] = (ra[i] + 18000) / 100;
      dec[i] = dec[i] / 100;
      mag[i] = mag[i] / 1000;
      bv[i] = bv[i] / 1000;
    }
    return { n, magMin, magMax, ra, dec, mag, bv, pmra, pmdec };
  }

  function concatTiers(a, b) {
    if (!a) return b;
    if (!b) return a;
    const n = a.n + b.n;
    const out = { n, magMin: Math.min(a.magMin, b.magMin), magMax: Math.max(a.magMax, b.magMax) };
    ["ra", "dec", "mag", "bv", "pmra", "pmdec"].forEach((k) => {
      const arr = new Float32Array(n);
      arr.set(a[k], 0);
      arr.set(b[k], a.n);
      out[k] = arr;
    });
    return out;
  }

  // Number of leading entries with value <= m in an ascending-sorted array.
  function upperBound(sorted, m) {
    let lo = 0, hi = sorted ? sorted.length : 0;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] <= m) lo = mid + 1; else hi = mid;
    }
    return lo;
  }

  /* ---------------- Magnitude limits ---------------- */
  // Z = 1 at the defaults (globe zoom 1, dome fov 64).
  function zoomFactor(view) {
    if (view && view.mode === "dome2d") {
      const fov = Math.max(10, Math.min(120, view.fov || 64));
      return Math.tan(32 * Math.PI / 180) / Math.tan(fov * 0.5 * Math.PI / 180);
    }
    return Math.max(0.2, (view && view.globeZoom) || 1);
  }

  function limits(view) {
    const Z = zoomFactor(view);
    const dome = !!view && view.mode === "dome2d";
    let twi = 0;
    if (view && view.atmosphereOn && Number.isFinite(view.sunAlt)) {
      twi = 3.5 * smoothstep(-18, -6, view.sunAlt) + 2.5 * smoothstep(-6, 0, view.sunAlt);
    }
    const base = dome ? BASE_LIMIT_DOME : BASE_LIMIT_GLOBE;
    const star = Math.max(-1.5, Math.min(MAX_STAR_LIMIT, base + LIMIT_PER_DECADE * Math.log10(Math.max(Z, 0.5))) - twi);
    const dso = Math.min(DSO_MAX, DSO_BASE + DSO_PER_DECADE * Math.log10(Math.max(Z, 0.2)) - twi);
    const starLbl = Z >= 1.6 ? 1.0 + 3.5 * Math.log10(Z) : -99;
    const dsoLbl = Z >= 1.6 ? dso - 1.5 : -99;
    return { star, dso, starLbl, dsoLbl, Z, twi };
  }

  /* ---------------- Deep-sky sub-types ---------------- */
  const DSO_SUB = {
    gx:  { type: "galaxy",  vi: "Thiên hà",                       en: "Galaxy",                 marker: "gx" },
    oc:  { type: "cluster", vi: "Cụm sao mở",                     en: "Open cluster",           marker: "oc" },
    gc:  { type: "cluster", vi: "Cụm sao cầu",                    en: "Globular cluster",       marker: "gc" },
    ast: { type: "cluster", vi: "Nhóm sao (asterism)",            en: "Asterism",               marker: "oc" },
    sc:  { type: "cluster", vi: "Đám mây sao",                    en: "Star cloud",             marker: "oc" },
    pn:  { type: "nebula",  vi: "Tinh vân hành tinh",             en: "Planetary nebula",       marker: "pn" },
    en:  { type: "nebula",  vi: "Tinh vân phát xạ (vùng H II)",   en: "Emission nebula (H II region)", marker: "en" },
    cn:  { type: "nebula",  vi: "Cụm sao kèm tinh vân",           en: "Cluster with nebula",    marker: "en" },
    rn:  { type: "nebula",  vi: "Tinh vân phản xạ",               en: "Reflection nebula",      marker: "rn" },
    snr: { type: "nebula",  vi: "Tàn tích siêu tân tinh",         en: "Supernova remnant",      marker: "snr" },
    dn:  { type: "nebula",  vi: "Tinh vân tối",                   en: "Dark nebula",            marker: "dn" },
    ds:  { type: "star",    vi: "Sao đôi",                        en: "Double star",            marker: "ds" },
  };

  function hubbleVi(h, lang) {
    const en = lang === "en";
    const s = String(h || "").trim();
    if (!s) return "";
    if (/^S0/.test(s)) return en ? "lenticular" : "dạng thấu kính";
    if (/^SB/.test(s)) return en ? "barred spiral" : "xoắn ốc có thanh";
    if (/^S/.test(s)) return en ? "spiral" : "xoắn ốc";
    if (/^E/.test(s)) return en ? "elliptical" : "elip";
    if (/^I/.test(s)) return en ? "irregular" : "vô định hình";
    return "";
  }

  function fmtArcmin(maj, min, lang) {
    if (!(maj > 0)) return "";
    const f = (v) => {
      if (v >= 60) return (v / 60).toFixed(v >= 600 ? 0 : 1).replace(/\.0$/, "") + "°";
      return v.toFixed(1) + "′";
    };
    if (min > 0 && Math.abs(min - maj) > 0.05) return f(maj) + " × " + f(min);
    return f(maj);
  }

  function fmtLy(ly, lang) {
    const en = lang === "en";
    const trim = (v, d) => v.toFixed(d).replace(/\.0+$/, "");
    if (ly >= 1e9) return trim(ly / 1e9, 1) + (en ? " billion ly" : " tỷ năm ánh sáng");
    if (ly >= 1e6) return trim(ly / 1e6, ly >= 1e7 ? 0 : 1) + (en ? " million ly" : " triệu năm ánh sáng");
    if (ly >= 1e4) return trim(ly / 1e3, 1) + (en ? " thousand ly" : " nghìn năm ánh sáng");
    return String(Math.round(ly)) + (en ? " ly" : " năm ánh sáng");
  }

  // src: "lit" | "px" | "z" | "star"; distLy null => unknown
  function fmtCatDistance(distLy, src, lang) {
    const en = lang === "en";
    if (!Number.isFinite(distLy) || distLy <= 0) return en ? "Unknown" : "Chưa rõ";
    const approx = distLy >= 300 || src === "lit" || src === "z" || src === "px";
    let s = (approx ? "≈ " : "") + fmtLy(distLy, lang);
    if (src === "px") s += en ? " (from parallax)" : " (theo thị sai)";
    else if (src === "z") s += en ? " (estimated from redshift)" : " (ước tính theo dịch chuyển đỏ)";
    else if (src === "lit") s += en ? " (literature value)" : " (giá trị tham khảo)";
    else if (src === "star" && distLy > 1500) s += en ? " (uncertain parallax)" : " (thị sai không chắc chắn)";
    return s;
  }

  /* ---------------- script injection (also works on file://) ---------------- */
  function loadScript(url) {
    return new Promise((resolve, reject) => {
      if (typeof document === "undefined") { reject(new Error("no document")); return; }
      const s = document.createElement("script");
      s.src = url;
      s.async = true;
      s.onload = () => resolve(url);
      s.onerror = () => reject(new Error("failed to load " + url));
      document.head.appendChild(s);
    });
  }

  function fmtStarCount(n) {
    return n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n);
  }

  const api = {
    BASE_LIMIT_GLOBE, BASE_LIMIT_DOME, MAX_STAR_LIMIT,
    parseSks2, concatTiers, upperBound, zoomFactor, limits,
    DSO_SUB, hubbleVi, fmtArcmin, fmtLy, fmtCatDistance, loadScript, fmtStarCount, smoothstep,
  };
  global.SkyCatalog = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
