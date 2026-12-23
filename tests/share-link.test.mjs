// SKY-145: share links carry only an object id, a UTC time and a view.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const S = require("../app/core/share-link.js");
const known = (id) => ["Jupiter", "M31", "Sirius"].includes(id);
const ms = Date.UTC(2026, 0, 1, 13, 0);

test("a built link round-trips and holds nothing but obj, t and view", () => {
  const url = S.build({ base: "https://example.test/", id: "Jupiter", ms: ms + 42000, mode: "dome2d", knownId: known, lat: 10.8, place: "TP.HCM", token: "x" });
  assert.equal(url, "https://example.test/?obj=Jupiter&t=2026-01-01T13:00Z&view=dome2d");
  assert.deepEqual(S.parse(new URL(url).search, known), { id: "Jupiter", ms, mode: "dome2d" });
});

test("anything outside the allowlist is ignored", () => {
  assert.equal(S.parse("?lat=10&lon=106&token=abc&dob=2000-01-01&auth=ok&debug=1", known), null);
  assert.equal(S.parse("?obj=<script>&t=yesterday&view=admin", known), null);
  assert.equal(S.parse("?obj=Nope", known), null);
  assert.equal(S.parse("?t=1899-12-31T23:59Z", known), null);
  assert.equal(S.parse("?t=2101-01-01T00:00Z", known), null);
  assert.equal(S.parse("?t=2026-02-31T10:00Z", known), null);
  assert.equal(S.parse("?t=2026-01-01T13:00:00%2B07:00", known), null);
  assert.deepEqual(S.parse("?obj=M31&lat=1", known), { id: "M31" });
});

test("no public address, no link", () => {
  const at = (protocol, hostname, pathname = "/", origin = protocol + "//" + hostname) => ({ location: { protocol, hostname, pathname, origin } });
  assert.equal(S.siteBase(at("http:", "example.test")), "");
  assert.equal(S.siteBase(at("https:", "localhost")), "");
  assert.equal(S.siteBase(at("https:", "127.0.0.1")), "");
  assert.equal(S.siteBase(at("file:", "")), "");
  assert.equal(S.siteBase(at("https:", "example.test", "/index.html")), "https://example.test/");
  assert.equal(S.siteBase(at("https:", "user.github.io", "/Skyward/")), "https://user.github.io/Skyward/");
  assert.equal(S.siteBase({ ...at("https:", "localhost"), SkySite: { origin: "https://pub.test" } }), "https://pub.test/");
  assert.equal(S.siteBase({ ...at("https:", "other.test"), SkySite: { origin: "" } }), "https://other.test/");
  assert.equal(S.siteBase({ ...at("https:", "other.test"), SkySite: { origin: "javascript:alert(1)" } }), "");
  assert.equal(S.build({ base: "", id: "Jupiter", ms, mode: "dome2d", knownId: known }), "");
});

test("strip removes only our keys", () => {
  assert.equal(S.strip("https://x.test/?debug=1&obj=M31&t=2026-01-01T13:00Z&view=dome2d#preset=abc"), "/?debug=1#preset=abc");
});
