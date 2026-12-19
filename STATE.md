# Goal
Skyward 1.0.0 • app.skywardx.mobile • Explorer miễn phí, Pro hằng năm qua RevenueCat. Nhánh feat/sky-013-mobile-release, gốc 9c6eaa6. Đã bàn giao bản thử, không giữ khóa ghi.

## Checklist
- [x] Đóng gói Android và iOS trong mobile/android/app/build.gradle, mobile/ios/App/App.xcodeproj/project.pbxproj và mobile/package.json.
- [x] Hoàn thiện mua hàng, ảnh và quyền riêng tư trong mobile/app.mjs, mobile/paywall.html, mobile/build.mjs, index.html và assets/skyward-info.html.
- [x] Tạo .github/workflows/mobile-release.yml, mobile/scripts/android.sh và mobile/scripts/ios.sh. Chỉ chạy thủ công, không phát hành tự động.
- [ ] Chủ ứng dụng đưa workflow vào main, cấu hình ký, sản phẩm và khóa SDK theo mobile/README.md. Xác nhận trang hỗ trợ và công bố trang quyền riêng tư, sau đó chạy Skyward mobile → release → both.

## Verification
- PASS b6cf68cd67565e1f05c6d7e4f09a7795b8a2f3f5, [build 3](https://github.com/Nicolastesla09/skywardX/actions/runs/50471782028). 290/290 web và Worker, 12/12 mobile, lint nội dung, dữ liệu địa điểm, build site, đồng bộ Capacitor. Cảnh báo D8 từ thư viện Amazon trong lần build Android thử.
- E2E Chromium lần đầu 43/46. SKY-055 đạt khi chạy riêng. SKY-066 và SKY-084 đạt sau khi sửa ở b6cf68c. Chưa chạy lại toàn bộ E2E sau sửa. Ảnh trước/sau ở dist/before.png và dist/after.png, kiểm tra hộp thoại Pro và trang quyền riêng tư không gặp lỗi console hay tải tài nguyên trong bản thử cục bộ.
- PASS đối chiếu SHA-256, phiên bản, nội dung và mã commit tại dist/Skyward-1.0.0/build-3/. Android debug dùng app.skywardx.mobile.debug. iOS Simulator cần macOS, iOS 16 trở lên.
- NOT RUN ký AAB, IPA, dSYM, thiết bị thật, Internal testing, TestFlight và mua thử. Chưa có khóa ký hay cấu hình RevenueCat cấp repo. /feedback.html trả HTTP 200, /assets/skyward-info.html trả HTTP 404 trên website hiện tại. Chưa triển khai hoặc đăng ứng dụng.
