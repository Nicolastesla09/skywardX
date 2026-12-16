// SKY-024: readable type. 12px minimum for content, 11px only for caption/badge labels.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = p => readFileSync(new URL(p, root), "utf8");
const html = read("index.html");
const count = (s, re) => (s.match(re) || []).length;

// Allow-list: the sky HUD pill is a dense live readout drawn over the canvas.
const SMALL_ALLOWED = ['id="hud-status-pill"'];

test("index.html has no sub-11px Tailwind font sizes outside the allow-list", () => {
  const lines = html.split("\n");
  for (const px of [7, 8, 9, 10]) {
    const re = new RegExp(`text-\\[${px}px\\]`);
    const hits = lines.map((l, i) => [l, i]).filter(([l, i]) => re.test(l) && !SMALL_ALLOWED.some(a => (lines[i - 1] || "").includes(a) || l.includes(a)));
    assert.equal(hits.length, 0, `text-[${px}px] at lines ${hits.map(([, i]) => i + 1).join(",")}`);
  }
  assert.equal(count(html, /text-\[10px\]/g), SMALL_ALLOWED.length);
});

test("11px is reserved for captions, everything else is at least 12px", () => {
  // The former 8-9px badges (65) became 11px captions, plus 6 bottom-nav labels (SKY-047 added 🔔 Thông Báo)
  // and the HUD location chip; former 10-11px text became 12px.
  assert.ok(count(html, /text-\[11px\]/g) <= 73, `text-[11px] used ${count(html, /text-\[11px\]/g)} times`);
  assert.ok(count(html, /text-\[12px\]/g) >= 500);
});

test("hand-written CSS has no font-size below 11px", () => {
  const files = readdirSync(new URL("assets/", root)).filter(f => f.endsWith(".css") && f !== "skyward.css");
  for (const f of files) {
    const css = read("assets/" + f);
    for (const m of css.matchAll(/font-size:\s*([\d.]+)px/g)) {
      assert.ok(Number(m[1]) >= 11, `${f}: font-size ${m[1]}px`);
    }
  }
  for (const m of html.matchAll(/font-size:\s*([\d.]+)px/g)) {
    assert.ok(Number(m[1]) >= 11, `index.html inline font-size ${m[1]}px`);
  }
});

test("compiled Tailwind ships the classes the markup uses", () => {
  const css = read("assets/skyward.css");
  assert.match(css, /\.text-\\\[12px\\\]\{font-size:12px\}/);
  assert.match(css, /\.text-\\\[11px\\\]\{font-size:11px\}/);
});
