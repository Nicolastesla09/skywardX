// SKY-230. Bakes assets/starflight/data/stars.bin from the bundled HYG index (assets/catalog/stars-hyg.js,
// HYG Database v4.1, CC BY-SA 4.0). Run: node tools/voyage/bake-stars.mjs
// Format: "SKV1", u32 count, then 16 bytes per star: f32 x, y, z (light-years from the Sun, scene axes of Starflight),
// i16 absolute magnitude * 100, u8 (B-V + 0.5) * 100, u8 zero. Order: what matters most first, so a weak device may
// read only the beginning.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url), root = new URL("../../", import.meta.url);
globalThis.THREE = require("../../assets/vendor/three.min.js");
const { galactic } = await import("../../assets/starflight/navigation.mjs");
const win = {};
new Function("window", readFileSync(new URL("assets/catalog/stars-hyg.js", root), "utf8"))(win);
const LY = 3.26156, LIMIT = 93000;
// B-V for the few stars without one, from the spectral class (main sequence, typical values).
const CLASS = { O: -.3, B: -.15, A: .1, F: .45, G: .65, K: 1.1, M: 1.5 };
const found = [];
for (const row of win.SkyHygIndex.rows.split("\n")) {
  const f = row.split("|"), ra = +f[4], dec = +f[5], mag = +f[6], pc = +f[7];
  if (!(pc > 0 && pc < 1e5) || !Number.isFinite(mag)) continue;     // 100000 pc in HYG means "distance unknown"
  const M = mag - 5 * Math.log10(pc / 10), ly = pc * LY;
  if (!(mag <= 8.6 || ly < 100 || M < -1)) continue;
  const bv = f[9] !== "" && Number.isFinite(+f[9]) ? +f[9] : CLASS[(f[8] || "")[0]] ?? .65;
  // near stars carry the parallax of a flight out of the Sun's neighbourhood: keep them early
  found.push({ ra, dec, ly, M, bv, rank: Math.min(mag, ly < 60 ? 5.5 : ly < 150 ? 7 : 99, M < -4 ? 6 : 99) });
}
found.sort((a, b) => a.rank - b.rank);
const stars = found.slice(0, LIMIT), out = Buffer.alloc(8 + stars.length * 16);
out.write("SKV1", 0, "ascii");
out.writeUInt32LE(stars.length, 4);
stars.forEach((s, i) => {
  const p = galactic(s.ra, s.dec, s.ly), at = 8 + i * 16;
  out.writeFloatLE(p.x, at); out.writeFloatLE(p.y, at + 4); out.writeFloatLE(p.z, at + 8);
  out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(s.M * 100))), at + 12);
  out.writeUInt8(Math.max(0, Math.min(255, Math.round((s.bv + .5) * 100))), at + 14);
});
writeFileSync(new URL("assets/starflight/data/stars.bin", root), out);
console.log(stars.length + " stars of " + found.length + " chosen, " + out.length + " bytes");
