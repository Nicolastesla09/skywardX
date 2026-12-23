// Bakes the deep-sky photographs listed in tools/dso-photos.source.json into assets/dso/ (SKY-125).
//   node tools/build-dso-photos.mjs --sharp <dir>/node_modules/sharp --cache <dir> [--only M82,M87] [--sheet <dir>]
// sharp is loaded from outside the repository and the originals stay in the cache: neither is committed.
// Each picture is turned north up (east left), its sky background removed, its frame feathered away, and written as
// <id>-s/-m/-l.webp (straight alpha) plus <id>.pts.bin (5000 light samples, for pictures with depth). manifest.js and
// CREDITS.md are regenerated; entries of pictures not baked in this run are kept.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "assets", "dso");
const MANIFEST = path.join(OUT, "manifest.js");

const arg = (name) => { const i = process.argv.indexOf("--" + name); return i > 0 ? process.argv[i + 1] : null; };
const sharp = require(path.resolve(arg("sharp") || "sharp"));
const CACHE = path.resolve(arg("cache") || "dso-src");
const ONLY = arg("only") && arg("only").split(",");
const SHEET = arg("sheet") && path.resolve(arg("sheet"));
const SRC = JSON.parse(readFileSync(path.join(ROOT, "tools", "dso-photos.source.json"), "utf8"));

