/* SKY-273: Pure, DOM-free rim-projection & continuous label layout math for Radar HUD.
 * Single source of truth for orbit3d, cockpit3d, and system3d across planets, moons, Saturn, nebulae, galaxies, black holes.
 *
 * A. Exact ellipsoid silhouette:
 *    Given camera position `e = M^-1 * camPos` in unit-sphere space, D = |e|, n = e / D.
 *    The exact horizon circle on the unit sphere has centre `n / D` and radius `sqrt(1 - 1/D^2)` in the plane perp to `n`.
 *    Projecting 64-96 samples via `M` and the EXACT camera view-projection matrix gives the true screen rim even off-center.
 *    D <= 1 means the camera is inside the volume (fade out smoothly via smoothstep(1.02, 1.25, D)).
 *
 * B. Continuous branch-free label layout (ZERO "if zoomedIn switch layout" jumps!):
 *    ring = R + 9
 *    s    = sin(baseAngle): [-0.82, 0, +0.70] per side (or top/bottom axis on portrait phones)
 *    room = distToSafeEdge - h/2 - rise
 *    k    = min(1, room / (ring * maxAbsSin))
 *    aY   = ring * s * k ; aX = sqrt(max(0, ring^2 - aY^2))   -> anchor ALWAYS lies on the ring!
 *    lY   = sign(s) * max(|aY| + rise, minSep)               -> mid label stays at 0
 *    inner = min(aX + lead, safeEdgeDist - labelW)
 *    leaderAlpha = smoothstep(0, lead, inner - aX)
 */
