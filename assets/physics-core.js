/* ==========================================================================
   SKYWARD v3.2 — Pure Physics Core (Special Relativity, Schwarzschild LUT,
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

  // Exact IAU 1958 / Hipparcos J2000 (ICRS) <-> Galactic orthogonal rotation matrix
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

  // Sgr A* J2000 ICRS coordinates: RA = 17h45m40.04s (266.41684 deg), Dec = -29d00m28.1s (-29.00781 deg)
  const SGR_A_RA_DEG = 266.41684;
  const SGR_A_DEC_DEG = -29.00781;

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

  const SGR_A_GAL = equatorialToGalactic(SGR_A_RA_DEG, SGR_A_DEC_DEG);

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
      descVi: "Dải mắt người (380–750 nm) đối chiếu danh mục sao Hipparcos/Gaia & bản đồ Ngân Hà NASA.",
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
      descVi: "Tương tác tia vũ trụ quanh mặt phẳng Ngân Hà & cặp bong bóng plasma ±50° quanh tâm Ngân Hà.",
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
    if (!Number.isFinite(m) || m <= 0) return "—";
    if (m >= 1) return `${formatSci(m, 3)} m`;
    if (m >= 1e-2) return `${(m * 100).toFixed(2)} cm`;
    if (m >= 1e-6) return `${(m * 1e6).toFixed(2)} μm`;
    if (m >= 1e-9) return `${(m * 1e9).toFixed(1)} nm`;
    if (m >= 1e-12) return `${(m * 1e12).toFixed(2)} pm`;
    return `${(m * 1e15).toFixed(2)} fm`;
  }

  function formatFreq(hz) {
    if (!Number.isFinite(hz) || hz <= 0) return "—";
    if (hz >= 1e18) return `${formatSci(hz / 1e18, 3)} EHz`;
    if (hz >= 1e15) return `${formatSci(hz / 1e15, 3)} PHz`;
    if (hz >= 1e12) return `${formatSci(hz / 1e12, 3)} THz`;
    if (hz >= 1e9) return `${(hz / 1e9).toFixed(2)} GHz`;
    if (hz >= 1e6) return `${(hz / 1e6).toFixed(2)} MHz`;
    return `${formatSci(hz, 3)} Hz`;
  }

  function formatEnergy(ev) {
    if (!Number.isFinite(ev) || ev <= 0) return "—";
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
  // Switch 2: Special Relativity (Aberration, Doppler, CIE Photopic Beaming, 1g)
  // Convention: theta = angle from ship nose to star position (opposite light ray k)
  // ---------------------------------------------------------------------------
  // CIE 1931/1924 Photopic V(lambda) sampled at 20 nm steps from 380 nm to 720 nm
  const CIE_PHOTOPIC_NODES = [
    [380e-9, 0.000039],
    [400e-9, 0.000396],
    [420e-9, 0.004000],
    [440e-9, 0.023000],
    [460e-9, 0.060000],
    [480e-9, 0.139020],
    [500e-9, 0.323000],
    [520e-9, 0.710000],
    [540e-9, 0.954000],
    [560e-9, 0.995000],
    [580e-9, 0.870000],
    [600e-9, 0.631000],
    [620e-9, 0.381000],
    [640e-9, 0.175000],
    [660e-9, 0.061000],
    [680e-9, 0.017000],
    [700e-9, 0.004102],
    [720e-9, 0.001047],
  ];

  function planckB(lambdaM, tempK) {
    const T = Math.max(10, tempK);
    const x = (H_PLANCK * C) / (lambdaM * KB * T);
    if (x > 700) return 0;
    const denom = Math.exp(x) - 1;
    if (denom <= 0) return 0;
    return 1.0 / (Math.pow(lambdaM, 5) * denom);
  }

  function visibleBandPlanckRatio(T0, delta) {
    const T1 = Math.max(20, Math.min(1e9, T0 * delta));
    if (Math.abs(delta - 1) < 1e-12) {
      return { r: 1, g: 1, b: 1, lumRatio: 1, photopicFraction: 1, perceivedGain: 1, Tprime: T0 };
    }
    let num = 0, den = 0;
    for (let i = 0; i < CIE_PHOTOPIC_NODES.length; i++) {
      const [lam, vLam] = CIE_PHOTOPIC_NODES[i];
      num += vLam * planckB(lam, T1);
      den += vLam * planckB(lam, T0);
    }
    const r0 = planckB(610e-9, T1) / (planckB(610e-9, T0) || 1e-30);
    const g0 = planckB(545e-9, T1) / (planckB(545e-9, T0) || 1e-30);
    const b0 = planckB(450e-9, T1) / (planckB(450e-9, T0) || 1e-30);
    const planckVisRatio = den > 0 ? num / den : 1;
    const d4 = Math.max(1e-12, Math.pow(delta, 4));
    const photopicFraction = Math.min(1, planckVisRatio / d4);
    // Unresolved point-source flux scales with solid-angle aberration dOmega' = delta^-2 dOmega
    const pointVisibleRatio = planckVisRatio / Math.max(1e-12, delta * delta);
    return {
      r: r0,
      g: g0,
      b: b0,
      lumRatio: planckVisRatio,
      photopicFraction,
      perceivedGain: pointVisibleRatio,
      Tprime: T1,
    };
  }

  function computeRelativisticMetrics(betaRaw, cosTheta, tempK, visibleOnly) {
    const beta = Math.max(0, Math.min(0.999999999999, Number.isFinite(betaRaw) ? betaRaw : 0));
    const ct = Math.max(-1, Math.min(1, Number.isFinite(cosTheta) ? cosTheta : 1));
    const T0 = Number.isFinite(tempK) && tempK > 0 ? tempK : 5800;
    if (beta === 0) {
      return {
        beta: 0,
        gamma: 1,
        cosTheta: ct,
        cosThetaPrime: ct,
        thetaDeg: Math.acos(ct) * RAD,
        thetaPrimeDeg: Math.acos(ct) * RAD,
        delta: 1,
        T0,
        Tprime: T0,
        planckVisRatio: 1,
        photopicFraction: 1,
        surfaceIntensityRatio: 1,
        pointFluxRatio: 1,
        visibleOnly: !!visibleOnly,
      };
    }
    const gamma = 1 / Math.sqrt(Math.max(1e-16, 1 - beta * beta));
    const cosThetaPrime = (ct + beta) / (1 + beta * ct);
    const delta = gamma * (1 + beta * ct);
    const Tprime = delta * T0;
    const vis = visibleBandPlanckRatio(T0, delta);
    let pointFluxRatio, surfaceIntensityRatio;
    if (visibleOnly) {
      // Surface radiance in eye band integrates V(lambda)*B_lambda(delta*T_0) without extra delta^4;
      // unresolved point-source flux additionally picks up solid-angle aberration dOmega' = delta^-2 dOmega.
      surfaceIntensityRatio = vis.lumRatio;
      pointFluxRatio = vis.lumRatio / Math.max(1e-12, delta * delta);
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
    const dLy = Number.isFinite(distLy) && distLy >= 0 ? distLy : 1;
    if (rocket1g) return compute1gRocketTrip(dLy);
    const beta = Number.isFinite(betaRaw) ? Math.max(0, Math.min(0.999999, betaRaw)) : 0;
    if (beta === 0) {
      return {
        mode: "const_beta",
        distLy: dLy,
        beta: 0,
        gamma: 1,
        peakBeta: 0,
        peakGamma: 1,
        stationary: dLy > 0,
        earthYears: dLy > 0 ? Infinity : 0,
        shipYears: dLy > 0 ? Infinity : 0,
      };
    }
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
      stationary: false,
      earthYears,
      shipYears,
    };
  }

  // Flip-and-burn relativistic rocket at constant proper acceleration a = 1g
  function compute1gRocketTrip(distLy) {
    const dLy = Number.isFinite(distLy) && distLy > 0 ? distLy : 1;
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
      stationary: false,
      shipYears: shipSec / YEAR_S,
      earthYears: earthSec / YEAR_S,
      accelG: 1.0,
    };
  }

  // SKY-152: Vietnamese decimal comma and thousands dot; "1,344 năm" would read as one and a third there
  function formatDurationShort(years, lang) {
    const text = durationText(years, lang);
    return lang === "en" ? text : text.replace(/^\d+[.,\d]*/, (n) => (/,\d{3}/.test(n) ? n.replace(/,/g, ".") : n.replace(".", ",")));
  }
  function durationText(years, lang) {
    const isEn = lang === "en";
    if (years === Infinity) return isEn ? "∞ (stationary)" : "∞ (đứng yên)";
    if (!Number.isFinite(years) || years < 0) return "—";
    if (years === 0) return isEn ? "0 min" : "0 phút";
    if (years >= 1e9) return `${(years / 1e9).toFixed(2)} ${isEn ? "Gyr" : "tỷ năm"}`;
    if (years >= 1e6) return `${(years / 1e6).toFixed(2)} ${isEn ? "Myr" : "tr năm"}`;
    if (years >= 1000) return `${Math.round(years).toLocaleString("en-US")} ${isEn ? "yr" : "năm"}`;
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

  // Exact Schwarzschild deflection DeltaPhi(b_tilde) = 2 * \int_0^{u_p} du / sqrt(b_tilde^-2 - u^2 + u^3) - pi
  function schwarzschildDeflection(bRs) {
    if (!Number.isFinite(bRs) || bRs <= B_CRIT) return 12.0;
    if (bRs > 500) return 2.0 / bRs + (15 * Math.PI) / (16 * bRs * bRs);
    const up = solvePeriapsisU(bRs);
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
    const massSolar = Number.isFinite(massSolarRaw) && massSolarRaw > 0
      ? Math.max(1e-26, massSolarRaw)
      : 4.3e6;
    const massKg = massSolar * M_SUN;
    const rsMeters = (2 * G * massKg) / (C * C);
    const rPhotonMeters = R_PHOTON * rsMeters;
    const bCritMeters = B_CRIT * rsMeters;
    const hawkingTempK = (HBAR * Math.pow(C, 3)) / (8 * Math.PI * G * massKg * KB);
    const peakWavelengthM = WIEN_B / hawkingTempK;
    const hawkingPowerW = (HBAR * Math.pow(C, 6)) / (15360 * Math.PI * G * G * massKg * massKg);
    const evapSeconds = (5120 * Math.PI * G * G * Math.pow(massKg, 3)) / (HBAR * Math.pow(C, 4));
    const exceedsGeometricOptics = rsMeters < 400e-9;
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
  const STELLAR_CORE_MODELS = {
    Sun: {
      massSun: 1.0,
      coreTempMK: 15.7,
      z1: 1,
      z2: 1,
      mu: 0.5,
      reactionVi: "Chuỗi p–p (H → He)",
      reactionEn: "p–p chain (H → He)",
      fate: "white_dwarf",
      dataKind: "theoretical_model",
      source: "Standard Solar Model (Bahcall / Serenelli)",
    },
    Proxima: {
      massSun: 0.122,
      coreTempMK: 5.5,
      z1: 1,
      z2: 1,
      mu: 0.5,
      reactionVi: "Chuỗi p–p đối lưu toàn phần (H → He)",
      reactionEn: "Fully convective p–p chain (H → He)",
      fate: "white_dwarf",
      dataKind: "theoretical_model",
      source: "Low-mass M5.5Ve stellar structure model",
    },
    Sirius: {
      massSun: 2.06,
      coreTempMK: 22.0,
      z1: 1,
      z2: 7,
      mu: 14 / 15, // Bottleneck reaction 14N(p, gamma)15O
      reactionVi: "Chu trình CNO — nút thắt ¹⁴N(p,γ)¹⁵O (H → He)",
      reactionEn: "CNO cycle — ¹⁴N(p,γ)¹⁵O bottleneck (H → He)",
      fate: "white_dwarf", // 2.06 M_sun star sheds envelope -> CO White Dwarf < 1.44 M_sun
      dataKind: "theoretical_model",
      source: "A1V Main-Sequence Model (Adelman 2004; Liebert et al. 2005)",
    },
    Betelgeuse: {
      massSun: 16.5,
      coreTempMK: 600,
      z1: 6,
      z2: 6,
      mu: 6,
      reactionVi: "Đốt Carbon / Neon tiến hóa muộn (minh họa lõi)",
      reactionEn: "Late-stage Carbon/Neon burning (illustrative core model)",
      fate: "neutron_star_or_bh",
      dataKind: "illustrative",
      source: "Joyce et al. (2020) / MESA massive-star core-collapse track",
    },
    Rigel: {
      massSun: 21.0,
      coreTempMK: 180,
      z1: 2,
      z2: 2,
      mu: 2,
      reactionVi: "Đốt Heli vùng vỏ/lõi sao siêu khổng lồ xanh B8Ia (minh họa)",
      reactionEn: "He-burning B8Ia supergiant model (illustrative)",
      fate: "massive_sn",
      dataKind: "illustrative",
      source: "Przybilla et al. (2006) / massive star evolutionary track",
    },
    Antares: {
      massSun: 12.0,
      coreTempMK: 200,
      z1: 2,
      z2: 6,
      mu: 3,
      reactionVi: "Đốt Heli / Carbon sao siêu khổng lồ đỏ M1.5Iab (minh họa)",
      reactionEn: "He/C-burning M1.5Iab supergiant model (illustrative)",
      fate: "neutron_star_or_bh",
      dataKind: "illustrative",
      source: "Ohnaka et al. (2013) / MESA supergiant model",
    },
  };

  function getQuantumCoreData(obj, lang) {
    const isEn = lang === "en";
    if (!obj) return null;
    const t = obj.type;
    if (t !== "star" && t !== "blackhole" && obj.id !== "Sun") return null;

    if (t === "blackhole") {
      const hasBh = Boolean(obj.bh && Number.isFinite(obj.bh.massSun));
      const massSun = hasBh ? obj.bh.massSun : 10;
      return {
        hasSpecificModel: hasBh,
        dataKind: hasBh ? "observed" : "theoretical_model",
        massSun,
        coreTempMK: 0,
        z1: 0,
        z2: 0,
        mu: 0,
        gamowKev: 0,
        thermalKev: 0,
        tunnelRatio: 0,
        reaction: isEn ? "Event Horizon (no nuclear fusion core)" : "Chân trời sự kiện (không có lõi nhiệt hạch)",
        chandrasekharMsun: 1.44,
        tovRangeMsun: "2.1–2.3 M☉",
        thresholdNote: isEn
          ? "Compact remnant exceeds Tolman–Oppenheimer–Volkoff limit (M_TOV ≈ 2.1–2.3 M☉) → Gravitational collapse to Black Hole."
          : "Thiên thể đặc vượt giới hạn Tolman–Oppenheimer–Volkoff (M_TOV ≈ 2,1–2,3 M☉) → Sụp đổ thành Hố đen.",
        source: obj.discovererEn || "Schwarzschild / EHT / Gaia",
      };
    }

    const spec = STELLAR_CORE_MODELS[obj.id];
    if (!spec) {
      return {
        hasSpecificModel: false,
        dataKind: "illustrative",
        massSun: null,
        coreTempMK: null,
        z1: null,
        z2: null,
        mu: null,
        gamowKev: 0,
        thermalKev: 0,
        tunnelRatio: 0,
        reaction: isEn
          ? "No star-specific interior model in local catalog"
          : "Chưa có mô hình lõi riêng cho ngôi sao này trong danh mục cục bộ",
        chandrasekharMsun: 1.44,
        tovRangeMsun: "2.1–2.3 M☉",
        thresholdNote: isEn
          ? "Reference remnant limits only (White Dwarf M_Ch ≈ 1.44 M☉; Neutron Star M_TOV ≈ 2.1–2.3 M☉). Solar core numbers are not substituted here."
          : "Chỉ hiển thị giới hạn tàn dư tham chiếu (Sao lùn trắng M_Ch ≈ 1,44 M☉; Sao neutron M_TOV ≈ 2,1–2,3 M☉); không gán số liệu lõi Mặt Trời cho sao khác.",
        source: "Chandrasekhar (1931), Tolman–Oppenheimer–Volkoff (1939)",
      };
    }

    const gamowKev = 1.22 * Math.pow(spec.z1 * spec.z1 * spec.z2 * spec.z2 * spec.mu * spec.coreTempMK * spec.coreTempMK, 1 / 3);
    const thermalKev = spec.coreTempMK * 0.08617;
    let thresholdVi, thresholdEn;
    if (spec.fate === "white_dwarf") {
      thresholdVi = `Khối lượng sao ban đầu M★ ≈ ${spec.massSun} M☉ (< 8 M☉): thổi vỏ tạo tinh vân hành tinh, để lại Sao Lùn Trắng có lõi dưới giới hạn Chandrasekhar (1,44 M☉).`;
      thresholdEn = `Initial stellar mass M★ ≈ ${spec.massSun} M☉ (< 8 M☉): sheds outer envelope and leaves a White Dwarf below the Chandrasekhar limit (1.44 M☉).`;
    } else if (spec.fate === "neutron_star_or_bh") {
      thresholdVi = `Sao khối lượng lớn M★ ≈ ${spec.massSun} M☉ (8–20 M☉): tiến hóa thành siêu tân tinh suy sụp lõi; nếu khối lượng lõi tàn dư vượt M_Ch (1,44 M☉) nhưng dưới M_TOV (~2,1–2,3 M☉) sẽ thành Sao Neutron.`;
      thresholdEn = `Massive star M★ ≈ ${spec.massSun} M☉ (8–20 M☉): undergoes core-collapse supernova; degenerate core between M_Ch (1.44 M☉) and M_TOV (~2.1–2.3 M☉) forms a Neutron Star.`;
    } else {
      thresholdVi = `Sao rất lớn M★ ≈ ${spec.massSun} M☉ (≥ 20 M☉): siêu tân tinh suy sụp lõi, tàn dư thành Sao Neutron hoặc Hố đen tùy mất khối lượng và bồi tụ ngược quanh ngưỡng M_TOV (~2,1–2,3 M☉).`;
      thresholdEn = `Very massive star M★ ≈ ${spec.massSun} M☉ (≥ 20 M☉): core-collapse supernova leaving a Neutron Star or Black Hole depending on mass loss and fallback relative to M_TOV (~2.1–2.3 M☉).`;
    }

    return {
      hasSpecificModel: true,
      dataKind: spec.dataKind,
      massSun: spec.massSun,
      coreTempMK: spec.coreTempMK,
      z1: spec.z1,
      z2: spec.z2,
      mu: spec.mu,
      gamowKev,
      thermalKev,
      tunnelRatio: thermalKev > 0 ? gamowKev / thermalKev : 0,
      reaction: isEn ? spec.reactionEn : spec.reactionVi,
      chandrasekharMsun: 1.44,
      tovRangeMsun: "2.1–2.3 M☉",
      thresholdNote: isEn ? thresholdEn : thresholdVi,
      source: spec.source,
    };
  }

  function getEpochPhysics(yearOffset, cosmicEpochYears, lang) {
    const isEn = lang === "en";
    const absYr = Math.abs(yearOffset || 0);
    const cosYr = cosmicEpochYears || 0;
    const isRedGiantTrack = cosYr >= 3.5e9;
    if (isRedGiantTrack) {
      const f = Math.max(0, Math.min(1, (cosYr - 3.5e9) / 1.5e9));
      const radiusSolar = 1 + f * 189;
      const tempK = Math.round(5772 - f * 2672);
      const lumSolar = Math.round(1 + f * 2299);
      const massSun = Number((1.0 - f * 0.28).toFixed(2));
      const earthOrbitAu = Number((1.0 / massSun).toFixed(2));
      return {
        model: "HR_MESA",
        dataKind: "illustrative",
        badge: isEn ? "MESA RGB Preview (+5 Gyr · Illustrative)" : "Minh họa Nhánh Khổng Lồ Đỏ (+5 Tỷ Năm)",
        note: isEn
          ? `Illustrative late-RGB model (in standard stellar models, RGB tip occurs near ~7.5 Gyr): R☉ ≈ ${Math.round(radiusSolar)} R☉, Teff ≈ ${tempK} K, L ≈ ${lumSolar} L☉; adiabatic mass loss (M ≈ ${massSun} M☉) expands Earth's orbit to ~${earthOrbitAu} AU.`
          : `Mô hình minh họa pha Khổng lồ Đỏ muộn (đỉnh RGB thực của Mặt Trời quanh ~7,5 tỷ năm): R☉ ≈ ${Math.round(radiusSolar)} R☉, Teff ≈ ${tempK} K, L ≈ ${lumSolar} L☉; gió sao làm giảm khối lượng còn ~${massSun} M☉, nới quỹ đạo Trái Đất lên ~${earthOrbitAu} AU.`,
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
        dataKind: "theoretical_model",
        badge: isEn ? "Secular / Galactic Orbit (Model)" : "Quỹ đạo Trường kỳ / Ngân Hà (Mô hình)",
        note: isEn
          ? "Multi-million-year cosmic epoch: planetary orbits use secular precession; nearby stars propagate linearly via Gaia 3D space velocity."
          : "Kỷ nguyên hàng triệu–tỷ năm: hành tinh dùng nghiệm trường kỳ; các sao lân cận dịch chuyển tuyến tính theo vận tốc không gian Gaia 3D.",
        isRedGiant: false,
      };
    }
    if (absYr <= 4000) {
      return {
        model: "VSOP87",
        dataKind: "observed",
        badge: "VSOP87 [-2000, +6000]",
        note: isEn
          ? "VSOP87 analytical planetary ephemeris + IAU J2000 axial precession + Gaia proper motion."
          : "Lịch thiên văn giải tích VSOP87 + tuế sai trục Trái Đất IAU J2000 + chuyển động riêng Gaia.",
        isRedGiant: false,
      };
    }
    return {
      model: "VSOP2013_SECULAR",
      dataKind: "theoretical_model",
      badge: isEn ? "VSOP2013 / Secular Fallback (Model)" : "VSOP2013 / Nghiệm Trường Kỳ (Mô hình)",
      note: isEn
        ? "Outside VSOP87 [-2000, +6000] window: switched to long-term secular orbital elements + Laskar precession."
        : "Ngoài cửa sổ VSOP87 [-2000, +6000]: chuyển sang nghiệm trường kỳ dài hạn & tuế sai phi tuyến.",
      isRedGiant: false,
    };
  }

  // ---------------------------------------------------------------------------
  // Unified Structured Equations Data (consumed by Physics Lab, Equations UI & tests)
  // ---------------------------------------------------------------------------
  function getEquationsData(obj, physState, lang) {
    const isEn = lang === "en";
    const ps = physState || {};
    const beta = Number.isFinite(ps.relBeta) ? Math.max(0, Math.min(0.999999, ps.relBeta)) : 0;
    const relVisibleOnly = ps.relVisibleOnly !== false;
    const rel = computeRelativisticMetrics(beta, 1.0, 5800, relVisibleOnly);
    const flight424 = computeRelativisticFlight(4.24, beta, !!ps.rel1gRocket);

    const hasObjBh = Boolean(obj && obj.bh && Number.isFinite(obj.bh.massSun));
    const useLabBh = ps.bhMassSource === "lab" || (!ps.bhMassSource && Number.isFinite(ps.bhMassSolar) && !hasObjBh) || (!hasObjBh);
    let bhMass, bhSource, bhSubjectVi, bhSubjectEn;
    if (ps.bhMassSource === "object" && hasObjBh) {
      bhMass = obj.bh.massSun;
      bhSource = "object";
      bhSubjectVi = obj.vi || obj.id;
      bhSubjectEn = obj.en || obj.id;
    } else if (ps.bhMassSource === "lab" || (Number.isFinite(ps.bhMassSolar) && !ps.bhMassSource)) {
      bhMass = Number.isFinite(ps.bhMassSolar) && ps.bhMassSolar > 0 ? ps.bhMassSolar : (hasObjBh ? obj.bh.massSun : 4.3e6);
      bhSource = "lab";
      bhSubjectVi = "Thanh trượt Phòng Thí Nghiệm";
      bhSubjectEn = "Physics Lab Slider";
    } else {
      bhMass = hasObjBh ? obj.bh.massSun : 4.3e6;
      bhSource = hasObjBh ? "object" : "lab";
      bhSubjectVi = hasObjBh ? (obj.vi || obj.id) : "Sgr A* (mặc định)";
      bhSubjectEn = hasObjBh ? (obj.en || obj.id) : "Sgr A* (default)";
    }

    const hk = computeHawking(bhMass);
    const qc = getQuantumCoreData(obj, lang);
    const specLogEv = Number.isFinite(ps.specLogEv) ? ps.specLogEv : 0.35;
    const spec = spectrumFromLogEv(specLogEv);
    const epoch = getEpochPhysics(ps.yearOffset, ps.cosmicEpochYears, lang);

    return {
      title: isEn ? "Astrophysics Equations & Data Provenance" : "Công Thức Vật Lý & Nguồn Dữ Liệu",
      objName: obj ? (isEn ? (obj.en || obj.id) : (obj.vi || obj.id)) : (isEn ? "Physics Lab" : "Phòng Thí Nghiệm"),
      bhSource,
      bhSubject: isEn ? bhSubjectEn : bhSubjectVi,
      relativity: {
        beta,
        gamma: rel.gamma,
        deltaNose: rel.delta,
        cosThetaPrimeNose: rel.cosThetaPrime,
        T0: rel.T0,
        TprimeNose: rel.Tprime,
        visibleOnly: relVisibleOnly,
        rocket1g: !!ps.rel1gRocket,
        stationary: beta === 0 && !ps.rel1gRocket,
        oneShipHourEarthHours: rel.gamma,
        flightProxima: flight424,
      },
      schwarzschild: {
        massSolar: hk.massSolar,
        massKg: hk.massKg,
        rsMeters: hk.rsMeters,
        rsKm: hk.rsKm,
        rPhotonMeters: hk.rPhotonMeters,
        bCritMeters: hk.bCritMeters,
        hawkingTempK: hk.hawkingTempK,
        peakWavelengthM: hk.peakWavelengthM,
        peakWavelengthLabel: hk.peakWavelengthLabel,
        hawkingPowerW: hk.hawkingPowerW,
        evapYears: hk.evapYears,
        exceedsGeometricOptics: hk.exceedsGeometricOptics,
        bCritFactor: B_CRIT,
        rPhotonFactor: R_PHOTON,
        source: bhSource,
        subject: isEn ? bhSubjectEn : bhSubjectVi,
      },
      spectrum: {
        logEv: spec.logEv,
        energyEv: spec.energyEv,
        energyLabel: spec.energyLabel,
        freqHz: spec.freqHz,
        freqLabel: spec.freqLabel,
        wavelengthM: spec.wavelengthM,
        wavelengthLabel: spec.wavelengthLabel,
        band: spec.band,
        sgrALonDeg: SGR_A_GAL.lDeg,
        sgrALatDeg: SGR_A_GAL.bDeg,
      },
      quantumCore: qc,
      epoch,
    };
  }

  function getEquationsPayload(obj, physState, lang) {
    const isEn = lang === "en";
    const data = getEquationsData(obj, physState, lang);
    const rel = data.relativity;
    const hk = data.schwarzschild;
    const spec = data.spectrum;
    const qc = data.quantumCore;

    const blocks = [
      {
        id: "relativity",
        dataKind: "theoretical_model",
        title: isEn ? "1. Relativistic Aberration, Doppler & Beaming" : "1. Quang Sai, Dịch Chuyển Doppler & Relativistic Beaming",
        convention: isEn
          ? "Angle θ: from ship nose to star direction (opposite incoming photon k̂)."
          : "Quy ước góc θ: góc từ mũi tàu tới vị trí sao (ngược chiều tia sáng k̂).",
        formulas: [
          `γ = 1 / √(1 − β²) = ${rel.gamma >= 1e3 ? formatSci(rel.gamma, 4) : (rel.beta === 0 ? "1" : rel.gamma.toFixed(3))}   (β = ${rel.beta === 0 ? "0" : rel.beta.toFixed(4)})`,
          "cos θ′ = (cos θ + β) / (1 + β cos θ)",
          `δ = ν′/ν = γ(1 + β cos θ)   |   δ_nose = ${rel.deltaNose >= 1e3 ? formatSci(rel.deltaNose, 3) : (rel.beta === 0 ? "1" : rel.deltaNose.toFixed(2))}   |   T′ = δ·T`,
          rel.stationary
            ? (isEn ? "Ship is stationary (β = 0): no time dilation (Δτ = Δt) and no arrival at nonzero distance." : "Tàu đang đứng yên (β = 0): không giãn thời gian (Δτ = Δt) và chưa thể đến đích.")
            : rel.visibleOnly
              ? "Visible Band: I′_vis / I_vis = ∫ B_λ(λ, δT) V(λ) dλ / ∫ B_λ(λ, T) V(λ) dλ; point flux F′_vis / F_vis = δ⁻² (I′_vis / I_vis)"
              : "Bolometric: I′ = δ⁴ I (diffuse)   |   F′ = δ² F (point stars)",
        ],
        source: "Einstein (1905) Special Relativity + CIE Photopic V(λ) + Planck Radiance",
      },
      {
        id: "schwarzschild",
        dataKind: "theoretical_model",
        title: isEn ? "2. Schwarzschild Geodesics (Dimensionless Binet) & Hawking" : "2. Trắc Địa Schwarzschild (Binet Không Thứ Nguyên) & Hawking",
        convention: isEn
          ? `Dimensionless u = R_s / r satisfies d²u/dφ² + u = (3/2)u², with normalized b̃ = b / R_s (${data.bhSubject}).`
          : `Với biến không thứ nguyên u = R_s / r và b̃ = b / R_s, phương trình Binet là d²u/dφ² + u = (3/2)u² (${data.bhSubject}).`,
        formulas: [
          `R_s = 2GM/c² = ${formatSci(hk.rsMeters, 3)} m   |   r_ph = (3/2) R_s   |   b_crit = (3√3 / 2) R_s ≈ 2.598 R_s`,
          "Δφ(b̃) = 2 ∫₀^{u_p} du / √(b̃⁻² − u² + u³) − π",
          `T_H = ħc³ / (8π G M k_B) = ${formatSci(hk.hawkingTempK, 3)} K   (M = ${formatSci(hk.massSolar, 3)} M☉, λ_peak ≈ ${hk.peakWavelengthLabel})`,
        ],
        source: "Schwarzschild (1916), Hawking (1974), EHT Collaboration",
      },
      {
        id: "spectrum",
        dataKind: "observed",
        title: isEn ? "3. Photon Energy & IAU Coordinate Transform" : "3. Năng Lượng Photon & Chuyển Hệ Tọa Độ IAU",
        convention: isEn
          ? `Exact IAU 1958 3×3 orthogonal rotation from ICRS J2000 into Galactic (l, b); Sgr A* transforms to l = ${spec.sgrALonDeg.toFixed(3)}°, b = ${spec.sgrALatDeg.toFixed(3)}°.`
          : `Biến đổi trực giao ICRS (J2000) ↔ Galactic chuẩn IAU 1958; tọa độ Sgr A* biến đổi thực tế là l = ${spec.sgrALonDeg.toFixed(3)}°, b = ${spec.sgrALatDeg.toFixed(3)}°.`,
        formulas: [
          `E = hν = hc/λ = ${spec.energyLabel}   |   ν = ${spec.freqLabel}   |   λ = ${spec.wavelengthLabel}`,
          `v_gal = R_IAU(ICRS→Gal) · v_ICRS   |   Sgr A* at (l ≈ ${spec.sgrALonDeg.toFixed(3)}°, b ≈ ${spec.sgrALatDeg.toFixed(3)}°)`,
        ],
        source: `${spec.band.survey} • Gaia DR3 • Planck 2018`,
      },
    ];

    if (qc) {
      const mLabel = qc.hasSpecificModel && qc.massSun != null ? `M ≈ ${qc.massSun} M☉` : (isEn ? "Unmodeled interior" : "Chưa có mô hình lõi riêng");
      blocks.push({
        id: "quantum_core",
        dataKind: qc.dataKind,
        title: isEn ? "4. Quantum Stellar Core & Degeneracy Limits" : "4. Lõi Sao Lượng Tử & Giới Hạn Suy Biến",
        convention: isEn
          ? `${data.objName} (${mLabel}).`
          : `${data.objName} (${mLabel}).`,
        formulas: [
          qc.gamowKev > 0
            ? `Gamow Peak E₀ = 1.22 (Z₁² Z₂² μ T₆²)^(1/3) = ${qc.gamowKev.toFixed(2)} keV`
            : (qc.hasSpecificModel ? "Event Horizon (no thermal fusion core)" : "Gamow Peak E₀ = 1.22 (Z₁² Z₂² μ T₆²)^(1/3) keV"),
          "Chandrasekhar Limit M_Ch ≈ 1.44 M☉   |   TOV Limit M_TOV ≈ 2.1–2.3 M☉",
          qc.thresholdNote,
        ],
        source: qc.source,
      });
    }

    return {
      title: data.title,
      blocks,
      epoch: data.epoch,
      data,
    };
  }

  // ---------------------------------------------------------------------------
  // Guided Physics Expeditions (dynamic velocity & reference-frame labels)
  // ---------------------------------------------------------------------------
  const GUIDED_MISSIONS = [
    {
      id: "proxima_rel",
      tier: "free",
      badgeVi: "MIỄN PHÍ • PRO 0.99c",
      badgeEn: "FREE 0.85c • PRO 0.99c",
      titleVi: "Bay tới Proxima Centauri (4,24 ly) ở 0.85c / 0.99c",
      titleEn: "Fly to Proxima Centauri (4.24 ly) at 0.85c / 0.99c",
      subVi: "So sánh hai hệ quy chiếu: thời gian tàu τ và thời gian Trái Đất t",
      subEn: "Compare ship proper time τ vs Earth frame time t with relativistic optics",
      targetId: "Proxima",
      distLy: 4.24,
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
      titleVi: "Tới Tinh vân Orion (1.344 ly) ở 0.9999c",
      titleEn: "Reach Orion Nebula (1,344 ly) at 0.9999c",
      subVi: "Kiểm chứng sao phía trước dịch sang UV mờ đi khi bật Visible Band",
      subEn: "Toggle Visible vs Bolometric to see blueshifted stars fade in UV",
      targetId: "M42",
      distLy: 1344,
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
      titleVi: "1g Rocket: Bay tới Andromeda (2,54 triệu ly)",
      titleEn: "1g Rocket: Reach Andromeda (2.54 Mly)",
      subVi: "Gia tốc riêng không đổi 1g tới đỉnh γ ≈ 1,3 × 10⁶ rồi hãm phanh ngược",
      subEn: "Constant 1g flip-and-burn brachistochrone reaching peak γ ≈ 1.3 × 10⁶",
      targetId: "M31",
      distLy: 2.54e6,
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
      titleVi: "Minh họa +5 tỷ năm: Mặt Trời hóa Sao Khổng Lồ Đỏ (HR Track)",
      titleEn: "Illustrative +5 Gyr: Solar Red Giant Branch (MESA HR Track)",
      subVi: "Mô hình tiến hóa muộn ~190 R☉, ~3.100 K và nới quỹ đạo Trái Đất lên ~1,39 AU",
      subEn: "Late-RGB preview (~190 R☉, 3,100 K) and expanded ~1.39 AU Earth orbit",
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
      subVi: "LUT phi tuyến ln(b − b_crit) kèm vòng Einstein & bóng b_crit = 2,598 R_s",
      subEn: "Nonlinear log(b − b_crit) 1D LUT showing Einstein rings and 2.598 R_s shadow",
      targetId: "SgrA",
      mode: "orbit3d",
      bhMassSolar: 4.3e6,
      audio: "gw",
    },
  ];

  function getMissionDisplay(mission, isPro, lang) {
    const isEn = lang === "en";
    if (!mission) return null;
    if (mission.mode !== "cockpit3d") {
      return {
        title: isEn ? mission.titleEn : mission.titleVi,
        sub: isEn ? mission.subEn : mission.subVi,
        badge: isEn ? mission.badgeEn : mission.badgeVi,
        flight: null,
      };
    }
    const effBeta = mission.rocket1g
      ? 0.9999
      : (isPro ? (mission.beta ?? 0.85) : (mission.betaFree ?? mission.beta ?? 0.85));
    const fl = computeRelativisticFlight(mission.distLy || 4.24, effBeta, !!mission.rocket1g);
    const shipTxt = formatDurationShort(fl.shipYears, lang);
    const earthTxt = formatDurationShort(fl.earthYears, lang);

    let title;
    if (mission.id === "proxima_rel") {
      const bStr = effBeta.toFixed(2);
      title = isEn
        ? `Proxima Centauri (4.24 ly) at ${bStr}c — Ship ${shipTxt} / Earth ${earthTxt}`
        : `Bay tới Proxima Centauri ở ${bStr}c (${shipTxt} tàu / ${earthTxt} Trái Đất)`;
    } else if (mission.id === "orion_09999c") {
      title = isEn
        ? `Orion Nebula (1,344 ly) at 0.9999c — Ship ${shipTxt} / Earth ${earthTxt}`
        : `Tới Tinh vân Orion (1.344 ly) ở 0.9999c (${shipTxt} tàu / ${earthTxt} Trái Đất)`;
    } else if (mission.id === "andromeda_1g") {
      title = isEn
        ? `1g Rocket to Andromeda (2.54 Mly) — Ship ${shipTxt} / Earth ${earthTxt}`
        : `Tên lửa 1g tới Andromeda (2,54 Mly) — ${shipTxt} tàu / ${earthTxt} Trái Đất`;
    } else {
      title = isEn ? mission.titleEn : mission.titleVi;
    }

    const sub = mission.rocket1g
      ? (isEn
          ? `Constant 1g flip-and-burn; peak γ ≈ ${formatSci(fl.peakGamma, 2)} • Ship τ=${shipTxt}, Earth t=${earthTxt}`
          : `Gia tốc 1g liên tục, đỉnh γ ≈ ${formatSci(fl.peakGamma, 2)} • Tàu τ=${shipTxt}, Trái Đất t=${earthTxt}`)
      : (isEn
          ? `Ship frame τ = ${shipTxt} vs Earth frame t = ${earthTxt} (γ = ${fl.gamma >= 100 ? formatSci(fl.gamma, 3) : fl.gamma.toFixed(2)})`
          : `Hệ tàu τ = ${shipTxt} so với hệ Trái Đất t = ${earthTxt} (γ = ${fl.gamma >= 100 ? formatSci(fl.gamma, 3) : fl.gamma.toFixed(2)})`);

    return {
      title,
      sub,
      badge: isEn ? mission.badgeEn : mission.badgeVi,
      effectiveBeta: effBeta,
      flight: fl,
    };
  }

  const api = {
    CONSTANTS: { C, G, HBAR, H_PLANCK, KB, EV_J, M_SUN, LY_M, YEAR_S, AU_M, G0, B_CRIT, R_PHOTON, WIEN_B },
    EQ_TO_GAL,
    GAL_TO_EQ,
    SGR_A_GAL,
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
    getEquationsData,
    getEquationsPayload,
    GUIDED_MISSIONS,
    getMissionDisplay,
  };

  if (global) global.SkyPhysicsCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
