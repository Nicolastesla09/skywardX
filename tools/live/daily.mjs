// SKY-235: assets/live/daily.json - close passes (JPL), the TLEs of the craft the app shows (CelesTrak) and the counts
// of known worlds (JPL, the Exoplanet Archive). Every source stands alone: one that fails keeps its old part, with the
// day it was made under `stale`, and is reported through problem(), while the others are renewed.
import { createRequire } from "node:module";

const SC = createRequire(import.meta.url)("../../assets/spacecraft.js");
export const CRAFT = SC.CRAFT.filter((c) => c.norad);
const PASS_DAYS = 60, PASS_AU = 0.05, NEW_DAYS = 30, MAX_BYTES = 60000, OLD_TLE_DAYS = 14;
const DAY = 86400000;
const PLANET_MOONS = { Mars: 2, Jupiter: 95, Saturn: 140, Uranus: 27, Neptune: 14, Pluto: 5 };   // never fewer than this
const COUNT_RANGE = { comets: [3500, 2e5], asteroids: [1e6, 2e8], neo: [3e4, 5e6], planets: [5500, 1e6], hosts: [4000, 1e6] };

const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const num = (v) => (v === null || v === "" || v === undefined ? NaN : Number(v));
const want = (ok, what) => { if (!ok) throw Error(what); };

/* ---- close passes: JPL SBDB Close Approach Data ---- */
export const cadUrl = (now) => "https://ssd-api.jpl.nasa.gov/cad.api?dist-max=" + PASS_AU + "&date-min=" + day(+now) +
  "&date-max=" + day(+now + PASS_DAYS * DAY) + "&diameter=true&fullname=true";
export function passes(answer) {
  want(answer && Array.isArray(answer.fields) && Number.isFinite(num(answer.count)), "close approaches: not the expected answer");
  const at = Object.fromEntries(answer.fields.map((f, i) => [f, i]));
  for (const f of ["des", "jd", "dist", "v_rel", "h", "diameter", "fullname"]) want(f in at, "close approaches: no field " + f);
  return (answer.data || []).map((r) => {
    // jd is in TDB, about 69 s ahead of UTC
    const t = new Date(Math.round(((num(r[at.jd]) - 2440587.5) * DAY - 69000) / 60000) * 60000);
    const name = String(r[at.fullname] || r[at.des]).trim().replace(/^\((.*)\)$/, "$1");
    const p = { id: String(r[at.des]).trim(), name: name.slice(0, 60), t: t.toISOString().slice(0, 16) + "Z",
      au: Number(num(r[at.dist]).toFixed(5)), v: Number(num(r[at.v_rel]).toFixed(1)) };
    if (Number.isFinite(num(r[at.h]))) p.h = Number(num(r[at.h]).toFixed(1));
    if (num(r[at.diameter]) > 0) p.km = Number(num(r[at.diameter]).toPrecision(3));   // measured
    return p;
  }).sort((a, b) => a.t.localeCompare(b.t) || a.id.localeCompare(b.id));
}
function checkPasses(list, now) {
  want(Array.isArray(list), "close passes missing");
  for (const p of list) {
    want(p.id && p.name && Number.isFinite(Date.parse(p.t)), "close pass without a name or a time");
    want(p.au > 0 && p.au <= PASS_AU + 1e-4, "close pass distance out of range: " + p.id);
    want(p.v > 0 && p.v < 100, "close pass speed out of range: " + p.id);
    if (now) want(Date.parse(p.t) > +now - 2 * DAY && Date.parse(p.t) < +now + (PASS_DAYS + 2) * DAY, "close pass outside the window: " + p.id);
  }
}

/* ---- counts ---- */
export function moonCounts(html) {
  const out = {};
  for (const m of String(html).matchAll(/Satellites of\s+(?:Dwarf Planet\s+)?(Mars|Jupiter|Saturn|Uranus|Neptune|Pluto):\s*(\d{1,4})\s*</g)) out[m[1]] = Number(m[2]);
  for (const [p, least] of Object.entries(PLANET_MOONS)) want(out[p] >= least && out[p] < 5000, "moon count of " + p + " not found or too small");
  return out;
}
const SBDB = "https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=spkid&limit=1&";
export const tapUrl = (q) => "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=" + encodeURIComponent(q).replace(/%20/g, "+");

function inRange(counts, old) {
  for (const [k, v] of Object.entries(counts)) {
    const [lo, hi] = COUNT_RANGE[k];
    want(Number.isInteger(v) && v >= lo && v <= hi, "count of " + k + " out of range: " + v);
    if (old && old[k] != null) want(v >= 0.9 * old[k], "count of " + k + " fell from " + old[k] + " to " + v);
  }
  return counts;
}

