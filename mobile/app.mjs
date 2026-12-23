import { Capacitor } from "@capacitor/core";
import { Purchases } from "@revenuecat/purchases-capacitor";
import { subscription } from "./subscription.mjs";

const $ = id => document.getElementById(id);
const modal = $("pricing-modal");
const ios = Capacitor.getPlatform() === "ios";
const storeName = ios ? "App Store" : "Google Play";
const apiKey = ios ? REVENUECAT_IOS_PUBLIC_KEY : REVENUECAT_ANDROID_PUBLIC_KEY;
const apiOrigin = typeof SKYWARD_API_ORIGIN !== "undefined" ? SKYWARD_API_ORIGIN : "";
const googleClientId = typeof GOOGLE_WEB_CLIENT_ID !== "undefined" ? GOOGLE_WEB_CLIENT_ID : "";
const authPlugin = Capacitor.Plugins?.SkywardAuth;

if (apiOrigin) window.SKYWARD_API_BASE = apiOrigin;

let lang = "vi";
let accessChanged;
let lastAccess = false;
let memToken = "";
let authBusy = false;
let authStatus = "";
let authEpoch = 0;   // SKY-142: a sign-out while the stored token is being read must win

/* SKY-142: the check got no answer. The token stays; the screen says so and still offers sign-out. */
const unverified = lic => Boolean(memToken && !lic.authenticated && lic.sessionCheck === "unverified");

async function dropToken() {
  memToken = "";
  try { await authPlugin?.clearSessionToken?.(); } catch {}
}

const billing = subscription(Purchases, Capacitor.isNativePlatform() ? apiKey : "", state => {
  if (state.pro !== lastAccess) {
    lastAccess = state.pro;
    accessChanged?.(state.pro);
  }
  render(lang);
});

const messages = {
  unconfigured: ["Bản thử chưa kết nối cửa hàng. Bạn vẫn có thể dùng Explorer miễn phí.", "This preview is not connected to the store. Explorer remains free."],
  loading: ["Đang kiểm tra với cửa hàng…", "Checking with the store…"],
  unavailable: ["Chưa tải được gói. Hãy kiểm tra kết nối và thử lại.", "Plan unavailable. Check your connection and retry."],
  pending: ["Đang chờ xác nhận. Vui lòng không mua lại.", "Waiting for confirmation. Please do not purchase again."],
  cancelled: ["Đã hủy giao dịch.", "Purchase cancelled."],
  empty: ["Chưa tìm thấy gói Pro đang hoạt động.", "No active Pro subscription found."],
  error: ["Chưa thể xác nhận. Hãy thử khôi phục giao dịch.", "Could not confirm. Try restoring purchases."],
};

const authMessages = {
  google_unconfigured: ["Đăng nhập Google chưa được cấu hình cho bản dựng này.", "Google Sign-In is not configured in this build."],
  google_cancelled: ["Bạn đã hủy đăng nhập Google.", "Google sign-in was cancelled."],
  google_verify_failed: ["Không thể xác minh tài khoản Google. Vui lòng thử lại.", "Could not verify your Google account. Please retry."],
  owner_protected: ["Tài khoản chủ sở hữu được bảo vệ.", "Owner account is protected."],
  network_unreachable: ["Không kết nối được máy chủ SkywardX.", "Cannot reach SkywardX server."],
  loading: ["Đang xác thực với Google…", "Signing in with Google…"],
};

