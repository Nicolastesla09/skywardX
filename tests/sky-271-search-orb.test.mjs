import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

test("SKY-271: index.html restores #btn-ask orb between eastern and news tabs", () => {
  const html = read("index.html");
  assert.match(html, /href="\.\/assets\/assistant-orb\.css"/);
  assert.match(html, /src="\.\/assets\/search-orb\.js"/);
  const east = html.indexOf('data-tab="eastern"');
  const orb = html.indexOf('id="btn-ask"');
  const news = html.indexOf('data-tab="news"');
  assert.ok(east > 0 && orb > east && news > orb, "orb must sit between Tử Vi and Thông Báo");
  assert.match(html, /aria-label="Tìm kiếm\. Nhấn giữ để nói"/);
  // Top search bar IDs remain callable in DOM
  assert.match(html, /id="sky-search-bar-wrap"/);
  assert.match(html, /id="btn-open-search"/);
  assert.match(html, /id="btn-help-chat"/);
});

test("SKY-271: assistant-orb.css shows 56px orb at all sizes, hides top bar with zero gap, supports night/reduced/hidden", () => {
  const css = read("assets/assistant-orb.css");
  assert.match(css, /width:\s*56px;\s*\r?\n\s*height:\s*56px;/);
  assert.doesNotMatch(css, /@media\s*\(min-width:\s*1024px\)\s*\{\s*\.nav-ask\s*\{\s*display:\s*none/);
  assert.match(css, /#sky-search-bar-wrap\s*\{[\s\S]*?height:\s*0\s*!important;/);
  assert.match(css, /data-tab-hidden="1"[\s\S]*?animation-play-state:\s*paused/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /\.night-vision \.nav-ask/);
  assert.match(css, /\.phone-shell\.immersive #app-bottom-nav \.nav-ask/);
  assert.match(css, /\.phone-shell\.ar-full #app-bottom-nav \.nav-ask/);
});

test("SKY-271: search-orb.js defines tap/hold/swipe/key/recent/VI-EN behaviors", () => {
  const js = read("assets/search-orb.js");
  assert.match(js, /HOLD_MS\s*=\s*400/);
  assert.match(js, /Tìm kiếm\. Nhấn giữ để nói/);
  assert.match(js, /Search\. Hold to speak/);
  assert.match(js, /skw_recent_picks_v1/);
  assert.match(js, /e\.key\s*===\s*"\/"/);
  assert.match(js, /visibilitychange/);
  assert.match(js, /sd-btn-mic/);
  assert.match(js, /sd-btn-help/);
});

test("SKY-271: voice-control.js and help-chat.js respect SkySearchOrb and updated copy", () => {
  const vc = read("app/ui/voice-control.js");
  assert.match(vc, /!window\.SkySearchOrb/);
  const hc = read("app/ui/help-chat.js");
  assert.match(hc, /quả cầu ánh sáng/);
  assert.match(hc, /glowing orb/);
});
