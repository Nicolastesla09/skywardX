// SKY-125: deep-sky photo source table, generated manifest and baked files.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const P = require("../assets/dso/manifest.js");
const SRC = JSON.parse(readFileSync("tools/dso-photos.source.json", "utf8"));
const GALAXIES = ["M31", "M33", "M51", "M81", "M82", "M87", "M101", "M104", "LMC"];
const FORBIDDEN = /\bDSS|noirlab\.edu|eso1518e|eso1237c|eso1248e|eso0907b|eso0925b|eso1113a|eso2215c|eso1834b|PIA13240|PIA13845|PIA16606|ls-dr/i;
const HOSTS = ["cdn.eso.org", "cdn.esawebb.org", "assets.science.nasa.gov", "science.nasa.gov", "images-assets.nasa.gov", "www.legacysurvey.org", "upload.wikimedia.org"];
const LICENCES = ["CC BY 4.0", "CC0", "PD-NASA"];
const CAP = { s: 10 * 1024, m: 70 * 1024, l: 220 * 1024 };
const TOTAL_CAP = { s: 0.7 * 1048576, m: 4.2 * 1048576, l: 14 * 1048576, pts: 2.8 * 1048576 };

// Width and height from a WebP header (VP8, VP8L or VP8X).
function webpSize(file) {
  const b = readFileSync(file);
  assert.equal(b.toString("ascii", 8, 12), "WEBP");
  const four = b.toString("ascii", 12, 16);
  if (four === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (four === "VP8L") { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

// Position angle (north through east) and axis ratio of the sampled light; u is west, v is north.
function ptsShape(item) {
  const b = readFileSync(`assets/dso/${item.id}.pts.bin`);
  const n = b.length / 8;
  let mx = 0, my = 0, see = 0, snn = 0, sen = 0;
  const at = (i) => [-(b.readInt16LE(i * 8) / 32767) * (item.fw / 2), (b.readInt16LE(i * 8 + 2) / 32767) * (item.fh / 2)];
  for (let i = 0; i < n; i++) { const [e, v] = at(i); mx += e / n; my += v / n; }
  for (let i = 0; i < n; i++) { const [e, v] = at(i); see += (e - mx) ** 2; snn += (v - my) ** 2; sen += (e - mx) * (v - my); }
  return ((0.5 * Math.atan2(2 * sen, snn - see) * 180) / Math.PI + 180) % 180;
}

test("source table: all rows of tables 1a and 1b, official hosts only", () => {
  assert.equal(SRC.images.length, 71);
  const ids = new Set(SRC.images.map((r) => r.id));
  assert.equal(ids.size, 71);
  for (const r of SRC.images) {
    assert.ok(HOSTS.includes(new URL(r.url).host), r.url);
    assert.equal(new URL(r.page).protocol, "https:");
    assert.ok(r.credit && r.credit.length >= 3, r.id);
    assert.ok(LICENCES.includes(r.lic), r.id);
    if (new URL(r.url).host === "upload.wikimedia.org") assert.ok(r.page.startsWith("https://commons.wikimedia.org/wiki/File:"), r.id);
    assert.ok(!FORBIDDEN.test(r.url + " " + r.page + " " + r.credit), r.id);
    assert.ok(["disc", "ellipsoid", "shell", "relief", "ball", "flat"].includes(r.depth), r.id);
    if (r.sky) assert.ok(r.sdss || (r.center && r.field && Number.isFinite(r.north)) || (r.register && r.register.length >= 3) || r.id === "C34", r.id);
  }
  for (const [from, to] of Object.entries(SRC.aliases)) assert.ok(ids.has(to), from);
  assert.ok(SRC.fromStars.includes("NGC869"));
});

test("manifest: the nine named galaxies are baked, with credit, licence and source page", () => {
  for (const id of GALAXIES) assert.ok(P.items.some((i) => i.id === id), id);
  for (const item of P.items) {
    const row = SRC.images.find((r) => r.id === item.id);
    assert.ok(row, item.id);
    assert.equal(item.credit, row.credit);
    assert.equal(item.lic, row.lic);
    assert.equal(item.page, row.page);
    assert.ok(item.page.startsWith("https://"));
    assert.ok(["vis", "nir", "ir", "uv"].includes(item.band));
    assert.ok(!FORBIDDEN.test(JSON.stringify(item)), item.id);
  }
  assert.ok(!FORBIDDEN.test(readFileSync("assets/dso/CREDITS.md", "utf8")));
});

test("manifest: files exist, stay under budget and match the recorded size", () => {
  for (const item of P.items) {
    for (const size of ["s", "m", "l"]) {
      const f = `assets/dso/${item.id}-${size}.webp`;
      assert.ok(existsSync(f), f);
      assert.ok(statSync(f).size <= CAP[size], `${f} ${statSync(f).size}`);
    }
    assert.deepEqual(webpSize(`assets/dso/${item.id}-l.webp`), [item.w, item.h], item.id);
    const pts = `assets/dso/${item.id}.pts.bin`;
    if (item.depth === "flat") assert.ok(!existsSync(pts), pts);
    else assert.equal(statSync(pts).size, 6000 * 8, pts);
  }
  const known = new Set(P.items.map((i) => i.id));
  for (const f of readdirSync("assets/dso")) {
    const m = f.match(/^(.+?)(-[sml]\.webp|\.pts\.bin)$/);
    if (m) assert.ok(known.has(m[1]), `orphan ${f}`);
  }
});

test("manifest: the whole folder stays under the total budgets", () => {
  const total = { s: 0, m: 0, l: 0, pts: 0 };
  for (const item of P.items) {
    for (const size of ["s", "m", "l"]) total[size] += statSync(`assets/dso/${item.id}-${size}.webp`).size;
    if (item.pts) total.pts += statSync(`assets/dso/${item.id}.pts.bin`).size;
  }
  for (const k of Object.keys(total)) assert.ok(total[k] <= TOTAL_CAP[k], `${k} ${total[k]}`);
});

test("M31 is the whole galaxy in visible light, with M32 and M110", () => {
  const m31 = P.get("M31");
  assert.equal(m31.band, "vis");
  assert.ok(m31.sky);
  // the disc fades along its own ellipse before the source frame cuts it, so the picture ends short of the 177 arcmin axis
  assert.ok(m31.fw > 80 && m31.fh > 105, `${m31.fw}x${m31.fh}`);
  for (const [name, ra, dec] of [["M32", 10.6743, 40.8652], ["M110", 10.0919, 41.6853]]) {
    const dx = (ra - m31.ra) * Math.cos((dec * Math.PI) / 180) * 60, dy = (dec - m31.dec) * 60;
    assert.ok(Math.abs(dx) < m31.fw / 2 - 3 && Math.abs(dy) < m31.fh / 2 - 3, `${name} outside the picture`);
  }
});

test("famous objects are visible-light pictures placed on the sky by their stars", () => {
  for (const id of ["M31", "M45", "NGC7000", "NGC2237", "M27", "M13", "M97", "M44", "NGC869"]) {
    const item = P.get(id);
    assert.ok(item && item.sky && item.band === "vis", id);
    assert.ok(SRC.images.find((r) => r.id === id).register.length >= 3, id);
  }
  assert.equal(P.get("NGC 884").id, "NGC869");
});

test("opaque dark patches are card pictures only", () => {
  for (const id of ["B68", "B59", "C99", "DARKWOLF"]) assert.equal(P.get(id).sky, false, id);
});

test("manifest: sky placement is consistent with the picture", () => {
  for (const item of P.items) {
    if (!item.sky) continue;
    assert.ok(item.ra >= 0 && item.ra < 360 && Math.abs(item.dec) <= 90, item.id);
    assert.ok(Math.abs(item.fw / item.fh / (item.w / item.h) - 1) <= 0.02, item.id);
    const row = SRC.images.find((r) => r.id === item.id);
    if (!item.morph || !row.object) continue; // no catalogue entry to compare with
    // A nebula or open-cluster picture can be no wider than its source frame (M44: 61' of a 181' cluster).
    const reach = (row.kind === "frame" || row.kind === "cluster") && row.field ? Math.min(item.morph.maj, Math.max(...row.field)) : item.morph.maj;
    assert.ok(Math.max(item.fw, item.fh) >= 0.6 * reach, `${item.id} field ${item.fw}x${item.fh} want ${reach}`);
    const dra = (item.ra - row.object[0]) * Math.cos((item.dec * Math.PI) / 180);
    // For a nebula the catalogue point may sit in the faded margin of the source frame (NGC 2264: S Mon, at its top).
    const [bw, bh] = row.kind === "frame" && row.field ? [Math.max(item.fw, row.field[0]), Math.max(item.fh, row.field[1])] : [item.fw, item.fh];
    assert.ok(Math.abs(dra) * 60 < bw / 2 && Math.abs(item.dec - row.object[1]) * 60 < bh / 2, `${item.id} object outside picture`);
  }
});

test("north is up: the long axis of the sampled light matches the catalogue PA", () => {
  for (const [id, pa, tol] of [["M31", 35, 8], ["M33", 23, 12], ["M81", 157, 12], ["M82", 65, 12]]) {
    const item = P.get(id);
    const got = ptsShape(item);
    assert.ok(Math.abs(((got - pa + 270) % 180) - 90) <= tol, `${id} PA ${got.toFixed(1)} want ${pa}`);
  }
});

test("manifest API: aliases, spacing and URLs", () => {
  assert.equal(P.get("NGC 224").id, "M31");
  assert.equal(P.get("m82").id, "M82");
  assert.equal(P.get("ESO 056-115").id, "LMC");
  assert.equal(P.get("nothing"), null);
  assert.equal(P.url("NGC 3034", "m"), "./assets/dso/M82-m.webp");
  assert.equal(P.url("M82", "pts"), "./assets/dso/M82.pts.bin");
  assert.equal(P.url("nothing", "m"), null);
});
