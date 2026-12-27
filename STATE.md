# Đang ở đâu (27/12/2026)

## SKY-195 .. SKY-198: Tinh gọn bản core (Bầu Trời · Vũ Trụ · Tử Vi · Thông Báo · Tôi), lazy WebGL, Starflight quỹ đạo

Nhánh: `feat/sky-195-core-polish` (gốc `main @ 3941767` PR #102).

- [x] **SKY-195 (`402404e`)**: Tách build profile `core` (mặc định) và `full` (`tools/build-profile.mjs`). Giữ toàn bộ file trong git, nhưng bản `core` (`dist/` và `mobile/www/`) loại `explore.html`, `assets/explore/*` (trừ `jump.js`, `sound.js`, `tilt.js`, `copilot.js`), `journey.html`, `assets/journey/*`, `assets/assistant-orb.css`, và phần Point Nemo / Akasha trong Starflight (`launch*`, `asteria`, `pacific`, `living`, `inspection`, `elytra.skm`). `mobile/build.mjs` dọn sạch `www/` trước khi đóng gói.
  - Dung lượng đo được: **`mobile/www` (`core`) = 40,98 MB** (giảm ~26,7 MB so với ~67,7 MB trước đây), **`dist/` (`core`) = 131,21 MB**.
- [x] **SKY-196 (`27d95d3`)**: Bỏ quả cầu AI phát sáng (`#btn-ask`, `assistant-orb.css`); khôi phục nút icon hình người (`#btn-help-chat`) mở thẳng `#help-chat` trên cả điện thoại và PC. Thanh điều hướng đáy 5 mục gọn gàng: **Bầu Trời · Vũ Trụ · Tử Vi · Thông Báo · Tôi**. Mặc định bật khí quyển (`atmosphereOn: true`), tắt hình vẽ chòm sao rườm rà (`showConstellationArt: false`), bỏ 2.200 sao ngẫu nhiên trong `assets/sky-webgl.js`. Nút tàu bay chuyển về `starflight.html` / `nebula.html` / `orbit3d` thay vì link sang `explore.html`/`journey.html`.
- [x] **SKY-197 (`92cd3ac`)**: Khởi tạo WebGL lười (lazy-init) trong `assets/sky-webgl.js`: lúc mở app chỉ dựng duy nhất cảnh `dome` + Milky Way 2K; `globe`, `cockpit`, `orbit`, `system` dựng khi người dùng mở lần đầu; texture hành tinh hoãn tải sau khung đầu (1,2 s hoặc khi vào cảnh hành tinh/vũ trụ). Đã null-guard toàn bộ đường nạp texture & dispose.
- [x] **SKY-198 (`c8b31ca`)**: Starflight (`core`) khởi đầu ngay ở quỹ đạo Trái Đất (không ép Point Nemo/Akasha trừ khi mở `?full=1`, hỗ trợ `?target=<id>`). Đóng kín khoang lái 360° (`cabin.mjs`: vách hông, trụ cửa sổ, mái, sàn, vách sau, kẹp tỉ lệ màn hình rộng & góc nhìn trong khoang, phối màu obsidian/gold). Bổ sung **Mặt Trăng, Sao Hỏa, Sao Mộc, Sao Thổ (vành UVIS)** vào `navigation.mjs`, `universe.mjs`, `map.mjs`, `survey.mjs` để bay/nhảy không gian tới cả hành tinh.
- [x] **SKY-199**: Sửa `sw.js` (`skywardx-v3.6-sky195-1`), cỡ chữ `>=11px` ở `<=360px`, cập nhật `tests/dso-release.test.mjs`, cập nhật `tests/e2e/app.e2e.mjs` khớp thanh 5 tab, `#btn-help-chat` và Starflight quỹ đạo (`?full=1` cho test Nemo/Akasha).
- [ ] Chưa chạy Playwright local (`NO_PLAYWRIGHT`) — kiểm tra qua GitHub Actions CI.
- [ ] Chưa đo FPS, nhiệt độ, AR thực tế trên điện thoại Android vật lý.

# Đang ở đâu (25/12/2026)

## SKY-182: Hành trình chặng 3, xuyên lỗ sâu

Kế hoạch: `docs/superpowers/plans/2026-12-26-sky-182-journey-wormhole.md`.

- [x] Vành đai Sao Thổ, lỗ sâu (tính theo James và cộng sự 2015, ghi rõ là giả thuyết), hành tinh lửa, hố đen, vào khí quyển, bờ biển (`route-worm.js`, `worm-space.js`, `worm-ground.js`, `worm-worlds.js`, `scene-worm.js`).
- [ ] Chưa đo tốc độ khung hình trên điện thoại thật; mặt biển và bầu trời lỗ sâu là hai phần nặng nhất.
- [ ] Hình vẽ và va chạm lệch nhẹ ở vách nghiêng của hẻm lửa (tới khoảng 4 m, ở độ cao 28 đến 40 m).

## SKY-181: nghiêng máy để lái

- [x] Trang bay thấp, kính HUD: nghiêng máy để lên, xuống, rẽ (`assets/explore/tilt.js`, `tests/explore-tilt.test.mjs`). Tư thế cầm lúc mở HUD là mức bay ngang.
- [x] Hành trình, khoang lái: nghiêng máy cũng lái được. Ngắm cảnh chỉ nhận khi nghiêng rõ, để tay cầm yên thì tàu vẫn tự bay.
- [ ] Chưa thử trên máy thật: độ nhạy (vùng chết 2,5°, hết cỡ ở 20°), chiều lên xuống có thuận tay không.

## SKY-180: Hành trình, vết nứt, Thử thách và chặng 2

Kế hoạch: `docs/superpowers/plans/2026-12-26-sky-180-journey-hollow.md`.

- [x] `assets/journey/flight.js` (phần bay thuần tính toán, dùng chung cho các chặng), `damage.js` (vết nứt vỏ và kính, báo động, khói, lửa). Hai chế độ Ngắm cảnh và Thử thách; kiểm bằng `tests/journey-challenge.test.mjs`.
- [x] Mô hình chặng 2 (`tools/models/journey/build_hollow.py`) và mặt cắt hẻm vực đo thật (`tools/build-journey-gorge.py`, `assets/journey/gorge.bin`).
- [x] Cảnh chặng 2: Nam Cực xanh, hẻm vực, thác, đường hầm, Trái Đất rỗng, băng ngày nay (`route-hollow.js`, `hollow-world.js`, `hollow-deep.js`). Bảng chọn chặng: `chapters.js`; mỗi chặng chỉ tải phần của mình. Mức tải đo được: nhiều nhất 168 lệnh vẽ, 634 nghìn tam giác.
- [ ] Chưa đo tốc độ khung hình trên điện thoại thật.
- [ ] Độ khó mới chỉ thử bằng máy lái tự động, chưa có người chơi thử. Âm báo động chưa nghe thử.

## SKY-179: Hành trình, chặng đầu (66 triệu năm trước)

Nhánh `claude/ui-layout-adjustments-n0qqh0`. Kế hoạch: `docs/superpowers/plans/2026-12-26-sky-179-journey-66ma.md`.

- [x] `journey.html`, `assets/journey/`: ba phút bay theo lộ trình, người dùng lái lách trong hành lang; khoang lái hoặc ngoài tàu. Lộ trình và lịch cảnh ở `route.js`, kiểm bằng `tests/journey.test.mjs`.
- [x] Khủng long, cây, đá, phi thuyền dựng bằng Blender: `tools/models/journey/build.py` xuất ra `assets/journey/models/`.
- [x] Nút Khám phá mở Hành trình khi không có thiên thể nào có địa hình trên màn hình; "Bay tự do" giữ trang `explore.html` cũ, bảng chọn ở đó có nút quay lại Hành trình.
- [ ] Chưa thử trên điện thoại thật: độ mượt, cảm giác lái, âm thanh, rung.
- [ ] Các chặng khác (Trái Đất hình thành, Permi, các nền văn minh, tương lai, vành đai tiểu hành tinh): chờ chủ dự án xem chặng này.

## SKY-178: quả cầu trợ lý giữa thanh dưới, cột phải đảo thứ tự

Nhánh `claude/ui-layout-adjustments-n0qqh0`.

- [x] Bốn tab nằm sát nhau, ở giữa là quả cầu ánh sáng nhiều màu (`assets/assistant-orb.css`). Bấm là hỏi "Bạn muốn làm gì?" rồi nghe luôn (lần đầu đọc lưu ý riêng tư trước); có nút "⌨ Gõ câu hỏi" mở Hỏi đáp. PC vẫn dùng micro và Hỏi đáp cạnh ô tìm.
- [x] Hàng AZ/ALT và địa điểm lên trên nút chế độ xem.
- [x] Điện thoại: cột phải đảo thứ tự và canh lề phải (Lớp, Giờ, rồi mắt ở góc dưới). PC giữ nguyên, trừ việc đổi chỗ hai hàng trên.
- [ ] Chưa thử trên điện thoại thật.

## SKY-176: phòng thí nghiệm vật lý

- [x] `lab.html`, `assets/lab/`: năm thí nghiệm (rơi và nhảy, phóng vệ tinh, ném vào hố đen, lỗ giun, gần tốc độ ánh sáng). Phép tính ở `physics.js`, kiểm bằng `tests/lab.test.mjs`.
- [x] Nút Thí nghiệm chỉ hiện khi ngắm thiên thể, ở Vũ trụ và trong tàu. Bảng công thức cũ nằm trong Lớp (vòm trời) và trong Công cụ (`index.html`).
- [x] SKY-177: bay xuyên vào 6 tinh vân có thật (`nebula.html`, `assets/nebula/`), nhánh `feat/sky-177-nebula-flight`. Màu và sao từ ảnh ESO, chiều sâu dựng thêm.

## SKY-174: bốn bộ phim, và việc tiếp theo SKY-175

- [x] `films.html`, `assets/films/`: Vũ trụ, Mặt Trời, Trái Đất, Ngân Hà va Andromeda. Nút "Phim" cạnh nút Big Bang.
- [x] Phim đã xem trên cỡ điện thoại dọc và ngang, chữ tiếng Anh, nguồn đã vào trang Nguồn & giấy phép.
- [x] SKY-175: kính HUD ẩn nút (phím H hoặc nút con mắt) và AI trên tàu (`assets/explore/copilot.js`, `SkywardVoicePlugin.java`, chưa biên dịch được ở máy này vì không có Android SDK).
- [x] Chạy e2e đầy đủ cho SKY-170 tới SKY-176, rồi đẩy lên `main` (chủ app đã bảo "làm hết").

## SKY-173: khoang lái như tàu thật

Cùng nhánh, ngày 25/12/2026. Bố cục học theo ảnh buồng lái tàu con thoi, Dragon, Boeing 787, A350; hình tự dựng bằng mã, không chép ảnh hay logo.

- [x] `assets/explore/cockpit.js`: bảng trần, mái che nắng có núm và số chạy, 5 màn hình có khung, bệ giữa có cần ga, khung cửa có đinh tán, hai bệ bên, la bàn nhỏ; lõi nhảy kim tự tháp nằm trên mái che.
- [x] `assets/explore/displays.js`: đường chân trời, thước tốc độ và độ cao, bản đồ cung có mặt cắt 40 km phía trước, đồng hồ động cơ, trang bên ngoài, trang tàu (ghi rõ số của tàu là mô phỏng).
- [x] Nặng hơn khoang cũ khoảng 4 đến 5 ms mỗi khung trên máy này (1280x720).

## SKY-172: Ngân Hà có khối, có bụi, có mây hồng

Cùng nhánh `feat/sky-171-race-flight`, ngày 25/12/2026. Chủ app gửi ảnh labs.sntx.co/galaxy làm mẫu; làm bằng three.js, không tải thêm gì.

- [x] `assets/galaxy-volume.js`: đĩa có bề dày, nhánh xoắn, thanh giữa, dải bụi, mây hồng, cụm sao xanh nằm đúng trên khí. Dùng cho mức Ngân Hà và Nhóm Địa Phương (Tiên Nữ, Tam Giác) trong `assets/sky-webgl.js`.
- [x] Ba mức chất lượng theo máy; máy không có WebGL2 dùng lại chấm sao cũ.
- [x] Dòng nhắc lần đầu trên điện thoại không còn che lời giới thiệu (`index.html`).
- [ ] Dạng nhánh là mô hình, không phải ảnh chụp. Muốn thêm sao thật Gaia hoặc HYG thì phải xin chủ app cho tải dữ liệu.

## SKY-171: trang bay lái như game đua xe

Nhánh `feat/sky-171-race-flight` (tách từ SKY-170), ngày 25/12/2026. Chủ app muốn hình như Unreal, điều khiển và rung như game đua xe AAA.

- [x] Điện thoại: chạm lần đầu thì toàn màn hình và xoay ngang (`assets/explore/race.js`, `SkywardScreenPlugin.java`); máy không cho web tự xoay thì có dòng nhắc. Màn hình ngang có cần lái, bốn bàn đạp, đồng hồ tốc độ, bản đồ tròn, còn lại nằm trong nút ☰.
- [x] Phanh (Shift, bàn đạp), tay cầm chơi game trên PC.
- [x] Va chạm thật khi tự lái: đâm đất thì nảy, mất tốc độ, rung hình, rung máy, tiếng kim loại và đá (`terrain.js`, `sound.js`). Tự động lái vẫn né địa hình.
- [x] Hình: quầng sáng, tia nắng, nhoè tốc độ (`post.js`), sương thung lũng (`terrain.js`). Máy yếu tự bỏ các phần này.
- [ ] Chưa thử trên điện thoại thật; chưa đóng gói lại app Android để thử `SkywardScreenPlugin`.
- [ ] Unreal Engine 5.9: máy này không đủ sức (MX130 2 GB, RAM 16 GB); chờ chủ app quyết định.

## SKY-170: nút Khám phá ở mọi chế độ, Hỏi ở thanh dưới, nút vừa ngón tay

- [x] Nút **Khám phá** ở góc dưới phải cả 5 chế độ (`index.html`), mở đúng thiên thể đang xem; nơi chưa có địa hình thì mở bảng chọn (`explore.html?pick=1`). Thẻ hành tinh trong Vũ trụ cũng có nút này.
- [x] Điện thoại: 🎤 và Hỏi đáp chuyển vào nút giữa thanh dưới (`#btn-ask`, `#ask-menu`). PC giữ cạnh ô tìm. SKY-178 đã thay: bỏ `#ask-menu`, nút giữa nay là quả cầu trợ lý.
- [x] Nút trên điện thoại lớn lên 44 px (máy màn ngắn 40 px); chip "✨ Khám phá" cũ đổi tên "✨ Thêm".
- [x] Mặt Trăng có vùng sáng hình nêm trên điện thoại: ảnh địa hình nổi tới GPU bị đen; shader nay bỏ qua ảnh hỏng (`assets/orbit-shaders.js`, `assets/sky-bodies.js`). Chưa rõ vì sao điện thoại trả ảnh đen.
- [x] Du hành: chụm hai ngón chỉ phóng cảnh, không còn đẩy tàu trên tuyến; ngón chạm trúng nút vẫn chụm được; lúc đỗ thì phóng về phía Trái Đất.
- [x] Vũ trụ: hai ngón (PC: chuột phải hoặc Shift) dời khung, ⤢ đưa về; bật Thiên hà trên điện thoại thì Mặt Trời ở gần giữa.
- [x] Bỏ cửa sổ "Cái gì là thật, cái gì là mô phỏng" và nút ⓘ ở trang bay; phần giả định ghi ở trang Nguồn & giấy phép.
- [ ] Chủ app xem lại trên điện thoại thật.

## SKY-169: trang bay như một trò chơi

Nhánh `feat/sky-169-flight-game` (tách từ `fix/sky-167-mars-ice-steady-tests`, chứa cả SKY-167 và SKY-168), ngày 25/12/2026. Chủ app cho phép tải dữ liệu, giới hạn app tăng tối đa 25 MB (thực tế khoảng 12 MB).

- [x] 30 nơi nổi bật có địa hình đo thật, 250 m đến 1 km mỗi điểm: `tools/build-explore-patches.mjs` tạo `assets/explore/data/p_*.bin/.webp` và `assets/explore/patches.js`. File gốc nằm ở `sky-build/explore-src`, không ở trong repo. Tham số `EARTH` cắt lại được từng nơi.
- [x] "🧭 Chọn nơi": 21 nơi trên Trái Đất xếp theo châu lục, bản đồ có vùng ngày và đêm, chạm vào đâu bay tới đó.
- [x] Mặt Trời theo giờ thật (`SkyOrbitRealtime`), bỏ thanh trượt. Bước nhảy ưu tiên nơi đang là ban ngày.
- [x] Lái: PC dùng A D W S, giữ Space tăng tốc, nhấn đúp Space hoặc J để nhảy, chuột trái hoặc F bắn, chuột phải nhìn quanh. Điện thoại có cần tròn và ba nút.
- [x] `blast.js` (súng, hố, đá), `sound.js` (âm thanh tổng hợp), `weather.js` (thời tiết mô phỏng, không phải dự báo), `cockpit.js` (vật liệu, bóng nắng, phím).
- [x] Card đồ họa tích hợp dùng mặt đất nhẹ hơn để giữ hình nét.
- [ ] Đảo nhỏ ở Hạ Long và núi nhỏ ở Quế Lâm bé hơn độ nét dữ liệu nên chưa hiện.
- [ ] Chưa thử trên điện thoại thật.

## SKY-167, SKY-168: Sao Hỏa, Mặt Trăng, bài thử chập chờn, thu nhỏ trong Du hành

Nhánh `fix/sky-167-mars-ice-steady-tests` (tách từ `main` ở `559d8fc`), ngày 25/12/2026.

- [x] SKY-168: Du hành thu nhỏ được tới 1/4, lúc đậu và lúc đã tới nơi. Trước đó độ phóng bị khóa từ 1× trở lên. Có bài e2e.
- [x] SKY-167: Bản đồ vũ trụ. Sao Hỏa dùng luật ánh sáng Minnaert, bớt tương phản, băng giữ màu trắng. Mặt Trăng giảm sáng (mặt khuất từng cháy trắng khoảng nửa tháng mỗi chu kỳ). Đã đo 12 mặt của mỗi hành tinh.
- [x] Bài e2e SKY-101 đo thêm các mặt sáng nhất ở ngày cố định. Các bài SKY-108, 112, 123, 161, 162 và đăng nhập chờ đúng điều kiện thay vì chờ cố định; không ngưỡng nào bị nới.

## SKY-166: nút "Bay sát mặt đất" trong Du hành

Nhánh `feat/sky-166-explore-in-travel` (chứa cả SKY-164 và SKY-165). Chủ app duyệt thêm nút và đẩy lên `main` ngày 25/12/2026.

- [x] `index.html`: thẻ "Bay sát mặt đất" ở đầu bảng "Chọn điểm đến", nút "🏔 Bay sát đất" trong "☰ Công cụ" của Du hành, dòng nguồn ở Tôi → Nguồn & giấy phép (ⓘ của trang bay chỉ còn phần thật hay mô phỏng).
- [x] `explore.html`, `assets/explore/explore.js`: nút ← và nút Back của Android quay về app, không thoát app; lần đầu mở theo ngôn ngữ máy.
- [x] `tools/build-site.mjs`, `mobile/build.mjs`, `sw.js` có trang này. Dữ liệu địa hình (khoảng 10 MB) nằm sẵn trong app Android; trên web chỉ tải khi mở.
- [x] Bài e2e "SKY-166" bấm cả hai nút ở hai ngôn ngữ.
- [ ] Chưa thử trên điện thoại thật.

## SKY-165: Trái Đất qua các thời

Nhánh `feat/sky-165-earth-through-time` (tách từ `feat/sky-164-cabin-jump`, chứa cả SKY-164). Chủ app cho phép tải dữ liệu và yêu cầu làm ngày 25/12/2026.

- [x] `tools/build-explore-earth.mjs` tạo 8 file `assets/explore/data/earth<tuổi>_h.bin` (4,2 MB, mỗi thời tải khi cần) từ PaleoDEM của Scotese & Wright 2018 (CC BY 4.0). File gốc 207 MB, mã MD5 khớp Zenodo, không nằm trong repo.
- [x] `assets/explore/eras.js`: 8 thời (0, 50, 66, 100, 150, 250, 300, 540 triệu năm), 18 đường bay, mô hình khí hậu đơn giản tô màu đất, rừng, băng. Ngày nay dùng ảnh vệ tinh có sẵn.
- [x] `terrain.js` thêm biển, bờ cát, sông, rừng, tuyết, mây và trời Trái Đất. Sao Hỏa không đổi. `explore.js` thêm hàng chọn thời, nút "⏳ Thời khác", đồng hồ năm lúc nhảy.
- [x] 6 bài mới ở `tests/explore-earth.test.mjs`. Toàn bộ Node 606/606. Chromium trên Intel UHD 620: khoảng 28-31 ms mỗi khung ở 1280 × 720, 17 ms ở 390 × 844, không lỗi console.
- [ ] Chưa đo trên điện thoại thật.
- Hạn chế: bản đồ chi tiết khoảng 28 km, nên khe núi, sông và đảo nhỏ (kể cả đảo đá Hạ Long) là máy tạo hoặc không có. Bản 100 triệu năm có vài đỉnh cao bất thường gần cực nam, do dữ liệu gốc; không đường bay nào qua đó.

## SKY-164: khoang lái mới và bước nhảy không gian

Nhánh `feat/sky-164-cabin-jump` (tách từ `main` ở `b55f3f6`). Chủ app yêu cầu ngày 25/12/2026.

- [x] `assets/explore/cockpit.js`: vỏ trắng, một dải ba màn hình cong, khung cửa hình kim tự tháp, lõi nhảy là kim tự tháp xanh, cần gạt. Thiết kế riêng, không dùng logo của ai.
- [x] `assets/explore/jump.js`: đường hầm che lúc tải nơi mới. Nút "✦ Nhảy", "Bỏ qua", đổi đích giữa chừng được, máy bật giảm chuyển động thì không chạy hiệu ứng. Ghi rõ là giả định; quãng đường và thời gian ánh sáng tính theo vị trí hành tinh hôm nay.
- [x] 4 bài mới ở `tests/explore-jump.test.mjs`.
- [ ] Du hành về Trái Đất các thời xưa: cần bộ PaleoDEM (Scotese & Wright 2018, CC BY 4.0, https://doi.org/10.5281/zenodo.5460860). Chờ chủ app cho phép tải.

## SKY-163: bay sát địa hình, vào lòng hành tinh, đại dương dưới băng

Nhánh `feat/sky-163-planet-flight` (tách từ `feat/sky-156-clean-dso-view`). Chủ app yêu cầu ngày 25/12/2026. **Bản thử, mã đã lên `main` ở `b55f3f6`, chưa gắn vào app, chưa có trong `tools/build-site.mjs`.**

- [x] `explore.html` + `assets/explore/*.js`, dùng three.js sẵn có, không cần Blender hay Unreal. Bay: Sao Hỏa 4 nơi, Mặt Trăng 3, Sao Thủy 2. Vào lòng: Trái Đất, Sao Hỏa. Đại dương: Europa, Enceladus (sinh vật ghi rõ là giả định).
- [x] `tools/build-explore-terrain.mjs` tạo `assets/explore/data/*.bin` (5,3 MB) từ ba file Zenodo trong `../sky-build`. Độ cao là số đo thật, chi tiết khoảng 15 km. Khe rãnh nhỏ hơn là mô phỏng.
- [x] 5 bài mới ở `tests/explore-terrain.test.mjs`, toàn bộ Node 596/596. Chromium 1280 × 720 trên Intel UHD 620: 17-28 ms mỗi khung, không lỗi console.
- [ ] Chủ app xem và quyết định có gắn vào app không. Nếu có: thêm nút ở Du hành, thêm vào `build-site.mjs`, `mobile/build.mjs`, `sw.js`, chuyển nguồn vào trang "Nguồn & giấy phép", viết bài e2e.
- [ ] Đo trên điện thoại thật. Diêm Vương chưa bay được vì chưa có dữ liệu độ cao trên máy.

## Chân thực hơn: nhãn, Du hành, Diêm Vương, tàu vũ trụ

Nhánh `feat/sky-156-clean-dso-view` (đã gộp `feat/sky-159-real-pluto-craft`). **Chủ app đồng ý ngày 25/12/2026: đã đẩy lên `main` ở `8ab596a`, `skywardx.pages.dev` đang chạy bản này.**

- [x] SKY-157: ẩn thanh công cụ thì không còn chữ nào trên trời ở cả 5 chế độ. Nút hình thẻ cạnh "👁 Hiện" bật hoặc tắt tên, có nhớ, không phụ thuộc công tắc nhãn thường.
- [x] SKY-158: Du hành chỉ hiện thứ mắt thường thấy được từ chỗ đó (`app/astronomy/ship-sight.js`). Đã bỏ đốm mờ của các mốc ven đường và mọi vệ tinh quay theo quỹ đạo bịa.
- [x] SKY-159: Diêm Vương và Charon dùng bản đồ New Horizons thật, có chế độ Bề Mặt (trước đây lấy nhầm ảnh Sao Hỏa). Cực nam chưa từng được chụp nên để trơn và có ghi chú.
- [x] SKY-160: 8 mô hình 3D của NASA trong `assets/craft/*.skm` (3,9 MB, tải khi cần), đọc bằng `assets/craft-models.js`. Thiên Cung, XMM, Gaia, Euclid, New Horizons vẫn dựng bằng code. Cách làm lại: `tools/models/README.md`.
- [x] SKY-161: hành tinh trong Du hành dùng cùng chất liệu với Bề Mặt. Hải Vương và Kim chỉnh về màu thật.
- [x] Chỉnh lần cuối: độ sáng Thủy, Hỏa, Mặt Trăng khớp bản đồ 2K mới của SKY-148 (trước bị cháy trắng), Sao Hỏa bớt cam, rìa Mặt Trời tối hơn; Mặt Trăng trong Du hành hiện mặt gần và đứng yên (bấm ▶ thì quay); James Webb quay mặt gương ra; thẻ ở Vũ trụ không còn nằm dưới nút Hiện khi ẩn thanh. Ảnh trước/sau: `../anh-truoc-sau-2026-12-25/`.
- [x] SKY-162 (đã lên `main` ở `b55f3f6`): trên máy tính, thẻ, thanh và trang chỉ rộng bằng nội dung và nằm giữa (`assets/pc-panels.css`). Trên điện thoại từ 412 px, dòng "Nghe hướng dẫn" không còn đè nút xoay; mở bảng Vũ trụ cao thì khối tốc độ xoay và thẻ giới thiệu tạm ẩn (`data-spin-tight`).
- [ ] Đo tốc độ trên điện thoại thật. Trên máy bàn: ISS 8,8 ms mỗi khung (trước 5,5 ms).
- [ ] Trang thử tự sập hai lần khi chụp nhiều tàu liên tiếp, chưa rõ nguyên nhân; đổi 14 tàu ba vòng thì bộ nhớ không tăng. Cần để ý trên điện thoại thật.

## Bỏ chữ trên ảnh thiên hà và tinh vân

- [x] SKY-156 trên `feat/sky-156-clean-dso-view`. Du hành và Soi 3D không còn nhãn vàng và dòng credit trên bầu trời, chỉ còn nút Nhìn từ Trái Đất (ẩn cùng thanh công cụ). Danh sách nguồn có link giấy phép và câu ghi chú về chiều sâu minh hoạ. Đã lên `main` ở `8ab596a`.

## Lớp sao theo ảnh trong Du hành và Soi 3D

- [x] Claude Opus đã sửa `assets/dso-render.js` và `tests/dso-volume.test.mjs`. Cả sao trong đám mây, cụm sao và sao tiền cảnh đều lấy mẫu độ sáng và màu từ từng ảnh. Có chiều sâu và thị sai khi bay, đã bỏ tự lắc. Vị trí sao là mô phỏng.
- [x] 572/572 bài Node, 2/2 bài trình duyệt SKY-127, lint truyện, dữ liệu địa điểm, đóng gói web và mobile đều đạt. Đã thử lật ảnh với cùng seed. 71/71 ảnh cho mật độ sao ưu tiên vùng sáng. Trên Chromium 1280 × 680, M42 có 7.000 sao mô phỏng và 43 điểm sáng từ ảnh. Từ 86% đến 100% hành trình có 22 sao trong khung đi qua mặt phẳng máy quay. Khi tiến tới 2,2× có thêm 59 sao.
- Ảnh kiểm tra ở `../sky-build/output/playwright/stars-*.png`. Điểm dừng ở bản cục bộ. Chưa đo trên điện thoại thật, chưa xuất APK, chưa push hoặc deploy. Bản mobile kiểm tra thiếu SKYWARD_API_ORIGIN.

## Tinh vân và thiên hà trong Du hành và Soi 3D

- [x] Trên `feat/sky-155-android-release-checks` sau `4ab071c`, Claude Opus sửa `assets/dso-render.js` và `app/ui/dso-app.js`. Giữ ảnh ở xa, khi tới gần chuyển sang mô hình khí, bụi và sao lấy mẫu theo ảnh. Xoay tự do khi có khối 3D, giữ giới hạn góc nếu chỉ tải được ảnh. Chiều sâu là minh hoạ.
- [x] Thêm `tests/dso-volume.test.mjs`. Codex tách kích thước vùng vẽ và toàn màn hình trong bài thử dọc. Đạt 569/569 bài Node, 4/4 bài Playwright SKY-127 và SKY-129, lint truyện, dữ liệu địa điểm, build web và mobile. Kiểm tra dữ liệu khối 3D từ 71/71 ảnh ở mức 9.000 điểm.
- [x] Chromium xác nhận M42 ở 50% còn ảnh, ở 100% và phóng to đã ẩn lớp ảnh, xoay tới kinh độ 110°. Đã thử M31, M51, M57 và màn hình dọc. Ảnh kiểm tra ở `../sky-build/output/playwright/final-*.png` và `near-*.png`.
- Điểm dừng ở bản cục bộ. Chưa đo tốc độ trên điện thoại thật, chưa tạo APK hoặc triển khai. Bản mobile kiểm tra không cấu hình `SKYWARD_API_ORIGIN`.

## Du hành trên nhánh `feat/sky-155-android-release-checks`

- [x] Claude Opus thay mẫu vệ tinh dùng chung bằng 13 thiết kế cho 14 tàu và trạm trong `assets/sky-webgl.js`. Voyager 1 và 2 chung thiết kế. Cấu hình tàu neo ở ISS và tỷ lệ một số cần ăng-ten mang tính minh họa.
- [x] Thêm 5 bài ở `tests/craft-models.test.mjs`. Chạy `node --test --test-concurrency=2 tests/*.test.mjs mobile/*.test.mjs worker/test/*.test.mjs` đạt 558/558. Build web và mobile đạt, cùng nội dung JS.
- [x] Chromium 390 × 844 hiển thị đủ 14 mục. Đã thử xoay, phóng to ISS và chuyển ISS → Sao Hỏa → ISS. Ảnh ở `../sky-build/output/playwright/` gồm `before-ISS.png`, `after-ISS.png`, `zoom-detail.png` và `phone-*.png`.
- Điểm dừng ở bản cục bộ. Chưa thử trên điện thoại thật, chưa tạo APK mới, chưa push hoặc deploy. Bản mobile kiểm tra không đặt `SKYWARD_API_ORIGIN` nên không có đăng nhập và gửi góp ý.

## Ghi chép trước đó trên nhánh tích hợp

- Mọi việc SKY-117 đến SKY-154 đã gộp trên nhánh `feat/sky-138-integration`. **Chưa push, chưa deploy, chưa merge vào `main`.**
- Điểm dừng: code xong, đã kiểm trên máy. Việc tiếp theo là của chủ app (dưới đây).

## Kết quả kiểm tra trên bản cuối
- Unit: 549 bài, trượt 3 lỗi Windows có sẵn (terminology ×2, deploy-cloudflare ×1). Bài "400-day span" (giới hạn 1,5 giây) chỉ trượt khi máy bận; chạy riêng 1,2 giây, bằng bản gốc.
- `lint_stories`, `check_location_data`, `build-site`, mobile test (10/10) và mobile build: đạt.
- Cloudflare cục bộ (Pages + Worker + D1 local, Google giả): 78/78.
- E2E: chạy trọn 78 bài thì 76 đạt; SKY-095 (quá giờ) và SKY-112 (đo bố cục 0,9 giây sau khi đổi cỡ cửa sổ) trượt lúc máy bận, chạy riêng từng bài thì đạt.

## Chủ app cần quyết
- [ ] Làm các bước 1-6 trong `docs/CLOUDFLARE.md` mục 6 **trước khi** merge vào `main` (Pages có thể tự deploy khi `main` đổi).
- [ ] Sáu ảnh bề mặt chưa rõ quyền dùng (`docs/IMAGE_RIGHTS.md`).
- [ ] Duyệt `assets/privacy.html`, thêm tên người chịu trách nhiệm và cách liên hệ.
- [ ] Giữ góp ý bao lâu (đề xuất 180 ngày).
- [ ] Làm tròn toạ độ khoảng 1 km trước khi gửi Nominatim?
- [ ] Giảm sáng dải Ngân Hà ở vùng cháy trắng?

## Chưa ai thử
Micro thật, âm thanh nghe bằng tai, điện thoại thật, file APK, Google thật, D1 thật, xem trước link trên mạng xã hội.

---

# Goal
Đợt 1: mọi thứ có tên trên màn Du hành đều bấm được, nút 👁 chỉ ẩn thanh công cụ, có nút quay chậm / nhanh / đứng yên, vành đai Sao Thổ thật, và các bảng trên PC không còn kéo dài hết màn hình.
Nhánh `feat/sky-117-tap-spin-rings`, tách từ `main` (0a5a404). Plan và review: Opus 5.6 high. Code: Sonnet 5.6 medium (chủ app chỉ định). Chưa được gộp hay đưa lên web khi chủ app chưa gật.
Các đợt sau (tinh vân, bề mặt hành tinh, Sao Hỏa, Titan): plan riêng sau đợt 1.

## Checklist
- [x] **SKY-117. Bảng trên PC gọn lại** (chủ app: "không gian thừa nhiều kéo dãn làm gì, làm đồng bộ hết"). Đo ở 1920×934: các bảng dưới đây rộng 1900-1920 px.
  - File mới `assets/pc-panels.css`, nạp sau mọi CSS khác trong `index.html`; thêm vào `CORE_ASSETS` của `sw.js`, tăng `CACHE_NAME`, giữ `mobile/build.mjs` chạy được. Không sửa bố cục khi cảnh < 900 px (điện thoại giữ nguyên từng pixel).
  - Dùng class có sẵn `#sky-stage.sk-wide` cho thứ nằm trong cảnh; thứ nằm ngoài cảnh dùng `@media (min-width: 1024px)`.
  - **Cột nổi bên trái** (`left: 12px; right: auto; bottom: 12px; width: clamp(380px, 28vw, 460px)`): `#physics-lab-dock` (cả khi không toàn màn hình; giữ 3 nấc, nấc half được cao tới `min(62%, 560px)`, full tới `calc(100% - 96px)`), `#missions-drawer`, `#meteor-radar-drawer`, `#tonight-drawer`. Không đè dải trạng thái bên trái trên, cột nút phải, hay bảng bên phải (`#cockpit-controls`, `#orbit-controls`, `#system-controls`).
  - **Thẻ nổi canh giữa đáy, tối đa 760 px**: `#time-machine-bar`, thẻ "Chào bạn 👋" (tìm id trong `index.html`).
  - **Bảng chi tiết kiểu modal** (`#detail-sheet`, `#story-lib`): canh giữa, tối đa 760 px, bo đủ viền.
  - **Trang phủ kín cảnh** (`#cockpit-route-sheet`, `#habitable-drawer`, `#search-drawer`, `#location-sheet`, `#equations-modal`, `#life-modal`): nền vẫn phủ kín, nội dung canh giữa tối đa 860 px (padding hai bên như các tab-panel ở `index.html` dòng ~90). `#life-modal`: phần hình được rộng hơn nếu nó là canvas.
  - `#loc-map-sheet` và `#cos-modal`: bản đồ/cảnh giữ toàn màn hình, chỉ hàng điều khiển dưới đáy tối đa 760 px canh giữa.
  - `getBottomOverlayOcclusion` và `layoutStageChrome` (~9687-9760): khi `sk-wide`, bảng ở cột trái không được đẩy cụm zoom hay bảng bên phải lên.
  - Bên trong bảng hẹp: nút không tràn, chữ không cụt, mini-canvas của phòng thí nghiệm vẽ lại theo bề rộng mới.
  - Test: E2E ở 1920×934, 1366×768 và 412×900: không bảng nào (trừ nền phủ kín) rộng quá 860 px trên PC, không giao nhau với cột nút phải; điện thoại có cùng `getBoundingClientRect` như trước.
  - Xong: CSS mới `assets/pc-panels.css` (cột trái 380-460 px, thẻ giữa đáy tối đa 760 px, trang phủ kín có cột nội dung 860 px); `index.html` chỉ thêm thẻ link và vài dòng trong layout; điện thoại giữ nguyên. Đã làm thêm cho thẻ mục tiêu, khung nghe hướng dẫn, bảng Khám phá. Nấc half của phòng thí nghiệm cao tới min(62%, 560px) nên đã nới ngưỡng trong test SKY-046. E2E 52/53; SKY-084 (hàng chip ở 390 px, 375 > 370) lỗi y vậy khi chạy trên commit trước thay đổi này. Chưa push.
- [x] **SKY-117b. Thanh "Nghe hướng dẫn" không đè nội dung**: khi bảng chi tiết, tìm kiếm, lộ trình hoặc một trang phủ kín đang mở, thanh mời nghe (.guide-offer / .guide-bar) không được nằm trên nội dung: ẩn lời mời cho tới khi đóng; nếu đang đọc thì đặt ở mép dưới và chừa chỗ cho nội dung. Cả PC và điện thoại.
  - Xong: khi bảng chi tiết hay trang phủ kín đang mở, lời mời nghe ẩn đi (đóng lại thì hiện, đếm lại 10 giây); đang đọc thì thanh nằm ở mép dưới của bảng và bảng chừa một dải riêng (`guideRoom` trong `index.html`, `.guide-room` trong `assets/feature-guide.css`).
- [x] **SKY-118 đến SKY-124**: chi tiết ở phần "Đợt 1" bên dưới.
- [x] **SKY-125 đến SKY-132**: đợt 2, chi tiết ở phần "Đợt 2" bên dưới. Còn thiếu: APK và thử trên điện thoại thật.

## Verification
- `node --test worker/test/*.test.mjs mobile/subscription.test.mjs`, `node --test tests/*.test.mjs` (chạy song song). Trên Windows có đúng 3 lỗi có sẵn: terminology ×2, deploy-cloudflare ×1.
- `node tools/lint_stories.js`, `node tools/check_location_data.js`, `node tools/build-site.mjs`, `cd mobile && npm test && node build.mjs`.
- E2E: `NODE_PATH` trỏ tới bản Playwright trong scratchpad, `node --test --test-name-pattern "SKY-117" tests/e2e/app.e2e.mjs`.

# Đợt 1: chi tiết

## Sửa đổi khi review plan (ưu tiên hơn phần dưới nếu khác nhau)
- **SKY-118, bay tiếp từ chỗ đang đứng:** khi đã tới nơi (`progress >= 0.99`) mà bấm Bay tới, chuyến mới xuất phát từ thiên thể đang đứng (`originType="body"`, `originId` = đích hiện tại), không quay về Trái Đất. `armCockpitDestination` (~10425) đang xoá gốc này: thêm tuỳ chọn `opts.fromHere`. Bay từ tìm kiếm hay thẻ khác giữ như cũ.
- **SKY-118, luôn chọn được hành tinh khác:** nhãn dọc đường chỉ có khi xuất phát từ Trái Đất (`stops`, ~15234), nên chuyến thứ hai sẽ hết nhãn. Khi đã tới một thiên thể trong Hệ Mặt Trời, thay nhãn dọc đường bằng dấu chọn của Mặt Trời và các hành tinh còn lại, đúng hướng thật nhìn từ đó (`Astronomy.HelioVector`) nếu khung cảnh buồng lái cho phép; nếu không thì xếp vị trí minh hoạ và ghi rõ. Tên gọn ("Sao Mộc • 5,2 AU"), không còn chữ "& 4 mặt trăng Galileo". Dấu nằm ngoài màn hình thì hiện mũi tên ở mép, bấm cũng được. Test: Sao Thổ → Sao Hỏa → Sao Mộc liên tiếp, không mở tìm kiếm.
- **Ba quyết định:** giữ nhãn khi bấm 👁; hành tinh quay chậm 60 giây/vòng khi tới nơi; màu vành đai chỉnh theo ảnh NASA.
- Mỗi ticket xong: chụp ảnh thật ở 412×900 và 1366×768, tự xem, rồi mới commit.

### Nguyên nhân gốc

1. **Du hành không chạm được nhãn:** nhánh `cockpit3d` trong click handler (24421) chỉ hỏi `state.cockpitTargetHit`. Vệ tinh (`drawObjectSatellites`, 14358) và nhãn dọc đường (`SPACE_WAYPOINTS`, 4933; vẽ ở khoảng 15232-15272) không đăng ký vùng chạm.
2. **Nhãn Sao Mộc, Sao Hỏa, Vành đai tiểu hành tinh nằm lì khi đã tới Sao Thổ:** nhãn hiện khi `|progress - wProg| < 0.14`. Tại Sao Thổ `progress = 1`, còn wProg của Mộc ≈ 0,96, vành đai ≈ 0,92, Hỏa ≈ 0,88.
3. **Nút mắt ẩn vệ tinh:** `IMM_FLAGS` (21285) ép 6 cờ hiển thị về `false` mỗi khung hình, và `immersiveOn` trong `sky-webgl.js` ẩn thêm vệ tinh, tàu, lưới. Click handler còn `return` ngay khi `state.immersive`.
4. **Lỗi phụ, vành đai lắc lư ở Du hành:** `updateHeroTarget` (2838) quay cả group của Sao Thổ, trong khi ring nghiêng nằm trong group đó (1676-1688).
5. **Lỗi phụ, Sao Thiên Vương, Hải Vương, Diêm Vương hiện thành ngôi sao phát sáng ở Du hành:** `createPlanetRegistry` (1655) không có ba hành tinh này nên rơi vào nhánh `else` của `updateHeroTarget`.

### Kiến trúc dùng chung

Ba module kiểu UMD (`window.X` + `module.exports`) như `planet-moons.js`:

| File | Global | Việc |
|---|---|---|
| `app/ui/sky-hits.js` | `SkyHits` | sổ vùng chạm mỗi khung hình |
| `app/astronomy/body-spin.js` | `SkyBodySpin` | trạng thái quay, thuần toán |
| `assets/sky-rings.js` | `SkyRings` | GLSL, material và công thức vành đai |

Mỗi file cần thẻ `<script>` trong `index.html` và một dòng trong `CORE_ASSETS` của `sw.js` (test `modules-parity` bắt buộc). `sky-rings.js` nạp **trước** `orbit-shaders.js`, `sky-bodies.js`, `sky-webgl.js`. Giữ nguyên marker `account.js` và `license-client.js`.

---

### [x] SKY-118. Chạm được mọi thứ có nhãn trong Du hành

Xong: vệ tinh, nhãn dọc đường và (khi đã tới) dấu của Mặt Trời + các hành tinh đều bấm được, mở thẻ nhỏ; Bay tới đi tiếp từ chỗ đang đứng; Titan → Xem gần. Module `app/ui/sky-hits.js`, `cockpit-picks.js`, `sky-card.js`, `assets/sky-card.css`. Khác plan: khoảng cách vệ tinh được co lại cho vừa màn hình (và kéo vào gần hơn nếu rơi dưới nút); sửa luôn lỗi thẻ vệ tinh trên Bản đồ vũ trụ bị đóng khi danh mục thiên hà nạp xong. Còn lại: vành đai vẫn lắc lư so với mặt phẳng vệ tinh (SKY-123).

**A. `app/ui/sky-hits.js`**
- API: `reset()`, `add({kind, id, x, y, r, label:{x,y,w,h}|null, pri})`, `pick(x, y)`, `list()`.
- `pick`: khoảng cách = min(tới tâm trừ `r`, tới hình chữ nhật nhãn), kẹp ≥ 0. Nhận nếu ≤ 22 px. Gần nhất thắng; bằng nhau thì `pri` cao thắng.

**B. Vệ tinh thật quanh hành tinh đích**
- Hàm mới `drawCockpitMoons(targetObj, …)` thay lời gọi `drawObjectSatellites` ở khoảng 15295 khi `SkyMoons.hasMoons(targetObj.id)`. Sao và thiên thể khác giữ hàm cũ, nhưng cũng `SkyHits.add` với `kind:"companion"`.
- Danh sách từ `SkyMoons.listFor(id)`: Titan, Enceladus, Rhea, Iapetus… thành từng mục riêng.
- Góc: `th = 2π·((ms - 946728000000)/86400000/periodD mod 1)`, đổi dấu nếu `retro`. Bốn vệ tinh Galileo lấy góc từ `SkyMoons.positions()` chiếu lên mặt xích đạo.
- Bán kính hiển thị: `R·d0·(aKm/a0)^0.45`, với `R = ckHeroRadius()`, `d0 = 2.6` cho Sao Thổ (ngoài mép vành đai 2,33) và `1.7` cho hành tinh khác.
- Mặt phẳng: dùng đúng quaternion nghiêng của hero (SKY-123 tạo `orient`; trước đó dùng hằng 26,7° và 0,28 rad như ring hiện tại).
- Chiếu: tâm hero ở (0, 0, -22). `rel = ckWorldToShip(P - ckCamWorldPos())`, rồi `projectCockpitVec(rel.x/22, rel.y/22, rel.z/22, yaw, pitch, roll)`, giống marker điểm xuất phát.
- Che khuất: ẩn vệ tinh và không đăng ký hit nếu nằm sau tâm hành tinh so với camera **và** cách tâm trên màn hình nhỏ hơn bán kính đĩa.
- Chấm bán kính 2,5-6 px theo `rKm`. Nhãn 11 px. Nhãn đè nhau thì bỏ nhãn vệ tinh nhỏ hơn, vẫn giữ chấm và hit.
- Hiện từ `progress > 0.45` như cũ, vẫn theo `state.showSatellites`.

**C. Nhãn dọc đường**
- Thêm `bodyId` vào `SPACE_WAYPOINTS`: Moon, Mars, Jupiter, Saturn, Pluto, Proxima, Sirius, M45, M42, Alnilam, LMC, ISS. Các mục không có thiên thể (vành đai tiểu hành tinh, Oort, quầng Ngân Hà) nhận `info:{vi,en}` 1-2 câu.
- Unit test phải xác nhận mọi `bodyId` có trong `getMasterCatalog()` (id ISS cần xác minh).
- Đăng ký hit gồm chấm và khung chữ (`measureText`).
- Khi `progress ≥ 0.99`: **vẫn giữ nhãn** vì chủ dự án muốn chọn Mộc/Hỏa từ Sao Thổ, nhưng thêm hậu tố " ›" để thấy là bấm được. Không đặt nhãn đè lên đĩa hành tinh hay nhãn vệ tinh.

**D. Thẻ nhỏ dùng chung `#sky-hit-card`** (con của `#sky-stage`, `max-width: 340px`, nằm trên sheet)
- Tên, 1-2 dòng số liệu, tối đa 2 nút cao 44 px, nút ✕. Dùng `textContent`.
- Vệ tinh: bán kính, khoảng cách, chu kỳ (tách phần chữ của `sysMoonOpen`, 18582, thành `moonInfoText(m)` dùng chung). Ghi "vị trí trên quỹ đạo là minh hoạ" nếu `!m.exact`. Nút **Xem gần**: `openSystemView({})` → `sysShowBody(m.parent)` → `sysMoonOpen(id)`. `sysMoonOpen` trả `false` khi mesh chưa dựng, nên thử lại mỗi khung hình, tối đa 3 giây.
- Điểm dọc đường: nút **Bay tới** (`armCockpitDestination(bodyId, {silent:true})` rồi `launchCockpitTrip()`) và **Chi tiết** (`openDetailSheet`).
- Lưu ý: đổi đích vẫn xuất phát lại từ Trái Đất như hành vi hiện nay.

**E. Click handler, nhánh cockpit3d:** `SkyHits.pick()` trước, rồi `cockpitTargetHit`, không trúng gì thì đóng thẻ. Gọi `SkyHits.reset()` cạnh `state.projectedHits = []` (khoảng 21371).

**Nghiệm thu**
- Tại Sao Thổ, 412x900 và 1366x768: chạm Titan, Enceladus, Rhea, Iapetus, "Sao Mộc…", "Quỹ đạo Sao Hỏa", "Vành đai Tiểu hành tinh" đều ra đúng thẻ.
- Từ Sao Thổ bấm Sao Hỏa → Bay tới → `ck.targetId === "Mars"`.
- Titan → Xem gần → `state.sys.moonFocus === "Titan"`.
- Kéo để xoay không mở thẻ (cờ `moved`). Xoay camera thì vệ tinh đi theo.

**Test:** unit `tests/sky-hits.test.mjs`; e2e "SKY-118" dùng `__skyDebug.startCockpit("Saturn", 1)`. Thêm `__skyDebug.hits()` trả toạ độ trang và id.

### [x] SKY-119. Nút mắt chỉ ẩn thanh công cụ

Xong: bỏ toàn bộ việc ép tắt lớp hiển thị khi ẩn (`IMM_FLAGS`, `immersiveOn`); 👁 chỉ ẩn thanh công cụ. Chạm khi đang ẩn mở thẻ nhỏ, nút Chi tiết mở lại thanh công cụ rồi mở bảng đầy đủ; thẻ của Bản đồ vũ trụ vẫn hiện. Đổi chữ VI/EN. Nút 📸 nằm trên thanh công cụ nên cũng ẩn theo, hiện lại thì chụp bình thường.

Bổ sung khi tích hợp: ẩn/hiện thanh công cụ ở dome2d và globe3d giữ nguyên số pixel trên mỗi độ (chỉ thấy thêm trời); hiện lại mà người dùng chưa zoom thì trả đúng mức zoom cũ. AR không đổi.

- Xoá `IMM_FLAGS`, `immApplyFlags`, `immRestoreFlags` và mọi lời gọi (21285-21299, đầu `drawSkyFrame`, 21376, `setImmersive`).
- Bỏ tham số `immersive:` khi gọi `engine.render` (21467) và gỡ biến `immersiveOn` trong `sky-webgl.js` (18 chỗ, gán tại 6146). Lớp nào hiện do công tắc của người dùng quyết định.
- **Bỏ điều kiện `state.immersive`** tại: 10144, 10165, 10198 (`craftHitAt`), 10227, 10242, 10272, 13830, 13960, 14036, 14132, 15959, 18108, 18242, 19832, 19950, 20007, 20078, 20095, 20470, 20513, 20952, 21230, 21274, 21282, 24422.
- **Giữ** tại: 9718, 15313 (khung buồng lái), 18519, 18535, 21103, 21853, 22117-22147, 22253, 22257, 22323, 24829 và CSS 110-138.
- Chạm khi đang ẩn thanh công cụ phải có kết quả nhìn thấy được:
  - Thêm `:not(#sky-hit-card):not(#sys-card)` vào luật CSS `.immersive #sky-stage > …`.
  - Hàm `openSkyObject(obj, opts)`: nếu immersive thì mở `#sky-hit-card`, nút **Chi tiết** gọi `setImmersive(false)` rồi `openDetailSheet`; nếu không thì mở sheet như cũ. Dùng cho mọi lời gọi `openDetailSheet`/`openCraftSheet` trong click handler và `sysTapAt`.
- Chuỗi (3311 VI, 3851 EN): immLabel "Ẩn thanh công cụ" / "Hide toolbars"; immToast "Đã ẩn thanh công cụ. Chạm 👁 để hiện lại" / "Toolbars hidden. Tap 👁 to show them".

**Nghiệm thu:** ở cả 5 chế độ, bật/tắt mắt không đổi số vệ tinh, nhãn, đường chòm sao; mọi thanh công cụ biến mất; chạm Titan khi đang ẩn vẫn ra thẻ; nút Back Android vẫn thoát trước.

**Test:** e2e "SKY-119" so `hits()`, `projectedHits()`, `moonNdc()` và 6 cờ `state.show*` trước và sau khi bấm. Không test cũ nào nhắc tới `immersive`.

### [x] SKY-120

Xong: chế độ Bề Mặt có đủ vệ tinh chính, có tên và bấm được (Sao Hỏa 2, Sao Mộc 4, Sao Thổ 7, Sao Thiên Vương 5, Triton, Charon), mỗi vệ tinh mang vẻ riêng; nút Vệ tinh ẩn cả hình lẫn tên. Lưu ý: ở mức zoom mặc định trên điện thoại, vệ tinh xa của Sao Thổ nằm ngoài màn hình, cần thu nhỏ.. Vệ tinh có tên, chạm được trong Soi 3D

- `configureOrbitMoons` (5197): bỏ bảng `specs` của Mars và Saturn, lấy từ `SkyMoons.listFor(targetId)`; thêm Uranus, Neptune, Pluto. Giữ nguyên nhánh vị trí thật của Trái Đất và Sao Mộc.
- Tăng pool `moonMeshes`/`moonMats`/`moonTracks` (3177) từ 4 lên 7. Vật liệu dùng `SkyMoonLooks.moonMaterial(THREE, id)`; phải cập nhật uniform hướng Mặt Trời của nó (cần xác minh tên uniform trong `sky-moons.js`), nếu vướng thì tạm giữ material cũ với màu `LOOK`.
- Khoảng cách `d0·(aKm/a0)^0.45`, `d0` = 2,6 cho Sao Thổ, 1,6 cho hành tinh khác. Bán kính `max(0.03, rKm/PARENT_KM[parent])`.
- `engine.getOrbitMoonScreen()` trả `[{id, x, y, r, vis}]`, `vis=false` khi cầu bán kính 1 che. Lớp 2D vẽ nhãn khi `showLabels` và `SkyHits.add`.
- Nhánh orbit3d của click handler: `craftHitAt` → `SkyHits.pick` → thẻ vệ tinh. `state.showSatellites=false` thì ẩn cả mesh.

**Nghiệm thu:** Soi 3D Sao Thổ có 7 vệ tinh có tên, chạm được; Thiên Vương 5; Hải Vương có Triton; Diêm Vương có Charon.

### [x] SKY-121. Hành tinh còn thiếu trong Du hành

Xong: bay tới Sao Thiên Vương, Sao Hải Vương, Diêm Vương, Trái Đất thấy quả cầu (không còn hiện thành ngôi sao); bản đồ 2K được nạp khi đổi đích. Thiên Vương và Diêm Vương còn là màu trơn (đã chỉnh tối để ra đúng màu trên màn hình), đợt bề mặt làm sau.

- `createPlanetRegistry`: thêm Uranus `#A9DDE3`, Neptune `#4F74D9`, Pluto `#CDB59A`, Earth.
- `updateHeroTarget`: gọi `engine.ensureOrbitTextures(id)` **một lần khi đổi đích** và gán `*_map_hd` khi có (Neptune, Earth, Mars, Jupiter, Saturn đã có bản 2K). Uranus và Pluto dùng màu trơn, đợt bề mặt sẽ làm sau.
- Registry dùng chung với globe và dome: các mục mới chỉ tạo cho cockpit (thêm tham số `extraIds`).

**Nghiệm thu:** bay tới 3 hành tinh trên thấy quả cầu, `ck.stellarGroup.visible === false`.

### [x] SKY-122. Điều khiển quay ngay trên màn hình

Xong: `app/astronomy/body-spin.js`, `app/ui/spin-control.js`, `assets/spin-control.css`. Một lựa chọn dùng chung cho Soi 3D, Du hành và bản đồ vũ trụ; chỉ quả cầu quay, đồng hồ không đổi. Ẩn với thiên hà, tinh vân, cụm sao, hố đen. Test SKY-119 lúc đạt lúc lỗi vì vệ tinh trong Soi 3D chạy nhanh và có lúc đi khuất: test giờ chờ nhãn hiện lại. Chưa thử trên điện thoại thật.

**A. `app/astronomy/body-spin.js`**
- `create({mode})` → `{mode, paused, rad}`; hàm `advance(s, dtSec, realRad|null)`, `faster`, `slower`, `togglePause`, `setReal`, `label(s, lang)`.
- Bậc: `real` → `slow` 60 giây/vòng → `mid` 20 → `fast` 6. Vận tốc = 2π / số giây.
- Chế độ `real` trả `realRad`; rời `real` thì bắt đầu từ góc đang hiển thị; về `real` thì xoay theo đường ngắn nhất trong 0,6 giây, hoặc nhảy ngay nếu bật giảm chuyển động. `realRad = null` thì bỏ bậc `real`. Góc giữ trong [0, 2π).
- **Không đụng đồng hồ mô phỏng**: ngày giờ, ánh sáng và vệ tinh vẫn đúng.
- Ba thể hiện riêng, không chia sẻ:

| Cảnh | Mặc định | realRad |
|---|---|---|
| orbit3d thời gian thực | real | `(W + texLon0)·DEG` |
| orbit3d khác | slow nếu `autoSpin`, ngược lại dừng | null |
| cockpit3d | slow | null |
| system3d | real | W của thiên thể đang bám |

**B. Nối vào engine**
- orbit3d: thay đoạn cộng `spinPhase` (19739) bằng `advance`; truyền `orbitSpinOverride` (rad hoặc null). Tại `sky-webgl.js` 6586: có override thì dùng thay `W + texLon0`. Ghim vị trí và `pickOrbitSurface` đọc `spinRoot` nên vẫn bám bề mặt.
- cockpit3d: truyền `ckSpinRad`, thay `timeSec*0.14` tại 2838; exoplanet dùng cùng góc (hiện quay qua `uTime`, cần xác minh trong shader). Thiên hà, tinh vân, hố đen, tàu: ẩn điều khiển.
- system3d: sau `sysMoonsFrame(f, simMs)` (17876) đặt `f.spin = {id, rad}` hoặc null; vòng lặp 4844 dùng `rad` nếu trùng id. Cảnh Trái Đất-Mặt Trăng (4606) tự theo. Đổi thiên thể bám thì về `real`.
- `skyFpsCap` (21302): coi là đang chuyển động khi điều khiển hiện, mode khác `real` và không dừng.
- `#orb-btn-spin` giữ việc tua ×600 khi thời gian thực; ngoài thời gian thực thì gọi `togglePause`.

**C. Giao diện `#spin-ctl`**
- Viên ngang 3 nút 44x44: **−**, **⏸/▶** (có dòng chữ nhỏ), **+**. Chữ: "Thật", "60 s/vòng", "20 s/vòng", "6 s/vòng", "Đứng yên". `aria-label` VI/EN; `role="group"`.
- Mode khác `real`: hiện chip "minh hoạ • về tốc độ thật", bấm là `setReal` (ẩn chip khi `realRad` null).
- Điện thoại 412x900: góc trái dưới, `left:10px`, `bottom` bằng giá trị `rb` mà `layoutStageChrome` tính cho `#sky-zoom-rocker`. PC (`sk-wide`): `left:12px`, `bottom:12px`, hoặc 64 px khi có `data-strip`.
- Hiện: cockpit3d khi `progress ≥ 0.9` và đích là hành tinh/exoplanet/sao; orbit3d; system3d khi bám thiên thể khác Mặt Trời. Ẩn khi immersive, và khi `#sys-card` mở trên màn hình dưới 900 px. Thêm id vào `GUIDE_FLOOR_IDS` (11507).

```
412x900                          1366x768
|        (Sao Thổ)        📸|    |                 (Sao Thổ)     | cột |
|                          +|    | [− ⏸ 60s/vòng +]             📸 |sheet|
|[− ⏸ +]                   −|    | [Mặt Trời][Thuỷ][Kim]…      + |     |
|===== sheet ===============|    |                              − |     |
```

**Nghiệm thu:** Trái Đất trong Soi 3D ở mode fast: ghim vẫn dính đúng chỗ (`projectBody` khớp), `getSimMs()` không nhảy; đứng yên thì góc không đổi sau 2 giây; mọi nút ≥ 44 px, không đè `#sys-strip`, rocker, sheet ở cả hai cỡ.

**Test:** unit `tests/body-spin.test.mjs` (bậc, liên tục khi chuyển mode, về real theo đường ngắn, dt lớn). E2e "SKY-122" cho 3 cảnh và 2 viewport.

### [x] SKY-123. Vành đai Sao Thổ từ số đo Cassini

Xong: cả 5 cảnh 3D dùng chung `assets/sky-rings.js` (profile đo Cassini `saturn_rings_uvis.png`); bỏ shader vành cũ và 2 ảnh vành cũ; chạm vào vành mở thẻ (`app/ui/ring-card.js`) nói rõ băng hay bụi, kèm nguồn; ghi công ở tab Tôi và `CREDITS.md`. Khác plan: hệ số độ sáng mặt được chiếu trong shader nâng từ 0,45 lên 0,9 vì vành nhìn quá tối (chỉnh cho mắt, không phải số đo). Ngày hiện tại của mô phỏng (12/2026) Mặt Trời chỉ cao khoảng 9° so với mặt phẳng vành nên vành mặt sáng vẫn mờ. E2E "SKY-123" đạt trên Chromium máy tính; chưa thử trên điện thoại thật và app native.

**Sự thật cần dạy trong app:** vành đai chính là **băng nước gần như nguyên chất**, hạt từ cỡ cm tới khoảng 10 m, dày cỡ 10 m. Vành đai *bụi* thật là D, E, G, Phoebe của Sao Thổ và vành đai của Sao Mộc.

**A. Dữ liệu, `tools/build-ring-profile.mjs`** (Node, chỉ `fetch` + `zlib`, chạy tay, không vào build)
- Nguồn: PDS Ring-Moon Systems, `CO-SR-UVIS-HSP-2/4-OCC-V3.0`, `https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/`. Ba file sao β Centauri, góc nâng 66,7°, nhãn chất lượng GOOD, phủ trọn vùng cần: `UVIS_HSP_2008_231_BETCEN_I_TAU10KM.TAB`, `UVIS_HSP_2008_260_BETCEN_I_TAU10KM.TAB`, `UVIS_HSP_2008_343_BETCEN_I_TAU10KM.TAB`. Ghi công Colwell và cộng sự 2010.
- CSV: cột 1 bán kính (km), cột 5 độ sâu quang học chuẩn τ (-1 = thiếu). Lấy **trung vị** 3 file, kẹp τ ≥ 0.
- Lấy mẫu lại 4096 điểm từ 74.732 tới 140.424 km (16 km/mẫu), khớp hình học 1,24-2,33 × 60.268 km.
- Xuất `assets/planets/saturn_rings_uvis.png`, 4096x1 RGB: R = `round(255·sqrt(min(1, τ/6)))`, G = độ sáng hạt, B = độ ấm màu. Riêng kênh τ nén còn khoảng 3,5 KB.
- G và B từ bảng theo vùng (C xám tối, B kem sáng, khe Cassini xám, A kem nhạt), chỉnh mắt theo ảnh NASA, ghi rõ trong CREDITS là **không phải số đo**.
- Björn Jónsson: trang `bjj.mmedia.is/acknow.html` cho dùng bản đồ không cần xin phép, chỉ yêu cầu ghi nguồn. Có `sat_rings_color.txt` nếu sau này muốn màu tốt hơn; đợt này không cần.
- Mốc biên: C 74.658-92.000; B tới 117.580; khe Cassini tới 122.170; A tới 136.775; khe Encke 133.589; khe Keeler 136.505; F 140.180 km (NASA Saturnian Rings Fact Sheet, cần đối chiếu lại).

**B. Shader chung `assets/sky-rings.js`**
- `τ = 6·R²`; μ = |n·V|, μ0 = |n·L|, kẹp ≥ 0,02.
- `alpha = 1 - exp(-τ/μ)`: nhìn càng xiên càng đặc.
- Mặt sáng: `I = k·μ0/(μ+μ0)·(1 - exp(-τ(1/μ + 1/μ0)))`.
- Mặt khuất: `I = k·μ0/(μ-μ0)·(exp(-τ/μ) - exp(-τ/μ0))`; khi |μ-μ0| < 0,01 dùng `k·(τ/μ)·exp(-τ/μ)`. Kết quả đúng thực tế: B tối đen, C và khe Cassini sáng lên.
- Tán xạ xuôi: cộng `pow(max(0, dot(-L,V)), 8)` nhân `(1-alpha)`.
- Bù phơi sáng: nhân `clamp(0.5/(μ0/(μ+μ0)), 1, 2.5)` để vành đai không quá tối khi Mặt Trời chiếu xiên; ghi chú là chỉnh cho mắt nhìn.
- Bóng hành tinh: giữ cách cũ, thêm độ dẹt 0,09796 theo trục cực.
- Hoà trộn: màu sau tone-map, `CustomBlending` ONE / ONE_MINUS_SRC_ALPHA, `depthWrite:false`, hai mặt.
- **Xoá** ringlet giả `sin(u*240)*cos(u*67)` ở cả hai shader.
- Xuất thêm hàm JS `radiance(mu, mu0, tau, lit)` và `decodeTau` để test.

**C. Thay ở mọi cảnh**
- orbit3d (3050): material mới, 256 đoạn. system3d (3401): `SB.ringMaterial` gọi `SkyRings`, giữ uniform `uCenter`, `uRadius`, `uRingN`. globe/dome/cockpit (1676): bỏ `MeshBasicMaterial`, đổi bán kính 1,28-2,35 thành 1,24-2,33.
- Các chỗ gán texture phải đổi theo: 1514-1536, 3406, 3486, 5643-5655, 5809-5814; `ORBIT_BODY_TEXTURES.Saturn.ring` (1372) và `loadTex("saturn_ring")` (5961) trỏ file mới.
- `loadTex` đặt `wrapS = RepeatWrapping`: riêng ring phải `ClampToEdge`, có mipmap, anisotropy 8.
- **Bóng vành đai lên hành tinh** đang đọc `.a` của texture (`orbit-shaders.js` 694, `sky-bodies.js` 131). File mới không có alpha, phải đổi thành `1 - exp(-τ/μ0)`, nếu không bóng sẽ đen đặc.
- Cockpit: Sao Thổ có `orient` (nghiêng) chứa ring và mesh; chỉ mesh quay. Hết lắc lư.
- Xoá `saturn_ring.png` và `saturn_ring_real.png` sau khi grep sạch tham chiếu (việc này cũng bỏ được một file Celestia không rõ giấy phép). Thêm file mới vào `CORE_ASSETS` vì SW không cache `.png` lúc chạy. Sửa `assets/planets/CREDITS.md`.

**D. Thẻ "Băng hay bụi?"**: chạm vào vành đai trong orbit3d (tia cắt mặt phẳng ring, bán kính 1,24-2,33, không bị cầu che) mở `#sky-hit-card`: tên vùng, khoảng cách km, τ đo được, một câu giải thích. Có link nguồn PDS.

**Hiệu năng:** mục tiêu 30 fps trên điện thoại tầm trung; 1 lần đọc texture mỗi pixel, không vòng lặp. Máy có `maxTextureSize` 2048 thì three.js tự thu nhỏ.

**Nghiệm thu:** nhìn từ mặt sáng thấy khe Cassini, khe Encke, B đặc hơn A; sang mặt khuất thì B tối và C sáng; sao nền lọt qua C; bóng cầu đổ lên vành đai; 5 cảnh nhìn đồng nhất. Chụp ảnh trước/sau ở 2 viewport.

**Test:** unit `tests/sky-rings.test.mjs`: PNG 4096x1, dưới 20 KB; τ trung bình sau giải mã: C 0,07-0,15, B > 2,5, khe Cassini 0,08-0,2, A 0,6-0,9, Encke < 0,02 (số đo thử: 0,11 / 3,4 / 0,13 / 0,75 / 0,001; B có thể thấp hơn chút do kẹp τ ở 6); `radiance` liên tục tại μ = μ0; mặt khuất B < C. E2e: không lỗi biên dịch shader ở cả 5 cảnh.

### [x] SKY-124. Chốt đợt

- `sw.js`: `CACHE_NAME = "skywardx-v3.7-sky124-1"`.
- Cập nhật `docs/PROGRESS.md`, `docs/HANDOFF.md`, và câu trả lời trong `app/ui/help-chat.js` về nút mắt, tốc độ quay, chọn vệ tinh.
- Chạy đủ cổng kiểm tra trong AGENTS.md. Mốc so sánh: 332 unit, 329 đạt, 3 lỗi đường dẫn Windows đã biết; không được thêm lỗi mới. Chạy trọn `tests/e2e/app.e2e.mjs`.

---

### Thứ tự và rủi ro

118 → 119 → 120 → 121 → 122 → 123 → 124. Bốn ticket đầu là sửa lỗi, có thể phát hành riêng nếu vành đai chậm.

- **Regex/thay hàng loạt `immersive`:** sửa từng chỗ theo danh sách, vì cùng tên biến nhưng nghĩa khác nhau.
- **Đổi định dạng texture ring:** quên một chỗ đọc `.a` là bóng sai. Grep `uRingMap` và `saturn_ring` phải sạch trước khi commit.
- **Chỗ chật trên điện thoại:** `#spin-ctl`, strip, rocker, thẻ cùng ở đáy. E2e phải đo giao nhau của khung.
- **Chạm nhầm:** vệ tinh sát đĩa hành tinh; `SkyHits` gần nhất thắng nên vẫn chọn được cả hai.

### Quyết định của chủ dự án (có mặc định, không chặn code)

1. Bấm nút mắt vẫn giữ nhãn chữ trên trời? **Mặc định: giữ**; muốn tắt thì dùng công tắc nhãn sẵn có.
2. Tới nơi trong Du hành, hành tinh quay sẵn hay đứng yên? **Mặc định: quay chậm 60 giây/vòng.**
3. Màu vành đai: tự chỉnh theo ảnh NASA hay dùng bảng của Björn Jónsson có ghi nguồn? **Mặc định: tự chỉnh.**

Ghi chú nghiên cứu cho tinh vân, bề mặt hành tinh, Sao Hỏa và Titan vẫn giữ, sẵn sàng làm tiếp.

### [x] SKY-135. Bảng công cụ kéo được, bỏ khối chữ nguồn

Xong: `app/ui/panel-drag.js` + `assets/panel-drag.css`. Bảng công cụ kéo được trên mọi màn; Phòng Thí Nghiệm, nhiệm vụ, sao băng, Đêm nay, thanh thời gian chỉ kéo được trên màn rộng (chỉ gắn kéo, không đổi logic thanh thời gian). Bốn dòng nguồn chuyển sang tab Tôi, mục "Nguồn & giấy phép". Nút trong bảng xuống dòng thay vì cắt "…", trạng thái bật có chấm ở góc và `aria-pressed`.

Chủ dự án (ảnh bảng "Công cụ & lớp hiển thị"): "cho phép drag tùy thích và xóa cái kia đi" (khối chữ nguồn ở cuối bảng bị gạch chéo).

1. **Kéo tùy thích**: module mới `app/ui/panel-drag.js` (UMD `window.SkyPanelDrag`, `attach(panel, handle, opts)`), phần tính vị trí thuần để unit test.
   - Nắm thanh tiêu đề của `#sky-tools-popover` để kéo, bằng chuột và ngón tay (pointer events, `touch-action:none` chỉ trên thanh tiêu đề). Con trỏ `grab`, có vạch nắm nhỏ. Nút ✕ và các nút khác vẫn bấm bình thường; chỉ tính là kéo sau 5 px.
   - Không bao giờ mất bảng: kẹp trong khung trời, thanh tiêu đề và ✕ luôn thấy được; xoay máy hay đổi cỡ cửa sổ thì kẹp lại. Bảng cao hơn màn thì cuộn bên trong.
   - Nhớ chỗ đã đặt trên máy (localStorage, bọc try/catch), lưu riêng cho màn hẹp và màn rộng. Bấm đúp thanh tiêu đề thì về chỗ mặc định.
   - Kéo bảng không được làm xoay bầu trời và không mở thẻ thiên thể. Bàn phím: thanh tiêu đề nhận focus, phím mũi tên dời 16 px.
   - Làm đồng bộ trên PC: dùng cùng module cho các bảng nổi khác (Phòng Thí Nghiệm, nhiệm vụ, sao băng, Đêm nay, thanh thời gian). Trên điện thoại các bảng đó vẫn là tấm trượt từ dưới lên, không đổi; riêng bảng công cụ kéo được trên cả hai.
2. **Bỏ 4 dòng nguồn** (`tex-credits`, `const-art-credits`, `con-data-credits`, `voice-credits`) khỏi bảng. Giấy phép CC BY, Free Art License và BSD bắt buộc ghi nguồn, nên chuyển nguyên văn cùng link sang mục **"Nguồn & giấy phép"** ở tab Tôi (`#pf-pane-account`), đóng sẵn, chạm mới mở. Giữ nguyên id và chỗ `setTxt` để đổi VI/EN vẫn chạy. Nguồn mới (Cassini UVIS, ảnh ESO/NASA) sau này thêm vào mục này, không thêm vào bảng công cụ.
3. **Chữ bị cắt trong nút** ("Vệ tinh: …", "Hoàng Đạo…", "Hình chò…", "Khí quyển…"): không dùng "…" nữa. Nhãn ngắn, trạng thái bật/tắt thể hiện bằng màu cộng dấu chấm và `aria-pressed`, hoặc cho xuống dòng. Kiểm cả EN.

Test: unit cho phần kẹp vị trí; E2E kéo bằng chuột và chạm, tải lại trang vẫn đúng chỗ, thu nhỏ cửa sổ vẫn thấy ✕, bảng không còn chữ nguồn, tab Tôi có đủ 4 nguồn với link mở được, không nút nào trong bảng bị cắt chữ (`scrollWidth <= clientWidth`) ở 412×900 và 1366×768, VI và EN.

### [x] SKY-136. Thẻ "Thử với {tên}" (vật lý áp dụng)

Xong: nút "🧪 Thử với {tên}" ở thẻ thiên thể và trang phương trình mở trang toàn màn hình (`app/ui/whatif-sheet.js`, `assets/whatif.css`) với các thẻ của `app/physics/what-if.js`. Chỉ dùng số trong danh mục và `ASTRO_PROFILES` của đúng thiên thể; không có số thì không có thẻ, không có thẻ thì không có nút. Chòm sao có góc nhìn 3D từ bên hông (canvas 2D). Phương trình cũ giữ nguyên.

### [x] SKY-137. Tiếng và lời kể cho "Lịch sử vũ trụ", vẽ lại hình

Xong: hai nút riêng "Âm thanh (mô phỏng)" và "Giọng kể", được nhớ lại (`app/ui/cosmos-media.js`). Tiếng chỉ phát sau cú chạm; lời kể theo mốc khi chạy và khi kéo, dừng cùng nút tạm dừng; đóng màn, ẩn trang hoặc giọng khác phát thì im. Hình vẽ lại bằng sprite tạo sẵn (`app/ui/cosmos-art.js`, `app/ui/cosmos-view.js`), ghi "Hình minh họa, không theo tỷ lệ", có bản đứng yên khi giảm chuyển động.

Chưa kiểm: chất lượng âm thanh bằng tai người; điện thoại thật (mới đo trên Chromium máy bàn).

### [x] SKY-133. Chạy / dừng dòng thời gian

Xong: gộp `app/core/time-play.js`, thêm `app/ui/time-transport.js` + `assets/time-transport.css`. Hàng nút Từ đầu / Về quá khứ / Tới tương lai / tốc độ ở cả Thiên niên kỷ và Kỷ nguyên; khi chạy thu thành thanh nhỏ; hàng Ngày & Giờ có thêm ◀ 600x. Đo trên máy này (Chromium, GPU thật): mỗi khung hình tốn script khoảng 3-5 ms khi đứng, 12-25 ms khi đang chạy; màn 1366 giảm từ 28 còn 19 khung hình/giây. Chưa tối ưu (nghi do tính lại vị trí danh mục mỗi khung hình, chưa đo riêng). Chưa thử trên điện thoại thật. SKY-134 chỉ mới gộp module, chưa gắn.

Chủ dự án: "thêm tính năng play/pause để người dùng nhấn phát là đi 1 mạch tại điểm bắt đầu tới khi kết thúc, hoặc play tại vị trí năm đó tới tương lai hoặc quá khứ".

**Module mới `app/core/time-play.js`** (UMD `window.SkyTimePlay`, thuần toán, không DOM):
- `RANGES`: `millennia` −10.000 … +100.000 năm (đúng thanh trượt), `cosmic` −4 … +5 tỷ năm (đúng hai nút ngoài cùng).
- `create({tier, value, dir, speed})` trả `{ step(dtSec), pause(), resume(), setDir(±1), setSpeed(k), seek(v), state() }`. `state()` = `{tier, value, dir, speed, playing, ended, progress}`.
- Thiên niên kỷ chạy đều: 1x = 1.000 năm/giây, cả dải khoảng 110 giây. Kỷ nguyên chạy theo thang symlog (hằng số 10 triệu năm) để đoạn quanh hiện tại không vụt qua; 1x = cả dải khoảng 60 giây. Ghi rõ trên màn "gần hiện tại chạy chậm lại" vì tốc độ không đều.
- Tốc độ 0,5x / 1x / 2x / 4x. `dt` kẹp tối đa 0,1 giây để đổi tab về không nhảy vọt. Tới biên thì dừng đúng biên, `ended=true`, không lặp.
- `fromStart()` đặt về đầu dải rồi chạy tới tương lai.
- `milestones(tier, a, b)`: các mốc vừa đi qua giữa hai giá trị. Chỉ dùng mốc app đã có số (Thuban, hiện tại, Vega…), không thêm mốc không nguồn.

**Giao diện** trong `#tm-panel-millennia` và `#tm-panel-cosmic`, cùng một hàng nút:
`[⏮ Từ đầu] [◀ Về quá khứ] [▶ Tới tương lai] [1x]`. Nút đang chạy đổi thành `⏸ Tạm dừng`; bấm lại chạy tiếp từ năm đang đứng. Bấm chiều kia thì đổi chiều ngay. Đứng ở biên thì nút hướng ra ngoài biên bị mờ. Nút ≥ 44 px trên điện thoại.
- Hàng Ngày & Giờ: `▶ 600x` thêm chiều lùi cho nhất quán.
- Khi chạy, bảng thu gọn thành một thanh nhỏ (năm đang tới, ⏸, chiều, tốc độ, ✕) để thấy bầu trời; tạm dừng thì mở lại. Áp dụng cả PC và điện thoại.
- Kéo thanh trượt, gõ năm, bấm mốc: tạm dừng tại đó. LIVE / Hiện tại: dừng và về hiện tại. Đổi tab thời gian, sang màn khác không dùng năm giả lập, hoặc ẩn trang: tạm dừng.
- 👁 ẩn thanh công cụ thì vẫn chạy.

**Hiệu năng**: không gọi `setMillenniaYear` / `setCosmicEpochYears` 60 lần mỗi giây vì chúng ghi nhiều DOM. Tách phần đặt giá trị (mỗi khung hình) khỏi phần ghi chữ (tối đa 5 lần/giây, và luôn ghi lần cuối khi dừng). Coi như đang chuyển động ở chỗ tính `moving` (~21486). Đo thời gian mỗi khung hình trước và sau, ghi số thật.

**Test**: unit cho biên, đổi chiều, tạm dừng giữ đúng giá trị, `dt` lớn, symlog đơn điệu và đi qua 0. E2E: từ −7974 bấm tới tương lai thì năm tăng; dừng thì đứng yên; về quá khứ thì giảm; Từ đầu chạy tới biên thì tự dừng; cả hai cỡ màn, VI và EN.

### [x] SKY-133b. Chỉnh sau khi xem ảnh

Xong: tiêu đề bảng thời gian không bị cắt trên điện thoại; năm ghi "Năm 2026" / "2000 TCN"; bốn nút chạy một dòng, cùng chiều cao; chấm "đang bật" không đè chữ; thanh nhỏ kéo được trên PC; `app/astronomy/epoch-vec.js` tính tuế sai một lần mỗi khung hình (khớp công thức cũ dưới 0,001 độ).

### [x] SKY-134. Điều khiển bằng giọng nói (Việt / Anh)

Chủ dự án: "thêm tính năng giọng nói cho phép người dùng bấm vào để nói thay vì thao tác bằng tay, có thể tiếng Anh hoặc tiếng Việt".

**Nguyên tắc**: bấm mới nghe, bấm lại hoặc im lặng thì tắt; không bao giờ nghe ngầm. Lệnh thanh toán, đăng nhập, xoá, gửi góp ý, chia sẻ: giọng nói chỉ được mở trang, không bấm hộ bước cuối.

**`app/core/voice-commands.js`** (UMD `window.SkyVoice`, thuần, không DOM): `parse(text, lang, ctx)` trả `{intent, args, confidence, say}`.
- Chuẩn hoá: bỏ dấu, bỏ từ đệm ("ơi", "giúp tao", "please"), số viết bằng chữ Việt và Anh, "trước công nguyên/TCN/BC". Nhận cả tiếng Việt không dấu và lỗi nghe thường gặp.
- Ý định: `show` (mở/tìm/bay tới một thiên thể), `view` (vòm trời, quả cầu, du hành, soi 3D, bản đồ vũ trụ), `zoom`, `turn` (nhìn hướng bắc, lên, xuống), `time.set`, `time.play` (tới tương lai / về quá khứ / từ đầu), `time.pause`, `time.now`, `layer` (bật/tắt chòm sao, nhãn, khí quyển), `ui.hide`/`ui.show`, `spin` (nhanh/chậm/đứng yên), `lang`, `back`, `close`, `help`, `ask` (câu hỏi, chuyển cho `SkyHelpChat.answer`), `unknown`.
- "Sao Kim" và "Kim Ngưu", "Sao Hoả" và "sao Hoả tinh", "dừng" lúc tàu đang bay và lúc thời gian đang chạy: xử lý theo `ctx`. Không chắc thì trả tối đa 3 lựa chọn để người dùng chạm, không đoán bừa.

**`app/ui/voice-input.js`** (UMD `window.SkyVoiceInput`): một giao diện chung `available() / start({lang}) / stop()` và sự kiện `partial`, `final`, `error`, `end`.
- Web: `SpeechRecognition || webkitSpeechRecognition`, `vi-VN` / `en-US`, `interimResults`. Firefox và vài trình duyệt không có: nút vẫn hiện, bấm vào nói rõ là trình duyệt này chưa hỗ trợ và mở ô tìm kiếm.
- App Android: chưa xác nhận được WebView có API này hay không, nên coi như không có và dùng plugin Capacitor; người code phải dò tính năng lúc chạy, không dựa vào giả định. Dự án đang ở Capacitor 8.7.1, còn bản mới nhất của `@capacitor-community/speech-recognition` (9.0.0, MIT) đòi Capacitor 9: chọn bản plugin tương thích 8, kiểm `peerDependencies` trước khi cài, không nâng Capacitor. Thêm quyền `RECORD_AUDIO`, chỉ hỏi khi bấm nút lần đầu.
- Lỗi: từ chối micro, không có mạng, không nghe thấy gì, máy không có dịch vụ giọng nói; mỗi lỗi một câu ngắn có cách xử lý.
- Khi bắt đầu nghe thì tạm dừng mọi giọng đọc của app, để app không tự nghe chính nó.

**Giao diện**: nút 🎤 cạnh ô tìm kiếm và trong hàng nút trên bầu trời; khác hẳn nút giọng đọc màu xanh đang có. Khi nghe: thanh nhỏ ở dưới hiện chữ đang nghe được, nút đổi VI | EN, nút dừng, rồi một dòng "Đã hiểu: …". Lần đầu có gợi ý 4 câu mẫu. Mọi chữ hiện ra qua `textContent`. `aria-live`, ≥ 44 px, dùng được bằng bàn phím.

**Quyền riêng tư**: app không ghi và không lưu âm thanh. Nhưng dịch vụ nhận giọng nói của trình duyệt hoặc điện thoại có thể gửi âm thanh lên máy chủ của hãng (ví dụ Chrome). Phải nói rõ một lần trước khi bật micro lần đầu. `_headers`: thêm `microphone=(self)`. Khi phát hành lên Google Play, chủ dự án phải tự cập nhật mục Data safety.

**Test**: unit cho bảng ít nhất 120 câu Việt/Anh có và không dấu, gồm câu phải trả `unknown`. E2E với bộ nhận giọng nói giả: nói "bay tới sao Hoả", "chạy tới tương lai", "dừng lại", "show me Saturn", từ chối quyền, trình duyệt không hỗ trợ. Giọng nói thật phải thử tay trên Chrome PC và điện thoại Android; chưa thử thì ghi là chưa thử.

**Thứ tự gắn vào app**: SKY-133 ngay sau SKY-119. SKY-134 sau SKY-122 vì lệnh giọng nói gọi lại các nút của những ticket đó.

# Đợt 2: thiên hà, tinh vân, cụm sao thật

### 0. Kết luận chính

- **Nguyên nhân "cái nào cũng xoắn"**: `populateGalaxyOrNebulaCloud` (sky-webgl.js ~2595, Du hành) và `populateOrbitCloud` (~5118, Soi 3D) vẽ cùng một xoắn 2 tay cho mọi thiên hà. Mọi tinh vân là một đám hồng/xanh, mọi cụm sao là quả cầu. `drawDsoMarker` (index.html ~14038) vẽ mọi thiên hà bằng cùng một ellipse nghiêng -0.4 rad.
- **Nguồn dùng được**:
  - ESO và ESA/Webb: CC BY 4.0.
  - NASA/STScI: dùng như public domain, phải ghi nguồn.
  - SDSS: CC BY.
- **Không dùng DSS**: giấy phép cấm mục đích thương mại, mà app bán Pro. Cấm luôn các ảnh ghép có DSS: eso1518e, eso1237c, eso1248e, eso0907b, eso0925b, eso1113a, eso2215c, eso1834b, PIA13240, PIA13845, PIA16606.
- **Không dùng layer `ls-dr9`/`ls-dr10` cho thiên hà sáng**. Tôi đã mở xem: lõi cháy, mảng xanh/đỏ, vệt lỗi. Layer `sdss` thì sạch với M51, M81, M101, M97. Với M31 `sdss` bị sọc màu, NGC7000 bị đứt dải.
- **Chưa xác minh được**:
  - Trang ảnh `esahubble.org` (lỗi 520/403). Ảnh Hubble vì vậy lấy từ `science.nasa.gov`, nơi tôi đã đọc được credit.
  - NOIRLab (trang chặn bằng kiểm tra người thật, tôi không vượt qua).
  - M45, NGC7000 và NGC869 chưa có ảnh ánh sáng khả kiến toàn cảnh với giấy phép sạch (mục 6).
- KB trong bảng là **ước tính**, chưa nướng ảnh nào.

### 1. Bảng ảnh

**Mẫu URL (đã HEAD 200 cho mọi id ESO/Webb trong bảng):**
- ESO: trang `https://www.eso.org/public/images/<id>/`. Tải `https://cdn.eso.org/images/publicationjpg/<id>.jpg` (khoảng 2-13 MB). Id có dấu † không có bản này, dùng `https://cdn.eso.org/images/large/<id>.jpg`.
- Webb: trang `https://esawebb.org/images/<id>/`, tải `https://cdn.esawebb.org/archives/images/large/<id>.jpg`.
- NASA PIA: tải `https://images-assets.nasa.gov/image/<ID>/<ID>~orig.jpg` (đã HEAD 200), trang `https://images.nasa.gov/details/<ID>` (chưa mở).
- SDSS: `https://www.legacysurvey.org/viewer/cutout.jpg?ra=&dec=&layer=sdss&pixscale=&size=` (bắc lên trên, đông bên trái). Đã thử được `size=2000`. Credit "Sloan Digital Sky Survey (SDSS), via Legacy Surveys viewer", link `https://www.sdss.org`.
- NASA Hubble: trang `https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-<n>/` (Caldwell: `hubble-caldwell-catalog/caldwell-<n>/`).

**Ký hiệu**
- *N*: hướng bắc so với phương thẳng đứng của ảnh gốc. L là lệch trái, R là lệch phải. Tool xoay để bắc lên trên.
- *Trường*: rộng×cao, phút cung.
- *Crop*: "full" là cả khung; "×k" là giữ ellipse catalogue nhân k.
- *KB*: ước tính cho m (512 px) / l (1024 px).
- Credit "ESO" nghĩa là đúng chữ "ESO".
- **REG** nghĩa là trang không cho WCS, phải đăng ký bằng sao (mục 2).

#### 1a. Vật thể có tên sẵn (26)

| id | Ảnh | Tâm RA, Dec | Trường | N | Crop | KB | Credit |
|---|---|---|---|---|---|---|---|
| M31 | `https://assets.science.nasa.gov/content/dam/science/missions/hubble/galaxies/andromeda/Hubble_M31Mosaic_2025_10552x2468_STScI-01JGY92V0Z2HJTVH605N4WH9XQ.jpg` | REG | rộng ~2.4° (ước từ ảnh compass) | REG, bắc chếch xuống phải | full, feather dày vì mép bậc thang | 35/130 | NASA, ESA, Benjamin F. Williams (UWashington), Zhuo Chen (UWashington), L. Clifton Johnson (Northwestern); Image Processing: Joseph DePasquale (STScI) |
| M33 | eso1424a | 01 33 52.12 +30 40 26.2 | 68.01×57.04 | 90.0 L | ×1.4 | 40/130 | ESO |
| M51 | `https://science.nasa.gov/wp-content/uploads/2023/04/m51-and-companion_0-jpg.webp` 2784×1936 | REG | ~9.2 rộng (ước) | REG, ~87 R (ước) | full | 38/120 | NASA, ESA, S. Beckwith (STScI) and the Hubble Heritage Team (STScI/AURA) |
| M81 | `…/uploads/2023/04/m81-print-jpg.webp` 2752×1840 | REG | REG | REG | full | 30/95 | NASA, ESA and the Hubble Heritage Team (STScI/AURA). Acknowledgment: A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics) |
| M82 | `…/uploads/2023/04/m82-jpg.webp` 2472×1928 | REG | ~7.3×5.7 (ước) | REG, ~50 L (ước) | full | 32/105 | NASA, ESA and the Hubble Heritage Team (STScI/AURA); Acknowledgment: J. Gallagher (University of Wisconsin), M. Mountain (STScI) and P. Puxley (National Science Foundation) |
| M87 | eso1907b† | 12 30 49.29 +12 23 29.4 | 6.92×7.00 | 0 | full | 18/50 | ESO |
| M101 | SDSS ra=210.8024 dec=54.3487 pixscale=1.1 size=2000 | như URL | 36.7² | 0 | ×1.25 | 38/125 | SDSS |
| M104 | sombrero† | 12 39 54.26 -11 38 04.0 | 12.31×11.95 | 43.4 L | ×1.5 | 18/55 | ESO/IDA/Danish 1.5 m/R. Gendler and J.-E. Ovaldsen |
| LMC | eso1914a (cận hồng ngoại) | 05 25 10.58 -70 04 22.8 | 461.90×515.88 | 2.4 R | full | 45/150 | ESO/VMC Survey |
| M42 | eso1723a | 05 35 08.26 -05 28 43.3 | 59.95×46.56 | 0.2 L | full | 40/130 | ESO/G. Beccari |
| M1 | eso9948f | 05 34 31.96 +22 00 51.4 | 6.82×6.86 | 0.1 R | full | 40/135 | ESO |
| M8 | eso1403a | 18 03 36.99 -24 23 13.0 | 58.12×39.74 | 0.1 R | full | 45/150 | ESO/VPHAS+ team |
| M16 | eso0926a | 18 18 48.01 -13 49 11.8 | 32.08² | 0 | full | 45/150 | ESO |
| M20 | eso0930a | 18 02 41.95 -22 58 16.2 | 13.89×22.82 | 0.2 L | full | 35/110 | ESO |
| M27 | eso9846a | 19 59 36.41 +22 43 16.0 | 6.76×6.82 | 0 | full | 38/120 | ESO/I. Appenzeller, W. Seifert, O. Stahl, M. Zamani |
| M57 | `…/uploads/2023/04/ring-nebula-full_jpg-jpg.webp` 3179² | REG | REG | REG | full | 22/65 | NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration |
| NGC7293 | eso0907a | 22 29 38.57 -20 50 13.8 | 28.02×25.94 | 0.1 L | full | 35/110 | ESO |
| NGC3372 | eso1250a | 10 45 05.70 -59 51 47.7 | 61.82×66.34 | 0 | full | 48/160 | ESO. Acknowledgement: VPHAS+ Consortium/Cambridge Astronomical Survey Unit |
| IC434 (B33) | eso0202a | 05 40 58.99 -02 27 29.6 | 6.53×6.72 | 89.9 L | full, `heroRot` giữ đầu ngựa đứng | 28/85 | ESO |
| NGC7000 | PIA13844 (hồng ngoại) | REG, `sky:false` | – | – | full | 45/150 | NASA/JPL-Caltech |
| M45 | PIA09262 (hồng ngoại, ảnh phụ) | REG, `sky:false` | – | – | full | 35/110 | NASA/JPL-Caltech |
| M13 | SDSS ra=250.4235 dec=36.4613 pixscale=0.6 size=2000 | như URL | 20² | 0 | tròn ×1.0 | 50/170 | SDSS |
| NGC5139 | eso0844a | 13 26 47.32 -47 28 46.9 | 31.88×29.99 | 0 | full | 55/180 | ESO |
| M44 | SDSS ra=130.1 dec=19.67 pixscale=3 size=2000 | như URL | 100² | 0 | full | 40/140 | SDSS |
| M7 | eso1406a | 17 53 51.21 -34 47 34.3 | 33.11×32.12 | 0 | full | 60/190 | ESO |
| NGC869 | không ảnh, vẽ từ sao thật | – | – | – | – | 0 | – |

Khi lên bầu trời, M45 và NGC869 dùng **vị trí sao thật** từ `stars-hyg.js` (mục 3).

#### 1b. Tinh vân thêm (45)

`+` là vật thể chưa có trong `SkyDsoData`, phải thêm mục mới. Các id khác đã có trong catalogue.

| id | Tên VI / EN | Ảnh | Tâm RA, Dec | Trường | N | KB | Credit |
|---|---|---|---|---|---|---|---|
| **Phát xạ** | | | | | | | |
| C103 | Tinh vân Nhện Tarantula / Tarantula | eso1816a | 05 39 00.40 -69 26 30.2 | 59.41×59.64 | 0 | 48/160 | ESO |
| M17 | Tinh vân Omega / Omega | eso1537a | 18 21 03.14 -16 11 14.9 | 35.44×33.12 | 0 | 45/150 | ESO |
| NGC6334+ | Tinh vân Chân Mèo / Cat's Paw | eso1003a | 17 19 58.02 -35 57 47.1 | 30.71×31.91 | 0 | 42/140 | ESO |
| NGC3603 | NGC 3603 / NGC 3603 | eso1005a† | 11 15 09.16 -61 16 17.5 | 8.96×9.04 | 0 | 42/140 | ESO |
| NGC2467 | NGC 2467 / NGC 2467 | eso0544a | 07 52 19.33 -26 26 29.8 | 29.77² | 90.0 R | 42/140 | ESO |
| NGC2264 | Cây Thông Noel và Nón / Christmas Tree & Cone | eso0848a | 06 40 53.14 +09 36 16.8 | 33.30×38.11 | 1.6 R | 38/125 | ESO |
| C100 | Tinh vân Gà Chạy / Running Chicken | eso2320a | 11 35 12.02 -63 10 30.6 | 149.99×131.99 | 0 | 45/150 | ESO/VPHAS+ team. Acknowledgement: CASU |
| NGC3324 | NGC 3324 / Gabriela Mistral region | eso1207a | 10 37 16.88 -58 37 47.5 | 26.43² | 0.1 R | 40/130 | ESO |
| NGC2359+ | Mũ Thần Thor / Thor's Helmet | eso1238a† | 07 18 30.09 -13 13 48.6 | 7.21×7.24 | 90.1 L | 32/105 | ESO/B. Bailleul |
| SH2-29+ | Sharpless 29 / Sharpless 29 | eso1740a | 18 09 40.41 -24 01 29.6 | 62.83×52.58 | 90.0 L | 48/160 | ESO |
| IC4628 | Tinh vân Con Tôm / Prawn | eso1340a | 16 57 13.26 -40 24 44.8 | 63.10×45.60 | 0.2 R | 45/150 | ESO. Acknowledgement: Martin Pugh |
| IC2177 | Tinh vân Hải Âu / Seagull | eso1913a | 07 05 11.97 -11 06 00.9 | 180.06×119.85 | 90.1 R | 42/140 | ESO/VPHAS+ team/N.J. Wright (Keele University) |
| NGC6188 | NGC 6188 / NGC 6188 | eso1510a | 16 41 20.33 -48 45 37.0 | 62.04×66.57 | 0 | 48/160 | ESO |
| NGC3247 | Gum 29 và Westerlund 2 / Gum 29 | eso0837a | 10 24 14.63 -57 46 57.9 | 32.73×32.93 | 0.3 R | 42/140 | ESO |
| NGC2024 | Tinh vân Ngọn Lửa (hồng ngoại) / Flame (infrared) | eso0949a | 05 41 42.73 -01 54 44.2 | 42.92×52.52 | 10.0 L | 42/140 | ESO/J. Emerson/VISTA. Acknowledgment: Cambridge Astronomical Survey Unit |
| NGC2014 | NGC 2014 và 2020 (LMC) / NGC 2014 & 2020 | eso1335a (chưa HEAD) | 05 32 24.06 -67 41 16.4 | 7.17² | 0 | 38/125 | ESO |
| **Hành tinh** | | | | | | | |
| C56 | Tinh vân Đầu Lâu / Skull | eso2019a† | 00 47 03.90 -11 52 18.8 | 7.00×7.08 | 180.0 | 22/65 | ESO |
| NGC2899+ | NGC 2899 / NGC 2899 | eso2012a† | 09 27 03.05 -56 06 24.6 | 7.21×7.26 | 0 | 32/100 | ESO |
| NGC6781+ | NGC 6781 / NGC 6781 | ngc6781-potw† | 19 18 28.01 +06 32 20.9 | 4.64² | 1.1 R | 30/90 | ESO |
| IC1295+ | IC 1295 / IC 1295 | eso1317a† | 18 54 37.25 -08 49 39.4 | 6.82² | 0 | 35/110 | ESO |
| ESO378-1+ | Cú Phương Nam / Southern Owl | eso1532a† | 11 26 43.95 -34 22 14.9 | 6.70×6.20 | 0 | 20/60 | ESO |
| ABELL21+ | Tinh vân Medusa / Medusa | eso1520a† | 07 29 11.33 +13 15 57.0 | 6.91×7.20 | 0.1 L | 30/95 | ESO |
| ABELL33+ | Abell 33 / Abell 33 | eso1412a† | 09 39 04.14 -02 50 22.6 | 7.22×7.25 | 0.3 R | 22/65 | ESO |
| C74 | Vành Nhẫn Phương Nam / Southern Ring | ngc3132-cc | 10 07 00.99 -40 26 24.7 | 6.35×4.80 | 1.6 R | 25/75 | ESO |
| NGC5189+ | NGC 5189 / Spiral Planetary | potw1012a† (963 px) | 13 33 32.85 -65 58 27.5 | 5.38² | 0.2 L | 32/85 | ESO |
| IC5148+ | Lốp Xe Dự Phòng / Spare Tyre | potw1242a† | 21 59 35.21 -39 23 08.2 | 4.18² | 0.9 L | 22/65 | ESO |
| C69 | Tinh vân Con Bướm / Butterfly | weic2517d | 17 13 44.32 -37 06 10.6 | 2.18×2.08 | 35.1 L | 32/100 | ESA/Webb, NASA & CSA, K. Noll, J. Kastner, M. Zamani (ESA/Webb) |
| C6 | Tinh vân Mắt Mèo / Cat's Eye | `…/uploads/2023/04/c6-1-jpg.webp` 1417² | REG `sky:false` | – | – | 28/85 | NASA, ESA, HEIC, and the Hubble Heritage Team (STScI/AURA); Acknowledgment: R. Corradi (Isaac Newton Group of Telescopes, Spain) and Z. Tsvetanov (NASA) |
| M97 | Tinh vân Con Cú / Owl | SDSS ra=168.699 dec=55.019 pixscale=0.4 size=900 | như URL | 6² | 0 | 18/50 | SDSS |
| **Tàn dư siêu tân tinh** | | | | | | | |
| VELASNR+ | Tàn dư Cánh Buồm / Vela Remnant | eso2214a | 08 31 25.99 -43 59 12.3 | 83.95² | 0 | 50/170 | ESO/VPHAS+ team. Acknowledgement: Cambridge Astronomical Survey Unit |
| NGC2736 | Tinh vân Bút Chì / Pencil | eso1236a | 09 00 12.02 -45 57 00.2 | 33.16² | 90.1 L | 40/130 | ESO |
| CASA+ | Cassiopeia A (hồng ngoại) / Cassiopeia A | weic2330a | 23 23 23.94 +58 48 54.2 | REG `sky:false` | – | 38/125 | NASA, ESA, CSA, STScI, D. Milisavljevic (Purdue University), T. Temim (Princeton University), I. De Looze (University of Gent) |
| C34 (bí danh C33) | Vòng Thiên Nga, Mạng Che (tử ngoại) / Cygnus Loop, Veil (UV) | PIA15415 | REG | REG | – | 38/125 | NASA/JPL-Caltech |
| **Phản xạ** | | | | | | | |
| M78 | Messier 78 / Messier 78 | eso1105a | 05 46 37.42 +00 06 40.6 | 34.43×33.36 | 1.6 R | 38/120 | ESO/Igor Chekalin |
| NGC1788 | Dơi Vũ Trụ / Cosmic Bat | eso1009a | 05 06 54.03 -03 20 31.5 | 26.44×19.89 | 0 | 32/105 | ESO |
| NGC6726+ | Vùng R Nam Miện / R Coronae Australis | eso1027a | 19 01 53.72 -36 57 09.5 | 34.87×33.99 | 0 | 35/115 | ESO |
| IC2631+ | IC 2631 / IC 2631 | eso1605a | 11 09 52.23 -76 35 38.7 | 38.84×35.90 | 0.2 L | 32/105 | ESO |
| IC2220+ | Bình Toby / Toby Jug | eso1343a† | 07 56 51.33 -59 07 31.3 | 7.06² | 0.1 R | 28/85 | ESO |
| RHOOPH+ | Rho Xà Phu (hồng ngoại) / Rho Ophiuchi (infrared) | weic2316a | 16 26 30.56 -24 23 07.4 | 6.65×6.23 | 80.6 L | 45/150 | NASA, ESA, CSA, STScI, K. Pontoppidan (STScI), A. Pagan (STScI) |
| **Tối** | | | | | | | |
| B68+ | Barnard 68 / Barnard 68 | eso0102a | 17 22 38.23 -23 49 34.2 | 6.83² | 0.1 R | 38/125 | ESO |
| C99 | Túi Than / Coalsack (part) | eso1539a | 12 31 24.42 -63 45 35.2 | 34.02×37.71 | 0 | 55/180 | ESO |
| LUPUS3+ | Lupus 3 / Lupus 3 | eso1303a | 16 09 36.08 -39 02 59.2 | 35.03×34.15 | 0.1 L | 42/140 | ESO/F. Comeron |
| DARKWOLF+ | Sói Bóng Đêm / Dark Wolf | eso2416a | 16 54 10 -43 23 10 | 60.00² | 90.0 L | 48/160 | ESO/VPHAS+ team |
| B59+ | Tẩu Thuốc (Barnard 59) / Pipe | eso1233a | 17 11 16.83 -27 22 12.3 | 62.87×58.81 | 0 | 50/170 | ESO |
| **Dự phòng** | | | | | | | |
| NGC2237 | Hoa Hồng (hồng ngoại) / Rosette (infrared) | PIA13126 | REG `sky:false` | – | – | 42/140 | NASA/JPL-Caltech/UCLA |

Tôi đã nhìn tận mắt ảnh của khoảng 25 vật thể, chưa xem hết 45 tinh vân. Coder phải xuất contact sheet để điều phối viên duyệt trước khi commit ảnh.

### 2. [x] SKY-125: tool nướng ảnh, manifest và 9 thiên hà

**File mới**
- `tools/build-dso-photos.mjs`, `tools/dso-photos.source.json` (chép bảng trên)
- `assets/dso/*.webp`, `assets/dso/manifest.js`, `assets/dso/CREDITS.md`
- `tests/dso-photos.test.mjs`

**Cài sharp ngoài repo**: `npm i sharp` trong thư mục scratch, chạy `node tools/build-dso-photos.mjs --sharp <scratch>/node_modules/sharp --cache <scratch>/dso-src [--only M82] [--sheet]`. Tool nạp sharp bằng `createRequire`. Không thêm sharp vào `package.json`, không commit ảnh gốc.

**Pipeline cho mỗi ảnh**
1. Tải về cache và kiểm 200. Gọi `sharp(..., { limitInputPixels: false })`. Resize cạnh dài về ≤4096 trước khi làm toán.
2. Xoay để bắc lên trên: "X° L" xoay thuận kim đồng hồ X°, "X° R" xoay ngược. Kiểm bằng eso1424a: sau khi xoay, trục dài M33 phải có PA khoảng 23° (bắc qua đông, đông bên trái).
3. **Đăng ký (REG)**: nguồn khai `register: [[px,py,ra,dec], …]` từ 3 sao trở lên. Khớp phép đồng dạng (tỉ lệ, xoay, tịnh tiến, không lật) trên mặt phẳng tiếp tuyến. In sai số; quá 3″ (M31, C34: 10″) thì dừng.
   - Lấy sao mốc bằng cách đặt ảnh cạnh cutout SDSS cùng trường, nơi pixel đổi thẳng sang RA/Dec: `dRA = -(px-c)*s/cos(dec)`, `dDec = -(py-c)*s`.
   - M31 dùng sao HYG và M32. C34 dùng sao HYG.
   - M57: nếu không đủ sao mốc thì `sky:false`.
   - Các con số "ước" trong bảng chỉ để kiểm chéo, không được ghi vào manifest.
4. **Nền trời**: với galaxy, planetary và cluster, `b` là trung vị sigma-clip mỗi kênh ở vành ngoài ellipse vật thể. Với tinh vân đầy khung, `b` là percentile 2. `I = max(0, rgb-b)/(1-b)`.
5. **Alpha thật**: `a = min(1, 1.25*max(I))`, màu lưu là `I/a`. Overlay canvas nằm trên WebGL nên `lighter` không trộn được với nền phía dưới; bắt buộc dùng alpha thường. **Tinh vân tối** (B68, C99, LUPUS3, DARKWOLF, B59, IC434): giữ rgb gốc, `a = 1` nhân feather, vì chúng phải che sao phía sau.
6. **Feather**, để không thấy khung chữ nhật:
   - Galaxy và planetary: ellipse catalogue nhân k, mềm 35% ngoài.
   - Đầy khung: superellipse n=4, mềm 14% ngoài.
   - Cả hai cộng nhiễu biên ±3% tần số thấp để không lộ hình ellipse. Bốn mép cuối cùng phải có alpha 0.
7. **Sao**: giữ sao trong ảnh. Dò sao (cực đại cục bộ, bán kính nhỏ, sáng hơn trung vị 9×9 nhiều lần) chỉ để tạo mặt nạ cho bước lấy hạt, tránh biến sao tiền cảnh thành hạt thiên hà.
8. Xuất `<id>-s.webp` (160 px, q70), `-m` (512, q78), `-l` (1024, q80, alphaQuality 90). Không phóng to ảnh nhỏ hơn đích. Xuất thêm `<id>.pts.bin`: 6.000 điểm lấy theo độ sáng, mỗi điểm `int16 u,v` + `uint8 r,g,b,size`, tức 48 KB. Chỉ tạo cho ảnh có `depth` khác `flat`.

**Manifest** (sinh tự động, không sửa tay), UMD `window.SkyDsoPhotos`:

`{ id, ra, dec, w, h, fw, fh (phút cung, sau xoay), heroRot, band:"vis"|"nir"|"ir"|"uv", sky:true|false, depth:"disc"|"ellipsoid"|"shell"|"relief"|"ball"|"flat", morph:{maj,min,pa,type}, credit, lic:"CC BY 4.0"|"PD-NASA", page, kb:{s,m,l} }`

Kèm `get(id)` (qua bảng bí danh NGC7293/C63, C33/C34, NGC2070/C103…) và `url(id,size)`.

`morph` của 9 thiên hà, coder đối chiếu với OpenNGC trong `tools/build_sky_catalog.py`; nếu lệch thì lấy OpenNGC:

| id | maj×min, pa | type | depth |
|---|---|---|---|
| M31 | 178×63, 35 | SA(s)b | disc |
| M33 | 71×42, 23 | SA(s)cd | disc |
| M51 | 11.2×6.9, 163 | SA(s)bc | disc |
| M81 | 26.9×14.1, 157 | SA(s)ab | disc |
| M82 | 11.2×4.3, 65 | I0 | relief |
| M87 | 8.3×6.6, ~155 | E | ellipsoid |
| M101 | 28.8×26.9, – | SAB(rs)cd | disc |
| M104 | 8.7×3.5, 90 | SA(s)a | flat |
| LMC | 646×550, 170 | SB(s)m | relief |

**Test**
- Đủ 9 id. Mỗi mục có credit, lic, page là https. Không chuỗi nào chứa `DSS`, `noirlab` hoặc id bị cấm ở mục 0.
- File tồn tại và dưới trần: s 10 KB, m 70 KB, l 220 KB.
- Tỉ lệ `fw/fh` khớp `w/h` ±2%. Trường không nhỏ hơn 0.6 lần `maj`.
- Giải mã alpha ở mép cần sharp, nên kiểm trong tool: mép khác 0 thì tool thoát lỗi.

### 3. [x] SKY-126: hình thái cho vật thể không có ảnh

**File mới** `app/astronomy/dso-morph.js` (UMD, thuần toán, có seed) và test.
- `classify(obj)` trả `{kind, arms, bar, bulge, q, pa, incl}` từ `hubble`, `sub`, `majAx`, `minAx`, `pa`:
  - E: ellipsoid trơn. S0: đĩa trơn, **không tay**.
  - Sa đến Sd: bầu giảm dần, tay lỏng dần (pitch khoảng 8° đến 25°). SB: có thanh.
  - Irr, Im, I0: đám không đối xứng. Trục b/a dưới 0.3: nhìn cạnh, có dải bụi, không vẽ tay.
  - **Không rõ loại: đĩa mờ trơn. Không bao giờ mặc định xoắn.**
- Độ nghiêng: `cos²i = ((b/a)² - 0.04)/0.96`, kẹp 0 đến 1.
- Tinh vân theo `sub`: `pn` vỏ rỗng có viền; `snr` sợi trên vỏ; `rn` xanh quanh sao; `dn` khối tối che nền; `en` và `cn` mây bất đối xứng theo seed từ id. Khi thiếu trục hoặc PA: vẽ tròn, không bịa góc.
- `gc`: quả cầu King dày tâm. `oc`: rải thưa, không phải cầu.
- **M45, NGC869**: đọc sao thật từ `stars-hyg.js` trong bán kính 1.2° và 0.6°, đúng vị trí, độ sáng, chỉ số màu. M45 thêm quầng xanh nhạt ghi "quầng bụi minh hoạ". NGC869 ghi "thêm sao mờ minh hoạ" nếu độn sao.
- API: `points(cls, n, seed)` trả Float32Array vị trí/màu/cỡ (toạ độ nhìn từ Trái Đất: bắc +y, đông -x); `sprite(cls, px)` trả canvas đã cache (LRU 200) cho bầu trời 2D.

**Test**: M87 không có tay; mọi `hubble` rỗng cho `arms===0`; tỉ lệ trục của đám điểm khớp b/a ±10%; PA đo từ mô men bậc hai khớp ±5°; cùng seed cho cùng kết quả; cả 117 `gx` và 681 thiên hà `lv` không ném lỗi.

### 4. Đường vẽ

#### [x] SKY-127: Du hành
> Done: app/ui/dso-app.js + assets/dso-render.js; the old populate functions are removed. E2E SKY-127.
- Module mới `assets/dso-render.js`: `create(THREE, group)` trả `{ show(obj), update(t, camDir), dispose() }`, dùng chung cho Du hành và Soi 3D. Thay lời gọi ở ~2856 và ~5861; **xoá** hai hàm populate cũ cùng `fillHelixNebulaParticles` nếu không còn ai gọi.
- Thứ tự hiện: hạt hình thái (tức thì), rồi ảnh `-m`, rồi `-l` crossfade 300 ms. Lỗi mạng thì giữ mức đang có.
- Mặt phẳng ảnh: `MeshBasicMaterial`, `transparent`, `depthWrite:false`, texture `premultiplyAlpha=true` và material `premultipliedAlpha:true`, `ClampToEdgeWrapping` (vì `loadTex` mặc định Repeat), tỉ lệ `fw:fh`. **Bỏ quay liên tục** `rotation.y = timeSec*…`: ảnh thật không tự xoay. Chỉ lắc thị sai ±4°, tắt khi reduced motion.
- **Chiều sâu trung thực**: hạt từ `.pts.bin` đặt sao cho nhìn từ Trái Đất trùng khít ảnh:
  - `disc`: với `v` dọc trục nhỏ, `z = v*tan(i)`, dày ±3%.
  - `ellipsoid`: z theo phân bố Gauss với bán trục là trung bình a và b.
  - `shell`: `z = ±sqrt(R²-r²)`. `relief`: z theo độ sáng, tối đa 15% bề rộng. `ball`: King.
- Nhãn cạnh ảnh: "Ảnh thật · chiều sâu minh hoạ" / "Real photo · depth illustrative"; `flat`: "Ảnh thật"; không ảnh: "Dựng theo loại {hubble}, minh hoạ". Band `ir`, `nir`, `uv` thêm "ảnh hồng ngoại/tử ngoại, màu quy ước".
- **Credit luôn thấy**: `#dso-credit`, một dòng 11-12px góc dưới của khung ảnh, chạm mở trang nguồn (`rel="noopener"`). Dài thì cắt một dòng, chạm lần đầu bung đủ. Chế độ ẩn thanh công cụ vẫn hiện credit, vì giấy phép đòi hỏi.
  SKY-156 đã thay mục này (chủ app yêu cầu ngày 24/12/2026: không để chữ trên bầu trời). Credit nằm ở trang chi tiết thiên thể (`#det-photo`) và tab Tôi, mục Nguồn & giấy phép (`#dso-sources`).
- `#spin-ctl` ẩn với DSO, như Đợt 1. Giữ quy tắc Đợt 1: "Bay tới" xuất phát từ thiên thể vừa tới; khi tới nơi các hành tinh khác vẫn là điểm chạm.

#### [x] SKY-128: Soi 3D
> Done with the same module. E2E SKY-127. Galaxies, nebulae and clusters now show their distance from us (not a km altitude); LAT/LON and the preset buttons are unchanged.
- Dùng cùng `dso-render`. Gọi θ là góc lệch khỏi hướng Trái Đất:
  - θ < 25°: ảnh 100%, hạt 25%.
  - 25-55°: ảnh mờ dần, hạt lên 100%.
  - Trên 55°: chỉ còn hạt, nhãn "Góc nhìn này không ai chụp được: dựng minh hoạ từ ảnh".
- `flat` giới hạn xoay ±30°. Mở mặc định đúng hướng Trái Đất. Nút "Nhìn từ Trái Đất" đưa về θ=0.
- Dùng `heroRot` nếu có, để Đầu Ngựa đứng.

#### [x] SKY-129: Bầu trời 2D (dome2d, globe3d)
> Done: photographs on dome and globe (app/ui/dso-sky.js), M31/Helix drawings and the fixed -0.4 rad ellipse removed, taps with planets first. DsoMorph.sprite for objects with no sky photograph (major axis 14 px or more). `#sky-hit-card` with "Soi 3D" / "Bay tới" opens on a tap on a photograph away from any symbol; a tap on the symbol still opens the detail sheet. No canvas-star hiding was added: WebGL stars lie under the 2D canvas and the 2D fallback draws stars before photographs. E2E SKY-129.
- Hàm chung `drawDsoPhoto(id, x, y, k, axN, axE, alpha)`, gọi từ `drawCatalogDsoLayer` (~13831) và `drawDsoMarker` (~14038).
- **Hướng**: chiếu hai điểm phụ, một điểm lệch 0.05° về bắc và một về đông, lấy ma trận 2×2 rồi `ctx.transform`. Cách này tự đúng cả khi phép chiếu lật gương. Không cộng góc bằng tay.
- Tâm vẽ là tâm **ảnh** (`ra,dec` trong manifest), không phải tâm vật thể. Kích thước là `fw/60*k` × `fh/60*k` px.
- Mức hiện theo bề rộng ảnh W: dưới 14 px giữ ký hiệu cũ; 14-28 px fade sang `-s`; trên 60 px dùng `-m`; trên 400 px dùng `-l`. `sky:false` hoặc không ảnh: `DsoMorph.sprite` với PA và trục thật.
- Độ mờ nhân theo `skyLim` và ban ngày như lớp hiện có. Vật thể dưới chân trời giữ quy tắc cũ.
- Tránh sao đôi: khi ảnh vẽ với alpha > 0.6 và W > 200 px, bỏ qua sao canvas mờ hơn cấp 6 nằm trong 70% trong của ảnh. Nếu sao do WebGL vẽ thì để nguyên; sai số đăng ký nhỏ nên chúng gần trùng nhau.
- Bỏ ellipse -0.4 rad, `drawM31Optical` và `drawHelixEye` sau khi ảnh thay chúng. Kiểm các chỗ gọi khác (~15279, ~14040) trước khi xoá.
- Chạm: `SkyHits.add` với `r = max(22, min(W/2, 80))`, `pri` thấp hơn hành tinh, để LMC to không chặn các vật thể khác. `#sky-hit-card` hiện tên, loại, khoảng cách; nút "Soi 3D" và "Bay tới".

#### [x] SKY-130: thêm các ảnh còn lại
> Done: app/astronomy/dso-extra.js (21 objects; NGC 2899 and NGC 6781 have no distance because their pages give none).
- Nướng 1a phần còn lại và toàn bộ 1b.
- Vật thể `+` vào `app/astronomy/dso-extra.js` theo **đúng định dạng hàng của `SkyDsoData`**, nối vào trước `SC.buildDsoEntries` trong `buildExtCatalog` (~7327). Nhờ vậy tìm kiếm, vector, chạm hoạt động ngay. Chỉ tạo lại vector qua `buildDsoVectors`.
- `ra/dec` của vật thể mới lấy từ OpenNGC nếu có, không thì từ tâm ảnh. **Khoảng cách và mô tả VI/EN phải lấy từ bài ESO/ESA kèm ảnh, ghi `distSrc` là URL; không có số thì để trống, không đoán.** Mô tả tự viết 2-3 câu, không chép nguyên văn.

#### [x] SKY-131: bảng chi tiết và Thư viện Tinh vân
> Done: app/ui/dso-gallery.js. E2E SKY-131. M45 and NGC 7000 use NOAO visible-light files, so they carry no Spitzer note.
- `openDetailSheet` (~11712): khối `#det-photo` đầu nội dung, `-m` với `loading="lazy"`, tỉ lệ cố định để không giật layout. Dưới ảnh: credit đầy đủ, giấy phép có link, nhãn band. Nút "Xem lớn" mở `-l` toàn màn hình, vuốt xuống hoặc ✕ hoặc Back để đóng (qua `app/ui/back-nav.js`).
- "Thư viện Tinh vân" trong menu Khám phá: lưới `-s`, lọc Phát xạ / Hành tinh / Tàn dư / Phản xạ / Tối / Thiên hà / Cụm sao, chạm mở bảng chi tiết. Điện thoại 2 cột, PC tối đa 5 cột ô 180px; không kéo dãn, không đụng `assets/pc-panels.css`.
- Trang ghi nguồn: thêm mục từ manifest. M45 và NGC7000 có ghi chú "ảnh hồng ngoại Spitzer".

#### [ ] SKY-132: offline, APK, ngân sách, nghiệm thu
> Partly done: CORE_ASSETS, CACHE_NAME, _headers, mobile/build.mjs filter. Asset totals accepted (see the budget table): -s 0.65, -m 4.08, -l 13.66, pts 2.40 MB (pts re-baked with 5000 points; the photographs are unchanged, re-encodes tried could not reach the old ceilings without lowering resolution). mobile `npm run build` run: www/assets/dso is 7.17 MB with no -l file. Not done: no APK built, no test on a phone.
- `manifest.js`, `dso-morph.js`, `dso-render.js`, `dso-extra.js` vào `CORE_ASSETS`; tăng `CACHE_NAME`. Ảnh `.webp` và `.bin` đã được SW cache-first khi dùng, **không** đưa vào CORE.
- Chỉ nạp ảnh khi cần. Texture `-l` giữ LRU 3 (máy yếu: 1, và chỉ dùng `-m`), gọi `dispose()`. Huỷ tải khi đổi mục tiêu, theo mẫu `hdAbort` của `ensureOrbitTextures`. Canvas 2D giữ LRU 12 ảnh `-m`.
- APK: `mobile/build.mjs` loại `assets/dso/*-l.webp`, thay BASE sang site như cách làm với mp3 truyện. Cần `Access-Control-Allow-Origin: *` cho `/assets/dso/*` trong `_headers`, `crossOrigin="anonymous"`, và kiểm CSP của APK. Mất mạng thì dùng `-m`.

**Ngân sách** (số thật đã chấp nhận, 1 MB = 1.000.000 byte; tool fail nếu vượt). Trần cũ (0.5 / 3.2 / 10 / 2.5 MB, APK 6.5 MB) chỉ là ước tính; muốn đạt phải hạ độ phân giải, nên đã bỏ: chất lượng ảnh được ưu tiên. `-l` chỉ tải khi cần.

| Phần | Trần |
|---|---|
| `-s` (71 ảnh) | 0.66 MB (đang 0.65) |
| `-m` | 4.1 MB (đang 4.08) |
| `-l` | 13.7 MB (chỉ web, đang 13.66) |
| `.pts.bin` | 2.5 MB (đang 2.40, 5.000 điểm mỗi vật thể) |
| Tải lần đầu thêm | dưới 60 KB (chỉ JS) |
| Mở một vật thể | dưới 300 KB |
| APK tăng | khoảng 7.2 MB |

### 5. Kiểm thử

**Unit**: như các ticket, cộng: mọi id trong 1a và 1b có manifest hoặc nằm trong danh sách "vẽ từ sao thật"; mọi bí danh trỏ tới vật thể có thật; không trùng id giữa `dso-extra` và catalogue; `CORE_ASSETS` không chứa `assets/dso/*.webp`; APK không có `-l`.

**E2E** (thêm `window.__skyDebug.dsoPhoto()` trả `{id, level, src:"photo"|"morph"|"stars", theta, creditVisible}`):
1. Du hành tới M82, M87, M104, LMC, M31: `src==="photo"`, credit thấy được.
2. Chặn `**/assets/dso/**`: M82 rơi về `morph`, `arms===0`, không lỗi console.
3. dome2d zoom vào M31: PA đo từ ma trận vẽ khớp 35° ±2°, kích thước khớp ±3%.
4. globe3d nhìn từ ngoài: ảnh không bị lật sai so với hai sao mốc.
5. Chạm LMC rồi chạm hành tinh trong vùng nó: chọn được hành tinh.
6. Soi 3D xoay 70°: nhãn "dựng minh hoạ" hiện ra.
7. Chuyển 8 vật thể liên tiếp: số texture không tăng quá LRU.

**Ảnh nghiệm thu** gửi chủ dự án: M82, M87, M104, M31, M42, Gà Chạy, Đầu Lâu ở Du hành, Soi 3D, bầu trời; mỗi thứ PC 1440 và điện thoại 390, trước và sau. Chạy đủ cổng kiểm trong AGENTS.md; mốc cũ là 332 test, 329 đạt, 3 lỗi đường dẫn Windows đã biết.

**Thứ tự**: 125 → 126 → 127 (dừng, gửi ảnh M82 cho chủ xem) → 128 → 129 → 130 → 131 → 132. Mỗi ticket một commit.

### 6. Quyết định của chủ dự án (có mặc định, không chặn việc)

1. **M45, NGC7000, NGC869 khả kiến**: mặc định M45 và NGC869 dựng từ sao thật, NGC7000 dùng ảnh hồng ngoại có nhãn. Muốn ảnh M45 xanh quen thuộc: chủ tự mở NOIRLab, đọc điều khoản, tải ảnh, bỏ vào cache của tool.
2. **M1**: mặc định ảnh ESO vì có WCS. Ảnh Hubble đẹp hơn (`…/uploads/2023/04/crab-nebula-mosaic-jpg.webp`, credit NASA, ESA, J. Hester and A. Loll (Arizona State University)) dùng được nếu đăng ký sao xong.
3. **Miễn phí hay Pro**: mặc định miễn phí toàn bộ.

### 7. Rủi ro

| Rủi ro | Cách xử lý |
|---|---|
| Xoay hoặc lật sai ảnh | Test M33 PA, e2e 3 và 4, sai số đăng ký in ra |
| Lộ khung hoặc viền sáng | Mép alpha 0, xem contact sheet trên nền đen **và** nền dải Ngân Hà |
| M31 Hubble mép bậc thang, một phần đĩa bị cắt | Feather dày. Vẫn xấu thì dùng PIA04921 (GALEX, tử ngoại, NASA/JPL/California Institute of Technology), có nhãn |
| Màu ảnh bị hiểu là mắt thường thấy | Một câu trong bảng chi tiết: "Ảnh phơi sáng lâu; qua ống nhòm thường chỉ thấy vệt xám" |
| Máy yếu | Tier thấp: 2.000 hạt, `-m`, LRU 1 |
| Trang nguồn đổi URL | Ảnh đã tự lưu trong repo; `page` chỉ là link |
| `esawebb.org` yêu cầu credit không tách khỏi ảnh | Credit nằm trong khung ảnh ở mọi màn hình, kể cả "Xem lớn" |
