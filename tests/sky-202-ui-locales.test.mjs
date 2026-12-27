import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const SkyLocales = require("../assets/i18n-locales.js");

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

test("SKY-202: SkyLocales supports EN first + VI + zh, ja, ko, es, hi with EN fallback", () => {
  assert.deepEqual(SkyLocales.SUPPORTED, ["en", "vi", "zh", "ja", "ko", "es", "hi"]);
  for (const code of ["zh", "ja", "ko", "es", "hi"]) {
    assert.ok(SkyLocales.isSupported(code), code);
    assert.ok(SkyLocales.META[code] && SkyLocales.META[code].badge, code + " badge");
    assert.ok(SkyLocales.EXTRA_PACKS[code].navSky, code + " navSky");
    assert.ok(SkyLocales.EXTRA_PACKS[code].helpBtn, code + " helpBtn");
  }
  assert.equal(SkyLocales.normalize("ja-JP"), "ja");
  assert.equal(SkyLocales.normalize("fr-FR"), "en");
  assert.equal(SkyLocales.pickSupportedLang(["zh-CN", "en-US"]), "zh");
  assert.equal(SkyLocales.pickSupportedLang(["vi-VN", "en-US"]), "vi");
  assert.equal(SkyLocales.pickSupportedLang(["de-DE"]), "en");

  const dict = {
    en: { onlyEnVi: "English value", shared: "EN" },
    vi: { onlyEnVi: "Vietnamese value", shared: "VI" },
  };
  SkyLocales.mergeInto(dict);
  for (const code of ["zh", "ja", "ko", "es", "hi"]) {
    assert.equal(SkyLocales.lookup(dict, code, "onlyEnVi"), "English value", `${code} must fall back to EN, never VI`);
    assert.notEqual(SkyLocales.lookup(dict, code, "onlyEnVi"), "Vietnamese value");
  }
  assert.equal(SkyLocales.lookup(dict, "vi", "onlyEnVi"), "Vietnamese value");
  assert.equal(SkyLocales.lookup(dict, "ja", "navSky"), "空");
});

test("SKY-202: index.html launches into Sky Dome with constellation art ON, atmosphere OFF, and branded splash", () => {
  assert.match(html, /skyMode:\s*"dome2d"/);
  assert.match(html, /showConstellationArt:\s*true/);
  assert.match(html, /atmosphereOn:\s*false/);
  assert.match(html, /id="app-splash"[\s\S]{0,600}SKYWARDX[\s\S]{0,200}by LSN/);
  assert.match(html, /<script src="\.\/assets\/i18n-locales\.js"><\/script>/);
  assert.match(sw, /"\.\/assets\/i18n-locales\.js"/);
});

test("SKY-202: EN comes before VI, 7-language controls exist, Role-play is inside More, rocker collapsed, Help & Fit icons updated", () => {
  const enPill = html.indexOf('id="lang-pill-en"');
  const viPill = html.indexOf('id="lang-pill-vi"');
  assert.ok(enPill > 0 && viPill > enPill, "header lang-pill-en must appear before lang-pill-vi");

  const setEn = html.indexOf('id="set-lang-en"');
  const setVi = html.indexOf('id="set-lang-vi"');
  assert.ok(setEn > 0 && setVi > setEn, "settings set-lang-en must appear before set-lang-vi");

  for (const code of ["en", "vi", "zh", "ja", "ko", "es", "hi"]) {
    assert.ok(html.includes(`data-lang-opt="${code}"`), `missing menu opt ${code}`);
    assert.ok(html.includes(`id="set-lang-${code}"`), `missing settings btn ${code}`);
  }

  const quickBarStart = html.indexOf('id="sky-quick-bar"');
  const chipMoreStart = html.indexOf('id="chip-more"');
  const embodyPos = html.indexOf('id="btn-chip-embody"');
  assert.ok(quickBarStart > 0 && chipMoreStart > quickBarStart, "chip-more follows sky-quick-bar");
  assert.ok(embodyPos > chipMoreStart, "btn-chip-embody must live inside #chip-more");

  assert.match(html, /id="sky-zoom-rocker"[^>]*rk-collapsed/);
  assert.match(html, /id="btn-rocker-toggle"[^>]*aria-expanded="false"/);
  assert.match(html, /id="btn-help-chat"[\s\S]{0,600}<circle cx="12" cy="17\.2"/, "help icon must use question mark circle");
  assert.match(html, /id="btn-immersive"[\s\S]{0,600}M3 3l18 18/, "immersive hide icon must use slashed eye-off");
  assert.match(html, /id="btn-zoom-fit"[\s\S]{0,600}M4 9V5a1 1 0 0 1 1-1h4/, "zoom-fit icon must use frame brackets + center dot");
});
