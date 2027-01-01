/* SKY-220: Live Space & Orbital Tracker Mini-Screen (2D DPR-aware radar/globe canvas).
   Shows exact launch ascent trajectory from Point Nemo through the Karman line (100 km)
   or live orbital position, predicted ellipse/hyperbola, Pe/Ap ticks, space sector, and Lat/Lon. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.LabOrbitPip = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const WORLD_PALETTE = {
    earth: { fill: "#1a4e8c", night: "#071428", land: "#2d7c58", rim: "#49b8ff" },
    moon: { fill: "#7d8088", night: "#1c1e24", land: "#9ea2aa", rim: "#c4cbd8" },
    mars: { fill: "#9e4f30", night: "#261009", land: "#be6842", rim: "#ff9b66" },
    jupiter: { fill: "#b28a62", night: "#241911", land: "#d2ad84", rim: "#ffd099" },
  };

  function classifySector(altKm, kind, lang) {
    const vi = lang !== "en";
    if (kind === "escape") return vi ? "Thoát / Liên hành tinh" : "Escape / Deep space";
    if (kind === "hit") return vi ? "Cận quỹ đạo (rơi)" : "Sub-orbital";
    if (altKm < 12) return vi ? "Tầng đối lưu" : "Troposphere";
    if (altKm < 50) return vi ? "Tầng bình lưu" : "Stratosphere";
    if (altKm < 100) return vi ? "Cận Kármán (<100 km)" : "Near Kármán";
    if (altKm < 2000) return "LEO · " + (vi ? "Quỹ đạo thấp" : "Low Orbit");
    if (altKm < 35000) return "MEO · " + (vi ? "Quỹ đạo trung" : "Mid Orbit");
    if (altKm <= 36800) return "GEO · " + (vi ? "Địa tĩnh" : "Geostationary");
    return vi ? "HEO · Quỹ đạo cao" : "HEO · High Orbit";
  }

  // SKY-248. Distances in the orbital scene are in body radii. Centre the
  // target before approaching it, then cover equal ratios of distance per step.
  function flightView(progress, overview, radiusM, orbitalRadius, lengthM, aspect) {
    const ease = x => x * x * (3 - 2 * x);
    const centre = ease(Math.min(1, progress * 3));
    const zoom = ease(Math.max(0, (progress * 3 - 1) / 2));
    const dip = Math.acos(1 / Math.max(1, orbitalRadius));
    const beside = lengthM * 2.6 / Math.min(1, aspect);
    const distance = overview * (beside / (overview * radiusM)) ** zoom;
    return { centre, dip, distance, distanceM: distance * radiusM };
  }

  function fmtCoord(deg, pos, neg) {
    const d = Math.abs(deg).toFixed(1);
    return `${d}°${deg >= 0 ? pos : neg}`;
  }

  function create(container, opts) {
    if (!container) return null;
    const o = opts || {};
    const canvas = container.querySelector("canvas");
    const sectorEl = container.querySelector("[data-pip='sector']");
    const coordEl = container.querySelector("[data-pip='coord']");
    const focusBtn = container.querySelector("[data-pip='focus']");
    const foldBtn = container.querySelector("[data-pip='fold']");
    const ctx = canvas ? canvas.getContext("2d") : null;

    let minimized = false;
    let dpr = 1;
    let sizePx = 152;

    const setMinimized = (v) => {
      minimized = !!v;
      container.classList.toggle("pip-min", minimized);
      if (foldBtn) {
        foldBtn.textContent = minimized ? "＋" : "−";
        foldBtn.setAttribute("aria-expanded", String(!minimized));
      }
    };
    if (opts && opts.minimized) setMinimized(true);
    if (foldBtn) {
      foldBtn.onclick = () => {
        setMinimized(!minimized);
      };
    }
    if (focusBtn && typeof o.onToggleFocus === "function") {
      focusBtn.onclick = () => o.onToggleFocus();
    }

    function ensureSize() {
      if (!canvas || !ctx) return 0;
      const target = window.innerWidth >= 900 ? 176 : 118;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (target !== sizePx || nextDpr !== dpr || canvas.width !== Math.round(target * nextDpr)) {
        sizePx = target;
        dpr = nextDpr;
        canvas.width = Math.round(sizePx * dpr);
        canvas.height = Math.round(sizePx * dpr);
        canvas.style.width = sizePx + "px";
        canvas.style.height = sizePx + "px";
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return sizePx;
    }

    function drawBackground(w, cx, cy) {
      ctx.fillStyle = "#040812";
      ctx.fillRect(0, 0, w, w);
      // Subtle star dots (deterministic positions)
      ctx.fillStyle = "rgba(235,244,255,0.52)";
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 53 + 17) % 97) / 97 * w;
        const sy = ((i * 37 + 11) % 89) / 89 * w;
        const sr = (i % 5 === 0) ? 1.15 : 0.65;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Faint radar rings
      ctx.strokeStyle = "rgba(165,245,237,0.11)";
      ctx.lineWidth = 0.75;
      for (const f of [0.28, 0.42]) {
        ctx.beginPath();
        ctx.arc(cx, cy, w * f, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function drawGlobe(cx, cy, rPx, world, rotRad) {
      const pal = WORLD_PALETTE[world] || WORLD_PALETTE.earth;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.clip();

      // Day/night gradient
      const g = ctx.createRadialGradient(cx - rPx * 0.35, cy - rPx * 0.3, rPx * 0.1, cx, cy, rPx * 1.15);
      g.addColorStop(0, pal.fill);
      g.addColorStop(0.7, pal.fill);
      g.addColorStop(1, pal.night);
      ctx.fillStyle = g;
      ctx.fillRect(cx - rPx, cy - rPx, rPx * 2, rPx * 2);

      // Rotating meridian arcs for spatial motion sense
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 0.75;
      for (let i = 0; i < 4; i++) {
        const phi = rotRad + i * Math.PI / 2;
        const rx = Math.abs(Math.cos(phi)) * rPx;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.max(0.5, rx), rPx, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Equator
      ctx.beginPath();
      ctx.moveTo(cx - rPx, cy);
      ctx.lineTo(cx + rPx, cy);
      ctx.stroke();

      // Soft land accent on Earth
      if (world === "earth") {
        ctx.fillStyle = "rgba(62,158,108,0.34)";
        ctx.beginPath();
        ctx.ellipse(cx + Math.sin(rotRad) * rPx * 0.45, cy - rPx * 0.18, rPx * 0.36, rPx * 0.24, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shadow half terminator
      const sh = ctx.createLinearGradient(cx - rPx, cy, cx + rPx, cy);
      sh.addColorStop(0, "rgba(0,0,0,0)");
      sh.addColorStop(0.62, "rgba(0,0,0,0.22)");
      sh.addColorStop(1, "rgba(2,6,14,0.72)");
      ctx.fillStyle = sh;
      ctx.fillRect(cx - rPx, cy - rPx, rPx * 2, rPx * 2);
      ctx.restore();

      // Crisp atmosphere rim
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
      ctx.stroke();
    }

    function update(state) {
      if (!state) return;
      const lang = state.lang === "en" ? "en" : "vi";
      if (focusBtn) {
        const tracking = state.camFocus === "ship";
        focusBtn.textContent = tracking
          ? (lang === "en" ? "Overview" : "Toàn cảnh")
          : (lang === "en" ? "Track ship" : "Theo tàu");
        focusBtn.setAttribute("aria-pressed", String(tracking));
      }
      if (sectorEl) {
        const full = state.sector || classifySector(state.altKm || 0, state.kind, lang);
        sectorEl.textContent = sizePx < 160 ? full.split(" · ")[0] : full;
      }
      if (coordEl) {
        if (state.phase === "nemo") {
          coordEl.textContent = sizePx < 160
            ? `NEMO · ${Number(state.altKm || 0).toFixed(state.altKm < 1 ? 1 : 0)} km`
            : `48.9°S 123.4°W · ${Number(state.altKm || 0).toFixed(state.altKm < 1 ? 2 : 0)} km`;
        } else {
          const lat = fmtCoord(state.latDeg || 0, "N", "S");
          const lon = fmtCoord(state.lonDeg || 0, "E", "W");
          coordEl.textContent = sizePx < 160
            ? `${lat} ${lon}`
            : `${lat} ${lon} · ${Math.round(state.altKm || 0).toLocaleString(lang === "en" ? "en-US" : "vi-VN")} km`;
        }
      }
      if (minimized || !ctx) return;

      const w = ensureSize();
      if (!w) return;
      const cx = w * 0.5;
      const cy = w * 0.5;
      drawBackground(w, cx, cy);

      if (state.phase === "nemo") {
        // Ascent cross-section radar centered slightly low to show curved Earth limb + Karman line
        const gR = w * 0.85;
        const gy = w * 1.42;
        drawGlobe(cx, gy, gR, state.world || "earth", state.rotRad || 0);

        // Karman line (100 km) & target orbit (340 km) arcs
        const altNorm = (km) => Math.min(1, Math.max(0, km / 380));
        const rKarman = gR + 18;
        const rTarget = gR + 54;
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = "rgba(100,224,255,0.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, gy, rKarman, -Math.PI * 0.68, -Math.PI * 0.32);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = "rgba(223,188,114,0.45)";
        ctx.beginPath();
        ctx.arc(cx, gy, rTarget, -Math.PI * 0.68, -Math.PI * 0.32);
        ctx.stroke();

        // Point Nemo beacon
        ctx.fillStyle = "#ff5b4a";
        ctx.beginPath();
        ctx.arc(cx - 10, gy - gR, 3, 0, Math.PI * 2);
        ctx.fill();

        // Ascent curve & live ship marker
        const frac = altNorm(state.altKm || 0);
        const sx = cx - 10 + frac * frac * 34;
        const sy = gy - (gR + frac * 54);
        ctx.strokeStyle = "#ffd479";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 10, gy - gR);
        ctx.quadraticCurveTo(cx - 8, gy - (gR + frac * 38), sx, sy);
        ctx.stroke();

        // Pulsing ship dot
        const pulse = 5 + 2.5 * Math.sin((state.time || 0) * 6);
        ctx.fillStyle = "rgba(255,212,121,0.28)";
        ctx.beginPath();
        ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff4cf";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(165,245,237,0.85)";
        ctx.font = "600 9.5px 'JetBrains Mono', monospace";
        ctx.fillText("100 km", cx + 22, gy - rKarman + 3);
        ctx.fillStyle = "rgba(255,212,121,0.9)";
        ctx.fillText("340 km", cx + 22, gy - rTarget + 3);
        ctx.fillStyle = "#ff9c8a";
        ctx.fillText("NEMO", cx - 24, gy - gR + 12);
        return;
      }

      // Phase 2: Full top-down orbital tracker
      const shipR = state.shipPos ? Math.hypot(state.shipPos[0], state.shipPos[1]) : (state.r0 || 1.06);
      const maxR = Math.max(
        1.55,
        (state.r0 || 1.06) * 1.15,
        state.kind === "orbit" && Number.isFinite(state.highR) ? Math.min(state.highR, 12) * 1.12 : 2.8,
        Math.min(shipR, 12) * 1.15
      );
      const scale = (w * 0.44) / maxR;
      const globePx = Math.max(10, Math.min(w * 0.25, scale));

      drawGlobe(cx, cy, globePx, state.world || "earth", state.rotRad || 0);

      // Predicted orbit path
      if (state.planBuf && state.planCount > 1) {
        ctx.beginPath();
        for (let i = 0; i < state.planCount; i++) {
          const px = cx + state.planBuf[i * 3] * scale;
          const py = cy - state.planBuf[i * 3 + 1] * scale;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = state.kind === "hit" ? "rgba(255,95,70,0.72)" : state.kind === "escape" ? "rgba(96,198,255,0.75)" : "rgba(85,235,195,0.72)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Live trail of active vehicle
      if (state.trailBuf && state.trailCount > 1) {
        ctx.beginPath();
        for (let i = 0; i < state.trailCount; i++) {
          const px = cx + state.trailBuf[i * 3] * scale;
          const py = cy - state.trailBuf[i * 3 + 1] * scale;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = "#ffd479";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // Point Nemo launch site marker on Earth surface
      if ((state.world || "earth") === "earth") {
        const nx = cx + Math.sin(state.rotRad || 0) * globePx * 0.85;
        const ny = cy + globePx * 0.55;
        ctx.fillStyle = "#ff5b4a";
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Radial vector + pulsing ship beacon
      const sp = state.shipPos || [0, state.r0 || 1.06];
      const sv = state.shipVel || [1, 0];
      const sx = cx + sp[0] * scale;
      const sy = cy - sp[1] * scale;
      const clampedDist = Math.hypot(sx - cx, sy - cy);
      const drawR = Math.min(clampedDist, w * 0.45);
      const ux = clampedDist > 1e-4 ? (sx - cx) / clampedDist : 0;
      const uy = clampedDist > 1e-4 ? (sy - cy) / clampedDist : -1;
      const mx = cx + ux * drawR;
      const my = cy + uy * drawR;

      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = "rgba(255,212,121,0.45)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.stroke();
      ctx.setLineDash([]);

      const pulse = 5.2 + 2.4 * Math.sin((state.time || 0) * 5.2);
      ctx.fillStyle = "rgba(255,212,121,0.28)";
      ctx.beginPath();
      ctx.arc(mx, my, pulse, 0, Math.PI * 2);
      ctx.fill();

      // Oriented directional triangle matching flight heading
      const heading = Math.atan2(-sv[1], sv[0]);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(heading);
      ctx.fillStyle = "#fff1c2";
      ctx.beginPath();
      ctx.moveTo(5.5, 0);
      ctx.lineTo(-3.8, -3.2);
      ctx.lineTo(-2.2, 0);
      ctx.lineTo(-3.8, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    return { update, setMinimized };
  }

  return { create, classifySector, flightView };
});
