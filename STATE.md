# Goal
Skyward 1.0.0 • app.skywardx.mobile • Explorer miễn phí và Pro hằng năm qua RevenueCat. Nhánh feat/sky-013-mobile-release, gốc 9c6eaa6. Codex đang thực hiện.

## Checklist
- [x] Đóng gói Android và iOS trong mobile/android/app/build.gradle, mobile/ios/App/App.xcodeproj/project.pbxproj và mobile/package.json.
- [x] Hoàn thiện mua hàng, ảnh và quyền riêng tư trong mobile/app.mjs, mobile/paywall.html, mobile/build.mjs, index.html và assets/skyward-info.html.
- [ ] Tạo .github/workflows/mobile-release.yml, kiểm tra gói thử và ghi nhận bước ký còn thiếu.

## Verification
Chạy kiểm thử Worker, web, mobile, E2E, đồng bộ Capacitor và build hai nền tảng. Chưa có thông tin ký hay cấu hình RevenueCat trong GitHub Secrets cấp repo. Không đăng lên cửa hàng.
