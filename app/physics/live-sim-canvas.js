(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.SkyPhysicsLiveSim = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function clamp(v, lo, hi) {
    const n = Number(v);
    if (!Number.isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }

  function normalizeSimState(raw) {
    const s = raw || {};
    const tab = s.tab === "relativity" || s.tab === "bh" || s.tab === "media" ? s.tab : "spectrum";
    const relBeta = clamp(s.relBeta !== undefined ? s.relBeta : 0.85, 0, 0.9999);
    const relOn = !!s.relOn;
    const specLogEv = clamp(s.specLogEv !== undefined ? s.specLogEv : 0, -6, 12);
    const bhSpin = clamp(s.bhSpin !== undefined ? s.bhSpin : 0.9, 0, 0.998);
    const bhIncl = clamp(s.bhIncl !== undefined ? s.bhIncl : 73, 5, 85);
    return {
      tab,
      specOn: s.specOn !== false,
      specLogEv,
      relOn,
      relBeta,
      bhId: String(s.bhId || "M87"),
      bhMassSolar: Number.isFinite(Number(s.bhMassSolar)) ? Number(s.bhMassSolar) : 6.5e9,
      bhSpin,
      bhIncl,
      bhPhotonSphere: s.bhPhotonSphere !== false,
      sonifyOn: !!s.sonifyOn,
      sonifySource: String(s.sonifySource || "crab"),
      nightVision: !!s.nightVision,
    };
  }

  function spectrumBandColor(logEv, nightVision) {
    if (nightVision) {
      if (logEv < -4.1) return { primary: "#ff4d42", glow: "rgba(255, 76, 60, 0.44)", band: "HI 21CM" };
      if (logEv < -1.5) return { primary: "#ff6959", glow: "rgba(255, 95, 80, 0.45)", band: "CMB" };
      if (logEv < -0.15) return { primary: "#ff7e6b", glow: "rgba(255, 110, 92, 0.46)", band: "INFRARED" };
      if (logEv <= 0.65) return { primary: "#ff9585", glow: "rgba(255, 128, 112, 0.48)", band: "OPTICAL" };
      if (logEv < 2.0) return { primary: "#ffa99c", glow: "rgba(255, 145, 130, 0.5)", band: "UV" };
      if (logEv < 6.0) return { primary: "#ffbdb3", glow: "rgba(255, 165, 152, 0.52)", band: "X-RAY" };
      return { primary: "#ffd6d0", glow: "rgba(255, 195, 185, 0.58)", band: "GAMMA" };
    }
    if (logEv < -4.1) return { primary: "#f97316", glow: "rgba(249, 115, 22, 0.44)", band: "HI 21CM" };
    if (logEv < -1.5) return { primary: "#fb923c", glow: "rgba(251, 146, 60, 0.45)", band: "CMB" };
    if (logEv < -0.15) return { primary: "#ef4444", glow: "rgba(239, 68, 68, 0.44)", band: "INFRARED" };
    if (logEv <= 0.65) return { primary: "#41c8a8", glow: "rgba(65, 200, 168, 0.5)", band: "OPTICAL" };
    if (logEv < 2.0) return { primary: "#a855f7", glow: "rgba(168, 85, 247, 0.5)", band: "UV" };
    if (logEv < 6.0) return { primary: "#38bdf8", glow: "rgba(56, 189, 248, 0.55)", band: "X-RAY" };
    return { primary: "#e0e7ff", glow: "rgba(199, 210, 254, 0.65)", band: "GAMMA" };
  }

  function computePhysicsHudBadge(rawState) {
    const s = normalizeSimState(rawState);
    if (s.tab === "relativity") {
      const activeBeta = s.relOn ? s.relBeta : 0;
      const gamma = activeBeta > 1e-6 ? 1 / Math.sqrt(Math.max(1e-10, 1 - activeBeta * activeBeta)) : 1;
      return {
        chip: activeBeta > 1e-6 ? "LORENTZ ACTIVE" : "REST FRAME",
        badge: "β=" + activeBeta.toFixed(2) + "c • γ=" + gamma.toFixed(2),
      };
    }
    if (s.tab === "bh") {
      const isPrimordial = s.bhMassSolar <= 1e-12;
      if (isPrimordial) {
        return {
          chip: "PRIMORDIAL HAWKING",
          badge: "M=" + s.bhMassSolar.toExponential(0) + " M☉",
        };
      }
      return {
        chip: s.bhId + " KERR OPTICS",
        badge: "a*=" + s.bhSpin.toFixed(2) + " • i=" + Math.round(s.bhIncl) + "°",
      };
    }
    if (s.tab === "media") {
      const src = String(s.sonifySource || "crab").toLowerCase();
      let chip = "PULSAR BEACON";
      if (src === "gw") chip = "SPACETIME CHIRP";
      else if (src === "ngc7293") chip = "HELIX EYE • NGC 7293";
      else if (src === "perseus_bh") chip = "PERSEUS BH • B♭ -57 OCT";
      else if (src === "pillars_m16" || src === "orion_m42" || src === "ring_m57") chip = "NEBULA SONIFICATION";
      else if (src === "sun") chip = "SOLAR HELIOSEISMOLOGY";
      else if (src === "mars") chip = "MARS WIND ACOUSTIC";
      else if (["saturn", "jupiter", "neptune", "earth_chorus"].includes(src)) chip = "PLANET RADIO WAVE";
      return {
        chip,
        badge: s.sonifyOn ? "AUDIO LIVE" : "WAVE PREVIEW",
      };
    }
    const palette = spectrumBandColor(s.specLogEv, s.nightVision);
    return {
      chip: palette.band + " WAVE",
      badge: "10^" + s.specLogEv.toFixed(1) + " eV",
    };
  }

  function drawBackgroundGrid(ctx, w, h, nightVision) {
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (nightVision) {
      bg.addColorStop(0, "#140507");
      bg.addColorStop(1, "#090203");
    } else {
      bg.addColorStop(0, "#0b1222");
      bg.addColorStop(1, "#050810");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = nightVision ? "rgba(255, 80, 70, 0.08)" : "rgba(148, 175, 224, 0.08)";
    ctx.lineWidth = 1;
    const stepX = Math.max(24, Math.floor(w / 10));
    const stepY = Math.max(22, Math.floor(h / 4));
    for (let x = stepX; x < w; x += stepX) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
      ctx.stroke();
    }
    for (let y = stepY; y < h; y += stepY) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
      ctx.stroke();
    }
  }

  function renderSpectrumFrame(ctx, w, h, t, s) {
    const palette = spectrumBandColor(s.specLogEv, s.nightVision);
    const waveY = h * 0.47;
    const cycles = 1.6 + Math.pow(1.24, clamp(s.specLogEv + 6, 0, 18) * 0.72);
    const freq = (cycles * Math.PI * 2) / Math.max(120, w);
    const amp = Math.max(10, Math.min(24, h * 0.22));
    const speed = 3.2 + clamp(s.specLogEv + 6, 0, 18) * 0.25;

    // Subtle B-field dashed wave (pi/2 phase shifted)
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = s.nightVision ? "rgba(255, 130, 110, 0.42)" : "rgba(223, 188, 114, 0.42)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    const samples = Math.max(72, Math.min(180, Math.floor(w / 2.2)));
    for (let i = 0; i <= samples; i++) {
      const x = (i / samples) * w;
      const y = waveY + Math.cos(x * freq - t * speed) * amp * 0.62;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // Electric field glowing E-wave
    ctx.save();
    ctx.strokeStyle = palette.primary;
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const x = (i / samples) * w;
      const y = waveY + Math.sin(x * freq - t * speed) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // Streaming quantized photons riding the EM axis
    const photonCount = s.specLogEv > 2 ? 9 : 5;
    for (let p = 0; p < photonCount; p++) {
      const px = (((t * 0.34 + p / photonCount) % 1) * (w - 20)) + 10;
      const py = waveY + Math.sin(px * freq - t * speed) * amp * 0.35;
      ctx.beginPath();
      ctx.fillStyle = "#ffffff";
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = palette.glow;
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom EM Spectrum Meter (-6 .. +12 log10 eV matching slider span)
    const barY = h - 13;
    const barX = 14;
    const barW = Math.max(60, w - 28);
    const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    if (s.nightVision) {
      barGrad.addColorStop(0, "#6b1515");
      barGrad.addColorStop(0.5, "#ef4444");
      barGrad.addColorStop(1, "#ffaba1");
    } else {
      barGrad.addColorStop(0, "#f97316");
      barGrad.addColorStop(0.24, "#ef4444");
      barGrad.addColorStop(0.35, "#eab308");
      barGrad.addColorStop(0.41, "#22c55e");
      barGrad.addColorStop(0.55, "#38bdf8");
      barGrad.addColorStop(0.75, "#a855f7");
      barGrad.addColorStop(1, "#e0e7ff");
    }
    ctx.fillStyle = barGrad;
    ctx.fillRect(barX, barY, barW, 4);

    const norm = clamp((s.specLogEv + 6) / 18, 0, 1);
    const mx = barX + norm * barW;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(mx, barY + 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function renderRelativityFrame(ctx, w, h, t, s) {
    const activeBeta = s.relOn ? s.relBeta : 0;
    const isRest = activeBeta <= 0.0005;
    const gamma = !isRest ? 1 / Math.sqrt(Math.max(1e-10, 1 - activeBeta * activeBeta)) : 1;
    const tunnelW = Math.floor(w * 0.68);
    const cx = tunnelW * 0.5;
    const cy = h * 0.52;

    // Starfield Lorentz aberration tunnel (rest frame drifts calmly with no aberration)
    const starCount = 26;
    for (let i = 0; i < starCount; i++) {
      const seed = ((i * 73.17) % 1 + 1) % 1;
      const angle = ((i * 2.39996) % (Math.PI * 2));
      const travelSpeed = isRest ? 0.03 : 0.28 + activeBeta * 0.95;
      const z = 1 - (((t * travelSpeed + seed) % 0.96) + 0.04);
      const rawR = (1 - z) * Math.min(tunnelW, h) * 0.66;
      const aberratedR = isRest ? rawR : rawR * (1 - 0.52 * activeBeta);
      const x1 = cx + Math.cos(angle) * aberratedR;
      const y1 = cy + Math.sin(angle) * aberratedR;

      if (isRest) {
        ctx.fillStyle = s.nightVision ? "rgba(255, 160, 150, 0.78)" : "rgba(244, 240, 232, 0.82)";
        ctx.beginPath();
        ctx.arc(x1, y1, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const streak = 2 + activeBeta * 22 * (1 - z);
        const x0 = cx + Math.cos(angle) * Math.max(2, aberratedR - streak);
        const y0 = cy + Math.sin(angle) * Math.max(2, aberratedR - streak);
        const isForward = z < 0.58;
        if (s.nightVision) {
          ctx.strokeStyle = isForward ? "rgba(255, 180, 170, 0.88)" : "rgba(239, 68, 68, 0.55)";
        } else {
          ctx.strokeStyle = isForward
            ? (activeBeta > 0.7 ? "rgba(125, 211, 252, 0.92)" : "rgba(224, 242, 254, 0.85)")
            : (activeBeta > 0.75 ? "rgba(248, 113, 113, 0.75)" : "rgba(223, 188, 114, 0.62)");
        }
        ctx.lineWidth = isForward ? 2 : 1.3;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }

    // Center navigation reticle
    ctx.strokeStyle = s.nightVision ? "rgba(255, 110, 96, 0.45)" : "rgba(65, 200, 168, 0.48)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(18, h * 0.17), 0, Math.PI * 2);
    ctx.stroke();

    // Right panel: Synchronized Twin Clocks (Earth vs Ship proper time tau = t / gamma)
    const panelX = tunnelW + 8;
    const panelW = Math.max(76, w - panelX - 8);
    ctx.fillStyle = "rgba(8, 12, 24, 0.72)";
    ctx.fillRect(panelX, 24, panelW, h - 32);

    const rClock = Math.max(10, Math.min(14, (h - 48) * 0.23));
    const colX = panelX + rClock + 10;
    const earthY = 26 + rClock + 6;
    const shipY = h - 14 - rClock;

    const drawClock = (x, y, phase, color, label) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, rClock, 0, Math.PI * 2);
      ctx.stroke();
      const ang = phase - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * (rClock - 3), y + Math.sin(ang) * (rClock - 3));
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = "bold 9px ui-monospace, monospace";
      ctx.fillText(label, x + rClock + 6, y + 3);
    };

    const earthColor = s.nightVision ? "#ff9b8f" : "#dfbc72";
    const shipColor = s.nightVision ? "#ff5c4d" : "#41c8a8";
    const shipRate = 1 / gamma;
    const shipRateLabel = isRest ? "1.00×" : (shipRate < 0.01 ? "<0.01×" : shipRate.toFixed(2) + "×");
    drawClock(colX, earthY, t * 2.2, earthColor, "EARTH 1.00×");
    drawClock(colX, shipY, (t * 2.2) / gamma, shipColor, "SHIP " + shipRateLabel);
  }

  function renderBlackHoleFrame(ctx, w, h, t, s) {
    const cx = w * 0.5;
    const cy = h * 0.54;
    const rShadow = Math.max(13, Math.min(24, h * 0.21));
    const tilt = Math.max(0.22, Math.cos((s.bhIncl * Math.PI) / 180));
    const spinOffset = s.bhSpin * rShadow * 0.16;
    const isPrimordial = s.bhMassSolar <= 1e-12;

    // 4 bent gravitational lensing light-ray curves grazing the critical shadow b_c ~ 2.598 Rs
    ctx.save();
    ctx.strokeStyle = s.nightVision ? "rgba(255, 130, 120, 0.32)" : "rgba(125, 211, 252, 0.34)";
    ctx.lineWidth = 1.1;
    const rayOffsets = [-1.85, -1.2, 1.2, 1.85];
    for (let r = 0; r < rayOffsets.length; r++) {
      const off = rayOffsets[r];
      const yFar = cy + off * rShadow * 1.45;
      const yMid = cy + (off > 0 ? 1 : -1) * (Math.abs(off) < 1.5 ? rShadow * 1.08 : rShadow * 1.62);
      ctx.beginPath();
      ctx.moveTo(10, yFar);
      ctx.bezierCurveTo(cx - rShadow * 2.2, yFar * 0.4 + cy * 0.6, cx - rShadow * 0.8, yMid, cx + spinOffset * 0.5, yMid);
      ctx.bezierCurveTo(cx + rShadow * 0.8, yMid, cx + rShadow * 2.2, yFar * 0.4 + cy * 0.6, w - 10, yFar);
      ctx.stroke();
    }
    ctx.restore();

    // Relativistic polar jets for active M87* AGN preset
    if (s.bhId === "M87BH") {
      for (const dir of [-1, 1]) {
        const jetGrad = ctx.createLinearGradient(cx, cy, cx - dir * 18, cy + dir * h * 0.52);
        jetGrad.addColorStop(0, s.nightVision ? "rgba(255, 150, 140, 0.55)" : "rgba(147, 197, 253, 0.58)");
        jetGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = jetGrad;
        ctx.beginPath();
        ctx.moveTo(cx + spinOffset - 2, cy);
        ctx.lineTo(cx + spinOffset + 2, cy);
        ctx.lineTo(cx - dir * 18 + 9, cy + dir * h * 0.5);
        ctx.lineTo(cx - dir * 18 - 9, cy + dir * h * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Back lensed halo & accretion glow
    for (let ring = 4; ring >= 1; ring--) {
      const f = ring / 4;
      const rx = rShadow * (1.35 + f * 1.65);
      const ry = Math.max(5, rx * tilt * 0.65);
      const g = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy);
      if (s.nightVision) {
        g.addColorStop(0, "rgba(255, 190, 180, 0.72)");
        g.addColorStop(0.5, "rgba(239, 68, 68, 0.36)");
        g.addColorStop(1, "rgba(120, 20, 20, 0.25)");
      } else {
        g.addColorStop(0, "rgba(186, 230, 253, 0.85)");
        g.addColorStop(0.35, "rgba(251, 191, 36, 0.65)");
        g.addColorStop(0.75, "rgba(234, 88, 12, 0.42)");
        g.addColorStop(1, "rgba(124, 45, 18, 0.25)");
      }
      ctx.strokeStyle = g;
      ctx.lineWidth = 3.2 - f * 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, -0.06, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Swirl plasma knots orbiting at angular rate ~ Kerr spin
    const omega = 1.4 + s.bhSpin * 3.2;
    for (let k = 0; k < 10; k++) {
      const a = t * omega + k * ((Math.PI * 2) / 10);
      const rx = rShadow * (1.55 + (k % 3) * 0.45);
      const ry = Math.max(5, rx * tilt * 0.65);
      const px = cx + Math.cos(a) * rx;
      const py = cy + Math.sin(a) * ry;
      const bright = Math.cos(a) < 0 ? 0.92 : 0.45;
      ctx.fillStyle = s.nightVision
        ? `rgba(255, 140, 120, ${bright})`
        : Math.cos(a) < 0
        ? `rgba(224, 242, 254, ${bright})`
        : `rgba(251, 146, 60, ${bright})`;
      ctx.beginPath();
      ctx.arc(px, py, Math.cos(a) < 0 ? 2.2 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gravitational lensing upper & lower Einstein arcs
    ctx.strokeStyle = s.nightVision ? "rgba(255, 130, 120, 0.48)" : "rgba(253, 224, 150, 0.6)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx + spinOffset * 0.5, cy, rShadow * 1.24, rShadow * 1.24, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Photon Sphere ring (1.5 r_s)
    if (s.bhPhotonSphere) {
      ctx.strokeStyle = s.nightVision ? "rgba(255, 200, 190, 0.85)" : "rgba(65, 200, 168, 0.82)";
      ctx.lineWidth = 1.3;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(cx + spinOffset * 0.6, cy, rShadow * 1.09, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Event Horizon core shadow (+ intense thermal rim in Primordial Hawking regime)
    if (isPrimordial) {
      ctx.strokeStyle = s.nightVision ? "rgba(255, 165, 155, 0.92)" : "rgba(186, 230, 253, 0.95)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx + spinOffset, cy, rShadow * 0.96, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#020307";
    ctx.beginPath();
    ctx.arc(cx + spinOffset, cy, rShadow * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Hawking radiation quantum bursts near horizon rim (amplified for Primordial BH)
    const burstCount = isPrimordial ? 10 : 1;
    for (let b = 0; b < burstCount; b++) {
      const ang = (t * (isPrimordial ? 3.1 : 1.7) + b * ((Math.PI * 2) / Math.max(1, burstCount))) % (Math.PI * 2);
      const drift = isPrimordial ? (((t * 1.4 + b * 0.23) % 1) * rShadow * 1.65) : 0;
      const rad = rShadow * 1.03 + drift;
      const sx = cx + spinOffset + Math.cos(ang) * rad;
      const sy = cy + Math.sin(ang) * rad;
      ctx.fillStyle = s.nightVision ? "rgba(255, 180, 170, 0.82)" : "rgba(186, 230, 253, 0.9)";
      ctx.beginPath();
      ctx.arc(sx, sy, isPrimordial ? 2.1 : 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderMediaFrame(ctx, w, h, t, s) {
    const src = String(s.sonifySource || "crab").toLowerCase();
    const isGw = src === "gw";
    const isHelix = src === "ngc7293";
    const isPerseus = src === "perseus_bh";
    const isNebula = src === "pillars_m16" || src === "orion_m42" || src === "ring_m57";
    const isPlanetOrSun = ["saturn", "jupiter", "mars", "neptune", "sun", "earth_chorus"].includes(src);
    const cx = w * 0.34;
    const cy = h * 0.54;

    if (isHelix) {
      // Glowing Helix Nebula (NGC 7293) concentric [O III] iris + crimson outer ring + cometary knots
      const R = Math.min(w * 0.24, h * 0.44);
      const pulse = 1 + (s.sonifyOn ? 0.08 * Math.sin(t * 2.4) : 0.03 * Math.sin(t * 1.4));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.22);
      ctx.strokeStyle = s.nightVision ? "rgba(255, 110, 95, 0.85)" : "rgba(235, 92, 72, 0.86)";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.25 * pulse, R * 0.94 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = s.nightVision ? "rgba(255, 185, 175, 0.8)" : "rgba(56, 214, 196, 0.9)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 0.72 * pulse, R * 0.54 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = s.nightVision ? "rgba(255, 150, 140, 0.5)" : "rgba(255, 200, 130, 0.55)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t * 0.08;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * 0.46, Math.sin(a) * R * 0.35);
        ctx.lineTo(Math.cos(a) * R * 1.05, Math.sin(a) * R * 0.79);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (isPerseus) {
      // Dark cavernous Perseus cluster black hole with outward pressure ripples
      for (let r = 0; r < 4; r++) {
        const phase = (t * 0.42 + r * 0.25) % 1;
        const rad = 8 + phase * Math.min(w * 0.42, h * 0.82);
        const alpha = (1 - phase) * (s.sonifyOn ? 0.68 : 0.36);
        ctx.strokeStyle = s.nightVision
          ? `rgba(255, 95, 85, ${alpha.toFixed(2)})`
          : `rgba(167, 139, 250, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#03050a";
      ctx.strokeStyle = s.nightVision ? "#ff7b6b" : "#dfbc72";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isNebula) {
      // Luminous multi-lobe nebula glow
      const baseR = Math.min(w * 0.22, h * 0.42);
      for (let k = 0; k < 3; k++) {
        const ang = t * 0.4 + k * 2.1;
        const ox = cx + Math.cos(ang) * 7;
        const oy = cy + Math.sin(ang) * 5;
        ctx.strokeStyle = k === 0
          ? (s.nightVision ? "rgba(255,140,120,0.75)" : "rgba(232,121,249,0.72)")
          : (s.nightVision ? "rgba(255,100,90,0.55)" : "rgba(56,214,196,0.68)");
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(ox, oy, baseR * (0.7 + k * 0.2), baseR * (0.52 + k * 0.14), k * 0.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (isPlanetOrSun) {
      // Planet / Sun sphere + Saturn ring or magnetosphere arcs
      const pr = Math.min(w * 0.14, h * 0.28);
      if (src === "saturn") {
        ctx.strokeStyle = s.nightVision ? "rgba(255,170,150,0.8)" : "rgba(223,188,114,0.88)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, pr * 2.1, pr * 0.58, -0.24, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        for (let f = 0; f < 2; f++) {
          ctx.strokeStyle = s.nightVision ? "rgba(255,130,115,0.45)" : "rgba(96,165,250,0.55)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(cx, cy, pr * (1.55 + f * 0.45), pr * (1.0 + f * 0.3), t * 0.25, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = src === "sun"
        ? (s.nightVision ? "#ff8b78" : "#fbbf24")
        : src === "mars"
          ? "#e06a49"
          : (src === "neptune" || src === "earth_chorus")
            ? "#38bdf8"
            : "#e3c894";
      ctx.beginPath();
      ctx.arc(cx, cy, pr, 0, Math.PI * 2);
      ctx.fill();
    } else if (isGw) {
      // Expanding quadrupole gravitational-wave chirp ripples
      for (let r = 0; r < 4; r++) {
        const phase = (t * 0.75 + r * 0.25) % 1;
        const rad = 8 + phase * Math.min(w * 0.45, h * 0.85);
        const alpha = (1 - phase) * (s.sonifyOn ? 0.75 : 0.42);
        ctx.strokeStyle = s.nightVision
          ? `rgba(255, 105, 95, ${alpha.toFixed(2)})`
          : `rgba(65, 200, 168, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad, rad * (0.85 + 0.15 * Math.sin(t * 7)), t * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Binary inspiral cores
      const sep = 6 + 3 * Math.sin(t * 3.5);
      const a = t * 5.2;
      ctx.fillStyle = s.nightVision ? "#ffb4a6" : "#dfbc72";
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * sep, cy + Math.sin(a) * sep, 3.2, 0, Math.PI * 2);
      ctx.arc(cx - Math.cos(a) * sep, cy - Math.sin(a) * sep, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Spinning Pulsar relativistic lighthouse cones
      const beamAngle = t * (s.sonifyOn ? 4.4 : 2.1);
      const beamLen = Math.min(w * 0.36, h * 0.72);
      for (const dir of [0, Math.PI]) {
        const ang = beamAngle + dir;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        const grad = ctx.createLinearGradient(0, 0, beamLen, 0);
        grad.addColorStop(0, s.nightVision ? "rgba(255, 150, 130, 0.82)" : "rgba(56, 189, 248, 0.88)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(beamLen, -12);
        ctx.lineTo(beamLen, 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Right oscilloscope waveform readout
    const scopeX = w * 0.58;
    const scopeW = Math.max(70, w - scopeX - 12);
    const midY = h * 0.56;
    ctx.strokeStyle = isHelix
      ? (s.nightVision ? "#ff9080" : "#38d6c4")
      : (s.nightVision ? "#ff7b6b" : "#41c8a8");
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const pts = 48;
    const freqScale = isHelix || isPerseus ? 1.8 : (isPlanetOrSun ? 4.5 : 3);
    for (let i = 0; i <= pts; i++) {
      const px = scopeX + (i / pts) * scopeW;
      const env = isHelix
        ? (0.55 + 0.45 * Math.sin((i / pts) * Math.PI * 2 - t * (s.sonifyOn ? 3.2 : 1.5)))
        : Math.pow(Math.abs(Math.sin((i / pts) * Math.PI * freqScale - t * (s.sonifyOn ? 7 : 3))), isPlanetOrSun ? 1.6 : 3);
      const amp = (s.sonifyOn ? 22 : 12) * env * Math.sin(i * (isHelix ? 0.55 : 0.9) + t * 2);
      if (i === 0) ctx.moveTo(px, midY + amp);
      else ctx.lineTo(px, midY + amp);
    }
    ctx.stroke();
  }

  function renderFrame(ctx, w, h, timeSec, rawState) {
    if (!ctx || w <= 0 || h <= 0) return;
    const s = normalizeSimState(rawState);
    const t = Number.isFinite(Number(timeSec)) ? Number(timeSec) : 0;
    drawBackgroundGrid(ctx, w, h, s.nightVision);

    if (s.tab === "relativity") renderRelativityFrame(ctx, w, h, t, s);
    else if (s.tab === "bh") renderBlackHoleFrame(ctx, w, h, t, s);
    else if (s.tab === "media") renderMediaFrame(ctx, w, h, t, s);
    else renderSpectrumFrame(ctx, w, h, t, s);
  }

  function createLiveSimController(options) {
    const opts = options || {};
    const canvas = opts.canvas || null;
    const chipEl = opts.chipEl || null;
    const badgeEl = opts.badgeEl || null;
    const getState = typeof opts.getState === "function" ? opts.getState : () => ({});
    const ctx = canvas && typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;

    let rafId = 0;
    let running = false;

    function syncBadges(simState) {
      const info = computePhysicsHudBadge(simState);
      if (chipEl) chipEl.textContent = info.chip;
      if (badgeEl) badgeEl.textContent = info.badge;
    }

    function drawOnce(tsMs) {
      if (!canvas || !ctx) return;
      const dpr = typeof window !== "undefined" && window.devicePixelRatio ? Math.min(2, window.devicePixelRatio) : 1;
      const rect = typeof canvas.getBoundingClientRect === "function" ? canvas.getBoundingClientRect() : null;
      const cssW = Math.max(200, Math.round((rect && rect.width) || canvas.clientWidth || 320));
      const cssH = Math.max(72, Math.round((rect && rect.height) || canvas.clientHeight || 112));
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const simState = getState();
      syncBadges(simState);
      renderFrame(ctx, cssW, cssH, (tsMs || 0) * 0.001, simState);
      ctx.restore();
    }

    // SKY-051: a small HUD canvas needs no more than 30 frames a second (a 120 Hz phone would draw 120)
    let lastDraw = 0;
    function tick(tsMs) {
      if (!running) return;
      if (!(lastDraw > 0 && tsMs - lastDraw < 1000 / 30 - 2)) { lastDraw = tsMs; drawOnce(tsMs); }
      if (typeof requestAnimationFrame === "function") {
        rafId = requestAnimationFrame(tick);
      }
    }

    return {
      start() {
        if (running) return;
        running = true;
        drawOnce(typeof performance !== "undefined" ? performance.now() : Date.now());
        if (typeof requestAnimationFrame === "function") {
          rafId = requestAnimationFrame(tick);
        }
      },
      stop() {
        running = false;
        if (rafId && typeof cancelAnimationFrame === "function") {
          cancelAnimationFrame(rafId);
        }
        rafId = 0;
      },
      renderNow() {
        drawOnce(typeof performance !== "undefined" ? performance.now() : Date.now());
      },
    };
  }

  return {
    normalizeSimState,
    spectrumBandColor,
    computePhysicsHudBadge,
    renderFrame,
    createLiveSimController,
  };
});
