// SKY-275: Build crisp transparent real-galaxy sprites in assets/galaxies/
// from official CC BY 4.0 ESA/Hubble/ESO reference images & existing assets/dso/.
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

async function processSprite(opts) {
  const dataUrl = await page.evaluate(async ({ url, opts }) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });

    const S = opts.size || 512;
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const ctx = c.getContext("2d");

    if (opts.mode === "m33-dso") {
      // Existing assets/dso/M33-l.webp: real RGBA alpha (white canvas matte -> dark sky clean!)
      const side = Math.max(img.width, img.height);
      const scale = (S * 0.94) / side;
      ctx.drawImage(img, (S - img.width * scale) / 2, (S - img.height * scale) / 2, img.width * scale, img.height * scale);
      const id = ctx.getImageData(0, 0, S, S), d = id.data;
      // Convert white-keyed matte / brighten colors slightly for additive dark-sky display
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3] / 255;
        let r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
        if (a < 0.01) continue;
        // Softly boost star-forming pink/blue knots and suppress pale gray haze edge
        const x = (i / 4) % S, y = Math.floor((i / 4) / S);
        const nx = (x / S - 0.5) / 0.44, ny = (y / S - 0.5) / 0.47;
        const win = Math.pow(Math.max(0, Math.min(1, (1 - Math.hypot(nx, ny)) / 0.28)), 1.4);
        const fadeA = Math.pow(Math.max(0, (a - 0.08) / 0.92), 1.35) * win;
        r = Math.pow(r, 0.85) * fadeA;
        g = Math.pow(g, 0.85) * fadeA;
        b = Math.pow(b, 0.85) * fadeA;
        d[i] = Math.min(255, Math.round(r * 255));
        d[i + 1] = Math.min(255, Math.round(g * 255));
        d[i + 2] = Math.min(255, Math.round(b * 255));
        d[i + 3] = Math.min(255, Math.round(fadeA * 255));
      }
      ctx.putImageData(id, 0, 0);
      return c.toDataURL("image/webp", 0.90);
    }

    if (opts.mode === "deproj-m31") {
      // Rotate M31 horizontally & save RGB disk map (1024x1024) for Part B real star/dust sampling
      ctx.fillStyle = "#020306";
      ctx.fillRect(0, 0, S, S);
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.rotate((-52 * Math.PI) / 180);
      const scale = (S * 0.98) / Math.max(img.width, img.height);
      ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
      ctx.restore();
      return c.toDataURL("image/webp", 0.90);
    }

    // Standard dark-sky extraction for real ESA/Hubble/ESO JPEG
    ctx.fillStyle = "rgb(3,4,8)";
    ctx.fillRect(0, 0, S, S);
    const sx = opts.cx != null ? Math.max(0, opts.cx * img.width - opts.half * Math.min(img.width, img.height)) : 0;
    const sy = opts.cy != null ? Math.max(0, opts.cy * img.height - opts.half * Math.min(img.width, img.height)) : 0;
    const sw = opts.half != null ? Math.min(img.width - sx, 2 * opts.half * Math.min(img.width, img.height)) : img.width;
    const sh = opts.half != null ? Math.min(img.height - sy, 2 * opts.half * Math.min(img.width, img.height)) : img.height;
    const side = Math.max(sw, sh);
    const scale = S / side;
    ctx.drawImage(img, sx, sy, sw, sh, (S - sw * scale) / 2, (S - sh * scale) / 2, sw * scale, sh * scale);

    const id = ctx.getImageData(0, 0, S, S), d = id.data;
    // Estimate dark-sky floor from low luminance percentile (subsampled)
    const rs = [], gs = [], bs = [];
    for (let i = 0; i < d.length; i += 4 * 17) { rs.push(d[i]); gs.push(d[i + 1]); bs.push(d[i + 2]); }
    rs.sort((a, b) => a - b); gs.sort((a, b) => a - b); bs.sort((a, b) => a - b);
    const p = opts.bgPct ?? 0.22;
    const bgr = rs[Math.floor(rs.length * p)] / 255;
    const bgg = gs[Math.floor(gs.length * p)] / 255;
    const bgb = bs[Math.floor(bs.length * p)] / 255;

    // Build a gentle local luminance reference (5x5 box) to damp bright isolated foreground stars
    const lum = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      const r = Math.max(0, d[i * 4] / 255 - bgr);
      const g = Math.max(0, d[i * 4 + 1] / 255 - bgg);
      const b = Math.max(0, d[i * 4 + 2] / 255 - bgb);
      lum[i] = Math.max(r, g, b);
    }

    const ang = ((opts.angleDeg || 0) * Math.PI) / 180, ca = Math.cos(ang), sa = Math.sin(ang);
    const rxE = opts.rx || 0.45, ryE = opts.ry || 0.45, soft = opts.soft || 0.34;
    const lo = opts.lo ?? 0.05, hi = opts.hi ?? 0.56, gam = opts.gamma ?? 0.90;

    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = y * S + x, o = i * 4;
        const dx = x / S - 0.5, dy = y / S - 0.5;
        const ux = dx * ca + dy * sa, uy = -dx * sa + dy * ca;
        const er = Math.hypot(ux / rxE, uy / ryE);
        const win = Math.pow(Math.max(0, Math.min(1, (1 - er) / soft)), 1.55);

        let r = Math.max(0, d[o] / 255 - bgr * 0.95);
        let g = Math.max(0, d[o + 1] / 255 - bgg * 0.95);
        let b = Math.max(0, d[o + 2] / 255 - bgb * 0.95);
        const l = Math.max(r, g, b);

        // Quick 3x3 neighbor average (suppresses isolated foreground star spikes)
        if (opts.dampStars && x > 1 && x < S - 2 && y > 1 && y < S - 2 && l > 0.25) {
          const nb = (lum[i - 2] + lum[i + 2] + lum[i - 2 * S] + lum[i + 2 * S]) * 0.25;
          if (l > nb + 0.16) {
            const k = Math.max(0.28, (nb + 0.10) / l);
            r *= k; g *= k; b *= k;
          }
        }
        const a = Math.pow(Math.max(0, Math.min(1, (l - lo) / (hi - lo))), gam) * win;
        // Rich color lift while preserving golden core + blue arms + dust lanes
        const lift = opts.lift ?? 1.25;
        r = Math.pow(Math.min(1, r * lift), opts.cGam ?? 0.88) * win;
        g = Math.pow(Math.min(1, g * lift), opts.cGam ?? 0.88) * win;
        b = Math.pow(Math.min(1, b * lift), opts.cGam ?? 0.88) * win;
        d[o] = Math.round(r * 255);
        d[o + 1] = Math.round(g * 255);
        d[o + 2] = Math.round(b * 255);
        d[o + 3] = Math.round(a * 255);
      }
    }
    ctx.putImageData(id, 0, 0);
    return c.toDataURL("image/webp", 0.90);
  }, { url: BASE + opts.src, opts });

  const buf = Buffer.from(dataUrl.split(",")[1], "base64");
  const outPath = path.join(OUT, opts.out);
  fs.writeFileSync(outPath, buf);
  console.log(`OK ${opts.out} (${buf.length} bytes)`);
}