function render(language) {
  lang = language;
  const tr = (vi, en) => lang === "en" ? en : vi;
  const { pro, price, status, busy, expires, renewing, configured } = billing.current();
  const lic = window.SkyLicense?.getInfo?.() || { tier: pro ? "pro" : "explorer", owner: false, authenticated: false, user: null, isPro: pro };
  const owner = Boolean(lic.owner);
  const effectivePro = Boolean(owner || lic.isPro || pro);
  const text = (id, value) => { const el = $(id); if (el) el.textContent = value; };
  const date = expires && new Date(expires).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN");

  text("set-lic-title", owner ? "✦ SkywardX" : tr("Gói hiện tại", "Current plan"));
  text("set-lic-status", owner ? "FOUNDER" : effectivePro ? "SkywardX Pro" : "Explorer");
  text("set-lic-sub", owner
    ? tr("Tài khoản chủ sở hữu", "Owner account")
    : unverified(lic) && !pro
      ? tr("Chưa kiểm tra được đăng nhập (không kết nối được máy chủ). Máy vẫn giữ đăng nhập; quyền theo tài khoản trở lại sau khi kiểm tra được.",
        "Cannot check your sign-in (server unreachable). This device stays signed in; account features return once it is checked.")
    : pro
      ? storeName
      : lic.authenticated
        ? tr("Tài khoản Explorer miễn phí", "Free Explorer account")
        : tr("Bản đồ sao 3D miễn phí", "Free 3D sky map"));

  const userEl = $("set-lic-user");
  if (userEl) {
    userEl.hidden = !lic.user?.email;
    userEl.textContent = lic.user ? [lic.user.name, lic.user.email].filter(Boolean).join(" · ") : "";
  }
  const card = $("account-card");
  if (card) card.classList.toggle("is-owner", owner);
  const cardPerks = $("set-founder-perks");
  const modalPerks = $("native-founder-perks");
  const perkItems = lang === "en"
    ? ["✓ All Pro features", "✓ No expiration", "✓ No payment required"]
    : ["✓ Toàn bộ tính năng Pro", "✓ Không giới hạn thời hạn", "✓ Không yêu cầu thanh toán"];
  for (const listEl of [cardPerks, modalPerks]) {
    if (!listEl) continue;
    listEl.hidden = !owner;
    listEl.replaceChildren(...(owner ? perkItems : []).map(label => {
      const li = document.createElement("li");
      li.textContent = label;
      return li;
    }));
  }

  text("btn-set-license", owner || lic.authenticated
    ? tr("Quản lý tài khoản", "Manage account")
    : effectivePro ? tr("Quản lý gói", "Manage subscription") : tr("Xem gói Pro", "View Pro"));
  const loginBtn = $("btn-account-login");
  if (loginBtn) {
    loginBtn.hidden = false;
    loginBtn.textContent = (owner || lic.authenticated || unverified(lic)) ? tr("Đăng xuất", "Sign out") : tr("Đăng nhập", "Sign in");
  }
  $("btn-close-pricing").setAttribute("aria-label", tr("Đóng", "Close"));

  // Native Google Auth panel inside modal
  $("native-auth-signedout").hidden = Boolean(lic.authenticated);
  $("native-auth-signedin").hidden = !lic.authenticated;
  text("native-auth-tagline", tr("Khám phá vũ trụ của bạn", "Explore your universe"));
  text("native-google-lbl", tr("Tiếp tục với Google", "Continue with Google"));
  text("native-guest-btn", tr("Tiếp tục với tư cách khách", "Continue as guest"));
  const authReady = Boolean(apiOrigin && googleClientId && authPlugin);
  $("native-auth-note").hidden = authReady && !authStatus;
  text("native-auth-note", authMessages[authStatus]
    ? tr(...authMessages[authStatus])
    : !authReady
      ? tr("Kết nối GOOGLE_WEB_CLIENT_ID và SKYWARD_API_ORIGIN khi build APK để bật Google Sign-In.", "Configure GOOGLE_WEB_CLIENT_ID and SKYWARD_API_ORIGIN at APK build time to enable Google Sign-In.")
      : "");
  $("native-brand-mark").hidden = !owner;
  text("native-tier-pill", owner ? "FOUNDER" : effectivePro ? "SkywardX Pro" : "Explorer");
  text("native-user-line", lic.user ? [lic.user.name, lic.user.email].filter(Boolean).join(" · ") : "");
  text("native-signout", tr("Đăng xuất", "Sign out"));
  $("native-delete-btn").hidden = owner || !lic.authenticated;
  text("native-delete-btn", tr("Xóa tài khoản", "Delete account"));
  text("native-delete-warn", tr("Xóa vĩnh viễn tài khoản SkywardX trên máy chủ? Dữ liệu lưu cục bộ trên máy vẫn giữ nguyên.", "Permanently delete your SkywardX server account? Local device data remains untouched."));
  text("native-delete-cancel", tr("Giữ lại", "Cancel"));
  text("native-delete-yes", tr("Xác nhận xóa", "Delete permanently"));

  // Hide commercial store purchase section when verified Founder (owner: true)
  $("native-store-section").hidden = owner;
  text("native-intro", pro ? tr("Bạn đang dùng SkywardX Pro", "SkywardX Pro is active") :
    tr("Khám phá bầu trời cùng SkywardX Pro", "Explore the sky with SkywardX Pro"));
  const items = lang === "en" ? ["Ceiling projection with a sleep timer", "Relativistic flight up to 0.9999c", "Pro missions and black hole simulations"] :
    ["Chiếu trần và hẹn giờ ngủ", "Bay tương đối tính đến 0,9999c", "Nhiệm vụ Pro và mô phỏng hố đen"];
  $("native-benefits").replaceChildren(...items.map(label => {
    const li = document.createElement("li");
    li.textContent = label;
    return li;
  }));
  text("native-period", pro
    ? date ? (renewing ? tr("Gia hạn vào ", "Renews on ") : tr("Có hiệu lực đến ", "Access until ")) + date : "Pro"
    : price ? price + tr(" / năm", " / year") : "");
  // SKY-143: price and period come from a valid store package only; without one the screen names neither
  $("native-period").hidden = !pro && !price;
  $("native-renew").hidden = !pro && !price;
  text("native-renew", !pro || renewing
    ? tr(`Tự động gia hạn mỗi năm đến khi bạn hủy trong ${storeName}.`, `Renews annually until cancelled in ${storeName}.`)
    : tr("Đã tắt tự động gia hạn.", "Auto-renewal is off."));
  text("native-status", messages[status] ? tr(...messages[status]) : "");
  $("native-buy").hidden = pro || !price || !["ready", "empty", "cancelled"].includes(status);
  text("native-buy", tr(`Đăng ký qua ${storeName}`, `Subscribe via ${storeName}`));
  $("native-manage").hidden = !pro;
  text("native-manage", tr("Quản lý đăng ký", "Manage subscription"));
  $("native-retry").hidden = !["pending", "error", "unavailable"].includes(status);
  text("native-retry", tr("Kiểm tra lại", "Check again"));
  $("native-restore").hidden = !configured || pro;
  text("native-restore", tr("Khôi phục giao dịch", "Restore purchases"));
  for (const id of ["native-buy", "native-retry", "native-restore", "native-google-btn", "native-signout"]) {
    const el = $(id);
    if (el) el.disabled = Boolean(busy || authBusy);
  }
}

