// SKY-265: Regression test ensuring panel-drag.css never overrides .hidden on #detail-sheet or #craft-sheet.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("SKY-265: all 6 display:flex selectors in panel-drag.css override block include :not(.hidden) and no !important", () => {
  const css = readFileSync(new URL("../assets/panel-drag.css", import.meta.url), "utf8");
  const m = css.match(/\/\* Override pc-panels\.css[\s\S]*?\{([\s\S]*?)\}/);
  assert.ok(m, "override block not found in assets/panel-drag.css");

  const header = m[0].slice(0, m[0].indexOf("{")).replace(/\/\*[\s\S]*?\*\//g, "").trim();
  const body = m[1];
  const selectors = header.split(",").map((s) => s.trim()).filter(Boolean);

  assert.equal(selectors.length, 6, "expected 6 selectors in the override block");
  for (const sel of selectors) {
    assert.ok(sel.endsWith(":not(.hidden)"), `selector missing :not(.hidden): ${sel}`);
  }
  assert.ok(/display\s*:\s*flex\s*;/.test(body), "override block should still declare display: flex");
  assert.ok(!/!important/i.test(body), "override block must not use !important");
});
