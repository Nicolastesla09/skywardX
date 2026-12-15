import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

test("knowledge level selector comes before the live viewport", () => {
  const body = html.indexOf('id="pl-scroll-body"');
  const lvl = html.indexOf('id="pl-level-group"');
  const viz = html.indexOf('id="pl-live-viz"');
  assert.ok(body > 0 && body < lvl && lvl < viz);
  // explain / next-experiment actions stay next to the explanation card
  assert.ok(html.indexOf('id="pl-btn-explain"') < html.indexOf('id="pl-explain-card"'));
  assert.ok(html.indexOf('id="pl-btn-explain"') > viz);
});

test("readouts are definition lists", () => {
  for (const id of ["pl-spec-readout", "pl-rel-readout", "pl-bh-readout", "pl-bh-hawking"]) {
    assert.match(html, new RegExp(`<dl id="${id}"[^>]*class="[^"]*pl-readout`), id);
  }
  assert.match(html, /renderReadoutDl\(window\.SkyEquationsUI\.physicsReadoutRows\("relativity"/);
});

test("numeric inputs sit beside each slider", () => {
  for (const id of ["pl-spec-ev-num", "pl-rel-beta-num", "pl-bh-mass-num"]) {
    assert.match(html, new RegExp(`<input id="${id}" type="text" inputmode="decimal"[^>]*aria-label="[^"]+"`), id);
  }
  assert.match(html, /(SkyLabControls|\bC)\.parseNumberInput\(/);
});

test("beta slider runs on rapidity", () => {
  assert.match(html, /<input id="pl-rel-beta" type="range" min="0" max="4\.9517" step="0\.001"/);
  assert.match(html, /(SkyLabControls|\bC)\.betaFromRapidity\(/);
  assert.match(html, /(SkyLabControls|\bC)\.rapidityFromBeta\(/);
});

test("model assumptions panel", () => {
  assert.match(html, /<details id="pl-assumptions"[^>]*>\s*<summary id="pl-assumptions-title"/);
  assert.ok(html.includes('id="pl-assumptions-list"'));
  assert.match(html, /(SkyLabControls|\bC)\.MODEL_ASSUMPTIONS\[/);
});

test("lab-controls module is loaded and cached", () => {
  assert.ok(html.includes('<script src="./app/physics/lab-controls.js"></script>'));
  assert.ok(sw.includes("./app/physics/lab-controls.js"));
});

test("physics tabs hold only physics models; audio/export is a separate tool button", () => {
  const m = html.match(/<div id="pl-tabs" role="tablist"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(m, "physics tablist exists");
  const ids = [...m[1].matchAll(/id="(pl-tab-[a-z]+)"/g)].map((x) => x[1]);
  assert.deepEqual(ids, ["pl-tab-spectrum", "pl-tab-relativity", "pl-tab-bh"]);
  for (const id of ids) assert.match(m[1], new RegExp(`id="${id}"[^>]*role="tab"`), id);
  // the tools button lives in the header actions, outside the tablist
  const tools = html.indexOf('id="pl-tab-media"');
  assert.ok(tools > 0 && tools < html.indexOf('id="pl-tabs"'));
  assert.match(html, /<button id="pl-tab-media"[^>]*aria-pressed="false"/);
  // the sync code renders the tools button with its own style, not as a physics tab
  assert.match(html, /\["spectrum", "relativity", "bh"\]\.forEach\(\(k\) => \{\s*const btn = \$\(`pl-tab-\$\{k\}`\)/);
});
