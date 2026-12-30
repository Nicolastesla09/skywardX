# SkywardX trên Cloudflare

Cập nhật 2026-12-23 (SKY-140). Địa chỉ công khai: **https://skywardx.pages.dev** (Cloudflare Pages).

Mọi việc trong tài liệu này do **chủ dự án** làm hoặc duyệt. AI chỉ chạy thử trên máy (local); chưa lệnh
`--remote` nào, chưa deploy, chưa đổi cài đặt Cloudflare hay Google.

## 0. Đang thiếu gì (đo ngày 2026-12-23, chỉ đọc)

Cloudflare **chưa xong**. Cụ thể:

| Mục | Hiện tại | Cần |
|---|---|---|
| `skywardx.pages.dev/` | Đang phục vụ bản `main` (web tĩnh) | Giữ nguyên |
| `skywardx.pages.dev/api/*` | Trả `200` + `index.html`: **chưa có API** | Pages Function + service binding tới Worker |
| File không tồn tại | Cũng trả `200` + `index.html` | `404.html` (có trong nhánh này) |
| Worker `skywardx-api...workers.dev` | `ALLOWED_ORIGIN` còn là Netlify (đã xóa), trả `403` cho Origin Pages | Deploy bản mới |
| Đăng nhập Google | `redirect_uri` còn trỏ Netlify | Thêm URI Pages trong Google Cloud + deploy Worker |
| Góp ý | Chưa có bảng `feedback` | Migration `0002` |
| Netlify | Site đã bị xóa (mọi đường dẫn `404`) | Chỉ còn đường lùi phải tạo lại site (mục 9) |
| Mở app khi mất mạng trên Pages | Với `sw.js` hiện tại: **hỏng** (tái hiện trên `wrangler pages dev`, do Pages chuyển `/index.html` bằng 308) | Đã sửa trong nhánh này (SKY-143) |

## 1. Cấu trúc

```
Trình duyệt ──> skywardx.pages.dev ──┬─ file tĩnh (dist/)
                                     └─ /api/*  functions/api/[[path]].js
                                                 └─ service binding "API" ──> Worker skywardx-api ──> D1
App Android ─────────────────────────────> Worker skywardx-api (địa chỉ workers.dev, như cũ)
```

- Một origin cho web và API nên cookie đăng nhập là cookie của `skywardx.pages.dev`.
- Dùng service binding (không `fetch` công khai) để Worker thấy đúng IP người dùng; nếu không, mọi người
  dùng chung một hạn mức (rate limit).
- `dist/_routes.json` chỉ cho `/api/*` chạy Function; file tĩnh không tốn lượt gọi.
- Thiếu binding thì `/api/*` trả JSON `503`, không trả trang HTML.
- `_headers` chỉ áp cho file tĩnh. Worker tự đặt header bảo mật cho câu trả lời API.
- Pages tự thêm `Access-Control-Allow-Origin: *` cho file tĩnh. API không bị ảnh hưởng.
- Pages trả `200` (toàn bộ file) cho request có `Range`; đã thấy với MP3 khi chạy thử.

### Nơi đặt cấu hình

- Thư mục `functions/` phải nằm ở **gốc dự án** (gốc repo), không nằm trong `dist/`.
  - Project nối GitHub: Settings → Build: Root directory = gốc repo, Build command
    `node tools/build-site.mjs`, Output directory `dist`. **Kiểm tra lại trên dashboard**; AI không xem được.
  - Project direct upload: phải chạy `npx wrangler pages deploy dist --project-name <tên>` **từ gốc repo**.
    Kéo-thả trên dashboard không biên dịch `functions/` (và chỉ nhận 1.000 file; bản build có khoảng 3.500).
- `_routes.json` nằm trong `dist/` (script build tự tạo).
- Service binding đặt trên dashboard. Repo **cố ý không có** `wrangler.toml` ở gốc: nếu thêm file đó với
  `pages_build_output_dir`, nó sẽ thay toàn bộ cài đặt trên dashboard.

### Build

```bash
node tools/build-site.mjs            # Cloudflare (mặc định)
node tools/build-site.mjs netlify    # đường lùi: thêm _redirects chuyển /api
```

- `PUBLIC_SITE_ORIGIN`: địa chỉ người dùng mở. Để trống thì web dùng chính địa chỉ đang mở.
- `SKYWARD_API_ORIGIN`: địa chỉ Worker (chỉ build Netlify và app Android cần).
- Cả hai phải là `https://...`, không có `/` cuối.
- `dist/` được xóa sạch trước mỗi lần build.
- Giới hạn file: Pages Free 20.000 file, mỗi file 25 MiB. Hiện khoảng 3.500 file, lớn nhất khoảng 6 MB.

