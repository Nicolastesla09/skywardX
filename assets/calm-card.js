/* SKY-266: Complete ground-up rewrite of #detail-sheet into a calm, airy overview + single-topic subpages.
   - Strict overview order: (1) Single-language name + true object type, (2) Travel / Listen / ⋯ menu,
     (3) One <=20-word intro sentence, (4) Exactly 3 key stats with plain comparisons, (5) Optional star
     lifecycle bar (no ticking seconds), (6) Up to 4 chevron rows sliding to single-topic subpages.
   - Every fact appears once. Same number everywhere (Sun surface = 5.772 K / 5,772 K).
   - Zero emojis in copy, zero ALL-CAPS lines, zero monospace prose.
   - Esc & Android Back return from subpage to overview before closing #detail-sheet. */
(function (global) {
  "use strict";

  const G_SI = 6.67430e-11;
  const M_SUN_KG = 1.98847e30;
  const C_MS = 2.99792458e8;

  const ui = {
    root: null,
    overview: null,
    subpage: null,
    subTitle: null,
    subBody: null,
    moreMenu: null,
    moreBtn: null,
    page: "overview",
    curSubKey: "",
    subPages: [],
    lastObj: null,
    lastCtx: null,
  };

  function stripEmoji(s) {
    return String(s || "")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{2608}\u{260A}-\u{27BF}\u{FE0F}]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cleanLocaleNum(s, lang) {
    if (!s) return "";
    let out = String(s).trim();
    if (lang === "en") return out;
    // Normalize US dot-decimals & comma-thousands inside prose tokens to Vietnamese style (5.772 K, 1,35 keV)
    out = out.replace(/(\d{1,3}),(\d{3})(?!\d)/g, "$1\u0000$2");
    out = out.replace(/(\d)\.(\d+)/g, "$1,$2");
    out = out.replace(/\u0000/g, ".");
    // Second pass for 1,000,000
    out = out.replace(/(\d{1,3}),(\d{3})(?!\d)/g, "$1.$2");
    // Remove stray space after ~ (e.g. "~ 4,3" -> "~4,3")
    out = out.replace(/~\s+/g, "~");
    // Keep "năm AS" unbroken together, while allowing a clean wrap right after the number (prevents right-edge clip on narrow cards)
    out = out.replace(/\bly\b/g, "năm\u00A0AS");
    out = out.replace(/năm ánh sáng/g, "năm\u00A0AS");
    out = out.replace(/\s+M☉/g, "\u00A0M☉");
    out = out.replace(/(\d)\s+năm\u00A0AS/g, "$1 năm\u00A0AS");
    out = out.replace(/~(\d+)–(\d+)/g, "~$1\u2011$2");
    return out;
  }

  function fmtWords(s, maxWords) {
    const clean = stripEmoji(s).replace(/[.!?]+$/, "");
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) return words.join(" ") + (words.length ? "." : "");
    // Prefer stopping at a natural clause boundary before maxWords
    const sliced = words.slice(0, maxWords).join(" ").replace(/[,;:–-]+$/, "");
    return sliced + ".";
  }

  function singleLangTitle(obj, lang) {
    if (!obj) return "";
    if (lang === "en") return stripEmoji(obj.en || obj.vi || obj.id || "");
    const id = obj.id || "";
    // Curated crisp single-language Vietnamese names (no bilingual parentheticals or redundant prefixes)
    const viExact = {
      Sun: "Mặt Trời",
      Earth: "Trái Đất",
      Moon: "Mặt Trăng",
      Venus: "Sao Kim",
      Betelgeuse: "Sao Sâm Tú Tứ",
      M16: "Tinh vân Đại Bàng",
      M31: "Thiên hà Tiên Nữ",
      SgrA: "Sagittarius A*",
      Ori: "Lạp Hộ",
      TRAPPIST_1e: "TRAPPIST-1e",
    };
    if (viExact[id]) return viExact[id];
    const raw = stripEmoji(obj.vi || obj.en || obj.id || "");
    return raw
      .replace(/^[A-Za-z0-9\s\-*]+\s[—–]\s/, "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .trim() || raw;
  }

  function trueTypeLabel(obj, ap, lang) {
    const en = lang === "en";
    if (!obj) return "";
    if (obj.id === "Sun") return en ? "Yellow dwarf star (G2V)" : "Sao lùn vàng (G2V)";
    if (obj.type === "blackhole") return en ? "Black hole" : "Hố đen";
    if (obj.type === "galaxy") return en ? "Spiral galaxy" : "Thiên hà";
    if (obj.type === "galaxy_cluster") return en ? "Galaxy cluster" : "Cụm thiên hà";
    if (obj.type === "nebula") return en ? "Emission nebula" : "Tinh vân";
    if (obj.type === "cluster") return en ? "Star cluster" : "Cụm sao";
    if (obj.type === "constellation") return en ? "Constellation" : "Chòm sao";
    if (obj.type === "exoplanet") return en ? "Exoplanet" : "Ngoại hành tinh";
    if (obj.id === "Moon" || obj.type === "moon") return en ? "Natural moon" : "Vệ tinh tự nhiên";
    if (obj.id === "Earth") return en ? "Terrestrial planet" : "Hành tinh đất đá";
    if (obj.type === "planet") {
      const sub = ap ? (en ? ap.starTypeEn : ap.starTypeVi) : "";
      const norm = stripEmoji(sub).replace(/^./, (c) => c.toUpperCase()).toLowerCase();
      if (/gas|khí/.test(norm)) return en ? "Gas giant planet" : "Hành tinh khí khổng lồ";
      if (/ice|băng/.test(norm)) return en ? "Ice giant planet" : "Hành tinh băng khổng lồ";
      if (/dwarf|lùn/.test(norm)) return en ? "Dwarf planet" : "Hành tinh lùn";
      return en ? "Terrestrial planet" : "Hành tinh đất đá";
    }
    if (ap && (ap.starTypeVi || ap.starTypeEn)) {
      const s = stripEmoji(en ? ap.starTypeEn : ap.starTypeVi);
      return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
    }
    return en ? "Star" : "Ngôi sao";
  }

  function calcRsText(massSun, lang) {
    const en = lang === "en";
    if (!Number.isFinite(massSun) || massSun <= 0) return "";
    const km = (2 * G_SI * massSun * M_SUN_KG) / (C_MS * C_MS) / 1000;
    if (km >= 1e9) return `${cleanLocaleNum((km / 1e9).toFixed(1), lang)} ${en ? "billion km" : "tỷ km"}`;
    if (km >= 1e6) return `${cleanLocaleNum((km / 1e6).toFixed(1), lang)} ${en ? "million km" : "triệu km"}`;
    return `${Math.round(km).toLocaleString(en ? "en-US" : "vi-VN")} km`;
  }

  function buildIntro(obj, lang) {
    const en = lang === "en";
    const id = obj.id || "";
    const curated = {
      Sun: {
        vi: "Ngôi sao trung tâm cung cấp ánh sáng và nhiệt cho cả Hệ Mặt Trời.",
        en: "The central star powering light and heat across our Solar System.",
      },
      Earth: {
        vi: "Hành tinh duy nhất được biết có đại dương lỏng và sự sống.",
        en: "The only known world with liquid oceans and living ecosystems.",
      },
      Moon: {
        vi: "Vệ tinh tự nhiên duy nhất của Trái Đất, gây ra thủy triều đại dương.",
        en: "Earth's only natural moon, driving ocean tides and stabilizing our tilt.",
      },
      Venus: {
        vi: "Hành tinh gần cỡ Trái Đất nhưng bị khí nhà kính nung nóng cực hạn.",
        en: "An Earth-sized world trapped under a crushing runaway greenhouse atmosphere.",
      },
      Betelgeuse: {
        vi: "Sao siêu khổng lồ đỏ sáng rực trên vai chòm Lạp Hộ.",
        en: "A vast red supergiant glowing on the shoulder of Orion.",
      },
      M16: {
        vi: "Đám mây khí bụi nơi sao trẻ hình thành, nổi tiếng với Cột Sáng Tạo.",
        en: "A star-forming gas cloud famous for the Pillars of Creation.",
      },
      M31: {
        vi: "Thiên hà xoắn ốc lớn gần nhất, mắt thường vẫn thấy ở vùng trời tối.",
        en: "Our nearest major spiral galaxy, visible naked-eye under dark skies.",
      },
      SgrA: {
        vi: "Hố đen siêu khối lượng nằm ở chính tâm Dải Ngân Hà.",
        en: "The supermassive black hole anchoring the heart of our Milky Way.",
      },
      Ori: {
        vi: "Chòm sao dễ nhận ra nhất với ba ngôi sao thẳng hàng ở thắt lưng.",
        en: "One of the brightest constellations, framed by its iconic three-star belt.",
      },
      TRAPPIST_1e: {
        vi: "Ngoại hành tinh cỡ Trái Đất quay trong vùng ôn hòa quanh sao lùn đỏ.",
        en: "An Earth-sized exoplanet orbiting inside a red dwarf's habitable zone.",
      },
    };
    if (curated[id]) return fmtWords(en ? curated[id].en : curated[id].vi, 20);
    const raw = en ? (obj.descEn || obj.desc || "") : (obj.desc || obj.descEn || "");
    const firstSentence = String(raw).split(/(?<=[.!?])\s+/)[0] || "";
    return fmtWords(firstSentence || trueTypeLabel(obj, null, lang), 20);
  }

  /* Exactly 3 most important stats, each with a concise intuitive comparison — never repeated below! */
  function buildThreeStats(obj, ctx, lang) {
    const en = lang === "en";
    const id = obj.id || "";
    const hor = ctx.hor || {};
    const distTxt = ctx.distTxt || "";
    const s = (labelVi, labelEn, value, cmpVi, cmpEn) => ({
      label: en ? labelEn : labelVi,
      value: cleanLocaleNum(value, lang),
      cmp: en ? cmpEn : cmpVi,
    });

    if (id === "Sun") {
      return [
        s("Nhiệt độ", "Surface temp", "5,772 K", "gấp ~3× sắt chảy", "~3× molten iron"),
        s("Ánh sáng tới", "Light travel", en ? "8 min" : "8 phút", "cách 1,00 AU", "1.00 AU away"),
        s("Bán kính", "Radius", en ? "109× Earth" : "109× Trái Đất", "chứa 1,3 triệu T.Đất", "fits 1.3M Earths"),
      ];
    }
    if (id === "Earth") {
      return [
        s("Tự quay", "Rotation", en ? "23h 56m" : "23 giờ 56 phút", "một vòng theo sao", "sidereal rotation"),
        s("Trọng lực", "Gravity", "9.81 m/s²", "chuẩn 1 g trên mặt đất", "baseline 1 g feel"),
        s("Nhiệt độ trung bình", "Mean temp", "15 °C", "giữ nước ở thể lỏng", "keeps water liquid"),
      ];
    }
    if (id === "Moon") {
      return [
        s("Khoảng cách", "Distance", "384,400 km", "ánh sáng mất 1,3 giây", "1.3 sec by light"),
        s("Trọng lực", "Gravity", "1.62 m/s²", "bằng 1/6 Trái Đất", "1/6 of Earth's pull"),
        s("Chu kỳ quỹ đạo", "Orbit", en ? "27.3 days" : "27,3 ngày", "luôn hướng một mặt", "always same face"),
      ];
    }
    if (id === "Venus") {
      return [
        s("Nhiệt độ", "Surface temp", "464 °C", "đủ làm chảy chì", "melts lead"),
        s("Áp suất", "Pressure", "92 bar", "như sâu 900 m dưới biển", "900 m under ocean"),
        s("Tự quay", "Rotation", en ? "243 days" : "243 ngày", "lâu hơn cả một năm", "longer than its year"),
      ];
    }
    if (obj.type === "blackhole" || (obj.bh && Number.isFinite(obj.bh.massSun))) {
      const m = obj.bh && obj.bh.massSun;
      const mTxt = en ? (obj.massNoteEn || `${m.toExponential(1)} M☉`) : (obj.massNoteVi || `${m.toExponential(1)} M☉`);
      const mShort = mTxt.replace(/\s*\([^)]*\)/g, "").replace(/≈/g, "~").trim();
      const dShort = (distTxt || "—").replace(/≈/g, "~");
      return [
        s("Khối lượng", "Mass", mShort, "đo qua quỹ đạo sao/EHT", "from orbits or EHT"),
        s("Chân trời", "Horizon", calcRsText(m, lang), "không gì thoát được", "nothing can escape"),
        s("Khoảng cách", "Distance", dShort, "tới Trái Đất", "from Earth"),
      ];
    }
    if (obj.type === "nebula") {
      const w = id === "M16" ? (en ? "70 ly" : "70 năm\u00A0AS") : (id === "M42" ? (en ? "24 ly" : "24 năm\u00A0AS") : "");
      return [
        s("Khoảng cách", "Distance", distTxt || "—", "trong Ngân Hà", "in the Milky Way"),
        s("Bề rộng", "Span", w || (en ? "Vast cloud" : "Đám mây rộng"), id === "M16" ? "cột bụi cao ~4–5\u00A0năm\u00A0AS" : "vùng khí đang sáng", id === "M16" ? "pillars ~4–5 ly tall" : "glowing ionized gas"),
        s("Độ sáng", "Brightness", Number.isFinite(obj.mag) ? `${cleanLocaleNum(obj.mag.toFixed(1), lang)}\u00A0mag` : (en ? "Faint" : "Mờ"), Number.isFinite(hor.alt) && hor.alt < 0 ? "đang dưới chân trời" : "cần ống nhòm/kính", Number.isFinite(hor.alt) && hor.alt < 0 ? "below horizon now" : "best with optics"),
      ];
    }
    if (obj.type === "galaxy") {
      const stars = id === "M31" ? (en ? "~1 trillion" : "~1 nghìn tỷ") : (id === "M87" ? (en ? "~1–2 trillion" : "~1–2 nghìn tỷ") : "");
      const span = id === "M31" ? (en ? "152,000 ly" : "152.000 năm\u00A0AS") : (id === "M87" ? (en ? "132,000 ly" : "132.000 năm\u00A0AS") : "");
      return [
        s("Khoảng cách", "Distance", distTxt || "—", id === "M31" ? "xa nhất mắt thường thấy" : "ngoài Ngân Hà", id === "M31" ? "farthest naked-eye" : "outside Milky Way"),
        s("Bề rộng", "Width", span || (en ? "Vast disk" : "Đĩa lớn"), id === "M31" ? "gấp ~1,5× Ngân Hà" : "thiên hà khổng lồ", id === "M31" ? "~1.5× Milky Way" : "giant galaxy"),
        s("Số sao", "Stars", stars || (en ? "Billions" : "Hàng tỷ"), "chứa vô số hành tinh", "countless worlds"),
      ];
    }
    if (obj.type === "constellation") {
      const count = Array.isArray(obj.lines)
        ? obj.lines.reduce((acc, ln) => acc + (Array.isArray(ln) && ln.length > 1 ? (Array.isArray(ln[0]) ? ln.length - 1 : 1) : 0), 0)
        : 0;
      const topStar = id === "Ori" ? "Rigel (0,1\u00A0mag)" : (en ? "88 IAU" : "Chuẩn IAU");
      return [
        s("Sao sáng nhất", "Brightest", topStar, id === "Ori" ? "xanh lam rất sáng" : "vùng sao quy ước", id === "Ori" ? "blue supergiant" : "official sky region"),
        s("Nét nối", "Lines", count ? String(count) : (en ? "Pattern" : "Hình sao"), "tập hợp sao khác độ xa", "stars at varying depths"),
        s("Độ cao", "Altitude", Number.isFinite(hor.alt) ? `${Math.round(hor.alt)}°` : "—", Number.isFinite(hor.alt) && hor.alt > 0 ? "đang trên bầu trời" : "đang dưới chân trời", Number.isFinite(hor.alt) && hor.alt > 0 ? "above horizon" : "below horizon"),
      ];
    }
    if (obj.type === "exoplanet") {
      const g = Number.isFinite(obj.gravityG) ? `${cleanLocaleNum(obj.gravityG.toFixed(2), lang)} g` : (ctx.ap && ctx.ap.gravity ? cleanLocaleNum(ctx.ap.gravity, lang) : "—");
      const rawPer = Number.isFinite(obj.periodDays)
        ? `${cleanLocaleNum(obj.periodDays.toFixed(1), lang)} ${en ? "days" : "ngày"}`
        : (ctx.ap && ctx.ap.dayOrbitVi ? stripEmoji(en ? ctx.ap.dayOrbitEn : ctx.ap.dayOrbitVi).split(/[•/]/)[0].trim() : "—");
      const extraCmp = id === "TRAPPIST_1e" ? (en ? "in 7 rocky-planet system" : "trong hệ 7 hành tinh") : (en ? "orbit around host star" : "một vòng quanh sao chủ");
      return [
        s("Khoảng cách", "Distance", distTxt || "—", "tới Trái Đất", "from Earth"),
        s("Trọng lực", "Gravity", g, "so với 1 g Trái Đất", "relative to Earth"),
        s("Một năm", "Year", rawPer, extraCmp, extraCmp),
      ];
    }
    // Stars (Betelgeuse, etc.)
    const temp = ctx.ap && ctx.ap.tempK ? cleanLocaleNum(ctx.ap.tempK.split("•")[0].trim(), lang) : "";
    const rad = id === "Betelgeuse" ? (en ? "~764× Sun" : "~764× Mặt Trời") : (ctx.ap && ctx.ap.massRad ? cleanLocaleNum(ctx.ap.massRad.split("•")[1] || "", lang).trim() : "");
    return [
      s("Nhiệt độ", "Surface temp", temp || "—", id === "Betelgeuse" ? "mát hơn nên đỏ" : "quyết định màu sao", id === "Betelgeuse" ? "cooler, so glows red" : "sets the star's color"),
      s("Khoảng cách", "Distance", distTxt || "—", id === "Betelgeuse" ? "ánh sáng mất 548 năm" : "ánh sáng đi tới ta", id === "Betelgeuse" ? "548 years by light" : "light travel time"),
      s("Bán kính", "Radius", rad || (Number.isFinite(obj.mag) ? `${cleanLocaleNum(obj.mag.toFixed(1), lang)}\u00A0mag` : "—"), id === "Betelgeuse" ? "~3,55 AU, qua vành đai đá" : "độ sáng biểu kiến", id === "Betelgeuse" ? "~3.55 AU, past asteroid belt" : "apparent brightness"),
    ];
  }

  function buildSubpages(obj, ctx, lang) {
    const en = lang === "en";
    const ap = ctx.ap || {};
    const id = obj.id || "";
    const pages = [];
    const kv = (k, v, note) => (!v || v === "—" || v === "--") ? null : { k, v: cleanLocaleNum(stripEmoji(v), lang), note: note ? cleanLocaleNum(stripEmoji(note), lang) : "" };

    // 1. Composition & Size
    const compRows = [];
    if (id === "Sun") {
      compRows.push(kv(en ? "Core composition" : "Lõi hiện tại", en ? "~34% H, ~64% He" : "~34% hydro, ~64% heli", en ? "Core fusion steadily converts hydrogen to helium (Standard Solar Model BS05)." : "Phản ứng nhiệt hạch tại lõi đã biến đổi hydro thành heli trong 4,6 tỷ năm."));
      compRows.push(kv(en ? "Surface composition" : "Bề mặt (quang cầu)", en ? "~73% H, ~25% He" : "~73% hydro, ~25% heli", en ? "By mass, with ~2% heavier elements." : "Tính theo khối lượng; khoảng 2% là nguyên tố nặng hơn."));
      compRows.push(kv(en ? "Core temperature" : "Nhiệt độ lõi", en ? "~15 million K" : "~15 triệu K"));
      compRows.push(kv(en ? "Mass" : "Khối lượng", "1,989 × 10³⁰ kg", en ? "99.86% of the Solar System's mass." : "Chiếm 99,86% khối lượng toàn Hệ Mặt Trời."));
      compRows.push(kv(en ? "Coronal rain" : "Mưa nhật hoa", en ? "Tens of thousands K" : "Vài chục nghìn K", en ? "Cooled condensed plasma falling along magnetic loops back to the surface." : "Plasma nguội dần ngưng tụ rơi dọc đường sức từ về bề mặt quang cầu."));
    } else {
      if (ap.massRad) {
        const parts = String(ap.massRad).split("•").map((x) => x.trim());
        compRows.push(kv(en ? "Mass" : "Khối lượng", parts[0]));
        if (parts[1]) compRows.push(kv(en ? "Radius" : "Bán kính", parts[1]));
      }
      if (ap.coreVi || ap.coreEn) compRows.push(kv(en ? "Internal structure" : "Cấu tạo bên trong", en ? ap.coreEn : ap.coreVi));
      if (ap.atmosphereVi || ap.atmosphereEn) compRows.push(kv(en ? "Atmosphere" : "Khí quyển", en ? ap.atmosphereEn : ap.atmosphereVi));
      if (ap.gravity && id !== "Earth" && id !== "Moon") compRows.push(kv(en ? "Surface gravity" : "Trọng lực bề mặt", ap.gravity));
    }
    const compFiltered = compRows.filter(Boolean).slice(0, 6);
    if (compFiltered.length) {
      pages.push({
        key: "structure",
        title: en ? "Structure & size" : "Cấu tạo & kích thước",
        rows: compFiltered,
        prose: stripEmoji(en ? (obj.descEn || obj.desc || "") : (obj.desc || "")),
      });
    }

    // 2. Orbit & System
    const orbRows = [];
    if (ap.dayOrbitVi || ap.dayOrbitEn) {
      orbRows.push(kv(en ? "Spin & orbit" : "Tự quay & quỹ đạo", en ? ap.dayOrbitEn : ap.dayOrbitVi));
    }
    if (Array.isArray(ap.satellites) && ap.satellites.length) {
      ap.satellites.slice(0, 5).forEach((sat) => {
        const nm = en ? (sat.nameEn || sat.name) : sat.name;
        const knd = en ? sat.kindEn : sat.kindVi;
        orbRows.push(kv(nm, sat.dist, knd));
      });
    }
    if (ctx.distTxt && id !== "Sun" && id !== "Moon" && obj.type !== "blackhole" && obj.type !== "nebula" && obj.type !== "galaxy" && obj.type !== "exoplanet") {
      orbRows.push(kv(en ? "Distance from Earth" : "Khoảng cách tới Trái Đất", ctx.distTxt));
    }
    if (ap.discoveredYear && ap.discovererVi) {
      orbRows.push(kv(en ? "Discovery" : "Ghi nhận", en ? `${ap.discoveredYear} — ${ap.discovererEn}` : `${ap.discoveredYear} — ${ap.discovererVi}`));
    }
    const orbFiltered = orbRows.filter(Boolean).slice(0, 6);
    if (orbFiltered.length) {
      pages.push({
        key: "system",
        title: en ? "Orbit & system" : "Quỹ đạo & hệ thống",
        rows: orbFiltered,
        prose: "",
      });
    }

    // 3. How to observe (Sun gets NO "Tonight" + full ISO 12312-2 safety warning!)
    const obs = ctx.bestInfo || {};
    const obsRows = [];
    if (id === "Sun") {
      obsRows.push(kv(en ? "Highest today" : "Trong ngày", obs.tonightTxt));
      obsRows.push(kv(en ? "When to view" : "Mùa quan sát", en ? "Year-round in clear skies" : "Quanh năm khi trời quang"));
      obsRows.push(kv(en ? "Position now" : "Vị trí hiện tại", Number.isFinite(ctx.hor.alt) ? `${en ? "Alt" : "Cao"} ${Math.round(ctx.hor.alt)}° · ${en ? "az" : "hướng"} ${Math.round(ctx.hor.az)}°` : ""));
    } else {
      obsRows.push(kv(en ? "Best tonight" : "Thời điểm đẹp", obs.tonightTxt));
      if (obs.seasonTxt) obsRows.push(kv(en ? "Best season" : "Mùa lý tưởng", obs.seasonTxt));
      if (obs.equip) obsRows.push(kv(en ? "Equipment" : "Thiết bị", obs.equip));
      if (obs.spots) obsRows.push(kv(en ? "Dark-sky spots" : "Nơi ngắm gợi ý", obs.spots));
    }
    const obsFiltered = obsRows.filter(Boolean).slice(0, 6);
    if (obsFiltered.length) {
      pages.push({
        key: "observe",
        title: en ? "How to observe" : "Cách quan sát",
        rows: obsFiltered,
        prose: "",
        warning: id === "Sun"
          ? (en
            ? "Safety warning: Never look directly at the Sun. Use certified ISO 12312-2 solar glasses. Binoculars and telescopes require a solar filter mounted on the front lens."
            : "Cảnh báo an toàn: Không nhìn trực tiếp vào Mặt Trời. Chỉ dùng kính lọc Mặt Trời đạt chuẩn ISO 12312-2; ống nhòm và kính thiên văn cần bộ lọc gắn phía trước ống kính.")
          : "",
      });
    }

    // 4. For physics lovers (Gamow, tunneling, Chandrasekhar, TOV, spectrum, RA/Dec — plain 1-sentence explanations!)
    const physRows = [];
    const qd = ctx.qd || null;
    if (qd && qd.gamow) {
      physRows.push(kv(en ? "Gamow peak" : "Đỉnh Gamow", cleanLocaleNum(stripEmoji(qd.gamow), lang), en ? "Optimal energy window where nuclei have enough speed and tunneling chance to fuse." : "Khoảng năng lượng tối ưu nơi hạt nhân vừa đủ nhanh vừa dễ xuyên hầm để hợp nhất."));
    } else if (id === "Sun") {
      physRows.push(kv(en ? "Gamow peak" : "Đỉnh Gamow", en ? "~5.9 keV (core thermal 1.35 keV)" : "~5,9 keV (nhiệt lõi 1,35 keV)", en ? "Sweet-spot energy where thermal protons tunnel and fuse via the pp-chain in the solar core." : "Vùng năng lượng tối ưu giúp proton đủ xác suất xuyên hầm và hợp nhất trong lõi Mặt Trời."));
    }
    if (id === "Sun" || obj.type === "star") {
      const chNote = id === "Sun"
        ? (en ? "Sun (1.00 M☉) stays well below this limit and will end as a white dwarf." : "Mặt Trời (1,00 M☉) nhẹ hơn ngưỡng này nên sẽ kết thúc là sao lùn trắng.")
        : (en ? "Maximum mass a white dwarf can support by electron degeneracy pressure before collapse." : "Khối lượng tối đa của sao lùn trắng trước khi áp suất suy biến electron sụp đổ.");
      physRows.push(kv(en ? "Quantum tunneling" : "Xuyên hầm lượng tử", en ? "Enables H fusion" : "Cho phép nhiệt hạch", en ? "Particles pass through the Coulomb barrier even below the classical energy threshold." : "Hạt nhân vượt rào thế điện dù năng lượng thấp hơn mức vật lý cổ điển đòi hỏi."));
      physRows.push(kv(en ? "Chandrasekhar limit" : "Giới hạn Chandrasekhar", en ? "1.44\u00A0M☉" : "1,44\u00A0M☉", chNote));
      physRows.push(kv(en ? "TOV limit" : "Giới hạn TOV", en ? "~2.1–2.3\u00A0M☉" : "~2,1–2,3\u00A0M☉", en ? "Approximate maximum mass a neutron star can hold before collapsing into a black hole." : "Khối lượng tối đa xấp xỉ của sao neutron trước khi sụp đổ thành hố đen."));
    } else if (obj.type === "blackhole") {
      physRows.push(kv(en ? "Chandrasekhar limit" : "Giới hạn Chandrasekhar", en ? "1.44\u00A0M☉" : "1,44\u00A0M☉", en ? "Max mass supported by electron degeneracy pressure in a white dwarf." : "Khối lượng tối đa sao lùn trắng giữ được nhờ áp suất electron."));
      physRows.push(kv(en ? "TOV limit" : "Giới hạn TOV", en ? "~2.1–2.3\u00A0M☉" : "~2,1–2,3\u00A0M☉", en ? "Beyond this mass, a collapsing core becomes a black hole." : "Vượt ngưỡng này, lõi sao sụp đổ hoàn toàn thành hố đen."));
    }
    if (ap.spectralClass && (id === "Sun" || obj.type === "star")) {
      physRows.push(kv(en ? "Spectral type" : "Quang phổ", ap.spectralClass, en ? "Classifies surface temperature and absorption lines in starlight." : "Phân loại ngôi sao theo nhiệt độ bề mặt và vạch hấp thụ ánh sáng."));
    }
    if (Number.isFinite(obj.ra) && Number.isFinite(obj.dec)) {
      const raH = cleanLocaleNum((obj.ra / 15).toFixed(2), lang);
      const decD = cleanLocaleNum(`${obj.dec >= 0 ? "+" : ""}${obj.dec.toFixed(1)}`, lang);
      physRows.push(kv("RA / Dec (J2000)", `${raH}h / ${decD}°`, en ? "Equatorial sky coordinates used by telescopes to point accurately." : "Tọa độ xích đạo thiên cầu chuẩn giúp kính thiên văn định vị chính xác."));
    }
    const physFiltered = physRows.filter(Boolean).slice(0, 6);
    if (physFiltered.length) {
      pages.push({
        key: "physics",
        title: en ? "For physics lovers" : "Dành cho người thích vật lý",
        rows: physFiltered,
        prose: "",
      });
    }

    return pages.slice(0, 4);
  }

  function ensureDom() {
    const sheet = global.document && global.document.getElementById("detail-sheet");
    if (!sheet) return null;
    if (ui.root && ui.root.parentNode === sheet) return ui.root;

    const root = global.document.createElement("div");
    root.id = "cc-root";
    root.dataset.page = "overview";

    const track = global.document.createElement("div");
    track.className = "cc-track";

    const overview = global.document.createElement("div");
    overview.id = "cc-overview";
    overview.className = "cc-pane";

    const subpage = global.document.createElement("div");
    subpage.id = "cc-subpage";
    subpage.className = "cc-pane";

    const subHead = global.document.createElement("div");
    subHead.className = "cc-sub-head";
    const backBtn = global.document.createElement("button");
    backBtn.type = "button";
    backBtn.id = "cc-btn-back";
    backBtn.className = "cc-back-btn";
    backBtn.addEventListener("click", () => goOverview());
    const subTitle = global.document.createElement("h4");
    subTitle.id = "cc-sub-title";
    subTitle.className = "cc-sub-title";
    subHead.append(backBtn, subTitle);

    const subBody = global.document.createElement("div");
    subBody.id = "cc-sub-body";
    subpage.append(subHead, subBody);

    track.append(overview, subpage);
    root.appendChild(track);
    sheet.appendChild(root);

    // Close overflow menu on outside click
    global.document.addEventListener("click", (e) => {
      if (ui.moreMenu && !ui.moreMenu.hidden && !ui.moreMenu.contains(e.target) && e.target !== ui.moreBtn) {
        ui.moreMenu.hidden = true;
        if (ui.moreBtn) ui.moreBtn.setAttribute("aria-expanded", "false");
      }
    });

    ui.root = root;
    ui.overview = overview;
    ui.subpage = subpage;
    ui.subTitle = subTitle;
    ui.subBody = subBody;
    return root;
  }

  function goOverview() {
    if (!ui.root) return false;
    const wasSub = ui.page === "sub";
    ui.page = "overview";
    ui.curSubKey = "";
    ui.root.dataset.page = "overview";
    if (ui.moreMenu) ui.moreMenu.hidden = true;
    return wasSub;
  }

  function openSubpage(key) {
    const p = ui.subPages.find((x) => x.key === key);
    if (!p || !ui.root) return;
    const en = ui.lastCtx && ui.lastCtx.lang === "en";
    const backBtn = global.document.getElementById("cc-btn-back");
    if (backBtn) backBtn.textContent = en ? "‹ Back" : "‹ Quay lại";
    ui.subTitle.textContent = p.title;
    ui.subBody.innerHTML = "";

    const list = global.document.createElement("div");
    list.className = "cc-kv-list";
    p.rows.forEach((r) => {
      const row = global.document.createElement("div");
      row.className = "cc-kv-row";
      const top = global.document.createElement("div");
      top.className = "cc-kv-top";
      const k = global.document.createElement("span");
      k.className = "cc-kv-k";
      k.textContent = r.k;
      const v = global.document.createElement("span");
      v.className = "cc-kv-v";
      v.textContent = r.v;
      top.append(k, v);
      row.appendChild(top);
      if (r.note) {
        const nt = global.document.createElement("p");
        nt.className = "cc-kv-note";
        nt.textContent = r.note;
        row.appendChild(nt);
      }
      list.appendChild(row);
    });
    ui.subBody.appendChild(list);

    if (p.prose) {
      const pr = global.document.createElement("p");
      pr.className = "cc-sub-prose";
      pr.textContent = p.prose;
      ui.subBody.appendChild(pr);
    }
    if (p.warning) {
      const wn = global.document.createElement("p");
      wn.className = "cc-warning";
      wn.textContent = p.warning;
      ui.subBody.appendChild(wn);
    }

    ui.subpage.scrollTop = 0;
    ui.page = "sub";
    ui.curSubKey = key;
    ui.root.dataset.page = "sub";
  }

  function clickLegacy(id) {
    const el = global.document.getElementById(id);
    if (el) el.click();
  }

  function isLegacyShown(id) {
    const el = global.document.getElementById(id);
    return !!(el && !el.classList.contains("hidden") && !el.hidden);
  }

  function render(obj, ctx) {
    const sheet = global.document && global.document.getElementById("detail-sheet");
    if (!sheet || !obj) return;
    ensureDom();
    if (!ui.root) return;

    const lang = (ctx && ctx.lang) || "vi";
    const en = lang === "en";
    ui.lastObj = obj;
    ui.lastCtx = ctx || {};
    sheet.classList.add("cc-active");

    // 1. Clean single-language title in #det-title
    const titleEl = global.document.getElementById("det-title");
    const cleanTitle = singleLangTitle(obj, lang);
    if (titleEl) {
      titleEl.textContent = cleanTitle;
      titleEl.title = cleanTitle;
    }

    // Build overview strictly in required order
    ui.overview.innerHTML = "";
    ui.page = "overview";
    ui.curSubKey = "";
    ui.root.dataset.page = "overview";

    // (1) Subtitle: true object type
    const typeLine = global.document.createElement("p");
    typeLine.className = "cc-type-line";
    typeLine.textContent = trueTypeLabel(obj, ctx.ap, lang);
    ui.overview.appendChild(typeLine);

    // (2) Actions: Du hành, Nghe, ⋯
    const actions = global.document.createElement("div");
    actions.className = "cc-actions";

    const canFly = isLegacyShown("det-btn-fly-mini") || isLegacyShown("det-btn-fly");
    const flyBtn = global.document.createElement("button");
    flyBtn.type = "button";
    flyBtn.id = "cc-btn-fly";
    flyBtn.className = "cc-act-btn cc-primary";
    flyBtn.textContent = en ? "Travel" : "Du hành";
    flyBtn.hidden = !canFly;
    flyBtn.addEventListener("click", () => clickLegacy(isLegacyShown("det-btn-fly-mini") ? "det-btn-fly-mini" : "det-btn-fly"));

    const canSound = isLegacyShown("det-btn-sound-mini");
    const sndLegacy = global.document.getElementById("det-btn-sound-mini");
    const sndBtn = global.document.createElement("button");
    sndBtn.type = "button";
    sndBtn.id = "cc-btn-sound";
    sndBtn.className = "cc-act-btn cc-secondary";
    const syncSnd = () => {
      const playing = !!(sndLegacy && sndLegacy.classList.contains("is-playing"));
      sndBtn.setAttribute("aria-pressed", playing ? "true" : "false");
      sndBtn.textContent = playing ? (en ? "Stop" : "Dừng") : (en ? "Listen" : "Nghe");
    };
    syncSnd();
    sndBtn.hidden = !canSound;
    sndBtn.addEventListener("click", () => {
      clickLegacy("det-btn-sound-mini");
      setTimeout(syncSnd, 40);
    });

    const moreBtn = global.document.createElement("button");
    moreBtn.type = "button";
    moreBtn.id = "cc-btn-more";
    moreBtn.className = "cc-act-btn cc-more";
    moreBtn.textContent = "⋯";
    moreBtn.setAttribute("aria-label", en ? "More actions" : "Thêm tùy chọn");
    moreBtn.setAttribute("aria-haspopup", "menu");
    moreBtn.setAttribute("aria-expanded", "false");

    const moreMenu = global.document.createElement("div");
    moreMenu.id = "cc-more-menu";
    moreMenu.className = "cc-more-menu";
    moreMenu.setAttribute("role", "menu");
    moreMenu.hidden = true;

    const addItem = (id, label, show) => {
      if (!show) return;
      const b = global.document.createElement("button");
      b.type = "button";
      b.className = "cc-menu-item";
      b.setAttribute("role", "menuitem");
      b.textContent = label;
      b.addEventListener("click", () => {
        moreMenu.hidden = true;
        moreBtn.setAttribute("aria-expanded", "false");
        clickLegacy(id);
      });
      moreMenu.appendChild(b);
    };
    addItem("det-btn-story", en ? "Tell a story" : "Kể chuyện", isLegacyShown("det-btn-story"));
    addItem("det-btn-follow", en ? "Walk toward it" : "Đi theo hướng này", isLegacyShown("det-btn-follow"));
    addItem("det-btn-whatif", en ? `Try with ${cleanTitle}` : `Thử với ${cleanTitle}`, isLegacyShown("det-btn-whatif"));
    addItem("det-btn-lock", en ? "Lock on sky" : "Khóa trên bầu trời", isLegacyShown("det-btn-lock"));
    addItem("det-btn-map", en ? "View on cosmic map" : "Xem trên bản đồ", isLegacyShown("det-btn-map"));
    addItem("det-btn-orbit", en ? "Inspect in 3D" : "Soi 3D", isLegacyShown("det-btn-orbit"));
    addItem("det-btn-equations", en ? "Equations & models" : "Công thức & mô hình", isLegacyShown("det-btn-equations"));

    moreBtn.hidden = moreMenu.children.length === 0;
    moreBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = moreMenu.hidden;
      moreMenu.hidden = !willOpen;
      moreBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    ui.moreMenu = moreMenu;
    ui.moreBtn = moreBtn;
    actions.append(flyBtn, sndBtn, moreBtn, moreMenu);
    ui.overview.appendChild(actions);

    // (3) One intro sentence (<= 20 words)
    const intro = global.document.createElement("p");
    intro.className = "cc-intro";
    intro.textContent = buildIntro(obj, lang);
    ui.overview.appendChild(intro);

    // (4) Exactly 3 most important stats with intuitive comparisons
    const stats = buildThreeStats(obj, ctx, lang);
    const statsWrap = global.document.createElement("div");
    statsWrap.className = "cc-stats";
    stats.forEach((st) => {
      const col = global.document.createElement("div");
      col.className = "cc-stat";
      const lbl = global.document.createElement("span");
      lbl.className = "cc-stat-lbl";
      lbl.textContent = st.label;
      const val = global.document.createElement("span");
      val.className = "cc-stat-val";
      val.textContent = st.value;
      const cmp = global.document.createElement("span");
      cmp.className = "cc-stat-cmp";
      cmp.textContent = st.cmp;
      col.append(lbl, val, cmp);
      statsWrap.appendChild(col);
    });
    ui.overview.appendChild(statsWrap);

    // (5) One lifecycle bar (stars with data only, no ticking seconds)
    const hasStarLife = (obj.id === "Sun" || obj.type === "star") && ctx.ap && Number.isFinite(ctx.ap.ageYears) && Number.isFinite(ctx.ap.totalLifeYears);
    if (hasStarLife) {
      const pct = Math.min(99, Math.max(1, (ctx.ap.ageYears / Math.max(1, ctx.ap.totalLifeYears)) * 100));
      const remTxt = typeof ctx.calmRemaining === "string" && ctx.calmRemaining ? ctx.calmRemaining : "";
      const lifeBtn = global.document.createElement("button");
      lifeBtn.type = "button";
      lifeBtn.className = "cc-life-btn";
      const row = global.document.createElement("div");
      row.className = "cc-life-row";
      const lLbl = global.document.createElement("span");
      lLbl.className = "cc-life-lbl";
      lLbl.textContent = en ? "Star lifecycle ›" : "Vòng đời ngôi sao ›";
      const lRem = global.document.createElement("span");
      lRem.className = "cc-life-rem";
      lRem.textContent = remTxt;
      row.append(lLbl, lRem);
      const track = global.document.createElement("div");
      track.className = "cc-life-track";
      const fill = global.document.createElement("div");
      fill.className = "cc-life-fill";
      fill.style.width = `${pct.toFixed(1)}%`;
      track.appendChild(fill);
      lifeBtn.append(row, track);
      lifeBtn.addEventListener("click", () => clickLegacy("det-btn-life"));
      ui.overview.appendChild(lifeBtn);
    }

    // (6) Up to 4 chevron navigation rows
    ui.subPages = buildSubpages(obj, ctx, lang);
    if (ui.subPages.length) {
      const nav = global.document.createElement("div");
      nav.className = "cc-nav-list";
      ui.subPages.forEach((p) => {
        const btn = global.document.createElement("button");
        btn.type = "button";
        btn.className = "cc-nav-row";
        btn.dataset.ccPage = p.key;
        const t = global.document.createElement("span");
        t.textContent = p.title;
        const ch = global.document.createElement("span");
        ch.className = "cc-nav-chev";
        ch.textContent = "›";
        ch.setAttribute("aria-hidden", "true");
        btn.append(t, ch);
        btn.addEventListener("click", () => openSubpage(p.key));
        nav.appendChild(btn);
      });
      ui.overview.appendChild(nav);
    }

    ui.overview.scrollTop = 0;
  }

  function handleBackOrEsc() {
    if (ui.moreMenu && !ui.moreMenu.hidden) {
      ui.moreMenu.hidden = true;
      if (ui.moreBtn) ui.moreBtn.setAttribute("aria-expanded", "false");
      return true;
    }
    if (ui.page === "sub") {
      goOverview();
      return true;
    }
    return false;
  }

  const api = {
    render,
    goOverview,
    openSubpage,
    handleBackOrEsc,
    isSubpageOpen: () => ui.page === "sub",
    singleLangTitle,
    trueTypeLabel,
    buildIntro,
    buildThreeStats,
    buildSubpages,
    cleanLocaleNum,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyCalmCard = api;
})(typeof window !== "undefined" ? window : globalThis);
