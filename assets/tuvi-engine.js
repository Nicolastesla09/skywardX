(function (global) {
  "use strict";

  const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];
  const NGU_HANH_CAN = ["Mộc", "Mộc", "Hỏa", "Hỏa", "Thổ", "Thổ", "Kim", "Kim", "Thủy", "Thủy"];

  const HANH_EN = {
    Kim: "Metal",
    "Mộc": "Wood",
    "Thủy": "Water",
    "Hỏa": "Fire",
    "Thổ": "Earth",
  };

  // Standard 10 relationship roles requested by user
  const RELATIONS = [
    { id: "self",     icon: "⭐", vi: "Bản thân",  en: "Self",      cat: "self" },
    { id: "father",   icon: "👨", vi: "Ba",        en: "Father",    cat: "family" },
    { id: "mother",   icon: "👩", vi: "Mẹ",        en: "Mother",    cat: "family" },
    { id: "wife",     icon: "💍", vi: "Vợ",        en: "Wife",      cat: "romantic" },
    { id: "husband",  icon: "💍", vi: "Chồng",     en: "Husband",   cat: "romantic" },
    { id: "son",      icon: "👦", vi: "Con trai",  en: "Son",       cat: "family" },
    { id: "daughter", icon: "👧", vi: "Con gái",   en: "Daughter",  cat: "family" },
    { id: "partner",  icon: "🤝", vi: "Đối tác",   en: "Partner",   cat: "business" },
    { id: "lover",    icon: "❤️", vi: "Người yêu", en: "Lover",     cat: "romantic" },
    { id: "rival",    icon: "⚔️", vi: "Đối thủ",   en: "Rival",     cat: "rival" },
  ];
  const RELATION_MAP = Object.fromEntries(RELATIONS.map((r) => [r.id, r]));

  function getRelationMeta(relId) {
    return RELATION_MAP[relId] || RELATION_MAP.self;
  }

  // 30-pair (60 Hoa Giap) Nap Am elements indexed by Math.floor(sexagenaryIdx / 2)
  const NAP_AM_PAIRS = [
    { vi: "Hải Trung Kim", en: "Sea Gold (Metal)", hanh: "Kim" },
    { vi: "Lư Trung Hỏa", en: "Furnace Fire", hanh: "Hỏa" },
    { vi: "Đại Lâm Mộc", en: "Great Forest Wood", hanh: "Mộc" },
    { vi: "Lộ Bàng Thổ", en: "Roadside Earth", hanh: "Thổ" },
    { vi: "Kiếm Phong Kim", en: "Sword-Edge Metal", hanh: "Kim" },
    { vi: "Sơn Đầu Hỏa", en: "Mountaintop Fire", hanh: "Hỏa" },
    { vi: "Giản Hạ Thủy", en: "Stream Water", hanh: "Thủy" },
    { vi: "Thành Đầu Thổ", en: "Fortress Earth", hanh: "Thổ" },
    { vi: "Bạch Lạp Kim", en: "Candlewax Metal", hanh: "Kim" },
    { vi: "Dương Liễu Mộc", en: "Willow Wood", hanh: "Mộc" },
    { vi: "Tuyền Trung Thủy", en: "Spring Water", hanh: "Thủy" },
    { vi: "Ốc Thượng Thổ", en: "Rooftile Earth", hanh: "Thổ" },
    { vi: "Tích Lịch Hỏa", en: "Lightning Fire", hanh: "Hỏa" },
    { vi: "Tùng Bách Mộc", en: "Pine-Cypress Wood", hanh: "Mộc" },
    { vi: "Trường Lưu Thủy", en: "Long River Water", hanh: "Thủy" },
    { vi: "Sa Trung Kim", en: "Gold in Sand (Metal)", hanh: "Kim" },
    { vi: "Sơn Hạ Hỏa", en: "Foothill Fire", hanh: "Hỏa" },
    { vi: "Bình Địa Mộc", en: "Meadow Wood", hanh: "Mộc" },
    { vi: "Bích Thượng Thổ", en: "Wall Earth", hanh: "Thổ" },
    { vi: "Kim Bạch Kim", en: "Gold Foil (Metal)", hanh: "Kim" },
    { vi: "Phúc Đăng Hỏa", en: "Lamp Flame (Fire)", hanh: "Hỏa" },
    { vi: "Thiên Hà Thủy", en: "Milky Way Water", hanh: "Thủy" },
    { vi: "Đại Trạch Thổ", en: "Great Marsh Earth", hanh: "Thổ" },
    { vi: "Thoa Xuyến Kim", en: "Hairpin Gold (Metal)", hanh: "Kim" },
    { vi: "Tang Đố Mộc", en: "Mulberry Wood", hanh: "Mộc" },
    { vi: "Đại Khê Thủy", en: "Great Gorge Water", hanh: "Thủy" },
    { vi: "Sa Trung Thổ", en: "Desert Sand Earth", hanh: "Thổ" },
    { vi: "Thiên Thượng Hỏa", en: "Celestial Sun Fire", hanh: "Hỏa" },
    { vi: "Thạch Lựu Mộc", en: "Pomegranate Wood", hanh: "Mộc" },
    { vi: "Đại Hải Thủy", en: "Great Ocean Water", hanh: "Thủy" },
  ];

  // Tu Hoa by Year Can index (0=Giap..9=Quy): [Hoa Loc, Hoa Quyen, Hoa Khoa, Hoa Ky]
  const TU_HOA_TABLE = [
    ["Liêm Trinh", "Phá Quân", "Vũ Khúc", "Thái Dương"],   // Giáp
    ["Thiên Cơ", "Thiên Lương", "Tử Vi", "Thái Âm"],       // Ất
    ["Thiên Đồng", "Thiên Cơ", "Văn Xương", "Liêm Trinh"], // Bính
    ["Thái Âm", "Thiên Đồng", "Thiên Cơ", "Cự Môn"],       // Đinh
    ["Tham Lang", "Thái Âm", "Hữu Bật", "Thiên Cơ"],       // Mậu
    ["Vũ Khúc", "Tham Lang", "Thiên Lương", "Văn Khúc"],   // Kỷ
    ["Thái Dương", "Vũ Khúc", "Thái Âm", "Thiên Đồng"],    // Canh
    ["Cự Môn", "Thái Dương", "Văn Khúc", "Văn Xương"],     // Tân
    ["Thiên Lương", "Tử Vi", "Tả Phù", "Vũ Khúc"],         // Nhâm
    ["Phá Quân", "Cự Môn", "Thái Âm", "Tham Lang"],        // Quý
  ];

  // Brightness (Miếu M, Vượng V, Đắc Đ, Bình B, Hãm H) across CHI[0..11] (Tý..Hợi)
  const STAR_BRIGHTNESS = {
    "Tử Vi":      ["B","M","M","V","B","V","M","Đ","M","B","B","V"],
    "Thiên Cơ":   ["M","H","Đ","M","V","B","M","H","V","Đ","B","H"],
    "Thái Dương": ["H","H","V","M","M","M","M","Đ","B","H","H","H"],
    "Vũ Khúc":    ["V","M","B","Đ","M","B","V","M","B","Đ","M","B"],
    "Thiên Đồng": ["V","H","Đ","M","B","M","H","H","V","B","H","M"],
    "Liêm Trinh": ["B","Đ","M","H","V","H","B","Đ","M","H","V","H"],
    "Thiên Phủ":  ["M","M","M","B","M","Đ","V","M","Đ","B","M","Đ"],
    "Thái Âm":    ["M","M","H","H","H","H","H","B","V","M","M","M"],
    "Tham Lang":  ["V","M","Đ","H","M","H","V","M","Đ","H","M","H"],
    "Cự Môn":     ["V","H","M","M","B","B","V","H","M","M","B","H"],
    "Thiên Tướng":["V","M","M","H","B","Đ","V","Đ","M","H","B","Đ"],
    "Thiên Lương":["V","V","M","M","V","H","M","V","H","Đ","V","H"],
    "Thất Sát":   ["M","Đ","M","H","V","B","M","Đ","M","H","V","B"],
    "Phá Quân":   ["M","V","H","Đ","V","H","M","V","H","Đ","V","H"],
  };

  const STAR_ARCHETYPES = {
    "Tử Vi": {
      vi: "Đế Tinh chủ quản quyền uy, tư duy hệ thống, phẩm giá và năng lực dẫn dắt tập thể.",
      en: "The Emperor star ruling leadership, dignity, and strategic orchestration.",
      careerVi: "Hợp vị trí quản lý, điều hành, cố vấn cấp cao hoặc tự chủ doanh nghiệp.",
      loveVi: "Đề cao sự tôn trọng lẫn nhau và người bạn đời xứng tầm.",
    },
    "Thiên Cơ": {
      vi: "Mưu lược, phản xạ nhanh, giỏi lập kế hoạch, nghiên cứu và xoay chuyển tình thế.",
      en: "The Strategist governing intellect, adaptability, and tactical planning.",
      careerVi: "Tỏa sáng ở công nghệ, tư vấn chiến lược, kỹ thuật, truyền thông.",
      loveVi: "Thích giao tiếp trí tuệ; đôi lúc suy nghĩ quá nhiều nên dễ bất an ngầm.",
    },
    "Thái Dương": {
      vi: "Ánh sáng, lý tưởng, sự hào sảng, trách nhiệm và uy tín trước đám đông.",
      en: "The Sun star bringing visibility, generosity, public honor, and drive.",
      careerVi: "Phát triển mạnh qua đối ngoại, giảng dạy, thương hiệu cá nhân hoặc chính sự.",
      loveVi: "Chân thành, che chở; nên tiết chế cái tôi khi tranh luận.",
    },
    "Vũ Khúc": {
      vi: "Quả quyết, thực tế, kỷ luật cao, tinh nhạy với con số và tích lũy tài sản.",
      en: "The Finance star ruling discipline, asset building, and decisive execution.",
      careerVi: "Hợp tài chính, đầu tư, sản xuất, quản trị vận hành và kỹ nghệ.",
      loveVi: "Thể hiện tình cảm bằng hành động thực tế thay vì lời hoa mỹ.",
    },
    "Thiên Đồng": {
      vi: "Phúc tinh ôn hòa, giàu cảm xúc nghệ thuật, thích hòa giải và trải nghiệm cuộc sống.",
      en: "The Harmony star conferring grace, adaptability, and creative empathy.",
      careerVi: "Hợp nghệ thuật, dịch vụ cao cấp, giáo dục, nhân sự hoặc điều phối cộng đồng.",
      loveVi: "Lãng mạn, dễ rung động; cần ranh giới rõ ràng để tránh bị động.",
    },
    "Liêm Trinh": {
      vi: "Nguyên tắc, đào hoa kín, khí phách mạnh và khả năng bứt phá dưới áp lực.",
      en: "The Principle star blending fierce standards, charisma, and resilience.",
      careerVi: "Mạnh về pháp chế, kiểm toán, đối ngoại cấp cao, sáng tạo có cá tính.",
      loveVi: "Yêu sâu sắc và chung thủy nhưng dễ ghen ngầm hoặc đặt chuẩn cao.",
    },
    "Thiên Phủ": {
      vi: "Kho lộc trời ban, điềm đạm, giữ thành quả giỏi và trọng chữ tín.",
      en: "The Treasury star safeguarding wealth, composure, and institutional trust.",
      careerVi: "Vững vàng ở quản lý quỹ, ngân hàng, bất động sản và giữ nền móng công ty.",
      loveVi: "Chu đáo, ưa gia đình ấm êm và ổn định dài lâu.",
    },
    "Thái Âm": {
      vi: "Trực giác tinh tế, thiên phú điền sản, sự mềm mại và khả năng tích lũy âm thầm.",
      en: "The Moon star granting intuition, aesthetic sensibility, and quiet wealth.",
      careerVi: "Phù hợp bất động sản, thiết kế, phân tích, tài chính và chăm sóc sức khỏe.",
      loveVi: "Nhẹ nhàng, sâu lắng; dễ tổn thương nếu thiếu sự thấu cảm tinh tế.",
    },
    "Tham Lang": {
      vi: "Đa tài, quyến rũ, nắm bắt xu hướng nhanh và khao khát trải nghiệm đỉnh cao.",
      en: "The Desire star driving ambition, charm, versatility, and social magnetism.",
      careerVi: "Bén duyên với kinh doanh, truyền thông, ngoại giao, thương mại đa ngành.",
      loveVi: "Sức hút mạnh mẽ; cần giữ chung thủy và kiểm soát cảm xúc nhất thời.",
    },
    "Cự Môn": {
      vi: "Ngôn từ sắc bén, óc phản biện và khả năng đào sâu bản chất sự việc.",
      en: "The Gate star sharpening rhetoric, scrutiny, and investigative depth.",
      careerVi: "Thế mạnh về luật, đàm phán, phân tích dữ liệu, truyền thông và giảng dạy.",
      loveVi: "Dễ nảy sinh hiểu lầm qua lời nói; học cách lắng nghe trước khi phản biện.",
    },
    "Thiên Tướng": {
      vi: "Ấn tinh chính trực, trọng nghĩa khí, giữ cân bằng giữa lý trí và lòng trắc ẩn.",
      en: "The Seal star symbolizing fairness, loyalty, diplomacy, and protective stewardship.",
      careerVi: "Xuất sắc trong vai trò điều hành cánh tay phải, ngoại giao, quản trị đội ngũ.",
      loveVi: "Chung tình, chu toàn trách nhiệm gia đình.",
    },
    "Thiên Lương": {
      vi: "Ấm tinh che chở, giàu đức độ, khả năng giải ách và cố vấn sáng suốt.",
      en: "The Elder Benefic offering protection, ethics, mentorship, and healing wisdom.",
      careerVi: "Rất hợp y dược, cố vấn, giáo dục, nghiên cứu và quản trị rủi ro.",
      loveVi: "Tình cảm bền bỉ theo kiểu đồng hành trưởng thành, bao dung.",
    },
    "Thất Sát": {
      vi: "Bản lĩnh tiên phong, dám đánh đổi, hành động quyết liệt trước thử thách lớn.",
      en: "The Marshal star bringing courage, pioneering grit, and decisive transformation.",
      careerVi: "Hợp khởi nghiệp, tái cấu trúc, kỹ thuật nặng, thể thao hoặc vị trí mũi nhọn.",
      loveVi: "Yêu dứt khoát nhưng đôi khi nóng vội; cần khoảng trời riêng tôn trọng nhau.",
    },
    "Phá Quân": {
      vi: "Đột phá trật tự cũ, sáng tạo táo bạo, càng vượt nghịch cảnh càng mạnh.",
      en: "The Pioneer star tearing down stagnation to forge bold new frontiers.",
      careerVi: "Xuất sắc trong đổi mới sáng tạo, công nghệ mới, khởi sự dự án khó.",
      loveVi: "Cảm xúc mạnh, biến động cao; hợp người bạn đời rộng lượng và độc lập.",
    },
  };

  const SINH_MAP = {
    Kim: "Thủy",
    "Thủy": "Mộc",
    "Mộc": "Hỏa",
    "Hỏa": "Thổ",
    "Thổ": "Kim",
  };
  const KHAC_MAP = {
    Kim: "Mộc",
    "Mộc": "Thổ",
    "Thổ": "Thủy",
    "Thủy": "Hỏa",
    "Hỏa": "Kim",
  };

  function compareElements(h1, h2) {
    if (!h1 || !h2) return { code: "neutral", score: 0, vi: "Trung tính", en: "Neutral" };
    if (h1 === h2) return { code: "same", score: 9, vi: `Tương Hòa (${h1}–${h2})`, en: `Resonant (${HANH_EN[h1]}–${HANH_EN[h2]})` };
    if (SINH_MAP[h1] === h2) return { code: "a_feeds_b", score: 15, vi: `Tương Sinh (${h1} sinh ${h2})`, en: `Supportive (${HANH_EN[h1]} nourishes ${HANH_EN[h2]})` };
    if (SINH_MAP[h2] === h1) return { code: "b_feeds_a", score: 15, vi: `Tương Sinh (${h2} sinh ${h1})`, en: `Supportive (${HANH_EN[h2]} nourishes ${HANH_EN[h1]})` };
    if (KHAC_MAP[h1] === h2) return { code: "a_clashes_b", score: -9, vi: `Tương Khắc (${h1} khắc ${h2})`, en: `Tension (${HANH_EN[h1]} checks ${HANH_EN[h2]})` };
    if (KHAC_MAP[h2] === h1) return { code: "b_clashes_a", score: -9, vi: `Tương Khắc (${h2} khắc ${h1})`, en: `Tension (${HANH_EN[h2]} checks ${HANH_EN[h1]})` };
    return { code: "neutral", score: 2, vi: `Bình Hòa (${h1}–${h2})`, en: `Balanced (${HANH_EN[h1]}–${HANH_EN[h2]})` };
  }

  function compareChi(idxA, idxB) {
    const a = ((idxA % 12) + 12) % 12;
    const b = ((idxB % 12) + 12) % 12;
    const cA = CHI[a];
    const cB = CHI[b];
    const lucHopPairs = [[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];
    const lucHaiPairs = [[0,7],[1,6],[2,5],[3,4],[8,11],[9,10]];
    if (a === b) return { code: "same", score: 6, vi: `Đồng Chi (${cA})`, en: `Shared Branch (${cA})` };
    if (lucHopPairs.some(([x, y]) => (a === x && b === y) || (a === y && b === x))) {
      return { code: "luchop", score: 14, vi: `Lục Hợp (${cA}–${cB})`, en: `Six-Harmony (${cA}–${cB})` };
    }
    if ((a - b + 12) % 12 === 4 || (a - b + 12) % 12 === 8) {
      return { code: "tamhop", score: 13, vi: `Tam Hợp (${cA}–${cB})`, en: `Trine Harmony (${cA}–${cB})` };
    }
    if ((a - b + 12) % 12 === 6) {
      return { code: "lucxung", score: -12, vi: `Lục Xung (${cA}–${cB})`, en: `Direct Clash (${cA}–${cB})` };
    }
    if (lucHaiPairs.some(([x, y]) => (a === x && b === y) || (a === y && b === x))) {
      return { code: "luchai", score: -7, vi: `Lục Hại (${cA}–${cB})`, en: `Friction (${cA}–${cB})` };
    }
    return { code: "neutral", score: 2, vi: `Bình hòa (${cA}–${cB})`, en: `Neutral (${cA}–${cB})` };
  }

  function brightnessTag(star, branchIdx) {
    const arr = STAR_BRIGHTNESS[star];
    if (!arr) return "B";
    return arr[((branchIdx % 12) + 12) % 12] || "B";
  }

  function brightnessWeight(tag) {
    if (tag === "M") return 2;
    if (tag === "V") return 1.5;
    if (tag === "Đ") return 1;
    if (tag === "H") return -1.4;
    return 0.2;
  }

  function detectCachCuc(chart) {
    const sel = chart.menhIdx;
    const th1 = (sel + 4) % 12;
    const th2 = (sel + 8) % 12;
    const xc = (sel + 6) % 12;
    const cluster = new Set();
    [sel, th1, th2, xc].forEach((i) => {
      (chart.palaces[i].chinhTinh || []).forEach((s) => cluster.add(s));
    });
    const menhStars = chart.palaces[sel].chinhTinh || [];

    if (cluster.has("Tử Vi") && (cluster.has("Thiên Phủ") || cluster.has("Vũ Khúc") || cluster.has("Thiên Tướng"))) {
      return {
        vi: "Tử Phủ Vũ Tướng (Quân Thần Khánh Hội)",
        en: "Emperor–Treasury Command Structure",
        descVi: "Bộ sao lãnh đạo – tài khố – ấn tín hội tụ: khí chất chững chạc, làm việc có nguyên tắc, hậu vận bền vững.",
        descEn: "Leadership, treasury, and diplomacy stars align for steady authority and long-term prosperity.",
      };
    }
    if (cluster.has("Thất Sát") && cluster.has("Phá Quân") && cluster.has("Tham Lang")) {
      return {
        vi: "Sát Phá Lang (Khai Phá & Đột Phá)",
        en: "Pioneer–Reformer Dynamic Triad",
        descVi: "Bộ sao hành động mạnh nhất Tử Vi: dám dấn thân, thay đổi trật tự cũ, bứt phá lớn khi gặp đúng vận hội.",
        descEn: "High-momentum triad built for bold breakthroughs, entrepreneurship, and rapid reinvention.",
      };
    }
    if (cluster.has("Thiên Cơ") && cluster.has("Thái Âm") && cluster.has("Thiên Đồng") && cluster.has("Thiên Lương")) {
      return {
        vi: "Cơ Nguyệt Đồng Lương (Mưu Lược & Thanh Quý)",
        en: "Scholar–Advisor & Strategic Harmony",
        descVi: "Bộ sao trí tuệ, chuyên môn sâu và hậu thuẫn quý nhân: vững vàng qua tri thức, uy tín và khả năng hoạch định.",
        descEn: "Intellectual, analytical, and advisory stars combine for lasting expertise and patron support.",
      };
    }
    if (cluster.has("Cự Môn") && cluster.has("Thái Dương")) {
      return {
        vi: "Cự Nhật Chiếu Mệnh (Hùng Biện & Quang Minh)",
        en: "Sun–Rhetoric Illuminating Pattern",
        descVi: "Uy tín lan tỏa kết hợp năng lực thuyết phục sắc sảo, nổi bật ở đối ngoại, truyền thông và dẫn dắt tư tưởng.",
        descEn: "Radiant influence paired with persuasive clarity—ideal for communication and public leadership.",
      };
    }
    if (menhStars.length === 0) {
      return {
        vi: "Vô Chính Diệu (Linh Hoạt Chiếu Đối)",
        en: "Adaptive Mirror Structure",
        descVi: "Mệnh không đóng chính tinh nên rất linh hoạt, hấp thu tinh hoa cung Xung Chiếu (Thiên Di) và dễ thành công xa quê.",
        descEn: "Flexible chart drawing its primary power from the Opposite Migration palace—thrives through adaptability.",
      };
    }
    return {
      vi: `${menhStars.join(" – ")} Thủ Mệnh`,
      en: `${menhStars.join(" & ")} Core Pattern`,
      descVi: "Chính tinh đóng bản mệnh tạo bản sắc rõ nét, phát huy tối đa khi Tam Hợp gặp cát tinh và Tứ Hóa.",
      descEn: "Clear primary star signature amplified by supportive trine allies and auspicious transformations.",
    };
  }

  function computeEnhancedChart(profile, baseChart) {
    if (!baseChart || !baseChart.palaces) return null;
    const yearCanIdx = (baseChart.lunar.year + 6) % 10;
    const yearChiIdx = (baseChart.lunar.year + 8) % 12;
    const sexagIdx = (baseChart.lunar.year - 4 + 6000) % 60;
    const napAm = NAP_AM_PAIRS[Math.floor(sexagIdx / 2) % 30];

    const cucHanh = baseChart.cucName.includes("Thủy") ? "Thủy"
      : baseChart.cucName.includes("Mộc") ? "Mộc"
      : baseChart.cucName.includes("Kim") ? "Kim"
      : baseChart.cucName.includes("Thổ") ? "Thổ" : "Hỏa";
    const cucMenh = compareElements(cucHanh, napAm.hanh);

    const amDuongThuan = (yearCanIdx % 2) === (baseChart.menhIdx % 2);
    const tuHoaStars = TU_HOA_TABLE[yearCanIdx]; // [Lộc, Quyền, Khoa, Kỵ]
    const tuHoaNames = ["Hóa Lộc", "Hóa Quyền", "Hóa Khoa", "Hóa Kỵ"];

    // Extra noble/special stars
    const khoiViet = [[1,7],[0,8],[11,9],[11,9],[1,7],[0,8],[1,7],[6,2],[3,5],[3,5]][yearCanIdx];
    const thienHyIdx = (9 - yearChiIdx + 12) % 12;
    const coThanIdx = [2,2,5,5,5,8,8,8,11,11,11,2][yearChiIdx];
    const quaTuIdx = (coThanIdx + 8) % 12;
    const luuNienIdx = (new Date().getFullYear() + 8) % 12;

    const palaces = baseChart.palaces.map((p, idx) => {
      const cloned = Object.assign({}, p, {
        chinhTinh: [...(p.chinhTinh || [])],
        phuTinh: [...(p.phuTinh || [])],
        brightness: {},
        tuHoa: [],
        tuanTriet: [],
      });
      cloned.chinhTinh.forEach((s) => {
        cloned.brightness[s] = brightnessTag(s, idx);
      });
      if (idx === khoiViet[0] && !cloned.phuTinh.includes("Thiên Khôi")) cloned.phuTinh.push("Thiên Khôi");
      if (idx === khoiViet[1] && !cloned.phuTinh.includes("Thiên Việt")) cloned.phuTinh.push("Thiên Việt");
      if (idx === thienHyIdx && !cloned.phuTinh.includes("Thiên Hỷ")) cloned.phuTinh.push("Thiên Hỷ");
      if (idx === coThanIdx && !cloned.phuTinh.includes("Cô Thần")) cloned.phuTinh.push("Cô Thần");
      if (idx === quaTuIdx && !cloned.phuTinh.includes("Quả Tú")) cloned.phuTinh.push("Quả Tú");

      tuHoaStars.forEach((starTarget, ti) => {
        if (cloned.chinhTinh.includes(starTarget) || cloned.phuTinh.includes(starTarget)) {
          cloned.tuHoa.push({ name: tuHoaNames[ti], target: starTarget, type: ti === 3 ? "ky" : "cat" });
        }
      });
      return cloned;
    });

    // Triệt Không & Tuần Không pairs
    const trietPair = [[8,9],[6,7],[4,5],[2,3],[0,1]][yearCanIdx % 5];
    trietPair.forEach((ti) => palaces[ti].tuanTriet.push("Triệt"));
    const tuanEnd = ((yearChiIdx - yearCanIdx + 12) % 12);
    const tuan1 = (tuanEnd + 10) % 12;
    const tuan2 = (tuanEnd + 11) % 12;
    palaces[tuan1].tuanTriet.push("Tuần");
    palaces[tuan2].tuanTriet.push("Tuần");

    const enhancedDV = (baseChart.activeDV && palaces[baseChart.activeDV.idx]) ? palaces[baseChart.activeDV.idx] : palaces[baseChart.menhIdx];
    const enhanced = Object.assign({}, baseChart, {
      yearCanIdx,
      yearChiIdx,
      napAm,
      cucHanh,
      cucMenh,
      amDuongThuan,
      tuHoaStars,
      luuNienIdx,
      activeDV: enhancedDV,
      palaces,
    });
    enhanced.cachCuc = detectCachCuc(enhanced);
    return enhanced;
  }

  function findPalaceByName(chart, vnName) {
    return chart.palaces.find((p) => p.name === vnName) || chart.palaces[0];
  }

  function summarizePalaceTone(chart, p) {
    const tamHop = [chart.palaces[(p.idx + 4) % 12], chart.palaces[(p.idx + 8) % 12]];
    const xc = chart.palaces[(p.idx + 6) % 12];
    const allMain = p.chinhTinh.length ? p.chinhTinh : xc.chinhTinh;
    const allSub = new Set([...(p.phuTinh || []), ...(tamHop[0].phuTinh || []), ...(tamHop[1].phuTinh || []), ...(xc.phuTinh || [])]);
    const catList = ["Lộc Tồn", "Tả Phù", "Hữu Bật", "Văn Xương", "Văn Khúc", "Thiên Khôi", "Thiên Việt", "Thiên Mã", "Đào Hoa", "Hồng Loan", "Thiên Hỷ"].filter((s) => allSub.has(s));
    const satList = ["Kình Dương", "Đà La", "Địa Không", "Địa Kiếp", "Cô Thần", "Quả Tú"].filter((s) => allSub.has(s));

    let power = 0;
    const pBr = p.brightness || {};
    const xcBr = xc.brightness || {};
    (p.chinhTinh || []).forEach((s) => { power += brightnessWeight(pBr[s] || brightnessTag(s, p.idx)); });
    if (!(p.chinhTinh && p.chinhTinh.length)) {
      (xc.chinhTinh || []).forEach((s) => { power += brightnessWeight(xcBr[s] || brightnessTag(s, xc.idx)) * 0.65; });
    }
    (p.tuHoa || []).forEach((th) => { power += th.type === "ky" ? -1.4 : 1.8; });
    power += catList.length * 0.45 - satList.length * 0.55;

    return {
      power,
      tamHop,
      xc,
      effectiveMain: allMain,
      isBorrowed: p.chinhTinh.length === 0,
      catList,
      satList,
    };
  }

  function brightLabel(tag, lang) {
    const isEn = lang === "en";
    const mapVi = { M: "Miếu", V: "Vượng", "Đ": "Đắc", B: "Bình", H: "Hãm" };
    const mapEn = { M: "Exalted", V: "Strong", "Đ": "Good", B: "Neutral", H: "Weakened" };
    return isEn ? (mapEn[tag] || "Neutral") : (mapVi[tag] || "Bình");
  }

  function buildPalaceReading(chart, palaceIdx, lang) {
    const isEn = lang === "en";
    const p = chart.palaces[palaceIdx] || chart.palaces[0];
    const tone = summarizePalaceTone(chart, p);

    const starLines = (p.chinhTinh.length ? p.chinhTinh : []).map((s) => {
      const br = p.brightness[s] || "B";
      const arch = STAR_ARCHETYPES[s];
      const th = p.tuHoa.find((x) => x.target === s);
      const thTxt = th ? ` [${th.name}]` : "";
      if (isEn) {
        return `★ ${s} (${brightLabel(br, "en")})${thTxt}: ${arch ? arch.en : "Key guiding energy."}`;
      }
      return `★ ${s} (${brightLabel(br, "vi")})${thTxt}: ${arch ? arch.vi : "Chủ tinh định hướng năng lượng cung này."}`;
    });

    if (!p.chinhTinh.length) {
      starLines.push(isEn
        ? `◇ Empty Major Palace — borrows ${tone.xc.chinhTinh.join(", ") || "adaptive influence"} from Opposite (${tone.xc.chi}).`
        : `◇ Cung Vô Chính Diệu — mượn chính tinh cung Xung Chiếu ${tone.xc.name} (${tone.xc.chi}): ${tone.xc.chinhTinh.join(", ") || "linh hoạt tùy vận"}.`
      );
    }

    const tuHoaNotes = p.tuHoa.map((th) => {
      if (th.name === "Hóa Lộc") return isEn ? `Hóa Lộc (${th.target}): Brings ease, income flow, and goodwill.` : `Hóa Lộc hóa giải vào ${th.target}: Tăng lộc, thuận lợi cơ hội và duyên giao tế.`;
      if (th.name === "Hóa Quyền") return isEn ? `Hóa Quyền (${th.target}): Boosts initiative, authority, and decision power.` : `Hóa Quyền đi cùng ${th.target}: Tăng thực quyền, bản lĩnh và sức chủ động.`;
      if (th.name === "Hóa Khoa") return isEn ? `Hóa Khoa (${th.target}): Grants prestige, intellect, and problem-solving protection.` : `Hóa Khoa hỗ trợ ${th.target}: Đệ nhất giải thần, nâng danh tiếng và sự sáng suốt.`;
      return isEn ? `Hóa Kỵ (${th.target}): Signals friction or over-attachment—requires patience.` : `Hóa Kỵ tác động ${th.target}: Điểm dễ vướng bận, lo toan hoặc thị phi—cần tiết chế và kiểm tra kỹ.`;
    });

    const catStr = p.phuTinh.filter((s) => ["Lộc Tồn", "Tả Phù", "Hữu Bật", "Văn Xương", "Văn Khúc", "Thiên Khôi", "Thiên Việt", "Thiên Mã", "Đào Hoa", "Hồng Loan", "Thiên Hỷ"].includes(s));
    const satStr = p.phuTinh.filter((s) => ["Kình Dương", "Đà La", "Địa Không", "Địa Kiếp", "Cô Thần", "Quả Tú"].includes(s));

    const advice = tone.power >= 1.5
      ? (isEn ? "Strong palace momentum—lean into initiatives here, while staying grounded." : "Cung vượng khí: rất nên chủ động khai thác thế mạnh thuộc lĩnh vực cung này.")
      : tone.power >= -0.4
        ? (isEn ? "Balanced palace—consistent effort steadily turns potential into results." : "Cung ổn định: tiến từng bước chắc chắn, phối hợp thêm quý nhân từ Tam Hợp.")
        : (isEn ? "Sensitive palace—double-check commitments and avoid impulsive risks here." : "Cung có áp lực nhẹ hoặc sát/kỵ tinh: ưu tiên cẩn trọng, lấy nhu thắng cương.");

    return {
      palace: p,
      toneScore: tone.power,
      starLines,
      tuHoaNotes,
      catStr,
      satStr,
      tuanTriet: p.tuanTriet || [],
      advice,
      geometryNote: isEn
        ? `Trine: ${tone.tamHop.map((x) => `${x.name} (${x.chi})`).join(" & ")} • Opposite: ${tone.xc.name} (${tone.xc.chi}).`
        : `Tam Hợp: ${tone.tamHop.map((x) => `${x.name} (${x.chi})`).join(" & ")} • Xung Chiếu: ${tone.xc.name} (${tone.xc.chi}).`,
    };
  }

  function buildDetailedReading(chart, profile, lang) {
    if (!chart) return null;
    const isEn = lang === "en";
    const menh = findPalaceByName(chart, "MỆNH");
    const than = chart.palaces[chart.thanIdx] || menh;
    const quan = findPalaceByName(chart, "QUAN LỘC");
    const tai = findPalaceByName(chart, "TÀI BẠCH");
    const dien = findPalaceByName(chart, "ĐIỀN TRẠCH");
    const phuthe = findPalaceByName(chart, "PHU THÊ");
    const tat = findPalaceByName(chart, "TẬT ÁCH");
    const phuc = findPalaceByName(chart, "PHÚC ĐỨC");
    const dv = chart.activeDV || menh;
    const ln = chart.palaces[chart.luuNienIdx] || menh;

    const menhTone = summarizePalaceTone(chart, menh);
    const quanTone = summarizePalaceTone(chart, quan);
    const taiTone = summarizePalaceTone(chart, tai);
    const ptTone = summarizePalaceTone(chart, phuthe);
    const leadMenhStar = menhTone.effectiveMain[0] || "Thiên Phủ";
    const leadQuanStar = quanTone.effectiveMain[0] || leadMenhStar;
    const leadTaiStar = taiTone.effectiveMain[0] || "Thái Âm";
    const archMenh = STAR_ARCHETYPES[leadMenhStar];
    const archQuan = STAR_ARCHETYPES[leadQuanStar];
    const archTai = STAR_ARCHETYPES[leadTaiStar];
    const leadPtStar = ptTone.effectiveMain[0] || "Thiên Đồng";
    const archPt = STAR_ARCHETYPES[leadPtStar];

    const overview = {
      napAmLabel: isEn ? `${chart.napAm.en}` : `${chart.napAm.vi} (Hành ${chart.napAm.hanh})`,
      cucMenhLabel: isEn ? chart.cucMenh.en : chart.cucMenh.vi,
      amDuongLabel: chart.amDuongThuan
        ? (isEn ? "Yin–Yang Aligned (Smooth Flow)" : "Âm Dương Thuận Lý (Nội lực hài hòa)")
        : (isEn ? "Yin–Yang Contrast (Self-Made Grit)" : "Âm Dương Nghịch Lý (Tự lực vươn lên)"),
      cachCucTitle: isEn ? chart.cachCuc.en : chart.cachCuc.vi,
      cachCucDesc: isEn ? chart.cachCuc.descEn : chart.cachCuc.descVi,
      thanSummary: isEn
        ? `Body Palace anchors in ${than.name} (${than.chi}) — second half of life focuses strongly on this domain.`
        : `Cung Thân cư ${than.name} (${than.chi}) — từ trung vận trở đi cuộc đời xoay mạnh quanh trục ${than.name}.`,
    };

    const rateTag = (pw) => pw >= 1.5
      ? { txt: isEn ? "STRONG" : "VƯỢNG CÁT", cls: "text-jade bg-jade/15 border-jade/40" }
      : pw >= -0.4
        ? { txt: isEn ? "BALANCED" : "ỔN ĐỊNH", cls: "text-gold bg-gold/15 border-gold/40" }
        : { txt: isEn ? "MINDFUL" : "CẦN RÈN THÊM", cls: "text-vermilion bg-vermilion/15 border-vermilion/40" };

    const sections = [
      {
        icon: "☯",
        title: isEn ? "Core Destiny, Personality & Body Palace" : "Mệnh – Thân & Tính Cách Cốt Lõi",
        tag: rateTag(menhTone.power),
        body: isEn
          ? `Palace Mệnh sits at ${menh.chi} (${menh.chinhTinh.join(", ") || `borrowed ${menhTone.effectiveMain.join(", ")}`}) in ${menh.trangSinh} stage. ${archMenh ? archMenh.en : ""} Your ${chart.cucMenh.en} bond shapes whether environment naturally backs you or sharpens your grit. Body in ${than.name} shifts maturity focus toward ${than.name} stability.`
          : `Cung Mệnh an tại ${menh.chi} (${menh.chinhTinh.join(", ") || `Vô Chính Diệu mượn ${menhTone.effectiveMain.join(", ")}`}), trạng thái ${menh.trangSinh}. ${archMenh ? archMenh.vi : ""} Quan hệ Cục – Mệnh là ${chart.cucMenh.vi}, ảnh hưởng trực tiếp tốc độ gặp thời. Cung Thân cư ${than.name} (${than.chi}) định hình trọng tâm hậu vận sau tuổi 30.`,
      },
      {
        icon: "💼",
        title: isEn ? "Career Path & Social Standing (Quan Lộc)" : "Quan Lộc & Con Đường Sự Nghiệp",
        tag: rateTag(quanTone.power),
        body: isEn
          ? `Quan Lộc (${quan.chi}) holds ${quan.chinhTinh.join(", ") || `mirror ${quanTone.effectiveMain.join(", ")}`}${quan.tuHoa.length ? ` with ${quan.tuHoa.map((x) => x.name).join(", ")}` : ""}. Career strength grows brightest via ${archQuan ? archQuan.en.toLowerCase() : "consistent expertise"}${quanTone.catList.length ? `. Support from ${quanTone.catList.slice(0, 3).join(", ")} aids mentors and promotion.` : "."}`
          : `Cung Quan Lộc (${quan.chi}) có ${quan.chinhTinh.join(", ") || `mượn ${quanTone.effectiveMain.join(", ")}`}${quan.tuHoa.length ? ` kèm ${quan.tuHoa.map((x) => x.name).join(", ")}` : ""}. ${archQuan ? archQuan.careerVi : ""} Tam Hợp có ${quanTone.catList.slice(0, 3).join(", ") || "nội lực tự thân"} giúp định hình uy tín công việc.`,
      },
      {
        icon: "💰",
        title: isEn ? "Wealth, Cashflow & Property (Tài Bạch – Điền Trạch)" : "Tài Bạch – Điền Trạch & Quản Lý Tài Chính",
        tag: rateTag(taiTone.power),
        body: isEn
          ? `Tài Bạch (${tai.chi}) mirrors ${tai.chinhTinh.join(", ") || taiTone.effectiveMain.join(", ")}, paired with Điền Trạch (${dien.chi}: ${dien.chinhTinh.join(", ") || "steady asset zone"}). ${tai.phuTinh.includes("Lộc Tồn") || tai.tuHoa.some((x) => x.name === "Hóa Lộc") ? "Natural wealth accumulation luck present." : "Best wealth builds via compounding discipline rather than high-risk speculation."}`
          : `Cung Tài Bạch (${tai.chi}) tọa ${tai.chinhTinh.join(", ") || `mượn ${taiTone.effectiveMain.join(", ")}`}, liên kết Điền Trạch (${dien.chi}: ${dien.chinhTinh.join(", ") || "tích lũy bền"}). ${archTai ? archTai.vi : ""} ${(tai.phuTinh.includes("Lộc Tồn") || tai.tuHoa.some((x) => x.name === "Hóa Lộc")) ? "Có Lộc Tồn/Hóa Lộc chiếu: dễ tụ tài nếu giữ kỷ luật chi tiêu." : "Tiền bạc bền nhất khi tích lũy đều và tránh đầu cơ cảm tính lúc sát tinh vây."}`,
      },
      {
        icon: "❤️",
        title: isEn ? "Romance, Marriage & Family Bonds (Phu Thê)" : "Phu Thê – Gia Đạo & Nhân Duyên",
        tag: rateTag(ptTone.power),
        body: isEn
          ? `Phu Thê (${phuthe.chi}) carries ${phuthe.chinhTinh.join(", ") || ptTone.effectiveMain.join(", ")}. ${archPt ? archPt.en : ""} ${(phuthe.phuTinh.includes("Đào Hoa") || phuthe.phuTinh.includes("Hồng Loan") || phuthe.phuTinh.includes("Thiên Hỷ")) ? "Warm romantic attraction—prioritize transparent communication." : "Values steady commitment and shared goals over fleeting drama."}`
          : `Cung Phu Thê (${phuthe.chi}) đóng ${phuthe.chinhTinh.join(", ") || `mượn ${ptTone.effectiveMain.join(", ")}`}. ${archPt ? archPt.loveVi : ""} ${(phuthe.phuTinh.includes("Đào Hoa") || phuthe.phuTinh.includes("Hồng Loan") || phuthe.phuTinh.includes("Thiên Hỷ")) ? "Có Đào Hoa/Hồng Loan/Thiên Hỷ chiếu: đào hoa vượng, dễ thu hút nhưng cần giữ lòng tin rõ ràng." : "Tình cảm bền lâu khi chia sẻ chung mục tiêu sống và lắng nghe dịu dàng."}`,
      },
      {
        icon: "🩺",
        title: isEn ? "Health, Blessing & Guardian Fortune (Tật Ách – Phúc Đức)" : "Tật Ách – Phúc Đức & Quý Nhân Phù Trợ",
        tag: rateTag(summarizePalaceTone(chart, phuc).power),
        body: isEn
          ? `Phúc Đức (${phuc.chi}: ${phuc.chinhTinh.join(", ") || "calm ancestral virtue"}) buffers Tật Ách (${tat.chi}: ${tat.chinhTinh.join(", ") || "steady vitality"}). Maintain sleep hygiene and stress decompression during intense work cycles.`
          : `Cung Phúc Đức (${phuc.chi}: ${phuc.chinhTinh.join(", ") || "nền phúc thanh tĩnh"}) làm hậu thuẫn cho cung Tật Ách (${tat.chi}: ${tat.chinhTinh.join(", ") || "thể trạng cân bằng"}). Giữ nhịp ngủ nghỉ đều, vận động vừa sức và nuôi dưỡng tinh thần thiện lành giúp hóa giải phần lớn xung sát.`,
      },
      {
        icon: "⏳",
        title: isEn ? `Active Major Decade (${dv.daiVan}–${dv.daiVan + 9}y) & Annual Flow` : `Đại Vận ${dv.daiVan}–${dv.daiVan + 9}t & Lưu Niên Năm Nay`,
        tag: rateTag(summarizePalaceTone(chart, dv).power),
        body: isEn
          ? `At age ${chart.ageNow}, your 10-year Đại Vận runs through ${dv.name} (${dv.chi}: ${dv.chinhTinh.join(", ") || "adaptive"}), while this year's Thái Tuế activates ${ln.name} (${ln.chi}). Align decisions with ${dv.name} priorities.`
          : `Ở tuổi ${chart.ageNow} (âm lịch), bạn đang đi Đại Vận tại cung ${dv.name} (${dv.chi} • ${dv.chinhTinh.join(", ") || "linh hoạt"}), còn Lưu Niên năm nay kích hoạt cung ${ln.name} (${ln.chi}). Mọi quyết định lớn năm nay xoay quanh trục ${dv.name} và ${ln.name} sẽ đạt hiệu suất cao nhất.`,
      },
    ];

    return { overview, sections };
  }

  function analyzeRelationships(entries, lang) {
    if (!Array.isArray(entries) || entries.length < 2) return null;
    const isEn = lang === "en";
    const pairs = [];

    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const A = entries[i];
        const B = entries[j];
        const rA = getRelationMeta(A.person.relation);
        const rB = getRelationMeta(B.person.relation);

        const elRel = compareElements(A.chart.napAm.hanh, B.chart.napAm.hanh);
        const chiYearRel = compareChi(A.chart.yearChiIdx, B.chart.yearChiIdx);
        const chiMenhRel = compareChi(A.chart.menhIdx, B.chart.menhIdx);

        // Role-specific cross-palace check
        let roleScoreAdj = 0;
        let roleInsightVi = "";
        let roleInsightEn = "";
        let strengthVi = "";
        let strengthEn = "";
        let cautionVi = "";
        let cautionEn = "";
        let adviceVi = "";
        let adviceEn = "";

        const pairRoles = new Set([A.person.relation, B.person.relation]);
        const isRomantic = pairRoles.has("wife") || pairRoles.has("husband") || pairRoles.has("lover");
        const isFamily = pairRoles.has("father") || pairRoles.has("mother") || pairRoles.has("son") || pairRoles.has("daughter");
        const isRival = pairRoles.has("rival");
        const isPartner = pairRoles.has("partner");

        if (isRival) {
          const rivalEntry = A.person.relation === "rival" ? A : B;
          const mainEntry = rivalEntry === A ? B : A;
          const mQuan = summarizePalaceTone(mainEntry.chart, findPalaceByName(mainEntry.chart, "QUAN LỘC"));
          const rQuan = summarizePalaceTone(rivalEntry.chart, findPalaceByName(rivalEntry.chart, "QUAN LỘC"));
          roleScoreAdj = (mQuan.power - rQuan.power) * 4;
          roleInsightVi = `Góc nhìn Đối thủ: Bản mệnh ${mainEntry.person.name} mang hành ${mainEntry.chart.napAm.hanh} đối đầu ${rivalEntry.person.name} (${rivalEntry.chart.napAm.hanh}). Quan Lộc đối phương có ${findPalaceByName(rivalEntry.chart, "QUAN LỘC").chinhTinh.join(", ") || "biến hóa linh hoạt"} — mạnh ở ${rQuan.catList[0] || "sự quyết liệt"}.`;
          roleInsightEn = `Rival Assessment: ${mainEntry.person.name} (${HANH_EN[mainEntry.chart.napAm.hanh]}) faces ${rivalEntry.person.name} (${HANH_EN[rivalEntry.chart.napAm.hanh]}). Rival's career axis activates ${findPalaceByName(rivalEntry.chart, "QUAN LỘC").chinhTinh.join(", ") || "adaptive tactics"}.`;
          strengthVi = `Lợi thế của bạn: ${elRel.code === "a_clashes_b" && mainEntry === A ? "Ngũ hành bạn chế ngự được đối phương" : "Giữ được thế chủ động chiến lược và hậu thuẫn Từ Cung Phúc Đức"}.`;
          strengthEn = "Strategic edge: Maintain steady long-term alliances and discipline.";
          cautionVi = `Điểm cần dè chừng: Tránh đối đầu trực diện về lời nói khi Cục/Chi xảy ra xung đột (${chiYearRel.vi}).`;
          cautionEn = `Watch out for sudden friction around ${chiYearRel.en}.`;
          adviceVi = "Nên đánh đường dài bằng uy tín chuyên môn & đối tác đáng tin thay vì tranh thắng ngắn hạn.";
          adviceEn = "Outlast via systematic execution and solid allies rather than reactive clashes.";
        } else if (isRomantic) {
          const aPt = findPalaceByName(A.chart, "PHU THÊ");
          const bPt = findPalaceByName(B.chart, "PHU THÊ");
          const ptCross = compareChi(aPt.idx, B.chart.menhIdx).score * 0.4 + compareChi(bPt.idx, A.chart.menhIdx).score * 0.4;
          roleScoreAdj = ptCross;
          roleInsightVi = `Tương quan Tình cảm / Hôn nhân: Cung Phu Thê của ${A.person.name} (${aPt.chi}) chiếu sang Bản Mệnh ${B.person.name} (${CHI[B.chart.menhIdx]}), kết hợp Phu Thê ${B.person.name} (${bPt.chi}). Năng lượng Ngũ Hành ${elRel.vi} tạo độ gắn kết tự nhiên.`;
          roleInsightEn = `Romantic Synastry: ${A.person.name}'s Marriage Palace (${aPt.chi}) interacts with ${B.person.name}'s Core Chart (${CHI[B.chart.menhIdx]}). Element flow: ${elRel.en}.`;
          strengthVi = `Hòa hợp cảm xúc & mục tiêu dài lâu nhờ ${elRel.vi} và ${chiMenhRel.vi}.`;
          strengthEn = `Emotional synergy supported by ${elRel.en} and ${chiMenhRel.en}.`;
          cautionVi = chiYearRel.score < 0 ? `Tuổi sinh có nét ${chiYearRel.vi} — dễ khác nhịp thói quen sinh hoạt nếu thiếu chia sẻ.` : "Tránh để áp lực tài chính/công việc lấn át thời gian dành cho nhau.";
          cautionEn = chiYearRel.score < 0 ? `Branch contrast (${chiYearRel.en}) calls for patient communication.` : "Protect quality time together during busy career phases.";
          adviceVi = "Thống nhất rõ kỳ vọng tài chính và giữ thói quen lắng nghe mỗi tối để nhân đôi phúc khí gia đạo.";
          adviceEn = "Align practical routines early and keep daily emotional check-ins light.";
        } else if (isFamily) {
          const parentFirst = (A.person.relation === "father" || A.person.relation === "mother");
          const parentE = parentFirst ? A : B;
          const childE = parentFirst ? B : A;
          const pTuTuc = findPalaceByName(parentE.chart, "TỬ TỨC");
          const cPhuMau = findPalaceByName(childE.chart, "PHỤ MẪU");
          roleScoreAdj = (compareChi(pTuTuc.idx, childE.chart.menhIdx).score + compareChi(cPhuMau.idx, parentE.chart.menhIdx).score) * 0.35;
          roleInsightVi = `Tương quan Gia đình (${getRelationMeta(parentE.person.relation).vi} – ${getRelationMeta(childE.person.relation).vi}): Cung Tử Tức của ${parentE.person.name} (${pTuTuc.chi}) giao ứng với Phụ Mẫu & Mệnh của ${childE.person.name} (${cPhuMau.chi}).`;
          roleInsightEn = `Family Bond (${getRelationMeta(parentE.person.relation).en} – ${getRelationMeta(childE.person.relation).en}): Parent Children-Palace (${pTuTuc.chi}) meets Child's Parents-Palace (${cPhuMau.chi}).`;
          strengthVi = `${elRel.vi} giúp thế hệ trước và sau truyền động lực & nâng đỡ tinh thần cho nhau.`;
          strengthEn = `${elRel.en} supports generational care and steady mentorship.`;
          cautionVi = "Khác biệt thế hệ thường nảy từ cách biểu đạt tình thương — tránh áp đặt kỳ vọng quá cứng nhắc.";
          cautionEn = "Respect generational styles—listen first before offering firm guidance.";
          adviceVi = "Khuyến khích tự chủ trong khuôn khổ an toàn và duy trì bữa cơm / cuộc trò chuyện gắn kết.";
          adviceEn = "Blend steady support with room for personal growth and open family dialogue.";
        } else if (isPartner) {
          const aTai = findPalaceByName(A.chart, "TÀI BẠCH");
          const bQuan = findPalaceByName(B.chart, "QUAN LỘC");
          roleScoreAdj = compareChi(aTai.idx, bQuan.idx).score * 0.5;
          roleInsightVi = `Tương quan Đối tác làm ăn: Trục Tài Bạch – Quan Lộc giữa ${A.person.name} (${A.chart.cucName}) và ${B.person.name} (${B.chart.cucName}) gặp khí ${elRel.vi}, bổ trợ vai trò chiến lược và thực thi.`;
          roleInsightEn = `Partnership Synastry: Financial & career palaces between ${A.person.name} and ${B.person.name} combine under ${elRel.en}.`;
          strengthVi = "Phân công rõ 1 người giữ tầm nhìn – đối ngoại, 1 người kiểm soát quy trình & dòng tiền sẽ rất ăn ý.";
          strengthEn = "Complementary execution when strategy and financial governance are cleanly split.";
          cautionVi = "Cần minh bạch hợp đồng, tỷ lệ quyền lợi và mốc nghiệm thu ngay từ đầu.";
          cautionEn = "Keep equity splits, KPIs, and written agreements crystal clear up front.";
          adviceVi = "Rất nên tận dụng các ngày Hoàng Đạo tương sinh để ký kết hoặc chốt kế hoạch quý.";
          adviceEn = "Schedule key signings on mutually supportive days for clean momentum.";
        } else {
          roleInsightVi = `Cộng hưởng Bản Mệnh: ${A.person.name} (${A.chart.napAm.vi}) và ${B.person.name} (${B.chart.napAm.vi}) tương tác qua ${elRel.vi} & ${chiMenhRel.vi}.`;
          roleInsightEn = `Chart Resonance: ${A.person.name} and ${B.person.name} interact via ${elRel.en} and ${chiMenhRel.en}.`;
          strengthVi = "Dễ đồng cảm và hỗ trợ lẫn nhau khi cùng chia sẻ mục tiêu chung.";
          strengthEn = "Natural mutual backing when pursuing aligned goals.";
          cautionVi = "Giữ giao tiếp thẳng thắn để không tích tụ suy đoán ngầm.";
          cautionEn = "Avoid silent assumptions—keep expectations transparent.";
          adviceVi = "Tận dụng thế mạnh Ngũ Hành bổ khuyết cho nhau trong công việc và đời sống.";
          adviceEn = "Balance each other's elemental strengths in day-to-day collaboration.";
        }

        const rawScore = 66 + elRel.score + chiYearRel.score * 0.55 + chiMenhRel.score * 0.45 + roleScoreAdj;
        const score = Math.max(30, Math.min(97, Math.round(rawScore)));
        const tone = isRival
          ? (score >= 70 ? "jade" : score >= 52 ? "gold" : "vermilion")
          : (score >= 76 ? "jade" : score >= 56 ? "gold" : "vermilion");
        const verdict = isRival
          ? (score >= 70 ? (isEn ? "FAVORABLE EDGE" : "THẾ CHỦ ĐỘNG") : score >= 52 ? (isEn ? "EVEN MATCH" : "NGANG TÀI NGANG SỨC") : (isEn ? "FORMIDABLE RIVAL" : "ĐỐI THỦ ĐÁNG GỜM"))
          : (score >= 76 ? (isEn ? "HIGH HARMONY" : "RẤT HÒA HỢP") : score >= 56 ? (isEn ? "COMPLEMENTARY" : "BỔ TRỢ ỔN") : (isEn ? "NEEDS PATIENCE" : "CẦN DUNG HÒA"));

        pairs.push({
          a: A.person,
          b: B.person,
          roleALabel: isEn ? `${rA.icon} ${rA.en}` : `${rA.icon} ${rA.vi}`,
          roleBLabel: isEn ? `${rB.icon} ${rB.en}` : `${rB.icon} ${rB.vi}`,
          score,
          tone,
          verdict,
          napAmRel: isEn ? elRel.en : elRel.vi,
          chiRel: isEn ? chiYearRel.en : chiYearRel.vi,
          menhChiRel: isEn ? chiMenhRel.en : chiMenhRel.vi,
          roleInsight: isEn ? roleInsightEn : roleInsightVi,
          strengths: isEn ? strengthEn : strengthVi,
          cautions: isEn ? cautionEn : cautionVi,
          advice: isEn ? adviceEn : adviceVi,
        });
      }
    }

    pairs.sort((x, y) => y.score - x.score);

    // Group dynamic synthesis when 3+ people selected
    let groupSummary = null;
    if (entries.length >= 3) {
      const counts = { Kim: 0, "Mộc": 0, "Thủy": 0, "Hỏa": 0, "Thổ": 0 };
      entries.forEach((e) => { counts[e.chart.napAm.hanh] = (counts[e.chart.napAm.hanh] || 0) + 1; });
      const missing = Object.keys(counts).filter((k) => counts[k] === 0);
      const dominant = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];

      // Bridge person = highest average harmony across everyone else
      const avgScores = entries.map((e) => {
        const myPairs = pairs.filter((p) => p.a.id === e.person.id || p.b.id === e.person.id);
        const avg = myPairs.reduce((acc, p) => acc + p.score, 0) / Math.max(1, myPairs.length);
        return { person: e.person, avg: Math.round(avg) };
      }).sort((a, b) => b.avg - a.avg);

      const bestPair = pairs[0];
      const tensionPair = pairs[pairs.length - 1];
      const avgGroup = Math.round(pairs.reduce((acc, p) => acc + p.score, 0) / pairs.length);

      groupSummary = {
        avgScore: avgGroup,
        counts,
        dominantLabel: isEn ? HANH_EN[dominant] : dominant,
        missingLabels: missing.map((k) => (isEn ? HANH_EN[k] : k)),
        bridgePerson: avgScores[0],
        bestPair,
        tensionPair,
        strategyText: isEn
          ? `${avgScores[0].person.name} acts as the natural coordinator (${avgScores[0].avg}% avg resonance). The group leans toward ${HANH_EN[dominant]}${missing.length ? `; consciously add habits or environments symbolizing ${missing.map((k) => HANH_EN[k]).join(", ")} for full balance.` : " — all five elements circulate cleanly!"}`
          : `${avgScores[0].person.name} là cầu nối trung tâm tự nhiên của nhóm (hòa hợp TB ${avgScores[0].avg}%). Nhóm vượng hành ${dominant}${missing.length ? `; nên bổ sung thêm màu sắc/thời điểm thuộc hành ${missing.join(", ")} để mạch tương sinh thông suốt.` : " — hội tụ đủ Ngũ Hành Kim Mộc Thủy Hỏa Thổ khép kín rất hiếm!"}`,
      };
    }

    return { pairs, groupSummary };
  }

  /* =================================================================
     EXPANDED DAILY VÍA ENGINE (LOVE • CAREER • DO/DONT • TIMING • 7 DAYS)
     ================================================================= */
  function buildDailyViaExtended(ctxObj, lang) {
    const isEn = lang === "en";
    const { profile, chart, liveSS, natalSS, score, hits, dayCanIdx, dayChiIdx, lifePath, personalDay, now, computeSolarSystemFn } = ctxObj;
    const dayChi = CHI[dayChiIdx];
    const dayCan = CAN[dayCanIdx];
    const dayHanh = NGU_HANH_CAN[dayCanIdx];
    const menhElRel = compareElements(dayHanh, chart ? chart.napAm.hanh : "Thổ");
    const dayChiMenhRel = compareChi(dayChiIdx, chart ? chart.yearChiIdx : 0);

    // Venus & Moon for Love; Sun, Mercury, Mars, Jupiter for Career
    const loveHits = (hits || []).filter((h) => h.tk === "Venus" || h.tk === "Moon" || h.nk === "Venus" || h.nk === "Moon");
    const careerHits = (hits || []).filter((h) => h.tk === "Sun" || h.tk === "Mercury" || h.tk === "Mars" || h.tk === "Jupiter" || h.tk === "Saturn");

    let loveDelta = 0;
    loveHits.forEach((h) => { loveDelta += h.aspect.pts * 0.65; });
    loveDelta += dayChiMenhRel.score * 0.5;
    const loveScore = Math.max(28, Math.min(97, Math.round(score * 0.55 + 31 + loveDelta)));

    let careerDelta = 0;
    careerHits.forEach((h) => { careerDelta += h.aspect.pts * 0.65; });
    careerDelta += menhElRel.score * 0.65;
    const careerScore = Math.max(28, Math.min(97, Math.round(score * 0.55 + 31 + careerDelta)));

    const love = {
      score: loveScore,
      tag: loveScore >= 76 ? (isEn ? "ROMANTIC FLOW" : "ĐÀO HOA SÁNG") : loveScore >= 56 ? (isEn ? "WARM & STEADY" : "ÊM DỊU") : (isEn ? "HANDLE GENTLY" : "CẦN KHÉO LÉO"),
      summary: isEn
        ? (loveScore >= 76
            ? `Venus & Moon harmonics boost warmth today (${dayCan} ${dayChi}). Great day for heartfelt talks, dates, and repairing small gaps.`
            : loveScore >= 56
              ? `Calm emotional rhythm today. Small thoughtful gestures land much better than grand promises.`
              : `Sensitive emotional aspects call for extra patience—pause before reacting to sharp tones or delayed replies.`)
        : (loveScore >= 76
            ? `Sao Kim & Mặt Trăng chiếu thuận kết hợp ngày ${dayCan} ${dayChi}: sức hút tự nhiên vượng, rất hợp hẹn hò, bày tỏ hoặc hâm nóng tình cảm.`
            : loveScore >= 56
              ? `Nhịp tình cảm bình ổn, êm ái. Sự lắng nghe chân thành và những hành động quan tâm nhỏ mang lại điểm cộng lớn hơn lời nói hoa mỹ.`
              : `Góc chiếu cảm xúc hơi nhạy cảm: dễ suy diễn hoặc nóng nảy vì chuyện nhỏ—nên giữ sự dịu dàng và tránh cãi vã qua tin nhắn.`),
      singleTip: isEn
        ? (loveScore >= 70 ? "Say yes to social invites or strike up a relaxed chat." : "Focus on self-care and joyful hobbies—magnetic calm wins.")
        : (loveScore >= 70 ? "Độc thân: Dễ gặp người hợp gu khi đi giao lưu, cà phê hoặc qua bạn bè giới thiệu." : "Độc thân: Dành năng lượng chăm chút bản thân, chưa cần vội đặt kỳ vọng hôm nay."),
      coupleTip: isEn
        ? (loveScore >= 70 ? "Plan an unhurried dinner or shared walk tonight." : "Skip heavy topics tonight—choose comfort and warmth.")
        : (loveScore >= 70 ? "Có đôi: Rất hợp lên lịch đi ăn tối hoặc bàn kế hoạch chung ngắn hạn." : "Có đôi: Nhường nhau một bước khi trái ý, tránh lôi chuyện cũ ra nhắc lại."),
    };

    const career = {
      score: careerScore,
      tag: careerScore >= 76 ? (isEn ? "HIGH MOMENTUM" : "BỨT PHÁ MẠNH") : careerScore >= 56 ? (isEn ? "STEADY EXECUTION" : "VỮNG NHỊP") : (isEn ? "PLAY DEFENSE" : "GIỮ AN TOÀN"),
      summary: isEn
        ? (careerScore >= 76
            ? `Strong ${menhElRel.en} alignment empowers pitching, closing contracts, and high-visibility deliverables today.`
            : careerScore >= 56
              ? `Good traction for clearing backlogs, organizing budgets, and syncing calmly with teammates.`
              : `Avoid impulsive pivots or unverified deals today; audit numbers twice and guard against hidden delays.`)
        : (careerScore >= 76
            ? `Ngũ hành ngày (${menhElRel.vi}) nâng đỡ cung Quan Lộc: đầu óc sắc bén, hợp trình bày ý tưởng, đàm phán và chốt KPI trọng điểm.`
            : careerScore >= 56
              ? `Năng lượng ổn định cho rà soát hồ sơ, hoàn thiện việc tồn đọng và phối hợp nhịp nhàng với cộng sự.`
              : `Tránh quyết định mạo hiểm, ký giấy tờ vội vàng hoặc chi tiền lớn theo cảm hứng; nên kiểm tra kỹ số liệu trước khi gửi.`),
      workTip: isEn
        ? (careerScore >= 70 ? "Tackle your hardest strategic task first thing inside your Golden Window." : "Close out small admin loops so tomorrow starts lighter.")
        : (careerScore >= 70 ? "Công việc: Ưu tiên việc khó/gặp sếp hoặc đối tác ngay trong khung giờ Hoàng Đạo." : "Công việc: Chốt gọn việc tồn, hạn chế nhận thêm việc phát sinh sát giờ nghỉ."),
      financeTip: isEn
        ? (careerScore >= 72 ? "Favorable for structured investments & invoicing." : "Hold cash, review subscriptions, skip FOMO buys.")
        : (careerScore >= 72 ? "Tài chính: Hợp thu hồi công nợ, chốt báo giá và lên kế hoạch dòng tiền." : "Tài chính: Giữ tiền mặt, tránh mua sắm cảm tính hoặc cho vay vội trong ngày."),
    };

    const dos = isEn ? [
      score >= 72 ? "Make 1 bold outreach, proposal, or pitch during your peak Hoàng Đạo window." : "Finish 1 high-priority task cleanly before afternoon fatigue sets in.",
      loveScore >= 68 ? "Schedule genuine 1-on-1 quality conversation with your partner, family, or close friend." : "Use calm, appreciative phrasing in messages—it unlocks cooperation fast.",
      `Wear or accent with ${ctxObj.color.en} (${ctxObj.color.enTip}) to harmonize today's ${dayHanh} energy.`,
      "Spend 15 quiet minutes tonight resetting your top 3 priorities for tomorrow.",
    ] : [
      score >= 72 ? "Chủ động chốt 1 cuộc hẹn quan trọng, gửi đề xuất hoặc ký kết trong khung giờ Hoàng Đạo." : "Hoàn thành dứt điểm 1 đầu việc cốt lõi còn dang dở trước khi hết giờ chiều.",
      loveScore >= 68 ? "Dành thời gian trò chuyện ấm áp với người thương / gia đình để tăng kết nối và nhận tin vui." : "Giữ giọng điệu mềm mỏng, nhắn tin rõ ý để tránh hiểu lầm trong giao tiếp.",
      `Ưu tiên trang phục hoặc phụ kiện tông ${ctxObj.color.name} (${ctxObj.color.tip}) để cân bằng hành ${dayHanh}.`,
      "Dành 15 phút buổi tối rà lại ngân sách và sắp xếp gọn 3 ưu tiên cho ngày mai.",
    ];

    const donts = isEn ? [
      "Avoid arguing or making emotional ultimatums during Hắc Đạo low-energy windows.",
      careerScore < 65 ? "Do not sign blind financial commitments or leap into high-risk trades today." : "Don't overcommit to too many side tasks that dilute your main win.",
      "Do not neglect hydration, posture breaks, or late-night screen overstimulation.",
      "Avoid gossip or sharing unfinished confidential plans too early.",
    ] : [
      "Tránh tranh cãi nóng vội, nói lời nặng nề hoặc chốt quyết định lớn vào khung giờ Hắc Đạo.",
      careerScore < 65 ? "Không xuống tiền đầu tư theo tin đồn, không cho vay/ký hợp đồng thiếu điều khoản rõ ràng." : "Đừng ôm đồm quá nhiều đầu việc phụ làm phân tán khỏi mục tiêu chính.",
      "Tránh thức quá khuya, bỏ bữa hoặc lái xe lúc đang mất tập trung / căng thẳng.",
      "Không tiết lộ kế hoạch tài chính hay dự án chưa thành hình cho người thiếu tin cậy.",
    ];

    // Today's 4 Hoàng Đạo / Hắc Đạo Hour Windows (traditional Thanh Long / Minh Đường / Kim Quỹ / Tư Mệnh vs Hắc Đạo by Day Chi % 6)
    const hdSets = [
      [0, 1, 3, 6, 8, 9],
      [2, 3, 5, 8, 10, 11],
      [0, 1, 4, 5, 7, 10],
      [0, 2, 3, 6, 7, 9],
      [2, 4, 5, 8, 9, 11],
      [1, 4, 6, 7, 10, 11],
    ];
    const hdBranches = new Set(hdSets[dayChiIdx % 6]);
    const hourWindowsSpec = [
      { idx: 4, range: "07:00 – 09:00", branch: "Thìn" },
      { idx: 5, range: "09:00 – 11:00", branch: "Tỵ" },
      { idx: 7, range: "13:00 – 15:00", branch: "Mùi" },
      { idx: 8, range: "15:00 – 17:00", branch: "Thân" },
      { idx: 10, range: "19:00 – 21:00", branch: "Tuất" },
    ];
    const todayWindows = hourWindowsSpec.map((hw) => {
      const isGood = hdBranches.has(hw.idx);
      const isGolden = hw.range.startsWith(ctxObj.goldenHour.slice(0, 2));
      return {
        range: hw.range,
        branch: hw.branch,
        isGood,
        isGolden,
        badge: isGolden
          ? (isEn ? "★ GOLDEN HOUR" : "★ ĐẠI CÁT")
          : (isGood ? (isEn ? "Hoàng Đạo" : "Hoàng Đạo") : (isEn ? "Hắc Đạo • Caution" : "Hắc Đạo • Nên né")),
        note: isGolden
          ? (isEn ? "Top window for launches, pitches & departures." : "Khung giờ đẹp nhất ngày: hợp xuất hành, gặp đối tác, chốt việc.")
          : (isGood
              ? (hw.idx >= 10
                  ? (isEn ? "Ideal for dates, family dinners & calm planning." : "Thuận lợi cho hẹn hò, sum họp gia đình & nghỉ ngơi nạp năng lượng.")
                  : (isEn ? "Smooth window for calls, paperwork & teamwork." : "Thuận lợi trao đổi công việc, xử lý giấy tờ & giao dịch."))
              : (isEn ? "Slower focus—stick to routine tasks & avoid disputes." : "Khí trường nhiễu nhẹ: làm việc quen tay, tránh tranh luận hay ký kết vội.")),
      };
    });

    // Next 7 Days Forecast using real SolarSystem transits + Can Chi + Personal Day
    const upcomingDays = [];
    for (let offset = 1; offset <= 7; offset++) {
      const fDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12, 0, 0);
      const fSS = computeSolarSystemFn(fDate, profile.lat || 10.82, profile.lon || 106.63);
      const jdF = Math.floor((fDate.getTime() / 86400000) + 2440587.5 + 0.5);
      const fCanIdx = (jdF + 9) % 10;
      const fChiIdx = (jdF + 1) % 12;
      const fHanh = NGU_HANH_CAN[fCanIdx];
      const elR = compareElements(fHanh, chart ? chart.napAm.hanh : "Thổ");
      const chiR = compareChi(fChiIdx, chart ? chart.yearChiIdx : 0);

      let fCareer = 62 + elR.score;
      let fLove = 62 + chiR.score * 0.8;
      if (fSS && natalSS && natalSS.bodies) {
        ["Sun", "Jupiter", "Mercury"].forEach((pk) => {
          const diff = Math.abs((((fSS.bodies[pk].lon - natalSS.bodies.Sun.lon) + 540) % 360) - 180);
          if (Math.abs(diff - 120) < 12 || diff < 12 || Math.abs(diff - 60) < 10) fCareer += 9;
          else if (Math.abs(diff - 90) < 10 || Math.abs(diff - 180) < 10) fCareer -= 6;
        });
        ["Venus", "Moon"].forEach((pk) => {
          const diff = Math.abs((((fSS.bodies[pk].lon - natalSS.bodies.Venus.lon) + 540) % 360) - 180);
          if (Math.abs(diff - 120) < 15 || diff < 15 || Math.abs(diff - 60) < 12) fLove += 10;
          else if (Math.abs(diff - 90) < 10 || Math.abs(diff - 180) < 10) fLove -= 6;
        });
      }
      fCareer = Math.max(35, Math.min(96, Math.round(fCareer)));
      fLove = Math.max(35, Math.min(96, Math.round(fLove)));
      const fOverall = Math.round((fCareer + fLove) * 0.5);

      let focusVi = "Ổn định & Tích lũy";
      let focusEn = "Steady & Organize";
      if (fOverall >= 78 && fCareer >= fLove) {
        focusVi = "🚀 Đại cát Sự nghiệp & Ký kết";
        focusEn = "🚀 Peak Career & Signings";
      } else if (fLove >= 76) {
        focusVi = "❤️ Vượng Tình duyên & Hẹn hò";
        focusEn = "❤️ Peak Romance & Bonding";
      } else if (fCareer >= 74) {
        focusVi = "💰 Tốt Tài lộc & Giao dịch";
        focusEn = "💰 Favorable Finance & Deals";
      } else if (fOverall < 56) {
        focusVi = "🛡️ Ngày Cần Thận Trọng";
        focusEn = "🛡️ Quiet & Careful Day";
      }

      upcomingDays.push({
        offset,
        dateLabel: fDate.toLocaleDateString(isEn ? "en-US" : "vi-VN", { weekday: "short", day: "2-digit", month: "2-digit" }),
        canChi: `${CAN[fCanIdx]} ${CHI[fChiIdx]}`,
        hanh: isEn ? HANH_EN[fHanh] : fHanh,
        score: fOverall,
        careerScore: fCareer,
        loveScore: fLove,
        focusLabel: isEn ? focusEn : focusVi,
        tip: isEn
          ? (fOverall >= 75 ? "Ideal window for major moves, pitches, or outings." : fOverall < 56 ? "Postpone high-stakes talks; focus on prep & rest." : "Smooth for steady routines and follow-ups.")
          : (fOverall >= 75 ? "Rất nên đặt lịch gặp quan trọng, khởi động dự án hoặc xuất hành." : fOverall < 56 ? "Nên dời việc lớn sang ngày sáng hơn; ưu tiên dưỡng sức & rà soát." : "Hợp duy trì tiến độ công việc đều và chăm sóc kết nối."),
      });
    }

    const bestCareer = [...upcomingDays].sort((a, b) => b.careerScore - a.careerScore)[0];
    const bestLove = [...upcomingDays].sort((a, b) => b.loveScore - a.loveScore)[0];
    const bestOverall = [...upcomingDays].sort((a, b) => b.score - a.score)[0];

    return {
      love,
      career,
      dos,
      donts,
      todayWindows,
      upcomingDays,
      highlights: {
        bestOverall,
        bestCareer,
        bestLove,
      },
    };
  }

  global.SkyTuViEngine = {
    RELATIONS,
    getRelationMeta,
    computeEnhancedChart,
    buildPalaceReading,
    buildDetailedReading,
    analyzeRelationships,
    buildDailyViaExtended,
  };
})(window);
