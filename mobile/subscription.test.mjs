import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { annualPackage, proAccess, subscription } from "./subscription.mjs";

const plan = { packageType: "ANNUAL", product: { subscriptionPeriod: "P1Y", priceString: "20 USD" } };
const free = { entitlements: { active: {}, verification: "VERIFIED" } };
function paid(expirationDateMillis = null, verification = "VERIFIED") {
  const pro = { isActive: true, expirationDateMillis, verification, willRenew: false };
  return { entitlements: { verification, active: { pro } } };
}

function store(custom = {}) {
  const client = {
    configure({ entitlementVerificationMode }) {
      assert.equal(entitlementVerificationMode, "INFORMATIONAL");
    },
    addCustomerInfoUpdateListener(fn) { client.notify = fn; },
    getCustomerInfo: () => ({ customerInfo: free }),
    getOfferings: () => ({ current: { annual: plan } }),
    restorePurchases: () => ({ customerInfo: paid() }),
    ...custom,
  };
  const billing = subscription(client, "test", () => {});
  return { client, billing };
}

test("no key leaves the preview free and never calls the store", async () => {
  let calls = 0;
  const billing = subscription({ configure() { calls++; } }, "", () => {});
  await billing.refresh();
  await billing.purchase();
  await billing.restore();
  assert.equal(calls, 0);
  assert.equal(billing.current().status, "unconfigured");
});

test("only the current annual package with a store price is displayed", () => {
  assert.equal(annualPackage({ current: { annual: plan } }), plan);
  for (const product of [{}, { subscriptionPeriod: "P1Y" }, { ...plan.product, subscriptionPeriod: "P1M" }]) {
    assert.equal(annualPackage({ current: { annual: { ...plan, product } } }), null);
  }
});

test("access requires an active, verified, unexpired pro entitlement", () => {
  assert.equal(proAccess(paid(101), 100), true);
  assert.equal(proAccess(paid(null, "VERIFIED_ON_DEVICE")), true);
  const inactive = paid();
  inactive.entitlements.active.pro.isActive = false;
  const failed = paid();
  failed.entitlements.active.pro.verification = "FAILED";
  for (const info of [null, free, inactive, failed, paid(100), paid(null, "FAILED"), paid(null, "NOT_REQUESTED")]) {
    assert.equal(proAccess(info, 100), false);
  }
});

test("buy only once, restore and revoke when store data changes", async () => {
  let count = 0;
  const { client, billing } = store({ purchasePackage({ aPackage }) {
    count++;
    assert.equal(aPackage, plan);
    return { customerInfo: paid() };
  } });
  await billing.refresh();
  assert.equal(billing.current().price, plan.product.priceString);
  assert.equal(billing.current().pro, false);
  await Promise.all([billing.purchase(), billing.purchase()]);
  assert.equal(count, 1);
  assert.equal(billing.current().pro, true);
  client.notify(free);
  assert.equal(billing.current().pro, false);
  await billing.restore();
  assert.equal(billing.current().pro, true);
});

test("a cancelled, pending or failed order never grants access", async () => {
  for (const [code, status] of [["1", "cancelled"], ["20", "pending"], ["10", "error"]]) {
    const { billing } = store({ purchasePackage() { throw { code }; } });
    await billing.refresh();
    await billing.purchase();
    assert.equal(billing.current().status, status);
    assert.equal(billing.current().pro, false);
  }
});

test("offline expiry removes access", async () => {
  const { client, billing } = store();
  await billing.refresh();
  client.getCustomerInfo = () => { throw Error("offline"); };
  client.notify(paid(Date.now() + 15));
  await new Promise(done => setTimeout(done, 45));
  assert.equal(billing.current().pro, false);
  assert.equal(billing.current().status, "unavailable");
});

