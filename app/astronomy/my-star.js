/* SkyMyStar (SKY-052 / SKY-203 A1): ⭐ Sao của tôi.
   Two folk/astrology ideas of "my star", each tied to a real place in the sky:
   - Cửu Diệu, the Vietnamese yearly "sao chiếu mệnh", picked by tuổi mụ and gender.
   - The Western traditional ruling planet of the tropical sun sign.
   All timestamps in/out are UTC milliseconds (never passing Date objects to Astronomy Engine).
   Coordinate contracts:
   - eclLon(): tropical ecliptic longitude of date (degrees, [0, 360)).
   - where(): returns EQJ J2000 ra (deg [0, 360)) & dec (deg), plus topocentric alt/az (deg, normal refraction, 0 m).
   - path(): sweeps [fromMs, fromMs + days * DAY] including the final partial step and windows shorter than step.
     Candidate detection uses fast (no-aberration) samples; final refinement uses full-precision eclLon (with aberration)
     via bisection until bracket width < 30_000 ms (0.5 min, max 40 iterations). Exact millisecond claims are not made.
   - sampleTrack():
     * mode="stars": EQJ J2000 unit directions (geocentric by default, optional topocentric for Moon parallax parity).
     * mode="tonight": topocentric alt/az at a fixed validated observer over the requested window.
   Readings are folk culture, labelled as such by the UI.
   Pure UMD: module.exports under Node, window.SkyMyStar in the browser. */
