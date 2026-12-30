/* SKY-229 package F: the station "Future". One question: strong is not the same as safe. The pure physics and the
   material table are the first half (also loaded in node by tests/ship-future.test.mjs); the pictures are the second.
   Sources and what is measured, computed, simulated or representative: data/CREDITS.md, section "Future".
   Flaw size a is the one of Griffith, s = K / sqrt(pi a): half of a through crack in a wide sheet. */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });
  const G0 = 9.80665, PI = Math.PI;

  /* ---------- beta-Ti3Au from its crystal (Svanidze et al. 2016: cubic Cr3Si type, a about 5.1 angstrom) ---------- */
  const A15 = 0.50974e-9, NA = 6.02214e23, M_TI = 47.867, M_AU = 196.967;
  const ti3au = () => {
    const mass = 6 * M_TI + 2 * M_AU;                 // g per mole of cells: two formula units
    return { a: A15, rho: mass / NA / 1000 / A15 ** 3, gold: 2 * M_AU / mass };
  };
  /* the positions in the cell, in shares of the edge: two gold, six titanium (chains along x, y, z) */
  const CELL_AU = [[0, 0, 0], [0.5, 0.5, 0.5]];
  const CELL_TI = [[0.25, 0, 0.5], [0.75, 0, 0.5], [0.5, 0.25, 0], [0.5, 0.75, 0], [0, 0.5, 0.25], [0, 0.5, 0.75]];

  /* ---------- the three ceilings ---------- */
  const bondCeiling = (E) => E / 10;                                  // Pa: the rule of thumb for bonds pulled apart
  const flawStrength = (K, a) => K * 1e6 / Math.sqrt(PI * a);         // Pa, K in MPa sqrt(m), a in m
  const strength = (m, a) => Math.min(m.s, flawStrength(m.K, a));     // what is left: the piece tested, or the flaw
  const transition = (m) => (m.K * 1e6 / m.s) ** 2 / PI;              // the flaw size below which it stops mattering
  const tolerated = (K, stress) => 2 * (K * 1e6 / stress) ** 2 / PI;  // longest through crack a wall holds at that stress

  /* ---------- the gyroid of graphene: scaling laws fitted to molecular simulations, Qin, Jung, Kang, Buehler 2017 */
  const GS = { E: 1.02e12, s: 130e9, rho: 2300 };
  const gyroid = (rel) => ({ rho: rel * GS.rho, E: GS.E * rel ** 2.73, tensile: GS.s * rel ** 2.01, compress: GS.E * rel ** 3.01 });
  /* toughness of an open cellular solid after Gibson and Ashby: K = 0.65 s sqrt(pi l) rel^1.5; an estimate only */
  const cellK = (rel, cell) => 0.65 * GS.s * Math.sqrt(PI * cell) * rel ** 1.5 / 1e6;

  /* ---------- the materials ----------
     rho kg/m3, E Pa, s best tensile strength of the largest sound piece tested (Pa), bond the strength of the bonds (Pa),
     K MPa sqrt(m), Tmax degC, lox may hold liquid oxygen, ready 2 flies or is sold, 1 laboratory sample, 0 computer only,
     big the size of that piece (m), usd price of the raw elements per kg (representative), H hardness Pa,
     alpha 1/K, nu, f composition [[Z, A, atoms]], rep the fields that are representative or estimates */
  const C_ = [[6, 12.011, 1]];
  const GY = gyroid(0.15), TI = ti3au();
  const M = (o) => Object.freeze(Object.assign({ nu: 0.3, alpha: 12e-6, H: 1e9, lox: false, seal: true, bulk: true, rep: [] }, o, { bond: o.bond || bondCeiling(o.E) }));
  const MATERIALS = [
    M({ id: "steel", rho: 7900, E: 193e9, s: 900e6, K: 200, Tmax: 815, lox: true, ready: 2, big: 100, usd: 3, H: 3.4e9, alpha: 17.3e-6, f: [[26, 55.85, 1]] }),
    M({ id: "crconi", rho: 8300, E: 230e9, s: 1300e6, K: 459, Tmax: 900, lox: true, ready: 1, big: 0.1, usd: 20, H: 2.2e9, alpha: 13e-6, f: [[24, 52, 1], [27, 58.93, 1], [28, 58.69, 1]], rep: ["rho", "E", "s", "Tmax", "lox", "H"] }),
    M({ id: "alu", rho: 2710, E: 70e9, s: 100e6, K: 30, Tmax: 150, lox: true, ready: 2, big: 10, usd: 2.5, H: 0.4e9, alpha: 23e-6, f: [[13, 26.98, 1]], rep: ["s", "K"] }),
    M({ id: "graphene", rho: 2267, E: 1.0e12, s: 27.4e9, bond: 130e9, K: 4.4, Tmax: 400, ready: 1, big: 0.01, usd: 1, alpha: -4e-6, nu: 0.17, f: C_, rep: ["Tmax", "alpha"] }),
    M({ id: "gfiber", rho: 2000, E: 342e9, s: 3.4e9, bond: 130e9, K: 10, Tmax: 400, ready: 1, big: 1, usd: 1, alpha: -1e-6, f: C_, rep: ["K", "Tmax", "alpha", "big"] }),
    M({ id: "gyroid", rho: GY.rho, E: GY.E, s: GY.tensile, bond: 130e9, K: cellK(0.15, 1e-8), Tmax: 400, ready: 0, big: 2e-8, usd: 1, seal: false, alpha: -1e-6, f: C_, rep: ["K", "Tmax"] }),
    M({ id: "cnt", rho: 1600, E: 1.0e12, s: 43e9, bond: 80e9, K: 20, Tmax: 400, ready: 1, big: 0.01, usd: 1, alpha: -0.5e-6, f: C_, rep: ["rho", "E", "K", "Tmax", "alpha"] }),
    M({ id: "nanolat", rho: 790, E: 21.6e9, s: 3e9, bond: 30e9, K: 0.5, Tmax: 500, ready: 1, big: 3e-5, usd: 1, seal: false, alpha: 2e-6, f: C_, rep: ["K", "Tmax", "alpha"] }),
    M({ id: "ti3au", rho: TI.rho, E: 150e9, s: 800 * G0 * 1e6 / 3, K: 5, Tmax: 600, ready: 1, big: 0.005, usd: Math.round(TI.gold * 130000 + (1 - TI.gold) * 12), H: 800 * G0 * 1e6, alpha: 10e-6, f: [[22, M_TI, 3], [79, M_AU, 1]], rep: ["E", "K", "Tmax", "usd", "alpha"], unknownK: true }),
    M({ id: "tin", rho: 5400, E: 450e9, s: 500e6, K: 4, Tmax: 500, ready: 2, big: 5e-6, usd: 12, H: 20e9, bulk: false, alpha: 9.4e-6, f: [[22, M_TI, 1], [7, 14.007, 1]], rep: ["E", "s", "K", "Tmax", "H"] }),
    M({ id: "ncpt", rho: 21450, E: 170e9, s: 1e9, K: 20, Tmax: 200, ready: 1, big: 4e-8, usd: 30000, H: 3e9, bulk: false, alpha: 9e-6, f: [[78, 195.08, 1]], rep: ["E", "s", "K", "Tmax", "usd", "H"], unknownK: true }),
    M({ id: "max", rho: 4110, E: 277e9, s: 275e6, K: 6.5, Tmax: 1300, lox: true, ready: 1, big: 0.05, usd: 12, H: 4e9, alpha: 8.2e-6, nu: 0.19, f: [[22, M_TI, 2], [13, 26.98, 1], [6, 12.011, 1]], rep: ["Tmax", "usd", "H"] }),
    M({ id: "bnnt", rho: 1400, E: 100e9, s: 500e6, K: 5, Tmax: 800, ready: 1, big: 0.1, usd: 1000, H: 0.5e9, alpha: 1e-6, f: [[5, 10.81, 1], [7, 14.007, 1]], rep: ["rho", "E", "s", "K", "Tmax", "usd"] }),
    M({ id: "poly", rho: 940, E: 1e9, s: 30e6, K: 3, Tmax: 80, lox: false, ready: 2, big: 5, usd: 2, H: 0.05e9, alpha: 150e-6, f: [[6, 12.011, 1], [1, 1.008, 2]], rep: ["rho", "E", "s", "K", "Tmax"] }),
    M({ id: "hfc", rho: 12700, E: 450e9, s: 300e6, K: 2.5, Tmax: 3000, lox: true, ready: 1, big: 0.1, usd: 1500, H: 24e9, alpha: 6.8e-6, nu: 0.18, f: [[72, 178.49, 1], [6, 12.011, 1]], rep: ["rho", "E", "s", "K", "Tmax", "usd", "H"] }),
    /* Caplan, Schneider, Horowitz 2018: shear modulus near 1e30 erg/cm3 = 1e29 Pa, breaking strain above 0.1 */
    M({ id: "pasta", rho: 1e17, E: 2.6e29, s: 1e28, bond: 2.6e28, K: 1e30, Tmax: 1e10, ready: 0, big: 1e-13, usd: 0, seal: false, f: null, rep: ["rho", "E", "s"] }),
  ];
  const material = (id) => MATERIALS.find((m) => m.id === id) || MATERIALS[0];

  /* ---------- the oxygen tank of the 9 m ship ---------- */
  const TANK = { p: 6e5, R: 4.5, head: 17, rho: 1141, g: 3, fs: 1.4, gauge: 1e-3 };
  const floorP = () => TANK.p + TANK.rho * TANK.g * G0 * TANK.head * 0.97;
  /* C: ShipCore. Wall thickness that holds the floor pressure with a flaw of size a, and does not buckle
     (stringers of the same stuff); mass of the two tank walls and three domes (same area as the Materials station) */
  const AREA = (C) => {
    const G = C.GEO, R = G.R, H = G.domeH, e = Math.sqrt(1 - (H / R) ** 2);
    const dome = PI * R * R + PI * H * H / (2 * e) * Math.log((1 + e) / (1 - e));
    return 2 * PI * R * (G.ch4[1] - G.lox[0]) + 3 * dome;
  };
  const STRINGER = { A: 3e-4, I: 1.5e-8, e: 0.03, b: 0.47 };
  function tank(C, m, a) {
    const stress = strength(m, a) / TANK.fs, tp = floorP() * TANK.R / stress;
    const need = TANK.fs * C.runningN(150e3 * TANK.g * G0, 0);
    let lo = 2e-4, hi = 0.2;
    for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (C.bucklingN(m.E, m.nu, t, TANK.p, STRINGER) >= need) hi = t; else lo = t; }
    const t = Math.max(tp, hi, TANK.gauge);
    return { t, by: t === tp ? "pressure" : t === hi ? "buckling" : "gauge", mass: AREA(C) * t * m.rho, stress, leak: tolerated(m.K, stress) };
  }

  /* ---------- the layered wall ----------
     hoop load N = fs p R is shared by layers that must stretch together: each takes E t times the common strain,
     and the strain may not pass the first yield or tear of any of them */
  function share(layers, N) {
    const k = layers.reduce((s, l) => s + l.E * l.t, 0), strain = N / k;
    return { strain, parts: layers.map((l) => ({ id: l.id, stress: l.E * strain, share: l.E * l.t / k, used: l.E * strain / l.s })) };
  }
  /* a flat free stack warmed or cooled by dT: all layers keep one length, each is strained against its own */
  function heatStress(layers, dT) {
    const k = layers.reduce((s, l) => s + l.E * l.t, 0), e = layers.reduce((s, l) => s + l.E * l.t * l.alpha * dT, 0) / k;
    return layers.map((l) => l.E * (e - l.alpha * dT) / (1 - 0.3));
  }
  /* two faces E t apart by h make a sandwich; NASA share of the classical squeeze of a cylinder with its bending stiffness */
  function sandwichN(C, f1, f2, h, R) {
    const a = f1.E * f1.t, b = f2.E * f2.t, A = a + b, D = a * b / A * h * h / (1 - 0.09);
    const tEq = Math.sqrt(12 * D * (1 - 0.09) / A);
    return C.knockdown(tEq, R) * 2 * Math.sqrt(D * A) / R;
  }
  /* the hull put together from the winners. kind: "now" (only what flies or is sold), "lab" */
  function hull(C, kind, a) {
    const liner = material(kind === "now" ? "steel" : "crconi"), wrap = material(kind === "now" ? "cfrp" : "cnt");
    const w = kind === "now" ? CFRP : wrap, core = kind === "now" ? { id: "foam", rho: 60, name: "foam" } : { id: "nanolat", rho: 200, name: "lattice" };
    const N = TANK.fs * floorP() * TANK.R, tl = 1.5e-3, h = 0.02;
    const yield_ = liner.id === "steel" ? 700e6 : 660e6;                       // first yield of the liner, cold
    const strain = Math.min(yield_ / liner.E, strength(w, a) / w.E);
    const tw = Math.max(2e-4, (N / strain - liner.E * tl) / w.E);
    const lay = [{ id: liner.id, E: liner.E, s: liner.s, t: tl, alpha: liner.alpha }, { id: w.id, E: w.E, s: w.s, t: tw, alpha: w.alpha }];
    const sh = share(lay, N), cold = heatStress(lay, -203), hot = heatStress(lay, 200);
    const squeeze = TANK.fs * C.runningN(150e3 * TANK.g * G0, 0), holds = sandwichN(C, lay[0], lay[1], h, TANK.R) + TANK.p * TANK.R / 2;
    const perM2 = liner.rho * tl + w.rho * tw + core.rho * h + 2 * 0.3;          // and two films of glue
    const steel = tank(C, material("steel"), a);
    return { kind, yield: yield_, chilled: sh.parts[0].stress + cold[0], liner: liner.id, wrap: w.id, core: core.id, tl, tw, h, mass: perM2 * AREA(C), steel: steel.mass, steelT: steel.t, share: sh, cold, hot, squeeze, holds };
  }
  /* a carbon-fibre hoop wrap as wound today (representative): what the "now" hull uses */
  const CFRP = Object.freeze({ id: "cfrp", rho: 1580, E: 140e9, s: 2.0e9, K: 35, alpha: 0, nu: 0.3 });

  /* ---------- choosing by task: a merit from the load case ---------- */
  const zOverA = (f) => { let m = 0, z = 0, r = 0; for (const [Z, A, n] of f) { const w = A * n; m += w; z += w * Z / A; r += w * Math.pow(A, -1 / 3); } return (z / m) * (r / m); };
  const AL = zOverA([[13, 26.98, 1]]);
  const TASKS = {
    tank: { name: L("Vách bình áp", "Tank wall"), merit: (m, a) => strength(m, a) / m.rho / 1000, unit: "kN·m/kg",
      law: L("vách mỏng chịu áp: khối lượng theo ρ chia σ", "thin wall under pressure: mass goes as ρ over σ"),
      no: (m) => (!m.seal ? L("rỗ, không kín", "porous, not tight") : !m.bulk ? L("chỉ là lớp mỏng", "only a film") : !m.lox ? L("chưa dùng được với ôxy lỏng", "not for liquid oxygen") : m.Tmax < 120 ? L("quá yếu nhiệt", "too heat-shy") : null) },
    core: { name: L("Lõi chống mất ổn định", "Stiffener core"), merit: (m) => Math.cbrt(m.E) / m.rho, unit: "Pa^⅓·m³/kg",
      law: L("tấm chống oằn: E mũ một phần ba chia ρ", "panel against buckling: cube root of E over ρ"),
      no: (m) => (!m.bulk ? L("chỉ là lớp mỏng", "only a film") : m.id === "graphene" ? L("một tờ không làm lõi được", "one sheet cannot be a core") : null) },
    skin: { name: L("Mặt nóng khi trở về", "Hot skin"), merit: (m, a) => strength(m, a) * (1 - m.nu) / (m.E * Math.abs(m.alpha)), unit: "°C",
      law: L("sốc nhiệt: ΔT chịu được bằng σ(1−ν) chia Eα", "thermal shock: the jump it survives is σ(1−ν) over Eα"),
      no: (m) => (m.Tmax < 1300 ? L("mềm hoặc cháy trước 1300 °C", "softens or burns below 1300 °C") : null) },
    seam: { name: L("Mối nối chặn nứt", "Crack-stopping seam"), merit: (m) => (m.K * 1e6) ** 2 / m.E / 1000, unit: "kJ/m²",
      law: L("năng lượng để vết nứt chạy: K² chia E", "energy to run a crack: K² over E"),
      no: (m) => (!m.bulk ? L("chỉ là lớp mỏng", "only a film") : !m.seal ? L("rỗ, không kín", "porous, not tight") : null) },
    hinge: { name: L("Ổ bản lề", "Hinge bearing"), merit: (m) => m.H / 1e9, unit: "GPa",
      law: L("mòn theo Archard: thể tích mòn tỉ lệ 1 chia độ cứng", "Archard wear: volume worn goes as 1 over hardness"),
      no: (m) => (!m.bulk ? L("lớp phủ vài micromét, mòn hết là hết", "a film of microns, gone once worn") : !m.seal ? L("rỗ", "porous") : m.K < 4 ? L("giòn, va đập là vỡ", "brittle: a knock breaks it") : null) },
    shield: { name: L("Lá chắn bức xạ", "Radiation shield"), merit: (m) => (m.f ? zOverA(m.f) / AL : 0), unit: "× Al",
      law: L("hãm hạt theo Z/A, vỡ hạt nhân theo A mũ âm một phần ba", "stopping goes as Z/A, breaking up as A to the minus one third"),
      no: (m) => (!m.bulk ? L("chỉ là lớp mỏng", "only a film") : null) },
    cable: { name: L("Dây cáp", "Cable"), merit: (m, a) => strength(m, a) / m.rho / G0 / 1000, unit: "km",
      law: L("chiều dài tự đứt: σ chia ρg", "length that breaks under its own weight: σ over ρg"),
      no: (m) => (!m.seal && m.id !== "pasta" ? L("không kéo thành sợi", "cannot be drawn into a line") : !m.bulk ? L("chỉ là lớp mỏng", "only a film") : null) },
  };
  /* best first; those that the load case rules out keep their reason and come after */
  function rank(task, a, ready) {
    const T = TASKS[task];
    return MATERIALS.filter((m) => m.id !== "pasta" && m.ready >= ready).map((m) => ({ id: m.id, merit: T.merit(m, a), no: T.no(m) }))
      .sort((x, y) => (!!x.no - !!y.no) || y.merit - x.merit);
  }

  const api = { L, ti3au, A15, CELL_AU, CELL_TI, bondCeiling, flawStrength, strength, transition, tolerated, gyroid, cellK, MATERIALS, material, TANK, floorP, AREA, tank, share, heatStress, sandwichN, hull, CFRP, TASKS, rank, zOverA };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ShipFuturePhysics = api;
  if (!root || !root.ShipStations) return;
  if (root.ShipFutureScene) root.ShipStations.future = root.ShipFutureScene(api);
})(typeof window !== "undefined" ? window : null);

