import { Capacitor } from "@capacitor/core";
import { Purchases } from "@revenuecat/purchases-capacitor";
import { subscription } from "./subscription.mjs";

const $ = id => document.getElementById(id);
const modal = $("pricing-modal");
const ios = Capacitor.getPlatform() === "ios";
const storeName = ios ? "App Store" : "Google Play";
const apiKey = ios ? REVENUECAT_IOS_PUBLIC_KEY : REVENUECAT_ANDROID_PUBLIC_KEY;
let lang = "vi";
let accessChanged;
let lastAccess = false;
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
function render(language) {
  lang = language;
  const tr = (vi, en) => lang === "en" ? en : vi;
  const { pro, price, status, busy, expires, renewing, configured } = billing.current();
  const text = (id, value) => { $(id).textContent = value; };
  const date = expires && new Date(expires).toLocaleDateString(lang === "en" ? "en-US" : "vi-VN");
  text("set-lic-title", tr("Gói hiện tại", "Current plan"));
  text("set-lic-status", pro ? "Skyward Pro" : "Explorer");
  text("set-lic-sub", pro ? storeName : tr("Bản đồ sao 3D miễn phí", "Free 3D sky map"));
  text("btn-set-license", pro ? tr("Quản lý gói", "Manage subscription") : tr("Xem gói Pro", "View Pro"));
  $("btn-account-login").hidden = true;
  $("btn-close-pricing").setAttribute("aria-label", tr("Đóng", "Close"));
  text("native-intro", pro ? tr("Bạn đang dùng Skyward Pro", "Skyward Pro is active") :
    tr("Khám phá bầu trời cùng Skyward Pro", "Explore the sky with Skyward Pro"));
  const items = lang === "en" ? ["Ceiling projection with a sleep timer", "Relativistic flight up to 0.9999c", "Pro missions and black hole simulations"] :
    ["Chiếu trần và hẹn giờ ngủ", "Bay tương đối tính đến 0,9999c", "Nhiệm vụ Pro và mô phỏng hố đen"];
  $("native-benefits").replaceChildren(...items.map(label => {
    const li = document.createElement("li");
    li.textContent = label;
    return li;
  }));
  text("native-period", pro
    ? date ? (renewing ? tr("Gia hạn vào ", "Renews on ") : tr("Có hiệu lực đến ", "Access until ")) + date : "Pro"
    : price ? price + tr(" / năm", " / year") : tr("Gói hằng năm", "Annual plan"));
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
  for (const id of ["native-buy", "native-retry", "native-restore"]) $(id).disabled = !!busy;
}
function open() {
  if (!modal.open) modal.showModal();
}
function init(language) {
  render(language);
  $("btn-set-license").onclick = $("btn-open-pricing").onclick = open;
  $("btn-close-pricing").onclick = () => modal.close();
  modal.onkeydown = event => event.stopPropagation();
  $("native-buy").onclick = billing.purchase;
  $("native-restore").onclick = billing.restore;
  $("native-retry").onclick = billing.refresh;
  $("native-manage").href = ios ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";
  document.addEventListener("visibilitychange", () => { if (!document.hidden) billing.refresh(); });
  billing.refresh();
}
window.SkyAccount = { open, render, init, onAccess(listener) { accessChanged = listener; } };
