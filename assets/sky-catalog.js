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
  const PRO_STAR_LIMIT = 10.5;    // deep tier sky-c.bin (Pro, signed URL)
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

  function limits(view, maxStar = MAX_STAR_LIMIT) {
    const Z = zoomFactor(view);
    const dome = !!view && view.mode === "dome2d";
    let twi = 0;
    if (view && view.atmosphereOn && Number.isFinite(view.sunAlt)) {
      twi = 3.5 * smoothstep(-18, -6, view.sunAlt) + 2.5 * smoothstep(-6, 0, view.sunAlt);
    }
    const base = dome ? BASE_LIMIT_DOME : BASE_LIMIT_GLOBE;
    const star = Math.max(-1.5, Math.min(maxStar, base + LIMIT_PER_DECADE * Math.log10(Math.max(Z, 0.5))) - twi);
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

  /* ---------------- catalogue entries (deep-sky objects, named stars) ---------------- */
  const GREEK_NAME = { "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "ε": "epsilon", "ζ": "zeta", "η": "eta", "θ": "theta",
    "ι": "iota", "κ": "kappa", "λ": "lambda", "μ": "mu", "ν": "nu", "ξ": "xi", "ο": "omicron", "π": "pi", "ρ": "rho", "σ": "sigma",
    "τ": "tau", "υ": "upsilon", "φ": "phi", "χ": "chi", "ψ": "psi", "ω": "omega" };
  const GREEK_ABBR = { "α": "alp", "β": "bet", "γ": "gam", "δ": "del", "ε": "eps", "ζ": "zet", "η": "eta", "θ": "the", "ι": "iot", "κ": "kap",
    "λ": "lam", "μ": "mu", "ν": "nu", "ξ": "xi", "ο": "omi", "π": "pi", "ρ": "rho", "σ": "sig", "τ": "tau", "υ": "ups", "φ": "phi",
    "χ": "chi", "ψ": "psi", "ω": "ome" };
  const SUP = { "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  const VIRGO = new Set("M49 M58 M59 M60 M61 M84 M85 M86 M88 M89 M90 M91 M98 M99 M100".split(" "));

  function desigOf(row) {
    // returns {primary, all[]}; primary prefers Messier, then NGC/IC, then Caldwell
    const all = [];
    if (row.m) all.push("M" + row.m);
    if (row.ngc) all.push("NGC " + row.ngc);
    if (row.ic) all.push("IC " + row.ic);
    if (row.c) all.push("C " + row.c);
    let primary = row.m ? "M" + row.m : (row.ngc ? "NGC " + row.ngc : (row.ic ? "IC " + row.ic : (row.c ? "C " + row.c : row.id)));
    return { primary, all };
  }

  function addKeys(set, k, normalize) {
    const n = normalize(k);
    if (!n) return;
    set.add(n);
    set.add(n.replace(/\s+/g, ""));
  }

  // data = window.SkyDsoData ({fields, rows}); names = window.SkyNamesVi; ctx = {normalize, conById (Map id->{la,viS}), blocked:Set of normalized keys}
  function buildDsoEntries(data, names, ctx) {
    const F = {}; data.fields.forEach((f, i) => { F[f] = i; });
    const dsoNames = (names && names.dso) || {};
    const norm = ctx.normalize;
    const blocked = ctx.blocked || new Set();
    const out = [];
    data.rows.forEach((r) => {
      const g = (k) => r[F[k]];
      const sub = g("sub");
      const meta = DSO_SUB[sub];
      if (!meta) return;
      const row = { id: g("id"), m: g("m"), c: g("c"), ngc: g("ngc"), ic: g("ic") };
      const dz = desigOf(row);
      const nm = dsoNames[row.id] || {};
      const con = ctx.conById && ctx.conById.get(g("con"));
      const conVi = con ? con.viS : g("con");
      const conLa = con ? con.la : g("con");
      const common = g("en");
      const aka = (g("akaEn") || []).slice();
      const en = nm.en || common || (dz.primary + " (" + meta.en + ")");
      const vi = nm.vi || (meta.vi + " " + dz.primary);
      const mag = g("mag");
      const distLy = g("distLy");
      const dsrc = g("distSrc") || "";
      const hubble = g("hubble") || "";
      const maj = g("majAx"), min = g("minAx");
      const secondary = dz.all.filter((x) => x !== dz.primary && x !== row.id && x.replace(/\s+/g, "") !== row.id);
      const virgo = VIRGO.has(row.id);
      const sizeTxt = fmtArcmin(maj, min);
      const hv = hubbleVi(hubble, "vi"), he = hubbleVi(hubble, "en");
      const descVi = meta.vi + (hv ? " (" + hv + ")" : "") + " trong chòm " + conVi + (mag != null ? ", cấp sáng " + mag.toFixed(1) : "") + "." + (virgo ? " Thuộc Đám thiên hà Xử Nữ." : "");
      const descEn = meta.en + (he ? " (" + he + ")" : "") + " in " + conLa + (mag != null ? ", magnitude " + mag.toFixed(1) : "") + "." + (virgo ? " Member of the Virgo Cluster." : "");
      const keys = new Set();
      const textParts = [row.id];
      const addAll = (k) => { addKeys(keys, k, norm); textParts.push(k); };
      addAll(row.id);
      if (row.m) { addAll("M " + row.m); addAll("Messier " + row.m); }
      if (row.c) { addAll("C " + row.c); addAll("Caldwell " + row.c); }
      if (row.ngc) addAll("NGC " + row.ngc);
      if (row.ic) addAll("IC " + row.ic);
      [en, vi, common].concat(aka).forEach((k) => { if (k) addAll(k); });
      const aliases = [];
      (nm.al || []).forEach((a) => {
        const n = norm(a);
        if (!n) return;
        if (blocked.has(n) || blocked.has(n.replace(/\s+/g, ""))) { if (ctx.warn) ctx.warn("catalogue alias dropped (collides): " + a + " -> " + row.id); return; }
        aliases.push(a); addAll(a);
      });
      textParts.push(meta.vi, meta.en, meta.type);
      out.push({
        id: row.id, type: meta.type, sub, catSrc: "openngc", ra: g("ra"), dec: g("dec"), mag, magSrc: g("magSrc"),
        vi, en, ngc: secondary.join(" / "), m: row.m, c: row.c, desigPrimary: dz.primary, designations: dz.all,
        majAx: maj, minAx: min, pa: g("pa"), con: g("con"), conVi, conLa, hubble, akaEn: aka, aliases,
        distLy: Number.isFinite(distLy) ? distLy : null, distSrc: dsrc, noFly: !Number.isFinite(distLy),
        subVi: meta.vi, subEn: meta.en, sizeTxt, virgo, disputed: row.id === "M102",
        desc: descVi, descVi, descEn,
        dist: fmtCatDistance(Number.isFinite(distLy) ? distLy : null, dsrc, "vi"),
        searchText: norm(textParts.join(" ")), conText: norm([conVi, conLa, g("con")].join(" ")), exactKeys: keys,
        _idN: norm(row.id), _enN: norm(en), _viN: norm(vi),
      });
    });
    return out;
  }

  function buildDsoVectors(entries) {
    const n = entries.length, vec = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = entries[i].ra * Math.PI / 180, d = entries[i].dec * Math.PI / 180, cd = Math.cos(d);
      vec[i * 3] = cd * Math.cos(r); vec[i * 3 + 1] = cd * Math.sin(r); vec[i * 3 + 2] = Math.sin(d);
    }
    const order = [];
    for (let i = 0; i < n; i++) order.push(i);
    order.sort((a, b) => {
      const ma = entries[a].mag, mb = entries[b].mag;
      if (ma == null && mb == null) return a - b;
      if (ma == null) return 1;
      if (mb == null) return -1;
      return ma - mb || a - b;
    });
    return { vec, order: Int32Array.from(order) };
  }

  // data = window.SkyNamedStarData; names = window.SkyNamesVi; ctx as above (+ conById has gen)
  function buildStarEntries(data, names, ctx) {
    const F = {}; data.fields.forEach((f, i) => { F[f] = i; });
    const norm = ctx.normalize;
    const viOk = new Set(data.viOk || []);
    const trads = (names && names.star) || {};
    const out = [];
    data.rows.forEach((r) => {
      const g = (k) => r[F[k]];
      const proper = g("proper"), greek = g("greek"), sup = g("sup"), flam = g("flam");
      const con = ctx.conById && ctx.conById.get(g("con"));
      const conAbbr = g("con");
      const gen = con ? con.gen : conAbbr;
      const conVi = con ? con.viS : conAbbr;
      const bayer = greek ? greek + (sup ? SUP[sup] || sup : "") : "";
      const tr = proper && viOk.has(proper) && trads[proper] ? trads[proper].vn : "";
      const designation = bayer ? bayer + " " + conAbbr : (flam ? flam + " " + conAbbr : "");
      const en = proper || (bayer ? bayer + " " + gen : (flam ? flam + " " + gen : g("id")));
      const vi = tr ? "Sao " + tr + " (" + proper + ")" : (proper || (bayer ? bayer + " " + conVi : (flam ? flam + " " + conVi : g("id"))));
      const hip = g("hip"), hd = g("hd");
      const mag = g("mag"), distLy = g("distLy");
      const keys = new Set();
      const text = [g("id")];
      const add = (k) => { if (k) { addKeys(keys, k, norm); text.push(k); } };
      add(proper); add(tr); add(g("id"));
      if (hip) add("HIP " + hip);
      if (hd) add("HD " + hd);
      if (greek) {
        const nm = GREEK_NAME[greek], ab = GREEK_ABBR[greek], sn = sup || "";
        add(nm + sn + " " + conAbbr); add(nm + " " + sn + " " + conAbbr); add(ab + sn + " " + conAbbr);
        add(nm + sn + " " + gen); add(nm + " " + conAbbr);
        if (!sn) { add(ab + " " + conAbbr); } else { add(ab + " " + sn + " " + conAbbr); }
      }
      if (flam) { add(flam + " " + conAbbr); add(flam + " " + gen); }
      text.push("sao star");
      out.push({
        id: g("id"), type: "star", catSrc: "hyg", ra: g("ra"), dec: g("dec"), mag, bv: g("bv") == null ? 0.65 : g("bv"), spect: g("spect"),
        vi, en, ngc: designation, hip, hd, proper, greek, sup, flam, con: conAbbr, conVi, conLa: con ? con.la : conAbbr,
        distLy: Number.isFinite(distLy) ? distLy : null, distSrc: "star", absmag: g("absmag"), trad: tr, designation: designation,
        pmRA: g("pmra") || 0, pmDec: g("pmdec") || 0,
        subVi: "Sao", subEn: "Star",
        desc: "", descVi: "Sao" + (g("spect") ? " quang phổ " + g("spect") : "") + " trong chòm " + conVi + ", cấp sáng " + mag.toFixed(1) + ".",
        descEn: (g("spect") ? g("spect") + " star" : "Star") + " in " + (con ? con.la : conAbbr) + ", magnitude " + mag.toFixed(1) + ".",
        dist: fmtCatDistance(Number.isFinite(distLy) ? distLy : null, "star", "vi"),
        searchText: norm(text.join(" ")), conText: norm([conVi, con ? con.la : "", gen].join(" ")), exactKeys: keys,
        _idN: norm(g("id")), _enN: norm(en), _viN: norm(vi),
      });
    });
    return out;
  }
  const MASTER_HIP = {Sirius:32349,Canopus:30438,RigilKent:71683,Proxima:70890,Arcturus:69673,Vega:91262,Capella:24608,Rigel:24436,Procyon:37279,Betelgeuse:27989,Achernar:7588,Altair:97649,Aldebaran:21421,Antares:80763,Spica:65474,Pollux:37826,Fomalhaut:113368,Deneb:102098,Regulus:49669,Alpheratz:677,Mirach:5447,Polaris:11767,Thuban:68756,Bellatrix:25336,Alnilam:26311,Alnitak:26727,Mintaka:25930,Saiph:27366,Dubhe:54061,Merak:53910,Phecda:58001,Megrez:59774,Alioth:62956,Mizar:65378,Alkaid:67301,Acrux:60718,Mimosa:62434,Gacrux:61084,Castor:36850};
  const api = {
    BASE_LIMIT_GLOBE, BASE_LIMIT_DOME, MAX_STAR_LIMIT, PRO_STAR_LIMIT,
    parseSks2, concatTiers, upperBound, zoomFactor, limits,
    DSO_SUB, hubbleVi, fmtArcmin, fmtLy, fmtCatDistance, loadScript, fmtStarCount, smoothstep,
    MASTER_HIP, buildDsoEntries, buildDsoVectors, buildStarEntries,
  };
  global.SkyCatalog = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
