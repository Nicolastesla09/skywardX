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

// SKY-242
const moonFile = "assets/surface/moon/b.bin";
test("phone uses the live list, keeps it across restarts, and can use the older copy during a network outage", async () => {
  const d = device({ phone: [] });
  const get = d.window.fetch;
  d.window.fetch = (u) => u === "./assets/packs.json" ? new Response(manifest(bodies)) : get(u);
  d.net.files[moonFile] = "new";
  await d.P.download("surface-moon");
  assert.ok(d.kept.has("https://app.test/__sky/manifest"));
  const next = device({ phone: [], kept: d.kept });
  const fetchLocal = next.window.fetch;
  next.window.fetch = (u) => {
    if (u.startsWith("https:")) throw new TypeError("offline");
    return fetchLocal(u);
  };
  assert.equal((await next.P.status("surface-moon")).state, "full");
  assert.equal(await (await next.P.fetch(moonFile)).text(), "new");
  next.window.fetch = fetchLocal;
  next.P.forget();
  assert.equal((await next.P.status("surface-moon")).state, "part");
  next.net.up = false;
  assert.equal(await (await next.P.fetch(moonFile)).text(), "new");
  next.net.up = true;
  assert.equal(await (await next.P.fetch(moonFile)).text(), bodies[moonFile]);
  await rest();
  assert.equal((await next.P.status("surface-moon")).state, "full");
});

for (const phone of [null, []]) for (const subtle of [false, true]) {
  test(`a bad download retries once and Resume fetches just that file (phone=${!!phone}, hash=${subtle})`, async () => {
    const d = device({ phone });
    if (!subtle) d.window.crypto = undefined;
    await d.P.manifest();
    d.net.files[moonFile] = subtle ? "xxxxxx" : "b";
    await assert.rejects(d.P.download("surface-moon"), { code: "changed" });
    assert.equal(d.files().filter((f) => f === moonFile).length, 2);
    assert.equal((await d.P.status("surface-moon")).state, "part");
    d.asked.length = 0;
    d.net.files[moonFile] = bodies[moonFile];
    await d.P.download("surface-moon");
    assert.deepEqual(d.files(), [moonFile]);
  });
}

test("Check again reads actual bytes, even if the index and headers still look good", async () => {
  const d = device();
  await d.P.download("surface-moon");
  const key = "https://app.test/" + moonFile;
  d.kept.set(key, new Response("xxxxxx", { headers: d.kept.get(key).headers }));
  d.asked.length = 0;
  await d.P.check("surface-moon");
  assert.deepEqual(d.files(), [moonFile]);
  assert.equal(await d.kept.get(key).clone().text(), bodies[moonFile]);
  assert.equal((await d.P.status("surface-moon")).state, "full");
});

test("a missing page keeps a fully streamed pack resumable until the page is saved", async () => {
  const d = device();
  (await d.P.packs()).find(p => p.id === "surface-moon").code.push("starflight.html");
  await d.P.fetch(moonFile);
  await d.P.fetch("assets/surface/moon/a.bin");
  await rest();
  await assert.rejects(d.P.download("surface-moon"), { code: "status" });
  assert.equal((await d.P.status("surface-moon")).state, "part");
  d.net.files["starflight.html"] = "<html></html>";
  d.asked.length = 0;
  await d.P.download("surface-moon");
  assert.deepEqual(d.files(), ["starflight.html"]);
  assert.equal((await d.P.status("surface-moon")).state, "full");
});

test("a malformed live list never replaces a usable phone list", async () => {
  const d = device({ phone: [] });
  await d.P.download("surface-moon");
  const next = device({ kept: d.kept, phone: [] });
  next.window.fetch = () => new Response('{"v":1,"packs":[{"id":"bad","f":{"a":"broken"}}]}');
  assert.equal((await next.P.status("surface-moon")).state, "full");
});

test("every surface and far-star pack includes the core flight graph, worker, lazy scripts and models", async () => {
  const { P, window } = device();
  window.fetch = () => new Response(read("assets/packs.json"));
  const ids = (await P.packs()).map(p => p.id).filter(id => /^(surface-|stars-far)/.test(id));
  assert.ok(ids.includes("surface-moon") && ids.includes("stars-far"));
  for (const id of ids) {
    const files = new Set(await P.codeFor([id]));
    for (const path of ["starflight.html", "assets/films/hd.js", "assets/starflight/main.mjs", "assets/starflight/ground-worker.js",
      "assets/starflight/cockpit/cockpit-lo.skc", "assets/starflight/cockpit/cockpit.skc", "assets/starflight/fleet/rig.json",
      "assets/starflight/living.mjs", "assets/starflight/data/stars.bin", "assets/dso/M42-s.webp"]) {
      assert.ok(files.has("./" + path), id + " needs " + path);
    }
  }
  for (const id of ["lab", "workshop"]) {
    const files = await P.codeFor([id]);
    for (const path of ["lab.html", "assets/lab/ship/model.js", "assets/explore/data/p_apollo11.bin", "assets/starflight/pacific.mjs"]) {
      assert.ok(files.includes("./" + path), id + " needs " + path);
    }
  }
});

test("an older phone stamp with the right hash but a short body is replaced while online", async () => {
  const d = device({ phone: [] });
  const key = "https://app.test/" + moonFile;
  d.kept.set(key, new Response("b", { headers: { "X-Sky-Hash": hash(bodies[moonFile]), "X-Sky-Bytes": "1" } }));
  assert.equal(await (await d.P.fetch(moonFile)).text(), bodies[moonFile]);
  assert.deepEqual(d.files(), [moonFile]);
});

test("concurrent downloads keep both page lists and completion flags", async () => {
  const d = device();
  const packs = await d.P.packs();
  packs.find(p => p.id === "surface-moon").code.push("starflight.html");
  packs.find(p => p.id === "film-x").code.push("films.html");
  d.net.files["starflight.html"] = "flight";
  d.net.files["films.html"] = "film";
  await Promise.all([d.P.download("surface-moon"), d.P.download("film-x")]);
  const saved = await d.kept.get("https://app.test/__sky/kept").clone().json();
  assert.deepEqual(saved.code.sort(), ["./films.html", "./starflight.html"]);
  for (const id of ["surface-moon", "film-x"]) assert.equal((await d.P.status(id)).state, "full");
});
