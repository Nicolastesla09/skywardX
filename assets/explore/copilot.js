/* SKY-175: the ship's AI and the glass display.
   Brain: decides what is worth saying (pure, no page, tested in node). Line: one voice at a time, urgent words first.
   Voice: the phone's or the browser's own reading voice; without one the words still stand on the screen and a tone is heard.
   Glass: numbers drawn on the windscreen, with the horizon, the ground ahead and the places where they really are. */
(function (root) {
  "use strict";
  const D2R = Math.PI / 180, L = (vi, en) => ({ vi, en }), r1 = (v, s) => Math.round(v / s) * s;
  /* famous places beside the ones in the menu: [lat, east lon, name] (IAU Gazetteer of Planetary Nomenclature) */
  const MORE = {
    mars: [[11.9, -104.1, L("núi lửa Ascraeus Mons", "Ascraeus Mons")], [1.5, -112.9, L("núi lửa Pavonis Mons", "Pavonis Mons")], [-8.3, -120.1, L("núi lửa Arsia Mons", "Arsia Mons")], [25, 147.2, L("núi lửa Elysium Mons", "Elysium Mons")], [-42.4, 70.5, L("bồn địa Hellas", "the Hellas basin")], [-49.7, -44, L("bồn địa Argyre", "the Argyre basin")], [18.4, 77.5, L("hố Jezero, nơi xe Perseverance hạ cánh", "Jezero crater, where Perseverance landed")], [-14.5, 175.4, L("hố Gusev, nơi xe Spirit hạ cánh", "Gusev crater, where Spirit landed")], [8.4, 69.5, L("cao nguyên Syrtis Major", "Syrtis Major")]],
    moon: [[51.6, -9.4, L("hố Plato", "Plato crater")], [-58.4, -14.4, L("hố Clavius", "Clavius crater")], [23.7, -47.4, L("hố Aristarchus", "Aristarchus crater")], [8.1, -38, L("hố Kepler", "Kepler crater")], [-11.4, 26.4, L("hố Theophilus", "Theophilus crater")], [-9.3, -1.9, L("hố Ptolemaeus", "Ptolemaeus crater")], [34.7, -14.9, L("Biển Mưa", "the Sea of Showers")], [28, 17.5, L("Biển Thanh Bình", "the Sea of Serenity")], [18.9, -3.7, L("dãy núi Apennine", "the Apennine mountains")]],
    mercury: [[27.6, 57.6, L("bồn địa Rachmaninoff", "the Rachmaninoff basin")], [27.1, 119.1, L("bồn địa Raditladi", "the Raditladi basin")], [-20.8, -123.9, L("bồn địa Beethoven", "the Beethoven basin")], [-11.3, -31.3, L("hố Kuiper", "Kuiper crater")]],
  };
  const DOWN = [5000, 2000, 1000, 500, 200, 100, 50], UP = [10000, 30000, 60000, 100000];
  const metres = (m, vi) => (m >= 10000 ? r1(m / 1000, 1) + (vi ? " ki-lô-mét" : " kilometres") : (m >= 1000 ? r1(m, 100) : m >= 100 ? r1(m, 10) : Math.round(m)) + (vi ? " mét" : " metres"));
  const temp = (c, vi) => (c < -0.5 ? (vi ? "âm " : "minus ") : "") + Math.abs(Math.round(c)) + (vi ? " độ" : " degrees");
  /* seconds until the ship meets the ground if nothing changes; Infinity when the way is clear */
  function hazard(f, far) { for (let s = 0.6; s <= (far || 11); s += s < 4 ? 0.6 : 1) { const h = f.head + f.turn * s / 2, d = f.speed * s; if (f.alt + f.vs * s - f.ground(Math.sin(h) * d, Math.cos(h) * d) < 14) return s; } return Infinity; }

  class Brain {
    constructor() { this.last = {}; this.seen = {}; this.reset(); }
    reset() { this.up = null; this.wx = null; this.el = null; this.auto = null; this.seen = {}; this.at = null; this.level = 0; }
    ok(k, t, wait) { if (this.last[k] != null && t - this.last[k] < wait) return false; this.last[k] = t; return true; }
    /* the first words at a new place */
    arrive(o) {
      this.reset(); this.last.status = o.t; const w = o.wx, vi = ["Đã tới " + o.place.vi + "."], en = ["We have reached " + o.place.en + "."];
      if (o.age) { vi.push("Thời điểm: " + o.age + " triệu năm trước."); en.push("The time is " + o.age + " million years ago."); }
      if (w) { vi.push("Ngoài trời " + temp(w.temp, true) + (w.wind > 1 ? ", gió " + Math.round(w.wind) + " mét mỗi giây" : "") + "."); en.push("Outside it is " + temp(w.temp) + (w.wind > 1 ? ", wind " + Math.round(w.wind) + " metres per second" : "") + "."); this.wx = w.name && w.name.en; }
      if (o.g && Math.abs(o.g - 9.8) > 0.4) { const p = Math.round(o.g / 9.807 * 100); vi.push("Trọng lực bằng " + p + " phần trăm Trái Đất."); en.push("Gravity is " + p + " percent of the Earth's."); }
      return { key: "arrive", pri: 2, tone: "info", vi: vi.join(" "), en: en.join(" ") };
    }
    /* o: t s, up m above ground, vs, speed m/s, auto, ttc s, crash 0..1, hull %, wx, el (Sun, degrees), heat 0..1, places [{ id, n, km, off (rad) }] */
    step(o) {
      const out = [], t = o.t, add = (key, pri, vi, en, tone) => out.push({ key, pri, vi, en, tone: tone || "info" });
      if (o.crash > 0 && this.ok("crash", t, 4)) { add("crash", 3, "Va chạm! Vỏ tàu còn " + o.hull + " phần trăm.", "Impact! Hull at " + o.hull + " percent.", "alarm"); this.last.pull = t; }
      this.level = o.auto || !(o.ttc < 8) ? 0 : o.ttc < 3.4 ? 2 : 1;
      if (this.level === 2) { if (this.ok("pull", t, 2.6)) add("pull", 3, "Kéo lên! Kéo lên!", "Pull up! Pull up!", "alarm"); this.last.ahead = t; }
      else if (this.level === 1 && this.ok("ahead", t, 12)) add("ahead", 2, "Chú ý, địa hình phía trước.", "Caution, terrain ahead.", "warn");
      if (this.auto != null && this.auto !== o.auto && this.ok("hands", t, 6)) add("hands", 1, o.auto ? "Đã bật tự lái." : "Bạn đang cầm lái.", o.auto ? "Autopilot on." : "You have control."); this.auto = o.auto;
      if (this.up != null && !this.level) {
        const th = DOWN.filter((h) => this.up > h && o.up <= h).pop(), hi = UP.filter((h) => this.up < h && o.up >= h).pop();
        if (th && o.vs < -3 && this.ok("d" + th, t, o.auto ? 90 : 20) && this.ok("alt", t, 1.6)) add("alt", 1, "Độ cao " + metres(th, true) + ".", "Altitude " + metres(th) + ".", th <= 200 ? "warn" : "info");
        if (hi && this.ok("u" + hi, t, 60)) add("alt", 1, "Đã lên tới " + metres(hi, true) + ".", "Passing " + metres(hi) + ".");
      } this.up = o.up;
      let next = null; for (const p of o.places || []) {
        const eta = p.km * 1000 / Math.max(o.speed, 60), s = this.seen[p.id] || 0; if (p.km > 400 && s) { this.seen[p.id] = 0; continue; }
        if (Math.abs(p.off) < 0.6 && (!next || p.km < next.km)) next = p;
        if (s < 2 && p.km < 7) { this.seen[p.id] = 2; if (s) add("over", 1, "Ngay bên dưới là " + p.n.vi + ".", "Right below us: " + p.n.en + "."); }
        else if (!s && eta < 50 && p.km > 9 && Math.abs(p.off) < 0.5 && this.ok("near", t, 8)) { this.seen[p.id] = 1; const km = Math.max(1, p.km > 50 ? r1(p.km, 10) : Math.round(p.km)); add("near", 1, "Sắp tới " + p.n.vi + ", còn " + km + " ki-lô-mét.", "Approaching " + p.n.en + ", " + km + " kilometres to go."); }
      } this.next = next;
      if (o.wx && o.wx.name) { const n = o.wx.name; if (this.wx && this.wx !== n.en && this.ok("wx", t, 40)) add("wx", 1, "Thời tiết đổi: " + n.vi.toLowerCase() + ", " + temp(o.wx.temp, true) + ".", "Weather change: " + n.en.toLowerCase() + ", " + temp(o.wx.temp) + "."); this.wx = n.en; if (o.wx.wind > 18 && this.ok("wind", t, 120)) add("wind", 1, "Gió mạnh, " + Math.round(o.wx.wind) + " mét mỗi giây.", "Strong wind, " + Math.round(o.wx.wind) + " metres per second.", "warn"); }
      if (o.el != null) { if (this.el != null && this.el * o.el < 0 && this.ok("sun", t, 60)) add("sun", 1, o.el < 0 ? "Mặt Trời vừa lặn. Đã bật đèn soi." : "Mặt Trời đang mọc.", o.el < 0 ? "The Sun has set. Lamps are on." : "The Sun is rising."); this.el = o.el; }
      if (o.heat > 0.84 && this.ok("heat", t, 45)) add("heat", 1, "Động cơ đang rất nóng.", "Engines are running very hot.", "warn");
      if (out.length) this.last.status = t; else if (!this.level && this.ok("status", t, 70)) add("status", 0, "Độ cao " + metres(o.up, true) + ". Tốc độ " + r1(o.speed * 3.6, 100) + " ki-lô-mét giờ.", "Altitude " + metres(o.up) + ". Speed " + r1(o.speed * 3.6, 100) + " kilometres per hour.");
      return out;
    }
  }

  /* one sentence at a time: danger cuts in, other words wait for their turn and are dropped when they are stale */
  class Line {
    constructor(speak) { this.speak = speak; this.now = null; this.wait = null; }
    say(m, t) { if (this.now && t < this.now.end && m.pri < 3) { if (!this.wait || m.pri >= this.wait.m.pri) this.wait = { m, t }; return false; } this.start(m, t); return true; }
    start(m, t) { const len = Math.max(2.2, Math.max(m.vi.split(" ").length / 3.4, m.en.split(" ").length / 2.6) + 0.8); this.now = { m, end: t + len }; if (m.pri === 3) this.wait = null; this.speak(m, len); }
    step(t) { if (this.now && t >= this.now.end) { this.now = null; const w = this.wait; this.wait = null; if (w && t - w.t < 7) this.start(w.m, t); } return this.now && this.now.m; }
    done(t) { if (this.now) this.now.end = Math.min(this.now.end, t + 0.35); }
    clear() { this.now = this.wait = null; }
  }

  class Voice {
    constructor() { this.on = true; this.n = 0; try { this.on = localStorage.getItem("skyward_ai_voice") !== "0"; } catch (_) {} const s = this.syn(); if (s) { try { s.getVoices(); } catch (_) {} } }
    syn() { return root.speechSynthesis && root.SpeechSynthesisUtterance ? root.speechSynthesis : null; }
    native() { const p = root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.SkywardVoice; return p || null; }
    set(v) { this.on = v; try { localStorage.setItem("skyward_ai_voice", v ? "1" : "0"); } catch (_) {} if (!v) this.stop(); }
    stop() { this.n++; const p = this.native(), s = this.syn(); if (p) p.stop().catch(() => {}); else if (s) s.cancel(); }
    /* the voice that fits the language, or null: Vietnamese is never read by an English voice */
    pick(lang) { const s = this.syn(); return s && root.SkyStory ? root.SkyStory.pickVoice(s.getVoices(), lang) : null; }
    say(text, lang, urgent, end) {
      if (!this.on) return false; const my = ++this.n, fin = () => { if (my === this.n) end(); }, p = this.native();
      if (p) { p.speak({ text, lang: lang === "vi" ? "vi-VN" : "en-US", rate: urgent ? 1.2 : 1.05 }).then(fin, fin); return true; }
      const s = this.syn(), v = this.pick(lang); if (!v || (root.navigator.userActivation && !root.navigator.userActivation.hasBeenActive)) return false;
      s.cancel(); const u = new root.SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = urgent ? 1.25 : 1.08; u.pitch = 1; u.onend = u.onerror = fin; s.speak(u); return true;
    }
  }

  /* ---------- the glass ---------- */
  const G = "#8dffbe", AM = "#ffc46b", RD = "#ff6a55";
  /* o: W, H, px (device pixels), at(az, el) -> [x, y] on the screen or null, head, vs, speed, up, hdg, auto, boost, brake, level, blink, num, lang, places, next, wx, clock, title, jump, aim [x, y] */
  function glass(g, o) {
    const { W, H } = o, vi = o.lang === "vi", s = Math.max(0.78, Math.min(1.25, Math.min(W / 900, H / 520))), cx = W / 2, cy = H * (H > W ? 0.40 : 0.44), rx = Math.min(W * 0.27, 300 * s), ry = Math.min(H * 0.30, 210 * s);
    g.setTransform(o.px, 0, 0, o.px, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = "round"; g.textBaseline = "middle";
    const F = (n, w) => { g.font = (w || 600) + " " + Math.round(n * s) + "px 'JetBrains Mono', 'Be Vietnam Pro', ui-monospace, monospace"; };
    const say = (x, X, Y, a, c) => { g.textAlign = a || "left"; g.lineWidth = 3.2; g.strokeStyle = "rgba(0,14,8,.62)"; g.strokeText(x, X, Y); g.fillStyle = c || G; g.fillText(x, X, Y); };
    const path = (c, w, f) => { for (const [k, q] of [["rgba(0,14,8,.45)", w + 2], [c, w]]) { g.strokeStyle = k; g.lineWidth = q; g.beginPath(); f(); g.stroke(); } }, ln = (...p) => { for (let i = 0; i < p.length; i += 4) { g.moveTo(p[i], p[i + 1]); g.lineTo(p[i + 2], p[i + 3]); } };
    if (o.jump != null) { path(G, 2, () => { g.arc(cx, cy, 74 * s, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.max(0.002, Math.min(1, o.jump))); }); F(26, 700); say(Math.round(o.jump * 100) + "%", cx, cy, "center"); F(14); say(o.title, cx, cy + 104 * s, "center"); return; }
    /* horizon and climb lines, where the real horizon is */
    const by = o.cabin ? H * (H > W ? 0.60 : 0.655) - 30 * s : cy + ry + 26 * s; g.save(); g.beginPath(); g.rect(cx - rx, cy - ry, rx * 2, Math.min(ry * 2, by - 16 * s - cy + ry)); g.clip(); const dip = o.dip || 0;
    for (let e = -40; e <= 40; e += 5) { const w = (e ? (e % 10 ? 1.6 : 3.2) : 14) * D2R, a = o.at(o.head - w, e * D2R - (e ? 0 : dip)), b = o.at(o.head + w, e * D2R - (e ? 0 : dip)); if (!a || !b) continue; if (!e) { const m = o.at(o.head, -dip) || a; path(G, 1.8, () => ln(a[0], a[1], a[0] + (m[0] - a[0]) * 0.72, a[1] + (m[1] - a[1]) * 0.72, b[0], b[1], b[0] + (m[0] - b[0]) * 0.72, b[1] + (m[1] - b[1]) * 0.72)); continue; } g.setLineDash(e < 0 ? [6, 5] : []); path(G, 1.4, () => ln(a[0], a[1], b[0], b[1])); g.setLineDash([]); if (e % 10 === 0) { F(12); say(String(e), b[0] + 7, b[1]); } } g.restore();
    /* where the ship is really going */
    const fp = o.at(o.head, Math.atan2(o.vs, Math.max(1, o.speed))); if (fp && Math.abs(fp[0] - cx) < W * 0.45 && fp[1] > 0 && fp[1] < H) { const r = 9 * s; path(o.level === 2 ? RD : G, 2.2, () => { g.moveTo(fp[0] + r, fp[1]); g.arc(fp[0], fp[1], r, 0, 6.284); ln(fp[0] - r * 2.6, fp[1], fp[0] - r, fp[1], fp[0] + r, fp[1], fp[0] + r * 2.6, fp[1], fp[0], fp[1] - r, fp[0], fp[1] - r * 2); }); }
    /* places */
    let used = []; for (const p of o.places.slice(0, 5)) { const q = o.at(o.head + p.off, -p.dip); if (!q || q[1] < 60 || q[1] > H * 0.72 || Math.abs(q[0] - cx) > rx + 10 * s || p.km > 600) continue; const r = 7 * s, y = Math.min(q[1], H * 0.6); path(G, 1.8, () => { g.moveTo(q[0], y - r); g.lineTo(q[0] + r, y); g.lineTo(q[0], y + r); g.lineTo(q[0] - r, y); g.closePath(); }); if (used.some((u) => Math.abs(u - q[0]) < 150 * s)) continue; used.push(q[0]); F(12); say(p.n[o.lang].split(",")[0], q[0], y - 30 * s, "center"); say(o.num(p.km, p.km < 10 ? 1 : 0) + " km", q[0], y - 16 * s, "center"); }
    /* heading strip */
    const hy = 34 * s + (o.top || 0), hw = Math.min(W * 0.24, 210 * s), k = hw / 30; g.save(); g.beginPath(); g.rect(cx - hw, hy - 24 * s, hw * 2, 50 * s); g.clip(); for (let d = Math.ceil((o.hdg - 32) / 5) * 5; d <= o.hdg + 32; d += 5) { const x = cx + (d - o.hdg) * k, n = (d % 360 + 360) % 360; path(G, 1.4, () => ln(x, hy + 10 * s, x, hy + (d % 10 ? 15 : 19) * s)); if (d % 10 === 0) { F(12); say(n % 90 ? String(n / 10).padStart(2, "0") : (vi ? ["B", "Đ", "N", "T"] : ["N", "E", "S", "W"])[n / 90], x, hy, "center"); } } g.restore(); path(G, 2, () => { g.moveTo(cx, hy + 21 * s); g.lineTo(cx - 6 * s, hy + 30 * s); g.lineTo(cx + 6 * s, hy + 30 * s); g.closePath(); });
    /* speed on the left, height above the ground on the right */
    const lx = Math.max(12 + (o.side || 0), cx - rx - 118 * s), rxx = Math.min(W - 12 - (o.side || 0), cx + rx + 118 * s), low = o.level || o.up < 120 ? (o.level === 2 ? RD : AM) : G;
    const box = (x, a, v, u, n, c) => { const w = 104 * s, x0 = a === "left" ? x : x - w; g.fillStyle = "rgba(0,16,10,.30)"; g.fillRect(x0, cy - 19 * s, w, 38 * s); path(c, 1.8, () => g.rect(x0, cy - 19 * s, w, 38 * s)); F(21, 700); say(v, x0 + w - 8 * s, cy + 1, "right", c); F(12); say(n, x0, cy - 32 * s, "left"); say(u, x0 + w, cy - 32 * s, "right"); return x0; };
    const x1 = box(lx, "left", o.num(o.speed * 3.6), "km/h", vi ? "TỐC ĐỘ" : "SPEED", G), big = o.up >= 10000, x2 = box(rxx, "right", big ? o.num(o.up / 1000, 1) : o.num(o.up), big ? "km" : "m", vi ? "ĐỘ CAO" : "HEIGHT", low); F(13); say((o.vs >= 0 ? "▲ " : "▼ ") + o.num(Math.abs(o.vs)) + " m/s", x2, cy + 34 * s); say(o.auto ? "AUTO" : (vi ? "TAY LÁI" : "MANUAL"), x1, cy + 34 * s, "left", o.auto ? G : AM);
    if (o.boost > 0.05 || o.brake > 0.05) { const b = o.brake > 0.05, w = 104 * s; g.fillStyle = b ? RD : G; g.fillRect(x1, cy + 48 * s, w * Math.min(1, b ? o.brake : o.boost), 5 * s); path(b ? RD : G, 1.2, () => g.rect(x1, cy + 48 * s, w, 5 * s)); }
    /* what comes next, and the air outside */
    F(14, 700); if (o.next) { const e = o.next.km * 1000 / Math.max(60, o.speed); say("▸ " + o.next.n[o.lang].split(",")[0] + "  " + o.num(o.next.km, o.next.km < 10 ? 1 : 0) + " km  " + (e >= 60 ? Math.floor(e / 60) + (vi ? " phút " : " min ") : "") + Math.round(e % 60) + (vi ? " giây" : " s"), cx, by, "center"); } F(12, 500); if (o.wx) say(o.wx, cx, by + 20 * s, "center");
    if (o.aim) path("rgba(255,255,255,.85)", 1.5, () => { const [x, y] = o.aim, r = 11; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.284); ln(x - 2, y, x + 2, y); });
    if (o.level === 2) { if (o.blink) { F(34, 800); say(vi ? "KÉO LÊN" : "PULL UP", cx, cy + ry * 0.55, "center", RD); path(RD, 3, () => ln(cx - rx * 0.8, cy - ry * 0.8, cx - rx * 0.35, cy - ry * 0.35, cx + rx * 0.8, cy - ry * 0.8, cx + rx * 0.35, cy - ry * 0.35, cx - rx * 0.8, cy + ry * 0.8, cx - rx * 0.35, cy + ry * 0.35, cx + rx * 0.8, cy + ry * 0.8, cx + rx * 0.35, cy + ry * 0.35)); } }
    else if (o.level === 1) { F(20, 800); say(vi ? "ĐỊA HÌNH PHÍA TRƯỚC" : "TERRAIN AHEAD", cx, cy + ry * 0.55, "center", AM); }
  }
  const api = { Brain, Line, Voice, glass, hazard, MORE, metres }; if (typeof module !== "undefined" && module.exports) module.exports = api; root.ExploreCopilot = api;
})(typeof window !== "undefined" ? window : globalThis);