### App Android

```bash
cd mobile
SKYWARD_API_ORIGIN=https://skywardx-api.pmnicolas0309.workers.dev npm run build
```

`PUBLIC_SITE_ORIGIN` mặc định `https://skywardx.pages.dev` (đổi bằng biến môi trường). Thiếu
`SKYWARD_API_ORIGIN` thì đăng nhập và góp ý báo "chưa nối máy chủ" và không gửi đi đâu.

## 2. Kiểm tra D1 (chỉ đọc)

Chạy trong thư mục `worker/`, sau khi chủ dự án tự `npx wrangler login`. Không dùng
`worker/deploy-cloudflare.mjs`: script đó có thể tự chọn account, tạo database và sửa cấu hình.

| # | Lệnh | Đọc cái gì | Mong đợi |
|---|---|---|---|
| 1 | `npx wrangler whoami` | Email và danh sách account đang đăng nhập | Đúng account chủ dự án. Nhiều account thì đặt `CLOUDFLARE_ACCOUNT_ID` |
| 2 | `npx wrangler deployments list` | Các lần deploy của Worker `skywardx-api` | Worker tồn tại; ghi lại Version ID đang chạy |
| 3 | `npx wrangler versions view <VERSION_ID>` | Biến và binding của bản đang chạy | `DB` trỏ `a564a70b-e799-48a6-b337-ea0999383886`; ghi lại mọi biến |
| 4 | `npx wrangler secret list` | **Tên** secret (không có giá trị) | Có `JWT_SECRET`, `GOOGLE_WEB_CLIENT_SECRET` |
| 5 | `npx wrangler d1 list` | Danh sách database | `skywardx-licenses` với đúng UUID trên |
| 6 | `npx wrangler d1 info skywardx-licenses` | Kích thước, số bảng, `version` | `version: production` (có Time Travel) |
| 7 | lệnh SQL dưới đây | Cấu trúc bảng và index, không đọc dòng dữ liệu | 11 bảng |

```bash
npx wrangler d1 execute skywardx-licenses --remote --json --command "SELECT type,name,sql FROM sqlite_master" > d1-schema.json
node ../tools/check_d1_schema.mjs d1-schema.json
```

Script chỉ đọc file vừa lưu và so với `migrations/0001_baseline.sql`. Phải ra `OK`. Ra `DIFFERENT` thì
**dừng**, không chạy migration (migration không sửa được bảng đã có nhưng khác cột).

Đếm dòng để so trước/sau (chỉ đọc số lượng):

```bash
npx wrangler d1 execute skywardx-licenses --remote --command "SELECT (SELECT COUNT(*) FROM users) users,(SELECT COUNT(*) FROM user_sessions) sessions,(SELECT COUNT(*) FROM user_entitlements) entitlements,(SELECT COUNT(*) FROM licenses) licenses,(SELECT COUNT(*) FROM activations) activations,(SELECT COUNT(*) FROM checkout_orders) orders"
```

**Không** dùng `wrangler d1 migrations list --remote` để "xem thử": lệnh đó tạo bảng `d1_migrations`,
tức là có ghi.

## 3. Migration

- File trong `worker/migrations/`, chỉ thêm (không `DROP`, `DELETE`, `UPDATE`). Không sửa file đã áp dụng.
- `0001_baseline.sql` giống `schema.sql`, toàn bộ `IF NOT EXISTS`. Trên production (đã có 11 bảng, chưa có
  `d1_migrations`) nó chỉ được ghi nhận, không đụng dòng nào. Đã thử trên DB rỗng và DB giả lập có dữ liệu.
- `0002_feedback.sql` thêm bảng `feedback`.
- `0003_voyage.sql` (SKY-231) thêm bảng `voyages` (một chuyến đi cho mỗi tài khoản, xóa cùng tài khoản) và
  `voyage_codes` (mã chuyển máy 6 ký tự: chỉ lưu HMAC của mã, sống 10 phút, dùng một lần; mã hết hạn bị xóa khi
  có người tạo mã mới). Chạy migration trước, rồi `npx wrangler deploy`. Chưa chạy thì `/api/voyage*` trả `503`,
  phần còn lại (kể cả xóa tài khoản) vẫn chạy. Sau khi áp dụng, `check_d1_schema.mjs d1-schema.json --all` phải ra `OK`.

```bash
npx wrangler d1 migrations apply skywardx-licenses            # local (mặc định)
npx wrangler d1 migrations apply skywardx-licenses --remote   # production: chỉ sau mục 2 và 4
```

