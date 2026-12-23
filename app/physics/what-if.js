/* SkyWhatIf (SKY-136): "try it with this object". Turns the numbers of whatever is picked into cards a person reads in
   three seconds: a picture (or slider), one plain sentence, and behind "Vì sao?" the formula with the numbers put in,
   its source and where it stops being true. Pure (no DOM): app/ui/whatif-view.js draws the cards.
   A card is only made when its numbers exist; nothing is guessed and no card speaks about another object.
   cardsFor(obj, ctx, lang) -> [{id, title, takeaway, kind, viz:{type, data}, control?, action?, why:{formula, values, source, scope}}]
   ctx (all optional): profile (the app's ASTRO_PROFILES entry), year, stars (catalogue stars, for constellations),
   starLife (SkyStarLife), physics (SkyPhysicsCore).
   control = {min, max, step, value, label, format(v), at(v) -> {takeaway, viz}}.
   Constants:
   - planets: NASA/GSFC Planetary Fact Sheet (gravity, length of day, distance from the Sun, mean temperature, pressure).
   - moons: GM from JPL Solar System Dynamics "Planetary Satellite Physical Parameters", radii as app/astronomy/planet-moons.js;
     surface temperatures from NASA Science moon pages.
   - apparent sizes of the hand-listed deep-sky objects: SEDS Messier Database (LMC: SEDS Local Group page),
     checked 2026-12 against messier.seds.org; planet values checked against the NASA fact sheet.
   UMD: module.exports under node, window.SkyWhatIf in the browser. */
