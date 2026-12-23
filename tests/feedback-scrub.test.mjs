// SKY-140c: the client's and the server's log scrubbing must agree, and feedback.html must post JSON.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");
const window = {};
vm.runInNewContext(read("app/core/scrub-log.js"), { window });
const server = await import("data:text/javascript;base64," + Buffer.from(read("worker/src/feedback.js")).toString("base64"));

const SECRETS = [
  "user@example.test", "Bearer abc.def-ghi", "eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl", "SKYW-ABCD-EFGH-JKLM",
  "sk_live_51H8abcdefgh", "goog_AbCdEfGh1234", "AIzaSyA-1234567890abcdefghij", "ya29.a0AfH6SMBx",
  "token=s3cr3t", "?code=4/0AX4XfW", "lat=21.02851", "\"lon\": 105.8", "21.028, 105.854", "10.7769°N", "105.85422",
  "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8",
];

test("both sides remove the same things", () => {
  for (const secret of SECRETS) {
    const input = `2026-12-23T10:11:12 TypeError: x (${secret}) @/index.html:12`;
    const out = window.SkyScrub(input);
    assert.equal(server.scrub(input), out, secret);
    const value = secret.replace(/^(\?code=|token=|lat=|"lon": |Bearer )/, "");
    assert.ok(!out.includes(value), `${secret} -> ${out}`);
    assert.match(out, /^2026-12-23T10:11:12 TypeError: x .*@\/index\.html:12$/);
  }
});

test("ordinary error text survives", () => {
  const text = "2026-12-23T10:11:12 TypeError: Cannot read properties of undefined (reading 'alt') @/assets/sky-webgl.js:1234";
  assert.equal(window.SkyScrub(text), text);
});

test("feedback.html posts JSON to /api/feedback, never no-cors, log attachment off by default", () => {
  const html = read("feedback.html");
  assert.match(html, /"\/api\/feedback"/);
  assert.doesNotMatch(html, /no-cors|data-netlify|form-urlencoded/);
  assert.doesNotMatch(html, /id="fb-log"[^>]*checked/);
});
