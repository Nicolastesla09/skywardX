import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../assets/vendor/astronomy.browser.min.js");
const MS = require("../app/astronomy/my-star.js");
const BT = require("../assets/my-sky/birth.js");
const BUI = require("../assets/my-sky/birth-ui.js");

test("SKY-207: Profile A daytime birth (2000-01-10 10:30 Asia/Ho_Chi_Minh) resolves Sun ~289.18 deg Capricorn in Sgr, ruler Saturn", () => {
  const res = BT.resolveBirthInstant({
    dob: "2000-01-10",
    birthTime: "10:30",
    birthTz: "Asia/Ho_Chi_Minh",
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, "exact");
  assert.equal(new Date(res.utcMs).toISOString(), "2000-01-10T03:30:00.000Z");

  const obsA = { lat: 10.8231, lon: 106.6297 };
  const sun = MS.where(A, "Sun", res.utcMs, obsA);
  assert.equal(sun.up, true, "Profile A was born during daytime — Sun must be above horizon");
  assert.ok(sun.alt > 20, `expected bright daytime Sun alt > 20 deg, got ${sun.alt}`);

  const sunLon = MS.eclLon(A, "Sun", res.utcMs, false);
  assert.ok(Math.abs(sunLon - 289.18) < 0.25, `expected Sun lon ~289.18 deg, got ${sunLon}`);
  const sign = MS.sunSign(A, res.utcMs);
  assert.equal(sign, 9, "289.18 deg is Capricorn (index 9)");
  assert.equal(MS.SIGNS[sign].en, "Capricorn");
  assert.equal(MS.ruler(sign), "Saturn");
  assert.equal(sun.con && sun.con.symbol, "Sgr", "Sun was astronomically in Sagittarius (Sgr) despite tropical Capricorn sign");
});

test("SKY-207: Profile B nighttime birth (1998-06-15 22:15 America/New_York) resolves Sun below horizon", () => {
  const res = BT.resolveBirthInstant({
    dob: "1998-06-15",
    birthTime: "22:15",
    birthTz: "America/New_York",
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, "exact");
  assert.equal(new Date(res.utcMs).toISOString(), "1998-06-16T02:15:00.000Z");

  const obsB = { lat: 40.7128, lon: -74.006 };
  const sun = MS.where(A, "Sun", res.utcMs, obsB);
  assert.equal(sun.up, false, "Profile B was born at 22:15 EDT — Sun must be below horizon");

  const salient = BUI.pickSalientBirthBody(A, MS, res.utcMs, obsB);
  assert.ok(["Moon", "Venus", "Jupiter", "Mars", "Saturn"].includes(salient), `salient night body expected, got ${salient}`);
});

test("SKY-207: pickSalientBirthBody chooses visible real body for Profile A daytime", () => {
  const msA = Date.UTC(2000, 0, 10, 3, 30, 0);
  const obsA = { lat: 10.8231, lon: 106.6297 };
  const picked = BUI.pickSalientBirthBody(A, MS, msA, obsA);
  const w = MS.where(A, picked, msA, obsA);
  assert.equal(w.up, true, `Picked body ${picked} should be above horizon at birth`);
  assert.ok(["Moon", "Sun"].includes(picked), `Expected Moon or Sun for Profile A, got ${picked}`);
});

test("SKY-207: open() rejects empty-string coords while keeping numeric 0 valid (observer isolation)", () => {
  const prevDoc = globalThis.document;
  const prevBT = globalThis.SkyBirthTime;
  const prevS = globalThis.SkyMySkySession;
  const prevA = globalThis.Astronomy;
  const prevMS = globalThis.SkyMyStar;

  let openedSession = null;
  let quickModalOpened = false;
  try {
    globalThis.SkyBirthTime = BT;
    globalThis.Astronomy = A;
    globalThis.SkyMyStar = MS;
    globalThis.SkyMySkySession = {
      openMySky: (o) => { openedSession = o; },
      patch: () => {},
    };
    globalThis.document = {
      body: { appendChild: () => {} },
      createElement: () => ({
        id: "", className: "", hidden: false, style: {}, textContent: "", value: "", type: "",
        children: [],
        setAttribute() {},
        appendChild(c) { this.children.push(c); return c; },
        addEventListener() {},
      }),
    };

    // Empty string birthLat/birthLon must NOT coerce to (0, 0)
    BUI.open({ dob: "2000-01-10", birthTime: "10:30", birthLat: "", birthLon: "", birthTz: "UTC" }, { lang: "en" });
    assert.equal(openedSession, null, "empty-string coords must open quick modal instead of launching at (0,0)");
    quickModalOpened = true;

    // Numeric 0, 0 MUST be accepted as a valid coordinate!
    BUI.open({
      id: "p0",
      dob: "2000-01-10",
      birthTime: "10:30",
      birthLat: 0,
      birthLon: 0,
      birthTz: "UTC",
      birthPlace: "Null Island",
    }, { lang: "en" });
    assert.ok(openedSession, "numeric (0,0) coordinates must launch Birth Sky");
    assert.equal(openedSession.observerOverride.lat, 0);
    assert.equal(openedSession.observerOverride.lon, 0);
    assert.equal(openedSession.privateSession, true);
    assert.equal(openedSession.kind, "birth");
    assert.equal(openedSession.calmIntro, true);
    assert.equal(quickModalOpened, true);
  } finally {
    globalThis.document = prevDoc;
    globalThis.SkyBirthTime = prevBT;
    globalThis.SkyMySkySession = prevS;
    globalThis.Astronomy = prevA;
    globalThis.SkyMyStar = prevMS;
  }
});

test("SKY-214: My Sky HUD stays stable with floating recenter pill, full-screen toggle, and preserved FOV", async () => {
  const { readFileSync } = await import("node:fs");
  const ui = readFileSync(new URL("../assets/my-sky/ui.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../assets/my-sky/my-sky.css", import.meta.url), "utf8");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

  assert.match(ui, /id="mysky-full-btn"/);
  assert.match(ui, /mysky-exit-full-btn/);
  assert.match(ui, /mysky-recenter-btn/);
  // Recenter button must be mounted outside #mysky-hud markup
  const hudBlock = ui.match(/hudEl\.innerHTML\s*=\s*\[([\s\S]*?)\]\.join/);
  assert.ok(hudBlock && !hudBlock[1].includes("mysky-recenter-btn"), "recenter button must not live inside #mysky-hud");

  assert.match(css, /\.phone-shell\.mysky-full\s*\{/);
  assert.match(css, /\.mysky-btn\s*\{[^}]*flex-shrink:\s*0/);
  assert.match(css, /\.phone-shell\.mysky-active\s+#sky-compass-bar/);
  assert.match(css, /\.phone-shell\.mysky-active\s+#sky-dome-compass/);
  assert.match(css, /#mysky-exit-full-btn/);

  const focusFn = html.match(/function mySkyFocusBody[\s\S]*?return w;\s*\}/);
  assert.ok(focusFn, "mySkyFocusBody exists");
  assert.match(focusFn[0], /Number\.isFinite\(opts\.fov\)/);
  assert.doesNotMatch(focusFn[0], /opts\.fov\s*\|\|\s*60/);
});
