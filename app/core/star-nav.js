/* SKY-081: 🧭 Đi theo sao — walk a fixed compass bearing by sighting a bright star. Stars drift ≈15° an hour along
   the sky, so no single star marks a heading for long: the user locks the bearing once, and the app picks the bright
   star that is easiest to aim at near it, says which side of the star to walk and by how much (in degrees and fists
   at arm's length, ≈10° each), and hands over to the next star when the current one drifts more than 30° off the
   bearing, sinks under 5° or climbs past 62°. While the star stays usable it is kept, even if a slightly better one
   appears, so the guide does not flap. Pure, so it is testable in Node. */
(function (global) {
  "use strict";
  const LIM = { off: 30, pickAltMin: 8, pickAltMax: 55, keepAltMin: 5, keepAltMax: 62 };
  const VI16 = ["B", "BĐB", "ĐB", "ĐĐB", "Đ", "ĐĐN", "ĐN", "NĐN", "N", "NTN", "TN", "TTN", "T", "TTB", "TB", "BTB"];
  const EN16 = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];

  function mod360(a) { return ((a % 360) + 360) % 360; }
  function norm180(a) { const x = mod360(a); return x > 180 ? x - 360 : x; }
  function offOf(az, bearing) { return Math.round(norm180(az - bearing) * 10) / 10; }
  function usable(s, bearing) {
    return !!s && Number.isFinite(s.az) && Number.isFinite(s.alt)
      && s.alt >= LIM.keepAltMin && s.alt <= LIM.keepAltMax && Math.abs(norm180(s.az - bearing)) < LIM.off;
  }
  function score(s, off) {
    const m = Math.max(-1, Math.min(2.5, Number.isFinite(s.mag) ? s.mag : 2.5));
    return Math.abs(off) + 6 * m + Math.max(0, s.alt - 40) * 0.5 + Math.max(0, 15 - s.alt);
  }
  function pick(cands, bearing) {
    let best = null, bs = Infinity;
    (cands || []).forEach((s) => {
      if (!s || !Number.isFinite(s.az) || !Number.isFinite(s.alt)) return;
      if (s.alt < LIM.pickAltMin || s.alt > LIM.pickAltMax) return;
      const off = norm180(s.az - bearing);
      if (Math.abs(off) >= LIM.off) return;
      const sc = score(s, off);
      if (sc < bs) { bs = sc; best = s; }
    });
    return best ? Object.assign({}, best, { off: offOf(best.az, bearing) }) : null;
  }
  function step(prevId, cands, bearing) {
    const prev = prevId ? (cands || []).find((s) => s && s.id === prevId) : null;
    if (prev && usable(prev, bearing)) return Object.assign({}, prev, { off: offOf(prev.az, bearing) });
    return pick(cands, bearing);
  }
  function fistTxt(f, en) {
    const whole = Math.floor(f), half = f - whole >= 0.5;
    const n = (whole ? String(whole) : "") + (half ? "½" : "");
    return en ? `${n} fist${f > 1 ? "s" : ""}` : `${n} nắm tay`;
  }
  function advice(off, lang) {
    const en = lang === "en", d = Math.round(Math.abs(off));
    if (Math.abs(off) < 2) return en ? "Walk straight at the star" : "Đi thẳng về phía sao";
    const f = Math.round(d / 5) / 2;
    const hand = f >= 0.5 ? ` (≈ ${fistTxt(f, en)})` : "";
    if (en) return `Keep the star ${d}° to your ${off > 0 ? "right" : "left"}${hand}`;
    return `Đi lệch ${off > 0 ? "trái" : "phải"} sao ${d}°${hand}`;
  }
  function untilSwitch(posAt, bearing, opts) {
    const o = opts || {}, stepMin = o.stepMin || 5, maxMin = o.maxMin || 180;
    for (let m = stepMin; m <= maxMin; m += stepMin) if (!usable(posAt(m), bearing)) return m;
    return null;
  }
  function compass16(bearing, lang) { return (lang === "en" ? EN16 : VI16)[Math.round(mod360(bearing) / 22.5) % 16]; }
  function parseBearing(raw) {
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.round(mod360(n) * 10) / 10 : null;
  }

  /* SKY-082: while walking, how far the phone's heading is off the locked bearing: on course under 5°, near under
     15°, off beyond (the app buzzes once when the walker goes off). Positive: heading right of the bearing. */
  function courseOff(heading, bearing) { return Math.round(norm180(heading - bearing)); }
  function course(dev, lang) {
    const en = lang === "en", d = Math.round(Math.abs(dev));
    const state = Math.abs(dev) < 5 ? "on" : Math.abs(dev) < 15 ? "near" : "off";
    if (state === "on") return { state, text: en ? "✓ On course" : "✓ Đúng hướng" };
    if (dev > 0) return { state, text: en ? `↰ ${d}° right of course — turn left` : `↰ Lệch phải ${d}° — quay trái` };
    return { state, text: en ? `↱ ${d}° left of course — turn right` : `↱ Lệch trái ${d}° — quay phải` };
  }

  const api = { LIM, pick, step, usable, advice, untilSwitch, compass16, parseBearing, norm180, courseOff, course };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyStarNav = api;
})(typeof window !== "undefined" ? window : globalThis);