## 4. Sao lưu và Time Travel

- Time Travel luôn bật. Thời gian giữ: **7 ngày** (Workers Free), **30 ngày** (Workers Paid). Nguồn:
  developers.cloudflare.com/d1/reference/time-travel (đọc ngày 2026-12-23).
- Trước khi migrate, lấy bookmark (chỉ đọc) và ghi lại:

```bash
npx wrangler d1 time-travel info skywardx-licenses
```

- Bản sao giữ lâu hơn (đọc toàn bộ dữ liệu; database tạm không phục vụ request trong lúc xuất):

```bash
npx wrangler d1 export skywardx-licenses --remote --output <thư-mục-ngoài-repo>/skywardx-backup.sql
```

File này có email người dùng và mã bản quyền: không đưa vào Git, chat hay dịch vụ chia sẻ; xóa khi hết cần.

### Diễn tập khôi phục (làm trước khi cần thật)

1. Trên máy: nạp bản export vào D1 local rồi đếm dòng, so với số ở mục 2.
   `npx wrangler d1 execute skywardx-licenses --local --persist-to <thư-mục-tạm> --file <backup.sql>`
2. Tập Time Travel trên **staging** với dữ liệu giả: ghi bookmark, thêm một dòng, chạy
   `npx wrangler d1 time-travel restore skywardx-licenses-staging --env staging --bookmark=<bookmark>`,
   kiểm tra dòng đó đã mất.

`time-travel restore` **ghi đè cả database**: mọi đăng nhập, đơn hàng, góp ý sau mốc đó mất. Chỉ dùng khi
dữ liệu hỏng, không dùng để "gỡ" một bảng mới thêm.

## 5. Staging

`worker/wrangler.toml` có `[env.staging]`: Worker riêng `skywardx-api-staging`, database riêng. Lệnh không có
`--env` luôn dùng giá trị production thật; giá trị staging và ID giả chỉ xuất hiện khi gõ `--env staging`,
nên lệnh gõ thiếu không thể đưa chúng lên production.

Thiết lập (chủ dự án làm):

1. `npx wrangler d1 create skywardx-licenses-staging` → điền UUID vào `STAGING_D1_DATABASE_ID`.
2. Đặt `ALLOWED_ORIGIN` của staging (địa chỉ preview/staging thật) thay `https://STAGING-ORIGIN.invalid`.
3. `npx wrangler d1 migrations apply skywardx-licenses-staging --env staging --remote`
4. `npx wrangler secret put JWT_SECRET --env staging` (chuỗi mới, khác production).
5. `npx wrangler deploy --env staging`
6. Muốn thử web: Pages → môi trường Preview → Service binding `API` → `skywardx-api-staging`.
   **Preview mà để binding trỏ `skywardx-api` là ghi vào dữ liệu thật.**

Không chép dữ liệu người dùng thật sang staging.

## 6. Đưa lên production, theo đúng thứ tự

Thứ tự này không tạo khoảng hỏng: web Pages hiện chưa có API nên các bước 1–5 không làm mất gì đang chạy;
app Android tiếp tục gọi Worker như cũ. **Bước merge làm cuối cùng**: nếu project Pages nối GitHub `main`,
**merge hoặc push vào `main` là deploy ngay**.

| Bước | Việc | Kiểm tra sau bước | Cách hoàn tác |
|---|---|---|---|
| 1 | Mục 2: kiểm tra D1, ghi Version ID, biến, số dòng | Script ra `OK` | Không đổi gì |
| 2 | Mục 4: ghi bookmark và export | Có file, mở được | Không đổi gì |
| 3 | `cd worker` rồi `npx wrangler d1 migrations apply skywardx-licenses --remote` | Số dòng như cũ; có bảng `feedback`, `voyages`, `voyage_codes`; `check_d1_schema.mjs ... --all` ra `OK` | Để nguyên bảng mới (Worker cũ không dùng). Chỉ Time Travel nếu dữ liệu cũ hỏng |
| 4 | Google Cloud → Credentials → OAuth Web client: **thêm** origin `https://skywardx.pages.dev` và redirect URI `https://skywardx.pages.dev/api/auth/google/callback` | Đã lưu (Google có thể mất vài phút) | Xóa hai dòng vừa thêm |
| 5 | So biến ở bước 1 với `wrangler.toml`, rồi `npx wrangler deploy` (trong `worker/`) | `curl -i https://skywardx-api.pmnicolas0309.workers.dev/api/session` → 200; Đăng nhập trên app Android | `npx wrangler rollback <VERSION_ID bước 1>` |
| 6 | Pages → Settings → Bindings → Add → Service binding: tên `API`, service `skywardx-api` (Production) | Thấy binding trong Settings | Xóa binding, deploy lại Pages |
| 7 | Kiểm tra Root directory / Build command / Output (mục 1), rồi merge vào `main` (hoặc `wrangler pages deploy` từ gốc repo) | Danh sách dưới | Pages → Deployments → bản trước → Rollback |

