// SKY-237: assets/catalog/small-world-elements.js, the orbits of the famous comets, visitors and asteroids at many
// epochs, from JPL Horizons. One orbit carried by two-body motion drifts by many degrees in a few decades; a table of
// JPL's own osculating elements, each row good until the next takes over, stays within a fraction of a degree.
// Run:  node tools/build-small-world-elements.mjs <scratch dir>     (answers are kept there; one request at a time)
// For every object it downloads positions and elements on a fine grid of times, then keeps as few rows as hold the
// app's own reading of the table (app/astronomy/small-worlds.js) within TOL of JPL's positions at every grid time.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const S = createRequire(import.meta.url)("../app/astronomy/small-worlds.js");
const dir = process.argv[2];
if (!dir) { console.error("usage: node tools/build-small-world-elements.mjs <scratch dir>"); process.exit(1); }
mkdirSync(dir, { recursive: true });

const TOL_DEG = 0.11, TOL_R = 0.003;   // between grid times the error stays under 0.2 degrees
const comet = (des, from, to, eras) => ({ from, to, eras: (eras || [[to, ""]]).map(([until, cap]) => ({ until, cmd: `DES=${des};CAP${cap ? "<" + cap : ""};NOFRAG` })) });
const plain = (cmd, from, to) => ({ from, to, eras: [{ until: to, cmd }] });
// a periodic comet has a solution per apparition: the one of the era
const ERAS = (to) => [[1950, 2433283], [1990, 2447893], [to, ""]];
const OBJECTS = {
  "1P": comet("1P", 1900, 2100, [[1948, 2420000], [2100, ""]]),
  "2P": comet("2P", 1900, 2100, ERAS(2100)),
  "9P": comet("9P", 1967, 2060), "46P": comet("46P", 1950, 2060), "55P": comet("55P", 1900, 2100), "67P": comet("67P", 1960, 2060),
  "81P": comet("81P", 1975, 2060), "109P": comet("109P", 1900, 2100),
  "1995 O1": comet("C/1995 O1", 1965, 2030), "1996 B2": comet("C/1996 B2", 1966, 2030),
  "2020 F3": comet("C/2020 F3", 1990, 2050), "2023 A3": comet("C/2023 A3", 1994, 2054),
  "2017 U1": plain("DES=A/2017 U1;", 1988, 2047), "2019 Q4": comet("C/2019 Q4", 1990, 2049), "2025 N1": comet("C/2025 N1", 1996, 2055),
  "433": plain("433;", 1900, 2100), "25143": plain("25143;", 1950, 2100), "65803": plain("65803;", 1950, 2100),
  "99942": plain("99942;", 1950, 2100), "101955": plain("101955;", 1950, 2100), "162173": plain("162173;", 1950, 2100),
};
// Apophis passes 32,000 km over our heads: ten-minute samples and 100 km there, not just an angle
const CLOSE = { "99942": { from: "2029-04-11", to: "2029-04-16", step: "10m", km: 100 } };

const AU = 149597870.7;
const iso = (y) => y + "-01-01";
async function horizons(file, params) {
  const path = join(dir, file);
  if (existsSync(path)) return readFileSync(path, "utf8");
  const q = new URLSearchParams({ format: "text", CENTER: "'500@10'", REF_PLANE: "ECLIPTIC", OUT_UNITS: "AU-D", CSV_FORMAT: "YES", ...params });
  for (let tries = 1; ; tries++) {
    const res = await fetch("https://ssd.jpl.nasa.gov/api/horizons.api?" + q, { headers: { "User-Agent": "sky-data-updater" }, signal: AbortSignal.timeout(180000) });
    const text = await res.text();
    await new Promise((r) => setTimeout(r, 1200));
    if (res.ok && text.includes("$$SOE")) { writeFileSync(path, text); return text; }
    if (res.ok || tries >= 3) throw Error(file + ": " + text.slice(0, 1200));
  }
}
const table = (text) => text.split("$$SOE\n")[1].split("\n$$EOE")[0].split("\n").map((l) => l.split(",").map((v) => v.trim()));
/* grid times with JPL's position and elements */
async function samples(name, cmd, from, to, step) {
  const span = { COMMAND: `'${cmd}'`, START_TIME: `'${from}'`, STOP_TIME: `'${to}'`, STEP_SIZE: `'${step}'` };
  const tag = (name + "_" + cmd + "_" + from + "_" + step).replace(/[^\w-]+/g, "-");
  const v = table(await horizons(tag + ".vec", { ...span, EPHEM_TYPE: "VECTORS", VEC_TABLE: "1" }));
  const e = table(await horizons(tag + ".el", { ...span, EPHEM_TYPE: "ELEMENTS", TP_TYPE: "ABSOLUTE" }));
  if (v.length !== e.length) throw Error(tag + ": the two tables differ");
  const round = (x, n) => Math.round(Number(x) * 10 ** n) / 10 ** n;
  return v.map((r, k) => {
    // JDTDB, date, EC, QR, IN, OM, W, Tp
    const [jd, , ec, qr, inc, om, w, tp] = e[k];
    return { jd: Number(r[0]), p: [Number(r[2]), Number(r[3]), Number(r[4])],
      row: [round(jd, 6), round(qr, 8), round(ec, 8), round(inc, 5), round(om, 5), round(w, 5), round(tp, 6)] };
  });
}

