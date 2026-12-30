// SKY-237: comets, interstellar visitors and near-Earth asteroids from the NASA/JPL Small-Body Database.
// Run: node tools/live/run.mjs small-worlds
// Rows are compact arrays (app/astronomy/small-worlds.js reads them), sorted and rounded so that a run with an
// unchanged source writes nothing.
const QUERY = "https://ssd-api.jpl.nasa.gov/sbdb_query.api?full-prec=true&";
const ONE = "https://ssd-api.jpl.nasa.gov/sbdb.api?full-prec=true&phys-par=1&sstr=";
const COMETS = QUERY + "fields=pdes,name,full_name,q,e,i,om,w,tp,epoch,M1,K1&sb-kind=c&limit=20000";
const NEOS = QUERY + "fields=pdes,name,q,e,i,om,w,tp,epoch,H,diameter,pha&sb-group=neo&sb-kind=a&limit=200000";
const VISITORS = { "2019 Q4": "Borisov", "2025 N1": "ATLAS" };   // in the comet list under these designations

const num = (v, places) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 10 ** places) / 10 ** places);
const text = (v) => String(v == null ? "" : v).replace(/[^\p{L}\p{N} .'’\-/()+]/gu, "").trim().slice(0, 40);
function rows(answer, what) {
  if (!answer || !Array.isArray(answer.fields) || !Array.isArray(answer.data)) throw Error("small-worlds: no table for " + what);
  return answer.data.map((r) => Object.fromEntries(answer.fields.map((f, i) => [f, r[i]])));
}
// about 1,000 km at 1 au: far finer than what two-body motion is good for
const elements = (o) => [num(o.q, 6), num(o.e, 6), num(o.i, 3), num(o.om, 3), num(o.w, 3), num(o.tp, 4), num(o.epoch, 1)];
const complete = (e) => e.every((v) => v != null);
const byName = (a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
/* asteroids worth carrying: with a name, potentially hazardous, or H 18 and brighter */
export const wanted = (o) => !!o.name || o.pha === "Y" || (num(o.H, 2) != null && Number(o.H) <= 18);

/* the asteroids passing within 0.05 au in the next 60 days (the list daily.json shows): most are too faint to be
   wanted otherwise, and the map marks them */
const passing = (now) => "https://ssd-api.jpl.nasa.gov/cad.api?dist-max=0.05&date-min=" + new Date(+now).toISOString().slice(0, 10) +
  "&date-max=" + new Date(+now + 60 * 86400000).toISOString().slice(0, 10);
export async function build({ getJson, now = new Date() }) {
  const comets = [], visitors = [], neos = [];
  // one request at a time: JPL asks for that
  for (const o of rows(await getJson(COMETS), "comets")) {
    const el = elements(o), pdes = text(o.pdes);
    if (!pdes || !complete(el)) continue;
    const prefix = (/^\s*(?:\d+)?([CPDXAI])\//.exec(String(o.full_name)) || /^\s*\d+([PD])/.exec(String(o.full_name)) || [, "C"])[1];
    const r = [pdes, text(o.name), prefix, ...el, num(o.M1, 1), num(o.K1, 2)];
    if (VISITORS[pdes]) visitors.push(r.concat(null)); else comets.push(r);
  }
  // 1I has no coma, so JPL lists it as an asteroid and not a near-Earth one: ask for it by itself
  const one = await getJson(ONE + "1I");
  const el = Object.fromEntries(((one.orbit && one.orbit.elements) || []).map((x) => [x.name, x.value]));
  const H = ((one.phys_par || []).find((p) => p.name === "H") || {}).value;
  const first = elements({ ...el, epoch: one.orbit && one.orbit.epoch });
  if (complete(first)) visitors.push(["2017 U1", "ʻOumuamua", "I", ...first, null, null, num(H, 1)]);
  const soon = new Set(rows(await getJson(passing(now)), "close approaches").map((o) => text(o.des)));
  for (const o of rows(await getJson(NEOS), "asteroids")) {
    if (!wanted(o) && !soon.has(text(o.pdes))) continue;
    const e = elements(o), pdes = text(o.pdes);
    if (!pdes || !complete(e)) continue;
    neos.push([pdes, text(o.name), ...e, num(o.H, 2), num(o.diameter, 3), o.pha === "Y" ? 1 : 0]);
  }
  // most asteroid orbits share one epoch: say it once and leave 0 in those rows
  const count = new Map();
  for (const r of neos) count.set(r[8], (count.get(r[8]) || 0) + 1);
  const neoEpoch = [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] || 0;
  for (const r of neos) if (r[8] === neoEpoch) r[8] = 0;
  return { source: "NASA/JPL Small-Body Database (SBDB Query API)", neoEpoch, visitors: visitors.sort(byName), comets: comets.sort(byName), neos: neos.sort(byName) };
}

export function check(data, old) {
  const fail = (why) => { throw Error("small-worlds: " + why); };
  const lists = { visitors: [3, 3], comets: [3500, 3], neos: [2500, 2] };
  for (const [name, [least, at]] of Object.entries(lists)) {
    const list = data[name];
    if (!Array.isArray(list) || list.length < least) fail(name + " are too few");
    if (old && old[name] && list.length < 0.9 * old[name].length) fail(name + " shrank to " + list.length);
    for (const r of list) {
      const [q, e, i, om, w, tp] = r.slice(at, at + 6), epoch = r[at + 6] || data.neoEpoch;
      if (!(q > 0 && q < 100 && e >= 0 && e < 12 && i >= 0 && i <= 180 && om >= 0 && om <= 360 && w >= 0 && w <= 360 && tp > 1e6 && tp < 3e6 && epoch > 1e6 && epoch < 3e6)) fail("impossible orbit of " + r[0]);
    }
  }
  // well-known objects, near their known values
  const known = [
    ["comets", "1P", 3, 0.57, 0.6, 0.96, 0.97], ["comets", "1995 O1", 3, 0.88, 0.95, 0.99, 1.0],
    ["visitors", "2017 U1", 3, 0.24, 0.27, 1.18, 1.22], ["visitors", "2019 Q4", 3, 1.95, 2.05, 3.2, 3.5], ["visitors", "2025 N1", 3, 1.3, 1.42, 5.9, 6.4],
    ["neos", "433", 2, 1.1, 1.16, 0.21, 0.24], ["neos", "99942", 2, 0.5, 0.95, 0.15, 0.23],
  ];
  for (const [list, pdes, at, q0, q1, e0, e1] of known) {
    const r = data[list].find((x) => x[0] === pdes);
    if (!r) fail(pdes + " is missing");
    if (!(r[at] >= q0 && r[at] <= q1 && r[at + 1] >= e0 && r[at + 1] <= e1)) fail(pdes + " is far from its known orbit");
  }
  if (JSON.stringify(data).length > 1500 * 1024) fail("the file is over 1.5 MB");   // catches rubbish, not growth
}
