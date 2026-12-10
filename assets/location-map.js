/* SkyLocMap: tiny equirectangular canvas map for picking an observing location.
   Reuses the shipped Earth textures (Solar System Scope, CC BY 4.0). No tiles, no network. */
(function () {
  "use strict";
  const DAY_SRC = "./assets/planets/earth_day_2k.webp";
  const NIGHT_SRC = "./assets/planets/earth_night_2k.webp";
  const S_MAX = 60;
  const M = {
    canvas: null, ctx: null, wrap: null, ro: null, open: false,
    W: 0, H: 0, dpr: 1, cLon: 0, cLat: 0, s: 1,
    day: null, night: null, dayReady: false, nightLum: null, NW: 0, NH: 0,
    lights: true, marker: null, cur: null, spots: [], onPick: null, onView: null,
    dirty: false, raf: 0, ptrs: new Map(), gesture: null, lastTap: null, bound: false,
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrapDelta = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
  const normLon = (l) => ((((l + 180) % 360) + 360) % 360) - 180;
  const round4 = (v) => Math.round(v * 1e4) / 1e4;
  const sMin = () => Math.max(0.2, M.W / 360);

  function constrain() {
    M.s = clamp(M.s, sMin(), S_MAX);
    const half = M.H / (2 * M.s);
    M.cLat = half >= 90 ? 0 : clamp(M.cLat, -90 + half, 90 - half);
    M.cLon = normLon(M.cLon);
  }

  function dirty() {
    if (M.dirty || !M.open) return;
    M.dirty = true;
    M.raf = requestAnimationFrame(draw);
  }

  function xOf(lon) { return M.W / 2 + wrapDelta(lon - M.cLon) * M.s; }
  function yOf(lat) { return M.H / 2 - (lat - M.cLat) * M.s; }

  function resize() {
    if (!M.canvas) return;
    const w = M.canvas.clientWidth, h = M.canvas.clientHeight;
    if (!w || !h) return;
    M.dpr = Math.min(window.devicePixelRatio || 1, 2);
    M.W = w; M.H = h;
    M.canvas.width = Math.round(w * M.dpr);
    M.canvas.height = Math.round(h * M.dpr);
    M.ctx.setTransform(M.dpr, 0, 0, M.dpr, 0, 0);
    if (M.fresh) { M.s = Math.max(sMin() * 1.6, M.H / 180); M.fresh = false; }
    constrain();
    dirty();
  }

  function loadImages() {
    if (!M.day) {
      M.day = new Image();
      M.day.onload = () => { M.dayReady = true; dirty(); };
      M.day.src = DAY_SRC;
    }
    if (!M.night) {
      M.night = new Image();
      M.night.onload = () => {
        try {
          const c = document.createElement("canvas");
          c.width = M.NW = M.night.naturalWidth; c.height = M.NH = M.night.naturalHeight;
          const x = c.getContext("2d", { willReadFrequently: true });
          x.drawImage(M.night, 0, 0);
          const d = x.getImageData(0, 0, c.width, c.height).data;
          const lum = new Uint8Array(c.width * c.height);
          for (let i = 0, j = 0; i < d.length; i += 4, j++) lum[j] = Math.max(d[i], d[i + 1], d[i + 2]);
          M.nightLum = lum;
        } catch (e) { M.nightLum = null; }
        dirty();
      };
      M.night.src = NIGHT_SRC;
    }
  }

  function drawTiles(ctx, img) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    const dw = 360 * M.s, dh = 180 * M.s;
    const x0 = M.W / 2 + (-180 - M.cLon) * M.s;
    const dy = yOf(90);
    const vy0 = Math.max(0, dy), vy1 = Math.min(M.H, dy + dh);
    if (vy1 <= vy0) return;
    for (let k = -1; k <= 1; k++) {
      const dx = x0 + dw * k;
      const vx0 = Math.max(0, dx), vx1 = Math.min(M.W, dx + dw);
      if (vx1 <= vx0) continue;
      ctx.drawImage(img, ((vx0 - dx) / dw) * iw, ((vy0 - dy) / dh) * ih, ((vx1 - vx0) / dw) * iw, ((vy1 - vy0) / dh) * ih, vx0, vy0, vx1 - vx0, vy1 - vy0);
    }
  }

  function draw() {
    M.dirty = false;
    const ctx = M.ctx;
    if (!M.open || !ctx || !M.W) return;
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#07090F";
    ctx.fillRect(0, 0, M.W, M.H);
    if (M.dayReady) drawTiles(ctx, M.day);
    if (M.lights && M.night && M.night.complete && M.night.naturalWidth) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, Math.max(0, yOf(90)), M.W, Math.min(M.H, 180 * M.s));
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.95;
      drawTiles(ctx, M.night);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    }
    // graticule
    const step = M.s > 6 ? 10 : 30;
    ctx.lineWidth = 1;
    ctx.font = "9px monospace";
    for (let lon = -180; lon <= 180; lon += step) {
      for (let k = -1; k <= 1; k++) {
        const x = xOf(lon) + 360 * M.s * k;
        if (x < -1 || x > M.W + 1) continue;
        ctx.strokeStyle = "rgba(244,240,232,0.12)";
        ctx.beginPath(); ctx.moveTo(x, Math.max(0, yOf(90))); ctx.lineTo(x, Math.min(M.H, yOf(-90))); ctx.stroke();
      }
    }
    for (let lat = -90; lat <= 90; lat += step) {
      const y = yOf(lat);
      if (y < 0 || y > M.H) continue;
      ctx.strokeStyle = lat === 0 ? "rgba(244,240,232,0.25)" : "rgba(244,240,232,0.12)";
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(M.W, y); ctx.stroke();
    }
    // spots
    const labels = [];
    for (const sp of M.spots) {
      const y = yOf(sp.lat);
      if (y < -10 || y > M.H + 10) continue;
      const x = xOf(sp.lon);
      if (x < -10 || x > M.W + 10) continue;
      ctx.fillStyle = sp.kind === "observatory" ? "#DFBC72" : (sp.ida ? "#4AC29A" : "#F4F0E8");
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(7,9,15,0.8)"; ctx.lineWidth = 1; ctx.stroke();
      if (M.s >= 8) labels.push({ x, y, t: sp.en || sp.id });
    }
    if (labels.length) {
      ctx.font = "10px monospace";
      ctx.textBaseline = "middle";
      const placed = [];
      let n = 0;
      for (const l of labels) {
        if (n >= 40) break;
        const w = ctx.measureText(l.t).width;
        const r = { x0: l.x + 6, y0: l.y - 6, x1: l.x + 6 + w, y1: l.y + 6 };
        if (placed.some((p) => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0)) continue;
        placed.push(r); n++;
        ctx.fillStyle = "rgba(7,9,15,0.7)"; ctx.fillRect(r.x0 - 1, r.y0 + 1, w + 2, 10);
        ctx.fillStyle = "#F4F0E8"; ctx.fillText(l.t, r.x0, l.y);
      }
    }
    if (M.cur) {
      const x = xOf(M.cur.lon), y = yOf(M.cur.lat);
      ctx.strokeStyle = "#4AC29A"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
    }
    if (M.marker) {
      const x = xOf(M.marker.lon), y = yOf(M.marker.lat);
      ctx.strokeStyle = "#DFBC72"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.moveTo(x, y - 14); ctx.lineTo(x, y + 14); ctx.stroke();
      ctx.fillStyle = "#DFBC72";
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#07090F"; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  function localXY(e) {
    const r = M.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function invert(x, y) {
    return { lat: M.cLat - (y - M.H / 2) / M.s, lon: normLon(M.cLon + (x - M.W / 2) / M.s) };
  }

  function zoomAt(f, x, y) {
    const before = invert(x, y);
    M.s = clamp(M.s * f, sMin(), S_MAX);
    // keep the point under (x, y) fixed
    M.cLon = before.lon - (x - M.W / 2) / M.s;
    M.cLat = before.lat + (y - M.H / 2) / M.s;
    constrain();
    dirty();
    if (M.onView) M.onView();
  }

  function setMarker(lat, lon) { M.marker = { lat, lon }; dirty(); }

  function tap(x, y) {
    const p = invert(x, y);
    if (Math.abs(p.lat) > 90) return;
    let best = null, bd = 14;
    for (const sp of M.spots) {
      const dy = yOf(sp.lat) - y;
      const dx = xOf(sp.lon) - x;
      const d = Math.hypot(dx, dy);
      if (d <= bd) { bd = d; best = sp; }
    }
    if (best) { setMarker(best.lat, best.lon); if (M.onPick) M.onPick({ lat: best.lat, lon: best.lon, spot: best }); return; }
    const lat = round4(clamp(p.lat, -90, 90)), lon = round4(p.lon);
    setMarker(lat, lon);
    if (M.onPick) M.onPick({ lat, lon, spot: null });
  }

  function pinchState() {
    const a = [...M.ptrs.values()];
    const mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
    return { dist: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, mx, my };
  }

  function rebaseSingle() {
    const a = [...M.ptrs.values()][0];
    M.gesture = { mode: "pan", sx: a.x, sy: a.y, cLon: M.cLon, cLat: M.cLat, moved: true, t0: performance.now(), x0: a.x, y0: a.y };
  }

  function onDown(e) {
    if (!M.open) return;
    try { M.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const p = localXY(e);
    M.ptrs.set(e.pointerId, p);
    if (M.ptrs.size === 1) {
      M.gesture = { mode: "pan", sx: p.x, sy: p.y, cLon: M.cLon, cLat: M.cLat, moved: false, t0: performance.now(), x0: p.x, y0: p.y };
    } else if (M.ptrs.size === 2) {
      const ps = pinchState();
      M.gesture = { mode: "pinch", dist: ps.dist, s: M.s, moved: true, t0: 0 };
    }
  }

  function onMove(e) {
    if (!M.ptrs.has(e.pointerId)) return;
    M.ptrs.set(e.pointerId, localXY(e));
    const g = M.gesture;
    if (!g) return;
    if (g.mode === "pinch" && M.ptrs.size >= 2) {
      const ps = pinchState();
      const ns = clamp(g.s * ps.dist / g.dist, sMin(), S_MAX);
      zoomAt(ns / M.s, ps.mx, ps.my);
    } else if (g.mode === "pan" && M.ptrs.size === 1) {
      const p = [...M.ptrs.values()][0];
      if (!g.moved && Math.hypot(p.x - g.x0, p.y - g.y0) > 6) g.moved = true;
      if (g.moved) {
        M.cLon = g.cLon - (p.x - g.sx) / M.s;
        M.cLat = g.cLat + (p.y - g.sy) / M.s;
        constrain();
        dirty();
        if (M.onView) M.onView();
      }
    }
  }

  function onUp(e) {
    const had = M.ptrs.has(e.pointerId);
    const p = M.ptrs.get(e.pointerId);
    M.ptrs.delete(e.pointerId);
    try { M.canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    if (!had) return;
    const g = M.gesture;
    if (g && g.mode === "pan" && !g.moved && e.type === "pointerup" && performance.now() - g.t0 < 350 && p) {
      const now = performance.now();
      const lt = M.lastTap;
      if (lt && now - lt.t < 300 && Math.hypot(lt.x - p.x, lt.y - p.y) < 20) {
        M.lastTap = null;
        zoomAt(2, p.x, p.y);
      } else {
        M.lastTap = { t: now, x: p.x, y: p.y };
        tap(p.x, p.y);
      }
    }
    if (M.ptrs.size === 1) rebaseSingle();
    else if (M.ptrs.size === 0) M.gesture = null;
  }

  function bind() {
    if (M.bound) return;
    M.bound = true;
    const c = M.canvas;
    c.addEventListener("pointerdown", onDown);
    c.addEventListener("pointermove", onMove);
    c.addEventListener("pointerup", onUp);
    c.addEventListener("pointercancel", onUp);
    c.addEventListener("wheel", (e) => {
      if (!M.open) return;
      e.preventDefault();
      const p = localXY(e);
      zoomAt(Math.pow(1.2, -e.deltaY / 100), p.x, p.y);
    }, { passive: false });
  }

  const SkyLocMap = {
    open(o) {
      M.canvas = o.canvas;
      M.ctx = M.canvas.getContext("2d");
      M.wrap = M.canvas.parentElement;
      M.spots = o.spots || [];
      M.onPick = o.onPick || null;
      M.onView = o.onView || null;
      M.lights = o.lights !== false;
      M.marker = null;
      M.cur = Number.isFinite(o.lat) ? { lat: o.lat, lon: o.lon } : null;
      M.cLat = Number.isFinite(o.lat) ? o.lat : 0;
      M.cLon = Number.isFinite(o.lon) ? o.lon : 0;
      M.open = true;
      M.ptrs.clear(); M.gesture = null; M.lastTap = null;
      M.W = 0;
      M.fresh = true;
      bind();
      loadImages();
      M.canvas.style.touchAction = "none";
      resize();
      if (M.ro) M.ro.disconnect();
      if (typeof ResizeObserver !== "undefined" && M.wrap) {
        M.ro = new ResizeObserver(() => resize());
        M.ro.observe(M.wrap);
      }
      dirty();
    },
    close() {
      M.open = false;
      if (M.ro) { M.ro.disconnect(); M.ro = null; }
      if (M.raf) { cancelAnimationFrame(M.raf); M.raf = 0; }
      M.dirty = false;
      M.ptrs.clear(); M.gesture = null;
    },
    isOpen() { return M.open; },
    setLights(b) { M.lights = !!b; dirty(); },
    zoomBy(f, cx, cy) { zoomAt(f, cx == null ? M.W / 2 : cx, cy == null ? M.H / 2 : cy); },
    recenter(lat, lon) { M.cLat = lat; M.cLon = lon; constrain(); dirty(); },
    setCurrent(lat, lon) { M.cur = { lat, lon }; dirty(); },
    setView(lat, lon, scale) { M.cLat = lat; M.cLon = lon; if (scale) M.s = scale; constrain(); dirty(); },
    getView() { return { cLat: M.cLat, cLon: M.cLon, scale: M.s, marker: M.marker, ready: M.dayReady && M.W > 0 }; },
    project(lat, lon) {
      const r = M.canvas.getBoundingClientRect();
      return { x: r.left + xOf(lon), y: r.top + yOf(lat) };
    },
    setMarker,
    nightLevel(lat, lon) {
      if (!M.nightLum) return null;
      const cx = Math.floor(((normLon(lon) + 180) / 360) * M.NW) % M.NW;
      const cy = clamp(Math.floor(((90 - lat) / 180) * M.NH), 0, M.NH - 1);
      let mx = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = clamp(cy + dy, 0, M.NH - 1);
        for (let dx = -1; dx <= 1; dx++) {
          const xx = (cx + dx + M.NW) % M.NW;
          const v = M.nightLum[yy * M.NW + xx];
          if (v > mx) mx = v;
        }
      }
      return mx;
    },
  };
  window.SkyLocMap = SkyLocMap;
})();
