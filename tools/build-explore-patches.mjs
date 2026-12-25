// SKY-169: sharp ground for the famous places of the flight page (explore.html).
//   NODE_PATH=<folder with playwright> node tools/build-explore-patches.mjs <folder with the source bands and Earth tiles> [id ...]
// Heights: Mars MGS MOLA 463 m and Mercury MESSENGER 665 m (USGS), Moon LRO LOLA 64 px/deg (NASA PDS), Earth: Terrain Tiles on AWS (zoom 10).
// Colours: Mars Viking mosaic and Mercury MDIS mosaic (USGS), Moon LROC colour (NASA SVS), Earth Blue Marble (NASA GIBS).
// Output: assets/explore/data/p_<id>.bin (Int16 in steps of q metres, 2D predictor, two byte planes, deflate), p_<id>.webp and assets/explore/patches.js.
import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";
import { createRequire } from "node:module";
import { join } from "node:path";
const [src, ...only] = process.argv.slice(2), OUT = new URL("../assets/explore/data/", import.meta.url), ROOT = new URL("../", import.meta.url), { chromium } = createRequire(import.meta.url)("playwright"), D2R = Math.PI / 180;
// id, world, north, south, west, east, size, step, share of the generated 8 km relief that stays, colour size
const P = [
  ["olympus", "mars", 26.8, 11.2, -141.8, -125.2, [1152, 1120], 5, 0.30, [1024, 1024]], ["valles", "mars", -2.8, -15.8, -80, -56, [1408, 768], 5, 0.30, [1280, 704]], ["noctis", "mars", -3, -11.4, -106, -90, [960, 512], 5, 0.28, [896, 480]], ["gale", "mars", -3, -7.6, 135, 140.6, [704, 576], 3, 0.16, [384, 320]],
  ["tycho", "moon", -38.2, -46.8, -17.5, -5, [576, 544], 3, 0.16, [320, 224]], ["copernicus", "moon", 14.8, 4.2, -26, -14, [704, 640], 3, 0.16, [320, 288]], ["apollo11", "moon", 5, -3.8, 18, 30, [704, 544], 2, 0.16, [320, 240]],
  ["caloris", "mercury", 33.8, 10.2, 148, 176, [960, 896], 5, 0.30, [960, 896]], ["rembrandt", "mercury", -22.2, -39.8, 78, 98, [704, 704], 5, 0.30, [704, 704]],
];
const EARTH = [["everest", 27.95, 86.9, 1.1], ["halong", 20.9, 107.1, 1], ["fansipan", 22.35, 103.9, 1], ["phongnha", 17.5, 106.2, 1], ["dalat", 12.1, 108.7, 1.1], ["grandcanyon", 36.2, -112.4, 1.1], ["fuji", 35.36, 138.73, 1], ["alps", 45.95, 7.6, 1], ["kilimanjaro", -3.1, 37.3, 1], ["iceland", 64, -18.6, 1], ["geiranger", 61.9, 6.9, .9], ["richat", 21.12, -11.4, 1], ["giza", 29.7, 31.3, 1], ["torres", -50.95, -73, 1], ["atacama", -22.7, -68.2, 1.2], ["hawaii", 19.7, -155.6, 1], ["yosemite", 37.75, -119.4, 1], ["uluru", -25.3, 131.2, .9], ["guilin", 24.9, 110.5, 1], ["cook", -43.7, 170.2, 1], ["bromo", -7.95, 112.9, .9]];
for (const [id, la, lo, h] of EARTH) { const w = h / Math.cos(la * D2R); P.push([id, "earth", la + h, la - h, lo - w, lo + w, [832, 832], 3, 0.10, [384, 384]]); }

