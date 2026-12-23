/* SkyTimePlay (SKY-133): play / pause for the simulated timeline. Pure maths, no DOM, no timers: the app's render
   loop calls step(dtSeconds) and writes the value on screen itself. Values are years relative to now.
   millennia runs linearly (1x = 1,000 years a second). cosmic runs on a symlog scale so the years around the
   present do not flash past (1x = the whole range in about 60 s); the screen should say "slower near the present".
   module.exports under node, window.SkyTimePlay in the browser. */
(function (global) {
  "use strict";

  const RANGES = Object.freeze({
    millennia: Object.freeze({ min: -10000, max: 100000 }),
    cosmic: Object.freeze({ min: -4e9, max: 5e9 }),
  });
  const SPEEDS = Object.freeze([0.5, 1, 2, 4]);
  const MILLENNIA_RATE = 1000, COSMIC_SECONDS = 60, COSMIC_C = 1e7, MAX_DT = 0.1;

  const symlog = (v) => Math.sign(v) * Math.log10(1 + Math.abs(v) / COSMIC_C);
  const unsymlog = (u) => Math.sign(u) * (Math.pow(10, Math.abs(u)) - 1) * COSMIC_C;

  const nextSpeed = (k) => SPEEDS[(SPEEDS.indexOf(k) + 1) % SPEEDS.length];

  // only points the app already names: the year buttons and the epoch buttons
  const M = (at, id, vi, en) => Object.freeze({ at, id, vi, en });
  const MILESTONES = {
    millennia: [
      M(-4000, "thuban", "Thuban làm sao Bắc Cực (~2000 TCN)", "Thuban is the pole star (~2000 BCE)"),
      M(0, "now", "Hiện tại", "Now"),
      M(12000, "vega", "+12.000 năm: Chức Nữ (Vega) gần cực", "+12,000 years: Vega near the pole"),
      M(50000, "y50k", "+50.000 năm", "+50,000 years"),
    ],
    cosmic: [
      M(-4e9, "-4Gyr", "-4 tỷ năm", "-4 Gyr"),
      M(-100e6, "-100Myr", "-100 triệu năm", "-100 Myr"),
      M(0, "now", "Hiện tại", "Now"),
      M(100e6, "+100Myr", "+100 triệu năm", "+100 Myr"),
      M(4e9, "+4Gyr", "+4 tỷ năm", "+4 Gyr"),
      M(5e9, "+5Gyr", "+5 tỷ năm", "+5 Gyr"),
    ],
  };
  /* milestones passed going from a to b: b included, a excluded, in travel order */
  function milestones(tier, a, b) {
    const list = MILESTONES[tier] || [];
    if (b > a) return list.filter((m) => m.at > a && m.at <= b);
    if (b < a) return list.filter((m) => m.at < a && m.at >= b).reverse();
    return [];
  }

  /* due(nowMs, force) → true when the text may be written again (default: 5 times a second) */
  function throttle(intervalMs) {
    const gap = intervalMs || 200;
    let last = -Infinity;
    return (nowMs, force) => {
      if (!force && nowMs - last < gap) return false;
      last = nowMs;
      return true;
    };
  }

  function create(opts) {
    const o = opts || {};
    const tier = o.tier, range = RANGES[tier];
    if (!range) throw new Error("SkyTimePlay: unknown tier " + tier);
    let value = Number.isFinite(o.value) ? o.value : 0;
    let dir = o.dir === -1 ? -1 : 1;
    let speed = SPEEDS.includes(o.speed) ? o.speed : 1;
    let playing = false;

    // a typed year may lie outside the range: it is kept, and only the way back into the range can play
    const can = (d) => (d > 0 ? value < range.max : value > range.min);
    const pos = (v) => (tier === "cosmic" ? symlog(v) : v);
    function state() {
      const p = (pos(value) - pos(range.min)) / (pos(range.max) - pos(range.min));
      return { tier, value, dir, speed, playing, ended: !can(dir), canBack: can(-1), canForward: can(1), progress: Math.max(0, Math.min(1, p)) };
    }
    function step(dtSec) {
      const dt = dtSec > 0 ? Math.min(MAX_DT, dtSec) : 0;
      if (!playing || !dt) return state();
      let next;
      if (tier === "cosmic") {
        const rate = (symlog(range.max) - symlog(range.min)) / COSMIC_SECONDS;
        next = unsymlog(symlog(value) + dir * speed * rate * dt);
      } else next = value + dir * speed * MILLENNIA_RATE * dt;
      // 1e-6 year: floating point must not leave the player a hair short of the end
      if (dir > 0 && next >= range.max - 1e-6) next = range.max;
      if (dir < 0 && next <= range.min + 1e-6) next = range.min;
      value = next;
      if (!can(dir)) playing = false;
      return state();
    }
    const pause = () => { playing = false; return state(); };
    const resume = () => { playing = can(dir); return state(); };
    const setDir = (d) => { if (d === 1 || d === -1) dir = d; if (!can(dir)) playing = false; return state(); };
    const setSpeed = (k) => { if (SPEEDS.includes(k)) speed = k; return state(); };
    const seek = (v) => { if (Number.isFinite(v)) { value = v; playing = false; } return state(); };
    const toggle = (d) => { if (playing && dir === d) return pause(); setDir(d); return resume(); };
    const fromStart = () => { value = range.min; dir = 1; playing = true; return state(); };

    return { step, pause, resume, setDir, setSpeed, seek, toggle, fromStart, state };
  }

  const api = { RANGES, SPEEDS, create, milestones, nextSpeed, throttle, symlog, unsymlog };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyTimePlay = api;
})(typeof window !== "undefined" ? window : globalThis);
