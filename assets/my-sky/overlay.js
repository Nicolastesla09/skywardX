/* SkyMySkyOverlay (SKY-205 A3): Physically honest sky motion overlay for dome2d & globe3d.
   Two separate coordinate modes:
   - "stars" (Against the Stars): samples topocentric EQJ J2000 directions and rotates them to EQD at the
     current frame's tNow so background stars stay fixed (showing true retrograde loops).
     Cursor marker matches the renderer's Equator(..., true, true) + Horizon(..., "normal") convention to < 0.5 px.
   - "tonight" (Tonight): samples topocentric Alt/Az at a fixed observer across the night against local horizon.
   Cleanly breaks polyline segments at the horizon (!xrayMode), behind camera, and across projection wraps.
   Works identically with WebGL and 2D Canvas fallback (no second RAF loop).
   Pure UMD: module.exports under Node, window.SkyMySkyOverlay in the browser. */
(function (global) {
  "use strict";

  const DAY = 86400000;
  const HOUR = 3600000;
  const J2000_MS = 946728000000;
  const DEG = Math.PI / 180;

  let trackCache = { key: "", samples: [], windowStart: 0, windowEnd: 0, frame: "" };
  let birthCache = { key: "", points: [] };
  let hitMarkers = [];
  let lastCursorPx = null;

  const isVi = (lang) => lang === "vi";
  const txt = (lang, vi, en) => (isVi(lang) ? vi : en);
  const toTime = (A, ms) => A.MakeTime((ms - J2000_MS) / DAY);
  const norm = (x) => ((x % 360) + 360) % 360;

  function canProForecast() {
    return !!(global.SkyLicense && global.SkyLicense.can && global.SkyLicense.can("my_star_forecast"));
  }

  function trackWindow(st) {
    if (!st) return { start: 0, end: DAY };
    const anchor = st.capturedNowMs || st.cursorMs;
    if (st.trackMode === "tonight") {
      return { start: st.cursorMs - 6 * HOUR, end: st.cursorMs + 6 * HOUR };
    }
    const pro = canProForecast();
    const days = pro ? (st.rangeDays || 30) : 7;
    if (st.bodyId === "Moon" && pro && days > 31) {
      const mOff = st.moonMonthOffset || 0;
      const start = anchor + mOff * 30 * DAY;
      return { start, end: start + 30 * DAY };
    }
    if (!pro && Number.isFinite(st.eventMs) && st.eventMs > anchor + 7 * DAY) {
      return { start: st.eventMs - 3.5 * DAY, end: st.eventMs + 3.5 * DAY };
    }
    if (st.kind === "birth" && st.birthContext && Number.isFinite(st.birthContext.birthMs)) {
      return { start: st.cursorMs - 15 * DAY, end: st.cursorMs + 15 * DAY };
    }
    return { start: anchor, end: anchor + days * DAY };
  }

  /* Cached pure track sampling outside per-frame projection loop */
  function getTrack(A, MS, st, obs) {
    const win = trackWindow(st);
    const stations = (st.events || []).filter((e) => e.kind === "station").map((e) => e.at);
    const mode = st.trackMode === "tonight" ? "tonight" : "stars";
    const key = [
      MS.ALGO_VERSION || "2",
      st.bodyId,
      mode,
      Math.round(win.start / 60000),
      Math.round(win.end / 60000),
      Number(obs.lat).toFixed(4),
      Number(obs.lon).toFixed(4),
      st.moonMonthOffset || 0,
    ].join("|");
    if (trackCache.key === key) return trackCache;
    const samples = MS.sampleTrack(A, st.bodyId, win.start, win.end, {
      mode,
      observer: obs,
      topocentric: true,
      stations,
    });
    trackCache = {
      key,
      samples,
      windowStart: win.start,
      windowEnd: win.end,
      frame: samples.length ? samples[0].frame : mode,
    };
    return trackCache;
  }

  /* Break projected points into safe drawable segments (horizon, behind camera, wrap jump). */
  function segmentPoints(points, opts) {
    opts = opts || {};
    const maxJump = Number.isFinite(opts.maxJumpPx) ? opts.maxJumpPx : 260;
    const segs = [];
    let cur = [];
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (!p || !p.ok) {
        if (cur.length >= 2) segs.push(cur);
        cur = [];
        continue;
      }
      if (cur.length) {
        const prev = cur[cur.length - 1];
        if (Math.hypot(p.x - prev.x, p.y - prev.y) > maxJump) {
          if (cur.length >= 2) segs.push(cur);
          cur = [];
        }
      }
      cur.push(p);
    }
    if (cur.length >= 2) segs.push(cur);
    return segs;
  }

  function eqjToHor(A, tNow, obs, raDeg, decDeg) {
    const v = A.VectorFromSphere(new A.Spherical(decDeg, raDeg, 1), tNow);
    const eqd = A.EquatorFromVector(A.RotateVector(A.Rotation_EQJ_EQD(tNow), v));
    const hor = A.Horizon(tNow, obs, eqd.ra, eqd.dec, "normal");
    return { az: norm(hor.azimuth), alt: hor.altitude };
  }

  function bodyHorNow(A, MS, bodyId, ms, obs) {
    const t = toTime(A, ms);
    if (MS.isNode(bodyId)) {
      const lon = MS.eclLon(A, bodyId, ms, false) * DEG;
      const T = t.tt / 36525;
      const eps = (23.4392911 - 0.0130042 * T) * DEG;
      const raH = norm(Math.atan2(Math.sin(lon) * Math.cos(eps), Math.cos(lon)) / DEG) / 15;
      const dec = Math.asin(Math.sin(eps) * Math.sin(lon)) / DEG;
      const hor = A.Horizon(t, obs, raH, dec, "normal");
      return { az: norm(hor.azimuth), alt: hor.altitude };
    }
    const eq = A.Equator(bodyId, t, obs, true, true);
    const hor = A.Horizon(t, obs, eq.ra, eq.dec, "normal");
    return { az: norm(hor.azimuth), alt: hor.altitude };
  }

  function drawArrowhead(ctx, x1, y1, x2, y2, color) {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const len = 7;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - len * Math.cos(ang - 0.45), y2 - len * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - len * Math.cos(ang + 0.45), y2 - len * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* Optional 12 × 30° Tropical Zodiac Bands drawn along the ecliptic (separate from real constellations) */
  function drawTropicalBands(ctx, A, MS, tNow, obs, project, xray, cw, ch, redMode) {
    const T = tNow.tt / 36525;
    const eps = (23.4392911 - 0.0130042 * T) * DEG;
    const maxJump = Math.min(cw, ch) * 0.45;
    const colLine = redMode ? "rgba(255, 110, 90, 0.42)" : "rgba(223, 188, 114, 0.38)";
    const colLbl = redMode ? "rgba(255, 160, 140, 0.9)" : "rgba(244, 219, 157, 0.88)";

    const eclToHor = (lonDeg) => {
      const l = lonDeg * DEG;
      const raH = norm(Math.atan2(Math.sin(l) * Math.cos(eps), Math.cos(l)) / DEG) / 15;
      const dec = Math.asin(Math.sin(eps) * Math.sin(l)) / DEG;
      const h = A.Horizon(tNow, obs, raH, dec, "normal");
      return { az: norm(h.azimuth), alt: h.altitude };
    };

    ctx.save();
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let s = 0; s < 12; s++) {
      const startLon = s * 30;
      const pts = [];
      for (let d = 0; d <= 30; d += 5) {
        const h = eclToHor(startLon + d);
        if (!xray && h.alt < 0) { pts.push(null); continue; }
        const p = project(h.az, h.alt);
        pts.push(p && p.isFront !== false && p.visible !== false ? { ok: true, x: p.x, y: p.y } : null);
      }
      const segs = segmentPoints(pts, { maxJumpPx: maxJump });
      ctx.strokeStyle = colLine;
      ctx.lineWidth = 2;
      ctx.setLineDash([2, 4]);
      segs.forEach((seg) => {
        ctx.beginPath();
        ctx.moveTo(seg[0].x, seg[0].y);
        for (let i = 1; i < seg.length; i++) ctx.lineTo(seg[i].x, seg[i].y);
        ctx.stroke();
      });
      // Sign tick at boundary
      const hb = eclToHor(startLon);
      if (xray || hb.alt >= 0) {
        const pb = project(hb.az, hb.alt);
        if (pb && pb.isFront !== false && pb.visible !== false) {
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(pb.x, pb.y, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = colLbl;
          ctx.fill();
        }
      }
      // Midpoint symbol label (30° tropical band)
      const hm = eclToHor(startLon + 15);
      if (xray || hm.alt >= 0) {
        const pm = project(hm.az, hm.alt);
        if (pm && pm.isFront !== false && pm.visible !== false) {
          ctx.fillStyle = colLbl;
          ctx.fillText(MS.SIGNS[s].sym + " 30°", pm.x, pm.y - 12);
        }
      }
    }
    ctx.restore();
  }

  /* Draw Birth Sky hollow markers (○) at the historical instant alongside current solid markers (●) */
  function drawBirthMarkers(ctx, A, MS, st, tNow, obs, project, xray, redMode) {
    if (!st.showBirthMarkers || !st.birthContext || !Number.isFinite(st.birthContext.birthMs)) return;
    const birthMs = st.birthContext.birthMs;
    const bodies = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
    const key = `${birthMs}|${obs.lat.toFixed(3)}|${obs.lon.toFixed(3)}`;
    if (birthCache.key !== key) {
      const pts = bodies.map((id) => {
        const w = MS.where(A, id, birthMs, obs);
        return { id, raDeg: w.ra, decDeg: w.dec };
      });
      birthCache = { key, points: pts };
    }
    ctx.save();
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const colBirth = redMode ? "#ff9c8a" : "#f6e7c1";
    const colNow = redMode ? "#ff4e3d" : "#6ee0b8";

    birthCache.points.forEach((bp) => {
      const hb = eqjToHor(A, tNow, obs, bp.raDeg, bp.decDeg);
      if (xray || hb.alt >= 0) {
        const pb = project(hb.az, hb.alt);
        if (pb && pb.isFront !== false && pb.visible !== false) {
          ctx.strokeStyle = colBirth;
          ctx.lineWidth = 1.7;
          ctx.beginPath();
          ctx.arc(pb.x, pb.y, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = colBirth;
          ctx.fillText("○ " + bp.id, pb.x + 10, pb.y);
        }
      }
      // Show solid marker only when cursor moved away from birth time
      if (Math.abs(st.cursorMs - birthMs) > 1800e3) {
        const hn = bodyHorNow(A, MS, bp.id, st.cursorMs, obs);
        if (xray || hn.alt >= 0) {
          const pn = project(hn.az, hn.alt);
          if (pn && pn.isFront !== false && pn.visible !== false) {
            ctx.fillStyle = colNow;
            ctx.beginPath();
            ctx.arc(pn.x, pn.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    });
    ctx.restore();
  }

  /* Two Skies overlaid EQJ comparison markers (A gold ○ vs B blue ◇, Night-Vision safe) */
  function drawTwoSkiesOverlay(ctx, A, MS, st, tNow, obs, project, xray, redMode) {
    if (st.kind !== "compare" || !st.twoSkies || !st.twoSkies.a || !st.twoSkies.b) return;
    const colA = redMode ? "#ffb8a6" : "#dfbc72";
    const colB = redMode ? "#ff6b57" : "#7ec8ff";
    const drawSet = (person, isA) => {
      const ms = person.birthMs;
      if (!Number.isFinite(ms)) return;
      ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].forEach((id) => {
        const w = MS.where(A, id, ms, obs);
        const h = eqjToHor(A, tNow, obs, w.ra, w.dec);
        if (!xray && h.alt < 0) return;
        const p = project(h.az, h.alt);
        if (!p || p.isFront === false || p.visible === false) return;
        ctx.save();
        ctx.strokeStyle = isA ? colA : colB;
        ctx.lineWidth = isA ? 2 : 1.8;
        if (isA) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - 8);
          ctx.lineTo(p.x + 8, p.y);
          ctx.lineTo(p.x, p.y + 8);
          ctx.lineTo(p.x - 8, p.y);
          ctx.closePath();
          ctx.stroke();
        }
        ctx.fillStyle = isA ? colA : colB;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText((isA ? "A·" : "B·") + id.slice(0, 3), p.x + 10, p.y + (isA ? -4 : 7));
        ctx.restore();
      });
    };
    drawSet(st.twoSkies.a, true);
    drawSet(st.twoSkies.b, false);
  }

  /* Main per-frame draw hook called inside BOTH drawDome2DFrame & drawGlobe3DFrame */
  function draw(args) {
    hitMarkers = [];
    lastCursorPx = null;
    const S = global.SkyMySkySession;
    const MS = global.SkyMyStar;
    const A = global.Astronomy;
    if (!S || !MS || !A || !S.isActive()) return;
    const st = S.getState();
    const { ctx, simDate, obs: obsRaw, project, cw, ch, xrayMode, nightVision } = args;
    if (!ctx || !project || !obsRaw || !Number.isFinite(obsRaw.lat) || !Number.isFinite(obsRaw.lon)) return;

    const obs = new A.Observer(obsRaw.lat, obsRaw.lon, 0);
    const tNow = toTime(A, simDate.getTime());
    const maxJump = Math.min(cw, ch) * 0.45;
    const redMode = !!nightVision;

    if (st.showTropicalBands) {
      drawTropicalBands(ctx, A, MS, tNow, obs, project, xrayMode, cw, ch, redMode);
    }

    if (st.kind === "compare") {
      drawTwoSkiesOverlay(ctx, A, MS, st, tNow, obs, project, xrayMode, redMode);
      return;
    }

    if (st.showBirthMarkers) {
      drawBirthMarkers(ctx, A, MS, st, tNow, obs, project, xrayMode, redMode);
    }

    // Track rendering
    const tr = getTrack(A, MS, st, obsRaw);
    const pastPts = [];
    const futurePts = [];
    for (let i = 0; i < tr.samples.length; i++) {
      const s = tr.samples[i];
      const hor = tr.frame === "altaz_topocentric"
        ? { az: s.az, alt: s.alt }
        : eqjToHor(A, tNow, obs, s.raDeg, s.decDeg);
      if (!xrayMode && hor.alt < 0) {
        pastPts.push(null);
        futurePts.push(null);
        continue;
      }
      const p = project(hor.az, hor.alt);
      const pt = p && p.isFront !== false && p.visible !== false ? { ok: true, x: p.x, y: p.y, ms: s.ms } : null;
      if (s.ms <= st.cursorMs) {
        pastPts.push(pt);
        futurePts.push(null);
      } else {
        if (pastPts.length && pastPts[pastPts.length - 1] && !futurePts.length) futurePts.push(pastPts[pastPts.length - 1]);
        futurePts.push(pt);
        pastPts.push(null);
      }
    }

    const colPast = redMode ? "rgba(255, 110, 90, 0.42)" : "rgba(223, 188, 114, 0.46)";
    const colFuture = redMode ? "rgba(255, 145, 125, 0.92)" : "rgba(223, 188, 114, 0.95)";

    // Past segment (muted solid)
    ctx.save();
    ctx.strokeStyle = colPast;
    ctx.lineWidth = 2;
    ctx.setLineDash([]);
    segmentPoints(pastPts, { maxJumpPx: maxJump }).forEach((seg) => {
      ctx.beginPath();
      ctx.moveTo(seg[0].x, seg[0].y);
      for (let i = 1; i < seg.length; i++) ctx.lineTo(seg[i].x, seg[i].y);
      ctx.stroke();
    });

    // Future segment (dashed + directional arrowheads)
    ctx.strokeStyle = colFuture;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    segmentPoints(futurePts, { maxJumpPx: maxJump }).forEach((seg) => {
      ctx.beginPath();
      ctx.moveTo(seg[0].x, seg[0].y);
      for (let i = 1; i < seg.length; i++) ctx.lineTo(seg[i].x, seg[i].y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let k = Math.floor(seg.length / 3); k < seg.length; k += Math.max(8, Math.floor(seg.length / 3))) {
        const a = seg[k - 1], b = seg[k];
        if (Math.hypot(b.x - a.x, b.y - a.y) > 4) drawArrowhead(ctx, a.x, a.y, b.x, b.y, colFuture);
      }
      ctx.setLineDash([5, 4]);
    });
    ctx.restore();

    // Event markers along the track (synced with DOM event list via hitTest)
    const pro = canProForecast();
    (st.events || []).forEach((ev, idx) => {
      if (!pro && idx > 0 && ev.at > st.capturedNowMs + 7 * DAY) return;
      if (ev.at < tr.windowStart || ev.at > tr.windowEnd) return;
      const hor = tr.frame === "altaz_topocentric"
        ? bodyHorNow(A, MS, st.bodyId, ev.at, obs)
        : (() => {
            const w = MS.where(A, st.bodyId, ev.at, obsRaw);
            return eqjToHor(A, tNow, obs, w.ra, w.dec);
          })();
      if (!xrayMode && hor.alt < 0) return;
      const p = project(hor.az, hor.alt);
      if (!p || p.isFront === false || p.visible === false) return;
      const sel = ev.id === st.eventId;
      ctx.save();
      ctx.fillStyle = sel ? (redMode ? "#ffb8a6" : "#dfbc72") : (redMode ? "#ff7766" : "#f4f0e8");
      ctx.strokeStyle = "#07090f";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, sel ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      hitMarkers.push({ x: p.x, y: p.y, r: sel ? 20 : 16, event: ev });
    });

    // Current cursor marker — EXACT same Horizon(tNow, obs, Equator(..., true, true)) convention as planet renderer!
    const chNow = bodyHorNow(A, MS, st.bodyId, st.cursorMs, obs);
    if (xrayMode || chNow.alt >= 0) {
      const pc = project(chNow.az, chNow.alt);
      if (pc && pc.isFront !== false && pc.visible !== false) {
        lastCursorPx = { x: pc.x, y: pc.y, az: chNow.az, alt: chNow.alt, body: st.bodyId, frame: tr.frame };
        ctx.save();
        const col = redMode ? "#ffb2a6" : "#dfbc72";
        if (MS.isNode(st.bodyId)) {
          // Hollow geometric crossing marker for invisible lunar nodes (La Hầu / Kế Đô)
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pc.x, pc.y, 11, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(pc.x - 8, pc.y - 8); ctx.lineTo(pc.x + 8, pc.y + 8);
          ctx.moveTo(pc.x + 8, pc.y - 8); ctx.lineTo(pc.x - 8, pc.y + 8);
          ctx.stroke();
        } else {
          ctx.strokeStyle = col;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pc.x, pc.y, 12, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function hitTest(x, y) {
    let best = null;
    for (let i = 0; i < hitMarkers.length; i++) {
      const m = hitMarkers[i];
      const d = Math.hypot(x - m.x, y - m.y);
      if (d <= m.r && (!best || d < best.d)) best = { d, event: m.event };
    }
    return best ? best.event : null;
  }

  function getLastCursorPixel() { return lastCursorPx ? Object.assign({}, lastCursorPx) : null; }
  function clearCache() { trackCache.key = ""; birthCache.key = ""; }

  /* Render overlay controls inside #mysky-overlay-ctrls */
  function renderControls(st, mount, lang) {
    if (!mount || !st) return;
    const S = global.SkyMySkySession;
    const pro = canProForecast();
    mount.textContent = "";

    const mkBtn = (label, active, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mysky-btn" + (active ? " is-active" : "");
      b.textContent = label;
      b.addEventListener("click", fn);
      return b;
    };

    const lbl1 = document.createElement("p");
    lbl1.className = "mysky-section-lbl";
    lbl1.textContent = txt(lang, "Hệ chiếu đường đi", "Track reference frame");
    mount.appendChild(lbl1);

    const modeRow = document.createElement("div");
    modeRow.className = "mysky-seg";
    modeRow.appendChild(mkBtn(txt(lang, "Qua nền sao", "Against the Stars"), st.trackMode === "stars", () => S.setTrackMode("stars")));
    modeRow.appendChild(mkBtn(txt(lang, "Tối nay", "Tonight"), st.trackMode === "tonight", () => S.setTrackMode("tonight")));
    modeRow.appendChild(mkBtn(txt(lang, "🌐 Xem toàn đường", "🌐 View full track"), false, () => {
      if (global.SkyMySkyOverlayHost && global.SkyMySkyOverlayHost.setGlobe) global.SkyMySkyOverlayHost.setGlobe();
    }));
    mount.appendChild(modeRow);

    const note = document.createElement("p");
    note.style.cssText = "font-size:12px;color:#cbd2df;margin:4px 0 0;line-height:1.35";
    note.textContent = st.trackMode === "stars"
      ? txt(lang, "Hướng thiên thể trên nền sao EQJ (cố định nền sao, hiện vòng nghịch hành). Không phải hướng la bàn tương lai.", "Sky direction against fixed EQJ stars (shows retrograde loops). Not a future compass bearing.")
      : txt(lang, "Độ cao & phương vị Alt/Az tại địa điểm cố định qua buổi tối.", "Topocentric Alt/Az path at a fixed location across tonight.");
    mount.appendChild(note);

    // Range selector (entitlement enforced)
    const lbl2 = document.createElement("p");
    lbl2.className = "mysky-section-lbl";
    lbl2.textContent = txt(lang, "Khoảng thời gian", "Time window");
    mount.appendChild(lbl2);
    const rangeRow = document.createElement("div");
    rangeRow.className = "mysky-seg";
    const ranges = [
      { d: 1, l: txt(lang, "Tối nay", "Tonight"), mode: "tonight", free: true },
      { d: 7, l: txt(lang, "7 ngày", "7 days"), mode: "stars", free: true },
      { d: 30, l: txt(lang, "30 ngày", "30 days"), mode: "stars", free: false },
      { d: 365, l: txt(lang, "1 năm", "1 year"), mode: "stars", free: false },
    ];
    ranges.forEach((rg) => {
      const active = rg.mode === "tonight" ? st.trackMode === "tonight" : (st.trackMode === "stars" && st.rangeDays === rg.d);
      rangeRow.appendChild(mkBtn((!rg.free && !pro ? "🔒 " : "") + rg.l, active, () => {
        if (!rg.free && !pro) {
          if (global.SkyMySkyOverlayHost && global.SkyMySkyOverlayHost.openPro) global.SkyMySkyOverlayHost.openPro();
          return;
        }
        S.patch({ trackMode: rg.mode, rangeDays: rg.d, moonMonthOffset: 0 });
      }));
    });
    mount.appendChild(rangeRow);

    // Moon monthly chunking when viewing 1 year
    if (st.bodyId === "Moon" && pro && st.rangeDays > 31 && st.trackMode === "stars") {
      const mRow = document.createElement("div");
      mRow.className = "mysky-seg";
      mRow.appendChild(mkBtn(txt(lang, "◀ Tháng trước", "◀ Prev month"), false, () => S.patch({ moonMonthOffset: Math.max(0, (st.moonMonthOffset || 0) - 1) })));
      const tag = document.createElement("span");
      tag.className = "mysky-btn";
      tag.textContent = txt(lang, `Tháng ${(st.moonMonthOffset || 0) + 1}/12`, `Month ${(st.moonMonthOffset || 0) + 1}/12`);
      mRow.appendChild(tag);
      mRow.appendChild(mkBtn(txt(lang, "Tháng sau ▶", "Next month ▶"), false, () => S.patch({ moonMonthOffset: Math.min(11, (st.moonMonthOffset || 0) + 1) })));
      mount.appendChild(mRow);
    }

    // Real Constellations vs 30° Tropical Zodiac Bands
    const lbl3 = document.createElement("p");
    lbl3.className = "mysky-section-lbl";
    lbl3.textContent = txt(lang, "Lớp đối chiếu bầu trời", "Reference bands");
    mount.appendChild(lbl3);
    const lRow = document.createElement("div");
    lRow.className = "mysky-seg";
    lRow.appendChild(mkBtn(txt(lang, "Chòm sao thật", "Real constellations"), !!st.showRealConstellations, () => {
      const next = !st.showRealConstellations;
      S.patch({ showRealConstellations: next });
      if (global.SkyMySkyOverlayHost && global.SkyMySkyOverlayHost.setConstellations) global.SkyMySkyOverlayHost.setConstellations(next);
    }));
    lRow.appendChild(mkBtn(txt(lang, "Cung hoàng đạo (30°)", "Tropical bands (30°)"), !!st.showTropicalBands, () => {
      S.patch({ showTropicalBands: !st.showTropicalBands });
    }));
    mount.appendChild(lRow);
  }

  const api = {
    draw,
    hitTest,
    getLastCursorPixel,
    segmentPoints,
    trackWindow,
    renderControls,
    clearCache,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyMySkyOverlay = api;
})(typeof window !== "undefined" ? window : globalThis);
