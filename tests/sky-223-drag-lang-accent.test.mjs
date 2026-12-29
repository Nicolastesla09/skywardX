import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const require = createRequire(import.meta.url);

const Accent = require("../assets/accent-theme.js");
const PanelDrag = require("../app/ui/panel-drag.js");

test("SKY-223: accent-theme module supports all 6 palette keys, rejects CSS injection, and updates CSS vars", () => {
  assert.deepEqual(Object.keys(Accent.PALETTE), ["gold", "jade", "sky", "violet", "rose", "ember"]);
  assert.equal(Accent.STORAGE_KEY, "skw_sel_color_v1");
  assert.equal(Accent.normalizeKey("ember"), "ember");
  assert.equal(Accent.normalizeKey("jade"), "jade");
  assert.equal(Accent.normalizeKey("red;}body{display:none"), "gold");
  assert.equal(Accent.normalizeKey("__proto__"), "gold");
  assert.equal(Accent.normalizeKey(null), "gold");

  const props = new Map();
  const mockDoc = {
    documentElement: {
      dataset: {},
      style: {
        setProperty: (k, v) => props.set(k, v),
      },
    },
  };
  const key = Accent.applyAccent("ember", mockDoc);
  assert.equal(key, "ember");
  assert.equal(props.get("--sel"), "rgb(255, 159, 90)");
  assert.equal(props.get("--sel-bg"), "rgba(255, 159, 90, 0.16)");
  assert.equal(props.get("--sel-rgb"), "255, 159, 90");
  assert.equal(props.get("--sel-space"), "255 159 90");
  assert.equal(props.get("--gold"), "rgb(255, 159, 90)");
  assert.equal(mockDoc.documentElement.dataset.accent, "ember");

  Accent.applyAccent("jade", mockDoc);
  assert.equal(props.get("--sel"), "rgb(74, 194, 154)");
  assert.equal(mockDoc.documentElement.dataset.accent, "jade");
});

test("SKY-223: accent-theme.css guards all overrides with html:not(.night-vision) and covers app controls", () => {
  const css = read("assets/accent-theme.css");
  const ruleLines = css.split("\n").filter((l) => l.includes("{") && !l.trim().startsWith("/*"));
  for (const line of ruleLines) {
    assert.match(line, /html:not\(\.night-vision\)/, `Accent rule should stay guarded against Red Night Vision: ${line}`);
  }
  for (const token of [
    ".bg-gold",
    ".text-gold",
    ".border-gold",
    ".ui-mode-btn[aria-pressed=\"true\"]",
    ".set-ui-btn[aria-pressed=\"true\"]",
    "#btn-lang-more.is-active",
    "#tab-panel-settings",
    ".account-primary",
    ".set-lang-select",
  ]) {
    assert.ok(css.includes(token), `Missing accent override for ${token}`);
  }
});

test("SKY-223: panel-drag supports multi-handle arrays and fixed panels, wired across index.html and lab.html", () => {
  const dragSrc = read("app/ui/panel-drag.js");
  assert.match(dragSrc, /Array\.isArray\(handle\)/);
  assert.match(dragSrc, /o\.fixed/);
  assert.match(dragSrc, /pdMoved/);
  assert.match(dragSrc, /attributeFilter:\s*\["class",\s*"hidden"\]/);
  assert.equal(typeof PanelDrag.clamp, "function");
  assert.equal(typeof PanelDrag.parse, "function");

  const indexHtml = read("index.html");
  for (const id of [
    "detail-sheet",
    "craft-sheet",
    "story-lib",
    "orbit-controls",
    "cockpit-controls",
    "system-controls",
    "sys-card",
    "orb-pick-card",
    "target-hud",
    "help-chat",
    "cos-panel",
  ]) {
    assert.ok(indexHtml.includes(id), `Expected panel drag wiring for ${id} in index.html`);
  }
  assert.match(indexHtml, /freeFloat/);
  assert.match(indexHtml, /c\.classList\.contains\("pd-panel"\)/);

  const labHtml = read("lab.html");
  const labJs = read("assets/lab/lab.js");
  assert.match(labHtml, /assets\/panel-drag\.css/);
  assert.match(labHtml, /assets\/accent-theme\.js/);
  assert.match(labHtml, /app\/ui\/panel-drag\.js/);
  assert.match(labJs, /SkyPanelDrag\.attach\(\$\("panel"\)/);
  assert.match(labJs, /SkyPanelDrag\.attach\(\$\("orbit-pip"\)/);
});

test("SKY-223: App Settings language picker is a compact <select> combobox with all 7 languages (EN before VI)", () => {
  const html = read("index.html");
  assert.match(html, /<select id="set-lang-select"/);
  const start = html.indexOf('id="set-lang-select"');
  const end = html.indexOf("</select>", start);
  assert.ok(start > 0 && end > start, "set-lang-select block found");
  const block = html.slice(start, end);
  assert.ok(block.indexOf('id="set-lang-en"') < block.indexOf('id="set-lang-vi"'), "EN must come before VI");
  for (const code of ["en", "vi", "zh", "ja", "ko", "es", "hi"]) {
    assert.match(block, new RegExp(`<option id="set-lang-${code}" value="${code}">`));
  }
  assert.doesNotMatch(html, /<button id="set-lang-en"/, "overflowing 7-button strip should be replaced");
});

test("SKY-223: sw.js bumps cache to sky223 and precaches accent-theme assets", () => {
  const sw = read("sw.js");
  assert.match(sw, /skywardx-v3\.6-sky(?:22[3-9]|2[3-9]\d|[3-9]\d\d)-/);
  assert.match(sw, /\.\/assets\/accent-theme\.js/);
  assert.match(sw, /\.\/assets\/accent-theme\.css/);
});
