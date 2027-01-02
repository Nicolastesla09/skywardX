# SkywardX — Session Handoff (`docs/HANDOFF.md`)

## Bàn giao ngày 02/01/2027 · Đã gộp `feat/sky-276-no-ring-dso` & `feat/sky-275-living-universe` vào `main`

### `SKY-276` — Vòng radar chỉ dành cho hành tinh; tinh vân, thiên hà, sao và hố đen để hình ảnh tự đẹp
- **Một hàm quyết định duy nhất (`assets/radar-hud.js`, `resolveHudStyle(obj, metricCount)`):** dùng chung cho `orbit3d`, `cockpit3d`, `system3d` (có unit test trong `tests/sky-276-no-ring-dso.test.mjs`):
  - `"ring"`: `planet`, `moon`, `exoplanet`, hành tinh lùn (`Pluto`, `Ceres`, `Eris`, `Haumea`, `Makemake`). Giữ nguyên vòng radar `SKY-273` (`Saturn`, `Venus`, `Moon` chấm **`10/10`**).
  - `"quiet"`: `nebula`, `galaxy`, `galaxy_cluster`, `cluster`, `star` (gồm cả **`Sun`** dù dữ liệu cũ có `type: "planet"`), `blackhole`.
  - `"none"`: `waypoint`, loại lạ/không phải thiên thể, hoặc không có thông số (`M45`, `Sirius` → ẩn hẳn, không còn vòng rỗng).
- **Kiểu `"quiet"` (`assets/radar-hud.js`, `assets/radar-hud.css`):**
  - 0 vòng tròn, 0 vạch chia, 0 chấm neo, 0 đường nối dài, 0 khung hộp, 0 thước đường kính. Tối đa 3 thông số chữ nhỏ xếp cột tĩnh bên vùng trống (`SgrA` đặt bên trái tránh quầng Doppler trắng; điện thoại dọc `<=520px` xếp 1 hàng ngang phía dưới).
  - Đổi thứ tự dễ hiểu: Tinh vân (`Loại`, `Khoảng cách`, `Bề rộng`); Thiên hà (`Khoảng cách`, `Bề rộng`, `Số sao`). Gọn nhãn: `"Tinh vân phát xạ"` / `"Emission nebula"` (phần `"Vùng H II"` / `"H II region"` chuyển vào chú thích khi chạm).
  - Xóa `M42`, `M16`, `M31`, `Sun` khỏi `BODY_DIAM_LABELS` và xóa `DSO_RIM_SCALE` trong `assets/sky-webgl.js`.
  - Dùng khoảng trắng không ngắt `\u00A0` trong `"năm\u00A0ánh\u00A0sáng"` ở chế độ `quiet` (tránh gãy dòng mồ côi `"năm / ánh sáng"` trên `390×844`).
  - Căn giữa theo chiều dọc cột `quiet` trên màn ngang thấp `844×390` theo toạ độ thực của `#btn-rail-more` và `#orbit-controls` (đo thực tế: `Loại` top `101px`, cách `≡ Công cụ` `17px`; `Bề rộng` bot `249px`, cách dock `26px`; cả 3 nút cao `44px`).
  - Tăng độ tương phản + bóng chữ nhẹ cho nhãn phụ (`Loại`, `Khoảng cách`, `SgrA`, chế độ đêm đỏ). Kéo rộng đường cong `zoomFade` để mờ dần mượt khi zoom sâu.
- **Ẩn thanh chéo vàng góc buồng lái (`index.html`):** Xác nhận 4 nét chéo vàng ở góc khi tới tinh vân/thiên hà trong `cockpit3d` là thanh khung vòm buồng lái vẽ tại `index.html:16722` (không phải đường chòm sao). Đã thêm `isDeepSight` + `strutFade` mờ dần về `0` khi `ck.progress` từ `0.55 → 0.90` (đã xác nhận sạch 100% trên `after-cockpit-M31.png`).
- **Bộ nhớ đệm & Kiểm thử:**
  - Nâng `CACHE_NAME` trong `sw.js` lên `skywardx-v3.6-sky276-2` (sau khi gộp cả `SKY-275`).
  - Nới regex `CACHE_NAME` trong `tests/sky-274-search-tab.test.mjs` để chấp nhận các bản nâng `sky274+`.
  - Phản biện độc lập mới (`Ruthless SKY-276 Quiet-HUD Critic`): **`8.78 / 10` (`PASS`)** (DSO Breathing Room `9.2`, Quiet Typography `8.3`, Responsive Layout `7.9` → đã sửa sau phản biện trên `844×390` và `390×844`, Planet Ring Preservation `10.0`, Transition & Zoom `8.5`).
- **Điểm còn yếu / có sẵn từ trước (NGOÀI phạm vi `SKY-276`, ghi trung thực):**
  - Icon loa ở thanh dưới đè lên chữ `"Trực tiếp"`/`"sáng"` trên một số thiên thể VI (`Sun`, `Saturn`, `M42`, `M16`, `M31`).
  - Toast `"Đang theo dõi: ..."` đè lên góc dưới nút `≡ Công cụ` (và `"Thiên hà"` trên `Sun`/`Venus`).
  - Trên `390×844`, nhãn góc trên `"Cách ta • 1.344 năm ánh sáng..."` và tên thanh dưới `"Tinh vâ..."` bị cắt ngắn.
  - `after-cockpit-M42.png` trong script kiểm tra tự động vẫn dừng ở đích mặc định `M31` thay vì `M42`.
  - Texture bề mặt `Sirius` có sẵn từ trước còn lốm đốm; nhãn vệ tinh `Mimas`/`Enceladus` hơi chạm vào `"Khối lượng"` của Sao Thổ.

### `SKY-275` — Vũ trụ hết trống, thiên hà thật sự đẹp và bay vào được
- **Nguồn ảnh tham khảo chính thức NASA/ESA/ESO (tải về `docs/reference/galaxy/`, ghi nguồn CC BY 4.0 trong `assets/galaxies/CREDITS.md`):**
  - `ref1-mw-eso0932a.jpg` (ESO / S. Brunier `eso0932a`, CC BY 4.0)
  - `ref2-ngc4565-hubble.jpg` (ESA/Hubble & NASA `potw1228a`, CC BY 4.0)
  - `ref3-m31-noao.jpg` (ESA/Hubble & R. Gendler `heic0512d`, CC BY 4.0)
  - `ref4-m31-phat-zoom.jpg` (NASA/ESA/PHAT `heic1502a`, CC BY 4.0)
  - `ref-lmc-heic0411d.jpg`, `ref-smc-heic0603d.jpg` (ESA/Hubble, CC BY 4.0)
- **PHẦN A — Tầng Nhóm Thiên hà Địa phương (đã gắn vào app, commit riêng `be4ee94` + tinh chỉnh `6c84b58`):**
  - Tệp mới: `assets/local-group.js`, `assets/galaxies/{m31,m33,lmc,smc}-real.webp`, `assets/galaxies/CREDITS.md`, `tools/build_galaxy_sprites.mjs`, `tests/sky-275-local-group.test.mjs`.
  - 5 thiên hà chính dựng từ ảnh thật ESA/Hubble & volumetric MW (`MilkyWay`, `M31` ~114–132 px; `M33`, `LMC`, `SMC` ~42–52 px trên PC; co tỷ lệ `0.56×` trên màn dọc `≤520px` để cả 5 nằm gọn trong `390×844`). Khi zoom vào tự co mượt về đúng tỉ lệ vật lý `1.0×`; vị trí luôn theo toạ độ thiên văn thật.
  - Ghi chú trung thực trong Hồ sơ (`showUniCard`): `"Kích thước thiên hà được phóng to để dễ nhìn."` / `"Galaxy sizes are enlarged for visibility."`.
  - Nền sâu dùng **10.111 thiên hà NGC/IC thật** (`OpenNGC` / `LVDB`) vẽ thành vệt elip và xoắn nhỏ kiểu Hubble Deep Field + 1.200 đốm thiên hà nền rất mờ phân bổ đều bốn góc; **0 mây bụi giữa các thiên hà**.
  - Gỡ chấm xanh phẳng trên nhân thiên hà, gỡ hai chấm đèn pha `uniGlows` ở M32/M110 và hạt chấm rải `star-swarm`; giữ tối đa 5 tên chính (+ pin `Bạn ở đây`) ở góc mặc định (tự hiện thiên hà lùn khi zoom gần `< 0.50 × homeDist` hoặc chạm).
  - Sửa `ensureGalaxyCatalog()` tự xoá `_galPromise` khi lỗi và tự thử lại (`2s / 5s / 10s`); nền sâu tạm hiện ngay lúc chờ tải và mờ dần `600ms` sang dữ liệu thật. Đã kiểm thử giả lập lỗi **503** + trễ 400ms: `{"galAttempts":2,"st1":{"pts":10666},"st2":{"pts":21325,"failed":""}}`.
  - **Điểm phản biện độc lập thật (Phần A, ngưỡng ≥ 8.0):** Vòng 1 **`6.2 / 10`** → Vòng 2 **`7.0 / 10`** → Vòng 3 **`7.55 / 10`** → Vòng 4 **`6.1 / 10`** *(bị trừ nặng ở `MW top-down 6.5/10` do script đổi cỡ từ `390×844` về `1366×768` chưa chờ refit `dist`; ảnh chụp lại đúng cỡ đã giữ nguyên `MW top-down`)*.
- **PHẦN B — Thiên hà lượt 2 (`galaxy-v2.html`, `assets/galaxy-dive-v2.js`, `assets/galaxies/m31-v2.bin` 140k sao + `m31-deproj.webp` + `m31-dust.webp`):**
  - Chạy **`54–55 FPS`** trên RTX 3050 với **188.000 sao** (140k mẫu trực tiếp từ ảnh ESA/Hubble `heic0512d` + 48k sao gần Moffat PSF, 0 dấu `+`, `nasa_milkyway_4k.webp` căn ma trận `RA 266.4°, Dec -29.0°`).
  - **Điểm phản biện độc lập thật (Phần B, ngưỡng ≥ 8.0):** **`3.96 / 10` (`FAIL`)** — Ref 3 (`4.75`), Ref 4 (`3.13`), Ref 1 (`3.75`), Ref 2 (`4.38`), Fly-In strip (`3.80`).
  - **Đúng luật SKY-275:** Vì chưa đạt `8/10`, **KHÔNG gắn Phần B vào app chính**; giữ riêng ở `galaxy-v2.html` và báo cáo nguyên trạng kèm 4 ảnh ghép đối chiếu (`docs/verification/sky-275/compare-ref1..4.jpg`).
- **Chưa thử trực tiếp trên điện thoại thật.**

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-274-search-tab`

### `SKY-274` — Nút Tìm (kính lúp phẳng) ở thanh dưới, bỏ quả cầu, sửa 404 `assistant-orb.css` & dọn UTF-8 `HANDOFF.md`
- Xóa `assets/assistant-orb.css`, `assets/search-orb.js`, `tests/sky-271-search-orb.test.mjs`, bỏ dòng loại `assistant-orb.css` trong `tools/build-profile.mjs`.
- Thay `#btn-ask` bằng tab **Tìm / Search** phẳng (icon kính lúp SVG nét 1.6, cùng cỡ/màu 5 tab kia, 6 cột đều nhau, không quả cầu, không phát sáng, không nhô, bỏ nhấn giữ nói).
- Ẩn hẳn dải tìm kiếm trên cùng (`#sky-search-bar-wrap`) không khoảng trống; giữ `#sd-btn-mic` trong ô nhập và dòng `#sd-btn-help` (Hỏi đáp) ở cuối bảng tìm kiếm; giữ gợi ý + 5 mục gần đây khi chưa gõ.
- Đổi icon nút mở rộng zoom góc phải dưới (`#btn-rocker-toggle`) từ kính lúp `+` thành `+ / −` để kính lúp chỉ còn một nghĩa là tìm kiếm.
- Nâng `CACHE_NAME` lên `skywardx-v3.6-sky274-1` và thêm test hậu kiểm `dist/` (`tests/sky-274-dist-assets.test.mjs`).
- Ghép lại `docs/HANDOFF.md` chuẩn UTF-8 từ các bản sạch (`3ade17f`, `c1b50fb`, `899bb20`, `1b408da`).
- **Kiểm chứng từ bản build `dist/` (RTX 3050 D3D11):**
  - `tests/sky-274-dist-assets.test.mjs`: đỏ trước khi sửa (`Missing CORE_ASSETS: ./assets/assistant-orb.css`), **xanh sau khi sửa (`2/2`)**.
  - `tests/*.test.mjs`: **`1.142/1.142` qua**; `worker/test/account.test.mjs`: **`24/24` qua**; `mobile`: **`10/10` qua** + `npm run build` exit **`0`**; `lint_stories.js` / `check_location_data.js`: OK.
  - Playwright từ `dist/`: `SW_UPGRADE_CHECK` xoá `skywardx-v3.6-sky247-2` và kích hoạt `skywardx-v3.6-sky274-1`; `NOT_FOUND_404: 0`; `ERRORS: 0`; cả 4 cỡ màn (`1919×953`, `1366×768`, `390×844`, `844×390`) + EN Basic đạt `count: 6`, `maxYSpread: 0`, `clipped: []`, `minTapW >= 44`, `minTapH >= 45`, `topBarH: 0`, `rkHasCircle: false`.
  - Sửa lỗi trả về tab **Tử Vi** (`.nav-btn[data-tab]` thay vì `.nav-btn`): `btn-close-search`, `Escape`, và `SkySearchTab.close()` đều trả về đúng `aria-current="page"` trên `Tử Vi`.
  - Phản biện độc lập mới: **`8.06 / 10` (`PASS`)** (Top-Bar/Magnifier `9.2`, Bottom Nav `8.5`, Multi-Viewport `8.1`, Search Drawer `7.7`, Night Vision `6.8`). Sau phản biện đã vá thêm `.sd-empty-box[hidden] { display: none; }` (ẩn gợi ý khi đang lọc `M31`) và nền đặc `#0b0d12` + mask cho footer `Hỏi đáp`.

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-268-search-pick` (CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Chỉ đẩy lên `origin/feat/sky-268-search-pick`. Nhánh tách trực tiếp từ `origin/main` (`3b6b36f`).

### Chuỗi commit trên `feat/sky-268-search-pick`
- `a770090` — **VIỆC 1 (commit riêng sửa lỗi):** `fix(sky-268): close search drawer and detail sheet at one shared pick exit`.
  - Tái hiện lỗi TRƯỚC khi sửa: `SgrA* → orbit3d → mở tìm kiếm → chọn M16` → `{"mode":"orbit3d","target":"M16","drawerW":1366,"drawerHidden":false}` (ảnh: `docs/verification/sky-268/before-1366x768-sgr-to-m16-stuck.png`).
  - Nguyên nhân: `lockOntoObject` rẽ nhánh sớm khi `state.skyMode === "orbit3d"` hoặc `"cockpit3d"` mà không đóng `#search-drawer`/`#detail-sheet`.
  - Đã thêm điểm đóng duy nhất `closeSearchOverlays(opts)` và hàm bọc bắt lỗi `runSearchPick(el, fn, opts)` dùng chung cho mọi đường chọn (`openRegEntry`, `lockOntoObject`, các nút phụ `data-sys-show-id`, `data-orbit-id`, `data-uni-id`, `data-sky-id`, `data-sim-weather-id`, `data-fx-id`, `data-sys-open`, `data-pick-id`). Nếu mở thất bại, giữ nguyên bảng và báo lỗi ngay tại dòng (`.sp-row-err`, `role="alert"`).
- Commit kế tiếp — **VIỆC 2 (`SKY-268` trải nghiệm tìm kiếm & sửa lỗi phụ phát hiện trong kiểm thử):**
  - **Tệp mới/sửa chính:** `assets/search-pick.js`, `assets/search-pick.css`, `index.html`, `sw.js`, `assets/packs.json`, `tests/sky-268-search-pick.test.mjs`, `docs/verification/sky-268/`.
  - **Ảnh thật & dòng kết quả gọn:** nhúng `71` ảnh nhỏ NASA/ESA/ESO có sẵn tại `assets/dso/*-s.webp` (`DSO_THUMBS`, đã kiểm chứng tồn tại trên đĩa bằng unit test, 0 lỗi 404). Dòng gọn: tên lớn (2 dòng), tên phụ nhỏ, 1 dòng trạng thái (`"Đang trên trời, cao 61°"` / `"Dưới chân trời"`).
  - **Đếm thông minh:** `"Tìm thấy 0 hiện tượng • 153 thiên thể"` → **`"153 tinh vân"`** / **`"153 nebulae"`** theo bộ lọc đang chọn.
  - **Nút nghe tách riêng (`>=44px`):** thay biểu tượng loa xanh mặc định bằng SVG tam giác vàng + nhãn rõ **`"▶ Nghe · 1:30"`** / **`"▶ Listen · 1:15"`**, giữ nguyên `#search-drawer` khi chạm nghe. Sửa xung đột từ `assets/pc-panels.css` (`flex-flow: row wrap` ở `> div:last-child` khiến `story-btn` trượt vào giữa thẻ `333px` và chặn click mở `SgrA*`).
  - **Giữ trạng thái & phản hồi tức thì:** nhớ từ khoá, bộ lọc và vị trí cuộn (`scrollTop: 320` sau khi đóng/mở lại); nháy sáng dòng `<100ms` (`.sp-picking`), viên chờ nhẹ `#sp-loading-pill` trên cảnh, ẩn `#toast`/`#orb-hint`/`#ck-hint`/`#sys-hint` khi bảng tìm kiếm đang mở; Esc đóng bảng trước; hỗ trợ đầy đủ `prefers-reduced-motion` và chế độ đêm đỏ `.night-vision` (phủ đỏ trầm toàn bộ cả thumbnail, 0 rò xanh lá/xanh dương).
  - **Lỗi phụ phát hiện từ ma trận `5×10`:** mở tàu vũ trụ (`James Webb`) bật `#craft-sheet` (`z-40`) chặn pointer vào `#search-drawer` ở lần chọn kế tiếp → đã thêm `#craft-sheet` vào cả `openSearch()` và `closeSearchOverlays()`.
  - **Bố cục đáp ứng:** lưới 2 cột từ `>=720px` (tới `1040px` trên desktop `1366×768`), căn giữa thẻ đơn (`M16`), ẩn thanh tiêu đề tổng khi tìm kiếm trên màn ngang thấp `773×337`, đẩy `#orb-hint` (góc dưới trái) và `#toast` (góc dưới phải) tránh `unified-zoom.css` (`bottom: 192px`), căn giữa `#orbit-controls` hiển thị đủ `"6.500 năm ánh sáng"`.
  - **`assets/packs.json`:** chạy `node tools/build-packs.mjs` để cập nhật thiếu `assets/nebula/soul.js` và hash LF của `cfd-checks.json` trên `origin/main`, đưa `tests/packs.test.mjs` về **`27/27` xanh**.

### Kiểm chứng trên GPU thật & Phản biện độc lập
- **GPU xác nhận:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)`.
- **Kết quả Playwright (`docs/verification/sky-268/sky-268-search-pick.webm`):**
  - `AFTER_NEBULA_LIST: {"count":"153 tinh vân","thumbs":22,"toastHidden":true}`
  - `SCROLL_FILTER_PRESERVED: {"cat":"nebula","scrollTop":320}`
  - `LISTEN_KEEPS_DRAWER_OPEN: true`
  - `FIXED_SGRA_TO_M16: {"mode":"orbit3d","target":"M16","drawerW":0,"detHidden":true}`
  - `ENTER_PICK_DRAWER_W: 0`, `ESC_CLOSES_DRAWER_W: 0`
  - **`MATRIX_5x10: 50/50 []`** (đủ 5 chế độ × 10 loại thiên thể)
  - **`CONSECUTIVE_10: 10/10`**
  - `VP_384x677_SCROLLX: false`, `VP_773x337_SCROLLX: false`, `VP_825x936_SCROLLX: false`, **`ERRORS: 0 []`** (chỉ có 404 `/api/session` do máy chủ tĩnh cục bộ không chạy Cloudflare Worker).
- **Phản biện độc lập (3 agent phụ mới hoàn toàn):**
  - **Trước khi sửa:** ~`3,3 / 10` (P0 kẹt bảng sau `SgrA* → M16`, tooltip đè dòng đếm).
  - **Pass #1:** `6,4 / 10` (`en-search-nebula`: `8,0/10`).
  - **Pass #2:** `7,6 / 10` (5/8 ảnh đạt `8,1–8,6/10`; phát hiện `#orb-hint` đè ô tìm kiếm và `#toast` đè nhãn `Loại` trong `sgr-to-m16-fixed.png`, `773×337` chật, `825×936` 1 cột).
  - **Pass #3:** **`8,21 / 10` — `PASS`, `0` lỗi P0** (`en`: `8,8`, `nebula`: `8,7`, `m16-thumb`: `8,7`, `sgr-to-m16-fixed`: `8,2`, `825×936`: `8,2`, `night`: `8,1`, `384×677`: `7,6`, `773×337`: `7,4`).

### Verification Gate (`AGENTS.md` §7)
- `node --test worker/test/account.test.mjs`: **24/24 qua**.
- `node --test mobile/subscription.test.mjs`: **10/10 qua**.
- `node --test tests/*.test.mjs`: **1.122/1.123 qua** ở lượt gộp + sau khi chạy `node tools/build-packs.mjs`, `node --test tests/packs.test.mjs` đạt **`27/27` qua** (**tổng 1.123/1.123 xanh**, gồm `tests/sky-268-search-pick.test.mjs` `5/5`).
- `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
- `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10 qua**, build exit `0`.

