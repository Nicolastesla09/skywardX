import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const I18nV32 = require("../app/localization/i18n-v32.js");
const UX = require("../app/ui/ux-controls.js");

test("SKY-009: i18n-v32 has complete VI/EN key parity with no mixed ON/OFF or Watermark leakage in VI", () => {
  const viKeys = Object.keys(I18nV32.STRINGS.vi);
  const enKeys = Object.keys(I18nV32.STRINGS.en);
  assert.deepEqual(viKeys.sort(), enKeys.sort());

  for (const k of viKeys) {
    const vi = I18nV32.t(k, "vi");
    const en = I18nV32.t(k, "en");
    assert.ok(vi && vi.length > 0, `Missing VI translation for ${k}`);
    assert.ok(en && en.length > 0, `Missing EN translation for ${k}`);
    assert.doesNotMatch(vi, /: (ON|OFF)$/, `Mixed ON/OFF suffix found in VI string ${k}: ${vi}`);
    assert.doesNotMatch(vi, /\(Watermark\)|Mute Physics/, `Mixed English term found in VI string ${k}: ${vi}`);
  }
});

test("SKY-009: UXControls Basic/Advanced mode persists and toggles document classes cleanly", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
  };
  try {
    assert.equal(UX.getUiMode(), "basic");
    assert.equal(UX.setUiMode("advanced"), "advanced");
    assert.equal(UX.getUiMode(), "advanced");
    assert.equal(UX.setUiMode("bogus"), "basic");

    const classSet = new Set();
    const attrs = { basic: "", adv: "" };
    const fakeDoc = {
      documentElement: {
        classList: {
          toggle(cls, on) {
            if (on) classSet.add(cls);
            else classSet.delete(cls);
          },
        },
      },
      getElementById(id) {
        if (id === "set-ui-basic") return { setAttribute: (k, v) => { if (k === "aria-pressed") attrs.basic = v; } };
        if (id === "set-ui-advanced") return { setAttribute: (k, v) => { if (k === "aria-pressed") attrs.adv = v; } };
        return null;
      },
    };
    UX.applyUiMode(fakeDoc, "basic");
    assert.ok(classSet.has("ui-basic") && !classSet.has("ui-advanced"));
    assert.equal(attrs.basic, "true");
    assert.equal(attrs.adv, "false");

    UX.applyUiMode(fakeDoc, "advanced");
    assert.ok(classSet.has("ui-advanced") && !classSet.has("ui-basic"));
    assert.equal(attrs.basic, "false");
    assert.equal(attrs.adv, "true");
  } finally {
    delete globalThis.localStorage;
  }
});

test("SKY-009: ui-upgrade.css enforces >=44px touch targets and >=14px body text", () => {
  const css = readFileSync("assets/ui-upgrade.css", "utf8");
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /font-size:\s*14px/);
  assert.match(css, /html\.ui-basic\s+\.ux-advanced-only/);
  assert.match(css, /\.pf-subtab-btn/);
  assert.match(css, /\.natal-privacy-banner/);
});

