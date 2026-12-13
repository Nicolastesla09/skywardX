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
});
