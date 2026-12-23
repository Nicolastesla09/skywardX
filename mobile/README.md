# Skyward trên Android

Bản thử dùng Capacitor và RevenueCat. Toàn bộ mã giao diện và danh mục sao được đóng gói trong APK. Bản web (Cloudflare Pages) dùng quy trình riêng trong `tools/build-site.mjs`.

Hai địa chỉ khi build app: `PUBLIC_SITE_ORIGIN` là trang web công khai để nghe truyện và đọc tin (mặc định `https://skywardx.pages.dev`); `SKYWARD_API_ORIGIN` là địa chỉ Worker cho đăng nhập và góp ý (không có thì hai tính năng này báo chưa nối máy chủ).

## Chạy thử miễn phí

Dùng Node.js 22 trở lên, JDK 21, Android SDK 36 và Build Tools 35.0.0. Cấu hình `ANDROID_HOME` hoặc mở thư mục `mobile/android` trong Android Studio để chọn SDK.

```sh
cd mobile
npm ci
npm test
npm run sync
cd android
./gradlew :app:assembleDebug
```

Tệp cài thử nằm tại `mobile/android/app/build/outputs/apk/debug/app-debug.apk`. Chạy lại `npm run sync` sau mỗi thay đổi ở web hoặc cấu hình RevenueCat. Khi thiếu khóa, ứng dụng cho dùng Explorer, ẩn nút mua và không gửi yêu cầu giao dịch. Mở **Hồ sơ → Xem gói Pro** để kiểm tra. APK lưu dữ liệu riêng với trình duyệt.

## Cấu hình thử nghiệm trên Google Play

1. Xác nhận tên gói tạm `app.skywardx.mobile` trước lần tải đầu tiên. Giữ cùng tên trong Android, Capacitor, Play Console và RevenueCat. Khi cần đổi, cập nhật cả đường dẫn và tên gói của MainActivity.
2. Trong Play Console, tạo thuê bao `skyward_pro` với gói cơ sở `annual`, thời hạn một năm, tự động gia hạn. Đặt giá dự kiến 20 USD/năm và kiểm tra giá tại từng quốc gia. Google Payments quản lý tài khoản nhận tiền của chủ ứng dụng, gồm Vietcombank nếu được chấp nhận. Không đưa thông tin ngân hàng vào APK.
3. Kết nối ứng dụng Google Play với RevenueCat qua bảng điều khiển. Nhập sản phẩm và gắn vào quyền `pro`. Thêm sản phẩm vào gói Annual (`$rc_annual`) của offering hiện hành. Ứng dụng lấy giá từ cửa hàng, chỉ hiện nút mua khi thời hạn là `P1Y`.
4. Đặt biến môi trường `RC_ANDROID_PUBLIC_KEY` bằng khóa SDK công khai của ứng dụng Android (bắt đầu bằng `goog_`) trước khi chạy `npm run sync`. Giữ mọi khóa bí mật, tài khoản dịch vụ và khóa ký bên ngoài kho mã và APK.
5. Tạo Android App Bundle có chữ ký để thử nghiệm nội bộ. Thêm tài khoản thử vào cả nhóm kiểm thử và danh sách License testing. Cài qua Google Play bằng tài khoản đó. Chỉ chọn phương thức thanh toán thử của Google. Kiểm tra mua, hủy, giao dịch đang chờ, gia hạn, hết hạn, khôi phục sau cài lại và thu hồi quyền. Đối chiếu sự kiện trong RevenueCat trước khi mở bán.

## Phạm vi hiện tại

- Các bài kiểm thử tự động dùng dữ liệu mô phỏng. SDK chỉ mở tính năng Pro trên máy khi xác minh được quyền `pro` còn hiệu lực. Người mua không có quyền chủ sở hữu.
- RevenueCat đang dùng định danh ẩn danh. Để đồng bộ với web và iOS, cần xác thực tài khoản Skyward, liên kết một mã người dùng ổn định và xác minh quyền trên máy chủ trước khi cấp tài nguyên đám mây.
- Mã dùng chung có nhánh chọn khóa `RC_IOS_PUBLIC_KEY` cho App Store. Dự án Xcode và cấu hình StoreKit chưa được tạo.
