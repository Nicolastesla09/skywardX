/* SkyTimeTransport (SKY-133): the play / pause buttons of the time machine and the small bar shown while time runs.
   The clock itself is SkyTimePlay (app/core/time-play.js); this file owns the DOM and asks the app to
   apply a value (every frame) and write it on screen (at most 5 times a second, and once when it stops).
   window.SkyTimeTransport.init(app) -> { frame(dt, ts), pause(reopen), playing(), refresh() }
   app: { lang(), value(tier), apply(tier, v), write(tier), layout() } */
(function (global) {
  "use strict";
  const TEXT = {
    vi: { group: "Chạy dòng thời gian", start: "⏮ Từ đầu", back: "◀ Về quá khứ", fwd: "▶ Tới tương lai", pause: "⏸ Tạm dừng",
      speed: "Tốc độ", mini: "Đang chạy thời gian", stop: "Tạm dừng", dir: "Đổi chiều", close: "Đóng", now: "Hiện tại",
      slow: "Gần hiện tại chạy chậm lại", bce: "TCN", year: "Năm", gyr: "tỷ năm", myr: "triệu năm", kyr: "nghìn năm" },
    en: { group: "Play the timeline", start: "⏮ From start", back: "◀ Into the past", fwd: "▶ To the future", pause: "⏸ Pause",
      speed: "Speed", mini: "Playing through time", stop: "Pause", dir: "Change direction", close: "Close", now: "Now",
      slow: "Slower near the present", bce: "BC", year: "", gyr: "Gyr", myr: "Myr", kyr: "kyr" },
  };

  const count = (n, lang, d) => n.toLocaleString(lang === "en" ? "en-US" : "vi-VN", { maximumFractionDigits: d || 0 });
  /* y is the astronomical year (0 = 1 BC). A calendar year has no thousands separator below 10,000. */
  function calendarYear(y, lang) {
    const n = y > 0 ? y : 1 - y, text = n < 10000 ? String(n) : count(n, lang);
    return y > 0 ? text : text + " " + TEXT[lang === "en" ? "en" : "vi"].bce;
  }
  const signedYears = (v, lang) => (v < 0 ? "−" : "+") + count(Math.abs(v), lang) + (lang === "en" ? " yr" : " năm");

  function yearText(tier, v, lang, thisYear) {
    const t = TEXT[lang === "en" ? "en" : "vi"], num = (n, d) => count(n, lang, d);
    if (tier !== "cosmic") {
      const y = Math.round(thisYear + v);
      return (y > 0 && t.year ? t.year + " " : "") + calendarYear(y, lang);
    }
    const a = Math.abs(v), sign = v > 0 ? "+" : "−";
    if (a < 1000) return t.now;
    if (a >= 1e9) return sign + num(a / 1e9, 2) + " " + t.gyr;
    if (a >= 1e6) return sign + num(a / 1e6, 1) + " " + t.myr;
    return sign + num(a / 1e3, 0) + " " + t.kyr;
  }

  function init(app) {
    const P = global.SkyTimePlay, doc = global.document;
    const $ = (id) => doc.getElementById(id);
    const tx = () => TEXT[app.lang() === "en" ? "en" : "vi"];
    const bar = $("time-machine-bar"), stage = $("sky-stage");
    let player = null, speed = 1, due = P.throttle(200), seen = 0, markUntil = 0;

    const el = (tag, cls, attrs) => { const e = doc.createElement(tag); if (cls) e.className = cls; for (const k in attrs || {}) e.setAttribute(k, attrs[k]); return e; };
    const button = (cls, attrs) => el("button", cls, Object.assign({ type: "button" }, attrs));

    const rows = ["millennia", "cosmic"].map((tier) => {
      const panel = $("tm-panel-" + tier);
      const row = el("div", "tm-transport", { role: "group" });
      const b = {};
      for (const k of ["start", "back", "fwd", "speed"]) { b[k] = button("tm-t", { "data-tm": k }); row.appendChild(b[k]); }
      panel.insertBefore(row, panel.firstChild);
      let note = null;
      if (tier === "cosmic") { note = el("p", "tm-slow"); panel.insertBefore(note, row.nextSibling); }
      b.start.addEventListener("click", () => run(tier, 1, true));
      b.back.addEventListener("click", () => press(tier, -1));
      b.fwd.addEventListener("click", () => press(tier, 1));
      b.speed.addEventListener("click", () => cycle());
      return { tier, row, note, b };
    });

    const mini = el("div", "tm-mini hidden", { id: "tm-mini", role: "group" });
    const year = el("span", "tm-mini-year", { id: "tm-mini-year" }), mark = el("span", "tm-mini-mark", { id: "tm-mini-mark", "aria-live": "polite" });
    const pp = button("tm-t", { id: "tm-mini-pp" }), dirB = button("tm-t", { id: "tm-mini-dir" });
    const speedB = button("tm-t", { id: "tm-mini-speed" }), closeB = button("tm-t", { id: "tm-mini-close" });
    pp.textContent = "⏸"; dirB.textContent = "⇄"; closeB.textContent = "✕";
    const info = el("div", "tm-mini-info"); info.append(year, mark);
    mini.append(info, pp, dirB, speedB, closeB);
    stage.appendChild(mini);
    pp.addEventListener("click", () => pause(true));
    dirB.addEventListener("click", () => { if (!player) return; const s = player.state(); player.setDir(-s.dir); if (!player.resume().playing) pause(true); refresh(); });
    speedB.addEventListener("click", () => cycle());
    closeB.addEventListener("click", () => pause(false));

    const playing = () => !!(player && player.state().playing);
    function cycle() { speed = P.nextSpeed(speed); if (player) player.setSpeed(speed); refresh(); }
    function press(tier, dir) {
      const s = player && player.state();
      if (s && s.playing && s.tier === tier && s.dir === dir) pause(true); else run(tier, dir, false);
    }
    function run(tier, dir, fromStart) {
      player = P.create({ tier, value: app.value(tier), dir, speed });
      if (fromStart) player.fromStart(); else player.resume();
      const s = player.state();
      if (!s.playing) { refresh(); return; }
      seen = s.value; markUntil = 0; mark.textContent = ""; due = P.throttle(200);
      app.apply(tier, s.value);
      app.write(tier);
      bar.classList.add("hidden");
      mini.classList.remove("hidden");
      refresh();
      app.layout();
    }
    /* reopen: the person stopped it (or it reached the end), so the time sheet comes back */
    function pause(reopen) {
      const shown = !mini.classList.contains("hidden");
      if (!shown && !playing()) return;
      if (player) { player.pause(); app.write(player.state().tier); }
      mini.classList.add("hidden");
      if (shown && reopen) bar.classList.remove("hidden");
      refresh();
      app.layout();
    }
    function frame(dt, ts) {
      if (!playing()) return;
      const s = player.step(dt);
      app.apply(s.tier, s.value);
      if (!due(ts, !s.playing)) return;
      app.write(s.tier);
      const passed = P.milestones(s.tier, seen, s.value);
      seen = s.value;
      if (passed.length) { mark.textContent = passed[passed.length - 1][app.lang() === "en" ? "en" : "vi"]; markUntil = ts + 3000; }
      else if (markUntil && ts > markUntil) { mark.textContent = ""; markUntil = 0; }
      year.textContent = yearText(s.tier, s.value, app.lang(), new Date().getFullYear());
      if (!s.playing) pause(true);
    }
    function refresh() {
      const t = tx(), s = player && player.state();
      for (const r of rows) {
        r.row.setAttribute("aria-label", t.group);
        const range = P.RANGES[r.tier], v = app.value(r.tier);
        r.b.start.textContent = t.start;
        for (const [k, d] of [["back", -1], ["fwd", 1]]) {
          const on = !!(s && s.playing && s.tier === r.tier && s.dir === d);
          r.b[k].textContent = on ? t.pause : t[k];
          r.b[k].setAttribute("aria-pressed", on ? "true" : "false");
          r.b[k].disabled = d > 0 ? v >= range.max : v <= range.min;
        }
        r.b.speed.textContent = speed + "x";
        r.b.speed.setAttribute("aria-label", t.speed + " " + speed + "x");
        if (r.note) r.note.textContent = t.slow;
      }
      mini.setAttribute("aria-label", t.mini);
      pp.setAttribute("aria-label", t.stop); dirB.setAttribute("aria-label", t.dir);
      speedB.textContent = speed + "x"; speedB.setAttribute("aria-label", t.speed + " " + speed + "x");
      closeB.setAttribute("aria-label", t.close);
      if (s) year.textContent = yearText(s.tier, s.value, app.lang(), new Date().getFullYear());
    }
    doc.addEventListener("visibilitychange", () => { if (doc.hidden) pause(true); });
    refresh();
    return { frame, pause, playing, refresh };
  }

  const api = { init, yearText, calendarYear, signedYears };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyTimeTransport = api;
})(typeof window !== "undefined" ? window : globalThis);