`wrangler deploy` ghi đè biến thường trên dashboard bằng `[vars]`. Trong repo, `GOOGLE_ANDROID_CLIENT_ID`
đang trống và `R2_ENDPOINT` là chỗ điền: nếu bản đang chạy (bước 1) có giá trị thật, điền vào
`wrangler.toml` trước khi deploy. Secret không bị ảnh hưởng.

Kiểm tra sau bước 7:

```bash
curl -i https://skywardx.pages.dev/api/session              # 200 JSON, "googleAuthReady":true
curl -i https://skywardx.pages.dev/api/khong-co             # 404 JSON
curl -i https://skywardx.pages.dev/assets/khong-co-file.js  # 404, trang 404
curl -i https://skywardx.pages.dev/api/auth/google/start    # 302, redirect_uri có skywardx.pages.dev
curl -sI https://skywardx.pages.dev/ | grep -i content-security-policy   # có gibs và nominatim
```

Trên trình duyệt: đăng nhập Google, đăng xuất, gửi một góp ý thử, tìm một địa chỉ, mở app một lần rồi bật
chế độ máy bay và tải lại.

Đọc góp ý: `npx wrangler d1 execute skywardx-licenses --remote --command "SELECT datetime(created_at,'unixepoch') t,kind,message,email FROM feedback ORDER BY created_at DESC LIMIT 20"`

## 7. Đổi địa chỉ: đăng nhập lại và dữ liệu trên máy

- Cookie gắn với tên miền: **mọi người phải đăng nhập lại** trên `skywardx.pages.dev`. Tài khoản, quyền Pro,
  đơn hàng nằm trong D1 nên không mất. License key phải kích hoạt lại; mỗi trình duyệt là một thiết bị mới,
  có thể chạm giới hạn 3 thiết bị (xem bảng `activations`).
- Hồ sơ, vị trí, cài đặt nằm trong `localStorage` **của địa chỉ cũ**. Địa chỉ mới bắt đầu trống.
- Site Netlify đã xóa nên **mở bình thường sẽ ra `404`**; không còn cách xuất dữ liệu bằng web như trước.
  - Có thể còn cứu được nếu người đó đã mở app trên trình duyệt ấy và chưa xóa dữ liệu trang: bật
    **chế độ máy bay** (tắt hẳn mạng) rồi mở địa chỉ Netlify cũ. Bản lưu ngoại tuyến (service worker) có thể
    hiện ra; vào Cài đặt → "Xuất file". Đã thử trên máy bằng mô phỏng (Chromium); **chưa thử với địa chỉ
    Netlify thật**, không hứa với người dùng là chắc chắn được.
  - Trình duyệt đã xóa dữ liệu trang, hoặc tự dọn: **không lấy lại được**.
  - App Android không đổi địa chỉ lưu trữ nên không bị ảnh hưởng.
- Nhập vào địa chỉ mới: Cài đặt → "Nhập file".
- **Lưu ý:** file sao lưu xuất từ bản mới chứa hồ sơ bản mệnh chính, danh sách người thân, vị trí, cài đặt
  (`app/core/comfort.js`, `BACKUP_KEYS`): nhắc người dùng giữ riêng tư. File xuất từ bản cũ **không** có danh sách
  người thân: phải nhập lại.

Thông báo gợi ý cho người dùng: "SkywardX chuyển sang https://skywardx.pages.dev. Hãy đăng nhập lại.
Nếu trước đây bạn đã lưu file sao lưu, mở Cài đặt → Nhập file."

## 8. Chuyển người dùng

1. Công bố địa chỉ mới (trang tin trong app, kênh đang dùng). Người dùng PWA đã cài từ Netlify phải cài lại.
2. Các bản app Android build trước đây trỏ Netlify để nghe truyện và đọc tin: cần bản build mới từ nhánh
   này. Bản cũ vẫn chạy với nội dung đóng gói sẵn.
3. RevenueCat webhook và các webhook thanh toán: nếu đang trỏ địa chỉ Netlify, đổi sang
   `https://skywardx-api.pmnicolas0309.workers.dev/api/webhooks/...`. Kiểm tra trên dashboard từng dịch vụ.
