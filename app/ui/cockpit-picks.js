/* SkyCockpitPicks (SKY-118): the tappable things of the Du hành view.
   - the real moons of the planet you are at (SkyMoons): true names, periods and sense of motion; the distances are
     squeezed to fit the screen and the place on the orbit is illustrative;
   - once you have arrived at a Solar System body, a mark on the Sun and every other planet in its true direction from there.
   The app passes the canvas, the camera projection and the free screen area in; hits go to SkyHits.
   Pure maths plus canvas drawing, no DOM: module.exports under node, window.SkyCockpitPicks in the browser. */
(function (global) {
  "use strict";
  const DEG = Math.PI / 180, J2000_MS = 946728000000, DAY = 86400000;
  const TILT = 26.7 * DEG, TURN = 0.28;           // the same tilt as the ring of the 3D hero (sky-webgl.js)
  const RX = Math.PI / 2 - TILT;                  // that ring mesh: rotation.x = RX, rotation.y = TURN
  const PLANETS = ["Sun", "Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
  const SOLAR = new Set(PLANETS.concat("Moon", "Pluto"));
  const DOT = { Titan: "#E3A94F", Io: "#E8D36A", Europa: "#D9CBB0", Ganymede: "#B7AFA3", Callisto: "#8F857A", Enceladus: "#F2F6FA", Triton: "#D8C3BC", Charon: "#B9AFA8" };
  const PLANET_DOT = { Moon: "#D8D5CC", Sun: "#FFD36B", Mercury: "#B8C4D4", Venus: "#F7E7C4", Earth: "#4DA8FF", Mars: "#E06A4E", Jupiter: "#E6C79C", Saturn: "#DFC896", Uranus: "#A9DDE3", Neptune: "#4F74D9" };

  /* the orbit plane of the hero's equator: u, v span it (u × v = its pole) */
  const U = [Math.cos(TURN), Math.sin(RX) * Math.sin(TURN), -Math.cos(RX) * Math.sin(TURN)];
  const V = [0, Math.cos(RX), Math.sin(RX)];

  /* where on its circle a moon is at time ms (radians); Jupiter's four come from the ephemeris */
  function moonAngle(m, ms, exactXY) {
    if (exactXY) return Math.atan2(exactXY.y, exactXY.x);
    const turns = (ms - J2000_MS) / DAY / m.periodD;
    const th = 2 * Math.PI * (turns - Math.floor(turns));
    return m.retro ? -th : th;
  }

  /* drawn distances in units of the planet radius: from d0 (outside the rings) outwards in the real order,
     as d0·(a/a0)^0.45, squeezed when the screen (fit radii from the centre) is too narrow for that */
  function moonDistances(list, d0, fit) {
    if (!list.length) return [];
    const k = list.map((m) => Math.pow(m.aKm / list[0].aKm, 0.45));
    const top = k[k.length - 1];
    const dMax = Math.max(d0 + 0.45, Math.min(d0 * top, fit));
    return k.map((v) => (top > 1 ? d0 + (dMax - d0) * (v - 1) / (top - 1) : d0));
  }

  /* [{m, rel:[x,y,z]}] around the planet's centre, in scene units; R = the drawn planet radius */
  function moonPlaces(SM, A, parent, ms, R, fit) {
    const list = SM.listFor(parent);
    const exact = {};
    if (list.some((m) => m.exact) && A) SM.positions(A, parent, ms).forEach((o) => { exact[o.id] = o; });
    const d = moonDistances(list, parent === "Saturn" ? 2.6 : parent === "Pluto" ? 2.4 : 1.7, fit);
    return list.map((m, i) => {
      const th = moonAngle(m, ms, m.exact ? exact[m.id] : null), r = R * d[i], c = Math.cos(th) * r, s = Math.sin(th) * r;
      return { m, rel: [U[0] * c + V[0] * s, U[1] * c + V[1] * s, U[2] * c + V[2] * s] };
    });
  }

  /* [{id, v:[x,y,z] (EQJ, AU, from `from`), au, rSun (AU from the Sun)}] of the Sun and the planets seen from a Solar System body */
  function planetDirections(A, from, date) {
    if (!A || !A.HelioVector || !SOLAR.has(from)) return [];
    const at = (id) => (id === "Sun" ? { x: 0, y: 0, z: 0 } : A.HelioVector(id, date));
    const o = at(from);
    // from the Earth its Moon is one of them (from the Moon the Earth already is)
    return PLANETS.concat(from === "Earth" ? "Moon" : []).filter((id) => id !== from).map((id) => {
      const p = at(id), v = [p.x - o.x, p.y - o.y, p.z - o.z];
      return { id, v, au: Math.hypot(v[0], v[1], v[2]), rSun: Math.hypot(p.x, p.y, p.z) };
    });
  }

  /* EQJ direction -> the Du hành world frame, for the sky turned so that (raDeg, decDeg) is straight ahead (-Z);
     the same matrix as eqjToWorldMat() in sky-webgl.js */
  function eqjToWorld(raDeg, decDeg, v) {
    const a = raDeg * DEG, d = decDeg * DEG, f = [Math.cos(d) * Math.cos(a), Math.sin(d), Math.cos(d) * Math.sin(a)];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const unit = (p) => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
    const r = unit(cross(f, Math.abs(f[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0])), u = unit(cross(r, f));
    const l = [v[0], v[2], v[1]], dot3 = (p) => p[0] * l[0] + p[1] * l[1] + p[2] * l[2];
    return [-dot3(r), dot3(u), -dot3(f)];
  }

  function dot(ctx, x, y, r, color) {
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, "rgba(60, 58, 64, 0.95)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function chip(ctx, rect, text, color) {
    ctx.fillStyle = "rgba(7, 10, 18, 0.82)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(rect.x, rect.y, rect.w, rect.h, rect.h / 2); else ctx.rect(rect.x, rect.y, rect.w, rect.h);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#F4F0E8";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5);
  }

  /* o = {parent, ms, R, Rpx (planet radius on screen at zoom 1), cw, camPos, centre, project(x,y,z), bounds, taken,
     disc:{x,y,r}, labels, name(id)} */
  function drawMoons(ctx, hits, SM, A, o) {
    // inside the screen both ways (the orbits are seen at a slant), and never out towards the camera (22 units away)
    const Rpx = Math.max(1, o.Rpx), fit = Math.min((o.cw / 2 - 16) / Rpx, (o.ch / 2 - 50) / (0.75 * Rpx), 0.6 * 22 / Math.max(0.01, o.R));
    const dist = (p) => Math.hypot(p[0] - o.camPos.x, p[1] - o.camPos.y, p[2] - o.camPos.z);
    const dCentre = dist(o.centre), shown = [];
    moonPlaces(SM, A, o.parent, o.ms, o.R, fit).forEach(({ m, rel }) => {
      // a moon off the screen or under a button could not be tapped: draw it nearer the planet, on the same line
      const b = o.bounds, blocked = (q) => !q.visible || q.x < b.x + 4 || q.x > b.x + b.w - 4 || q.y < b.y + 4 || q.y > b.y + b.h - 4
        || (o.keepOff || []).some((t) => q.x >= t.x && q.x <= t.x + t.w && q.y >= t.y && q.y <= t.y + t.h);
      let w, p, k = 1;
      do {
        w = [o.centre[0] + rel[0] * k, o.centre[1] + rel[1] * k, o.centre[2] + rel[2] * k];
        p = o.project(w[0], w[1], w[2]);
        k -= 0.06;
      } while (k > (o.parent === "Pluto" ? 0.75 : 0.4) && blocked(p));   // SKY-159: Charon is never drawn onto Pluto to make room
      if (!p.visible || p.x < -20 || p.x > o.cw + 20 || p.y < -20 || p.y > o.ch + 20) return;
      if (o.disc && dist(w) > dCentre && Math.hypot(p.x - o.disc.x, p.y - o.disc.y) < o.disc.r) return;   // behind the planet
      shown.push({ m, p, r: Math.max(2.5, Math.min(6, 2.5 + 3.5 * m.rKm / 2575)) });
    });
    ctx.save();
    ctx.font = '600 11px "JetBrains Mono", monospace';
    // names keep off the buttons, the planet's face and each other; over the rings they read fine
    const busy = o.labelTaken.slice();
    const claim = (r) => { busy.push(r); o.taken.push(r); };
    shown.forEach((s) => { dot(ctx, s.p.x, s.p.y, s.r, DOT[s.m.id] || "#E8E2D4"); claim({ x: s.p.x - s.r, y: s.p.y - s.r, w: s.r * 2, h: s.r * 2 }); });
    // the big moons get their names first; a name with no room is left out (the dot stays tappable)
    shown.sort((a, b) => b.m.rKm - a.m.rKm).forEach((s) => {
      let label = null;
      if (o.labels) {
        const text = o.name(s.m.id), w = ctx.measureText(text).width + 4, h = 14, gap = s.r + 3;
        const right = s.p.x + gap, left = s.p.x - gap - w, mid = s.p.x - w / 2;
        for (const [x, y] of [[right, s.p.y - h / 2], [left, s.p.y - h / 2], [mid, s.p.y - gap - h], [mid, s.p.y + gap], [right, s.p.y + 4], [left, s.p.y + 4], [right, s.p.y - h - 4], [left, s.p.y - h - 4], [mid, s.p.y + gap + h], [mid, s.p.y - gap - 2 * h]]) {
          const r = { x, y, w, h };
          if (x >= o.bounds.x && x + w <= o.bounds.x + o.bounds.w && !busy.some((t) => hits.overlap(r, t))) { label = r; break; }
        }
        if (label) {
          claim(label);
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.lineWidth = 3; ctx.strokeStyle = "rgba(4, 6, 12, 0.85)";
          ctx.strokeText(text, label.x + 2, label.y + h / 2);
          ctx.fillStyle = "#A9F0DA";
          ctx.fillText(text, label.x + 2, label.y + h / 2);
        }
      }
      hits.add({ kind: "moon", id: s.m.id, x: s.p.x, y: s.p.y, r: s.r, label, pri: 2 });
    });
    ctx.restore();
  }

  /* o = {marks:[{id, p (projection: visible, x, y, side), name, text, mag}], bounds, taken, disc, labels}
     A mark in the view is a sharp point of light in its true direction, sized by its magnitude, with its small name;
     one outside the view is a pill at the edge. Without labels only the points are left (SKY-157/158). */
  function drawMarks(ctx, hits, o) {
    ctx.save();
    ctx.font = '600 11px "JetBrains Mono", monospace';
    const inView = (p) => p.visible && p.x >= o.bounds.x && p.x <= o.bounds.x + o.bounds.w && p.y >= o.bounds.y && p.y <= o.bounds.y + o.bounds.h;
    const behindDisc = (p) => o.disc && Math.hypot(p.x - o.disc.x, p.y - o.disc.y) < o.disc.r;
    const all = o.marks.map((k) => Object.assign({ on: inView(k.p), r: k.id === "Sun" ? 4.5 : Math.max(1.2, Math.min(3.4, 2.4 - 0.25 * (k.mag || 0))) }, k));
    // what stands behind the planet's face cannot be seen
    const points = all.filter((k) => k.on && !behindDisc(k.p));
    points.forEach((k) => {
      ctx.fillStyle = PLANET_DOT[k.id] || "#E8E2D4";
      ctx.beginPath(); ctx.arc(k.p.x, k.p.y, k.r, 0, Math.PI * 2); ctx.fill();
      o.taken.push({ x: k.p.x - k.r, y: k.p.y - k.r, w: k.r * 2, h: k.r * 2 });
    });
    points.forEach((k) => {
      let label = null;
      if (o.labels !== false) {
        const text = k.name || k.text, w = Math.ceil(ctx.measureText(text).width) + 4, h = 14;
        label = hits.place(k.p.x, k.p.y, k.r + 3, w, h, o.bounds, o.taken);
        if (label) {
          o.taken.push(label);
          const nx = Math.max(label.x, Math.min(label.x + w, k.p.x)), ny = Math.max(label.y, Math.min(label.y + h, k.p.y));
          if (Math.hypot(nx - k.p.x, ny - k.p.y) > 14) {
            ctx.strokeStyle = "rgba(244, 240, 232, 0.35)"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(k.p.x, k.p.y); ctx.lineTo(nx, ny); ctx.stroke();
          }
          ctx.textAlign = "left"; ctx.textBaseline = "middle";
          ctx.lineWidth = 3; ctx.strokeStyle = "rgba(4, 6, 12, 0.85)";
          ctx.strokeText(text, label.x + 2, label.y + h / 2);
          ctx.fillStyle = "#F4F0E8";
          ctx.fillText(text, label.x + 2, label.y + h / 2);
        }
      }
      hits.add({ kind: "planet", id: k.id, x: k.p.x, y: k.p.y, r: Math.max(5, k.r), label, pri: 1 });
    });
    if (o.labels !== false) {
      all.filter((k) => !k.on).sort((a, b) => a.p.y - b.p.y).forEach((k) => {
        const text = k.p.side < 0 ? "◀ " + k.text : k.text + " ▶";
        const w = Math.ceil(ctx.measureText(text).width) + 18, h = 28;
        const rect = hits.place(k.p.side < 0 ? o.bounds.x : o.bounds.x + o.bounds.w, Math.max(o.bounds.y, Math.min(o.bounds.y + o.bounds.h, k.p.y)), 0, w, h, o.bounds, o.taken);
        if (!rect) return;
        o.taken.push({ x: rect.x, y: rect.y - 3, w: rect.w, h: rect.h + 6 });
        chip(ctx, rect, text, PLANET_DOT[k.id] || "#E8E2D4");
        hits.add({ kind: "planet", id: k.id, x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, r: 0, label: rect, pri: 1 });
      });
    }
    ctx.restore();
  }

  const api = { PLANETS, SOLAR, TILT, TURN, moonAngle, moonDistances, moonPlaces, planetDirections, eqjToWorld, drawMoons, drawMarks };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyCockpitPicks = api;
})(typeof window !== "undefined" ? window : globalThis);