const raw = {}, load = (f) => raw[f] || (raw[f] = readFileSync(join(src, f)));
const bands = (name) => readdirSync(src).filter((f) => f.startsWith(name + "_") && f.endsWith(".raw")).map((f) => f.slice(0, -4));
/* -> (lat, lon) => metres, for a measured band that covers the place */
function heightsOf(world, n, s) {
  if (world === "moon") { const [f, t] = n > 0 ? ["moon_h_15_-4.raw", 15] : ["moon_h_-38_-47.raw", -38], b = load(f), v = new Int16Array(b.buffer, b.byteOffset, b.length / 2); return [(x, y) => v[y * 23040 + ((x + 23040) % 23040)] / 2, (lon) => ((lon + 360) % 360) * 64 - 0.5, (la) => (t - la) * 64 - 0.5, 1 / 64]; }
  const f = bands(world + "_h").find((q) => { const [t, b] = q.split("_").slice(2).map(Number); return t >= n && b <= s; }), m = JSON.parse(readFileSync(join(src, f + ".raw.json"))), b = load(f + ".raw"), v = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); if (m.end === ">") for (let i = 0; i < v.length; i++) v[i] = ((v[i] & 255) << 8) | ((v[i] >> 8) & 255);
  return [(x, y) => v[Math.min(m.rows - 1, Math.max(0, y)) * m.w + ((x + m.w) % m.w)], (lon) => (lon + 180) * m.ppd - 0.5, (la) => (m.top - la) * m.ppd - 0.5, 1 / m.ppd];
}
function png(file) {
  const b = readFileSync(file); let i = 8, w, h, ct; const z = []; while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString("latin1", i + 4, i + 8); if (t === "IHDR") { w = b.readUInt32BE(i + 8); h = b.readUInt32BE(i + 12); ct = b[i + 17]; if (b[i + 16] !== 8 || (ct !== 2 && ct !== 6) || b[i + 20]) throw Error("png kind " + file); } if (t === "IDAT") z.push(b.subarray(i + 8, i + 8 + n)); i += n + 12; }
  const c = ct === 6 ? 4 : 3, d = inflateSync(Buffer.concat(z)), row = w * c, o = Buffer.alloc(row * h); for (let y = 0; y < h; y++) { const f = d[y * (row + 1)]; for (let x = 0; x < row; x++) { const v = d[y * (row + 1) + 1 + x], A = x >= c ? o[y * row + x - c] : 0, B = y ? o[(y - 1) * row + x] : 0, C = x >= c && y ? o[(y - 1) * row + x - c] : 0; let q = 0; if (f === 1) q = A; else if (f === 2) q = B; else if (f === 3) q = (A + B) >> 1; else if (f === 4) { const p = A + B - C, pa = Math.abs(p - A), pb = Math.abs(p - B), pc = Math.abs(p - C); q = pa <= pb && pa <= pc ? A : pb <= pc ? B : C; } o[y * row + x] = v + q; } }
  const m = new Float32Array(w * h); for (let k = 0; k < m.length; k++) m[k] = o[k * c] * 256 + o[k * c + 1] + o[k * c + 2] / 256 - 32768; return m;
}
const mx = (lon, z) => (lon + 180) / 360 * 2 ** z * 256 - 0.5, my = (la, z) => (1 - Math.log(Math.tan(Math.PI / 4 + la * D2R / 2)) / Math.PI) / 2 * 2 ** z * 256 - 0.5;
function earthHeights(z) { const T = new Map(), n = 2 ** z; return [(x, y) => { const X = ((x >> 8) + n) % n, Y = y >> 8, k = X + "_" + Y; let t = T.get(k); if (!t) { t = png(join(src, "earth", `h_${z}_${k}.png`)); T.set(k, t); } return t[(y & 255) * 256 + (x & 255)]; }, (lon) => mx(lon, z), (la) => my(la, z), 360 / n / 256]; }
/* The Earth tiles hold a few single points that stand hundreds of metres above everything around them (bad measurements, towers).
   A point like that would become a pointed pyramid: it takes the middle height of the ring around it instead. */
