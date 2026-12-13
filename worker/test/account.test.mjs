// node --test worker/test/account.test.mjs (Node 24). No external calls or real credentials.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHmac, randomUUID } from "node:crypto";
import worker from "../src/index.js";
import { digest, passwordVerifier } from "../src/founder.js";

const origin = "https://app.example.test";
const device = { activation_id: "local-device" };
const cookie = r => r.headers.get("set-cookie").split(";")[0];
const signature = (key, content) => createHmac("sha256", key).update(content).digest("hex");

function setup(t, extra = {}) {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  t.after(() => sql.close());
  const DB = {
    prepare(query) {
      const statement = sql.prepare(query);
      return { bind: (...args) => ({ first: () => statement.get(...args), run: () => statement.run(...args) }) };
    },
    batch: statements => statements.map(s => s.run()),
  };
  const env = { DB, JWT_SECRET: randomUUID(), ALLOWED_ORIGIN: origin, BILLING_MODE: "test", ...extra };
  function call(endpoint, body, token = "", headers = {}) {
    return worker.fetch(new Request(origin + "/api/" + endpoint, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Origin: origin, Cookie: token, ...headers },
      body: body ? JSON.stringify(body) : undefined,
    }), env);
  }
  const handler = t.mock.method(globalThis, "fetch", () => { throw Error("Unexpected network request"); });
  return { call, env, sql, mock: fn => handler.mock.mockImplementation(fn) };
}

test("unconfigured login and checkout are disabled, browser origin is enforced", async t => {
  const { call } = setup(t);
  assert.equal((await call("login", {})).status, 503);
  assert.deepEqual((await (await call("session")).json()).methods, []);
  assert.equal((await call("checkout", { plan: "founder", provider: "stripe" })).status, 503);
  assert.equal((await call("login", {}, "", { Origin: "https://other.example" })).status, 403);
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2")).status, 401);
});

test("owner verification, persistent session, rotation and logout", async t => {
  const email = "owner@example.test", password = randomUUID();
  const { call, env } = setup(t, {
    FOUNDER_EMAIL_SHA256: await digest(email), FOUNDER_PASSWORD_HASH: await passwordVerifier(password),
  });
  assert.equal((await call("login", { email, password: randomUUID() })).status, 401);
  assert.equal((await call("login", { email: "another@example.test", password })).status, 401);
  const res = await call("login", { email: email.toUpperCase(), password, tier: "educator" });
  assert.equal(res.status, 200);
  for (const flag of ["HttpOnly", "Secure", "SameSite=Lax"]) assert.ok(res.headers.get("set-cookie").includes(flag));
  const token = cookie(res);
  const session = async () => (await call("session", null, token)).json();
  assert.equal((await session()).tier, "founder");
  assert.equal((await session()).owner, true);
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2", null, token)).status, 503);
  await call("deactivate", {}, token);
  assert.equal((await session()).active, false);
  const second = cookie(await call("login", { email, password }));
  env.FOUNDER_PASSWORD_HASH = await passwordVerifier(randomUUID());
  assert.equal((await (await call("session", null, second)).json()).active, false);
});

test("repeated login attempts are throttled", async t => {
  const { call } = setup(t, {
    FOUNDER_EMAIL_SHA256: await digest("owner@example.test"), FOUNDER_PASSWORD_HASH: await passwordVerifier(randomUUID()),
  });
  for (let i = 0; i < 6; i++) assert.equal((await call("login", {})).status, 401);
  assert.equal((await call("login", {})).status, 429);
});

test("Stripe requires a verified amount, signed receipt and paid order, retries share one license", async t => {
  const { call, sql, mock } = setup(t, { STRIPE_SECRET_KEY: "sk_test_" + randomUUID() });
  let session;
  mock(async (url, opts) => {
    if (opts.method === "POST") {
      session = { id: "cs_test_object", mode: "payment", client_reference_id: opts.body.get("client_reference_id"),
        amount_total: Number(opts.body.get("line_items[0][price_data][unit_amount]")), currency: "usd",
        status: "complete", payment_status: "unpaid", url: "https://checkout.stripe.com/c/pay/test" };
    }
    return Response.json(session);
  });
  const start = await call("checkout", { plan: "founder", amount: 1, provider: "stripe" });
  const { id } = await start.json();
  assert.equal(session.amount_total, 2000);
  const complete = (token = cookie(start)) => call("checkout/complete", { ...device, order: id }, token);
  assert.equal((await complete("")).status, 403);
  assert.equal((await complete()).status, 409);
  session.payment_status = "paid";
  session.amount_total = 1;
  assert.equal((await complete()).status, 409);
  session.amount_total = 2000;
  const paid = await complete();
  const { licenseKey, tier } = await paid.json();
  assert.equal(tier, "founder");
  assert.match(licenseKey, /^SKYW-/);
  assert.equal((await (await complete()).json()).licenseKey, licenseKey);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM licenses").get().n, 1);
  const activate = id => call("activate", { key: licenseKey, activation_id: "test-device-" + id });
  await activate(2);
  await activate(3);
  assert.equal((await activate(4)).status, 409);
  await call("deactivate", device); // No session: must not free a slot
  assert.equal((await activate(4)).status, 409);
  await call("deactivate", {}, cookie(paid));
  assert.equal((await activate(4)).status, 200);
  assert.equal((await (await call("session", null, cookie(paid))).json()).active, false);
  sql.exec("UPDATE licenses SET revoked = 1");
  assert.equal((await complete()).status, 403);
});