4. Trang store, hồ sơ OAuth consent (homepage, privacy link) còn ghi địa chỉ cũ thì đổi.

## 9. Đường lùi Netlify

Site đã xóa, nên "quay lại Netlify" là **tạo site mới**: kết nối repo (`netlify.toml` còn nguyên), đặt
`SKYWARD_API_ORIGIN` và `PUBLIC_SITE_ORIGIN`, rồi đổi `ALLOWED_ORIGIN` và redirect URI Google theo địa chỉ
mới. Tên `skywardx.netlify.app` chưa chắc còn lấy lại được.

## 10. Phương án khác: Workers Static Assets (chưa dùng)

`worker/wrangler.assets.toml`: một Worker phục vụ cả web và API. Cố ý đặt tên `skywardx-web` và ID database
giả nên không đụng Worker production. Muốn dùng: điền ID, chép biến còn thiếu từ `wrangler.toml`, đặt secret,
rồi `node tools/build-site.mjs && cd worker && npx wrangler deploy -c wrangler.assets.toml`.

## 11. Góp ý: lưu gì, bao lâu

- Lưu: loại, nội dung, tên và email nếu có nhập, ngôn ngữ, thông tin trình duyệt/màn hình; nhật ký lỗi chỉ
  khi người dùng tự đánh dấu (đã lọc email, mã bí mật, tọa độ ở cả máy và server). Lọc tự động không bảo đảm
  bắt được mọi thứ.
- Không lưu IP trong bảng `feedback`. Bảng `rate_limits` giữ mã băm của IP để chống spam (8 lần / 10 phút).
- **Chưa có xóa tự động.** Đề xuất giữ 180 ngày; chủ dự án quyết và xóa tay:
  `DELETE FROM feedback WHERE created_at < unixepoch('now','-180 days')`.

## 12. Tìm địa chỉ (Nominatim) và ảnh mây (GIBS)

CSP chỉ thêm `gibs.earthdata.nasa.gov` và `nominatim.openstreetmap.org` vào `connect-src` (ảnh GIBS được tải
bằng `fetch`, không cần `img-src`).

Đối chiếu chính sách Nominatim (operations.osmfoundation.org/policies/nominatim, đọc ngày 2026-12-23):

| Yêu cầu | Hiện trạng |
|---|---|
| Không gợi ý khi đang gõ | Đạt: gõ chỉ tra danh sách ngoại tuyến |
| Chỉ gọi do người dùng thao tác | Đạt: bấm tìm, chọn điểm trên bản đồ/quả địa cầu |
| Tối đa 1 lần/giây | Đạt trên mỗi máy (cách 1,1 s). Giới hạn là **cho cả ứng dụng**; không chặn được ở phía máy khách |
| Cache | Có, trong phiên |
| Ghi công OpenStreetMap | Có |
| Referer nhận diện ứng dụng | Web: có. App Android: `https://localhost`, **chưa đạt** |
| Đổi/tắt dịch vụ không cần cập nhật app | Web: deploy lại. App Android: **chưa đạt** |

Chấp nhận được với lượng người dùng nhỏ. Khi đông hơn nên chuyển qua proxy có cache trên Worker hoặc dịch vụ
trả phí. Tìm ngoại tuyến vẫn hoạt động khi Nominatim lỗi.

Chưa làm (ngoài phạm vi): CSP cũng chặn `celestrak.org` mà `assets/spacecraft.js` dùng cho quỹ đạo tàu.

## 13. Danh sách cần chủ dự án xác nhận trước production

1. Account Cloudflare đúng; kết quả mục 2 (Worker, binding, UUID, schema).
2. Đã ghi bookmark và export; chỗ cất file export.
3. Đồng ý chạy migration `0001`, `0002`, `0003` trên D1 thật.
4. Thêm origin và redirect URI Pages trên Google OAuth.
5. So biến đang chạy với `wrangler.toml` (đặc biệt `GOOGLE_ANDROID_CLIENT_ID`, `R2_ENDPOINT`), rồi deploy Worker
   với `ALLOWED_ORIGIN = https://skywardx.pages.dev`.
6. Thêm service binding `API` trên Pages.
7. Cài đặt build của Pages (Git hay direct upload) và cho phép merge vào `main`.
8. Webhook RevenueCat/thanh toán đang trỏ đâu.
9. Thời gian giữ góp ý.
10. Thông báo cho người dùng và phát hành bản Android mới. `BILLING_MODE` giữ `disabled`.
