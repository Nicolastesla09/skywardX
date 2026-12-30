// SKY-238: every confirmed exoplanet, from the NASA Exoplanet Archive (TAP, table pscomppars) into
// assets/live/exoplanets.json. Hosts and planets apart, rows as arrays, sorted and rounded, so that an unchanged
// source gives byte-for-byte the same content. The downloaded text is data only: parsed, checked, never run.
//   host:   [name, hip, hd, ra, dec, distPc, vMag|null, teffK, radiusSun, massSun, log10LumSun|null, spectralType, stars]
//   planet: [host, suffix, year, published(yyyymm), method, periodDays, aAU, ecc, radiusEarth, massEarth, teqK, insolEarth, flags, limits?]
// limits (left out when none): two bits for each of LIMITED, 1 = the number is only an upper limit, 2 = only a lower one.
// A star's number that is only a limit is left unknown.
// 0 means "not known" (null where 0 is a real value). A suffix that starts with "=" is the whole name.
export const SOURCE = "NASA Exoplanet Archive (pscomppars)";
export const COLUMNS = ["pl_name", "hostname", "hip_name", "hd_name", "ra", "dec", "sy_dist", "sy_vmag", "st_teff", "st_rad",
  "st_mass", "st_lum", "st_spectype", "sy_snum", "disc_year", "discoverymethod", "disc_pubdate", "pl_orbper", "pl_orbsmax",
  "pl_orbeccen", "pl_rade", "pl_rade_reflink", "pl_bmasse", "pl_bmassprov", "pl_eqt", "pl_eqt_reflink", "pl_insol",
  "pl_insol_reflink", "pl_orbsmax_reflink", "pl_controv_flag",
  "pl_orbperlim", "pl_orbsmaxlim", "pl_orbeccenlim", "pl_radelim", "pl_bmasselim", "pl_eqtlim", "pl_insollim",
  "st_tefflim", "st_radlim", "st_masslim", "st_lumlim"];
const LIMITED = ["pl_orbperlim", "pl_orbsmaxlim", "pl_orbeccenlim", "pl_radelim", "pl_bmasselim", "pl_eqtlim", "pl_insollim"];
export const URL_TAP = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=" +
  ("select+" + COLUMNS.join(",") + "+from+pscomppars");
// flags
export const F = { RADIUS_CALC: 1, MASS_MIN: 2, MASS_CALC: 4, SMA_CALC: 8, TEQ_CALC: 16, INSOL_CALC: 32, CONTROVERSIAL: 64 };

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const num = (s, digits) => { const v = s === "" || s == null ? NaN : Number(s); return Number.isFinite(v) ? Number(v.toPrecision(digits)) : 0; };
const fixed = (s, d) => { const v = s === "" ? NaN : Number(s); return Number.isFinite(v) ? Number(v.toFixed(d)) : null; };
const clean = (s) => String(s || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40);
const catNumber = (s) => { const m = /^(?:HIP|HD) (\d+)/.exec(s || ""); return m ? Number(m[1]) : 0; };
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const computed = (link) => /CALCULATED_VALUE/i.test(link || "");

