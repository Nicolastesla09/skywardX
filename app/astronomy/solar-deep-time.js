/* SkyDeep (SKY-062): the Solar System in deep time — the Sun's age from 0 (it ignites, 4.567 Gyr ago) to 20 Gyr.
   The Sun: radius, luminosity, temperature through its life after Schröder & Smith 2008 (MNRAS 386, 155) and standard
   solar models, interpolated in log R, log L. Mass loss on the giant branches: 1 → 0.668 M☉ at the RGB tip, 0.54 M☉ as a
   white dwarf (Cummings et al. 2018); planets' orbits widen as 1/M (adiabatic mass loss).
   Each body's beginning and end, with sources; `approx` marks estimates. Mercury and Venus are swallowed when the Sun's
   radius reaches their (widened) orbits; Earth (and the Moon) most likely at the RGB tip, by tides (Schröder & Smith).
   Pure: module.exports under node, window.SkyDeep in the browser. Ages in Gyr (the Sun's age). */
(function (global) {
  "use strict";
  const NOW_AGE = 4.567, R_SUN_AU = 0.00465047;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, f) => a + (b - a) * f;
  const smooth = (e0, e1, x) => { const f = clamp((x - e0) / (e1 - e0), 0, 1); return f * f * (3 - 2 * f); };

  // age (Gyr), R (R☉), L (L☉), Teff (K)
  const SUN = [
    [0, 0.89, 0.70, 5600], [NOW_AGE, 1.0, 1.0, 5772], [6.0, 1.06, 1.13, 5800], [8.0, 1.2, 1.45, 5820], [10.0, 1.45, 1.9, 5700],
    [11.0, 2.3, 2.3, 4900], [11.6, 5, 4.5, 4500], [12.0, 40, 180, 3600], [12.167, 256, 2730, 2600], [12.17, 11, 41, 4700],
    [12.27, 11, 44, 4700], [12.33, 150, 2000, 3000], [12.365, 0.08, 3500, 100000], [12.4, 0.0125, 2, 60000], [13.5, 0.0125, 0.01, 12000], [100, 0.0125, 1e-4, 3000],
  ];
  function sunMass(age) { return age < 11.6 ? 1 : age < 12.167 ? lerp(1, 0.668, smooth(11.6, 12.167, age)) : age < 12.365 ? lerp(0.668, 0.54, smooth(12.17, 12.365, age)) : 0.54; }
  function phaseOf(age) {
    return age < 0.05 ? "young" : age < 10 ? "ms" : age < 11.6 ? "sub" : age <= 12.1675 ? "rgb" : age < 12.27 ? "hb" : age < 12.365 ? "agb" : age < 12.45 ? "pn" : "wd";
  }
  function sunAt(age) {
    let R = SUN[0][1], L = SUN[0][2], T = SUN[0][3];
    if (age >= SUN[SUN.length - 1][0]) { const Z = SUN[SUN.length - 1]; R = Z[1]; L = Z[2]; T = Z[3]; }
    else if (age > 0) {
      for (let i = 1; i < SUN.length; i++) {
        if (age <= SUN[i][0]) {
          const A = SUN[i - 1], B = SUN[i], f = (age - A[0]) / (B[0] - A[0]);
          R = Math.exp(lerp(Math.log(A[1]), Math.log(B[1]), f)); L = Math.exp(lerp(Math.log(A[2]), Math.log(B[2]), f)); T = Math.round(lerp(A[3], B[3], f));
          break;
        }
      }
    }
    return { R, L, T, M: sunMass(age), AU: R * R_SUN_AU, phase: phaseOf(age) };
  }

  /* ---- beginnings and ends ---- */
  const A_AU = { Mercury: 0.387, Venus: 0.723, Earth: 1.0, Moon: 1.0, Mars: 1.524, Jupiter: 5.203, Saturn: 9.537, Uranus: 19.19, Neptune: 30.07, Pluto: 39.48 };
  function engulfAge(a) {   // the first age at which the Sun's radius reaches the widened orbit
    for (let age = 11.6; age <= 12.167; age += 1e-4) if (sunAt(age).AU >= a / sunMass(age)) return Math.round(age * 1e4) / 1e4;
    return null;
  }
  const S = (age, src, vi, en, flags) => Object.assign({ age, src, vi, en }, flags || {});
  const SS08 = "Schröder & Smith 2008 (MNRAS 386, 155)";
  const SURVIVE = (id) => S(12.45, SS08 + "; Cummings et al. 2018", "Không bị nuốt: còn quay quanh sao lùn trắng, quỹ đạo nở ra gần gấp đôi vì Mặt Trời mất gần nửa khối lượng.", "Not swallowed: it keeps circling the white dwarf, its orbit nearly twice as wide because the Sun lost almost half its mass.", { kind: "survive" });
  const LIFE = {
    Sun: { start: S(0, "Connelly et al. 2012 (4567.3 Myr)", "Mặt Trời bừng sáng giữa một đĩa bụi khí, 4,567 tỷ năm trước.", "The Sun lights up inside a disc of gas and dust, 4.567 billion years ago."),
      end: S(12.45, SS08, "Sau giai đoạn khổng lồ đỏ, Mặt Trời thổi lớp vỏ thành tinh vân hành tinh; lõi thành sao lùn trắng ~0,54 khối lượng Mặt Trời, cỡ Trái Đất.", "After its red-giant phases the Sun blows its envelope off as a planetary nebula; the core becomes a white dwarf of ~0.54 solar masses, Earth-sized.", { kind: "wd" }) },
    Jupiter: { start: S(0.003, "Kruijer et al. 2017 (PNAS)", "Lõi Sao Mộc lớn ~20 lần Trái Đất trong chưa tới 1 triệu năm, rồi hút khí thành hành tinh khổng lồ trong vài triệu năm.", "Jupiter's core reaches ~20 Earth masses in under a million years, then gathers gas into a giant within a few million."), end: SURVIVE("Jupiter") },
    Mars: { start: S(0.004, "Dauphas & Pourmand 2011 (Nature)", "Sao Hỏa thành hình rất nhanh, chỉ 2–4 triệu năm: có lẽ là một “phôi hành tinh” không lớn thêm.", "Mars forms fast, in only 2–4 million years: probably a planetary embryo that never grew further."), end: SURVIVE("Mars") },
    Saturn: { start: S(0.01, "Gas-disc lifetime ≲ 10 Myr (Haisch et al. 2001)", "Sao Thổ phải thành hình trước khi khí trong đĩa tan hết, trong khoảng 10 triệu năm đầu.", "Saturn must form before the disc's gas is gone, within roughly the first 10 million years.", { approx: true }), end: SURVIVE("Saturn") },
    Uranus: { start: S(0.01, "Haisch et al. 2001; Tsiganis et al. 2005 (Nice model)", "Sao Thiên Vương hình thành gần Mặt Trời hơn bây giờ rồi dời ra xa (mô hình Nice).", "Uranus forms closer in than today, then migrates outward (Nice model).", { approx: true }), end: SURVIVE("Uranus") },
    Neptune: { start: S(0.01, "Haisch et al. 2001; Tsiganis et al. 2005 (Nice model)", "Sao Hải Vương hình thành gần hơn rồi dời ra rìa, quét vành đai Kuiper (mô hình Nice).", "Neptune forms closer in, then moves out to the edge, stirring the Kuiper belt (Nice model).", { approx: true }), end: SURVIVE("Neptune") },
    Pluto: { start: S(0.01, "Stern et al. 2018 (review)", "Diêm Vương Tinh kết lại từ các vật thể băng trong vành đai Kuiper.", "Pluto gathers from icy bodies in the Kuiper belt.", { approx: true }), end: SURVIVE("Pluto") },
    Mercury: { start: S(0.03, "Chambers 2004 (terrestrial planet formation, 10–100 Myr)", "Sao Thủy lớn dần từ va chạm của các khối đá trong vài chục triệu năm.", "Mercury grows from colliding rocky bodies over a few tens of millions of years.", { approx: true }),
      end: S(engulfAge(A_AU.Mercury), SS08, "Mặt Trời khổng lồ đỏ phình tới quỹ đạo Sao Thủy và nuốt nó.", "The red-giant Sun swells to Mercury's orbit and swallows it.", { kind: "engulf" }) },
    Venus: { start: S(0.03, "Chambers 2004 (10–100 Myr)", "Sao Kim lớn dần từ va chạm của các khối đá trong vài chục triệu năm.", "Venus grows from colliding rocky bodies over a few tens of millions of years.", { approx: true }),
      end: S(engulfAge(A_AU.Venus), SS08, "Mặt Trời khổng lồ đỏ phình tới quỹ đạo Sao Kim và nuốt nó.", "The red-giant Sun swells to Venus's orbit and swallows it.", { kind: "engulf" }) },
    Earth: { start: S(0.057, "Barboni et al. 2017 (Moon ≥ 4.51 Gyr)", "Trái Đất lớn dần từ các khối đá; va chạm cuối với một hành tinh cỡ Sao Hỏa (~57 triệu năm) tạo ra Mặt Trăng.", "Earth grows from rocky bodies; the last big impact, with a Mars-sized planet (~57 Myr), makes the Moon.", { approx: true }),
      end: S(12.167, SS08, "Ở đỉnh nhánh khổng lồ đỏ, Mặt Trời rộng ~1,2 AU. Quỹ đạo Trái Đất đã nở ra ~1,5 AU, nhưng lực triều kéo Trái Đất vào: rất có thể bị nuốt (chưa chắc chắn).", "At the red-giant tip the Sun is ~1.2 AU wide. Earth's orbit has widened to ~1.5 AU, but tides drag Earth in: very likely swallowed (not certain).", { kind: "engulf", approx: true }) },
    Moon: { start: S(0.057, "Barboni et al. 2017", "Mặt Trăng kết lại từ mảnh vỡ của vụ va chạm khổng lồ vào Trái Đất.", "The Moon gathers from the debris of the giant impact on Earth.", { approx: true }),
      end: S(12.167, SS08, "Mặt Trăng chung số phận với Trái Đất: rất có thể bị Mặt Trời khổng lồ đỏ nuốt.", "The Moon shares Earth's fate: very likely swallowed by the red-giant Sun.", { kind: "engulf", approx: true }) },
  };
  const IDS = Object.keys(LIFE);

  function stateAt(age) {
    const sun = sunAt(age), grow = {}, gone = {};
    for (let i = 0; i < IDS.length; i++) {
      const id = IDS[i], L = LIFE[id];
      grow[id] = id === "Sun" ? 1 : L.start.age <= 0 ? 1 : (age >= L.start.age ? 1 : smooth(L.start.age * 0.2, L.start.age, age));
      gone[id] = L.end.kind === "engulf" && age >= L.end.age;
    }
    const neb = smooth(12.36, 12.38, age) * (1 - smooth(12.5, 12.8, age));
    return { age, sun, grow, gone, disk: age < 0.1 ? 1 - smooth(0.005, 0.1, age) : 0, neb, nebAU: Math.min(400, 20 + Math.max(0, age - 12.36) * 4000), orbit: 1 / sun.M };
  }

  /* ---- slider: log for the first 100 Myr, linear to 11.5 Gyr, fine through the giant phases, then the white dwarf ---- */
  const U_MAX = 1000;
  const SEG = [
    { u0: 0, u1: 150, log: true, v0: -4, v1: -1 },
    { u0: 150, u1: 550, v0: 0.1, v1: 11.5 },
    { u0: 550, u1: 900, v0: 11.5, v1: 12.5 },
    { u0: 900, u1: 1000, v0: 12.5, v1: 20 },
  ];
  function ageOfU(u) {
    u = clamp(u, 0, U_MAX);
    for (let i = 0; i < SEG.length; i++) {
      const s = SEG[i];
      if (u <= s.u1 || i === SEG.length - 1) { const v = s.v0 + (s.v1 - s.v0) * (u - s.u0) / (s.u1 - s.u0); return s.log ? Math.pow(10, v) : v; }
    }
    return 20;
  }
  function uOfAge(age) {
    for (let i = 0; i < SEG.length; i++) {
      const s = SEG[i], v = s.log ? Math.log10(Math.max(age, 1e-300)) : age;
      if (v <= s.v1 || i === SEG.length - 1) return clamp(s.u0 + (s.u1 - s.u0) * (v - s.v0) / (s.v1 - s.v0), 0, U_MAX);
    }
    return U_MAX;
  }
  const U_NOW = uOfAge(NOW_AGE);

  /* ---- words ---- */
  function num(v, lang, dec) { const r = Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec); const s = String(r); return lang === "en" ? s : s.replace(".", ","); }
  function span(g, lang) {   // Gyr → "7,59 tỷ năm", "57 triệu năm", "300 nghìn năm"
    const en = lang === "en";
    if (g >= 1) return num(g, lang, 2) + (en ? " billion years" : " tỷ năm");
    if (g >= 1e-3) return num(Number((g * 1e3).toPrecision(3)), lang, 1) + (en ? " million years" : " triệu năm");
    return num(Number((g * 1e6).toPrecision(3)), lang, 0) + (en ? " thousand years" : " nghìn năm");
  }
  function fmtRel(age, lang) {
    const d = age - NOW_AGE, en = lang === "en";
    if (Math.abs(d) < 5e-4) return en ? "Today" : "Hôm nay";
    return span(Math.abs(d), lang) + (d < 0 ? (en ? " ago" : " trước") : (en ? " from now" : " nữa"));
  }
  function fmtAge(age, lang) { return span(Math.max(age, 1e-6), lang) + (lang === "en" ? " old" : " tuổi"); }
  const PHASE = {
    young: ["sao trẻ trong đĩa bụi khí", "young star in a dusty disc"], ms: ["dãy chính", "main sequence"], sub: ["cận khổng lồ", "subgiant"],
    rgb: ["sao khổng lồ đỏ", "red giant"], hb: ["cháy heli ở lõi", "helium burning in the core"], agb: ["khổng lồ tiệm cận (AGB)", "asymptotic giant (AGB)"],
    pn: ["tinh vân hành tinh", "planetary nebula"], wd: ["sao lùn trắng", "white dwarf"],
  };
  function phaseName(p, lang) { const x = PHASE[p]; return x ? x[lang === "en" ? 1 : 0] : p; }
  /* one line for a body's card at this age */
  function bodyNote(id, age, lang) {
    const L = LIFE[id], en = lang === "en";
    if (!L) return "";
    const st = stateAt(age);
    if (id === "Sun") {
      const s = st.sun, loc = en ? "en-US" : "vi-VN", f = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 100) / 100).toLocaleString(loc);
      return phaseName(s.phase, lang) + " · R = " + f(s.R) + " R☉ · L = " + f(s.L) + " L☉ · " + f(s.M) + " M☉";
    }
    if (st.grow[id] <= 0) return (en ? "Not formed yet: takes shape " : "Chưa hình thành: thành hình khoảng ") + fmtRel(L.start.age, lang);
    if (st.grow[id] < 1) return en ? "Forming from the disc of gas and dust" : "Đang hình thành từ đĩa bụi khí";
    if (st.gone[id]) return (en ? "Swallowed by the Sun (" : "Đã bị Mặt Trời nuốt (") + fmtRel(L.end.age, lang) + ")" + (L.end.approx ? (en ? " — likely, not certain" : " — rất có thể, chưa chắc chắn") : "");
    if (st.orbit > 1.001) return (en ? "Still here; orbit widened ×" : "Vẫn còn; quỹ đạo nở ra ×") + num(st.orbit, lang, 2) + (en ? " as the Sun loses mass" : " vì Mặt Trời mất khối lượng");
    return "";
  }

  const api = { NOW_AGE, R_SUN_AU, sunAt, sunMass, phaseOf, LIFE, IDS, A_AU, stateAt, U_MAX, U_NOW, ageOfU, uOfAge, fmtRel, fmtAge, phaseName, bodyNote };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyDeep = api;
})(typeof window !== "undefined" ? window : globalThis);
