# Skyward 1.0 cho Android và iOS

Tên hiển thị **Skyward**, định danh chính thức `app.skywardx.mobile`. Explorer miễn phí, Pro gia hạn hằng năm qua cửa hàng tương ứng. Không cần đăng nhập để mua. Dùng cùng tài khoản cửa hàng để khôi phục. Quyền trên thiết bị không cấp quyền quản trị hay quyền lấy tài nguyên máy chủ.

## Build từ GitHub Actions

Trong kho riêng tư, chọn **Actions → Skyward mobile → Run workflow** sau khi workflow có trên `main`. Chọn `both`, `android` hoặc `ios` và một trong hai chế độ.

| Chế độ | Android | iOS |
| --- | --- | --- |
| `preview` | APK debug có hậu tố định danh `.debug` | ZIP chứa App.app cho Simulator trên Mac |
| `release` | AAB ký bằng upload key | IPA App Store Connect và ZIP dSYM |

Tệp đầu ra, mã commit, số build và SHA-256 nằm trong Artifacts của lượt chạy trong 14 ngày. Người có quyền đọc kho có thể tải. Lưu riêng dSYM để phân tích sự cố. Mỗi lần gửi bản mới hãy chạy workflow mới để tăng số build. Không tự tải lên cửa hàng. Bản preview ẩn thanh toán và đăng nhập. Để thử trên iPhone thật, dùng TestFlight với IPA đã ký.

## Cấu hình bản phát hành

Khai báo ở **Settings → Secrets and variables → Actions**. Chỉ thiết lập mục tương ứng với nền tảng cần build. Giữ khóa riêng và bản sao lưu ở ngoài Git. Chỉ dùng base64 trong trường bí mật, không ghi giá trị vào nhật ký.

| Nơi đặt | Tên | Giá trị cần có |
| --- | --- | --- |
| Secrets Android | `ANDROID_KEYSTORE_BASE64`, `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Tệp upload keystore mã hóa base64, mật khẩu kho, bí danh và mật khẩu khóa |
| Secrets iOS | `IOS_P12_BASE64`, `IOS_P12_PASSWORD`, `IOS_PROFILE_BASE64` | Apple Distribution kèm private key dạng P12, mật khẩu và App Store provisioning profile đúng ứng dụng. Hai tệp dùng base64 |
| Variables iOS | `IOS_TEAM_ID` | Apple Developer Team ID |
| Secrets RevenueCat | `RC_ANDROID_PUBLIC_KEY`, `RC_IOS_PUBLIC_KEY` | Khóa SDK công khai riêng của từng ứng dụng, tiền tố `goog_` và `appl_` |
| Variables Android tùy chọn | `SKYWARD_API_ORIGIN`, `GOOGLE_WEB_CLIENT_ID` | HTTPS origin của Worker và OAuth Web Client ID. Đăng ký SHA-1 của chứng chỉ Play App Signing. Nếu chưa cấu hình, để trống cả hai |

1. Đăng ký mã ứng dụng trên hai cửa hàng. Bật Play App Signing và In-App Purchase tương ứng, hoàn tất hợp đồng bán hàng, thuế và ngân hàng trong tài khoản cửa hàng.
2. Google Play dùng subscription `skyward_pro`, base plan `annual`. App Store dùng nhóm Skyward Pro với sản phẩm `skyward_pro_annual`. Chọn tự động gia hạn 1 năm, giá đề xuất 19,99 USD/năm. Cửa hàng quyết định giá địa phương.
3. Liên kết mỗi cửa hàng vào RevenueCat, nhập đúng mã sản phẩm, gắn quyền `pro` và package `$rc_annual` trong offering hiện hành. Chỉ nhập khóa dịch vụ tại hệ thống quản trị tương ứng.
4. Kiểm tra nội dung, thông tin liên hệ và công bố trang `assets/skyward-info.html` trên website trước khi nộp. Dùng tham số `?lang=en` hoặc `?lang=vi` và mục `#privacy`, `#terms`, `#help`. Đối chiếu khai báo App Privacy, Data safety và quy trình xóa tài khoản với cấu hình thực tế.
5. Cài từ Internal testing hoặc TestFlight. Thử khởi động ngoại tuyến, từ chối và cho phép GPS, AR, xoay máy, chia sẻ ảnh, nâng cấp giữ dữ liệu và khôi phục sau cài lại. Dùng tài khoản thử của cửa hàng để kiểm tra mua, hoãn, hủy, gia hạn, hết hạn, hoàn tiền và thu hồi quyền. Đối chiếu RevenueCat trước khi bán.

## Build cục bộ

Dùng Node 24. Trong `mobile`, chạy `npm ci`, `npm test`, `npm run sync`. Android cần JDK 21, SDK 36 và Build Tools 35.0.0. Trong `mobile/android`, chạy `./gradlew :app:assembleDebug`. APK nằm tại `app/build/outputs/apk/debug/app-debug.apk`. Trên macOS, mở `mobile/ios/App/App.xcodeproj` bằng Xcode 26 trở lên. Chọn scheme App, iOS từ 16, dùng Swift Package Manager. Sau thay đổi web, chạy lại `npm run sync:android` hoặc `npm run sync:ios`.
