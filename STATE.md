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
- [x] T6. Build preview: e2b46f7 → [build 4](https://github.com/Nicolastesla09/skywardX/actions/runs/50498479094) xanh (quality, android, ios). Tải về dist/Skyward-1.0.0/build-4/, sha256sum -c OK. Workflow đã trả về chỉ dispatch.
  - Skyward-1.0.0-debug.apk b1250173c2c8f648739fa34b72d1a197528d62a4781631aa230ecd1b13d8b602
  - Skyward-1.0.0-simulator.zip 5f49f8b4992ccfda1787644793c52cddb95a5af2a2732d7e447df8490885080f
- [x] T6b. 717d10f: header luôn ghi "Bản Đồ Sao & Tử Vi" ở mọi chế độ (chủ app chốt); ẩn khung quyền lợi Founder trống với Explorer (.founder-perks[hidden], lỗi có từ 1df10ca). [build 5](https://github.com/Nicolastesla09/skywardX/actions/runs/50501531515) xanh, tải về dist/Skyward-1.0.0/build-5/, sha256sum -c OK.
  - Skyward-1.0.0-debug.apk 9998d09ff84771288e98636821fe6632d27e4037e1fbcc472ba404e598367b35
  - Skyward-1.0.0-simulator.zip db84c9920d856a6ab0c5e326595be5be1b8d4380ef5bc058996cb390b19c4830
- [x] T7. Review Opus: không lỗi chặn. Chạy lại 309/309 unit, 13/13 mobile, lint, location, build-site, mobile build đều pass.

## Review
- Che sao là heuristic: mái nhà tối sát trời tối hoặc nhà trắng dưới trời mây có thể bị đoán sai. Chưa nối horizonRow (cảm biến). Chưa thử trên camera điện thoại thật, chỉ ảnh tổng hợp và video giả.
- Trial chia sẻ trên web lưu ở localStorage nên xoá dữ liệu sẽ reset. App native lấy mốc sớm hơn giữa local và RevenueCat firstSeen, chỉ khi store đã cấu hình. Bản preview ẩn mua hàng nên hết 7 ngày chỉ thấy màn Pro không mua được.
- Lời nhắn "từ $1.99/tháng" khi chặn chỉ hiện trên web; native mở màn Pro của cửa hàng (gói năm).
- Dừng tại: chờ chủ app cài APK thử trên máy thật, đặc biệt camera AR ban đêm. Tiếp theo: cấu hình ký + RevenueCat để build release (mobile/README.md).

## Verification
- node --test --test-concurrency=2 worker/test/*.test.mjs tests/*.test.mjs
- node tools/lint_stories.js; node tools/check_location_data.js; node tools/build-site.mjs
- cd mobile && npm ci && npm test && npm run build
- E2E Chromium tests/e2e/app.e2e.mjs: header giữa (≤2px), 👁 giữ nhãn, ⤢ fov=92 ở dome2d, AR occluder che nửa dưới sáng, trial hết hạn mở #pricing-modal.
- CI: run Skyward mobile xanh cho android + ios, shasum -c pass.