function despike(h, W, H, cell) {
  let n = 0; for (const r of [2, 3]) for (let y = r; y < H - r; y++) for (let x = r; x < W - r; x++) {
    const i = y * W + x, v = h[i]; if (v < h[i - r] + 60 || v < h[i + r] + 60 || v < h[i - r * W] + 60 || v < h[i + r * W] + 60) continue;
    const q = []; for (let k = -r; k <= r; k++) q.push(h[i - r * W + k], h[i + r * W + k], h[i + k * W - r], h[i + k * W + r]); q.sort((a, b) => a - b); const top = q[q.length - 1]; if (v - top < (top < 200 ? 0.28 : 0.8) * r * cell) continue;   // steeper on every side than real summits are
    const m = q[q.length >> 1]; for (let b = 1 - r; b < r; b++) for (let a = 1 - r; a < r; a++) if (h[i + b * W + a] > top) h[i + b * W + a] = m; n++; }
  return n;
}
/* TIFF's LZW */
function lzw(b, size) {
  const o = Buffer.alloc(size), at = new Int32Array(4097), ln = new Int32Array(4097); let n = 0, bit = 0, w = 9, next = 258, prev = -1;
  while (n < size) { const i = bit >> 3, v = ((b[i] << 16) | ((b[i + 1] || 0) << 8) | (b[i + 2] || 0)) >> (24 - (bit & 7) - w) & ((1 << w) - 1); bit += w; if (v === 257 || i >= b.length) break; if (v === 256) { w = 9; next = 258; prev = -1; continue; }
    const s = n; if (v < 256) o[n++] = v; else if (v < next) for (let k = 0; k < ln[v]; k++) o[n++] = o[at[v] + k]; else { for (let k = 0; k < ln[4096]; k++) o[n++] = o[at[4096] + k]; o[n++] = o[at[4096]]; }
    if (prev >= 0) { at[next] = at[4096]; ln[next] = ln[4096] + 1; next++; } if (next >= (1 << w) - 1 && w < 12) w++; at[4096] = s; ln[4096] = n - s; prev = v; }
  return o;
}
/* mean of the source over one output cell */
function resample([at, X, Y], n, s, w, e, [W, H]) {
  const o = new Float32Array(W * H), sub = 2; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let q = 0; q < sub; q++) for (let p = 0; p < sub; p++) { const a = X(w + (e - w) * (x + (p + 0.5) / sub) / W), b = Y(n - (n - s) * (y + (q + 0.5) / sub) / H), i = Math.floor(a), j = Math.floor(b), u = a - i, t = b - j; v += (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - t) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * t; } o[y * W + x] = v / sub / sub; } return o;
}
function pack(h, w, q) {
  const n = h.length, v = new Int16Array(n), o = Buffer.alloc(n * 2); for (let i = 0; i < n; i++) v[i] = Math.round(h[i] / q);
  for (let i = 0; i < n; i++) { const x = i % w, up = i >= w ? v[i - w] : 0, l = x ? v[i - 1] : up, ul = x && i >= w ? v[i - w - 1] : up, d = (v[i] - (i < w ? (x ? l : 0) : l + up - ul)) & 0xffff; o[i] = d & 255; o[n + i] = d >> 8; } return deflateSync(o, { level: 9 });
}
/* the coarse globe, to prove that a patch lies in the right spot */
function coarse(world) { const b = inflateSync(readFileSync(new URL((world === "earth" ? "earth0" : world) + "_h.bin", OUT))), n = b.length / 2, W = 1440, h = new Int16Array(n); for (let i = 0; i < n; i++) h[i] = (b[i] | (b[n + i] << 8)) + (i % W ? h[i - 1] : 0); return (la, lo) => h[Math.floor((90 - la) * 4) * W + (Math.floor((lo + 180) * 4) + W) % W]; }
const browser = await chromium.launch(), page = await browser.newPage();
const decode = (b, type, w, h) => page.evaluate(async ([d, w, h]) => { const im = new Image(); im.src = d; await im.decode(); const c = new OffscreenCanvas(w || im.width, h || im.height), g = c.getContext("2d"); g.drawImage(im, 0, 0, c.width, c.height); const p = g.getImageData(0, 0, c.width, c.height).data; let s = ""; for (let i = 0; i < p.length; i += 32768) s += String.fromCharCode(...p.subarray(i, i + 32768)); return [c.width, c.height, btoa(s)]; }, [`data:image/${type};base64,` + b.toString("base64"), w, h]).then(([w, h, s]) => ({ w, h, p: Buffer.from(s, "base64") }));
const webp = (px, w, h, q) => page.evaluate(async ([s, w, h, q]) => { const b = atob(s), d = new Uint8ClampedArray(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); const c = new OffscreenCanvas(w, h); c.getContext("2d").putImageData(new ImageData(d, w, h), 0, 0); const a = new Uint8Array(await (await c.convertToBlob({ type: "image/webp", quality: q })).arrayBuffer()); let o = ""; for (let i = 0; i < a.length; i += 32768) o += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(o); }, [Buffer.from(px).toString("base64"), w, h, q]).then((s) => Buffer.from(s, "base64"));
const base = {}; const globeMap = async (w) => base[w] || (base[w] = await decode(readFileSync(new URL(`assets/planets/${w}_2k.jpg`, ROOT)), "jpeg"));
async function colour(world, n, s, w, e, S, hOf) {
  const [W, H] = S, px = new Uint8ClampedArray(W * H * 4).fill(255), ch = [];
  if (world === "earth") {
    const T = new Map(), z = 8, get = async (X, Y) => { const k = X + "_" + Y; if (!T.has(k)) T.set(k, (await decode(readFileSync(join(src, "earth", `c_8_${k}.jpg`)), "jpeg")).p); return T.get(k); }, N = 2 ** z;
    for (let X = Math.floor(mx(w, z)) >> 8; X <= (Math.ceil(mx(e, z)) + 1) >> 8; X++) for (let Y = Math.floor(my(n, z)) >> 8; Y <= (Math.ceil(my(s, z)) + 1) >> 8; Y++) await get((X + N) % N, Y);
    for (let c = 0; c < 3; c++) ch[c] = resample([(x, y) => T.get(((x >> 8) + N) % N + "_" + (y >> 8))[((y & 255) * 256 + (x & 255)) * 4 + c], (l) => mx(l, z), (l) => my(l, z)], n, s, w, e, S);
    // land colour runs on under the water, so that shores have no blue edge
    let ok = Uint8Array.from({ length: W * H }, (_, i) => (hOf((i % W + 0.5) / W, (Math.floor(i / W) + 0.5) / H) > 2 && ch[2][i] <= ch[0][i] + 8 ? 1 : 0)); if (!ok.some((v) => v)) ok.fill(1);
    for (let left = 1, r = 0; left && r < 900; r++) { left = 0; const nx = ok.slice(); for (let i = 0; i < ok.length; i++) if (!ok[i]) { let k = 0, a = [0, 0, 0]; const x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < ok.length && ok[j]) { k++; for (let c = 0; c < 3; c++) a[c] += ch[c][j]; } if (k) { for (let c = 0; c < 3; c++) ch[c][i] = a[c] / k; nx[i] = 1; } else left = 1; } ok = nx; }
  } else {
    let at, X, Y; const G = await globeMap(world), mean = [0, 0, 0], sd = [0, 0, 0], q = []; let k = 0;
    for (let y = Math.floor((90 - n) / 180 * G.h); y < (90 - s) / 180 * G.h; y++) for (let x = Math.floor((w + 180) / 360 * G.w); x < (e + 180) / 360 * G.w; x++) { k++; for (let c = 0; c < 3; c++) { const v = G.p[(y * G.w + x) * 4 + c]; mean[c] += v; sd[c] += v * v; } } for (let c = 0; c < 3; c++) { mean[c] /= k; sd[c] = Math.sqrt(sd[c] / k - mean[c] ** 2); }
    if (world === "moon") { const f = load("moon_c.tif"), le = f[0] === 73, u16 = (o) => (le ? f.readUInt16LE(o) : f.readUInt16BE(o)), u32 = (o) => (le ? f.readUInt32LE(o) : f.readUInt32BE(o)), I = u32(4), T = {}; for (let i = 0; i < u16(I); i++) { const o = I + 2 + i * 12, ty = u16(o + 2), n = u32(o + 4), z = ty === 3 ? 2 : 4, a = n * z > 4 ? u32(o + 8) : o + 8; T[u16(o)] = Array.from({ length: Math.min(n, 9000) }, (_, k) => (ty === 3 ? u16(a + k * 2) : ty === 4 ? u32(a + k * 4) : 0)); }
      const TW = T[256][0], TH = T[257][0], R = (T[278] || [TH])[0], off = T[273], spp = T[277][0], by = T[258][0] / 8; const zip = (T[259] || [1])[0], len = T[279], pre = (T[317] || [1])[0], cache = new Map(); if (zip !== 1 && zip !== 5) throw Error("moon colour: compression " + zip);
      const strip = (k) => { let b = cache.get(k); if (!b) { b = f.subarray(off[k], off[k] + len[k]); if (zip === 5) b = lzw(b, TW * R * spp * by); if (pre === 2) { b = Buffer.from(b); const row = TW * spp; for (let o = 0; o + row * by <= b.length; o += row * by) for (let i = spp; i < row; i++) { const p = o + i * by; if (by === 2) { const v = (le ? b.readUInt16LE(p) + b.readUInt16LE(p - spp * 2) : b.readUInt16BE(p) + b.readUInt16BE(p - spp * 2)) & 65535; if (le) b.writeUInt16LE(v, p); else b.writeUInt16BE(v, p); } else b[p] += b[p - spp]; } } cache.set(k, b); } return b; }; X = (l) => (l + 180) / 360 * TW - 0.5; Y = (l) => (90 - l) / 180 * TH - 0.5; at = (c) => (x, y) => { const b = strip(Math.floor(y / R)), o = ((y % R) * TW + x) * spp * by + c * by; return by === 2 ? (le ? b.readUInt16LE(o) : b.readUInt16BE(o)) / 257 : b[o]; }; }
    else { const f = [...new Set(bands(world + "_c").map((v) => v.replace(/_\d$/, "")))].find((v) => { const [t, b] = v.split("_").slice(2).map(Number); return t >= n && b <= s; }), m = JSON.parse(readFileSync(join(src, f + ".json"))), d = [0, 1, 2].map((c) => load(`${f}_${c}.raw`)), top = m.tie[4] / m.scale[0] * m.degPerRow; X = (l) => (l + 180) / 360 * m.w - 0.5; Y = (l) => (top - l) / m.degPerRow - m.y0 - 0.5; at = (c) => (x, y) => d[c][Math.min(m.rows - 1, Math.max(0, y)) * m.w + x]; }
    for (let c = 0; c < 3; c++) q[c] = resample([at(c), X, Y], n, s, w, e, S);
    // Mercury's mosaic shows chemistry in false colours, so only its brightness is used; every patch takes the mean colour of the globe's map there
    if (world === "mercury") { const g = q[0].map((v, i) => v * 0.4 + q[1][i] * 0.35 + q[2][i] * 0.25); q[0] = g; q[1] = g; q[2] = g; }
    for (let c = 0; c < 3; c++) { let a = 0, b = 0; for (const v of q[c]) { a += v; b += v * v; } a /= q[c].length; b = Math.sqrt(b / q[c].length - a * a) || 1; const g = Math.min(1.5, Math.max(0.5, sd[c] * 1.12 / b)); ch[c] = q[c].map((v) => mean[c] + (v - a) * g); }
  }
  for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) px[i * 4 + c] = ch[c][i]; return webp(px, W, H, world === "earth" ? 0.8 : 0.72);
}
let total = 0; const list = [];
for (const [id, world, n, s, w, e, S, q, f, C] of P) {
  const b = [w * D2R, n * D2R, (e - w) * D2R, (n - s) * D2R].map((v) => +v.toFixed(8)), meta = { id, world, b, w: S[0], h: S[1], q, f };
  if (only.length && !only.includes(id)) { if (existsSync(new URL(`p_${id}.bin`, OUT))) list.push(meta); continue; }
  try {
    const h = resample(world === "earth" ? earthHeights(10) : heightsOf(world, n, s), n, s, w, e, S), c = coarse(world); let k = 0, sa = 0, sb = 0, ab = 0, aa = 0, bb = 0, lo = 1e9, hi = -1e9; if (world === "earth") for (let i = 0; i < h.length; i++) if (h[i] < -60) h[i] = Math.max(-300, Math.round(h[i] / 12) * 12);
    const bad = world === "earth" ? despike(h, S[0], S[1], b[3] * 6371000 / S[1]) : 0; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) { const la = n - (n - s) * (i + 0.5) / 24, ln = w + (e - w) * (j + 0.5) / 24, A = h[Math.floor((i + 0.5) / 24 * S[1]) * S[0] + Math.floor((j + 0.5) / 24 * S[0])], B = c(la, ln); k++; sa += A; sb += B; ab += A * B; aa += A * A; bb += B * B; }
    const cor = (ab - sa * sb / k) / Math.sqrt((aa - sa * sa / k) * (bb - sb * sb / k)), z = pack(h, S[0], q), im = await colour(world, n, s, w, e, C, (u, v) => h[Math.floor(v * S[1]) * S[0] + Math.floor(u * S[0])]);
    writeFileSync(new URL(`p_${id}.bin`, OUT), z); writeFileSync(new URL(`p_${id}.webp`, OUT), im); list.push(meta); total += z.length + im.length;
    console.log(id.padEnd(12), "heights", Math.round(lo), "..", Math.round(hi), "| against the globe: r", cor.toFixed(3), "offset", Math.round((sa - sb) / k), "m |", (z.length / 1024 | 0) + " KB +", (im.length / 1024 | 0) + " KB", bad ? "| false points removed: " + bad : "");
  } catch (x) { console.log(id.padEnd(12), "SKIPPED", String(x.message || x).slice(0, 160)); if (existsSync(new URL(`p_${id}.bin`, OUT))) list.push(meta); }
}
await browser.close();
writeFileSync(new URL("assets/explore/patches.js", ROOT), `/* SKY-169: made by tools/build-explore-patches.mjs. b: west, north, width, height (radians); q: metres per step; f: share of generated 8 km relief kept */\nwindow.ExplorePatches = [\n${list.map((m) => "  " + JSON.stringify(m)).join(",\n")}\n];\n`);
console.log("written", (total / 1048576).toFixed(1), "MB in this run,", list.length, "patches");
