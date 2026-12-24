/* SkyBodySpin (SKY-122): how fast the globe on screen turns. Only the drawn globe: the simulation clock, the light and
   the moons are never touched. One choice {mode, paused} is shared by every scene and kept from planet to planet; while
   it is untouched (mode null) each scene keeps its own default. Each scene owns its angle: create().
   Pure: module.exports under node, window.SkyBodySpin in the browser. */
(function (global) {
  "use strict";

  const TAU = Math.PI * 2;
  const STEPS = ["real", "slow", "mid", "fast"];
  const SECONDS = { slow: 60, mid: 20, fast: 6 };   // seconds per turn
  const BACK_S = 0.6;
  /* sidereal rotation, hours (rounded NASA fact-sheet values; the Sun at its equator); retro turns backwards */
  const PERIOD = {
    Sun: { h: 609.1 }, Mercury: { h: 1407.6 }, Venus: { h: 5832.5, retro: true }, Earth: { h: 23.9345 }, Moon: { h: 655.72 },
    Mars: { h: 24.6229 }, Jupiter: { h: 9.925 }, Saturn: { h: 10.656 }, Uranus: { h: 17.24, retro: true }, Neptune: { h: 16.11 },
    Pluto: { h: 153.29, retro: true, northPositive: true },   // backwards to its orbit, forwards about its IAU north (map top)
  };
  const wrap = (r) => ((r % TAU) + TAU) % TAU;
  const direction = (id) => (PERIOD[id] && PERIOD[id].retro && !PERIOD[id].northPositive ? -1 : 1);

  const create = () => ({ rad: 0, away: false, t: 0, from: 0 });

  function effective(choice, dflt, hasReal) {
    const mode = choice.mode || dflt.mode, paused = choice.mode ? choice.paused : !!dflt.paused;
    return { mode: mode === "real" && !hasReal ? "slow" : mode, paused };
  }

  /* one press of − / ⏸▶ / + */
  function step(choice, what, dflt, hasReal) {
    const e = effective(choice, dflt, hasReal), i = STEPS.indexOf(e.mode), lo = hasReal ? 0 : 1;
    choice.mode = what === "toggle" ? e.mode : STEPS[Math.max(lo, Math.min(STEPS.length - 1, i + (what === "faster" ? 1 : -1)))];
    choice.paused = what === "toggle" ? !e.paused : false;
    return choice;
  }
  const setReal = (choice) => { choice.mode = "real"; choice.paused = false; return choice; };

  /* -> {rad, own}: own is false while the scene's real angle (realRad) is the one to draw */
  function advance(s, eff, dt, realRad, reduced, dir) {
    if (realRad != null && eff.mode === "real" && !eff.paused) {
      if (s.away && !reduced) {
        if (s.t === 0) s.from = s.rad;
        s.t += dt;
        const k = Math.min(1, s.t / BACK_S), d = wrap(realRad - s.from + Math.PI) - Math.PI;
        if (k < 1) { s.rad = wrap(s.from + d * k * k * (3 - 2 * k)); return { rad: s.rad, own: true }; }
        s.away = false; s.t = 0; s.rad = wrap(realRad);
        return { rad: s.rad, own: true };
      }
      s.away = false; s.t = 0; s.rad = wrap(realRad);
      return { rad: s.rad, own: false };
    }
    s.away = true; s.t = 0;
    if (!eff.paused && SECONDS[eff.mode]) s.rad = wrap(s.rad + (dir || 1) * dt * TAU / SECONDS[eff.mode]);
    return { rad: s.rad, own: true };
  }

  const num = (n, lang) => Math.round(n).toLocaleString(lang === "en" ? "en-US" : "vi-VN");

  function periodText(id, lang) {
    const en = lang === "en", p = PERIOD[id];
    if (!p) return en ? "Rotation period not measured" : "Chưa đo được chu kỳ quay";
    let span;
    if (p.h >= 48) {
      const d = p.h / 24, text = (d >= 100 ? Math.round(d) : Math.round(d * 10) / 10).toLocaleString(en ? "en-US" : "vi-VN");
      span = text + (en ? " days" : " ngày");
    } else {
      const min = Math.round(p.h * 60);
      span = Math.floor(min / 60) + (en ? " h " : " giờ ") + (min % 60) + (en ? " min" : " phút");
    }
    return (en ? "Real: " + span + " per turn" : "Thật: " + span + "/vòng") + (p.retro ? (en ? " (backwards)" : " (quay ngược)") : "");
  }

  function speedText(id, eff, lang) {
    const en = lang === "en";
    if (eff.paused) return en ? "Standing still" : "Đứng yên";
    if (eff.mode === "real") return en ? "Real speed" : "Tốc độ thật";
    const sec = SECONDS[eff.mode], base = en ? sec + " s per turn" : sec + " s/vòng", p = PERIOD[id];
    return p ? base + " • " + (en ? num(p.h * 3600 / sec, lang) + "× faster" : "nhanh gấp " + num(p.h * 3600 / sec, lang) + " lần") : base;
  }

  const api = { PERIOD, SECONDS, create, effective, step, setReal, advance, direction, periodText, speedText };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyBodySpin = api;
})(typeof window !== "undefined" ? window : globalThis);
