(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyPhysicsLabUI = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const STORAGE_KEY = "skyward_lab_level";
  const LEVELS = ["basic", "advanced", "deep"];

  const LEVEL_META = {
    basic: {
      vi: "Cơ bản",
      en: "Basic",
      badgeVi: "Trực quan • Cơ bản",
      badgeEn: "Intuitive • Basic",
    },
    advanced: {
      vi: "Nâng cao",
      en: "Advanced",
      badgeVi: "Định lượng • Nâng cao",
      badgeEn: "Quantitative • Advanced",
    },
    deep: {
      vi: "Chuyên sâu",
      en: "Deep",
      badgeVi: "Phương trình • Chuyên sâu",
      badgeEn: "Formalism • Deep",
    },
  };

  const EXPERIMENTS = [
    {
      id: "spec-ir",
      proOnly: false,
      titleVi: "1. Phổ Hồng ngoại — Xuyên mây bụi tinh vân",
      titleEn: "1. Infrared Sky — Peering Through Cosmic Dust",
      goalVi: "Quan sát sao nguội & vùng hình thành sao trong dải hồng ngoại (~0.5 eV).",
      goalEn: "Inspect cool stars & star-forming clouds in the infrared band (~0.5 eV).",
      apply: { tab: "spectrum", specOn: true, specLogEv: -0.3 },
    },
    {
      id: "spec-xray",
      proOnly: true,
      titleVi: "2. Phổ Tia X — Đĩa bồi tụ & Sao neutron",
      titleEn: "2. X-Ray Sky — Accretion Disks & Remnants",
      goalVi: "Chuyển kính sang 3.2 keV để thấy khí siêu nóng quanh vật thể đặc.",
      goalEn: "Tune to 3.2 keV X-rays to highlight multi-million-kelvin compact plasma.",
      apply: { tab: "spectrum", specOn: true, specLogEv: 3.5 },
    },
    {
      id: "rel-moderate",
      proOnly: false,
      titleVi: "3. Bay 0.60c — Giãn nở thời gian & Quang sai",
      titleEn: "3. Flight at 0.60c — Time Dilation & Aberration",
      goalVi: "Tăng tốc lên β = 0.60 (γ = 1.25): sao dồn về phía mũi tàu và đồng hồ chậm lại.",
      goalEn: "Accelerate to β = 0.60 (γ = 1.25): forward aberration compresses the starfield.",
      apply: { tab: "relativity", relOn: true, relBeta: 0.6, relVisibleOnly: true, rel1gRocket: false },
    },
    {
      id: "rel-beaming",
      proOnly: true,
      titleVi: "4. Phóng bức xạ 0.99c — Dịch lam cực hạn",
      titleEn: "4. Relativistic Beaming at 0.99c — Extreme Blueshift",
      goalVi: "Ở 0.99c (γ ≈ 7.09), mắt người thấy sao phía trước dịch sang UV và mờ đi theo V(λ).",
      goalEn: "At 0.99c (γ ≈ 7.09), forward stars shift into UV so visible eye response dims.",
      apply: { tab: "relativity", relOn: true, relBeta: 0.99, relVisibleOnly: true, rel1gRocket: false },
    },
    {
      id: "bh-sgra",
      proOnly: false,
      titleVi: "5. Lỗ đen Sgr A* — Vành photon & Bóng đen",
      titleEn: "5. Sgr A* Black Hole — Photon Sphere & Shadow",
      goalVi: "Kiểm tra bán kính Schwarzschild, r_ph = 1.5 R_s và bán kính bóng b_c ≈ 2.598 R_s.",
      goalEn: "Examine Schwarzschild radius, r_ph = 1.5 R_s, and critical shadow b_c ≈ 2.598 R_s.",
      apply: { tab: "bh", bhMassSolar: 4.3e6 },
    },
    {
      id: "audio-crab",
      proOnly: false,
      titleVi: "6. Âm thanh Vật lý — Xung Crab Pulsar 30.2 Hz",
      titleEn: "6. Physics Sonification — Crab Pulsar 30.2 Hz",
      goalVi: "Nghe nhịp quay 30.2 vòng/giây của sao neutron trẻ trong Tinh vân Con Cua.",
      goalEn: "Hear the 30.2 Hz rotation pulse of the Crab Nebula neutron star.",
      apply: { tab: "media", audioMode: "crab" },
    },
  ];

  function normalizeLevel(lvl) {
    return LEVELS.indexOf(lvl) !== -1 ? lvl : "basic";
  }

  function getLevel() {
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        return normalizeLevel(localStorage.getItem(STORAGE_KEY));
      }
    } catch (_) {}
    return "basic";
  }

  function setLevel(lvl) {
    const next = normalizeLevel(lvl);
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        localStorage.setItem(STORAGE_KEY, next);
      }
    } catch (_) {}
    return next;
  }

  function getLevelLabel(lvl, lang) {
    const meta = LEVEL_META[normalizeLevel(lvl)];
    return lang === "en" ? meta.en : meta.vi;
  }

  function fmtNum(v, digits) {
    if (typeof v !== "number" || !Number.isFinite(v)) return "--";
    if (Math.abs(v) >= 1e4 || (v !== 0 && Math.abs(v) < 1e-3)) return v.toExponential(2);
    return v.toFixed(digits == null ? 2 : digits);
  }

  function explainSpectrum(ctx, level, isEn) {
    const sp = ctx.spec || {};
    const band = sp.band || {};
    const name = isEn ? (band.nameEn || "Electromagnetic Spectrum") : (band.nameVi || "Phổ Điện Từ");
    const eLbl = sp.energyLabel || "2.2 eV";
    const wLbl = sp.wavelengthLabel || "550 nm";
    const fLbl = sp.freqLabel || "5.4e14 Hz";

    if (level === "basic") {
      return {
        title: isEn ? `Viewing Sky in ${name}` : `Đang quan sát ở dải ${name}`,
        summary: isEn
          ? `Space glows across invisible colors of light. By sliding photon energy (${eLbl}), your eyes act like a cosmic radio, infrared telescope (JWST), or X-ray observatory.`
          : `Vũ trụ phát sáng ở nhiều dải bước sóng mắt thường không thấy. Khi đổi mức năng lượng (${eLbl}), bạn đang nhìn bầu trời qua kính vô tuyến, hồng ngoại (JWST) hoặc tia X.`,
        observation: isEn
          ? `Current band wavelength: ${wLbl}. Cooler gas glows in radio/IR; million-degree plasma shines in X-rays.`
          : `Bước sóng hiện tại: ${wLbl}. Khí lạnh phát vô tuyến/hồng ngoại; plasma triệu độ rực sáng ở tia X.`,
        equationHint: "E = h·ν = h·c / λ",
      };
    }

    if (level === "advanced") {
      return {
        title: isEn ? `${name} Radiative Regime (${eLbl})` : `Chế độ Bức xạ ${name} (${eLbl})`,
        summary: isEn
          ? `Photon energy E = ${eLbl} (λ = ${wLbl}, ν = ${fLbl}) probes specific emission mechanisms mapped by ${band.survey || "multi-wavelength surveys"}.`
          : `Photon năng lượng E = ${eLbl} (λ = ${wLbl}, ν = ${fLbl}) phản ánh cơ chế bức xạ đặc trưng từ khảo sát ${band.survey || "đa bước sóng"}.`,
        observation: isEn
          ? `Wien displacement links thermal peaks to temperature (T ≈ 2.9×10⁶ nm·K / λ), while synchrotron & inverse-Compton radiation dominate non-thermal extremes.`
          : `Định luật dịch chuyển Wien gắn cực đại nhiệt với nhiệt độ (T ≈ 2,9×10⁶ nm·K / λ), còn synchrotron và tán xạ Compton ngược thống trị phổ phi nhiệt.`,
        equationHint: "λ_peak · T = 2.898 × 10⁻³ m·K",
      };
    }

    return {
      title: isEn ? `Multi-Band Transport: ${name}` : `Truyền bức xạ Đa phổ: ${name}`,
      summary: isEn
        ? `Spectral energy distribution spans 15 decades in log₁₀(E/eV). Optical depth τ_ν and dust extinction A_λ drop steeply from UV to NIR, unveiling Galactic plane extinction windows.`
        : `Phân bố năng lượng phổ trải dài 15 bậc log₁₀(E/eV). Độ dày quang học τ_ν và tắt dần bụi A_λ giảm mạnh từ UV sang cận hồng ngoại, mở ra lõi Ngân Hà.`,
      observation: isEn
        ? `Measured bin: E = ${eLbl}, ν = ${fLbl}, λ = ${wLbl}. Pair with ICRS↔Galactic transforms to align Galactic plane diffuse emission.`
        : `Thông số dải: E = ${eLbl}, ν = ${fLbl}, λ = ${wLbl}. Kết hợp phép biến đổi ICRS↔Thiên Hà để đối chiếu phát xạ đĩa Ngân Hà.`,
      equationHint: "I_ν(s) = I_ν(0)e^{-τ_ν} + ∫ S_ν e^{-τ'} dτ'",
    };
  }

  function explainRelativity(ctx, level, isEn) {
    const beta = typeof ctx.relBeta === "number" && Number.isFinite(ctx.relBeta) ? ctx.relBeta : 0;
    const fl = ctx.flight || {};
    const gamma = typeof fl.gamma === "number" && Number.isFinite(fl.gamma) ? fl.gamma : 1;
    const visOnly = ctx.relVisibleOnly !== false;
    const stationary = beta === 0;

    if (level === "basic") {
      return {
        title: stationary
          ? (isEn ? "Rest Frame (0c — Everyday Speed)" : "Hệ đứng yên (0c — Tốc độ thường ngày)")
          : (isEn ? `Relativistic Flight at ${fmtNum(beta, 3)}c` : `Chuyến bay Tương đối ở ${fmtNum(beta, 3)}c`),
        summary: stationary
          ? (isEn
            ? "At β = 0, your spacecraft sits still relative to background stars: star positions are undistorted and ship clocks tick synchronously with Earth."
            : "Tại β = 0, tàu đứng yên so với các vì sao: vị trí sao không bị dồn về mũi tàu và đồng hồ trên tàu chạy đúng bằng đồng hồ Trái Đất.")
          : (isEn
            ? `Moving at ${fmtNum(beta * 100, 1)}% light speed slows ship time by ${fmtNum(gamma, 2)}× and crowds starlight ahead like raindrops hitting a speeding car windshield.`
            : `Bay ở ${fmtNum(beta * 100, 1)}% tốc độ ánh sáng làm đồng hồ trên tàu chậm đi ${fmtNum(gamma, 2)} lần và dồn ánh sao về phía trước như hạt mưa tạt vào kính xe lao nhanh.`),
        observation: stationary
          ? (isEn ? "Drag the β slider above 0 to activate aberration and Doppler color shift." : "Kéo thanh tốc độ β > 0 để bật hiệu ứng quang sai và dịch màu Doppler.")
          : (ctx.rel1gRocket
            ? (isEn ? "1g constant acceleration reaches distant galaxies within a single human lifetime." : "Gia tốc không đổi 1g giúp phi hành gia tới thiên hà xa trong một đời người.")
            : (isEn ? "Ahead stars shift bluer in energy; trailing stars stretch redder and fainter." : "Sao phía trước dịch xanh năng lượng cao; sao phía sau dịch đỏ và mờ dần.")),
        equationHint: "γ = 1 / √(1 − β²)",
      };
    }

    if (level === "advanced") {
      return {
        title: isEn ? `Special Relativity Optics (β = ${fmtNum(beta, 4)}, γ = ${fmtNum(gamma, 3)})` : `Quang học Tương đối Hẹp (β = ${fmtNum(beta, 4)}, γ = ${fmtNum(gamma, 3)})`,
        summary: isEn
          ? (visOnly
            ? "Human Eye Mode folds a shifted blackbody Planck spectrum B_λ(δT) through the CIE photopic curve V(λ) and solid-angle aberration δ⁻², so at β ≥ 0.99 forward stars dim into UV."
            : "Bolometric Mode integrates all electromagnetic wavelengths cleanly, scaling specific intensity as I' = δ⁴ I and point-source flux as δ².")
          : (visOnly
            ? "Chế độ Mắt người tích phân phổ Planck dịch nhiệt độ B_λ(δT) qua đường cong nhạy sáng V(λ) và góc khối δ⁻²: ở β ≥ 0,99 sao trước mũi dịch sang UV nên mờ dần trong dải thấy."
            : "Chế độ Toàn phổ thu toàn bộ năng lượng điện từ: cường độ riêng tỉ lệ I' = δ⁴ I và thông lượng nguồn điểm tỉ lệ δ²."),
        observation: fl.stationary
          ? (isEn ? "Rest limit check: β = 0 ⇒ γ = 1, δ = 1, travel time = ∞ (stationary)." : "Kiểm tra giới hạn tĩnh: β = 0 ⇒ γ = 1, δ = 1, thời gian bay = ∞ (đứng yên).")
          : (isEn ? `Proper ship time τ shrinks by 1/γ relative to Earth coordinate time t.` : `Thời gian riêng trên tàu τ rút ngắn theo tỉ số 1/γ so với thời gian Trái Đất t.`),
        equationHint: visOnly ? "F'_vis ∝ δ⁻² ∫ V(λ) B_λ(δT) dλ" : "δ = [γ(1 − β cos θ)]⁻¹, I' = δ⁴ I",
      };
    }

    return {
      title: isEn ? `Lorentz Covariance & Aberration (β = ${fmtNum(beta, 4)})` : `Hiệp biến Lorentz & Quang sai (β = ${fmtNum(beta, 4)})`,
      summary: isEn
        ? "Null photon 4-momenta k^μ transform via Lorentz boost, preserving phase-space photon density I_ν/ν³. Cosine angle maps via cos θ' = (cos θ − β)/(1 − β cos θ) while spectral temperature scales T' = δ T."
        : "Vectơ 4-xung lượng photon k^μ biến đổi theo phép đẩy Lorentz, bảo toàn mật độ pha I_ν/ν³. Góc tới biến đổi theo cos θ' = (cos θ − β)/(1 − β cos θ) và nhiệt độ sắc biểu kiến T' = δ T.",
      observation: ctx.rel1gRocket
        ? (isEn
          ? "1g hyperbolic motion solves d = (c²/a)[cosh(aτ/2c) − 1]×2 for flip-and-burn relativistic trajectories."
          : "Chuyển động hyperbol 1g giải nghiệm d = 2(c²/a)[cosh(aτ/2c) − 1] cho quỹ đạo tăng tốc rồi hãm đối xứng.")
        : (isEn
          ? "Point sources pick up a net δ² relativistic flux factor from ΔE·Δt⁻¹·ΔΩ⁻¹ = δ·δ·δ⁻² = 1? Wait: ΔΩ' = δ⁻²ΔΩ amplifies flux F'_ν = δ³ I_ν dΩ'?! Numerically integrated flux F'_bol = ∫I'dΩ' scales as δ² for unresolved point stars (I'∝δ⁴, dΩ'∝δ⁻²)."
          : "Nguồn điểm chịu tổ hợp biến thiên cường độ riêng I' = δ⁴I và co hẹp góc khối dΩ' = δ⁻²dΩ, cho tổng thông lượng nhiệt hỏa kế F' = δ²F."),
      equationHint: "cos θ' = (cos θ − β)/(1 − β cos θ), dΩ' = δ⁻² dΩ",
    };
  }

  function explainBlackHole(ctx, level, isEn) {
    const hk = ctx.hawking || {};
    const m = typeof hk.massSolar === "number" ? hk.massSolar : (ctx.bhMassSolar || 4.3e6);
    const prim = Boolean(hk.exceedsGeometricOptics);

    if (level === "basic") {
      return {
        title: isEn ? `Black Hole Lab (${fmtNum(m, 2)} M☉)` : `Phòng thí nghiệm Lỗ đen (${fmtNum(m, 2)} M☉)`,
        summary: isEn
          ? "A black hole bends starlight into rings. Beyond the event horizon nothing escapes, while photons skimming 1.5× that radius loop around in an unstable glowing orbit."
          : "Lỗ đen uốn cong ánh sáng thành các vòng Einstein. Qua chân trời sự kiện không gì thoát ra được, còn ánh sáng sượt qua mức 1,5 lần bán kính đó sẽ bị cuốn vào quỹ đạo photon rực sáng.",
        observation: prim
          ? (isEn ? "This tiny primordial mass shrinks smaller than visible light waves, where quantum Hawking radiation becomes extreme." : "Khối lượng nguyên thủy này nhỏ hơn cả bước sóng ánh sáng thấy, nơi bức xạ lượng tử Hawking trở nên cực mạnh.")
          : (isEn ? "Because gravity bends passing rays inward, the dark shadow looks 2.6× wider than the event horizon itself." : "Nhờ thấu kính hấp dẫn bẻ cong tia sáng, bóng tối quan sát được rộng gấp 2,6 lần chân trời sự kiện thật."),
        equationHint: "R_s = 2GM / c²",
      };
    }

    if (level === "advanced") {
      return {
        title: isEn ? `Schwarzschild Lens & Hawking Scale (${fmtNum(m, 2)} M☉)` : `Thấu kính Schwarzschild & Bức xạ Hawking (${fmtNum(m, 2)} M☉)`,
        summary: isEn
          ? `Event horizon R_s = ${fmtNum(hk.rsMeters, 3)} m defines photon sphere r_ph = 1.5 R_s and critical shadow impact parameter b_c = (3√3/2) R_s ≈ 2.598 R_s.`
          : `Chân trời sự kiện R_s = ${fmtNum(hk.rsMeters, 3)} m quy định cầu photon r_ph = 1,5 R_s và tham số va chạm giới hạn của bóng b_c = (3√3/2) R_s ≈ 2,598 R_s.`,
        observation: isEn
          ? `Hawking temperature T_H = ${fmtNum(hk.hawkingTempK, 2)} K scales inversely with mass (λ_peak ≈ ${hk.peakWavelengthLabel || "--"}).`
          : `Nhiệt độ Hawking T_H = ${fmtNum(hk.hawkingTempK, 2)} K tỉ lệ nghịch khối lượng (λ_đỉnh ≈ ${hk.peakWavelengthLabel || "--"}).`,
        equationHint: "b_c = (3√3 / 2) R_s ≈ 2.598 R_s",
      };
    }

    return {
      title: isEn ? "Null Geodesics & QFT Horizon Thermodynamics" : "Trắc địa Null & Nhiệt động học Chân trời QFT",
      summary: isEn
        ? "Dimensionless radial geodesics obey d²u/dφ² + u = (3/2)u² with u = R_s / (2r), yielding the unstable circular photon ring at u = 1/3 (r = 1.5 R_s)."
        : "Phương trình trắc địa không-thời gian vô thứ nguyên cho tia sáng là d²u/dφ² + u = (3/2)u² với u = R_s / (2r), cho nghiệm vòng photon bất ổn định tại u = 1/3 (r = 1,5 R_s).",
      observation: prim
        ? (isEn
          ? "Warning: R_s < 400 nm violates geometric-optics ray tracing; diffraction & pair production govern wave propagation."
          : "Cảnh báo: R_s < 400 nm vượt giới hạn quang học hình học; nhiễu xạ sóng và sinh cặp lượng tử chi phối.")
        : (isEn
          ? "Astrophysical SMBHs (e.g. Sgr A*, M87*) sit in the geometric regime with negligible T_H far below 2.725 K CMB."
          : "Các lỗ đen siêu khối lượng (Sgr A*, M87*) nằm hoàn toàn trong miền quang học hình học với T_H thấp hơn rất nhiều so với nền CMB 2,725 K."),
      equationHint: "d²u/dφ² + u = (3/2) u²,  T_H = ℏc³ / (8π G M k_B)",
    };
  }

  function explainMedia(ctx, level, isEn) {
    const mode = (ctx.audioState && ctx.audioState.physicsMode) || "off";
    if (level === "basic") {
      return {
        title: isEn ? "Cosmic Sonification & Clean Lab Exports" : "Âm thanh Thiên văn & Xuất ảnh Khoa học",
        summary: isEn
          ? "Turn radio pulses from spinning neutron stars and colliding black hole ripples into audible frequencies, then save high-resolution snapshots of your experiment."
          : "Biến nhịp xung vô tuyến của sao neutron quay nhanh và sóng hấp dẫn từ hai hố đen va chạm thành âm thanh nghe được, đồng thời lưu ảnh độ phân giải cao.",
        observation: mode === "off"
          ? (isEn ? "Tap Crab 30.2Hz, MSP 716Hz, or GW Chirp to audition real astrophysical rhythms." : "Chọn Crab 30.2Hz, MSP 716Hz hoặc GW Chirp để nghe trực tiếp nhịp thiên văn.")
          : (isEn ? `Active physics audio stream: ${mode.toUpperCase()}.` : `Đang phát luồng âm vật lý: ${mode.toUpperCase()}.`),
        equationHint: "P = 1 / ν_rot",
      };
    }

    if (level === "advanced") {
      return {
        title: isEn ? "Pulsar Timing & Gravitational Chirp Waveforms" : "Xung Pulsar & Dạng sóng Chirp Hấp dẫn",
        summary: isEn
          ? "Crab (PSR B0531+21) pulses at 30.2 Hz (spin period ~33 ms), PSR J1748-2446ad spins at 716 Hz (fastest known millisecond pulsar), and binary mergers sweep upward in pitch & amplitude before ringdown."
          : "Crab (PSR B0531+21) phát xung 30,2 Hz (chu kỳ ~33 ms), PSR J1748-2446ad quay 716 Hz (nhanh nhất từng biết), còn hợp nhất hố đen quét tần số tăng vọt trước pha tắt dần ringdown.",
        observation: isEn
          ? "Exported 4K PNGs capture the exact physical state active on the WebGL canvas."
          : "Ảnh PNG 4K xuất trực tiếp đúng trạng thái vật lý hiện tại trên canvas WebGL.",
        equationHint: "dE/dt = −I Ω Ω̇",
      };
    }

    return {
      title: isEn ? "Chirp Mass Sweeping & Spin-Down Energetics" : "Khối lượng Chirp & Năng lượng Hãm quay",
      summary: isEn
        ? "Compact binary inspiral frequency rises monotonically as f(t) ∝ (t_c − t)^(−3/8) scaled by chirp mass ℳ_c = (m₁m₂)^(3/5)/(m₁+m₂)^(1/5), while pulsar braking torque radiates dipole luminosity."
        : "Tần số sóng hấp dẫn tăng theo f(t) ∝ (t_c − t)^(−3/8) phụ thuộc khối lượng chirp ℳ_c = (m₁m₂)^(3/5)/(m₁+m₂)^(1/5), trong khi mô-men hãm lưỡng cực bức xạ năng lượng pulsar.",
      observation: isEn
        ? "Preset share links serialize appMode, skyMode, β, log₁₀(E/eV), and locked target into reproducible URL fragments."
        : "Link Preset mã hóa đồng bộ chế độ bầu trời, β, log₁₀(E/eV) và mục tiêu khóa vào URL để tái lập thí nghiệm.",
      equationHint: "f(t) = (1/π) [5 / (256 τ)]^(3/8) (Gℳ_c/c³)^(−5/8)",
    };
  }

  function getExplanation(ctx, level, lang) {
    const lvl = normalizeLevel(level);
    const isEn = lang === "en";
    const safeCtx = ctx || {};
    const tab = safeCtx.tab || "spectrum";
    const meta = LEVEL_META[lvl];

    let core;
    if (tab === "relativity") core = explainRelativity(safeCtx, lvl, isEn);
    else if (tab === "bh") core = explainBlackHole(safeCtx, lvl, isEn);
    else if (tab === "media") core = explainMedia(safeCtx, lvl, isEn);
    else core = explainSpectrum(safeCtx, lvl, isEn);

    return {
      level: lvl,
      levelLabel: isEn ? meta.en : meta.vi,
      badge: isEn ? meta.badgeEn : meta.badgeVi,
      title: core.title,
      summary: core.summary,
      observation: core.observation,
      equationHint: core.equationHint,
    };
  }

  function getExperimentsForTier(canPro) {
    const pro = Boolean(canPro);
    return EXPERIMENTS.filter((exp) => pro || !exp.proOnly);
  }

  function getNextExperiment(ctx) {
    const safe = ctx || {};
    const isEn = safe.lang === "en";
    const list = getExperimentsForTier(safe.canPro);
    const curIdx = safe.currentId ? list.findIndex((item) => item.id === safe.currentId) : -1;
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % list.length : 0;
    const item = list[nextIdx];
    return {
      id: item.id,
      index: nextIdx + 1,
      total: list.length,
      title: isEn ? item.titleEn : item.titleVi,
      goal: isEn ? item.goalEn : item.goalVi,
      apply: Object.assign({}, item.apply),
    };
  }

  function getNatureBanner(kind, lang) {
    const isEn = lang === "en";
    if (kind === "eastern_tuvi") {
      return {
        badge: isEn ? "Cultural Heritage • Traditional" : "Di sản Văn hóa • Truyền thống",
        title: isEn
          ? "Zi Wei Dou Shu Chart (Local Cultural Practice)"
          : "Lá Số Tử Vi Đông Phương (Chiêm nghiệm Văn hóa)",
        body: isEn
          ? "Computed strictly on your device for cultural heritage and personal reflection. Separate from SkywardX's IAU-verified astrophysics & physics simulation engine."
          : "Tính toán hoàn toàn cục bộ trên thiết bị cho mục đích văn hóa & chiêm nghiệm cá nhân. Tách biệt độc lập với mô-đun Vật lý Thiên văn chuẩn IAU của SkywardX.",
      };
    }
    return {
      badge: isEn ? "Cultural Heritage • Reflection" : "Văn hóa Truyền thống • Chiêm nghiệm",
      title: isEn
        ? "Daily Vibe & Almanac (Traditional Cultural Lens)"
        : "Điểm Vía & Lịch Tiết Khí (Góc nhìn Văn hóa)",
      body: isEn
        ? "Folk tradition and daily mindfulness computed locally on your device — independent of physical star magnitudes, ephemeris, and astrophysics labs."
        : "Truyền thống dân gian tính cục bộ trên máy, độc lập hoàn toàn với số liệu quan trắc sao và mô phỏng Vật lý Thiên văn.",
    };
  }

  return {
    STORAGE_KEY,
    LEVELS,
    EXPERIMENTS,
    normalizeLevel,
    getLevel,
    setLevel,
    getLevelLabel,
    getExplanation,
    getExperimentsForTier,
    getNextExperiment,
    getNatureBanner,
  };
});
