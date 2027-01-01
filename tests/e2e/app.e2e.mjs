// SKY-025 browser smoke test: the five app tabs, the Physics Lab and the
// signed-in account screen, against a mocked API.
//
// Run:  node --test tests/e2e/app.e2e.mjs
// Needs Playwright with a Chromium build (`require("playwright")`). Skips when absent,
// so it stays out of the fast unit gate (`tests/*.test.mjs`).
//
// The API is mocked with page.route: this checks what the client renders, not what the
// Worker allows. Server-side gating is covered by worker/test/*.test.mjs.
//
// Parallel CI jobs: SKY_E2E_SHARD="2/4" runs job 2 of 4. The Nth test in this file (counting every test(), in file
// order) belongs to job (N mod 4)+1, so each test runs in exactly one job, none twice, none dropped. Unset (the normal
// local run): every test runs. Each job prints "e2e shard i/n: k of T tests"; the k of all jobs add up to T.
import nodeTest from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL, fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
let chromium = null;
try { ({ chromium } = require("playwright")); } catch { /* skip below */ }
// SKY-086: a first visit follows the device language; the tests read Vietnamese labels, so every page is vi-VN
if (chromium) {
  const launch0 = chromium.launch.bind(chromium);
  const vi = (o) => Object.assign({ locale: "vi-VN" }, o || {});
  chromium = { launch: async (...a) => {
    const b = await launch0(...a);
    const np = b.newPage.bind(b), nc = b.newContext.bind(b);
    b.newPage = (o) => np(vi(o)); b.newContext = (o) => nc(vi(o));
    return b;
  } };
}
const SHARD = (() => {
  const raw = process.env.SKY_E2E_SHARD;
  if (!raw) return null;
  const m = /^(\d+)\/(\d+)$/.exec(raw), job = m ? Number(m[1]) : 0, jobs = m ? Number(m[2]) : 0;
  if (!m || jobs < 1 || job < 1 || job > jobs) throw new Error('e2e: SKY_E2E_SHARD must look like "2/4" (job/jobs), got "' + raw + '"');
  return { job, jobs };
})();
let testsSeen = 0, testsRun = 0;
const test = (...args) => {
  const n = testsSeen++;
  if (SHARD && n % SHARD.jobs !== SHARD.job - 1) return undefined;   // another job runs this one
  testsRun++;
  return nodeTest(...args);
};
const skip = chromium ? false : "playwright is not installed";
// SKY-149: in CI a skipped browser suite would look green, so a missing Playwright is a failure there
if (skip && process.env.CI) throw new Error("e2e: playwright is not installed, so every browser test would be skipped");

const APP = pathToFileURL(fileURLToPath(new URL("../../index.html", import.meta.url))).href + "?debug=1";

/* A tiny static server for tests that reload the app and depend on localStorage surviving it.
   On file:// Chromium sometimes drops the whole localStorage of the previous page when it navigates (seen in about
   half the runs of SKY-048: 5 keys before, 0 after); over http, as on the real https site and in Capacitor, it never did
   (0 of 10). Only paths inside the repository are served. */
// `api`: (Request) => Response for /api/*. Without one, nobody is signed in.
const nobody = () => Response.json({ ok: true, authenticated: false, now: Date.now() });
async function serveRepo({ api = nobody } = {}) {
  const http = await import("node:http"), fs = await import("node:fs/promises"), path = await import("node:path");
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".webmanifest": "application/manifest+json" };
  const srv = http.createServer(async (req, res) => {
    if (req.url.startsWith("/api/")) {
      const parts = [];
      for await (const part of req) parts.push(part);
      const out = await api(new Request("http://" + req.headers.host + req.url, { method: req.method, headers: req.headers,
        body: req.method === "POST" ? Buffer.concat(parts) : undefined }));
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    const rel = path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
    const file = path.join(root, rel || "index.html");
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    try { const b = await fs.readFile(file); res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" }); res.end(b); }
    catch (e) { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  return { url: "http://127.0.0.1:" + srv.address().port + "/index.html?debug=1", close: () => new Promise((r) => srv.close(r)) };
}
const API = "https://api.e2e.invalid";
const NOW = Math.floor(Date.now() / 1000);

const SIGNED_IN = {
  ok: true, active: false, authenticated: true, owner: false, tier: "explorer",
  user: { id: "u_e2e", email: "e2e@example.test", name: "E2E Tester", picture: "" },
  entitlementSource: "free", methods: [], googleAuthReady: true, nativeGoogleReady: false, loginReady: true,
};
const SESSIONS = {
  ok: true,
  sessions: [
    { id: "s1", platform: "web", deviceLabel: "Chrome", current: true, lastSeenAt: NOW },
    { id: "s2", platform: "android", deviceLabel: "Pixel 8", current: false, lastSeenAt: NOW - 7200 },
  ],
};

async function openApp(browser, { width = 390, session = null, sessions = SESSIONS, firstRun = false, fixed = null } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  if (fixed != null) await page.clock.setFixedTime(fixed);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript((api) => { window.SKYWARD_API_BASE = api; }, API);
  // the SKY-042 first-run card is tested on its own; the other tests start as a returning visitor
  if (!firstRun) await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); if (!localStorage.getItem("skyward_system_v1")) localStorage.setItem("skyward_system_v1", JSON.stringify({ lastBody: "overview" })); } catch (e) { /* file: origin without storage */ } });
  const calls = [];
  await page.route(`${API}/api/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    let body = { ok: false, error: "not_found" }, status = 404;
    if (path === "/api/session") {
      body = session || { ok: true, active: false, authenticated: false, owner: false, tier: "explorer", user: null, googleAuthReady: true, loginReady: true, methods: [] };
      status = 200;
    } else if (path === "/api/auth/sessions") {
      body = sessions; status = sessions.ok ? 200 : 503;
    }
    return route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto(APP);
  await page.waitForFunction(() => document.readyState === "complete");
  await page.waitForTimeout(1200);
  return { page, errors, calls };
}

const visible = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el || el.closest("[hidden]")) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}, sel);

/* SKY-167: a busy machine draws a few frames a second, so a fixed pause is sometimes too short. `soon` repeats a check until it
   holds; when it still fails after `ms`, its own message is the test's failure. No limit is loosened by it. */
const soon = async (check, ms = 10000) => {
  const end = Date.now() + ms;
  for (;;) {
    try { return await check(); } catch (e) { if (Date.now() > end) throw e; }
    await new Promise((r) => setTimeout(r, 250));
  }
};
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// SKY-196: glowing orb removed; voice mic and classic person-icon Hỏi đáp sit beside the search box on mobile and desktop.
const openVoice = async (page) => page.click("#voice-mic-search");
const openHelp = async (page) => page.click("#btn-help-chat");

test("five app tabs each show their own panel without errors", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390]) {
      const { page, errors } = await openApp(browser, { width });
      for (const tab of ["sky", "via", "tuvi", "profile", "settings", "sky"]) {
        await page.evaluate((t) => document.querySelector(`.nav-btn[data-tab="${t}"]`).click(), tab);
        await page.waitForTimeout(200);
        const state = await page.evaluate((t) => ({
          shown: ["sky", "via", "tuvi", "profile", "settings"].filter((id) => !document.getElementById(`tab-panel-${id}`).classList.contains("hidden")),
          current: document.querySelector(`.nav-btn[data-tab="${t}"]`).getAttribute("aria-current"),
        }), tab);
        assert.deepEqual(state.shown, [tab], `${width}px ${tab}: only its panel is visible`);
        assert.equal(state.current, "page", `${width}px ${tab}: nav marks it current`);
        assert.ok(await overflowX(page) <= 0, `${width}px ${tab}: no horizontal scroll`);
      }
      assert.deepEqual(errors, [], `${width}px: no page errors`);
      await page.close();
    }
  } finally { await browser.close(); }
});

test("physics lab: model tabs, tools toggle and typed values", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => document.getElementById("btn-physics-lab").click());
    await page.waitForTimeout(400);
    assert.ok(await visible(page, "#physics-lab-dock"), "dock opens");

    for (const k of ["spectrum", "relativity", "bh"]) {
      await page.click(`#pl-tab-${k}`);
      await page.waitForTimeout(120);
      assert.ok(await visible(page, `#pl-pane-${k}`), `${k} pane visible`);
      assert.equal(await page.getAttribute(`#pl-tab-${k}`, "aria-selected"), "true");
      assert.ok(await visible(page, "#pl-workbench"), `${k}: workbench shown for a physics model`);
    }

    // Audio/Export is a tool toggle, not a physics tab
    await page.click("#pl-tab-media");
    await page.waitForTimeout(120);
    assert.ok(await visible(page, "#pl-pane-media"));
    assert.equal(await page.getAttribute("#pl-tab-media", "aria-pressed"), "true");
    assert.equal(await visible(page, "#pl-workbench"), false, "no workbench on the tools pane");
    await page.click("#pl-tab-media");
    await page.waitForTimeout(120);
    assert.ok(await visible(page, "#pl-pane-bh"), "second press returns to the last model");

    // typed values write back to the model
    await page.click("#pl-tab-relativity");
    await page.fill("#pl-rel-beta-num", "0.6");
    await page.press("#pl-rel-beta-num", "Enter");
    await page.waitForTimeout(200);
    assert.match(await page.innerText("#pl-rel-readout"), /1\.250/, "β 0.6 → γ 1.250");
    await page.fill("#pl-rel-beta-num", "abc");
    await page.press("#pl-rel-beta-num", "Enter");
    assert.equal(await page.getAttribute("#pl-rel-beta-num", "aria-invalid"), "true");

    await page.click("#pl-tab-bh");
    await page.fill("#pl-bh-mass-num", "4,3×10^6");
    await page.press("#pl-bh-mass-num", "Enter");
    await page.waitForTimeout(200);
    assert.match(await page.innerText("#pl-bh-readout"), /4\.30×10/, "Sgr A* mass parsed");
    const pricingOpen = () => page.evaluate(() => document.getElementById("pricing-modal").open);
    assert.equal(await pricingOpen(), false, "Explorer typing the free Sgr A* mass is not upsold");
    await page.fill("#pl-bh-mass-num", "10");
    await page.press("#pl-bh-mass-num", "Enter");
    await page.waitForTimeout(200);
    assert.equal(await pricingOpen(), true, "Explorer typing a custom mass meets the Pro gate");
    assert.match(await page.innerText("#pl-bh-readout"), /4\.30×10/, "gated value is not applied");
    await page.evaluate(() => document.getElementById("pricing-modal").close());

    // hypothesis workbench round trip
    await page.selectOption("#pl-wb-qty", { index: 0 });
    await page.fill("#pl-wb-pred", "1e10");
    await page.click("#pl-wb-run");
    await page.waitForTimeout(150);
    assert.notEqual((await page.innerText("#pl-wb-result")).trim(), "", "workbench shows a verdict");

    assert.ok(await overflowX(page) <= 0, "no horizontal scroll with the dock open");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("mocked sign-in: account screen lists devices; a failed list explains itself", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    {
      const { page, errors, calls } = await openApp(browser, { session: SIGNED_IN });
      assert.ok(calls.includes("/api/session"), "app asks the API for the session on boot");
      await page.evaluate(() => window.SkyAccount.open("manage"));
      await soon(async () => assert.ok(await visible(page, "#pr-sessions") && await page.$("#pr-sessions-list li"), "device list shown"));
      const rows = await page.$$eval("#pr-sessions-list li", (lis) => lis.map((li) => li.textContent));
      assert.equal(rows.length, 2);
      assert.match(rows[0], /Chrome/);
      assert.match(rows[1], /Pixel 8/);
      assert.ok(await visible(page, "#btn-revoke-other-sessions"), "one other device can be signed out");
      assert.equal(await visible(page, "#pr-sessions-error"), false);
      // a signed-in Explorer stays Explorer on the client
      const info = await page.evaluate(() => window.SkyLicense.getInfo());
      assert.equal(info.isPro, false);
      assert.equal(info.owner, false);
      assert.deepEqual(errors, []);
      await page.close();
    }
    {
      const { page, errors } = await openApp(browser, { session: SIGNED_IN, sessions: { ok: false, error: "unavailable" } });
      await page.evaluate(() => window.SkyAccount.open("manage"));
      await soon(async () => assert.ok(await visible(page, "#pr-sessions-error"), "error shown"));
      assert.match(await page.innerText("#pr-sessions-error"), /thiết bị|devices/i);
      assert.ok(await visible(page, "#btn-retry-sessions"), "retry offered");
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); }
});

test("a forged paid session without active=true stays Explorer", { skip, timeout: 60000 }, async () => {
  const browser = await chromium.launch();
  try {
    const forged = { ...SIGNED_IN, active: false, tier: "pro", owner: true };
    const { page, errors } = await openApp(browser, { session: forged });
    const info = await page.evaluate(() => window.SkyLicense.getInfo());
    assert.equal(info.isPro, false);
    assert.equal(info.owner, false);
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("spoken guides: offered once per feature, follow the screen, stop on tab change", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.waitForTimeout(2600);
    const st = () => page.evaluate(() => ({
      offer: !document.getElementById("guide-offer").hidden,
      offerTxt: document.getElementById("guide-offer-play").textContent,
      bar: !document.getElementById("guide-bar").hidden,
      title: document.getElementById("guide-bar").getAttribute("aria-label") || "",
    }));
    let s = await st();
    assert.ok(s.offer, "first visit to the sky offers its guide");
    assert.match(s.offerTxt, /Bầu trời/);
    await page.click("#guide-offer-play");
    await page.waitForTimeout(400);
    s = await st();
    assert.ok(s.bar && !s.offer, "tapping the hint plays the guide");
    assert.match(s.title, /Bầu trời/);
    await page.click("#guide-bar-stop");
    await page.waitForTimeout(200);
    assert.equal((await st()).bar, false);

    // the lab's guide button follows the active lab tab
    await page.evaluate(() => document.getElementById("btn-physics-lab").click());
    await page.click("#pl-tab-relativity");
    await page.waitForTimeout(900);
    await page.click("#pl-guide");
    await page.waitForTimeout(300);
    assert.match((await st()).title, /Tương Đối/);

    // leaving the tab stops it; the sky hint is not offered twice
    await page.evaluate(() => document.querySelector('.nav-btn[data-tab="settings"]').click());
    await page.waitForTimeout(900);
    assert.equal((await st()).bar, false, "switching tabs stops the guide");
    assert.equal(await page.$$eval("#guide-set-list button", (b) => b.length), 14, "settings lists every guide");
    await page.evaluate(() => document.querySelector('.nav-btn[data-tab="sky"]').click());
    await page.waitForTimeout(900);
    const seen = await page.evaluate(() => JSON.parse(localStorage.getItem("skyward_guides_v1")).seen);
    assert.ok(seen.includes("sky") && seen.includes("lab-relativity"));
    assert.notEqual((await st()).offerTxt.includes("Bầu trời") && (await st()).offer, true, "sky hint not repeated");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("guide bar sits at the bottom; mute keeps text, Aa hides it", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.waitForTimeout(2600);
    await page.click("#guide-offer-play");
    await page.waitForTimeout(500);
    const box = await page.evaluate(() => {
      const b = document.getElementById("guide-bar").getBoundingClientRect();
      const n = document.getElementById("app-bottom-nav").getBoundingClientRect();
      return { barBottom: b.bottom, barTop: b.top, navTop: n.top, h: innerHeight };
    });
    assert.ok(box.barTop > box.h * 0.6, "the bar sits in the lower part of the screen");
    assert.ok(box.barBottom <= box.navTop, "and does not cover the bottom nav");

    await page.click("#guide-bar-mute");
    let p = await page.evaluate(() => JSON.parse(localStorage.getItem("skyward_guides_v1")));
    assert.equal(p.muted, true);
    assert.equal(await visible(page, "#guide-bar-cap"), true, "muted: the text stays");

    await page.click("#guide-bar-text");
    p = await page.evaluate(() => JSON.parse(localStorage.getItem("skyward_guides_v1")));
    assert.equal(p.hideText, true);
    assert.equal(p.muted, false, "hiding text turns the voice back on");
    assert.equal(await visible(page, "#guide-bar-cap"), false, "voice only: the caption is hidden");
    assert.equal(await visible(page, "#guide-bar-stop"), true, "controls stay reachable");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("orbit tools fold behind one button; a star card offers its sound", { skip, timeout: 120000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 390, 800);
    await page.evaluate(() => document.getElementById("btn-mode-orbit").click());
    await page.waitForTimeout(1500);
    assert.equal(await visible(page, "#btn-rail-more"), true);
    assert.equal(await visible(page, "#orb-btn-target"), false, "orbit tools start folded");
    if (process.env.SKY_ORBIT_SHOTS) await page.screenshot({path:"/tmp/orbit-closed.jpg"});
    await page.click("#btn-rail-more");
    await page.waitForTimeout(200);
    assert.equal(await visible(page, "#orb-btn-target"), true, "the button unfolds them");
    assert.equal(await page.getAttribute("#btn-rail-more", "aria-expanded"), "true");
    assert.equal(await visible(page, "#orbit-tools"), true);
    assert.equal(await page.isVisible("#orbit-tools #btn-lab"), true);
    if (process.env.SKY_ORBIT_SHOTS) await page.screenshot({path:"/tmp/orbit-open.jpg"});
    await page.keyboard.press("Escape");
    assert.equal(await visible(page, "#orb-btn-target"), false);
    assert.equal(await page.getAttribute("#btn-rail-more", "aria-expanded"), "false");
    assert.equal(await page.evaluate(() => document.activeElement.id), "btn-rail-more");
    await page.click("#btn-rail-more");
    await page.click("#orb-btn-light");
    assert.equal(await visible(page, "#orbit-tools"), false);

    await page.evaluate(() => document.getElementById("btn-mode-3d").click());
    await page.waitForTimeout(800);
    await page.evaluate(() => window.__skyDebug.openDetail("Vega"));
    await page.waitForTimeout(600);
    assert.equal(await visible(page, "#det-btn-sound-mini"), true, "a star card has a listen button");
    assert.match(await page.textContent("#det-sound-method"), /B−V/);
    await page.click("#det-btn-sound-mini");
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.SkyPhysicsAudio.getState().physicsKey), "star:Vega");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); await srv.close(); }
});

test("travel planner: the 🚀 Du hành button is in view on a small phone", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser, { width: 320 });
    await page.setViewportSize({ width: 320, height: 640 });
    await page.evaluate(() => document.getElementById("btn-mode-cockpit").click());
    await page.waitForTimeout(1500);
    assert.match(await page.textContent("#btn-mode-cockpit"), /Du hành/);
    const r = await page.evaluate(() => {
      const b = document.getElementById("ck-btn-launch-route").getBoundingClientRect();
      const n = document.getElementById("app-bottom-nav").getBoundingClientRect();
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { top: b.top, bottom: b.bottom, navTop: n.top, onTop: !!hit && !!hit.closest("#ck-route-foot"), txt: b.width && document.getElementById("ck-btn-launch-route").textContent.trim() };
    });
    assert.equal(r.txt, "🚀 Du hành");
    assert.ok(r.top > 0 && r.bottom <= r.navTop, `button within the planner, above the nav (${r.top}-${r.bottom}, nav ${r.navTop})`);
    assert.ok(r.onTop, "nothing covers the button (a disabled button lets the tap through to its bar)");
    assert.equal(await page.$$eval("#ck-pick-results [data-ck-pick]", (b) => b.length), 2, "a short suggestion list (Moon, Mars)");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("landmark card: Mars lists Olympus Mons and Fly there centres the orbit view on it", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => window.__skyDebug.openDetail("Mars"));
    await page.waitForTimeout(500);
    assert.equal(await visible(page, "#det-landmark-card"), true);
    assert.match(await page.textContent("#det-landmark-list"), /Olympus Mons[\s\S]*21,9 km/);
    assert.equal(await page.evaluate(() => document.querySelectorAll("[data-lm-fly]").length), 3);
    await page.evaluate(() => document.querySelector("[data-lm-fly]").click());
    await page.waitForTimeout(3000);
    assert.equal(await page.evaluate(() => window.__skyDebug.lockState().mode), "orbit3d");
    assert.match(await page.textContent("#hud-az"), /LAT \+18\.[5-7]° • LON 133\.[7-9]°W/, "camera is over Olympus Mons");
    assert.equal(await page.evaluate(() => window.SkyWebGLEngine.debugCraft().orbit.pin), true, "the pin is shown");
    await page.evaluate(() => window.__skyDebug.openDetail("Jupiter"));
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => document.querySelectorAll("[data-lm-fly]").length), 0, "no fly-to where the texture is not georeferenced");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("Đêm nay: tonight's sky and the coming events, and View moves the sky there", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    assert.equal(await visible(page, "#btn-chip-tonight"), true, "the chip is in the quick bar");
    await page.click("#btn-chip-tonight");
    await page.waitForTimeout(1500);
    assert.equal(await visible(page, "#tonight-drawer"), true);
    assert.match(await page.textContent("#tonight-sky"), /🌙 Trăng|🌙 Moon|🌙 New|🌙 Full|🌙 Waxing|🌙 Waning|🌙 First|🌙 Last|🌙 Bán/);
    const rows = await page.$$("[data-ev-go]");
    assert.ok(rows.length >= 3 && rows.length <= 12, "between 3 and 12 events in 90 days, got " + rows.length);
    const at = Number(await rows[0].getAttribute("data-ev-go"));
    await rows[0].click();
    await page.waitForTimeout(500);
    assert.equal(await visible(page, "#tonight-drawer"), false, "the drawer closes");
    assert.equal(await page.evaluate(() => window.__skyDebug.getSimMs()), at, "the sky moved to the event");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("planet axes: Earth's card gives its tilt and precession, the axes toggle draws them for every body", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(2000);
    await page.evaluate(() => window.__skyDebug.sysSelect("Earth", true));
    await page.waitForTimeout(1500);
    assert.equal(await page.textContent("#sys-card-axis"), "23,44°");
    assert.match(await page.textContent("#sys-card-prec"), /25\.772/);
    await page.evaluate(() => document.getElementById("sys-tgl-axes").click());   // SKY-103: axes are off until asked for
    await page.waitForTimeout(800);
    const tip = await page.evaluate(() => window.SkyWebGLEngine.getSystemScreen().aux.axis);
    assert.equal(tip.id, "Earth");
    assert.equal(tip.s.vis && tip.p.vis, true, "both axis tips are on screen");
    await page.evaluate(() => window.__skyDebug.sysSelect("Jupiter", false));
    await page.waitForTimeout(800);
    assert.equal(await page.textContent("#sys-card-prec"), "chưa đo được", "no invented precession period");
    await page.click("#btn-rail-more");   // the mode tools fold behind "Công cụ (n)"
    await page.waitForTimeout(300);
    assert.equal(await page.getAttribute("#sys-tgl-axes", "aria-pressed"), "true");
    await page.evaluate(() => document.getElementById("sys-axes-every").click());
    assert.equal(await page.getAttribute("#sys-axes-every", "aria-pressed"), "true");
    await page.evaluate(() => window.__skyDebug.sysSelect("Sun", true));   // back to the whole-system view
    await page.waitForTimeout(2500);
    // SKY-045: every planet's axis is stroked on the overlay, long enough to see in the whole-system view
    const axes = await page.evaluate(() => (window.SkyWebGLEngine.getSystemScreen().aux.axes || []).map((a) => ({ id: a.id, len: Math.hypot(a.n.x - a.s.x, a.n.y - a.s.y), vis: a.n.vis && a.s.vis })));
    for (const id of ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]) {
      const a = axes.find((x) => x.id === id);
      // SKY-060: unselected bodies get short spin ticks (~30 px), no precession axis
      assert.ok(a && a.vis && a.len > 6 && a.len < 60, id + " axis drawn short (Uranus lies near the line of sight, so it can look shorter): " + JSON.stringify(a));
    }
    // SKY-060: a planet selected from afar shows no moons (their pixel spacing would strew them across the map)
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Saturn", focus: false }));
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => { const m = window.SkyWebGLEngine.getSystemScreen().aux.moons; return m ? m.n : 0; }), 0, "no moons around an unfocused Saturn");
    // SKY-045: the selected planet sits above its card, not under it
    await page.evaluate(() => window.__skyDebug.sysSelect("Earth", true));
    await page.waitForTimeout(2500);
    const where = await page.evaluate(() => {
      const e = window.SkyWebGLEngine.getSystemScreen().bodies.find((b) => b.id === "Earth"), r = document.getElementById("sky-webgl-canvas").getBoundingClientRect();
      return { y: r.top + e.y * r.height / document.getElementById("sky-webgl-canvas").clientHeight, card: document.getElementById("sys-card").getBoundingClientRect().top };
    });
    assert.ok(where.y < where.card - 20, "Earth above the card: " + JSON.stringify(where));
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("Vòng đời: Betelgeuse's life from its detail card, with its source, its end and the supernova tonight; the end scene is Pro", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => window.__skyDebug.openDetail("Betelgeuse"));
    await page.waitForTimeout(800);
    assert.equal(await visible(page, "#det-btn-life"), true);
    await page.click("#det-btn-life");
    await page.waitForTimeout(400);
    assert.equal(await visible(page, "#life-modal"), true);
    assert.match(await page.textContent("#life-sub"), /16,5–19,0 M☉/);
    const facts = await page.textContent("#life-facts");
    assert.match(facts, /siêu tân tinh/);
    assert.match(facts, /Nếu nổ tối nay: cấp sáng ≈ −10,6/);
    assert.match(await page.textContent("#life-src"), /Hurley, Pols & Tout 2000.*Joyce et al\. 2020/);
    const life = await page.evaluate(() => window.__skyDebug.life());
    assert.equal(life.kind, "measured");
    await page.evaluate(() => { const s = document.getElementById("life-t"); s.value = "50"; s.dispatchEvent(new Event("input", { bubbles: true })); });
    assert.match(await page.textContent("#life-now"), /^Hình thành/);
    await page.click("#btn-life-play");
    await page.waitForTimeout(500);
    assert.equal((await page.evaluate(() => window.__skyDebug.life())).playing, true, "Explorer: a preview plays (SKY-042), the end is locked");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("star search: HYG catalogue numbers and property questions load on demand and lock the star", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => document.getElementById("search-drawer").classList.remove("hidden"));
    const search = async (q) => {
      let ids = [];
      for (let k = 0; k < 80; k++) {     // the registry and the 6 MB HYG index both arrive after the first keystroke
        ids = await page.evaluate((q) => window.__skyDebug.search(q), q);
        if (ids.length && !(await page.$("[data-reg-loading]"))) break;
        await page.waitForTimeout(250);
      }
      return ids;
    };
    assert.equal((await search("Gliese 581"))[0], "NM:HIP74995");
    assert.equal((await search("HD 209458"))[0], "NM:HIP108859");
    assert.equal((await search("HR 1713"))[0], "Rigel");
    const near = await search("sao gần nhất");
    assert.match(await page.textContent("[data-hyg-prop]"), /gần Mặt Trời nhất.*HYG v4\.1/s);
    assert.equal(near[0], "Proxima");
    const wd = await search("white dwarfs");
    assert.equal(wd[0], "HYG:gl244b", "Sirius B is the nearest white dwarf");
    await search("HD 209458");
    await page.click("#search-results-list [data-pick-id]");
    await page.waitForTimeout(800);
    assert.equal(await page.textContent("#thud-title"), "HIP 108859 — HD 209458");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("first run: the welcome card names the place and tonight's planet, waits for the guide, shows once; the sample star plays to its end, another star's end locks", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser, { firstRun: true });
    await page.waitForFunction(() => window.__skyDebug && window.__skyDebug.wow().open, null, { timeout: 8000 });
    const w = await page.evaluate(() => window.__skyDebug.wow());
    assert.match(w.title, /^Chào bạn/);
    assert.match(await page.textContent("#wow-line"), w.pick ? /hướng (Bắc|Đông|Nam|Tây)/ : /không có hành tinh sáng/);
    await page.waitForTimeout(2000);
    assert.equal(await visible(page, "#guide-offer"), false, "the spoken-guide hint waits for the card");
    await page.click("#wow-life");
    await page.waitForTimeout(300);
    assert.equal(await visible(page, "#wow-card"), false);
    assert.equal(await visible(page, "#life-modal"), true);
    assert.equal((await page.evaluate(() => window.__skyDebug.life())).playing, true, "Explorer watches, no paywall");
    // SKY-143: Betelgeuse is the free sample: to the very end, no lock
    await page.waitForFunction(() => !window.__skyDebug.life().playing, null, { timeout: 25000 });
    assert.equal((await page.evaluate(() => window.__skyDebug.life())).u, 1, "the sample reaches the end");
    assert.equal(await visible(page, "#life-lock"), false);
    await page.click("#btn-close-life");
    // any other star still stops before its end
    await page.evaluate(() => window.__skyDebug.openDetail("Arcturus"));
    await page.click("#det-btn-life");
    await page.click("#btn-life-play");
    await page.waitForFunction(() => !window.__skyDebug.life().playing, null, { timeout: 25000 });
    const L = await page.evaluate(() => window.__skyDebug.life());
    assert.ok(L.u > 0.5 && L.u < 1, "stops before the end: " + L.u);
    assert.equal(await visible(page, "#life-lock"), true);
    assert.match(await page.textContent("#life-lock-body"), /tinh vân hành tinh/);
    assert.doesNotMatch(await page.textContent("#life-lock"), /₫|\$/, "no price promised");
    assert.equal(await page.evaluate(() => document.getElementById("pricing-modal").open), false, "no paywall pops up by itself");
    await page.click("#btn-life-unlock");
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.getElementById("pricing-modal").open), true);
    await page.reload();
    await page.waitForTimeout(3000);
    assert.equal((await page.evaluate(() => window.__skyDebug.wow())).open, false, "once per device");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("universe map: every place card has 🚀 Du hành and one tap flies there", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    const D = (f, ...a) => page.evaluate(([f, a]) => window.__skyDebug[f](...a), [f, a]);
    await D("openSystem", { level: "solar" });
    await page.waitForTimeout(800);
    const sc = await D("sysScreen");
    const box = await page.evaluate(() => { const r = document.getElementById("sky-webgl-canvas").getBoundingClientRect(); return { l: r.left, t: r.top }; });
    let tnoHit = false;
    for (let k = 0; k < (sc.aux.tno || []).length; k++) {
      await page.waitForTimeout(600);                                   // the view lifts above an open card (SKY-045): read the dot where it is now
      const a = (await D("sysScreen")).aux.tno[k];
      if (!a || !a.vis) continue;
      await D("uniTap", a.x + box.l, a.y + box.t);
      const us = (await D("uniState")).uniSel;
      if (!/^tno:/.test(us)) continue;
      const d = await D("flyDest");
      assert.ok(d && d.distLy > 30 / 63241 && d.distLy < 2000 / 63241, "a TNO tens to hundreds of AU away: " + JSON.stringify(d));
      tnoHit = true; break;
    }
    assert.ok(tnoHit, "a dwarf-planet dot was tapped");
    await D("sysSelect", "Pluto", false);
    assert.equal((await D("uniCards")).fly, true, "Pluto can be flown to");
    await D("sysSelect", "Earth", false);
    assert.equal((await D("uniCards")).fly, false, "not to where we already are");
    for (const [lv, id, fly] of [["neigh", "Luhman16", true], ["neigh", "EclPlane", false], ["galaxy", "armPerseus", true], ["lani", "LocalGroup", false], ["lani", "Virgo", true]]) {
      await D("uniOpen", lv, id);
      await page.waitForTimeout(400);
      assert.equal((await D("uniCards")).fly, fly, lv + "/" + id);
    }
    assert.match(await page.textContent("#sys-card-fly"), /Du hành/);
    await page.click("#sys-card-fly");
    await page.waitForTimeout(800);
    const ck = await D("ckState");
    assert.equal(ck.mode, "cockpit3d");
    assert.equal(ck.phase, "flying", "one tap: no confirmation sheet");
    assert.equal(ck.destType, "coords");
    assert.match(ck.label, /Xử Nữ/);
    assert.ok(Math.abs(ck.distLy - 5.4e7) < 1e6 && Math.abs(ck.ra - 187.7) < 0.5, JSON.stringify(ck));
    assert.equal(await visible(page, "#cockpit-route-sheet"), false);
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-046: reopening a sheet never scrolls the sky away; ▶ Chuyển động opens the time controls; the lab dock sits flush, stays compact on a PC, and does not hide the planet; axes survive the zoom into the Earth system; Primordial explains itself", { skip, timeout: 180000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(1500);
    // the closed sheet's tab moves focus into a sheet still sliding up from below the stage: the stage must not scroll
    await page.click("#system-controls .sk-x");
    await page.waitForTimeout(600);
    await page.click(".sk-tab.on");
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => document.getElementById("sky-stage").scrollTop), 0, "the sky stays put (no black band)");
    // one rail button opens the time controls far enough to pick a speed, and folds them again
    assert.equal(await visible(page, "#sys-btn-time"), true, "▶ Chuyển động is on the rail");
    await page.click("#sys-btn-time");
    await page.waitForTimeout(700);
    const shown = await page.evaluate(() => {
      const st = document.getElementById("sky-stage").getBoundingClientRect(), r = document.getElementById("sys-rate-month").getBoundingClientRect();
      return { snap: document.getElementById("system-controls").dataset.snap, inside: r.top >= st.top && r.bottom <= st.bottom + 1, pressed: document.getElementById("sys-btn-time").getAttribute("aria-pressed") };
    });
    assert.ok(/mid|full/.test(shown.snap) && shown.inside && shown.pressed === "true", "speed buttons in view: " + JSON.stringify(shown));
    await page.click("#sys-rate-month");
    assert.equal(await page.evaluate(() => document.getElementById("sky-stage").scrollTop), 0);
    await page.click("#sys-btn-time");
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => document.getElementById("system-controls").dataset.snap), "peek");
    // the physics lab dock sits on the bottom edge of the stage, no gap
    await page.evaluate(() => document.getElementById("btn-physics-lab").click());
    await page.waitForTimeout(800);
    const gap = await page.evaluate(() => document.getElementById("sky-stage").getBoundingClientRect().bottom - document.getElementById("physics-lab-dock").getBoundingClientRect().bottom);
    assert.ok(gap >= 0 && gap <= 12, "dock flush with the bottom: gap " + gap);
    // Primordial: not a trip to Sgr A*; the pane says why nothing can be seen and gives the Hawking numbers, in view
    await page.evaluate(() => { const L = window.SkyLicense; if (L) L.can = () => true; });   // stand-in for a Pro account (the gate itself is tested above)
    await page.click("#pl-tab-bh");
    await page.waitForTimeout(300);
    const mode0 = await page.evaluate(() => window.__skyDebug.sysState().skyMode);
    await page.click("[data-bh-preset='1e-18']");
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().skyMode), mode0, "no jump to the Sgr A* lens");
    const tiny = await page.evaluate(() => {
      const w = document.getElementById("pl-bh-optics-warn"), d = document.getElementById("physics-lab-dock").getBoundingClientRect(), r = w.getBoundingClientRect();
      return { txt: w.textContent, shown: !w.classList.contains("hidden") && r.height > 0 && r.top >= d.top && r.bottom <= d.bottom + 1, r: [r.top, r.bottom, d.top, d.bottom] };
    });
    assert.ok(tiny.shown, "the primordial note is in view: " + JSON.stringify(tiny));
    assert.match(tiny.txt, /fm/);
    assert.match(tiny.txt, /Hawking/);
    await page.close();

    // PC, full screen: the dock is a side panel, and the focused planet is lifted above it; zooming into the Earth system keeps the axes
    const pc = await openApp(browser, { width: 1600 });
    const p2 = pc.page;
    await p2.setViewportSize({ width: 1600, height: 900 });
    await p2.evaluate(() => window.__skyDebug.openSystem({}));
    await p2.waitForTimeout(1200);
    await p2.click("#btn-toggle-fullscreen");
    await p2.waitForTimeout(600);
    await p2.evaluate(() => document.getElementById("sys-tgl-axes").click());
    await p2.evaluate(() => window.__skyDebug.sysSelect("Earth", true));
    await p2.evaluate(() => document.getElementById("btn-physics-lab").click());
    await p2.waitForTimeout(2500);
    const dock = await p2.evaluate(() => { const r = document.getElementById("physics-lab-dock").getBoundingClientRect(); return { w: r.width, h: r.height, top: r.top }; });
    assert.ok(dock.w <= 480 && dock.h <= Math.min(900 * 0.62, 560), "compact dock on a PC: " + JSON.stringify(dock));   // SKY-117: the column's half step may be 62% / 560 px
    await p2.evaluate(() => window.__skyDebug.uniSetLevel("earth"));
    await p2.waitForTimeout(2500);
    const ax = await p2.evaluate(() => (window.SkyWebGLEngine.getSystemScreen().aux.axes || []).find((a) => a.id === "Earth"));
    assert.ok(ax && ax.n.vis && ax.s.vis, "Earth's axis is drawn in the Earth–Moon view");
    const you = await p2.evaluate(() => window.__skyDebug.uniScreen().items.find((i) => i.you));
    assert.ok(Math.hypot(ax.c.x - you.x, ax.c.y - you.y) < 30, "the axis goes through the Earth drawn there: " + JSON.stringify({ c: ax.c, you }));
    // the info card and the time sheet keep to the right, clear of the lab panel on the left
    const side = await p2.evaluate(() => { const d = document.getElementById("physics-lab-dock").getBoundingClientRect(), c = document.getElementById("system-controls").getBoundingClientRect(); return { dockR: d.right, sheetL: c.left }; });
    assert.ok(side.sheetL >= side.dockR, "time sheet beside the lab, not over it: " + JSON.stringify(side));
    assert.deepEqual(errors, []);
    assert.deepEqual(pc.errors, []);
    await p2.close();
  } finally { await browser.close(); }
});

test("SKY-050: ✏️ Tự nhập in the Motion panel: type a date, jump ±N years, run at your own speed", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(1500);
    await page.click("#sys-btn-time");
    await page.waitForTimeout(700);
    await page.click("#sys-custom-btn");
    await page.waitForTimeout(700);
    const box = await page.evaluate(() => {
      const st = document.getElementById("sky-stage").getBoundingClientRect();
      const ids = ["sys-date-input", "sys-jump-fwd", "sys-speed-go", "sys-c-note"];
      return { open: document.getElementById("sys-custom-btn").getAttribute("aria-expanded"), inView: ids.map((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.height > 0 && r.top >= st.top && r.bottom <= st.bottom + 1; }), units: [...document.getElementById("sys-jump-unit").options].map((o) => o.value), overflow: document.getElementById("system-controls").scrollWidth - document.getElementById("system-controls").clientWidth };
    });
    assert.equal(box.open, "true");
    assert.deepEqual(box.inView, [true, true, true, true], "the whole box is in view");
    assert.deepEqual(box.units, ["hour", "day", "month", "year", "century"]);
    assert.ok(box.overflow <= 1, "no sideways scroll");
    // a typed date
    await page.fill("#sys-date-input", "1969-07-20T20:17");
    await page.click("#sys-date-apply");
    const t0 = await page.evaluate(() => window.__skyDebug.getSimMs());
    assert.equal(new Date(t0).getUTCFullYear(), 1969);
    // jump 100 years back from there clamps nothing, lands in 1869 at the same clock time; forward 2 centuries → 2069
    await page.fill("#sys-jump-n", "100");
    await page.selectOption("#sys-jump-unit", "year");
    await page.click("#sys-jump-back");
    const t1 = await page.evaluate(() => window.__skyDebug.getSimMs());
    const want = Date.UTC(1869, 6, 20, new Date(t0).getUTCHours(), new Date(t0).getUTCMinutes());
    assert.ok(Math.abs(t1 - want) < 5000, "1869, same clock time (the clock keeps ticking in real time): " + (t1 - want));
    await page.fill("#sys-jump-n", "2");
    await page.selectOption("#sys-jump-unit", "century");
    await page.click("#sys-jump-fwd");
    assert.equal(new Date(await page.evaluate(() => window.__skyDebug.getSimMs())).getUTCFullYear(), 2069);
    // past the calendar → clamped to 1600 with the limit toast
    await page.fill("#sys-jump-n", "9");
    await page.click("#sys-jump-back");
    assert.equal(await page.evaluate(() => window.__skyDebug.getSimMs()), Date.UTC(1600, 0, 1));
    // own speed: -5 years per second runs backwards and says so
    await page.click("#sys-jump-fwd");
    await page.fill("#sys-speed-n", "-5");
    await page.selectOption("#sys-speed-unit", "year");
    await page.click("#sys-speed-go");
    const st = await page.evaluate(() => window.__skyDebug.sysState());
    assert.equal(st.speed, "custom");
    assert.equal(st.rate, -5 * 31557600);
    assert.match(await page.textContent("#sys-rate-lbl"), /◀◀ 5 năm mỗi giây/);
    const a = await page.evaluate(() => window.__skyDebug.getSimMs());
    await page.waitForTimeout(1000);
    assert.ok(await page.evaluate(() => window.__skyDebug.getSimMs()) < a - 365 * 86400e3, "time runs backwards by years");
    // junk is refused without moving the clock
    await page.click("#sys-pause");
    const b = await page.evaluate(() => window.__skyDebug.getSimMs());
    await page.fill("#sys-jump-n", "0");
    await page.click("#sys-jump-fwd");
    assert.equal(await page.evaluate(() => window.__skyDebug.getSimMs()), b);
    assert.deepEqual(errors.filter((e) => !/celestrak/i.test(e)), []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-051: the sky draws at 60 fps while touched, 30 when left alone; snapshots still hold the picture", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.waitForTimeout(1500);
    await page.mouse.click(200, 420);
    assert.equal(await page.evaluate(() => window.__skyDebug.fpsCap()), 60);
    await page.waitForTimeout(3300);
    assert.equal(await page.evaluate(() => window.__skyDebug.fpsCap()), 30);
    // frames actually drawn in one second: at most ~31 when idle
    const n = await page.evaluate(() => new Promise((res) => {
      const E = window.SkyWebGLEngine, orig = E.render; let k = 0;
      E.render = function () { k += 1; return orig.apply(this, arguments); };
      setTimeout(() => { E.render = orig; res(k); }, 1000);
    }));
    assert.ok(n > 5 && n <= 33, "idle frames per second: " + n);
    // without preserveDrawingBuffer the snapshot must still carry the sky (read in a later task)
    const lit = await page.evaluate(async () => {
      const c = window.SkyWebGLEngine.captureSnapshot();
      await new Promise((r) => setTimeout(r, 50));
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let lit = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 60) lit += 1;
      return lit;
    });
    assert.ok(lit > 20, "snapshot is not blank: " + lit);
    assert.deepEqual(errors.filter((e) => !/celestrak/i.test(e)), []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-052: ⭐ Sao của tôi in Vía: the folk year star and the ruling planet as real sky places; the year ahead is Pro", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      localStorage.setItem("skw_firstrun_v1", "1");
      localStorage.setItem("SKYWARD_PEOPLE_V1", JSON.stringify({ activeId: "p1", people: [{ id: "p1", name: "Sơn", relation: "self", dob: "1990-07-15", birthTime: "08:30", gender: "male" }] }));
    });
    await page.goto(APP);
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.__skyDebug.v31().setAppMode("eastern"));
    await page.click('.nav-btn[data-tab="via"]');
    await page.waitForTimeout(1200);
    const r = await page.evaluate(() => {
      const t0 = performance.now(); window.__skyDebug.myStar(); const ms = performance.now() - t0;
      const blk = [...document.querySelectorAll("#mystar-list .mystar-blk")];
      return { ms, kinds: blk.map((b) => b.dataset.mystar), txt: document.getElementById("mystar-list").textContent, locked: document.querySelectorAll("#mystar-list .mystar-ev.locked").length, unlock: !!document.querySelector("[data-mystar-unlock]"), html: /<script|onerror/i.test(document.getElementById("mystar-list").innerHTML) };
    });
    assert.deepEqual(r.kinds, ["year", "ruler"]);
    assert.match(r.txt, /Sao chiếu mệnh năm .* \(tuổi mụ \d+\)/);
    assert.match(r.txt, /Cung Mặt Trời ♋ Cự Giải → hành tinh chủ/);
    assert.match(r.txt, /chòm sao thật/);
    assert.ok(r.locked > 0 && r.locked <= 6 && r.unlock, "Explorer sees the next event, the rest blurred: " + r.locked);
    assert.equal(r.html, false);
    assert.ok(r.ms < 1500, "computed fast enough on the device: " + Math.round(r.ms) + " ms");
    // Pro sees the whole path
    await page.evaluate(() => { window.SkyLicense.can = () => true; window.__skyDebug.myStar(); });
    assert.equal(await page.evaluate(() => document.querySelectorAll("#mystar-list .mystar-ev.locked").length), 0);
    // 🔭 points the sky at the planet
    await page.click('[data-mystar="ruler"] [data-mystar-find]');
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__skyDebug.v31().state.activeTab), "sky");
    assert.equal(await page.evaluate(() => (window.__skyDebug.v31().state.lockedTarget || {}).id), "Moon");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-059: a fresh install opens calm (no banner, nothing unread); Tử Vi is named; plain words in the HUD; 🔴 red light covers everything and is remembered", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const FEED = { v: 1, items: [{ id: "old-1", date: "2026-01-01", title: { vi: "Tin có sẵn" } }] };
    await page.addInitScript(() => { window.SKYWARD_NEWS_URL = "https://news.e2e.invalid/news.json"; });
    await page.route("https://news.e2e.invalid/**", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(FEED) }));
    await page.goto(APP.replace("?debug=1", "?debug=1&e2e=fresh"));
    await page.waitForFunction(() => localStorage.getItem("skw_news_init_v1") === "1", null, { timeout: 15000 });
    await page.waitForTimeout(800);
    const st = await page.evaluate(() => ({
      toast: !document.getElementById("news-toast").hidden,
      badge: !document.getElementById("nav-news-badge").classList.contains("hidden"),
      pill: document.getElementById("nav-lbl-eastern").textContent.trim(),
      nav: [...document.querySelectorAll("#app-bottom-nav .nav-btn [id^=nav-lbl-]")].map((b) => b.textContent.trim()),
      modeBar: !!document.getElementById("app-mode-bar"),
      az: document.getElementById("hud-az").textContent,
      alt: document.getElementById("hud-alt").textContent,
    }));
    assert.deepEqual({ toast: st.toast, badge: st.badge, pill: st.pill }, { toast: false, badge: false, pill: "Tử Vi" });
    assert.deepEqual({ nav: st.nav, modeBar: st.modeBar }, { nav: ["Bầu Trời", "Vũ Trụ", "Tử Vi", "Thông Báo", "Tôi"], modeBar: false }, "SKY-196: 5 bottom tabs, no mode bar");
    assert.match(st.az, /^Hướng \d+°$/); assert.match(st.alt, /^Cao [+-]?\d+°$/);
    // red night light: the Lớp switch only (owner: no 🔴 or star-count pill in the header); a red layer over the whole screen; remembered
    assert.equal(await page.evaluate(() => !!document.getElementById("btn-red-night") || !!document.getElementById("status-catalog-dot")), false, "header: no 🔴, no star count");
    await page.evaluate(() => document.getElementById("btn-toggle-nightvis").click());
    const red = await page.evaluate(() => { const o = document.getElementById("red-night"), cs = getComputedStyle(o); return { on: !o.hidden, blend: cs.mixBlendMode, pos: cs.position, pe: cs.pointerEvents, shell: document.getElementById("phone-shell").classList.contains("night-vision"), saved: localStorage.getItem("skw_red_night_v1") }; });
    assert.deepEqual(red, { on: true, blend: "multiply", pos: "fixed", pe: "none", shell: true, saved: "1" });
    await page.reload();
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => !document.getElementById("red-night").hidden), true, "remembered");
    await page.evaluate(() => document.getElementById("btn-toggle-nightvis").click());   // the Lớp switch turns the same light off
    assert.equal(await page.evaluate(() => [document.getElementById("red-night").hidden, localStorage.getItem("skw_red_night_v1")].join()), "true,0");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-057: Earth's card drives its axes across the millennia: tilt of that year, pole star, a chip to come back", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => localStorage.setItem("skw_firstrun_v1", "1"));
    await page.goto(APP);
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.__skyDebug.openSystem({ level: "solar", select: "Earth", focus: true }));
    await page.waitForTimeout(1500);
    // the card's tilt is the obliquity of date (ecliptic of date), 23.44° now
    assert.match(await page.evaluate(() => document.getElementById("sys-card-axis").textContent), /^23[,.]4[34]°/);
    await page.evaluate(() => document.getElementById("sys-ltp-btn").click());
    const set = (y) => page.evaluate((y) => { const s = document.getElementById("sys-ltp-year"); s.value = String(y); s.dispatchEvent(new Event("input", { bubbles: true })); }, y);
    await set(-2800); await page.waitForTimeout(600);
    let out = await page.evaluate(() => document.getElementById("sys-ltp-out").textContent);
    assert.match(out, /2\.801 TCN/); assert.match(out, /Thuban/); assert.match(out, /24,00°/);
    await set(13600); await page.waitForTimeout(600);
    out = await page.evaluate(() => document.getElementById("sys-ltp-out").textContent);
    assert.match(out, /13\.600/); assert.match(out, /Vega/);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().ltpYear), 13600);
    // zoom down to the Earth–Moon view: the axis label carries the year, a chip brings it back
    await page.evaluate(() => window.__skyDebug.openSystem({ level: "earth" }));
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => !document.getElementById("sys-ltp-chip").hidden), true);
    await page.click("#sys-ltp-chip");
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().ltpYear), null);
    assert.equal(await page.evaluate(() => document.getElementById("sys-ltp-chip").hidden), true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-056: zoomed in on the Earth the two axes are named; a selected planet shows its moons (SKY-236: true positions)", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => localStorage.setItem("skw_firstrun_v1", "1"));
    await page.goto(APP);
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.__skyDebug.openSystem({ level: "earth" }));
    await page.waitForTimeout(1200);
    if ((await page.evaluate(() => window.__skyDebug.sysState().prefs.axes)) !== "on") await page.evaluate(() => document.getElementById("sys-tgl-axes").click());
    await page.waitForTimeout(1500);
    const ax = await page.evaluate(() => { const a = window.SkyWebGLEngine.getSystemScreen().aux.axis; return { id: a.id, s: a.s.vis, p: a.p.vis }; });
    assert.deepEqual(ax, { id: "Earth", s: true, p: true });
    for (const [id, n, first] of [["Jupiter", 8, "Metis"], ["Saturn", 13, "Prometheus"], ["Mars", 2, "Phobos"]]) {
      await page.evaluate((id) => window.__skyDebug.openSystem({ level: "solar", select: id, focus: true }), id);
      await page.waitForTimeout(1800);
      const m = await page.evaluate(() => { const m = window.SkyWebGLEngine.getSystemScreen().aux.moons; return m && { parent: m.parent, n: m.n, exact: m.exact, first: m.list[0].id, shown: m.list.slice(0, m.n).filter((o) => o.vis).length }; });
      assert.equal(m.parent, id); assert.equal(m.n, n); assert.equal(m.first, first);
      assert.equal(m.exact, true, "SKY-236: every moon stands where JPL puts it");
      assert.ok(m.shown >= 1, JSON.stringify(m));
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-055: drag follows the finger (no run-ahead), a paused finger does not drift, a flick coasts; wheel zoom glides; ⤢ fits", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => localStorage.setItem("skw_firstrun_v1", "1"));
    await page.goto(APP);
    await page.waitForTimeout(2500);
    await page.evaluate(() => document.getElementById("btn-mode-3d").click());   // SKY-079: the dome is the default now; this test is about the globe
    await page.waitForTimeout(400);
    const r = await page.evaluate(async () => {
      const S = window.__skyDebug.v31().state, c = document.getElementById("sky-canvas"), sl = (ms) => new Promise((res) => setTimeout(res, ms));
      const busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms) { /* spin: events a few ms apart */ } };
      const ev = (type, x, y, id) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true, isPrimary: true, buttons: type === "pointerup" ? 0 : 1 }));
      const wrap = (d) => ((d + 540) % 360) - 180;
      const out = { mode: S.skyMode };
      S.slewingTo = null; S.velAz = 0; S.velAlt = 0;
      // 1) drag, then hold the finger still: the view stays exactly where the finger put it
      const z0 = S.viewAz; let x = 200;
      ev("pointerdown", x, 420, 11);
      for (let i = 0; i < 8; i++) { x -= 8; ev("pointermove", x, 420, 11); await sl(16); }
      const a0 = S.viewAz; out.dragged = wrap(a0 - z0);
      await sl(300); out.holdDrift = wrap(S.viewAz - a0);
      // 2) lift after the pause: no fling
      ev("pointerup", x, 420, 11); await sl(500); out.pauseLiftDrift = wrap(S.viewAz - a0);
      // 3) a quick flick coasts on after the finger lifts
      x = 200; ev("pointerdown", x, 420, 12);
      for (let i = 0; i < 6; i++) { busy(4); x -= 20; ev("pointermove", x, 420, 12); }
      busy(4); ev("pointerup", x, 420, 12);
      const b0 = S.viewAz; await sl(700); out.flick = wrap(S.viewAz - b0);
      return out;
    });
    assert.equal(r.mode, "globe3d");
    assert.ok(Math.abs(r.dragged) > 3, JSON.stringify(r));
    assert.equal(r.holdDrift, 0, "no run-ahead while the finger is down");
    assert.equal(r.pauseLiftDrift, 0, "a finger that stopped does not fling");
    assert.ok(Math.abs(r.flick) > 5, "a flick coasts: " + r.flick);
    // wheel on the flat dome glides to its target instead of jumping
    await page.click("#btn-mode-pick");
    await page.click("#btn-mode-2d");
    await page.waitForTimeout(500);
    const w = await page.evaluate(async () => {
      const S = window.__skyDebug.v31().state, c = document.getElementById("sky-canvas");
      S.slewingTo = null; S.fov = 80; S.fovTarget = null;
      for (let i = 0; i < 10; i++) c.dispatchEvent(new WheelEvent("wheel", { deltaY: -20, bubbles: true, cancelable: true }));
      const target = S.fovTarget, right = S.fov;
      // the glide is counted in frames, and a software renderer draws only a few a second
      for (let i = 0; i < 60 && S.fovTarget !== null; i++) await new Promise((res) => setTimeout(res, 100));
      return { target, right, end: S.fov, left: S.fovTarget };
    });
    assert.ok(w.target > 55 && w.target < 70, "10 small trackpad steps zoom in proportionally: " + JSON.stringify(w));
    assert.equal(w.right, 80, "not applied in one jump");
    assert.ok(Math.abs(w.end - w.target) < 0.1 && w.left === null, JSON.stringify(w));
    // ⤢ fits: the dome opens to its widest, the globe returns to fit the screen
    // the glides are counted in frames, so wait for where they end, not for a time
    await page.click("#btn-zoom-fit");
    await page.waitForFunction(() => Math.abs(window.__skyDebug.v31().state.fov - 92) < 0.2, null, { timeout: 20000 });
    await page.click("#btn-mode-pick");
    await page.click("#btn-mode-3d");
    await page.waitForTimeout(400);
    await page.evaluate(() => { const S = window.__skyDebug.v31().state; S.targetGlobeZoom = 2.6; });
    await page.waitForTimeout(600);
    await page.click("#btn-zoom-fit");
    await page.waitForFunction(() => Math.abs(window.__skyDebug.v31().state.globeZoom - 1) < 0.02, null, { timeout: 20000 });
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-054: a sky event that is over stays in Thông Báo as missed; ⏪ replays its best moment and says when it comes back", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => localStorage.setItem("skw_firstrun_v1", "1"));
    await page.goto(APP);
    await page.waitForTimeout(2500);
    await page.click('.nav-btn[data-tab="news"]');
    await page.waitForTimeout(600);
    // a new or full moon happens every two weeks, so the last 30 days always hold one
    assert.ok(await visible(page, "#news-past-wrap"));
    const past = await page.evaluate(() => [...document.querySelectorAll("#news-past .news-card")].map((c) => ({ miss: !!c.querySelector(".news-miss"), unread: c.classList.contains("unread"), btn: (c.querySelector(".news-act") || {}).textContent })));
    assert.ok(past.length >= 1 && past.every((c) => c.miss && !c.unread && /Xem lại/.test(c.btn)), JSON.stringify(past));
    const t0 = Date.now();
    await page.locator("#news-past .news-act").first().click();
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => window.__skyDebug.v31().state.activeTab), "sky");
    assert.ok(await visible(page, "#replay-bar"));
    assert.match(await page.textContent("#replay-bar"), /Đang xem lại · .*Bạn đã lỡ lần này · lần tới: \d\d\/\d\d\/\d{4}/s);
    const sim = await page.evaluate(() => window.__skyDebug.getSimMs());
    assert.ok(sim < t0 - 3600e3 && sim > t0 - 31 * 86400e3, "the sky went back: " + new Date(sim).toISOString());
    await page.click("#replay-live");
    await page.waitForTimeout(300);
    assert.equal(await visible(page, "#replay-bar"), false);
    assert.ok(Math.abs(await page.evaluate(() => window.__skyDebug.getSimMs()) - Date.now()) < 120e3, "⟲ LIVE returns to now");
    // a picked star has 🚀 Du hành at the top of its card, no scrolling needed
    await page.evaluate(() => window.__skyDebug.openDetail("Vega"));
    await page.waitForTimeout(300);
    assert.ok(await visible(page, "#det-btn-fly-mini"));
    await page.click("#det-btn-fly-mini");
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => window.__skyDebug.v31().state.skyMode), "cockpit3d");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-053: 💬 Hỏi đáp answers offline, says not-yet features are in development, and its buttons open the app's own places", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      localStorage.setItem("skw_firstrun_v1", "1");
      localStorage.setItem("SKYWARD_PEOPLE_V1", JSON.stringify({ activeId: "p1", people: [{ id: "p1", name: "Sơn", relation: "self", dob: "1990-07-15", birthTime: "08:30", gender: "male" }] }));
    });
    await page.goto(APP);
    await page.waitForTimeout(2500);
    await openHelp(page);
    assert.ok(await visible(page, "#help-chat"));
    assert.ok(await page.locator("#help-log .help-sug").count() >= 5, "welcome shows topic chips");
    const ask = async (q) => { await page.fill("#help-input", q); await page.press("#help-input", "Enter"); };
    await ask("có bản cho iphone không");
    assert.match(await page.locator("#help-log .help-msg.bot").last().textContent(), /đang trong quá trình phát triển/);
    // typed text is shown as text, never as HTML
    await ask("<img src=x onerror=alert(1)> tìm sao");
    assert.equal(await page.locator("#help-log img").count(), 0);
    await ask("tìm sao Vega");
    await page.locator('#help-log .help-act[data-help-act="search:sao Vega"]').click();
    await page.waitForTimeout(500);
    assert.equal(await visible(page, "#help-chat"), false, "on a phone the chat steps aside");
    assert.equal(await page.inputValue("#search-input"), "sao Vega");
    assert.ok(await visible(page, "#search-drawer"));
    await page.evaluate(() => document.getElementById("search-drawer").classList.add("hidden"));
    // a topic chip answers directly; its button jumps to ⭐ Sao của tôi in Vía (eastern layout)
    await openHelp(page);
    await page.locator('#help-log .help-sug[data-help-topic="mystar"]').first().click();
    await page.locator('#help-log .help-act[data-help-act="mystar"]').last().click();
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__skyDebug.v31().state.activeTab), "via");
    assert.ok(await visible(page, "#mystar-card"));
    // English
    await page.click("#lang-pill-en");
    await page.click("#btn-ea-help");   // SKY-064: Tử Vi has its own 💬 (the sky's one sits by the search box)
    assert.equal((await page.textContent("#btn-help-chat-lbl")).trim(), "Help");
    await ask("how do I see black holes");
    await page.locator('#help-log .help-act[data-help-act="lab:bh"]').last().click();
    await page.waitForTimeout(600);
    assert.ok(await visible(page, "#pl-pane-bh"), "the Black hole lab tab opens");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-047: 🔔 Thông Báo tab: the owner's posts and the week's sky events, an unread dot, plain text only, actions open the app's own places", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const FEED = { v: 1, items: [
      { id: "e2e-1", date: "2026-01-02", tag: "update", title: { vi: "Tin thử <img src=x onerror=window.__pwn=1>", en: "Test" }, body: { vi: "Nội dung thử" }, action: { type: "tab", value: "settings" } },
      { id: "e2e-0", date: "2026-01-01", title: { vi: "Tin cũ hơn" }, action: { type: "url", value: "javascript:window.__pwn=2" } },
    ] };
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    // not a fresh install (SKY-059 starts a fresh one with nothing unread): these posts arrive after the first visit
    await page.addInitScript(() => { window.SKYWARD_NEWS_URL = "https://news.e2e.invalid/news.json"; try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); } catch (e) { /* ignore */ } });
    await page.route("https://news.e2e.invalid/**", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(FEED) }));
    await page.goto(APP);
    await page.waitForFunction(() => document.readyState === "complete");
    // the bell is on the nav in the default (2-tab) mode, with an unread dot once the feed is in
    assert.equal(await visible(page, '.nav-btn[data-tab="news"]'), true);
    await page.waitForFunction(() => { const b = document.getElementById("nav-news-badge"); return b && !b.classList.contains("hidden"); }, null, { timeout: 15000 });
    assert.ok(Number(await page.textContent("#nav-news-badge")) >= 2);
    await page.click('.nav-btn[data-tab="news"]');
    await page.waitForTimeout(500);
    assert.equal(await visible(page, "#tab-panel-news"), true);
    const titles = await page.$$eval("#news-feed [data-news-id]", (els) => els.map((e) => e.dataset.newsId));
    assert.deepEqual(titles, ["e2e-1", "e2e-0"], "newest first");
    assert.match(await page.textContent("#news-feed"), /<img src=x/, "the markup shows as text");
    assert.equal(await page.$$eval("#tab-panel-news img", (x) => x.length), 0, "no element was injected");
    assert.equal(await page.evaluate(() => window.__pwn), undefined);
    assert.equal(await page.$$eval('[data-news-id="e2e-0"] [data-news-act]', (x) => x.length), 0, "a javascript: link gets no button");
    assert.equal(await page.evaluate(() => document.getElementById("nav-news-badge").classList.contains("hidden")), true, "opening the tab marks everything read");
    // the week's sky events section is there (its rows depend on today's date and place)
    assert.equal(await visible(page, "#news-sky-title"), true);
    await page.click('[data-news-id="e2e-1"] [data-news-act]');
    await page.waitForTimeout(400);
    assert.equal(await visible(page, "#tab-panel-settings"), true, "the post's action opened Settings");
    // the five-tab (eastern) layout has room for the bell too, without sideways scrolling
    await page.click('.nav-btn[data-tab="via"]').catch(() => {});
    await page.evaluate(() => window.__skyDebug && window.__skyDebug.v31 && window.__skyDebug.v31().setAppMode("eastern"));
    await page.waitForTimeout(300);
    assert.equal(await visible(page, '.nav-btn[data-tab="news"]'), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-048: a new post slides in as a small banner inside the app, once; no system notifications", { skip, timeout: 180000 }, async () => {
  const site = await serveRepo();   // over http: the reload below must find what the first visit stored
  const browser = await chromium.launch();
  const feed = (ids) => ({ v: 1, items: ids.map((id, i) => ({ id, date: "2026-01-0" + (i + 1), title: { vi: "Tin " + id, en: "Post " + id }, body: { vi: "Nội dung " + id } })) });
  async function open(init, feeds) {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    // not a fresh install (SKY-059 starts a fresh one with nothing unread): these posts arrive after the first visit
    await page.addInitScript(() => { window.SKYWARD_NEWS_URL = "https://news.e2e.invalid/news.json"; try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); } catch (e) { /* ignore */ } });
    if (init) await page.addInitScript(init);
    let n = 0;
    await page.route("https://news.e2e.invalid/**", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: JSON.stringify(feeds[Math.min(n++, feeds.length - 1)]) }));
    await page.goto(site.url);
    await page.waitForFunction(() => document.readyState === "complete");
    return { page, errors };
  }
  try {
    // 1) notifications off: the newest unread post appears as a small banner in the app, once
    {
      const { page, errors } = await open(null, [feed(["n2", "n1"])]);
      await page.waitForFunction(() => { const t = document.getElementById("news-toast"); return t && !t.hidden; }, null, { timeout: 15000 });
      assert.match(await page.textContent("#news-toast"), /Tin n1/);
      await page.click("#news-toast");
      await page.waitForTimeout(400);
      assert.equal(await visible(page, "#tab-panel-news"), true, "tapping the banner opens Thông Báo");
      // Chromium commits localStorage asynchronously; leaving the page (unload) flushes it, a plain reload under load may not
      await page.waitForTimeout(1500);
      await page.goto("about:blank");
      await page.goto(site.url);
      await page.waitForTimeout(3500);
      const again = await page.evaluate(() => ({ hidden: document.getElementById("news-toast").hidden, txt: document.getElementById("news-toast").textContent, ann: localStorage.getItem("skw_news_announced_v1") }));
      assert.equal(again.hidden, true, "not announced twice: " + JSON.stringify(again));
      assert.deepEqual(errors, []);
      await page.close();
    }
    // 2) no system notification is ever asked for, and there is no phone-notification switch
    {
      const mock = () => { window.__asked = 0; window.Notification = class { static requestPermission() { window.__asked++; return Promise.resolve("granted"); } }; window.Notification.permission = "default"; };
      const { page, errors } = await open(mock, [feed(["w1"])]);
      await page.waitForTimeout(3000);
      await page.click('.nav-btn[data-tab="news"]');
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(() => window.__asked), 0);
      assert.equal(await page.$$eval("#tab-panel-news button", (b) => b.filter((x) => /^(Bật|Đang bật)$/.test(x.textContent.trim())).length), 0);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); await site.close(); }
});

test("SKY-061: 💥 Big Bang plays the history of the universe, with computed z and T, sources and the Sun's fate", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug && window.SkyCosmos && window.SkyCosmosView, null, { timeout: 15000 });
    await page.evaluate(() => { window.SkyLicense.can = () => true; });   // stand-in for a Pro account: the far future is Pro (SKY-071 tests the gate)
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(800);
    assert.ok(await page.isVisible("#cos-open"), "the 💥 Big Bang button sits on the map's bottom bar");
    await page.click("#cos-open");
    await page.waitForTimeout(500);
    assert.ok(await page.isVisible("#cos-modal"), "opens full screen");
    assert.equal(await page.getAttribute("#cos-play", "aria-pressed"), "true", "plays from the Big Bang");
    const box = await page.evaluate(() => document.getElementById("cos-modal").getBoundingClientRect().toJSON());
    assert.ok(box.top === 0 && box.height >= 840, "covers the whole screen " + JSON.stringify(box));
    await page.click("#cos-play");   // pause
    assert.equal(await page.getAttribute("#cos-play", "aria-pressed"), "false");
    const go = (id) => page.evaluate((id) => { const C = window.SkyCosmos, e = C.EPOCHS.find((x) => x.id === id), sl = document.getElementById("cos-u"); sl.value = String(C.uOfT(e.t) + 0.2); sl.dispatchEvent(new Event("input")); }, id);
    await go("cmb");
    assert.equal(await page.textContent("#cos-ep-name"), "Bức xạ nền vũ trụ");
    assert.match(await page.textContent("#cos-time"), /nghìn năm sau Big Bang/);
    assert.match(await page.textContent("#cos-read"), /^z = 1\.0\d\d · T = 2\.9\d\d K/);
    assert.match(await page.textContent("#cos-ep-src"), /Planck 2018/);
    await page.click("#cos-next");
    assert.equal(await page.textContent("#cos-ep-name"), "Thời kỳ tối");
    await go("inflation");
    assert.equal(await page.isVisible("#cos-ep-tag"), true);
    assert.equal(await page.textContent("#cos-ep-tag"), "giả thuyết", "inflation is flagged as a hypothesis");
    await go("redgiant");
    assert.match(await page.textContent("#cos-ep-desc"), /Sao Thủy, Sao Kim/);
    assert.match(await page.textContent("#cos-time"), /tỷ năm nữa/);
    await page.click("#cos-now");
    assert.equal(await page.textContent("#cos-ep-name"), "Hôm nay");
    assert.match(await page.textContent("#cos-read"), /T = 2,73 K · kích thước hôm nay/);
    await page.click("#cos-close");
    assert.equal(await page.isVisible("#cos-modal"), false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-062: deep time in the 3D Solar System — ⏪ when Earth formed, ⏩ when it is swallowed; the Sun grows, planets vanish, orbits widen", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug && window.SkyDeep, null, { timeout: 15000 });
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Earth", focus: false }));
    await page.waitForTimeout(1200);
    assert.ok(await page.isVisible("#sys-card-born") && await page.isVisible("#sys-card-end"), "the card offers its beginning and end");
    assert.equal(await page.textContent("#sys-card-end"), "⏩ Lúc bị nuốt");
    const vis = () => page.evaluate(() => { const st = window.__skyDebug.sysState(); return { vis: st.frameVis || {}, deep: st.frameDeep }; });
    await page.evaluate(() => document.getElementById("sys-card-born").click());
    await page.waitForTimeout(3200);
    assert.equal(await page.isVisible("#sys-deep-bar"), true, "the deep-time bar shows");
    assert.equal(await page.textContent("#sys-deep-rel"), "4,51 tỷ năm trước");
    assert.match(await page.textContent("#sys-deep-evt"), /Mặt Trăng.*Barboni/);
    let v = await vis();
    assert.ok(v.deep && v.vis.Earth === true && v.deep.orbit === 1, JSON.stringify(v));
    await page.evaluate(() => document.getElementById("sys-card-end").click());
    await page.waitForTimeout(3800);
    assert.equal(await page.textContent("#sys-deep-rel"), "7,6 tỷ năm nữa");
    assert.match(await page.textContent("#sys-deep-phase"), /sao khổng lồ đỏ/);
    v = await vis();
    assert.ok(v.vis.Earth === false && v.vis.Venus === false && v.vis.Mercury === false && v.vis.Mars === true, "Mercury, Venus, Earth swallowed: " + JSON.stringify(v.vis));
    assert.ok(v.deep.sunAU > 1.1 && v.deep.orbit > 1.45, "the Sun at ~1.2 AU, orbits widened: " + JSON.stringify(v.deep));
    // the slider back to the young Sun: the dusty disc, no Earth yet
    await page.evaluate(() => { const sl = document.getElementById("sys-deep-u"); sl.value = String(window.SkyDeep.uOfAge(0.001)); sl.dispatchEvent(new Event("input")); });
    await page.waitForTimeout(600);
    v = await vis();
    assert.ok(v.deep.disk > 0.9 && v.vis.Earth === false && v.vis.Jupiter === true, JSON.stringify(v));
    await page.click("#sys-deep-x");
    await page.waitForTimeout(500);
    assert.equal(await page.isVisible("#sys-deep-bar"), false);
    v = await vis();
    assert.ok(v.deep === null && v.vis.Earth === true, "back to today");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-065: a timeline for anything on the map — the Milky Way turns, the universe expands, stars are born and die; the planet surface opens deep time", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug && window.SkyLife, null, { timeout: 15000 });
    await page.evaluate(() => { window.SkyLicense.can = () => true; });   // stand-in for a Pro account: the far future is Pro (SKY-071 tests the gate)
    const st = () => page.evaluate(() => { const x = window.__skyDebug.sysState(), g = (id) => document.getElementById(id); return { life: x.life, xf: x.uniXf, bar: !g("sys-deep-bar").hidden, rel: g("sys-deep-rel").textContent, evt: g("sys-deep-evt").textContent, card: g("sys-card-deep").textContent, born: g("sys-card-born"), end: g("sys-card-end").textContent, bornHidden: g("sys-card-born").hidden }; });
    const slide = (lv, tGyr) => page.evaluate(([lv, t]) => { const e = document.getElementById("sys-deep-u"), Lf = window.SkyLife; e.value = String(Lf.uOfT(t, Lf.levelModel(lv))); e.dispatchEvent(new Event("input")); }, [lv, tGyr]);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(1000);
    // the Milky Way: ⏳ opens its own timeline; half a galactic year turns the disc by ~π (clockwise)
    await page.evaluate(() => window.__skyDebug.uniSetLevel("galaxy"));
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById("sys-deep-btn").click());
    await page.waitForTimeout(300);
    let s = await st();
    assert.equal(s.life.key, "MilkyWay"); assert.ok(s.bar); assert.equal(s.rel, "Hôm nay");
    await slide("galaxy", 0.108);
    await page.waitForTimeout(400);
    s = await st();
    assert.ok(Math.abs(s.xf.rot + Math.PI) < 0.3, `rot ${s.xf.rot}`);
    assert.match(s.evt, /Tiếp theo, sau .*Magellan/, "between events it says what comes next");
    // Sgr A*: its end is far beyond the scale, so the button says "the future"
    await page.evaluate(() => window.__skyDebug.uniOpen("galaxy", "SgrA"));
    await page.waitForTimeout(800);
    assert.equal((await st()).end, "⏩ Tương lai");
    // the universe: 12 Gyr ago distances were ~0.2 of today's
    await page.evaluate(() => window.__skyDebug.uniSetLevel("universe"));
    await page.waitForTimeout(1500);
    assert.equal((await st()).life, null, "a timeline belongs to its level");
    await page.evaluate(() => document.getElementById("sys-deep-btn").click());
    await slide("universe", -12);
    await page.waitForTimeout(500);
    s = await st();
    assert.ok(s.xf.scale > 0.15 && s.xf.scale < 0.3, `scale ${s.xf.scale}`);
    assert.match(s.evt, /JADES.*Carniani/);
    // stars: Sirius has a measured age; its end is a white dwarf; a star without a measured age gets no birth date
    await page.evaluate(() => window.__skyDebug.uniSetLevel("neigh"));
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__skyDebug.uniOpen("neigh", "Sirius"));
    await page.waitForTimeout(800);
    assert.match((await st()).card, /242 triệu năm trước.*Bond/);
    await page.evaluate(() => document.getElementById("sys-card-end").click());
    await page.waitForTimeout(3600);
    s = await st();
    assert.match(s.rel, /^1,1\d? tỷ năm nữa$/); assert.match(s.evt, /sao lùn trắng/);
    const anon = await page.evaluate(() => { const C = window.SkyCosmicMap, SL = window.SkyStarLife; const it = C.levelItems("neigh").find((x) => x.kind === "star" && /^K/.test(x.spec || "") && !SL.CURATED[x.id] && !SL.CURATED[x.catId]); return it && it.id; });
    assert.ok(anon, "a K dwarf without a measured age");
    await page.evaluate((id) => window.__skyDebug.uniOpen("neigh", id), anon);
    await page.waitForTimeout(800);
    s = await st();
    assert.equal(s.bornHidden, true, "no invented birth date"); assert.match(s.card, /Tuổi chưa đo/);
    // from a planet's surface: ⏳ opens the Solar System at today with that planet picked
    await page.evaluate(() => document.getElementById("btn-mode-orbit").click());
    await page.waitForTimeout(1500);
    assert.ok(await page.isVisible("#orb-btn-deep"));
    await page.click("#orb-btn-deep");
    await page.waitForTimeout(1200);
    const ss = await page.evaluate(() => window.__skyDebug.sysState());
    assert.ok(ss.deepAge > 4.5 && ss.deepAge < 4.6 && ss.selectedId, `deep ${ss.deepAge} ${ss.selectedId}`);
    assert.ok(await page.isVisible("#sys-card-born"));
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-066: 🎭 Hóa thân — become a planet, a telescope, Voyager 1 or a ray of light; the camera stands where it is and the card gives real numbers", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    const st = () => page.evaluate(() => { const x = window.__skyDebug.sysState(), g = (id) => document.getElementById(id); return { emb: x.embody, hud: x.embHud, vis: x.frameVis, mode: x.skyMode, title: g("emb-title").textContent, rows: [...document.querySelectorAll("#emb-rows li")].map((l) => l.textContent).join(" | "), note: g("emb-note").textContent }; });
    // the chip on the Sky opens the map and the picker
    await page.click("#btn-chip-embody");
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => document.getElementById("emb-pick").hidden), false);
    assert.equal(await page.locator("#emb-pick-list button").count(), 13, "9 planets, JWST, Hubble, Voyager 1, a ray of light");
    // SKY-074: one row of icons near the thumb, not a block of text over the view
    { const p = await page.evaluate(() => { const r = document.getElementById("emb-pick").getBoundingClientRect(), tops = new Set([...document.querySelectorAll("#emb-pick-list button")].map((b) => Math.round(b.offsetTop))), labels = [...document.querySelectorAll("#emb-pick-list button")].map((b) => b.getAttribute("aria-label") || ""); return { y: r.top, h: r.height, rows: tops.size, labels, sub: !!document.getElementById("emb-pick-sub") }; });
      assert.equal(p.rows, 1, "a single row"); assert.ok(p.h < 110 && p.y > 844 / 2, JSON.stringify(p)); assert.equal(p.sub, false, "no paragraph");
      assert.ok(p.labels.every((l) => l.length > 2), "every icon is named for screen readers"); }
    assert.equal(await page.isVisible("#guide-offer"), false, "the guide hint does not sit on the row");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#emb-pick-list .emb-nm")].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent)), [], "no name is cut off");
    await page.click('[data-emb="body:Mars"]');
    await page.waitForTimeout(1200);
    let s = await st();
    assert.equal(s.mode, "system3d");
    assert.deepEqual(s.emb, { kind: "body", id: "Mars", look: "Sun" });
    assert.ok(s.hud);
    assert.equal(s.vis.Mars, false, "you are Mars, so Mars is not drawn in front of you");
    assert.match(s.title, /Sao Hỏa/);
    assert.match(s.rows, /24,7 giờ/); assert.match(s.rows, /687 ngày/); assert.match(s.rows, /23 kg/); assert.match(s.rows, /0,6\d lần/);
    // SKY-073: the view comes first — a one-line card at the bottom, details on tap
    assert.equal(await page.locator("#emb-rows").isVisible(), false, "details folded by default");
    assert.match(await page.textContent("#emb-sum"), /24,7 giờ/);
    { const r = await page.locator("#emb-hud").boundingBox(); assert.ok(r.height < 90 && r.y > 844 / 2, JSON.stringify(r)); }
    assert.equal(await page.isVisible("#guide-offer"), false, "nothing sits on the card");
    assert.match(await page.textContent("#btn-chip-embody"), /Nhập vai/);
    await page.click("#emb-min");
    assert.equal(await page.locator("#emb-rows").isVisible(), true);
    await page.click("[data-emb-look]");
    assert.equal((await st()).emb.look, "Earth");
    await page.click("#emb-min");
    assert.equal(await page.locator("#emb-rows").isVisible(), false);
    // Voyager 1: ≈ 1 light-day (Nov 2026 milestone)
    await page.evaluate(() => document.getElementById("btn-chip-embody").click());
    await page.click('[data-emb="vgr"]');
    await page.waitForTimeout(600);
    s = await st();
    assert.match(s.rows, /AU/); assert.match(s.note, /1 ngày ánh sáng/);
    // JWST says honestly that it never faces Earth
    await page.evaluate(() => document.getElementById("btn-chip-embody").click());
    await page.click('[data-emb="tool:JWST"]');
    await page.waitForTimeout(600);
    s = await st();
    assert.match(s.rows, /6,5 m/); assert.match(s.note, /quay lưng/);
    // a ray of light: your own clock stays at 0
    await page.evaluate(() => document.getElementById("btn-chip-embody").click());
    await page.click('[data-emb="photon"]');
    await page.waitForTimeout(600);
    s = await st();
    assert.match(s.rows, /0 giây — không hề chạy/);
    // the planet card offers it too; leaving the solar level ends it
    await page.click("#emb-x");
    assert.equal((await st()).emb, null);
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Jupiter" }));
    await page.waitForTimeout(1200);
    await page.evaluate(() => document.getElementById("sys-card-embody").click());
    await page.waitForTimeout(500);
    assert.equal((await st()).emb.id, "Jupiter");
    await page.evaluate(() => window.__skyDebug.uniSetLevel("galaxy"));
    await page.waitForTimeout(800);
    s = await st();
    assert.equal(s.emb, null); assert.equal(s.hud, false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-068: a calm first screen — the welcome asks for your place instead of assuming one; 3 chips, the rest behind ✨ Thêm", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 21.0285, longitude: 105.8542 }, permissions: ["geolocation"] });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => localStorage.setItem("skw_news_init_v1", "1"));
    await page.goto(APP);
    await page.waitForSelector("#wow-card:not([hidden])", { timeout: 15000 });
    assert.equal(await page.textContent("#wow-title"), "Chào bạn 👋", "the default place is not the user's place");
    assert.equal(await page.textContent("#wow-place"), "Bầu trời mẫu · TP. Hồ Chí Minh, Việt Nam (UTC+7)");   // SKY-144
    assert.ok(await page.isVisible("#wow-loc"));
    await page.click("#wow-loc");
    await page.waitForFunction(() => !/Bầu trời mẫu/.test(document.getElementById("wow-place").textContent), null, { timeout: 8000 });
    assert.ok(await page.isVisible("#wow-card"), "the card stays and is redone for the real place");
    assert.equal(await page.isVisible("#wow-loc"), false);
    await page.click("#wow-skip");
    // the quick bar: two chips + More (SKY-202 moved Role-play into #chip-more)
    const shown = await page.evaluate(() => [...document.querySelectorAll("#sky-quick-bar > button")].filter((b) => b.offsetParent).map((b) => b.id));
    assert.deepEqual(shown, ["btn-chip-tonight", "btn-chip-ar", "btn-chip-more"], "SKY-202: Role-play lives in More");
    await page.click("#btn-chip-more");
    assert.equal(await page.getAttribute("#btn-chip-more", "aria-expanded"), "true");
    assert.equal(await page.locator("#chip-more button:visible").count(), 10, "SKY-202 adds Role-play to #chip-more");
    await page.click("#btn-chip-andromeda");
    assert.equal(await page.isVisible("#chip-more"), false, "picking one closes the panel");
    // English labels
    await page.click("#lang-pill-en");
    assert.match(await page.textContent("#btn-chip-embody"), /Role-play/);
    assert.match(await page.textContent("#btn-chip-more"), /More/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-069: on a phone the sky's chrome is lighter — no Full, no +/− (pinch zooms), 🗣 lives in Lớp; desktops keep them", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const shown = (page) => page.evaluate(() => ["btn-toggle-fullscreen", "btn-zoom-in", "btn-zoom-out", "btn-guide", "btn-zoom-fit", "btn-view-reset", "btn-toggle-tools", "btn-physics-lab"].filter((id) => { const e = document.getElementById(id); return e && e.offsetParent && e.getBoundingClientRect().width > 0; }));
    const open = async (opts) => {
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
      await page.goto(APP);
      await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
      await page.waitForTimeout(800);
      return { page, errors };
    };
    const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    assert.equal(await phone.page.getAttribute("#btn-rocker-toggle", "aria-expanded"), "false", "SKY-202: rocker starts collapsed");
    await phone.page.tap("#btn-rocker-toggle");
    assert.equal(await phone.page.getAttribute("#btn-rocker-toggle", "aria-expanded"), "true");
    const ph = await shown(phone.page);
    for (const id of ["btn-toggle-fullscreen", "btn-zoom-in", "btn-zoom-out", "btn-guide"]) assert.ok(!ph.includes(id), id + " is hidden on a phone");
    for (const id of ["btn-zoom-fit", "btn-view-reset", "btn-toggle-tools"]) assert.ok(ph.includes(id), id + " stays");
    assert.ok(!ph.includes("btn-physics-lab"), "SKY-176: physics is not over the plain sky");
    await phone.page.tap("#btn-toggle-tools");
    assert.ok(await phone.page.isVisible("#btn-tools-guide"), "🗣 is in Lớp");
    assert.equal(await phone.page.getAttribute("#btn-tools-guide", "data-guide"), "auto");
    await phone.page.tap("#btn-tools-guide");
    await phone.page.waitForTimeout(500);
    assert.equal(await phone.page.isVisible("#sky-tools-popover"), false, "Lớp closes so the guide can be seen");
    assert.equal(await phone.page.evaluate(() => document.getElementById("guide-bar").hidden), false, "the guide plays");
    assert.deepEqual(phone.errors, []);
    const desk = await open({ viewport: { width: 1280, height: 800 } });
    const dk = await shown(desk.page);
    for (const id of ["btn-toggle-fullscreen", "btn-zoom-in", "btn-zoom-out", "btn-guide"]) assert.ok(dk.includes(id), id + " stays on a desktop");
    assert.deepEqual(desk.errors, []);
  } finally { await browser.close(); }
});

test("SKY-070: one view switcher — “🌐 Tinh Cầu ▾” opens the 5 views with a line on what each is", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(600);
    const modeIds = ["btn-mode-3d", "btn-mode-2d", "btn-mode-cockpit", "btn-mode-orbit", "btn-mode-system"];
    const visibleModes = () => page.evaluate((ids) => ids.filter((id) => document.getElementById(id).offsetParent), modeIds);
    assert.deepEqual(await visibleModes(), [], "the five buttons are folded away");
    assert.match(await page.textContent("#btn-mode-pick"), /Vòm Trời/, "SKY-079: the dome is the default");
    assert.equal(await page.getAttribute("#btn-mode-pick", "aria-expanded"), "false");
    await page.click("#btn-mode-pick");
    assert.equal(await page.getAttribute("#btn-mode-pick", "aria-expanded"), "true");
    assert.deepEqual(await visibleModes(), modeIds);
    const descs = await page.$$eval("#mode-menu .mb-desc", (els) => els.map((e) => e.textContent.trim()));
    assert.equal(descs.length, 5); assert.ok(descs.every((d) => d.length > 10), JSON.stringify(descs));
    assert.equal(await page.getAttribute("#btn-mode-2d", "aria-checked"), "true");
    await page.click("#btn-mode-system");
    await page.waitForTimeout(800);
    assert.equal(await page.isVisible("#mode-menu"), false, "picking closes the menu");
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().skyMode), "system3d");
    assert.match(await page.textContent("#btn-mode-pick"), /Vũ trụ/);
    // outside tap closes; English labels
    await page.click("#btn-mode-pick");
    { const r = await page.locator("#mode-menu").boundingBox(); await page.mouse.click(200, Math.round(r.y + r.height + 60)); }
    assert.equal(await page.isVisible("#mode-menu"), false);
    await page.click("#lang-pill-en");
    await page.click("#btn-mode-pick");
    assert.match(await page.textContent("#mode-menu"), /Sphere/);
    await page.click("#btn-mode-3d");
    assert.match(await page.textContent("#btn-mode-pick"), /Sphere/);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-071: Free/Pro — the far future and the Pro embodiments are previewed, then locked; the past, today and the planets stay free; Pro sees all", { skip, timeout: 180000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug && window.SkyDeep && window.SkyProGates, null, { timeout: 15000 });
    const fut = () => page.evaluate(() => window.__skyDebug.sysState().deepAge - window.SkyDeep.NOW_AGE);
    const lockShown = (id) => page.evaluate((id) => { const e = document.getElementById(id); return !!e && !e.hidden && !!e.offsetParent; }, id);
    // Solar deep time: the past is free, a drag into the far future stops at +1 Myr with the lock
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Sun" }));
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.getElementById("sys-deep-btn").click());
    const drag = (age) => page.evaluate((a) => { const e = document.getElementById("sys-deep-u"); e.value = String(window.SkyDeep.uOfAge(a)); e.dispatchEvent(new Event("input")); }, age);
    await drag(1);
    assert.ok(Math.abs((await fut()) + 3.57) < 0.05, "4.5 Gyr ago is free");
    assert.equal(await lockShown("sys-deep-lock"), false);
    await drag(12);
    assert.ok((await fut()) <= 0.0011, "clamped: " + (await fut()));
    assert.ok(await lockShown("sys-deep-lock"));
    assert.match(await page.textContent("#sys-deep-lock"), /Pro/);
    // ⏩ the Sun's end: a preview of the scene, then back to today with the lock
    await page.evaluate(() => document.getElementById("sys-card-end").click());
    await page.waitForTimeout(4200);
    assert.ok((await fut()) > 1, "the preview shows the far future: " + (await fut()));
    await page.waitForTimeout(6500);
    assert.ok(Math.abs(await fut()) < 0.0011, "back to today after the preview");
    assert.ok(await lockShown("sys-deep-lock"));
    // the universe-map timelines follow the same rule
    await page.evaluate(() => window.__skyDebug.uniSetLevel("galaxy"));
    await page.waitForTimeout(1200);
    await page.evaluate(() => document.getElementById("sys-deep-btn").click());
    await page.evaluate(() => { const e = document.getElementById("sys-deep-u"), Lf = window.SkyLife; e.value = String(Lf.uOfT(5, Lf.levelModel("galaxy"))); e.dispatchEvent(new Event("input")); });
    assert.ok((await page.evaluate(() => window.__skyDebug.sysState().life.t)) <= 0.0011);
    assert.ok(await lockShown("sys-deep-lock"));
    // Hóa thân: a planet stays; a ray of light is an 8 s preview, then the lock
    await page.evaluate(() => window.__skyDebug.uniSetLevel("solar"));
    await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById("btn-chip-embody").click());
    assert.match(await page.textContent('[data-emb="photon"]'), /Pro/);
    assert.doesNotMatch(await page.textContent('[data-emb="body:Mars"]'), /Pro/);
    await page.click('[data-emb="photon"]');
    await page.waitForTimeout(800);
    assert.equal((await page.evaluate(() => window.__skyDebug.sysState().embody)).kind, "photon");
    await page.waitForTimeout(8000);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().embody), null, "the preview ends");
    assert.match(await page.textContent("#emb-title"), /Pro/);
    assert.ok(await page.isVisible("[data-emb-unlock]"));
    await page.click("#emb-x");
    await page.evaluate(() => document.getElementById("btn-chip-embody").click());
    await page.click('[data-emb="body:Mars"]');
    await page.waitForTimeout(8800);
    assert.equal((await page.evaluate(() => window.__skyDebug.sysState().embody)).id, "Mars", "planets have no time limit");
    await page.click("#emb-x");
    // the history of the universe: today is free, the far future locks
    await page.evaluate(() => document.getElementById("cos-open").click());
    await page.waitForTimeout(600);
    await page.evaluate(() => { const e = document.getElementById("cos-u"); e.value = "950"; e.dispatchEvent(new Event("input")); });
    const cu = await page.evaluate(() => window.__skyDebug.v31().state.cos.u);
    assert.ok(cu < 765, "clamped near today: " + cu);
    assert.ok(await lockShown("cos-lock"));
    await page.evaluate(() => document.getElementById("cos-close").click());
    // Pro sees the far future
    await page.evaluate(() => { window.SkyLicense.can = () => true; });
    await page.evaluate(() => document.getElementById("sys-deep-btn").click());
    await page.waitForTimeout(300);
    if ((await page.evaluate(() => window.__skyDebug.sysState().deepAge)) == null) await page.evaluate(() => document.getElementById("sys-deep-btn").click());
    await drag(12);
    assert.ok((await fut()) > 7, "Pro: " + (await fut()));
    assert.equal(await lockShown("sys-deep-lock"), false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-075: a post about the universe map opens the map (with its Motion button), not the globe", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    // the real feed the site ships (file:// cannot fetch it)
    const REAL = (await import("node:fs")).readFileSync(new URL("../../assets/news.json", import.meta.url), "utf8");
    await page.addInitScript(() => { window.SKYWARD_NEWS_URL = "https://news.e2e.invalid/news.json"; localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.route("https://news.e2e.invalid/**", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: REAL }));
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.tap('.nav-btn[data-tab="news"]');
    const btn = page.locator('[data-news-act="sky-046-chuyen-dong"]');
    await btn.waitFor({ timeout: 10000 });
    assert.match(await btn.textContent(), /Bản đồ vũ trụ/);
    await btn.tap();
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().skyMode), "system3d");
    assert.equal(await page.locator("#sys-btn-motion, #sys-btn-time").filter({ visible: true }).count() > 0, true, "the Motion button the post talks about is on screen");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-076: Nhập vai is alive (fly in, drag to look around, pull back to see yourself); Đêm nay swipes away", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    // Đêm nay: a sideways swipe closes it, like ✕
    await page.click("#btn-chip-tonight");
    await page.waitForTimeout(400);
    const drawer = page.locator("#tonight-drawer");
    assert.equal(await drawer.isVisible(), true);
    const swipe = async (dx, dy) => { const r = await drawer.boundingBox(); const x = r.x + r.width / 2, y = r.y + 40; await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8); await page.mouse.up(); await page.waitForTimeout(450); };
    await swipe(0, 60);
    assert.equal(await drawer.isVisible(), true, "an up/down drag is a scroll, not a dismiss");
    await swipe(40, 0);
    assert.equal(await drawer.isVisible(), true, "a short nudge springs back");
    await swipe(220, 0);
    assert.equal(await drawer.isVisible(), false, "a sideways swipe closes it");
    // Nhập vai: the camera flies in, then the finger moves it
    await page.click("#btn-chip-embody");
    await page.waitForTimeout(1500);
    const cam = () => page.evaluate(() => window.__skyDebug.sysState().embCam);
    await page.click('[data-emb="body:Mars"]');
    await page.waitForTimeout(150);
    const mid = await cam();
    await page.waitForTimeout(1800);
    const end = await cam();
    assert.ok(mid && end, "embCam is reported");
    assert.ok(Math.abs(mid.dist - end.dist) > end.dist * 0.2, "flies in rather than jumping: " + JSON.stringify({ mid, end }));
    const st = () => page.evaluate(() => window.__skyDebug.sysState());
    // drag across the map: you look around, still being Mars
    await page.mouse.move(120, 420); await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(120 + i * 16, 420);
    await page.mouse.up();
    await page.waitForTimeout(600);
    let s = await st();
    assert.equal(s.embody && s.embody.id, "Mars", "still Mars after a drag");
    const look = s.embCam;
    assert.ok(Math.abs(((look.lon - end.lon + 540) % 360) - 180) > 5, "the view turned: " + JSON.stringify({ end, look }));
    assert.equal(s.frameVis.Mars, false, "standing on Mars you do not see Mars");
    // pull back with the wheel: you see yourself, and the map does not jump to the galaxy
    for (let i = 0; i < 6; i++) { await page.mouse.move(200, 420); await page.mouse.wheel(0, 300); await page.waitForTimeout(80); }
    await page.waitForTimeout(900);
    s = await st();
    assert.equal(s.embody && s.embody.id, "Mars");
    assert.equal(s.frameVis.Mars, true, "pulled back, Mars is in view");
    assert.ok(s.embCam.dist > look.dist * 1.2, JSON.stringify({ look, now: s.embCam }));
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().embody && document.querySelector("#emb-hud") && !document.querySelector("#emb-hud").hidden), true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-077: the open tab is lit from the first paint, and its colour is picked in Settings (remembered, whitelisted)", { skip, timeout: 120000 }, async () => {
  const site = await serveRepo();   // over http: the reloads below must find the colour the first visit stored
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(site.url);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(600);
    const lit = (tab) => page.evaluate((t) => { const b = document.querySelector('#app-bottom-nav [data-tab="' + t + '"]'), cs = getComputedStyle(b); return { cur: b.getAttribute("aria-current"), bg: cs.backgroundColor, color: cs.color }; }, tab);
    let sky = await lit("sky");
    assert.equal(sky.cur, "page", "the Sky tab is marked on first load");
    assert.notEqual(sky.bg, "rgba(0, 0, 0, 0)", "and it is lit");
    assert.equal(sky.color, "rgb(223, 188, 114)", "gold by default");
    await page.click('#app-bottom-nav [data-tab="settings"]');
    const sw = page.locator("#set-sel-colors [data-sel-color]");
    assert.equal(await sw.count(), 6);
    await page.click('#set-sel-colors [data-sel-color="jade"]');
    await page.waitForTimeout(400);
    assert.equal(await page.getAttribute('#set-sel-colors [data-sel-color="jade"]', "aria-checked"), "true");
    assert.equal((await lit("settings")).color, "rgb(74, 194, 154)", "the open tab takes the colour");
    // This test runs over http (see serveRepo): on file:// Chromium sometimes drops the whole localStorage when the page
    // navigates, so the reload below read nothing, the app fell back to gold and the first-paint checks saw gold instead of jade.
    assert.equal(await page.evaluate(() => localStorage.getItem("skw_sel_color_v1")), "jade", "the picked colour is stored");
    // a slow network holds window.onload back (an image that never arrives): the chosen colour must not wait for it
    await page.route("http://hang.invalid/**", () => {});
    // the tab's .15 s colour transition only advances when frames are produced; a starved renderer can hold it at its
    // start (gold) — that is not what this checks, so transitions are off for this load
    await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const i = new Image(); i.src = "http://hang.invalid/x.png"; document.body.appendChild(i); const s = document.createElement("style"); s.textContent = "#app-bottom-nav *{transition:none!important}"; document.head.appendChild(s); }));
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    // the tab eases into its colour (.15 s transition) and a loaded machine samples late: wait for it, with onload still held back
    assert.notEqual(await page.evaluate(() => document.readyState), "complete", "onload is still held back");
    // what the page saw, so a failure names its cause (storage read, inline style, or the tab's own style) instead of just a colour
    const probe = () => page.evaluate(() => { const b = document.querySelector('#app-bottom-nav [data-tab="sky"]'); return JSON.stringify({ stored: localStorage.getItem("skw_sel_color_v1"), inline: document.documentElement.style.getPropertyValue("--sel"), computed: getComputedStyle(document.documentElement).getPropertyValue("--sel"), cur: b.getAttribute("aria-current"), cls: b.className, color: getComputedStyle(b).color, ready: document.readyState }); });
    assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue("--sel")), "rgb(74, 194, 154)", "the stored colour is applied by the first script run: " + await probe());
    assert.equal((await lit("sky")).color, "rgb(74, 194, 154)", "remembered on this device, before the page finishes loading: " + await probe());
    await page.unroute("http://hang.invalid/**");
    // anything not on the list falls back to gold (no CSS from storage)
    await page.evaluate(() => localStorage.setItem("skw_sel_color_v1", "red;}body{display:none"));
    await page.reload();
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(600);
    assert.equal((await lit("sky")).color, "rgb(223, 188, 114)");
    assert.equal(await page.isVisible("#app-bottom-nav"), true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await site.close(); }
});

test("SKY-078: 📸 a clean photo of the sky (no app chrome) with a caption, shared through the phone's share sheet or saved", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1");
      window.__shared = null;
      Object.defineProperty(navigator, "canShare", { configurable: true, value: (d) => !!(d && d.files && d.files.length) });
      Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { window.__shared = { name: d.files[0].name, type: d.files[0].type, size: d.files[0].size, text: d.text || "" }; } });
    });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(1500);
    // from the right-hand rail
    assert.equal(await page.isVisible("#btn-snap"), true);
    await page.click("#btn-snap");
    await page.waitForSelector("#snap-sheet:not([hidden])", { timeout: 8000 });
    const snap = () => page.evaluate(() => window.__skyDebug.snapLast());
    let s = await snap();
    assert.ok(s.w >= 390 && s.h >= 500, "full sky, device pixels: " + JSON.stringify(s));
    assert.equal(s.title, "Bầu trời đêm");
    assert.match(s.line, /\d\d\/\d\d\/\d{4} · \d\d:\d\d · TP\.HCM/, "a city from the list is named by default");
    assert.ok(s.lit > 0.02, "the photo is the sky, not a blank frame: " + s.lit);
    assert.equal(await page.evaluate(() => document.getElementById("snap-img").naturalWidth > 0), true, "the preview shows it");
    // the place can be taken off
    await page.click("#snap-place");
    s = await snap();
    assert.doesNotMatch(s.line, /TP\.HCM/);
    assert.equal(await page.getAttribute("#snap-place", "aria-checked"), "false");
    // share through the phone
    await page.click("#snap-share");
    await page.waitForFunction(() => window.__shared, null, { timeout: 8000 });
    const sh = await page.evaluate(() => window.__shared);
    assert.match(sh.name, /^skywardx-\d{4}-\d\d-\d\d-\d{4}\.png$/); assert.equal(sh.type, "image/png"); assert.ok(sh.size > 5000);
    assert.equal(await page.isVisible("#snap-sheet"), false, "the sheet closes after sharing");
    // a meteor shower replay: the event's own button, the event in the caption
    await page.evaluate(() => { const f = window.__skyDebug.v31; });
    await page.click('.nav-btn[data-tab="news"]');
    await page.waitForTimeout(800);
    const past = page.locator("#news-past .news-act").first();
    if (await past.count()) {
      await past.click();
      await page.waitForTimeout(1500);
      assert.equal(await page.isVisible("#replay-snap"), true);
      await page.click("#replay-snap");
      await page.waitForSelector("#snap-sheet:not([hidden])");
      s = await snap();
      assert.doesNotMatch(s.title, /^[⏪🔴🔭]/u);
      assert.equal(s.title.length > 3 && s.title !== "Bầu trời đêm", true, s.title);
      // no share sheet on this device → the photo is saved
      await page.evaluate(() => { Object.defineProperty(navigator, "canShare", { configurable: true, value: () => false }); });
      const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#snap-share")]);
      assert.match(dl.suggestedFilename(), /^skywardx-.*\.png$/);
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-079: the Sky opens on Vòm Trời (the dome), and replaying an event from Thông báo stands you under it", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(800);
    const mode = () => page.evaluate(() => window.__skyDebug.v31().state.skyMode);
    assert.equal(await mode(), "dome2d", "the default view");
    assert.match(await page.textContent("#btn-mode-pick"), /Vòm Trời/);
    // someone on the globe replays a meteor shower: they are put under the dome
    await page.click("#btn-mode-pick"); await page.click("#btn-mode-3d");
    assert.equal(await mode(), "globe3d");
    await page.click('.nav-btn[data-tab="news"]');
    await page.waitForTimeout(800);
    const act = page.locator("#news-past .news-act, #news-sky .news-act").first();
    await act.click();
    await page.waitForTimeout(1200);
    assert.equal(await mode(), "dome2d", "events are watched from the ground");
    assert.equal(await page.isVisible("#replay-bar"), true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-080: 📷 Camera AR — live camera under the dome, same field of view, drag/scroll to align (remembered), 🎯 resets, 📸 keeps the picture, stops when you leave", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["camera", "accelerometer", "gyroscope", "magnetometer"] });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(800);
    // reachable in the basic layout: Khám phá → 📷 Camera AR
    await page.click("#btn-chip-more");
    assert.equal(await page.isVisible("#btn-chip-ar"), true);
    await page.click("#btn-chip-ar");
    await page.waitForFunction(() => window.__skyDebug.arState().on && document.getElementById("ar-video").videoWidth > 0, null, { timeout: 10000 });
    let a = await page.evaluate(() => window.__skyDebug.arState());
    assert.equal(a.mode, "dome2d"); assert.equal(a.compass, true, "the dome follows the phone");
    assert.equal(await page.isVisible("#ar-bar"), true);
    await page.waitForTimeout(400);   // the picture fades in over 0.25 s
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("ar-video")).opacity), "1");
    assert.ok(a.expectFov > 10 && Math.abs(a.fov - a.expectFov) < 0.6, "the sky has the camera's field of view: " + JSON.stringify(a));
    assert.equal(a.art, false, "no drawings over the real landscape");
    // a sensor reading, then a drag: the alignment turns the sky, and is kept
    const feed = () => page.evaluate(() => { for (let i = 0; i < 60; i++) window.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"), { alpha: 30, beta: 80, gamma: 0, absolute: true })); });
    await feed(); await page.waitForTimeout(200);
    const az0 = (await page.evaluate(() => window.__skyDebug.arState())).viewAz;
    await page.mouse.move(150, 400); await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(150 + i * 10, 400);
    await page.mouse.up();
    await feed(); await page.waitForTimeout(200);
    a = await page.evaluate(() => window.__skyDebug.arState());
    assert.ok(Math.abs(a.cal.daz) > 1, "dragging aligned it: " + JSON.stringify(a.cal));
    const d = ((a.viewAz - az0 - a.cal.daz + 540) % 360) - 180;
    assert.ok(Math.abs(d) < 1, "the sensor heading plus the alignment: " + JSON.stringify({ az0, a }));
    assert.equal(a.on, true, "a drag does not leave AR");
    await page.waitForTimeout(400);   // written once the drag settles (250 ms)
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("skw_ar_cal_v1")));
    assert.ok(Math.abs(saved.daz - a.cal.daz) < 1e-9, "remembered on this device");
    // the wheel (a pinch on the phone) scales the sky to the lens
    const k0 = a.cal.k;
    await page.mouse.move(200, 400); await page.mouse.wheel(0, -200); await page.waitForTimeout(300);
    a = await page.evaluate(() => window.__skyDebug.arState());
    assert.notEqual(a.cal.k, k0); assert.ok(Math.abs(a.fov - a.expectFov) < 0.6, JSON.stringify(a));
    // 🎯 back to the plain sensor
    await page.click("#ar-reset");
    a = await page.evaluate(() => window.__skyDebug.arState());
    assert.deepEqual(a.cal, { daz: 0, dalt: 0, k: 1 });
    // 📸 keeps the camera picture under the sky
    await page.click("#btn-snap");
    await page.waitForSelector("#snap-sheet:not([hidden])");
    const s = await page.evaluate(() => window.__skyDebug.snapLast());
    assert.equal(s.cam, true, JSON.stringify(s)); assert.ok(s.lit > 0.2, "the picture is in it: " + s.lit);
    await page.click("#snap-x");
    // leaving the Sky turns the camera off (battery, privacy)
    await page.evaluate(() => document.querySelector('.nav-btn[data-tab="news"]').click());   // the tab bar is hidden in full-screen AR (SKY-084); a tab change from elsewhere still stops the camera
    await page.waitForTimeout(300);
    a = await page.evaluate(() => window.__skyDebug.arState());
    assert.equal(a.on, false);
    assert.equal(await page.evaluate(() => document.getElementById("ar-video").srcObject), null, "the stream is released");
    assert.equal(a.compass, false, "the compass AR turned on is turned off with it");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-081: 🧭 Đi theo sao — lock a bearing, the app names a bright star near it and which side to walk, hands over as the sky turns, warns in daylight, safety note once", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => window.__skyDebug.setDomeView(200, 20, 64));
    await page.click("#btn-chip-more");
    await page.click("#btn-chip-starnav");
    assert.equal(await page.isVisible("#sn-bar"), true);
    assert.equal(await page.evaluate(() => window.__skyDebug.v31().state.skyMode), "dome2d");
    // the safety note comes first, once
    assert.equal(await page.isVisible("#sn-safe"), true);
    assert.match(await page.textContent("#sn-safe"), /GPS|bản đồ/);
    await page.click("#sn-safe-ok");
    assert.equal(await page.isVisible("#sn-safe"), false);
    assert.equal(await page.evaluate(() => localStorage.getItem("skw_starnav_ok_v1")), "1");
    let n = await page.evaluate(() => window.__skyDebug.navState());
    assert.equal(n.on, true); assert.equal(n.bearing, null, "nothing locked yet");
    assert.match(await page.textContent("#sn-hint"), /🔒/);
    // a clear night (21:00 in Hồ Chí Minh City, 20 Dec): face 100° and lock it
    await page.evaluate(() => { const s = window.__skyDebug.v31().state; s.customBaseMs = Date.UTC(2026, 11, 20, 14, 0); s.timeOffsetMin = 0; s.profile.lat = 10.78; s.profile.lon = 106.7; window.__skyDebug.setDomeView(100, 20, 64); });
    await page.click("#sn-lock");
    await page.waitForTimeout(1300);
    n = await page.evaluate(() => window.__skyDebug.navState());
    assert.equal(n.bearing, 100);
    assert.equal(await page.evaluate(() => localStorage.getItem("skw_starnav_v1")), "100");
    assert.equal(n.dark, true);
    assert.ok(n.target, "a bright star near 100° on a December evening: " + JSON.stringify(n));
    assert.ok(Math.abs(n.target.off) < 30 && n.target.alt >= 5 && n.target.alt <= 62, JSON.stringify(n.target));
    const hint = await page.textContent("#sn-hint");
    assert.ok(hint.includes(n.target.name), hint);
    assert.ok(hint.includes(await page.evaluate((o) => window.SkyStarNav.advice(o, "vi"), n.target.off)), hint);
    assert.ok(hint.includes("100°"), hint);
    const first = n.target.id;
    // 3 h later the sky has turned 45°: still a usable guide (kept or handed over)
    await page.evaluate(() => { window.__skyDebug.v31().state.customBaseMs += 3 * 3600e3; });
    await page.waitForTimeout(1300);
    n = await page.evaluate(() => window.__skyDebug.navState());
    assert.ok(n.target && await page.evaluate((t) => window.SkyStarNav.usable(t, 100), n.target), "still a guide: " + JSON.stringify(n) + " was " + first);
    // 🎯 turns the view to the star
    await page.click("#sn-aim");
    await page.waitForTimeout(1800);
    const v = await page.evaluate(() => window.__skyDebug.v31().state.viewAz);
    assert.ok(Math.abs(((v - n.target.az + 540) % 360) - 180) < 4, "looking at the star: " + v + " vs " + n.target.az);
    // daylight: say so, rather than send someone after an invisible star
    await page.evaluate(() => { window.__skyDebug.v31().state.customBaseMs = Date.UTC(2026, 11, 20, 5, 0); });
    await page.waitForTimeout(1300);
    assert.equal((await page.evaluate(() => window.__skyDebug.navState())).dark, false);
    assert.match(await page.textContent("#sn-hint"), /Trời còn sáng/);
    // ✕ ends it; reopening keeps the bearing and skips the note
    await page.click("#sn-x");
    assert.equal(await page.isVisible("#sn-bar"), false);
    assert.equal((await page.evaluate(() => window.__skyDebug.navState())).on, false);
    await page.click("#btn-chip-more");
    await page.click("#btn-chip-starnav");
    assert.equal(await page.isVisible("#sn-safe"), false);
    assert.equal((await page.evaluate(() => window.__skyDebug.navState())).bearing, 100);
    // leaving the Sky tab ends it
    await page.click('.nav-btn[data-tab="news"]');
    assert.equal((await page.evaluate(() => window.__skyDebug.navState())).on, false);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-082: Lớp has a “Thực tế” row (Cam sau, Cam trước, Đi theo sao); 🧭 on an object's card follows it; the compass shows how far you walk off course; the front camera shows the sky behind the phone", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ["camera", "accelerometer", "gyroscope", "magnetometer"] });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.clock.setFixedTime(new Date(Date.UTC(2026, 11, 20, 14, 0)));   // 21:00 in Hồ Chí Minh City: a clear December evening
    await page.addInitScript(() => {
      localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); localStorage.setItem("skw_starnav_ok_v1", "1");
      window.__vib = []; navigator.vibrate = (p) => { window.__vib.push(p); return true; };
    });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.evaluate(() => { const s = window.__skyDebug.v31().state; s.profile.lat = 10.78; s.profile.lon = 106.7; });
    await page.waitForTimeout(800);
    const feed = (alpha) => page.evaluate((a) => { for (let i = 0; i < 60; i++) window.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"), { alpha: a, beta: 80, gamma: 0, absolute: true })); }, alpha);
    const st = () => page.evaluate(() => { const s = window.__skyDebug.v31().state; return { viewAz: s.viewAz, viewAlt: s.viewAlt, phoneAz: s.phoneAz, phoneAlt: s.phoneAlt, compass: !!s.compassOn }; });
    const angle = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
    // Lớp → the real-world row, no need to look in ✨ Thêm
    await page.click("#btn-toggle-tools");
    for (const [id, re] of [["#tl-cam-back", /Cam sau/], ["#tl-cam-front", /Cam trước/], ["#tl-starnav", /Đi theo sao/]]) {
      assert.equal(await page.isVisible(id), true, id);
      assert.match(await page.textContent(id), re);
    }
    await page.click("#btn-close-tools");
    // pick Sirius, then 🧭 on its card: the heading is the way to Sirius now
    await page.evaluate(() => window.__skyDebug.openDetail("Sirius"));
    await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#det-btn-follow"), true);
    await page.click("#det-btn-follow");
    await page.waitForTimeout(1300);
    assert.equal(await page.evaluate(() => document.getElementById("detail-sheet").classList.contains("hidden")), true, "the card makes way for the guide");
    let n = await page.evaluate(() => window.__skyDebug.navState());
    assert.equal(n.on, true); assert.equal(n.followId, "Sirius");
    assert.equal(n.target && n.target.id, "Sirius", JSON.stringify(n));
    assert.ok(Math.abs(n.target.off) <= 0.6, "locked on Sirius itself: " + JSON.stringify(n));
    assert.match(await page.textContent("#sn-hint"), /Thiên Lang/);
    assert.equal((await st()).compass, true, "on a phone the compass comes on to measure the walk");
    // walking: lock the way the phone points, then turn 25° off and back
    await feed(30); await page.waitForTimeout(300);
    await page.click("#sn-lock"); await page.waitForTimeout(700);
    await page.evaluate(() => { window.__vib = []; });
    n = await page.evaluate(() => window.__skyDebug.navState());
    assert.equal(n.followId, null, "a new lock is the user's own heading");
    assert.equal(n.course && n.course.state, "on", JSON.stringify(n));
    assert.match(await page.textContent("#sn-course"), /Đúng hướng/);
    await feed(55); await page.waitForTimeout(700);
    n = await page.evaluate(() => window.__skyDebug.navState());
    const s1 = await st();
    assert.equal(n.course.state, "off", JSON.stringify(n));
    assert.equal(await page.textContent("#sn-course"), await page.evaluate(([h, b]) => window.SkyStarNav.course(window.SkyStarNav.courseOff(h, b), "vi").text, [s1.phoneAz, n.bearing]));
    assert.equal((await page.evaluate(() => window.__vib)).length, 1, "one buzz when you go off course");
    await feed(30); await page.waitForTimeout(700);
    assert.equal((await page.evaluate(() => window.__skyDebug.navState())).course.state, "on");
    await page.click("#sn-x");
    // the front camera: the sky behind the phone, with its own wider lens
    await page.click("#btn-toggle-tools");
    await page.click("#tl-cam-front");
    await page.waitForFunction(() => window.__skyDebug.arState().on && document.getElementById("ar-video").videoWidth > 0, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById("sky-tools-popover").classList.contains("hidden")), true);
    let a = await page.evaluate(() => window.__skyDebug.arState());
    assert.equal(a.facing, "user");
    const backFov = await page.evaluate(() => { const v = document.getElementById("ar-video"), c = document.getElementById("sky-canvas"); return window.SkyARFov.screenFov({ vw: v.videoWidth, vh: v.videoHeight, cw: c.clientWidth, ch: c.clientHeight }); });
    assert.ok(a.expectFov > backFov && Math.abs(a.fov - a.expectFov) < 0.6, JSON.stringify(a) + " back " + backFov);
    await feed(30); await page.waitForTimeout(300);
    let s = await st();
    assert.ok(angle(s.viewAz, s.phoneAz + 180) < 1.5 && Math.abs(s.viewAlt + s.phoneAlt) < 1.5, "the sky behind the phone: " + JSON.stringify(s));
    await page.click("#ar-flip");
    await page.waitForFunction(() => window.__skyDebug.arState().facing === "environment", null, { timeout: 10000 });
    await feed(30); await page.waitForTimeout(300);
    s = await st();
    assert.ok(angle(s.viewAz, s.phoneAz) < 1.5, "back camera: the sky in front: " + JSON.stringify(s));
    assert.equal(await page.getAttribute("#tl-cam-back", "aria-pressed"), "true");   // Lớp is out of sight in full-screen AR (SKY-084), its state still follows
    assert.equal(await page.getAttribute("#tl-cam-front", "aria-pressed"), "false");
    await page.click("#ar-x");
    assert.equal((await page.evaluate(() => window.__skyDebug.arState())).on, false);
    assert.equal(await page.getAttribute("#tl-cam-back", "aria-pressed"), "false");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-083: readable over the Milky Way — the floating panels have a real dark background, sky labels have a dark outline and full-strength colour", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1");
      // record how sky labels are drawn: an outline first (strokeText), then the fill
      const P = CanvasRenderingContext2D.prototype, st = P.strokeText, ft = P.fillText;
      window.__lbl = { stroked: new Set(), fills: [] };
      P.strokeText = function (t, ...a) { window.__lbl.stroked.add(t); return st.call(this, t, ...a); };
      P.fillText = function (t, ...a) { if (this.canvas && this.canvas.id === "sky-canvas") window.__lbl.fills.push({ t, s: String(this.fillStyle), out: window.__lbl.stroked.has(t), lw: this.lineWidth }); return ft.call(this, t, ...a); };
    });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.evaluate(() => window.__skyDebug.setDomeView(160, 30, 90));
    await page.waitForTimeout(1500);
    // the panels that float over the sky
    const bgs = await page.evaluate(() => ["time-machine-bar", "missions-drawer", "meteor-radar-drawer", "target-hud", "habitable-drawer", "physics-lab-dock"].map((id) => {
      const c = getComputedStyle(document.getElementById(id)).backgroundColor, m = c.match(/rgba?\(([^)]+)\)/), p = m ? m[1].split(",").map(Number) : [0, 0, 0, 0];
      return { id, c, a: p.length > 3 ? p[3] : 1 };
    }));
    for (const b of bgs) assert.ok(b.a >= 0.9, "a real background under " + b.id + ": " + b.c);
    // sky labels: every one outlined, none faded
    const fills = await page.evaluate(() => { window.__lbl.fills = []; window.__lbl.stroked.clear(); return new Promise((r) => setTimeout(() => r(window.__lbl.fills), 600)); });
    const names = fills.filter((f) => /[A-Za-zÀ-ỹ]{3}/.test(f.t));
    assert.ok(names.length > 5, "labels drawn: " + names.length);
    const bare = names.filter((f) => !f.out);
    assert.deepEqual(bare.map((f) => f.t).slice(0, 5), [], "every sky label has a dark outline");
    const alpha = (s) => { const m = s.match(/rgba\(([^)]+)\)/); return m ? Number(m[1].split(",")[3]) : 1; };
    const faded = names.filter((f) => alpha(f.s) < 0.9);
    assert.deepEqual(faded.map((f) => f.t + " " + f.s).slice(0, 5), [], "no label colour fainter than 0.9");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-083: the camera says why it did not open — blocked (with the fix), busy; and retries lighter requests before giving up", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1");
      window.__cam = { mode: "blocked", calls: [] };
      navigator.mediaDevices.getUserMedia = async (c) => {
        window.__cam.calls.push(c.video === true ? "any" : (c.video.width ? "sharp" : "facing"));
        if (window.__cam.mode === "blocked") throw new DOMException("denied", "NotAllowedError");
        if (c.video !== true) throw new DOMException("Could not start video source", "NotReadableError");   // this phone only takes the plain request
        const cv = document.createElement("canvas"); cv.width = 640; cv.height = 480;
        const g = cv.getContext("2d"); setInterval(() => { g.fillStyle = "#335"; g.fillRect(0, 0, 640, 480); }, 50);
        return cv.captureStream(20);
      };
    });
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(600);
    // blocked: one try (asking again cannot lift a block), and the way to unblock it
    await page.click("#btn-toggle-tools"); await page.click("#tl-cam-back");
    await page.waitForTimeout(500);
    assert.deepEqual(await page.evaluate(() => window.__cam.calls), ["sharp"]);
    assert.match(await page.textContent("#toast"), /bị chặn.*🔒.*Quyền.*Camera.*Cho phép/);
    assert.equal((await page.evaluate(() => window.__skyDebug.arState())).on, false);
    // busy on the sharp and the facing request, fine on the plain one: the camera opens
    await page.evaluate(() => { window.__cam.mode = "picky"; window.__cam.calls = []; });
    await page.click("#btn-toggle-tools"); await page.click("#tl-cam-back");
    await page.waitForFunction(() => window.__skyDebug.arState().on, null, { timeout: 8000 });
    assert.deepEqual(await page.evaluate(() => window.__cam.calls), ["sharp", "facing", "any"]);
    assert.equal((await page.evaluate(() => window.__skyDebug.arState())).lastError, null);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("SKY-084: 📷 Camera is on the Sky's own chip row, opens full screen (no header, search, chips or tab bar), ✕ brings the app back; a post announces it and opens it", { skip, timeout: 150000 }, async () => {
  const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ["camera", "accelerometer", "gyroscope", "magnetometer"] });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const REAL = (await import("node:fs")).readFileSync(new URL("../../assets/news.json", import.meta.url), "utf8");
    await page.addInitScript(() => { window.SKYWARD_NEWS_URL = "https://news.e2e.invalid/news.json"; localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); });
    await page.route("https://news.e2e.invalid/**", (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" }, body: REAL }));
    await page.goto(APP);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 15000 });
    await page.waitForTimeout(800);
    // on the first row, no menu to open
    const row = await page.evaluate(() => [...document.querySelectorAll("#sky-quick-bar > button")].filter((b) => b.offsetParent).map((b) => b.id));
    assert.ok(row.includes("btn-chip-ar"), JSON.stringify(row));
    const box = await page.locator("#btn-chip-ar").boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390, "fully on screen: " + JSON.stringify(box));
    const qb = await page.evaluate(() => { const q = document.getElementById("sky-quick-bar"); return { sw: q.scrollWidth, cw: q.clientWidth }; });
    assert.ok(qb.sw <= qb.cw + 1, "the four chips fit one row on a 390 px phone, ✨ Thêm included: " + JSON.stringify(qb));
    assert.match(await page.textContent("#btn-chip-ar"), /Camera/);
    await page.tap("#btn-chip-ar");
    await page.waitForFunction(() => window.__skyDebug.arState().on && document.getElementById("ar-video").videoWidth > 0, null, { timeout: 10000 });
    await page.waitForTimeout(400);
    const vis = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== "none" && r.width > 0 && r.height > 0; }, sel);
    for (const sel of ["header", "#sky-search-bar-wrap", "#sky-quick-bar", "#sky-hud-left", "#sky-right-rail", "#app-bottom-nav", "#news-toast"]) assert.equal(await vis(sel), false, sel + " hides in full-screen AR");
    assert.equal(await vis("#ar-bar"), true);
    const stage = await page.evaluate(() => { const r = document.getElementById("sky-stage").getBoundingClientRect(), c = document.getElementById("sky-canvas"); return { top: r.top, h: r.height, w: r.width, cw: c.clientWidth, ch: c.clientHeight }; });
    assert.ok(stage.top <= 1 && stage.h >= 840 && stage.w >= 389, "the camera fills the screen: " + JSON.stringify(stage));
    assert.ok(Math.abs(stage.ch - stage.h) < 2, "the sky is redrawn at the new size: " + JSON.stringify(stage));
    await page.tap("#ar-x");
    await page.waitForTimeout(400);
    for (const sel of ["header", "#sky-quick-bar", "#app-bottom-nav"]) assert.equal(await vis(sel), true, sel + " is back");
    // the post: Thông Báo → 📷 opens the camera
    await page.tap('.nav-btn[data-tab="news"]');
    const btn = page.locator('[data-news-act="sky-084-camera-ar"]');
    await btn.waitFor({ timeout: 10000 });
    await btn.tap();
    await page.waitForFunction(() => window.__skyDebug.arState().on, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => window.__skyDebug.v31().state.activeTab), "sky");
    await page.tap("#ar-x");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

/* SKY-095…100 (owner: “chế độ vũ trụ ẩn trục không được; nhìn như đồ chơi; trên máy tính trống quá; thêm thiên thể, vành đai;
   hệ Mặt Trời đi xoắn trong thiên hà”). Screenshots go to $SKY_SHOTS when set (CI uploads them). */
test("SKY-095…100: axes turn fully off; a focused planet zooms into a globe; the belts move; a PC keeps the scene clear; 🌀 Thiên hà on the rail", { skip, timeout: 180000 }, async () => {
  const fs = await import("node:fs");
  const shots = process.env.SKY_SHOTS || "";
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const snap = async (page, name) => {
    if (shots) await page.screenshot({ path: shots + "/" + name + ".png" });
    // the artifact store is not reachable from every reviewer: a small JPEG in the log as well (SKY_SHOTS_LOG=1)
    if (process.env.SKY_SHOTS_LOG) {
      const b64 = (await page.screenshot({ type: "jpeg", quality: 50, scale: "css" })).toString("base64");
      for (let i = 0; i < b64.length; i += 4000) console.log("SKYSHOT " + name + " " + (i / 4000) + " " + b64.slice(i, i + 4000));
    }
  };
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    // Where the Earth, the Moon and Ceres fall on the screen depends on the date: some weeks Ceres sits under the Moon and the
    // tap below opens the Moon instead (24/12/2026 does). Fix the date.
    const { page, errors } = await openApp(browser, { fixed: Date.parse("2026-09-01T12:00:00Z") });
    const glErr = [];
    page.on("console", (m) => { const t = m.text(); if (/Shader Error|WebGLProgram|GL_INVALID/i.test(t)) glErr.push(t.slice(0, 400)); });
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(2500);
    // SKY-103: one tap on, one tap off (default off); "off" hides the picked body's axes too
    const axisNow = () => page.evaluate(() => { const a = window.SkyWebGLEngine.getSystemScreen().aux; return { id: a.axis ? a.axis.id : "", n: (a.axes || []).length }; });
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().prefs.axes), "off");
    await page.evaluate(() => window.__skyDebug.sysSelect("Earth", true));
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.getElementById("sys-tgl-axes").click());
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().prefs.axes), "on");
    assert.deepEqual(await axisNow(), { id: "Earth", n: 1 }, "the picked body only");
    await page.evaluate(() => document.getElementById("sys-tgl-axes").click());
    await page.waitForTimeout(1500);
    assert.deepEqual(await axisNow(), { id: "", n: 0 }, "no axis at all when off");
    // SKY-098: the moving belts are there (thousands of points), shown with the orbits
    const small = await page.evaluate(() => window.SkyWebGLEngine.getSystemScreen().aux.small);
    assert.ok(small && small.inner > 5000 && small.outer > 2000 && small.on, JSON.stringify(small));
    await page.evaluate(() => window.__skyDebug.sysSelect("Sun", true));
    await page.waitForTimeout(2000);
    await snap(page, "phone-solar");
    // SKY-110: the belts are the real JPL catalogue once it has loaded, and Ceres opens its card on a tap
    assert.equal(await page.evaluate(() => window.__skyDebug.smallBodies()), true);
    await page.waitForTimeout(800);
    const cat = await page.evaluate(() => window.SkyWebGLEngine.getSystemScreen().aux.small);
    assert.ok(cat.source === "jpl" && cat.inner > 6000 && cat.outer > 1000, JSON.stringify([cat.source, cat.inner, cat.outer]));
    await snap(page, "sb-solar");
    assert.equal(await page.evaluate(() => window.__skyDebug.smallTap("Ceres")), true);
    console.log("SKYDIAG ceres " + await page.evaluate(() => JSON.stringify([document.getElementById("sys-card-name").textContent, window.SkyWebGLEngine.getSystemScreen().aux.small.named.find((o) => o.name === "Ceres"), window.SkyWebGLEngine.getSystemScreen().bodies.filter((b) => b.vis).map((b) => [b.id, Math.round(b.x), Math.round(b.y), Math.round(b.r)])])));
    await page.waitForTimeout(600);
    assert.match(await page.textContent("#sys-card-events"), /NASA\/JPL/);
    await snap(page, "sb-ceres");
    // SKY-109: visiting an asteroid shows its real shape
    for (const ast of ["Vesta", "Itokawa"]) {
      assert.equal(await page.evaluate((id) => window.__skyDebug.astOpen(id), ast), true, ast);
      await page.waitForTimeout(3500);
      assert.equal(await page.textContent("#sys-card-name"), ast);
      assert.equal(await page.evaluate((id) => !!window.SkyWebGLEngine.system.moonMeshes["ast:" + id]?.visible, ast), true, ast);
      await snap(page, "sh-" + ast);
    }
    await page.evaluate(() => window.__skyDebug.sysSelect("Sun", true));
    await page.waitForTimeout(1500);
    // SKY-096: follow Jupiter and zoom in: it grows from a symbol into a globe filling most of the screen
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Jupiter", focus: true }));
    await page.waitForTimeout(1500);
    const r0 = await page.evaluate(() => window.SkyWebGLEngine.getSystemScreen().bodies.find((b) => b.id === "Jupiter").r);
    for (let i = 0; i < 40; i++) await page.evaluate(() => window.__skyDebug.uniZoom(0.8));
    await page.waitForTimeout(2500);
    const st = await page.evaluate(() => window.__skyDebug.uniState());
    assert.ok(st.min < 0.2, "the zoom limit is close to the planet: " + st.min);
    const r1 = await page.evaluate(() => window.SkyWebGLEngine.getSystemScreen().bodies.find((b) => b.id === "Jupiter").r);
    assert.ok(r1 > 150 && r1 > 8 * r0, "Jupiter becomes a globe: " + JSON.stringify({ r0, r1 }));
    await snap(page, "phone-jupiter-close");
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Saturn", focus: true }));
    await page.waitForTimeout(800);
    for (let i = 0; i < 40; i++) await page.evaluate(() => window.__skyDebug.uniZoom(0.8));
    await page.waitForTimeout(2500);
    await snap(page, "phone-saturn-close");
    // the Earth keeps its old limit: zooming further opens the true-scale Earth–Moon view
    await page.evaluate(() => window.__skyDebug.openSystem({ level: "earth" }));
    await page.waitForTimeout(1500);
    const earthDiag = () => page.evaluate(() => {
      const E = window.SkyWebGLEngine, S = E.system, L = S && S.uni && S.uni.levels && S.uni.levels.earth, e = L && L.earth;
      if (!e) return null;
      const u = e.eMat.uniforms, w = new S.cam.position.constructor();
      e.eOrient.children[0].children[0].getWorldPosition(w);
      return { RE: e.RE, camToEarth: S.cam.position.distanceTo(w), hasMap: u.uHasMap && u.uHasMap.value, night: u.uHasNight && u.uHasNight.value, dist: window.__skyDebug.uniState().camDist };
    });
    for (let i = 0; i < 12; i++) await page.evaluate(() => window.__skyDebug.uniZoom(0.8));
    await page.waitForTimeout(3000);
    console.log("SKYDIAG earth-mid " + JSON.stringify(await earthDiag()));
    await snap(page, "phone-earth-mid");
    for (let i = 0; i < 30; i++) await page.evaluate(() => window.__skyDebug.uniZoom(0.8));
    await page.waitForTimeout(3000);
    const ed = await earthDiag();
    console.log("SKYDIAG earth-close " + JSON.stringify(ed));
    await snap(page, "phone-earth-close");
    assert.ok(ed && ed.camToEarth > ed.RE * 1.2, "the camera stays outside the Earth: " + JSON.stringify(ed));
    // SKY-100: 🌀 Thiên hà on the rail turns on the galactic-frame trails
    await page.evaluate(() => window.__skyDebug.openSystem({ level: "solar" }));
    await page.waitForTimeout(800);
    await page.evaluate(() => document.getElementById("sys-tgl-gal").click());
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().prefs.motion), true);
    await snap(page, "phone-galactic");
    await page.evaluate(() => document.getElementById("sys-tgl-gal").click());
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().prefs.motion), false);
    assert.deepEqual(glErr, [], "no shader errors");
    assert.deepEqual(errors, []);
    await page.close(); // Release the phone WebGL renderer before opening the desktop scene.

    // SKY-099: a PC window — the info card is a right-hand column and the focus moves into the free part
    const pc = await openApp(browser, { width: 1600 });
    const p2 = pc.page;
    await p2.setViewportSize({ width: 1600, height: 900 });
    await p2.evaluate(() => window.__skyDebug.openSystem({}));
    await p2.waitForTimeout(1200);
    await p2.click("#btn-toggle-fullscreen");   // a PC window shows the app in a phone frame until full screen
    await p2.waitForTimeout(600);
    await p2.evaluate(() => window.__skyDebug.openSystem({ select: "Saturn", focus: true }));
    // On software WebGL the first frame alone can take longer than three seconds.
    // Wait for renderSystem to finish the focus transition, independent of the layout assertion.
    await p2.waitForFunction(() => {
      const scene = window.SkyWebGLEngine.system;
      return scene?.focusId === "Saturn" && scene.lastTs >= scene.focusSnapAt;
    });
    const card = await p2.evaluate(() => { const r = document.getElementById("sys-card").getBoundingClientRect(), g = document.getElementById("sky-stage").getBoundingClientRect(); return { l: r.left, w: r.width, sl: g.left, sw: g.width, hidden: document.getElementById("sys-card").classList.contains("hidden") }; });
    assert.ok(card.hidden || (card.w <= 0.5 * card.sw && card.l > card.sl + card.sw / 2), "the card keeps to the right of the scene: " + JSON.stringify(card));
    const sat = await p2.evaluate(() => window.SkyWebGLEngine.getSystemScreen().bodies.find((b) => b.id === "Saturn"));
    if (!card.hidden) assert.ok(sat.x < card.l, "Saturn is not under the card: " + JSON.stringify({ sat, card }));
    await snap(p2, "pc-saturn");
    await p2.evaluate(() => window.__skyDebug.openSystem({ select: "Sun", focus: true }));
    await p2.waitForTimeout(2500);
    await snap(p2, "pc-solar");
    assert.deepEqual(pc.errors, []);
  } finally { await browser.close(); }
});

/* SKY-101…106: the screens of batch 1. Served over http (a file:// page may not use the surface maps as textures). */
test("SKY-101…106: no burnt discs, lit side first, axes and labels know front from back, a PC uses its window, the helix shows, the map opens on a globe", { skip, timeout: 900000 }, async () => {
  const fs = await import("node:fs");
  const shots = process.env.SKY_SHOTS || "";
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const snap = async (page, name) => {
    if (shots) await page.screenshot({ path: shots + "/" + name + ".png" });
    if (process.env.SKY_SHOTS_LOG) {
      const b64 = (await page.screenshot({ type: "jpeg", quality: page.viewportSize().width > 900 ? 35 : 55, scale: "css" })).toString("base64");
      for (let i = 0; i < b64.length; i += 4000) console.log("SKYSHOT " + name + " " + (i / 4000) + " " + b64.slice(i, i + 4000));
      await page.waitForTimeout(150);   // let the log drain before the next screen
    }
  };
  const srv = await serveRepo();
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const open = async (width, height, seed) => {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [], glErr = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { const t = m.text(); if (/Shader Error|WebGLProgram|GL_INVALID/i.test(t)) glErr.push(t.slice(0, 400)); });
    await page.addInitScript((api) => { window.SKYWARD_API_BASE = api; }, API);
    await page.route(API + "/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, active: false, authenticated: false, tier: "explorer", methods: [] }) }));
    await page.addInitScript((seed) => { try { localStorage.setItem("skw_firstrun_v1", "1"); if (seed && !localStorage.getItem("skyward_system_v1")) localStorage.setItem("skyward_system_v1", seed); } catch (e) {} }, seed || "");
    await page.goto(srv.url);
    await page.waitForFunction(() => document.readyState === "complete");
    await page.waitForTimeout(1200);
    return { page, errors, glErr };
  };
  const body = (page, id) => page.evaluate((id) => window.SkyWebGLEngine.getSystemScreen().bodies.find((b) => b.id === id), id);
  try {
    // SKY-106: the first visit opens on Saturn as a globe at least a quarter of the scene tall; one tap goes on
    const { page, errors, glErr } = await open(390, 800);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(3500);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().focusId), "Saturn");
    const stageH = await page.evaluate(() => document.getElementById("sky-stage").clientHeight);
    const sat = await body(page, "Saturn");
    assert.ok(sat.r * 2 >= 0.25 * stageH, "Saturn fills the first view: " + JSON.stringify({ sat, stageH }));
    await snap(page, "phone-first");
    await page.click('#sys-strip [data-sys-go="Jupiter"]');
    await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().focusId), "Jupiter");
    await snap(page, "phone-jupiter");
    await page.click('#sys-strip [data-sys-go="overview"]');
    await page.waitForTimeout(2500);
    await snap(page, "phone-overview");
    // the Earth from the strip: the true-scale view, with its surface map
    await page.click('#sys-strip [data-sys-go="Earth"]');
    await page.waitForTimeout(4000);
    const earth = await page.evaluate(() => { const L = window.SkyWebGLEngine.system.uni.levels.earth, u = L.earth.eMat.uniforms; return { level: window.__skyDebug.uniState().level, hasMap: u.uHasMap.value }; });
    assert.deepEqual(earth, { level: "earth", hasMap: 1 });
    await snap(page, "http-earth");
    for (let i = 0; i < 30; i++) await page.evaluate(() => window.__skyDebug.uniZoom(0.8));
    await page.waitForTimeout(2500);
    await snap(page, "http-earth-close");
    await page.click('#sys-strip [data-sys-go="overview"]');
    await page.waitForTimeout(1500);
    // the next visit keeps the last view
    await page.reload();
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(2000);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().focusId), "Sun");

    // SKY-101: at the closest zoom, lit from 42° off the Sun line, no disc burns out or turns flat grey
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Sun", focus: false }));
    const stats = {};
    for (const id of ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]) {
      await page.evaluate((id) => { window.__skyDebug.openSystem({ select: id, focus: true }); }, id);
      await page.waitForTimeout(1600);
      // zoom until the globe is large but still whole on a 390 px screen: the figures are for the full disc
      for (let i = 0; i < 60 && (await body(page, id)).r < 150; i++) { await page.evaluate(() => window.__skyDebug.uniZoom(0.8)); await page.waitForTimeout(250); }
      await page.waitForTimeout(2200);
      stats[id] = await page.evaluate((id) => window.__skyDebug.sysPixels(id), id);
      console.log("SKYPIX " + id + " " + JSON.stringify(stats[id]));
      await snap(page, "close-" + id);
    }
    for (const [id, p] of Object.entries(stats)) {
      assert.ok(p && p.hasMap !== undefined, id);
      assert.ok(p.burnt <= 0.01, id + " burnt " + JSON.stringify(p));
      if (id === "Sun") assert.ok(p.edge <= 0.88 * p.center, "limb darkening: " + JSON.stringify(p));
      else {
        // the lit part is what must not be dull: the Moon's phase follows today's date
        assert.ok(p.mean / p.lit >= 110 && p.mean <= 185, id + " brightness " + JSON.stringify(p));
        assert.ok(p.sd >= 25, id + " contrast " + JSON.stringify(p));
      }
    }
    // SKY-167: the figures above are for the side that faces us today. The brightest sides of Mars (Arabia, the ice cap)
    // and of the Moon (the far side) come round at other hours and dates, so these are looked at on fixed ones. The Moon
    // is looked at only there: a few days a month the Earth stands in front of it
    const { page: far } = await open(390, 800, JSON.stringify({ lastBody: "overview" }));
    for (const [id, at] of [["Mars", "2026-12-25T06:10:00Z"], ["Mars", "2026-12-25T08:13:00Z"], ["Mars", "2026-12-25T10:16:00Z"], ["Moon", "2026-12-27T11:00:00Z"], ["Moon", "2027-01-06T07:00:00Z"], ["Moon", "2027-01-11T05:00:00Z"], ["Moon", "2027-01-16T03:00:00Z"]]) {
      await far.clock.setFixedTime(new Date(at));
      await far.evaluate((id) => { window.__skyDebug.openSystem({ select: id, focus: true }); }, id);
      await far.waitForTimeout(1600);
      for (let i = 0; i < 60 && (await body(far, id)).r < 150; i++) { await far.evaluate(() => window.__skyDebug.uniZoom(0.8)); await far.waitForTimeout(250); }
      await soon(async () => {
        const p = await far.evaluate((id) => window.__skyDebug.sysPixels(id), id), where = id + " " + at + " " + JSON.stringify(p);
        assert.ok(p.hasMap && p.r >= 150, where);
        assert.ok(p.burnt <= 0.01, "burnt " + where);
        assert.ok(p.mean / p.lit >= 110 && p.mean <= 185 && p.sd >= 25, "brightness " + where);
      });
    }
    await far.close();
    // SKY-102: the camera flies to the day side
    for (const id of ["Mercury", "Pluto"]) assert.ok(stats[id].lit >= 0.6, id + " lit " + JSON.stringify(stats[id]));

    // SKY-103: one tap on, one off; nothing from behind is written across Jupiter
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Jupiter", focus: true }));
    await page.waitForTimeout(1500);
    for (let i = 0; i < 40; i++) await page.evaluate(() => window.__skyDebug.uniZoom(0.8));
    await page.evaluate(() => document.getElementById("sys-tgl-axes").click());
    await page.waitForTimeout(2000);
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().prefs.axes), "on");
    await snap(page, "phone-jupiter-axis");
    await page.evaluate(() => document.getElementById("sys-tgl-axes").click());
    assert.equal(await page.evaluate(() => window.__skyDebug.sysState().prefs.axes), "off");

    // SKY-222: the helix motion badge is kept hidden from the 3D stage
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Sun", focus: false }));
    await page.evaluate(() => window.__skyDebug.sysMotion(true, { span: 12, compress: 12 }));
    await page.waitForTimeout(3500);
    assert.equal(await page.isVisible("#sys-motion-badge"), false);
    await snap(page, "phone-helix");
    await page.evaluate(() => window.__skyDebug.sysMotion(undefined, { compress: 1 }));
    await page.waitForTimeout(1500);
    assert.equal(await page.isVisible("#sys-motion-badge"), false);
    await page.evaluate(() => window.__skyDebug.sysMotion(undefined, { compress: 12 }));
    await page.evaluate(() => window.__skyDebug.sysMotion(false));
    assert.deepEqual(glErr, [], "no shader errors");
    assert.deepEqual(errors, []);

    // SKY-104: a PC window without full screen: the scene takes the width, the card stays inside it on the right
    const pc = await open(1280, 720);
    for (const [w, h] of [[1280, 720], [1440, 900], [1920, 1080]]) {
      await pc.page.setViewportSize({ width: w, height: h });
      await pc.page.waitForTimeout(600);
      await pc.page.evaluate(() => { window.__skyDebug.openSystem({ select: "Saturn", focus: true }); });
      await pc.page.waitForTimeout(800);
      for (let i = 0; i < 40; i++) await pc.page.evaluate(() => window.__skyDebug.uniZoom(0.8));
      await pc.page.waitForTimeout(2800);
      const r = await pc.page.evaluate(() => { const c = document.getElementById("sys-card").getBoundingClientRect(), g = document.getElementById("sky-stage").getBoundingClientRect(); return { cl: c.left, cr: c.right, cw: c.width, sl: g.left, sr: g.right, sw: g.width }; });
      assert.ok(r.sw >= w - 4, "the scene takes the window: " + JSON.stringify(r));
      assert.ok(r.cl >= r.sl && r.cr <= r.sr && r.cw < 0.4 * r.sw, "the card stays inside the scene: " + JSON.stringify(r));
      const s2 = await body(pc.page, "Saturn");
      assert.ok(s2.x < r.cl - r.sl, "Saturn is not under the card: " + JSON.stringify({ s2, r }));
      await snap(pc.page, "pc-" + w + "-saturn");
    }
    await pc.page.setViewportSize({ width: 1280, height: 720 });
    await pc.page.waitForTimeout(600);
    await pc.page.evaluate(() => window.__skyDebug.openSystem({ select: "Saturn", focus: false }));
    await pc.page.click('#sys-strip [data-sys-go="overview"]');
    await pc.page.waitForTimeout(2500);
    await snap(pc.page, "pc-overview");
    await pc.page.evaluate(() => window.__skyDebug.sysMotion(true, { span: 12, compress: 12 }));
    await pc.page.waitForTimeout(3500);
    await snap(pc.page, "pc-helix");
    assert.deepEqual(pc.errors, []);
    assert.deepEqual(pc.glErr, []);
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-107…110 (batch 2, the parts that need no new data): moons are globes one can go to, the other giants have their
   faint rings, and the axis drawing is quiet. Served over http so the maps are used. */
test("SKY-108: moons are globes to fly to, sizes to scale; faint rings; one calm axis", { skip, timeout: 600000 }, async () => {
  const fs = await import("node:fs");
  const shots = process.env.SKY_SHOTS || "";
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const snap = async (page, name) => {
    if (shots) await page.screenshot({ path: shots + "/" + name + ".png" });
    if (process.env.SKY_SHOTS_LOG) {
      const b64 = (await page.screenshot({ type: "jpeg", quality: 55, scale: "css" })).toString("base64");
      for (let i = 0; i < b64.length; i += 4000) console.log("SKYSHOT " + name + " " + (i / 4000) + " " + b64.slice(i, i + 4000));
      await page.waitForTimeout(400);
    }
  };
  const srv = await serveRepo();
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    const errors = [], glErr = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { const t = m.text(); if (/Shader Error|WebGLProgram|GL_INVALID/i.test(t)) glErr.push(t.slice(0, 400)); });
    await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_system_v1", JSON.stringify({ lastBody: "overview" })); } catch (e) {} });
    await page.goto(srv.url);
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(1500);
    // zoom until the planet's globe has the wanted radius (CSS px)
    const go = async (id, want) => {
      await page.evaluate((id) => window.__skyDebug.openSystem({ select: id, focus: true }), id);
      await page.waitForTimeout(1500);
      const r = () => page.evaluate((id) => window.SkyWebGLEngine.getSystemScreen().bodies.find((b) => b.id === id).r, id);
      for (let i = 0; i < 50 && (await r()) < want; i++) { await page.evaluate(() => window.__skyDebug.uniZoom(0.8)); await page.waitForTimeout(250); }
      await page.waitForTimeout(1800);
    };
    const info = () => page.evaluate(() => { const s = window.SkyWebGLEngine.getSystemScreen(), b = (id) => s.bodies.find((x) => x.id === id); return { moons: s.aux.moons.list.slice(0, s.aux.moons.n).map((o) => ({ id: o.id, r: o.r, x: o.x, y: o.y, vis: o.vis })), J: b("Jupiter").r }; });
    await go("Jupiter", 70);
    const m = await info();
    assert.ok(m.moons.find((o) => o.id === "Ganymede").r >= 2, JSON.stringify(m));
    await snap(page, "b2-jupiter-moons");
    for (const [parent, moon] of [["Jupiter", "Io"], ["Jupiter", "Europa"], ["Jupiter", "Ganymede"], ["Jupiter", "Callisto"], ["Saturn", "Titan"], ["Saturn", "Iapetus"], ["Mars", "Phobos"]]) {
      await go(parent, 40);
      assert.equal(await page.evaluate((id) => window.__skyDebug.moonOpen(id), moon), true, moon);
      await page.waitForTimeout(3500);
      await soon(async () => {
        const r = await page.evaluate((id) => window.SkyWebGLEngine.getSystemScreen().aux.moons.list.find((o) => o.id === id), moon);
        assert.ok(r.r > 40, moon + " fills part of the view: " + JSON.stringify(r.r));
      }, 30000);
      assert.equal(await page.textContent("#sys-card-name"), moon);
      await snap(page, "b2-" + moon);
    }
    for (const id of ["Uranus", "Neptune", "Saturn"]) { await go(id, 90); await snap(page, "b2-ring-" + id); }
    await go("Saturn", 60);
    await page.evaluate(() => document.getElementById("sys-tgl-axes").click());
    await page.waitForTimeout(1800);
    await snap(page, "b2-axis");
    await page.evaluate(() => document.getElementById("sys-axes-every").click());
    await page.evaluate(() => window.__skyDebug.openSystem({ select: "Sun", focus: true }));
    await page.waitForTimeout(2500);
    await snap(page, "b2-axis-every");
    assert.deepEqual(glErr, [], "no shader errors");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-114: spacecraft on the universe map keep their names and open their card when tapped", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => document.getElementById("btn-mode-system").click());
    await page.waitForTimeout(1200);
    await page.evaluate(() => { const s = document.getElementById("sys-level-sel"); s.value = "earth"; s.dispatchEvent(new Event("change", { bubbles: true })); });
    await page.waitForFunction(() => { const s = window.SkyWebGLEngine.getCraftScreen("system"); return s && s.n > 0; }, null, { timeout: 20000 });
    // the names are painted on the overlay canvas: record what is written there
    await page.evaluate(() => {
      window.__drawn = new Set();
      const P = CanvasRenderingContext2D.prototype, f = P.fillText;
      P.fillText = function (s) { window.__drawn.add(String(s)); return f.apply(this, arguments); };
    });
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const s = window.SkyWebGLEngine.getCraftScreen("system"), c = document.getElementById("sky-canvas").getBoundingClientRect();
      return { drawn: [...window.__drawn], items: s.items.slice(0, s.n).map((o) => ({ id: o.id, vis: o.vis, x: o.x, y: o.y, in: o.x > 0 && o.y > 0 && o.x < c.width && o.y < c.height })) };
    });
    const on = r.items.filter((o) => o.in);
    assert.ok(on.length >= 3, "several spacecraft are on screen: " + JSON.stringify(r.items));
    assert.ok(on.every((o) => o.vis), "a spacecraft on screen counts as visible: " + JSON.stringify(on));
    assert.ok(["Webb", "Gaia", "Euclid", "Chandra", "TESS", "XMM-Newton", "ISS"].filter((n) => r.drawn.includes(n)).length >= 2, "their names are written: " + r.drawn.join(", "));
    const opened = await page.evaluate(([x, y]) => {
      const c = document.getElementById("sky-canvas").getBoundingClientRect();
      window.__skyDebug.sysTapAt(c.left + x, c.top + y);
      return !document.getElementById("craft-sheet").classList.contains("hidden");
    }, [on[0].x, on[0].y]);
    assert.equal(opened, true, "a tap on it opens its card");
    // from afar they crowd around the Earth: a tap on the Earth itself is still the Earth's
    await page.evaluate(() => { document.getElementById("btn-close-craft").click(); const s = document.getElementById("sys-level-sel"); s.value = "solar"; s.dispatchEvent(new Event("change", { bubbles: true })); window.__skyDebug.sysSelect("Sun", true); });
    await page.waitForTimeout(2500);
    const far = await page.evaluate(() => {
      const E = window.SkyWebGLEngine, e = E.getSystemScreen().bodies.find((b) => b.id === "Earth"), s = E.getCraftScreen("system"), c = document.getElementById("sky-canvas").getBoundingClientRect();
      const near = s.items.slice(0, s.n).filter((o) => o.vis && Math.hypot(o.x - e.x, o.y - e.y) < 24).length;
      window.__skyDebug.sysTapAt(c.left + e.x, c.top + e.y);
      return { near, craft: !document.getElementById("craft-sheet").classList.contains("hidden"), card: document.getElementById("sys-card-name").textContent };
    });
    assert.ok(far.near > 0, "spacecraft are within reach of the Earth: " + JSON.stringify(far));
    assert.deepEqual([far.craft, far.card], [false, "Trái Đất"], JSON.stringify(far));
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-116: the “You are here” pin flies home to the Earth, and a touch stops the flight", { skip, timeout: 180000 }, async () => {
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openApp(browser);
    await page.evaluate(() => document.getElementById("btn-mode-system").click());
    await page.waitForTimeout(1200);
    const level = () => page.evaluate(() => window.__skyDebug.uniState().level);
    const go = async (v) => { await page.evaluate((v) => { const s = document.getElementById("sys-level-sel"); s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); }, v); await page.waitForFunction((v) => { const s = window.SkyWebGLEngine.getUniverseScreen(); return s && s.level === v && s.n > 0 && s.items.slice(0, s.n).some((o) => o.you && o.vis); }, v, { timeout: 20000 }); await page.waitForTimeout(800); };
    const tapPin = () => page.evaluate(() => { const o = window.SkyWebGLEngine.getUniverseScreen(), p = o.items.slice(0, o.n).find((x) => x.you), c = document.getElementById("sky-canvas").getBoundingClientRect(); window.__skyDebug.uniTap(c.left + p.x, c.top + p.y - 12); });
    await go("universe");
    await tapPin();
    assert.equal(await page.textContent("#sys-card-name"), "Bạn ở đây");
    assert.equal(await page.isVisible("#sys-card-fly"), true, "the card offers the trip");
    assert.match(await page.textContent("#sys-card-fly"), /Bay về Trái Đất/);
    await page.click("#sys-card-fly");
    await page.waitForFunction(() => window.__skyDebug.uniState().level === "earth", null, { timeout: 60000 });
    // a second tap on the pin flies too; a touch on the way stops at the level reached
    await go("local");
    await tapPin(); await tapPin();
    await page.waitForFunction(() => window.__skyDebug.uniState().level === "galaxy", null, { timeout: 20000 });
    await page.evaluate(() => window.__skyDebug.uniTap(5, 300));
    const at = await level();
    await page.waitForTimeout(2500);
    assert.equal(await level(), at, "the flight stopped");
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); }
});

test("SKY-112: the universe map on a PC: nothing overlaps or is cut at any level; phones keep their layout; the neighbourhood reads in plain words", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const open = async (width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [], glErr = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { const t = m.text(); if (/Shader Error|WebGLProgram|GL_INVALID|layoutStageChrome/i.test(t)) glErr.push(t.slice(0, 400)); });
    await page.addInitScript((api) => { window.SKYWARD_API_BASE = api; }, API);
    await page.route(API + "/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, active: false, authenticated: false, tier: "explorer", methods: [] }) }));
    await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); if (!localStorage.getItem("skyward_system_v1")) localStorage.setItem("skyward_system_v1", JSON.stringify({ lastBody: "overview" })); } catch (e) {} });
    await page.goto(srv.url);
    await page.waitForFunction(() => document.readyState === "complete");
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(2500);
    return { page, errors, glErr };
  };
  const level = async (page, id) => {
    await page.evaluate((id) => { const s = document.getElementById("sys-level-sel"); s.value = id; s.dispatchEvent(new Event("change", { bubbles: true })); }, id);
    await page.waitForTimeout(1800);
  };
  const boxes = (page) => page.evaluate(() => {
    const out = {};
    for (const id of ["sky-stage", "sys-strip", "system-controls", "sys-card", "sky-right-rail", "sky-zoom-rocker", "sys-level-guide"]) {
      const e = document.getElementById(id), cs = e && getComputedStyle(e);
      if (!e || cs.display === "none" || cs.visibility === "hidden") continue;
      const r = e.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) out[id] = { l: r.left, t: r.top, r: r.right, b: r.bottom };
    }
    return out;
  });
  const clean = (page, where, ids) => soon(async () => {
    const b = await boxes(page), st = b["sky-stage"], names = (ids || Object.keys(b)).filter((n) => n !== "sky-stage" && b[n]);
    for (const n of names) assert.ok(b[n].l >= st.l - 1 && b[n].t >= st.t - 1 && b[n].r <= st.r + 1 && b[n].b <= st.b + 1, `${where}: ${n} is cut ${JSON.stringify([b[n], st])}`);
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      const x = b[names[i]], y = b[names[j]];
      assert.ok(x.r <= y.l + 1 || y.r <= x.l + 1 || x.b <= y.t + 1 || y.b <= x.t + 1, `${where}: ${names[i]} overlaps ${names[j]} ${JSON.stringify([x, y])}`);
    }
    return b;
  });
  const txt = (page, id) => page.evaluate((id) => document.getElementById(id).textContent, id);
  try {
    for (const [w, h] of [[1920, 934], [1366, 768]]) {
      const { page, errors, glErr } = await open(w, h), size = w + "x" + h;
      for (const lv of ["solar", "earth", "neigh", "galaxy", "local", "lani", "universe"]) {
        await level(page, lv);
        const b = await clean(page, size + " " + lv + " peek");
        assert.ok(b["system-controls"] && b["sys-level-guide"], size + " " + lv);
        await page.click("#sys-btn-time");
        await page.waitForTimeout(700);
        await clean(page, size + " " + lv + " open");
        await page.click("#sys-btn-time");
        await page.waitForTimeout(500);
      }
      // a picked body: the card sits on the sheet, the view is decluttered
      await level(page, "solar");
      await page.click('#sys-strip [data-sys-go="Saturn"]');
      // a software renderer draws few frames a second, so the flight to the planet takes longer
      await page.waitForFunction(() => window.SkyWebGLEngine.getSystemScreen().aux.closeUp === true, null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      await clean(page, size + " card");
      await page.click("#sys-btn-time");
      await page.waitForTimeout(700);
      await clean(page, size + " card, sheet open");
      // every tool button is as wide as the others; a tall scene shows them all
      await page.click("#btn-rail-more");
      await page.waitForTimeout(600);
      const rail = await page.evaluate(() => {
        const sc = document.getElementById("sky-rail-scroll");
        return { widths: [...new Set([...sc.querySelectorAll("button")].filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().width)))], over: sc.scrollHeight - sc.clientHeight, H: document.getElementById("sky-stage").clientHeight };
      });
      assert.equal(rail.widths.length, 1, JSON.stringify(rail));
      if (rail.H >= 750) assert.ok(rail.over <= 1, "all tools visible: " + JSON.stringify(rail));
      await clean(page, size + " tools");
      assert.deepEqual(errors, []);
      assert.deepEqual(glErr, []);
      // across the 900 px line and back: the sheet changes form cleanly
      if (w === 1366) {
        const wideIs = (on) => page.waitForFunction((v) => document.getElementById("sky-stage").classList.contains("sk-wide") === v, on, { timeout: 30000 });   // the layout follows on a later frame
        await page.setViewportSize({ width: 700, height: 800 });
        await wideIs(false); await page.waitForTimeout(900);
        assert.equal(await page.evaluate(() => document.getElementById("sky-stage").classList.contains("sk-wide")), false);
        assert.match(await page.evaluate(() => document.getElementById("system-controls").style.transform), /translate3d/);
        assert.equal(await page.evaluate(() => document.getElementById("system-controls").style.height), "");
        await page.setViewportSize({ width: w, height: h });
        await wideIs(true); await page.waitForTimeout(900);
        assert.equal(await page.evaluate(() => document.getElementById("system-controls").style.transform), "");
        await clean(page, "back to " + size);
      }
      await page.close();
    }

    // a phone: the old layout, plus the caption and the neighbourhood's plain words
    const { page, errors, glErr } = await open(412, 900);
    assert.equal(await page.evaluate(() => document.getElementById("sky-stage").classList.contains("sk-wide")), false);
    await level(page, "neigh");
    await clean(page, "phone neigh", ["sys-level-guide", "sky-right-rail", "sky-zoom-rocker"]);
    assert.match(await txt(page, "sys-level-guide-txt"), /ngôi sao gần Mặt Trời/);
    assert.equal(await txt(page, "hud-time-mini"), "Hiện tại");
    await page.evaluate(() => window.__skyDebug.uniSetEpoch(61000));
    await page.waitForTimeout(600);
    assert.match(await txt(page, "hud-time-mini"), /^Năm [\d.]+ \(\+61\.000 năm\)$/);
    await level(page, "galaxy");
    await level(page, "neigh");
    assert.equal(await txt(page, "hud-time-mini"), "Hiện tại", "leaving the neighbourhood goes back to now");
    for (const id of ["sys-tgl-orbits", "sys-tgl-axes", "sys-tgl-trails", "sys-tgl-gal", "sys-tgl-pluto"]) assert.equal(await page.evaluate((id) => getComputedStyle(document.getElementById(id)).display, id), "none", id);
    await page.click("#sys-level-guide-x");
    assert.equal(await visible(page, "#sys-level-guide"), false);
    await level(page, "galaxy");
    assert.equal(await visible(page, "#sys-level-guide"), true, "another level still has its caption");
    await level(page, "neigh");
    assert.equal(await visible(page, "#sys-level-guide"), false, "the choice is remembered");
    assert.deepEqual(errors, []);
    assert.deepEqual(glErr, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-117: on a PC the panels are compact (left column, centred cards, centred page content); phones keep every pixel", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  const open = async (width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript((api) => { window.SKYWARD_API_BASE = api; }, API);
    await page.route(API + "/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, active: false, authenticated: false, tier: "explorer", methods: [] }) }));
    await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_system_v1", JSON.stringify({ lastBody: "overview" })); } catch (e) {} });
    await page.goto(srv.url);
    await page.waitForFunction(() => document.readyState === "complete");
    await page.waitForTimeout(1500);
    return { page, errors };
  };
  const click = (page, id) => page.evaluate((id) => document.getElementById(id).click(), id);
  const rect = (page, sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
  const apart = (x, y) => x.r <= y.l + 1 || y.r <= x.l + 1 || x.b <= y.t + 1 || y.b <= x.t + 1;
  const hide = (page, id) => page.evaluate((id) => { document.getElementById(id).classList.add("hidden"); window.dispatchEvent(new Event("resize")); }, id);
  const settle = (page) => page.waitForTimeout(900);
  // the same element with and without the PC stylesheet: a phone must not move by a pixel
  const unchanged = async (page, sel, where) => {
    const a = await rect(page, sel);
    await page.evaluate(() => { const l = document.querySelector('link[href$="pc-panels.css"]'); if (l) l.disabled = true; });
    await page.waitForTimeout(400);
    const b = await rect(page, sel);
    await page.evaluate(() => { const l = document.querySelector('link[href$="pc-panels.css"]'); if (l) l.disabled = false; });
    await page.waitForTimeout(300);
    assert.deepEqual(a, b, where + " " + sel + " moved on a phone");
  };
  const LEFT = [["physics-lab-dock", "btn-physics-lab"], ["missions-drawer", "btn-chip-missions"], ["meteor-radar-drawer", "btn-toggle-meteors"], ["tonight-drawer", "btn-chip-tonight"]];
  const CARDS = [["time-machine-bar", "btn-toggle-timemachine"]];
  const PAGES = [["search-drawer", "btn-open-search"], ["habitable-drawer", "ck-btn-habitable"], ["location-sheet", "btn-sky-location"], ["cockpit-route-sheet", "ck-btn-route"]];
  try {
    for (const [w, h] of [[1920, 934], [1366, 768], [412, 900]]) {
      const { page, errors } = await open(w, h), size = w + "x" + h, pc = w >= 1024;
      assert.ok(await page.evaluate(() => !!document.querySelector('link[href$="pc-panels.css"]')), "pc-panels.css is loaded");
      const stage = await rect(page, "#sky-stage"), rail = await rect(page, "#sky-right-rail"), rocker0 = await rect(page, "#sky-zoom-rocker");
      for (const [id, btn] of [...LEFT, ...CARDS]) {
        await click(page, btn);
        await settle(page);
        const where = size + " " + id, p = await rect(page, "#" + id);
        assert.ok(p.w > 0, where + " is open");
        if (!pc) await unchanged(page, "#" + id, where);
        else {
          assert.ok(p.l >= stage.l && p.r <= stage.r && p.t >= stage.t && p.b <= stage.b, where + " inside the sky " + JSON.stringify(p));
          assert.ok(apart(p, await rect(page, "#sky-right-rail")), where + " clear of the right buttons " + JSON.stringify([p, rail]));
          if (LEFT.some((x) => x[0] === id)) {
            assert.ok(Math.abs(p.l - stage.l - 12) <= 1 && p.w >= 379 && p.w <= 461, where + " is a left column " + JSON.stringify(p));
            assert.ok(p.t >= stage.t + 80, where + " leaves the status chips free " + JSON.stringify(p));
            const rk = await rect(page, "#sky-zoom-rocker");
            assert.ok(rk.b >= rocker0.b - 2, where + " does not push the zoom buttons up " + JSON.stringify([rocker0, rk]));
          } else {
            assert.ok(p.w <= 761 && Math.abs((p.l + p.r) / 2 - (stage.l + stage.r) / 2) <= 2, where + " is a centred card " + JSON.stringify(p));
          }
        }
        await hide(page, id);
        await page.waitForTimeout(300);
      }
      // the welcome card, alone and beside the lab
      await page.evaluate(() => window.__skyDebug.wowShow());
      await settle(page);
      let wow = await rect(page, "#wow-card");
      if (!pc) await unchanged(page, "#wow-card", size);
      else {
        assert.ok(wow.w <= 761 && apart(wow, await rect(page, "#sky-right-rail")), size + " welcome card " + JSON.stringify(wow));
        await click(page, "btn-physics-lab");
        await settle(page);
        wow = await rect(page, "#wow-card");
        const dock = await rect(page, "#physics-lab-dock");
        assert.ok(apart(wow, dock), size + " welcome card beside the lab " + JSON.stringify([wow, dock]));
        await click(page, "pl-btn-snap");
        await settle(page);
        const full = await rect(page, "#physics-lab-dock");
        assert.ok(full.h >= dock.h && full.t >= stage.t + 80 && full.w <= 461, size + " lab, tallest step " + JSON.stringify([dock, full]));
        await hide(page, "physics-lab-dock");
      }
      await click(page, "wow-skip");
      // pages that cover the sky: the background still covers it, the content is a centred column
      for (const [id, btn] of PAGES) {
        await click(page, btn);
        await settle(page);
        const where = size + " " + id, p = await rect(page, "#" + id);
        assert.ok(p.w >= w - 2, where + " still covers the width " + JSON.stringify(p));
        const kids = await page.evaluate((id) => [...document.getElementById(id).children].map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0).map((r) => ({ l: r.left, r: r.right, w: r.width })), id);
        assert.ok(kids.length, where);
        if (!pc) await unchanged(page, "#" + id + " > *", where);
        else for (const k of kids) assert.ok(k.w <= 861 && Math.abs((k.l + k.r) / 2 - w / 2) <= 12, where + " content is centred " + JSON.stringify(k));
        await hide(page, id);
      }
      // the detail card and the story library: centred cards
      await click(page, "btn-open-search");
      await page.fill("#search-input", "Sirius");
      await page.waitForTimeout(700);
      await page.evaluate(() => document.querySelector("#search-results-list [data-pick-id]").click());
      await page.waitForTimeout(1500);
      if (await page.evaluate(() => document.getElementById("detail-sheet").classList.contains("hidden"))) { await click(page, "thud-btn-info"); await settle(page); }
      for (const id of ["detail-sheet", "story-lib"]) {
        if (id === "story-lib") { await click(page, "btn-close-detail"); await page.waitForTimeout(500); await click(page, "btn-chip-stories"); await settle(page); }
        const p = await rect(page, "#" + id);
        assert.ok(p.w > 0, size + " " + id + " is open");
        if (!pc) await unchanged(page, "#" + id, size);
        else assert.ok(p.w <= 761 && Math.abs((p.l + p.r) / 2 - w / 2) <= 2 && p.b <= h, size + " " + id + " is a centred card " + JSON.stringify(p));
      }
      await hide(page, "story-lib");
      // the map and the history of the universe stay full screen, their controls do not stretch
      await click(page, "btn-sky-location");
      await settle(page);
      await click(page, "loc-btn-map");
      await settle(page);
      assert.ok((await rect(page, "#loc-map-wrap")).w >= w - 2, size + " the map is full width");
      if (!pc) await unchanged(page, "#loc-map-card", size);
      else assert.ok((await rect(page, "#loc-map-card")).w <= 761, size + " map controls");
      await click(page, "loc-map-close");
      await hide(page, "location-sheet");
      await page.evaluate(() => window.__skyDebug.openSystem({}));
      await settle(page);
      await click(page, "cos-open");
      await settle(page);
      assert.ok((await rect(page, "#cos-stage")).w >= w - 2, size + " the history scene is full width");
      if (pc) assert.ok((await rect(page, "#cos-modal .cos-panel")).w <= 761, size + " history controls");
      else await unchanged(page, "#cos-modal .cos-panel", size);
      await click(page, "cos-close");
      // the universe map: the lab column, the right-hand sheet and the strip of bodies do not cover each other
      await click(page, "btn-physics-lab");
      await page.waitForTimeout(1500);
      if (pc) {
        const d = await rect(page, "#physics-lab-dock");
        for (const sel of ["#system-controls", "#sys-strip", "#sky-right-rail"]) assert.ok(apart(d, await rect(page, sel)), size + " lab vs " + sel + " " + JSON.stringify([d, await rect(page, sel)]));
      } else await unchanged(page, "#physics-lab-dock", size);
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-162: a box on a PC is about as wide as what it says, stands on the middle line, and covers nothing */
test("SKY-162: on a PC cards, bars and pages are as wide as their content, not as the window; the guide hint covers no bar", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h, lang] of [[1920, 950, "en"], [1366, 700, "vi"], [412, 900, "vi"]]) {
      const pc = w >= 1024, size = w + " " + lang;
      const { page, errors } = await openSky(browser, srv.url, w, h, lang);
      const rect = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, sel);
      const mid = (r) => Math.abs((r.l + r.r) / 2 - w / 2) <= 6;
      const show = async (id, max, fn, arg) => {
        await page.evaluate(fn, arg); await page.waitForTimeout(1200);
        const r = await rect("#" + id), why = size + " " + id + " " + JSON.stringify(r);
        assert.ok(r.w > 0 && r.b <= h + 1, why);
        if (pc) assert.ok(r.w <= max && mid(r), why); else assert.ok(r.w >= w - 24, why);
        return r;
      };
      const search = await rect("#btn-open-search");
      if (pc) assert.ok(search.w <= 490, size + " search button " + JSON.stringify(search));
      await show("target-hud", 481, () => window.__skyDebug.lockObj("Sirius"));
      await show("craft-sheet", 481, () => window.__skyDebug.craft.open("JWST"));
      if (pc) assert.ok(await page.evaluate(() => { const b = document.getElementById("craft-body"); return b.scrollHeight <= b.clientHeight + 1; }), size + " the craft card shows all of its text");
      await page.evaluate(() => document.getElementById("btn-close-craft").click());
      await show("detail-sheet", 561, () => window.__skyDebug.openDetail("M31"));
      await page.evaluate(() => document.getElementById("btn-close-detail").click());
      await show("story-lib", 481, () => window.__skyDebug.storyLib(true));
      await page.evaluate(() => window.__skyDebug.storyLib(false));
      await show("time-machine-bar", 541, () => document.getElementById("btn-toggle-timemachine").click());
      // rows of the search page: a short stack, nothing cut
      await page.evaluate(() => document.getElementById("btn-open-search").click());
      await page.waitForTimeout(900);
      const rows = await page.evaluate(() => [...document.querySelectorAll("#search-results-list [data-pick-id]")].slice(0, 4).map((e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height, cut: e.scrollWidth > e.clientWidth + 1 }; }));
      assert.ok(rows.length === 4 && rows.every((r) => !r.cut), size + " rows " + JSON.stringify(rows));
      if (pc) assert.ok(rows.every((r) => r.w <= 700 && r.h <= 135), size + " compact rows " + JSON.stringify(rows));
      await page.evaluate(() => document.getElementById("btn-close-search").click());
      // Tử Vi: the three sub-tabs and the tab bar
      await page.evaluate(() => window.__skyDebug.tuvi().switchTab("via"));
      await page.waitForTimeout(700);
      const seg = await rect("#ea-seg");
      if (pc) assert.ok(seg.w <= 481 && mid(seg), size + " sub-tabs " + JSON.stringify(seg)); else assert.ok(seg.w >= w - 30, size + " sub-tabs " + JSON.stringify(seg));
      assert.deepEqual(errors, [], size);
      await page.close();

      // a visitor who gets the invitation: it is as wide as its words and stands on nothing
      const p2 = await browser.newPage({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "vi-VN" });
      await p2.addInitScript((api) => { window.SKYWARD_API_BASE = api; try { localStorage.setItem("skw_firstrun_v1", "1"); } catch (e) {} }, API);
      await p2.route(API + "/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, authenticated: false }) }));
      await p2.goto(srv.url);
      await p2.waitForFunction(() => window.__skyDebug && !document.getElementById("guide-offer").hidden, null, { timeout: 30000 });
      const boxes = () => p2.evaluate(() => { const o = document.getElementById("guide-offer"), f = (id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return !e.checkVisibility({ visibilityProperty: true }) || !r.height ? null : { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width }; }; return { hint: o.hidden ? null : f("guide-offer"), others: ["time-machine-bar", "app-bottom-nav", "sys-strip", "spin-ctl", "sky-zoom-rocker"].map(f).filter(Boolean), words: document.getElementById("guide-offer-play").scrollWidth }; });
      for (const [where, fn] of [["time bar", () => document.getElementById("btn-toggle-timemachine").click()],
        ["Universe", () => { document.getElementById("btn-toggle-timemachine").click(); window.__skyDebug.openSystem({}); window.__skyDebug.sheet("system", "peek"); }],
        ["Universe, sheet open", () => { window.__skyDebug.sheet("system", "full"); }], ["Tử Vi", () => window.__skyDebug.tuvi().switchTab("tuvi")]]) {
        await p2.evaluate(fn); await p2.waitForTimeout(1500);
        await soon(async () => {
        const b = await boxes();
        if (where === "Universe, sheet open") {
          const u = await p2.evaluate(() => { const r = (id) => { const e = document.getElementById(id), q = e.getBoundingClientRect(); return e.checkVisibility({ visibilityProperty: true }) && q.height ? { t: q.top, b: q.bottom } : null; }; return { sel: document.getElementById("sys-plane-sel").getBoundingClientRect().width, tip: r("sys-level-guide"), spin: r("spin-ctl") }; });
          assert.ok(u.sel >= 110, size + " the plane list can be read " + JSON.stringify(u));
          if (!pc) assert.ok(!u.tip || !u.spin || u.tip.b <= u.spin.t + 1, size + " the spin box is not on the caption " + JSON.stringify(u));
        }
        if (!b.hint) return;
        if (pc) assert.ok(b.hint.w <= 480, size + " " + where + " hint " + JSON.stringify(b));
        for (const o of b.others) assert.ok(b.hint.b <= o.t + 1 || b.hint.t >= o.b - 1 || b.hint.r <= o.l || b.hint.l >= o.r, size + " " + where + " hint on a bar " + JSON.stringify(b));
        });
      }
      await p2.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-117b: the guide invitation and player never sit on an open page or card", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h } });
      const errors = [], size = w + "x" + h;
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript(() => {
        try { localStorage.setItem("skw_firstrun_v1", "1"); } catch (e) {}
        // the invitation hides itself after 10 s; on a slow machine this test is longer than that, so hold that one timer
        const timeout = window.setTimeout.bind(window);
        window.setTimeout = (fn, ms, ...rest) => timeout(fn, ms === 10000 ? 3600000 : ms, ...rest);
      });
      await page.goto(srv.url);
      await page.waitForFunction(() => document.readyState === "complete");
      await page.waitForFunction(() => !document.getElementById("guide-offer").hidden, null, { timeout: 20000 });
      // the app follows pages by a 400 ms tick, later on a busy machine: wait for the state, not for a time
      const until = (fn, arg, message) => page.waitForFunction(fn, arg, { timeout: 30000 }).catch(() => assert.fail(message));
      const offerIs = (want, message) => until((want) => { const o = document.getElementById("guide-offer"); return (!o.hidden && o.getBoundingClientRect().height > 0) === want; }, want, message);
      const openCover = async (id, btn) => { await click(btn); await until((id) => { const c = document.getElementById(id); return !c.classList.contains("hidden") && c.getBoundingClientRect().height > 4; }, id, size + " " + id + " opens"); };
      const click = (id) => page.evaluate((id) => document.getElementById(id).click(), id);
      const shown = (sel) => visible(page, sel);
      const COVERS = [["search-drawer", "btn-open-search"], ["cockpit-route-sheet", "ck-btn-route"], ["location-sheet", "btn-sky-location"], ["habitable-drawer", "ck-btn-habitable"]];
      const close = (id) => page.evaluate((id) => document.getElementById(id).classList.add("hidden"), id);
      // the invitation waits while a page is open and comes back afterwards
      for (const [id, btn] of COVERS) {
        await openCover(id, btn);
        await offerIs(false, size + " no invitation over " + id);
        await close(id);
        await offerIs(true, size + " the invitation is back after " + id);
      }
      // while it is being read, the player sits on the bottom edge and the page gives it room
      await page.click("#guide-offer-play");
      await until(() => document.getElementById("guide-bar").getBoundingClientRect().height > 0, null, size + " the player opens");
      const room = async (id) => page.evaluate((id) => {
        const c = document.getElementById(id), b = document.getElementById("guide-bar");
        const r = c.getBoundingClientRect(), br = b.getBoundingClientRect(), edge = parseFloat(getComputedStyle(c).borderBottomWidth) || 0;
        return { bar: !b.hidden && br.height > 0, barTop: br.top, barBottom: br.bottom, contentBottom: r.bottom - edge, coverBottom: r.bottom };
      }, id);
      for (const [id, btn] of COVERS) {
        await openCover(id, btn);
        await until((id) => document.getElementById(id).classList.contains("guide-room"), id, size + " room is made on " + id);
        const g = await room(id);
        assert.ok(g.bar, size + " the player stays on " + id);
        assert.ok(g.barTop >= g.contentBottom - 1 && g.barBottom <= g.coverBottom + 1, size + " the player has its own room on " + id + " " + JSON.stringify(g));
        await close(id);
        await until((id) => (parseFloat(getComputedStyle(document.getElementById(id)).borderBottomWidth) || 0) < 2, id, size + " the room is given back by " + id);
      }
      await openCover("search-drawer", "btn-open-search");
      await page.fill("#search-input", "Sirius");
      await until(() => !!document.querySelector("#search-results-list [data-pick-id]"), null, size + " a search result");
      await page.evaluate(() => document.querySelector("#search-results-list [data-pick-id]").click());
      await until(() => ["detail-sheet", "target-hud"].some((id) => { const e = document.getElementById(id); return !e.classList.contains("hidden") && e.getBoundingClientRect().height > 4; }), null, size + " Sirius is picked");
      if (await page.evaluate(() => document.getElementById("detail-sheet").classList.contains("hidden"))) await click("thud-btn-info");
      await until(() => !document.getElementById("detail-sheet").classList.contains("hidden"), null, size + " the detail card opens");
      if (!(await room("detail-sheet")).bar) await page.evaluate(() => { const b = document.querySelector("#detail-sheet [data-guide]"); if (b) b.click(); });
      await until(() => document.getElementById("detail-sheet").classList.contains("guide-room"), null, size + " room is made under the detail card");
      const g = await room("detail-sheet");
      assert.ok(g.bar, size + " the player is up with the detail card");
      assert.ok(g.barTop >= g.contentBottom - 1 && g.barBottom <= g.coverBottom + 1, size + " the player has its own room under the detail card " + JSON.stringify(g));
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-118/119: a page as a returning visitor, over http; pick() taps a registered sky hit by its id */
async function openSky(browser, url, w, h, lang = "vi", init = null) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "vi-VN" });
  const errors = [];
  if (init) await page.addInitScript(init);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript((api) => { window.SKYWARD_API_BASE = api; try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false })); if (!localStorage.getItem("skyward_system_v1")) localStorage.setItem("skyward_system_v1", JSON.stringify({ lastBody: "overview" })); } catch (e) {} }, API);
  await page.route(API + "/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, active: false, authenticated: false, tier: "explorer", methods: [] }) }));
  // the ISS orbit service is outside this repo: its bad days (a 404) are not the app's, which then uses its built-in orbit
  await page.route("https://celestrak.org/**", (route) => route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "text/plain", body: "" }));
  await page.goto(url);
  await page.waitForFunction(() => document.readyState === "complete" && window.__skyDebug);
  await page.waitForTimeout(1200);
  return { page, errors };
}
const skyHits = (page) => page.evaluate(() => window.__skyDebug.hits());
const card = (page) => page.evaluate(() => {
  const c = document.getElementById("sky-hit-card");
  if (!c || c.hidden || !c.getBoundingClientRect().height) return null;
  const r = c.getBoundingClientRect(), s = document.getElementById("sky-stage").getBoundingClientRect();
  return { title: c.querySelector(".shc-title").textContent, text: c.textContent, acts: [...c.querySelectorAll("[data-act]")].map((b) => ({ id: b.dataset.act, h: b.getBoundingClientRect().height })), inside: r.left >= s.left && r.right <= s.right + 1 && r.top >= s.top && r.bottom <= s.bottom + 1 };
});
/* taps a hit where a person would: on its dot, or in the middle of its label when it has no dot of its own */
async function tapHit(page, kind, id) {
  const h = (await skyHits(page)).find((o) => o.kind === kind && o.id === id);
  assert.ok(h, kind + " " + id + " can be tapped");
  await page.mouse.click(h.x, h.y);
  await page.waitForTimeout(350);
}
const closeCard = (page) => page.evaluate(() => window.SkyCard && window.SkyCard.hide());
/* SKY-232: planets outside the view have no labels at the edge any more: turn the ship's window until one is seen.
   Without an id: look all the way round and return every view's planet marks. */
async function lookRound(page, id) {
  return page.evaluate(async (id) => {
    const views = [], c = document.getElementById("sky-canvas"), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (const pitch of [0, 40, -40, 75, -75]) for (let yaw = 0; yaw < 360; yaw += 20) {
      window.__skyDebug.ckLook(yaw > 180 ? yaw - 360 : yaw, pitch);
      await frame();
      const r = c.getBoundingClientRect(), marks = window.__skyDebug.hits().filter((o) => o.kind === "planet");
      if (!id) views.push(marks);
      else if (marks.some((o) => o.id === id && document.elementFromPoint(o.x + r.left, o.y + r.top) === c)) return true;
    }
    return id ? false : views;
  }, id);
}
async function tapPlanet(page, id) {
  assert.ok(await lookRound(page, id), id + " is found by turning the view");
  await page.waitForTimeout(400);
  await tapHit(page, "planet", id);
}

test("SKY-118: in Du hành every named thing can be tapped, and one planet leads to the next", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h), size = w + "x" + h;
      // the moons stand where they really are, so at some hours one is behind its planet: the test keeps one hour
      await page.clock.setFixedTime(new Date("2026-12-23T06:00:00Z"));
      const cockpit = async (id, p) => { await page.evaluate(([id, p]) => window.__skyDebug.startCockpit(id, p), [id, p]); await page.waitForTimeout(1500); };
      await cockpit("Saturn", 1);
      for (const moon of ["Titan", "Enceladus", "Rhea", "Iapetus"]) {
        await tapHit(page, "moon", moon);
        const c = await card(page);
        assert.equal(c && c.title, moon, size + " card of " + moon);
        assert.match(c.text, /Vệ tinh của Sao Thổ/);
        assert.ok(c.inside && c.acts.every((a) => a.h >= 44), size + " card on screen with big buttons " + JSON.stringify(c));
        await closeCard(page);
      }
      const views = await lookRound(page), marks = [...new Set(views.flat().map((o) => o.id))].sort();
      // SKY-158: only what the eye could find from there: Neptune (magnitude about 7) is not marked from Saturn
      assert.deepEqual(marks, ["Earth", "Jupiter", "Mars", "Mercury", "Sun", "Uranus", "Venus"], size + " every planet that can be seen has a mark");
      const boxes = views.flat().map((o) => o.label).filter(Boolean);
      for (const view of views) for (let i = 0; i < view.length; i++) for (let j = i + 1; j < view.length; j++) {
        const a = view[i].label, b = view[j].label;
        if (a && b) assert.ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), size + " marks do not overlap " + JSON.stringify([a, b]));
      }
      const onButtons = await page.evaluate((boxes) => {
        const c = document.getElementById("sky-canvas").getBoundingClientRect();
        const ui = ["sky-hud-left", "sky-right-rail", "sky-zoom-rocker", "cockpit-controls"].flatMap((id) => [...document.getElementById(id).querySelectorAll("button, input")]).map((e) => e.getBoundingClientRect()).filter((r) => r.width);
        return boxes.filter((b) => ui.some((r) => b.x + c.left < r.right && r.left < b.x + c.left + b.w && b.y + c.top < r.bottom && r.top < b.y + c.top + b.h)).length;
      }, boxes);
      assert.equal(onButtons, 0, size + " no mark lies on a button");
      await page.evaluate(() => window.__skyDebug.ckLook(0, 0));
      await page.waitForTimeout(400);
      // a drag turns the view and opens nothing
      const before = (await skyHits(page)).find((o) => o.id === "Titan");
      await page.mouse.move(before.x, before.y); await page.mouse.down();
      await page.mouse.move(before.x + 90, before.y + 30, { steps: 8 }); await page.mouse.up();
      await page.waitForTimeout(900);
      assert.equal(await card(page), null, size + " dragging opens no card");
      const after = (await skyHits(page)).find((o) => o.id === "Titan");
      assert.ok(!after || Math.hypot(after.x - before.x, after.y - before.y) > 4, size + " the moons follow the view");
      // Saturn → Mars → Jupiter with taps only
      await cockpit("Saturn", 1);
      for (const [from, to, vi] of [["Saturn", "Mars", "Sao Hỏa"], ["Mars", "Jupiter", "Sao Mộc"]]) {
        await tapPlanet(page, to);
        const c = await card(page);
        assert.equal(c && c.title, vi, size + " card of " + to);
        assert.match(c.text, /AU/);
        await page.click('#sky-hit-card [data-act="fly"]');
        await page.waitForTimeout(400);
        let ck = await page.evaluate(() => window.__skyDebug.ckInfo());
        assert.deepEqual([ck.targetId, ck.originType, ck.originId], [to, "body", from], size + " the next trip starts where we are");
        await page.evaluate(() => window.__skyDebug.setCkProgress(0.999));
        await page.waitForFunction(() => window.__skyDebug.ckInfo().phase === "arrived", null, { timeout: 10000 });
        await page.waitForTimeout(900);
      }
      // SKY-158: the places passed on the way are only named in the trip banner: nothing is painted on the sky for them
      // (they used to be blurry dots with names at invented screen positions, and tapping one gave its card)
      await cockpit("Saturn", 1);
      const wps = await page.evaluate(() => window.__skyDebug.waypoints());
      assert.ok(wps.filter((o) => o.bodyId).every((o) => o.found), "every waypoint body is in the catalogue: " + JSON.stringify(wps));
      for (const id of ["Jupiter", "Mars", "belt"]) {
        await cockpit("Saturn", Math.min(0.985, wps.find((o) => (o.bodyId || o.id) === id).prog));
        assert.deepEqual((await skyHits(page)).filter((o) => o.kind === "waypoint"), [], size + " nothing passing to tap near " + id);
      }
      // the planet itself still opens its own page
      await cockpit("Saturn", 1);
      const planet = await page.evaluate(() => { const t = window.__skyDebug.ckTargetHit(), r = document.getElementById("sky-canvas").getBoundingClientRect(); return { x: t.x + r.left, y: t.y + r.top }; });
      await page.mouse.click(planet.x, planet.y);
      await page.waitForTimeout(600);
      assert.equal(await visible(page, "#detail-sheet"), true, size + " tapping the planet opens its card");
      await page.evaluate(() => document.getElementById("btn-close-detail").click());
      await page.waitForTimeout(500);
      // Back closes the small card first
      await tapHit(page, "moon", "Titan");
      assert.equal(await page.evaluate(() => window.SkyBack.back()), true);
      assert.equal(await card(page), null, size + " Back closes the card");
      // Titan → Xem gần
      await tapHit(page, "moon", "Titan");
      await page.click('#sky-hit-card [data-act="near"]');
      await page.waitForFunction(() => window.__skyDebug.sysMoonFocus() === "Titan", null, { timeout: 15000 });
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-119: the eye button hides the toolbars and nothing in the sky, and taps still answer", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h), size = w + "x" + h;
      // what is written on the sky, with the numbers blanked (they tick)
      await page.evaluate(() => {
        window.__drawn = new Set();
        const P = CanvasRenderingContext2D.prototype, f = P.fillText;
        P.fillText = function (s) { window.__drawn.add(String(s).replace(/[0-9]+([.,][0-9]+)?/g, "#")); return f.apply(this, arguments); };
      });
      const sky = async () => {
        await page.evaluate(() => window.__drawn.clear());
        await page.waitForTimeout(900);
        return page.evaluate(() => ({
          words: [...window.__drawn], flags: window.__skyDebug.showFlags(),
          hits: window.__skyDebug.hits().map((o) => o.kind + ":" + o.id).sort(),
          stars: window.__skyDebug.projectedHits().map((o) => o.id),
          moons: ((window.SkyWebGLEngine.getSystemScreen && window.SkyWebGLEngine.getSystemScreen().aux) || {}).moons,
        }));
      };
      const zoom = () => page.evaluate(() => window.__skyDebug.skyZoom());
      const offCentre = () => page.evaluate(() => { const r = document.getElementById("sky-canvas").getBoundingClientRect(); return Object.fromEntries(window.__skyDebug.projectedHits().map((h) => [h.id, Math.hypot(h.x - r.left - r.width / 2, h.y - r.top - r.height / 2)])); });
      const eye = async (on) => { await page.evaluate((on) => document.getElementById(on ? "btn-immersive" : "btn-immersive-show").click(), on); await page.waitForTimeout(900); };
      const bars = () => page.evaluate(() => [...document.querySelectorAll("#sky-stage > *:not(canvas):not(video):not(#btn-immersive-show):not(#btn-immersive-labels):not(#sky-hit-card):not(#sys-card), .phone-shell > header, #app-bottom-nav, #sky-search-bar-wrap")]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== "none"; }).map((e) => e.id || e.className));
      const MODES = [
        ["dome2d", () => window.__skyDebug.setMode("dome2d")],
        ["globe3d", () => window.__skyDebug.setMode("globe3d")],
        ["cockpit3d", () => window.__skyDebug.startCockpit("Saturn", 1)],
        ["orbit3d", () => window.__skyDebug.setMode("orbit3d")],
        ["system3d", () => window.__skyDebug.openSystem({})],
      ];
      for (const [mode, go] of MODES) {
        await page.evaluate(go);
        await page.waitForTimeout(2500);
        const where = size + " " + mode, z0 = await zoom(), d0 = await offCentre(), a = await sky();
        await eye(true);
        // SKY-157: hidden toolbars mean no words on the sky; 🏷 brings back exactly the words that were there
        const quiet = await sky();
        assert.deepEqual(quiet.words, [], where + " nothing is written on the sky");
        assert.deepEqual(quiet.flags, a.flags, where + " no display switch is touched");
        const names = () => page.evaluate(() => document.getElementById("btn-immersive-labels").click());
        await names();
        await page.waitForTimeout(900);
        const b = await sky(), d1 = await offCentre();
        if (mode === "dome2d" || mode === "globe3d") {   // the bigger stage only shows more sky: same px from the centre
          const moved = Object.keys(d0).filter((id) => id in d1).map((id) => Math.abs(d1[id] - d0[id])).sort((x, y) => x - y);
          assert.ok(moved.length > 3 && moved[moved.length >> 1] <= 2, where + " objects kept their place, median shift " + moved[moved.length >> 1]);
        }
        // the moons of the 3D view run round the planet in seconds: one that has just gone behind it must be named again, toolbars still hidden
        if (mode === "orbit3d") {
          await page.waitForFunction((words) => words.filter((t) => window.__drawn.has(t)).length >= words.length * 0.8, a.words, { timeout: 40000 }).catch(() => {});
          b.words = await page.evaluate(() => [...window.__drawn]);
        }
        assert.deepEqual(await bars(), [], where + " every toolbar is gone");
        assert.deepEqual(b.flags, a.flags, where + " no display switch is touched");
        // Saturn's moons move with the hour and can leave a planet's tag no room between the buttons; without the buttons it may come back, but none may go
        if (mode === "cockpit3d") assert.deepEqual(a.hits.filter((h) => !b.hits.includes(h)), [], where + " every moon and mark is still there");
        if (a.stars.length) assert.ok(a.stars.filter((id) => b.stars.includes(id)).length >= a.stars.length * 0.8, where + " the same objects " + a.stars.length + " -> " + b.stars.length);
        // on the dome and the globe there are more names than places for them, so the bigger stage may give a place to
        // another one (which ones depends on the hour): there it is the number of names that must hold
        const kept = mode === "dome2d" || mode === "globe3d" ? b.words.length : a.words.filter((t) => b.words.includes(t)).length;
        if (a.words.length) assert.ok(kept >= a.words.length * 0.8, where + " the words stay on the sky: lost " + JSON.stringify(a.words.filter((t) => !b.words.includes(t))));
        if (mode === "system3d") assert.equal(!!b.moons, !!a.moons, where + " the moons stay");
        await names();
        await eye(false);
        assert.deepEqual(await zoom(), z0, where + " the zoom comes back exactly");
      }
      // at the zoom limit, and after the user's own zoom, with a real click (which also asks for the full screen)
      await page.evaluate(() => { window.__skyDebug.setMode("dome2d"); window.__skyDebug.skyView({ fov: 88 }); });
      await page.waitForTimeout(800);
      await page.click("#btn-immersive");
      await page.waitForTimeout(1200);
      const wide = (await zoom()).fov;
      assert.ok(wide >= 88 && wide <= 92, size + " within the limit: " + wide);
      await page.click("#btn-immersive-show");
      await page.waitForTimeout(1200);
      assert.equal((await zoom()).fov, 88, size + " restored after the limit");
      await page.click("#btn-immersive");
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.__skyDebug.skyView({ fov: 40 }));
      await page.waitForTimeout(600);
      await page.click("#btn-immersive-show");
      await page.waitForTimeout(1200);
      const kept = (await zoom()).fov;
      assert.ok(w > 640 ? kept < 40 && kept > 25 : Math.abs(kept - 40) < 0.5, size + " the user's zoom is kept on screen: " + kept);
      // a tap with the toolbars hidden has a visible answer: a moon
      await page.evaluate(() => window.__skyDebug.startCockpit("Saturn", 1));
      await page.waitForTimeout(2000);
      await eye(true);
      await tapHit(page, "moon", "Titan");
      let c = await card(page);
      assert.equal(c && c.title, "Titan", size + " Titan answers while hidden");
      assert.ok(c.inside, size + " card on screen");
      // Back: the card first, then the toolbars come back
      assert.equal(await page.evaluate(() => window.SkyBack.back()), true);
      assert.equal(await card(page), null);
      assert.equal(await page.evaluate(() => document.getElementById("phone-shell").classList.contains("immersive")), true, size + " still hidden");
      assert.equal(await page.evaluate(() => window.SkyBack.back()), true);
      assert.equal(await page.evaluate(() => document.getElementById("phone-shell").classList.contains("immersive")), false, size + " Back brings the toolbars back");
      // a star on the dome: the small card, whose Details brings the toolbars back and opens the full card
      await page.evaluate(() => window.__skyDebug.setMode("dome2d"));
      await page.waitForTimeout(1500);
      await eye(true);
      const star = await page.evaluate(() => window.__skyDebug.projectedHits().find((o) => document.elementFromPoint(o.x, o.y) === document.getElementById("sky-canvas")));
      assert.ok(star, size + " something to tap on the dome");
      await page.mouse.click(star.x, star.y);
      await page.waitForTimeout(500);
      c = await card(page);
      assert.ok(c && c.acts.some((x) => x.id === "info"), size + " small card " + JSON.stringify(c));
      await page.click('#sky-hit-card [data-act="info"]');
      await page.waitForTimeout(900);
      assert.equal(await visible(page, "#detail-sheet"), true, size + " the full card opens");
      assert.equal(await page.evaluate(() => document.getElementById("phone-shell").classList.contains("immersive")), false);
      await page.evaluate(() => document.getElementById("btn-close-detail").click());
      // the universe map: its own card shows while hidden
      await page.evaluate(() => { window.__skyDebug.openSystem({}); });
      await page.waitForTimeout(2500);
      await eye(true);
      await page.evaluate(() => { const e = window.SkyWebGLEngine.getSystemScreen().bodies.find((x) => x.id === "Jupiter"), r = document.getElementById("sky-canvas").getBoundingClientRect(); window.__skyDebug.sysTapAt(r.left + e.x, r.top + e.y); });
      await page.waitForTimeout(600);
      assert.equal(await visible(page, "#sys-card"), true, size + " a body's card is visible while hidden");
      await eye(false);
      // the photo button still works afterwards
      await page.evaluate(() => document.getElementById("btn-snap").click());
      await page.waitForFunction(() => !!window.__skyDebug.snapLast(), null, { timeout: 20000 });
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-157: count every word put on any 2D canvas, from before the app starts */
const COUNT_TEXT = () => {
  window.__txt = 0;
  const P = CanvasRenderingContext2D.prototype;
  for (const n of ["fillText", "strokeText"]) { const f = P[n]; P[n] = function () { window.__txt++; return f.apply(this, arguments); }; }
};

test("SKY-157: with the toolbars hidden nothing is written on the sky until 🏷 is tapped, and the choice is remembered", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 360, 740, "vi", COUNT_TEXT);
    const words = async (ms = 1200) => { await page.waitForTimeout(700); await page.evaluate(() => { window.__txt = 0; }); await page.waitForTimeout(ms); return page.evaluate(() => window.__txt); };
    const click = (id) => page.evaluate((id) => document.getElementById(id).click(), id);
    const flags = () => page.evaluate(() => window.__skyDebug.showFlags());
    const btn = () => page.evaluate(() => {
      const b = document.getElementById("btn-immersive-labels"), r = b.getBoundingClientRect(), s = document.getElementById("btn-immersive-show").getBoundingClientRect();
      return { w: r.width, h: r.height, pressed: b.getAttribute("aria-pressed"), label: b.getAttribute("aria-label"), shown: r.width > 0 && getComputedStyle(b).display !== "none",
        overlap: r.left < s.right && s.left < r.right && r.top < s.bottom && s.top < r.bottom, inside: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
    });
    assert.equal((await btn()).shown, false, "no 🏷 while the toolbars are there");
    const MODES = [
      ["dome2d", () => window.__skyDebug.setMode("dome2d")],
      ["globe3d", () => window.__skyDebug.setMode("globe3d")],
      ["cockpit3d at Saturn", () => window.__skyDebug.startCockpit("Saturn", 1)],
      ["cockpit3d on the way", () => window.__skyDebug.startCockpit("Saturn", 0.6)],
      ["orbit3d", () => { window.__skyDebug.setSimTime(Date.UTC(2026, 0, 1)); window.__skyDebug.openOrbit("Jupiter"); }],   // Io is in front of Jupiter then
      ["system3d", () => window.__skyDebug.openSystem({})],
      ["system3d stars", () => window.__skyDebug.openSystem({ level: "neigh" })],
    ];
    for (const [mode, go] of MODES) {
      await page.evaluate(go);
      await page.waitForTimeout(2500);
      const before = await flags();
      await click("btn-immersive");
      assert.equal(await words(), 0, mode + ": nothing written by default");
      const b = await btn();
      assert.ok(b.shown && b.w >= 44 && b.h >= 44 && !b.overlap && b.inside, mode + " 🏷 " + JSON.stringify(b));
      assert.deepEqual([b.pressed, b.label], ["false", "Hiện tên các thiên thể"], mode);
      await click("btn-immersive-labels");
      // the view ahead of a ship may have no name in it: turn towards the planet marks is not needed where names exist
      assert.ok(await words() > 0, mode + ": names after 🏷");
      assert.deepEqual([(await btn()).pressed, (await btn()).label], ["true", "Ẩn tên các thiên thể"], mode);
      await click("btn-immersive-labels");
      assert.equal(await words(), 0, mode + ": and none after a second tap");
      await click("btn-immersive-show");
      await page.waitForTimeout(700);
      assert.deepEqual(await flags(), before, mode + " the switches are as they were");
    }
    // while hidden 🏷 alone decides: with the ordinary switches off it still brings the names, and they rule again on leaving
    await page.evaluate(() => {
      window.__said = new Set();
      const P = CanvasRenderingContext2D.prototype, f = P.fillText;
      P.fillText = function (s) { window.__said.add(String(s).replace(/[0-9]+([.,][0-9]+)?/g, "#")); return f.apply(this, arguments); };
    });
    const said = async () => { await page.waitForTimeout(900); await page.evaluate(() => window.__said.clear()); await page.waitForTimeout(1200); return page.evaluate(() => [...window.__said]); };
    for (const [mode, go, toggle] of [["dome2d", MODES[0][1], "btn-toggle-labels"], ["orbit3d", MODES[4][1], "btn-toggle-labels"], ["system3d", MODES[5][1], "sys-tgl-labels"]]) {
      await page.evaluate(go);
      await page.waitForTimeout(2500);
      const shown = async () => { await click("btn-immersive"); await click("btn-immersive-labels"); const w = await said(); await click("btn-immersive-labels"); assert.equal(await words(), 0, mode); await click("btn-immersive-show"); await page.waitForTimeout(700); return w; };
      const on = await shown();
      await click(toggle);
      const off = await shown();
      assert.ok(on.length > 0 && on.filter((w) => off.includes(w)).length >= on.length * 0.8, mode + " the switch off changes nothing while hidden: " + JSON.stringify([on, off]));
      if (toggle === "btn-toggle-labels") assert.equal((await flags()).showLabels, false, mode + " the switch is still off");
      await click(toggle);
    }
    // remembered over a reload
    await page.evaluate(() => window.__skyDebug.setMode("dome2d"));
    await click("btn-immersive");
    await click("btn-immersive-labels");
    await page.reload();
    await page.waitForFunction(() => document.readyState === "complete" && window.__skyDebug);
    await page.waitForTimeout(2000);
    assert.equal(await page.evaluate(() => document.getElementById("phone-shell").classList.contains("immersive")), true);
    assert.equal((await btn()).pressed, "true", "the choice survives a reload");
    assert.ok(await words() > 0);
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-158: travelling shows only what could be seen from there", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 412, 900);
    await page.clock.setFixedTime(new Date("2026-12-23T06:00:00Z"));
    await page.evaluate(() => {
      window.__drawn = new Set();
      const P = CanvasRenderingContext2D.prototype, f = P.fillText;
      P.fillText = function (s) { window.__drawn.add(String(s)); return f.apply(this, arguments); };
    });
    const arrive = async (id) => {
      await page.evaluate((id) => window.__skyDebug.startCockpit(id, 1), id);
      await page.waitForFunction(() => window.__skyDebug.ckInfo().phase === "arrived", null, { timeout: 15000 });
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.__drawn.clear());
      await page.waitForTimeout(900);
      return { hits: await skyHits(page), words: await page.evaluate(() => [...window.__drawn]) };
    };
    // no invented blobs beside the star, no companion dots racing over its disc
    for (const id of ["Sirius", "Betelgeuse"]) {
      const at = await arrive(id);
      assert.deepEqual(at.hits.filter((o) => o.kind === "waypoint" || o.kind === "companion"), [], id);
      assert.ok(!at.words.some((t) => /Centauri|Pleiades|Sirius B|Oort|◀/.test(t)), id + " no names of far places: " + JSON.stringify(at.words));
    }
    // their companions are still named on the detail sheet
    await page.evaluate(() => window.__skyDebug.openDetail("Sirius"));
    assert.match(await page.evaluate(() => document.getElementById("det-sat-list").textContent), /Sirius B/);
    await page.evaluate(() => document.getElementById("btn-close-detail").click());
    // at the Earth the Moon is a mark in its true direction, and the other way round, with the distance in km
    for (const [here, there, listed] of [["Earth", "Moon", ["Earth", /Moon/]], ["Moon", "Earth", ["Mars", /Phobos/]]]) {
      const at = await arrive(here);
      assert.deepEqual(at.hits.filter((o) => o.kind === "companion"), [], here);
      await tapPlanet(page, there);
      const c = await card(page);
      assert.match(c ? c.text : "", /\d{3}[.,]\d{3} km/, here + " -> " + there);
      assert.doesNotMatch(c.text, /0,0 AU/);
      await closeCard(page);
      // the moons no longer drawn as dots are still named on the sheet
      await page.evaluate((id) => window.__skyDebug.openDetail(id), listed[0]);
      assert.match(await page.evaluate(() => document.getElementById("det-sat-list").textContent), listed[1]);
      await page.evaluate(() => document.getElementById("btn-close-detail").click());
      await page.waitForTimeout(400);
    }
    // from Pluto the Sun is marked; Mercury, lost in its glare, is not
    const pluto = await arrive("Pluto");
    assert.ok(!pluto.words.some((w) => /[◀▶]| AU/.test(w)), "no distances at the edges: " + JSON.stringify(pluto.words));
    const marks = (await lookRound(page)).flat().map((o) => o.id);
    assert.ok(marks.includes("Sun"), "Sun " + marks);
    assert.ok(!marks.includes("Mercury"), "Mercury " + marks);
    assert.deepEqual(errors, []);
    await page.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-135: the tools panel drags anywhere and stays, its credits live on the Me tab, no label is cut", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  const rect = (page, sel) => page.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel);
  const openTools = async (page) => { await page.evaluate(() => { const p = document.getElementById("sky-tools-popover"); if (p.classList.contains("hidden")) document.getElementById("btn-toggle-tools").click(); }); await page.waitForTimeout(400); };
  const inSky = async (page, sel, msg) => {
    const s = await rect(page, "#sky-stage");
    for (const part of [sel, "#btn-close-tools", "#tools-title"]) {
      const r = await rect(page, part);
      assert.ok(r.w > 0 && r.x >= s.x - 1 && r.y >= s.y - 1 && r.x + r.w <= s.x + s.w + 1 && r.y + r.h <= s.y + s.h + 1, msg + " " + part + " inside the sky " + JSON.stringify({ r, s }));
    }
  };
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) for (const lang of ["vi", "en"]) {
      const { page, errors } = await openSky(browser, srv.url, w, h, lang), size = w + " " + lang;
      await openTools(page);
      // credits are gone from the panel, and no label is cut
      assert.equal(await page.evaluate(() => document.querySelectorAll("#sky-tools-popover :is(#tex-credits,#const-art-credits,#con-data-credits,#voice-credits)").length), 0, size);
      const cut = await page.evaluate(() => [...document.querySelectorAll("#sky-tools-popover button, #sky-tools-popover button span")]
        .filter((e) => e.getBoundingClientRect().width > 0 && (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 || getComputedStyle(e).textOverflow === "ellipsis"))
        .map((e) => e.id + ":" + e.textContent.trim()));
      assert.deepEqual(cut, [], size + " cut labels");
      await inSky(page, "#sky-tools-popover", size + " first open");
      // on/off is said to a screen reader too
      const p0 = await page.getAttribute("#btn-toggle-labels", "aria-pressed");
      await page.click("#btn-toggle-labels");
      assert.notEqual(await page.getAttribute("#btn-toggle-labels", "aria-pressed"), p0, size + " aria-pressed follows");
      await page.click("#btn-toggle-labels");
      // drag with the mouse by the title bar
      const a = await rect(page, "#sky-tools-popover"), t = await rect(page, "#tools-title");
      const look = () => page.evaluate(() => window.__skyDebug.projectedHits().slice(0, 5));
      const v0 = await look();
      await page.mouse.move(t.x + 20, t.y + t.h / 2);
      await page.mouse.down();
      await page.mouse.move(t.x + 20 - 60, t.y + t.h / 2 + 40, { steps: 6 });
      await page.mouse.up();
      const b = await rect(page, "#sky-tools-popover");
      assert.ok(Math.abs(b.x - (a.x - 60)) <= 2 || b.x <= 2, size + " moved left " + a.x + " -> " + b.x);
      assert.ok(b.y !== a.y || a.h > 500, size + " moved down " + a.y + " -> " + b.y);
      for (const o of await look()) { const p = v0.find((x) => x.id === o.id); if (p) assert.ok(Math.hypot(o.x - p.x, o.y - p.y) < 8, size + " the sky did not turn " + o.id); }
      assert.equal(await page.evaluate(() => !!(window.SkyCard && window.SkyCard.isOpen())), false);
      // far outside: still on screen
      await page.mouse.move((await rect(page, "#tools-title")).x + 10, (await rect(page, "#tools-title")).y + 5);
      await page.mouse.down();
      await page.mouse.move(-500, -500, { steps: 4 });
      await page.mouse.up();
      await inSky(page, "#sky-tools-popover", size + " dragged out");
      // arrows move it 16 px
      const k0 = await rect(page, "#sky-tools-popover");
      await page.focus("#sky-tools-popover .pd-handle");
      await page.keyboard.press("ArrowRight");
      assert.ok(Math.abs((await rect(page, "#sky-tools-popover")).x - k0.x - 16) <= 1, size + " arrow key");
      // the place is remembered
      const kept = await rect(page, "#sky-tools-popover");
      await page.reload();
      await page.waitForFunction(() => window.__skyDebug && window.SkyWebGLEngine, null, { timeout: 60000 });
      await page.waitForTimeout(2500);
      await openTools(page);
      const again = await rect(page, "#sky-tools-popover");
      assert.ok(Math.abs(again.x - kept.x) <= 1 && Math.abs(again.y - kept.y) <= 1, size + " remembered " + JSON.stringify({ kept, again }));
      // a smaller window keeps the close button reachable
      await page.setViewportSize({ width: w > 900 ? 1100 : 360, height: 640 });
      await page.waitForTimeout(900);
      await openTools(page);
      await inSky(page, "#sky-tools-popover", size + " smaller window");
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(900);
      // double click on the title bar: back to the default place
      await openTools(page);
      const tt = await rect(page, "#tools-title");
      await page.mouse.dblclick(tt.x + 15, tt.y + tt.h / 2);
      await page.waitForTimeout(300);
      const d = await rect(page, "#sky-tools-popover");
      assert.ok(Math.abs(d.x - a.x) <= 2 && Math.abs(d.y - a.y) <= 2, size + " default again " + JSON.stringify({ a, d }));
      // the close button still works
      await page.click("#btn-close-tools");
      assert.equal(await visible(page, "#sky-tools-popover"), false);
      // the credits: on the Me tab, closed until asked, links that resolve
      await page.click("#app-bottom-nav [data-tab=settings]");
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(() => document.getElementById("pf-sources").open), false, size + " closed");
      await page.click("#pf-sources > summary");
      for (const id of ["tex-credits", "const-art-credits", "con-data-credits", "voice-credits"]) {
        assert.equal(await page.isVisible("#pf-sources #" + id), true, size + " " + id);
        const href = await page.evaluate((id) => document.getElementById(id).parentElement.querySelector("a").href, id);
        assert.equal((await page.request.get(href)).status(), 200, href);
      }
      assert.match(await page.textContent("#pf-sources"), lang === "en" ? /Sources & licences[\s\S]*Constellation art/ : /Nguồn & giấy phép[\s\S]*Hình chòm sao/, size);
      assert.deepEqual(errors, [], size);
      await page.close();
    }
    // a finger drags it too (phone)
    const ctx = await browser.newContext({ viewport: { width: 412, height: 900 }, hasTouch: true, isMobile: true });
    const { page } = await openSky({ newPage: () => ctx.newPage() }, srv.url, 412, 900);
    await openTools(page);
    const a = await rect(page, "#sky-tools-popover"), t = await rect(page, "#tools-title");
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    await touch("touchStart", t.x + 20, t.y + 8);
    for (let i = 1; i <= 6; i++) await touch("touchMove", t.x + 20 - 10 * i, t.y + 8);
    await touch("touchEnd");
    await page.waitForTimeout(300);
    assert.ok((await rect(page, "#sky-tools-popover")).x < a.x - 30, "finger drag");
    await ctx.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-133: one press plays the timeline to the future or the past, pauses, plays from the start and stops at the end", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h, lang] of [[412, 900, "vi"], [1366, 768, "en"]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h, lang), size = w + " " + lang;
      const time = () => page.evaluate(() => window.__skyDebug.timeValues());
      const until = (fn, message) => page.waitForFunction(fn, null, { timeout: 30000 }).catch(() => assert.fail(size + " " + message));
      const sheet = () => visible(page, "#time-machine-bar"), mini = () => visible(page, "#tm-mini");
      const fwd = '#tm-panel-millennia [data-tm="fwd"]', back = '#tm-panel-millennia [data-tm="back"]';
      await page.evaluate(() => document.getElementById("btn-toggle-timemachine").click());
      await page.click("#tm-tier-millennia");
      await page.evaluate(() => window.__skyDebug.setYear(-7974));
      for (const sel of [fwd, back, '#tm-panel-millennia [data-tm="start"]', '#tm-panel-millennia [data-tm="speed"]']) {
        const r = await page.locator(sel).boundingBox();
        assert.ok(r && r.height >= 44 && r.width >= 44, size + " " + sel + " " + JSON.stringify(r));
      }
      // forward from where it stands: the sheet folds into the small bar and the year climbs
      await page.click(fwd);
      assert.equal(await sheet(), false, size + " sheet folded");
      assert.equal(await mini(), true, size + " mini bar");
      await until(() => window.__skyDebug.timeValues().year > -6500, "the year climbs");
      await page.click("#tm-mini-pp");
      assert.equal(await sheet(), true, size + " sheet back");
      assert.equal(await mini(), false);
      const stopped = (await time()).year;
      await page.waitForTimeout(700);
      assert.equal((await time()).year, stopped, size + " stands still when paused");
      assert.equal(await page.inputValue("#tm-year-slider") !== "-7974", true, size + " the slider was written");
      // into the past
      await page.click(back);
      await page.waitForFunction((y) => window.__skyDebug.timeValues().year < y - 300, stopped, { timeout: 30000 });
      // change direction and speed on the small bar; Back pauses and reopens the sheet
      await page.click("#tm-mini-dir");
      await page.click("#tm-mini-speed");
      assert.equal((await page.textContent("#tm-mini-speed")).trim(), "2x", size);
      assert.equal(await page.evaluate(() => window.SkyBack.back()), true);
      assert.equal((await time()).playing, false);
      assert.equal(await sheet(), true, size + " Back reopens the sheet");
      // from the start
      await page.click('#tm-panel-millennia [data-tm="start"]');
      let t = await time();
      assert.ok(t.playing && t.year <= -8000, size + " starts at the beginning " + JSON.stringify(t));
      // the eye button does not stop it
      await page.evaluate(() => document.getElementById("btn-immersive").click());
      const a = (await time()).year;
      await page.waitForFunction((y) => window.__skyDebug.timeValues().year > y + 300, a, { timeout: 30000 });
      await page.evaluate(() => document.getElementById("btn-immersive-show").click());
      await page.click("#tm-mini-pp");
      // runs into the end and stops there by itself
      await page.evaluate(() => window.__skyDebug.setYear(96000));
      await page.click(fwd);
      await until(() => !window.__skyDebug.timeValues().playing, "stops at the end");
      assert.equal((await time()).year, 100000, size);
      assert.equal(await sheet(), true, size + " sheet after the end");
      assert.equal(await page.isDisabled(fwd), true, size + " no further forward");
      assert.equal(await page.isDisabled(back), false);
      // epochs: forward, then another tab pauses it
      await page.click("#tm-tier-cosmic");
      await page.click('#tm-panel-cosmic [data-tm="fwd"]');
      await until(() => window.__skyDebug.timeValues().cosmic > 1e6, "epochs run");
      assert.equal((await time()).year, 0, size + " millennia reset");
      await page.click("#app-bottom-nav [data-tab=settings]");
      assert.equal((await time()).playing, false, size + " leaving the sky pauses");
      await page.click("#app-bottom-nav [data-tab=sky]");
      // the date row goes backwards too
      await page.evaluate(() => { document.getElementById("time-machine-bar").classList.add("hidden"); document.getElementById("btn-toggle-timemachine").click(); });
      await page.click("#tm-tier-realtime");
      const s0 = Number(await page.inputValue("#tm-slider"));
      await page.click("#tm-btn-play-back");
      assert.equal(await page.getAttribute("#tm-btn-play-back", "aria-pressed"), "true", size);
      await page.waitForFunction((s0) => Number(document.getElementById("tm-slider").value) !== s0, s0, { timeout: 30000 });
      assert.ok(Number(await page.inputValue("#tm-slider")) < s0 + 1, size + " goes back");
      await page.click("#tm-btn-play-back");
      assert.equal(await page.getAttribute("#tm-btn-play-back", "aria-pressed"), "false");
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-133b: nothing is cut in the time sheet, years read naturally, the on-dot stays off the words, the small bar drags on a PC", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h, lang] of [[412, 900, "vi"], [412, 900, "en"], [1366, 768, "vi"]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h, lang), size = w + " " + lang;
      const cut = () => page.evaluate(() => {
        const bar = document.getElementById("time-machine-bar"), B = bar.getBoundingClientRect();
        return [...bar.querySelectorAll("button, select, option:checked, p, span")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && e.tagName !== "OPTION" && (r.right > B.right + 1 || r.left < B.left - 1 || (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1));
        }).map((e) => (e.id || e.dataset.tm || e.tagName) + ":" + e.textContent.trim().slice(0, 30));
      });
      const title = async () => { await page.waitForTimeout(500); return (await page.textContent("#tm-display-time")).trim(); };
      await page.evaluate(() => document.getElementById("btn-toggle-timemachine").click());
      assert.deepEqual(await cut(), [], size + " date");
      await page.click("#tm-tier-millennia");
      const year = new Date().getFullYear();
      assert.equal(await title(), lang === "en" ? String(year) : "Năm " + year, size);
      assert.deepEqual(await cut(), [], size + " millennia");
      const boxes = [];
      for (const k of ["start", "back", "fwd", "speed"]) boxes.push(await page.locator(`#tm-panel-millennia [data-tm="${k}"]`).boundingBox());
      assert.ok(boxes.every((b) => Math.abs(b.height - boxes[0].height) < 1 && b.height <= 46), size + " one line each " + JSON.stringify(boxes.map((b) => b.height)));
      await page.evaluate(() => window.__skyDebug.setYear(-4025));
      assert.match(await title(), lang === "en" ? /^\d{4} BC$/ : /^\d{4} TCN$/, size);
      await page.waitForFunction((re) => new RegExp(re).test(document.getElementById("hud-time-mini").textContent), lang === "en" ? "−4,025 yr" : "−4\\.025 năm", { timeout: 15000 });
      await page.click("#tm-tier-cosmic");
      assert.deepEqual(await cut(), [], size + " cosmic");
      assert.doesNotMatch(await title(), /now|Myr|kyr/, size);
      if (w > 900) {
        await page.click('#tm-panel-cosmic [data-tm="fwd"]');
        const a = await page.locator("#tm-mini").boundingBox();
        await page.mouse.move(a.x + 40, a.y + a.height / 2);
        await page.mouse.down();
        await page.mouse.move(a.x + 40 - 150, a.y - 200, { steps: 6 });
        await page.mouse.up();
        const b = await page.locator("#tm-mini").boundingBox();
        assert.ok(a.y - b.y > 150 && a.x - b.x > 100 && Math.abs(a.width - b.width) < 2, size + " the small bar moved " + JSON.stringify({ a, b }));
        await page.click("#tm-mini-close");
      }
      // the tools panel: the dot of an "on" switch is clear of its words
      await page.evaluate(() => { document.getElementById("time-machine-bar").classList.add("hidden"); document.getElementById("btn-toggle-tools").click(); });
      await page.waitForTimeout(400);
      const hit = await page.evaluate(() => [...document.querySelectorAll('#sky-tools-popover [id^="btn-toggle-"][aria-pressed="true"]')].filter((b) => {
        const s = getComputedStyle(b, "::after"), r = b.getBoundingClientRect(), bw = parseFloat(getComputedStyle(b).borderTopWidth) || 0;
        const dot = { top: r.top + bw + parseFloat(s.top), right: r.right - bw - parseFloat(s.right) };
        dot.bottom = dot.top + parseFloat(s.height); dot.left = dot.right - parseFloat(s.width);
        const range = document.createRange(); range.selectNodeContents(b);
        return [...range.getClientRects()].some((t) => t.left < dot.right && dot.left < t.right && t.top + (t.height - 11) / 2 < dot.bottom && dot.top < t.bottom);
      }).map((b) => b.id));
      assert.deepEqual(hit, [], size + " dot on the words");
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-120: every major moon in the 3D planet view has its name and can be tapped", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h), size = w + "x" + h;
      await page.clock.setFixedTime(new Date("2026-12-23T06:00:00Z"));
      const MOONS = { Saturn: ["Mimas", "Enceladus", "Tethys", "Dione", "Rhea", "Titan", "Iapetus"], Uranus: ["Miranda", "Ariel", "Umbriel", "Titania", "Oberon"], Neptune: ["Triton"], Mars: ["Phobos", "Deimos"], Jupiter: ["Io", "Europa", "Ganymede", "Callisto"] };
      for (const [planet, moons] of Object.entries(MOONS)) {
        await page.evaluate((id) => window.__skyDebug.openOrbit(id, 30), planet);
        // all of them drawn, whether or not one is behind its planet just now
        await page.waitForFunction((n) => (window.SkyWebGLEngine.getOrbitMoonScreen(innerWidth, innerHeight) || []).length === n, moons.length, { timeout: 30000 })
          .catch(() => assert.fail(size + " " + planet + " moons drawn"));
        assert.deepEqual(await page.evaluate(() => window.SkyWebGLEngine.getOrbitMoonScreen(innerWidth, innerHeight).map((m) => m.id)), moons, size + " " + planet);
      }
      // named and tappable
      await page.evaluate(() => window.__skyDebug.openOrbit("Saturn", 30));
      await page.waitForTimeout(3500);
      const hits = (await skyHits(page)).filter((o) => o.kind === "moon");
      assert.ok(hits.length >= 3, size + " moons on screen " + JSON.stringify(hits.map((o) => o.id)));
      // the moons keep moving: on a slow machine one can leave its place between the look and the tap, so look again
      let c = null;
      for (let i = 0; i < 4 && !(c && hits.some((o) => o.id === c.title)); i++) {
        const now = (await skyHits(page)).filter((o) => o.kind === "moon");
        const free = await page.evaluate((list) => list.find((o) => document.elementFromPoint(o.x, o.y) === document.getElementById("sky-canvas")), now);
        assert.ok(free, size + " a moon clear of the buttons");
        await page.mouse.click(free.x, free.y);
        await page.waitForTimeout(400);
        c = await card(page);
      }
      assert.ok(c && hits.some((o) => o.id === c.title) && c.inside, size + " card " + JSON.stringify(c));
      assert.match(c.text, /Vệ tinh của Sao Thổ/);
      await closeCard(page);
      // the satellites switch takes them away, ball and name
      await page.evaluate(() => document.getElementById("btn-toggle-satellites").click());
      await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => window.SkyWebGLEngine.getOrbitMoonScreen(innerWidth, innerHeight).length), 0, size);
      assert.equal((await skyHits(page)).filter((o) => o.kind === "moon").length, 0, size);
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-121: flying to Uranus, Neptune, Pluto or the Earth shows that globe, not a star", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 412, 900);
    for (const id of ["Uranus", "Neptune", "Pluto", "Earth", "Mars"]) {
      await page.evaluate((id) => window.__skyDebug.startCockpit(id, 0.96), id);
      await page.waitForFunction((id) => { const h = window.SkyWebGLEngine.debugCockpitHero && window.SkyWebGLEngine.debugCockpitHero(); return h && h.planet === id && !h.stellar; }, id, { timeout: 20000 })
        .catch(async () => assert.fail(id + " " + JSON.stringify(await page.evaluate(() => window.SkyWebGLEngine.debugCockpitHero && window.SkyWebGLEngine.debugCockpitHero()))));
    }
    // the 2K map arrives for those that have one
    for (const id of ["Neptune", "Earth"]) {
      await page.evaluate((id) => window.__skyDebug.startCockpit(id, 0.96), id);
      await page.waitForFunction(() => window.SkyWebGLEngine.debugCockpitHero().hd, null, { timeout: 30000 }).catch(() => assert.fail(id + " 2K map"));
    }
    // the new entries are for the cockpit alone: the dome and the globe draw what they drew
    assert.deepEqual(await page.evaluate(() => window.SkyWebGLEngine.debugCockpitHero().shared.filter((k) => ["Uranus", "Neptune", "Pluto", "Earth"].includes(k))), []);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-122: the globe can be spun slower, faster or held still, on a phone and a PC, and the choice travels with you", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h, lang] of [[412, 900, "vi"], [1366, 768, "vi"], [412, 900, "en"]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h, lang), size = w + " " + lang;
      const spin = () => page.evaluate(() => window.SkyWebGLEngine.debugSpin());
      const text = () => page.evaluate(() => (document.getElementById("spin-ctl") && !document.getElementById("spin-ctl").hidden ? document.getElementById("spin-ctl").textContent : null));
      const press = (k) => page.click(`#spin-ctl [data-spin="${k}"]`);
      const turned = async (scene, ms) => {
        const a = (await spin())[scene]; await page.waitForTimeout(ms);
        const b = (await spin())[scene]; return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
      };
      const clear = () => page.evaluate(() => {
        const c = document.getElementById("spin-ctl"), r = c.getBoundingClientRect(), s = document.getElementById("sky-stage").getBoundingClientRect(), bad = [];
        if (r.left < s.left || r.right > s.right + 1 || r.top < s.top || r.bottom > s.bottom + 1) bad.push("outside");
        for (const b of c.querySelectorAll("button:not([hidden])")) { const q = b.getBoundingClientRect(); if (q.width < 44 || q.height < 44) bad.push("small " + b.textContent); if (!c.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2))) bad.push("covered " + b.textContent); }
        for (const id of ["sys-strip", "sky-zoom-rocker", "orbit-controls", "cockpit-controls", "system-controls"]) {
          const e = document.getElementById(id); if (!e || e.hidden || e.classList.contains("hidden")) continue;
          const q = e.getBoundingClientRect(); if (q.width && q.left < r.right && r.left < q.right && q.top < r.bottom && r.top < q.bottom) bad.push("over " + id);
        }
        return bad;
      });

      // 3D planet view
      await page.evaluate(() => window.__skyDebug.openOrbit("Jupiter"));
      await page.waitForFunction(() => { const c = document.getElementById("spin-ctl"); return c && !c.hidden; }, null, { timeout: 20000 });
      assert.match(await text(), lang === "en" ? /9 h 56 min per turn/ : /9 giờ 56 phút\/vòng/, size);
      await page.waitForTimeout(1500);
      assert.deepEqual(await clear(), [], size + " orbit");
      for (let i = 0; i < 3; i++) await press("faster");
      assert.match(await text(), lang === "en" ? /6 s per turn/ : /6 s\/vòng/, size);
      const sim0 = await page.evaluate(() => window.__skyDebug.getSimMs()), t0 = Date.now();
      assert.ok((await turned("orbit", 700)) > 0.3, size + " fast turns");
      const sim1 = await page.evaluate(() => window.__skyDebug.getSimMs());
      assert.ok(sim1 - sim0 < Date.now() - t0 + 2000, size + " the clock did not jump " + (sim1 - sim0));
      await press("toggle");
      assert.ok((await turned("orbit", 2000)) < 1e-6, size + " held still");
      assert.match(await text(), lang === "en" ? /Standing still/ : /Đứng yên/, size);
      await press("toggle");

      // a galaxy has no spin to set
      await page.evaluate(() => window.__skyDebug.openOrbit("M31"));
      await page.waitForTimeout(800);
      assert.equal(await text(), null, size + " no spin control for a galaxy");

      // the choice travels: another planet, then the cockpit
      await page.evaluate(() => window.__skyDebug.openOrbit("Saturn"));
      await page.waitForTimeout(800);
      assert.match(await text(), lang === "en" ? /10 h 39 min.*6 s per turn/ : /10 giờ 39 phút.*6 s\/vòng/, size);
      await press("slower");
      await page.evaluate(() => window.__skyDebug.startCockpit("Jupiter", 0.96));
      await page.waitForFunction(() => { const c = document.getElementById("spin-ctl"); return c && !c.hidden; }, null, { timeout: 20000 });
      await page.waitForTimeout(1500);
      assert.match(await text(), lang === "en" ? /20 s per turn/ : /20 s\/vòng/, size);
      assert.deepEqual(await clear(), [], size + " cockpit");
      // radians per second on the page's own clock: 2π/20 = 0.314
      const rate = await page.evaluate(async () => {
        const read = () => [window.SkyWebGLEngine.debugSpin().cockpit, performance.now()];
        const frame = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
        await frame(); const [a, t0] = read();
        await new Promise((ok) => setTimeout(ok, 2000));
        await frame(); const [b, t1] = read();
        return ((b - a + 4 * Math.PI) % (2 * Math.PI)) / ((t1 - t0) / 1000);
      });
      assert.ok(rate > 0.25 && rate < 0.38, size + " 20 s per turn " + rate);
      await page.evaluate(() => window.__skyDebug.startCockpit("Jupiter", 0.4));
      await page.waitForTimeout(600);
      assert.equal(await text(), null, size + " not while still far away");

      // the universe map, following a planet
      await page.evaluate(() => window.__skyDebug.openSystem());
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.__skyDebug.sysSelect("Jupiter"));
      await page.waitForTimeout(2500);
      await page.evaluate(() => { const c = document.getElementById("sys-card"); if (c) c.classList.add("hidden"); });
      await page.waitForTimeout(500);
      assert.match(await text(), lang === "en" ? /20 s per turn/ : /20 s\/vòng/, size);
      assert.deepEqual(await clear(), [], size + " system");
      assert.ok((await turned("system", 1000)) > 0.2, size + " follows the choice on the map");
      // back to the real speed from the chip
      await page.click('#spin-ctl .spc-chip');
      await page.waitForTimeout(900);
      assert.match(await text(), lang === "en" ? /Speed/ : /Tốc độ/, size);
      assert.ok((await turned("system", 1000)) < 0.01, size + " real again");
      assert.equal(await page.locator("#spin-ctl .spc-chip").isVisible(), false);
      // the eye button takes the control away with the toolbars
      await page.evaluate(() => document.getElementById("btn-immersive").click());
      await page.waitForTimeout(500);
      assert.equal(await page.locator("#spin-ctl").isVisible(), false, size);
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-123: the measured rings compile in every scene, and a tap on them says whether it is ice or dust", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h, lang] of [[412, 900, "vi"], [1366, 768, "en"]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h, lang), size = w + " " + lang;
      // a file of ours that is missing counts; a bad day of an outside service (weather, ISS orbit) does not
      const own = new URL(srv.url).origin, outside = (m) => /Failed to load resource/.test(m.text()) && m.location().url && !m.location().url.startsWith(own);
      page.on("console", (m) => { const s = m.text(); if ((m.type() === "error" && !outside(m)) || /shader|GL_INVALID|WebGLProgram|feedback loop/i.test(s)) errors.push(s + " " + m.location().url); });
      await page.clock.setFixedTime(new Date("2026-12-23T06:00:00Z"));
      // every scene that draws the rings
      const visit = async (fn, arg) => { await page.evaluate(fn, arg); await page.waitForTimeout(2500); };
      await visit(() => window.__skyDebug.openSystem());
      await visit(() => window.__skyDebug.sysSelect("Saturn"));
      await visit(() => window.__skyDebug.startCockpit("Saturn", 1));
      for (const mode of ["globe3d", "dome2d"]) {
        await visit((m) => window.__skyDebug.setMode(m), mode);
        await visit(() => window.__skyDebug.lockObj("Saturn"));
      }
      await visit(() => window.__skyDebug.openOrbit("Saturn", 5.6));
      await visit(() => window.__skyDebug.setView(-20, -30, 5.6));
      assert.deepEqual(errors, [], size);

      // a point of the screen on a ring zone, clear of the buttons and the moons
      const at = await page.evaluate(() => {
        const cv = document.getElementById("sky-canvas"), r = cv.getBoundingClientRect(), moons = window.SkyHits.list();
        for (let y = 20; y < r.height; y += 3) for (let x = 20; x < r.width; x += 3) {
          const hit = window.SkyWebGLEngine.pickOrbitRing(x, y, r.width, r.height);
          if (!hit || window.SkyRings.zoneAt(hit.km)?.id !== "B") continue;
          if (document.elementFromPoint(r.left + x, r.top + y) !== cv) continue;
          if (moons.some((m) => Math.hypot(m.x - x, m.y - y) < 60)) continue;
          return { x: r.left + x, y: r.top + y, km: hit.km };
        }
        return null;
      });
      assert.ok(at && at.km >= 92000 && at.km < 117580, size + " a point on the B ring " + JSON.stringify(at));
      await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(500);
      const c = await card(page);
      assert.ok(c && c.inside, size + " card " + JSON.stringify(c));
      assert.equal(c.title, lang === "en" ? "B ring" : "Vành B");
      assert.match(c.text, lang === "en" ? /\d{2,3},\d{3} km.*3\.21.*water ice/ : /\d{2,3}\.\d{3} km.*3,21.*băng nước/, size);
      const link = await page.evaluate(() => { const a = document.querySelector("#sky-hit-card a"); return a && { href: a.href, h: a.getBoundingClientRect().height, rel: a.rel }; });
      assert.ok(link && link.href.startsWith("https://pds-rings.seti.org/") && link.h >= 44 && link.rel === "noopener", size + " " + JSON.stringify(link));
      if (process.env.SKY_SHOTS) await page.screenshot({ path: process.env.SKY_SHOTS + "/after-ring-card-" + w + ".png" });

      // the globe in front of the ring wins: the middle of the planet opens nothing and closes the card
      await closeCard(page);
      const mid = await page.evaluate(() => { const r = document.getElementById("sky-canvas").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hit: window.SkyWebGLEngine.pickOrbitRing(r.width / 2, r.height / 2, r.width, r.height) }; });
      assert.equal(mid.hit, null, size + " nothing of the ring in the middle of the globe");
      await page.mouse.click(mid.x, mid.y);
      await page.waitForTimeout(400);
      assert.equal(await card(page), null, size);
      // another planet has no rings to tap
      await visit(() => window.__skyDebug.openOrbit("Mars", 5.6));
      assert.equal(await page.evaluate(() => window.SkyWebGLEngine.pickOrbitRing(100, 100, 400, 400)), null, size);
      assert.match(await page.evaluate(() => document.getElementById("ring-credits").textContent), /Cassini UVIS, NASA PDS.*2010/, size);
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-136: every object with cards has \"Thử với {name}\" on its sheet and on the equations page; sparse data makes no numbers up; the card buttons work", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h), size = w + "x" + h;
      const tap = (sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);
      const cards = () => page.evaluate(() => [...document.querySelectorAll("#whatif-body .wi-card")].map((c) => c.dataset.card));
      // every visible control is big enough to touch, nothing sticks out sideways, no two cards overlap
      const layout = async (where) => {
        const bad = await page.evaluate(() => {
          const out = [], vis = (e) => e.getClientRects().length > 0;
          for (const e of document.querySelectorAll("#whatif-modal button, #whatif-modal input")) if (vis(e)) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) out.push("small " + e.className + " " + e.textContent); }
          const b = document.getElementById("whatif-body");
          if (b.scrollWidth > b.clientWidth + 1) out.push("wider than the screen");
          const boxes = [...b.querySelectorAll(".wi-card")].map((c) => c.getBoundingClientRect());
          boxes.forEach((a, i) => boxes.slice(i + 1).forEach((c) => { if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) out.push("cards overlap"); }));
          return out;
        });
        assert.deepEqual(bad, [], size + " " + where);
      };
      for (const [id, name, expect] of [["Jupiter", "Thử với Sao Mộc", "weight"], ["Sirius", "Thử với Sao Thiên Lang", "colour"], ["SgrA", "Thử với Hố đen Sagittarius A*", "shadow"]]) {
        await page.evaluate((id) => window.__skyDebug.openDetail(id), id);
        await page.waitForTimeout(400);
        const b = await page.evaluate(() => { const e = document.getElementById("det-btn-whatif"); return { text: e.textContent, h: e.getBoundingClientRect().height }; });
        assert.equal(b.text, "🧪 " + name, size);
        assert.ok(b.h >= 44, size + " " + id + " entry height " + b.h);
        await tap("#det-btn-whatif");
        await page.waitForTimeout(200);
        assert.equal(await page.textContent("#whatif-title"), name, size);
        assert.equal((await cards())[0], expect, size + " " + id);
        await layout(id);
        // "Vì sao?" shows the formula, the numbers, the source and the limits
        await tap("#whatif-body .wi-card .wi-foot .wi-btn");
        assert.equal(await page.locator("#whatif-body .wi-why").first().isVisible(), true, size);
        assert.equal(await page.locator("#whatif-body .wi-why").first().locator("dd").count(), 4);
        // a slider changes what the card says
        if (await page.locator("#whatif-body .wi-range").count()) {
          const said = () => page.evaluate(() => document.querySelector("#whatif-body .wi-range").closest(".wi-card").querySelector(".wi-say").textContent);
          const before = await said();
          await page.evaluate(() => { const r = document.querySelector("#whatif-body .wi-range"); r.value = r.max; r.dispatchEvent(new Event("input")); });
          assert.notEqual(await said(), before, size + " " + id + " slider");
        }
        await page.keyboard.press("Escape");
        assert.equal(await page.isVisible("#whatif-modal"), false, size + " Escape closes the cards");
        assert.equal(await page.isVisible("#detail-sheet"), true, size + " and leaves the sheet under it");
        // the equations are still there, and offer the same page
        await tap("#det-btn-equations");
        await page.waitForTimeout(200);
        assert.ok(await page.locator("#eq-modal-body > *").count() > 0, size + " equations");
        assert.equal(await page.textContent("#eq-btn-whatif"), "🧪 " + name, size);
        await tap("#eq-btn-whatif");
        assert.equal(await page.isVisible("#whatif-modal"), true, size);
        await tap("#whatif-close");
        await tap("#btn-close-eq-modal");
        await tap("#btn-close-detail");
      }
      // sparse data: nothing but a name gives no button; a distance alone gives only what a distance can tell
      const sparse = await page.evaluate(() => {
        const b = document.getElementById("det-btn-whatif");
        window.SkyWhatIfSheet.entry(b, { id: "e2e-bare", type: "star", vi: "Sao thử", en: "Test star" });
        const hidden = b.hidden && b.parentElement.hidden;
        window.SkyWhatIfSheet.open({ id: "e2e-far", type: "star", vi: "Sao thử", en: "Test star", dist: "100 ly" });
        return hidden;
      });
      assert.equal(sparse, true, size + " no button without data");
      assert.deepEqual(await cards(), ["light", "travel", "ship"], size + " only what the distance says");
      assert.doesNotMatch(await page.textContent("#whatif-body"), /NaN|undefined|độ C|R☉|M☉/, size);
      await tap("#whatif-close");
      // a constellation flies in: the Earth's view first, then from the side
      await page.evaluate(() => window.__skyDebug.openDetail("Cyg"));
      await page.waitForTimeout(400);
      await tap("#det-btn-whatif");
      await layout("Cyg");
      await tap("#whatif-body .wi-go");
      await page.waitForFunction(() => document.querySelector("#whatif-body .wi-3d")?.dataset.angle === "90", null, { timeout: 30000 });
      assert.match(await page.textContent("#whatif-body .wi-say"), /bên hông/, size);
      assert.ok(await page.locator("#whatif-body .wi-list li").count() >= 3, size);
      await layout("Cyg 3D");
      await tap("#whatif-body .wi-fly > .wi-btn");
      assert.deepEqual(await cards(), ["depth", "nearfar"], size + " back to the cards");
      // English, with the page open
      await tap("#lang-pill-en");
      await page.waitForTimeout(400);
      assert.equal(await page.textContent("#whatif-title"), "Try it with Cygnus", size);
      await tap("#whatif-close");
      await page.evaluate(() => window.__skyDebug.openDetail("Jupiter"));
      await page.waitForTimeout(400);
      assert.equal(await page.textContent("#det-btn-whatif"), "🧪 Try it with Jupiter", size);
      await tap("#det-btn-whatif");
      await layout("Jupiter EN");
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* what the history of the universe is saying and playing right now */
const cosNow = (page) => page.evaluate(() => { const s = window.__skyDebug.v31().state; return Object.assign({ playing: s.cos.playing, u: s.cos.u }, s.cosMedia.state()); });
async function openHistory(page) {
  await page.evaluate(() => { window.SkyLicense.can = () => true; window.__skyDebug.openSystem({}); });
  await page.waitForTimeout(800);
  await page.click("#cos-open", { timeout: 120000 });
  await page.waitForTimeout(600);
}

test("SKY-137: the history of the universe has sound and narration switches that are remembered, follow the epoch, and fall silent with it", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h), size = w + "x" + h;
      const tap = (id) => page.evaluate((id) => document.getElementById(id).click(), id);
      const seek = (id) => page.evaluate((id) => { const C = window.SkyCosmos, sl = document.getElementById("cos-u"); sl.value = String(C.uOfT(C.EPOCHS.find((e) => e.id === id).t) + 0.6); sl.dispatchEvent(new Event("input")); }, id);
      const until = (f, arg) => page.waitForFunction(f, arg, { timeout: 30000 });
      assert.equal(await page.evaluate(() => window.__skyDebug.v31().state.cosMedia || null), null, size + " no audio before the screen is opened");
      await openHistory(page);
      let s = await cosNow(page);
      assert.deepEqual([s.playing, s.key, s.lang, s.sound, s.context], [true, "cosmos:planck", "vi", true, "running"], size + " " + JSON.stringify(s));
      // every control of the panel: big enough, inside the screen, none on top of another
      const bad = await page.evaluate(() => {
        const out = [], list = [...document.querySelectorAll("#cos-modal button, #cos-modal input")].filter((e) => e.getClientRects().length);
        const boxes = list.map((e) => [e.id, e.getBoundingClientRect()]);
        for (const [id, r] of boxes) {
          if (id !== "cos-u" && (r.height < 43.5 || r.width < 43.5)) out.push("small " + id);
          if (r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5) out.push("off screen " + id);
        }
        boxes.forEach(([a, x], i) => boxes.slice(i + 1).forEach(([b, y]) => { if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) out.push(a + " over " + b); }));
        for (const [id] of boxes) { const e = document.getElementById(id); if (e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 1) out.push("cut " + id); }
        const stage = document.getElementById("cos-stage").getBoundingClientRect(), tag = document.getElementById("cos-illus").getBoundingClientRect();
        if (stage.height < 200) out.push("no room for the picture " + stage.height);
        if (tag.left < stage.left || tag.right > stage.right || tag.top < stage.top) out.push("label outside the picture");
        return out;
      });
      assert.deepEqual(bad, [], size);
      assert.equal(await page.textContent("#cos-illus"), "Hình minh họa, không theo tỷ lệ");
      // pause holds the sentence, play takes it up again
      await tap("cos-play");
      s = await cosNow(page);
      assert.deepEqual([s.playing, s.voice, s.sound], [false, "paused", false], size);
      await tap("cos-play");
      s = await cosNow(page);
      assert.ok(s.playing && s.voice !== "paused" && s.voice !== "idle" && s.sound, size + " " + JSON.stringify(s));
      // previous, next and the slider are read too
      await tap("cos-next");
      await until(() => window.__skyDebug.v31().state.cosMedia.state().key === "cosmos:inflation");
      await seek("cmb");
      await until(() => window.__skyDebug.v31().state.cosMedia.state().key === "cosmos:cmb");
      assert.match((await cosNow(page)).sentences[0], /tám mươi nghìn năm/, size);
      assert.match(await page.textContent("#cos-ep-desc"), /3000 K/, size + " the description stays as the subtitle");
      // the two switches are separate and say so
      await tap("cos-voice");
      s = await cosNow(page);
      assert.deepEqual([s.voice, s.prefs.voice, s.prefs.sound, await page.getAttribute("#cos-voice", "aria-pressed")], ["idle", false, true, "false"], size);
      await tap("cos-voice");
      await until(() => window.__skyDebug.v31().state.cosMedia.state().voice !== "idle");
      await tap("cos-sound");
      s = await cosNow(page);
      assert.deepEqual([s.sound, s.prefs.sound, s.prefs.voice, await page.getAttribute("#cos-sound", "aria-pressed")], [false, false, true, "false"], size);
      // language: goes on in the new one
      if (!(await cosNow(page)).playing) await tap("cos-play");
      await tap("lang-pill-en");
      await until(() => { const m = window.__skyDebug.v31().state.cosMedia.state(); return m.lang === "en" && m.voice !== "idle"; });
      assert.equal(await page.textContent("#cos-voice"), "🗣️ Narration", size);
      // another voice of the app starts: the history stops
      await page.evaluate(() => document.querySelector("[data-guide]").click());
      s = await cosNow(page);
      assert.deepEqual([s.playing, s.voice, s.sound], [false, "idle", false], size + " guide");
      // hidden page
      await tap("cos-sound");
      await tap("cos-play");
      await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
      s = await cosNow(page);
      assert.deepEqual([s.playing, s.voice, s.sound], [false, "idle", false], size + " hidden");
      await page.evaluate(() => { delete document.hidden; });
      // close
      await tap("cos-play");
      await tap("cos-voice");
      await tap("cos-close");
      await page.waitForTimeout(400);
      s = await cosNow(page);
      assert.deepEqual([s.voice, s.sound, s.context], ["idle", false, "suspended"], size + " closed");
      // remembered after a reload
      await page.reload();
      await page.waitForFunction(() => window.__skyDebug);
      await page.waitForTimeout(1200);
      await openHistory(page);
      assert.equal(await page.getAttribute("#cos-voice", "aria-pressed"), "false", size);
      assert.equal(await page.getAttribute("#cos-sound", "aria-pressed"), "true", size);
      assert.equal((await cosNow(page)).voice, "idle", size);
      await tap("cos-close");
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-137: blocked or missing recorded clips leave no errors", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const how of ["blocked", "missing"]) {
      const page = await browser.newPage({ viewport: { width: 412, height: 900 } });
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      // Chromium itself reports a failed request; anything else in the console is ours
      page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
      await page.addInitScript((how) => {
        localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false }));
        if (how === "blocked") HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
      }, how);
      await page.route("**/*.mp3", (r) => r.abort());
      await page.goto(srv.url);
      await page.waitForFunction(() => window.__skyDebug && window.SkyCosmosMedia);
      await page.waitForTimeout(1200);
      await openHistory(page);
      await page.waitForTimeout(3000);
      const s = await cosNow(page);
      // blocked: it waits for a tap; missing: it goes on with the device's voice or the text alone
      if (how === "blocked") assert.equal(s.voice, "paused");
      else assert.ok(["playing", "captions", "loading"].includes(s.voice), how + " " + s.voice);
      assert.equal(await page.isVisible("#cos-ep-desc"), true);
      await page.evaluate(() => document.getElementById("cos-close").click());
      assert.deepEqual(errors, [], how);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* ---------- SKY-127..132: the real deep-sky photographs in the app ---------- */
async function openDso(browser, url, { w = 412, h = 900, time, block, lang = "vi" } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, locale: lang === "en" ? "en-US" : "vi-VN", serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // a blocked request is logged by the browser itself; anything the app writes as an error still counts
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  if (time) await page.clock.setFixedTime(new Date(time));
  await page.addInitScript((api) => { window.SKYWARD_API_BASE = api; try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false })); } catch (e) {} }, API);
  await page.route(API + "/api/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, active: false, authenticated: false, tier: "explorer", methods: [] }) }));
  if (block) await page.route(block, (route) => route.abort());
  await page.goto(url);
  await page.waitForFunction(() => document.readyState === "complete" && window.__skyDebug && window.__skyDebug.catalogReady().dso, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  return { page, errors };
}
const dsoShown = async (page, slot, id) => {
  await page.waitForFunction(([slot, id]) => { const d = window.__skyDebug.dsoPhoto(); return !!d && d.slot === slot && d.id === id && !!d.level; }, [slot, id], { timeout: 60000 });
  return page.evaluate(() => window.__skyDebug.dsoPhoto());
};
// SKY-156: no honesty label and no credit line on the sky; the only words there are the button's own.
const skyIsClean = async (page, where) => {
  const s = await page.evaluate(() => {
    const info = document.getElementById("dso-info"), b = document.getElementById("dso-earthview");
    return { extra: document.querySelectorAll("#dso-label, a.dso-credit").length, text: info.innerText.trim(), button: b.hidden ? "" : b.innerText.trim() };
  });
  assert.equal(s.extra, 0, where + " has no label or credit on the sky");
  assert.equal(s.text, s.button, where + " shows only the button");
};

test("SKY-127: Du hành and Soi 3D show the real photograph with no text on the sky, turned far it is labelled illustration for tests", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openDso(browser, srv.url);
    for (const id of ["M82", "M87", "M104", "LMC", "M31", "M42"]) {
      await page.evaluate((id) => window.__skyDebug.startCockpit(id, 1), id);
      const d = await dsoShown(page, "ck", id);
      assert.equal(d.src, "photo", id + " in Du hành");
      await skyIsClean(page, id + " in Du hành");
      assert.match(d.label, /Ảnh thật/, id + " label");
    }
    for (const id of ["M82", "M87", "M104", "M31", "M42"]) {
      await page.evaluate((id) => window.__skyDebug.openOrbit(id), id);
      const d = await dsoShown(page, "orb", id);
      assert.equal(d.src, "photo", id + " in Soi 3D");
      await skyIsClean(page, id + " in Soi 3D");
    }
    await page.evaluate(() => window.__skyDebug.openOrbit("M82"));
    await dsoShown(page, "orb", "M82");
    await page.evaluate(() => document.getElementById("btn-immersive").click());
    await page.waitForTimeout(600);
    const hidden = () => page.evaluate(() => document.getElementById("dso-info").getClientRects().length);
    assert.equal(await hidden(), 0, "nothing of the overlay with the toolbars hidden");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#dso-label, a.dso-credit").length), 0);
    await page.evaluate(() => window.__skyDebug.setView(0, 70));
    await page.waitForFunction(() => /dựng/i.test((window.__skyDebug.dsoPhoto() || {}).label || ""), null, { timeout: 15000, polling: "raf" });
    await page.waitForFunction(() => { const d = window.__skyDebug.dsoPhoto(); return d.theta <= d.maxAngle + 1; }, null, { timeout: 20000 });
    assert.equal(await hidden(), 0, "nothing of the overlay, turned far with the toolbars hidden");
    // with the toolbars back and the object still turned, the button is the only thing there
    await page.evaluate(() => document.getElementById("btn-immersive-show").click());
    await page.waitForFunction(() => document.getElementById("dso-info").getClientRects().length > 0, null, { timeout: 15000 });
    await page.evaluate(() => window.__skyDebug.setView(0, 70));
    await page.waitForFunction(() => !document.getElementById("dso-earthview").hidden, null, { timeout: 15000, polling: "raf" });
    await skyIsClean(page, "M82 turned far");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-127: with the pictures blocked the object is drawn from its type, and switching objects does not pile up textures", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    {
      const { page, errors } = await openDso(browser, srv.url, { block: /\/assets\/dso\/.*\.(webp|bin)$/ });
      await page.evaluate(() => window.__skyDebug.startCockpit("M82", 1));
      await page.waitForFunction(() => { const d = window.__skyDebug.dsoPhoto(); return !!d && d.failed; }, null, { timeout: 60000 });
      await page.waitForTimeout(800);
      const d = await page.evaluate(() => window.__skyDebug.dsoPhoto());
      assert.match(d.label, /minh hoạ/i);
      assert.doesNotMatch(d.label, /Ảnh thật/);
      const arms = await page.evaluate(() => window.DsoMorph.classify(window.SkyDsoApp.describe({ id: "M82", type: "galaxy" })).arms);
      assert.equal(arms, 0, "M82 has no spiral arms");
      assert.deepEqual(errors, []);
      await page.close();
    }
    const { page, errors } = await openDso(browser, srv.url);
    const ids = ["M82", "M87", "M104", "M31", "M42", "M51", "M81", "M101"];
    const visit = async (id) => { await page.evaluate((id) => window.__skyDebug.openOrbit(id), id); await dsoShown(page, "orb", id); await page.waitForTimeout(700); return page.evaluate(() => window.__skyDebug.glMemory()); };
    const first = [];
    for (const id of ids) first.push(await visit(id));
    const again = [];
    for (const id of ids) again.push(await visit(id));
    const most = (list, k) => Math.max(...list.map((m) => m[k]));
    assert.ok(most(again, "textures") <= most(first, "textures") + 2, "textures " + first.map((m) => m.textures) + " then " + again.map((m) => m.textures));
    assert.ok(most(again, "geometries") <= most(first, "geometries") + 6, "geometries " + first.map((m) => m.geometries) + " then " + again.map((m) => m.geometries));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

/* turns the 2D view to an object and waits for the slew to end (touching the zoom first would cancel it) */
const faceDso = async (page, mode, id) => {
  await page.evaluate(([mode, id]) => { const D = window.__skyDebug; D.setMode(mode); D.skyView({ xray: true, atmosphere: false }); D.lockObj(id); }, [mode, id]);
  await page.waitForFunction((id) => { const it = window.SkyDsoPhotos.get(id), p = window.__skyDebug.skyProject(it.ra, it.dec); return !!p && p.front && Math.hypot(p.x - p.cw / 2, p.y - p.ch / 2) < 30; }, id, { timeout: 90000 });
};

test("SKY-129: the dome and the globe lay the photograph at its true angle and size", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openDso(browser, srv.url, { w: 1366, h: 768 });
    await page.evaluate(() => {
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (img, ...rest) {
        if (img && /\/dso\/M31-/.test(img.src || "")) { const m = this.getTransform(); window.__m31 = { a: m.a, b: m.b, c: m.c, d: m.d, w: img.width, h: img.height }; }
        return draw.call(this, img, ...rest);
      };
    });
    for (const mode of ["dome2d", "globe3d"]) {
      await faceDso(page, mode, "M31");
      await page.evaluate((mode) => window.__skyDebug.skyView(mode === "dome2d" ? { fov: 20 } : { globeZoom: 3.6 }), mode);
      await page.evaluate(() => { window.__m31 = null; });
      await page.waitForFunction(() => window.__m31 && window.__skyDebug.dsoPictures().hits.some((h) => h.id === "M31"), null, { timeout: 30000 });
      await page.waitForTimeout(800);
      const r = await page.evaluate(() => {
        const it = window.SkyDsoPhotos.get("M31"), D = window.__skyDebug, m = window.__m31, RAD = Math.PI / 180;
        const pa = 35 * RAD, step = 0.5;
        const p0 = D.skyProject(it.ra, it.dec), p1 = D.skyProject(it.ra + (step * Math.sin(pa)) / Math.cos(it.dec * RAD), it.dec + step * Math.cos(pa));
        // in the picture north is up and east is left
        const u = -Math.sin(pa), v = -Math.cos(pa);
        const drawn = Math.atan2(m.b * u + m.d * v, m.a * u + m.c * v), sky = Math.atan2(p1.y - p0.y, p1.x - p0.x);
        let diff = Math.abs(drawn - sky) / RAD; if (diff > 180) diff = 360 - diff;
        const dpr = window.__m31.dpr || 1;
        const pn = D.skyProject(it.ra, it.dec + step);
        const perArcmin = Math.hypot(pn.x - p0.x, pn.y - p0.y) / (step * 60);
        const drawnHeight = Math.hypot(m.c, m.d) * m.h;
        const canvas = document.querySelector("#sky-canvas");
        const scale = canvas ? canvas.width / canvas.clientWidth : dpr;
        return { diff, size: drawnHeight / scale / (it.fh * perArcmin), mirrored: m.a * m.d - m.b * m.c < 0 };
      });
      assert.ok(r.diff <= 2, mode + " position angle off by " + r.diff.toFixed(2));
      assert.ok(Math.abs(r.size - 1) <= 0.04, mode + " size ratio " + r.size.toFixed(3));
      assert.equal(r.mirrored, false, mode + " not mirrored");
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-129: a tap on a photograph opens its object, and a planet in front of it wins", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    // Mars stands inside the Beehive (M44) on this day
    const { page, errors } = await openDso(browser, srv.url, { w: 1366, h: 768, time: "2026-10-11T12:00:00Z" });
    await faceDso(page, "dome2d", "M44");
    await page.evaluate(() => window.__skyDebug.skyView({ fov: 20 }));
    await page.waitForFunction(() => window.__skyDebug.dsoPictures().hits.some((h) => h.id === "M44"), null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const at = await page.evaluate(() => {
      const D = window.__skyDebug, mars = D.projectedHits().find((h) => /^mars$/i.test(h.id));
      const pic = D.dsoPictures().hits.find((h) => h.id === "M44"), r = document.querySelector("#sky-canvas").getBoundingClientRect();
      return { mars, inside: mars ? Math.hypot(mars.x - pic.x - r.left, mars.y - pic.y - r.top) <= pic.r : false };
    });
    assert.ok(at.mars && at.inside, "Mars is inside the picture");
    const title = () => page.evaluate(() => { const s = document.getElementById("detail-sheet"); return s.classList.contains("hidden") ? "" : document.getElementById("det-title").textContent; });
    await page.mouse.click(at.mars.x, at.mars.y);
    await page.waitForTimeout(600);
    assert.match(await title(), /Hỏa|Mars/);
    await page.evaluate(() => document.getElementById("btn-close-detail").click());
    await page.waitForTimeout(600);
    // far from the centre of a big picture, where no symbol is in reach, the picture itself takes the tap
    await faceDso(page, "dome2d", "LMC");
    await page.waitForFunction(() => window.__skyDebug.dsoPictures().hits.some((h) => h.id === "LMC" && h.r > 50), null, { timeout: 30000 });
    await page.waitForTimeout(800);
    const free = await page.evaluate(() => {
      const D = window.__skyDebug, all = D.projectedHits(), canvas = document.querySelector("#sky-canvas"), r = canvas.getBoundingClientRect();
      const pic = D.dsoPictures().hits.find((h) => h.id === "LMC");
      for (let a = 0; a < 360; a += 10) {
        const p = { x: pic.x + r.left + Math.cos(a * Math.PI / 180) * pic.r * 0.75, y: pic.y + r.top + Math.sin(a * Math.PI / 180) * pic.r * 0.75 };
        if (document.elementFromPoint(p.x, p.y) === canvas && all.every((h) => Math.hypot(h.x - p.x, h.y - p.y) > 30)) return p;
      }
      return null;
    });
    assert.ok(free, "a free spot on the picture");
    await page.mouse.click(free.x, free.y);
    await page.waitForTimeout(600);
    const tapped = await card(page);
    assert.match(tapped && tapped.title, /LMC|Magellan/);
    assert.match(tapped.text, /Thiên hà/);
    assert.deepEqual(tapped.acts.map((x) => x.id), ["orbit", "fly"]);
    assert.ok(tapped.inside && tapped.acts.every((x) => x.h >= 44), "card on screen, buttons big enough");
    await page.click('#sky-hit-card [data-act="orbit"]');
    await page.waitForFunction(() => { const d = window.__skyDebug.dsoPhoto(); return !!d && d.slot === "orb" && d.id === "LMC"; }, null, { timeout: 60000 });
    // no usable sky picture: the shape of its class; a photograph on the sky: none
    const shapes = await page.evaluate(async () => {
      const A = window.SkyDsoApp, coal = { id: "C99", type: "nebula", sub: "dn", majAx: 420 };
      A.skyDraw(null, null);
      const none = A.sprite(coal, 200, false);
      A.skyDraw(null, null);
      return { coal: !!none, small: !!A.sprite(coal, 8, false), photographed: !!A.sprite({ id: "M31", type: "galaxy" }, 200, false) };
    });
    assert.deepEqual(shapes, { coal: true, small: false, photographed: false });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-131: the Nebula gallery filters, opens the object with its photo and credit, and Back closes each layer", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const { page, errors } = await openDso(browser, srv.url, { w, h });
      const open = async () => {
        await page.click("#btn-chip-more");
        await page.click("#btn-chip-nebulae");
        await page.waitForSelector("#dso-gallery .dso-tile");
      };
      await open();
      const n = await page.evaluate(() => ({ tiles: document.querySelectorAll(".dso-tile").length, items: window.SkyDsoPhotos.items.length }));
      assert.equal(n.tiles, n.items, "every picture has an object");
      const layout = await page.evaluate(() => ({
        columns: getComputedStyle(document.querySelector(".dso-grid")).gridTemplateColumns.split(" ").length,
        small: [...document.querySelectorAll("#dso-gallery button")].filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44).length,
        lazy: [...document.querySelectorAll(".dso-tile img")].every((i) => i.loading === "lazy"),
      }));
      assert.ok(w < 640 ? layout.columns === 2 : layout.columns <= 5, "columns " + layout.columns);
      assert.equal(layout.small, 0);
      assert.ok(layout.lazy);
      await page.click('#dso-gallery [data-filter="pn"]');
      const pn = await page.evaluate(() => [...document.querySelectorAll(".dso-tile")].map((t) => t.dataset.id));
      assert.ok(pn.includes("M57") && pn.includes("M27") && !pn.includes("M31") && !pn.includes("M42") && pn.length < n.tiles, pn.join());
      await page.click('#dso-gallery [data-filter="snr"]');
      assert.ok(await page.evaluate(() => !!document.querySelector('.dso-tile[data-id="M1"]')));
      await page.goBack();
      await page.waitForFunction(() => !document.getElementById("dso-gallery"));
      await open();
      await page.click('#dso-gallery [data-filter="all"]');
      await page.click('.dso-tile[data-id="M57"]');
      await page.waitForFunction(() => { const i = document.querySelector("#det-photo img"); return !!i && i.complete && i.naturalWidth > 0; });
      const block = await page.evaluate(() => ({ text: document.querySelector("#det-photo .dso-credits").textContent, licence: [...document.querySelectorAll("#det-photo a")].map((a) => a.href) }));
      assert.match(block.text, /NASA/);
      assert.ok(block.licence.length >= 2);
      await page.click("#det-photo .dso-frame");
      await page.waitForSelector("#dso-view img");
      await page.goBack();
      await page.waitForFunction(() => !document.getElementById("dso-view"));
      assert.ok(await page.evaluate(() => !document.getElementById("detail-sheet").classList.contains("hidden")), "Back left the sheet open");
      await page.click("#det-photo .dso-frame");
      await page.click("#dso-view .dso-close");
      await page.waitForFunction(() => !document.getElementById("dso-view"));
      assert.equal(await page.evaluate(() => document.querySelectorAll("#dso-sources li").length), n.items, "every picture is listed with its source");
      // SKY-156: the credits are no longer on the sky, so the list and the sheet must carry the licence links
      const cc = await page.evaluate(() => {
        const rows = [...document.querySelectorAll("#dso-sources li")].filter((li) => /CC BY/.test(li.textContent));
        return { rows: rows.length, bare: rows.filter((li) => !li.querySelector('a[href*="creativecommons.org"]')).length };
      });
      assert.ok(cc.rows > 0, "there are CC BY pictures");
      assert.equal(cc.bare, 0, "every CC BY picture links its licence");
      await page.click("#btn-close-detail");
      await open();
      await page.click('.dso-tile[data-id="M82"]');
      await page.waitForFunction(() => (document.querySelector("#det-photo .dso-credit-text") || {}).textContent?.includes(window.SkyDsoPhotos.get("M82").credit));
      const licence = await page.evaluate(() => [...document.querySelectorAll("#det-photo .dso-links a")].find((a) => /^Giấy phép: /.test(a.textContent))?.href || "");
      assert.match(licence, /^https:\/\/(www\.nasa\.gov|creativecommons\.org)\//, "M82's sheet links its licence");
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* ---- SKY-141 to SKY-149: trust and sharing. A clean browser context per case, with a fixed clock where the sky matters. ---- */
const EVENING = Date.parse("2026-01-01T13:00:00Z");   // 20:00 in Ho Chi Minh City
async function openTrust(browser, { width = 390, height = 844, lang = "vi", fixed = EVENING, firstRun = true, url = APP, session = null, init = null, contextOptions = {} } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, locale: lang === "en" ? "en-US" : "vi-VN", ...contextOptions });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  if (fixed != null) await page.clock.setFixedTime(fixed);
  await page.addInitScript(({ api, firstRun }) => {
    window.SKYWARD_API_BASE = api;
    try { localStorage.setItem("skw_news_init_v1", "1"); if (!firstRun) localStorage.setItem("skw_firstrun_v1", "1"); } catch (e) { /* no storage */ }
  }, { api: API, firstRun });
  if (init) await page.addInitScript(init);
  await page.route(`${API}/api/**`, (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(session || { ok: true, active: false, authenticated: false, owner: false, tier: "explorer", user: null, googleAuthReady: true, loginReady: true, methods: [] }) }));
  await page.goto(url);
  await page.waitForFunction(() => window.__skyDebug, null, { timeout: 20000 });
  return { context, page, errors };
}

test("SKY-089: importing a backup asks before replacing relatives, and says how many were skipped", { skip, timeout: 180000 }, async () => {
  const browser = await chromium.launch();
  const person = (id, over) => ({ id, name: "Người " + id, relation: "mother", dob: "1960-02-03", birthTime: "", birthSouth: false, hourChi: 4, gender: "female", occupationGroup: "", occupationDetail: "", ...over });
  const mine = JSON.stringify({ activeId: "p_mine", people: [person("p_mine")] });
  const file = { name: "b.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "skywardx", v: 1, data: { SKYWARD_PEOPLE_V1: JSON.stringify([person("p_new"), person("p_bad", { dob: "x" })]) } })) };
  try {
    for (const [lang, accept, ids, said] of [
      ["vi", false, ["p_mine"], /Đã khôi phục 0 mục\. Đang tải lại/],
      ["en", true, ["p_new"], /Restored 1 settings\. Skipped 1 relative\(s\) with invalid data\. Reloading/],
    ]) {
      const { context, page, errors } = await openTrust(browser, { lang, firstRun: false });
      await page.evaluate((v) => localStorage.setItem("SKYWARD_PEOPLE_V1", v), mine);
      const asked = [];
      page.on("dialog", (d) => { asked.push(d.message()); if (accept) d.accept(); else d.dismiss(); });
      await page.setInputFiles("#comfort-import-file", file);
      await page.waitForFunction((re) => new RegExp(re).test(document.body.textContent), said.source, { timeout: 8000 });
      assert.equal(asked.length, 1);
      assert.match(asked[0], lang === "vi" ? /Thay 1 người .* bằng 1 người/ : /Replace the 1 people .* with the 1 in the file/);
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("SKYWARD_PEOPLE_V1")).people.map((p) => p.id)), ids);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

test("SKY-147: a first visit downloads each file once, and the app then works with the server gone", { skip, timeout: 180000 }, async () => {
  const http = await import("node:http"), fs = await import("node:fs/promises"), path = await import("node:path"), { createHash } = await import("node:crypto");
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
  const full = {};
  // shaped like the live host: every file has an ETag and must be revalidated
  const srv = http.createServer(async (req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).slice(1) || "index.html";
    try {
      const body = await fs.readFile(path.join(root, rel)), etag = '"' + createHash("sha1").update(body).digest("hex") + '"';
      const headers = { "Content-Type": TYPES[path.extname(rel)] || "application/octet-stream", "Cache-Control": "public, max-age=0, must-revalidate", ETag: etag };
      if (req.headers["if-none-match"] === etag) { res.writeHead(304, headers); res.end(); return; }
      full[rel] = (full[rel] || 0) + 1;
      res.writeHead(200, headers); res.end(body);
    } catch (e) { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch();
  try {
    const { context, page, errors } = await openTrust(browser, { lang: "en", firstRun: false, fixed: null, url: "http://127.0.0.1:" + srv.address().port + "/?debug=1" });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 90000 });   // installed, active and in charge of this page
    for (const f of ["assets/tuvi-engine.js", "assets/vendor/katex/katex.min.js", "app/first-run.js", "assets/sky-webgl.js", "assets/vendor/three.min.js"]) assert.equal(full[f], 1, f + " downloaded once");
    // known leftovers: the page under its two addresses (/ and /index.html), and a font, a star file or the 5 KB ring
    // profile that the page is still reading while the worker installs; nothing else travels twice
    assert.deepEqual(Object.keys(full).filter((f) => full[f] > 1 && !/^index\.html$|\.woff2$|^assets\/stars\/sky-[ab]\.bin$|saturn_rings_uvis\.png$/.test(f)), []);
    srv.closeAllConnections();
    await new Promise((r) => srv.close(r));
    const failed = [];
    // only the precached list is promised offline (planet and Milky Way pictures are cached when first used online)
    const core = new Set([...(await fs.readFile(path.join(root, "sw.js"), "utf8")).matchAll(/"\.\/([^"]+)"/g)].map((m) => m[1]));
    page.on("requestfailed", (r) => { const u = new URL(r.url()); if (core.has(u.pathname.slice(1)) && r.failure()?.errorText !== "net::ERR_ABORTED") failed.push(u.pathname + " " + r.failure()?.errorText); });
    await page.reload();
    // the star files really arrive from the cache (the browser can still report an aborted duplicate request)
    await page.waitForFunction(() => window.__skyDebug?.catalogReady().starsB, null, { timeout: 60000 });
    assert.deepEqual(await page.evaluate(() => [typeof window.SkyTuViEngine, typeof window.katex, typeof window.SkyShareLink, typeof window.Astronomy]), ["object", "object", "object", "object"]);
    await page.click('.nav-btn[data-tab="eastern"]');
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(failed, []);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); if (srv.listening) srv.close(); }
});

test("SKY-145: Copy link and Web Share carry object, UTC time and view; a clean browser opens them and offers the way back to now", { skip, timeout: 180000 }, async () => {
  const server = await serveRepo(), browser = await chromium.launch();
  try {
    const sender = await openTrust(browser, {
      lang: "en", firstRun: false, url: server.url + "&obj=Jupiter",
      init: () => {
        window.__copied = []; window.__shared = [];
        Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (s) => { if (window.__refuse) throw new Error("denied"); window.__copied.push(s); } } });
        navigator.share = async (d) => { window.__shared.push({ url: d.url, title: d.title, files: (d.files || []).length }); };
        navigator.canShare = () => true;
      },
    });
    const { page } = sender;
    await page.waitForTimeout(3000);   // the link's object is locked shortly after start
    // app/core/site-config.js sets SkySite at load ("" on localhost), so the public address is put in afterwards
    await page.evaluate(() => { window.SkySite = { origin: "https://public.example.test" }; });
    await page.click("#thud-btn-share");
    await page.waitForSelector("#snap-link:not([hidden])", { timeout: 20000 });
    await page.click("#snap-link");
    await page.waitForFunction(() => window.__copied.length === 1);
    const link = await page.evaluate(() => window.__copied[0]);
    assert.equal(link, "https://public.example.test/?obj=Jupiter&t=2026-01-01T13:00Z&view=dome2d");
    assert.match(await page.textContent("body"), /Link copied/);
    await page.evaluate(() => { window.__refuse = true; });
    await page.click("#snap-link");
    await page.waitForSelector("#snap-url:not([hidden])");
    assert.equal(await page.inputValue("#snap-url"), link, "a refused clipboard shows the link to copy by hand");
    await page.click("#snap-share");
    await page.waitForFunction(() => window.__shared.length === 1, null, { timeout: 15000 });
    assert.deepEqual(await page.evaluate(() => [window.__shared[0].url, window.__shared[0].files]), [link, 1]);
    assert.deepEqual(sender.errors, []);
    await sender.context.close();

    // a clean browser, three days later, first visit
    for (const [lang, width, height] of [["vi", 360, 740], ["en", 390, 844], ["en", 1366, 768]]) {
      const url = server.url + "&" + new URL(link).search.slice(1) + "&lat=1&token=nope";
      const { context, page: p, errors } = await openTrust(browser, { lang, width, height, url, fixed: EVENING + 3 * 86400000 });
      await p.waitForSelector("#shared-bar:not([hidden])", { timeout: 20000 });
      await p.waitForFunction(() => /Jupiter|Mộc/.test(document.getElementById("target-hud")?.textContent || ""), null, { timeout: 30000 });
      assert.match(await p.textContent("#shared-sub"), /20:00.*UTC\+7.*2026-01-01 13:00 UTC/);
      assert.ok(await p.isHidden("#wow-card"), "the welcome does not cover a shared view");
      const q = new URL(p.url()).searchParams;
      assert.deepEqual([q.get("obj"), q.get("t"), q.get("view"), q.get("debug")], [null, null, null, "1"]);
      await p.click("#thud-btn-share");   // reachable on the short 360 px screen too
      await p.waitForSelector("#snap-sheet:not([hidden])", { timeout: 20000 });
      await p.click("#snap-x");
      await p.click("#shared-now");
      assert.ok(await p.isHidden("#shared-bar"));
      assert.match(await p.evaluate(() => document.getElementById("tm-custom-datetime").value), /^2026-01-04T/);
      assert.ok(await overflowX(p) <= 0);
      assert.deepEqual(errors, []);
      await context.close();
    }

    // no public address (http, localhost): no link is offered
    const local = await openTrust(browser, { lang: "en", firstRun: false, url: server.url + "&obj=Jupiter" });
    await local.page.click("#thud-btn-share");
    await local.page.waitForSelector("#snap-sheet:not([hidden])", { timeout: 20000 });
    assert.ok(await local.page.isHidden("#snap-link"));
    await local.context.close();
  } finally { await browser.close(); await server.close(); }
});

test("SKY-144: a visitor without GPS sees a labelled demo sky, picks a city on the card, and location is never asked unprompted", { skip, timeout: 180000 }, async () => {
  const browser = await chromium.launch();
  try {
    for (const [lang, width, height] of [["en", 360, 740], ["vi", 390, 844], ["en", 1366, 768]]) {
      const { context, page, errors } = await openTrust(browser, {
        lang, width, height, contextOptions: { timezoneId: "America/New_York" },   // no geolocation permission: denied
        init: () => { window.__asked = 0; const g = navigator.geolocation; const real = g.getCurrentPosition.bind(g); g.getCurrentPosition = (...a) => { window.__asked++; return real(...a); }; },
      });
      await page.waitForSelector("#wow-card:not([hidden])", { timeout: 15000 });
      assert.equal(await page.textContent("#wow-place"), lang === "en" ? "Demo sky · Ho Chi Minh City, Vietnam (UTC+7)" : "Bầu trời mẫu · TP. Hồ Chí Minh, Việt Nam (UTC+7)");
      const first = await page.evaluate(() => [...document.querySelectorAll("#wow-card .wow-btn")].find((b) => b.offsetParent).id);
      assert.equal(first, "wow-life", "the sample story leads");
      assert.equal(await page.evaluate(() => window.__asked), 0, "no location prompt on arrival");
      await page.click("#wow-city");
      await page.fill("#wow-city-input", "Paris");
      await page.click("#wow-city-results [data-geo-idx] >> nth=0");
      await page.waitForFunction(() => /Paris/.test(document.getElementById("wow-place").textContent), null, { timeout: 8000 });
      assert.match(await page.textContent("#wow-place"), /UTC\+1 \(Europe\/Paris\)/);
      assert.equal(await page.evaluate(() => window.__asked), 0, "choosing a city needs no permission");
      const box = await page.evaluate(() => { const r = document.getElementById("wow-card").getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight }; });
      assert.ok(box.top >= 0 && box.bottom <= box.h, "the card fits the screen: " + JSON.stringify(box));
      await page.click("#wow-skip");
      await page.click("#btn-chip-tonight");
      await page.waitForFunction(() => /Paris.*UTC\+1/.test(document.getElementById("tonight-sub").textContent), null, { timeout: 30000 });
      assert.ok(await overflowX(page) <= 0);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

test("SKY-143: with billing disabled there is nothing to buy and the panel says so; with a provider the plans show", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    for (const [lang, width] of [["vi", 360], ["en", 1366]]) {
      const { context, page, errors } = await openTrust(browser, { lang, width, firstRun: false });
      await page.waitForTimeout(800);
      await page.evaluate(() => window.SkyAccount.open("plans"));
      assert.equal(await visible(page, "#pr-pay"), false);
      assert.equal(await visible(page, "#pr-year-price"), false);
      assert.match(await page.textContent("#pr-payment-note"), lang === "vi" ? /chưa mở bán/ : /not on sale/);
      assert.doesNotMatch(await page.textContent("#pricing-modal"), /\/\s?(tháng|month)/);
      assert.deepEqual(errors, []);
      await context.close();
    }
    const session = { ok: true, active: false, authenticated: false, owner: false, tier: "explorer", user: null, googleAuthReady: true, loginReady: true, methods: ["stripe"] };
    const { context, page } = await openTrust(browser, { session, firstRun: false });
    await page.waitForFunction(() => window.SkyLicense.getInfo().methods.length === 1);
    await page.evaluate(() => window.SkyAccount.open("plans"));
    assert.equal(await visible(page, "#pr-pay"), true);
    assert.equal(await visible(page, "#pr-year-price"), true);
    await context.close();
  } finally { await browser.close(); }
});

test("SKY-141: the welcome card points where Jupiter is now, as the object card does (vi and en)", { skip, timeout: 120000 }, async () => {
  const browser = await chromium.launch();
  try {
    for (const lang of ["vi", "en"]) {
      const { context, page, errors } = await openTrust(browser, { lang });
      await page.waitForSelector("#wow-card:not([hidden])", { timeout: 15000 });
      const line = await page.textContent("#wow-line");
      assert.match(line, lang === "vi" ? /hướng Đông \(phương vị 71°\), cao 22°/ : /look east \(azimuth 71°\), 22° above/);
      await page.click("#wow-go");
      await page.waitForFunction(() => /71°/.test(document.getElementById("thud-coords").textContent), null, { timeout: 8000 });
      assert.match(await page.textContent("#thud-coords"), /71°.*\+22°/);
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally { await browser.close(); }
});

test("SKY-134: a spoken command drives the app, after a privacy notice and only from a tap", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  // a recogniser that hears exactly what the test says
  const fake = () => {
    const V = (window.__voice = { starts: 0, langs: [], cancels: 0, rec: null });
    class Rec { start() { V.starts++; V.langs.push(this.lang); V.rec = this; } stop() { setTimeout(() => this.onend && this.onend(), 10); } abort() {} }
    window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
    if (window.speechSynthesis) { const c = window.speechSynthesis.cancel.bind(window.speechSynthesis); window.speechSynthesis.cancel = () => { V.cancels++; c(); }; }
  };
  try {
    for (const [w, h, lang] of [[412, 900, "vi"], [1366, 768, "en"]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h, lang), size = w + " " + lang, vi = lang === "vi";
      await page.addInitScript(fake);
      await page.reload();
      await page.waitForFunction(() => document.readyState === "complete" && window.__skyDebug);
      await page.waitForTimeout(1500);
      const shot = async (name) => { if (process.env.SKY_SHOTS) await page.screenshot({ path: process.env.SKY_SHOTS + "/voice-" + name + "-" + w + ".png" }); };
      const voice = () => page.evaluate(() => ({ starts: window.__voice.starts, lang: window.__voice.langs.at(-1), cancels: window.__voice.cancels }));
      const text = (id) => page.evaluate((i) => document.getElementById(i).textContent, id);
      const mode = () => page.evaluate(() => window.__skyDebug.getCockpitState().skyMode);
      const say = async (sentence) => {
        await openVoice(page);
        await page.evaluate((s) => { const r = window.__voice.rec; r.onresult({ results: [[{ transcript: s }]] }); r.onend(); }, sentence);
        await page.waitForTimeout(900);
      };

      // one microphone at a time: next to the search box, or in the rail when fullscreen hides that box;
      // big enough, on top, and clear of every other control
      const shown = () => page.evaluate(() => ["voice-mic-search", "voice-mic-rail"].filter((id) => document.getElementById(id).getClientRects().length));
      const fullscreen = (on) => page.evaluate((v) => document.querySelector(".phone-shell").classList.toggle("is-fullscreen", v), on);
      for (const sel of ["#voice-mic-search", "#voice-mic-rail"]) {
        await fullscreen(sel === "#voice-mic-rail");
        await page.waitForTimeout(300);
        assert.deepEqual(await shown(), [sel.slice(1)], size);
        const m = await page.evaluate((s) => {
          const b = document.querySelector(s), r = b.getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          const over = [...document.querySelectorAll("button, input, select")].filter((o) => {
            const q = o.getBoundingClientRect();
            return o !== b && q.width && q.height && getComputedStyle(o).visibility !== "hidden" && q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1;
          }).map((o) => o.id || o.className);
          return { w: r.width, h: r.height, onTop: !!on && b.contains(on), over };
        }, sel);
        assert.ok(m.w >= 44 && m.h >= 44 && m.onTop, size + " " + sel + " " + JSON.stringify(m));
        assert.deepEqual(m.over, [], size + " " + sel);
      }
      await shot("buttons");

      // the first tap explains; the microphone is not touched until the person agrees
      await page.click("#voice-mic-rail");
      await fullscreen(false);
      assert.match(await text("voice-privacy"), vi ? /máy chủ của hãng.*không ghi âm/ : /maker's servers.*records and stores nothing/, size);
      assert.equal(await page.locator("#voice-intro li").count(), 4, size);
      assert.equal((await voice()).starts, 0, size);
      await shot("intro");
      const small = () => page.evaluate(() => [...document.querySelectorAll("#voice-bar button")].filter((b) => b.getClientRects().length).map((b) => b.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length);
      assert.equal(await small(), 0, size);
      await page.click("#voice-later");
      assert.equal((await voice()).starts, 0, size);
      await openVoice(page);
      await page.click("#voice-start");
      const v = await voice();
      assert.equal(v.starts, 1, size);
      assert.equal(v.lang, vi ? "vi-VN" : "en-US", size);
      assert.ok(v.cancels >= 1, size + " the app stops its own voices while listening");
      await shot("listening");
      assert.equal(await small(), 0, size);
      await page.click("#voice-close");
      // closed: what arrives late is ignored
      await page.evaluate(() => { const r = window.__voice.rec; if (r.onresult) r.onresult({ results: [[{ transcript: "bay tới sao Hoả" }]] }); if (r.onend) r.onend(); });
      await page.waitForTimeout(300);
      assert.notEqual(await mode(), "cockpit3d", size);

      await say("bay tới sao Hoả");
      assert.equal(await mode(), "cockpit3d", size);
      assert.equal(await page.evaluate(() => window.__skyDebug.getCockpitState().phase), "flying", size);
      assert.match(await text("voice-heard"), vi ? /Đã hiểu: Bay tới Sao Hỏa/ : /Understood: Fly to Mars/, size);
      await shot("flying");
      await say("dừng lại");
      assert.equal(await page.evaluate(() => window.__skyDebug.getCockpitState().phase), "paused", size);

      await say("chạy tới tương lai");
      assert.ok(["globe3d", "dome2d"].includes(await mode()), size);
      assert.equal(await page.locator("#tm-mini").isVisible(), true, size);
      const y0 = await text("tm-mini-year");
      await page.waitForTimeout(900);
      assert.notEqual(await text("tm-mini-year"), y0, size);
      await say("dừng lại");
      assert.equal(await page.locator("#tm-mini").isVisible(), false, size);
      await say("về hiện tại");

      await say("show me Saturn");
      assert.equal(await page.evaluate(() => window.__skyDebug.lockState().id), "Saturn", size);

      await say("xem bề mặt sao thổ");
      assert.equal(await mode(), "orbit3d", size);
      await page.waitForTimeout(1500);
      const speed = () => page.evaluate(() => document.querySelector("#spin-ctl .spc-speed").textContent);
      const s0 = await speed();
      await say("quay nhanh hơn");
      assert.notEqual(await speed(), s0, size + " the globe spins faster: " + s0);
      await shot("spin");

      // two readings: up to three choices to tap, nothing done before the tap
      await say("kim");
      const n = await page.locator("#voice-choices button").count();
      assert.ok(n >= 2 && n <= 3, size + " choices " + n);
      assert.equal(await small(), 0, size);
      assert.equal(await mode(), "orbit3d", size);
      await shot("choose");
      await say("hôm nay ăn gì nhỉ");
      const u = await page.locator("#voice-choices button").count();
      assert.ok(u >= 2 && u <= 4, size + " suggestions " + u);   // SKY-178: the last one asks the assistant
      assert.match(await page.locator("#voice-choices button").last().textContent(), vi ? /^Hỏi trợ lý: hôm nay/ : /^Ask the assistant: /, size);
      assert.equal(await mode(), "orbit3d", size);

      // permission refused: one helpful sentence
      await openVoice(page);
      await page.evaluate(() => { const r = window.__voice.rec; r.onerror({ error: "not-allowed" }); r.onend(); });
      assert.match(await text("voice-heard"), vi ? /Chưa được dùng micro.*cài đặt/ : /Microphone not allowed.*settings/, size);
      await shot("denied");
      await page.click("#voice-close");

      // payment and deletion: only the page opens
      await say(vi ? "mua gói pro" : "buy pro");
      assert.equal(await page.evaluate(() => !!document.querySelector("dialog[open]") && !document.getElementById("pr-plans").hidden), true, size);
      assert.equal(await page.locator("#voice-bar").isVisible(), false, size);
      await page.evaluate(() => window.SkyBack.back());
      await page.evaluate(() => document.querySelector('.nav-btn[data-tab="sky"]').click());
      await page.waitForTimeout(400);
      await say(vi ? "xóa tài khoản" : "delete my account");
      assert.equal(await page.locator("#pf-pane-account").isVisible(), true, size);
      await page.evaluate(() => document.querySelector('.nav-btn[data-tab="sky"]').click());
      await page.waitForTimeout(400);

      // the spoken language can be switched, and the app's language by voice
      await openVoice(page);
      await page.click('#voice-bar [data-lang="' + (vi ? "en" : "vi") + '"]');
      await page.waitForTimeout(500);
      assert.equal((await voice()).lang, vi ? "en-US" : "vi-VN", size);
      await page.click("#voice-close");
      await say(vi ? "chuyển sang tiếng anh" : "switch to vietnamese");
      assert.equal(await page.getAttribute("#voice-mic-search", "aria-label"), vi ? "Voice command" : "Ra lệnh bằng giọng nói", size);
      assert.deepEqual(errors, [], size);
      await page.close();

      // a browser without speech recognition says so and opens the search box
      const none = await openSky(browser, srv.url, w, h, lang);
      await none.page.addInitScript(() => { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; });
      await none.page.reload();
      await none.page.waitForFunction(() => document.readyState === "complete" && window.__skyDebug);
      await none.page.waitForTimeout(1500);
      await openVoice(none.page);
      await none.page.waitForTimeout(400);
      assert.equal(await none.page.locator("#search-drawer").isVisible(), w >= 1024, size);   // the orb offers typing to the assistant instead
      assert.equal(await none.page.locator("#voice-type").isVisible(), true, size);
      assert.match(await none.page.locator("#voice-heard").textContent(), vi ? /chưa nhận được giọng nói/ : /cannot recognise speech/, size);
      assert.equal(await none.page.locator("#voice-intro").isVisible(), false, size);
      if (process.env.SKY_SHOTS) await none.page.screenshot({ path: process.env.SKY_SHOTS + "/voice-unsupported-" + w + ".png" });
      assert.deepEqual(none.errors, [], size);
      await none.page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

// last line of the file: every test() above has registered by now
if (SHARD) console.log("e2e shard " + SHARD.job + "/" + SHARD.jobs + ": " + testsRun + " of " + testsSeen + " tests");

test("SKY-159: Bề Mặt shows Pluto with the New Horizons map, never the surface of Mars; Charon wears its own", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 412, 900), got = [];
    page.on("request", (r) => got.push(r.url()));
    await page.evaluate(() => window.__skyDebug.openOrbit("Pluto"));
    await page.waitForFunction(() => /pluto_2k\.webp$/.test((window.SkyWebGLEngine.debugOrbitBody() || {}).map || ""), null, { timeout: 30000 });
    const o = await page.evaluate(() => window.SkyWebGLEngine.debugOrbitBody());
    assert.ok(o.defines.includes("SMOOTH_ROCK") && !o.defines.includes("SURF_MARS"), JSON.stringify(o));
    await page.waitForTimeout(1500);
    assert.ok(got.some((u) => /charon_1k\.webp$/.test(u)), "Charon's map is fetched when the moon is drawn");
    assert.deepEqual(got.filter((u) => /\/mars[^/]*$/.test(u)), [], "nothing of Mars is asked for");
    // north up on screen (the IAU axis points below the ecliptic), opening on the heart
    const aim = await page.evaluate(() => { const E = window.SkyWebGLEngine; return { c: E.pickOrbitSurface(0, 0), n: E.worldDirForBodyLatLon(90, 0) }; });
    assert.ok(Math.abs(aim.c.lat - 18) < 3 && Math.abs(aim.c.lon - 175) < 3, "centre " + JSON.stringify(aim.c));
    assert.ok(aim.n.latDeg > 88, "north pole up " + JSON.stringify(aim.n));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-161: the cockpit planet wears Bề Mặt's surface (Earth with clouds); a weak phone keeps the simple ball", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 412, 900);
    const look = (id) => page.evaluate((id) => {
      const ck = window.SkyWebGLEngine.cockpit, g = ck.planetMeshes[id], full = g.userData.full;
      return { full: !!(full && full.pole.visible), simple: g.children[0].visible, cloud: !!(full && full.cloud), defines: full ? Object.keys(full.mat.defines) : [] };
    }, id);
    const fly = async (id, tier) => {
      // the app measures its own speed and sets the tier again: hold the one under test
      await page.evaluate(([id, tier]) => {
        const E = window.SkyWebGLEngine; E.realSetTier = E.realSetTier || E.setQualityTier;
        E.realSetTier(tier); E.setQualityTier = () => tier;
        window.__skyDebug.startCockpit(id, 1);
      }, [id, tier]);
      await page.waitForFunction((id) => { const g = window.SkyWebGLEngine.cockpit.planetMeshes[id]; return g && g.visible; }, id, { timeout: 30000 });
      await page.waitForTimeout(800);
    };
    for (const [id, kind] of [["Earth", "SURF_EARTH"], ["Mars", "SURF_MARS"], ["Saturn", "SATURN"]]) {
      await fly(id, "high");
      const o = await look(id);
      assert.ok(o.full && !o.simple && o.defines.includes(kind), id + " " + JSON.stringify(o));
      assert.equal(o.cloud, id === "Earth", id);
    }
    await fly("Jupiter", "low");
    const low = await look("Jupiter");
    assert.ok(!low.full && low.simple, JSON.stringify(low));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-170: from every view a phone reaches Explore, voice and help near the thumb, and Explore opens the world on screen", { skip, timeout: 240000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 384, height: 684 }, isMobile: true, hasTouch: true, serviceWorkers: "block" })).newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { window.SKYWARD_API_BASE = "https://api.e2e.invalid"; localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_lang_v1", "vi"); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false })); });
    await page.route("https://api.e2e.invalid/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await page.route(/\/(explore|journey)\.html/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>explore</title>" }));   // only the address matters here
    const views = [["globe3d", () => window.__skyDebug.setMode("globe3d"), /\/journey\.html$/], ["dome2d", () => window.__skyDebug.setMode("dome2d"), /\/journey\.html$/],
      ["cockpit3d", () => window.__skyDebug.setMode("cockpit3d"), /\/starflight\.html/], ["orbit3d", () => window.__skyDebug.openOrbit("Moon", 4.6), /\/starflight\.html/],
      ["jupiter", () => window.__skyDebug.openOrbit("Jupiter"), /\/starflight\.html/], ["system3d", () => window.__skyDebug.openSystem({ select: "Mars" }), null]];
    for (const [name, go, want] of views) {
      await page.goto(srv.url);
      await page.waitForFunction(() => window.__skyDebug, null, { timeout: 60000 });
      await page.evaluate(go);
      await page.waitForTimeout(700);
      await page.evaluate(() => { const r = document.getElementById("cockpit-route-sheet"); if (!r.classList.contains("hidden")) document.getElementById("btn-close-route").click(); });
      await page.waitForTimeout(400);
      const box = await page.evaluate(() => ["btn-explore", "btn-help-chat"].map((id) => { const c = document.getElementById("sys-card-explore"); if (id === "btn-explore" && c.getClientRects().length) { c.scrollIntoView({ block: "nearest" }); id = c.id; } const b = document.getElementById(id), r = b.getBoundingClientRect(), on = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { id, w: r.width, h: r.height, mid: (r.top + r.height / 2) / innerHeight, onTop: b.contains(on) }; }));
      assert.ok(box[0].w >= 44 && box[0].h >= 40 && box[0].onTop && box[0].mid > 0.35, name + " " + JSON.stringify(box[0]));
      assert.ok(box[1].w >= 44 && box[1].h >= 40 && box[1].onTop, name + " " + JSON.stringify(box[1]));
      await page.tap("#btn-help-chat");
      const tools = await page.evaluate(() => ["help-input", "help-send"].map((id) => ({ id, h: document.getElementById(id).getBoundingClientRect().height })));
      assert.ok(tools.every((m) => m.h >= 44), name + " " + JSON.stringify(tools));
      assert.equal(await page.evaluate(() => window.SkyBack.back()), true);
      assert.equal(await page.isVisible("#help-chat"), false, "Back closes the chat first");
      await page.tap("#voice-mic-search");
      assert.equal(await page.evaluate(() => window.SkyBack.back()), true);
      assert.equal(await page.isVisible("#voice-bar"), false, "Back closes the voice bar");
      await page.tap("#" + box[0].id);
      if (want) await page.waitForURL(want, { timeout: 15000 });
      else await page.waitForFunction(() => { const s = window.__skyDebug.v31().state; return s.skyMode === "orbit3d" && s.orbit.targetId === "Mars"; }, null, { timeout: 15000 });
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-170: a pinch in Du hành zooms the view and never moves the ship, also with a finger on the buttons; two fingers move the picture in Vũ trụ", { skip, timeout: 240000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 384, height: 684 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => { window.SKYWARD_API_BASE = "https://api.e2e.invalid"; localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false })); });
    await page.route("https://api.e2e.invalid/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
    await page.goto(srv.url);
    await page.waitForFunction(() => window.__skyDebug, null, { timeout: 60000 });
    const cdp = await context.newCDPSession(page);
    const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const move = async (from, to) => {   // two fingers from one pair of places to another
      await touch("touchStart", [from[0]]);
      await touch("touchStart", from);
      for (let i = 1; i <= 10; i++) await touch("touchMove", from.map(([x, y], k) => [x + (to[k][0] - x) * i / 10, y + (to[k][1] - y) * i / 10]));
      await touch("touchEnd", []);
      await page.waitForTimeout(150);
    };
    const near = [[150, 330], [230, 330]], wide = [[90, 330], [290, 330]];
    const ck = () => page.evaluate(() => { const c = window.__skyDebug.getCockpitState(); return { z: c.camZoom, p: c.progress, phase: c.phase }; });
    await page.evaluate(() => window.__skyDebug.setMode("cockpit3d"));
    await page.waitForTimeout(700);
    await page.evaluate(() => { const r = document.getElementById("cockpit-route-sheet"); if (!r.classList.contains("hidden")) document.getElementById("btn-close-route").click(); });
    for (const p of [0, 0.3, 1]) {   // parked, on the way, there
      if (p) await page.evaluate((v) => window.__skyDebug.startCockpit("Jupiter", v), p);
      await page.waitForTimeout(500);
      await page.evaluate(() => window.__skyDebug.setCkZoom(1));
      await move(near, wide);
      const close = await ck();
      await move(wide, near); await move(wide, near);
      const far = await ck();
      assert.ok(close.z > 1.3 && far.z < 0.7, p + " " + JSON.stringify([close, far]));
      assert.ok(Math.abs(close.p - p) < 0.001 && Math.abs(far.p - p) < 0.001, "the ship stays where it is " + JSON.stringify([p, close, far]));
    }
    await page.evaluate(() => window.__skyDebug.setCkZoom(1));
    const btn = await page.evaluate(() => { const b = document.getElementById("btn-zoom-fit").getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    const sky = [60, btn[1] - 120];
    await move([sky, btn], [[sky[0] + 90, sky[1]], [btn[0] - 120, btn[1]]]);
    const a = await ck();
    await page.evaluate(() => window.__skyDebug.setCkZoom(1));
    await move([btn, sky], [[btn[0] - 120, btn[1]], [sky[0] + 90, sky[1]]]);
    const b = await ck();
    assert.ok(a.z < 0.8 && b.z < 0.8, "a finger that lands on a button is part of the pinch, first or second " + JSON.stringify([a, b]));

    await page.evaluate(() => window.__skyDebug.openSystem({}));
    await page.waitForTimeout(500);
    await page.evaluate(() => { document.getElementById("sys-tgl-gal").click(); });
    const sun = () => page.evaluate(() => { const s = window.__skyDebug.sysScreen().bodies.find((o) => o.id === "Sun"); return [s.x, s.y]; });
    // the view glides in: measure from where it comes to rest
    let s0 = await sun(); for (let i = 0; i < 60; i++) { await page.waitForTimeout(700); const q = await sun(); const still = q[0] === s0[0] && q[1] === s0[1]; s0 = q; if (still && i > 1) break; }
    assert.ok(s0[0] > 384 * 0.35 && s0[0] < 384 * 0.65, "the Sun starts near the middle, not in the left corner " + s0);
    await move([[150, 260], [230, 260]], [[110, 340], [190, 340]]);
    await page.waitForTimeout(500);
    const s1 = await sun();
    assert.ok(s1[0] < s0[0] - 20 && s1[1] > s0[1] + 45, "two fingers move the system " + JSON.stringify([s0, s1]));
    await page.evaluate(() => document.getElementById("btn-zoom-fit").click());
    await page.waitForFunction(([x, y]) => { const q = window.__skyDebug.sysScreen().bodies.find((o) => o.id === "Sun"); return Math.hypot(q.x - x, q.y - y) < 4; }, s0, { timeout: 60000 }).catch(() => {});   // the way back is a glide: wait for its end, not for a fixed time
    const s2 = await sun();
    assert.ok(Math.hypot(s2[0] - s0[0], s2[1] - s0[1]) < 6, "⤢ brings it back " + JSON.stringify([s0, s2]));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-166: Du hành opens the low flight page from its card and, through the journey, its side button, in the app's language, and Back returns to the app", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    for (const [lang, title, id] of [["vi", "Bay tàu không gian", "ck-explore-card"], ["en", "Starship flight", "btn-explore"]]) {
      const page = await browser.newPage({ viewport: { width: 360, height: 640 }, serviceWorkers: "block" });
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript((lang) => { window.SKYWARD_API_BASE = "https://api.e2e.invalid"; localStorage.setItem("skw_firstrun_v1", "1"); if (!localStorage.getItem("skyward_lang_v1")) localStorage.setItem("skyward_lang_v1", lang); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false })); }, lang);
      await page.route("https://api.e2e.invalid/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
      await page.goto(srv.url);
      await page.waitForFunction(() => window.__skyDebug, null, { timeout: 60000 });
      await page.evaluate(() => document.getElementById("btn-mode-cockpit").click());
      await page.waitForFunction(() => !document.getElementById("cockpit-route-sheet").classList.contains("hidden"), null, { timeout: 30000 });
      assert.equal(await page.textContent("#ck-explore-title"), title);
      const h = await page.evaluate(() => document.getElementById("ck-explore-card").getBoundingClientRect().height);
      assert.ok(h >= 44, "a finger-sized card: " + h);
      if (id === "btn-explore") await page.click("#btn-close-route");
      await page.click("#" + id);
      await page.waitForURL(/\/starflight\.html(\?|$)/, { timeout: 30000 });
      await page.waitForSelector("#loading", { state: "hidden", timeout: 120000 });
      assert.equal(await page.evaluate(() => document.documentElement.lang), lang);
      assert.equal(await page.evaluate(() => { const a = document.getElementById("atlas"); if (!a.open) a.showModal(); return window.SkyBack.back(); }), true);
      assert.equal(await page.evaluate(() => document.getElementById("atlas").open), false);
      await page.evaluate(() => { window.SkyBack.back(); });
      await page.waitForURL(/\/index\.html/, { timeout: 30000 });
      await page.waitForFunction(() => window.__skyDebug, null, { timeout: 60000 });
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-169: the flight page plays like a game: Space, mouse and fingers steer, speed up, fire and jump; the map takes you anywhere", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  const wait = (page, f, a) => page.waitForFunction(f, a, { timeout: 180000 });
  try {
    const page = await browser.newPage({ viewport: { width: 900, height: 560 }, serviceWorkers: "block" }), errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(srv.url.replace(/[^/]*$/, "") + "explore.html?lang=vi&world=mars&site=0");
    await wait(page, () => window.EXPLORE && window.EXPLORE.ready && window.EXPLORE.frames > 2);
    assert.equal(await page.evaluate(() => window.EXPLORE.flight.patch.p.id), "valles", "the sharp ground is there on arrival");
    assert.equal(await page.locator("input[type=range]").count(), 0, "no Sun slider and no speed slider");
    assert.equal(await page.evaluate(() => window.EXPLORE.sound.c), null, "silent until a key or a click");
    await page.keyboard.down("Space");
    await wait(page, () => window.EXPLORE.flight.boost > 0.3);
    await page.keyboard.up("Space");
    assert.ok(await page.evaluate(() => !!window.EXPLORE.sound.c), "a key starts the sound");
    const head = await page.evaluate(() => window.EXPLORE.flight.head);
    await page.keyboard.down("d");
    await wait(page, (h) => window.EXPLORE.flight.head - h > 0.03, head);
    await page.keyboard.up("d");
    await page.evaluate(() => { const f = window.EXPLORE.flight; f.alt = f.gnd + 160; });
    await page.mouse.move(450, 330);
    await page.mouse.down();
    await wait(page, () => window.EXPLORE.flight.hits.length > 0);
    await page.mouse.up();
    // two quick taps; sent from inside the page, since a slow test machine would spread them out
    await page.evaluate(() => { for (const t of ["keydown", "keyup", "keydown", "keyup"]) window.dispatchEvent(new KeyboardEvent(t, { code: "Space", key: " ", bubbles: true })); });
    await wait(page, () => window.EXPLORE.world !== "mars");
    await wait(page, () => window.EXPLORE.ready && !document.body.classList.contains("hop"));
    // the map: Earth, then a tap on Hanoi
    await page.click("#ctl button");
    await page.locator("#worlds button", { hasText: "Trái Đất" }).click();
    assert.ok(await page.locator("#places button").count() >= 21);
    const q = await page.locator("#amap").boundingBox();
    await page.mouse.click(q.x + q.width * (105.85 + 180) / 360, q.y + q.height * (90 - 21.03) / 180);
    await wait(page, () => window.EXPLORE.world === "earth" && !document.body.classList.contains("hop"));
    const [la, lo] = await page.evaluate(() => window.EXPLORE.flight.latlon());
    assert.ok(Math.hypot(la - 21, lo - 105.8) < 3, "over Hanoi: " + la + " " + lo);
    assert.match(await page.textContent("#read"), /Giờ ở đây.*Thời tiết/s);
    assert.deepEqual(errors, []);
    await page.close();

    const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), ph = await ctx.newPage();
    ph.on("pageerror", (e) => errors.push(String(e)));
    await ph.goto(srv.url.replace(/[^/]*$/, "") + "explore.html?lang=en&world=moon&site=0");
    await wait(ph, () => window.EXPLORE && window.EXPLORE.ready && window.EXPLORE.frames > 2);
    // SKY-171: the first tap hands over the controls (and turns the screen where the phone allows it)
    await ph.locator("#start").tap(); await ph.locator("#start").waitFor({ state: "hidden" }); assert.equal(await ph.evaluate(() => window.EXPLORE.auto), false);
    const cdp = await ctx.newCDPSession(ph), touch = (type, ...pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts }), mid = async (id, n) => { const b = await ph.locator(id).boundingBox(); assert.ok(b.width >= 44 && b.height >= 44, id); return { x: b.x + b.width / 2, y: b.y + b.height / 2, id: n }; };
    const boost = await mid("#p-boost", 1), stick = await mid("#stick", 2), fire = await mid("#p-fire", 3), h0 = await ph.evaluate(() => window.EXPLORE.flight.head);
    await touch("touchStart", boost);
    await touch("touchStart", boost, stick);
    await touch("touchMove", boost, { ...stick, x: stick.x + 40 });
    await wait(ph, (h) => window.EXPLORE.flight.boost > 0.3 && window.EXPLORE.flight.head - h > 0.02, h0);
    await touch("touchEnd");
    await ph.evaluate(() => { const f = window.EXPLORE.flight; f.alt = f.gnd + 160; window.EXPLORE.pitch = -0.35; });
    await touch("touchStart", fire);
    await wait(ph, () => window.EXPLORE.flight.hits.length > 0);
    await touch("touchEnd");
    await ph.locator("#p-hop").tap();
    await wait(ph, () => window.EXPLORE.world !== "moon");
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-171: a phone held sideways is a racing game: pedals, dial and map stay apart, braking slows, and a dive ends in a crash you feel", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  const wait = (page, f, a) => page.waitForFunction(f, a, { timeout: 180000 });
  try {
    const ctx = await browser.newContext({ viewport: { width: 780, height: 360 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), ph = await ctx.newPage(), errors = [];
    ph.on("pageerror", (e) => errors.push(String(e)));
    await ph.addInitScript(() => { window.buzz = []; navigator.vibrate = (x) => { window.buzz.push(x); return true; }; });
    await ph.goto(srv.url.replace(/[^/]*$/, "") + "explore.html?lang=vi&world=mars&site=0");
    await wait(ph, () => window.EXPLORE && window.EXPLORE.ready && window.EXPLORE.frames > 2);
    await ph.locator("#start").tap({ timeout: 120000 }); await ph.locator("#start").waitFor({ state: "hidden" });
    const box = {}; for (const id of ["stick", "p-boost", "p-brake", "p-fire", "p-hop", "dial", "mini", "where", "home", "menu"]) { const b = await ph.locator("#" + id).boundingBox(); assert.ok(b, id); box[id] = b; assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 780.5 && b.y + b.height <= 360.5, id + " on the screen " + JSON.stringify(b)); }
    for (const id of ["p-boost", "p-brake", "p-fire", "p-hop", "menu"]) assert.ok(box[id].width >= 44 && box[id].height >= 44, id);
    const L = ["stick", "p-boost", "p-brake", "p-fire", "p-hop", "dial", "mini", "where", "home", "menu"], slant = 9;   // the pedals lean, so their boxes may touch
    for (const [i, a] of L.entries()) for (const b of L.slice(i + 1)) { const p = box[a], q = box[b]; assert.ok(p.x + p.width <= q.x + slant || q.x + q.width <= p.x + slant || p.y + p.height <= q.y + 1 || q.y + q.height <= p.y + 1, a + " covers " + b); }
    assert.equal(await ph.locator("#panel").isVisible(), false); await ph.locator("#menu").tap(); assert.equal(await ph.locator("#panel").isVisible(), true); await ph.locator("#menu").tap();
    const pedal = (type) => ph.evaluate((t) => document.getElementById("p-brake").dispatchEvent(new PointerEvent(t, { pointerId: 7, bubbles: true })), type);
    const v0 = await ph.evaluate(() => { const f = window.EXPLORE.flight; f.alt = f.gnd + 900; f.speed = f.cruise(); return f.speed; });
    await pedal("pointerdown"); await wait(ph, (v) => window.EXPLORE.flight.brake === 1 && window.EXPLORE.flight.speed < v * 0.7, v0); await pedal("pointerup");
    await ph.evaluate(() => { const f = window.EXPLORE.flight; f.alt = f.gnd + 120; f.vs = -300; f.time = 9; window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); });
    await wait(ph, () => window.EXPLORE.crashes > 0);
    const after = await ph.evaluate(() => ({ alt: window.EXPLORE.flight.alt - window.EXPLORE.flight.gnd, speed: window.EXPLORE.flight.speed, buzz: window.buzz.some((b) => Array.isArray(b)) }));
    assert.ok(after.alt >= 10 && after.speed > 0 && after.buzz, JSON.stringify(after)); assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-168: Du hành zooms out as well as in, parked and on arrival, without undoing the trip; ⤢ brings the usual distance back", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 1280, 720);
    await page.evaluate(() => document.getElementById("btn-mode-cockpit").click());
    await page.waitForFunction(() => !document.getElementById("cockpit-route-sheet").classList.contains("hidden"), null, { timeout: 30000 });
    await page.click("#btn-close-route");
    const st = () => page.evaluate(() => { const c = window.__skyDebug.getCockpitState(); return { z: c.camZoom, p: c.progress, phase: c.phase }; });
    for (const where of ["parked", "Saturn"]) {
      if (where !== "parked") await page.evaluate((id) => window.__skyDebug.startCockpit(id, 1), where);
      await page.waitForFunction((w) => { const c = window.__skyDebug.getCockpitState(); return w === "parked" ? c.phase === "parked" : c.progress >= 0.995 && c.phase === "arrived"; }, where, { timeout: 60000 });   // the next frame turns "paused at the end" into "arrived"
      const a = await st();
      await page.mouse.move(640, 330);
      await page.mouse.wheel(0, 400);
      await page.waitForFunction(() => window.__skyDebug.getCockpitState().camZoom < 0.95, null, { timeout: 15000 });
      for (let i = 0; i < 12; i++) await page.click("#btn-zoom-out");
      const far = await st();
      assert.ok(far.z >= 0.25 && far.z < 0.3, where + " backs off to the limit " + JSON.stringify(far));
      assert.deepEqual([far.p, far.phase], [a.p, a.phase], where + ": the trip stays where it was");
      await page.click("#btn-zoom-fit");
      assert.equal((await st()).z, 1, where + " fits again");
      await page.click("#btn-zoom-in");
      assert.ok((await st()).z > 1.2, where + " still zooms in");
      await page.click("#btn-zoom-fit");
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-172: the Milky Way is a glowing disc with a warm heart, blue arms and dark dust, and the first hint on a phone leaves the caption free", { skip, timeout: 240000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    const { page, errors } = await openSky(browser, srv.url, 390, 844);
    await page.evaluate(() => window.__skyDebug.openSystem({ level: "galaxy" }));
    const hint = await page.locator("#sys-hint").boundingBox(); assert.ok(hint && hint.y >= 262, "hint at " + JSON.stringify(hint));
    await page.waitForFunction(() => { const s = window.__skyDebug.uniState(); return s.level === "galaxy" && s.fade >= 1 && s.counts.built.includes("galaxy"); }, null, { timeout: 60000 });
    await page.addStyleTag({ content: "body *{visibility:hidden!important}canvas{visibility:visible!important}" }); await page.evaluate(() => window.__skyDebug.sysSetView(70, 180)); await page.waitForTimeout(2500);
    const c = await page.evaluate(() => { const i = window.__skyDebug.uniScreen().items.find((q) => /^sgra$|sagittarius.?a/i.test(q.id)); const r = document.getElementById("sky-canvas").getBoundingClientRect(); return i && i.vis ? [r.left + i.x, r.top + i.y] : null; });   // the engine counts from the corner of its canvas
    const shot = (await page.screenshot({ scale: "css" })).toString("base64");
    const m = await page.evaluate(async ([b64, at]) => {
      const im = new Image(); im.src = "data:image/png;base64," + b64; await im.decode(); const k = document.createElement("canvas"); k.width = im.width; k.height = im.height; const g = k.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const D = g.getImageData(0, 0, k.width, k.height).data, W = k.width, H = k.height, lum = (i) => D[i] + D[i + 1] + D[i + 2]; let cx = 0, cy = 0, sum = 0; if (at) [cx, cy] = at; else { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const l = lum((y * W + x) * 4) ** 2; cx += x * l; cy += y * l; sum += l; } cx /= sum; cy /= sum; }
      const ring = (r0, r1) => { let r = 0, b = 0, lit = 0, n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, y - cy); if (d < r0 || d >= r1) continue; const i = (y * W + x) * 4; n++; r += D[i]; b += D[i + 2]; if (lum(i) > 75) lit++; } return { r: r / n, b: b / n, lit: lit / n }; };
      return { heart: ring(0, 14), arms: ring(45, 95) };
    }, [shot, c]);
    assert.ok(m.heart.r > m.heart.b * 1.2 && m.heart.r > 110, "a warm heart " + JSON.stringify(m)); assert.ok(m.arms.b > m.arms.r * 0.95 && m.arms.lit > 0.35 && m.arms.lit < 0.995, "arms and gaps " + JSON.stringify(m));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-176: physics is not over the plain sky; round a world the app opens the experiment that fits it", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    { // the app: no physics over the plain sky; round a world, a button that opens that world
      const { page, errors } = await openSky(browser, srv.url, 390, 844); const seen = () => page.evaluate(() => { const b = document.getElementById("btn-lab"); return !!b.offsetParent && b.getBoundingClientRect().height; });
      assert.equal(await seen(), false, "not over the sky"); await page.click("#btn-toggle-tools"); assert.ok(await page.isVisible("#btn-physics-lab"), "formulas are in the tools"); await page.evaluate(() => document.getElementById("btn-physics-lab").click()); assert.ok(!(await page.isVisible("#sky-tools-popover")) && await page.isVisible("#physics-lab-dock")); await page.evaluate(() => document.getElementById("btn-close-physics-lab").click());
      await page.evaluate(() => window.__skyDebug.openSystem({})); await page.waitForFunction(() => document.getElementById("btn-lab").offsetParent, null, { timeout: 20000 }); assert.deepEqual(errors, []);
      await page.evaluate(() => document.getElementById("btn-lab").click()); await page.waitForURL(/lab\.html\?exp=orbit/, { timeout: 20000 }); await page.waitForFunction(() => window.LAB && window.LAB.S.ready === "orbit", null, { timeout: 60000 }); await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

for (const [w, h] of [[390, 844], [844, 390], [1366, 768]]) test("SKY-176: the five experiments of the lab run at " + w + "x" + h + ", with the main button in reach", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
      const page = await browser.newPage({ viewport: { width: w, height: h } }), bad = []; page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error" && /shader|program/i.test(m.text())) bad.push(m.text().slice(0, 300)); }); await page.goto(srv.url.replace(/[^/]*$/, "") + "lab.html?low&exp=drop&world=mars");
      for (const id of ["drop", "orbit", "hole", "worm", "fast"]) {
        if (id !== "drop") await page.evaluate((id) => window.LAB.open(id), id); await page.waitForFunction((id) => window.LAB && window.LAB.S.ready === id && window.LAB.S.set, id, { timeout: 60000 }); const at = w + "x" + h + " " + id; if (id === "drop") assert.equal(await page.evaluate(() => window.LAB.S.set.state.world), "mars");
        const small = await page.evaluate(() => [...document.querySelectorAll("button, .chk")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent)); assert.deepEqual(small, [], at + " buttons are big enough");
        const m = await page.evaluate(() => { const r = document.querySelector("#ctl .main").getBoundingClientRect(), p = document.getElementById("panel").getBoundingClientRect(); return { in: r.bottom <= p.bottom && r.top >= p.top, wide: document.documentElement.scrollWidth }; }); assert.ok(m.in && m.wide <= w, at + " main button in reach " + JSON.stringify(m));
        await page.click("#ctl .main"); await page.waitForTimeout(700); assert.ok((await page.textContent("#big")).length > 3, at);
      }
      await page.click("#btn-more"); await page.click("#lang"); assert.equal(await page.getAttribute("#ctl .main", "class"), "main"); assert.match(await page.textContent("#ctl .main"), /Fly|Depart/); await page.keyboard.press("Escape");
      // SKY-224: the full view hides the panel; Escape or the exit button brings it back
      await page.click("#btn-full"); assert.ok(!(await page.isVisible("#panel")) && !(await page.isVisible("#top")) && await page.isVisible("#full-exit"), "full view"); await page.keyboard.press("Escape"); assert.ok(await page.isVisible("#panel") && !(await page.isVisible("#full-exit")), "Escape leaves");
      await page.click("#btn-full"); await page.click("#full-exit"); assert.ok(await page.isVisible("#panel"), "the exit button leaves");
      // a story opens the full view by itself, and its captions leave the scene free
      await page.locator("#ctl button", { hasText: "Hear the story" }).click(); await page.waitForFunction(() => document.body.classList.contains("full") && !document.getElementById("narration").hidden);
      await page.waitForFunction(() => document.body.classList.contains("idle") && document.getElementById("nar-bar").getBoundingClientRect().height < 1, null, { timeout: 30000 }); // the bar has folded away, however slow the machine
      const share = await page.evaluate(() => (innerHeight - document.getElementById("narration").getBoundingClientRect().top) / innerHeight); assert.ok(share > 0 && share < (h > w ? 0.3 : 0.38), w + "x" + h + " captions take " + share);
      await page.keyboard.press("Escape"); await page.waitForTimeout(700);
      const clear = await page.evaluate(() => { const a = document.getElementById("narration").getBoundingClientRect(), p = document.getElementById("panel").getBoundingClientRect(); return { story: window.LAB.ctx.narration.state.active, over: a.left < p.right - 1 && p.left < a.right - 1 && a.top < p.bottom - 1 && p.top < a.bottom - 1 }; }); assert.deepEqual(clear, { story: true, over: false }, w + "x" + h + " docked captions");
      await page.click("#nar-close"); assert.ok(!(await page.isVisible("#narration"))); assert.deepEqual(bad, [], w + "x" + h);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-248: overview uses a labelled point and the close camera sees a metre-scale hull", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 773, height: 337 }, reducedMotion: "reduce", locale: "en-US" });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    await page.goto(new URL("lab.html?low&exp=orbit&world=earth&lang=en", srv.url).href);
    await page.waitForFunction(() => window.LAB?.S.ready === "orbit" && LAB.S.set.labels.length, null, { timeout: 120000 });
    assert.equal(await page.locator("#tags span").first().textContent(), "Elytra");
    await page.locator("#ctl").getByRole("button", { name: "Track ship", exact: true }).first().click();
    await page.waitForFunction(() => LAB.S.set.foreground);
    const size = await page.evaluate(() => {
      const f = LAB.S.set.foreground, box = new THREE.Box3().setFromObject(f.scene);
      return [box.getSize(new THREE.Vector3()).x, f.camera.position.length()];
    });
    assert.ok(Math.abs(size[0] - 48) < .01 && Math.abs(size[1] - 124.8) < .01, JSON.stringify(size));
    await page.locator("#ctl").getByRole("button", { name: "Overview", exact: true }).first().click();
    await page.waitForFunction(() => !LAB.S.set.foreground && LAB.S.set.labels.length);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-250: the black hole scene: every preset and body runs without a shader fault, and the same moment of the film gives
   the same state whichever way it was reached. */
test("SKY-250: every hole, body and preset runs; scrubbing gives the same state both ways", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    const page = await browser.newPage({ viewport: { width: 683, height: 384 } }), bad = []; page.setDefaultTimeout(240000);
    page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error") bad.push(m.text().slice(0, 300)); });
    await page.goto(base + "lab.html?low&exp=hole"); await page.waitForFunction(() => window.LAB && window.LAB.S.ready === "hole");
    const at = async (s) => {
      await page.evaluate((s) => window.LAB.S.set.seek(s), s); const f = await page.evaluate(() => window.LAB.S.frames);
      await page.waitForFunction((f) => window.LAB.S.frames >= f + 3, f);
      return page.evaluate(() => { const n = window.LAB.S.set.now(); return { s: n.s, t: n.t, at: n.me.toArray(), len: n.len, torn: n.torn, disc: n.disc, spark: n.spark, probe: n.probe && [n.probe.r, n.probe.tau, n.probe.t] }; });
    };
    const pick = (label, value) => page.evaluate(([label, value]) => window.LAB.S.set.controls().find((c) => c.label && c.label.en === label).set(value), [label, value]);
    const run = async (name) => {
      const a = await at(20); await at(47); const b = await at(20); assert.deepEqual(b, a, name + ": the same both ways"); await at(58);
      assert.ok((await page.evaluate(() => window.LAB.S.set.read((v) => String(v)).lines.length)) >= 4, name + " has its numbers"); assert.deepEqual(bad, [], name);
    };
    for (const hole of ["stellar", "sgr", "m87"]) for (const what of ["star", "planet"]) { await pick("Black hole", hole); await pick("Throw", what); await run(hole + " " + what); }
    await pick("Black hole", "sgr"); for (const what of ["clock", "light"]) { await pick("Throw", what); await run(what); }
    for (const preset of ["tear", "fall", "circle", "rose"]) { await pick("Try", preset); await run(preset); }
    await pick("Try", "tear"); const moments = await page.$$eval("#tide-bar .tb-marks button", (b) => b.map((e) => e.dataset.mark)); assert.deepEqual(moments, ["approach", "rt", "closest", "stream", "half", "back", "strike", "disc", "fade"]);
    // the time line with the keyboard, and the sources
    await page.locator("#tide-bar .tb-seek").focus(); const before = await page.evaluate(() => window.LAB.S.set.state.s); await page.keyboard.press("ArrowRight"); await page.waitForFunction((v) => window.LAB.S.set.state.s > v, before);
    await page.click('#tide-bar [data-mark="closest"]'); await page.waitForFunction(() => Math.abs(window.LAB.S.set.now().t) < 1e-6);
    await page.click("#tide-bar .tb-src"); assert.match(await page.textContent("#tide-src"), /1206\.2350/); await page.keyboard.press("Escape"); assert.ok(!(await page.isVisible("#tide-src")));
    // another experiment takes the time line away with it
    await page.evaluate(() => window.LAB.open("drop")); await page.waitForFunction(() => window.LAB.S.ready === "drop"); assert.ok(!(await page.isVisible("#tide-bar")));
    assert.deepEqual(bad, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-174: the four films start without a fault", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    { const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), bad = []; page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error" && /shader|program/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
      for (const f of ["universe", "sun", "earth", "collide"]) { await page.goto(srv.url.replace(/[^/]*$/, "") + "films.html?low&film=" + f); await page.waitForFunction(() => window.FILMS && window.FILMS.frames > 3, null, { timeout: 90000 }); } assert.deepEqual(bad, []); await page.close(); }
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-251: the wormhole: three views, their controls, the flight through, and the sky in the mouth. */
for (const [w, h] of [[384, 677], [773, 337], [1366, 768]]) test("SKY-251: the wormhole's views and controls work at " + w + "x" + h, { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce" }), bad = []; page.setDefaultTimeout(180000);
    page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error" && /shader|program|webgl/i.test(m.text())) bad.push(m.text().slice(0, 300)); });
    await page.goto(base + "lab.html?low&exp=worm"); await page.waitForFunction(() => window.LAB && window.LAB.S.ready === "worm");
    const st = (k) => page.evaluate((key) => window.LAB.S.set.state[key], k), press = (re) => page.locator("#ctl button", { hasText: re }).first().evaluate((b) => b.click());
    const slide = (label, value) => page.evaluate(([l, v]) => { const i = [...document.querySelectorAll("#ctl input[type=range]")].find((x) => x.getAttribute("aria-label") === l); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); }, [label, value]);
    const frames = (n) => page.evaluate((k) => new Promise((ok) => { let i = 0; const f = () => (++i >= k ? ok() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const fits = () => page.evaluate(() => ({ wide: document.documentElement.scrollWidth, small: [...document.querySelectorAll("#ctl button, #ctl .chk")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent) }));
    /* from afar: the far sky stands in the middle of the mouth (the gas there is red or blue-green), ours around it */
    await frames(3);
    assert.equal(await st("view"), "far"); assert.match(await page.textContent("#big"), /bầu trời khác/);
    await slide("Khoảng cách tới miệng", 1.2); await frames(3); assert.ok(Math.abs((await st("l")) - (await st("a")) - 1.2) < 0.01, "the distance slider moves the eye");
    await slide("Chiều dài họng", 1); await frames(2); assert.ok(Math.abs((await st("a")) - 5) < 0.01, "long throat"); await slide("Chiều dài họng", 0); await frames(2); assert.ok((await st("a")) < 0.02, "short throat");
    await slide("Độ thoải của miệng", 1.2); await frames(2); assert.equal(await st("w"), 1.2); await slide("Độ thoải của miệng", 0.45); await slide("Chiều dài họng", 0.62);
    /* dragging turns the eye round the mouth, which stays ahead */
    const v0 = await page.evaluate(() => window.LAB.S.set.state.vhat.toArray());
    await page.mouse.move(w * 0.25, h * 0.3); await page.mouse.down(); await page.mouse.move(w * 0.25 + 90, h * 0.3 + 30, { steps: 4 }); await page.mouse.up(); await frames(30);
    const v1 = await page.evaluate(() => window.LAB.S.set.state.vhat.toArray()); assert.ok(Math.hypot(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]) > 0.2, "drag");
    assert.deepEqual((await fits()).small, []); assert.ok((await fits()).wide <= w);
    assert.equal(await page.locator("#ctl button", { hasText: /Bay xuyên/ }).count(), 1);
    const positionLabel = () => page.locator('#ctl input[aria-label="Vị trí trên đường bay"]').getAttribute("aria-valuetext");
    /* through: the main button flies in; the position slider and "look behind" work */
    await press("Bay xuyên qua"); assert.equal(await st("view"), "fly"); const l0 = await st("l"); await page.waitForFunction((l) => window.LAB.S.set.state.l < l - 0.3, l0);
    await press("Dừng lại"); const stopped = await st("l"); await frames(4); assert.equal(await st("l"), stopped, "stops where told");
    assert.equal(await positionLabel(), "phía xuất phát");
    await slide("Vị trí trên đường bay", 0); await frames(2); assert.ok(Math.abs(await st("l")) < 1e-6, "mid-throat"); assert.match(await page.textContent("#big"), /Trong họng/);
    assert.equal(await positionLabel(), "trong họng");
    await slide("Vị trí trên đường bay", 0.7); await frames(2); assert.match(await page.textContent("#big"), /phía bên kia/);
    await page.locator("#ctl .chk input").evaluate((c) => c.click()); await frames(3); assert.equal(await st("lookBack"), true); assert.ok(Math.abs((await st("turn")) - Math.PI) < 1e-6);
    assert.equal(await positionLabel(), "phía bên kia");
    await press("Bay về"); await page.waitForFunction((l) => window.LAB.S.set.state.l > l + 0.3, await st("l"));
    /* stopped inside, one looks round: the view turns and the sky's own axis stays */
    await page.locator("#ctl .chk input").evaluate((c) => c.click()); await slide("Vị trí trên đường bay", 0); await frames(30);
    const eye = () => page.evaluate(() => ({ axis: window.LAB.S.set.state.vhat.toArray(), look: window.LAB.cam.cam.getWorldDirection(window.LAB.S.set.state.vhat.clone()).toArray() }));
    const e0 = await eye(); await page.mouse.move(w * 0.25, h * 0.3); await page.mouse.down(); await page.mouse.move(w * 0.25 + 120, h * 0.3, { steps: 4 }); await page.mouse.up(); await frames(30); const e1 = await eye();
    assert.deepEqual(e1.axis, e0.axis, "the way stays"); assert.ok(Math.hypot(...e1.look.map((v, i) => v - e0.look[i])) > 0.2, "looks round");
    assert.deepEqual((await fits()).small, []); assert.ok((await fits()).wide <= w);
    /* the diagram: both ways are written, the short one shorter */
    await press("Sơ đồ"); await page.waitForFunction(() => window.LAB.S.set.state.shown === "map" && window.LAB.S.set.info.short > 0);
    const info = await page.evaluate(() => window.LAB.S.set.info); assert.ok(info.short < info.long, JSON.stringify(info)); assert.match(await page.textContent("#lines"), /Đường tắt/);
    await press("Cho đua lại"); await slide("Chiều dài họng", 1); await frames(3); assert.ok((await page.evaluate(() => window.LAB.S.set.info.short)) > info.short, "a longer throat, a longer short way");
    await press("Từ xa"); await page.waitForFunction(() => window.LAB.S.set.state.shown === "far"); await frames(3);
    assert.ok(await page.evaluate(() => { const s = window.LAB.S.set.state, d = window.LAB.cam.cam.getWorldDirection(s.vhat.clone()); return d.dot(s.vhat) < -0.999; }), "back from the drawing the mouth is ahead again");
    /* English */
    await page.click("#btn-more"); await page.click("#lang"); await page.keyboard.press("Escape"); await frames(2);
    assert.match((await page.textContent("#big")) + (await page.textContent("#ctl")), /Fly through/);
    assert.deepEqual(bad, []);
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-228: from the lab, its full view, a film and the films' list, one press leads to the star screen; never a loop between the lab and the films. */
test("SKY-228: the way back to the star screen is in sight everywhere", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    for (const [w, h] of [[360, 640], [384, 677], [773, 337], [1366, 768]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce" }), at = w + "x" + h; page.setDefaultTimeout(120000);
      const lab = () => page.waitForFunction(() => window.LAB && window.LAB.S.ready);
      const free = (sel) => page.evaluate((q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 43.5 && r.left >= 0 && r.right <= innerWidth && e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }, sel);
      // a full view that has gone quiet shows its buttons again when the mouse moves; pressed at once, since a slow machine lets it go quiet once more
      const home = async (sel) => { await page.mouse.move(w / 2, h / 2 + Math.random() * 40); assert.ok(await free(sel), at + " " + sel + " is in sight"); const b = await page.locator(sel).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.waitForURL(/(\/|index\.html)$/, { waitUntil: "commit" }); };
      await page.goto(base + "lab.html?low"); await lab(); assert.equal(await page.textContent("#home"), "Màn chính"); await home("#home");
      await page.goto(base + "lab.html?low"); await lab(); await page.click("#btn-full"); await home("#full-home");
      // lab, then a film, then the lab again: the house still leads out, not back to the film
      await page.goto(base + "films.html?low&film=universe&from=lab"); await page.waitForFunction(() => window.FILMS && window.FILMS.ready === "universe");
      assert.ok(await free("#sky"), at + " in a film"); await page.click("#back"); assert.ok(await free("#pick-sky") && await free("#home"), at + " in the list");
      await page.click("#home"); await page.waitForURL(/lab\.html/); await lab(); await home("#home");
      await page.goto(base + "films.html?low&film=universe"); await page.waitForFunction(() => window.FILMS && window.FILMS.ready === "universe"); await page.click("#btn-full"); await home("#full-home");
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-229: every station of the spacecraft workshop opens from its tab, in both languages, with its words and its story. */
for (const [w, h] of [[384, 677], [773, 337], [1366, 768]]) test("SKY-229: the seven stations of the spacecraft workshop run at " + w + "x" + h, { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    const page = await browser.newPage({ viewport: { width: w, height: h }, reducedMotion: "reduce" }), bad = []; page.setDefaultTimeout(240000);
    page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (m.type() === "error") bad.push(m.text().slice(0, 300)); });
    await page.goto(base + "lab.html?low&exp=ship"); await page.waitForFunction(() => window.LAB && window.LAB.S.ready === "ship");
    const ids = await page.$$eval("#stations [data-station]", (b) => b.map((e) => e.dataset.station)); assert.deepEqual(ids, ["anatomy", "material", "future", "fea", "cfd", "heal", "make"]);
    for (const lang of ["vi", "en"]) {
      if (lang === "en") { await page.click("#btn-more"); await page.click("#lang"); await page.keyboard.press("Escape"); }
      for (const id of ids) {
        await page.evaluate((i) => document.querySelector(`#stations [data-station="${i}"]`).click(), id); const at = [w, h, lang, id].join(" ");
        await page.waitForFunction((i) => window.LAB.S.ready === "ship" && window.LAB.S.set.state.station === i && window.LAB.S.set.stations.get() === i && document.querySelector("#ctl button"), id); await page.waitForTimeout(600);
        const big = await page.textContent("#big"); assert.ok(big.length > 5, at); if (lang === "en") assert.doesNotMatch(big + (await page.textContent("#ctl")), /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/i, at);
        const m = await page.evaluate(() => { const r = [...document.querySelectorAll("#ctl button")].find((b) => /Nghe kể chuyện|Hear the story/.test(b.textContent)).getBoundingClientRect(), p = document.getElementById("panel").getBoundingClientRect(); return { in: r.bottom <= p.bottom + 1 && r.top >= p.top, box: [r.top, r.bottom, p.top, p.bottom], wide: document.documentElement.scrollWidth, small: [...document.querySelectorAll("#panel button, #panel .chk")].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent) }; });
        assert.ok(m.in && m.wide <= w, at + JSON.stringify(m)); assert.deepEqual(m.small, [], at);
      }
    }
    assert.deepEqual(bad, []);
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-226: the four films from the lab's menu and from the tools; captions stay small, the view can be full, nothing is black. */
test("SKY-226: the life cycles open from the lab's menu; captions fit, full view works, no sampled moment is black", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    const page = await browser.newPage({ viewport: { width: 384, height: 677 } }), bad = []; page.on("pageerror", (e) => bad.push(String(e))); page.setDefaultTimeout(120000);
    for (const film of ["universe", "sun", "earth", "collide"]) {
      await page.setViewportSize({ width: 384, height: 677 }); await page.goto(base + "lab.html?low"); await page.waitForFunction(() => window.LAB && window.LAB.S.ready, null, { timeout: 90000 });
      await page.click("#exp-title"); assert.deepEqual(await page.$$eval("#tabs .mhead", (h) => h.map((e) => e.textContent)), ["Thí nghiệm", "Vòng đời"]);
      await page.click(`#tabs [data-life="${film}"]`); await page.waitForURL(new RegExp(`films\\.html\\?.*film=${film}.*from=lab`)); await page.waitForFunction((f) => window.FILMS && window.FILMS.ready === f, film, { timeout: 120000 });
      assert.equal(await page.evaluate(() => window.FILMS.S.on), false, "ready to play, not playing");
      assert.equal(await page.isVisible("#fly"), false);
      for (const [w, h, most, idle] of [[384, 677, 0.34, 0.3], [773, 337, 0.42, 0.38]]) {
        await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(800);
        const got = await page.evaluate(() => {
          const F = window.FILMS, n = document.getElementById("narration"), share = () => (innerHeight - n.getBoundingClientRect().top) / innerHeight, settle = () => n.getAnimations({ subtree: true }).forEach((a) => a.finish());
          let full = 0, folded = 0, over = 0;
          for (let i = 0; i < F.S.film.chapters.length; i++) {
            const c = F.S.film.chapters, a = c[i][0], b = i + 1 < c.length ? c[i + 1][0] : F.S.film.dur;
            for (const k of [0.15, 0.5, 0.85]) {
              F.seek(a + (b - a) * k); settle(); full = Math.max(full, share()); if (n.getBoundingClientRect().top < document.getElementById("head").getBoundingClientRect().bottom) over++;
              document.body.classList.add("idle"); settle(); folded = Math.max(folded, share()); document.body.classList.remove("idle"); settle();
            }
          }
          return { full, folded, over };
        });
        assert.ok(got.full <= most && got.folded <= idle && !got.over, film + " " + w + "x" + h + " " + JSON.stringify(got));
      }
      await page.setViewportSize({ width: 384, height: 677 });
      await page.click("#btn-full"); assert.ok(!(await page.isVisible("#top")) && await page.isVisible("#full-exit") && await page.isVisible("#clock"), "full view"); await page.click("#full-exit"); assert.ok(await page.isVisible("#top"));
      // eight moments, away from the fades at the ends of the chapters; the universe ends in the dark on purpose
      await page.addStyleTag({ content: "#top, #head, #narration, #tags { visibility: hidden !important; }" });
      for (let k = 0; k < 8; k++) {
        const t = await page.evaluate(([k, film]) => {
          const F = window.FILMS, c = F.S.film.chapters; let t = (k + 0.5) / 8 * F.S.film.dur, i = 0; while (i + 1 < c.length && c[i + 1][0] <= t) i++;
          const a = c[i][0], b = i + 1 < c.length ? c[i + 1][0] : F.S.film.dur; t = Math.min(b - 2, Math.max(a + 2, t));
          if (film === "universe" && i === c.length - 1) return null;
          F.seek(t); return t;
        }, [k, film]);
        if (t == null) continue;
        await page.waitForTimeout(500);
        const png = (await page.screenshot({ timeout: 120000 })).toString("base64");
        const mean = await page.evaluate(async (png) => { const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode(); const c = document.createElement("canvas"); c.width = 96; c.height = 170; const g = c.getContext("2d"); g.drawImage(img, 0, 0, 96, 170); const d = g.getImageData(0, 0, 96, 170).data; let n = 0, max = 0; for (let i = 0; i < d.length; i += 4) { const v = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n += v; max = Math.max(max, v); } return { mean: n / (d.length / 4), max }; }, png);
        console.log(`SKY-226 ${film} t=${t.toFixed(1)} mean ${mean.mean.toFixed(1)} max ${mean.max.toFixed(0)}`);
        assert.ok(mean.mean > 1 && mean.max > 60, `${film} is black at ${t.toFixed(1)} s: ${JSON.stringify(mean)}`);
      }
    }
    assert.deepEqual(bad, []); await page.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-226: the tools hold the same five life cycles, on a small phone too", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } }), bad = []; page.on("pageerror", (e) => bad.push(String(e))); page.setDefaultTimeout(120000);
    await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); } catch (_) {} });
    const tool = async (id) => { await page.goto(srv.url); await page.waitForTimeout(1200); await page.click("#btn-toggle-tools"); await page.click("#tl-life-" + id); };
    for (const film of ["universe", "sun", "earth", "collide"]) { await tool(film); await page.waitForURL(new RegExp(`films\\.html\\?film=${film}`)); await page.waitForFunction((f) => window.FILMS && window.FILMS.ready === f, film, { timeout: 120000 }); }
    await tool("star"); await page.waitForSelector("#life-modal:not(.hidden)");
    await page.goto(srv.url.replace(/[^/]*$/, "") + "index.html?life=1"); await page.waitForSelector("#life-modal:not(.hidden)");
    assert.deepEqual(bad, []); await page.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-226: the life of a star is a live picture: context released every time, still under reduced motion, 2D without WebGL", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const open = async ({ noGl = false, reducedMotion = "no-preference" } = {}) => {
    const page = await browser.newPage({ viewport: { width: 384, height: 677 }, reducedMotion }), bad = [];
    page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (/star-life-view|WebGL contexts/i.test(m.text())) bad.push(m.text()); });
    page.setDefaultTimeout(120000);
    await page.addInitScript((off) => {
      try { localStorage.setItem("skw_firstrun_v1", "1"); } catch (_) { /* no storage */ }
      const get = HTMLCanvasElement.prototype.getContext; window.__lifeGl = [];
      HTMLCanvasElement.prototype.getContext = function (type, o) {
        if (this.id !== "life-gl") return get.call(this, type, o);
        const gl = off ? null : get.call(this, type, o); if (gl) window.__lifeGl.push(gl); return gl;
      };
    }, noGl);
    await page.goto(srv.url); await page.waitForTimeout(1500);
    await page.evaluate(() => window.__skyDebug.openDetail("Betelgeuse"));
    await page.click("#det-btn-life"); await page.waitForSelector("#life-modal:not(.hidden)");
    return { page, bad };
  };
  const state = (page) => page.evaluate(() => ({ canvases: document.querySelectorAll("#life-gl").length, live: window.SkyStarLifeView.live, made: window.__lifeGl.length, held: window.__lifeGl.filter((g) => !g.isContextLost()).length }));
  try {
    const { page, bad } = await open();
    await page.waitForSelector("#life-gl", { state: "attached" });
    for (let i = 0; i < 20; i++) {
      await page.evaluate(() => document.getElementById("btn-close-life").click());
      await page.evaluate(() => document.getElementById("det-btn-life").click());
    }
    assert.deepEqual(await state(page), { canvases: 1, live: 1, made: 21, held: 1 });
    const lit = await page.locator("#life-canvas").screenshot(); await page.waitForTimeout(900);
    assert.ok(!lit.equals(await page.locator("#life-canvas").screenshot()), "it moves");
    // the preview of another star still ends under its lock, over the live picture
    await page.evaluate(() => { document.getElementById("btn-close-life").click(); window.__skyDebug.openDetail("Sirius"); });
    await page.click("#det-btn-life"); await page.click("#btn-life-play");
    await page.waitForSelector("#life-lock:not(.hidden)");
    await page.evaluate(() => document.getElementById("btn-close-life").click());
    assert.deepEqual([(await state(page)).canvases, (await state(page)).held], [0, 0], "nothing left after closing");
    assert.deepEqual(bad, []); await page.close();

    const still = await open({ reducedMotion: "reduce" });
    await still.page.waitForSelector("#life-gl", { state: "attached" }); await still.page.waitForTimeout(600);
    // the surface map of a giant arrives once, after the page; the sky behind the frame may shift its edge by one level in 255
    const moved = async (page) => {
      const shot = async () => (await page.locator("#life-canvas").screenshot()).toString("base64"), a = await shot(); await page.waitForTimeout(900);
      return page.evaluate(async (pair) => {
        const px = await Promise.all(pair.map(async (png) => { const i = new Image(); i.src = "data:image/png;base64," + png; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; }));
        let n = 0; for (let i = 0; i < px[0].length; i++) if (Math.abs(px[0][i] - px[1][i]) > 2) n++; return n;
      }, [a, await shot()]);
    };
    await still.page.waitForLoadState("networkidle"); await still.page.waitForTimeout(1500);
    assert.equal(await moved(still.page), 0, "a still picture under reduced motion");
    await still.page.emulateMedia({ reducedMotion: "no-preference" }); await still.page.evaluate(() => { document.getElementById("btn-close-life").click(); document.getElementById("det-btn-life").click(); });
    await still.page.waitForTimeout(1500); assert.ok(await moved(still.page) > 100, "the same measure sees a moving picture");
    assert.deepEqual(still.bad, []); await still.page.close();

    const flat = await open({ noGl: true }); await flat.page.waitForTimeout(1500);
    assert.equal(await flat.page.locator("#life-gl").count(), 0);
    assert.ok(await flat.page.evaluate(() => { const c = document.getElementById("life-canvas"); return c.getContext("2d").getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] > 200; }), "the 2D star is drawn");
    assert.deepEqual(flat.bad, []); await flat.page.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-175: the flight page can put its numbers on the windscreen, and the ship's AI writes what it says", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), bad = []; page.on("pageerror", (e) => bad.push(String(e))); await page.goto(srv.url.replace(/[^/]*$/, "") + "explore.html?lang=vi&world=mars&site=0");
    await page.waitForFunction(() => window.EXPLORE && window.EXPLORE.ready && window.EXPLORE.frames > 2, null, { timeout: 180000 }); if (await page.locator("#start").isVisible()) await page.locator("#start").click();
    await page.waitForFunction(() => document.getElementById("say").textContent.trim().length > 5, null, { timeout: 180000 });
    await page.keyboard.press("h"); await page.waitForFunction(() => window.EXPLORE.view === "glass" && document.body.classList.contains("glasson"), null, { timeout: 60000 });
    await page.evaluate(() => window.SkyBack.back()); assert.equal(await page.evaluate(() => window.EXPLORE.view), "full"); assert.deepEqual(bad, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-177: the ways in: Explore on a nebula in 3D view, the button beside its photograph, and the one in the gallery", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    for (const [w, h] of [[412, 900], [1366, 768]]) {
      const { page, errors } = await openDso(browser, srv.url, { w, h }); await page.route(/\/nebula\.html/, (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>nebula</title>" }));
      const gallery = async () => { await page.waitForFunction(() => window.__skyDebug, null, { timeout: 60000 }); await page.click("#btn-chip-more"); await page.click("#btn-chip-nebulae"); await page.waitForSelector("#dso-gallery .dso-tile"); };
      await gallery(); const b = await page.evaluate(() => { const r = document.getElementById("dso-fly-any").getBoundingClientRect(); return { h: r.height, in: r.left >= 0 && r.right <= innerWidth + 1, pressed: document.getElementById("dso-fly-any").getAttribute("aria-pressed") }; }); assert.ok(b.h >= 44 && b.in && b.pressed === null, JSON.stringify(b));
      await page.click('.dso-tile[data-id="M57"]'); await page.waitForSelector("#det-photo img"); assert.equal(await page.locator("#dso-fly").count(), 0, "no way into one without a scene");
      await page.goto(srv.url); await gallery(); await page.click('.dso-tile[data-id="M42"]'); await page.waitForSelector("#dso-fly"); await page.click("#dso-fly"); await page.waitForURL(/nebula\.html\?id=M42$/, { timeout: 15000 });
      await page.goto(srv.url); await gallery(); await page.click("#dso-fly-any"); await page.waitForURL(/nebula\.html$/, { timeout: 15000 });
      await page.goto(srv.url); await page.waitForFunction(() => window.__skyDebug, null, { timeout: 60000 }); await page.evaluate(() => window.__skyDebug.openOrbit("M42")); await page.waitForTimeout(1200); await page.evaluate(() => document.getElementById("btn-explore").click()); await page.waitForURL(/nebula\.html\?id=M42$/, { timeout: 15000 });
      assert.deepEqual(errors, []); await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-177: a nebula opens as gas one can fly through, by itself or by hand, on a PC and a phone", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    for (const [w, h, touch, lang] of [[1280, 720, false, "vi"], [390, 844, true, "vi"], [844, 390, true, "en"]]) {
      const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), bad = []; page.on("pageerror", (e) => bad.push(String(e))); page.on("console", (m) => { if (/THREE\.WebGLProgram|GL_INVALID/.test(m.text())) bad.push(m.text().slice(0, 300)); });
      await page.goto(srv.url.replace(/[^/]*$/, "") + "nebula.html?low&fixed&id=M1&lang=" + lang); await page.waitForFunction(() => window.NEBULA && window.NEBULA.S.ready === "M1" && window.NEBULA.S.frames > 2, null, { timeout: 180000 });
      // the block of gas is really painted: a target the graphics card refuses leaves it empty and the sky black
      const mean = await page.evaluate(() => { const N = window.NEBULA, r = N.cam.r, gl = r.getContext(), t = N.cloud.rt, b = new Uint8Array(t.width * t.height * 4); r.setRenderTarget(t, t.depth >> 1); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.readPixels(0, 0, t.width, t.height, gl.RGBA, gl.UNSIGNED_BYTE, b); r.setRenderTarget(null); let s = 0; for (const v of b) s += v; return ok ? s / b.length : -1; }); assert.ok(mean > 1, "gas " + mean);
      const lay = await page.evaluate(() => { const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, hit = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1, out = [], bs = ["home", "sound", "eye", "lang", "auto", "back", "ahead"].map((i) => document.getElementById(i)); for (const b of bs) { const r = box(b); if (r[0] < 0 || r[1] < 0 || r[2] > innerWidth + 1 || r[3] > innerHeight + 1) out.push(b.id + " outside"); if (r[2] - r[0] < 44 || r[3] - r[1] < 44) out.push(b.id + " small"); for (const c of bs) if (c !== b && hit(r, box(c))) out.push(b.id + " on " + c.id); if (hit(r, box(document.getElementById("info")))) out.push(b.id + " on text"); } return out; }); assert.deepEqual(lay, []);
      assert.equal(await page.evaluate(() => window.NEBULA.S.auto), true); const z = await page.evaluate(() => window.NEBULA.S.pos.length()); await page.locator("#ahead").dispatchEvent("pointerdown", { pointerId: 1 }); await page.waitForFunction((z) => window.NEBULA.S.auto === false && Math.abs(window.NEBULA.S.pos.length() - z) > 0.01, z, { timeout: 60000 }); await page.locator("#ahead").dispatchEvent("pointerup", { pointerId: 1 });
      await page.locator("#eye").click(); assert.equal(await page.evaluate(() => document.body.classList.contains("clean")), true); await page.evaluate(() => window.SkyBack.back()); assert.equal(await page.evaluate(() => document.body.classList.contains("clean")), false); assert.deepEqual(bad, []); await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-180: the journey flies in both modes; a knock in Challenge cracks the hull, says which side, and Back pauses first", { skip, timeout: 240000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    const errors = [];
    page.setDefaultTimeout(150000);   // drawn on the CPU here: a frame takes a second or more, and a click waits for several
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("requestfailed", (r) => errors.push("failed: " + r.url()));
    await page.addInitScript(() => localStorage.setItem("skyward_lang_v1", "vi"));
    await page.goto(new URL("journey.html?ch=dino", srv.url).href);
    await page.waitForFunction(() => window.__journey && window.__journey.ready, null, { timeout: 120000 });
    const small = await page.evaluate(() => [...document.querySelectorAll("#start button, #start a")].filter((b) => !b.hidden && b.getBoundingClientRect().height < 43.5).map((b) => b.id));
    assert.deepEqual(small, [], "every choice on the start card is finger sized");
    await page.getByRole("button", { name: "Thử thách" }).click();
    await page.waitForFunction(() => document.getElementById("start").hidden);
    await page.evaluate(() => window.__journey.hit("left", 1));
    await page.waitForFunction(() => /bên trái/.test(document.body.innerText), null, { timeout: 150000 });
    assert.equal(await page.evaluate(() => window.SkyBack.back()), true);
    await page.waitForFunction(() => !document.getElementById("hold").hidden);
    assert.match(page.url(), /journey\.html/, "the first Back only pauses");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-180: the journey asks which chapter, and the hollow Earth chapter loads, flies and says that science ruled the idea out", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, serviceWorkers: "block" }), errors = [];
    page.setDefaultTimeout(150000);   // drawn on the CPU here: a frame takes a second or more, and a click waits for several
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
    await page.addInitScript(() => localStorage.setItem("skyward_lang_v1", "vi"));
    await page.goto(new URL("journey.html", srv.url).href);
    await page.getByText("Trái Đất rỗng").first().click();
    await page.waitForURL(/ch=hollow/);
    await page.waitForFunction(() => window.__journey && window.__journey.ready, null, { timeout: 180000 });
    await page.getByRole("button", { name: "Thử thách" }).click();
    await page.waitForFunction(() => document.getElementById("start").hidden);
    await page.evaluate(() => window.__journey.seek(165));
    await page.waitForFunction(() => /đã bị bác/.test(document.getElementById("clock").innerText), null, { timeout: 60000 });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-182: the wormhole chapter loads, draws every scene without an error and calls the wormhole a hypothesis", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, serviceWorkers: "block" }), errors = [];
    page.setDefaultTimeout(150000);   // drawn on the CPU here: a frame takes a second or more, and a click waits for several
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
    await page.addInitScript(() => localStorage.setItem("skyward_lang_v1", "vi"));
    await page.goto(new URL("journey.html?ch=worm", srv.url).href);
    await page.waitForFunction(() => window.__journey && window.__journey.ready, null, { timeout: 180000 });
    await page.getByRole("button", { name: "Ngắm cảnh" }).click();
    await page.waitForFunction(() => document.getElementById("start").hidden);
    await page.evaluate(() => window.__journey.seek(53));
    await page.waitForFunction(() => /Giả thuyết/.test(document.getElementById("clock").innerText), null, { timeout: 60000 });
    for (const t of [20, 68, 100, 140, 158, 190, 236]) {
      await page.evaluate((t) => window.__journey.seek(t), t); await page.waitForTimeout(1200);
      const lit = await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const v = document.getElementById("view"), c = document.createElement("canvas"); c.width = 64; c.height = 30; window.__journey.frame && window.__journey.frame(); const g = c.getContext("2d"); g.drawImage(v, 0, 0, 64, 30); const d = g.getImageData(0, 0, 64, 30).data; const seen = new Set(); for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); ok(seen.size); })));
      assert.ok(lit > 12, "second " + t + " is a real picture: " + lit + " colours");
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-181: with the glass HUD on, tilting the phone climbs, dives and turns, and level is how it was held", { skip, timeout: 400000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), page = await ctx.newPage(), errors = [];
    await ctx.grantPermissions(["accelerometer", "gyroscope", "magnetometer"]);
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(new URL("explore.html?world=mars", srv.url).href);
    await page.waitForFunction(() => window.EXPLORE && window.EXPLORE.ready, null, { timeout: 180000 });
    const held = (beta, gamma) => page.evaluate(([beta, gamma]) => { clearInterval(window.__held); const a = (screen.orientation && screen.orientation.angle) || 0, side = a === 90 || a === 270; window.__held = setInterval(() => window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", side ? { alpha: 0, beta: gamma, gamma: (a === 90 ? -1 : 1) * beta } : { alpha: 0, beta, gamma })), 16); }, [beta, gamma]);
    const steer = () => page.evaluate(() => ({ x: window.EXPLORE.flight.input.x, y: window.EXPLORE.flight.input.y }));
    await held(60, 0); await page.waitForTimeout(400);
    await page.evaluate(() => { const h = document.getElementById("start"); if (!h.hidden) h.click(); });
    await page.evaluate(() => window.EXPLORE.setView("glass")); await page.waitForTimeout(1500);
    assert.ok(Math.abs((await steer()).y) < 0.05, "held still, the ship flies level");
    await held(45, 0); await page.waitForFunction(() => window.EXPLORE.flight.input.y < -0.3, null, { timeout: 30000 });
    await held(75, 0); await page.waitForFunction(() => window.EXPLORE.flight.input.y > 0.3, null, { timeout: 30000 });
    await page.evaluate(() => window.EXPLORE.setView("full")); await page.waitForFunction(() => window.EXPLORE.flight.input.y === 0, null, { timeout: 30000 });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-178: the orb sits in the middle of the tabs and asks what to do, and a phone's rail reads bottom-right", { skip, timeout: 240000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch();
  // a recogniser that only counts its starts and hears what the test says
  const fake = () => {
    const V = (window.__voice = { starts: 0, rec: null });
    class Rec { start() { V.starts++; V.rec = this; } stop() { setTimeout(() => this.onend && this.onend(), 10); } abort() {} }
    window.SpeechRecognition = window.webkitSpeechRecognition = Rec;
  };
  try {
    const errors = [];
    const open = async (w, h, lang, mobile, speech = fake) => {
      const page = await (await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block" })).newPage();
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript((l) => { window.SKYWARD_API_BASE = "https://api.e2e.invalid"; localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_lang_v1", l); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false })); }, lang);
      await page.addInitScript(speech);
      await page.route("https://api.e2e.invalid/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
      await page.goto(srv.url);
      await page.waitForFunction(() => window.__skyDebug, null, { timeout: 60000 });
      return page;
    };
    const rects = (page, ids) => page.evaluate((list) => Object.fromEntries(list.map((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [id, r.width ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, w: r.width, h: r.height } : null]; })), ids);
    const starts = (page) => page.evaluate(() => window.__voice.starts);
    for (const [w, h, lang] of [[412, 780, "en"], [360, 640, "vi"], [320, 568, "vi"]]) {
      const page = await open(w, h, lang, true), size = w + "x" + h + " " + lang, title = lang === "vi" ? "Bạn muốn làm gì?" : "What would you like to do?";
      await page.evaluate(() => window.__skyDebug.setMode("dome2d"));
      await page.waitForTimeout(900);
      const bar = await page.evaluate(() => {
        const nav = document.getElementById("app-bottom-nav"), kids = [...nav.children];
        return {
          hasOrb: !!document.getElementById("btn-ask"),
          tabs: kids.map((t) => t.dataset.tab),
          cut: [...nav.querySelectorAll(".nav-btn > span:last-child")].filter((s) => s.scrollWidth > s.clientWidth).map((s) => s.textContent),
        };
      });
      assert.equal(bar.hasOrb, false, size + " glowing orb removed");
      assert.deepEqual(bar.tabs, ["sky", "universe", "eastern", "news", "settings"], size);
      assert.deepEqual(bar.cut, [], size);
      assert.ok((await overflowX(page)) <= 0, size);
      assert.equal(await page.isVisible("#voice-mic-search"), true, size);
      assert.equal(await page.isVisible("#btn-help-chat"), true, size);
      const r = await rects(page, ["sky-hud-status-row", "btn-mode-pick", "btn-toggle-tools", "btn-toggle-timemachine", "btn-immersive"]);
      assert.ok(r["sky-hud-status-row"].bottom <= r["btn-mode-pick"].top, size + " " + JSON.stringify(r));
      if (w >= 360) {
        const [l, t, e] = [r["btn-toggle-tools"], r["btn-toggle-timemachine"], r["btn-immersive"]];
        assert.ok(l.bottom <= t.top && t.bottom <= e.top, size + " " + JSON.stringify(r));
        assert.ok(Math.abs(l.right - e.right) <= 1 && Math.abs(t.right - e.right) <= 1, size + " " + JSON.stringify(r));
      }
      // the mode menu opens under its button and lies over what is below
      await page.tap("#btn-mode-pick");
      const menu = await page.evaluate(() => { const m = document.getElementById("mode-menu"), r = m.getBoundingClientRect(), b = document.getElementById("btn-mode-pick").getBoundingClientRect(), on = document.elementFromPoint(r.left + 30, r.top + 20); return { under: r.top >= b.bottom, onTop: m.contains(on) }; });
      assert.deepEqual(menu, { under: true, onTop: true }, size);
      await page.tap("#btn-mode-pick");
      // classic person-icon helper opens Hỏi đáp directly
      await page.tap("#btn-help-chat");
      assert.ok(await page.isVisible("#help-chat"), size);
      const f = await rects(page, ["help-send", "help-close"]);
      for (const id of ["help-send", "help-close"]) assert.ok(f[id].w >= 44 && f[id].h >= 44, size + " " + id + " " + JSON.stringify(f));
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("help-input")).fontSize), "16px", size);
      await page.tap("#help-close");
      // voice mic beside search bar asks privacy notice before starting
      await page.tap("#voice-mic-search");
      assert.equal((await page.textContent("#voice-title")).trim(), title, size);
      assert.ok(await page.isVisible("#voice-title") && await page.isVisible("#voice-privacy"), size);
      assert.equal(await starts(page), 0, size);
      const [vb, nb] = [(await rects(page, ["voice-bar"]))["voice-bar"], (await rects(page, ["app-bottom-nav"]))["app-bottom-nav"]];
      assert.ok(vb.bottom <= nb.top && vb.top >= 0, size + " " + JSON.stringify([vb, nb]));
      await page.tap("#voice-start");
      assert.equal(await starts(page), 1, size);
      await page.tap("#voice-close");
      if (w === 412) {
        const views = [["cockpit3d", () => window.__skyDebug.setMode("cockpit3d")], ["orbit3d", () => window.__skyDebug.openOrbit("Mars")], ["system3d", () => window.__skyDebug.openSystem({})]];
        for (const [name, go] of views) {
          await page.evaluate(go);
          await page.waitForTimeout(900);
          await page.evaluate(() => { const s = document.getElementById("cockpit-route-sheet"); if (!s.classList.contains("hidden")) document.getElementById("btn-close-route").click(); });
          await soon(async () => {
            const v = await page.evaluate(() => {
              const box = (e) => e.getBoundingClientRect(), eye = box(document.getElementById("btn-immersive")), rk = box(document.getElementById("sky-zoom-rocker"));
              const others = [...document.querySelectorAll("#sky-right-rail button")].filter((b) => b.id !== "btn-immersive" && b.getClientRects().length).map((b) => ({ id: b.id, r: box(b) }));
              const sc = box(document.getElementById("sky-rail-scroll"));
              return { eye: { top: eye.top, bottom: eye.bottom, right: eye.right }, rkTop: rk.top, scBottom: sc.bottom, low: others.filter((o) => o.r.top < sc.bottom && Math.min(o.r.bottom, sc.bottom) > eye.top).map((o) => o.id), right: others.filter((o) => o.r.right > eye.right + 1).map((o) => o.id) };
            });
            assert.ok(v.scBottom <= v.eye.top && v.eye.bottom <= v.rkTop && !v.low.length && !v.right.length, size + " " + name + " " + JSON.stringify(v));
          });
        }
      }
      await page.context().close();
    }
    // no speech recognition: the question, why, and typing
    const none = await open(360, 640, "vi", true, () => { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; });
    await none.tap("#voice-mic-search");
    assert.ok(await none.isVisible("#voice-title") && await none.isVisible("#voice-type"));
    assert.match(await none.textContent("#voice-heard"), /chưa nhận được giọng nói/);
    assert.equal(await none.isVisible("#search-drawer"), false);
    await none.context().close();
    const pc = await open(1366, 768, "en", false);
    assert.equal(await pc.locator("#btn-ask").count(), 0);
    for (const id of ["btn-help-chat", "voice-mic-search"]) assert.ok(await pc.evaluate((i) => { const e = document.getElementById(i); return !!e.closest("#sky-search-bar-wrap") && e.getClientRects().length > 0; }, id), id);
    assert.equal((await rects(pc, ["app-bottom-nav"]))["app-bottom-nav"].w, 500);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

async function boardAndLaunch(page){
  await page.waitForSelector("#board");
  assert.equal(await page.isVisible("#map"),false);
  assert.equal(await page.isVisible("#ignite"),false);
  await page.tap("#board");
  await page.tap("#ignite");
  await page.tap("#advance");
  await page.waitForFunction(()=>document.querySelector("#location").textContent.length>0);
}

test("SKY-185: interstellar map cancels, plots, jumps to a nebula and returns to Earth", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: {width:390,height:844}, hasTouch:true, reducedMotion:"reduce", serviceWorkers:"block" });
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400) errors.push(r.url())});
    page.on("console",m=>{if(m.type()==="error") errors.push(m.text())});
    await page.goto(new URL("starflight.html?lang=vi", srv.url).href);
    await page.waitForSelector("#loading",{state:"hidden"});
    assert.equal(await page.textContent("#location"),"Trái Đất");
    await page.tap("#map");
    await page.tap("#clouds");
    await page.tap("[data-id=M42]");
    await page.tap("#atlas .close");
    assert.equal(await page.textContent("#location"),"Trái Đất");
    await page.tap("#map");
    await page.tap("#clouds");
    await page.tap("[data-id=M42]");
    assert.equal(await page.inputValue("#vessel"),"pelagos");
    await page.selectOption("#vessel","nautilus");
    assert.ok(await page.isDisabled("#jump") && await page.isDisabled("#fly"));
    await page.selectOption("#vessel","pelagos");
    await page.tap("#jump");
    await page.waitForFunction(()=>document.querySelector("#location").textContent.includes("M42"));
    await page.waitForFunction(()=>performance.getEntriesByType("resource").some(r=>r.name.includes("M42-m.webp")&&r.responseEnd));
    await page.setViewportSize({width:844,height:390});
    await page.tap("#map");
    await page.tap("#stars");
    await page.tap("[data-id=earth]");
    await page.tap("#jump");
    await page.waitForFunction(()=>document.querySelector("#location").textContent==="Trái Đất");
    await page.tap("#options");
    assert.ok(await page.isVisible("#surface"));
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-187: ASTRA asks first, records two observations and waits for explicit speech input", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:768,height:420},hasTouch:true,reducedMotion:"reduce",serviceWorkers:"block"});
    const errors=[];
    page.setDefaultTimeout(120000);
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
    await page.addInitScript(()=>{
      window.micCount=0;
      window.SpeechRecognition=class {
        start(){
          window.micCount++;
          const result=[{transcript:"Proxima",confidence:1}];
          result.isFinal=true;
          setTimeout(()=>{this.onresult({results:[result]});this.onend()},60);
        }
        stop(){}
        abort(){}
      };
    });
    await page.goto(new URL("starflight.html?lang=vi",srv.url).href);
    await page.waitForSelector("#loading",{state:"hidden"});
    for(const star of ["Proxima Centauri","Sirius"]){
      await page.tap("#accept");
      assert.ok((await page.innerText("#destination")).includes(star));
      await page.tap("#jump");
      await page.waitForFunction(id=>document.querySelector("#location").textContent===id,star);
      assert.match(await page.innerText("#mode"),star==="Sirius"?/mobula/i:/nautilus/i);
      await page.tap("#scan");
      await page.waitForFunction(()=>document.querySelector("#scan").textContent==="Đã quét");
    }
    await page.reload();
    await page.waitForSelector("#loading",{state:"hidden"});
    await page.tap("#options");
    assert.match(await page.innerText("#logTitle"),/1\/3/);
    await page.tap("#askTitle");
    await page.fill("#question","M42 cách bao xa?");
    await page.tap("#submit");
    assert.match(await page.innerText("#response"),/M42/);
    assert.equal(await page.evaluate(()=>window.micCount),0);
    await page.tap("#mic");
    await page.waitForFunction(()=>document.querySelector("#response").textContent.includes("Proxima"));
    assert.equal(await page.evaluate(()=>window.micCount),1);
    await page.tap("#askMap");
    assert.equal(await page.innerText("#destination"),"Proxima Centauri");
    await page.tap("#atlas .close");
    assert.equal(await page.textContent("#location"),"Sirius");
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-188: external view loads on demand, keeps the destination and recovers from a missing hull", {skip,timeout:240000},async()=>{
  const srv=await serveRepo(), browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,serviceWorkers:"block"});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
    let requests=0;
    await page.route("**/fleet/pelagos*.skm",route=>{
      requests++;
      // The first download has corrupt content. A second request gets the original model.
      return requests===1?route.fulfill({status:200,body:"unavailable"}):route.continue();
    });
    await page.goto(new URL("starflight.html?lang=vi&full=1",srv.url).href);
    await boardAndLaunch(page);
    await page.waitForSelector("#loading",{state:"hidden"});
    const view=id=>page.waitForSelector('#space[data-view="'+id+'"]');
    await view("cabin");
    assert.equal(requests,0);
    assert.equal(await page.locator("#settings #cameras, #settings #external").count(),0);
    await page.tap("#cameraPick");
    await page.tap("#external");
    await page.waitForFunction(()=>document.getElementById("words").textContent.includes("Không tải được mẫu tàu"));
    await view("cabin");
    await page.keyboard.press("c");
    await view("external");
    await page.keyboard.press("c");
    await view("clear");
    await page.keyboard.press("c");
    await view("cabin");
    await page.keyboard.press("c");
    await view("external");
    await page.tap("#cameraPick");
    assert.equal(await page.getAttribute("#external","aria-pressed"),"true");
    await page.tap("#cabin");
    await view("cabin");
    assert.equal(await page.textContent("#location"),"Trái Đất");
    assert.equal(requests,2);
    assert.deepEqual(errors,[]);
  } finally {await browser.close();await srv.close()}
});

test("SKY-192: Nemo launch proceeds through peak load and orbital insertion before exploration", {skip,timeout:300000},async()=>{
  const srv=await serveRepo(), browser=await chromium.launch();
  try {
    const page=await browser.newPage({viewport:{width:740,height:390},hasTouch:true,serviceWorkers:"block",reducedMotion:"reduce"});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
    page.setDefaultTimeout(140000);
    await page.goto(new URL("starflight.html?lang=en&full=1",srv.url).href);
    await page.waitForSelector("#board");
    assert.ok(await page.isChecked("#motion"));
    assert.ok(await page.isDisabled("#vibe"));
    await page.keyboard.press("j");
    assert.equal(await page.isVisible("#atlas"),false);
    await page.tap("#launchMute");
    assert.equal(await page.getAttribute("#launchMute","aria-pressed"),"false");
    await page.tap("#board");await page.tap("#unseat");
    await page.tap("#board");await page.tap("#ignite");
    await page.waitForFunction(()=>document.querySelector("#phase").textContent==="Peak dynamic pressure");
    assert.equal(await page.isVisible("#map"),false);
    await page.waitForFunction(()=>document.querySelector("#phase").textContent==="Building orbital speed");
    assert.ok(parseFloat(await page.textContent("#km"))>=100);
    await page.waitForSelector("#map");
    await page.waitForFunction(()=>document.querySelector("#location").textContent==="Earth");
    await page.keyboard.press("Space");
    assert.equal(await page.isVisible("#atlas"),false);
    assert.ok(await page.evaluate(()=>document.querySelector("#advance").onclick===null));
    await page.tap("#options");await page.tap("#relaunch");
    await page.waitForSelector("#board");
    assert.equal(await page.getAttribute("#launchMute","aria-pressed"),"false");
    assert.deepEqual(errors,[]);
  }finally{await browser.close();await srv.close()}
});

test("SKY-193: living shell seals and regrows on the real mesh and remembers a trait", {skip,timeout:240000},async()=>{
  const srv=await serveRepo(),browser=await chromium.launch();
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:"block"});
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(r.status()>=400)errors.push(r.url())});
    page.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
    page.setDefaultTimeout(90000);
    await page.goto(new URL("starflight.html?lang=vi&full=1",srv.url).href);
    await boardAndLaunch(page);
    async function inspect(){
      await page.tap("#options");await page.tap("#shellButton");
      await page.waitForSelector("#tissue[open]");
      assert.equal(await page.isVisible("#map"),false);
      assert.ok(await page.evaluate(()=>document.querySelector("#tissue").scrollWidth<=innerWidth));
    }
    await inspect();
    assert.equal(await page.innerText("#strengthValue"),"100%");
    await page.tap("#impact");
    await page.waitForSelector('#tissue[data-phase="seal"]');
    assert.ok(await page.evaluate(()=>document.querySelector("#strength").value<100));
    await page.waitForSelector('#tissue[data-phase="regrow"]');
    await page.waitForSelector('#tissue[data-phase="whole"]');
    assert.match(await page.textContent("#memory"),/1\/5/);
    await page.tap("#shield");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#map");
    await page.reload();
    await page.waitForSelector("#loading",{state:"hidden"});
    await page.setViewportSize({width:740,height:390});
    await inspect();
    assert.equal(await page.getAttribute("#shield","aria-pressed"),"true");
    assert.match(await page.textContent("#memory"),/1\/5/);
    await page.tap("#tissueExit");
    await page.waitForSelector("#map");
    assert.deepEqual(errors,[]);
  }finally{await browser.close();await srv.close()}
});

test("SKY-227: on a phone held sideways the star's life fills the screen, picture beside text", { skip, timeout: 240000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    await Promise.all([[844, 390], [667, 337]].map(async ([width, height]) => {
      const page = await browser.newPage({ viewport: { width, height } }); page.setDefaultTimeout(120000);
      await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); } catch (_) { /* no storage */ } });
      await page.goto(srv.url.replace(/[^/]*$/, "") + "index.html?life=1"); await page.waitForSelector("#life-modal:not(.hidden)");
      const box = await page.evaluate(() => {
        const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
        const x = r("btn-close-life"); return { canvas: r("life-canvas"), bar: r("life-bar"), modal: r("life-modal"), close: document.elementFromPoint((x.l + x.r) / 2, (x.t + x.b) / 2).id };
      });
      assert.ok(box.modal.w >= width - 1 && box.modal.h >= height - 1, JSON.stringify(box));
      assert.ok(box.canvas.h > height * 0.7 && box.canvas.b <= height && box.bar.l > box.canvas.r, JSON.stringify(box));
      assert.equal(box.close, "btn-close-life"); await page.close();
    }));
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-230: the cockpit of the long journey. The clock is moved by rewriting when the saved road began, on a page of
   the same origin that runs no script, which is what the same journey looks like hours later. */
const KEPT = "skyward_voyage_v1";
async function voyagePage(browser, srv, size = { width: 384, height: 677 }, extra = {}) {
  const context = await browser.newContext({ viewport: size, reducedMotion: "reduce", serviceWorkers: "block", hasTouch: true, ...extra });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(150000);
  page.on("pageerror", (e) => errors.push(e.message));
  // The page has no touch listeners of its own. Playwright's tap() cancels a touch that lands while the button is still
  // covered and taps again; on a busy machine Chromium reports that as an error.
  page.on("console", (m) => { if (m.type() === "error" && !m.text().startsWith("Ignored attempt to cancel a touchstart event")) errors.push(m.text()); });
  const base = srv.url.replace(/[^/]*$/, "");
  const open = async (query = "lang=vi") => { await page.goto(base + "starflight.html?" + query); await page.waitForSelector("#loading", { state: "hidden" }); };
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEPT);
  const later = async (seconds) => {
    await page.goto(base + "assets/starflight/bridge.css");
    await page.evaluate(([k, ms]) => {
      const d = JSON.parse(localStorage.getItem(k));
      if (d.course) d.course.began -= ms;
      d.updated -= ms;
      localStorage.setItem(k, JSON.stringify(d));
    }, [KEPT, seconds * 1000]);
    await open();
  };
  const setOut = async (id, way = "#sail", seconds) => {
    await page.tap("#map");
    await page.tap(`[data-id="${id}"]`);
    if (seconds) await page.selectOption("#length", String(seconds));
    await page.tap(way);
  };
  return { context, page, errors, base, open, saved, later, setOut };
}

test("SKY-230: a real voyage survives touch, brake asks first, it goes on while away and arrives once", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const v = await voyagePage(browser, srv), { page } = v;
    await v.open();
    await page.tap("#map");
    await page.tap('[data-id="Moon"]');
    assert.match(await page.innerText("#facts"), /giờ/);
    assert.match(await page.innerText("#facts"), /tốc độ ánh sáng|km mỗi giây/);
    assert.match(await page.innerText("#fiction"), /hư cấu/);
    await page.tap("#sail");
    await page.waitForSelector("#watch");
    assert.equal((await v.saved()).course.mode, "real");
    assert.equal(await page.isVisible("#translation"), false);
    await page.mouse.click(190, 130);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("w");
    assert.ok((await v.saved()).course);
    await page.tap("#brake");
    await page.waitForSelector("#leave[open]");
    await page.tap("#leaveNo");
    await page.locator("#space").focus().catch(() => {});
    await page.keyboard.press("Space");
    await page.waitForSelector("#leave[open]");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#leave", { state: "hidden" });
    await page.tap("#map");
    await page.tap('[data-id="Mars"]');
    await page.tap("#jump");
    await page.tap("#leaveNo");
    assert.equal((await v.saved()).course.target.id, "Moon");

    await v.later(7200);
    await page.waitForSelector("#away");
    assert.match(await page.innerText("#awayText"), /2 giờ[\s\S]*km[\s\S]*Mặt Trăng/);
    await page.tap("#awayClose");
    assert.match(await page.innerText("#watchTitle"), /tới Mặt Trăng/);
    const ship = await page.innerText("#clocks");
    assert.match(ship, /02:00:/);

    await v.open("lang=vi&target=Mars");
    await page.waitForSelector("#atlas[open]");
    assert.equal(await page.innerText("#destination"), "Sao Hỏa");
    await page.tap("#atlas .close");
    assert.equal((await v.saved()).course.target.id, "Moon");

    await v.later(12 * 3600);
    await page.waitForSelector("#away");
    assert.match(await page.innerText("#awayText"), /Đã tới Mặt Trăng/);
    await page.tap("#awayClose");
    assert.equal((await v.saved()).course, null);
    assert.equal(await page.isVisible("#watch"), false);
    await v.open();
    assert.equal(await page.isVisible("#away"), false);
    assert.equal((await v.saved()).log.filter((e) => e.type === "arrive").length, 1);
    assert.deepEqual(v.errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-230: a compressed trip to Andromeda, the edge of the real voyage, and a note that stays", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const v = await voyagePage(browser, srv), { page } = v;
    await v.open();
    await page.tap("#map");
    await page.tap('[data-level="universe"]');
    await page.tap('[data-id="Horizon"]');
    assert.ok(await page.isDisabled("#sail"));
    assert.match(await page.innerText("#facts"), /4 triệu năm ánh sáng/);
    await page.fill("#search", "tien nu");
    await page.tap('[data-id="M31"]');
    assert.ok(await page.isEnabled("#sail"));
    await page.selectOption("#length", "600");
    await page.tap("#fly");
    await page.waitForSelector("#watch");
    assert.match(await page.innerText("#watchMode"), /Đi nén/);
    await page.tap("#watchFold").catch(() => {});
    await page.waitForFunction(() => /Sắp tới: .+, sau .+(giây|phút)/.test(document.getElementById("watchNext").textContent));
    await page.tap("#logButton");
    await page.fill("#noteText", "<b>Đêm đầu</b>");
    await page.tap("#noteAdd");
    await page.tap("#shoot");
    await page.waitForSelector("#entries img");
    await page.tap("#voyageLog .close");
    await v.later(700);
    assert.match(await page.textContent("#location"), /M31/);
    await page.tap("#awayClose");
    await page.tap("#logButton");
    const log = await page.innerText("#entries");
    assert.ok(log.includes("<b>Đêm đầu</b>") && log.includes("Khởi hành") && log.includes("Tới "), log);
    await page.waitForSelector("#entries img");
    assert.doesNotMatch(log, /Ngày đầu tiên trên tàu/);

    const [download] = await Promise.all([page.waitForEvent("download"), page.tap("#exportLog")]);
    const fs = await import("node:fs/promises");
    const file = JSON.parse(await fs.readFile(await download.path(), "utf8"));
    assert.equal(Object.keys(file.pictures).length, 1);
    const give = (content) => page.setInputFiles("#importFile", { name: "v.json", mimeType: "application/json", buffer: Buffer.from(content) });
    await give(JSON.stringify({ ...file, journey: { ...file.journey, local: ["x", 0, 0] } }));
    await page.waitForFunction(() => document.getElementById("logStatus").textContent.includes("Không có gì thay đổi"));
    file.journey.log.push({ type: "note", at: Date.now(), text: "Từ máy kia" });
    await give(JSON.stringify(file));
    await page.waitForSelector("#leave[open]");
    await Promise.all([page.waitForEvent("load"), page.tap("#leaveYes")]);
    await page.waitForSelector("#loading", { state: "hidden" });
    assert.ok((await v.saved()).log.some((e) => e.text === "Từ máy kia"));
    await page.tap("#logButton");
    await page.tap("#restorePrevious");
    await Promise.all([page.waitForEvent("load"), page.tap("#leaveYes")]);
    await page.waitForSelector("#loading", { state: "hidden" });
    assert.ok(!(await v.saved()).log.some((e) => e.text === "Từ máy kia"));
    assert.ok((await v.saved()).log.some((e) => e.text === "<b>Đêm đầu</b>"));
    assert.deepEqual(v.errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-230: relaunch keeps the journey, an older tab stops writing, the lab leads there and back", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const v = await voyagePage(browser, srv, { width: 740, height: 390 }), { page, context, base } = v;
    await page.goto(base + "lab.html?low");
    await page.waitForFunction(() => window.LAB && window.LAB.S.ready);
    await page.click("#exp-title");
    await page.click('#tabs [data-go="voyage"]');
    await page.waitForURL(/starflight\.html\?from=lab/);
    await page.waitForSelector("#loading", { state: "hidden" });
    assert.match(await page.getAttribute("#back", "href"), /lab\.html/);

    await page.goto(base + "assets/starflight/bridge.css");
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "starflight.html?lang=vi&full=1");
    await boardAndLaunch(page);
    await page.tap("#logButton");
    await page.fill("#noteText", "Trước khi phóng lại");
    await page.tap("#noteAdd");
    await page.tap("#voyageLog .close");
    await page.tap("#options");
    await page.tap("#relaunch");
    await page.waitForSelector("#board");
    assert.ok((await v.saved()).log.some((e) => e.text === "Trước khi phóng lại"));

    await v.open();
    const other = await context.newPage();
    other.setDefaultTimeout(150000);
    await other.goto(base + "starflight.html?lang=vi");
    await other.waitForSelector("#loading", { state: "hidden" });
    await page.waitForSelector("#stale");
    const rev = (await v.saved()).rev;
    await page.bringToFront();
    await page.tap("#logButton");
    await page.fill("#noteText", "Thẻ cũ");
    await page.tap("#noteAdd");
    assert.equal((await v.saved()).rev, rev);
    assert.deepEqual(v.errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-230: chart, watch and log on three screens without overlap, targets of 44 px", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    for (const [width, height] of [[384, 677], [773, 337], [1366, 768]]) {
      const v = await voyagePage(browser, srv, { width, height }), { page } = v, at = width + "x" + height;
      await v.open();
      // Every listed control is big enough and, once scrolled to, is the thing under its own middle.
      const free = (selectors) => page.evaluate((list) => list.filter((q) => {
        const e = document.querySelector(q);
        e.scrollIntoView({ block: "nearest", inline: "nearest" });
        const r = e.getBoundingClientRect();
        return !(r.width >= 43.5 && r.height >= 43.5 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 &&
          e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)));
      }), selectors);
      await page.tap("#map");
      await page.tap('[data-id="Proxima Centauri"]');
      if (width === 384) {
        const share = await page.evaluate(() => document.getElementById("picture").offsetHeight / document.getElementById("atlas").offsetHeight);
        assert.ok(share >= .4, "picture " + share);
        const foot = await page.evaluate(() => document.getElementById("sail").getBoundingClientRect().bottom <= document.getElementById("atlas").getBoundingClientRect().bottom);
        assert.ok(foot, "the main button is in the foot");
      }
      assert.deepEqual(await free(['[data-level="neigh"]', "#atlas .close", "#stars", "#clouds", "#search", '[data-id="Proxima Centauri"]', "#sail", "#length", "#fly", "#jump", "#track", "#vessel"]), [], at + " chart");
      await page.tap("#sail");
      await page.waitForSelector("#watch");
      assert.deepEqual(await free(["#back", "#options", "#brake", "#logButton", "#map", "#watchFold", "#viewMode", "#lookBack"].filter(Boolean)), [], at + " under way");
      await page.tap("#watchFold");
      assert.deepEqual(await free(["#brake", "#logButton", "#map", "#watchFold"]), [], at + " folded");
      await page.tap("#logButton");
      assert.deepEqual(await free(["#voyageLog .close", "#noteText", "#noteAdd", "#shoot", "#exportLog", "#importLog"]), [], at + " log");
      assert.deepEqual(v.errors, [], at);
      await v.context.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

// The real Worker on an in-memory database built from its migrations, served from the page's own origin.
async function voyageApi() {
  const { DatabaseSync } = await import("node:sqlite"), fs = await import("node:fs");
  const { default: worker, signJwt } = await import("../../worker/src/index.js");
  const dir = new URL("../../worker/migrations/", import.meta.url), sql = new DatabaseSync(":memory:");
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) sql.exec(fs.readFileSync(new URL(f, dir), "utf8"));
  const DB = {
    prepare: (query) => ({ bind: (...args) => {
      const s = sql.prepare(query);
      return { first: async () => s.get(...args) ?? null, run: async () => ({ success: true, meta: { changes: Number(s.run(...args).changes) } }),
        all: async () => ({ results: s.all(...args) }) };
    } }),
    batch: async (statements) => { const out = []; for (const s of statements) out.push(await s.run()); return out; },
  };
  const env = { DB, JWT_SECRET: "e2e-secret" };
  const srv = await serveRepo({ api: (request) => worker.fetch(request, { ...env, ALLOWED_ORIGIN: new URL(request.url).origin }) });
  const s = Math.floor(Date.now() / 1000);
  sql.prepare("INSERT INTO users (id, google_sub, email, created_at, updated_at, last_login_at) VALUES ('u1', 'sub-u1', 'u1@example.test', ?, ?, ?)").run(s, s, s);
  sql.prepare("INSERT INTO user_sessions (sid, user_id, platform, created_at, last_seen_at, expires_at) VALUES ('s1', 'u1', 'web', ?, ?, ?)").run(s, s, s + 86400);
  const token = await signJwt({ typ: "user", uid: "u1", sid: "s1" }, env.JWT_SECRET, 86400);
  const signIn = (context) => context.addCookies([{ name: "skyw_session", value: token, url: srv.url }]);
  const row = () => {
    const r = sql.prepare("SELECT rev, helm, body FROM voyages").get();
    return r ? { ...r, body: JSON.parse(r.body) } : null;
  };
  return { ...srv, signIn, row };
}
const until = async (what, check) => {
  for (let i = 0; i < 600; i++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.fail("never: " + what);
};
const again = (page) => page.evaluate(() => dispatchEvent(new Event("online")));

test("SKY-231: the voyage goes on at another device; the helm moves; notes and a second journey are kept", { skip, timeout: 900000 }, async () => {
  const srv = await voyageApi(), browser = await chromium.launch();
  try {
    const phone = await voyagePage(browser, srv), pc = await voyagePage(browser, srv, { width: 1366, height: 768 }, { hasTouch: false });
    await srv.signIn(phone.context);
    await srv.signIn(pc.context);
    await phone.open();
    await phone.setOut("Moon");
    await until("the server has the course", () => srv.row()?.body.course);
    const helm = srv.row().helm;
    // the second device has a clock twenty minutes ahead
    await pc.context.addInitScript(() => { const real = Date.now.bind(Date); Date.now = () => real() + 1200000; });
    await pc.open();
    await pc.page.waitForSelector("#helm");
    assert.match(await pc.page.innerText("#helm"), /Máy khác đang cầm lái/);
    assert.equal(await pc.page.isVisible("#brake"), false);
    assert.equal(await pc.page.isVisible("#map"), false);
    const began = (await phone.saved()).course.began;
    assert.ok(Math.abs((await pc.saved()).course.began - 1200000 - began) < 2500, "same place on the road, as well as a busy machine can tell the time");
    assert.equal(srv.row().helm, helm);
    // a note from the watching device reaches the helm
    await pc.page.click("#logButton");
    await pc.page.fill("#noteText", "Ghi từ máy tính");
    await pc.page.click("#noteAdd");
    await until("the note is stored", () => srv.row().body.log.some((e) => e.text === "Ghi từ máy tính"));
    assert.equal(srv.row().helm, helm);
    await again(phone.page);
    await until("the note is on the phone", async () => (await phone.saved()).log.some((e) => e.text === "Ghi từ máy tính"));
    await pc.page.click("#voyageLog .close");
    await pc.page.click("#takeHelm");
    await pc.page.waitForSelector("#helm", { state: "hidden" });
    assert.equal(await pc.page.isVisible("#brake"), true);
    assert.notEqual(srv.row().helm, helm);
    await again(phone.page);
    await phone.page.waitForSelector("#helm");
    // offline and back
    await phone.context.setOffline(true);
    await again(phone.page);
    await phone.page.tap("#logButton");
    await phone.page.fill("#noteText", "Viết khi mất mạng");
    await phone.page.tap("#noteAdd");
    await until("the line says so", async () => /Chưa đồng bộ được/.test(await phone.page.innerText("#syncStatus")));
    await phone.context.setOffline(false);
    await until("the offline note arrives", () => srv.row().body.log.some((e) => e.text === "Viết khi mất mạng"));
    await again(pc.page);
    await until("and reaches the helm", async () => (await pc.saved()).log.some((e) => e.text === "Viết khi mất mạng"));
    const log = (await pc.saved()).log;
    assert.equal(log.filter((e) => e.type === "depart").length, 1);
    assert.equal(log.filter((e) => e.type === "note").length, 2);
    // a third device with a voyage of its own is asked, and keeps the one it did not choose
    const third = await voyagePage(browser, srv);
    await third.open();
    await third.setOut("Mars");
    await third.page.waitForSelector("#watch");
    const own = (await third.saved()).id;
    await srv.signIn(third.context);
    await third.open();
    await third.page.waitForSelector("#choose[open]");
    assert.match(await third.page.innerText("#choose"), /Sao Hỏa/);
    assert.match(await third.page.innerText("#choose"), /Mặt Trăng/);
    await third.page.tap('#choices [data-value="theirs"]');
    await third.page.waitForSelector("#helm");
    assert.equal((await third.saved()).id, srv.row().body.id);
    assert.equal(await third.page.evaluate((k) => JSON.parse(localStorage.getItem(k + "_before_import")).id, KEPT), own);
    const errors = [...phone.errors, ...pc.errors, ...third.errors].filter((e) => !/Failed to load resource/.test(e));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test("SKY-231: a code hands a copy to a device without an account, once", { skip, timeout: 900000 }, async () => {
  const srv = await voyageApi(), browser = await chromium.launch();
  try {
    const phone = await voyagePage(browser, srv), pc = await voyagePage(browser, srv, { width: 773, height: 337 });
    await phone.open();
    await phone.setOut("Moon");
    await phone.page.tap("#logButton");
    await phone.page.tap("#elsewhereTitle");
    await phone.page.tap("#makeCode");
    await phone.page.waitForSelector("#codeValue");
    const code = await phone.page.innerText("#codeValue");
    assert.match(code, /^[A-Z2-9]{6}$/);
    await pc.open("lang=vi&code=" + code.toLowerCase());
    assert.equal(await pc.page.inputValue("#codeText"), code);
    assert.doesNotMatch(pc.page.url(), /code=/);
    await pc.page.tap("#claimCode");
    await until("the journey arrives", async () => (await pc.saved())?.course);
    const a = await phone.saved(), b = await pc.saved();
    assert.ok(Math.abs(a.course.began - b.course.began) < 1000);
    assert.notEqual(a.id, b.id);
    assert.equal(await pc.page.isVisible("#helm"), false);
    await pc.page.fill("#codeText", code);
    await pc.page.tap("#claimCode");
    await pc.page.tap("#leaveYes");   // there is a journey here now, so it asks first
    await until("refused", async () => /Mã sai/.test(await pc.page.innerText("#codeStatus")));
    assert.equal((await pc.saved()).id, b.id);
    assert.deepEqual([...phone.errors, ...pc.errors].filter((e) => !/Failed to load resource/.test(e)), []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

test("SKY-231: with no server, an old one or a page of HTML, the voyage still works and says so once", { skip, timeout: 900000 }, async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, api] of [["404", () => new Response("Not found", { status: 404 })],
      ["503", () => Response.json({ ok: false, error: "unavailable" }, { status: 503 })],
      ["html", () => new Response("<!doctype html><p>hello", { headers: { "Content-Type": "text/html" } })]]) {
      const srv = await serveRepo({ api });
      const v = await voyagePage(browser, srv);
      await v.open();
      await v.setOut("Moon");
      await v.page.waitForSelector("#watch");
      await v.page.tap("#logButton");
      if (name === "404") {
        await v.page.waitForSelector("#elsewhere", { state: "hidden" });   // an old server: nothing is offered
        assert.equal(await v.page.innerText("#syncStatus"), "");
      } else await until(name, async () => /Chưa đồng bộ được/.test(await v.page.innerText("#syncStatus")));
      assert.equal(await v.page.isVisible("#helm"), false, name);
      assert.ok((await v.saved()).course, name);
      assert.deepEqual(v.errors.filter((e) => !/Failed to load resource/.test(e)), [], name);
      await v.context.close();
      await srv.close();
    }
  } finally {
    await browser.close();
  }
});

test("SKY-232: the voice goes on when the eye hides the toolbars, can be paused there, and its sheet comes back", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    for (const [w, h] of [[384, 677], [773, 337], [1366, 768]]) {
      const { page, errors } = await openSky(browser, srv.url, w, h), size = w + "x" + h;
      const told = () => page.evaluate(() => window.__skyDebug.story());
      const click = (id) => page.evaluate((id) => document.getElementById(id).click(), id);
      const immersive = () => page.evaluate(() => document.getElementById("phone-shell").classList.contains("immersive"));
      await page.evaluate(() => { window.__skyDebug.startCockpit("Mars", 1); window.__skyDebug.openDetail("Mars"); });
      await page.waitForTimeout(1500);
      await click("det-btn-story");
      await page.waitForFunction(() => window.__skyDebug.story().state === "playing", null, { timeout: 20000 });
      const key = (await told()).key;
      await page.click("#btn-immersive", { timeout: 3000 }).catch(() => click("btn-immersive"));   // the open sheet may lie over it
      await page.waitForTimeout(1500);
      assert.equal(await immersive(), true);
      let now = await told();
      assert.deepEqual([now.state, now.key], ["playing", key], size + " still speaking");
      // pause and stop: on the screen, big enough, clear of the two other buttons
      const box = await page.evaluate(() => {
        const of = (id) => document.getElementById(id).getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const mine = ["story-pp", "story-stop"].map(of), others = ["btn-immersive-show", "btn-immersive-labels"].map(of);
        return { big: mine.every((r) => r.width >= 44 && r.height >= 44), inside: mine.every((r) => r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight), clear: !mine.some((a) => others.some((b) => hit(a, b))) };
      });
      assert.deepEqual(box, { big: true, inside: true, clear: true }, size);
      if (process.env.SKY_SHOTS) await page.screenshot({ path: process.env.SKY_SHOTS + "/listen-" + size + ".png" });
      await page.click("#story-pp");
      assert.equal((await told()).state, "paused", size);
      await page.click("#story-pp");
      await page.waitForFunction(() => window.__skyDebug.story().state === "playing");
      await page.click("#btn-immersive-show");
      await page.waitForTimeout(1500);
      now = await told();
      assert.deepEqual([now.state, now.key], ["playing", key], size + " and after coming back");
      assert.equal(await page.evaluate(() => !!document.querySelector("#detail-sheet #story-bar")), true, size + " the bar is back in its sheet");
      assert.equal(await visible(page, "#detail-sheet"), true, size);
      // stopped while hidden: nothing is left, and no sheet opens on the way back
      await click("btn-immersive");
      await page.waitForTimeout(500);
      await page.click("#story-stop");
      assert.equal(await page.evaluate(() => document.getElementById("story-bar")), null, size);
      await page.click("#btn-immersive-show");
      await page.waitForTimeout(500);
      assert.equal(await visible(page, "#detail-sheet"), false, size);
      // SKY-232: no labels of planets that are not in the view
      if (process.env.SKY_SHOTS) await page.screenshot({ path: process.env.SKY_SHOTS + "/mars-" + size + ".png" });
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

const watching234 = (page) => page.evaluate(() => document.body.classList.contains("observe"));
const inMiddle = (page) => page.evaluate(() => { const g = window.__watch.goal(); return !!g && Math.abs(g[0]) < .5 && Math.abs(g[1]) < .5; });
const meets = (page, a, b) => page.evaluate(([a, b]) => {
  const p = document.querySelector(a).getBoundingClientRect(), q = document.querySelector(b).getBoundingClientRect();
  return p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1;
}, [a, b]);

// The quiet view comes back by itself after some idle seconds. page.tap waits for several frames first, which a machine
// drawing without a graphics card may not manage in that time: wake the cockpit and touch the screen where the button is.
const tapAwake = async (page, sel) => {
  await page.evaluate((sel) => { window.__landed = false; document.querySelector(sel).addEventListener("click", () => { window.__landed = true; }, { once: true }); }, sel);
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("Shift");
    const at = await page.evaluate((sel) => {
      const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      return el.contains(document.elementFromPoint(x, y)) ? [x, y] : null;
    }, sel);
    if (at) await page.touchscreen.tap(at[0], at[1]);
    if (await page.evaluate(() => window.__landed)) return;
    await page.waitForTimeout(250);
  }
  throw Error("no touch reached " + sel);
};

test("SKY-234: the watch fades everything but one line, comes back at a touch, and faces the goal while braking", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    for (const [width, height] of [[384, 677], [773, 337], [1366, 768]]) {
      const at = width + "x" + height, v = await voyagePage(browser, srv, { width, height }), { page } = v;
      await v.open("lang=vi&debug=1");
      assert.equal(await page.isVisible("#observe"), false, at + ": only under way");
      await v.setOut("Moon");
      await page.waitForSelector("#observe");
      for (const id of ["#brake", "#observe", "#logButton", "#map"]) {
        const box = await page.locator(id).boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width && box.height >= 43.5, at + " " + id);
      }
      await page.tap("#observe");
      for (const id of ["header", "footer", "#watch"]) await page.waitForSelector(id, { state: "hidden" });
      await page.waitForSelector("#quiet", { state: "visible" });
      assert.match(await page.innerText("#quiet"), /Mặt Trăng.*còn.*Sắp tới/, at);
      // steering and the brake do nothing: the first key only wakes the screen
      await page.keyboard.press("Space");
      assert.equal(await page.isVisible("#leave"), false, at);
      await page.waitForFunction(() => window.__watch.fps > 0, null, { timeout: 60000 });
      assert.ok(await page.evaluate(() => window.__watch.fps) <= 34, at);
      await page.mouse.move(width / 2, height / 3);
      await page.mouse.move(width / 2 + 60, height / 3 + 30);
      await page.waitForSelector("footer", { state: "visible" });
      assert.equal(await page.innerText("#observe"), "Thôi ngắm", at);
      assert.equal(await page.isVisible("#translation"), false, at);
      await page.waitForSelector("footer", { state: "hidden" });   // five seconds later
      await page.mouse.click(width / 2, height / 3);
      await page.waitForSelector("footer", { state: "visible" });
      await tapAwake(page, "#observe");
      assert.equal(await watching234(page), false, at);
      assert.ok((await v.saved()).course, at);
      // braking: the ship flies tail first
      await v.later(9500);
      await v.open("lang=vi&debug=1");
      if (await page.isVisible("#awayClose")) await page.tap("#awayClose");
      await page.waitForSelector("#lookGoal");
      assert.equal(await inMiddle(page), false, at + ": the goal is behind");
      await page.tap("#lookGoal");
      await until("the goal by the button", () => inMiddle(page));
      await page.tap("#lookGoal");
      await page.tap("#observe");
      await until("the goal in the watch", () => inMiddle(page));
      await page.keyboard.press("Escape");
      assert.equal(await watching234(page), false, at);
      assert.equal(await page.isVisible("#settings"), false, at);
      if (height < 500) assert.equal(await meets(page, "footer", "#watch"), false, at);
      assert.deepEqual(v.errors, [], at);
      await v.context.close();
    }
  } finally {
    await browser.close();
    await srv.close();
  }
});

test("SKY-234: the watch begins by itself, ends at any input, and a watching device may watch too", { skip, timeout: 900000 }, async () => {
  const srv = await voyageApi(), browser = await chromium.launch();
  try {
    const v = await voyagePage(browser, srv), { page } = v;
    await srv.signIn(v.context);
    await v.open("lang=vi&debug=1&idle=8");
    await v.setOut("Moon");
    await until("the watch begins", () => watching234(page));
    await page.keyboard.press("Space");
    assert.equal(await watching234(page), false);
    assert.equal(await page.isVisible("#leave"), false);
    await page.waitForSelector("footer", { state: "visible" });
    // never over a dialog
    await tapAwake(page, "#logButton");
    await page.waitForTimeout(10000);
    assert.equal(await watching234(page), false);
    await page.click("#voyageLog .close");
    // switched off in the settings
    await tapAwake(page, "#options");
    await page.tap("#autoWatch");
    await page.click("#settings .close");
    await page.waitForTimeout(10000);
    assert.equal(await watching234(page), false);
    await until("the server has the course", () => srv.row()?.body.course);
    const other = await voyagePage(browser, srv);
    await srv.signIn(other.context);
    await other.open("lang=vi&debug=1&idle=8");
    await other.page.waitForSelector("#helm");
    await other.page.waitForTimeout(10000);
    assert.equal(await watching234(other.page), false, "not by itself over the helm notice");
    await other.page.tap("#observe");
    await other.page.waitForSelector("#helm", { state: "hidden" });
    await other.page.waitForSelector("#quiet", { state: "visible" });
    assert.deepEqual([...v.errors, ...other.errors].filter((e) => !/Failed to load resource/.test(e)), []);
  } finally {
    await browser.close();
    await srv.close();
  }
});

// Every button of the travel panel whole: inside what is seen of the panel and inside the window.
const cutButtons = (page) => page.evaluate(() => {
  const panel = document.getElementById("watch").getBoundingClientRect();
  return [...document.querySelectorAll(".watch-buttons button:not([hidden])")].filter((b) => {
    const r = b.getBoundingClientRect();
    return r.height < 43.5 || r.left < panel.left || r.right > panel.right || r.top < panel.top || r.bottom > Math.min(panel.bottom, innerHeight) || r.right > innerWidth;
  }).map((b) => b.id);
});

test("SKY-234: braking fast the cockpit looks at the goal once, and the panel's buttons are whole", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    for (const [lang, width, height] of [["vi", 773, 337], ["en", 773, 337], ["vi", 667, 375], ["en", 667, 375], ["vi", 384, 677]]) {
      const at = lang + " " + width + "x" + height, v = await voyagePage(browser, srv, { width, height }), { page } = v;
      await v.open("lang=" + lang + "&debug=1");
      await v.setOut("Proxima Centauri");
      await page.waitForSelector("#lookBack", { state: "visible" });
      assert.deepEqual(await cutButtons(page), [], at + " rising");
      await v.later(84000000);
      await v.open("lang=" + lang + "&debug=1");
      if (await page.isVisible("#awayClose")) await page.tap("#awayClose");
      await until("the cockpit turns to the goal " + at, () => inMiddle(page));
      assert.equal(await page.getAttribute("#lookGoal", "aria-pressed"), "true", at);
      assert.deepEqual(await cutButtons(page), [], at + " braking");
      // a long "next" line, two lines and more, does not push them out
      await page.evaluate(() => { document.getElementById("watchNext").textContent = "Sắp tới: ".repeat(14); });
      assert.deepEqual(await cutButtons(page), [], at + " long line");
      await page.tap("#lookGoal");   // look ahead again
      await page.waitForTimeout(3000);
      assert.equal(await page.getAttribute("#lookGoal", "aria-pressed"), "false", at + ": once only");
      assert.equal(await inMiddle(page), false, at);
      assert.deepEqual(v.errors, [], at);
      await v.context.close();
    }
  } finally {
    await browser.close();
    await srv.close();
  }
});

/* SKY-233: the time line is dragged by finger or mouse, and there is a speed button. The voice is a stand-in that
   counts what it is asked to say. */
const fakeVoice = () => {
  window.__said = [];
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speaking: false, getVoices: () => [{ lang: "vi-VN", name: "vi" }, { lang: "en-US", name: "en" }], speak(u) { this.speaking = true; window.__said.push({ text: u.text, rate: u.rate }); }, cancel() { this.speaking = false; } } });
};
async function playPage(browser, w, h, touch) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), bad = [];
  page.on("pageerror", (e) => bad.push(String(e))); page.setDefaultTimeout(120000); await page.addInitScript(fakeVoice);
  const cdp = await ctx.newCDPSession(page);
  // a real finger (or mouse): down, move, up, cancel
  const hand = async (type, x, y) => {
    if (touch) return cdp.send("Input.dispatchTouchEvent", { type: { down: "touchStart", move: "touchMove", up: "touchEnd", cancel: "touchCancel" }[type], touchPoints: type === "up" || type === "cancel" ? [] : [{ x, y }] });
    if (type === "down") { await page.mouse.move(x, y); await page.mouse.down(); } else if (type === "move") await page.mouse.move(x, y, { steps: 4 }); else await page.mouse.up();
  };
  const press = async (sel) => { const b = await page.locator(sel).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); };
  // the controls on screen, with their sliding finished, and held there: a slow machine lets three seconds pass between two steps
  const settle = () => page.evaluate(() => document.getElementById("narration").getAnimations({ subtree: true }).forEach((a) => a.finish()));
  const awake = async () => { await page.evaluate(() => { clearInterval(window.__awake); const wake = () => document.getElementById("narration").dispatchEvent(new FocusEvent("focusin", { bubbles: true })); wake(); window.__awake = setInterval(wake, 500); }); await settle(); };
  const quiet = async () => { await page.evaluate(() => clearInterval(window.__awake)); await page.waitForFunction(() => document.body.classList.contains("idle")); await page.waitForTimeout(400); await settle(); };
  return { ctx, page, bad, hand, press, awake, quiet };
}
const openStory = async (page, base) => {
  await page.goto(base + "lab.html?low&exp=ship&station=anatomy"); await page.waitForFunction(() => window.LAB && window.LAB.S.ready === "ship" && document.querySelector("#ctl button"));
  await page.evaluate(() => [...document.querySelectorAll("#ctl button")].find((b) => /Nghe kể chuyện/.test(b.textContent)).click());
  await page.waitForFunction(() => document.body.classList.contains("full") && window.__said.length === 1);
  await page.evaluate(() => { window.__scenes = []; const s = window.LAB.S.set, was = s.onChapter; s.onChapter = (ch) => { window.__scenes.push(ch.id); was.call(s, ch); }; });
};
const openFilm = async (page, base) => { await page.goto(base + "films.html?low&film=earth"); await page.waitForFunction(() => window.FILMS && window.FILMS.ready === "earth"); await page.click("#nar-pause"); await page.waitForFunction(() => window.__said.length === 1); };
// where the thumb is drawn
const thumbX = () => { const b = document.querySelector("#nar-progress b"); if (b) { const r = b.getBoundingClientRect(); return r.left + r.width / 2; } const s = document.getElementById("seek"), r = s.getBoundingClientRect(); return r.left + 7 + (s.value / 1000) * (r.width - 14); };

for (const [w, h, touch] of [[384, 677, true], [773, 337, true], [1366, 768, false]]) test(`SKY-233: the time line is dragged and the speed chosen at ${w}x${h}`, { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    for (const kind of ["lab", "film"]) {
      const { ctx, page, bad, hand, press, awake, quiet } = await playPage(browser, w, h, touch), at = `${kind} ${w}x${h}`;
      await (kind === "lab" ? openStory : openFilm)(page, base);
      const read = () => page.evaluate((k) => ({ caption: document.getElementById("nar-title").textContent + "|" + document.getElementById("nar-text").textContent, scene: k === "lab" ? window.__scenes.join() : document.getElementById("clock").textContent, said: window.__said.length }), kind);
      // first from a quiet full view: the thin line takes the finger in the same touch
      for (const from of ["quiet", "awake"]) {
        if (from === "quiet") await quiet(); else await awake();
        if (!touch) { await page.mouse.move(w / 2, h / 3); await awake(); }
        const line = await page.locator("#nar-progress").boundingBox(), x = (f) => Math.round(line.x + line.width * f);
        const y = Math.round(line.y + line.height / 2 - (touch && from === "quiet" ? 14 : 0)), tag = at + " from " + from;
        assert.ok(await page.evaluate(([px, py]) => !!document.elementFromPoint(px, py).closest("#nar-progress"), [x(0.15), y]), tag + ": the line is under the finger");
        const before = await read();
        await hand("down", x(0.15), y);
        const seen = [];
        let last = 0;
        for (const f of from === "quiet" ? [0.3, 0.5, 0.7] : [0.85, 0.6, 0.4]) {
          await hand("move", x(f), y);
          await page.waitForFunction(([src, px]) => Math.abs(new Function("return (" + src + ")()")() - px) <= 6, [thumbX.toString(), x(f)], { timeout: 30000 })
            .catch(async () => assert.fail(`${tag}: the thumb is at ${await page.evaluate(thumbX)}, the pointer at ${x(f)}`));
          const now = await page.evaluate(thumbX); if (from === "quiet") assert.ok(now > last, tag + " moves one way"); else if (last) assert.ok(now < last, tag + " moves back"); last = now;
          await page.waitForTimeout(250);
          seen.push(await read());
        }
        assert.equal(new Set([before.caption, ...seen.map((s) => s.caption)]).size, 4, tag + " the words follow " + JSON.stringify(seen));
        assert.ok(new Set(seen.map((s) => s.scene)).size === 3, tag + " the scene follows " + JSON.stringify(seen.map((s) => s.scene)));
        assert.equal(seen.at(-1).said, before.said, tag + " silent while held");
        await hand("up", x(0), y);
        await page.waitForFunction((n) => window.__said.length === n + 1, before.said);
        const went = await page.evaluate((k) => (k === "lab" ? [window.LAB.ctx.narration.state.paused, window.LAB.ctx.narration.position(), window.LAB.ctx.narration.state.text] : [!window.FILMS.S.on, window.FILMS.S.t, window.FILMS.engine.state.text]), kind);
        assert.equal(went[0], false, tag + " still playing");
        assert.ok(seen.at(-1).caption.endsWith("|" + went[2]), tag + " goes on from the sentence let go on");
        await page.waitForFunction(([k, t]) => (k === "lab" ? window.LAB.ctx.narration.position() : window.FILMS.S.t) > t, [kind, went[1]]);
        await page.waitForTimeout(300);
        assert.equal((await read()).said, before.said + 1, tag + " one sentence for one drag");
      }
      // the speed menu: six choices, big enough, closed by Escape or a tap outside
      await awake(); await press("#nar-rate"); await page.waitForSelector("#nar-rates:not([hidden])");
      const menu = await page.$$eval("#nar-rates [role=menuitemradio]", (b) => b.map((e) => { const r = e.getBoundingClientRect(); return [e.textContent, r.height, r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth]; }));
      assert.deepEqual(menu.map((m) => m[0]), ["0,5×", "0,75×", "1×", "1,25×", "1,5×", "2×"]); assert.ok(menu.every((m) => m[1] >= 43.5 && m[2]), at + JSON.stringify(menu));
      await page.keyboard.press("Escape"); assert.ok(!(await page.isVisible("#nar-rates")), at + " Escape closes"); assert.ok(kind === "film" || await page.evaluate(() => document.body.classList.contains("full")), at + " and only the menu");
      await awake(); await press("#nar-rate"); if (touch) await page.touchscreen.tap(w / 2, 90); else await page.mouse.click(w / 2, 90);
      await page.waitForSelector("#nar-rates", { state: "hidden" });
      await awake(); await press("#nar-rate"); await press('#nar-rates [data-rate="1.5"]');
      await page.waitForFunction(() => document.getElementById("nar-rate").textContent === "1,5×" && Math.abs(window.__said.at(-1).rate - 0.96 * 1.5) < 1e-9);
      // a drag on the scene still turns the camera
      const yaw = () => page.evaluate((k) => (k === "lab" ? window.LAB.S.yaw : window.FILMS.S.yaw), kind), was = await yaw();
      await hand("down", w * 0.3, h * 0.25); await hand("move", w * 0.5, h * 0.25); await hand("move", w * 0.7, h * 0.25); await hand("up", w * 0.7, h * 0.25);
      await page.waitForFunction(([k, a]) => Math.abs((k === "lab" ? window.LAB.S.yaw : window.FILMS.S.yaw) - a) > 0.1, [kind, was]);
      // kept for the next visit, and the same in the lab and the films
      if (kind === "lab") { await openStory(page, base); assert.ok(Math.abs((await page.evaluate(() => window.__said[0].rate)) - 0.96 * 1.5) < 1e-9, at + " after a reload"); await openFilm(page, base); }
      else await openFilm(page, base);
      assert.equal(await page.textContent("#nar-rate"), "1,5×", at + " after a reload");
      assert.deepEqual(bad, [], at); await ctx.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-233: paused stays paused, a cancelled touch changes nothing, the keyboard moves the line", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    const { ctx, page, bad, hand, press, awake } = await playPage(browser, 384, 677, true);
    await openStory(page, base); await awake();
    const state = () => page.evaluate(() => { const n = window.LAB.ctx.narration, s = n.state; return { index: s.index, line: s.line, paused: s.paused, at: n.position(), said: window.__said.length, now: document.getElementById("nar-progress").getAttribute("aria-valuetext") }; });
    const line = await page.locator("#nar-progress").boundingBox(), x = (f) => line.x + line.width * f, y = line.y + line.height / 2;
    const start = await state();
    await hand("down", x(0.5), y); await hand("move", x(0.8), y); await page.waitForTimeout(300); await hand("cancel");
    await page.waitForFunction((n) => window.__said.length === n + 1, start.said);
    let now = await state(); assert.deepEqual([now.index, now.line, now.paused], [start.index, start.line, false], "back where it was");
    await awake(); await press("#nar-pause"); const still = await state(); await page.waitForTimeout(1500); assert.equal((await state()).at, still.at, "keeps still while paused");
    await awake(); await hand("down", x(0.2), y); await hand("move", x(0.6), y); await hand("up");
    await page.waitForFunction((i) => window.LAB.ctx.narration.state.index > i, still.index);
    now = await state(); assert.deepEqual([now.paused, now.said], [true, still.said], "stays paused and silent");
    await page.focus("#nar-progress"); assert.match(now.now, /, \d+:\d\d \/ \d+:\d\d$/);
    await page.keyboard.press("Home"); assert.equal((await state()).at, 0);
    await page.keyboard.press("ArrowRight"); const one = await state(); assert.ok(one.at > 0 && one.at < 20, "forward " + one.at);
    await page.keyboard.press("ArrowLeft"); assert.equal((await state()).at, 0, "and back");
    await page.keyboard.press("End"); assert.ok((await state()).at > 120, "the last sentence");
    assert.deepEqual(bad, []); await ctx.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-233: the bar stays in one row of 44 px buttons on small phones", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch(); const base = srv.url.replace(/[^/]*$/, "");
  try {
    for (const [w, h] of [[320, 640], [360, 640], [384, 677]]) {
      const { ctx, page, bad, awake } = await playPage(browser, w, h, true);
      const check = async (at) => {
        await awake();
        const got = await page.evaluate(() => {
          const shown = [...document.querySelectorAll("#nar-bar button")].filter((b) => !b.hidden && getComputedStyle(b).position !== "fixed").map((b) => [b.id, b.getBoundingClientRect(), b.scrollWidth - b.clientWidth]);
          const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          const fly = document.getElementById("fly"), f = fly && !fly.hidden ? fly.getBoundingClientRect() : null;
          return { small: shown.filter(([, r]) => r.width < 43.5 || r.height < 43.5).map((s) => s[0]), cut: shown.filter(([, r, more]) => r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || more > 0).map((s) => s[0]), rows: new Set(shown.map(([, r]) => Math.round((r.top + r.bottom) / 10))).size, over: shown.filter(([, a], i) => shown.some(([, b], j) => j !== i && over(a, b))).map((s) => s[0]), fly: f ? { small: f.height < 43.5 || f.width < 43.5, out: f.right > innerWidth, over: ["clock", "line", "top", "narration"].filter((id) => { const e = document.getElementById(id); const r = id === "top" ? [...e.querySelectorAll("button")].map((x) => x.getBoundingClientRect()) : [e.getBoundingClientRect()]; return r.some((x) => x.width && over(f, x)); }) } : null };
        });
        assert.deepEqual([got.small, got.cut, got.rows, got.over], [[], [], 1, []], at + " " + w + " " + JSON.stringify(got));
        if (got.fly) assert.deepEqual(got.fly, { small: false, out: false, over: [] }, at + " " + w + " fly there");
      };
      await page.addInitScript(() => localStorage.setItem("skyward_lab_nar_mode", "both"));
      await openStory(page, base); await check("lab");
      await openFilm(page, base); await check("film");
      await page.evaluate(() => window.FILMS.seek(window.FILMS.S.film.chapters.find((c) => c[4])[0] + 3)); await page.waitForSelector("#fly:not([hidden])"); await check("film with Fly there");
      assert.deepEqual(bad, []); await ctx.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-235: the daily data file (assets/live/daily.json) on the page: asteroids passing near, and a craft's TLE with its day.
   The file is served by the test, dated from today, so that it does not age with the repository. */
function dailySample() {
  const now = Date.now(), day = 86400000, iso = (d) => new Date(now + d * day).toISOString().slice(0, 16) + "Z";
  const line = (s) => s + String([...s].reduce((n, c) => n + (/\d/.test(c) ? Number(c) : c === "-" ? 1 : 0), 0) % 10);
  const d = new Date(now - 0.2 * day), y = d.getUTCFullYear();
  const epoch = String(y % 100).padStart(2, "0") + ((d - Date.UTC(y, 0, 1)) / day + 1).toFixed(8).padStart(12, "0");
  return { v: 1, kind: "daily", made: new Date(now).toISOString(), counts: {},
    close: [1, 2, 5, 9, 30].map((n) => ({ id: n === 1 ? "99942" : "2026 T" + n, name: n === 1 ? "99942 Apophis (2004 MN4)" : "2026 T" + n, t: iso(n), au: 0.002 * n, v: 7.4, h: 22.1 })),
    tle: { ISS: { l1: line("1 25544U 98067A   " + epoch + "  .00009385  00000+0  17180-3 0  999"), l2: line("2 25544  51.6326  49.8177 0006427 183.1613 176.9336 15.5006036460214") } } };
}
async function dailyPage(browser, url, w, h, data, lang = "vi") {
  const context = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", locale: lang === "en" ? "en-US" : "vi-VN" });
  const page = await context.newPage(), errors = [], celestrak = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); localStorage.setItem("skyward_guides_v1", JSON.stringify({ offers: false })); } catch (e) { /* ignore */ } });
  await page.route("**/assets/live/daily.json", (route) => (data ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) }) : route.fulfill({ status: 404, body: "" })));
  await page.route("https://celestrak.org/**", (route) => { celestrak.push(route.request().url()); return route.fulfill({ status: 403, headers: { "access-control-allow-origin": "*" }, body: "" }); });
  await page.goto(url);
  await page.waitForFunction(() => document.readyState === "complete" && window.__skyDebug);
  return { context, page, errors, celestrak };
}
const openNews = async (page) => { await page.click('.nav-btn[data-tab="news"]'); await page.waitForSelector("#tab-panel-news:not(.hidden)"); };

test("SKY-235: the close passes are a short list in 🔔 at the three sizes; without the file there is none", { skip, timeout: 180000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    for (const [w, h] of [[384, 677], [773, 337], [1366, 768]]) {
      const { context, page, errors } = await dailyPage(browser, srv.url, w, h, dailySample());
      // a stand-in for the solar map's small worlds (SKY-237): it knows one of the passes
      await page.evaluate(() => { window.SkySmallWorlds = { load: async () => true, find: (id) => (id === "2026 T2" ? {} : null) }; window.SkySmallWorldsUI = { show: (id) => { window.__shown = id; } }; });
      await openNews(page);
      await page.waitForSelector("#close-pass-more");
      assert.equal(await page.locator("#news-close article").count(), 3);
      const first = await page.locator("#news-close article").first().textContent();
      assert.match(first, /99942 Apophis.*0,78 lần khoảng cách Mặt Trăng · 299\.000 km.*Cỡ khoảng .* m.*7,4 km\/s/);
      assert.match(await page.locator("#news-close").textContent(), /Số liệu ngày \d\d\/\d\d\/\d{4} · NASA\/JPL/);
      await page.click("#close-pass-more");
      assert.equal(await page.locator("#news-close article").count(), 5);
      const size = await page.evaluate(() => { const b = document.getElementById("close-pass-more").getBoundingClientRect(), box = document.getElementById("news-close"); return { h: b.height, over: box.scrollWidth - box.clientWidth }; });
      assert.ok(size.h >= 44 && size.over <= 0, w + " " + JSON.stringify(size));
      assert.deepEqual(await page.locator("#news-close article button").allTextContents(), ["Xem trên bản đồ"]);
      await page.click("#news-close article button");
      assert.equal(await page.evaluate(() => window.__shown), "2026 T2");
      await page.waitForSelector("#tab-panel-news.hidden", { state: "attached" });
      assert.deepEqual(errors, []);
      await context.close();
    }
    const { context, page, errors } = await dailyPage(browser, srv.url, 384, 677, null);
    await openNews(page); await page.waitForTimeout(800);
    assert.equal(await page.locator("#news-close > *").count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-235: Show on the map opens the asteroid's card on the first visit to the map, and it stays", { skip, timeout: 180000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    const { context, page, errors } = await dailyPage(browser, srv.url, 384, 677, dailySample());
    await openNews(page);
    await page.locator("#news-close article button").first().click({ timeout: 30000 });
    // the galaxy catalogue arrives after the map has opened; it used to close the card
    await page.waitForFunction(() => window.SkyGalaxyData && window.SkySmallWorldsUI.following, null, { timeout: 40000 });
    await page.waitForTimeout(2500);
    assert.equal(await page.isVisible("#sys-card"), true);
    assert.match(await page.textContent("#sys-card"), /Apophis/);
    assert.equal(await page.isVisible("#sys-card-ast"), false);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-235: a craft's card takes the TLE of the daily file, shows its day and does not ask CelesTrak", { skip, timeout: 120000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    const data = dailySample();
    const { context, page, errors, celestrak } = await dailyPage(browser, srv.url, 384, 677, data);
    await page.waitForTimeout(800);
    assert.equal(await page.evaluate(() => window.__skyDebug.craft.open("ISS")), true);
    await page.waitForFunction(() => /TLE ngày/.test(window.__skyDebug.craft.sheet().acc), null, { timeout: 15000 });
    assert.match((await page.evaluate(() => window.__skyDebug.craft.sheet())).acc, /TLE ngày \d\d\/\d\d\/\d{4}$/);
    assert.deepEqual(celestrak, []);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser.close(); await srv.close(); }
});

/* ---------------- SKY-237: comets, interstellar visitors, near-Earth asteroids ---------------- */
for (const [w, h] of [[384, 677], [773, 337], [1366, 768]]) {
  test(`SKY-237 comets and near-Earth asteroids on the map, by search and by name (${w}x${h})`, { skip }, async () => {
    const srv = await serveRepo();
    const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
    try {
      const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: w < 900, hasTouch: w < 900 });
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => { if (/Shader Error|WebGLProgram|GL_INVALID/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
      await page.clock.setFixedTime(Date.parse("1986-02-25T00:00:00Z"));   // Halley at its last visit
      await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_system_v1", JSON.stringify({ lastBody: "overview" })); } catch (e) { /* no storage */ } });
      await page.goto(srv.url);
      await page.waitForFunction(() => document.readyState === "complete");
      await page.waitForTimeout(1200);
      await page.evaluate(() => window.__skyDebug.openSystem({}));
      const state = () => page.evaluate(() => { const W = window.SkySmallWorldsGL.current; return W && W.on ? { neos: W.neos.visible && W.neos.geometry.attributes.position.count, tails: W.active.filter((a) => a.tail).length, follow: window.SkySmallWorldsUI.following } : null; });
      await soon(async () => assert.ok((await state())?.neos > 3000, "near-Earth asteroids are drawn"));
      assert.equal(await page.evaluate(() => window.SkySmallWorldsUI.show("Halley")), true);
      await soon(async () => { const s = await state(); assert.ok(s.follow === "1P" && s.tails >= 1, JSON.stringify(s)); });
      assert.equal(await page.textContent("#sys-card-name"), "1P/Halley");
      const text = await page.textContent("#sys-card-events");
      assert.match(text, /hình vẽ/);
      assert.match(text, /28\/7\/2061/);
      assert.match(text, /Đỉnh sáng đã ghi nhận/);
      // the rest is behind "Chi tiết"
      const more = page.locator("#sys-card-sw summary");
      assert.match(await more.textContent(), /Chi tiết/);
      assert.ok((await more.boundingBox()).height >= 44);
      await more.click();
      assert.match(await page.textContent("#sys-card-sw p"), /NASA\/JPL/);
      assert.match(await page.textContent("#sys-card-helio"), /AU/);
      assert.ok(await overflowX(page) <= 0);
      await page.click("#sys-card-close");
      await soon(async () => assert.equal((await state()).follow, ""));
      // the layer switch takes them all off and back
      await page.evaluate(() => document.getElementById("sys-tgl-comets").click());
      await soon(async () => assert.equal(await state(), null));
      await page.evaluate(() => document.getElementById("sys-tgl-comets").click());
      await soon(async () => assert.ok(await state()));
      // search: a number, then the list of comets; a row is a full touch target and opens its card
      await page.evaluate(() => { document.getElementById("search-drawer").classList.remove("hidden"); window.__skyDebug.search("sao chổi"); });
      await soon(async () => assert.ok(await page.locator("#search-results-list [data-sw]").count() >= 3));
      await page.evaluate(() => window.__skyDebug.search("99942"));
      const row = page.locator('#search-results-list [data-sw="99942"]');
      // the list is drawn again once, when the exoplanets have loaded
      await soon(async () => assert.ok((await row.boundingBox())?.height >= 44));
      await row.click();
      await soon(async () => assert.equal(await page.textContent("#sys-card-name"), "Apophis"));
      assert.match(await page.textContent("#sys-card-events"), /38\.000 km.*32\.000 km/);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); await srv.close(); }
  });
}

/* ---- SKY-236: every moon of 20 km or more, where it really is; names for the big ones only; cards ---- */
test("SKY-236: the small moons are quiet dots that open their cards; the planet says how many moons are known", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo();
  const browser = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  try {
    for (const [w, h] of [[384, 677], [773, 337], [1366, 768]]) {
      const size = w + "x" + h, page = await browser.newPage({ viewport: { width: w, height: h } }), errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skyward_system_v1", JSON.stringify({ lastBody: "overview" })); } catch (e) {} });
      await page.clock.setFixedTime(new Date("2026-12-23T06:00:00Z"));
      await page.goto(srv.url);
      await page.waitForTimeout(1500);
      await page.evaluate(() => {
        window.__drawn = new Set();
        const P = CanvasRenderingContext2D.prototype, f = P.fillText;
        P.fillText = function (s) { window.__drawn.add(String(s)); return f.apply(this, arguments); };
        window.__skyDebug.openSystem({});
      });
      await page.waitForTimeout(1000);
      const follow = async (id) => { await page.evaluate((id) => window.__skyDebug.openSystem({ select: id, focus: true }), id); await page.waitForTimeout(2500); };
      const moons = () => page.evaluate(() => { const m = window.SkyWebGLEngine.getSystemScreen().aux.moons; return { exact: m.exact, list: m.list.slice(0, m.n).map((o) => ({ id: o.id, vis: o.vis, x: o.x, y: o.y, rn: o.rn, major: o.major })) }; });
      for (const [planet, n, known] of [["Uranus", 17, 29], ["Neptune", 8, 16], ["Saturn", 13, 293]]) {
        await follow(planet);
        const m = await moons();
        assert.equal(m.list.length, n, size + " " + planet);
        assert.equal(m.exact, true);
        assert.ok(m.list.filter((o) => !o.major).every((o) => !o.rn), size + " no orbit rings for the small ones");
        assert.match(await page.textContent("#sys-card-moons"), new RegExp("Đã biết " + known + " vệ tinh, ở đây vẽ " + n), size);
      }
      const drawn = await page.evaluate(() => [...window.__drawn]);
      for (const small of ["Cordelia", "Portia", "Larissa", "Janus", "Pandora", "Hyperion"]) assert.ok(!drawn.includes(small), size + " no name for " + small);
      // a tap on a small moon's dot opens its card
      const free = (await moons()).list.find((o) => !o.major && o.vis && o.x > 8 && o.y > 8 && o.x < w - 8 && o.y < h - 8);
      assert.ok(free, size + " a small moon on screen");
      assert.equal(await page.evaluate((id) => window.__skyDebug.moonOpen(id), "Hyperion"), true, size);
      await page.waitForTimeout(3000);
      assert.equal(await page.textContent("#sys-card-name"), "Hyperion");
      const text = await page.textContent("#sys-card");
      assert.match(text, /bán kính 135 km/);
      assert.match(text, /JPL Horizons, sai dưới 1°/);
      assert.doesNotMatch(text, /minh họa/);
      assert.ok(await page.evaluate(() => window.SkyWebGLEngine.moonRadiusWorld("Styx") >= 0));
      assert.deepEqual(errors, [], size);
      await page.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-238: exoplanets from assets/live/exoplanets.json: search, the generated card, the system view, the map, at three sizes */
async function exoPage(browser, base, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000 }), page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); localStorage.setItem("skw_news_init_v1", "1"); } catch (e) { /* no storage */ } });
  await page.goto(base);
  await page.waitForFunction(() => !!window.__skyDebug && !!window.SkyExoView);
  await page.waitForTimeout(1200);
  return { ctx, page, errors };
}
const exoType = (page, q) => page.evaluate((v) => {
  document.getElementById("search-drawer").classList.remove("hidden");
  const i = document.getElementById("search-input");
  i.value = v;
  i.dispatchEvent(new Event("input", { bubbles: true }));
}, q);
const exoPick = (page, id) => page.click(`#search-results-list [data-pick-id="${id}"]`);
const smallButtons = (page, root) => page.evaluate((r) => [...document.querySelectorAll(r + " button")]
  .filter((b) => b.offsetParent && (b.offsetHeight < 43.5 || b.offsetWidth < 43.5)).map((b) => b.className + " " + b.textContent), root);

test("SKY-238: a planet from the file is found by any spelling, has its own card, and opens its system at three sizes", { skip, timeout: 420000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    for (const [w, h] of [[384, 677], [773, 337], [1366, 768]]) {
      const at = w + "x" + h, { ctx, page, errors } = await exoPage(browser, srv.url, w, h);
      await exoType(page, "kepler 90 h");
      await soon(async () => assert.ok(await page.$('#search-results-list [data-pick-id="KOI-351_h"]'), at + " found under its other name"));
      await exoType(page, "Kepler-22 b");
      await soon(async () => assert.ok(await page.$('#search-results-list [data-pick-id="Kepler-22_b"]'), at + " found"));
      await exoPick(page, "Kepler-22_b");
      await soon(async () => assert.match(await page.textContent("#det-exo-card"), /Chu kỳ.*290 ngày/, at));
      const card = await page.textContent("#det-exo-card");
      assert.match(card, /cân bằng/, at + " temperature is said to be equilibrium");
      assert.match(card, /dưới 9,1× khối lượng Trái Đất/, at + " an upper limit is shown as a limit");
      assert.match(card, /Độ lệch tâm quỹ đạodưới 0,72/, at);
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("det-lbl-best").parentElement).display), "none", at + " no viewing advice for a planet");
      assert.doesNotMatch(await page.innerText("#detail-sheet"), /TIỀM NĂNG SỰ SỐNG|Vùng ở được|habitable/i, at);
      if (process.env.EXO_LOG) console.log(at, await page.innerText("#detail-sheet"));
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("det-phys-card")).display), "none", at + " no star physics on a planet");
      await page.click("#det-exo-card .exo-go");
      await page.waitForSelector("#exo-sys canvas");
      assert.deepEqual(await smallButtons(page, "#exo-sys"), [], at);
      assert.equal(await overflowX(page), 0, at);
      assert.equal(await page.evaluate(() => window.SkyExoView.back()), true, at + " Back closes it");
      assert.equal(await page.locator("#exo-sys").count(), 0, at);
      assert.deepEqual(errors, [], at);
      await ctx.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-238: TRAPPIST-1 moves with its real periods; a host star, a hand card and the lists lead to planets", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    const { ctx, page, errors } = await exoPage(browser, srv.url, 1366, 768);
    await page.evaluate(() => window.SkyExo.load().then((s) => window.SkyExoView.openSystem(s.hosts.find((x) => x.name === "TRAPPIST-1").i, -1)));
    await soon(async () => assert.ok((await page.evaluate(() => window.SkyExoView.debug()))?.frames > 3));
    const view = () => page.evaluate(() => window.SkyExoView.debug());
    const a = await view();
    assert.equal(a.planets.map((p) => p.name.slice(-1)).join(""), "bcdefgh");
    assert.ok(a.planets.every((p) => Math.abs(Math.hypot(p.x, p.z) - p.a) < 1e-6), "each on its orbit, at its true distance");
    await page.waitForTimeout(1200);
    const b = await view(), turn = (p, q) => (Math.atan2(-q.z, q.x) - Math.atan2(-p.z, p.x) + 4 * Math.PI) % (2 * Math.PI);
    const moved = b.days - a.days;
    assert.ok(moved > 0);
    for (const k of [0, 3]) assert.ok(Math.abs(turn(a.planets[k], b.planets[k]) - (moved / a.planets[k].days * 2 * Math.PI) % (2 * Math.PI)) < 0.02, "period of " + a.planets[k].name);
    assert.equal(await page.locator("#exo-sys .exo-trow").count(), 7, "the table of the whole system");
    await page.click('#exo-sys .exo-trow[aria-label="TRAPPIST-1 e"]');
    assert.match(await page.textContent("#exo-sys .exo-info"), /Có thể có nước lỏng nếu có khí quyển phù hợp/);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#exo-sys").count(), 0);

    await exoType(page, "HD 209458");
    await soon(async () => assert.ok(await page.$('#search-results-list [data-pick-id="NM:HIP108859"]')));
    await exoPick(page, "NM:HIP108859");
    await page.click("#thud-btn-info");
    await soon(async () => assert.match(await page.textContent("#det-exo-card"), /HD 209458 b/, "the catalogue star shows its planet"));

    await exoType(page, "Proxima b");
    await soon(async () => assert.ok(await page.$('#search-results-list [data-pick-id="Proxima_b"]'), "the hand-written card wins"));
    assert.equal(await page.locator('#search-results-list [data-pick-id="Proxima_Cen_b"]').count(), 0);

    await page.evaluate(() => window.SkyExoView.openLists("earthlike"));
    await page.waitForSelector("#exo-lists .exo-row");
    assert.match(await page.textContent("#exo-lists .exo-sub"), /\d\.\d{3} hành tinh đã xác nhận/);
    assert.deepEqual(await smallButtons(page, "#exo-lists"), []);
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-238: the universe map shows the systems and a tap opens one; with no file the app still works", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo(); const browser = await chromium.launch();
  try {
    const { ctx, page, errors } = await exoPage(browser, srv.url, 384, 677);
    await page.evaluate(() => { window.__skyDebug.regOpen("Sun", "sys"); });
    await page.waitForFunction(() => window.SkyWebGLEngine && window.SkyWebGLEngine.uniStatus, null, { timeout: 40000 });
    await page.evaluate(() => window.__skyDebug.uniSetLevel("neigh"));
    const E = () => page.evaluate(() => {
      const S = window.SkyWebGLEngine.system, L = S && S.uni && S.uni.levels.neigh;
      return L && L.exo ? L.exo.geometry.attributes.position.count : 0;
    });
    await soon(async () => assert.ok(await E() > 20, "systems within 22 light years"), 30000);
    // tap a system point that carries no name of its own: the map's card offers its planets
    await page.waitForTimeout(2500);
    const points = await page.evaluate(() => {
      const r = document.getElementById("sky-canvas").getBoundingClientRect(), found = new Map();
      for (let y = r.height * 0.3; y < r.height * 0.7; y += 6) for (let x = 20; x < r.width - 20; x += 6) {
        const it = window.SkyExoView.uniTap(x, y, "neigh");
        if (it && !found.has(it.id)) found.set(it.id, { x: x + r.left, y: y + r.top });
      }
      return [...found.values()];
    });
    assert.ok(points.length, "systems on the screen");
    let open = false;   // a named star close by may take the tap first: try the next system
    for (const at of points.slice(0, 12)) {
      await page.mouse.click(at.x, at.y);
      await page.waitForTimeout(600);
      if (await page.locator("#sys-card-exo").isVisible()) { open = true; break; }
    }
    assert.ok(open, "the card leads into the system");
    assert.equal(await page.evaluate(() => document.getElementById("sys-card-exo").previousElementSibling.id), "sys-card-fly", "with the card's other actions");
    await page.click("#sys-card-exo");
    await page.waitForSelector("#exo-sys canvas");
    assert.deepEqual(errors, []);
    await ctx.close();

    const bare = await browser.newContext({ viewport: { width: 384, height: 677 }, serviceWorkers: "block" }), p = await bare.newPage(), errs = [];
    p.on("pageerror", (e) => errs.push(String(e)));
    await p.route("**/assets/live/exoplanets.json*", (r) => r.fulfill({ status: 404, body: "" }));
    await p.addInitScript(() => { try { localStorage.setItem("skw_firstrun_v1", "1"); } catch (e) { /* no storage */ } });
    await p.goto(srv.url);
    await p.waitForFunction(() => !!window.__skyDebug);
    await p.waitForTimeout(1000);
    await exoType(p, "Proxima b");
    await soon(async () => assert.ok(await p.$('#search-results-list [data-pick-id="Proxima_b"]')));
    await exoType(p, "sao có hành tinh");
    await p.waitForTimeout(800);
    assert.equal(await p.locator("[data-exo-lists]").count(), 0, "no way into lists that have nothing in them");
    assert.deepEqual(errs, []);
    await bare.close();
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-240: low orbit over real ground. */
// The spread of the light in the lower half of the picture as it is drawn now (0: nothing but one tone).
const relief240 = (page) => page.evaluate(async () => {
  const shot = window.__voyageSky.frame({ picture: true }), image = new Image();
  image.src = shot.picture;
  await image.decode();
  const c = document.createElement("canvas"), w = (c.width = 200), h = (c.height = 100), g = c.getContext("2d");
  g.drawImage(image, 0, image.height / 2, image.width, image.height / 2, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  let sum = 0, square = 0;
  for (let i = 0; i < px.length; i += 4) { const v = (px[i] * .299 + px[i + 1] * .587 + px[i + 2] * .114) / 255; sum += v; square += v * v; }
  return { mean: sum / (w * h), spread: Math.sqrt(Math.max(0, square / (w * h) - (sum / (w * h)) ** 2)) };
});
const ground240 = (page) => page.waitForFunction(() => window.__orbit.down && window.__orbit.ground.settled && window.__orbit.ground.drawn > 0, null, { timeout: 300000, polling: 500 });
async function atMoon240(v) {
  await v.open("lang=vi&debug=1");
  await v.setOut("Moon", "#jump");
  await v.page.waitForSelector("#descend", { state: "visible" });
}

test("SKY-240: down to low orbit and the ground is drawn, the pace, back up; the save is untouched", { skip, timeout: 1500000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    for (const [width, height] of [[384, 677], [773, 337], [1366, 768]]) {
      const at = width + "x" + height, v = await voyagePage(browser, srv, { width, height }), { page } = v, entered = Date.now();
      await v.open("lang=vi&debug=1");
      await v.setOut("Moon", "#jump");
      await page.waitForSelector("#descend", { state: "visible" });
      const before = await v.saved();
      await page.tap("#descend");
      await ground240(page);
      await page.waitForSelector("#low", { state: "visible" });
      // on a small screen the panel folds itself after some seconds, to leave the ground in view
      if (height < 700) {
        await page.waitForSelector("#low.folded", { timeout: 120000 });
        await page.tap("#lowFold");
      }
      assert.match(await page.innerText("#lowMade"), /dưới 1\.200 m là dựng thêm/, at);
      assert.match(await page.innerText("#low"), /100 km/, at);
      assert.match(await page.innerText("#low"), /1,63 km\/s/, at);
      assert.match(await page.innerText("#low"), /vùng đêm|Trời sáng/, at);
      const seen = await relief240(page);
      // one flat tone would have a spread of nothing; a phone's narrow window shows less of the craters
      assert.ok(seen.mean > .08 && seen.spread > .025, at + " the ground: " + JSON.stringify(seen));
      // every control of the panel is large enough and can be reached
      for (const q of ["#climb", "#lowFold", "#lowPace button:nth-child(3)", "#logButton", "#map", "#options"]) {
        const box = await page.locator(q).boundingBox();
        assert.ok(box.width >= 43.5 && box.height >= 43.5 && box.x >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1, at + " " + q + " " + JSON.stringify(box));
      }
      const place = () => page.evaluate(() => window.__orbit.facts().where.lat);
      await page.tap('#lowPace button[data-k="60"]');
      const first = await place();
      await page.waitForTimeout(1500);
      assert.ok(Math.abs(await place() - first) > 1, at + " time runs sixty times as fast");
      await page.tap("#lowFold");
      assert.equal(await page.isVisible("#climb"), false, at);
      await page.tap("#lowFold");
      await page.tap("#climb");
      await page.waitForSelector("#low", { state: "hidden" });
      await page.waitForSelector("#descend", { state: "visible" });
      const after = await v.saved();
      assert.deepEqual([after.local, after.orientation, after.course], [before.local, before.orientation, before.course], at);
      // the place among the stars goes along with the Moon, about 30 km/s round the Sun, and no further
      const km = Math.hypot(...after.at.map((x, i) => x - before.at[i])) * 9.4607e12;
      assert.ok(km <= 33 * ((Date.now() - entered) / 1000 + 5), at + " moved " + km + " km");
      assert.equal(await page.evaluate(() => window.__orbit.ground.held), 0, at + " the tiles are given back");
      assert.deepEqual(v.errors, [], at);
      await v.context.close();
    }
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-240: a page opened again goes on in orbit; setting out ends it", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const v = await voyagePage(browser, srv), { page } = v;
    await atMoon240(v);
    await page.tap("#descend");
    await ground240(page);
    const state = await page.evaluate(() => localStorage.getItem("skyward_voyage_orbit_v1"));
    assert.equal(JSON.parse(state).body, "Moon");
    // on the night side one button moves the ship round its circle to just before the Sun comes up
    for (let turn = 0; turn < 1; turn += .05) {
      await page.evaluate((t) => window.__orbit.seek(t, 1), turn);
      await page.waitForTimeout(400);
      if (await page.evaluate(() => { const f = window.__orbit.facts(); return !f.day && !!f.until; })) break;
    }
    await page.waitForSelector("#toDay", { state: "visible" });
    await page.tap("#toDay");
    await page.waitForFunction(() => window.__orbit.facts().day, null, { timeout: 120000, polling: 500 });
    await page.waitForSelector("#toDay", { state: "hidden" });
    const kept = await page.evaluate(() => localStorage.getItem("skyward_voyage_orbit_v1"));
    await v.open("lang=vi&debug=1");
    await ground240(page);
    assert.equal(await page.evaluate(() => localStorage.getItem("skyward_voyage_orbit_v1")), kept, "the clock carries it, nothing is rewritten");
    await page.tap("#map");
    await page.tap('[data-id="Mars"]');
    await page.tap("#jump");
    await page.waitForSelector("#low", { state: "hidden" });
    assert.equal(await page.evaluate(() => localStorage.getItem("skyward_voyage_orbit_v1")), null);
    await page.waitForSelector("#descend", { state: "visible" });
    assert.deepEqual(v.errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-240: with the network gone the coarse ground stays; two rounds at sixty do not grow the memory", { skip, timeout: 1500000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const v = await voyagePage(browser, srv), { page } = v;
    // only the two coarsest levels get through
    await page.route(/assets\/surface\/moon\/[2-9]-/, (r) => r.abort());
    await atMoon240(v);
    await page.tap("#descend");
    await page.waitForFunction(() => window.__orbit.down && window.__orbit.ground.covered && window.__orbit.ground.drawn > 0, null, { timeout: 300000, polling: 500 });
    await page.waitForTimeout(3000);
    const seen = await relief240(page);
    assert.ok(seen.spread > .015, "coarse ground " + JSON.stringify(seen));
    assert.deepEqual(v.errors.filter((e) => !/Failed to load resource/.test(e)), []);
    await page.unroute(/assets\/surface\/moon\/[2-9]-/);
    const round = async () => {
      for (let i = 0; i < 10; i++) {
        await page.evaluate((t) => window.__orbit.seek(t, 60), i / 10);
        await page.waitForTimeout(1200);
      }
      return page.evaluate(() => { const o = window.__orbit, f = window.__voyageSky.frame(); return { held: o.ground.held, textures: f.textures, geometries: f.geometries }; });
    };
    await page.waitForTimeout(8000);
    const one = await round(), two = await round();
    // a slow machine holds fewer tiles after the first round: what counts is what the tiles do not explain
    const rest = (o) => [o.textures - 2 * o.held, o.geometries - o.held];
    const [t1, g1] = rest(one), [t2, g2] = rest(two);
    assert.ok(two.held <= 160 && t2 <= t1 + 10 && g2 <= g1 + 6, JSON.stringify({ one, two }));
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-240: the pictures lie where the heights lie", { skip, timeout: 300000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const v = await voyagePage(browser, srv), { page } = v;
    await v.open();
    const light = await page.evaluate(async () => {
      // mean brightness of the picture within a few texels of a place, from the level 3 tiles
      const at = async (dir, lat, lon) => {
        const size = 22.5, x = Math.floor((lon + 180) / size), y = Math.floor((90 - lat) / size);
        const buffer = await (await fetch(`./assets/surface/${dir}/3-${x >> 1}-${y >> 1}.bin`)).arrayBuffer(), d = new DataView(buffer);
        let from = 0;
        for (let k = (y & 1) * 2 + (x & 1); k > 0; k--) from += 26 + d.getUint32(from + 18, true) + d.getUint32(from + 22, true);
        const length = d.getUint32(from + 18, true);
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(buffer, from + 26, length)], { type: "image/webp" }), { colorSpaceConversion: "none" });
        const c = document.createElement("canvas"), n = (c.width = c.height = bitmap.width), g = c.getContext("2d");
        g.drawImage(bitmap, 0, 0);
        const px = g.getImageData(Math.round(((lon + 180) / size - x) * (n - 2)) - 2, Math.round(((90 - lat) / size - y) * (n - 2)) - 2, 7, 7).data;
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += px[i] * .299 + px[i + 1] * .587 + px[i + 2] * .114;
        return sum / 49;
      };
      return {
        aristarchus: await at("moon", 23.7, -47.45), procellarum: await at("moon", 21, -55), mirrored: await at("moon", 23.7, 47.45),
        syrtis: await at("mars", 8.4, 69.5), arabia: await at("mars", 22, 25),
        kuiper: await at("mercury", -11.3, -31.2), near: await at("mercury", -20, -45),
        sputnik: await at("pluto", 20, 178), cthulhu: await at("pluto", -5, 100),
        himalaya: await at("earth", 30, 90), indian: await at("earth", -15, 80),
      };
    });
    assert.ok(light.aristarchus > light.procellarum * 1.5 && light.aristarchus > light.mirrored * 1.3, JSON.stringify(light));
    assert.ok(light.arabia > light.syrtis * 1.25, JSON.stringify(light));
    assert.ok(light.kuiper > light.near * 1.1, JSON.stringify(light));
    assert.ok(light.sputnik > light.cthulhu * 1.6, JSON.stringify(light));
    assert.ok(light.himalaya > light.indian * 1.5, JSON.stringify(light));
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-241: the measured stars far from the Sun */
async function starSky(browser, srv, errors, tier = 1) {
  const page = await browser.newPage({ viewport: { width: 773, height: 337 }, serviceWorkers: "block", reducedMotion: "reduce" });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(new URL("starflight.html?lang=en&debug=1&tier=" + tier, srv.url).href);
  await page.waitForSelector("#loading", { state: "hidden" });
  return page;
}
// put the ship `ly` light-years from the Sun towards Orion and report what the sky is made of
const skyAt = (page, ly) => page.evaluate(async (ly) => {
  const h = window.__voyageSky, at = [-.8 * ly, -.3 * ly, .52 * ly];
  await h.set({ at: ly ? at : [0, 0, .001], aim: [-1, -.1, .2] });
  await h.ready();
  const f = h.frame();
  return { ...h.tune.field.stats(), geometries: f.geometries, standIn: h.tune.round.visible, model: h.tune.field2.visible };
}, ly);

test("SKY-241: one sky of measured stars, at the Sun and far from it; a weak device keeps HYG at the Sun; memory stays level", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const errors = [], asked = [];
    // the weak class keeps HYG alone at the Sun
    const weak = await starSky(browser, srv, errors, 0);
    weak.on("request", (r) => { if (r.url().includes("/assets/stars/gaia/")) asked.push(r.url()); });
    const bare = await skyAt(weak, 0);
    assert.deepEqual([bare.nodes, asked.length], [0, 0], "nothing is fetched at the Sun by a weak device");
    await weak.close();
    const page = await starSky(browser, srv, errors);
    const home = await skyAt(page, 0);
    assert.ok(home.points > 150000 && home.cover > .99 && home.cut > 8.5, "the fainter stars at the Sun: " + JSON.stringify(home));
    const far = await skyAt(page, 1500);
    assert.ok(far.points > 50000 && far.cover > .99, JSON.stringify(far));
    assert.ok(!far.standIn && !far.model, "the stand-in sky and the model stars give way");
    const first = [];
    for (const ly of [300, 900, 2500, 700, 1500]) first.push(await skyAt(page, ly));
    let last;
    for (let round = 0; round < 2; round++) for (const ly of [300, 900, 2500, 700, 1500]) last = await skyAt(page, ly);
    assert.ok(last.points <= 700000 && last.held <= 2000000 && last.nodes < 600, JSON.stringify(last));
    assert.ok(last.geometries <= first.at(-1).geometries + 30, "no growth: " + first.at(-1).geometries + " then " + last.geometries);
    const beyond = await skyAt(page, 9000);
    assert.ok(beyond.standIn, "past their reach the stand-in sky is back");
    // beside a sunlit body the camera is exposed for the body, also on a small frame (live sky: 0.094)
    const moon = await page.evaluate(async () => {
      const h = window.__voyageSky;
      await h.set({ id: "Moon", dist: 4 });
      await h.ready("Moon");
      return { mean: h.frame({ settle: 4 }).mean, cut: h.tune.stars.u.uCut.value };
    });
    assert.ok(moon.mean < .104 && moon.cut < 6.6, "the Moon is the hero: " + JSON.stringify(moon));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-241: without the star files the page goes on with the model sky", { skip, timeout: 900000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch();
  try {
    const errors = [];
    const page = await starSky(browser, srv, errors);
    await page.route("**/assets/stars/gaia/**", (r) => r.abort("internetdisconnected"));
    const far = await skyAt(page, 1500);
    assert.equal(far.nodes, 0);
    assert.ok(far.standIn && far.model, JSON.stringify(far));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await srv.close(); }
});

/* SKY-239: offline downloads. */
const PACK_GL = ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const packState = (page, id, state) => page.waitForSelector(`#packs-sheet [data-pack="${id}"][data-state="${state}"]`, { timeout: 60000 });
for (const [width, height] of [[384, 677], [773, 337], [1366, 768]]) {
  test(`SKY-239: ${width}x${height}: a film is downloaded from the Me tab, plays without a network, is deleted`, { skip, timeout: 180000 }, async () => {
    const server = await serveRepo(), browser = await chromium.launch({ args: PACK_GL });
    try {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000 }), page = await context.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(server.url);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller);
      await page.evaluate(() => document.querySelector('.nav-btn[data-tab="settings"]').click());
      await page.locator("#set-offline").evaluate((b) => b.click());
      await packState(page, "film-collide", "none");
      // calm and touchable: nothing runs off the side, every button is 44 px
      const bad = await page.evaluate(() => [...document.querySelectorAll("#packs-sheet button")].map((b) => b.getBoundingClientRect())
        .filter((r) => r.width < 43.5 || r.height < 43.5 || r.right > innerWidth + 0.5 || r.left < -0.5).length);
      assert.equal(bad, 0);
      await page.click('#packs-sheet [data-pack="film-collide"] .sp-btn.gold');
      await packState(page, "film-collide", "full");
      await page.keyboard.press("Escape");
      assert.equal(await page.locator("#packs-sheet").count(), 0);

      await context.setOffline(true);
      const root = server.url.replace("index.html?debug=1", "");
      await page.goto(root + "films.html?film=universe");
      await page.waitForSelector('#load .sp-away button[data-film="collide"]');
      assert.match(await page.textContent("#load"), /chưa được tải về máy/);
      await page.click('#load .sp-away button[data-film="collide"]');
      await page.waitForFunction(() => window.FILMS && window.FILMS.ready === "collide", null, { timeout: 90000 });
      await page.evaluate(() => window.SkyBack.back());
      await page.click('.sp-mark[data-pack="film-collide"]');
      await page.click('#packs-sheet [data-pack="film-collide"] .sp-btn.quiet');
      await page.click('#packs-sheet [data-pack="film-collide"] .sp-btn.danger');
      await packState(page, "film-collide", "none");
      assert.equal(await page.evaluate(async () => (await SkyPacks.used()).files), 0);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); await server.close(); }
  });
}

test("SKY-239: a download cut in the middle goes on later; a changed file alone is fetched again", { skip, timeout: 120000 }, async () => {
  const { createHash } = await import("node:crypto"), { readFile } = await import("node:fs/promises");
  const server = await serveRepo(), browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 384, height: 677 } }), page = await context.newPage();
    const data = [];
    let cut = true, changed = "";
    await context.route("**/assets/lab/ship/data/**", (route) => {
      const name = route.request().url().split("/").pop();
      if (cut && name > "heal") return route.abort();
      data.push(name);
      return name === changed ? route.fulfill({ body: "new" }) : route.continue();
    });
    await context.route("**/assets/packs.json", async (route) => {
      let text = await readFile(new URL("../../assets/packs.json", import.meta.url), "utf8");
      if (changed) text = text.replace(new RegExp(`(${changed.replace(".", "\\.")}),[0-9a-f]{8},[0-9a-z]+`), `$1,${createHash("sha256").update("new").digest("hex").slice(0, 8)},3`);
      await route.fulfill({ body: text, contentType: "application/json" });
    });
    await page.goto(server.url.replace("index.html?debug=1", "films.html"));
    await page.evaluate(() => SkyPacksUI.open({ focus: "workshop" }));
    await page.click('#packs-sheet [data-pack="workshop"] .sp-btn.gold');
    await packState(page, "workshop", "part");
    assert.match(await page.textContent('#packs-sheet [data-pack="workshop"] .sp-error'), /Mất mạng/);
    const first = data.length;
    assert.ok(first > 3);
    cut = false; data.length = 0;
    await page.click('#packs-sheet [data-pack="workshop"] .sp-btn.gold');
    await packState(page, "workshop", "full");
    // This route counts the workshop files only. The default lab scene is a shared dependency.
    const total = await page.evaluate(async () => (await SkyPacks.status("workshop")).own);
    assert.equal(data.length, total - first, "only what was missing");

    changed = "fea.json"; data.length = 0;
    await page.reload();
    await page.evaluate(() => SkyPacksUI.open({ focus: "workshop" }));
    await packState(page, "workshop", "part");
    await page.click('#packs-sheet [data-pack="workshop"] .sp-btn.gold');
    await packState(page, "workshop", "full");
    assert.deepEqual(data, ["fea.json"]);
  } finally { await browser.close(); await server.close(); }
});

test("SKY-239: the phone app gets a film's files from the site and keeps them; without a network the small maps inside serve", { skip, timeout: 150000 }, async () => {
  const { readFile } = await import("node:fs/promises"), { APP_KEEPS } = await import("../../tools/build-profile.mjs");
  const server = await serveRepo(), browser = await chromium.launch({ args: PACK_GL });
  try {
    const context = await browser.newContext({ viewport: { width: 384, height: 677 }, serviceWorkers: "block" }), page = await context.newPage(), errors = [];
    const here = [], site = [];
    let up = true;
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => { if (/assets\/films\/data\/.*\.(webp|bin|json)$/.test(r.url()) && !r.url().startsWith("https://site.test")) here.push(r.url().split("/assets/")[1]); });
    const file = (p) => readFile(new URL("../../" + p, import.meta.url), "utf8");
    // the page as mobile/build.mjs writes it: the store knows what is inside, the site has another address
    await context.route("**/app/core/packs.js", async (route) => route.fulfill({ contentType: "text/javascript", body: (await file("app/core/packs.js")).replace("var APP = null;", `var APP = ${JSON.stringify(APP_KEEPS)};`) }));
    await context.route("**/app/core/site-config.js", async (route) => route.fulfill({ contentType: "text/javascript", body: (await file("app/core/site-config.js")).replace('var BUILD = "";', 'var BUILD = "https://site.test";') }));
    await context.route("https://site.test/**", async (route) => {
      const path = new URL(route.request().url()).pathname.slice(1);
      if (!up) return route.abort();
      site.push(path);
      await route.fulfill({ body: await readFile(new URL("../../" + path, import.meta.url)), headers: { "Access-Control-Allow-Origin": "*", "Content-Type": path.endsWith("webp") ? "image/webp" : "application/octet-stream" } });
    });
    await page.goto(server.url.replace("index.html?debug=1", "films.html?film=sun"));
    await page.waitForFunction(() => window.FILMS && window.FILMS.ready === "sun", null, { timeout: 90000 });
    assert.ok(site.some((p) => p.startsWith("assets/films/data/")), "from the site");
    assert.deepEqual(here.filter((p) => !APP_KEEPS.includes("assets/" + p)), [], "nothing large is asked of the app itself");
    assert.ok(await page.evaluate(async () => (await SkyPacks.used()).files) > 0, "kept");
    up = false;
    assert.equal(await page.evaluate(() => SkyPacks.src("assets/films/data/hd/earth-night_4k.webp", "assets/films/data/hd/earth-night_2k.webp")), "./assets/films/data/hd/earth-night_2k.webp");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await server.close(); }
});

// SKY-242: the destination must not have been opened online, even once.
for (const [pack, url, scene] of [
  ["workshop", "lab.html?low&exp=ship", "ship"],
  ["lab", "lab.html?low", "drop"],
  ["surface-ceres", "starflight.html?debug=1&tier=0"],
  ["stars-far", "starflight.html?debug=1&tier=1"],
]) test(`SKY-242: first offline visit with ${pack}`, { skip, timeout: 240000 }, async () => {
  const server = await serveRepo(), browser = await chromium.launch({ args: PACK_GL });
  try {
    const context = await browser.newContext({ viewport: { width: 384, height: 677 }, hasTouch: true });
    const home = await context.newPage();
    // SKY-239 exercises the Me tab. Here an inert page keeps the sky renderer and
    // its background downloads out of the cache before the first visit.
    await home.goto(new URL("feedback.html", server.url).href);
    await home.addScriptTag({ url: "./app/core/packs.js" });
    await home.evaluate(id => SkyPacks.download(id), pack);
    assert.ok(await home.evaluate(() => !!navigator.serviceWorker.controller));
    assert.equal(await home.evaluate(async id => (await SkyPacks.status(id)).state, pack), "full");
    await home.close();

    await context.setOffline(true);
    const page = await context.newPage(), errors = [];
    page.on("requestfailed", r => errors.push(r.url() + " " + r.failure().errorText));
    page.on("response", r => { if (!r.ok()) errors.push(r.url() + " " + r.status()); });
    page.on("pageerror", e => errors.push(e.message));
    try {
      await page.goto(new URL(url, server.url).href);
      await page.waitForFunction(id => id ? window.LAB?.S.ready === id :
        window.__deck?.ready && document.querySelector("#loading").hidden, scene, { timeout: 90000 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    } finally { assert.deepEqual(errors, []); }
  } finally { await browser.close(); await server.close(); }
});

test("SKY-246: a fresh browser restores the selected galaxy, level and map camera", { skip, timeout: 180000 }, async () => {
  const server = await serveRepo(), browser = await chromium.launch();
  try {
    const sender = await openTrust(browser, { firstRun: false, url: server.url });
    await sender.page.evaluate(() => {
      window.SkySite = { origin: "https://public.example.test" };
      const d = window.__skyDebug;
      d.uniOpen("local", "M31");
      d.sysSetView(27.125, 105.5, 45);
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async s => { window.__mapLink = s; } } });
    });
    await sender.page.click("#sys-card-share");
    await sender.page.click("#snap-link");
    await sender.page.waitForFunction(() => !!window.__mapLink);
    const link = await sender.page.evaluate(() => window.__mapLink);
    assert.deepEqual(sender.errors, []);
    await sender.context.close();
    const q = new URL(link).searchParams;
    assert.equal(q.get("obj"), "M31");
    assert.equal(q.get("lv"), "local");
    assert.equal(q.get("cam"), "105.5,27.125,45");
    assert.deepEqual([...q.keys()].sort(), ["cam", "lv", "obj", "t", "view"]);
    const { page, errors } = await openTrust(browser, { url: server.url + "&" + q });
    await page.waitForFunction(() => window.__skyDebug.uniState().uniSel === "M31");
    const [u, s] = await page.evaluate(() => [window.__skyDebug.uniState(), window.__skyDebug.sysState()]);
    assert.equal(u.level, "local");
    assert.ok(u.cardVisible);
    assert.deepEqual([s.camLon, s.camLat, s.targetDist], [105.5, 27.125, 45]);
    assert.equal(new URL(page.url()).search, "?debug=1");
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await server.close(); }
});

test("SKY-246: opening a shared lunar view leaves the recipient's voyage and orbit intact", { skip, timeout: 300000 }, async () => {
  const { orbitLink } = await import("../../assets/starflight/orbit-link.mjs");
  const server = await serveRepo(), browser = await chromium.launch({ args: PACK_GL });
  try {
    const page = await browser.newPage({ viewport: { width: 384, height: 677 }, reducedMotion: "reduce" });
    const errors = [], ms = Date.UTC(2026, 3, 12);
    page.on("pageerror", e => errors.push(e.message));
    const keys = ["skyward_voyage_v1", "skyward_voyage_orbit_v1"];
    await page.addInitScript(keys => keys.forEach(k => localStorage.setItem(k, "untouched-" + k)), keys);
    const url = new URL(orbitLink(server.url, "Moon", Math.PI / 2, [0, 0, 0, 1], ms));
    url.searchParams.set("debug", "1");
    url.searchParams.set("tier", "0");
    await page.goto(url.href);
    await page.waitForFunction(() => window.__orbit?.ground.covered && document.querySelector("#loading").hidden, null, { timeout: 120000 });
    const result = await page.evaluate(keys => {
      const o = window.__orbit;
      return [o.state.body, o.pose.ms, o.pose.angle, o.pose.height, keys.map(k => localStorage.getItem(k))];
    }, keys);
    assert.deepEqual(result, ["Moon", ms, Math.PI / 2, 100, keys.map(k => "untouched-" + k)]);
    assert.ok(await page.isHidden("#climb"));
    assert.ok(await page.isVisible("#back"));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await server.close(); }
});

test("SKY-253: camera view switcher works across 4 viewports, keyboard, flight states, loading/error, and persists", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch({ args: PACK_GL });
  const visibleBox = (page, sel) => page.evaluate(s => {
    const el = document.querySelector(s);
    if (!el || el.hidden) return null;
    const st = getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) === 0) return null;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null;
  }, sel);
  const overlaps = (a, b) => !!(a && b && a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.t < b.b - 0.5 && a.b > b.t + 0.5);
  try {
    // 1. All four viewport sizes: wide segmented bar vs compact popover, touch targets >= 44px, instruments rule.
    for (const [width, height] of [[384, 677], [773, 337], [1366, 768], [1871, 897]]) {
      const compact = width < 640 || height < 500, at = `${width}x${height}`;
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: compact, serviceWorkers: "block" });
      const page = await ctx.newPage(); page.setDefaultTimeout(90000);
      const errors = []; page.on("pageerror", e => errors.push(e.message));
      await page.goto(new URL("starflight.html?lang=vi", srv.url).href);
      await page.waitForSelector("#loading", { state: "hidden" });
      await page.waitForSelector('#space[data-view="cabin"]');
      assert.equal(await page.locator("#settings #cameras, #settings #cabin, #settings #external, #settings #clear").count(), 0, at + " no duplicate in settings");
      assert.equal(await visibleBox(page, "#instruments"), null, at + " instruments hidden in cabin");
      if (compact) {
        const pick = await visibleBox(page, "#cameraPick");
        assert.ok(pick && pick.w >= 43.5 && pick.h >= 43.5, at + " pick >=44px " + JSON.stringify(pick));
        assert.equal(await visibleBox(page, "#cameraMenu"), null, at + " menu closed initially");
        // Tap outside closes (avoid ASTRA radio bar near top-centre)
        await page.tap("#cameraPick");
        await page.waitForSelector("#cameraMenu", { state: "visible" });
        for (const id of ["#cabin", "#external", "#clear"]) {
          const b = await visibleBox(page, id);
          assert.ok(b && b.w >= 43.5 && b.h >= 43.5 && b.l >= -1 && b.r <= width + 1 && b.t >= -1 && b.b <= height + 1, at + " " + id + " " + JSON.stringify(b));
          assert.equal(await page.locator(id + " svg").count(), 1, at + " icon " + id);
        }
        await page.mouse.click(16, Math.round(height * 0.45));
        assert.equal(await visibleBox(page, "#cameraMenu"), null, at + " outside tap closes");
        // Escape closes popover without opening #settings
        await page.tap("#cameraPick");
        await page.waitForSelector("#cameraMenu", { state: "visible" });
        await page.keyboard.press("Escape");
        assert.equal(await visibleBox(page, "#cameraMenu"), null, at + " Escape closes");
        assert.equal(await page.evaluate(() => document.getElementById("settings").open), false, at + " Escape does not open settings");
        // Back closes popover
        await page.tap("#cameraPick");
        await page.waitForSelector("#cameraMenu", { state: "visible" });
        assert.equal(await page.evaluate(() => window.SkyBack.back()), true, at + " SkyBack handled");
        assert.equal(await visibleBox(page, "#cameraMenu"), null, at + " SkyBack closes");
        // Switch via popover to clear, then external
        await page.tap("#cameraPick");
        await page.tap("#clear");
      } else {
        assert.equal(await visibleBox(page, "#cameraPick"), null, at + " pick hidden on wide");
        const boxes = [];
        for (const id of ["#cabin", "#external", "#clear"]) {
          const b = await visibleBox(page, id);
          assert.ok(b && b.w >= 43.5 && b.h >= 43.5, at + " " + id + " >=44px " + JSON.stringify(b));
          assert.equal(await page.locator(id + " svg").count(), 1, at + " icon " + id);
          assert.ok((await page.innerText(id)).trim().length > 0, at + " label " + id);
          boxes.push(b);
        }
        assert.ok(boxes[0].r <= boxes[1].l + 2 && boxes[1].r <= boxes[2].l + 2, at + " three joined inline buttons");
        assert.equal(await page.getAttribute("#cabin", "aria-pressed"), "true", at);
        await page.click("#clear");
      }
      await page.waitForSelector('#space[data-view="clear"]');
      const instClear = await visibleBox(page, "#instruments"), footBox = await visibleBox(page, "footer");
      assert.ok(instClear, at + " instruments visible in clear");
      assert.equal(overlaps(instClear, footBox), false, at + " instruments clear of footer");
      // External via keyboard C -> cabin -> external
      await page.keyboard.press("c");
      await page.waitForSelector('#space[data-view="cabin"]');
      assert.equal(await visibleBox(page, "#instruments"), null, at + " instruments hidden back in cabin");
      await page.keyboard.press("c");
      await page.waitForSelector('#space[data-view="external"]');
      const instExt = await visibleBox(page, "#instruments"), camBox = await visibleBox(page, "#cameras");
      assert.ok(instExt && camBox, at + " instruments & cameras visible in external");
      assert.equal(overlaps(instExt, camBox), false, at + " instruments clear of cameras");
      assert.equal(overlaps(instExt, await visibleBox(page, "footer")), false, at + " instruments clear of footer ext");
      assert.deepEqual(errors, [], at);
      await ctx.close();
    }

    // 2. Loading (aria-busy & not aria-pressed while pending), error fallback, persistence, under way, Ngắm, jump.
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, serviceWorkers: "block" });
    const page = await ctx.newPage(); page.setDefaultTimeout(90000);
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    let req = 0, release;
    const held = new Promise(r => { release = r; });
    await page.route("**/fleet/pelagos.skm", async route => {
      req++;
      if (req === 1) { await held; return route.fulfill({ status: 200, body: "unavailable" }); }
      return route.continue();
    });
    await page.goto(new URL("starflight.html?lang=vi", srv.url).href);
    await page.waitForSelector("#loading", { state: "hidden" });
    await page.click("#external");
    await page.waitForFunction(() => document.getElementById("external").getAttribute("aria-busy") === "true");
    assert.equal(await page.getAttribute("#external", "aria-pressed"), "false", "must not appear switched while loading");
    assert.equal(await page.getAttribute("#cabin", "aria-pressed"), "true", "cabin remains active while loading");
    assert.equal(await page.getAttribute("#space", "data-view"), "cabin");
    release();
    await page.waitForFunction(() => document.getElementById("words").textContent.includes("Không tải được mẫu tàu"));
    assert.equal(await page.getAttribute("#external", "aria-busy"), "false");
    assert.equal(await page.getAttribute("#external", "aria-pressed"), "false");
    assert.equal(await page.getAttribute("#cabin", "aria-pressed"), "true");
    // Retry succeeds and persists across reload
    await page.click("#external");
    await page.waitForSelector('#space[data-view="external"]');
    assert.equal(await page.getAttribute("#external", "aria-busy"), "false");
    assert.equal(await page.getAttribute("#external", "aria-pressed"), "true");
    await page.reload();
    await page.waitForSelector("#loading", { state: "hidden" });
    await page.waitForSelector('#space[data-view="external"]');
    assert.equal(await page.getAttribute("#external", "aria-pressed"), "true", "persisted external view");
    await page.click("#clear");
    await page.waitForSelector('#space[data-view="clear"]');
    await page.reload();
    await page.waitForSelector("#loading", { state: "hidden" });
    await page.waitForSelector('#space[data-view="clear"]');
    assert.equal(await page.getAttribute("#clear", "aria-pressed"), "true", "persisted clear view");
    // Jump hides #cameras; stopping charge restores it
    await page.click("#leap");
    await page.waitForSelector("#leapCard[open]");
    await page.click("#leapGo");
    await page.waitForFunction(() => document.body.classList.contains("jumping"));
    assert.equal(await visibleBox(page, "#cameras"), null, "hidden while jumping");
    await page.click("#brake");
    await page.waitForFunction(() => !document.body.classList.contains("jumping"));
    assert.ok(await visibleBox(page, "#cameras"), "visible again after jump cancelled");
    // Under way: #cameras visible & usable, #paceBar clear of #cameras; Ngắm hides #cameras
    await page.click("#map");
    await page.click('[data-id="Proxima Centauri"]');
    await page.click("#sail");
    await page.waitForSelector("#watch");
    assert.ok(await visibleBox(page, "#cameras"), "visible under way");
    await page.click("#cabin");
    await page.waitForSelector('#space[data-view="cabin"]');
    await page.click("#pace");
    await page.waitForSelector("#paceBar", { state: "visible" });
    assert.equal(overlaps(await visibleBox(page, "#paceBar"), await visibleBox(page, "#cameras")), false, "paceBar clear of cameras");
    await page.click("#observe");
    await page.waitForFunction(() => document.body.classList.contains("observe"));
    assert.equal(await visibleBox(page, "#cameras"), null, "hidden in observe mode");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.body.classList.contains("observe"));
    assert.ok(await visibleBox(page, "#cameras"), "visible after exiting observe");
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); await srv.close(); }
});

test("SKY-254: cinematic passage drifts by true velocity, respects zones, keeps save identical, and toggles 50x with no leak", { skip, timeout: 600000 }, async () => {
  const srv = await serveRepo(), browser = await chromium.launch({ args: PACK_GL });
  try {
    const v = await voyagePage(browser, srv, { width: 1366, height: 768 });
    const { page } = v;
    await v.open("lang=vi&debug=1&seed=254");
    await page.click("#external");
    await page.waitForSelector('#space[data-view="external"]');
    await page.waitForFunction(() => window.__passage && window.__passage.mode === "cinematic");
    // Stationary at Earth: visualSpeed must be 0
    const rest = await page.evaluate(() => ({ v: window.__passage.visualSpeed, s: window.__passage.speedKms, z: window.__passage.zone }));
    assert.equal(rest.s, 0);
    assert.equal(rest.v, 0);
    assert.equal(rest.z, "inner");
    // Settings toggle & #sources explanation exist; no overlay disclaimer text added on canvas
    await page.click("#options");
    assert.match(await page.innerText("#passageMode"), /Điện ảnh/);
    assert.ok((await page.innerText("#passageInfo")).length > 10);
    assert.match(await page.innerText("#sources"), /Điện ảnh/);
    await page.click("#passageMode");
    assert.match(await page.innerText("#passageMode"), /Thực tế/);
    assert.equal(await page.evaluate(() => window.__passage.mode), "realistic");
    await page.click("#passageMode");
    assert.equal(await page.evaluate(() => window.__passage.mode), "cinematic");
    await page.click("#settings .close");

    // Start real voyage to Moon: accelerating (rise) -> drift nose->tail (+Z)
    await v.setOut("Moon");
    await page.waitForFunction(() => window.__passage.visualSpeed > 0.05 && window.__passage.counts.dust > 0 && window.__passage.drift[2] > 0.9, null, { timeout: 60000 });
    const rise = await page.evaluate(() => ({
      drift: window.__passage.drift,
      speed: window.__passage.speedKms,
      vis: window.__passage.visualSpeed,
      shipClear: window.__passage.minShipClearance,
      camClear: window.__passage.minCamClearance,
      counts: window.__passage.counts,
      saved: localStorage.getItem("skyward_voyage_v1"),
    }));
    assert.ok(rise.drift[2] > 0.9, "accelerating drift should be +Z: " + JSON.stringify(rise.drift));
    assert.ok(rise.vis > 0, "visualSpeed > 0 while under way");
    assert.ok(rise.shipClear >= 11, "ship clearance " + rise.shipClear);
    assert.ok(rise.camClear >= 7, "cam clearance " + rise.camClear);
    assert.ok(rise.counts.dust > 0, "dust active in cinematic mode");

    // Save invariance between cinematic and realistic modes
    await page.evaluate(() => window.__passage.setMode("realistic"));
    await page.waitForFunction(() => window.__passage.counts.dust === 0 && window.__passage.counts.rocks === 0, null, { timeout: 60000 });
    const realCounts = await page.evaluate(() => window.__passage.counts);
    assert.equal(realCounts.dust, 0);
    assert.equal(realCounts.rocks, 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("skyward_voyage_v1")), rise.saved, "realistic toggle must not change save");
    await page.evaluate(() => window.__passage.setMode("cinematic"));
    await page.waitForFunction(() => window.__passage.counts.dust > 0, null, { timeout: 60000 });

    // Braking phase (tail-first): drift must flip to tail->nose (-Z)
    await v.later(9500);
    await v.open("lang=vi&debug=1&seed=254");
    if (await page.isVisible("#awayClose")) await page.click("#awayClose");
    await page.waitForSelector('#space[data-view="external"]');
    await page.waitForFunction(() => window.__passage.drift[2] < -0.9, null, { timeout: 60000 });
    const fall = await page.evaluate(() => ({ drift: window.__passage.drift, vis: window.__passage.visualSpeed }));
    assert.ok(fall.drift[2] < -0.9, "braking drift should be -Z: " + JSON.stringify(fall.drift));

    // Toggle 50 times (cinematic<->realistic and cabin<->external): zero geometry/texture leak once loaded & warmed up
    await page.waitForFunction(() => window.__passage.rocksReady && window.__passage.memory()?.geometries > 0, null, { timeout: 60000 });
    await page.evaluate(async () => {
      const wait2 = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      document.getElementById("cabin").click(); await wait2();
      document.getElementById("external").click(); await wait2();
      window.__passage.setMode("realistic"); await wait2();
      window.__passage.setMode("cinematic"); await wait2();
    });
    const beforeMem = await page.evaluate(() => window.__passage.memory());
    assert.ok(beforeMem && beforeMem.geometries > 0);
    for (let i = 0; i < 50; i++) {
      await page.evaluate(m => window.__passage.setMode(m), i % 2 === 0 ? "realistic" : "cinematic");
      if (i % 5 === 0) await page.evaluate(() => { document.getElementById("cabin").click(); document.getElementById("external").click(); });
    }
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    const afterMem = await page.evaluate(() => window.__passage.memory());
    assert.ok(afterMem.geometries <= beforeMem.geometries, `geometry leak: ${beforeMem.geometries} -> ${afterMem.geometries}`);
    assert.ok(afterMem.textures <= beforeMem.textures, `texture leak: ${beforeMem.textures} -> ${afterMem.textures}`);
    assert.deepEqual(v.errors, []);
    await v.context.close();
  } finally { await browser.close(); await srv.close(); }
});