/* ---- TLEs: at most one request for each craft a day; when the host fails or refuses, no further requests ---- */
async function tles({ getText, now, old, problem, pause }) {
  const out = {}, before = (old && old.tle) || {};
  const askedToday = old && day(Date.parse(old.made)) === day(+now);
  let down = false, asked = 0, hoped = 0, got = 0;
  for (const c of CRAFT) {
    if (before[c.id]) out[c.id] = before[c.id];
    if (down || (askedToday && before[c.id])) continue;
    if (asked++) await pause(3000);
    if (before[c.id] || !Object.keys(before).length) hoped++;   // TESS has no public elements: its empty answer is no news
    let text = "";
    try { text = await getText(SC.CONST.CELESTRAK + c.norad + "&FORMAT=TLE", 1); }
    catch (e) {
      // 404 is CelesTrak's "No GP data found" for that one object
      if (!/^404 /.test(e.message)) { down = true; problem("TLE: " + e.message + "; the old ones are kept"); continue; }
    }
    const rec = SC.parseTleText(text, c.norad);
    if (rec && rec.epoch < +now + 2 * DAY && (!before[c.id] || rec.epoch >= SC.tleEpochMs(before[c.id].l1))) {
      out[c.id] = { l1: rec.l1, l2: rec.l2 }; got++; continue;
    }
    console.log("TLE: nothing usable for " + c.id);
    if (before[c.id] && +now - SC.tleEpochMs(before[c.id].l1) > OLD_TLE_DAYS * DAY) problem("TLE: " + c.id + " has had no new elements for " + OLD_TLE_DAYS + " days");
  }
  if (!down && hoped && !got) problem("TLE: no usable elements for any craft");
  return out;
}
function checkTle(tle) {
  for (const [id, r] of Object.entries(tle)) {
    const c = SC.CRAFT_BY_ID[id];
    want(c && r && SC.parseTleText(r.l1 + "\n" + r.l2, c.norad), "bad TLE for " + id);
  }
}

export async function build({ getJson, getText, now, old = null, problem = () => {}, pause = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const out = { close: null, tle: {}, counts: {}, newPlanets: null }, stale = {};
  const before = (old && old.counts) || {};
  // one source: on failure `keep` puts the old part back and says whether there was one
  const part = async (key, job, keep) => {
    try { await job(); }
    catch (e) {
      problem(key + ": " + e.message);
      if (keep()) stale[key] = (old.stale && old.stale[key]) || old.made.slice(0, 10);
    }
  };
  const keepCounts = (keys) => () => {
    const had = keys.filter((k) => before[k] != null);
    for (const k of had) out.counts[k] = before[k];
    return had.length > 0;
  };
  await part("close", async () => {
    const list = passes(await getJson(cadUrl(now)));
    checkPasses(list, now);
    want(list.length > 0, "no close approach in " + PASS_DAYS + " days, which does not happen");
    out.close = list;
  }, () => !!(old && old.close && (out.close = old.close)));
  await part("moons", async () => {
    const m = moonCounts(await getText("https://ssd.jpl.nasa.gov/sats/discovery.html"));
    for (const p in m) want(!(before.moons && m[p] < 0.9 * before.moons[p]), "moon count of " + p + " fell");
    out.counts.moons = m;
  }, keepCounts(["moons"]));
  await part("small", async () => {
    const count = async (q) => num((await getJson(SBDB + q)).count);
    Object.assign(out.counts, inRange({ comets: await count("sb-kind=c"), asteroids: await count("sb-kind=a"), neo: await count("sb-group=neo") }, before));
  }, keepCounts(["comets", "asteroids", "neo"]));
  await part("exo", async () => {
    const r = (await getJson(tapUrl("select count(*) as n, count(distinct hostname) as h from pscomppars")))[0] || {};
    Object.assign(out.counts, inRange({ planets: num(r.n), hosts: num(r.h) }, before));
  }, keepCounts(["planets", "hosts"]));
  // added = the day of a planet's first row in the archive's table of published solutions
  await part("new", async () => {
    const since = day(+now - NEW_DAYS * DAY);
    const rows = await getJson(tapUrl("select pl_name, min(releasedate) as d from ps group by pl_name having min(releasedate) >= '" + since + "' order by d desc, pl_name"));
    want(Array.isArray(rows) && rows.length < 2000, "new planets: not the expected answer");
    out.newPlanets = rows.map((r) => ({ n: String(r.pl_name).slice(0, 60), d: String(r.d).slice(0, 10) }))
      .sort((a, b) => b.d.localeCompare(a.d) || a.n.localeCompare(b.n)).slice(0, 100);
  }, () => !!(old && old.newPlanets && (out.newPlanets = old.newPlanets)));
  out.tle = await tles({ getText, now, old, problem, pause });

  // nothing is written for a source that has never answered
  if (!out.close) delete out.close;
  if (!out.newPlanets) delete out.newPlanets;
  if (Object.keys(stale).length) out.stale = stale;
  return out;
}

export function check(data, old) {
  want(data.close || Object.keys(data.counts || {}).length || Object.keys(data.tle || {}).length, "no source answered");
  for (const k of ["close", "tle", "counts", "newPlanets"]) want(!(old && old[k] && !data[k]), "missing " + k);
  if (data.close) checkPasses(data.close);
  checkTle(data.tle || {});
  for (const id of Object.keys((old && old.tle) || {})) want(data.tle[id] || !CRAFT.some((c) => c.id === id), "TLE lost: " + id);
  const c = data.counts || {};
  inRange(Object.fromEntries(Object.entries(c).filter(([k]) => k !== "moons")), old && old.counts);
  for (const [p, n] of Object.entries(c.moons || {})) want(n >= PLANET_MOONS[p], "moon count of " + p + " too small");
  want(JSON.stringify(data).length < MAX_BYTES, "file too large");
}
