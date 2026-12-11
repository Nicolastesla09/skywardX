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
  const R0_LY = 26700;   // Sun - galactic centre distance, ly (approx, from memory)
  const Z_SUN_LY = 68;   // Sun above the galactic plane, ly (approx, from memory)

  /* ICRS -> galactic rotation (Hipparcos / IAU), row-major; verified: Sgr A* -> l 359.94, b -0.05 */
  const ICRS_TO_GAL = [
    [-0.0548755604, -0.8734370902, -0.4838350155],
    [0.4941094279, -0.4448296300, 0.7469822445],
    [-0.8676661490, -0.1980763734, 0.4559837762],
  ];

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
  // in distance and 1 degree on the sky, so the 32 hand-typed rows above are kept and only new stars are added.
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
      if (base.some((x) => Math.abs(x.ly - s.ly) <= 0.3 && sep(x, s) <= 1)) return;
      let id = r[6] ? "NHIP" + r[6] : "HYG_" + String(r[0]).replace(/[^A-Za-z0-9]+/g, "_");
      while (used.has(id)) id += "_";
      s.id = id; used.add(id);
      NEARBY_STARS.push(s);
    });
  })();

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

  // Galaxy clusters (l, b deg; distance in Mly). approx, from memory.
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

  // Illustrative Laniakea boundary: ellipsoid centred toward Norma / Great Attractor. approx.
  const LANIAKEA = { toward: "Norma", centreLy: 150e6, radiusLy: 260e6, axes: [1.0, 0.8, 0.7] };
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

  /* ---------------- levels ---------------- */
  const LY_PER_AU = 1 / 63241.077;
  const LEVELS = [
    { id: "earth", frame: "geo", radiusLy: 4.5e-8, vi: "🌍 Trái Đất & Mặt Trăng", en: "🌍 Earth & Moon" },
    { id: "solar", frame: "helio-ecl", radiusLy: 30.5 * LY_PER_AU, vi: "☀️ Hệ Mặt Trời", en: "☀️ Solar System" },
    { id: "neigh", frame: "helio-gal", radiusLy: 22, vi: "✨ Láng giềng Mặt Trời (20 năm ánh sáng)", en: "✨ Solar neighbourhood (20 ly)" },
    { id: "galaxy", frame: "galacto", radiusLy: 56000, vi: "🌌 Dải Ngân Hà", en: "🌌 Milky Way" },
    { id: "local", frame: "helio-gal", radiusLy: 2.0e6, vi: "🌀 Nhóm Thiên hà Địa phương", en: "🌀 Local Group" },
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

  /* ---------------- level items (labelled, tappable anchors) ---------------- */
  // position p is in the level frame (ly), galactic Cartesian axes; dist = ly from the Sun (info line).
  const _items = {};
  function pushItem(arr, o) { arr.push(o); return o; }
  function cartOf(l, b, d) { return galToCart(l, b, d); }
  function levelItems(id) {
    if (_items[id]) return _items[id];
    const A = [];
    if (id === "earth") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0 });
      pushItem(A, { id: "Moon", kind: "moon", vi: "Mặt Trăng", en: "Moon", p: [0, 0, 0], dist: 0, dynamic: true }); // position updated by the engine
    } else if (id === "solar") {
      // the orrery draws its own bodies; only the pin is added (at Earth) by the engine
    } else if (id === "neigh") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0 });
      pushItem(A, { id: "Sun", kind: "star", vi: "Mặt Trời", en: "Sun", p: [0, 0, 0], dist: 0, spec: "G2V" });
      NEARBY_STARS.forEach((s) => {
        const v = raDecToGalVec(s.ra, s.dec);
        pushItem(A, { id: s.id, kind: "star", vi: s.vi, en: s.en, p: [v[0] * s.ly, v[1] * s.ly, v[2] * s.ly], dist: s.ly, spec: s.spec, catId: s.catId, ra: s.ra, dec: s.dec, approx: s.approx !== false, mag: s.mag });
      });
      [5, 10, 15, 20].forEach((r) => {
        const a = 225 * DEG;
        pushItem(A, { id: "ring" + r, kind: "ring", vi: r + " ly", en: r + " ly", p: [r * Math.cos(a), r * Math.sin(a), 0], dist: r, tappable: false });
      });
    } else if (id === "galaxy") {
      const sun = helioToGalacto([0, 0, 0]);
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: sun, dist: 0 });
      pushItem(A, { id: "SgrA", kind: "bh", vi: "Sagittarius A* (tâm Ngân Hà)", en: "Sagittarius A* (galactic centre)", p: [0, 0, 0], dist: R0_LY, catId: "SgrA" });
      ARM_NAMES.forEach((a, i) => {
        const p = armPoint(i, (i % 2 ? 1.5 : 0.5) * Math.PI + 0.35 * i);
        pushItem(A, { id: "arm" + a.id, kind: "arm", vi: a.vi, en: a.en, p, dist: Math.hypot(p[0] + R0_LY, p[1], p[2]), illustrative: true });
      });
      const sp = spurPoint(0.85);
      pushItem(A, { id: "armOrion", kind: "arm", vi: ORION_SPUR.vi, en: ORION_SPUR.en, p: sp, dist: Math.hypot(sp[0] + R0_LY, sp[1]), illustrative: true });
      ["LMC", "SMC", "SgrDSph"].forEach((k) => {
        const g = LOCAL_GROUP.find((x) => x.id === k), v = cartOf(g.l, g.b, g.dist);
        pushItem(A, { id: g.id, kind: "galaxy", vi: g.vi, en: g.en, p: helioToGalacto(v), dist: g.dist, catId: g.catId });
      });
    } else if (id === "local") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0 });
      pushItem(A, { id: "MilkyWay", kind: "galaxy", vi: "Dải Ngân Hà", en: "Milky Way", p: [R0_LY, 0, -Z_SUN_LY], dist: R0_LY, catId: "MilkyWay" });
      LOCAL_GROUP.forEach((g) => {
        pushItem(A, { id: g.id, kind: "galaxy", vi: g.vi, en: g.en, p: cartOf(g.l, g.b, g.dist), dist: g.dist, catId: g.catId, approx: g.approx });
      });
    } else if (id === "lani") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0 });
      pushItem(A, { id: "LocalGroup", kind: "group", vi: "Nhóm Địa Phương", en: "Local Group", p: [0, 0, 0], dist: 0 });
      CLUSTERS.forEach((c) => { pushItem(A, { id: c.id, kind: "cluster", vi: c.vi, en: c.en, p: cartOf(c.l, c.b, c.dist), dist: c.dist, approx: true }); });
      const cn = CLUSTERS.find((c) => c.id === LANIAKEA.toward), cv = cartOf(cn.l, cn.b, LANIAKEA.centreLy);
      pushItem(A, { id: "Laniakea", kind: "region", vi: "Laniakea (ranh giới minh họa)", en: "Laniakea (illustrative boundary)", p: [cv[0], cv[1], cv[2] + LANIAKEA.radiusLy * 0.55], dist: LANIAKEA.centreLy, illustrative: true });
    } else if (id === "universe") {
      pushItem(A, { id: "you", kind: "you", you: true, vi: YOU.vi, en: YOU.en, p: [0, 0, 0], dist: 0 });
      pushItem(A, { id: "CMB", kind: "region", vi: "Vỏ bức xạ nền vi sóng (CMB, ước lượng)", en: "CMB last-scattering shell (approx.)", p: [UNIVERSE.cmbLy * 0.7, UNIVERSE.cmbLy * 0.0, UNIVERSE.cmbLy * 0.71], dist: UNIVERSE.cmbLy, illustrative: true });
      pushItem(A, { id: "Horizon", kind: "region", vi: "Chân trời hạt: 46,5 tỉ năm ánh sáng", en: "Particle horizon: 46.5 billion ly", p: [-UNIVERSE.horizonLy * 0.72, UNIVERSE.horizonLy * 0.2, -UNIVERSE.horizonLy * 0.66], dist: UNIVERSE.horizonLy, illustrative: true });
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
    ICRS_TO_GAL, R0_LY, Z_SUN_LY, K_PITCH, R_REF,
    raDecToGal, raDecToGalVec, galToCart, helioToGalacto, toWorld, mulberry32, gauss,
    NEARBY_STARS, LOCAL_GROUP, CLUSTERS, LANIAKEA, UNIVERSE, ARM_NAMES, ORION_SPUR, BAR, DISK, BULGE_SIGMA_LY,
    armTheta, armRadiusAt, armPoint, spurPoint, buildGalaxy, buildDisc, buildWeb,
    LEVELS, LEVEL_IDS, levelById, levelIndex, levelName, breadcrumb, youAreHere, levelItems, itemName, YOU, YOU_LABEL,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = global.SkyCosmicMap;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
