// SKY-165: elevation grids of Earth through time for the flight page (explore.html).
//   node tools/build-explore-earth.mjs <folder with the unpacked PaleoDEM .nc files>
// Source: Scotese & Wright (2018), PALEOMAP PaleoDEMs, 0.1 degree grids, https://doi.org/10.5281/zenodo.5460860, CC BY 4.0.
// These heights are a RECONSTRUCTION by geologists, not a measurement (only the 0 Ma map rests on surveys).
// Output: earth<age>_h.bin, 1440x720 Int16 metres above the sea level of that time, same coding as build-explore-terrain.mjs.
// The deep sea floor is never seen in flight, so it is stored in coarser steps: that halves the files.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";
const [dir] = process.argv.slice(2), OUT = new URL("../assets/explore/data/", import.meta.url), W = 1440, H = 720, GW = 3601, GH = 1801;
// the source files this boundary under 65 Ma; it is dated to 66.0 Ma today
const AGES = { 0: "Holocene_0Ma", 50: "Early_Eocene_50Ma", 66: "KT_Boundary_65Ma", 100: "Early_Cretaceous_100Ma", 150: "Late_Jurassic_150Ma", 250: "Permo-Triassic Boundary_250Ma", 300: "Late_Pennsylvanian_300Ma", 540: "Cambrian_Precambrian boundary_540Ma" };

/* the height field is one unpacked block of 32 bit floats: find its layout record (class 1 = contiguous, address, size) */
function heights(file) {
  const b = readFileSync(file), size = GW * GH * 4, key = Buffer.alloc(8); key.writeBigUInt64LE(BigInt(size));
  for (let i = b.indexOf(key); i > 0; i = b.indexOf(key, i + 1)) {
    const at = Number(b.readBigUInt64LE(i - 8)); if (b[i - 9] !== 1 || b[i - 10] !== 3 || at + size > b.length) continue;
    return new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + size));
  }
  throw Error("no height field in " + file);
}
for (const [age, name] of Object.entries(AGES)) {
  const f = readdirSync(dir).find((n) => n.endsWith("_6min_" + name + ".nc")); if (!f) throw Error("missing " + name);
  const g = heights(join(dir, f)), at = (x, y) => { const i = Math.min(GW - 2, x | 0), j = Math.min(GH - 2, y | 0), a = x - i, c = y - j, k = j * GW + i; return (g[k] * (1 - a) + g[k + 1] * a) * (1 - c) + (g[k + GW] * (1 - a) + g[k + GW + 1] * a) * c; };
  const f0 = new Float32Array(W * H), h = new Int16Array(W * H); let lo = 1e9, hi = -1e9, land = 0, area = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = 0; for (const q of [-1, 0, 1]) for (const p of [-1, 0, 1]) v += at((x + 0.5 + p / 3) * 2.5, (y + 0.5 + q / 3) * 2.5) / 9;   // source rows run north to south, on whole tenths of a degree
    if (!Number.isFinite(v)) throw Error("bad value"); lo = Math.min(lo, v); hi = Math.max(hi, v); f0[y * W + x] = v;
  }
  // the reconstructions do not quite meet at longitude 180: bridge the six columns there (1.5 degrees)
  if (+age) for (let y = 0; y < H; y++) { const a = f0[y * W + W - 4], b = f0[y * W + 3]; for (let k = 1; k <= 6; k++) f0[y * W + (W - 4 + k) % W] = a + (b - a) * k / 7; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = f0[y * W + x], c = Math.cos((y + 0.5 - H / 2) * Math.PI / H); area += c; if (v >= 0) land += c;
    h[y * W + x] = v >= 0 ? Math.round(v) : v > -80 ? Math.min(-1, Math.round(v)) : v > -400 ? Math.round(v / 10) * 10 : Math.round(Math.max(v, -6000) / 200) * 200;
  }
  const n = h.length, o = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) { const d = (h[i] - (i % W ? h[i - 1] : 0)) & 0xffff; o[i] = d & 255; o[n + i] = d >> 8; }
  const z = deflateSync(o, { level: 9 }); writeFileSync(new URL(`earth${age}_h.bin`, OUT), z);
  console.log(age, "Ma", (z.length / 1024 | 0) + " KB", "min", Math.round(lo), "max", Math.round(hi), "land", (land / area * 100).toFixed(1) + "%");
}
