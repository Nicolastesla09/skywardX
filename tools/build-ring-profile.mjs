// SKY-123: bakes Saturn's ring profile from Cassini UVIS stellar occultations into assets/planets/saturn_rings_uvis.png.
// Run by hand (not part of the build): node tools/build-ring-profile.mjs [folder that already holds the .TAB files]
//
// Data: PDS Ring-Moon Systems Node, CO-SR-UVIS-HSP-2/4-OCC-V3.0 (Colwell et al. 2010), star beta Centauri, three
// ingress profiles of 2008 (elevation 66.7 deg, quality GOOD), 10 km bins. Column 1 = ring-plane radius (km),
// column 5 = normal optical depth (-1 = missing).
//
// Output: 4096x1 RGB, 1.24 to 2.33 Saturn radii (16 km per sample).
//   R = round(255 * sqrt(min(1, tau / 6)))   MEASURED (median of the three profiles, clamped to 0..6; F ring from day 231 alone)
//   G = particle brightness                  NOT MEASURED: tuned by eye against NASA images, banded in A and B by tau
//   B = colour warmth (0 grey, 1 tan)        NOT MEASURED: tuned by eye against NASA images
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/";
const FILES = ["231", "260", "343"].map((d) => `UVIS_HSP_2008_${d}_BETCEN_I_TAU10KM.TAB`);
const F_FROM = 139500;
const N = 4096, R_SATURN = 60268, LO = 1.24 * R_SATURN, HI = 2.33 * R_SATURN, DR = (HI - LO) / N, BIN = 10;

/* brightness and warmth, linear between these radii. Tuned by eye, not data. */
const TONE = [
  //  km    bright warmth
  [74658, 0.135, 0.05], [84000, 0.16, 0.08], [91500, 0.22, 0.20],  // C: dim, neutral grey
  [92600, 0.49, 0.66], [99000, 0.67, 0.74],                        // inner B: darker tan
  [105000, 0.91, 0.60], [111000, 0.83, 0.50], [117400, 0.70, 0.48], // outer B: greyish tan
  [117900, 0.20, 0.02], [121900, 0.26, 0.05],                      // Cassini Division: dark grey
  [122500, 0.40, 0.32], [130000, 0.37, 0.28], [136800, 0.33, 0.22], // A: neutral grey
  [139800, 0.45, 0.20], [140420, 0.45, 0.20],                      // F
];
const tone = (km, col) => {
  if (km <= TONE[0][0]) return TONE[0][col];
  for (let i = 1; i < TONE.length; i++) {
    if (km <= TONE[i][0]) { const [a, b] = [TONE[i - 1], TONE[i]]; return a[col] + (b[col] - a[col]) * (km - a[0]) / (b[0] - a[0]); }
  }
  return TONE[TONE.length - 1][col];
};

async function load(name, dir) {
  if (dir) return readFileSync(join(dir, name), "utf8");
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`${res.status} ${BASE + name}`);
  return res.text();
}

/* radius bin (10 km) -> normal optical depth of one profile */
function parse(text) {
  const out = new Map();
  for (const line of text.split("\n")) {
    const c = line.split(",");
    if (c.length < 5) continue;
    const r = Number(c[0]), tau = Number(c[4]);
    if (!Number.isFinite(r) || !Number.isFinite(tau) || tau === -1) continue;
    out.set(Math.round(r / BIN), Math.max(0, tau));   // slightly negative values are noise around empty space
  }
  return out;
}

const median = (a) => { a.sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };

