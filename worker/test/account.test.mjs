// node --test worker/test/account.test.mjs (Node 22+). No external calls or real credentials.
import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { createHmac, generateKeyPairSync, createSign, randomUUID } from "node:crypto";
import worker, { signJwt } from "../src/index.js";
import { digest, passwordVerifier } from "../src/founder.js";
import { clearJwksCache, exchangeAuthCode, verifyGoogleIdToken } from "../src/google-auth.js";

const origin = "https://app.example.test";
const nativeOrigin = "https://localhost";
const device = { activation_id: "local-device" };
const cookie = r => r.headers.get("set-cookie").split(";")[0];
const signature = (key, content) => createHmac("sha256", key).update(content).digest("hex");

function makeKeypair(kid = randomUUID()) {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = publicKey.export({ format: "jwk" });
  return {
    kid,
    privateKey,
    jwk: { ...jwk, kid, use: "sig", alg: "RS256" },
  };
}

function signRs256Jwt(payload, keypair) {
  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const head = b64({ alg: "RS256", typ: "JWT", kid: keypair.kid });
  const body = b64(payload);
  const signer = createSign("RSA-SHA256");
  signer.update(`${head}.${body}`);
  const sig = signer.sign(keypair.privateKey).toString("base64url");
  return `${head}.${body}.${sig}`;
}

