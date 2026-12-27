/* SkyBirthTime (SKY-206 B1): Historical IANA timezone & civil birth instant resolver.
   Separates three independent concepts:
   - Birth context (date, civil time, IANA tz, birthplace per person)
   - Observer (where the user is currently looking at the sky)
   - Chart convention (Tử Vi btResolve / birthSouth / lunar calendar — NEVER double-subtracted here!)
   Pure UMD: module.exports under Node, window.SkyBirthTime in the browser. */
(function (global) {
  "use strict";

  const HOUR = 3600000;
  const MIN = 60000;

  const OFFLINE_BIRTH_CITIES = [
    { name: "TP. Hồ Chí Minh", en: "Ho Chi Minh City", lat: 10.8231, lon: 106.6297, tz: "Asia/Ho_Chi_Minh", cc: "VN" },
    { name: "Hà Nội", en: "Hanoi", lat: 21.0285, lon: 105.8542, tz: "Asia/Ho_Chi_Minh", cc: "VN" },
    { name: "Đà Nẵng", en: "Da Nang", lat: 16.0544, lon: 108.2022, tz: "Asia/Ho_Chi_Minh", cc: "VN" },
    { name: "Cần Thơ", en: "Can Tho", lat: 10.0452, lon: 105.7469, tz: "Asia/Ho_Chi_Minh", cc: "VN" },
    { name: "Huế", en: "Hue", lat: 16.4637, lon: 107.5909, tz: "Asia/Ho_Chi_Minh", cc: "VN" },
    { name: "Singapore", en: "Singapore", lat: 1.3521, lon: 103.8198, tz: "Asia/Singapore", cc: "SG" },
    { name: "Bangkok", en: "Bangkok", lat: 13.7563, lon: 100.5018, tz: "Asia/Bangkok", cc: "TH" },
    { name: "Tokyo", en: "Tokyo", lat: 35.6762, lon: 139.6503, tz: "Asia/Tokyo", cc: "JP" },
    { name: "Seoul", en: "Seoul", lat: 37.5665, lon: 126.9780, tz: "Asia/Seoul", cc: "KR" },
    { name: "Bắc Kinh", en: "Beijing", lat: 39.9042, lon: 116.4074, tz: "Asia/Shanghai", cc: "CN" },
    { name: "Mumbai", en: "Mumbai", lat: 19.0760, lon: 72.8777, tz: "Asia/Kolkata", cc: "IN" },
    { name: "Sydney", en: "Sydney", lat: -33.8688, lon: 151.2093, tz: "Australia/Sydney", cc: "AU" },
    { name: "London", en: "London", lat: 51.5074, lon: -0.1278, tz: "Europe/London", cc: "GB" },
    { name: "Paris", en: "Paris", lat: 48.8566, lon: 2.3522, tz: "Europe/Paris", cc: "FR" },
    { name: "Madrid", en: "Madrid", lat: 40.4168, lon: -3.7038, tz: "Europe/Madrid", cc: "ES" },
    { name: "New York", en: "New York", lat: 40.7128, lon: -74.0060, tz: "America/New_York", cc: "US" },
    { name: "Los Angeles", en: "Los Angeles", lat: 34.0522, lon: -118.2437, tz: "America/Los_Angeles", cc: "US" },
  ];

  function parseStrictCoord(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === "string" && v.trim() === "") return NaN;
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  }

  function isValidTz(tz) {
    if (!tz || typeof tz !== "string") return false;
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: tz });
      return true;
    } catch (_) {
      return false;
    }
  }

  function civilPartsAt(utcMs, tz) {
    const f = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
      hour12: false,
    });
    const out = {};
    f.formatToParts(new Date(utcMs)).forEach((pt) => {
      if (pt.type !== "literal") out[pt.type] = Number(pt.value);
    });
    if (out.hour === 24) out.hour = 0;
    return out;
  }

  function offsetMinAt(utcMs, tz) {
    const p = civilPartsAt(utcMs, tz);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second || 0);
    return Math.round((asUtc - utcMs) / MIN);
  }

  function matchesCivil(utcMs, tz, y, m, d, H, M) {
    const p = civilPartsAt(utcMs, tz);
    return p.year === y && p.month === m && p.day === d && p.hour === H && p.minute === M;
  }

  /* Find all UTC instants in [approx - 26h, approx + 26h] matching civil (y, m, d, H, M) in IANA tz. */
  function findCivilMatches(y, m, d, H, M, tz) {
    const wallUtc = Date.UTC(y, m - 1, d, H, M, 0);
    const seenOff = new Set();
    const candidates = [];
    // Probe offsets at -18h, 0h, +18h around wall clock to catch DST transitions
    [-18 * HOUR, -6 * HOUR, 0, 6 * HOUR, 18 * HOUR].forEach((shift) => {
      const off = offsetMinAt(wallUtc + shift, tz);
      if (seenOff.has(off)) return;
      seenOff.add(off);
      const guess = wallUtc - off * MIN;
      if (matchesCivil(guess, tz, y, m, d, H, M)) {
        if (!candidates.some((c) => c.utcMs === guess)) {
          candidates.push({ utcMs: guess, offsetMin: off });
        }
      }
    });
    candidates.sort((a, b) => a.utcMs - b.utcMs);
    return candidates;
  }

  function parseTimeHM(str) {
    if (typeof str !== "string") return null;
    const m = /^(\d{1,2}):(\d{2})$/.exec(str.trim());
    if (!m) return null;
    const h = Number(m[1]), mi = Number(m[2]);
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    return { h, mi };
  }

  function parseDob(dob) {
    if (typeof dob !== "string") return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
    if (!m) return null;
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    return { y, m: mo, d };
  }

  /* Pure resolver returning structured certainty status:
     exact | ambiguous | nonexistent | estimated | illustrative | manual_offset | missing_tz | invalid_dob */
  function resolveBirthInstant(input) {
    input = input || {};
    const dob = parseDob(input.dob);
    if (!dob) return { ok: false, status: "invalid_dob", utcMs: null };

    const tzRaw = typeof input.birthTz === "string" ? input.birthTz.trim() : "";
    const hasTz = isValidTz(tzRaw);
    const manualOff = parseStrictCoord(input.birthTzOffsetMin);
    if (!hasTz && !Number.isFinite(manualOff)) {
      return { ok: false, status: "missing_tz", utcMs: null, tz: tzRaw };
    }

    const hm = parseTimeHM(input.birthTime);
    const hcRaw = input.hourChi;
    const hasHourChi = hcRaw !== "" && hcRaw !== null && hcRaw !== undefined && Number.isInteger(Number(hcRaw)) && Number(hcRaw) >= 0 && Number(hcRaw) <= 11;

    // 1. Exact civil clock time supplied
    if (hm) {
      if (!hasTz) {
        const utcMs = Date.UTC(dob.y, dob.m - 1, dob.d, hm.h, hm.mi, 0) - manualOff * MIN;
        return {
          ok: true, status: "manual_offset", utcMs, offsetMin: manualOff, tz: "",
          civil: { y: dob.y, m: dob.m, d: dob.d, h: hm.h, mi: hm.mi },
        };
      }
      const matches = findCivilMatches(dob.y, dob.m, dob.d, hm.h, hm.mi, tzRaw);
      if (matches.length === 0) {
        // DST spring-forward gap — NEVER silently jump to the next hour!
        return {
          ok: false, status: "nonexistent", utcMs: null, tz: tzRaw,
          civil: { y: dob.y, m: dob.m, d: dob.d, h: hm.h, mi: hm.mi },
        };
      }
      if (matches.length >= 2) {
        // DST fall-back repeat — expose both candidates; honor explicit choice if provided.
        const idx = (input.birthDstChoice === 1 || input.birthDstChoice === "1") ? 1 : 0;
        const pick = matches[idx];
        return {
          ok: true, status: "ambiguous", utcMs: pick.utcMs, offsetMin: pick.offsetMin,
          candidates: matches, choiceIndex: idx, needsChoice: input.birthDstChoice === undefined || input.birthDstChoice === null || input.birthDstChoice === "",
          tz: tzRaw, civil: { y: dob.y, m: dob.m, d: dob.d, h: hm.h, mi: hm.mi },
        };
      }
      return {
        ok: true, status: "exact", utcMs: matches[0].utcMs, offsetMin: matches[0].offsetMin,
        tz: tzRaw, civil: { y: dob.y, m: dob.m, d: dob.d, h: hm.h, mi: hm.mi },
      };
    }

    // 2. Only hourChi (2-hour Earthly Branch range) known
    if (hasHourChi) {
      const hc = Number(hcRaw);
      // Tý (0) spans 23:00 previous day -> 01:00;Sửu (1) 01:00-03:00 ...
      const midHour = (hc * 2) % 24;
      const startHour = hc === 0 ? 23 : hc * 2 - 1;
      const startDayShift = hc === 0 ? -1 : 0;
      const resolveCivil = (y, m, d, h, mi) => {
        if (!hasTz) return Date.UTC(y, m - 1, d, h, mi, 0) - manualOff * MIN;
        const ms = findCivilMatches(y, m, d, h, mi, tzRaw);
        return ms.length ? ms[0].utcMs : (Date.UTC(y, m - 1, d, h, mi, 0) - offsetMinAt(Date.UTC(y, m - 1, d, h, mi, 0), tzRaw) * MIN);
      };
      const baseDate = new Date(Date.UTC(dob.y, dob.m - 1, dob.d + startDayShift));
      const rangeStartMs = resolveCivil(baseDate.getUTCFullYear(), baseDate.getUTCMonth() + 1, baseDate.getUTCDate(), startHour, 0);
      const midMs = resolveCivil(dob.y, dob.m, dob.d, midHour, 0);
      const rangeEndMs = rangeStartMs + 2 * HOUR;
      return {
        ok: true, status: "estimated", utcMs: midMs, rangeStartMs, rangeEndMs,
        hourChi: hc, tz: hasTz ? tzRaw : "",
        offsetMin: hasTz ? offsetMinAt(midMs, tzRaw) : manualOff,
        civil: { y: dob.y, m: dob.m, d: dob.d, h: midHour, mi: 0 },
      };
    }

    // 3. Date only: illustrative hour (never silently pretend 12:00 is exact birth time)
    const illH = Number.isFinite(Number(input.illustrativeHour))
      ? Math.max(0, Math.min(23, Math.floor(Number(input.illustrativeHour))))
      : 12;
    const illOff = hasTz ? offsetMinAt(Date.UTC(dob.y, dob.m - 1, dob.d, illH, 0), tzRaw) : manualOff;
    const matches = hasTz ? findCivilMatches(dob.y, dob.m, dob.d, illH, 0, tzRaw) : [];
    const utcMs = matches.length ? matches[0].utcMs : (Date.UTC(dob.y, dob.m - 1, dob.d, illH, 0) - illOff * MIN);
    return {
      ok: true, status: "illustrative", utcMs, offsetMin: matches.length ? matches[0].offsetMin : illOff,
      illustrativeHour: illH, tz: hasTz ? tzRaw : "",
      civil: { y: dob.y, m: dob.m, d: dob.d, h: illH, mi: 0 },
    };
  }

  /* Sanitize optional versioned birth-context fields attached to a person record. */
  function sanitizeBirthContext(raw) {
    if (!raw || typeof raw !== "object") return {};
    const out = {};
    const place = typeof raw.birthPlace === "string" ? Array.from(raw.birthPlace.trim()).slice(0, 80).join("") : "";
    const lat = parseStrictCoord(raw.birthLat);
    const lon = parseStrictCoord(raw.birthLon);
    const tz = typeof raw.birthTz === "string" ? raw.birthTz.trim() : "";
    const off = parseStrictCoord(raw.birthTzOffsetMin);
    if (place) out.birthPlace = place;
    if (Number.isFinite(lat) && lat >= -90 && lat <= 90) out.birthLat = lat;
    if (Number.isFinite(lon) && lon >= -180 && lon <= 180) out.birthLon = lon;
    if (tz && isValidTz(tz)) out.birthTz = tz;
    if (Number.isFinite(off) && off >= -840 && off <= 840) out.birthTzOffsetMin = Math.round(off);
    if (raw.birthDstChoice === 0 || raw.birthDstChoice === 1 || raw.birthDstChoice === "0" || raw.birthDstChoice === "1") {
      out.birthDstChoice = Number(raw.birthDstChoice);
    }
    if (["exact", "ambiguous", "estimated", "illustrative", "manual_offset", "legacy_vn"].includes(raw.birthTimeCertainty)) {
      out.birthTimeCertainty = raw.birthTimeCertainty;
    }
    if (Object.keys(out).length) out.birthCtxVersion = 1;
    return out;
  }

  /* Preserve civil local birth time across year-step anniversary scrubbing (handles Feb 29 & DST). */
  function snapYearMs(targetMs, birthContext) {
    if (!birthContext || !Number.isFinite(birthContext.birthMs)) return targetMs;
    const tz = birthContext.tz && isValidTz(birthContext.tz) ? birthContext.tz : "UTC";
    const bp = civilPartsAt(birthContext.birthMs, tz);
    const tp = civilPartsAt(targetMs, tz);
    const targetYear = tp.year;
    const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
    let day = bp.day;
    if (bp.month === 2 && bp.day === 29 && !isLeap(targetYear)) day = 28;
    const matches = findCivilMatches(targetYear, bp.month, day, bp.hour, bp.minute, tz);
    if (matches.length) return matches[0].utcMs;
    const fallbackOff = offsetMinAt(Date.UTC(targetYear, bp.month - 1, day, bp.hour, bp.minute), tz);
    return Date.UTC(targetYear, bp.month - 1, day, bp.hour, bp.minute) - fallbackOff * MIN;
  }

  function lookupOfflineCity(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return OFFLINE_BIRTH_CITIES.slice();
    return OFFLINE_BIRTH_CITIES.filter((c) =>
      c.name.toLowerCase().includes(q) || c.en.toLowerCase().includes(q) || c.tz.toLowerCase().includes(q)
    );
  }

  const api = {
    OFFLINE_BIRTH_CITIES,
    isValidTz,
    parseStrictCoord,
    civilPartsAt,
    offsetMinAt,
    findCivilMatches,
    resolveBirthInstant,
    sanitizeBirthContext,
    snapYearMs,
    lookupOfflineCity,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyBirthTime = api;
})(typeof window !== "undefined" ? window : globalThis);
