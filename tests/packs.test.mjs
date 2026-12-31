// SKY-239: the store of fetched files, app/core/packs.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { buildPacks } from "../tools/build-packs.mjs";
import { APP_KEEPS, includeAsset } from "../tools/build-profile.mjs";
import vm from "node:vm";

const code = readFileSync(new URL("../app/core/packs.js", import.meta.url), "utf8");
function world({ files = {}, connection } = {}) {
  const kept = new Map(), local = new Map(), asked = [];
  const cache = { match: async (k) => kept.get(k)?.clone(), put: async (k, r) => void kept.set(k, r), delete: async (k) => kept.delete(k) };
  const window = { asked, kept, Response, navigator: { connection }, SkySite: { origin: "https://site.test" },
    caches: { open: async () => cache },
    localStorage: { getItem: (k) => local.get(k) ?? null, setItem: (k, v) => local.set(k, v) },
    fetch: async (u) => { asked.push(u); return u in files ? new Response(files[u]) : new Response("", { status: 404 }); } };
  window.window = window;
  vm.runInNewContext(code, window);
  return window;
}
const rest = () => new Promise((ok) => setTimeout(ok, 20));

test("a file is fetched once and then comes from the kept copy", async () => {
  const w = world({ files: { "./assets/surface/a.bin": "abc" } });
  assert.equal(await (await w.SkyPacks.fetch("./assets/surface/a.bin")).text(), "abc");
  await rest();
  assert.equal(await (await w.SkyPacks.fetch("assets/surface/a.bin")).text(), "abc");
  assert.deepEqual(w.asked.filter((u) => u !== "./assets/packs.json"), ["./assets/surface/a.bin"]);
  assert.equal(JSON.stringify(await w.SkyPacks.used()), '{"files":1,"bytes":3}');
});

test("a bad answer is an error and is not kept", async () => {
  const w = world();
  await assert.rejects(w.SkyPacks.fetch("assets/surface/none.bin"), /404/);
  assert.equal(w.kept.size, 0);
});

test("over the ceiling the least recently used file leaves", async () => {
  const w = world({ files: { "./assets/a": "aaaa", "./assets/b": "bbbb", "./assets/c": "cccc" } });
  w.SkyPacks.ceiling = 9;
  for (const f of ["a", "b"]) { await w.SkyPacks.fetch("assets/" + f); await rest(); }
  await w.SkyPacks.fetch("assets/a"); await rest();
  await w.SkyPacks.fetch("assets/c"); await rest();
  assert.deepEqual([...w.kept.keys()].sort(), ["/assets/a", "/assets/c"]);
});

test("nothing is fetched ahead on a metered or slow connection", async () => {
  const files = { "./assets/a": "a", "./assets/b": "b" };
  assert.equal(await world({ files, connection: { saveData: true } }).SkyPacks.ahead(["assets/a"]), 0);
  assert.equal(await world({ files, connection: { effectiveType: "2g" } }).SkyPacks.ahead(["assets/a"]), 0);
  assert.equal(await world({ files }).SkyPacks.ahead(["assets/a", "assets/b", "assets/none"]), 2);
});

/* ---- the list of the large files ---- */
const root = new URL("../", import.meta.url);
const read = (f) => readFileSync(new URL(f, root));
const listed = () => JSON.parse(read("assets/packs.json")).packs.flatMap((p) => Object.entries(p.f).flatMap(([dir, rows]) =>
  rows.split(";").map((r) => ({ pack: p.id, path: dir + r.split(",")[0], hash: r.split(",")[1], bytes: parseInt(r.split(",")[2], 36) }))));

test("assets/packs.json is up to date (run node tools/build-packs.mjs)", () => {
  assert.equal(read("assets/packs.json").toString(), buildPacks());
});

test("every large file is in exactly one pack, with its size; the list stays small and the shell files exist", () => {
  const walk = (dir) => !existsSync(new URL(dir, root)) ? [] : readdirSync(new URL(dir, root), { withFileTypes: true })
    .flatMap((e) => e.isDirectory() ? walk(dir + e.name + "/") : /\.(js|md)$/.test(e.name) ? [] : [dir + e.name]);
  const files = listed(), want = ["films/data", "lab/ship/data", "audio/stories", "surface", "stars/gaia"].flatMap((d) => walk(`assets/${d}/`));
  assert.deepEqual(files.map((f) => f.path).sort(), want.sort());
  for (const f of files.slice(0, 50)) assert.equal(f.bytes, read(f.path).length, f.path);
  assert.ok(read("assets/packs.json").length < 200e3);
  const json = JSON.parse(read("assets/packs.json"));
  assert.ok(json.packs.every((p) => Object.values(p.f).join(";").split(";").length <= 2000), "up to 2,000 files a pack");
  for (const p of json.packs) for (const u of p.code || []) {
    assert.ok(existsSync(new URL(u, root)), u);
    assert.ok(!u.startsWith("assets/") || includeAsset("/repo/" + u, "core"), u + " is published");
  }
});

