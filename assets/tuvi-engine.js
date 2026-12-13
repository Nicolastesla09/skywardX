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

  /* =================================================================
     ENGLISH GLOSSARY (display only; the chart math keeps Vietnamese names)
     One table shared by the grid, the cards, the readings and Tương Quan.
     ================================================================= */
  const PALACE_EN_NAME = {
    "MỆNH": "Life", "PHỤ MẪU": "Parents", "PHÚC ĐỨC": "Fortune", "ĐIỀN TRẠCH": "Property",
    "QUAN LỘC": "Career", "NÔ BỘC": "Friends", "THIÊN DI": "Travel", "TẬT ÁCH": "Health",
    "TÀI BẠCH": "Wealth", "TỬ TỨC": "Children", "PHU THÊ": "Spouse", "HUYNH ĐỆ": "Siblings",
  };
  const PALACE_VI_TITLE = {
    "MỆNH": "Mệnh", "PHỤ MẪU": "Phụ Mẫu", "PHÚC ĐỨC": "Phúc Đức", "ĐIỀN TRẠCH": "Điền Trạch",
    "QUAN LỘC": "Quan Lộc", "NÔ BỘC": "Nô Bộc", "THIÊN DI": "Thiên Di", "TẬT ÁCH": "Tật Ách",
    "TÀI BẠCH": "Tài Bạch", "TỬ TỨC": "Tử Tức", "PHU THÊ": "Phu Thê", "HUYNH ĐỆ": "Huynh Đệ",
  };
  const STAR_EN = {
    "Tử Vi": "Emperor", "Thiên Cơ": "Strategist", "Thái Dương": "Sun", "Vũ Khúc": "Finance",
    "Thiên Đồng": "Harmony", "Liêm Trinh": "Integrity", "Thiên Phủ": "Treasury", "Thái Âm": "Moon",
    "Tham Lang": "Greedy Wolf", "Cự Môn": "Great Gate", "Thiên Tướng": "Minister", "Thiên Lương": "Elder",
    "Thất Sát": "Seven Killings", "Phá Quân": "Army Breaker",
    "Lộc Tồn": "Wealth Keeper", "Kình Dương": "Goat Blade", "Đà La": "Hindrance", "Tả Phù": "Left Aide",
    "Hữu Bật": "Right Aide", "Văn Xương": "Scholar", "Văn Khúc": "Artist", "Địa Không": "Earth Void",
    "Địa Kiếp": "Earth Robbery", "Thiên Mã": "Sky Horse", "Đào Hoa": "Peach Blossom", "Hồng Loan": "Red Phoenix",
    "Thiên Khôi": "Noble Patron", "Thiên Việt": "Noble Helper", "Thiên Hỷ": "Heavenly Joy",
    "Cô Thần": "Lone Star", "Quả Tú": "Widow Star",
  };
  const CHI_EN = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
  const CAN_EL_EN = ["Wood", "Wood", "Fire", "Fire", "Earth", "Earth", "Metal", "Metal", "Water", "Water"];
  const CAN_YY_EN = ["Yang Wood", "Yin Wood", "Yang Fire", "Yin Fire", "Yang Earth", "Yin Earth", "Yang Metal", "Yin Metal", "Yang Water", "Yin Water"];
  const TRANG_SINH_EN = {
    "Tràng Sinh": "Birth", "Mộc Dục": "Bath", "Quan Đới": "Coming of Age", "Lâm Quan": "Officialdom",
    "Đế Vượng": "Prosperity", "Suy": "Decline", "Bệnh": "Illness", "Tử": "Death", "Mộ": "Tomb",
    "Tuyệt": "Extinction", "Thai": "Conception", "Dưỡng": "Nurture",
  };
  const CUC_EN = {
    "Thủy Nhị Cục": "Water-2 Bureau", "Mộc Tam Cục": "Wood-3 Bureau", "Kim Tứ Cục": "Metal-4 Bureau",
    "Thổ Ngũ Cục": "Earth-5 Bureau", "Hỏa Lục Cục": "Fire-6 Bureau",
  };
  // [short badge, English name]
  const TU_HOA_EN = {
    "Hóa Lộc": ["Lu", "Abundance (Lu)"], "Hóa Quyền": ["Qn", "Power (Qn)"],
    "Hóa Khoa": ["Ke", "Fame (Ke)"], "Hóa Kỵ": ["Ji", "Obstacle (Ji)"],
  };
  const TUAN_TRIET_EN = { "Tuần": "Void (Tuan)", "Triệt": "Cut-off (Triet)" };

  // Terms replaced inside English sentences (whole words, longest first).
  const EN_TERMS = (() => {
    const m = {};
    Object.keys(PALACE_EN_NAME).forEach((k) => { m[k] = PALACE_EN_NAME[k].toUpperCase(); m[PALACE_VI_TITLE[k]] = PALACE_EN_NAME[k]; });
    Object.assign(m, STAR_EN, CUC_EN, TRANG_SINH_EN);
    Object.keys(TU_HOA_EN).forEach((k) => { m[k] = TU_HOA_EN[k][1]; });
    Object.assign(m, {
      "Tuần": "Void", "Triệt": "Cut-off", "Tuần Không": "Void", "Triệt Không": "Cut-off",
      "Vô Chính Diệu": "No Major Star", "vô chính diệu": "no major star",
      "Đại Vận": "Major Decade", "Đại vận": "Major decade", "đại vận": "major decade",
      "Lưu Niên": "Annual Year", "lưu niên": "annual year", "Thái Tuế": "Year Lord",
      "Tam Hợp": "Trine", "tam hợp": "trine", "Xung Chiếu": "Opposite", "xung chiếu": "opposition",
      "Nhị Hợp": "Six-Harmony", "nhị hợp": "six-harmony", "Lục Hợp": "Six-Harmony", "lục hợp": "six-harmony",
      "Lục Xung": "Six-Clash", "lục xung": "six-clash", "Lục Hại": "Six-Harm", "lục hại": "six-harm",
      "Tương Hình": "Mutual Punishment", "tương hình": "mutual punishment", "Tự Hình": "Self-Punishment", "tự hình": "self-punishment",
      "Bán Tam Hội": "Partial Directional Trio", "bán tam hội": "partial directional trio", "Tam Hội": "Directional Trio", "tam hội": "directional trio",
      "Nạp Âm": "Nayin", "Tứ Hóa": "Four Transformations", "Hoàng Đạo": "Auspicious", "Hắc Đạo": "Inauspicious",
      "Âm Dương": "Yin–Yang", "Cung Thân": "Body Palace", "Tử Vi Đẩu Số": "Purple Star Astrology",
      "Miếu": "Exalted", "Vượng": "Strong", "Đắc": "Good", "Hãm": "Weakened",
    });
    Object.keys(HANH_EN).forEach((k) => { m[k] = HANH_EN[k]; });
    CHI.forEach((c, i) => { m[c] = CHI_EN[i]; });
    return m;
  })();
  const LETTER = "A-Za-z\\u00C0-\\u024F\\u1E00-\\u1EFF";
  const EN_TERM_RE = (() => {
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const keys = Object.keys(EN_TERMS).sort((a, b) => b.length - a.length).map(esc);
    return new RegExp(`(^|[^${LETTER}])(${keys.join("|")})(?=[^${LETTER}]|$)`, "g");
  })();
  const CAN_CHI_RE = new RegExp(`(^|[^${LETTER}])(${CAN.join("|")}) (${CHI.join("|")})(?=[^${LETTER}]|$)`, "g");

  // Turns the Vietnamese Tử Vi terms left in an English sentence into English. `protect` = strings never touched (people's names).
  function enText(str, protect) {
    if (typeof str !== "string" || !str) return str;
    let s = str;
    const keep = [];
    (protect || []).filter(Boolean).sort((a, b) => b.length - a.length).forEach((name) => {
      if (!s.includes(name)) return;
      s = s.split(name).join(`\u0000${keep.length}\u0000`);
      keep.push(name);
    });
    s = s.replace(CAN_CHI_RE, (m, pre, c, ch) => `${pre}${CAN_EL_EN[CAN.indexOf(c)]} ${CHI_EN[CHI.indexOf(ch)]}`);
    // Run twice so a term right after another (sharing one separator) is also caught.
    for (let k = 0; k < 2; k++) s = s.replace(EN_TERM_RE, (m, pre, term) => pre + EN_TERMS[term]);
    return s.replace(/\u0000(\d+)\u0000/g, (m, i) => keep[Number(i)]);
  }
  const EN_SKIP_KEYS = new Set(["palace", "a", "b", "person", "e", "c", "chart"]);
  function deepEn(obj, protect) {
    if (typeof obj === "string") return enText(obj, protect);
    if (Array.isArray(obj)) return obj.map((x) => deepEn(x, protect));
    if (obj && typeof obj === "object" && Object.getPrototypeOf(obj) === Object.prototype) {
      const out = {};
      Object.keys(obj).forEach((k) => { out[k] = EN_SKIP_KEYS.has(k) ? obj[k] : deepEn(obj[k], protect); });
      return out;
    }
    return obj;
  }
  const TV_EN = {
    palace: (n) => PALACE_EN_NAME[n] || n,
    palaceVi: (n) => PALACE_VI_TITLE[n] || n,
    palaceOrig: (n) => `${PALACE_EN_NAME[n] || n} · ${PALACE_VI_TITLE[n] || n}`,
    star: (s) => STAR_EN[s] || s,
    chi: (c) => { const i = typeof c === "number" ? c : CHI.indexOf(c); return i >= 0 ? CHI_EN[i] : c; },
    stem: (cIdx) => { const i = typeof cIdx === "number" ? ((cIdx % 10) + 10) % 10 : CAN.indexOf(cIdx); return i >= 0 ? CAN_YY_EN[i] : cIdx; },
    yearCanChi: (canIdx, chiIdx) => `${CAN_EL_EN[((canIdx % 10) + 10) % 10]} ${CHI_EN[((chiIdx % 12) + 12) % 12]}`,
    canChiShort: (s) => enText(s),
    trangSinh: (s) => TRANG_SINH_EN[s] || s,
    cuc: (s) => CUC_EN[s] || s,
    tuHoa: (s) => (TU_HOA_EN[s] ? TU_HOA_EN[s][1] : s),
    tuHoaBadge: (s) => (TU_HOA_EN[s] ? TU_HOA_EN[s][0] : s),
    tuanTriet: (s) => TUAN_TRIET_EN[s] || s,
    hanh: (s) => HANH_EN[s] || s,
    bright: (tag) => ({ M: "Exalted", V: "Strong", "Đ": "Good", B: "Neutral", H: "Weakened" }[tag] || "Neutral"),
    text: enText,
    deep: deepEn,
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

  // 16 structured occupation groups for profile & Quan Lộc alignment
  const OCCUPATIONS = [
    {
      id: "engineering", icon: "⚙️",
      vi: "Kỹ sư / Kỹ thuật", en: "Engineering & Technical",
      affinityStars: ["Thiên Cơ", "Vũ Khúc", "Thất Sát", "Phá Quân", "Cự Môn"],
      supportiveSubStars: ["Văn Xương", "Thiên Khôi", "Thiên Việt", "Tả Phù"],
      elements: ["Kim", "Thủy"],
      strengthVi: "tư duy hệ thống, giải quyết vấn đề kỹ thuật và độ bền kỷ luật",
      strengthEn: "systematic problem-solving, precision, and disciplined execution",
      adviceVi: "Phát huy thế mạnh thiết kế kiến trúc hệ thống hoặc dẫn dắt kỹ thuật chuyên sâu thay vì chỉ làm thao tác lặp lại.",
      adviceEn: "Lean into systems architecture or deep technical leadership rather than purely repetitive tasks.",
    },
    {
      id: "it", icon: "💻",
      vi: "Công nghệ thông tin (CNTT)", en: "Information Technology (IT)",
      affinityStars: ["Thiên Cơ", "Phá Quân", "Cự Môn", "Vũ Khúc", "Thái Dương"],
      supportiveSubStars: ["Văn Xương", "Văn Khúc", "Thiên Mã", "Thiên Khôi"],
      elements: ["Thủy", "Hỏa"],
      strengthVi: "xoay chuyển logic nhanh, bắt nhịp công nghệ mới và tư duy tối ưu",
      strengthEn: "rapid logical abstraction, adaptability to new tech, and optimization drive",
      adviceVi: "Kết hợp chuyên môn kỹ thuật với sản phẩm hoặc truyền đạt rõ ràng sẽ mở rộng đường lên vai trò chủ chốt.",
      adviceEn: "Pair technical depth with product thinking or clear communication to unlock senior leverage.",
    },
    {
      id: "business", icon: "📊",
      vi: "Kinh doanh / Quản trị", en: "Business & Management",
      affinityStars: ["Tử Vi", "Thiên Phủ", "Tham Lang", "Thiên Tướng", "Thái Dương"],
      supportiveSubStars: ["Tả Phù", "Hữu Bật", "Lộc Tồn", "Thiên Mã"],
      elements: ["Thổ", "Hỏa"],
      strengthVi: "tổ chức con người, nhìn đại cục, nắm bắt cơ hội và mở rộng thị trường",
      strengthEn: "people orchestration, big-picture vision, opportunity sensing, and scaling teams",
      adviceVi: "Chú trọng phân quyền rành mạch và giữ kỷ luật tài chính bên cạnh tốc độ tăng trưởng.",
      adviceEn: "Pair growth ambition with clear delegation and disciplined financial guardrails.",
    },
    {
      id: "finance", icon: "💰",
      vi: "Tài chính / Kế toán / Ngân hàng", en: "Finance, Accounting & Banking",
      affinityStars: ["Vũ Khúc", "Thiên Phủ", "Thái Âm", "Liêm Trinh", "Tử Vi"],
      supportiveSubStars: ["Lộc Tồn", "Thiên Khôi", "Văn Xương", "Tả Phù"],
      elements: ["Kim", "Thổ"],
      strengthVi: "tính cẩn trọng với con số, giữ kho tài chính và quản trị rủi ro",
      strengthEn: "rigor with numbers, capital stewardship, and measured risk management",
      adviceVi: "Đặt quy trình kiểm soát lên hàng đầu ở giai đoạn xung sát để giữ uy tín và thành quả tích lũy.",
      adviceEn: "Rely on strict verification checklists during volatile phases to protect hard-won gains.",
    },
    {
      id: "education", icon: "🎓",
      vi: "Giáo dục / Nghiên cứu", en: "Education & Research",
      affinityStars: ["Thiên Lương", "Thiên Cơ", "Cự Môn", "Thái Dương", "Thiên Đồng"],
      supportiveSubStars: ["Văn Xương", "Văn Khúc", "Thiên Khôi", "Thiên Việt"],
      elements: ["Mộc", "Hỏa"],
      strengthVi: "đào sâu tri thức, truyền đạt mạch lạc, nâng đỡ và cố vấn người khác",
      strengthEn: "deep inquiry, structured teaching, mentorship, and enduring credibility",
      adviceVi: "Chọn chuyên ngành mũi nhọn để viết, giảng dạy hoặc công bố công trình giúp danh tiếng đi đường dài.",
      adviceEn: "Focus on a clear specialty for publishing, teaching, or long-term advisory prestige.",
    },
    {
      id: "healthcare", icon: "🩺",
      vi: "Y tế / Chăm sóc sức khỏe", en: "Healthcare & Medicine",
      affinityStars: ["Thiên Lương", "Thái Âm", "Thiên Đồng", "Thiên Cơ", "Thiên Tướng"],
      supportiveSubStars: ["Thiên Khôi", "Thiên Việt", "Tả Phù", "Hữu Bật"],
      elements: ["Mộc", "Thủy"],
      strengthVi: "sự tận tâm, tinh tế chẩn đoán, lòng trắc ẩn và khả năng giữ bình tĩnh",
      strengthEn: "careful observation, steady compassion, and calm focus under pressure",
      adviceVi: "Giữ nhịp nghỉ ngơi điều độ để không kiệt sức khi gánh trách nhiệm chăm sóc người khác.",
      adviceEn: "Guard personal recovery cycles carefully so caring for others does not drain your reserves.",
    },
    {
      id: "public", icon: "🏛️",
      vi: "Công chức / Hành chính / Pháp lý", en: "Civil Service, Admin & Law",
      affinityStars: ["Tử Vi", "Thiên Tướng", "Liêm Trinh", "Cự Môn", "Thiên Lương"],
      supportiveSubStars: ["Văn Xương", "Thiên Khôi", "Thiên Việt", "Tả Phù"],
      elements: ["Thổ", "Kim"],
      strengthVi: "trọng nguyên tắc, xử lý văn bản chặt chẽ và giữ chuẩn mực công vụ",
      strengthEn: "procedural integrity, sharp policy reading, and steady institutional trust",
      adviceVi: "Minh bạch hồ sơ và giữ thái độ mềm dẻo trong phối hợp liên phòng ban giúp đường tiến thân êm thuận.",
      adviceEn: "Keep documentation airtight and pair firmness on rules with diplomatic communication.",
    },
    {
      id: "defense", icon: "🛡️",
      vi: "Quân đội / Công an / An ninh", en: "Military, Police & Security",
      affinityStars: ["Thất Sát", "Liêm Trinh", "Vũ Khúc", "Thiên Tướng", "Phá Quân"],
      supportiveSubStars: ["Kình Dương", "Thiên Khôi", "Tả Phù", "Hữu Bật"],
      elements: ["Kim", "Hỏa"],
      strengthVi: "kỷ luật thép, gan dạ xử lý tình huống khẩn cấp và tinh thần trách nhiệm",
      strengthEn: "iron discipline, decisiveness in crisis, and steadfast sense of duty",
      adviceVi: "Rèn sự bình tĩnh trước khi ra lệnh và lắng nghe thông tin đa chiều ở các bước ngoặt.",
      adviceEn: "Balance swift command with deliberate verification before acting at high-stakes turns.",
    },
    {
      id: "arts", icon: "🎨",
      vi: "Nghệ thuật / Thiết kế / Sáng tạo", en: "Arts, Design & Creative",
      affinityStars: ["Tham Lang", "Thiên Đồng", "Thái Âm", "Liêm Trinh", "Phá Quân"],
      supportiveSubStars: ["Văn Khúc", "Đào Hoa", "Hồng Loan", "Thiên Hỷ"],
      elements: ["Mộc", "Thủy"],
      strengthVi: "cảm quan thẩm mỹ, chiều sâu cảm xúc và sức sáng tạo không rập khuôn",
      strengthEn: "aesthetic intuition, emotional range, and original creative voice",
      adviceVi: "Tạo nhịp làm việc đều đặn để ý tưởng nghệ thuật kết tinh thành tác phẩm và giá trị thương mại bền vững.",
      adviceEn: "Anchor inspiration inside consistent studio habits so creative gifts build lasting value.",
    },
    {
      id: "media", icon: "📣",
      vi: "Truyền thông / Marketing / Nội dung", en: "Media, Marketing & Content",
      affinityStars: ["Thái Dương", "Cự Môn", "Tham Lang", "Thiên Cơ", "Liêm Trinh"],
      supportiveSubStars: ["Văn Khúc", "Văn Xương", "Đào Hoa", "Thiên Mã"],
      elements: ["Hỏa", "Thủy"],
      strengthVi: "khả năng kể chuyện, nắm bắt tâm lý công chúng và lan tỏa thông điệp",
      strengthEn: "storytelling, audience intuition, persuasion, and cultural reach",
      adviceVi: "Kiểm chứng thông tin kỹ trước khi phát ngôn để vừa nổi bật sức ảnh hưởng vừa tránh thị phi.",
      adviceEn: "Fact-check boldly before publishing so high visibility builds credibility without friction.",
    },
    {
      id: "construction", icon: "🏗️",
      vi: "Xây dựng / Kiến trúc / Bất động sản", en: "Construction, Architecture & Real Estate",
      affinityStars: ["Thiên Phủ", "Thái Âm", "Vũ Khúc", "Phá Quân", "Thất Sát"],
      supportiveSubStars: ["Lộc Tồn", "Tả Phù", "Hữu Bật", "Thiên Mã"],
      elements: ["Thổ", "Kim"],
      strengthVi: "tầm nhìn tài sản dài hạn, chịu áp lực công trình và quản trị nguồn lực lớn",
      strengthEn: "long-horizon asset sense, structural execution, and physical resource management",
      adviceVi: "Đọc kỹ pháp lý và dòng tiền từng giai đoạn, tránh dàn trải vốn quá nhanh khi thị trường biến động.",
      adviceEn: "Verify legal terms and cash-flow buffers carefully rather than over-leveraging during swings.",
    },
    {
      id: "agriculture", icon: "🌱",
      vi: "Nông nghiệp / Lâm nghiệp / Môi trường", en: "Agriculture, Forestry & Environment",
      affinityStars: ["Thiên Đồng", "Thiên Phủ", "Thái Âm", "Thiên Lương", "Thiên Cơ"],
      supportiveSubStars: ["Lộc Tồn", "Tả Phù", "Hữu Bật", "Thiên Mã"],
      elements: ["Mộc", "Thổ"],
      strengthVi: "sự kiên trì theo mùa vụ, gắn kết tự nhiên và tư duy phát triển bền vững",
      strengthEn: "patient seasonal stewardship, ecological sense, and sustainable cultivation",
      adviceVi: "Ứng dụng thêm khoa học kỹ thuật và chuỗi phân phối giúp thành quả tự nhiên tăng giá trị ổn định.",
      adviceEn: "Combine earth-centered stewardship with modern science and distribution to scale value steadily.",
    },
    {
      id: "service", icon: "🤝",
      vi: "Dịch vụ / Du lịch / Ẩm thực", en: "Hospitality, Tourism & Services",
      affinityStars: ["Thiên Đồng", "Tham Lang", "Thái Âm", "Thiên Tướng", "Thái Dương"],
      supportiveSubStars: ["Đào Hoa", "Hồng Loan", "Thiên Hỷ", "Thiên Mã", "Hữu Bật"],
      elements: ["Thủy", "Hỏa"],
      strengthVi: "sự hiếu khách, khéo léo giao tế và nhạy bén với trải nghiệm khách hàng",
      strengthEn: "warm hospitality, people rapport, and refined sense of customer experience",
      adviceVi: "Xây quy chuẩn chất lượng đồng nhất đằng sau nụ cười giao tiếp để khách quay lại lâu dài.",
      adviceEn: "Back warm personal rapport with repeatable service standards so loyalty compounds.",
    },
    {
      id: "freelance", icon: "🚀",
      vi: "Tự do / Khởi nghiệp / Kinh doanh riêng", en: "Freelance / Entrepreneurship",
      affinityStars: ["Phá Quân", "Thất Sát", "Tham Lang", "Thiên Cơ", "Vũ Khúc"],
      supportiveSubStars: ["Thiên Mã", "Lộc Tồn", "Tả Phù", "Hữu Bật"],
      elements: ["Hỏa", "Mộc"],
      strengthVi: "tính tự chủ cao, dám mở lối mới và linh hoạt xoay trục trước biến động",
      strengthEn: "high autonomy, bold pioneering spirit, and agility when markets pivot",
      adviceVi: "Giữ quỹ dự phòng và hợp tác với người giỏi vận hành/tài chính để ý tưởng đột phá đi đường dài.",
      adviceEn: "Maintain cash reserves and partner with steady operators so bold ventures endure.",
    },
    {
      id: "student", icon: "📚",
      vi: "Học sinh / Sinh viên", en: "Student",
      affinityStars: ["Thiên Cơ", "Thiên Lương", "Thái Dương", "Cự Môn", "Thiên Phủ"],
      supportiveSubStars: ["Văn Xương", "Văn Khúc", "Thiên Khôi", "Thiên Việt"],
      elements: ["Mộc", "Thủy"],
      strengthVi: "khả năng tiếp thu, tò mò học hỏi và tích lũy nền móng cho đại vận sau",
      strengthEn: "curiosity, structured study, and building foundations for upcoming decades",
      adviceVi: "Thử nghiệm có định hướng qua dự án nhỏ và tìm người cố vấn giỏi để sớm thấy rõ sở trường.",
      adviceEn: "Test interests through small projects and seek good mentors to spot your true edge early.",
    },
    {
      id: "other", icon: "✨",
      vi: "Khác", en: "Other",
      affinityStars: ["Tử Vi", "Thiên Cơ", "Thiên Phủ", "Thiên Tướng", "Thiên Lương"],
      supportiveSubStars: ["Thiên Khôi", "Thiên Việt", "Tả Phù", "Hữu Bật"],
      elements: ["Thổ", "Kim"],
      strengthVi: "khả năng thích nghi đa vai trò dựa trên thế mạnh tự nhiên của cung Quan Lộc",
      strengthEn: "adaptable versatility anchored by your natal Career palace strengths",
      adviceVi: "Bám sát năng lượng sao chủ tại Quan Lộc và Mệnh để chọn môi trường phát huy đúng sở trường.",
      adviceEn: "Lean into environments that match the primary stars in your Career and Life palaces.",
    },
  ];
  const OCCUPATION_MAP = Object.fromEntries(OCCUPATIONS.map((o) => [o.id, o]));

  function getOccupationMeta(occId) {
    return OCCUPATION_MAP[occId] || null;
  }

  function evaluateOccupationFit(chart, profile, lang) {
    if (!chart || !profile) return null;
    const occId = String(profile.occupationGroup || "").trim();
    const detail = String(profile.occupationDetail || "").trim();
    const meta = getOccupationMeta(occId);
    if (!meta && !detail) return null;

    const isEn = lang === "en";
    const starDisp = (s) => (isEn ? TV_EN.star(s) : s);
    const palDisp = (n) => (isEn ? TV_EN.palace(n) : PALACE_VI_TITLE[n] || n);
    const hanhDisp = (h) => (isEn ? HANH_EN[h] : h);

    const quan = findPalaceByName(chart, "QUAN LỘC");
    const menh = findPalaceByName(chart, "MỆNH");
    const tai = findPalaceByName(chart, "TÀI BẠCH");
    const qTone = summarizePalaceTone(chart, quan);
    const mTone = summarizePalaceTone(chart, menh);
    const tTone = summarizePalaceTone(chart, tai);

    const qMain = qTone.effectiveMain || [];
    const mMain = mTone.effectiveMain || [];
    const tMain = tTone.effectiveMain || [];
    const allMain = Array.from(new Set([...qMain, ...mMain, ...tMain]));
    const allSub = new Set([...(quan.phuTinh || []), ...(menh.phuTinh || []), ...(tai.phuTinh || [])]);
    const allTuHoa = [...(quan.tuHoa || []), ...(menh.tuHoa || []), ...(tai.tuHoa || [])];

    const affMain = meta ? meta.affinityStars : [];
    const affSub = meta ? meta.supportiveSubStars : [];
    const matchedMain = allMain.filter((s) => affMain.includes(s));
    const matchedSub = affSub.filter((s) => allSub.has(s));
    const elementMatch = meta && meta.elements.includes(chart.napAm.hanh);

    let score = 0;
    qMain.forEach((s) => { if (affMain.includes(s)) score += 2; });
    mMain.forEach((s) => { if (affMain.includes(s)) score += 1.5; });
    tMain.forEach((s) => { if (affMain.includes(s)) score += 1; });
    score += matchedSub.length * 0.7;
    if (elementMatch) score += 1;
    if (allTuHoa.some((x) => x.type === "cat")) score += 0.6;

    const level = !meta ? "custom" : (score >= 2.8 ? "strong" : score >= 1.2 ? "good" : "stretch");
    const badge = level === "strong"
      ? (isEn ? "HIGH ALIGNMENT" : "RẤT HỢP CÁCH")
      : level === "good"
        ? (isEn ? "GOOD SYNERGY" : "TƯƠNG HỢP TỐT")
        : level === "stretch"
          ? (isEn ? "ADAPT & GROW" : "CẦN CHỦ ĐỘNG BÙ TRỪ")
          : (isEn ? "CUSTOM ROLE" : "NGHỀ HIỆN TẠI");

    const badgeCls = level === "strong"
      ? "text-jade bg-jade/15 border-jade/40"
      : level === "good"
        ? "text-gold bg-gold/15 border-gold/40"
        : "text-ivory bg-elevated border-[rgba(244,240,232,0.22)]";

    const occLabel = meta ? (isEn ? meta.en : meta.vi) : (isEn ? "Current profession" : "Nghề nghiệp hiện tại");
    const displayTitle = detail ? `${occLabel}: ${detail}` : occLabel;

    const leadQ = qMain[0] ? starDisp(qMain[0]) : (isEn ? "adaptive drive" : "sự linh hoạt");
    const leadM = mMain[0] ? starDisp(mMain[0]) : (isEn ? "adaptability" : "nội lực thích nghi");
    const leadT = tMain[0] ? starDisp(tMain[0]) : (isEn ? "steady stewardship" : "tích lũy đều");

    const evidenceParts = [];
    if (qMain.length) evidenceParts.push(`${palDisp("QUAN LỘC")}: ${qMain.map(starDisp).join(" + ")}${qTone.isBorrowed ? (isEn ? " (borrowed)" : " (mượn)") : ""}`);
    if (mMain.length) evidenceParts.push(`${palDisp("MỆNH")}: ${mMain.map(starDisp).join(" + ")}`);
    if (matchedSub.length) evidenceParts.push(matchedSub.map(starDisp).join(", "));
    if (elementMatch) evidenceParts.push(`${isEn ? "Nayin" : "Nạp Âm"} ${hanhDisp(chart.napAm.hanh)}`);
    const evidence = evidenceParts.join(" • ");

    let summary;
    if (!meta) {
      summary = isEn
        ? `Your role (${detail}) aligns best when you lean into ${leadQ} in ${palDisp("QUAN LỘC")} and ${leadM} in ${palDisp("MỆNH")}, while monetizing through ${leadT} in ${palDisp("TÀI BẠCH")}.`
        : `Với công việc "${detail}", thế mạnh nổi bật đến từ ${leadQ} ở cung ${palDisp("QUAN LỘC")} kết hợp ${leadM} tại ${palDisp("MỆNH")} và cách tạo nguồn thu qua ${leadT} ở ${palDisp("TÀI BẠCH")}.`;
    } else if (level === "strong") {
      summary = isEn
        ? `Strong alignment with ${meta.en}: ${matchedMain.map(starDisp).join(" & ") || leadQ} across your Career–Life–Wealth triad backs ${meta.strengthEn}.${matchedSub.length ? ` Auxiliary support from ${matchedSub.map(starDisp).join(", ")} sharpens recognition.` : ""}`
        : `Lá số rất thuận cho nhóm ${meta.vi}: bộ ${matchedMain.map(starDisp).join(" & ") || leadQ} trên trục Quan Lộc – Mệnh – Tài Bạch hỗ trợ trực tiếp ${meta.strengthVi}.${matchedSub.length ? ` Thêm cát tinh ${matchedSub.map(starDisp).join(", ")} giúp dễ gặp quý nhân và thăng tiến.` : ""}`;
    } else if (level === "good") {
      summary = isEn
        ? `Solid fit with ${meta.en}: ${matchedMain.length ? matchedMain.map(starDisp).join(" & ") : leadQ}${matchedSub.length ? ` alongside ${matchedSub.map(starDisp).join(", ")}` : ""} provides workable traction for ${meta.strengthEn}. Leaning on ${leadM} in ${palDisp("MỆNH")} will differentiate you.`
        : `Nhóm ${meta.vi} hợp khá ổn với lá số: ${matchedMain.length ? matchedMain.map(starDisp).join(" & ") : leadQ}${matchedSub.length ? ` cùng ${matchedSub.map(starDisp).join(", ")}` : ""} tạo nền cho ${meta.strengthVi}. Khi kết hợp thêm bản sắc ${leadM} của cung Mệnh, bạn sẽ tạo lợi thế riêng rõ rệt.`;
    } else {
      const topAff = meta.affinityStars.slice(0, 2).map(starDisp).join(" / ");
      summary = isEn
        ? `In ${meta.en}, your natal Career (${leadQ}) and Life (${leadM}) stars bring a distinct cross-discipline style compared to textbook ${topAff} archetypes. That contrast becomes an edge when you shape your role around ${leadQ}'s strengths rather than forcing a rigid mold.`
        : `Với nhóm ${meta.vi}, tổ hợp Quan Lộc (${leadQ}) và Mệnh (${leadM}) mang màu sắc khác với mẫu ${topAff} thuần túy. Điểm lệch nhịp này dễ thành lợi thế cạnh tranh nếu bạn định hình vai trò theo đúng sở trường của ${leadQ} thay vì gò mình vào khuôn mẫu cũ.`;
    }

    const advice = meta ? (isEn ? meta.adviceEn : meta.adviceVi)
      : (isEn ? "Build repeatable leverage around your strongest Career palace star." : "Tập trung vào vai trò phát huy rõ nhất chính tinh cung Quan Lộc.");

    return {
      occId: occId || "custom",
      icon: meta ? meta.icon : "💼",
      label: occLabel,
      detail,
      displayTitle,
      level,
      badge,
      badgeCls,
      occLabel,
      matchedMain,
      matchedSub,
      matchedMainDisp: matchedMain.map(starDisp),
      matchedSubDisp: matchedSub.map(starDisp),
      summary,
      advice,
      evidence,
    };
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
      careerEn: "Thrives in executive leadership, high-level advisory, or running an independent organization.",
      loveVi: "Đề cao sự tôn trọng lẫn nhau và người bạn đời xứng tầm.",
      loveEn: "Values mutual respect and a partner with matching dignity and poise.",
    },
    "Thiên Cơ": {
      vi: "Mưu lược, phản xạ nhanh, giỏi lập kế hoạch, nghiên cứu và xoay chuyển tình thế.",
      en: "The Strategist governing intellect, adaptability, and tactical planning.",
      careerVi: "Tỏa sáng ở công nghệ, tư vấn chiến lược, kỹ thuật, truyền thông.",
      careerEn: "Shines in technology, engineering, strategic consulting, research, and communications.",
      loveVi: "Thích giao tiếp trí tuệ; đôi lúc suy nghĩ quá nhiều nên dễ bất an ngầm.",
      loveEn: "Seeks intellectual connection; overthinking can quietly stir inner restlessness.",
    },
    "Thái Dương": {
      vi: "Ánh sáng, lý tưởng, sự hào sảng, trách nhiệm và uy tín trước đám đông.",
      en: "The Sun star bringing visibility, generosity, public honor, and drive.",
      careerVi: "Phát triển mạnh qua đối ngoại, giảng dạy, thương hiệu cá nhân hoặc chính sự.",
      careerEn: "Grows strongest through public outreach, teaching, personal branding, or civic leadership.",
      loveVi: "Chân thành, che chở; nên tiết chế cái tôi khi tranh luận.",
      loveEn: "Warm and protective in love; softening pride keeps debates constructive.",
    },
    "Vũ Khúc": {
      vi: "Quả quyết, thực tế, kỷ luật cao, tinh nhạy với con số và tích lũy tài sản.",
      en: "The Finance star ruling discipline, asset building, and decisive execution.",
      careerVi: "Hợp tài chính, đầu tư, sản xuất, quản trị vận hành và kỹ nghệ.",
      careerEn: "Suited to finance, investing, operations, manufacturing, and precision engineering.",
      loveVi: "Thể hiện tình cảm bằng hành động thực tế thay vì lời hoa mỹ.",
      loveEn: "Shows devotion through steady practical care rather than ornate words.",
    },
    "Thiên Đồng": {
      vi: "Phúc tinh ôn hòa, giàu cảm xúc nghệ thuật, thích hòa giải và trải nghiệm cuộc sống.",
      en: "The Harmony star conferring grace, adaptability, and creative empathy.",
      careerVi: "Hợp nghệ thuật, dịch vụ cao cấp, giáo dục, nhân sự hoặc điều phối cộng đồng.",
      careerEn: "Fits the arts, hospitality, education, people operations, and community stewardship.",
      loveVi: "Lãng mạn, dễ rung động; cần ranh giới rõ ràng để tránh bị động.",
      loveEn: "Romantic and tender-hearted; clear boundaries prevent drifting into passivity.",
    },
    "Liêm Trinh": {
      vi: "Nguyên tắc, đào hoa kín, khí phách mạnh và khả năng bứt phá dưới áp lực.",
      en: "The Integrity star blending fierce standards, charisma, and resilience.",
      careerVi: "Mạnh về pháp chế, kiểm toán, đối ngoại cấp cao, sáng tạo có cá tính.",
      careerEn: "Strong in law, compliance, executive diplomacy, and distinctive creative direction.",
      loveVi: "Yêu sâu sắc và chung thủy nhưng dễ ghen ngầm hoặc đặt chuẩn cao.",
      loveEn: "Loves deeply and loyally, though high standards and quiet jealousy need open trust.",
    },
    "Thiên Phủ": {
      vi: "Kho lộc trời ban, điềm đạm, giữ thành quả giỏi và trọng chữ tín.",
      en: "The Treasury star safeguarding wealth, composure, and institutional trust.",
      careerVi: "Vững vàng ở quản lý quỹ, ngân hàng, bất động sản và giữ nền móng công ty.",
      careerEn: "Anchors banking, treasury, real estate, and durable organizational foundations.",
      loveVi: "Chu đáo, ưa gia đình ấm êm và ổn định dài lâu.",
      loveEn: "Attentive and nurturing, favoring a warm, stable, long-horizon household.",
    },
    "Thái Âm": {
      vi: "Trực giác tinh tế, thiên phú điền sản, sự mềm mại và khả năng tích lũy âm thầm.",
      en: "The Moon star granting intuition, aesthetic sensibility, and quiet wealth.",
      careerVi: "Phù hợp bất động sản, thiết kế, phân tích, tài chính và chăm sóc sức khỏe.",
      careerEn: "Well matched to property, design, research analysis, finance, and wellness.",
      loveVi: "Nhẹ nhàng, sâu lắng; dễ tổn thương nếu thiếu sự thấu cảm tinh tế.",
      loveEn: "Gentle and deeply feeling; thrives with nuanced emotional attentiveness.",
    },
    "Tham Lang": {
      vi: "Đa tài, quyến rũ, nắm bắt xu hướng nhanh và khao khát trải nghiệm đỉnh cao.",
      en: "The Greedy Wolf star driving ambition, charm, versatility, and social magnetism.",
      careerVi: "Bén duyên với kinh doanh, truyền thông, ngoại giao, thương mại đa ngành.",
      careerEn: "Excels in commerce, media, diplomacy, entrepreneurship, and trend-driven roles.",
      loveVi: "Sức hút mạnh mẽ; cần giữ chung thủy và kiểm soát cảm xúc nhất thời.",
      loveEn: "Magnetic and passionate; steady commitment guards against fleeting distractions.",
    },
    "Cự Môn": {
      vi: "Ngôn từ sắc bén, óc phản biện và khả năng đào sâu bản chất sự việc.",
      en: "The Great Gate star sharpening rhetoric, scrutiny, and investigative depth.",
      careerVi: "Thế mạnh về luật, đàm phán, phân tích dữ liệu, truyền thông và giảng dạy.",
      careerEn: "Excels in law, negotiation, data analysis, media commentary, and instruction.",
      loveVi: "Dễ nảy sinh hiểu lầm qua lời nói; học cách lắng nghe trước khi phản biện.",
      loveEn: "Sharp words can cause avoidable friction; listening first keeps harmony intact.",
    },
    "Thiên Tướng": {
      vi: "Ấn tinh chính trực, trọng nghĩa khí, giữ cân bằng giữa lý trí và lòng trắc ẩn.",
      en: "The Minister star symbolizing fairness, loyalty, diplomacy, and protective stewardship.",
      careerVi: "Xuất sắc trong vai trò điều hành cánh tay phải, ngoại giao, quản trị đội ngũ.",
      careerEn: "Stands out as a trusted deputy, diplomat, mediator, or team steward.",
      loveVi: "Chung tình, chu toàn trách nhiệm gia đình.",
      loveEn: "Loyal, attentive, and conscientious about shared family commitments.",
    },
    "Thiên Lương": {
      vi: "Ấm tinh che chở, giàu đức độ, khả năng giải ách và cố vấn sáng suốt.",
      en: "The Elder star offering protection, ethics, mentorship, and healing wisdom.",
      careerVi: "Rất hợp y dược, cố vấn, giáo dục, nghiên cứu và quản trị rủi ro.",
      careerEn: "Natural fit for healthcare, mentorship, education, research, and risk governance.",
      loveVi: "Tình cảm bền bỉ theo kiểu đồng hành trưởng thành, bao dung.",
      loveEn: "Enduring, mature affection rooted in patience and mutual care.",
    },
    "Thất Sát": {
      vi: "Bản lĩnh tiên phong, dám đánh đổi, hành động quyết liệt trước thử thách lớn.",
      en: "The Seven Killings star bringing courage, pioneering grit, and decisive transformation.",
      careerVi: "Hợp khởi nghiệp, tái cấu trúc, kỹ thuật nặng, thể thao hoặc vị trí mũi nhọn.",
      careerEn: "Built for startups, turnarounds, heavy engineering, security, and frontline leadership.",
      loveVi: "Yêu dứt khoát nhưng đôi khi nóng vội; cần khoảng trời riêng tôn trọng nhau.",
      loveEn: "Decisive and intense in romance; mutual autonomy prevents clashes.",
    },
    "Phá Quân": {
      vi: "Đột phá trật tự cũ, sáng tạo táo bạo, càng vượt nghịch cảnh càng mạnh.",
      en: "The Army Breaker star tearing down stagnation to forge bold new frontiers.",
      careerVi: "Xuất sắc trong đổi mới sáng tạo, công nghệ mới, khởi sự dự án khó.",
      careerEn: "Shines in innovation, emerging tech, transformation, and building from scratch.",
      loveVi: "Cảm xúc mạnh, biến động cao; hợp người bạn đời rộng lượng và độc lập.",
      loveEn: "Passionate and unconventional; pairs best with a broad-minded, independent partner.",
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
    if (h1 === h2) return { code: "same", score: 9, vi: `Bình Hòa – cùng hành (${h1}–${h2})`, en: `Harmonious – same element (${HANH_EN[h1]}–${HANH_EN[h2]})` };
    if (SINH_MAP[h1] === h2) return { code: "a_feeds_b", score: 15, vi: `Tương Sinh (${h1} sinh ${h2})`, en: `Generating (${HANH_EN[h1]} nourishes ${HANH_EN[h2]})` };
    if (SINH_MAP[h2] === h1) return { code: "b_feeds_a", score: 15, vi: `Tương Sinh (${h2} sinh ${h1})`, en: `Generating (${HANH_EN[h2]} nourishes ${HANH_EN[h1]})` };
    if (KHAC_MAP[h1] === h2) return { code: "a_clashes_b", score: -9, vi: `Tương Khắc (${h1} khắc ${h2})`, en: `Controlling (${HANH_EN[h1]} checks ${HANH_EN[h2]})` };
    if (KHAC_MAP[h2] === h1) return { code: "b_clashes_a", score: -9, vi: `Tương Khắc (${h2} khắc ${h1})`, en: `Controlling (${HANH_EN[h2]} checks ${HANH_EN[h1]})` };
    return { code: "neutral", score: 2, vi: `Trung tính (${h1}–${h2})`, en: `Neutral (${HANH_EN[h1]}–${HANH_EN[h2]})` };
  }

  // ---- Earthly-branch relation tables (index 0 = Tý ... 11 = Hợi) ----
  const LUC_HOP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];           // Tý-Sửu, Dần-Hợi, Mão-Tuất, Thìn-Dậu, Tỵ-Thân, Ngọ-Mùi
  const LUC_HAI = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];           // Tý-Mùi, Sửu-Ngọ, Dần-Tỵ, Mão-Thìn, Thân-Hợi, Dậu-Tuất
  const TAM_HOP_GROUPS = [{ idx: [8, 0, 4], hanh: "Thủy" }, { idx: [2, 6, 10], hanh: "Hỏa" }, { idx: [5, 9, 1], hanh: "Kim" }, { idx: [11, 3, 7], hanh: "Mộc" }];
  const TAM_HOI_GROUPS = [{ idx: [2, 3, 4], hanh: "Mộc", huong: "Đông", en: "East" }, { idx: [5, 6, 7], hanh: "Hỏa", huong: "Nam", en: "South" }, { idx: [8, 9, 10], hanh: "Kim", huong: "Tây", en: "West" }, { idx: [11, 0, 1], hanh: "Thủy", huong: "Bắc", en: "North" }];
  const HINH_GROUPS = [[2, 5, 8], [1, 10, 7]];                                  // Dần-Tỵ-Thân, Sửu-Tuất-Mùi
  const HINH_PAIRS = [[0, 3]];                                                  // Tý-Mão
  const TU_HINH = [4, 6, 9, 11];                                                // Thìn, Ngọ, Dậu, Hợi

  const BRANCH_LABEL = {
    same:      { vi: "Đồng Chi", en: "Shared Branch", score: 6 },
    lucxung:   { vi: "Lục Xung", en: "Direct Clash", score: -12 },
    luchop:    { vi: "Lục Hợp (Nhị Hợp)", en: "Six-Harmony", score: 14 },
    tamhop:    { vi: "Tam Hợp", en: "Trine Harmony", score: 13 },
    luchai:    { vi: "Lục Hại", en: "Six-Harm", score: -7 },
    tuonghinh: { vi: "Tương Hình", en: "Mutual Punishment", score: -6 },
    tuhinh:    { vi: "Tự Hình", en: "Self-Punishment", score: -3 },
    tamhoi:    { vi: "Bán Tam Hội", en: "Directional Meeting", score: 4 },
    neutral:   { vi: "Bình hòa", en: "Neutral", score: 2 },
  };

  // Classifies two earthly branches. Primary code keeps the legacy shape (code/score/vi/en);
  // `tags` lists every relation that truly applies (e.g. Tỵ–Thân = lục hợp + tương hình).
  function compareChi(idxA, idxB) {
    const a = ((idxA % 12) + 12) % 12;
    const b = ((idxB % 12) + 12) % 12;
    const cA = CHI[a];
    const cB = CHI[b];
    const inPair = (list) => list.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
    const diff = (a - b + 12) % 12;
    const tags = [];
    if (a === b) {
      tags.push("same");
      if (TU_HINH.includes(a)) tags.push("tuhinh");
    } else {
      if (diff === 6) tags.push("lucxung");
      if (inPair(LUC_HOP)) tags.push("luchop");
      if (diff === 4 || diff === 8) tags.push("tamhop");
      if (inPair(LUC_HAI)) tags.push("luchai");
      if (HINH_GROUPS.some((g) => g.includes(a) && g.includes(b)) || inPair(HINH_PAIRS)) tags.push("tuonghinh");
      if (TAM_HOI_GROUPS.some((g) => g.idx.includes(a) && g.idx.includes(b))) tags.push("tamhoi");
    }
    if (!tags.length) tags.push("neutral");

    const priority = ["same", "lucxung", "luchop", "tamhop", "luchai", "tuonghinh", "tamhoi", "neutral"];
    const primary = priority.find((p) => tags.includes(p));
    let score = BRANCH_LABEL[primary].score;
    tags.forEach((t) => {
      if (t === primary) return;
      if (t === "tuonghinh" || t === "luchai" || t === "tuhinh") score -= 3;
      else if (t === "tamhoi") score += 1;
    });
    const extraVi = tags.filter((t) => t !== primary).map((t) => BRANCH_LABEL[t].vi);
    const extraEn = tags.filter((t) => t !== primary).map((t) => BRANCH_LABEL[t].en);
    const pairVi = a === b ? `(${cA})` : `(${cA}–${cB})`;
    const pairEn = a === b ? `(${CHI_EN[a]})` : `(${CHI_EN[a]}–${CHI_EN[b]})`;
    return {
      code: primary,
      score,
      tags,
      a,
      b,
      vi: `${BRANCH_LABEL[primary].vi} ${pairVi}${extraVi.length ? " + " + extraVi.join(" + ") : ""}`,
      en: `${BRANCH_LABEL[primary].en} ${pairEn}${extraEn.length ? " + " + extraEn.join(" + ") : ""}`,
    };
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
        descEn: "Flexible chart drawing its primary power from the Opposite Travel palace—thrives through adaptability.",
      };
    }
    return {
      vi: `${menhStars.join(" – ")} Thủ Mệnh`,
      en: `${menhStars.map((s) => TV_EN.star(s)).join(" & ")} Core Pattern`,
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
    const cucVal = ({ "Thủy": 2, "Mộc": 3, Kim: 4, "Thổ": 5, "Hỏa": 6 })[cucHanh] || 6;
    const cucMenh = compareElements(cucHanh, napAm.hanh);

    const amDuongThuan = (yearCanIdx % 2) === (baseChart.menhIdx % 2);
    const dvDir = ((yearCanIdx % 2 === 0) === (!profile || profile.gender !== "female")) ? 1 : -1;
    const tuHoaStars = TU_HOA_TABLE[yearCanIdx]; // [Lộc, Quyền, Khoa, Kỵ]
    const tuHoaNames = ["Hóa Lộc", "Hóa Quyền", "Hóa Khoa", "Hóa Kỵ"];

    // Extra noble/special stars
    const khoiViet = [[1,7],[0,8],[11,9],[11,9],[1,7],[0,8],[1,7],[6,2],[3,5],[3,5]][yearCanIdx];
    const thienHyIdx = (9 - yearChiIdx + 12) % 12;
    const coThanIdx = [2,2,5,5,5,8,8,8,11,11,11,2][yearChiIdx];
    const quaTuIdx = (coThanIdx + 8) % 12;
    const luuNienYear = new Date().getFullYear();
    const luuNienCanIdx = (luuNienYear + 6) % 10;
    const luuNienIdx = (luuNienYear + 8) % 12;

    const palaces = baseChart.palaces.map((p, idx) => {
      const canIdx = ((yearCanIdx % 5) * 2 + 2 + ((idx - 2 + 12) % 12)) % 10;
      const cloned = Object.assign({}, p, {
        canIdx,
        can: CAN[canIdx],
        chinhTinh: [...(p.chinhTinh || [])],
        phuTinh: [...(p.phuTinh || [])],
        brightness: {},
        tuHoa: [],
        dvTuHoa: [],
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

    // Map any stem's Four Transformations onto their resident palaces
    const resolveTuHoa = (canIdx) => {
      const stars = TU_HOA_TABLE[((canIdx % 10) + 10) % 10] || [];
      return stars.map((starTarget, ti) => {
        const targetPal = palaces.find((pl) => pl.chinhTinh.includes(starTarget) || pl.phuTinh.includes(starTarget));
        return {
          name: tuHoaNames[ti],
          target: starTarget,
          type: ti === 3 ? "ky" : "cat",
          palaceIdx: targetPal ? targetPal.idx : -1,
          palaceName: targetPal ? targetPal.name : "",
        };
      });
    };
    palaces.forEach((pl) => {
      pl.dvTuHoa = resolveTuHoa(pl.canIdx);
    });
    const luuNienTuHoa = resolveTuHoa(luuNienCanIdx);

    const enhancedDV = (baseChart.activeDV && palaces[baseChart.activeDV.idx]) ? palaces[baseChart.activeDV.idx] : palaces[baseChart.menhIdx];
    const enhanced = Object.assign({}, baseChart, {
      yearCanIdx,
      yearChiIdx,
      napAm,
      cucVal,
      cucHanh,
      cucMenh,
      amDuongThuan,
      dvDir,
      tuHoaStars,
      luuNienYear,
      luuNienCanIdx,
      luuNienIdx,
      luuNienTuHoa,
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
    const starDisp = (s) => (isEn ? TV_EN.star(s) : s);
    const palDisp = (pl) => (isEn ? TV_EN.palace(pl.name) : pl.name);
    const chiDisp = (c) => (isEn ? TV_EN.chi(c) : c);
    const thDisp = (th) => (isEn ? TV_EN.tuHoa(th.name) : th.name);

    const starLines = (p.chinhTinh.length ? p.chinhTinh : []).map((s) => {
      const br = p.brightness[s] || "B";
      const arch = STAR_ARCHETYPES[s];
      const th = p.tuHoa.find((x) => x.target === s);
      const thTxt = th ? ` [${thDisp(th)}]` : "";
      if (isEn) {
        return `★ ${starDisp(s)} (${brightLabel(br, "en")})${thTxt}: ${arch ? arch.en : "Key guiding energy."}`;
      }
      return `★ ${s} (${brightLabel(br, "vi")})${thTxt}: ${arch ? arch.vi : "Chủ tinh định hướng năng lượng cung này."}`;
    });

    if (!p.chinhTinh.length) {
      const borrowedStr = tone.xc.chinhTinh.length
        ? tone.xc.chinhTinh.map(starDisp).join(", ")
        : (isEn ? "adaptive influence" : "linh hoạt tùy vận");
      starLines.push(isEn
        ? `◇ Empty Major Palace — borrows ${borrowedStr} from Opposite ${palDisp(tone.xc)} (${chiDisp(tone.xc.chi)}).`
        : `◇ Cung Vô Chính Diệu — mượn chính tinh cung Xung Chiếu ${tone.xc.name} (${tone.xc.chi}): ${borrowedStr}.`
      );
    }

    const tuHoaNotes = p.tuHoa.map((th) => {
      const target = starDisp(th.target);
      if (th.name === "Hóa Lộc") return isEn ? `Abundance (Lu) on ${target}: Brings ease, income flow, and goodwill.` : `Hóa Lộc hóa giải vào ${target}: Tăng lộc, thuận lợi cơ hội và duyên giao tế.`;
      if (th.name === "Hóa Quyền") return isEn ? `Power (Qn) on ${target}: Boosts initiative, authority, and decision power.` : `Hóa Quyền đi cùng ${target}: Tăng thực quyền, bản lĩnh và sức chủ động.`;
      if (th.name === "Hóa Khoa") return isEn ? `Fame (Ke) on ${target}: Grants prestige, intellect, and problem-solving protection.` : `Hóa Khoa hỗ trợ ${target}: Đệ nhất giải thần, nâng danh tiếng và sự sáng suốt.`;
      return isEn ? `Obstacle (Ji) on ${target}: Signals friction or over-attachment—requires patience.` : `Hóa Kỵ tác động ${target}: Điểm dễ vướng bận, lo toan hoặc thị phi—cần tiết chế và kiểm tra kỹ.`;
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
      catStr: isEn ? catStr.map(starDisp) : catStr,
      satStr: isEn ? satStr.map(starDisp) : satStr,
      tuanTriet: isEn ? (p.tuanTriet || []).map(TV_EN.tuanTriet) : (p.tuanTriet || []),
      advice,
      geometryNote: isEn
        ? `Trine: ${tone.tamHop.map((x) => `${palDisp(x)} (${chiDisp(x.chi)})`).join(" & ")} • Opposite: ${palDisp(tone.xc)} (${chiDisp(tone.xc.chi)}).`
        : `Tam Hợp: ${tone.tamHop.map((x) => `${x.name} (${x.chi})`).join(" & ")} • Xung Chiếu: ${tone.xc.name} (${tone.xc.chi}).`,
    };
  }

  function buildDetailedReading(chart, profile, lang) {
    if (!chart) return null;
    const isEn = lang === "en";
    const starDisp = (s) => (isEn ? TV_EN.star(s) : s);
    const palDisp = (n) => (isEn ? TV_EN.palace(n) : PALACE_VI_TITLE[n] || n);
    const chiDisp = (c) => (isEn ? TV_EN.chi(c) : c);
    const thDisp = (x) => (isEn ? `${TV_EN.tuHoa(x.name)} (${starDisp(x.target)})` : `${x.name} (${x.target})`);
    const listStars = (arr) => arr.map(starDisp).join(", ");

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
        ? `Body Palace anchors in ${palDisp(than.name)} (${chiDisp(than.chi)}) — the second half of life centers around this domain.`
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
          ? `Life palace sits at ${chiDisp(menh.chi)} (${menh.chinhTinh.length ? listStars(menh.chinhTinh) : `borrowed ${listStars(menhTone.effectiveMain)}`}) in ${TV_EN.trangSinh(menh.trangSinh)} stage. ${archMenh ? archMenh.en : ""} Your ${chart.cucMenh.en} bond shapes whether environment naturally backs you or sharpens your grit. Body in ${palDisp(than.name)} shifts maturity focus toward ${palDisp(than.name)} stability.`
          : `Cung Mệnh an tại ${menh.chi} (${menh.chinhTinh.join(", ") || `Vô Chính Diệu mượn ${menhTone.effectiveMain.join(", ")}`}), trạng thái ${menh.trangSinh}. ${archMenh ? archMenh.vi : ""} Quan hệ Cục – Mệnh là ${chart.cucMenh.vi}, ảnh hưởng trực tiếp tốc độ gặp thời. Cung Thân cư ${than.name} (${than.chi}) định hình trọng tâm hậu vận sau tuổi 30.`,
      },
      {
        icon: "💼",
        title: isEn ? "Career Path & Social Standing (Career)" : "Quan Lộc & Con Đường Sự Nghiệp",
        tag: rateTag(quanTone.power),
        body: isEn
          ? `Career (${chiDisp(quan.chi)}) holds ${quan.chinhTinh.length ? listStars(quan.chinhTinh) : `mirror ${listStars(quanTone.effectiveMain)}`}${quan.tuHoa.length ? ` with ${quan.tuHoa.map(thDisp).join(", ")}` : ""}. ${archQuan ? archQuan.careerEn : "Consistent expertise builds influence."}${quanTone.catList.length ? ` Support from ${listStars(quanTone.catList.slice(0, 3))} aids mentors and promotion.` : ""}`
          : `Cung Quan Lộc (${quan.chi}) có ${quan.chinhTinh.join(", ") || `mượn ${quanTone.effectiveMain.join(", ")}`}${quan.tuHoa.length ? ` kèm ${quan.tuHoa.map((x) => x.name).join(", ")}` : ""}. ${archQuan ? archQuan.careerVi : ""} Tam Hợp có ${quanTone.catList.slice(0, 3).join(", ") || "nội lực tự thân"} giúp định hình uy tín công việc.`,
      },
      {
        icon: "💰",
        title: isEn ? "Wealth, Cashflow & Property (Wealth & Property)" : "Tài Bạch – Điền Trạch & Quản Lý Tài Chính",
        tag: rateTag(taiTone.power),
        body: isEn
          ? `Wealth (${chiDisp(tai.chi)}) holds ${tai.chinhTinh.length ? listStars(tai.chinhTinh) : `mirror ${listStars(taiTone.effectiveMain)}`}, paired with Property (${chiDisp(dien.chi)}: ${dien.chinhTinh.length ? listStars(dien.chinhTinh) : "steady asset zone"}). ${tai.phuTinh.includes("Lộc Tồn") || tai.tuHoa.some((x) => x.name === "Hóa Lộc") ? "Natural wealth accumulation luck present." : "Best wealth builds via compounding discipline rather than high-risk speculation."}`
          : `Cung Tài Bạch (${tai.chi}) tọa ${tai.chinhTinh.join(", ") || `mượn ${taiTone.effectiveMain.join(", ")}`}, liên kết Điền Trạch (${dien.chi}: ${dien.chinhTinh.join(", ") || "tích lũy bền"}). ${archTai ? archTai.vi : ""} ${(tai.phuTinh.includes("Lộc Tồn") || tai.tuHoa.some((x) => x.name === "Hóa Lộc")) ? "Có Lộc Tồn/Hóa Lộc chiếu: dễ tụ tài nếu giữ kỷ luật chi tiêu." : "Tiền bạc bền nhất khi tích lũy đều và tránh đầu cơ cảm tính lúc sát tinh vây."}`,
      },
      {
        icon: "❤️",
        title: isEn ? "Romance, Marriage & Family Bonds (Spouse)" : "Phu Thê – Gia Đạo & Nhân Duyên",
        tag: rateTag(ptTone.power),
        body: isEn
          ? `Spouse (${chiDisp(phuthe.chi)}) carries ${phuthe.chinhTinh.length ? listStars(phuthe.chinhTinh) : `mirror ${listStars(ptTone.effectiveMain)}`}. ${archPt ? archPt.loveEn : ""} ${(phuthe.phuTinh.includes("Đào Hoa") || phuthe.phuTinh.includes("Hồng Loan") || phuthe.phuTinh.includes("Thiên Hỷ")) ? "Warm romantic attraction—prioritize transparent communication." : "Values steady commitment and shared goals over fleeting drama."}`
          : `Cung Phu Thê (${phuthe.chi}) đóng ${phuthe.chinhTinh.join(", ") || `mượn ${ptTone.effectiveMain.join(", ")}`}. ${archPt ? archPt.loveVi : ""} ${(phuthe.phuTinh.includes("Đào Hoa") || phuthe.phuTinh.includes("Hồng Loan") || phuthe.phuTinh.includes("Thiên Hỷ")) ? "Có Đào Hoa/Hồng Loan/Thiên Hỷ chiếu: đào hoa vượng, dễ thu hút nhưng cần giữ lòng tin rõ ràng." : "Tình cảm bền lâu khi chia sẻ chung mục tiêu sống và lắng nghe dịu dàng."}`,
      },
      {
        icon: "🩺",
        title: isEn ? "Health, Blessing & Guardian Fortune (Health & Fortune)" : "Tật Ách – Phúc Đức & Quý Nhân Phù Trợ",
        tag: rateTag(summarizePalaceTone(chart, phuc).power),
        body: isEn
          ? `Fortune (${chiDisp(phuc.chi)}: ${phuc.chinhTinh.length ? listStars(phuc.chinhTinh) : "calm ancestral virtue"}) buffers Health (${chiDisp(tat.chi)}: ${tat.chinhTinh.length ? listStars(tat.chinhTinh) : "steady vitality"}). Maintain steady sleep and stress decompression during intense work cycles.`
          : `Cung Phúc Đức (${phuc.chi}: ${phuc.chinhTinh.join(", ") || "nền phúc thanh tĩnh"}) làm hậu thuẫn cho cung Tật Ách (${tat.chi}: ${tat.chinhTinh.join(", ") || "thể trạng cân bằng"}). Giữ nhịp ngủ nghỉ đều, vận động vừa sức và nuôi dưỡng tinh thần thiện lành giúp hóa giải phần lớn xung sát.`,
      },
      {
        icon: "⏳",
        title: isEn ? `Active Major Decade (${dv.daiVan}–${dv.daiVan + 9}y) & Annual Flow` : `Đại Vận ${dv.daiVan}–${dv.daiVan + 9}t & Lưu Niên Năm Nay`,
        tag: rateTag(summarizePalaceTone(chart, dv).power),
        body: isEn
          ? `At age ${chart.ageNow}, your 10-year Major Decade runs through ${palDisp(dv.name)} (${chiDisp(dv.chi)}: ${dv.chinhTinh.length ? listStars(dv.chinhTinh) : "adaptive"}), while this year's Year Lord activates ${palDisp(ln.name)} (${chiDisp(ln.chi)}). Align decisions with ${palDisp(dv.name)} priorities.`
          : `Ở tuổi ${chart.ageNow} (âm lịch), bạn đang đi Đại Vận tại cung ${dv.name} (${dv.chi} • ${dv.chinhTinh.join(", ") || "linh hoạt"}), còn Lưu Niên năm nay kích hoạt cung ${ln.name} (${ln.chi}). Mọi quyết định lớn năm nay xoay quanh trục ${dv.name} và ${ln.name} sẽ đạt hiệu suất cao nhất.`,
      },
    ];

    return { overview, sections };
  }

  /* =================================================================
     LIFETIME TỬ VI READING ENGINE (4 PARTS: NATAL • 12 PALACES • DECADES • LIFE SUMMARY)
     ================================================================= */
  const PALACE_ORDER = [
    "MỆNH", "PHỤ MẪU", "PHÚC ĐỨC", "ĐIỀN TRẠCH", "QUAN LỘC", "NÔ BỘC",
    "THIÊN DI", "TẬT ÁCH", "TÀI BẠCH", "TỬ TỨC", "PHU THÊ", "HUYNH ĐỆ",
  ];

  const PALACE_STAR_DOMAIN = {
    "MỆNH": (s, en) => (STAR_ARCHETYPES[s] ? (en ? STAR_ARCHETYPES[s].en : STAR_ARCHETYPES[s].vi) : ""),
    "QUAN LỘC": (s, en) => (STAR_ARCHETYPES[s] ? (en ? STAR_ARCHETYPES[s].careerEn : STAR_ARCHETYPES[s].careerVi) : ""),
    "PHU THÊ": (s, en) => (STAR_ARCHETYPES[s] ? (en ? STAR_ARCHETYPES[s].loveEn : STAR_ARCHETYPES[s].loveVi) : ""),
    "TÀI BẠCH": (s, en) => {
      const m = {
        "Vũ Khúc": ["Tiền đến từ kỷ luật nghề nghiệp, con số rõ ràng và giữ tài sản thực.", "Wealth builds through disciplined craftsmanship, numbers, and tangible assets."],
        "Thiên Phủ": ["Có duyên giữ kho tài chính, tích lũy bền và nguồn thu ổn định.", "Natural capacity to preserve capital, accumulate reserves, and keep cashflow steady."],
        "Thái Âm": ["Tiền tài dễ tích âm thầm qua bất động sản, thiết kế hoặc phân tích dài hạn.", "Income gathers quietly through property, design, or patient long-term planning."],
        "Tử Vi": ["Dòng tiền gắn với uy tín, vai trò dẫn dắt hoặc quản trị quy mô lớn.", "Finances scale alongside leadership authority, credibility, and stewardship."],
        "Thái Dương": ["Càng minh bạch, lan tỏa uy tín và làm việc cộng đồng, tài lộc càng mở.", "Transparency, public visibility, and generous networks expand earning reach."],
        "Thiên Cơ": ["Tiền đến qua trí tuệ, xoay chuyển linh hoạt, công nghệ và tư vấn giải pháp.", "Earnings flow from strategy, adaptability, tech skills, and problem-solving."],
        "Tham Lang": ["Nhạy bén nhiều nguồn thu, thương mại và cơ hội xu hướng mới; nên giữ quỹ dự phòng.", "Quick to spot multiple revenue streams and trends; keep a separate reserve buffer."],
        "Cự Môn": ["Kiếm tiền bằng lời nói, phân tích, luật, giảng dạy hoặc đàm phán sắc bén.", "Income comes through analysis, speech, law, teaching, or sharp negotiation."],
        "Thiên Đồng": ["Tài chính êm hơn khi làm việc đúng đam mê, dịch vụ tinh tế hoặc môi trường hài hòa.", "Finances flow smoother in harmonious, service-oriented, or creative environments."],
        "Liêm Trinh": ["Hợp nguồn thu có chuẩn mực rõ ràng, hợp đồng chặt hoặc lĩnh vực mang dấu ấn riêng.", "Suited to structured contracts, compliance-heavy fields, or distinctive craft."],
        "Thiên Tướng": ["Tài lộc gắn với chữ tín, vai trò điều phối và hợp tác công bằng đôi bên.", "Money comes through trustworthiness, mediation, and balanced partnerships."],
        "Thiên Lương": ["Thu nhập bền từ chuyên môn sâu, cố vấn, giáo dục hoặc chăm sóc cộng đồng.", "Steady earnings from deep expertise, mentorship, education, or healing."],
        "Thất Sát": ["Dám nắm cơ hội lớn, tạo bước nhảy về thu nhập khi quyết đoán nhưng cần tránh tất tay.", "Bold moves can unlock sharp financial leaps when sized without reckless all-ins."],
        "Phá Quân": ["Dòng tiền hay đổi nhịp theo các dự án tiên phong; nên tách vốn mạo hiểm và vốn gốc.", "Cashflow swings with pioneering ventures; keep core savings separate from bets."],
      }[s];
      return m ? m[en ? 1 : 0] : "";
    },
    "PHÚC ĐỨC": (s, en) => {
      const m = {
        "Thiên Đồng": ["Tâm tính hướng thiện, biết tìm niềm vui tinh thần và hay được người thân nâng đỡ.", "A gentle inner life that finds simple joy and quiet ancestral support."],
        "Thiên Lương": ["Nền phúc dày, gặp hung dễ hóa cát nhờ đạo đức và cách sống bao dung.", "Strong moral shelter—challenges ease when met with integrity and generosity."],
        "Thái Âm": ["Đời sống nội tâm sâu lắng, hợp không gian yên tĩnh, nghệ thuật và gia phong ấm.", "A contemplative inner world nourished by quiet spaces, beauty, and family roots."],
        "Thái Dương": ["Tinh thần rộng mở, hay gánh vác việc họ hàng và tìm thấy bình an khi giúp người.", "An expansive spirit that finds peace in responsibility and helping others shine."],
        "Tử Vi": ["Khí chất tự trọng, đời sống tinh thần chững chạc và coi trọng gia phong.", "Dignified inner standards grounded in self-respect and family honor."],
        "Thiên Cơ": ["Đầu óc luôn vận động; cần thói quen tĩnh tâm để tránh tự lo xa quá mức.", "An active mind—mindfulness or quiet study helps settle over-analysis."],
        "Thiên Phủ": ["Tâm thế vững vàng, thích sự ổn định tinh thần và nếp sống điều độ.", "Composed inner resilience that values calm routine and steady peace of mind."],
      }[s];
      return m ? m[en ? 1 : 0] : (en
        ? "Inner resilience strengthens when balancing ambition with restorative family and spiritual routines."
        : "Đời sống tinh thần sáng hơn khi giữ nếp sống điều độ, biết buông bớt lo toan và tri ân cội nguồn.");
    },
    "ĐIỀN TRẠCH": (s, en) => {
      const m = {
        "Thái Âm": ["Có duyên với nhà đất, không gian sống yên bình và tích sản lâu dài.", "Strong affinity for home stability, peaceful surroundings, and long-term property."],
        "Thiên Phủ": ["Giữ điền sản tốt, nhà cửa thường khang trang và gọn gàng nề nếp.", "Capable steward of real property, favoring solid and orderly living spaces."],
        "Vũ Khúc": ["Mua sắm nhà cửa theo kế hoạch tài chính rõ ràng, coi trọng giá trị thực.", "Builds property step-by-step through clear budgets and practical utility."],
        "Phá Quân": ["Chỗ ở hoặc tài sản dễ thay đổi, sửa sang hoặc chuyển dịch theo từng chặng đời.", "Homes or assets tend to transform, renovate, or relocate across life chapters."],
        "Thất Sát": ["Tự tay gây dựng cơ ngơi từ sớm hoặc chọn nơi ở độc lập, thoáng rộng.", "Builds property independently from scratch, favoring open autonomous spaces."],
      }[s];
      return m ? m[en ? 1 : 0] : (en
        ? "Home stability matures steadily when property choices match cashflow comfort rather than rush."
        : "Cơ ngơi và nơi an cư vững dần khi chọn mua/giữ tài sản vừa sức dòng tiền thay vì vội vàng.");
    },
    "THIÊN DI": (s, en) => {
      const m = {
        "Thái Dương": ["Ra ngoài dễ tạo uy tín, hợp đi xa, làm việc môi trường quốc tế hoặc mở rộng quan hệ.", "Shines in wider circles—travel, external relations, or global settings expand reach."],
        "Thiên Cơ": ["Đi nhiều hoặc đổi môi trường làm việc giúp đầu óc linh hoạt và bật ý tưởng mới.", "Movement and varied environments keep strategy sharp and spark fresh opportunities."],
        "Tham Lang": ["Giao tế rộng, dễ thu hút cơ hội từ bạn bè, đối tác ngoài xã hội.", "Magnetic outdoors—new doors often open through broad social circles and travel."],
        "Thất Sát": ["Ra ngoài xông xáo, tự lập sớm và càng đi xa càng rèn được bản lĩnh.", "Bold and self-reliant away from home—new territory sharpens true grit."],
        "Phá Quân": ["Hay dịch chuyển để tìm cơ hội mới; hợp môi trường năng động, ít gò bó.", "Movement brings breakthroughs; thrives in dynamic, non-conventional settings."],
      }[s];
      return m ? m[en ? 1 : 0] : (en
        ? "External environments reward clear positioning and discerning who you travel or partner with."
        : "Khi bước ra môi trường bên ngoài, sự điềm tĩnh và chọn đúng người đồng hành giúp thu hút quý nhân.");
    },
    "TẬT ÁCH": (s, en) => (en
      ? "Traditional reading emphasizes pacing workload, consistent sleep, and catching early signs of burnout rather than ignoring stress."
      : "Theo góc nhìn truyền thống, nên giữ nhịp ăn ngủ điều độ, giải tỏa căng thẳng sớm và lắng nghe cơ thể ở giai đoạn bận rộn."),
    "PHỤ MẪU": (s, en) => (en
      ? "Shapes early upbringing, relationship with parents or mentors, and how you handle institutional authority."
      : "Phản ánh nếp dạy thuở nhỏ, duyên với cha mẹ/cấp trên và cách bạn tiếp nhận khuôn phép tổ chức."),
    "NÔ BỘC": (s, en) => (en
      ? "Shows the circle of friends, teammates, and collaborators you attract—clear agreements keep loyalty strong."
      : "Cho thấy chất lượng bạn bè, đồng nghiệp và cộng sự quanh mình; minh bạch vai trò giúp giữ tình nghĩa bền."),
    "TỬ TỨC": (s, en) => (en
      ? "Reflects parent–child bonds, mentoring younger talent, and the legacy of your creative projects."
      : "Nói về duyên con cái, việc truyền đạt cho thế hệ sau và thành quả của các dự án tâm huyết."),
    "HUYNH ĐỆ": (s, en) => (en
      ? "Governs rapport with siblings, close peers, and horizontal teamwork where equals share responsibility."
      : "Thể hiện sự gắn kết với anh chị em, bạn đồng trang lứa và cách phối hợp ngang hàng."),
  };

  function formatTuanTrietNote(p, isEn) {
    const tt = p.tuanTriet || [];
    if (!tt.length) return "";
    const hasTuan = tt.includes("Tuần");
    const hasTriet = tt.includes("Triệt");
    if (isEn) {
      if (hasTuan && hasTriet) return "Both Void (Tuan) and Cut-off (Triet) slow early momentum and urge patience, though they soften severe malefics.";
      if (hasTriet) return "Cut-off (Triet) dampens early ease (especially before 30), calling for self-built foundations.";
      return "Void (Tuan) introduces detours and a slower ripening curve, yet buffers sharp turbulence.";
    }
    if (hasTuan && hasTriet) return "Có cả Tuần và Triệt án ngữ: giai đoạn đầu dễ chững nhịp hoặc đổi hướng, đồng thời cũng giảm bớt lực sát tinh.";
    if (hasTriet) return "Có Triệt án ngữ: thường thử thách mạnh ở tiền vận (trước 30 tuổi), buộc tự lực rèn nền trước khi bứt phá.";
    return "Có Tuần án ngữ: tiến độ đến chậm hoặc đi đường vòng, nhưng giúp điều hòa bớt xung sát mạnh.";
  }

  function buildLifetimeReading(chart, profile, lang) {
    if (!chart || !chart.palaces) return null;
    const isEn = lang === "en";
    const starDisp = (s) => (isEn ? TV_EN.star(s) : s);
    const palDisp = (n) => (isEn ? TV_EN.palace(n) : PALACE_VI_TITLE[n] || n);
    const chiDisp = (c) => (isEn ? TV_EN.chi(c) : c);
    const canDisp = (cIdx) => (isEn ? TV_EN.stem(cIdx) : CAN[((cIdx % 10) + 10) % 10]);
    const hanhDisp = (h) => (isEn ? HANH_EN[h] : h);
    const tsDisp = (s) => (isEn ? TV_EN.trangSinh(s) : s);
    const thNameDisp = (name) => (isEn ? TV_EN.tuHoa(name) : name);

    const rateTag = (pw) => pw >= 1.5
      ? { txt: isEn ? "STRONG" : "VƯỢNG CÁT", cls: "text-jade bg-jade/15 border-jade/40" }
      : pw >= -0.4
        ? { txt: isEn ? "BALANCED" : "ỔN ĐỊNH", cls: "text-gold bg-gold/15 border-gold/40" }
        : { txt: isEn ? "MINDFUL" : "CẦN LƯU Ý", cls: "text-vermilion bg-vermilion/15 border-vermilion/40" };

    const fmtStarsWithBright = (p) => {
      if (p.chinhTinh && p.chinhTinh.length) {
        return p.chinhTinh.map((s) => `${starDisp(s)} (${brightLabel((p.brightness || {})[s] || brightnessTag(s, p.idx), lang)})`).join(", ");
      }
      const xc = chart.palaces[(p.idx + 6) % 12];
      if (xc && xc.chinhTinh && xc.chinhTinh.length) {
        const bStr = xc.chinhTinh.map((s) => `${starDisp(s)} (${brightLabel((xc.brightness || {})[s] || brightnessTag(s, xc.idx), lang)})`).join(", ");
        return isEn ? `Empty Major Star — borrows ${bStr} from ${palDisp(xc.name)}` : `Vô Chính Diệu (mượn ${bStr} từ ${palDisp(xc.name)})`;
      }
      return isEn ? "Empty Major Star" : "Vô Chính Diệu";
    };

    const menh = findPalaceByName(chart, "MỆNH");
    const than = chart.palaces[chart.thanIdx] || menh;
    const quan = findPalaceByName(chart, "QUAN LỘC");
    const tai = findPalaceByName(chart, "TÀI BẠCH");
    const phuc = findPalaceByName(chart, "PHÚC ĐỨC");
    const tat = findPalaceByName(chart, "TẬT ÁCH");

    const menhTone = summarizePalaceTone(chart, menh);
    const thanTone = summarizePalaceTone(chart, than);
    const occFit = evaluateOccupationFit(chart, profile, lang);

    const overview = {
      napAmLabel: isEn ? `${chart.napAm.en}` : `${chart.napAm.vi} (Hành ${chart.napAm.hanh})`,
      cucMenhLabel: isEn ? chart.cucMenh.en : chart.cucMenh.vi,
      amDuongLabel: chart.amDuongThuan
        ? (isEn ? "Yin–Yang Aligned (Smooth Flow)" : "Âm Dương Thuận Lý (Nội lực hài hòa)")
        : (isEn ? "Yin–Yang Contrast (Self-Made Grit)" : "Âm Dương Nghịch Lý (Tự lực vươn lên)"),
      cachCucTitle: isEn ? chart.cachCuc.en : chart.cachCuc.vi,
      cachCucDesc: isEn ? chart.cachCuc.descEn : chart.cachCuc.descVi,
      thanSummary: isEn
        ? `Body Palace anchors in ${palDisp(than.name)} (${chiDisp(than.chi)}) — the second half of life centers around this domain.`
        : `Cung Thân cư ${palDisp(than.name)} (${than.chi}) — từ trung vận trở đi cuộc đời xoay mạnh quanh trục ${palDisp(than.name)}.`,
    };

    // ---- PART 1: NATAL (BẢN MỆNH) ----
    const menhStarsTxt = fmtStarsWithBright(menh);
    const menhLead = menhTone.effectiveMain[0];
    const menhArch = menhLead ? STAR_ARCHETYPES[menhLead] : null;
    const menhTh = (menh.tuHoa || []).map((x) => `${thNameDisp(x.name)} ${starDisp(x.target)}`).join(", ");
    const triadTh = [...(menhTone.tamHop[0].tuHoa || []), ...(menhTone.tamHop[1].tuHoa || []), ...(menhTone.xc.tuHoa || [])];
    const triadThCat = triadTh.filter((x) => x.type === "cat").map((x) => `${thNameDisp(x.name)} (${starDisp(x.target)})`);
    const triadThKy = triadTh.filter((x) => x.type === "ky").map((x) => `${thNameDisp(x.name)} (${starDisp(x.target)})`);

    const cucMenhMap = {
      a_feeds_b: [
        `Cục (${chart.cucHanh}) sinh Mệnh (${chart.napAm.hanh}): hoàn cảnh bên ngoài và thời thế tự nhiên nâng đỡ bạn, dễ gặp cơ hội thuận lợi.`,
        `Frame (${hanhDisp(chart.cucHanh)}) nourishes Life (${hanhDisp(chart.napAm.hanh)}): outer environment naturally supports your trajectory and eases breakthroughs.`,
      ],
      b_feeds_a: [
        `Mệnh (${chart.napAm.hanh}) sinh Cục (${chart.cucHanh}): bạn thường là người chủ động cống hiến, bỏ công sức cho môi trường trước khi gặt thành quả.`,
        `Life (${hanhDisp(chart.napAm.hanh)}) nourishes Frame (${hanhDisp(chart.cucHanh)}): you invest steady personal effort into shaping your environment before reaping rewards.`,
      ],
      same: [
        `Cục và Mệnh cùng hành ${chart.cucHanh} (Tỷ Hòa): nội lực và hoàn cảnh đồng điệu, làm việc đúng sở trường sẽ tiến chắc chắn.`,
        `Frame and Life share ${hanhDisp(chart.cucHanh)}: inner drive and outer context move at a matching rhythm when you stay in your lane.`,
      ],
      a_clashes_b: [
        `Cục (${chart.cucHanh}) khắc Mệnh (${chart.napAm.hanh}): môi trường hay đặt ra thử thách và khuôn khổ buộc bạn phải rèn bản lĩnh vượt qua.`,
        `Frame (${hanhDisp(chart.cucHanh)}) checks Life (${hanhDisp(chart.napAm.hanh)}): circumstances test you with higher friction, sharpening grit and resilience.`,
      ],
      b_clashes_a: [
        `Mệnh (${chart.napAm.hanh}) khắc Cục (${chart.cucHanh}): bạn có xu hướng tự chủ, tự định hình hoàn cảnh nhưng dễ hao sức nếu ôm đồm.`,
        `Life (${hanhDisp(chart.napAm.hanh)}) checks Frame (${hanhDisp(chart.cucHanh)}): strong autonomy lets you reshape circumstances, though pacing prevents burnout.`,
      ],
    };

    const tuanPalaces = chart.palaces.filter((p) => (p.tuanTriet || []).includes("Tuần"));
    const trietPalaces = chart.palaces.filter((p) => (p.tuanTriet || []).includes("Triệt"));
    const menhVcdTuanTriet = !menh.chinhTinh.length && (menh.tuanTriet || []).length > 0;

    const natalCards = [
      {
        icon: "☯",
        title: isEn ? "Life Palace, Brightness & Transformations" : "Cung Mệnh, Độ Sáng & Tứ Hóa",
        tag: rateTag(menhTone.power),
        body: isEn
          ? `Life sits at ${chiDisp(menh.chi)} with ${menhStarsTxt} in the ${tsDisp(menh.trangSinh)} phase. ${menhArch ? menhArch.en : ""}${menhTh ? ` Direct natal ${menhTh} amplifies this core.` : ""}${triadThCat.length ? ` Trine/Opposite allies add ${triadThCat.slice(0, 2).join(", ")}.` : ""}${triadThKy.length ? ` Watch ${triadThKy.join(", ")} in your trine axis—handle sensitive decisions deliberately.` : ""}`
          : `Cung Mệnh tại ${menh.chi} mang ${menhStarsTxt}, trạng thái Tràng Sinh là ${menh.trangSinh}. ${menhArch ? menhArch.vi : ""}${menhTh ? ` Mệnh có ${menhTh} làm nổi bật cá tính.` : ""}${triadThCat.length ? ` Tam Hợp – Xung Chiếu có ${triadThCat.slice(0, 2).join(", ")} hỗ trợ.` : ""}${triadThKy.length ? ` Cần tiết chế điểm vướng từ ${triadThKy.join(", ")} trong tam hợp chiếu.` : ""}`,
        evidence: isEn
          ? `(${palDisp("MỆNH")} @ ${chiDisp(menh.chi)}: ${menhStarsTxt} • ${tsDisp(menh.trangSinh)}${menhTh ? ` • ${menhTh}` : ""})`
          : `(Mệnh tại ${menh.chi}: ${menhStarsTxt} • ${menh.trangSinh}${menhTh ? ` • ${menhTh}` : ""})`,
      },
      {
        icon: "🧭",
        title: isEn ? `Body Palace in ${palDisp(than.name)} (${chiDisp(than.chi)})` : `Thân Cư ${palDisp(than.name)} (${than.chi})`,
        tag: rateTag(thanTone.power),
        body: isEn
          ? `Your Body Palace aligns with ${palDisp(than.name)} (${chiDisp(than.chi)}: ${fmtStarsWithBright(than)}). While youth expresses the Life palace most vividly, from around age 30 onward your priorities, habits, and lasting achievements increasingly revolve around ${palDisp(than.name)}.`
          : `Thân cư ${palDisp(than.name)} (${than.chi}, tọa ${fmtStarsWithBright(than)}). Nếu tiền vận bộc lộ rõ qua cung Mệnh thì từ sau tuổi 30 trở đi, hướng phấn đấu, giá trị sống và thành tựu bền vững xoay mạnh quanh trục ${palDisp(than.name)}.`,
        evidence: isEn
          ? `(Body @ ${palDisp(than.name)} / ${chiDisp(than.chi)}: ${fmtStarsWithBright(than)})`
          : `(Thân cư ${palDisp(than.name)} tại ${than.chi}: ${fmtStarsWithBright(than)})`,
      },
      {
        icon: "⚖️",
        title: isEn ? "Life–Frame Element & Yin–Yang Flow" : "Mệnh – Cục Sinh Khắc & Âm Dương",
        tag: {
          txt: isEn ? (chart.cucMenh.code.includes("feeds") || chart.cucMenh.code === "same" ? "SUPPORTIVE" : "TEMPERED") : (chart.cucMenh.code.includes("feeds") || chart.cucMenh.code === "same" ? "THUẬN THẾ" : "RÈN Ý CHÍ"),
          cls: (chart.cucMenh.code === "a_feeds_b" || chart.cucMenh.code === "same") ? "text-jade bg-jade/15 border-jade/40" : "text-gold bg-gold/15 border-gold/40",
        },
        body: isEn
          ? `${(cucMenhMap[chart.cucMenh.code] || cucMenhMap.same)[1]} ${chart.amDuongThuan ? "Yin–Yang alignment brings steadier inward-outward harmony." : "Yin–Yang contrast rewards self-reliance, adaptability, and building your own path."}`
          : `${(cucMenhMap[chart.cucMenh.code] || cucMenhMap.same)[0]} ${chart.amDuongThuan ? "Âm Dương thuận lý giúp tâm thế và hoàn cảnh ít xung đột." : "Âm Dương nghịch lý rèn ý chí tự lập và khả năng xoay chuyển nghịch cảnh."}`,
        evidence: isEn
          ? `(${chart.napAm.en} • ${TV_EN.cuc(chart.cucName)} • ${chart.cucMenh.en})`
          : `(${chart.napAm.vi} • ${chart.cucName} • ${chart.cucMenh.vi})`,
      },
      {
        icon: "🌀",
        title: isEn ? "Core Pattern, Void (Tuan) & Cut-off (Triet)" : "Cách Cục & Tuần / Triệt",
        tag: {
          txt: isEn ? (menhVcdTuanTriet ? "STABILIZED" : "PATTERN") : (menhVcdTuanTriet ? "ĐẮC TUẦN TRIỆT" : "CÁCH CỤC"),
          cls: "text-gold bg-gold/15 border-gold/40",
        },
        body: isEn
          ? `${chart.cachCuc.en}: ${chart.cachCuc.descEn} Cut-off (Triet) sits at ${trietPalaces.map((x) => `${palDisp(x.name)} (${chiDisp(x.chi)})`).join(" & ")} (stronger friction in early life before age 30), while Void (Tuan) sits at ${tuanPalaces.map((x) => `${palDisp(x.name)} (${chiDisp(x.chi)})`).join(" & ")} (lifelong moderating detour).${menhVcdTuanTriet ? " Because Life has no major star, Tuan/Triet here acts as a protective stabilizer rather than a purely negative block." : ""}`
          : `${chart.cachCuc.vi}: ${chart.cachCuc.descVi} Triệt đóng tại ${trietPalaces.map((x) => `${palDisp(x.name)} (${x.chi})`).join(" & ")} (tác động rõ ở tiền vận trước 30 tuổi); Tuần đóng tại ${tuanPalaces.map((x) => `${palDisp(x.name)} (${x.chi})`).join(" & ")} (điều tiết xuyên suốt đời).${menhVcdTuanTriet ? " Mệnh Vô Chính Diệu gặp Tuần/Triệt lại giữ được độ vững và giảm bớt bấp bênh." : ""}`,
        evidence: isEn
          ? `(Triet: ${trietPalaces.map((x) => chiDisp(x.chi)).join("–")} • Tuan: ${tuanPalaces.map((x) => chiDisp(x.chi)).join("–")})`
          : `(Triệt: ${trietPalaces.map((x) => x.chi).join("–")} • Tuần: ${tuanPalaces.map((x) => x.chi).join("–")})`,
      },
    ];
    if (occFit) {
      natalCards.push({
        icon: occFit.icon,
        title: isEn ? `Profession Alignment: ${occFit.displayTitle}` : `Đối Chiếu Nghề Nghiệp: ${occFit.displayTitle}`,
        tag: { txt: occFit.badge, cls: occFit.badgeCls },
        body: `${occFit.summary} ${occFit.advice}`,
        evidence: `(${occFit.evidence})`,
      });
    }

    // ---- PART 2: ALL 12 PALACES LIFETIME (12 CUNG TRỌN ĐỜI) ----
    const palaces12 = PALACE_ORDER.map((vnName) => {
      const p = findPalaceByName(chart, vnName);
      const tone = summarizePalaceTone(chart, p);
      const lead = tone.effectiveMain[0] || "";
      const domainFn = PALACE_STAR_DOMAIN[vnName];
      const domainLine = lead && domainFn ? domainFn(lead, isEn) : (domainFn ? domainFn("", isEn) : "");
      const starsTxt = fmtStarsWithBright(p);
      const catHere = (p.phuTinh || []).filter((s) => CAT_STARS.includes(s)).map(starDisp);
      const satHere = (p.phuTinh || []).filter((s) => SAT_STARS.includes(s)).map(starDisp);
      const thHere = (p.tuHoa || []).map((x) => `${thNameDisp(x.name)} (${starDisp(x.target)})`);
      const ttNote = formatTuanTrietNote(p, isEn);

      const s1 = isEn
        ? `${palDisp(vnName)} (${chiDisp(p.chi)}) carries ${starsTxt} in the ${tsDisp(p.trangSinh)} stage${p.isThan ? " and also hosts your Body Palace" : ""}.`
        : `Cung ${palDisp(vnName)} (${p.chi}) có ${starsTxt}, trạng thái ${p.trangSinh}${p.isThan ? " và là cung Thân" : ""}.`;
      const s2 = domainLine || (isEn
        ? `Effective stars from this palace and its Trine/Opposite triad shape steady lifelong themes here.`
        : `Tổ hợp chính tinh và tam hợp chiếu định hình nhịp phát triển đặc trưng ở phương diện này.`);
      let s3Parts = [];
      if (thHere.length) s3Parts.push(isEn ? `Four Transformations here: ${thHere.join(", ")}.` : `Có ${thHere.join(", ")} kích hoạt rõ tác động trong cung.`);
      if (catHere.length) s3Parts.push(isEn ? `Supportive stars: ${catHere.join(", ")}.` : `Cát tinh đồng cung: ${catHere.join(", ")}.`);
      if (satHere.length) s3Parts.push(isEn ? `Challenges from ${satHere.join(", ")} ask for steadiness.` : `Sát/cô tinh ${satHere.join(", ")} nhắc giữ chừng mực và kiên nhẫn.`);
      if (ttNote) s3Parts.push(ttNote);
      if (!s3Parts.length) {
        const triadCat = tone.catList.slice(0, 3).map(starDisp);
        s3Parts.push(triadCat.length
          ? (isEn ? `Trine & Opposite bring auxiliary backing from ${triadCat.join(", ")}.` : `Tam Hợp – Xung Chiếu bổ trợ thêm ${triadCat.join(", ")}.`)
          : (isEn ? `Steady daily habits govern how smoothly this palace unfolds.` : `Nhịp tiến triển phụ thuộc nhiều vào sự bền bỉ và cách ứng xử hằng ngày.`));
      }
      const sentences = [s1, s2, s3Parts.slice(0, 2).join(" ")].filter(Boolean);
      const evBits = [
        `${palDisp(vnName)} @ ${chiDisp(p.chi)}`,
        starsTxt,
        tsDisp(p.trangSinh),
        ...thHere,
        ...(p.tuanTriet || []).map((x) => (isEn ? TV_EN.tuanTriet(x) : x)),
      ];

      return {
        idx: p.idx,
        name: vnName,
        label: palDisp(vnName),
        origTerm: TV_EN.palaceOrig(vnName),
        chi: chiDisp(p.chi),
        isMenh: p.isMenh,
        isThan: p.isThan,
        daiVan: p.daiVan,
        trangSinh: tsDisp(p.trangSinh),
        tag: rateTag(tone.power),
        sentences,
        evidence: `(${evBits.join(" • ")})`,
        occupationFit: vnName === "QUAN LỘC" ? occFit : null,
      };
    });

    // ---- PART 3: LIFETIME MAJOR DECADES (ĐẠI VẬN SUỐT ĐỜI) + ANNUAL FLOW ----
    const sortedByDv = [...chart.palaces].sort((a, b) => a.daiVan - b.daiVan);
    const birthYear = chart.lunar.year;
    const decades = sortedByDv.map((p, step) => {
      const ageStart = p.daiVan;
      const ageEnd = ageStart + 9;
      const yearStart = birthYear + ageStart - 1;
      const yearEnd = birthYear + ageEnd - 1;
      const isCurrent = chart.ageNow >= ageStart && chart.ageNow <= ageEnd;
      const isPast = chart.ageNow > ageEnd;
      const isFuture = chart.ageNow < ageStart;

      const tone = summarizePalaceTone(chart, p);
      const triadSet = new Set([p.idx, (p.idx + 4) % 12, (p.idx + 8) % 12, (p.idx + 6) % 12]);
      let dvScore = tone.power;
      const dvTuHoa = (p.dvTuHoa || []).map((th) => {
        const hitsOwnTriad = triadSet.has(th.palaceIdx);
        if (hitsOwnTriad) dvScore += th.type === "ky" ? -1.1 : 1.1;
        return {
          name: th.name,
          label: thNameDisp(th.name),
          star: starDisp(th.target),
          targetPalace: th.palaceName ? palDisp(th.palaceName) : "",
          targetPalaceIdx: th.palaceIdx,
          type: th.type,
          hitsOwnTriad,
        };
      });

      const leadStar = tone.effectiveMain[0] || "";
      const arch = STAR_ARCHETYPES[leadStar];
      const dvLoc = dvTuHoa.find((x) => x.name === "Hóa Lộc");
      const dvQuyen = dvTuHoa.find((x) => x.name === "Hóa Quyền");
      const dvKhoa = dvTuHoa.find((x) => x.name === "Hóa Khoa");
      const dvKy = dvTuHoa.find((x) => x.name === "Hóa Kỵ");
      const isYouth = ageEnd <= 18;
      const isElder = ageStart >= 65;

      const careerTopic = isYouth
        ? (isEn
            ? `Formative years (${ageStart}–${ageEnd}y): focus on learning habits, curiosity, and family guidance rather than career pressure${dvKhoa && dvKhoa.targetPalace ? ` (Decade Fame activates ${dvKhoa.targetPalace})` : ""}.`
            : `Giai đoạn nền tảng (${ageStart}–${ageEnd}t): trọng tâm là nếp học tập, rèn tính cách và định hướng từ gia đình${dvKhoa && dvKhoa.targetPalace ? ` (Đại vận Hóa Khoa vào ${dvKhoa.targetPalace} lợi thi cử, tiếp thu)` : ""}.`)
        : isElder
          ? (isEn
              ? `Maturity & legacy (${ageStart}–${ageEnd}y): shift from grinding to mentoring, stewardship, and passing down experience through ${palDisp(p.name)}.`
              : `Giai đoạn chín muồi (${ageStart}–${ageEnd}t): ưu tiên truyền kinh nghiệm, giữ uy tín và chọn việc nhẹ nhàng gắn với trục ${palDisp(p.name)}.`)
          : (isEn
              ? `Focus shifts onto ${palDisp(p.name)} (${fmtStarsWithBright(p)}). ${arch ? arch.careerEn : "Steady execution builds standing."}${dvQuyen && dvQuyen.targetPalace ? ` Decade Power activates ${dvQuyen.targetPalace}, favoring initiative there.` : ""}${(p.name === "QUAN LỘC" || (dvLoc && dvLoc.targetPalace === palDisp("QUAN LỘC"))) && occFit ? ` Aligns closely with your ${occFit.label} path.` : ""}`
              : `Trọng tâm 10 năm xoay quanh cung ${palDisp(p.name)} (${fmtStarsWithBright(p)}). ${arch ? arch.careerVi : ""}${dvQuyen && dvQuyen.targetPalace ? ` Đại vận Hóa Quyền chiếu ${dvQuyen.targetPalace} tăng sức chủ động và trách nhiệm.` : ""}${(p.name === "QUAN LỘC" || (dvLoc && dvLoc.targetPalace === "Quan Lộc")) && occFit ? ` Giai đoạn này chạm trực tiếp trục nghề ${occFit.label}.` : ""}`);

      const financeTopic = isYouth
        ? (isEn ? "Material needs rest on family support; learn simple saving habits early." : "Kinh tế phụ thuộc gia đình; tập thói quen trân trọng nguồn lực từ sớm.")
        : (isEn
            ? `Decade Abundance (Lu) enters ${dvLoc ? dvLoc.targetPalace : palDisp(p.name)}, highlighting cashflow opportunities there.${dvKy && dvKy.targetPalace ? ` Guard against leaks or over-commitment in ${dvKy.targetPalace} (Decade Obstacle).` : ""}`
            : `Đại vận Hóa Lộc nhập ${dvLoc ? dvLoc.targetPalace : palDisp(p.name)} mở đường tài lộc từ hướng này.${dvKy && dvKy.targetPalace ? ` Lưu ý tránh chi vội hoặc vướng rắc rối giấy tờ/tiền bạc ở mảng ${dvKy.targetPalace} (Hóa Kỵ).` : ""}`);

      const relTopic = isYouth
        ? (isEn ? "Family environment and early peer circles shape social confidence." : "Tình cảm tập trung vào gắn kết cha mẹ – thầy cô và bạn học.")
        : (isEn
            ? `Through ${palDisp(p.name)}${dvLoc ? ` and ${dvLoc.targetPalace}` : ""}, emotional bonds evolve via ${arch ? arch.loveEn.toLowerCase() : "clear communication and shared commitments."}`
            : `Qua trục ${palDisp(p.name)}${p.name === "PHU THÊ" ? " (trực tiếp chạm cung Phu Thê)" : ""}, chuyện tình cảm và gia đạo chuộng sự lắng nghe và chia sẻ thực tế.`);

      const healthTopic = isEn
        ? `Keep balanced rest and stress outlets during ${tsDisp(p.trangSinh)} energy${tone.satList.length ? `; ${tone.satList.slice(0, 2).map(starDisp).join(", ")} in triad favors slower pacing over extremes` : ""}.`
        : `Giữ nhịp sinh hoạt điều độ theo khí ${p.trangSinh}${tone.satList.length ? `; có ${tone.satList.slice(0, 2).join(", ")} hội chiếu nên tránh làm quá sức hoặc dồn căng thẳng` : ""}.`;

      const opps = [];
      if (dvLoc && dvLoc.targetPalace) opps.push(isEn ? `Abundance (Lu) on ${dvLoc.star} in ${dvLoc.targetPalace} opens smoother gains.` : `Đại vận Hóa Lộc (${dvLoc.star}) tại ${dvLoc.targetPalace} mở cơ hội thuận lợi.`);
      if (dvKhoa && dvKhoa.targetPalace) opps.push(isEn ? `Fame (Ke) on ${dvKhoa.star} in ${dvKhoa.targetPalace} brings mentors and clarity.` : `Hóa Khoa (${dvKhoa.star}) tại ${dvKhoa.targetPalace} hỗ trợ danh tiếng, giải nguy.`);
      if (tone.catList.length && opps.length < 2) opps.push(isEn ? `Benefics (${tone.catList.slice(0, 3).map(starDisp).join(", ")}) reinforce triad backing.` : `Cát tinh hội chiếu (${tone.catList.slice(0, 3).join(", ")}) tăng quý nhân nâng đỡ.`);

      const cautions = [];
      if (dvKy && dvKy.targetPalace) cautions.push(isEn ? `Obstacle (Ji) on ${dvKy.star} in ${dvKy.targetPalace}: slow down and verify commitments here.` : `Đại vận Hóa Kỵ (${dvKy.star}) tại ${dvKy.targetPalace}: dễ lo toan hoặc vướng hiểu lầm ở mảng này.`);
      if ((p.tuanTriet || []).length) cautions.push(formatTuanTrietNote(p, isEn));
      if (tone.satList.length && cautions.length < 2) cautions.push(isEn ? `Malefics (${tone.satList.slice(0, 3).map(starDisp).join(", ")}) in triad call for risk buffers.` : `Sát tinh hội chiếu (${tone.satList.slice(0, 3).join(", ")}) nhắc tránh mạo hiểm nóng vội.`);
      if (!cautions.length) cautions.push(isEn ? "Avoid complacency during quiet years; build reserves steadily." : "Giữ kỷ luật đều ngay cả lúc thuận lợi để tích lũy cho chặng sau.");

      const evParts = [
        `${palDisp(p.name)} (${canDisp(p.canIdx)} ${chiDisp(p.chi)})`,
        fmtStarsWithBright(p),
        tsDisp(p.trangSinh),
        ...(p.tuanTriet || []).map((x) => (isEn ? TV_EN.tuanTriet(x) : x)),
      ];

      return {
        step,
        palaceIdx: p.idx,
        palaceName: p.name,
        palaceLabel: palDisp(p.name),
        chi: chiDisp(p.chi),
        can: canDisp(p.canIdx),
        ageStart,
        ageEnd,
        yearStart,
        yearEnd,
        isCurrent,
        isPast,
        isFuture,
        score: Number(dvScore.toFixed(2)),
        tag: rateTag(dvScore),
        trangSinh: tsDisp(p.trangSinh),
        dvTuHoa,
        topics: { career: careerTopic, finance: financeTopic, relationships: relTopic, health: healthTopic },
        opportunities: opps.slice(0, 2),
        cautions: cautions.slice(0, 2),
        evidence: `(${evParts.join(" • ")})`,
      };
    });

    // Annual flow (Lưu niên năm nay) nested inside current decade (or pre-first decade if ageNow < cucVal)
    const lnPal = chart.palaces[chart.luuNienIdx] || menh;
    const lnTone = summarizePalaceTone(chart, lnPal);
    const lnTuHoa = (chart.luuNienTuHoa || []).map((th) => ({
      label: thNameDisp(th.name),
      star: starDisp(th.target),
      targetPalace: th.palaceName ? palDisp(th.palaceName) : "",
      targetPalaceIdx: th.palaceIdx,
      type: th.type,
    }));
    const lnLoc = lnTuHoa.find((x) => x.type === "cat");
    const lnKy = lnTuHoa.find((x) => x.type === "ky");
    const activeDvObj = decades.find((d) => d.isCurrent) || decades[0];
    const annualFlow = {
      year: chart.luuNienYear,
      ageNow: chart.ageNow,
      canChi: isEn ? TV_EN.yearCanChi(chart.luuNienCanIdx, chart.luuNienIdx) : `${CAN[chart.luuNienCanIdx]} ${CHI[chart.luuNienIdx]}`,
      palaceIdx: lnPal.idx,
      palaceName: lnPal.name,
      palaceLabel: palDisp(lnPal.name),
      chi: chiDisp(lnPal.chi),
      isPreFirstDecade: chart.ageNow < chart.cucVal,
      starsSummary: fmtStarsWithBright(lnPal),
      tuHoaList: lnTuHoa,
      body: isEn
        ? `In ${chart.luuNienYear} (${TV_EN.yearCanChi(chart.luuNienCanIdx, chart.luuNienIdx)}, age ${chart.ageNow}), the Year Lord activates ${palDisp(lnPal.name)} (${chiDisp(lnPal.chi)}: ${fmtStarsWithBright(lnPal)}) within your ${activeDvObj.ageStart}–${activeDvObj.ageEnd}y ${activeDvObj.palaceLabel} decade.${lnLoc && lnLoc.targetPalace ? ` Annual ${lnLoc.label} brightens ${lnLoc.targetPalace}` : ""}${lnKy && lnKy.targetPalace ? `, while ${lnKy.label} asks for care around ${lnKy.targetPalace}.` : "."}`
        : `Năm ${chart.luuNienYear} (${CAN[chart.luuNienCanIdx]} ${CHI[chart.luuNienIdx]}, ${chart.ageNow} tuổi âm), Thái Tuế Lưu Niên kích hoạt cung ${palDisp(lnPal.name)} (${lnPal.chi}: ${fmtStarsWithBright(lnPal)}) nằm trong khung Đại Vận ${activeDvObj.ageStart}–${activeDvObj.ageEnd}t (${activeDvObj.palaceLabel}).${lnLoc && lnLoc.targetPalace ? ` Lưu Niên ${lnLoc.label} soi sáng ${lnLoc.targetPalace}` : ""}${lnKy && lnKy.targetPalace ? `, còn ${lnKy.label} nhắc cẩn trọng mảng ${lnKy.targetPalace}.` : "."}`,
      evidence: isEn
        ? `(Annual ${chart.luuNienYear} @ ${palDisp(lnPal.name)} / ${chiDisp(lnPal.chi)} • ${rateTag(lnTone.power).txt})`
        : `(Lưu niên ${chart.luuNienYear} tại ${palDisp(lnPal.name)} / ${lnPal.chi} • ${rateTag(lnTone.power).txt})`,
    };

    // ---- PART 4: LIFE SUMMARY (TỔNG KẾT ĐỜI) ----
    const adultDecades = decades.filter((d) => d.ageEnd >= 18 && d.ageStart <= 75);
    const pool = adultDecades.length >= 4 ? adultDecades : decades;
    const byHigh = [...pool].sort((a, b) => b.score - a.score || a.ageStart - b.ageStart);
    const peakDecades = byHigh.slice(0, 3).map((d) => ({
      palaceIdx: d.palaceIdx,
      palaceLabel: d.palaceLabel,
      chi: d.chi,
      ageRange: isEn ? `${d.ageStart}–${d.ageEnd}y` : `${d.ageStart}–${d.ageEnd} tuổi`,
      yearRange: `${d.yearStart}–${d.yearEnd}`,
      reason: d.opportunities[0] || (isEn ? `Strong ${d.palaceLabel} synergy supports major growth.` : `Cung ${d.palaceLabel} vượng khí giúp dễ bứt phá thành tựu.`),
      evidence: d.evidence,
    }));
    const peakSet = new Set(peakDecades.map((x) => x.palaceIdx));
    const byLow = [...pool].filter((d) => !peakSet.has(d.palaceIdx)).sort((a, b) => a.score - b.score || a.ageStart - b.ageStart);
    const cautionDecades = byLow.slice(0, 2).map((d) => ({
      palaceIdx: d.palaceIdx,
      palaceLabel: d.palaceLabel,
      chi: d.chi,
      ageRange: isEn ? `${d.ageStart}–${d.ageEnd}y` : `${d.ageStart}–${d.ageEnd} tuổi`,
      yearRange: `${d.yearStart}–${d.yearEnd}`,
      reason: d.cautions[0] || (isEn ? `Higher friction in ${d.palaceLabel} rewards measured steps.` : `Áp lực từ sát/kỵ tinh ở ${d.palaceLabel} đòi hỏi đi chậm chắc.`),
      advice: isEn ? `Consolidate core reserves and avoid impulsive leaps during ${d.ageStart}–${d.ageEnd}y.` : `Ưu tiên bảo toàn thành quả và kiểm tra kỹ cam kết lớn giai đoạn ${d.ageStart}–${d.ageEnd}t.`,
      evidence: d.evidence,
    }));

    const quanLead = (summarizePalaceTone(chart, quan).effectiveMain || [])[0];
    const taiTone = summarizePalaceTone(chart, tai);
    const taiLead = (taiTone.effectiveMain || [])[0];
    const taiLoc = tai.phuTinh.includes("Lộc Tồn") || (tai.tuHoa || []).some((x) => x.name === "Hóa Lộc");
    const phucTone = summarizePalaceTone(chart, phuc);
    const lifeThemes = [
      {
        title: isEn ? "Destiny & Life Direction (Life–Body)" : "Trục Bản Mệnh – Hậu Vận (Mệnh – Thân)",
        text: isEn
          ? `${chart.cachCuc.en} anchors your core identity in ${palDisp("MỆNH")} (${fmtStarsWithBright(menh)}), while ${palDisp(than.name)} as Body Palace guides how values mature after age 30.`
          : `Bản mệnh mang cách ${chart.cachCuc.vi} (${fmtStarsWithBright(menh)} tại ${menh.chi}), kết hợp Thân cư ${palDisp(than.name)} (${than.chi}) định hướng hậu vận.`,
      },
      {
        title: isEn ? "Career & Wealth Trajectory" : "Trục Công Danh – Tài Lộc (Quan – Tài)",
        text: isEn
          ? `Career momentum builds via ${quanLead ? starDisp(quanLead) : "adaptability"} in ${palDisp("QUAN LỘC")} (${chiDisp(quan.chi)}) paired with ${taiLead ? starDisp(taiLead) : "steady accumulation"} in ${palDisp("TÀI BẠCH")}${taiLoc ? " and Wealth Keeper / Abundance support" : ""}.${occFit ? ` With ${occFit.label}, lean into ${occFit.matchedMain.length ? occFit.matchedMain.map(starDisp).join(" & ") : (quanLead ? starDisp(quanLead) : "your strengths")}.` : ""}`
          : `Đường sự nghiệp dựa vào ${quanLead || "sự linh hoạt"} ở ${palDisp("QUAN LỘC")} (${quan.chi}) đi cùng ${taiLead || "tích lũy bền"} ở ${palDisp("TÀI BẠCH")}${taiLoc ? " (có Lộc Tồn / Hóa Lộc hỗ trợ tụ tài)" : ""}.${occFit ? ` Khi theo hướng ${occFit.label}, phát huy rõ nhất qua ${occFit.matchedMain.length ? occFit.matchedMain.join(" + ") : (quanLead || "Quan Lộc")}.` : ""}`,
      },
      {
        title: isEn ? "Inner Reserve & Wellbeing (Fortune–Health)" : "Hậu Thuẫn Tinh Thần & Sức Khỏe (Phúc – Tật)",
        text: isEn
          ? `${palDisp("PHÚC ĐỨC")} (${chiDisp(phuc.chi)}: ${fmtStarsWithBright(phuc)}) acts as a buffer for ${palDisp("TẬT ÁCH")} (${chiDisp(tat.chi)}) — maintaining sleep, steady movement, and family ties protects long-term vitality.`
          : `Cung ${palDisp("PHÚC ĐỨC")} (${phuc.chi}: ${fmtStarsWithBright(phuc)}) làm hậu thuẫn cho ${palDisp("TẬT ÁCH")} (${tat.chi}; điểm tựa ${phucTone.power >= 0 ? "ổn định" : "cần vun bồi thêm"}). Giữ nhịp nghỉ ngơi và đời sống tinh thần thiện lành giúp hóa giải áp lực dài hạn.`,
      },
    ];

    const methodologyNote = isEn
      ? "School & Rules Note: Chart placement follows the Southern/iztro-verified convention (UTC+7 Lunar conversion, leap-month days 1–15 kept / 16+ advanced, late-Rat 23:00–23:59 counted on next lunar day, Five-Tiger Palace Stems for Major Decades, and Yang-Metal / Yang-Earth / Yang-Water / Yin-Water stems (Geng/Wu/Ren/Gui) Four Transformations). Note that Eastern astrology schools sometimes differ on minor transformation stars (Geng/Ren/Gui), star brightness tables, and whether annual luck weights Year Lord (Tai Sui) or Minor Limit (Xiao Xian)."
      : "Ghi chú trường phái: Lá số an theo quy chuẩn nhất quán (âm lịch UTC+7, tháng nhuận ngày 1–15 tính tháng nhuận / từ 16 sang tháng kế, giờ Tý muộn 23h–23h59 tính ngày hôm sau — đối chiếu khớp với thư viện iztro; Ngũ Hổ Độn an Can Đại Vận; Tứ Hóa Canh/Mậu/Nhâm/Quý và Thái Tuế Lưu Niên). Lưu ý một số phái Tử Vi có khác biệt ở vài can Tứ Hóa (Canh, Nhâm, Quý), bảng độ sáng Miếu–Vượng–Hãm hoặc cách tính Tiểu Hạn.";

    const disclaimer = isEn
      ? "Traditional Purple Star Astrology reference compiled from chart rules — offered for reflection and perspective, not as medical, financial, or legal advice."
      : "Luận giải tham khảo theo quy tắc Tử Vi Đẩu Số truyền thống từ chính lá số của bạn — không thay thế chẩn đoán y tế, tư vấn tài chính hay pháp lý.";

    return {
      overview,
      natal: {
        title: isEn ? "1. Natal Foundation (Life & Body)" : "1. Bản Mệnh Cốt Lõi",
        cards: natalCards,
      },
      palaces12,
      decades,
      annualFlow,
      summary: {
        title: isEn ? "4. Lifetime Synthesis" : "4. Tổng Kết Cuộc Đời",
        peakDecades,
        cautionDecades,
        lifeThemes,
      },
      methodologyNote,
      disclaimer,
    };
  }

  /* =================================================================
     RELATIONSHIP (TƯƠNG QUAN) READING ENGINE
     Everything below is derived from the chart objects only.
     ================================================================= */
  const PAL_NAME = {
    "MỆNH": ["Mệnh", "Life"], "PHỤ MẪU": ["Phụ Mẫu", "Parents"], "PHÚC ĐỨC": ["Phúc Đức", "Fortune & Virtue"],
    "ĐIỀN TRẠCH": ["Điền Trạch", "Property"], "QUAN LỘC": ["Quan Lộc", "Career"], "NÔ BỘC": ["Nô Bộc", "Friends & Subordinates"],
    "THIÊN DI": ["Thiên Di", "Travel & Outer World"], "TẬT ÁCH": ["Tật Ách", "Health"], "TÀI BẠCH": ["Tài Bạch", "Wealth"],
    "TỬ TỨC": ["Tử Tức", "Children"], "PHU THÊ": ["Phu Thê", "Spouse"], "HUYNH ĐỆ": ["Huynh Đệ", "Siblings"],
  };

  // Generic, traditional temperament table for the 14 main stars.
  // style: cuong (assertive) | nhu (soft/warm) | tri (intellectual) | thuc (practical)
  const STAR_TRAITS = {
    "Tử Vi":      { style: "cuong", vi: "quyết đoán, trọng phẩm giá, có khí chất dẫn dắt", en: "decisive, dignified, with a natural leadership presence", wvi: "dễ tự ái và muốn mọi việc theo ý mình", wen: "can be proud and insist on having things their way" },
    "Thiên Cơ":   { style: "tri",   vi: "nhanh nhạy, giỏi tính toán, nhiều ý tưởng", en: "quick-witted, strategic and full of ideas", wvi: "hay nghĩ nhiều, lo xa và khó dứt khoát", wen: "tends to overthink, worry ahead and hesitate" },
    "Thái Dương": { style: "cuong", vi: "hào sảng, sáng sủa, thích che chở và được ghi nhận", en: "generous, open and protective, wanting recognition", wvi: "coi trọng thể diện, chịu thiệt mà ít nói ra", wen: "guards their pride and absorbs hurt without saying so" },
    "Vũ Khúc":    { style: "thuc",  vi: "thực tế, kỷ luật, coi trọng hành động và tiền bạc", en: "practical, disciplined, action- and money-minded", wvi: "ít lời ngọt ngào, dễ khô khan và nghiêm nghị", wen: "sparing with sweet words, can seem dry or stern" },
    "Thiên Đồng": { style: "nhu",   vi: "hiền hòa, dễ gần, thích bình yên và hòa giải", en: "gentle, approachable, peace-loving and conciliatory", wvi: "ngại va chạm, dễ ỷ lại và trì hoãn", wen: "avoids confrontation, can lean on others and procrastinate" },
    "Liêm Trinh": { style: "cuong", vi: "nguyên tắc, tự trọng, tình cảm sâu và kín đáo", en: "principled, self-respecting, with deep but private feelings", wvi: "dễ ghen ngầm, cầu toàn và khó nói điều trong lòng", wen: "prone to quiet jealousy, perfectionism and bottling things up" },
    "Thiên Phủ":  { style: "thuc",  vi: "điềm đạm, biết giữ gìn, đáng tin cậy", en: "composed, a good steward, dependable", wvi: "quá thận trọng, ngại thay đổi", wen: "overly cautious and slow to change" },
    "Thái Âm":    { style: "nhu",   vi: "dịu dàng, tinh tế, giàu trực giác", en: "gentle, refined, intuitive", wvi: "nhạy cảm, hay tủi thân và giấu cảm xúc", wen: "sensitive, easily hurt and prone to hiding feelings" },
    "Tham Lang":  { style: "cuong", vi: "quyến rũ, đa tài, nhiều khát vọng và thích trải nghiệm", en: "charming, versatile, ambitious and experience-hungry", wvi: "ham nhiều thứ cùng lúc, dễ thiếu kiên định", wen: "wants many things at once and can lack steadiness" },
    "Cự Môn":     { style: "tri",   vi: "sắc sảo, giỏi lý luận và nhìn ra vấn đề", en: "sharp, analytical and quick to spot problems", wvi: "lời nói dễ gây hiểu lầm, hay hoài nghi", wen: "words can be misread; inclined to doubt" },
    "Thiên Tướng":{ style: "nhu",   vi: "chính trực, chu đáo, giữ chữ tín", en: "upright, considerate and true to their word", wvi: "hay chiều lòng người, thiếu dứt khoát khi bị áp lực", wen: "accommodating, indecisive under pressure" },
    "Thiên Lương":{ style: "nhu",   vi: "nhân hậu, bao dung, hay che chở và khuyên bảo", en: "kind, tolerant, protective and advising", wvi: "dễ lên giọng răn dạy và ôm đồm lo cho người khác", wen: "can lecture and over-shoulder other people's problems" },
    "Thất Sát":   { style: "cuong", vi: "dứt khoát, can đảm, thích tự lập", en: "decisive, brave and self-reliant", wvi: "nóng nảy, cứng rắn, ít chịu nhượng bộ", wen: "hot-tempered, rigid and slow to yield" },
    "Phá Quân":   { style: "cuong", vi: "dám phá cũ xây mới, thích đổi thay", en: "bold, willing to break the old and build the new", wvi: "hay biến động, dễ chán và khó ổn định", wen: "restless, easily bored and hard to settle" },
  };

  const STYLE_PAIR = {
    "cuong|cuong": {
      vi: (x, y) => `${x} và ${y} đều thiên về kiểu chủ động, thích nắm quyền quyết định. Khi cùng hướng, hai người tạo ra sức bật rất lớn; khi khác hướng, dễ biến thành cuộc giằng co xem ai là người dẫn dắt. Nên thống nhất từ đầu ai quyết định mảng nào.`,
      en: (x, y) => `${x} and ${y} both lean assertive and like to hold the decision. When they point the same way the momentum is strong; when they do not, it easily turns into a tug-of-war over who leads. Agree early on who decides which area.` },
    "cuong|nhu": {
      vi: (x, y) => `${x} thiên về chủ động, quyết đoán; ${y} thiên về mềm mỏng, giàu cảm xúc. Hai kiểu tính này bổ sung nhau nếu ${x} chịu lắng nghe và ${y} dám nói ra ý mình; nếu không, ${y} dễ im lặng chịu đựng còn ${x} không hay biết.`,
      en: (x, y) => `${x} leans assertive and decisive; ${y} leans gentle and feeling-led. They complement each other if ${x} listens and ${y} dares to speak up; otherwise ${y} quietly absorbs things while ${x} has no idea.` },
    "cuong|thuc": {
      vi: (x, y) => `${x} đề ra hướng đi và dám bứt phá, ${y} cân nhắc tính khả thi và giữ nền móng. Hợp tác tốt khi ${x} chấp nhận số liệu của ${y}, còn ${y} chấp nhận chút liều lĩnh có tính toán.`,
      en: (x, y) => `${x} sets the direction and pushes ahead, while ${y} weighs feasibility and keeps the foundation steady. It works when ${x} respects ${y}'s numbers and ${y} accepts some calculated risk.` },
    "cuong|tri": {
      vi: (x, y) => `${x} quyết liệt, thích hành động; ${y} phân tích và nhìn ra rủi ro. ${y} giúp ${x} bớt liều, ${x} kéo ${y} ra khỏi vòng suy nghĩ; xung đột thường xuất hiện khi ${x} thấy ${y} "nghĩ nhiều" còn ${y} thấy ${x} "nóng vội".`,
      en: (x, y) => `${x} is forceful and action-first; ${y} analyses and spots risks. ${y} tempers ${x}'s haste and ${x} pulls ${y} out of over-thinking; friction appears when ${x} finds ${y} slow and ${y} finds ${x} rash.` },
    "nhu|nhu": {
      vi: (x, y) => `${x} và ${y} đều ôn hòa, ấm áp nên hiếm khi to tiếng. Điểm cần chú ý là cả hai cùng ngại va chạm, dễ né tránh vấn đề khó và trì hoãn quyết định; nên có một người chủ động đặt lịch bàn việc quan trọng.`,
      en: (x, y) => `${x} and ${y} are both warm and gentle, so raised voices are rare. The catch is that both avoid confrontation, dodge hard topics and postpone decisions; one of them should take the lead in scheduling important talks.` },
    "nhu|thuc": {
      vi: (x, y) => `${x} giàu cảm xúc và tinh tế, ${y} thực tế và chắc chắn. Sự kết hợp mang lại cảm giác ấm áp mà vẫn ổn định, miễn là ${y} nhớ nói lời quan tâm thay vì chỉ làm, và ${x} nói rõ điều mình cần.`,
      en: (x, y) => `${x} is feeling-led and sensitive, ${y} is practical and solid. Together they feel warm yet stable, provided ${y} remembers to voice care rather than just act, and ${x} states what they need.` },
    "nhu|tri": {
      vi: (x, y) => `${x} cần được thấu hiểu về cảm xúc trước, còn ${y} quen phân tích bằng lý trí. Nếu ${y} lắng nghe trước khi đưa lý lẽ và ${x} chịu nghe góc nhìn khách quan, hai người bổ sung nhau rất tốt.`,
      en: (x, y) => `${x} needs emotional understanding first, while ${y} is used to analysing with logic. If ${y} listens before reasoning and ${x} is open to an objective view, the two complement each other well.` },
    "thuc|thuc": {
      vi: (x, y) => `${x} và ${y} đều thực tế, thiên về làm hơn nói và ưa sự ổn định. Mối quan hệ ít bất ngờ, đáng tin cậy, nhưng dễ trở nên khô khan hoặc thiếu đổi mới nếu không chủ động tạo niềm vui chung.`,
      en: (x, y) => `${x} and ${y} are both practical, doers more than talkers, and value stability. The bond is dependable with few surprises, but can turn dry or stagnant unless they deliberately create shared enjoyment.` },
    "thuc|tri": {
      vi: (x, y) => `${x} thực tế, ${y} giỏi phân tích: kế hoạch thường chặt chẽ, khả thi. Điều cần tránh là cả hai cùng cầu toàn nên chậm quyết định hoặc ít chia sẻ cảm xúc.`,
      en: (x, y) => `${x} is practical and ${y} analytical, so plans tend to be thorough and workable. Watch out for shared perfectionism that slows decisions or leaves little room for feelings.` },
    "tri|tri": {
      vi: (x, y) => `${x} và ${y} đều thiên về trí tuệ và lời nói, nên trao đổi ý tưởng rất sôi nổi. Mặt trái là dễ tranh luận để thắng lý, nghĩ nhiều hơn làm, hoặc hiểu lầm vì từ ngữ.`,
      en: (x, y) => `${x} and ${y} both live in the mind and in words, so idea-sharing is lively. The downside is debating to win, thinking more than doing, or misunderstandings over wording.` },
  };

  function branchKind(rel) {
    const c = rel.code;
    const hasBad = rel.tags.some((t) => t === "tuonghinh" || t === "luchai" || t === "tuhinh" || t === "lucxung");
    if (c === "lucxung" || c === "luchai" || c === "tuonghinh") return "bad";
    if (c === "luchop" || c === "tamhop" || c === "same") return hasBad ? "mixed" : "good";
    return "neutral";
  }

  function geoPhrase(rel, isEn) {
    // [vi phrase, vi preposition, en phrase, en preposition]
    const verbs = {
      same:      ["trùng cung (cùng địa chi)", "với", "shares the same branch", "as"],
      lucxung:   ["xung chiếu", "", "sits in direct opposition", "to"],
      luchop:    ["nhị hợp (lục hợp)", "với", "is in six-harmony", "with"],
      tamhop:    ["tam hợp", "với", "is in trine", "with"],
      luchai:    ["không xung chiếu hay hợp mà ở thế lục hại", "với", "is neither opposed nor harmonious but in six-harm", "with"],
      tuonghinh: ["không xung chiếu hay hợp mà ở thế tương hình", "với", "is neither opposed nor harmonious but in mutual punishment", "with"],
      tamhoi:    ["chỉ cùng phương tam hội (bán tam hội, lực kết nối nhẹ)", "với", "only partly shares a directional trio (light link)", "with"],
      neutral:   ["không xung chiếu, tam hợp hay nhị hợp (chỉ liên hệ gián tiếp)", "với", "has no opposition, trine or six-harmony (only an indirect link)", "with"],
    };
    const v = verbs[rel.code];
    const extras = rel.tags.filter((t) => t !== rel.code && (t === "luchai" || t === "tuonghinh" || t === "tuhinh"));
    const extraTxt = extras.length
      ? (isEn ? ` (also ${extras.map((t) => BRANCH_LABEL[t].en).join(" and ")})` : ` (kèm ${extras.map((t) => BRANCH_LABEL[t].vi).join(" và ")})`)
      : "";
    return isEn ? `${v[2]}${extraTxt} ${v[3]}`.trim() : `${v[0]}${extraTxt} ${v[1]}`.trim();
  }

  function branchMeaning(rel, isEn) {
    const f = (v, e) => (isEn ? e : v);
    const tags = rel.tags;
    const cA = isEn ? CHI_EN[rel.a] : CHI[rel.a];
    const cB = isEn ? CHI_EN[rel.b] : CHI[rel.b];
    const bList = (arr) => arr.map((i) => (isEn ? CHI_EN[i] : CHI[i])).join("–");
    const parts = [];
    const th = TAM_HOP_GROUPS.find((g) => g.idx.includes(rel.a) && g.idx.includes(rel.b));
    const thoi = TAM_HOI_GROUPS.find((g) => g.idx.includes(rel.a) && g.idx.includes(rel.b));
    if (tags.includes("same")) {
      parts.push(f(`Hai người cùng địa chi ${cA}: cùng nhịp sống, dễ hiểu nhau theo bản năng nhưng cũng giống nhau cả ở điểm yếu.`,
        `You share the branch ${cA}: a similar life rhythm and an instinctive understanding, but also the same blind spots.`));
    }
    if (tags.includes("tuhinh")) {
      parts.push(f(`${cA} thuộc nhóm Tự Hình (${cA}–${cA}): mỗi người dễ tự gây áp lực cho chính mình, nên khi gặp nhau thói quen tự trách hoặc cầu toàn có thể bị nhân đôi.`,
        `${cA} is a self-punishment branch (${cA}–${cA}): each tends to pressure themselves, so self-criticism or perfectionism can double up between you.`));
    }
    if (tags.includes("lucxung")) {
      parts.push(f(`${cA} và ${cB} đối xung nhau (Lục Xung): hai bên có tính cách và nhịp sống đối lập, thu hút mạnh nhưng dễ va chạm trực diện, thường vì quan điểm hoặc thói quen trái ngược. Xung không có nghĩa là không thể bên nhau; nó đòi hỏi hai người chủ động tôn trọng khác biệt và giữ khoảng cách vừa đủ.`,
        `${cA} and ${cB} sit opposite each other (Six-Clash): opposing temperaments and rhythms that attract strongly yet collide head-on over views or habits. A clash does not rule out a bond, but it asks both sides to respect differences and keep healthy space.`));
    }
    if (tags.includes("luchop")) {
      parts.push(f(`${cA} và ${cB} là một cặp Lục Hợp (Nhị Hợp): sự gắn kết kín đáo, riêng tư và bổ sung cho nhau, giống như hai mảnh ghép tìm thấy nhau.`,
        `${cA} and ${cB} form a Six-Harmony pair: a close, private, mutually supporting attachment, like two pieces that fit.`));
    }
    if (tags.includes("tamhop") && th) {
      parts.push(f(`${cA} và ${cB} cùng nằm trong bộ Tam Hợp ${bList(th.idx)} (cục ${th.hanh}): đồng điệu về mục tiêu và cách nhìn, dễ hợp tác và nâng đỡ nhau trong việc lớn.`,
        `${cA} and ${cB} belong to the same trine ${bList(th.idx)} (${HANH_EN[th.hanh]} frame): aligned goals and outlook, with easy cooperation on big matters.`));
    }
    if (tags.includes("luchai")) {
      parts.push(f(`${cA} và ${cB} ở thế Lục Hại: không đối đầu trực diện như xung, mà là kiểu tổn thương ngầm — hiểu lầm, nghi ngại, so đo nhỏ nhặt tích tụ dần nếu không nói rõ.`,
        `${cA} and ${cB} stand in Six-Harm: not a head-on clash but a quiet erosion, with misunderstandings, doubts and small comparisons that pile up unless spoken about.`));
    }
    if (tags.includes("tuonghinh")) {
      parts.push(f(`${cA} và ${cB} có quan hệ Tương Hình: dễ nảy sinh sự cứng nhắc, thiếu nhường nhịn hoặc những lần "làm đau nhau" vô tình, thường do đòi hỏi quá mức hoặc thiếu biết ơn.`,
        `${cA} and ${cB} are in Mutual Punishment: rigidity, little give-and-take, or unintended ways of hurting one another, often through over-demanding or too little gratitude.`));
    }
    if (tags.includes("tamhoi") && !tags.includes("tamhop") && thoi) {
      parts.push(f(`${cA} và ${cB} cùng thuộc bộ Tam Hội phương ${thoi.huong} (${bList(thoi.idx)}, hành ${thoi.hanh}): đây chỉ là bán tam hội, tạo cảm giác cùng "một phía", gần gũi về khí chất nhưng lực kết nối nhẹ.`,
        `${cA} and ${cB} are part of the ${thoi.en} directional trio (${bList(thoi.idx)}, ${HANH_EN[thoi.hanh]}): only a partial meeting, giving a sense of being on the same side, with a light pull.`));
    }
    if (tags.includes("neutral")) {
      parts.push(f(`${cA} và ${cB} không thuộc Tam Hợp, Lục Hợp, Lục Xung, Lục Hại hay Tương Hình: không có lực kéo hay đẩy đặc biệt từ địa chi, nên chất lượng quan hệ phụ thuộc nhiều hơn vào Ngũ Hành và cách hai người cư xử.`,
        `${cA} and ${cB} are not in trine, six-harmony, clash, harm or punishment: the branches exert no special pull or push, so the bond depends more on the elements and on how you treat each other.`));
    }
    if (tags.includes("luchop") && tags.includes("tuonghinh")) {
      parts.push(f("Lưu ý: cặp này vừa hợp vừa hình (\"hợp mà hình\"), nghĩa là gần gũi nhưng dễ làm tổn thương nhau bằng sự khắt khe.",
        "Note: this pair is both harmonious and punishing, meaning close yet prone to hurting each other through strictness."));
    }
    return parts.join(" ");
  }

  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function relLabel(rel, isEn) {
    if (rel.code === "neutral") {
      return isEn
        ? `neutral, with no special clash or harmony (${CHI_EN[rel.a]}–${CHI_EN[rel.b]})`
        : `bình hòa, không xung hợp đặc biệt (${CHI[rel.a]}–${CHI[rel.b]})`;
    }
    return isEn ? rel.en : rel.vi;
  }

  function palN(p, isEn) { return (PAL_NAME[p.name] || [p.name, p.name])[isEn ? 1 : 0]; }
  function palCap(p, isEn) { return isEn ? `${palN(p, true)} palace` : `cung ${palN(p, false)}`; }

  const CAT_STARS = ["Lộc Tồn", "Tả Phù", "Hữu Bật", "Văn Xương", "Văn Khúc", "Thiên Khôi", "Thiên Việt", "Thiên Mã", "Đào Hoa", "Hồng Loan", "Thiên Hỷ"];
  const SAT_STARS = ["Kình Dương", "Đà La", "Địa Không", "Địa Kiếp", "Cô Thần", "Quả Tú"];

  // Describes a palace using only the stars stored in the chart.
  function palInfo(chart, p, isEn) {
    const f = (v, e) => (isEn ? e : v);
    const sd = (s) => (isEn ? TV_EN.star(s) : s);
    const tone = summarizePalaceTone(chart, p);
    let stars;
    if (p.chinhTinh.length) {
      stars = p.chinhTinh.map((s) => `${sd(s)} (${brightLabel((p.brightness || {})[s] || brightnessTag(s, p.idx), isEn ? "en" : "vi")})`).join(", ");
    } else if (tone.xc.chinhTinh.length) {
      stars = f(`Vô Chính Diệu, mượn ${tone.xc.chinhTinh.join(", ")} từ cung ${palN(tone.xc, false)} đối diện`,
        `no major star, borrowing ${tone.xc.chinhTinh.map(sd).join(", ")} from the opposite ${palN(tone.xc, true)} palace`);
    } else {
      stars = f("không có chính tinh (cung đối diện cũng trống)", "no major star (the opposite palace is empty too)");
    }
    const notes = [];
    const cat = (p.phuTinh || []).filter((s) => CAT_STARS.includes(s));
    const sat = (p.phuTinh || []).filter((s) => SAT_STARS.includes(s));
    if (cat.length) notes.push(f(`cát tinh đồng cung: ${cat.join(", ")}`, `auspicious companions: ${cat.map(sd).join(", ")}`));
    if (sat.length) notes.push(f(`sát/hung tinh đồng cung: ${sat.join(", ")}`, `challenging companions: ${sat.map(sd).join(", ")}`));
    if ((p.tuHoa || []).length) notes.push(f(`Tứ Hóa: ${p.tuHoa.map((x) => `${x.name} (${x.target})`).join(", ")}`, `Four Transformations: ${p.tuHoa.map((x) => `${TV_EN.tuHoa(x.name)} (${sd(x.target)})`).join(", ")}`));
    if ((p.tuanTriet || []).length) notes.push(f(`bị ${p.tuanTriet.join(" và ")} án ngữ`, `affected by ${p.tuanTriet.map(TV_EN.tuanTriet).join(" and ")}`));
    return {
      stars,
      notes,
      tone,
      text: `${stars}${notes.length ? "; " + notes.join("; ") : ""}`,
      hasKy: (p.tuHoa || []).some((x) => x.type === "ky"),
      hasSat: sat.length > 0,
      hasLove: (p.phuTinh || []).some((s) => s === "Hồng Loan" || s === "Đào Hoa" || s === "Thiên Hỷ"),
    };
  }

  function listJoin(arr, isEn) {
    if (arr.length <= 1) return arr.join("");
    const last = arr[arr.length - 1];
    return `${arr.slice(0, -1).join(", ")} ${isEn ? "and" : "và"} ${last}`;
  }

  const PAL_THEME = {
    "MỆNH": ["bản thân và hướng đi cá nhân", "self and personal direction"],
    "PHỤ MẪU": ["cha mẹ, cấp trên và giấy tờ", "parents, superiors and paperwork"],
    "PHÚC ĐỨC": ["đời sống tinh thần và phúc phần", "inner life and fortune"],
    "ĐIỀN TRẠCH": ["nhà cửa và tài sản", "home and property"],
    "QUAN LỘC": ["công việc và sự nghiệp", "career and work"],
    "NÔ BỘC": ["bạn bè, cộng sự và người dưới quyền", "friends, associates and subordinates"],
    "THIÊN DI": ["đi lại và môi trường bên ngoài", "travel and the outer world"],
    "TẬT ÁCH": ["sức khỏe", "health"],
    "TÀI BẠCH": ["tiền bạc và nguồn thu", "money and income"],
    "TỬ TỨC": ["con cái và sự sáng tạo", "children and creativity"],
    "PHU THÊ": ["tình cảm và hôn nhân", "love and partnership"],
    "HUYNH ĐỆ": ["anh em và người ngang hàng", "siblings and peers"],
  };

  const ELEMENT_NATURE = {
    Kim: ["kỷ luật, quyết đoán, nguyên tắc và tổ chức", "discipline, decisiveness, principle and structure"],
    "Mộc": ["sự phát triển, sáng tạo, lòng nhân ái và kế hoạch dài hạn", "growth, creativity, kindness and long-range planning"],
    "Thủy": ["trí tuệ, linh hoạt, giao tiếp và khả năng thích nghi", "intellect, flexibility, communication and adaptability"],
    "Hỏa": ["nhiệt huyết, truyền cảm hứng, năng lượng và sự lan tỏa", "enthusiasm, inspiration, energy and outreach"],
    "Thổ": ["sự ổn định, đáng tin cậy, kết nối và nuôi dưỡng", "stability, dependability, connection and nurture"],
  };

  function pairKindOf(rA, rB) {
    const s = new Set([rA, rB]);
    if (s.has("rival")) return "rival";
    if (s.has("partner")) return "partner";
    const rom = (r) => r === "wife" || r === "husband" || r === "lover";
    const fam = (r) => r === "father" || r === "mother" || r === "son" || r === "daughter";
    if ((rA === "self" && rom(rB)) || (rB === "self" && rom(rA))) return "romantic";
    if ((rA === "father" && rB === "mother") || (rA === "mother" && rB === "father")) return "romantic";
    if (fam(rA) || fam(rB)) {
      const lv = (r) => (r === "father" || r === "mother" ? 1 : (r === "son" || r === "daughter" ? -1 : 0));
      return lv(rA) !== lv(rB) ? "family" : "sibling";
    }
    return "generic";
  }
  const levelOf = (r) => (r === "father" || r === "mother" ? 1 : (r === "son" || r === "daughter" ? -1 : 0));

  // One-sentence quality note for a palace, based on its computed tone and companions.
  function palQual(info, topicVi, topicEn, isEn) {
    const f = (v, e) => (isEn ? e : v);
    const out = [];
    const pw = info.tone.power;
    if (pw >= 1.5) out.push(f(`cung khá vượng khí nên ${topicVi} có nền tốt`, `the palace is strong, giving ${topicEn} a good base`));
    else if (pw < -0.4) out.push(f(`cung có nhiều áp lực nên ${topicVi} cần được chăm chút và kiên nhẫn hơn`, `the palace is under some pressure, so ${topicEn} needs patience and care`));
    else out.push(f(`cung ở mức ổn định, ${topicVi} phụ thuộc nhiều vào nỗ lực hằng ngày`, `the palace is balanced, so ${topicEn} depends on daily effort`));
    if (info.hasKy) out.push(f("có Hóa Kỵ nên dễ lo nghĩ, kỳ vọng khắt khe hoặc vướng bận", "an Obstacle (Ji) transformation adds worry, strict expectations or attachment"));
    if (info.hasSat) out.push(f("có sát/hung tinh đồng cung nên dễ có sóng gió nhỏ", "challenging companion stars bring occasional turbulence"));
    if (info.hasLove && topicEn === "love") out.push(f("có sao thiên về duyên (Hồng Loan/Đào Hoa/Thiên Hỷ) nên có sức hút và dễ có tin vui", "a romance-leaning star (Red Phoenix / Peach Blossom / Heavenly Joy) adds charm and happy news"));
    return cap(out.join("; "));
  }

  function buildPairReading(ctx, isEn) {
    const T = (v, e) => (isEn ? e : v);
    const { A, B, kind, elRel, yr, mh, roleAdj, score, raw, verdict, mainEntry, rivalEntry, parentE, childE } = ctx;
    const chiD = (c) => (isEn ? TV_EN.chi(c) : (typeof c === "number" ? CHI[c] : c));
    const stD = (s) => (isEn ? TV_EN.star(s) : s);
    const cucD = (s) => (isEn ? TV_EN.cuc(s) : s);
    const yearCc = (c) => (isEn ? TV_EN.yearCanChi(c.yearCanIdx, c.yearChiIdx) : c.yearCanChi);

    const mk = (e) => {
      const c = e.chart;
      const menh = c.palaces[c.menhIdx];
      const than = c.palaces[c.thanIdx];
      const tone = summarizePalaceTone(c, menh);
      const lead = tone.effectiveMain[0] || null;
      const tr = lead ? STAR_TRAITS[lead] : null;
      return { e, c, name: e.person.name, menh, than, tone, stars: tone.effectiveMain, lead, tr, style: tr ? tr.style : null,
        pal: (n) => findPalaceByName(c, n),
        nap: isEn ? `${c.napAm.en} (${HANH_EN[c.napAm.hanh]})` : `${c.napAm.vi} (hành ${c.napAm.hanh})` };
    };
    const a = mk(A);
    const b = mk(B);
    const S = [];
    const C = [];
    const Ad = [];
    const sections = [];
    const push = (arr, vi, en) => { const t = T(vi, en); if (!arr.includes(t)) arr.push(t); };

    // ---------- element direction ----------
    let giver = null, recv = null, ek = "same";
    if (elRel.code === "a_feeds_b") { giver = a; recv = b; ek = "sinh"; }
    else if (elRel.code === "b_feeds_a") { giver = b; recv = a; ek = "sinh"; }
    else if (elRel.code === "a_clashes_b") { giver = a; recv = b; ek = "khac"; }
    else if (elRel.code === "b_clashes_a") { giver = b; recv = a; ek = "khac"; }
    const yK = branchKind(yr);
    const mK = branchKind(mh);

    // ---------- 1. overview ----------
    const fmt = (n) => (n >= 0 ? `+${n.toFixed(1)}` : n.toFixed(1));
    const roleVi = { romantic: "chéo cung Phu Thê – Mệnh", family: "chéo cung Tử Tức/Phụ Mẫu – Mệnh", partner: "chéo cung Tài Bạch – Quan Lộc", rival: "chênh lệch sức mạnh cung Quan Lộc", sibling: "chéo cung Huynh Đệ – Mệnh", generic: "chéo cung Mệnh – Thân" }[kind];
    const roleEn = { romantic: "Spouse–Life palace cross", family: "Children/Parents–Life palace cross", partner: "Wealth–Career palace cross", rival: "Career-palace strength gap", sibling: "Siblings–Life palace cross", generic: "Life–Body palace cross" }[kind];
    const toneTxtVi = { jade: "Đây là mức rất thuận: nền tảng tự nhiên tốt, chỉ cần giữ sự trân trọng.", gold: "Đây là mức bổ trợ: có điểm hợp, có điểm cần điều chỉnh; kết quả tùy vào cách hai người cư xử.", vermilion: "Đây là mức cần kiên nhẫn: có những điểm lệch nhịp rõ, nhưng hoàn toàn có thể vượt qua nếu hiểu và nhường nhau." }[ctx.tone];
    const rivalToneVi = { jade: "Thế cân bằng nghiêng rõ về phía bạn: ít bị đối phương gây khó, nhưng đừng chủ quan.", gold: "Thế cân bằng khá ngang nhau: kết quả tùy vào sự chuẩn bị và thời điểm.", vermilion: "Đối phương có lợi thế đáng kể: nên tránh đối đầu trực diện và đi đường dài." };
    const rivalToneEn = { jade: "The balance tilts clearly your way: you are hard to unsettle, but do not get complacent.", gold: "The balance is fairly even: the result depends on preparation and timing.", vermilion: "The opponent holds a notable edge: avoid head-on clashes and play the long game." };
    const toneTxtEn = { jade: "This is a very favourable level: a good natural foundation that mainly needs appreciation.", gold: "This is a complementary level: some points fit and some need adjusting; the outcome depends on how you treat each other.", vermilion: "This is a patience-required level: there are clear mismatches, but they are workable with understanding and give-and-take." }[ctx.tone];
    const rivalNote = kind === "rival"
      ? T(` Vì đây là quan hệ đối thủ, điểm cao nghĩa là ${mainEntry.person.name} giữ thế chủ động và ít bị ${rivalEntry.person.name} gây khó; điểm thấp nghĩa là đối phương đáng gờm.`,
          ` Since this is a rivalry, a high score means ${mainEntry.person.name} keeps the initiative and is hard for ${rivalEntry.person.name} to unsettle; a low score means a formidable opponent.`)
      : "";
    sections.push({
      icon: "📊",
      title: T("Tổng quan & điểm số", "Overview & score"),
      body: T(`Mức tương hợp giữa ${a.name} và ${b.name} là ${score}% — kết luận: ${verdict}. Con số này là điểm tổng hợp trên thang 30–97 từ bốn yếu tố của lá số, không phải xác suất thành bại của mối quan hệ. ${kind === "rival" ? rivalToneVi[ctx.tone] : toneTxtVi}${rivalNote}`,
        `The compatibility between ${a.name} and ${b.name} is ${score}% — verdict: ${verdict}. This is a composite on a 30–97 scale built from four chart factors, not a probability of success. ${kind === "rival" ? rivalToneEn[ctx.tone] : toneTxtEn}${rivalNote}`),
      bullets: [
        T(`Điểm nền: 66.`, `Base: 66.`),
        T(`Ngũ hành Nạp Âm — ${elRel.vi}: ${fmt(elRel.score)}.`, `Nayin element — ${elRel.en}: ${fmt(elRel.score)}.`),
        T(`Địa chi tuổi — ${yr.vi}: ${fmt(yr.score)} × 0,55 = ${fmt(yr.score * 0.55)}.`, `Year branch — ${yr.en}: ${fmt(yr.score)} × 0.55 = ${fmt(yr.score * 0.55)}.`),
        T(`Địa chi cung Mệnh — ${mh.vi}: ${fmt(mh.score)} × 0,45 = ${fmt(mh.score * 0.45)}.`, `Life-palace branch — ${mh.en}: ${fmt(mh.score)} × 0.45 = ${fmt(mh.score * 0.45)}.`),
        T(`Yếu tố theo vai trò (${roleVi}): ${fmt(roleAdj)}.`, `Role factor (${roleEn}): ${fmt(roleAdj)}.`),
        T(`Tổng = ${raw.toFixed(1)} → làm tròn và giới hạn trong khoảng 30–97 = ${score}%.`, `Total = ${raw.toFixed(1)} → rounded and clamped to 30–97 = ${score}%.`),
      ],
    });

    // ---------- 2. Nayin ----------
    let dirSentence;
    if (ek === "sinh") {
      dirSentence = T(`${giver.name} (hành ${giver.c.napAm.hanh}) sinh ${recv.name} (hành ${recv.c.napAm.hanh}): đây là Tương Sinh, một dòng chảy nuôi dưỡng theo một chiều. ${giver.name} thường là bên cho đi (chăm lo, nâng đỡ, truyền năng lượng), ${recv.name} là bên nhận (thấy được che chở, dễ phát triển khi ở cạnh). Dòng chảy này êm và tự nhiên, nhưng nếu ${giver.name} cho đi quá nhiều mà ít được ghi nhận thì dần kiệt sức, còn ${recv.name} cần biết trân trọng và đáp lại.`,
        `${giver.name} (${HANH_EN[giver.c.napAm.hanh]}) generates ${recv.name} (${HANH_EN[recv.c.napAm.hanh]}): this is a generating cycle, a one-way nurturing flow. ${giver.name} tends to be the giver (caring, supporting, lending energy) and ${recv.name} the receiver (feeling sheltered and growing in their company). The flow is smooth and natural, but if ${giver.name} gives a lot with little acknowledgement they run dry, so ${recv.name} should appreciate and give back.`);
    } else if (ek === "khac") {
      dirSentence = T(`${giver.name} (hành ${giver.c.napAm.hanh}) khắc ${recv.name} (hành ${recv.c.napAm.hanh}): đây là Tương Khắc, tức một bên có xu hướng chế ngự, tạo áp lực lên bên kia. Đây là thử thách chứ không phải sự hòa hợp: ${giver.name} dễ là người đặt khuôn khổ, nhắc nhở, đôi khi áp đặt; ${recv.name} dễ cảm thấy bị kiểm soát, bị thúc ép hoặc phải nhường. Nếu quản lý tốt (${giver.name} dịu giọng, ${recv.name} nói rõ giới hạn) thì có thể trở thành sự kỷ luật lẫn nhau; nếu không, va chạm sẽ lặp đi lặp lại và ${recv.name} có thể phản ứng ngược khi bị dồn ép.`,
        `${giver.name} (${HANH_EN[giver.c.napAm.hanh]}) controls ${recv.name} (${HANH_EN[recv.c.napAm.hanh]}): this is a controlling cycle, meaning one side tends to restrain and pressure the other. It is a challenge, not harmony: ${giver.name} easily sets the framework, reminds and sometimes imposes; ${recv.name} may feel controlled, pushed or forced to give way. Handled well (${giver.name} softens the tone, ${recv.name} states clear limits) it can become mutual discipline; handled badly the friction repeats and ${recv.name} may push back when cornered.`);
    } else {
      dirSentence = T(`Cả hai cùng hành ${a.c.napAm.hanh}: đây là Bình Hòa (tỷ hòa), tính khí tương đồng, dễ hiểu nhau và cùng nhịp. Vì giống nhau nên ít có sự bù trừ: cùng mạnh ở những điểm giống nhau, nhưng cũng cùng chung điểm yếu và thiếu một "chất xúc tác" từ bên ngoài.`,
        `You share the element ${HANH_EN[a.c.napAm.hanh]}: a balanced, like-with-like relation with similar temperament, easy understanding and shared rhythm. Because you are alike there is little compensation: strengths are shared, but so are weak spots, and an outside catalyst is missing.`);
    }
    const elRoleMap = {
      romantic: {
        sinh: [`Trong tình cảm, ${giver && giver.name} thường là người chăm sóc, hy sinh nhiều hơn, còn ${recv && recv.name} là người được nuôi dưỡng; chuyện yêu đương êm khi ${recv && recv.name} đáp lại bằng sự quan tâm cụ thể.`, `In love, ${giver && giver.name} tends to do more of the caring and sacrificing while ${recv && recv.name} is nurtured; things stay smooth when ${recv && recv.name} answers with concrete attention.`],
        khac: [`Trong tình cảm, ${giver && giver.name} dễ là người "cầm trịch", góp ý hoặc đòi hỏi, còn ${recv && recv.name} dễ thấy bị kiểm soát hay phải nhường; cặp đôi cần thỏa thuận cách góp ý nhẹ nhàng và tôn trọng không gian riêng.`, `In love, ${giver && giver.name} easily takes the lead with remarks or demands while ${recv && recv.name} may feel controlled or forced to give way; agree on gentle ways to give feedback and respect private space.`],
        same: [`Trong tình cảm, hai người giống nhau về nhịp độ và sở thích nên dễ thoải mái, nhưng cần chủ động tìm điều mới để mối quan hệ không nhàm.`, `In love, similar pace and tastes make it comfortable, but you need to seek novelty on purpose so the bond does not go stale.`],
      },
      family: {
        sinh: [parentE && giver && giver === (parentE === A ? a : b)
          ? `Cha/mẹ ${giver.name} là bên nuôi dưỡng, con ${recv.name} là bên thụ hưởng: chiều bảo bọc thuận tự nhiên; cần nhớ cho con dần tự lập.`
          : `Con ${giver && giver.name} là bên "sinh" cho cha/mẹ ${recv && recv.name}: con là chỗ dựa tinh thần, hay đỡ đần; cha mẹ không nên dựa dẫm hoặc kỳ vọng quá mức khiến con mệt.`,
          parentE && giver && giver === (parentE === A ? a : b)
          ? `Parent ${giver.name} is the nurturer and child ${recv.name} the receiver: a natural protective flow; remember to let the child gradually stand on their own.`
          : `Child ${giver && giver.name} "generates" parent ${recv && recv.name}: the child is an emotional support and helper; the parent should not lean too hard or expect too much.`],
        khac: [parentE && giver && giver === (parentE === A ? a : b)
          ? `Cha/mẹ ${giver.name} thường là bên uốn nắn, đặt khuôn phép; con ${recv.name} dễ thấy bị gò ép, nên giải thích bằng lý lẽ thay vì mệnh lệnh.`
          : `Con ${giver && giver.name} có cá tính mạnh hơn, hay chống lại mong muốn của cha/mẹ ${recv && recv.name}; cha mẹ nên thương lượng thay vì áp đặt.`,
          parentE && giver && giver === (parentE === A ? a : b)
          ? `Parent ${giver.name} tends to correct and set rules; child ${recv.name} may feel boxed in, so explain with reasons instead of orders.`
          : `Child ${giver && giver.name} has a stronger personality and often resists parent ${recv && recv.name}'s wishes; negotiate rather than impose.`],
        same: [`Hai thế hệ cùng khí chất nên dễ hiểu nhau, nhưng cũng dễ va chạm khi cùng cứng đầu như nhau.`, `The two generations share a temperament and understand each other, but can clash when equally stubborn.`],
      },
      partner: {
        sinh: [`Trong làm ăn, ${giver && giver.name} là bên tạo nền tảng và nguồn lực cho ${recv && recv.name}; nên ghi nhận đóng góp để người cho đi không thấy thiệt.`, `In business, ${giver && giver.name} provides the base and resources for ${recv && recv.name}; acknowledge contributions so the giver does not feel shortchanged.`],
        khac: [`Trong làm ăn, ${giver && giver.name} dễ là bên kiểm soát, đặt tiêu chuẩn lên ${recv && recv.name}; cần chia vai rõ ràng để không thành quan hệ "giám sát".`, `In business, ${giver && giver.name} easily plays the controller and sets standards for ${recv && recv.name}; divide roles clearly so it does not become supervision.`],
        same: [`Trong làm ăn, hai người cùng phong cách làm việc nên phối hợp trơn tru, nhưng dễ cùng bỏ sót một mảng; cần người bổ sung kỹ năng còn thiếu.`, `In business, a similar working style makes coordination smooth, but you may overlook the same area; bring in missing skills.`],
      },
      rival: {
        sinh: [`Trong cạnh tranh, ${giver && giver.name} vô tình "nuôi" ${recv && recv.name}: cạnh tranh với nhau lại kích thích bên kia tiến bộ; đừng để lộ chiến lược quá nhiều.`, `In rivalry, ${giver && giver.name} unintentionally "feeds" ${recv && recv.name}: competing pushes the other to improve; do not reveal too much strategy.`],
        khac: [`Trong cạnh tranh, ${giver && giver.name} có thế chế ngự về khí chất đối với ${recv && recv.name}; bên bị khắc nên đi đường dài, tránh đối đầu trực diện.`, `In rivalry, ${giver && giver.name} holds a temperament edge over ${recv && recv.name}; the controlled side should play the long game and avoid head-on clashes.`],
        same: [`Trong cạnh tranh, hai bên cùng khí chất nên khó đoán thua thắng; kết quả nghiêng về bên chuẩn bị tốt hơn.`, `In rivalry, equal temperaments make the outcome hard to call; it favours whoever prepares better.`],
      },
      sibling: {
        sinh: [`Giữa anh chị em, ${giver && giver.name} thường nâng đỡ ${recv && recv.name} nhiều hơn.`, `Between siblings, ${giver && giver.name} usually supports ${recv && recv.name} more.`],
        khac: [`Giữa anh chị em, ${giver && giver.name} hay lấn lướt hoặc góp ý gắt với ${recv && recv.name}; cần giữ lời nói mềm mỏng.`, `Between siblings, ${giver && giver.name} tends to dominate or criticise ${recv && recv.name}; keep the words gentle.`],
        same: [`Giữa anh chị em, hai người cùng khí chất nên thân nhưng cũng dễ tranh nhau.`, `Between siblings, a shared temperament makes you close but also competitive.`],
      },
      generic: {
        sinh: [`Trong tương tác hằng ngày, ${giver && giver.name} là bên cho nhiều hơn và ${recv && recv.name} là bên nhận.`, `In daily interaction, ${giver && giver.name} gives more and ${recv && recv.name} receives.`],
        khac: [`Trong tương tác hằng ngày, ${giver && giver.name} dễ áp lực lên ${recv && recv.name}; cần chú ý cách nói và đòi hỏi.`, `In daily interaction, ${giver && giver.name} can put pressure on ${recv && recv.name}; mind how things are said and asked.`],
        same: [`Trong tương tác hằng ngày, hai người dễ đồng cảm vì cùng khí chất.`, `In daily interaction you empathise easily thanks to a shared temperament.`],
      },
    };
    const er = elRoleMap[kind][ek];
    sections.push({
      icon: elRel.code === "same" ? "☯️" : (ek === "sinh" ? "🌱" : "🔥"),
      title: T("Ngũ hành Nạp Âm", "Nayin elements"),
      body: T(`${a.name} thuộc Nạp Âm ${a.nap}; ${b.name} thuộc Nạp Âm ${b.nap}. ${dirSentence} ${er[0]}`,
        `${a.name} carries the Nayin ${a.nap}; ${b.name} carries ${b.nap}. ${dirSentence} ${er[1]}`),
    });

    // ---------- 3. year branches ----------
    sections.push({
      icon: "🐉",
      title: T("Địa chi tuổi", "Year branches"),
      body: T(`${a.name} tuổi ${a.c.yearCanChi}, ${b.name} tuổi ${b.c.yearCanChi}. Quan hệ địa chi tuổi của hai người là: ${yr.vi}. ${branchMeaning(yr, false)} ${yK === "good" ? "Đây là điểm cộng nền tảng cho mối quan hệ." : yK === "mixed" ? "Nhìn chung là thuận, nhưng phần hình/hại đi kèm cần được lưu tâm." : yK === "bad" ? "Đây là điểm cần chủ động quản lý, không phải bản án." : "Điểm này trung tính, không cộng cũng không trừ nhiều."}`,
        `${a.name} was born in a ${yearCc(a.c)} year, ${b.name} in a ${yearCc(b.c)} year. The year-branch relation is: ${yr.en}. ${branchMeaning(yr, true)} ${yK === "good" ? "This is a foundational plus." : yK === "mixed" ? "Broadly favourable, but the accompanying punishment/harm deserves attention." : yK === "bad" ? "This is a point to manage actively, not a verdict." : "This point is neutral, adding or subtracting little."}`),
    });

    // ---------- 4. Life & Body ----------
    const thanRel = compareChi(a.than.idx, b.than.idx);
    const mKindVi = { good: "hai bản mệnh đặt ở vị trí tương hỗ trên la bàn nên dễ đồng điệu về cách nhìn đời.", mixed: "nhìn chung thuận, kèm theo vài điểm dễ làm tổn thương nhau nếu thiếu tinh tế.", bad: "hai bản mệnh dễ lệch nhịp, mỗi người nhìn đời theo một hướng khác nên cần thêm thời gian để hiểu nhau.", neutral: "không có lực kéo hay đẩy đặc biệt, sự gắn kết tùy vào cách hai người thật sự tiếp xúc." }[mK];
    const mKindEn = { good: "the two Life palaces sit in a supportive position on the chart, so outlooks tend to harmonise.", mixed: "broadly supportive, with a few points that can hurt if handled without tact.", bad: "the two Life palaces tend to be out of step, each seeing life from a different direction, so more time is needed to understand each other.", neutral: "no special pull or push; closeness depends on how you really engage." }[mK];
    const stylesKey = a.style && b.style ? [a.style, b.style].sort().join("|") : null;
    let styleLine;
    if (stylesKey && STYLE_PAIR[stylesKey]) {
      const first = a.style <= b.style ? a : b;
      const second = first === a ? b : a;
      styleLine = isEn ? STYLE_PAIR[stylesKey].en(first.name, second.name) : STYLE_PAIR[stylesKey].vi(first.name, second.name);
    } else {
      styleLine = T("Chưa đủ chính tinh để so sánh khí chất của hai người một cách rõ ràng.", "There are not enough major stars to compare the two temperaments clearly.");
    }
    const menhBullet = (p) => {
      const lines = [];
      lines.push(T(`${p.name}: Mệnh tại ${CHI[p.c.menhIdx]}, ${palInfo(p.c, p.menh, false).stars}.`, `${p.name}: Life palace at ${chiD(p.c.menhIdx)}, ${palInfo(p.c, p.menh, true).stars}.`));
      if (p.tr) lines.push(T(`Chủ tinh ${p.lead}${p.tone.isBorrowed ? " (mượn từ cung đối diện)" : ""} thiên về ${p.tr.vi}; điểm cần để ý: ${p.tr.wvi}.`, `Lead star ${stD(p.lead)}${p.tone.isBorrowed ? " (borrowed from the opposite palace)" : ""} leans ${p.tr.en}; watch-point: ${p.tr.wen}.`));
      if (p.c.cachCuc) lines.push(T(`Cách cục: ${p.c.cachCuc.vi}.`, `Pattern: ${p.c.cachCuc.en}.`));
      lines.push(T(`Thân cư ${palCap(p.than, false)} (${p.than.chi}), cho thấy hướng ưu tiên của đời sống từ trung niên về sau là ${PAL_THEME[p.than.name][0]}.`, `The Body palace sits in the ${palCap(p.than, true)} (${chiD(p.than.chi)}), pointing to ${PAL_THEME[p.than.name][1]} as a life priority from midlife onward.`));
      return lines.join(" ");
    };
    sections.push({
      icon: "🧭",
      title: T("Cung Mệnh & Thân", "Life & Body palaces"),
      body: T(`Cung Mệnh của ${a.name} (${CHI[a.c.menhIdx]}) ${geoPhrase(mh, false)} cung Mệnh của ${b.name} (${CHI[b.c.menhIdx]}) — ${mh.vi}: ${mKindVi} Về cung Thân (${a.than.chi} và ${b.than.chi}), quan hệ là ${relLabel(thanRel, false)}, tức hướng sống lâu dài của hai người ${branchKind(thanRel) === "good" ? "khá song hành" : branchKind(thanRel) === "bad" ? "dễ rẽ về hai phía" : branchKind(thanRel) === "mixed" ? "song hành nhưng cần tinh tế" : "không đặc biệt gắn hay tách"}.`,
        `${a.name}'s Life palace (${chiD(a.c.menhIdx)}) ${geoPhrase(mh, true)} ${b.name}'s Life palace (${chiD(b.c.menhIdx)}) — ${mh.en}: ${mKindEn} For the Body palaces (${chiD(a.than.chi)} and ${chiD(b.than.chi)}) the relation is ${relLabel(thanRel, true)}, so your long-term life directions ${branchKind(thanRel) === "good" ? "largely run in parallel" : branchKind(thanRel) === "bad" ? "may drift to opposite sides" : branchKind(thanRel) === "mixed" ? "run in parallel but need tact" : "are neither especially linked nor split"}.`),
      bullets: [menhBullet(a), menhBullet(b), styleLine],
    });

    // ---------- 5. role-specific ----------
    const roleBullets = [];
    let roleTitle, roleIcon, roleBody;
    const cross = (p1, pal1, p2, pal2, theme) => {
      const rel = compareChi(pal1.idx, pal2.idx);
      const k = branchKind(rel);
      const key = k === "mixed" ? "mixed" : k;
      const t = theme[key] || theme.good;
      const line = T(`${cap(palCap(pal1, false))} của ${p1.name} (${pal1.chi}) ${geoPhrase(rel, false)} ${palCap(pal2, false)} của ${p2.name} (${pal2.chi}): ${t[0]}`,
        `${p1.name}'s ${palCap(pal1, true)} (${chiD(pal1.chi)}) ${geoPhrase(rel, true)} ${p2.name}'s ${palCap(pal2, true)} (${chiD(pal2.chi)}): ${t[1]}`);
      return { rel, k, line };
    };
    const reg = (r, goodVi, goodEn, badVi, badEn) => {
      if (r.k === "good" || r.k === "mixed") push(S, goodVi, goodEn);
      if (r.k === "bad" || r.k === "mixed") push(C, badVi, badEn);
    };

    if (kind === "romantic") {
      roleIcon = "💞";
      roleTitle = T("Phu Thê, Phúc Đức & chéo cung tình cảm", "Spouse palace, Fortune & love cross-reading");
      const aPt = a.pal("PHU THÊ"), bPt = b.pal("PHU THÊ");
      const aPi = palInfo(a.c, aPt, isEn), bPi = palInfo(b.c, bPt, isEn);
      roleBullets.push(T(`Phu Thê của ${a.name} tại ${aPt.chi}: ${aPi.text}. ${palQual(aPi, "chuyện tình cảm", "love", false)}.`, `${a.name}'s Spouse palace at ${chiD(aPt.chi)}: ${aPi.text}. ${palQual(aPi, "chuyện tình cảm", "love", true)}.`));
      roleBullets.push(T(`Phu Thê của ${b.name} tại ${bPt.chi}: ${bPi.text}. ${palQual(bPi, "chuyện tình cảm", "love", false)}.`, `${b.name}'s Spouse palace at ${chiD(bPt.chi)}: ${bPi.text}. ${palQual(bPi, "chuyện tình cảm", "love", true)}.`));
      const thm = (x, y) => ({
        good: [`hình mẫu bạn đời mà ${x.name} hướng đến khá khớp với con người thật của ${y.name}, nên dễ có cảm giác "đúng người".`, `the partner profile ${x.name} looks for largely fits who ${y.name} really is, which gives a "right person" feeling.`],
        mixed: [`hình mẫu bạn đời của ${x.name} khá khớp với ${y.name}, nhưng kèm yếu tố hình/hại nên dễ khắt khe với nhau.`, `${x.name}'s ideal partner profile fits ${y.name} fairly well, yet an accompanying punishment/harm factor makes you strict with each other.`],
        bad: [`hình mẫu bạn đời của ${x.name} lệch hướng so với con người thật của ${y.name}; ${x.name} dễ thấy ${y.name} không giống kỳ vọng và cần thời gian để chấp nhận.`, `${x.name}'s ideal partner profile points away from who ${y.name} really is; ${x.name} may find ${y.name} unlike what they expected and needs time to accept it.`],
        neutral: [`không có lực kéo hay đẩy đặc biệt giữa kỳ vọng của ${x.name} và con người ${y.name}; kết quả tùy vào sự thấu hiểu hằng ngày.`, `no special pull or push between ${x.name}'s expectations and who ${y.name} is; it depends on everyday understanding.`],
      });
      const c1 = cross(a, aPt, b, b.menh, thm(a, b));
      const c2 = cross(b, bPt, a, a.menh, thm(b, a));
      roleBullets.push(c1.line, c2.line);
      [[c1, a, b], [c2, b, a]].forEach(([r, x, y]) => reg(r,
        `Phu Thê của ${x.name} khớp với bản mệnh ${y.name}, tạo cảm giác "đúng người" trong tình cảm.`, `${x.name}'s Spouse palace fits ${y.name}'s Life palace, giving a "right person" feel in love.`,
        `Kỳ vọng về bạn đời của ${x.name} lệch so với con người thật của ${y.name}, dễ sinh thất vọng nếu không nói ra.`, `${x.name}'s expectations of a partner diverge from who ${y.name} really is, risking disappointment if unspoken.`));
      [[aPt, b], [bPt, a]].forEach(([pt, other]) => {
        const hit = other.stars.filter((s) => pt.chinhTinh.includes(s));
        if (hit.length) roleBullets.push(T(`Chính tinh ${hit.join(", ")} ở Mệnh của ${other.name} cũng chính là sao nằm trong Phu Thê của ${pt === aPt ? a.name : b.name}: một dấu hiệu "đúng gu" rõ rệt.`, `${hit.map(stD).join(", ")} in ${other.name}'s Life palace is also in ${pt === aPt ? a.name : b.name}'s Spouse palace: a clear sign of being their type.`));
      });
      const aPd = a.pal("PHÚC ĐỨC"), bPd = b.pal("PHÚC ĐỨC");
      const pdRel = compareChi(aPd.idx, bPd.idx);
      const pdK = branchKind(pdRel);
      roleBullets.push(T(`Phúc Đức của ${a.name} tại ${aPd.chi} (${palInfo(a.c, aPd, false).stars}) và của ${b.name} tại ${bPd.chi} (${palInfo(b.c, bPd, false).stars}): quan hệ giữa hai cung là ${relLabel(pdRel, false)}, nên ${pdK === "good" ? "nếp sống tinh thần, cách nghỉ ngơi và quan niệm hạnh phúc khá hòa nhịp." : pdK === "mixed" ? "nếp sống tinh thần khá hòa nhịp nhưng có điểm dễ chạm nhau." : pdK === "bad" ? "cách thư giãn và quan niệm hạnh phúc khác nhau, cần biết thỏa hiệp." : "nếp sống tinh thần không đặc biệt gắn kết hay đối lập."}`,
        `${a.name}'s Fortune palace at ${chiD(aPd.chi)} (${palInfo(a.c, aPd, true).stars}) and ${b.name}'s at ${chiD(bPd.chi)} (${palInfo(b.c, bPd, true).stars}): the relation between the two palaces is ${relLabel(pdRel, true)}, so ${pdK === "good" ? "inner life, rest habits and ideas of happiness move in step." : pdK === "mixed" ? "inner life is broadly in step but with a few touch points." : pdK === "bad" ? "ways of unwinding and ideas of happiness differ, so compromise is needed." : "inner lives are neither especially linked nor opposed."}`));
      if (pdK === "good") push(S, "Phúc Đức của hai người hòa nhịp, cùng thích một lối sống và cách nghỉ ngơi.", "Your Fortune palaces move in step, with similar lifestyles and ways of resting.");
      if (pdK === "bad") push(C, "Phúc Đức lệch nhau: cách thư giãn và quan niệm hạnh phúc khác nhau, dễ tranh cãi chuyện nhỏ như sở thích, lịch sinh hoạt.", "Fortune palaces diverge: different ways of relaxing and ideas of happiness cause small arguments over tastes and routines.");
      if (aPi.hasKy || bPi.hasKy) push(C, "Phu Thê có Hóa Kỵ ở ít nhất một người: dễ lo nghĩ, nhạy cảm hoặc kỳ vọng khắt khe trong tình cảm.", "An Obstacle (Ji) in at least one Spouse palace brings worry, sensitivity or strict expectations in love.");
      if (aPi.hasLove || bPi.hasLove) push(S, "Phu Thê có sao thiên về duyên (Hồng Loan/Đào Hoa/Thiên Hỷ) nên tình cảm có sức hút và dễ có tin vui.", "A romance-leaning star in a Spouse palace adds charm and the chance of happy news.");
      roleBody = T(`Với quan hệ tình cảm/hôn nhân, cung Phu Thê là nơi lá số nói về kiểu bạn đời và cách mỗi người yêu. Đọc chéo cung Phu Thê của người này với cung Mệnh của người kia cho thấy hình mẫu mong đợi có khớp với con người thật của đối phương hay không.`,
        `For a love or marriage bond, the Spouse palace describes the kind of partner and the way each person loves. Reading one person's Spouse palace against the other's Life palace shows whether the expected profile matches the real person.`);
      push(Ad, `Mỗi người hãy nói rõ ba điều mình thực sự cần ở bạn đời (thay vì để đối phương đoán), vì kỳ vọng của ${a.name} và ${b.name} cần được đối chiếu bằng lời.`, `Each of you should state the three things you truly need from a partner instead of expecting the other to guess; ${a.name}'s and ${b.name}'s expectations need to be matched in words.`);
      push(Ad, "Giữ một thói quen cố định mỗi tuần dành cho nhau (bữa tối, đi dạo) để nuôi cung Phu Thê, nhất là khi công việc bận rộn.", "Keep a fixed weekly ritual for each other (dinner, a walk) to nourish the Spouse palace, especially when work is busy.");
      push(C, "Áp lực công việc hoặc tài chính lấn át thời gian dành cho nhau có thể bào mòn sự gần gũi.", "Work or money pressure crowding out time together can erode closeness.");
    } else if (kind === "family") {
      const P = parentE === A ? a : b;
      const K = childE === A ? a : b;
      roleIcon = "👨‍👩‍👧";
      roleTitle = T("Tử Tức ↔ Phụ Mẫu & chéo cung gia đình", "Children ↔ Parents palaces & family cross-reading");
      const pTt = P.pal("TỬ TỨC"), kPm = K.pal("PHỤ MẪU");
      const tti = palInfo(P.c, pTt, isEn), pmi = palInfo(K.c, kPm, isEn);
      roleBullets.push(T(`Tử Tức của ${P.name} (bậc cha mẹ) tại ${pTt.chi}: ${tti.text}. ${palQual(tti, "chuyện con cái", "children", false)}.`, `${P.name}'s (parent) Children palace at ${chiD(pTt.chi)}: ${tti.text}. ${palQual(tti, "chuyện con cái", "children", true)}.`));
      roleBullets.push(T(`Phụ Mẫu của ${K.name} (bậc con cái) tại ${kPm.chi}: ${pmi.text}. ${palQual(pmi, "quan hệ với cha mẹ", "the bond with parents", false)}.`, `${K.name}'s (child) Parents palace at ${chiD(kPm.chi)}: ${pmi.text}. ${palQual(pmi, "quan hệ với cha mẹ", "the bond with parents", true)}.`));
      const t1 = { good: ["cách cha mẹ nhìn con và cách con cảm nhận cha mẹ cùng chiều, nên hai bên dễ hiểu nhau.", "how the parent sees the child and how the child feels the parent run in the same direction, so understanding comes easily."], mixed: ["hai bên cùng chiều nhưng kèm hình/hại nên dễ nặng lời.", "the two run in the same direction but with an accompanying punishment/harm factor, so harsh words come easily."], bad: ["cách nhìn của hai bên lệch nhau: cha mẹ kỳ vọng một đằng, con cảm nhận một nẻo.", "the two views diverge: the parent expects one thing while the child perceives another."], neutral: ["không có lực kéo hay đẩy đặc biệt; mức gần gũi tùy vào thời gian chất lượng dành cho nhau.", "no special pull or push; closeness depends on quality time together."] };
      const c0 = cross(P, pTt, K, kPm, t1);
      const c1 = cross(P, pTt, K, K.menh, { good: ["duyên cha mẹ – con rõ ràng, con đúng là đứa con cha mẹ hình dung.", "the parent–child affinity is clear; the child is much the child the parent imagined."], mixed: ["duyên cha mẹ – con tốt nhưng kèm hình/hại nên hay thúc ép.", "a good affinity with an accompanying punishment/harm factor, so pushing is common."], bad: ["con khác với hình dung của cha mẹ; cha mẹ cần mở lòng đón nhận con như con vốn là.", "the child differs from what the parent pictured; the parent needs to accept the child as they are."], neutral: ["không có lực kéo hay đẩy đặc biệt giữa kỳ vọng của cha mẹ và bản mệnh của con.", "no special pull or push between the parent's expectations and the child's nature."] });
      const c2 = cross(K, kPm, P, P.menh, { good: ["con cảm nhận cha mẹ là chỗ dựa phù hợp với bản thân mình.", "the child feels the parent as a fitting source of support."], mixed: ["con thấy cha mẹ là chỗ dựa nhưng đôi khi bị nặng nề bởi hình/hại.", "the child sees the parent as support but sometimes feels burdened by the punishment/harm factor."], bad: ["con khó cảm thấy cha mẹ hiểu mình; dễ có khoảng cách trong chia sẻ.", "the child may not feel understood by the parent, leaving distance in sharing."], neutral: ["không có lực kéo hay đẩy đặc biệt giữa cảm nhận của con và bản mệnh cha mẹ.", "no special pull or push between the child's sense of the parent and the parent's nature."] });
      roleBullets.push(c0.line, c1.line, c2.line);
      reg(c0, "Cung Tử Tức của cha mẹ và Phụ Mẫu của con cùng chiều: hai thế hệ dễ hiểu và nâng đỡ nhau.", "The parent's Children palace and the child's Parents palace align: both generations understand and support each other.", "Cung Tử Tức và Phụ Mẫu lệch nhau: kỳ vọng của cha mẹ và cảm nhận của con không khớp.", "Children and Parents palaces diverge: parental expectations and the child's perception do not match.");
      reg(c1, "Duyên cha mẹ – con rõ ràng: cha mẹ dễ nhận ra và đồng cảm với cá tính của con.", "A clear parent–child affinity: the parent readily recognises and empathises with the child's nature.", "Con khác với hình dung của cha mẹ nên dễ nảy sinh áp đặt.", "The child differs from the parent's picture, so imposition easily arises.");
      reg(c2, "Con cảm nhận cha mẹ là chỗ dựa phù hợp.", "The child experiences the parent as a fitting support.", "Con khó chia sẻ điều thật lòng với cha mẹ.", "The child may find it hard to share honestly with the parent.");
      roleBody = T(`Với quan hệ gia đình giữa ${P.name} (bậc cha mẹ) và ${K.name} (bậc con), lá số nhìn vào cung Tử Tức của cha mẹ (cách nhìn và duyên với con) đối chiếu với cung Phụ Mẫu của con (cách con cảm nhận cha mẹ).`,
        `For the family bond between ${P.name} (parent generation) and ${K.name} (child generation), the chart compares the parent's Children palace (how they see and bond with the child) with the child's Parents palace (how the child experiences the parent).`);
      push(Ad, "Dành thời gian nghe con/cha mẹ kể chuyện không kèm phán xét trước khi đưa lời khuyên.", "Spend time listening without judgement before giving advice.");
      push(Ad, "Duy trì một bữa cơm hoặc buổi trò chuyện cố định trong tuần để giữ kết nối.", "Keep a fixed family meal or chat each week to stay connected.");
      push(C, "Khác biệt thế hệ khiến cách biểu đạt thương yêu khác nhau, dễ bị hiểu thành thiếu quan tâm hoặc áp đặt.", "Generational differences make love expressed in different ways, easily mistaken for neglect or imposition.");
    } else if (kind === "partner") {
      roleIcon = "🤝";
      roleTitle = T("Tài Bạch, Quan Lộc & Nô Bộc", "Wealth, Career & Friends palaces");
      const aTai = a.pal("TÀI BẠCH"), bTai = b.pal("TÀI BẠCH"), aQ = a.pal("QUAN LỘC"), bQ = b.pal("QUAN LỘC"), aN = a.pal("NÔ BỘC"), bN = b.pal("NÔ BỘC");
      [[a, aTai, aQ], [b, bTai, bQ]].forEach(([p, tai, q]) => {
        const ti = palInfo(p.c, tai, isEn), qi = palInfo(p.c, q, isEn);
        roleBullets.push(T(`${p.name}: Tài Bạch tại ${tai.chi} (${ti.text}); Quan Lộc tại ${q.chi} (${qi.text}). ${palQual(ti, "dòng tiền", "cash flow", false)}; về sự nghiệp, ${palQual(qi, "đường công danh", "the career path", false).toLowerCase()}.`,
          `${p.name}: Wealth palace at ${chiD(tai.chi)} (${ti.text}); Career palace at ${chiD(q.chi)} (${qi.text}). ${palQual(ti, "dòng tiền", "cash flow", true)}; on career, ${palQual(qi, "đường công danh", "the career path", true).toLowerCase()}.`));
      });
      const tm = (x, y) => ({ good: [`cách ${x.name} kiếm và giữ tiền hợp với con đường sự nghiệp của ${y.name}, nên phần tài chính hai bên bổ sung nhau.`, `how ${x.name} earns and keeps money fits ${y.name}'s career path, so the money sides complement each other.`], mixed: [`tài chính của ${x.name} hợp với sự nghiệp của ${y.name} nhưng có yếu tố hình/hại nên cần minh bạch.`, `${x.name}'s money style suits ${y.name}'s career but a punishment/harm factor calls for transparency.`], bad: [`cách ${x.name} kiếm và giữ tiền không ăn khớp với đường sự nghiệp của ${y.name}, dễ bất đồng về chia lợi ích và cách đầu tư.`, `${x.name}'s money style does not mesh with ${y.name}'s career path, so disagreements over profit sharing and investment are likely.`], neutral: [`không có lực kéo hay đẩy đặc biệt giữa tài chính của ${x.name} và sự nghiệp của ${y.name}; cần thỏa thuận rõ ràng bằng văn bản.`, `no special pull or push between ${x.name}'s finances and ${y.name}'s career; agree clearly in writing.`] });
      const c1 = cross(a, aTai, b, bQ, tm(a, b));
      const c2 = cross(b, bTai, a, aQ, tm(b, a));
      const tn = (x, y) => ({ good: [`${x.name} cảm thấy ${y.name} là cộng sự đáng tin và đúng vai.`, `${x.name} feels ${y.name} is a trustworthy associate in the right role.`], mixed: [`${y.name} là cộng sự đáng tin với ${x.name} nhưng cần tế nhị vì yếu tố hình/hại.`, `${y.name} is a trustworthy associate for ${x.name} but tact is needed because of a punishment/harm factor.`], bad: [`${x.name} khó hoàn toàn tin tưởng hoặc giao việc cho ${y.name}, dễ nảy nghi ngại về cam kết.`, `${x.name} may find it hard to fully trust or delegate to ${y.name}, raising doubts over commitments.`], neutral: [`không có lực kéo hay đẩy đặc biệt giữa Nô Bộc của ${x.name} và Mệnh của ${y.name}.`, `no special pull or push between ${x.name}'s Friends palace and ${y.name}'s Life palace.`] });
      const c3 = cross(a, aN, b, b.menh, tn(a, b));
      const c4 = cross(b, bN, a, a.menh, tn(b, a));
      roleBullets.push(c1.line, c2.line, c3.line, c4.line);
      [[c1, a, b], [c2, b, a]].forEach(([r, x, y]) => reg(r,
        `Tài chính của ${x.name} ăn khớp với đường sự nghiệp của ${y.name}: nguồn lực và vai trò bổ sung nhau.`, `${x.name}'s finances mesh with ${y.name}'s career path: resources and roles complement each other.`,
        `Tài chính của ${x.name} và sự nghiệp của ${y.name} lệch nhau: dễ bất đồng về chia lợi ích, đầu tư.`, `${x.name}'s finances and ${y.name}'s career diverge: disputes over sharing and investing are likely.`));
      [[c3, a, b], [c4, b, a]].forEach(([r, x, y]) => reg(r,
        `${x.name} xem ${y.name} là cộng sự đáng tin.`, `${x.name} sees ${y.name} as a dependable associate.`,
        `${x.name} khó hoàn toàn tin tưởng ${y.name} trong việc giao phó.`, `${x.name} may struggle to fully trust ${y.name} with delegated work.`));
      roleBody = T(`Với quan hệ đối tác làm ăn, ta đọc chéo cung Tài Bạch (cách kiếm và giữ tiền) của người này với cung Quan Lộc (đường sự nghiệp) của người kia, và cung Nô Bộc (cộng sự) với cung Mệnh của đối phương.`,
        `For a business partnership, one person's Wealth palace (how money is earned and kept) is read against the other's Career palace, and each Friends palace against the other's Life palace.`);
      push(Ad, "Phân vai rõ: một người giữ tầm nhìn và đối ngoại, một người kiểm soát quy trình và dòng tiền.", "Split roles clearly: one holds vision and external relations, the other controls process and cash flow.");
      push(Ad, "Ghi bằng văn bản tỷ lệ quyền lợi, KPI và mốc nghiệm thu ngay từ đầu.", "Put equity splits, KPIs and milestones in writing from day one.");
      push(C, "Thiếu minh bạch về tiền bạc và quyền hạn là điểm dễ làm rạn nứt hợp tác.", "Lack of transparency about money and authority is the easiest way to crack a partnership.");
    } else if (kind === "rival") {
      const M = mainEntry === A ? a : b;
      const R = rivalEntry === A ? a : b;
      roleIcon = "⚔️";
      roleTitle = T("Quan Lộc & Thiên Di", "Career & Travel palaces");
      const mQ = M.pal("QUAN LỘC"), rQ = R.pal("QUAN LỘC"), mD = M.pal("THIÊN DI"), rD = R.pal("THIÊN DI");
      const mqi = palInfo(M.c, mQ, isEn), rqi = palInfo(R.c, rQ, isEn), mdi = palInfo(M.c, mD, isEn), rdi = palInfo(R.c, rD, isEn);
      roleBullets.push(T(`${M.name}: Quan Lộc tại ${mQ.chi} (${mqi.text}); Thiên Di tại ${mD.chi} (${mdi.text}).`, `${M.name}: Career palace at ${chiD(mQ.chi)} (${mqi.text}); Travel palace at ${chiD(mD.chi)} (${mdi.text}).`));
      roleBullets.push(T(`${R.name}: Quan Lộc tại ${rQ.chi} (${rqi.text}); Thiên Di tại ${rD.chi} (${rdi.text}).`, `${R.name}: Career palace at ${chiD(rQ.chi)} (${rqi.text}); Travel palace at ${chiD(rD.chi)} (${rdi.text}).`));
      const gap = mqi.tone.power - rqi.tone.power;
      const gapVi = gap > 1 ? `Về sức mạnh cung Quan Lộc, ${M.name} nhỉnh hơn ${R.name}, nên có lợi thế trong cuộc đua nghề nghiệp.` : gap < -1 ? `Về sức mạnh cung Quan Lộc, ${R.name} nhỉnh hơn ${M.name}, nên ${M.name} cần chuẩn bị kỹ và chọn đúng thời điểm.` : `Sức mạnh cung Quan Lộc của hai bên khá ngang nhau, kết quả nghiêng về bên chuẩn bị tốt hơn.`;
      const gapEn = gap > 1 ? `On Career-palace strength ${M.name} edges ${R.name}, giving an advantage in the career race.` : gap < -1 ? `On Career-palace strength ${R.name} edges ${M.name}, so ${M.name} should prepare well and pick the right moment.` : `Career-palace strength is roughly equal, so the outcome favours whoever prepares better.`;
      roleBullets.push(T(gapVi, gapEn));
      if (gap > 1) push(S, `Cung Quan Lộc của ${M.name} mạnh hơn: có lợi thế trong cuộc đua nghề nghiệp.`, `${M.name}'s Career palace is stronger, giving an edge in the career race.`);
      if (gap < -1) push(C, `Cung Quan Lộc của ${R.name} mạnh hơn: đối phương có thế đứng nghề nghiệp vững hơn.`, `${R.name}'s Career palace is stronger: the opponent has the firmer professional footing.`);
      const qq = cross(M, mQ, R, rQ, { good: ["đường sự nghiệp của hai bên song hành hoặc hỗ trợ, nên cạnh tranh dễ trở thành \"đối thủ cùng tiến\".", "the two career paths run in parallel or support each other, so the rivalry can become a push to improve together."], mixed: ["đường sự nghiệp song hành nhưng có yếu tố hình/hại nên cạnh tranh dễ trở nên gay gắt.", "the paths run in parallel but a punishment/harm factor makes the rivalry sharp."], bad: ["đường sự nghiệp của hai bên cản trở nhau (đối đầu hoặc hiềm khích ngầm): dễ tranh cùng vị trí, khách hàng hoặc nguồn lực.", "the career paths obstruct each other (openly or through quiet friction): competition over the same positions, clients or resources is likely."], neutral: ["hai đường sự nghiệp ít cắt nhau, cạnh tranh mang tính gián tiếp.", "the two career paths rarely cross, so competition is indirect."] });
      const md = cross(M, mD, R, R.menh, { good: ["môi trường bên ngoài của " + M.name + " thuận với con người " + R.name + ", nên đối phương dễ hòa nhập vào địa bàn của bạn.", "the outer world around " + M.name + " suits " + R.name + ", so they blend into your arena easily."], mixed: ["môi trường bên ngoài của " + M.name + " thuận với " + R.name + " nhưng có yếu tố hình/hại.", "the outer world around " + M.name + " suits " + R.name + " but with a punishment/harm factor."], bad: ["môi trường bên ngoài của " + M.name + " ít thuận với " + R.name + ", nên đối phương khó lấn sân của bạn.", "the outer world around " + M.name + " is less suited to " + R.name + ", so it is harder for them to encroach on your ground."], neutral: ["không có lực kéo hay đẩy đặc biệt giữa địa bàn của " + M.name + " và con người " + R.name + ".", "no special pull or push between " + M.name + "'s arena and " + R.name + " as a person."] });
      const rd = cross(R, rD, M, M.menh, { good: ["môi trường bên ngoài của " + R.name + " thuận với con người " + M.name + ", nên bạn có thể len vào địa bàn đối phương.", "the outer world around " + R.name + " suits " + M.name + ", so you can make inroads into their arena."], mixed: ["môi trường bên ngoài của " + R.name + " thuận với " + M.name + " nhưng có yếu tố hình/hại.", "the outer world around " + R.name + " suits " + M.name + " but with a punishment/harm factor."], bad: ["môi trường bên ngoài của " + R.name + " ít thuận với " + M.name + ", nên khó can thiệp vào địa bàn của họ.", "the outer world around " + R.name + " is less suited to " + M.name + ", so interfering in their arena is hard."], neutral: ["không có lực kéo hay đẩy đặc biệt giữa địa bàn của " + R.name + " và con người " + M.name + ".", "no special pull or push between " + R.name + "'s arena and " + M.name + " as a person."] });
      roleBullets.push(qq.line, md.line, rd.line);
      if (qq.k === "bad") push(C, "Đường sự nghiệp hai bên cản trở nhau nên dễ tranh cùng một vị trí hoặc khách hàng.", "The two career paths obstruct each other, so contests over the same position or client are likely.");
      if (qq.k === "good" || qq.k === "mixed") push(S, "Đường sự nghiệp hai bên không đối kháng trực diện: có thể cạnh tranh lành mạnh, thậm chí học hỏi lẫn nhau.", "The career paths are not in direct opposition: healthy competition, even mutual learning, is possible.");
      if (md.k === "bad") push(S, `Địa bàn (Thiên Di) của ${M.name} khó bị ${R.name} lấn sân.`, `${M.name}'s home arena (Travel palace) is hard for ${R.name} to encroach on.`);
      if (rd.k === "good") push(C, `Địa bàn của ${R.name} khá thuận với ${M.name}; đối phương có thể hiểu bạn rõ.`, `${R.name}'s arena suits ${M.name}, which may mean they read you well.`);
      roleBody = T(`Với quan hệ đối thủ, cung Quan Lộc cho thấy sức mạnh nghề nghiệp của mỗi bên và cung Thiên Di cho thấy môi trường bên ngoài (địa bàn, thế lực xung quanh). Ở đây ${M.name} được xem là phía chính và ${R.name} là đối thủ.`,
        `For a rivalry, the Career palace shows each side's professional strength and the Travel palace shows the surrounding environment and influence. Here ${M.name} is the main side and ${R.name} the rival.`);
      push(Ad, "Đánh đường dài bằng uy tín chuyên môn và đồng minh đáng tin thay vì tranh thắng ngắn hạn.", "Play the long game with professional credibility and reliable allies rather than short-term wins.");
      push(Ad, "Ghi lại sự việc bằng văn bản, giữ giao tiếp lịch sự để tránh bị nắm điểm yếu.", "Document matters in writing and keep communication courteous so no weakness can be exploited.");
      push(C, "Đối đầu bằng lời nói nóng giận dễ làm bạn mất uy tín hơn đối phương.", "Angry verbal confrontation tends to cost you more credibility than it costs them.");
    } else if (kind === "sibling") {
      roleIcon = "👫";
      roleTitle = T("Huynh Đệ & chéo cung", "Siblings palace & cross-reading");
      const aH = a.pal("HUYNH ĐỆ"), bH = b.pal("HUYNH ĐỆ");
      const ahi = palInfo(a.c, aH, isEn), bhi = palInfo(b.c, bH, isEn);
      roleBullets.push(T(`Huynh Đệ của ${a.name} tại ${aH.chi}: ${ahi.text}.`, `${a.name}'s Siblings palace at ${chiD(aH.chi)}: ${ahi.text}.`));
      roleBullets.push(T(`Huynh Đệ của ${b.name} tại ${bH.chi}: ${bhi.text}.`, `${b.name}'s Siblings palace at ${chiD(bH.chi)}: ${bhi.text}.`));
      const th2 = (x, y) => ({ good: [`${x.name} cảm thấy ${y.name} là người ngang hàng đồng điệu, dễ sẻ chia.`, `${x.name} feels ${y.name} is a like-minded peer who is easy to confide in.`], mixed: [`${x.name} cảm thấy gần ${y.name} nhưng dễ khắt khe với nhau.`, `${x.name} feels close to ${y.name} but you can be strict with each other.`], bad: [`${x.name} khó thấy mình được ${y.name} hiểu đúng; dễ có khoảng cách hoặc so đo.`, `${x.name} may not feel truly understood by ${y.name}, with distance or comparison creeping in.`], neutral: [`không có lực kéo hay đẩy đặc biệt giữa quan niệm anh em của ${x.name} và bản mệnh ${y.name}.`, `no special pull or push between ${x.name}'s view of siblings and ${y.name}'s nature.`] });
      const c1 = cross(a, aH, b, b.menh, th2(a, b));
      const c2 = cross(b, bH, a, a.menh, th2(b, a));
      roleBullets.push(c1.line, c2.line);
      [[c1, a, b], [c2, b, a]].forEach(([r, x, y]) => reg(r, `${x.name} thấy ${y.name} là người ngang hàng dễ sẻ chia.`, `${x.name} sees ${y.name} as an easy peer to confide in.`, `${x.name} khó cảm thấy được ${y.name} thấu hiểu.`, `${x.name} may not feel understood by ${y.name}.`));
      roleBody = T(`Với quan hệ anh chị em / người ngang hàng, cung Huynh Đệ phản ánh cách mỗi người nhìn nhận người cùng thế hệ; đọc chéo với cung Mệnh của người kia để xem sự gần gũi có tự nhiên hay không.`,
        `For siblings or peers, the Siblings palace reflects how each person regards people of their own generation; reading it against the other's Life palace shows whether closeness comes naturally.`);
      push(Ad, "Tránh so sánh thành tích hoặc chuyện riêng với nhau; ghi nhận điểm mạnh riêng của mỗi người.", "Avoid comparing achievements or private matters; acknowledge each person's own strengths.");
      push(Ad, "Chia sẻ trách nhiệm chăm sóc gia đình công bằng và nói rõ từ đầu.", "Share family responsibilities fairly and discuss them upfront.");
      push(C, "So đo thiệt hơn giữa hai người nếu không nói rõ sẽ tích tụ thành khoảng cách.", "Unspoken score-keeping between you will build into distance.");
    } else {
      roleIcon = "🔗";
      roleTitle = T("Cộng hưởng Mệnh – Thân", "Life–Body resonance");
      const th3 = (x, y, w) => ({ good: [`bản mệnh của ${x.name} hợp với ${w} của ${y.name}, nên dễ đồng hành.`, `${x.name}'s Life palace fits ${y.name}'s ${w === "cung Thân" ? "Body palace" : "Life palace"}, so travelling together comes easily.`], mixed: [`bản mệnh của ${x.name} hợp với ${w} của ${y.name} nhưng kèm hình/hại nên cần tinh tế.`, `${x.name}'s Life palace suits ${y.name}'s ${w === "cung Thân" ? "Body palace" : "Life palace"} but with a punishment/harm factor, so tact is needed.`], bad: [`bản mệnh của ${x.name} dễ đi ngược hướng ưu tiên (${w}) của ${y.name}.`, `${x.name}'s Life palace tends to run against ${y.name}'s priorities (${w === "cung Thân" ? "Body palace" : "Life palace"}).`], neutral: [`không có lực kéo hay đẩy đặc biệt giữa ${x.name} và ${w} của ${y.name}.`, `no special pull or push between ${x.name} and ${y.name}'s ${w === "cung Thân" ? "Body palace" : "Life palace"}.`] });
      const c1 = cross(a, a.menh, b, b.than, th3(a, b, "cung Thân"));
      const c2 = cross(b, b.menh, a, a.than, th3(b, a, "cung Thân"));
      roleBullets.push(c1.line, c2.line);
      [[c1, a, b], [c2, b, a]].forEach(([r, x, y]) => reg(r, `Bản mệnh của ${x.name} hợp với hướng sống lâu dài (cung Thân) của ${y.name}.`, `${x.name}'s Life palace fits ${y.name}'s long-term direction (Body palace).`, `Bản mệnh của ${x.name} dễ đi ngược hướng sống lâu dài của ${y.name}.`, `${x.name}'s Life palace tends to run against ${y.name}'s long-term direction.`));
      roleBody = T(`Vì đây là quan hệ chung chung, ta đọc sự cộng hưởng giữa cung Mệnh (bản chất) của người này với cung Thân (hướng sống từ trung niên) của người kia.`,
        `As this is a general relationship, we read the resonance between one person's Life palace (core nature) and the other's Body palace (direction from midlife).`);
      push(Ad, "Xác định một mục tiêu chung nhỏ mỗi quý để hai người cùng hướng về một phía.", "Set one small shared goal each quarter so you pull in the same direction.");
      push(C, "Thiếu trao đổi thẳng thắn khiến mỗi bên tự suy đoán ý đối phương.", "Without frank talk each side guesses at the other's intentions.");
    }
    sections.push({ icon: roleIcon, title: roleTitle, body: roleBody, bullets: roleBullets });

    // ---------- 6. Life Frame ----------
    const cucRel = compareElements(a.c.cucHanh, b.c.cucHanh);
    let cGiver = null, cRecv = null, cek = "same";
    if (cucRel.code === "a_feeds_b") { cGiver = a; cRecv = b; cek = "sinh"; }
    else if (cucRel.code === "b_feeds_a") { cGiver = b; cRecv = a; cek = "sinh"; }
    else if (cucRel.code === "a_clashes_b") { cGiver = a; cRecv = b; cek = "khac"; }
    else if (cucRel.code === "b_clashes_a") { cGiver = b; cRecv = a; cek = "khac"; }
    const cucMeaning = cek === "sinh"
      ? T(`Cục của ${cGiver.name} (${cGiver.c.cucHanh}) sinh Cục của ${cRecv.name} (${cRecv.c.cucHanh}): nhịp phát triển và nội lực của ${cGiver.name} hỗ trợ đường đi của ${cRecv.name}, tạo cảm giác "có người đỡ phía sau".`, `${cGiver.name}'s Life Frame (${HANH_EN[cGiver.c.cucHanh]}) generates ${cRecv.name}'s Life Frame (${HANH_EN[cRecv.c.cucHanh]}): ${cGiver.name}'s pace of growth and inner capacity supports ${cRecv.name}'s path, giving a sense of being backed.`)
      : cek === "khac"
        ? T(`Cục của ${cGiver.name} (${cGiver.c.cucHanh}) khắc Cục của ${cRecv.name} (${cRecv.c.cucHanh}): nhịp vận hành và tốc độ phát triển của hai người không khớp, ${cGiver.name} dễ vô tình lấn nhịp của ${cRecv.name}; cần điều chỉnh kỳ vọng về thời gian và tốc độ.`, `${cGiver.name}'s Life Frame (${HANH_EN[cGiver.c.cucHanh]}) controls ${cRecv.name}'s Life Frame (${HANH_EN[cRecv.c.cucHanh]}): your operating pace and speed of development do not match, and ${cGiver.name} may unintentionally override ${cRecv.name}'s rhythm; adjust expectations about timing and speed.`)
        : T(`Hai Cục cùng hành ${a.c.cucHanh}: nhịp vận hành giống nhau, dễ đồng bộ về tốc độ và cách bước tiếp.`, `Both Life Frames share the element ${HANH_EN[a.c.cucHanh]}: a similar operating pace, easy to sync in speed and next steps.`);
    const cucMenhLine = (p) => {
      const cm = p.c.cucMenh;
      const m = {
        same: [`Cục và Nạp Âm Mệnh cùng hành: nội lực và bản mệnh nhất quán.`, `Life Frame and Nayin share the same element: inner capacity and nature are consistent.`],
        a_feeds_b: [`Cục sinh Mệnh: hoàn cảnh và nội lực nâng đỡ bản thân, một điểm thuận.`, `Life Frame generates the Life element: circumstances and inner capacity support the self, a favourable point.`],
        b_feeds_a: [`Mệnh sinh Cục: bản thân phải bỏ nhiều công sức cho hoàn cảnh, cần giữ sức.`, `The Life element generates the Life Frame: the self pours a lot of effort into circumstances and must pace itself.`],
        a_clashes_b: [`Cục khắc Mệnh: hoàn cảnh hay tạo áp lực lên bản thân, cần nỗ lực và kiên nhẫn hơn.`, `Life Frame controls the Life element: circumstances press on the self, calling for extra effort and patience.`],
        b_clashes_a: [`Mệnh khắc Cục: bản thân mạnh hơn hoàn cảnh, chủ động nhưng dễ tốn sức.`, `The Life element controls the Life Frame: the self outweighs circumstances, proactive but tiring.`],
        neutral: [`Cục và Mệnh trung tính.`, `Life Frame and Life element are neutral.`],
      }[cm.code] || ["", ""];
      return T(`${p.name}: ${p.c.cucName} (hành ${p.c.cucHanh}), Nạp Âm hành ${p.c.napAm.hanh}. ${m[0]}`, `${p.name}: ${cucD(p.c.cucName)} (${HANH_EN[p.c.cucHanh]}), Nayin element ${HANH_EN[p.c.napAm.hanh]}. ${m[1]}`);
    };
    sections.push({
      icon: "🌀",
      title: T("Ngũ hành Cục", "Life-Frame elements"),
      body: T(`Cục là nhịp vận hành của cả lá số, khác với Nạp Âm của năm sinh. ${a.name} thuộc ${a.c.cucName}, ${b.name} thuộc ${b.c.cucName}; quan hệ giữa hai Cục là ${cucRel.vi}. ${cucMeaning} Yếu tố này dùng để luận thêm chứ không tính vào điểm số.`,
        `The Life Frame (Bureau) is the operating rhythm of the whole chart, distinct from the birth-year Nayin. ${a.name} has ${cucD(a.c.cucName)} and ${b.name} has ${cucD(b.c.cucName)}; the relation between the two is ${cucRel.en}. ${cucMeaning} This is read as extra context and is not counted in the score.`),
      bullets: [cucMenhLine(a), cucMenhLine(b)],
    });
    if (cek === "sinh") push(S, `Hai Cục tương sinh (${cGiver.name} nâng đỡ ${cRecv.name}): nhịp phát triển lâu dài hỗ trợ nhau.`, `The two Life Frames generate each other (${cGiver.name} supports ${cRecv.name}): long-range pacing is mutually supportive.`);
    if (cek === "khac") push(C, `Hai Cục tương khắc (${cGiver.name} khắc ${cRecv.name}): nhịp phát triển và tốc độ khác nhau, dễ thiếu kiên nhẫn với nhau.`, `The two Life Frames control one another (${cGiver.name} over ${cRecv.name}): different pace and speed invite impatience.`);

    // ---------- 7. current timing ----------
    const nowY = new Date().getFullYear();
    const yName = isEn ? TV_EN.yearCanChi((nowY + 6) % 10, (nowY + 8) % 12) : `${CAN[(nowY + 6) % 10]} ${CHI[(nowY + 8) % 12]}`;
    const keyMap = { romantic: ["PHU THÊ", "PHÚC ĐỨC"], family: ["TỬ TỨC", "PHỤ MẪU"], sibling: ["HUYNH ĐỆ"], partner: ["TÀI BẠCH", "QUAN LỘC", "NÔ BỘC"], rival: ["QUAN LỘC", "THIÊN DI", "NÔ BỘC"], generic: ["MỆNH", "NÔ BỘC", "HUYNH ĐỆ"] };
    const keys = keyMap[kind];
    const taiTueTxt = (p) => {
      const r = compareChi(p.c.luuNienIdx, p.c.yearChiIdx);
      const nm = chiD(p.c.luuNienIdx);
      if (r.code === "same") return T(`năm ${nm} trùng tuổi ${p.name} (trực Thái Tuế): năm nhiều biến động và đổi mới`, `${nm} is ${p.name}'s own branch (Year Lord alignment): a year of change and renewal`);
      if (r.code === "lucxung") return T(`năm ${nm} xung tuổi ${p.name} (xung Thái Tuế): dễ có biến động, nên thận trọng`, `${nm} clashes with ${p.name}'s branch (Year Lord clash): prone to disruption, so be careful`);
      if (r.tags.includes("luchai")) return T(`năm ${nm} hại tuổi ${p.name}: dễ gặp hiểu lầm hoặc cản trở ngầm`, `${nm} is in harm with ${p.name}'s branch: watch for misunderstandings and quiet obstacles`);
      if (r.tags.includes("tuonghinh")) return T(`năm ${nm} hình tuổi ${p.name}: dễ căng thẳng, cần kiềm chế`, `${nm} punishes ${p.name}'s branch: tension-prone, so keep calm`);
      if (r.code === "luchop" || r.code === "tamhop") return T(`năm ${nm} hợp tuổi ${p.name}: thuận lợi, dễ có quý nhân`, `${nm} harmonises with ${p.name}'s branch: favourable, with helpful people around`);
      return T(`năm ${nm} không xung hợp đặc biệt với tuổi ${p.name}`, `${nm} has no special clash or harmony with ${p.name}'s branch`);
    };
    const timeP = (p) => {
      const dv = p.c.activeDV;
      const ln = p.c.palaces[p.c.luuNienIdx];
      const nxt = p.c.palaces.find((x) => x.daiVan === dv.daiVan + 10);
      const left = dv.daiVan + 10 - p.c.ageNow;
      const dvi = palInfo(p.c, dv, isEn);
      const lni = palInfo(p.c, ln, isEn);
      return { p, dv, ln, nxt, left, dvi, lni };
    };
    const ta = timeP(a), tb = timeP(b);
    const timeBullet = (t) => T(
      `${t.p.name} (${t.p.c.ageNow} tuổi âm): Đại Vận ${t.dv.daiVan}–${t.dv.daiVan + 9} tuổi ở ${palCap(t.dv, false)} (${t.dv.chi}; ${t.dvi.stars}), tập trung vào ${PAL_THEME[t.dv.name][0]}. Lưu Niên ${nowY} rơi vào ${palCap(t.ln, false)} (${t.ln.chi}), nhấn vào ${PAL_THEME[t.ln.name][0]}; ${taiTueTxt(t.p)}.${t.nxt && t.left <= 3 ? ` Đại Vận kế tiếp (${palCap(t.nxt, false)}) bắt đầu sau khoảng ${Math.max(t.left, 0)} năm nữa, báo hiệu sự chuyển trọng tâm.` : ""}`,
      `${t.p.name} (age ${t.p.c.ageNow}, lunar count): Major Decade ${t.dv.daiVan}–${t.dv.daiVan + 9} in the ${palCap(t.dv, true)} (${chiD(t.dv.chi)}; ${t.dvi.stars}), focusing on ${PAL_THEME[t.dv.name][1]}. The ${nowY} annual cycle lands on the ${palCap(t.ln, true)} (${chiD(t.ln.chi)}), stressing ${PAL_THEME[t.ln.name][1]}; ${taiTueTxt(t.p)}.${t.nxt && t.left <= 3 ? ` The next Major Decade (${palCap(t.nxt, true)}) begins in about ${Math.max(t.left, 0)} year(s), signalling a shift of focus.` : ""}`);
    const hitNow = [ta, tb].filter((t) => keys.includes(t.ln.name));
    const sameLn = ta.ln.name === tb.ln.name;
    const dvRel = compareChi(ta.dv.idx, tb.dv.idx);
    const dvK = branchKind(dvRel);
    const keyNames = keys.map((k) => palN({ name: k }, isEn));
    let overlapVi, overlapEn;
    if (hitNow.length === 2) {
      overlapVi = `Năm ${nowY}, Lưu Niên của cả hai cùng rơi vào cung thuộc trục chính của mối quan hệ này (${ta.ln.name === tb.ln.name ? "cùng " + palN(ta.ln, false) : palN(ta.ln, false) + " và " + palN(tb.ln, false)}): quan hệ được "chạm" rất mạnh trong năm, dễ có chuyện cần bàn hoặc quyết định chung.`;
      overlapEn = `In ${nowY} both annual cycles land on palaces central to this relationship (${ta.ln.name === tb.ln.name ? "both " + palN(ta.ln, true) : palN(ta.ln, true) + " and " + palN(tb.ln, true)}): the bond is strongly activated this year, with matters to discuss or decide together.`;
    } else if (hitNow.length === 1) {
      overlapVi = `Năm ${nowY}, chỉ Lưu Niên của ${hitNow[0].p.name} rơi vào cung thuộc trục chính của mối quan hệ (${palN(hitNow[0].ln, false)}): ${hitNow[0].p.name} sẽ quan tâm đến mối quan hệ này nhiều hơn, người kia nên chủ động lắng nghe.`;
      overlapEn = `In ${nowY} only ${hitNow[0].p.name}'s annual cycle lands on a palace central to this relationship (${palN(hitNow[0].ln, true)}): ${hitNow[0].p.name} will care more about it, and the other should listen proactively.`;
    } else {
      overlapVi = `Năm ${nowY}, Lưu Niên của hai người không rơi vào các cung trục chính của mối quan hệ này (${keyNames.join(", ")}), nên năm nay quan hệ ít bị chi phối bởi biến động riêng của quan hệ mà chủ yếu chịu ảnh hưởng từ ${PAL_THEME[ta.ln.name][0]} (của ${a.name}) và ${PAL_THEME[tb.ln.name][0]} (của ${b.name}).`;
      overlapEn = `In ${nowY} neither annual cycle lands on this relationship's central palaces (${keyNames.join(", ")}), so the bond is less driven by its own turbulence and more by ${PAL_THEME[ta.ln.name][1]} (for ${a.name}) and ${PAL_THEME[tb.ln.name][1]} (for ${b.name}).`;
    }
    const sameVi = sameLn ? ` Cả hai cùng có Lưu Niên ở cung ${palN(ta.ln, false)}, nên cùng bận tâm một chủ đề: dễ đồng điệu nếu hợp tác, hoặc cạnh tranh nếu mỗi người một ý.` : "";
    const sameEn = sameLn ? ` Both share an annual cycle in the ${palN(ta.ln, true)} palace, so you care about the same theme: aligned if cooperating, competitive if each goes their own way.` : "";
    const dvVi = ` Hai cung Đại Vận (${ta.dv.chi} và ${tb.dv.chi}) có quan hệ ${relLabel(dvRel, false)}, nghĩa là giai đoạn 10 năm của hai người ${dvK === "good" ? "khá song hành" : dvK === "bad" ? "dễ kéo về hai hướng" : dvK === "mixed" ? "song hành nhưng cần tinh tế" : "không đặc biệt gắn hay tách"}.`;
    const dvEn = ` The two Major-Decade palaces (${chiD(ta.dv.chi)} and ${chiD(tb.dv.chi)}) are related as ${relLabel(dvRel, true)}, so your ten-year phases ${dvK === "good" ? "run largely in parallel" : dvK === "bad" ? "tend to pull in different directions" : dvK === "mixed" ? "run in parallel but need tact" : "are neither especially linked nor split"}.`;
    const years = [1, 2, 3].map((k) => {
      const la = a.c.palaces[(a.c.luuNienIdx + k) % 12];
      const lb = b.c.palaces[(b.c.luuNienIdx + k) % 12];
      const hits = [];
      if (keys.includes(la.name)) hits.push(a.name);
      if (keys.includes(lb.name)) hits.push(b.name);
      const y = nowY + k;
      const yn = isEn ? TV_EN.yearCanChi((y + 6) % 10, (y + 8) % 12) : `${CAN[(y + 6) % 10]} ${CHI[(y + 8) % 12]}`;
      return T(`${y} (${yn}): Lưu Niên của ${a.name} ở ${palCap(la, false)}, của ${b.name} ở ${palCap(lb, false)}${hits.length ? ` — chạm trục chính của quan hệ (${hits.join(", ")}), nên chú ý đến mối quan hệ trong năm này` : ""}.`,
        `${y} (${yn}): ${a.name}'s annual cycle is in the ${palCap(la, true)}, ${b.name}'s in the ${palCap(lb, true)}${hits.length ? ` — touching the relationship's central palaces (${hits.join(", ")}), so give the bond attention that year` : ""}.`);
    });
    sections.push({
      icon: "⏳",
      title: T("Thời vận hiện tại", "Current timing"),
      body: T(`Lưu Niên ${nowY} (${yName}) đặt Thái Tuế tại ${CHI[a.c.luuNienIdx]}. ${overlapVi}${sameVi}${dvVi} Phần này chỉ dựa trên vị trí các cung trong hai lá số, nên là xu hướng chung chứ không phải dự đoán sự kiện cụ thể.`,
        `The ${nowY} annual cycle (${yName}) places the Year Lord at ${chiD(a.c.luuNienIdx)}. ${overlapEn}${sameEn}${dvEn} This relies only on palace positions in the two charts, so it is a general tendency, not a prediction of specific events.`),
      bullets: [timeBullet(ta), timeBullet(tb), ...years],
    });
    if (hitNow.length) push(Ad, `Năm ${nowY} quan hệ được "chạm" mạnh: chủ động dành thời gian bàn kế hoạch chung thay vì để việc tự trôi.`, `In ${nowY} the bond is strongly activated: take the initiative to plan together rather than letting things drift.`);
    if (dvK === "bad") push(C, "Hai Đại Vận hiện tại kéo về hai hướng khác nhau nên ưu tiên cuộc sống của hai người có thể lệch nhau.", "The current Major Decades pull in different directions, so life priorities may drift apart.");
    if (dvK === "good") push(S, "Hai Đại Vận hiện tại song hành, nên giai đoạn sống hiện nay của hai người khá đồng nhịp.", "Your current Major Decades run in parallel, so your life phases are fairly in step.");
    [ta, tb].forEach((t) => {
      const r = compareChi(t.p.c.luuNienIdx, t.p.c.yearChiIdx);
      if (r.code === "lucxung" || r.tags.includes("tuonghinh") || r.tags.includes("luchai")) push(C, `${t.p.name} gặp năm ${r.code === "lucxung" ? "xung" : r.tags.includes("tuonghinh") ? "hình" : "hại"} Thái Tuế nên dễ nhạy cảm và căng thẳng hơn thường lệ; người kia nên nhẹ nhàng hơn.`, `${t.p.name} is in a Year Lord ${r.code === "lucxung" ? "clash" : r.tags.includes("tuonghinh") ? "punishment" : "harm"} year, so they may be more sensitive and tense; the other should be gentler.`);
    });

    // ---------- relation-driven strengths / challenges / advice ----------
    const roleS = S.splice(0), roleC = C.splice(0), roleAd = Ad.splice(0);
    const mergeIn = (arr, src) => src.forEach((x) => { if (!arr.includes(x)) arr.push(x); });
    if (ek === "sinh") {
      push(S, `Ngũ hành tương sinh (${giver.name} sinh ${recv.name}): có dòng nâng đỡ tự nhiên, ${recv.name} dễ cảm thấy được che chở.`, `Elements generate each other (${giver.name} nourishes ${recv.name}): a natural supportive flow in which ${recv.name} feels sheltered.`);
      push(C, `Dòng sinh một chiều: ${giver.name} có thể cho đi quá nhiều và kiệt sức nếu không được ghi nhận.`, `A one-way generating flow: ${giver.name} may give too much and run dry without acknowledgement.`);
      push(Ad, `${giver.name} nên giữ ranh giới về sức lực và thời gian; ${recv.name} nên chủ động cảm ơn và đáp lại bằng việc làm cụ thể.`, `${giver.name} should keep boundaries on energy and time; ${recv.name} should say thanks and give back with concrete actions.`);
    } else if (ek === "khac") {
      push(C, `Ngũ hành tương khắc (${giver.name} khắc ${recv.name}): đây là điểm gây áp lực, ${recv.name} dễ cảm thấy bị kiểm soát hoặc phải nhường.`, `Controlling elements (${giver.name} over ${recv.name}): a pressure point in which ${recv.name} may feel controlled or forced to yield.`);
      push(C, `${giver.name} dễ nói thẳng hoặc đòi hỏi quá mức; ${recv.name} có thể phản ứng ngược khi bị dồn ép.`, `${giver.name} may speak bluntly or demand too much; ${recv.name} may push back when cornered.`);
      push(Ad, `${giver.name} nên chọn lời nói nhẹ và hỏi ý kiến trước khi quyết định thay; ${recv.name} nên nói rõ giới hạn của mình từ sớm thay vì chịu đựng.`, `${giver.name} should soften words and ask before deciding for the other; ${recv.name} should state limits early instead of enduring.`);
      push(Ad, "Thỏa thuận vài quy tắc chung (cách góp ý, thời điểm bàn chuyện nhạy cảm) để áp lực không biến thành xung đột.", "Agree a few ground rules (how to give feedback, when to raise sensitive matters) so pressure does not turn into conflict.");
    } else {
      push(S, "Ngũ hành bình hòa (cùng hành): tính khí tương đồng, dễ hiểu và đồng cảm với nhau.", "Same element: a similar temperament, easy understanding and empathy.");
      push(C, "Vì cùng hành nên cùng chung điểm yếu và ít bù trừ cho nhau; dễ lặp lại cùng một lỗi.", "Sharing an element means shared weak spots with little compensation; the same mistake can repeat.");
      push(Ad, "Chủ động tìm những điều mới hoặc người thứ ba bổ sung kỹ năng mà cả hai cùng thiếu.", "Deliberately bring in novelty or a third person who covers what you both lack.");
    }
    if (yK === "good") push(S, `Địa chi tuổi ${yr.vi}: nền tảng đồng điệu tự nhiên về nhịp sống và mục tiêu.`, `Year branches ${yr.en}: a natural foundation of shared rhythm and goals.`);
    if (yK === "mixed") { push(S, `Địa chi tuổi ${yr.vi}: có lực kết nối thuận.`, `Year branches ${yr.en}: a supportive bond.`); push(C, "Địa chi tuổi vừa hợp vừa hình/hại: gần gũi nhưng dễ làm tổn thương nhau bằng sự khắt khe.", "Year branches are both harmonious and punishing/harming: close, yet prone to hurting each other through strictness."); }
    if (yr.code === "lucxung") { push(C, `Địa chi tuổi xung nhau, ${yr.vi}: tính cách và nhịp sống đối lập, dễ va chạm trực diện.`, `Year branches clash, ${yr.en}: opposing temperaments and rhythms, with head-on collisions likely.`); push(Ad, "Khi nóng giận hãy tạm dừng ít nhất vài giờ trước khi bàn tiếp; giữ khoảng không gian riêng đều đặn.", "When tempers rise, pause for a few hours before continuing; keep regular private space."); }
    if (yr.code === "luchai") { push(C, `Địa chi tuổi ở thế lục hại, ${yr.vi}: hiểu lầm và nghi ngại ngầm dễ tích tụ.`, `Year branches are in six-harm, ${yr.en}: quiet misunderstandings and doubts accumulate.`); push(Ad, "Đừng để hiểu lầm nhỏ qua đêm; hỏi thẳng và xác nhận ý nhau thay vì suy đoán.", "Do not let small misunderstandings sit overnight; ask directly and confirm intent rather than guess."); }
    if (yr.code === "tuonghinh") { push(C, `Địa chi tuổi tương hình, ${yr.vi}: dễ cứng nhắc, thiếu nhường nhịn hoặc làm đau nhau vô tình.`, `Year branches are in mutual punishment, ${yr.en}: rigidity, little give-and-take, accidental hurts.`); push(Ad, "Hạn chế đòi hỏi quá mức; tập nói lời cảm ơn và xin lỗi sớm.", "Limit over-demanding; practise thanking and apologising early."); }
    if (yr.tags.includes("tuhinh")) push(C, "Cùng chi tự hình: mỗi người dễ tự gây áp lực cho mình, nên cần nhắc nhau thư giãn.", "A shared self-punishment branch: each tends to pressure themselves, so remind each other to relax.");
    if (yr.code === "same" || yr.code === "tamhoi") push(S, "Gần gũi về nhịp sống và quan điểm nhờ cùng nhóm địa chi.", "Closeness in rhythm and outlook thanks to the shared branch group.");
    if (mK === "good") push(S, `Cung Mệnh hai người tương hỗ, ${mh.vi}: dễ đồng điệu về cách nhìn đời.`, `Life palaces support each other, ${mh.en}: outlooks tend to harmonise.`);
    if (mK === "mixed") push(S, `Cung Mệnh hai người nhìn chung thuận, ${mh.vi}.`, `Life palaces are broadly supportive, ${mh.en}.`);
    if (mh.code === "lucxung") { push(C, `Cung Mệnh xung chiếu, ${mh.vi}: mỗi người nhìn đời theo một hướng đối lập.`, `Life palaces oppose each other, ${mh.en}: each sees life from the opposite side.`); push(Ad, "Hãy xem khác biệt là góc nhìn bổ sung: trước khi phản bác, thử diễn đạt lại ý của đối phương.", "Treat differences as complementary angles: before objecting, restate the other's point."); }
    else if (mK === "bad") { push(C, `Cung Mệnh ở thế bất thuận, ${mh.vi}: dễ lệch nhịp trong cách nghĩ và quyết định.`, `Life palaces are in an unfavourable position, ${mh.en}: thinking and decision rhythms drift apart.`); }
    mergeIn(S, roleS); mergeIn(C, roleC); mergeIn(Ad, roleAd);
    if (stylesKey) {
      if (stylesKey === "cuong|cuong") { push(C, "Cả hai cùng mạnh mẽ nên dễ tranh quyền quyết định.", "Both are assertive, so contests over who decides are likely."); push(Ad, "Chia rõ ai quyết định mảng nào và luân phiên vai dẫn dắt.", "Define who decides what and take turns leading."); }
      if (stylesKey === "nhu|nhu") { push(C, "Cả hai cùng ngại va chạm nên dễ né tránh vấn đề khó và trì hoãn quyết định.", "Both avoid friction, so hard issues and decisions get postponed."); push(Ad, "Đặt lịch cố định để bàn các chuyện khó, tránh để dồn lại.", "Set a fixed slot to discuss hard matters instead of letting them pile up."); }
      if (stylesKey === "tri|tri") { push(C, "Cả hai cùng thiên về lý trí và lời nói nên dễ tranh luận để thắng lý.", "Both live in logic and words, so debating to win is a risk."); push(Ad, "Khi tranh luận, ưu tiên hiểu nhau trước, kết luận sau; tránh biến mọi chuyện thành cuộc cãi lý.", "In debates, understand first and conclude later; do not turn everything into an argument."); }
      if (stylesKey === "cuong|nhu") push(S, "Một bên chủ động, một bên mềm mỏng: nếu biết lắng nghe và dám nói ra, đây là sự bổ sung tốt.", "One assertive and one gentle: if the first listens and the second speaks up, this is a good complement.");
      if (stylesKey === "cuong|thuc") push(S, "Bên chủ động đề ra hướng đi, bên thực tế giữ nền móng: phối hợp tốt khi hai bên tôn trọng vai trò nhau.", "An assertive direction-setter paired with a practical anchor: strong when each respects the other's role.");
      if (stylesKey === "thuc|tri") push(S, "Thực tế kết hợp phân tích: kế hoạch thường chặt chẽ và khả thi.", "Practicality plus analysis: plans tend to be thorough and workable.");
      if (stylesKey === "nhu|thuc") push(S, "Sự ấm áp kết hợp với thực tế mang lại cảm giác vừa dễ chịu vừa ổn định.", "Warmth plus practicality gives a feeling that is both comfortable and stable.");
      if (stylesKey === "nhu|tri") push(S, "Cảm xúc và lý trí bổ sung nhau nếu mỗi bên biết lắng nghe góc nhìn của bên kia.", "Feeling and logic complement each other when each listens to the other's view.");
      if (stylesKey === "thuc|thuc") push(S, "Cả hai cùng thực tế và đáng tin, ít bất ngờ, quan hệ ổn định.", "Both practical and dependable, with few surprises and a stable bond.");
      if (stylesKey === "cuong|tri") push(S, "Một bên hành động, một bên phân tích: nếu cân bằng được thì vừa nhanh vừa chắc.", "One acts, one analyses: balanced, it is both fast and sound.");
    }
    [a, b].forEach((p) => {
      if (p.tr) push(S, `${p.name} mang chủ tinh ${p.lead}: ${p.tr.vi}.`, `${p.name} carries the lead star ${stD(p.lead)}: ${p.tr.en}.`);
    });
    [a, b].forEach((p) => {
      if (p.tr) push(C, `Điểm dễ vướng ở ${p.name} (chủ tinh ${p.lead}): ${p.tr.wvi}.`, `A tender spot for ${p.name} (lead star ${stD(p.lead)}): ${p.tr.wen}.`);
    });
    push(Ad, "Mỗi tuần dành một khoảng ngắn để nói về điều đang hài lòng và điều còn băn khoăn trong mối quan hệ.", "Each week take a short slot to share what is working and what is bothering you in the relationship.");
    push(Ad, "Ghi nhận những điều nhỏ nhặt mà đối phương làm tốt, vì lá số chỉ cho xu hướng còn sự trân trọng là thứ hai người tự tạo.", "Acknowledge the small things the other does well; the chart shows tendencies, appreciation is what you build yourselves.");
    push(C, "Giao tiếp thiếu rõ ràng khiến mỗi bên tự suy đoán ý đối phương.", "Unclear communication leads each side to guess at the other's intentions.");
    push(S, "Cả hai đều có điểm mạnh riêng để bổ sung nhau khi biết phân vai hợp lý.", "Each has distinct strengths that complement the other when roles are split sensibly.");

    const strengths = S.slice(0, 5);
    const cautions = C.slice(0, 5);
    const advice = Ad.slice(0, 6);
    sections.push({ icon: "✅", title: T("Điểm mạnh", "Strengths"), tone: "jade", bullets: strengths });
    sections.push({ icon: "⚠️", title: T("Thử thách", "Challenges"), tone: "vermilion", bullets: cautions });
    sections.push({ icon: "💡", title: T("Lời khuyên thực tế", "Practical advice"), tone: "gold", bullets: advice });

    return {
      sections,
      strengths,
      cautions,
      advice,
      closing: T("Đây là luận giải Tử Vi theo truyền thống, chỉ mang tính tham khảo và giải trí; chất lượng mối quan hệ do hai người cùng vun đắp.", "This is a traditional Purple Star Astrology interpretation for reference and entertainment only; the quality of a relationship is built by the people in it."),
    };
  }

  function analyzeRelationships(entries, lang) {
    if (!Array.isArray(entries) || entries.length < 2) return null;
    const isEn = lang === "en";
    const T = (v, e) => (isEn ? e : v);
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

        const kind = pairKindOf(A.person.relation, B.person.relation);
        const isRival = kind === "rival";
        const pal = (E, n) => findPalaceByName(E.chart, n);
        let roleScoreAdj = 0;
        let mainEntry = null, rivalEntry = null, parentE = null, childE = null;
        const cs = (x, y) => compareChi(x.idx, y.idx).score;

        if (kind === "rival") {
          rivalEntry = A.person.relation === "rival" ? A : B;
          mainEntry = rivalEntry === A ? B : A;
          const mQuan = summarizePalaceTone(mainEntry.chart, pal(mainEntry, "QUAN LỘC"));
          const rQuan = summarizePalaceTone(rivalEntry.chart, pal(rivalEntry, "QUAN LỘC"));
          roleScoreAdj = (mQuan.power - rQuan.power) * 4;
        } else if (kind === "romantic") {
          roleScoreAdj = (cs(pal(A, "PHU THÊ"), pal(B, "MỆNH")) + cs(pal(B, "PHU THÊ"), pal(A, "MỆNH"))) * 0.4;
        } else if (kind === "family") {
          const aUp = levelOf(A.person.relation) > levelOf(B.person.relation);
          parentE = aUp ? A : B;
          childE = aUp ? B : A;
          roleScoreAdj = (cs(pal(parentE, "TỬ TỨC"), pal(childE, "MỆNH")) + cs(pal(childE, "PHỤ MẪU"), pal(parentE, "MỆNH"))) * 0.35;
        } else if (kind === "partner") {
          roleScoreAdj = (cs(pal(A, "TÀI BẠCH"), pal(B, "QUAN LỘC")) + cs(pal(B, "TÀI BẠCH"), pal(A, "QUAN LỘC"))) * 0.3;
        } else if (kind === "sibling") {
          roleScoreAdj = (cs(pal(A, "HUYNH ĐỆ"), pal(B, "MỆNH")) + cs(pal(B, "HUYNH ĐỆ"), pal(A, "MỆNH"))) * 0.3;
        } else {
          roleScoreAdj = (cs(pal(A, "MỆNH"), B.chart.palaces[B.chart.thanIdx]) + cs(pal(B, "MỆNH"), A.chart.palaces[A.chart.thanIdx])) * 0.25;
        }

        const rawScore = 66 + elRel.score + chiYearRel.score * 0.55 + chiMenhRel.score * 0.45 + roleScoreAdj;
        const score = Math.max(30, Math.min(97, Math.round(rawScore)));
        const tone = isRival
          ? (score >= 70 ? "jade" : score >= 52 ? "gold" : "vermilion")
          : (score >= 76 ? "jade" : score >= 56 ? "gold" : "vermilion");
        const verdict = isRival
          ? (score >= 70 ? (isEn ? "FAVORABLE EDGE" : "THẾ CHỦ ĐỘNG") : score >= 52 ? (isEn ? "EVEN MATCH" : "NGANG TÀI NGANG SỨC") : (isEn ? "FORMIDABLE RIVAL" : "ĐỐI THỦ ĐÁNG GỜM"))
          : (score >= 76 ? (isEn ? "HIGH HARMONY" : "RẤT HÒA HỢP") : score >= 56 ? (isEn ? "COMPLEMENTARY" : "BỔ TRỢ ỔN") : (isEn ? "NEEDS PATIENCE" : "CẦN DUNG HÒA"));

        const reading = buildPairReading({ A, B, kind, elRel, yr: chiYearRel, mh: chiMenhRel, roleAdj: roleScoreAdj, score, raw: rawScore, verdict, tone, mainEntry, rivalEntry, parentE, childE }, isEn);
        const overviewSec = reading.sections[0];
        const roleSec = reading.sections[4];
        const roleInsight = (roleSec && roleSec.body) || overviewSec.body;

        pairs.push({
          a: A.person,
          b: B.person,
          kind,
          roleALabel: isEn ? `${rA.icon} ${rA.en}` : `${rA.icon} ${rA.vi}`,
          roleBLabel: isEn ? `${rB.icon} ${rB.en}` : `${rB.icon} ${rB.vi}`,
          score,
          tone,
          verdict,
          napAmRel: isEn ? elRel.en : elRel.vi,
          chiRel: isEn ? chiYearRel.en : chiYearRel.vi,
          menhChiRel: isEn ? chiMenhRel.en : chiMenhRel.vi,
          elCode: elRel.code,
          chiYearCode: chiYearRel.code,
          chiYearTags: chiYearRel.tags,
          chiMenhCode: chiMenhRel.code,
          breakdown: { base: 66, element: elRel.score, yearChi: chiYearRel.score * 0.55, menhChi: chiMenhRel.score * 0.45, role: roleScoreAdj, raw: rawScore },
          roleInsight,
          strengths: reading.strengths[0] || "",
          cautions: reading.cautions[0] || "",
          advice: reading.advice[0] || "",
          sections: reading.sections,
          closing: reading.closing,
        });
      }
    }

    pairs.sort((x, y) => y.score - x.score);

    // Group dynamic synthesis when 3+ people selected
    let groupSummary = null;
    if (entries.length >= 3) {
      const counts = { Kim: 0, "Mộc": 0, "Thủy": 0, "Hỏa": 0, "Thổ": 0 };
      const byHanh = { Kim: [], "Mộc": [], "Thủy": [], "Hỏa": [], "Thổ": [] };
      entries.forEach((e) => { counts[e.chart.napAm.hanh] = (counts[e.chart.napAm.hanh] || 0) + 1; byHanh[e.chart.napAm.hanh].push(e.person.name); });
      const missing = Object.keys(counts).filter((k) => counts[k] === 0);
      const maxCount = Math.max(...Object.values(counts));
      const dominantList = Object.keys(counts).filter((k) => counts[k] === maxCount);
      const dominant = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
      const hn = (k) => (isEn ? HANH_EN[k] : k);

      // Bridge person = highest average harmony across everyone else
      const avgScores = entries.map((e) => {
        const myPairs = pairs.filter((p) => p.a.id === e.person.id || p.b.id === e.person.id);
        const avg = myPairs.reduce((acc, p) => acc + p.score, 0) / Math.max(1, myPairs.length);
        const good = myPairs.filter((p) => p.tone === "jade").length;
        return { person: e.person, avg: Math.round(avg), good, total: myPairs.length };
      }).sort((a, b) => b.avg - a.avg);

      const bestPair = pairs[0];
      const tensionPair = pairs[pairs.length - 1];
      const avgGroup = Math.round(pairs.reduce((acc, p) => acc + p.score, 0) / pairs.length);
      const bridge = avgScores[0];
      const stretched = avgScores[avgScores.length - 1];

      // Generating / controlling links actually present among members' elements
      const links = [];
      Object.keys(SINH_MAP).forEach((k) => { if (counts[k] && counts[SINH_MAP[k]]) links.push({ type: "sinh", from: k, to: SINH_MAP[k] }); });
      Object.keys(KHAC_MAP).forEach((k) => { if (counts[k] && counts[KHAC_MAP[k]]) links.push({ type: "khac", from: k, to: KHAC_MAP[k] }); });
      const sinhLinks = links.filter((l) => l.type === "sinh");
      const khacLinks = links.filter((l) => l.type === "khac");
      const clashYear = pairs.filter((p) => p.chiYearCode === "lucxung" || p.chiYearTags.includes("luchai") || p.chiYearTags.includes("tuonghinh"));
      const harmonyYear = pairs.filter((p) => (p.chiYearCode === "luchop" || p.chiYearCode === "tamhop") );

      const sections = [];
      const elLine = Object.keys(counts).map((k) => `${hn(k)}: ${counts[k]}${counts[k] ? ` (${byHanh[k].join(", ")})` : ""}`);
      sections.push({
        icon: "⚖️",
        title: T("Cân bằng Ngũ Hành của nhóm", "Element balance of the group"),
        body: T(`Nhóm gồm ${entries.length} người, xét theo Nạp Âm năm sinh. Hành chiếm nhiều nhất là ${dominantList.join(", ")} (${maxCount} người)${missing.length ? `, còn thiếu hành ${missing.join(", ")}` : ", và đủ cả năm hành"}. ${sinhLinks.length ? `Các dòng tương sinh có mặt trong nhóm: ${sinhLinks.map((l) => `${l.from} sinh ${l.to}`).join(", ")}, giúp năng lượng có đường chuyển tiếp.` : "Nhóm chưa có dòng tương sinh liền kề nào, nên sự nâng đỡ phải đến từ nỗ lực chủ động."} ${khacLinks.length ? `Các cặp tương khắc có mặt: ${khacLinks.map((l) => `${l.from} khắc ${l.to}`).join(", ")}; đây là những điểm cần điều phối vì dễ phát sinh áp lực giữa các thành viên.` : ""}`,
          `The group has ${entries.length} people, judged by birth-year Nayin. The most represented element is ${dominantList.map(hn).join(", ")} (${maxCount} people)${missing.length ? `, while ${missing.map(hn).join(", ")} is missing` : ", and all five elements are present"}. ${sinhLinks.length ? `Generating links present: ${sinhLinks.map((l) => `${hn(l.from)} generates ${hn(l.to)}`).join(", ")}, giving energy a path to travel.` : "There are no adjacent generating links, so support has to come from deliberate effort."} ${khacLinks.length ? `Controlling links present: ${khacLinks.map((l) => `${hn(l.from)} controls ${hn(l.to)}`).join(", ")}; these are the spots to coordinate because pressure can arise between members.` : ""}`),
        bullets: elLine,
      });
      sections.push({
        icon: "🧩",
        title: T("Hành còn thiếu và ý nghĩa", "Missing elements and what they imply"),
        body: missing.length
          ? T(`Việc thiếu một hành không có nghĩa là xấu; nó cho biết nhóm có thể yếu ở phẩm chất mà hành đó đại diện, và cần bù đắp bằng thói quen, vai trò hoặc người ngoài nhóm.`, `A missing element is not bad in itself; it suggests the group may be weaker in the quality that element stands for and can compensate through habits, roles or outside people.`)
          : T(`Nhóm có đủ năm hành, nên các phẩm chất kỷ luật, phát triển, trí tuệ, nhiệt huyết và ổn định đều có người đại diện; điều quan trọng là để mỗi người được phát huy đúng sở trường.`, `The group has all five elements, so discipline, growth, intellect, enthusiasm and stability each have a representative; what matters is letting each person play to their strength.`),
        bullets: missing.map((k) => T(`Thiếu ${k}: nhóm có thể yếu về ${ELEMENT_NATURE[k][0]}. Cách bù: giao việc này cho một người ngoài nhóm hoặc xây thói quen chung hướng tới phẩm chất đó.`, `Missing ${hn(k)}: the group may be weaker in ${ELEMENT_NATURE[k][1]}. To compensate, delegate this to someone outside the group or build a shared habit toward it.`)).concat(
          dominantList.length === 1 && maxCount >= Math.ceil(entries.length / 2) + (entries.length > 3 ? 0 : 0) && maxCount > 1
            ? [T(`Hành ${dominantList[0]} chiếm ưu thế (${maxCount}/${entries.length}): nhóm đậm chất ${ELEMENT_NATURE[dominantList[0]][0]}, nhưng cũng dễ cùng chung điểm mù.`, `${hn(dominantList[0])} dominates (${maxCount}/${entries.length}): the group is strong in ${ELEMENT_NATURE[dominantList[0]][1]} but may share blind spots.`)] : []),
      });
      sections.push({
        icon: "🌉",
        title: T("Người cầu nối", "Bridge person"),
        body: T(`${bridge.person.name} là cầu nối tự nhiên của nhóm: hòa hợp trung bình với mọi người là ${bridge.avg}% và có ${bridge.good}/${bridge.total} cặp ở mức rất thuận. Người nên được quan tâm thêm là ${stretched.person.name} (hòa hợp trung bình ${stretched.avg}%), vì có thể dễ cảm thấy lệch nhịp với số đông.`,
          `${bridge.person.name} is the natural bridge of the group: an average resonance of ${bridge.avg}% with everyone and ${bridge.good}/${bridge.total} pairs at the very favourable level. ${stretched.person.name} (average ${stretched.avg}%) deserves extra attention, as they may feel out of step with the rest.`),
      });
      sections.push({
        icon: "🔗",
        title: T("Cặp mạnh nhất và cặp cần dung hòa", "Strongest pair and the pair needing care"),
        bullets: [
          T(`Hòa hợp nhất: ${bestPair.a.name} ↔ ${bestPair.b.name} (${bestPair.score}%, ${bestPair.verdict}).`, `Strongest bond: ${bestPair.a.name} ↔ ${bestPair.b.name} (${bestPair.score}%, ${bestPair.verdict}).`),
          T(`Cần dung hòa: ${tensionPair.a.name} ↔ ${tensionPair.b.name} (${tensionPair.score}%, ${tensionPair.verdict}).`, `Needs care: ${tensionPair.a.name} ↔ ${tensionPair.b.name} (${tensionPair.score}%, ${tensionPair.verdict}).`),
          clashYear.length
            ? T(`Cặp có địa chi tuổi xung/hại/hình: ${clashYear.map((p) => `${p.a.name} ↔ ${p.b.name}`).join("; ")}.`, `Pairs with clashing, harming or punishing year branches: ${clashYear.map((p) => `${p.a.name} ↔ ${p.b.name}`).join("; ")}.`)
            : T("Không có cặp nào có địa chi tuổi xung, hại hay hình.", "No pair has clashing, harming or punishing year branches."),
          harmonyYear.length
            ? T(`Cặp có địa chi tuổi hợp (tam hợp/lục hợp): ${harmonyYear.map((p) => `${p.a.name} ↔ ${p.b.name}`).join("; ")}.`, `Pairs with harmonious year branches (trine/six-harmony): ${harmonyYear.map((p) => `${p.a.name} ↔ ${p.b.name}`).join("; ")}.`)
            : T("Chưa có cặp nào tam hợp hoặc lục hợp về địa chi tuổi.", "No pair is in trine or six-harmony by year branch."),
        ],
      });
      const adv = [];
      adv.push(T(`Giao cho ${bridge.person.name} vai trò điều phối, nhưng đừng để một người gánh hết việc kết nối.`, `Give ${bridge.person.name} the coordinating role, but do not let one person carry all the connecting.`));
      if (missing.length) adv.push(T(`Bù hành thiếu (${missing.join(", ")}) bằng cách gán vai trò hoặc thói quen chung, ví dụ ${missing.map((k) => `${k}: ${ELEMENT_NATURE[k][0].split(",")[0]}`).join("; ")}.`, `Cover the missing ${missing.map(hn).join(", ")} through roles or shared habits, e.g. ${missing.map((k) => `${hn(k)}: ${ELEMENT_NATURE[k][1].split(",")[0]}`).join("; ")}.`));
      adv.push(T(`Với cặp ${tensionPair.a.name} – ${tensionPair.b.name}, nên có người trung gian hoặc quy tắc trao đổi rõ ràng để tránh căng thẳng lan ra cả nhóm.`, `For ${tensionPair.a.name} and ${tensionPair.b.name}, use a mediator or clear communication rules so tension does not spread to the group.`));
      if (khacLinks.length) adv.push(T(`Ở các cặp tương khắc, bên có hành khắc nên nói nhẹ, bên bị khắc nên nói rõ giới hạn.`, `In controlling pairs, the controlling side should speak softly and the controlled side should state limits clearly.`));
      adv.push(T(`Tổ chức một hoạt động chung định kỳ (bữa ăn, chuyến đi ngắn) để các cặp ít gặp nhau có cơ hội kết nối.`, `Hold a regular shared activity (a meal, a short trip) so pairs who meet less often can reconnect.`));
      sections.push({ icon: "💡", title: T("Lời khuyên thực tế cho nhóm", "Practical advice for the group"), tone: "gold", bullets: adv });

      groupSummary = {
        avgScore: avgGroup,
        counts,
        dominantLabel: isEn ? HANH_EN[dominant] : dominant,
        missingLabels: missing.map((k) => (isEn ? HANH_EN[k] : k)),
        bridgePerson: bridge,
        bestPair,
        tensionPair,
        sections,
        closing: T("Đây là luận giải Tử Vi theo truyền thống, chỉ mang tính tham khảo và giải trí.", "This is a traditional Purple Star Astrology interpretation for reference and entertainment only."),
        strategyText: isEn
          ? `${bridge.person.name} acts as the natural coordinator (${bridge.avg}% avg resonance). The group leans toward ${HANH_EN[dominant]}${missing.length ? `; consciously add habits or environments symbolizing ${missing.map((k) => HANH_EN[k]).join(", ")} for full balance.` : " — all five elements circulate cleanly!"}`
          : `${bridge.person.name} là cầu nối trung tâm tự nhiên của nhóm (hòa hợp TB ${bridge.avg}%). Nhóm vượng hành ${dominant}${missing.length ? `; nên bổ sung thêm thói quen, vai trò hoặc môi trường gắn với hành ${missing.join(", ")} để mạch tương sinh thông suốt.` : " — hội tụ đủ Ngũ Hành Kim Mộc Thủy Hỏa Thổ, khá cân bằng."}`,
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
            ? `Venus & Moon harmonics boost warmth today (${TV_EN.yearCanChi(dayCanIdx, dayChiIdx)}). Great day for heartfelt talks, dates, and repairing small gaps.`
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
      score >= 72 ? "Make 1 bold outreach, proposal, or pitch during your peak Auspicious Hour window." : "Finish 1 high-priority task cleanly before afternoon fatigue sets in.",
      loveScore >= 68 ? "Schedule genuine 1-on-1 quality conversation with your partner, family, or close friend." : "Use calm, appreciative phrasing in messages—it unlocks cooperation fast.",
      `Wear or accent with ${ctxObj.color.en} (${ctxObj.color.enTip}) to harmonize today's ${HANH_EN[dayHanh] || dayHanh} energy.`,
      "Spend 15 quiet minutes tonight resetting your top 3 priorities for tomorrow.",
    ] : [
      score >= 72 ? "Chủ động chốt 1 cuộc hẹn quan trọng, gửi đề xuất hoặc ký kết trong khung giờ Hoàng Đạo." : "Hoàn thành dứt điểm 1 đầu việc cốt lõi còn dang dở trước khi hết giờ chiều.",
      loveScore >= 68 ? "Dành thời gian trò chuyện ấm áp với người thương / gia đình để tăng kết nối và nhận tin vui." : "Giữ giọng điệu mềm mỏng, nhắn tin rõ ý để tránh hiểu lầm trong giao tiếp.",
      `Ưu tiên trang phục hoặc phụ kiện tông ${ctxObj.color.name} (${ctxObj.color.tip}) để cân bằng hành ${dayHanh}.`,
      "Dành 15 phút buổi tối rà lại ngân sách và sắp xếp gọn 3 ưu tiên cho ngày mai.",
    ];

    const donts = isEn ? [
      "Avoid arguing or making emotional ultimatums during Inauspicious Hour low-energy windows.",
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
        branch: isEn ? CHI_EN[hw.idx] : hw.branch,
        isGood,
        isGolden,
        badge: isGolden
          ? (isEn ? "★ GOLDEN HOUR" : "★ ĐẠI CÁT")
          : (isGood ? (isEn ? "Auspicious Hour" : "Hoàng Đạo") : (isEn ? "Inauspicious Hour • Caution" : "Hắc Đạo • Nên né")),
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
        canChi: isEn ? TV_EN.yearCanChi(fCanIdx, fChiIdx) : `${CAN[fCanIdx]} ${CHI[fChiIdx]}`,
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

  const api = {
    TV_EN,
    OCCUPATIONS,
    getOccupationMeta,
    evaluateOccupationFit,
    RELATIONS,
    getRelationMeta,
    computeEnhancedChart,
    buildPalaceReading,
    buildDetailedReading,
    buildLifetimeReading,
    analyzeRelationships,
    buildDailyViaExtended,
  };
  global.SkyTuViEngine = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
