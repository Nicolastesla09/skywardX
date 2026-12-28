import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("SKY-219: spin control pill drops illustrative disclaimer and SKY-222 drops Thật/Real wording", () => {
  const src = read("app/ui/spin-control.js");
  const bodySpin = read("app/astronomy/body-spin.js");
  const html = read("index.html");
  assert.match(src, /⟲ Tốc độ 1×/);
  assert.match(src, /⟲ 1× speed/);
  assert.doesNotMatch(src, /minh ho[aạ]/i);
  assert.doesNotMatch(src, /illustrative/i);
  for (const s of [src, bodySpin]) {
    assert.doesNotMatch(s, /Thật:|Tốc độ thật|Real:|Real speed/);
  }
  assert.match(html, /\$\("sys-motion-badge"\); if \(b\) \{ b\.hidden = true; b\.textContent = ""; \}/);
});

test("SKY-219: cosmos media audio label drops simulated disclaimer", () => {
  const src = read("app/ui/cosmos-media.js");
  assert.match(src, /sound:\s*"Âm thanh"/);
  assert.match(src, /sound:\s*"Sound"/);
  assert.doesNotMatch(src, /mô phỏng/i);
  assert.doesNotMatch(src, /simulated/i);
});

test("SKY-219: dso gallery omits inline photo credits and depth note", () => {
  const src = read("app/ui/dso-gallery.js");
  const detailMatch = src.match(/function detail\([\s\S]*?\n  \}/);
  assert.ok(detailMatch, "detail() found");
  assert.doesNotMatch(detailMatch[0], /credits\(/);
  const openViewMatch = src.match(/function openView\([\s\S]*?\n  \}/);
  assert.ok(openViewMatch, "openView() found");
  assert.doesNotMatch(openViewMatch[0], /credits\(/);
  assert.doesNotMatch(src, /d\.append\(el\("p",\s*"dso-note",\s*t\(TXT\.depth\)\)\)/);
});

test("SKY-219: equations UI omits provenance pill and source footer in rendered card", () => {
  const src = read("assets/equations-ui.js");
  const renderMatch = src.match(/function buildCardElement\([\s\S]*?\n  \}/);
  assert.ok(renderMatch, "buildCardElement() found");
  assert.doesNotMatch(renderMatch[0], /eq-provenance/);
  assert.doesNotMatch(renderMatch[0], /Nguồn khoa học:/);
  assert.doesNotMatch(renderMatch[0], /Source:/);
});

test("SKY-219: whatif view omits kind badge and source/scope rows", () => {
  const src = read("app/ui/whatif-view.js");
  assert.doesNotMatch(src, /wi-kind/);
  assert.doesNotMatch(src, /L\.source/);
  assert.doesNotMatch(src, /L\.scope/);
});

test("SKY-219: my-sky UI only renders LIVE badge (no simulated badge)", () => {
  const src = read("assets/my-sky/ui.js");
  assert.doesNotMatch(src, /"Mô phỏng"/);
  assert.doesNotMatch(src, /"Simulated"/);
});

test("SKY-219: help-chat sounds answer omits synthesized disclaimer", () => {
  const src = read("app/ui/help-chat.js");
  const line = src.split("\n").filter((l) => /id:\s*"sounds"/.test(l) || /Sound \/ Export plays pulsars/.test(l) || /Thẻ Âm \/ Xuất phát âm thanh/.test(l)).join("\n");
  assert.ok(line.length > 0, "sounds entry found");
  assert.doesNotMatch(line, /minh ho[aạ]/i);
  assert.doesNotMatch(line, /synthesized illustrations/i);
});

test("SKY-219: Moon ground readout omits redundant LRO DEM tag", () => {
  const src = read("assets/lab/ground.js");
  assert.doesNotMatch(src, /DEM thật LRO/);
  assert.doesNotMatch(src, /Real LRO DEM/);
});

test("SKY-219: index.html hides inline disclaimers while keeping collapsed #pf-sources", () => {
  const html = read("index.html");
  for (const id of [
    "cos-illus",
    "cos-ep-src",
    "life-src",
    "det-cat-credit",
    "det-const-art-credit",
    "det-sound-method",
    "det-sound-badge",
    "pl-aud-info-method",
    "pl-aud-info-badge",
  ]) {
    const re = new RegExp(`id="${id}"[^>]*class="[^"]*\\bhidden\\b`);
    assert.match(html, re, `#${id} should be hidden by default`);
  }
  assert.match(html, /class="hidden[^"]*"><span id="loc-data-credits"/);
  assert.doesNotMatch(html, /class="(?![^"]*\bhidden\b)[^"]*pl-aud-prov-pill/);
  assert.doesNotMatch(html, /setTxt\("orb-fx-fact",[\s\S]{0,160}texCredits/);
  assert.match(html, /<details id="pf-sources"/, "collapsed #pf-sources must remain for licence compliance");
  assert.match(html, /id="explore-credits"/, "#explore-credits must remain inside #pf-sources");
});

test("SKY-219: service worker cache bumped for SKY-219", () => {
  const sw = read("sw.js");
  assert.match(sw, /skywardx-v3\.6-sky(?:219|2[2-9]\d|[3-9]\d\d)-/);
});