test("Natal Profile and Account sub-tabs toggle independently and keep panes separated in index.html", () => {
  const accCls = new Set();
  const natCls = new Set(["hidden"]);
  const btnAccCls = new Set(["is-active"]);
  const btnNatCls = new Set();
  const attrs = { acc: "true", nat: "false" };
  const panel = { scrollTop: 120 };
  const texts = {};
  const fakeDoc = {
    getElementById(id) {
      if (id === "pf-pane-account") return { classList: { toggle: (c, on) => (on ? accCls.add(c) : accCls.delete(c)) } };
      if (id === "pf-pane-natal") return { classList: { toggle: (c, on) => (on ? natCls.add(c) : natCls.delete(c)) } };
      if (id === "pf-subtab-account") return {
        classList: { toggle: (c, on) => (on ? btnAccCls.add(c) : btnAccCls.delete(c)) },
        setAttribute: (k, v) => { if (k === "aria-selected") attrs.acc = v; },
        set textContent(v) { texts[id] = v; },
      };
      if (id === "pf-subtab-natal") return {
        classList: { toggle: (c, on) => (on ? btnNatCls.add(c) : btnNatCls.delete(c)) },
        setAttribute: (k, v) => { if (k === "aria-selected") attrs.nat = v; },
        set textContent(v) { texts[id] = v; },
      };
      if (id === "tab-panel-profile") return panel;
      return { set textContent(v) { texts[id] = v; } };
    },
  };

  assert.equal(UX.applyProfileSubtab(fakeDoc, "natal"), "natal");
  assert.ok(accCls.has("hidden") && !natCls.has("hidden"));
  assert.equal(attrs.acc, "false");
  assert.equal(attrs.nat, "true");
  assert.equal(panel.scrollTop, 0);

  assert.equal(UX.applyProfileSubtab(fakeDoc, "unknown"), "account");
  assert.ok(!accCls.has("hidden") && natCls.has("hidden"));
  assert.equal(attrs.acc, "true");
  assert.equal(attrs.nat, "false");

  UX.syncSettingsUXStrings(fakeDoc, "en", "eastern", I18nV32);
  assert.equal(texts["pf-subtab-account"], "Account & Settings");
  assert.equal(texts["pf-subtab-natal"], "Natal Profile");
  assert.match(texts["natal-privacy-body"], /never uploaded/);
  assert.equal(I18nV32.t("navNatal", "vi"), "Hồ Sơ");
  assert.equal(I18nV32.t("navSettings", "vi"), "Cài Đặt");
  assert.equal(I18nV32.t("navNatal", "en"), "Natal");
  assert.equal(I18nV32.t("navSettings", "en"), "Settings");

  const html = readFileSync("index.html", "utf8");
  assert.ok(!html.includes('id="profile-subtabs"'), "profile-subtabs should be removed");
  const idxProfPanel = html.indexOf('id="tab-panel-profile"');
  const idxNatPane = html.indexOf('id="pf-pane-natal"');
  const idxForm = html.indexOf('id="profile-form"');
  const idxSetPanel = html.indexOf('id="tab-panel-settings"');
  const idxAccPane = html.indexOf('id="pf-pane-account"');
  const idxAccCard = html.indexOf('id="account-card"');
  const idxAppSettings = html.indexOf('id="app-settings"');
  const idxNav = html.indexOf('id="app-bottom-nav"');
  const idxNavProf = html.indexOf('data-tab="eastern"', idxNav);   // SKY-064: Hồ Sơ is a sub-tab of Tử Vi
  const idxNavSet = html.indexOf('data-tab="settings"', idxNav);
  assert.ok(
    idxProfPanel > 0 &&
    idxNatPane > idxProfPanel &&
    idxForm > idxNatPane &&
    idxSetPanel > idxForm &&
    idxAccPane > idxSetPanel &&
    idxAccCard > idxAccPane &&
    idxAppSettings > idxAccCard,
    "Natal profile stays in #tab-panel-profile while Account/Settings live in #tab-panel-settings",
  );
  assert.ok(
    idxNav > 0 && idxNavProf > idxNav && idxNavSet > idxNavProf,
    "Bottom nav places Tôi (settings) after Tử Vi",
  );
});

test("SKY-111: the header shows the app's name in every mode", () => {
  const html = readFileSync("index.html", "utf8");
  assert.match(html, /id="brand-subtitle"[^>]*>Bản Đồ Sao &amp; Tử Vi</, "the name before any script runs");
  const sets = html.match(/setTxt\("brand-subtitle",[^;]*;/g) || [];
  assert.ok(sets.length >= 1);
  for (const s of sets) assert.equal(s, 'setTxt("brand-subtitle", t("brandSub"));', "no mode may rename the app");
  assert.match(html, /brandSub: "Bản Đồ Sao & Tử Vi"/);
  assert.match(html, /brandSub: "Star Map & Astrology"/);
});

test("SKY-113: the brand people see is SkywardX", () => {
  const html = readFileSync("index.html", "utf8"), man = JSON.parse(readFileSync("manifest.json", "utf8"));
  assert.match(html, /<title>SkywardX — /);
  assert.equal(man.short_name, "SkywardX");
  assert.equal(JSON.parse(readFileSync("mobile/capacitor.config.json", "utf8")).appName, "SkywardX");
  for (const f of ["index.html", "feedback.html", "refresh.html", "manifest.json", "mobile/paywall.html", "mobile/app.mjs", "assets/account.js"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /\b(SKYWARD|Skyward)\b/, f + " still shows the old name");
  }
});