const DEG = Math.PI / 180;
const SIZES = { s: { px: 160, q: 70, cap: 10 * 1024 }, m: { px: 512, q: 78, cap: 60 * 1024 }, l: { px: 1024, q: 80, cap: 200 * 1024 } };
// The per-picture caps above sit under the hard limits (70 KB and 220 KB) so that all 70 pictures fit the totals.
const TOTAL_CAP = { s: 0.66e6, m: 4.1e6, l: 13.7e6, pts: 2.5e6 };   // bytes; accepted totals, STATE.md SKY-132
const SAMPLES = 5000; // points per .pts.bin, 8 bytes each
const big = { limitInputPixels: false };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function rng(str) {
  let a = 2166136261;
  for (const c of str) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- tangent plane: W = (west, north) arcsec around (ra0, dec0) ---------- */
function project(ra, dec, ra0, dec0) {
  const d = dec * DEG, d0 = dec0 * DEG, a = (ra - ra0) * DEG;
  const c = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
  return [(-Math.cos(d) * Math.sin(a) / c / DEG) * 3600, ((Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / c / DEG) * 3600];
}
function unproject(w, ra0, dec0) {
  const xi = (-w[0] / 3600) * DEG, eta = (w[1] / 3600) * DEG, d0 = dec0 * DEG;
  const den = Math.cos(d0) - eta * Math.sin(d0);
  const ra = ra0 + Math.atan2(xi, den) / DEG;
  return [((ra % 360) + 360) % 360, Math.atan2(Math.sin(d0) + eta * Math.cos(d0), Math.hypot(xi, den)) / DEG];
}

/* Placement of the source picture: scale (arcsec per source pixel), theta (turn, counter-clockwise, that brings north
   up) and, when the sky position is known, the tangent point and the plane position of the picture centre. */
function place(row, W, H) {
  if (row.register) {
    const n = row.register.length;
    if (n < 3) throw new Error(`${row.id}: registration needs 3 stars`);
    const ra0 = row.register.reduce((s, p) => s + p[2], 0) / n, dec0 = row.register.reduce((s, p) => s + p[3], 0) / n;
    const P = row.register.map(([px, py, ra, dec]) => [[px - W / 2, -(py - H / 2)], project(ra, dec, ra0, dec0)]);
    const mu = [0, 0], mw = [0, 0];
    for (const [u, w] of P) { mu[0] += u[0] / n; mu[1] += u[1] / n; mw[0] += w[0] / n; mw[1] += w[1] / n; }
    let sa = 0, sb = 0, dd = 0;
    for (const [u, w] of P) {
      const x = u[0] - mu[0], y = u[1] - mu[1], p = w[0] - mw[0], q = w[1] - mw[1];
      sa += x * p + y * q; sb += x * q - y * p; dd += x * x + y * y;
    }
    const a = sa / dd, b = sb / dd;
    const centre = [mw[0] - (a * mu[0] - b * mu[1]), mw[1] - (b * mu[0] + a * mu[1])];
    const res = P.map(([u, w]) => Math.hypot(a * u[0] - b * u[1] + centre[0] - w[0], b * u[0] + a * u[1] + centre[1] - w[1]));
    const rms = Math.sqrt(res.reduce((s, d) => s + d * d, 0) / n), max = Math.max(...res), tol = row.tol || 3;
    return { scale: Math.hypot(a, b), theta: Math.atan2(b, a), ra0, dec0, centre, sky: max <= tol, reg: { n, rms, max, tol } };
  }
  if (row.sdss) {
    return { scale: row.sdss.pixscale * (row.sdss.size / W), theta: 0, ra0: row.sdss.ra, dec0: row.sdss.dec, centre: [0, 0], sky: true };
  }
  if (row.center) {
    const sx = (row.field[0] * 60) / W, sy = (row.field[1] * 60) / H;
    if (Math.abs(sx / sy - 1) > 0.02) throw new Error(`${row.id}: field ${row.field} does not match ${W}x${H}`);
    return { scale: (sx + sy) / 2, theta: -row.north * DEG, ra0: row.center[0], dec0: row.center[1], centre: [0, 0], sky: true };
  }
  return { scale: null, theta: 0, sky: false };
}

async function fetchSource(row) {
  const ext = (row.url.match(/\.(jpg|webp|png|tif)(\?|$)/) || [, "jpg"])[1];
  const file = path.join(CACHE, `${row.id}.${ext}`);
  if (existsSync(file)) return file;
  const r = await fetch(row.url, { headers: { "User-Agent": "asset-build-tool/1.0" } });
  if (r.status !== 200 || !(r.headers.get("content-type") || "").startsWith("image/")) {
    throw new Error(`${row.id}: ${r.status} ${r.headers.get("content-type")} from ${row.url}`);
  }
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  return file;
}

/* Sky level per channel: sigma-clipped median of the ring just outside the object (galaxies, planetaries, clusters),
   of the frame border when the object fills the frame, or the 2nd percentile for frame-filling nebulae. */
function background(data, n, ringIdx, kind) {
  const out = [];
  for (let c = 0; c < 3; c++) {
    const hist = new Float64Array(256);
    if (kind === "frame") for (let i = 0; i < n; i += 3) hist[data[i * 3 + c]]++;
    else for (const i of ringIdx) hist[data[i * 3 + c]]++;
    let lo = 0, hi = 255;
    const quantile = (q) => {
      let total = 0;
      for (let v = lo; v <= hi; v++) total += hist[v];
      let acc = 0;
      for (let v = lo; v <= hi; v++) { acc += hist[v]; if (acc >= total * q) return v; }
      return hi;
    };
    if (kind === "frame") out.push(quantile(0.02) / 255);
    else {
      for (let it = 0; it < 4; it++) {
        const med = quantile(0.5), mad = Math.max(2, med - quantile(0.16));
        lo = Math.max(0, med - 3 * mad); hi = Math.min(255, med + 3 * mad);
      }
      out.push(quantile(0.5) / 255);
    }
  }
  return out;
}

/* M31: the mosaic has a saw-tooth edge of missing data. Follow the covered area with two smooth curves kept inside the
   teeth (column by column, along the long side) and fade the picture out over a wide band before each of them. */
async function coverageWeight(data, W, H) {
  const sw = 600, sh = Math.round((600 * H) / W);
  const small = await sharp(data, { raw: { width: W, height: H, channels: 3 } }).resize(sw, sh, { fit: "fill" }).raw().toBuffer();
  const top = new Float64Array(sw).fill(sh), bottom = new Float64Array(sw).fill(0);
  for (let i = 0; i < sw; i++) for (let j = 0; j < sh; j++) {
    const o = (j * sw + i) * 3;
    if (Math.max(small[o], small[o + 1], small[o + 2]) > 8) { if (j < top[i]) top[i] = j; bottom[i] = j; }
  }
  const window = (v, r, f) => Float64Array.from(v, (_, i) => f(Array.from(v.slice(Math.max(0, i - r), i + r + 1))));
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const hi = window(window(top, 22, (a) => Math.max(...a)), 22, mean);
  const lo = window(window(bottom, 22, (a) => Math.min(...a)), 22, mean);
  const k = H / sh;
  return (p) => {
    if (data[p * 3] + data[p * 3 + 1] + data[p * 3 + 2] === 0) return 0;
    const x = p % W, y = Math.floor(p / W), t = (x / W) * (sw - 1), i = Math.floor(t), j = Math.min(sw - 1, i + 1);
    const above = y - (hi[i] + (hi[j] - hi[i]) * (t - i)) * k, below = (lo[i] + (lo[j] - lo[i]) * (t - i)) * k - y;
    return smooth(-0.02 * H, 0.16 * H, above) * smooth(-0.02 * H, 0.16 * H, below) * smooth(0, 0.07 * W, Math.min(x, W - 1 - x));
  };
}

function valueNoise(seed) {
  const R = rng(seed), g = Array.from({ length: 144 }, () => R() * 2 - 1);
  return (x, y) => { // x, y in [0,1]
    const fx = x * 10, fy = y * 10, i = Math.floor(fx), j = Math.floor(fy);
    const tx = smooth(0, 1, fx - i), ty = smooth(0, 1, fy - j);
    const v = (a, b) => g[((b + 12) % 12) * 12 + ((a + 12) % 12)];
    return (v(i, j) * (1 - tx) + v(i + 1, j) * tx) * (1 - ty) + (v(i, j + 1) * (1 - tx) + v(i + 1, j + 1) * tx) * ty;
  };
}

/* Nebulae that fill their frame: a straight side must never show. Away from the middle only bright gas survives (a
   blurred picture of its own light), and the fade towards the frame starts at an uneven distance. It is zero at the
   frame. Dark nebulae are the picture itself, so they only get the uneven fade. */
function unevenRadius(seed, n) {
  const a = valueNoise(seed + "a"), b = valueNoise(seed + "b");
  return (x, y) => {
    const r = Math.pow(Math.abs(x) ** n + Math.abs(y) ** n, 1 / n);
    const u = (x + 1) / 2, v = (y + 1) / 2;
    const wave = 0.75 * a(u * 0.45, v * 0.45) + 0.35 * b(u, v);
    return r * (1 + 0.3 * Math.min(1, Math.max(0, 0.5 + 0.9 * wave)));
  };
}

async function nebulaWeight(data, W, H, bg, seed) {
  const sw = Math.max(16, Math.round((240 * W) / Math.max(W, H))), sh = Math.max(16, Math.round((240 * H) / Math.max(W, H)));
  const small = await sharp(data, { raw: { width: W, height: H, channels: 3 } }).resize(sw, sh, { fit: "fill" }).raw().toBuffer();
  const lum = Buffer.alloc(sw * sh);
  for (let i = 0; i < sw * sh; i++) {
    const c = (k) => Math.max(0, small[i * 3 + k] / 255 - bg[k]) / (1 - bg[k]);
    lum[i] = Math.round(255 * (0.4 * c(0) + 0.4 * c(1) + 0.2 * c(2)));
  }
  const soft = await sharp(lum, { raw: { width: sw, height: sh, channels: 1 } }).blur(8).extractChannel(0).raw().toBuffer();
  const top = [...soft].sort((p, q) => p - q)[Math.floor(soft.length * 0.93)] || 1;
  const radius = unevenRadius(seed, 2.4);
  return (i, j) => {
    const fx = Math.min(sw - 1.001, Math.max(0, ((i + 0.5) / W) * sw - 0.5)), fy = Math.min(sh - 1.001, Math.max(0, ((j + 0.5) / H) * sh - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, at = (x, y) => soft[y * sw + x];
    const light = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
    const r = radius(((i + 0.5) / W) * 2 - 1, ((j + 0.5) / H) * 2 - 1);
    const core = 1 - smooth(0.4, 0.82, r);
    return (1 - smooth(0.68, 1, r)) * (core + (1 - core) * smooth(0.06, 0.55, light / top));
  };
}

/* Grain in the alpha channel is what fills the files (WebP stores alpha almost lossless, colour cheaply). Over black
   only colour x alpha shows, so the detail is moved into the colour and the alpha becomes a smooth envelope of the
   light (stars keep their own peak). Where nearly nothing is left the pixel is clear. */
async function smoothAlpha(rgba, w, h) {
  const peak = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) peak[i] = Math.round((Math.max(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) * rgba[i * 4 + 3]) / 255);
  const mean = await sharp(peak, { raw: { width: w, height: h, channels: 1 } }).blur(Math.max(1, Math.max(w, h) / 256)).extractChannel(0).raw().toBuffer();
  for (let i = 0; i < w * h; i++) {
    const a = Math.min(255, peak[i] > 2.3 * mean[i] ? peak[i] : Math.round(1.7 * mean[i]));
    const clear = a < 5;
    for (let c = 0; c < 3; c++) rgba[i * 4 + c] = clear ? 0 : Math.min(255, Math.round((rgba[i * 4 + c] * rgba[i * 4 + 3]) / a));
    rgba[i * 4 + 3] = clear ? 0 : a;
  }
}

async function bake(row) {
  const file = await fetchSource(row);
  const meta = await sharp(file, big).metadata();
  const at = place(row, meta.width, meta.height);
  const f = Math.min(1, 4096 / Math.max(meta.width, meta.height));
  const W = Math.round(meta.width * f), H = Math.round(meta.height * f);
  const data = await sharp(file, big).resize(W, H, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer();
  const n = W * H;
  const scale = at.scale ? at.scale / f : null; // arcsec per working pixel
  const cos = Math.cos(at.theta), sin = Math.sin(at.theta);
  const sky = !!(row.sky && at.sky);

  // Elliptical radius of a pixel in units of the catalogue semi-axes (needs a sky position).
  const m = row.morph;
  let radius = null;
  if (m && m.maj && scale && row.object) {
    const obj = project(row.object[0], row.object[1], at.ra0, at.dec0);
    const circle = row.crop === "circle" || !m.min;
    const a = m.maj * 30, b = (circle ? m.maj : m.min) * 30, pa = (circle ? 0 : m.pa || 0) * DEG;
    radius = (i, j) => {
      const u = i - W / 2, v = -(j - H / 2);
      const x = scale * (u * cos - v * sin) + at.centre[0] - obj[0], y = scale * (u * sin + v * cos) + at.centre[1] - obj[1];
      const major = -x * Math.sin(pa) + y * Math.cos(pa), minor = x * Math.cos(pa) + y * Math.sin(pa);
      return Math.hypot(major / a, minor / b);
    };
  }

  // The fade ellipse of a disc the frame cuts (semi-axes as shares of the catalogue's), and round companion areas.
  let disc = null, companions = [];
  if (row.fade && radius) {
    const offset = (ra, dec) => {
      const obj = project(ra, dec, at.ra0, at.dec0);
      return (i, j) => {
        const u = i - W / 2, v = -(j - H / 2);
        return [scale * (u * cos - v * sin) + at.centre[0] - obj[0], scale * (u * sin + v * cos) + at.centre[1] - obj[1]];
      };
    };
    const centre = offset(row.object[0], row.object[1]), pa = (m.pa || 0) * DEG;
    disc = (i, j) => {
      const [x, y] = centre(i, j);
      return Math.hypot((-x * Math.sin(pa) + y * Math.cos(pa)) / (m.maj * 30 * row.fade.major), (x * Math.cos(pa) + y * Math.sin(pa)) / (m.min * 30 * row.fade.minor));
    };
    companions = row.fade.keep.map(([ra, dec, arcmin]) => {
      const to = offset(ra, dec);
      return (i, j) => Math.hypot(...to(i, j)) / (arcmin * 60);
    });
  }

  // Background level.
  let bg = [0, 0, 0];
  if (row.kind !== "dark" && row.feather !== "coverage") {
    let ring = [];
    if (row.kind !== "frame") {
      if (radius) for (let j = 0; j < H; j += 3) for (let i = 0; i < W; i += 3) { const r = radius(i, j); if (r > 1.05 && r < 1.7) ring.push(j * W + i); }
      if (ring.length < n / 9 / 50) { // the object fills the frame: use the border
        ring = [];
        const b = Math.round(Math.min(W, H) * 0.04);
        for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) if (i < b || j < b || i >= W - b || j >= H - b) ring.push(j * W + i);
      }
    }
    bg = background(data, n, ring, row.kind);
  }

  // Alpha: feather (no rectangle may show), then the light itself as opacity.
  const cover = row.feather === "coverage" ? await coverageWeight(data, W, H) : null;
  const noise = valueNoise(row.id);
  // feather "edge": a star field on black sky (M45) keeps everything to near the frame, or its outer stars fade to blobs.
  const nebula = row.kind === "frame" && row.crop === "full" && row.feather !== "edge" ? await nebulaWeight(data, W, H, bg, row.id) : null;
  // Planetaries and clusters in a star field: an uneven round fade, and for a planetary only the sky near the nebula
  // (a frame full of field stars shows as a rectangle and costs most of the file).
  const round = (row.kind === "planetary" || row.kind === "cluster") && row.crop === "full" ? unevenRadius(row.id, 2) : null;
  const darkRadius = row.kind === "dark" ? unevenRadius(row.id, 2.2) : null;
  const rgba = Buffer.alloc(n * 4);
  const margin = Math.max(3, Math.min(W, H) * 0.015);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = j * W + i;
    const wobble = 1 + 0.03 * noise(i / W, j / H);
    const x = ((i + 0.5) / W) * 2 - 1, y = ((j + 0.5) / H) * 2 - 1;
    let w;
    if (row.fade && disc) {
      // The source frame cuts the ends of this galaxy's disc: thin it out along its own ellipse, ending inside the
      // frame, so that no arc of the frame shows. Companions listed in fade.keep stay.
      w = 1 - smooth(0.5, 1, disc(i, j) * wobble);
      for (const keep of companions) w = Math.max(w, 1 - smooth(0.6, 1, keep(i, j) * wobble));
      w *= 1 - smooth(0.9, 1, Math.pow(x ** 6 + y ** 6, 1 / 6));
    } else if ((row.crop === "ellipse" || row.crop === "circle") && radius) {
      w = 1 - smooth(0.65, 1, (radius(i, j) / (row.k || 1)) * wobble);
      w *= 1 - smooth(0.86, 1, Math.pow(x ** 4 + y ** 4, 0.25) * wobble); // and never cut by the frame
    } else if (row.feather === "inscribed") {
      w = 1 - smooth(0.65, 1, Math.hypot(x, y) * wobble);
    } else if (cover) {
      w = cover(p);
    } else if (nebula) {
      w = nebula(i, j);
    } else if (round) {
      w = 1 - smooth(0.72, 1, round(x, y));
      if (row.kind === "planetary" && radius) w *= 1 - smooth(1.7, 3, radius(i, j) * wobble);
    } else if (darkRadius) {
      w = 1 - smooth(0.45, 1, darkRadius(x, y));
    } else {
      w = 1 - smooth(0.76, 1, Math.pow(x ** 4 + y ** 4, 0.25) * wobble);
    }
    w *= smooth(1, margin, Math.min(i, j, W - 1 - i, H - 1 - j));
    let r = data[p * 3] / 255, g = data[p * 3 + 1] / 255, b = data[p * 3 + 2] / 255, a = 1;
    if (row.kind !== "dark") {
      r = Math.max(0, r - bg[0]) / (1 - bg[0]); g = Math.max(0, g - bg[1]) / (1 - bg[1]); b = Math.max(0, b - bg[2]) / (1 - bg[2]);
      a = Math.min(1, 1.25 * Math.max(r, g, b));
      if (a > 0) { r = Math.min(1, r / a); g = Math.min(1, g / a); b = Math.min(1, b / a); }
    }
    rgba[p * 4] = Math.round(r * 255); rgba[p * 4 + 1] = Math.round(g * 255); rgba[p * 4 + 2] = Math.round(b * 255);
    const alpha = Math.round(a * w * 255);
    rgba[p * 4 + 3] = alpha < 4 ? 0 : alpha; // invisible speckle of the removed sky only costs bytes
  }

  // Turn north up, then trim to what is visible.
  const cw = -at.theta / DEG;
  const turned = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
    .rotate(Math.abs(cw) < 0.02 ? 0 : cw, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true });
  const TW = turned.info.width, TH = turned.info.height;
  let x0 = TW, y0 = TH, x1 = 0, y1 = 0;
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) {
    if (turned.data[(j * TW + i) * 4 + 3] > 2) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  }
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(TW - 1, x1 + 2); y1 = Math.min(TH - 1, y1 + 2);
  const CW = x1 - x0 + 1, CH = y1 - y0 + 1;
  const crop = await sharp(turned.data, { raw: { width: TW, height: TH, channels: 4 } }).extract({ left: x0, top: y0, width: CW, height: CH }).raw().toBuffer();

  // Encode the three sizes within their budgets and verify that the outer pixel ring is fully transparent.
  const item = { id: row.id, ra: null, dec: null, w: 0, h: 0, fw: null, fh: null, heroRot: row.heroRot || 0, band: row.band, sky, depth: row.depth,
    morph: m ? { maj: m.maj, min: m.min, pa: m.pa, type: m.type } : null, credit: row.credit, lic: row.lic, page: row.page, kb: {} };
  if (row.fade) item.companions = row.fade.keep; // [ra, dec, radius arcmin] of neighbours in the same picture
  const long = Math.max(CW, CH), quality = {}, shrunk = {}, files = [];
  for (const [name, size] of Object.entries(SIZES)) {
    // Star fields and survey noise can exceed the budget. A slightly smaller picture looks far better than a low
    // quality one (coarse alpha shows as rings and blotches), so shrink before lowering the quality further.
    let w, h, q, out, shrink;
    search: for (shrink of [1, 0.88, 0.78, 0.68, 0.6, 0.52, 0.45, 0.4]) {
      const k = Math.min(1, (size.px * shrink) / long);
      w = Math.max(1, Math.round(CW * k)); h = Math.max(1, Math.round(CH * k));
      const small = await sharp(crop, { raw: { width: CW, height: CH, channels: 4 } }).resize(w, h, { fit: "fill" }).raw().toBuffer();
      if (row.kind !== "dark") await smoothAlpha(small, w, h);
      for (let i = 0; i < w; i++) small[i * 4 + 3] = small[((h - 1) * w + i) * 4 + 3] = 0;
      for (let j = 0; j < h; j++) small[j * w * 4 + 3] = small[(j * w + w - 1) * 4 + 3] = 0;
      for (q of [size.q, size.q - 8, size.q - 16]) {
        out = await sharp(small, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: q, alphaQuality: 100, effort: 4 }).toBuffer();
        if (out.length <= size.cap) break search;
      }
    }
    if (out.length > size.cap) throw new Error(`${row.id}-${name}: ${out.length} bytes, over the ${size.cap} byte cap`);
    const check = await sharp(out).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if ((i === 0 || j === 0 || i === w - 1 || j === h - 1) && check.data[(j * w + i) * 4 + 3] !== 0) throw new Error(`${row.id}-${name}: opaque edge pixel at ${i},${j}`);
    }
    shrunk[name] = shrink;
    files.push([path.join(OUT, `${row.id}-${name}.webp`), out]); // written only once all three sizes fit
    item.kb[name] = +(out.length / 1024).toFixed(1);
    quality[name] = q;
    if (name === "l") { item.w = w; item.h = h; }
  }

  for (const [file, bytes] of files) writeFileSync(file, bytes);

  // Where the picture is on the sky (its own centre, not the object's).
  if (scale) {
    item.fw = +((CW * scale) / 60).toFixed(3);
    item.fh = +((CH * scale) / 60).toFixed(3);
    const dx = (x0 + CW / 2 - TW / 2) * scale, dy = -(y0 + CH / 2 - TH / 2) * scale; // +x of a north-up picture is west
    const [ra, dec] = unproject([at.centre[0] + dx, at.centre[1] + dy], at.ra0, at.dec0);
    item.ra = +ra.toFixed(5);
    item.dec = +dec.toFixed(5);
  }

  const ptsFile = path.join(OUT, `${row.id}.pts.bin`);
  if (row.depth === "flat") rmSync(ptsFile, { force: true });
  else {
    writeFileSync(ptsFile, await samplePoints(row.id, crop, CW, CH));
    item.pts = true;
  }
  return { item, info: { cw, scale: at.scale, reg: at.reg, bg, quality, shrunk, src: `${meta.width}x${meta.height}` } };
}