/* the fewest rows that hold the tolerance at every grid time */
function choose(name, grid) {
  const close = CLOSE[name], near = close ? [Date.parse(close.from), Date.parse(close.to)].map(S.jdOfMs) : null;
  const o = { table: null }, p = [0, 0, 0];
  const good = (i, j) => {
    o.table = S.tableOf([grid[i].row, grid[j].row]);
    // long stretches are tried thinly first, then every grid time
    for (const stride of [17, 1]) {
      for (let k = i; k <= j; k += stride) {
        const g = grid[k];
        S.position(o, g.jd, p);
        const r = Math.hypot(...g.p), mine = Math.hypot(...p);
        const cross = Math.hypot(p[1] * g.p[2] - p[2] * g.p[1], p[2] * g.p[0] - p[0] * g.p[2], p[0] * g.p[1] - p[1] * g.p[0]);
        if (Math.atan2(cross, p[0] * g.p[0] + p[1] * g.p[1] + p[2] * g.p[2]) * 180 / Math.PI > TOL_DEG || Math.abs(mine / r - 1) > TOL_R) return false;
        if (near && g.jd >= near[0] && g.jd <= near[1] && Math.hypot(p[0] - g.p[0], p[1] - g.p[1], p[2] - g.p[2]) * AU > close.km) return false;
      }
    }
    return true;
  };
  const keep = [0];
  let i = 0;
  while (i < grid.length - 1) {
    let lo = i + 1, step = 1, hi = 0;
    if (!good(i, lo)) { console.warn(name + ": the grid is too coarse near JD " + grid[i].jd); i = lo; keep.push(i); continue; }
    while (!hi) {
      const j = Math.min(grid.length - 1, lo + step);
      if (good(i, j)) { lo = j; step *= 2; if (j === grid.length - 1) break; } else hi = j;
    }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (good(i, m)) lo = m; else hi = m; }
    keep.push(i = lo);
  }
  return keep.map((k) => grid[k].row);
}

const out = {};
for (const [name, spec] of Object.entries(OBJECTS)) {
  let grid = [], from = spec.from;
  for (const era of spec.eras) {
    let part;
    // not every apparition has a solution of its own: then the current one
    try { part = await samples(name, era.cmd, iso(from), iso(era.until), "8d"); }
    catch (e) {
      if (!era.cmd.includes("CAP<")) throw e;
      part = await samples(name, era.cmd.replace(/CAP<\d+/, "CAP"), iso(from), iso(era.until), "8d");
    }
    grid = grid.concat(part.filter((s) => !grid.length || s.jd > grid[grid.length - 1].jd));
    from = era.until;
  }
  const close = CLOSE[name];
  if (close) {
    const fine = await samples(name, spec.eras[0].cmd, close.from, close.to, close.step);
    const daily = await samples(name, spec.eras[0].cmd, "2029-01-01", "2029-08-01", "1d");
    const all = new Map();
    for (const s of grid.concat(daily, fine)) all.set(s.jd, s);
    grid = [...all.values()].sort((a, b) => a.jd - b.jd);
  }
  out[name] = { rows: choose(name, grid) };
  // a comet's dates of perihelion: where JPL's distance turns, the elements of that day give the exact time
  if (spec.eras[0].cmd.includes("CAP")) {
    const r = grid.map((g) => Math.hypot(...g.p));
    out[name].peri = grid.filter((g, k) => k > 0 && k < grid.length - 1 && r[k] < r[k - 1] && r[k] <= r[k + 1]).map((g) => Math.round(g.row[6] * 100) / 100);
  }
  console.log(name, grid.length, "times ->", out[name].rows.length, "rows");
}
const file = join(dirname(fileURLToPath(import.meta.url)), "../assets/catalog/small-world-elements.js");
const body = JSON.stringify(out);
writeFileSync(file, `/* Generated by tools/build-small-world-elements.mjs from JPL Horizons. Do not edit.
   For each object: rows [epoch JD TDB, q au, e, i, node, argument of perihelion (deg, ecliptic J2000), perihelion JD],
   and for a comet peri: the dates (JD) it was or will be at perihelion. */
(function (g) { const rows = ${body}; if (typeof module === "object" && module.exports) module.exports = rows; else g.SkySmallWorldElements = rows; })(typeof window !== "undefined" ? window : globalThis);
`);
console.log(file, (readFileSync(file).length / 1024).toFixed(1) + " KB");