(function (global) {
  "use strict";

  const DEFAULTS = {
    rimOffsetPx: 9,
    lead: 24,
    rise: 22,
    gap: 8,
    showPx: 18,
    hidePx: 14,
    fadeD0: 1.18,
    fadeD1: 1.62,
    sideSins: [-0.82, 0, 0.70],
  };

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function smoothstep(e0, e1, x) {
    if (e1 === e0) return x >= e1 ? 1 : 0;
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Exact tangent silhouette points on unit sphere seen from `camLocal` (in ellipsoid-local unit-sphere coords)
  // Returns { D, insideFade, count } and writes world-space silhouette points into `outXYZ` (Float32Array >= samples*3).
  function silhouetteUnitPoints(camLocal, samples, radii, outXYZ) {
    const cx = camLocal[0] / radii[0];
    const cy = camLocal[1] / radii[1];
    const cz = camLocal[2] / radii[2];
    const D = Math.hypot(cx, cy, cz);
    if (!Number.isFinite(D) || D <= 1.0001) {
      return { D: Number.isFinite(D) ? D : 0, insideFade: 0, count: 0 };
    }
    const nx = cx / D, ny = cy / D, nz = cz / D;
    const rCirc = Math.sqrt(Math.max(0, 1 - 1 / (D * D)));
    const centerScale = 1 / D;
    // Build stable orthonormal basis (u, v) perpendicular to n
    let ax = 0, ay = 1, az = 0;
    if (Math.abs(ny) > 0.9) { ax = 1; ay = 0; az = 0; }
    // u = normalize(cross(a, n))
    let ux = ay * nz - az * ny;
    let uy = az * nx - ax * nz;
    let uz = ax * ny - ay * nx;
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul; uy /= ul; uz /= ul;
    // v = cross(n, u)
    const vx = ny * uz - nz * uy;
    const vy = nz * ux - nx * uz;
    const vz = nx * uy - ny * ux;

    const nPts = samples | 0;
    const buf = outXYZ || new Float32Array(nPts * 3);
    const invD = centerScale;
    for (let i = 0; i < nPts; i++) {
      const th = (i / nPts) * Math.PI * 2;
      const c = Math.cos(th), s = Math.sin(th);
      const px = nx * invD + (ux * c + vx * s) * rCirc;
      const py = ny * invD + (uy * c + vy * s) * rCirc;
      const pz = nz * invD + (uz * c + vz * s) * rCirc;
      buf[i * 3] = px * radii[0];
      buf[i * 3 + 1] = py * radii[1];
      buf[i * 3 + 2] = pz * radii[2];
    }
    return {
      D,
      insideFade: smoothstep(DEFAULTS.fadeD0, DEFAULTS.fadeD1, D),
      count: nPts,
      points: buf,
    };
  }

  // Project ellipsoid rim through 4x4 column-major viewProjection matrix (matches Three.js Matrix4.elements!)
  function projectRim(camLocal, radii, vpMat16, viewW, viewH, samples, scratchXYZ, outScreenXY) {
    const nPts = samples | 0;
    const sil = silhouetteUnitPoints(camLocal, nPts, radii, scratchXYZ);
    if (sil.count === 0) return { D: sil.D, insideFade: 0, cx: viewW * 0.5, cy: viewH * 0.5, rEff: 0, rx: 0, ry: 0, count: 0 };
    const xy = outScreenXY || new Float32Array(nPts * 2);
    const m = vpMat16;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let sx = 0, sy = 0, ok = 0;
    for (let i = 0; i < nPts; i++) {
      const x = sil.points[i * 3], y = sil.points[i * 3 + 1], z = sil.points[i * 3 + 2];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w <= 1e-4) continue;
      const px = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * 0.5 + 0.5) * viewW;
      const py = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * 0.5) * viewH;
      xy[i * 2] = px; xy[i * 2 + 1] = py;
      sx += px; sy += py; ok++;
      if (px < minX) minX = px; if (px > maxX) maxX = px;
      if (py < minY) minY = py; if (py > maxY) maxY = py;
    }
    if (!ok) return { D: sil.D, insideFade: 0, cx: viewW * 0.5, cy: viewH * 0.5, rEff: 0, rx: 0, ry: 0, count: 0 };
    const rx = Math.max(0, (maxX - minX) * 0.5);
    const ry = Math.max(0, (maxY - minY) * 0.5);
    return {
      D: sil.D,
      insideFade: sil.insideFade,
      cx: (minX + maxX) * 0.5,
      cy: (minY + maxY) * 0.5,
      rx,
      ry,
      rEff: (rx + ry) * 0.5,
      count: ok,
      screenXY: xy,
    };
  }

  // Hysteresis visibility alpha (show at 18px, hide below 14px)
  function updateRimVis(prevVisible, rEff, D) {
    if (D !== undefined && D <= DEFAULTS.fadeD0) return { visible: false, alpha: 0 };
    const insideFade = D !== undefined ? smoothstep(DEFAULTS.fadeD0, DEFAULTS.fadeD1, D) : 1;
    const vis = prevVisible ? rEff >= DEFAULTS.hidePx : rEff >= DEFAULTS.showPx;
    const sizeAlpha = smoothstep(DEFAULTS.hidePx - 1, DEFAULTS.showPx + 6, rEff);
    return { visible: vis, alpha: vis ? sizeAlpha * insideFade : 0 };
  }

  // Single continuous branch-free label layout for ONE side (side = -1 left / +1 right)
  // Zero "if zoomedIn switch layout" discontinuities! Works cleanly for R = 20..1400+ px.
  function layoutSide(opts) {
    const cx = opts.cx, cy = opts.cy, R = Math.max(0, opts.R);
    const ring = R + (opts.rimOffsetPx !== undefined ? opts.rimOffsetPx : DEFAULTS.rimOffsetPx);
    const side = opts.side >= 0 ? 1 : -1;
    const safe = opts.safe; // { left, right, top, bottom }
    const lead = opts.lead !== undefined ? opts.lead : DEFAULTS.lead;
    const rise = opts.rise !== undefined ? opts.rise : DEFAULTS.rise;
    const gap = opts.gap !== undefined ? opts.gap : DEFAULTS.gap;
    const labels = opts.labels || []; // [{ w, h, sin }]
    const out = opts.out || new Array(labels.length);

    if (!labels.length) return out;
    const hasMid = labels.some((l) => Math.abs(l.sin) < 0.01);
    const maxAbsUp = Math.max(0.01, ...labels.filter((l) => l.sin < -0.01).map((l) => Math.abs(l.sin)));
    const maxAbsDn = Math.max(0.01, ...labels.filter((l) => l.sin > 0.01).map((l) => Math.abs(l.sin)));
    const maxSafeX = side > 0 ? Math.max(0, safe.right - cx) : Math.max(0, cx - safe.left);
    const roomUpBase = Math.max(0, cy - safe.top);
    const roomDnBase = Math.max(0, safe.bottom - cy);

    for (let i = 0; i < labels.length; i++) {
      const lb = labels[i];
      const h = lb.h || 34, w = lb.w || 100, s = lb.sin;
      const isMid = Math.abs(s) < 0.01;
      const room = s < 0
        ? Math.max(0, roomUpBase - h * 0.5 - rise)
        : Math.max(0, roomDnBase - h * 0.5 - rise);
      const maxAbsS = s < 0 ? maxAbsUp : maxAbsDn;
      const k = isMid ? 1 : Math.min(1, room / Math.max(1e-4, ring * maxAbsS));
      const aY = isMid ? 0 : ring * s * k;
      const aXmag = Math.sqrt(Math.max(0, ring * ring - aY * aY));
      const minSep = hasMid ? (h + gap) : (h + gap) * 0.5;
      const lY = isMid ? 0 : Math.sign(s) * Math.max(Math.abs(aY) + rise, minSep);
      // Clamp label Y softly within safe vertical bounds (continuous min/max!)
      const lYClamped = clamp(cy + lY, safe.top + h * 0.5, safe.bottom - h * 0.5) - cy;
      // Smooth continuous clearance outside Saturn's rings on mid-latitude labels (anchor ALWAYS stays on globe ring!)
      const ringClearR = opts.ringClearR || 0;
      const clearFrac = 1 - smoothstep(0.05, 0.52, Math.abs(s));
      const baseX = Math.max(aXmag + lead, ringClearR > 0 ? ringClearR * clearFrac + 12 * clearFrac : 0);
      const innerMag = Math.min(baseX, Math.max(0, maxSafeX - w));
      const leaderLen = Math.max(0, innerMag - aXmag);
      const leaderAlpha = smoothstep(0, lead, leaderLen);
      const ax = cx + side * aXmag;
      const ay = cy + aY;
      const lx = side > 0 ? cx + innerMag : cx - innerMag - w;
      const ly = cy + lYClamped - h * 0.5;
      // Anchor dot stays on the ring and fades smoothly if ring pushes past the viewport edge
      const onScreen = ax >= safe.left - 4 && ax <= safe.right + 4 && ay >= safe.top - 4 && ay <= safe.bottom + 4;
      const anchorDistOut = Math.max(safe.left - ax, ax - safe.right, safe.top - ay, ay - safe.bottom, 0);
      const anchorAlpha = onScreen ? 1 : 1 - smoothstep(0, 36, anchorDistOut);

      out[i] = {
        ax, ay, lx, ly, w, h,
        innerX: cx + side * innerMag,
        midY: cy + lYClamped,
        leaderAlpha,
        anchorAlpha,
        side,
        ring,
      };
    }
    // Guarantee zero vertical overlap between labels on the same side (continuous push)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < out.length - 1; i++) {
        const a = out[i], b = out[i + 1];
        const minGap = a.h + gap;
        const dy = b.midY - a.midY;
        if (dy < minGap) {
          const push = (minGap - dy) * 0.5;
          a.midY = Math.max(safe.top + a.h * 0.5, a.midY - push);
          b.midY = Math.min(safe.bottom - b.h * 0.5, b.midY + push);
          a.ly = a.midY - a.h * 0.5;
          b.ly = b.midY - b.h * 0.5;
        }
      }
    }
    return out;
  }

  // Axis-swapped continuous layout for portrait phones (2 top, 2 bottom — ONLY changes axis on viewport resize/rotate, NEVER on zoom!)
  function layoutPortrait(opts) {
    const cx = opts.cx, cy = opts.cy, R = Math.max(0, opts.R);
    const ring = R + (opts.rimOffsetPx !== undefined ? opts.rimOffsetPx : DEFAULTS.rimOffsetPx);
    const safe = opts.safe;
    const gap = opts.gap !== undefined ? opts.gap : DEFAULTS.gap;
    const labels = opts.labels || []; // up to 4: [topL, topR, botL, botR]
    const out = opts.out || new Array(labels.length);
    // Unified left/right order matching landscape: [topL=0, botL=1, topR=2, botR=3] so rotating never swaps sides!
    const sinX = [-0.58, -0.58, 0.58, 0.58];
    const dirY = [-1, 1, -1, 1];
    for (let i = 0; i < labels.length; i++) {
      const lb = labels[i];
      const w = lb.w || 132, h = lb.h || 38;
      const sy = dirY[i % 4], sx = sinX[i % 4];
      const halfSpan = Math.max(0, (safe.right - safe.left) * 0.5 - w * 0.5 - gap * 0.5);
      const k = Math.min(1, halfSpan / Math.max(1e-4, ring * Math.abs(sx)));
      const aX = ring * sx * k;
      const aYmag = Math.sqrt(Math.max(0, ring * ring - aX * aX));
      const ax = cx + aX, ay = cy + sy * aYmag;
      const rawCx = cx + Math.sign(sx) * Math.max(Math.abs(aX), w * 0.5 + gap * 0.5);
      const lcx = clamp(rawCx, safe.left + w * 0.5, safe.right - w * 0.5);
      const lcy = clamp(cy + sy * (aYmag + 26 + h * 0.5), safe.top + h * 0.5, safe.bottom - h * 0.5);
      const anchorOnScreen = ay >= safe.top - 4 && ay <= safe.bottom + 4 && ax >= safe.left - 4 && ax <= safe.right + 4;
      const anchorDistOut = Math.max(safe.left - ax, ax - safe.right, safe.top - ay, ay - safe.bottom, 0);
      const aAlpha = anchorOnScreen ? 1 : (1 - smoothstep(0, 32, anchorDistOut));
      out[i] = {
        ax, ay, lx: lcx - w * 0.5, ly: lcy - h * 0.5, w, h,
        innerX: lcx, midY: lcy,
        leaderAlpha: aAlpha * smoothstep(0, 18, Math.abs(lcy - ay) - h * 0.4),
        anchorAlpha: aAlpha,
        side: sy,
        ring,
      };
    }
    return out;
  }

  function layoutAll(opts) {
    const portrait = !!opts.portrait;
    if (portrait) {
      return layoutPortrait(opts);
    }
    const items = opts.labels || [];
    const half = Math.ceil(items.length / 2);
    const leftItems = items.slice(0, half).map((l, i) => ({
      w: l.w, h: l.h,
      sin: half === 1 ? 0 : (half === 2 ? (i === 0 ? -0.66 : 0.66) : DEFAULTS.sideSins[i % 3]),
    }));
    const rightItems = items.slice(half).map((l, i) => ({
      w: l.w, h: l.h,
      sin: (items.length - half) === 1 ? 0.48 : ((items.length - half) === 2 ? (i === 0 ? -0.66 : 0.66) : DEFAULTS.sideSins[i % 3]),
    }));
    const L = layoutSide({ ...opts, side: -1, labels: leftItems });
    const R = layoutSide({ ...opts, side: 1, labels: rightItems });
    return L.concat(R);
  }

  global.SkyRimLayout = {
    DEFAULTS,
    clamp,
    smoothstep,
    silhouetteUnitPoints,
    projectRim,
    updateRimVis,
    layoutSide,
    layoutPortrait,
    layoutAll,
  };
})(typeof window !== "undefined" ? window : globalThis);
