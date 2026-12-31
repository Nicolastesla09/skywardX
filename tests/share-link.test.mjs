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

test("SKY-246: the selected map card and virtual camera round-trip without observer data", () => {
  const scene = S.mapView({
    level: "local", selectedId: "", uniSel: { id: "M31", vi: "Thiên hà Tiên Nữ" },
    camLon: -14.12501, camLat: 35.123456, dist: 22.125, lat: 12, lon: 108, profile: { name: "private" },
  });
  const url = S.build({ ...scene, base: "https://example.test/", mode: "system3d", ms, knownId: known });
  const parsed = S.parse(new URL(url).search, known);
  assert.deepEqual(parsed, { id: "M31", mode: "system3d", level: "local", camera: [345.875, 35.123, 22.125], ms });
  assert.equal(S.strip(url + "&debug=1#here"), "/?debug=1#here");
  assert.equal(S.mapView({ uniSel: { id: "you", you: true } }).id, "");
  assert.equal(S.mapView({ selectedId: "Moon" }).id, "Moon");
});

test("SKY-246: map-only identifiers require both a valid map and a catalog match", () => {
  for (const id of ["G:NGC1234", "moon:Europa", "sw:C/1995 O1", "XH:TRAPPIST-1"]) {
    const sample = { base: "https://example.test/", mode: "system3d", level: "solar", id, knownId: v => v === id };
    const search = new URL(S.build(sample)).search;
    assert.equal(S.parse(search, sample.knownId).id, id);
    assert.equal(S.parse(search, known).id, undefined);
    assert.equal(S.parse(search.replace("system3d", "dome2d"), sample.knownId).id, undefined);
  }
  for (const camera of ["", "1,,2", "-1,0,3", "12,91,5", "0,1,0", "4,0,1e308", "8,3,4,5", "1,2,Infinity"]) {
    assert.deepEqual(S.parse("?view=system3d&lv=solar&cam=" + camera, known), { mode: "system3d", level: "solar" });
  }
  assert.deepEqual(S.parse("?view=system3d&lv=__proto__&cam=1,2,3&obj=token:secret", () => true), { mode: "system3d" });
  assert.deepEqual(S.parse("?view=dome2d&lv=local&cam=1,2,3", known), { mode: "dome2d" });
});

test("SKY-246: map cards resolve to catalogue records, never free text", () => {
  const card = { id: "M31" }, moon = { id: "Europa", parent: "Jupiter" }, host = { name: "Star", pc: 100 };
  const win = {
    SkyCosmicMap: { levelItems: () => [card, { id: "you", you: true }], findGalaxy: () => null },
    SkyMoons: { byId: id => id === moon.id ? moon : null },
    SkySmallWorlds: { find: () => ({ id: "sw:1P" }) },
    SkyExo: { store: () => ({ hosts: [host] }), idOf: name => name, distLy: h => h.pc * 3.26 },
    SkyExoView: { uniHost: h => ({ id: "XH:" + h.name }) },
  };
  assert.deepEqual(S.mapItem(win, "local", "M31"), { card });
  assert.deepEqual(S.mapItem(win, "solar", "moon:Europa"), { moon });
  assert.deepEqual(S.mapItem(win, "solar", "sw:1P"), { world: { id: "sw:1P" } });
  assert.equal(S.mapItem(win, "galaxy", "XH:Star").card.id, "XH:Star");
  for (const [level, id] of [["earth", "you"], ["local", "x"], ["neigh", "XH:Star"], ["solar", "moon:x"], ["solar", "sw:x"]]) {
    assert.equal(S.mapItem(win, level, id), null);
  }
});
