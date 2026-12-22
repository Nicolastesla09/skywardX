/* ==========================================================================
   SkywardX v3.2 — Textbook KaTeX Equations UI Controller
   Strictly separates numeric physics state from static LaTeX templates.
   Universal module (window.SkyEquationsUI + Node module.exports for tests).
   ========================================================================== */
(function (global) {
  "use strict";

  function escHtml(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Numeric-only formatters for LaTeX interpolation: never emit non-numeric user strings.
  function texFixed(val, dp) {
    if (!Number.isFinite(val)) return "\\text{---}";
    const digits = Number.isInteger(dp) ? Math.max(0, Math.min(8, dp)) : 3;
    if (val === 0) return "0";
    return Number(val.toFixed(digits)).toFixed(digits).replace(/\.?0+$/, (m) => (digits > 0 && m === "." ? "" : m));
  }

  function texSci(val, sig) {
    if (val === Infinity) return "\\infty";
    if (!Number.isFinite(val)) return "\\text{---}";
    if (val === 0) return "0";
    const s = Number.isInteger(sig) ? Math.max(2, Math.min(6, sig)) : 3;
    const av = Math.abs(val);
    if (av >= 0.01 && av < 10000) {
      return Number(val.toPrecision(s)).toString();
    }
    const exp = Math.floor(Math.log10(av));
    const man = (val / Math.pow(10, exp)).toFixed(Math.max(1, s - 1));
    return `${man} \\times 10^{${exp}}`;
  }

  function htmlSci(val, sig) {
    if (val === Infinity) return "∞";
    if (!Number.isFinite(val)) return "—";
    if (val === 0) return "0";
    const s = Number.isInteger(sig) ? Math.max(2, Math.min(6, sig)) : 3;
    const av = Math.abs(val);
    if (av >= 0.01 && av < 10000) {
      return escHtml(Number(val.toPrecision(s)).toString());
    }
    const exp = Math.floor(Math.log10(av));
    const man = (val / Math.pow(10, exp)).toFixed(Math.max(1, s - 1));
    return `${escHtml(man)}×10<sup>${exp}</sup>`;
  }

  function htmlWavelength(m) {
    if (!Number.isFinite(m) || m <= 0) return "—";
    if (m >= 1) return `${htmlSci(m, 3)} m`;
    if (m >= 1e-2) return `${escHtml((m * 100).toFixed(2))} cm`;
    if (m >= 1e-6) return `${escHtml((m * 1e6).toFixed(2))} μm`;
    if (m >= 1e-9) return `${escHtml((m * 1e9).toFixed(1))} nm`;
    if (m >= 1e-12) return `${escHtml((m * 1e12).toFixed(2))} pm`;
    return `${escHtml((m * 1e15).toFixed(2))} fm`;
  }

  function formatHoursMinutes(totalHours, lang) {
    const isEn = lang === "en";
    if (!Number.isFinite(totalHours)) return isEn ? "∞" : "∞";
    const totalMin = Math.round(totalHours * 60);
    if (totalMin < 60) {
      return isEn ? `${totalMin} minutes` : `${totalMin} phút`;
    }
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hrs >= 48) {
      const days = (totalHours / 24).toFixed(2);
      return isEn ? `${hrs} hr ${mins} min (~${days} days)` : `${hrs} giờ ${mins} phút (~${days} ngày)`;
    }
    if (mins === 0) {
      return isEn ? `${hrs} hour${hrs > 1 ? "s" : ""}` : `${hrs} giờ`;
    }
    return isEn ? `${hrs} hour${hrs > 1 ? "s" : ""} ${mins} min` : `${hrs} giờ ${mins} phút`;
  }

  function provenanceLabel(kind, lang) {
    const isEn = lang === "en";
    if (kind === "observed") return isEn ? "Observed / Catalog" : "Dữ liệu quan sát";
    if (kind === "illustrative") return isEn ? "Illustrative Model" : "Minh họa mô hình";
    return isEn ? "Theoretical Model" : "Mô hình lý thuyết";
  }

  // Build safe structured 5-component equation cards from SkyPhysicsCore.getEquationsData()
  function buildCardsSpec(data, lang, core) {
    const isEn = lang === "en";
    const rel = data.relativity;
    const bh = data.schwarzschild;
    const sp = data.spectrum;
    const qc = data.quantumCore;
    const ep = data.epoch;

    const betaTex = rel.beta === 0 ? "0" : rel.beta.toFixed(4).replace(/0+$/, "").replace(/\.$/, "") || "0";
    const gammaTex = rel.gamma >= 1e3 ? texSci(rel.gamma, 4) : (rel.beta === 0 ? "1" : rel.gamma.toFixed(3));
    const deltaTex = rel.deltaNose >= 1e3 ? texSci(rel.deltaNose, 3) : (rel.beta === 0 ? "1" : rel.deltaNose.toFixed(3));
    const earth1h = formatHoursMinutes(rel.gamma, lang);

    const cards = [];

    // 1. Schwarzschild Radius, Photon Sphere & Critical Impact Parameter
    cards.push({
      id: "schwarzschild_geometry",
      dataKind: "theoretical_model",
      title: isEn ? "Schwarzschild Radius, Photon Sphere & Shadow" : "Bán kính Schwarzschild, Quỹ đạo Photon & Bóng Đen",
      formulaTex: String.raw`R_{\mathrm{s}}=\frac{2GM}{c^2},\qquad r_{\mathrm{ph}}=\frac{3}{2}R_{\mathrm{s}},\qquad b_{\mathrm{crit}}=\frac{3\sqrt{3}}{2}R_{\mathrm{s}}`,
      ariaText: isEn
        ? "Schwarzschild radius R_s equals 2 G M over c squared; photon sphere radius r_ph equals 3 over 2 R_s; critical impact parameter b_crit equals 3 square root of 3 over 2 R_s."
        : "Bán kính Schwarzschild R_s bằng 2 G M chia c bình phương; bán kính quỹ đạo photon bằng 3 phần 2 R_s; tham số va chạm tới hạn bằng 3 căn 3 phần 2 R_s.",
      symbols: [
        { sym: "R<sub>s</sub>", desc: isEn ? "Schwarzschild event-horizon radius (m)" : "Bán kính chân trời sự kiện Schwarzschild (m)" },
        { sym: "r<sub>ph</sub>", desc: isEn ? "Unstable circular photon orbit = 1.5 R<sub>s</sub> (m)" : "Bán kính quỹ đạo photon tròn = 1,5 R<sub>s</sub> (m)" },
        { sym: "b<sub>crit</sub>", desc: isEn ? "Critical impact parameter ≈ 2.598 R<sub>s</sub> (m)" : "Tham số va chạm tới hạn ≈ 2,598 R<sub>s</sub> (m)" },
        { sym: "M", desc: isEn ? "Black hole mass (kg; 1 M<sub>☉</sub> ≈ 1.988×10<sup>30</sup> kg)" : "Khối lượng hố đen (kg; 1 M<sub>☉</sub> ≈ 1,988×10<sup>30</sup> kg)" },
      ],
      liveTex: String.raw`M=${texSci(bh.massSolar, 3)}\,M_{\odot}\implies R_{\mathrm{s}}\approx ${texSci(bh.rsMeters, 3)}\,\mathrm{m},\quad r_{\mathrm{ph}}\approx ${texSci(bh.rPhotonMeters, 3)}\,\mathrm{m},\quad b_{\mathrm{crit}}\approx ${texSci(bh.bCritMeters, 3)}\,\mathrm{m}`,
      liveExplain: isEn
        ? `Computed for ${data.bhSubject}: light grazing inside b_crit ≈ 2.598 R_s falls into the shadow.`
        : `Tính theo ${data.bhSubject}: tia sáng có tham số va chạm nhỏ hơn b_crit ≈ 2,598 R_s sẽ bị bắt giữ tạo thành bóng đen.`,
      source: "Schwarzschild (1916); Event Horizon Telescope Collaboration",
      scope: isEn
        ? "Valid for non-rotating (spin a = 0), uncharged spherical black holes in general relativity."
        : "Áp dụng cho hố đen cầu không quay (spin a = 0), không mang điện trong thuyết tương đối rộng.",
    });

    // 2. Dimensionless Schwarzschild Binet Geodesic
    cards.push({
      id: "schwarzschild_binet",
      dataKind: "theoretical_model",
      title: isEn ? "Gravitational Lensing (Dimensionless Binet Equation)" : "Thấu kính Hấp dẫn (Phương trình Binet Không Thứ Nguyên)",
      formulaTex: String.raw`\frac{d^2u}{d\phi^2}+u=\frac{3}{2}u^2,\qquad \Delta\phi(\tilde{b})=2\int_{0}^{u_p}\frac{du}{\sqrt{\tilde{b}^{-2}-u^2+u^3}}-\pi`,
      ariaText: isEn
        ? "Dimensionless photon Binet equation: second derivative of u with respect to phi plus u equals 3 over 2 u squared, where u equals R_s over r and b tilde equals b over R_s."
        : "Phương trình Binet không thứ nguyên: đạo hàm bậc hai của u theo phi cộng u bằng 3 phần 2 u bình phương, với u bằng R_s chia r.",
      symbols: [
        { sym: "u", desc: isEn ? "Dimensionless inverse radius u = R<sub>s</sub> / r" : "Biến nghịch đảo không thứ nguyên u = R<sub>s</sub> / r" },
        { sym: "b̃", desc: isEn ? "Normalized impact parameter b̃ = b / R<sub>s</sub> (> b<sub>crit</sub>/R<sub>s</sub>)" : "Tham số va chạm chuẩn hóa b̃ = b / R<sub>s</sub>" },
        { sym: "Δφ", desc: isEn ? "Total light deflection angle (rad)" : "Góc lệch toàn phần của tia sáng (rad)" },
      ],
      liveTex: core
        ? String.raw`\tilde{b}=10\implies \Delta\phi\approx ${texFixed(core.schwarzschildDeflection(10), 4)}\,\mathrm{rad},\qquad \tilde{b}=100\implies \Delta\phi\approx ${texFixed(core.schwarzschildDeflection(100), 5)}\,\mathrm{rad}`
        : String.raw`\Delta\phi(\tilde{b})\xrightarrow{\tilde{b}\gg 1}\frac{2}{\tilde{b}}+\frac{15\pi}{16\tilde{b}^2}`,
      liveExplain: isEn
        ? "SkywardX pre-integrates Δφ(b̃) via 128-point Gauss–Legendre quadrature into a nonlinear ln(b̃ − b̃_crit) lookup table."
        : "SkywardX tích phân trước Δφ(b̃) bằng Gauss–Legendre 128 điểm và lấy mẫu phi tuyến theo ln(b̃ − b̃_crit).",
      source: "Binet Schwarzschild Null Geodesic (MTW Gravitation, Ch. 25)",
      scope: isEn
        ? "Exact weak-to-strong field outside the photon sphere (b > b_crit)."
        : "Chính xác từ trường yếu tới trường mạnh bên ngoài mặt cầu photon (b > b_crit).",
    });

    // 3. Hawking Radiation Temperature
    cards.push({
      id: "hawking_radiation",
      dataKind: "theoretical_model",
      title: isEn ? "Hawking Radiation Temperature" : "Nhiệt độ Bức xạ Hawking",
      formulaTex: String.raw`T_{\mathrm{H}}=\frac{\hbar c^3}{8\pi GMk_{\mathrm{B}}},\qquad \lambda_{\mathrm{peak}}=\frac{b_{\mathrm{Wien}}}{T_{\mathrm{H}}}`,
      ariaText: isEn
        ? "Hawking temperature T_H equals h-bar c cubed over 8 pi G M k_B."
        : "Nhiệt độ bức xạ Hawking T_H bằng h ngang nhân c mũ 3 chia 8 pi G M k_B.",
      symbols: [
        { sym: "T<sub>H</sub>", desc: isEn ? "Blackbody Hawking temperature (K)" : "Nhiệt độ vật đen Hawking (K)" },
        { sym: "ħ", desc: isEn ? "Reduced Planck constant (1.055×10<sup>−34</sup> J·s)" : "Hằng số Planck rút gọn (1,055×10<sup>−34</sup> J·s)" },
        { sym: "k<sub>B</sub>", desc: isEn ? "Boltzmann constant (1.381×10<sup>−23</sup> J/K)" : "Hằng số Boltzmann (1,381×10<sup>−23</sup> J/K)" },
        { sym: "λ<sub>peak</sub>", desc: isEn ? "Wien peak emission wavelength" : "Bước sóng cực đại theo định luật Wien" },
      ],
      liveTex: String.raw`T_{\mathrm{H}}\approx ${texSci(bh.hawkingTempK, 3)}\,\mathrm{K},\qquad \lambda_{\mathrm{peak}}\approx ${texSci(bh.peakWavelengthM, 3)}\,\mathrm{m}`,
      liveExplain: isEn
        ? `At M = ${core ? core.formatSci(bh.massSolar, 3) : bh.massSolar} M☉ (${data.bhSubject}), T_H is inversely proportional to mass.`
        : `Với M = ${core ? core.formatSci(bh.massSolar, 3) : bh.massSolar} M☉ (${data.bhSubject}), T_H tỷ lệ nghịch với khối lượng.`,
      warn: bh.exceedsGeometricOptics
        ? (isEn
            ? "Warning: R_s < 400 nm — geometric ray optics breaks down in this primordial micro-black-hole regime."
            : "Lưu ý: R_s < 400 nm — xấp xỉ quang học hình học không còn đúng ở thang hố đen nguyên thủy.")
        : "",
      source: "Hawking (1974, 1975), Quantum Field Theory in Curved Spacetime",
      scope: isEn
        ? "Semi-classical approximation ignoring back-reaction and greybody absorption factors."
        : "Xấp xỉ bán cổ điển, chưa tính phản hồi lượng tử và hệ số hấp thụ greybody.",
    });

    // 4. Lorentz Factor & Relativistic Time Dilation
    cards.push({
      id: "lorentz_time_dilation",
      dataKind: "theoretical_model",
      title: isEn ? "Lorentz Factor & Relativistic Time Dilation" : "Hệ số Lorentz & Giãn Thời Gian Tương Đối Tính",
      formulaTex: String.raw`\gamma=\frac{1}{\sqrt{1-\beta^2}},\qquad \beta=\frac{v}{c},\qquad \Delta\tau=\frac{\Delta t}{\gamma}`,
      ariaText: isEn
        ? "Lorentz factor gamma equals 1 over square root of 1 minus beta squared; beta equals v over c; proper ship time delta tau equals Earth coordinate time delta t over gamma."
        : "Hệ số Lorentz gamma bằng 1 trên căn bậc hai của 1 trừ beta bình phương; delta tau bằng delta t chia gamma.",
      symbols: [
        { sym: "β", desc: isEn ? "Dimensionless speed v / c (0 ≤ β < 1)" : "Tỷ số vận tốc không thứ nguyên v / c (0 ≤ β < 1)" },
        { sym: "γ", desc: isEn ? "Lorentz factor (γ ≥ 1)" : "Hệ số Lorentz (γ ≥ 1)" },
        { sym: "Δτ", desc: isEn ? "Proper time elapsed on the ship" : "Thời gian riêng trôi qua trên tàu" },
        { sym: "Δt", desc: isEn ? "Coordinate time elapsed in Earth frame" : "Thời gian trôi qua trong hệ quy chiếu Trái Đất" },
      ],
      liveTex: rel.stationary
        ? String.raw`\beta=0\implies \gamma=1,\qquad \delta=1,\qquad \Delta\tau=\Delta t`
        : String.raw`\gamma=\frac{1}{\sqrt{1-${betaTex}^2}}\approx ${gammaTex}`,
      liveExplain: rel.stationary
        ? (isEn
            ? "The ship is stationary (v = 0). No time dilation occurs and non-zero interstellar distances cannot be crossed."
            : "Tàu đang đứng yên (v = 0): không có giãn thời gian (Δτ = Δt) và chưa thể tới đích ở khoảng cách khác 0.")
        : (isEn
            ? `When 1 hour elapses on the ship, about ${earth1h} elapse in Earth's reference frame at constant velocity ${betaTex}c.`
            : `Khi 1 giờ trôi qua trên tàu, khoảng ${earth1h} trôi qua trong hệ quy chiếu Trái Đất nếu tàu chuyển động đều ở vận tốc ${betaTex}c.`),
      source: "Einstein (1905), On the Electrodynamics of Moving Bodies",
      scope: isEn
        ? "Inertial cruise segments (constant β); 1g rocket mode integrates proper acceleration a = g₀."
        : "Áp dụng cho chuyển động đều ở tốc độ βc; chế độ Tên lửa 1g tích phân theo gia tốc riêng a = g₀.",
    });

    // 5. Relativistic Aberration, Doppler & Beaming
    cards.push({
      id: "aberration_doppler",
      dataKind: "theoretical_model",
      title: isEn ? "Relativistic Aberration & Doppler Shift" : "Quang Sai Tương Đối Tính & Dịch Chuyển Doppler",
      formulaTex: rel.visibleOnly
        ? String.raw`\cos\theta'=\frac{\cos\theta+\beta}{1+\beta\cos\theta},\qquad \delta=\gamma(1+\beta\cos\theta),\qquad F'_{\mathrm{vis}}=\delta^{-2}\frac{\int B_\lambda(\lambda,\delta T_0)V(\lambda)\,d\lambda}{\int B_\lambda(\lambda,T_0)V(\lambda)\,d\lambda}F_{\mathrm{vis}}`
        : String.raw`\cos\theta'=\frac{\cos\theta+\beta}{1+\beta\cos\theta},\qquad \delta=\gamma(1+\beta\cos\theta),\qquad I'_{\mathrm{bol}}=\delta^4 I_{\mathrm{bol}},\quad F'_{\mathrm{bol}}=\delta^2 F_{\mathrm{bol}}`,
      ariaText: isEn
        ? "Relativistic aberration cosine theta prime equals cosine theta plus beta over 1 plus beta cosine theta; Doppler factor delta equals gamma times 1 plus beta cosine theta."
        : "Quang sai tương đối tính cos theta phẩy bằng cos theta cộng beta chia 1 cộng beta cos theta; hệ số Doppler delta bằng gamma nhân 1 cộng beta cos theta.",
      symbols: [
        { sym: "θ, θ′", desc: isEn ? "Star angle from ship nose (rest vs ship frame)" : "Góc sao so với mũi tàu (trước và sau biến đổi)" },
        { sym: "δ", desc: isEn ? "Relativistic Doppler factor ν′ / ν = T′ / T₀" : "Hệ số Doppler tương đối tính ν′ / ν = T′ / T₀" },
        { sym: "V(λ)", desc: isEn ? "CIE photopic human eye sensitivity (380–750 nm)" : "Độ nhạy quang học mắt người CIE (380–750 nm)" },
      ],
      liveTex: rel.stationary
        ? String.raw`\beta=0\implies \delta_{\mathrm{nose}}=1,\qquad T'=T_0`
        : String.raw`\delta_{\mathrm{nose}}=\gamma(1+\beta)\approx ${deltaTex},\qquad T'_{\mathrm{nose}}(5800\,\mathrm{K})\approx ${texSci(rel.TprimeNose, 3)}\,\mathrm{K}`,
      liveExplain: rel.stationary
        ? (isEn ? "At β = 0 there is zero aberration or Doppler color shift." : "Tại β = 0 không có quang sai hay dịch màu Doppler.")
        : (rel.visibleOnly
            ? (isEn
                ? "In Visible Band mode, unresolved point stars dim via solid-angle aberration δ⁻² when blueshifted peak light exits 380–750 nm into UV/X-ray."
                : "Ở chế độ Mắt người, độ rọi sao điểm chịu yếu tố góc khối δ⁻² nên khi dịch cực mạnh sang UV/X-ray sao phía trước mờ dần.")
            : (isEn
                ? "Bolometric mode integrates all photon energies: diffuse radiance scales as δ⁴ and point-star flux as δ²."
                : "Chế độ Toàn phổ thu toàn bộ bước sóng: độ chói bề mặt tỷ lệ δ⁴ và quang thông nguồn điểm tỷ lệ δ².")),
      source: "Einstein (1905); Planck Blackbody Law; CIE 1931 Photopic Standard",
      scope: isEn
        ? "Blackbody photosphere approximation at T₀; ignores interstellar dust extinction."
        : "Xấp xỉ bức xạ vật đen ở nhiệt độ hiệu dụng T₀; chưa tính hấp thụ bụi liên sao.",
    });

    // 6. Photon Energy & IAU Coordinate Transform
    cards.push({
      id: "photon_energy_iau",
      dataKind: "observed",
      title: isEn ? "Photon Energy & ICRS ↔ Galactic Transform" : "Năng Lượng Photon & Chuyển Hệ Tọa Độ IAU",
      formulaTex: String.raw`E=h\nu=\frac{hc}{\lambda},\qquad \mathbf{v}_{\mathrm{gal}}=\mathbf{R}_{\mathrm{IAU}}\mathbf{v}_{\mathrm{ICRS}}`,
      ariaText: isEn
        ? "Photon energy E equals h nu equals h c over lambda; Galactic unit vector equals IAU rotation matrix times ICRS unit vector."
        : "Năng lượng photon E bằng h nu bằng h c chia lambda; vectơ Ngân Hà bằng ma trận quay IAU nhân vectơ ICRS.",
      symbols: [
        { sym: "E", desc: isEn ? "Photon energy (eV or J)" : "Năng lượng photon (eV hoặc J)" },
        { sym: "ν, λ", desc: isEn ? "Frequency (Hz) and wavelength (m)" : "Tần số (Hz) và bước sóng (m)" },
        { sym: "l, b", desc: isEn ? "Galactic longitude and latitude (°)" : "Kinh độ và vĩ độ Ngân Hà (°)" },
      ],
      liveTex: String.raw`E\approx ${texSci(sp.energyEv, 3)}\,\mathrm{eV},\quad \lambda\approx ${texSci(sp.wavelengthM, 3)}\,\mathrm{m},\quad \mathrm{Sgr\,A}^*\!:\,(l=${sp.sgrALonDeg.toFixed(3)}^\circ,\;b=${sp.sgrALatDeg.toFixed(3)}^\circ)`,
      liveExplain: isEn
        ? `Selected band: ${sp.band.nameEn} (${sp.band.survey}). IAU 1958 rotation places Sgr A* near l = 359.944°, b = −0.046° (offset ~0.07° from exact Galactic origin).`
        : `Dải phổ đang chọn: ${sp.band.nameVi} (${sp.band.survey}). Phép quay trực giao IAU 1958 đặt Sgr A* tại l ≈ 359,944°, b ≈ −0,046°.`,
      source: `${sp.band.survey} • IAU 1958 / Hipparcos J2000 Matrix • Gaia DR3`,
      scope: isEn
        ? "Orthogonal matrix transform preserves angular separation; multi-wavelength maps combine observed surveys with shader overlays."
        : "Ma trận trực giao bảo toàn góc; lớp bản đồ đa bước sóng kết hợp dữ liệu khảo sát và mô phỏng shader.",
    });

    // 7. Optional Quantum Stellar Core & Degeneracy Limits
    if (qc) {
      const mTex = qc.hasSpecificModel && qc.massSun != null ? texSci(qc.massSun, 3) : "\\text{N/A}";
      cards.push({
        id: "quantum_core",
        dataKind: qc.dataKind,
        title: isEn ? `Quantum Core & Degeneracy Limits (${data.objName})` : `Lõi Sao Lượng Tử & Giới Hạn Suy Biến (${data.objName})`,
        formulaTex: String.raw`E_0\approx 1.220\left(Z_1^2 Z_2^2 \mu T_6^2\right)^{1/3}\,\mathrm{keV},\qquad M_{\mathrm{Ch}}\approx 1.44\,M_{\odot},\qquad M_{\mathrm{TOV}}\approx 2.1\text{–}2.3\,M_{\odot}`,
        ariaText: isEn
          ? "Gamow peak energy E_0 equals 1.220 times Z_1 squared Z_2 squared mu T_6 squared to the one third keV; Chandrasekhar limit about 1.44 solar masses; TOV limit about 2.1 to 2.3 solar masses."
          : "Đỉnh Gamow E_0 xấp xỉ 1,220 nhân Z_1 bình Z_2 bình mu T_6 bình mũ 1/3 keV; giới hạn Chandrasekhar 1,44 khối lượng Mặt Trời; giới hạn TOV 2,1 đến 2,3 khối lượng Mặt Trời.",
        symbols: [
          { sym: "E<sub>0</sub>", desc: isEn ? "Gamow peak tunneling energy (keV)" : "Năng lượng đỉnh xuyên hầm lượng tử Gamow (keV)" },
          { sym: "T<sub>6</sub>", desc: isEn ? "Core temperature in 10<sup>6</sup> K (MK)" : "Nhiệt độ lõi tính theo triệu Kelvin (10<sup>6</sup> K)" },
          { sym: "M<sub>Ch</sub>", desc: isEn ? "White dwarf electron-degeneracy remnant limit (~1.44 M<sub>☉</sub>)" : "Giới hạn tàn dư sao lùn trắng (~1,44 M<sub>☉</sub>)" },
          { sym: "M<sub>TOV</sub>", desc: isEn ? "Neutron star maximum remnant mass (~2.1–2.3 M<sub>☉</sub>)" : "Giới hạn khối lượng tối đa sao neutron (~2,1–2,3 M<sub>☉</sub>)" },
        ],
        liveTex: qc.gamowKev > 0
          ? String.raw`M_{\star}\approx ${mTex}\,M_{\odot},\quad T_6=${texFixed(qc.coreTempMK, 1)}\implies E_0\approx ${texFixed(qc.gamowKev, 2)}\,\mathrm{keV}`
          : String.raw`M_{\mathrm{Ch}}\approx 1.44\,M_{\odot},\qquad M_{\mathrm{TOV}}\approx 2.1\text{–}2.3\,M_{\odot}`,
        liveExplain: `${qc.reaction}. ${qc.thresholdNote}`,
        source: qc.source,
        scope: qc.hasSpecificModel
          ? (isEn
              ? "Chandrasekhar and TOV bounds apply to compact degenerate remnants/cores, distinct from main-sequence initial mass M★."
              : "Giới hạn Chandrasekhar và TOV áp dụng cho khối lượng lõi/tàn dư suy biến, phân biệt với khối lượng sao ban đầu M★.")
          : (isEn
              ? "No interior model exists for this star in SkywardX's local catalog; Solar core values are intentionally omitted."
              : "Chưa có mô hình cấu trúc riêng cho ngôi sao này; không thay thế bằng số liệu lõi Mặt Trời."),
      });
    }

    // 8. Ephemeris / Cosmic Epoch Card
    cards.push({
      id: "epoch_ephemeris",
      dataKind: ep.dataKind || "theoretical_model",
      title: isEn ? "Orbital Ephemeris & Evolution State" : "Lịch Thiên Văn & Trạng Thái Tiến Hóa",
      formulaTex: ep.isRedGiant
        ? String.raw`a(t)\,M_{\odot}(t)\approx\mathrm{const}\implies a_{\oplus}\approx \frac{1\,M_{\odot}}{M_{\odot}(t)}\,\mathrm{AU}`
        : String.raw`\mathbf{r}(t)=\mathbf{r}_{\mathrm{ephem}}(t),\qquad \Delta t_{\mathrm{light}}=\frac{d}{c}`,
      ariaText: isEn ? ep.badge : ep.badge,
      symbols: [
        { sym: "Epoch", desc: ep.badge },
      ],
      liveTex: ep.isRedGiant
        ? String.raw`R_{\odot}\approx ${texFixed(ep.radiusSolar, 0)}\,R_{\odot,0},\quad T_{\mathrm{eff}}\approx ${texFixed(ep.tempK, 0)}\,\mathrm{K},\quad a_{\oplus}\approx ${texFixed(ep.earthOrbitAu, 2)}\,\mathrm{AU}`
        : String.raw`\mathrm{Model}:\;\text{${ep.model === "VSOP87" ? "VSOP87" : (ep.model === "HR_MESA" ? "HR-MESA" : "Secular")}}`,
      liveExplain: ep.note,
      source: "Bretagnon & Francou (VSOP87); Laskar Secular; Schröder & Connon Smith (2008)",
      scope: isEn
        ? "Planetary positions use VSOP87 inside [-2000, +6000] and secular fallback beyond."
        : "Vị trí hành tinh dùng VSOP87 trong [-2000, +6000] và nghiệm trường kỳ khi vượt ngoài cửa sổ.",
    });

    return cards;
  }

  function renderTexInto(el, tex, ariaLabel) {
    if (!el) return;
    el.setAttribute("aria-label", ariaLabel || "");
    if (global.katex && typeof global.katex.render === "function") {
      global.katex.render(tex, el, {
        displayMode: true,
        throwOnError: false,
        strict: "ignore",
        trust: false,
        output: "htmlAndMathml",
      });
    } else {
      el.textContent = tex;
    }
  }

  function buildCardElement(card, lang) {
    const isEn = lang === "en";
    const doc = global.document;
    const article = doc.createElement("article");
    article.className = "eq-card";
    article.dataset.eqId = card.id;

    // 1. Header + Provenance badge
    const head = doc.createElement("div");
    head.className = "eq-card-head";
    const h3 = doc.createElement("h3");
    h3.className = "eq-card-title";
    h3.textContent = card.title;
    const badge = doc.createElement("span");
    badge.className = "eq-provenance";
    badge.dataset.kind = card.dataKind || "theoretical_model";
    badge.textContent = provenanceLabel(card.dataKind, lang);
    head.append(h3, badge);
    article.appendChild(head);

    // 2. Textbook KaTeX display formula
    const mathBox = doc.createElement("div");
    mathBox.className = "eq-math-display";
    mathBox.setAttribute("role", "math");
    renderTexInto(mathBox, card.formulaTex, card.ariaText);
    article.appendChild(mathBox);

    // 3. Symbol & Unit legend
    const legend = doc.createElement("ul");
    legend.className = "eq-legend";
    for (const item of card.symbols) {
      const li = doc.createElement("li");
      const sym = doc.createElement("span");
      sym.className = "eq-sym";
      sym.innerHTML = item.sym; // static controlled sub/sup markup only
      const desc = doc.createElement("span");
      desc.innerHTML = item.desc; // static controlled sub/sup markup only
      li.append(sym, desc);
      legend.appendChild(li);
    }
    article.appendChild(legend);

    // 4. Live substituted result + plain-language explanation
    const liveBox = doc.createElement("div");
    liveBox.className = "eq-live-box";
    const liveTitle = doc.createElement("p");
    liveTitle.className = "eq-section-lbl";
    liveTitle.textContent = isEn ? "Result for Current Parameters" : "Kết quả theo thông số đang chọn";
    const liveMath = doc.createElement("div");
    liveMath.className = "eq-live-math";
    renderTexInto(liveMath, card.liveTex, card.liveExplain);
    const explain = doc.createElement("p");
    explain.className = "eq-live-explain";
    explain.textContent = card.liveExplain;
    liveBox.append(liveTitle, liveMath, explain);
    if (card.warn) {
      const warnEl = doc.createElement("p");
      warnEl.className = "eq-live-warn";
      warnEl.textContent = card.warn;
      liveBox.appendChild(warnEl);
    }
    article.appendChild(liveBox);

    // 5. Scientific source & model scope
    const footer = doc.createElement("footer");
    footer.className = "eq-footer";
    const src = doc.createElement("div");
    const srcStrong = doc.createElement("strong");
    srcStrong.textContent = isEn ? "Source: " : "Nguồn khoa học: ";
    src.append(srcStrong, doc.createTextNode(card.source));
    const scp = doc.createElement("div");
    const scpStrong = doc.createElement("strong");
    scpStrong.textContent = isEn ? "Scope & Limits: " : "Phạm vi áp dụng: ";
    scp.append(scpStrong, doc.createTextNode(card.scope));
    footer.append(src, scp);
    article.appendChild(footer);

    return article;
  }

  function renderModal({ container, titleEl, obj, physState, lang, core }) {
    if (!container || !core || !core.getEquationsData) return null;
    const isEn = lang === "en";
    const data = core.getEquationsData(obj, physState, lang);
    if (titleEl) {
      titleEl.textContent = isEn ? "Physics Equations & Models" : "Công Thức & Mô Hình Vật Lý";
    }
    const cards = buildCardsSpec(data, lang, core);
    const frag = global.document.createDocumentFragment();

    const banner = global.document.createElement("p");
    banner.className = "eq-context-banner";
    banner.textContent = isEn
      ? `Active context: ${data.objName} • Black hole input: ${data.bhSubject}`
      : `Ngữ cảnh đang mở: ${data.objName} • Nguồn khối lượng hố đen: ${data.bhSubject}`;
    frag.appendChild(banner);

    for (const c of cards) {
      frag.appendChild(buildCardElement(c, lang));
    }
    container.replaceChildren(frag);
    return { data, cards };
  }

  function formatPhysicsReadoutHtml(kind, payload, lang, core) {
    const isEn = lang === "en";
    if (kind === "spectrum" && payload) {
      return `E = ${escHtml(payload.energyLabel)} • λ = ${htmlWavelength(payload.wavelengthM)} • ν = ${escHtml(payload.freqLabel)}`;
    }
    if (kind === "relativity" && payload) {
      const fl = payload;
      const gStr = fl.gamma >= 1000 ? htmlSci(fl.gamma, 3) : (fl.beta === 0 ? "1" : escHtml(fl.gamma.toFixed(3)));
      const bStr = fl.beta === 0 ? "0" : escHtml(fl.beta.toFixed(4));
      if (fl.stationary) {
        return `β = 0 • γ = 1 • ${escHtml(isEn ? "Stationary (v = 0)" : "Đứng yên (v = 0)")}`;
      }
      const ship = core ? core.formatDurationShort(fl.shipYears, lang) : "";
      const earth = core ? core.formatDurationShort(fl.earthYears, lang) : "";
      return `β = ${bStr} • γ = ${gStr} • Δτ = ${escHtml(ship)} / Δt = ${escHtml(earth)}`;
    }
    if (kind === "bh_geom" && payload) {
      return `M = ${htmlSci(payload.massSolar, 3)} M<sub>☉</sub> • R<sub>s</sub> = ${htmlSci(payload.rsMeters, 3)} m • r<sub>ph</sub> = 1.5 R<sub>s</sub> • b<sub>crit</sub> = 2.598 R<sub>s</sub>`;
    }
    if (kind === "bh_hawking" && payload) {
      return `T<sub>H</sub> = ${htmlSci(payload.hawkingTempK, 3)} K • λ<sub>peak</sub> ≈ ${htmlWavelength(payload.peakWavelengthM)}`;
    }
    return "";
  }

  // Structured readouts for the Physics Lab (SKY-018): one labelled row per quantity, values as safe HTML.
  function physicsReadoutRows(kind, payload, lang, core) {
    const isEn = lang === "en";
    const L = (vi, en) => (isEn ? en : vi);
    if (!payload) return [];
    if (kind === "spectrum") {
      return [
        { label: L("Năng lượng photon E", "Photon energy E"), html: escHtml(payload.energyLabel) },
        { label: L("Bước sóng λ", "Wavelength λ"), html: htmlWavelength(payload.wavelengthM) },
        { label: L("Tần số ν", "Frequency ν"), html: escHtml(payload.freqLabel) },
      ];
    }
    if (kind === "relativity") {
      const fl = payload;
      const rows = [
        { label: "β = v/c", html: fl.beta === 0 ? "0" : escHtml(fl.beta.toFixed(4)) },
        { label: "γ (Lorentz)", html: fl.beta === 0 ? "1" : (fl.gamma >= 1000 ? htmlSci(fl.gamma, 3) : escHtml(fl.gamma.toFixed(3))) },
      ];
      if (fl.stationary) {
        rows.push({ label: L("Trạng thái", "Status"), html: escHtml(L("Đứng yên (v = 0), chưa thể đến đích", "Stationary (v = 0), cannot reach the target")) });
        return rows;
      }
      rows.push({ label: L("Thời gian trên tàu Δτ", "Ship time Δτ"), html: escHtml(core ? core.formatDurationShort(fl.shipYears, lang) : "") });
      rows.push({ label: L("Thời gian Trái Đất Δt", "Earth time Δt"), html: escHtml(core ? core.formatDurationShort(fl.earthYears, lang) : "") });
      return rows;
    }
    if (kind === "bh_geom") {
      return [
        { label: L("Khối lượng M", "Mass M"), html: `${htmlSci(payload.massSolar, 3)} M<sub>☉</sub>` },
        { label: L("Bán kính Schwarzschild R_s", "Schwarzschild radius R_s"), html: `${htmlSci(payload.rsMeters, 3)} m` },
        { label: L("Vành photon r_ph = 1,5 R_s", "Photon sphere r_ph = 1.5 R_s"), html: `${htmlSci(payload.rPhotonMeters, 3)} m` },
        { label: L("Bán kính bóng b_c ≈ 2,598 R_s", "Shadow radius b_c ≈ 2.598 R_s"), html: `${htmlSci(payload.bCritMeters, 3)} m` },
      ];
    }
    if (kind === "bh_hawking") {
      return [
        { label: L("Nhiệt độ Hawking T_H", "Hawking temperature T_H"), html: `${htmlSci(payload.hawkingTempK, 3)} K` },
        { label: L("Đỉnh phát xạ λ_peak", "Emission peak λ_peak"), html: htmlWavelength(payload.peakWavelengthM) },
      ];
    }
    return [];
  }

  function renderReadoutDl(rows) {
    return (rows || []).map((r) => `<div class="pl-ro-row"><dt>${escHtml(r.label)}</dt><dd>${r.html}</dd></div>`).join("");
  }

  const api = {
    physicsReadoutRows,
    renderReadoutDl,
    texFixed,
    texSci,
    htmlSci,
    htmlWavelength,
    formatHoursMinutes,
    buildCardsSpec,
    renderModal,
    formatPhysicsReadoutHtml,
  };

  if (global) global.SkyEquationsUI = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