/* SAMPLES points drawn in proportion to the light (luminance x alpha), foreground stars left out. Each: int16 u (right =
   west), int16 v (up = north), both -32767..32767 across the picture, then uint8 r, g, b, size. */
async function samplePoints(id, crop, CW, CH) {
  const k = Math.min(1, 1024 / Math.max(CW, CH));
  const w = Math.round(CW * k), h = Math.round(CH * k);
  const img = await sharp(crop, { raw: { width: CW, height: CH, channels: 4 } }).resize(w, h, { fit: "fill" }).raw().toBuffer();
  const lum = Buffer.alloc(w * h);
  for (let i = 0; i < w * h; i++) lum[i] = Math.round(((0.3 * img[i * 4] + 0.59 * img[i * 4 + 1] + 0.11 * img[i * 4 + 2]) * img[i * 4 + 3]) / 255);
  const med = await sharp(lum, { raw: { width: w, height: h, channels: 1 } }).median(9).extractChannel(0).raw().toBuffer();
  const star = new Uint8Array(w * h);
  for (let j = 2; j < h - 2; j++) for (let i = 2; i < w - 2; i++) {
    const v = lum[j * w + i];
    if (v < 60 || v < med[j * w + i] * 2 + 35) continue;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const x = i + dx, y = j + dy;
      if (x >= 0 && y >= 0 && x < w && y < h) star[y * w + x] = 1;
    }
  }
  const cum = new Float64Array(w * h);
  let total = 0;
  for (let i = 0; i < w * h; i++) { total += star[i] ? 0 : lum[i]; cum[i] = total; }
  const R = rng(id), out = Buffer.alloc(SAMPLES * 8);
  for (let s = 0; s < SAMPLES; s++) {
    const t = R() * total;
    let lo = 0, hi = w * h - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] > t) hi = mid; else lo = mid + 1; }
    const u = (((lo % w) + R()) / w) * 2 - 1, v = 1 - ((Math.floor(lo / w) + R()) / h) * 2;
    out.writeInt16LE(Math.round(u * 32767), s * 8);
    out.writeInt16LE(Math.round(v * 32767), s * 8 + 2);
    out[s * 8 + 4] = img[lo * 4]; out[s * 8 + 5] = img[lo * 4 + 1]; out[s * 8 + 6] = img[lo * 4 + 2];
    out[s * 8 + 7] = Math.max(1, lum[lo]);
  }
  return out;
}