test("Stripe webhook requires signed fresh matching payment, ignores duplicate delivery", async t => {
  const secret = randomUUID();
  const { call, mock, sql } = setup(t, { STRIPE_SECRET_KEY: "sk_test_" + randomUUID(), STRIPE_WEBHOOK_SECRET: secret });
  mock(() => Response.json({ id: "cs_test", url: "https://checkout.stripe.com/session" }));
  const order = await (await call("checkout", { plan: "educator", provider: "stripe" })).json();
  const session = { id: "cs_test", mode: "payment", client_reference_id: order.id, currency: "usd",
    amount_total: 5900, status: "complete", payment_status: "paid" };
  const event = { type: "checkout.session.completed", data: { object: session } };
  const webhook = time => call("webhooks/stripe", event, "", {
    "Stripe-Signature": "t="+time+",v1="+signature(secret, time+"."+JSON.stringify(event)),
  });
  assert.equal((await call("webhooks/stripe", event)).status, 401);
  assert.equal((await webhook(1)).status, 401);
  const now = Math.floor(Date.now()/1000);
  session.currency = "eur";
  assert.equal((await (await webhook(now)).json()).ignored, true);
  session.currency = "usd";
  await webhook(now);
  await webhook(now);
  assert.deepEqual(sql.prepare("SELECT tier FROM licenses").all().map(r => r.tier), ["educator"]);
});

test("PayPal approval is insufficient without a completed, matching capture", async t => {
  const { call, mock } = setup(t, { PAYPAL_CLIENT_ID: randomUUID(), PAYPAL_CLIENT_SECRET: randomUUID() });
  let order, status = "PENDING";
  mock(async (url, options) => {
    if (url.endsWith("/token")) return Response.json({ access_token: randomUUID() });
    if (url.endsWith("/orders")) {
      order = { ...JSON.parse(options.body), id: "test-order", status: "APPROVED",
        links: [{ rel: "payer-action", href: "https://www.sandbox.paypal.com/checkoutnow" }] };
    }
    if (url.endsWith("/capture")) {
      const unit = order.purchase_units[0];
      return Response.json({ id: order.id, status: "COMPLETED", purchase_units: [{
        reference_id: unit.reference_id, payments: { captures: [{ amount: unit.amount, status }] },
      }] });
    }
    return Response.json(order);
  });
  const start = await call("checkout", { plan: "educator", provider: "paypal" });
  const { id } = await start.json();
  assert.equal(order.purchase_units[0].amount.value, "59.00");
  const finish = () => call("checkout/complete", { order: id, ...device }, cookie(start));
  assert.equal((await finish()).status, 409);
  status = "COMPLETED";
  assert.equal((await (await finish()).json()).tier, "educator");
});

test("VietQR only accepts the exact VND amount for this server-created order", async t => {
  const { call, mock } = setup(t, { BILLING_MODE: "live", PAYOS_CLIENT_ID: randomUUID(), PAYOS_API_KEY: randomUUID(), PAYOS_CHECKSUM_KEY: randomUUID() });
  let payment;
  mock(async (url, options) => {
    if (options.body) {
      payment = JSON.parse(options.body);
      return Response.json({ code: "00", data: { checkoutUrl: "https://pay.payos.vn/web" } });
    }
    return Response.json({ code: "00", data: payment });
  });
  const start = await call("checkout", { plan: "founder", provider: "payos" });
  const { id } = await start.json();
  const finish = () => call("checkout/complete", { order: id, ...device }, cookie(start));
  assert.equal(payment.amount, 189000);
  payment.status = "PAID";
  payment.amountPaid = 100;
  assert.equal((await finish()).status, 409);
  payment.amountPaid = payment.amount;
  assert.equal((await (await finish()).json()).tier, "founder");
});
