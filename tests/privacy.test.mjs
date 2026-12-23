// SKY-148: the privacy draft names every outside host the app sends requests to, in both languages.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const page = read("assets/privacy.html");
const [vi, en] = page.split('<section id="en"');

test("every host the app fetches data from is named", () => {
  const hosts = new Set();
  for (const f of ["index.html", "assets/live-data.js", "assets/spacecraft.js"]) {
    for (const m of read(f).matchAll(/["'`]https:\/\/((?:nominatim|gibs|sdo|services|celestrak)[a-z0-9.\-]*)/g)) hosts.add(m[1]);
  }
  assert.ok(hosts.size >= 5, [...hosts].join());
  for (const h of hosts) for (const part of [vi, en]) assert.ok(part.includes(h), h);
});

test("it is marked as a draft with legal points open, and the app links to it", () => {
  assert.match(vi, /Bản nháp[\s\S]*cần xác nhận pháp lý/);
  assert.match(en, /Draft awaiting[\s\S]*needs legal confirmation/);
  assert.match(read("index.html"), /id="privacy-link" href="\.\/assets\/privacy\.html"/);
  assert.ok(read("sw.js").includes('"./assets/privacy.html"'));
});

test("it matches the feedback store and does not promise that GPS coordinates stay put", () => {
  assert.doesNotMatch(page, /GPS coordinates are not sent|Toạ độ GPS không được gửi/);
  assert.match(vi, /Cloudflare D1[\s\S]*mã băm của IP[\s\S]*Chưa có xoá tự động/);
  assert.match(en, /Cloudflare D1[\s\S]*hash of the IP[\s\S]*no automatic deletion yet/i);
  // the rate limiter really does store a hash, and the form box starts unticked
  assert.match(read("worker/src/index.js"), /"fb:" \+ await sha256Hex\(/);
  assert.match(read("feedback.html"), /<input type="checkbox" id="fb-log" \/>/);
});

test("it says what happens to the microphone, since the app has voice commands", () => {
  assert.match(read("_headers"), /microphone=\(self\)/);
  assert.match(vi, /Giọng nói:[\s\S]*không ghi âm[\s\S]*máy chủ của hãng/);
  assert.match(en, /Voice:[\s\S]*records and stores nothing[\s\S]*maker's servers/);
});