(function (global) {
  "use strict";

  const ALGO_VERSION = "2.0.0";
  const J2000_MS = 946728000000;
  const DAY = 86400000;
  const HOUR = 3600000;
  const DEG = Math.PI / 180;
  const BISECT_TOL_MS = 30000;
  const BISECT_MAX_ITERS = 40;
  const DEDUP_WINDOW_MS = 6 * HOUR;

  const toTime = (A, ms) => A.MakeTime((ms - J2000_MS) / DAY);
  const norm = (x) => ((x % 360) + 360) % 360;
  const dLon = (a, b) => {
    const d = norm(a - b);
    return d > 180 ? d - 360 : d;
  };
  const isVi = (lang) => lang === "vi";

  const CUU_DIEU = [
    { key: "laHau", vi: "La Hầu", en: "La Hầu (Rahu)", body: "NorthNode", tone: "bad",
      mean: { vi: "Hung tinh, nam kỵ nhất. Dân gian dặn giữ lời ăn tiếng nói, tránh thị phi, kiện tụng; tháng giêng và tháng bảy cần thận trọng.",
              en: "A malefic star, hardest on men. Folk advice: mind your words, avoid quarrels and lawsuits; take care in the 1st and 7th lunar months." } },
    { key: "thoTu", vi: "Thổ Tú", en: "Thổ Tú (Saturn)", body: "Saturn", tone: "mixed",
      mean: { vi: "Sao trung tính hơi xấu: dễ gặp tiểu nhân, việc nhà chưa yên, đi xa kém thuận; tháng tư và tháng tám nên chậm lại.",
              en: "Neutral leaning bad: watch for petty people, unsettled home matters, travel goes less smoothly; slow down in the 4th and 8th lunar months." } },
    { key: "thuyDieu", vi: "Thủy Diệu", en: "Thủy Diệu (Mercury)", body: "Mercury", tone: "good",
      mean: { vi: "Phúc lộc tinh: tài lộc, học hành, giao tiếp thuận. Nữ nên cẩn trọng sông nước và lời nói vào tháng tư, tháng tám.",
              en: "A star of luck: money, study and talk go well. Women are told to be careful near water and with words in the 4th and 8th lunar months." } },
    { key: "thaiBach", vi: "Thái Bạch", en: "Thái Bạch (Venus)", body: "Venus", tone: "bad",
      mean: { vi: "Hung tinh về tiền bạc: dễ hao tài, tán của, nên giữ của và cẩn thận tiểu nhân; tháng năm là tháng dân gian dặn kỹ nhất.",
              en: "A malefic for money: spending and losses come easily, keep your savings close and watch for petty people; folk lore singles out the 5th lunar month." } },
    { key: "thaiDuong", vi: "Thái Dương", en: "Thái Dương (Sun)", body: "Sun", tone: "good",
      mean: { vi: "Cát tinh, tốt nhất cho nam: công danh, sự nghiệp và tài lộc sáng sủa; tháng sáu và tháng mười đẹp nhất.",
              en: "A benefic, best for men: career, standing and money look bright; the 6th and 10th lunar months are the best." } },
    { key: "vanHan", vi: "Vân Hán", en: "Vân Hán (Mars)", body: "Mars", tone: "mixed",
      mean: { vi: "Sao trung tính hơi xấu: dễ nóng nảy, va chạm, cãi cọ; nên giữ bình tĩnh, cẩn thận đi lại vào tháng hai và tháng tám.",
              en: "Neutral leaning bad: tempers flare, bumps and arguments; keep calm and travel carefully in the 2nd and 8th lunar months." } },
    { key: "keDo", vi: "Kế Đô", en: "Kế Đô (Ketu)", body: "SouthNode", tone: "bad",
      mean: { vi: "Hung tinh, nữ kỵ nhất: dễ buồn phiền, hao tài, tai tiếng; tháng ba và tháng chín cần thận trọng.",
              en: "A malefic star, hardest on women: worries, losses and gossip; take care in the 3rd and 9th lunar months." } },
    { key: "thaiAm", vi: "Thái Âm", en: "Thái Âm (Moon)", body: "Moon", tone: "good",
      mean: { vi: "Cát tinh, tốt nhất cho nữ: danh lợi, hỷ sự, gia đạo êm ấm; tháng chín được xem là tháng đẹp.",
              en: "A benefic, best for women: recognition, happy events and a calm home; the 9th lunar month is counted as a good one." } },
    { key: "mocDuc", vi: "Mộc Đức", en: "Mộc Đức (Jupiter)", body: "Jupiter", tone: "good",
      mean: { vi: "Cát tinh: bình an, hôn nhân và hỷ sự thuận lợi, sức khỏe ổn; tháng mười và tháng chạp đẹp nhất.",
              en: "A benefic: peace, marriage and happy events go well, health holds; the 10th and 12th lunar months are the best." } },
  ];
  const BY_KEY = {};
  CUU_DIEU.forEach((s) => { BY_KEY[s.key] = s; });
  const MALE = ["laHau", "thoTu", "thuyDieu", "thaiBach", "thaiDuong", "vanHan", "keDo", "thaiAm", "mocDuc"];
  const FEMALE = ["keDo", "vanHan", "mocDuc", "thaiAm", "thoTu", "laHau", "thaiDuong", "thaiBach", "thuyDieu"];

  function tuoiMu(birthLunarYear, nowLunarYear) { return nowLunarYear - birthLunarYear + 1; }
  function cuuDieu(age, gender) {
    const seq = gender === "male" ? MALE : gender === "female" ? FEMALE : null;
    if (!seq || !Number.isFinite(age)) return null;
    return BY_KEY[seq[(((age - 10) % 9) + 9) % 9]];
  }

  const SIGNS = [
    { vi: "Bạch Dương", en: "Aries", sym: "♈" }, { vi: "Kim Ngưu", en: "Taurus", sym: "♉" }, { vi: "Song Tử", en: "Gemini", sym: "♊" },
    { vi: "Cự Giải", en: "Cancer", sym: "♋" }, { vi: "Sư Tử", en: "Leo", sym: "♌" }, { vi: "Xử Nữ", en: "Virgo", sym: "♍" },
    { vi: "Thiên Bình", en: "Libra", sym: "♎" }, { vi: "Bọ Cạp", en: "Scorpio", sym: "♏" }, { vi: "Nhân Mã", en: "Sagittarius", sym: "♐" },
    { vi: "Ma Kết", en: "Capricorn", sym: "♑" }, { vi: "Bảo Bình", en: "Aquarius", sym: "♒" }, { vi: "Song Ngư", en: "Pisces", sym: "♓" },
  ];
  const RULERS = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"];
  const NAMES = {
    Sun: ["Mặt Trời", "the Sun"], Moon: ["Mặt Trăng", "the Moon"], Mercury: ["Sao Thủy", "Mercury"], Venus: ["Sao Kim", "Venus"],
    Mars: ["Sao Hỏa", "Mars"], Jupiter: ["Sao Mộc", "Jupiter"], Saturn: ["Sao Thổ", "Saturn"],
    NorthNode: ["La Hầu (điểm giao lên của quỹ đạo Mặt Trăng)", "La Hầu (the Moon's ascending node)"],
    SouthNode: ["Kế Đô (điểm giao xuống của quỹ đạo Mặt Trăng)", "Kế Đô (the Moon's descending node)"],
  };
  const SHORT = { NorthNode: ["La Hầu", "La Hầu"], SouthNode: ["Kế Đô", "Kế Đô"] };
  const bodyName = (b, lang, short) => {
    const r = (short && SHORT[b]) || NAMES[b] || [b, b];
    return isVi(lang) ? r[0] : r[1];
  };
  const isNode = (b) => b === "NorthNode" || b === "SouthNode";

  function parseStrictCoord(v) {
    if (v === null || v === undefined) return NaN;
    if (typeof v === "string" && v.trim() === "") return NaN;
    const n = Number(v);
    return Number.isFinite(n) ? n : NaN;
  }

  /* Strict observer validation: 0 is valid ((0,0), (0,106), (51.48,0)); empty/NaN/out-of-range are rejected. */
  function validateObserver(obs) {
    if (!obs || typeof obs !== "object") return { ok: false, reason: "missing" };
    const lat = parseStrictCoord(obs.lat);
    const lon = parseStrictCoord(obs.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { ok: false, reason: "missing_or_nan" };
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return { ok: false, reason: "out_of_range" };
    const elev = parseStrictCoord(obs.elevM);
    return { ok: true, lat, lon, elevM: Number.isFinite(elev) ? elev : 0 };
  }

  /* Ecliptic longitude of date, degrees [0, 360). */
  function eclLon(A, body, ms, fast) {
    const t = toTime(A, ms);
    if (body === "Sun") return norm(A.SunPosition(t).elon);
    if (body === "Moon") return norm(A.EclipticGeoMoon(t).lon);
    if (isNode(body)) {
      const T = t.tt / 36525; // Meeus 47.7, mean ascending node
      const om = norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T);
      return body === "NorthNode" ? om : norm(om + 180);
    }
    return norm(A.Ecliptic(A.GeoVector(body, t, !fast)).elon);
  }

  function eqjVec(A, body, ms, obsOrNull) {
    const t = toTime(A, ms);
    if (isNode(body)) {
      const lon = eclLon(A, body, ms, false) * DEG;
      const T = t.tt / 36525;
      const eps = (23.4392911 - 0.0130042 * T) * DEG;
      const raDeg = norm(Math.atan2(Math.sin(lon) * Math.cos(eps), Math.cos(lon)) / DEG);
      const decDeg = Math.asin(Math.sin(eps) * Math.sin(lon)) / DEG;
      return A.RotateVector(A.Rotation_EQD_EQJ(t), A.VectorFromSphere(new A.Spherical(decDeg, raDeg, 1), t));
    }
    if (obsOrNull) {
      const j = A.Equator(body, t, obsOrNull, false, true);
      return A.VectorFromSphere(new A.Spherical(j.dec, j.ra * 15, 1), t);
    }
    return A.GeoVector(body, t, true);
  }

  /* True geocentric spherical angular separation (degrees, [0, 180]). */
  function angularSepDeg(A, bodyA, bodyB, ms) {
    if (!bodyA || !bodyB || bodyA === bodyB) return 0;
    const vA = eqjVec(A, bodyA, ms, null);
    const vB = eqjVec(A, bodyB, ms, null);
    const mA = Math.hypot(vA.x, vA.y, vA.z);
    const mB = Math.hypot(vB.x, vB.y, vB.z);
    if (!mA || !mB) return NaN;
    const dot = Math.max(-1, Math.min(1, (vA.x * vB.x + vA.y * vB.y + vA.z * vB.z) / (mA * mB)));
    return Math.acos(dot) / DEG;
  }

  function sunSign(A, birthMs) { return Math.floor(eclLon(A, "Sun", birthMs, false) / 30) % 12; }
  function ruler(sign) { return RULERS[((sign % 12) + 12) % 12]; }

  /* Where the body is at ms (UTC), seen from observer {lat, lon}. */
  function where(A, body, ms, observer) {
    const vObs = validateObserver(observer);
    if (!vObs.ok) throw new Error("Invalid observer coordinates: " + vObs.reason);
    const t = toTime(A, ms);
    const obs = new A.Observer(vObs.lat, vObs.lon, vObs.elevM);
    const lon = eclLon(A, body, ms, false);
    const retro = isNode(body)
      ? true
      : (body === "Sun" || body === "Moon")
        ? false
        : dLon(eclLon(A, body, ms + DAY / 2, false), eclLon(A, body, ms - DAY / 2, false)) < 0;
    let raH, dec, raJ, decJ, rise = null, set = null;
    if (isNode(body)) {
      const T = t.tt / 36525;
      const eps = (23.4392911 - 0.0130042 * T) * DEG;
      const l = lon * DEG;
      raH = norm(Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l)) / DEG) / 15;
      dec = Math.asin(Math.sin(eps) * Math.sin(l)) / DEG;
      const v = A.RotateVector(A.Rotation_EQD_EQJ(t), A.VectorFromSphere(new A.Spherical(dec, raH * 15, 1), t));
      const j = A.EquatorFromVector(v);
      raJ = j.ra;
      decJ = j.dec;
    } else {
      const eq = A.Equator(body, t, obs, true, true);
      raH = eq.ra;
      dec = eq.dec;
      const j = A.Equator(body, t, obs, false, true);
      raJ = j.ra;
      decJ = j.dec;
      const r = A.SearchRiseSet(body, obs, +1, t, 1.2);
      const s = A.SearchRiseSet(body, obs, -1, t, 1.2);
      rise = r ? Math.round(r.ut * DAY + J2000_MS) : null;
      set = s ? Math.round(s.ut * DAY + J2000_MS) : null;
    }
    const hor = A.Horizon(t, obs, raH, dec, "normal");
    const c = A.Constellation(raJ, decJ);
    return {
      body, lon, sign: Math.floor(lon / 30) % 12, retro,
      ra: norm(raJ * 15), dec: decJ,
      alt: hor.altitude, az: norm(hor.azimuth), up: hor.altitude > 0,
      rise, set,
      con: { symbol: c.symbol, name: c.name },
    };
  }

  /* Best dark-sky viewing moment within ±18h of eventMs for an observer.
     Returns explicit { ok: false, reason } for Sun, lunar nodes, or when unobservable. */
  function bestViewingMoment(A, body, eventMs, observer) {
    if (body === "Sun") return { ok: false, reason: "sun_safety" };
    if (isNode(body)) return { ok: false, reason: "invisible_node" };
    const vObs = validateObserver(observer);
    if (!vObs.ok) return { ok: false, reason: "invalid_observer" };
    const obs = new A.Observer(vObs.lat, vObs.lon, vObs.elevM);
    const stepMs = 30 * 60 * 1000;
    const startMs = eventMs - 18 * HOUR;
    const endMs = eventMs + 18 * HOUR;
    let best = null;
    for (let ms = startMs; ms <= endMs; ms += stepMs) {
      const t = toTime(A, ms);
      const sunEq = A.Equator("Sun", t, obs, true, true);
      const sunHor = A.Horizon(t, obs, sunEq.ra, sunEq.dec, "normal");
      if (sunHor.altitude > -6) continue; // brighter than civil twilight
      const eq = A.Equator(body, t, obs, true, true);
      const hor = A.Horizon(t, obs, eq.ra, eq.dec, "normal");
      if (hor.altitude < 5) continue;
      if (!best || hor.altitude > best.alt) {
        best = { ok: true, ms: Math.round(ms), alt: hor.altitude, az: norm(hor.azimuth), sunAlt: sunHor.altitude };
      }
    }
    return best || { ok: false, reason: "not_visible_in_window" };
  }

  const OTHERS = ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];

  function bisect(f, a, b, tolMs, maxIters) {
    let lo = Math.min(a, b);
    let hi = Math.max(a, b);
    let flo = f(lo);
    const tol = tolMs || BISECT_TOL_MS;
    const lim = maxIters || BISECT_MAX_ITERS;
    if (flo === 0) return lo;
    for (let i = 0; i < lim && hi - lo > tol; i++) {
      const m = (lo + hi) / 2;
      const fm = f(m);
      if (fm === 0) return m;
      if ((fm > 0) === (flo > 0)) {
        lo = m;
        flo = fm;
      } else {
        hi = m;
      }
    }
    return (lo + hi) / 2;
  }

  function makeEventId(body, ev) {
    const detail = ev.kind === "ingress"
      ? String(ev.sign)
      : ev.kind === "station"
        ? (ev.retro ? "R" : "D")
        : String(ev.other || "");
    return `${body}:${ev.kind}:${detail}:${Math.round(ev.at / 60000)}`;
  }

  /* Sign changes (ingress), retrograde/direct stations, and ecliptic-longitude meetings (conj) in [fromMs, fromMs + days * DAY]. */
  function path(A, body, fromMs, days) {
    if (!Number.isFinite(fromMs) || !Number.isFinite(days) || days <= 0) return [];
    const step = body === "Moon" ? DAY / 4 : 2 * DAY;
    const end = fromMs + days * DAY;
    const out = [];
    const lonFast = (ms) => eclLon(A, body, ms, true);
    const lonFull = (ms) => eclLon(A, body, ms, false);
    const oLonFast = (o, ms) => eclLon(A, o, ms, true);
    const oLonFull = (o, ms) => eclLon(A, o, ms, false);
    const speedFast = (ms) => dLon(lonFast(ms + DAY / 4), lonFast(ms - DAY / 4));
    const speedFull = (ms) => dLon(lonFull(ms + DAY / 4), lonFull(ms - DAY / 4));
    const canTurn = !isNode(body) && body !== "Sun" && body !== "Moon";
    const others = body === "Moon" ? [] : isNode(body) ? ["Sun"] : OTHERS.filter((o) => o !== body);

    let a = fromMs;
    let pL = lonFast(a);
    let pS = canTurn ? speedFast(a) : 0;
    const pD = others.map((o) => dLon(pL, oLonFast(o, a)));

    while (a < end) {
      const b = Math.min(a + step, end);
      const L = lonFast(b);

      // 1. Tropical 30° sign boundary ingress (handles 359°/0° wrap and retrograde back-crossings)
      const sA = Math.floor(pL / 30) % 12;
      const sB = Math.floor(L / 30) % 12;
      if (sA !== sB) {
        const edgeB = sB * 30;
        const edgeA = sA * 30;
        const b0 = Math.abs(dLon(L, edgeB)) <= 15 ? edgeB : edgeA;
        const at = bisect((m) => dLon(lonFull(m), b0), a, b);
        const signAfter = Math.floor(lonFull(Math.min(end, at + 60000)) / 30) % 12;
        if (Math.abs(dLon(lonFull(at), b0)) < 0.25) {
          out.push({ kind: "ingress", at: Math.round(at), sign: signAfter });
        }
      }

      // 2. Retrograde/direct station (speed sign reversal)
      if (canTurn) {
        const S = speedFast(b);
        const Sstep = dLon(L, pL);
        const turned = (S < 0 && pS >= 0) || (S >= 0 && pS < 0) || (a > fromMs && (Sstep < 0) !== (pS < 0));
        if (turned) {
          const lo = Math.max(fromMs, a - (a > fromMs ? step : 0));
          const at = bisect(speedFull, lo, b);
          const before = speedFull(at - 6 * HOUR);
          const after = speedFull(at + 6 * HOUR);
          if ((before < 0) !== (after < 0) || Math.abs(speedFull(at)) < 0.05) {
            out.push({ kind: "station", at: Math.round(at), retro: after < 0 });
          }
        }
        pS = S;
      }

      // 3. Ecliptic-longitude conjunction (strict |d| < 20° guards against ±180° opposition wrap)
      for (let i = 0; i < others.length; i++) {
        const o = others[i];
        const d = dLon(L, oLonFast(o, b));
        if (Math.abs(d) < 20 && Math.abs(pD[i]) < 20 && ((d >= 0 && pD[i] < 0) || (d <= 0 && pD[i] > 0))) {
          const at = bisect((m) => dLon(lonFull(m), oLonFull(o, m)), a, b);
          if (Math.abs(dLon(lonFull(at), oLonFull(o, at))) < 0.25) {
            const sepDeg = angularSepDeg(A, body, o, at);
            out.push({ kind: "conj", at: Math.round(at), other: o, sepDeg: Number.isFinite(sepDeg) ? Number(sepDeg.toFixed(3)) : null });
          }
        }
        pD[i] = d;
      }

      pL = L;
      a = b;
    }

    // Clamp to window, attach deterministic IDs, sort ascending, deduplicate same (kind, detail) within 6h
    const clamped = out
      .filter((e) => e.at >= fromMs && e.at <= end)
      .map((e) => Object.assign({}, e, { id: makeEventId(body, e) }))
      .sort((x, y) => x.at - y.at || x.id.localeCompare(y.id));

    const dedup = [];
    for (let i = 0; i < clamped.length; i++) {
      const ev = clamped[i];
      const dup = dedup.some((prev) =>
        prev.kind === ev.kind &&
        prev.sign === ev.sign &&
        prev.retro === ev.retro &&
        prev.other === ev.other &&
        Math.abs(prev.at - ev.at) < DEDUP_WINDOW_MS
      );
      if (!dup) dedup.push(ev);
    }
    return dedup;
  }

  /* Sample continuous sky track for overlay rendering.
     - mode="stars": EQJ J2000 directions (geocentric by default, or topocentric if opts.topocentric && valid observer).
     - mode="tonight": topocentric alt/az at a fixed validated observer across [startMs, endMs]. */
  function sampleTrack(A, body, startMs, endMs, opts) {
    opts = opts || {};
    const mode = opts.mode === "tonight" ? "tonight" : "stars";
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return [];
    const span = endMs - startMs;
    const baseSteps = Number.isFinite(opts.steps) && opts.steps >= 2
      ? Math.min(480, Math.round(opts.steps))
      : mode === "tonight"
        ? Math.min(180, Math.max(24, Math.ceil(span / (10 * 60 * 1000))))
        : body === "Moon"
          ? Math.min(240, Math.max(24, Math.ceil(span / (3 * HOUR))))
          : Math.min(240, Math.max(24, Math.ceil(span / (2 * DAY))));

    let obs = null;
    if (mode === "tonight" || opts.topocentric) {
      const vObs = validateObserver(opts.observer);
      if (!vObs.ok) {
        if (mode === "tonight") return [];
      } else {
        obs = new A.Observer(vObs.lat, vObs.lon, vObs.elevM);
      }
    }

    const times = [];
    for (let i = 0; i <= baseSteps; i++) {
      times.push(startMs + (span * i) / baseSteps);
    }
    // Add dense samples near explicit station events when supplied
    if (mode === "stars" && Array.isArray(opts.stations)) {
      opts.stations.forEach((stMs) => {
        if (!Number.isFinite(stMs)) return;
        for (let d = -3; d <= 3; d++) {
          const ms = stMs + d * 12 * HOUR;
          if (ms > startMs && ms < endMs) times.push(ms);
        }
      });
    }
    times.sort((x, y) => x - y);

    const uniqueTimes = [];
    for (let i = 0; i < times.length; i++) {
      if (!i || times[i] - uniqueTimes[uniqueTimes.length - 1] >= 1000) uniqueTimes.push(times[i]);
    }

    const frame = mode === "tonight"
      ? "altaz_topocentric"
      : (obs ? "eqj_topocentric" : "eqj_geocentric");

    const samples = [];
    for (let i = 0; i < uniqueTimes.length; i++) {
      const ms = uniqueTimes[i];
      const t = toTime(A, ms);
      const lon = eclLon(A, body, ms, true);
      if (mode === "tonight") {
        let raH, dec;
        if (isNode(body)) {
          const T = t.tt / 36525;
          const eps = (23.4392911 - 0.0130042 * T) * DEG;
          const l = lon * DEG;
          raH = norm(Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l)) / DEG) / 15;
          dec = Math.asin(Math.sin(eps) * Math.sin(l)) / DEG;
        } else {
          const eq = A.Equator(body, t, obs, true, true);
          raH = eq.ra;
          dec = eq.dec;
        }
        const hor = A.Horizon(t, obs, raH, dec, "normal");
        samples.push({ ms: Math.round(ms), alt: hor.altitude, az: norm(hor.azimuth), up: hor.altitude > 0, lon, frame });
      } else {
        const v = eqjVec(A, body, ms, obs);
        const j = A.EquatorFromVector(v);
        samples.push({ ms: Math.round(ms), raDeg: norm(j.ra * 15), decDeg: j.dec, lon, frame });
      }
    }
    return samples;
  }

  /* One-line reading of a path event (folk/astrology culture, plain text).
     Non-VI languages fall back to English (never Vietnamese). */
  function describe(ev, body, lang) {
    const vi = isVi(lang);
    const n = bodyName(body, lang, true);
    if (ev.kind === "ingress") {
      const s = SIGNS[ev.sign];
      return vi
        ? `${n} vào cung ${s.sym} ${s.vi}: không khí chuyển sang sắc thái của ${s.vi}.`
        : `${n} enters ${s.sym} ${s.en}: the year's mood shifts to ${s.en}'s themes.`;
    }
    if (ev.kind === "station") {
      return ev.retro
        ? (vi
            ? `${n} bắt đầu nghịch hành: nhìn từ Trái Đất nó trôi lùi một thời gian; giới chiêm tinh xem là lúc rà soát, chưa nên khởi sự.`
            : `${n} turns retrograde: seen from Earth it slides backwards for a while; astrologers read it as a time to review, not to start.`)
        : (vi
            ? `${n} thuận hành trở lại: việc bị chững bắt đầu chạy.`
            : `${n} turns direct again: things held up start moving.`);
    }
    if (ev.kind === "conj") {
      const o = bodyName(ev.other, lang, true);
      if (isNode(body)) {
        return vi
          ? `${o} gặp ${n}: mùa thực — trong khoảng hai tuần quanh đây có thể có nhật/nguyệt thực.`
          : `${o} meets ${n}: eclipse season — an eclipse can happen within about two weeks.`;
      }
      if (ev.other === "Sun") {
        return vi
          ? `${n} giao hội Mặt Trời: chìm trong ánh chói vài ngày, mở ra một chu kỳ mới.`
          : `${n} meets the Sun (conjunction): lost in the glare for some days; a new cycle begins.`;
      }
      return vi
        ? `${n} giao hội ${o} trên trời: hai nguồn năng lượng hòa vào nhau.`
        : `${n} meets ${o} in the sky: their themes mix.`;
    }
    return "";
  }

  const api = {
    ALGO_VERSION,
    CUU_DIEU,
    SIGNS,
    RULERS,
    norm,
    dLon,
    tuoiMu,
    cuuDieu,
    sunSign,
    ruler,
    validateObserver,
    angularSepDeg,
    eclLon,
    where,
    bestViewingMoment,
    path,
    sampleTrack,
    describe,
    bodyName,
    isNode,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMyStar = api;
})(typeof window !== "undefined" ? window : globalThis);