(function (global) {
  "use strict";

  const C = 299792458, G = 6.6743e-11, M_SUN = 1.98847e30, M_EARTH = 5.9722e24, R_SUN_AU = 0.00465047, AU_M = 1.495978707e11;
  const G_EARTH = 9.81, T_SUN = 5772, ALBEDO = 0.3, GREENHOUSE = 33, LY_KM = 9.4607304725808e12, JUMP_M = 0.5, DROP_M = 10, TIDE_G = 10, BODY_M = 1.8;
  const YEAR_S = 31557600;

  const SHEET = "NASA Planetary Fact Sheet (nssdc.gsfc.nasa.gov)";
  /* g m/s², solar day h, distance from the Sun AU, mean °C, surface pressure bar (null = no solid surface) */
  const PLANETS = {
    Mercury: [3.7, 4222.6, 0.387, 167, 0], Venus: [8.9, 2802, 0.723, 464, 92], Earth: [9.81, 24, 1, 15, 1.014], Moon: [1.62, 708.7, 1, -20, 0],
    Mars: [3.72, 24.66, 1.524, -65, 0.006], Jupiter: [23.1, 9.93, 5.204, -110, null], Saturn: [9.0, 10.66, 9.58, -140, null],
    Uranus: [8.7, 17.24, 19.2, -195, null], Neptune: [11.0, 16.11, 30.18, -200, null], Pluto: [0.62, 153.3, 39.48, -225, 0.00001],
  };
  /* GM km³/s², radius km, orbital period days, parent, surface °C (null: no published typical value used) */
  const MOONS = {
    Phobos: [7.087e-4, 11.1, 0.31891, "Mars", null], Deimos: [9.62e-5, 6.2, 1.26244, "Mars", null],
    Io: [5959.9, 1821.6, 1.769138, "Jupiter", -143], Europa: [3202.7, 1560.8, 3.551181, "Jupiter", -160], Ganymede: [9887.8, 2634.1, 7.154553, "Jupiter", -163],
    Callisto: [7179.3, 2410.3, 16.689018, "Jupiter", -139], Mimas: [2.503, 198.2, 0.942422, "Saturn", null], Enceladus: [7.21, 252.1, 1.370218, "Saturn", -201],
    Tethys: [41.21, 531.1, 1.887802, "Saturn", null], Dione: [73.11, 561.4, 2.736915, "Saturn", null], Rhea: [153.94, 763.8, 4.518212, "Saturn", null],
    Titan: [8978.1, 2574.7, 15.945421, "Saturn", -179], Iapetus: [120.5, 734.5, 79.3215, "Saturn", null],
    Miranda: [4.3, 235.8, 1.413479, "Uranus", null], Ariel: [83.5, 578.9, 2.520379, "Uranus", null], Umbriel: [85.1, 584.7, 4.144177, "Uranus", null],
    Titania: [226.9, 788.4, 8.705872, "Uranus", null], Oberon: [205.3, 761.4, 13.463239, "Uranus", null],
    Triton: [1428.5, 1353.4, 5.876854, "Neptune", -235], Charon: [105.9, 606, 6.38723, "Pluto", null],
  };
  const LOOK = { Mercury: "#B8C4D4", Venus: "#F0DCA8", Earth: "#3F7FD0", Moon: "#C9C6BD", Mars: "#E06A4E", Jupiter: "#D9B48A", Saturn: "#E3CB8F", Uranus: "#8FD6DA", Neptune: "#5B7FE0", Pluto: "#C8B29A" };
  const MOON_SRC = "JPL Solar System Dynamics (GM, radius, period); NASA Science (temperature)";
  const PLANET_VI = { Mercury: "Sao Thủy", Venus: "Sao Kim", Earth: "Trái Đất", Moon: "Mặt Trăng", Mars: "Sao Hỏa", Jupiter: "Sao Mộc", Saturn: "Sao Thổ", Uranus: "Sao Thiên Vương", Neptune: "Sao Hải Vương", Pluto: "Sao Diêm Vương" };
  /* apparent long axis, arcminutes */
  const DSO_ARCMIN = { M31: 178, M33: 73, M42: 85, M45: 110, M51: 11, M104: 9, M81: 21, M82: 9, M87: 7, M101: 22, LMC: 650, M1: 6, M8: 90, M16: 30, M20: 28, M27: 8, M57: 1.4, M13: 20, M44: 95, M7: 80 };
  const MOON_ARCMIN = 31.1;

  /* what was happening on Earth: [{year} (calendar, negative = BCE) or {bp} (years before 1950, deep past), vi, en].
     How long ago is worked out from the current year, so it stays right next year. */
  const EVENTS = [
    [{ year: 1969 }, "con người đặt chân lên Mặt Trăng", "people first walked on the Moon"],
    [{ year: 1903 }, "chiếc máy bay đầu tiên cất cánh", "the first aeroplane flew"],
    [{ year: 1789 }, "Cách mạng Pháp nổ ra", "the French Revolution broke out"],
    [{ year: 1492 }, "Columbus tới châu Mỹ", "Columbus reached the Americas"],
    [{ year: 1428 }, "Lê Lợi lên ngôi, lập nhà Hậu Lê", "the Later Le dynasty began in Vietnam"],
    [{ year: 1010 }, "Lý Thái Tổ dời đô về Thăng Long", "Hanoi (Thang Long) became Vietnam's capital"],
    [{ year: 40 }, "Hai Bà Trưng khởi nghĩa", "the Trung sisters rose in Vietnam"],
    [{ year: -2560 }, "người Ai Cập xây Đại kim tự tháp Giza", "Egyptians built the Great Pyramid of Giza"],
    [{ bp: 11700 }, "kỷ băng hà cuối cùng kết thúc", "the last ice age ended"],
    [{ bp: 23000 }, "kỷ băng hà cuối lạnh nhất", "the last ice age was at its coldest"],
    [{ bp: 3e5 }, "loài người chúng ta vừa xuất hiện", "our species first appeared"],
    [{ bp: 2.6e6 }, "tổ tiên loài người đã biết đẽo công cụ đá", "our ancestors were making stone tools"],
    [{ bp: 66e6 }, "khủng long tuyệt chủng", "the dinosaurs died out"],
    [{ bp: 539e6 }, "động vật bùng nổ đa dạng trong biển", "animal life burst into variety in the seas"],
  ];
  const eventsAgo = (year) => EVENTS.map(([when, vi, en]) => ({ ago: when.year != null ? year - when.year : when.bp + (year - 1950), vi, en }));

  const math = {
    gravity: (id) => (PLANETS[id] ? PLANETS[id][0] : MOONS[id] ? MOONS[id][0] * 1e9 / Math.pow(MOONS[id][1] * 1000, 2) : NaN),
    scaleKg: (kg, id) => kg * math.gravity(id) / G_EARTH,
    schwarzschildM: (massKg) => 2 * G * massKg / (C * C),
    equilibriumK: (tStar, rSun, au, albedo) => tStar * Math.sqrt(rSun * R_SUN_AU / (2 * au)) * Math.pow(1 - albedo, 0.25),
    dilation: (xRs) => 1 / Math.sqrt(1 - 1 / xRs),
    flight: (ly, beta) => { const g = 1 / Math.sqrt(1 - beta * beta), e = ly / beta; return { gamma: g, earthYears: e, shipYears: e / g }; },
  };

  /* ---------------- formatting ---------------- */
  function fmt(v, lang, digits) {
    const d = digits == null ? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 0 : Math.abs(v) >= 1 ? 1 : 2) : digits;
    return Number(v.toFixed(d)).toLocaleString(lang === "en" ? "en-US" : "vi-VN", { maximumFractionDigits: d });
  }
  const sig = (v, n) => (v ? Number(v.toPrecision(n || 2)) : 0);
  /* 2 540 000 -> "2,5 triệu" */
  function big(v, lang) {
    const vi = lang !== "en";
    if (v >= 1e12) return fmt(sig(v / 1e12), lang) + (vi ? " nghìn tỷ" : " trillion");
    if (v >= 1e9) return fmt(sig(v / 1e9), lang) + (vi ? " tỷ" : " billion");
    if (v >= 1e6) return fmt(sig(v / 1e6), lang) + (vi ? " triệu" : " million");
    if (v >= 1000) return fmt(sig(v, 3), lang, 0);
    if (v >= 100) return fmt(sig(v, 3), lang, 0);
    return fmt(sig(v, 2), lang);
  }
  function duration(years, lang) {
    const vi = lang !== "en", w = (n, a, b) => `${n} ${vi ? a : b}`;
    if (years >= 2) return w(big(years, lang), "năm", "years");
    if (years >= 1 / 6) return w(fmt(years * 12, lang, 0), "tháng", "months");
    const d = years * 365.25;
    if (d >= 2) return w(fmt(d, lang, 0), "ngày", "days");
    const h = d * 24;
    if (h >= 2) return w(fmt(h, lang, 0), "giờ", "hours");
    return w(fmt(h * 60, lang, 0), "phút", "minutes");
  }
  function hours(h, lang) {
    const vi = lang !== "en";
    if (h < 1) return `${fmt(h * 60, lang, 0)} ${vi ? "phút" : "minutes"}`;
    let a = Math.floor(h), m = Math.round((h - a) * 60);
    if (m === 60) { a++; m = 0; }
    const hu = vi ? "giờ" : a === 1 ? "hour" : "hours";
    return m && a < 48 ? `${a} ${hu} ${m} ${vi ? "phút" : "min"}` : `${fmt(a, lang, 0)} ${hu}`;
  }
  const km = (v, lang) => `${big(v, lang)} km`;

  /* ---------------- reading the object ---------------- */
  const shortName = (o, lang) => String((lang === "en" ? o.en : o.vi) || o.en || o.id || "").replace(/\s*\([^)]*\)\s*$/, "").replace(/^Chòm sao /, "").trim();
  function num(s) { const v = parseFloat(String(s).replace(/,/g, "")); return Number.isFinite(v) ? v : NaN; }
  function parseDist(s) {
    const t = String(s || "").toLowerCase(), m = t.replace(/,(?=\d{3}\b)/g, "").match(/([\d]+(?:[.,]\d+)?)/);
    if (!m || !/ly\b|năm ánh sáng|light/.test(t)) return NaN;
    let v = parseFloat(m[1].replace(",", "."));
    if (/triệu|million/.test(t)) v *= 1e6; else if (/tỷ|billion/.test(t)) v *= 1e9;
    return v;
  }
  function distLy(o, ctx) {
    const p = ctx && ctx.profile;
    const v = p && p.distLy > 0.01 ? p.distLy : o.distLy > 0 ? o.distLy : parseDist(o.dist);
    return v > 0.01 && Number.isFinite(v) ? v : NaN;
  }
  function temperature(o, ctx) {
    const p = ctx && ctx.profile, s = (p && p.tempK) || "";
    const m = String(s).match(/([\d][\d,]*)\s*K/);
    if (m) return { k: num(m[1]), from: "profile" };
    const bv = o.bv;
    if (!Number.isFinite(bv) || bv < -0.4 || bv > 2 || (o.catSrc === "hyg" && bv === 0.65)) return null;   // 0.65 is the catalogue's filler
    return { k: Math.round(4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)) / 10) * 10, from: "bv" };
  }
  function radius(o, ctx, temp) {
    const p = ctx && ctx.profile;
    const m = String((p && p.massRad) || "").match(/([\d][\d,]*(?:\.\d+)?)\s*R☉/);
    if (m) return { r: num(m[1]), from: "profile" };
    const ly = distLy(o, ctx);
    if (!temp || temp.k < 3900 || temp.k > 10000 || !(ly < 1500)) return null;
    const absmag = Number.isFinite(o.absmag) ? o.absmag : Number.isFinite(o.mag) ? o.mag - 5 * Math.log10(ly / 3.26156 / 10) : NaN;
    if (!Number.isFinite(absmag)) return null;
    const bc = temp.k > 7300 ? -0.2 : temp.k > 6000 ? -0.05 : temp.k > 5200 ? -0.07 : -0.4;
    const L = Math.pow(10, 0.4 * (4.74 - (absmag + bc)));
    return { r: sig(Math.sqrt(L) * Math.pow(T_SUN / temp.k, 2), 2), from: "estimate" };
  }
  /* black-body colour (Tanner Helland fit) */
  function tempColor(K) {
    const t = Math.max(1000, Math.min(40000, K)) / 100, c = (x) => Math.round(Math.max(0, Math.min(255, x)));
    const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332);
    const g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    return `rgb(${c(r)},${c(g)},${c(b)})`;
  }
  function kindOf(o) {
    if (!o || !o.id || o.craftOnly || o.ourGalaxy) return "";
    if (o.type === "constellation") return "con";
    if (o.bh || o.type === "blackhole") return "bh";
    if (o.type === "galaxy" || o.type === "nebula" || o.type === "cluster") return "dso";
    if (o.id === "Sun") return "sun";
    if (PLANETS[o.id] || MOONS[o.id]) return "body";
    if (o.type === "exoplanet") return "exo";
    if (o.type === "star") return "star";
    return "";
  }

  const card = (id, title, takeaway, kind, type, data, why, more) => Object.assign({ id, title, takeaway, kind, viz: { type, data }, why }, more || {});
  const why = (formula, values, source, scope) => ({ formula, values, source, scope });
  /* a card with a slider: fn(v) -> {takeaway, viz} */
  function sliding(base, ctl) {
    const first = ctl.at(ctl.value);
    return Object.assign(base, { takeaway: first.takeaway, viz: first.viz, control: ctl });
  }

  /* ---------------- shared cards ---------------- */
  function lightCard(ly, lang, year, who, look) {
    const vi = lang !== "en", glow = look.icon === "bh", depart = Math.round(year - ly);
    let text, when;
    if (ly < 200 && !glow) {
      when = String(depart);
      const age = Math.round(ly);
      text = age < 1 ? (vi ? "Ánh sáng bạn thấy đã rời đi chưa đầy một năm trước." : "The light you see left less than a year ago.")
        : vi ? `Ánh sáng bạn thấy tối nay rời ${who} từ năm ${depart}: bạn đang nhìn ${who} của ${age} năm trước.`
          : `The light you see tonight left ${who} in ${depart}: you are seeing ${who} as it was ${age} years ago.`;
    } else {
      when = `${big(ly, lang)} ${vi ? "năm trước" : "years ago"}`;
      const ago = sig(ly, 3);
      const events = eventsAgo(year);
      let best = events[0];
      for (const e of events) if (Math.abs(Math.log(e.ago / ly)) < Math.abs(Math.log(best.ago / ly))) best = e;
      const what = vi ? best.vi : best.en, gap = best.ago - ly;   // positive: the event is older than the departure
      /* a black hole gives no light: what reaches us is the glow of the gas around it */
      const head = glow ? (vi ? `Hố đen không tự phát sáng. Ánh sáng từ khí nóng quanh nó đã đi ${big(ago, lang)} năm` : `A black hole gives no light. The glow of the hot gas around it has travelled ${big(ago, lang)} years`)
        : vi ? `Ánh sáng bạn thấy đã đi ${big(ago, lang)} năm` : `The light you see has travelled ${big(ago, lang)} years`;
      if (Math.abs(gap) <= ly * 0.12) text = head + (vi ? `: nó lên đường vào khoảng thời ${what}.` : `: it set off around the time ${what}.`);
      else if (Math.abs(Math.log(best.ago / ly)) < Math.log(2.5)) {
        const g = big(sig(Math.abs(gap), 2), lang);
        text = head + (gap > 0 ? (vi ? `: lúc nó lên đường, đã ${g} năm trôi qua kể từ khi ${what}.` : `: it set off ${g} years after ${what}.`)
          : (vi ? `: lúc nó lên đường, còn ${g} năm nữa mới đến lúc ${what}.` : `: it set off ${g} years before ${what}.`));
      } else text = head + (glow ? (vi ? " mới tới chỗ chúng ta." : " to reach us.") : vi ? " mới tới mắt bạn." : " to reach your eyes.");
    }
    return card("light", vi ? "Bạn đang nhìn về quá khứ" : "You are looking into the past", text, "observed", "timeline", Object.assign({ depart: when, now: vi ? "hôm nay" : "today", from: who }, look),
      why(vi ? "thời gian ánh sáng đi (năm) = khoảng cách (năm ánh sáng)" : "light's travel time (years) = distance (light-years)",
        `${big(ly, lang)} ${vi ? "năm ánh sáng" : "light-years"} → ${big(ly, lang)} ${vi ? "năm" : "years"}`,
        vi ? "Khoảng cách trong danh mục của ứng dụng; mốc lịch sử là niên đại được chấp nhận rộng rãi" : "The app's catalogue distance; historical dates as commonly accepted",
        vi ? "Khoảng cách có sai số, nên năm chỉ là gần đúng. Với vật thể rất xa, vũ trụ còn giãn ra trong lúc ánh sáng đi." : "Distances carry errors, so the date is approximate. For very far objects the universe also expands while the light travels."));
  }

  function travelCards(ly, lang, ctx) {
    const vi = lang !== "en", d = ly * LY_KM;
    const ways = [[vi ? "Xe hơi 100 km/h" : "Car at 100 km/h", 100 * YEAR_S / 3600], [vi ? "Máy bay 900 km/h" : "Plane at 900 km/h", 900 * YEAR_S / 3600], ["Voyager 1, 17 km/s", 17 * YEAR_S]];
    const items = ways.map(([label, perYear]) => ({ label, years: d / perYear, text: duration(d / perYear, lang) }));
    const out = [card("travel", vi ? "Đi tới đó mất bao lâu" : "How long to get there",
      vi ? `Lái xe hơi không nghỉ tới đó mất ${items[0].text}; ngay cả tàu Voyager 1 cũng cần ${items[2].text}.` : `Driving there non-stop takes ${items[0].text}; even Voyager 1 needs ${items[2].text}.`,
      "illustrative", "bars", { items },
      why(vi ? "thời gian = quãng đường ÷ tốc độ" : "time = distance ÷ speed", `${big(ly, lang)} ${vi ? "năm ánh sáng" : "light-years"} = ${big(d, lang)} km`,
        "NASA/JPL (Voyager 1 ≈ 17 km/s)", vi ? "Giả sử tốc độ không đổi và đi thẳng; chỉ để hình dung." : "Assumes a constant speed in a straight line; a picture, not a mission plan."))];
    const P = (ctx && ctx.physics) || global.SkyPhysicsCore;
    const flight = (b) => (P ? P.computeRelativisticFlight(ly, b, false) : math.flight(ly, b));
    out.push(sliding(card("ship", vi ? "Con tàu gần bằng ánh sáng" : "A ship near light speed", "", "theoretical_model", "ship", {},
      why("t = d / v ;  τ = t·√(1 − v²/c²)", "", vi ? "Thuyết tương đối hẹp (Einstein 1905)" : "Special relativity (Einstein 1905)",
        vi ? "Coi như bay đều ngay từ đầu, bỏ qua lúc tăng và giảm tốc. Chưa có con tàu nào làm được." : "Constant speed from the start, no acceleration phases. No ship can do this yet.")), {
      min: 50, max: 99.9, step: 0.1, value: 99, label: vi ? "Tốc độ (% ánh sáng)" : "Speed (% of light)", format: (v) => fmt(v, lang, 1) + "%",
      at(v) {
        const f = flight(v / 100), e = duration(f.earthYears, lang), s = duration(f.shipYears, lang);
        return {
          takeaway: vi ? `Trên tàu bạn chỉ già đi ${s}, còn người ở nhà đã già thêm ${e}.` : `On board you age only ${s}, while people at home age ${e}.`,
          viz: { type: "ship", data: { beta: v / 100, shipYears: f.shipYears, earthYears: f.earthYears, ship: s, home: e, shipLabel: vi ? "Bạn trên tàu" : "You, on board", homeLabel: vi ? "Người ở nhà" : "People at home" } },
        };
      },
    }));
    out[1].why.values = `v = 0,99c, d = ${big(ly, lang)} → t = ${duration(flight(0.99).earthYears, lang)}, τ = ${duration(flight(0.99).shipYears, lang)}`;
    if (!vi) out[1].why.values = out[1].why.values.replace("0,99c", "0.99c");
    return out;
  }

  /* ---------------- stars ---------------- */
  function starCards(o, ctx, lang, year) {
    const vi = lang !== "en", out = [], sun = o.id === "Sun", who = sun ? (vi ? "Mặt Trời" : "the Sun") : shortName(o, lang);
    const temp = temperature(o, ctx), rad = sun ? { r: 1, from: "profile" } : radius(o, ctx, temp);
    if (temp) {
      const celsius = sig(temp.k - 273, 2), c = `${fmt(celsius, lang, 0)} ${vi ? "độ C" : "°C"}`;
      const tone = temp.k >= 10000 ? ["xanh lam nhạt", "bluish"] : temp.k >= 7500 ? ["trắng xanh", "blue-white"] : temp.k >= 6000 ? ["trắng ngà", "cream white"]
        : temp.k >= 5200 ? ["trắng vàng", "yellow-white"] : temp.k >= 3900 ? ["màu cam", "orange"] : ["đỏ cam", "orange-red"];
      const cmp = sun ? "" : temp.k > T_SUN * 1.08 ? (vi ? ", nóng hơn Mặt Trời" : ", hotter than the Sun") : temp.k < T_SUN * 0.92 ? (vi ? ", nguội hơn Mặt Trời" : ", cooler than the Sun") : (vi ? ", gần bằng Mặt Trời" : ", about like the Sun");
      out.push(card("colour", vi ? "Màu nói lên nhiệt độ" : "Its colour is a thermometer",
        vi ? `Nó ${tone[0]} vì bề mặt nóng khoảng ${c}${cmp}.` : `It looks ${tone[1]} because its surface is about ${c}${cmp}.`,
        temp.from === "profile" ? "observed" : "theoretical_model", "colour", { temp: temp.k, color: tempColor(temp.k), sunColor: tempColor(T_SUN), label: c, name: who, sunLabel: vi ? "Mặt Trời 5.500 độ C" : "Sun 5,500 °C", sunTemp: T_SUN, cool: vi ? "nguội: đỏ" : "cool: red", hot: vi ? "nóng: xanh" : "hot: blue" },
        why(vi ? "Định luật Wien: bước sóng sáng nhất = 2,898 mm·K ÷ T" : "Wien's law: peak wavelength = 2.898 mm·K ÷ T",
          `T ≈ ${fmt(temp.k, lang, 0)} K → λ ≈ ${fmt(2.897771955e6 / temp.k, lang, 0)} nm`,
          temp.from === "profile" ? (vi ? "Nhiệt độ trong hồ sơ của ứng dụng" : "The app's object profile") : "Ballesteros 2012 (B−V → T)",
          vi ? "Coi sao như vật đen lý tưởng; mắt người thấy màu nhạt hơn hình vẽ." : "Treats the star as an ideal black body; your eye sees paler colours than drawn.")));
    }
    if (rad && !sun) {
      const est = rad.from === "estimate", about = est ? (vi ? "Ước tính nó" : "By estimate it") : (vi ? "Nó" : "It");
      const r = rad.r, x = fmt(sig(r, r >= 100 ? 2 : 2), lang);
      const text = r >= 1.15 ? (vi ? `${about} rộng gấp khoảng ${x} lần Mặt Trời.` : `${about} is about ${x} times as wide as the Sun.`)
        : r <= 0.87 ? (vi ? `${about} chỉ rộng bằng khoảng ${fmt(sig(r * 100), lang, 0)}% Mặt Trời.` : `${about} is only about ${fmt(sig(r * 100), lang, 0)}% as wide as the Sun.`)
          : (vi ? `${about} to gần bằng Mặt Trời.` : `${about} is about the size of the Sun.`);
      out.push(card("size", vi ? "Đứng cạnh Mặt Trời" : "Next to the Sun", text, est ? "theoretical_model" : "observed", "sizes",
        { ratio: r, color: tempColor(temp ? temp.k : T_SUN), sunColor: tempColor(T_SUN), name: who, sun: vi ? "Mặt Trời" : "Sun" },
        why(est ? "L = 10^(0,4·(4,74 − M)) ;  R/R☉ = √L · (5772/T)²" : "R / R☉", `R ≈ ${fmt(r, lang)} R☉`,
          est ? (vi ? "Tính từ độ sáng và nhiệt độ trong danh mục" : "From the catalogue's brightness and temperature") : (vi ? "Hồ sơ thiên thể của ứng dụng" : "The app's object profile"),
          est ? (vi ? "Sai số có thể vài chục phần trăm, nhất là với sao đôi." : "May be off by tens of percent, especially for double stars.") : (vi ? "Sao không có bề mặt cứng; bán kính là của lớp phát sáng." : "A star has no hard surface; this is the radius of its glowing layer."))));
    }
    if (rad && temp && !sun) {
      const L = rad.r * rad.r * Math.pow(temp.k / T_SUN, 4), starAU = rad.r * R_SUN_AU, comfy = Math.sqrt(L);
      const planets = [["Mercury", 0.387], ["Venus", 0.723], ["Earth", 1], ["Mars", 1.524], ["Jupiter", 5.204], ["Saturn", 9.58]].map(([id, au]) => ({ name: vi ? PLANET_VI[id] : id, au, earth: id === "Earth", swallowed: au <= starAU }));
      const tempAt = (au) => math.equilibriumK(temp.k, rad.r, au, ALBEDO) + GREENHOUSE - 273.15;
      const auText = (au) => `${au >= 10 ? big(au, lang) : fmt(au, lang, au < 0.1 ? 3 : 2)}`;
      out.push(sliding(card("swap", vi ? "Đặt nó vào chỗ Mặt Trời" : "Put it where the Sun is", "", "illustrative", "orbits", {},
        why("T = T★ · √(R★ / 2a) · (1 − A)^¼ + 33", `T★ = ${fmt(temp.k, lang, 0)} K, R★ = ${fmt(rad.r, lang)} R☉, A = ${fmt(ALBEDO, lang, 1)} → ${fmt(tempAt(1), lang, 0)} °C (1 AU)`,
          vi ? "Nhiệt độ cân bằng bức xạ; mức nhà kính +33 độ lấy của Trái Đất hiện nay" : "Radiative equilibrium; today's Earth greenhouse of +33 degrees",
          vi ? "Giả sử Trái Đất giữ nguyên bầu khí quyển. Khí hậu thật phức tạp hơn nhiều." : "Assumes Earth keeps today's air. Real climate is far more complicated.")), {
        min: -2, max: 3, step: 0.01, value: 0, label: vi ? "Kéo Trái Đất ra xa hay lại gần" : "Drag the Earth nearer or farther",
        format: (v) => `${auText(Math.pow(10, v))} ${vi ? "lần khoảng cách hiện nay" : "× today's distance"}`,
        at(v) {
          const au = Math.pow(10, v), t = tempAt(au), inside = au <= starAU, base = Math.abs(au - 1) < 1e-6;
          const deg = `${fmt(Math.abs(t) >= 100 ? sig(t, 2) : t, lang, 0)} ${vi ? "độ C" : "°C"}`;
          const lead = base ? (vi ? "Ở đúng chỗ của mình, Trái Đất sẽ" : "Left where it is, Earth would") : (vi ? "Ở khoảng cách này, Trái Đất sẽ" : "At this distance Earth would");
          const state = inside ? (vi ? "nằm bên trong ngôi sao" : "be inside the star")
            : t > 100 ? (vi ? `nóng ${deg}: biển sôi cạn` : `be at ${deg}: the seas boil away`)
              : t > 45 ? (vi ? `nóng ${deg}: quá nóng để sống` : `be at ${deg}: too hot to live`)
                : t >= 0 ? (vi ? `ở khoảng ${deg}: dễ chịu, nước vẫn chảy` : `be at about ${deg}: comfortable, water flows`)
                  : (vi ? `lạnh ${deg}: biển đóng băng` : `be at ${deg}: the seas freeze`);
          const far = comfy > 1, x = far ? auText(comfy) : fmt(sig(comfy * 100), lang, comfy < 0.1 ? 1 : 0) + "%";
          const tail = !(base && (inside || t > 45 || t < 0)) ? ""
            : far ? (vi ? ` Phải lùi ra xa gấp ${x} lần mới dễ chịu.` : ` It would need to be ${x} times farther out to be comfortable.`)
              : (vi ? ` Phải nép vào sát, chỉ còn ${x} khoảng cách hiện nay, mới dễ chịu.` : ` It would need to huddle in at ${x} of today's distance to be comfortable.`);
          return {
            takeaway: `${lead} ${state}.${tail}`,
            viz: { type: "orbits", data: { starAU, earthAU: au, comfortAU: comfy, inside, tempC: t, planets, color: tempColor(temp.k), earth: vi ? "Trái Đất" : "Earth", comfort: vi ? "vùng dễ chịu" : "comfort zone" } },
          };
        },
      }));
    }
    const ly = sun ? 1.58125e-5 : distLy(o, ctx);
    if (sun) {
      out.push(card("light", vi ? "Bạn đang nhìn về quá khứ" : "You are looking into the past",
        vi ? "Nắng chạm da bạn đã rời Mặt Trời hơn 8 phút trước." : "The sunlight on your skin left the Sun over 8 minutes ago.", "observed", "sunlight", { au: 1, color: LOOK.Earth, text: vi ? "8,3 phút" : "8.3 minutes", to: vi ? "Trái Đất" : "Earth", sun: vi ? "Mặt Trời" : "Sun" },
        why("t = d / c", vi ? "149.600.000 km ÷ 299.792 km/s = 499 s" : "149,600,000 km ÷ 299,792 km/s = 499 s", SHEET, vi ? "Khoảng cách thay đổi chút ít trong năm." : "The distance changes slightly over the year.")));
    } else if (ly > 0) {
      out.push(lightCard(ly, lang, year, who, { icon: "star", color: tempColor(temp ? temp.k : T_SUN) }));
      out.push(...travelCards(ly, lang, ctx));
    }
    const SL = (ctx && ctx.starLife) || global.SkyStarLife;
    const pr = SL ? SL.profileFor(o) : null;
    if (pr && pr.kind !== "none") out.push(deathCard(o, SL, pr, lang, { color: tempColor(temp ? temp.k : T_SUN), giant: !sun && (pr.phase === "giant" || pr.phase === "heb" || !!(rad && rad.r >= 20)) }));
    return out;
  }

  function deathCard(o, SL, pr, lang, look) {
    const vi = lang !== "en", life = SL.lifeOf(pr.mass), key = life.fate.key;
    const FATE = {
      brown_dwarf: ["nguội dần và tối đi, không nổ", "slowly cool and go dark, with no explosion"],
      he_wd: ["co lại thành một đốm tàn nóng cỡ Trái Đất (sao lùn trắng), không nổ", "shrink into a hot Earth-sized ember (a white dwarf), with no explosion"],
      co_wd: ["phồng to đỏ rực rồi thổi bay lớp vỏ, để lại lõi nhỏ cỡ Trái Đất, không nổ tung", "swell up red, shed its outer layers and leave an Earth-sized core, with no explosion"],
      ns: ["nổ siêu tân tinh, để lại một lõi đặc chỉ rộng cỡ một thành phố", "explode as a supernova, leaving a core only as wide as a city"],
      ns_or_bh: ["chết dữ dội, để lại sao neutron hoặc hố đen (chưa chắc cái nào)", "die violently, leaving a neutron star or a black hole (which is uncertain)"],
      bh: ["sụp thành một hố đen", "collapse into a black hole"],
    };
    let when = "", left = NaN;
    if (pr.collapseInYr) when = vi ? ` Có lẽ trong khoảng ${big(pr.collapseInYr, lang)} năm tới.` : ` Probably within the next ${big(pr.collapseInYr, lang)} years.`;
    else if (pr.ageYr && pr.phase === "ms") {
      left = SL.tMSyr(pr.mass) - pr.ageYr;
      if (life.outlivesUniverse) when = vi ? " Nhưng còn hàng nghìn tỷ năm nữa, lâu hơn tuổi vũ trụ rất nhiều." : " But not for trillions of years, far longer than the universe has existed.";
      else if (left > 0) when = vi ? ` Nhiên liệu chính còn đủ cho khoảng ${big(sig(left, 1), lang)} năm nữa.` : ` Its main fuel lasts about ${big(sig(left, 1), lang)} more years.`;
    }
    let f = FATE[key][vi ? 0 : 1];
    const giant = look.giant;
    /* already swollen: the next step is shedding the layers, not swelling */
    if (giant && key === "co_wd") f = vi ? "thổi bay lớp vỏ ngoài, để lại lõi nhỏ cỡ Trái Đất, không nổ tung" : "shed its outer layers and leave an Earth-sized core, with no explosion";
    const lead = giant ? (vi ? "Nó đã phồng to thành sao khổng lồ. " : "It has already swollen into a giant. ") : "";
    return card("death", vi ? "Nó sẽ chết thế nào" : "How it will end", lead + (vi ? `Một ngày nó sẽ ${f}.` : `One day it will ${f}.`) + when, "theoretical_model", "death",
      { fate: key, giant, color: look.color, now: vi ? "hôm nay" : "today", mid: key === "co_wd" || key === "ns" || key === "ns_or_bh" || key === "bh" ? (vi ? "phồng to" : "swells") : (vi ? "nguội dần" : "cools"),
        end: key === "ns" ? (vi ? "nổ" : "explodes") : key === "bh" || key === "ns_or_bh" ? (vi ? "lõi sụp" : "collapse") : (vi ? "tàn lụi" : "ember") },
      why(vi ? "Khối lượng lúc sinh ra quyết định kết cục" : "The mass at birth decides the end",
        `M ≈ ${fmt(pr.mass, lang)} M☉` + (left > 0 && !life.outlivesUniverse ? (vi ? `, còn ≈ ${big(sig(left, 2), lang)} năm ở dãy chính` : `, ≈ ${big(sig(left, 2), lang)} years left on the main sequence`) : ""),
        "Hurley, Pols & Tout 2000 (SSE)" + (pr.src ? "; " + pr.src : ""),
        pr.kind === "estimated" ? (vi ? "Khối lượng được ước lượng từ độ sáng; ranh giới giữa các kết cục là gần đúng." : "The mass is estimated from its brightness; the boundaries between fates are approximate.")
          : (vi ? "Mô hình tiến hóa sao; quay nhanh hoặc sao đôi có thể làm khác đi." : "A stellar evolution model; fast spin or a companion can change it.")));
  }

  /* ---------------- planets and moons ---------------- */
  function bodyCards(o, lang) {
    const vi = lang !== "en", out = [], id = o.id, pl = PLANETS[id], mo = MOONS[id];
    const g = math.gravity(id), gas = pl && pl[4] === null, home = id === "Earth";
    const who = vi ? PLANET_VI[id] || shortName(o, lang) : id === "Moon" ? "the Moon" : shortName(o, lang);
    const air = id === "Venus" || id === "Titan" ? (vi ? " Khí quyển ở đây rất dày; công thức bỏ qua sức cản của nó, nên thực tế còn chậm và thấp hơn." : " The air here is very thick; the formula ignores its drag, so in reality things are slower and lower.") : "";
    const src = pl ? SHEET : MOON_SRC, at = vi ? `Trên ${who}` : `On ${who}`;
    const deck = gas ? (vi ? " (nếu có sàn mà đứng, vì nó toàn khí)" : " (if there were a floor: it is all gas)") : "";
    if (!home) {
      out.push(sliding(card("weight", vi ? "Bạn nặng bao nhiêu ở đó" : "Your weight there", "", "theoretical_model", "scale", {},
        why(vi ? "số trên cân = cân nặng × g nơi đó ÷ 9,81" : "scale reading = your mass × local g ÷ 9.81", `g = ${fmt(g, lang, g < 0.1 ? 4 : 2)} m/s² → 60 × ${fmt(g / G_EARTH, lang, g < 0.1 ? 5 : 2)} = ${fmt(math.scaleKg(60, id), lang)} kg`, src,
          vi ? "Khối lượng cơ thể bạn không đổi, chỉ lực kéo xuống thay đổi." : "Your mass does not change, only the pull on it.")), {
        min: 10, max: 150, step: 1, value: 60, label: vi ? "Cân nặng của bạn ở Trái Đất" : "Your weight on Earth", format: (v) => `${v} kg`,
        at(v) {
          const w = math.scaleKg(v, id), shown = w < 1 ? `${fmt(w * 1000, lang, 0)} g` : `${fmt(w, lang, w < 10 ? 1 : 0)} kg`;
          const like = w < 0.06 ? ["một quả trứng", "an egg"] : w < 0.3 ? ["một quả táo", "an apple"] : w < 1.5 ? ["một chai nước", "a bottle of water"] : w < 7 ? ["một con mèo", "a cat"]
            : w < 17 ? ["một đứa trẻ lên ba", "a three-year-old"] : w < 35 ? ["một con chó cỡ vừa", "a medium dog"] : w < v * 0.75 ? ["một đứa trẻ lớn", "an older child"] : null;
          const text = like ? (vi ? `${at}, cân chỉ ${shown}: nhẹ như ${like[0]}.` : `${at} the scale shows ${shown}: as light as ${like[1]}.`)
            : w > v * 1.15 ? (vi ? `${at}, cân chỉ ${shown}: nặng như đang cõng thêm ${fmt(w - v, lang, 0)} kg.` : `${at} the scale shows ${shown}: like carrying ${fmt(w - v, lang, 0)} kg extra.`)
              : (vi ? `${at}, cân chỉ ${shown}: gần như ở nhà.` : `${at} the scale shows ${shown}: almost like home.`);
          return { takeaway: deck ? text.replace(/\.$/, deck + ".") : text, viz: { type: "scale", data: { kg: v, there: w, shown, home: `${v} kg`, homeLabel: vi ? "Trái Đất" : "Earth", thereLabel: who } } };
        },
      }));
      /* jump: the same take-off speed; on a tiny moon the pull weakens on the way up */
      const h0 = JUMP_M * G_EARTH / g, R = mo ? mo[1] * 1000 : 0, h = R && h0 < R ? (R * h0) / (R - h0) : h0;
      const hs = h >= 100 ? `${big(sig(h, 2), lang)} m` : `${fmt(h, lang, h < 10 ? 1 : 0)} m`;
      out.push(card("jump", vi ? "Bạn nhảy cao cỡ nào" : "How high you jump",
        vi ? `Cú nhảy nửa mét ở nhà sẽ cao ${hs} ${at.replace("Trên", "trên")}.` : `A half-metre hop at home would reach ${hs} ${at.replace("On", "on")}.`, "theoretical_model", "jump",
        { home: JUMP_M, there: h, homeText: `${fmt(JUMP_M, lang, 1)} m`, thereText: hs, homeLabel: vi ? "Trái Đất" : "Earth", thereLabel: who },
        why(R ? "h = R·h₀ / (R − h₀),  h₀ = 0,5 × 9,81 / g" : "h = 0,5 × 9,81 / g", `g = ${fmt(g, lang, g < 0.1 ? 4 : 2)} m/s² → ${hs}`, src,
          (vi ? "Giả sử chân đạp mạnh như ở nhà, không vướng bộ đồ du hành." : "Same push of the legs as at home, and no spacesuit in the way.") + air)));
      const t = Math.sqrt(2 * DROP_M / g), te = Math.sqrt(2 * DROP_M / G_EARTH), ts = `${fmt(t, lang, t < 10 ? 1 : 0)} ${vi ? "giây" : "seconds"}`;
      out.push(card("drop", vi ? "Thả một quả bóng" : "Drop a ball",
        vi ? `Thả bóng từ tầng ba (10 m), ${ts} sau nó mới chạm đất; ở Trái Đất là ${fmt(te, lang, 1)} giây.` : `Dropped from 10 m, a ball takes ${ts} to land; on Earth, ${fmt(te, lang, 1)}.`, "theoretical_model", "drop",
        { seconds: t, earthSeconds: te, homeText: `${fmt(te, lang, 1)} s`, thereText: `${fmt(t, lang, t < 10 ? 1 : 0)} s`, homeLabel: vi ? "Trái Đất" : "Earth", thereLabel: who },
        why("t = √(2h / g)", `h = 10 m, g = ${fmt(g, lang, g < 0.1 ? 4 : 2)} m/s² → ${fmt(t, lang, 1)} s`, src, air ? air.trim() : vi ? "Bỏ qua sức cản không khí." : "Ignores air drag.")));
    }
    const day = mo ? mo[2] * 24 : pl[1];
    const dayText = day >= 48 ? `${fmt(day / 24, lang, 0)} ${vi ? "ngày Trái Đất" : "Earth days"}` : hours(day, lang);
    out.push(card("day", vi ? "Một ngày dài bao lâu" : "How long a day lasts",
      home ? (vi ? "Một ngày ở đây dài 24 giờ: từ giữa trưa này tới giữa trưa sau." : "A day here is 24 hours, noon to noon.")
        : vi ? `Từ giữa trưa này tới giữa trưa sau ${at.replace("Trên", "trên")} là ${day >= 48 ? "" : "khoảng "}${dayText}.` : `From one noon to the next ${at.replace("On", "on")} takes ${dayText}.`,
      "observed", "day", { hours: day, text: dayText, earthText: vi ? "24 giờ" : "24 hours", homeLabel: vi ? "Trái Đất" : "Earth", thereLabel: who },
      why(mo ? (vi ? "vệ tinh luôn quay một mặt về hành tinh: một ngày ≈ một vòng quỹ đạo" : "the moon keeps one face to its planet: a day ≈ one orbit") : (vi ? "độ dài ngày mặt trời" : "length of the solar day"), `${fmt(day, lang, 1)} h`, src,
        mo ? (vi ? "Đúng với vệ tinh khóa thủy triều; lúc bị hành tinh che có thể tối thêm." : "For tidally locked moons; eclipses by the planet add darkness.") : (vi ? "Giá trị trung bình." : "A mean value."))));
    const au = mo ? PLANETS[mo[3]][2] : pl[2], mins = au * AU_M / C / 60;
    const mt = mins >= 90 ? hours(mins / 60, lang) : `${fmt(mins, lang, mins < 20 ? 1 : 0)} ${vi ? "phút" : "minutes"}`;
    out.push(card("sunlight", vi ? "Nắng đi bao lâu mới tới" : "How long sunlight takes",
      vi ? `Nắng rời Mặt Trời ${mt} mới tới ${who}.` : `Sunlight leaves the Sun and needs ${mt} to reach ${who}.`, "observed", "sunlight", { au, text: mt, to: who, sun: vi ? "Mặt Trời" : "Sun", color: LOOK[mo ? mo[3] : id], moon: !!mo },
      why("t = d / c", `d ≈ ${fmt(au, lang)} AU = ${big(au * AU_M / 1000, lang)} km`, SHEET, vi ? "Khoảng cách trung bình; quỹ đạo hơi elip nên thời gian xê dịch." : "Mean distance; the orbit is slightly oval, so the time varies.")));
    const t = mo ? mo[4] : pl[3], p = mo ? (id === "Titan" ? 1.5 : 0) : pl[4];
    if (t != null) {
      let state, text;
      if (home) { state = "liquid"; text = vi ? "Đổ cốc nước ra đây, nó chảy thành vũng: nơi hiếm hoi nước ở thể lỏng ngoài trời." : "Pour water out and it makes a puddle: a rare place with liquid water in the open."; }
      else if (t > 100) { state = "boil"; text = vi ? `Đổ cốc nước ra, nó sôi bốc hơi ngay: ở đây khoảng ${fmt(t, lang, 0)} độ C.` : `Pour out water and it flashes to steam: it is about ${fmt(t, lang, 0)} °C here.`; }
      else if (gas || t < -100) { state = "ice"; text = vi ? `Cốc nước sẽ đông cứng như đá: ${gas ? "trên đỉnh mây" : "ở đây"} khoảng âm ${fmt(-t, lang, 0)} độ C.` : `A cup of water would freeze rock hard: ${gas ? "at the cloud tops" : "here"} it is about ${fmt(t, lang, 0)} °C.`; }
      else if (p < 0.00612) { state = "boil"; text = vi ? "Cốc nước đổ ra sẽ vừa sôi vừa đóng băng: không khí quá loãng để giữ nước lỏng." : "Poured water boils and freezes at once: the air is too thin to keep it liquid."; }
      else if (p < 0.01 || t < 0) { state = "ice"; text = vi ? `Ở mức trung bình âm ${fmt(-t, lang, 0)} độ C, nước đóng băng; không khí quá loãng nên vũng nước không tồn tại lâu.` : `At ${fmt(t, lang, 0)} °C on average water freezes, and the thin air cannot keep a puddle.`; }
      else return out;
      out.push(card("water", vi ? "Đổ một cốc nước ra" : "Pour out a glass of water", text, "theoretical_model", "water", { state, temp: `${fmt(t, lang, 0)} °C` },
        why(vi ? "nhiệt độ và áp suất quyết định nước ở thể nào (điểm ba: 0,01 °C, 6,1 mbar)" : "temperature and pressure decide water's state (triple point 0.01 °C, 6.1 mbar)",
          `T ≈ ${fmt(t, lang, 0)} °C` + (p == null ? "" : `, P ≈ ${p === 0 ? "0" : fmt(p, lang, p < 0.01 ? 5 : p < 1 ? 3 : 1)} bar`), src,
          vi ? "Nhiệt độ trung bình; ngày và đêm, xích đạo và cực chênh nhau nhiều." : "Mean temperature; day and night, equator and poles differ a lot.")));
    }
    return out;
  }

  function exoCards(o, ctx, lang, year) {
    const vi = lang !== "en", out = [], who = shortName(o, lang), s = String(o.massRad || (ctx.profile && ctx.profile.massRad) || "");
    const m = s.match(/([\d.]+)\s*M⊕/), r = s.match(/([\d.]+)\s*R⊕/);
    if (m && r) {
      const gg = num(m[1]) / Math.pow(num(r[1]), 2), w = 60 * gg;
      out.push(card("weight", vi ? "Bạn nặng bao nhiêu ở đó" : "Your weight there",
        vi ? `Người 60 kg đứng trên ${who} sẽ thấy cân chỉ khoảng ${fmt(sig(w), lang, 0)} kg.` : `A 60 kg person on ${who} would read about ${fmt(sig(w), lang, 0)} kg on a scale.`, "theoretical_model", "scale",
        { kg: 60, there: w, shown: `${fmt(sig(w), lang, 0)} kg`, home: "60 kg", homeLabel: vi ? "Trái Đất" : "Earth", thereLabel: who },
        why("g/g⊕ = (M/M⊕) / (R/R⊕)²", `${fmt(num(m[1]), lang)} / ${fmt(num(r[1]), lang)}² = ${fmt(gg, lang, 2)}`, vi ? "Khối lượng, bán kính trong hồ sơ của ứng dụng" : "Mass and radius from the app's profile",
          vi ? "Khối lượng, bán kính ngoại hành tinh còn sai số lớn; chưa ai biết bề mặt nó ra sao." : "Exoplanet masses and radii are uncertain, and nobody knows what the surface is like.")));
    }
    const ly = distLy(o, ctx);
    if (ly > 0) out.push(lightCard(ly, lang, year, who, { icon: "planet" }), ...travelCards(ly, lang, ctx));
    return out;
  }

  /* ---------------- black holes ---------------- */
  function bhCards(o, ctx, lang, year) {
    const vi = lang !== "en", out = [], who = shortName(o, lang).replace(/^Hố đen /, "").replace(/ black hole$/, "");
    const m = o.bh && o.bh.massSun;
    if (m > 0) {
      const rs = math.schwarzschildM(m * M_SUN), shadow = 2 * (3 * Math.sqrt(3) / 2) * rs;
      const refs = [[2 * 6.371e6, vi ? "Trái Đất" : "Earth"], [1.3927e9, vi ? "Mặt Trời" : "the Sun"], [2 * 0.387 * AU_M, vi ? "quỹ đạo Sao Thủy" : "Mercury's orbit"], [2 * 39.48 * AU_M, vi ? "quỹ đạo Sao Diêm Vương" : "Pluto's orbit"]];
      const ref = shadow < 6e7 ? refs[0] : shadow < 8e9 ? refs[1] : shadow < 3e11 ? refs[2] : refs[3];
      const ratio = shadow / ref[0];
      const size = shadow < 6e7 ? (vi ? `rộng khoảng ${km(shadow / 1000, lang)}, nhỏ hơn Trái Đất ${big(sig(1 / ratio), lang)} lần` : `is about ${km(shadow / 1000, lang)} across, ${big(sig(1 / ratio), lang)} times smaller than Earth`)
        : ratio < 0.95 ? (vi ? `lọt thỏm trong ${ref[1]}, rộng bằng khoảng ${fmt(sig(ratio * 100), lang, 0)}%` : `fits inside ${ref[1]}, about ${fmt(sig(ratio * 100), lang, 0)}% as wide`)
          : (vi ? `rộng gấp khoảng ${big(sig(ratio), lang)} lần ${ref[1]}` : `is about ${big(sig(ratio), lang)} times as wide as ${ref[1]}`);
      out.push(card("shadow", vi ? "Bóng đen to cỡ nào" : "How big is its shadow", vi ? `Bóng đen của ${who} ${size}.` : `The shadow of ${who} ${size}.`, "theoretical_model", "shadow",
        { shadow, ref: ref[0], refLabel: ref[1], label: vi ? "bóng đen" : "shadow", orbit: ref[0] > 1e10 },
        why("Rs = 2GM/c² ;  " + (vi ? "đường kính bóng = 3√3 Rs" : "shadow diameter = 3√3 Rs"), `M = ${big(m, lang)} M☉ → Rs ≈ ${km(rs / 1000, lang)}, ⌀ ≈ ${km(shadow / 1000, lang)}`,
          "Schwarzschild 1916; Event Horizon Telescope", vi ? "Coi hố đen không quay. Hố đen quay làm bóng nhỏ và méo đi đôi chút." : "For a non-spinning black hole. Spin makes the shadow a little smaller and lopsided.")));
      out.push(sliding(card("clock", vi ? "Đồng hồ chạy chậm lại" : "Your clock slows down", "", "theoretical_model", "clock", {},
        why("Δt∞ = Δτ / √(1 − Rs/r)", `Rs ≈ ${km(rs / 1000, lang)} ;  r = 1,1 Rs → × ${fmt(math.dilation(1.1), lang, 2)}`.replace("1,1", vi ? "1,1" : "1.1"), vi ? "Thuyết tương đối rộng (metric Schwarzschild)" : "General relativity (Schwarzschild metric)",
          vi ? "Đúng khi bạn đứng yên lơ lửng (cần tên lửa cực mạnh) cạnh hố đen không quay." : "For someone hovering still (with an impossibly strong rocket) by a non-spinning black hole.")), {
        min: 1.01, max: 10, step: 0.01, value: 1.1, label: vi ? "Bạn đứng cách tâm bao xa" : "How close you hover", format: (v) => `${fmt(v, lang, 2)} × ${vi ? "bán kính chân trời" : "horizon radius"}`,
        at(v) {
          const k = math.dilation(v), home = hours(k, lang), one = vi ? "1 giờ" : "1 hour";
          return { takeaway: vi ? `Đứng sát ${who} chỗ này, 1 giờ của bạn bằng ${home} ở nhà.` : `Hovering here by ${who}, 1 hour of yours is ${home} back home.`,
            viz: { type: "clock", data: { factor: k, x: v, you: one, home, youLabel: vi ? "Bạn" : "You", homeLabel: vi ? "Ở nhà" : "At home" } } };
        },
      }));
      const earths = m * M_SUN / M_EARTH, mm = math.schwarzschildM(M_EARTH) * 1000;
      out.push(card("marble", vi ? "Nén chặt đến mức nào" : "How tightly packed",
        vi ? `${who} nặng bằng ${big(earths, lang)} Trái Đất. Muốn biến Trái Đất thành hố đen, phải ép nó nhỏ như viên bi.` : `${who} weighs as much as ${big(earths, lang)} Earths. To turn Earth into a black hole you would squeeze it to the size of a marble.`,
        "theoretical_model", "marble", { mm: 2 * mm, label: `${fmt(2 * mm, lang, 1)} mm`, earth: vi ? "Trái Đất bị ép" : "Earth, squeezed" },
        why("Rs = 2GM/c²", vi ? `Trái Đất: Rs = ${fmt(mm, lang, 2)} mm (đường kính ${fmt(2 * mm, lang, 1)} mm)` : `Earth: Rs = ${fmt(mm, lang, 2)} mm (diameter ${fmt(2 * mm, lang, 1)} mm)`,
          "Schwarzschild 1916", vi ? "Phép so sánh: không lực nào trong tự nhiên ép được Trái Đất như vậy." : "A comparison only: nothing in nature can squeeze Earth that hard.")));
      const tear = Math.cbrt(2 * G * m * M_SUN * BODY_M / (TIDE_G * G_EARTH)), torn = tear > rs;
      out.push(card("tide", vi ? "Bị kéo dài như sợi mì" : "Stretched like spaghetti",
        torn ? (vi ? `Bạn sẽ bị kéo đứt khi còn cách tâm ${km(tear / 1000, lang)}, từ trước khi tới mép hố đen.` : `You would be pulled apart ${km(tear / 1000, lang)} from the centre, well before reaching the edge.`)
          : (vi ? `${who} to đến mức bạn lọt qua mép hố đen mà chưa thấy bị kéo; mãi vào sâu bên trong mới bị xé toạc.` : `${who} is so big you would cross its edge without feeling stretched; the tearing happens inside.`),
        "theoretical_model", "tide", { torn, tear, rs, edge: vi ? "mép hố đen" : "edge", here: vi ? "bị kéo đứt" : "torn apart" },
        why("Δa = 2GM·h / r³", `h = 1,8 m, Δa = 10 g → r ≈ ${km(tear / 1000, lang)} ; Rs ≈ ${km(rs / 1000, lang)}`.replace("1,8", vi ? "1,8" : "1.8"), vi ? "Lực thủy triều (Newton, đúng cho rơi thẳng vào hố đen không quay)" : "Tidal force (exact for radial fall into a non-spinning hole)",
          vi ? "Ngưỡng chịu đựng 10 g giữa đầu và chân là giả định để hình dung." : "The 10 g head-to-toe limit is an assumption for the picture.")));
    }
    const ly = distLy(o, ctx);
    if (ly > 0 && o.bh && o.bh.diskI > 0) out.push(lightCard(ly, lang, year, who, { icon: "bh" }));
    return out;
  }

  /* ---------------- galaxies, nebulae, clusters ---------------- */
  function dsoCards(o, ctx, lang, year) {
    const vi = lang !== "en", out = [], ly = distLy(o, ctx), who = shortName(o, lang).replace(/^Thiên hà /, "").replace(/^Tinh vân /, "");
    const kindWord = o.type === "galaxy" ? (vi ? "thiên hà này" : "this galaxy") : o.type === "nebula" ? (vi ? "tinh vân này" : "this nebula") : (vi ? "cụm sao này" : "this cluster");
    const arc = o.majAx > 0 ? o.majAx : DSO_ARCMIN[o.id];
    if (ly > 0) out.push(lightCard(ly, lang, year, who, { icon: o.type }));
    const prof = String((ctx.profile && ctx.profile.massRad) || "").match(/(?:Đường kính|Rộng)\s*([\d.,]+)\s*(k?)\s*ly/);
    const across = prof ? num(prof[1]) * (prof[2] ? 1000 : 1) : ly > 0 && arc > 0 ? ly * arc / 60 * Math.PI / 180 : NaN;
    if (across > 0) {
      const a = big(sig(across, 2), lang);
      /* published width vs width worked out from the size in the sky: more than 25% apart needs saying why */
      const seen = prof && ly > 0 && arc > 0 ? ly * arc / 60 * Math.PI / 180 : NaN;
      const wider = across / seen > 1.25, narrower = seen / across > 1.25, s = seen > 0 ? big(sig(seen, 2), lang) : "";
      const faint = wider ? (o.type === "galaxy" ? (vi ? "Tính cả đĩa ngoài rất mờ: " : "Counting the very faint outer disc: ") : (vi ? "Tính cả rìa ngoài rất mờ: " : "Counting the very faint outskirts: ")) : "";
      const differ = wider ? (vi ? ` Kích thước đo trên trời (${fmt(arc, lang)}′) chỉ ứng với chừng ${s} năm ánh sáng, vì phần ngoài cùng quá mờ, không nằm trong số đo ấy.` : ` The size in the sky (${fmt(arc, lang)}′) works out to only about ${s} light-years, because the outermost part is too faint to be in that measurement.`)
        : narrower ? (vi ? ` Con số này là phần chính. Kích thước đo trên trời (${fmt(arc, lang)}′) tính cả rìa rất mờ, ứng với chừng ${s} năm ánh sáng.` : ` This figure is the main body. The size in the sky (${fmt(arc, lang)}′) includes very faint outskirts and works out to about ${s} light-years.`) : "";
      const plain = vi ? `ngay cả ánh sáng cũng mất ${a} năm mới đi hết bề ngang ${kindWord}.` : `even light needs ${a} years to cross ${kindWord}.`;
      out.push(card("crossing", vi ? "Đi ngang qua mất bao lâu" : "Crossing it", faint ? faint + plain : plain[0].toUpperCase() + plain.slice(1),
        "theoretical_model", "crossing", { text: `${a} ${vi ? "năm ánh sáng" : "light-years"}`, type: o.type },
        why(prof ? (vi ? "bề ngang công bố" : "published width") : (vi ? "bề ngang = khoảng cách × góc nhìn (rad)" : "width = distance × apparent angle (rad)"),
          prof ? `${a} ${vi ? "năm ánh sáng" : "light-years"}` : `${big(ly, lang)} × ${fmt(arc, lang)}′ → ${a}`, prof ? (vi ? "Hồ sơ thiên thể của ứng dụng" : "The app's object profile") : "OpenNGC / SEDS Messier",
          (vi ? "Rìa thiên hà và tinh vân mờ dần, không có mép rõ." : "Galaxies and nebulae fade out; there is no sharp edge.") + differ)));
    }
    if (arc > 0) {
      const times = arc / MOON_ARCMIN, big1 = times >= 1.3;
      const text = big1 ? (vi ? `Trên trời nó dài gấp khoảng ${fmt(times, lang, times < 10 ? 1 : 0)} lần Mặt Trăng, chỉ là mờ quá mắt khó thấy hết.` : `In the sky it spans about ${fmt(times, lang, times < 10 ? 1 : 0)} Moons, only too faint to see in full.`)
        : times >= 0.75 ? (vi ? "Trên trời nó rộng cỡ một Mặt Trăng, chỉ mờ hơn nhiều." : "In the sky it is about as wide as the Moon, only far fainter.")
          : (vi ? `Trên trời nó chỉ rộng bằng ${fmt(sig(times * 100), lang, 0)}% Mặt Trăng: phải dùng kính mới thấy hình dạng.` : `In the sky it is only ${fmt(sig(times * 100), lang, 0)}% as wide as the Moon: it takes a telescope to see its shape.`);
      out.push(card("moonsize", vi ? "So với Mặt Trăng trên trời" : "Next to the Moon in the sky", text, "observed", "moonsize", { times, type: o.type, moon: vi ? "Mặt Trăng" : "Moon", name: who },
        why(vi ? "góc nhìn của vật thể ÷ góc nhìn của Mặt Trăng" : "its apparent size ÷ the Moon's", `${fmt(arc, lang)}′ ÷ ${fmt(MOON_ARCMIN, lang, 1)}′ = ${fmt(times, lang, 2)}`, o.majAx > 0 ? "OpenNGC" : "SEDS",
          vi ? "Kích thước chụp được bằng phơi sáng lâu; mắt thường chỉ thấy phần lõi sáng." : "The size shows in long exposures; the eye sees only the bright core.")));
    }
    return out;
  }

  /* ---------------- constellations ---------------- */
  function members(o, stars) {
    const found = new Map();
    for (const line of o.lines || []) for (const [ra, dec] of line) {
      let best = null;
      for (const s of stars) {
        if (Math.abs(s.dec - dec) > 0.4) continue;
        let dr = Math.abs(s.ra - ra); if (dr > 180) dr = 360 - dr;
        if (dr * Math.cos(dec * Math.PI / 180) > 0.4) continue;
        if (!best || s.mag < best.mag) best = s;
      }
      if (best && !found.has(best.id)) { const ly = distLy(best, {}); if (ly > 0) found.set(best.id, Object.assign({ ly }, { s: best })); }
    }
    return [...found.values()];
  }
  function conCards(o, ctx, lang, year) {
    const vi = lang !== "en", list = members(o, ctx.stars || []).sort((a, b) => a.ly - b.ly);
    if (list.length < 3) return [];
    const who = shortName(o, lang), near = list[0], far = list[list.length - 1];
    const nm = (m) => shortName(m.s, lang).replace(/^Sao /, "");
    const lyt = (m) => `${big(sig(m.ly, m.ly < 100 ? 2 : 2), lang)} ${vi ? "năm ánh sáng" : "light-years"}`;
    const times = far.ly / near.ly;
    const data = { stars: list.map((m) => ({ name: nm(m), ly: m.ly, mag: m.s.mag, text: big(sig(m.ly, 2), lang) })), you: vi ? "Bạn" : "You", unit: vi ? "năm ánh sáng" : "light-years" };
    const src = vi ? "Khoảng cách trong danh mục của ứng dụng (HYG: Hipparcos/Gaia)" : "The app's catalogue distances (HYG: Hipparcos/Gaia)";
    const caveat = vi ? "Sao càng xa, sai số khoảng cách càng lớn (trên khoảng 1.500 năm ánh sáng thì rất thô). Chỉ tính các sao tạo nên hình chòm." : "The farther the star, the rougher its distance (very rough beyond about 1,500 light-years). Only the stars of the figure.";
    const depth = card("depth", vi ? "Chúng không hề ở cạnh nhau" : "They are not neighbours",
      times >= 1.5 ? (vi ? `Nhìn thì sát nhau, nhưng trong chòm ${who} có ngôi sao xa gấp ${fmt(times, lang, times < 10 ? 1 : 0)} lần ngôi khác.` : `They look side by side, but in ${who} one star is ${fmt(times, lang, times < 10 ? 1 : 0)} times farther than another.`)
        : (vi ? `Các sao của chòm ${who} cách ta từ ${big(sig(near.ly), lang)} đến ${big(sig(far.ly), lang)} năm ánh sáng.` : `The stars of ${who} lie from ${big(sig(near.ly), lang)} to ${big(sig(far.ly), lang)} light-years away.`),
      "observed", "depth", data,
      why(vi ? "vẽ mỗi sao đúng theo khoảng cách từ Trái Đất" : "each star drawn at its true distance from Earth", list.map((m) => `${nm(m)} ${big(sig(m.ly, 2), lang)}`).join(", "), src, caveat),
      { action: { id: "view3d", label: vi ? "🚀 Bay vào chòm sao" : "🚀 Fly into it" } });
    const y = (m) => (m.ly < 200 ? String(Math.round(year - m.ly)) : `${big(sig(m.ly, 2), lang)} ${vi ? "năm trước" : "years ago"}`);
    const pair = card("nearfar", vi ? "Gần nhất và xa nhất" : "Nearest and farthest",
      vi ? `Gần nhất là ${nm(near)}, cách ${lyt(near)}; xa nhất là ${nm(far)}, cách ${lyt(far)}.` : `The nearest is ${nm(near)} at ${lyt(near)}; the farthest is ${nm(far)} at ${lyt(far)}.`,
      "observed", "pair", { near: { name: nm(near), dist: lyt(near), left: (vi ? "ánh sáng rời đi: " : "light left: ") + y(near) }, far: { name: nm(far), dist: lyt(far), left: (vi ? "ánh sáng rời đi: " : "light left: ") + y(far) } },
      why(vi ? "năm ánh sáng rời đi ≈ năm nay − khoảng cách" : "year the light left ≈ this year − distance", `${year} − ${big(sig(near.ly, 2), lang)} ; ${year} − ${big(sig(far.ly, 2), lang)}`, src, caveat));
    return [depth, pair];
  }

  function cardsFor(obj, ctx, lang) {
    ctx = ctx || {};
    lang = lang === "en" ? "en" : "vi";
    const year = ctx.year || new Date().getFullYear();
    switch (kindOf(obj)) {
      case "star": case "sun": return starCards(obj, ctx, lang, year);
      case "body": return bodyCards(obj, lang);
      case "exo": return exoCards(obj, ctx, lang, year);
      case "bh": return bhCards(obj, ctx, lang, year);
      case "dso": return dsoCards(obj, ctx, lang, year);
      case "con": return conCards(obj, ctx, lang, year);
      default: return [];
    }
  }
  /* "Thử với sao này": title of the page and label of the button that opens it */
  function labels(obj, lang) {
    const vi = lang !== "en", k = kindOf(obj);
    const word = k === "star" || k === "sun" ? ["sao này", "this star"] : k === "bh" ? ["hố đen này", "this black hole"] : k === "con" ? ["chòm sao này", "this constellation"]
      : k === "dso" ? (obj.type === "galaxy" ? ["thiên hà này", "this galaxy"] : obj.type === "nebula" ? ["tinh vân này", "this nebula"] : ["cụm sao này", "this cluster"])
        : obj && MOONS[obj.id] ? ["vệ tinh này", "this moon"] : ["hành tinh này", "this planet"];
    return { button: vi ? `🧪 Thử với ${word[0]}` : `🧪 Try it with ${word[1]}`, title: vi ? `Thử với ${k === "con" ? "chòm " : ""}${shortName(obj || {}, lang)}` : `Try it with ${shortName(obj || {}, lang)}`, why: vi ? "Vì sao?" : "Why?",
      formula: vi ? "Công thức" : "Formula", values: vi ? "Thay số" : "With the numbers", source: vi ? "Nguồn" : "Source", scope: vi ? "Đúng tới đâu" : "How far it holds",
      observed: vi ? "Đo được" : "Measured", theoretical_model: vi ? "Tính theo mô hình" : "From a model", illustrative: vi ? "Minh họa" : "Illustration",
      empty: vi ? "Chưa đủ số liệu để thử với thiên thể này." : "Not enough data to try this object yet.", close: vi ? "Đóng" : "Close" };
  }

  const api = { cardsFor, labels, kindOf, members, math, eventsAgo, tempColor, PLANETS, MOONS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.SkyWhatIf = api;
})(typeof window !== "undefined" ? window : globalThis);
