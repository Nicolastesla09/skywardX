# Goal
Skyward 1.0.0 • nhánh feat/sky-013-mobile-release (gốc 482813f). Plan: Opus 5.5 high, code: Sonnet 5.5 high (chủ app cho phép).
1. Camera AR chỉ vẽ sao ở vùng trời thật, nhà/cây/cột điện che sao (cả camera trước và sau).
2. Tiêu đề header "SKYWARD / Bản Đồ Sao & Tử Vi" nằm chính giữa.
3. 👁 chỉ ẩn thanh công cụ, bầu trời giữ đầy đủ nhãn/chòm sao. ⤢ = 👁 + vừa khung.
4. Chia sẻ/Lưu ảnh 📸 miễn phí 7 ngày đầu, sau đó cần Pro.
5. Build preview Android APK + iOS Simulator trên GitHub Actions.
Trước đó (build 3, b6cf68c): đã đóng gói Android/iOS; còn chờ chủ app cấu hình ký, RevenueCat, trang quyền riêng tư (xem mobile/README.md).

## Checklist
- [x] T1. Header giữa: index.html (header ~dòng 683) đổi sang grid 1fr_auto_1fr. (xong: grid #brand-row 1fr auto 1fr bằng CSS trong index.html)
- [x] T2. 👁 chỉ ẩn chrome: index.html setImmersive, xoá IMM_FLAGS/immApplyFlags/immRestoreFlags, bỏ guard state.immersive trong code vẽ canvas; cập nhật immToast VI/EN và test liên quan. (xong: bỏ IMM_FLAGS/immApply/immRestore + guard canvas; giữ guard DOM; engine WebGL không còn nhận immersive)
- [x] T3. ⤢ (#btn-zoom-fit) = skyZoomFit() + setImmersive toggle; đổi title/aria-label VI/EN. (xong)
- [x] T4. Che sao: app/core/sky-mask.js (mới), tests/sky-mask.test.mjs, index.html (#ar-occluder, vòng lặp mask, nút 🏠 trên #ar-bar, snapGrab), sw.js. (xong; e2e header/👁/⤢/AR occluder chạy xanh bằng Playwright)
- [x] T5. Trial chia sẻ: app/core/share-trial.js (mới), tests/share-trial.test.mjs, assets/license-client.js (cap share_unlimited), tests/entitlements.test.mjs, index.html (snap sheet + pricing-modal), mobile/app.mjs, mobile/subscription.mjs, sw.js. (xong; web pricing text nằm ở assets/account.js, mobile dùng mobile/app.mjs; e2e 49/49 xanh)
- [ ] T6. Build preview: .github/workflows/mobile-release.yml thêm push trigger gate "[mobile-preview]", push, tải artifact vào dist/Skyward-1.0.0/build-<n>/, rồi trả workflow về chỉ dispatch.
- [ ] T7. Review Opus + chốt STATE.md.

## Verification
- node --test --test-concurrency=2 worker/test/*.test.mjs tests/*.test.mjs
- node tools/lint_stories.js; node tools/check_location_data.js; node tools/build-site.mjs
- cd mobile && npm ci && npm test && npm run build
- E2E Chromium tests/e2e/app.e2e.mjs: header giữa (≤2px), 👁 giữ nhãn, ⤢ fov=92 ở dome2d, AR occluder che nửa dưới sáng, trial hết hạn mở #pricing-modal.
- CI: run Skyward mobile xanh cho android + ios, shasum -c pass.
