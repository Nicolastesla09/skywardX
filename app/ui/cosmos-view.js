/* SkyCosmosView (SKY-061, pictures redone in SKY-137): draws one moment of the universe's history on a 2D canvas.
   draw(ctx, W, H, t, clock, L, still): t = seconds since the Big Bang (SkyCosmos), clock = wall seconds (drift and
   twinkle only), L = labels {sun, mercury, venus, earth, mars, earthQ, mw, andromeda}, still = no motion, no crossfade.
   Scenes blend by time: inflation → hot plasma (blackbody colour of T) → the CMB clears → dark ages, the cosmic web
   grows with the scale factor → first stars and ionised bubbles → galaxies, brightness from the Madau & Dickinson 2014
   star-formation history → the Milky Way and an inset of the Sun's life (Schröder & Smith 2008: red giant to ~1.2 AU,
   mass loss widens the orbits) → Andromeda's approach → the stars going out.
   The pictures come ready-made from SkyCosmosArt and are only placed here. Shapes are illustrative; times,
   temperatures and sizes come from SkyCosmos. Browser only (window.SkyCosmosView). */
(function (global) {
  "use strict";
  const C = global.SkyCosmos;
  const YR = C ? C.YR : 31557600;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, f) => a + (b - a) * f;
  const smooth = (e0, e1, x) => { const f = clamp((x - e0) / (e1 - e0), 0, 1); return f * f * (3 - 2 * f); };
  const Art = () => global.SkyCosmosArt;
  const rng = (seed) => Art().rng(seed);
  const FONT = '600 12px "JetBrains Mono", monospace';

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

  /* ---- the field: knots of the cosmic web (unit square), matter that falls toward them, far-off galaxies ---- */
  let F = null;
  function build() {
    const R = rng(20251217), nodes = [], parts = [], field = [];
    for (let i = 0; i < 26; i++) nodes.push({ x: R(), y: R(), m: 0.4 + R() * R() * 1.6, born: 0.15 + R() * 0.6 });
    // each particle sits between two near knots (the web), drifting there from a uniform start
    for (let i = 0; i < 1100; i++) {
      const a = nodes[(R() * nodes.length) | 0];
      let best = null, bd = 9;
      for (let k = 0; k < 4; k++) { const b = nodes[(R() * nodes.length) | 0]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (b !== a && d < bd) { bd = d; best = b; } }
      const f = R(), j = R() < 0.55 ? 0.012 : 0.04;
      const tx = best ? lerp(a.x, best.x, f * f) : a.x, ty = best ? lerp(a.y, best.y, f * f) : a.y;
      parts.push({ x0: R(), y0: R(), x1: tx + (R() - 0.5) * j, y1: ty + (R() - 0.5) * j, b: 0.35 + R() * 0.65 });
    }
    // the galaxies of each knot and of the space between: kind (0..5), size, tilt, angle, depth 0..1
    const pick = () => (R() < 0.7 ? (R() * 4) | 0 : 4 + ((R() * 2) | 0));
    nodes.forEach((n, i) => { n.kind = i % 7 === 3 ? 4 : i % 4; n.tilt = 0.34 + R() * 0.6; n.rot = R() * 6.283; n.young = 6 + (i % 2); });
    for (let i = 0; i < 64; i++) {
      const n = nodes[i % nodes.length], near = i % 3 !== 0;
      field.push({ x: near ? n.x + (R() - 0.5) * 0.11 : R(), y: near ? n.y + (R() - 0.5) * 0.11 : R(), kind: pick(), s: 0.25 + R() * R() * 0.75, tilt: 0.3 + R() * 0.65, rot: R() * 6.283, d: R(), born: R() });
    }
    F = { nodes, parts, field };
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
  const PLANETS = [["mercury", 0.387, "#B9B2A8", 1.6], ["venus", 0.723, "#E8D3A0", 2.4], ["earth", 1.0, "#6FB4FF", 2.6], ["mars", 1.524, "#E0785A", 2]];
  const R_SUN_AU = 0.00465;

  /* one soft light */
  function glow(ctx, x, y, r, rgb, a) {
    if (a <= 0.004 || r <= 0) return;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(Art().glow(rgb), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  /* a sprite turned and tilted like a disc in space */
  function disc(ctx, img, x, y, r, rot, tilt, a) {
    if (a <= 0.004) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, tilt);
    ctx.drawImage(img, -r, -r, r * 2, r * 2);
    ctx.restore();
  }
  /* a cloud layer covering the view, slowly drifting and breathing */
  function cloud(ctx, W, H, img, a, zoom, dx, dy, turn) {
    if (a <= 0.004) return;
    const S = Math.hypot(W, H) * zoom;
    ctx.save();
    ctx.globalAlpha = Math.min(1, a);
    ctx.translate(W / 2 + dx * S * 0.06, H / 2 + dy * S * 0.06); ctx.rotate(turn);
    ctx.drawImage(img, -S / 2, -S / 2, S, S);
    ctx.restore();
  }

  function scene(ctx, W, H, t, clock, L) {
    if (!F) build();
    const A = Art();
    const S = Math.max(W, H), ox = (W - S) / 2, oy = (H - S) / 2;
    const tCmb = C.EPOCHS.find((e) => e.id === "cmb").t, tSun = C.EPOCHS.find((e) => e.id === "sun").t;
    const yr = t / YR, lt = Math.log10(Math.max(t, 1e-45));
    ctx.fillStyle = "#020309"; ctx.fillRect(0, 0, W, H);

    // 1. inflation: a hot point blows up to fill the view, carrying the ripples that will grow into structure
    if (t < 1e-30) {
      const f = clamp((lt + 43) / 12, 0, 1), r = lerp(S * 0.08, S * 1.1, f * f);
      ctx.globalCompositeOperation = "lighter";
      glow(ctx, W / 2, H / 2, r, "255,196,120", 0.95);
      glow(ctx, W / 2, H / 2, r * 0.55, "255,238,206", 1);
      glow(ctx, W / 2, H / 2, r * 0.22, "255,255,255", 1);
      cloud(ctx, W, H, A.gas("light"), 0.15 + 0.55 * f, 0.45 + f * 1.3, 0, 0, clock * 0.05);
      cloud(ctx, W, H, A.gas("ember"), 0.5 * f, 0.8 + f * 1.6, 0, 0, -clock * 0.04 + 1.9);
      ctx.globalCompositeOperation = "source-over";
      return;
    }
    const lnA = C.lnAOfT(t), a = Math.exp(lnA), T = C.tempK(t);
    // 2. the opaque plasma (before the CMB), clearing over the next ~60% of its age
    const fog = 1 - smooth(tCmb, tCmb * 1.6, t);
    // the background light seen through the clearing: warm clouds, redshifting into the infrared
    if (t > tCmb * 0.7 && t < 40e6 * YR) {
      const vis = smooth(tCmb * 0.7, tCmb * 1.2, t) * (1 - smooth(3e6 * YR, 40e6 * YR, t));
      const dim = clamp((T - 400) / 2600, 0.16, 1);
      cloud(ctx, W, H, A.gas("ember"), vis * (0.25 + 0.75 * dim), 1.15, Math.sin(clock * 0.04), Math.cos(clock * 0.03), 0.3);
      cloud(ctx, W, H, A.gas("ember"), vis * 0.45 * dim, 1.9, -Math.sin(clock * 0.03), 0, 2.4);
    }
    // 3. the cosmic web: gas drifts from uniform into filaments as structure grows (~ the scale factor after the CMB)
    if (fog < 1 && yr < 3e12) {
      const aC = 1 / 1091, a3 = Math.exp(C.lnAOfT(3e9 * YR));
      const g = smooth(0, 1, (a - aC) / (a3 - aC));
      const late = smooth(25e9, 2e11, yr);                       // galaxies drift apart and fade: dark energy
      const clear = 1 - fog, lit = smooth(2e6 * YR, 60e6 * YR, t), young = 1 - smooth(1.5e9, 8e9, yr);
      const thick = clear * (1 - late) * lit;
      // far behind: galaxies too small to tell apart
      const deep = smooth(0.8e9, 3e9, yr) * (1 - late);
      cloud(ctx, W, H, A.deepField(), 0.8 * deep, 1.05, Math.sin(clock * 0.02), 0, 0);
      ctx.globalCompositeOperation = "lighter";
      cloud(ctx, W, H, A.gas("web"), thick * (0.34 + 0.2 * young), 1.2, Math.sin(clock * 0.025), Math.cos(clock * 0.02), 0);
      cloud(ctx, W, H, A.gas("web"), thick * 0.2 * young, 2.1, -Math.sin(clock * 0.04), 0, 1.7);
      // the threads sharpen as matter gathers
      const webA = clear * lit * (0.25 + 0.75 * g) * (1 - late) * (0.55 + 0.45 * young);
      if (webA > 0.004) { ctx.globalAlpha = webA; ctx.drawImage(A.web(F.nodes), ox, oy, S, S); }
      ctx.globalCompositeOperation = "source-over";
      const gasA = clear * lerp(0.35, 0.5, g) * (1 - smooth(0.6e9, 4e9, yr) * 0.5) * (1 - late);
      ctx.fillStyle = "rgba(160,182,236,1)";
      for (let i = 0; i < F.parts.length; i++) {
        const p = F.parts[i], x = ox + lerp(p.x0, p.x1, g) * S, y = oy + lerp(p.y0, p.y1, g) * S;
        ctx.globalAlpha = gasA * p.b; ctx.fillRect(x, y, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
      galaxies(ctx, W, H, t, clock, late);
    }
    if (fog > 0) {
      const col = bb(T);
      ctx.globalAlpha = fog; ctx.fillStyle = "rgb(" + col.join(",") + ")"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      // the hotter and cooler patches that the CMB will freeze in (1 part in 100,000 in reality; exaggerated),
      // two layers moving against each other for depth
      cloud(ctx, W, H, A.gas("dark"), 0.55 * fog, 1.1, Math.sin(clock * 0.11), Math.cos(clock * 0.09), 0);
      cloud(ctx, W, H, A.gas("light"), 0.6 * fog, 1.3, -Math.sin(clock * 0.14), Math.sin(clock * 0.07), 2.1);
      cloud(ctx, W, H, A.gas("dark"), 0.3 * fog, 2.3, -Math.cos(clock * 0.06), Math.sin(clock * 0.05), 4);
      // photons scattering off free electrons: short random streaks (the fog is opaque)
      ctx.strokeStyle = "rgba(255,255,255," + 0.4 * fog + ")"; ctx.lineWidth = 1;
      const R = rng(((clock * 12) | 0) + 7);
      ctx.beginPath();
      for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H, d = R() * 6.283; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(d) * 7, y + Math.sin(d) * 7); }
      ctx.stroke();
    }

    // 4. from shortly before the Sun forms: the Milky Way (crossfade), then an inset of the Sun's life
    const mwA = smooth(tSun - 1.2e9 * YR, tSun - 0.3e9 * YR, t) * (1 - smooth(25e9 * YR, 1e12 * YR, t));
    if (mwA > 0) drawMilkyWay(ctx, W, H, t, clock, L, mwA);
    if (yr > 5e10) drawEnd(ctx, W, H, yr, clock);
    ctx.globalAlpha = 1;
    ctx.drawImage(A.vignette(), 0, 0, W, H);
    if (t >= tSun - 0.05e9 * YR && yr < 1e12) drawSunInset(ctx, W, H, (t - tSun) / YR / 1e9, clock, L, smooth(tSun - 0.05e9 * YR, tSun, t));
  }

  /* first stars, ionised bubbles, then galaxies at the knots and between them */
  function galaxies(ctx, W, H, t, clock, late) {
    const A = Art(), S = Math.max(W, H), ox = (W - S) / 2, oy = (H - S) / 2, yr = t / YR;
    if (yr <= 6e7) return;
    const unit = Math.min(S, 900) / 600, sf = sfr(C.zOfT(t)), tRe = C.EPOCHS.find((e) => e.id === "reionization").t;
    const bub = smooth(1e8 * YR, tRe, t), bubFade = smooth(0.7e8 * YR, 1.4e8 * YR, t) * (1 - smooth(tRe, tRe * 1.6, t));
    const mature = smooth(1.2e9, 4e9, yr), grown = smooth(0.3e9, 6e9, yr), alive = 1 - late * 0.9;
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < F.nodes.length; k++) {
      const n = F.nodes[k], x = ox + n.x * S, y = oy + n.y * S;
      if (x < -S * 0.15 || x > W + S * 0.15 || y < -S * 0.15 || y > H + S * 0.15) continue;
      const on = smooth(n.born * 0.15e9, n.born * 0.15e9 + 0.08e9, yr);
      if (on <= 0) continue;
      if (bubFade > 0) {   // laid over, not added: overlapping bubbles must not burn out to white
        ctx.globalCompositeOperation = "source-over";
        disc(ctx, A.bubble(k % 3), x, y, (0.022 + 0.085 * bub * (0.5 + n.m * 0.5)) * S, n.rot, 0.85, 0.55 * on * bubFade);
        ctx.globalCompositeOperation = "lighter";
      }
      const gal = smooth(0.25e9, 1.2e9, yr) * on * alive;
      if (gal > 0) {
        const bright = clamp(0.55 + 0.45 * sf, 0.4, 1) * gal;
        const r = (11 + 15 * n.m * grown) * unit, turn = n.rot + clock * 0.015;
        // young clumps give way to shaped galaxies
        disc(ctx, A.galaxy(n.young), x, y, r * 0.8, turn, 0.75, bright * (1 - mature));
        disc(ctx, A.galaxy(n.kind), x, y, r * 1.15, turn, n.tilt, bright * mature);
      }
      if (yr < 1.5e9) {                                        // the first, huge blue stars flaring in the knots
        const fade = 1 - smooth(0.8e9, 1.5e9, yr);
        glow(ctx, x, y, 22 * unit, "120,150,255", 0.35 * on * fade);
        for (let q = 0; q < 4; q++) {
          const tw = 0.75 + 0.25 * Math.sin(clock * 3 + k * 1.7 + q * 2.1), far = q ? 9 + q * 4 : 0;
          const sx = x + Math.sin(k * 3.1 + q * 2.4) * far * unit, sy = y + Math.cos(k * 2.3 + q * 2.4) * far * unit, r = (q ? 7 + (q % 2) * 3 : 15) * unit * (0.8 + n.m * 0.25);
          ctx.globalAlpha = on * tw * fade;
          ctx.drawImage(A.star(q === 2 ? "200,170,255" : "150,188,255"), sx - r, sy - r, r * 2, r * 2);
          ctx.globalAlpha = 1;
        }
      }
    }
    const many = smooth(0.3e9, 2e9, yr) * alive;
    if (many > 0) {
      for (const g of F.field) {
        if (g.born > many) continue;
        const x = ox + g.x * S + Math.sin(clock * 0.03 + g.d * 6) * 6 * g.d, y = oy + g.y * S;
        if (x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
        const r = (4 + 15 * g.s * grown) * unit * (0.45 + 0.55 * g.d);
        disc(ctx, A.galaxy(g.born < 0.4 && mature < 1 ? 6 + (g.kind % 2) : g.kind), x, y, r, g.rot, g.tilt, (0.35 + 0.55 * g.d) * smooth(g.born, g.born + 0.15, many));
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function label(ctx, W, text, x, y, color) {
    ctx.font = FONT;
    const tw = ctx.measureText(text).width, tx = clamp(x, 6, W - 6 - tw);
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(2,3,9,0.85)"; ctx.strokeText(text, tx, y);
    ctx.fillStyle = color; ctx.fillText(text, tx, y);
  }

  function drawMilkyWay(ctx, W, H, t, clock, L, A) {
    const art = Art(), now = C.NOW_S, cx = W * 0.5, cy = H * 0.46, R = Math.min(W, H) * 0.44;
    const fy = (t - now) / YR / 1e9;                        // Gyr from today
    ctx.save();
    ctx.globalAlpha = A * 0.62;
    ctx.fillStyle = "#020309"; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    let andro = null;
    // Andromeda approaching (future): 2.5 Mly now; close pass ~+4.5 Gyr if it happens (the caption says ~50%)
    if (fy > -0.5 && fy < 12) {
      const f = smooth(0, 6, fy), ax = lerp(W * 0.2, cx - R * 0.15, f), ay = lerp(H * 0.15, cy - R * 0.1, f), ar = lerp(R * 0.3, R * 0.85, f);
      const merge = smooth(5, 8, fy);
      disc(ctx, art.andromeda(), ax, ay, ar, -0.6, 0.38, A * (1 - merge * 0.85));
      if (merge < 0.5) andro = [ax - 30, ay + ar * 0.42 + 14, ay - ar * 0.42 - 8];
      if (merge > 0) glow(ctx, cx, cy, R * 1.1, "255,226,190", A * merge * 0.45);
    }
    const rot = clock * 0.03 + t / YR / 2.3e8 * 6.2832 * 0.02;   // turns slowly (the real period, 230 Myr, sped up for display)
    const age = (t - C.EPOCHS[0].t) / YR / 1e9, old = smooth(14, 40, age);
    glow(ctx, cx, cy, R * 1.25, "90,100,180", A * 0.2 * (1 - old));
    const paint = (red, alpha) => {
      if (alpha <= 0.004) return;
      ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.scale(1, 0.55); ctx.rotate(rot);
      ctx.drawImage(art.milkyWay(red), -R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
      ctx.restore();
    };
    paint(false, A * (1 - old));
    paint(true, A * old * (1 - 0.35 * smooth(40, 500, age)));
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = A;
    // the Sun's place: ~26,000 ly out, between two arms
    const sx = cx + R * 0.62 * Math.cos(rot + 2.2), sy = cy + R * 0.62 * Math.sin(rot + 2.2) * 0.55;
    if (t >= C.EPOCHS.find((e) => e.id === "sun").t) {
      ctx.strokeStyle = "rgba(223,188,114,0.95)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 6.2832); ctx.stroke();
      if (L && L.sun) label(ctx, W, L.sun, sx + 9, sy + 4, "#DFBC72");
    }
    if (andro && L && L.andromeda) {
      // above the galaxy instead when it would run into the Sun's name
      const hit = Math.abs(andro[1] - (sy + 4)) < 16 && andro[0] < sx + 90 && andro[0] + 80 > sx - 8;
      label(ctx, W, L.andromeda, andro[0], hit ? andro[2] : andro[1], "#DCD6FF");
    }
    if (L && L.mw) { ctx.font = FONT; label(ctx, W, L.mw, cx - ctx.measureText(L.mw).width / 2, Math.max(16, cy - R * 0.62 - 12), "#F4F0E8"); }
    ctx.restore();
  }

  /* the inset: the Sun and the inner planets to scale in √AU, with the protoplanetary disc at the start */
  function drawSunInset(ctx, W, H, gyr, clock, L, A) {
    const art = Art(), age = gyr, s = sunAt(age), M = sunMass(age);   // gyr = the Sun's age
    const Ri = Math.min(W, H) * 0.24, cx = W - Ri - 10, cy = H - Ri - 10;
    const px = (au) => Ri * Math.sqrt(au / 2.2);
    ctx.save();
    ctx.globalAlpha = A;
    ctx.fillStyle = "rgba(4,6,14,0.92)"; ctx.strokeStyle = "rgba(223,188,114,0.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, Ri + 4, 0, 6.2832); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Ri + 3, 0, 6.2832); ctx.clip();
    // protoplanetary disc: the first ~50 Myr
    const dust = 1 - smooth(0.01, 0.06, gyr);
    if (dust > 0) {
      for (let k = 0; k < 3; k++) glow(ctx, cx, cy, px(0.3 + k * 0.9), "210,160,110", 0.3 * dust * A);
      ctx.globalAlpha = A;
      ctx.fillStyle = "rgba(230,200,160," + 0.55 * dust + ")";
      const R = rng(99);
      for (let i = 0; i < 260; i++) { const r = px(0.1 + R() * 2.1), th = R() * 6.283 + clock * (0.4 / (0.3 + r / Ri)); ctx.fillRect(cx + Math.cos(th) * r, cy + Math.sin(th) * r * 0.9, 1.3, 1.3); }
    }
    // planetary nebula shell
    if (age > 12.33 && age < 12.6) {
      const f = smooth(12.33, 12.6, age), rr = px(0.5 + f * 1.8);
      disc(ctx, art.bubble(1), cx, cy, rr * 1.15, f * 1.4, 0.9, A * (1 - f * 0.7));
      ctx.globalAlpha = A;
      ctx.strokeStyle = "rgba(120,220,200," + 0.6 * (1 - f) + ")"; ctx.lineWidth = 3 + 6 * (1 - f); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.stroke();
    }
    const sunAU = s.R * R_SUN_AU, rS = Math.max(2.6, px(sunAU)), col = bb(s.T).join(",");
    glow(ctx, cx, cy, rS * 2.4 + 8, col, 0.7 * A);
    ctx.globalAlpha = A;
    ctx.fillStyle = "rgb(" + col + ")"; ctx.beginPath(); ctx.arc(cx, cy, rS, 0, 6.2832); ctx.fill();
    glow(ctx, cx - rS * 0.2, cy - rS * 0.2, rS * 0.9, "255,255,255", 0.55 * A);
    ctx.globalAlpha = A;
    // planets (they appear as the disc clears); orbits widen as the Sun loses mass
    const grow = smooth(0.005, 0.05, gyr);
    ctx.font = FONT;
    for (let i = 0; i < PLANETS.length; i++) {
      const P = PLANETS[i], au = P[1] / M, r = px(au);
      const eaten = (age >= 12.167 && i < 2) || (sunAU >= au * 0.98 && age >= 11.9), earthQ = P[0] === "earth" && age >= 12.167;
      if (grow <= 0) continue;
      ctx.strokeStyle = "rgba(160,178,214," + (eaten ? 0.08 : 0.26) + ")"; ctx.lineWidth = 1; ctx.setLineDash(earthQ ? [3, 3] : []);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
      if (eaten || (earthQ && age < 12.4 && sunAU > au * 0.75)) {
        if (earthQ && !eaten) { ctx.fillStyle = "#DFBC72"; ctx.fillText(L && L.earthQ ? L.earthQ : "?", cx + r * 0.72 + 4, cy - r * 0.72); }
        continue;
      }
      const th = 2.4 + i * 1.3 + clock * 0.35 / Math.pow(au, 1.5);
      const x = cx + Math.cos(th) * r, y = cy + Math.sin(th) * r, pr = P[3] * grow + 0.6;
      ctx.fillStyle = P[2]; ctx.beginPath(); ctx.arc(x, y, pr, 0, 6.2832); ctx.fill();
      // the side away from the Sun is dark
      ctx.fillStyle = "rgba(4,6,14,0.55)"; const away = Math.atan2(y - cy, x - cx); ctx.beginPath(); ctx.arc(x, y, pr, away - 1.5708, away + 1.5708); ctx.fill();
      if (L && L[P[0]] && P[0] === "earth") {
        const tx = L[P[0]] + (earthQ ? " ?" : ""), tw = ctx.measureText(tx).width;
        ctx.fillStyle = "rgba(244,240,232,0.85)"; ctx.fillText(tx, x > cx ? x - tw - 5 : x + 5, y < cy ? y + 14 : y - 5);
      }
    }
    ctx.restore();
    // the inset's own title sits on its top edge, inside the screen
    if (L && L.sun) { ctx.font = FONT; const tw = ctx.measureText(L.sun).width; label(ctx, W, L.sun, cx - tw / 2, cy - Ri - 10, "#DFBC72"); }
    ctx.restore();
  }

  /* far future: the stars burn out; a few dim red dwarfs, cold white dwarfs and black holes, then the dark */
  function drawEnd(ctx, W, H, yr, clock) {
    const art = Art(), inA = smooth(Math.log10(5e10), Math.log10(3e11), Math.log10(yr)), f = clamp((Math.log10(yr) - 12) / 2, 0, 0.85), R = rng(5);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    cloud(ctx, W, H, art.gas("ember"), 0.12 * inA * (1 - f), 1.4, 0, 0, 1.1);
    for (let i = 0; i < 170; i++) {
      const x = R() * W, y = R() * H, b = R(), r = 2 + Math.pow(R(), 4) * 9;
      if (b < f) continue;
      glow(ctx, x, y, r, "255,112,74", inA * (0.9 - 0.5 * f) * (0.75 + 0.25 * Math.sin(clock + i)));
    }
    for (let i = 0; i < 9; i++) glow(ctx, R() * W, R() * H, 2.5 + R() * 2, "196,214,255", inA * 0.7);
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 4; i++) {
      const x = W * (0.12 + R() * 0.76), y = H * (0.12 + R() * 0.7), r = 5 + R() * 7;
      glow(ctx, x, y, r * 2.6, "150,104,190", inA * 0.3);
      ctx.globalAlpha = inA; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = "rgba(214,168,255,0.55)"; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* a jump (slider, previous, next) fades from the picture that was there instead of cutting */
  const FADE_S = 0.5;
  let last = null, old = null, oldAt = -9, pattern = null, patternCtx = null;
  function draw(ctx, W, H, t, clock, L, still) {
    if (!C || !Art()) return;
    const u = C.uOfT(t), cv = ctx.canvas;
    const jumped = last && last.cv === cv && !still && (Math.abs(u - last.u) > 6 || (t < 1e-30) !== (last.t < 1e-30)) && clock >= last.clock;
    if (jumped && cv.width) {
      if (!old) old = document.createElement("canvas");
      // a fade already running keeps its own starting picture
      if (clock - oldAt > FADE_S * 0.4) { old.width = cv.width; old.height = cv.height; old.getContext("2d").drawImage(cv, 0, 0); oldAt = clock; }
    }
    last = { u, t, clock, cv };
    ctx.save();
    scene(ctx, W, H, t, still ? 0 : clock, L);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    const f = (clock - oldAt) / FADE_S;
    if (old && !still && f >= 0 && f < 1) { ctx.globalAlpha = 1 - smooth(0, 1, f); ctx.drawImage(old, 0, 0, W, H); ctx.globalAlpha = 1; }
    // grain at the screen's own pixels
    if (patternCtx !== ctx) { pattern = ctx.createPattern(Art().grain(), "repeat"); patternCtx = ctx; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = pattern; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.restore();
  }

  global.SkyCosmosView = { draw, sunAt, sunMass, bb, sfr };
})(typeof window !== "undefined" ? window : globalThis);
