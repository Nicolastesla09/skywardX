// SKY-266: Unit tests for calm detail card, single-language names, 3-stat budget, and scientific fixes.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

import vm from "node:vm";

const require = createRequire(import.meta.url);
const CC = require("../assets/calm-card.js");
const pwSrc = readFileSync(new URL("../assets/planet-weather.js", import.meta.url), "utf8");
const pwSandbox = { window: {} };
vm.runInNewContext(pwSrc, pwSandbox);
const PW = pwSandbox.window.SkyPlanetWeather;

test("SKY-266: single-language title strips English prefix and trueTypeLabel fixes Sun", () => {
  assert.equal(CC.singleLangTitle({ id: "Sun", vi: "Sun — Mặt Trời", en: "Sun" }, "vi"), "Mặt Trời");
  assert.equal(CC.singleLangTitle({ id: "Sun", vi: "Sun — Mặt Trời", en: "Sun" }, "en"), "Sun");
  assert.equal(CC.singleLangTitle({ id: "Betelgeuse", vi: "Sao Sâm Tú Tứ (Betelgeuse)", en: "Betelgeuse" }, "vi"), "Sao Sâm Tú Tứ");
  assert.equal(CC.singleLangTitle({ id: "M31", vi: "Thiên hà Tiên Nữ (Andromeda)", en: "Andromeda Galaxy" }, "vi"), "Thiên hà Tiên Nữ");
  assert.equal(CC.singleLangTitle({ id: "TRAPPIST_1e", vi: "TRAPPIST-1e (Ngọc trai đại dương)", en: "TRAPPIST-1e" }, "vi"), "TRAPPIST-1e");
  assert.equal(CC.trueTypeLabel({ id: "Sun", type: "planet" }, null, "vi"), "Sao lùn vàng (G2V)");
  assert.equal(CC.trueTypeLabel({ id: "Sun", type: "planet" }, null, "en"), "Yellow dwarf star (G2V)");
  assert.ok(!/hành tinh/i.test(CC.trueTypeLabel({ id: "Sun", type: "planet" }, null, "vi")));
});

test("SKY-266: TRAPPIST-1e splits year cleanly and Betelgeuse compares past asteroid belt", () => {
  const tr = CC.buildThreeStats(
    { id: "TRAPPIST_1e", type: "exoplanet", gravityG: 0.93 },
    { distTxt: "40,7 năm ánh sáng", ap: { dayOrbitVi: "6,1 ngày / Trong hệ 7 hành tinh đất đá" } },
    "vi",
  );
  assert.equal(tr[2].value, "6,1 ngày");
  const bg = CC.buildThreeStats(
    { id: "Betelgeuse", type: "star" },
    { distTxt: "548 ly", ap: { tempK: "3,600 K" } },
    "vi",
  );
  assert.ok(/vành đai/.test(bg[2].cmp));
  assert.ok(/3,55 AU/.test(bg[2].cmp));
  assert.ok(!/Sao Hỏa/.test(bg[2].cmp));
});

test("SKY-266: overview stats always return exactly 3 items with Vietnamese numbers and unified 5.772 K", () => {
  const sunStats = CC.buildThreeStats({ id: "Sun", type: "planet" }, { hor: { alt: 56 }, distTxt: "1,00 AU" }, "vi");
  assert.equal(sunStats.length, 3);
  assert.equal(sunStats[0].value, "5.772 K");
  assert.ok(!sunStats.some((s) => /5\.778|5,778/.test(s.value)));

  assert.equal(CC.buildThreeStats({ id: "Moon", type: "moon" }, { hor: { alt: 30 }, distTxt: "384.400 km" }, "vi").length, 3);
  assert.equal(CC.buildThreeStats({ id: "M31", type: "galaxy" }, { hor: { alt: 20 }, distTxt: "2,54 triệu năm AS" }, "vi").length, 3);
  assert.equal(CC.cleanLocaleNum("1.35 keV", "vi"), "1,35 keV");
  assert.equal(CC.cleanLocaleNum("5,772 K", "vi"), "5.772 K");
});

test("SKY-266: scientific fixes in index.html, planet-weather.js, and radar-hud.js", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const pw = readFileSync(new URL("../assets/planet-weather.js", import.meta.url), "utf8");
  const rh = readFileSync(new URL("../assets/radar-hud.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/calm-card.css", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(html.includes("~34% hydro, ~64% heli"));
  assert.ok(!html.includes('"Trái Đất & 8 Hành tinh"'));
  assert.ok(html.includes('"Vành đai Kuiper"'));
  assert.ok(html.includes('"Đám mây Oort"'));
  assert.ok(!html.includes('"Băng thiên hà"'));
  assert.ok(html.includes("ISO 12312-2"));
  assert.ok(html.includes("Cao nhất lúc"));
  assert.ok(!pw.includes("hàng chục triệu độ"));
  assert.deepEqual(Array.from(PW.getSimilarPlanets("Sun", 4)), []);
  assert.ok(!rh.includes("5.778 K"));
  assert.ok(rh.includes("5.772 K"));
  assert.ok(sw.includes('"./assets/calm-card.css"'));
  assert.ok(sw.includes('"./assets/calm-card.js"'));
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.night-vision/);
});

test("SKY-266: Sun subpages include core 34%/64%, 8 planets, ISO 12312-2 warning, and physics page", () => {
  const pages = CC.buildSubpages({ id: "Sun", type: "planet", ra: 280, dec: -23 }, {
    ap: {
      spectralClass: "G2V",
      satellites: [
        { name: "8 hành tinh", kindVi: "Hệ hành tinh", dist: "0,39–30 AU" },
        { name: "Vành đai Kuiper", kindVi: "Vật thể băng", dist: "30–50 AU" },
        { name: "Đám mây Oort", kindVi: "Vật thể băng", dist: "2.000–100.000 AU" },
      ],
    },
    hor: { alt: 56, az: 170 },
    bestInfo: { tonightTxt: "Cao nhất lúc 11:54 (Nam, cao 56°)" },
    qd: { gamow: "1.35 keV" },
  }, "vi");
  assert.equal(pages.length, 4);
  const obs = pages.find((p) => p.key === "observe");
  assert.ok(obs && /ISO 12312-2/.test(obs.warning));
  assert.ok(!obs.rows.some((r) => /đêm nay/i.test(r.k + " " + r.v)));
  const phys = pages.find((p) => p.key === "physics");
  assert.ok(phys && phys.rows.length === 6);
  assert.ok(phys.rows.some((r) => r.k === "Đỉnh Gamow" && /1,35 keV/.test(r.v)));
});
