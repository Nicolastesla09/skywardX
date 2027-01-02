import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

test("SKY-274: index.html renders flat Tìm/Search tab between eastern and news with zero orb", () => {
  const html = read("index.html");
  assert.match(html, /href="\.\/assets\/search-tab\.css"/);
  assert.match(html, /src="\.\/assets\/search-tab\.js"/);
  assert.doesNotMatch(html, /assistant-orb\.css|search-orb\.js|nav-ask|orb-b1|orb-gloss/);
  const east = html.indexOf('data-tab="eastern"');
  const srch = html.indexOf('id="btn-ask"');
  const news = html.indexOf('data-tab="news"');
  assert.ok(east > 0 && srch > east && news > srch, "Tìm tab must sit between Tử Vi and Thông Báo");
  assert.match(html, /id="nav-lbl-search">Tìm</);
  // Top bar IDs remain callable in DOM
  assert.match(html, /id="sky-search-bar-wrap"/);
  assert.match(html, /id="btn-open-search"/);
  assert.match(html, /id="btn-help-chat"/);
  // Zoom rocker toggle uses +/− (not magnifier)
  const rocker = html.slice(html.indexOf('id="btn-rocker-toggle"'), html.indexOf('id="sky-rocker-items"'));
  assert.doesNotMatch(rocker, /<circle\s+cx="11"\s+cy="11"\s+r="6"/, "zoom rocker must not use a second magnifier icon");
  assert.match(rocker, /M12 5v10M7 10h10M7 19h10/);
});

test("SKY-274: search-tab.css lays out 6 flat columns, hides top bar with zero gap, supports night mode", () => {
  const css = read("assets/search-tab.css");
  assert.match(css, /grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /#sky-search-bar-wrap\s*\{[\s\S]*?height:\s*0\s*!important;/);
  assert.match(css, /#btn-ask\.nav-search-tab\[aria-expanded="true"\]/);
  assert.match(css, /\.night-vision #app-bottom-nav #btn-ask\.nav-search-tab/);
  assert.match(css, /\.sd-help-footer/);
  assert.doesNotMatch(css, /orb-drift|orb-ring|orb-gloss/);
});

test("SKY-274: search-tab.js has zero hold-to-speak, mounts mic inside input and Hỏi đáp footer", () => {
  const js = read("assets/search-tab.js");
  assert.doesNotMatch(js, /HOLD_MS|pointerdown|is-holding|Nhấn giữ để nói|Hold to speak/);
  assert.match(js, /skw_recent_picks_v1/);
  assert.match(js, /e\.key\s*===\s*"\/"/);
  assert.match(js, /sd-btn-mic/);
  assert.match(js, /sd-help-footer/);
  assert.match(js, /tabLabel:\s*"Tìm"/);
  assert.match(js, /tabLabel:\s*"Search"/);
});

test("SKY-274: assistant-orb.css and search-orb.js are removed from repo and sw.js", () => {
  assert.equal(fs.existsSync(path.join(root, "assets/assistant-orb.css")), false);
  assert.equal(fs.existsSync(path.join(root, "assets/search-orb.js")), false);
  const sw = read("sw.js");
  assert.doesNotMatch(sw, /assistant-orb|search-orb/);
  assert.match(sw, /\.\/assets\/search-tab\.css/);
  assert.match(sw, /\.\/assets\/search-tab\.js/);
  assert.match(sw, /const CACHE_NAME = "skywardx-v3\.6-sky(?:27[4-9]|2[89]\d|[3-9]\d\d)-\d+";/);
  const hc = read("app/ui/help-chat.js");
  assert.doesNotMatch(hc, /quả cầu ánh sáng|glowing orb/);
});