/* ---- whole packs ---- */
const hash = (text) => createHash("sha256").update(text).digest("hex").slice(0, 8);
const bodies = { "assets/surface/moon/a.bin": "aaaa", "assets/surface/moon/b.bin": "bbbbbb", "assets/films/data/c.bin": "cc", "assets/films/data/s.bin": "s" };
function manifest(files) {
  const rows = (names) => names.map((n) => [n.split("/").pop(), hash(files[n]), files[n].length.toString(36)].join(",")).join(";");
  return JSON.stringify({ v: 1, packs: [
    { id: "films-common", vi: "Chung", en: "Shared", shared: 1, f: { "assets/films/data/": rows(["assets/films/data/s.bin"]) } },
    { id: "film-x", vi: "Phim", en: "Film", need: ["films-common"], f: { "assets/films/data/": rows(["assets/films/data/c.bin"]) } },
    { id: "surface-moon", vi: "Mặt Trăng", en: "Moon", f: { "assets/surface/moon/": rows(["assets/surface/moon/a.bin", "assets/surface/moon/b.bin"]) } },
  ] });
}
/* a whole store: a cache with keys, the list, and a network that can be cut */
function device({ files = { ...bodies }, kept = new Map(), phone = null, room = Infinity } = {}) {
  const asked = [], net = { up: true, files };
  const key = (k) => "https://app.test" + k;
  const cache = {
    match: async (k) => kept.get(key(k))?.clone(),
    put: async (k, r) => { if (!k.startsWith("/__sky/") && [...kept.keys()].filter((x) => !x.includes("__sky")).length >= room) throw new Error("quota"); kept.set(key(k), r); },
    delete: async (k) => kept.delete(key(k)),
    keys: async () => [...kept.keys()].map((url) => ({ url })),
  };
  const window = { Response, URL: Object.assign(class extends URL {}, { createObjectURL: () => "blob:x" }), AbortController, setTimeout, clearTimeout, crypto: globalThis.crypto,
    navigator: {}, SkySite: { origin: "https://site.test" }, caches: { open: async () => cache },
    fetch: async (u) => {
      const path = String(u).replace(/^(\.\/|https:\/\/site\.test\/)/, "");
      asked.push(path);
      if (path === "assets/packs.json") return new Response(manifest(net.files));
      if (!net.up) throw new TypeError("offline");
      return path in net.files ? new Response(net.files[path]) : new Response("", { status: 404 });
    } };
  window.window = window;
  vm.runInNewContext(phone ? code.replace("var APP = null;", `var APP = ${JSON.stringify(phone)};`) : code, window);
  return { window, P: window.SkyPacks, asked, net, kept, files: () => asked.filter((p) => p !== "assets/packs.json"),
    stored: () => [...kept.keys()].filter((k) => !k.includes("__sky")).map((k) => k.slice("https://app.test/".length)).sort() };
}

test("a pack is downloaded with what it needs, says so, and goes away again", async () => {
  const d = device(), seen = [];
  const done = await d.P.download("film-x", (at) => seen.push(at.done));
  assert.deepEqual([done.have, done.total, done.size], [2, 2, 3]);
  assert.equal(seen.at(-1), 3);
  assert.equal((await d.P.status("film-x")).state, "full");
  assert.equal((await d.P.status("surface-moon")).state, "none");
  await d.P.remove("film-x");
  assert.deepEqual(d.stored(), []);
  assert.equal((await d.P.status("film-x")).state, "none");
});

test("the network goes in the middle of a pack: what came stays, the rest goes on later, nothing claims to be whole", async () => {
  const d = device();
  const get = d.window.fetch;
  d.window.fetch = async (u, how) => { if (String(u).endsWith("b.bin")) throw new TypeError("offline"); return get(u, how); };
  await assert.rejects(d.P.download("surface-moon"), (e) => e.code === "offline");
  assert.deepEqual(d.stored(), ["assets/surface/moon/a.bin"]);
  assert.equal((await d.P.status("surface-moon")).state, "part");
  d.window.fetch = get; d.asked.length = 0;
  await d.P.download("surface-moon");
  assert.deepEqual(d.files(), ["assets/surface/moon/b.bin"]);
  assert.equal((await d.P.status("surface-moon")).state, "full");
});

