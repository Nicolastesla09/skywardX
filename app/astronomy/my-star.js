/* SkyMyStar (SKY-052): ⭐ Sao của tôi. Two folk/astrology ideas of "my star", each tied to a real place in the sky:
   - Cửu Diệu, the Vietnamese yearly "sao chiếu mệnh", picked by tuổi mụ and gender. Each of the nine stands for a
     real object: the Sun, the Moon, the five naked-eye planets, and the Moon's two orbital nodes (La Hầu, Kế Đô).
   - The Western ruling planet of the sun sign (traditional rulers, all naked-eye objects).
   For any of them: where it is now (tropical sign, real IAU constellation, height and direction, rise/set,
   retrograde), and its path over the next days (sign changes, stations, meetings with the Sun and planets).
   Positions come from the vendored Astronomy Engine; every time in and out is UTC milliseconds and no Date object is
   handed to Astronomy Engine (realm-safe). Readings are folk culture, labelled as such by the UI.
   Pure: module.exports under node, window.SkyMyStar in the browser. */
(function (global) {
  "use strict";

  const J2000_MS = 946728000000, DAY = 86400000, DEG = Math.PI / 180;
  const toTime = (A, ms) => A.MakeTime((ms - J2000_MS) / DAY);
  const norm = (x) => ((x % 360) + 360) % 360;
  const dLon = (a, b) => { const d = norm(a - b); return d > 180 ? d - 360 : d; };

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
  const BY_KEY = {}; CUU_DIEU.forEach((s) => { BY_KEY[s.key] = s; });
  // the folk table starts both cycles at tuổi mụ 10 and repeats every 9 years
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
  const bodyName = (b, lang, short) => { const r = (short && SHORT[b]) || NAMES[b] || [b, b]; return lang === "en" ? r[1] : r[0]; };
  const isNode = (b) => b === "NorthNode" || b === "SouthNode";

  /* ecliptic longitude of date, degrees */
  function eclLon(A, body, ms, fast) {
    const t = toTime(A, ms);
    if (body === "Sun") return norm(A.SunPosition(t).elon);
    if (body === "Moon") return norm(A.EclipticGeoMoon(t).lon);
    if (isNode(body)) {
      const T = t.tt / 36525;   // Meeus 47.7, mean ascending node
      const om = norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T);
      return body === "NorthNode" ? om : norm(om + 180);
    }
    // fast: no aberration (skips the light-time iteration; < 30" off), for sampling paths
    return norm(A.Ecliptic(A.GeoVector(body, t, !fast)).elon);
  }
  function sunSign(A, birthMs) { return Math.floor(eclLon(A, "Sun", birthMs) / 30) % 12; }
  function ruler(sign) { return RULERS[((sign % 12) + 12) % 12]; }

  /* where the body is now, seen from observer {lat, lon} */
  function where(A, body, ms, observer) {
    const t = toTime(A, ms), obs = new A.Observer(observer.lat, observer.lon, 0);
    const lon = eclLon(A, body, ms);
    const retro = isNode(body) ? true : (body === "Sun" || body === "Moon") ? false : dLon(eclLon(A, body, ms + DAY / 2), eclLon(A, body, ms - DAY / 2)) < 0;
    let raH, dec, raJ, decJ, rise = null, set = null;
    if (isNode(body)) {
      const T = t.tt / 36525, eps = (23.4392911 - 0.0130042 * T) * DEG, l = lon * DEG;
      raH = norm(Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l)) / DEG) / 15;
      dec = Math.asin(Math.sin(eps) * Math.sin(l)) / DEG;
      const v = A.RotateVector(A.Rotation_EQD_EQJ(t), A.VectorFromSphere(new A.Spherical(dec, raH * 15, 1), t));
      const j = A.EquatorFromVector(v); raJ = j.ra; decJ = j.dec;
    } else {
      const eq = A.Equator(body, t, obs, true, true); raH = eq.ra; dec = eq.dec;
      const j = A.Equator(body, t, obs, false, true); raJ = j.ra; decJ = j.dec;
      const r = A.SearchRiseSet(body, obs, +1, t, 1.2), s = A.SearchRiseSet(body, obs, -1, t, 1.2);
      rise = r ? Math.round(r.ut * DAY + J2000_MS) : null; set = s ? Math.round(s.ut * DAY + J2000_MS) : null;
    }
    const hor = A.Horizon(t, obs, raH, dec, "normal");
    const c = A.Constellation(raJ, decJ);
    return { body, lon, sign: Math.floor(lon / 30) % 12, retro, ra: raJ * 15, dec: decJ, alt: hor.altitude, az: norm(hor.azimuth), up: hor.altitude > 0, rise, set, con: { symbol: c.symbol, name: c.name } };
  }

  const OTHERS = ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
  function bisect(f, a, b, n) { let fa = f(a); for (let i = 0; i < (n || 24); i++) { const m = (a + b) / 2, fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; } return (a + b) / 2; }
  /* sign changes, stations (retro: true = turns retrograde) and meetings (longitude within 2°) in [fromMs, fromMs + days] */
  function path(A, body, fromMs, days) {
    // 2-day samples: every turn and meeting of a planet takes longer than that (the bisection then finds the moment)
    const step = body === "Moon" ? DAY / 4 : 2 * DAY, end = fromMs + days * DAY, out = [];
    const lon = (ms) => eclLon(A, body, ms, true);
    const speed = (ms) => dLon(lon(ms + DAY / 4), lon(ms - DAY / 4));
    const oLon = (o, ms) => eclLon(A, o, ms, true);
    const canTurn = !isNode(body) && body !== "Sun" && body !== "Moon";
    const others = body === "Moon" ? [] : isNode(body) ? ["Sun"] : OTHERS.filter((o) => o !== body);
    let pL = lon(fromMs), pS = canTurn ? speed(fromMs) : 0;
    const pD = others.map((o) => dLon(pL, oLon(o, fromMs)));
    for (let ms = fromMs + step; ms <= end + 1; ms += step) {
      const a = ms - step, L = lon(ms);
      if (Math.floor(L / 30) !== Math.floor(pL / 30)) {
        const sign = Math.floor(L / 30) % 12, edge = Math.floor(L / 30) * 30;
        // a retrograde body can cross back the other way; the edge between the two signs is the larger boundary
        const b0 = Math.abs(dLon(L, edge)) < 15 ? edge : Math.floor(pL / 30) * 30;
        const at = bisect((m) => dLon(lon(m), b0), a, ms, 30);
        out.push({ kind: "ingress", at: Math.round(at), sign });
      }
      if (canTurn) {
        const S = dLon(L, pL);   // motion over the step: its sign flips around a station
        if ((S < 0) !== (pS < 0)) out.push({ kind: "station", at: Math.round(bisect(speed, a - step, ms, 30)), retro: S < 0 });
        pS = S;
      }
      others.forEach((o, i) => {
        const d = dLon(L, oLon(o, ms));
        if (Math.abs(d) < 20 && Math.abs(pD[i]) < 20 && (d > 0) !== (pD[i] > 0)) {
          const at = bisect((m) => dLon(lon(m), oLon(o, m)), a, ms, 30);
          out.push({ kind: "conj", at: Math.round(at), other: o });
        }
        pD[i] = d;
      });
      pL = L;
    }
    return out.filter((e) => e.at >= fromMs && e.at <= end).sort((x, y) => x.at - y.at);
  }

  /* one-line reading of a path event (folk/astrology culture, plain text) */
  function describe(ev, body, lang) {
    const en = lang === "en", n = bodyName(body, lang, true);
    if (ev.kind === "ingress") {
      const s = SIGNS[ev.sign];
      return en ? `${n} enters ${s.sym} ${s.en}: the year's mood shifts to ${s.en}'s themes.` : `${n} vào cung ${s.sym} ${s.vi}: không khí chuyển sang sắc thái của ${s.vi}.`;
    }
    if (ev.kind === "station") {
      return ev.retro
        ? (en ? `${n} turns retrograde: seen from Earth it slides backwards for a while; astrologers read it as a time to review, not to start.` : `${n} bắt đầu nghịch hành: nhìn từ Trái Đất nó trôi lùi một thời gian; giới chiêm tinh xem là lúc rà soát, chưa nên khởi sự.`)
        : (en ? `${n} turns direct again: things held up start moving.` : `${n} thuận hành trở lại: việc bị chững bắt đầu chạy.`);
    }
    if (ev.kind === "conj") {
      const o = bodyName(ev.other, lang, true);
      if (isNode(body)) return en ? `${o} meets ${n}: eclipse season — an eclipse can happen within about two weeks.` : `${o} gặp ${n}: mùa thực — trong khoảng hai tuần quanh đây có thể có nhật/nguyệt thực.`;
      if (ev.other === "Sun") return en ? `${n} meets the Sun (conjunction): lost in the glare for some days; a new cycle begins.` : `${n} giao hội Mặt Trời: chìm trong ánh chói vài ngày, mở ra một chu kỳ mới.`;
      return en ? `${n} meets ${o} in the sky: their themes mix.` : `${n} giao hội ${o} trên trời: hai nguồn năng lượng hòa vào nhau.`;
    }
    return "";
  }

  const api = { CUU_DIEU, SIGNS, RULERS, tuoiMu, cuuDieu, sunSign, ruler, eclLon, where, path, describe, bodyName, isNode };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMyStar = api;
})(typeof window !== "undefined" ? window : globalThis);
