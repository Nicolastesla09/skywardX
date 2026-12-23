/* Profile, Google Sign-In, and hosted checkout. Only the Worker can confirm a purchase or a session. */
(() => {
  "use strict";
  const license = window.SkyLicense;
  const $ = id => document.getElementById(id);
  const modal = $("pricing-modal");
  const form = $("pr-checkout");
  const providers = [...form.elements.provider];
  let en = false;
  let view = "plans";
  let busy = false;
  let pendingOrder = "";
  let keyVisible = false;
  const tr = (vi, english) => en ? english : vi;
  function text(id, value) { const el = $(id); if (el) el.textContent = value; }
  const fmtDate = sec => new Date(sec * 1000).toLocaleDateString(en ? "en-GB" : "vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

  function message(code) {
    const messages = {
      invalid_credentials: ["Đăng nhập Google không hợp lệ.", "Google sign-in could not be verified."],
      google_unconfigured: ["Đăng nhập Google chưa được kết nối máy chủ. Bạn có thể tiếp tục với tư cách khách hoặc nhập mã bản quyền.", "Google Sign-In server is not configured yet. You can continue as a guest or enter a license key."],
      google_cancelled: ["Bạn đã hủy đăng nhập Google.", "Google sign-in was cancelled."],
      google_verify_failed: ["Không thể xác minh tài khoản Google. Vui lòng thử lại.", "Could not verify your Google account. Please try again."],
      owner_protected: ["Tài khoản chủ sở hữu được bảo vệ và không thể tự xóa từ ứng dụng.", "The owner account is protected and cannot be deleted from the app."],
      invalid_key: ["Mã không hợp lệ hoặc đã bị thu hồi.", "Invalid or revoked license key."],
      invalid_format: ["Kiểm tra lại định dạng mã SKYW.", "Check the SKYW key format."],
      device_limit_reached: ["Hãy hủy kích hoạt một thiết bị khác trước.", "Deactivate another device first."],
      rate_limited: ["Quá nhiều lần thử. Vui lòng thử lại sau ít phút.", "Too many attempts. Try again in a few minutes."],
      unavailable: ["Dịch vụ chưa được thiết lập. Vui lòng thử lại sau.", "Service not configured yet. Please try later."],
      network_unreachable: ["Không kết nối được máy chủ. Vui lòng thử lại.", "Cannot reach the server. Please retry."],
      payment_pending: ["Chưa có xác nhận thanh toán. Hãy kiểm tra lại trước khi mua lần nữa.", "Payment not yet confirmed. Check again before paying again."],
      missing_receipt: ["Hãy mở lại trang trên trình duyệt đã đặt mua. Nếu đã trả tiền, hãy liên hệ hỗ trợ.", "Use the original checkout browser. If charged, contact support."],
      provider_error: ["Không thể xác nhận với bên thanh toán. Nếu đã trả tiền, đừng tạo đơn mới.", "Cannot reach the provider. If already charged, do not pay again."],
      cancelled: ["Bạn đã hủy thanh toán.", "Checkout cancelled."],
      expired: ["Gói Pro của mã này đã hết hạn. Bạn có thể mua gói mới.", "This key's Pro pass has ended. You can buy a new pass."],
      pending: ["Đang xử lý…", "Processing…"],
    };
    text("pr-message", code ? tr(...(messages[code] || messages.network_unreachable)) : "");
  }

  function showKeyForm(visible) {
    keyVisible = Boolean(visible);
    $("pr-key-form").hidden = !keyVisible;
    $("pr-toggle-key").setAttribute("aria-expanded", String(keyVisible));
    if (!keyVisible) $("pr-key-input").value = "";
    message("");
  }

  // SKY-143: the server lists the providers it can take money through. None (billing disabled, or no answer): no offer.
  const sellable = () => license.getInfo().methods.length > 0;

  function paymentOptions(info) {
    const onSale = info.methods.length > 0;
    for (const el of form.querySelectorAll("fieldset")) el.hidden = !onSale;
    text("pr-sub", onSale
      ? tr("Gói tháng hoặc năm, không tự gia hạn, dùng trên tối đa 3 thiết bị.", "Monthly or yearly pass, no auto-renewal, up to 3 devices.")
      : tr("Pro thêm: chiếu trần, 5 dải phổ, bay tới 0,9999c, ảnh 4K và video 1080p không logo, thuyết trình và cảnh kết của các ngôi sao.",
        "Pro adds ceiling mode, 5 spectra, flight to 0.9999c, clean 4K images and 1080p video, presentation mode and the ending scenes of stars."));
    if (view === "plans") text("pr-title", onSale ? tr("Chọn gói SkywardX", "Choose a SkywardX plan") : "SkywardX Pro");
    if (!info.methods.includes(form.elements.provider.value)) {
      const first = providers.find(input => info.methods.includes(input.value));
      form.elements.provider.value = first?.value || "";
    }
    for (const input of providers) {
      input.disabled = busy || !info.methods.includes(input.value);
      input.closest("label").hidden = !!info.methods.length && !info.methods.includes(input.value);
    }
    const provider = form.elements.provider.value;
    const vnd = provider === "payos";
    // Shown prices only; the server fixes the amount charged (worker/src/billing.js PLANS).
    const price = vnd ? { pro_year: "199.000 ₫", pro_month: "29.000 ₫" } : { pro_year: "$11.99", pro_month: "$1.99" };
    text("pr-year-price", onSale ? price.pro_year + tr(" / năm", " / year") : "");
    text("pr-month-price", onSale ? price.pro_month + tr(" / tháng", " / month") : "");
    const total = price[form.elements.plan.value] || price.pro_year;
    const name = { stripe: "Stripe", paypal: "PayPal", payos: "PayOS" }[provider];
    text("pr-payment-note", name
      ? tr(`Bạn sẽ thanh toán trên trang của ${name}.`, `Payment is completed on ${name}.`)
      : info.sessionCheck === "unverified"
        ? tr("Chưa kiểm tra được Pro có đang mở bán không (không kết nối được máy chủ). Explorer vẫn miễn phí.",
          "Cannot check whether Pro is on sale (server unreachable). Explorer is still free.")
        : tr("SkywardX Pro chưa mở bán trên web nên chưa có gì để mua. Explorer vẫn miễn phí. Đã có mã bản quyền thì nhập ở phần đăng nhập.",
          "SkywardX Pro is not on sale on the web yet, so there is nothing to buy. Explorer stays free. If you have a licence key, enter it under sign in."));
    $("pr-pay").disabled = busy || !name;
    $("pr-pay").hidden = !name;
    text("pr-pay", onSale ? tr("Tiếp tục", "Continue") + " · " + total + (vnd ? "" : " USD") : "");
  }

  function loginOptions(info) {
    const ready = Boolean(info.googleAuthReady);
    $("pr-login-note").hidden = ready;
    text("pr-login-note", tr(
      "Đăng nhập Google sẽ hoạt động khi kết nối máy chủ SkywardX. Bạn có thể tiếp tục dùng miễn phí với tư cách khách.",
      "Google Sign-In requires the SkywardX API server. You can continue free as a guest."
    ));
    $("pr-btn-google").disabled = busy;
  }

  function fillFounderPerks(listEl, owner) {
    if (!listEl) return;
    listEl.hidden = !owner;
    if (!owner) {
      listEl.replaceChildren();
      return;
    }
    const items = en
      ? ["✓ All Pro features", "✓ No expiration", "✓ No payment required"]
      : ["✓ Toàn bộ tính năng Pro", "✓ Không giới hạn thời hạn", "✓ Không yêu cầu thanh toán"];
    listEl.replaceChildren(...items.map(label => {
      const li = document.createElement("li");
      li.textContent = label;
      return li;
    }));
  }

  function render(lang) {
    en = lang === "en";
    const info = license.getInfo();
    const tierNames = { explorer: "Explorer", pro: "Pro", founder: info.owner ? "FOUNDER" : "Pro", educator: "Pro" };
    const tier = tierNames[info.tier] || "Explorer";
    const detail = info.owner
      ? tr("Tài khoản chủ sở hữu", "Owner account")
      : info.entitlementSource === "license_key"
        ? (info.expiresAt ? tr(`Pro đến ${fmtDate(info.expiresAt)} · `, `Pro until ${fmtDate(info.expiresAt)} · `) : "") +
          tr(`Đã dùng ${info.devicesUsed}/${info.maxDevices} thiết bị`, `${info.devicesUsed} of ${info.maxDevices} devices active`)
        : info.authenticated
          ? (info.isPro ? tr("Tài khoản SkywardX đã kích hoạt", "Active SkywardX account") : tr("Tài khoản Explorer miễn phí", "Free Explorer account"))
          : info.sessionCheck === "unverified"   // SKY-142: no answer from the account server is not "signed out"
            ? tr("Chưa kiểm tra được đăng nhập (không kết nối được máy chủ). Sẽ tự thử lại khi có mạng.",
              "Cannot check your sign-in (server unreachable). It retries when you are back online.")
            : tr("Bản đồ sao 3D miễn phí", "Free 3D sky map");

    text("set-lic-title", info.owner ? "✦ SkywardX" : tr("Gói hiện tại", "Current plan"));
    text("set-lic-status", tier);
    text("set-lic-sub", detail);

    const userEl = $("set-lic-user");
    if (userEl) {
      userEl.hidden = !info.user?.email;
      userEl.textContent = info.user ? [info.user.name, info.user.email].filter(Boolean).join(" · ") : "";
    }
    // SKY-064: the "Tôi" tab shows the signed-in person's initial (display only; grants nothing)
    const av = $("nav-me-av");
    if (av) {
      const who = String((info.user && (info.user.name || info.user.email)) || "").trim();
      av.textContent = who ? who.charAt(0).toUpperCase() : "";
      av.hidden = !who;
    }
    const card = $("account-card");
    if (card) card.classList.toggle("is-owner", Boolean(info.owner));
    fillFounderPerks($("set-founder-perks"), info.owner);

    const primaryBtn = $("btn-set-license");
    const secondaryBtn = $("btn-account-login");
    if (info.owner) {
      primaryBtn.textContent = tr("Quản lý tài khoản", "Manage account");
      secondaryBtn.hidden = false;
      secondaryBtn.textContent = tr("Đăng xuất", "Sign out");
    } else if (info.authenticated) {
      primaryBtn.textContent = tr("Quản lý tài khoản", "Manage account");
      secondaryBtn.hidden = false;
      secondaryBtn.textContent = tr("Đăng xuất", "Sign out");
    } else if (info.isPro) {
      primaryBtn.textContent = tr("Quản lý gói", "Manage plan");
      secondaryBtn.hidden = true;
    } else {
      primaryBtn.textContent = tr("Xem gói Pro", "View Pro plans");
      secondaryBtn.hidden = false;
      secondaryBtn.textContent = tr("Đăng nhập", "Sign in");
    }

    text("pr-title", view === "plans"
      ? tr("Chọn gói SkywardX", "Choose a SkywardX plan")
      : view === "login"
        ? tr("Đăng nhập SkywardX", "Sign in to SkywardX")
        : info.owner ? tr("Tài khoản Founder", "Founder Account") : tr("Tài khoản của bạn", "Your account"));
    $("btn-close-pricing").setAttribute("aria-label", tr("Đóng", "Close"));

    text("pr-year-name", tr("Pro 1 năm", "Pro, 1 year"));
    text("pr-month-name", tr("Pro 1 tháng", "Pro, 1 month"));
    text("pr-month-desc", tr("Toàn bộ tính năng Pro trong 31 ngày.", "Every Pro feature for 31 days."));
    text("pr-fnd-desc", tr("Chiếu trần, 5 dải phổ, bay tới 0,9999c, ảnh 4K, video 1080p không logo và chế độ thuyết trình.", "Ceiling mode, 5 spectra, flight to 0.9999c, clean 4K images, 1080p video and presentation mode."));
    text("pr-methods", tr("Phương thức thanh toán", "Payment method"));
    text("pr-card", tr("Thẻ Visa, Mastercard", "Visa or Mastercard"));
    text("pr-wallet", tr("Apple Pay trên thiết bị được hỗ trợ", "Apple Pay on eligible devices"));
    text("pr-qr", tr("Chuyển khoản ngân hàng bằng VND", "Bank transfer in VND"));
    text("pr-go-login", info.authenticated ? tr("Quản lý tài khoản", "Manage account") : tr("Đăng nhập bằng Google hoặc mã bản quyền", "Sign in with Google or license key"));

    text("pr-auth-tagline", tr("Khám phá vũ trụ của bạn", "Explore your universe"));
    text("pr-btn-google-lbl", tr("Tiếp tục với Google", "Continue with Google"));
    text("pr-btn-guest", tr("Tiếp tục với tư cách khách", "Continue as guest"));
    text("pr-toggle-key", tr("Đã có mã bản quyền?", "Already have a license key?"));
    text("pr-key-lbl", tr("Mã bản quyền đã mua", "Purchased license key"));
    text("pr-btn-activate", tr("Kích hoạt", "Activate"));
    text("pr-go-plans", tr("Xem các gói Pro", "View Pro plans"));

    $("pr-brand-mark").hidden = !info.owner;
    text("pr-status-pill", tier);
    const prUser = $("pr-user-line");
    if (prUser) {
      prUser.hidden = !info.user?.email;
      prUser.textContent = info.user ? [info.user.name, info.user.email].filter(Boolean).join(" · ") : "";
    }
    text("pr-device-info", [detail, info.maskedKey].filter(Boolean).join(" · "));
    fillFounderPerks($("pr-founder-perks"), info.owner);
    $("pr-manage-upgrade").hidden = info.owner || info.isPro;
    text("pr-manage-upgrade", tr("Xem gói Pro", "View Pro plans"));
    text("pr-btn-deactivate", (info.authenticated || info.owner) ? tr("Đăng xuất", "Sign out") : tr("Hủy kích hoạt thiết bị này", "Deactivate this device"));
    $("pr-btn-delete").hidden = info.owner || !info.authenticated;
    text("pr-btn-delete", tr("Xóa tài khoản", "Delete account"));
    text("pr-delete-warn", tr("Xóa vĩnh viễn tài khoản SkywardX trên máy chủ? Dữ liệu tử vi lưu cục bộ trên máy vẫn giữ nguyên.", "Permanently delete your SkywardX server account? Local chart profiles on this device remain untouched."));
    text("pr-delete-cancel", tr("Giữ lại", "Cancel"));
    text("pr-delete-yes", tr("Xác nhận xóa", "Delete permanently"));
    text("pr-save-key", tr("Lưu mã này để dùng trên thiết bị khác. Mã sẽ ẩn khi bạn đóng cửa sổ.", "Save this key for your other devices. It will be hidden when you close this dialog."));
    text("pr-retry", tr("Kiểm tra thanh toán", "Check payment"));
    loginOptions(info);
    paymentOptions(info);
    renderSessions();
  }

  function ago(sec) {
    const d = Math.max(0, Math.floor(Date.now() / 1000) - sec);
    if (d < 120) return tr("vừa xong", "just now");
    if (d < 7200) return tr(`${Math.floor(d / 60)} phút trước`, `${Math.floor(d / 60)} min ago`);
    if (d < 172800) return tr(`${Math.floor(d / 3600)} giờ trước`, `${Math.floor(d / 3600)} h ago`);
    return tr(`${Math.floor(d / 86400)} ngày trước`, `${Math.floor(d / 86400)} days ago`);
  }

  let sessionRows = [];
  let sessionError = "";
  function sessionErrorText(code) {
    if (code === "unauthorized") return tr("Phiên đăng nhập đã hết hạn. Hãy đăng xuất rồi đăng nhập lại.", "Your session has expired. Sign out and sign in again.");
    if (code === "rate_limited") return tr("Quá nhiều lần thử. Vui lòng thử lại sau ít phút.", "Too many attempts. Try again in a few minutes.");
    if (code === "network_unreachable") return tr("Chưa tải được danh sách thiết bị: không kết nối được máy chủ.", "Could not load your devices: the server is unreachable.");
    return tr("Chưa tải được danh sách thiết bị. Vui lòng thử lại.", "Could not load your devices. Please retry.");
  }
  function renderSessions() {
    const box = $("pr-sessions");
    const info = license.getInfo();
    if (!box) return;
    box.hidden = !info.authenticated || !info.user || (!sessionRows.length && !sessionError);
    text("pr-sessions-title", tr("Thiết bị đang đăng nhập", "Signed-in devices"));
    const err = $("pr-sessions-error"), retry = $("btn-retry-sessions");
    if (err) { err.hidden = !sessionError; err.textContent = sessionError ? sessionErrorText(sessionError) : ""; }
    if (retry) { retry.hidden = !sessionError || sessionError === "unauthorized"; retry.textContent = tr("Thử lại", "Retry"); }
    const list = $("pr-sessions-list");
    list.replaceChildren(...sessionRows.map(s => {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.className = "account-session-name";
      name.textContent = `${s.platform === "web" ? "🖥" : "📱"} ${s.deviceLabel || s.platform}`;
      const meta = document.createElement("span");
      meta.className = "account-session-meta";
      meta.textContent = s.current ? tr("Thiết bị này", "This device") : ago(s.lastSeenAt);
      if (s.current) li.classList.add("is-current");
      li.append(name, meta);
      return li;
    }));
    const others = sessionRows.filter(s => !s.current).length;
    $("btn-revoke-other-sessions").hidden = others === 0;
    text("btn-revoke-other-sessions", tr("Đăng xuất các thiết bị khác", "Sign out other devices") + ` (${others})`);
    text("pr-revoke-warn", tr("Mọi thiết bị khác sẽ bị đăng xuất ngay lập tức. Thiết bị này vẫn đăng nhập.", "Every other device is signed out immediately. This device stays signed in."));
    text("pr-revoke-cancel", tr("Giữ lại", "Cancel"));
    text("pr-revoke-yes", tr("Đăng xuất thiết bị khác", "Sign out others"));
  }

  async function loadSessions() {
    sessionRows = [];
    sessionError = "";
    const info = license.getInfo();
    if (info.authenticated && info.user) {
      const res = await license.listSessions();
      if (res.ok) sessionRows = res.sessions;
      else sessionError = res.error || "unavailable";
    }
    renderSessions();
  }

  function open(next, context = "") {
    if (busy) return;
    view = next;
    for (const panel of ["login", "plans", "manage"]) $("pr-" + panel).hidden = panel !== next;
    $("pr-checkout").hidden = false;
    $("pr-delete-confirm").hidden = true;
    $("pr-revoke-confirm").hidden = true;
    if (next === "manage") loadSessions();
    if (next === "login" && !license.getInfo().googleAuthReady) license.checkSession();
    if (next === "plans") form.elements.plan.value = "pro_year";
    $("pr-ctx-banner").hidden = !context;
    text("pr-ctx-banner", context);
    $("pr-retry").hidden = true;
    $("pr-receipt").hidden = true;
    showKeyForm(false);
    render(en ? "en" : "vi");
    if (!modal.open) modal.showModal();
    modal.querySelector(".account-content").scrollTop = 0;
    $("pr-title").focus();
  }

  async function run(operation, done) {
    if (busy) return;
    busy = true;
    message("pending");
    modal.querySelectorAll("button, input").forEach(el => { el.disabled = true; });
    try {
      const result = await operation();
      if (result.ok) {
        busy = false;
        message("");
        done(result);
      } else {
        message(result.error);
      }
    } catch {
      message("network_unreachable");
    } finally {
      busy = false;
      modal.querySelectorAll("button, input").forEach(el => { el.disabled = false; });
      loginOptions(license.getInfo());
      paymentOptions(license.getInfo());
      if ($("pr-message").textContent) $("pr-message").scrollIntoView({ block: "nearest" });
    }
  }

  function confirmOrder() {
    $("pr-retry").hidden = false;
    return run(() => license.finishCheckout(pendingOrder), result => {
      pendingOrder = "";
      history.replaceState(null, "", location.pathname + location.hash);
      open("manage");
      text("pr-receipt-key", result.licenseKey);
      $("pr-receipt").hidden = false;
    });
  }

  function init(lang) {
    render(lang);
    const manage = () => {
      const info = license.getInfo();
      open((info.authenticated || info.isPro) ? "manage" : "plans");
    };
    $("btn-open-pricing").onclick = $("btn-set-license").onclick = manage;
    $("btn-account-login").onclick = () => {
      const info = license.getInfo();
      if (info.authenticated || info.owner) {
        run(license.logout, () => render(en ? "en" : "vi"));
      } else {
        open("login");
      }
    };
    $("pr-go-login").onclick = () => {
      const info = license.getInfo();
      open(info.authenticated ? "manage" : "login");
    };
    $("pr-go-plans").onclick = () => open("plans");
    $("pr-manage-upgrade").onclick = () => open("plans");
    $("btn-close-pricing").onclick = () => modal.close();
    modal.onkeydown = event => event.stopPropagation();
    modal.oncancel = event => { if (busy) event.preventDefault(); };
    modal.onclose = () => {
      $("pr-key-form").reset();
      $("pr-delete-confirm").hidden = true;
      text("pr-receipt-key", "");
    };
    $("pr-btn-google").onclick = async () => {
      if (busy) return;
      let info = license.getInfo();
      if (!info.googleAuthReady) {
        await run(async () => {
          info = await license.checkSession();
          return info.googleAuthReady ? { ok: true } : { ok: false, error: "google_unconfigured" };
        }, () => license.startGoogleWebLogin());
        return;
      }
      license.startGoogleWebLogin();
    };
    $("pr-btn-guest").onclick = () => modal.close();
    $("pr-toggle-key").onclick = () => showKeyForm(!keyVisible);
    $("pr-key-form").onsubmit = event => {
      event.preventDefault();
      run(() => license.activateKey($("pr-key-input").value), () => open("manage"));
    };
    $("pr-btn-deactivate").onclick = () => run(license.logout, () => modal.close());
    $("pr-btn-delete").onclick = () => { $("pr-delete-confirm").hidden = false; };
    $("pr-delete-cancel").onclick = () => { $("pr-delete-confirm").hidden = true; };
    $("pr-delete-yes").onclick = () => run(license.deleteAccount, () => modal.close());
    $("btn-revoke-other-sessions").onclick = () => { $("pr-revoke-confirm").hidden = false; };
    $("pr-revoke-cancel").onclick = () => { $("pr-revoke-confirm").hidden = true; };
    if ($("btn-retry-sessions")) $("btn-retry-sessions").onclick = () => loadSessions();
    $("pr-revoke-yes").onclick = () => run(license.revokeOtherSessions, () => { $("pr-revoke-confirm").hidden = true; loadSessions(); });

    form.onchange = () => paymentOptions(license.getInfo());
    form.onsubmit = event => {
      event.preventDefault();
      const { plan, provider } = form.elements;
      run(() => license.startCheckout(plan.value, provider.value), result => {
        const target = new URL(result.url);
        if (!["https://checkout.stripe.com", "https://www.paypal.com", "https://www.sandbox.paypal.com", "https://pay.payos.vn"].includes(target.origin)) {
          return message("provider_error");
        }
        location.assign(target.href);
      });
    };
    $("pr-retry").onclick = confirmOrder;

    const query = new URLSearchParams(location.search);
    const authParam = query.get("auth");
    if (query.get("purchase") === "return" && /^[a-f0-9-]{36}$/.test(query.get("order"))) {
      pendingOrder = query.get("order");
      open("plans");
      $("pr-checkout").hidden = true;
      confirmOrder();
    } else if (authParam) {
      history.replaceState(null, "", location.pathname + location.hash);
      license.checkSession().then(info => {
        if (authParam === "ok" && info.authenticated) {
          open("manage");
        } else if (authParam === "cancelled") {
          open("login");
          message("google_cancelled");
        } else if (authParam === "error") {
          open("login");
          message("google_verify_failed");
        }
      });
    } else {
      license.checkSession();
      if (query.get("purchase") === "cancel") {
        history.replaceState(null, "", location.pathname + location.hash);
        open("plans");
        message("cancelled");
      }
    }
    window.addEventListener("pageshow", e => { if (e.persisted) license.checkSession(); });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && !busy) license.checkSession();
    });
  }

  window.SkyAccount = { render, open, init, sellable };
})();
