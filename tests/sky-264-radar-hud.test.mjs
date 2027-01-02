// SKY-264: Unit tests for Radar HUD metrics, human-readable formatting, and coords/Perseus cluster bug fix.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const RH = require("../assets/radar-hud.js");

test("SKY-264: resolveCoordsObjType & buildCoordsDestObj preserve Perseus galaxy cluster and never invent star/mag", () => {
  assert.equal(RH.resolveCoordsObjType({ kind: "cluster" }), "galaxy_cluster");
  assert.equal(RH.resolveCoordsObjType({ kind: "galaxy" }), "galaxy");
  assert.equal(RH.resolveCoordsObjType({ objType: "nebula" }), "nebula");
  assert.equal(RH.resolveCoordsObjType({ objType: "cluster" }), "cluster");
  assert.equal(RH.resolveCoordsObjType({ objType: "blackhole" }), "blackhole");
  assert.equal(RH.resolveCoordsObjType({}), "waypoint");

  const perseus = RH.buildCoordsDestObj({
    destId: "Perseus",
    destKind: "cluster",
    destLabel: "Đám Anh Tiên (Perseus)",
    destRa: 49.95,
    destDec: 41.51,
    destDistLy: 240e6,
  }, "vi");
  assert.equal(perseus.type, "galaxy_cluster");
  assert.equal(perseus.vi, "Cụm thiên hà Anh Tiên");
  assert.equal(perseus.en, "Perseus Galaxy Cluster");
  assert.equal(perseus.mag, null, "cluster destination must not fabricate mag 1.4");
  assert.equal(perseus.bv, null, "cluster destination must not fabricate bv 0.15");
  assert.equal(perseus.dist, "240 triệu năm ánh sáng");

  const empty = RH.buildCoordsDestObj({ destRa: null, destDec: null, destLabel: "" }, "vi");
  assert.equal(empty.type, "waypoint");
  assert.equal(empty.emptyCoords, true);
  assert.equal(empty.mag, null);
  assert.equal(empty.bv, null);
});

test("SKY-264: human-readable VI/EN distance and travel times avoid '240,00M năm'", () => {
  assert.equal(RH.formatHumanDistance(240e6, "vi"), "240 triệu năm ánh sáng");
  assert.equal(RH.formatHumanDistance(240e6, "en"), "240 million ly");
  assert.equal(RH.formatHumanDistance(2.54e6, "vi"), "2,54 triệu năm ánh sáng");
  assert.ok(!/M\s*năm|M\s*tr\s*năm|B\s*tỷ/i.test(RH.formatHumanTravelTimes(240e6, "vi")));
  assert.match(RH.formatHumanTravelTimes(240e6, "vi"), /240 triệu năm/);
});

test("SKY-264: buildRadarMetrics selects type-appropriate verified fields and omits missing values", () => {
  const venus = RH.buildRadarMetrics({ id: "Venus", type: "planet" }, "vi");
  assert.equal(venus.length, 6);
  assert.ok(venus.some((m) => m.key === "rot" && /ngược/.test(m.value)));
  assert.ok(venus.some((m) => m.key === "grav" && /8,87/.test(m.value)));

  const moon = RH.buildRadarMetrics({ id: "Moon", type: "moon" }, "vi");
  assert.equal(moon.length, 6);

  const betel = RH.buildRadarMetrics({ id: "Betelgeuse", type: "star" }, "vi");
  assert.equal(betel.length, 5);
  assert.ok(betel.some((m) => m.key === "temp" && /3\.600 K/.test(m.value)));

  const m16 = RH.buildRadarMetrics({ id: "M16", type: "nebula" }, "vi");
  assert.equal(m16.length, 3);
  assert.ok(m16.some((m) => m.key === "width"));

  const m31 = RH.buildRadarMetrics({ id: "M31", type: "galaxy" }, "vi");
  assert.equal(m31.length, 3);
  assert.ok(m31.some((m) => m.key === "count" && /nghìn tỷ/.test(m.value)));

  const sgrA = RH.buildRadarMetrics({ id: "SgrA", type: "blackhole", distLy: 26700, bh: { massSun: 4.3e6 }, massNoteVi: "≈ 4,3 triệu M☉" }, "vi");
  assert.equal(sgrA.length, 3);
  assert.ok(sgrA.some((m) => m.key === "rs" && /12,7 triệu km/.test(m.value)));

  const sparse = RH.buildRadarMetrics({ id: "UNKNOWN_CUSTOM", type: "star" }, "vi");
  assert.equal(sparse.length, 0);
  assert.ok(sparse.every((m) => m.value !== "—" && m.value !== "--"));
});

test("SKY-264: wiring in index.html, sky-webgl.js, cosmic-map.js, and sw.js", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const gl = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
  const cm = readFileSync(new URL("../assets/cosmic-map.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/radar-hud.css", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(html.includes('href="./assets/radar-hud.css"'));
  assert.ok(html.includes('src="./assets/radar-hud.js"'));
  assert.ok(sw.includes('"./assets/radar-hud.css"'));
  assert.ok(sw.includes('"./assets/radar-hud.js"'));
  assert.ok(cm.includes('"Cụm thiên hà Anh Tiên"'));
  assert.ok(!html.includes('id="ck-lookback" class="hidden">Look-back:'));
  assert.ok(!html.includes('type: "star",\n            ra: mod360(Number(ck.destRa)'));
  assert.ok(gl.includes('tType === "galaxy_cluster"'));
  assert.ok(gl.includes('cockpitObj.clusterGroup = clusterGroup'));
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.night-vision/);
  assert.match(css, /min-height:\s*44px/);
});
