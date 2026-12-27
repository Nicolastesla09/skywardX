// SKY-140b: Pages function, build targets, site address and CSP.
import test from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = name => readFileSync(path.join(root, name), "utf8");

// The function file is an ES module outside any package.json; load its text so the test does not
// depend on how Node classifies it.
async function pagesFunction() {
  return import("data:text/javascript;base64," + Buffer.from(read("functions/api/[[path]].js")).toString("base64"));
}

test("the Pages function passes the request to the Worker untouched and keeps its answer", async () => {
  const { onRequest } = await pagesFunction();
  let seen;
  const answer = new Response(null, { status: 302, headers: [["Location", "https://accounts.google.com/x"], ["Set-Cookie", "a=1"], ["Set-Cookie", "b=2"]] });
  const request = new Request("https://site.test/api/auth/google/start?x=1", {
    method: "POST", body: "{\"a\":1}",
    headers: { Origin: "https://site.test", Cookie: "skyw_session=t", "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.9" },
  });
  const res = await onRequest({ request, env: { API: { fetch: async r => { seen = r; return answer; } } } });
  assert.equal(res, answer);
  assert.deepEqual(res.headers.getSetCookie(), ["a=1", "b=2"]);
  assert.equal(seen.url, request.url);
  assert.equal(seen.method, "POST");
  assert.equal(seen.redirect, "manual");
  for (const h of ["Origin", "Cookie", "Content-Type", "CF-Connecting-IP"]) assert.equal(seen.headers.get(h), request.headers.get(h), h);
  assert.equal(await seen.text(), "{\"a\":1}");
});

test("a missing or failing binding is a clean JSON 503", async () => {
  const { onRequest } = await pagesFunction();
  const request = new Request("https://site.test/api/session");
  for (const env of [{}, { API: { fetch: async () => { throw Error("boom"); } } }]) {
    const res = await onRequest({ request, env });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("Cache-Control"), "no-store");
    assert.deepEqual(await res.json(), { ok: false, error: "unavailable" });
  }
});

function siteConfig(location, build = "") {
  const window = { location };
  vm.runInNewContext(read("app/core/site-config.js").replace('var BUILD = "";', `var BUILD = "${build}";`), { window });
  return window.SkySite.origin;
}

test("SkySite.origin: build value, else the page's own https address, else unknown", () => {
  const at = (protocol, hostname) => ({ protocol, hostname, origin: `${protocol}//${hostname}` });
  assert.equal(siteConfig(at("https:", "skywardx.pages.dev")), "https://skywardx.pages.dev");
  assert.equal(siteConfig(at("https:", "localhost")), "");
  assert.equal(siteConfig(at("http:", "192.168.1.2")), "");
  assert.equal(siteConfig(at("file:", "")), "");
  assert.equal(siteConfig(at("https:", "localhost"), "https://skywardx.pages.dev"), "https://skywardx.pages.dev");
});

