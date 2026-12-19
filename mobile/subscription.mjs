// Shared by both stores. An offering is a sales option, never evidence of ownership.
export function proAccess(info, now = Date.now()) {
  const entitlements = info?.entitlements;
  const grant = entitlements?.active?.pro;
  if (!grant?.isActive || grant.verification === "FAILED" ||
      !["VERIFIED", "VERIFIED_ON_DEVICE"].includes(entitlements.verification)) return false;
  return grant.expirationDateMillis === null || grant.expirationDateMillis > now;
}

// RevenueCat's customerInfo.firstSeen (ISO date) as ms, or null. Only used to SHORTEN the free photo-sharing trial
// (app/core/share-trial.js); it never grants access.
export function firstSeenMs(info) {
  const raw = info?.firstSeen;
  const ms = typeof raw === "number" ? raw : typeof raw === "string" ? Date.parse(raw) : NaN;
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

export function annualPackage(offerings) {
  const plan = offerings?.current?.annual;
  return plan?.packageType === "ANNUAL" && plan.product?.subscriptionPeriod === "P1Y" &&
    plan.product.priceString ? plan : null;
}

export function subscription(client, apiKey, onChange) {
  let configured = false;
  let listening = false;
  let plan = null;
  let busy = false;
  let revision = 0;
  let expiry;
  let state = { pro: false, price: null, status: apiKey ? "loading" : "unconfigured" };
  function publish(change) {
    state = { ...state, ...change };
    onChange({ ...state });
  }
  function receive(info) {
    revision++;
    clearTimeout(expiry);
    const pro = proAccess(info);
    const grant = info?.entitlements?.active?.pro;
    const expires = pro ? grant.expirationDateMillis : null;
    if (expires) {
      // Timers clamp at 2^31 ms; recheck long periods and revalidate on resume.
      function checkExpiry() {
        const remaining = expires - Date.now();
        if (remaining > 0) {
          expiry = setTimeout(checkExpiry, Math.min(2147483647, remaining));
          return;
        }
        publish({ pro: false, expires: null, renewing: false, status: "unavailable" });
        refresh();
      }
      expiry = setTimeout(checkExpiry, Math.min(2147483647, expires - Date.now()));
    }
    const firstSeen = firstSeenMs(info);
    publish({ pro, expires, renewing: pro && grant.willRenew, status: pro ? "active" : busy || plan ? "ready" : "unavailable", ...(firstSeen ? { firstSeen } : {}) });
  }
  async function refresh() {
    if (state.expires && Date.now() >= state.expires) {
      publish({ pro: false, expires: null, renewing: false });
    }
    if (!apiKey || busy) return;
    busy = true;
    publish({ busy, status: "loading" });
    try {
      if (!configured) {
        await client.configure({ apiKey, entitlementVerificationMode: "INFORMATIONAL" });
        configured = true;
      }
      if (!listening) {
        await client.addCustomerInfoUpdateListener(receive);
        listening = true;
      }
      const stamp = revision;
      const { customerInfo } = await client.getCustomerInfo();
      if (stamp === revision) receive(customerInfo);
      if (!state.pro) {
        plan = annualPackage(await client.getOfferings());
        publish({ price: plan?.product.priceString ?? null, status: state.pro ? "active" : plan ? "ready" : "unavailable" });
      }
    } catch {
      plan = null;
      publish({ status: "unavailable", price: null });
    } finally {
      busy = false;
      publish({ busy, configured });
    }
  }

  async function transact(restore) {
    if (!configured || busy || state.pro ||
        (!restore && (!plan || !["ready", "empty", "cancelled"].includes(state.status)))) return;
    busy = true;
    publish({ busy, status: "loading" });
    try {
      const { customerInfo } = restore ? await client.restorePurchases() : await client.purchasePackage({ aPackage: plan });
      receive(customerInfo);
      if (!state.pro) publish({ status: restore ? "empty" : "pending" });
    } catch (err) {
      const status = String(err?.code) === "1" ? "cancelled" : String(err?.code) === "20" ? "pending" : "error";
      publish({ status });
    } finally {
      busy = false;
      publish({ busy });
    }
  }
  return { refresh, purchase: () => transact(false), restore: () => transact(true), current: () => ({ ...state }) };
}
