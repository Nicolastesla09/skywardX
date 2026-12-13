/* ==========================================================================
   SKYWARD v3.1 — Pure Physics Core (Special Relativity, Schwarzschild LUT,
   Hawking Radiation, Multi-Wavelength ICRS<->Galactic, Quantum Core & HR Track)
   Universal module (browser window.SkyPhysicsCore + Node module.exports).
   ========================================================================== */
(function (global) {
  "use strict";

  const C = 299792458;                  // m/s
  const G = 6.67430e-11;                // m^3 kg^-1 s^-2
  const HBAR = 1.054571817e-34;         // J*s
  const H_PLANCK = 6.62607015e-34;      // J*s
  const KB = 1.380649e-23;              // J/K
  const EV_J = 1.602176634e-19;         // J/eV
  const M_SUN = 1.98847e30;             // kg
  const LY_M = 9.4607304725808e15;      // m
  const YEAR_S = 31557600;              // Julian year in seconds
  const AU_M = 1.495978707e11;          // m
  const G0 = 9.80665;                   // m/s^2
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  const B_CRIT = (3 * Math.sqrt(3)) / 2; // 2.59807621135... (critical impact parameter in Rs)
  const R_PHOTON = 1.5;                  // 1.5 Rs (photon sphere radius)
  const WIEN_B = 2.897771955e-3;         // m*K

  // Exact IAU 1958 / Hipparcos J2000 (ICRS) <-> Galactic rotation matrix (column/row orthonormal)
  const EQ_TO_GAL = [
    [-0.0548755604162154, -0.8734370902348850, -0.4838350155487132],
    [ 0.4941094278755837, -0.4448296299600112,  0.7469822444972189],
    [-0.8676661490190047, -0.1980763734312015,  0.4559837761750669],
  ];
  const GAL_TO_EQ = [
    [EQ_TO_GAL[0][0], EQ_TO_GAL[1][0], EQ_TO_GAL[2][0]],
    [EQ_TO_GAL[0][1], EQ_TO_GAL[1][1], EQ_TO_GAL[2][1]],
    [EQ_TO_GAL[0][2], EQ_TO_GAL[1][2], EQ_TO_GAL[2][2]],
  ];

  function vecFromSphericalDeg(lonDeg, latDeg) {
    const r = lonDeg * DEG, d = latDeg * DEG, cd = Math.cos(d);
    return [cd * Math.cos(r), cd * Math.sin(r), Math.sin(d)];
  }

  function sphericalDegFromVec(v) {
    const r = Math.hypot(v[0], v[1], v[2]) || 1;
    const x = v[0] / r, y = v[1] / r, z = v[2] / r;
    const lon = ((Math.atan2(y, x) * RAD) % 360 + 360) % 360;
    const lat = Math.asin(Math.max(-1, Math.min(1, z))) * RAD;
    return [lon, lat];
  }

  function mulMat3Vec(m, v) {
    return [
      m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
      m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
      m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
    ];
  }

  function equatorialToGalactic(raDeg, decDeg) {
    const vGal = mulMat3Vec(EQ_TO_GAL, vecFromSphericalDeg(raDeg, decDeg));
    const [lDeg, bDeg] = sphericalDegFromVec(vGal);
    return { lDeg, bDeg, vec: vGal };
  }

  function galacticToEquatorial(lDeg, bDeg) {
    const vEq = mulMat3Vec(GAL_TO_EQ, vecFromSphericalDeg(lDeg, bDeg));
    const [raDeg, decDeg] = sphericalDegFromVec(vEq);
    return { raDeg, decDeg, vec: vEq };
  }

  // ---------------------------------------------------------------------------
  // Switch 1: Multi-Wavelength Quantum Spectrum (10^-6 eV .. 10^12 eV)
  // ---------------------------------------------------------------------------
  const SPECTRUM_BANDS = [
    {
      id: "hi21",
      logEv: -5.23,
      minLogEv: -6.0,
      maxLogEv: -4.1,
      tier: "pro",
      survey: "HI4PI All-Sky Survey (1420.4 MHz)",
      nameVi: "Hydro Trung tính 21 cm",
      nameEn: "Neutral Hydrogen 21 cm",
      descVi: "Vạch chuyển dịch siêu tinh tế 1420.4 MHz vạch rõ đĩa khí Hydro lạnh dọc mặt phẳng Ngân Hà.",
      descEn: "21 cm hyperfine spin-flip emission (1420.4 MHz) tracing cold atomic HI gas along the Galactic plane.",
      assetKey: "hi21_4k.ktx2",
    },
    {
      id: "cmb",
      logEv: -3.18,
      minLogEv: -4.1,
      maxLogEv: -1.5,
      tier: "free",
      survey: "ESA Planck 2018 (2.725 K)",
      nameVi: "Nền Vi Sóng Vũ Trụ (CMB)",
      nameEn: "Cosmic Microwave Background",
      descVi: "Ánh sáng hóa thạch t = 380.000 năm sau Big Bang (T₀ = 2.7255 K, lưỡng cực ~3.36 mK về hướng Sư Tử).",
      descEn: "Relic radiation from 380,000 yr after the Big Bang (T₀ = 2.7255 K, dipole toward Leo, ΔT/T ~ 10⁻⁵).",
      assetKey: "cmb_planck_4k.ktx2",
    },
    {
      id: "visible",
      logEv: 0.35,
      minLogEv: -1.5,
      maxLogEv: 1.5,
      tier: "free",
      survey: "Gaia DR3 + NASA SVS Optical",
      nameVi: "Ánh Sáng Khả Kiến (Optical)",
      nameEn: "Visible / Optical",
      descVi: "Dải mắt người (380–750 nm) khớp sao catalog Gaia/Hipparcos & NASA Milky Way.",
      descEn: "Human photopic window (380–750 nm) matched to Hipparcos/Gaia catalog and NASA SVS optical sky.",
      assetKey: null,
    },
    {
      id: "xray",
      logEv: 3.0,
      minLogEv: 1.5,
      maxLogEv: 6.0,
      tier: "pro",
      survey: "ROSAT RASS / SRG eROSITA (0.1–2.4 keV)",
      nameVi: "Tia X Toàn Bầu Trời",
      nameEn: "All-Sky Soft X-Ray",
      descVi: "Khí nóng hàng triệu K từ tàn tích siêu tân tinh, nhân thiên hà và bong bóng eROSITA/Loop I.",
      descEn: "Million-kelvin plasma from supernova remnants, X-ray binaries, and the eROSITA North/South Polar Spurs.",
      assetKey: "xray_erosita_4k.ktx2",
    },
    {
      id: "gamma",
      logEv: 9.5,
      minLogEv: 6.0,
      maxLogEv: 12.0,
      tier: "pro",
      survey: "NASA Fermi-LAT (1 GeV – 1 TeV)",
      nameVi: "Tia Gamma & Bong Bóng Fermi",
      nameEn: "Gamma-Ray & Fermi Bubbles",
      descVi: "Tương tác tia vũ trụ quanh mặt phẳng Ngân Hà & cặp bong bóng plasma ±50° từ tâm Sgr A*.",
      descEn: "Inverse-Compton & pion-decay emission along the Galactic plane plus twin ±50° Fermi Bubbles.",
      assetKey: "gamma_fermi_4k.ktx2",
    },
  ];

  function formatSci(val, sig) {
    if (!Number.isFinite(val)) return "—";
    const s = sig || 3;
    const av = Math.abs(val);
    if (av === 0) return "0";
    if (av >= 0.01 && av < 10000) return Number(val.toPrecision(s)).toString();
    const exp = Math.floor(Math.log10(av));
    const man = (val / Math.pow(10, exp)).toFixed(Math.max(1, s - 1));
    return `${man}×10^${exp}`;
  }

  function formatWavelength(m) {
    if (m >= 1) return `${formatSci(m, 3)} m`;
    if (m >= 1e-2) return `${(m * 100).toFixed(2)} cm`;
    if (m >= 1e-6) return `${(m * 1e6).toFixed(2)} μm`;
    if (m >= 1e-9) return `${(m * 1e9).toFixed(1)} nm`;
    if (m >= 1e-12) return `${(m * 1e12).toFixed(2)} pm`;
    return `${(m * 1e15).toFixed(2)} fm`;
  }

  function formatFreq(hz) {
    if (hz >= 1e18) return `${formatSci(hz / 1e18, 3)} EHz`;
    if (hz >= 1e15) return `${formatSci(hz / 1e15, 3)} PHz`;
    if (hz >= 1e12) return `${formatSci(hz / 1e12, 3)} THz`;
    if (hz >= 1e9) return `${(hz / 1e9).toFixed(2)} GHz`;
    if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)} MHz`;
    return `${formatSci(hz, 3)} Hz`;
  }

  function formatEnergy(ev) {
    if (ev >= 1e9) return `${formatSci(ev / 1e9, 3)} GeV`;
    if (ev >= 1e6) return `${formatSci(ev / 1e6, 3)} MeV`;
    if (ev >= 1e3) return `${formatSci(ev / 1e3, 3)} keV`;
    if (ev >= 1) return `${ev.toFixed(2)} eV`;
    if (ev >= 1e-3) return `${(ev * 1e3).toFixed(2)} meV`;
    return `${(ev * 1e6).toFixed(2)} μeV`;
  }

  function spectrumFromLogEv(logEvRaw) {
    const logEv = Math.max(-6.0, Math.min(12.0, Number.isFinite(logEvRaw) ? logEvRaw : 0.35));
    const eEv = Math.pow(10, logEv);
    const eJ = eEv * EV_J;
    const freqHz = eJ / H_PLANCK;
    const wavelengthM = C / freqHz;
    let band = SPECTRUM_BANDS[2];
    let bestD = Infinity;
    for (let i = 0; i < SPECTRUM_BANDS.length; i++) {
      const b = SPECTRUM_BANDS[i];
      if (logEv >= b.minLogEv && logEv <= b.maxLogEv) { band = b; break; }
      const d = Math.abs(logEv - b.logEv);
      if (d < bestD) { bestD = d; band = b; }
    }
    return {
      logEv,
      energyEv: eEv,
      energyLabel: formatEnergy(eEv),
      freqHz,
      freqLabel: formatFreq(freqHz),
      wavelengthM,
      wavelengthLabel: formatWavelength(wavelengthM),
      band,
      isVisible: band.id === "visible",
    };
  }

  // ---------------------------------------------------------------------------
  // Switch 2: Special Relativity (Aberration, Doppler, Non-Double Beaming, 1g)
  // Convention: theta = angle from ship nose to star position (opposite light ray k)
  // ---------------------------------------------------------------------------
  function planckB(lambdaM, tempK) {
    const T = Math.max(10, tempK);
    const x = (H_PLANCK * C) / (lambdaM * KB * T);
    if (x > 700) return 0;
    const denom = Math.exp(x) - 1;
    if (denom <= 0) return 0;
    return 1.0 / (Math.pow(lambdaM, 5) * denom);
  }

  function visibleBandPlanckRatio(T0, delta) {
    const T1 = Math.max(50, Math.min(1e9, T0 * delta));
    const lambdas = [610e-9, 545e-9, 450e-9];
    const wts = [0.28, 0.50, 0.22];
    let num = 0, den = 0;
    for (let i = 0; i < 3; i++) {
      num += wts[i] * planckB(lambdas[i], T1);
      den += wts[i] * planckB(lambdas[i], T0);
    }
    const r0 = den > 0 ? planckB(lambdas[0], T1) / (planckB(lambdas[0], T0) || 1e-30) : 1;
    const g0 = den > 0 ? planckB(lambdas[1], T1) / (planckB(lambdas[1], T0) || 1e-30) : 1;
    const b0 = den > 0 ? planckB(lambdas[2], T1) / (planckB(lambdas[2], T0) || 1e-30) : 1;
    const planckVisRatio = den > 0 ? num / den : 1;
    // Fraction of bolometric radiation remaining inside human optical window [380, 750] nm (~T'^4 normalization)
    const d4 = Math.max(1e-12, Math.pow(delta, 4));
    const photopicFraction = Math.min(1, planckVisRatio / d4);
    // Perceived eye brightness when peak radiation leaves the visible band into EUV/X-ray (> 16,000 K)
    const uvFade = T1 > 16000 ? Math.max(0.015, Math.pow(16000 / T1, 2.5)) : 1.0;
    const perceivedGain = Math.min(3.2, planckVisRatio * uvFade);
    return { r: r0, g: g0, b: b0, lumRatio: planckVisRatio, photopicFraction, perceivedGain, Tprime: T1 };
  }

  function computeRelativisticMetrics(betaRaw, cosTheta, tempK, visibleOnly) {
    const beta = Math.max(0, Math.min(0.999999999999, Number.isFinite(betaRaw) ? betaRaw : 0));
    const gamma = 1 / Math.sqrt(Math.max(1e-16, 1 - beta * beta));
    const ct = Math.max(-1, Math.min(1, cosTheta));
    const cosThetaPrime = (ct + beta) / (1 + beta * ct);
    const delta = gamma * (1 + beta * ct);
    const T0 = Number.isFinite(tempK) ? tempK : 5800;
    const Tprime = delta * T0;
    const vis = visibleBandPlanckRatio(T0, delta);
    let pointFluxRatio, surfaceIntensityRatio;
    if (visibleOnly) {
      // Unnormalized B_lambda(delta*T) already includes phase-space factor; NEVER multiply by delta^4 again.
      surfaceIntensityRatio = vis.perceivedGain;
      pointFluxRatio = vis.perceivedGain;
    } else {
      surfaceIntensityRatio = Math.pow(delta, 4);
      pointFluxRatio = Math.pow(delta, 2);
    }
    return {
      beta,
      gamma,
      cosTheta: ct,
      cosThetaPrime,
      thetaDeg: Math.acos(ct) * RAD,
      thetaPrimeDeg: Math.acos(Math.max(-1, Math.min(1, cosThetaPrime))) * RAD,
      delta,
      T0,
      Tprime,
      planckVisRatio: vis.lumRatio,
      photopicFraction: vis.photopicFraction,
      surfaceIntensityRatio,
      pointFluxRatio,
      visibleOnly: !!visibleOnly,
    };
  }

  function computeRelativisticFlight(distLy, betaRaw, rocket1g) {
    const dLy = Math.max(1e-8, distLy || 1);
    if (rocket1g) return compute1gRocketTrip(dLy);
    const beta = Math.max(0.001, Math.min(0.999999, betaRaw || 0.5));
    const gamma = 1 / Math.sqrt(Math.max(1e-15, 1 - beta * beta));
    const earthYears = dLy / beta;
    const shipYears = earthYears / gamma;
    return {
      mode: "const_beta",
      distLy: dLy,
      beta,
      gamma,
      peakBeta: beta,
      peakGamma: gamma,
      earthYears,
      shipYears,
    };
  }

  // Flip-and-burn relativistic rocket at constant proper acceleration a = 1g
  function compute1gRocketTrip(distLy) {
    const dLy = Math.max(1e-8, distLy || 1);
    const halfD = 0.5 * dLy * LY_M;
    const scaleM = (C * C) / G0; // ~0.9687 ly in meters
    const peakGamma = 1 + halfD / scaleM;
    const peakBeta = peakGamma > 1.000001
      ? Math.sqrt(Math.max(0, 1 - 1 / (peakGamma * peakGamma)))
      : Math.sqrt(2 * (halfD / scaleM));
    const acoshG = Math.log(peakGamma + Math.sqrt(Math.max(0, peakGamma * peakGamma - 1)));
    const shipSec = 2 * (C / G0) * acoshG;
    const sinhVal = Math.sqrt(Math.max(0, peakGamma * peakGamma - 1));
    const earthSec = 2 * (C / G0) * sinhVal;
    return {
      mode: "rocket_1g",
      distLy: dLy,
      beta: peakBeta,
      gamma: peakGamma,
      peakBeta,
      peakGamma,
      shipYears: shipSec / YEAR_S,
      earthYears: earthSec / YEAR_S,
      accelG: 1.0,
    };
  }

  function formatDurationShort(years, lang) {
    const isEn = lang === "en";
    if (!Number.isFinite(years)) return "—";
    if (years >= 1e9) return `${(years / 1e9).toFixed(2)} ${isEn ? "Gyr" : "tỷ năm"}`;
    if (years >= 1e6) return `${(years / 1e6).toFixed(2)} ${isEn ? "Myr" : "tr năm"}`;
    if (years >= 1000) return `${Math.round(years).toLocaleString()} ${isEn ? "yr" : "năm"}`;
    if (years >= 1.5) return `${years.toFixed(1)} ${isEn ? "yr" : "năm"}`;
    const months = years * 12;
    if (months >= 1) return `${months.toFixed(1)} ${isEn ? "mo" : "tháng"}`;
    const days = years * 365.25;
    if (days >= 1) return `${days.toFixed(1)} ${isEn ? "d" : "ngày"}`;
    const hours = days * 24;
    if (hours >= 1) return `${hours.toFixed(1)} ${isEn ? "h" : "giờ"}`;
    return `${(hours * 60).toFixed(1)} ${isEn ? "min" : "phút"}`;
  }

  // ---------------------------------------------------------------------------
  // Switch 3: Nonlinear 1D Schwarzschild LUT (Binet) & Hawking Radiation
  // ---------------------------------------------------------------------------
  function solvePeriapsisU(bRs) {
    const invB2 = 1 / (bRs * bRs);
    let lo = 0.0, hi = 2 / 3;
    for (let i = 0; i < 64; i++) {
      const mid = 0.5 * (lo + hi);
      const val = mid * mid * mid - mid * mid + invB2;
      if (val > 0) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  // Exact Schwarzschild deflection DeltaPhi(b) = 2 * \int_0^{u_p} du / sqrt(b^-2 - u^2 + u^3) - pi
  function schwarzschildDeflection(bRs) {
    if (!Number.isFinite(bRs) || bRs <= B_CRIT) return 12.0;
    if (bRs > 500) return 2.0 / bRs + (15 * Math.PI) / (16 * bRs * bRs);
    const up = solvePeriapsisU(bRs);
    // Substitution u = up * (1 - t^2) completely cancels the turning-point sqrt(up - u) singularity.
    // Composite Gauss-Legendre 8-point over 16 subintervals (128 pts) gives ~1e-13 accuracy.
    const nodes = [0.0950125098, 0.2816035508, 0.4580167777, 0.6178762444, 0.7554044084, 0.8656312024, 0.9445750231, 0.9894009350];
    const wts   = [0.1894506105, 0.1826034150, 0.1691565194, 0.1495959888, 0.1246289713, 0.0951585117, 0.0622535239, 0.0271524594];
    const sub = 16;
    const h = 1 / sub;
    let sum = 0;
    const evalT = (t) => {
      const u = up * (1 - t * t);
      const g = up * (1 - up) + (1 - up) * u - u * u;
      return 1 / Math.sqrt(Math.max(1e-18, g));
    };
    for (let s = 0; s < sub; s++) {
      const a = s * h, mid = a + 0.5 * h, half = 0.5 * h;
      let local = 0;
      for (let k = 0; k < nodes.length; k++) {
        local += wts[k] * (evalT(mid - half * nodes[k]) + evalT(mid + half * nodes[k]));
      }
      sum += local * half;
    }
    const phiTot = 4 * Math.sqrt(up) * sum;
    return Math.max(0, phiTot - Math.PI);
  }

  let _cachedLut = null;
  function buildSchwarzschildLUT(size) {
    const N = size || 512;
    if (_cachedLut && _cachedLut.size === N) return _cachedLut;
    const epsMin = 1e-4;
    const epsMax = 120.0;
    const logMin = Math.log(epsMin);
    const logMax = Math.log(epsMax);
    const maxPhi = 12.0;
    const rgba = new Uint8Array(N * 4);
    const phiArray = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const s = logMin + t * (logMax - logMin);
      const b = B_CRIT + Math.exp(s);
      const dphi = schwarzschildDeflection(b);
      phiArray[i] = dphi;
      const norm = Math.max(0, Math.min(1, dphi / maxPhi));
      // 16-bit RG normalized packing: value = (R + G/255) / 255
      const scaled = norm * 65535;
      const hi = Math.floor(scaled / 256);
      const lo = Math.round(scaled - hi * 256);
      rgba[i * 4] = Math.max(0, Math.min(255, hi));
      rgba[i * 4 + 1] = Math.max(0, Math.min(255, lo));
      rgba[i * 4 + 2] = 0;
      rgba[i * 4 + 3] = 255;
    }
    _cachedLut = { size: N, bCrit: B_CRIT, rPhoton: R_PHOTON, logMin, logMax, maxPhi, rgba, phiArray };
    return _cachedLut;
  }

  function sampleSchwarzschildLUT(bRs, lut) {
    const L = lut || buildSchwarzschildLUT(512);
    if (bRs <= B_CRIT) return L.maxPhi;
    const s = Math.log(bRs - B_CRIT);
    if (s >= L.logMax) return 2.0 / bRs + 2.94524 / (bRs * bRs);
    const u = Math.max(0, Math.min(1, (s - L.logMin) / (L.logMax - L.logMin))) * (L.size - 1);
    const i0 = Math.floor(u), i1 = Math.min(L.size - 1, i0 + 1), f = u - i0;
    return L.phiArray[i0] * (1 - f) + L.phiArray[i1] * f;
  }

  function computeHawking(massSolarRaw) {
    const massSolar = Math.max(1e-26, Number.isFinite(massSolarRaw) ? massSolarRaw : 6.5e9);
    const massKg = massSolar * M_SUN;
    const rsMeters = (2 * G * massKg) / (C * C);
    const rPhotonMeters = R_PHOTON * rsMeters;
    const bCritMeters = B_CRIT * rsMeters;
    const hawkingTempK = (HBAR * Math.pow(C, 3)) / (8 * Math.PI * G * massKg * KB);
    const peakWavelengthM = WIEN_B / hawkingTempK;
    const hawkingPowerW = (HBAR * Math.pow(C, 6)) / (15360 * Math.PI * G * G * massKg * massKg);
    const evapSeconds = (5120 * Math.PI * G * G * Math.pow(massKg, 3)) / (HBAR * Math.pow(C, 4));
    const exceedsGeometricOptics = rsMeters < 400e-9; // R_s smaller than blue-violet 400 nm photon wavelength!
    // Visual glow intensity 0..1 for shader thermal corona when T_H enters observable Kelvin regime
    const logT = Math.log10(Math.max(1e-30, hawkingTempK));
    const thermalGlow = Math.max(0, Math.min(1, (logT - 2.0) / 5.0));
    return {
      massSolar,
      massKg,
      rsMeters,
      rsKm: rsMeters / 1000,
      rPhotonMeters,
      bCritMeters,
      hawkingTempK,
      peakWavelengthM,
      peakWavelengthLabel: formatWavelength(peakWavelengthM),
      hawkingPowerW,
      evapYears: evapSeconds / YEAR_S,
      exceedsGeometricOptics,
      thermalGlow,
    };
  }

  // ---------------------------------------------------------------------------
  // Quantum Core Limits (Gamow Peak, Chandrasekhar, TOV) & Epochs (VSOP / HR Track)
  // ---------------------------------------------------------------------------
  function getQuantumCoreData(obj, lang) {
    const isEn = lang === "en";
    if (!obj) return null;
    const t = obj.type;
    if (t !== "star" && t !== "blackhole" && obj.id !== "Sun") return null;

    let massSun = obj.bh && obj.bh.massSun ? obj.bh.massSun : 1.0;
    let coreTempMK = 15.7; // Sun core 15.7 MK
    let reactionVi = "Chuỗi p–p (H → He)";
    let reactionEn = "p–p chain (H → He)";
    let z1 = 1, z2 = 1, mu = 0.5;

    if (obj.id === "Betelgeuse" || obj.id === "Rigel" || obj.id === "Antares") {
      massSun = obj.id === "Betelgeuse" ? 16.5 : 21;
      coreTempMK = 600;
      reactionVi = "Đốt Carbon / Neon → Lõi Sắt";
      reactionEn = "Carbon/Neon shell → Iron core";
      z1 = 6; z2 = 6; mu = 6;
    } else if (obj.id === "Sirius") {
      massSun = 2.06; coreTempMK = 22;
      reactionVi = "Chu trình CNO (H → He)"; reactionEn = "CNO cycle (H → He)";
      z1 = 1; z2 = 6; mu = 12 / 13;
    } else if (obj.id === "Proxima") {
      massSun = 0.122; coreTempMK = 5.5;
    } else if (t === "blackhole") {
      massSun = (obj.bh && obj.bh.massSun) || 10;
      coreTempMK = 0;
    }

    // Gamow Peak E_0 = 1.22 * (Z1^2 Z2^2 mu T_6^2)^(1/3) keV
    const gamowKev = coreTempMK > 0
      ? 1.22 * Math.pow(z1 * z1 * z2 * z2 * mu * coreTempMK * coreTempMK, 1 / 3)
      : 0;
    const thermalKev = coreTempMK * 0.08617; // k_B T in keV
    let thresholdVi, thresholdEn;
    if (t === "blackhole" || massSun > 2.3) {
      thresholdVi = "Vượt giới hạn TOV (~2.1–2.3 M☉) → Sụp đổ thành Hố đen";
      thresholdEn = "Exceeds TOV limit (~2.1–2.3 M☉) → Collapses to Black Hole";
    } else if (massSun > 1.44) {
      thresholdVi = "Vượt giới hạn Chandrasekhar (1.44 M☉), dưới TOV → Sao Neutron nếu lõi > 1.44 M☉";
      thresholdEn = "Above Chandrasekhar (1.44 M☉), below TOV → Neutron Star if core > 1.44 M☉";
    } else {
      thresholdVi = "Dưới giới hạn Chandrasekhar (1.44 M☉) → Áp suất suy biến electron giữ làm Sao Lùn Trắng";
      thresholdEn = "Below Chandrasekhar limit (1.44 M☉) → Electron degeneracy pressure halts collapse (White Dwarf)";
    }
    return {
      massSun,
      coreTempMK,
      gamowKev,
      thermalKev,
      tunnelRatio: thermalKev > 0 ? gamowKev / thermalKev : 0,
      reaction: isEn ? reactionEn : reactionVi,
      chandrasekharMsun: 1.44,
      tovRangeMsun: "2.1–2.3 M☉",
      thresholdNote: isEn ? thresholdEn : thresholdVi,
    };
  }

  function getEpochPhysics(yearOffset, cosmicEpochYears, lang) {
    const isEn = lang === "en";
    const absYr = Math.abs(yearOffset || 0);
    const cosYr = cosmicEpochYears || 0;
    const isRedGiantTrack = cosYr >= 3.5e9;
    if (isRedGiantTrack) {
      const f = Math.max(0, Math.min(1, (cosYr - 3.5e9) / 1.5e9));
      const radiusSolar = 1 + f * 189;     // up to ~190 R_sun along MESA RGB track
      const tempK = Math.round(5772 - f * 2672); // 5772 K -> 3100 K
      const lumSolar = Math.round(1 + f * 2299);
      const massSun = Number((1.0 - f * 0.28).toFixed(2));
      const earthOrbitAu = Number((1.0 / massSun).toFixed(2)); // Adiabatic orbital expansion a*M = const -> ~1.39 AU
      return {
        model: "HR_MESA",
        badge: isEn ? "MESA HR Track (+5 Gyr)" : "Đường Tiến Hóa HR (+5 Tỷ Năm)",
        note: isEn
          ? `Red Giant Branch: R☉ ≈ ${Math.round(radiusSolar)} R☉, Teff ≈ ${tempK} K, L ≈ ${lumSolar} L☉; solar wind mass loss (M ≈ ${massSun} M☉) expands Earth's orbit to ~${earthOrbitAu} AU.`
          : `Nhánh Khổng Lồ Đỏ: R☉ ≈ ${Math.round(radiusSolar)} R☉, Teff ≈ ${tempK} K, L ≈ ${lumSolar} L☉; mất khối lượng gió sao (M ≈ ${massSun} M☉) nới quỹ đạo Trái Đất lên ~${earthOrbitAu} AU.`,
        isRedGiant: true,
        radiusSolar,
        tempK,
        lumSolar,
        massSun,
        earthOrbitAu,
      };
    }
    if (cosYr !== 0) {
      return {
        model: "SECULAR_GAL",
        badge: isEn ? "Secular / Galactic Orbit" : "Quỹ đạo Trường kỳ / Ngân Hà",
        note: isEn
          ? "Multi-million-year cosmic epoch: solar-system orbits use secular precession; nearby stars drift via Gaia 3D space velocity."
          : "Kỷ nguyên hàng triệu–tỷ năm: hành tinh dùng nghiệm trường kỳ; các sao trôi theo vận tốc không gian Gaia 3D.",
        isRedGiant: false,
      };
    }
    if (absYr <= 4000) {
      return {
        model: "VSOP87",
        badge: "VSOP87 [-2000, +6000]",
        note: isEn
          ? "High-precision VSOP87 planetary ephemeris + J2000 IAU axial precession + Gaia proper motion."
          : "Lịch thiên văn chính xác cao VSOP87 + Tuế sai trục Trái Đất + chuyển động riêng Gaia.",
        isRedGiant: false,
      };
    }
    return {
      model: "VSOP2013_SECULAR",
      badge: isEn ? "VSOP2013 / Secular Fallback" : "VSOP2013 / Nghiệm Trường Kỳ",
      note: isEn
        ? "Outside VSOP87 [-2000, +6000] window: switched to long-term secular elements + Laskar precession."
        : "Ngoài cửa sổ VSOP87 [-2000, +6000]: chuyển sang nghiệm trường kỳ dài hạn & tuế sai phi tuyến.",
      isRedGiant: false,
    };
  }

  function getEquationsPayload(obj, physState, lang) {
    const isEn = lang === "en";
    const ps = physState || {};
    const beta = Math.max(0.01, Math.min(0.9999, ps.relBeta || 0.9));
    const rel = computeRelativisticMetrics(beta, 1.0, 5800, !!ps.relVisibleOnly);
    const bhMass = (obj && obj.bh && obj.bh.massSun) || ps.bhMassSolar || 6.5e9;
    const hk = computeHawking(bhMass);
    const qc = getQuantumCoreData(obj, lang);
    const spec = spectrumFromLogEv(ps.specLogEv != null ? ps.specLogEv : 0.35);

    const blocks = [
      {
        id: "relativity",
        title: isEn ? "1. Relativistic Aberration, Doppler & Beaming" : "1. Quang Sai, Dịch Chuyển Doppler & Relativistic Beaming",
        convention: isEn
          ? "Angle θ: from ship nose to star direction (opposite incoming photon k̂)."
          : "Quy ước góc θ: góc từ mũi tàu tới vị trí sao (ngược chiều tia sáng k̂).",
        formulas: [
          `γ = 1 / √(1 − β²) = ${rel.gamma >= 1e3 ? formatSci(rel.gamma, 4) : rel.gamma.toFixed(3)}   (β = ${beta.toFixed(4)})`,
          "cos θ′ = (cos θ + β) / (1 + β cos θ)",
          `δ = ν′/ν = γ(1 + β cos θ)   |   δ_nose = ${rel.delta >= 1e3 ? formatSci(rel.delta, 3) : rel.delta.toFixed(2)}   |   T′ = δ·T`,
          ps.relVisibleOnly
            ? "Visible Band: ∫ B_λ(λ, δT) V(λ) dλ  (no extra δ⁴ factor!)"
            : "Bolometric: I′ = δ⁴ I (diffuse)   |   F′ = δ² F (point stars)",
        ],
        source: "Einstein (1905) Special Relativity + Planck Blackbody Radiance",
      },
      {
        id: "schwarzschild",
        title: isEn ? "2. Schwarzschild Geodesics (1D Nonlinear LUT) & Hawking" : "2. Trắc Địa Schwarzschild (LUT 1D Phi Tuyến) & Hawking",
        convention: isEn
          ? "Photons satisfy Binet equation u″ + u = (3/2) R_s u² with u = R_s / r."
          : "Phương trình Binet u″ + u = (3/2) R_s u² (u = R_s / r), lấy mẫu theo ln(b − b_crit).",
        formulas: [
          `r_ph = 1.5 R_s   |   b_crit = (3√3 / 2) R_s ≈ 2.598 R_s   (R_s = ${formatSci(hk.rsMeters, 3)} m)`,
          "Δφ(b) = 2 ∫₀^{u_p} du / √(b⁻² − u² + u³) − π",
          `T_H = ħc³ / (8π G M k_B) = ${formatSci(hk.hawkingTempK, 3)} K   (λ_peak ≈ ${hk.peakWavelengthLabel})`,
        ],
        source: "Schwarzschild (1916), Hawking (1974), EHT Collaboration",
      },
      {
        id: "spectrum",
        title: isEn ? "3. Multi-Wavelength Coordinate Transform" : "3. Phổ Lượng Tử & Chuyển Hệ Tọa Độ Thiên Văn",
        convention: isEn
          ? "Galactic (l, b) maps multiplied by exact IAU 3×3 matrix into ICRS J2000 stars."
          : "Nhân ma trận chuyển hệ ICRS (J2000) ↔ Galactic chuẩn IAU khớp 100% sao Gaia & tâm Sgr A*.",
        formulas: [
          `E = hν = hc/λ = ${spec.energyLabel}   |   ν = ${spec.freqLabel}   |   λ = ${spec.wavelengthLabel}`,
          "v_gal = R_IAU(ICRS→Gal) · v_ICRS   |   Sgr A* at (l = 0°, b = 0°)",
        ],
        source: `${spec.band.survey} • Gaia DR3 • Planck 2018`,
      },
    ];

    if (qc) {
      blocks.push({
        id: "quantum_core",
        title: isEn ? "4. Quantum Stellar Core & Degeneracy Limits" : "4. Lõi Sao Lượng Tử & Giới Hạn Suy Biến",
        convention: isEn
          ? `Model for ${obj.en || obj.id} (M ≈ ${qc.massSun} M☉).`
          : `Thông số lượng tử cho ${obj.vi || obj.id} (M ≈ ${qc.massSun} M☉).`,
        formulas: [
          `Gamow Peak E₀ = 1.22 (Z₁² Z₂² μ T₆²)^(1/3) = ${qc.gamowKev ? qc.gamowKev.toFixed(2) + " keV" : "Event Horizon"}`,
          "Chandrasekhar Limit M_Ch ≈ 1.44 M☉   |   TOV Limit M_TOV ≈ 2.1–2.3 M☉",
          qc.thresholdNote,
        ],
        source: "Gamow (1928), Chandrasekhar (1931), Tolman-Oppenheimer-Volkoff (1939), MESA",
      });
    }

    return {
      title: isEn ? "Astrophysics Equations & Data Provenance" : "Công Thức Vật Lý & Nguồn Dữ Liệu",
      blocks,
      epoch: getEpochPhysics(ps.yearOffset, ps.cosmicEpochYears, lang),
    };
  }

  // ---------------------------------------------------------------------------
  // 5 One-Tap Guided Physics Missions (Blueprint Section 1.3)
  // ---------------------------------------------------------------------------
  const GUIDED_MISSIONS = [
    {
      id: "proxima_rel",
      tier: "free",
      badgeVi: "MIỄN PHÍ",
      badgeEn: "FREE PREVIEW",
      titleVi: "Đạp ga 0.85c–0.99c tới Proxima Centauri (7 tháng)",
      titleEn: "Blast at 0.85c–0.99c to Proxima Centauri (~7 Months)",
      subVi: "Bật Quang sai tương đối tính, Dịch chuyển Doppler & hai đồng hồ τ / t",
      subEn: "Experience aberration, Doppler blueshift, and live τ vs Earth t clocks",
      targetId: "Proxima",
      mode: "cockpit3d",
      beta: 0.99,
      betaFree: 0.85,
      rocket1g: false,
      visibleOnly: true,
      audio: "off",
    },
    {
      id: "orion_09999c",
      tier: "pro",
      badgeVi: "PRO",
      badgeEn: "PRO",
      titleVi: "Tới Tinh vân Orion (1.344 ly) trong 19 năm tàu ở 0.9999c",
      titleEn: "Reach Orion Nebula (1,344 ly) in 19 Ship Years at 0.9999c",
      subVi: "Kiểm chứng sao phía trước dịch sang UV mờ đi khi bật Visible Band",
      subEn: "Toggle Visible vs Bolometric to see blueshifted stars fade in UV",
      targetId: "M42",
      mode: "cockpit3d",
      beta: 0.9999,
      rocket1g: false,
      visibleOnly: true,
      audio: "off",
    },
    {
      id: "andromeda_1g",
      tier: "pro",
      badgeVi: "PRO",
      badgeEn: "PRO",
      titleVi: "1g Rocket: Bay tới Andromeda (2,54 triệu ly) trong 28 năm tàu",
      titleEn: "1g Rocket: Andromeda (2.54 Mly) in 28.6 Ship Years",
      subVi: "Gia tốc riêng không đổi 1g tới đỉnh γ ≈ 1.3 × 10⁶ rồi hãm phanh ngược",
      subEn: "Constant 1g flip-and-burn brachistochrone reaching peak γ ≈ 1.3 × 10⁶",
      targetId: "M31",
      mode: "cockpit3d",
      beta: 0.9999,
      rocket1g: true,
      visibleOnly: false,
      audio: "ambient",
    },
    {
      id: "multi_fermi_cmb",
      tier: "free",
      badgeVi: "CMB FREE • GAMMA PRO",
      badgeEn: "CMB FREE • GAMMA PRO",
      titleVi: "Kính Đa bước sóng: Vết tích Big Bang (CMB) & Bong bóng Fermi",
      titleEn: "Multi-Wavelength Sky: Big Bang CMB & Fermi Bubbles",
      subVi: "Chuyển từ Planck CMB 2.725 K (Free) sang tia Gamma Fermi ±50° (Pro)",
      subEn: "Switch between Planck 2.725 K CMB (Free) and ±50° Fermi-LAT Gamma (Pro)",
      targetId: "SgrA",
      mode: "globe3d",
      logEv: -3.18,
      logEvPro: 9.5,
      audio: "crab",
    },
    {
      id: "solar_red_giant_5gyr",
      tier: "free",
      badgeVi: "MIỄN PHÍ",
      badgeEn: "FREE",
      titleVi: "Nhảy tới +5 tỷ năm: Mặt Trời hóa Sao Khổng Lồ Đỏ (HR Track)",
      titleEn: "Jump to +5 Gyr: Solar Red Giant Branch (MESA HR Track)",
      subVi: "Ngắm Mặt Trời phồng ~190 R☉, lạnh còn ~3.100 K và nới quỹ đạo Trái Đất",
      subEn: "Inspect the ~190 R☉, 3,100 K Red Giant Sun and expanded 1.39 AU Earth orbit",
      targetId: "Sun",
      mode: "orbit3d",
      cosmicEpochYears: 5e9,
      audio: "off",
    },
    {
      id: "bh_lensing_milkyway",
      tier: "free",
      badgeVi: "MIỄN PHÍ",
      badgeEn: "FREE",
      titleVi: "Lao sát Hố đen Schwarzschild uốn cong Dải Ngân Hà",
      titleEn: "Orbit Schwarzschild Black Hole Lensing the Milky Way",
      subVi: "LUT phi tuyến ln(b − b_crit) mượt 120 FPS kèm vòng Einstein & bóng b_crit",
      subEn: "Nonlinear log(b − b_crit) 1D LUT showing Einstein rings and 2.598 R_s shadow",
      targetId: "SgrA",
      mode: "orbit3d",
      bhMassSolar: 4.3e6,
      audio: "gw",
    },
  ];

  const api = {
    CONSTANTS: { C, G, HBAR, H_PLANCK, KB, EV_J, M_SUN, LY_M, YEAR_S, AU_M, G0, B_CRIT, R_PHOTON },
    EQ_TO_GAL,
    GAL_TO_EQ,
    equatorialToGalactic,
    galacticToEquatorial,
    SPECTRUM_BANDS,
    spectrumFromLogEv,
    visibleBandPlanckRatio,
    computeRelativisticMetrics,
    computeRelativisticFlight,
    compute1gRocketTrip,
    formatDurationShort,
    formatSci,
    formatWavelength,
    formatFreq,
    formatEnergy,
    schwarzschildDeflection,
    buildSchwarzschildLUT,
    sampleSchwarzschildLUT,
    computeHawking,
    getQuantumCoreData,
    getEpochPhysics,
    getEquationsPayload,
    GUIDED_MISSIONS,
  };

  if (global) global.SkyPhysicsCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