function chunk(tag, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(tag, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)) >>> 0, 8 + data.length);
  return out;
}
function png(rgb, width) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.alloc(1 + rgb.length);
  row[0] = 1;   // Sub filter
  for (let i = 0; i < rgb.length; i++) row[1 + i] = (rgb[i] - (i >= 3 ? rgb[i - 3] : 0)) & 255;
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(row, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const dir = process.argv[2];
const profiles = [];
for (const f of FILES) profiles.push(parse(await load(f, dir)));

/* median of the three, per 10 km bin; bins nobody measured are interpolated */
const first = Math.floor(LO / BIN) - 1, last = Math.ceil(HI / BIN) + 1;
const fine = new Float64Array(last - first + 1).fill(NaN);
let missing = 0;
for (let k = first; k <= last; k++) {
  const v = profiles.map((p) => p.get(k)).filter((x) => x !== undefined);
  // The F ring is eccentric: each occultation crosses its narrow core at a different radius, so a median would
  // erase it. From F_FROM outwards one profile (day 231, core near 140,200 km) is used as it is.
  const one = k * BIN >= F_FROM ? profiles[0].get(k) : undefined;
  if (one !== undefined) fine[k - first] = one;
  else if (v.length) fine[k - first] = median(v);
  else missing++;
}
for (let i = 0; i < fine.length; i++) {
  if (!Number.isNaN(fine[i])) continue;
  let a = i - 1, b = i + 1;
  while (b < fine.length && Number.isNaN(fine[b])) b++;
  const va = a >= 0 ? fine[a] : 0, vb = b < fine.length ? fine[b] : 0;
  fine[i] = va + (vb - va) * (i - a) / (b - a);
}

/* area average of the 10 km bins (centred on k * 10 km) over each output sample */
const rgb = Buffer.alloc(N * 3), tau = new Float64Array(N);
for (let i = 0; i < N; i++) {
  const a = LO + i * DR, b = a + DR, km = a + DR / 2;
  let sum = 0, weight = 0;
  for (let k = Math.round(a / BIN); k <= Math.round(b / BIN); k++) {
    const w = Math.min(b, (k + 0.5) * BIN) - Math.max(a, (k - 0.5) * BIN);
    if (w > 0) { sum += fine[k - first] * w; weight += w; }
  }
  tau[i] = sum / weight;
  rgb[i * 3] = Math.round(255 * Math.sqrt(Math.min(1, tau[i] / 6)));
  // In the thick rings reflection saturates and the measured structure would vanish from the lit side, while pictures
  // show plenty of it. So brightness and warmth also follow the measured tau there (a visual choice, not photometry).
  const k = Math.max(-1, Math.min(1, Math.log2(Math.max(tau[i], 0.01) / (km < 117580 ? 2.6 : 0.65))));
  const banded = km > 92000 && km < 136775 && !(km > 117580 && km < 122170) ? k : 0;
  rgb[i * 3 + 1] = Math.round(255 * Math.min(1, tone(km, 1) * (1 + 0.26 * banded)));
  rgb[i * 3 + 2] = Math.round(255 * Math.max(0, Math.min(1, tone(km, 2) * (1 + 0.28 * banded))));
}
const file = png(rgb, N);
const target = fileURLToPath(new URL("../assets/planets/saturn_rings_uvis.png", import.meta.url));
writeFileSync(target, file);

console.log(`${target}: ${file.length} bytes, ${missing} of ${fine.length} bins without data`);
const stored = (i) => 6 * (rgb[i * 3] / 255) ** 2;
for (const [name, lo, hi] of [["C", 74700, 92000], ["B", 92100, 117500], ["Cassini Division", 117700, 122000], ["A (no gaps)", 122200, 133400], ["A outer", 133800, 136450], ["Encke", 133440, 133740], ["Keeler", 136495, 136520], ["F", 140000, 140420]]) {
  const v = [];
  for (let i = 0; i < N; i++) { const km = LO + (i + 0.5) * DR; if (km >= lo && km < hi) v.push(stored(i)); }
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  console.log(`${name.padEnd(17)} mean ${mean.toFixed(3)}  median ${median(v.slice()).toFixed(3)}  min ${Math.min(...v).toFixed(3)}  max ${Math.max(...v).toFixed(3)}  n=${v.length}`);
}