function writeManifest(items) {
  const js = `/* GENERATED by tools/build-dso-photos.mjs from tools/dso-photos.source.json - do not edit.
   Real telescope photographs, north up and east left. ra/dec (J2000, degrees) and fw x fh (arcmin) describe the
   PICTURE; heroRot is the clockwise turn (degrees) to the photographer's framing. pts.bin: 8 bytes per sample,
   int16 u (right = west), int16 v (up = north), uint8 r, g, b, size. Credits: assets/dso/CREDITS.md.
   Pure: module.exports under node, window.SkyDsoPhotos in the browser. */
(function (global) {
  "use strict";
  const items = [
${items.map((i) => "    " + JSON.stringify(i)).join(",\n")}
  ];
  const aliases = ${JSON.stringify(SRC.aliases)};
  const key = (s) => String(s == null ? "" : s).replace(/\\s+/g, "").toUpperCase();
  const byKey = new Map();
  for (const i of items) byKey.set(key(i.id), i);
  for (const from of Object.keys(aliases)) {
    const hit = byKey.get(key(aliases[from]));
    if (hit) byKey.set(key(from), hit);
  }
  const get = (id) => byKey.get(key(id)) || null;
  // url(id, "s" | "m" | "l" | "pts")
  const url = (id, size) => {
    const i = get(id);
    if (!i || (size === "pts" && !i.pts)) return null;
    return "./assets/dso/" + i.id + (size === "pts" ? ".pts.bin" : "-" + size + ".webp");
  };
  const api = { v: 1, items, aliases, get, url };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyDsoPhotos = api;
})(typeof window !== "undefined" ? window : globalThis);
`;
  writeFileSync(MANIFEST, js);
  const md = `# Deep-sky photographs

Generated by tools/build-dso-photos.mjs. Every picture was modified from the original: turned north up, resized,
sky background removed and edges feathered. CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
CC0: https://creativecommons.org/publicdomain/zero/1.0/

| Object | Credit | Licence | Source |
|---|---|---|---|
${items.map((i) => `| ${i.id} | ${i.credit.replace(/\|/g, "\\|")} | ${i.lic} | ${i.page} |`).join("\n")}
`;
  writeFileSync(path.join(OUT, "CREDITS.md"), md);
}

