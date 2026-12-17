/* SkyCosmosView (SKY-061): draws one moment of the universe's history on a 2D canvas.
   draw(ctx, W, H, t, clock, L): t = seconds since the Big Bang (SkyCosmos), clock = wall seconds (twinkle only),
   L = labels {sun, mercury, venus, earth, mars, earthQ, mw, andromeda}.
   Scenes blend by time: inflation → hot plasma (blackbody colour of T) → the CMB clears → dark ages, the cosmic web
   grows with the scale factor → first stars and ionised bubbles → galaxies, brightness from the Madau & Dickinson 2014
   star-formation history → the Milky Way and an inset of the Sun's life (Schröder & Smith 2008: red giant to ~1.2 AU,
   mass loss widens the orbits) → Andromeda's approach → the stars going out.
   Shapes are illustrative; times, temperatures and sizes come from SkyCosmos. Browser only (window.SkyCosmosView). */
(function (global) {
  "use strict";
  const C = global.SkyCosmos;
  const YR = C ? C.YR : 31557600;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, f) => a + (b - a) * f;
  const smooth = (e0, e1, x) => { const f = clamp((x - e0) / (e1 - e0), 0, 1); return f * f * (3 - 2 * f); };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

  /* blackbody colour (Tanner Helland fit), T in K */
  function bb(T) {
    const t = clamp(T, 1000, 40000) / 100;
    let r, g, b;
    if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; }
    else { r = 329.7 * Math.pow(t - 60, -0.1332); g = 288.12 * Math.pow(t - 60, -0.0755); b = 255; }
    return [clamp(r, 0, 255) | 0, clamp(g, 0, 255) | 0, clamp(b, 0, 255) | 0];
  }
  /* Madau & Dickinson 2014 cosmic star-formation rate density, relative to its peak */
  function sfr(z) { const v = Math.pow(1 + z, 2.7) / (1 + Math.pow((1 + z) / 2.9, 5.6)); return v / 2.65; }

  /* ---- the field: nodes of a cosmic web (unit square), particles that fall toward them, CMB blobs ---- */
  let F = null;
  function build(n) {
    const R = rng(20251217), nodes = [], parts = [], cmb = [], mw = [];
    for (let i = 0; i < 26; i++) nodes.push({ x: R(), y: R(), m: 0.4 + R() * R() * 1.6, born: 0.15 + R() * 0.6 });
    // filaments: each particle sits between two near nodes (the web), drifting there from a uniform start
    for (let i = 0; i < n; i++) {
      const a = nodes[(R() * nodes.length) | 0];
      let best = null, bd = 9;
      for (let k = 0; k < 4; k++) { const b = nodes[(R() * nodes.length) | 0]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (b !== a && d < bd) { bd = d; best = b; } }
      const f = R(), j = R() < 0.55 ? 0.012 : 0.04;
      const tx = best ? lerp(a.x, best.x, f * f) : a.x, ty = best ? lerp(a.y, best.y, f * f) : a.y;
      parts.push({ x0: R(), y0: R(), x1: tx + (R() - 0.5) * j, y1: ty + (R() - 0.5) * j, ph: R() * 6.283, b: 0.4 + R() * 0.6 });
    }
    for (let i = 0; i < 160; i++) cmb.push({ x: R(), y: R(), r: 0.03 + R() * 0.09, s: R() < 0.5 ? -1 : 1 });
    // Milky Way: two-armed log spiral, a bar and a halo of old stars
    for (let i = 0; i < 1400; i++) {
      const arm = i % 2, rr = Math.pow(R(), 0.7), th = arm * Math.PI + Math.log(0.08 + rr) * 2.6 + (R() - 0.5) * 0.55;
      mw.push({ r: rr, th, z: (R() - 0.5) * 0.05, c: R() < 0.25 ? 1 : 0, b: 0.35 + R() * 0.65 });
    }
    F = { n, nodes, parts, cmb, mw };
  }

  /* ---- the Sun through its life (age in Gyr): radius (R☉), luminosity (L☉), surface temperature (K) ----
     Schröder & Smith 2008 and standard solar models; interpolated in log R and log L */
  const SUN = [
    [0, 0.89, 0.70, 5600], [4.567, 1.0, 1.0, 5772], [6.0, 1.06, 1.13, 5800], [8.0, 1.2, 1.45, 5820], [10.0, 1.45, 1.9, 5700],
    [11.0, 2.3, 2.3, 4900], [11.6, 5, 4.5, 4500], [12.0, 40, 180, 3600], [12.167, 256, 2730, 2600], [12.17, 11, 41, 4700],
    [12.27, 11, 44, 4700], [12.33, 150, 2000, 3000], [12.365, 0.08, 3500, 100000], [12.4, 0.0125, 2, 60000], [13.5, 0.0125, 0.01, 12000], [100, 0.0125, 1e-4, 3000],
  ];
  function sunAt(ageGyr) {
    if (global.SkyDeep) return global.SkyDeep.sunAt(ageGyr);   // SKY-062: one Sun model for both views
    if (ageGyr <= SUN[0][0]) return { R: SUN[0][1], L: SUN[0][2], T: SUN[0][3] };
    for (let i = 1; i < SUN.length; i++) {
      if (ageGyr <= SUN[i][0]) {
        const A = SUN[i - 1], B = SUN[i], f = (ageGyr - A[0]) / (B[0] - A[0]);
        return { R: Math.exp(lerp(Math.log(A[1]), Math.log(B[1]), f)), L: Math.exp(lerp(Math.log(A[2]), Math.log(B[2]), f)), T: lerp(A[3], B[3], f) };
      }
    }
    const Z = SUN[SUN.length - 1];
    return { R: Z[1], L: Z[2], T: Z[3] };
  }
  /* mass loss on the giant branches (1 → 0.668 M☉ at the RGB tip, 0.54 M☉ as a white dwarf): orbits widen as 1/M */
  function sunMass(ageGyr) { if (global.SkyDeep) return global.SkyDeep.sunMass(ageGyr); return ageGyr < 11.6 ? 1 : ageGyr < 12.167 ? lerp(1, 0.668, smooth(11.6, 12.167, ageGyr)) : ageGyr < 12.365 ? lerp(0.668, 0.54, smooth(12.17, 12.365, ageGyr)) : 0.54; }
  const PLANETS = [["mercury", 0.387, "#B9B2A8", 1.3], ["venus", 0.723, "#E8D3A0", 2], ["earth", 1.0, "#6FB4FF", 2.1], ["mars", 1.524, "#E0785A", 1.6]];
  const R_SUN_AU = 0.00465;

  function glow(ctx, x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + rgb + "," + a + ")"); g.addColorStop(1, "rgba(" + rgb + ",0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }

  function draw(ctx, W, H, t, clock, L) {
    if (!C) return;
    const n = W * H < 260000 ? 900 : 1500;
    if (!F || F.n !== n) build(n);
    const S = Math.max(W, H), ox = (W - S) / 2, oy = (H - S) / 2;
    const tCmb = C.EPOCHS.find((e) => e.id === "cmb").t, tSun = C.EPOCHS.find((e) => e.id === "sun").t;
    const yr = t / YR, lt = Math.log10(Math.max(t, 1e-45));
    ctx.save();
    ctx.fillStyle = "#020309"; ctx.fillRect(0, 0, W, H);

    // 1. inflation: a hot point blows up to fill the view
    if (t < 1e-30) {
      const f = clamp((lt + 43) / 12, 0, 1), r = lerp(2, S * 0.9, f * f);
      glow(ctx, W / 2, H / 2, r, "255,250,235", 1);
      glow(ctx, W / 2, H / 2, r * 0.35, "255,255,255", 1);
      ctx.restore(); return;
    }
    const lnA = C.lnAOfT(t), a = Math.exp(lnA), T = C.tempK(t);
    // 2. the opaque plasma (before the CMB), clearing over the next ~60% of its age
    const fog = 1 - smooth(tCmb, tCmb * 1.6, t);
    // CMB light seen through the clearing: hot blobs, redshifting into the infrared
    if (t > tCmb * 0.7 && t < 40e6 * YR) {
      const vis = smooth(tCmb * 0.7, tCmb * 1.2, t) * (1 - smooth(3e6 * YR, 40e6 * YR, t));
      const col = bb(Math.max(1000, T)), dim = clamp((T - 400) / 2600, 0.12, 1);
      for (let i = 0; i < F.cmb.length; i++) {
        const c = F.cmb[i], rr = c.r * S;
        glow(ctx, ox + c.x * S, oy + c.y * S, rr, col.join(","), (c.s > 0 ? 0.32 : 0.12) * vis * dim);
      }
    }
    // 3. the cosmic web: gas drifts from uniform into filaments as structure grows (~ the scale factor after the CMB)
    if (fog < 1 && yr < 3e12) {
      const aC = 1 / 1091, a3 = Math.exp(C.lnAOfT(3e9 * YR));
      const g = smooth(0, 1, (a - aC) / (a3 - aC));
      const late = smooth(25e9, 2e11, yr);                       // galaxies drift apart and fade: dark energy
      const gasA = (1 - fog) * lerp(0.35, 0.65, g) * (1 - smooth(0.6e9, 4e9, yr) * 0.35) * (1 - late);
      ctx.fillStyle = "rgba(150,170,220,1)";
      for (let i = 0; i < F.parts.length; i++) {
        const p = F.parts[i], x = ox + lerp(p.x0, p.x1, g) * S, y = oy + lerp(p.y0, p.y1, g) * S;
        ctx.globalAlpha = gasA * p.b; ctx.fillRect(x, y, 2, 2);
      }
      ctx.globalAlpha = 1;
      // first stars, ionised bubbles, then galaxies at the nodes
      const sf = yr > 5e7 ? sfr(C.zOfT(t)) : 0;
      const tRe = C.EPOCHS.find((e) => e.id === "reionization").t;
      if (yr > 6e7) {
        const bub = smooth(1e8 * YR, tRe, t), bubFade = 1 - smooth(tRe, tRe * 1.6, t);
        for (let k = 0; k < F.nodes.length; k++) {
          const nd = F.nodes[k], x = ox + nd.x * S, y = oy + nd.y * S;
          const on = smooth(nd.born * 0.15e9, nd.born * 0.15e9 + 0.08e9, yr);
          if (on <= 0) continue;
          if (bubFade > 0) glow(ctx, x, y, (0.03 + 0.2 * bub * nd.m) * S, "150,120,255", 0.16 * on * bubFade);
          const gal = smooth(0.25e9, 1.2e9, yr) * on * (1 - late * 0.9);
          if (gal > 0) {
            const bright = clamp(0.25 + 0.75 * sf, 0.2, 1) * gal, rgb = sf > 0.5 ? "190,215,255" : "255,236,200";
            const rr = (6 + 10 * nd.m * smooth(0.3e9, 6e9, yr)) * S / 600;
            glow(ctx, x, y, rr * 2.6, rgb, 0.35 * bright);
            ctx.save(); ctx.translate(x, y); ctx.rotate(nd.x * 7); ctx.scale(1, 0.45);
            glow(ctx, 0, 0, rr, "255,250,240", 0.9 * bright); ctx.restore();
          }
          if (yr < 1.5e9) {                                        // the first, huge blue stars flaring in the knots
            const fade = 1 - smooth(0.8e9, 1.5e9, yr);
            for (let q = 0; q < 3; q++) {
              const tw = 0.6 + 0.4 * Math.sin(clock * 3 + k * 1.7 + q * 2.1), sx = x + Math.sin(k * 3.1 + q * 2) * 10 * (q ? 1 : 0), sy = y + Math.cos(k * 2.3 + q * 2) * 10 * (q ? 1 : 0);
              glow(ctx, sx, sy, 7, "170,200,255", 0.55 * on * tw * fade);
              ctx.fillStyle = "rgba(235,245,255," + (0.95 * on * tw * fade) + ")"; ctx.fillRect(sx - 1, sy - 1, 2.4, 2.4);
            }
          }
        }
      }
    }
    if (fog > 0) {
      const col = bb(T);
      ctx.fillStyle = "rgba(" + col.join(",") + "," + fog + ")"; ctx.fillRect(0, 0, W, H);
      // the hotter and cooler patches that the CMB will freeze in (1 part in 100,000 in reality; exaggerated)
      for (let i = 0; i < F.cmb.length; i += 2) {
        const c = F.cmb[i];
        glow(ctx, ox + c.x * S, oy + c.y * S, c.r * S, c.s > 0 ? "255,255,255" : "120,40,0", 0.1 * fog);
      }
      // photons scattering off free electrons: short random streaks (the fog is opaque)
      ctx.strokeStyle = "rgba(255,255,255," + 0.35 * fog + ")"; ctx.lineWidth = 1;
      const R = rng(((clock * 12) | 0) + 7);
      ctx.beginPath();
      for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, d = R() * 6.283; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(d) * 7, y + Math.sin(d) * 7); }
      ctx.stroke();
    }
    ctx.restore();

    // 4. from shortly before the Sun forms: the Milky Way (crossfade), then an inset of the Sun's life
    const mwA = smooth(tSun - 1.2e9 * YR, tSun - 0.3e9 * YR, t) * (1 - smooth(25e9 * YR, 1e12 * YR, t));
    if (mwA > 0) drawMilkyWay(ctx, W, H, t, clock, L, mwA);
    if (t >= tSun - 0.05e9 * YR && yr < 1e12) drawSunInset(ctx, W, H, (t - tSun) / YR / 1e9, clock, L, smooth(tSun - 0.05e9 * YR, tSun, t));
    if (yr > 1e12) drawEnd(ctx, W, H, yr, clock);
  }

  function drawMilkyWay(ctx, W, H, t, clock, L, A) {
    const now = C.NOW_S, cx = W * 0.5, cy = H * 0.46, R = Math.min(W, H) * 0.42;
    const fy = (t - now) / YR / 1e9;                        // Gyr from today
    ctx.save();
    ctx.globalAlpha = A;
    ctx.fillStyle = "rgba(2,3,9,0.82)"; ctx.fillRect(0, 0, W, H);
    // Andromeda approaching (future): 2.5 Mly now; close pass ~+4.5 Gyr if it happens (the caption says ~50%)
    if (fy > -0.5 && fy < 12) {
      const f = smooth(0, 6, fy), ax = lerp(W * 0.12, cx - R * 0.15, f), ay = lerp(H * 0.12, cy - R * 0.1, f), ar = lerp(R * 0.18, R * 0.75, f);
      const merge = smooth(5, 8, fy);
      ctx.save(); ctx.globalAlpha = A * (1 - merge * 0.85); ctx.translate(ax, ay); ctx.rotate(-0.6); ctx.scale(1, 0.38);
      glow(ctx, 0, 0, ar, "235,225,255", 0.5); glow(ctx, 0, 0, ar * 0.3, "255,245,230", 0.9); ctx.restore();
      if (L && L.andromeda && merge < 0.5) { ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillStyle = "rgba(220,214,255,0.85)"; ctx.fillText(L.andromeda, ax + 8, ay + ar * 0.42 + 14); }
      if (merge > 0) { ctx.globalAlpha = A * merge; glow(ctx, cx, cy, R * 0.9, "255,230,200", 0.35); }
    }
    const rot = clock * 0.03 + t / YR / 2.3e8 * 6.2832 * 0.02;   // turns slowly (the real period, 230 Myr, sped up for display)
    const age = (t - C.EPOCHS[0].t) / YR / 1e9, old = smooth(14, 40, age);
    glow(ctx, cx, cy, R * 0.32, old > 0.5 ? "255,190,140" : "255,232,190", 0.55 * (1 - old * 0.6));
    for (let i = 0; i < F.mw.length; i++) {
      const p = F.mw[i], th = p.th + rot, rr = p.r * R;   // solid-body turn: the arms keep their shape
      const x = cx + Math.cos(th) * rr, y = cy + Math.sin(th) * rr * 0.55 + p.z * R;
      ctx.fillStyle = p.c && !old ? "rgba(170,200,255," + (0.8 * p.b) + ")" : "rgba(255," + (old ? 170 : 236) + "," + (old ? 130 : 210) + "," + (0.6 * p.b * (1 - old * 0.5)) + ")";
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    // the Sun's place: ~26,000 ly out, between two arms
    const sx = cx + R * 0.62 * Math.cos(rot * 0.7 + 2.2), sy = cy + R * 0.62 * Math.sin(rot * 0.7 + 2.2) * 0.55;
    if (t >= C.EPOCHS.find((e) => e.id === "sun").t) {
      ctx.strokeStyle = "rgba(223,188,114,0.95)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 6.2832); ctx.stroke();
      if (L && L.sun) { ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillStyle = "#DFBC72"; ctx.fillText(L.sun, sx + 9, sy + 4); }
    }
    if (L && L.mw) { ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillStyle = "rgba(244,240,232,0.75)"; ctx.fillText(L.mw, cx - ctx.measureText(L.mw).width / 2, Math.max(16, cy - R * 0.62 - 10)); }
    ctx.restore();
  }

  /* the inset: the Sun and the inner planets to scale in √AU, with the protoplanetary disc at the start */
  function drawSunInset(ctx, W, H, gyr, clock, L, A) {
    const age = gyr, s = sunAt(age), M = sunMass(age);   // gyr = the Sun's age
    const Ri = Math.min(W, H) * 0.24, cx = W - Ri - 10, cy = H - Ri - 10;
    const px = (au) => Ri * Math.sqrt(au / 2.2);
    ctx.save();
    ctx.globalAlpha = A;
    ctx.fillStyle = "rgba(4,6,14,0.9)"; ctx.strokeStyle = "rgba(223,188,114,0.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, Ri + 4, 0, 6.2832); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Ri + 3, 0, 6.2832); ctx.clip();
    // protoplanetary disc: the first ~50 Myr
    const disc = 1 - smooth(0.01, 0.06, gyr);
    if (disc > 0) {
      for (let k = 0; k < 3; k++) glow(ctx, cx, cy, px(0.3 + k * 0.9), "210,160,110", 0.18 * disc);
      ctx.fillStyle = "rgba(230,200,160," + 0.5 * disc + ")";
      const R = rng(99);
      for (let i = 0; i < 260; i++) { const r = px(0.1 + R() * 2.1), th = R() * 6.283 + clock * (0.4 / (0.3 + r / Ri)); ctx.fillRect(cx + Math.cos(th) * r, cy + Math.sin(th) * r * 0.9, 1.3, 1.3); }
    }
    // planetary nebula shell
    if (age > 12.33 && age < 12.6) {
      const f = smooth(12.33, 12.6, age), rr = px(0.5 + f * 1.8);
      ctx.strokeStyle = "rgba(120,220,200," + 0.6 * (1 - f) + ")"; ctx.lineWidth = 3 + 6 * (1 - f); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.stroke();
    }
    const sunAU = s.R * R_SUN_AU, rS = Math.max(2.2, px(sunAU)), col = bb(s.T).join(",");
    glow(ctx, cx, cy, rS * 2.4 + 4, col, 0.45);
    ctx.fillStyle = "rgb(" + col + ")"; ctx.beginPath(); ctx.arc(cx, cy, rS, 0, 6.2832); ctx.fill();
    // planets (they appear as the disc clears); orbits widen as the Sun loses mass
    const grow = smooth(0.005, 0.05, gyr);
    ctx.font = '600 12px "JetBrains Mono", monospace';
    for (let i = 0; i < PLANETS.length; i++) {
      const P = PLANETS[i], au = P[1] / M, r = px(au);
      const eaten = (age >= 12.167 && i < 2) || (sunAU >= au * 0.98 && age >= 11.9), earthQ = P[0] === "earth" && age >= 12.167;
      if (grow <= 0) continue;
      ctx.strokeStyle = "rgba(160,178,214," + (eaten ? 0.08 : 0.22) + ")"; ctx.lineWidth = 1; ctx.setLineDash(earthQ ? [3, 3] : []);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
      if (eaten || (earthQ && age < 12.4 && sunAU > au * 0.75)) {
        if (earthQ && !eaten) { ctx.fillStyle = "#DFBC72"; ctx.fillText(L && L.earthQ ? L.earthQ : "?", cx + r * 0.72 + 4, cy - r * 0.72); }
        continue;
      }
      const th = 2.4 + i * 1.3 + clock * 0.35 / Math.pow(au, 1.5);
      const x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r;
      ctx.fillStyle = P[2]; ctx.beginPath(); ctx.arc(x, y, P[3] * grow + 0.6, 0, 6.2832); ctx.fill();
      if (L && L[P[0]] && P[0] === "earth") {
        const tx = L[P[0]] + (earthQ ? " ?" : ""), tw = ctx.measureText(tx).width;
        ctx.fillStyle = "rgba(244,240,232,0.85)"; ctx.fillText(tx, x > cx ? x - tw - 5 : x + 5, y < cy ? y + 14 : y - 5);
      }
    }
    ctx.restore();
    if (L && L.sun) { ctx.font = '600 12px "JetBrains Mono", monospace'; ctx.fillStyle = "#DFBC72"; ctx.fillText(L.sun, cx - Ri - 6 - ctx.measureText(L.sun).width, cy - Ri + 12); }
    ctx.restore();
  }

  /* far future: the stars burn out, a few dim red dwarfs, then the dark */
  function drawEnd(ctx, W, H, yr, clock) {
    const f = clamp((Math.log10(yr) - 12) / 2, 0, 0.9), R = rng(5);   // a few dim red dwarfs linger
    ctx.save();
    for (let i = 0; i < 160; i++) {
      const x = R() * W, y = R() * H, b = R();
      if (b < f) continue;
      ctx.fillStyle = "rgba(255,120,80," + (0.55 * (1 - f) * (0.6 + 0.4 * Math.sin(clock + i))) + ")"; ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.restore();
  }

  global.SkyCosmosView = { draw, sunAt, sunMass, bb, sfr };
})(typeof window !== "undefined" ? window : globalThis);
