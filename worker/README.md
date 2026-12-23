# SkywardX · Đăng nhập Google, Tài khoản Founder & Thanh toán

Bản web tĩnh chạy độc lập ở gói Explorer cho người dùng khách. Để đăng nhập bằng Google, lưu hồ sơ tài khoản trên D1, cấp quyền Founder (`lengocson0309@gmail.com`), kích hoạt mã, nhận góp ý và thanh toán, cần Cloudflare Worker cùng D1. Web chạy trên Cloudflare Pages (`https://skywardx.pages.dev`); trình duyệt chỉ gọi `/api/*` cùng nguồn, Pages Function chuyển tiếp tới Worker qua service binding. Không đặt khóa bí mật trong HTML, thư mục web, Git, chat hoặc biến build. **Thứ tự triển khai, sao lưu và hoàn tác: [docs/CLOUDFLARE.md](../docs/CLOUDFLARE.md).**

## Chạy thử trên máy

Dùng Node 22+ và Wrangler. Từ thư mục gốc, kiểm tra và chạy web:

```bash
node --test worker/test/*.test.mjs
node --test mobile/subscription.test.mjs
node --test tests/*.test.mjs
node tools/lint_stories.js
node tools/check_location_data.js
node tools/build-site.mjs
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

Kiểm thử tự động dùng SQLite trong bộ nhớ và cặp khóa RSA tạm thời cho Google ID Token, không gọi mạng thật.

## Thiết lập Google OAuth 2.0, D1 & Worker (Miễn phí)

### 1. Tạo Cloudflare D1 và áp dụng migration

Database production đã có sẵn: các bước tạo mới dưới đây chỉ dành cho môi trường mới.
1. Đăng nhập Wrangler (`wrangler login`) với tài khoản Cloudflare của bạn.
2. Từ `worker/`, tạo database D1 (gói miễn phí của Cloudflare hỗ trợ sẵn):
   ```bash
   cd worker
   wrangler d1 create skywardx-licenses
   ```
3. Sao chép `database_id` trả về và điền vào `worker/wrangler.toml` thay cho `REPLACE_WITH_D1_DATABASE_ID`.
4. Áp dụng các file trong `migrations/` (bỏ `--remote` để chạy trên máy). Với database đang dùng, làm đủ mục 2 và 4 của `docs/CLOUDFLARE.md` trước:
   ```bash
   wrangler d1 migrations apply skywardx-licenses --remote
   ```
   Schema tạo các bảng `users` (ràng buộc duy nhất tối đa một tài khoản `is_owner = 1`), `user_sessions`, `user_entitlements` (đồng bộ gói RevenueCat theo `user_id`), `licenses`, `activations`, `rate_limits`, `founder_sessions`, `checkout_orders`, `order_terms`, `license_expiry` và `feedback`.

### 2. Tạo Google Cloud OAuth 2.0 Client IDs
1. Mở Google Cloud Console → **APIs & Services → OAuth consent screen**:
   - Chọn **External**, điền tên ứng dụng **Skyward**, email hỗ trợ `lengocson0309@gmail.com`.
   - Scope cần dùng: `openid`, `email`, `profile`.
   - Khi đang ở trạng thái Testing, thêm các email thử nghiệm (gồm `lengocson0309@gmail.com` và tài khoản khách hàng thử) hoặc Publish app.
2. Tạo **Web application** OAuth 2.0 Client ID (dùng cho Website PKCE và làm `serverClientId` cho Android Credential Manager):
   - **Authorized JavaScript origins**: `https://skywardx.pages.dev`
   - **Authorized redirect URIs**: `https://skywardx.pages.dev/api/auth/google/callback`
   - Lưu lại `Client ID` và `Client Secret`.
3. Tạo **Android** OAuth 2.0 Client ID:
   - **Package name**: `app.skywardx.mobile`
   - **SHA-1 certificate fingerprint**: lấy từ keystore debug (`keytool -list -v -keystore ~/.android/debug.keystore`) hoặc Google Play App Signing SHA-1.
   - Lưu lại Android `Client ID`.