// Contact sheets of the -m files, at most 20 each, on black, over the app's Milky Way texture and on a bright grey.
async function sheets(items, name, background) {
  const S = 512, cols = 5;
  for (let page = 0; page * 20 < items.length; page++) {
    const part = items.slice(page * 20, page * 20 + 20), rows = Math.ceil(part.length / cols), layers = [];
    for (const [i, it] of part.entries()) {
      const buf = await sharp(path.join(OUT, `${it.id}-m.webp`)).toBuffer();
      const info = await sharp(buf).metadata();
      const left = (i % cols) * S, top = Math.floor(i / cols) * S;
      layers.push({ input: buf, left: left + Math.floor((S - info.width) / 2), top: top + Math.floor((S - info.height) / 2) });
      layers.push({ input: Buffer.from(`<svg width="220" height="26"><text x="6" y="19" fill="#0f0" font-size="18">${it.id}${it.sky ? "" : " (no sky)"}</text></svg>`), left, top });
    }
    const base = background.startsWith("#")
      ? await sharp({ create: { width: cols * S, height: rows * S, channels: 3, background } }).png().toBuffer()
      : await sharp(background).extract({ left: 700, top: 300, width: 600, height: 450 }).resize(cols * S, rows * S, { fit: "cover" }).png().toBuffer();
    await sharp(base).composite(layers).jpeg({ quality: 88 }).toFile(path.join(SHEET, `${name}-${page + 1}.jpg`));
  }
}

