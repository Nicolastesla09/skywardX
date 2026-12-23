/* SkyWhatIfView (SKY-136): draws the cards of app/physics/what-if.js into a container: picture or slider first, one
   sentence, then "Vì sao?" with the formula, numbers, source and limits. Text goes in by textContent only; pictures are
   SVG. render(container, {obj, ctx, lang, onAction(id, obj)}) -> number of cards. Styles: assets/whatif.css. */
(function (global) {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", W = 320;
  const IVORY = "#F4F0E8", MUTED = "#A9A69E", GOLD = "#DFBC72", JADE = "#4AC29A", RED = "#E8705A", BLUE = "#7FB4FF";

  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function s(parent, tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }
  const circle = (p, cx, cy, r, fill, more) => s(p, "circle", Object.assign({ cx, cy, r, fill }, more));
  const rect = (p, x, y, w, h, fill, more) => s(p, "rect", Object.assign({ x, y, width: Math.max(0, w), height: Math.max(0, h), fill }, more));
  const line = (p, x1, y1, x2, y2, stroke, more) => s(p, "line", Object.assign({ x1, y1, x2, y2, stroke, "stroke-width": 1.5 }, more));
  function text(p, x, y, t, more) { return s(p, "text", Object.assign({ x, y, fill: IVORY, "font-size": 12, "text-anchor": "middle" }, more), t); }
  const small = (p, x, y, t, more) => text(p, x, y, t, Object.assign({ fill: MUTED, "font-size": 11 }, more));
  let uid = 0;
  /* a lit ball: radial shading so it reads as a sphere, not a flat disc */
  function ball(p, cx, cy, r, color, glow) {
    const id = "wi-g" + ++uid, defs = s(p, "defs", {}), g = s(defs, "radialGradient", { id, cx: "38%", cy: "35%", r: "70%" });
    s(g, "stop", { offset: "0", "stop-color": "#fff", "stop-opacity": 0.95 });
    s(g, "stop", { offset: "0.45", "stop-color": color });
    s(g, "stop", { offset: "1", "stop-color": color, "stop-opacity": glow ? 0.82 : 0.45 });
    if (glow) circle(p, cx, cy, r * 1.35, color, { opacity: 0.16 });
    return circle(p, cx, cy, r, `url(#${id})`);
  }
  function person(p, x, ground, h, color) {
    const u = h / 20, g = s(p, "g", { stroke: color, "stroke-width": Math.max(1.6, u * 1.6), "stroke-linecap": "round", fill: "none" });
    circle(g, x, ground - 17 * u, 2.6 * u, color, { stroke: "none" });
    line(g, x, ground - 14 * u, x, ground - 7 * u, color); line(g, x, ground - 7 * u, x - 4 * u, ground, color); line(g, x, ground - 7 * u, x + 4 * u, ground, color);
    line(g, x, ground - 12.5 * u, x - 5 * u, ground - 9 * u, color); line(g, x, ground - 12.5 * u, x + 5 * u, ground - 9 * u, color);
    return g;
  }
  const still = () => !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
  function anim(node, attr, values, seconds) { if (!still()) s(node, "animate", { attributeName: attr, values, dur: seconds + "s", repeatCount: "indefinite" }); }

  /* every picture: draw(svg, data) -> height of its viewBox */
  const DRAW = {
    colour(v, d) {
      ball(v, 160, 52, 36, d.color, true);
      const id = "wi-t" + ++uid, g = s(s(v, "defs", {}), "linearGradient", { id });
      [["0", "#ff7a3a"], ["0.3", "#ffc58a"], ["0.55", "#fff3e6"], ["0.75", "#dbe6ff"], ["1", "#9dbbff"]].forEach(([o, c]) => s(g, "stop", { offset: o, "stop-color": c }));
      rect(v, 20, 110, 280, 10, `url(#${id})`, { rx: 5 });
      const x = (k) => 20 + 280 * Math.max(0, Math.min(1, Math.log(k / 2500) / Math.log(30000 / 2500)));
      s(v, "path", { d: `M${x(d.temp)} 108 l-6 -9 h12 z`, fill: IVORY });
      line(v, x(d.sunTemp), 108, x(d.sunTemp), 124, "#05060B", { "stroke-width": 2.5 });
      small(v, x(d.sunTemp), 136, "☀", { fill: GOLD });
      small(v, 20, 136, d.cool, { "text-anchor": "start" }); small(v, 300, 136, d.hot, { "text-anchor": "end" });
      return 142;
    },
    sizes(v, d) {
      const big = Math.max(d.ratio, 1), R = 52, rStar = R * d.ratio / big, rSun = R / big;
      const starX = d.ratio >= 1 ? 112 : 225, sunX = d.ratio >= 1 ? 250 : 95, cy = 74;
      const put = (x, r, color, name) => {
        if (r < 2.5) { circle(v, x, cy, 9, "none", { stroke: MUTED, "stroke-dasharray": "2 3" }); circle(v, x, cy, Math.max(0.8, r), color); }
        else ball(v, x, cy, r, color, true);
        text(v, x, 154, name, { "font-size": 12 });
      };
      put(starX, rStar, d.color, d.name); put(sunX, rSun, "#FFD98E", d.sun);
      return 162;
    },
    orbits(v, d) {
      /* log distance so Mercury and Saturn both fit; the star is drawn to the same scale */
      const X0 = 26, lo = Math.log10(Math.max(0.002, Math.min(0.2, d.earthAU, d.comfortAU) * 0.6)), hi = Math.log10(Math.max(14, d.earthAU, d.comfortAU) * 1.3);
      const x = (au) => X0 + (306 - X0) * (Math.log10(au) - lo) / (hi - lo), cy = 62;
      rect(v, x(d.comfortAU * 0.85), 26, x(d.comfortAU * 1.25) - x(d.comfortAU * 0.85), 72, JADE, { opacity: 0.22, rx: 4 });
      small(v, Math.max(48, Math.min(272, x(d.comfortAU))), 18, d.comfort, { fill: JADE });
      line(v, 8, cy, 312, cy, MUTED, { opacity: 0.35 });
      const edge = d.starAU > Math.pow(10, lo) ? Math.min(300, x(d.starAU)) : 10;
      s(v, "path", { d: `M0 ${cy - 34} C ${edge * 1.33} ${cy - 34} ${edge * 1.33} ${cy + 34} 0 ${cy + 34} Z`, fill: d.color, opacity: 0.85 });
      const ends = [-99, -99, -99];
      for (const p of d.planets) {
        if (p.earth) continue;
        const px = x(p.au);
        if (px < 6 || px > 314) continue;
        circle(v, px, cy, 3.5, p.swallowed ? "#05060B" : MUTED, p.swallowed ? { stroke: MUTED } : {});
        const lx = Math.max(30, Math.min(290, px)), half = p.name.length * 3 + 2;
        let row = ends.findIndex((e) => lx - half > e); if (row < 0) row = ends.indexOf(Math.min(...ends));
        ends[row] = lx + half;
        small(v, lx, 112 + row * 14, p.name, p.swallowed ? { "text-decoration": "line-through" } : {});
      }
      const ex = Math.max(10, Math.min(310, x(d.earthAU)));
      circle(v, ex, cy, 9, d.inside ? "#05060B" : d.tempC > 45 ? RED : d.tempC < 0 ? BLUE : JADE, { stroke: IVORY, "stroke-width": 2 });
      text(v, Math.max(34, Math.min(286, ex)), 46, d.earth, { "font-weight": 700, stroke: "#05060B", "stroke-width": 3, "paint-order": "stroke" });
      return 144;
    },
    timeline(v, d) {
      if (d.icon === "bh") { circle(v, 40, 46, 18, "none", { stroke: "#FF9A45", "stroke-width": 3 }); circle(v, 40, 46, 15, "#000"); }
      else if (d.icon === "galaxy") { const t = "rotate(-25 40 46)"; s(v, "ellipse", { cx: 40, cy: 46, rx: 24, ry: 10, fill: "#9FB4EE", opacity: 0.55, transform: t }); s(v, "ellipse", { cx: 40, cy: 46, rx: 8, ry: 4, fill: "#FFE7B0", transform: t }); }
      else if (d.icon === "nebula") { circle(v, 34, 44, 14, "#C2577A", { opacity: 0.55 }); circle(v, 47, 50, 12, "#3E9C8E", { opacity: 0.55 }); circle(v, 41, 45, 2, IVORY); }
      else if (d.icon === "cluster") for (let i = 0; i < 14; i++) circle(v, 40 + 1.4 * i * Math.cos(i * 2.4), 46 + 1.2 * i * Math.sin(i * 2.4), i % 4 ? 1.6 : 3, "#FFF3D6");
      else if (d.icon === "planet") ball(v, 40, 46, 12, "#8FB8C9");
      else ball(v, 40, 46, 16, d.color || "#FFE7B0", true);
      circle(v, 282, 46, 15, "#3F7FD0"); s(v, "path", { d: "M272 42 q8 -8 14 0 q-3 8 -8 5 q-6 3 -6 -5 z", fill: JADE });
      line(v, 64, 46, 260, 46, GOLD, { "stroke-dasharray": "5 6" });
      const dot = circle(v, 64, 46, 4.5, "#FFF3C4"); anim(dot, "cx", "64;260", 2.6); if (still()) dot.setAttribute("cx", 162);
      text(v, 8, 86, d.from, { "text-anchor": "start" }); text(v, 312, 86, d.now, { "text-anchor": "end" });
      small(v, 8, 102, d.depart, { "text-anchor": "start", fill: GOLD });
      return 108;
    },
    bars(v, d) {
      const logs = d.items.map((i) => Math.log10(Math.max(1, i.years))), max = Math.max(...logs, 1);
      d.items.forEach((it, k) => {
        const y = 14 + k * 40;
        text(v, 8, y, it.label, { "text-anchor": "start" });
        text(v, 312, y, it.text, { "text-anchor": "end", fill: GOLD, "font-weight": 700 });
        rect(v, 8, y + 7, 304, 9, "#ffffff", { opacity: 0.08, rx: 4 });
        rect(v, 8, y + 7, 304 * Math.max(0.06, logs[k] / max), 9, GOLD, { rx: 4 });
      });
      return d.items.length * 40;
    },
    ship(v, d) {
      const max = Math.max(d.earthYears, d.shipYears);
      [[d.shipLabel, d.ship, d.shipYears, JADE], [d.homeLabel, d.home, d.earthYears, GOLD]].forEach(([label, txt, yrs, color], k) => {
        const y = 16 + k * 46;
        text(v, 8, y, label, { "text-anchor": "start" });
        text(v, 312, y, txt, { "text-anchor": "end", fill: color, "font-weight": 700, "font-size": 14 });
        rect(v, 8, y + 8, 304, 12, "#ffffff", { opacity: 0.08, rx: 5 });
        rect(v, 8, y + 8, Math.max(4, 304 * yrs / max), 12, color, { rx: 5 });
      });
      return 86;
    },
    death(v, d) {
      const xs = d.giant ? [78, null, 242] : [46, 160, 274], cy = 52, big = d.mid && (d.fate === "co_wd" || d.fate === "ns" || d.fate === "ns_or_bh" || d.fate === "bh");
      /* today in the star's real colour; a giant starts big and has no "swells" step */
      ball(v, xs[0], cy, d.giant ? 36 : 17, d.color, true);
      if (!d.giant) ball(v, xs[1], cy, big ? 36 : 13, big ? "#FF7852" : "#C9704A", big);
      if (d.fate === "ns") {
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 26 : 38; line(v, xs[2] + 10 * Math.cos(a), cy + 10 * Math.sin(a), xs[2] + r * Math.cos(a), cy + r * Math.sin(a), GOLD, { "stroke-width": 3, "stroke-linecap": "round" }); }
        circle(v, xs[2], cy, 7, "#CFE0FF");
      } else if (d.fate === "bh" || d.fate === "ns_or_bh") { circle(v, xs[2], cy, 15, "#000", { stroke: GOLD, "stroke-width": 3 }); }
      else { circle(v, xs[2], cy, 22, "none", { stroke: JADE, "stroke-width": d.fate === "co_wd" ? 6 : 0, opacity: 0.35 }); ball(v, xs[2], cy, 6, "#CFE0FF", true); }
      for (const x of d.giant ? [(xs[0] + xs[2]) / 2] : [(xs[0] + xs[1]) / 2 - 8, (xs[1] + xs[2]) / 2 + 4]) s(v, "path", { d: `M${x - 7} ${cy} h12 m-5 -5 l5 5 l-5 5`, stroke: MUTED, fill: "none", "stroke-width": 2 });
      [d.now, d.mid, d.end].forEach((t, i) => { if (xs[i] != null) text(v, xs[i], 112, t); });
      return 118;
    },
    scale(v, d) {
      [[78, d.home, d.homeLabel, MUTED, 1], [242, d.shown, d.thereLabel, GOLD, d.there / d.kg]].forEach(([x, shown, label, color, k]) => {
        const squash = Math.max(0, Math.min(10, k * 4));
        rect(v, x - 52, 58 + squash, 104, 40 - squash, "#1B1E2B", { rx: 9, stroke: color, "stroke-width": 1.5 });
        text(v, x, 86 + squash / 2, shown, { "font-size": 19, "font-weight": 700, fill: color });
        person(v, x, 58 + squash, 42, color);
        small(v, x, 116, label);
      });
      s(v, "path", { d: "M148 76 h22 m-7 -7 l7 7 l-7 7", stroke: MUTED, fill: "none", "stroke-width": 2 });
      return 122;
    },
    jump(v, d) {
      const top = 26, ground = 138, max = Math.max(d.there, d.home), px = (m) => Math.max(3, (ground - top - 30) * m / max);
      line(v, 8, ground, 312, ground, MUTED);
      [[88, d.home, d.homeText, d.homeLabel, MUTED], [232, d.there, d.thereText, d.thereLabel, GOLD]].forEach(([x, m, t, label, color]) => {
        const h = px(m), g = person(v, x, ground - h, 28, color);
        line(v, x - 24, ground, x - 24, ground - h, color, { "stroke-dasharray": "3 3" });
        if (!still()) s(g, "animateTransform", { attributeName: "transform", type: "translate", values: `0 ${h};0 0;0 ${h}`, keyTimes: "0;0.5;1", calcMode: "spline", keySplines: "0.2 0.6 0.5 1;0.5 0 0.8 0.4", dur: Math.max(0.9, Math.min(5, 0.9 * Math.sqrt(m / d.home))) + "s", repeatCount: "indefinite" });
        text(v, x, top - 12, t, { fill: color, "font-weight": 700, "font-size": 14 });
        small(v, x, 156, label);
      });
      return 162;
    },
    drop(v, d) {
      line(v, 8, 122, 312, 122, MUTED);
      [[92, d.earthSeconds, d.homeText, d.homeLabel, MUTED], [228, d.seconds, d.thereText, d.thereLabel, GOLD]].forEach(([x, sec, t, label, color]) => {
        rect(v, x - 44, 16, 22, 106, "#1B1E2B", { stroke: color, rx: 2 });
        for (let y = 26; y < 112; y += 30) rect(v, x - 39, y, 12, 14, color, { opacity: 0.35 });
        const b = circle(v, x - 8, 22, 7, color);
        if (still()) b.setAttribute("cy", 70);
        else s(b, "animate", { attributeName: "cy", values: "22;115", calcMode: "spline", keyTimes: "0;1", keySplines: "0.45 0 0.85 0.6", dur: Math.min(12, sec) + "s", repeatCount: "indefinite" });
        text(v, x + 30, 74, t, { fill: color, "font-weight": 700, "font-size": 17 });
        small(v, x, 140, label);
      });
      return 146;
    },
    day(v, d) {
      const max = Math.max(d.hours, 24);
      [[d.homeLabel, d.earthText, 24, BLUE], [d.thereLabel, d.text, d.hours, GOLD]].forEach(([label, txt, h, color], k) => {
        const y = 16 + k * 44;
        text(v, 8, y, label, { "text-anchor": "start" });
        text(v, 312, y, txt, { "text-anchor": "end", fill: color, "font-weight": 700 });
        const w = Math.max(5, 304 * h / max);
        rect(v, 8, y + 8, w / 2, 14, color, { rx: 3 });
        rect(v, 8 + w / 2, y + 8, w / 2, 14, color, { opacity: 0.28, rx: 3 });
      });
      return 84;
    },
    sunlight(v, d) {
      ball(v, 34, 40, 24, "#FFD98E", true);
      ball(v, 288, 40, d.moon ? 8 : 12, d.color || JADE);
      line(v, 66, 40, 270, 40, GOLD, { "stroke-dasharray": "4 7", opacity: 0.7 });
      const dot = circle(v, 66, 40, 4.5, "#FFF3C4"); anim(dot, "cx", "66;270", Math.max(1.2, Math.min(9, Math.sqrt(d.au) * 2))); if (still()) dot.setAttribute("cx", 168);
      text(v, 168, 24, d.text, { "font-size": 17, "font-weight": 700, fill: GOLD });
      small(v, 34, 84, d.sun); small(v, 312, 84, d.to, { "text-anchor": "end" });
      return 90;
    },
    water(v, d) {
      s(v, "path", { d: "M122 14 L134 100 H186 L198 14", fill: "none", stroke: IVORY, "stroke-width": 2.5, "stroke-linejoin": "round" });
      if (d.state === "liquid") s(v, "path", { d: "M128 52 q16 -7 32 0 t32 0 L186 98 H134 z", fill: BLUE, opacity: 0.85 });
      else if (d.state === "ice") {
        s(v, "path", { d: "M129 46 L191 46 L186 98 H134 z", fill: "#CFE6FF", opacity: 0.9 });
        s(v, "path", { d: "M140 56 l16 14 l-8 12 M178 52 l-12 22 l10 12", stroke: "#7FA8D8", fill: "none", "stroke-width": 2 });
      } else {
        s(v, "path", { d: "M132 78 L188 78 L186 98 H134 z", fill: BLUE, opacity: 0.5 });
        for (let i = 0; i < 9; i++) { const c = circle(v, 140 + (i * 17) % 42, 70 - (i * 23) % 60, 3 + (i % 3), "#DCE9FF", { opacity: 0.65 }); anim(c, "cy", `${72 - (i % 4) * 6};${6 + (i % 3) * 5}`, 1.4 + (i % 4) * 0.35); }
      }
      text(v, 260, 60, d.temp, { "font-size": 20, "font-weight": 700, fill: d.state === "boil" ? RED : d.state === "ice" ? BLUE : JADE });
      return 108;
    },
    shadow(v, d) {
      const max = Math.max(d.shadow, d.ref), R = 62, rs = Math.max(1.5, R * d.shadow / max), rr = Math.max(1.5, R * d.ref / max);
      const together = d.orbit;
      const bx = together ? 160 : 92, rx = together ? 160 : 232, cy = 76;
      const hole = () => { circle(v, bx, cy, rs * 1.14, "none", { stroke: "#FF9A45", "stroke-width": Math.max(1.5, rs * 0.16), opacity: 0.9 }); circle(v, bx, cy, rs, "#000"); };
      if (together) { hole(); circle(v, rx, cy, rr, "none", { stroke: JADE, "stroke-width": 1.8, "stroke-dasharray": "5 4" }); circle(v, rx, cy, 2.5, "#FFD98E"); }
      else { hole(); ball(v, rx, cy, rr, d.ref > 1e9 ? "#FFD98E" : "#3F7FD0"); }
      small(v, together ? 8 : bx, 156, d.label, { fill: "#FF9A45", "text-anchor": together ? "start" : "middle" });
      small(v, together ? 312 : rx, 156, d.refLabel, { fill: together ? JADE : MUTED, "text-anchor": together ? "end" : "middle" });
      return 162;
    },
    clock(v, d) {
      const face = (x, color, turn, label, t) => {
        circle(v, x, 46, 34, "#1B1E2B", { stroke: color, "stroke-width": 2.5 });
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(v, x + 28 * Math.sin(a), 46 - 28 * Math.cos(a), x + 31 * Math.sin(a), 46 - 31 * Math.cos(a), MUTED); }
        const hand = line(v, x, 46, x, 22, color, { "stroke-width": 3, "stroke-linecap": "round" });
        circle(v, x, 46, 3, color);
        if (!still()) s(hand, "animateTransform", { attributeName: "transform", type: "rotate", from: `0 ${x} 46`, to: `360 ${x} 46`, dur: turn + "s", repeatCount: "indefinite" });
        small(v, x, 100, label);
        text(v, x, 120, t, { fill: color, "font-weight": 700, "font-size": 15 });
      };
      face(84, JADE, 8, d.youLabel, d.you);
      face(236, GOLD, Math.max(0.5, 8 / d.factor), d.homeLabel, d.home);
      return 126;
    },
    marble(v, d) {
      ball(v, 60, 56, 40, "#3F7FD0");
      s(v, "path", { d: "M36 42 q14 -16 28 -4 q-2 14 -14 12 q-10 10 -14 -8 z M66 70 q14 -6 18 6 q-8 14 -18 -6 z", fill: JADE, opacity: 0.85 });
      s(v, "path", { d: "M118 56 h54 m-10 -9 l10 9 l-10 9", stroke: MUTED, fill: "none", "stroke-width": 2 });
      circle(v, 232, 56, 11, "#000", { stroke: GOLD, "stroke-width": 2 });
      text(v, 232, 32, d.label, { "font-weight": 700, fill: GOLD, "font-size": 15 });
      small(v, 232, 92, d.earth);
      return 102;
    },
    tide(v, d) {
      circle(v, 58, 62, 36, "#000", { stroke: "#FF9A45", "stroke-width": 3 });
      small(v, 58, 118, d.edge);
      if (d.torn) {
        line(v, 190, 18, 190, 104, RED, { "stroke-dasharray": "4 4" });
        s(v, "path", { d: "M182 62 q-34 -5 -86 0 q52 5 86 0", fill: GOLD, opacity: 0.9 });
        circle(v, 190, 62, 4, GOLD);
        person(v, 262, 82, 42, IVORY);
        small(v, 190, 118, d.here, { fill: RED });
      } else {
        person(v, 186, 82, 42, IVORY);
        s(v, "path", { d: "M164 62 h-50 m9 -8 l-9 8 l9 8", stroke: MUTED, fill: "none", "stroke-width": 2 });
      }
      return 124;
    },
    crossing(v, d) {
      if (d.type === "galaxy") {
        const g = s(v, "g", { transform: "translate(160 48) scale(1 0.42)" });
        circle(g, 0, 0, 104, "#8FA8E8", { opacity: 0.16 });
        for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 46; i++) { const a = arm * Math.PI + i * 0.16, r = 10 + i * 2.05; circle(g, r * Math.cos(a), r * Math.sin(a), 6.5 - i * 0.09, "#C9D6FF", { opacity: 0.75 - i * 0.012 }); }
        circle(g, 0, 0, 20, "#FFE7B0", { opacity: 0.95 });
      } else if (d.type === "nebula") {
        [[130, 46, 46, "#C2577A"], [180, 40, 40, "#3E9C8E"], [160, 62, 34, "#8D63B8"], [205, 56, 26, "#C2577A"]].forEach(([x, y, r, c]) => circle(v, x, y, r, c, { opacity: 0.34 }));
        for (let i = 0; i < 12; i++) circle(v, 110 + (i * 47) % 110, 22 + (i * 31) % 56, 1.3, IVORY);
      } else for (let i = 0; i < 90; i++) { const r = 46 * Math.sqrt(((i * 37) % 90) / 90) * (0.4 + (i % 5) / 6), a = i * 2.39996; circle(v, 160 + r * 1.3 * Math.cos(a), 48 + r * Math.sin(a), i % 7 ? 1.3 : 2.6, i % 3 ? "#FFF3D6" : "#BFD4FF"); }
      line(v, 52, 106, 268, 106, GOLD); line(v, 52, 99, 52, 113, GOLD); line(v, 268, 99, 268, 113, GOLD);
      text(v, 160, 124, d.text, { fill: GOLD, "font-weight": 700 });
      return 130;
    },
    moonsize(v, d) {
      const R = 52, major = Math.max(d.times, 1), rm = R / major, ro = R * d.times / major;
      const mx = 62, ox = 214, cy = 62;
      circle(v, mx, cy, Math.max(2.5, rm), "#D9D6CE");
      if (rm > 8) [[-0.3, -0.25, 0.22], [0.25, 0.2, 0.16], [-0.15, 0.4, 0.1]].forEach(([x, y, r]) => circle(v, mx + x * rm, cy + y * rm, r * rm, "#B7B3AA"));
      const tilt = `rotate(-28 ${ox} ${cy})`;
      s(v, "ellipse", { cx: ox, cy, rx: Math.max(2, ro), ry: Math.max(1.4, ro * (d.type === "galaxy" ? 0.45 : 0.8)), fill: d.type === "nebula" ? "#B46A93" : "#9FB4EE", opacity: 0.55, transform: tilt });
      s(v, "ellipse", { cx: ox, cy, rx: Math.max(1, ro * 0.3), ry: Math.max(1, ro * 0.18), fill: "#FFE7B0", transform: tilt });
      small(v, mx, 134, d.moon); small(v, ox, 134, d.name);
      return 140;
    },
    depth(v, d) {
      /* a ruler from you to the farthest star; names on their own rows so they never collide */
      const list = d.stars, max = list[list.length - 1].ly, x = (ly) => 24 + 284 * ly / max, rowH = 19, H = 40 + list.length * rowH;
      person(v, 12, 24, 22, JADE);
      line(v, 24, 14, 308, 14, MUTED, { opacity: 0.5 });
      list.forEach((st, i) => {
        const px = x(st.ly), y = 36 + i * rowH, left = px > 170;
        line(v, 24, y, px, y, MUTED, { opacity: 0.25, "stroke-dasharray": "2 4" });
        line(v, px, 10, px, 18, GOLD);
        circle(v, px, y, Math.max(2.5, 6 - st.mag), "#FFF3D6");
        text(v, left ? px - 10 : px + 10, y + 4, `${st.name} · ${st.text}`, { "text-anchor": left ? "end" : "start", "font-size": 11.5, stroke: "#10131F", "stroke-width": 3, "paint-order": "stroke" });
      });
      small(v, 308, H, d.unit, { "text-anchor": "end" });
      return H + 6;
    },
    pair(v, d) {
      [[84, d.near, JADE, 11], [236, d.far, GOLD, 5]].forEach(([x, p, color, r]) => {
        ball(v, x, 26, r, "#FFF3D6", true);
        text(v, x, 58, p.name, { "font-weight": 700, "font-size": 13 });
        text(v, x, 76, p.dist, { fill: color });
        const [a, b] = p.left.split(": ");
        small(v, x, 94, a + ":"); small(v, x, 108, b);
      });
      line(v, 160, 12, 160, 108, MUTED, { opacity: 0.3 });
      return 114;
    },
  };

  function picture(host, viz, label) {
    host.textContent = "";
    const draw = DRAW[viz.type];
    if (!draw) return;
    const svg = s(null, "svg", { class: "wi-svg", role: "img", "aria-label": label, preserveAspectRatio: "xMidYMid meet" });
    const h = draw(svg, viz.data);
    svg.setAttribute("viewBox", `0 0 ${W} ${h}`);
    host.appendChild(svg);
  }

  function cardNode(c, L, obj, onAction) {
    const art = el("article", "wi-card");
    art.dataset.card = c.id;
    const head = el("header", "wi-head");
    head.append(el("h4", "wi-title", c.title), el("span", "wi-kind wi-" + c.kind, L[c.kind]));
    const pic = el("div", "wi-pic"), say = el("p", "wi-say", c.takeaway);
    picture(pic, c.viz, c.takeaway);
    art.append(head, pic);
    if (c.control) {
      const ctl = c.control, box = el("label", "wi-ctl"), top = el("span", "wi-ctl-top"), out = el("output", "wi-out", ctl.format(ctl.value)), input = el("input", "wi-range");
      top.append(el("span", "wi-ctl-label", ctl.label), out);
      input.type = "range"; input.min = ctl.min; input.max = ctl.max; input.step = ctl.step; input.value = ctl.value;
      input.setAttribute("aria-label", ctl.label);
      input.addEventListener("input", () => {
        const v = Number(input.value), next = ctl.at(v);
        out.textContent = ctl.format(v); input.setAttribute("aria-valuetext", ctl.format(v));
        say.textContent = next.takeaway;
        picture(pic, next.viz, next.takeaway);
      });
      box.append(top, input);
      art.appendChild(box);
      say.setAttribute("aria-live", "polite");
    }
    art.appendChild(say);
    const foot = el("div", "wi-foot"), btn = el("button", "wi-btn", L.why), more = el("dl", "wi-why");
    btn.type = "button"; btn.setAttribute("aria-expanded", "false"); more.hidden = true;
    for (const [k, v] of [[L.formula, c.why.formula], [L.values, c.why.values], [L.source, c.why.source], [L.scope, c.why.scope]]) more.append(el("dt", "", k), el("dd", "", v));
    btn.addEventListener("click", () => { more.hidden = !more.hidden; btn.setAttribute("aria-expanded", String(!more.hidden)); });
    foot.appendChild(btn);
    if (c.action && onAction) {
      const a = el("button", "wi-btn wi-go", c.action.label);
      a.type = "button";
      a.addEventListener("click", () => onAction(c.action.id, obj));
      foot.appendChild(a);
    }
    art.append(foot, more);
    return art;
  }

  function render(container, opts) {
    const W_ = global.SkyWhatIf, lang = opts.lang === "en" ? "en" : "vi";
    if (!container || !W_) return 0;
    const cards = W_.cardsFor(opts.obj, opts.ctx, lang), L = W_.labels(opts.obj, lang);
    const grid = el("div", "wi-grid" + (cards.length === 1 ? " wi-one" : ""));
    cards.forEach((c) => grid.appendChild(cardNode(c, L, opts.obj, opts.onAction)));
    if (!cards.length) grid.appendChild(el("p", "wi-empty", L.empty));
    container.replaceChildren(grid);
    return cards.length;
  }

  global.SkyWhatIfView = { render };
  if (typeof module !== "undefined" && module.exports) module.exports = global.SkyWhatIfView;
})(typeof window !== "undefined" ? window : globalThis);
