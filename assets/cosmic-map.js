/* =====================================================================
   SkyCosmicMap - pure maths and data for the universe map ("Vũ trụ"): Earth -> solar system ->
   neighbourhood -> Milky Way -> Local Group -> Laniakea -> observable universe.
   UMD-style: module.exports under node (unit tests), window.SkyCosmicMap in the browser.
   Frames: ICRS (J2000 equatorial) -> galactic (l, b); galactic Cartesian x toward the galactic
   centre, y toward l = 90 deg, z toward the north galactic pole. World frame (three): (x, z, -y).
   Positions of stars and galaxies use real coordinates; spiral arms and the cosmic web are
   procedural (illustrative). Values typed from memory are marked "// approx".
   ===================================================================== */
(function (global) {
  "use strict";

  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;
  const R0_LY = 26673;   // Sun - galactic centre distance, ly: 8178 pc (GRAVITY Collaboration 2019)
  const Z_SUN_LY = 68;   // Sun above the galactic plane, ly (approx, from memory)

  /* ICRS -> galactic rotation (Hipparcos / IAU), row-major; verified: Sgr A* -> l 359.94, b -0.05 */
  const ICRS_TO_GAL = [
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [0.4941094279, -0.4448296300, 0.7469822445],
    [-0.8676661490, -0.1980763734, 0.4559837762],
  ];

  /* ecliptic J2000 -> galactic (3x3): ecl -> eq is Rx(+obliquity), eq -> gal is ICRS_TO_GAL. The ecliptic pole in galactic coordinates is column 2. */
  const OBL_ECL = 23.439279444 * DEG;
  const ECL_TO_GAL = (function () {
    const c = Math.cos(OBL_ECL), s = Math.sin(OBL_ECL), M = ICRS_TO_GAL, out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) { out[i][0] = M[i][0]; out[i][1] = M[i][1] * c + M[i][2] * s; out[i][2] = -M[i][1] * s + M[i][2] * c; }
    return out;
  })();
  /* north galactic pole in ecliptic coordinates (unit vector): row 2 of ECL_TO_GAL. [V: lon 180.02, lat 29.81] */
  function galNormalEcl() { return ECL_TO_GAL[2].slice(); }
  /* angle between the ecliptic and the galactic plane, degrees [V: 60.19] */
  function eclGalTiltDeg() { return Math.acos(Math.max(-1, Math.min(1, ECL_TO_GAL[2][2]))) * RAD; }

  function raDecToGalVec(ra, dec, out) {
    const r = ra * DEG, d = dec * DEG, cd = Math.cos(d);
    const x = cd * Math.cos(r), y = cd * Math.sin(r), z = Math.sin(d), M = ICRS_TO_GAL;
    out = out || [0, 0, 0];
    out[0] = M[0][0] * x + M[0][1] * y + M[0][2] * z;
    out[1] = M[1][0] * x + M[1][1] * y + M[1][2] * z;
    out[2] = M[2][0] * x + M[2][1] * y + M[2][2] * z;
    return out;
  }
  function raDecToGal(ra, dec) {
    const v = raDecToGalVec(ra, dec);
    let l = Math.atan2(v[1], v[0]) * RAD;
    if (l < 0) l += 360;
    return { l, b: Math.asin(Math.max(-1, Math.min(1, v[2]))) * RAD };
  }
  /* inverse of raDecToGal: galactic (l, b) degrees -> J2000 { ra, dec } degrees (the matrix is orthonormal: use its transpose) */
  function galToRaDec(l, b) {
    const lr = l * DEG, br = b * DEG, cb = Math.cos(br), M = ICRS_TO_GAL;
    const g0 = cb * Math.cos(lr), g1 = cb * Math.sin(lr), g2 = Math.sin(br);
    const x = M[0][0] * g0 + M[1][0] * g1 + M[2][0] * g2, y = M[0][1] * g0 + M[1][1] * g1 + M[2][1] * g2, z = M[0][2] * g0 + M[1][2] * g1 + M[2][2] * g2;
    let ra = Math.atan2(y, x) * RAD;
    if (ra < 0) ra += 360;
    return { ra, dec: Math.asin(Math.max(-1, Math.min(1, z))) * RAD };
  }
  function galToCart(l, b, d, out) {
    const lr = l * DEG, br = b * DEG, cb = Math.cos(br);
    out = out || [0, 0, 0];
    out[0] = d * cb * Math.cos(lr); out[1] = d * cb * Math.sin(lr); out[2] = d * Math.sin(br);
    return out;
  }
  function helioToGalacto(v, out) {
    out = out || [0, 0, 0];
    out[0] = v[0] - R0_LY; out[1] = v[1]; out[2] = v[2] + Z_SUN_LY;
    return out;
  }
  /* galactic Cartesian -> three world (galactic plane horizontal; det +1) */
  function toWorld(v, out) {
    out = out || [0, 0, 0];
    const x = v[0], y = v[1], z = v[2];
    out[0] = x; out[1] = z; out[2] = -y;
    return out;
  }

  /* ---------------- deterministic PRNG ---------------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rand) {
    let u = rand(); if (u < 1e-9) u = 1e-9;
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
  }

  /* ---------------- data (approx, from memory unless noted) ---------------- */
  // Nearest stars, J2000 RA/Dec in degrees, distance in ly. approx, from memory.
  // [id, vi, en, ra, dec, ly, spectral type, catId]
  const NB = [
    ["Proxima", "Proxima Centauri", "Proxima Centauri", 217.4289, -62.6795, 4.2465, "M5.5V", "Proxima"],
    ["AlphaCen", "Alpha Centauri", "Alpha Centauri", 219.9021, -60.8340, 4.367, "G2V+K1V", "RigilKent"],
    ["Barnard", "Sao Barnard", "Barnard's Star", 269.4521, 4.6934, 5.963, "M4V", ""],
    ["Luhman16", "Luhman 16", "Luhman 16", 162.3290, -53.3194, 6.50, "L8+T1", ""],
    ["WISE0855", "WISE 0855", "WISE 0855", 133.7865, -7.2444, 7.43, "Y", ""],
    ["Wolf359", "Wolf 359", "Wolf 359", 164.1203, 7.0141, 7.86, "M6V", ""],
    ["Lalande21185", "Lalande 21185", "Lalande 21185", 165.8341, 35.9699, 8.31, "M2V", ""],
    ["Sirius", "Sirius (Thiên Lang)", "Sirius", 101.2872, -16.7161, 8.60, "A1V+DA", "Sirius"],
    ["GJ65", "Gliese 65", "Gliese 65", 24.7563, -17.9506, 8.73, "M5.5V", ""],
    ["Ross154", "Ross 154", "Ross 154", 282.4557, -23.8360, 9.70, "M3.5V", ""],
    ["Ross248", "Ross 248", "Ross 248", 355.4797, 44.1775, 10.29, "M5.5V", ""],
    ["EpsEri", "Epsilon Eridani", "Epsilon Eridani", 53.2327, -9.4583, 10.47, "K2V", ""],
    ["Lacaille9352", "Lacaille 9352", "Lacaille 9352", 346.4665, -35.8531, 10.72, "M0.5V", ""],
    ["Ross128", "Ross 128", "Ross 128", 176.9349, 0.8042, 11.01, "M4V", ""],
    ["EZAqr", "EZ Aquarii", "EZ Aquarii", 339.6890, -15.3005, 11.11, "M4.5V", ""],
    ["61Cyg", "61 Cygni", "61 Cygni", 316.7248, 38.7495, 11.40, "K5V+K7V", ""],
    ["Procyon", "Procyon (Nam Hà Tam)", "Procyon", 114.8255, 5.2250, 11.46, "F5IV+DQ", "Procyon"],
    ["Struve2398", "Struve 2398", "Struve 2398", 280.6939, 59.6264, 11.49, "M3V+M3.5V", ""],
    ["Groombridge34", "Groombridge 34", "Groombridge 34", 4.5958, 44.0219, 11.62, "M1.5V+M3.5V", ""],
    ["DXCnc", "DX Cancri", "DX Cancri", 127.4558, 26.7765, 11.68, "M6.5V", ""],
    ["EpsInd", "Epsilon Indi", "Epsilon Indi", 330.8402, -56.7860, 11.87, "K5V", ""],
    ["TauCet", "Tau Ceti", "Tau Ceti", 26.0170, -15.9375, 11.91, "G8V", ""],
    ["GJ1061", "Gliese 1061", "Gliese 1061", 53.9981, -44.5137, 11.98, "M5.5V", ""],
    ["YZCet", "YZ Ceti", "YZ Ceti", 18.1253, -16.9998, 12.11, "M4.5V", ""],
    ["Luyten", "Sao Luyten", "Luyten's Star", 111.8524, 5.2276, 12.35, "M3.5V", ""],
    ["Teegarden", "Sao Teegarden", "Teegarden's Star", 43.2540, 16.8813, 12.50, "M7V", ""],
    ["Kapteyn", "Sao Kapteyn", "Kapteyn's Star", 77.9190, -45.0184, 12.83, "M1.5V", ""],
    ["Lacaille8760", "Lacaille 8760", "Lacaille 8760", 319.3134, -38.8676, 12.95, "M0V", ""],
    ["Kruger60", "Kruger 60", "Kruger 60", 337.0018, 57.6966, 13.07, "M3V+M4V", ""],
    ["Wolf1061", "Wolf 1061", "Wolf 1061", 247.5755, -12.6625, 14.05, "M3V", ""],
    ["VanMaanen", "Sao Van Maanen", "Van Maanen's Star", 12.2908, 5.3884, 14.07, "DZ7", ""],
    ["Altair", "Altair (Ngưu Lang)", "Altair", 297.6958, 8.8683, 16.73, "A7V", "Altair"],
  ];
  // all NB rows are typed from memory (approx)
  const NEARBY_STARS = NB.map((r) => ({ id: r[0], vi: r[1], en: r[2], ra: r[3], dec: r[4], ly: r[5], spec: r[6], catId: r[7] || "" }));
  // Merge the HYG v4.1 stars within 20 ly (assets/catalog/near-stars.js, CC BY-SA 4.0) when that file was loaded.
  // Rows: [name, ra, dec, ly, spectral, mag, hip]. A row is the same star as an existing one when it is within 0.3 ly
  // in distance and 1 degree on the sky, or within 0.3 degree and 3 ly (Gliese 1061: 11.98 ly by hand, 14 ly in HYG), so the 32 hand-typed rows above are kept and only new stars are added.
  const MERGE_DROPPED = [];
  (function mergeHygNeighbours() {
    const rows = global.SkyNearStarsHYG;
    if (!Array.isArray(rows)) return;
    const sep = (a, b) => {
      const r = Math.PI / 180, d = Math.sin(a.dec * r) * Math.sin(b.dec * r) + Math.cos(a.dec * r) * Math.cos(b.dec * r) * Math.cos((a.ra - b.ra) * r);
      return Math.acos(Math.max(-1, Math.min(1, d))) / r;
    };
    const used = new Set(NEARBY_STARS.map((x) => x.id));
    const base = NEARBY_STARS.slice();
    rows.slice().sort((x, y) => x[5] - y[5]).forEach((r) => {
      if (!(r[3] > 0.5 && r[3] <= 20.5)) return;
      const s = { id: "", vi: String(r[0]).replace(/\s+/g, " "), en: String(r[0]).replace(/\s+/g, " "), ra: r[1], dec: r[2], ly: r[3], spec: r[4] || "", catId: "", mag: r[5], approx: false, src: "hyg" };
      // same star: within 0.3 ly and 1 degree, or within 0.3 degree and 3 ly (old parallaxes differ by a light-year or two)
      const twin = base.find((x) => { const dl = Math.abs(x.ly - s.ly); if (dl > 3) return false; const sp = sep(x, s); return (sp <= 0.3) || (dl <= 0.3 && sp <= 1); });
      if (twin) { MERGE_DROPPED.push(s.vi + " (" + r[3] + " ly)"); if (r[6] && !twin.hip) twin.hip = r[6]; return; }
      s.hip = r[6] || 0;
      let id = r[6] ? "NHIP" + r[6] : "HYG_" + String(r[0]).replace(/[^A-Za-z0-9]+/g, "_");
      while (used.has(id)) id += "_";
      s.id = id; used.add(id);
      NEARBY_STARS.push(s);
    });
  })();


  /* ---- planes of structure, computed from the data ---- */
  /* best-fit plane through a point cloud (list of [x, y, z]): centroid, unit normal (eigenvector of the smallest eigenvalue of the covariance, Jacobi), rms distance to the plane, and the ordered eigenvalues */
  function planeFit(pts) {
    const n = pts.length;
    const c = [0, 0, 0];
    for (let i = 0; i < n; i++) { c[0] += pts[i][0]; c[1] += pts[i][1]; c[2] += pts[i][2]; }
    c[0] /= n; c[1] /= n; c[2] /= n;
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < n; i++) {
      const d = [pts[i][0] - c[0], pts[i][1] - c[1], pts[i][2] - c[2]];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[a][b] += d[a] * d[b];
    }
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) A[a][b] /= n;
    const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let sweep = 0; sweep < 30; sweep++) {
      let off = Math.abs(A[0][1]) + Math.abs(A[0][2]) + Math.abs(A[1][2]);
      if (off < 1e-14 * (Math.abs(A[0][0]) + Math.abs(A[1][1]) + Math.abs(A[2][2]) + 1e-300)) break;
      for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {
        if (Math.abs(A[p][q]) < 1e-300) continue;
        const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), cs = 1 / Math.sqrt(t * t + 1), sn = t * cs;
        for (let k = 0; k < 3; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = cs * akp - sn * akq; A[k][q] = sn * akp + cs * akq; }
        for (let k = 0; k < 3; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = cs * apk - sn * aqk; A[q][k] = sn * apk + cs * aqk; }
        for (let k = 0; k < 3; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = cs * vkp - sn * vkq; V[k][q] = sn * vkp + cs * vkq; }
      }
    }
    const ev = [A[0][0], A[1][1], A[2][2]], idx = [0, 1, 2].sort((a, b) => ev[a] - ev[b]);
    const k = idx[0], nrm = [V[0][k], V[1][k], V[2][k]];
    return { c, n: nrm, rms: Math.sqrt(Math.max(0, ev[k])), eig: idx.map((i) => ev[i]), count: n };
  }
  function normToLB(n) {   // pole direction as galactic (l, b), the hemisphere with b >= 0 first
    let x = n[0], y = n[1], z = n[2];
    if (z < 0) { x = -x; y = -y; z = -z; }
    return { l: (Math.atan2(y, x) * RAD + 360) % 360, b: Math.asin(Math.max(-1, Math.min(1, z))) * RAD };
  }
  /* the plane of the Milky Way's satellites: LVDB galaxies hosted by the Milky Way within 1 Mly, galactocentric positions [V computed from the data] */
  let _sat = null;
  function satPlane() {
    if (_sat && _sat.src === _gal) return _sat.r;
    if (!_gal) return null;
    const pts = [];
    _gal.lv.forEach((o) => { if (o.host === "mw" && o.dLy < 1e6) pts.push(helioToGalacto(o.p)); });
    if (pts.length < 8) return null;
    const f = planeFit(pts), lb = normToLB(f.n);
    const r = { n: f.n, c: f.c, rms: f.rms, count: pts.length, pole: lb, eig: f.eig };
    _sat = { src: _gal, r };
    return r;
  }
  /* supergalactic plane: pole at galactic (l, b) = (47.37, 6.32) [R: de Vaucouleurs et al. 1991] */
  const SG_POLE_LB = [47.37, 6.32];
  const SG_N = galToCart(SG_POLE_LB[0], SG_POLE_LB[1], 1);
  /* flattening of the galaxy distribution inside radius R (ly): ratio of the rms distance from the supergalactic plane to the rms an isotropic ball would give, sqrt(<r^2>/3).
     Values near 1 mean no plane; the real galaxies within 10 Mly give about 0.4 */
  function sgStats(Rly) {
    if (!_gal) return null;
    const N = _gal.ngc, tmp = [0, 0, 0];
    let n = 0, sz = 0, sr = 0;
    const add = (x, y, z) => { const r2 = x * x + y * y + z * z; if (r2 > Rly * Rly || r2 < 1) return; const h = x * SG_N[0] + y * SG_N[1] + z * SG_N[2]; sz += h * h; sr += r2; n++; };
    for (let i = 0; i < N.n; i++) { if (N.dLy[i] > Rly) continue; galToCart(N.l[i], N.b[i], N.dLy[i], tmp); add(tmp[0], tmp[1], tmp[2]); }
    _gal.lv.forEach((o) => { if (o.dLy > Rly || o.host === "mw" || o.host === "lmc" || o.host === "smc") return; add(o.p[0], o.p[1], o.p[2]); });
    if (n < 20) return null;
    return { n, ratio: Math.sqrt(sz / n) / Math.sqrt(sr / n / 3), rmsLy: Math.sqrt(sz / n) };
  }

  /* ---- space motion of the stars within 50 ly (assets/catalog/near-motion.js, HYG v4.1; loaded lazily) ---- */
  const KMS_PER_AUYR_PC = 4.740470;            // km/s per (arcsec/yr x parsec) [V: IAU constant]
  const KMS_TO_LYYR = 365.25 * 86400 / 9.4607304725808e12;   // 1 km/s in light-years per year = 3.3357e-6 [V: Julian year, IAU light-year]
  /* the Sun's peculiar motion relative to the local standard of rest, galactic (U, V, W) km/s [R: Schoenrich et al. 2010] */
  const SUN_LSR_KMS = [11.1, 12.24, 7.25];
  /* velocity in galactic Cartesian (ly/yr) from position (ra, dec deg), distance (ly), proper motion (mas/yr; pmra includes cos dec) and radial velocity (km/s) */
  function starVelGal(ra, dec, ly, pmra, pmdec, rv, out) {
    const r = ra * DEG, d = dec * DEG, cr = Math.cos(r), sr = Math.sin(r), cd = Math.cos(d), sd = Math.sin(d);
    const dpc = ly / LY_PER_PC, vra = KMS_PER_AUYR_PC * (pmra / 1000) * dpc, vde = KMS_PER_AUYR_PC * (pmdec / 1000) * dpc;
    const ex = rv * cd * cr - vra * sr - vde * sd * cr;
    const ey = rv * cd * sr + vra * cr - vde * sd * sr;
    const ez = rv * sd + vde * cd;
    const M = ICRS_TO_GAL;
    out = out || [0, 0, 0];
    out[0] = (M[0][0] * ex + M[0][1] * ey + M[0][2] * ez) * KMS_TO_LYYR;
    out[1] = (M[1][0] * ex + M[1][1] * ey + M[1][2] * ez) * KMS_TO_LYYR;
    out[2] = (M[2][0] * ex + M[2][1] * ey + M[2][2] * ez) * KMS_TO_LYYR;
    return out;
  }
  /* the Sun's velocity in two frames, galactic (U, V, W) km/s: [R] relative to the local standard of rest (Schoenrich et al. 2010),
     and around the Galactic centre: 248.5 km/s along the rotation and 8.5 km/s up, from R0 = 8178 pc (GRAVITY 2019) and
     the proper motion of Sgr A*, 6.411 and 0.219 mas/yr (Reid & Brunthaler 2020); studies give roughly 220-250 km/s */
  const SUN_VEL_KMS = { gc: [11.1, 248.5, 8.5], lsr: [11.1, 12.24, 7.25] };
  const AU_PER_KMS_YR = 0.21095;   // 1 km/s = 0.21095 AU/yr [V]
  /* ecliptic Cartesian velocity in AU/yr: v_ecl = ECL_TO_GAL^T * v_gal */
  function sunVelEcl(frame, out) {
    const M = ECL_TO_GAL, v = SUN_VEL_KMS[frame] || SUN_VEL_KMS.gc;
    out = out || [0, 0, 0];
    for (let i = 0; i < 3; i++) out[i] = (M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]) * AU_PER_KMS_YR;
    return out;
  }
  /* angle between the direction of travel and the ecliptic plane, degrees */
  function sunVelTiltDeg(frame) { const v = sunVelEcl(frame), s = Math.hypot(v[0], v[1], v[2]); return 90 - Math.acos(Math.min(1, Math.abs(v[2]) / s)) * RAD; }

  let _mot = null;
  function setNearMotion(rows) {
    if (!Array.isArray(rows) || !rows.length) return false;
    const n = rows.length, m = { n, p0: new Float32Array(n * 3), v: new Float32Array(n * 3), flag: new Uint8Array(n), spec: new Array(n), name: new Array(n), hip: new Int32Array(n), ra: new Float32Array(n), dec: new Float32Array(n), ly: new Float32Array(n), unknown: 0 };
    const t = [0, 0, 0], v = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const r = rows[i];
      raDecToGalVec(r[1], r[2], t);
      m.p0[i * 3] = t[0] * r[3]; m.p0[i * 3 + 1] = t[1] * r[3]; m.p0[i * 3 + 2] = t[2] * r[3];
      starVelGal(r[1], r[2], r[3], r[7] || 0, r[8] || 0, r[9] || 0, v);
      m.v[i * 3] = v[0]; m.v[i * 3 + 1] = v[1]; m.v[i * 3 + 2] = v[2];
      m.flag[i] = r[10] | 0; if (m.flag[i] === 2) m.unknown++;
      m.spec[i] = r[4] || ""; m.name[i] = r[0]; m.hip[i] = r[6] | 0; m.ra[i] = r[1]; m.dec[i] = r[2]; m.ly[i] = r[3];
    }
    _mot = m; _motIdx = null;
    return true;
  }
  function nearMotion() { return _mot; }
  let _motIdx = null;
  /* index of the motion row for a neighbourhood item (by HIP, otherwise the same-star test of the merge); -1 when none */
  function motionIndex(it) {
    const m = _mot;
    if (!m || !it) return -1;
    if (!_motIdx) { _motIdx = new Map(); for (let i = 0; i < m.n; i++) if (m.hip[i] && !_motIdx.has(m.hip[i])) _motIdx.set(m.hip[i], i); }
    if (it.mi !== undefined && it.miFor === m) return it.mi;
    let k = -1;
    if (it.hip && _motIdx.has(it.hip)) k = _motIdx.get(it.hip);
    else if (it.ra != null && it.dec != null && it.ly > 0) {
      let best = 1e9;
      for (let i = 0; i < m.n; i++) {
        const dl = Math.abs(m.ly[i] - it.ly); if (dl > 3) continue;
        const dd = Math.sin(it.dec * DEG) * Math.sin(m.dec[i] * DEG) + Math.cos(it.dec * DEG) * Math.cos(m.dec[i] * DEG) * Math.cos((it.ra - m.ra[i]) * DEG);
        const sp = Math.acos(Math.max(-1, Math.min(1, dd))) * RAD;
        if ((sp <= 0.3 || (dl <= 0.3 && sp <= 1)) && sp + dl < best) { best = sp + dl; k = i; }
      }
    }
    it.mi = k; it.miFor = m;
    return k;
  }
  /* position (ly, galactic Cartesian) of motion row i after t years. frame "lsr": the nearby stars keep their own motion and the Sun moves instead */
  function motionPos(i, t, frame, out) {
    const m = _mot; out = out || [0, 0, 0];
    let ux = 0, uy = 0, uz = 0;
    if (frame === "lsr") { ux = SUN_LSR_KMS[0] * KMS_TO_LYYR; uy = SUN_LSR_KMS[1] * KMS_TO_LYYR; uz = SUN_LSR_KMS[2] * KMS_TO_LYYR; }
    out[0] = m.p0[i * 3] + (m.v[i * 3] + ux) * t; out[1] = m.p0[i * 3 + 1] + (m.v[i * 3 + 1] + uy) * t; out[2] = m.p0[i * 3 + 2] + (m.v[i * 3 + 2] + uz) * t;
    return out;
  }
  function sunPos(t, frame, out) {
    out = out || [0, 0, 0];
    const k = frame === "lsr" ? KMS_TO_LYYR * t : 0;
    out[0] = SUN_LSR_KMS[0] * k; out[1] = SUN_LSR_KMS[1] * k; out[2] = SUN_LSR_KMS[2] * k;
    return out;
  }
  /* closest approach to the Sun for a straight-line path: {t (yr from now, may be negative), d (ly)} */
  function closestApproach(i) {
    const m = _mot;
    const px = m.p0[i * 3], py = m.p0[i * 3 + 1], pz = m.p0[i * 3 + 2], vx = m.v[i * 3], vy = m.v[i * 3 + 1], vz = m.v[i * 3 + 2];
    const vv = vx * vx + vy * vy + vz * vz;
    if (vv < 1e-18) return { t: 0, d: Math.hypot(px, py, pz) };
    const t = -(px * vx + py * vy + pz * vz) / vv;
    return { t, d: Math.hypot(px + vx * t, py + vy * t, pz + vz * t) };
  }

  // Local Group members: galactic l, b (deg) and distance (ly). LMC, SMC, M31, M33 verified; rest approx, from memory.
  const LG = [
    ["LMC", "Đám mây Magellan Lớn", "Large Magellanic Cloud", 280.47, -32.89, 163000, "dwarf", "LMC", false],
    ["SMC", "Đám mây Magellan Nhỏ", "Small Magellanic Cloud", 302.80, -44.30, 200000, "dwarf", "", false], // approx
    ["M31", "Thiên hà Tiên Nữ (M31)", "Andromeda Galaxy (M31)", 121.17, -21.57, 2540000, "spiral", "M31", false],
    ["M33", "Thiên hà Tam Giác (M33)", "Triangulum Galaxy (M33)", 133.61, -31.33, 2730000, "spiral", "M33", false],
    ["M32", "M32", "M32", 121.15, -21.98, 2490000, "dwarf", "", true],
    ["M110", "M110", "M110", 120.72, -21.14, 2690000, "dwarf", "", true],
    ["NGC6822", "NGC 6822 (Thiên hà Barnard)", "NGC 6822 (Barnard's Galaxy)", 25.34, -18.40, 1600000, "dwarf", "", true],
    ["IC10", "IC 10", "IC 10", 118.97, -3.33, 2200000, "dwarf", "", true],
    ["LeoI", "Leo I", "Leo I", 225.99, 49.11, 820000, "dwarf", "", true],
    ["SgrDSph", "Sagittarius dSph", "Sagittarius Dwarf", 5.6, -14.2, 70000, "dwarf", "", true],
  ];
  const LOCAL_GROUP = LG.map((r) => ({ id: r[0], vi: r[1], en: r[2], l: r[3], b: r[4], dist: r[5], type: r[6], catId: r[7], approx: !!r[8] }));

  // Galaxy clusters (l, b deg; distance in Mly). Checked against OpenNGC redshift centroids (WP4): l, b within 0.6 deg
  // (Shapley 3.4 deg, the NGC sample is its foreground), distances within 15%; Norma lies in the zone of avoidance.
  const CL = [
    ["Virgo", "Đám Xử Nữ (Virgo)", "Virgo Cluster", 283.8, 74.5, 54],
    ["Fornax", "Đám Lò Nung (Fornax)", "Fornax Cluster", 236.7, -53.6, 62],
    ["Centaurus", "Đám Bán Nhân Mã (Centaurus)", "Centaurus Cluster", 302.4, 21.6, 170],
    ["Hydra", "Đám Trường Xà (Hydra)", "Hydra Cluster", 269.6, 26.5, 160],
    ["Norma", "Đám Thước Thợ (Norma) / Great Attractor", "Norma Cluster / Great Attractor", 325.3, -7.3, 220],
    ["Perseus", "Đám Anh Tiên (Perseus)", "Perseus Cluster", 150.6, -13.3, 240],
    ["Coma", "Đám Tóc Berenice (Coma)", "Coma Cluster", 58.1, 87.96, 321],
    ["Shapley", "Siêu đám Shapley", "Shapley Supercluster", 312.0, 30.7, 650],
  ];
  const CLUSTERS = CL.map((r) => ({ id: r[0], vi: r[1], en: r[2], l: r[3], b: r[4], dist: r[5] * 1e6 }));

  // Illustrative Laniakea boundary: ellipsoid centred toward Norma / Great Attractor (Tully et al. 2014, Nature, Cosmicflows-2; ~520 Mly, ~100,000 galaxies).
  const LANIAKEA = {
    toward: "Norma",
    centreLy: 150e6,
    radiusLy: 260e6,
    diameterLy: 520e6,
    axes: [1.0, 0.8, 0.7],
    galaxiesApprox: 100000,
    massSolarApprox: 1e17,
    source: "Tully et al. 2014 (Nature, Cosmicflows-2, Univ. of Hawaii)",
    update2024: "Valade et al. 2024 (Nature Astronomy, Cosmicflows-4)",
  };
  const UNIVERSE = { horizonLy: 46.5e9, cmbLy: 45.7e9 }; // particle horizon; CMB last-scattering shell. approx.

  /* ---------------- galaxy model (illustrative) ---------------- */
  const K_PITCH = Math.tan(12 * DEG);    // 0.2126
  const R_REF = 32600;                    // Perseus arm at the Sun's azimuth (theta = pi)
  const ARM_NAMES = [
    { id: "Perseus", vi: "Nhánh Anh Tiên", en: "Perseus Arm" },
    { id: "SgrCar", vi: "Nhánh Nhân Mã–Thuyền Để", en: "Sagittarius–Carina Arm" },
    { id: "ScuCen", vi: "Nhánh Thuẫn Bài–Bán Nhân Mã", en: "Scutum–Centaurus Arm" },
    { id: "Norma", vi: "Nhánh Củ Xích", en: "Norma Arm" },
  ];
  const ORION_SPUR = { id: "Orion", vi: "Nhánh Lạp Hộ (Orion Spur)", en: "Orion Spur" };
  const BAR = { halfLy: 13000, angleDeg: 27 };   // approx, from memory
  const DISK = { scaleLy: 9800, maxLy: 50000 };   // approx, from memory
  const BULGE_SIGMA_LY = 3000;                    // approx

  /* azimuth of arm i at galactocentric radius R (rad); x = R cos t, y = R sin t, Sun at t = pi.
     Rotation is clockwise seen from the NGP, so arms trail: theta grows with R. */
  function armTheta(i, R) { return Math.PI + i * Math.PI / 2 + Math.log(R / R_REF) / K_PITCH; }
  /* radius of arm i where it crosses azimuth theta (the branch closest to R0) */
  function armRadiusAt(i, theta) {
    const per = 2 * Math.PI * K_PITCH;  // ln-radius step per turn
    // ln R = (theta - base_part) * K ... solve theta = base + ln R / K (mod 2 pi)
    const lnR = (theta - Math.PI - i * Math.PI / 2) * K_PITCH + Math.log(R_REF);
    let best = Math.exp(lnR), bd = 1e30;
    for (let m = -4; m <= 4; m++) {
      const R = Math.exp(lnR + m * per);
      const d = Math.abs(R - R0_LY);
      if (d < bd) { bd = d; best = R; }
    }
    return best;
  }
  function armPoint(i, theta, out) {
    const R = armRadiusAt(i, theta);
    out = out || [0, 0, 0];
    out[0] = R * Math.cos(theta); out[1] = R * Math.sin(theta); out[2] = 0;
    return out;
  }
  function spurPoint(u, out) {  // u in [-1, 1]: about +-15 deg of azimuth around the Sun
    const th = Math.PI - u * 15 * DEG;
    const R = R0_LY + u * 1500;
    out = out || [0, 0, 0];
    out[0] = R * Math.cos(th); out[1] = R * Math.sin(th); out[2] = 0;
    return out;
  }

  /* Procedural Milky Way: positions (ly, galacto frame), colours, sizes (px). Seeded, deterministic. */
  function buildGalaxy(n, seed) {
    const rand = mulberry32(seed || 20240607);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    const bd = [-Math.cos(BAR.angleDeg * DEG), Math.sin(BAR.angleDeg * DEG)];
    const h = DISK.scaleLy, tr = 1 - Math.exp(-DISK.maxLy / h);
    for (let i = 0; i < n; i++) {
      const u = rand();
      let x, y, z, r, g, b, s;
      if (u < 0.17) {            // bulge
        x = gauss(rand) * BULGE_SIGMA_LY; y = gauss(rand) * BULGE_SIGMA_LY; z = gauss(rand) * BULGE_SIGMA_LY * 0.7;
        r = 1.0; g = 0.82 + rand() * 0.1; b = 0.55 + rand() * 0.12; s = 1.2 + rand() * 1.6;
      } else if (u < 0.27) {     // bar
        const t = (rand() * 2 - 1) * BAR.halfLy;
        x = bd[0] * t + gauss(rand) * 1100; y = bd[1] * t + gauss(rand) * 1100; z = gauss(rand) * 500;
        r = 1.0; g = 0.86; b = 0.6; s = 1.1 + rand() * 1.4;
      } else if (u < 0.80) {     // arms
        const arm = (rand() * 4) | 0;
        const R = Math.max(3500, -h * Math.log(1 - rand() * tr) + 3500 * rand());
        const th = armTheta(arm, Math.min(R, DISK.maxLy)) + gauss(rand) * (1500 / Math.max(R, 5000));
        x = R * Math.cos(th); y = R * Math.sin(th); z = gauss(rand) * (250 + R * 0.01);
        const hii = rand() < 0.1;
        r = hii ? 1.0 : 0.62 + rand() * 0.12; g = hii ? 0.55 : 0.76 + rand() * 0.1; b = hii ? 0.75 : 1.0; s = 1.0 + rand() * 1.8;
      } else if (u < 0.83) {     // Orion Spur
        const uu = rand() * 2 - 1;
        const th = Math.PI - uu * 15 * DEG, R = R0_LY + uu * 1500 + gauss(rand) * 500;
        x = R * Math.cos(th); y = R * Math.sin(th); z = gauss(rand) * 200;
        r = 0.8; g = 0.9; b = 1.0; s = 1.1 + rand() * 1.3;
      } else {                   // smooth disk
        const R = -h * Math.log(1 - rand() * tr), th = rand() * Math.PI * 2;
        x = R * Math.cos(th); y = R * Math.sin(th); z = gauss(rand) * (300 + R * 0.01);
        r = 1.0; g = 0.9; b = 0.75; s = 0.8 + rand() * 1.0;
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; size[i] = s;
    }
    return { n, pos, col, size };
  }

  /* Generic spiral disc (other galaxies, illustrative): positions in ly, disc plane z = 0, centred on 0. */
  function buildDisc(n, seed, radiusLy, arms) {
    const rand = mulberry32(seed || 31);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    const na = arms || 2, k = 0.3;
    for (let i = 0; i < n; i++) {
      let x, y, z, r, g, b;
      if (rand() < 0.22) {
        x = gauss(rand) * radiusLy * 0.07; y = gauss(rand) * radiusLy * 0.07; z = gauss(rand) * radiusLy * 0.04;
        r = 1.0; g = 0.85; b = 0.6;
      } else {
        const R = radiusLy * (0.08 + 0.92 * Math.pow(rand(), 0.7)), arm = (rand() * na) | 0;
        const th = (arm * 2 * Math.PI) / na + Math.log(R / (radiusLy * 0.08)) / k + gauss(rand) * 0.22;
        x = R * Math.cos(th); y = R * Math.sin(th); z = gauss(rand) * radiusLy * 0.012;
        r = 0.66 + rand() * 0.1; g = 0.78 + rand() * 0.1; b = 1.0;
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; size[i] = 0.9 + rand() * 1.2;
    }
    return { n, pos, col, size };
  }

  /* Procedural cosmic web: nodes joined by jittered filaments (illustrative). Positions in ly, helio-gal frame. */
  function buildWeb(n, seed, radiusLy) {
    const rand = mulberry32(seed || 777);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    const NN = 90, nodes = [];
    for (let i = 0; i < NN; i++) {
      let x, y, z;
      do { x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1; } while (x * x + y * y + z * z > 1);
      nodes.push([x * radiusLy * 0.93, y * radiusLy * 0.93, z * radiusLy * 0.93]);
    }
    const edges = [];
    for (let i = 0; i < NN; i++) {
      const d = [];
      for (let j = 0; j < NN; j++) if (j !== i) {
        const dx = nodes[i][0] - nodes[j][0], dy = nodes[i][1] - nodes[j][1], dz = nodes[i][2] - nodes[j][2];
        d.push([dx * dx + dy * dy + dz * dz, j]);
      }
      d.sort((a, b) => a[0] - b[0]);
      for (let k = 0; k < 3; k++) edges.push([i, d[k][1]]);
    }
    for (let i = 0; i < n; i++) {
      let x, y, z, bright;
      if (rand() < 0.8) {
        const e = edges[(rand() * edges.length) | 0], A = nodes[e[0]], B = nodes[e[1]], t = rand();
        const j = radiusLy * 0.012;
        x = A[0] + (B[0] - A[0]) * t + gauss(rand) * j; y = A[1] + (B[1] - A[1]) * t + gauss(rand) * j; z = A[2] + (B[2] - A[2]) * t + gauss(rand) * j;
        bright = 0.5;
      } else {
        const A = nodes[(rand() * NN) | 0], j = radiusLy * 0.03;
        x = A[0] + gauss(rand) * j; y = A[1] + gauss(rand) * j; z = A[2] + gauss(rand) * j;
        bright = 1.0;
      }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      col[i * 3] = 0.55 + 0.4 * bright * rand(); col[i * 3 + 1] = 0.65 + 0.3 * bright * rand(); col[i * 3 + 2] = 1.0;
      size[i] = 1.0 + 1.6 * bright * rand();
    }
    return { n, pos, col, size, nodes };
  }

  /* Illustrative Laniakea peculiar-velocity streamlines inspired by Tully et al. 2014 (Nature, Cosmicflows-2).
     Builds golden converging basin rivers toward Norma (Great Attractor), outer blue neighboring-basin flows,
     a highlighted Milky Way outskirts tributary (kind = 2), and velvety tracer dots. Deterministic, galactic Cartesian (ly). */
  function buildLaniakeaFlows(opts) {
    const o = opts || {};
    const numOpt = (v, def) => (Number.isFinite(v) ? v : def);
    const seed = numOpt(o.seed, 20140904);
    const innerCount = Math.max(12, Math.floor(numOpt(o.count, 260)));
    const outerCount = Math.max(0, Math.floor(numOpt(o.outerCount, 90)));
    const steps = Math.max(8, Math.floor(numOpt(o.steps, 22)));
    const dotCount = Math.max(0, Math.floor(numOpt(o.dots, 2600)));
    const rand = mulberry32(seed);

    const norma = CLUSTERS.find((c) => c.id === LANIAKEA.toward) || CLUSTERS[4];
    const attractor = galToCart(norma.l, norma.b, norma.dist);
    const centre = galToCart(norma.l, norma.b, LANIAKEA.centreLy);
    const milkyWay = [0, 0, 0];
    const R = LANIAKEA.radiusLy;

    const innerHubs = ["Virgo", "Fornax", "Hydra", "Centaurus"]
      .map((id) => CLUSTERS.find((c) => c.id === id))
      .filter(Boolean)
      .map((c) => galToCart(c.l, c.b, c.dist));
    const outerHubs = ["Perseus", "Coma", "Shapley"]
      .map((id) => CLUSTERS.find((c) => c.id === id))
      .filter(Boolean)
      .map((c) => galToCart(c.l, c.b, c.dist));

    // Orthonormal basis aligned with the Supergalactic Plane (e3 = SG_N)
    const e3 = SG_N.slice();
    const dx0 = attractor[0] - centre[0], dy0 = attractor[1] - centre[1], dz0 = attractor[2] - centre[2];
    const dDot = dx0 * e3[0] + dy0 * e3[1] + dz0 * e3[2];
    let e1x = dx0 - dDot * e3[0], e1y = dy0 - dDot * e3[1], e1z = dz0 - dDot * e3[2];
    const e1l = Math.hypot(e1x, e1y, e1z) || 1;
    const e1 = [e1x / e1l, e1y / e1l, e1z / e1l];
    const e2 = [
      e3[1] * e1[2] - e3[2] * e1[1],
      e3[2] * e1[0] - e3[0] * e1[2],
      e3[0] * e1[1] - e3[1] * e1[0],
    ];

    const totalLines = innerCount + 1 + outerCount; // +1 dedicated Milky Way outskirts tributary
    const maxSegs = totalLines * steps;
    const segPos = new Float32Array(maxSegs * 6);
    const segCol = new Float32Array(maxSegs * 6);
    const segProg = new Float32Array(maxSegs * 2);
    const segPhase = new Float32Array(maxSegs * 2);
    const segKind = new Uint8Array(maxSegs);
    const segPtr = new Float32Array(maxSegs); // store mid progress for dot sampling weight
    let sc = 0;

    const curlW = 1.1e8; // ~110 Mly swirl wavelength
    const curlVel = (x, y, z, out) => {
      const u = x / curlW, v = y / curlW, w = z / curlW;
      out[0] = Math.sin(v * 2.1 + 0.7) * Math.cos(w * 1.9 - 0.4) + 0.45 * Math.cos(u * 1.6 + v * 1.7);
      out[1] = Math.sin(w * 2.3 - 0.9) * Math.cos(u * 1.8 + 0.5) + 0.45 * Math.cos(v * 1.5 + w * 1.8);
      out[2] = Math.sin(u * 2.0 + 1.1) * Math.cos(v * 2.2 - 0.3) + 0.45 * Math.cos(w * 1.7 + u * 1.4);
    };

    const innerVel = (x, y, z, out) => {
      const tx = attractor[0] - x, ty = attractor[1] - y, tz = attractor[2] - z;
      const dist = Math.hypot(tx, ty, tz) || 1;
      let vx = tx / dist, vy = ty / dist, vz = tz / dist;
      // Gentle capture into nearest intermediate tributary spine (Virgo, Fornax, Hydra, Centaurus)
      let bestH = null, bestD = 1e30;
      for (let h = 0; h < innerHubs.length; h++) {
        const hb = innerHubs[h];
        const hd = Math.hypot(hb[0] - x, hb[1] - y, hb[2] - z);
        if (hd < bestD) { bestD = hd; bestH = hb; }
      }
      if (bestH && dist > 6.5e7 && bestD > 1.8e7 && bestD < 2.1e8) {
        const hw = 0.42 * Math.min(1, (dist - 6.5e7) / 1.2e8) * (1 - bestD / 2.1e8);
        vx += ((bestH[0] - x) / bestD) * hw;
        vy += ((bestH[1] - y) / bestD) * hw;
        vz += ((bestH[2] - z) / bestD) * hw;
      }
      // Subtle planar flattening toward the Supergalactic sheet as rivers converge
      const relX = x - centre[0], relY = y - centre[1], relZ = z - centre[2];
      const offSG = relX * e3[0] + relY * e3[1] + relZ * e3[2];
      const flat = 0.14 * clamp(offSG / 1.2e8, -1.5, 1.5);
      vx -= e3[0] * flat; vy -= e3[1] * flat; vz -= e3[2] * flat;
      // Organic braided curl swirl
      const cw = [0, 0, 0];
      curlVel(relX, relY, relZ, cw);
      const sw = 0.34 * clamp(dist / 1.4e8, 0.08, 1.0);
      vx += cw[0] * sw; vy += cw[1] * sw; vz += cw[2] * sw;
      const vl = Math.hypot(vx, vy, vz) || 1;
      out[0] = vx / vl; out[1] = vy / vl; out[2] = vz / vl;
    };

    const outerVel = (x, y, z, out) => {
      const rx = x - centre[0], ry = y - centre[1], rz = z - centre[2];
      const rl = Math.hypot(rx, ry, rz) || 1;
      let vx = rx / rl, vy = ry / rl, vz = rz / rl;
      // Bias outward flow toward nearest neighboring basin attractor (Perseus, Coma, Shapley)
      let bestH = null, bestD = 1e30;
      for (let h = 0; h < outerHubs.length; h++) {
        const hb = outerHubs[h];
        const hd = Math.hypot(hb[0] - x, hb[1] - y, hb[2] - z);
        if (hd < bestD) { bestD = hd; bestH = hb; }
      }
      if (bestH && bestD > 1e6) {
        vx = vx * 0.55 + ((bestH[0] - x) / bestD) * 0.65;
        vy = vy * 0.55 + ((bestH[1] - y) / bestD) * 0.65;
        vz = vz * 0.55 + ((bestH[2] - z) / bestD) * 0.65;
      }
      const cw = [0, 0, 0];
      curlVel(rx + 4e7, ry - 3e7, rz + 2e7, cw);
      vx += cw[0] * 0.38; vy += cw[1] * 0.38; vz += cw[2] * 0.38;
      const vl = Math.hypot(vx, vy, vz) || 1;
      out[0] = vx / vl; out[1] = vy / vl; out[2] = vz / vl;
    };

    const colorAt = (kind, p, out) => {
      const fade = Math.pow(Math.sin(Math.PI * clamp(p, 0, 1)), 0.45);
      let r, g, b;
      if (kind === 1) {
        // Cool cerulean/slate blue neighboring basins
        const t = clamp(p, 0, 1);
        r = (0.16 + 0.22 * t) * 0.72;
        g = (0.34 + 0.34 * t) * 0.72;
        b = (0.68 + 0.30 * t) * 0.72;
        const m = 0.28 + 0.72 * fade;
        out[0] = clamp(r * m, 0, 1); out[1] = clamp(g * m, 0, 1); out[2] = clamp(b * m, 0, 1);
      } else if (kind === 2) {
        // Highlighted Milky Way tributary: warm coral-red -> luminous gold
        const t = clamp(p, 0, 1);
        r = 1.0;
        g = 0.42 + 0.42 * t;
        b = 0.22 + 0.24 * t;
        const m = 0.65 + 0.35 * fade;
        out[0] = clamp(r * m, 0, 1); out[1] = clamp(g * m, 0, 1); out[2] = clamp(b * m, 0, 1);
      } else {
        // Inner Laniakea golden-amber rivers converging into radiant cream-gold core
        const t = clamp(p, 0, 1);
        if (t < 0.55) {
          const u = t / 0.55;
          r = 0.42 + (1.0 - 0.42) * u;
          g = 0.18 + (0.64 - 0.18) * u;
          b = 0.05 + (0.18 - 0.05) * u;
        } else {
          const u = (t - 0.55) / 0.45;
          r = 1.0;
          g = 0.64 + (0.90 - 0.64) * u;
          b = 0.18 + (0.64 - 0.18) * u;
        }
        const m = 0.32 + 0.68 * fade;
        out[0] = clamp(r * m, 0, 1); out[1] = clamp(g * m, 0, 1); out[2] = clamp(b * m, 0, 1);
      }
    };

    const trace = (start, kind, stepLen) => {
      let x = start[0], y = start[1], z = start[2];
      const phase = rand() * Math.PI * 2;
      const v1 = [0, 0, 0], v2 = [0, 0, 0], c0 = [0, 0, 0], c1 = [0, 0, 0];
      const velFn = kind === 1 ? outerVel : innerVel;
      for (let j = 0; j < steps; j++) {
        const p0 = j / steps, p1 = (j + 1) / steps;
        let ds = stepLen;
        if (kind !== 1) {
          const dist = Math.hypot(attractor[0] - x, attractor[1] - y, attractor[2] - z);
          if (dist < 1.1e7) break;
          ds = Math.min(stepLen, dist * 0.48);
        }
        velFn(x, y, z, v1);
        const mx = x + v1[0] * ds * 0.5, my = y + v1[1] * ds * 0.5, mz = z + v1[2] * ds * 0.5;
        velFn(mx, my, mz, v2);
        const nx = x + v2[0] * ds, ny = y + v2[1] * ds, nz = z + v2[2] * ds;
        colorAt(kind, p0, c0);
        colorAt(kind, p1, c1);
        const i6 = sc * 6, i2 = sc * 2;
        segPos[i6] = x; segPos[i6 + 1] = y; segPos[i6 + 2] = z;
        segPos[i6 + 3] = nx; segPos[i6 + 4] = ny; segPos[i6 + 5] = nz;
        segCol[i6] = c0[0]; segCol[i6 + 1] = c0[1]; segCol[i6 + 2] = c0[2];
        segCol[i6 + 3] = c1[0]; segCol[i6 + 4] = c1[1]; segCol[i6 + 5] = c1[2];
        segProg[i2] = p0; segProg[i2 + 1] = p1;
        segPhase[i2] = phase; segPhase[i2 + 1] = phase;
        segKind[sc] = kind;
        segPtr[sc] = (p0 + p1) * 0.5;
        sc++;
        x = nx; y = ny; z = nz;
      }
    };

    const basisPt = (a, b, c) => [
      centre[0] + e1[0] * a + e2[0] * b + e3[0] * c,
      centre[1] + e1[1] * a + e2[1] * b + e3[1] * c,
      centre[2] + e1[2] * a + e2[2] * b + e3[2] * c,
    ];

    // 1. Dedicated Milky Way outskirts tributary (kind = 2)
    trace(milkyWay, 2, 1.35e7);

    // 2. Inner Laniakea golden-amber converging streams (kind = 0)
    for (let i = 0; i < innerCount; i++) {
      const u = rand();
      let start;
      if (u < 0.45) {
        // Feathered multi-lobed watershed rim flattened along Supergalactic Plane
        const th = rand() * Math.PI * 2;
        const lobe = 1 + 0.16 * Math.sin(th * 3 + 0.6) + 0.10 * Math.cos(th * 5 - 0.9);
        const rad = R * (0.78 + 0.30 * rand()) * lobe;
        const zOff = gauss(rand) * R * 0.42 * 0.48;
        start = basisPt(Math.cos(th) * rad, Math.sin(th) * rad * 0.88, zOff);
      } else if (u < 0.85) {
        // Seed near Virgo, Fornax, Hydra, Centaurus, and Milky Way outer arm
        const pick = (i % (innerHubs.length + 1));
        const anchor = pick < innerHubs.length ? innerHubs[pick] : milkyWay;
        const sp = pick < innerHubs.length ? 6.2e7 : 4.5e7;
        start = [anchor[0] + gauss(rand) * sp, anchor[1] + gauss(rand) * sp, anchor[2] + gauss(rand) * sp * 0.52];
      } else {
        // Mid-basin rivers
        const th = rand() * Math.PI * 2;
        const rad = R * (0.35 + 0.42 * rand());
        start = basisPt(Math.cos(th) * rad, Math.sin(th) * rad * 0.82, gauss(rand) * R * 0.20);
      }
      const dist = Math.hypot(attractor[0] - start[0], attractor[1] - start[1], attractor[2] - start[2]);
      trace(start, 0, Math.max(8e6, (dist * 1.15) / steps));
    }

    // 3. Outer neighboring-basin cerulean-blue streams flowing outward (kind = 1)
    for (let i = 0; i < outerCount; i++) {
      let start;
      if (i % 3 === 0) {
        // Emphasize Perseus-Pisces / opposite hemisphere boundary
        const th = Math.PI + (rand() - 0.5) * 1.9;
        const rad = R * (1.03 + 0.36 * rand());
        start = basisPt(Math.cos(th) * rad, Math.sin(th) * rad * 0.92, gauss(rand) * R * 0.34);
      } else {
        const th = rand() * Math.PI * 2;
        const rad = R * (1.03 + 0.42 * rand());
        start = basisPt(Math.cos(th) * rad, Math.sin(th) * rad * 0.92, gauss(rand) * R * 0.40);
      }
      trace(start, 1, 1.45e7 + rand() * 0.65e7);
    }

    const posOut = segPos.slice(0, sc * 6);
    const colOut = segCol.slice(0, sc * 6);
    const progOut = segProg.slice(0, sc * 2);
    const phaseOut = segPhase.slice(0, sc * 2);
    const kindOut = segKind.slice(0, sc);

    // 4. Velvety galaxy-knot tracer cloud along streamline segments
    const innerIdx = [], outerIdx = [];
    for (let i = 0; i < sc; i++) {
      if (kindOut[i] === 1) outerIdx.push(i);
      else innerIdx.push(i);
    }
    const dPos = new Float32Array(dotCount * 3);
    const dCol = new Float32Array(dotCount * 3);
    const dSize = new Float32Array(dotCount);
    for (let i = 0; i < dotCount; i++) {
      const wantOuter = outerIdx.length > 0 && rand() >= 0.78;
      const pool = wantOuter ? outerIdx : (innerIdx.length ? innerIdx : outerIdx);
      const k = pool[(rand() * pool.length) | 0];
      const t = rand();
      const i6 = k * 6;
      const jitter = wantOuter ? 1.15e7 : (4.2e6 + (1 - segPtr[k]) * 7.0e6);
      dPos[i * 3] = posOut[i6] + (posOut[i6 + 3] - posOut[i6]) * t + gauss(rand) * jitter;
      dPos[i * 3 + 1] = posOut[i6 + 1] + (posOut[i6 + 4] - posOut[i6 + 1]) * t + gauss(rand) * jitter;
      dPos[i * 3 + 2] = posOut[i6 + 2] + (posOut[i6 + 5] - posOut[i6 + 2]) * t + gauss(rand) * jitter * 0.72;
      const boost = wantOuter ? 0.85 : (0.85 + 0.55 * segPtr[k]);
      dCol[i * 3] = clamp((colOut[i6] + (colOut[i6 + 3] - colOut[i6]) * t) * boost, 0, 1);
      dCol[i * 3 + 1] = clamp((colOut[i6 + 1] + (colOut[i6 + 4] - colOut[i6 + 1]) * t) * boost, 0, 1);
      dCol[i * 3 + 2] = clamp((colOut[i6 + 2] + (colOut[i6 + 5] - colOut[i6 + 2]) * t) * boost, 0, 1);
      dSize[i] = wantOuter ? (0.9 + rand() * 1.1) : (1.0 + rand() * 1.85 + segPtr[k] * 0.6);
    }

    return {
      centre,
      attractor,
      milkyWay,
      lines: { segs: sc, pos: posOut, col: colOut, prog: progOut, phase: phaseOut, kind: kindOut },
      dots: { n: dotCount, pos: dPos, col: dCol, size: dSize },
    };
  }

  /* ---------------- levels ---------------- */
  const LY_PER_AU = 1 / 63241.077;
  const LEVELS = [
    { id: "earth", frame: "geo", radiusLy: 4.5e-8, vi: "🌍 Trái Đất & Mặt Trăng", en: "🌍 Earth & Moon" },
    { id: "solar", frame: "helio-ecl", radiusLy: 30.5 * LY_PER_AU, vi: "☀️ Hệ Mặt Trời", en: "☀️ Solar System" },
    { id: "neigh", frame: "helio-gal", radiusLy: 22, vi: "✨ Láng giềng Mặt Trời (20 năm ánh sáng)", en: "✨ Solar neighbourhood (20 ly)" },
    { id: "galaxy", frame: "galacto", radiusLy: 56000, vi: "🌌 Dải Ngân Hà", en: "🌌 Milky Way" },
    { id: "local", frame: "helio-gal", radiusLy: 3.0e6, vi: "🌀 Nhóm Thiên hà Địa phương", en: "🌀 Local Group" },
    { id: "lani", frame: "helio-gal", radiusLy: 7.0e8, vi: "🕸 Siêu đám Laniakea", en: "🕸 Laniakea Supercluster" },
    { id: "universe", frame: "helio-gal", radiusLy: 5.0e10, vi: "🔭 Vũ trụ quan sát được", en: "🔭 Observable universe" },
  ];
  const LEVEL_IDS = LEVELS.map((l) => l.id);
  const levelById = {};
  LEVELS.forEach((l, i) => { l.index = i; levelById[l.id] = l; });
  function levelIndex(id) { return levelById[id] ? levelById[id].index : -1; }
  function levelName(id, lang) { const l = levelById[id]; return l ? (lang === "en" ? l.en : l.vi) : id; }

  const CRUMB = {
    vi: ["Trái Đất", "Hệ Mặt Trời", "Nhánh Lạp Hộ", "Ngân Hà", "Nhóm Địa Phương", "Laniakea", "Vũ trụ quan sát được"],
    en: ["Earth", "Solar System", "Orion Spur", "Milky Way", "Local Group", "Laniakea", "Observable universe"],
  };
  /* "📍 TP.HCM › Trái Đất › Hệ Mặt Trời ..." truncated to the current level */
  function breadcrumb(level, locName, lang) {
    const L = lang === "en" ? CRUMB.en : CRUMB.vi, idx = Math.max(0, levelIndex(level));
    const parts = [locName || (lang === "en" ? "You" : "Bạn")].concat(L.slice(0, idx + 1));
    return "📍 " + parts.join(" › ");
  }

  const YOU = { vi: "Bạn ở đây", en: "You are here" };
  const YOU_LABEL = { vi: "📍 Bạn ở đây", en: "📍 You are here" };

  /* ---------------- real galaxies (assets/catalog/galaxies.js, loaded on demand) ---------------- */
  const H0 = 70, MLY_PER_MPC = 3.26156, LY_PER_PC = 3.26156;
  /* velocity relative to the Local Group centroid (Yahil, Tammann & Sandage 1977), km/s */
  function vLG(vh, l, b) {
    const lr = l * DEG, br = b * DEG;
    return vh - 79 * Math.cos(lr) * Math.cos(br) + 296 * Math.sin(lr) * Math.cos(br) - 36 * Math.sin(br);
  }
  const GAL_TYPES = {
    E: { vi: "Thiên hà elip", en: "Elliptical galaxy", col: [1, 0.72, 0.45] },
    S0: { vi: "Thiên hà dạng thấu kính", en: "Lenticular galaxy", col: [1, 0.84, 0.6] },
    Sab: { vi: "Thiên hà xoắn ốc", en: "Spiral galaxy", col: [1, 0.93, 0.8] },
    SBab: { vi: "Thiên hà xoắn ốc có thanh", en: "Barred spiral galaxy", col: [1, 0.93, 0.8] },
    Scd: { vi: "Thiên hà xoắn ốc", en: "Spiral galaxy", col: [0.72, 0.84, 1] },
    SBcd: { vi: "Thiên hà xoắn ốc có thanh", en: "Barred spiral galaxy", col: [0.72, 0.84, 1] },
    Irr: { vi: "Thiên hà vô định hình", en: "Irregular galaxy", col: [0.55, 0.72, 1] },
    dE: { vi: "Thiên hà elip lùn", en: "Dwarf elliptical galaxy", col: [1, 0.78, 0.55] },
    cE: { vi: "Thiên hà elip đặc", en: "Compact elliptical galaxy", col: [1, 0.75, 0.5] },
    dSph: { vi: "Thiên hà lùn hình cầu", en: "Dwarf spheroidal galaxy", col: [0.8, 0.76, 0.92] },
    dTr: { vi: "Thiên hà lùn chuyển tiếp", en: "Transition-type dwarf galaxy", col: [0.7, 0.76, 0.98] },
    dIrr: { vi: "Thiên hà lùn vô định hình", en: "Dwarf irregular galaxy", col: [0.55, 0.75, 1] },
    UFD: { vi: "Thiên hà lùn siêu mờ", en: "Ultra-faint dwarf galaxy", col: [0.7, 0.68, 0.8] },
    unk: { vi: "Thiên hà", en: "Galaxy", col: [0.78, 0.8, 0.86] },
  };
  const HUBBLE_CODE = {};
  [["E", "E E? E-S0"], ["S0", "S0 S0-a"], ["Sab", "Sa Sab Sb SABa SABb S?"], ["SBab", "SBa SBab SBb"],
    ["Scd", "Sbc Sc Scd Sd SABc SABd"], ["SBcd", "SBbc SBc SBcd SBd"], ["Irr", "Sm SBm SABm I IB IAB"],
    ["dE", "dE"], ["cE", "cE"], ["dSph", "dSph"], ["dTr", "dTr"], ["dIrr", "dIrr"], ["UFD", "UFD"]]
    .forEach((e) => e[1].split(" ").forEach((h) => { HUBBLE_CODE[h] = e[0]; }));
  /* OpenNGC Hubble string or Local Volume Database type code -> GAL_TYPES key */
  function hubbleType(h) { return (h && HUBBLE_CODE[h]) || "unk"; }

  const LV_VI = { LMC: ["Đám mây Magellan Lớn", "Large Magellanic Cloud"], SMC: ["Đám mây Magellan Nhỏ", "Small Magellanic Cloud"],
    M31: ["Thiên hà Tiên Nữ (M31)", "Andromeda Galaxy (M31)"], M33: ["Thiên hà Tam Giác (M33)", "Triangulum Galaxy (M33)"],
    NGC6822: ["NGC 6822 (Thiên hà Barnard)", "NGC 6822 (Barnard's Galaxy)"], SgrDSph: ["Sagittarius dSph", "Sagittarius Dwarf"] };
  const CLUSTER_NAMES = { Virgo: 0, Fornax: 1, Centaurus: 2, Hydra: 3, Norma: 4, Perseus: 5, Coma: 6, Shapley: 7 };
  const LOCAL_MAX_LY = 4 * 1e6 * MLY_PER_MPC;     // Local level shows the Local Volume to 4 Mpc
  let _gal = null;                                // null until setGalaxyData() succeeds
  const _pts = {}, _bd = {};
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const normKey = (q) => String(q || "").toLowerCase().replace(/\s+/g, "").replace(/^(ngc|ic)0+(?=\d)/, "$1");

  function hasGalaxyData() { return !!_gal; }
  function galaxyData() { return _gal; }
  function ngcDisplayName(nm) { return nm.replace(/^N(?=\d)/, "NGC ").replace(/^I(?=\d)/, "IC "); }
  /* Distance choices where galaxies.js (Local Volume Database) and the hand-written rows above disagree. The app shows one value per object
   * (detail sheet, universe card, story {distLy}), so the LVDB row is overridden here and galaxies.js stays as generated:
   *   Sagittarius dSph: 70,000 ly from the Sun (the widely cited ~26 kpc; LVDB has 85.8 kly)
   *   NGC 6822:         1.6 Mly (the same value as dso.js row C57; LVDB has 1.86 Mly) */
  const LV_DIST_OVERRIDE = { SgrDSph: 70000, NGC6822: 1600000 };
  function setGalaxyData(D) {
    ["galaxy", "local", "lani", "universe"].forEach((k) => { delete _items[k]; delete _pts[k]; delete _bd[k]; });
    _gal = null;
    if (!D || !D.lv || !D.ngc || !D.ngc.n) return false;
    const F = D.lvFields, ix = {};
    F.forEach((f, i) => { ix[f] = i; });
    const lv = D.lv.map((r, idx) => {
      const l = r[ix.l], b = r[ix.b], dLy = LV_DIST_OVERRIDE[r[ix.id]] || r[ix.dKly] * 1000;
      return { id: r[ix.id], name: r[ix.name], l, b, dLy, type: r[ix.type], hubble: r[ix.hubble], mv: r[ix.MV], rPc: r[ix.rPc], host: r[ix.host],
        lg: !!r[ix.lg], catId: r[ix.catId] || "", ngc: r[ix.ngc] || "", p: galToCart(l, b, dLy), idx };
    });
    const N = D.ngc, n = N.n, nl = new Float32Array(n), nb = new Float32Array(n), nd = new Float32Array(n), nm = new Float32Array(n), nv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      nl[i] = N.l[i] / 100; nb[i] = N.b[i] / 100; nd[i] = N.d[i] / 10 * 1e6; nm[i] = N.m[i] ? N.m[i] / 10 : NaN; nv[i] = N.v ? N.v[i] : NaN;
    }
    const names = N.names.split("|");
    const g = { D, lv, ngc: { n, l: nl, b: nb, dLy: nd, m: nm, v: nv, h: Int16Array.from(N.h), f: Int16Array.from(N.f), names, hubble: N.hubble, cat: N.cat || {} },
      clusters: D.clusters || [], index: new Map(), stats: null };
    const put = (k, v) => { const key = normKey(k); if (key && !g.index.has(key)) g.index.set(key, v); };
    lv.forEach((o, i) => {
      put(o.id, [1, i]); put(o.name, [1, i]); put(o.catId, [1, i]); put(o.ngc, [1, i]); put("G:" + o.id, [1, i]);
      if (/ dSph$/.test(o.name)) put(o.name.replace(/ dSph$/, ""), [1, i]);
    });
    for (let i = 0; i < n; i++) { put(ngcDisplayName(names[i]), [0, i]); put("G:" + names[i], [0, i]); }
    Object.keys(g.ngc.cat).forEach((k) => put(g.ngc.cat[k], [0, +k]));
    // stats
    const collapsed = {}, cl = g.clusters;
    cl.forEach((c) => { collapsed[c[0]] = 0; });
    let lit = 0, unc = 0, zoa = 0;
    for (let i = 0; i < n; i++) {
      const f = g.ngc.f[i], c = (f >> 2) & 15;
      if (c && cl[c - 1]) collapsed[cl[c - 1][0]]++;
      if (f & 64) lit++;
      if (f & 1) unc++;
      if (Math.abs(nb[i]) < 10) zoa++;
    }
    g.stats = { lv: lv.length, lg: lv.filter((o) => o.lg).length, ngc: n, sats: lv.filter((o) => o.host === "mw" || o.host === "lmc" || o.host === "smc").length,
      collapsed, lit, uncertain: unc, zoa: zoa / n };
    _gal = g;
    return true;
  }
  function galaxyStats() { return _gal ? _gal.stats : null; }

  function lvItem(o, imp) {
    const ov = LV_VI[o.id];
    return { id: o.id, kind: "galaxy", vi: ov ? ov[0] : o.name, en: ov ? ov[1] : o.name, p: o.p.slice(), dist: o.dLy, catId: o.catId, lg: o.lg, gtype: hubbleType(o.type),
      hubble: o.hubble && o.hubble !== o.type ? o.hubble : (/^(dE|cE|dSph|dTr|dIrr|UFD)$/.test(o.type) ? "" : o.type), mv: o.mv, rPc: o.rPc, lvType: o.type, host: o.host, l: o.l, b: o.b, ngc: o.ngc, dSrc: "lvdb", approx: false, imp: imp === undefined ? 10 : imp, src: 1, ref: o.idx };
  }
  function ngcName(i) { return ngcDisplayName(_gal.ngc.names[i]); }
  function ngcDSrc(f) { return (f & 64) ? "lit" : (((f >> 2) & 15) ? "cluster" : ((f & 1) ? "zu" : "z")); }
  function ngcItem(i, imp) {
    const N = _gal.ngc, f = N.f[i], c = (f >> 2) & 15, name = ngcName(i), cat = N.cat[i] || "";
    const v = N.v[i], dSrc = ngcDSrc(f), mag = N.m[i];
    const it = { id: "G:" + N.names[i], kind: "galaxy", vi: cat || name, en: cat || name, p: galToCart(N.l[i], N.b[i], N.dLy[i]), dist: N.dLy[i], catId: cat,
      gtype: hubbleType(N.hubble[N.h[i]]), hubble: N.hubble[N.h[i]], dSrc, approx: dSrc !== "lvdb", cz: Number.isFinite(v) ? v : 0, src: 0, ref: i, imp: imp === undefined ? 5 : imp };
    if (cat && cat !== name) { it.vi = cat + " (" + name + ")"; it.en = it.vi; }
    if (c && _gal.clusters[c - 1]) it.cluster = _gal.clusters[c - 1][0];
    if (Number.isFinite(mag)) it.mag = mag;
    return it;
  }
  /* item for a point returned by levelPoints()/uniPick(): src 0 = NGC/IC, 1 = Local Volume Database */
  function galaxyItem(src, i) {
    if (!_gal) return null;
    if (src === 1) return _gal.lv[i] ? lvItem(_gal.lv[i]) : null;
    return i >= 0 && i < _gal.ngc.n ? ngcItem(i) : null;
  }
  function findGalaxy(q) {
    if (!_gal) return null;
    const hit = _gal.index.get(normKey(q));
    if (!hit) return null;
    const item = galaxyItem(hit[0], hit[1]);
    if (!item) return null;
    const level = hit[0] === 1 && item.dist <= LOCAL_MAX_LY ? "local" : "lani";
    return { level, src: hit[0], i: hit[1], item };
  }

  const typeColor = (code) => (GAL_TYPES[code] || GAL_TYPES.unk).col;
  /* absolute magnitude of an NGC/IC galaxy from its catalogue magnitude and map distance; null when unknown */
  function ngcAbsMag(i) {
    const N = _gal.ngc, m = N.m[i];
    if (!Number.isFinite(m)) return null;
    return m - 5 * Math.log10(N.dLy[i] / LY_PER_PC) + 5;
  }
  /* brightness-scaled points of a level: positions in ly (level frame), colour already multiplied by a gain
     (blending is additive), min pixel size, glow radius in ly, source (0 NGC, 1 LV) and index into that source */
  function levelPoints(level) {
    if (!_gal) return null;
    if (_pts[level]) return _pts[level];
    const N = _gal.ngc, LV = _gal.lv, list = [];
    if (level === "galaxy") {
      LV.forEach((o, i) => { if (o.host === "mw" || o.host === "lmc" || o.host === "smc") list.push([1, i]); });
    } else if (level === "local") {
      LV.forEach((o, i) => { if (o.id !== "M31" && o.id !== "M33") list.push([1, i]); });
    } else if (level === "lani" || level === "universe") {
      for (let i = 0; i < N.n; i++) list.push([0, i]);
      LV.forEach((o, i) => { if (o.dLy > 6e5) list.push([1, i]); });   // satellites of the Milky Way would sit on the pin
    } else return null;
    const n = list.length, pos = new Float64Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), rad = new Float32Array(n);
    const src = new Uint8Array(n), ref = new Int32Array(n), tmp = [0, 0, 0];
    for (let k = 0; k < n; k++) {
      const s = list[k][0], i = list[k][1];
      let c, gain, px, rd = 0;
      if (s === 0) {
        galToCart(N.l[i], N.b[i], N.dLy[i], tmp);
        const M = ngcAbsMag(i);
        c = typeColor(hubbleType(N.hubble[N.h[i]]));
        px = M === null ? 1.2 : clamp(1.0 + 0.4 * (-M - 17), 1.0, 3.2);
        gain = M === null ? 0.3 : clamp(0.3 + 0.1 * (-M - 17), 0.2, 0.75);
        gain *= 0.7;   // ~10k additive points overlap near the Local Group: keep the core from clipping to white
      } else {
        const o = LV[i];
        if (level === "galaxy") helioToGalacto(o.p, tmp); else { tmp[0] = o.p[0]; tmp[1] = o.p[1]; tmp[2] = o.p[2]; }
        c = typeColor(hubbleType(o.type));
        const mv = o.mv === null ? -8 : o.mv;
        px = clamp(1.3 + 0.28 * (-mv - 6), 1.2, 6);
        gain = clamp(0.5 + 0.05 * (-mv - 6), 0.5, 1.0);
        rd = Math.max(2 * (o.rPc || 0), 300) * LY_PER_PC;
      }
      pos[k * 3] = tmp[0]; pos[k * 3 + 1] = tmp[1]; pos[k * 3 + 2] = tmp[2];
      col[k * 3] = c[0] * gain; col[k * 3 + 1] = c[1] * gain; col[k * 3 + 2] = c[2] * gain;
      size[k] = px; rad[k] = rd; src[k] = s; ref[k] = i;
    }
    return (_pts[level] = { n, pos, col, size, rad, src, ref });
  }
  /* direction-only backdrop (unit vectors, galactic Cartesian) of the galaxies a level looks out to */
  function galaxyBackdrop(level) {
    if (!_gal) return null;
    if (_bd[level]) return _bd[level];
    const N = _gal.ngc, LV = _gal.lv, list = [];
    if (level === "galaxy") {
      for (let i = 0; i < N.n; i++) list.push([0, i]);
      LV.forEach((o, i) => { if (o.dLy > 1e6) list.push([1, i]); });
    } else if (level === "local") {
      for (let i = 0; i < N.n; i++) if (N.dLy[i] > 35e6) list.push([0, i]);
    } else return null;
    const n = list.length, dir = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), tmp = [0, 0, 0];
    for (let k = 0; k < n; k++) {
      const s = list[k][0], i = list[k][1];
      let l, b, c, px = 1.0;
      if (s === 0) { l = N.l[i]; b = N.b[i]; c = typeColor(hubbleType(N.hubble[N.h[i]])); const M = ngcAbsMag(i); px = M === null ? 1.0 : clamp(1.0 + 0.1 * (-M - 17), 1.0, 1.6); }
      else { l = LV[i].l; b = LV[i].b; c = typeColor(hubbleType(LV[i].type)); px = 1.4; }
      galToCart(l, b, 1, tmp);
      dir[k * 3] = tmp[0]; dir[k * 3 + 1] = tmp[1]; dir[k * 3 + 2] = tmp[2];
      col[k * 3] = c[0] * 0.3; col[k * 3 + 1] = c[1] * 0.3; col[k * 3 + 2] = c[2] * 0.3; size[k] = px;
    }
    return (_bd[level] = { n, dir, col, size });
  }

  /* ---------------- level items (labelled, tappable anchors) ---------------- */
  // position p is in the level frame (ly), galactic Cartesian axes; dist = ly from the Sun (info line);
  // imp = importance (0-100): the overlay labels the most important visible items first.
  const _items = {};
  function pushItem(arr, o) { arr.push(o); return o; }
  function cartOf(l, b, d) { return galToCart(l, b, d); }
  const DESIGNATION = /^(Gl|GJ|HD|HIP|HYG|LHS|LP|G \d)/;
  function sgItem(R) {   // point on the supergalactic plane, on the side towards Virgo's longitude-free axis: u = SG_N x Z
    const u = [SG_N[1], -SG_N[0], 0], ul = Math.hypot(u[0], u[1]) || 1;
    return { id: "SGPlane", kind: "region", vi: "Mặt phẳng Siêu Thiên hà", en: "Supergalactic plane", p: [u[0] / ul * R, u[1] / ul * R, 0], dist: R, illustrative: true, sgPlane: true, imp: 40 };
  }
  /* Rings: radius from Earth's centre (km) and inclination to the equator (deg). L1/L2: km from Earth along the Sun line. */
  const EARTH_ZONES = [
    { id: "LEO", vi: "Quỹ đạo thấp — Trạm ISS", en: "Low Earth orbit — ISS", rKm: 6371 + 420, incl: 51.6, imp: 70,
      info: { vi: "Độ cao ~420 km, một vòng ~92 phút, nghiêng 51,6° so với xích đạo. Trạm Vũ trụ Quốc tế ISS, kính Hubble (~530 km) và hầu hết vệ tinh Starlink bay ở tầng này.",
              en: "About 420 km up, one lap in ~92 minutes, tilted 51.6° to the equator. The International Space Station, Hubble (~530 km) and most Starlink satellites fly at this height." } },
    { id: "MEO", vi: "Vệ tinh định vị GPS", en: "GPS satellites", rKm: 26560, incl: 55, imp: 60,
      info: { vi: "Độ cao ~20.200 km, một vòng ~12 giờ, nghiêng 55°. Khoảng 31 vệ tinh GPS (cùng Galileo, GLONASS, BeiDou ở độ cao gần đó) cho điện thoại biết bạn đang ở đâu.",
              en: "About 20,200 km up, one lap in ~12 hours, tilted 55°. Some 31 GPS satellites (with Galileo, GLONASS and BeiDou at similar heights) tell your phone where you are." } },
    { id: "GEO", vi: "Vành đai địa tĩnh", en: "Geostationary belt", rKm: 42164, incl: 0, imp: 65,
      info: { vi: "Độ cao 35.786 km ngay trên xích đạo, một vòng đúng 23 giờ 56 phút — bằng một ngày sao — nên vệ tinh đứng yên so với mặt đất. Vệ tinh truyền hình và vệ tinh thời tiết (như Himawari) ở đây.",
              en: "35,786 km above the equator, one lap in exactly 23 h 56 min — one sidereal day — so the satellite hangs still over the ground. TV and weather satellites (such as Himawari) live here." } },
    { id: "L1", vi: "Điểm Lagrange L1", en: "Lagrange point L1", lKm: -1.5e6, imp: 55,
      info: { vi: "~1,5 triệu km về phía Mặt Trời, nơi lực hút của Trái Đất và Mặt Trời cân bằng với chuyển động quỹ đạo. Tàu SOHO và DSCOVR canh Mặt Trời từ đây.",
              en: "~1.5 million km towards the Sun, where Earth's and the Sun's pull balance the orbital motion. SOHO and DSCOVR watch the Sun from here." } },
    { id: "L2", vi: "Điểm Lagrange L2", en: "Lagrange point L2", lKm: 1.5e6, imp: 55,
      info: { vi: "~1,5 triệu km phía sau Trái Đất, đối diện Mặt Trời. Kính James Webb, Gaia và Euclid bay vòng quanh điểm này, luôn quay lưng về phía Mặt Trời và Trái Đất để giữ lạnh.",
              en: "~1.5 million km behind Earth, opposite the Sun. Webb, Gaia and Euclid circle this point, keeping the Sun and Earth behind them to stay cold." } },
  ];

  function levelItems(id) {
    if (_items[id]) return _items[id];
    const A = [];
    if (id === "earth") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0, imp: 100 });
      pushItem(A, { id: "Moon", kind: "moon", vi: "Mặt Trăng", en: "Moon", p: [0, 0, 0], dist: 0, dynamic: true, imp: 90 }); // position updated by the engine
      // Earth-orbit zones and the Sun–Earth Lagrange points; positions set by the engine (rings around Earth's equator,
      // L1/L2 on the Sun–Earth line at their true distance). Facts: NASA / ESA mission pages; GPS: gps.gov.
      EARTH_ZONES.forEach((z) => pushItem(A, { id: z.id, kind: "region", vi: z.vi, en: z.en, info: z.info, p: [0, 0, 0], dist: 0, dynamic: true, imp: z.imp }));
    } else if (id === "solar") {
      // the orrery draws its own bodies; only the pin is added (at Earth) by the engine
    } else if (id === "neigh") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0, imp: 100 });
      pushItem(A, { id: "Sun", kind: "star", vi: "Mặt Trời", en: "Sun", p: [0, 0, 0], dist: 0, spec: "G2V", imp: 100 });
      NEARBY_STARS.forEach((s) => {
        const v = raDecToGalVec(s.ra, s.dec);
        const imp = s.catId ? 90 : (s.src !== "hyg" ? 80 - s.ly / 2 : (DESIGNATION.test(s.vi) ? 20 - s.ly / 2 : 50 - s.ly / 2));
        pushItem(A, { id: s.id, kind: "star", vi: s.vi, en: s.en, p: [v[0] * s.ly, v[1] * s.ly, v[2] * s.ly], dist: s.ly, spec: s.spec, catId: s.catId, ra: s.ra, dec: s.dec, hip: s.hip || 0, ly: s.ly, approx: s.approx !== false, mag: s.mag, imp });
      });
      pushItem(A, { id: "EclPlane", kind: "region", vi: "Hoàng đạo (mặt phẳng quỹ đạo các hành tinh)", en: "The ecliptic (plane of the planets' orbits)", p: [ECL_TO_GAL[0][0] * 1.5, ECL_TO_GAL[1][0] * 1.5, ECL_TO_GAL[2][0] * 1.5], dist: 1.5, illustrative: true, eclRing: true, imp: 30 });
      [5, 10, 15, 20].forEach((r) => {
        const a = 225 * DEG;
        pushItem(A, { id: "ring" + r, kind: "ring", vi: r + " năm ánh sáng", en: r + " ly", p: [r * Math.cos(a), r * Math.sin(a), 0], dist: r, tappable: false, imp: 5 });
      });
    } else if (id === "galaxy") {
      const sun = helioToGalacto([0, 0, 0]);
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: sun, dist: 0, imp: 100 });
      pushItem(A, { id: "EclPlane", kind: "region", vi: "Hoàng đạo (mặt phẳng quỹ đạo các hành tinh)", en: "The ecliptic (plane of the planets' orbits)", p: [sun[0] + ECL_TO_GAL[0][0] * 1500, sun[1] + ECL_TO_GAL[1][0] * 1500, sun[2] + ECL_TO_GAL[2][0] * 1500], dist: 1500, illustrative: true, eclRing: true, imp: 30 });
      if (_gal) {
        const sp = satPlane();
        if (sp) {
          const u = [-sp.n[1], sp.n[0], 0], ul = Math.hypot(u[0], u[1]) || 1;
          pushItem(A, { id: "SatPlane", kind: "region", vi: "Mặt phẳng vệ tinh (khớp từ " + sp.count + " vệ tinh)", en: "Satellite plane (fitted to " + sp.count + " satellites)", p: [sp.c[0] + u[0] / ul * 250000, sp.c[1] + u[1] / ul * 250000, sp.c[2]], dist: 250000, illustrative: true, debated: true, satPlane: true, imp: 35 });
        }
      }
      { // the Sun's orbit around the Galactic centre: radius R0, a circle (a simplification), period from 2 pi R0 / v for 220-245 km/s [D]
        const per = (v) => 2 * Math.PI * R0_LY / (v * KMS_TO_LYYR) / 1e6, r5 = (x) => Math.round(x / 5) * 5, lo = r5(per(248.5)), hi = r5(per(220));
        const a = Math.atan2(sun[1], sun[0]) + 0.5;
        pushItem(A, { id: "SunOrbit", kind: "region", vi: "Quỹ đạo Mặt Trời quanh Ngân Hà (≈ " + lo + "–" + hi + " triệu năm/vòng)", en: "The Sun's orbit around the Galaxy (≈ " + lo + "–" + hi + " million years per lap)", p: [R0_LY * Math.cos(a), R0_LY * Math.sin(a), sun[2]], dist: R0_LY, illustrative: true, sunOrbit: true, imp: 30 });
      }
      pushItem(A, { id: "SgrA", kind: "bh", vi: "Sagittarius A* (tâm Ngân Hà)", en: "Sagittarius A* (galactic centre)", p: [0, 0, 0], dist: R0_LY, catId: "SgrA", imp: 95 });
      ARM_NAMES.forEach((a, i) => {
        const p = armPoint(i, (i % 2 ? 1.5 : 0.5) * Math.PI + 0.35 * i);
        pushItem(A, { id: "arm" + a.id, kind: "arm", vi: a.vi, en: a.en, p, dist: Math.hypot(p[0] + R0_LY, p[1], p[2]), illustrative: true, imp: 45 });
      });
      const sp = spurPoint(0.85);
      pushItem(A, { id: "armOrion", kind: "arm", vi: ORION_SPUR.vi, en: ORION_SPUR.en, p: sp, dist: Math.hypot(sp[0] + R0_LY, sp[1]), illustrative: true, imp: 45 });
      if (_gal) {
        _gal.lv.forEach((o) => {
          if (o.host !== "mw" && o.host !== "lmc" && o.host !== "smc") return;
          const keep = o.id === "LMC" || o.id === "SMC" || o.id === "SgrDSph";
          const it = lvItem(o, keep ? 70 : (o.mv !== null && o.mv <= -8 ? 40 - o.mv : 5));
          it.p = helioToGalacto(o.p);
          pushItem(A, it);
        });
      } else {
        ["LMC", "SMC", "SgrDSph"].forEach((k) => {
          const g = LOCAL_GROUP.find((x) => x.id === k), v = cartOf(g.l, g.b, g.dist);
          pushItem(A, { id: g.id, kind: "galaxy", vi: g.vi, en: g.en, p: helioToGalacto(v), dist: g.dist, catId: g.catId, imp: 60 });
        });
      }
    } else if (id === "local") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0, imp: 100 });
      pushItem(A, { id: "MilkyWay", kind: "galaxy", vi: "Dải Ngân Hà", en: "Milky Way", p: [R0_LY, 0, -Z_SUN_LY], dist: R0_LY, catId: "MilkyWay", imp: 100 });
      if (_gal) pushItem(A, sgItem(0.6 * levelById.local.radiusLy));
      if (_gal) {
        const fixed = { M31: 99, M33: 96, LMC: 95, SMC: 94 };
        _gal.lv.forEach((o) => {
          if (o.dLy > LOCAL_MAX_LY) return;
          const mv = o.mv === null ? -8 : o.mv;
          const imp = fixed[o.id] || (o.lg ? 30 + clamp(-mv, 0, 20) : (mv <= -17 ? 70 + (-mv - 20) : 10 - mv / 2));
          pushItem(A, lvItem(o, imp));
        });
      } else {
        const fix = { M31: 99, M33: 96, LMC: 95, SMC: 94 };
        LOCAL_GROUP.forEach((g) => {
          pushItem(A, { id: g.id, kind: "galaxy", vi: g.vi, en: g.en, p: cartOf(g.l, g.b, g.dist), dist: g.dist, catId: g.catId, approx: g.approx, imp: fix[g.id] || 50 });
        });
      }
    } else if (id === "lani") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0, imp: 100 });
      pushItem(A, { id: "LocalGroup", kind: "group", vi: "Nhóm Địa Phương", en: "Local Group", p: [0, 0, 0], dist: 0, imp: 98 });
      if (_gal) pushItem(A, sgItem(0.6 * levelById.lani.radiusLy));
      CLUSTERS.forEach((c) => {
        const it = pushItem(A, { id: c.id, kind: "cluster", vi: c.vi, en: c.en, p: cartOf(c.l, c.b, c.dist), dist: c.dist, approx: true, imp: c.id === "Virgo" ? 92 : 90 });
        if (_gal) { it.members = _gal.stats.collapsed[c.id] || 0; if (c.id === "Norma") it.zoa = true; }
      });
      const cn = CLUSTERS.find((c) => c.id === LANIAKEA.toward), cv = cartOf(cn.l, cn.b, LANIAKEA.centreLy);
      pushItem(A, {
        id: "Laniakea",
        kind: "region",
        vi: "Laniakea (dòng vận tốc minh họa)",
        en: "Laniakea (illustrative velocity flows)",
        p: [cv[0], cv[1], cv[2] + LANIAKEA.radiusLy * 0.55],
        dist: LANIAKEA.centreLy,
        illustrative: true,
        imp: 60,
        info: {
          vi: "Siêu đám Laniakea (Tully & cs. 2014, Nature · ĐH Hawaii): lưu vực dòng vận tốc rộng ~520 triệu năm ánh sáng, chứa ~100.000 thiên hà lớn (~10¹⁷ M☉). Các sợi vàng cam minh họa dòng chảy hấp dẫn đổ về Vật Hút Lớn (Norma), sợi xanh là các lưu vực lân cận; chấm đỏ là Dải Ngân Hà ở vùng rìa (phóng to minh họa). Laniakea không liên kết hấp dẫn vĩnh viễn; dữ liệu Cosmicflows-4 (2024) gợi ý nó có thể là một phần của lưu vực Shapley lớn hơn.",
          en: "Laniakea Supercluster (Tully et al. 2014, Nature · Univ. of Hawaii): a ~520 million ly velocity basin holding ~100,000 large galaxies (~10¹⁷ M☉). Golden streams illustrate peculiar-velocity flows converging on the Great Attractor (Norma), outer blue streams trace neighboring basins, and the red dot marks the Milky Way on the outskirts (enlarged for visibility). Not permanently gravitationally bound; Cosmicflows-4 (2024) suggests it may lie within the larger Shapley basin.",
        },
      });
      if (_gal) {
        const N = _gal.ngc, MLY15 = 15e6;
        for (let i = 0; i < N.n; i++) {
          const cat = N.cat[i];
          if (cat && /^M\d+$/.test(cat) && N.dLy[i] > MLY15) pushItem(A, ngcItem(i, 20 + (10 - (Number.isFinite(N.m[i]) ? N.m[i] : 10))));
        }
        _gal.lv.forEach((o, i) => { if (/^M\d+$/.test(o.catId) && o.dLy > MLY15) pushItem(A, lvItem(o, 30)); });
      }
    } else if (id === "universe") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0, imp: 100 });
      pushItem(A, { id: "CMB", kind: "region", vi: "Vỏ bức xạ nền vi sóng (CMB, ước lượng)", en: "CMB last-scattering shell (approx.)", p: [UNIVERSE.cmbLy * 0.7, UNIVERSE.cmbLy * 0.0, UNIVERSE.cmbLy * 0.71], dist: UNIVERSE.cmbLy, illustrative: true, imp: 60 });
      pushItem(A, { id: "Horizon", kind: "region", vi: "Chân trời hạt: 46,5 tỉ năm ánh sáng", en: "Particle horizon: 46.5 billion ly", p: [-UNIVERSE.horizonLy * 0.72, UNIVERSE.horizonLy * 0.2, -UNIVERSE.horizonLy * 0.66], dist: UNIVERSE.horizonLy, illustrative: true, imp: 60 });
      if (_gal) {
        let dmax = 0;
        for (let i = 0; i < _gal.ngc.n; i++) if (_gal.ngc.dLy[i] > dmax) dmax = _gal.ngc.dLy[i];
        pushItem(A, { id: "RealData", kind: "region", vi: "Thiên hà thật trên bản đồ", en: "Real galaxies on this map", p: cartOf(0, 90, 1.2e9), dist: dmax, imp: 90, realData: true });
      }
    }
    _items[id] = A;
    return A;
  }

  function youAreHere(level) {
    const it = levelItems(level);
    for (let i = 0; i < it.length; i++) if (it[i].you) return it[i];
    return level === "solar" ? { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], body: "Earth" } : null;
  }

  function itemName(it, lang) { return lang === "en" ? it.en : it.vi; }

  global.SkyCosmicMap = {
    ICRS_TO_GAL, ECL_TO_GAL, galNormalEcl, eclGalTiltDeg, R0_LY, Z_SUN_LY, K_PITCH, R_REF,
    raDecToGal, raDecToGalVec, galToRaDec, galToCart, helioToGalacto, toWorld, mulberry32, gauss,
    planeFit, satPlane, sgStats, SG_N, normToLB, sunVelEcl, sunVelTiltDeg, starVelGal, setNearMotion, nearMotion, motionIndex, motionPos, sunPos, closestApproach, SUN_LSR_KMS, KMS_TO_LYYR,
    NEARBY_STARS, LOCAL_GROUP, CLUSTERS, LANIAKEA, UNIVERSE, ARM_NAMES, ORION_SPUR, BAR, DISK, BULGE_SIGMA_LY,
    armTheta, armRadiusAt, armPoint, spurPoint, buildGalaxy, buildDisc, buildWeb, buildLaniakeaFlows,
    LEVELS, LEVEL_IDS, levelById, levelIndex, levelName, breadcrumb, youAreHere, levelItems, itemName, YOU, YOU_LABEL, EARTH_ZONES,
    vLG, GAL_TYPES, hubbleType, setGalaxyData, hasGalaxyData, galaxyData, galaxyStats, levelPoints, galaxyBackdrop, galaxyItem, findGalaxy, MERGE_DROPPED,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = global.SkyCosmicMap;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