async function hydrateNativeAuth() {
  const L = window.SkyLicense;
  if (!L || !apiOrigin) return;
  L.setApiBase(apiOrigin);
  L.setNativeSessionTokenProvider(() => memToken);
  if (authPlugin?.getSessionToken && !authBusy) {
    const epoch = authEpoch;
    let stored = "";
    try {
      const res = await authPlugin.getSessionToken();
      stored = res?.token || "";
    } catch {}
    if (epoch !== authEpoch || authBusy) return;
    memToken = stored || memToken;
  }
  await L.checkSession();   // the listener in init() clears the token only when the server rejects it
  render(lang);
}

async function signInWithGoogle() {
  if (authBusy) return;
  const L = window.SkyLicense;
  if (!apiOrigin || !googleClientId || !authPlugin?.signInWithGoogle || !L) {
    authStatus = "google_unconfigured";
    render(lang);
    return;
  }
  authBusy = true;
  authStatus = "loading";
  render(lang);
  try {
    const issued = await L.requestNativeNonce();
    if (!issued.ok) throw { code: issued.error === "network_unreachable" ? "network_unreachable" : "google_verify_failed" };
    const nonce = issued.nonce;
    const cred = await authPlugin.signInWithGoogle({ serverClientId: googleClientId, nonce });
    if (!cred?.idToken) throw { code: "google_verify_failed" };
    const resp = await L.signInWithGoogleNative(cred.idToken, nonce, ios ? "ios" : "android");
    if (!resp.ok || !resp.sessionToken) {
      authStatus = resp.error === "network_unreachable" ? "network_unreachable" : "google_verify_failed";
    } else {
      memToken = resp.sessionToken;
      await authPlugin.saveSessionToken?.({ token: memToken });
      authStatus = "";
      if (apiKey && resp.user?.id && Capacitor.isNativePlatform()) {
        try { await Purchases.logIn({ appUserID: resp.user.id }); } catch {}
      }
      try { await L.syncRevenueCatEntitlement?.(); } catch {}
    }
  } catch (err) {
    const code = String(err?.code || err?.message || "");
    authStatus = code.includes("cancel") ? "google_cancelled"
      : code === "network_unreachable" ? "network_unreachable" : "google_verify_failed";
  } finally {
    authBusy = false;
    render(lang);
  }
}

