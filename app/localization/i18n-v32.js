(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyI18nV32 = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STRINGS = {
    vi: {
      accountSectionHeading: "Tài khoản & Gói thành viên",
      uiComplexityLabel: "Mức hiển thị giao diện",
      uiComplexityDesc: "Cơ bản giữ màn hình gọn nhẹ; Nâng cao mở toàn bộ nút chia sẻ, thuyết trình & công cụ chuyên gia.",
      uiModeBasic: "Cơ bản (Gọn)",
      uiModeAdvanced: "Nâng cao (Đầy đủ)",
      modeAstroDesc: "Bầu trời thực, phổ điện từ, tương đối hẹp & thấu kính lỗ đen chuẩn IAU.",
      modeEasternDesc: "Ngắm bầu trời đêm, Điểm Vía & Lá Số Tử Vi truyền thống lưu cục bộ.",
      modeCeilingDesc: "Phóng to vòm sao tối giản phục vụ chiếu trần trong phòng tối.",
      nightVisOn: "🔴 Đèn Đỏ Đêm: BẬT",
      nightVisOff: "🔴 Đèn Đỏ Đêm: TẮT",
      labTitle: "Phòng Thí Nghiệm Vật Lý",
      labTabSpectrum: "Đa Phổ",
      labTabRelativity: "Tương Đối",
      labTabBh: "Hố Đen",
      labTabMedia: "Âm / Xuất",
      relOn: "Quang học Tương đối: BẬT",
      relOff: "Quang học Tương đối: TẮT",
      relVis: "Ánh sáng thấy (Mắt người)",
      relBol: "Toàn phổ (Mọi bước sóng)",
      relRocket1g: "Tên lửa 1g",
      relRocket1gOn: "Tên lửa 1g: BẬT",
      bhOpenOrbit: "🕳 Soi Lỗ Đen Sgr A*",
      inspectEquations: "∑ Xem Công Thức",
      specReset: "↺ Về Ánh Sáng Thấy",
      audAmbientOn: "🌌 Nhạc Nền: BẬT",
      audAmbientOff: "🌌 Nhạc Nền: TẮT",
      audCrab: "🦀 Crab 30,2 Hz",
      audMsp: "⚡ MSP 716 Hz",
      audGw: "〰 Sóng Hấp Dẫn",
      audMute: "Tắt âm",
      expPngClean: "📸 Xuất Ảnh 4K (Sạch)",
      expPngWatermark: "📸 Xuất Ảnh 4K (Có dấu)",
      expClip: "🎬 Quay Clip 1080p (10 giây)",
      expClipLocked: "🎬 Clip 1080p 🔒",
      presOn: "🎓 Thuyết trình: BẬT",
      presOff: "🎓 Chế độ Thuyết trình",
      sharePreset: "🔗 Chia sẻ Góc Nhìn",
      subtabAccount: "Tài khoản & Cài đặt",
      subtabNatal: "Hồ sơ bản mệnh",
      natalPrivacyBadge: "Lưu cục bộ • Riêng tư",
      natalPrivacyTitle: "Hồ sơ bản mệnh (Tách biệt Tài khoản)",
      natalPrivacyBody: "Thông tin ngày giờ sinh chỉ lưu trên thiết bị để tính Vía Hôm Nay & Lá Số Tử Vi — không đồng bộ lên tài khoản Google.",
      labSnapPeek: "Thu gọn",
      labSnapHalf: "Vừa màn hình",
      labSnapFull: "Mở rộng",
      labLaunchCockpit: "🚀 Bay Cockpit 3D (Tương Đối Tính)",
      labDragHint: "Kéo thanh này để thu gọn hoặc mở rộng Phòng Thí Nghiệm",
      navNatal: "Hồ Sơ",
      navSettings: "Cài Đặt",
    },
    en: {
      accountSectionHeading: "Account & Membership",
      uiComplexityLabel: "Interface Complexity",
      uiComplexityDesc: "Basic keeps controls uncluttered; Advanced reveals educator sharing, lecture mode & full controls.",
      uiModeBasic: "Basic (Clean)",
      uiModeAdvanced: "Advanced (Full)",
      modeAstroDesc: "IAU star catalog, multi-wavelength sky, special relativity & black hole optics.",
      modeEasternDesc: "Night sky stargazing with local Daily Vibe & traditional cultural charts.",
      modeCeilingDesc: "Minimalist high-contrast dome optimized for darkened ceiling projection.",
      nightVisOn: "🔴 Night Vision: ON",
      nightVisOff: "🔴 Night Vision: OFF",
      labTitle: "Physics Lab Dock",
      labTabSpectrum: "Spectrum",
      labTabRelativity: "Relativity",
      labTabBh: "Black Hole",
      labTabMedia: "Audio/Export",
      relOn: "Relativity Optics: ON",
      relOff: "Relativity Optics: OFF",
      relVis: "Visible Band (Eye)",
      relBol: "Bolometric (All)",
      relRocket1g: "1g Rocket",
      relRocket1gOn: "1g Rocket: ON",
      bhOpenOrbit: "🕳 Orbit Sgr A* Lens",
      inspectEquations: "∑ Inspect Equations",
      specReset: "↺ Visible Sky",
      audAmbientOn: "🌌 Ambient Pad: ON",
      audAmbientOff: "🌌 Ambient Pad: OFF",
      audCrab: "🦀 Crab 30.2Hz",
      audMsp: "⚡ MSP 716Hz",
      audGw: "〰 GW Chirp",
      audMute: "Mute Physics",
      expPngClean: "📸 Export 4K PNG (Clean)",
      expPngWatermark: "📸 Export 4K PNG (Watermark)",
      expClip: "🎬 Record 1080p Clip (10s)",
      expClipLocked: "🎬 Clip 1080p 🔒",
      presOn: "🎓 Presentation: ON",
      presOff: "🎓 Lecture Presentation",
      sharePreset: "🔗 Share View Preset Link",
      subtabAccount: "Account & Settings",
      subtabNatal: "Natal Profile",
      natalPrivacyBadge: "Local Only • Private",
      natalPrivacyTitle: "Natal Profile (Separate from Account)",
      natalPrivacyBody: "Birth details stay strictly on this device for Daily Vibe & Purple Star charts — never uploaded to your Google Account.",
      labSnapPeek: "Collapse",
      labSnapHalf: "Half View",
      labSnapFull: "Expand",
      labLaunchCockpit: "🚀 Launch Cockpit 3D (Relativity)",
      labDragHint: "Drag handle to collapse or expand Physics Lab",
      navNatal: "Natal",
      navSettings: "Settings",
    },
  };

  function t(key, lang) {
    const dict = lang === "en" ? STRINGS.en : STRINGS.vi;
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    return STRINGS.en[key] || STRINGS.vi[key] || key;
  }

  function listKeys() {
    return Object.keys(STRINGS.vi);
  }

  return {
    STRINGS,
    t,
    listKeys,
  };
});