function setup(t, extra = {}) {
  clearJwksCache();
  const sql = new DatabaseSync(":memory:");
  sql.exec("PRAGMA foreign_keys = ON;");
  sql.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
  t.after(() => sql.close());
  const DB = {
    prepare(query) {
      const statement = sql.prepare(query);
      return { bind: (...args) => ({ first: () => statement.get(...args), run: () => statement.run(...args), all: () => ({ results: statement.all(...args) }) }) };
    },
    batch: statements => statements.map(s => s.run()),
  };
  const env = { DB, JWT_SECRET: randomUUID(), ALLOWED_ORIGIN: origin, BILLING_MODE: "test", ...extra };
  function call(endpoint, body, token = "", headers = {}) {
    const isBearer = token && !token.includes("=");
    return worker.fetch(new Request(origin + "/api/" + endpoint, {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        ...(isBearer ? { Authorization: `Bearer ${token}` } : { Cookie: token }),
        ...headers,
      },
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
  assert.equal((await call("checkout", { plan: "pro_year", provider: "stripe" })).status, 503);
  assert.equal((await call("login", {}, "", { Origin: "https://other.example" })).status, 403);
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2")).status, 401);
});

test("legacy owner verification, persistent session, rotation and logout", async t => {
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
  const start = await call("checkout", { plan: "pro_year", amount: 1, provider: "stripe" });
  const { id } = await start.json();
  assert.equal(session.amount_total, 1199);
  const complete = (token = cookie(start)) => call("checkout/complete", { ...device, order: id }, token);
  assert.equal((await complete("")).status, 403);
  assert.equal((await complete()).status, 409);
  session.payment_status = "paid";
  session.amount_total = 1;
  assert.equal((await complete()).status, 409);
  session.amount_total = 1199;
  const paid = await complete();
  const { licenseKey, tier } = await paid.json();
  assert.equal(tier, "pro");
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
  const order = await (await call("checkout", { plan: "pro_month", provider: "stripe" })).json();
  const session = { id: "cs_test", mode: "payment", client_reference_id: order.id, currency: "usd",
    amount_total: 199, status: "complete", payment_status: "paid" };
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
  assert.deepEqual(sql.prepare("SELECT tier FROM licenses").all().map(r => r.tier), ["pro"]);
});

test("Educator is no longer sold: checkout for it is refused", async t => {
  const { call, mock } = setup(t, { STRIPE_SECRET_KEY: "sk_test_" + randomUUID(), STRIPE_WEBHOOK_SECRET: randomUUID() });
  mock(() => Response.json({ id: "cs_test", url: "https://checkout.stripe.com/session" }));
  assert.equal((await call("checkout", { plan: "educator", provider: "stripe" })).status, 400);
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
  const start = await call("checkout", { plan: "pro_year", provider: "paypal" });
  const { id } = await start.json();
  assert.equal(order.purchase_units[0].amount.value, "11.99");
  const finish = () => call("checkout/complete", { order: id, ...device }, cookie(start));
  assert.equal((await finish()).status, 409);
  status = "COMPLETED";
  assert.equal((await (await finish()).json()).tier, "pro");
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
  const start = await call("checkout", { plan: "pro_month", provider: "payos" });
  const { id } = await start.json();
  const finish = () => call("checkout/complete", { order: id, ...device }, cookie(start));
  assert.equal(payment.amount, 29000);
  payment.status = "PAID";
  payment.amountPaid = 100;
  assert.equal((await finish()).status, 409);
  payment.amountPaid = payment.amount;
  assert.equal((await (await finish()).json()).tier, "pro");
});

test("Pro is sold only as a 1-month or 1-year pass: no lifetime plan", async t => {
  const { call, mock } = setup(t, { STRIPE_SECRET_KEY: "sk_test_" + randomUUID() });
  mock(() => Response.json({ id: "cs_test", url: "https://checkout.stripe.com/session" }));
  for (const plan of ["pro", "founder", "educator", "pro_life"]) {
    assert.equal((await call("checkout", { plan, provider: "stripe" })).status, 400, plan);
  }
  assert.equal((await call("checkout", { plan: "pro_month", provider: "stripe" })).status, 200);
});

test("a pass carries its end date and stops granting Pro once it runs out", async t => {
  const { call, sql, mock } = setup(t, { STRIPE_SECRET_KEY: "sk_test_" + randomUUID() });
  let session;
  mock(async (url, opts) => {
    if (opts.method === "POST") {
      session = { id: "cs_pass", mode: "payment", client_reference_id: opts.body.get("client_reference_id"),
        amount_total: Number(opts.body.get("line_items[0][price_data][unit_amount]")), currency: "usd",
        status: "complete", payment_status: "paid", url: "https://checkout.stripe.com/c/pay/test" };
    }
    return Response.json(session);
  });
  const start = await call("checkout", { plan: "pro_month", provider: "stripe" });
  assert.equal(session.amount_total, 199);
  const { id } = await start.json();
  const paid = await call("checkout/complete", { ...device, order: id }, cookie(start));
  const body = await paid.json();
  const now = Math.floor(Date.now() / 1000);
  assert.ok(Math.abs(body.expiresAt - (now + 31 * 86400)) < 60, "1-month pass ends in 31 days");
  const token = cookie(paid);
  const s1 = await (await call("session", null, token)).json();
  assert.equal(s1.active, true);
  assert.equal(s1.expiresAt, body.expiresAt);
  sql.prepare("UPDATE license_expiry SET expires_at = ?").run(now - 1);
  assert.equal((await (await call("session", null, token)).json()).active, false, "expired pass gives no Pro");
  const again = await call("activate", { key: body.licenseKey, activation_id: "another-device" });
  assert.equal(again.status, 403);
  assert.equal((await again.json()).error, "expired");
});

test("Google Web PKCE flow binds Founder to lengocson0309@gmail.com sub, prevents hijack, and blocks /api/login", async t => {
  const founderEmail = "lengocson0309@gmail.com";
  const founderHash = await digest(founderEmail);
  const webClientId = "web-client-123.apps.googleusercontent.com";
  const kp = makeKeypair();
  const { call, mock, sql } = setup(t, {
    FOUNDER_EMAIL_SHA256: founderHash,
    FOUNDER_PASSWORD_HASH: await passwordVerifier(randomUUID()),
    GOOGLE_WEB_CLIENT_ID: webClientId,
    GOOGLE_WEB_CLIENT_SECRET: "secret-abc",
  });

  // Legacy /api/login is disabled once Google Web OAuth is configured
  assert.equal((await call("login", { email: founderEmail, password: "x" })).status, 410);
  const sessMeta = await (await call("session")).json();
  assert.equal(sessMeta.googleAuthReady, true);

  // Start PKCE flow
  const startRes = await call("auth/google/start");
  assert.equal(startRes.status, 302);
  const authUrl = new URL(startRes.headers.get("Location"));
  assert.equal(authUrl.origin, "https://accounts.google.com");
  assert.equal(authUrl.searchParams.get("code_challenge_method"), "S256");
  const state = authUrl.searchParams.get("state");
  const nonce = authUrl.searchParams.get("nonce");
  const stateCookie = cookie(startRes);
  assert.ok(stateCookie.startsWith("skyw_oauth_state="));

  const now = Math.floor(Date.now() / 1000);
  let activeSub = "sub-founder-001";
  let activeEmail = founderEmail;
  let activeVerified = true;
  let activeNonce = nonce;
  mock(async (url) => {
    if (String(url).includes("oauth2.googleapis.com/token")) {
      const id_token = signRs256Jwt({
        iss: "https://accounts.google.com",
        aud: webClientId,
        sub: activeSub,
        email: activeEmail,
        email_verified: activeVerified,
        nonce: activeNonce,
        name: "Ngoc Son Le",
        exp: now + 3600,
      }, kp);
      return Response.json({ access_token: "ya29.test", id_token });
    }
    if (String(url).includes("googleapis.com/oauth2/v3/certs")) {
      return Response.json({ keys: [kp.jwk] });
    }
    throw Error("Unexpected URL " + url);
  });

  // State mismatch rejected
  const badState = await call(`auth/google/callback?code=c1&state=wrong-state`, null, stateCookie);
  assert.equal(badState.status, 302);
  assert.match(badState.headers.get("Location"), /\?auth=error/);
  assert.ok(!badState.headers.get("set-cookie").includes("skyw_session=ey"));

  // Valid Founder login
  const okRes = await call(`auth/google/callback?code=auth-code-1&state=${encodeURIComponent(state)}`, null, stateCookie);
  assert.equal(okRes.status, 302);
  assert.equal(okRes.headers.get("Location"), `${origin}/?auth=ok`);
  const setCookies = okRes.headers.getSetCookie ? okRes.headers.getSetCookie() : [okRes.headers.get("set-cookie")];
  const sessionCookie = setCookies.find(c => c.startsWith("skyw_session=")).split(";")[0];
  assert.ok(sessionCookie.includes("skyw_session=ey"));
  assert.ok(setCookies.some(c => c.includes("HttpOnly") && c.includes("Secure") && c.includes("SameSite=Lax")));

  const sessionData = await (await call("session", null, sessionCookie)).json();
  assert.equal(sessionData.authenticated, true);
  assert.equal(sessionData.active, true);
  assert.equal(sessionData.owner, true);
  assert.equal(sessionData.tier, "founder");
  assert.equal(sessionData.user.email, founderEmail);
  assert.equal(sessionData.entitlementSource, "founder_owner");

  // Founder can pass asset-url entitlement check (503 only because R2 creds are unconfigured in test)
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2", null, sessionCookie)).status, 503);

  // Owner cannot accidentally delete owner account
  assert.equal((await call("auth/account/delete", {}, sessionCookie)).status, 403);

  // Attempt hijack with a DIFFERENT google_sub claiming the same email: must NOT gain owner!
  const start2 = await call("auth/google/start");
  const u2 = new URL(start2.headers.get("Location"));
  activeSub = "sub-attacker-999";
  activeNonce = u2.searchParams.get("nonce");
  const hijackRes = await call(`auth/google/callback?code=auth-code-2&state=${encodeURIComponent(u2.searchParams.get("state"))}`, null, cookie(start2));
  const hijackCookies = hijackRes.headers.getSetCookie ? hijackRes.headers.getSetCookie() : [hijackRes.headers.get("set-cookie")];
  const hijackSession = hijackCookies.find(c => c.startsWith("skyw_session=")).split(";")[0];
  const hijackData = await (await call("session", null, hijackSession)).json();
  assert.equal(hijackData.owner, false);
  assert.equal(hijackData.tier, "explorer");
  assert.equal(hijackData.active, false);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM users WHERE is_owner = 1").get().n, 1);

  // Explorer Google user is blocked from R2 Pro assets with 403 pro_required
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2", null, hijackSession)).status, 403);

  // Logout revokes Founder session
  await call("auth/logout", {}, sessionCookie);
  const afterLogout = await (await call("session", null, sessionCookie)).json();
  assert.equal(afterLogout.authenticated, false);
  assert.equal(afterLogout.owner, false);
  assert.equal(afterLogout.tier, "explorer");
});

test("Google native Android ID token auth verifies JWKS signature, aud, exp, email_verified, supports account delete & blocks foreign origins", async t => {
  const founderEmail = "lengocson0309@gmail.com";
  const webClientId = "web-client-123.apps.googleusercontent.com";
  const androidClientId = "android-client-456.apps.googleusercontent.com";
  const kp = makeKeypair();
  const { call, mock, sql } = setup(t, {
    FOUNDER_EMAIL_SHA256: await digest(founderEmail),
    GOOGLE_WEB_CLIENT_ID: webClientId,
    GOOGLE_ANDROID_CLIENT_ID: androidClientId,
  });

  mock(async (url) => {
    if (String(url).includes("googleapis.com/oauth2/v3/certs")) {
      return Response.json({ keys: [kp.jwk] });
    }
    throw Error("Unexpected URL " + url);
  });

  const now = Math.floor(Date.now() / 1000);
  const makeIdToken = (overrides = {}) => signRs256Jwt({
    iss: "https://accounts.google.com",
    aud: webClientId,
    sub: "sub-customer-1",
    email: "customer@example.com",
    email_verified: true,
    name: "Customer One",
    exp: now + 3600,
    ...overrides,
  }, kp);

  const srvNonce = async () => (await (await call("auth/google/nonce", {}, "", { Origin: nativeOrigin })).json()).nonce;
  // Each rejection below carries a fresh server nonce, so the 401 comes from token verification.
  const rejectNative = async (claims, mutate = tok => tok) => {
    const n = await srvNonce();
    const res = await call("auth/google/native", { id_token: mutate(makeIdToken({ nonce: n, ...claims })), nonce: n }, "", { Origin: nativeOrigin });
    assert.equal(res.status, 401);
    assert.equal((await res.json()).error, "invalid_google_token");
  };
  // Foreign origin rejected
  assert.equal((await call("auth/google/native", { id_token: makeIdToken() }, "", { Origin: "https://evil.example" })).status, 403);
  // Wrong audience rejected
  await rejectNative({ aud: "other-app" });
  // Unverified email rejected
  await rejectNative({ email_verified: false });
  // Expired token rejected
  await rejectNative({ exp: now - 300 });
  // Tampered signature rejected
  await rejectNative({}, tok => tok.slice(0, -4) + "AAAA");
  // Token nonce differs from the server-issued nonce
  await rejectNative({ nonce: "token-carries-another-nonce" });

  // Valid customer native login from Capacitor https://localhost
  const okNonce = await srvNonce();
  const custRes = await call("auth/google/native", {
    id_token: makeIdToken({ aud: androidClientId, nonce: okNonce }),
    nonce: okNonce,
    platform: "android",
    label: "Pixel 8",
  }, "", { Origin: nativeOrigin });
  assert.equal(custRes.status, 200);
  const custBody = await custRes.json();
  assert.equal(custBody.authenticated, true);
  assert.equal(custBody.owner, false);
  assert.equal(custBody.tier, "explorer");
  assert.ok(custBody.sessionToken);

  // Native Bearer token session read and Explorer asset block
  const custSess = await (await call("session", null, custBody.sessionToken, { Origin: nativeOrigin })).json();
  assert.equal(custSess.authenticated, true);
  assert.equal(custSess.user.email, "customer@example.com");
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2", null, custBody.sessionToken, { Origin: nativeOrigin })).status, 403);

  // Account switch to Founder on native
  const fndNonce = await srvNonce();
  const fndRes = await call("auth/google/native", {
    id_token: makeIdToken({ sub: "sub-founder-native", email: founderEmail, name: "Founder", nonce: fndNonce }),
    nonce: fndNonce,
    platform: "android",
  }, "", { Origin: nativeOrigin });
  const fndBody = await fndRes.json();
  assert.equal(fndBody.owner, true);
  assert.equal(fndBody.tier, "founder");
  assert.equal(fndBody.active, true);
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2", null, fndBody.sessionToken, { Origin: nativeOrigin })).status, 503);

  // Customer deletes own account cleanly; session immediately invalid
  const delRes = await call("auth/account/delete", {}, custBody.sessionToken, { Origin: nativeOrigin });
  assert.equal(delRes.status, 200);
  assert.equal((await (await call("session", null, custBody.sessionToken, { Origin: nativeOrigin })).json()).authenticated, false);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM users WHERE email = 'customer@example.com'").get().n, 0);
});

test("RevenueCat webhook & /api/entitlements/revenuecat/sync enforce auth, grant/revoke Pro, and keep Founder independent", async t => {
  const founderEmail = "lengocson0309@gmail.com";
  const kp = makeKeypair("kid-rc");
  const jwksUrl = "https://oauth.test/jwks";
  const webClientId = "web-rc-client";
  const androidClientId = "android-rc-client";
  const rcWebhookSecret = "rc-secret-123";
  const rcApiSecret = "sk_rc_test_key";
  const rcApiBase = "https://api.revenuecat.test";
  const rcNow = Math.floor(Date.now() / 1000);

  let rcSubscriberState = { pro: { expires_date: new Date((rcNow + 3600) * 1000).toISOString(), product_identifier: "skyward_pro_annual" } };

  // Unconfigured webhook returns 503
  {
    const unconf = setup(t);
    const res = await unconf.call("webhooks/revenuecat", { event: { type: "INITIAL_PURCHASE", app_user_id: "usr_x" } }, "", { Origin: "" });
    assert.equal(res.status, 503);
  }

  const { call, env, mock } = setup(t, {
    FOUNDER_EMAIL_SHA256: await digest(founderEmail),
    GOOGLE_WEB_CLIENT_ID: webClientId,
    GOOGLE_ANDROID_CLIENT_ID: androidClientId,
    GOOGLE_JWKS_URL: jwksUrl,
    R2_ACCESS_KEY_ID: "test-r2-id",
    R2_SECRET_ACCESS_KEY: "test-r2-secret",
    R2_ENDPOINT: "https://r2.example.test",
    REVENUECAT_WEBHOOK_AUTH: rcWebhookSecret,
    REVENUECAT_SECRET_API_KEY: rcApiSecret,
    REVENUECAT_API_BASE: rcApiBase,
  });

  mock(async (url, init) => {
    const u = String(url);
    if (u === jwksUrl) {
      return new Response(JSON.stringify({ keys: [kp.jwk] }), { headers: { "Content-Type": "application/json" } });
    }
    if (u.startsWith(`${rcApiBase}/v1/subscribers/`)) {
      const auth = init?.headers?.Authorization || init?.headers?.authorization || "";
      assert.equal(auth, `Bearer ${rcApiSecret}`);
      return new Response(JSON.stringify({ subscriber: { entitlements: rcSubscriberState } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw new Error("Unexpected URL: " + u);
  });

  const rcNonce = async () => (await (await call("auth/google/nonce", {}, "", { Origin: nativeOrigin })).json()).nonce;
  const nativeLogin = async (sub, email) => {
    const n = await rcNonce();
    return (await call("auth/google/native", { id_token: makeToken(sub, email, n), nonce: n }, "", { Origin: nativeOrigin })).json();
  };
  const makeToken = (sub, email, nonce) => signRs256Jwt({
    nonce,
    iss: "https://accounts.google.com",
    aud: androidClientId,
    azp: androidClientId,
    sub,
    email,
    email_verified: true,
    name: email,
    iat: rcNow - 5,
    exp: rcNow + 300,
  }, kp);

  const custLogin = await nativeLogin("sub-cust-rc", "buyer@example.com");
  const fndLogin = await nativeLogin("sub-fnd-rc", founderEmail);
  const custId = custLogin.user.id;
  const fndId = fndLogin.user.id;

  // Reject bad webhook secret (401)
  const badHook = await worker.fetch(new Request(origin + "/api/webhooks/revenuecat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer wrong-secret" },
    body: JSON.stringify({ event: { type: "INITIAL_PURCHASE", app_user_id: custId } }),
  }), env);
  assert.equal(badHook.status, 401);

  // Guest / unauthenticated sync returns 401
  assert.equal((await call("entitlements/revenuecat/sync", {})).status, 401);

  // Valid INITIAL_PURCHASE webhook promotes customer to Pro (never Owner) and grants /api/asset-url
  const okHook = await worker.fetch(new Request(origin + "/api/webhooks/revenuecat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${rcWebhookSecret}` },
    body: JSON.stringify({
      event: {
        id: "evt-1",
        type: "INITIAL_PURCHASE",
        app_user_id: custId,
        entitlement_id: "pro",
        expiration_at_ms: (rcNow + 7200) * 1000,
        store: "PLAY_STORE",
        product_id: "skyward_pro_annual",
      },
    }),
  }), env);
  assert.equal(okHook.status, 200);
  const custProSess = await (await call("session", null, custLogin.sessionToken, { Origin: nativeOrigin })).json();
  assert.equal(custProSess.tier, "pro");
  assert.equal(custProSess.active, true);
  assert.equal(custProSess.owner, false);
  assert.equal(custProSess.entitlementSource, "revenuecat");
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2", null, custLogin.sessionToken, { Origin: nativeOrigin })).status, 200);

  // EXPIRATION webhook revokes Pro back to Explorer and blocks /api/asset-url (403)
  const expHook = await worker.fetch(new Request(origin + "/api/webhooks/revenuecat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: rcWebhookSecret },
    body: JSON.stringify({
      event: { id: "evt-2", type: "EXPIRATION", app_user_id: custId, entitlement_id: "pro" },
    }),
  }), env);
  assert.equal(expHook.status, 200);
  const custRevokedSess = await (await call("session", null, custLogin.sessionToken, { Origin: nativeOrigin })).json();
  assert.equal(custRevokedSess.tier, "explorer");
  assert.equal(custRevokedSess.active, false);
  assert.equal((await call("asset-url?asset=hi21_4k.ktx2", null, custLogin.sessionToken, { Origin: nativeOrigin })).status, 403);

  // POST /api/entitlements/revenuecat/sync queries RevenueCat REST API and restores Pro
  const syncRes = await call("entitlements/revenuecat/sync", {}, custLogin.sessionToken, { Origin: nativeOrigin });
  assert.equal(syncRes.status, 200);
  const syncBody = await syncRes.json();
  assert.equal(syncBody.session.tier, "pro");
  assert.equal(syncBody.session.active, true);
  assert.equal(syncBody.session.owner, false);

  // Founder remains independent & top-priority even if RevenueCat reports expired/no entitlements
  rcSubscriberState = {};
  await worker.fetch(new Request(origin + "/api/webhooks/revenuecat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: rcWebhookSecret },
    body: JSON.stringify({ event: { id: "evt-f", type: "EXPIRATION", app_user_id: fndId, entitlement_id: "pro" } }),
  }), env);
  const fndSync = await (await call("entitlements/revenuecat/sync", {}, fndLogin.sessionToken, { Origin: nativeOrigin })).json();
  assert.equal(fndSync.session.owner, true);
  assert.equal(fndSync.session.tier, "founder");
  assert.equal(fndSync.session.entitlementSource, "founder_owner");
  assert.equal(fndSync.session.active, true);
});

test("worker/src avoids redirect: 'error' and fails closed on upstream 3xx redirects with redirect: 'manual'", async () => {
  const srcDir = new URL("../src/", import.meta.url);
  for (const name of readdirSync(srcDir)) {
    if (!name.endsWith(".js")) continue;
    const text = readFileSync(new URL(name, srcDir), "utf8");
    assert.equal(
      /redirect\s*:\s*["']error["']/.test(text),
      false,
      `${name} must use redirect: "manual" + 3xx status checks instead of redirect: "error"`
    );
  }

  const prevFetch = globalThis.fetch;
  clearJwksCache();
  const seenRedirects = [];
  globalThis.fetch = async (url, init = {}) => {
    seenRedirects.push(init.redirect);
    return new Response(null, { status: 302, headers: { Location: "https://evil.example/redirect" } });
  };
  try {
    await assert.rejects(
      () => exchangeAuthCode({
        code: "code-1",
        codeVerifier: "ver-1",
        redirectUri: "https://app.example.test/api/auth/google/callback",
        clientId: "cid-1",
        clientSecret: "csec-1",
      }),
      /token_exchange_redirect/
    );

    const kp = makeKeypair("kid-redir");
    const now = Math.floor(Date.now() / 1000);
    const idToken = signRs256Jwt({
      iss: "https://accounts.google.com",
      aud: "cid-1",
      sub: "sub-1",
      email: "user@example.com",
      email_verified: true,
      exp: now + 300,
    }, kp);

    await assert.rejects(
      () => verifyGoogleIdToken(idToken, { audiences: ["cid-1"], now }),
      /jwks_redirect/
    );
    assert.deepEqual(seenRedirects, ["manual", "manual"]);
  } finally {
    globalThis.fetch = prevFetch;
    clearJwksCache();
  }
});



// ---------- SKY-015: native auth hardening ----------
const NATIVE_FOUNDER = "lengocson0309@gmail.com";
const NATIVE_ANDROID_ID = "android-sky015.apps.googleusercontent.com";

async function nativeSetup(t, extra = {}) {
  const kp = makeKeypair("kid-sky015");
  const ctx = setup(t, {
    FOUNDER_EMAIL_SHA256: await digest(NATIVE_FOUNDER),
    GOOGLE_WEB_CLIENT_ID: "web-sky015.apps.googleusercontent.com",
    GOOGLE_ANDROID_CLIENT_ID: NATIVE_ANDROID_ID,
    ...extra,
  });
  ctx.mock(async url => {
    if (String(url).includes("googleapis.com/oauth2/v3/certs")) return Response.json({ keys: [kp.jwk] });
    throw Error("Unexpected URL " + url);
  });
  const idToken = (claims = {}) => signRs256Jwt({
    iss: "https://accounts.google.com",
    aud: NATIVE_ANDROID_ID,
    sub: "sub-sky015",
    email: "sky015@example.com",
    email_verified: true,
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...claims,
  }, kp);
  const nonce = async () => {
    const res = await ctx.call("auth/google/nonce", {}, "", { Origin: nativeOrigin });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.match(body.nonce, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(body.expiresIn, 300);
    return body.nonce;
  };
  const login = async (claims = {}) => {
    const n = await nonce();
    const res = await ctx.call("auth/google/native", { id_token: idToken({ ...claims, nonce: n }), nonce: n, platform: "android" }, "", { Origin: nativeOrigin });
    assert.equal(res.status, 200);
    return res.json();
  };
  return { ...ctx, idToken, nonce, login };
}

test("native sign-in requires a server-issued nonce", async t => {
  const { call, idToken } = await nativeSetup(t);
  const missing = await call("auth/google/native", { id_token: idToken() }, "", { Origin: nativeOrigin });
  assert.equal(missing.status, 400);
  assert.equal((await missing.json()).error, "nonce_required");
  const forged = await call("auth/google/native", { id_token: idToken({ nonce: "client-made-nonce" }), nonce: "client-made-nonce" }, "", { Origin: nativeOrigin });
  assert.equal(forged.status, 401);
  assert.equal((await forged.json()).error, "nonce_invalid");
});

test("native nonce is single-use", async t => {
  const { call, idToken, nonce } = await nativeSetup(t);
  const n = await nonce();
  const body = { id_token: idToken({ nonce: n }), nonce: n, platform: "android" };
  const first = await call("auth/google/native", body, "", { Origin: nativeOrigin });
  assert.equal(first.status, 200);
  assert.ok((await first.json()).sessionToken);
  const replay = await call("auth/google/native", body, "", { Origin: nativeOrigin });
  assert.equal(replay.status, 401);
  assert.equal((await replay.json()).error, "nonce_invalid");
});

test("native nonce expires after 300 s", async t => {
  const start = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const { call, idToken, nonce } = await nativeSetup(t);
  const n = await nonce();
  t.mock.timers.setTime(start + 301_000);
  const res = await call("auth/google/native", { id_token: idToken({ nonce: n }), nonce: n }, "", { Origin: nativeOrigin });
  assert.equal(res.status, 401);
  assert.equal((await res.json()).error, "nonce_invalid");
});

test("founder session expires after 7 days", async t => {
  const start = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const { call, login } = await nativeSetup(t);
  const fnd = await login({ sub: "sub-fnd-ttl", email: NATIVE_FOUNDER });
  assert.equal(fnd.owner, true);
  // keep it active every 20 h so idle timeout never fires
  for (let h = 20; h < 7 * 24; h += 20) {
    t.mock.timers.setTime(start + h * 3600_000);
    assert.equal((await (await call("session", null, fnd.sessionToken, { Origin: nativeOrigin })).json()).authenticated, true, `hour ${h}`);
  }
  t.mock.timers.setTime(start + (7 * 86400 + 1) * 1000);
  assert.equal((await (await call("session", null, fnd.sessionToken, { Origin: nativeOrigin })).json()).authenticated, false);
});

test("founder session dies after 24 h idle but survives active use", async t => {
  const start = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const { call, login, sql } = await nativeSetup(t);
  const fnd = await login({ sub: "sub-fnd-idle", email: NATIVE_FOUNDER });
  const sess = () => call("session", null, fnd.sessionToken, { Origin: nativeOrigin }).then(r => r.json());
  t.mock.timers.setTime(start + 20 * 3600_000);
  assert.equal((await sess()).authenticated, true);
  t.mock.timers.setTime(start + 40 * 3600_000);
  assert.equal((await sess()).authenticated, true);
  t.mock.timers.setTime(start + 40 * 3600_000 + 86401_000);
  assert.equal((await sess()).authenticated, false);
  assert.ok(sql.prepare("SELECT revoked_at FROM user_sessions").get().revoked_at > 0);
});

test("legacy founder session with 30-day expiry is capped at 7 days of age", async t => {
  const start = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const { call, login, sql, env } = await nativeSetup(t);
  await login({ sub: "sub-fnd-legacy", email: NATIVE_FOUNDER });
  // a session issued before the owner TTL existed: 30-day row and 30-day token
  sql.prepare("UPDATE user_sessions SET expires_at = ?").run(Math.floor(start / 1000) + 30 * 86400);
  const row = sql.prepare("SELECT sid, user_id FROM user_sessions").get();
  const fnd = { sessionToken: await signJwt({ typ: "user", sid: row.sid, uid: row.user_id, plt: "android" }, env.JWT_SECRET, 30 * 86400) };
  for (let h = 20; h < 7 * 24; h += 20) {
    t.mock.timers.setTime(start + h * 3600_000);
    assert.equal((await (await call("session", null, fnd.sessionToken, { Origin: nativeOrigin })).json()).authenticated, true, `hour ${h}`);
  }
  t.mock.timers.setTime(start + (7 * 86400 + 60) * 1000);
  assert.equal((await (await call("session", null, fnd.sessionToken, { Origin: nativeOrigin })).json()).authenticated, false);
});

test("non-owner keeps 30-day session", async t => {
  const start = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: start });
  const { call, login } = await nativeSetup(t);
  const user = await login();
  assert.equal(user.owner, false);
  t.mock.timers.setTime(start + 29 * 86400_000);
  assert.equal((await (await call("session", null, user.sessionToken, { Origin: nativeOrigin })).json()).authenticated, true);
});

test("session list shows only caller's live sessions and marks current", async t => {
  const { call, login } = await nativeSetup(t);
  const a1 = await login({ sub: "sub-list-a", email: "a@example.com" });
  await login({ sub: "sub-list-a", email: "a@example.com" });
  await login({ sub: "sub-list-b", email: "b@example.com" });
  const res = await call("auth/sessions", null, a1.sessionToken, { Origin: nativeOrigin });
  assert.equal(res.status, 200);
  const { sessions } = await res.json();
  assert.equal(sessions.length, 2);
  assert.equal(sessions.filter(s => s.current).length, 1);
  for (const s of sessions) {
    assert.equal(s.id.length, 8);
    assert.equal(s.platform, "android");
    assert.ok(Number.isFinite(s.createdAt) && Number.isFinite(s.lastSeenAt));
  }
  assert.equal((await call("auth/sessions", null, "", { Origin: nativeOrigin })).status, 401);
});

test("revoke-others kills device B immediately", async t => {
  const { call, login } = await nativeSetup(t);
  const a = await login({ sub: "sub-rev", email: "rev@example.com" });
  const b = await login({ sub: "sub-rev", email: "rev@example.com" });
  const res = await call("auth/sessions/revoke-others", {}, a.sessionToken, { Origin: nativeOrigin });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).revoked, 1);
  assert.equal((await (await call("session", null, b.sessionToken, { Origin: nativeOrigin })).json()).authenticated, false);
  assert.equal((await (await call("session", null, a.sessionToken, { Origin: nativeOrigin })).json()).authenticated, true);
  assert.equal((await call("auth/sessions/revoke-others", {}, "", { Origin: nativeOrigin })).status, 401);
});

test("Pro asset allowlist covers deep stars and 4K planets", async t => {
  const { call, login } = await nativeSetup(t, {
    R2_ENDPOINT: "https://acct.r2.cloudflarestorage.com",
    R2_ACCESS_KEY_ID: "AKIDEXAMPLE",
    R2_SECRET_ACCESS_KEY: "secret-example",
    R2_BUCKET: "skywardx-pro-assets",
  });
  const fnd = await login({ sub: "sub-assets-fnd", email: NATIVE_FOUNDER });
  const exp = await login({ sub: "sub-assets-exp", email: "explorer@example.com" });
  const asset = (key, tok) => call("asset-url?asset=" + key, null, tok, { Origin: nativeOrigin });
  for (const key of ["sky-c.bin", "jupiter_4k.webp", "earth_night_4k.webp", "hi21_4k.ktx2"]) {
    const res = await asset(key, fnd.sessionToken);
    assert.equal(res.status, 200, key);
    assert.ok(new URL((await res.json()).url).pathname.endsWith("/" + key), key);
  }
  const denied = await asset("sky-c.bin", exp.sessionToken);
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).error, "pro_required");
  assert.equal((await asset("jupiter_2k.webp", fnd.sessionToken)).status, 404);
});
