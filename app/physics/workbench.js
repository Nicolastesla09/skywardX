/* Hypothesis workbench (SKY-017): the user predicts a quantity, the lab model computes it,
   the two are compared, up to three runs are pinned side by side and can be exported as CSV.
   Pure logic; index.html owns the DOM. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SkyWorkbench = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const C_LIGHT = 299792458;

  /* Payloads: spectrum = SkyPhysicsCore.spectrumFromLogEv, relativity = flight state,
     bh = black-hole state (geometry + Hawking). */
  const QUANTITIES = {
    spectrum: [
      { id: "lambda", vi: "Bước sóng λ", en: "Wavelength λ", unit: "m", get: s => s.wavelengthM },
      { id: "nu", vi: "Tần số ν", en: "Frequency ν", unit: "Hz", get: s => C_LIGHT / s.wavelengthM },
    ],
    relativity: [
      { id: "gamma", vi: "Hệ số Lorentz γ", en: "Lorentz factor γ", unit: "", get: f => (f.beta === 0 ? 1 : f.gamma) },
      { id: "ship", vi: "Thời gian trên tàu Δτ", en: "Ship time Δτ", unit: "yr", get: f => f.shipYears },
      { id: "earth", vi: "Thời gian Trái Đất Δt", en: "Earth time Δt", unit: "yr", get: f => f.earthYears },
    ],
    bh: [
      { id: "rs", vi: "Bán kính Schwarzschild R_s", en: "Schwarzschild radius R_s", unit: "m", get: h => h.rsMeters },
      { id: "bc", vi: "Bán kính bóng b_c", en: "Shadow radius b_c", unit: "m", get: h => h.bCritMeters },
      { id: "th", vi: "Nhiệt độ Hawking T_H", en: "Hawking temperature T_H", unit: "K", get: h => h.hawkingTempK },
    ],
  };

  function quantities(tab) { return QUANTITIES[tab] || []; }
  function quantity(tab, id) { return quantities(tab).find(q => q.id === id) || null; }

  function round(x, d) { const k = Math.pow(10, d); return Math.round(x * k) / k; }

  /* verdict: match within 5 %, close within a factor 2, order within a factor 10, else off */
  function compare(prediction, model) {
    if (!Number.isFinite(prediction) || !Number.isFinite(model) || model === 0) return null;
    const deviationPct = round(((prediction - model) / Math.abs(model)) * 100, 2);
    const ratio = prediction / model;
    let verdict = "off";
    if (Math.abs(deviationPct) <= 5) verdict = "match";
    else if (ratio >= 0.5 && ratio <= 2) verdict = "close";
    else if (ratio >= 0.1 && ratio <= 10) verdict = "order";
    return { model, prediction, deviationPct, verdict };
  }

  const VERDICTS = {
    match: { vi: "Khớp mô hình (lệch ≤ 5%)", en: "Matches the model (within 5%)" },
    close: { vi: "Gần đúng (trong khoảng ×2)", en: "Close (within a factor of 2)" },
    order: { vi: "Đúng bậc độ lớn (trong khoảng ×10)", en: "Right order of magnitude (within ×10)" },
    off: { vi: "Lệch xa mô hình (hơn ×10)", en: "Far from the model (more than ×10)" },
  };
  function verdictText(v, lang) { const t = VERDICTS[v]; return t ? t[lang === "en" ? "en" : "vi"] : ""; }

  function pin(runs, run, max = 3) { return [...(runs || []), run].slice(-max); }

  function fmt(x) {
    if (!Number.isFinite(x)) return String(x);
    const a = Math.abs(x);
    if (a !== 0 && (a >= 1e5 || a < 1e-3)) {
      const [m, e] = x.toExponential(3).split("e");
      return `${String(Number(m))}e${Number(e)}`;
    }
    return String(Number(x.toPrecision(4)));
  }

  function csvField(v) {
    const s = typeof v === "number" ? fmtCsvNum(v) : String(v == null ? "" : v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  function fmtCsvNum(x) {
    if (!Number.isFinite(x)) return String(x);
    const a = Math.abs(x);
    if (a !== 0 && (a >= 1e5 || a < 1e-3)) {
      const [m, e] = x.toExponential().split("e");
      return `${m}e${Number(e)}`;
    }
    return String(x);
  }

  function toCsv(runs) {
    const head = "quantity,unit,inputs,prediction,model,deviation_pct,verdict,assumptions";
    const rows = (runs || []).map(r => [r.quantity, r.unit, r.inputs, r.prediction, r.model, r.deviationPct, r.verdict,
      (r.assumptions || []).join("; ")].map(csvField).join(","));
    return [head, ...rows].join("\r\n") + "\r\n";
  }

  return { QUANTITIES, quantities, quantity, compare, verdictText, pin, fmt, toCsv };
});
