# SkywardX · Đăng nhập và thanh toán

Bản web tĩnh chạy độc lập ở gói Explorer. Để đăng nhập, kích hoạt mã và nhận thanh toán, cần triển khai Cloudflare Worker cùng D1. Trình duyệt chỉ gọi đường dẫn cùng nguồn `/api/*` trên Netlify. Không đặt khóa bí mật trong HTML, thư mục web, Git, chat hoặc biến build của Netlify.

## Chạy thử trên máy

Dùng Node 24 và Wrangler 4.173.1. Trong môi trường cloud đã chuẩn bị, thêm `/workspace/skywardx-tools/node_modules/.bin` vào PATH. Từ thư mục gốc, kiểm tra và chạy web trong một cửa sổ lệnh.

```bash
node --test worker/test/account.test.mjs
node tools/lint_stories.js
node tools/check_location_data.js
node tools/build-site.mjs
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

Trong cửa sổ khác, chạy từ thư mục gốc.

```bash
cd worker
wrangler d1 execute skywardx-licenses --local --file schema.sql
node set-password.mjs --local
```

Nhập mật khẩu **thử** mới từ 16 đến 256 ký tự khi được hỏi. Lệnh này chạy Worker cục bộ ở cổng 8787. Thông tin xác thực tạm thời chỉ dùng trong lần chạy này. Mở trang bằng địa chỉ 127.0.0.1 cổng 3000, vào **Hồ sơ → Đăng nhập**, dùng email chủ sở hữu đã cấu hình. Xác nhận gói Founder, tải lại trang, thử Chiếu trần, thoát, rồi vào **Quản lý gói → Đăng xuất**. Bản cục bộ mặc định không mở thanh toán. Kiểm thử tự động dùng SQLite trong bộ nhớ và mô phỏng các cổng thanh toán.

## Cấp quyền Founder trên website

1. Đăng nhập Wrangler bằng tài khoản Cloudflare có quyền quản lý dự án. Từ `worker/`, tạo D1 bằng `wrangler d1 create skywardx-licenses` nếu chưa có, rồi thay `database_id` trong `wrangler.toml`. Kiểm tra `ALLOWED_ORIGIN` đúng địa chỉ trang web chính thức, không có dấu gạch chéo cuối. Dùng `wrangler d1 execute skywardx-licenses --remote --file schema.sql` để tạo các bảng còn thiếu.
2. Nếu dùng bản đồ phổ riêng, tạo bucket bằng `wrangler r2 bucket create skywardx-pro-assets`, thay `R2_ENDPOINT`, đặt hai secret `R2_ACCESS_KEY_ID` và `R2_SECRET_ACCESS_KEY` chỉ có quyền đọc cần thiết. Cho phép CORS GET từ tên miền web và tải lên `hi21_4k.ktx2`, `cmb_planck_4k.ktx2`, `xray_erosita_4k.ktx2`, `gamma_fermi_4k.ktx2`. Không cần R2 để đăng nhập.
3. Chạy `wrangler deploy`. Đặt `JWT_SECRET` bằng `wrangler secret put JWT_SECRET` và nhập chuỗi ngẫu nhiên mạnh ít nhất 32 byte từ trình quản lý mật khẩu. Giữ nguyên secret đã có, trừ khi muốn vô hiệu mọi phiên. Tiếp theo chạy `node set-password.mjs --remote` trong terminal riêng tư để đặt mật khẩu mới, duy nhất. Lệnh chỉ gửi giá trị kiểm chứng PBKDF2 kèm salt qua stdin tới Wrangler. Không dùng lại mật khẩu đã gửi trong chat. Đổi mật khẩu sẽ làm mất hiệu lực phiên chủ sở hữu cũ.
4. Trong Netlify, đặt biến build **SKYWARD_API_ORIGIN** thành địa chỉ HTTPS của Worker do bạn kiểm soát, ví dụ `https://<worker>.<subdomain>.workers.dev`, không thêm đường dẫn hoặc dấu gạch chéo cuối. Chạy lại build từ repository. `netlify.toml` xuất thư mục `dist/` và ánh xạ `/api/*` qua proxy. Không có biến này thì bản build không chuyển tiếp thông tin đăng nhập đi đâu.
5. Kiểm tra GET `/api/session` trên chính website trả JSON có `loginReady: true`, sau đó kiểm tra đăng nhập, tải lại, đăng xuất trên thiết bị thật. Cookie phiên là HttpOnly, Secure, SameSite=Lax. Phiên chủ sở hữu kéo dài 12 giờ. Founder mở đúng gói Founder, không cấp quyền Cloudflare, quyền nhận tiền hoặc gói Educator.