test("a release changes one file of a kept pack: only that file is fetched again", async () => {
  const d = device();
  await d.P.download("surface-moon");
  const next = device({ kept: d.kept, files: { ...bodies, "assets/surface/moon/b.bin": "B2" } });
  await next.P.prune();
  assert.deepEqual(next.stored(), ["assets/surface/moon/a.bin"]);
  assert.equal((await next.P.status("surface-moon")).state, "part");
  await next.P.download("surface-moon");
  assert.deepEqual(next.files(), ["assets/surface/moon/b.bin"]);
});

test("a file of another version than the list names is not kept under its name", async () => {
  const d = device();
  await d.P.manifest();
  d.net.files = { ...bodies, "assets/films/data/c.bin": "new" };
  await assert.rejects(d.P.download("film-x"), (e) => e.code === "changed");
  assert.ok(!d.stored().includes("assets/films/data/c.bin"));
});

test("kept packs never leave because of the ceiling, streamed files do", async () => {
  const d = device();
  await d.P.download("surface-moon");
  d.P.trimAfter = 0;
  await d.P.setCeiling(1);
  for (const f of ["assets/films/data/s.bin", "assets/films/data/c.bin"]) { await d.P.fetch(f); await rest(); await rest(); }
  assert.deepEqual(d.stored(), ["assets/films/data/c.bin", "assets/surface/moon/a.bin", "assets/surface/moon/b.bin"]);
});

test("a full or refused store: everything still streams, and a download says why it stops", async () => {
  const d = device({ room: 0 });
  assert.equal(await (await d.P.fetch("assets/films/data/c.bin")).text(), "cc");
  await assert.rejects(d.P.download("film-x"), (e) => e.code === "full");
  const shut = device();
  shut.window.caches.open = async () => { throw new Error("private window"); };
  assert.equal(await (await shut.P.fetch("assets/films/data/c.bin")).text(), "cc");
  await assert.rejects(shut.P.download("film-x"), (e) => e.code === "refused");
});

test("the same file asked twice at once is one request", async () => {
  const d = device();
  await Promise.all([d.P.fetch("assets/films/data/c.bin"), d.P.fetch("assets/films/data/c.bin")]);
  assert.deepEqual(d.files(), ["assets/films/data/c.bin"]);
});

test("in the phone app large files come from the site, the small maps from inside", async () => {
  const inside = "assets/films/data/c.bin";
  const d = device({ phone: [inside] });
  assert.equal(d.P.url("assets/surface/moon/a.bin"), "https://site.test/assets/surface/moon/a.bin");
  assert.equal(d.P.url(inside), "./" + inside);
  assert.equal(await d.P.src(inside), "./" + inside);
  assert.equal(await d.P.src("assets/surface/moon/a.bin"), "blob:x");
  d.net.up = false;
  assert.equal(await d.P.src("assets/surface/moon/b.bin", inside), "./" + inside);
  await assert.rejects(d.P.src("assets/surface/moon/b.bin"));
});

test("the phone app has none of the large files but the voyage's small maps", () => {
  for (const rel of ["films/data/universe-web.bin", "films/data/hd/earth-day_4k.webp", "lab/ship/data/model.bin", "surface/moon/0/0.webp", "surface", "stars/gaia/x.bin", "audio/stories/vi-0.mp3"]) {
    assert.equal(includeAsset("/repo/assets/" + rel, "core", { isMobile: true }), false, rel);
    assert.equal(includeAsset("/repo/assets/" + rel, "core"), true, rel + " on the web");
  }
  for (const path of APP_KEEPS) {
    assert.ok(existsSync(new URL(path, root)), path);
    assert.equal(includeAsset("/repo/" + path, "core", { isMobile: true }), true, path);
  }
  // every _2k map the voyage draws is one of them
  for (const [, name] of read("assets/starflight/worlds.mjs").toString().matchAll(/hd \+ "([a-z-]+)" \+ big/g)) assert.ok(APP_KEEPS.includes(`assets/films/data/hd/${name}_2k.webp`), name);
  assert.match(read("mobile/build.mjs").toString(), /replaceIn\("www\/app\/core\/packs\.js", "var APP = null;"/);
  assert.match(read("_headers").toString(), /\/assets\/films\/data\/\*\n  Access-Control-Allow-Origin: \*/);
});

test("files kept while the store is still looking at what it holds are not counted as lost", async () => {
  const d = device();
  const cache = await d.window.caches.open(), keys = cache.keys;
  cache.keys = async () => { const snapshot = await keys(); await new Promise((ok) => setTimeout(ok, 60)); return snapshot; };
  const looking = d.P.used();
  await new Promise((ok) => setTimeout(ok, 10));
  await d.P.fetch("assets/films/data/c.bin");
  await rest();
  await looking;
  await new Promise((ok) => setTimeout(ok, 300));
  assert.equal((await d.P.used()).files, 1);
});