export function compact(text) {
  const [head, ...body] = parseCsv(text);
  const at = {};
  for (const c of COLUMNS) { at[c] = head.indexOf(c); if (at[c] < 0) throw Error("missing column " + c); }
  const rows = body.filter((r) => r.length === head.length)
    .map((r) => Object.fromEntries(COLUMNS.map((c) => [c, r[at[c]]])))
    .sort((a, b) => byText(a.hostname, b.hostname) || byText(a.pl_name, b.pl_name));
  const hosts = [], planets = [], methods = [...new Set(rows.map((r) => clean(r.discoverymethod)))].sort();
  let last = null;
  for (const r of rows) {
    const name = clean(r.hostname), planet = clean(r.pl_name);
    if (!name || !planet) continue;
    if (name !== last) {
      last = name;
      const sure = (v, lim) => (lim === "1" || lim === "-1" ? "" : v);
      hosts.push([name, 0, 0, fixed(r.ra, 4), fixed(r.dec, 4), num(r.sy_dist, 4), fixed(r.sy_vmag, 2), num(sure(r.st_teff, r.st_tefflim), 4),
        num(sure(r.st_rad, r.st_radlim), 3), num(sure(r.st_mass, r.st_masslim), 3), fixed(sure(r.st_lum, r.st_lumlim), 3), clean(r.st_spectype), num(r.sy_snum, 1)]);
    }
    const h = hosts[hosts.length - 1];
    // any planet's row may be the one that carries the catalogue number
    h[1] = h[1] || catNumber(r.hip_name);
    h[2] = h[2] || catNumber(r.hd_name);
    const prov = r.pl_bmassprov;
    const flags = (computed(r.pl_rade_reflink) ? F.RADIUS_CALC : 0) | (prov === "Msini" ? F.MASS_MIN : 0) |
      (/M-R/i.test(prov) ? F.MASS_CALC : 0) | (computed(r.pl_orbsmax_reflink) ? F.SMA_CALC : 0) |
      (computed(r.pl_eqt_reflink) ? F.TEQ_CALC : 0) | (computed(r.pl_insol_reflink) ? F.INSOL_CALC : 0) |
      (r.pl_controv_flag === "1" ? F.CONTROVERSIAL : 0);
    const pub = /^(\d{4})-(\d{2})/.exec(r.disc_pubdate);
    const limits = LIMITED.reduce((a, c, k) => a | ((r[c] === "1" ? 1 : r[c] === "-1" ? 2 : 0) << (2 * k)), 0);
    planets.push([hosts.length - 1, planet.startsWith(name) ? planet.slice(name.length) : "=" + planet, num(r.disc_year, 4),
      pub ? Number(pub[1] + pub[2]) : 0, methods.indexOf(clean(r.discoverymethod)), num(r.pl_orbper, 6), num(r.pl_orbsmax, 4),
      num(r.pl_orbeccen, 2), num(r.pl_rade, 3), num(r.pl_bmasse, 3), Math.round(num(r.pl_eqt, 6)), num(r.pl_insol, 3), flags].concat(limits || []));
  }
  return { source: SOURCE, methods, hosts, planets };
}

export async function build({ getText }) { return compact(await getText(URL_TAP)); }

const inRange = (v, lo, hi) => v === 0 || (Number.isFinite(v) && v >= lo && v <= hi);
export const nameOf = (data, p) => (p[1].startsWith("=") ? p[1].slice(1) : data.hosts[p[0]][0] + p[1]);
/* periods of well-known planets, in days */
const KNOWN = { "51 Peg b": 4.2308, "HD 209458 b": 3.5247, "Proxima Cen b": 11.186, "TRAPPIST-1 e": 6.101 };

export function check(data, old, { least = 6000 } = {}) {
  const { hosts, planets, methods } = data;
  if (!Array.isArray(hosts) || !Array.isArray(planets) || !Array.isArray(methods)) throw Error("missing a list");
  if (planets.length < least) throw Error("only " + planets.length + " planets");
  if (old && (planets.length < 0.9 * old.planets.length || hosts.length < 0.9 * old.hosts.length)) throw Error("shrank to " + planets.length);
  for (const h of hosts) {
    if (h.length !== 13 || !h[0] || !(h[3] >= 0 && h[3] <= 360) || !(h[4] >= -90 && h[4] <= 90)) throw Error("bad host " + h[0]);
    if (!inRange(h[5], 0.5, 1e5) || !inRange(h[7], 100, 2e5) || !inRange(h[8], 0.001, 1e4) || !inRange(h[9], 0.001, 100)) throw Error("host value out of range: " + h[0]);
  }
  for (const p of planets) {
    if ((p.length !== 13 && p.length !== 14) || !hosts[p[0]] || !methods[p[4]] || !(p[2] >= 1988 && p[2] <= 2100)) throw Error("bad planet " + p[1]);
    if (!inRange(p[5], 0.01, 1e10) || !inRange(p[6], 1e-4, 1e5) || !inRange(p[7], 0, 1) || !inRange(p[8], 0.05, 200) ||
      !inRange(p[9], 0.001, 1e5) || !inRange(p[10], 1, 2e4) || !inRange(p[11], 1e-8, 1e7)) throw Error("planet value out of range: " + nameOf(data, p));
  }
  const byName = new Map(planets.map((p) => [nameOf(data, p), p]));
  for (const [name, days] of Object.entries(KNOWN)) {
    const p = byName.get(name);
    if (!p) throw Error(name + " is missing");
    if (Math.abs(p[5] - days) > 0.01 * days) throw Error(name + " has period " + p[5]);
  }
}
