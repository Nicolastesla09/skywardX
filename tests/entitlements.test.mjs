import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadClient({ native = false, cachedTier = null, fetchHandler = null } = {}) {
  const storage = new Map();
  if (cachedTier) {
    storage.set("skyward_v31_license_cache", JSON.stringify(cachedTier));
  }
  let accessChange = null;
  const window = {
    Capacitor: native ? { isNativePlatform: () => true } : undefined,
    SkyAccount: native ? { onAccess(fn) { accessChange = fn; } } : undefined,
    SKYWARD_API_BASE: "https://api.example.test",
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    location: { origin: "https://skywardx.app", hash: "" },
    navigator: { platform: "Linux x86_64" },
  };
  const context = {
    window,
    clearTimeout,
    setTimeout,
    AbortController,
    fetch: fetchHandler || (async () => ({
      ok: true,
      async json() {
        return { ok: true, active: false, authenticated: false, owner: false, tier: "explorer", user: null };
      },
    })),
  };
  vm.runInNewContext(readFileSync(new URL("../assets/license-client.js", import.meta.url), "utf8"), context);
  return { api: window.SkyLicense, storage, triggerNative: (val) => accessChange?.(val) };
}

test("localStorage tampering cannot grant Founder, Pro, or Educator entitlements", () => {
  const { api, storage } = loadClient({ cachedTier: { tier: "founder", owner: true } });
  assert.equal(storage.has("skyward_v31_license_cache"), false);
  const info = api.getInfo();
  assert.equal(info.tier, "explorer");
  assert.equal(info.owner, false);
  assert.equal(info.isPro, false);
  assert.equal(info.isEducator, undefined, "the Educator tier is gone");
  assert.equal(api.can("ceiling_mode"), false);
  assert.equal(api.can("presentation_mode"), false);
  assert.equal(api.can("my_star_forecast"), false, "SKY-052: the year-ahead path of your star is Pro");
  assert.equal(api.can("share_preset"), true, "view-sharing links are free");
  assert.equal(api.can("equations_full"), true);
  assert.equal(api.getMaxBeta(), 0.85);
  assert.equal(api.isBandAllowed("gamma"), false);
  assert.equal(api.isBandAllowed("cmb"), true);
});

test("Pro and legacy commercial Founder (owner=false) unlock Pro features, presentation included, without Owner access", async () => {
  for (const tier of ["pro", "founder"]) {
    const { api } = loadClient({
      fetchHandler: async () => ({
        ok: true,
        async json() {
          return { ok: true, active: true, authenticated: true, owner: false, tier, entitlementSource: "account" };
        },
      }),
    });
    await api.checkSession();
    const info = api.getInfo();
    assert.equal(info.tier, tier);
    assert.equal(info.owner, false);
    assert.equal(info.isPro, true);
    assert.equal(api.can("ceiling_mode"), true);
    assert.equal(api.can("flight_extreme"), true);
    assert.equal(api.can("bh_custom"), true);
    assert.equal(api.can("spec_pro"), true);
    assert.equal(api.can("guided_pro"), true);
    assert.equal(api.can("presentation_mode"), true);
    assert.equal(api.can("share_preset"), true);
    assert.equal(api.can("commercial_rights"), false);
    assert.equal(api.getMaxBeta(), 0.9999);
    assert.equal(api.isBandAllowed("gamma"), true);
  }
});

test("A legacy Educator licence keeps everything it bought, as Pro plus commercial rights, without Owner flag", async () => {
  const { api } = loadClient({
    fetchHandler: async () => ({
      ok: true,
      async json() {
        return { ok: true, active: true, authenticated: true, owner: false, tier: "educator" };
      },
    }),
  });
  await api.checkSession();
  const info = api.getInfo();
  assert.equal(info.tier, "educator");
  assert.equal(info.owner, false);
  assert.equal(info.isPro, true);
  assert.equal(api.can("presentation_mode"), true);
  assert.equal(api.can("my_star_forecast"), true);
  assert.equal(api.can("share_preset"), true);
  assert.equal(api.can("commercial_rights"), true);
});

test("Server-verified Founder (owner=true) unlocks ALL Pro and Owner features across Web and Android", async () => {
  for (const native of [false, true]) {
    const { api, triggerNative } = loadClient({
      native,
      fetchHandler: async () => ({
        ok: true,
        async json() {
          return {
            ok: true,
            active: true,
            authenticated: true,
            owner: true,
            tier: "founder",
            entitlementSource: "founder_owner",
            user: { id: "usr_owner", email: "lengocson0309@gmail.com", name: "Founder", picture: "" },
          };
        },
      }),
    });
    await api.checkSession();
    if (native) triggerNative(false);
    const info = api.getInfo();
    assert.equal(info.tier, "founder");
    assert.equal(info.owner, true);
    assert.equal(info.isPro, true);
    assert.equal(api.getMaxBeta(), 0.9999);
    for (const feat of [
      "eastern_sky", "spec_cmb", "spec_visible", "spec_pro",
      "bh_default", "bh_custom", "flight_extreme", "rocket_1g",
      "clean_export", "ceiling_mode", "equations_full",
      "guided_free", "guided_pro", "presentation_mode",
      "share_preset", "commercial_rights",
    ]) {
      assert.equal(api.can(feat), true, `Founder missing capability ${feat}`);
    }
    for (const band of ["hi21", "cmb", "visible", "xray", "gamma"]) {
      assert.equal(api.isBandAllowed(band), true);
    }
  }
});

test("a Pro pass reports its end date; nothing else carries one", async () => {
  const end = Math.floor(Date.now() / 1000) + 31 * 86400;
  const { api } = loadClient({
    fetchHandler: async () => ({
      ok: true,
      async json() { return { ok: true, active: true, authenticated: false, owner: false, tier: "pro", entitlementSource: "license_key", expiresAt: end }; },
    }),
  });
  await api.checkSession();
  assert.equal(api.getInfo().expiresAt, end);
  const guest = loadClient({});
  assert.equal(guest.api.getInfo().expiresAt, null);
  const fake = loadClient({
    fetchHandler: async () => ({ ok: true, async json() { return { ok: true, active: false, tier: "explorer", expiresAt: end }; } }),
  });
  await fake.api.checkSession();
  assert.equal(fake.api.getInfo().expiresAt, null, "an inactive session never shows a pass");
});

test("SKY-014: unlimited photo sharing (share_unlimited) is Pro-only; Explorer gets only the 7-day trial in the app", async () => {
  const { api: free } = loadClient();
  assert.equal(free.can("share_unlimited"), false, "explorer");
  assert.equal(free.can("share_preset"), true, "view-sharing links stay free");
  for (const tier of ["pro", "founder", "educator"]) {
    const { api } = loadClient({
      fetchHandler: async () => ({ ok: true, async json() { return { ok: true, active: true, authenticated: true, owner: false, tier }; } }),
    });
    await api.checkSession();
    assert.equal(api.can("share_unlimited"), true, tier);
  }
});

test("SKY-014: localStorage cannot grant share_unlimited", () => {
  const { api } = loadClient({ cachedTier: { tier: "pro", owner: false } });
  assert.equal(api.can("share_unlimited"), false);
});
