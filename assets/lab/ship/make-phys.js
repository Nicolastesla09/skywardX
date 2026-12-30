/* SKY-229, package E: the numbers behind "Making it". Pure functions, SI units, tested in node (tests/ship-make.test.mjs).
   Alloy values, rates and rankings are representative ones for teaching; see data/CREDITS.md. */
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make(); else root.ShipMakePhys = make();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const L = (vi, en) => ({ vi, en });

  /* ---------- powder bed: Rosenthal's moving point source ---------- */
  /* k W/mK, rho kg/m3, c J/kgK, Tm K, eta = share of a near-infrared beam the powder keeps, T0 = plate temperature K */
  const ALLOYS = [
    { id: "grcop", name: L("Hợp kim đồng GRCop-42", "Copper alloy GRCop-42"), k: 310, rho: 8800, c: 440, Tm: 1350, eta: 0.36 },
    { id: "in718", name: L("Inconel 718", "Inconel 718"), k: 20, rho: 8190, c: 650, Tm: 1610, eta: 0.40 },
    { id: "ti64", name: L("Titan Ti-6Al-4V", "Titanium Ti-6Al-4V"), k: 17, rho: 4430, c: 700, Tm: 1928, eta: 0.40 },
    { id: "s316", name: L("Thép không gỉ 316L", "Stainless steel 316L"), k: 22, rho: 7900, c: 640, Tm: 1700, eta: 0.40 },
    { id: "alsi", name: L("Nhôm AlSi10Mg", "Aluminium AlSi10Mg"), k: 130, rho: 2670, c: 1000, Tm: 870, eta: 0.22 },
  ];
  const alloy = (id) => ALLOYS.find((a) => a.id === id) || ALLOYS[0];
  const T0 = 300, SPOT = 40e-6;   // beam radius, m
  const alpha = (m) => m.k / (m.rho * m.c);

  /* temperature at (x ahead of the spot, y aside, z down) in the frame of the spot */
  function rosenthal(x, y, z, P, v, m) {
    const R = Math.max(1e-9, Math.hypot(x, y, z));
    return T0 + m.eta * P / (2 * Math.PI * m.k * R) * Math.exp(-v * (R + x) / (2 * alpha(m)));
  }
  /* the melt isotherm. Across the travel line the pool is round in section: depth = half the width. */
  function meltPool(P, v, m) {
    const A = m.eta * P / (2 * Math.PI * m.k), dT = m.Tm - T0, h = v / (2 * alpha(m));
    const front = (() => { let lo = 1e-9, hi = A / dT; for (let i = 0; i < 60; i++) { const r = (lo + hi) / 2; if (A / r * Math.exp(-2 * h * r) > dT) lo = r; else hi = r; } return lo; })();
    const tail = A / dT;                        // straight behind the spot the exponent is zero
    /* for each x the radius R where T = Tm, then the widest sqrt(R^2 - x^2) */
    let half = 0, at = 0;
    for (let i = 0; i <= 600; i++) {
      const x = -tail + (tail + front) * i / 600;
      let lo = Math.abs(x) + 1e-12, hi = tail + front + 1e-9;
      if (A / lo * Math.exp(-h * (lo + x)) < dT) continue;
      for (let k = 0; k < 48; k++) { const R = (lo + hi) / 2; if (A / R * Math.exp(-h * (R + x)) > dT) lo = R; else hi = R; }
      const y = Math.sqrt(Math.max(0, lo * lo - x * x));
      if (y > half) { half = y; at = x; }
    }
    return { width: 2 * half, depth: half, front, tail, widest: at };
  }
  /* the fast-source limit of the same solution (Rykalin): a second way to the width */
  const widthFast = (P, v, m) => 2 * Math.sqrt(2 * m.eta * P / (Math.PI * Math.E * m.rho * m.c * v * (m.Tm - T0)));
  /* energy put in over the energy to melt: above about 30 the pool digs a vapour keyhole (representative threshold) */
  const enthalpy = (P, v, m) => m.eta * P / (m.rho * m.c * (m.Tm - T0) * Math.sqrt(Math.PI * alpha(m) * v * SPOT * SPOT * SPOT));
  const KEYHOLE = 30;
  /* Tang and others, 2017: no voids left between tracks and layers if (h/W)^2 + (L/D)^2 <= 1 */
  const fusion = (hatch, layer, pool) => (hatch / pool.width) ** 2 + (layer / pool.depth) ** 2;
  function printCheck(o) {
    const m = alloy(o.alloy), pool = meltPool(o.P, o.v, m), f = fusion(o.hatch, o.layer, pool), H = enthalpy(o.P, o.v, m);
    return { pool, fusion: f, enthalpy: H, verdict: H > KEYHOLE ? "keyhole" : f > 1 ? "lack" : "sound", rate: o.v * o.hatch * o.layer };   // rate m3/s per laser
  }

  /* ---------- isogrid and milling ---------- */
  /* skin t, rib width b, rib depth d, triangle height h: ribs run three ways, 3/h of rib length per unit area */
  const isoThickness = (t, b, d, h) => t + 3 * b * d / h;
  const isoBuyToFly = (stock, t, b, d, h) => stock / isoThickness(t, b, d, h);
  /* HSM of aluminium: rpm, teeth, feed per tooth m, width and depth of cut m */
  function milling(o) {
    const feed = o.rpm * o.teeth * o.fz / 60;                     // m/s
    const mrr = o.ae * o.ap * feed;                               // m3/s
    return { feed, mrr, power: mrr * 0.8e9 };                     // 0.8 J/mm3 for aluminium, representative
  }
  function millTime(panel, cut) {
    const t = isoThickness(panel.skin, panel.b, panel.stock - panel.skin, panel.h);
    const removed = panel.w * panel.l * (panel.stock - t);
    return { removed, buyToFly: panel.stock / t, mass: panel.w * panel.l * t * 2700, seconds: removed / cut.mrr * 1.25 };   // a quarter more for finishing and moves
  }

  /* ---------- rolling a strip into a ring: elastic, perfectly plastic sheet ---------- */
  /* bent to radius Ri it springs back to Rf:  Ri/Rf = 4 k^3 - 3 k + 1 with k = Ri Y / (E t), for k < 0.5 */
  function springBack(Ri, t, Y, E) { const k = Ri * Y / (E * t); return k >= 0.5 ? Infinity : Ri / (4 * k * k * k - 3 * k + 1); }
  function rollRadius(Rf, t, Y, E) {
    let lo = 1e-4, hi = 0.5 * E * t / Y;                           // above this the strip stays elastic
    for (let i = 0; i < 80; i++) { const r = (lo + hi) / 2; if (springBack(r, t, Y, E) > Rf) hi = r; else lo = r; }
    return lo;
  }
  const elasticRadius = (t, Y, E) => E * t / (2 * Y);              // bent gentler than this, it comes back flat

  /* ---------- wire-arc ---------- */
  function waam(o) {   // wire diameter m, wire feed m/s, travel m/s, layer height m, density
    const q = Math.PI * o.d * o.d / 4 * o.wfs;                     // m3/s
    const area = q / o.travel;
    return { rate: q * o.rho * 3600, width: area / (0.8 * o.h), area };   // kg/h; a bead is about 0.8 of its box
  }
  /* ---------- tape ---------- */
  const tapeRate = (width, thick, speed, rho) => width * thick * speed * rho * 3600;   // kg/h while the roller is down

  /* ---------- cold stretching austenitic stainless at 77 K (representative curve) ---------- */
  const COLD = { E: 200e9, y0: 450e6, su: 1500e6, eu: 0.40 };
  function coldStress(e) {                  // true stress against plastic strain: transformation to martensite keeps it rising
    return COLD.y0 + (COLD.su - COLD.y0) * Math.pow(Math.max(0, Math.min(e, COLD.eu)) / COLD.eu, 0.55);
  }
  const hoopStrain = (s) => {               // plastic strain reached at stress s
    if (s <= COLD.y0) return 0;
    return COLD.eu * Math.pow((s - COLD.y0) / (COLD.su - COLD.y0), 1 / 0.55);
  };
  function stretch(p, t, R) { const s = p * R / t, e = hoopStrain(s); return { stress: s, strain: e, newYield: Math.max(COLD.y0, Math.min(s, COLD.su)), grow: R * e }; }

  /* ---------- welds: share of the parent's strength across the joint (representative) ---------- */
  const JOINT = { laser: 0.85, tig: 0.8, spot: 0.6, fsw: 0.75, fusionAlLi: 0.55, braze: 0.7, print: 1 };

  /* ---------- choose the way ---------- representative planning figures, one piece after tooling is paid once:
     setup h (dies, moulds, programmes), h per piece, buy-to-fly, strength share, smallest wall mm, cost class 1..4 */
  const W = (id, name, setup, each, btf, str, wall, cost, why, extra) => Object.assign({ id, name, setup, each, btf, str, wall, cost, why }, extra);
  const ringKg = Math.PI * 9 * 1.83 * 0.004 * 7900;
  const PARTS = [
    { id: "ring", name: L("Vòng thân bồn 9 m", "9 m tank ring"), kg: ringKg, ways: [
      W("roll", L("Cuộn tấm và hàn", "Roll strip and weld"), 80, 1.5, 1.05, 0.85, 4, 1, L("Một đường hàn, gần như không phế liệu.", "One seam, almost no scrap."), { scene: "ring" }),
      W("waam", L("Đắp dây hồ quang rồi phay", "Wire-arc, then machine"), 40, ringKg / 5 + 60, 1.8, 0.9, 4, 3, L("Đắp được, nhưng chậm và phải phay hết cả hai mặt.", "It can be built, slowly, then machined on both faces."), { scene: "waam" }),
      W("forge", L("Rèn vòng rồi tiện", "Forge a ring and turn it"), 700, 120, 12, 1, 6, 4, L("Không có mối hàn, nhưng chín phần mười kim loại thành phoi.", "No weld, but nine tenths of the metal ends as chips."), { scene: "mill" }),
      W("lpbf", L("In bột kim loại (chưa có máy đủ lớn)", "Powder-bed print (no machine that big)"), 400, ringKg / 0.5, 1.3, 0.95, 0.5, 4, L("Một vòng mất nhiều tháng.", "One ring takes months."), { scene: "print", fiction: true }),
    ] },
    { id: "dome", name: L("Vòm đáy bồn", "Tank dome"), kg: 900, ways: [
      W("gore", L("Dập múi rồi hàn", "Press gores and weld"), 600, 60, 1.25, 0.85, 3, 2, L("Khuôn đắt một lần, sau đó mỗi vòm rất nhanh.", "Dies cost once, then every dome is quick."), { scene: "dome" }),
      W("spin", L("Miết xoay một tấm", "Spin-form one blank"), 1500, 24, 1.4, 1, 4, 3, L("Không mối hàn, nhưng cần máy miết và khuôn rất lớn.", "No seams, but it needs a huge lathe and mandrel."), { scene: "dome" }),
      W("waam", L("Đắp dây rồi phay", "Wire-arc and machine"), 60, 260, 2, 0.9, 4, 3, L("Không cần khuôn, hợp khi chỉ làm một hai chiếc.", "No dies, good for one or two."), { scene: "waam" }),
      W("mill", L("Phay từ khối rèn", "Mill from a forging"), 900, 300, 25, 1, 2, 4, L("Gần như toàn bộ khối thành phoi.", "Nearly the whole block becomes chips."), { scene: "mill" }),
    ] },
    { id: "iso", name: L("Tấm gân tam giác", "Isogrid panel"), kg: 14, ways: [
      W("mill", L("Phay từ tấm dày", "Mill from thick plate"), 30, 2.2, 5.8, 1, 0.8, 2, L("Gân liền khối, không mối nối, phoi nhiều.", "Ribs of one piece with the skin, many chips."), { scene: "mill" }),
      W("stringer", L("Hàn gân lên tấm mỏng", "Weld stringers to thin sheet"), 20, 1.2, 1.1, 0.6, 0.8, 1, L("Rẻ và ít phế, nhưng hàng nghìn điểm hàn.", "Cheap with little scrap, but thousands of spot welds."), { scene: "stack" }),
      W("waam", L("Đắp gân bằng hồ quang", "Grow ribs by wire-arc"), 30, 5, 2, 0.85, 3, 3, L("Gân thô, phải phay lại.", "The ribs come out thick and need machining."), { scene: "waam" }),
      W("afp", L("Quấn băng sợi carbon", "Lay carbon tape"), 200, 1.5, 1.2, 0.6, 1, 3, L("Nhẹ hơn, nhưng không chịu lửa và mối nối yếu.", "Lighter, but it dislikes fire and joints."), { scene: "tape" }),
    ] },
    { id: "chamber", name: L("Buồng đốt có kênh làm mát", "Cooled engine chamber"), kg: 25, ways: [
      W("lpbf", L("In bột kim loại", "Powder-bed print"), 40, 70, 1.4, 0.95, 0.5, 2, L("Kênh làm mát in ngay bên trong thành.", "The cooling channels are printed inside the wall."), { scene: "print" }),
      W("braze", L("Rèn, phay kênh, mạ hoặc hàn vỏ", "Forge, mill channels, close them out"), 800, 260, 9, 0.75, 0.7, 4, L("Cách cổ điển: tốt, nhưng mất nhiều tháng.", "The classic way: good, and slow."), { scene: "mill" }),
      W("ded", L("Đắp bột bằng tia laser", "Blown-powder laser deposition"), 60, 90, 1.8, 0.85, 1.5, 3, L("Làm được buồng lớn, kênh thô hơn.", "Takes large chambers, with coarser channels."), { scene: "waam" }),
      W("cast", L("Đúc", "Cast"), 1200, 30, 1.6, 0.6, 3, 2, L("Thành dày và rỗ khí; kênh nhỏ khó đúc.", "Thick porous walls; fine channels are hard to cast."), {}),
    ] },
    { id: "bracket", name: L("Giá đỡ chịu lực", "Load bracket"), kg: 2.5, ways: [
      W("mill", L("Phay từ phôi", "Mill from billet"), 8, 1.5, 8, 1, 1, 2, L("Nhanh khi chỉ cần vài chiếc.", "Quick when you need a few."), { scene: "mill" }),
      W("lpbf", L("In bột kim loại", "Powder-bed print"), 6, 6, 1.5, 0.95, 0.5, 3, L("Hình dạng tối ưu, ít phế.", "An optimised shape with little waste."), { scene: "print" }),
      W("cast", L("Đúc chính xác", "Investment cast"), 300, 0.15, 1.4, 0.7, 2, 1, L("Khuôn đắt; làm nghìn chiếc thì rẻ nhất.", "Moulds cost; cheapest by the thousand."), {}),
      W("weld", L("Cắt tấm rồi hàn", "Cut plate and weld"), 4, 0.8, 1.7, 0.6, 2, 1, L("Đơn giản, nhưng mối hàn là chỗ yếu.", "Simple, with the welds as the weak spots."), { scene: "ring" }),
    ] },
    { id: "tile", name: L("Gạch chắn nhiệt", "Heat-shield tile"), kg: 0.6, ways: [
      W("press", L("Ép và thiêu kết", "Press and sinter"), 250, 0.1, 1.15, 1, 8, 1, L("Hàng nghìn viên giống nhau: khuôn là đáng.", "Thousands alike: the mould pays for itself."), {}),
      W("slip", L("Đúc huyền phù rồi phay", "Cast a block and machine it"), 20, 2, 3, 0.85, 3, 2, L("Hợp với viên hình lạ quanh mép.", "Suits the odd shapes round edges."), { scene: "mill" }),
      W("print", L("In gốm", "Print the ceramic"), 10, 5, 1.3, 0.6, 1, 3, L("Gốm in còn xốp và dễ nứt.", "Printed ceramic is still porous and cracks."), { scene: "print" }),
      W("cmc", L("Xếp vải gốm sợi", "Lay up ceramic composite"), 60, 20, 1.5, 1, 1.5, 4, L("Dai nhất, đắt nhất.", "The toughest, and the dearest."), { scene: "tape" }),
    ] },
  ];
  const part = (id) => PARTS.find((p) => p.id === id) || PARTS[0];
  const hours = (w, n) => w.setup + w.each * n;
  /* by: "best" | "time" | "btf" | "str" | "wall" | "cost" */
  function rank(partId, n, by) {
    const P = part(partId), rows = P.ways.map((w) => ({ way: w, hours: hours(w, n), btf: w.btf, str: w.str, wall: w.wall, cost: w.cost }));
    const least = Math.min(...rows.map((r) => r.hours)), lb = Math.min(...rows.map((r) => r.btf)), ms = Math.max(...rows.map((r) => r.str));
    const score = {
      best: (r) => Math.log(r.hours / least) + 0.7 * Math.log(r.btf / lb) + 3 * (ms - r.str) + 0.35 * r.cost + (r.way.fiction ? 100 : 0),
      time: (r) => r.hours, btf: (r) => r.btf, str: (r) => -r.str, wall: (r) => r.wall, cost: (r) => r.cost * 1e9 + r.hours,
    }[by || "best"];
    return rows.sort((a, b) => score(a) - score(b));
  }

  return { ALLOYS, alloy, T0, SPOT, KEYHOLE, alpha, rosenthal, meltPool, widthFast, enthalpy, fusion, printCheck, isoThickness, isoBuyToFly, milling, millTime, springBack, rollRadius, elasticRadius, waam, tapeRate, COLD, coldStress, hoopStrain, stretch, JOINT, PARTS, part, hours, rank };
});