async function signOutGoogle() {
  if (authBusy) return;
  authBusy = true;
  authEpoch++;
  render(lang);
  try {
    const res = await window.SkyLicense?.logout?.();
    if (res && !res.ok) window.SkyLicense?.forgetSession?.();   // offline: sign this device out anyway
  } finally {
    await dropToken();
    try { await authPlugin?.signOutGoogle?.(); } catch {}
    if (apiKey && Capacitor.isNativePlatform()) {
      try { await Purchases.logOut(); } catch {}
    }
    authStatus = "";
    authBusy = false;
    render(lang);
  }
}

async function deleteNativeAccount() {
  if (authBusy) return;
  authBusy = true;
  render(lang);
  try {
    const res = await window.SkyLicense?.deleteAccount?.();
    if (!res?.ok) {
      authStatus = res?.error || "network_unreachable";
      return;
    }
    memToken = "";
    try { await authPlugin?.signOutGoogle?.(); } catch {}
    $("native-delete-confirm").hidden = true;
    modal.close();
  } finally {
    authBusy = false;
    render(lang);
  }
}

function open() {
  $("native-delete-confirm").hidden = true;
  render(lang);
  if (!modal.open) modal.showModal();
}

function init(language) {
  render(language);
  $("btn-set-license").onclick = $("btn-open-pricing").onclick = open;
  $("btn-account-login").onclick = () => {
    const info = window.SkyLicense?.getInfo?.();
    if (info?.authenticated || info?.owner || (info && unverified(info))) signOutGoogle();
    else open();
  };
  $("btn-close-pricing").onclick = () => modal.close();
  modal.onkeydown = event => event.stopPropagation();
  $("native-google-btn").onclick = signInWithGoogle;
  $("native-guest-btn").onclick = () => modal.close();
  $("native-signout").onclick = signOutGoogle;
  $("native-delete-btn").onclick = () => { $("native-delete-confirm").hidden = false; };
  $("native-delete-cancel").onclick = () => { $("native-delete-confirm").hidden = true; };
  $("native-delete-yes").onclick = deleteNativeAccount;
  const syncAfterStore = async fn => {
    await fn();
    const info = window.SkyLicense?.getInfo?.();
    if (info?.authenticated && !info?.owner) {
      try { await window.SkyLicense?.syncRevenueCatEntitlement?.(); } catch {}
    }
  };
  $("native-buy").onclick = () => syncAfterStore(() => billing.purchase());
  $("native-restore").onclick = () => syncAfterStore(() => billing.restore());
  $("native-retry").onclick = billing.refresh;
  $("native-manage").href = ios ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";
  window.SkyLicense?.onChange?.(info => {
    if (info?.tokenRejected && memToken) dropToken();
    render(lang);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      billing.refresh();
      hydrateNativeAuth();
    }
  });
  billing.refresh();
  hydrateNativeAuth();
}
window.SkyAccount = { open, render, init, sellable: () => Boolean(billing.current().price), onAccess(listener) { accessChanged = listener; } };
