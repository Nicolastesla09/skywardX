/* SkyEvents (SKY-039): the coming sky events for one place, computed on the device with the vendored Astronomy
   Engine. Lunar and solar eclipses (with "seen from here?"), full and new moons, meteor-shower peaks (with the
   Moon's brightness), oppositions of Mars–Neptune and greatest elongations of Mercury and Venus.
   Times in and out are UTC milliseconds; no Date object is handed to Astronomy Engine (realm-safe).
   Pure: module.exports under node, window.SkyEvents in the browser. */
(function (global) {
  "use strict";

  const J2000_MS = 946728000000;
  const DAY = 86400000;
  const toTime = (A, ms) => A.MakeTime((ms - J2000_MS) / DAY);
  const toMs = (t) => Math.round(t.ut * DAY + J2000_MS);

  const LUNAR = {
    total: ["Nguyệt thực toàn phần", "Total lunar eclipse"],
    partial: ["Nguyệt thực một phần", "Partial lunar eclipse"],
    penumbral: ["Nguyệt thực nửa tối", "Penumbral lunar eclipse"],
  };
  const SOLAR = {
    total: ["Nhật thực toàn phần", "Total solar eclipse"],
    annular: ["Nhật thực hình khuyên", "Annular solar eclipse"],
    partial: ["Nhật thực một phần", "Partial solar eclipse"],
    hybrid: ["Nhật thực lai", "Hybrid solar eclipse"],
  };
  const VI_BODY = { Mercury: "Thủy", Venus: "Kim", Mars: "Hỏa", Jupiter: "Mộc", Saturn: "Thổ", Uranus: "Thiên Vương", Neptune: "Hải Vương" };
  const OUTER = ["Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
  const INNER = ["Mercury", "Venus"];

  function upcoming(A, observer, fromMs, days, showers) {
    const obs = new A.Observer(observer.lat, observer.lon, 0);
    const endMs = fromMs + days * DAY;
    const out = [];
    const inWin = (ms) => ms >= fromMs && ms < endMs;
    const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
    const push = (kind, at, vi, en, detail, localVisible, body) => {
      out.push({ id: kind + ":" + iso(at) + (body ? ":" + body : ""), kind, at, body, vi, en, localVisible, detail: detail || {} });
    };
    const moonAlt = (ms) => {
      const t = toTime(A, ms);
      const eq = A.Equator("Moon", t, obs, true, true);
      return A.Horizon(t, obs, eq.ra, eq.dec, "normal").altitude;
    };

    // lunar eclipses
    for (let e = A.SearchLunarEclipse(toTime(A, fromMs)); ; e = A.NextLunarEclipse(e.peak)) {
      const at = toMs(e.peak);
      if (at >= endMs) break;
      const names = LUNAR[e.kind] || LUNAR.partial;
      if (inWin(at)) push("lunarEclipse", at, names[0], names[1], { type: e.kind }, moonAlt(at) > 0);
    }

    // local solar eclipses in the window, used to answer "seen from here?"
    const local = [];
    for (let l = A.SearchLocalSolarEclipse(toTime(A, fromMs - DAY), obs); ; l = A.NextLocalSolarEclipse(l.peak.time, obs)) {
      const at = toMs(l.peak.time);
      if (at >= endMs + DAY) break;
      local.push({ at, obscuration: l.obscuration });
    }
    for (let e = A.SearchGlobalSolarEclipse(toTime(A, fromMs)); ; e = A.NextGlobalSolarEclipse(e.peak)) {
      const at = toMs(e.peak);
      if (at >= endMs) break;
      if (!inWin(at)) continue;
      const names = SOLAR[e.kind] || SOLAR.partial;
      const seen = local.find((l) => Math.abs(l.at - at) <= DAY);
      const detail = { type: e.kind };
      if (seen && Number.isFinite(seen.obscuration)) detail.obscuration = Math.round(seen.obscuration * 1000) / 1000;
      push("solarEclipse", at, names[0], names[1], detail, Boolean(seen));
    }

    // full and new moons
    for (let q = A.SearchMoonQuarter(toTime(A, fromMs)); ; q = A.NextMoonQuarter(q)) {
      const at = toMs(q.time);
      if (at >= endMs) break;
      if (!inWin(at)) continue;
      if (q.quarter === 2) push("fullMoon", at, "Trăng tròn", "Full Moon", {}, null);
      else if (q.quarter === 0) push("newMoon", at, "Trăng mới", "New Moon", {}, null);
    }

    // meteor-shower peaks: 13:00 UTC = 20:00 in Vietnam on the peak date
    const y0 = new Date(fromMs).getUTCFullYear(), y1 = new Date(endMs).getUTCFullYear();
    for (const sh of showers || []) {
      if (!sh || !Array.isArray(sh.peakMd)) continue;
      for (let y = y0; y <= y1; y++) {
        const at = Date.UTC(y, sh.peakMd[0] - 1, sh.peakMd[1], 13);
        if (!inWin(at)) continue;
        const moonIllum = Math.round(A.Illumination("Moon", toTime(A, at)).phase_fraction * 100);
        push("meteorPeak", at, "Cực điểm mưa sao băng " + sh.nameVi, sh.nameEn + " meteor shower peak",
          { zhr: sh.zhr, moonIllum }, null, sh.id);
      }
    }

    // oppositions
    for (const body of OUTER) {
      let from = fromMs;
      for (let k = 0; k < 4; k++) {
        const at = toMs(A.SearchRelativeLongitude(body, 0, toTime(A, from)));
        if (at >= endMs) break;
        if (inWin(at)) push("opposition", at, "Sao " + VI_BODY[body] + " xung đối (sáng nhất trong năm)",
          body + " at opposition (brightest of the year)", {}, null, body);
        from = at + DAY;
      }
    }

    // greatest elongations
    for (const body of INNER) {
      let from = fromMs;
      for (let k = 0; k < 12; k++) {
        const m = A.SearchMaxElongation(body, toTime(A, from));
        const at = toMs(m.time);
        if (at >= endMs) break;
        const morning = m.visibility === "morning";
        if (inWin(at)) push("elongation", at,
          "Sao " + VI_BODY[body] + " xa Mặt Trời nhất (" + (morning ? "buổi sáng" : "buổi tối") + ")",
          body + " at greatest elongation (" + (morning ? "morning" : "evening") + ")",
          { visibility: morning ? "morning" : "evening", elongation: Math.round(m.elongation * 10) / 10 }, null, body);
        from = at + DAY;
      }
    }

    out.sort((a, b) => a.at - b.at);
    return out;
  }

  /* SKY-054: when is an event "on"? A shower peak is the night of the peak (the stored time is 20:00 in Vietnam,
     the night runs to dawn); an eclipse its few hours; a full/new moon its day; a planet's best its few days. */
  const HOUR = 3600000;
  const SPAN = { meteorPeak: [-2, 11], lunarEclipse: [-3, 3], solarEclipse: [-3, 3], fullMoon: [-12, 12], newMoon: [-12, 12], opposition: [-72, 72], elongation: [-72, 72] };
  function span(ev) { const w = SPAN[ev && ev.kind] || [-12, 12]; return { start: ev.at + w[0] * HOUR, end: ev.at + w[1] * HOUR }; }
  function status(ev, nowMs) { const w = span(ev); return nowMs < w.start ? "upcoming" : nowMs <= w.end ? "now" : "missed"; }

  /* the moment worth replaying: what to look at, and when it stands highest in a dark sky */
  function bestMoment(A, observer, ev, showers) {
    const obs = new A.Observer(observer.lat, observer.lon, 0);
    let target = null;
    if (ev.kind === "meteorPeak") { const sh = (showers || []).find((x) => x && x.id === ev.body); if (sh && Number.isFinite(sh.ra)) target = { ra: sh.ra, dec: sh.dec }; }
    else if (ev.kind === "fullMoon" || ev.kind === "lunarEclipse") target = { body: "Moon" };
    else if (ev.kind === "solarEclipse") target = { body: "Sun" };
    else if (ev.kind === "opposition" || ev.kind === "elongation") target = { body: ev.body };
    const altOf = (name, ms, ra, dec) => {
      const t = toTime(A, ms);
      if (name) { const eq = A.Equator(name, t, obs, true, true); ra = eq.ra; dec = eq.dec; } else ra /= 15;
      return A.Horizon(t, obs, ra, dec, "normal").altitude;
    };
    const tAlt = (ms) => (target.body ? altOf(target.body, ms) : altOf(null, ms, target.ra, target.dec));
    // eclipses and the new moon happen at one instant: that is the moment
    if (!target || ev.kind === "lunarEclipse" || ev.kind === "solarEclipse") return { ms: ev.at, target, alt: target ? tAlt(ev.at) : null };
    const w = ev.kind === "meteorPeak" ? span(ev) : { start: ev.at - 12 * HOUR, end: ev.at + 12 * HOUR };
    const sunMax = ev.kind === "elongation" ? -6 : -12;
    let best = null;
    for (let ms = w.start; ms <= w.end; ms += 10 * 60000) {
      if (altOf("Sun", ms) > sunMax) continue;
      const a = tAlt(ms);
      if (!best || a > best.alt) best = { ms, alt: a };
    }
    if (!best) best = { ms: ev.at, alt: tAlt(ev.at) };
    return { ms: best.ms, target, alt: Math.round(best.alt * 10) / 10 };
  }

  /* the next time the same thing happens (same shower, same planet, same kind of eclipse or moon) */
  function nextLike(A, observer, ev, fromMs, showers) {
    for (const days of [400, 800]) {
      const hit = upcoming(A, observer, fromMs, days, showers).find((e) => e.kind === ev.kind && (e.body || "") === (ev.body || ""));
      if (hit) return hit;
    }
    return null;
  }

  const api = { upcoming, span, status, bestMoment, nextLike };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.SkyEvents = api;
})(typeof window !== "undefined" ? window : globalThis);
