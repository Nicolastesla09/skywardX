import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Locales = require("../assets/i18n-locales.js");

test("SKY-212: index.html has #btn-red-night, #set-opt-nightvis, #btn-toggle-nightvis, and #red-night overlay", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="btn-red-night"/);
  assert.match(html, /id="set-opt-nightvis"/);
  assert.match(html, /id="btn-toggle-nightvis"/);
  assert.match(html, /id="red-night"/);
  assert.match(html, /on\("set-opt-nightvis",\s*"click",\s*redNightToggle\)/);
  assert.match(html, /document\.documentElement\.classList\.toggle\("night-vision"/);
  assert.match(html, /html\.night-vision \.bg-gold/);
});

test("SKY-212: My Sky HUD includes #mysky-red-btn toggle", () => {
  const ui = fs.readFileSync(new URL("../assets/my-sky/ui.js", import.meta.url), "utf8");
  assert.match(ui, /id="mysky-red-btn"/);
  assert.match(ui, /on\("mysky-red-btn",\s*"click"/);
});

test("SKY-212: lab.html and lab.js implement Red Night Vision synced via skw_red_night_v1", () => {
  const labHtml = fs.readFileSync(new URL("../lab.html", import.meta.url), "utf8");
  const labJs = fs.readFileSync(new URL("../assets/lab/lab.js", import.meta.url), "utf8");
  assert.match(labHtml, /id="btn-red-night"/);
  assert.match(labHtml, /id="red-night"/);
  assert.match(labHtml, /mix-blend-mode:\s*multiply/);
  assert.match(labJs, /const RED_KEY = "skw_red_night_v1"/);
  assert.match(labJs, /applyRedNight\(store\.get\(RED_KEY\) === "1"\)/);
});

test("SKY-212: all 7 locales define nightVisTitle, nightVisOn, nightVisOff", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /nightVisTitle:\s*"Chế độ đêm đỏ"/);
  assert.match(html, /nightVisTitle:\s*"Red night vision"/);
  for (const code of ["zh", "ja", "ko", "es", "hi"]) {
    const pack = Locales.EXTRA_PACKS[code];
    assert.ok(pack, `missing locale pack ${code}`);
    assert.ok(pack.nightVisTitle && pack.nightVisOn && pack.nightVisOff, `missing nightVis keys in ${code}`);
  }
});
