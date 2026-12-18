/* SkyLife (SKY-065): a timeline for anything picked on the universe map — the observable universe, Laniakea, the Local
   Group, the Milky Way, Andromeda, Sagittarius A*, other galaxies and stars (planets and the Sun keep SkyDeep, SKY-062).
   Times are in Gyr relative to today (negative = the past). Every dated event carries its source; "approx" marks a rough
   date, "hypo" an outcome that may not happen. Stars use SkyStarLife (app/astronomy/star-life.js): only a measured age
   gives a birth date — otherwise the start is left unknown, never invented.
   Visuals the map can show: "expand" (distances scale with the cosmic scale factor a(t) from SkyCosmos, Planck 2018) and
   "rotate" (the Milky Way turned as a rigid disc — an illustration — at the Sun's angular speed: R0 = 8.18 kpc,
   GRAVITY 2019; v = 233 km/s, Eilers et al. 2019; one lap ≈ 216 Myr, clockwise seen from the north galactic pole).
   Pure: module.exports under node, window.SkyLife in the browser. */
(function (global) {
  "use strict";
  const COS = () => global.SkyCosmos || null, SL = () => global.SkyStarLife || null;
  const AGE = () => (COS() ? COS().ageGyr() : 13.787);
  const LAP_GYR = 2 * Math.PI * 8.18e3 * 3.0857e13 / 233 / 3.15576e16;   // ≈ 0.216
  const TAU = 0.001;                                                          // 1 Myr: the slider's linear core

  const E = (t, vi, en, src, f) => Object.assign({ t, vi, en, src }, f || {});
  const SUN_BORN = E(-4.567, "Mặt Trời và Trái Đất ra đời", "The Sun and Earth form", "Connelly et al. 2012");
  const TODAY = E(0, "Hôm nay", "Today", "");
  const LAST_STARS = E(1e5, "Những ngôi sao cuối cùng tắt (≈10¹⁴ năm)", "The last stars fade (≈10¹⁴ years)", "Adams & Laughlin 1997", { approx: true });
  const M31_MERGE = E(10, "Ngân Hà và Andromeda có thể đã hợp thành một (khả năng ≈50%)", "The Milky Way and Andromeda may have merged (≈50% chance)", "Sawala et al. 2025, Nature Astronomy", { hypo: true });
  const M31_PASS = E(4.5, "Andromeda có thể bay sát qua Ngân Hà lần đầu", "Andromeda may make its first close pass", "van der Marel et al. 2012; Sawala et al. 2025", { approx: true, hypo: true });

  function universe() {
    const a = AGE();
    return {
      key: "Universe", vi: "Vũ trụ quan sát được", en: "The observable universe", visual: "expand", vlevels: ["universe", "lani"],
      start: E(-a, "Vụ Nổ Lớn", "The Big Bang", "Planck 2018"),
      end: E(1e5, "Không có điểm kết thúc đã biết: nếu năng lượng tối giữ nguyên, vũ trụ giãn nở và nguội dần mãi", "No known end: if dark energy stays constant, it keeps expanding and cooling forever", "Planck 2018 (ΛCDM)", { open: true, hypo: true }),
      events: [
        E(-a, "Vụ Nổ Lớn", "The Big Bang", "Planck 2018"),
        E(-a + 0.00037, "Bức xạ nền vi sóng (CMB) được giải phóng", "The cosmic microwave background is released", "Planck 2018"),
        E(-a + 0.29, "Thiên hà xa nhất đã thấy (JADES-GS-z14-0, z ≈ 14)", "The most distant galaxy seen (JADES-GS-z14-0, z ≈ 14)", "Carniani et al. 2024, Nature"),
        E(-5.9, "Năng lượng tối bắt đầu làm giãn nở tăng tốc", "Dark energy starts to speed up the expansion", "Planck 2018 (z ≈ 0.64)", { approx: true }),
        SUN_BORN, TODAY,
        E(100, "Các thiên hà ngoài Nhóm Địa Phương trôi khỏi tầm nhìn", "Galaxies beyond the Local Group drift out of sight", "Krauss & Scherrer 2007", { approx: true }),
        LAST_STARS,
      ],
      tMin: -a, tMax: 1e5,
    };
  }
  function laniakea() {
    const u = universe();
    return {
      key: "Laniakea", vi: "Siêu đám Laniakea", en: "The Laniakea Supercluster", visual: "expand", vlevels: ["lani"],
      start: null,
      end: E(100, "Laniakea không ràng buộc bởi hấp dẫn: năng lượng tối sẽ kéo các nhóm thiên hà rời xa nhau", "Laniakea is not gravitationally bound: dark energy pulls its groups apart", "Tully et al. 2014, Nature", { approx: true }),
      note: { vi: "Laniakea là một vùng các dòng thiên hà chảy về cùng một hướng, không phải một vật thể có ngày sinh.", en: "Laniakea is a region where galaxies flow the same way, not an object with a birthday." },
      events: [u.events[0], u.events[3], SUN_BORN, TODAY,
        E(100, "Chỉ còn các nhóm thiên hà liên kết; Laniakea tan rã", "Only bound groups remain; Laniakea is gone", "Tully et al. 2014; Krauss & Scherrer 2007", { approx: true })],
      tMin: u.tMin, tMax: 1000,
    };
  }
  function milkyWay() {
    return {
      key: "MilkyWay", vi: "Dải Ngân Hà", en: "The Milky Way", visual: "rotate", vlevels: ["galaxy"],
      start: E(-13, "Đĩa dày, phần cổ nhất của Ngân Hà, bắt đầu hình thành", "The thick disc, the Galaxy's oldest part, starts to form", "Xiang & Rix 2022, Nature", { approx: true }),
      end: E(10, M31_MERGE.vi, M31_MERGE.en, M31_MERGE.src, { hypo: true }),
      events: [
        E(-13, "Đĩa dày bắt đầu hình thành", "The thick disc starts to form", "Xiang & Rix 2022, Nature", { approx: true }),
        E(-10, "Nuốt thiên hà Gaia–Enceladus", "It swallows the Gaia–Enceladus galaxy", "Helmi et al. 2018, Nature", { approx: true }),
        SUN_BORN, TODAY,
        E(2.4, "Đám Mây Magellan Lớn (LMC) rơi vào Ngân Hà", "The Large Magellanic Cloud (LMC) falls into the Milky Way", "Cautun et al. 2019, MNRAS", { approx: true }),
        M31_PASS, M31_MERGE, LAST_STARS,
      ],
      tMin: -13.5, tMax: 1e5,
    };
  }
  function andromeda() {
    return {
      key: "M31", vi: "Thiên hà Andromeda (M31)", en: "The Andromeda Galaxy (M31)", visual: "", vlevels: [],
      start: E(-12, "Andromeda bắt đầu hình thành (ước lượng)", "Andromeda starts to form (estimate)", "—", { approx: true }),
      end: E(10, M31_MERGE.vi, M31_MERGE.en, M31_MERGE.src, { hypo: true }),
      events: [
        E(-12, "Bắt đầu hình thành (ước lượng)", "Starts to form (estimate)", "—", { approx: true }),
        E(-2, "Va chạm lớn với thiên hà M32p", "A major merger with the galaxy M32p", "D'Souza & Bell 2018, Nature Astronomy", { approx: true }),
        SUN_BORN, TODAY, M31_PASS, M31_MERGE, LAST_STARS,
      ],
      tMin: -12.5, tMax: 1e5,
    };
  }
  function localGroup() {
    return {
      key: "LocalGroup", vi: "Nhóm Thiên hà Địa phương", en: "The Local Group", visual: "", vlevels: [],
      start: E(-13, "Các thiên hà đầu tiên của nhóm hình thành", "The group's first galaxies form", "—", { approx: true }),
      end: E(150, "Cả nhóm hợp thành một thiên hà elip khổng lồ, cô độc giữa vũ trụ", "The whole group merges into one giant elliptical, alone in the universe", "Krauss & Scherrer 2007", { approx: true, hypo: true }),
      events: [
        E(-13, "Các thiên hà đầu tiên của nhóm hình thành", "The group's first galaxies form", "—", { approx: true }),
        SUN_BORN, TODAY, M31_PASS, M31_MERGE,
        E(150, "Một thiên hà elip khổng lồ duy nhất còn lại", "One giant elliptical is all that is left", "Krauss & Scherrer 2007", { approx: true, hypo: true }),
        LAST_STARS,
      ],
      tMin: -13.5, tMax: 1e5,
    };
  }
  function sgrA() {
    return {
      key: "SgrA", vi: "Sagittarius A* (hố đen tâm Ngân Hà)", en: "Sagittarius A* (the Galaxy's central black hole)", visual: "", vlevels: [],
      start: E(-13, "Hạt mầm hố đen có lẽ đã có từ thuở Ngân Hà sơ khai", "Its seed likely dates from the young Galaxy", "—", { approx: true, hypo: true }),
      end: E(1e5, "Bay hơi Hawking sau ≈10⁸⁷ năm — vượt xa thang thời gian này", "Hawking evaporation after ≈10⁸⁷ years — far beyond this scale", "Hawking 1975; Page 1976 (M = 4,3 triệu M☉)", { beyond: true }),
      events: [E(-13, "Hạt mầm hố đen (giả thuyết)", "Black-hole seed (hypothesis)", "—", { approx: true, hypo: true }), SUN_BORN, TODAY, LAST_STARS],
      tMin: -13.5, tMax: 1e5,
    };
  }
  function galaxyGeneric(it) {
    return {
      key: "galaxy", vi: it.vi || "Thiên hà", en: it.en || "Galaxy", visual: "", vlevels: [], generic: true,
      start: E(-12, "Phần lớn thiên hà bắt đầu tạo sao trong 1–3 tỷ năm đầu của vũ trụ (điển hình, chưa đo riêng)", "Most galaxies started forming stars in the universe's first 1–3 billion years (typical, not measured for this one)", "Madau & Dickinson 2014", { approx: true }),
      end: E(1e5, "Tạo sao chậm dần khi cạn khí, rồi tắt dần khi những ngôi sao cuối cùng chết", "Star formation slows as gas runs out, then it fades as its last stars die", "Adams & Laughlin 1997", { approx: true }),
      events: [E(-12, "Bắt đầu tạo sao (điển hình)", "Starts forming stars (typical)", "Madau & Dickinson 2014", { approx: true }), SUN_BORN, TODAY, LAST_STARS],
      tMin: -13.5, tMax: 1e5,
    };
  }

  /* stars: SkyStarLife */
  const SPEC_MASS = { O: 30, B: 6, A: 2, F: 1.3, G: 1, K: 0.7, M: 0.25 };
  const FATE = {
    brown_dwarf: ["nguội dần thành sao lùn nâu tối", "cools into a dark brown dwarf"],
    he_wd: ["co lại thành sao lùn trắng heli (sau hàng nghìn tỷ năm)", "shrinks into a helium white dwarf (after trillions of years)"],
    co_wd: ["phình thành sao khổng lồ đỏ, rồi để lại một sao lùn trắng", "swells into a red giant, then leaves a white dwarf"],
    ns: ["nổ siêu tân tinh, để lại sao neutron", "explodes as a supernova, leaving a neutron star"],
    ns_or_bh: ["nổ siêu tân tinh, để lại sao neutron hoặc hố đen", "explodes as a supernova, leaving a neutron star or a black hole"],
    bh: ["sụp đổ thành hố đen", "collapses into a black hole"],
  };
  const STAGE = { pms: ["sao mới sinh, đang co lại", "a newborn star, still contracting"], ms: ["dãy chính (đốt hydro)", "main sequence (burning hydrogen)"], hg: ["rời dãy chính", "leaving the main sequence"], giant: ["sao khổng lồ đỏ", "red giant"], heb: ["đốt heli ở lõi", "burning helium in the core"], end: ["đã chết", "dead"] };
  function star(it) {
    const S = SL(); if (!S) return null;
    const cu = S.CURATED[it.catId] || S.CURATED[it.id] || null;
    const sp = String(it.spec || "");
    const name = { vi: it.vi || it.id, en: it.en || it.id };
    if (/^D/.test(sp)) return {   // already a white dwarf
      key: "star", vi: name.vi, en: name.en, visual: "", vlevels: [], start: null,
      end: E(1e5, "Nguội dần thành “sao lùn đen” (chưa từng tồn tại: vũ trụ còn quá trẻ)", "Cools into a “black dwarf” (none exist yet: the universe is too young)", "Adams & Laughlin 1997", { approx: true, beyond: true }),
      note: { vi: "Đây đã là xác một ngôi sao (sao lùn trắng): nó chỉ còn nguội dần.", en: "This is already a dead star (a white dwarf): it only cools from here." },
      events: [TODAY], tMin: -1, tMax: 1e5,
    };
    const M = cu ? cu.mass : SPEC_MASS[sp.charAt(0)];
    if (!M) return null;
    const life = S.lifeOf(M), fate = FATE[life.fate.key] || FATE.co_wd, totG = life.total / 1e9;
    const src = cu ? cu.src : "Hurley, Pols & Tout 2000 (SSE)";
    if (cu && cu.ageYr) {
      const age = cu.ageYr / 1e9, endT = cu.collapseInYr ? cu.collapseInYr / 1e9 : totG - age, beyond = endT > 1e5;   // a published end time wins
      const ev = [E(-age, "Ngôi sao ra đời", "The star is born", cu.src), TODAY];
      for (const s of life.stages) if (s.start / 1e9 - age > 0 && s.start / 1e9 - age < endT && s.key !== "pms") ev.push(E(s.start / 1e9 - age, "Bắt đầu: " + STAGE[s.key][0], "Starts: " + STAGE[s.key][1], "Hurley, Pols & Tout 2000 (SSE)", { approx: true }));
      const end = E(beyond ? 1e5 : endT, "Kết cục: " + fate[0], "Its end: " + fate[1], cu.collapseInYr ? cu.src : "Hurley, Pols & Tout 2000; Cummings et al. 2018", { approx: true, beyond });
      if (!beyond) ev.push(end);
      ev.sort((a, b) => a.t - b.t);
      return { key: "star", vi: name.vi, en: name.en, visual: "", vlevels: [], start: ev[0], end, events: ev, tMin: -age * 1.02, tMax: beyond ? 1e5 : Math.max(endT * 1.3, 0.01), life, ageGyr: age };
    }
    // no measured age: say what kind of life it has, without inventing when it began
    const span = totG >= 1 ? totG.toPrecision(2) + " tỷ năm" : (totG * 1e3).toPrecision(2) + " triệu năm";
    const spanEn = totG >= 1 ? totG.toPrecision(2) + " billion years" : (totG * 1e3).toPrecision(2) + " million years";
    const longLived = totG > 100;
    return {
      key: "star", vi: name.vi, en: name.en, visual: "", vlevels: [], start: null,
      end: longLived ? E(1e5, "Kết cục: " + fate[0], "Its end: " + fate[1], src, { approx: true, beyond: true }) : null,
      note: {
        vi: "Tuổi chưa đo được, nên không biết nó sinh lúc nào hay còn bao lâu. Theo loại phổ " + sp + " (≈" + M + " lần khối lượng Mặt Trời) nó sống tổng cộng ≈" + span.replace(".", ",") + ", rồi " + fate[0] + ".",
        en: "Its age is not measured, so when it was born and how long it has left are unknown. As a " + sp + " star (≈" + M + " solar masses) it lives ≈" + spanEn + " in all, then " + fate[1] + ".",
      },
      events: [TODAY], tMin: -1, tMax: 1e5, life,
    };
  }

  /* which model for a picked item (or the level itself: { id: <level object>, kind: "level" }) */
  function modelFor(it, level) {
    if (!it) return null;
    const id = it.id, cat = it.catId;
    if (id === "Universe") return universe();
    if (id === "Laniakea") return laniakea();
    if (id === "LocalGroup") return localGroup();
    if (id === "MilkyWay" || cat === "MilkyWay") return milkyWay();
    if (id === "M31" || cat === "M31") return andromeda();
    if (id === "SgrA" || cat === "SgrA") return sgrA();
    if (it.kind === "galaxy") return galaxyGeneric(it);
    if (it.kind === "star") return star(it);
    return null;
  }
  const LEVEL_OBJ = { galaxy: "MilkyWay", local: "LocalGroup", lani: "Laniakea", universe: "Universe" };
  function levelModel(level) { const id = LEVEL_OBJ[level]; return id ? modelFor({ id, kind: "level" }, level) : null; }

  /* slider: u in [0, 1000], asinh around today (1 Myr linear core) so a Myr and 10¹⁴ yr both fit */
  const U_MAX = 1000;
  const sA = (t) => Math.asinh(t / TAU);
  function uOfT(t, m) { const a = sA(m.tMin), b = sA(m.tMax); return Math.max(0, Math.min(U_MAX, (sA(Math.max(m.tMin, Math.min(m.tMax, t))) - a) / (b - a) * U_MAX)); }
  function tOfU(u, m) { const a = sA(m.tMin), b = sA(m.tMax); return TAU * Math.sinh(a + (b - a) * Math.max(0, Math.min(U_MAX, u)) / U_MAX); }

  function eventAt(m, t) { let e = null; for (const x of m.events || []) if (x.t <= t + 1e-9) e = x; return e; }
  function starStage(m, t) {
    if (!m.life || m.ageGyr == null) return "";
    const s = SL().stageAt(m.life, (m.ageGyr + t) * 1e9);
    return s.key;
  }
  function xfAt(m, t) {
    if (m.visual === "expand" && COS()) {
      const C = COS(), now = C.NOW_S, ts = now + t * 1e9 * C.YR;
      const sc = Math.exp(C.lnAOfT(Math.max(ts, 1)) - C.lnAOfT(now));
      return { scale: Math.max(0.01, Math.min(40, sc)), rot: 0 };
    }
    if (m.visual === "rotate") return { scale: 1, rot: -2 * Math.PI * (t / LAP_GYR) };
    return { scale: 1, rot: 0 };
  }

  /* words */
  const SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  function num(v, lang, dec) { const r = Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec); const s = String(r); return lang === "en" ? s : s.replace(".", ","); }
  function span(g, lang) {
    const en = lang === "en";
    if (g >= 1000) { const e = Math.round(Math.log10(g * 1e9)); return "10" + String(e).split("").map((c) => SUP[c]).join("") + (en ? " years" : " năm"); }
    if (g >= 1) return num(g, lang, 2) + (en ? " billion years" : " tỷ năm");
    if (g >= 1e-3) return num(Number((g * 1e3).toPrecision(3)), lang, 1) + (en ? " million years" : " triệu năm");
    return num(Number((g * 1e6).toPrecision(3)), lang, 0) + (en ? " thousand years" : " nghìn năm");
  }
  function fmtRel(t, lang) {
    const en = lang === "en";
    if (Math.abs(t) < 5e-7) return en ? "Today" : "Hôm nay";
    return span(Math.abs(t), lang) + (t < 0 ? (en ? " ago" : " trước") : (en ? " from now" : " nữa"));
  }
  function stageName(key, lang) { const x = STAGE[key]; return x ? x[lang === "en" ? 1 : 0] : ""; }

  const api = { modelFor, levelModel, uOfT, tOfU, eventAt, starStage, stageName, xfAt, fmtRel, U_MAX, LAP_GYR, LEVEL_OBJ };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyLife = api;
})(typeof window !== "undefined" ? window : globalThis);