test("mobile Pro unlocks local features without owner or cloud permissions", async () => {
  let change;
  const window = { Capacitor: { isNativePlatform: () => true }, SkyAccount: { onAccess(fn) { change = fn; } } };
  vm.runInNewContext(readFileSync(new URL("../assets/license-client.js", import.meta.url), "utf8"), { window, clearTimeout });
  const api = window.SkyLicense;
  change(true);
  assert.equal(api.can("ceiling_mode"), true);
  assert.equal(api.getInfo().tier, "pro");
  assert.equal(api.getInfo().owner, false);
  assert.equal(await api.getSignedAssetUrl("texture"), null);
  change(false);
  assert.equal(api.can("ceiling_mode"), false);
});

test("native Founder Google session persists even when RevenueCat reports no subscription", async () => {
  let change;
  const window = {
    Capacitor: { isNativePlatform: () => true },
    SkyAccount: { onAccess(fn) { change = fn; } },
    SKYWARD_API_BASE: "https://api.example.test",
  };
  const fetchMock = async (url) => {
    assert.ok(String(url).endsWith("/api/auth/google/native"));
    return {
      ok: true,
      async json() {
        return {
          ok: true,
          active: true,
          authenticated: true,
          owner: true,
          tier: "founder",
          entitlementSource: "founder_owner",
          user: { id: "usr_1", email: "lengocson0309@gmail.com", name: "Founder", picture: "" },
          sessionToken: "jwt-123",
        };
      },
    };
  };
  vm.runInNewContext(readFileSync(new URL("../assets/license-client.js", import.meta.url), "utf8"), {
    window,
    clearTimeout,
    setTimeout,
    AbortController,
    fetch: fetchMock,
  });
  const api = window.SkyLicense;
  await api.signInWithGoogleNative("google-id-token", "n1", "android");
  assert.equal(api.getInfo().owner, true);
  assert.equal(api.getInfo().tier, "founder");
  // RevenueCat reports no active subscription: Founder remains intact
  change(false);
  assert.equal(api.getInfo().owner, true);
  assert.equal(api.getInfo().tier, "founder");
  assert.equal(api.can("ceiling_mode"), true);
});

test("requestNativeNonce asks the server for a single-use nonce", async () => {
  const window = { location: { protocol: "https:" }, Capacitor: { isNativePlatform: () => true }, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} }, SKYWARD_API_BASE: "https://api.example.test" };
  const calls = [];
  const fetchMock = async (url, init) => {
    calls.push({ url, method: init?.method });
    return { ok: true, async json() { return { ok: true, nonce: "server-nonce-abc", expiresIn: 300 }; } };
  };
  vm.runInNewContext(readFileSync(new URL("../assets/license-client.js", import.meta.url), "utf8"), { window, clearTimeout, setTimeout, AbortController, fetch: fetchMock });
  const res = await window.SkyLicense.requestNativeNonce();
  assert.equal(res.ok, true);
  assert.equal(res.nonce, "server-nonce-abc");
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/api\/auth\/google\/nonce$/);
  assert.equal(calls[0].method, "POST");
});

test("mobile app gets its sign-in nonce from the server, never generates one", () => {
  const src = readFileSync(new URL("./app.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(src, /randomNonce/);
  assert.match(src, /requestNativeNonce\(\)/);
});

test("firstSeenMs reads RevenueCat's firstSeen and is published without touching access", async () => {
  const { firstSeenMs } = await import("./subscription.mjs");
  assert.equal(firstSeenMs({ firstSeen: "2026-12-01T00:00:00Z" }), Date.UTC(2026, 11, 1));
  assert.equal(firstSeenMs({ firstSeen: 1700000000000 }), 1700000000000);
  for (const bad of [undefined, {}, { firstSeen: "x" }, { firstSeen: null }, { firstSeen: 0 }]) assert.equal(firstSeenMs(bad), null);
  let seen;
  const billing = subscription({
    configure() {}, addCustomerInfoUpdateListener() {}, getOfferings: () => ({ current: { annual: plan } }),
    getCustomerInfo: () => ({ customerInfo: { ...free, firstSeen: "2026-12-01T00:00:00Z" } }),
  }, "test", (s) => { seen = s; });
  await billing.refresh();
  assert.equal(seen.firstSeen, Date.UTC(2026, 11, 1));
  assert.equal(billing.current().pro, false, "a first-seen time never grants Pro");
});