/* ------------------------------------------------------------- the pictures ---------------------------------- */
(function (root) {
  "use strict";
  if (!root || !root.ShipStations) return;
  const P = root.ShipFuturePhysics, L = P.L, T = root.THREE, K = root.FilmKit;
  const calm = root.matchMedia("(prefers-reduced-motion: reduce)");
  const PI = Math.PI, V3 = T.Vector3;

  const NAMES = {
    steel: L("Thép không gỉ", "Stainless steel"), crconi: L("Hợp kim CrCoNi", "CrCoNi alloy"), alu: L("Nhôm làm nồi", "Kitchen aluminium"),
    graphene: L("Graphene, một tờ", "Graphene, one sheet"), gfiber: L("Sợi graphene", "Graphene fibre"), gyroid: L("Gyroid graphene", "Graphene gyroid"),
    cnt: L("Bó ống nano cacbon", "Carbon nanotube bundle"), nanolat: L("Mạng tấm nano cacbon", "Carbon plate nanolattice"), ti3au: L("Titan vàng β-Ti₃Au", "Titanium gold β-Ti₃Au"),
    tin: L("Lớp phủ TiN (màu vàng)", "TiN coating (gold-coloured)"), ncpt: L("Bạch kim nano tự hàn nguội", "Nanocrystalline platinum"), max: L("Gốm tự liền Ti₂AlC", "Healing ceramic Ti₂AlC"),
    bnnt: L("Ống nano bo nitrua", "Boron nitride nanotubes"), poly: L("Nhựa polyetylen", "Polyethylene"), hfc: L("Cacbua hafni", "Hafnium carbide"), pasta: L("Mì hạt nhân (sao neutron)", "Nuclear pasta (neutron star)"),
  };
  const SHORT = {
    steel: L("Thép", "Steel"), crconi: L("CrCoNi", "CrCoNi"), alu: L("Nhôm", "Aluminium"), graphene: L("Graphene", "Graphene"), gfiber: L("Sợi graphene", "Graphene fibre"), gyroid: L("Gyroid", "Gyroid"),
    cnt: L("Ống nano C", "Nanotubes"), nanolat: L("Mạng nano", "Nanolattice"), ti3au: L("Titan vàng", "Ti₃Au"), tin: L("TiN", "TiN"), ncpt: L("Pt nano", "Nano Pt"), max: L("Ti₂AlC", "Ti₂AlC"),
    bnnt: L("Ống BN", "BN tubes"), poly: L("Nhựa PE", "PE plastic"), hfc: L("HfC", "HfC"), pasta: L("Mì hạt nhân", "Nuclear pasta"),
  };
  const COL = { steel: "#e8e2d8", crconi: "#7fd9ff", alu: "#9aa7b8", graphene: "#ff9d4a", gfiber: "#ffd36a", gyroid: "#c78bff", cnt: "#7ee08a", nanolat: "#6fd4c8", ti3au: "#f2c46d", tin: "#d8a63a", ncpt: "#d9dde6", max: "#e58ad0", bnnt: "#8fb8ff", poly: "#b7c29a", hfc: "#ff6f61", pasta: "#ff3b6b" };
  const CHART_IDS = ["graphene", "cnt", "gfiber", "crconi", "steel", "alu", "max", "hfc", "nanolat", "gyroid", "ti3au"];
  const VIEWS = [["tank", L("Thân 9 m", "9 m hull")], ["layers", L("Các lớp", "Layers")], ["weave", L("Sợi dệt", "Weave")], ["gyroid", L("Gyroid", "Gyroid")], ["atoms", L("Nguyên tử", "Atoms")], ["crystal", L("Titan vàng", "Ti₃Au")], ["crack", L("Vết nứt", "Cracks")], ["chart", L("Đồ thị", "Chart")]];
  /* the width of what each view shows, metres, for the scale bar */
  const WIDE = { tank: 14, layers: 0.5, weave: 8e-3, gyroid: 1.6e-8, atoms: 1.1e-9, crystal: 2.2e-9, crack: 1.6e-8, chart: 0 };
  const JOURNEY = ["tank", "layers", "weave", "gyroid", "atoms"];

  root.ShipStations.future = {
    build(kit) {
      const C = kit.C;
      const st = { view: "tank", task: "tank", mat: "graphene", la: -3, ready: 1, frame: 0, vt: 0, journey: -1, jt: 0, out: null, outT: 0, inT: 1, clock: 0, open: 0 };
      const flawA = () => Math.pow(10, st.la);
      const say = (o) => o[kit.ctx.lang()];
      const num = (v, d) => v.toLocaleString(kit.ctx.lang() === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d == null ? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2) : d });
      const size = (m) => (m >= 1 ? num(m, 1) + " m" : m >= 0.01 ? num(m * 100, 1) + " cm" : m >= 1e-3 ? num(m * 1000, 1) + " mm" : m >= 1e-6 ? num(m * 1e6, 1) + " µm" : m >= 1e-10 ? num(m * 1e9, 2) + " nm" : num(m * 1e12, 1) + " pm");
      const press = (s) => (s >= 1e9 ? num(s / 1e9, s >= 1e10 ? 0 : 1) + " GPa" : num(s / 1e6, 0) + " MPa");

      const scenes = {};
      const tall = () => root.innerHeight > root.innerWidth;
      const short = () => root.innerHeight < 500;                  // a phone held sideways
      let env = null, hall = null, model = null, gyr = null, crk = null;

      /* ---------- shared pieces ---------- */
      /* a quiet studio round the small worlds: a dim gradient with soft, far, out-of-focus light */
      const backU = { uT: { value: 0 }, uN: { value: K.noiseBlock() }, uA: { value: new V3(0.012, 0.018, 0.032) }, uB: { value: new V3(0.075, 0.045, 0.03) } };
      const backdrop = () => {
        const m = new T.Mesh(new T.SphereGeometry(600, 32, 16), K.mat({ side: T.BackSide, depthWrite: false, uniforms: backU,
          vertexShader: "out vec3 d; void main(){ d = position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = q.xyww; }",
          fragmentShader: `precision highp sampler3D; in vec3 d; out vec4 o; uniform sampler3D uN; uniform vec3 uA, uB; uniform float uT;
            void main(){ vec3 n = normalize(d); float h = n.y * .5 + .5; vec3 c = uA * (.35 + 1.1 * h * h);
              float key = pow(max(dot(n, normalize(vec3(-.6, .35, -.72))), 0.), 4.); c += uB * key * 1.4;
              float rim = pow(max(dot(n, normalize(vec3(.8, -.1, -.55))), 0.), 8.); c += vec3(.012, .03, .07) * rim * 2.;
              float a = texture(uN, n * 1.3 + vec3(0., uT * .002, 0.)).r, b = texture(uN, n * 3.1 + .37).r;
              c *= .7 + .6 * a; c += uB * smoothstep(.63, .82, b) * key * 1.2;
              o = vec4(c, 1.); }` }));
        m.frustumCulled = false; m.renderOrder = -20; return m;
      };
      const studio = (scene, o) => {
        o = o || {};
        const k = new T.DirectionalLight(new T.Color(1, 0.86, 0.68), o.key == null ? 1.7 : o.key); k.position.set(-3, 4, 5);
        const r = new T.DirectionalLight(new T.Color(0.45, 0.62, 1), o.rim == null ? 1.2 : o.rim); r.position.set(5, 1, -3);
        scene.add(backdrop(), k, r, new T.HemisphereLight(0x8c9bb8, 0x2a1c12, o.amb == null ? 0.35 : o.amb));
      };
      const std = (color, metal, rough, extra) => new T.MeshStandardMaterial(Object.assign({ color, metalness: metal, roughness: rough, envMap: env, envMapIntensity: 0.3 }, extra));

      /* ---------- level set to triangles (marching tetrahedra), used for the gyroid skin and the lattice core ---------- */
      function levelMesh(f, box, n, warp) {
        const pos = [], nrm = [], [x0, y0, z0, x1, y1, z1] = box, [nx, ny, nz] = n;
        const dx = (x1 - x0) / nx, dy = (y1 - y0) / ny, dz = (z1 - z0) / nz;
        const V = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)), at = (i, j, k) => i + (nx + 1) * (j + (ny + 1) * k);
        for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V[at(i, j, k)] = f(x0 + i * dx, y0 + j * dy, z0 + k * dz);
        const CUBE = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], TET = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
        const e = 1e-3, g = new V3();
        const put = (p) => {
          g.set(f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)).normalize();
          const q = warp ? warp(p) : p; pos.push(q[0], q[1], q[2]); nrm.push(g.x, g.y, g.z);
        };
        const P8 = [], F8 = [];
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          for (let c = 0; c < 8; c++) { const o = CUBE[c]; P8[c] = [x0 + (i + o[0]) * dx, y0 + (j + o[1]) * dy, z0 + (k + o[2]) * dz]; F8[c] = V[at(i + o[0], j + o[1], k + o[2])]; }
          for (const t of TET) {
            const inside = t.filter((c) => F8[c] > 0), out = t.filter((c) => F8[c] <= 0);
            if (!inside.length || !out.length) continue;
            const cut = (a, b) => { const s = F8[a] / (F8[a] - F8[b]); return [P8[a][0] + (P8[b][0] - P8[a][0]) * s, P8[a][1] + (P8[b][1] - P8[a][1]) * s, P8[a][2] + (P8[b][2] - P8[a][2]) * s]; };
            let q;
            if (inside.length === 1) q = [out.map((b) => cut(inside[0], b))];
            else if (out.length === 1) q = [inside.map((a) => cut(a, out[0]))];
            else { const [a, b] = inside, [c, d] = out, A = cut(a, c), B = cut(a, d), C2 = cut(b, d), D = cut(b, c); q = [[A, B, C2], [A, C2, D]]; }
            for (const tri of q) for (const p of tri) put(p);
          }
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(nrm, 3));
        return geo;
      }
      const gyrF = (s) => (x, y, z) => Math.sin(x * s) * Math.cos(y * s) + Math.sin(y * s) * Math.cos(z * s) + Math.sin(z * s) * Math.cos(x * s);

      /* ---------- 1. the hull in the hall ---------- */
      const PATCH = { phi: PI * 0.86, y: 2.3, w: 1.5, h: 1.7 };
      function buildTank() {
        const s = new T.Scene(), g = new T.Group(); s.add(g);
        const r = C.GEO.R + 0.05, arc = PATCH.w / r;
        const at = (u, v) => new V3(Math.sin(PATCH.phi + (u - 0.5) * arc) * r, PATCH.y + (v - 0.5) * PATCH.h, Math.cos(PATCH.phi + (u - 0.5) * arc) * r);
        const mat = new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.6, 0.45), toneMapped: false });
        const side = (a, b) => { const pts = []; for (let i = 0; i <= 12; i++) pts.push(at(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12)); g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.018, 6), mat)); };
        side([0, 0], [1, 0]); side([1, 0], [1, 1]); side([1, 1], [0, 1]); side([0, 1], [0, 0]);
        return { s, g, at };
      }

      /* ---------- 2. the wall that opens like a book ---------- */
      function buildLayers() {
        const s = new T.Scene(); studio(s, { key: 1.5, rim: 1.4, amb: 0.22 });
        const W = 2.3, H = 2.7, R = 5.2;
        const bend = (geo, dz) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = x / R, r = R + z + dz - R; p.setXYZ(i, Math.sin(a) * (R + r), p.getY(i), Math.cos(a) * (R + r) - R); } geo.computeVertexNormals(); return geo; };
        const slab = (t, mat) => new T.Mesh(bend(new T.BoxGeometry(W, H, t, 48, 4, 1), 0), mat);
        const weaveMat = (color, rough, n) => {
          const m = std(color, 0.55, rough);
          m.onBeforeCompile = (sh) => {
            sh.vertexShader = "varying vec3 vP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP = position;");
            sh.fragmentShader = "varying vec3 vP;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
              vec2 wc = vec2(vP.x + vP.y * .22, vP.y - vP.x * .22) * ${n.toFixed(1)}; vec2 wi = floor(wc), wf = fract(wc); float over = mod(wi.x + wi.y, 2.);
              float crown = over > .5 ? sin(wf.x * 3.14159) : sin(wf.y * 3.14159); float fil = .5 + .5 * sin((over > .5 ? wf.x : wf.y) * 62.);
              diffuseColor.rgb *= .35 + 1.15 * crown * (.85 + .3 * fil);`)
              .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness + .22 * (over > .5 ? 1. : -0.4);");
          };
          return m;
        };
        const items = [];
        const add = (key, obj, t) => { const hinge = new T.Group(), inner = new T.Group(); hinge.position.x = -W / 2; inner.position.x = W / 2; inner.add(obj); hinge.add(inner); s.add(hinge); items.push({ key, hinge, inner, obj, t }); return inner; };
        /* the liner: brushed metal with one weld */
        const liner = slab(0.035, std(0x9a978f, 1, 0.3));
        liner.material.onBeforeCompile = (sh) => {
          sh.vertexShader = "varying vec3 vP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP = position;");
          sh.fragmentShader = "varying vec3 vP;\n" + sh.fragmentShader.replace("#include <roughnessmap_fragment>", "float br = fract(sin(floor(vP.y * 420.) * 91.7) * 4375.5); float roughnessFactor = roughness + .18 * br - .06;");
        };
        const bead = new T.Mesh(bend(new T.BoxGeometry(W, 0.055, 0.014, 60, 1, 1), 0.02), std(0x8d8578, 1, 0.42));
        const lg = new T.Group(); lg.add(liner, bead);
        for (let i = 0; i < 90; i++) { const x = -W / 2 + W * (i + 0.5) / 90, a = x / R; const b = new T.Mesh(new T.SphereGeometry(0.016, 8, 6), std(0x97907f, 1, 0.38)); b.scale.set(1, 1.9, 0.5); b.position.set(Math.sin(a) * R, 0, Math.cos(a) * R - R + 0.02); lg.add(b); }
        add("liner", lg, 0.04);
        /* the core: a carbon lattice, its cells far larger than in truth so that they can be seen */
        const k = 2 * PI / 0.26, core = levelMesh((x, y, z) => gyrF(k)(x, y, z), [-W / 2, -H / 2, -0.07, W / 2, H / 2, 0.07], K.tier ? [88, 104, 6] : [60, 70, 4], (p) => { const a = p[0] / R; return [Math.sin(a) * (R + p[2]), p[1], Math.cos(a) * (R + p[2]) - R]; });
        add("core", new T.Mesh(core, std(0x2b3036, 0.65, 0.34, { side: T.DoubleSide })), 0.15);
        /* the wound fibre */
        add("wrap", slab(0.04, weaveMat(0x2a2620, 0.3, 17)), 0.05);
        /* felt */
        const felt = slab(0.06, std(0x8b8475, 0, 0.98, { envMapIntensity: 0.1 }));
        felt.material.onBeforeCompile = (sh) => {
          sh.uniforms.uN = backU.uN;
          sh.vertexShader = "varying vec3 vP;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP = position;");
          sh.fragmentShader = "precision highp sampler3D; uniform sampler3D uN; varying vec3 vP;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n float fa = texture(uN, vP * vec3(2.3, 9., 4.)).r, fb = texture(uN, vP * 11.).r; diffuseColor.rgb *= .45 + .7 * fa + .35 * fb;");
        };
        add("felt", felt, 0.07);
        /* the hot face: black hexagonal tiles, on pins */
        const tiles = new T.Group(), hex = new T.CylinderGeometry(0.162, 0.168, 0.075, 6).rotateX(PI / 2).rotateZ(PI / 6);
        const spots = [];
        for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = (i + (j & 1) * 0.5) * 0.291, y = j * 0.252; if (Math.abs(x) < W / 2 - 0.12 && Math.abs(y) < H / 2 - 0.13) spots.push([x, y]); }
        const tm = new T.InstancedMesh(hex, std(0x0d0c0d, 0.25, 0.42), spots.length), q = new T.Object3D(), rn = K.rng(4);
        spots.forEach(([x, y], i) => { const a = x / R; q.position.set(Math.sin(a) * R, y, Math.cos(a) * R - R); q.rotation.set((rn() - 0.5) * 0.03, a + (rn() - 0.5) * 0.03, 0); q.updateMatrix(); tm.setMatrixAt(i, q.matrix); tm.setColorAt(i, new T.Color().setScalar(0.75 + rn() * 0.6)); });
        tiles.add(tm, slab(0.012, std(0x3a302a, 0.1, 0.9, { envMapIntensity: 0.1 })));
        tm.position.z = 0.04;
        add("tile", tiles, 0.08);
        return { s, items, W, H };
      }

      /* ---------- 3. the weave: flat tows, each of thousands of filaments ---------- */
      function buildWeave() {
        const s = new T.Scene(); studio(s, { key: 1.1, rim: 1.0, amb: 0.15 });
        const N = K.tier ? 14 : 10, P_ = 0.34, seg = K.tier ? 140 : 80, around = 20;
        const fib = (color) => {
          const m = std(color, 0.7, 0.32, { envMapIntensity: 0.14 });
          m.onBeforeCompile = (sh) => {
            sh.uniforms.uN = backU.uN;
            sh.vertexShader = "varying vec2 vU;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vU = uv;");
            sh.fragmentShader = "precision highp sampler3D; uniform sampler3D uN; varying vec2 vU;\n" + sh.fragmentShader
              .replace("#include <color_fragment>", `#include <color_fragment>
                float f1 = texture(uN, vec3(vU.y * 3.1, vU.x * .09, .3)).r, f2 = texture(uN, vec3(vU.y * 9.7, vU.x * .23, .7)).r;
                float fil = f1 * .6 + f2 * .7; diffuseColor.rgb *= .25 + 1.5 * fil;`)
              .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(.14 + .5 * texture(uN, vec3(vU.y * 6.3, vU.x * .16, .1)).r, .1, .7);");
          };
          return m;
        };
        const mats = [fib(0x1b1e26), fib(0x231d18)];
        const span = N * P_;
        const tow = (along, idx) => {
          const pos = [], uv = [], ind = [], c = (idx - (N - 1) / 2) * P_;
          for (let i = 0; i <= seg; i++) {
            const t = i / seg * span - span / 2, ph = (t + span / 2) / P_ * PI + idx * PI + (along ? PI : 0);
            const z = 0.052 * Math.sin(ph - PI / 2), dz = 0.052 * Math.cos(ph - PI / 2) * PI / P_;
            const nl = Math.hypot(1, dz), tz = [-dz / nl, 1 / nl];
            for (let j = 0; j <= around; j++) {
              const a = j / around * 2 * PI, w = Math.cos(a) * P_ * 0.47, h = Math.sin(a) * 0.042;
              const x = t + tz[0] * h, y = c + w, zz = z + tz[1] * h;
              if (along) pos.push(x, y, zz); else pos.push(y, x, zz);
              uv.push(t, j / around);
              if (i < seg && j < around) { const k = i * (around + 1) + j, m = k + around + 1; if (along) ind.push(k, m, k + 1, m, m + 1, k + 1); else ind.push(k, k + 1, m, m, k + 1, m + 1); }
            }
          }
          const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.setIndex(ind); geo.computeVertexNormals();
          return new T.Mesh(geo, mats[along ? 0 : 1]);
        };
        const g = new T.Group(); for (let i = 0; i < N; i++) g.add(tow(true, i), tow(false, i));
        /* loose filaments that escaped the tows */
        const rn = K.rng(9), hair = std(0x50545e, 0.8, 0.3);
        for (let h = 0; h < (K.tier ? 46 : 20); h++) {
          const x = (rn() - 0.5) * span * 0.9, y = (rn() - 0.5) * span * 0.9, dir = rn() < 0.5 ? 0 : PI / 2, pts = [];
          const len = 0.3 + rn() * 0.9, lift = 0.06 + rn() * 0.1;
          for (let i = 0; i <= 6; i++) { const f = i / 6 - 0.5; pts.push(new V3(x + Math.cos(dir) * f * len + (rn() - 0.5) * 0.04, y + Math.sin(dir) * f * len + (rn() - 0.5) * 0.04, 0.085 + lift * (1 - 4 * f * f) * rn())); }
          g.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.0028, 4), hair));
        }
        g.rotation.x = -0.95; s.add(g);
        return { s, g };
      }

      /* ---------- impostors: soft atoms and bonds ---------- */
      const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
      /* a stick from a to b seen side on, lit like a soft cylinder; colour per end */
      function sticks(n, width, o) {
        o = o || {};
        const g = quad();
        const A = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3), B = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3), col = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
        g.setAttribute("aA", A); g.setAttribute("aB", B); g.setAttribute("aC", col); g.instanceCount = n;
        const m = K.mat({ uniforms: { uW: { value: width }, uFog: { value: new T.Vector2(o.near || 0, o.far || 100) } },
          vertexShader: `in vec3 aA, aB, aC; uniform float uW; out vec3 c; out float s, depth;
            void main(){ vec4 a = modelViewMatrix * vec4(aA, 1.), b = modelViewMatrix * vec4(aB, 1.); float sc = length(modelMatrix[0].xyz);
              vec3 d = b.xyz - a.xyz; vec3 side = normalize(cross(d, (a.xyz + b.xyz) * .5)); float t = position.x * .5 + .5;
              vec4 p = mix(a, b, t); p.xyz += side * position.y * uW * sc; c = aC; s = position.y; depth = -p.z; gl_Position = projectionMatrix * p; }`,
          fragmentShader: `in vec3 c; in float s, depth; out vec4 o; uniform vec2 uFog;
            void main(){ float n = sqrt(max(1. - s * s, 0.)); float lit = .2 + .8 * n * n + .35 * pow(max(n * .8 - s * .45, 0.), 10.);
              float f = 1. - .82 * smoothstep(uFog.x, uFog.y, depth); o = vec4(c * lit * f, 1.); }` });
        const mesh = new T.Mesh(g, m); mesh.frustumCulled = false;
        return { mesh, A, B, col, m };
      }
      /* a soft ball of electron density: a faint shell and a small bright core, added over what is behind */
      function clouds(n, o) {
        o = o || {};
        const g = quad();
        const at = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3), col = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
        g.setAttribute("aP", at); g.setAttribute("aC", col); g.instanceCount = n;
        const m = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uK: { value: o.k || 1 }, uT: { value: 0 }, uShake: { value: o.shake || 0 }, uFog: { value: new T.Vector2(o.near || 0, o.far || 100) }, uCore: { value: o.core == null ? 1 : o.core } },
          vertexShader: `in vec3 aP; in vec4 aC; uniform float uT, uShake; out vec4 c; out vec2 v; out float depth;
            void main(){ vec3 p = aP; float h = dot(aP, vec3(12.9898, 78.233, 37.719)); p += uShake * vec3(sin(uT * 9.1 + h), sin(uT * 11.3 + h * 1.7), sin(uT * 10.2 + h * 2.3));
              vec4 q = modelViewMatrix * vec4(p, 1.); float r = aC.a * length(modelMatrix[0].xyz); q.xy += position.xy * r; v = position.xy; c = aC; depth = -q.z; gl_Position = projectionMatrix * q; }`,
          fragmentShader: `in vec4 c; in vec2 v; in float depth; out vec4 o; uniform float uK, uCore; uniform vec2 uFog;
            void main(){ float r2 = dot(v, v); if (r2 > 1.) discard; float R = sqrt(r2);
              /* what a ray gathers through a thin shell of radius .62 and a dense core */
              float shell = exp(-pow((R - .6) / .17, 2.)) * .55 + .3 * smoothstep(.62, .2, R) * sqrt(max(.4 - r2, 0.));
              float halo = exp(-r2 * 5.) * .22; float core = exp(-r2 * 70.) * 2.4 * uCore + exp(-r2 * 16.) * .45 * uCore;
              float f = 1. - .8 * smoothstep(uFog.x, uFog.y, depth);
              o = vec4(c.rgb * (shell + halo + core) * uK * f * (1. - smoothstep(.85, 1., R)), 1.); }` });
        const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3;
        return { mesh, at, col, m };
      }

      /* ---------- 4. the gyroid of graphene ---------- */
      function buildGyroid() {
        const s = new T.Scene(); studio(s, { amb: 0.2 });
        const g = new T.Group(); s.add(g);
        const n = gyr.n, Ld = gyr.L, cells = K.tier ? [2, 2, 2] : [2, 2, 1], nc = cells[0] * cells[1] * cells[2];
        const unit = 2.3 / Ld;                                        // one cell is 2.3 units wide
        const sb = sticks(gyr.bonds * nc, 0.0075, { near: 7, far: 12.2 }), sa = clouds(n * nc, { k: 0.27, core: 0.7, near: 7, far: 12.2, shake: 0.0022 });
        const off = [-cells[0] / 2, -cells[1] / 2, -cells[2] / 2], p = new V3(), q = new V3(), light = new V3(-0.5, 0.65, 0.6).normalize();
        let bi = 0, ai = 0;
        for (let cz = 0; cz < cells[2]; cz++) for (let cy = 0; cy < cells[1]; cy++) for (let cx = 0; cx < cells[0]; cx++) {
          const base = [cx + off[0], cy + off[1], cz + off[2]];
          const atom = (i, img, out) => out.set((gyr.pos[i * 3] + (img ? img[0] : 0) + base[0]) * 2.3, (gyr.pos[i * 3 + 1] + (img ? img[1] : 0) + base[1]) * 2.3, (gyr.pos[i * 3 + 2] + (img ? img[2] : 0) + base[2]) * 2.3);
          const tint = (i) => {
            const nx = gyr.nrm[i * 3], ny = gyr.nrm[i * 3 + 1], nz = gyr.nrm[i * 3 + 2], l = Math.abs(nx * light.x + ny * light.y + nz * light.z);
            const warm = Math.max(0, nx * 0.6 + ny * 0.5 + nz * 0.62);
            return [0.07 + 0.55 * l * l + 0.25 * warm * warm, 0.1 + 0.42 * l * l + 0.08 * warm, 0.17 + 0.45 * l * l];
          };
          for (let i = 0; i < n; i++) { atom(i, null, p); sa.at.setXYZ(ai, p.x, p.y, p.z); const c = tint(i); sa.col.setXYZW(ai, c[0] * 0.8, c[1] * 0.85, c[2], 0.038); ai++; }
          for (let b = 0; b < gyr.bonds; b++) {
            const i = gyr.bond[b * 2], j = gyr.bond[b * 2 + 1];
            atom(i, null, p); atom(j, [gyr.image[b * 3], gyr.image[b * 3 + 1], gyr.image[b * 3 + 2]], q);
            sb.A.setXYZ(bi, p.x, p.y, p.z); sb.B.setXYZ(bi, q.x, q.y, q.z); const c = tint(i); sb.col.setXYZ(bi, c[0], c[1], c[2]); bi++;
          }
        }
        g.add(sb.mesh, sa.mesh);
        /* the faint density of the sheet itself */
        const k = 2 * PI / 2.3, box = [-cells[0] * 1.15, -cells[1] * 1.15, -cells[2] * 1.15, cells[0] * 1.15, cells[1] * 1.15, cells[2] * 1.15];
        const skin = new T.Mesh(levelMesh(gyrF(k), box, cells.map((c) => c * (K.tier ? 22 : 16))), K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: {},
          vertexShader: "out vec3 n, e; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -q.xyz; gl_Position = projectionMatrix * q; }",
          fragmentShader: "in vec3 n, e; out vec4 o; void main(){ float f = 1. - abs(dot(normalize(n), normalize(e))); o = vec4(vec3(.012, .03, .06) * (.12 + 1.3 * f * f * f), 1.); }" }));
        g.add(skin);
        return { s, g, unit, atoms: n * nc, fog: [[sa.m, sb.m], -2, 3] };
      }

      /* ---------- 5. the hexagons and their electrons ---------- */
      /* the density of one repeating block of the flat sheet (2.46 x 4.26 angstrom, four atoms), worked out once:
         r atomic cores, g the bonds, b the pi clouds above and below */
      function densityCell() {
        const D = 1.42, W = D * Math.sqrt(3), H = 3 * D, Z = 1.5, nx = 32, ny = 56, nz = 40;
        const atoms = [[0, 0], [0, D], [W / 2, 1.5 * D], [W / 2, 2.5 * D]], bonds = [], wrap = (d, p) => d - p * Math.round(d / p);
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
          const dx = wrap(atoms[j][0] - atoms[i][0], W), dy = wrap(atoms[j][1] - atoms[i][1], H);
          for (const ex of Math.abs(Math.abs(dx) - W / 2) < 1e-6 ? [dx, -dx] : [dx]) if (Math.abs(Math.hypot(ex, dy) - D) < 0.01) bonds.push([atoms[i][0] + ex / 2, atoms[i][1] + dy / 2, ex / D, dy / D]);
        }
        const data = new Uint8Array(nx * ny * nz * 4);
        for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const x = (i + 0.5) / nx * W, y = (j + 0.5) / ny * H, z = (k + 0.5) / nz * 2 * Z - Z, o = 4 * (i + nx * (j + ny * k));
          let core = 0, bond = 0, pi = 0;
          for (const [ax, ay] of atoms) { const dx = wrap(x - ax, W), dy = wrap(y - ay, H), d2 = dx * dx + dy * dy + z * z; core += Math.exp(-d2 / 0.045) + 0.1 * Math.exp(-d2 / 0.3); pi += (z / 0.62) ** 2 * Math.exp(-d2 / 0.42); }
          for (const [mx, my, tx, ty] of bonds) { const dx = wrap(x - mx, W), dy = wrap(y - my, H), al = dx * tx + dy * ty, ac = dx * dx + dy * dy + z * z - al * al; bond += Math.exp(-al * al / 0.2 - ac / 0.085); }
          data[o] = Math.min(255, core * 230); data[o + 1] = Math.min(255, bond * 230); data[o + 2] = Math.min(255, pi * 500); data[o + 3] = 255;
        }
        const t = new T.Data3DTexture(data, nx, ny, nz);
        t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
        return { t, size: new V3(W, H, 2 * Z), bonds: bonds.length };
      }
      function buildAtoms() {
        const s = new T.Scene(); studio(s, { amb: 0.1 });
        /* units: angstrom. A round patch of the sheet; the shader reads the density and warps it for the thermal motion */
        const cell = densityCell();
        const u = { uT: { value: 0 }, uCam: { value: new V3() }, uSteps: { value: K.tier ? 56 : 32 }, uJit: { value: 0 }, uShake: { value: 0.055 }, uD: { value: cell.t }, uS: { value: cell.size } };
        const m = K.mat({ transparent: true, depthWrite: false, side: T.BackSide, uniforms: u, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
          vertexShader: "out vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
          fragmentShader: `precision highp float; precision highp sampler3D; in vec3 p; out vec4 o; uniform sampler3D uD; uniform vec3 uCam, uS; uniform float uT, uJit, uShake; uniform int uSteps;
            void main(){
              vec3 rd = normalize(p - uCam);
              float t0 = (1.4 - uCam.z) / rd.z, t1 = (-1.4 - uCam.z) / rd.z; float a = max(0., min(t0, t1)), b = max(t0, t1);
              float dt = min((b - a) / float(uSteps), .5); float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uJit);
              vec3 col = vec3(0.); float tr = 1.;
              for (int i = 0; i < uSteps; i++) {
                float t = a + (float(i) + j) * dt; if (t > b) break; vec3 x = uCam + rd * t; float R = length(x.xy); if (R > 9.6) continue;
                float fade = smoothstep(9.6, 5.5, R);
                vec3 w = x;
                w.xy += uShake * vec2(sin(x.y * 2.1 + uT * 3.1) + sin(x.x * 1.3 - uT * 1.7), sin(x.x * 1.9 - uT * 2.6) + sin(x.y * 1.1 + uT * 3.7)) * .5;
                w.z -= uShake * 1.6 * sin(x.x * .55 + uT * 1.3) * sin(x.y * .47 - uT * 1.1) + .06 * sin(x.x * .31 + x.y * .22);
                if (abs(w.z) > .5 * uS.z) continue;
                vec3 r = texture(uD, w / uS + vec3(0., 0., .5)).rgb * vec3(1.11, 1.11, .51);
                /* shells: the light gathers where the density crosses a level, like thin glass skins */
                float all = r.x * .5 + r.y * .55 + r.z * .9;
                float sh = exp(-pow((all - .24) / .055, 2.)), in1 = exp(-pow((all - .62) / .09, 2.));
                vec3 e = vec3(.02, .09, .25) * r.z * 1.3 + vec3(1.3, .48, .12) * r.y * r.y * 1.9 + vec3(.07, .24, .55) * sh * 1.5 + vec3(.9, .5, .25) * in1 * .8 + vec3(5., 3.6, 2.4) * r.x * r.x * r.x;
                float k = (sh * .7 + in1 * .8 + r.y * .5 + r.x * 1.2) * fade;
                col += tr * e * fade * dt * 1.05; tr *= exp(-k * dt * 1.6); if (tr < .02) break; }
              o = vec4(col, 1. - tr); }` });
        const box = new T.Mesh(new T.BoxGeometry(20, 20, 2.8), m); box.frustumCulled = false;
        const inv = new T.Matrix4();
        box.onBeforeRender = (r, sc, cam) => { u.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv.copy(box.matrixWorld).invert()); u.uJit.value = K.jitter(); };
        const g = new T.Group(); g.add(box); g.scale.setScalar(0.34); g.rotation.x = -0.78; s.add(g);
        return { s, g, u, bonds: cell.bonds };
      }

      /* ---------- 6. the crystal of titanium gold, and what it is mistaken for ---------- */
      function buildCrystal() {
        const s = new T.Scene(); studio(s, { amb: 0.25 });
        const g = new T.Group(); s.add(g);
        const N = 2, a = 1.15, at = [];
        for (const [list, gold] of [[P.CELL_AU, true], [P.CELL_TI, false]]) for (const q of list)
          for (let i = -1; i <= N; i++) for (let j = -1; j <= N; j++) for (let k = -1; k <= N; k++) {
            const x = q[0] + i, y = q[1] + j, z = q[2] + k;
            if (x < -0.01 || y < -0.01 || z < -0.01 || x > N + 0.01 || y > N + 0.01 || z > N + 0.01) continue;
            at.push([(x - N / 2) * a, (y - N / 2) * a, (z - N / 2) * a, gold]);
          }
        /* metallic radius about 1.45 angstrom for both, on a cell of 5.1 */
        const rad = a * 1.45 / 5.097;
        const core = new T.InstancedMesh(new T.IcosahedronGeometry(1, 3), std(0xffffff, 1, 0.28), at.length), o = new T.Object3D(), col = new T.Color();
        const sh = clouds(at.length, { k: 0.2, core: 0.1, shake: 0.008, near: 4.5, far: 9 });
        at.forEach(([x, y, z, gold], i) => {
          o.position.set(x, y, z); o.scale.setScalar(rad * (gold ? 0.55 : 0.4)); o.updateMatrix(); core.setMatrixAt(i, o.matrix);
          core.setColorAt(i, col.setRGB(...(gold ? [1.0, 0.66, 0.2] : [0.36, 0.38, 0.45])));
          sh.at.setXYZ(i, x, y, z); sh.col.setXYZW(i, ...(gold ? [0.95, 0.55, 0.14] : [0.17, 0.28, 0.55]), rad * 1.55);
        });
        g.add(core, sh.mesh);
        /* the chains of titanium, half an edge apart, along the three axes */
        const links = [];
        for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) if (!at[i][3] && !at[j][3]) { const d = Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1], at[i][2] - at[j][2]); if (Math.abs(d - a / 2) < 0.01) links.push([i, j]); }
        const sb = sticks(links.length, 0.018, { near: 4.5, far: 9 });
        links.forEach(([i, j], k) => { sb.A.setXYZ(k, ...at[i].slice(0, 3)); sb.B.setXYZ(k, ...at[j].slice(0, 3)); sb.col.setXYZ(k, 0.24, 0.34, 0.55); });
        g.add(sb.mesh);
        const edges = [], h = a * N / 2;
        for (const u of [-h, 0, h]) for (const v of [-h, 0, h]) edges.push([[-h, u, v], [h, u, v]], [[u, -h, v], [u, h, v]], [[u, v, -h], [u, v, h]]);
        const eb = sticks(edges.length, 0.0035);
        edges.forEach(([p, q], k) => { eb.A.setXYZ(k, ...p); eb.B.setXYZ(k, ...q); eb.col.setXYZ(k, 0.11, 0.13, 0.17); });
        g.add(eb.mesh);
        /* two things on a slab: a bead of Ti3Au, which is grey, and a drill in a gold-coloured coat of TiN */
        const things = new T.Group(); s.add(things);
        const table = new T.Mesh(new T.BoxGeometry(2.5, 0.12, 1.1), std(0x15161a, 0.7, 0.3)); table.position.y = -0.3;
        const bead = new T.Mesh(new T.SphereGeometry(0.34, 48, 32), std(0x8d8a86, 1, 0.2)); bead.scale.set(1.15, 0.55, 1); bead.position.set(-0.62, -0.05, 0);
        const drill = new T.Group(); drill.position.set(0.55, -0.11, 0.05); drill.rotation.y = -0.35;
        const gold = std(0xd7a640, 1, 0.24);
        const twist = new T.CylinderGeometry(0.13, 0.13, 1.0, 64, 90, false); twist.rotateZ(PI / 2);
        const pa = twist.attributes.position;
        for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), ph = Math.atan2(y, z) + x * 10, r = Math.hypot(y, z), groove = 1 - 0.34 * Math.pow(Math.abs(Math.sin(ph)), 8), tip = x > 0.38 ? Math.max(0.02, (0.5 - x) / 0.12) : 1; if (r > 0.01) pa.setXYZ(i, x, y * groove * tip, z * groove * tip); }
        twist.computeVertexNormals();
        const shank = new T.Mesh(new T.CylinderGeometry(0.135, 0.135, 0.35, 48).rotateZ(PI / 2), std(0x77797d, 1, 0.3)); shank.position.x = -0.67;
        drill.add(new T.Mesh(twist, gold), shank);
        things.add(table, bead, drill);
        return { s, g, things, atoms: at.length, fog: [[sh.m, sb.m], -1.6, 3] };
      }

      /* ---------- 7. two cracks ---------- */
      function buildCrack() {
        const s = new T.Scene(); studio(s, { amb: 0.2 });
        const make = (key) => {
          const d = crk[key], g = new T.Group(); s.add(g);
          const unit = 2.5 / d.W;                                  // graphene in nm, the model crystal in its spacing
          const atoms = clouds(d.n, { k: key === "g" ? 0.22 : 0.6, core: key === "g" ? 0.9 : 0.5 });
          const bonds = key === "g" ? sticks(d.bond.length / 2, 0.0042) : null;
          if (bonds) g.add(bonds.mesh);
          g.add(atoms.mesh);
          return { key, d, g, unit, atoms, bonds, xy: new Float32Array(d.n * 2), shown: -1 };
        };
        return { s, parts: [make("g"), make("m")] };
      }
      function crackFrame(part, f) {
        const d = part.d, fi = Math.max(0, Math.min(d.frames - 1, Math.round(f)));
        if (part.shown === fi) return;
        part.shown = fi;
        const q = d.q, xy = part.xy, o = fi * d.n * 2, u = part.unit * d.span / 32000;
        for (let i = 0; i < d.n * 2; i++) xy[i] = q[o + i] * u;
        const r = part.key === "g" ? 0.019 : 0.024;
        for (let i = 0; i < d.n; i++) {
          part.atoms.at.setXYZ(i, xy[i * 2], xy[i * 2 + 1], 0);
          if (part.key === "m") {
            /* the rows held by the grips have lost neighbours only because they are the edge of the model */
            const y0 = q[i * 2 + 1] * d.span / 32000, lost = Math.abs(y0) > d.H / 2 - 2.6 ? 0 : d.lost[fi * d.n + i];
            const c = lost === 0 ? [0.11, 0.14, 0.19] : lost === 1 ? [0.95, 0.5, 0.1] : lost === 2 ? [1.1, 0.24, 0.06] : [1.4, 0.12, 0.08];
            part.atoms.col.setXYZW(i, c[0], c[1], c[2], r * (lost ? 1.25 : 1));
          } else part.atoms.col.setXYZW(i, 0.16, 0.2, 0.28, r);
        }
        part.atoms.at.needsUpdate = true; part.atoms.col.needsUpdate = true;
        if (part.bonds) {
          const b = part.bonds, L0 = 0.142 * part.unit;
          for (let k = 0; k < d.bond.length / 2; k++) {
            const i = d.bond[k * 2], j = d.bond[k * 2 + 1], dx = xy[j * 2] - xy[i * 2], dy = xy[j * 2 + 1] - xy[i * 2 + 1], len = Math.hypot(dx, dy), e = len / L0 - 1;
            const broken = e > 0.3;
            b.A.setXYZ(k, xy[i * 2], xy[i * 2 + 1], 0); b.B.setXYZ(k, broken ? xy[i * 2] : xy[j * 2], broken ? xy[i * 2 + 1] : xy[j * 2 + 1], 0);
            const h = Math.max(0, Math.min(1, e / 0.17));
            b.col.setXYZ(k, 0.1 + 2.2 * Math.pow(h, 1.6), 0.16 + 0.55 * Math.pow(h, 2.6), 0.32 - 0.22 * h);
          }
          b.A.needsUpdate = b.B.needsUpdate = b.col.needsUpdate = true;
        }
      }

      /* ---------- 8. the chart, and the veil of the cuts ---------- */
      const cv = document.createElement("canvas"), g2 = cv.getContext("2d");
      const tex = new T.CanvasTexture(cv); tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false;
      const chartU = { uPic: { value: tex }, uRect: { value: new T.Vector4(0, 0, 1, 1) }, uAsp: { value: 1 } };
      const chart = new T.Mesh(new T.PlaneGeometry(2, 2), K.mat({ depthTest: false, depthWrite: false, transparent: true, uniforms: chartU,
        vertexShader: "uniform vec4 uRect; out vec2 v, q; void main(){ v = position.xy * .5 + .5; q = uRect.xy + position.xy * uRect.zw; gl_Position = vec4(q, 0., 1.); }",
        /* the camera tones the picture like film; the chart is drawn so that it comes out as it was painted */
        fragmentShader: `in vec2 v, q; out vec4 o; uniform sampler2D uPic; uniform float uAsp;
          void main(){ vec4 s = texture(uPic, v); vec3 y = min(pow(s.rgb, vec3(2.2)), vec3(.96));
            vec3 a = 2.51 - 2.43 * y, b = .03 - .59 * y, c = -.14 * y; vec3 x = (-b + sqrt(b * b - 4. * a * c)) / (2. * a);
            vec2 w = q * .5 * vec2(min(uAsp, 1.5), 1.); float vig = 1. - .30 * smoothstep(.25, .95, length(w));
            o = vec4(x / (.82 * vig), s.a); }` }));
      chart.frustumCulled = false; chart.renderOrder = 10; chart.visible = false;
      const veil = new T.Mesh(new T.PlaneGeometry(2, 2), K.mat({ depthTest: false, depthWrite: false, transparent: true, uniforms: { uA: { value: 0 } },
        vertexShader: "void main(){ gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "out vec4 o; uniform float uA; void main(){ o = vec4(.004, .003, .004, uA); }" }));
      veil.frustumCulled = false; veil.renderOrder = 20;
      const front = new T.Scene(); front.add(chart, veil);

      const box = (id) => { const e = document.getElementById(id); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? r : null; };
      /* the part of the screen that is free for the chart */
      function freeRect() {
        const w = root.innerWidth, h = root.innerHeight, p = box("panel"), cap = box("narration");
        let x0 = 8, y0 = 54, x1 = w - 8, y1 = h - 8;
        if (p) { if (tall()) y1 = Math.min(y1, p.top - 6); else x1 = Math.min(x1, p.left - 8); }
        if (cap) y1 = Math.min(y1, cap.top - 4);
        if (h < 500) y0 = 56;
        return { x: x0, y: y0, w: Math.max(200, x1 - x0), h: Math.max(160, y1 - y0) };
      }
      let drawnChart = "";
      function drawChart(r) {
        const dpr = Math.min(2, root.devicePixelRatio || 1) * (K.tier ? 1.25 : 1), W = Math.round(r.w * dpr), H = Math.round(r.h * dpr);
        const key = [W, H, kit.ctx.lang(), st.mat, st.la, st.ready].join("|");
        if (key === drawnChart) return;
        drawnChart = key;
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; tex.dispose(); }
        g2.setTransform(dpr, 0, 0, dpr, 0, 0); g2.clearRect(0, 0, r.w, r.h);
        const w = r.w, h = r.h, small = w < 520;
        g2.fillStyle = "rgba(9,12,19,.93)"; g2.beginPath(); g2.roundRect ? g2.roundRect(0, 0, w, h, 12) : g2.rect(0, 0, w, h); g2.fill();
        const short = h < 290;
        const L0 = 40, R0 = small ? 74 : 112, T0 = short ? 24 : 46, B0 = short ? 22 : 34, pw = w - L0 - R0, ph = h - T0 - B0;
        const X = (la) => L0 + (la + 9) / 7 * pw, Y = (s) => T0 + ph - (Math.log10(s) - 1) / (Math.log10(2e11) - 1) * ph;   // 10 MPa .. 200 GPa
        g2.textBaseline = "alphabetic";
        g2.fillStyle = "#ffe8b5"; g2.font = "600 " + (small ? 13 : 15) + "px system-ui, sans-serif"; g2.textAlign = "left";
        g2.fillText(say(L("Sức bền còn lại khi có vết nứt", "Strength left when there is a crack")), 10, short ? 16 : 20);
        g2.font = "11.5px system-ui, sans-serif"; g2.fillStyle = "#93a3bd";
        if (!short) g2.fillText(say(L("kéo, MPa (thang log)", "tension, MPa (log scale)")), 10, 37);
        g2.lineWidth = 1;
        for (const [s, t] of [[1e7, "10"], [1e8, "100"], [1e9, "1000"], [1e10, "10 000"], [1e11, "100 000"]]) {
          g2.strokeStyle = "rgba(150,170,205,.16)"; g2.beginPath(); g2.moveTo(L0, Y(s)); g2.lineTo(L0 + pw, Y(s)); g2.stroke();
          g2.fillStyle = "#93a3bd"; g2.textAlign = "right"; g2.fillText(t === "10 000" ? "10k" : t === "100 000" ? "100k" : t, L0 - 5, Y(s) + 4);
        }
        for (const [la, t] of [[-9, "1 nm"], [-7, "100 nm"], [-5, "10 µm"], [-3, "1 mm"], [-2, "1 cm"]]) {
          g2.strokeStyle = "rgba(150,170,205,.16)"; g2.beginPath(); g2.moveTo(X(la), T0); g2.lineTo(X(la), T0 + ph); g2.stroke();
          g2.fillStyle = "#93a3bd"; g2.textAlign = la === -9 ? "left" : "center"; g2.fillText(t, X(la), T0 + ph + 14);
        }
        g2.textAlign = "center"; g2.fillStyle = "#c6d2e6"; if (!short) g2.fillText(say(L("cỡ vết nứt (a)", "size of the crack (a)")), L0 + pw / 2, h - 6);
        const ids = CHART_IDS.filter((id) => P.material(id).ready >= st.ready || id === st.mat);
        if (!ids.includes(st.mat) && st.mat !== "pasta") ids.push(st.mat);
        g2.save(); g2.beginPath(); g2.rect(L0, T0 - 2, pw, ph + 4); g2.clip();
        const curve = (m) => { g2.beginPath(); for (let i = 0; i <= 140; i++) { const la = -9 + i * 0.05, x = X(la), y = Y(Math.max(1e6, P.strength(m, Math.pow(10, la)))); if (i) g2.lineTo(x, y); else g2.moveTo(x, y); } g2.stroke(); };
        for (const id of ids) if (id !== st.mat) { g2.strokeStyle = COL[id] + (id === "steel" || id === "graphene" ? "cc" : "66"); g2.lineWidth = id === "steel" || id === "graphene" ? 2.2 : 1.4; curve(P.material(id)); }
        const m = P.material(st.mat);
        if (st.mat !== "pasta") {
          g2.setLineDash([2, 4]); g2.strokeStyle = COL[st.mat]; g2.lineWidth = 1.5; g2.beginPath(); g2.moveTo(L0, Y(m.bond)); g2.lineTo(L0 + pw, Y(m.bond)); g2.stroke();
          g2.setLineDash([7, 5]); g2.beginPath(); g2.moveTo(L0, Y(m.s)); g2.lineTo(L0 + pw, Y(m.s)); g2.stroke(); g2.setLineDash([]);
          g2.lineWidth = 3.6; curve(m);
          g2.fillStyle = COL[st.mat]; g2.textAlign = "left"; g2.font = "600 11.5px system-ui, sans-serif";
          const by = Y(m.bond), under = by < T0 + 14;
          g2.fillText(say(L("liên kết", "bonds")) + " " + press(m.bond), L0 + 6, under ? by + 13 : by - 4);
          if (m.s < m.bond * 0.7) g2.fillText(say(L("mẫu đã thử ", "tested piece ")) + size(m.big), L0 + 6, under && Y(m.s) - by < 30 ? Y(m.s) + 13 : Y(m.s) - 4);
        }
        /* the cursor */
        g2.strokeStyle = "rgba(255,255,255,.75)"; g2.lineWidth = 1; g2.beginPath(); g2.moveTo(X(st.la), T0); g2.lineTo(X(st.la), T0 + ph); g2.stroke();
        g2.restore();
        /* names at the right end of the lines, pushed apart */
        const ends = ids.filter((id) => id !== "pasta").map((id) => ({ id, y: Y(Math.max(1e7, P.strength(P.material(id), 0.01))), v: P.strength(P.material(id), flawA()) }));
        ends.sort((a, b) => a.y - b.y);
        const gap = 12.5;
        for (let i = 1; i < ends.length; i++) if (ends[i].y < ends[i - 1].y + gap) ends[i].y = ends[i - 1].y + gap;
        const over = ends.length ? ends[ends.length - 1].y - (T0 + ph + 2) : 0;
        if (over > 0) for (let i = ends.length - 1; i >= 0; i--) { const top = i === ends.length - 1 ? T0 + ph + 2 : ends[i + 1].y - gap; ends[i].y = Math.min(ends[i].y, top); }
        g2.textAlign = "left";
        for (const e of ends) {
          g2.font = (e.id === st.mat ? "700 " : "500 ") + "11px system-ui, sans-serif"; g2.fillStyle = COL[e.id];
          g2.fillText(say(SHORT[e.id]), L0 + pw + 5, e.y + 4, R0 - 7);
          g2.beginPath(); g2.arc(X(st.la), Y(Math.max(1e7, e.v)), e.id === st.mat ? 4.5 : 2.5, 0, 7); g2.fill();
        }
        g2.font = "700 " + (small ? 12 : 13) + "px system-ui, sans-serif"; g2.textAlign = X(st.la) > L0 + pw * 0.55 ? "right" : "left"; g2.fillStyle = "#fff";
        const vx = X(st.la) + (g2.textAlign === "right" ? -7 : 7);
        g2.fillText("a = " + size(flawA()) + (st.mat !== "pasta" ? " · " + press(P.strength(m, flawA())) : ""), vx, T0 + ph - 8);
        /* the fourth ceiling, far off the paper */
        g2.textAlign = "right"; g2.font = "500 11px system-ui, sans-serif"; g2.fillStyle = COL.pasta;
        g2.fillText("↑ " + say(L("mì hạt nhân: thêm 17 bậc nữa", "nuclear pasta: 17 decades higher")), w - 8, T0 - 6);
        tex.needsUpdate = true;
      }

      /* ---------- loading ---------- */
      async function unpack(file) {
        let buf = (await kit.bin(file)).slice(0);
        const b = new Uint8Array(buf);
        if (b[0] === 31 && b[1] === 139) buf = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        const len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), at = 4 + len;
        const CT = { int8: Int8Array, uint8: Uint8Array, int16: Int16Array, uint16: Uint16Array };
        const get = (k) => { const [off, n, type] = head[k]; return new CT[type](buf.slice(at + off, at + off + n * CT[type].BYTES_PER_ELEMENT)); };
        return { head, get };
      }
      async function data() {
        const [g, c] = await Promise.all([unpack("future_gyroid.bin"), unpack("future_crack.bin")]);
        const pos = Float32Array.from(g.get("pos"), (v) => v / 65535), nrm = Float32Array.from(g.get("nrm"), (v) => v / 127);
        gyr = { n: g.head.n, bonds: g.head.bonds, L: g.head.L, stats: g.head.stats, pos, nrm, bond: g.get("bond"), image: g.get("image") };
        const part = (k) => {
          const h = c.head[k], q = c.get(k + "Pos");
          for (let f = 1; f < h.frames; f++) for (let i = 0, o = f * h.n * 2, p = o - h.n * 2; i < h.n * 2; i++) q[o + i] = (q[o + i] + q[p + i]) | 0;
          return Object.assign({ q }, h);
        };
        crk = { g: part("g"), m: part("m"), griffith: c.head.griffith };
        crk.g.bond = c.get("gBond"); crk.m.lost = c.get("mLost");
      }
      const ready = Promise.all([kit.hall(), kit.model(), data()]).then(([h, mo]) => {
        hall = h; model = mo; env = h.env;
        scenes.tank = buildTank();
      });
      const builders = { layers: buildLayers, weave: buildWeave, gyroid: buildGyroid, atoms: buildAtoms, crystal: buildCrystal, crack: buildCrack };
      const scene = (v) => {
        const k = v === "chart" ? "weave" : v;                     // the chart hangs before the weave, dimmed
        return scenes[k] || (scenes[k] = builders[k]());
      };

      /* ---------- changing the view ---------- */
      function go(v, fromJourney) {
        if (!fromJourney) st.journey = -1;
        if (v === st.view || v === st.out) return;
        st.out = v; st.outT = 0;
      }
      function arrive(v) {
        st.view = v; st.out = null; st.inT = 0; st.vt = 0; st.open = 0; drawnChart = "";
        if (v === "layers") st.open = 0;
        kit.ctx.cut();
        kit.ctx.refresh();
      }

      const labels = [], tags = Array.from({ length: 7 }, () => new V3());
      const tag = (i, obj, x, y, z, text) => { tags[i].set(x, y, z); if (obj) tags[i].applyMatrix4(obj.matrixWorld); labels.push([tags[i], 0, text]); };
      let lastPanelShape = "";

      const S = {
        ready, get back() { return S.cur || empty; }, front, labels, expo: 1.0, bloom: 0.06, cur: null,
        dof: { focus: 5, range: 0.6, amount: 0.012 }, grade: { lift: [0.003, 0.004, 0.01], gain: [1.02, 1, 0.99], sat: 1.04 },
        state: st,
        enter() {
          const t = scenes.tank; if (t) { t.s.add(hall.group, model.group); model.explode(0); model.cut(0); model.fill(0, 0); model.glow(0, 0); model.setMaterial("steel"); hall.dim(0.6); }
          drawnChart = "";
        },
        leave() { st.journey = -1; },
        frame(dt, t, view, cam) {
          st.clock += calm.matches ? 0 : dt; st.vt += dt; backU.uT.value = st.clock;
          /* the cut to the next view: the eye dives into the old one while it darkens */
          let dive = 1, dark = 0;
          if (st.out) { st.outT += dt / (calm.matches ? 0.25 : 0.55); const e = Math.min(1, st.outT); dive = 1 - 0.55 * e * e; dark = e * e; if (st.outT >= 1) arrive(st.out); }
          if (!st.out && st.inT < 1) { st.inT = Math.min(1, st.inT + dt / (calm.matches ? 0.25 : 0.9)); const e = 1 - st.inT; dive = 1 + 0.55 * e * e * e; dark = e * e; }
          if (st.journey >= 0 && !st.out) { st.jt += dt; if (st.jt > 4.2) { st.jt = 0; st.journey++; if (st.journey >= JOURNEY.length) st.journey = -1; else go(JOURNEY[st.journey], true); } }
          const v = st.view, sc = scene(v), tl = tall(), drift = calm.matches ? 0 : 1;
          S.bloom = v === "crack" || v === "atoms" ? 0.03 : 0.06; S.expo = v === "tank" ? 0.82 : 1;
          S.cur = sc.s;
          veil.material.uniforms.uA.value = v === "chart" && !st.out && st.inT >= 1 ? 0.55 : dark;
          veil.renderOrder = v === "chart" && !st.out && st.inT >= 1 ? 9 : 20;
          chart.visible = v === "chart";
          labels.length = 0;
          let at = [0, 0, 0], dist = 5, yaw = 0, pitch = 0.1, fov = 36, min = 0.5, max = 60, dofAmt = 0.012, dofRange = 0.6, floor;
          if (v === "tank") {
            const r = C.GEO.R, sn = Math.sin(PATCH.phi), cs = Math.cos(PATCH.phi);
            at = tl ? [sn * r * 0.55, 4.6, cs * r * 0.55] : [sn * r * 0.55, 3.2, cs * r * 0.55];
            dist = tl ? 17 : 17.5; yaw = PATCH.phi + 0.38 + Math.sin(t * 0.09) * 0.05 * drift; pitch = 0.04; fov = 38; max = 70; dofAmt = 0.004; dofRange = 9; floor = -2.2;
            if (model) model.update(dt, st.clock);
          } else if (v === "layers") {
            st.open = Math.min(1, st.open + dt / (calm.matches ? 0.01 : 3.2));
            const e = st.open * st.open * (3 - 2 * st.open);
            /* fanned like cards so that a strip of every layer shows: sideways on a wide screen, stepped down on a tall one */
            sc.items.forEach((it, i) => {
              const lead = Math.max(0, Math.min(1, e * 1.5 - (4 - i) * 0.12)), k = (i - 2) * lead;
              it.hinge.rotation.y = -lead * (tl ? 0.1 : 0.2);
              it.hinge.position.set(-sc.W / 2 + k * (tl ? 0.36 : 0.9), tl ? -k * 0.66 : 0, (i - 2) * 0.085 + k * (tl ? 0.3 : 0.22));
            });
            at = [0, tl ? 0.22 : 0, 0.1]; dist = tl ? 5.8 : 8.6; yaw = (tl ? 0.3 : 0.36) + Math.sin(t * 0.11) * 0.05 * drift; pitch = 0.16; fov = 36; dofRange = 2; dofAmt = 0.006;
          } else if (v === "weave" || v === "chart") {
            at = [0, 0, 0]; dist = v === "chart" ? 6 : 4.8; yaw = 0.35 + Math.sin(t * 0.07) * 0.12 * drift; pitch = 0.2; fov = 34; dofRange = 0.35; dofAmt = 0.02;
            if (v === "weave") sc.g.rotation.z = 0.32 + st.clock * 0.008;
          } else if (v === "gyroid") {
            sc.g.rotation.set(0.42, 0.62 + st.clock * 0.05, 0.05);
            at = [0, 0, 0]; dist = tl ? 5.6 : 9.6; pitch = 0.06; fov = 38; dofRange = 0.9; dofAmt = 0.014;
          } else if (v === "atoms") {
            sc.u.uT.value = st.clock; sc.g.rotation.z = 0.12 + Math.sin(st.clock * 0.05) * 0.3;
            at = [0, 0, 0]; dist = tl ? 5.4 : 5.6; yaw = 0; pitch = 0.04; fov = 36; dofAmt = 0; max = 30;
          } else if (v === "crystal") {
            sc.g.rotation.set(0.12, 0.5 + st.clock * 0.07, 0);
            if (tl) { sc.g.position.set(0, 0.8, 0); sc.things.position.set(0, -2.15, 0.2); sc.things.scale.setScalar(1.05); at = [0, -0.35, 0]; dist = 5.8; }
            else { sc.g.position.set(-1.05, 0.05, 0); sc.things.position.set(1.65, -0.45, 0.2); sc.things.scale.setScalar(0.9); at = [0.2, 0, 0]; dist = short() ? 8.8 : 7.4; }
            yaw = Math.sin(t * 0.09) * 0.08 * drift; pitch = 0.22; fov = 34; dofRange = 1.0; dofAmt = 0.01;
          } else if (v === "crack") {
            const [a, b] = sc.parts;
            /* side by side on a wide screen, one above the other on a tall one */
            a.g.position.set(tl ? 0 : -1.38, tl ? 1.15 : 0, 0); b.g.position.set(tl ? 0 : 1.38, tl ? -1.15 : 0, 0);
            const period = 11, u = calm.matches ? 0.8 : (st.vt % period) / period, k = Math.min(1, u / 0.86);
            /* graphene: a long slow pull, then the run */
            crackFrame(a, k < 0.4 ? k / 0.4 * 13 : 13 + (k - 0.4) / 0.6 * (a.d.frames - 14));
            crackFrame(b, k * (b.d.frames - 1));
            st.frame = k;
            at = [0, short() ? 0.2 : 0, 0]; dist = tl ? 5.7 : short() ? 6.8 : 6.3; yaw = 0; pitch = 0; fov = 36; dofAmt = 0;
          }
          view({ at, dist: dist * dive, yaw, pitch, fov, min: min, max, floor });
          if (cam) {
            S.dof.focus = cam.position.distanceTo(tags[6].set(...at));
            /* depth haze follows the eye, wherever the screen's shape puts it */
            if (sc.fog) for (const m of sc.fog[0]) m.uniforms.uFog.value.set(S.dof.focus + sc.fog[1], S.dof.focus + sc.fog[2]); S.dof.range = dofRange; S.dof.amount = K.tier && v !== "chart" ? dofAmt : 0;
            sc.s.updateMatrixWorld();
            const settled = !st.out && st.inT > 0.7;
            if (v === "chart") {
              const r = freeRect(), w = root.innerWidth, h = root.innerHeight;
              S.bloom = 0; drawChart(r);
              /* lab.js shifts the whole picture by a view offset; a quad given in screen terms is not moved by it */
              chartU.uRect.value.set((r.x + r.w / 2) / w * 2 - 1, 1 - (r.y + r.h / 2) / h * 2, r.w / w, r.h / h); chartU.uAsp.value = w / h;
            } else if (settled) {
              if (v === "tank") { tag(0, null, ...sc.at(0.5, 1.02).toArray(), L("Mảng vỏ sắp mở ra", "The patch we will open")); tag(1, null, Math.sin(PATCH.phi) * 4.6, 7.6, Math.cos(PATCH.phi) * 4.6, L("Vách bình: thép 9 m", "Tank wall: 9 m of steel")); }
              else if (v === "layers" && st.open > 0.9) {
                const text = { tile: L("Gạch nóng (bụng tàu)", "Hot tiles (belly)"), felt: L("Bông cách nhiệt", "Felt"), wrap: L("Sợi quấn chịu kéo", "Wound fibre"), core: L("Lõi mạng chống oằn", "Lattice core"), liner: L("Vách kim loại dai, giữ ôxy", "Tough metal, holds oxygen") };
                sc.items.forEach((it, i) => tag(i, it.inner, tl ? -sc.W * 0.12 : -sc.W / 2 + 0.4, tl ? sc.H / 2 - 0.2 : sc.H * (i % 2 ? 1 : -1) * (short() ? 0.36 : 0.55), 0.06, text[it.key]));
              } else if (v === "weave") { tag(0, sc.g, 0, 0.68, 0.14, L("Bó sợi: hàng nghìn sợi mảnh", "A tow: thousands of filaments")); tag(1, sc.g, -0.7, -0.6, 0.14, L("Vết nứt khó nhảy sang sợi bên", "A crack can hardly jump to the next")); }
              else if (v === "gyroid") { tag(0, null, 0, 1.9, 0, L("Một tờ graphene uốn thành gyroid", "One sheet of graphene bent into a gyroid")); tag(1, null, tl ? 0 : 1.6, tl ? -1.6 : -1.4, 1.2, L("Vòng năm, sáu, bảy nguyên tử", "Rings of five, six and seven")); }
              else if (v === "atoms") { tag(0, sc.g, 0, 0, 0.5, L("Nguyên tử cacbon", "A carbon atom")); tag(1, sc.g, 0.615, 1.78, 0.2, L("Liên kết: đám electron chung", "A bond: shared electrons")); tag(2, sc.g, -2.46, -2.84, 0.6, L("Đám π trên và dưới tờ", "π clouds above and below")); }
              else if (v === "crystal") {
                tag(0, sc.g, 0, 1.15, 1.15, L("Vàng (ở góc và tâm ô)", "Gold (corners and centre)")); tag(1, sc.g, -0.575, 1.15, 0, L("Chuỗi titan", "Chains of titanium"));
                tag(2, sc.things, -0.62, tall() || short() ? -0.62 : 0.22, 0, L("Titan vàng: màu xám", "Titanium gold: grey")); tag(3, sc.things, 0.6, tall() || short() ? -0.95 : 0.1, 0.05, L("Mũi khoan phủ TiN: chỉ có màu vàng", "TiN-coated drill: only gold-coloured"));
              } else if (v === "crack") {
                tag(0, sc.parts[0].g, 0, 1.08, 0, L("Graphene: nứt thẳng một mạch", "Graphene: the crack runs straight")); tag(1, sc.parts[1].g, 0, 1.08, 0, L("Kim loại: trượt, làm cùn mũi nứt", "Metal: slips, blunting the tip"));
              }
            }
          }
          /* a change of panel shape needs a refresh */
          const shape = v; if (shape !== lastPanelShape) { lastPanelShape = shape; kit.ctx.refresh(); }
        },
        legend() {
          const v = st.view;
          if (!WIDE[v] || tall() || short()) return null;
          /* where this view sits between ten metres and a tenth of a nanometre */
          const p = Math.max(0, Math.min(100, (1.3 - Math.log10(WIDE[v])) / 11.3 * 100));
          return { title: L("Bề ngang: " + size(WIDE[v]), "Across: " + size(WIDE[v])), css: `linear-gradient(90deg, #4a5570 0 ${p - 1.5}%, #ffd27a ${p - 1.5}% ${p + 1.5}%, #222a3c ${p + 1.5}% 100%)`, ticks: ["10 m", "1 mm", "0,1 nm"] };
        },
        onChapter(ch) {
          st.journey = -1;
          if (ch.task) st.task = ch.task;
          if (ch.mat) st.mat = ch.mat;
          if (ch.flaw != null) st.la = ch.flaw;
          if (ch.ready != null) st.ready = ch.ready;
          go(ch.view || "tank");
          drawnChart = "";
        },
        tap(ray) {
          if (st.view !== "tank" || !scenes.tank) return false;
          const r = ray.ray || ray;
          if (r.distanceToPoint(scenes.tank.at(0.5, 0.5)) > 1.6) return false;
          go("layers"); return true;
        },
        read() {
          const a = flawA(), m = P.material(st.mat), v = st.view;
          const rk = P.rank(st.task, a, st.ready), task = P.TASKS[st.task];
          const win = rk.filter((x) => !x.no);
          const best = () => win.slice(0, 3).map((x, i) => [L((i + 1) + ". " + NAMES[x.id].vi, (i + 1) + ". " + NAMES[x.id].en), num(x.merit) + " " + task.unit]);
          const out = rk.filter((x) => x.no && x.merit > (win[0] ? win[0].merit : 0)).slice(0, 2).map((x) => [L("Loại: " + NAMES[x.id].vi, "Out: " + NAMES[x.id].en), say(x.no)]);
          let big, why, lines;
          if (v === "layers") {
            const h = P.hull(C, st.ready >= 2 ? "now" : "lab", a), d = (h.mass / h.steel - 1) * 100;
            big = d < 0 ? L("Vỏ lớp nhẹ hơn thép " + num(-d, 0) + " %, nhưng chưa ai làm được", "The layered wall is " + num(-d, 0) + " % lighter than steel, but nobody can build it yet") : L("Vỏ lớp nặng hơn thép " + num(d, 0) + " %", "The layered wall is " + num(d, 0) + " % heavier than steel");
            if (h.kind === "now" && d < 0) big = L("Ngay hôm nay: vỏ lớp nhẹ hơn thép " + num(-d, 0) + " %", "Possible today: a layered wall " + num(-d, 0) + " % lighter than steel");
            const pl = h.share.parts[1];
            why = L("Sợi quấn chỉ dùng được " + num(pl.used * 100, 0) + " % sức của nó, vì vách kim loại bên trong chảy trước.", "The wound fibre uses only " + num(pl.used * 100, 0) + " % of its strength, because the metal inside yields first.");
            const worst = Math.max(Math.abs(h.cold[0]), Math.abs(h.hot[0]));
            lines = [
              [L("Hai thành bình và ba vòm, vỏ lớp", "Tank walls and domes, layered"), num(h.mass / 1000, 1) + " t"],
              [L("Cùng phần đó bằng thép (" + num(h.steelT * 1000, 1) + " mm)", "The same in steel (" + num(h.steelT * 1000, 1) + " mm)"), num(h.steel / 1000, 1) + " t"],
              [L("Vách kim loại / sợi quấn", "Metal wall / wound fibre"), num(h.tl * 1000, 1) + " / " + num(h.tw * 1000, 1) + " mm"],
              [L("Sợi gánh phần tải vòng", "Fibre's share of the hoop load"), num(pl.share * 100, 0) + " %"],
              [L("Lệch giãn nở, từ ôxy lỏng đến lúc trở về", "Heat mismatch, liquid oxygen to entry"), num(worst / 1e6, 0) + " MPa"],
              [L("Chịu nén dọc / cần", "Squeeze held / needed"), num(h.holds / 1000, 0) + " / " + num(h.squeeze / 1000, 0) + " kN/m"],
              [L("Đã chứng minh", "Proven"), say(L("gạch, vách thép, quấn sợi cacbon", "tiles, steel wall, carbon winding"))],
              [L("Mới là mẫu phòng thí nghiệm", "Laboratory sample only"), say(h.kind === "now" ? L("lớp keo giữ qua lạnh sâu", "glue that lasts through deep cold") : L("CrCoNi khổ lớn, bó ống nano, mạng nano", "large CrCoNi, nanotube bundle, nanolattice"))],
              [L("Vách kim loại: lạnh cộng áp / giới hạn chảy", "Metal wall: cold plus pressure / yield"), num(h.chilled / 1e6, 0) + " / " + num(h.yield / 1e6, 0) + " MPa"],
              [L("Điều giết ý tưởng trước tiên", "What kills the idea first"), say(h.chilled > h.yield ? L("co giãn lệch nhau: mỗi lần nạp lạnh, vách bị kéo quá chỗ chảy", "unequal shrinking: every cold fill stretches the wall past yield") : L("bong tách giữa các lớp sau nhiều lần nạp", "layers peeling apart after many fills"))],
              [L("Bề dày trên hình được phóng to", "Thicknesses in the picture are enlarged"), ""],
            ];
          } else if (v === "tank") {
            big = L("Mạnh chưa phải là an toàn", "Strong is not the same as safe");
            why = L("Graphene bền gấp trăm lần thép, nhưng một vết nứt một milimét lấy đi gần hết. Chọn theo việc, không theo tiếng tăm.", "Graphene is a hundred times stronger than steel, yet a crack of a millimetre takes nearly all of it. Choose by the job, not by the fame.");
            const tm = (id) => num(P.tank(C, P.material(id), a).mass / 1000, 1) + " t";
            lines = [[L("Việc: " + task.name.vi, "Job: " + task.name.en), ""], ...best(), ...out, [L("Bình 9 m bằng thép, vết nứt " + size(a), "9 m tank in steel, " + size(a) + " crack"), tm("steel")], [L("Bằng graphene, cùng vết nứt", "In graphene, same crack"), tm("graphene")], [L("Luật chấm điểm: " + task.law.vi, "Scored by: " + task.law.en), ""]];
          } else if (v === "weave") {
            const f = P.material("gfiber");
            big = L("Dệt thành sợi, graphene còn một phần bốn mươi sức", "Spun into fibre, graphene keeps about a fortieth of its strength");
            why = L("Sợi graphene tốt nhất đứt ở khoảng 3 GPa, một tờ hoàn hảo ở 130 GPa: các mảnh trượt trên nhau và có lỗ rỗng.", "The best graphene fibres break near 3 GPa, a perfect sheet at 130 GPa: the flakes slide and there are voids.");
            lines = [[L("Sợi graphene đã đo", "Graphene fibre measured"), press(f.s)], [L("Một tờ cỡ xentimét đã đo", "A centimetre sheet measured"), press(27.4e9)], [L("Thiết kế cho tờ lớn (đề xuất 2024)", "Design value for large sheets (2024)"), press(57e9)], [L("Hình dệt là vẽ, không phải ảnh chụp", "The weave is drawn, not photographed"), ""]];
          } else if (v === "gyroid") {
            const g = P.gyroid(0.046 * 7900 / 2300);
            big = L("Gyroid graphene: nhẹ bằng một phần hai mươi thép, bền gấp mười", "Graphene gyroid: a twentieth of steel's weight, ten times its strength");
            why = L("Đó là kết quả mô phỏng nguyên tử, chưa ai làm ra khối thật; nhẹ đi thì sức bền tụt nhanh hơn bọt nhựa.", "That is a molecular simulation, not a block anyone has made; lighter, it loses strength faster than plastic foam.");
            lines = [[L("Khối lượng riêng ở 4,6 % của thép", "Density at 4.6 % of steel"), num(g.rho, 0) + " kg/m³"], [L("Bền kéo theo luật co giãn", "Tensile strength from the scaling law"), press(g.tensile)], [L("Sức bền tỉ lệ (mật độ)", "Strength goes as (density)"), "^" + num(2.01)], [L("Độ cứng tỉ lệ (mật độ)", "Stiffness goes as (density)"), "^" + num(2.73)], [L("Chu kỳ ô trên hình", "Cell period drawn"), size(6e-9)], [L("Nguyên tử trong một ô", "Atoms in one cell"), gyr ? num(gyr.n, 0) : "…"]];
          } else if (v === "atoms") {
            big = L("Sáu cạnh, mỗi cạnh 0,142 nanomét", "Six sides, each 0.142 nanometres");
            why = L("Liên kết cacbon trong mặt phẳng là loại chặt nhất ta biết: đó là trần thứ nhất, sức bền của chính liên kết.", "The carbon bond in the plane is about the tightest we know: it is the first ceiling, the strength of the bonds themselves.");
            lines = [[L("Bền của một tờ không lỗi (đo 2008)", "Strength of a flawless sheet (2008)"), "130 GPa"], [L("Độ cứng", "Stiffness"), "1 TPa"], [L("Độ dai phá hủy đo được", "Measured toughness"), "4,4 MPa·√m"], [L("Rung nhiệt vẽ phóng to nhẹ", "Thermal jitter drawn a little large"), ""], [L("Đám mây là mô hình, không phải lời giải lượng tử", "The clouds are a model, not a quantum solution"), ""]];
          } else if (v === "crystal") {
            const t = P.ti3au();
            big = L("Titan vàng rất cứng, nhưng nặng gần gấp đôi titan", "Titanium gold is very hard, but nearly twice as heavy as titanium");
            why = L("Nó hợp cho ổ bản lề và đế van, không phải vỏ tàu. Lớp phủ màu vàng người ta hay gọi là titan vàng thật ra là titan nitrua.", "It suits hinge bearings and valve seats, not a hull. The gold-coloured coat often called titanium gold is in fact titanium nitride.");
            lines = [[L("Độ cứng Vickers", "Vickers hardness"), "≈ 800 HV"], [L("Khối lượng riêng (tính từ tinh thể)", "Density (from the crystal)"), num(t.rho, 0) + " kg/m³"], [L("Titan", "Titanium"), "4500 kg/m³"], [L("Vàng theo khối lượng", "Gold by mass"), num(t.gold * 100, 0) + " %"], [L("Cạnh ô (kiểu A15)", "Cell edge (A15)"), "0,51 nm"], [L("Độ dai của khối lớn", "Toughness in bulk"), say(L("chưa thấy số công bố", "no published value found"))], [L("Giá vàng và titan thô", "Raw gold and titanium"), "≈ " + num(P.material("ti3au").usd, 0) + " USD/kg"]];
          } else if (v === "crack") {
            const g = crk && crk.g, i = g ? Math.round(Math.min(1, st.frame / 0.9) * (g.frames - 1)) : 0;
            big = L("Cùng kéo: graphene đứt ngay, kim loại nhường rồi giữ", "Same pull: graphene snaps, the metal gives and holds");
            why = L("Trong kim loại các lớp nguyên tử trượt được, mũi nứt tròn ra và ứng suất bớt nhọn. Liên kết cacbon không trượt, chỉ đứt.", "In a metal the atom planes can slip, so the tip rounds and the stress eases. Carbon bonds do not slip; they only break.");
            const gf = crk ? crk.griffith : [];
            const kk = gf.map(([x, s, w]) => s * 1e9 * Math.sqrt(PI * x * 1e-9) / Math.sqrt(Math.cos(PI * x / w)) / 1e6);
            lines = [
              [L("Mô phỏng graphene: độ giãn", "Graphene run: strain"), g ? num(g.strain[i] * 100, 1) + " %" : "…"],
              [L("Ứng suất", "Stress"), g ? num(g.stress[i], 1) + " GPa" : "…"],
              [L("Vết nứt ban đầu", "Starting crack"), "2,5 nm"],
              [L("Ba cỡ vết nứt cho K", "Three crack sizes give K"), kk.length ? kk.map((x) => num(x, 1)).join(" / ") + " MPa·√m" : "…"],
              [L("Đo thật trên graphene", "Measured on real graphene"), "4,4 MPa·√m"],
              [L("Tinh thể kim loại hai chiều là mô hình, không phải thép", "The 2D metal crystal is a model, not steel"), ""],
            ];
          } else {
            const s = P.strength(m, a), at = P.transition(m), steel = P.strength(P.material("steel"), a);
            if (m.id === "pasta") {
              big = L("Vật liệu mạnh nhất vũ trụ không thể mang về", "The strongest stuff in the universe cannot be brought home");
              why = L("Mì hạt nhân chỉ tồn tại dưới sức ép trong lòng sao neutron; lấy ra là nó nổ tung.", "Nuclear pasta exists only under the weight of a neutron star; taken out, it would burst apart.");
              lines = [[L("Môđun trượt tính toán", "Computed shear modulus"), "≈ 10²⁹ Pa"], [L("Biến dạng đứt", "Breaking strain"), "> 0,1"], [L("So với graphene, tính theo khối lượng", "Against graphene, per mass"), "× " + num((m.s / m.rho) / (130e9 / 2267), 0)]];
            } else {
              big = s < m.s * 0.98 ? L(NAMES[m.id].vi + ": vết nứt cỡ " + size(a) + " chỉ còn " + press(s), NAMES[m.id].en + ": a " + size(a) + " crack leaves " + press(s)) : L(NAMES[m.id].vi + ": vết " + size(a) + " chưa đáng kể, vẫn " + press(s), NAMES[m.id].en + ": " + size(a) + " does not matter yet, still " + press(s));
              why = L("Vết nứt nhỏ hơn " + size(at) + " thì nó không để ý; lớn hơn thì độ dai quyết định, không phải sức bền.", "Below " + size(at) + " it does not notice a crack; above that, toughness rules, not strength.");
              lines = [
                [L("Trần liên kết", "Ceiling of the bonds"), press(m.bond)],
                [L("Mẫu lành lớn nhất đã đo", "Largest sound piece measured"), press(m.s) + " (" + size(m.big) + ")"],
                [L("Độ dai K", "Toughness K"), num(m.K) + " MPa·√m" + (m.rep.includes("K") ? say(L(" (ước)", " (est.)")) : "")],
                [L("Thép cùng vết nứt", "Steel with the same crack"), press(steel)],
                [L("Vết nứt dài nhất còn giữ được, ở nửa sức", "Longest crack held at half strength"), size(P.tolerated(m.K, m.s / 2))],
              ];
              lines.push([L("Bình 9 m bằng nó, cùng độ an toàn", "A 9 m tank of it, equal safety"), num(P.tank(C, m, a).mass / 1000, 1) + " t"]);
              if (v === "chart") lines.push([L("Việc: " + task.name.vi, "Job: " + task.name.en), ""], ...best(), ...out);
            }
          }
          return { big, why, lines };
        },
        controls() {
          const v = st.view;
          const list = [
            { type: "choice", label: L("Cảnh", "View"), options: VIEWS, get: () => st.out || st.view, set: (x) => go(x) },
            { type: "btn", main: true, label: st.journey >= 0 ? L("Dừng", "Stop") : L("Lặn xuống tận nguyên tử", "Dive down to the atoms"), act: () => { if (st.journey >= 0) st.journey = -1; else { st.journey = 0; st.jt = 0; if (st.view === "tank") st.jt = 1.4; else go("tank", true); } } },
          ];
          if (v === "layers") list.push({ type: "btn", label: L("Mở lại", "Open again"), act: () => { st.open = 0; } });
          if (v === "crack") list.push({ type: "btn", label: L("Kéo lại", "Pull again"), act: () => { st.vt = 0; } });
          if (v === "tank" || v === "chart") list.push({ type: "choice", label: L("Chọn theo việc", "Choose by the job"), options: Object.keys(P.TASKS).map((k) => [k, P.TASKS[k].name]), get: () => st.task, set: (x) => { st.task = x; } });
          if (v === "chart") list.push({ type: "choice", label: L("Vật liệu", "Material"), options: ["graphene", "steel", "crconi", "alu", "gfiber", "cnt", "gyroid", "nanolat", "max", "hfc", "ti3au", "ncpt", "bnnt", "poly", "tin", "pasta"].map((id) => [id, SHORT[id]]), get: () => st.mat, set: (x) => { st.mat = x; } });
          if (v === "tank" || v === "chart" || v === "layers") {
            list.push({ type: "range", label: L("Cỡ vết nứt", "Size of the crack"), min: -9, max: -2, step: 0.1, get: () => st.la, set: (x) => { st.la = x; }, fmt: () => size(flawA()) });
            list.push({ type: "choice", label: L("Mức sẵn sàng", "Readiness"), options: [[2, L("Đang dùng", "In use")], [1, L("Có mẫu thật", "Real samples")], [0, L("Cả ý tưởng", "Ideas too")]], get: () => st.ready, set: (x) => { st.ready = x; } });
          }
          return list;
        },
      };
      const empty = new T.Scene();
      root.ShipStations.future.live = S;      // for the picture script
      return S;
    },
  };
})(typeof window !== "undefined" ? window : null);