await processSprite({
  src: "/docs/reference/galaxy/ref3-m31-noao.jpg",
  out: "m31-real.webp",
  size: 512, bgPct: 0.20, lo: 0.04, hi: 0.45, gamma: 0.82, cGam: 0.82, lift: 1.35,
  rx: 0.28, ry: 0.50, angleDeg: -37, soft: 0.34, dampStars: true,
});
await processSprite({
  src: "/assets/dso/M33-l.webp",
  out: "m33-real.webp",
  size: 512, mode: "m33-dso",
});
await processSprite({
  src: "/docs/reference/galaxy/ref-lmc-heic0411d.jpg",
  out: "lmc-real.webp",
  size: 512, cx: 0.53, cy: 0.50, half: 0.42, bgPct: 0.32, lo: 0.09, hi: 0.58, gamma: 0.88, cGam: 0.84, lift: 1.45,
  rx: 0.46, ry: 0.43, angleDeg: 15, soft: 0.38, dampStars: true,
});
await processSprite({
  src: "/docs/reference/galaxy/ref-smc-heic0603d.jpg",
  out: "smc-real.webp",
  size: 512, cx: 0.44, cy: 0.45, half: 0.40, bgPct: 0.28, lo: 0.09, hi: 0.58, gamma: 0.90, cGam: 0.84, lift: 1.45,
  rx: 0.36, ry: 0.45, angleDeg: -26, soft: 0.36, dampStars: true,
});
await processSprite({
  src: "/docs/reference/galaxy/ref3-m31-noao.jpg",
  out: "m31-disk-ref.webp",
  size: 1024, mode: "deproj-m31",
});

await br.close();
srv.close();
