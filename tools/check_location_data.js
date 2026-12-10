#!/usr/bin/env node
/* Validates assets/stargazing-spots.js and the timezone resolution used by index.html. No dependencies. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const ctx = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(root, "assets/stargazing-spots.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(root, "assets/vendor/tz-lookup.js"), "utf8") + ";window.tzlookup=tzlookup", ctx);
const W = ctx.window;
const spots = W.SKY_SPOTS, CTZ = W.SKY_COUNTRY_TZ;
const CONT = ["AS", "EU", "NA", "SA", "AF", "OC", "AN"], KIND = ["city", "dark", "viewpoint", "observatory", "park"];
const IDA = ["park", "reserve", "sanctuary", "community", "island", "place"];
let bad = 0;
const fail = (m) => { bad++; console.error("FAIL " + m); };
const seen = new Set();
const isTz = (z) => { try { new Intl.DateTimeFormat("en-US", { timeZone: z }); return !!z; } catch (e) { return false; } };
const resolve = (s) => { if (s.tz && isTz(s.tz)) return s.tz; if (CTZ[s.cc] && isTz(CTZ[s.cc])) return CTZ[s.cc]; try { const z = W.tzlookup(s.lat, s.lon); if (isTz(z)) return z; } catch (e) {} return "UTC"; };
for (const s of spots) {
  if (!/^[a-z0-9-]+$/.test(s.id)) fail(s.id + " bad id");
  if (seen.has(s.id)) fail(s.id + " duplicate id"); seen.add(s.id);
  if (!(Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180)) fail(s.id + " bad lat/lon");
  if (!(Number.isInteger(s.bortle) && s.bortle >= 1 && s.bortle <= 9)) fail(s.id + " bad bortle");
  if (!CONT.includes(s.cont)) fail(s.id + " bad cont");
  if (!KIND.includes(s.kind)) fail(s.id + " bad kind");
  if (s.ida !== null && !IDA.includes(s.ida)) fail(s.id + " bad ida");
  if (!/^[A-Z]{2}$/.test(s.cc)) fail(s.id + " bad cc");
  for (const k of ["vi", "en", "regionVi", "regionEn", "noteVi", "noteEn"]) if (!s[k] || !String(s[k]).trim()) fail(s.id + " empty " + k);
  if (!isTz(resolve(s))) fail(s.id + " bad tz");
}
if (spots.length < 120 || spots.length > 180) fail("count " + spots.length + " out of 120..180");
console.log("spots:", spots.length);
for (const c of CONT) {
  const l = spots.filter((s) => s.cont === c);
  console.log(c, l.length, "uncertain:", l.filter((s) => s.uncertain).map((s) => s.id).join(",") || "-");
}
console.log("tz differences (tzlookup vs resolved):");
for (const s of spots) { let raw = "?"; try { raw = W.tzlookup(s.lat, s.lon); } catch (e) {} const r = resolve(s); if (raw !== r) console.log("  " + s.id + " " + raw + " -> " + r); }
if (bad) { console.error(bad + " problem(s)"); process.exit(1); }
console.log("OK");