### 3. Cấu hình Worker & Secrets
1. Trong `worker/wrangler.toml`, đặt:
   - `ALLOWED_ORIGIN = "https://skywardx.pages.dev"` (địa chỉ web chính thức, không dấu `/` cuối)
   - `GOOGLE_WEB_CLIENT_ID = "<Web Client ID>"`
   - `GOOGLE_ANDROID_CLIENT_ID = "<Android Client ID>"`
   - `FOUNDER_EMAIL_SHA256 = "70fca27e62c66d0e5758b6b9f283fb021a60e1ec5b4b4ff08bd32ad46c6860b5"` (SHA-256 của `lengocson0309@gmail.com`)
2. Đặt các secret chỉ nằm trên máy chủ:
   ```bash
   cd worker
   wrangler secret put JWT_SECRET                 # chuỗi ngẫu nhiên >= 32 byte
   wrangler secret put GOOGLE_WEB_CLIENT_SECRET   # Client Secret của Web OAuth
   wrangler secret put REVENUECAT_WEBHOOK_AUTH    # header Authorization cho /api/webhooks/revenuecat
   wrangler secret put REVENUECAT_SECRET_API_KEY  # khóa bí mật RevenueCat v1 cho /api/entitlements/revenuecat/sync
   ```
   *(Khuyến nghị)* Sau lần đăng nhập Google đầu tiên của `lengocson0309@gmail.com`, đọc `google_sub` trong D1 (`SELECT google_sub FROM users WHERE is_owner = 1`) và khóa cứng bằng `wrangler secret put FOUNDER_GOOGLE_SUB`.
3. Triển khai Worker:
   ```bash
   wrangler deploy
   ```

### 4. Nối Cloudflare Pages & Kiểm tra
1. Trong Pages → **Settings → Bindings**, thêm Service binding tên `API` trỏ Worker `skywardx-api`, rồi deploy lại Pages (chi tiết: `docs/CLOUDFLARE.md`).
2. Nếu dùng bản đồ phổ riêng trên R2, tạo bucket `skywardx-pro-assets`, cấu hình `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. (Không cần R2 để đăng nhập Google.)
3. Kiểm tra `GET https://skywardx.pages.dev/api/session` trả JSON có `googleAuthReady: true` và `loginReady: true`.
4. Đăng nhập Google bằng `lengocson0309@gmail.com` → xác nhận thẻ **FOUNDER** (mở toàn bộ Pro + Educator, không yêu cầu thanh toán). Đăng nhập bằng tài khoản Gmail khác → xác nhận cấp **Explorer**, bị chặn `403 pro_required` ở `/api/asset-url`.

### 5. Quy tắc bảo mật tài khoản
- Website dùng OAuth 2.0 + OIDC Authorization Code với PKCE (`S256`), kiểm tra `state` và `nonce` qua cookie `HttpOnly; Secure; SameSite=Lax`.
- Android dùng Google Credential Manager (`GetGoogleIdOption`) gửi ID Token tới `POST /api/auth/google/native`; Worker xác minh chữ ký RS256 qua Google JWKS, `iss`, `aud`, `exp`, `email_verified = true`, và lưu token phiên bằng `AndroidKeyStore`.
- Không dùng lại mật khẩu từng chia sẻ trong chat; khi `GOOGLE_WEB_CLIENT_ID` và `GOOGLE_WEB_CLIENT_SECRET` đã được cấu hình, endpoint `/api/login` mật khẩu cũ bị vô hiệu hóa (`410 use_google_signin`).
- Không đồng bộ dữ liệu tử vi cá nhân (`skyward_profile*`) lên máy chủ khi đăng nhập hoặc dùng chế độ khách.

## Chuẩn bị nhận thanh toán (Chưa bật thu tiền thật)

`BILLING_MODE = "disabled"` là mặc định. Không bật `BILLING_MODE = "live"` hoặc phát hành CH Play cho tới khi hoàn tất kiểm thử P0–P1.

| Phương thức | Cấu hình phía Worker | Lưu ý |
|---|---|---|
| Visa, Mastercard, Apple Pay | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe Checkout. Dùng khóa thử khi test. |
| PayPal | `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | PayPal Business Orders v2. |
| Chuyển khoản VietQR | `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | PayOS chỉ bật ở chế độ live. |

- Máy chủ quyết định số tiền: Pro (`pro`, tương thích gói `founder` cũ) là 20 USD hoặc 189.000 ₫; Educator (`educator`) là 59 USD hoặc 1.390.000 ₫.
