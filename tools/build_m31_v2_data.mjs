// SKY-275 Part B: Sample 140,000 real-image-driven M31 stars & dust optical depth map
// directly from official CC BY 4.0 ESA/Hubble release heic0512d (ref3-m31-noao.jpg).
// Output:
//   assets/galaxies/m31-v2.bin   (10 bytes/star: int16 x,y,z + uint8 r,g,b,lum)
//   assets/galaxies/m31-deproj.webp (1024x1024 face-on color/glow reference)
//   assets/galaxies/m31-dust.webp   (512x512 real dust lane optical depth map)
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const req = createRequire("d:/2. Work/2. Project/270101-Skyward/skyward/skywardX-sky-253-254/package.json");
const { chromium } = req("playwright");

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "assets/galaxies");
fs.mkdirSync(OUT, { recursive: true });

const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent((q.url || "/").split("?")[0]);
  if (u === "/") { s.writeHead(200, { "Content-Type": "text/html" }); s.end("<!doctype html><html></html>"); return; }
  const fp = path.join(ROOT, u);
  if (!fs.existsSync(fp)) { s.writeHead(404); s.end("nf"); return; }
  s.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(s);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${srv.address().port}`;

const br = await chromium.launch({ headless: true });
const page = await br.newPage();
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });

const res = await page.evaluate(async (url) => {
  const img = new Image();
  await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = url; });

  // 1) Align M31 major axis horizontal (rotate ~-53 deg) and deproject minor axis gently
  const S = 1024;
  const c = document.createElement("canvas");
  c.width = S; c.height = S;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate((-53.5 * Math.PI) / 180);
  const sc = (S * 0.96) / img.height;
  ctx.drawImage(img, (-img.width * sc) / 2, (-img.height * sc) / 2, img.width * sc, img.height * sc);
  ctx.restore();

  // Extract aligned image pixels (kept at real 77° inclination for Ref 3, plus face-on deprojection!)
  const idA = ctx.getImageData(0, 0, S, S), dA = idA.data;

  // Estimate dark sky background from corners
  let bgr = 0, bgg = 0, bgb = 0, cnt = 0;
  for (let y = 0; y < 80; y++) {
    for (let x = 0; x < 80; x++) {
      const i = (y * S + x) * 4;
      bgr += dA[i]; bgg += dA[i + 1]; bgb += dA[i + 2]; cnt++;
    }
  }
  bgr /= cnt; bgg /= cnt; bgb /= cnt;

  // Build face-on deprojected canvas (stretch minor axis 3.4x smoothly to mimic cos(77°))
  const cD = document.createElement("canvas");
  cD.width = S; cD.height = S;
  const ctxD = cD.getContext("2d");
  ctxD.fillStyle = "#000";
  ctxD.fillRect(0, 0, S, S);
  ctxD.save();
  ctxD.translate(S / 2, S / 2);
  ctxD.scale(1.0, 2.85);
  ctxD.translate(-S / 2, -S / 2);
  ctxD.drawImage(c, 0, 0);
  ctxD.restore();
  const idD = ctxD.getImageData(0, 0, S, S), dD = idD.data;

  // Softly remove bright foreground stars & apply radial vignette to deprojected disk
  const lumD = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const p = y * S + x, o = p * 4;
      const dx = (x / S - 0.5) * 2.0, dy = (y / S - 0.5) * 2.0;
      const r = Math.hypot(dx, dy);
      const win = Math.pow(Math.max(0, Math.min(1, (0.98 - r) / 0.24)), 1.5);
      let rC = Math.max(0, dD[o] - bgr) / 255;
      let gC = Math.max(0, dD[o + 1] - bgg) / 255;
      let bC = Math.max(0, dD[o + 2] - bgb) / 255;
      // Preserve rich amber core + blue outer arms (avoid washed pale purple)
      const coreW = Math.exp(-r * r * 14.0);
      rC = Math.min(1, rC * (1.18 + 0.16 * coreW));
      gC = Math.min(1, gC * (1.04 + 0.04 * coreW));
      bC = Math.min(1, bC * (1.08 - 0.22 * coreW));
      lumD[p] = (rC * 0.30 + gC * 0.55 + bC * 0.15) * win;
      dD[o] = Math.round(rC * win * 255);
      dD[o + 1] = Math.round(gC * win * 255);
      dD[o + 2] = Math.round(bC * win * 255);
      dD[o + 3] = 255;
    }
  }
  ctxD.putImageData(idD, 0, 0);
  const deprojUrl = cD.toDataURL("image/webp", 0.88);

  // 2) Compute real dust optical-depth map (512x512): local deficit where dark dust lanes cut bright disk
  const DS = 512;
  const cB = document.createElement("canvas");
  cB.width = DS; cB.height = DS;
  const ctxB = cB.getContext("2d");
  ctxB.filter = "blur(18px)";
  ctxB.drawImage(cD, 0, 0, DS, DS);
  const blurPx = ctxB.getImageData(0, 0, DS, DS).data;
  const cS = document.createElement("canvas");
  cS.width = DS; cS.height = DS;
  const ctxS = cS.getContext("2d");
  ctxS.drawImage(cD, 0, 0, DS, DS);
  const idDust = ctxS.getImageData(0, 0, DS, DS);
  const dDust = idDust.data;
  const dustArr = new Float32Array(DS * DS);
  for (let y = 0; y < DS; y++) {
    for (let x = 0; x < DS; x++) {
      const p = y * DS + x, o = p * 4;
      const dx = (x / DS - 0.5) * 2.0, dy = (y / DS - 0.5) * 2.0;
      const r = Math.hypot(dx, dy);
      const sharp = (dDust[o] * 0.3 + dDust[o + 1] * 0.55 + dDust[o + 2] * 0.15) / 255;
      const avg = (blurPx[o] * 0.3 + blurPx[o + 1] * 0.55 + blurPx[o + 2] * 0.15) / 255;
      // Redness (dust reddens light!) + local brightness dip inside luminous disk = real dust lane!
      const red = Math.max(0, dDust[o] - dDust[o + 2]) / 255;
      const deficit = Math.max(0, avg - sharp * 1.05);
      const ring = Math.exp(-Math.pow((r - 0.44) / 0.24, 2)) + 0.65 * Math.exp(-Math.pow((r - 0.25) / 0.12, 2));
      const dVal = Math.min(1, (deficit * 4.4 + red * 1.25 * ring) * Math.min(1, avg * 3.8));
      dustArr[p] = dVal;
      const v = Math.round(dVal * 255);
      dDust[o] = v; dDust[o + 1] = v; dDust[o + 2] = v; dDust[o + 3] = 255;
    }
  }
  ctxS.putImageData(idDust, 0, 0);
  const dustUrl = cS.toDataURL("image/webp", 0.88);

  // 3) Importance-sample 140,000 REAL 3D star positions & colors directly from deprojected M31!
  let seed = 275031;
  const rnd = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gs = () => {
    let u = 0; while (u < 1e-7) u = rnd();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(Math.PI * 2 * rnd());
  };

  // Build CDF over lumD^1.25 so stars clump strongly along real spiral arms, golden core & OB associations!
  const step = 2, G = S / step;
  const cdf = new Float64Array(G * G);
  let total = 0;
  for (let gy = 0; gy < G; gy++) {
    for (let gx = 0; gx < G; gx++) {
      const p = (gy * step) * S + (gx * step);
      const l = lumD[p];
      const w = l > 0.035 ? Math.pow(l, 1.32) : 0;
      total += w;
      cdf[gy * G + gx] = total;
    }
  }

  const N = 140000;
  // 10 bytes per star: int16 x, y, z (-32767..32767), uint8 r, g, b, lum
  const bytes = new Uint8Array(N * 10);
  const dv = new DataView(bytes.buffer);
  for (let i = 0; i < N; i++) {
    const t = rnd() * total;
    let lo = 0, hi = G * G - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < t) lo = m + 1; else hi = m; }
    const gx = (lo % G) + rnd(), gy = Math.floor(lo / G) + rnd();
    const px = Math.min(S - 1, Math.floor(gx * step));
    const py = Math.min(S - 1, Math.floor(gy * step));
    const u = (gx / G - 0.5) * 2.0, v = (gy / G - 0.5) * 2.0;
    const rad = Math.hypot(u, v);

    // Sample real color from ESA/Hubble M31 image
    const o = (py * S + px) * 4;
    let r = dD[o] / 255, g = dD[o + 1] / 255, b = dD[o + 2] / 255;

    // 3D height: plump warm spheroidal bulge near center, thin flared star disk outside!
    const bulgeProb = Math.exp(-rad * rad * 18.0);
    const isBulge = rnd() < bulgeProb * 0.85;
    const zSigma = isBulge ? (0.145 * Math.exp(-rad * 2.8)) : (0.018 + 0.028 * rad);
    const z = Math.max(-0.4, Math.min(0.4, gs() * zSigma));

    // Natural stellar population color diversity (orange K/M giants, white F/G, hot blue O/B!)
    const pop = rnd();
    if (isBulge || rad < 0.24) {
      // Bulge dominated by warm orange-gold K/M giants & creamy old stars
      if (pop < 0.55) { r = 1.0; g = 0.72 + rnd() * 0.16; b = 0.42 + rnd() * 0.18; }
      else if (pop < 0.90) { r = 1.0; g = 0.86 + rnd() * 0.10; b = 0.68 + rnd() * 0.16; }
      else { r = 1.0; g = 0.54 + rnd() * 0.15; b = 0.28 + rnd() * 0.14; }
    } else {
      // Mix real photo tint with crisp stellar blackbody variation so zoom-in shows real orange/white/blue stars!
      const mx = Math.max(r, g, b, 0.01);
      r /= mx; g /= mx; b /= mx;
      if (pop < 0.26) { // hot blue-white OB supergiants in spiral arms
        r = r * 0.4 + 0.36; g = g * 0.4 + 0.52; b = 1.0;
      } else if (pop < 0.44) { // warm orange-amber foreground/arm giants
        r = 1.0; g = 0.58 + rnd() * 0.18; b = 0.28 + rnd() * 0.18;
      } else if (pop < 0.50 && rad > 0.34) { // occasional pink-magenta H II knot star
        r = 1.0; g = 0.36 + rnd() * 0.20; b = 0.62 + rnd() * 0.22;
      } else {
        // Creamy real-photo-tinted star
        r = Math.min(1, r * 0.78 + 0.22);
        g = Math.min(1, g * 0.78 + 0.22);
        b = Math.min(1, b * 0.78 + 0.22);
      }
    }

    // Power-law luminosity: VERY many faint stars, very few luminous hero stars!
    const lum = Math.min(1, 0.05 + 0.95 * Math.pow(rnd(), isBulge ? 4.4 : 4.8));
    const ix = Math.round(Math.max(-1, Math.min(1, u)) * 32000);
    const iy = Math.round(Math.max(-1, Math.min(1, z)) * 32000);
    const iz = Math.round(Math.max(-1, Math.min(1, v)) * 32000);
    const off = i * 10;
    dv.setInt16(off, ix, true);
    dv.setInt16(off + 2, iy, true);
    dv.setInt16(off + 4, iz, true);
    bytes[off + 6] = Math.round(Math.max(0, Math.min(1, r)) * 255);
    bytes[off + 7] = Math.round(Math.max(0, Math.min(1, g)) * 255);
    bytes[off + 8] = Math.round(Math.max(0, Math.min(1, b)) * 255);
    bytes[off + 9] = Math.round(lum * 255);
  }

  // Convert binary safely to base64 in chunks
  let binStr = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binStr += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return { binB64: btoa(binStr), deprojUrl, dustUrl, n: N };
}, BASE + "/docs/reference/galaxy/ref3-m31-noao.jpg");

const binBuf = Buffer.from(res.binB64, "base64");
fs.writeFileSync(path.join(OUT, "m31-v2.bin"), binBuf);
fs.writeFileSync(path.join(OUT, "m31-deproj.webp"), Buffer.from(res.deprojUrl.split(",")[1], "base64"));
fs.writeFileSync(path.join(OUT, "m31-dust.webp"), Buffer.from(res.dustUrl.split(",")[1], "base64"));
console.log(`OK m31-v2.bin (${binBuf.length} B, ${res.n} stars), m31-deproj.webp, m31-dust.webp`);

await br.close();
srv.close();
