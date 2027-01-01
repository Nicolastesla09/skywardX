import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("SKY-249: both pages load the same local symbol library before their controls", () => {
  for (const [page, app] of [["lab.html", "assets/lab/lab.js"], ["starflight.html", "assets/starflight/main.mjs"]]) {
    const html = read(page), at = html.indexOf("assets/lab/icons.js");
    assert.ok(at > 0 && html.indexOf(app) > at, page);
  }
});

test("SKY-249: every scene and action has distinct two-layer artwork, never markup from a key", () => {
  const window = {};
  runInNewContext(read("assets/lab/icons.js"), { window });
  const { svg } = window.SkySymbols;
  const ids = "drop orbit hole dyson worm fast ship voyage universe sun earth collide star home full exit more life pace jump".split(" ");
  const icons = ids.map(svg);
  assert.equal(new Set(icons).size, ids.length);
  for (const icon of icons) {
    assert.match(icon, /aria-hidden="true"/);
    assert.match(icon, /viewBox="0 0 24 24"/);
    assert.match(icon, /class="symbol-accent"/);
    assert.equal(icon.match(/<path /g).length, 2);
  }
  for (const unknown of ["constructor", "__proto__", "<script>"]) assert.equal(svg(unknown), "");
});
