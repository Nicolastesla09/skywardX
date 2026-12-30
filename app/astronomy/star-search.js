/* SkyWardX star search over the whole HYG v4.1 catalogue (assets/catalog/stars-hyg.js, loaded only when a query needs it):
   - catalogue numbers: HIP, HD, HR (Bright Star), Gliese/GJ, with or without a component letter;
   - property questions: nearest, brightest, red giants, supergiants, white dwarfs, red dwarfs, variables, planet hosts.
   Pure (no DOM). UMD-style: module.exports under node, window.SkyStarSearch in the browser.
   The spectral classification is read from the HYG "spect" text (MK luminosity class or a d/sd/g/c prefix); stars whose
   type is not written there simply do not appear in a type list. */
(function (global) {
  "use strict";

  const PC_LY = 3.26156;
  const FIELDS = ["hip", "hd", "hr", "gl", "ra", "dec", "mag", "dist", "spect", "ci", "proper", "bf", "var"];

  /* Planet hosts with at least one confirmed planet (NASA Exoplanet Archive, December 2026), as HIP numbers, or Gliese
     designations for stars without one. Disputed cases (tau Ceti, Fomalhaut, Aldebaran) are left out on purpose. */
  const EXO_HOSTS = [
    "hip:70890", "hip:87937", "hip:54035", "hip:16537", "hip:57548", "hip:36208", "hip:108870", "hip:80824", "hip:113020", "hip:106440",
    "hip:74995", "gl:667c", "hip:64924", "hip:57087", "hip:37826", "hip:40693", "hip:43587", "hip:27887", "gl:1214", "hip:7513",
    "hip:53721", "hip:116727", "hip:67275", "hip:113357", "hip:79248", "hip:65721", "hip:98505", "hip:27321", "hip:96901", "hip:114189",
    "hip:108859",
  ];

  /* SKY-238: the whole list once assets/live/exoplanets.json has been read; the few above stay as the fallback */
  let hostList = EXO_HOSTS;
  function setHosts(keys) { hostList = Array.isArray(keys) && keys.length ? keys : EXO_HOSTS; }

  const GREEK = { Alp: "α", Bet: "β", Gam: "γ", Del: "δ", Eps: "ε", Zet: "ζ", Eta: "η", The: "θ", Iot: "ι", Kap: "κ", Lam: "λ", Mu: "μ", Nu: "ν", Xi: "ξ", Omi: "ο", Pi: "π", Rho: "ρ", Sig: "σ", Tau: "τ", Ups: "υ", Phi: "φ", Chi: "χ", Psi: "ψ", Ome: "ω" };
  const SUP = { 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };

  function norm(s) {
    return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d")
      .replace(/[^a-z0-9.]+/g, " ").replace(/\s+/g, " ").trim();
  }

  /* HYG bf ("9Alp CMa", "Alp2Cen", "51 Peg") as a display name: the Bayer letter in Greek when there is one */
  function bfName(bf) {
    const s = String(bf || "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    const m = /^(\d*)\s*([A-Z][a-z]{1,2})(\d?)\s*([A-Z][A-Za-z]{2})$/.exec(s);
    if (m && GREEK[m[2]]) return GREEK[m[2]] + (m[3] ? SUP[m[3]] || "" : "") + " " + m[4];
    const f = /^(\d+)\s+([A-Z][A-Za-z]{2})$/.exec(s);
    return f ? f[1] + " " + f[2] : s;
  }

  /* spectral class letter and MK luminosity class (I for every supergiant subclass) */
  function spectInfo(sp) {
    const s = String(sp || "").trim();
    const m = /^(sd|d|g|c)?\s*([OBAFGKMLTYDCSNW])/.exec(s);
    if (!m) return { cls: "", lum: "" };
    const cls = m[2];
    if (cls === "D") return { cls, lum: "" };
    const pre = m[1];
    let lum = pre === "sd" ? "VI" : pre === "d" ? "V" : pre === "g" ? "III" : pre === "c" ? "I" : "";
    if (!lum) {
      const rest = s.slice(m[0].length);
      const l = /(?:^|[\d.\-/:+])\s*(Ia0|Iab|Ia|Ib|III|II|IV|VI|V|I)(?![IV])/.exec(rest);
      if (l) lum = /^I(a|b|ab|a0)?$/.test(l[1]) ? "I" : l[1];
    }
    return { cls, lum };
  }

  /* "HD 209458", "hip71681", "Gliese 667 C", "sao gần nhất", "red giants" -> query object, or null */
  function parseQuery(q) {
    const n = norm(q);
    if (!n) return null;
    const id = /^(hip|hd|hr|gliese|gl|gj)\s*0*(\d+(?:\.\d+)?)\s*([a-f])?$/.exec(n);
    if (id) {
      const cat = id[1] === "gliese" || id[1] === "gj" ? "gl" : id[1];
      return { kind: "id", cat, num: Number(id[2]), comp: id[3] || "" };
    }
    const naked = /mat thuong|naked eye|nhin thay|visible/.test(n);
    const P = [
      ["exohost", /co hanh tinh|sao chu|planet host|exoplanet host|host star|with planets|have planets/],
      ["supergiant", /sieu khong lo|supergiant/],
      ["redgiant", /khong lo do|red giant/],
      ["whitedwarf", /lun trang|white dwarf/],
      ["reddwarf", /lun do|red dwarf/],
      ["variable", /bien quang|variable star|variables/],
      ["nearest", /gan nhat|nearest|closest/],
      ["brightest", /sang nhat|brightest/],
    ];
    for (let i = 0; i < P.length; i++) if (P[i][1].test(n)) return { kind: "prop", prop: P[i][0], naked };
    return null;
  }

  function glKey(gl) {
    const m = /^(gl|gj|nn|wo)\s*(\d+(?:\.\d+)?)\s*([a-z])?/i.exec(String(gl || "").trim());
    if (!m) return null;
    const pre = /^g/i.test(m[1]) ? "gl" : m[1].toLowerCase();
    return { base: pre + Number(m[2]), comp: (m[3] || "").toLowerCase() };
  }

  /* SkyHygIndex {rows} -> index with typed columns and number maps */
  function build(data) {
    const lines = String((data && data.rows) || "").split("\n").filter((l) => l.length);
    const N = lines.length;
    const I = {
      size: N, v: data && data.v, hip: new Int32Array(N), hd: new Int32Array(N), hr: new Int32Array(N), ra: new Float64Array(N), dec: new Float64Array(N),
      mag: new Float32Array(N), dist: new Float64Array(N), ci: new Float32Array(N), gl: new Array(N), spect: new Array(N), proper: new Array(N), bf: new Array(N), vr: new Array(N),
      byHip: new Map(), byHd: new Map(), byHr: new Map(), byGl: new Map(), _cls: null,
    };
    const better = (map, k, i) => { const j = map.get(k); if (j == null || I.mag[i] < I.mag[j]) map.set(k, i); };
    for (let i = 0; i < N; i++) {
      const f = lines[i].split("|");
      I.hip[i] = +f[0] || 0; I.hd[i] = +f[1] || 0; I.hr[i] = +f[2] || 0;
      I.gl[i] = f[3] || ""; I.ra[i] = +f[4] || 0; I.dec[i] = +f[5] || 0;
      I.mag[i] = f[6] ? +f[6] : 99; I.dist[i] = f[7] ? +f[7] : 0; I.spect[i] = f[8] || "";
      I.ci[i] = f[9] ? +f[9] : NaN; I.proper[i] = f[10] || ""; I.bf[i] = f[11] || ""; I.vr[i] = f[12] || "";
      if (I.hip[i]) better(I.byHip, I.hip[i], i);
      if (I.hd[i]) better(I.byHd, I.hd[i], i);
      if (I.hr[i]) better(I.byHr, I.hr[i], i);
      const g = glKey(I.gl[i]);
      if (g) { better(I.byGl, g.base, i); if (g.comp) better(I.byGl, g.base + g.comp, i); }
    }
    return I;
  }

  function lookup(I, cat, num, comp) {
    if (!I || !(num > 0)) return -1;
    let j;
    if (cat === "hip") j = I.byHip.get(num);
    else if (cat === "hd") j = I.byHd.get(num);
    else if (cat === "hr") j = I.byHr.get(num);
    else if (cat === "gl") j = I.byGl.get("gl" + num + (comp || ""));
    return j == null ? -1 : j;
  }

  function nameOf(I, i) {
    return I.proper[i] || bfName(I.bf[i]) || I.gl[i] || (I.hd[i] ? "HD " + I.hd[i] : I.hip[i] ? "HIP " + I.hip[i] : "HYG #" + i);
  }

  /* a plain object for one star, shaped for the search registry */
  function entry(I, i) {
    if (!I || i < 0 || i >= I.size) return null;
    const d = I.dist[i] > 0 ? I.dist[i] : 0;
    const desig = [];
    if (I.hip[i]) desig.push("HIP " + I.hip[i]);
    if (I.hd[i]) desig.push("HD " + I.hd[i]);
    if (I.hr[i]) desig.push("HR " + I.hr[i]);
    if (I.gl[i]) desig.push(I.gl[i]);
    const bf = bfName(I.bf[i]);
    const gk = glKey(I.gl[i]);
    const id = I.hip[i] ? "NM:HIP" + I.hip[i] : "HYG:" + (I.hd[i] ? "HD" + I.hd[i] : gk ? gk.base + gk.comp : "i" + i);
    return {
      id, hyg: i, name: nameOf(I, i), proper: I.proper[i], bf, hip: I.hip[i] || undefined, hd: I.hd[i] || undefined, hr: I.hr[i] || undefined, gl: I.gl[i] || undefined,
      ra: I.ra[i], dec: I.dec[i], mag: I.mag[i] < 90 ? Math.round(I.mag[i] * 100) / 100 : null, distLy: d ? d * PC_LY : null,
      absmag: d && I.mag[i] < 90 ? Math.round(I.mag[i] * 100) / 100 - 5 * Math.log10(d / 10) : null,
      spect: I.spect[i], ci: Number.isFinite(I.ci[i]) ? Math.round(I.ci[i] * 100) / 100 : null, variable: I.vr[i] || "", desig,
    };
  }

  function classes(I) {
    if (I._cls) return I._cls;
    const c = new Array(I.size);
    for (let i = 0; i < I.size; i++) c[i] = spectInfo(I.spect[i]);
    return (I._cls = c);
  }
  function absmagOf(I, i) { return I.dist[i] > 0 && I.mag[i] < 90 ? I.mag[i] - 5 * Math.log10(I.dist[i] / 10) : null; }

  /* indices of the stars that answer a property question, best first. opts: {limit (30), naked (mag <= 6)} */
  function query(I, prop, opts) {
    opts = opts || {};
    const limit = opts.limit || 30, naked = !!opts.naked;
    if (!I) return [];
    const C = classes(I);
    const byDist = (a, b) => I.dist[a] - I.dist[b] || I.mag[a] - I.mag[b];
    const byMag = (a, b) => I.mag[a] - I.mag[b] || (I.dist[a] || 1e9) - (I.dist[b] || 1e9);
    let pick, order;
    if (prop === "exohost") {
      const set = new Set();
      hostList.forEach((k) => { const p = k.split(":"); const m = /^(\d+(?:\.\d+)?)([a-z]?)$/.exec(p[1]); const j = lookup(I, p[0], Number(m[1]), m[2]); if (j >= 0) set.add(j); });
      pick = (i) => set.has(i); order = byDist;
    } else if (prop === "nearest") { pick = (i) => I.dist[i] > 0; order = byDist; }
    else if (prop === "brightest") { pick = (i) => I.mag[i] < 90; order = byMag; }
    else if (prop === "redgiant") { pick = (i) => (C[i].cls === "K" || C[i].cls === "M") && (C[i].lum === "III" || C[i].lum === "II"); order = byMag; }
    else if (prop === "supergiant") { pick = (i) => C[i].lum === "I"; order = byMag; }
    else if (prop === "whitedwarf") { pick = (i) => C[i].cls === "D" && I.dist[i] > 0; order = byDist; }
    else if (prop === "reddwarf") { pick = (i) => { if (C[i].cls !== "M" || !(C[i].lum === "V" || C[i].lum === "VI" || C[i].lum === "")) return false; const a = absmagOf(I, i); return a != null && a > 8; }; order = byDist; }
    else if (prop === "variable") { pick = (i) => !!I.vr[i] && I.mag[i] < 90; order = byMag; }
    else return [];
    const out = [];
    for (let i = 0; i < I.size; i++) if (pick(i) && (!naked || I.mag[i] <= 6)) out.push(i);
    out.sort(order);
    return out.length > limit ? out.slice(0, limit) : out;
  }

  const api = { parseQuery, spectInfo, bfName, build, lookup, entry, query, setHosts, EXO_HOSTS, PC_LY, FIELDS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyStarSearch = api;
})(typeof window !== "undefined" ? window : globalThis);
