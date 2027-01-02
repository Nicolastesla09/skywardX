/* SKY-264: Radar HUD around orbit3d objects, type-accurate coords destination resolver,
   readable VI/EN cosmic number formatting, and collapsible 2-column #detail-sheet profile.
   All physics values are NASA JPL / IAU / EHT published figures; missing values are omitted (never "—", never invented). */
(function (global) {
  "use strict";

  const G_SI = 6.67430e-11;
  const M_SUN_KG = 1.98847e30;
  const C_MS = 2.99792458e8;

  /* ---------- 1. Destination Type Resolver (fixes Perseus Cluster rendered as star) ---------- */
  function resolveCoordsObjType(input) {
    if (!input) return "waypoint";
    const kind = String(input.kind || "").toLowerCase();
    const type = String(input.objType || input.type || "").toLowerCase();
    if (kind === "cluster" || kind === "supercluster" || kind === "basin" || type === "galaxy_cluster" || type === "supercluster") {
      return "galaxy_cluster";
    }
    if (kind === "galaxy" || kind === "spiral" || kind === "dwarf" || kind === "elliptical" || type === "galaxy") {
      return "galaxy";
    }
    if (kind === "nebula" || type === "nebula") return "nebula";
    if (type === "cluster") return "cluster";
    if (kind === "blackhole" || type === "blackhole") return "blackhole";
    if (type === "planet" || type === "moon" || type === "exoplanet") return type;
    if (kind === "star" || type === "star") return "star";
    return "waypoint";
  }

  function isEmptyCoordsDest(ck) {
    if (!ck) return true;
    const ra = ck.destRa, dec = ck.destDec;
    if (ra === null || ra === undefined || ra === "" || dec === null || dec === undefined || dec === "") return true;
    return !Number.isFinite(Number(ra)) || !Number.isFinite(Number(dec));
  }

  function buildCoordsDestObj(ck, lang) {
    const en = lang === "en";
    if (isEmptyCoordsDest(ck)) {
      const lbl = (ck && ck.destLabel || "").trim() || (en ? "Empty coordinates" : "Tọa độ trống");
      return {
        id: lbl,
        vi: lbl,
        en: lbl,
        type: "waypoint",
        emptyCoords: true,
        ra: null,
        dec: null,
        mag: null,
        bv: null,
        color: "#7AD4FF",
        dist: "",
        distLy: 0,
        desc: en ? "No coordinates supplied." : "Chưa nhập tọa độ điểm đến.",
      };
    }
    const ra = ((Number(ck.destRa) % 360) + 360) % 360;
    const dec = Math.max(-89.9, Math.min(89.9, Number(ck.destDec)));
    const dDist = Math.max(0.0001, Number(ck.destDistLy) || 10);
    const resolvedType = resolveCoordsObjType({ kind: ck.destKind, objType: ck.destObjType });
    const rawLabel = (ck.destLabel || "").trim();
    const isPerseus = /^perseus$/i.test(ck.destId || "") || /perseus cluster|anh tiên/i.test(rawLabel) && /cluster|cụm|đám/i.test(rawLabel);
    const displayVi = isPerseus ? "Cụm thiên hà Anh Tiên" : (rawLabel || `RA ${Math.round(ra)}° Dec ${Math.round(dec)}°`);
    const displayEn = isPerseus ? "Perseus Galaxy Cluster" : (rawLabel || `RA ${Math.round(ra)}° Dec ${Math.round(dec)}°`);
    const realMag = (ck.destMag != null && ck.destMag !== "" && Number.isFinite(Number(ck.destMag))) ? Number(ck.destMag) : null;
    const distTxt = formatHumanDistance(dDist, lang);
    const typeLabelVi = {
      galaxy_cluster: "Cụm thiên hà",
      galaxy: "Thiên hà",
      nebula: "Tinh vân",
      cluster: "Cụm sao",
      blackhole: "Hố đen",
      star: "Ngôi sao",
      waypoint: "Điểm tọa độ",
    }[resolvedType] || "Điểm tọa độ";
    const typeLabelEn = {
      galaxy_cluster: "Galaxy cluster",
      galaxy: "Galaxy",
      nebula: "Nebula",
      cluster: "Star cluster",
      blackhole: "Black hole",
      star: "Star",
      waypoint: "Coordinate waypoint",
    }[resolvedType] || "Coordinate waypoint";

    return {
      id: ck.destId || (en ? displayEn : displayVi),
      vi: displayVi,
      en: displayEn,
      type: resolvedType,
      ra,
      dec,
      mag: realMag,
      bv: resolvedType === "star" && Number.isFinite(Number(ck.destBv)) ? Number(ck.destBv) : null,
      color: resolvedType === "galaxy_cluster" ? "#BFD9FF" : (resolvedType === "galaxy" ? "#EED7A2" : "#7AD4FF"),
      dist: distTxt,
      distLy: dDist,
      galaxyCount: Number.isFinite(ck.destGalaxyCount) ? ck.destGalaxyCount : (isPerseus ? 1000 : null),
      desc: en
        ? `${typeLabelEn} at RA ${ra.toFixed(1)}°, Dec ${dec.toFixed(1)}° (${distTxt} from Earth).`
        : `${typeLabelVi} tại RA ${ra.toFixed(1)}°, Dec ${dec.toFixed(1)}° (cách Trái Đất ${distTxt}).`,
    };
  }

  /* ---------- 2. Readable Number Formatting (no "240,00M năm", no "Look-back Time" in VI) ---------- */
  function fmtNum(n, digits, lang) {
    if (!Number.isFinite(n)) return "";
    const s = n.toFixed(digits);
    const [i, f] = s.split(".");
    const iFmt = Number(i).toLocaleString(lang === "en" ? "en-US" : "vi-VN");
    if (f == null || digits === 0) return iFmt;
    return iFmt + (lang === "en" ? "." : ",") + f;
  }

  function formatHumanYears(yrs, lang) {
    const en = lang === "en";
    if (!Number.isFinite(yrs) || yrs <= 0) return "";
    if (yrs < 1) {
      const hours = yrs * 365.25 * 24;
      if (hours < 1) {
        const mins = Math.max(1, Math.round(hours * 60));
        return en ? `${mins} min` : `${mins} phút`;
      }
      if (hours < 24) {
        const hrs = Math.max(1, Math.round(hours));
        return en ? `${hrs} ${hrs === 1 ? "hour" : "hours"}` : `${hrs} giờ`;
      }
      const days = Math.max(1, Math.round(yrs * 365.25));
      return en ? `${days} ${days === 1 ? "day" : "days"}` : `${days} ngày`;
    }
    if (yrs >= 1e9) {
      const v = yrs / 1e9;
      const d = v >= 100 ? 0 : (v >= 10 ? 1 : 2);
      return `${fmtNum(v, d, lang).replace(/[,.]0+$/, "")} ${en ? "billion yr" : "tỷ năm"}`;
    }
    if (yrs >= 1e6) {
      const v = yrs / 1e6;
      const d = v >= 100 ? 0 : (v >= 10 ? 1 : 2);
      return `${fmtNum(v, d, lang).replace(/[,.]0+$/, "")} ${en ? "million yr" : "triệu năm"}`;
    }
    if (yrs >= 100) return `${Math.round(yrs).toLocaleString(en ? "en-US" : "vi-VN")} ${en ? "yr" : "năm"}`;
    return `${fmtNum(yrs, 1, lang).replace(/[,.]0$/, "")} ${en ? "yr" : "năm"}`;
  }

  function formatHumanDistance(ly, lang) {
    const en = lang === "en";
    if (!Number.isFinite(ly) || ly <= 0) return "";
    if (ly < 0.000001) {
      const km = Math.round(ly * 9.461e12);
      return `${km.toLocaleString(en ? "en-US" : "vi-VN")} km`;
    }
    if (ly < 0.01) {
      const au = ly * 63241.077;
      return `${fmtNum(au, 2, lang)} AU`;
    }
    if (ly >= 1e9) {
      const v = ly / 1e9;
      const d = v >= 100 ? 0 : (v >= 10 ? 1 : 2);
      return `${fmtNum(v, d, lang).replace(/[,.]0+$/, "")} ${en ? "billion ly" : "tỷ năm ánh sáng"}`;
    }
    if (ly >= 1e6) {
      const v = ly / 1e6;
      const d = v >= 100 ? 0 : (v >= 10 ? 1 : 2);
      return `${fmtNum(v, d, lang).replace(/[,.]0+$/, "")} ${en ? "million ly" : "triệu năm ánh sáng"}`;
    }
    if (ly >= 100) return `${Math.round(ly).toLocaleString(en ? "en-US" : "vi-VN")} ${en ? "ly" : "năm ánh sáng"}`;
    return `${fmtNum(ly, 2, lang)} ${en ? "ly" : "năm ánh sáng"}`;
  }

  function formatHumanTravelTimes(ly, lang) {
    const en = lang === "en";
    if (!Number.isFinite(ly) || ly <= 0) return "";
    let atC;
    if (ly < 0.001) {
      const mins = ly * 525960;
      if (mins < 2) atC = `${Math.max(1, Math.round(mins * 60))} ${en ? "sec" : "giây"}`;
      else if (mins < 120) atC = `${Math.round(mins)} ${en ? "min" : "phút"}`;
      else atC = `${fmtNum(mins / 60, 1, lang)} ${en ? "hr" : "giờ"}`;
    } else {
      atC = formatHumanYears(ly, lang);
    }
    const vStr = formatHumanYears(ly * 17635, lang);
    return `1c: ${atC} • Voyager: ${vStr}`;
  }

  /* ---------- 3. Verified Scientific Facts Database for Radar HUD ---------- */
  // Sources: NASA Planetary Fact Sheet, IAU, EHT Collaboration (2019/2022), ESA/Hubble/Chandra.
  const BODY_FACTS = {
    Earth: {
      cat: "planet",
      rotVi: "23 giờ 56 phút", rotEn: "23 h 56 min",
      rotNoteVi: "Một vòng tự quay quanh trục, tạo nên chu kỳ ngày đêm trên Trái Đất.",
      rotNoteEn: "One full axial spin, setting the length of Earth's sidereal day.",
      massVi: "1,00 M⊕", massEn: "1.00 M⊕",
      massNoteVi: "5,97×10²⁴ kg — chuẩn để so sánh khối lượng của mọi hành tinh đất đá khác.",
      massNoteEn: "5.97×10²⁴ kg — baseline mass used to compare all rocky planets.",
      gravVi: "9,81 m/s²", gravEn: "9.81 m/s²",
      gravNoteVi: "Chuẩn 1g: trọng lượng bạn đứng trên mặt đất hàng ngày.",
      gravNoteEn: "Reference 1g surface gravity felt on Earth every day.",
      escVi: "11,2 km/s", escEn: "11.2 km/s",
      escNoteVi: "Nhanh gấp ~33 lần tốc độ âm thanh — đủ để tên lửa rời khỏi Trái Đất.",
      escNoteEn: "About 33× the speed of sound — needed to leave Earth's pull.",
      distEarthVi: "1,00 AU", distEarthEn: "1.00 AU",
      distEarthNoteVi: "149,6 triệu km — đơn vị thiên văn (1 AU), ánh sáng mất 8 phút 20 giây.",
      distEarthNoteEn: "149.6 million km — 1 Astronomical Unit (8 min 20 sec light time).",
      spdVi: "29,8 km/s", spdEn: "29.8 km/s",
      spdNoteVi: "Trái Đất lao quanh Mặt Trời ở 107.000 km/giờ mỗi ngày.",
      spdNoteEn: "Earth races around the Sun at ~107,000 km/h.",
    },
    Venus: {
      cat: "planet",
      rotVi: "243 ngày (ngược)", rotEn: "243 d (retro)",
      rotNoteVi: "Quay ngược chiều và cực chậm: một ngày dài hơn cả một năm Sao Kim (225 ngày).",
      rotNoteEn: "Spins backward so slowly that a day lasts longer than its 225-day year.",
      massVi: "0,815 M⊕", massEn: "0.815 M⊕",
      massNoteVi: "Nặng bằng khoảng 4/5 Trái Đất — hành tinh giống Trái Đất nhất về cỡ.",
      massNoteEn: "About four-fifths of Earth's mass — our closest twin in size.",
      gravVi: "8,87 m/s²", gravEn: "8.87 m/s²",
      gravNoteVi: "Bằng ~90% trọng lực Trái Đất: người 60 kg nặng ~54 kg ở đây.",
      gravNoteEn: "About 90% of Earth's gravity: a 60 kg person feels ~54 kg.",
      escVi: "10,4 km/s", escEn: "10.4 km/s",
      escNoteVi: "Gần bằng Trái Đất nên rời khỏi Sao Kim cũng tốn lực đẩy tương đương.",
      escNoteEn: "Almost identical to Earth's escape speed.",
      distEarthVi: "0,28–1,72 AU", distEarthEn: "0.28–1.72 AU",
      distEarthNoteVi: "Lúc gần nhất cách 41 triệu km — hành tinh tiến sát Trái Đất nhất.",
      distEarthNoteEn: "At closest approach (~41 million km), Venus is our nearest planet.",
      spdVi: "35,0 km/s", spdEn: "35.0 km/s",
      spdNoteVi: "Nhanh hơn Trái Đất vì quay gần Mặt Trời hơn.",
      spdNoteEn: "Faster than Earth because it orbits closer to the Sun.",
    },
    Moon: {
      cat: "moon",
      rotVi: "27,3 ngày", rotEn: "27.3 days",
      rotNoteVi: "Khoá thuỷ triều với Trái Đất nên luôn quay đúng một mặt về phía ta.",
      rotNoteEn: "Tidally locked to Earth, always showing the same familiar face.",
      massVi: "0,0123 M⊕", massEn: "0.0123 M⊕",
      massNoteVi: "Phải gom ~81 Mặt Trăng mới nặng bằng một Trái Đất.",
      massNoteEn: "It takes about 81 Moons to equal the mass of Earth.",
      gravVi: "1,62 m/s²", gravEn: "1.62 m/s²",
      gravNoteVi: "Chỉ bằng 1/6 Trái Đất — bạn có thể nhảy cao gấp ~6 lần.",
      gravNoteEn: "Just one-sixth of Earth's gravity — you could jump ~6× higher.",
      escVi: "2,38 km/s", escEn: "2.38 km/s",
      escNoteVi: "Chỉ bằng 1/5 Trái Đất nên tàu Apollo rời Mặt Trăng khá dễ.",
      escNoteEn: "About one-fifth of Earth's, making Apollo launches far easier.",
      distEarthVi: "384.400 km", distEarthEn: "384,400 km",
      distEarthNoteVi: "Ánh sáng mất 1,3 giây; máy bay dân dụng bay mất khoảng 17 ngày.",
      distEarthNoteEn: "Light takes 1.3 seconds; an airliner would fly ~17 days.",
      spdVi: "1,02 km/s", spdEn: "1.02 km/s",
      spdNoteVi: "Quay quanh Trái Đất ở ~3.680 km/giờ.",
      spdNoteEn: "Orbits Earth at ~3,680 km/h.",
    },
    Mercury: {
      cat: "planet",
      rotVi: "58,6 ngày", rotEn: "58.6 days",
      massVi: "0,055 M⊕", massEn: "0.055 M⊕",
      gravVi: "3,70 m/s²", gravEn: "3.70 m/s²",
      gravNoteVi: "Bằng 38% Trái Đất — tương đương trọng lực Sao Hoả.",
      gravNoteEn: "38% of Earth's gravity — almost identical to Mars.",
      escVi: "4,25 km/s", escEn: "4.25 km/s",
      distEarthVi: "0,52–1,48 AU", distEarthEn: "0.52–1.48 AU",
      spdVi: "47,4 km/s", spdEn: "47.4 km/s",
      spdNoteVi: "Hành tinh chạy nhanh nhất Hệ Mặt Trời.",
      spdNoteEn: "The fastest-orbiting planet in the Solar System.",
    },
    Mars: {
      cat: "planet",
      rotVi: "24 giờ 37 phút", rotEn: "24 h 37 min",
      rotNoteVi: "Một ngày (sol) trên Sao Hoả dài hơn Trái Đất đúng 37 phút.",
      rotNoteEn: "A Martian sol is just 37 minutes longer than an Earth day.",
      massVi: "0,107 M⊕", massEn: "0.107 M⊕",
      gravVi: "3,72 m/s²", gravEn: "3.72 m/s²",
      gravNoteVi: "Bằng 38% Trái Đất: người 60 kg cảm giác chỉ ~23 kg.",
      gravNoteEn: "38% of Earth's gravity: a 60 kg person feels ~23 kg.",
      escVi: "5,03 km/s", escEn: "5.03 km/s",
      distEarthVi: "0,37–2,68 AU", distEarthEn: "0.37–2.68 AU",
      spdVi: "24,1 km/s", spdEn: "24.1 km/s",
    },
    Jupiter: {
      cat: "planet",
      rotVi: "9 giờ 55 phút", rotEn: "9 h 55 min",
      rotNoteVi: "Tự quay nhanh nhất Hệ Mặt Trời dù là hành tinh lớn nhất.",
      rotNoteEn: "Fastest-spinning planet despite being the largest.",
      massVi: "317,8 M⊕", massEn: "317.8 M⊕",
      massNoteVi: "Nặng gấp hơn 2,5 lần tất cả các hành tinh khác cộng lại.",
      massNoteEn: "Over 2.5× more massive than all other planets combined.",
      gravVi: "24,8 m/s²", gravEn: "24.8 m/s²",
      escVi: "59,5 km/s", escEn: "59.5 km/s",
      distEarthVi: "3,9–6,5 AU", distEarthEn: "3.9–6.5 AU",
      spdVi: "13,1 km/s", spdEn: "13.1 km/s",
    },
    Saturn: {
      cat: "planet",
      rotVi: "10 giờ 39 phút", rotEn: "10 h 39 min",
      rotNoteVi: "Quay cực nhanh khiến bầu xích đạo Sao Thổ phình dẹt rõ rệt.",
      rotNoteEn: "Rapid spin visibly flattens Saturn's poles and bulges its equator.",
      massVi: "95,2 M⊕", massEn: "95.2 M⊕",
      gravVi: "10,4 m/s²", gravEn: "10.4 m/s²",
      escVi: "35,5 km/s", escEn: "35.5 km/s",
      distEarthVi: "8,0–11,1 AU", distEarthEn: "8.0–11.1 AU",
      spdVi: "9,68 km/s", spdEn: "9.68 km/s",
    },
    Uranus: {
      cat: "planet",
      rotVi: "17 giờ 14 phút (ngược)", rotEn: "17 h 14 min (retro)",
      massVi: "14,5 M⊕", massEn: "14.5 M⊕",
      gravVi: "8,87 m/s²", gravEn: "8.87 m/s²",
      escVi: "21,3 km/s", escEn: "21.3 km/s",
      distEarthVi: "17,2–21,1 AU", distEarthEn: "17.2–21.1 AU",
      spdVi: "6,80 km/s", spdEn: "6.80 km/s",
    },
    Neptune: {
      cat: "planet",
      rotVi: "16 giờ 6 phút", rotEn: "16 h 6 min",
      massVi: "17,1 M⊕", massEn: "17.1 M⊕",
      gravVi: "11,2 m/s²", gravEn: "11.2 m/s²",
      escVi: "23,5 km/s", escEn: "23.5 km/s",
      distEarthVi: "28,8–31,3 AU", distEarthEn: "28.8–31.3 AU",
      spdVi: "5,43 km/s", spdEn: "5.43 km/s",
    },
    Pluto: {
      cat: "planet",
      rotVi: "6,4 ngày (ngược)", rotEn: "6.4 d (retro)",
      massVi: "0,0022 M⊕", massEn: "0.0022 M⊕",
      gravVi: "0,62 m/s²", gravEn: "0.62 m/s²",
      gravNoteVi: "Chỉ bằng 6% Trái Đất — một cú bước mạnh đủ bật lên như bay.",
      gravNoteEn: "Just 6% of Earth's gravity — a brisk step feels like floating.",
      escVi: "1,21 km/s", escEn: "1.21 km/s",
      distEarthVi: "28,7–50,3 AU", distEarthEn: "28.7–50.3 AU",
      spdVi: "4,67 km/s", spdEn: "4.67 km/s",
    },
    Sun: {
      cat: "star",
      tempVi: "5.772 K", tempEn: "5,772 K",
      tempNoteVi: "Nhiệt độ bề mặt quang cầu; lõi bên trong nóng tới ~15 triệu K.",
      tempNoteEn: "Photosphere temperature; the core burns at ~15 million K.",
      radVi: "1,00 R☉ (696.340 km)", radEn: "1.00 R☉ (696,340 km)",
      radNoteVi: "Bằng ~109 lần bán kính Trái Đất — chứa vừa 1,3 triệu Trái Đất.",
      radNoteEn: "109× Earth's radius — big enough to hold 1.3 million Earths.",
      massVi: "1,00 M☉", massEn: "1.00 M☉",
      massNoteVi: "Chiếm 99,86% tổng khối lượng toàn bộ Hệ Mặt Trời.",
      massNoteEn: "Holds 99.86% of the entire Solar System's mass.",
      lumVi: "1,00 L☉", lumEn: "1.00 L☉",
      lumNoteVi: "Chuẩn độ sáng của thiên văn học (~3,83×10²⁶ W).",
      lumNoteEn: "Astronomy's baseline luminosity (~3.83×10²⁶ W).",
      distVi: "1,00 AU (8 phút ánh sáng)", distEn: "1.00 AU (8 light-min)",
    },
    Betelgeuse: {
      cat: "star",
      tempVi: "≈ 3.600 K", tempEn: "≈ 3,600 K",
      tempNoteVi: "Mát hơn Mặt Trời nhiều nên tỏa ánh sáng cam đỏ rực rỡ.",
      tempNoteEn: "Much cooler than the Sun, giving it a deep orange-red glow.",
      radVi: "≈ 764 R☉", radEn: "≈ 764 R☉",
      radNoteVi: "Đặt vào tâm Hệ Mặt Trời sẽ nuốt trọn Sao Thủy, Sao Kim, Trái Đất và Sao Hoả.",
      radNoteEn: "Placed at the Sun's spot, it would engulf Mercury through Mars.",
      massVi: "≈ 16,5–19 M☉", massEn: "≈ 16.5–19 M☉",
      massNoteVi: "Sao siêu khổng lồ đỏ đang ở cuối đời, có thể nổ siêu tân tinh trong 100.000 năm tới.",
      massNoteEn: "A late-stage red supergiant expected to go supernova within ~100,000 yr.",
      lumVi: "≈ 126.000 L☉", lumEn: "≈ 126,000 L☉",
      lumNoteVi: "Sáng hơn Mặt Trời hơn một trăm nghìn lần.",
      lumNoteEn: "More than a hundred thousand times brighter than the Sun.",
      distVi: "≈ 548 năm ánh sáng", distEn: "≈ 548 ly",
      distNoteVi: "Ánh sáng ta thấy đêm nay đã lên đường từ thời cuối thế kỷ 15.",
      distNoteEn: "Tonight's starlight left Betelgeuse around the late 15th century.",
    },
    M16: {
      cat: "nebula",
      widthVi: "≈ 70 × 55 năm ánh sáng", widthEn: "≈ 70 × 55 ly",
      widthNoteVi: "Riêng cột bụi lớn nhất ở Cột Sáng Tạo đã cao gần 4–5 năm ánh sáng.",
      widthNoteEn: "The tallest pillar inside the Pillars of Creation spans ~4–5 ly.",
      distVi: "≈ 6.500 năm ánh sáng", distEn: "≈ 6,500 ly",
      distNoteVi: "Nằm trong nhánh Nhân Mã–Thuyền Để của Ngân Hà.",
      distNoteEn: "Lies in the Sagittarius–Carina spiral arm of the Milky Way.",
      kindVi: "Tinh vân phát xạ", kindEn: "Emission nebula",
      kindNoteVi: "Vùng H II: khí hydro bị bức xạ từ cụm sao trẻ NGC 6611 đốt nóng và phát sáng.",
      kindNoteEn: "H II region: hydrogen gas energized and sculpted by young stars in NGC 6611.",
    },
    M42: {
      cat: "nebula",
      widthVi: "≈ 24 năm ánh sáng", widthEn: "≈ 24 ly",
      widthNoteVi: "Phần lõi nhìn rõ bằng mắt thường và kính nghiệp dư rộng khoảng 24 năm ánh sáng.",
      widthNoteEn: "The bright core visible in small telescopes spans roughly 24 light-years.",
      distVi: "≈ 1.344 năm ánh sáng", distEn: "≈ 1,344 ly",
      distNoteVi: "Vùng sinh sao gần Trái Đất nhất có thể nhìn rõ bằng mắt thường.",
      distNoteEn: "The closest major star-forming region visible to the naked eye.",
      kindVi: "Tinh vân phát xạ", kindEn: "Emission nebula",
      kindNoteVi: "Vùng H II: khí hydro bị các sao trẻ trong cụm Trapezium làm phát sáng.",
      kindNoteEn: "H II region: hydrogen gas illuminated by young stars in the Trapezium cluster.",
    },
    M31: {
      cat: "galaxy",
      widthVi: "≈ 152.000 năm ánh sáng", widthEn: "≈ 152,000 ly",
      widthNoteVi: "Rộng gần gấp 1,5 lần Dải Ngân Hà của chúng ta.",
      widthNoteEn: "Roughly 1.5× wider across than our own Milky Way.",
      distVi: "≈ 2,54 triệu năm ánh sáng", distEn: "≈ 2.54 million ly",
      distNoteVi: "Vật thể xa nhất mắt thường thấy được trên trời tối.",
      distNoteEn: "The farthest object visible to the naked eye under dark skies.",
      countVi: "≈ 1 nghìn tỷ sao", countEn: "≈ 1 trillion stars",
      countNoteVi: "Gấp khoảng 2–4 lần số ngôi sao trong Ngân Hà.",
      countNoteEn: "Roughly 2–4× as many stars as the Milky Way.",
    },
    M87: {
      cat: "galaxy",
      widthVi: "≈ 132.000 năm ánh sáng", widthEn: "≈ 132,000 ly",
      distVi: "≈ 53,5 triệu năm ánh sáng", distEn: "≈ 53.5 million ly",
      countVi: "≈ 1–2 nghìn tỷ sao", countEn: "≈ 1–2 trillion stars",
    },
    Perseus: {
      cat: "galaxy",
      widthVi: "≈ 11 triệu năm ánh sáng", widthEn: "≈ 11 million ly",
      widthNoteVi: "Một trong những cấu trúc lớn nhất trong vũ trụ lân cận.",
      widthNoteEn: "One of the most massive objects in the nearby universe.",
      distVi: "≈ 240 triệu năm ánh sáng", distEn: "≈ 240 million ly",
      distNoteVi: "Ánh sáng rời cụm này khi khủng long mới bắt đầu xuất hiện trên Trái Đất.",
      distNoteEn: "Its light left around the dawn of the dinosaurs on Earth.",
      countVi: "≈ 1.000+ thiên hà", countEn: "≈ 1,000+ galaxies",
      countNoteVi: "Chìm trong quầng khí X nóng hàng chục triệu độ.",
      countNoteEn: "Embedded inside X-ray gas heated to tens of millions of degrees.",
    },
  };

  function calcRsKm(massSun) {
    if (!Number.isFinite(massSun) || massSun <= 0) return NaN;
    return (2 * G_SI * (massSun * M_SUN_KG)) / (C_MS * C_MS) / 1000;
  }

  function formatRs(massSun, lang) {
    const en = lang === "en";
    const km = calcRsKm(massSun);
    if (!Number.isFinite(km)) return "";
    if (km >= 1e9) return `≈ ${fmtNum(km / 1e9, 1, lang)} ${en ? "billion km" : "tỷ km"}`;
    if (km >= 1e6) return `≈ ${fmtNum(km / 1e6, 1, lang)} ${en ? "million km" : "triệu km"}`;
    if (km >= 1000) return `≈ ${Math.round(km).toLocaleString(en ? "en-US" : "vi-VN")} km`;
    return `≈ ${fmtNum(km, 1, lang)} km`;
  }

  function buildRadarMetrics(obj, lang) {
    if (!obj) return [];
    const en = lang === "en";
    const id = obj.id || "";
    const out = [];
    const push = (key, labelVi, labelEn, val, note) => {
      if (!val || val === "--" || val === "—") return;
      out.push({ key, label: en ? labelEn : labelVi, value: String(val), note: note || "" });
    };

    // Black holes (computed from verified massSun)
    if (obj.type === "blackhole" || (obj.bh && Number.isFinite(obj.bh.massSun))) {
      const mSun = obj.bh && obj.bh.massSun;
      const rawNote = en ? (obj.massNoteEn || "") : (obj.massNoteVi || "");
      const compactMass = rawNote.replace(/\s*\([^)]*\)\s*/g, "").trim() || (mSun ? `${mSun.toExponential(1)} M☉` : "");
      const srcMatch = /\(([^)]+)\)/.exec(rawNote);
      const srcTxt = srcMatch ? ` (${srcMatch[1]})` : "";
      push("mass", "Khối lượng", "Mass", compactMass, en ? `Measured from orbiting stars or EHT imaging${srcTxt}.` : `Đo từ quỹ đạo sao quay quanh hoặc ảnh EHT${srcTxt}.`);
      if (Number.isFinite(mSun)) {
        const rsTxt = formatRs(mSun, lang);
        const rsKm = calcRsKm(mSun);
        const note = rsKm > 1e8
          ? (en ? "Wider than the orbit of Pluto across its shadow!" : "Lớn hơn cả quỹ đạo nhiều hành tinh trong Hệ Mặt Trời.")
          : rsKm > 1e6
            ? (en ? "About a fifth of Mercury's distance from the Sun." : "Gần bằng 1/5 khoảng cách từ Mặt Trời tới Sao Thủy.")
            : (en ? "Smaller than a single major city on Earth." : "Nhỏ gọn hơn cả một thành phố lớn trên Trái Đất.");
        push("rs", "Chân trời", "Event horizon", rsTxt, note);
      }
      const dTxt = Number.isFinite(obj.distLy) ? formatHumanDistance(obj.distLy, lang) : (obj.dist || "");
      push("dist", "Khoảng cách", "Distance", dTxt, en ? "Distance from Earth to this black hole." : "Khoảng cách từ Trái Đất tới hố đen này.");
      return out;
    }

    // Perseus or named curated bodies
    const f = BODY_FACTS[id] || (/perseus/i.test(id) || /anh tiên/i.test(obj.vi || "") && /cụm|đám/i.test(obj.vi || "") ? BODY_FACTS.Perseus : null);
    if (f) {
      if (f.cat === "planet" || f.cat === "moon") {
        push("rot", "Tự quay", "Rotation", en ? f.rotEn : f.rotVi, en ? f.rotNoteEn : f.rotNoteVi);
        push("mass", "Khối lượng", "Mass", en ? f.massEn : f.massVi, en ? f.massNoteEn : f.massNoteVi);
        push("grav", "Trọng lực", "Gravity", en ? f.gravEn : f.gravVi, en ? f.gravNoteEn : f.gravNoteVi);
        push("esc", "Thoát ly", "Escape vel.", en ? f.escEn : f.escVi, en ? f.escNoteEn : f.escNoteVi);
        push("distEarth", id === "Earth" ? "Cách Mặt Trời" : "Khoảng cách TĐ", id === "Earth" ? "From Sun" : "From Earth", en ? f.distEarthEn : f.distEarthVi, en ? f.distEarthNoteEn : f.distEarthNoteVi);
        push("spd", "Tốc độ quỹ đạo", "Orbit speed", en ? f.spdEn : f.spdVi, en ? f.spdNoteEn : f.spdNoteVi);
      } else if (f.cat === "star") {
        push("temp", "Nhiệt độ", "Temp", en ? f.tempEn : f.tempVi, en ? f.tempNoteEn : f.tempNoteVi);
        push("rad", "Bán kính", "Radius", en ? f.radEn : f.radVi, en ? f.radNoteEn : f.radNoteVi);
        push("mass", "Khối lượng", "Mass", en ? f.massEn : f.massVi, en ? f.massNoteEn : f.massNoteVi);
        push("lum", "Độ sáng", "Luminosity", en ? f.lumEn : f.lumVi, en ? f.lumNoteEn : f.lumNoteVi);
        push("dist", "Khoảng cách", "Distance", en ? f.distEn : f.distVi, en ? f.distNoteEn : f.distNoteVi);
      } else if (f.cat === "nebula") {
        // SKY-276: Type, Distance, Span
        push("kind", "Loại", "Type", en ? f.kindEn : f.kindVi, en ? f.kindNoteEn : f.kindNoteVi);
        push("dist", "Khoảng cách", "Distance", en ? f.distEn : f.distVi, en ? f.distNoteEn : f.distNoteVi);
        push("width", "Bề rộng", "Span", en ? f.widthEn : f.widthVi, en ? f.widthNoteEn : f.widthNoteVi);
      } else if (f.cat === "galaxy") {
        // SKY-276: Distance, Span, Stars/Galaxies
        push("dist", "Khoảng cách", "Distance", en ? f.distEn : f.distVi, en ? f.distNoteEn : f.distNoteVi);
        push("width", "Bề rộng", "Span", en ? f.widthEn : f.widthVi, en ? f.widthNoteEn : f.widthNoteVi);
        push("count", id === "Perseus" ? "Số thiên hà" : "Số sao", id === "Perseus" ? "Galaxies" : "Stars", en ? f.countEn : f.countVi, en ? f.countNoteEn : f.countNoteVi);
      }
      return out;
    }

    // Fallback: only strictly real attributes present on the object itself (never fabricate)
    if (obj.type === "nebula") {
      push("dist", "Khoảng cách", "Distance", Number.isFinite(obj.distLy) ? formatHumanDistance(obj.distLy, lang) : "", "");
      push("kind", "Loại", "Type", en ? "Nebula" : "Tinh vân", "");
    } else if (obj.type === "galaxy" || obj.type === "galaxy_cluster") {
      push("dist", "Khoảng cách", "Distance", Number.isFinite(obj.distLy) ? formatHumanDistance(obj.distLy, lang) : "", "");
      if (Number.isFinite(obj.galaxyCount)) {
        push("count", "Số thiên hà", "Galaxies", `≈ ${obj.galaxyCount.toLocaleString(en ? "en-US" : "vi-VN")}`, "");
      }
    } else if (obj.type === "star") {
      if (Number.isFinite(obj.tempK)) push("temp", "Nhiệt độ", "Temp", `${Math.round(obj.tempK).toLocaleString(en ? "en-US" : "vi-VN")} K`, "");
      if (Number.isFinite(obj.distLy)) push("dist", "Khoảng cách", "Distance", formatHumanDistance(obj.distLy, lang), "");
    } else if (obj.type === "exoplanet" || obj.type === "planet") {
      if (Number.isFinite(obj.gravityG)) push("grav", "Trọng lực", "Gravity", `${fmtNum(obj.gravityG * 9.81, 2, lang)} m/s²`, "");
      if (Number.isFinite(obj.periodDays)) push("period", "Chu kỳ QĐ", "Orbit period", `${fmtNum(obj.periodDays, 1, lang)} ${en ? "days" : "ngày"}`, "");
      if (Number.isFinite(obj.distLy)) push("dist", "Cách T.Đất", "From Earth", formatHumanDistance(obj.distLy, lang), "");
    }
    return out;
  }

  /* ---------- 4. DOM Radar Ring Controller (SKY-267: unified across orbit3d, cockpit3d arrived, system3d; single #btn-immersive toggle) ---------- */
  const state = {
    root: null,
    svg: null,
    calloutsWrap: null,
    explainEl: null,
    explainTxt: null,
    activeKey: "",
    lastTargetId: "",
    lastLang: "",
    metrics: [],
    rafId: 0,
    hooks: null,
    detailEnhanced: false,
  };

  function svgEl(tag, attrs) {
    const el = global.document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function ensureDom() {
    if (state.root || !global.document) return state.root;
    const stage = global.document.getElementById("sky-stage");
    if (!stage) return null;
    const root = global.document.createElement("div");
    root.id = "radar-hud";
    root.hidden = true;
    root.setAttribute("role", "region");
    root.setAttribute("aria-label", "Radar telemetry");

    const svg = svgEl("svg", { class: "rh-svg", "aria-hidden": "true" });
    const calloutsWrap = global.document.createElement("div");
    calloutsWrap.className = "rh-callouts";

    const explainEl = global.document.createElement("div");
    explainEl.id = "rh-explain";
    explainEl.className = "rh-explain";
    explainEl.hidden = true;
    explainEl.setAttribute("role", "status");
    explainEl.setAttribute("aria-live", "polite");
    const explainTxt = global.document.createElement("span");
    const explainClose = global.document.createElement("button");
    explainClose.type = "button";
    explainClose.className = "rh-explain-close";
    explainClose.textContent = "✕";
    explainClose.setAttribute("aria-label", "Close");
    explainClose.addEventListener("click", (e) => {
      e.stopPropagation();
      setActiveMetric("");
    });
    explainEl.append(explainTxt, explainClose);

    root.append(svg, calloutsWrap, explainEl);
    stage.appendChild(root);

    state.root = root;
    state.svg = svg;
    state.calloutsWrap = calloutsWrap;
    state.explainEl = explainEl;
    state.explainTxt = explainTxt;
    return root;
  }

  function setActiveMetric(key) {
    state.activeKey = state.activeKey === key ? "" : key;
    if (!state.calloutsWrap || !state.explainEl) return;
    const btns = state.calloutsWrap.querySelectorAll(".rh-callout");
    btns.forEach((b) => b.setAttribute("aria-expanded", b.dataset.key === state.activeKey ? "true" : "false"));
    const m = state.metrics.find((x) => x.key === state.activeKey);
    if (global.document.body) global.document.body.classList.toggle("rh-explain-open", !!(m && m.note));
    if (m && m.note) {
      state.explainTxt.innerHTML = "";
      const st = global.document.createElement("strong");
      st.textContent = `${m.label}: ${m.value}`;
      const sp = global.document.createElement("span");
      sp.textContent = " — " + m.note;
      state.explainTxt.append(st, sp);
      state.explainEl.hidden = false;
    } else {
      state.explainEl.hidden = true;
    }
  }

  /* SKY-276: Single source of truth deciding HUD presentation style across orbit3d, cockpit3d, system3d */
  const DWARF_PLANET_IDS = new Set(["Pluto", "Ceres", "Eris", "Haumea", "Makemake"]);
  const RING_TYPES = new Set(["planet", "moon", "exoplanet", "dwarf", "dwarf_planet"]);
  const QUIET_TYPES = new Set(["nebula", "galaxy", "galaxy_cluster", "cluster", "star", "blackhole"]);
  function resolveHudStyle(obj, metricCount) {
    if (!obj) return "none";
    const n = metricCount === undefined ? buildRadarMetrics(obj, "vi").length : Number(metricCount);
    if (!(n > 0)) return "none";
    const id = String(obj.id || "");
    const t = String(obj.type || "").toLowerCase();
    // Sun historically carries type:"planet" in Solar System catalog -> always "quiet"!
    if (id === "Sun") return "quiet";
    const isDwarf = DWARF_PLANET_IDS.has(id) || /dwarf/i.test(String(obj.subtype || ""));
    if (isDwarf || RING_TYPES.has(t)) return "ring";
    if (QUIET_TYPES.has(t) || (obj.bh && Number.isFinite(obj.bh.massSun))) return "quiet";
    // Asteroid, comet, spacecraft, meteor, constellation, observatory, waypoint, event, region, unknown -> none
    return "none";
  }

  /* ---------- SKY-273 / SKY-276: Pooled SVG & DOM rim-lock state (planets/moons/exoplanets/dwarf ONLY) ---------- */
  const BODY_DIAM_LABELS = {
    Mercury: ["4.879 km", "4,879 km"],
    Venus: ["12.104 km", "12,104 km"],
    Earth: ["12.742 km", "12,742 km"],
    Moon: ["3.474 km", "3,474 km"],
    Mars: ["6.779 km", "6,779 km"],
    Jupiter: ["139.820 km", "139,820 km"],
    Saturn: ["116.460 km", "116,460 km"],
    Uranus: ["50.724 km", "50,724 km"],
    Neptune: ["49.244 km", "49,244 km"],
    Pluto: ["2.377 km", "2,377 km"],
  };
  const rimPool = {
    built: false,
    ringOuter: null,
    ringArc: null,
    ticks: [],
    leaders: [],
    anchorRings: [],
    anchorDots: [],
    scaleEl: null,
    scaleBar: null,
    scaleTxt: null,
    sizes: [],
    safe: { left: 16, right: 1350, top: 68, bottom: 680 },
    vis: false,
    lastFrameMs: 0,
    ro: null,
    cw: 0,
    ch: 0,
    lastVbW: 0,
    lastVbH: 0,
    labelSpecsBuf: [],
    shellEl: null,
    detEl: null,
    sysCardEl: null,
    speedEl: null,
  };

  function ensureRimPool() {
    if (rimPool.built || !state.svg || !state.root) return;
    rimPool.built = true;
    rimPool.ringOuter = svgEl("circle", { class: "rh-ring-outer" });
    rimPool.ringArc = svgEl("circle", { class: "rh-ring-arc" });
    state.svg.append(rimPool.ringOuter, rimPool.ringArc);
    for (let deg = 0; deg < 360; deg += 15) {
      const major = deg % 90 === 0;
      const ln = svgEl("line", { class: major ? "rh-ring-tick-major" : "rh-ring-tick" });
      ln._deg = deg; ln._major = major;
      rimPool.ticks.push(ln);
      state.svg.appendChild(ln);
    }
    for (let i = 0; i < 6; i++) {
      const pl = svgEl("polyline", { class: "rh-leader" });
      const ar = svgEl("circle", { class: "rh-anchor-ring", r: "4.5" });
      const ad = svgEl("circle", { class: "rh-leader-dot", r: "2.3" });
      rimPool.leaders.push(pl);
      rimPool.anchorRings.push(ar);
      rimPool.anchorDots.push(ad);
      state.svg.append(pl, ar, ad);
    }
    const sc = global.document.createElement("div");
    sc.className = "rh-scale-bar";
    sc.hidden = true;
    const line = global.document.createElement("div");
    line.className = "rh-scale-line";
    const txt = global.document.createElement("span");
    txt.className = "rh-scale-txt";
    sc.append(line, txt);
    state.root.appendChild(sc);
    rimPool.scaleEl = sc; rimPool.scaleBar = line; rimPool.scaleTxt = txt;
  }

  function updateSafeBounds() {
    const stage = global.document.getElementById("sky-stage");
    if (!stage) return;
    const cw = stage.clientWidth || global.innerWidth || 1366;
    const ch = stage.clientHeight || global.innerHeight || 768;
    rimPool.cw = cw; rimPool.ch = ch;
    const portrait = cw <= 520;
    const shortLand = cw > ch && ch <= 480;
    const left = portrait ? 10 : (shortLand ? 12 : 18);
    const right = cw - ((!portrait && !shortLand && cw >= 640) ? 132 : (portrait ? 10 : 12));
    // Portrait clears right-side Galactic/Tools button stack; bottom clears Speed pill + bottom bar!
    const top = portrait ? 186 : (shortLand ? 48 : 66);
    const bottom = ch - (portrait ? 196 : (shortLand ? 78 : 108));
    rimPool.safe = { left, right, top, bottom };
  }

  function measureCalloutSizes() {
    if (!state.calloutsWrap) return;
    const btns = state.calloutsWrap.children;
    rimPool.sizes = [];
    for (let i = 0; i < btns.length; i++) {
      const b = btns[i];
      rimPool.sizes.push({ w: Math.max(96, b.offsetWidth || 124), h: Math.max(38, b.offsetHeight || 42) });
    }
  }

  function buildCallouts(obj, lang, hudStyle) {
    const isShortLand = global.innerHeight <= 400 && global.innerWidth > global.innerHeight;
    const isPortrait = global.innerWidth <= 520;
    const maxItems = hudStyle === "quiet" ? 3 : ((isShortLand || isPortrait) ? 4 : 6);
    state.metrics = buildRadarMetrics(obj, lang).slice(0, maxItems);
    state.calloutsWrap.innerHTML = "";
    state.metrics.forEach((m) => {
      const btn = global.document.createElement("button");
      btn.type = "button";
      btn.className = hudStyle === "quiet" ? "rh-callout rh-quiet" : "rh-callout rh-minimal";
      btn.dataset.key = m.key;
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-label", `${m.label}: ${m.value}${m.note ? ". " + m.note : ""}`);
      const lbl = global.document.createElement("span");
      lbl.className = "rh-callout-lbl";
      lbl.textContent = m.label;
      const val = global.document.createElement("span");
      val.className = "rh-callout-val";
      // Keep compound unit "năm ánh sáng" together so portrait phones never orphan "ánh sáng"
      val.textContent = hudStyle === "quiet" ? String(m.value || "").replace(/năm ánh sáng/g, "năm\u00A0ánh\u00A0sáng") : m.value;
      if (hudStyle === "quiet") {
        btn.append(lbl, val);
      } else {
        const rule = global.document.createElement("span");
        rule.className = "rh-callout-rule";
        rule.setAttribute("aria-hidden", "true");
        btn.append(lbl, rule, val);
      }
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        setActiveMetric(m.key);
      });
      state.calloutsWrap.appendChild(btn);
    });
    if (state.activeKey) setActiveMetric("");
    measureCalloutSizes();
  }

  function hideSvgAndScale() {
    if (state.svg) state.svg.style.display = "none";
    if (rimPool.scaleEl) {
      rimPool.scaleEl.hidden = true;
      if (rimPool.scaleTxt && rimPool.scaleTxt.textContent) rimPool.scaleTxt.textContent = "";
    }
  }

  function renderFrame() {
    if (!state.hooks || !state.root) return;
    const t0 = (global.performance && performance.now) ? performance.now() : 0;
    ensureRimPool();
    const doc = global.document;
    const shell = rimPool.shellEl || (rimPool.shellEl = doc.getElementById("phone-shell"));
    const detEl = rimPool.detEl || (rimPool.detEl = doc.getElementById("detail-sheet"));
    const sysCardEl = rimPool.sysCardEl || (rimPool.sysCardEl = doc.getElementById("sys-card"));
    const immersive = !!(shell && shell.classList.contains("immersive"));
    const detOpen = !!(detEl && !detEl.classList.contains("hidden"));
    const sysCardOpen = !!(sysCardEl && !sysCardEl.hidden && !sysCardEl.classList.contains("hidden"));
    const portrait = (rimPool.cw || global.innerWidth || 0) <= 520;
    const active = !immersive && state.hooks.isActive();

    if (doc.body && doc.body.classList.contains("rh-detail-open") !== (detOpen && !immersive)) {
      doc.body.classList.toggle("rh-detail-open", detOpen && !immersive);
    }
    if (!active || (portrait && (detOpen || sysCardOpen))) {
      state.root.hidden = true;
      state.lastTargetId = "";
      rimPool.vis = false;
      if (global.document.body) global.document.body.classList.remove("rh-explain-open");
      if (immersive && state.activeKey) setActiveMetric("");
      return;
    }
    const obj = state.hooks.getTarget();
    const lang = state.hooks.getLang();
    const en = lang === "en";
    if (!obj) { state.root.hidden = true; hideSvgAndScale(); return; }

    // SKY-276: Decide ring / quiet / none from ONE shared rule BEFORE showing anything!
    const allMetrics = buildRadarMetrics(obj, lang);
    const hudStyle = resolveHudStyle(obj, allMetrics.length);
    state.root.dataset.hudStyle = hudStyle;
    if (hudStyle === "none") {
      state.root.hidden = true;
      state.lastTargetId = "";
      rimPool.vis = false;
      hideSvgAndScale();
      return;
    }

    if (!rimPool.cw || !rimPool.ch) updateSafeBounds();
    const cw = rimPool.cw || global.innerWidth || 1366;
    const ch = rimPool.ch || global.innerHeight || 768;

    // REAL projected screen center & radius from 3D engine (SAME camera matrix just rendered!)
    const proj = typeof state.hooks.getProjection === "function" ? state.hooks.getProjection() : null;
    if (proj && proj.visible === false) { state.root.hidden = true; hideSvgAndScale(); return; }
    let cx = cw * 0.5, cy = ch * 0.5, objR;
    let camD = 5.0;
    if (proj && Number.isFinite(proj.cx) && Number.isFinite(proj.cy) && Number.isFinite(proj.objR)) {
      cx = proj.cx; cy = proj.cy; objR = Math.max(0, proj.objR);
      if (Number.isFinite(proj.D)) camD = proj.D;
    } else {
      const dist = Math.max(1.001, Number(state.hooks.getOrbitDist()) || 3.2);
      const extent = Number(state.hooks.getExtent()) || 1.0;
      const fovRad = 46 * Math.PI / 180;
      const focalPx = (ch * 0.5) / Math.tan(fovRad * 0.5);
      camD = dist / Math.max(0.01, extent);
      const sinA = Math.min(0.999, extent / Math.max(extent + 0.002, dist));
      objR = Math.tan(Math.asin(sinA)) * focalPx;
    }

    const RL = global.SkyRimLayout;
    const visInfo = RL ? RL.updateRimVis(rimPool.vis, objR, camD) : { visible: objR >= 16, alpha: objR >= 16 ? 1 : 0 };
    rimPool.vis = visInfo.visible;
    if (!visInfo.visible) { state.root.hidden = true; hideSvgAndScale(); return; }

    // Smooth fade out for "quiet" when object fills the viewport (gentle multi-step dissolve, no jump/flip!)
    let finalAlpha = visInfo.alpha;
    if (hudStyle === "quiet") {
      const refDim = portrait ? Math.max(1, ch) : Math.max(1, Math.min(cw, ch));
      const fillRatio = objR / refDim;
      const zoomFade = RL ? (1 - RL.smoothstep(portrait ? 0.28 : 0.26, portrait ? 0.45 : 0.56, fillRatio)) : (fillRatio > 0.52 ? 0 : 1);
      finalAlpha *= zoomFade;
      if (finalAlpha < 0.02) { state.root.hidden = true; hideSvgAndScale(); return; }
    }

    const wasHidden = state.root.hidden;
    state.root.hidden = false;
    state.root.style.opacity = finalAlpha.toFixed(3);
    state.root.setAttribute("aria-label", en ? `Info for ${state.hooks.getTitle(obj)}` : `Thông số của ${state.hooks.getTitle(obj)}`);

    const sig = `${obj.id}:${lang}:${hudStyle}:${(ch <= 400 && cw > ch) ? "s" : (portrait ? "c" : "d")}`;
    if (sig !== state.lastTargetId || wasHidden) {
      state.lastTargetId = sig;
      buildCallouts(obj, lang, hudStyle);
    }

    // SKY-276 QUIET MODE: zero ring, zero ticks, zero anchor dots, zero scale bar — pure serene typography!
    if (hudStyle === "quiet") {
      hideSvgAndScale();
      const btns = state.calloutsWrap.children;
      if (portrait) {
        // Horizontal single row neatly below the object, clear of bottom controls
        state.calloutsWrap.classList.add("rh-quiet-row");
        const rowY = Math.min(rimPool.safe.bottom - 52, Math.max(ch * 0.67, ch * 0.5 + Math.min(objR, ch * 0.16) + 38));
        state.calloutsWrap.style.transform = `translate3d(0, ${rowY.toFixed(1)}px, 0)`;
        for (let i = 0; i < btns.length; i++) btns[i].style.transform = "none";
      } else {
        // Static serene side column in open negative space (left side for SgrA* to avoid white Doppler flare!)
        state.calloutsWrap.classList.remove("rh-quiet-row");
        state.calloutsWrap.style.transform = "none";
        const isLeftQuiet = obj.id === "SgrA";
        let maxW = 196;
        for (let i = 0; i < btns.length; i++) maxW = Math.max(maxW, (rimPool.sizes[i]?.w || 0) + 12);
        const colW = Math.min(248, maxW);
        const shortLand = ch <= 420 && cw > ch;
        const gapPx = shortLand ? 8 : 14;
        const colX = isLeftQuiet
          ? rimPool.safe.left + 14
          : Math.max(rimPool.safe.left, rimPool.safe.right - colW - 8);
        let totalH = 0;
        for (let i = 0; i < btns.length; i++) totalH += (rimPool.sizes[i]?.h || 44) + (i > 0 ? gapPx : 0);
        // On short landscape phones (e.g. 844x390), convert #btn-rail-more / dock rects into #sky-stage space
        const doc = global.document;
        const stageRect = state.root ? state.root.getBoundingClientRect() : null;
        const sTop = stageRect ? stageRect.top : 0;
        const dockEl = shortLand ? (doc && (doc.getElementById("orbit-controls") || doc.getElementById("ck-controls"))) : null;
        const dockRect = (dockEl && !dockEl.classList.contains("hidden") && dockEl.offsetHeight > 0) ? dockEl.getBoundingClientRect() : null;
        const toolsEl = shortLand ? (doc && doc.getElementById("btn-rail-more")) : null;
        const toolsRect = (toolsEl && toolsEl.offsetHeight > 0) ? toolsEl.getBoundingClientRect() : null;
        const minTop = shortLand ? Math.max(rimPool.safe.top + 8, toolsRect ? (toolsRect.bottom - sTop) + 8 : 50) : rimPool.safe.top + 10;
        const maxBot = shortLand ? Math.min(rimPool.safe.bottom, dockRect ? (dockRect.top - sTop) - 10 : ch - 110) : rimPool.safe.bottom - 10;
        const bandMid = (minTop + maxBot) * 0.5;
        let curY = Math.max(minTop, Math.min(maxBot - totalH, bandMid - totalH * 0.5));
        for (let i = 0; i < btns.length; i++) {
          const btn = btns[i];
          btn.style.transform = `translate3d(${colX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
          curY += (rimPool.sizes[i]?.h || 44) + gapPx;
        }
      }
      if (global.performance && performance.now) rimPool.lastFrameMs = +(performance.now() - t0).toFixed(3);
      return;
    }

    // RING MODE (planet, moon, exoplanet, dwarf planet) — keep SKY-273 pixel-identical!
    state.calloutsWrap.classList.remove("rh-quiet-row");
    state.calloutsWrap.style.transform = "none";
    if (state.svg) state.svg.style.display = "";

    // NO maxRingR clamping! Ring hugs exact projected body rim + 9px at EVERY zoom level!
    const ringR = objR + 9;
    if (rimPool.lastVbW !== cw || rimPool.lastVbH !== ch) {
      rimPool.lastVbW = cw; rimPool.lastVbH = ch;
      state.svg.setAttribute("viewBox", `0 0 ${cw} ${ch}`);
    }
    const ringClearR = (proj && Number.isFinite(proj.ringOuterR) && proj.ringOuterR > ringR) ? proj.ringOuterR : 0;
    rimPool.ringOuter.setAttribute("cx", cx.toFixed(1));
    rimPool.ringOuter.setAttribute("cy", cy.toFixed(1));
    rimPool.ringOuter.setAttribute("r", (ringR + 6).toFixed(1));
    rimPool.ringArc.setAttribute("cx", cx.toFixed(1));
    rimPool.ringArc.setAttribute("cy", cy.toFixed(1));
    rimPool.ringArc.setAttribute("r", ringR.toFixed(1));
    for (let i = 0; i < rimPool.ticks.length; i++) {
      const ln = rimPool.ticks[i];
      const a = ln._deg * Math.PI / 180;
      const r0 = ringR + (ln._major ? -4 : 1);
      const r1 = ringR + (ln._major ? 8 : 5);
      ln.setAttribute("x1", (cx + Math.cos(a) * r0).toFixed(1));
      ln.setAttribute("y1", (cy + Math.sin(a) * r0).toFixed(1));
      ln.setAttribute("x2", (cx + Math.cos(a) * r1).toFixed(1));
      ln.setAttribute("y2", (cy + Math.sin(a) * r1).toFixed(1));
    }

    // Pure continuous branch-free label layout (ZERO zoomedIn discontinuity, ZERO per-frame allocations!)
    const n = state.metrics.length;
    const btns = state.calloutsWrap.children;
    const labelSpecs = rimPool.labelSpecsBuf;
    labelSpecs.length = n;
    for (let i = 0; i < n; i++) labelSpecs[i] = rimPool.sizes[i] || { w: 124, h: 42 };
    const placed = RL
      ? RL.layoutAll({ cx, cy, R: objR, safe: rimPool.safe, labels: labelSpecs, portrait, ringClearR })
      : [];

    for (let i = 0; i < 6; i++) {
      const has = i < n && i < btns.length && i < placed.length;
      const pl = rimPool.leaders[i], ar = rimPool.anchorRings[i], ad = rimPool.anchorDots[i];
      if (!has) {
        pl.setAttribute("opacity", "0");
        ar.setAttribute("opacity", "0");
        ad.setAttribute("opacity", "0");
        continue;
      }
      const p = placed[i], btn = btns[i];
      const overBright = (portrait && ringR > cw * 0.44) || (obj.id === "SgrA" && p.side > 0);
      if (btn._overB !== overBright) { btn._overB = overBright; btn.classList.toggle("rh-over-bright", overBright); }
      const isLeft = !portrait && p.side < 0;
      if (btn._isL !== isLeft) { btn._isL = isLeft; btn.classList.toggle("rh-side-left", isLeft); }
      btn.style.transform = `translate3d(${p.lx.toFixed(1)}px, ${p.ly.toFixed(1)}px, 0)`;

      const ex = portrait ? p.innerX : (p.side < 0 ? p.lx + p.w : p.lx);
      const ey = portrait ? (p.side < 0 ? p.ly + p.h : p.ly) : p.midY;
      // Subtle backing opacity when crossing Saturn's rings so horizontal leaders stay refined
      const ringDim = (!portrait && ringClearR > 0 && Math.abs(p.ay - cy) < objR * 0.35) ? 0.45 : 1.0;
      pl.setAttribute("points", `${p.ax.toFixed(1)},${p.ay.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`);
      pl.setAttribute("opacity", (p.leaderAlpha * p.anchorAlpha * ringDim).toFixed(2));
      ar.setAttribute("cx", p.ax.toFixed(1));
      ar.setAttribute("cy", p.ay.toFixed(1));
      ar.setAttribute("opacity", p.anchorAlpha.toFixed(2));
      ad.setAttribute("cx", p.ax.toFixed(1));
      ad.setAttribute("cy", p.ay.toFixed(1));
      ad.setAttribute("opacity", p.anchorAlpha.toFixed(2));
    }

    // Diameter scale bar right under body — fades smoothly as it approaches bottom controls!
    const diamInfo = BODY_DIAM_LABELS[obj.id];
    const barW = objR * 2;
    const barY = cy + objR + 22;
    const barLimit = (rimPool.ch || 768) - (portrait ? 180 : 96);
    const barBotFade = RL ? (1 - RL.smoothstep(barLimit - 34, barLimit, barY)) : 1;
    const fitsBar = !!(diamInfo && barW >= 48 && barW <= cw * 0.88 && barBotFade > 0.04 && barY > rimPool.safe.top + 16);
    rimPool.scaleEl.hidden = !fitsBar;
    if (fitsBar) {
      rimPool.scaleEl.style.opacity = barBotFade.toFixed(2);
      rimPool.scaleEl.style.width = `${barW.toFixed(1)}px`;
      rimPool.scaleEl.style.transform = `translate3d(${(cx - objR).toFixed(1)}px, ${barY.toFixed(1)}px, 0)`;
      const nextTxt = `${state.hooks.getTitle(obj)} · Ø ${diamInfo[en ? 1 : 0]}`;
      if (rimPool.scaleTxt.textContent !== nextTxt) rimPool.scaleTxt.textContent = nextTxt;
    } else if (rimPool.scaleTxt.textContent) {
      rimPool.scaleTxt.textContent = "";
    }

    if (global.performance && performance.now) {
      rimPool.lastFrameMs = +(performance.now() - t0).toFixed(3);
    }
  }

  // Called synchronously RIGHT AFTER renderer.render() in orbit3d, cockpit3d, system3d!
  function syncNow() {
    renderFrame();
  }

  function attach(hooks) {
    state.hooks = hooks;
    if (!ensureDom()) return;
    ensureRimPool();
    updateSafeBounds();
    const stage = global.document.getElementById("sky-stage");
    if (stage && typeof global.ResizeObserver === "function") {
      rimPool.ro = new global.ResizeObserver(() => { updateSafeBounds(); measureCalloutSizes(); renderFrame(); });
      rimPool.ro.observe(stage);
    }
    if (global.document.fonts && global.document.fonts.ready) {
      global.document.fonts.ready.then(() => { measureCalloutSizes(); renderFrame(); });
    }
    global.addEventListener("resize", () => { updateSafeBounds(); measureCalloutSizes(); renderFrame(); });
    renderFrame();
  }

  /* ---------- 5. Collapsible 2-Column Thin-Ruled Profile Enhancement (#detail-sheet) ---------- */
  function makeSection(id, label, open) {
    const det = global.document.createElement("details");
    det.className = "rh-sec";
    det.id = "rh-sec-" + id;
    if (open) det.open = true;
    const sum = global.document.createElement("summary");
    sum.id = "rh-sum-" + id;
    sum.textContent = label;
    const body = global.document.createElement("div");
    body.className = "rh-sec-body";
    det.append(sum, body);
    return { det, sum, body };
  }

  function syncDetailScrollMask() {
    const doc = global.document;
    const body = doc && doc.getElementById("detail-body");
    if (!body) return;
    const hasTop = body.scrollTop > 2;
    const hasBot = (body.scrollHeight - body.clientHeight - body.scrollTop) > 2;
    body.classList.toggle("rh-scroll-top", hasTop);
    body.classList.toggle("rh-scroll-bot", hasBot);
  }

  function enhanceDetailSheet(obj, lang) {
    if (global.SkyCalmCard) return; // SKY-266 calm-card owns #detail-sheet presentation
    const doc = global.document;
    if (!doc) return;
    const fullWrap = doc.querySelector('#detail-sheet [data-tier="full"]');
    if (!fullWrap) return;
    const en = lang === "en";
    const bodyEl = doc.getElementById("detail-body");
    if (bodyEl && !bodyEl.dataset.rhScrollHook) {
      bodyEl.dataset.rhScrollHook = "1";
      bodyEl.addEventListener("scroll", syncDetailScrollMask, { passive: true });
      if (typeof global.ResizeObserver === "function") {
        const ro = new global.ResizeObserver(syncDetailScrollMask);
        ro.observe(bodyEl);
      }
      bodyEl.addEventListener("toggle", syncDetailScrollMask, true);
    }

    if (!state.detailEnhanced) {
      state.detailEnhanced = true;
      const group = doc.createElement("div");
      group.id = "rh-sec-group";
      group.className = "rh-sec-group";

      const sOverview = makeSection("overview", en ? "Overview" : "Tổng quan", true);
      const sPhys = makeSection("phys", en ? "Physics" : "Vật lý", true);
      const sOrbit = makeSection("orbit", en ? "Orbit & Surface" : "Quỹ đạo", false);
      const sLive = makeSection("live", en ? "Happening now" : "Đang diễn ra", false);
      const sStory = makeSection("story", en ? "Story" : "Câu chuyện", false);

      // Physics 2-column table (populated dynamically per object)
      const physTable = doc.createElement("table");
      physTable.id = "rh-phys-table";
      physTable.className = "rh-kv-table";
      sPhys.body.appendChild(physTable);

      // Find existing cards in [data-tier="full"] by stable structure/IDs without deleting anything
      const byId = (i) => doc.getElementById(i);
      const distEl = byId("det-dist");
      const distCard = distEl ? distEl.closest("div.p-3") : null;
      const bestEl = byId("det-best-tonight");
      const bestCard = bestEl ? bestEl.closest("div.p-3") : null;
      const descEl = byId("det-desc");

      const moveIf = (idOrEl, dest) => {
        const el = typeof idOrEl === "string" ? byId(idOrEl) : idOrEl;
        if (el && el !== dest) dest.appendChild(el);
      };

      // Move existing sections into collapsible groups (preserving every ID & listener!)
      moveIf("det-sound-card", sLive.body); // remains display:none via SKY-261 CSS
      moveIf(distCard, sOverview.body);
      moveIf("det-phys-card", sPhys.body);
      moveIf("det-quantum-card", sPhys.body);
      moveIf("det-planet-card", sOrbit.body);
      moveIf("det-sat-card", sOrbit.body);
      moveIf("det-landmark-card", sOrbit.body);
      moveIf("det-weather-card", sOrbit.body);
      moveIf(bestCard, sLive.body);
      moveIf("det-const-art-card", sStory.body);
      moveIf("det-mw-card", sStory.body);
      moveIf("det-cat-card", sStory.body);

      if (descEl) {
        const descWrap = doc.createElement("div");
        descWrap.id = "rh-desc-wrap";
        descWrap.className = "flex flex-col gap-1.5";
        const readBtn = doc.createElement("button");
        readBtn.type = "button";
        readBtn.id = "rh-btn-readmore";
        readBtn.className = "rh-readmore-btn";
        readBtn.hidden = true;
        readBtn.addEventListener("click", () => {
          const clamped = descEl.classList.toggle("rh-prose-clamp");
          const isEnNow = state.hooks ? state.hooks.getLang() === "en" : (doc.documentElement.lang === "en");
          readBtn.textContent = clamped ? (isEnNow ? "Read more" : "Đọc thêm") : (isEnNow ? "Show less" : "Thu gọn");
        });
        descWrap.append(descEl, readBtn);
        sStory.body.prepend(descWrap);
      }

      group.append(sOverview.det, sPhys.det, sOrbit.det, sLive.det, sStory.det);
      fullWrap.prepend(group);
    }

    // Update section labels for VI/EN
    const titles = {
      overview: en ? "Overview" : "Tổng quan",
      phys: en ? "Physics" : "Vật lý",
      orbit: en ? "Orbit & Surface" : "Quỹ đạo",
      live: en ? "Happening now" : "Đang diễn ra",
      story: en ? "Story" : "Câu chuyện",
    };
    for (const [k, t] of Object.entries(titles)) {
      const s = doc.getElementById("rh-sum-" + k);
      if (s) s.textContent = t;
    }

    // Populate clean 2-column thin-ruled physics table
    const tbl = doc.getElementById("rh-phys-table");
    if (tbl && obj) {
      const rows = buildRadarMetrics(obj, lang);
      tbl.innerHTML = "";
      rows.forEach((m) => {
        const tr = doc.createElement("tr");
        const th = doc.createElement("th");
        th.scope = "row";
        th.textContent = m.label;
        const td = doc.createElement("td");
        td.textContent = m.value;
        tr.append(th, td);
        tbl.appendChild(tr);
      });
      tbl.hidden = rows.length === 0;
    }

    // Update "Đọc thêm" clamping for long story descriptions
    const descEl = doc.getElementById("det-desc");
    const readBtn = doc.getElementById("rh-btn-readmore");
    if (descEl && readBtn) {
      const txt = (descEl.textContent || "").trim();
      const longText = txt.length > 160;
      descEl.classList.toggle("rh-prose-clamp", longText);
      readBtn.hidden = !longText;
      readBtn.textContent = en ? "Read more" : "Đọc thêm";
    }
    if (typeof global.requestAnimationFrame === "function") {
      global.requestAnimationFrame(syncDetailScrollMask);
    } else {
      syncDetailScrollMask();
    }
  }

  const api = {
    resolveCoordsObjType,
    isEmptyCoordsDest,
    buildCoordsDestObj,
    formatHumanYears,
    formatHumanDistance,
    formatHumanTravelTimes,
    calcRsKm,
    formatRs,
    resolveHudStyle,
    buildRadarMetrics,
    attach,
    syncNow,
    renderFrame,
    get lastFrameMs() { return rimPool.lastFrameMs; },
    setActiveMetric,
    enhanceDetailSheet,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyRadarHud = api;
})(typeof window !== "undefined" ? window : globalThis);
