/* Physics Lab input helpers (SKY-018): rapidity slider mapping, typed-number parsing, model assumptions.
   Pure functions; UMD (window.SkyLabControls in the browser, module.exports in tests). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyLabControls = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const BETA_CAP = 0.99999999;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

  // Rapidity phi = artanh(beta) is additive and spreads the near-c range evenly across the slider.
  function betaFromRapidity(phi) {
    return clamp(Math.tanh(Number(phi) || 0), 0, BETA_CAP);
  }
  function rapidityFromBeta(beta) {
    return Math.atanh(clamp(Number(beta) || 0, 0, BETA_CAP));
  }
  const RAPIDITY_MAX = rapidityFromBeta(0.9999);

  const DECIMAL = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?$/i;
  const TIMES_TEN = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*[×x·*]\s*10\^([+-]?\d+)$/i;

  // Accepts "0.85", "0,85", "4.3e6", "4,3e6", "4.3×10^6", "4.3·10^-3". Anything else is NaN.
  function parseNumberInput(text) {
    const s = String(text == null ? "" : text).trim().replace(/,/g, ".").replace(/\s+/g, " ");
    if (!s) return NaN;
    const m = TIMES_TEN.exec(s);
    if (m) return Number(m[1]) * Math.pow(10, Number(m[2]));
    return DECIMAL.test(s) ? Number(s) : NaN;
  }

  const MODEL_ASSUMPTIONS = {
    spectrum: {
      vi: [
        "Photon trong chân không: E = hν = hc/λ.",
        "Ranh giới giữa các dải phổ là quy ước gần đúng, không phải hằng số vật lý.",
        "Bản đồ toàn trời là ảnh tổng hợp từ từng khảo sát, với độ phân giải và thời gian quan sát khác nhau.",
        "Không tính hấp thụ của khí quyển Trái Đất; nhiều dải chỉ quan sát được từ không gian.",
      ],
      en: [
        "Photons in vacuum: E = hν = hc/λ.",
        "Band boundaries are approximate conventions, not physical constants.",
        "All-sky maps are composites from individual surveys with different resolution and exposure.",
        "Earth's atmospheric absorption is ignored; many bands are only observable from space.",
      ],
    },
    relativity: {
      vi: [
        "Thuyết tương đối hẹp trong không-thời gian phẳng: bỏ qua hấp dẫn của sao và thiên hà.",
        "Tàu bay với vận tốc không đổi, hoặc gia tốc riêng 1g không đổi; bỏ qua pha tăng tốc và hãm tốc.",
        "Khoảng cách đo trong hệ Trái Đất, lấy từ catalog; bỏ qua chuyển động riêng của điểm đến.",
        "Độ sáng sao tính bằng quang sai và hệ số Doppler δ, coi phổ sao gần như vật đen.",
      ],
      en: [
        "Special relativity in flat spacetime: gravity of stars and galaxies is ignored.",
        "Constant velocity, or constant 1g proper acceleration; acceleration and braking phases are ignored.",
        "Distances are Earth-frame catalogue values; the target's own motion is ignored.",
        "Star brightness uses aberration and the Doppler factor δ with near-blackbody spectra.",
      ],
    },
    bh: {
      vi: [
        "Hố đen Schwarzschild: không quay, không điện tích, nằm trong chân không.",
        "Không có đĩa bồi tụ hay vật chất xung quanh.",
        "Vành photon r_ph = 1,5 R_s và bán kính bóng b_c ≈ 2,598 R_s cho người quan sát ở rất xa.",
        "Nhiệt độ Hawking là kết quả bán cổ điển cho hố đen cô lập; hố đen khối lượng sao lạnh hơn nhiều so với nền vi sóng 2,725 K.",
      ],
      en: [
        "Schwarzschild black hole: non-rotating, uncharged, in vacuum.",
        "No accretion disk or surrounding matter.",
        "Photon sphere r_ph = 1.5 R_s and shadow radius b_c ≈ 2.598 R_s for a distant observer.",
        "Hawking temperature is the semiclassical result for an isolated hole; stellar-mass holes are far colder than the 2.725 K CMB.",
      ],
    },
  };

  /* A typed value moves its slider to the nearest position. slider = { min, max, step } as numbers.
     inRange allows one step of slack because the slider's bounds are rounded to its step. */
  function planTypedInput(text, toSlider, slider) {
    const value = parseNumberInput(text);
    const pos = Number.isFinite(value) ? toSlider(value) : NaN;
    if (!Number.isFinite(pos)) return { ok: false };
    const lo = Number(slider.min), hi = Number(slider.max), step = Number(slider.step || 0);
    return { ok: true, value, pos, inRange: pos >= lo - step && pos <= hi + step, sliderValue: Math.min(hi, Math.max(lo, pos)) };
  }

  /* Keep the exact typed value only if it was in range and the slider (after any Pro gating
     reset) still sits within one step of it. */
  function keepExactValue(plan, sliderValueAfter, step) {
    return Boolean(plan && plan.ok && plan.inRange && Math.abs(sliderValueAfter - plan.pos) <= Number(step || 0));
  }

  return { betaFromRapidity, rapidityFromBeta, RAPIDITY_MAX, parseNumberInput, planTypedInput, keepExactValue, MODEL_ASSUMPTIONS };
});