mkdirSync(OUT, { recursive: true });
mkdirSync(CACHE, { recursive: true });
const previous = existsSync(MANIFEST) ? require(MANIFEST).items : [];
const done = new Map(previous.map((i) => [i.id, i]));
const failed = [];
for (const row of SRC.images) {
  if (ONLY && !ONLY.includes(row.id)) continue;
  try {
    const { item, info } = await bake(row);
    done.set(row.id, item);
    writeManifest(SRC.images.map((r) => done.get(r.id)).filter(Boolean));
    const reg = info.reg ? ` reg n=${info.reg.n} rms=${info.reg.rms.toFixed(2)}" max=${info.reg.max.toFixed(2)}" (tol ${info.reg.tol}")` : "";
    console.log(`${row.id}: src ${info.src} -> ${item.w}x${item.h}, turn cw ${info.cw.toFixed(2)}, ${info.scale ? info.scale.toFixed(4) + '"/px' : "no WCS"},` +
      ` field ${item.fw}x${item.fh}', centre ${item.ra},${item.dec}, sky ${item.sky}, bg ${info.bg.map((v) => Math.round(v * 255))},` +
      ` KB ${item.kb.s}/${item.kb.m}/${item.kb.l} q ${info.quality.s}/${info.quality.m}/${info.quality.l} shrink ${info.shrunk.s}/${info.shrunk.m}/${info.shrunk.l}${reg}`);
  } catch (e) {
    failed.push(`${row.id}: ${e.message}`);
    console.error("FAILED " + failed[failed.length - 1]);
  }
}
const items = SRC.images.map((r) => done.get(r.id)).filter(Boolean);
writeManifest(items);
for (const size of ["s", "m", "l"]) {
  const total = items.reduce((s, i) => s + i.kb[size] * 1024, 0);
  console.log(`total -${size}: ${(total / 1e6).toFixed(2)} MB (cap ${(TOTAL_CAP[size] / 1e6).toFixed(1)})`);
  if (total > TOTAL_CAP[size]) failed.push(`total -${size} over budget`);
}
const pts = items.filter((i) => i.pts).length * SAMPLES * 8;
console.log(`total pts: ${(pts / 1e6).toFixed(2)} MB (cap ${(TOTAL_CAP.pts / 1e6).toFixed(1)})`);
if (pts > TOTAL_CAP.pts) failed.push("total pts over budget");
if (SHEET) {
  mkdirSync(SHEET, { recursive: true });
  await sheets(items, "dso-black", "#000000");
  await sheets(items, "dso-milkyway", path.join(ROOT, "assets", "nasa_milkyway_2k.webp"));
  await sheets(items, "dso-bright", "#6a6f7a");
}
if (failed.length) { console.error("FAILURES:\n" + failed.join("\n")); process.exit(1); }
