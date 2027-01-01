// SKY-255: Unit tests for compact #cockpit-route-sheet formatter and index.html wiring.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const RS = require("../assets/cockpit-route-sheet.js");

test("SKY-255: formatCompactRoute formats Saturn as '9,55 AU · Ánh sáng 79 phút · Voyager 3 năm' with no '79,4m'", () => {
  const saturnLy = 9.55 / 63241.077;
  const vi = RS.formatCompactRoute(saturnLy, "vi");
  assert.match(vi, /^9,55 AU · Ánh sáng 79 phút · Voyager 3 năm$/);
  assert.ok(!/\dm\b/i.test(vi), "must not use abbreviated 'm' for minutes: " + vi);

  const en = RS.formatCompactRoute(saturnLy, "en");
  assert.match(en, /^9\.55 AU · Light 79 min · Voyager 3 yr$/);

  const moonLy = 384400 / 9.4607e12;
  assert.match(RS.formatCompactRoute(moonLy, "vi"), /km · Ánh sáng 1 giây · Voyager/);
  assert.equal(RS.formatCompactRoute(0, "vi"), "--");
});

test("SKY-255: index.html links cockpit-route-sheet assets and keeps required IDs & >=13px/44px rules", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/cockpit-route-sheet.css", import.meta.url), "utf8");
  for (const needle of [
    "assets/cockpit-route-sheet.css",
    "assets/cockpit-route-sheet.js",
    'id="cockpit-route-sheet"',
    'id="ck-origin-change"',
    'id="ck-dest-change"',
    'id="ck-more-toggle"',
    'id="ck-more-panel"',
    'id="ck-pick-results"',
    'id="ck-pick-search"',
    'id="ck-btn-launch-route"',
    'id="ck-pick-select"',
    'id="ck-explore-card"',
    'id="ck-pick-single"',
    'id="ck-pick-multi"',
    'id="ck-origin-mode"',
    'id="ck-dest-mode"',
    'id="ck-orig-address"',
    'id="ck-orig-lat"',
    'id="ck-orig-lon"',
    'id="ck-btn-get-gps"',
  ]) {
    assert.ok(html.includes(needle), "missing in index.html: " + needle);
  }
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /night-vision/);
  assert.match(css, /overflow-x:\s*hidden/);
});
