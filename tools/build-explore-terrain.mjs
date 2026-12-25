// SKY-163: elevation grids and relief tiles for the flight page (explore.html).
//   node tools/build-explore-terrain.mjs <folder with the three Zenodo shape files> [mars|moon|mercury|tiles ...]
// *_h.bin      1440x720 Int16 metres, row 0 = north, column 0 = longitude -180, pixel centres. MEASURED (degree 719, ~15 km).
// tile_*.bin   1024x1024 Uint16 (12 bits) tileable relief, GENERATED: it only fills in what the measurements cannot show.
// Both are delta coded along rows, low bytes then high bytes, then zlib. assets/explore/terrain.js reads them back.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, deflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import { join } from "node:path";

const [dir, ...only] = process.argv.slice(2);
const want = (n) => !only.length || only.includes(n);
const OUT = new URL("../assets/explore/data/", import.meta.url);
function save(name, arr, W) {
  const n = arr.length, out = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) { const d = (arr[i] - (i % W ? arr[i - 1] : 0)) & 0xffff; out[i] = d & 255; out[n + i] = d >> 8; }
  const z = deflateSync(out, { level: 9 }); writeFileSync(new URL(name, OUT), z); console.log(name, (z.length / 1024 | 0) + " KB");
}

const W = 1440, H = 720, L = 719, step = Math.PI / H, at = (l, m) => l * (l + 1) / 2 + m;
const BODIES = {
  // C20 of the reference ellipsoid (3396.19 / 3376.20 km) is taken off Mars, so heights read close to the MOLA areoid heights
  mars: ["Mars_MOLA_shape_719.bshc.gz", "d24497a57476bb24c9905886637a9ab53518c4b970c5325858007d72d3e2e79e", -(3396190 - 3376200) * (2 / 3) / Math.sqrt(5)],
  moon: ["Moon_LOLA_shape_719.bshc.gz", "20cafa143fda3e5ba5af6868c9e95054fabf68d0050c4be64a83d44df1333b4c", 0],
  mercury: ["Mercury_shape_719.sh.gz", "c481d89d3205dcda837868b25411f286d7f935a1a1f119a84558d88cb8b8da6b", 0],
};
for (const [body, [file, hash, c20]] of Object.entries(BODIES)) {
  if (!want(body)) continue;
  const raw = readFileSync(join(dir, file));
  if (createHash("sha256").update(raw).digest("hex") !== hash) throw Error("unexpected file " + file);
  const buf = gunzipSync(raw), f = new Float64Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  if (f[0] !== 0 || f[1] !== L) throw Error("bad BSHC " + file);
  const C = f.subarray(2), S = C.subarray(at(L + 1, 0)), R = C[0];
  const a = new Float64Array(at(L + 1, 0)), b = new Float64Array(a.length);
  for (let m = 0; m <= L; m++) for (let l = m + 1; l <= L; l++) {
    const i = at(l, m); a[i] = Math.sqrt((4 * l * l - 1) / (l * l - m * m));
    b[i] = Math.sqrt(((l - 1) ** 2 - m * m) * (2 * l + 1) / ((2 * l - 3) * (l * l - m * m)));
  }
  const cs = new Float64Array(W), sn = new Float64Array(W);   // cos/sin(m*lon) by index arithmetic on half steps
  const T = W * 2, ct = new Float64Array(T), st = new Float64Array(T);
  for (let i = 0; i < T; i++) { ct[i] = Math.cos(i * Math.PI / W); st[i] = Math.sin(i * Math.PI / W); }
  const h = new Int16Array(W * H), c = new Float64Array(L + 1), s = new Float64Array(L + 1); let lo = 1e9, hi = -1e9;
  for (let y = 0; y < H; y++) {
    const t = (y + 0.5) * step, z = Math.cos(t), sint = Math.sin(t); let diag = 1;
    for (let m = 0; m <= L; m++) {
      if (m) diag *= sint * Math.sqrt(m === 1 ? 3 : (2 * m + 1) / (2 * m));
      let p = diag, q = 0; c[m] = m ? p * C[at(m, m)] : 0; s[m] = m ? p * S[at(m, m)] : 0;
      for (let l = m + 1; l <= L; l++) {
        const i = at(l, m), n = a[i] * z * p - b[i] * q; q = p; p = n;
        c[m] += p * (C[i] - (l === 2 && m === 0 ? c20 : 0)); s[m] += p * S[i];
      }
    }
    for (let x = 0; x < W; x++) {
      const k = (2 * x + 1 - W + T) % T; let v = 0, j = 0;   // lon = (2x+1-W) * pi/W
      for (let m = 0; m <= L; m++) { v += c[m] * ct[j] + s[m] * st[j]; j += k; if (j >= T) j -= T; }
      h[y * W + x] = Math.round(v); lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
  }
  const see = (lat, lon) => h[Math.min(H - 1, Math.floor((90 - lat) * 4)) * W + Math.floor((lon + 180) * 4)];
  console.log(body, "R", Math.round(R), "min", Math.round(lo), "max", Math.round(hi),
    body === "mars" ? { olympus: see(18.4, -133.3), hellas: see(-42, 62), melas: see(-10.5, -72.5), rimS: see(-17, -72), gale: see(-5.2, 137.2) } : "");
  save(body + "_h.bin", h, W);
}

if (want("tiles")) {
  const N = 1024, M = N - 1;
  let seed = 20261225; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const noise = (P) => {                                            // periodic gradient noise, period P cells over the tile
    const g = new Float32Array(P * P * 2); for (let i = 0; i < P * P; i++) { const q = rnd() * 6.28318; g[2 * i] = Math.cos(q); g[2 * i + 1] = Math.sin(q); }
    const o = new Float32Array(N * N), f = P / N, F = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = x * f, Y = y * f, i = X | 0, j = Y | 0, u = X - i, v = Y - j, d = (a, b) => { const k = ((j + b) % P * P + (i + a) % P) * 2; return g[k] * (u - a) + g[k + 1] * (v - b); };
      const p = d(0, 0), q = d(1, 0), r = d(0, 1), w = d(1, 1), U = F(u); o[y * N + x] = (p + (q - p) * U) * (1 - F(v)) + (r + (w - r) * U) * F(v);
    } return o;
  };
  const put = (name, h) => {
    let lo = Infinity, hi = -Infinity; for (const v of h) { if (v < lo) lo = v; if (v > hi) hi = v; }
    save(name, Uint16Array.from(h, (v) => Math.round((v - lo) / (hi - lo) * 4095)), N);
  };
  // 1) ridges and gullies: ridged noise cut by water-like droplets
  const h = new Float32Array(N * N);
  for (let o = 0, P = 4, A = 1; o < 7; o++, P *= 2, A *= 0.47) { const n = noise(P); for (let i = 0; i < h.length; i++) h[i] += A * (o < 4 ? 0.62 - 1.5 * Math.abs(n[i]) : n[i]); }
  for (let i = 0; i < h.length; i++) h[i] *= 95;
  const I = (x, y) => (y & M) * N + (x & M), brush = []; let bw = 0;
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const w = Math.max(0, 2.6 - Math.hypot(x, y)); if (w) { brush.push([x, y, w]); bw += w; } }
  for (let k = 0; k < 420000; k++) {
    let x = rnd() * N, y = rnd() * N, dx = 0, dy = 0, v = 1, wat = 1, sed = 0;
    for (let q = 0; q < 56; q++) {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, a = h[I(i, j)], b = h[I(i + 1, j)], c = h[I(i, j + 1)], d = h[I(i + 1, j + 1)];
      const gx = (b - a) * (1 - w) + (d - c) * w, gy = (c - a) * (1 - u) + (d - b) * u, h0 = a * (1 - u) * (1 - w) + b * u * (1 - w) + c * (1 - u) * w + d * u * w;
      dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92; const n = Math.hypot(dx, dy); if (n < 1e-6) break; dx /= n; dy /= n; x += dx; y += dy;
      const i2 = Math.floor(x), j2 = Math.floor(y), u2 = x - i2, w2 = y - j2;
      const h1 = h[I(i2, j2)] * (1 - u2) * (1 - w2) + h[I(i2 + 1, j2)] * u2 * (1 - w2) + h[I(i2, j2 + 1)] * (1 - u2) * w2 + h[I(i2 + 1, j2 + 1)] * u2 * w2, dh = h1 - h0;
      const cap = Math.max(-dh, 0.02) * v * wat * 5;
      if (dh > 0 || sed > cap) { const m = dh > 0 ? Math.min(dh, sed) : (sed - cap) * 0.2; sed -= m; h[I(i, j)] += m * (1 - u) * (1 - w); h[I(i + 1, j)] += m * u * (1 - w); h[I(i, j + 1)] += m * (1 - u) * w; h[I(i + 1, j + 1)] += m * u * w; }
      else { const m = Math.min((cap - sed) * 0.32, -dh); sed += m; for (const [bx, by, bwt] of brush) h[I(i + bx, j + by)] -= m * bwt / bw; }
      v = Math.sqrt(Math.max(0, v * v - dh * 0.6)); wat *= 0.975;
    }
  }
  put("tile_ridge.bin", h);
  // 2) cratered ground: many small, few large, older ones worn down
  const c = new Float32Array(N * N);
  for (let o = 0, P = 6, A = 5; o < 7; o++, P *= 2, A *= 0.5) { const n = noise(P); for (let i = 0; i < c.length; i++) c[i] += A * n[i]; }
  for (let k = 0; k < 5200; k++) {
    const r = Math.min(120, 2.2 * Math.pow(rnd(), -1 / 1.9)), X = rnd() * N, Y = rnd() * N, age = rnd(), D = r * 0.34 * (0.25 + 0.75 * age * age), e = Math.ceil(r * 2.4), wob = rnd() * 6.28, lob = 3 + (rnd() * 4 | 0);
    for (let j = -e; j <= e; j++) for (let i = -e; i <= e; i++) {
      const d = Math.hypot(i, j) / (r * (1 + 0.05 * Math.sin(lob * Math.atan2(j, i) + wob))); if (d > 2.4) continue;
      const rim = 0.24 * Math.exp(-((d - 1) ** 2) / (d < 1 ? 0.02 : 0.16)), bowl = d < 1 ? -(r > 45 ? Math.min(1, (1 - d) * 2.4) : 1 - d * d) : 0;
      c[I(Math.round(X) + i, Math.round(Y) + j)] += D * (bowl + rim);
    }
  }
  put("tile_crater.bin", c);
}
