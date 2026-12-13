/* Profile and hosted checkout. Only the Worker can confirm a purchase or a session. */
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
  const tr = (vi, english) => en ? english : vi;
  function text(id, value) { $(id).textContent = value; }

  function message(code) {
    const messages = {
      invalid_credentials: ["Email hoặc mật khẩu chưa đúng.", "Incorrect email or password."],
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
      pending: ["Đang xử lý…", "Processing…"],
    };
    text("pr-message", code ? tr(...(messages[code] || messages.network_unreachable)) : "");
  }

  function chooseLogin(key) {
    $("pr-login-form").hidden = key;
    $("pr-key-form").hidden = !key;
    $("pr-use-email").setAttribute("aria-pressed", String(!key));
    $("pr-use-key").setAttribute("aria-pressed", String(key));
    $("pr-password").value = "";
    $("pr-key-input").value = "";
    reveal(false);
    message("");
  }
  function reveal(visible) {
    $("pr-password").type = visible ? "text" : "password";
    text("pr-reveal", visible ? tr("Ẩn", "Hide") : tr("Hiện", "Show"));
  }

  function paymentOptions(info) {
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
    const price = vnd ? ["189.000 ₫", "1.390.000 ₫"] : ["$20", "$59"];
    text("pr-founder-price", price[0]);
    text("pr-educator-price", price[1]);
    const total = price[form.elements.plan.value === "founder" ? 0 : 1];
    const name = { stripe: "Stripe", paypal: "PayPal", payos: "PayOS" }[provider];
    text("pr-payment-note", name
      ? tr(`Bạn sẽ thanh toán trên trang của ${name}.`, `Payment is completed on ${name}.`)
      : tr("Chưa mở thanh toán. Bạn vẫn có thể dùng Explorer miễn phí.", "Checkout is not available yet. Explorer is still free."));
    $("pr-pay").disabled = busy || !name;
    $("pr-pay").hidden = !name;
    text("pr-pay", tr("Tiếp tục", "Continue") + " · " + total + (vnd ? "" : " USD"));
  }

  function loginOptions(info) {
    $("pr-login-note").hidden = info.loginReady;
    text("pr-login-note", tr("Đăng nhập email chưa sẵn sàng. Nếu đã mua gói, hãy chọn Mã bản quyền.", "Email sign-in is unavailable. If you purchased a plan, choose License key."));
    for (const field of $("pr-login-form").elements) field.disabled = busy || !info.loginReady;
  }

  function render(lang) {
    en = lang === "en";
    const info = license.getInfo();
    const tier = { explorer: "Explorer", founder: "Founder", educator: "Educator" }[info.tier];
    const detail = info.owner ? tr("Tài khoản chủ sở hữu", "Owner account")
      : info.isPro ? tr(`Đã dùng ${info.devicesUsed}/${info.maxDevices} thiết bị`, `${info.devicesUsed} of ${info.maxDevices} devices active`)
      : tr("Bản đồ sao 3D miễn phí", "Free 3D sky map");
    text("set-lic-title", tr("Gói hiện tại", "Current plan"));
    text("set-lic-status", tier);
    text("set-lic-sub", detail);
    text("btn-set-license", info.isPro ? tr("Quản lý gói", "Manage plan") : tr("Xem gói Pro", "View Pro plans"));
    text("btn-account-login", tr("Đăng nhập", "Sign in"));
    $("btn-account-login").hidden = info.isPro;
    text("pr-title", view === "plans" ? tr("Chọn gói Skyward", "Choose a Skyward plan")
      : view === "login" ? tr("Đăng nhập", "Sign in") : tr("Gói của bạn", "Your plan"));
    $("btn-close-pricing").setAttribute("aria-label", tr("Đóng", "Close"));
    text("pr-sub", tr("Trả một lần, dùng trên tối đa 3 thiết bị.", "Pay once for up to 3 devices."));
    text("pr-fnd-desc", tr("Chiếu trần, 5 dải phổ, ảnh 4K và video 1080p không logo.", "Ceiling mode, 5 spectra, watermark-free 4K images and 1080p video."));
    text("pr-edu-desc", tr("Mọi tính năng Founder, thêm chế độ thuyết trình và chia sẻ góc nhìn.", "Everything in Founder plus presentation mode and shareable views."));
    text("pr-methods", tr("Phương thức thanh toán", "Payment method"));
    text("pr-card", tr("Thẻ Visa, Mastercard", "Visa or Mastercard"));
    text("pr-wallet", tr("Apple Pay trên thiết bị được hỗ trợ", "Apple Pay on eligible devices"));
    text("pr-qr", tr("Chuyển khoản ngân hàng bằng VND", "Bank transfer in VND"));
    text("pr-go-login", tr("Đăng nhập hoặc nhập mã bản quyền", "Sign in or enter a license key"));
    text("pr-go-plans", tr("Xem các gói Pro", "View Pro plans"));
    text("pr-use-key", tr("Mã bản quyền", "License key"));
    text("pr-password-label", tr("Mật khẩu", "Password"));
    reveal($("pr-password").type === "text");
    text("pr-btn-login", tr("Đăng nhập", "Sign in"));
    text("pr-key-lbl", tr("Mã bản quyền đã mua", "Purchased license key"));
    text("pr-btn-activate", tr("Kích hoạt", "Activate"));
    text("pr-status-pill", tier);
    text("pr-device-info", [detail, info.maskedKey].filter(Boolean).join(" · "));
    text("pr-btn-deactivate", info.owner ? tr("Đăng xuất", "Sign out") : tr("Hủy kích hoạt thiết bị này", "Deactivate this device"));
    text("pr-save-key", tr("Lưu mã này để dùng trên thiết bị khác. Mã sẽ ẩn khi bạn đóng cửa sổ.", "Save this key for your other devices. It will be hidden when you close this dialog."));
    text("pr-retry", tr("Kiểm tra thanh toán", "Check payment"));
    loginOptions(info);
    paymentOptions(info);
  }

  function open(next, context = "") {
    if (busy) return;
    view = next;
    for (const panel of ["login", "plans", "manage"]) $("pr-" + panel).hidden = panel !== next;
    $("pr-checkout").hidden = false;
    if (next === "login" && !license.getInfo().loginReady) license.checkSession();
    if (next === "plans") form.elements.plan.value = license.getInfo().isPro || context.includes("Educator") ? "educator" : "founder";
    $("pr-ctx-banner").hidden = !context;
    text("pr-ctx-banner", context);
    $("pr-retry").hidden = true;
    $("pr-receipt").hidden = true;
    chooseLogin(false);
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
    const manage = () => open(license.getInfo().isPro ? "manage" : "plans");
    $("btn-open-pricing").onclick = $("btn-set-license").onclick = manage;
    $("btn-account-login").onclick = $("pr-go-login").onclick = () => open("login");
    $("pr-go-plans").onclick = () => open("plans");
    $("btn-close-pricing").onclick = () => modal.close();
    modal.onkeydown = event => event.stopPropagation();
    modal.oncancel = event => { if (busy) event.preventDefault(); };
    modal.onclose = () => {
      $("pr-login-form").reset();
      $("pr-key-form").reset();
      text("pr-receipt-key", "");
    };
    $("pr-use-email").onclick = () => chooseLogin(false);
    $("pr-use-key").onclick = () => chooseLogin(true);
    $("pr-reveal").onclick = () => reveal($("pr-password").type === "password");
    $("pr-login-form").onsubmit = event => {
      event.preventDefault();
      run(() => license.login($("pr-email").value, $("pr-password").value), () => open("manage"));
      $("pr-password").value = "";
    };
    $("pr-key-form").onsubmit = event => {
      event.preventDefault();
      run(() => license.activateKey($("pr-key-input").value), () => open("manage"));
    };
    $("pr-btn-deactivate").onclick = () => run(license.deactivateDevice, () => modal.close());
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
    if (query.get("purchase") === "return" && /^[a-f0-9-]{36}$/.test(query.get("order"))) {
      pendingOrder = query.get("order");
      open("plans");
      $("pr-checkout").hidden = true;
      confirmOrder();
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

  window.SkyAccount = { render, open, init };
})();
