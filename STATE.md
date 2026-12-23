# Goal
Đợt 1: mọi thứ có tên trên màn Du hành đều bấm được, nút 👁 chỉ ẩn thanh công cụ, có nút quay chậm / nhanh / đứng yên, vành đai Sao Thổ thật, và các bảng trên PC không còn kéo dài hết màn hình.
Nhánh `feat/sky-117-tap-spin-rings`, tách từ `main` (0a5a404). Plan và review: Opus 5.6 high. Code: Sonnet 5.6 medium (chủ app chỉ định). Chưa được gộp hay đưa lên web khi chủ app chưa gật.
Các đợt sau (tinh vân, bề mặt hành tinh, Sao Hỏa, Titan): plan riêng sau đợt 1.

## Checklist
- [x] **SKY-117. Bảng trên PC gọn lại** (chủ app: "không gian thừa nhiều kéo dãn làm gì, làm đồng bộ hết"). Đo ở 1920×934: các bảng dưới đây rộng 1900-1920 px.
  - File mới `assets/pc-panels.css`, nạp sau mọi CSS khác trong `index.html`; thêm vào `CORE_ASSETS` của `sw.js`, tăng `CACHE_NAME`, giữ `mobile/build.mjs` chạy được. Không sửa bố cục khi cảnh < 900 px (điện thoại giữ nguyên từng pixel).
  - Dùng class có sẵn `#sky-stage.sk-wide` cho thứ nằm trong cảnh; thứ nằm ngoài cảnh dùng `@media (min-width: 1024px)`.
  - **Cột nổi bên trái** (`left: 12px; right: auto; bottom: 12px; width: clamp(380px, 28vw, 460px)`): `#physics-lab-dock` (cả khi không toàn màn hình; giữ 3 nấc, nấc half được cao tới `min(62%, 560px)`, full tới `calc(100% - 96px)`), `#missions-drawer`, `#meteor-radar-drawer`, `#tonight-drawer`. Không đè dải trạng thái bên trái trên, cột nút phải, hay bảng bên phải (`#cockpit-controls`, `#orbit-controls`, `#system-controls`).
  - **Thẻ nổi canh giữa đáy, tối đa 760 px**: `#time-machine-bar`, thẻ "Chào bạn 👋" (tìm id trong `index.html`).
  - **Bảng chi tiết kiểu modal** (`#detail-sheet`, `#story-lib`): canh giữa, tối đa 760 px, bo đủ viền.
  - **Trang phủ kín cảnh** (`#cockpit-route-sheet`, `#habitable-drawer`, `#search-drawer`, `#location-sheet`, `#equations-modal`, `#life-modal`): nền vẫn phủ kín, nội dung canh giữa tối đa 860 px (padding hai bên như các tab-panel ở `index.html` dòng ~90). `#life-modal`: phần hình được rộng hơn nếu nó là canvas.
  - `#loc-map-sheet` và `#cos-modal`: bản đồ/cảnh giữ toàn màn hình, chỉ hàng điều khiển dưới đáy tối đa 760 px canh giữa.
  - `getBottomOverlayOcclusion` và `layoutStageChrome` (~9687-9760): khi `sk-wide`, bảng ở cột trái không được đẩy cụm zoom hay bảng bên phải lên.
  - Bên trong bảng hẹp: nút không tràn, chữ không cụt, mini-canvas của phòng thí nghiệm vẽ lại theo bề rộng mới.
  - Test: E2E ở 1920×934, 1366×768 và 412×900: không bảng nào (trừ nền phủ kín) rộng quá 860 px trên PC, không giao nhau với cột nút phải; điện thoại có cùng `getBoundingClientRect` như trước.
  - Xong: CSS mới `assets/pc-panels.css` (cột trái 380-460 px, thẻ giữa đáy tối đa 760 px, trang phủ kín có cột nội dung 860 px); `index.html` chỉ thêm thẻ link và vài dòng trong layout; điện thoại giữ nguyên. Đã làm thêm cho thẻ mục tiêu, khung nghe hướng dẫn, bảng Khám phá. Nấc half của phòng thí nghiệm cao tới min(62%, 560px) nên đã nới ngưỡng trong test SKY-046. E2E 52/53; SKY-084 (hàng chip ở 390 px, 375 > 370) lỗi y vậy khi chạy trên commit trước thay đổi này. Chưa push.

## Verification
- `node --test worker/test/*.test.mjs mobile/subscription.test.mjs`, `node --test tests/*.test.mjs` (chạy song song). Trên Windows có đúng 3 lỗi có sẵn: terminology ×2, deploy-cloudflare ×1.
- `node tools/lint_stories.js`, `node tools/check_location_data.js`, `node tools/build-site.mjs`, `cd mobile && npm test && node build.mjs`.
- E2E: `NODE_PATH` trỏ tới bản Playwright trong scratchpad, `node --test --test-name-pattern "SKY-117" tests/e2e/app.e2e.mjs`.
