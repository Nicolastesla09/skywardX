import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

test("SKY-218: #btn-red-night aligns flush right on mobile and shares the 4-col top row on desktop", () => {
  const html = read("index.html");
  assert.match(html, /#sky-stage:not\(\.sk-wide\)\s+#sky-right-rail\s*>\s*#btn-red-night\s*\{\s*order:\s*1;\s*grid-column:\s*2;\s*justify-self:\s*end;\s*\}/);
  assert.match(html, /#sky-stage:not\(\.sk-wide\)\s+#sky-right-rail\s*>\s*#btn-immersive\s*\{\s*order:\s*2;\s*grid-column:\s*2;\s*justify-self:\s*end;\s*\}/);
  assert.match(html, /#sky-right-rail\s*>\s*#btn-immersive,\s*#sky-right-rail\s*>\s*#btn-red-night\s*\{\s*width:\s*44px;\s*\}/);
  assert.match(html, /#sky-stage\.sk-wide\s+#sky-right-rail\s*\{[^}]*grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(html, /#sky-stage\.sk-wide\s+#sky-right-rail\s*>\s*#btn-immersive,\s*#sky-stage\.sk-wide\s+#sky-right-rail\s*>\s*#btn-red-night,\s*#sky-stage\.sk-wide\s+#sky-right-rail\s*>\s*#btn-toggle-fullscreen,\s*#sky-stage\.sk-wide\s+#sky-right-rail\s*>\s*#btn-guide/);
});

test("SKY-218: #btn-lab folds inside #sky-rail-scroll/Công cụ and #btn-tools-lab lives in #sky-tools-popover", () => {
  const html = read("index.html");
  const railScrollStart = html.indexOf('<div id="sky-rail-scroll">');
  const railScrollEnd = html.indexOf('<dialog id="orbit-tools"');
  const labIdx = html.indexOf('id="btn-lab"');
  assert.ok(railScrollStart > 0 && railScrollEnd > railScrollStart, "sky-rail-scroll boundaries present");
  assert.ok(labIdx > railScrollStart && labIdx < railScrollEnd, "#btn-lab must reside inside #sky-rail-scroll");
  assert.match(html, /#sky-right-rail\.rail-collapsed[\s\S]{0,160}#sky-right-rail\.rail-collapsed\s+#btn-lab\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.match(html, /const labN = lab && !lab\.classList\.contains\("hidden"\) && !lab\.hidden \? 1 : 0;/);
  assert.match(html, /\["sky-right-cockpit-group", "sky-right-orbit-group", "sky-right-system-group", "btn-lab"\]\.forEach/);

  const popStart = html.indexOf('<div id="sky-tools-popover"');
  const popEnd = html.indexOf('id="ck-offtarget-pill"');
  const toolsLabIdx = html.indexOf('id="btn-tools-lab"');
  assert.ok(toolsLabIdx > popStart && toolsLabIdx < popEnd, "#btn-tools-lab must reside inside #sky-tools-popover");
  assert.match(html, /on\("btn-tools-lab", "click"/);
});

test("SKY-218: Công cụ / Tools naming is unified across all 7 locales and orbit-tools", () => {
  const html = read("index.html");
  assert.match(html, /btnTools:\s*"Công cụ"/);
  assert.match(html, /toolsTitle:\s*"Công cụ"/);
  assert.match(html, /btnTools:\s*"Tools"/);
  assert.match(html, /toolsTitle:\s*"Tools"/);
  assert.doesNotMatch(html, /btnTools:\s*"(?:Lớp|Layers)"/);
  assert.match(html, /<h2 id="orbit-tools-title">Công cụ<\/h2>/);
  assert.match(html, /<span id="tools-title"[^>]*>Công cụ<\/span>/);

  const locales = require(path.join(ROOT, "assets/i18n-locales.js"));
  const expected = {
    zh: "工具",
    ja: "ツール",
    ko: "도구",
    es: "Herramientas",
    hi: "उपकरण",
  };
  for (const [code, word] of Object.entries(expected)) {
    const pack = locales.EXTRA_PACKS ? locales.EXTRA_PACKS[code] : locales.get(code);
    assert.ok(pack, `locale pack ${code} missing`);
    assert.equal(pack.btnTools, word, `${code}.btnTools should be ${word}`);
    assert.equal(pack.toolsTitle, word, `${code}.toolsTitle should be ${word}`);
    assert.ok(pack.railFold && pack.btnLab && pack.btnLabShort, `${code} must include railFold/btnLab/btnLabShort`);
  }

  const orbitTools = read("assets/orbit-tools.js");
  assert.doesNotMatch(orbitTools, /View settings|Tùy chọn/);
  assert.match(orbitTools, /const label="☰ "\+word;/);

  const orbitCss = read("assets/orbit-tools.css");
  assert.match(orbitCss, /#sky-right-rail\.orbit-tools\s+#btn-rail-more\s*\{min-height:36px;min-width:44px;font-size:12px\}/);

  const helpChat = read("app/ui/help-chat.js");
  assert.doesNotMatch(helpChat, /“Lớp”|“Layers”|trong Lớp|in Layers|Mở Lớp|Open Layers/);
});

test("SKY-218: #sys-strip stays hidden in sysStripSync", () => {
  const html = read("index.html");
  const fn = html.match(/function sysStripSync\(\)\s*\{[\s\S]*?\n      \}/);
  assert.ok(fn, "sysStripSync exists");
  assert.match(fn[0], /el\.hidden\s*=\s*true;/);
  assert.match(fn[0], /st\.removeAttribute\("data-strip"\)/);
});

test("SKY-218: #spin-ctl is compact, bottom-right, and keeps font-size >= 11px", () => {
  const css = read("assets/spin-control.css");
  assert.match(css, /#spin-ctl\s*\{[^}]*left:\s*auto;\s*right:\s*62px;/);
  assert.match(css, /#sky-stage\.sk-wide\s+#spin-ctl\s*\{[^}]*left:\s*auto;\s*right:\s*calc\(/);
  const btnMatch = css.match(/#spin-ctl\s+\.spc-row\s+button\s*\{[^}]*width:\s*(\d+)px;\s*height:\s*(\d+)px;/);
  assert.ok(btnMatch, "compact button dimensions declared");
  assert.ok(Number(btnMatch[1]) <= 34 && Number(btnMatch[2]) <= 34, "spin buttons must be <= 34px");

  for (const m of css.matchAll(/font-size:\s*([\d.]+)px/g)) {
    assert.ok(Number(m[1]) >= 11, `font-size ${m[1]}px must be >= 11px`);
  }

  const js = read("app/ui/spin-control.js");
  assert.doesNotMatch(js, /replace\(" • ", "\\n"\)/);

  const html = read("index.html");
  assert.match(html, /if \(el\.style\.right !== rPx\) el\.style\.right = rPx;/);
});

test("SKY-218: sw.js cache name bumped", () => {
  const sw = read("sw.js");
  assert.match(sw, /const CACHE_NAME = "skywardx-v3\.6-sky(?:21[89]|2[2-9]\d|[3-9]\d\d)-\d+";/);
});