Chỉ một email được chấp nhận. `FOUNDER_EMAIL_SHA256` là SHA-256 của email chủ sở hữu sau khi bỏ khoảng trắng hai đầu và chuyển sang chữ thường. Mã này không phải mật khẩu. Không có tự đăng ký. Khách hàng khác kích hoạt bằng mã SKYW. Phiên cấp theo cơ chế cũ thiếu mã vị trí thiết bị sẽ cần kích hoạt lại bằng mã đã mua.

## Chuẩn bị nhận thanh toán

`BILLING_MODE = "disabled"` là mặc định. Đặt từng secret bằng `wrangler secret put TÊN_BIẾN`. Dùng Worker, D1, JWT và trang web thử **tách biệt** khi đặt `BILLING_MODE = "test"`. Không dùng dữ liệu thử trong D1 thật. Sau khi thay biến trong TOML cần triển khai lại Worker.

| Phương thức | Cấu hình phía Worker | Lưu ý |
|---|---|---|
| Visa, Mastercard, Apple Pay | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe Checkout. Dùng khóa thử khi test. Apple Pay chỉ hiện nếu tài khoản, khu vực, ví và thiết bị đủ điều kiện. |
| PayPal | `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | PayPal Business, Orders v2. Chế độ test dùng sandbox. Máy chủ thực hiện capture khi khách quay lại. |
| Chuyển khoản VietQR | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | PayOS chỉ được bật ở chế độ live. Đây là chuyển khoản QR, không phải thanh toán thẻ ATM nội địa. |

- Đăng ký webhook Stripe tại `/api/webhooks/stripe` cho `checkout.session.completed` và `checkout.session.async_payment_succeeded`. Với PayOS dùng `/api/webhooks/payos`. Địa chỉ có thể dùng trực tiếp tên miền Worker. Các đơn Polar cũ cần `POLAR_WEBHOOK_SECRET`, `POLAR_FOUNDER_PRODUCT_ID` và `POLAR_EDUCATOR_PRODUCT_ID`.
- Máy chủ quyết định số tiền. Founder là 20 USD hoặc 189.000 ₫. Educator là 59 USD hoặc 1.390.000 ₫. Đây là giá mua một lần của ứng dụng, không tự gia hạn. Nếu thay giá hãy đồng bộ `src/billing.js`, `assets/account.js` và các thông báo trong `index.html`.
- Khách phải quay lại trên trình duyệt đã đặt đơn trong 24 giờ để lấy mã bản quyền và kích hoạt thiết bị đầu tiên. Mỗi đơn có một mã, dùng tối đa 3 thiết bị. Nhắc khách lưu mã. Chưa có gửi mã qua email, đối soát đơn bị bỏ dở hoặc tự động thu hồi khi hoàn tiền. Khi cần hỗ trợ, kiểm tra đơn ở cổng thanh toán rồi đối chiếu `checkout_orders.provider_id` với `licenses.order_id` theo dạng `provider:id` (id nội bộ của đơn). Thu hồi thủ công bằng cột `licenses.revoked`.
- Trước khi đổi sang `BILLING_MODE = "live"`, xác minh doanh nghiệp đủ điều kiện tại quốc gia hoạt động, cấu hình tài khoản nhận tiền, phí, thuế và quy trình hỗ trợ, kiểm thử luồng hủy, thanh toán thành công, quay lại chậm, gửi webhook lặp và hoàn tiền. Bản thử không xác nhận được khả năng thu tiền thật.
