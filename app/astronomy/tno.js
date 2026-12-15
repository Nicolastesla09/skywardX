/* Distant Solar System bodies beyond Neptune: the large dwarf planets and the TESS discovery TESS TNO-2.
   Heliocentric osculating elements, J2000 ecliptic, two-body propagation (good to a fraction of a degree over
   decades for these slow orbits; this is a map, not an ephemeris).

   Dwarf planets: JPL Small-Body Database (sbdb.api, full precision), epoch JD 2461200.5 TDB.
   TESS TNO-2: a, e, i, q from Han et al. 2026, arXiv:2611.18452, Table 1. The paper does not list Ω, ω or M, so
   they are RECONSTRUCTED here from what it does give: heliocentric distance 57.8 / 56.7 / 56.3 au in TESS sectors
   19 / 59 / 73 (Table 2, decreasing, so inbound), "Dec +39°, 5° from the Galactic plane" (Sect. 3), and the TESS
   CCDs it fell on: camera 1 CCD 4 in S19 and S59, CCD 3 in S73, not in S86. Checking those footprints against MAST
   TESSCut at Dec +39 pins RA ≈ 83° in late 2019 (RA 76–86 → 19-1-4 / 59-1-4; RA ≤ 87 → 73-1-3; RA ≥ 88 is off S86),
   so the body is just past the top of its orbit (β ≈ 15.6°, b ≈ +3…+6°). A grid fit of Ω, ω (a, e, i, M fixed)
   to geocentric RA 83.0°, Dec +39.2° on 2019-12-10 gives Ω = 336°, ω = 215.25°: RA 83.0 / 86.0 / 86.8 / 88.1° in
   S19 / S59 / S73 / S86 and r = 57.85 / 56.70 / 56.30 au. A mirror solution (Ω ≈ 13°, ω ≈ 180°) tracks the same
   sky path to < 0.6° over these five years; the data cannot tell them apart, so the orbit's tilt direction is
   uncertain even though its current position is not.
   The card says the plane is uncertain.
   Diameters: occultations / thermal (Sicardy 2011 Eris; Ortiz 2017 Haumea; Ortiz 2012 Makemake; Kiss 2019
   Gonggong; Braga-Ribas 2013 Quaoar; Pál 2012 Sedna).
   Pure: module.exports under node, window.SkyTno in the browser. */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const K_DEG_DAY = 0.9856076686;          // Gaussian mean motion for a = 1 au, deg/day
  const JD_UNIX0 = 2440587.5;
  const SB = 2461200.5;                    // JPL SBDB epoch (TDB; the ~69 s TT–UTC offset is irrelevant here)

  const info = (vi, en) => ({ vi, en });
  const OBJECTS = [
    {
      id: "Eris", vi: "Eris (hành tinh lùn)", en: "Eris (dwarf planet)", color: "#d9d4cc",
      a: 67.93394687853566, e: 0.4382385347971672, i: 43.9258279471791, om: 36.00477044417249, w: 150.7949235840312, ma: 211.774434275007, epoch: SB,
      info: info(
        "Hành tinh lùn nặng nhất đã biết, đường kính ~2.326 km (gần bằng Diêm Vương). Việc phát hiện Eris năm 2005 khiến IAU định nghĩa lại 'hành tinh' và Diêm Vương bị xếp thành hành tinh lùn năm 2006. Hiện ở gần điểm xa nhất, ~96 AU. Quỹ đạo: JPL.",
        "The most massive known dwarf planet, ~2,326 km across (almost Pluto's size). Its discovery in 2005 led the IAU to define 'planet' and reclassify Pluto in 2006. Now near its farthest point, ~96 au. Orbit: JPL."),
    },
    {
      id: "Haumea", vi: "Haumea (hành tinh lùn)", en: "Haumea (dwarf planet)", color: "#e3e6ea",
      a: 43.06029023650952, e: 0.1944430148898797, i: 28.20847393040364, om: 121.7860561329425, w: 240.6905472508661, ma: 223.2104118812299, epoch: SB,
      info: info(
        "Hình bầu dục dẹt vì tự quay cực nhanh (một vòng ~3,9 giờ), dài ~2.300 km; có vành đai và hai mặt trăng. Quỹ đạo: JPL.",
        "Stretched into an ellipsoid by its very fast spin (one turn in ~3.9 h), ~2,300 km long; it has a ring and two moons. Orbit: JPL."),
    },
    {
      id: "Makemake", vi: "Makemake (hành tinh lùn)", en: "Makemake (dwarf planet)", color: "#d8b9a0",
      a: 45.57093317300052, e: 0.1588889953992523, i: 29.02785603743067, om: 79.2948338209406, w: 297.0922733397207, ma: 169.9379962048232, epoch: SB,
      info: info(
        "Đường kính ~1.430 km, bề mặt phủ băng metan màu nâu đỏ; có một mặt trăng nhỏ. Quỹ đạo: JPL.",
        "About 1,430 km across with a reddish methane-ice surface and one small moon. Orbit: JPL."),
    },
    {
      id: "Gonggong", vi: "Gonggong (hành tinh lùn)", en: "Gonggong (dwarf planet)", color: "#c98c74",
      a: 66.86666567773766, e: 0.5042510000302973, i: 30.89906721170288, om: 336.8383156185827, w: 206.6232839773693, ma: 111.664541568459, epoch: SB,
      info: info(
        "Đường kính ~1.230 km, một trong những thiên thể đỏ nhất Hệ Mặt Trời; quỹ đạo rất dẹt, xa tới ~101 AU. Quỹ đạo: JPL.",
        "About 1,230 km across, one of the reddest bodies in the Solar System, on an elongated orbit reaching ~101 au. Orbit: JPL."),
    },
    {
      id: "Quaoar", vi: "Quaoar (hành tinh lùn)", en: "Quaoar (dwarf planet)", color: "#b89a86",
      a: 43.15617622670811, e: 0.03520019261837198, i: 7.991575800732639, om: 188.9191248092036, w: 163.209046106457, ma: 292.8487574842713, epoch: SB,
      info: info(
        "Đường kính ~1.110 km. Vành đai của nó nằm xa hơn giới hạn Roche, điều các lý thuyết cũ cho là không thể. Quỹ đạo: JPL.",
        "About 1,110 km across. Its ring lies outside the Roche limit, where older theory said a ring should not survive. Orbit: JPL."),
    },
    {
      id: "Sedna", vi: "Sedna", en: "Sedna", color: "#d36b55",
      a: 543.7195289104732, e: 0.8598824585187618, i: 11.92527582847476, om: 144.5061662673739, w: 311.0987725939751, ma: 358.5956944005428, epoch: SB,
      info: info(
        "Đường kính ~1.000 km. Quỹ đạo cực dài: gần nhất ~76 AU, xa nhất ~1.010 AU, một vòng ~12.700 năm; đi qua điểm gần nhất khoảng năm 2076. Các quỹ đạo như Sedna là một lý do người ta giả thuyết có 'Hành tinh 9'. Quỹ đạo: JPL.",
        "About 1,000 km across. A very long orbit: ~76 au at closest, ~1,010 au at farthest, ~12,700 years per lap; perihelion around 2076. Orbits like Sedna's are one reason for the 'Planet Nine' hypothesis. Orbit: JPL."),
    },
    {
      id: "TESS_TNO_2", vi: "TESS TNO-2 (ứng viên hành tinh lùn)", en: "TESS TNO-2 (dwarf-planet candidate)", color: "#8fd3ff",
      reconstructed: true,
      a: 62.645, e: 0.45106, i: 16.4004, om: 336.0, w: 215.25, ma: 308.16, epoch: 2460298.5,
      info: info(
        "Phát hiện năm 2026 trong ảnh lưu trữ của kính TESS (Han và cộng sự, MIT, arXiv:2611.18452); Nolan Koblischke (ĐH Toronto) tìm ra độc lập cùng vật thể với phần mềm do Claude viết. Đường kính 520–1.300 km tuỳ độ phản xạ (~910 km nếu 0,08). Chưa có tên chính thức. KHÔNG phải 'Hành tinh 9'. Lưu ý: bài báo chỉ công bố a, e, i; hướng quỹ đạo ở đây được dựng lại từ vị trí và các CCD của TESS đã chụp được nó (vị trí hiện tại sai lệch ~1°, hướng mặt phẳng quỹ đạo còn chưa chắc).",
        "Found in 2026 in archival TESS images (Han et al., MIT, arXiv:2611.18452); Nolan Koblischke (U. Toronto) independently found the same body with software Claude wrote. 520–1,300 km across depending on albedo (~910 km at 0.08). Not yet designated. It is NOT 'Planet Nine'. Note: the paper gives only a, e, i; the orbit's orientation here is reconstructed from its sky position and the TESS CCDs that caught it (current position good to ~1°; the tilt direction of the orbit plane is still uncertain)."),
    },
  ];
  const BY_ID = {};
  OBJECTS.forEach((o) => { BY_ID[o.id] = o; });

  function solveE(M, e) {
    let E = e < 0.8 ? M : Math.PI;
    for (let k = 0; k < 30; k++) {
      const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= d;
      if (Math.abs(d) < 1e-12) break;
    }
    return E;
  }
  // position on the orbit at eccentric anomaly E, J2000 ecliptic, au
  function posAtE(o, E, out) {
    const a = o.a, e = o.e;
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cO = Math.cos(o.om * DEG), sO = Math.sin(o.om * DEG), cw = Math.cos(o.w * DEG), sw = Math.sin(o.w * DEG);
    const ci = Math.cos(o.i * DEG), si = Math.sin(o.i * DEG);
    const r = out || [0, 0, 0];
    r[0] = (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp;
    r[1] = (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp;
    r[2] = (sw * si) * xp + (cw * si) * yp;
    return r;
  }
  function helioEcl(id, date, out) {
    const o = BY_ID[id];
    if (!o) return null;
    const ms = date instanceof Date ? date.getTime() : Number(date);
    const jd = ms / 864e5 + JD_UNIX0;
    const n = K_DEG_DAY / Math.pow(o.a, 1.5);
    const M = ((o.ma + n * (jd - o.epoch)) % 360 + 360) % 360 * DEG;
    return posAtE(o, solveE(M, o.e), out);
  }
  // n points evenly spaced in eccentric anomaly (denser near perihelion is not needed at these scales), flat xyz
  function orbitPoints(id, n) {
    const o = BY_ID[id];
    if (!o) return null;
    const N = Math.max(8, n | 0), out = new Float32Array(N * 3), p = [0, 0, 0];
    for (let k = 0; k < N; k++) {
      posAtE(o, (k / N) * 2 * Math.PI, p);
      out[k * 3] = p[0]; out[k * 3 + 1] = p[1]; out[k * 3 + 2] = p[2];
    }
    return out;
  }
  function periodYears(id) {
    const o = BY_ID[id];
    return o ? Math.pow(o.a, 1.5) : null;
  }

  const api = { OBJECTS, helioEcl, orbitPoints, periodYears };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyTno = api;
})(typeof window !== "undefined" ? window : globalThis);
