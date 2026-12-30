// SKY-239: the store of fetched files, app/core/packs.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
  assert.equal(w.asked.length, 1);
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
