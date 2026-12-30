/* SKY-229 package C: the station "Materials". Ten samples lie in the light of the hall; a test bar is pulled cold, warm
   and red-hot, a torch is held to a plate, a plate goes into liquid nitrogen, and a chart draws what happens.
   Room and cold properties are those of ShipCore.MATERIALS; strength against temperature, elongation, specific heat and
   melting points below are representative values (see data/CREDITS.md), never design allowables. */
(function (root) {
  "use strict";
  const L = (vi, en) => ({ vi, en });

  /* ---------- representative values ----------
     hot: [degC, share of the room yield, share of the room ultimate]; el: elongation at break at 77 K and at 293 K;
     c: specific heat J/(kg K); melt: K where it melts, chars or decomposes; gone: what happens there */
  const DATA = {
    steel: { c: 500, melt: 1673, el: [0.30, 0.25], hot: [[100, 0.82, 0.87], [200, 0.68, 0.77], [400, 0.6, 0.72], [500, 0.54, 0.67], [600, 0.49, 0.58], [700, 0.4, 0.43], [800, 0.27, 0.27], [900, 0.14, 0.15], [1000, 0.06, 0.07], [1400, 0.01, 0.01]] },
    alli: { c: 900, melt: 890, el: [0.12, 0.09], hot: [[100, 0.92, 0.9], [150, 0.84, 0.82], [200, 0.66, 0.66], [300, 0.22, 0.25], [400, 0.08, 0.1], [620, 0, 0]] },
    titanium: { c: 560, melt: 1877, el: [0.08, 0.12], hot: [[200, 0.73, 0.77], [350, 0.65, 0.68], [500, 0.53, 0.58], [600, 0.38, 0.42], [700, 0.22, 0.27], [800, 0.11, 0.15], [1000, 0.03, 0.05], [1600, 0, 0]] },
    carbon: { c: 900, melt: 620, el: [0.011, 0.012], hot: [[80, 0.92, 0.9], [150, 0.65, 0.62], [200, 0.3, 0.3], [300, 0.1, 0.1], [350, 0.02, 0.03]] },
    inconel: { c: 435, melt: 1533, el: [0.22, 0.2], hot: [[300, 0.93, 0.93], [650, 0.83, 0.82], [760, 0.7, 0.62], [870, 0.33, 0.36], [1000, 0.1, 0.12], [1260, 0, 0]] },
    copper: { c: 385, melt: 1350, el: [0.4, 0.3], hot: [[200, 0.86, 0.82], [400, 0.72, 0.62], [600, 0.53, 0.42], [800, 0.27, 0.2], [1000, 0.1, 0.07]] },
    ceramic: { c: 750, melt: 3000, el: [0.001, 0.001], hot: [[800, 1, 1], [1200, 0.98, 0.98], [1400, 0.95, 0.95], [1600, 0.8, 0.8], [2400, 0.3, 0.3]] },
    cmc: { c: 1000, melt: 2800, el: [0.006, 0.007], hot: [[800, 1.05, 1.05], [1200, 1, 1], [1500, 0.85, 0.85], [2000, 0.6, 0.6]] },
    max: { c: 600, melt: 1900, el: [0.0012, 0.0015], hot: [[500, 0.92, 0.92], [800, 0.82, 0.82], [1000, 0.6, 0.6], [1200, 0.33, 0.33], [1500, 0.1, 0.1]] },
    akasha: { c: 850, melt: 2400, el: [0.05, 0.05], hot: [[1000, 0.95, 0.95], [1900, 0.7, 0.7], [2100, 0.2, 0.2]] },
  };
  const COLD = 77, ROOM = 293, RED = 1073;

  function between(pts, x) {
    if (x <= pts[0][0]) return pts[0].slice(1);
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      const a = pts[i - 1], b = pts[i], f = (x - a[0]) / (b[0] - a[0]);
      return a.slice(1).map((v, k) => v + (b[k + 1] - v) * f);
    }
    return pts[pts.length - 1].slice(1);
  }
  /* m: an entry of ShipCore.MATERIALS; T in kelvin -> { y, u, E, el } */
  function props(m, T) {
    const d = DATA[m.id], C0 = 273.15;
    const table = [[COLD, m.yc / m.y, m.uc / m.u], [ROOM, 1, 1]].concat(d.hot.map((h) => [h[0] + C0, h[1], h[2]]));
    let [fy, fu] = between(table, T);
    if (T >= d.melt) fy = fu = 0;
    const E = T <= ROOM ? m.Ec + (m.E - m.Ec) * Math.max(0, (T - COLD) / (ROOM - COLD)) : m.E * Math.max(0.3, 1 - 0.00035 * (T - ROOM));
    const el = T <= ROOM ? d.el[0] + (d.el[1] - d.el[0]) * Math.max(0, (T - COLD) / (ROOM - COLD)) : d.el[1] * (1 + Math.min(1.5, (T - ROOM) / 700) * (d.el[1] > 0.02 ? 1 : 0.2));
    return { y: m.y * fy, u: Math.max(m.y * fy, m.u * fu), E, el };
  }
  /* the drawn curve of a pull: straight to yield, round to the highest load, then a neck and the break.
     Points [strain, stress Pa]; ep = strain at the highest load. */
  function curve(m, T) {
    const p = props(m, T), pts = [[0, 0]];
    if (p.u <= 0) return { pts: [[0, 0], [0.02, 0]], y: 0, u: 0, E: p.E, el: 0.02, ep: 0.02, ey: 0 };
    const ey = p.y / p.E, brittle = p.el < 0.02;
    if (brittle) {
      const eb = Math.max(p.el, p.u / p.E);
      if (p.u - p.y < p.u * 0.02) pts.push([p.u / p.E, p.u]);
      else pts.push([ey, p.y], [eb, p.u]);                       // a laminate: first ply cracks, then the fibres carry on
      const end = pts[pts.length - 1][0];
      return { pts, y: p.y, u: p.u, E: p.E, el: end, ep: end, ey };
    }
    const el = Math.max(p.el, ey * 1.5), ep = ey + (el - ey) * 0.68;
    for (let i = 1; i <= 4; i++) pts.push([ey * i / 4 * (i < 4 ? 1 : 1), p.y * i / 4]);
    for (let i = 1; i <= 16; i++) { const f = i / 16; pts.push([ey + (ep - ey) * f, p.y + (p.u - p.y) * (1 - Math.pow(1 - f, 2.4))]); }
    for (let i = 1; i <= 8; i++) { const f = i / 8; pts.push([ep + (el - ep) * f, p.u * (1 - 0.22 * f * f)]); }
    return { pts, y: p.y, u: p.u, E: p.E, el, ep, ey };
  }
  function stressAt(c, e) {
    const p = c.pts;
    for (let i = 1; i < p.length; i++) if (e <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (e - p[i - 1][0]) / Math.max(1e-12, p[i][0] - p[i - 1][0]);
    return 0;
  }

  /* a thin plate (4 mm) under a torch: gas flame at 2200 K gives by convection, both faces glow it away */
  function heatStep(m, T, dt, on) {
    const d = DATA[m.id], mc = m.rho * d.c * 0.004, SB = 5.670374e-8;
    const n = Math.max(1, Math.ceil(dt / 0.25)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const q = (on ? 120 * (2200 - T) : -12 * (T - ROOM)) - (1 + (on ? 0.6 : 1)) * m.eps * SB * (T ** 4 - ROOM ** 4);
      T += q * h / mc;
    }
    return Math.max(COLD, T);
  }
  /* the same plate in liquid nitrogen: first a film of vapour keeps the liquid off (slow), then the film breaks and it
     boils on the metal (fast): the Leidenfrost effect */
  function dipStep(m, T, dt) {
    const d = DATA[m.id], mc = m.rho * d.c * 0.004;
    const n = Math.max(1, Math.ceil(dt / 0.05)), h = dt / n;
    for (let i = 0; i < n; i++) {
      const dT = T - COLD, k = dT > 45 ? 160 : 2600;
      T -= Math.min(dT, 2 * k * dT * h / mc);
    }
    return T;
  }

  /* the thinnest tank wall that passes: floor pressure p (Pa) against yield and tearing across a weld, and the squeeze F (N)
     against buckling, cold as the tanks are. Returns { t, by: "pressure" | "buckling", mass } or null if it cannot be joined */
  const STRINGER = { A: 3e-4, I: 1.5e-8, e: 0.03, b: 0.47 };
  function wall(C, m, o) {
    if (!m.weld) return null;
    const G = C.GEO, R = G.R, H = G.domeH;
    /* a laminate's first crack is a matter of the sheet itself (a tank that cracks leaks); a metal's weld yields first */
    const tp = Math.max(1.4 * o.p * R / (m.uc * m.weld), 1.1 * o.p * R / (m.yc * (m.id === "carbon" ? 1 : m.weld)));
    const need = 1.4 * C.runningN(o.F, 0);
    let lo = 0.0002, hi = 0.08;
    for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (C.bucklingN(m.Ec, m.nu, t, o.ullage, o.stringers ? STRINGER : null) >= need) hi = t; else lo = t; }
    const t = Math.max(tp, hi, 0.001);
    const e = Math.sqrt(1 - (H / R) ** 2), dome = Math.PI * R * R + Math.PI * H * H / (2 * e) * Math.log((1 + e) / (1 - e));
    const area = 2 * Math.PI * R * (G.ch4[1] - G.lox[0]) + 3 * dome;
    return { t, by: t === tp ? "pressure" : hi >= tp && t === hi ? "buckling" : "gauge", mass: area * t * m.rho, area };
  }
  const specific = (m, T) => props(m, T).u / (m.rho * 9.80665) / 1000;   // km of its own length it could hang

  const NAMES = {
    steel: L("Thép không gỉ cán nguội", "Cold-rolled stainless steel"), alli: L("Nhôm liti", "Aluminium lithium"), titanium: L("Titan rèn", "Forged titanium"), carbon: L("Sợi cacbon", "Carbon fibre laminate"),
    inconel: L("Siêu hợp kim niken", "Nickel superalloy"), copper: L("Hợp kim đồng in 3D", "Printed copper alloy"), ceramic: L("Gạch gốm chịu nhiệt", "Ceramic heat tile"), cmc: L("Gốm cốt sợi", "Ceramic-matrix composite"),
    max: L("Gốm tự liền Ti₂AlC", "Healing ceramic Ti₂AlC"), akasha: L("Xà cừ Akasha (hư cấu)", "Akasha nacre (fiction)"),
  };
  const SHORT = { steel: L("Thép", "Steel"), alli: L("Al-Li", "Al-Li"), titanium: L("Titan", "Titanium"), carbon: L("Cacbon", "Carbon"), inconel: L("Niken", "Nickel"), copper: L("Đồng", "Copper"), ceramic: L("Gốm", "Ceramic"), cmc: L("Gốm sợi", "CMC"), max: L("Ti₂AlC", "Ti₂AlC"), akasha: L("Akasha", "Akasha") };
  const FIND = {
    steel: [L("Nặng, nhưng chịu lạnh tốt và chịu nóng tốt", "Heavy, but at home in cold and in heat"), L("Càng lạnh càng bền mà không giòn, hàn dễ, rẻ; vì thế vỏ dày hơn mức cần vẫn đáng.", "Colder makes it stronger without making it brittle; it welds easily and is cheap, so its weight is worth paying.")],
    alli: [L("Nhẹ và cứng, nhưng sợ nóng", "Light and stiff, but afraid of heat"), L("Tên lửa hay dùng nó cho bình lạnh; quá một trăm năm mươi độ là mềm nhanh, nên khi trở về phải che kín.", "Rockets like it for cold tanks; past 150 degrees it softens fast, so for the way home it must be fully shielded.")],
    titanium: [L("Rất bền, nhưng bốc cháy trong ôxy lỏng", "Very strong, but it burns in liquid oxygen"), L("Một va chạm trong ôxy lỏng có thể làm titan bốc cháy, nên không dùng làm bình ôxy.", "A blow in liquid oxygen can set titanium alight, so it cannot be the oxygen tank.")],
    carbon: [L("Nhẹ nhất, nhưng không chịu được lửa", "Lightest of all, but not in fire"), L("Nhựa nền mềm rồi cháy ở vài trăm độ, và ôxy lỏng ngấm vào vết nứt nhỏ.", "Its resin softens and chars at a few hundred degrees, and liquid oxygen is a hazard to it.")],
    inconel: [L("Giữ sức ở nhiệt độ cao, nhưng nặng", "Keeps its strength hot, but heavy"), L("Dành cho bơm tua bin và đường ống nóng trong động cơ, không dành cho vỏ.", "It belongs in turbopumps and hot ducts, not in the hull.")],
    copper: [L("Dẫn nhiệt cực tốt, nên làm buồng đốt", "Carries heat so well that chambers are made of it"), L("Nhiên liệu lạnh chảy trong rãnh mang nhiệt đi trước khi đồng kịp chảy.", "Cold fuel in its channels takes the heat away before the copper can melt.")],
    ceramic: [L("Chịu lửa, nhưng giòn", "Stands the fire, but it is brittle"), L("Không kéo dài chút nào trước khi vỡ, nên chỉ làm lớp che, cài trên chốt để vỏ co giãn bên dưới.", "It gives no warning before it breaks, so it only shields, clipped on pins so that the skin can move beneath.")],
    cmc: [L("Chịu nóng như gốm, dai hơn gốm", "Hot like a ceramic, tougher than one"), L("Sợi bắc cầu qua vết nứt. Dùng cho mép cánh và phần loe của miệng phun.", "Fibres bridge the cracks. Used for leading edges and nozzle extensions.")],
    max: [L("Gốm biết tự liền vết nứt khi nung nóng", "A ceramic that closes its own cracks when heated"), L("Ở khoảng một nghìn hai trăm độ, nhôm trong tinh thể ôxy hóa và lấp kín vết nứt hẹp. Đang ở phòng thí nghiệm.", "Near 1200 degrees the aluminium in it oxidises and fills a narrow crack. It is still in the laboratory.")],
    akasha: [L("Đây là vật liệu hư cấu", "This material is made up"), L("Akasha chỉ có trong truyện của trang tàu sao: không ai chế được, mọi con số của nó là tưởng tượng.", "Akasha exists only in the story of the starship page: nobody can make it and all its numbers are invented.")],
  };
  const LOXT = { true: L("Được", "Yes"), false: L("Không an toàn", "Not safe") };

  const api = { DATA, COLD, ROOM, RED, props, curve, stressAt, heatStep, dipStep, wall, specific, NAMES, FIND };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (!root || !root.ShipStations) return;

  /* ------------------------------------------------------------- in the browser ---------------------------------- */
  const T = root.THREE, K = root.FilmKit, FX = root.LabFX;
  const calm = root.matchMedia("(prefers-reduced-motion: reduce)");
  const ORDER = ["steel", "alli", "titanium", "carbon", "inconel", "copper", "ceramic", "cmc", "max", "akasha"];
  const LINECOL = { steel: "#e8e2d8", alli: "#7fd0ff", titanium: "#e0a96a", carbon: "#8f8cff", inconel: "#d7d25f", copper: "#ff8a5c", ceramic: "#ffffff", cmc: "#8fe0a8", max: "#d99bff", akasha: "#66e0d0" };

  root.ShipStations.material = {
    build(kit) {
      const C = kit.C, back = new T.Scene(), rig = new T.Group(), P0 = new T.Vector3(21, -2.8, -17), YAW = Math.atan2(P0.x, P0.z);
      rig.position.copy(P0); rig.rotation.y = YAW; back.add(rig);
      const st = { id: ORDER.includes(kit.mem.mat) ? kit.mem.mat : "steel", mode: "look", temp: "room", chart: false, run: 0, e: 0, broke: false, plate: ROOM, torch: false, dip: false, time: 0 };
      const trace = [];
      let hall = null, model = null, clock = 0, drawn = "", stale = 0;
      const M = (id) => C.material(id), lang = () => kit.ctx.lang(), say = (o) => o[lang()];
      const tempK = () => (st.temp === "cold" ? COLD : st.temp === "red" ? RED : ROOM);
      const samples = {}, things = {};

      /* ---- the chart ----
         a flat canvas over the picture, not a board in the scene: it keeps its pixels, whatever the lens does */
      const cv = document.createElement("canvas"); cv.id = "ship-chart"; cv.setAttribute("role", "img");
      cv.style.cssText = "position:fixed;z-index:2;pointer-events:none;border-radius:10px;background:rgba(8,11,18,.9);box-shadow:0 0 0 1px rgba(255,255,255,.12),0 10px 30px rgba(0,0,0,.45);display:none";
      const g2 = cv.getContext("2d");
      const dec = (v, d) => v.toLocaleString(lang() === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d });
      const F = (px, bold) => (bold ? "600 " : "") + px + "px system-ui, sans-serif";
      let CW = 360, CH = 220;
      function axes(title, yl, xl, xr, yr, xticks, yticks, pad, big, bigCol, root2) {
        const X = (v) => 40 + (v - xr[0]) / (xr[1] - xr[0]) * (CW - 40 - pad), up = root2 ? (v) => Math.sqrt(Math.max(0, v) / yr[1]) : (v) => (v - yr[0]) / (yr[1] - yr[0]), Y = (v) => CH - 34 - up(v) * (CH - 34 - 46);
        g2.clearRect(0, 0, CW, CH);
        g2.textBaseline = "alphabetic"; g2.textAlign = "right";
        let room = CW - 20;
        if (big) { g2.font = F(14, true); g2.fillStyle = bigCol || "#fff"; g2.fillText(big, CW - 10, 18); room -= g2.measureText(big).width + 10; }
        g2.textAlign = "left"; g2.font = F(13, true); g2.fillStyle = "#ffe8b5"; g2.fillText(title, 10, 18, room);
        g2.font = F(11); g2.fillStyle = "#b9c6dc"; g2.fillText(yl, 10, 34);
        g2.textAlign = "right"; g2.fillText(xl, CW - 10, CH - 6);
        g2.lineWidth = 1; g2.strokeStyle = "rgba(160,180,210,.2)"; g2.fillStyle = "#a9b6cc";
        for (const x of xticks) { g2.beginPath(); g2.moveTo(X(x[0]), Y(yr[0])); g2.lineTo(X(x[0]), Y(yr[1])); g2.stroke(); g2.textAlign = "center"; g2.fillText(x[1], X(x[0]), CH - 20); }
        for (const y of yticks) { g2.beginPath(); g2.moveTo(X(xr[0]), Y(y[0])); g2.lineTo(X(xr[1]), Y(y[0])); g2.stroke(); g2.textAlign = "right"; g2.fillText(y[1], 36, Y(y[0]) + 4); }
        return { X, Y };
      }
      function line(pts, a, col, w) { g2.strokeStyle = col; g2.lineWidth = w; g2.lineJoin = "round"; g2.lineCap = "round"; g2.beginPath(); pts.forEach((p, i) => (i ? g2.lineTo(a.X(p[0]), a.Y(p[1])) : g2.moveTo(a.X(p[0]), a.Y(p[1])))); g2.stroke(); }
      /* names at the ends of curves: each takes the nearest free place, with a hair line back if it had to move */
      function names(list) {
        const used = [];
        for (const n of list) {
          g2.font = F(11, n.bold);
          const w = g2.measureText(n.text).width;
          let best = null;
          for (let k = 0; k < 120 && !best; k++) {
            const ring = Math.floor(k / 6), side = k % 6, dy = [0, -1, 1, -2, 2, 3][side] * 12 - (ring % 2 ? 0 : 0), dx = -Math.floor(ring / 1) * 16;
            const x = Math.max(42, Math.min(CW - w - 3, n.x + 4 + dx)), y = Math.max(48, Math.min(CH - 37, n.y + 4 + dy));
            if (!used.some((u) => x < u[0] + u[2] + 3 && x + w + 3 > u[0] && Math.abs(y - u[1]) < 12)) best = [x, y];
          }
          if (!best) best = [Math.min(CW - w - 3, n.x + 4), n.y + 4];
          used.push([best[0], best[1], w]);
          if (Math.hypot(best[0] - n.x - 4, best[1] - n.y - 4) > 14) { g2.strokeStyle = "rgba(200,210,230,.35)"; g2.lineWidth = 1; g2.beginPath(); g2.moveTo(n.x, n.y); g2.lineTo(best[0], best[1] - 4); g2.stroke(); }
          g2.textAlign = "left"; g2.fillStyle = n.col; g2.fillText(n.text, best[0], best[1]);
        }
      }
      function draw() {
        const m = M(st.id), dpr = Math.min(3, root.devicePixelRatio || 1);
        const key = [lang(), st.id, st.mode, st.temp, st.chart, st.e.toFixed(4), st.broke, st.plate.toFixed(0), trace.length, CW, CH, dpr].join("|");
        if (key === drawn) return;
        drawn = key;
        if (cv.width !== Math.round(CW * dpr) || cv.height !== Math.round(CH * dpr)) { cv.width = Math.round(CW * dpr); cv.height = Math.round(CH * dpr); }
        g2.setTransform(dpr, 0, 0, dpr, 0, 0);
        const col = LINECOL[st.id];
        let title;
        if (st.chart || st.mode === "look") {
          title = say(L("Độ bền theo nhiệt độ", "Strength against temperature"));
          const a = axes(title, say(L("Bền kéo, MPa", "Ultimate strength, MPa")), "°C", [-196, 1800], [0, 2000], [[-196, "-196"], [500, "500"], [1100, "1100"], [1800, "1800"]], [0, 100, 500, 1000, 2000].map((v) => [v, dec(v, 0)]), 52, null, null, true);   // a root scale opens out the weak ones
          const ends = [];
          for (const id of ORDER.filter((i) => i !== st.id).concat(st.id)) {
            const pts = [];
            for (let t = -196; t <= 1800; t += 10) { const u = props(M(id), t + 273.15).u / 1e6; pts.push([t, u]); if (u < 30) break; }
            const me = id === st.id;
            line(pts, a, me ? col : "rgba(160,170,188,.55)", me ? 3.5 : 1);
            /* the name stands where the curve leaves the sheet or has fallen to a fifth of its best */
            const top = Math.max(...pts.map((p) => p[1]));
            let e = pts[pts.length - 1];
            for (const p of pts) if (p[0] > 0 && p[1] < Math.max(60, top * 0.16)) { e = p; break; }
            ends.push({ x: a.X(e[0]), y: a.Y(e[1]), text: say(SHORT[id]), col: me ? col : "#aab4c6", bold: me });
          }
          names([ends.pop()].concat(ends.sort((p, q) => p.x - q.x)));
        } else if (st.mode === "pull") {
          const all = [COLD, ROOM, RED].map((t) => curve(m, t));
          const xmax = Math.max(...all.map((c) => c.el)) * 1.04 * 100, ymax = Math.max(1, Math.max(...all.map((c) => c.u)) * 1.12 / 1e6);
          const nice = (v) => { const e = Math.pow(10, Math.floor(Math.log10(v / 3))), f = v / 3 / e; return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * e; };
          const ticks = (max, d) => { const step = nice(max), o = []; for (let v = 0; v <= max * 1.001; v += step) o.push([v, dec(v, d)]); return o; };
          const k = st.temp === "cold" ? 0 : st.temp === "room" ? 1 : 2, c = all[k], now = Math.min(st.e, c.el), stress = stressAt(c, now) / 1e6;
          const hue = ["#6cc4ff", "#f1ece2", "#ff7a45"];
          const big = st.broke ? say(c.u > 0 ? L("Đứt", "Broken") : L("Đã chảy", "Gone")) + " · " + dec(c.u / 1e6, 0) + " MPa" : dec(stress, 0) + " MPa";
          const a = axes(say(NAMES[st.id]), say(L("Ứng suất, MPa", "Stress, MPa")), say(L("Độ giãn, %", "Strain, %")), [0, xmax], [0, ymax], ticks(xmax, xmax < 3 ? 1 : 0), ticks(ymax, 0), 50, big, st.broke ? "#ff8a70" : hue[k]);
          const pc = (cc) => cc.pts.map((p) => [p[0] * 100, p[1] / 1e6]), ends = [], lab = ["-196 °C", "20 °C", "800 °C"];
          all.forEach((cc, i) => {
            const pts = pc(cc), e = pts[pts.length - 1];
            line(pts, a, i === k ? hue[i] + "55" : "rgba(160,170,188,.6)", i === k ? 2 : 1);
            ends.push({ x: a.X(e[0]), y: a.Y(e[1]), text: lab[i], col: i === k ? hue[i] : "#aab4c6", bold: i === k });
          });
          const done = pc(c).filter((p) => p[0] <= now * 100); done.push([now * 100, stress]);
          line(done, a, hue[k], 3.5);
          g2.fillStyle = hue[k]; g2.beginPath(); g2.arc(a.X(now * 100), a.Y(stress), 5, 0, 7); g2.fill();
          names([ends[k]].concat(ends.filter((e, i) => i !== k)));
        } else {
          const p = props(m, st.plate), d = DATA[st.id], dip = st.mode === "dip", xmax = dip ? 60 : 90;
          const top = dip ? 300 : Math.max(1500, Math.ceil((st.plate - 273) / 500) * 500);
          const big = dec(dip ? st.plate : st.plate - 273.15, 0) + (dip ? " K" : " °C");
          const a = axes(say(NAMES[st.id]), say(dip ? L("Nhiệt độ tấm, K", "Plate temperature, K") : L("Nhiệt độ tấm, °C", "Plate temperature, °C")), say(L("Thời gian, giây", "Time, seconds")), [0, xmax], [0, top],
            [0, xmax / 3, 2 * xmax / 3, xmax].map((v) => [v, dec(v, 0)]), [0, 1, 2, 3].map((i) => [top * i / 3, dec(top * i / 3, 0)]), 14, big, dip ? "#8fd0ff" : "#ffc270");
          if (!dip && d.melt - 273 < top) { line([[0, d.melt - 273], [xmax, d.melt - 273]], a, "#ff5a48", 1.5); g2.font = F(11); g2.fillStyle = "#ff9a88"; g2.textAlign = "right"; g2.fillText(say(st.id === "carbon" ? L("nhựa cháy", "resin chars") : L("chảy hoặc phân hủy", "melts or breaks down")), a.X(xmax), a.Y(d.melt - 273) - 4); }
          if (trace.length > 1) line(trace.map((q) => [q[0], Math.max(0, dip ? q[1] : q[1] - 273.15)]), a, dip ? "#6cc4ff" : "#ffb04a", 3.5);
          g2.font = F(11); g2.fillStyle = "#c6d2e6"; g2.textAlign = "right";
          g2.fillText(say(L("bền so với 20 °C: ", "strength, against 20 °C: ")) + dec(Math.min(999, p.u / m.u * 100), 0) + " %", CW - 10, 34);
        }
        cv.setAttribute("aria-label", title || say(NAMES[st.id]));
      }

      /* ---- the free part of the screen, and where the chart and the thing looked at go in it ---- */
      const rectOf = (id) => { const e = document.getElementById(id); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width && r.height ? r : null; };
      function frameUp() {
        const w = innerWidth, h = innerHeight, tall = h > w, panel = rectOf("panel"), cap = rectOf("narration"), capH = cap ? Math.max(0, h - cap.top) : 0;
        const covered = Math.min(h * 0.6, Math.max(panel ? Math.min(panel.height, h * 0.5) : 0, capH));
        const free = tall ? w / Math.max(120, h - covered) : panel ? Math.max(180, panel.left) / h : w / h;
        const factor = Math.min(2.1, Math.max(1, 1.25 / free) * (tall ? 1.25 : 1));   // the same as lab.js
        const cx = tall || !panel ? w / 2 : panel.left / 2, cy = tall ? h / 2 - (covered ? covered / 2 - (panel ? 22 : 0) : 0) : h / 2 - capH / 2 + (panel ? 14 : 0);
        const top = 56, right = tall || !panel ? w : panel.left, bottom = Math.min(tall && panel ? panel.top : h, cap ? cap.top : h) - 6;
        const on = st.chart || st.mode !== "look";
        let chart = null, box = { x: 10, y: top, w: right - 20, h: bottom - top };
        if (on) {
          if (tall) {
            const ch = Math.max(150, Math.min(236, (bottom - top) * 0.54));
            chart = { x: 8, y: top, w: w - 16, h: ch };
            box = { x: 16, y: top + ch + 6, w: w - 32, h: Math.max(90, bottom - top - ch - 6) };
          } else if (h < 500) {
            const cw = Math.min(300, (right - 16) * 0.64), ch = Math.min(232, bottom - top);
            chart = { x: 8, y: top + Math.max(0, (bottom - top - ch) / 2), w: cw, h: ch };
            box = { x: cw + 14, y: top, w: Math.max(100, right - cw - 20), h: bottom - top };
          } else {
            const cw = Math.min(520, right * 0.48), ch = cw * 0.66;
            chart = { x: right - cw - 16, y: top + (bottom - top - ch) / 2, w: cw, h: ch };
            box = { x: 20, y: top + 20, w: right - cw - 56, h: bottom - top - 40 };
          }
        }
        return { w, h, tall, factor, cx, cy, chart, box };
      }
      function placeChart(f) {
        const c = f.chart;
        cv.style.display = c ? "block" : "none";
        if (!c) return;
        CW = Math.round(c.w); CH = Math.round(c.h);
        cv.style.left = Math.round(c.x) + "px"; cv.style.top = Math.round(c.y) + "px"; cv.style.width = CW + "px"; cv.style.height = CH + "px";
      }

      /* ---- the specimens ---- */
      const hotGlow = (T_) => { const c = K.hot(Math.max(1000, T_)), k = Math.pow(Math.max(0, T_ - 780) / 700, 2.2) * 3.2; return [c[0] * k, c[1] * k * (T_ < 1300 ? 0.55 : 0.85), c[2] * k * (T_ < 1300 ? 0.2 : 0.6)]; };
      function specimenMat(env) {
        return new T.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.3, envMap: env, emissive: 0x000000, side: T.DoubleSide });
      }
      function dress(mat, id, T_) {
        const s = root.ShipModel.SKINS[id];
        mat.color.setRGB(...s[0]); mat.metalness = s[1]; mat.roughness = Math.min(0.7, s[2] + 0.12);
        if (id === "akasha") mat.color.setRGB(0.45, 0.75, 0.72);
        const frost = Math.max(0, Math.min(1, (260 - T_) / 120));
        mat.color.lerp(new T.Color(0.7, 0.76, 0.85), frost * 0.75); mat.metalness *= 1 - frost * 0.8; mat.roughness = mat.roughness + (0.8 - mat.roughness) * frost;
        mat.emissive.setRGB(...hotGlow(T_));
      }
      /* the test bar: a flat dog bone, 40 cm; its two halves meet at the neck */
      const NY = 33, bar = new T.Group(), halves = [];
      let barMat = null;
      function barGeo() {
        const g = new T.BoxGeometry(1, 1, 1, 1, NY - 1, 1);
        g.userData.base = g.attributes.position.array.slice();
        return g;
      }
      function shapeBar(c, e, broke) {
        const L0 = 0.20, ep = c.ep, neck = e > ep ? Math.min(1, (e - ep) / Math.max(1e-6, c.el - ep)) : 0, stretch = Math.min(e, c.el);
        const molten = c.u <= 0;
        halves.forEach((m, k) => {
          const a = m.geometry.attributes.position, b = m.geometry.userData.base, s = k ? 1 : -1;
          for (let i = 0; i < a.count; i++) {
            const f = b[i * 3 + 1] + 0.5;                       // 0 at the neck, 1 at the far end of this half
            const d = f * 0.22;                                  // distance from the middle
            const wide = d < 0.10 ? 0.034 : d < 0.135 ? 0.034 + (0.068 - 0.034) * (1 - Math.cos((d - 0.10) / 0.035 * Math.PI)) / 2 : 0.068;
            const local = Math.exp(-((d / 0.026) ** 2)), thin = 1 - stretch * 0.45 * (d < 0.12 ? 1 : 0) - neck * 0.42 * local;
            const jag = broke && f < 0.001 ? (((i * 7919) % 13) / 13 - 0.5) * (c.el < 0.02 ? 0.03 : 0.012) : 0;
            const y = s * (d + jag + stretch * L0 * Math.min(1, d / 0.10) * 0.5) + (broke ? s * 0.014 : 0);
            let x = b[i * 3] * wide * thin, z = b[i * 3 + 2] * 0.016 * thin, yy = y;
            if (molten) { const slump = Math.exp(-((d / 0.07) ** 2)); x *= 1 - 0.5 * slump; z *= 1 + 1.2 * slump; yy -= slump * 0.02; }
            a.setXYZ(i, x, yy + (k ? stretch * L0 * 0.5 : stretch * L0 * 0.5), z);
          }
          a.needsUpdate = true; m.geometry.computeVertexNormals();
        });
      }

      /* the plate of the torch and of the nitrogen */
      let plate = null, plateMat = null, holder = null, flame = null, mist = null, liquid = null, torchLight = null, keyLight = null, plies = [];
      const heatU = { uHot: { value: ROOM }, uOn: { value: 0 }, uChar: { value: 0 } };
      /* one heat balance gives the temperature at the spot; the fall of it towards the edges is drawn */
      function heatedMat(env) {
        const m = specimenMat(env);
        m.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, heatU);
          s.vertexShader = "varying vec3 vPl;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vPl = position;");
          s.fragmentShader = `varying vec3 vPl; uniform float uHot, uOn, uChar;
            float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
            float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
          ` + s.fragmentShader
            .replace("#include <color_fragment>", `#include <color_fragment>
              float nz = vn(vPl.xy * 60.) * .65 + vn(vPl.xy * 190.) * .35;
              float spot = exp(-dot(vPl.xy, vPl.xy) / .0075);
              float tl = 293. + (uHot - 293.) * (.3 + .7 * spot) * uOn;
              float temper = uOn * (1. - uChar) * smoothstep(480., 620., tl + 40. * nz);
              vec3 oxide = mix(vec3(1.0, .72, .34), vec3(.42, .26, .62), smoothstep(600., 760., tl));
              oxide = mix(oxide, vec3(.30, .42, .62), smoothstep(760., 900., tl));
              oxide = mix(oxide, vec3(.34, .31, .29), smoothstep(880., 1050., tl));
              diffuseColor.rgb *= mix(vec3(1.), oxide, temper * .85);
              float weave = .75 + .5 * step(.5, fract((floor(vPl.x * 170.) + floor(vPl.y * 170.)) * .5));
              float charK = uChar * uOn * smoothstep(520., 640., tl + 140. * (nz - .5));
              diffuseColor.rgb = mix(diffuseColor.rgb * mix(1., weave, uChar), vec3(.008, .007, .006) * weave, charK);
              diffuseColor.rgb += vec3(.22, .2, .18) * charK * smoothstep(.72, .95, nz) * smoothstep(700., 900., tl);`)
            .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .95, charK); roughnessFactor = mix(roughnessFactor, .55, temper * .6);")
            .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n metalnessFactor *= 1. - charK;")
            .replace("#include <emissivemap_fragment>", `float gk = pow(max(0., tl - 760.) / 650., 2.2) * 2.4;
              totalEmissiveRadiance += gk * vec3(1., .05 + .6 * smoothstep(950., 2000., tl), .012 + .5 * smoothstep(1400., 2700., tl)) * (.85 + .3 * nz);
              float burn = uChar * uOn * smoothstep(700., 900., tl);
              float crack = 1. - smoothstep(.02, .09, abs(vn(vPl.xy * 34. + 3.) - .5));
              totalEmissiveRadiance += burn * vec3(1., .24, .025) * (2.6 * smoothstep(.6, .88, vn(vPl.xy * 110. + 7.)) * (.25 + spot) + 1.7 * crack * spot + .32 * spot * spot);`);
        };
        m.customProgramCacheKey = () => "ship-heated";
        return m;
      }
      /* a charred laminate opens: the outer plies lift and curl away from the face */
      function makePlies(env) {
        for (let k = 0; k < 3; k++) {
          const g = new T.PlaneGeometry(0.3 - k * 0.04, 0.34 - k * 0.05, 8, 14); g.userData.base = g.attributes.position.array.slice();
          const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: new T.Color(0.09, 0.08, 0.07).multiplyScalar(1 + k * 0.55), roughness: 0.42, metalness: 0.3, side: T.DoubleSide, envMap: env }));
          m.userData.k = k; m.visible = false; plate.add(m); plies.push(m);
        }
      }
      let peeled = -1;
      function peel(amount) {
        for (const p of plies) p.visible = amount > 0.02;
        if (Math.abs(amount - peeled) < 0.005) return;
        peeled = amount;
        for (const p of plies) {
          const k = p.userData.k, a = p.geometry.attributes.position, b = p.geometry.userData.base, hgt = 0.34 - k * 0.05, side = k % 2 ? -1 : 1;
          for (let i = 0; i < a.count; i++) {
            const x = b[i * 3], y = b[i * 3 + 1], f = Math.max(0, y / hgt + 0.5 - 0.36 + side * x * 1.3);
            a.setXYZ(i, x + side * 0.012 * amount * k, y - 0.05 * amount * f * f, 0.0095 + k * 0.0015 + amount * f * f * (0.11 + 0.08 * k) + 0.004 * amount * Math.sin(x * 90 + y * 60 + k));
          }
          a.needsUpdate = true; p.geometry.computeVertexNormals();
        }
      }
      /* a gas torch: a short sharp blue cone at the mouth, then burnt gas that is almost clear */
      const flameMat = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uN: { value: K.noiseBlock() }, uCore: { value: 0 } },
        vertexShader: "out vec3 n, e, p; void main(){ p = position; n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); e = -q.xyz; gl_Position = projectionMatrix * q; }",
        fragmentShader: "precision highp sampler3D; uniform sampler3D uN; uniform float uT, uCore; in vec3 n, e, p; out vec4 o; void main(){ float a = abs(dot(normalize(n), normalize(e))); float fl = texture(uN, vec3(p.x * 8. - uT * 3.3, p.y * 13., p.z * 13.)).r; float s = clamp(p.x / .41, 0., 1.); vec3 plume = mix(vec3(.05, .13, .55), vec3(.16, .07, .09), smoothstep(.25, .85, s)) * pow(a, 2.5) * (.35 + 1.1 * fl) * smoothstep(1., .7, s) * smoothstep(0., .05, s); o = vec4(plume, 1.); }" });
      const coreMat = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: flameMat.uniforms,
        vertexShader: "out vec3 n, e, p; void main(){ p = position; n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); e = -q.xyz; gl_Position = projectionMatrix * q; }",
        fragmentShader: "uniform float uT; in vec3 n, e, p; out vec4 o; void main(){ float a = abs(dot(normalize(n), normalize(e))); float s = clamp(p.x / .14, 0., 1.); o = vec4(vec3(.08, .42, 1.5) * (pow(1. - a, 1.5) * .9 + .35) * (1. - .55 * s) + vec3(.5, .8, 1.) * pow(a, 6.) * (1. - s) * .5, 1.); }" });
      const cone = (rows, mat) => new T.Mesh(new T.LatheGeometry(rows.map((r) => new T.Vector2(r[1], r[0])), 28).rotateZ(-Math.PI / 2), mat);
      function mistPoints(n) {
        const g = new T.BufferGeometry(), p = new Float32Array(n * 3), r = K.rng(5);
        const seed = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) seed[i] = r();
        g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aS", new T.BufferAttribute(seed, 3));
        /* cold vapour is heavier than air: over the rim, down the side, out across the stand and off its edge */
        const m = K.mat({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uK: { value: 1 }, uH: { value: 800 } },
          vertexShader: "in vec3 aS; uniform float uT, uK, uH; out float a; void main(){ float t = fract(aS.x + uT * (.13 + .07 * aS.y)); float ang = aS.z * 6.2832 + sin(uT * .5 + aS.y * 9.) * .25 * t; float r, y; if (t < .2) { float f = t / .2; r = mix(.2 * sqrt(aS.y), .29, f * f); y = .455 + .035 * sin(f * 3.14159); } else if (t < .52) { float f = (t - .2) / .32; r = .29 + .045 * f + .02 * aS.y * f; y = mix(.455, .03, f * f * .6 + f * .4); } else { float f = (t - .52) / .48; r = .33 + f * (.35 + .5 * aS.y); y = .025 + .02 * aS.y - max(0., r - .4) * 1.5; } vec3 q = vec3(cos(ang) * r, y, sin(ang) * r); vec4 v = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = uH * (.13 + .2 * t) / -v.z; a = smoothstep(0., .08, t) * smoothstep(1., .62, t) * .014 * uK; }",
          fragmentShader: "in float a; out vec4 o; void main(){ float d = length((gl_PointCoord - .5) * vec2(1., 2.3)) * 2.; o = vec4(vec3(.62, .69, .82), a * exp(-d * d * 2.5) * smoothstep(1.2, .8, d)); }" });
        const s = new T.Points(g, m); s.frustumCulled = false; s.renderOrder = 6; return s;
      }

      const ready = Promise.all([kit.hall(), kit.model(), root.ShipModel.unpack(kit, "material.bin")]).then(([h, mo, head]) => {
        hall = h; model = mo;
        const mat = mo.surface({ side: T.DoubleSide });
        mat.envMapIntensity = 1.35;
        for (const { e, g } of head.list) { const m = new T.Mesh(g, mat); m.frustumCulled = false; things[e.name] = m; }
        ORDER.forEach((id) => {
          const holderG = new T.Group(), p = things.plinth.clone(), s = things[id];
          s.position.y = 0.92; holderG.add(p, s); rig.add(holderG); samples[id] = holderG;
        });
        rig.add(things.machine, things.crosshead, things.torch, things.dewar);
        barMat = specimenMat(h.env);
        for (let k = 0; k < 2; k++) { const m = new T.Mesh(barGeo(), barMat); m.frustumCulled = false; halves.push(m); bar.add(m); }
        rig.add(bar);
        plateMat = heatedMat(h.env);
        plate = new T.Mesh(new T.BoxGeometry(0.34, 0.42, 0.016), plateMat); rig.add(plate); makePlies(h.env);
        holder = new T.Group();
        const steel = new T.MeshStandardMaterial({ color: 0x6a6c70, metalness: 1, roughness: 0.35, envMap: h.env });
        const rod = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.5, 10), steel); rod.position.y = 0.37; holder.add(rod);
        const grip = new T.Mesh(new T.BoxGeometry(0.1, 0.05, 0.035), steel); grip.position.y = 0.13; holder.add(grip);
        rig.add(holder);
        flame = new T.Group();
        flame.add(cone([[0, 0.014], [0.04, 0.017], [0.09, 0.01], [0.14, 0.0005]], coreMat), cone([[0, 0.016], [0.08, 0.032], [0.2, 0.048], [0.32, 0.058], [0.41, 0.07]], flameMat));
        rig.add(flame);
        torchLight = new T.PointLight(0xff7830, 0, 1.6, 2); rig.add(torchLight);
        keyLight = new T.PointLight(0xfff0dc, 1.6, 4.5, 1.5); rig.add(keyLight);
        liquid = new T.Mesh(new T.CircleGeometry(0.224, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x9fc4e0, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.72, envMap: h.env }));
        rig.add(liquid);
        mist = mistPoints(1100); rig.add(mist);
        layout();
      });

      /* ---- where things stand, in the station's own ground: x right, z towards the eye ---- */
      const AT = { look: [0, 0, 1.1], pull: [0, 0, 0], torch: [2.7, 0, 0.5], dip: [-2.7, 0, 0.5] };
      function layout() {
        const tall = innerHeight > innerWidth;
        let k = 0;
        for (const id of ORDER) {
          const s = samples[id];
          if (id === st.id) { s.position.set(...AT.look); s.visible = st.mode === "look"; }
          else { const a = (k - 4) / 4; s.position.set(a * 3.6, 0, -1.7 - Math.abs(a) * -0.5 - (k % 2) * 0.55); s.visible = true; k++; }
          if (st.mode !== "look" && id !== st.id) s.position.z -= 1.2;
          s.visible = s.visible || id !== st.id;
        }
        things.machine.position.set(...AT.pull);
        const [tx, , tz] = AT.torch, [dx, , dz] = AT.dip;
        things.torch.position.set(tx - 0.34, 1.32, tz);
        flame.position.set(tx - 0.34, 1.32, tz);
        things.dewar.position.set(dx, 0.92, dz);
        if (!things.stands) {
          things.stands = [things.plinth.clone(), things.plinth.clone()]; rig.add(...things.stands);
        }
        things.stands[0].position.set(tx, 0, tz); things.stands[1].position.set(dx, 0, dz);
        liquid.position.set(dx, 0.92 + 0.34, dz); mist.position.set(dx, 0.92, dz);
      }

      function restart() { st.e = 0; st.broke = false; st.run = 0; trace.length = 0; clock = 0; }
      function pick(id) {
        st.id = id; restart(); st.plate = ROOM;
        const m = M(id);
        if (m.role === "shell" || m.role === "story") { kit.mem.mat = id; if (model) model.setMaterial(id); kit.tell("material"); }
        if (samples[id]) layout();
      }
      function mode(v) {
        st.mode = v; restart(); st.plate = v === "dip" ? ROOM : ROOM; st.torch = v === "torch"; st.dip = v === "dip";
        if (v === "pull") st.run = 1;
        if (samples.steel) layout();
      }

      /* this station looks at small things: the shed, the ship and the lamps in the air step back, and come back on leaving.
         On the weakest phones what stands behind the samples is left out altogether. */
      const hushed = [];
      function quiet(on) {
        if (!on) { for (const undo of hushed.splice(0).reverse()) undo(); return; }
        const set = (o, k, v) => { const was = o[k]; o[k] = v; hushed.push(() => { o[k] = was; }); };
        const seen = new Set();
        for (const g of [hall.group, model.group]) g.traverse((o) => {
          if (o.isDirectionalLight) set(o, "intensity", o.intensity * 0.3);
          const m = o.material;
          if (o.isMesh && m && m.blending === T.AdditiveBlending) set(o, "visible", false);
          else if (m && m.isMeshStandardMaterial && !seen.has(m)) { seen.add(m); set(m, "envMapIntensity", m.envMapIntensity * 0.3); }
        });
        if (K.tier === 0) { set(model.group, "visible", false); for (const k in hall.gear) set(hall.gear[k], "visible", false); }
      }

      const labels = [], tagV = [];
      const S = {
        ready, back, expo: 0.95, bloom: 0.035, labels,
        grade: { lift: [0, 0, 0.002], gamma: [0.94, 0.94, 0.95], gain: [1.02, 1, 0.98], sat: 1.05 },
        dof: { focus: 3, range: 1.1, amount: 0.0045 },
        state: st,
        enter() {
          back.add(hall.group, model.group); hall.dim(0.3); quiet(true); document.body.appendChild(cv);
          model.explode(0); model.cut(0); model.fill(0, 0); model.setMaterial(kit.mem.mat);
          if (ORDER.includes(kit.mem.mat) && M(st.id).role === "shell") st.id = kit.mem.mat;
          layout(); drawn = "";
        },
        leave() { if (hall) { hall.dim(1); quiet(false); } cv.remove(); },
        frame(dt, t, view, cam) {
          clock += dt; st.time += calm.matches ? 0 : dt;
          const m = M(st.id), tall = innerHeight > innerWidth;
          if ((stale += dt) > 0.4) { stale = 0; layout(); }
          /* the pull: the crosshead moves at a steady pace; the whole curve takes six seconds */
          const c = curve(m, tempK());
          if (st.mode === "pull" && st.run) {
            st.run += dt;
            if (st.run > 2.2 && !st.broke) {
              st.e = Math.min(c.el, st.e + c.el * dt / 6);
              if (st.e >= c.el) { st.broke = true; if (kit.ctx.sound && c.u > 0) kit.ctx.sound.thud(Math.min(1, c.u / 6e8)); }
            }
          } else if (st.mode !== "pull") { st.e = 0; st.broke = false; }
          if (st.mode === "torch" && clock < 90) { st.plate = heatStep(m, st.plate, dt * 4, true); if (!trace.length || clock * 4 - trace[trace.length - 1][0] > 0.6) if (clock * 4 <= 90) trace.push([clock * 4, st.plate]); }
          if (st.mode === "dip") {
            if (clock > 1.6) st.plate = dipStep(m, st.plate, dt * 1.6);
            const tt = Math.max(0, clock - 1.6) * 1.6; if (tt <= 60 && (!trace.length || tt - trace[trace.length - 1][0] > 0.35)) trace.push([tt, st.plate]);
          }
          if (samples.steel) {
            things.crosshead.visible = things.machine.visible = bar.visible = st.mode === "pull";
            const stretch = st.mode === "pull" ? Math.min(st.e, c.el) * 0.20 + (st.broke ? 0.028 : 0) : 0;
            const barT = st.mode === "pull" ? tempK() : ROOM;
            bar.position.set(AT.pull[0], 1.36, AT.pull[2]); things.crosshead.position.set(AT.pull[0], 1.555 + stretch, AT.pull[2]);
            shapeBar(c, st.mode === "pull" ? st.e : 0, st.broke);
            dress(barMat, st.id, barT);
            const [tx, , tz] = AT.torch, [dx, , dz] = AT.dip;
            plate.visible = holder.visible = st.mode === "torch" || st.mode === "dip";
            heatU.uOn.value = st.mode === "torch" ? 1 : 0; heatU.uHot.value = st.plate; heatU.uChar.value = st.id === "carbon" ? 1 : 0;
            let open = 0;
            if (st.mode === "torch") {
              const d = DATA[st.id], melted = st.plate >= d.melt - 1 && st.id !== "carbon";
              /* turned half to the flame and half to the eye */
              plate.position.set(tx + 0.07, 1.32 - (melted ? 0.05 : 0), tz); plate.rotation.set(0, -0.87, 0); plate.scale.set(1, melted ? 0.72 : 1, melted ? 1.8 : 1);
              holder.position.set(tx + 0.07, 1.24, tz); holder.rotation.z = Math.PI;
              dress(plateMat, st.id, ROOM);
              if (st.id === "carbon") open = Math.max(0, Math.min(1, (st.plate - 640) / 420));
            } else if (st.mode === "dip") {
              const down = Math.min(1, Math.max(0, (clock - 0.4) / 1.2));
              plate.position.set(dx, 1.72 - down * 0.47, dz); plate.rotation.set(0, 0.35, 0); plate.scale.set(0.6, 0.62, 0.8);
              holder.position.set(dx, plate.position.y, dz); holder.rotation.z = 0;
              dress(plateMat, st.id, st.plate);
            }
            peel(open);
            things.torch.visible = st.mode === "torch";
            things.dewar.visible = liquid.visible = mist.visible = st.mode === "dip";
            things.stands[0].visible = st.mode === "torch"; things.stands[1].visible = st.mode === "dip";
            flame.visible = st.mode === "torch";
            torchLight.intensity = st.mode === "torch" ? Math.min(1.4, 0.25 + Math.max(0, st.plate - 800) / 500) + (calm.matches ? 0 : 0.05 * Math.sin(st.time * 23)) : 0; torchLight.position.set(tx - 0.08, 1.34, tz + 0.16);
            { const p = AT[st.mode]; keyLight.position.set(p[0] + 0.7, 2.5, p[2] + 1.1); keyLight.intensity = st.mode === "torch" ? 1.1 : 1.5; }
            flameMat.uniforms.uT.value = st.time;
            mist.material.uniforms.uT.value = st.time; mist.material.uniforms.uH.value = innerHeight * (root.devicePixelRatio || 1);
            mist.material.uniforms.uK.value = st.mode === "dip" && st.plate > 90 && clock > 1.2 ? 2.4 : 0.9;
            if (st.mode === "look") samples[st.id].rotation.y = calm.matches ? 0.3 : Math.sin(t * 0.25) * 0.55;
            for (const id of ORDER) if (id !== st.id) samples[id].rotation.y = 0;
          }
          const f = frameUp(); placeChart(f); if (f.chart) draw();
          /* the eye: far enough for the thing to fill its part of the free screen, and aimed so that it stands there */
          const AIM = { look: [0, 1.13, 1.3, 1.3], pull: [0, 1.48, 1.05, 1.75], torch: [-0.04, 1.31, 0.66, 0.52], dip: [0, 1.34, 0.86, 0.92] };
          const [ax, ay, sw, sh] = AIM[st.mode], p = AT[st.mode], sx = p[0] + ax, sz = p[2];
          const pitch = st.mode === "dip" ? 0.3 : st.mode === "look" ? 0.2 : st.mode === "torch" ? 0.14 : 0.06, fov = 36, th = Math.tan(Math.min(100, fov * (f.tall ? 1.18 : 1)) * Math.PI / 360);
          const mpp = Math.max(sw / f.box.w, sh / f.box.h), real = mpp * f.h / (2 * th);
          const right = -(f.box.x + f.box.w / 2 - f.cx) * mpp, up = (f.box.y + f.box.h / 2 - f.cy) * mpp;
          const at = [sx + right, ay + up, sz], dist = real / f.factor;
          const cs = Math.cos(YAW), sn = Math.sin(YAW), world = (x, y, z) => [P0.x + x * cs + z * sn, P0.y + y, P0.z - x * sn + z * cs];
          const drift = calm.matches ? 0 : Math.sin(t * 0.13) * 0.025;
          view({ at: world(...at), dist, yaw: YAW + drift, pitch, fov, min: 0.6, max: 16, floor: -2.4 });
          if (cam) {
            if (!tagV.length) for (let i = 0; i < 7; i++) tagV.push(new T.Vector3());
            S.dof.focus = cam.position.distanceTo(tagV[0].set(...world(sx, ay, sz)));
            labels.length = 0;
            if (st.mode === "look" && !st.chart) {
              let n = 1;
              for (const id of ORDER) {
                if (id === st.id || n > 6 || !samples[id]) continue;
                const s = samples[id]; if (Math.abs(s.position.x) > (tall ? 1.3 : 3) || Math.abs(s.position.x) < 0.75) continue;
                tagV[n].set(s.position.x, 1.55, s.position.z).applyMatrix4(rig.matrixWorld);
                labels.push([tagV[n], 0, SHORT[id]]); n++;
              }
            }
          }
        },
        tap(ray) {
          ray = ray.ray || ray;
          let best = null, d = 1e9;
          const p = new T.Vector3();
          for (const id of ORDER) {
            if (id === st.id || !samples[id]) continue;
            p.set(0, 1.2, 0).applyMatrix4(samples[id].matrixWorld);
            const off = ray.distanceToPoint(p);
            if (off < 0.42 && ray.origin.distanceTo(p) < d) { d = ray.origin.distanceTo(p); best = id; }
          }
          if (!best) return false;
          pick(best); mode("look"); return true;
        },
        onChapter(ch) {
          st.chart = !!ch.chart;
          if (ch.mat) pick(ch.mat);
          if (ch.temp) st.temp = ch.temp;
          mode(ch.mode || "look");
        },
        read(num) {
          const m = M(st.id), mem = kit.mem;
          const g = mem.g, G = C.GEO, floor = mem.p + G.rho.lox * g * C.G0 * (G.lox[1] - G.lox[0] + 1.85 * G.domeH) * 0.97;
          const w = wall(C, m, { p: floor, ullage: mem.p, F: 150e3 * g * C.G0, stringers: mem.stringers });
          if (st.mode === "pull") {
            const c = curve(m, tempK()), now = stressAt(c, Math.min(st.e, c.el));
            const big = c.u <= 0 ? L("Ở nhiệt độ này nó không còn chịu được gì", "At this heat it carries nothing")
              : !st.broke ? L("Kéo đều tay và xem đường cong", "Pull steadily and watch the curve")
              : c.el < 0.02 ? L("Đứt đột ngột, không báo trước", "It snapped with no warning") : L("Giãn dài, thắt lại, rồi mới đứt", "It stretched, necked, and only then broke");
            const why = st.temp === "cold" ? L("Lạnh như ôxy lỏng: nguyên tử ít rung hơn nên khó trượt, kim loại bền lên.", "As cold as liquid oxygen: atoms jostle less and slip less easily, so metals grow stronger.")
              : st.temp === "red" ? L("Nóng đỏ: nguyên tử dễ trượt qua nhau, sức bền tụt mạnh.", "Red hot: atoms slide past one another and the strength falls away.") : L("Ở nhiệt độ phòng: đoạn thẳng là đàn hồi, chỗ cong là biến dạng ở lại.", "At room temperature: the straight part springs back, past the bend the stretch stays.");
            return { big, why, lines: [[L("Ứng suất lúc này", "Stress now"), num(now / 1e6) + " MPa"], [L("Giới hạn chảy", "Yield"), num(c.y / 1e6) + " MPa"], [L("Bền kéo", "Ultimate"), num(c.u / 1e6) + " MPa"], [L("Độ giãn khi đứt", "Strain at break"), c.u > 0 ? num(c.el * 100, c.el < 0.02 ? 2 : 0) + " %" : "0 %"], [L("Số liệu đại diện, không phải số thiết kế", "Representative values, not design allowables"), ""]] };
          }
          if (st.mode === "torch" || st.mode === "dip") {
            const p = props(m, st.plate), d = DATA[st.id], melted = st.plate >= d.melt - 1;
            const big = st.mode === "dip"
              ? (st.plate > 122 ? L("Hơi nitơ đang đỡ chất lỏng cách xa tấm", "A film of vapour holds the liquid off") : L("Lớp hơi vỡ, nguội đi rất nhanh", "The film breaks and it cools at once"))
              : melted ? (st.id === "carbon" ? L("Nhựa cháy, các lớp sợi tách rời", "The resin chars and the plies come apart") : L("Tấm chảy hoặc phân hủy", "The plate melts or breaks down"))
              : p.u < m.u * 0.5 ? L("Còn nguyên hình nhưng đã yếu đi quá nửa", "Still in shape, but more than half its strength is gone") : L("Đang nung", "Heating");
            const why = st.mode === "dip" ? L("Đó là hiệu ứng Leidenfrost: chỗ nóng làm lỏng sôi thành đệm hơi, cách nhiệt cho chính nó.", "This is the Leidenfrost effect: the hot plate boils the liquid into a cushion of gas that insulates it.")
              : L("Lửa đưa nhiệt vào, mặt tấm tỏa sáng đem nhiệt đi; kim loại bóng tỏa kém nên nóng lên cao hơn.", "The flame puts heat in and the faces glow it away; a shiny metal glows poorly, so it climbs higher.");
            return { big, why, lines: [[L("Nhiệt độ tấm", "Plate temperature"), st.mode === "dip" ? num(st.plate) + " K" : num(st.plate - 273.15) + " °C"], [L("Bền kéo còn lại", "Strength left"), num(p.u / 1e6) + " MPa"], [L("Chảy hoặc hỏng ở", "Melts or fails at"), num(d.melt - 273.15) + " °C"], [L("Tấm dày, lửa đèn khò (mô hình)", "Plate, torch flame (a model)"), "4 mm, 2200 K"]] };
          }
          const [big, why] = FIND[st.id];
          const lines = [
            [L("Khối lượng riêng", "Density"), num(m.rho) + " kg/m³"],
            [L("Bền riêng, lạnh / nguội / 600 °C", "Specific strength cold / room / 600 °C"), [COLD, ROOM, 873].map((t_) => num(specific(m, t_))).join(" / ") + " km"],
            [L("Độ dai phá hủy", "Fracture toughness"), num(m.K) + " MPa√m"],
            [L("Dùng ngắn hạn đến", "Short service up to"), num(m.Tmax) + " °C"],
            [L("Mối hàn giữ được", "A weld keeps"), m.weld ? num(m.weld * 100) + " %" : L("không hàn", "cannot")[lang()]],
            [L("Gặp ôxy lỏng", "With liquid oxygen"), LOXT[m.lox][lang()]],
          ];
          if (m.role === "shell" || m.role === "story") {
            lines.push([L("Vách bình mỏng nhất đạt yêu cầu", "Thinnest tank wall that passes"), num(w.t * 1000, 1) + " mm"]);
            lines.push([L("Cả thành hai bình và ba vòm", "Both tank walls and three domes"), num(w.mass / 1000, 1) + " t"]);
            lines.push([L("Do điều gì quyết định", "What sets it"), (w.by === "pressure" ? L("áp suất", "pressure") : w.by === "buckling" ? L("mất ổn định", "buckling") : L("bề dày tối thiểu", "least gauge"))[lang()]]);
          } else lines.push([L("Vỏ tàu trong các trạm khác", "Hull in the other stations"), L("không đổi: đây không phải vật liệu vỏ", "unchanged: not a hull material")[lang()]]);
          return { big, why, lines };
        },
        controls() {
          const list = [
            { type: "choice", label: L("Vật liệu", "Material"), options: ORDER.map((id) => [id, SHORT[id]]), get: () => st.id, set: (v) => pick(v) },
            { type: "choice", label: L("Thí nghiệm", "Experiment"), options: [["look", L("Xem mẫu", "Look")], ["pull", L("Kéo đứt", "Pull")], ["torch", L("Đèn khò", "Torch")], ["dip", L("Nitơ lỏng", "Nitrogen")]], get: () => st.mode, set: (v) => mode(v) },
          ];
          if (st.mode === "pull") {
            list.push({ type: "choice", label: L("Nhiệt độ mẫu", "Bar temperature"), options: [["cold", L("Lạnh sâu", "Cryogenic")], ["room", L("Phòng", "Room")], ["red", L("Nóng đỏ", "Red hot")]], get: () => st.temp, set: (v) => { st.temp = v; mode("pull"); } });
            list.push({ type: "btn", main: true, label: L("Kéo lại", "Pull again"), act: () => mode("pull") });
          } else if (st.mode !== "look") list.push({ type: "btn", main: true, label: L("Làm lại", "Again"), act: () => mode(st.mode) });
          list.push({ type: "check", label: L("Đồ thị độ bền của mọi vật liệu", "Chart of all the strengths"), get: () => st.chart, set: (v) => { st.chart = v; } });
          return list;
        },
      };
      return S;
    },
  };
})(typeof window !== "undefined" ? window : null);
