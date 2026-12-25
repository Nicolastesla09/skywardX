/* SKY-173: what the five displays of the flight deck show, drawn the way pilots know it: attitude with speed and height tapes, a map arc
   with the ground ahead below it, engine dials, a page of ship systems and a page of the world outside. Every number comes from the flight. */
(function () {
  "use strict";
  const PI = Math.PI, INK = "#f1f4f6", DIM = "#8d9aa5", CY = "#57d2ee", GR = "#4fe08f", AM = "#ffb347", MG = "#ef7be6", RD = "#ff5a48";
  const font = (g, s, c, w, mono) => { g.font = (w || 600) + " " + s + "px " + (mono ? "'JetBrains Mono', ui-monospace, monospace" : "'Be Vietnam Pro', system-ui, sans-serif"); g.fillStyle = c; };
  const say = (g, s, x, y, a) => { g.textAlign = a || "left"; g.fillText(s, x, y); g.textAlign = "left"; };
  const clear = (S) => { const g = S.g; g.setTransform(1.5, 0, 0, 1.5, 0, 0); g.textBaseline = "alphabetic"; g.setLineDash([]); g.lineCap = "butt"; g.fillStyle = "#030507"; g.fillRect(0, 0, S.w, S.h); return g; };
  const line = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < p.length; i += 2) g[i ? "lineTo" : "moveTo"](p[i], p[i + 1]); g.stroke(); };
  /* round steps for a tape: 1, 2 or 5 times a power of ten */
  function step(span) { const q = 10 ** Math.floor(Math.log10(Math.max(1e-6, span / 6))), k = span / 6 / q; return q * (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10); }
  function tape(g, x, w, y0, y1, v, span, side, num, unit) {
    const m = (y0 + y1) / 2, s = step(span), k = (y1 - y0) / span; g.save(); g.beginPath(); g.rect(x, y0, w, y1 - y0); g.clip(); g.fillStyle = "rgba(20,26,32,.72)"; g.fillRect(x, y0, w, y1 - y0);
    const e = side > 0 ? x : x + w; for (let q = Math.ceil((v - span / 2) / s) * s; q <= v + span / 2; q += s) { const Y = m - (q - v) * k; if (q < 0) continue; line(g, INK, 2, e, Y, e + side * 9, Y); font(g, 16, INK, 500); say(g, num(q), side > 0 ? x + 14 : x + w - 14, Y + 6, side > 0 ? "left" : "right"); } g.restore();
    g.fillStyle = "#030507"; g.strokeStyle = INK; g.lineWidth = 1.8; g.beginPath(); g.rect(x + (side > 0 ? 8 : 1), m - 16, w - 9, 32); g.fill(); g.stroke(); font(g, 19, INK, 700); say(g, num(v), x + w / 2 + side * 3, m + 7, "center"); font(g, 13, CY, 600); say(g, unit, x + w / 2, y1 + 17, "center");
  }
  /* attitude: the real pitch and bank of the ship; o: { pitch, roll, vs, spd, alt, hdg, auto, boost, low, num, txt } */
  function attitude(S, o) {
    const g = clear(S), cx = 252, cy = 146, R = 104, ppd = 3.5, deg = o.pitch * 180 / PI; g.save(); g.beginPath(); g.rect(cx - 118, cy - R, 236, 2 * R); g.clip(); g.translate(cx, cy); g.rotate(-o.roll); const h = Math.max(-R * 1.4, Math.min(R * 1.4, deg * ppd));
    let q = g.createLinearGradient(0, h - 260, 0, h); q.addColorStop(0, "#0b4d9c"); q.addColorStop(1, "#3f9be0"); g.fillStyle = q; g.fillRect(-300, h - 500, 600, 500); q = g.createLinearGradient(0, h, 0, h + 220); q.addColorStop(0, "#8a5a2a"); q.addColorStop(1, "#4d2f14"); g.fillStyle = q; g.fillRect(-300, h, 600, 500); line(g, "#fff", 2.2, -300, h, 300, h);
    for (let d = -60; d <= 60; d += 5) { if (!d) continue; const Y = h - d * ppd, w = d % 10 ? 16 : 34; if (Math.abs(Y) > R - 24) continue; line(g, "#fff", 1.8, -w, Y, w, Y); if (d % 10 === 0) { font(g, 13, "#fff", 600); say(g, String(Math.abs(d)), -w - 5, Y + 5, "right"); say(g, String(Math.abs(d)), w + 5, Y + 5); } } g.restore();
    g.save(); g.translate(cx, cy); for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const t = a * PI / 180, r = R - 5; line(g, "#fff", 2, Math.sin(t) * r, -Math.cos(t) * r, Math.sin(t) * (r - (a % 30 ? 7 : 12)), -Math.cos(t) * (r - (a % 30 ? 7 : 12))); } g.rotate(-o.roll); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -R + 18); g.lineTo(-7, -R + 30); g.lineTo(7, -R + 30); g.fill(); g.restore();
    for (const [c, w] of [["#000", 9], [AM, 5]]) { line(g, c, w, cx - 78, cy, cx - 34, cy, cx - 34, cy + 11); line(g, c, w, cx + 78, cy, cx + 34, cy, cx + 34, cy + 11); } g.fillStyle = AM; g.fillRect(cx - 3.5, cy - 3.5, 7, 7);
    const a = Math.atan2(o.vs, Math.max(1, o.v)), py = cy + (deg - a * 180 / PI) * ppd; if (Math.abs(py - cy) < R - 14) { g.strokeStyle = GR; g.lineWidth = 2.2; g.beginPath(); g.arc(cx, py, 7, 0, 7); g.stroke(); line(g, GR, 2.2, cx - 19, py, cx - 7, py); line(g, GR, 2.2, cx + 7, py, cx + 19, py); line(g, GR, 2.2, cx, py - 7, cx, py - 14); }   // where the ship is really going
    tape(g, 12, 98, 42, 250, o.spd, Math.max(200, o.spd * 0.5), -1, o.num, "km/h"); tape(g, 394, 92, 42, 250, o.alt, Math.max(400, o.alt * 0.5), 1, o.num, "m");
    const vy = Math.max(-92, Math.min(92, -Math.sign(o.vs) * Math.log10(1 + Math.abs(o.vs)) * 32)); line(g, "rgba(241,244,246,.35)", 1.5, 498, 54, 498, 238); line(g, GR, 4, 498, 146, 498, 146 + vy);
    font(g, 15, o.auto ? GR : DIM, 700); say(g, o.auto ? "AUTO" : "MANUAL", 60, 26, "center"); font(g, 15, o.boost ? AM : GR, 700); say(g, o.boost ? "BOOST" : "CRUISE", 216, 26, "center"); font(g, 15, o.low ? RD : GR, 700); say(g, o.low ? "TERRAIN" : "LNAV", 312, 26, "center"); line(g, "rgba(141,154,165,.4)", 1.2, 128, 10, 128, 32); line(g, "rgba(141,154,165,.4)", 1.2, 380, 10, 380, 32);
    font(g, 19, INK, 700); say(g, String(o.hdg).padStart(3, "0") + "°", cx, 283, "center"); if (o.low) { font(g, 25, RD, 800); say(g, "PULL UP", cx, 220, "center"); }
  }
  /* map with the compass arc, and the measured ground of the next 40 km below it; o adds { map, la, lo, prof, gnd, sites } */
  function chart(S, o) {
    const g = clear(S), cx = 256, cy = 196, R = 150, im = o.map; g.save(); g.beginPath(); g.rect(0, 0, 512, 208); g.clip(); if (im) { const k = 512 / (im.width * 0.075), X = (o.lo / 360 + 0.5) * im.width, Y = (0.5 - o.la / 180) * im.height; g.save(); g.translate(cx, cy); g.rotate(-o.head); g.scale(k, k); g.globalAlpha = 0.62; for (const d of [-1, 0, 1]) g.drawImage(im, -X + d * im.width, -Y); g.globalAlpha = 1; for (const s of o.sites || []) { g.fillStyle = MG; g.beginPath(); g.arc((s[1] / 360 + 0.5) * im.width - X, (0.5 - s[0] / 180) * im.height - Y, 5 / k, 0, 7); g.fill(); } g.restore(); }
    const v = g.createRadialGradient(cx, cy, 60, cx, cy, 270); v.addColorStop(0, "rgba(3,5,7,0)"); v.addColorStop(1, "rgba(3,5,7,.75)"); g.fillStyle = v; g.fillRect(0, 0, 512, 208);
    for (const r of [R / 2, R]) { g.strokeStyle = r === R ? "#fff" : "rgba(255,255,255,.4)"; g.lineWidth = r === R ? 2 : 1.4; g.setLineDash(r === R ? [] : [5, 7]); g.beginPath(); g.arc(cx, cy, r, PI, 2 * PI); g.stroke(); } g.setLineDash([]); const hd = ((o.hdg % 360) + 360) % 360;
    for (let d = Math.ceil((hd - 80) / 5) * 5; d <= hd + 80; d += 5) { const t = (d - hd) * PI / 180, big = d % 10 === 0; line(g, "#fff", 1.8, cx + Math.sin(t) * R, cy - Math.cos(t) * R, cx + Math.sin(t) * (R + (big ? 11 : 6)), cy - Math.cos(t) * (R + (big ? 11 : 6))); if (((d % 30) + 360) % 30 === 0) { g.save(); g.translate(cx + Math.sin(t) * (R + 25), cy - Math.cos(t) * (R + 25)); g.rotate(t); font(g, 15, "#fff", 700); const n = ((d % 360) + 360) % 360; say(g, { 0: "N", 90: "E", 180: "S", 270: "W" }[n] || String(n / 10), 0, 5, "center"); g.restore(); } }
    line(g, MG, 3, cx, cy - 18, cx, cy - R); g.strokeStyle = "#fff"; g.fillStyle = "#030507"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx, cy - 17); g.lineTo(cx + 11, cy + 9); g.lineTo(cx - 11, cy + 9); g.closePath(); g.fill(); g.stroke(); g.restore();
    font(g, 15, CY, 600); say(g, o.pos, 10, 22); g.fillStyle = "#04070a"; g.fillRect(0, 208, 512, 92); line(g, "rgba(141,154,165,.5)", 1.2, 0, 208, 512, 208);
    const lo = Math.min(...o.prof) - 200, hi = Math.max(o.alt0, ...o.prof) + 400, Y = (h) => 292 - (h - lo) / (hi - lo) * 74, X = (i) => 14 + i * 12.1; g.beginPath(); g.moveTo(14, 300); o.prof.forEach((p, i) => g.lineTo(X(i), Y(p))); g.lineTo(X(40), 300); g.closePath(); g.fillStyle = "#7a5128"; g.fill(); g.strokeStyle = "#d9a267"; g.lineWidth = 2; g.stroke(); line(g, MG, 2, 20, Y(o.alt0), 498, Math.max(212, Math.min(296, Y(o.alt0) - Math.max(-46, Math.min(46, o.vs * 0.1))))); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(26, Y(o.alt0)); g.lineTo(12, Y(o.alt0) - 6); g.lineTo(12, Y(o.alt0) + 6); g.fill(); font(g, 13, DIM, 600); say(g, "40 km", 502, 224, "right");
  }
  function dial(g, x, y, r, k, c, big, name, red) {
    const a0 = 0.75 * PI, a1 = 2.1 * PI, a = a0 + (a1 - a0) * Math.max(0, Math.min(1, k)); g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke(); g.lineWidth = 5; g.strokeStyle = RD; g.beginPath(); g.arc(x, y, r, a0 + (a1 - a0) * (red || 0.92), a1); g.stroke(); g.fillStyle = "rgba(141,154,165,.28)"; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r - 4, a0, a); g.closePath(); g.fill();
    for (let i = 0; i <= 10; i++) { const t = a0 + (a1 - a0) * i / 10; line(g, INK, 1.6, x + Math.cos(t) * r, y + Math.sin(t) * r, x + Math.cos(t) * (r - 7), y + Math.sin(t) * (r - 7)); } line(g, c, 3.4, x, y, x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); g.fillStyle = "#030507"; g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.rect(x + 2, y - r * 0.62, r * 1.02, 27); g.fill(); g.stroke(); font(g, 20, c, 700); say(g, big, x + r * 1.02 - 3, y - r * 0.62 + 21, "right"); font(g, 14, CY, 600); say(g, name, x, y + r + 6, "center");
  }
  /* engines; o adds { thr 0..1, heat 0..1, g, fuel, list } */
  function engines(S, o) {
    const g = clear(S), n = (v) => o.num(v, 1); font(g, 15, DIM, 600); say(g, o.title, 14, 24); line(g, "rgba(141,154,165,.35)", 1.2, 12, 34, 500, 34);
    dial(g, 78, 108, 56, o.thr, o.thr > 0.9 ? AM : INK, n(o.thr * 100), o.words[0]); dial(g, 214, 108, 56, o.thr * 0.985 + 0.004, o.thr > 0.9 ? AM : INK, n(o.thr * 98.5 + 0.4), o.words[0]); dial(g, 78, 232, 46, o.heat, o.heat > 0.85 ? AM : INK, o.num(280 + o.heat * 620), o.words[1]); dial(g, 214, 232, 46, o.heat * 0.97, o.heat > 0.85 ? AM : INK, o.num(280 + o.heat * 601), o.words[1]); line(g, "rgba(141,154,165,.35)", 1.2, 296, 44, 296, 290);
    o.list.forEach((r, i) => { const y = 66 + i * 38; font(g, 15, CY, 600); say(g, r[0], 310, y); font(g, 18, r[2] || INK, 700); say(g, r[1], 500, y, "right"); if (i < o.list.length - 1) line(g, "rgba(141,154,165,.2)", 1, 310, y + 12, 500, y + 12); });
  }
  /* a list page for the outer displays: title, rows of name and value, bars where a row has a share 0..1 */
  function page(S, title, rows, foot) {
    const g = clear(S); font(g, 17, INK, 700); say(g, title, 14, 26); line(g, "rgba(141,154,165,.45)", 1.4, 12, 37, 500, 37); const d = Math.min(42, 226 / Math.max(1, rows.length));
    rows.forEach((r, i) => { const y = 37 + d * (i + 0.68); font(g, 17, CY, 500); say(g, r[0], 14, y); if (r[2] != null) { g.fillStyle = "rgba(141,154,165,.22)"; g.fillRect(338, y - 11, 158, 9); g.fillStyle = r[2] > 0.9 ? AM : GR; g.fillRect(338, y - 11, 158 * Math.max(0, Math.min(1, r[2])), 9); } font(g, 18, r[3] || INK, 700); say(g, r[1], 176, y); }); if (foot) { font(g, 14, DIM, 500); say(g, foot, 14, 290); }
  }
  window.ExploreDisplays = { step, attitude, chart, engines, page };
})();
