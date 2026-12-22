// Prices are fixed on the server, in minor currency units. No card data crosses this API.
// SKY-038: Pro passes only, no auto-renew and no lifetime. A pass grants tier "pro" for `days`.
export const PLANS = {
  pro_month: { tier: "pro", days: 31, USD: 199, VND: 29000, name: "SkywardX Pro, 1 month" },
  pro_year: { tier: "pro", days: 366, USD: 1199, VND: 199000, name: "SkywardX Pro, 1 year" },
};
const stripe = "https://api.stripe.com/v1/checkout/sessions";
const payos = "https://api-merchant.payos.vn/v2/payment-requests";
const payPalBase = env => env.BILLING_MODE === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

export function methods(env) {
  if (!env.JWT_SECRET || !["live", "test"].includes(env.BILLING_MODE)) return [];
  const stripePrefix = env.BILLING_MODE === "live" ? "sk_live_" : "sk_test_";
  return [
    env.STRIPE_SECRET_KEY?.startsWith(stripePrefix) && "stripe",
    env.PAYPAL_CLIENT_ID && env.PAYPAL_CLIENT_SECRET && "paypal",
    env.BILLING_MODE === "live" && env.PAYOS_API_KEY && env.PAYOS_CLIENT_ID && env.PAYOS_CHECKSUM_KEY && "payos",
  ].filter(Boolean);
}

async function request(url, options) {
  const response = await fetch(url, { ...options, redirect: "manual", signal: AbortSignal.timeout(12000) });
  if ((response.status >= 300 && response.status < 400) || !response.ok) throw new Error("Provider request failed");
  return response.json();
}

async function paypalHeaders(env) {
  const token = await request(payPalBase(env) + "/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(env.PAYPAL_CLIENT_ID + ":" + env.PAYPAL_CLIENT_SECRET),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!token.access_token) throw new Error("Missing PayPal access token");
  return { Authorization: "Bearer " + token.access_token, "Content-Type": "application/json" };
}

function payosHeaders(env) {
  return { "x-client-id": env.PAYOS_CLIENT_ID, "x-api-key": env.PAYOS_API_KEY, "Content-Type": "application/json" };
}

export async function createCheckout(env, planId, provider, origin, now, hmacHex) {
  if (!Object.hasOwn(PLANS, planId) || !methods(env).includes(provider)) return null;
  const plan = PLANS[planId], tier = plan.tier;
  const id = crypto.randomUUID();
  const currency = provider === "payos" ? "VND" : "USD";
  const amount = plan[currency];
  const success = origin + "/?purchase=return&order=" + id;
  const cancel = origin + "/?purchase=cancel";
  const name = plan.name;
  let providerId, redirect, host;
  if (provider === "stripe") {
    const session = await request(stripe, {
      method: "POST",
      headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY, "Idempotency-Key": id },
      body: new URLSearchParams({
        mode: "payment", client_reference_id: id, success_url: success, cancel_url: cancel,
        // Stripe Checkout offers Apple Pay automatically on eligible devices.
        "payment_method_types[0]": "card",
        "line_items[0][price_data][currency]": "usd",
        "line_items[0][price_data][unit_amount]": String(amount),
        "line_items[0][price_data][product_data][name]": name,
        "line_items[0][quantity]": "1",
      }),
    });
    providerId = session.id;
    redirect = session.url;
    host = "checkout.stripe.com";
  } else if (provider === "paypal") {
    const data = await request(payPalBase(env) + "/v2/checkout/orders", {
      method: "POST", headers: { ...await paypalHeaders(env), "PayPal-Request-Id": id },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [{ reference_id: id, description: name, amount: { currency_code: currency, value: (amount / 100).toFixed(2) } }],
        payment_source: { paypal: { experience_context: {
          shipping_preference: "NO_SHIPPING", user_action: "PAY_NOW", return_url: success, cancel_url: cancel,
        } } },
      }),
    });
    providerId = data.id;
    redirect = data.links?.find(link => ["payer-action", "approve"].includes(link.rel))?.href;
    host = env.BILLING_MODE === "live" ? "www.paypal.com" : "www.sandbox.paypal.com";
  } else {
    const orderCode = Date.now() * 1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 1000;
    const description = planId === "pro_year" ? "SKYW PRO 1Y" : "SKYW PRO 1M";
    const signature = await hmacHex(env.PAYOS_CHECKSUM_KEY,
      `amount=${amount}&cancelUrl=${cancel}&description=${description}&orderCode=${orderCode}&returnUrl=${success}`);
    const result = await request(payos, {
      method: "POST", headers: payosHeaders(env),
      body: JSON.stringify({ orderCode, amount, description, cancelUrl: cancel, returnUrl: success, signature }),
    });
    if (result.code !== "00") throw new Error("Invalid PayOS response");
    providerId = String(orderCode);
    redirect = result.data.checkoutUrl;
    host = "pay.payos.vn";
  }
  if (!providerId || new URL(redirect).origin !== "https://" + host) throw new Error("Invalid checkout response");
  await env.DB.prepare(`INSERT INTO checkout_orders (id, provider, provider_id, tier, amount, currency, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(id, provider, providerId, tier, amount, currency, now).run();
  await env.DB.prepare("INSERT INTO order_terms (order_id, plan, days) VALUES (?, ?, ?)").bind(id, planId, plan.days).run();
  return { id, url: redirect };
}

export function stripePaid(order, session) {
  return session.id === order.provider_id && session.client_reference_id === order.id &&
    session.mode === "payment" && session.status === "complete" && session.payment_status === "paid" &&
    session.amount_total === order.amount && session.currency === order.currency.toLowerCase();
}

function matchesUnit(unit, order) {
  return unit?.reference_id === order.id && unit.amount?.currency_code === order.currency &&
    unit.amount.value === (order.amount / 100).toFixed(2);
}

// Check the provider's own API. Never trust "success", order totals or tokens from the redirect.
export async function paid(env, order) {
  const id = encodeURIComponent(order.provider_id);
  if (order.provider === "stripe") {
    const session = await request(stripe + "/" + id, { headers: { Authorization: "Bearer " + env.STRIPE_SECRET_KEY } });
    return stripePaid(order, session);
  }
  if (order.provider === "payos") {
    const { code, data } = await request(payos + "/" + id, { headers: payosHeaders(env) });
    return code === "00" && String(data?.orderCode) === id && data.status === "PAID" &&
      data.amount === order.amount && data.amountPaid === order.amount && order.currency === "VND";
  }

  const url = payPalBase(env) + "/v2/checkout/orders/" + id;
  const headers = await paypalHeaders(env);
  let data = await request(url, { headers });
  if (data.id !== id || data.intent !== "CAPTURE" || data.purchase_units?.length !== 1 ||
      !matchesUnit(data.purchase_units[0], order)) return false;
  if (data.status === "APPROVED") {
    data = await request(url + "/capture", {
      method: "POST", body: "{}",
      headers: { ...headers, "PayPal-Request-Id": "capture-" + order.id, Prefer: "return=representation" },
    });
  }
  const unit = data.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  return data.id === id && data.status === "COMPLETED" && unit?.reference_id === order.id &&
    capture?.status === "COMPLETED" && capture.amount?.currency_code === order.currency &&
    capture.amount.value === (order.amount / 100).toFixed(2);
}
