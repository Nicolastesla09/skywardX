/* Skyward registry: one searchable list of every object the app knows (solar-system bodies, stars, deep-sky objects,
   constellations, spacecraft, cosmic-map structures, nearby stars, meteor showers ...), with de-duplication and a ranked
   search. Pure (no DOM, no globals besides SkyRegistry): index.html feeds it, the tests exercise it in node.
   UMD-style: module.exports under node, window.SkyRegistry in the browser. */
(function (global) {
  "use strict";

  const GREEK = {
    "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "ε": "epsilon", "ζ": "zeta", "η": "eta", "θ": "theta", "ι": "iota", "κ": "kappa", "λ": "lambda", "μ": "mu",
    "ν": "nu", "ξ": "xi", "ο": "omicron", "π": "pi", "ρ": "rho", "σ": "sigma", "ς": "sigma", "τ": "tau", "υ": "upsilon", "φ": "phi", "χ": "chi", "ψ": "psi", "ω": "omega",
  };
  const GREEK_ABBR = {
    alpha: "alf", beta: "bet", gamma: "gam", delta: "del", epsilon: "eps", zeta: "zet", eta: "eta", theta: "the", iota: "iot", kappa: "kap", lambda: "lam", mu: "mu",
    nu: "nu", xi: "xi", omicron: "omi", pi: "pi", rho: "rho", sigma: "sig", tau: "tau", upsilon: "ups", phi: "phi", chi: "chi", psi: "psi", omega: "ome",
  };
  const RE_GREEK = /[αβγδεζηθικλμνξοπρσςτυφχψω]/g;
  const RE_MARKS = /[̀-ͯ]/g;

  /* lower case, no diacritics, d for đ, Greek letters spelt out, punctuation as a space, single spaces */
  function normalize(s) {
    if (s == null) return "";
    let t = String(s).toLowerCase();
    t = t.replace(RE_GREEK, (c) => " " + GREEK[c] + " ");        // before NFD so "ά" still counts as alpha below
    t = t.normalize("NFD").replace(RE_MARKS, "").replace(/đ/g, "d");
    t = t.replace(RE_GREEK, (c) => " " + GREEK[c] + " ");
    t = t.replace(/[-_.’'`*:/()\[\]·,;!?"“”+&]/g, " ");
    return t.replace(/\s+/g, " ").trim();
  }
  const cz = (k) => k.replace(/ /g, "").replace(/^(ngc|ic|hip|hd)0+(?=\d)/, "$1");
  const compact = (s) => cz(normalize(s));

  /* ---------------- Damerau-Levenshtein (optimal string alignment) with an early exit ---------------- */
  function dl(a, b, max) {
    const la = a.length, lb = b.length;
    if (Math.abs(la - lb) > max) return max + 1;
    if (a === b) return 0;
    let p2 = new Array(lb + 1), p1 = new Array(lb + 1), cur = new Array(lb + 1);
    for (let j = 0; j <= lb; j++) p1[j] = j;
    for (let i = 1; i <= la; i++) {
      cur[0] = i;
      let rowMin = cur[0];
      for (let j = 1; j <= lb; j++) {
        const c = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + c);
        if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      const t = p2; p2 = p1; p1 = cur; cur = t;
    }
    return p1[lb];
  }

  const DEFAULT_FAME = {
    sun: 100, planet: 100, dwarf: 100, moon: 100, star: 40, galaxy: 50, nebula: 50, cluster: 50, constellation: 70, blackhole: 60, exoplanet: 60,
    spacecraft: 60, observatory: 60, lvgalaxy: 50, galaxycluster: 30, galaxygroup: 30, supercluster: 30, arm: 30, region: 30, meteor: 30, nm: 20,
  };
  const FAMILY = {
    star: "star", nm: "star", galaxy: "dso", nebula: "dso", cluster: "dso", lvgalaxy: "dso",
  };
  const family = (k) => FAMILY[k] || k;

  /* the tier a text match would have; see search() */
  function create() {
    const list = [];
    const byId = new Map();
    const byHip = new Map();
    const byKey = new Map();           // compact key -> first entry (resolve())
    const desigMap = new Map();        // compact designation -> entry (dso family)
    const grid = new Map();            // star family, 1 degree cells
    const R = { version: 0 };

    const gridKey = (ra, dec) => Math.floor(((ra % 360) + 360) % 360) + "_" + Math.floor(dec);
    function sepDeg(ra1, dec1, ra2, dec2) {
      const D = Math.PI / 180;
      const c = Math.sin(dec1 * D) * Math.sin(dec2 * D) + Math.cos(dec1 * D) * Math.cos(dec2 * D) * Math.cos((ra1 - ra2) * D);
      return Math.acos(Math.max(-1, Math.min(1, c))) / D;
    }
    const num = (x) => typeof x === "number" && isFinite(x);
    const strs = (a) => (Array.isArray(a) ? a : a ? [a] : []).filter((x) => x != null && x !== "").map(String);

    function nameVariants(s, out) {
      const n = normalize(s);
      if (!n) return;
      out.push(n);
      const raw = String(s);
      if (/[(\[]/.test(raw)) {                                  // "Thiên hà Tiên Nữ (Andromeda)" -> both halves as keys
        const base = normalize(raw.replace(/\([^)]*\)|\[[^\]]*\]/g, " "));
        if (base) out.push(base);
        (raw.match(/\(([^)]*)\)/g) || []).forEach((m) => { const x = normalize(m.slice(1, -1)); if (x) out.push(x); });
      }
    }
    const PREFIX = /^(sao |chom sao |thien ha |tinh van |cum sao )/;

    function buildKeys(e) {
      const names = [];
      nameVariants(e.vi, names);
      nameVariants(e.en, names);
      strs(e.names).forEach((x) => nameVariants(x, names));
      const prim = names.slice();
      names.slice().forEach((n) => { const m = PREFIX.exec(n); if (m && n.length > m[0].length + 1) { const st = n.slice(m[0].length); names.push(st); prim.push(st); } });
      const idN = normalize(e.id);
      if (idN) { names.push(idN); prim.push(idN); }
      const keys = names.slice();
      strs(e.aliases).forEach((a) => nameVariants(a, keys));
      const des = [];
      strs(e.desig).forEach((d) => des.push(d));
      const mm = /^([A-Za-z]+)(\d+)([A-Za-z]?)$/.exec(String(e.id || ""));
      if (mm) des.push(mm[1] + " " + mm[2] + mm[3]);             // M31 -> "m 31", HIP71681 -> "hip 71681"
      des.forEach((d) => {
        const n = normalize(d);
        if (!n) return;
        keys.push(n);
        const g = /^(gl|gj) (.+)$/.exec(n);                      // Gliese twins
        if (g) keys.push((g[1] === "gl" ? "gj" : "gl") + " " + g[2]);
        const mmx = /^m (\d+)$/.exec(n);
        if (mmx) keys.push("messier " + mmx[1]);
      });
      const b = e.bayer;
      if (b && b.greek) {
        const gr = normalize(b.greek), ab = GREEK_ABBR[gr] || gr;
        const cons = [b.con, b.conLa, b.gen].filter(Boolean).map(normalize);
        cons.forEach((c) => { keys.push(gr + " " + c); if (ab !== gr) keys.push(ab + " " + c); });
        if (b.sup) cons.forEach((c) => keys.push(gr + b.sup + " " + c));
      }
      const uniq = Array.from(new Set(keys.filter(Boolean)));
      return { prim: Array.from(new Set(prim.filter(Boolean))), keys: uniq };
    }

    function prepare(e) {
      const { prim, keys } = buildKeys(e);
      e._p = prim;
      e._k = keys;
      e._kj = "|" + keys.join("|") + "|";
      const ws = new Set();
      keys.forEach((k) => k.split(" ").forEach((w) => { if (w) ws.add(w); }));
      e._w = Array.from(ws);
      const pws = new Set(); e._p.forEach((k) => k.split(" ").forEach((w) => { if (w) pws.add(w); }));
      e._pw = Array.from(pws);
      e._c = new Set(keys.map(cz));
      e._kt = normalize(e.kindText || "");
      e._kw = e._kt ? e._kt.split(" ") : [];
      e._nl = Math.min(e._p[0] ? e._p[0].length : 99, 99);
      return e;
    }

    function indexEntry(e) {
      byId.set(e.id, e);
      list.push(e);
      if (e.hip) byHip.set(String(e.hip), e);
      e._k.forEach((k) => { const c = cz(k); if (!byKey.has(c)) byKey.set(c, e); });
      if (family(e.kind) === "dso") strs(e.desig).forEach((d) => { const c = compact(d); if (c && !desigMap.has(c)) desigMap.set(c, e); });
      if (family(e.kind) === "star" && num(e.ra) && num(e.dec)) {
        const gk = gridKey(e.ra, e.dec);
        const a = grid.get(gk); if (a) a.push(e); else grid.set(gk, [e]);
      }
    }

    function findTwin(e) {
      const same = byId.get(e.id);
      if (same && family(same.kind) === family(e.kind)) return same;
      if (e.hip && byHip.has(String(e.hip))) { const h = byHip.get(String(e.hip)); if (family(h.kind) === family(e.kind)) return h; }
      if (e.catId && byId.has(e.catId)) { const c = byId.get(e.catId); if (family(c.kind) === family(e.kind)) return c; }
      if (family(e.kind) === "dso") {
        const ds = strs(e.desig).concat(e.catId ? [e.catId] : [], e.ngc ? [e.ngc] : []);
        for (let i = 0; i < ds.length; i++) { const t = desigMap.get(compact(ds[i])); if (t && t !== e) return t; }
      }
      if (family(e.kind) === "star" && num(e.ra) && num(e.dec)) {
        const nm = new Set(); [e.vi, e.en].forEach((x) => normalize(x).split(" ").forEach((w) => { if (w.length > 2) nm.add(w); }));
        const ra = ((e.ra % 360) + 360) % 360, d0 = Math.floor(e.dec);
        for (let dr = -1; dr <= 1; dr++) for (let dd = -1; dd <= 1; dd++) {
          const arr = grid.get(Math.floor((ra + dr + 360) % 360) + "_" + (d0 + dd));
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const o = arr[i];
            if (sepDeg(ra, e.dec, o.ra, o.dec) > 0.3) continue;
            const dly = num(e.distLy) && num(o.distLy) ? Math.abs(e.distLy - o.distLy) : 99;
            let shared = false; if (dly > 3) { normalize(o.vi + " " + o.en).split(" ").forEach((w) => { if (w.length > 2 && nm.has(w)) shared = true; }); }
            if (dly <= 3 || shared) return o;
          }
        }
      }
      return null;
    }

    function merge(t, e, srcTag) {
      strs(e.aliases).forEach((a) => { if (!t.aliases) t.aliases = []; if (t.aliases.indexOf(a) < 0) t.aliases.push(a); });
      strs(e.desig).forEach((d) => { if (!t.desig) t.desig = []; if (t.desig.indexOf(d) < 0) t.desig.push(d); });
      if (e.id !== t.id) { if (!t.aliases) t.aliases = []; if (t.aliases.indexOf(e.id) < 0) t.aliases.push(e.id); }
      [e.vi, e.en].forEach((x) => { if (x && x !== t.vi && x !== t.en) { if (!t.aliases) t.aliases = []; if (t.aliases.indexOf(x) < 0) t.aliases.push(x); } });
      const srcs = strs(e.src).concat(srcTag ? [srcTag] : []);
      srcs.forEach((s) => { if (!t.src) t.src = []; if (t.src.indexOf(s) < 0) t.src.push(s); });
      if (e.modes) { t.modes = t.modes || {}; Object.keys(e.modes).forEach((k) => { if (e.modes[k] && !t.modes[k]) t.modes[k] = e.modes[k]; }); }
      if (e.uni && !t.uni) t.uni = e.uni;
      ["distLy", "distAU", "spect", "mag", "rv", "pm", "ra", "dec", "hip", "con", "bayer", "absmag"].forEach((k) => { if ((t[k] == null || t[k] === "" || (typeof t[k] === "number" && !isFinite(t[k]))) && e[k] != null && e[k] !== "") t[k] = e[k]; });
      if (e.kindText && !t.kindText) t.kindText = e.kindText;
      if ((e.fame || 0) > (t.fame || 0)) t.fame = e.fame;
      if (e.top && !t.top) t.top = e.top;
      // keys changed: recompute the derived search fields and re-index the new keys
      prepare(t);
      t._k.forEach((k) => { const c = cz(k); if (!byKey.has(c)) byKey.set(c, t); });
      if (t.hip) byHip.set(String(t.hip), t);
      return t;
    }

    R.add = function (e, src) {
      if (!e || !e.id) return null;
      e = Object.assign({}, e);
      if (src && !e.src) e.src = [src]; else if (src) e.src = strs(e.src).concat([src]); else e.src = strs(e.src);
      if (!e.kind) e.kind = "star";
      if (!e.type) e.type = e.kind;
      if (e.fame == null) e.fame = DEFAULT_FAME[e.kind] != null ? DEFAULT_FAME[e.kind] : 30;
      if (!e.modes) e.modes = {};
      if (!e.route) e.route = e.modes.uni ? "uni" : "sky";
      const twin = findTwin(e);
      if (twin) { R.version++; return merge(twin, e, ""); }
      if (byId.has(e.id)) e.id = "U:" + e.id;                    // same id, different family: keep both
      if (byId.has(e.id)) return byId.get(e.id);
      prepare(e);
      indexEntry(e);
      R.version++;
      return e;
    };
    R.addAll = function (arr, src) { let n = 0; (arr || []).forEach((x) => { if (R.add(x, src)) n++; }); return n; };
    R.get = (id) => byId.get(id) || null;
    R.byHip = (n) => byHip.get(String(n)) || null;
    R.resolve = function (key) {
      if (key == null) return null;
      if (byId.has(key)) return byId.get(key);
      return byKey.get(compact(key)) || null;
    };
    /* extra search names for an existing entry (e.g. the story aliases HIP87937 -> Barnard) */
    R.addAlias = function (id, texts) {
      const e = byId.get(id) || R.resolve(id);
      if (!e) return false;
      const add = strs(texts).filter((x) => (e.aliases || []).indexOf(x) < 0);
      if (!add.length) return true;
      e.aliases = (e.aliases || []).concat(add);
      prepare(e);
      e._k.forEach((k) => { const c = cz(k); if (!byKey.has(c)) byKey.set(c, e); });
      return true;
    };
    R.size = () => list.length;
    R.ids = () => list.map((e) => e.id);
    R.all = () => list;

    const DESIG_RE = /^(ngc|ic|ugc|pgc|eso|m|c|hip|hd|gj|gl|lv|mel|cr|sh2|abell)\s*\d/;
    R.looksLikeDesignation = (qn) => DESIG_RE.test(qn);

    /* search(q, {limit, filter, extraResolvers, boost}) -> [{e, tier, score}]
       tiers: 0 exact key, 1 primary name starts with q, 2 every token starts a word, 3 every long token is a substring,
       4 kind words ("hanh tinh lun", "mua sao bang"), 5 fuzzy (Damerau-Levenshtein). Within a tier: fame, magnitude, name length. */
    R.search = function (q, opts) {
      opts = opts || {};
      const limit = opts.limit || 60, filter = opts.filter || null, boost = opts.boost || null;
      const qn = normalize(q);
      if (!qn) return [];
      const qc = cz(qn);
      const tokens = qn.split(" ");
      const out = [];
      const seen = new Set();
      const push = (e, tier) => { if (seen.has(e.id)) return; seen.add(e.id); out.push({ e, tier, score: 0 }); };
      const n = list.length;
      let strong = 0;                                            // tiers 0-2
      for (let i = 0; i < n; i++) {
        const e = list[i];
        if (filter && !filter(e)) continue;
        let tier = 99;
        if (e.top) { for (let a = 0; a < e.top.length; a++) if (qn.indexOf(e.top[a][0]) >= 0 && e.top[a][1] < tier) tier = e.top[a][1]; }
        if (tier > 0 && (e._c.has(qc) || e._k.indexOf(qn) >= 0)) tier = 0;     // an exact name is at least tier 0, also when a "top" rule gave a weaker tier (the query "Hố đen V404 Cygni" must not rank V404 below the other black holes)
        else if (tier === 99 && qn.length >= 2 && startsAny(e._p, qn)) tier = 1;
        if (tier === 99) {
          const kj = e._kj;
          let all = true;
          for (let t = 0; t < tokens.length; t++) if (kj.indexOf(tokens[t]) < 0) { all = false; break; }
          if (all) {
            if (tokens.every((tk) => wordPrefix(e._pw, tk))) tier = 2;
            else if (tokens.every((tk) => wordPrefix(e._w, tk))) tier = 2.5;
            else if (tokens.every((tk) => (tk.length >= 3 ? kj.indexOf(tk) >= 0 : wordPrefix(e._w, tk)))) tier = 3;
          }
        }
        if (tier === 99 && e._kt && qn.length >= 3) {
          if (e._kt.indexOf(qn) >= 0 || tokens.every((tk) => wordPrefix(e._kw, tk))) tier = 4;
        }
        if (boost && boost[e.id] != null && boost[e.id] < tier) tier = boost[e.id];
        if (tier < 99) { push(e, tier); if (tier <= 2) strong++; }
      }
      // resolvers (designations that are not entries: NGC/IC galaxies) run for designation-like queries or when nothing matched well
      const rs = opts.extraResolvers;
      if (rs && rs.length && (DESIG_RE.test(qn) || strong === 0)) {
        for (let r = 0; r < rs.length; r++) {
          let got = null; try { got = rs[r](q, qn); } catch (err) { got = null; }
          (got || []).forEach((x) => { if (x && x.id && !seen.has(x.id) && (!filter || filter(x))) { seen.add(x.id); out.push({ e: x, tier: x._tier != null ? x._tier : 0.9, score: 0 }); strong++; } });
        }
      }
      if (out.length < 5 && qn.length >= 4) {
        // an exact name or alias match exists: only a near-identical fuzzy hit (1 edit) may sit beside it ("diem vuong" must not offer Cepheus / "Tiên Vương" next to Pluto)
        const exact = out.some((x) => x.tier === 0);
        const maxd = exact ? 1 : (qn.length >= 8 ? 2 : 1), cap = Math.min(n, 3000);
        const single = tokens.length === 1;
        for (let i = 0; i < cap; i++) {
          const e = list[i];
          if (seen.has(e.id) || (filter && !filter(e))) continue;
          let hit = false;
          if (single) { for (let w = 0; w < e._w.length && !hit; w++) { const ww = e._w[w]; if (ww.length >= 4 && Math.abs(ww.length - qn.length) <= maxd && dl(qn, ww, maxd) <= maxd) hit = true; } }
          if (!hit) { for (const c of e._c) { if (c.length >= 4 && Math.abs(c.length - qc.length) <= maxd && dl(qc, c, maxd) <= maxd) { hit = true; break; } } }
          if (hit) push(e, 5);
        }
      }
      out.forEach((x) => { x.score = x.tier * 1e6 - (x.e.fame || 0) * 1e3 + (num(x.e.mag) ? x.e.mag : 9) * 10 + (x.e._nl || 0) * 0.01; });
      out.sort((a, b) => a.score - b.score);
      return out.length > limit ? out.slice(0, limit) : out;
    };
    function startsAny(arr, q) { for (let i = 0; i < arr.length; i++) if (arr[i].lastIndexOf(q, 0) === 0) return true; return false; }
    function wordPrefix(words, tk) { for (let i = 0; i < words.length; i++) if (words[i].lastIndexOf(tk, 0) === 0) return true; return false; }
    return R;
  }

  const api = { normalize, compact, GREEK, GREEK_ABBR, create, dl };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyRegistry = api;
})(typeof window !== "undefined" ? window : globalThis);