test("build targets: Cloudflare by default, Netlify keeps its proxy, stale files go, bad origins fail", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "sky-build-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const name of ["index.html", "refresh.html", "feedback.html", "explore.html", "journey.html", "starflight.html", "films.html", "lab.html", "nebula.html", "404.html", "app", "manifest.json", "sw.js", "LICENSE", "_headers", "tools/build-site.mjs", "tools/build-profile.mjs"]) {
    cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
  }
  cpSync(path.join(root, "assets/news.json"), path.join(dir, "assets/news.json"));
  const env = { ...process.env, PUBLIC_SITE_ORIGIN: "", SKYWARD_API_ORIGIN: "", SKYWARD_BUILD_PROFILE: "" };
  const build = (args = [], extra = {}) => execFileSync(process.execPath, ["tools/build-site.mjs", ...args], { cwd: dir, env: { ...env, ...extra }, stdio: "pipe" });
  const dist = name => path.join(dir, "dist", name);

  const previews = () => [...readFileSync(dist("index.html"), "utf8").matchAll(/(?:og|twitter):image" content="([^"]*)"/g)].map((m) => m[1]);
  build();
  assert.deepEqual(previews(), Array(2).fill("https://skywardx.pages.dev/assets/og/skywardx-og.jpg"));
  assert.equal(existsSync(dist("explore.html")), false, "core build archives explore.html");
  assert.equal(existsSync(dist("journey.html")), false, "core build archives journey.html");
  assert.equal(existsSync(dist("starflight.html")), true, "core build keeps starflight.html");
  build([], { SKYWARD_BUILD_PROFILE: "full" });
  assert.equal(existsSync(dist("explore.html")), true, "full build includes explore.html");
  assert.equal(existsSync(dist("journey.html")), true, "full build includes journey.html");
  build();
  writeFileSync(dist("stale.txt"), "old");
  build();
  assert.equal(existsSync(dist("stale.txt")), false);
  assert.equal(existsSync(dist("_redirects")), false);
  assert.equal(existsSync(dist("404.html")), true);
  assert.equal(existsSync(dist("functions")), false, "server code is never published");
  assert.deepEqual(JSON.parse(readFileSync(dist("_routes.json"), "utf8")), { version: 1, include: ["/api/*"], exclude: [] });

  build(["netlify"], { SKYWARD_API_ORIGIN: "https://api.example.test", PUBLIC_SITE_ORIGIN: "https://site.example.test" });
  assert.equal(readFileSync(dist("_redirects"), "utf8"), "/api/*  https://api.example.test/api/:splat  200!\n");
  assert.equal(existsSync(dist("_routes.json")), false);
  assert.match(readFileSync(dist("app/core/site-config.js"), "utf8"), /var BUILD = "https:\/\/site\.example\.test";/);
  assert.match(readFileSync(dist("index.html"), "utf8"), /property="og:url" content="https:\/\/site\.example\.test\/"/);

  assert.deepEqual(previews(), Array(2).fill("https://site.example.test/assets/og/skywardx-og.jpg"));

  for (const bad of ["http://a.test", "https://a.test/", "a.test"]) {
    assert.throws(() => build([], { PUBLIC_SITE_ORIGIN: bad }), undefined, bad);
    assert.throws(() => build([], { SKYWARD_API_ORIGIN: bad }), undefined, bad);
  }
});

test("no shipped file points at the deleted Netlify site", () => {
  for (const name of ["index.html", "feedback.html", "404.html", "sw.js", "_headers", "mobile/build.mjs", "mobile/app.mjs", "worker/wrangler.toml", "worker/src/index.js"]) {
    assert.doesNotMatch(read(name), /netlify\.app/, name);
  }
});

test("CSP allows exactly the added hosts for cloud pictures and address search", () => {
  const csp = read("_headers").match(/Content-Security-Policy: (.*)/)[1];
  const directive = name => csp.split(";").map(d => d.trim().split(/\s+/)).find(d => d[0] === name).slice(1);
  for (const host of ["https://gibs.earthdata.nasa.gov", "https://nominatim.openstreetmap.org"]) {
    assert.ok(directive("connect-src").includes(host), host);
    assert.ok(!directive("img-src").includes(host), host);
  }
});

test("the alternative static-assets config cannot reach the production Worker or database", () => {
  const prod = read("worker/wrangler.toml"), alt = read("worker/wrangler.assets.toml");
  const id = prod.match(/database_id = "([0-9a-f-]{36})"/)[1];
  assert.doesNotMatch(alt, new RegExp(id));
  assert.match(alt, /^name = "skywardx-web"$/m);
  assert.doesNotMatch(prod, /^\[assets\]/m, "plain `wrangler deploy` must not start publishing the site");
  const staging = prod.slice(prod.indexOf("[env.staging]"));
  assert.doesNotMatch(staging, new RegExp(id));
  assert.doesNotMatch(staging, /skywardx\.pages\.dev/);
});
