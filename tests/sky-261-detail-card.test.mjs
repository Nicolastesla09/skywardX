// SKY-261: Unit tests for compact #detail-sheet celestial profile card helpers & wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const DC = require("../assets/detail-card.js");

test("SKY-261: shouldHideSub hides empty, dash, and duplicate/contained subtitles", () => {
  assert.equal(DC.shouldHideSub("Pluto — Sao Diêm Vương", "Pluto"), true);
  assert.equal(DC.shouldHideSub("M31 — Thiên hà Tiên Nữ", "M31"), true);
  assert.equal(DC.shouldHideSub("Mặt Trăng", "Mặt Trăng"), true);
  assert.equal(DC.shouldHideSub("Betelgeuse", "--"), true);
  assert.equal(DC.shouldHideSub("Betelgeuse", ""), true);
  assert.equal(DC.shouldHideSub("Mặt Trăng", "Moon"), false);
  assert.equal(DC.shouldHideSub("Sao Sâm Tú Tứ", "Betelgeuse"), false);
});

test("SKY-261: formatVisibilityHint computes accurate plain VI/EN hints from real mag & alt", () => {
  assert.equal(DC.formatVisibilityHint(14.6, -37, "vi"), "Đang ở dưới chân trời");
  assert.equal(DC.formatVisibilityHint(14.6, -37, "en"), "Below the horizon");
  assert.equal(DC.formatVisibilityHint(0.4, 42, "vi"), "Mắt thường thấy rõ");
  assert.equal(DC.formatVisibilityHint(5.6, 42, "vi"), "Mắt thường thấy được ở nơi trời tối");
  assert.equal(DC.formatVisibilityHint(7.8, 30, "vi"), "Cần ống nhòm");
  assert.equal(DC.formatVisibilityHint(14.6, 16, "vi"), "Cần kính thiên văn");
  assert.equal(DC.formatVisibilityHint(14.6, 16, "en"), "Needs a telescope");
  assert.equal(DC.formatVisibilityHint(NaN, NaN, "vi"), "");
});

test("SKY-261: formatSubDayDuration formats minutes/hours without '328,7m' abbreviations", () => {
  assert.equal(DC.formatSubDayDuration(328.7, "vi"), "5,5 giờ");
  assert.equal(DC.formatSubDayDuration(328.7, "en"), "5.5 hr");
  assert.equal(DC.formatSubDayDuration(79.4, "vi"), "79 phút");
  assert.equal(DC.formatSubDayDuration(79.4, "en"), "79 min");
  assert.equal(DC.formatSubDayDuration(0.02, "vi"), "1 giây");
  assert.ok(!/\dm\b/i.test(DC.formatSubDayDuration(79.4, "vi")));
});

test("SKY-261: formatShortCompass outputs compact VI/EN direction abbreviations", () => {
  assert.equal(DC.formatShortCompass(118, "vi"), "ĐN");
  assert.equal(DC.formatShortCompass(118, "en"), "SE");
  assert.equal(DC.formatShortCompass(0, "vi"), "B");
  assert.equal(DC.formatShortCompass(225, "vi"), "TN");
});

test("SKY-261: index.html, CSS, and sw.js preserve IDs, hide #det-sound-card, keep #det-sound-method, and translate Look-back", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/detail-card.css", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

  assert.ok(html.includes('href="./assets/detail-card.css"'));
  assert.ok(html.includes('src="./assets/detail-card.js"'));
  assert.ok(sw.includes('"./assets/detail-card.css"'));
  assert.ok(sw.includes('"./assets/detail-card.js"'));

  for (const needle of [
    'id="det-head-actions"',
    'id="det-metrics-line"',
    'id="det-mag"',
    'id="det-az"',
    'id="det-alt"',
    'id="det-vis-hint"',
    'id="det-sound-card"',
    'id="det-sound-method"',
    'detLookback: "Ánh sáng đi mất:"',
  ]) {
    assert.ok(html.includes(needle), "missing in index.html: " + needle);
  }
  assert.match(css, /#det-sound-card\s*\{\s*display:\s*none\s*!important/);
  assert.match(css, /height:\s*44px/);
  assert.match(css, /night-vision/);
  assert.match(css, /overflow-x:\s*hidden/);
});
