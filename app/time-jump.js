/* SkyTimeJump (SKY-050): what the user types in the Motion panel — "jump N units" and "run at N units per second".
   Months, years and centuries move by the calendar (same clock time, 31 Jan + 1 month = end of February);
   hours and days by fixed milliseconds. Results stay inside the ephemeris calendar [minMs, maxMs].
   Pure: module.exports under node, window.SkyTimeJump in the browser. */
(function (global) {
  "use strict";

  const UNIT_S = { minute: 60, hour: 3600, day: 86400, month: 2629746, year: 31557600, century: 3155760000 };
  const MAX_RATE = 100 * UNIT_S.year; // 100 years per second: the whole 1600–2400 span in 8 s
  const MAX_N = 1e6;

  function addMonths(ms, months) {
    const d = new Date(ms);
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + months;
    const ty = y + Math.floor(m / 12), tm = ((m % 12) + 12) % 12;
    const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    const t = new Date(ms);
    t.setUTCFullYear(ty, tm, Math.min(d.getUTCDate(), last));
    return t.getTime();
  }

  /* → { ms, clamped } or null when n / unit is not usable */
  function jump(ms, n, unit, minMs, maxMs) {
    n = Number(n);
    if (!Number.isFinite(ms) || !Number.isFinite(n) || n === 0 || !UNIT_S[unit]) return null;
    n = Math.max(-MAX_N, Math.min(MAX_N, n));
    let out;
    if (unit === "month" || unit === "year" || unit === "century") {
      const months = Math.round(n * (unit === "month" ? 1 : unit === "year" ? 12 : 1200));
      if (months === 0) return null;
      out = Math.abs(months) > 12 * 1e5 ? (months > 0 ? Infinity : -Infinity) : addMonths(ms, months);
    } else {
      out = ms + n * UNIT_S[unit] * 1000;
    }
    const c = Math.max(minMs, Math.min(maxMs, out));
    return { ms: c, clamped: c !== out };
  }

  /* → { rate: simulated seconds per real second (>0), dir: ±1, capped } or null */
  function rate(n, unit) {
    n = Number(n);
    if (!Number.isFinite(n) || n === 0 || !UNIT_S[unit]) return null;
    const raw = Math.abs(n) * UNIT_S[unit];
    const r = Math.max(1, Math.min(MAX_RATE, raw));
    return { rate: r, dir: n < 0 ? -1 : 1, capped: raw > MAX_RATE };
  }

  const api = { jump, rate, UNIT_S, MAX_RATE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyTimeJump = api;
})(typeof window !== "undefined" ? window : globalThis);
