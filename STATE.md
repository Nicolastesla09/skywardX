# Goal
SKY-112: bản đồ Vũ trụ trên PC phải gọn, đẹp và tự giải thích được. Chủ app chụp màn hình chê: "sao trên PC nhìn tệ thế" (Hệ Mặt Trời, Sao Hỏa) và "rối tinh rối mù" (Láng giềng Mặt Trời).
Nhánh `feat/sky-112-pc-layout`, xếp trên SKY-111 (PR #99). Plan và review: Opus 5.6 high. Code: Sonnet 5.6 medium (chủ app chỉ định).
"PC" = `#sky-stage.sk-wide` (cảnh rộng ≥ 900 px). **Điện thoại (< 900 px) giữ nguyên bố cục**, chỉ nhận phần sửa nội dung ở T2 đến T5.

## Checklist
- [x] **T1. Bố cục PC** (`index.html`: CSS dòng ~339-352, `layoutStageChrome` ~9683, `makeSheet` ~19009, `sysStripSync` ~18394)
  - `#sys-strip`: luôn sát đáy cảnh (`bottom: 12px`), không chạy theo `--sk-h`, canh giữa phần trống bên trái bảng. Nút cao 36 px. Đủ chỗ thì một hàng, thiếu chỗ thì cuộn ngang và mờ dần ở mép.
  - Bảng không phải modal (`#system-controls`, `#orbit-controls`, `#cockpit-controls`): thành thẻ nổi bo đủ 4 góc, cách đáy 12 px, **không bao giờ bị đáy cảnh cắt**. Trên PC dùng chiều cao thật (peek = chỉ phần đầu, mid/full = cao tự nhiên) thay cho `translate` xuống dưới mép. Không kéo bằng chuột, bấm đầu bảng để mở/thu.
  - `#sys-card`: nằm ngay trên bảng, cùng cột, không chừa chỗ cho dải nút.
  - Cột nút phải: mọi nút rộng bằng nhau, chữ canh trái. Cụm 📸 + − ⤢ ↺ cố định sát đáy phải, không nhảy khi mở bảng hay thẻ. Cảnh cao ≥ 750 px phải thấy đủ nút khi mở Công cụ.
  - Thanh tìm kiếm + Hỏi đáp: canh giữa, rộng tối đa 760 px từ 1024 px.
- [x] **T2. Nhìn gần một thiên thể cho sạch** (`index.html` ~17755, `assets/sky-webgl.js` ~4860): khi thiên thể đang theo có bán kính vẽ ≥ 24 px thì ẩn mọi vạch chiếu dọc, ẩn nhãn vùng (vành đai Kuiper, nhật quyển…) và làm mờ còn ~25 % quỹ đạo cùng vệt sáng. Ra toàn cảnh thì hiện lại. Lựa chọn đã lưu của người dùng giữ nguyên.
  - Xong: bán kính vẽ ≥ 24 px thì ẩn vạch chiếu, nhãn vùng, số AU; quỹ đạo và vệt còn 25 % (uniform uDim). Lựa chọn đã lưu không đổi.
- [x] **T3. Nền Ngân Hà hết rỗ hạt** (`assets/sky-webgl.js`, `SKY_FRAG`, `initSystemScene`): thêm uniform lệch mip (mặc định 0, chỉ bản đồ Vũ trụ dùng ~2.5) để nền mịn như mây, sao vẫn là các điểm vẽ riêng. Các chế độ khác không đổi pixel.
  - Xong: thay vì lệch mip (ảnh trời không có mipmap và đang bị phóng to, nên lệch mip không làm mịn được), bản đồ Vũ trụ dùng một bản sao nhỏ 512×256 đã làm mịn của ảnh. Không đổi shader, các chế độ khác giữ nguyên.
- [x] **T4. Láng giềng Mặt Trời dễ hiểu** (`assets/sky-webgl.js` ~4300, `index.html` `uniEpoch*` ~16437, `hud-time-mini` ~21330)
  - Vạch dọc chỉ vẽ cho sao đang chọn, bỏ rừng vạch.
  - Vòng khoảng cách luôn có nhãn "5 / 10 / 15 / 20 năm ánh sáng".
  - Thời gian không mâu thuẫn: ở cấp này thanh trạng thái hiện "Hiện tại" hoặc "Năm 63.026 (+61.000 năm)", không hiện ngày giờ của Hệ Mặt Trời. Rời cấp này thì về hiện tại và dừng chạy.
  - Ẩn các nút công cụ không có tác dụng ở cấp đang xem.
  - Mỗi cấp bản đồ (7 cấp) có một câu giải thích ngắn VI/EN dưới thanh trạng thái, tắt được bằng ✕ và nhớ theo cấp. Chữ nằm trong module mới `app/ui/level-guide.js`.
  - Xong: vạch cao chỉ cho sao đang chọn; vòng có nhãn đủ chữ; thanh trạng thái hiện năm của các sao và về hiện tại khi rời cấp; nút không tác dụng bị ẩn (số trên "Công cụ (n)" đếm nút còn lại); chú thích 7 cấp trong app/ui/level-guide.js (điện thoại: nhường chỗ khi thẻ mở). Sửa kèm: hạn mức nhãn sao không còn bị khung giao diện chiếm hết trên điện thoại; lời mời nghe hướng dẫn không còn đè thanh tab trên PC.
- [x] **T5. Cấp Ngân Hà, Nhóm Địa phương, Laniakea, Vũ trụ** (`assets/sky-webgl.js` `uniPlaneDisc`, CMB)
  - Mảng xám che nửa màn Ngân Hà là đĩa `satPlane` 300.000 năm ánh sáng: bỏ phần tô, chỉ vẽ viền mảnh. Các đĩa mặt phẳng khác cũng chỉ còn viền.
  - Vỏ CMB: tròn trơn (tăng số đoạn), sáng ở rìa, ở giữa gần trong suốt để thấy thiên hà.
  - Xong: các đĩa mặt phẳng chỉ còn viền; ranh giới Laniakea và vỏ CMB dùng chung một vật liệu chỉ sáng ở rìa, CMB tăng số đoạn lên 128×80.
- [x] **T6. Test, ảnh, sổ**: unit cho `level-guide.js`, E2E ở 1920×934, 1366×768 và 412×900 (không đè, không cắt), `docs/PROGRESS.md`, `docs/HANDOFF.md`, tăng `CACHE_NAME` và thêm module mới vào `sw.js`.
  - Xong: tests/level-guide.test.mjs (4) và một E2E SKY-112 ở 1920×934, 1366×768, 412×900; PROGRESS, HANDOFF, CACHE_NAME sky112-1. Unit 326: 323 đạt, 3 lỗi đường dẫn có sẵn. E2E chạm vào bản đồ, bảng, cột nút: đều đạt khi chạy tuần tự (chạy 3 nhóm song song thì 5 ca bị quá giờ, chạy lại từng ca đều đạt). Chưa đẩy lên. Dừng ở đây, còn T7.
- [x] **T7. Review Opus**: tự chụp lại đủ các màn, so trước/sau. Sửa thêm: vòng mặt phẳng vệ tinh ở cấp Ngân Hà (thành một vạch dọc giữa màn) chỉ hiện khi chọn nhãn của nó; tiêu đề bảng trên PC xuống 2 dòng thay vì bị cụt.

## Verification
- `node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs`. Trên Windows có đúng 3 lỗi có sẵn (đường dẫn có dấu cách: terminology ×2, deploy-cloudflare ×1).
- `node tools/lint_stories.js`, `node tools/check_location_data.js`, `node tools/build-site.mjs`, `cd mobile && npm test && node build.mjs`.
- Ở 1920×934 và 1366×768, mọi cấp, bảng ở peek và mở: các khối dải nút / bảng / thẻ / cột nút / cụm zoom không giao nhau và nằm trọn trong `#sky-stage`.
- Ảnh trước khi sửa: scratchpad `pc0/`.
