// SKY-260: Unit tests for sky readability, Milky Way highlight compression,
// faint default constellation art, dark label outlines, and SVG chip icons.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const SR = require("../assets/sky-readability.js");
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

test("SKY-260: quick chip icons are crisp inline SVGs with zero emojis", () => {
  for (const id of ["btn-chip-tonight", "btn-chip-ar", "btn-chip-more"]) {
    const svg = SR.CHIP_ICONS[id];
    assert.equal(typeof svg, "string");
    assert.match(svg, /^<svg class="sk-chip-ic" viewBox="0 0 24 24"/);
    assert.match(svg, /<\/svg>$/);
    assert.ok(!EMOJI_RE.test(svg), `chip icon ${id} must not contain emoji`);
  }
});

test("SKY-260: CSS enforces >=85% dark chip bg, 14px white text, 44px height, scrim, and night-vision", () => {
  const css = readFileSync(new URL("../assets/sky-readability.css", import.meta.url), "utf8");
  assert.match(css, /rgba\(8,\s*11,\s*18,\s*0\.8[5-9]\)|rgba\(8,\s*11,\s*18,\s*0\.9\d*\)/);
  assert.match(css, /height:\s*44px/);
  assert.match(css, /font:\s*600\s*14px/);
  assert.match(css, /color:\s*#FFFFFF/i);
  assert.match(css, /#sky-stage::after/);
  assert.match(css, /night-vision/);
  assert.match(css, /ar-full #sky-stage::after/);
});

test("SKY-260: Milky Way shader applies luminance-preserving highlight compression", () => {
  const gl = readFileSync(new URL("../assets/sky-webgl.js", import.meta.url), "utf8");
  assert.match(gl, /mwLum\s*=\s*dot\(mwCol/);
  assert.match(gl, /mwCeil/);
  assert.match(gl, /mwCol\s*\*=\s*\(mwComp\s*\/\s*mwLum\)/);
});

test("SKY-260: constellation art is very faint by default and brightens when selected", () => {
  const art = readFileSync(new URL("../assets/constellation-art.js", import.meta.url), "utf8");
  assert.match(art, /0\.07 \+ 0\.04 \* zoomBoost/);
  assert.match(art, /if \(isLocked\) alpha = 0\.68/);
  assert.match(art, /0\.09 \+ zoomBoost \* 0\.05/);
  assert.match(art, /if \(isLocked\) alpha = 0\.90/);
});

test("SKY-260: index.html and sw.js wire sky-readability assets, clean chip copy, and thicker label halo", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  assert.ok(html.includes('href="./assets/sky-readability.css"'));
  assert.ok(html.includes('src="./assets/sky-readability.js"'));
  assert.ok(sw.includes('"./assets/sky-readability.css"'));
  assert.ok(sw.includes('"./assets/sky-readability.js"'));
  assert.match(html, /chipTonight:\s*"Đêm nay"/);
  assert.match(html, /chipCamera:\s*"Camera"/);
  assert.match(html, /chipMore:\s*"Thêm"/);
  assert.match(html, /ctx\.lineWidth\s*=\s*item\.pillBg\s*\?\s*2\.5\s*:\s*4\.2/);
});
