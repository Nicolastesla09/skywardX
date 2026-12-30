/* SkyExo (SKY-238): every confirmed exoplanet, read from assets/live/exoplanets.json (tools/live/exoplanets.mjs).
   Its own store, apart from the app's catalogue: thousands of objects must not sit in the list the sky loops over each
   frame, so a card object is made only when one is opened. Names, search, matching a catalogue star to its planets, the
   kinds and words, the lists and the numbers of the system picture. Pure: module.exports under node, window.SkyExo. */
(function (global) {
  "use strict";

  const PC_LY = 3.26156, AU_PER_PC = 206265, R_SUN_AU = 0.00465047;
  const F = { RADIUS_CALC: 1, MASS_MIN: 2, MASS_CALC: 4, SMA_CALC: 8, TEQ_CALC: 16, INSOL_CALC: 32, CONTROVERSIAL: 64 };

  const LIMITED = ["period", "sma", "ecc", "rade", "mass", "teq", "insol"];   // in the order of the file's limit bits
  const bound = (l, en) => (l.up ? (en ? "under " : "dưới ") : en ? "over " : "trên ");

  /* ---------------- reading the file ---------------- */
  function parse(data) {
    if (!data || !Array.isArray(data.hosts) || !Array.isArray(data.planets)) return null;
    const hosts = data.hosts.map((a, i) => ({
      i, name: String(a[0]), hip: a[1] | 0, hd: a[2] | 0, ra: +a[3], dec: +a[4], pc: +a[5] || 0, vmag: a[6] == null ? null : +a[6],
      teff: +a[7] || 0, rad: +a[8] || 0, mass: +a[9] || 0, lum: a[10] == null ? null : +a[10], spect: String(a[11] || ""), stars: a[12] | 0, planets: [],
    }));
    const planets = [];
    data.planets.forEach((a) => {
      const h = hosts[a[0]];
      if (!h) return;
      const suffix = String(a[1]);
      const p = {
        i: planets.length, h: h.i, name: suffix[0] === "=" ? suffix.slice(1) : h.name + suffix, year: a[2] | 0, pub: a[3] | 0,
        method: String(data.methods[a[4]] || ""), period: +a[5] || 0, sma: +a[6] || 0, ecc: +a[7] || 0, rade: +a[8] || 0,
        mass: +a[9] || 0, teq: +a[10] || 0, insol: +a[11] || 0, flags: a[12] | 0, lim: {},
      };
      // a limit is not a measurement: the number is set aside, so that nothing works with it; only the words show it
      LIMITED.forEach((k, n) => {
        const way = ((a[13] | 0) >> (2 * n)) & 3;
        if (way && p[k]) { p.lim[k] = { v: p[k], up: way === 1 }; p[k] = 0; }
      });
      planets.push(p);
      h.planets.push(p.i);
    });
    hosts.forEach((h) => h.planets.sort((x, y) => orbitAU(planets[x], h) - orbitAU(planets[y], h) || (planets[x].name < planets[y].name ? -1 : 1)));
    return { made: data.made, source: data.source || "", hosts, planets, _keys: null, _cat: null };
  }

  /* ---------------- names ---------------- */
  const GREEK = { alpha: "alf", beta: "bet", gamma: "gam", delta: "del", epsilon: "eps", zeta: "zet", theta: "the", iota: "iot", kappa: "kap",
    lambda: "lam", omicron: "omi", sigma: "sig", upsilon: "ups", omega: "ome", gliese: "gj", gl: "gj" };
  const SYM = { "α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "ε": "epsilon", "ζ": "zeta", "η": "eta", "θ": "theta", "ι": "iota", "κ": "kappa", "λ": "lambda", "μ": "mu",
    "ν": "nu", "ξ": "xi", "ο": "omicron", "π": "pi", "ρ": "rho", "σ": "sigma", "τ": "tau", "υ": "upsilon", "φ": "phi", "χ": "chi", "ψ": "psi", "ω": "omega" };
  let genitives = null;
  function genitiveList() {
    if (genitives) return genitives;
    let list = global.SkyConstellations88;
    if (!list && typeof require === "function") { try { list = require("../../assets/constellations-88.js"); } catch (e) { /* optional */ } }
    if (!list) return [];
    genitives = list.map((c) => [c.gen.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""), c.id.toLowerCase()]);
    return genitives;
  }
  /* one spelling for every way a name is typed: "Gliese 436 b", "gj436b"; "55 Cancri e", "55 cnc e" */
  function key(s) {
    let t = String(s == null ? "" : s).toLowerCase().replace(/[α-ω]/g, (c) => " " + (SYM[c] || c) + " ").normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d").replace(/[’']/g, "").replace(/[^a-z0-9.+]+/g, " ").trim();
    if (!t) return "";
    const pad = " " + t + " ";
    let u = pad;
    for (const [gen, id] of genitiveList()) if (u.indexOf(gen) >= 0) u = u.replace(" " + gen + " ", " " + id + " ");
    t = u.trim().split(" ").map((w) => GREEK[w] || w).join(" ");
    return t.replace(/^proxima(?! cen)(?=$| [a-z]$)/, "proxima cen").replace(/\.(?!\d)/g, "").replace(/ /g, "");
  }
  /* all the keys of every host and planet, made once: [key, planet index or -1, host index] */
  function keys(store) {
    if (store._keys) return store._keys;
    const out = [];
    for (const h of store.hosts) {
      const names = [h.name];
      for (const i of h.planets) {   // "Kepler-90 i" orbits the star the archive calls KOI-351
        const p = store.planets[i], m = /^(.*\S) [a-z]$/.exec(p.name);
        if (m && names.indexOf(m[1]) < 0) names.push(m[1]);
      }
      if (h.hip) names.push("HIP " + h.hip);
      if (h.hd) names.push("HD " + h.hd);
      const hk = [...new Set(names.map(key))];
      hk.forEach((k) => out.push([k, -1, h.i]));
      for (const i of h.planets) {
        const p = store.planets[i], pk = key(p.name), m = / ([a-z])$/.exec(p.name);
        const all = new Set([pk]);
        if (m) hk.forEach((k) => all.add(k + m[1]));
        all.forEach((k) => out.push([k, i, h.i]));
      }
    }
    return (store._keys = out);
  }
  /* planets (and hosts) that answer a name. tier 0: exactly this; 1: every planet of this star; 2: the name begins so */
  function search(store, q, limit) {
    const k = key(q), out = [], seen = new Set();
    if (!store || k.length < 3) return out;
    const loose = k.length >= 4 || /\d/.test(k);
    const found = [];
    for (const row of keys(store)) {
      if (row[0] === k) found.push([row[1] >= 0 ? 0 : 1, row]);
      else if (loose && row[0].lastIndexOf(k, 0) === 0) found.push([2, row]);
    }
    found.sort((a, b) => a[0] - b[0] || (store.hosts[a[1][2]].pc || 1e9) - (store.hosts[b[1][2]].pc || 1e9));
    for (const [tier, row] of found) {
      const h = store.hosts[row[2]];
      for (const i of row[1] >= 0 ? [row[1]] : h.planets) {
        if (!seen.has(i)) { seen.add(i); out.push({ i, tier }); }
      }
      if (out.length >= (limit || 40)) break;
    }
    return out.slice(0, limit || 40);
  }
  function findPlanet(store, name) {
    const hit = search(store, name, 1)[0];
    return hit && hit.tier === 0 ? store.planets[hit.i] : null;
  }

  /* ---------------- which catalogue star is a host ---------------- */
  function sepArcsec(ra1, dec1, ra2, dec2) {
    const dr = ((((ra1 - ra2) % 360) + 540) % 360 - 180) * Math.cos(((dec1 + dec2) / 2) * Math.PI / 180);
    return Math.hypot(dr, dec1 - dec2) * 3600;
  }
  /* by catalogue number first, then by place in the sky with a sane brightness; never by name alone */
  function hostOf(store, star) {
    if (!store || !star) return null;
    if (!store._cat) {
      store._cat = { hip: new Map(), hd: new Map() };
      store.hosts.forEach((h) => {
        if (h.hip && !store._cat.hip.has(h.hip)) store._cat.hip.set(h.hip, h);
        if (h.hd && !store._cat.hd.has(h.hd)) store._cat.hd.set(h.hd, h);
      });
    }
    const hip = +star.hip || +((/^(?:NM:)?HIP ?(\d+)$/.exec(star.id) || [])[1]) || 0;
    const byNumber = (hip && store._cat.hip.get(hip)) || (star.hd && store._cat.hd.get(+star.hd));
    if (byNumber) return byNumber;
    if (!Number.isFinite(star.ra) || !Number.isFinite(star.dec) || !Number.isFinite(star.mag)) return null;
    let best = null, bd = 20;
    for (const h of store.hosts) {
      if (h.vmag == null || Math.abs(h.dec - star.dec) > 0.006 || Math.abs(h.vmag - star.mag) > 1.5) continue;
      const d = sepArcsec(h.ra, h.dec, star.ra, star.dec);
      if (d <= bd) { bd = d; best = h; }
    }
    return best;
  }
  /* for the "stars with planets" question of the star search (app/astronomy/star-search.js) */
  const hostKeys = (store) => store.hosts.reduce((a, h) => { if (h.hip) a.push("hip:" + h.hip); if (h.hd) a.push("hd:" + h.hd); return a; }, []);

  /* ---------------- what kind of world, in words ---------------- */
  const KINDS = {
    rocky: ["Hành tinh đá (đoán theo kích thước)", "Rocky planet (judged by size)"],
    superearth: ["Siêu Trái Đất", "Super-Earth"],
    subneptune: ["Cỡ tiểu Hải Vương", "Sub-Neptune"],
    neptune: ["Cỡ Sao Hải Vương", "Neptune-like"],
    giant: ["Hành tinh khí khổng lồ", "Gas giant"],
    hotjupiter: ["Sao Mộc nóng", "Hot Jupiter"],
    unknown: ["Chưa biết kích thước", "Size unknown"],
  };
  /* close in: an imaged giant far out can be hot from its youth, and is no "hot Jupiter" */
  const closeIn = (p) => (p.period ? p.period < 10 : p.sma > 0 && p.sma < 0.1);
  const hotJupiter = (p) => closeIn(p) && (!p.teq || p.teq >= 900);
  function kindId(p) {
    const r = p.rade;
    if (!r) return "unknown";
    if (r < 1.25) return "rocky";
    if (r < 2) return "superearth";
    if (r < 4) return "subneptune";
    if (r < 8) return "neptune";
    return hotJupiter(p) ? "hotjupiter" : "giant";
  }
  const kindText = (p, en) => KINDS[kindId(p)][en ? 1 : 0];
  /* about as much light as a world needs for liquid water under a suitable air: an estimate, never "life" */
  const temperate = (p) => p.insol >= 0.32 && p.insol <= 1.6;
  function temperateText(p, en) {
    if (!temperate(p)) return "";
    if (p.rade >= 2) return en ? "It gets about the light of the temperate zone, but a world this large is likely to have no solid surface for water to lie on."
      : "Nó nhận lượng sáng cỡ vùng ôn hòa, nhưng hành tinh lớn thế này nhiều khả năng không có bề mặt rắn để nước đọng lại.";
    return en ? "It could have liquid water if it has a suitable atmosphere. Nobody knows yet whether it has one."
      : "Có thể có nước lỏng nếu có khí quyển phù hợp. Chưa ai biết nó có khí quyển như thế hay không.";
  }

  const METHODS = {
    "Transit": "Quá cảnh (hành tinh che bớt ánh sao)", "Radial Velocity": "Vận tốc xuyên tâm (sao lắc lư)", "Microlensing": "Vi thấu kính hấp dẫn",
    "Imaging": "Chụp ảnh trực tiếp", "Transit Timing Variations": "Lệch giờ quá cảnh", "Eclipse Timing Variations": "Lệch giờ che khuất",
    "Astrometry": "Đo vị trí sao (thiên trắc)", "Orbital Brightness Modulation": "Độ sáng đổi theo quỹ đạo", "Pulsar Timing": "Đếm nhịp sao xung",
    "Pulsation Timing Variations": "Lệch nhịp dao động sao", "Disk Kinematics": "Chuyển động của đĩa bụi khí",
  };
  const methodText = (m, en) => (en ? m : METHODS[m] || m);

  /* ---------------- lists ---------------- */
  function lists(store, n) {
    const L = n || 30, H = store.hosts, P = store.planets;
    const nearest = P.filter((p) => H[p.h].pc > 0).sort((a, b) => H[a.h].pc - H[b.h].pc || H[a.h].planets.indexOf(a.i) - H[b.h].planets.indexOf(b.i)).slice(0, L);
    const newest = P.slice().sort((a, b) => b.year - a.year || b.pub - a.pub || (a.name < b.name ? -1 : 1)).slice(0, L);
    // Earth-like only in size and in light received; a radius computed from the mass is too soft to rank by
    const like = (p) => Math.abs(Math.log2(p.rade)) + 0.5 * Math.abs(Math.log2(p.insol));
    const earthlike = P.filter((p) => p.rade >= 0.5 && p.rade <= 1.6 && !(p.flags & (F.RADIUS_CALC | F.CONTROVERSIAL)) && temperate(p)).sort((a, b) => like(a) - like(b)).slice(0, L);
    return { nearest, newest, earthlike };
  }

  /* ---------------- the system picture ---------------- */
  /* the orbit's size: measured, or from the period and the star's mass (Kepler's third law) */
  function orbitAU(p, h) {
    if (p.sma) return p.sma;
    return p.period && h.mass ? Math.cbrt(h.mass * Math.pow(p.period / 365.25, 2)) : 0;
  }
  const periodDays = (p, h) => p.period || (p.sma && h.mass ? 365.25 * Math.sqrt(Math.pow(p.sma, 3) / h.mass) : 0);
  const starColorStops = [[2500, [255, 92, 38]], [3000, [255, 124, 58]], [3800, [255, 170, 104]], [4800, [255, 209, 156]], [5700, [255, 231, 188]],
    [6200, [255, 239, 204]], [7500, [228, 234, 255]], [10000, [188, 206, 255]], [30000, [160, 185, 255]]];
  function starRGB(teff) {
    const T = teff || 5500, S = starColorStops;
    if (T <= S[0][0]) return S[0][1];
    for (let i = 1; i < S.length; i++) if (T <= S[i][0]) {
      const t = (T - S[i - 1][0]) / (S[i][0] - S[i - 1][0]);
      return S[i - 1][1].map((v, k) => Math.round(v + (S[i][1][k] - v) * t));
    }
    return S[S.length - 1][1];
  }
  /* how the artist paints it: from size and temperature only */
  function look(p) {
    const r = p.rade, T = p.teq;
    if (!r) return closeIn(p) && T >= 1200 ? "hotjupiter" : "veiled";
    if (r < 2) return T >= 900 ? "lava" : temperate(p) ? "water" : T && T < 190 ? "ice" : "rock";
    if (r < 4) return "veiled";
    if (r < 8) return "neptune";
    return hotJupiter(p) ? "hotjupiter" : "giant";
  }
  /* the other name a star's planets carry: KOI-351 is also Kepler-90 */
  function otherName(store, h) {
    for (const i of h.planets) { const m = /^(.*\S) [a-z]$/.exec(store.planets[i].name); if (m && m[1] !== h.name && /^Kepler-/.test(m[1])) return m[1]; }
    return "";
  }
  /* a fixed number 0..1 from the name: where a planet starts on its orbit is not known, so it only has to stay put */
  function hash01(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);   // neighbours ("b", "c") land far apart
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function system(store, h) {
    const host = store.hosts[h], planets = [], unplaced = [];
    for (const i of host.planets) {
      const p = store.planets[i], a = orbitAU(p, host), days = periodDays(p, host);
      // a measured eccentricity shapes the orbit (which way it points is not in the data); a limit or nothing means a circle
      const e = p.ecc >= 0.05 && p.ecc < 0.98 ? p.ecc : 0;
      if (a > 0 && days > 0) planets.push({ p, a, days, e, turn: hash01(p.name + "w") * Math.PI * 2, look: look(p), phase: hash01(p.name) * Math.PI * 2 });
      else unplaced.push(p);
    }
    planets.sort((x, y) => x.a - y.a);
    const L = host.lum != null ? Math.pow(10, host.lum) : 0;
    return { host, planets, unplaced, starAU: host.rad * R_SUN_AU, color: starRGB(host.teff),
      // where a planet would get between 1.6 and 0.32 of the light Earth gets
      zone: L ? [Math.sqrt(L / 1.6), Math.sqrt(L / 0.32)] : null };
  }

  /* where on its orbit: [x, y] in AU in the orbit's own plane, the star at the focus, for a mean anomaly M */
  function orbitPoint(a, e, turn, M) {
    let E = e > 0.8 ? Math.PI : M % (Math.PI * 2);
    if (e) for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - (M % (Math.PI * 2))) / (1 - e * Math.cos(E));
    else E = M;
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), c = Math.cos(turn), s = Math.sin(turn);
    return e ? [x * c - y * s, x * s + y * c] : [x, y];
  }

  /* ---------------- the card ---------------- */
  const idOf = (name) => name.replace(/ /g, "_");
  const distLy = (h) => (h.pc ? h.pc * PC_LY : null);
  const fmt = (v, en, d) => Number(v).toLocaleString(en ? "en-US" : "vi-VN", { maximumFractionDigits: d == null ? (v >= 100 ? 0 : v >= 10 ? 1 : v >= 1 ? 2 : 3) : d });
  const distText = (h, en) => (h.pc ? fmt(distLy(h), en, distLy(h) < 100 ? 1 : 0) + (en ? " ly" : " năm ánh sáng") : en ? "distance not measured" : "chưa đo được khoảng cách");
  function periodText(days, en) {
    if (!days) return en ? "unknown" : "chưa biết";
    if (days < 2) return fmt(days * 24, en, 1) + (en ? " hours" : " giờ");
    if (days < 1000) return fmt(days, en, days < 100 ? 2 : 0) + (en ? " days" : " ngày");
    return fmt(days / 365.25, en, days < 36525 ? 1 : 0) + (en ? " years" : " năm");
  }
  function sizeText(p, en) {
    const l = p.lim && p.lim.rade;
    if (l) return bound(l, en) + fmt(l.v, en, 2) + (en ? "× Earth's radius" : "× bán kính Trái Đất");
    if (!p.rade) return en ? "not known" : "chưa biết";
    return fmt(p.rade, en, p.rade < 10 ? 2 : 1) + (en ? "× Earth's radius" : "× bán kính Trái Đất") +
      (p.flags & F.RADIUS_CALC ? (en ? " (estimated from the mass, not measured)" : " (ước tính từ khối lượng, chưa đo)") : "");
  }
  function massText(p, en) {
    const l = p.lim && p.lim.mass;
    if (l) return bound(l, en) + fmt(l.v, en, l.v < 10 ? 2 : 0) + (en ? "× Earth's mass (a limit, not a measurement)" : "× khối lượng Trái Đất (giới hạn, chưa đo được)");
    if (!p.mass) return en ? "not known" : "chưa biết";
    const v = fmt(p.mass, en, p.mass < 10 ? 2 : 0) + (en ? "× Earth's mass" : "× khối lượng Trái Đất");
    if (p.flags & F.MASS_CALC) return v + (en ? " (estimated from the size, not measured)" : " (ước tính từ kích thước, chưa đo)");
    if (p.flags & F.MASS_MIN) return v + (en ? " (at least: only a minimum mass is measured)" : " (tối thiểu: mới đo được khối lượng nhỏ nhất)");
    return v + (en ? " (measured)" : " (đo được)");
  }
  function tempText(p, en) {
    const l = p.lim && p.lim.teq;
    if (l) return bound(l, en) + fmt(l.v, en, 0) + " K" + (en ? ", equilibrium" : ", cân bằng");
    if (!p.teq) return en ? "not known" : "chưa biết";
    return fmt(p.teq, en, 0) + " K (" + fmt(p.teq - 273, en, 0) + " °C)" + (en ? ", equilibrium" : ", cân bằng") +
      (p.flags & F.TEQ_CALC ? (en ? ", computed" : ", tính ra") : "");
  }
  /* [label, value] rows of a planet's card */
  function rows(store, p, en) {
    const h = store.hosts[p.h], a = orbitAU(p, h), out = [];
    const add = (vi, e, v) => out.push([en ? e : vi, v]);
    add("Loại", "Kind", kindText(p, en));
    add("Phát hiện", "Found", p.year + " · " + methodText(p.method, en));
    const L = p.lim || {}, days = periodDays(p, h);
    add("Chu kỳ", "Period", L.period ? bound(L.period, en) + periodText(L.period.v, en) : periodText(days, en));
    if (L.sma && !a) add("Cách sao chủ", "From its star", bound(L.sma, en) + fmt(L.sma.v, en) + " AU");
    if (a) add("Cách sao chủ", "From its star", fmt(a, en, a < 0.1 ? 4 : a < 10 ? 3 : 0) + " AU" + (!p.sma || p.flags & F.SMA_CALC ? (en ? " (computed from the period)" : " (tính từ chu kỳ)") : ""));
    if (L.ecc) add("Độ lệch tâm quỹ đạo", "Orbit eccentricity", bound(L.ecc, en) + fmt(L.ecc.v, en, 2));
    else if (p.ecc >= 0.05) add("Độ lệch tâm quỹ đạo", "Orbit eccentricity", fmt(p.ecc, en, 2));
    add("Kích thước", "Size", sizeText(p, en));
    add("Khối lượng", "Mass", massText(p, en));
    add("Nhiệt độ", "Temperature", tempText(p, en));
    if (L.insol) add("Ánh sáng nhận", "Light received", bound(L.insol, en) + fmt(L.insol.v, en) + (en ? "× Earth's" : "× Trái Đất"));
    if (p.insol) add("Ánh sáng nhận", "Light received", fmt(p.insol, en) + (en ? "× Earth's" : "× Trái Đất") + (p.flags & F.INSOL_CALC ? (en ? " (computed)" : " (tính ra)") : ""));
    return out;
  }
  function starText(h, en) {
    const bits = [];
    if (h.spect) bits.push((en ? "type " : "loại ") + h.spect);
    if (h.teff) bits.push(fmt(h.teff, en, 0) + " K");
    if (h.rad) bits.push(fmt(h.rad, en, 2) + (en ? " Sun radii" : " lần bán kính Mặt Trời"));
    if (h.mass) bits.push(fmt(h.mass, en, 2) + (en ? " Sun masses" : " lần khối lượng Mặt Trời"));
    if (h.vmag != null) bits.push((en ? "magnitude " : "cấp sáng ") + fmt(h.vmag, en, 1));
    return h.name + (bits.length ? " — " + bits.join(", ") : "");
  }
  function eyeText(h, en) {
    const m = h.vmag;
    const star = m == null ? "" : m <= 6 ? (en ? "Its star can be seen with the naked eye." : "Sao chủ nhìn được bằng mắt thường.")
      : m <= 9.5 ? (en ? "Its star needs binoculars." : "Sao chủ cần ống nhòm.") : (en ? "Its star needs a telescope." : "Sao chủ cần kính thiên văn.");
    return (en ? "The planet itself is not seen from here. " : "Không nhìn thấy được bản thân hành tinh. ") + star;
  }
  /* the card object the rest of the app works with: made when one planet is opened, never for the whole list */
  function planetObject(store, p) {
    const h = store.hosts[p.h];
    const sentence = (en) => kindText(p, en) + (en ? ", orbiting " : ", quay quanh ") + h.name + (en ? ", " + distText(h, en) + " away." : ", " + (h.pc ? "cách " + distText(h, en) : distText(h, en)) + ".");
    const temp = temperateText(p, false), tempEn = temperateText(p, true);
    return {
      id: idOf(p.name), type: "exoplanet", exoGen: p.i, noFly: true, vi: p.name, en: p.name, ra: h.ra, dec: h.dec, mag: null,
      distLy: distLy(h), dist: distText(h, false), distEn: distText(h, true), bv: 0.9, color: "#8FB8D8", hostStar: h.name,
      desc: sentence(false) + (temp ? " " + temp : ""), descEn: sentence(true) + (tempEn ? " " + tempEn : ""),
      tempK: p.teq ? p.teq + " K" : "",
      dayOrbitVi: periodDays(p, h) ? "Một năm ở đó dài " + periodText(periodDays(p, h), false) : "",
      dayOrbitEn: periodDays(p, h) ? "A year there lasts " + periodText(periodDays(p, h), true) : "",
      // the app's what-if weights need both numbers measured
      massRad: p.mass && p.rade && !(p.flags & (F.MASS_CALC | F.MASS_MIN | F.RADIUS_CALC)) ? p.mass + " M⊕ • " + p.rade + " R⊕" : "",
    };
  }
  /* a host star that is not in the app's catalogue */
  function hostObject(store, h) {
    return { id: "XH:" + idOf(h.name), type: "star", exoHost: h.i, noFly: true, vi: h.name, en: h.name, ra: h.ra, dec: h.dec, mag: h.vmag, distLy: distLy(h),
      hip: h.hip || undefined, hd: h.hd || undefined, spect: h.spect, desc: "Ngôi sao có hành tinh đã được xác nhận.", descEn: "A star with confirmed planets." };
  }

  /* ---------------- loading ---------------- */
  let job = null, store = null;
  function load(live) {
    const L = live || global.SkyLive;
    if (store) return Promise.resolve(store);
    if (job || !L) return job || Promise.resolve(null);
    job = L.load("exoplanets").then((d) => {
      store = d ? parse(d) : null;
      if (store && global.SkyStarSearch && global.SkyStarSearch.setHosts) global.SkyStarSearch.setHosts(hostKeys(store));
      job = null;
      return store;
    });
    return job;
  }

  const api = { F, PC_LY, AU_PER_PC, parse, key, search, findPlanet, hostOf, hostKeys, kindId, kindText, temperate, temperateText, methodText, lists,
    orbitAU, orbitPoint, periodDays, otherName, starRGB, look, system, rows, starText, eyeText, sizeText, massText, tempText, periodText, distText, distLy, fmt, idOf, planetObject, hostObject,
    load, store: () => store };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyExo = api;
})(typeof window !== "undefined" ? window : globalThis);
