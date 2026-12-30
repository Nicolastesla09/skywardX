/* SKY-229 package C: the station "Materials". Ten samples lie in the light of the hall; a test bar is pulled cold, warm
   and red-hot, a torch is held to a plate, a plate goes into liquid nitrogen, and a screen draws what happens.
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
      let hall = null, model = null, clock = 0, scr = null, drawn = "", stale = 0;
      const M = (id) => C.material(id), lang = () => kit.ctx.lang(), say = (o) => o[lang()];
      const tempK = () => (st.temp === "cold" ? COLD : st.temp === "red" ? RED : ROOM);
      const samples = {}, things = {};

      /* ---- the screen ---- */
      const cv = document.createElement("canvas"); cv.width = 960; cv.height = 640;
      const g2 = cv.getContext("2d");
      const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 8;
      const screen = new T.Group();
      const panelMesh = new T.Mesh(new T.PlaneGeometry(1.5, 1.0), new T.MeshBasicMaterial({ map: tex, color: new T.Color(0.92, 0.92, 0.92) }));
      panelMesh.position.z = 0.026;
      const frameMesh = new T.Mesh(new T.BoxGeometry(1.57, 1.07, 0.05), new T.MeshStandardMaterial({ color: 0x14161a, metalness: 0.6, roughness: 0.35 }));
      screen.add(frameMesh, panelMesh); rig.add(screen); scr = screen;
      function axes(title, xl, yl, xmax, ymax, xf, yf) {
        const W = cv.width, H = cv.height, X = (v) => 112 + v / xmax * (W - 150), Y = (v) => H - 92 - v / ymax * (H - 210);
        g2.fillStyle = "#0a0e16"; g2.fillRect(0, 0, W, H);
        g2.font = "600 36px system-ui, sans-serif"; g2.fillStyle = "#ffe8b5"; g2.textAlign = "left"; g2.fillText(title, 40, 54);
        g2.font = "26px system-ui, sans-serif"; g2.lineWidth = 1.5;
        for (let i = 0; i <= 4; i++) {
          const x = xmax * i / 4, y = ymax * i / 4;
          g2.strokeStyle = "rgba(150,170,200,.18)"; g2.beginPath(); g2.moveTo(X(x), Y(0)); g2.lineTo(X(x), Y(ymax)); g2.moveTo(X(0), Y(y)); g2.lineTo(X(xmax), Y(y)); g2.stroke();
          g2.fillStyle = "#93a3bd"; g2.textAlign = "center"; g2.fillText(xf(x), X(x), Y(0) + 34); g2.textAlign = "right"; if (i) g2.fillText(yf(y), X(0) - 12, Y(y) + 9);
        }
        g2.textAlign = "right"; g2.fillStyle = "#c6d2e6"; g2.fillText(xl, W - 38, H - 20); g2.textAlign = "left"; g2.fillText(yl, 40, 96);
        return { X, Y };
      }
      function line(pts, X, Y, col, w) { g2.strokeStyle = col; g2.lineWidth = w; g2.lineJoin = "round"; g2.beginPath(); pts.forEach((p, i) => (i ? g2.lineTo(X(p[0]), Y(p[1])) : g2.moveTo(X(p[0]), Y(p[1])))); g2.stroke(); }
      const dec = (v, d) => v.toLocaleString(lang() === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d });
      function draw() {
        const m = M(st.id);
        const key = [lang(), st.id, st.mode, st.temp, st.chart, st.e.toFixed(4), st.broke, st.plate.toFixed(0), trace.length].join("|");
        if (key === drawn) return;
        drawn = key;
        if (st.chart || st.mode === "look") {
          const a = axes(say(L("Độ bền theo nhiệt độ", "Strength against temperature")), say(L("Nhiệt độ, °C", "Temperature, °C")), say(L("Bền kéo, MPa", "Ultimate strength, MPa")), 1800, 2000, (x) => dec(x - 200, 0), (y) => dec(y, 0));
          const pts = (id) => { const o = []; for (let t = -196; t <= 1600; t += 12) o.push([t + 200, props(M(id), t + 273.15).u / 1e6]); return o; };
          for (const id of ORDER) if (id !== st.id) line(pts(id), a.X, a.Y, LINECOL[id] + "55", 3);
          line(pts(st.id), a.X, a.Y, LINECOL[st.id], 8);
          let y = 118; g2.font = "600 24px system-ui, sans-serif"; g2.textAlign = "left";
          for (const id of ORDER) { g2.fillStyle = id === st.id ? LINECOL[id] : LINECOL[id] + "99"; g2.fillRect(790, y - 14, 20, 6); g2.fillText(say(SHORT[id]), 818, y - 3); y += 30; }
        } else if (st.mode === "pull") {
          const all = [COLD, ROOM, RED].map((t) => curve(m, t));
          const xmax = Math.max(...all.map((c) => c.el)) * 1.08, ymax = Math.max(...all.map((c) => c.u)) * 1.12 / 1e6;
          const a = axes(say(NAMES[st.id]), say(L("Độ giãn, %", "Strain, %")), say(L("Ứng suất, MPa", "Stress, MPa")), xmax, ymax || 1, (x) => dec(x * 100, xmax < 0.03 ? 2 : 0), (y) => dec(y, 0));
          const mpa = (c) => c.pts.map((p) => [p[0], p[1] / 1e6]);
          [["cold", COLD, "#6cc4ff"], ["room", ROOM, "#e8e2d8"], ["red", RED, "#ff7a45"]].forEach(([k, t, col], i) => {
            const c = all[i];
            if (k !== st.temp) line(mpa(c), a.X, a.Y, col + "3a", 3);
            else {
              line(mpa(c), a.X, a.Y, col + "44", 3);
              const done = mpa(c).filter((p) => p[0] <= st.e); done.push([Math.min(st.e, c.el), stressAt(c, Math.min(st.e, c.el)) / 1e6]);
              line(done, a.X, a.Y, col, 8);
              const last = done[done.length - 1];
              g2.fillStyle = col; g2.beginPath(); g2.arc(a.X(last[0]), a.Y(last[1]), 11, 0, 7); g2.fill();
              g2.font = "700 44px system-ui, sans-serif"; g2.textAlign = "right"; g2.fillText(dec(last[1], 0) + " MPa", cv.width - 40, 100);
              if (st.broke) { g2.font = "700 34px system-ui, sans-serif"; g2.fillStyle = "#ff6a50"; g2.fillText(say(c.u > 0 ? L("Đứt", "Broken") : L("Đã chảy mất", "Already gone")), cv.width - 40, 144); }
            }
          });
          g2.font = "24px system-ui, sans-serif"; g2.textAlign = "left";
          [["-196 °C", "#6cc4ff"], ["20 °C", "#e8e2d8"], ["800 °C", "#ff7a45"]].forEach(([s, col], i) => { g2.fillStyle = col; g2.fillText(s, 120 + i * 130, 134); });
        } else {
          const p = props(m, st.plate), d = DATA[st.id], xmax = st.dip ? 60 : 90, ymin = 0;
          const top = st.dip ? 320 : Math.max(1600, Math.ceil((st.plate - 273) / 400) * 400);
          const a = axes(say(NAMES[st.id]), say(L("Thời gian, giây", "Time, seconds")), say(st.dip ? L("Nhiệt độ, K", "Temperature, K") : L("Nhiệt độ, °C", "Temperature, °C")), xmax, top - ymin, (x) => dec(x, 0), (y) => dec(y, 0));
          const conv = (k) => (st.dip ? k : k - 273.15);
          if (!st.dip && d.melt - 273 < top) { line([[0, d.melt - 273], [xmax, d.melt - 273]], a.X, a.Y, "#ff4a3a", 3); g2.fillStyle = "#ff8a76"; g2.font = "24px system-ui, sans-serif"; g2.textAlign = "right"; g2.fillText(say(st.id === "carbon" ? L("nhựa cháy", "resin chars") : L("chảy hoặc phân hủy", "melts or breaks down")), cv.width - 46, a.Y(d.melt - 273) - 10); }
          if (trace.length > 1) line(trace.map((q) => [q[0], Math.max(0, conv(q[1]))]), a.X, a.Y, st.dip ? "#6cc4ff" : "#ffb04a", 7);
          g2.font = "700 40px system-ui, sans-serif"; g2.textAlign = "right"; g2.fillStyle = "#fff";
          g2.fillText(dec(st.dip ? st.plate : st.plate - 273.15, 0) + (st.dip ? " K" : " °C"), cv.width - 40, 100);
          g2.font = "28px system-ui, sans-serif"; g2.fillStyle = "#c6d2e6";
          g2.fillText(say(L("bền còn ", "strength left ")) + dec(Math.min(999, p.u / m.u * 100), 0) + " %", cv.width - 40, 140);
        }
        tex.needsUpdate = true;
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
      let plate = null, plateMat = null, holder = null, flame = null, mist = null, liquid = null, torchLight = null;
      const flameMat = K.mat({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uT: { value: 0 }, uN: { value: K.noiseBlock() }, uK: { value: 1 } },
        vertexShader: "out vec2 v; out vec3 n, e, p; void main(){ v = uv; p = position; n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); e = -q.xyz; gl_Position = projectionMatrix * q; }",
        fragmentShader: "precision highp sampler3D; uniform sampler3D uN; uniform float uT, uK; in vec2 v; in vec3 n, e, p; out vec4 o; void main(){ float a = abs(dot(normalize(n), normalize(e))); float s = v.y; float fl = texture(uN, vec3(p.x * 9. - uT * 3.1, p.y * 14., p.z * 14.)).r; vec3 blue = vec3(.15, .4, 2.2) * smoothstep(.55, .05, s) * pow(a, 1.5); vec3 org = vec3(2.2, .62, .08) * smoothstep(.2, .65, s) * smoothstep(1., .72, s) * (.2 + 1.4 * fl * fl) * a * a; o = vec4((blue + org) * uK, 1.); }" });
      function mistPoints(n) {
        const g = new T.BufferGeometry(), p = new Float32Array(n * 3), r = K.rng(5);
        const seed = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) seed[i] = r();
        g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("aS", new T.BufferAttribute(seed, 3));
        const m = K.mat({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uK: { value: 1 }, uH: { value: 800 } },
          vertexShader: "in vec3 aS; uniform float uT, uK, uH; out float a; void main(){ float t = fract(aS.x + uT * (.11 + .07 * aS.y)); float ang = aS.z * 6.2832 + sin(uT * .6 + aS.y * 9.) * .4; float r = .2 * sqrt(aS.y) + t * .34; float y = .45 + .14 * smoothstep(0., .25, t) - t * t * .62; vec3 q = vec3(cos(ang) * r, y, sin(ang) * r); vec4 v = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * v; gl_PointSize = uH * (.05 + .16 * t) / -v.z; a = smoothstep(0., .12, t) * (1. - t) * .16 * uK; }",
          fragmentShader: "in float a; out vec4 o; void main(){ float d = length(gl_PointCoord - .5) * 2.; o = vec4(vec3(.55, .62, .74), a * smoothstep(1., .1, d)); }" });
        const s = new T.Points(g, m); s.frustumCulled = false; return s;
      }

      const ready = Promise.all([kit.hall(), kit.model(), root.ShipModel.unpack(kit, "material.bin")]).then(([h, mo, head]) => {
        hall = h; model = mo;
        const mat = mo.surface({ side: T.DoubleSide });
        for (const { e, g } of head.list) { const m = new T.Mesh(g, mat); m.frustumCulled = false; things[e.name] = m; }
        ORDER.forEach((id) => {
          const holderG = new T.Group(), p = things.plinth.clone(), s = things[id];
          s.position.y = 0.92; holderG.add(p, s); rig.add(holderG); samples[id] = holderG;
        });
        rig.add(things.machine, things.crosshead, things.torch, things.dewar);
        barMat = specimenMat(h.env);
        for (let k = 0; k < 2; k++) { const m = new T.Mesh(barGeo(), barMat); m.frustumCulled = false; halves.push(m); bar.add(m); }
        rig.add(bar);
        plateMat = specimenMat(h.env);
        plate = new T.Mesh(new T.BoxGeometry(0.2, 0.26, 0.012, 8, 12, 1), plateMat); rig.add(plate);
        holder = new T.Group();
        const steel = new T.MeshStandardMaterial({ color: 0x6a6c70, metalness: 1, roughness: 0.35, envMap: h.env });
        const rod = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.5, 10), steel); rod.position.y = 0.37; holder.add(rod);
        const grip = new T.Mesh(new T.BoxGeometry(0.1, 0.05, 0.035), steel); grip.position.y = 0.13; holder.add(grip);
        rig.add(holder);
        flame = new T.Mesh(new T.LatheGeometry([0, 0.1, 0.22, 0.4, 0.62, 0.82, 1].map((v) => new T.Vector2(0.004 + 0.075 * Math.sin(Math.PI * Math.min(0.93, v * 0.9 + 0.06)) * (1 - v * 0.35), v * 0.52)), 32).rotateZ(-Math.PI / 2), flameMat);
        rig.add(flame);
        torchLight = new T.PointLight(0xff9040, 0, 3, 2); rig.add(torchLight);
        liquid = new T.Mesh(new T.CircleGeometry(0.224, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x9fc4e0, metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.72, envMap: h.env }));
        rig.add(liquid);
        mist = mistPoints(420); rig.add(mist);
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
        /* the screen goes to the experiment in hand: above on a tall screen, beside on a wide one */
        const c = AT[st.mode];
        if (st.mode === "pull") screen.position.set(tall ? 0 : 1.55, tall ? 3.0 : 1.62, tall ? 0 : 0.05);
        else if (st.mode === "look") screen.position.set(tall ? 0 : 1.15, tall ? 2.5 : 1.5, tall ? 0.3 : 0.5);
        else screen.position.set(c[0] + (tall ? 0 : 1.15), tall ? 2.48 : 1.5, c[2] - (tall ? 0.1 : 0.2));
        screen.rotation.y = tall || st.mode === "torch" ? 0 : -0.22;
        screen.scale.setScalar(st.mode === "look" ? (tall ? 0.95 : 0.72) : tall ? (st.mode === "pull" ? 1.3 : 1.0) : 0.86);
        screen.visible = st.mode !== "look" || st.chart;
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

      const labels = [], tagV = [];
      const S = {
        ready, back, expo: 1.0, bloom: 0.07, labels,
        grade: { lift: [0.004, 0.006, 0.012], gain: [1.02, 1, 0.98], sat: 1.05 },
        dof: { focus: 3, range: 0.6, amount: 0.012 },
        state: st,
        enter() { back.add(hall.group, model.group); hall.dim(0.62); model.explode(0); model.cut(0); model.fill(0, 0); model.setMaterial(kit.mem.mat); if (ORDER.includes(kit.mem.mat) && M(st.id).role === "shell") st.id = kit.mem.mat; layout(); drawn = ""; },
        leave() { if (hall) hall.dim(1); },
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
            if (st.mode === "torch") {
              const d = DATA[st.id], melted = st.plate >= d.melt - 1;
              plate.position.set(tx + 0.06, 1.32 - (melted ? 0.04 : 0), tz); plate.rotation.set(0, -0.4, 0); plate.scale.set(1, melted ? 0.72 : 1, melted ? 1.8 : 1);
              holder.position.set(tx + 0.06, 0.92, tz);
              dress(plateMat, st.id, st.plate);
              if (st.id === "carbon") { const ch = Math.max(0, Math.min(1, (st.plate - 560) / 250)); plateMat.color.multiplyScalar(1 - ch * 0.6); plateMat.roughness = 0.4 + 0.5 * ch; }
            } else if (st.mode === "dip") {
              const down = Math.min(1, Math.max(0, (clock - 0.4) / 1.2));
              plate.position.set(dx, 1.72 - down * 0.47, dz); plate.rotation.set(0, 0.35, 0); plate.scale.set(1, 1, 1);
              holder.position.set(dx, plate.position.y - 0.0, dz);
              dress(plateMat, st.id, st.plate);
            }
            things.torch.visible = st.mode === "torch";
            things.dewar.visible = liquid.visible = mist.visible = st.mode === "dip";
            things.stands[0].visible = st.mode === "torch"; things.stands[1].visible = st.mode === "dip";
            flame.visible = st.mode === "torch";
            torchLight.intensity = st.mode === "torch" ? 1.6 + (calm.matches ? 0 : 0.2 * Math.sin(st.time * 23)) : 0; torchLight.position.set(tx - 0.12, 1.34, tz + 0.12);
            flameMat.uniforms.uT.value = st.time;
            mist.material.uniforms.uT.value = st.time; mist.material.uniforms.uH.value = innerHeight * (root.devicePixelRatio || 1);
            mist.material.uniforms.uK.value = st.mode === "dip" && st.plate > 90 && clock > 1.2 ? 2.4 : 0.9;
            if (st.mode === "look") samples[st.id].rotation.y = calm.matches ? 0.3 : Math.sin(t * 0.25) * 0.55;
            for (const id of ORDER) if (id !== st.id) samples[id].rotation.y = 0;
          }
          draw();
          /* the eye */
          let at, dist, pitch = 0.16, fov = 36;
          /* a short wide screen: the panel covers much of it, so the subject and the screen stand closer to the middle */
          if (st.mode === "look") { at = [0, tall ? (st.chart ? 1.85 : 1.25) : 1.24, AT.look[2]]; dist = tall ? (st.chart ? 2.2 : 1.9) : st.chart ? 3.2 : 2.75; if (!tall && st.chart) at[0] = 0.72; pitch = 0.2; }
          else if (st.mode === "pull") { at = tall ? [0, 2.4, 0] : [0.78, 1.46, 0]; dist = tall ? 3.7 : 4.0; pitch = 0.05; }
          else { const p = AT[st.mode]; at = [p[0] + (tall ? 0 : 0.6), tall ? 2.08 : 1.42, p[2]]; dist = tall ? 2.7 : 3.2; pitch = st.mode === "dip" ? 0.3 : 0.12; }
          const cs = Math.cos(YAW), sn = Math.sin(YAW), w = [P0.x + at[0] * cs + at[2] * sn, P0.y + at[1], P0.z - at[0] * sn + at[2] * cs];
          const drift = calm.matches ? 0 : Math.sin(t * 0.13) * 0.03;
          view({ at: w, dist, yaw: YAW + drift + (tall ? 0 : 0), pitch, fov, min: 1.2, max: 16, floor: -2.4 });
          if (cam) {
            S.dof.focus = cam.position.distanceTo(tagV.length ? tagV[0].set(...w) : new T.Vector3(...w)) || dist;
            labels.length = 0;
            if (st.mode === "look" && !st.chart) {
              if (!tagV.length) for (let i = 0; i < 7; i++) tagV.push(new T.Vector3());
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
          list.push({ type: "check", label: L("Đồ thị độ bền của mọi vật liệu", "Chart of all the strengths"), get: () => st.chart, set: (v) => { st.chart = v; if (samples.steel) layout(); } });
          return list;
        },
      };
      return S;
    },
  };
})(typeof window !== "undefined" ? window : null);