### Chỗ còn yếu & chưa kiểm tra được (báo trung thực)
- **`384×677` (`7,6/10`) và `773×337` (`7,4/10`):** nút `▶ Nghe · 1:30` chiếm ~1/3 bề ngang thẻ hẹp khiến badge/ID xếp chồng và tiêu đề xuống dòng, làm lộ ít hàng hơn (hàng 2 ở `773×337` cắt ngang ở mép dưới). Bản sau có thể thu gọn thành chỉ icon + thời lượng trên `<480px` và chuyển 1 cột gọn ở màn ngang thấp.
- **Toast góc dưới phải (`sgr-to-m16-fixed.png`):** câu `"Đang theo dõi: Tinh vân Đại Bàng (Cột Sán..."` còn cắt `...` trên tên dài; đồng thời tên & khoảng cách xuất hiện lặp ở top pill, `#orbit-controls` và toast; `NGC 7293` lặp 3 lần trong tiêu đề Helix Nebula; nút `🪐 3D` đẩy `▶ Nghe` của Helix lệch nhẹ lên trên so với `Ring Nebula`.
- **Mô phỏng mạng chậm (`SLOW_NETWORK_PICK`):** khi delay `assets/dso/*.webp` `450ms`, bảng đóng ngay (`drawerW: 0`) nhưng `pillSeen: false` vì `showLoadingPill` tự tắt sau 3 khung `requestAnimationFrame` (~30ms trên RTX 3050) trước lúc script kiểm tra; chưa đo trực tiếp trên mạng 3G yếu thật.
- **Chưa kiểm thử trên điện thoại vật lý** (cử chỉ chạm thật, bàn phím ảo đẩy `#search-drawer`, nút Back phần cứng Android, vùng an toàn tai thỏ, TalkBack/VoiceOver).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-272-fly-galaxy` (DỪNG Ở TRANG THỬ `galaxy.html`, CHƯA gắn vào app chính)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge vào `main` (`origin/main` giữ nguyên tại `3b6b36f`). Chỉ đẩy lên `origin/feat/sky-272-fly-galaxy`.

### `SKY-272` — Thiên hà bay vào được (`galaxy.html`, bản thử độc lập)
- **Tệp mới:** `galaxy.html`, `assets/galaxy-dive.js`, `docs/verification/sky-272/` (không sửa `index.html`, `assets/sky-webgl.js` vì điểm phản biện chưa đạt `8/10` theo đúng yêu cầu bước 3).
- **Kỹ thuật đã triển khai:**
  - Bản đồ thiên hà `1024×1024` riêng cho **Ngân Hà** (4 nhánh + thanh bar uốn cong + nhánh Orion) và **Andromeda M31** (vòng/cung xoắn lệch tâm kiểu Hubble PHAT/PHAST, không tái dùng hình Ngân Hà).
  - **`380.000`** sao toàn thiên hà + **`38.000`** sao ô cục bộ tất định theo seed (toạ độ tương đối theo camera, bay đi quay lại gặp đúng sao cũ) trên PC (**`80.000` + `12.000`** trên điện thoại).
  - Dò tia bước biến đổi + khử sáng/đỏ hoá bụi **10 mẫu** phía trước mỗi sao (`STAR_VERT`), độ phơi sáng thích ứng tự động, zoom nhắm đúng tia dưới con trỏ (5/5 hướng kiểm thử đúng), tự bay 60 s có gộp góc yaw ngắn nhất (`0/16` khung đen).
  - **Hiệu năng RTX 3050 D3D11:** **`13,62 ms` (`73,4 FPS`)**, `0,00%` điểm cháy trắng, `ERRORS: 0`.
- **Phản biện độc lập (báo trung thực, KHÔNG gắn vào app chính khi chưa đạt):**
  - Pass #1: **`3,83/10`** → Pass #2: **`4,87/10`** (`+1,04`) → Pass #3: **`4,26/10`** (`-0,61`, **FAIL**).
  - Vì điểm Pass #3 giảm nên **dừng chỉnh tham số** theo đúng luật chủ dự án và báo thẳng kỹ thuật mới cần thay thế nếu làm lượt sau:
    1. Đổi `gl_PointSize` cứng (gây aliasing hình `+` ở cỡ `2,5–4 px`) sang quad PSF Gaussian/Airy bảo toàn năng lượng (`>= 4–5 px`).
    2. Thay lớp chiếu dọc 2D `1024×1024` bằng khối thể tích bụi/mây 3D thật (hoặc tinh vân H II 3D riêng biệt) + ánh xạ phơi sáng log-average **float** thay vì đọc `Uint8Array` 8-bit.
    3. Thêm cụm sao phân cấp OB thay cho rải điểm đều ở vùng mặt phẳng đĩa.
    4. `03`/`05` (M31 toàn cảnh ~`6,2/10`) và `02b` (Ngân Hà toàn cảnh ~`5,6/10`) đẹp nhất; `01`/`02c`/`04`/`06` chưa đạt.
- **Chưa kiểm tra được:** 4 ảnh mẫu đính kèm gốc không đi kèm trong tin nhắn; chưa thử trên điện thoại thật; chưa nối vào tầng `Soi 3D` / `Hệ Mặt Trời` trong app chính vì chưa qua cổng `8/10`.

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-269-fly-m16` (Lượt 2/3b — CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Chỉ đẩy lên `origin/feat/sky-269-fly-m16`. Chỉ làm **M16**, KHÔNG đụng 5 tinh vân còn lại.

### `SKY-269` lượt 2 / 3b — Đổi từ đá sang mây khí/bụi trong mờ (`assets/nebula/m16-vol.js`)
- **Thay đổi chính:**
  - Dùng mô hình STL NASA/STScI 2024 (`m16-vol-pc.bin` `4,98 MB` / `m16-vol-lo.bin` `1,27 MB`) làm khung xương mật độ, bỏ hoàn toàn shading bề mặt đá cứng.
  - **Lượt 2b:** Chuyển sang tán xạ trong mờ mật độ thấp (`sigma = 0.95..5.4`), tán xạ tới Henyey-Greenstein, sương khí hốc giữa các cột, cầu khí mờ nối Cột 2–3, `2.800` thẻ khói mềm (PC) / `1.100` (mobile), bỏ phép `pow(1/2.2)` kép gây bạc màu phấn.
  - **Lượt 3b (bản chốt hiện tại):** Tăng tương phản sợi khí/bụi ridged domain-warped, lõi nâu cháy (`deepUmber`) có cản sáng thật và làm mờ/đỏ sao nền phía sau lõi bụi, thêm tường mây phân tử neo phía dưới, bỏ 3 đốm hồng YSO lơ lửng sai vị trí, đưa nền trời về xanh cobalt sâu kiểu Webb, tối ưu về `uSteps = 104` / `k = 0.72` (`984×553`).
- **Số liệu kiểm chứng RTX 3050 D3D11 (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - Lượt 2b: `56,6 FPS` (`17,68 ms`), `maxBlack: 28,9%`, `avgBlack: 10,4%`, `badFramesOver50Pct: 0`, flicker `0,01–0,16/255`, `ERRORS: 0`.
  - Lượt 3b (chốt): **`60,4 FPS`** (`16,55 ms`), **`maxBlack: 16,6%`**, **`avgBlack: 3,8%`**, **`badFramesOver50Pct: 0`**, flicker `0,02–0,23/255`, `heapMB: 33,5`, `ERRORS: 0`.
- **Điểm phản biện độc lập trung thực (KHÔNG tự nâng điểm):**
  - Lượt 1 (`8370358`, đá/nhựa): Pass #1 `2,8` · Pass #2 `3,0` · Pass #3 `4,74` · Pass #4 **`4,19/10`** (FAIL).
  - Lượt 2b (khí trong mờ + 2.800 thẻ khói): **`4,13/10`** (FAIL, `-0,06` so với Pass #4 — hết cảm giác đá nhưng quá nhòe kiểu bọt xà phòng).
  - Lượt 3b (sợi khí ridged + nền cobalt + sao tắt sau bụi): **`3,34/10`** (FAIL, `-0,79` — chấm mù độc lập không xem ảnh lượt trước, so trực tiếp `weic2216a`).
- **Quyết định kỹ thuật (theo đúng luật chủ dự án "2 lượt không tăng điểm thì dừng chỉnh số"):**
  - Dừng chỉnh shader trên khối nhị phân `176×208×176` ở đây và giữ ở `nebula.html` (KHÔNG gộp vào `main`, KHÔNG ghép vào `Soi 3D` app chính). Để vượt `8/10` cần đổi kiến trúc gốc: vá STL gắn liền Cột 3 với tường bụi đáy, nướng trước chiếu sáng đa tán xạ độ phân giải cao (sparse octree/VDB), pha chiếu trực diện từ ảnh Webb thật theo góc nhìn + mặt sau 3D, và tăng dày mật độ sao chuẩn Gaia kèm tia nhiễu xạ 6 cánh.
- **Chưa kiểm tra được:** Chưa thử trên điện thoại thật (cảm ứng, WebGL2 mobile, `m16-vol-lo.bin`).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-269-fly-m16` (Lượt 1 — `8370358`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Chỉ đẩy lên `origin/feat/sky-269-fly-m16`. Chỉ làm **M16**, KHÔNG đụng 5 tinh vân còn lại. Làm trước trong `nebula.html`.

### `SKY-269` — Bay xuyên qua Cột Sáng Tạo (M16) bằng khối thể tích 3D thật
- **Tệp mới/sửa chính:** `tools/nebula/build_m16_vol.py`, `assets/nebula/m16-vol.js`, `assets/nebula/m16/{m16-vol-pc.bin,m16-vol-lo.bin,m16-meta.json}`, `assets/nebula/nebula.js`, `assets/nebula/CREDITS.md`, `assets/packs.json`, `nebula.html`, `docs/verification/sky-269/`.
- **Dữ liệu tham khảo NASA/STScI 2024 (đã ghi nguồn trong `assets/nebula/CREDITS.md`):**
  - 4 mô hình STL chính thức 2024 (`pillar_1A/1B/2/3.stl`, `737,170` tam giác) + phim bay 3D đa bước sóng 2024 (`40` khung tham chiếu) + ảnh ESA/Webb NIRCam `weic2216a`/`weic2216b` + Hubble `heic1501a` + đối chiếu bố cục độ sâu McLeod 2015.
  - Định dạng thưa `MVL1` (`176×208×176`, `2,540/12,584` brick, **`4,98 MB`** PC; `104×120×104`, `646/2,535` brick, **`1,27 MB`** mobile).
- **Bộ vẽ WebGL2 & điều khiển bay (`nebula.html`):**
  - Dò tia qua `Data3DTexture` 3D với `HalfFloatType` HDR (`k=0.86` PC = `1175×660`), không bóng ma khi di chuyển (`uBlend=1.0`), khử vân bậc thang bằng blue-noise, tự đổ bóng 2-tap hướng NGC 6611, viền Fresnel `[O III]` sát bề mặt, 5 quãng vi chi tiết ridged/curl thích ứng khoảng cách, bỏ ngưỡng cứng `if` và bỏ 3 đốm khói xanh lơ lửng, nâng góc nghiêng chéo JWST (`+0.42 rad` hướng lên-phải), cầu bụi mờ nối Cột 2–3, `44.000`/`14.000` sao nhiều màu + `96`/`44` sao tia nhiễu xạ 6 cánh JWST + `18.000`/`7.000` hạt bụi lặp vô tận quanh camera, lõi sao trẻ YSO nhỏ gọn (`max 16px`).
  - Bay tự do 6 bậc tự do (bỏ `lookAt(0,0,0)` và `ORB_MIN_DIST=1.03` riêng cho M16), quán tính mềm, `"Bay xuyên qua"` tự bay 90 s nhường lái ngay khi chạm, `"Nhìn từ Trái Đất"` đưa về góc `+Z` (`z=2.08`). Câu minh bạch đúng nguyên văn VI/EN.
- **Số liệu kiểm chứng trên GPU thật (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - `60,7 FPS` (`avgFrameMs: 16,47`), `heapMB: 33,5`, `ERRORS: 0`.
  - Độ nháy Pass cuối (Gate 4, thang 0–255): `gap_1a_1b: 0,22`, `crown_1a: 0,05`, `pillar3_tip: 0,05`, `back_view: 0,09`, `inside_core: 0,01`.
  - Đường bay 60 khung (Gate 3): Pass #4 (nền xanh sáng) `maxBlack: 20,4%`, `avgBlack: 8,1%`, `badFramesOver50Pct: 0`; bản chốt cuối hạ nền trời sâu màu vũ trụ nên tỉ lệ điểm nền tối (`lum < ngưỡng`) tăng lên `avgBlack: 44%`, `maxBlack: 63,2%`, `20/60` khung >50% tối (do nền không gian thật tối sâu, tinh vân vẫn hiển thị đầy đủ trên mọi khung).
  - Kiểm thử tự động: `node --test tests/*.test.mjs`: **`1.118/1.118` qua**; `cd mobile && npm test && npm run build`: **`10/10` qua**, build exit `0`.
- **Lịch sử phản biện độc lập (báo trung thực, KHÔNG tự nâng điểm):**
  - Pass #1: **`2,8/10`** (FAIL) · Pass #2: **`3,0/10`** (FAIL) · Pass #3: **`4,74/10`** (FAIL, 0/16 ≥ 8) · Pass #4: **`4,19/10`** (FAIL, 0/15 ≥ 8).
  - Sau Pass #4 đã sửa ngay 3 lỗi hồi quy rõ nhất (đảo chiều nghiêng `+0.42 rad` lên-phải khớp ảnh Webb, bỏ 3 đốm khói xanh lơ lửng giả, hạ nền xanh gắt về xanh đen sâu vũ trụ và tăng nhẹ cầu nối Cột 2–3), **chưa chạy thêm Pass #5 phản biện**.
- **Chỗ còn yếu & chưa kiểm tra được (báo thẳng):**
  - Chất lượng mỹ thuật **chưa đạt chuẩn 8/10** của phản biện VFX độc lập khi đặt cạnh ảnh JWST thật: khối thể tích `176×208×176` còn hơi mềm ở cận cảnh `03-inside-gap` / `04-crown-1a` / `08-pillar3-yso-tip`, Cột 3 vẫn tách mảnh so với Cột 2 từ nhiều góc nhìn (phản ánh dữ liệu STL NASA thưa bụi nền), thiếu tia sáng ion hoá `[O III]` mảnh mượt dạng sợi như ảnh Hubble/Webb, sao trẻ YSO chưa có cung xung kích Herbig-Haro sắc như phim NASA.
  - Chưa tích hợp vào `Soi 3D` / `Du hành` trong app chính (chờ chủ dự án tự bay thử `nebula.html` và duyệt theo yêu cầu).
  - Chưa thử trực tiếp trên điện thoại thật (cử chỉ chụm, hiệu năng WebGL2 mobile, `m16-vol-lo.bin`).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-273-rim-lock` (CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Nhánh tạo từ `origin/feat/sky-267-one-space` (`a773179`) và đã gộp `origin/feat/sky-271-search-orb` (`fe3af06`, gồm sẵn `SKY-270`, merge commit `25c3b92`). Chỉ đẩy lên `origin/feat/sky-273-rim-lock`.

### `SKY-273` — Vòng và nhãn thông số bám sát viền thiên thể ở mọi mức zoom
- **Tệp mới/sửa chính:** `assets/rim-layout.js` (mới, hàm thuần không đụng DOM), `tests/sky-273-rim-layout.test.mjs` (mới), `assets/radar-hud.js`, `assets/radar-hud.css`, `assets/sky-webgl.js`, `index.html` (+1 dòng nạp script), `sw.js` (+1 dòng cache), `docs/verification/sky-273/`.
- **Thuật toán & kiến trúc:**
  - `assets/rim-layout.js`: chiếu tiếp tuyến ellipsoid thật (`silhouetteUnitPoints` / `projectRim` 64–96 điểm), bỏ hoàn toàn giới hạn `maxRingR` và nhánh `if (zoomedIn)` gây nhảy cục bộ, bố cục liên tục không gãy đoạn `layoutSide`/`layoutPortrait`/`layoutAll`, ngưỡng trễ `updateRimVis` (`18/14 px`, `fadeD0=1.18`, `fadeD1=1.62`), đồng nhất thứ tự trái/phải giữa màn dọc `390×844` và màn ngang `844×390`.
  - `assets/sky-webgl.js`: thống nhất bán kính thân thật (`1.0` cho hành tinh/Mặt Trời/sao, bỏ `padMul=1.32` và `ringMul=2.42` lệch nhau giữa Bề mặt/Du hành), tách riêng `ringOuterR` cho Sao Thổ để nhãn giữa tránh vành, `Sgr A*` ôm đúng vòng photon (`1.08`), `M42/M16/M31` dùng tỉ lệ mây nhìn thấy (`0.78/0.85/0.92`).
  - `assets/radar-hud.js` & `.css`: đồng bộ `SkyRadarHud.syncNow()` ngay sau `renderer.render()` của cả 3 chế độ (bỏ vòng `requestAnimationFrame` riêng), pool sẵn phần tử SVG/DOM (không dựng lại `innerHTML`), `ResizeObserver` cache vùng an toàn, `transform: translate3d` không CSS transition vị trí, nhãn tối giản (tên / kẻ mảnh / số `tabular-nums`, `.rh-over-bright` mờ tối tinh tế trên mây sáng / vệt Doppler `Sgr A*`), thước đường kính `.rh-scale-bar` (sửa lỗi `.rh-scale-bar[hidden] { display: none; }` khiến thước `M31` kẹt dưới `Sgr A*`), bỏ câu lặp `"1.00 AU (from Sun)"` → `"1.00 AU"`.
- **Số liệu kiểm chứng trên GPU thật (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - 30 khung zoom lăn chuột liên tục trên Sao Kim: `rMin: 169.6`, `rMax: 1321.2`, **`maxAnchorErrPx: 0.057 px`** (< `1 px`), **`totalOverlaps: 0`**, `avgHudMs: 1.44 ms`, `VENUS_CLOSE: hidden: true` (hết sạch chữ bóng mờ), `ERRORS: 0`.
  - Đã kiểm tra đủ 9 thiên thể (`Venus`, `Earth`, `Moon`, `Saturn`, `Sun`, `M42`, `M16`, `M31`, `SgrA`) ở `1366×768` + Sao Kim ở `1920×1080`, `390×844`, `844×390`.
  - **Verification Gate đầy đủ:** `tests/sky-273-rim-layout.test.mjs`: **`3/3` qua**; `node --test tests/*.test.mjs`: **`1.135/1.135` qua**; `worker/test/account.test.mjs`: **`24/24` qua**; `mobile`: **`10/10` qua** + `npm run build` exit **`0`**; `lint_stories.js` / `check_location_data.js`: **`OK`**.
- **Lịch sử phản biện độc lập (blind fresh-eyes, thang 10, chuẩn `>= 8.0`):**
  - Pass #1: **`5.90/10`** (FAIL) → Pass #2: **`7.53/10`** (FAIL, `+1.63`) → **Pass #3: `8.07/10` (PASS, `+0.54` vs #2, `+2.17` vs #1)**.
    - Rim Hug Accuracy: `8.8` · Minimalism & Craft: `8.3` · Multi-Body Consistency: `8.1` · Continuous Zoom Smoothness: `7.9` · Collision/Safe-Area: `7.7` · Legibility & Contrast: `7.6`.
- **Chỗ còn yếu nhỏ & chưa kiểm tra được:**
  - Trên **Mặt Trời**, quầng sáng ngoài vòng chưa tự bật scrim nhẹ cho chữ `Radius` / `Distance` ở mép sáng gắt; trên `Sgr A*` thẻ `Distance` dùng nền mờ tối đứng riêng hơi nổi bật so với `Mass`/`Event horizon`.
  - Chưa thử trực tiếp trên **điện thoại thật** (cử chỉ chụm 2 ngón vật lý, notch/safe-area). Chưa chụp được khung `system3d` Sao Thổ khi phóng đủ to (`>= 14 px`). Không có ảnh mẫu đính kèm trong yêu cầu ban đầu.
  - Hai lỗi cắt chữ nhỏ có sẵn ngoài phạm vi SKY-273: `AL...` trên thanh toạ độ dọc `390×844` và `Sagittarius A* (Milky...` trên dock dưới.

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-267-one-space` (CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Nhánh này tạo từ `origin/main` (`3b6b36f`) và đã gộp sạch `origin/feat/sky-266-calm-card` (`0c1a496`, chứa sẵn `feat/sky-265-close-fix` `432e19f`). Chỉ đẩy lên `origin/feat/sky-267-one-space`.

### `SKY-267` — Du hành (`cockpit3d`), Bề mặt (`orbit3d`), Vũ trụ (`system3d`) là một thể thống nhất
- **Tệp mới/sửa chính:** `assets/one-space.js`, `assets/one-space.css`, `assets/radar-hud.js`, `assets/radar-hud.css`, `assets/sky-webgl.js`, `index.html`, `sw.js`, `tests/sky-267-one-space.test.mjs`, `docs/verification/sky-267/`.
- **VIỆC 1 — Bỏ thứ thừa:**
  - Xóa hoàn toàn `.rh-top-bar` (`#rh-btn-info`, `#rh-btn-eye`), `toggleZen`, `rh-zen`, `rh-zen-active`, và thao tác chạm nền trống để ẩn ở `index.html`.
  - Chỉ còn **MỘT** nút ẩn/hiện giao diện: **`#btn-immersive`** trên thanh phải (ẩn sạch cả `#radar-hud`, vòng chia vạch, callout và `#rh-explain`; đã kiểm chứng `IMMERSIVE_CHECK: {"immersive":true,"radarHidden":true}`).
  - Mở hồ sơ qua nút **`Hồ sơ`** ở thanh dưới cả 3 chế độ (`#orb-btn-info`, `#ck-btn-info`, `#sys-btn-profile`).
- **VIỆC 2 — Thông tin radar ở mọi chế độ:**
  - `assets/sky-webgl.js` xuất 3 hàm chiếu thật từ camera/FOV/bán kính 3D: `getOrbitScreenBounds()`, `getCockpitScreenBounds(bodyId)`, `getSystemScreenBounds(bodyId)`.
  - `orbit3d`: hiện vòng + số. `cockpit3d` **đang bay**: ẩn hoàn toàn vòng radar, chỉ giữ telemetry (`9,55 AU · 45% • 1×`). `cockpit3d` **đã tới**: hiện vòng + số **giống hệt** `Bề mặt` (`Sun` 5/5, `Earth` 6/6, `Saturn` 6/6, `Moon` 6/6, `Betelgeuse` 5/5, `M16` 3/3, `SgrA` 3/3). `system3d`: hiện khi thiên thể được chọn có bán kính màn hình `>= 18px`.
  - Callout né va chạm động khỏi `#sys-card`, `#sky-right-rail`, thanh trên và thanh dưới; trên mobile ẩn số khi mở `#detail-sheet`/`#sys-card`.
- **VIỆC 3 — Nối ba chế độ & định tuyến thông minh:**
  - Mang theo vật thể đang chọn khi đổi qua lại giữa `orbit3d`/`cockpit3d`/`system3d` (dùng cờ `_osExplicitOrbitTarget` để `openPlanetOrbitMode(id)` không bị ghi đè khi chuyển đích).
  - Đã tới nơi trong `Du hành`: zoom ra quá `CK_MIN_ZOOM` tái sử dụng `SkyUnifiedZoom` chuyển mượt sang `Vũ trụ`; khi **đang bay**, giữ nguyên `SKY-170` (zoom chỉ dời camera).
  - Nút `"Du hành"` từ `Bề mặt`/`Vũ trụ` dùng `SkyOneSpace.resolveTravelAction`: đang đứng đúng vật thể đó thì không bay lại từ Trái Đất (báo đã tới và mở chọn đích khác); vật thể khác thì bay từ nơi đang đứng.
  - Back Android (`backStep()`) quay lại đúng chế độ 3D trước đó.
  - `LOOP5_HEAP_MB: [68.9, 68.9, 68.9, 68.9, 68.9]` (0,0 MB rò rỉ sau 5 vòng lặp liên tục).
- **VIỆC 4 — Đồng bộ hình ảnh & sắc đỏ đêm:**
  - Mặt Trời (`cockpit3d` == `orbit3d`): bổ sung đầy đủ uniform `uOrbit`, `uSpotN`, `uGran`, `uSpots[8]`, `uSpotsLive`; **bỏ 2 vết đen giả hình tròn** khi không có dữ liệu SWPC trực tiếp; thống nhất tông vàng hổ phách ấm.
  - `SgrA*`: thống nhất độ nghiêng đĩa bồi tụ `~16°` giữa `cockpit3d` và `orbit3d` (hết góc nhìn thẳng trên xuống kiểu đĩa nhựa).
  - Dải Ngân Hà: hạ đồng bộ `SHARED_MW_SCALE = 0.36` ở cả `orbit3d` và `cockpit3d` khớp mức nền tối tĩnh của `system3d`.
  - Bổ sung bán kính thật `Betelgeuse: 531500000` (`764 R☉ ≈ 3,55 AU`) vào `ORBIT_RADII_KM` (sửa lỗi `14k km` → **`1138,22 tr km`**).
  - Chế độ đêm đỏ `.night-vision`: bộ lọc SVG `feColorMatrix` thuần độ chói đỏ (`G = 0, B = 0`) dưới cả `html.os-3d .night-vision` và `html.os-3d.night-vision` — loại bỏ hoàn toàn ám vàng/xanh/tím trên Sao Thổ.
- **VIỆC 5 — Bộ nút thống nhất:**
  - Ba nút neo `[👁][🌙][⛶]` hiển thị đồng nhất (cả Basic & Pro) ở cùng 1 hàng, đúng thứ tự trên desktop (`1366×768`, `1905×778`), mobile (`384×677`) và màn ngang ngắn (`773×337`), không tràn mép phải (`railBtns: [35,35,35]`, `railRightOver: false`).
  - Ẩn `Soi 3D` (`#ck-btn-orbit`) khi `cockpit.phase === "arrived"`.
  - Thanh dưới luôn có tên, khoảng cách / `"Đã tới"`, và nút `Hồ sơ` + `×` (không bị cắt trên `M16`/`SgrA*`, bỏ sạch `"⏳ --"`).
- **Phản biện độc lập (2 lượt agent phụ MỚI trên RTX 3050, `37/37` ảnh):**
  - **Lượt 1 (`e2062236`):** `before` TB `5,30/10` → `after` TB `5,86/10` (`1366×768`: `6,39/10`). Bắt được toast cũ, đêm đỏ ám vàng/xanh, vết đen giả Mặt Trời, `14k km` ở `Betelgeuse`, `SgrA*` góc phẳng, `773×337` bị che, `Saturn-orbit` cắt mép vành đai.
  - **Lượt 2 (`0ed7069d`):** `after` TB **`7,10/10`** (`1905×778`: `7,85`, desktop `1366×768`: `7,32`; nhiều khung hình đạt **`8,3–8,7/10`**: `1905x778-Sun` `8,7`, `SgrA-cockpit` `8,7`, `Sun-cockpit` `8,6`, `Moon-cockpit` `8,6`, `Earth-cockpit` `8,5`, `Moon-orbit` `8,5`, `Sun-system` `8,5`, `Saturn-immersive` `8,4`).
  - **Sau lượt 2 (đã vá & mở 6 ảnh cuối kiểm tra bằng mắt):** (1) `Saturn-night` đỏ thuần 100%, (2) `Saturn-cockpit-flying` sạch hẳn toast cũ, (3) `[👁][🌙][⛶]` thẳng 1 hàng trên desktop/ultrawide (`#sky-rail-scroll { order: 4 }`), (4) `M16-orbit` & `SgrA-orbit` hiện trọn `Hồ sơ` + `×`, (5) `Saturn-orbit` vòng radar thoáng ngoài mép vành đai (`1.32×`), (6) `773×337-Saturn-orbit` thanh đáy thu gọn không che hành tinh.
- **Verification Gate (`AGENTS.md` §7):**
  - `worker/test/account.test.mjs`: **24/24**
  - `mobile/subscription.test.mjs`: **10/10**
  - `tests/*.test.mjs`: **1.128/1.128** (gồm `tests/sky-267-one-space.test.mjs` mới và `tests/packs.test.mjs`)
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10**, exit `0`.
- **Chỗ còn yếu & chưa kiểm tra được (báo thẳng):**
  - Chưa chạy thêm Critic Pass #3 sau lượt vá cuối cùng (đã tự mở 6 ảnh mới nhất xác nhận hết sạch lỗi P0/P1 nêu trên).
  - Trong `Saturn-system`, camera `system3d` vẫn để `Sao Thổ` hơi sát mép trái ngăn thông tin `#sys-card` bên phải; nhãn vệ tinh nhỏ (`Dione`/`Enceladus`/`Tethys`) đôi khi chạm nét leader line của vòng radar.
  - Tinh vân `M16` ở chế độ `orbit`/`cockpit` còn hơi tối và trầm so với độ sáng hành tinh; một vài chuỗi phụ bên trong `TP.HCM → Earth/Sun/Saturn` còn giữ tên tiếng Anh.
  - Tỉ lệ khung hình mặc định giữa `orbit3d` (~65%) và `cockpit3d` (~35%) chưa ép cùng một cỡ cố định cho mọi thiên thể.
  - Chưa kiểm thử trực tiếp trên **điện thoại thật** (cử chỉ chụm 2 ngón qua điểm nối, nút Back phần cứng Android, vùng an toàn notch, hiệu năng WebView).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-266-calm-card` (CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Nhánh này tạo từ `origin/main` (`3b6b36f`) và đã gộp sạch `origin/feat/sky-265-close-fix` (`432e19f`). Chỉ đẩy lên `origin/feat/sky-266-calm-card`.

### `SKY-266` — Viết lại thẻ hồ sơ thiên thể cho thoáng (`#detail-sheet`)
- **Tệp mới/sửa chính:** `assets/calm-card.css`, `assets/calm-card.js`, `assets/planet-weather.js`, `assets/radar-hud.js`, `index.html`, `sw.js`, `tests/sky-266-calm-card.test.mjs`, `docs/verification/sky-266/`.
- **Kiến trúc viết lại hoàn toàn (KHÔNG bọc `<details>` cũ):**
  - **Trang đầu** theo đúng thứ tự 1–6 (ẩn `#det-head-actions`, `#detail-body` và `.sk-body-legacy` khỏi hiển thị nhưng giữ nguyên toàn bộ ID DOM cũ cho mã/test đọc):
    1. Tên đơn ngữ thuần VI/EN (bỏ tiền tố `Sun —`, bỏ ngoặc tiếng Anh/biệt danh `Betelgeuse`, `Andromeda`, `Orion`, `Cột Sáng Tạo`, `Ngọc trai đại dương`, bỏ `Hố đen`/`Chòm sao` thừa trong tiêu đề) + 1 dòng loại thiên thể đúng bản chất (Mặt Trời = `Sao lùn vàng (G2V)`).
    2. Hàng nút `Du hành`, `Nghe` (đổi trạng thái `Dừng`), và menu `⋯` (`Kể chuyện`, `Đi theo hướng này`, `Thử với...`, `Khóa trên bầu trời`, `Xem trên bản đồ`, `Soi 3D`, `Công thức & mô hình`).
    3. Một câu giới thiệu ngắn (<= 20 từ).
    4. Đúng **3 thông số quan trọng nhất** có so sánh dễ hiểu, không lặp lại ở trang con, kiểu số Việt (`5.772 K`, `1,35 keV`, `năm AS`, giữ ký hiệu `☉`).
    5. Thanh vòng đời ngôi sao (chỉ sao có dữ liệu, bỏ đếm ngược giây — ghi `"còn khoảng 5,4 tỷ năm"`), bấm mở `"Vòng đời ngôi sao"`.
    6. Tối đa **4 dòng mục `›`** (`Cấu tạo & kích thước`, `Quỹ đạo & hệ thống`, `Cách quan sát`, `Dành cho người thích vật lý`), ẩn mục rỗng.
  - **Trang con trượt nội bộ** (`position: absolute; inset: 0;` không hé chữ trang kia): tối đa 6 dòng `tên–số` + đoạn ngắn; nút `‹ Quay lại`, `Esc` và nút Back Android quay về trang đầu trước rồi mới đóng thẻ.
  - **Trình bày thoáng:** 1 kiểu chữ (`Be Vietnam Pro`), 2 màu chữ (chính/phụ) + 1 màu nhấn (`#DFBC72` chỉ cho thứ bấm được), không khung lồng khung, không emoji trong nội dung, không VIẾT HOA cả dòng, không chữ đơn cách cho câu văn, vùng chạm >= 44px, hỗ trợ `.night-vision` và `prefers-reduced-motion`.
  - **Đáp ứng màn hình:**
    - `1366×768`: co chiều cao thẻ ôm sát nội dung (`475–545px`), `10/10` thiên thể `needsScrollY: false`, ẩn góc kéo `.pd-resizer.pd-se::after` khi nghỉ/mở menu/trang con.
    - `384×677`: ẩn thanh tìm kiếm `#sky-search-bar-wrap` khi thẻ mở (không đè tay nắm kéo), `10/10` thiên thể `needsScrollY: false`, `0` tiêu đề cắt cụt.
    - `773×337`: bố cục 2 cột ngang, ẩn tạm thanh tìm kiếm và bottom nav khi mở thẻ, `3/3` thiên thể `needsScrollY: false`, đủ 4 dòng mục `›`, không cắt đáy.
- **Danh sách lỗi khoa học đã sửa kèm nguồn:**
  - **Mặt Trời — thành phần lõi vs bề mặt** (`index.html`): sửa `73% H / 25% He` (là bề mặt/quang cầu) → lõi hiện tại **`~34% hydro, ~64% heli`**. Nguồn: *Bahcall, Serenelli & Basu (2005), ApJ 621, L85 (Standard Solar Model BS05)*.
  - **Mặt Trời — số hành tinh & tách Kuiper / Oort** (`index.html`): `"Trái Đất & 8 Hành tinh"` → **`"8 hành tinh"` / `"8 planets"`**; bỏ nhãn `"Băng thiên hà"`, tách thành **`Vành đai Kuiper` (`30–50 AU`, vật thể băng)** và **`Đám mây Oort` (`2.000–100.000 AU`, vật thể băng)**. Nguồn: *IAU Resolution B5 (2006); NASA Solar System Fact Sheet*.
  - **Mưa nhật hoa** (`assets/planet-weather.js`): sửa `"hàng chục triệu độ"` → plasma đã nguội dần (**vài chục nghìn K**) rơi dọc đường sức từ về bề mặt. Nguồn: *Antolin et al. (2015), ApJ 806, 81*.
  - **Loại thiên thể & quan sát Mặt Trời** (`index.html`, `assets/calm-card.js`): bỏ nhãn `"Hành tinh"`, bỏ `"Đêm nay"`, đổi thành **`"Cao nhất lúc HH:MM"`** kèm cảnh báo không nhìn trực tiếp, chỉ dùng kính lọc Mặt Trời đạt chuẩn **ISO 12312-2**, ống nhòm và kính thiên văn cần bộ lọc gắn phía trước ống kính.
  - **So sánh "giống thời tiết %"** (`assets/planet-weather.js`): `getSimilarPlanets("Sun")` trả `[]` (không so sánh thời tiết giữa sao và hành tinh).
  - **Đồng nhất nhiệt độ bề mặt Mặt Trời** (`assets/radar-hud.js`, `assets/calm-card.js`): thống nhất **`5.772 K`** (`5,772 K` EN) theo *IAU 2015 Resolution B3* (bỏ `5.778 K`).
  - **Đỉnh Gamow & ngữ cảnh Chandrasekhar** (`assets/calm-card.js`): ghi **`~5,9 keV (nhiệt lõi 1,35 keV)`** kèm giải thích Mặt Trời (`1,00 M☉`) nhẹ hơn giới hạn Chandrasekhar (`1,44 M☉`) nên kết thúc là sao lùn trắng.
  - **Rà soát thiên thể khác:** `Venus` `96,5% CO₂`, phân biệt `Tự quay` (243 ngày theo sao vs ngày Mặt Trời 117 ngày); `Earth` `Tự quay 23 giờ 56 phút`, `1 g`; `Jupiter`/`Saturn` tách lõi đá-băng khuếch tán khỏi khí quyển H/He (*NASA Juno/Cassini*); `Betelgeuse` `~764× Mặt Trời ≈ 3,55 AU` (**`~3,55 AU, qua vành đai đá`**, không ghi `"nuốt tới quỹ đạo Sao Hỏa"` — *Joyce et al. 2020, ApJ 902, 63*); `SgrA*` `"không gì thoát được"`; `M16` sao trẻ hình thành trên toàn tinh vân, nổi tiếng với Cột Sáng Tạo; `M31` ghi rõ thiên hà xoắn ốc lớn gần Ngân Hà nhất.
- **Nội dung cũ được bỏ/ẩn khỏi trang đầu (vẫn còn ID ẩn trong DOM hoặc chuyển vào trang con):**
  - Ẩn `#det-sound-card` (giữ `#det-sound-method` cho test), `#det-head-actions` (thay bằng hàng `Du hành`/`Nghe`/`⋯`), khối `<details>` lồng nhiều khung của `radar-hud.js` (bỏ qua khi có `SkyCalmCard`).
  - Bỏ đếm ngược từng giây của `T-Minus`, bỏ nhãn `"Đêm nay"` và phần trăm `"giống thời tiết"` trên Mặt Trời, bỏ emoji nội dung (`🚀`, `🎧`, `🔍`…), bỏ dòng tiêu đề ghép song ngữ/ID và dòng `#det-sub` trùng lặp.
  - Gộp 3 ô Cấp sáng/Phương vị/Độ cao + thẻ gallery/thời tiết/công thức dày đặc khỏi trang đầu — chuyển thông số vào 3 số chính và 4 trang con (`Cấu tạo & kích thước`, `Quỹ đạo & hệ thống`, `Cách quan sát`, `Dành cho người thích vật lý`).
- **Phản biện độc lập (2 lượt agent phụ MỚI, kiểm tra đủ 32/32 ảnh `before` & `after` trên RTX 3050):**
  - **Lượt 1 (`db1f285d`):** `before-*` TB **`2,63/10`** → `after-*` TB **`5,90/10`** (desktop `6,72`, mobile `5,39`, landscape `3,50`). Chỉ ra lỗi ghép chuỗi `TRAPPIST-1e`, màn ngang `773×337` cắt đáy, thanh tìm kiếm lộ sau tay nắm mobile, tên song ngữ cắt cụt 6/10 tiêu đề mobile, so sánh Sao Hỏa của `Betelgeuse`, góc kéo vàng lộ. Đã sửa toàn bộ.
  - **Lượt 2 (`557399b8`):** `after-*` TB **`7,82/10`** — desktop **`8,27/10`** (`Sun`, `en-Sun`, `Earth`, `Moon`, `Moon-night`, `TRAPPIST-1e` đều **`9,0/10`**, `Venus`/`Betelgeuse` **`8,5/10`**, `Ori`/`Sun-sub-physics` **`8,0/10`**), mobile **`7,70/10`**, landscape **`6,00/10`**.
  - **Sau lượt 2 (đã vá & mở ảnh kiểm tra bằng mắt):** sửa đủ 4 nhóm lỗi cuối: (1) bỏ khoảng trắng sau `~`, cho phép xuống dòng sau số trước `năm\u00A0AS` (hết hẳn `năm A / S` và hết chạm mép trên `SgrA` `384×677` & `773×337`), (2) căn lại grid ngang `773×337` hiện đủ **4/4** dòng mục `›` (`needsScrollY: false` trên cả `Sun`, `Venus`, `SgrA`), (3) hạ `min-height` trang con (`260px`) hết khoảng trống ở `Sun-sub-observe` và bỏ `:focus-within` trên góc kéo vàng, (4) chỉnh câu từ `M16`/`SgrA*`/`Sun`/`Venus`/`Betelgeuse` (`needsScrollY: false` đạt **`23/23`** khung hình!).
- **Chỗ còn yếu & chưa kiểm tra được (báo thẳng):**
  - Chưa chạy thêm Critic Pass #3 sau lượt vá cuối (4 điểm trên đã tự mở 6 ảnh cập nhật xác nhận bằng mắt).
  - Một số dòng phụ vẫn có thể gặp chữ lẻ đơn ngắn ở cột hẹp `384×677` (`chảy`, `Đất`, `mặt`).
  - Menu `⋯` vẫn giữ `"Soi 3D"` ngoài 6 mục gốc để không mất đường vào cảnh 3D; trên `Ori`, nút `Nghe` bị ẩn theo trạng thái `det-btn-sound-mini` của chòm sao.
  - Chưa có bản dịch EN sâu cho từng dòng giải thích nhỏ bên trong dữ liệu động cũ của một số hành tinh/sao ít gặp ngoài bộ 10 thiên thể kiểm thử.
  - Chưa kiểm thử trực tiếp trên điện thoại thật (cử chỉ kéo/chụm, nút Back phần cứng Android, vùng an toàn notch, VoiceOver/TalkBack, hiệu năng WebView).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-271-search-orb` (CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Nhánh này tạo từ `origin/main` (`3b6b36f`) và đã gộp sạch `origin/feat/sky-265-close-fix` (`432e19f`) + `origin/feat/sky-270-ui-hotfix` (`5f8d886`). Chỉ đẩy lên `origin/feat/sky-271-search-orb`.

### `SKY-271` — Khôi phục quả cầu ánh sáng (`ef719d6`) dùng để tìm kiếm / giữ để nói
- **Tệp mới/sửa chính:** `assets/assistant-orb.css`, `assets/search-orb.js`, `app/ui/voice-control.js`, `app/ui/help-chat.js`, `index.html` (sửa tối thiểu), `sw.js`, `assets/packs.json`, `tests/sky-271-search-orb.test.mjs`, `docs/verification/sky-271/`.
- **Hình dáng & vị trí:**
  - Khôi phục đúng quả cầu kính tối 5 đốm sáng màu chuyển động + ánh bóng + vòng sáng nghe từ `ef719d6:assets/assistant-orb.css` (bỏ luật ẩn từ `1024px` để hiện ở **mọi cỡ màn hình**, đường kính **`56px`**).
  - Đặt trong `#app-bottom-nav` giữa `"Tử Vi"` và `"Thông Báo"`, giữ nguyên đủ 5 tab (`Bầu Trời · Vũ Trụ · Tử Vi · [Quả cầu] · Thông Báo · Tôi`), rãnh `68px` PC / `64px` mobile giữ khoảng hở sạch khi tab kế cạnh sáng.
  - Ẩn `#sky-search-bar-wrap` ở mọi cỡ (`height: 0`, không còn khoảng trống thừa), giữ nguyên `#btn-open-search`, `#voice-mic-search`, `#btn-help-chat` còn `.click()` được trong DOM; cập nhật câu hướng dẫn giọng nói trong `app/ui/help-chat.js`.
- **Hành vi (`assets/search-orb.js`):**
  - Chạm nhanh: mở `#search-drawer` và focus đồng bộ `#search-input` ngay trong cùng cử chỉ (bật bàn phím tức thì trên điện thoại); đóng lại khi chạm lần nữa (trả về đúng tab trước nếu mở từ `Tử Vi`/`Thông Báo`/`Tôi`).
  - Nhấn giữ `400 ms`: gọi giọng nói (vòng sáng `[data-listening]`, giữ thông báo quyền riêng tư lần đầu; trình duyệt không hỗ trợ thì mở `#search-drawer` kèm thông báo rõ `#sd-voice-note`).
  - Kéo ngang `> 10 px` huỷ thao tác (không mở nhầm); phím `"/"` mở trên máy tính; `Esc` / Android Back đóng bảng trước; chọn kết quả từ tab khác thì tự chuyển về `Bầu Trời`, đóng bảng và lưu tối đa **5 mục vừa xem** (`skw_recent_picks_v1`).
  - Trong `#search-drawer`: nút micro nằm trong ô nhập, `"Hỏi đáp"` là hàng riêng, lúc chưa gõ hiện gợi ý + 5 mục vừa xem, nâng `z-index: 65` để không bị `#wow-card` che, có fade đáy mềm.
  - `aria-label` VI/EN: `"Tìm kiếm. Nhấn giữ để nói"` / `"Search. Hold to speak"`; tooltip khi rê chuột trên máy tính (`"Tìm (/) · Giữ để nói"`).
  - Hỗ trợ đêm đỏ (cầu đỏ trầm), giảm chuyển động, ẩn ở chế độ ẩn giao diện / camera AR, tạm dừng animation khi tab bị ẩn (`visibilitychange`).
- **Kiểm chứng trên GPU thật (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - Cả 5 cỡ (`360×640`, `384×677`, `773×337`, `1366×768`, `1914×956`): `orbW: 56, orbH: 56, vis: true, clipped: [], overlap: false, scrollX: false`.
  - Cả 5 tab (`sky`, `universe`, `eastern`, `news`, `settings`): `orbOk: true`.
  - Cử chỉ thật: `afterSwipeOpen: false`, `tapOpen: {open:true, focused:true, hasMic:true, hasHelp:true, hasSug:true}`, `tapClose: {closed:true, activeTab:"news"}`, `slashOpen: true`, `escClosed: true`, `holdUnsupported: {open:true, noteVisible:true}`, `afterPick: {drawerClosed:true, tabPanelSkyVisible:true, recentCount:1}`, `immHidden: true`, `arHidden: true`, `nonEmptyFrames: 10/10`.
- **Phản biện độc lập:** Pass #1 **`6,79/10`** (0 P0, 5 P1) → Pass #2 **`8,05/10` PASS** (0 P0, 1 P1: viền tối `3px` hơi tách quầng sáng so với `ef719d6`). Sau Pass #2 đã bỏ viền cứng `3px` (chỉ giữ rãnh `64/68px` rộng) và thêm fade đáy `#search-results-list`.
- **Verification Gate (`AGENTS.md` §7):**
  - `node --test tests/packs.test.mjs tests/typography.test.mjs tests/sky-271-search-orb.test.mjs`: **`35/35` qua**; `worker/test/account.test.mjs` + `mobile/subscription.test.mjs` + `sky-220` + `build-profile`: **`44/44` qua**; `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`; `cd mobile && npm test && npm run build`: **`10/10` qua**, build exit `0`.
  - Full `tests/*.test.mjs`: toàn bộ qua trừ 2 mục đã vá ngay (`assistant-orb.css` `10.5px` → `11px`, và CRLF Windows cục bộ trên `_headers` / `assets/packs.json`).
- **Chỗ còn yếu & chưa kiểm tra được (báo thẳng):**
  - Quả cầu nằm giữa `Tử Vi` và `Thông Báo` (3 tab trái / 2 tab phải) theo đúng chỉ định của chủ dự án nên không trùng tâm ngang tuyệt đối của màn hình.
  - Trên thiết bị cảm ứng không có tooltip hover (giữ mặt cầu sạch đúng mẫu `ef719d6`), người mới cần học cử chỉ chạm / giữ lần đầu qua mục Hỏi đáp.
  - Các chi tiết có sẵn ngoài phạm vi `SKY-271`: câu `"Tìm thấy 0 hiện tượng"` khi ô tìm trống, chữ vàng/xanh ở thẻ `Marsyas` khi bật đêm đỏ, dấu `"…"` ở thanh toạ độ trên `360px`.
  - Chưa thử trực tiếp trên điện thoại thật (bàn phím ảo bật đồng bộ trong cùng cú chạm, nhấn giữ rung haptic, nhận giọng nói WebView Android/iOS).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-270-ui-hotfix` (CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `3b6b36f`). Chỉ đẩy lên `origin/feat/sky-270-ui-hotfix`. Mỗi lỗi một commit riêng.

### Chuỗi commit
1. `86453d5` — **Test đỏ sẵn trên `main` (`3b6b36f`):** chạy `node tools/build-packs.mjs` để bổ sung `assets/nebula/soul.js` bị thiếu và khôi phục hash LF `d260c478,1uk` cho `assets/lab/ship/data/cfd-checks.json`. `tests/packs.test.mjs` từ `25/27` → **`27/27`**.
2. `e8c7e09` — **LỖI 1 (thẻ hồ sơ, nhãn loại, thời gian Voyager):**
   - `assets/radar-hud.css` & `assets/radar-hud.js`: bỏ `mask-image` vĩnh viễn làm mờ 12px mép trên khi `scrollTop = 0`; chỉ bật `.rh-scroll-top` khi đã cuộn xuống và `.rh-scroll-bot` khi còn nội dung phía dưới (`scroll` + `ResizeObserver` + `toggle`). Trả lại khoảng cách **`10px`** giữa `#det-head-actions` và `.sk-body`.
   - `index.html`: sửa `typeMeta()` cho `Sun` → `SAO` / `STAR` và `Moon`/vệ tinh → `VỆ TINH` / `MOON` (không còn `"HÀNH TINH"`). Trong `openDetailSheet`, giữ **1 nhãn đúng loại duy nhất** (`#det-badge`), ẩn `#det-type-pill` trùng lặp (vẫn giữ DOM).
   - `index.html` & `assets/radar-hud.js`: sửa làm tròn Voyager dưới 1 ngày sang giờ/phút: Mặt Trăng **`"1c: 1 giây • Voyager: 6 giờ"`** / **`"1c: 1 sec • Voyager: 6 hours"`** (trước là `"1 ngày"` / `"1 days"`).
3. `05ee883` — **LỖI 2 (nút ✕ không đóng thẻ đã đổi cỡ):** thêm `:not(.hidden)` vào cả 6 bộ chọn của nhóm `"Override pc-panels.css max-width"` trong `assets/panel-drag.css` (không dùng `!important`).
4. `e2fd289` — **LỖI 3 (chọn trong tìm kiếm mà bảng không đóng):** thêm điểm đóng chung `closeSearchOverlays(opts)` + `runSearchPick(el, fn, opts)` trong `index.html` cho mọi đường chọn (`openRegEntry`, `lockOntoObject`, nút phụ trong dòng).

### Kiểm chứng thực tế (RTX 3050 D3D11, `ERRORS: 0`)
- **Trước sửa (`docs/verification/sky-270/before-*.png`):** `Moon` hiện `"HÀNH TINH"` + `"Vệ tinh Tự nhiên"`, `"Voyager: 1 ngày"`, `gapPx: 0`, mờ mép trên tại `scrollTop: 0`; Bug 2 tái hiện thật (`#detail-sheet.hidden[data-pd-sized="1"]` chặn pointer click).
- **Sau sửa (`docs/verification/sky-270/after-*.png`):**
  - Bug 1: `Moon` → `"Vệ tinh Tự nhiên"` + `"Voyager: 6 giờ"` (`EN`: `"Natural Moon"` + `"Voyager: 6 hours"`); `Sun` → `"Sao Lùn Vàng"` + `"Voyager: 102 ngày"`; `Betelgeuse` → `"Siêu Khổng Lồ Đỏ"`; `M16` → `"Tinh Vân Phát Xạ / Hành Tinh"`; `typePillVis: false`; `gapPx: 10`; chu trình cuộn: `scrollTop=0` (`top:false, bot:true`) → `scrollTop=180` (`top:true, bot:true`) → `scrollTop=0` (`top:false, bot:true`).
  - Bug 2 (chuột thật ✕ & `Esc`): `default`, `resized`, `expanded`, `reloaded` đều **`wX: 0, wEsc: 0`**.
  - Bug 3 (`SgrA* → orbit3d`): chọn `M16`, `M31`, `Betelgeuse`, `Mars` đều **`drawerW: 0, detHidden: true`**.
  - Đã kiểm ở `1871×897`, `1366×768`, `773×337`, `384×677`, thẻ hẹp **`320px`**, VI/EN, đêm đỏ.
- **Verification Gate (`AGENTS.md` §7):** `worker` **`24/24`**, `mobile/subscription` **`10/10`**, `tests/*.test.mjs` **`1.118/1.118`**, `lint ok`, `check_location OK`, `build-site` exit `0`, `mobile` **`10/10`** + build exit `0`.
- **Ngoài phạm vi hotfix (giữ nguyên do "Không thiết kế lại"):** ở ảnh `after-1366x768-bug3-sgra-to-m16.png` trên `main` gốc còn tồn tại chồng chéo `#orb-hint`/`#toast`/`#orbit-controls` (đã xử lý riêng trong `feat/sky-268-search-pick`). Chưa thử trên điện thoại vật lý.

## Bàn giao ngày 02/01/2027 · Đã gộp vào `main` (`SKY-261`, `SKY-262`, `SKY-263`, `SKY-264`)

Theo yêu cầu của chủ dự án ("đẩy lên main đi"), cả `feat/sky-263-nebula-soul` (`b5258c3`) và `feat/sky-264-radar-hud` (`033d706`, gồm sẵn `feat/sky-261-detail-card` + `feat/sky-262-unified-zoom`) đã được gộp sạch vào `main`.

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-264-radar-hud`

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `e1e2219`). Nhánh này tạo từ `origin/feat/sky-262-unified-zoom` (`04e9e5e`) và đã gộp `origin/feat/sky-261-detail-card` (`f51a916`).

### `SKY-264` — Thông tin kiểu radar + hồ sơ 2 cột gập gọn + sửa lỗi Cụm thiên hà Anh Tiên
- **Tệp mới/sửa chính:** `assets/radar-hud.css`, `assets/radar-hud.js`, `assets/cosmic-map.js`, `assets/sky-webgl.js`, `index.html`, `sw.js`, `tests/sky-264-radar-hud.test.mjs`, `tests/vi-numbers.test.mjs`, `docs/verification/sky-264/`.
- **Sửa lỗi điểm đến theo tọa độ (`ck.destType === "coords"`):**
  - `uniFlyDest` / `thudFlyDest` / `cockpitFlyNow` nay giữ nguyên `id`, `kind`, `objType`, `mag`, `bv`, `galaxyCount` từ `assets/cosmic-map.js` và catalog thay vì gán cứng `type: "star", mag: 1.4, bv: 0.15`.
  - `assets/cosmic-map.js`: đổi nhãn VI `Perseus` thành **`"Cụm thiên hà Anh Tiên"`**.
  - `assets/sky-webgl.js`: thêm `ck.clusterGroup` 3D (280 thiên hà elip vàng + xoắn ốc xanh quanh thiên hà cD trung tâm kiểu `NGC 1275` + quầng khí X hai tông nhẹ) cho `tType === "galaxy_cluster"`; tọa độ trống (`emptyCoords`) không vẽ sao và không có độ sáng; thêm `galaxy_cluster` vào `isDso`.
  - Kiểm chứng end-to-end thật: `uniShowCard("Perseus")` → bấm `#sys-card-fly` → `title: "Cụm thiên hà Anh Tiên • Cụm thiên hà"`, `mag: null`, `destType: "coords"`.
- **Radar HUD (`orbit3d`):**
  - Vòng chia vạch SVG mảnh (`#7AD4FF` + `#DFBC72`) vẽ nhanh lúc mở rồi đứng yên (tôn trọng `prefers-reduced-motion`), nối leader mảnh tới 4–6 thông số xác minh theo từng loại (hành tinh/mặt trăng: 6 chỉ số cân đối 3–3; sao: 5; tinh vân: 3; thiên hà: 3; hố đen: 3 gồm bán kính chân trời $r_s = 2GM/c^2$). Thiếu dữ liệu thì bỏ hẳn, không hiện `"—"` hay bịa số.
  - Phóng sát bề mặt (`dist < max(1.9, extent * 1.85)`): ẩn vòng và leader dot để không đâm vào lục địa/ghim Việt Nam.
  - Màn dọc `384×677`: tối đa 4 chỉ số, không đè nhau/không đè nút đêm đỏ; màn ngang ngắn `773×337`: tối đa 2 chỉ số cân đối hai bên, không cắt đáy dưới thanh điều hướng; desktop rộng `1871×897`: kẹp độ dài leader gọn quanh vòng radar.
  - Chạm 1 số → popover giải thích 1 dòng kèm so sánh dễ hiểu (đã chặn hoàn toàn `#toast` xuyên nền); chạm tên/`ⓘ` → mở hồ sơ gập 2 cột; chạm bầu trời trống hoặc nút mắt → **Zen mode** ẩn sạch 0% ghosting, căn giữa nút mắt thoát.
  - Đêm đỏ `.night-vision`: phủ lọc đỏ trầm bảo vệ thị lực đêm cho cả canvas WebGL lẫn thanh công cụ, dock, bottom nav và radar HUD.
- **Hồ sơ đầy đủ (`#detail-sheet`) & Định dạng số:**
  - Chuyển nội dung vào 5 mục `<details>` kẻ mảnh (`Tổng quan`, `Vật lý`, `Quỹ đạo`, `Đang diễn ra`, `Câu chuyện`), bảng 2 cột số đều nét `tabular-nums`, đoạn mô tả dài gập sau nút `"Đọc thêm"`, mask mờ cạnh cuộn, nền scrim làm mờ hậu cảnh. Giữ nguyên mọi DOM/ID cũ (`#det-sound-card` ẩn, `#det-sound-method` còn trong DOM).
  - Bỏ `"Look-back Time"` trong tiếng Việt (`#ck-lookback` → `"Ánh sáng đi mất: --"`).
  - Định dạng thời gian/khoảng cách tự nhiên: `"240 triệu năm"`, `"23,7 triệu năm"`, `"44,8 tỷ năm"` (thay `tests/vi-numbers.test.mjs:28` từ `"23,7M tr năm"` sang `"23,7 triệu năm"` theo đúng yêu cầu SKY-264).
  - Đồng bộ dấu phẩy thập phân VI cho `#det-mass-rad` (`0,815 M⊕ • 6.052 km`).
- **Kiểm chứng trên GPU thật (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 ... D3D11)`):**
  - **22/22 lượt audit** (`Venus`, `Earth`, `Moon`, `Betelgeuse`, `M16`, `M31`, `SgrA`, `Perseus` ở `384×677`, `773×337`, `1366×768`, `1871×897`, VI/EN): `overlaps: []`, `clipped: []`, `railHit: []`, `minH >= 44px`, `minFont: 12px`, `scrollX: false`.
  - 0 lỗi JS/asset app (chỉ 3 lần `404 /api/session` do máy chủ tĩnh cục bộ không chạy Cloudflare Worker).
- **Phản biện độc lập (2 agent phụ mới):**
  - **Pass #1 (19 ảnh):** TB `4,97/10` (`1/19 >= 8`). Phát hiện `#wow-card` che giữa, `Sgr A*` cắt chữ khối lượng, chồng nhãn `773×337`, `#ck-hint` rò sang `orbit3d`, Zen mode còn bóng mờ, đêm đỏ chưa phủ chrome, `0.815` vs `0,815`. Đã sửa toàn bộ.
  - **Pass #2 (12 ảnh):** TB `5,9/10` (`2/12 >= 8`, cao nhất **`1366×768-vi-Moon-night.png` `8,5/10`**, **`1366×768-vi-Venus-zen.png` `8,0/10`**). Phát hiện lỗi tính `zoomedIn` dư `0,02 px` làm ẩn vòng radar ở 5/6 ảnh `1366×768`, ánh cyan hơi gắt, lệch 3–2 ở Trái Đất, nút mắt Zen lệch phải, toast lộ qua popover. **Đã vá dứt điểm toàn bộ sau Pass #2** và tự mở ảnh xác nhận lại (`Venus`, `Earth`, `SgrA`, `Venus-zen`, `Venus-metric-tap`, `Earth-zoomed-retreat` đều sạch hoàn toàn, vòng radar + leader lines mảnh tinh tế, 3–3 cân đối, nút mắt chính giữa, 0 toast xuyên nền).
- **Verification Gate (`AGENTS.md` §7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/*.test.mjs`: **1.117/1.119 qua** (2 lỗi duy nhất là CRLF Windows cục bộ trên `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chỗ còn yếu & chưa kiểm tra được (báo thẳng):**
  - Chưa chạy Critic Pass #3 sau lượt vá cuối (`zoomedIn`, viền hairline, 3–3 Earth, căn giữa nút mắt Zen, ẩn toast popover). Đã tự mở 6 ảnh mới nhất xác nhận bằng mắt.
  - Các vấn đề sẵn có của khung app ngoài phạm vi `SKY-264`: toast `"Đang quỹ đạo quanh: ..."` (`index.html:3921`) vẫn đè header trên `773×337` và `384×677`; chữ cắt ngắn trong dock sẵn có (`r...`, `Sao...`, `Anh T`); nhãn `"Bề Mặt"` chưa đổi sang `"Chân trời sự kiện"` / `"Cấu trúc"` cho hố đen/tinh vân; thanh `LAT/LON` trộn dấu `.` và `,`; `140,32 triệu ly` trên ảnh `Perseus` là **khoảng cách còn lại** ở thanh trượt 98% (không phải tổng khoảng cách `240 triệu ly`).
  - Chưa kiểm thử trực tiếp trên điện thoại thật (cử chỉ chạm đa điểm, vùng an toàn tai thỏ, trình đọc màn hình TalkBack/VoiceOver, hiệu năng WebView).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-262-unified-zoom` (CHƯA gộp vào `main`)

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `e1e2219`). Chỉ đẩy lên `origin/feat/sky-262-unified-zoom`.

### `SKY-262` — Bề mặt và Hệ Mặt Trời là một khối thống nhất
- **Tệp mới/sửa chính:** `assets/unified-zoom.js`, `assets/unified-zoom.css`, `assets/sky-webgl.js`, `index.html`, `sw.js`, `tests/sky-262-unified-zoom.test.mjs`, `docs/verification/sky-262/`.
- **VIỆC 1 — Zoom liền mạch (`orbit3d ↔ system3d`):**
  - Gom mọi thao tác zoom của `orbit3d` (phím `+/-`, nút `+/-`, chạm đúp, lăn chuột, chụm, thanh trượt `v===0`) qua `orbApplyZoom()` và bộ tích luỹ vượt ngưỡng `1.25×` kèm chống bật ngược (`cooldownMs: 550`, `resetMs: 700`) trong `assets/unified-zoom.js`.
  - Khớp cỡ hành tinh trên màn hình bằng chia đôi đơn điệu 24 bước (`matchSysDist`/`matchOrbDist`) + `engine.getSystemBodyRadius()` (gồm cả công thức hằng `RE` cho mức `earth` trước khi `L.earth` dựng xong) và cờ `f.snapFocus` (`s.snapFocusFrames = 4`) + khoá tạm `s.seamHoldUntil` (`900ms`) tránh lệch `viewShiftX`.
  - Định tuyến thông minh: `Earth` & `Moon` → `level: "earth"`, mặt trăng hành tinh khác (`SkyMoons`) → hành tinh mẹ trên `level: "solar"` kèm `moonFocus`, thiên thể Hệ Mặt Trời → `solar`, thiên thể ngoài Hệ Mặt Trời (`M31`, `SgrA`, ngoại hành tinh…) → giữ nguyên giới hạn cũ và ẩn nút `Galactic`.
  - Lồng ảnh chuyển mượt bằng `<canvas id="uz-fade">` tái sử dụng duy nhất (tôn trọng `prefers-reduced-motion`).
  - Fix phụ phát hiện qua ảnh: sửa `wLive()` thiếu fallback `"LIVE"` khiến `#orb-peek-meta` hiện `"814k km • undefined"`.
- **VIỆC 2 — Nút Chuyển động (`Galactic`) thống nhất:**
  - Chuyển `#orb-btn-motion` và `#sys-tgl-gal` ra ngoài nhóm gập `Tools`, cùng một khe phải trên cả `orbit3d`, `system3d` (`solar` lẫn `earth`): `x=1229, y=151, w=126, h=36` ở `1366×768`.
  - Bỏ lời gọi `tg("sys-tgl-gal", ...)` trùng lặp làm ghi đè class/tụt chiều cao xuống `28px`; `uzSyncMotionButtons()` làm chủ hoàn toàn icon SVG, nhãn (`Galactic` / `Thiên hà`), tooltip, trạng thái bật ngọc lục bảo rõ nét và đêm đỏ.
  - Bấm từ `orbit3d` lưu vé quay về (`uzTicket`: hành tinh, góc nhìn, khoảng cách, `fxId`, `realtime`, `autoSpin`), mở `system3d` + bật `setSysMotion(true)` mà **không** tự đổi `timeOffsetMin`; bấm lại tắt và quay về đúng trạng thái cũ. Kéo chuột hoặc `sysPan` trong `system3d` huỷ ngay `uzTicket` (không giật người dùng về).
- **VIỆC 3 — Dọn lớp phủ & đáp ứng màn hình:**
  - Tự ẩn `#guide-offer`, `#orb-hint`, `#sys-hint`, và toast cũ khi qua điểm nối; thay câu toast theo đúng ngữ cảnh (`Earth & Moon — true scale`, `Galactic Motion — Sun & planets through the Milky Way`).
  - `#toast` nâng `z-index: 95` tránh bị `#guide-offer` che, nâng trên `- ‖ +` trên desktop (`bottom: 192px`), đưa lên mép trên trên `384×677` & `773×337`.
  - Trên `773×337` ngang ngắn (`orientation: landscape and max-height: 480px`), bỏ khung hộp `430px`, dùng toàn chiều ngang `100vw`, xếp thanh phải + `#sky-rail-scroll` nằm ngang để không cắt nút đêm đỏ hay `Galactic`.
- **Số liệu kiểm chứng trên GPU thật (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 ... D3D11)`):**
  - Sai số góc tại điểm nối trên cả 6 thiên thể: `Earth` `err=0.00%` (`d=7.749`), `Saturn` `err=0.00%` (`d=0.448`), `Mars` `err=0.00%` (`d=0.108`), `Moon` `err=0.00%` (`d=7.749`), `Sun` `err=0.00%` (`d=0.255`), `Pluto` `err=0.00%` (`d=0.068`).
  - Zoom vào lại từ `Saturn`: quay về `orbit3d/Saturn` (`d=11.51`).
  - Vé `Galactic`: `before` (`Saturn`, `22°/44°`, `d=6.2`, `off=0`) → `during` (`system3d`, `motion=true`, `off=0`) → `after` (`Saturn`, `22°/44°`, `d=6.2`, `motion=false`). Kéo chuột huỷ vé: `afterDragTicket=false`.
  - Chốt ngoài Hệ Mặt Trời (`M31`): `motionBtnHidden=true`, zoom ra vẫn giữ `orbit3d`.
  - 5 lượt đi–về liên tục (`Earth → system3d → galaxy → solar`): heap phẳng `[117.3, 117.3, 117.3, 117.3, 117.3] MB`.
  - `ERRORS: 0 []`; video quay thật: `docs/verification/sky-262/sky-262-seamless-zoom.webm` (~13 MB).
- **Phản biện độc lập (2 agent phụ mới):**
  - **Pass #1:** Trung bình thấp (`1.0–6.5/10`) do `Earth` lệch `158%`, nút `Galactic` tụt `36→28px` và biến mất ở mức `earth`, `guide-offer`/toast cũ đè chữ, `773×337` bị đóng khung `430px`. Đã sửa toàn bộ.
  - **Pass #2:** Điểm TB `5.3/10` (desktop `6.1/10`, cao nhất `saturn-seam-04-back-orbit.png` `8.0/10`, `motion-on-from-saturn.png` `7.5/10`). Pass #2 xác nhận `Galactic` `36px` + đêm đỏ + `0.00%` + RAM phẳng đạt, nhưng còn chỉ ra: toast đè `- ‖ +`/guide/telemetry, thanh phải `773×337` cắt nút đêm đỏ, và `moon-zoomout-earth-level.png` trùng khung gần chưa lùi xa. **Đã vá tiếp sau Pass #2:** nâng `#toast` `z-index: 95` (desktop `bottom: 192px`, portrait/landscape `top`), xếp `#sky-rail-scroll` nằm ngang ở `773×337` (đã mở ảnh xác nhận sạch cả `Galactic`, `Motion`, đêm đỏ, `Tools`), chụp lại `moon-zoomout-earth-level.png` thấy rõ vành quỹ đạo Trái Đất–Mặt Trăng & các vệ tinh.
- **Verification Gate (`AGENTS.md` §7):**
  - `node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/sky-262-unified-zoom.test.mjs`: **39/39 qua**.
  - `node --test tests/*.test.mjs`: **1.108/1.110 qua** (2 lỗi duy nhất là CRLF Windows cục bộ trên `tests/packs.test.mjs` cho `assets/packs.json` và `_headers`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chỗ còn yếu & chưa kiểm tra được (báo thẳng):**
  - Chưa chạy thêm Critic Pass #3 sau lượt vá CSS cuối (`toast` + `#sky-rail-scroll` ngang `773×337`); đã tự mở 6 ảnh cập nhật xác nhận bằng mắt.
  - Khác biệt engine dựng 3D có sẵn (chưa hợp nhất shader): hướng chiếu sáng/độ nghiêng vành đai/mây giữa `orbit3d` (hệ hành tinh cục bộ) và `system3d` (hệ hoàng đạo) vẫn nhảy khi lồng mờ qua điểm nối — rõ nhất ở `Earth` (Ấn Độ có đêm → Úc ban ngày sáng).
  - Trong `orbit3d` đêm đỏ (`saturn-orbit-night.png`), Sao Thổ bệt màu đỏ phẳng mất dải mây so với `system3d` đêm đỏ.
  - Chồng nhãn 3D có sẵn ở cụm Mặt Trăng/Sao Thổ và vùng nhân Mặt Trời trong chế độ `Galactic`; bottom dock cắt ngắn chữ trên màn hẹp (`Solar / System •...`, `So...`, `Sat...`).
  - Thanh công cụ tốc độ quay `10 h 39 min per turn` vẫn hiện trong `system3d` khi đang bám Sao Thổ (tính năng có sẵn của `body-spin.js`).
  - Chưa kiểm thử trên điện thoại thật (chụm 2 ngón đa điểm thực tế, nút Back phần cứng Android, vùng an toàn notch, hiệu năng WebView).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-261-detail-card` (CHƯA gộp vào `main`)

**Luật Git:** Không push, không merge vào `main` (`origin/main` giữ nguyên tại `e1e2219`). Chỉ đẩy lên `origin/feat/sky-261-detail-card`.

### `SKY-261` — Làm gọn thẻ hồ sơ thiên thể (`#detail-sheet`)
- **Tệp mới/sửa chính:** `assets/detail-card.css`, `assets/detail-card.js`, `index.html`, `sw.js`, `tests/sky-261-detail-card.test.mjs`, `docs/verification/sky-261/`.
- **Nội dung thay đổi:**
  1. **Đầu thẻ 2 hàng:** Hàng 1 (`.sk-head`) chỉ còn tiêu đề thiên thể (tối đa 2 dòng, hiện đủ, không `"…"`) + nút phóng to (`.pd-expand-btn` từ `SKY-258`) + nút đóng (`#btn-close-detail`). Hàng 2 (`#det-head-actions`) chứa `Du hành`, `Nghe/Dừng`, `Kể chuyện`, mỗi nút cao **`44px`**.
  2. **Tên & `#det-sub`:** ẩn `#det-sub` khi rỗng, `"--"`, hoặc trùng/nằm trong tiêu đề (`SkyDetailCard.shouldHideSub()`).
  3. **Gộp 3 ô Cấp sáng / Phương vị / Độ cao** thành 1 dòng gọn không khung (`#det-metrics-line`, giữ nguyên ID `det-mag`, `det-az`, `det-alt`): ví dụ `"Độ sáng 14,6 · Hướng 249° T · Cao -37°"` / `"Mag 14.6 · Az 249° W · Alt -37°"`. Thiếu trường nào thì ẩn luôn trường đó và dấu `·` thừa (không hiện `"--"`). Thêm dòng giải thích tầm nhìn ngắn (`#det-vis-hint`) tính từ số thật (`alt < 0`: `"Đang ở dưới chân trời"`, mắt thường / ống nhòm / kính thiên văn).
  4. **Ẩn hẳn `#det-sound-card`** cho mọi loại thiên thể (`display: none !important` + luôn giữ class `hidden`), vẫn giữ nguyên phần tử trong DOM vì test đọc `#det-sound-method` và `#det-sound-badge`. Nút `Nghe/Dừng` trên đầu thẻ chạy đầy đủ và đổi trạng thái `aria-pressed` + `.is-playing`.
  5. **Định dạng thời gian & nhãn:** VI `"Look-back Time:"` → **`"Ánh sáng đi mất:"`**; thời gian dưới ngày viết `"giây"` / `"phút"` / `"giờ"` (`328,7m` → **`"5,5 giờ"`**, `79,4m` → **`"79 phút"`**), giữ nguyên định dạng `ly >= 0.001` để không vỡ test hiện có.
  6. Hỗ trợ đầy đủ VI/EN, chế độ đêm đỏ `.night-vision`, và kéo/đổi cỡ thẻ `SKY-258` kể cả thu nhỏ `320×240`.
- **Kiểm tra trên RTX 3050 (`ERRORS: 0`, `trunc=false`, `scrollX=false`, `sndCard=false`, `sndMethodDom=true`, `h=[44,44,44]`):**
  - 6 thiên thể: `Pluto` (`5,5 giờ`, `Đang ở dưới chân trời` ở `1366×768` / `Cần kính thiên văn` ở `773×337`), `Betelgeuse` (`Mắt thường thấy rõ`), `M31` (`Mắt thường thấy rõ`), `Moon` (`1 giây`), `SgrA` (hố đen, tự ẩn `mag` thiếu → `"Hướng 212° TN · Cao -68°"`), `TRAPPIST_1e` (ngoại hành tinh, `Cần kính thiên văn`).
  - Kích thước: `384×677`, `773×337`, `1366×768`, và khi thu nhỏ hết cỡ **`320×240`** (trước: `trunc=true`, `scrollX=true`; sau: `trunc=false`, `scrollX=false`).
  - Nút âm thanh: `"🎧 Nghe" (false)` → `"⏹ Dừng" (true)` → `"🎧 Nghe" (false)`.
- **Verification Gate (`AGENTS.md` §7):**
  - Targeted (`worker`, `mobile/subscription`, `sky-261`, `sky-219`, `cosmic-audio-compass`, `panel-drag`, `sky-223`, `what-if`, `sky-255`): **77/77 qua** (`exit 0`).
  - `node --test tests/*.test.mjs`: **1.108/1.110 qua** (2 lỗi duy nhất là CRLF Windows cục bộ trên `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chỗ còn yếu & chưa kiểm tra được:**
  - `formatTravelTimesRaw` vẫn giữ nguyên chuỗi sẵn có cho `ly >= 0.001` (`"2,54M năm"`, `"44,8B tỷ năm"` lặp chữ `M`/`B` với `tr năm`/`tỷ năm` trên `M31`) vì test hiện có khoá format đó.
  - Ở thẻ `M31` (DSO có ảnh gallery), khối ảnh `SkyDsoGallery` đẩy dòng thông số xuống dưới phần cuộn đầu tiên trên `1366×768`.
  - Ở `Pluto` tiếng Việt, tiêu đề vẫn ghép `"Pluto — Sao Diêm Vương"` do `objTitleWithId()` tự nối mã ID tiếng Anh trước tên tiếng Việt.
  - Trong `after-1366x768-sgr-a.png`, thẻ gợi ý thao tác nổi ở đỉnh khung 3D chồng nhẹ lên dòng tiêu đề của `#detail-sheet`.
  - Chưa thử trực tiếp trên điện thoại thật.

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-263-nebula-soul`

**Luật Git:** TUYỆT ĐỐI KHÔNG push, merge hay đẩy đè lên `main` (`origin/main` giữ nguyên tại `e1e2219`). Chỉ đẩy lên `origin/feat/sky-263-nebula-soul`.

### Bước 0 (commit `ea7207a`)
- Trả cả 6 tinh vân (`M16`, `M42`, `M1`, `NGC7293`, `NGC3372`, `M20`) về đường vẽ từ ảnh tại commit `4a59733` trên `assets/dso-render.js`, `assets/nebula/nebula.js`, `assets/starflight/universe.mjs`, `nebula.html`.
- Gỡ sạch `assets/nebula/*.vol` (66 MB), `volumes.json`, `volumetric.mjs`, `tools/models/nebula/build_nebulae.py`, `tests/sky-257-nebula.test.mjs`, và bỏ khỏi `index.html`, `sw.js`, `tools/build-packs.mjs`.

### `SKY-263` — Tinh vân có hồn (3 lớp từ ảnh thật CC BY 4.0)
- **Tệp mới/sửa:** `tools/nebula/bake_soul.py`, `assets/nebula/soul.js`, `assets/nebula/soul/{M16,M42,M1,NGC7293,NGC3372,M20}-{gas.webp,depth.webp,stars.bin}`, `assets/nebula/CREDITS.md`, `assets/nebula/nebula.js`, `nebula.html`, `assets/dso-render.js`, `assets/starflight/universe.mjs`, `index.html`, `sw.js`, `tests/sky-263-nebula-soul.test.mjs`, `docs/verification/sky-263/`.
- **Ảnh gốc thật CC BY 4.0:** `M16` (ESA/Webb `weic2216b`), `M1` (ESA/Webb `weic2326a`), `M42` (ESO `eso1723a`), `NGC7293` (ESO `eso0907a`), `NGC3372` (ESO `eso1250a`), `M20` (ESO `eso0930a`). **Tổng dung lượng cả 6 tinh vân: ~2,2 MB** (nhẹ hơn ~30× so với 66 MB `.vol`).
- **Kiến trúc 3 lớp (`assets/nebula/soul.js`):**
  1. **Khí relief 3D mượt:** bù phối cảnh từ hướng Trái Đất (`+Z`) để khớp bóng & màu ảnh thật; làm mượt cạnh dốc (`vSlope`) và mờ dần sang lớp hạt khi xoay ngang (`angleFade`) nên không còn khe xếp bìa hay tam giác nhọn.
  2. **Hạt khí/bụi mịn (`175k–210k` PC / `54k–62k` điện thoại):** lấy mẫu tất định theo CDF độ sáng + biên Sobel (học ý tưởng `vawe.dev/blog/image-points`, viết mới từ đầu); cỡ điểm kẹp mảnh `1.0–2.6 px` (không phình đốm tròn to khi bay sát); tự giảm `drawRange` khi FPS tụt.
  3. **Sao thật đa chiều sâu (`NST1`, `3.200` sao tách từ ảnh + `2.400` sao quầng cầu 360°):** tắt hộp chữ nhật sao ở 90°, che mờ sao sau trụ bụi/làn bụi bằng `depth.webp` kênh B. Chưa khớp được Gaia trực tiếp nên đánh dấu trung thực là minh hoạ.
- **Nhãn nguồn trung thực:** `"Màu và vân khí từ ảnh thật, chiều sâu minh hoạ."` (kèm giữ câu tương thích `tests/nebula.test.mjs`).
- **Kiểm tra giấy phép kho tham khảo:** `profitelai/space-circle` (MIT, tham khảo ý tưởng); `km6am/starfield3d` (không rõ giấy phép — **không** chép mã); `AstroTaj91/nebula-relief` & `orion-nebula-3d` (không tìm thấy công khai — **không** chép mã).
- **Hiệu năng & lỗi trên GPU thật (`RTX 3050 D3D11`):** **60 FPS** với `M16` (`210.000` hạt + `5.600` sao), `ERRORS: 0 []`, video bay xuyên `docs/verification/sky-263/M16-flythrough.webm` (~4,1 MB).
- **Phản biện độc lập:**
  - **Pass #1:** `0/14 >= 8/10` (viền cắt bầu dục/tròn cứng, màu phấn cháy sáng, vỏ `M1`/`NGC7293` tách `()`/`||` ở 90°, mặt tam giác lộ ở `M16-closeup`, khung sao chữ nhật 90°). Đã sửa toàn bộ.
  - **Pass #2:** `NGC7293-earth-front.png` đạt **`8,1/10`**, `M42` `7,3`, `M16-closeup` `7,2`, `M1` & `M16-ui` `7,0`. Hết hẳn góc tam giác nhọn; còn lại hộp sao dọc `M16`/`M20`, cạnh cắt nhẹ trên `NGC3372`/`M20`/`M1`, và cháy sáng nhẹ `NGC3372`/`M20`. **Đã vá tiếp lượt cuối** (`extraHalo: 2400`, bo sao tròn theo `min(uHalf.x, uHalf.y)`, viền hữu cơ sóng `nOrg`, hạ phơi sáng `NGC3372`/`M20`, tăng mật độ cầu nối lõi 3D `0.56` cho `M1`/`NGC7293`) và mở ảnh xác nhận bằng mắt.
- **Verification Gate (`AGENTS.md` §7):**
  - `node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/sky-263-nebula-soul.test.mjs`: **37/37 qua**; `tests/nebula.test.mjs` + `sky-263-nebula-soul.test.mjs`: **5/5 qua**.
  - `node --test tests/*.test.mjs`: **1.101/1.104 qua** trước khi vá nhãn `nebula.js` (nay `nebula.test.mjs` đã qua, chỉ còn 2 lỗi CRLF Windows cục bộ trên `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chỗ còn yếu & chưa kiểm tra được (báo thẳng):**
  - `M42` (`eso1723a`) còn vết hõm/quầng sao xanh ở góc trái dưới và vài chấm vòng đỏ nhỏ do tách sao thuần NumPy không có trọng số ML (`StarNet++`/`nox`).
  - Chưa chạy được `nox` hay `starrem2k13` (máy không có TensorFlow/PyTorch weights; đã dùng thuật toán sigma-clipping đa tỷ lệ NumPy tự viết trong Blender 5.3).
  - Chưa đối chiếu chéo danh mục sao Gaia DR3 trực tuyến cho các sao cụ thể trong khung `M16`/`M42`; chiều sâu sao hiện ghi rõ là minh hoạ.
  - Chưa chạy Critic Pass #3 sau lượt vá viền hữu cơ/sao tròn 360°/phơi sáng cuối cùng (đã tự mở 6 ảnh kiểm tra).
  - Chưa thử trên điện thoại thật (FPS với `54k–62k` hạt, nhiệt, bộ nhớ WebView).

## Bàn giao ngày 02/01/2027 · Nhánh `feat/sky-259-camera` (CHƯA gộp vào `main`)

**Luật Git:** Không push, không merge vào `main` (`origin/main` giữ nguyên tại `aec803c`). Chỉ đẩy lên `origin/feat/sky-259-camera`.

### VIỆC 0 — Sửa test đỏ trên `main` sau `aec803c` (commit `fea0010`)
- Chạy `node --test tests/*.test.mjs` trên `aec803c`: `1.099/1.101` qua, `2` lỗi:
  1. `tests/packs.test.mjs:61` (`assets/packs.json is up to date`): `assets/lab/ship/data/cfd-checks.json` bị ghi hash CRLF Windows (`247c6919,1yh`) thay vì hash LF trong git (`d260c478,1uk`). Đã khôi phục hash LF ở commit riêng `fea0010`.
  2. `tests/packs.test.mjs:197`: regex `/\n/` không khớp bản checkout CRLF cục bộ trên Windows cho `_headers` (blob trong git là LF; không sửa test chỉ để qua).

### VIỆC 1 — `SKY-259`: Giao diện camera kiểu iPhone
- **Tệp mới/sửa chính:** `assets/ar-camera.css`, `assets/ar-camera.js`, `index.html`, `sw.js`, `tests/sky-259-camera.test.mjs`, `docs/verification/sky-259/`.
- **Tính năng & thiết kế:**
  - Bộ icon SVG hình học tự vẽ đồng nhất nét `1.85px` (không tài sản Apple, không emoji): đóng (`×`), căn theo Mặt Trời/Trăng (`cal`, dùng chung `calibrateArSunMoon()` với `#btn-ar-calibrate`), đặt lại (`reset`), đổi camera (`flip`), nút bật/tắt lớp sao `AR` (ngôi sao 4 cánh + chòm sao), thumbnail ảnh vừa chụp (`photo`).
  - Bỏ thanh chữ `#ar-hint` và toàn bộ emoji trong `#ar-bar`, `arCameraHelp()`, `#snap-sheet` (`SNAP_ICONS` đơn sắc). Vẫn giữ đầy đủ `aria-label` VI/EN.
  - Dưới: giữa là nút chụp tròn trắng 72px (vòng kép), trái là ảnh vừa chụp (`52px`), phải là đổi camera (`52px`), phía trên là nút `AR` (bật sáng vàng ấm, tắt xám mờ). Trên: trái đóng, phải căn Mặt Trời/Trăng + đặt lại. Màn ngang ngắn `773×337`: dải 1 cột dọc sát cạnh phải kiểu iPhone.
  - Khi tắt `AR`: ẩn hoàn toàn `#sky-webgl-canvas` và `#sky-canvas`; `snapGrab()` chụp đúng camera với tỷ lệ khung khớp chính xác viewport (ví dụ `768×1354` trên `384×677` DPR=2).
  - Bấm chụp: chớp màn hình nhẹ, rung ngắn `navigator.vibrate(18)`, ảnh bay về ô góc trái; **không** bật bảng ngay. Chạm ô ảnh nhỏ mới mở `#snap-sheet`.
  - Tôn trọng `prefers-reduced-motion`, chế độ đêm đỏ `.night-vision` (tông đỏ trầm bảo vệ thị lực đêm `#8c1610`/`#b8261d`), vùng an toàn `env(safe-area-inset-*)`, vùng chạm `≥ 44px`, giữ nguyên quyền riêng tư `isPrivateMySky()` và cài đặt ghi địa điểm cũ.
  - **Android WebView save:** `mobile/android/app/src/main/java/app/skywardx/mobile/MainActivity.java` chưa có `DownloadListener` hay plugin `MediaStore`, nên `<a download href="blob:...">` không tải được trong app Android. `snapSave()` nay phát hiện `SkyARCamera.isNativeAndroid()`, **không** báo `"Đã lưu ảnh"` / `"Photo saved"`, làm mờ nút `Save` và hiện thông báo trung thực ngay trong `#snap-sheet`.
  - **Hai vạch xanh gần Procyon:** **ảnh gốc của chủ dự án không được đính kèm trong phiên này**, nên không thể soi trực tiếp pixel ảnh gốc. Tuy nhiên khi kiểm tra mã và ảnh render `2027-01-02`, phát hiện `drawMeteorsLayer()` (`index.html:15758`) vẽ vệt sao băng mùa (Quadrantids đầu tháng 1) bằng màu xanh ngọc `#4AC29A` khi `hero.active === true` (thấy trực tiếp trong ảnh `before-*` và `after-*` lượt 1). Đã làm dịu màu vệt sao băng sang `#D9F7EE` khi `state.cameraOn === true` để đỡ giống vết xước xanh trong chế độ camera; không kết luận dứt điểm thay cho ảnh gốc chưa được gửi.
- **Kiểm chứng trên GPU thật & Phản biện độc lập:**
  - WebGL renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)`, `ERRORS: 0`, `layout issues: []` trên cả 4 kích thước `384×677`, `576×1280`, `773×337`, `1366×768`.
  - **Pass #1 (agent phụ mới):** `12/13` ảnh `< 8/10` (`captured-ar-on.jpg`: `8.5/10`). Phát hiện: icon `AR` giống biểu đồ, `flip`/`cal` rối, `#snap-sheet` còn emoji & viền đen, night-vision quá chói hồng cam, toast cắt chữ/đè nút nhanh khi từ chối camera, dải ngang `773×337` quá rộng. Đã sửa toàn bộ.
  - **Pass #2 (agent phụ mới):** `8/14` ảnh camera đạt `8/10`, `5` ảnh `7/10`, `1` ảnh `6/10` (TB `7.5/10`), **phát hiện lỗi P0 đặc tả CSS**: `#sky-stage.sk-wide #ar-bar.ar-bar` thắng `.phone-shell:not(.ar-full) #ar-bar` khiến `#ar-bar` lộ ra trên màn máy tính khi không mở camera (`procyon-2027-01-02.png`). **Đã sửa ngay sau Pass #2**, khóa chặt bằng selector độ ưu tiên cao hơn + unit test + chụp lại xác nhận `procyon-2027-01-02.png` sạch hoàn toàn `#ar-bar`, `"Compass permission denied"` gọn 1 dòng, nút `Save` Android mờ đúng nghĩa và toast từ chối camera gọn 2 dòng rõ ràng.
- **Verification Gate (`AGENTS.md` §7):**
  - `node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/sky-259-camera.test.mjs tests/ar-fov.test.mjs tests/my-sky-export.test.mjs`: **47/47 qua**.
  - `node --test tests/*.test.mjs`: **1.103/1.105 qua** (2 lỗi duy nhất là CRLF Windows trên `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chưa kiểm tra được trên điện thoại thật & còn yếu:**
  - Chưa test thực tế trên iPhone / Android thật (notch/tai thỏ, dynamic island, camera thật trước/sau, cử chỉ chụm 2 ngón đa điểm, la bàn phần cứng, rung haptic, `requestFullscreen`, và nút Chia sẻ native trong WebView Android).
  - Giữ `#ar-video` camera trước **không lật gương** để khớp góc chiếu sao của `SkyARFov.facingView`.
  - Nút `Save` trong app Android chỉ thông báo rõ là chưa hỗ trợ tải trực tiếp (chưa viết plugin Java `MediaStore`).
  - Banding nhẹ trên nền trời hoàng hôn trơn của stream giả lập (`captured-ar-off.jpg`) và chưa tự động ẩn nhãn sao phía sau các nút ở mép (`M47`, `Hydra`, `γ² Vel`, `Adhara`).
  - Chưa chạy thêm một lượt phản biện thứ 3 sau lần vá P0 CSS specificity cuối cùng (đã tự mở ảnh xác nhận bằng mắt).

## Bàn giao ngày 02/01/2027 · Đã gộp đủ vào `main` (`SKY-255`, `SKY-256`, `SKY-257`, `SKY-258`)

Cả hai nhánh `feat/sky-255-256-quality` (`427081a`) và `feat/sky-257-258-nebula-panel` (`68c2404`) đã được gộp sạch vào `main` theo yêu cầu của chủ dự án (`assets/packs.json` dựng lại đầy đủ cả PBR hạm đội lẫn khối tinh vân `SVL1`).

## Chi tiết `feat/sky-257-258-nebula-panel` (`SKY-258` + `SKY-257`)

### 1. `SKY-258` — Phóng to / thu nhỏ hộp thoại hồ sơ (commit `07e21cd`)
- **Tệp sửa:** `app/ui/panel-drag.js`, `assets/panel-drag.css`, `index.html`, `tests/panel-drag.test.mjs`, `docs/verification/sky-258/`.
- Desktop: kéo 4 cạnh + 4 góc đổi kích thước (con trỏ đúng hướng), giữ `min 320×240`, giới hạn trong khung màn hình & tránh thanh điều hướng; phím mũi tên đổi `16px` (`Shift: 48px`).
- Nút phóng to/thu nhỏ cạnh nút đóng (`36×36px` desktop, `44×44px` mobile toàn màn hình), nhớ cỡ qua `localStorage`, nhấp đúp tiêu đề đặt lại cỡ/vị trí mặc định.
- Đúng VI/EN, không vỡ dòng nút tiêu đề, không cuộn ngang, hỗ trợ chế độ đêm đỏ `.night-vision`.
- Đã sửa tương tác `sheetManager` (`measure()`/`apply()`) không ghi đè kích thước khi `pdSized === "1"` hoặc `.pd-expanded`.
- Kiểm thử Playwright RTX 3050 (`ERRORS: 0`): `PC_RESIZED 656×288`, `PC_EXPANDED 1350×635`, `PC_RESET 560×547`, `MOB_EXPANDED 384×554` (`bottom=605 < navTop=611`, `scrollX=false`).
- Unit test `tests/panel-drag.test.mjs`: **6/6 qua**.

### 2. `SKY-257` — Tinh vân 3D thể tích thật (`SVL1`)
- **Tệp mới/sửa chính:**
  - `assets/nebula/volumetric.mjs`: **một bộ raymarcher WebGL2 GLSL3 duy nhất** dùng chung cho cả màn hình chính (`assets/dso-render.js`), trang Bay vào tinh vân (`assets/nebula/nebula.js`, `nebula.html`) và Starflight (`assets/starflight/universe.mjs`). Hỗ trợ `Data3DTexture`, tắt hoàn toàn ghép ảnh phẳng cho 6 tinh vân đã dựng (các DSO khác giữ ảnh phẳng + giới hạn góc xoay), hấp thụ bụi Beer-Lambert cho sao 3D nằm trong khối khí, chế độ đêm đỏ `uNightVision`, chế độ HDR tuyến tính `uLinearOut` cho `FilmKit`, `premultipliedAlpha: true`, và detail 3-octave domain-warped ridged FBM khi tiến gần.
  - `tools/models/nebula/build_nebulae.py`: bộ dựng 3D thuần NumPy + FFT turbulence `96³` chạy trong Blender 5.3.1, xuất `SVL1` thô **không `.gz`** ở lưới **`144×144×122`** (máy tính) và **`68×68×57`** (điện thoại) kèm `volumes.json`.
  - `assets/nebula/CREDITS.md`: ghi rõ nguồn nghiên cứu 3D (`McLeod 2015`, `Wen & O'Dell 1995`, `O'Dell 2004`, `Martin 2021`) và tuyên bố rõ màu đối chiếu từ ảnh đo, **chiều sâu là mô hình dựng theo nghiên cứu**.
  - `assets/nebula/{M16,M42,M1,NGC7293,NGC3372,M20}.vol` + `-lo.vol` + `volumes.json`:
    - Desktop: `10.13–10.14 MB` mỗi tệp (dưới trần `20 MB`).
    - Mobile: `1.07–1.08 MB` mỗi tệp (dưới trần `5 MB`).
    - Không có tệp `.gz`.
  - `index.html`, `nebula.html`, `sw.js`, `tools/build-packs.mjs`, `assets/packs.json`, `tests/sky-257-nebula.test.mjs`, `docs/verification/sky-257/`.
- **GPU & Hiệu năng (RTX 3050 thật, `1366×768`, `144×144×122`):**
  - GPU: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)` (không phải SwiftShader).
  - `M16`: idle `6.46 ms` (`154.9 fps`), rotating `6.70 ms` (`149.2 fps`).
  - `M42`: idle `5.07 ms` (`197.4 fps`), rotating `5.13 ms` (`195.1 fps`).
  - `M1`: idle `3.05 ms` (`328.1 fps`), rotating `2.82 ms` (`354.8 fps`).
  - `NGC7293`: idle `3.34 ms` (`299.3 fps`), rotating `2.99 ms` (`335.0 fps`).
  - `NGC3372`: idle `5.13 ms` (`195.0 fps`), rotating `4.95 ms` (`202.1 fps`).
  - `M20`: idle `5.66 ms` (`176.7 fps`), rotating `5.54 ms` (`180.5 fps`).
  - Tất cả vượt xa ngưỡng `≥ 45 fps` khi xoay và `≥ 60 fps` khi đứng yên.
- **Đánh giá độc lập (2 lượt agent phụ mới khó tính, 16 ảnh `docs/verification/sky-257/`):**
  - **Pass #1:** trung bình **`2.22 / 10`** (`0/16 ≥ 8/10`). Phát hiện: mặt cắt phẳng `front_clear` ở `M16`, viền trứng ellipsoid, `uLinearOut` nhân `0.55` làm xỉn live view, sọc `ign`, `M1` đặc cam-xám, UI mobile che giữa `M16`.
  - **Pass #2 (sau khi dựng lại `144×144×122` + sửa shader + sửa UI mobile):** tăng lên **`3.41 / 10`** (`0/16 ≥ 8/10`; cao nhất **`5.5/10`** trên `NGC 7293`, `M16-turntable-36` **`4.5/10`** xác nhận 3D thật 360° không còn mặt cắt phẳng hay viền hộp, khung hình live sạch HUD và hết sọc `ign`).
- **Verification Gate (`AGENTS.md` §7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/panel-drag.test.mjs` + `tests/sky-257-nebula.test.mjs`: **10/10 qua**.
  - `tests/nebula.test.mjs`: khôi phục cụm `"Chiều sâu là dựng thêm"` trong `assets/nebula/nebula.js` để khớp test.
  - `tests/*.test.mjs`: **1.097/1.099 qua** (trước khi sửa 1 dòng `nebula.js`; 1 lỗi còn lại là regex EOL `\n` CRLF Windows trên `_headers` trong `tests/packs.test.mjs`).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: exit 0; `node tools/build-packs.mjs`: exit 0.

### Chỗ còn yếu & chưa kiểm tra được (báo cáo trung thực)
- **Chất lượng nghệ thuật chưa đạt mức phim/bảo tàng (`0/16 ≥ 8/10` ở Pass #2):**
  - `M1` (`1.5–2.0/10`): các sợi filament tạo từ 64 đoạn capsule còn thô/dày kiểu ống nhựa màu cam-xanh lá quanh quả cầu cyan, chưa ra mạng tơ mảnh Rayleigh-Taylor như ảnh SITELLE/Hubble.
  - `NGC3372` (`2.0–2.5/10`) và `M42` (`2.5–3.0/10`): hình khối còn mềm kiểu bông gòn, thiếu vách bụi sắc nét, hốc Keyhole/Fish's Mouth tối sâu và cụm sao xanh dày.
  - `M16` (`3.5–4.5/10`): cấu trúc 3 trụ đúng độ sâu 3D McLeod 2015 ở cả 36 góc, nhưng còn mờ ở zoom 200%/FLY 8–12, halo xanh hơi trơn và trụ thiếu lõi bụi sẫm + viền vàng mảnh sắc.
  - `M20` (`3.0–3.5/10`): các vệt bụi chia ba còn mảnh/nhòe và đám mây xanh phía trên hơi đều.
  - `NGC7293` (`5.5/10`, đẹp nhất bộ): lõi trong, sao lùn trắng và vòng cam nhìn tốt nhưng vân còn vệt mờ hướng tâm thay vì đầu knot sắc cạnh.
  - Trên mobile `384×677`, thẻ tiêu đề thu gọn phía dưới vẫn che phần đáy phân tử của `M16`.
- **Chưa kiểm tra được:**
  - Chưa test trên **điện thoại vật lý** (FPS, nhiệt, cảm ứng, bộ nhớ VRAM khi tải `-lo.vol`).
  - Chưa chạy lại `cd mobile && npm test && npm run build` trong worktree mới vì `mobile/node_modules` chưa được cài đặt cục bộ tại worktree này.
  - Chưa chụp kiểm chứng trực tiếp tinh vân SVL1 trong luồng bay thật của `starflight.html` (chỉ kiểm chứng offline `capture-sky257.mjs` và live `nebula.html` ở 4 cỡ màn hình).
## Chi tiết `feat/sky-255-256-quality` (`SKY-255` + `SKY-256`)

### Chuỗi commit trên `feat/sky-255-256-quality`
- `d2f51ce` — **SKY-255**: làm gọn bảng `#cockpit-route-sheet` ("Chọn điểm đến" / "Xác nhận chuyến bay") với CSS/JS tách riêng (`assets/cockpit-route-sheet.css`, `assets/cockpit-route-sheet.js`), thêm vào `sw.js`, test `tests/sky-255-route-sheet.test.mjs` (**2/2 qua**). Mặc định chỉ có tiêu đề/đóng, dòng Từ/Tới + Đổi, 2 gợi ý (`Mặt Trăng`, `Sao Hỏa`), 1 dòng gọn `"9,55 AU · Ánh sáng 79 phút · Voyager 3 năm"` (bỏ `"79,4m"`, bỏ `"Dự kiến tắt"`), `"Tùy chọn thêm"` thu gọn, `🚀 Du hành` + `Chỉ chọn`, và liên kết `"Bay tàu không gian →"`. Chữ `>=13px`, vùng chạm `>=44px`, **không cuộn ngang/dọc ở `384×677`** (`scrollH = clientH = 560`), hỗ trợ đầy đủ VI/EN và chế độ đêm đỏ (`night-vision`). Ảnh trước/sau: `docs/verification/sky-255/`.
- Commit kế tiếp — **SKY-256**: dựng lại hoàn toàn 4 con tàu nhìn từ ngoài trong **Blender 5.3.1** (`tools/models/starflight/fleet_hq_parts.py`, `tools/models/starflight/fleet_hq.py`) dựa trên tài liệu công khai NASA/ESA (Orion/ESM, ISS HRS/PVTCS, gạch nhiệt TPS, ống xả RS-25; ghi nguồn tại `assets/starflight/CREDITS.md`), không vá công thức `fleet.py` cũ, không logo hãng thật.
  - **Định dạng & ngân sách mới** (`assets/starflight/fleet/`, gzipped GLB `.skm` đủ UV `[0,1]`, mã lớp vật liệu `0..9` trong `COLOR_0.a`, kèm 3 bản đồ WebP nướng BVH: `-nm.webp`, `-ao.webp`, `-rm.webp` và bản `-lo` cho điện thoại):
    - `pelagos`: desktop **64.288 tam giác / 1,54 MB** (< 300k / 12 MB) | mobile **47.280 / 1,07 MB** (< 60k / 3 MB).
    - `nautilus`: desktop **44.344 / 1,13 MB** | mobile **35.560 / 0,82 MB**.
    - `mobula`: desktop **44.612 / 1,15 MB** | mobile **34.740 / 0,81 MB**.
    - `elytra`: desktop **19.896 / 0,65 MB** | mobile **16.720 / 0,47 MB** (có thêm `omsEngines` trong `rig.json`).
  - **Dựng hình & hiển thị (`exterior.mjs`, `fleet-catalog.js`, `bridge.css`):** Shader GGX PBR, lấy mẫu normal/AO/roughness/heat, ánh phản chiếu bầu trời + ánh hắt hành tinh mặt tối, ACES filmic, specular AA `1.15`, họng ống xả rỗng tối sâu khi nghỉ (không còn đĩa xanh phẳng), luồng phụt chân không nở ra khi đẩy kèm đường cong ga mũ và Mach-shock, MLI vàng Kapton nhăn đa tầng hữu cơ, gạch TPS đen nhám, 5 vật liệu chọn sẵn (`titanium`, `steel`, `carbon`, `ceramic`, `akasha` xà cừ Fresnel), ống kính telephoto `36°` cân khung hình `384×677` / `773×337` / `1366×768` / `1871×897`, ẩn `#reticle` khi xem ngoài tàu, rút gọn `#radio` trên màn ngang thấp `<500px` (`white-space:nowrap`).
  - Cập nhật `tests/nemo.test.mjs` khớp hợp đồng UV/maps/ngân sách mới (giữ nguyên toàn bộ test), cập nhật `assets/packs.json`.

### Kiểm chứng thực tế trên phần cứng
- **WebGL2 GPU xác nhận:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)` (không phải SwiftShader).
- **Hiệu năng riêng lớp tàu `pelagos` ở `1366×768` (RTX 3050, 120 khung):** v1 `1,696 ms` (~590 fps), v2 `2,956 ms` (~338 fps), v3 **`3,390 ms` (~295 fps)**, **0 lỗi WebGL (`ERRORS: 0`)**.
- **Quy trình kiểm duyệt:**
  1. Duyệt 8 góc đất sét (`clay-<id>-*.png`) + cận cảnh lòng ống xả trước khi nướng bản đồ (phát hiện và sửa nắp phẳng bịt miệng ống xả, khớp vòng rời, xuyên giằng tản nhiệt, vách tròn thừa dưới bụng `elytra`, thanh chéo thừa `mobula`).
  2. **Critic Pass #1** (agent phụ mới): trung bình thấp hơn chuẩn 8/10 → đã sửa toàn bộ 5 nhóm lỗi chính (lửa + đường cong ga, MLI hết sọc, vách sau 48 cạnh + ống dẫn, `elytra` vách nâng dẹt + `omsEngines`, `mobula` nacelle + cánh dihedral, tách 5 vật liệu, khung hình `773×337`).
  3. **Critic Pass #2** (agent phụ mới, blind v2): điểm trung bình **5,57 / 10** (`live-starflight-1366x768.png` và `1871x897.png` cao nhất **7,5 / 10**, **0/15 ≥ 8/10**). Đã tiếp tục **Pass #3** sửa các lỗi cụ thể: bỏ vết cắt "hàm cá mập" dưới cằm `mobula`, đưa kính lái `elytra` nhô rõ khỏi mặt dốc, làm dày kiềng 3 chân chảo ăng-ten, sửa dấu `pitch` cho `Top 3/4`, đổi `5mats` sang góc trước 3/4 để thấy toàn thân đổi vật liệu, làm dịu rìa lửa lông vũ & bỏ quả cầu trắng miệng ống xả, thêm độ sâu lòng ống xả nghỉ, sửa wrap nút `Show map` ở `773×337`.
- **Verification Gate (`AGENTS.md` §7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/*.test.mjs`: **1.092 / 1.094 qua** (2 lỗi duy nhất đều có sẵn từ baseline trước khi sửa: CRLF Windows trên `cfd-checks.json` & regex `\n` trên `_headers` trong `tests/packs.test.mjs`).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: exit 0.
  - `mobile`: `npm.cmd test` **10/10 qua**, `npm.cmd run build` exit 0 (cảnh báo `SKYWARD_API_ORIGIN is not set`).

### Chỗ còn yếu & chưa kiểm tra được (trung thực)
- **Điểm chuyên gia:** Sau Pass #3 mình đã tự kiểm lại các ảnh v3 chính nhưng **chưa chạy thêm Critic Pass #3**; bản v2 bị Critic Pass #2 chấm trung bình **5,57/10** (0/15 ảnh ≥ 8/10) nên vẫn chưa đạt mức CGI điện ảnh/NASA photorealistic:
  - `pbr-elytra-zoom.png` (92% thrust): lòng ống xả chính còn hơi sáng trắng đều khi nhìn chéo vào vì dải `smoothstep(8.7, 6.85, vP.z)` chưa chuẩn hóa theo chiều dài riêng của `elytra` (`z_exit = 7.85`).
  - Nắp bụng TPS của `elytra` và sườn cong `mobula`/`nautilus` vẫn dùng ghép khối hình học cứng, chưa có chi tiết đường ống/bơm/piston vi mô như phim Hollywood.
  - Ở `773×337` và `384×677` live, giao diện HUD và `ASTRA` vẫn chiếm nhiều diện tích dọc, chevron mũi tên vàng đôi khi nằm sát thân tàu, và cánh tản nhiệt nhìn gần cạnh vẫn hơi răng cưa.
  - `pbr-pelagos-zoom.png` / `strip-pelagos-24frames.png`: lúc cháy 92–100% luồng phụt còn hơi đều tay, chưa có nhiễu hạt khí động phức tạp.
- **Chưa kiểm tra được:** Chưa test trên **điện thoại vật lý** (FPS, nhiệt, cảm ứng, pin); chưa chạy lại trọn bộ 164 E2E `app.e2e.mjs` (đã test toàn bộ unit test + build + kiểm tra `starflight.html` 4 cỡ + `lab.html` trực tiếp); chưa chụp riêng màn phóng Point Nemo đang chạy (chỉ xác minh `lab.html` load sạch và `fleet-catalog.js` tương thích).

## Bàn giao ngày 01/01/2027 · nhánh `feat/sky-253-254-flight-view` (Hoàn tất Gói A → F)

**Chỉ đẩy nhánh `feat/sky-253-254-flight-view`, không đẩy `main`** (`origin/main` giữ nguyên `835a6d1`).

### Chuỗi commit trên `feat/sky-253-254-flight-view`
- `49a8c80` — kế hoạch SKY-253/254.
- `98733b6` / `835a6d1` — **Gói A + B (`SKY-253`)**: chuyển `#cameras` ra ngoài footer với popover responsive (`>=44×44px`).
- `fb60b00` — **Gói C (`SKY-254` bản thô)**: `passage.mjs` 2 lớp vẽ, hướng trôi thật, vùng không gian, hành tinh bay ngang, chế độ Điện ảnh/Thực tế.
- `c6f9985` — **Gói D (`SKY-254` bản đẹp)**: `tools/models/starflight/rocks.py` + 8 mẫu Blender 5.3.1 (6 tiểu hành tinh: `bennu`, `ryugu`, `itokawa`, `eros`, `ida`, `mathilde`; 2 nhân sao chổi: `comet_67p`, `comet_hartley`), 3 mức LOD (`20.000 / 5.000 / 1.200` tam giác), bản đồ normal/AO kiểu cube-atlas `3×2` (tổng máy tính **3,10 MB** / trần 6 MB; điện thoại **0,79 MB** / trần 1,5 MB), tải lười qua `SkyPacks.fetch` + `createImageBitmap(flipY)` (không dùng `blob:`), sao chổi hai đuôi vật lý (ion thẳng ngược hướng Mặt Trời, bụi cong theo tiếp tuyến quỹ đạo độc lập hướng bay tàu), `chaseCameraRig()` tự đổi góc `tail → flank → bow` (nhường ngay khi kéo, chờ 8 giây mới chạy lại), lửa động cơ theo lực đẩy thực kèm rung nhẹ khi tăng lực.
- `a6fd2cc` — **Gói E (bốn con tàu)**: nâng cấp `tools/models/starflight/fleet.py` + `assets/starflight/exterior.mjs` (giữ nguyên dáng và tọa độ động cơ trong `rig.json`), thêm khe tấm vỏ không đều, cửa khoang ghép nối có cổ kim loại & đèn báo, cảm biến quang học, ăng-ten, cụm RCS, cửa càng/đệm hạ cánh, lòng ống xả nhiều lớp gốm-kim loại + vết nhiệt đuôi; 8 lớp vật liệu phân biệt rõ (`0, 1, 2, 20, 21, 22, 23, 24`) và 5 vật liệu chọn sẵn (`titanium`, `steel`, `carbon`, `ceramic`, `akasha`); bản nhẹ `-lo.skm` cho điện thoại (`elytra 7.724t / lo 4.588t`, `nautilus 15.664t / lo 8.036t`, `mobula 15.888t / lo 8.036t`, `pelagos 21.832t / lo 12.108t` sau tinh chỉnh Gói F).
- **Gói F (Ruthless Visual Critic + lượt đánh bóng cuối)**:
  - Subagent `Ruthless Visual Critic` soát toàn bộ ảnh `docs/verification/sky-254/` (và ngữ cảnh `sky-253`), nêu các lỗi P0/P1: vệt bụi quá mảnh khó thấy hướng bay, đá trong suốt lộ sao & cắt ngang vòi phun khi stage gần, bóng hố AO quá gắt/mặt trơn đất sét, đuôi sao chổi viền cứng & sọc vằn, `#watch` đè đuôi tàu ở desktop và joystick đè tàu ở `384x677`/`773x337`, glow động cơ chói lòa, Akasha sọc ngựa vằn Moiré, tia sáng trắng mảnh dọc sườn, vòng Pelagos chưa có cổ ngàm & khe xanh lộ, chụp nhầm Mars thay vì Saturn, ảnh crop đá hụt khung.
  - Đã sửa trực tiếp trong `passage.mjs`, `exterior.mjs`, `nacre.mjs`, `fleet.py` (tăng độ rõ & gradient ấm→lạnh của vệt bụi; đổi vật liệu đá sang đặc `transparent: false` + dither fade + micro-bump đá bụi 3D + nâng sàn `directAO` trong hố giữ mặt tối `0.015` không ánh xanh giả; đuôi sao chổi Fresnel mềm không sọc vằn; thu gọn glow `4.8×` & mờ gốc lửa; làm dịu Akasha + `fwidth` damping; làm mịn vòng Pelagos & thêm cổ ngàm tối `TILE = 24`; lùi/dịch camera thoáng `#watch` và hoàn toàn sạch trên `384x677` & `773x337`; dọn 15 ảnh cũ/hụt khung).
  - Sửa 2 chỗ đồng bộ kiểm thử: `exterior.mjs` chỉ fallback `-lo.skm → .skm` khi HTTP không `ok` (không nuốt lỗi hỏng byte); `tests/e2e/app.e2e.mjs` (`SKY-188` dùng `pelagos*.skm` trên màn cảm ứng `844x390`; `SKY-254` chờ `rocksReady` + 1 vòng warmup `#cabin/#external` trước snapshot bộ nhớ 50 lần bật/tắt).

### Kiểm chứng cuối (Gói F)
- **WebGL2 GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)`.
- **Hiệu năng RTX 3050 (`1366x768`, 120 khung):**
  - Chạy rảnh (10 đá Blender `lod0:2, lod1:2, lod2:6`): **60,0 fps (`16,67 ms`)**, `passageMeanMs = 0,149 ms`, `p95 = 0,3 ms`, `max = 0,4 ms` (thấp xa ngưỡng 3 ms).
  - Lượt chạy sau đánh bóng (khi CPU đang tải nặng song song với E2E SwiftShader & unit suite): `passageMeanMs = 0,19 ms`, `p95 = 0,5 ms`, `max = 1,0 ms` (`19,9 fps` do tải CPU song song).
- **Bộ nhớ (50 lần bật/tắt):** `101/55 → 101/55` (Gói D) và `311/43 → 311/43` (Gói F) — **0 rò rỉ**.
- **Mở Ngoài tàu khi mất mạng:** `197` tệp cached, `rocksReady = true`, 0 lỗi thiếu tài nguyên, 0 `pageerror` (404 duy nhất là `/api/session` trên server tĩnh).
- **Verification Gate (`AGENTS.md` §7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/*.test.mjs`: **1.091/1.092 qua** (lỗi duy nhất là regex `\n` CRLF Windows trên `_headers` trong `tests/packs.test.mjs`; test hash `assets/packs.json` **qua**).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: exit 0.
  - `mobile`: `npm.cmd test` **10/10 qua**, `npm.cmd run build` exit 0 (thiếu `SKYWARD_API_ORIGIN` cục bộ).
- **E2E mục tiêu (`tests/e2e/app.e2e.mjs`):** `SKY-188` **qua** (`59,4 s`), `SKY-253` **qua** (`310,7 s`), `SKY-254` **qua** (`70,4 s`).

### Ảnh & dải khung hình chính (`docs/verification/sky-254/`)
- Bay & so sánh hướng trôi: `f-moon-accel-titanium.png`, `f-strip-24-accel.png`, `f-moon-brake.png`, `f-strip-24-brake.png`, `f-autocam-{tail,flank,bow}.png`.
- Responsive sạch UI: `f-mobile-384x677.png`, `f-short-773x337.png`.
- Saturn thật & sao chổi hai đuôi: `f-saturn-flyby.png`, `f-saturn-realistic.png`, `f-comet_67p.png`, `f-comet_hartley.png`.
- 6 tiểu hành tinh có nắng: `f-rock-{bennu,ryugu,itokawa,eros,ida,mathilde}.png`.
- 4 tàu & 5 vật liệu & Lab: `e-ship-{nautilus,mobula,pelagos}.png`, `e-mat-{titanium,steel,carbon,ceramic,akasha}.png`, `f-pelagos-akasha-soft.png`, `f-ship-elytra-lab.png`, `e-lab-launch.png`.

### Chỗ yếu và chưa kiểm tra được
- **Chưa kiểm tra trên điện thoại vật lý** (FPS, nhiệt độ, cảm ứng thật).
- Chưa chạy lại toàn bộ 164 bài e2e sau Gói F (đã chạy `SKY-188`, `SKY-253`, `SKY-254`).
- `tests/packs.test.mjs` vẫn còn 1 lỗi kiểm tra EOL `\n` trên `_headers` khi checkout Windows CRLF.
- Một số mục P2 nhỏ từ critic (icon thanh nav `lab.html` hơi chật ở `1366px`, rãnh sống lưng `Elytra` hơi sâu, vẫn còn vài hạt bụi mờ trong ảnh tĩnh nếu không xem ở tốc độ cao/dải khung).

### Lệnh tiếp theo
- Đọc kỹ `docs/verification/sky-254/` và review PR/nhánh `feat/sky-253-254-flight-view` trước khi quyết định gộp vào `main`.

## Bàn giao ngày 01/01/2027 · nhánh `feat/sky-253-254-flight-view` (Gói C — SKY-254 bản thô)

Gốc nhánh hiện tại: `835a6d1` (đã gộp `origin/main` gồm Gói A/B `SKY-253` + commit bot `c273af3`). **Chỉ đẩy nhánh `feat/sky-253-254-flight-view`, không đẩy `main`.**

### Đã làm (Gói C — SKY-254 bản thô)
- **Tệp mới:** `assets/starflight/passage.mjs` (thuần + bộ dựng 3D hai lớp) và `tests/starflight-passage.test.mjs`.
- **Nối tối thiểu:** `assets/starflight/exterior.mjs`, `assets/starflight/main.mjs`, `assets/starflight/bridge.css`, `starflight.html`, `assets/packs.json` (chỉ chèn đường dẫn `assets/starflight/passage.mjs` vào `flight-common.code`; **không** chạy `build-packs.mjs` trên Windows để giữ nguyên hash LF của CI Linux), `tests/e2e/app.e2e.mjs`.
- Chỉ vẽ ở góc `Ngoài tàu`, không đổi `ship`, `course`, `journey`, đồng hồ, bản lưu hay đồng bộ.
- Hướng trôi lấy từ hướng di chuyển thật đổi sang hệ tàu (không lấy theo mũi tàu): tăng tốc `rise` → `+Z` (mũi → đuôi); hãm `fall` (bay đuôi trước) → `-Z` (đuôi → mũi). Tàu đứng yên hoặc ở quỹ đạo thấp → `visualSpeed = 0`.
- Tốc độ trôi trên hình theo hàm `log` có trần, làm mượt theo thời gian. Giảm chuyển động (`prefers-reduced-motion`): không kéo vệt, ít vật hơn, trôi chậm.
- Hai lớp vẽ: **xa** (`farCam`, sau `view.draw` và trước tàu) cho hành tinh/sao bay ngang & sao chổi; **gần** (gắn vào scene & depth buffer của tàu trong `exterior.mjs`) cho bụi instancing (mềm biên dọc/ngang bằng `smoothstep`) & đá/vật băng.
- Theo vùng: `≤ 50 au` (bụi, đá, sao chổi đuôi ngược hướng Mặt Trời), `50–121,6 au` (bụi, ít vật băng), `> 121,6 au` (bụi rất thưa, sao bay ngang từ `star:`). Vượt `0,3 c` ở chế độ `"như mắt thấy"`: ẩn đá/vật băng/sao chổi. **Không vẽ sao băng ngoài không gian.**
- Hành tinh bay ngang từ mốc `orbit:*`: mỗi lần 1 vật, 8–12 giây, dùng ảnh `assets/planets`, ánh sáng theo Mặt Trời; bỏ qua nơi đi, nơi đến, vật thật rộng `> 1°`, và các mốc đã vượt qua khi mở lại chuyến bay giữa chừng (đã kiểm chứng trên Proxima 1,27 năm ánh sáng không còn Neptune cũ).
- Nút `"Ngoài tàu: Điện ảnh / Thực tế"` trong `#settings` (mặc định Điện ảnh, nhớ qua `skyward_passage_mode`), giải thích ngắn ngay dưới nút và trong `#sources` (không đặt chú thích đè lên cảnh theo SKY-219).
- Đường đi mọi vật được kiểm tra tránh vùng an toàn quanh tàu (`SHIP_SAFE_R = 11.5`) và camera (`CAM_SAFE_R = 7.5`). PRNG có hạt giống (`mulberry32`), có `window.__passage` khi `debug=1`.

### Kiểm chứng Gói C
- **Đo trên RTX 3050 (`1366x768`, 120 khung):** `passageMeanMs = 0.213 ms`, `passageP95Ms = 0.6 ms`, `passageMaxMs = 1.6 ms` (thấp hơn nhiều mức trần 3 ms). Lưu ý trung bình cả khung ở Chromium headless là `30 fps` (`33.32 ms`) do chi phí render bầu trời/hậu kỳ có sẵn của `heavens.mjs`/`kit.js`, không phải do `passage.mjs`.
- **Bộ nhớ (tắt/mở 50 lần):** `293 geometries / 25 textures` trước và sau — **0 rò rỉ**.
- **Ba chuyến & dải 24 khung hình** trong `docs/verification/sky-254/`: `moon-accel.png`, `moon-accel-zoom200.png`, `strip-24-moon-accel.png`, `moon-brake.png`, `strip-24-moon-brake.png`, `saturn-flyby.png`, `saturn-realistic.png`, `strip-24-saturn-flyby.png`, `proxima-relativistic.png`. Đã kiểm chứng Mars lên rõ với đường phân chia sáng tối mượt ở `strip-24-saturn-flyby.png`, `MOON_RISE drift = +Z`, `MOON_BRAKE drift = -Z`, `PROXIMA zone = interstellar, rel = true, dust = 9, rocks = 0, comets = 0, flyby = null`.
- **Tests & Gate:**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/starflight-passage.test.mjs`: **7/7 qua**.
  - `tests/*.test.mjs`: **1.087/1.089 qua** (2 lỗi duy nhất vẫn là CRLF Windows ở `tests/packs.test.mjs`; `flight-common.code` khớp `buildPacks()`).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: ok; `mobile` `npm test && npm run build`: **10/10 qua**, build ok.
  - E2E mục tiêu: `SKY-188` **qua**, `SKY-253` **qua**, `SKY-254` **qua** (62 s).

### Chỗ yếu và chưa kiểm tra được
- Hình đá hiện là bản thô thủ tục (Gói D sẽ thay bằng 6 thiên thạch + 2 nhân sao chổi dựng từ Blender).
- Đuôi sao chổi hiện còn là hình nón đơn giản, bản đẹp sẽ làm ở Gói D.
- Chưa có điện thoại thật để kiểm tra FPS/nhiệt/cảm ứng (chỉ đo trên PC RTX 3050 và Chromium giả lập).
- Chưa đo riêng tốc độ khung hình toàn trang (30 fps trong headless Chromium ở `1366x768`) trên trình duyệt thường có vsync 60 Hz.

### Việc tiếp theo
- **DỪNG chờ Claude soát Gói C (kèm dải 24 khung hình).** Sau khi duyệt sẽ bắt đầu Gói D (`tools/models/starflight/rocks.py` — thiên thạch & sao chổi Blender bản đẹp).

## Bàn giao ngày 01/01/2027 · nhánh `feat/sky-253-254-flight-view` (Gói A + Gói B)

Worktree riêng: `skywardX-sky-253-254` (từ `origin/main` @ `4a59733`). Commit kế hoạch: `49a8c80` (`docs/superpowers/plans/2027-01-01-sky-253-254-flight-view.md`). Không đẩy lên `main`, không đẩy đè.

### Gói A — Hiện trạng
- **WebGL2 GPU xác nhận:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)` (GPU phần cứng RTX 3050, không phải SwiftShader).
- **Ảnh trước:** 12 ảnh `before-{384x677,773x337,1366x768,1871x897}-{cabin,external,clear}.png` trong `docs/verification/sky-253/`.
- **Baseline `tests/e2e/app.e2e.mjs` (3 shard trên `origin/main` nguyên bản `4a59733`):** **164 bài — 129 qua, 34 lỗi, 1 huỷ** (`SKY-241` quá hạn 900 s dưới tải 3 shard song song).
  - Shard 1/3: 55 bài (41 qua, 14 lỗi). Shard 2/3: 55 bài (41 qua, 13 lỗi, 1 huỷ). Shard 3/3: 54 bài (47 qua, 7 lỗi).
  - Danh sách cũ đã biết còn lỗi: `SKY-046`, `SKY-053`, `SKY-055`, `SKY-059`, `SKY-061`, `SKY-066`, `SKY-069`, `SKY-076`, `SKY-078`, `SKY-080`, `SKY-095…100`, `SKY-101…106`, `SKY-112`, `SKY-119`, `SKY-122`, `SKY-129`, `SKY-131`, `SKY-134`, `SKY-136`, `SKY-137`, `SKY-161`, `SKY-166`, `SKY-168`, `SKY-170` (×2), `SKY-176`, `SKY-177`, `SKY-178`, `SKY-185`. (Ghi chú: `SKY-188`, `SKY-192`, `SKY-193`, `SKY-145` đã **qua** trên nền này.)
  - 5 lỗi nền bổ sung trên bản `main`/môi trường Windows:
    1. `SKY-230` (`chart, watch and log` dòng 6129) ở `773x337`: `['#viewMode']` lỗi do `footer` chạm `#watch`.
    2. `SKY-234` (`watch fades` dòng 6431) ở `773x337`: `meets(footer, #watch)` trả `true` (cùng nguyên nhân).
    3. `SKY-230` (`real voyage` dòng ~5947): quá hạn 150 s chờ `[data-id="Mars"]` hiển thị.
    4. `SKY-239` (dòng 7301) & `SKY-242` (`workshop`, dòng 7366): lệch hash SHA-256 trên `assets/lab/ship/data/cfd-checks.json` do checkout CRLF trên Windows.
    5. `SKY-241` (`one sky of measured stars`): quá hạn 900 s (huỷ) khi chạy 3 shard song song.

### Gói B — SKY-253 (nút góc nhìn)
- Tệp sửa: `starflight.html`, `assets/starflight/bridge.css`, `assets/starflight/main.mjs`, `tests/e2e/app.e2e.mjs`.
- Chuyển `#cameras` từ `#settings` ra ngay trên hàng nút trong `<footer>` (không còn bản sao trong menu); giữ nguyên id `cabin`, `external`, `clear`, hàm `switchView()` và phím `C`.
- Màn rộng (`>=640px` và `>=500px`): 3 nút liền nhau có icon hai tông và chữ, nút đang dùng có `aria-pressed="true"`. Màn hẹp hoặc thấp (`<640px` hoặc `<500px`): 1 nút `#cameraPick`, chạm mở 3 lựa chọn (cột dọc trên màn hẹp `<640px`, hàng ngang trên màn ngang thấp `>=640px & <500px` để tránh thẻ ASTRA `#radio`); đóng bằng chạm ngoài, `Esc` (không mở `#settings`), hoặc `window.SkyBack.back()`; vùng chạm `>=44×44px`.
- Dùng được khi lái tay, đang bay và quỹ đạo thấp; ẩn khi phóng (`body.launching`), khi nhảy (`body.jumping`), ở chế độ Ngắm (`body.observe`) và khi xem liên kết chia sẻ quỹ đạo (`body.orbit-preview`).
- Chọn `Ngoài tàu` khi mẫu chưa tải: `#external` (và `#cameraPick`) hiện `aria-busy="true"`, giữ `aria-pressed="false"` (không hiện như đã chuyển xong). Tải lỗi thì về khoang lái và giữ thông báo hiện có.
- Nhớ lựa chọn bằng `localStorage` (`skyward_voyage_camera`); liên kết chia sẻ quỹ đạo không bị ảnh hưởng.
- `#instruments` chỉ hiện ở `Ngoài tàu` và `Toàn kính` (`data-view` trên `body`), định vị theo `var(--dock,48px)` (cùng `#progress`, `#helm`, `#low` trên màn hẹp) để không chồng cụm nút hay `#paceBar`. Đồng thời giới hạn chiều rộng `footer` cạnh `#watch`/`#low` trên màn ngang `<500px` (đã hết lỗi chồng `footer` ↔ `#watch` ở `773x337` của `SKY-230` và `SKY-234`).
- Ảnh trước và sau (26 ảnh, gồm 2 ảnh popover): `docs/verification/sky-253/`.

### Kiểm chứng
- `node --test worker/test/account.test.mjs`: **24/24 qua**.
- `node --test mobile/subscription.test.mjs`: **10/10 qua**.
- `node --test tests/*.test.mjs`: **1.080/1.082 qua** (2 lỗi đều ở `tests/packs.test.mjs` do Windows CRLF trên `assets/packs.json` và regex `\n` trong `_headers`; cố ý không chạy `tools/build-packs.mjs` để không ghi đè hash LF của CI Linux).
- `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: xong (exit 0).
- `cd mobile && npm test && npm run build`: **10/10 qua**, build ok (thiếu `SKYWARD_API_ORIGIN` cục bộ nên bản dựng thử không bật đăng nhập/phản hồi).
- E2E mục tiêu: `SKY-188` **qua** (đã cập nhật theo vị trí mới trong footer qua `#cameraPick` ở `844x390`), `SKY-246` (shared lunar view) **qua**, `SKY-253` **qua** (4 cỡ màn hình, phím `C`/`Esc`/`SkyBack`, chạm ngoài, loading `aria-busy`/lỗi tải, lưu qua reload, nhảy, đang bay + `#paceBar`, Ngắm).
- `SKY-230: chart` và `SKY-234: the watch fades` đã **qua** ở `384x677` và `773x337`, nhưng vẫn dừng ở `1366x768` do hành vi tự thu gọn `#watch` có sẵn từ SKY-244 (`assets/starflight/main.mjs` dòng ~950) làm ẩn `#viewMode`/`#lookBack`/`#lookGoal` bên trong thẻ đang thu gọn.

### Chỗ yếu và chưa kiểm tra được
- Chưa thử cảm ứng thật trên điện thoại vật lý (chỉ thử Chromium giả lập cảm ứng).
- Chưa chạy lại toàn bộ 164 bài e2e sau sửa (chỉ chạy nhóm starflight mục tiêu ở trên).
- Chưa có bài e2e riêng cho việc bấm đổi góc nhìn khi đang ở quỹ đạo thấp trên mạng thật (đã kiểm CSS/logic không ẩn `#cameras` ở `body.orbiting` và giữ nguyên `SKY-246`).

### Việc tiếp theo
- **DỪNG chờ Claude soát Gói A + Gói B.** Sau khi duyệt mới bắt đầu Gói C (`assets/starflight/passage.mjs` — SKY-254 bản thô).

## Bàn giao ngày 01/01/2027 · nhánh `ccr-ecab452b-iac2fb`

Chủ dự án yêu cầu đưa lên `main` khi xong hết. Chưa đủ điều kiện. Các phần từ “Tiến độ sau khi tiếp nhận” trở xuống là lịch sử, gồm cả những nhận định đã được thay thế.

### Đã kiểm tra

- SKY-243 (`a8ddf18`) tăng sáng trong khoang khi không có nắng và giảm phản chiếu trên kính. Cần kiểm tra lại chân tấm che và viền màn hình.
- SKY-244 (`9157bde`, `1375491`) phóng đầu và cuối đường bay. Khi hạ thấp, hai màn hình lấy độ cao từ bảng quỹ đạo. Ảnh `docs/verification/sky-247/crater-view.jpg` cho thấy cả hai ghi 100 km.
- SKY-246 (`470ccb5`) chia sẻ bản đồ và quỹ đạo, xem ADR-007. Đã kiểm tra Sao Mộc, thẻ M31 rồi mở lại trong phiên mới và quỹ đạo Mặt Trăng có bản lưu từ trước.
- SKY-247 (`ffd1577`, `2f27e66`, `70396f5`) giảm tải khi khung hình liên tục quá chậm, xử lý tối đa bốn mảnh trong 2 ms và nhường thời gian khi đợi giải mã. Thử riêng 1366 × 768 từ gần Mặt Trăng, vẽ mảnh đầu sau 3,2 giây, tải đủ sau 123,3 giây. Giữ hạn 300 giây. Đây là lần đo riêng trên SwiftShader, chưa chạy hết SKY-240. Xem phương pháp trong `docs/verification/sky-247`.
- SKY-247 cũng thêm gợi ý cho lần đầu mở từ nút Tàu bay khi chưa có đích. Chromium 384 × 677 đã mở bản đồ, nhảy tới Mặt Trăng, xuống quỹ đạo và chọn Copernicus. Liên kết từ nút Chia sẻ mở đúng góc, thời gian và độ cao trên phiên nhận. Không thay đổi hai bản lưu của phiên nhận. Dùng máy chủ cục bộ và giả lập dịch vụ chia sẻ.
- SKY-248 (`438890f`) xem ADR-008 và ảnh trong `docs/verification/sky-248`. Đã kiểm tra cả hai góc nhìn và nhãn ở 773 × 337. Cần kiểm tra thêm đoạn chuyển cảnh từ Điểm Nemo, góc nhìn thật trên các hành tinh còn lại và các tàu lớn.
- SKY-249 (`311a4ef`) 20 biểu tượng dùng chung. Đã kiểm tra 13 mục trong menu tiếng Việt ở 384 × 817.
- SKY-251 (`57fd147`, `bd42c24`) phân biệt nút Trên tàu và Bay xuyên qua. Nhãn đổi phía khi qua cửa. Tinh chỉnh màu sơ đồ, kích cỡ dọc và khử răng cưa ở viền. Bài 1366 × 768 chạy riêng đã qua trước lượt chỉnh màu. Ảnh sơ đồ và viền mới ở 384 × 677 trong `docs/verification/sky-251`.

### Xác minh và việc tiếp theo

- `node --test --test-concurrency=2 tests/*.test.mjs worker/test/*.test.mjs mobile/subscription.test.mjs` qua 1.155 bài, sau đó chạy lại nhóm 106 bài liên quan sau chỉnh tên địa danh. Không cộng hai số này. Đã chạy lại dựng gói, lint chuyện kể, kiểm tra địa điểm, build trang, test và build mobile. Thiếu `SKYWARD_API_ORIGIN` khi dựng cục bộ nên chưa kiểm tra đăng nhập và phản hồi.
- Chạy tiếp `node --test --test-name-pattern="SKY-240: down" tests/e2e/app.e2e.mjs` trên Chromium có WebGL2, riêng với các bài dựng hình khác. Xem `assets/starflight/orbit.mjs:112` và `assets/starflight/flyover.mjs:149` nếu tên miệng hố khác vị trí. Kiểm tra cả bộ trình duyệt, đặc biệt danh sách cũ bên dưới. Chưa biết số lỗi còn lại trên bản này.
- SKY-250 còn thiếu bộ dữ liệu khí SPH trong `assets/films/data/hd/tide-*`. Công cụ `tools/films/bake-tide.py` có trong repo, phần hiển thị `assets/lab/tide.js:221` vẫn dùng cách vẽ khí hiện tại. SKY-251 còn bầu trời xa và xem chuyển động liên tiếp. SKY-245 cần xem dải khung hình bước nhảy. Cần lượt đánh giá hình ảnh cuối và thử thiết bị Android thật.
- Khi đủ điều kiện, lấy lại `origin/main` để giữ dữ liệu cập nhật tự động, kiểm tra trên bản gộp trước khi đưa lên trang thật. Không đẩy đè.

## Tiến độ sau khi tiếp nhận `21cb6e5` trên `ccr-ecab452b-iac2fb`

- SKY-245 (`65c680c`) đã sửa hai cần lái che nút trong khoang và cách phân biệt chạm với kéo. Xem ảnh trong `docs/verification/sky-245`. Chạy `node --test tests/starflight-{controls,trip,pace,jump}.test.mjs` (32 bài qua). Còn kiểm tra dải khung hình bước nhảy và thử cảm ứng thật.
- SKY-244 (`9157bde`) đã sửa thước đo gần hai đầu đường và bố cục ba màn hình. Chạy `node --test tests/starflight-trip.test.mjs` (12 bài qua). Ảnh `docs/verification/sky-244/moon-trip.png` là ba thời điểm bay tới Mặt Trăng.
- SKY-242 (`ca8effc`) đã sửa bộ dựng gói, kho tải, service worker và nút Kiểm tra lại. Xem `docs/ADR-006-offline-packs.md`. 39 bài trong `tests/packs.test.mjs` và `tests/sw-strategy.test.mjs` qua. Cần thử trên Android thật.
- Chạy lại trình duyệt với `node --test --test-name-pattern="SKY-239|SKY-242" tests/e2e/app.e2e.mjs`. Dùng Chromium có WebGL2. Test tải tiếp của SKY-239 đếm `own` vì chỉ chặn URL xưởng, còn dữ liệu cảnh mở đầu nay dùng chung. Test cần service worker thật để kiểm tra cả bộ nhớ đệm.
### Kết quả kiểm tra

- `node --test --test-concurrency=1 tests/*.test.mjs worker/test/*.test.mjs mobile/subscription.test.mjs` qua 1.142/1.142. Lint chuyện kể, kiểm tra địa điểm, dựng trang, test và build mobile đều qua. Bản dựng thử thiếu `SKYWARD_API_ORIGIN` nên không dùng để kiểm tra đăng nhập hay phản hồi.
- Chromium với SwiftShader, chạy theo nhóm. SKY-242 mở lần đầu khi mất mạng qua cả xưởng, phòng thí nghiệm, Ceres và Gaia. Hai cảnh bay từng quá hạn khi chạy chung nhiều trình duyệt, chạy riêng thì qua với thời hạn cũ. SKY-239 qua tải tiếp, tải và xóa phim ở 384 × 677, cùng tình huống giả lập app lấy phim từ trang.
- SKY-250 qua bài kiểm tra đổi mô hình và tua. SKY-251 qua 384 × 677 và 773 × 337. Bài 1366 × 768 quá hạn 600 giây khi chạy cùng các tác vụ dựng hình khác. Chưa xác định nguyên nhân. Chưa chạy hết các bài kiểm thử trình duyệt.

### Việc kế tiếp

Chạy riêng `node --test --test-name-pattern="SKY-251: .*1366x768" tests/e2e/app.e2e.mjs` trên máy có Chromium và WebGL2. Bài ở `tests/e2e/app.e2e.mjs:5196`. Kiểm tra cập nhật nhãn vị trí và hai nút Bay xuyên trong `assets/lab/worm.js:576–584`. Với SKY-246, bắt đầu ở `index.html:18489` và `app/core/share-link.js`.

Phần bàn giao cũ bên dưới ghi lại trạng thái khi nhận nhánh. Chưa đưa lên `main`.

## ĐANG LÀM · SKY-242 đến SKY-251 (bàn giao, cập nhật 2026-12-31 09:30 UTC)

> Phần này để một AI khác nhận việc giữa chừng. Đọc `AGENTS.md`, `CLAUDE.md`, rồi kế hoạch `docs/superpowers/plans/2026-12-31-sky-242-251-cockpit-and-lab.md` (tiêu chí từng việc, số liệu vật lý, giao diện giữa các phần).

### Đang ở đâu
- `main` = trang thật (https://skywardx.pages.dev), đang ở SKY-241, đã xong và sạch. **Mọi việc dưới đây chỉ nằm ở nhánh `ccr-ecab452b-iac2fb`, chủ dự án chưa cho đưa lên `main`: phải hỏi trước.**
- Nhánh đã gộp bản nháp của khoang lái, chuyến đi, hố đen, lỗ giun. Sau khi gộp: `node --test tests/*.test.mjs` 1.055/1.055 qua, `build-site` và test `mobile` qua. **Chưa chạy** toàn bộ test trình duyệt trên bản gộp.
- Chủ dự án muốn: người trong nghề phải nể; xem ảnh thật trước; dựng bản thô chạy được rồi dành phần lớn thời gian để nhìn, phóng to, sửa chỗ tệ nhất trước; xem các khung hình liền nhau; sau đó nhờ một người chê mới, khó tính, rồi làm thêm một lượt; cuối cùng nói thật chỗ còn yếu và chỗ chưa kiểm tra được. Lập kế hoạch bằng Opus, viết mã bằng Sonnet 5.6 mức high.

### Từng việc
| Việc | Trạng thái | Còn phải làm |
|---|---|---|
| **SKY-243 Khoang lái** (`assets/starflight/cabin.mjs`, `cockpit/`, nguồn Blender `tools/models/starflight/`) | Bản nháp chạy được: khung kính bắt bu lông, ba màn hình, cần tốc độ, tay nhảy có nắp, ánh sáng nướng sẵn, nắng thật | Khoang quá tối ngoài không gian; viền kính xanh quá gắt; vệt cam mờ trên kính trước; viền màn hình lấm bẩn; hai đầu tấm che nắng lơ lửng; phần dưới màn hình bị thanh nút che; kiểm ở 384x677, 773x337, 1366x768, 1871x897 |
| **SKY-244 Tôi đang ở đâu** (`trip.mjs`, `map.mjs`) | Bản nháp: bản đồ có mục "Chuyến đi", màn hình giữa vẽ đường từ nơi đi tới nơi đến | Lúc vừa khởi hành cần phóng to đầu đường; đổi "sát đầu đường" thành "vừa rời Trái Đất"; màn hình trái chữ quá nhỏ |
| **SKY-245 Tốc độ, bước nhảy** (`pace.mjs`, `jump-view.mjs`, `main.mjs`) | Bản nháp: tua thời gian ×10, ×100…, vật lý không đổi, tự chậm lại trước khi quay đầu và tới nơi; nhảy có nạp, dừng được, bỏ qua được | Hai cần lái HTML che cần tốc độ và tay nhảy (chỉ hiện khi chạm); nút Tốc độ, Bước nhảy phải nổi nhất; xem dải khung hình khi nhảy tới Sao Thổ, tinh vân Orion, M31 |
| **SKY-250 Sao bị hố đen xé** (`assets/lab/tide.js`, `physics.js`, `tools/films/bake-tide.py`) | Vật lý, tỉ lệ, dòng thời gian, thanh kéo đã xong và có test | Hình khí chưa đạt: đang thay bằng mô phỏng hạt khí SPH (ngôi sao bị kéo dài; dòng khí quay về và đĩa). Bề mặt sao phải giống ảnh SDO, không như da nứt. Lòng hố đen phải đen tuyền |
| **SKY-251 Lỗ giun** (`assets/lab/worm.js`, `tools/films/bake-lab-worm.c`) | Bẻ cong ánh sáng theo arXiv:1502.03809, bay xuyên, sơ đồ gập không gian đã xong và có test | Bầu trời phía bên kia làm lại từ ảnh thật Webb/Hubble (ghi nguồn); nhiều sao hơn; dải Ngân Hà phía ta bị nâu; vòng ngoài cùng bị đứt nét; tấm dưới của sơ đồ như dung nham; sơ đồ trên điện thoại còn nhỏ; nhãn "phía ta" sai khi đã sang bên kia; hai nút "Bay xuyên" trùng nhau |
| **SKY-242 Dùng khi mất mạng** | Đã sửa, xem đầu tệp | Thử thêm trên Android thật |
| **SKY-246 Chia sẻ đúng cảnh** | Chưa bắt đầu, đã tìm ra nguyên nhân | `shareObjId()` trong `index.html` chỉ đọc `state.sys.selectedId`; thẻ thiên hà dùng `state.sys.uniSel`. Thêm cấp bản đồ, camera, thời gian; mở lại phải chờ danh mục tải xong; quỹ đạo thấp chia sẻ được chỗ đang nhìn; không bao giờ kèm vị trí người dùng |
| **SKY-247 Quỹ đạo thấp trên máy chậm, test cũ** | Chưa bắt đầu | Test quỹ đạo thấp chờ `ground.settled` quá 300 giây trên máy GitHub: tìm nguyên nhân, sửa trang chứ không nới thời gian. Khoảng 30 test trình duyệt cũ còn lỗi (danh sách dưới có 33, vài bài lúc qua lúc không): trang sai thì sửa trang, test lỗi thời thì cập nhật và nói lý do, không bỏ qua |
| **SKY-248 Tỉ lệ cảnh Phóng vệ tinh** (`assets/lab/ground.js` `buildOrbit`, `orbit-pip.js`) | Chưa bắt đầu | Tàu vài chục mét đang vẽ dài hàng nghìn km. Hai góc nhìn đúng tỉ lệ: cạnh tàu (Trái Đất đầy nửa dưới, ở 456 km chân trời thấp hơn 21°) và toàn quỹ đạo (tàu chỉ là một điểm sáng có tên), chuyển mượt giữa hai góc |
| **SKY-249 Icon phòng thí nghiệm** | Chưa bắt đầu | Một bộ thống nhất, hai màu ngà và vàng, đặt ở `assets/lab/icons.js`; hiện mỗi cảnh chỉ là một `path` (`lab.js` khoảng dòng 749 đến 771) |
| **Sau cùng** | | Lối vào cho người mới: mở app → tới Mặt Trăng → quỹ đạo 100 km → hố va chạm → chia sẻ cảnh. Rồi lượt chê và sửa thứ hai, chạy hết test, ảnh vào `docs/verification/sky-243…251/`, tăng tên kho trong `sw.js`, cập nhật `PROGRESS.md`, hỏi rồi mới đưa lên `main` |

### SKY-242 trước khi sửa
- Tải xong gói rồi tắt mạng, mở trang lần đầu: phim mở được; mọi gói `surface-*` và `stars-far` **không** mở được `starflight.html` (gói thiếu phần `code`); `workshop` thiếu 8 tệp và đứng ở "Đang dựng thí nghiệm…"; `lab` thiếu 4 tệp.
- App điện thoại bỏ qua kiểm mã băm (`if (hash && !APP)` trong `app/core/packs.js`), nên tệp hỏng vẫn báo tải xong. **Đừng chỉ xoá `!APP`:** danh sách trong app cũ hơn trang sau mỗi lần phát hành, nên tệp tốt sẽ bị từ chối. Phải so với `packs.json` đang có trên trang.

### Cách chạy và những bẫy đã gặp
- Test: `node --test tests/*.test.mjs worker/test/*.test.mjs mobile/subscription.test.mjs`; `node tools/lint_stories.js`; `node tools/check_location_data.js`; `node tools/build-site.mjs`; `cd mobile && npm test && npm run build`. Trình duyệt: `node --test --test-name-pattern="SKY-…" tests/e2e/app.e2e.mjs` (cả bộ rất lâu, chia ba phần chạy song song).
- Đổi tệp nằm trong gói tải thì chạy `node tools/build-packs.mjs`.
- Đưa lên `main` (khi được phép): bot dữ liệu cũng ghi vào `main`, nên gộp `origin/main` vào nhánh trước; không đẩy đè.
- Máy thử không có card đồ hoạ: không kết luận được về độ mượt trên máy thật.
- Test trình duyệt cũ còn lỗi: SKY-046, SKY-053, SKY-055, SKY-059, SKY-061, SKY-066, SKY-069, SKY-076, SKY-078, SKY-080, SKY-095…100, SKY-101…106, SKY-112, SKY-119, SKY-122, SKY-129, SKY-131, SKY-134, SKY-136, SKY-137, SKY-145, SKY-161, SKY-166, SKY-168, SKY-170, SKY-170, SKY-176, SKY-177, SKY-178, SKY-185, SKY-188, SKY-192, SKY-193.

### Việc của chủ dự án
- Bật đồng bộ chuyến du hành: sao lưu theo `docs/CLOUDFLARE.md`, rồi trong `worker/` chạy `npx wrangler d1 migrations apply skywardx-licenses --remote` và `npx wrangler deploy`.
- Tin thiên văn chờ duyệt ở issue "Tin chờ duyệt": chỉ chủ dự án tích ô.
- Tác vụ hằng ngày `sky-data.yml` (03:23 UTC): tới 08:41 UTC ngày 31/12 GitHub chưa tự chạy lần nào, chỉ có lần chạy tay thành công. Xem lại ngày 1/1; nếu vẫn không chạy thì đổi giờ.

## SKY-239 đến SKY-241 · Tải khi cần, quỹ đạo thấp, sao đo thật

- **Gói tải (SKY-239):** tệp lớn chỉ tải khi mở tới, giữ trong kho `sky-data-v1` (không mất khi app cập nhật), kiểm bằng mã băm và kích thước. Người dùng tải trước, tạm dừng, xoá trong tab Tôi. App điện thoại không còn mang theo phim (170 → 57 MB). Đổi tệp nào trong gói thì chạy `node tools/build-packs.mjs`.
- **Quỹ đạo thấp (SKY-240):** nút "Quỹ đạo thấp" hiện khi tàu dừng ở Mặt Trăng (100 km), Sao Hỏa, Trái Đất, Sao Thủy, Sao Diêm Vương, Enceladus, Charon, Ceres. Mặt đất là ảnh và độ cao đo thật, tải từng ô. Tốc độ và chu kỳ tính từ khối lượng. Tàu thật không rời chỗ: mỗi khung hình nó cho mượn vị trí rồi lấy lại, nên hành trình đã lưu không đổi.
  - Đường bay cố định trên mặt đất, thiên thể không tự quay bên dưới; bảng có nói.
  - Chi tiết nhỏ hơn số liệu (1,2 đến 2 km tuỳ nơi) là dựng thêm, bảng có nói. Mây là một ảnh cố định.
  - Dựng lại: `tools/build-surface.py`. Bốn ô con nằm chung một tệp.
- **Sao Gaia (SKY-241):** 2,3 triệu sao, chia thành khối lập phương lồng nhau, chỉ tải khối có sao đủ sáng từ chỗ tàu. Đủ 98 % số sao mắt thường thấy được khi cách Mặt Trời 1.000 năm ánh sáng, 81 % ở 3.000, 58 % ở 5.000; từ 3.000 trở ra sao mô hình thay dần. Sao và dải Ngân Hà chung một mức phơi sáng, dải sáng được nén (`heavens.mjs`: `spread`, `faintLimit`). Cạnh thiên thể có nắng thì sao mờ tắt bớt. Máy yếu hoặc mạng tiết kiệm chỉ dùng danh mục HYG khi ở gần Mặt Trời.
- Mất mạng thì trang vẫn chạy: mặt đất ở mức thô, sao mô hình, phim báo cần mạng. Hỏng ba lần liên tiếp thì phần sao thôi hỏi, thử lại bằng một khối sau 20 giây, rồi thưa dần tới 5 phút; có mạng lại thì tải ngay.
- **Chưa đo trên máy thật:** tốc độ khung hình với 0,5 triệu sao và ở quỹ đạo thấp, tải ngoại tuyến trên Android. Trình duyệt giả lập không có card đồ hoạ nên không nói được điều này.
- Kế hoạch: `docs/superpowers/plans/2026-12-31-sky-239-241-streaming.md`. Ảnh: `docs/verification/sky-240/`, `sky-241/`.

## SKY-235 đến SKY-238 · Bầu trời theo số liệu thật và tự làm mới

- **Vệ tinh (SKY-236):** 53 vệ tinh, vị trí khớp JPL Horizons trong 1950–2050, lệch nhiều nhất 0,63°. Bốn vệ tinh Galileo của Sao Mộc vẫn theo Astronomy Engine. Ngoài khoảng năm đó thẻ ghi là ước tính. Dựng lại: `tools/build-moons.py`.
- **Sao chổi, vật thể liên sao, tiểu hành tinh gần Trái Đất (SKY-237):** quỹ đạo từ JPL SBDB. 21 vật thể nổi tiếng (Halley, Hale-Bopp, Apophis…) dùng bảng quỹ đạo theo thời điểm, lệch dưới 0,2°; các vật khác là quỹ đạo hai vật, thẻ có nói. Đầu và đuôi sao chổi là hình vẽ. Đỉnh sáng ghi "khoảng cấp …" vì các nguồn lệch nhau.
- **Ngoại hành tinh (SKY-238):** toàn bộ danh sách của NASA Exoplanet Archive. Số là giới hạn trên hay dưới thì ghi "dưới"/"trên" và không dùng để suy ra loại hành tinh. Cảnh từng hệ: khoảng cách và chu kỳ thật, kích thước phóng to, hình dáng là tưởng tượng, vị trí trên quỹ đạo chưa biết.
- **Tác vụ hằng ngày (SKY-235):** `docs/DATA-UPDATES.md` nói cách chạy, tắt, và duyệt tin ở issue "Tin chờ duyệt". Số liệu tự lên app; tin tức thì không, phải tích ô.
- Thẻ của vật nằm ngoài danh mục thiên hà (`moon:`, `ast:`, `sw:`, `XH:`) không bị đóng khi danh mục đó tải xong; thêm loại thẻ mới thì nhớ thêm vào `ensureGalaxyCatalog`.
- **Chưa đo trên máy thật:** tốc độ khung hình của cảnh hệ hành tinh và lớp sao chổi, lần mở đầu tiên của một hành tinh (vẽ bề mặt một lần).

## SKY-233 · Kéo tua và chọn tốc độ trong Phòng thí nghiệm và phim Vòng đời

- Thanh dưới là một thanh trượt: đặt ngón tay hay chuột vào đâu cũng kéo được, kể cả khi các nút đã mờ. Trong lúc kéo, cảnh, tên chương và câu thuyết minh đổi theo, giọng đọc im. Thả ra thì đọc từ câu đó. Bàn phím: mũi tên, Home, End.
- Nút tốc độ 0,5 đến 2 lần, nhớ lại lần sau, dùng chung cho hai trang (`skyward_play_rate_v1`). Đang đọc mà đổi thì câu đang đọc được đọc lại ở tốc độ mới.
- Mã chung: `assets/lab/narration.js` (`timeline`, `setRate`, `scrubber`, `speedMenu`). Thời lượng ước theo độ dài câu, không phải giọng thật. Kế hoạch: `docs/superpowers/plans/2026-12-30-sky-233-seek-and-speed.md`.
- **Chưa thử trên điện thoại thật:** giọng đọc của máy ở 1,5 và 2 lần, độ mượt của phim khi kéo.

## SKY-234 · Ngắm đường dài trong Phòng du hành (bước 3)

- Nút "Ngắm" khi tàu đang đi, hoặc tự bật sau 5 phút không ai chạm (tắt được trong Cài đặt). Giao diện mờ hết, còn một dòng: nơi đến, thời gian còn lại, tốc độ, việc sắp tới. Chạm thì giao diện hiện lại 5 giây.
- Khung nhìn tự quay chậm giữa đích, đường về và một vòng lướt quanh; ít nhất nửa thời gian nhìn đích. Trên 0,3 tốc độ ánh sáng, phía sau gần như đen thật nên được thay bằng vòng lướt thứ hai, không làm sáng giả. Khi hãm nhanh, khoang lái cũng nhìn sẵn về đích, một lần cho mỗi chuyến.
- 30 hình một giây (20 khi chạy pin), tự giảm độ nét khi máy chậm, dòng chữ đổi chỗ mỗi phút để không ám màn hình, tuỳ chọn dịu sáng từ 22 giờ tới 6 giờ. Mã: `assets/starflight/watch.mjs`. Kế hoạch: `docs/superpowers/plans/2026-12-30-sky-234-long-watch.md`.
- Mốc mới trong nhật ký, đều tính ra: mỗi ngày trên tàu (chỉ giữ dòng mới nhất), 100 ngày, từng năm trên tàu và ở Trái Đất, các mốc tốc độ và quãng đường, Mặt Trời mờ khỏi mắt thường, sao đi ngang gần.
- Chạy thử 5 phút ở chế độ ngắm: bộ nhớ, texture, số phần tử trang không tăng. **Chưa đo trên máy thật:** tốc độ khung hình, nhiệt, điện, một đêm liền, nhận biết pin.

## SKY-232 · Nút con mắt không còn tắt giọng đọc; bỏ nhãn hành tinh ở mép màn hình

- Trước đây 👁 đóng bảng chứa thanh nghe, `storyDock` không còn chỗ đặt thanh nên tắt giọng. Giờ có chỗ riêng `#imm-story`: tạm dừng và dừng ở góc dưới trái; phụ đề hiện khi bật 🏷 hoặc khi máy không có giọng đọc. Hiện lại giao diện thì bảng cũ mở lại.
- Trong Du hành, hành tinh ngoài khung nhìn không còn nhãn kèm khoảng cách ở mép (`app/ui/cockpit-picks.js`). Hành tinh trong khung nhìn vẫn có tên và chạm được; khoảng cách nằm trong thẻ khi chạm.
- Test: e2e `SKY-232` ở ba cỡ màn hình; `SKY-118`, `SKY-158` giờ xoay khung nhìn để tìm hành tinh. Ảnh: `docs/verification/sky-232/`.

## SKY-231 · Đồng bộ chuyến du hành giữa điện thoại và máy tính

- Máy chủ: `worker/src/voyage.js`, bảng ở `worker/migrations/0003_voyage.sql`. Một dòng cho mỗi tài khoản, và mã 6 ký tự dùng một lần trong 10 phút cho người không đăng nhập. Không đọc hay đổi quyền Pro. Máy người dùng: `assets/starflight/sync.mjs`. Kế hoạch: `docs/superpowers/plans/2026-12-30-sky-231-voyage-sync.md`.
- **Chưa chạy thật cho tới khi chủ dự án cập nhật Worker** (`docs/CLOUDFLARE.md`): migration `0003`, rồi `wrangler deploy`. Trước đó `/api/voyage` trả 404 và trang tự ẩn phần đồng bộ.
- Chỉ gửi quyết định, không gửi vị trí: tàu đang bay thì vị trí tính từ đồng hồ. Mỗi lúc một máy cầm lái; máy kia xem cùng chuyến và giành lái được. Hai hành trình khác nhau thì hỏi người dùng; chuyến không chọn nằm ở bản dự phòng trong nhật ký.
- Đã thử trên `wrangler dev` (workerd và D1 tại chỗ), chưa thử trên D1 thật và app Android thật. Giới hạn nhận mã 600 lần trong 10 phút tính chung mọi người: khoảng 60 địa chỉ cùng phá thì tính năng mã tạm nghẽn.

## SKY-230 · Phòng du hành

- Mở: nút "Du hành" trong Phòng thí nghiệm, hoặc `starflight.html`. Đặc tả: `docs/superpowers/specs/2026-12-30-voyage-lab-design.md`; kế hoạch: `docs/superpowers/plans/2026-12-30-sky-230-voyage-road.md`.
- Luật bay `assets/starflight/voyage.mjs`: gia tốc riêng 1 g tới giữa đường rồi hãm, thuyết tương đối hẹp, không tính vũ trụ giãn nở nên chuyến thật dừng ở 4 triệu năm ánh sáng. Động cơ là hư cấu và trang nói rõ. Mặt Trăng khoảng 3,5 giờ, Proxima 3,5 năm trên tàu.
- `navigation.mjs`: vị trí = nơi neo + độ lệch, nên vẫn chính xác ở xa. Hai đầu đường bay đi cùng thiên thể của nó. Đoạn vòng qua thiên thể lúc khởi hành là đường vẽ, không phải đường bay 1 g.
- `journey.mjs` lưu hành trình trong `localStorage` (`skyward_voyage_v1`), ảnh trong IndexedDB. Tàu bay tiếp theo đồng hồ khi trang đóng.
- Bầu trời `universe.mjs`, `heavens.mjs`, `worlds.mjs`: 65.637 sao đo được, thiên hà từ ảnh thật hoặc mô hình, quang sai và Doppler theo tốc độ. Cái gì đo, cái gì mô hình: `assets/starflight/CREDITS.md`. Độ nghiêng các thiên hà gõ tay theo số thường gặp, chưa đối chiếu nguồn.
- Bay liền 1.004 ngày (đồng hồ tăng tốc, 20 phút thật): bộ nhớ, texture và buffer không tăng. Chưa chạy một đêm thật, chưa đo nhiệt và tốc độ khung hình trên máy thật.
- App Android không lưu được ảnh ra ngoài (WebView không hỗ trợ), trang có báo.

## SKY-229 · Xưởng tàu vũ trụ

- Mở: `lab.html?exp=ship&station=<anatomy|material|future|fea|cfd|heal|make>`. Khung ở `assets/lab/ship/ship.js`; mỗi trạm là một tệp cùng tên, chỉ tải khi được mở. Lời kể ở `assets/lab/ship/story/`. Kế hoạch: `docs/superpowers/plans/2026-12-30-sky-229-spacecraft-workshop.md`.
- Dữ liệu tính sẵn ở `assets/lab/ship/data/`, dựng lại bằng `tools/ship/*` (cần Blender/bpy, gmsh, CalculiX). Nguồn, bảng đối chiếu và giới hạn của từng con số: `data/CREDITS.md`. Đọc tệp đó trước khi sửa số liệu.
- Bền (FEA): đàn hồi tuyến tính, mất ổn định theo SP-8007. Phán hỏng chỉ dựa vào ứng suất do lực (sơ cấp); ứng suất nhiệt (thứ cấp) so với hai lần giới hạn chảy, mượn ý ASME VIII-2 Phần 5, không phải kiểm tra theo tiêu chuẩn. Chưa có: mất ổn định của vòm, sau mất ổn định do nhiệt.
- Khí động (CFD): bộ giải Euler ba chiều tự viết, không nhớt, không khí cân bằng hóa học khi trở về. Lớp xung kích ở Mach 12 và 22 chỉ dày 2–4 ô lưới, chưa kiểm hội tụ lưới trên cả con tàu; chặng bay lên tính riêng tàu, không có tầng đẩy.
- Tự chữa: mô phỏng nứt chỉ dùng cho 80–300 m/s. 10 km/s là cảnh riêng với công thức lá chắn Whipple; công thức chưa đối chiếu được với bản gốc NASA TP-2003-210788.
- Con tàu theo số liệu công khai, không mang tên, logo hay màu của hãng nào.
- Test: `tests/ship-*.test.mjs`, e2e `SKY-229` ở ba cỡ màn hình. Ảnh: `docs/verification/sky-229/`.

## SKY-228 · Lối về màn chính luôn trong tầm mắt

- `lab.html`, `films.html`: nút hình ngôi nhà "Màn chính" ở thanh trên, cả khi xem toàn màn hình (`#full-home`) và trong danh sách "Vòng đời". Trên điện thoại, trong phim chỉ hiện hình ngôi nhà.
- Sửa vòng lặp: đi Phòng thí nghiệm → phim → Phòng thí nghiệm rồi bấm về, trước đây quay lại phim. Giờ chỉ lùi một bước khi trang trước đúng là màn chính (`assets/lab/lab.js`, `fromSky`).
- Test: e2e `SKY-228` ở bốn cỡ màn hình. Ảnh: `docs/verification/sky-228/`.

## SKY-227 · Cinema-quality Films and Lab from Real Data and Baked Simulations

Nhánh: `ccr-ecab452b-iac2fb`. Chủ dự án yêu cầu hình ở mức phim và game lớn, chấp nhận app nặng hơn, và merge vào `main`. Kế hoạch: `docs/superpowers/plans/2026-12-29-sky-227-cinema-quality.md`. Trần `mobile/www/` 50 MB cũ không còn áp dụng; ngân sách mới: 180 MB cho `mobile/www/`, 150 MB cho `assets/films/data/hd/`, 20 MB mỗi tệp.

- **Nền chung (`assets/films/hd.js`, `kit.js`, `player.js`)**: ba mức chất lượng theo máy, bản đồ và khối dữ liệu tải khi cần, tự hạ độ phân giải khi khung hình chậm.
- **Phim Mặt Trời, Trái Đất, Vũ trụ và sáu thí nghiệm trong Phòng thí nghiệm** dựng lại từ dữ liệu đo (NASA, NOAA, PALEOMAP, Terrain Tiles) và mô phỏng nướng sẵn (`tools/films/bake-*`). Phần nào đo được, mô phỏng, hay vẽ theo mắt: `assets/films/data/CREDITS.md`.
- **Phim Ngân Hà và Andromeda**: đường đi của hai tâm từ giây 40 đến 53,8 lấy từ mô phỏng N-body 854.000 hạt chạy ngoài máy (`tools/films/bake-collide.py`, `collide-nbody.c`); cầu nối và đuôi sao trong đoạn đó là sao thử kéo theo hai đường ấy. Sau giây 53,8 vẫn là hình vẽ của SKY-225, vì bản mô phỏng chưa đẹp hơn; con số khoảng cách trên đồng hồ dùng mô phỏng tới gần lúc hợp nhất. Cảnh hồ dùng Ngân Hà và đường chân trời thật; vòng khí quanh hố đen hết vân sọc.
- **Vòng đời ngôi sao (`index.html`)**: điện thoại xoay ngang thì chiếm trọn màn hình, hình bên trái, chữ bên phải.
- **Tệp dữ liệu không được mang đuôi `.gz`**: `sw.js` chỉ giữ `.webp` và `.bin`, và công cụ đóng gói Android có thể tự giải nén `.gz` (chưa thử trên máy). `tests/film-assets-build.test.mjs` kiểm việc này.
- `sw.js`: `skywardx-v3.6-sky227-2`.
- **Kiểm chứng**: `tests/*.test.mjs` 782/782, worker và subscription 50/50, mobile 10/10, `dist/` và `mobile/www/` (142 MB) build được. Bộ e2e đầy đủ: 76 đạt, 33 hỏng, đúng 33 bài vốn hỏng trên `main` cũ (`ad868d1`).
- **Chưa kiểm được**: tốc độ khung hình, bộ nhớ và nhiệt trên điện thoại thật (chỉ chạy GPU phần mềm).
- Ảnh: `docs/verification/sky-227/`.

## SKY-224 / SKY-225 / SKY-226 · Cinematic Lab, Rebuilt Life-cycle Films & "Vòng đời" in Lab and Tools

Nhánh: `ccr-ecab452b-iac2fb` (base `ad868d1`). Chưa mở PR, chưa deploy. Chủ dự án yêu cầu: kế hoạch bằng Claude Opus (high), viết code bằng Claude Sonnet (medium).

- **SKY-224 · Phòng thí nghiệm kiểu điện ảnh (`lab.html`, `assets/lab/lab.css`, `lab.js`, `narration.js`, `narration-scripts.js`, `cosmos-flight.js`, `ground.js`, `dyson.js`, `bent.js`, `orbit-pip.js`)**:
  - Cảnh trước, bảng sau: thanh trên gọn, một menu chọn thí nghiệm, nút toàn màn hình, bảng điều khiển thu gọn; khi kể chuyện chỉ còn phụ đề phim và nút tự ẩn.
  - Lời kể mới dài nhiều chương cho cả sáu thí nghiệm (VI, EN, VI+EN), kể lại bằng lời riêng, ghi tên sách nguồn. Ba cảnh riêng cho "Gần tốc độ ánh sáng": bức tường âm thanh, đuổi theo tia sáng, tới Andromeda.
- **SKY-225 · Dựng lại bốn phim vòng đời (`assets/films/{universe,sun,earth,collide}.js`, `fx-*.js`, `globe.js`, `assets/films/data/`, `tools/blender/earth_models.py`, `tools/films/bake-universe-web.py`)**. Kế hoạch: `docs/superpowers/plans/2026-12-29-sky-225-life-cycle-films.md`.
  - Phim Vũ trụ thêm hai chương "Chỉ còn hố đen" và "Im lặng".
  - Phần minh họa, không phải kết quả mô phỏng: đuôi thủy triều dài trong phim Ngân Hà và Andromeda là hình vẽ (mô phỏng N-body nhỏ gần như không tạo đuôi); vị trí Mặt Trời sau hợp nhất chỉ là một khả năng; hai hố đen vẽ phóng to và không đúng tỉ lệ (có nhãn "vẽ phóng to"); cảnh máy bay vượt âm nhìn từ độ cao khoảng 300 km thay vì khoảng 13 km.
- **SKY-226 · Giọng kể trong phim và nhóm "Vòng đời" (`assets/films/player.js`, `stories.js`, `story-time.js`, `films.css`, `assets/lab/story.css`, `films.html`, `lab.html`, `index.html`, `assets/i18n-locales.js`)**:
  - Phim chạy theo từng câu kể; phụ đề, giọng đọc và nút điều khiển dùng chung với Phòng thí nghiệm.
  - Nhóm "Vòng đời" (Vũ trụ, Mặt Trời, Trái Đất, Ngân Hà và Andromeda, Một ngôi sao) trong menu Phòng thí nghiệm và trong Công cụ, 7 ngôn ngữ. `index.html?life=1` mở vòng đời Betelgeuse.
  - "Một ngôi sao" (`assets/star-life-view.js`, một shader, tải khi mở): thay đĩa phẳng bằng ngôi sao đổi liên tục theo thanh kéo, từ đám mây khí tới tinh vân hành tinh, sao neutron hoặc hố đen; số liệu và công thức giữ nguyên. Hình 2D cũ còn làm dự phòng khi không có WebGL.
  - Menu Phòng thí nghiệm có nền đặc, không còn lộ chữ phía sau.
  - **Lỗi có sẵn đã sửa (`tools/build-profile.mjs`)**: profile `core` loại `assets/explore/data/earth*_h.bin` nên phim Mặt Trời và Trái Đất không mở được trong bản phát hành; bộ lọc cũng chặn cả thư mục nên các mảnh địa hình Mặt Trăng bị thiếu. Có test `tests/film-assets-build.test.mjs`.
  - `sw.js`: `skywardx-v3.6-sky226-1`.
- **Kiểm chứng & Đóng gói**: `tests/*.test.mjs` **775/775** PASS; `worker/test` + `mobile/subscription` **50/50** PASS; `mobile` `npm test` **10/10** PASS; `lint_stories.js` và `check_location_data.js` OK; `dist/` và `mobile/www/` build được, `mobile/www/` = 48,7 MiB (trần 50 MB, còn rất ít chỗ); cả bốn phim mở được từ `dist/`. Bộ e2e đầy đủ trên nhánh: 78 đạt, 33 hỏng; cả 33 bài này cũng hỏng y như vậy trên `main` cũ (`ad868d1`).
- **Chưa kiểm được**: tốc độ khung hình và giọng đọc trên điện thoại thật (chỉ chạy GPU phần mềm và `speechSynthesis` giả); toàn màn hình gốc của iOS/Android; đối chiếu từng nguồn với bản in của sách.
- Ảnh: `docs/verification/sky-224/`, `sky-225/` (có cả bản trước khi sửa), `sky-226/`.

## SKY-223 · Draggable Floating Panels, Compact Settings Language Combobox & Full-App Accent Colour Themes

Nhánh: `main` (base `d7f1af7`), đẩy thẳng lên `origin/main`.

- **1. Kéo-thả tự do toàn bộ bảng nổi (`app/ui/panel-drag.js`, `assets/panel-drag.css`, `index.html`, `assets/lab/lab.js`, `lab.html`)**:
  - Nâng cấp `SkyPanelDrag.attach()` hỗ trợ mảng nhiều tay cầm (`[head, grab]`), `fixed: true` cho panel cố định, `transform: "none"` + `dataset.pdMoved`, bỏ qua nút bấm con (nhưng giữ handle là nút như `.sk-grab`), và quan sát cả `class` lẫn `hidden`.
  - Gắn vào `#detail-sheet`, `#craft-sheet`, `#story-lib` (thêm `freeFloat()` trong `makeSheet()`), `#orbit-controls`, `#cockpit-controls`, `#system-controls`, `#sys-card` (chặn `sysCardFoldInit` kéo dọc trên PC), `#orb-pick-card`, `#target-hud`, `#help-chat`, `.cos-panel`, và bên `lab.html`: `#panel`, `#orbit-pip`, `#narration`. Nhấp đúp tiêu đề để trả về vị trí mặc định; ẩn dấu kéo trùng trên `.sk-sheet.pd-panel`.
- **2. Combobox ngôn ngữ gọn (`index.html`, `assets/ui-upgrade.css`, `assets/i18n-locales.js`)**:
  - Thay dãy 7 nút tràn dòng trong `App Settings` bằng `<select id="set-lang-select">` (đủ 7 ngôn ngữ, EN đứng trước VI, mũi tên CSS đổi theo màu chủ đạo, `min-height: 44px`, `170×44px` gọn 1 hàng trên cả desktop và `390×844` mobile). Đồng bộ `applyLang()` và nhãn `setAccentLbl` trên đủ 7 ngôn ngữ.
- **3. Màu giao diện đồng bộ toàn ứng dụng (`assets/accent-theme.js`, `assets/accent-theme.css`, `index.html`, `lab.html`, `sw.js`)**:
  - Module UMD `SkyAccentTheme` tự áp dụng 6 màu allowlist (`gold`, `jade`, `sky`, `violet`, `rose`, `ember` — chặn chuỗi CSS tiêm qua storage) ngay trước first paint trên cả `index.html` và `lab.html`.
  - `assets/accent-theme.css` ánh xạ toàn bộ utility vàng Tailwind, border rgba tùy ý, biến `--gold` cục bộ trong `account.css`, pill `Basic | Pro`, `EN | VI`, `Advanced (Full)`, `View Pro plans`, khung tìm kiếm, tab đang chọn, modal, drawer và thanh kéo `input[type=range]` — mọi rule đều khóa trong `html:not(.night-vision)` để giữ nguyên chế độ đêm đỏ.
  - `sw.js`: `skywardx-v3.6-sky223-1` (precache `accent-theme.js`, `accent-theme.css`).
  - `tests/sky-223-drag-lang-accent.test.mjs` (mới).
- **Kiểm chứng & Đóng gói**: `tests/*.test.mjs` **`748/748` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (chạy sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trên bản build `dist/`:
  - `desktop-detail-dragged.png` (`1366×768`): kéo `#detail-sheet` `C33` trái `320px` (`403 → 83`, `141 → 101`, `pdMoved: "1"`, không trùng dấu kéo), nhấp đúp trả về `403`.
  - `settings-combobox-ember-desktop.png` (`1366×768`): combobox `English (EN) ⌄` (`170×44`, `overflowsRow: false`), chọn Cam (`ember`) → tất cả nút/pill/header/tab chuyển sang `rgb(255, 159, 90)`.
  - `settings-combobox-jade-mobile.png` & `sky-dome-jade-mobile.png` (`390×844`): chọn Ngọc (`jade`) → đồng bộ `rgb(74, 194, 154)`, `scrollW === innerW === 390`; bật đêm đỏ đổi `ui-mode`/`lang-pill` về `rgb(72, 11, 11)` (ghi chú: `#btn-set-license.account-primary` theo `account.css` cũ giữ `rgb(232, 197, 128)` dưới lớp phủ đỏ `#red-night`).
  - `lab-ember-drag-desktop.png` (`1366×768`): `lab.html` nhận Cam (`rgb(255, 159, 90)` ở `#lab-ui-pro` & `.acts .main`), kéo `#panel` `1000 → 860`, **0** lỗi console; `index.html` chỉ có `4× /api/session 404` do server tĩnh.
  - Ảnh: `docs/verification/sky-223/{desktop-detail-dragged,settings-combobox-ember-desktop,settings-combobox-jade-mobile,sky-dome-jade-mobile,lab-ember-drag-desktop}.png`.

## SKY-222 · Hide `#sys-motion-badge` Overlay & Remove "Thật" / "Real" Wording from Spin Control

Nhánh: `main` (base `d74a508`), đẩy thẳng lên `origin/main`.

- **Ẩn badge đường xoắn (`index.html`)**: Giữ phần tử `#sys-motion-badge` ở trạng thái `hidden = true; textContent = ""` khi bật chuyển động xoắn `system3d` (không che quỹ đạo Mặt Trời; vẫn giữ `#sys-motion-note` bên trong bảng thu gọn để không vỡ `window.__skyDebug.sysMotion().note`).
- **Bỏ chữ `"Thật:"` / `"thật"` (và `"Real:"` / `"Real"` tiếng Anh)**:
  - `app/astronomy/body-spin.js`: `periodText()` bỏ tiền tố `"Thật: "`/`"Real: "` (`"23 giờ 56 phút/vòng"`, `"23 h 56 min per turn"`); `speedText()` đổi `"Tốc độ thật"`/`"Real speed"` → **`"Tốc độ"`** / **`"Speed"`**.
  - `app/ui/spin-control.js`: chip đặt lại đổi sang **`"⟲ Tốc độ 1×"`** / **`"⟲ 1× speed"`**.
  - `app/ui/help-chat.js`: đồng bộ hướng dẫn mục `spin` theo nhãn mới.
  - `sw.js`: `skywardx-v3.6-sky222-1`.
  - Cập nhật test: `tests/body-spin.test.mjs`, `tests/sky-219-no-inline-disclaimers.test.mjs`, `tests/e2e/app.e2e.mjs`, và nới regex phiên bản cache `sw.js` trong `tests/sky-220-fleet-launch-uimode.test.mjs`.
- **Kiểm chứng & Đóng gói**: `tests/*.test.mjs` **`743/743` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (chạy sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP (`390×844` trên `dist/`): `system3d` bật đường xoắn (`#sys-motion-badge` `hidden: true`, `display: none`, `noteLen: 629`), `orbit3d` (`10 giờ 39 phút/vòng`, `⟲ Tốc độ 1×`, nhấn về `Tốc độ`, `SkyBodySpin.periodText("Earth","vi") === "23 giờ 56 phút/vòng"`, 0 chữ `"thật"`, 0 lỗi JS/WebGL/asset cục bộ — chỉ `4× /api/session 404` & `1× celestrak 404`). Ảnh: `docs/verification/sky-222/{system3d-helix-mobile,orbit3d-spin-mobile}.png`.

## SKY-220 & SKY-221 · Ship/Rocket Hangar, Aerospace Materials, Asteria Polish, Orbit PiP, Live Speed HUD & 1-Tap Basic/Pro Toggle

Nhánh: `main` (base `2f9611f`), đẩy thẳng lên `origin/main`.

- **SKY-220 (Xưởng tàu/tên lửa, vật liệu, bệ phóng Asteria, màn hình nhỏ định vị & tốc độ trực tiếp)**:
  - `assets/lab/fleet-catalog.js` (mới): hợp nhất 4 tàu chiến `.skm` (`elytra`, `nautilus`, `mobula`, `pelagos`) + dựng 4 tên lửa 3D nhiều tầng bằng code (`falcon9`, `saturnv`, `starship`, `ariane5`) và 5 vật liệu hàng không (`titanium`, `steel`, `carbon`, `ceramic`, `akasha`); hàm `computeVehicleSpecs()` tính Δv theo Tsiolkovsky (chỉ nhân `dryTons * mat.massFactor`), TWR, lực đẩy, nhiệt độ, độ bền kéo; shader vỏ tàu GLSL1 hỗ trợ sRGB/HDR, micro-seam, Earthshine và xà cừ Akasha; sửa hướng mũi `LatheGeometry` (`rotateX(Math.PI / 2)`) và nâng cấp cánh lái Starship bằng `ExtrudeGeometry`.
  - `assets/lab/orbit-pip.js` (mới): màn hình radar/quả địa cầu mini `#orbit-pip` hỗ trợ DPR — hiển thị mặt cắt phóng từ Điểm Nemo (`NEMO` → `100 km` → `340 km`) khi `phase === "nemo"` và địa cầu quay + quỹ đạo dự kiến + vệt bay + tọa độ `lat/lon` + nút `🎯 Soi tàu` / `🌍 Toàn cảnh` khi `phase === "orbit"`, định dạng gọn trên mobile (`118px` canvas trong khung `132px`).
  - `assets/starflight/asteria.mjs`: nâng cấp ánh sáng hoàng hôn + 4 trụ đèn pha có nón sáng, 3 bồn cầu LOX/LH2 + đường ống, bãi trực thăng `H`, radar quay, đèn báo đỏ nhấp nháy, rãnh xả lửa phát sáng, hơi lạnh LOX bốc khói (`cryoGroup`), luồng lửa kép có đĩa Mach (`plumeCore`), và `setVehicle(shipId, matId)`.
  - `lab.html`, `assets/lab/lab.js`, `assets/lab/ground.js`: gắn `#flight-hud` (luôn hiện tốc độ thực, pha bay, độ cao/Mach), `#orbit-pip`, bảng thông số 6 ô `.spec-card` (`74,4MN·380s` không cắt chữ), camera bám tàu `camFocus: "ship"`, cổng `proOnly` cho điều khiển nâng cao; tinh chỉnh `#tabs` có fade mask phải, `#orbit-pip` `132px` tránh mép Trái Đất trên `390×844`, và `.acts button` dùng `flex: 1 1 auto; min-width: max-content` để cả 4 nút nằm gọn 1 hàng (không tràn hay chồng chữ).
  - `assets/starflight/exterior.mjs`, `starflight.html`, `assets/starflight/main.mjs`: đồng bộ chọn tàu & vật liệu (`#fleet-pick`, `#mat-pick`, `setMaterial`).
- **SKY-221 (Gạt 1 chạm `Basic | Pro`)**:
  - `index.html` (`#ui-mode-wrap`: `#ui-mode-basic`/`#ui-mode-pro`), `lab.html` (`#lab-ui-wrap`: `#lab-ui-basic`/`#lab-ui-pro`), `app/ui/ux-controls.js`, `app/localization/i18n-v32.js`, `assets/i18n-locales.js`, `assets/ui-upgrade.css`: đồng bộ `skyward_ui_complexity` và hỗ trợ `?ui=basic`/`?ui=pro`, giữ nguyên nhãn `uiModeBasic`/`uiModeAdvanced` trong Cài đặt để khớp clip giọng đọc `feature-guide.js`. `html.ui-basic` ẩn gọn `#voice-mic-search`, `#btn-help-chat`, `#hud-telemetry-pill`, `#btn-immersive`, `#btn-toggle-fullscreen`, `#btn-guide`, `#btn-toggle-timemachine`, `#sky-quick-chips`, `#sky-compass-bar`, `#sky-zoom-rocker`, `#sky-loc-badge` và các mục phụ trong `#sky-tools-popover`.
  - `sw.js`: `skywardx-v3.6-sky220-1` (precache `fleet-catalog.js`, `orbit-pip.js`).
  - `tests/sky-220-fleet-launch-uimode.test.mjs` (mới) + nới regex tên cache trong `tests/sky-219-no-inline-disclaimers.test.mjs`.
- **Kiểm chứng & Đóng gói**: `tests/*.test.mjs` **`743/743` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (chạy sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trên bản build `dist/`:
  - `lab.html` (`390×844` & `1366×768`): `Starship · Thép 304L` trên Điểm Nemo (`19 km`, `656 m/s`, `Mach 1,9`, `VƯỢT TRỜI`, mũi hướng thẳng lên), trong LEO, và góc soi tàu desktop (`74,4MN·380s` đủ chữ, `.acts button` `ok: true` cả 4 nút cùng hàng `y: 606`, **0** lỗi JS/WebGL/shader); cũng đã xem trước `Pelagos · Akasha` hướng mũi chuẩn.
  - `index.html` (`390×844`): `Basic` & `Pro` chuyển 1 chạm, `#brand-row` cân xứng (`scrollW === innerW === 390`), 0 chồng lấn (chỉ `4` lần `GET /api/session 404` do server tĩnh).
  - Ảnh: `docs/verification/sky-220/{lab-orbit-pad-mobile,lab-orbit-space-mobile,lab-orbit-chase-desktop,index-basic-mobile,index-pro-mobile}.png`.

## SKY-219 · Remove Inline Simulation, Illustrative & Source Disclaimers Across UI

Nhánh: `main` (base `0491aa7`), đẩy thẳng lên `origin/main`.

- **Gỡ chú thích mô phỏng/minh hoạ/nguồn nội tuyến (18 file)**:
  - `app/ui/spin-control.js`: chip đặt lại đổi từ `"minh hoạ • về tốc độ thật"` / `"illustrative • back to real speed"` → **`"⟲ Tốc độ thật"`** / **`"⟲ Real speed"`**.
  - `app/ui/cosmos-media.js`: nhãn âm thanh Big Bang đổi sang **`"Âm thanh"`** / **`"Sound"`** (bỏ `"(mô phỏng)"`).
  - `app/ui/dso-gallery.js`, `assets/equations-ui.js`, `app/ui/whatif-view.js`: bỏ hiển thị credit ảnh/note độ sâu trong detail & viewer DSO; bỏ badge `.eq-provenance` và footer `Nguồn khoa học:`/`Source:` trong `buildCardElement()`; bỏ `.wi-kind` và dòng `L.source`/`L.scope`.
  - `app/physics/lab-ui.js`, `app/ui/help-chat.js`: làm gọn câu giải thích âm thanh (bỏ `"Âm thanh tổng hợp minh hoạ..."`, `"(${meta.methodEn/Vi})"`, `"Nguồn mô hình:"`).
  - `assets/my-sky/{ui,birth-ui,two-skies,reflection}.js`, `assets/lab/{ground,dyson,cosmos-flight}.js`, `assets/starflight/{launch,main}.mjs`: bỏ badge `"Mô phỏng"`/`"Simulated"`, note `"illustrative"`, `"· DEM thật LRO"`, nhãn giả thuyết/trích dẫn dài trong UI.
  - `index.html`: ẩn `#cos-illus`, `#cos-ep-src`, `#cos-ep-tag`, `#life-src`, `#det-cat-credit`, `#det-const-art-credit`, `#det-sound-badge`, `#det-sound-method`, `#det-map-note`, `#pl-aud-info-badge`, `#pl-aud-info-method`, wrapper `#loc-data-credits`, wrapper `#tm-ephemeris-badge`; gỡ `.pl-aud-prov-pill` động, bỏ `t("texCredits")` khỏi `#orb-fx-fact`, đồng bộ `#missions-sub` tĩnh với JS, bỏ tag `[Minh họa]`/`[Mô hình lý thuyết]` trong `#det-quantum-body`. `sw.js`: `skywardx-v3.6-sky219-1`.
- **Giữ nguyên tuân thủ giấy phép & kiểm thử nền**: Vẫn giữ `<details id="pf-sources">` đang thu gọn ở cuối tab `Tôi`, toàn bộ file `CREDITS.md`, các câu đã thu âm trong `app/ui/feature-guide.js`, và các trường metadata nội bộ trong JS (`provenance`, `dataKind`, `methodVi`/`methodEn`, `item.credit`, `DISCLAIMER`, `buildCardsSpec()`).
- **Kiểm chứng & Đóng gói**: `tests/sky-219-no-inline-disclaimers.test.mjs` + nới regex tên cache `tests/sky-218-hud-tools-layout.test.mjs` → toàn bộ `tests/*.test.mjs` **`738/738` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (chạy sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP (`390×844` trên `dist/`): `orbit3d` Saturn (`⟲ Tốc độ thật`, cách nút zoom `8px`), chi tiết Saturn & `M16` (`visibleBad: []`), `#cos-modal` Big Bang (`#cos-illus`/`#cos-ep-src`/`#cos-ep-tag` `display: none`, nút `🔊 Âm thanh`), `#physics-lab-dock` tab `🎧 Âm / Xuất` với Crab Pulsar đang chọn (`visiblePills: 0`, badge/method `display: none`) — **0** lỗi JS/WebGL/asset cục bộ (chỉ `4` lần `GET /api/session` `404` do server tĩnh). Ảnh: `docs/verification/sky-219/{orbit3d-saturn-spin-mobile,detail-m16-mobile,bigbang-mobile,lab-audio-mobile}.png`.

## SKY-218 · Right-Rail Flush Alignment, Unified "Công cụ" (+ Lab Inside), Hidden Planet Strip & Compact Bottom-Right Spin Control

Nhánh: `main` (base `6751c66`), đẩy thẳng lên `origin/main`.

- **1. `#btn-red-night` sát mép phải (`index.html`)**: Gán `grid-column: 2; justify-self: end;` cho `#btn-red-night`, `#btn-immersive`, `#btn-toggle-fullscreen`, `#btn-guide` ở mobile (`width: 44px` trên cảm ứng khớp pixel `redImmDiff === 0`). Ở desktop `sk-wide`, dàn đều 4 nút cùng 1 hàng (`grid-template-columns: repeat(4, minmax(0, 1fr))` kèm `min-width: 0; min-height: 0; height: 32px` → cả 4 nút đều `29×32px`, thẳng mép phải `1356px`).
- **2. Đưa Phòng thí nghiệm vào `Công cụ` & đồng bộ tên `Công cụ`/`Tools` (`index.html`, `assets/orbit-tools.{js,css}`, `assets/i18n-locales.js`, `app/ui/{help-chat,feature-guide}.js`, `assets/audio/guides/`)**: Chuyển `#btn-lab` vào `#sky-rail-scroll`, ẩn khi `.rail-collapsed`, cộng vào số đếm `☰ Công cụ (N)` trong `syncRailMore()` (và theo dõi class của `btn-lab` bằng `MutationObserver`), thêm `#btn-tools-lab` (`Phòng thí nghiệm`) bên trong `#sky-tools-popover`. Đổi toàn bộ nhãn nút/tiêu đề `Lớp`/`Layers`/`Tùy chọn`/`View settings` → `Công cụ`/`Tools` trên cả 5 chế độ và 7 ngôn ngữ (`en`, `vi`, `zh`, `ja`, `ko`, `es`, `hi`); đồng bộ `feature-guide.js` và gỡ 4 clip MP3 cũ (`en-13ddc234`, `en-89fcea31`, `vi-b179a572`, `vi-b5afb771`) khỏi `assets/audio/guides/` + `manifest.js` (còn 270 clip; 4 câu đó tạm fallback giọng thiết bị tới khi thu lại).
- **3. Ẩn dải hành tinh `#sys-strip` (`index.html`)**: Trong `sysStripSync()` đặt `el.hidden = true` và gỡ `data-strip` để không che hành tinh (như Sao Thổ).
- **4. Thu gọn `#spin-ctl` & dời xuống góc dưới phải (`assets/spin-control.css`, `app/ui/spin-control.js`, `index.html`)**: Thu nhỏ nút `30×30px`, bỏ xuống dòng tốc độ, `max-width: 224px` (hiển thị đủ `"Thật: 10 giờ 39 phút/vòng"` không cắt chữ), `font-size >= 11px` (icon `⏸`/`▶` `13px`), `drawSpinControl()` tự động căn `right`/`bottom` né `#sky-zoom-rocker` trên mobile (`8px` khoảng cách, ngang đáy `698px`) và né cột bảng phải trên desktop `sk-wide`. `sw.js`: `skywardx-v3.6-sky218-1`.
- **Kiểm chứng & Đóng gói**: `tests/sky-218-hud-tools-layout.test.mjs` + toàn bộ `tests/*.test.mjs` **`728/728` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (chạy sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trên bản build `dist/`: kiểm tra `system3d` Saturn (thu gọn & mở rộng `Công cụ (10)`), `orbit3d` Saturn (`☰ Công cụ` + modal có `#btn-lab`), `dome2d` (`CÔNG CỤ` + `#btn-tools-lab`), desktop `1366×768` (4 icon `29×32px` đều tăm tắp) — **0** lỗi JS (chỉ `/api/session` & `celestrak.org` 404 do server tĩnh). Ảnh: `docs/verification/sky-218/{system3d-saturn-mobile-collapsed,system3d-saturn-mobile-expanded,orbit3d-saturn-mobile-tools,dome2d-mobile-tools,system3d-desktop}.png`.

## SKY-217 · Unified Deep-Space Void Backdrop & Cinematic 3D DSO Lighting/Parallax

Nhánh: `main` (base `56d4c24`), đẩy thẳng lên `origin/main`.

- **Nền vũ trụ đồng nhất (`cockpit3d` & `orbit3d`)**: Thêm `deepSpaceBackdrop(opts)` trong `assets/dso-render.js` (dùng chung với `assets/sky-webgl.js`, đồng bộ triết lý `system3d` / `SKY-213`), truyền `ckCurDistLy` & `orbitDistLy` từ `index.html`. Tắt hẳn nền Milky Way, haze sàn và tia warp khi đã tới DSO hoặc rời vùng lân cận Mặt Trời; tắt sao Ngân Hà khi ra ngoài thiên hà (`M31` / `M87` = `#000000` tuyệt đối), giữ nền sao nhẹ hợp lý ở Hệ Mặt Trời (`Saturn`).
- **Ánh sáng, phối cảnh & độ nét khi zoom gần (`assets/dso-render.js`, `app/ui/dso-app.js`, `assets/sky-webgl.js`)**: Nâng cấp `SURFACE_VS`/`SURFACE_FS` thành 3 lớp (rear scatter, hero relief với micro-normal + directional lighting + rim glow khóa trong vùng đục `innerMask` + unsharp detail theo độ zoom + viền tan mềm `softA`, foreground ionized veil); bo phẳng độ nổi quanh rìa (`zMask`), `uD >= 3.2`, thu gọn `uLayerZ` khi zoom gần, tia sao JWST 6 cánh trắng tinh tế hơn (`STAR_FS`), tăng sáng khí góc nghiêng sâu (`VOL_FS`), luôn nâng cấp `-l.webp` 1024px kể cả trên `lowTier`, đồng bộ Red Night Vision (`nightVis`) và sửa `ReferenceError: nightVis is not defined` trong `updateOrbitTargetLegacy`. `sw.js`: `skywardx-v3.6-sky217-1`.
- **Kiểm chứng & Đóng gói**: `tests/sky-217-dso-cinematic-void.test.mjs` + toàn bộ `tests/*.test.mjs` **`722/722` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `full` = **166M**, `core` (chạy sau cùng) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP (`390×844` trên bản build `dist/`): `M16-l.webp`, `M31-l.webp`, `NGC3324-l.webp` đều `200`, **0** lỗi JS/WebGL (chỉ `/api/session` 404 do server tĩnh cục bộ); `M31` 4 góc `(0,0,0)`, `M16` cockpit zoom góc void `(0,0,0)`. Ảnh: `docs/verification/sky-217/{cockpit-m16-zoom-mobile,orbit-m16-zoom-mobile,orbit-m31-void-mobile,orbit-ngc3324-zoom-mobile,orbit-saturn-mobile}.png`.

## SKY-213 .. SKY-216 · Cosmic Void, Birth Sky Full-Screen/HUD, Target HUD Travel CTA & JWST DSO Upgrade

Nhánh: `main` (base `0962290`), 4 commit atomic đẩy thẳng lên `origin/main`.

- **`SKY-213` (Cosmos Flight Pure Void)**: `assets/lab/cosmos-flight.js` & `tests/lab.test.mjs` — thêm `backdropWeights(logD)`, uniform `uMilkyFade`/`uStarFade` đưa nền trời về đen tuyền `#000000` ngoài thiên hà, tắt tia warp sau `galaxy`, giảm bloom dần (`0.11 → 0.035`) ở `46,5 tỷ ly`, thêm mô tả `horizon` VI/EN, tự dừng `st.flying = false` tại chân trời hạt. Ảnh: `docs/verification/sky-213/{horizon-void-mobile,lani-void-mobile,earth-stars-mobile}.png` (góc `horizon` `(20,20,25)`, góc `lani` `(12,12,13)`).
- **`SKY-214` (My Birth Sky FOV, HUD & Full-Screen)**: `assets/my-sky/{session.js,ui.js,my-sky.css}`, `index.html`, `tests/my-sky-{session,birth-ui}.test.mjs` — giữ nguyên FOV/zoom khi scrub/recenter (`opts.initial`), làm gọn `#mysky-hud` (`374×58`, 4 nút ≥44×44, 0 cắt chữ), ẩn compass chồng lấn (`opacity: 0`), tách nút nổi `#mysky-recenter-btn`, sửa `S.onChange((st) => ...)` để kéo trời hiện ngay nút `◎ Căn giữa`, thêm chế độ toàn màn hình `.phone-shell.mysky-full` (`#mysky-full-btn` / `#mysky-exit-full-btn`, Escape/Back thoát full view trước). Ảnh: `docs/verification/sky-214/{birth-hud-mobile,birth-hud-recenter-mobile,birth-fullscreen-mobile,birth-fullscreen-desktop}.png`.
- **`SKY-215` (Target HUD Travel CTA)**: `index.html`, `assets/i18n-locales.js`, `tests/sky-215-thud-fly.test.mjs` — thêm nút `#thud-btn-fly` (`🚀 Du hành` / `🚀 Travel`, đủ 7 ngôn ngữ) phía trên hàng 3 nút trong `#target-hud`, nối `thudFlyDest(state.lockedTarget)` → `cockpitFlyNow(dest)`. Ảnh: `docs/verification/sky-215/{thud-m16-mobile,cockpit-m16-flying-mobile}.png`.
- **`SKY-216` (JWST M16/NGC3324 & Sharp 3D DSOs)**: `tools/dso-photos.source.json`, `assets/dso/{M16,NGC3324}-{s,m,l}.webp`, `assets/dso/{M16,NGC3324}.pts.bin`, `assets/dso/manifest.js`, `assets/dso/CREDITS.md`, `assets/dso-render.js`, `app/ui/dso-gallery.js`, `assets/nebula/{list.js,nebula.js}`, `tests/nebula.test.mjs`, `index.html`, `sw.js` (`skywardx-v3.6-sky216-1`) — nâng cấp `M16` lên ESA/Webb `weic2216b` (`6,500 ly`, JWST) & `NGC3324` lên `weic2205a` (`heroRot: 103.0`), giữ ảnh kính thiên văn sắc nét trực diện trong `orbit3d`/`cockpit3d` qua `photoKeep`, xoay `heroRot` trong detail/view/gallery (sửa `IC434` & `NGC3324`). Ảnh: `docs/verification/sky-216/{m16-orbit-mobile,m16-detail-mobile,ic434-orbit-mobile,ngc3324-orbit-mobile}.png`.
- **Kiểm chứng & Đóng gói**: `tests/*.test.mjs` **`719/719` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `full` = **166M**, `core` (chạy sau cùng) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trên bản build `dist/`: 0 lỗi JS/WebGL/asset (chỉ `/api/session` 404 do server tĩnh cục bộ).

## SKY-203 .. SKY-212 · My Cosmic Journey (A1–C3) & Astronomer Red Night Vision

Nhánh: `feat/sky-200-lab-cinematic-overhaul` → merged fast-forward vào `main`. ADR: [`docs/ADR-005-my-cosmic-journey.md`](ADR-005-my-cosmic-journey.md).

- **A1–A3 (`SKY-203` `4399cd8`, `SKY-204` `b0caeaf`, `SKY-205` `0651f20`)**: `app/astronomy/my-star.js` v2.0.0 sửa lỗi rơi bước cuối cửa sổ 365 ngày (`while`), bisection chính xác, `validateObserver` chấp nhận tọa độ `0`, `sampleTrack` tách `EQJ stars` vs `Alt/Az tonight`; `assets/my-sky/{session,ui,overlay,my-sky.css}` quản lý phiên tạm, observer isolation, `0.00 px` parity trên `dome2d`/`globe3d` + nghịch hành Sao Thủy 4/2024.
- **B1–B3 (`SKY-206` `2411da0`, `SKY-207` `89c5956`, `SKY-208` `f89ca6e`)**: `assets/my-sky/birth.js` giải giờ dân sự theo múi giờ IANA lịch sử + DST (`exact`/`ambiguous`/`nonexistent`/`estimated`/`illustrative`); `birth-ui.js` dựng Birth Sky ban ngày thật + nút *"Show stars behind daylight"*, ẩn `#wow-card` khi vào My Sky, thử không lưu; `reflection.js` tính góc chiếu thuần (`[]` khi rỗng, đã bỏ fallback giả Jupiter–Sun 120° khỏi `computeMergedVia()`), thẻ 3 phần có nguồn, nhãn `Today`/`At this moment`, cảnh báo chuyển Tết Cửu Diệu qua `SkyLunar`.
- **C1–C3 (`SKY-209` `e7356ac`, `SKY-210` `38e49e2`, `SKY-211` `fe152e9`)**: `two-skies.js` (vòng tròn vàng ○ vs hình thoi xanh ◇ nét đứt, đối xứng A↔B, phủ EQJ, người thứ 2 tạm không lưu, Ngày chúng ta gặp nhau); `export.js` (`9:16` `1080×1920` / `16:9` mặc định ẩn toàn bộ tên/ngày/nơi, tên tệp `skywardx-sky.png`, clip 9s Pro có fallback & dọn tài nguyên, `shareLink()` trả `""` và bỏ qua `AbortError`); `reminders.js` (nhắc lịch cục bộ trong app, chống trùng, xóa theo người, fallback bộ nhớ khi hết quota, `.ics` UTC không PII, khóa theo `SkyLicense.can(...)`).
- **Red Night Vision (`SKY-212` `d65522f` + fix typography `9.5px`/`9px` → `11px`)**: Khôi phục nút 1 chạm `#btn-red-night` trên `#sky-right-rail`, thêm `#mysky-red-btn` trên `#mysky-hud`, thêm switch `#set-opt-nightvis` trong Settings, đồng bộ 7 ngôn ngữ (`en`, `vi`, `zh`, `ja`, `ko`, `es`, `hi`), sửa tương phản đỏ-trên-đỏ cho pill `#lang-pill-en` & modal, đồng bộ `skw_red_night_v1` sang `lab.html` + `assets/lab/lab.js`. `sw.js`: `skywardx-v3.6-sky212-1`.
- **Kiểm chứng & Đóng gói**: Targeted `51/51` PASS; Worker `24/24` PASS; Mobile `10/10` PASS; Toàn bộ `tests/*.test.mjs` **`714/714` PASS, `0` FAIL**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `full` = **166M**, `core` (chạy sau cùng) = **140M**; `mobile/www/` = **44M** (< 50 MB). Kiểm thử Chromium thật (Chrome DevTools MCP) trên bản build `dist/` qua 5 kích thước (`320×568`, `390×844`, `412×915`, `844×390`, `1366×768`): `overflow: false`, `pngW: 1080, pngH: 1920, litRatio: 0.692`, `redOffOk: true`, `restoredTab: true`, `jaBadge: "JA"`, 0 lỗi JS/asset (chỉ `GET /api/session` 404 do server tĩnh cục bộ). Ghi chú trung thực: môi trường local thiếu Playwright npm (`NO_PLAYWRIGHT`), kiểm chứng E2E thực hiện qua Chrome DevTools MCP. Ảnh: `docs/verification/my-cosmic-journey/` & `docs/verification/sky-212/`.

## SKY-202 · Sky Dome default, branded splash, rocker/icon UX & EN-first 7 locales

Nhánh: `feat/sky-200-lab-cinematic-overhaul` (tiếp nối `b948d8a`).

- **Giao diện khởi động & mặc định**: Vào thẳng `dome2d`, `atmosphereOn: false`, `showConstellationArt: true`. Thêm splash `#app-splash` (`SKYWARDX` / `by LSN`, tự mờ sau 1,1 s, hỗ trợ chạm bỏ qua và `prefers-reduced-motion`).
- **Tối ưu điều khiển**: Chuyển `#btn-chip-embody` (Nhập vai / Role-play) vào `#chip-more`. Thu gọn `#sky-zoom-rocker` mặc định (`.rk-collapsed` + `#btn-rocker-toggle`). Đổi icon `#btn-zoom-fit` (khung 4 góc + tâm), `#btn-immersive` (mắt gạch chéo), và `#btn-help-chat` / `#btn-ea-help` (biểu tượng `?`).
- **Đa ngôn ngữ EN đứng trước + 7 ngôn ngữ**: Tạo `assets/i18n-locales.js` (`en`, `vi`, `zh`, `ja`, `ko`, `es`, `hi`, non-VI fallback về `en`, không bao giờ rò rỉ `vi`). Đặt EN trước VI ở header và Settings, thêm dropdown `#lang-menu`, badge 2 chữ hoa (`JA ▾`…), sửa `conLabelText`, `wAz`/`wAlt`/`wLive`, `syncLocationUI`, `syncAppModeUI`, `syncV31HudVisibility`. `sw.js`: `skywardx-v3.6-sky202-1`.
- **Kiểm tra**: `tests/sky-202-ui-locales.test.mjs`, `ui-i18n-ux`, `comfort`, `help-chat`, `cosmic-audio-compass` **`34/34` PASS**. Cập nhật `SKY-068`/`SKY-069` trong `tests/e2e/app.e2e.mjs`. Ảnh: `docs/verification/sky-202/{splash,dome-default,rocker-expanded,lang-menu,ja-locale,more-roleplay,desktop}.png`.

## SKY-201 · Siêu đám Laniakea: Dòng vận tốc 3D, Vật Hút Lớn (Norma) & Chấm đỏ Dải Ngân Hà

Nhánh: `feat/sky-200-lab-cinematic-overhaul` (tiếp nối `4247840`).

- **Xác minh khoa học**: Khẳng định đúng các dữ kiện cốt lõi (Tully, Courtois, Hoffman & Pomarède, *Nature* 2014, ĐH Hawaii, Cosmicflows-2: rộng ~520 triệu ly / ~160 Mpc, chứa ~100.000 thiên hà lớn, khối lượng ~10¹⁷ M☉, Dải Ngân Hà ở vùng rìa đổ về Vật Hút Lớn/Norma). Ghi rõ lưu ý: bản đồ sợi vàng là dòng vận tốc đặc trưng (không phải ảnh chụp kính thiên văn), chấm đỏ phóng to để dễ thấy, Laniakea không liên kết hấp dẫn vĩnh viễn, và Cosmicflows-4 (Valade & cs., *Nature Astronomy* 2024) gợi ý có thể nằm trong lưu vực Shapley lớn hơn.
- **Thay đổi**:
  - `assets/cosmic-map.js`: bổ sung siêu dữ liệu chuẩn cho `LANIAKEA`, hàm thuần xác định `buildLaniakeaFlows(opts)` (sợi vàng hội tụ Norma, sợi xanh lưu vực lân cận Perseus/Coma/Shapley, nhánh nổi bật `kind=2` từ Ngân Hà, đám hạt mịn), và `info` song ngữ cho mục `Laniakea`.
  - `assets/sky-webgl.js`: thay 12 đường thẳng mờ ở cấp `lani` bằng dòng chảy 3D uốn cong, hạt mịn, hào quang vàng Norma và mốc đỏ Ngân Hà; bảo toàn ~10.000 thiên hà OpenNGC/LVDB thật và chọn điểm (`L.pick`).
  - `assets/lab/cosmos-flight.js` & `assets/lab/lab.js`: nâng cấp tầng Laniakea trong `lab.html?exp=fast` với shader xung dòng chảy, chấm đỏ đặc nổi bật, giảm dịch xanh nền trời khi dừng/ngắm Laniakea, tăng ngưỡng chống chồng nhãn (`88 -> 160 px`).
  - `assets/lab/narration.js` & `assets/catalog/stories.js`: thêm chương audio song ngữ `laniakea` và cập nhật truyện `Laniakea` (`lint ok`). `sw.js`: `skywardx-v3.6-sky201-1`.
  - `tests/lab.test.mjs`: thêm test `SKY-201` (tất định, biên, hình học vùng rìa ~150 Mly / Norma ~220 Mly, `info`, narration).
- **Bằng chứng**: `docs/verification/sky-201/{lab-laniakea,lab-laniakea-mobile,uni-laniakea}.png`, `tests/lab.test.mjs` `8/8`, `tests/*.test.mjs` `669/669`, `lint_stories.js` ok, `check_location_data.js` OK, `build-site.mjs` & `mobile` build OK.

## SKY-200 · Nâng cấp toàn diện `lab.html` (Vòm Mặt Trời Dyson, Hố đen xé hành tinh, Mặt Trăng DEM thật, Điểm Nemo, Lỗ giun Morris–Thorne, Bay tới 46,5 tỷ ly)

Nhánh: `feat/sky-200-lab-cinematic-overhaul` (base `main @ 35b76d2`).

- **Tạo mới**: `assets/lab/lab-fx.js` (`damp`, `Ribbon` GLSL3 chống răng cưa, `createEarthGlobe` ngày/đêm/mây/Rayleigh, `loadLunarPatch` giải mã DEM NASA LRO/LOLA `apollo11`/`tycho`/`copernicus`), `assets/lab/narration.js` (kịch bản song ngữ VI/EN + `speechSynthesis` ưu tiên giọng neural + timer fallback + âm nền Web Audio + `sonicBoom`), `assets/lab/dyson.js` (Mặt Trời + tai lửa từ trường + vòm sắt lục giác Dyson + họng lỗ giun Morris–Thorne uốn cong không gian + Trạm nhận Trái Đất + Audio tour VI/EN), `assets/lab/cosmos-flight.js` (hành trình liên tục Trái Đất → 46,5 tỷ năm ánh sáng tái sử dụng `SkyCosmicMap`, thanh tốc độ 0 → Mach 1 → sát `c`, nón sóng Prandtl–Glauert, quang sai & dịch chuyển Doppler).
- **Nâng cấp**: `assets/lab/physics.js` (`rocheBody`, `wormEmbed`, `wormExoticDensity`, `dysonHarvest`, `speedFromControl` chuẩn hóa Mach 1 tại `u=0.13` và giữ `beta < 1` cùng `gamma = cosh(eta)`, `cosmicMilestone`), `assets/lab/ground.js` (`drop` địa hình LRO DEM thật + phi hành gia đi bộ/nhảy trọng lực thấp + bụi parabol; `orbit` phóng trực tiếp 3D Point Nemo `pacific.mjs`/`asteria.mjs`/`elytra.skm` qua `S.customDraw` sRGB không bị double-gamma rồi chuyển mượt sang quỹ đạo Trái Đất), `assets/lab/bent.js` (`hole` xé thủy triều hành tinh quanh Sgr A* + dải mảnh vỡ kép + góc nhìn toàn cảnh thấy rõ hành tinh bên trái; `worm` sơ đồ nhúng Flamm/Morris–Thorne 3D + cổng cầu raytrace), `lab.html` & `assets/lab/lab.js` (6 tab, thanh phụ đề audio `#narration`, camera damped, giữ sàn chất lượng `0.72` hồi phục được, chuyển tiếp phím `WASD`/Arrows/`Space`, favicon sửa 404).
- **Build & SW**: `tools/build-profile.mjs` giữ 6 file DEM Mặt Trăng nhẹ (~770 KB) và module Point Nemo (~86 KB) trong `core` (vẫn loại `mars_h.bin`, `explore.js`, `journey/*`, `launch.mjs`, `inspection.mjs`). `sw.js` đổi `CACHE_NAME = "skywardx-v3.6-sky200-1"`. Cập nhật `tests/build-profile.test.mjs` và `tests/lab.test.mjs`.
- **Lỗi WebGL/GLSL đã bắt và sửa khi chạy Chromium thật**: thiếu `uN: { value: K.noiseBlock() }` trong `createEarthGlobe`, `dyson.js makePortal`, `cosmos-flight.js machCone`/`cmbShell`; từ khóa dành riêng GLSL3 `patch` trong `cmbShell` (đổi sang `pAmt`); nhãn `"Kéo để ngắm"` đọng khi vào cảnh Point Nemo (`S.labels = []`); hành tinh bị `#panel` che bên phải ở `hole` (đổi `dist: 25.5, yaw: 2.05`); `/favicon.ico` 404.
- **Bằng chứng & Kiểm tra**: Ảnh chụp 8 cảnh đã lưu trong `docs/verification/sky-200/` (`dyson-overview.png`, `dyson-tour.png`, `hole.png`, `drop.png`, `orbit-earth.png`, `orbit-nemo.png`, `worm.png`, `fast.png`). Cả 6 tab desktop `1366×768` và 4 tab kiểm tra mobile `390×844` (`drop`, `hole`, `dyson`, `fast`): 0 lỗi console, 0 lỗi WebGL shader, nút ≥44 px, `#ctl .main` nằm trong `#panel`, không tràn ngang, `q >= 0.9`. Unit/build gate: worker account tests PASS, mobile subscription `10/10`, `tests/*.test.mjs` **`668/668`**, `lint_stories.js` ok, `check_location_data.js` OK, `tools/build-site.mjs` (`dist/` = **140M**), `npm --prefix mobile ci && test && build` (`mobile/www/` = **43M**).
- **Hạn chế còn lại**: Chưa kiểm chứng FPS/nhiệt/audio TTS `vi-VN` trên điện thoại Android thật; `mobile/www` chưa cấu hình `SKYWARD_API_ORIGIN` (giống các bản trước).

```sh
git status -sb && git log -4 --oneline
node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/lab.test.mjs tests/build-profile.test.mjs
```

## SKY-195 .. SKY-199 · Tinh gọn bản `core`, 5 tab chính, lazy WebGL & Starflight quỹ đạo

Nhánh: `feat/sky-195-core-polish` (base `main @ 3941767`, PR #102).

- **SKY-195 (`402404e`)**: `tools/build-profile.mjs` (`core` mặc định / `full` lưu trữ). `dist/` (`core`) = **131,21 MB**, `mobile/www/` (`core`) = **40,98 MB** (loại `explore.html`, `journey.html`, `assets/journey/*`, `assets/explore/data/*`, `assets/assistant-orb.css`, Point Nemo & Akasha; giữ `jump.js`, `sound.js`, `tilt.js`, `copilot.js`, `pelagos.skm`). `mobile/build.mjs` xoá sạch `www/` trước khi build.
- **SKY-196 (`27d95d3`)**: Bỏ quả cầu AI (`#btn-ask`, `assistant-orb.css`), khôi phục icon hình người `#btn-help-chat` hiển thị trên cả mobile và desktop. Thanh dưới 5 tab: **Bầu Trời (`sky`) · Vũ Trụ (`universe`) · Tử Vi (`eastern`) · Thông Báo (`news`) · Tôi (`settings`)**. Mặc định `showConstellationArt: false`, `atmosphereOn: true`, xoá 2.200 sao ngẫu nhiên trong `assets/sky-webgl.js`. CTA `#btn-explore` trỏ về `starflight.html` / `nebula.html` / `orbit3d`.
- **SKY-197 (`92cd3ac`)**: Lazy-init 5 cảnh WebGL trong `assets/sky-webgl.js` (chỉ dựng `dome` + Milky Way 2K khi mở app; `globe`/`cockpit`/`orbit`/`system` và texture hành tinh nạp theo nhu cầu / sau 1,2 s).
- **SKY-198 (`c8b31ca`)**: Starflight `core` vào thẳng quỹ đạo Trái Đất (`?full=1` mở lại Point Nemo & Akasha). Khoang lái `cabin.mjs` đóng kín 360°, giới hạn kéo ngang và góc nhìn trong khoang. Thêm `SOLAR_PLANETS` (Moon, Mars, Jupiter, Saturn với vành UVIS) vào `navigation.mjs`/`universe.mjs`/`map.mjs`/`survey.mjs`.
- **SKY-199**: Sửa `sw.js` (`skywardx-v3.6-sky195-1`), `font-size: 11px` tối thiểu ở `<=360px`, cập nhật `tests/dso-release.test.mjs` và `tests/e2e/app.e2e.mjs` (`?full=1` cho test SKY-188/192/193).
- **Kiểm tra đã chạy**: Worker `40/40`, Mobile `10/10` + `mobile/www` build OK (`40,98 MB`), Web build `core` (`131,21 MB`) & `full` OK, `lint_stories.js` OK, `check_location_data.js` OK, unit tests (`sky-events` 7/7 standalone, các nhóm sửa `build-profile`/`cloudflare-site`/`sw-strategy`/`modules-parity`/`ui-i18n-ux`/`help-chat`/`lifecycle-webgl`/`sky-coords`/`sky-rings`/`cosmic-audio-compass`/`dso-release`/`typography`/`starflight`/`nemo`/`living` đều PASS).
- **Hạn chế còn lại**: Máy local không cài Playwright (`NO_PLAYWRIGHT`), kiểm chứng E2E qua GitHub Actions CI. Chưa test hiệu năng, nhiệt và AR trên điện thoại Android thật.

```sh
git status -sb && git log -6 --oneline
node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/build-profile.test.mjs tests/starflight.test.mjs
```

## SKY-194 · Kiểm tra vị trí Sao Thổ trên máy tính

[PR #102](https://github.com/Nicolastesla09/skywardX/pull/102) gồm toàn bộ Starflight, vỏ sống ở `d944696` và bài thử ổn định camera. Tra SHA của bài thử bằng `git log -1 --format=%h -- tests/e2e/app.e2e.mjs`. Các mục tiếp theo là lịch sử. [Video và ảnh lớp vỏ](verification/sky-193/README.md).

Tại `tests/e2e/app.e2e.mjs:2290` đóng trang điện thoại sau khi kiểm tra, tại `:2302` chờ khung hình đã lấy nét Sao Thổ theo `assets/sky-webgl.js:5351`. CI trước đó đo x ≈ 1.145 khi thẻ bắt đầu ở x = 1.070. Khi theo dõi từng khung hình ở 1.600 × 900, khung đầu cũng ở 1.145, khung tiếp theo ở 654, sau đó về gần 542. [Ảnh sau khi camera lấy nét](verification/sky-194/pc-saturn.png). Giữ nguyên kiểm tra vị trí và giới hạn thời gian. Không thay đổi mã hiển thị của ứng dụng.

```sh
git status -sb && git log -2 --oneline
node --test --test-name-pattern='SKY-095.*axes turn fully off' tests/e2e/app.e2e.mjs
```

## SKY-193 · Vỏ sống Akasha

Mốc trước `3d9b912` trên `feat/sky-183-starflight`. Chủ dự án yêu cầu Codex tự viết và tích hợp toàn bộ Starflight vào main qua pull request. Xem commit vỏ sống bằng `git log -1 --format=%h -- assets/starflight/living.mjs`. [Kịch bản](POINT-NEMO.md) · [Cách chơi, video và hình trước/sau](verification/sky-193/README.md) · [Kiến trúc](ADR-002-starflight.md). Các mục phía dưới là lịch sử trước khi tích hợp.

- Từ Hành trình → Bay liên sao, vào ghế, phóng, rồi chọn ☰ → Vỏ sống → Thử va chạm. Chọn đặc tính giả tưởng Vảy giáp hoặc Tái sinh. Mỗi hạm giữ trạng thái độc lập trong phiên. Ký ức tăng khi hoàn tất phục hồi, tối đa năm lần. Chỉ số là quy ước game.
- Bốn lưới trong `assets/starflight/fleet` được tạo bằng `blender -b -t 2 --python-exit-code 1 -P tools/models/starflight/fleet.py`. Mỗi lưới dưới 30.000 tam giác. Các lớp gân, vây và vành có hình học riêng. Màu, vết rách và đường khép nằm trong `assets/starflight/nacre.mjs`. Chưa mô phỏng thủng lưới, tải phá hủy hoặc vật liệu thực.
- Logic nằm ở `assets/starflight/living.mjs:20`, kiểm tra cận cảnh ở `assets/starflight/inspection.mjs:4`, khôi phục phiên ở `assets/starflight/main.mjs:296` và vòng lặp ở `:375`. Tiếp theo đo máy Android thật khi thử va chạm liên tục, đổi góc nhìn và đổi hạm. Cần kiểm tra FPS, nhiệt, rung, âm thanh và mic. Cảnh chuyển từ Elytra lên Pelagos vẫn dùng cú cắt.

```sh
git status -sb && git log -3 --oneline
node --test tests/living.test.mjs tests/nemo.test.mjs tests/starflight.test.mjs
node --test --test-name-pattern='SKY-185|SKY-187|SKY-188|SKY-192|SKY-193' tests/e2e/app.e2e.mjs
```

## SKY-192 · Từ Điểm Nemo đến đài chỉ huy

Bản hiện hành trên `feat/sky-183-starflight`. Chủ dự án yêu cầu Codex trực tiếp làm tiếp. Các mục phía dưới là nhật ký các mốc cũ. Mốc gốc `d1bf85b` → [kịch bản và kế hoạch](POINT-NEMO.md) `3e78f43` → bốn mẫu Blender và hồ sơ bay `4bc6288` → đài chỉ huy và chọn hạm `eab8fe4`. Tra mã commit của cảnh phóng bằng `git log -1 --format=%h -- assets/starflight/launch.mjs`. Chưa merge vào main hoặc phát hành.

**Chơi thử** qua Hành trình → Bay liên sao → Vào ghế lái → Phóng tàu. [Video, ảnh và thao tác](verification/sky-192/README.md) · [Lý do thiết kế](ADR-002-starflight.md). Mở `/starflight.html?lang=vi` trong phiên mới để bắt đầu trên boong. Tải lại sau khi vào quỹ đạo sẽ tiếp tục phiên bay. Khi ở gần Trái Đất, dùng menu → Phóng lại từ Point Nemo để bắt đầu lại. Nhật ký quét được lưu riêng.

- Cảnh phóng trong cùng ngữ cảnh WebGL với bản đồ sao. Tàu mẹ Asteria giữ lại 14 càng và sàn phóng. Tàu con Elytra lên quỹ đạo, rồi chuyển cảnh sang Pelagos. Lần đầu tải cần có tài nguyên Elytra. Nếu tải hỏng, app thông báo và cho bay ngay ở quỹ đạo.
- Sau khi nhấn Phóng tàu, đoạn 36 giây nén thời gian tự điều khiển. Chỉ sau khi kết thúc hoặc tua mới mở điều khiển tự do và bản đồ. Tải khí động, tiếng gió và rung cùng lấy dữ liệu từ `assets/starflight/mission.mjs:37`. Qua 100 km chưa đạt vận tốc quỹ đạo. Khi ở độ cao 340 km và vận tốc ngang khoảng 7,7 km/s mới chuyển cảnh sang hạm ở xa Trái Đất hơn.
- Chọn đích, đổi hạm đủ tầm rồi chọn Bay hoặc Nhảy. Bản đồ hiển thị thời gian lý tưởng, tách với tốc độ trò chơi. Phím C đổi góc nhìn. Lái tay ngắt bay hành trình. Bước nhảy, đổi hạm, tầm bay, vận tốc và thiết kế sinh học là giả tưởng. Chưa có phân tích khối lượng, nhiệt hoặc độ bền.
- Phần tiếp theo nằm ở `assets/starflight/launch.mjs:69` (bàn giao), `:97` (máy quay), `assets/starflight/asteria.mjs:187` (tàu mẹ và tàu con) và `assets/starflight/main.mjs:283` (vào Starflight). Chưa có cảnh áp sát và ghép nối liền mạch giữa Elytra và Pelagos. Cần đo FPS, bộ nhớ và độ nóng trên máy Android thật trong 20 phút, kiểm tra rung, cảm biến, mic, giọng đọc VI/EN và độ trễ âm thanh khi ẩn tab. Chưa xuất APK hay thay thế các chuyến có sẵn của Journey.

**Kiểm tra**. Đã qua 656 test dự án tuần tự, 24 test tài khoản, 10 test thuê bao, kiểm tra nội dung và địa điểm, build web và mobile. Sau khi sửa Phóng lại, đã chạy lại 15 test điều hướng và phóng, 10 test mobile và hai build. Các tệp hạm đội, mã và CSS khớp ở cả hai bản. HTML mobile dùng viewport-fit=contain theo cấu hình. Build mobile thiếu API đăng nhập và phản hồi. Bốn bài Chromium chọn lọc đã qua. Đã chạy lại SKY-187 và SKY-192 sau khi sửa sự kiện pagehide để tải lại thường giữ chuyến còn Phóng lại quay về boong. Xem [kết quả, ảnh và video](verification/sky-192/README.md).

Chạy lại trong môi trường đã cài Chromium và Playwright

```sh
git status -sb && git log -5 --oneline
node --test tests/nemo.test.mjs tests/starflight.test.mjs
node --test --test-name-pattern='SKY-185|SKY-187|SKY-188|SKY-192' tests/e2e/app.e2e.mjs
```

## SKY-191 · Hạm đội và khoang lái

Từ `4bc6288`, đã nối bản đồ, chọn hạm, đồng hồ, góc ngoài, lưu loại tàu theo phiên. Kiểm tra 14 test và thực hiện ba bước nhảy trên Chromium, kiểm tra khóa tầm M42. Ảnh ở docs/verification/sky-191. Tiếp theo thêm `assets/starflight/launch.mjs` và kiểm tra cả đường phóng.

## SKY-190 · Mô hình và hành trình

Kế hoạch `3e78f43`. Đã tạo bốn mẫu bằng Blender 4.3.2 và hồ sơ phóng. Ba bài trong `node tests/nemo.test.mjs` đạt. Chưa nối giao diện. Tiếp theo sửa `assets/starflight/exterior.mjs:20`, chạy `node tests/starflight.test.mjs`.

## SKY-189 · Point Nemo

Codex trực tiếp thực hiện trên `feat/sky-183-starflight`, tiếp tục từ SKY-188 `d1bf85b`. [Prompt và kế hoạch](POINT-NEMO.md). Bước tiếp theo là tạo `tools/models/starflight/fleet.py` và chạy `blender -b -t 2 -P tools/models/starflight/fleet.py`. Không sửa mô hình cũ của Journey.

## SKY-188 · Starflight trên nhánh `feat/sky-183-starflight`

Chủ dự án yêu cầu Codex trực tiếp lập kế hoạch và viết code. Các mục bên dưới ghi lại lịch sử. Gốc `main@dd9922b`, kế hoạch `7a011c1`, điều hướng `e311e6e`, khoang và bản đồ `78536ae`, bảng công cụ hành tinh `86c215e`. ASTRA và nhật ký `f9ccc90`. Tra SHA góc nhìn ngoài tàu bằng `git log -1 --format=%h -- assets/starflight/exterior.mjs`. Chưa merge hoặc phát hành.

**Chơi thử** qua Hành trình → Bay liên sao hoặc `/starflight.html?lang=vi` trên máy chủ chứa nhánh này. [Ảnh và video ngoài tàu](verification/sky-188/README.md) · [Hướng dẫn, bản đồ và video trong khoang](verification/sky-187/README.md) · [quyết định kiến trúc](ADR-002-starflight.md).

- Bắt đầu gần Trái Đất, tự lái sáu bậc tự do, chọn trong 106 vị trí sao gần và 6 tinh vân, ngắt chuyến hoặc xác nhận bước nhảy trên bản đồ. Có hai cần cảm ứng, đổi bên, đổi trục, độ nhạy và nghiêng máy tùy chọn.
- ASTRA chủ động gợi ý, trả lời câu hỏi VI/EN theo danh mục, hiển thị phụ đề và đọc khi bật tiếng và thiết bị hỗ trợ. Chỉ nghe một câu sau khi người chơi nhấn Nói. Nhận giọng nói của hệ thống có thể dùng dịch vụ mạng. Câu nói không tự điều tàu. Giữ mốc giữa kính hai giây khi quét để lưu vào nhật ký máy. Ba cặp khám phá tùy chọn có lời so sánh.
- Dùng phím C hoặc menu để đổi giữa khoang lái, ngoài tàu và toàn kính. Góc ngoài tải mẫu tàu Blender sẵn có của Journey khi cần. Có thể kéo để xoay quanh tàu, quan sát động cơ và trở lại buồng lái mà vẫn giữ hành trình. Tách độ nét lớp hiển thị khoang khỏi độ phân giải hiệu ứng nền trời.
- Qua 652/652 test dự án khi chạy tuần tự, 24 account, 10 subscription, kiểm tra truyện và địa điểm, web build, mobile test và mobile web build. Test tính 400 ngày vượt ngưỡng 1,5 giây khi chạy song song cùng Chromium, đạt 457 ms ở lần chạy tuần tự mới nhất. Không đổi ngưỡng. Mobile build thiếu API đăng nhập và phản hồi.
- Qua cả 4 bài Chromium được chọn cho công cụ quỹ đạo, bay, ASTRA và camera ngoài. Đã giả lập tệp thân tàu bị hỏng, tiếp tục lái trong khoang và tải lại thành công. Không chạy toàn bộ e2e. Giọng nói đầu vào dùng giả lập. Chưa xác minh mic, giọng đọc, cảm biến và hiệu năng trên Android thật. Video Chromium dựng từ khung hình ghi trong lúc chơi, tốc độ phát cố định.
- Khoang 3D Three.js mới thuộc Starflight. Journey và Explore giữ nguyên chuyến cũ. Menu ở gần Trái Đất mở trang Hạ Long, chưa có hạ cánh liền mạch. Còn phần mỹ thuật khoang với mesh và vật liệu chi tiết, chuyển tiếp quỹ đạo ↔ mặt đất, gamepad, hội thoại ngoài danh mục và đo máy thật 20 phút. Xem tiêu chí trong kế hoạch gốc.

**Điểm tiếp tục** sau checkpoint sạch ở `assets/starflight/main.mjs:41` (boot), `:59` (switchView) và `:148` (companion). Trước khi thay đổi tiếp, đo chuyến Trái Đất → Proxima → M42 → Trái Đất trên điện thoại, thử phanh, hủy cảm ứng và TTS. Chạy lại bằng Playwright có Chromium và các lệnh sau.

```sh
git status -sb && git log -6 --oneline
node --test tests/starflight.test.mjs
node --test --test-name-pattern='SKY-185|SKY-187|SKY-188|orbit tools fold' tests/e2e/app.e2e.mjs
```

---

## SKY-186 · Bảng tùy chọn hành tinh

Bản chơi Starflight đầu tiên được đẩy ở `78536ae`. Đã thử riêng bước nhảy thường có hiệu ứng (EN), hai ngón qua Chromium CDP, hủy chạm, phanh về 0 và bay liên tục từ Proxima về Trái Đất. Kiểm tra Chromium riêng của SKY-185 (giảm chuyển động) cũng đạt. Ảnh galaxy và tunnel trong docs/verification/sky-185.

Đã gom các công cụ quỹ đạo và Thí nghiệm thành một bảng dưới, giữ nút gốc và trả focus khi đóng. Test trình duyệt `orbit tools fold` qua HTTP đạt. Ảnh orbit-open và orbit-closed trong cùng thư mục. Không dùng file:// trong môi trường Chromium này. Bước tiếp theo là hoạt động khám phá tự chọn, sau đó chạy lại gate cho toàn bộ thay đổi.

## SKY-185 · Bay liên sao — chủ dự án yêu cầu Codex trực tiếp làm tiếp

Không cần đợi Antigravity. Dùng nhánh `feat/sky-183-starflight`. Kế hoạch `7a011c1`, lõi điều hướng `e311e6e`. Trạng thái ở đây thay thế phần “lúc tách nhánh” bên dưới.

- Mở `starflight.html?lang=vi` qua HTTP hoặc Hành trình → Bay liên sao. Đã nối vào bảng địa điểm Explore, web, SW và mobile. Trái Đất là gốc, 106 vị trí sao gần (gộp tọa độ trùng) và 6 tinh vân ESO. Mô hình đẹp hóa độ sâu và tỉ lệ, không dùng để suy ra bán kính, phổ hay tốc độ thật.
- Bản đồ có tìm kiếm, hai phạm vi, toàn cảnh và ba hành động. Đánh dấu cho lái tay, Bay đến có thể ngắt, Nhảy đến là giả tưởng. WASD, mũi tên, Q/E, R/F, Space, J, hai cần cảm ứng và kéo để ngắm. ASTRA hỏi trước, chờ người chơi, TTS khi trình duyệt cho phép. Nhớ vị trí và nơi đã thăm trong session. Có liên kết từ menu ở Trái Đất tới Explore Hạ Long.
- Đã chạy 647 test dự án, 24 account, 10 subscription, lint truyện, dữ liệu địa điểm, web build, mobile test và mobile web build. Playwright trên Chromium 390×844 và 844×390 thử Journey → bản đồ → M42 → Proxima → phanh → ngắt chuyến → về Trái Đất. Không có lỗi console, HTTP hoặc pageerror trong lượt cuối. Ảnh ở docs/verification/sky-185, before là Explore cũ. Build mobile không cấu hình API đăng nhập. Chưa thử điện thoại thật hoặc chạy toàn bộ e2e.
- Còn việc ở các mục 3–7. Khoang mới chỉ dùng ở Starflight. Mới có câu hỏi theo kịch bản và nút, chưa có đối thoại tự do. Chưa có chuyển tiếp liền mạch xuống mặt đất, mô hình Blender, kiểm thử FPS phần cứng, quay video dài hay phát hành. Tiếp theo kiểm tra jump bình thường (lượt ảnh bật giảm chuyển động), cải thiện điều khiển và giao diện quỹ đạo.
- Lệnh tiếp tục: `node --test tests/starflight.test.mjs && node --test --test-name-pattern='SKY-185' tests/e2e/app.e2e.mjs`. Điểm vào `assets/starflight/main.mjs` hàm boot. Xem `git log -4 --oneline` để lấy SHA của cập nhật cùng commit.

## SKY-183 · Kế hoạch gốc về thăm dò liên sao

**Nhánh làm việc** `feat/sky-183-starflight`, gốc `origin/main@dd9922b` gồm cả SKY-182. Chủ dự án yêu cầu Codex trực tiếp viết code và lưu từng mốc trên GitHub. Không sửa đè phiên khác, không merge hoặc deploy. Kiểm tra `git fetch origin && git status -sb && git log -5 --oneline` trước khi viết tiếp.

**Quyết định sau khi rà lại prompt.** Dùng Trái Đất thay cho Mặt Trăng. Ưu tiên con tàu giữa các vì sao. Điểm bắt đầu là quỹ đạo Trái Đất, có đường về và lối xuống bề mặt. Hoãn dự án địa hình mới đến sau khi vòng chơi liên sao ổn. Không biến game thành phim 240 giây. Người chơi tự chọn đích, tự đổi ý, không có đồng hồ ép rời cảnh. Giữ Scenic / Challenge và các trang khoa học hiện có.

### Thứ tự triển khai và cách nghiệm thu

1. **SKY-184 · Lõi điều hướng.** Dùng HYG gần và tọa độ xích đạo từ danh mục hiện có, đổi sang trục thiên hà và năm ánh sáng. Tính lại khoảng cách từ tàu, kể cả khi đang giữa hai sao. Tách vị trí chính xác cao khỏi tọa độ GPU. Kiểm tra quay 180°, lùi, trượt ngang, phanh về 0, đứng yên lâu, ngắt bay tự động và đi ngược hành trình. Gắn nhãn tốc độ nén, kích thước và nhảy là mô phỏng.
2. **SKY-185 · Bản chơi liên sao.** Từ Journey và Explore mở buồng lái mới. Nút nhảy luôn mở bản đồ trước, hiện vị trí, đường nối, đích và cự ly. Hủy phải giữ vị trí. Chọn bay liên tục hoặc xác nhận nhảy. Thử Trái Đất → Proxima → M42 → Trái Đất. Cần nhìn được thị sai, bề mặt sao, đi qua mây khí bằng tay, dừng và nhìn lại. Tái sử dụng FilmKit, NebulaCloud, ExploreJump và nguồn ảnh kèm repo. Có đường thoát khi mất mạng hoặc thiếu WebGL2.
3. **Khoang và điều khiển.** Thay bảng đồng hồ cũ trong chế độ mới bằng khung kính có chiều sâu, vật liệu và đèn riêng, màn hình lấy số thật từ tàu. Giữ trường nhìn rộng. Kiểm tra hai ngón, mất pointer, chuyển tab, xoay màn hình, phím, giọng VI/EN, safe area, giảm chuyển động, nút ≥48 px. Nâng tiếp bằng mesh Blender có bo mép, UV, normal/AO bake, LOD và kiểm kê license nếu đo được cải thiện. Sau kiểm thử hãy tách giao diện dùng chung cho Explore/Journey.
4. **ASTRA và kịch bản.** Sau thao tác mở tiếng, chủ động đề nghị một phát hiện, chấp nhận / từ chối bằng nút, nhớ nơi đã tới, không cướp tay lái. TTS cục bộ, phụ đề nếu thiếu giọng, tắt tiếng, không tự mở mic. Mở rộng bằng lựa chọn điều tra tín hiệu ở sao lân cận hoặc kiểm tra phổ tại tinh vân, nhật ký lưu cục bộ, ưu tiên cảnh báo, thỉnh thoảng im lặng. Không bịa phép đo. Thêm push-to-talk sau khi có đồng ý, không nhúng khóa dịch vụ.
5. **Trái Đất.** Dùng terrain và DEM có sẵn. Chọn một địa điểm như Hạ Long, thử hạ xuống từ quỹ đạo, đáp, bay ngược, trở lại cùng tọa độ. Kiểm tra chênh cao va chạm, cây ba tầng LOD, nước, đá, sương, bóng tiếp xúc và hoàng hôn. Mục tiêu tiếp theo là chuyển cảnh liền mạch. Không tuyên bố đã bay liên tục từ quỹ đạo nếu chỉ liên kết trang.
6. **UI còn lại.** Gom cụm Fold / Worlds / Real Lit / Real-time / Experiments trong index.html thành bảng tùy chọn. Giữ điều khiển thiết yếu và focus bàn phím. Bổ sung bố trí tay trái, độ nhạy, gamepad, gyro tùy chọn, camera ngoài tàu, trợ lái và mô phỏng quán tính nâng cao. Mở rộng tới vành đai Sao Thổ và lỗ sâu sau khi chơi tự do đạt yêu cầu. Vẫn còn lỗi va chạm ở vách nghiêng SKY-182 trong STATE.md.
7. **Bằng chứng.** Chụp gameplay thật trước và sau, kiểm tra console / network, kiểm thử VI/EN, 360°, đi ngược, hủy giữa đường, mất focus, tải lỗi và quay về. Đo p95 frame time và bộ nhớ 20 phút trên Android thật (mục tiêu 30 FPS), desktop (60 FPS). Không suy FPS điện thoại từ SwiftShader. Chạy gate AGENTS.md, mobile build và browser trước khi đề nghị merge. Mỗi mốc ghi SHA, tồn đọng và lệnh tiếp theo ở đầu file.

### Checkpoint SKY-184

Kế hoạch 7a011c1. Đã viết navigation.mjs và 5 test, chạy bằng `node tests/starflight.test.mjs`. Tiếp theo tạo starflight.html và assets/starflight/main.mjs, thử qua `python3 -m http.server 8080`. Chưa có UI ở mốc này.

### Trạng thái lúc tách nhánh

Đã kiểm tra mã nguồn. Journey phụ thuộc tiến độ tuyến trong assets/journey/flight.js. Explore có lái thủ công nhưng vận tốc luôn dương trong assets/explore/terrain.js. Nebula có 6 thể tích khí nhưng khóa phạm vi. Bắt đầu tại assets/starflight/navigation.mjs. Lệnh thử tiếp theo sau khi tạo test là `node --test tests/starflight.test.mjs`.

---

## Where the work is now (2026-12-24)

Everything below that is "not merged" (SKY-117..154) is together on `feat/sky-138-integration`. Nothing is pushed or deployed.
State, test results and open owner decisions: `STATE.md`. Cloudflare steps for the owner: `docs/CLOUDFLARE.md`, sections 6 and 13.
If the Pages project follows GitHub `main`, a merge into `main` deploys at once: do steps 1-6 first.

## SKY-140 Cloudflare (2026-12-23) — branch `feat/sky-140-cloudflare-site`, not pushed, not deployed

- State and every owner step: `docs/CLOUDFLARE.md`. Netlify is deleted; the sections below that mention it are history.
- Merged into `feat/sky-138-integration` (see above).
- Commits: `255e9af` (SKY-140a D1), `0bd663f` (SKY-140b Pages), `b39c444` (SKY-143 service worker), `e5f32ec` (SKY-140c feedback), then SKY-140d docs.
- Claude wrote the code (owner exception for this batch only); the normal roles in `AGENTS.md` stand.
- Next: independent review, then the owner's checklist. Production still has no API on `skywardx.pages.dev`.
- Local test: `node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs`.

## Before SKY-140

- **Branch**: `main` (latest `feat/compass-clearance-and-cosmic-audio` off `bef1969`)
- **Last Updated**: 2026-12-14
- **Active Coding Model**: Antigravity Gemini Hydrogen High (per `AGENTS.md`)

## 0. Batch `fix/sky-141-trust-share` (24/12/2026, local only; code by Claude at the owner's request)

Done: `SKY-141` "right now" direction · `SKY-142` sign-in kept when the session check gets no answer · `SKY-143` no
price or buy button without something to buy, one free sample story · `SKY-144` labelled demo sky and city choice ·
`SKY-145` share links (`app/core/share-link.js`; reads `window.SkySite.origin` when present) · relatives list in the
backup file · `SKY-146` link preview (`assets/og/CREDITS.md` describes the build hook for the absolute address) ·
`SKY-147` no second download at service worker install · `SKY-148` `docs/IMAGE_RIGHTS.md` and the privacy draft
`assets/privacy.html` · `SKY-149` e2e job blocks.

Waiting on the owner: image replacements; privacy text and its legal points; keeping server rights in memory while the
session check is unanswered; the web price table that stays in `assets/account.js`.
Not tested: real phones, a real store, the live host, CI itself.

## 1. Completed Items (`SKY-001` .. `SKY-012` & UI/Simulation Upgrades)

| Ticket | Commit SHA | Summary |
|---|---|---|
| `SKY-001` | `42c5dd9` | Multi-AI coordination contract (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.agents/rules/skyward-coordination.md`), `docs/PROGRESS.md`, `docs/ADR-001-p0-architecture.md` |
| `SKY-002` | `b2ab30f` | Baseline scientific defect audit (`docs/KNOWN-ISSUES-BASELINE.md`) and physics regression test harness (`tests/physics-regression.test.mjs`) |
| `SKY-003` | `de022f9` | Server-side Google OAuth PKCE + JWKS RS256 ID token verification + single-owner D1 `google_sub` binding (`lengocson0309@gmail.com`) + `pro` tier in Worker |
| `SKY-004` | `1df10ca` | Web + Android Google Sign-In UI (`SkywardAuthPlugin.java`, AndroidKeyStore AES-GCM), mobile RevenueCat build isolation parity |
| `SKY-005` | `c6fa81d` | Verified Founder (`owner: true`) full `pro` + `educator` + `owner` entitlements, `FOUNDER` badge, capability checklist |
| `SKY-006` | `7de2bfe` | Fixed 5 scientific defects (`0c` stationary, dimensionless Binet equation, dynamic mission durations, computed Sgr A* Galactic coords, CIE $V(\lambda)$ quadrature + $\delta^{-2}$ flux, Sirius White Dwarf fate) |
| `SKY-007` | `b731fdf` | Offline bundled KaTeX `0.19.1` (`assets/vendor/katex/`), `sw.js` cache registration, `assets/equations-ui.js` & `assets/equations.css` |
| `docs` | `d57c67f` | Synced `docs/PLAN.md`, `docs/HANDOFF.md`, and Single-Writer & Anti-Conflict Protocol in `AGENTS.md` |
| `SKY-008` | `1ef2b93` | Physics Lab UX upgrade (`app/physics/lab-ui.js`, `assets/physics-lab.css`, 3 levels, Phenomenon Explainer, Next Experiment stepper, cultural separation banners) |
| `SKY-009` | `f230c5b` | App-wide UI/UX upgrade (`assets/ui-upgrade.css` >=44x44 touch targets & 14px body text, `app/localization/i18n-v32.js`, `app/ui/ux-controls.js`, `#account-section-heading`, 100% VI/EN parity) |
| `SKY-010` | `3150ef4` | `app/core/lifecycle.js` & `assets/sky-webgl.js`: background/inactive-tab rAF pause, EMA adaptive DPR governor, WebGL context-loss banner, and safe boot recovery preserving `skyward_profile*` |
| `SKY-011` | `0311500` | Extracted `app/core/storage.js` (`SkyStorage`) and `app/astronomy/catalog-blackholes.js` (`SKY_BLACKHOLES`), SW `CORE_ASSETS` & mobile build parity tests |
| `SKY-012` | `c7fdb85` | Server-side RevenueCat ↔ Skyward account entitlement sync (`worker/schema.sql` `user_entitlements`, `worker/src/revenuecat.js`, `/api/webhooks/revenuecat`, `/api/entitlements/revenuecat/sync`, `assets/license-client.js`, `mobile/app.mjs`, Founder priority preserved) |
| `polish` | `6d79762` | Aligned Step 1 experiment with Free CMB band (`logEv = -3.18`) and prevented header `[VI \| EN]` pill from crowding `#brand-subtitle` at `320px`/`390px` after live browser audit |
| `merge` | `65468db` | Merged `SKY-001`..`SKY-012` (PR #16 → `feature/android-revenuecat`, PR #17 → `main`) |
| `ux-split` | `1d3add0` | Separated Account & Settings (`#pf-pane-account`) from local Natal Profile (`#pf-pane-natal`) with segmented sub-tabs, local privacy banner, and auto-routing from Vía / Tử Vi (PR #18) |
| `cf-deploy` | `41f8609` | Enabled `[observability]` in `worker/wrangler.toml`, created automated Cloudflare provisioning & deploy script `worker/deploy-cloudflare.mjs` + tests (PR #19) |
| `sky-lab-sim` | `ba11a2a` | Renamed `East` → `Sky` (`Bầu Trời`) and reordered modes `Sky → Astro → Ceiling`; replaced rigid `#physics-lab-dock` modal with draggable 3-snap sheet (`app/physics/lab-sheet.js`), 60 FPS live simulation canvas (`app/physics/live-sim-canvas.js`), live WebGL relativity & multi-wavelength shaders (`assets/sky-webgl.js`), and auto-launched `cockpit3d`/`orbit3d` scene transitions (PR #20) |
| `cf-live` | `42a398a` | Provisioned Cloudflare D1 (`skywardx-licenses`, `a564a70b-e799-48a6-b337-ea0999383886`), applied 15 SQL schema statements, deployed `skywardx-api` Worker (`https://skywardx-api.pmnicolas0309.workers.dev`) with `GOOGLE_WEB_CLIENT_ID`, `JWT_SECRET`, and `GOOGLE_WEB_CLIENT_SECRET` (PR #21) |
| `fix-oauth` | `bf93609` | Replaced Workers-incompatible `redirect: "error"` (under `compatibility_date = 2026-10-01`) with fail-closed `redirect: "manual"` + 3xx status checks across `google-auth.js`, `billing.js`, and `revenuecat.js`; redeployed Worker and verified Founder Google Sign-In works end-to-end on `https://skywardx.netlify.app` (PR #22) |
| `ux-settings-nav` | `bef1969` | Split Account & Settings into dedicated `#tab-panel-settings` with a new `Cài Đặt / Settings` button placed to the right of `Hồ Sơ / Natal` in `#app-bottom-nav`, removed nested `#profile-subtabs`, updated CSS/i18n/tests (PR #23) |
| `compass-audio-ngc7293` | *(branch `feat/compass-clearance-and-cosmic-audio`)* | Lifted `#sky-compass-bar`, `#sky-dome-compass`, and `#sky-zoom-rocker` cleanly above all active bottom sheets/drawers (`computeCompassClearance`, `getBottomOverlayOcclusion`, `ResizeObserver`); expanded `SkyPhysicsAudio` to 14 offline cosmic/planetary/nebula/pulsar/GW soundscapes; added featured **NGC 7293 (Helix Nebula — Mắt Chúa)** dual-ring WebGL particle system, `#det-sound-card`, and live `#pl-aud-library` soundboard |

### Latest Verification Results
- `node --test tests/cosmic-audio-compass.test.mjs && node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs`: **62/62 passed** (0 failed, 0 skipped, 0 TODO)
- `node tools/lint_stories.js`: **passed** (`lint ok`)
- `node tools/check_location_data.js`: **passed** (`spots: 165`)
- `node tools/build-site.mjs`: **passed**
- `cd mobile && npm test && npm run build && npx cap sync android`: **8/8 passed**, Capacitor Android sync clean (`0.217s`)
- **Browser Visual Check** (`http://localhost:3000/`, viewport `390×844`): Verified `#sky-compass-bar` (`bottom: 712`) and `#sky-zoom-rocker` (`bottom: 714`) stay cleanly above `#detail-sheet` (`top: 721.84`), zero duplicate C63 search card for NGC 7293, `#det-sound-card` + `#det-btn-cosmic-sound` toggle + NGC 7293 3D Surface view active, and 11 `#pl-aud-library` sound buttons switching live visualizer & info readout.
- **Live Netlify ↔ Cloudflare Worker Check** (`https://skywardx.netlify.app/api/*`): Verified Founder badge (`FOUNDER`) active after Google Sign-In.

## 2. Current Exact File / Task in Progress
- **Active plan**: `docs/superpowers/plans/2026-12-14-sky-015-026-hardening.md`. P0 code (SKY-015, 016, 022, 021) and P1 SKY-018 done on branch `claude/gifted-cannon-ejodz8` (PR #25). Not merged to `main` yet.
- **Routing (owner-approved 2026-12-14)**: Coder = Antigravity Gemini Hydrogen High → fallback Codex Astra 6.3 Medium. Reviewer = Claude Opus High → fallback Codex Astra 6.3 High. Planner = Claude Opus High → Codex Astra 6.3 High when Claude is near token exhaustion. For the P0 batch the owner told Claude to continue, so Claude implemented it (see §5).
- `BILLING_MODE` remains `"disabled"`.

## 3. Exact Next Command / Test to Run
1. Owner: review/merge `claude/gifted-cannon-ejodz8` → `main`.
2. ~~Deploy Worker~~ **Done 2026-12-15** (`node worker/deploy-cloudflare.mjs` from the agent session; `auth_nonces` present in D1, secrets `JWT_SECRET` + `GOOGLE_WEB_CLIENT_SECRET` kept, plain vars unchanged). Remaining: rebuild Android (`cd mobile && npm run build && npx cap sync android`); older Android builds can no longer sign in. Delete or roll the Cloudflare API token used for this deploy.
3. SKY-021 assets (owner/networked): produce `sky-c.bin` (Tycho-2/Gaia DR3, mag 8.0–10.5, SKS2), 8 × `*_4k.webp` planet maps, 4 spectrum `*.ktx2` maps; upload to R2 bucket `skywardx-pro-assets` with exact keys; bucket CORS GET for the web + `https://localhost`; Worker secrets `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, var `R2_BUCKET`.
4. Next: **SKY-025 device part** (real Android FPS, AR permission flow, sign-in on device — needs a phone). Browser part done: `node --test tests/e2e/app.e2e.mjs` (Playwright + Chromium, API mocked with `page.route`; skips without Playwright). SKY-023 partial (`893381a`): defer/lazy-load needs the inline app script split into modules first. SKY-018 follow-ups done: Audio/Export moved out of the physics tabs into a header toggle; one term "Hố đen"; `planTypedInput`/`keepExactValue` tests for typed lab values.
5. Verification gate: `node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs` (209/209) + `node --test tests/e2e/app.e2e.mjs` (12/12) + tools + `cd mobile && npm ci && npm test && npm run build`.

## 4. Review findings (2026-12-14, Claude Opus High) driving the plan
- Auth: 30-day sessions incl. Founder, no idle timeout; client-generated native nonce gives no replay protection; no device list / sign-out-other-devices.
- Science: `assets/physics-audio.js` is fully synthesized (Web Audio oscillators, no data fetch) but labels tracks as Chandra/Voyager/Juno sonification data; "Mắt Chúa" used as primary NGC 7293 name; "Rợn gáy" badge.
- Revenue: all Pro features gated only client-side (`L.can()`); `/api/asset-url` unused by features.
- Tests: no coverage for lunar calendar (inside `index.html`), `tuvi-engine.js`, `sky-webgl.js`, `solar-system.js`, `live-data.js`. Lunar calendar verified correct for Tết 2000–2030, 1985 and leap months 2001–2028.
- UX: Lab level selector at bottom; log sliders without numeric input; linear β slider; one-line readouts; no assumptions panel or run comparison; 373× `text-[10px]`, 190× `text-[11px]`, 62× `text-[9px]` remain in `index.html`.
- Perf: SW network-first for code without timeout; ~40 synchronous scripts; `index.html` 1.3 MB.
- Process: PR #24 bundled 3 unrelated features in one 1,608-line commit without a ticket id and grew `index.html` by 276 lines.

## 5. Agent work log
| Date | Ticket | Agent | Result / SHA |
|---|---|---|---|
| 2026-12-14 | Review + plan | Claude Opus High | Plan written (`f76d7ba`) |
| 2026-12-14 | SKY-015 | Claude Opus High (owner: "tiếp tục làm") | `b7a3559`, `db959b9`, `a62b421` |
| 2026-12-14 | SKY-016 | Claude Opus High | `0eef107` |
| 2026-12-14 | SKY-022 | Claude Opus High | `7634e7b` |
| 2026-12-14 | SKY-021 | Claude Opus High | `1f10c3c`, `bf0b1c9`, review fixes `2f9bae5` (self-review, no independent reviewer) |
| 2026-12-14 | SKY-018 | Claude Opus High (owner: "tự làm đi") | `9c6f0fe`, `2a7a348`, `4ce7f0e`; browser-verified at 390×844 (typed β 0.6 → γ 1.250; 0.9999 → γ 70.712; 4.3e6 M☉ → R_s 1.27e10 m) |
| 2026-12-14 | SKY-016 follow-up | Claude Opus High | `6ba61cf` natural Vietnamese provenance text |
| 2026-12-15 | Review PR #25 + merge | Claude Opus High (owner: "tự review và hoàn thành") | fix `28e697c` (cap pre-existing founder sessions at 7 days); merged `c5eae12` |
| 2026-12-15 | SKY-024 | Claude Opus High | `808eaa1`; overflow audit at 320/390 px across 5 tabs + Lab: no new clipping vs baseline except decorative header tagline (ellipsis) |
| 2026-12-15 | SKY-024 merged | Claude Opus High | PR #26 → `4799b54` |
| 2026-12-15 | SKY-023 (partial) | Claude Opus High | `893381a` SW network timeout + background revalidate |
| 2026-12-15 | SKY-023 merged | Claude Opus High | PR #27 → `29d5a89` |
| 2026-12-15 | SKY-026 | Claude Opus High | `18fb0be` found + fixed missing J2000→date precession (~20' sky offset) |
| 2026-12-15 | SKY-026 merged | Claude Opus High | PR #28 → `a0c67c9` |
| 2026-12-15 | SKY-017 | Claude Opus High | `881ab44` hypothesis workbench |
| 2026-12-15 | Worker deploy | Claude Opus High (owner asked) | `skywardx-api` redeployed from `23386f8`; 17 schema statements applied; verified deployed modules + bindings via Cloudflare API |
| 2026-12-15 | SKY-018 follow-ups + SKY-025 (browser) | Claude Opus High | one term Hố đen; device-list error + retry; typed-value tests; Audio/Export out of physics tabs; E2E smoke; fixed Explorer paywall on the free Sgr A* mass |
| 2026-12-15 | SKY-027 | Claude Opus High (owner asked) | spoken feature guides: 14 guides vi/en, hint once per feature, 🗣 on sky rail / Lab / Vía / Tử Vi / Profile / Settings; labels checked against the app by test |
| 2026-12-15 | SKY-028 | Claude Opus High (owner asked) | owner feedback: guide bar to bottom + mute/hide text, rail tools fold (collapsed by default), object sounds on star/nebula/galaxy/cluster cards, better voice ranking. Voice decision settled in SKY-029b (free Piper clips) |
| 2026-12-15 | SKY-029 | Claude Opus High (owner asked, free only) | guide clips: `SkyStory.clipKey` + `clipFor` in the player (whole-sentence clip, falls back to device voice / captions; autoplay block pauses), `tools/gen-guide-audio.mjs` (Chirp3-HD > Neural2 > WaveNet), SW caches mp3. Google path kept as an option only; owner declined billing/card, so clips were recorded with Piper (SKY-029b) |
| 2026-12-15 | SKY-029b | Claude Opus High (owner: free, no card) | recorded all guide clips with Piper (owner approved by ear). Editing guide sentences leaves the changed ones on the device voice until `node tools/gen-guide-audio.mjs --models=DIR --prune` is re-run (models from huggingface.co/rhasspy/piper-voices) |
| 2026-12-15 | SKY-030 | Claude Opus High (owner asked) | cockpit renamed “Du hành” (mode, launch button, detail “Du hành tới đây”, guides); planner tighter, suggestions 9→4, sticky footer `#ck-route-foot` (inline style: the built CSS has no `sticky`), guide hint floats above it |
| 2026-12-15 | SKY-031 | Claude Opus High (owner asked) | the ring around Earth in Du hành was a FrontSide Fresnel shell 7% larger than the planet (brightest at its own edge) plus an untextured white additive cloud sphere; replaced in cockpit Earths, star coronas (cockpit, orbit, sky Sun) and the orbit fallback atmosphere. Orbit-shaders ATMO path unchanged. Next proposal: richer Earth & Moon / Solar levels of the universe map |
| 2026-12-15 | SKY-032 | Claude Opus High (owner asked) | universe map: asteroid belt (Kirkwood gaps), Kuiper belt, heliopause ring, Oort cloud (log scale only, labelled estimate); Earth level gets LEO/GPS/GEO rings + L1/L2 with fact cards; spacecraft layer on by default in system mode unless the user toggled it. Deep-sky objects without a profile show typical class temperature/environment/mass (`app/astronomy/dso-climate.js`, labelled “điển hình”). Every planet, moon, dwarf planet and exoplanet now has a sound (family `planet`, pitch ∝ orbital period^-1/4, Mercury = 660 Hz). Detail sheet “Địa hình nổi bật” card (`app/astronomy/surface-landmarks.js`): Olympus Mons, Valles Marineris, Hellas, Everest, Challenger Deep, Moon, Venus, Mercury, Jupiter, Saturn, Pluto. Not done: camera fly-to-landmark in orbit view; not tested on a real phone |
| 2026-12-15 | SKY-033 | Claude Opus High (owner asked) | “Bay tới đó (3D)” on landmark rows for Earth, Moon and Mars (the only georeferenced textures): orbit view in real-time frame, camera over the landmark (aim uses the body’s geocentric RA/Dec anchor, same as `drawOrbit3DFrame`), pin shown on any body, full lighting switched on if the spot is in night. Verified HUD: Olympus Mons 18.6°N 133.8°W, Everest 28.0°N 86.9°E, Mons Huygens 19.9°N 2.9°W. Removed a duplicate `__skyDebug.openDetail` |
| 2026-12-16 | SKY-034 | Claude Opus High (owner phone screenshot) | Mars north cap looked like a blown-out cotton blob in the orbit view (Mars seasons model on): the seasonal cap edge used low-frequency fBm (±~4° lat) plus a 0.09 sin-lat smoothstep (~13° soft fade), and frost albedo ~0.8 against ~0.2 ground clipped to white. Now a ~3° ragged edge, dusty-CO2 frost albedo ~0.4–0.45 modulated by the map so the residual cap shows through. Not reproduced: the black band under the canvas in the same screenshot (fullscreen and immersive both fill the viewport in Chromium mobile emulation); needs the owner’s steps / Samsung Internet |
| 2026-12-16 | SKY-035 | Claude Opus High (owner asked: news about TESS TNO-2) | Universe map, Solar level (log scale): Eris, Haumea, Makemake, Gonggong, Quaoar, Sedna (JPL SBDB full-precision elements, epoch JD 2461200.5) and TESS TNO-2 (Han et al. 2026, arXiv:2611.18452: a, e, i, q; Ω/ω/M not published, reconstructed from Table 2 distances + “Dec +39°, 5° from the Galactic plane”, dashed orbit, card says ±10–20°). Tap a dot for its card. `app/astronomy/tno.js` (two-body Kepler). New environment “skywardX” allows arxiv.org + ssd-api.jpl.nasa.gov |
| 2026-12-16 | SKY-036 | Claude Opus High (follow-up from a short TESS pilot the owner stopped as too heavy) | TESS TNO-2 orientation corrected: the paper's CCD list (S19/S59 cam 1 CCD 4, S73 CCD 3, none in S86) checked against MAST TESSCut footprints puts it at RA ≈ 83° in late 2019, not ≈ 69°. Re-fit Ω = 336°, ω = 215.25° (a, e, i, M unchanged); a mirror solution (Ω ≈ 13°, ω ≈ 180°) fits the same sky path, so the plane's tilt stays uncertain and the card says so. New test pins S19/S59/S73 RA. No TESS data kept; environment still allows mast.stsci.edu |
| 2026-12-16 | SKY-037 | Claude Opus High (owner decision: drop Educator) | Educator no longer sold: checkout refuses `plan: "educator"` (400), prices table has only pro/founder. Client caps: presentation mode in Pro, `share_preset` free for everyone, legacy `educator` licences = Pro + `commercial_rights`; `isEducator` removed from `getInfo()`. D1 schema untouched (CHECK still accepts `educator`). Polar legacy product mapping kept so a paid order is never dropped. Two guide sentences changed, clips re-recorded with Piper. Next: SKY-038 monthly/annual time-limited Pro (price pending owner) |
| 2026-12-16 | SKY-038 | Claude Opus High (owner approved: no lifetime, monthly + yearly; owner delegated the price) | Web checkout plans are now `pro_month` (31 days, $1.99 / 29.000 ₫) and `pro_year` (366 days, $11.99 / 199.000 ₫); `pro`/`founder`/`educator` plans answer 400. Passes do not auto-renew (PayOS cannot); a new purchase issues a new key and activates it on the buying device. End dates live in new side tables `order_terms` and `license_expiry` (CREATE TABLE IF NOT EXISTS, so `deploy-cloudflare.mjs` stays idempotent); legacy licences have no row and never expire. `activate` answers 403 `expired`; `/api/session` drops an expired pass; the account card shows “Pro đến dd/mm/yyyy”. Upsell copy now says “from $1.99/month”. **Not done:** Worker deploy (owner); Android still shows the annual package only. The owner must create Play subscriptions (monthly $1.99 / 29.000 ₫, yearly $11.99 / 199.000 ₫ with 7-day trial) before the app adds a monthly button (SKY-039) |
| 2026-12-16 | SKY-039 | Claude Opus High (owner approved Claude coding instead of Antigravity: a cloud session cannot drive Antigravity, and the owner was away) | Plan `docs/superpowers/plans/2026-12-16-sky039-tonight-events.md`. New pure modules `SkyTonight.tonight(A, obs, ms)` and `SkyEvents.upcoming(A, obs, from, days, showers)` on the vendored Astronomy Engine, realm-safe (times cross as days since J2000). Free, offline. Chip "🌙 Đêm nay" first in the sky quick bar; drawer with tonight + 12 coming events; "Xem" sets sim time. Ruling: Moon phase names (new / quarter / full) only within ±6° of the exact phase (45° sectors called a 35%-lit Moon a half Moon). E2E uses the existing `__skyDebug.getSimMs` (no new `simTimeMs`). Next: SKY-040 notifications (Pro, Android rebuild) |
| 2026-12-16 | SKY-040 | Claude Opus High (owner asked Claude directly: “làm tất cả cho tao”) | Owner's screenshot of the solar level: edge-on orbits as lines across the screen, “Bạn ở đây” over a planet label, a black disc by Earth. Fixes: `SkySolarSystem.edgeOnFade(elevDeg)` dims orbit and dwarf-planet lines below 12° elevation (not in the deliberate edge-on view); `SkyLabelPlace.firstFree` registry: pin first, then planet labels (right/left/above/below), zones, dwarf planets, craft, AU rings last (hidden edge-on). The black disc was Earth's night side at 6 % ambient: now 16 %. New: `SkySolarSystem.axisInfo(id, ms)` (IAU pole from Astronomy Engine; precession axis = orbit normal r×v, ecliptic pole for Earth/Moon; retrograde bodies use the right-hand pole) checked against fact-sheet obliquities for 9 bodies. Precession periods only where measured (Earth IAU 2006, Mars InSight RISE, Moon Cassini laws). Selected body's axes 44 px, “⟂ Trục” shows all. SW `sky040-1` |
| 2026-12-16 | SKY-040b | Claude Opus High (owner: “làm đi”) | Zoomed on Earth, outer orbits, the AU grid and dwarf-planet orbits still swept past the lens as screen-wide streaks. Line fades are now per fragment (`SYS_FADE_GLSL` in the orbit shader, patched into the grid / heliopause / dwarf-planet materials via `onBeforeCompile`): `nearFade` (segments nearer than 0.2–0.7 × the focus distance fade out) × grazing fade (`edgeOnFade` of each sight line's angle to the reference plane; off in the edge-on view). SW `sky040-2` |
| 2026-12-16 | SKY-041 | Claude Opus High (owner: “làm đi”) | Plan `docs/superpowers/plans/2026-12-16-sky041-star-life.md`. `SkyStarLife` (pure): t_BGB/t_MS eqs. 4–7, t_He eq. 57 (low-mass b39 term with the paper's continuity factor), giant-branch ratio from Table 1, coefficients from the paper's appendix (fetched from arXiv astro-ph/0001295), KH pre-MS time, Cummings 2018 IFMR, type II-P peak M_V −16.7 ± 1. Rulings: below 0.5 M☉ no helium ignition (MS → He white dwarf); ZAMS = 0.7 × the mass–luminosity relation, geometric brightening to L_TMS (the Sun today reads ≈1.1 L☉); when a curated star's published stage disagrees with the SSE stage at its age, the 📍 sits mid-stage with a note. Detail sheet button `#det-btn-life` (stars with a profile only); `#life-modal`; cap `star_life_scenes` (Pro) gates playback. `regRefOf` now carries `absmag`. Next: SKY-042 first-run wow + preview-then-lock, SKY-043 star search |
| 2026-12-16 | SKY-043 | Claude Opus High (owner: “làm hết đi”) | `SkyStarSearch` (pure): parses HIP/HD/HR/Gliese queries and vi/en property questions; builds typed-array columns + number maps from `assets/catalog/stars-hyg.js` (generated by `tools/build_sky_catalog.py --index`, CC BY-SA header, credits updated); lists ranked by distance or magnitude; star types read from the HYG spectrum (MK class or d/sd/g/c prefix). Planet hosts: a curated list of 31 stars with confirmed planets, disputed ones (τ Cet, Fomalhaut, Aldebaran) left out — the NASA Exoplanet Archive host is not reachable from the build. `regSearch` puts HYG hits first; a star the registry already has is reused. The index is not in `CORE_ASSETS` (6 MB): the service worker caches it after first use. `objTitleWithId` hides internal `NM:`/`HYG:` prefixes. Gate: unit 216/216, E2E 13/13, build-site OK, mobile test + build OK. Next: SKY-042 |
| 2026-12-16 | SKY-042 | Claude Opus High (owner: “làm hết đi”) | `SkyFirstRun` (pure): `shouldShow`/`markSeen` (localStorage `skw_firstrun_v1`, a display flag only, grants nothing), `pickTarget` (brightest planet of `SkyTonight.tonight`), `message` vi/en, `previewPlan` (Pro: whole life + end scene; Explorer: same speed up to the start of the end, then locked). `#wow-card` shows 1.5 s after load on a first visit (not with a preset hash), placed by `guidePlace`; `guideCheckNow` waits while it is open and re-checks on close. Star life: Explorer ▶ now plays the preview instead of opening the paywall; at the cut a canvas veil + `#life-lock` card (Mở khóa Pro → `openPricingModal`). `tonightData()` factored out of `renderTonightUI`. E2E `openApp` marks the first run seen unless `{ firstRun: true }`. Ruling: other Pro features keep their direct paywall — their value is a live interaction, not a sequence with a natural cut. Gate: unit 221/221, E2E 14/14, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-044 | Claude Opus High (owner: “trong chế độ vũ trụ, khi chọn vào bất kì đâu thì thêm nút nhỏ du hành”) | `#sys-card-fly` (label “🚀 Du hành”) is shown whenever `uniFlyDest(item)` / `sysFlyDest(id)` returns a destination. A body the cockpit can fly to (`ckFlyableBody`: master catalogue, `CK_DEST_TYPES`, not `noFly`) → `armCockpitDestination(id, {silent})` + `launchCockpitTrip()`; otherwise a `coords` waypoint: RA/Dec/ly from the item's own RA/Dec, or from its map position minus the level's “you” pin (galactic → ICRS via `galToRaDec`), or for TNOs `SkyTno.helioEcl` minus Earth's `HelioVector` (ecliptic → equatorial, J2000). Debug hooks `uniOpen`, `flyDest`, `ckState`. Gate: unit 221/221, E2E 15/15, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-045 | Claude Opus High (owner: “tao nhấn vào trục trong chế độ vũ trụ mà không thấy”) | Cause: the SKY-040 axes were 1 px GL lines about 22 px long, under the labels in the whole-system view, and a focused planet sat at the canvas centre, under the open card. Fix: engine exports `aux.axes` (screen ends of each visible axis); the overlay strokes them (2–4.5 px). `f.viewShift` (fraction of the height, ≤ 0.35, eased) → `cam.setViewOffset`, computed from the tops of `#sys-card` / `#system-controls` every 200 ms; projections, labels and hit tests use the same camera so they stay aligned. E2E: axes test checks every planet's stroke in the overview and Earth above its card; the TNO tap test re-reads dot positions. Gate: unit 221/221, E2E 15/15, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-046 | Claude Opus High (owner screenshots: black band after closing, "khung dưới quá to trên PC", gap under the lab, axes lost on deep zoom, Primordial shows nothing, "thêm nút chuyển động") | Causes: the sheet tab called `grab.focus()` while the sheet was still below the stage edge, so Chrome scrolled the `overflow:hidden` stage ~240 px; zooming into the Earth switches to the `earth` level, whose own Earth model had no axes and whose overlay returned before the axis strokes; the Primordial preset sent everyone to the Sgr A* lens. Fixes as in PROGRESS row 44; the Earth–Moon axis is projected through `U.levels.earth.earth.eOrient`. Ruling: the PC side-panel layout applies only to `.phone-shell.is-fullscreen` at ≥ 760 px (the framed phone layout is unchanged). E2E "SKY-046" covers stage scroll, the motion button, dock gap and PC width, the axis through the Earth–Moon Earth, and the primordial note |
| 2026-12-16 | SKY-047 | Claude Opus High (owner: “thêm mục thông báo, có tin tức mới nhất là phải gửi vào đây”) | In-app feed, free and serverless: edit `assets/news.json` and deploy (see `docs/NEWS.md`). Ruling: no OS push notifications yet — Web Push / FCM need the Worker deployed plus VAPID/FCM keys (owner items); the feed is the inbox they would point to. `_headers` gives `/assets/news.json` CORS `*` so the Android app can read the live copy. The typography cap for `text-[11px]` rises 72 → 73 for the sixth nav label. Gate: unit 225/225, E2E 17/17, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-048 | Claude Opus High (owner: “app cho phép bật thông báo thì nó mới hiện như các app bình thường, không thì nó nằm trong app”) | Opt-in only: the permission prompt appears when the user taps Bật. Location never leaves the phone (reminders are planned on the device). Rulings: reminders use inexact alarms (`isExactNotification:false`) and the plugin's `SCHEDULE_EXACT_ALARM` is removed via `tools:node="remove"` — Play restricts it to alarm/calendar apps and the plugin would otherwise open the exact-alarm settings screen; cost: a reminder can be a few minutes late. Posts reach a closed app only after server push (Worker + FCM), still owner-gated. Known cosmetic gap: no monochrome status-bar icon yet (`ic_stat_*` drawable), so Android shows the app icon there. Owner step: rebuild Android (`cd mobile && npm run sync`, then build in Android Studio). Gate: unit 228/228, E2E 18/18, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-049 | Claude Opus High (owner: “không cần thiết báo kiểu như vậy, kiểu nó như 1 thông báo thôi trong app thôi”) | Rolled back the system-notification half of SKY-048 (Android plugin, manifest, permission prompt, sky reminders, SW notificationclick); notifications are in-app only: the bell count, the banner and the 🔔 tab. No Android rebuild is needed for SKY-048/049 |
| 2026-12-16 | SKY-050 | Claude Opus High (owner: “phần chuyển động, cho phép người dùng nhập thông số vào”) | ✏️ Tự nhập box in the Motion panel: own date, jump ±N units, own speed (`app/time-jump.js`). SW cache `skywardx-v3.6-sky050-1`. Also de-flaked the SKY-048 E2E (wait for the localStorage commit before reload). |
| 2026-12-16 | SKY-051 | Claude Opus High (owner: “chạy thử trên đt, thấy máy nóng ran”) | Frame cap 60/30/20 by interaction, WebGL buffer/MSAA/GPU-preference changes, lab HUD 30 fps. SW cache `skywardx-v3.6-sky051-1`. Needs a check on a real phone. |
| 2026-12-16 | SKY-052 | Claude Opus High (owner: “tử vi nên kết hợp chiêm tinh, … tìm sao đang chiếu mệnh họ ở đâu, dự kiến đi đâu”) | ⭐ Sao của tôi in Vía (Cửu Diệu + ruling planet as real sky places, year-ahead path, Pro `my_star_forecast`). SW cache `skywardx-v3.6-sky052-1`. |
| 2026-12-16 | SKY-053 | Claude Opus High (owner: “build 1 cái mini chat … mọi tính năng app của tao thì đều trả lời dc, tính năng nào lạ thì bảo hiện chưa có và trong quá trình phát triển”) | 💬 Hỏi đáp: offline rule-based help chat (`app/ui/help-chat.js`), header button, action buttons into the app, not-yet answers. SW cache `skywardx-v3.6-sky053-1`. |
| 2026-12-16 | SKY-054 | Claude Opus High (owner: “nếu người đó quên … báo là bạn đã miss lần này … coi lại khoảnh khắc đó”; “khi tao chọn thì bổ sung thêm nút du hành”) | Missed sky events kept 30 days with ⏪ replay at the best moment + next date; 🚀 Du hành at the top of the object card. SW cache `skywardx-v3.6-sky054-1`. |
| 2026-12-16 | SKY-055 | Claude Opus High (owner: “bổ nút zoom fit, drag cho pc lẫn điện thoại cho mượt”) | ⤢ fit button; drag no longer runs ahead of the finger; fling from the last 90 ms of the pointer; frame-time-scaled inertia/easing; proportional, gliding wheel zoom. SW cache `skywardx-v3.6-sky055-1`. |
| 2026-12-16 | SKY-056 | Claude Opus High (owner: “dù đã full nhãn, khi zoom gần, tao đéo biết 2 trục này là gì … vệ tinh sao mộc, thổ…”) | Axis names at the Earth–Moon level; axes in Earth's audio story and the Universe-map voice guide; major moons of Mars–Pluto (Galilean exact, others real orbit + illustrative phase). SW cache `skywardx-v3.6-sky056-1`. |
| 2026-12-17 | SKY-057 | Claude Opus High (owner: “nếu tao quay trái đất tới ngàn năm sau thì các trục thay đổi không … làm đi”) | Vondrák 2011 long-term precession (ERFA port); Earth tilt = obliquity of date; Earth card year slider ±26,000 yr for the axes with pole star; chip to return. SW cache `skywardx-v3.6-sky057-1`. |
| 2026-12-17 | SKY-058 | Claude Opus High (owner: “làm đi”, fix the flaky SKY-048 test) | Root cause: file:// localStorage dropped across navigation in headless Chromium (not an app bug). SKY-048 E2E now runs over a local http server; 10/10 alone, 26/26 full. No app change. |
| 2026-12-17 | SKY-059 | Claude Opus High (owner: “làm đi”, items 2–5 of the 10-persona review) | Calm first launch (no banner/unread on a fresh install); “📱 Giơ điện thoại lên trời” on the welcome card; eastern-mode pill renamed “Tử Vi”; full-screen remembered red light (🔴 header + Lớp); Hướng/Cao/Trực tiếp HUD, no engine jargon in the header, sans card font. SW cache `skywardx-v3.6-sky059-1`. Phone heat (item 1) and billing/Play (item 6) remain owner items. |
| 2026-12-17 | SKY-060 | Claude Opus High (owner screenshot) | Axes in the whole-system view: short ticks for the other bodies, labels avoid the buttons, legend fallback, moons only around the focused planet. Unit 265/265, E2E 27/27. |
| 2026-12-17 | SKY-061 | Claude Opus High (owner: “từ thời Big Bang tới giờ”) | 💥 Big Bang: history of the universe from 10⁻⁴³ s to 10¹⁴ yr, Planck 2018 ΛCDM, 30 sourced epochs, Sun's fate inset. Free (not Pro-gated; owner may decide). Unit 270/270, E2E 28/28. |
| 2026-12-17 | SKY-062 | Claude Opus High (owner: “chọn hành tinh và tua đến thời kì bắt đầu or kết thúc”) | ⏳ Deep time in the 3D Solar System: per-body ⏪ formation / ⏩ end, scrub bar 0 → 20 Gyr, red giant swallows Mercury/Venus/Earth, orbits ∝ 1/M, white dwarf. SKY-061 modal kept (owner may remove). Free. Unit 275/275, E2E 29/29. |
| 2026-12-17 | SKY-063 | Claude Opus High (owner screenshots + “thay chữ vật lí bằng thiên văn, để nó trước Tử vi”) | Story footer removed; Du hành suggestions → Moon, Mars; mode pill Thiên Văn first. Unit 275/275, E2E 29/29. |
| 2026-12-18 | SKY-064 | Claude Opus High (owner: “Tử vi cũng ngắm sao… một bàn tay… như đồ chơi”, Telegram nav reference) | One-hand bottom pill nav (Bầu Trời · Tử Vi · Thông Báo · Tôi), no mode bar; Tử Vi sub-tabs; Chiếu trần in Lớp. Next: SKY-065 timeline for every object, SKY-066 hóa thân. Unit 275/275, E2E 29/29. |
| 2026-12-18 | SKY-065 | Claude Opus High (owner: tua mọi vật thể — Ngân Hà, thiên hà, vũ trụ cũng chuyển động) | Timeline for every map object with sources; the universe expands and the Milky Way turns on the map; stars without measured ages get no invented birth. Next: SKY-066 hóa thân. Unit 280/280, E2E 30/30. |
| 2026-12-18 | SKY-066 | Claude Opus High (owner: hóa thân thành hành tinh, kính thiên văn…) | 🎭 Hóa thân: first-person camera on the 3D Solar map as a planet, JWST, Hubble, Voyager 1 or a ray of light, with a foldable HUD of sourced numbers. Map is log-scale (stated in the HUD); Voyager position approximate. Pro gating not decided. | Done; gates green |
| 2026-12-18 | SKY-067 | Claude Opus High (owner: ưu tiên hiệu năng máy thật) | 2K-first Milky Way with idle 4K upgrade gated by `SkyDeviceTier.wants4kSky`; −1.76 MB first load, −24 MB GPU on phones, longest task −≈25 % (4× CPU throttle). Lazy-loading KaTeX/Tử Vi measured as no gain, skipped. Real-phone FPS/heat still unmeasured. | Done; gates green |
| 2026-12-18 | SKY-068 | Claude Opus High (owner: SKY-068) | Honest first-run place (preset → “Tạm tính cho …” + 📍 button), 3-chip quick bar with ✨ Khám phá panel. Not done: top toolbar density (5 mode buttons, HUD pills) — candidate for a later ticket. | Done; gates green |
| 2026-12-18 | SKY-069 | Claude Opus High (owner: dọn thanh trên) | Phone-only chrome trim: no Full, no +/−, 🗣 in Lớp. Kept: 5 view modes, status pill (also the date/route handle in Vũ trụ/Du hành), 📍, ⚛ Vật lý, Giờ, Lớp, 👁. Not done: merging view modes into one switcher — bigger UX change, needs owner call. | Done; gates green |
| 2026-12-18 | SKY-070 | Claude Opus High (owner: gộp chế độ xem) | One view switcher with described menu; one extra tap to change view, in exchange for a clear top-left. `fitModeBar` still runs on the (hidden) group and is now a no-op in practice. | Done; gates green |
| 2026-12-18 | SKY-071 | Claude Opus High (owner decision, via question) | Free/Pro split applied to SKY-050–070 features: `deep_future`, `embody_pro`. Client-side UI gates only (no paid assets involved, so no Worker change). Prices unchanged; Tử Vi free. Billing still not live (owner). | Done; gates green |
| 2026-12-18 | SKY-072 | Claude Opus High (owner request) | Header trimmed: no star-count pill, no 🔴 (red light still in Lớp). `updateCatalogPill` now writes to a missing element (setTxt is null-safe); debug `skyStats()` still reports counts. | Done; gates green |
| 2026-12-18 | SKY-073 | Claude Opus High (owner complaint) | Nhập vai: one-line bottom card, details on tap; rename. The picker (“🎭 Nhập vai…”) is still a text list at the top — a menu, closes on pick. | Done; gates green |
| 2026-12-18 | SKY-074 | Claude Opus High (owner request) | Nhập vai picker → one row of icons at the bottom; guide hint gated while picking/playing. | Done; gates green (unit 286, E2E 35/35) |
| 2026-12-18 | SKY-075 | Claude Opus High (owner bug report) | News post about the map opened the globe; new `map` news action opens the universe map. | Done; gates green (unit 286, E2E 36/36) |
| 2026-12-18 | SKY-076 | Claude Opus High (owner request) | Swipe-to-dismiss (Đêm nay, news banner, guide hint); Nhập vai free look + pull back + fly-in (`f.focusAt` in sky-webgl). | Done; gates green (unit 286, E2E 37/37) |
| 2026-12-18 | SKY-077 | Claude Opus High (owner request) | Open tab lit from first paint; selected-tab colour picker in Settings (whitelisted, local). | Done; gates green (unit 286, E2E 38/38) |
| 2026-12-19 | SKY-078 | Claude Opus High (owner request) | 📸 clean sky photo + caption, share sheet / save; place off by default unless a listed city. Android WebView: save only until a native share plugin. | Done; gates green (unit 289, E2E 39/39) |
| 2026-12-19 | SKY-079 | Claude Opus High (owner request) | Default sky view = Vòm Trời; events replay on the dome; fallbacks to dome. Camera AR moves to SKY-080. | Done; gates green (unit 289; E2E 38 in the full run + the 2 updated tests) |
| 2026-12-19 | SKY-080 | Claude Opus High (owner request) | 📷 Camera AR: live back camera under Vòm Trời, FOV matched to the lens, hand alignment (drag/pinch/🎯) stored locally, 📸 includes the camera, auto-stop on leave. Star-bearing navigation is SKY-081. | Done; gates green (unit 291; E2E 40 in the full run + SKY-068 updated and rerun with SKY-080); real-phone check pending |
| 2026-12-19 | SKY-081 | Claude Opus High (owner request) | 🧭 Đi theo sao: lock a bearing; the app picks a bright star near it, rings it, says which side to walk (degrees + fists), hands over as the sky turns, warns in daylight, safety note once. | Done; gates green (unit 296; E2E 41 in the full run + SKY-077 flake fixed and rerun); real-phone/field check pending |
| 2026-12-19 | SKY-082 | Claude Opus High (owner request) | 🧭 Đi theo on any object's card; live off-course line from the compass (+ one buzz) and an edge arrow; Lớp → Thực tế (Cam sau / Cam trước / Đi theo sao); front camera AR (sky behind the phone, own alignment, 🔄 switch); open tab painted before onload. | Done; gates green (unit 298; E2E 43/43); real-phone check pending |
| 2026-12-19 | SKY-083 | Claude Opus High (owner request) | Panels over the sky had no background (missing prebuilt Tailwind utilities) — defined + audit test; outlined full-strength sky labels; camera says why it failed (blocked/busy/missing) and retries lighter requests. | Done; gates green (unit 300; E2E 45/45) |
| 2026-12-19 | SKY-084 | Claude Opus High (owner request) | 📷 Camera chip on the Sky's first row; Camera AR opens full screen (app chrome hidden, browser fullscreen on phones, ✕ returns); a Tin mới post announces and opens it; SKY-077 flake fixed (transition-independent check). | Done; gates green (unit 300; E2E 46/46) |
| 2026-12-22 | SKY-085…093 | Claude Opus (owner approved the UX plan, asked Claude to code and push; Play Console filing left out) | Back button closes layers first (web guard + Android `MainActivity`), wake lock during AR / Đi theo sao, first-visit language from the device, self-hosted fonts, star icons + manifest, on-device error log attached to bug reports (and the Android feedback page now posts to the site), Cài Đặt “Dễ dùng hơn” (text size, reduce motion, backup), offline pill, permission notes, Tử Vi entry on the welcome card, GitHub Actions CI. Unit 307/307, build-site OK. Not run: E2E (no Chromium in the sandbox), mobile `npm ci`/Gradle (no Android SDK) — Java back handler and Android behaviour need a device check. Open: price table (web vs Play), Android 15 edge-to-edge insets, native share (needs `@capacitor/share`), `ACCESS_FINE_LOCATION` kept (Capacitor may request it with COARSE) |
| 2026-12-22 | SKY-095…100 | Claude Opus (owner screenshot: axes cannot be hidden, scene looks like a toy, empty PC screen, add bodies/belts, galactic spiral) | Axes tri-state; deep zoom into globes; `assets/sky-bodies.js` realistic shaders (also Earth–Moon view); `app/astronomy/small-bodies.js` moving belts/Trojans/Hildas/Kuiper on the GPU; PC right-hand column + sideways view shift; 🌀 Thiên hà rail button. SW cache `skywardx-v3.6-sky095-1`. Unit + build green locally; E2E (new test with screenshots to `$SKY_SHOTS`, uploaded by CI) not run here (no Chromium). Not done: real post-processing bloom (cost on phones), Ceres/Vesta as selectable bodies, phone FPS measurement. |
| 2026-12-22 | SKY-101…106 | Claude Sonnet 5.6 (owner-approved plan “SkywardX: plan nâng cảnh vũ trụ cho thật hơn”, batch 1) | Lighting, lit-side camera + zoom floor, axis button + occlusion, PC layout, visible helix, globe first view. Merge with PR #97 only after the owner sees phone and PC screenshots. Not measured: frame rate on a real phone. Android not rebuilt. |
| 2026-12-22 | SKY-108 + axes + faint rings | Claude Sonnet 5.6 (owner: moons around planets, ring systems, readable axes) | Branch `claude/project-thread-yqwhly`, stacked on PR #97. Not done: SKY-107/109/110 (need ssd-api.jpl.nasa.gov, sbn.psi.edu or similar allowed), no frame-rate measurement on a phone, Android not rebuilt. |
| 2026-12-22 | SKY-110 + SKY-109 | Claude Sonnet 5.6 (owner: real asteroid data and shapes) | PR #98. `tools/build-small-bodies.mjs` (JPL SBDB) and `tools/build_shapes.py` (NASA GLB models) rebuild the data; lazy-loaded, not precached. Open: comet shape, phone FPS, Android build. Not merged. |
| 2026-12-22 | SKY-111 | Claude Opus 5.6 (owner: the app name must not change) | The header always reads “Bản Đồ Sao & Tử Vi” / “Star Map & Astrology”, in every mode; brand block centred by a 1fr auto 1fr grid; empty Founder perks box hidden for Explorer. Same fixes exist on PR #95, which conflicts with main and is not merged. | Done; unit green except 3 path tests that already fail on Windows on main; checked in Chromium at 360, 412 and 1920 px |
| 2026-12-22 | SKY-114 | Claude Opus 5.6 (owner: telescope names gone, taps ignored) | Spacecraft on the universe map and around the Earth had `vis:false` since SKY-103 (#97): the depth line reused the shared temp vector before `vis` was read, so names were not drawn and taps missed. Fixed in `craftLayerProject`; e2e `SKY-114` covers names and tap. | Done; unit green except the same 3 that fail on Windows on main; new e2e passes and fails without the fix Follow-up: seen from afar the craft crowd around the Earth, so the nearest object to the finger now wins (`sysTapAt`), and a tap on the Earth or Ceres is theirs |
| 2026-12-22 | SKY-113 | Claude Opus 5.6 (owner chose logo B and the name) | The brand is written “SkywardX” everywhere people see it (tab, header, manifest, phone app, Pro texts); storage keys and `SKYWARD_*` settings keep their names. New logo: a bright star as the top of a dollar-green pyramid (`assets/icons/*.png`, Android vector, header mark). The iOS icon lives with PR #95 and is not changed here. | Done; unit green except the same 3 Windows failures; checked at 360 and 1280 px |
| 2026-12-22 | SKY-112 | Claude Sonnet 5.6 (owner: the map looks bad and confusing on a PC; plan by Opus) | Branch `feat/sky-112-pc-layout`, not pushed. PC = `#sky-stage.sk-wide`. T3 uses a smoothed 512×256 copy of the sky photo for the map only (the plan said mip bias; the photo is magnified there, so a bias would not smooth it). Open: Opus review (T7), phone FPS, Android build. |
| 2026-12-23 | SKY-115 | Claude Opus 5.6 (owner: many audios have no Vietnamese; more audio in both languages) | Every story sentence that does not change by the day is a recorded clip in Vietnamese and English (3,062 mp3, 85 MB, `assets/audio/stories/`, Piper voices, see CREDITS.md), plus 12 new topics. After editing any story text run `node tools/gen-story-audio.mjs` (options in the file): a changed sentence has a new clip name and falls back to the device voice until recorded. Clips are not precached and not packed in the phone app: it streams them from the site. Live sentences (today's distance) are skipped when the device has no voice. | Unit suite: only the known Windows failures; all 34 topics played to the end in Vietnamese and in English in Chromium with no device voice. Open: listen on a real phone, mobile build. |
| 2026-12-23 | SKY-116 | Claude Opus 5.6 (owner: tapping “You are here” does not travel) | The card of the pin offers “🚀 Bay về Trái Đất”; a second tap on the pin flies too (`sysDiveHome`): one map level after another down to the globe, stopped by any touch, a direct jump with reduced motion | New e2e `SKY-116` |
