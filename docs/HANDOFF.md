# SkywardX â€” Session Handoff (`docs/HANDOFF.md`)

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-273-rim-lock` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `3b6b36f`). NhÃ¡nh táº¡o tá»« `origin/feat/sky-267-one-space` (`a773179`) vÃ  Ä‘Ã£ gá»™p `origin/feat/sky-271-search-orb` (`fe3af06`, gá»“m sáºµn `SKY-270`, merge commit `25c3b92`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-273-rim-lock`.

### `SKY-273` â€” VÃ²ng vÃ  nhÃ£n thÃ´ng sá»‘ bÃ¡m sÃ¡t viá»n thiÃªn thá»ƒ á»Ÿ má»i má»©c zoom
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/rim-layout.js` (má»›i, hÃ m thuáº§n khÃ´ng Ä‘á»¥ng DOM), `tests/sky-273-rim-layout.test.mjs` (má»›i), `assets/radar-hud.js`, `assets/radar-hud.css`, `assets/sky-webgl.js`, `index.html` (+1 dÃ²ng náº¡p script), `sw.js` (+1 dÃ²ng cache), `docs/verification/sky-273/`.
- **Thuáº­t toÃ¡n & kiáº¿n trÃºc:**
  - `assets/rim-layout.js`: chiáº¿u tiáº¿p tuyáº¿n ellipsoid tháº­t (`silhouetteUnitPoints` / `projectRim` 64â€“96 Ä‘iá»ƒm), bá» hoÃ n toÃ n giá»›i háº¡n `maxRingR` vÃ  nhÃ¡nh `if (zoomedIn)` gÃ¢y nháº£y cá»¥c bá»™, bá»‘ cá»¥c liÃªn tá»¥c khÃ´ng gÃ£y Ä‘oáº¡n `layoutSide`/`layoutPortrait`/`layoutAll`, ngÆ°á»¡ng trá»… `updateRimVis` (`18/14 px`, `fadeD0=1.18`, `fadeD1=1.62`), Ä‘á»“ng nháº¥t thá»© tá»± trÃ¡i/pháº£i giá»¯a mÃ n dá»c `390Ã—844` vÃ  mÃ n ngang `844Ã—390`.
  - `assets/sky-webgl.js`: thá»‘ng nháº¥t bÃ¡n kÃ­nh thÃ¢n tháº­t (`1.0` cho hÃ nh tinh/Máº·t Trá»i/sao, bá» `padMul=1.32` vÃ  `ringMul=2.42` lá»‡ch nhau giá»¯a Bá» máº·t/Du hÃ nh), tÃ¡ch riÃªng `ringOuterR` cho Sao Thá»• Ä‘á»ƒ nhÃ£n giá»¯a trÃ¡nh vÃ nh, `Sgr A*` Ã´m Ä‘Ãºng vÃ²ng photon (`1.08`), `M42/M16/M31` dÃ¹ng tá»‰ lá»‡ mÃ¢y nhÃ¬n tháº¥y (`0.78/0.85/0.92`).
  - `assets/radar-hud.js` & `.css`: Ä‘á»“ng bá»™ `SkyRadarHud.syncNow()` ngay sau `renderer.render()` cá»§a cáº£ 3 cháº¿ Ä‘á»™ (bá» vÃ²ng `requestAnimationFrame` riÃªng), pool sáºµn pháº§n tá»­ SVG/DOM (khÃ´ng dá»±ng láº¡i `innerHTML`), `ResizeObserver` cache vÃ¹ng an toÃ n, `transform: translate3d` khÃ´ng CSS transition vá»‹ trÃ­, nhÃ£n tá»‘i giáº£n (tÃªn / káº» máº£nh / sá»‘ `tabular-nums`, `.rh-over-bright` má» tá»‘i tinh táº¿ trÃªn mÃ¢y sÃ¡ng / vá»‡t Doppler `Sgr A*`), thÆ°á»›c Ä‘Æ°á»ng kÃ­nh `.rh-scale-bar` (sá»­a lá»—i `.rh-scale-bar[hidden] { display: none; }` khiáº¿n thÆ°á»›c `M31` káº¹t dÆ°á»›i `Sgr A*`), bá» cÃ¢u láº·p `"1.00 AU (from Sun)"` â†’ `"1.00 AU"`.
- **Sá»‘ liá»‡u kiá»ƒm chá»©ng trÃªn GPU tháº­t (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - 30 khung zoom lÄƒn chuá»™t liÃªn tá»¥c trÃªn Sao Kim: `rMin: 169.6`, `rMax: 1321.2`, **`maxAnchorErrPx: 0.057 px`** (< `1 px`), **`totalOverlaps: 0`**, `avgHudMs: 1.44 ms`, `VENUS_CLOSE: hidden: true` (háº¿t sáº¡ch chá»¯ bÃ³ng má»), `ERRORS: 0`.
  - ÄÃ£ kiá»ƒm tra Ä‘á»§ 9 thiÃªn thá»ƒ (`Venus`, `Earth`, `Moon`, `Saturn`, `Sun`, `M42`, `M16`, `M31`, `SgrA`) á»Ÿ `1366Ã—768` + Sao Kim á»Ÿ `1920Ã—1080`, `390Ã—844`, `844Ã—390`.
  - **Verification Gate Ä‘áº§y Ä‘á»§:** `tests/sky-273-rim-layout.test.mjs`: **`3/3` qua**; `node --test tests/*.test.mjs`: **`1.135/1.135` qua**; `worker/test/account.test.mjs`: **`24/24` qua**; `mobile`: **`10/10` qua** + `npm run build` exit **`0`**; `lint_stories.js` / `check_location_data.js`: **`OK`**.
- **Lá»‹ch sá»­ pháº£n biá»‡n Ä‘á»™c láº­p (blind fresh-eyes, thang 10, chuáº©n `>= 8.0`):**
  - Pass #1: **`5.90/10`** (FAIL) â†’ Pass #2: **`7.53/10`** (FAIL, `+1.63`) â†’ **Pass #3: `8.07/10` (PASS, `+0.54` vs #2, `+2.17` vs #1)**.
    - Rim Hug Accuracy: `8.8` Â· Minimalism & Craft: `8.3` Â· Multi-Body Consistency: `8.1` Â· Continuous Zoom Smoothness: `7.9` Â· Collision/Safe-Area: `7.7` Â· Legibility & Contrast: `7.6`.
- **Chá»— cÃ²n yáº¿u nhá» & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c:**
  - TrÃªn **Máº·t Trá»i**, quáº§ng sÃ¡ng ngoÃ i vÃ²ng chÆ°a tá»± báº­t scrim nháº¹ cho chá»¯ `Radius` / `Distance` á»Ÿ mÃ©p sÃ¡ng gáº¯t; trÃªn `Sgr A*` tháº» `Distance` dÃ¹ng ná»n má» tá»‘i Ä‘á»©ng riÃªng hÆ¡i ná»•i báº­t so vá»›i `Mass`/`Event horizon`.
  - ChÆ°a thá»­ trá»±c tiáº¿p trÃªn **Ä‘iá»‡n thoáº¡i tháº­t** (cá»­ chá»‰ chá»¥m 2 ngÃ³n váº­t lÃ½, notch/safe-area). ChÆ°a chá»¥p Ä‘Æ°á»£c khung `system3d` Sao Thá»• khi phÃ³ng Ä‘á»§ to (`>= 14 px`). KhÃ´ng cÃ³ áº£nh máº«u Ä‘Ã­nh kÃ¨m trong yÃªu cáº§u ban Ä‘áº§u.
  - Hai lá»—i cáº¯t chá»¯ nhá» cÃ³ sáºµn ngoÃ i pháº¡m vi SKY-273: `AL...` trÃªn thanh toáº¡ Ä‘á»™ dá»c `390Ã—844` vÃ  `Sagittarius A* (Milky...` trÃªn dock dÆ°á»›i.

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-267-one-space` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `3b6b36f`). NhÃ¡nh nÃ y táº¡o tá»« `origin/main` (`3b6b36f`) vÃ  Ä‘Ã£ gá»™p sáº¡ch `origin/feat/sky-266-calm-card` (`0c1a496`, chá»©a sáºµn `feat/sky-265-close-fix` `432e19f`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-267-one-space`.

### `SKY-267` â€” Du hÃ nh (`cockpit3d`), Bá» máº·t (`orbit3d`), VÅ© trá»¥ (`system3d`) lÃ  má»™t thá»ƒ thá»‘ng nháº¥t
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/one-space.js`, `assets/one-space.css`, `assets/radar-hud.js`, `assets/radar-hud.css`, `assets/sky-webgl.js`, `index.html`, `sw.js`, `tests/sky-267-one-space.test.mjs`, `docs/verification/sky-267/`.
- **VIá»†C 1 â€” Bá» thá»© thá»«a:**
  - XÃ³a hoÃ n toÃ n `.rh-top-bar` (`#rh-btn-info`, `#rh-btn-eye`), `toggleZen`, `rh-zen`, `rh-zen-active`, vÃ  thao tÃ¡c cháº¡m ná»n trá»‘ng Ä‘á»ƒ áº©n á»Ÿ `index.html`.
  - Chá»‰ cÃ²n **Má»˜T** nÃºt áº©n/hiá»‡n giao diá»‡n: **`#btn-immersive`** trÃªn thanh pháº£i (áº©n sáº¡ch cáº£ `#radar-hud`, vÃ²ng chia váº¡ch, callout vÃ  `#rh-explain`; Ä‘Ã£ kiá»ƒm chá»©ng `IMMERSIVE_CHECK: {"immersive":true,"radarHidden":true}`).
  - Má»Ÿ há»“ sÆ¡ qua nÃºt **`Há»“ sÆ¡`** á»Ÿ thanh dÆ°á»›i cáº£ 3 cháº¿ Ä‘á»™ (`#orb-btn-info`, `#ck-btn-info`, `#sys-btn-profile`).
- **VIá»†C 2 â€” ThÃ´ng tin radar á»Ÿ má»i cháº¿ Ä‘á»™:**
  - `assets/sky-webgl.js` xuáº¥t 3 hÃ m chiáº¿u tháº­t tá»« camera/FOV/bÃ¡n kÃ­nh 3D: `getOrbitScreenBounds()`, `getCockpitScreenBounds(bodyId)`, `getSystemScreenBounds(bodyId)`.
  - `orbit3d`: hiá»‡n vÃ²ng + sá»‘. `cockpit3d` **Ä‘ang bay**: áº©n hoÃ n toÃ n vÃ²ng radar, chá»‰ giá»¯ telemetry (`9,55 AU Â· 45% â€¢ 1Ã—`). `cockpit3d` **Ä‘Ã£ tá»›i**: hiá»‡n vÃ²ng + sá»‘ **giá»‘ng há»‡t** `Bá» máº·t` (`Sun` 5/5, `Earth` 6/6, `Saturn` 6/6, `Moon` 6/6, `Betelgeuse` 5/5, `M16` 3/3, `SgrA` 3/3). `system3d`: hiá»‡n khi thiÃªn thá»ƒ Ä‘Æ°á»£c chá»n cÃ³ bÃ¡n kÃ­nh mÃ n hÃ¬nh `>= 18px`.
  - Callout nÃ© va cháº¡m Ä‘á»™ng khá»i `#sys-card`, `#sky-right-rail`, thanh trÃªn vÃ  thanh dÆ°á»›i; trÃªn mobile áº©n sá»‘ khi má»Ÿ `#detail-sheet`/`#sys-card`.
- **VIá»†C 3 â€” Ná»‘i ba cháº¿ Ä‘á»™ & Ä‘á»‹nh tuyáº¿n thÃ´ng minh:**
  - Mang theo váº­t thá»ƒ Ä‘ang chá»n khi Ä‘á»•i qua láº¡i giá»¯a `orbit3d`/`cockpit3d`/`system3d` (dÃ¹ng cá» `_osExplicitOrbitTarget` Ä‘á»ƒ `openPlanetOrbitMode(id)` khÃ´ng bá»‹ ghi Ä‘Ã¨ khi chuyá»ƒn Ä‘Ã­ch).
  - ÄÃ£ tá»›i nÆ¡i trong `Du hÃ nh`: zoom ra quÃ¡ `CK_MIN_ZOOM` tÃ¡i sá»­ dá»¥ng `SkyUnifiedZoom` chuyá»ƒn mÆ°á»£t sang `VÅ© trá»¥`; khi **Ä‘ang bay**, giá»¯ nguyÃªn `SKY-170` (zoom chá»‰ dá»i camera).
  - NÃºt `"Du hÃ nh"` tá»« `Bá» máº·t`/`VÅ© trá»¥` dÃ¹ng `SkyOneSpace.resolveTravelAction`: Ä‘ang Ä‘á»©ng Ä‘Ãºng váº­t thá»ƒ Ä‘Ã³ thÃ¬ khÃ´ng bay láº¡i tá»« TrÃ¡i Äáº¥t (bÃ¡o Ä‘Ã£ tá»›i vÃ  má»Ÿ chá»n Ä‘Ã­ch khÃ¡c); váº­t thá»ƒ khÃ¡c thÃ¬ bay tá»« nÆ¡i Ä‘ang Ä‘á»©ng.
  - Back Android (`backStep()`) quay láº¡i Ä‘Ãºng cháº¿ Ä‘á»™ 3D trÆ°á»›c Ä‘Ã³.
  - `LOOP5_HEAP_MB: [68.9, 68.9, 68.9, 68.9, 68.9]` (0,0 MB rÃ² rá»‰ sau 5 vÃ²ng láº·p liÃªn tá»¥c).
- **VIá»†C 4 â€” Äá»“ng bá»™ hÃ¬nh áº£nh & sáº¯c Ä‘á» Ä‘Ãªm:**
  - Máº·t Trá»i (`cockpit3d` == `orbit3d`): bá»• sung Ä‘áº§y Ä‘á»§ uniform `uOrbit`, `uSpotN`, `uGran`, `uSpots[8]`, `uSpotsLive`; **bá» 2 váº¿t Ä‘en giáº£ hÃ¬nh trÃ²n** khi khÃ´ng cÃ³ dá»¯ liá»‡u SWPC trá»±c tiáº¿p; thá»‘ng nháº¥t tÃ´ng vÃ ng há»• phÃ¡ch áº¥m.
  - `SgrA*`: thá»‘ng nháº¥t Ä‘á»™ nghiÃªng Ä‘Ä©a bá»“i tá»¥ `~16Â°` giá»¯a `cockpit3d` vÃ  `orbit3d` (háº¿t gÃ³c nhÃ¬n tháº³ng trÃªn xuá»‘ng kiá»ƒu Ä‘Ä©a nhá»±a).
  - Dáº£i NgÃ¢n HÃ : háº¡ Ä‘á»“ng bá»™ `SHARED_MW_SCALE = 0.36` á»Ÿ cáº£ `orbit3d` vÃ  `cockpit3d` khá»›p má»©c ná»n tá»‘i tÄ©nh cá»§a `system3d`.
  - Bá»• sung bÃ¡n kÃ­nh tháº­t `Betelgeuse: 531500000` (`764 Râ˜‰ â‰ˆ 3,55 AU`) vÃ o `ORBIT_RADII_KM` (sá»­a lá»—i `14k km` â†’ **`1138,22 tr km`**).
  - Cháº¿ Ä‘á»™ Ä‘Ãªm Ä‘á» `.night-vision`: bá»™ lá»c SVG `feColorMatrix` thuáº§n Ä‘á»™ chÃ³i Ä‘á» (`G = 0, B = 0`) dÆ°á»›i cáº£ `html.os-3d .night-vision` vÃ  `html.os-3d.night-vision` â€” loáº¡i bá» hoÃ n toÃ n Ã¡m vÃ ng/xanh/tÃ­m trÃªn Sao Thá»•.
- **VIá»†C 5 â€” Bá»™ nÃºt thá»‘ng nháº¥t:**
  - Ba nÃºt neo `[ðŸ‘][ðŸŒ™][â›¶]` hiá»ƒn thá»‹ Ä‘á»“ng nháº¥t (cáº£ Basic & Pro) á»Ÿ cÃ¹ng 1 hÃ ng, Ä‘Ãºng thá»© tá»± trÃªn desktop (`1366Ã—768`, `1905Ã—778`), mobile (`384Ã—677`) vÃ  mÃ n ngang ngáº¯n (`773Ã—337`), khÃ´ng trÃ n mÃ©p pháº£i (`railBtns: [35,35,35]`, `railRightOver: false`).
  - áº¨n `Soi 3D` (`#ck-btn-orbit`) khi `cockpit.phase === "arrived"`.
  - Thanh dÆ°á»›i luÃ´n cÃ³ tÃªn, khoáº£ng cÃ¡ch / `"ÄÃ£ tá»›i"`, vÃ  nÃºt `Há»“ sÆ¡` + `Ã—` (khÃ´ng bá»‹ cáº¯t trÃªn `M16`/`SgrA*`, bá» sáº¡ch `"â³ --"`).
- **Pháº£n biá»‡n Ä‘á»™c láº­p (2 lÆ°á»£t agent phá»¥ Má»šI trÃªn RTX 3050, `37/37` áº£nh):**
  - **LÆ°á»£t 1 (`e2062236`):** `before` TB `5,30/10` â†’ `after` TB `5,86/10` (`1366Ã—768`: `6,39/10`). Báº¯t Ä‘Æ°á»£c toast cÅ©, Ä‘Ãªm Ä‘á» Ã¡m vÃ ng/xanh, váº¿t Ä‘en giáº£ Máº·t Trá»i, `14k km` á»Ÿ `Betelgeuse`, `SgrA*` gÃ³c pháº³ng, `773Ã—337` bá»‹ che, `Saturn-orbit` cáº¯t mÃ©p vÃ nh Ä‘ai.
  - **LÆ°á»£t 2 (`0ed7069d`):** `after` TB **`7,10/10`** (`1905Ã—778`: `7,85`, desktop `1366Ã—768`: `7,32`; nhiá»u khung hÃ¬nh Ä‘áº¡t **`8,3â€“8,7/10`**: `1905x778-Sun` `8,7`, `SgrA-cockpit` `8,7`, `Sun-cockpit` `8,6`, `Moon-cockpit` `8,6`, `Earth-cockpit` `8,5`, `Moon-orbit` `8,5`, `Sun-system` `8,5`, `Saturn-immersive` `8,4`).
  - **Sau lÆ°á»£t 2 (Ä‘Ã£ vÃ¡ & má»Ÿ 6 áº£nh cuá»‘i kiá»ƒm tra báº±ng máº¯t):** (1) `Saturn-night` Ä‘á» thuáº§n 100%, (2) `Saturn-cockpit-flying` sáº¡ch háº³n toast cÅ©, (3) `[ðŸ‘][ðŸŒ™][â›¶]` tháº³ng 1 hÃ ng trÃªn desktop/ultrawide (`#sky-rail-scroll { order: 4 }`), (4) `M16-orbit` & `SgrA-orbit` hiá»‡n trá»n `Há»“ sÆ¡` + `Ã—`, (5) `Saturn-orbit` vÃ²ng radar thoÃ¡ng ngoÃ i mÃ©p vÃ nh Ä‘ai (`1.32Ã—`), (6) `773Ã—337-Saturn-orbit` thanh Ä‘Ã¡y thu gá»n khÃ´ng che hÃ nh tinh.
- **Verification Gate (`AGENTS.md` Â§7):**
  - `worker/test/account.test.mjs`: **24/24**
  - `mobile/subscription.test.mjs`: **10/10**
  - `tests/*.test.mjs`: **1.128/1.128** (gá»“m `tests/sky-267-one-space.test.mjs` má»›i vÃ  `tests/packs.test.mjs`)
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10**, exit `0`.
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o tháº³ng):**
  - ChÆ°a cháº¡y thÃªm Critic Pass #3 sau lÆ°á»£t vÃ¡ cuá»‘i cÃ¹ng (Ä‘Ã£ tá»± má»Ÿ 6 áº£nh má»›i nháº¥t xÃ¡c nháº­n háº¿t sáº¡ch lá»—i P0/P1 nÃªu trÃªn).
  - Trong `Saturn-system`, camera `system3d` váº«n Ä‘á»ƒ `Sao Thá»•` hÆ¡i sÃ¡t mÃ©p trÃ¡i ngÄƒn thÃ´ng tin `#sys-card` bÃªn pháº£i; nhÃ£n vá»‡ tinh nhá» (`Dione`/`Enceladus`/`Tethys`) Ä‘Ã´i khi cháº¡m nÃ©t leader line cá»§a vÃ²ng radar.
  - Tinh vÃ¢n `M16` á»Ÿ cháº¿ Ä‘á»™ `orbit`/`cockpit` cÃ²n hÆ¡i tá»‘i vÃ  tráº§m so vá»›i Ä‘á»™ sÃ¡ng hÃ nh tinh; má»™t vÃ i chuá»—i phá»¥ bÃªn trong `TP.HCM â†’ Earth/Sun/Saturn` cÃ²n giá»¯ tÃªn tiáº¿ng Anh.
  - Tá»‰ lá»‡ khung hÃ¬nh máº·c Ä‘á»‹nh giá»¯a `orbit3d` (~65%) vÃ  `cockpit3d` (~35%) chÆ°a Ã©p cÃ¹ng má»™t cá»¡ cá»‘ Ä‘á»‹nh cho má»i thiÃªn thá»ƒ.
  - ChÆ°a kiá»ƒm thá»­ trá»±c tiáº¿p trÃªn **Ä‘iá»‡n thoáº¡i tháº­t** (cá»­ chá»‰ chá»¥m 2 ngÃ³n qua Ä‘iá»ƒm ná»‘i, nÃºt Back pháº§n cá»©ng Android, vÃ¹ng an toÃ n notch, hiá»‡u nÄƒng WebView).

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-266-calm-card` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `3b6b36f`). NhÃ¡nh nÃ y táº¡o tá»« `origin/main` (`3b6b36f`) vÃ  Ä‘Ã£ gá»™p sáº¡ch `origin/feat/sky-265-close-fix` (`432e19f`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-266-calm-card`.

### `SKY-266` â€” Viáº¿t láº¡i tháº» há»“ sÆ¡ thiÃªn thá»ƒ cho thoÃ¡ng (`#detail-sheet`)
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/calm-card.css`, `assets/calm-card.js`, `assets/planet-weather.js`, `assets/radar-hud.js`, `index.html`, `sw.js`, `tests/sky-266-calm-card.test.mjs`, `docs/verification/sky-266/`.
- **Kiáº¿n trÃºc viáº¿t láº¡i hoÃ n toÃ n (KHÃ”NG bá»c `<details>` cÅ©):**
  - **Trang Ä‘áº§u** theo Ä‘Ãºng thá»© tá»± 1â€“6 (áº©n `#det-head-actions`, `#detail-body` vÃ  `.sk-body-legacy` khá»i hiá»ƒn thá»‹ nhÆ°ng giá»¯ nguyÃªn toÃ n bá»™ ID DOM cÅ© cho mÃ£/test Ä‘á»c):
    1. TÃªn Ä‘Æ¡n ngá»¯ thuáº§n VI/EN (bá» tiá»n tá»‘ `Sun â€”`, bá» ngoáº·c tiáº¿ng Anh/biá»‡t danh `Betelgeuse`, `Andromeda`, `Orion`, `Cá»™t SÃ¡ng Táº¡o`, `Ngá»c trai Ä‘áº¡i dÆ°Æ¡ng`, bá» `Há»‘ Ä‘en`/`ChÃ²m sao` thá»«a trong tiÃªu Ä‘á») + 1 dÃ²ng loáº¡i thiÃªn thá»ƒ Ä‘Ãºng báº£n cháº¥t (Máº·t Trá»i = `Sao lÃ¹n vÃ ng (G2V)`).
    2. HÃ ng nÃºt `Du hÃ nh`, `Nghe` (Ä‘á»•i tráº¡ng thÃ¡i `Dá»«ng`), vÃ  menu `â‹¯` (`Ká»ƒ chuyá»‡n`, `Äi theo hÆ°á»›ng nÃ y`, `Thá»­ vá»›i...`, `KhÃ³a trÃªn báº§u trá»i`, `Xem trÃªn báº£n Ä‘á»“`, `Soi 3D`, `CÃ´ng thá»©c & mÃ´ hÃ¬nh`).
    3. Má»™t cÃ¢u giá»›i thiá»‡u ngáº¯n (<= 20 tá»«).
    4. ÄÃºng **3 thÃ´ng sá»‘ quan trá»ng nháº¥t** cÃ³ so sÃ¡nh dá»… hiá»ƒu, khÃ´ng láº·p láº¡i á»Ÿ trang con, kiá»ƒu sá»‘ Viá»‡t (`5.772 K`, `1,35 keV`, `nÄƒm AS`, giá»¯ kÃ½ hiá»‡u `â˜‰`).
    5. Thanh vÃ²ng Ä‘á»i ngÃ´i sao (chá»‰ sao cÃ³ dá»¯ liá»‡u, bá» Ä‘áº¿m ngÆ°á»£c giÃ¢y â€” ghi `"cÃ²n khoáº£ng 5,4 tá»· nÄƒm"`), báº¥m má»Ÿ `"VÃ²ng Ä‘á»i ngÃ´i sao"`.
    6. Tá»‘i Ä‘a **4 dÃ²ng má»¥c `â€º`** (`Cáº¥u táº¡o & kÃ­ch thÆ°á»›c`, `Quá»¹ Ä‘áº¡o & há»‡ thá»‘ng`, `CÃ¡ch quan sÃ¡t`, `DÃ nh cho ngÆ°á»i thÃ­ch váº­t lÃ½`), áº©n má»¥c rá»—ng.
  - **Trang con trÆ°á»£t ná»™i bá»™** (`position: absolute; inset: 0;` khÃ´ng hÃ© chá»¯ trang kia): tá»‘i Ä‘a 6 dÃ²ng `tÃªnâ€“sá»‘` + Ä‘oáº¡n ngáº¯n; nÃºt `â€¹ Quay láº¡i`, `Esc` vÃ  nÃºt Back Android quay vá» trang Ä‘áº§u trÆ°á»›c rá»“i má»›i Ä‘Ã³ng tháº».
  - **TrÃ¬nh bÃ y thoÃ¡ng:** 1 kiá»ƒu chá»¯ (`Be Vietnam Pro`), 2 mÃ u chá»¯ (chÃ­nh/phá»¥) + 1 mÃ u nháº¥n (`#DFBC72` chá»‰ cho thá»© báº¥m Ä‘Æ°á»£c), khÃ´ng khung lá»“ng khung, khÃ´ng emoji trong ná»™i dung, khÃ´ng VIáº¾T HOA cáº£ dÃ²ng, khÃ´ng chá»¯ Ä‘Æ¡n cÃ¡ch cho cÃ¢u vÄƒn, vÃ¹ng cháº¡m >= 44px, há»— trá»£ `.night-vision` vÃ  `prefers-reduced-motion`.
  - **ÄÃ¡p á»©ng mÃ n hÃ¬nh:**
    - `1366Ã—768`: co chiá»u cao tháº» Ã´m sÃ¡t ná»™i dung (`475â€“545px`), `10/10` thiÃªn thá»ƒ `needsScrollY: false`, áº©n gÃ³c kÃ©o `.pd-resizer.pd-se::after` khi nghá»‰/má»Ÿ menu/trang con.
    - `384Ã—677`: áº©n thanh tÃ¬m kiáº¿m `#sky-search-bar-wrap` khi tháº» má»Ÿ (khÃ´ng Ä‘Ã¨ tay náº¯m kÃ©o), `10/10` thiÃªn thá»ƒ `needsScrollY: false`, `0` tiÃªu Ä‘á» cáº¯t cá»¥t.
    - `773Ã—337`: bá»‘ cá»¥c 2 cá»™t ngang, áº©n táº¡m thanh tÃ¬m kiáº¿m vÃ  bottom nav khi má»Ÿ tháº», `3/3` thiÃªn thá»ƒ `needsScrollY: false`, Ä‘á»§ 4 dÃ²ng má»¥c `â€º`, khÃ´ng cáº¯t Ä‘Ã¡y.
- **Danh sÃ¡ch lá»—i khoa há»c Ä‘Ã£ sá»­a kÃ¨m nguá»“n:**
  - **Máº·t Trá»i â€” thÃ nh pháº§n lÃµi vs bá» máº·t** (`index.html`): sá»­a `73% H / 25% He` (lÃ  bá» máº·t/quang cáº§u) â†’ lÃµi hiá»‡n táº¡i **`~34% hydro, ~64% heli`**. Nguá»“n: *Bahcall, Serenelli & Basu (2005), ApJ 621, L85 (Standard Solar Model BS05)*.
  - **Máº·t Trá»i â€” sá»‘ hÃ nh tinh & tÃ¡ch Kuiper / Oort** (`index.html`): `"TrÃ¡i Äáº¥t & 8 HÃ nh tinh"` â†’ **`"8 hÃ nh tinh"` / `"8 planets"`**; bá» nhÃ£n `"BÄƒng thiÃªn hÃ "`, tÃ¡ch thÃ nh **`VÃ nh Ä‘ai Kuiper` (`30â€“50 AU`, váº­t thá»ƒ bÄƒng)** vÃ  **`ÄÃ¡m mÃ¢y Oort` (`2.000â€“100.000 AU`, váº­t thá»ƒ bÄƒng)**. Nguá»“n: *IAU Resolution B5 (2006); NASA Solar System Fact Sheet*.
  - **MÆ°a nháº­t hoa** (`assets/planet-weather.js`): sá»­a `"hÃ ng chá»¥c triá»‡u Ä‘á»™"` â†’ plasma Ä‘Ã£ nguá»™i dáº§n (**vÃ i chá»¥c nghÃ¬n K**) rÆ¡i dá»c Ä‘Æ°á»ng sá»©c tá»« vá» bá» máº·t. Nguá»“n: *Antolin et al. (2015), ApJ 806, 81*.
  - **Loáº¡i thiÃªn thá»ƒ & quan sÃ¡t Máº·t Trá»i** (`index.html`, `assets/calm-card.js`): bá» nhÃ£n `"HÃ nh tinh"`, bá» `"ÄÃªm nay"`, Ä‘á»•i thÃ nh **`"Cao nháº¥t lÃºc HH:MM"`** kÃ¨m cáº£nh bÃ¡o khÃ´ng nhÃ¬n trá»±c tiáº¿p, chá»‰ dÃ¹ng kÃ­nh lá»c Máº·t Trá»i Ä‘áº¡t chuáº©n **ISO 12312-2**, á»‘ng nhÃ²m vÃ  kÃ­nh thiÃªn vÄƒn cáº§n bá»™ lá»c gáº¯n phÃ­a trÆ°á»›c á»‘ng kÃ­nh.
  - **So sÃ¡nh "giá»‘ng thá»i tiáº¿t %"** (`assets/planet-weather.js`): `getSimilarPlanets("Sun")` tráº£ `[]` (khÃ´ng so sÃ¡nh thá»i tiáº¿t giá»¯a sao vÃ  hÃ nh tinh).
  - **Äá»“ng nháº¥t nhiá»‡t Ä‘á»™ bá» máº·t Máº·t Trá»i** (`assets/radar-hud.js`, `assets/calm-card.js`): thá»‘ng nháº¥t **`5.772 K`** (`5,772 K` EN) theo *IAU 2015 Resolution B3* (bá» `5.778 K`).
  - **Äá»‰nh Gamow & ngá»¯ cáº£nh Chandrasekhar** (`assets/calm-card.js`): ghi **`~5,9 keV (nhiá»‡t lÃµi 1,35 keV)`** kÃ¨m giáº£i thÃ­ch Máº·t Trá»i (`1,00 Mâ˜‰`) nháº¹ hÆ¡n giá»›i háº¡n Chandrasekhar (`1,44 Mâ˜‰`) nÃªn káº¿t thÃºc lÃ  sao lÃ¹n tráº¯ng.
  - **RÃ  soÃ¡t thiÃªn thá»ƒ khÃ¡c:** `Venus` `96,5% COâ‚‚`, phÃ¢n biá»‡t `Tá»± quay` (243 ngÃ y theo sao vs ngÃ y Máº·t Trá»i 117 ngÃ y); `Earth` `Tá»± quay 23 giá» 56 phÃºt`, `1 g`; `Jupiter`/`Saturn` tÃ¡ch lÃµi Ä‘Ã¡-bÄƒng khuáº¿ch tÃ¡n khá»i khÃ­ quyá»ƒn H/He (*NASA Juno/Cassini*); `Betelgeuse` `~764Ã— Máº·t Trá»i â‰ˆ 3,55 AU` (**`~3,55 AU, qua vÃ nh Ä‘ai Ä‘Ã¡`**, khÃ´ng ghi `"nuá»‘t tá»›i quá»¹ Ä‘áº¡o Sao Há»a"` â€” *Joyce et al. 2020, ApJ 902, 63*); `SgrA*` `"khÃ´ng gÃ¬ thoÃ¡t Ä‘Æ°á»£c"`; `M16` sao tráº» hÃ¬nh thÃ nh trÃªn toÃ n tinh vÃ¢n, ná»•i tiáº¿ng vá»›i Cá»™t SÃ¡ng Táº¡o; `M31` ghi rÃµ thiÃªn hÃ  xoáº¯n á»‘c lá»›n gáº§n NgÃ¢n HÃ  nháº¥t.
- **Ná»™i dung cÅ© Ä‘Æ°á»£c bá»/áº©n khá»i trang Ä‘áº§u (váº«n cÃ²n ID áº©n trong DOM hoáº·c chuyá»ƒn vÃ o trang con):**
  - áº¨n `#det-sound-card` (giá»¯ `#det-sound-method` cho test), `#det-head-actions` (thay báº±ng hÃ ng `Du hÃ nh`/`Nghe`/`â‹¯`), khá»‘i `<details>` lá»“ng nhiá»u khung cá»§a `radar-hud.js` (bá» qua khi cÃ³ `SkyCalmCard`).
  - Bá» Ä‘áº¿m ngÆ°á»£c tá»«ng giÃ¢y cá»§a `T-Minus`, bá» nhÃ£n `"ÄÃªm nay"` vÃ  pháº§n trÄƒm `"giá»‘ng thá»i tiáº¿t"` trÃªn Máº·t Trá»i, bá» emoji ná»™i dung (`ðŸš€`, `ðŸŽ§`, `ðŸ”`â€¦), bá» dÃ²ng tiÃªu Ä‘á» ghÃ©p song ngá»¯/ID vÃ  dÃ²ng `#det-sub` trÃ¹ng láº·p.
  - Gá»™p 3 Ã´ Cáº¥p sÃ¡ng/PhÆ°Æ¡ng vá»‹/Äá»™ cao + tháº» gallery/thá»i tiáº¿t/cÃ´ng thá»©c dÃ y Ä‘áº·c khá»i trang Ä‘áº§u â€” chuyá»ƒn thÃ´ng sá»‘ vÃ o 3 sá»‘ chÃ­nh vÃ  4 trang con (`Cáº¥u táº¡o & kÃ­ch thÆ°á»›c`, `Quá»¹ Ä‘áº¡o & há»‡ thá»‘ng`, `CÃ¡ch quan sÃ¡t`, `DÃ nh cho ngÆ°á»i thÃ­ch váº­t lÃ½`).
- **Pháº£n biá»‡n Ä‘á»™c láº­p (2 lÆ°á»£t agent phá»¥ Má»šI, kiá»ƒm tra Ä‘á»§ 32/32 áº£nh `before` & `after` trÃªn RTX 3050):**
  - **LÆ°á»£t 1 (`db1f285d`):** `before-*` TB **`2,63/10`** â†’ `after-*` TB **`5,90/10`** (desktop `6,72`, mobile `5,39`, landscape `3,50`). Chá»‰ ra lá»—i ghÃ©p chuá»—i `TRAPPIST-1e`, mÃ n ngang `773Ã—337` cáº¯t Ä‘Ã¡y, thanh tÃ¬m kiáº¿m lá»™ sau tay náº¯m mobile, tÃªn song ngá»¯ cáº¯t cá»¥t 6/10 tiÃªu Ä‘á» mobile, so sÃ¡nh Sao Há»a cá»§a `Betelgeuse`, gÃ³c kÃ©o vÃ ng lá»™. ÄÃ£ sá»­a toÃ n bá»™.
  - **LÆ°á»£t 2 (`557399b8`):** `after-*` TB **`7,82/10`** â€” desktop **`8,27/10`** (`Sun`, `en-Sun`, `Earth`, `Moon`, `Moon-night`, `TRAPPIST-1e` Ä‘á»u **`9,0/10`**, `Venus`/`Betelgeuse` **`8,5/10`**, `Ori`/`Sun-sub-physics` **`8,0/10`**), mobile **`7,70/10`**, landscape **`6,00/10`**.
  - **Sau lÆ°á»£t 2 (Ä‘Ã£ vÃ¡ & má»Ÿ áº£nh kiá»ƒm tra báº±ng máº¯t):** sá»­a Ä‘á»§ 4 nhÃ³m lá»—i cuá»‘i: (1) bá» khoáº£ng tráº¯ng sau `~`, cho phÃ©p xuá»‘ng dÃ²ng sau sá»‘ trÆ°á»›c `nÄƒm\u00A0AS` (háº¿t háº³n `nÄƒm A / S` vÃ  háº¿t cháº¡m mÃ©p trÃªn `SgrA` `384Ã—677` & `773Ã—337`), (2) cÄƒn láº¡i grid ngang `773Ã—337` hiá»‡n Ä‘á»§ **4/4** dÃ²ng má»¥c `â€º` (`needsScrollY: false` trÃªn cáº£ `Sun`, `Venus`, `SgrA`), (3) háº¡ `min-height` trang con (`260px`) háº¿t khoáº£ng trá»‘ng á»Ÿ `Sun-sub-observe` vÃ  bá» `:focus-within` trÃªn gÃ³c kÃ©o vÃ ng, (4) chá»‰nh cÃ¢u tá»« `M16`/`SgrA*`/`Sun`/`Venus`/`Betelgeuse` (`needsScrollY: false` Ä‘áº¡t **`23/23`** khung hÃ¬nh!).
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o tháº³ng):**
  - ChÆ°a cháº¡y thÃªm Critic Pass #3 sau lÆ°á»£t vÃ¡ cuá»‘i (4 Ä‘iá»ƒm trÃªn Ä‘Ã£ tá»± má»Ÿ 6 áº£nh cáº­p nháº­t xÃ¡c nháº­n báº±ng máº¯t).
  - Má»™t sá»‘ dÃ²ng phá»¥ váº«n cÃ³ thá»ƒ gáº·p chá»¯ láº» Ä‘Æ¡n ngáº¯n á»Ÿ cá»™t háº¹p `384Ã—677` (`cháº£y`, `Äáº¥t`, `máº·t`).
  - Menu `â‹¯` váº«n giá»¯ `"Soi 3D"` ngoÃ i 6 má»¥c gá»‘c Ä‘á»ƒ khÃ´ng máº¥t Ä‘Æ°á»ng vÃ o cáº£nh 3D; trÃªn `Ori`, nÃºt `Nghe` bá»‹ áº©n theo tráº¡ng thÃ¡i `det-btn-sound-mini` cá»§a chÃ²m sao.
  - ChÆ°a cÃ³ báº£n dá»‹ch EN sÃ¢u cho tá»«ng dÃ²ng giáº£i thÃ­ch nhá» bÃªn trong dá»¯ liá»‡u Ä‘á»™ng cÅ© cá»§a má»™t sá»‘ hÃ nh tinh/sao Ã­t gáº·p ngoÃ i bá»™ 10 thiÃªn thá»ƒ kiá»ƒm thá»­.
  - ChÆ°a kiá»ƒm thá»­ trá»±c tiáº¿p trÃªn Ä‘iá»‡n thoáº¡i tháº­t (cá»­ chá»‰ kÃ©o/chá»¥m, nÃºt Back pháº§n cá»©ng Android, vÃ¹ng an toÃ n notch, VoiceOver/TalkBack, hiá»‡u nÄƒng WebView).

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-271-search-orb` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `3b6b36f`). NhÃ¡nh nÃ y táº¡o tá»« `origin/main` (`3b6b36f`) vÃ  Ä‘Ã£ gá»™p sáº¡ch `origin/feat/sky-265-close-fix` (`432e19f`) + `origin/feat/sky-270-ui-hotfix` (`5f8d886`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-271-search-orb`.

### `SKY-271` â€” KhÃ´i phá»¥c quáº£ cáº§u Ã¡nh sÃ¡ng (`ef719d6`) dÃ¹ng Ä‘á»ƒ tÃ¬m kiáº¿m / giá»¯ Ä‘á»ƒ nÃ³i
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/assistant-orb.css`, `assets/search-orb.js`, `app/ui/voice-control.js`, `app/ui/help-chat.js`, `index.html` (sá»­a tá»‘i thiá»ƒu), `sw.js`, `assets/packs.json`, `tests/sky-271-search-orb.test.mjs`, `docs/verification/sky-271/`.
- **HÃ¬nh dÃ¡ng & vá»‹ trÃ­:**
  - KhÃ´i phá»¥c Ä‘Ãºng quáº£ cáº§u kÃ­nh tá»‘i 5 Ä‘á»‘m sÃ¡ng mÃ u chuyá»ƒn Ä‘á»™ng + Ã¡nh bÃ³ng + vÃ²ng sÃ¡ng nghe tá»« `ef719d6:assets/assistant-orb.css` (bá» luáº­t áº©n tá»« `1024px` Ä‘á»ƒ hiá»‡n á»Ÿ **má»i cá»¡ mÃ n hÃ¬nh**, Ä‘Æ°á»ng kÃ­nh **`56px`**).
  - Äáº·t trong `#app-bottom-nav` giá»¯a `"Tá»­ Vi"` vÃ  `"ThÃ´ng BÃ¡o"`, giá»¯ nguyÃªn Ä‘á»§ 5 tab (`Báº§u Trá»i Â· VÅ© Trá»¥ Â· Tá»­ Vi Â· [Quáº£ cáº§u] Â· ThÃ´ng BÃ¡o Â· TÃ´i`), rÃ£nh `68px` PC / `64px` mobile giá»¯ khoáº£ng há»Ÿ sáº¡ch khi tab káº¿ cáº¡nh sÃ¡ng.
  - áº¨n `#sky-search-bar-wrap` á»Ÿ má»i cá»¡ (`height: 0`, khÃ´ng cÃ²n khoáº£ng trá»‘ng thá»«a), giá»¯ nguyÃªn `#btn-open-search`, `#voice-mic-search`, `#btn-help-chat` cÃ²n `.click()` Ä‘Æ°á»£c trong DOM; cáº­p nháº­t cÃ¢u hÆ°á»›ng dáº«n giá»ng nÃ³i trong `app/ui/help-chat.js`.
- **HÃ nh vi (`assets/search-orb.js`):**
  - Cháº¡m nhanh: má»Ÿ `#search-drawer` vÃ  focus Ä‘á»“ng bá»™ `#search-input` ngay trong cÃ¹ng cá»­ chá»‰ (báº­t bÃ n phÃ­m tá»©c thÃ¬ trÃªn Ä‘iá»‡n thoáº¡i); Ä‘Ã³ng láº¡i khi cháº¡m láº§n ná»¯a (tráº£ vá» Ä‘Ãºng tab trÆ°á»›c náº¿u má»Ÿ tá»« `Tá»­ Vi`/`ThÃ´ng BÃ¡o`/`TÃ´i`).
  - Nháº¥n giá»¯ `400 ms`: gá»i giá»ng nÃ³i (vÃ²ng sÃ¡ng `[data-listening]`, giá»¯ thÃ´ng bÃ¡o quyá»n riÃªng tÆ° láº§n Ä‘áº§u; trÃ¬nh duyá»‡t khÃ´ng há»— trá»£ thÃ¬ má»Ÿ `#search-drawer` kÃ¨m thÃ´ng bÃ¡o rÃµ `#sd-voice-note`).
  - KÃ©o ngang `> 10 px` huá»· thao tÃ¡c (khÃ´ng má»Ÿ nháº§m); phÃ­m `"/"` má»Ÿ trÃªn mÃ¡y tÃ­nh; `Esc` / Android Back Ä‘Ã³ng báº£ng trÆ°á»›c; chá»n káº¿t quáº£ tá»« tab khÃ¡c thÃ¬ tá»± chuyá»ƒn vá» `Báº§u Trá»i`, Ä‘Ã³ng báº£ng vÃ  lÆ°u tá»‘i Ä‘a **5 má»¥c vá»«a xem** (`skw_recent_picks_v1`).
  - Trong `#search-drawer`: nÃºt micro náº±m trong Ã´ nháº­p, `"Há»i Ä‘Ã¡p"` lÃ  hÃ ng riÃªng, lÃºc chÆ°a gÃµ hiá»‡n gá»£i Ã½ + 5 má»¥c vá»«a xem, nÃ¢ng `z-index: 65` Ä‘á»ƒ khÃ´ng bá»‹ `#wow-card` che, cÃ³ fade Ä‘Ã¡y má»m.
  - `aria-label` VI/EN: `"TÃ¬m kiáº¿m. Nháº¥n giá»¯ Ä‘á»ƒ nÃ³i"` / `"Search. Hold to speak"`; tooltip khi rÃª chuá»™t trÃªn mÃ¡y tÃ­nh (`"TÃ¬m (/) Â· Giá»¯ Ä‘á»ƒ nÃ³i"`).
  - Há»— trá»£ Ä‘Ãªm Ä‘á» (cáº§u Ä‘á» tráº§m), giáº£m chuyá»ƒn Ä‘á»™ng, áº©n á»Ÿ cháº¿ Ä‘á»™ áº©n giao diá»‡n / camera AR, táº¡m dá»«ng animation khi tab bá»‹ áº©n (`visibilitychange`).
- **Kiá»ƒm chá»©ng trÃªn GPU tháº­t (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - Cáº£ 5 cá»¡ (`360Ã—640`, `384Ã—677`, `773Ã—337`, `1366Ã—768`, `1914Ã—956`): `orbW: 56, orbH: 56, vis: true, clipped: [], overlap: false, scrollX: false`.
  - Cáº£ 5 tab (`sky`, `universe`, `eastern`, `news`, `settings`): `orbOk: true`.
  - Cá»­ chá»‰ tháº­t: `afterSwipeOpen: false`, `tapOpen: {open:true, focused:true, hasMic:true, hasHelp:true, hasSug:true}`, `tapClose: {closed:true, activeTab:"news"}`, `slashOpen: true`, `escClosed: true`, `holdUnsupported: {open:true, noteVisible:true}`, `afterPick: {drawerClosed:true, tabPanelSkyVisible:true, recentCount:1}`, `immHidden: true`, `arHidden: true`, `nonEmptyFrames: 10/10`.
- **Pháº£n biá»‡n Ä‘á»™c láº­p:** Pass #1 **`6,79/10`** (0 P0, 5 P1) â†’ Pass #2 **`8,05/10` PASS** (0 P0, 1 P1: viá»n tá»‘i `3px` hÆ¡i tÃ¡ch quáº§ng sÃ¡ng so vá»›i `ef719d6`). Sau Pass #2 Ä‘Ã£ bá» viá»n cá»©ng `3px` (chá»‰ giá»¯ rÃ£nh `64/68px` rá»™ng) vÃ  thÃªm fade Ä‘Ã¡y `#search-results-list`.
- **Verification Gate (`AGENTS.md` Â§7):**
  - `node --test tests/packs.test.mjs tests/typography.test.mjs tests/sky-271-search-orb.test.mjs`: **`35/35` qua**; `worker/test/account.test.mjs` + `mobile/subscription.test.mjs` + `sky-220` + `build-profile`: **`44/44` qua**; `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`; `cd mobile && npm test && npm run build`: **`10/10` qua**, build exit `0`.
  - Full `tests/*.test.mjs`: toÃ n bá»™ qua trá»« 2 má»¥c Ä‘Ã£ vÃ¡ ngay (`assistant-orb.css` `10.5px` â†’ `11px`, vÃ  CRLF Windows cá»¥c bá»™ trÃªn `_headers` / `assets/packs.json`).
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o tháº³ng):**
  - Quáº£ cáº§u náº±m giá»¯a `Tá»­ Vi` vÃ  `ThÃ´ng BÃ¡o` (3 tab trÃ¡i / 2 tab pháº£i) theo Ä‘Ãºng chá»‰ Ä‘á»‹nh cá»§a chá»§ dá»± Ã¡n nÃªn khÃ´ng trÃ¹ng tÃ¢m ngang tuyá»‡t Ä‘á»‘i cá»§a mÃ n hÃ¬nh.
  - TrÃªn thiáº¿t bá»‹ cáº£m á»©ng khÃ´ng cÃ³ tooltip hover (giá»¯ máº·t cáº§u sáº¡ch Ä‘Ãºng máº«u `ef719d6`), ngÆ°á»i má»›i cáº§n há»c cá»­ chá»‰ cháº¡m / giá»¯ láº§n Ä‘áº§u qua má»¥c Há»i Ä‘Ã¡p.
  - CÃ¡c chi tiáº¿t cÃ³ sáºµn ngoÃ i pháº¡m vi `SKY-271`: cÃ¢u `"TÃ¬m tháº¥y 0 hiá»‡n tÆ°á»£ng"` khi Ã´ tÃ¬m trá»‘ng, chá»¯ vÃ ng/xanh á»Ÿ tháº» `Marsyas` khi báº­t Ä‘Ãªm Ä‘á», dáº¥u `"â€¦"` á»Ÿ thanh toáº¡ Ä‘á»™ trÃªn `360px`.
  - ChÆ°a thá»­ trá»±c tiáº¿p trÃªn Ä‘iá»‡n thoáº¡i tháº­t (bÃ n phÃ­m áº£o báº­t Ä‘á»“ng bá»™ trong cÃ¹ng cÃº cháº¡m, nháº¥n giá»¯ rung haptic, nháº­n giá»ng nÃ³i WebView Android/iOS).

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-270-ui-hotfix` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `3b6b36f`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-270-ui-hotfix`. Má»—i lá»—i má»™t commit riÃªng.

### Chuá»—i commit
1. `86453d5` â€” **Test Ä‘á» sáºµn trÃªn `main` (`3b6b36f`):** cháº¡y `node tools/build-packs.mjs` Ä‘á»ƒ bá»• sung `assets/nebula/soul.js` bá»‹ thiáº¿u vÃ  khÃ´i phá»¥c hash LF `d260c478,1uk` cho `assets/lab/ship/data/cfd-checks.json`. `tests/packs.test.mjs` tá»« `25/27` â†’ **`27/27`**.
2. `e8c7e09` â€” **Lá»–I 1 (tháº» há»“ sÆ¡, nhÃ£n loáº¡i, thá»i gian Voyager):**
   - `assets/radar-hud.css` & `assets/radar-hud.js`: bá» `mask-image` vÄ©nh viá»…n lÃ m má» 12px mÃ©p trÃªn khi `scrollTop = 0`; chá»‰ báº­t `.rh-scroll-top` khi Ä‘Ã£ cuá»™n xuá»‘ng vÃ  `.rh-scroll-bot` khi cÃ²n ná»™i dung phÃ­a dÆ°á»›i (`scroll` + `ResizeObserver` + `toggle`). Tráº£ láº¡i khoáº£ng cÃ¡ch **`10px`** giá»¯a `#det-head-actions` vÃ  `.sk-body`.
   - `index.html`: sá»­a `typeMeta()` cho `Sun` â†’ `SAO` / `STAR` vÃ  `Moon`/vá»‡ tinh â†’ `Vá»† TINH` / `MOON` (khÃ´ng cÃ²n `"HÃ€NH TINH"`). Trong `openDetailSheet`, giá»¯ **1 nhÃ£n Ä‘Ãºng loáº¡i duy nháº¥t** (`#det-badge`), áº©n `#det-type-pill` trÃ¹ng láº·p (váº«n giá»¯ DOM).
   - `index.html` & `assets/radar-hud.js`: sá»­a lÃ m trÃ²n Voyager dÆ°á»›i 1 ngÃ y sang giá»/phÃºt: Máº·t TrÄƒng **`"1c: 1 giÃ¢y â€¢ Voyager: 6 giá»"`** / **`"1c: 1 sec â€¢ Voyager: 6 hours"`** (trÆ°á»›c lÃ  `"1 ngÃ y"` / `"1 days"`).
3. `05ee883` â€” **Lá»–I 2 (nÃºt âœ• khÃ´ng Ä‘Ã³ng tháº» Ä‘Ã£ Ä‘á»•i cá»¡):** thÃªm `:not(.hidden)` vÃ o cáº£ 6 bá»™ chá»n cá»§a nhÃ³m `"Override pc-panels.css max-width"` trong `assets/panel-drag.css` (khÃ´ng dÃ¹ng `!important`).
4. `e2fd289` â€” **Lá»–I 3 (chá»n trong tÃ¬m kiáº¿m mÃ  báº£ng khÃ´ng Ä‘Ã³ng):** thÃªm Ä‘iá»ƒm Ä‘Ã³ng chung `closeSearchOverlays(opts)` + `runSearchPick(el, fn, opts)` trong `index.html` cho má»i Ä‘Æ°á»ng chá»n (`openRegEntry`, `lockOntoObject`, nÃºt phá»¥ trong dÃ²ng).

### Kiá»ƒm chá»©ng thá»±c táº¿ (RTX 3050 D3D11, `ERRORS: 0`)
- **TrÆ°á»›c sá»­a (`docs/verification/sky-270/before-*.png`):** `Moon` hiá»‡n `"HÃ€NH TINH"` + `"Vá»‡ tinh Tá»± nhiÃªn"`, `"Voyager: 1 ngÃ y"`, `gapPx: 0`, má» mÃ©p trÃªn táº¡i `scrollTop: 0`; Bug 2 tÃ¡i hiá»‡n tháº­t (`#detail-sheet.hidden[data-pd-sized="1"]` cháº·n pointer click).
- **Sau sá»­a (`docs/verification/sky-270/after-*.png`):**
  - Bug 1: `Moon` â†’ `"Vá»‡ tinh Tá»± nhiÃªn"` + `"Voyager: 6 giá»"` (`EN`: `"Natural Moon"` + `"Voyager: 6 hours"`); `Sun` â†’ `"Sao LÃ¹n VÃ ng"` + `"Voyager: 102 ngÃ y"`; `Betelgeuse` â†’ `"SiÃªu Khá»•ng Lá»“ Äá»"`; `M16` â†’ `"Tinh VÃ¢n PhÃ¡t Xáº¡ / HÃ nh Tinh"`; `typePillVis: false`; `gapPx: 10`; chu trÃ¬nh cuá»™n: `scrollTop=0` (`top:false, bot:true`) â†’ `scrollTop=180` (`top:true, bot:true`) â†’ `scrollTop=0` (`top:false, bot:true`).
  - Bug 2 (chuá»™t tháº­t âœ• & `Esc`): `default`, `resized`, `expanded`, `reloaded` Ä‘á»u **`wX: 0, wEsc: 0`**.
  - Bug 3 (`SgrA* â†’ orbit3d`): chá»n `M16`, `M31`, `Betelgeuse`, `Mars` Ä‘á»u **`drawerW: 0, detHidden: true`**.
  - ÄÃ£ kiá»ƒm á»Ÿ `1871Ã—897`, `1366Ã—768`, `773Ã—337`, `384Ã—677`, tháº» háº¹p **`320px`**, VI/EN, Ä‘Ãªm Ä‘á».
- **Verification Gate (`AGENTS.md` Â§7):** `worker` **`24/24`**, `mobile/subscription` **`10/10`**, `tests/*.test.mjs` **`1.118/1.118`**, `lint ok`, `check_location OK`, `build-site` exit `0`, `mobile` **`10/10`** + build exit `0`.
- **NgoÃ i pháº¡m vi hotfix (giá»¯ nguyÃªn do "KhÃ´ng thiáº¿t káº¿ láº¡i"):** á»Ÿ áº£nh `after-1366x768-bug3-sgra-to-m16.png` trÃªn `main` gá»‘c cÃ²n tá»“n táº¡i chá»“ng chÃ©o `#orb-hint`/`#toast`/`#orbit-controls` (Ä‘Ã£ xá»­ lÃ½ riÃªng trong `feat/sky-268-search-pick`). ChÆ°a thá»­ trÃªn Ä‘iá»‡n thoáº¡i váº­t lÃ½.
## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-269-fly-m16` (LÆ°á»£t 2/3b â€” CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `3b6b36f`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-269-fly-m16`. Chá»‰ lÃ m **M16**, KHÃ”NG Ä‘á»¥ng 5 tinh vÃ¢n cÃ²n láº¡i.

### `SKY-269` lÆ°á»£t 2 / 3b â€” Äá»•i tá»« Ä‘Ã¡ sang mÃ¢y khÃ­/bá»¥i trong má» (`assets/nebula/m16-vol.js`)
- **Thay Ä‘á»•i chÃ­nh:**
  - DÃ¹ng mÃ´ hÃ¬nh STL NASA/STScI 2024 (`m16-vol-pc.bin` `4,98 MB` / `m16-vol-lo.bin` `1,27 MB`) lÃ m khung xÆ°Æ¡ng máº­t Ä‘á»™, bá» hoÃ n toÃ n shading bá» máº·t Ä‘Ã¡ cá»©ng.
  - **LÆ°á»£t 2b:** Chuyá»ƒn sang tÃ¡n xáº¡ trong má» máº­t Ä‘á»™ tháº¥p (`sigma = 0.95..5.4`), tÃ¡n xáº¡ tá»›i Henyey-Greenstein, sÆ°Æ¡ng khÃ­ há»‘c giá»¯a cÃ¡c cá»™t, cáº§u khÃ­ má» ná»‘i Cá»™t 2â€“3, `2.800` tháº» khÃ³i má»m (PC) / `1.100` (mobile), bá» phÃ©p `pow(1/2.2)` kÃ©p gÃ¢y báº¡c mÃ u pháº¥n.
  - **LÆ°á»£t 3b (báº£n chá»‘t hiá»‡n táº¡i):** TÄƒng tÆ°Æ¡ng pháº£n sá»£i khÃ­/bá»¥i ridged domain-warped, lÃµi nÃ¢u chÃ¡y (`deepUmber`) cÃ³ cáº£n sÃ¡ng tháº­t vÃ  lÃ m má»/Ä‘á» sao ná»n phÃ­a sau lÃµi bá»¥i, thÃªm tÆ°á»ng mÃ¢y phÃ¢n tá»­ neo phÃ­a dÆ°á»›i, bá» 3 Ä‘á»‘m há»“ng YSO lÆ¡ lá»­ng sai vá»‹ trÃ­, Ä‘Æ°a ná»n trá»i vá» xanh cobalt sÃ¢u kiá»ƒu Webb, tá»‘i Æ°u vá» `uSteps = 104` / `k = 0.72` (`984Ã—553`).
- **Sá»‘ liá»‡u kiá»ƒm chá»©ng RTX 3050 D3D11 (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - LÆ°á»£t 2b: `56,6 FPS` (`17,68 ms`), `maxBlack: 28,9%`, `avgBlack: 10,4%`, `badFramesOver50Pct: 0`, flicker `0,01â€“0,16/255`, `ERRORS: 0`.
  - LÆ°á»£t 3b (chá»‘t): **`60,4 FPS`** (`16,55 ms`), **`maxBlack: 16,6%`**, **`avgBlack: 3,8%`**, **`badFramesOver50Pct: 0`**, flicker `0,02â€“0,23/255`, `heapMB: 33,5`, `ERRORS: 0`.
- **Äiá»ƒm pháº£n biá»‡n Ä‘á»™c láº­p trung thá»±c (KHÃ”NG tá»± nÃ¢ng Ä‘iá»ƒm):**
  - LÆ°á»£t 1 (`8370358`, Ä‘Ã¡/nhá»±a): Pass #1 `2,8` Â· Pass #2 `3,0` Â· Pass #3 `4,74` Â· Pass #4 **`4,19/10`** (FAIL).
  - LÆ°á»£t 2b (khÃ­ trong má» + 2.800 tháº» khÃ³i): **`4,13/10`** (FAIL, `-0,06` so vá»›i Pass #4 â€” háº¿t cáº£m giÃ¡c Ä‘Ã¡ nhÆ°ng quÃ¡ nhÃ²e kiá»ƒu bá»t xÃ  phÃ²ng).
  - LÆ°á»£t 3b (sá»£i khÃ­ ridged + ná»n cobalt + sao táº¯t sau bá»¥i): **`3,34/10`** (FAIL, `-0,79` â€” cháº¥m mÃ¹ Ä‘á»™c láº­p khÃ´ng xem áº£nh lÆ°á»£t trÆ°á»›c, so trá»±c tiáº¿p `weic2216a`).
- **Quyáº¿t Ä‘á»‹nh ká»¹ thuáº­t (theo Ä‘Ãºng luáº­t chá»§ dá»± Ã¡n "2 lÆ°á»£t khÃ´ng tÄƒng Ä‘iá»ƒm thÃ¬ dá»«ng chá»‰nh sá»‘"):**
  - Dá»«ng chá»‰nh shader trÃªn khá»‘i nhá»‹ phÃ¢n `176Ã—208Ã—176` á»Ÿ Ä‘Ã¢y vÃ  giá»¯ á»Ÿ `nebula.html` (KHÃ”NG gá»™p vÃ o `main`, KHÃ”NG ghÃ©p vÃ o `Soi 3D` app chÃ­nh). Äá»ƒ vÆ°á»£t `8/10` cáº§n Ä‘á»•i kiáº¿n trÃºc gá»‘c: vÃ¡ STL gáº¯n liá»n Cá»™t 3 vá»›i tÆ°á»ng bá»¥i Ä‘Ã¡y, nÆ°á»›ng trÆ°á»›c chiáº¿u sÃ¡ng Ä‘a tÃ¡n xáº¡ Ä‘á»™ phÃ¢n giáº£i cao (sparse octree/VDB), pha chiáº¿u trá»±c diá»‡n tá»« áº£nh Webb tháº­t theo gÃ³c nhÃ¬n + máº·t sau 3D, vÃ  tÄƒng dÃ y máº­t Ä‘á»™ sao chuáº©n Gaia kÃ¨m tia nhiá»…u xáº¡ 6 cÃ¡nh.
- **ChÆ°a kiá»ƒm tra Ä‘Æ°á»£c:** ChÆ°a thá»­ trÃªn Ä‘iá»‡n thoáº¡i tháº­t (cáº£m á»©ng, WebGL2 mobile, `m16-vol-lo.bin`).

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-269-fly-m16` (LÆ°á»£t 1 â€” `8370358`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `3b6b36f`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-269-fly-m16`. Chá»‰ lÃ m **M16**, KHÃ”NG Ä‘á»¥ng 5 tinh vÃ¢n cÃ²n láº¡i. LÃ m trÆ°á»›c trong `nebula.html`.

### `SKY-269` â€” Bay xuyÃªn qua Cá»™t SÃ¡ng Táº¡o (M16) báº±ng khá»‘i thá»ƒ tÃ­ch 3D tháº­t
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `tools/nebula/build_m16_vol.py`, `assets/nebula/m16-vol.js`, `assets/nebula/m16/{m16-vol-pc.bin,m16-vol-lo.bin,m16-meta.json}`, `assets/nebula/nebula.js`, `assets/nebula/CREDITS.md`, `assets/packs.json`, `nebula.html`, `docs/verification/sky-269/`.
- **Dá»¯ liá»‡u tham kháº£o NASA/STScI 2024 (Ä‘Ã£ ghi nguá»“n trong `assets/nebula/CREDITS.md`):**
  - 4 mÃ´ hÃ¬nh STL chÃ­nh thá»©c 2024 (`pillar_1A/1B/2/3.stl`, `737,170` tam giÃ¡c) + phim bay 3D Ä‘a bÆ°á»›c sÃ³ng 2024 (`40` khung tham chiáº¿u) + áº£nh ESA/Webb NIRCam `weic2216a`/`weic2216b` + Hubble `heic1501a` + Ä‘á»‘i chiáº¿u bá»‘ cá»¥c Ä‘á»™ sÃ¢u McLeod 2015.
  - Äá»‹nh dáº¡ng thÆ°a `MVL1` (`176Ã—208Ã—176`, `2,540/12,584` brick, **`4,98 MB`** PC; `104Ã—120Ã—104`, `646/2,535` brick, **`1,27 MB`** mobile).
- **Bá»™ váº½ WebGL2 & Ä‘iá»u khiá»ƒn bay (`nebula.html`):**
  - DÃ² tia qua `Data3DTexture` 3D vá»›i `HalfFloatType` HDR (`k=0.86` PC = `1175Ã—660`), khÃ´ng bÃ³ng ma khi di chuyá»ƒn (`uBlend=1.0`), khá»­ vÃ¢n báº­c thang báº±ng blue-noise, tá»± Ä‘á»• bÃ³ng 2-tap hÆ°á»›ng NGC 6611, viá»n Fresnel `[O III]` sÃ¡t bá» máº·t, 5 quÃ£ng vi chi tiáº¿t ridged/curl thÃ­ch á»©ng khoáº£ng cÃ¡ch, bá» ngÆ°á»¡ng cá»©ng `if` vÃ  bá» 3 Ä‘á»‘m khÃ³i xanh lÆ¡ lá»­ng, nÃ¢ng gÃ³c nghiÃªng chÃ©o JWST (`+0.42 rad` hÆ°á»›ng lÃªn-pháº£i), cáº§u bá»¥i má» ná»‘i Cá»™t 2â€“3, `44.000`/`14.000` sao nhiá»u mÃ u + `96`/`44` sao tia nhiá»…u xáº¡ 6 cÃ¡nh JWST + `18.000`/`7.000` háº¡t bá»¥i láº·p vÃ´ táº­n quanh camera, lÃµi sao tráº» YSO nhá» gá»n (`max 16px`).
  - Bay tá»± do 6 báº­c tá»± do (bá» `lookAt(0,0,0)` vÃ  `ORB_MIN_DIST=1.03` riÃªng cho M16), quÃ¡n tÃ­nh má»m, `"Bay xuyÃªn qua"` tá»± bay 90 s nhÆ°á»ng lÃ¡i ngay khi cháº¡m, `"NhÃ¬n tá»« TrÃ¡i Äáº¥t"` Ä‘Æ°a vá» gÃ³c `+Z` (`z=2.08`). CÃ¢u minh báº¡ch Ä‘Ãºng nguyÃªn vÄƒn VI/EN.
- **Sá»‘ liá»‡u kiá»ƒm chá»©ng trÃªn GPU tháº­t (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Direct3D11)`):**
  - `60,7 FPS` (`avgFrameMs: 16,47`), `heapMB: 33,5`, `ERRORS: 0`.
  - Äá»™ nhÃ¡y Pass cuá»‘i (Gate 4, thang 0â€“255): `gap_1a_1b: 0,22`, `crown_1a: 0,05`, `pillar3_tip: 0,05`, `back_view: 0,09`, `inside_core: 0,01`.
  - ÄÆ°á»ng bay 60 khung (Gate 3): Pass #4 (ná»n xanh sÃ¡ng) `maxBlack: 20,4%`, `avgBlack: 8,1%`, `badFramesOver50Pct: 0`; báº£n chá»‘t cuá»‘i háº¡ ná»n trá»i sÃ¢u mÃ u vÅ© trá»¥ nÃªn tá»‰ lá»‡ Ä‘iá»ƒm ná»n tá»‘i (`lum < ngÆ°á»¡ng`) tÄƒng lÃªn `avgBlack: 44%`, `maxBlack: 63,2%`, `20/60` khung >50% tá»‘i (do ná»n khÃ´ng gian tháº­t tá»‘i sÃ¢u, tinh vÃ¢n váº«n hiá»ƒn thá»‹ Ä‘áº§y Ä‘á»§ trÃªn má»i khung).
  - Kiá»ƒm thá»­ tá»± Ä‘á»™ng: `node --test tests/*.test.mjs`: **`1.118/1.118` qua**; `cd mobile && npm test && npm run build`: **`10/10` qua**, build exit `0`.
- **Lá»‹ch sá»­ pháº£n biá»‡n Ä‘á»™c láº­p (bÃ¡o trung thá»±c, KHÃ”NG tá»± nÃ¢ng Ä‘iá»ƒm):**
  - Pass #1: **`2,8/10`** (FAIL) Â· Pass #2: **`3,0/10`** (FAIL) Â· Pass #3: **`4,74/10`** (FAIL, 0/16 â‰¥ 8) Â· Pass #4: **`4,19/10`** (FAIL, 0/15 â‰¥ 8).
  - Sau Pass #4 Ä‘Ã£ sá»­a ngay 3 lá»—i há»“i quy rÃµ nháº¥t (Ä‘áº£o chiá»u nghiÃªng `+0.42 rad` lÃªn-pháº£i khá»›p áº£nh Webb, bá» 3 Ä‘á»‘m khÃ³i xanh lÆ¡ lá»­ng giáº£, háº¡ ná»n xanh gáº¯t vá» xanh Ä‘en sÃ¢u vÅ© trá»¥ vÃ  tÄƒng nháº¹ cáº§u ná»‘i Cá»™t 2â€“3), **chÆ°a cháº¡y thÃªm Pass #5 pháº£n biá»‡n**.
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o tháº³ng):**
  - Cháº¥t lÆ°á»£ng má»¹ thuáº­t **chÆ°a Ä‘áº¡t chuáº©n 8/10** cá»§a pháº£n biá»‡n VFX Ä‘á»™c láº­p khi Ä‘áº·t cáº¡nh áº£nh JWST tháº­t: khá»‘i thá»ƒ tÃ­ch `176Ã—208Ã—176` cÃ²n hÆ¡i má»m á»Ÿ cáº­n cáº£nh `03-inside-gap` / `04-crown-1a` / `08-pillar3-yso-tip`, Cá»™t 3 váº«n tÃ¡ch máº£nh so vá»›i Cá»™t 2 tá»« nhiá»u gÃ³c nhÃ¬n (pháº£n Ã¡nh dá»¯ liá»‡u STL NASA thÆ°a bá»¥i ná»n), thiáº¿u tia sÃ¡ng ion hoÃ¡ `[O III]` máº£nh mÆ°á»£t dáº¡ng sá»£i nhÆ° áº£nh Hubble/Webb, sao tráº» YSO chÆ°a cÃ³ cung xung kÃ­ch Herbig-Haro sáº¯c nhÆ° phim NASA.
  - ChÆ°a tÃ­ch há»£p vÃ o `Soi 3D` / `Du hÃ nh` trong app chÃ­nh (chá» chá»§ dá»± Ã¡n tá»± bay thá»­ `nebula.html` vÃ  duyá»‡t theo yÃªu cáº§u).
  - ChÆ°a thá»­ trá»±c tiáº¿p trÃªn Ä‘iá»‡n thoáº¡i tháº­t (cá»­ chá»‰ chá»¥m, hiá»‡u nÄƒng WebGL2 mobile, `m16-vol-lo.bin`).

## BÃ n giao ngÃ y 02/01/2027 Â· ÄÃ£ gá»™p vÃ o `main` (`SKY-261`, `SKY-262`, `SKY-263`, `SKY-264`)

Theo yÃªu cáº§u cá»§a chá»§ dá»± Ã¡n ("Ä‘áº©y lÃªn main Ä‘i"), cáº£ `feat/sky-263-nebula-soul` (`b5258c3`) vÃ  `feat/sky-264-radar-hud` (`033d706`, gá»“m sáºµn `feat/sky-261-detail-card` + `feat/sky-262-unified-zoom`) Ä‘Ã£ Ä‘Æ°á»£c gá»™p sáº¡ch vÃ o `main`.

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-264-radar-hud`

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `e1e2219`). NhÃ¡nh nÃ y táº¡o tá»« `origin/feat/sky-262-unified-zoom` (`04e9e5e`) vÃ  Ä‘Ã£ gá»™p `origin/feat/sky-261-detail-card` (`f51a916`).

### `SKY-264` â€” ThÃ´ng tin kiá»ƒu radar + há»“ sÆ¡ 2 cá»™t gáº­p gá»n + sá»­a lá»—i Cá»¥m thiÃªn hÃ  Anh TiÃªn
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/radar-hud.css`, `assets/radar-hud.js`, `assets/cosmic-map.js`, `assets/sky-webgl.js`, `index.html`, `sw.js`, `tests/sky-264-radar-hud.test.mjs`, `tests/vi-numbers.test.mjs`, `docs/verification/sky-264/`.
- **Sá»­a lá»—i Ä‘iá»ƒm Ä‘áº¿n theo tá»a Ä‘á»™ (`ck.destType === "coords"`):**
  - `uniFlyDest` / `thudFlyDest` / `cockpitFlyNow` nay giá»¯ nguyÃªn `id`, `kind`, `objType`, `mag`, `bv`, `galaxyCount` tá»« `assets/cosmic-map.js` vÃ  catalog thay vÃ¬ gÃ¡n cá»©ng `type: "star", mag: 1.4, bv: 0.15`.
  - `assets/cosmic-map.js`: Ä‘á»•i nhÃ£n VI `Perseus` thÃ nh **`"Cá»¥m thiÃªn hÃ  Anh TiÃªn"`**.
  - `assets/sky-webgl.js`: thÃªm `ck.clusterGroup` 3D (280 thiÃªn hÃ  elip vÃ ng + xoáº¯n á»‘c xanh quanh thiÃªn hÃ  cD trung tÃ¢m kiá»ƒu `NGC 1275` + quáº§ng khÃ­ X hai tÃ´ng nháº¹) cho `tType === "galaxy_cluster"`; tá»a Ä‘á»™ trá»‘ng (`emptyCoords`) khÃ´ng váº½ sao vÃ  khÃ´ng cÃ³ Ä‘á»™ sÃ¡ng; thÃªm `galaxy_cluster` vÃ o `isDso`.
  - Kiá»ƒm chá»©ng end-to-end tháº­t: `uniShowCard("Perseus")` â†’ báº¥m `#sys-card-fly` â†’ `title: "Cá»¥m thiÃªn hÃ  Anh TiÃªn â€¢ Cá»¥m thiÃªn hÃ "`, `mag: null`, `destType: "coords"`.
- **Radar HUD (`orbit3d`):**
  - VÃ²ng chia váº¡ch SVG máº£nh (`#7AD4FF` + `#DFBC72`) váº½ nhanh lÃºc má»Ÿ rá»“i Ä‘á»©ng yÃªn (tÃ´n trá»ng `prefers-reduced-motion`), ná»‘i leader máº£nh tá»›i 4â€“6 thÃ´ng sá»‘ xÃ¡c minh theo tá»«ng loáº¡i (hÃ nh tinh/máº·t trÄƒng: 6 chá»‰ sá»‘ cÃ¢n Ä‘á»‘i 3â€“3; sao: 5; tinh vÃ¢n: 3; thiÃªn hÃ : 3; há»‘ Ä‘en: 3 gá»“m bÃ¡n kÃ­nh chÃ¢n trá»i $r_s = 2GM/c^2$). Thiáº¿u dá»¯ liá»‡u thÃ¬ bá» háº³n, khÃ´ng hiá»‡n `"â€”"` hay bá»‹a sá»‘.
  - PhÃ³ng sÃ¡t bá» máº·t (`dist < max(1.9, extent * 1.85)`): áº©n vÃ²ng vÃ  leader dot Ä‘á»ƒ khÃ´ng Ä‘Ã¢m vÃ o lá»¥c Ä‘á»‹a/ghim Viá»‡t Nam.
  - MÃ n dá»c `384Ã—677`: tá»‘i Ä‘a 4 chá»‰ sá»‘, khÃ´ng Ä‘Ã¨ nhau/khÃ´ng Ä‘Ã¨ nÃºt Ä‘Ãªm Ä‘á»; mÃ n ngang ngáº¯n `773Ã—337`: tá»‘i Ä‘a 2 chá»‰ sá»‘ cÃ¢n Ä‘á»‘i hai bÃªn, khÃ´ng cáº¯t Ä‘Ã¡y dÆ°á»›i thanh Ä‘iá»u hÆ°á»›ng; desktop rá»™ng `1871Ã—897`: káº¹p Ä‘á»™ dÃ i leader gá»n quanh vÃ²ng radar.
  - Cháº¡m 1 sá»‘ â†’ popover giáº£i thÃ­ch 1 dÃ²ng kÃ¨m so sÃ¡nh dá»… hiá»ƒu (Ä‘Ã£ cháº·n hoÃ n toÃ n `#toast` xuyÃªn ná»n); cháº¡m tÃªn/`â“˜` â†’ má»Ÿ há»“ sÆ¡ gáº­p 2 cá»™t; cháº¡m báº§u trá»i trá»‘ng hoáº·c nÃºt máº¯t â†’ **Zen mode** áº©n sáº¡ch 0% ghosting, cÄƒn giá»¯a nÃºt máº¯t thoÃ¡t.
  - ÄÃªm Ä‘á» `.night-vision`: phá»§ lá»c Ä‘á» tráº§m báº£o vá»‡ thá»‹ lá»±c Ä‘Ãªm cho cáº£ canvas WebGL láº«n thanh cÃ´ng cá»¥, dock, bottom nav vÃ  radar HUD.
- **Há»“ sÆ¡ Ä‘áº§y Ä‘á»§ (`#detail-sheet`) & Äá»‹nh dáº¡ng sá»‘:**
  - Chuyá»ƒn ná»™i dung vÃ o 5 má»¥c `<details>` káº» máº£nh (`Tá»•ng quan`, `Váº­t lÃ½`, `Quá»¹ Ä‘áº¡o`, `Äang diá»…n ra`, `CÃ¢u chuyá»‡n`), báº£ng 2 cá»™t sá»‘ Ä‘á»u nÃ©t `tabular-nums`, Ä‘oáº¡n mÃ´ táº£ dÃ i gáº­p sau nÃºt `"Äá»c thÃªm"`, mask má» cáº¡nh cuá»™n, ná»n scrim lÃ m má» háº­u cáº£nh. Giá»¯ nguyÃªn má»i DOM/ID cÅ© (`#det-sound-card` áº©n, `#det-sound-method` cÃ²n trong DOM).
  - Bá» `"Look-back Time"` trong tiáº¿ng Viá»‡t (`#ck-lookback` â†’ `"Ãnh sÃ¡ng Ä‘i máº¥t: --"`).
  - Äá»‹nh dáº¡ng thá»i gian/khoáº£ng cÃ¡ch tá»± nhiÃªn: `"240 triá»‡u nÄƒm"`, `"23,7 triá»‡u nÄƒm"`, `"44,8 tá»· nÄƒm"` (thay `tests/vi-numbers.test.mjs:28` tá»« `"23,7M tr nÄƒm"` sang `"23,7 triá»‡u nÄƒm"` theo Ä‘Ãºng yÃªu cáº§u SKY-264).
  - Äá»“ng bá»™ dáº¥u pháº©y tháº­p phÃ¢n VI cho `#det-mass-rad` (`0,815 MâŠ• â€¢ 6.052 km`).
- **Kiá»ƒm chá»©ng trÃªn GPU tháº­t (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 ... D3D11)`):**
  - **22/22 lÆ°á»£t audit** (`Venus`, `Earth`, `Moon`, `Betelgeuse`, `M16`, `M31`, `SgrA`, `Perseus` á»Ÿ `384Ã—677`, `773Ã—337`, `1366Ã—768`, `1871Ã—897`, VI/EN): `overlaps: []`, `clipped: []`, `railHit: []`, `minH >= 44px`, `minFont: 12px`, `scrollX: false`.
  - 0 lá»—i JS/asset app (chá»‰ 3 láº§n `404 /api/session` do mÃ¡y chá»§ tÄ©nh cá»¥c bá»™ khÃ´ng cháº¡y Cloudflare Worker).
- **Pháº£n biá»‡n Ä‘á»™c láº­p (2 agent phá»¥ má»›i):**
  - **Pass #1 (19 áº£nh):** TB `4,97/10` (`1/19 >= 8`). PhÃ¡t hiá»‡n `#wow-card` che giá»¯a, `Sgr A*` cáº¯t chá»¯ khá»‘i lÆ°á»£ng, chá»“ng nhÃ£n `773Ã—337`, `#ck-hint` rÃ² sang `orbit3d`, Zen mode cÃ²n bÃ³ng má», Ä‘Ãªm Ä‘á» chÆ°a phá»§ chrome, `0.815` vs `0,815`. ÄÃ£ sá»­a toÃ n bá»™.
  - **Pass #2 (12 áº£nh):** TB `5,9/10` (`2/12 >= 8`, cao nháº¥t **`1366Ã—768-vi-Moon-night.png` `8,5/10`**, **`1366Ã—768-vi-Venus-zen.png` `8,0/10`**). PhÃ¡t hiá»‡n lá»—i tÃ­nh `zoomedIn` dÆ° `0,02 px` lÃ m áº©n vÃ²ng radar á»Ÿ 5/6 áº£nh `1366Ã—768`, Ã¡nh cyan hÆ¡i gáº¯t, lá»‡ch 3â€“2 á»Ÿ TrÃ¡i Äáº¥t, nÃºt máº¯t Zen lá»‡ch pháº£i, toast lá»™ qua popover. **ÄÃ£ vÃ¡ dá»©t Ä‘iá»ƒm toÃ n bá»™ sau Pass #2** vÃ  tá»± má»Ÿ áº£nh xÃ¡c nháº­n láº¡i (`Venus`, `Earth`, `SgrA`, `Venus-zen`, `Venus-metric-tap`, `Earth-zoomed-retreat` Ä‘á»u sáº¡ch hoÃ n toÃ n, vÃ²ng radar + leader lines máº£nh tinh táº¿, 3â€“3 cÃ¢n Ä‘á»‘i, nÃºt máº¯t chÃ­nh giá»¯a, 0 toast xuyÃªn ná»n).
- **Verification Gate (`AGENTS.md` Â§7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/*.test.mjs`: **1.117/1.119 qua** (2 lá»—i duy nháº¥t lÃ  CRLF Windows cá»¥c bá»™ trÃªn `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o tháº³ng):**
  - ChÆ°a cháº¡y Critic Pass #3 sau lÆ°á»£t vÃ¡ cuá»‘i (`zoomedIn`, viá»n hairline, 3â€“3 Earth, cÄƒn giá»¯a nÃºt máº¯t Zen, áº©n toast popover). ÄÃ£ tá»± má»Ÿ 6 áº£nh má»›i nháº¥t xÃ¡c nháº­n báº±ng máº¯t.
  - CÃ¡c váº¥n Ä‘á» sáºµn cÃ³ cá»§a khung app ngoÃ i pháº¡m vi `SKY-264`: toast `"Äang quá»¹ Ä‘áº¡o quanh: ..."` (`index.html:3921`) váº«n Ä‘Ã¨ header trÃªn `773Ã—337` vÃ  `384Ã—677`; chá»¯ cáº¯t ngáº¯n trong dock sáºµn cÃ³ (`r...`, `Sao...`, `Anh T`); nhÃ£n `"Bá» Máº·t"` chÆ°a Ä‘á»•i sang `"ChÃ¢n trá»i sá»± kiá»‡n"` / `"Cáº¥u trÃºc"` cho há»‘ Ä‘en/tinh vÃ¢n; thanh `LAT/LON` trá»™n dáº¥u `.` vÃ  `,`; `140,32 triá»‡u ly` trÃªn áº£nh `Perseus` lÃ  **khoáº£ng cÃ¡ch cÃ²n láº¡i** á»Ÿ thanh trÆ°á»£t 98% (khÃ´ng pháº£i tá»•ng khoáº£ng cÃ¡ch `240 triá»‡u ly`).
  - ChÆ°a kiá»ƒm thá»­ trá»±c tiáº¿p trÃªn Ä‘iá»‡n thoáº¡i tháº­t (cá»­ chá»‰ cháº¡m Ä‘a Ä‘iá»ƒm, vÃ¹ng an toÃ n tai thá», trÃ¬nh Ä‘á»c mÃ n hÃ¬nh TalkBack/VoiceOver, hiá»‡u nÄƒng WebView).

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-262-unified-zoom` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `e1e2219`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-262-unified-zoom`.

### `SKY-262` â€” Bá» máº·t vÃ  Há»‡ Máº·t Trá»i lÃ  má»™t khá»‘i thá»‘ng nháº¥t
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/unified-zoom.js`, `assets/unified-zoom.css`, `assets/sky-webgl.js`, `index.html`, `sw.js`, `tests/sky-262-unified-zoom.test.mjs`, `docs/verification/sky-262/`.
- **VIá»†C 1 â€” Zoom liá»n máº¡ch (`orbit3d â†” system3d`):**
  - Gom má»i thao tÃ¡c zoom cá»§a `orbit3d` (phÃ­m `+/-`, nÃºt `+/-`, cháº¡m Ä‘Ãºp, lÄƒn chuá»™t, chá»¥m, thanh trÆ°á»£t `v===0`) qua `orbApplyZoom()` vÃ  bá»™ tÃ­ch luá»¹ vÆ°á»£t ngÆ°á»¡ng `1.25Ã—` kÃ¨m chá»‘ng báº­t ngÆ°á»£c (`cooldownMs: 550`, `resetMs: 700`) trong `assets/unified-zoom.js`.
  - Khá»›p cá»¡ hÃ nh tinh trÃªn mÃ n hÃ¬nh báº±ng chia Ä‘Ã´i Ä‘Æ¡n Ä‘iá»‡u 24 bÆ°á»›c (`matchSysDist`/`matchOrbDist`) + `engine.getSystemBodyRadius()` (gá»“m cáº£ cÃ´ng thá»©c háº±ng `RE` cho má»©c `earth` trÆ°á»›c khi `L.earth` dá»±ng xong) vÃ  cá» `f.snapFocus` (`s.snapFocusFrames = 4`) + khoÃ¡ táº¡m `s.seamHoldUntil` (`900ms`) trÃ¡nh lá»‡ch `viewShiftX`.
  - Äá»‹nh tuyáº¿n thÃ´ng minh: `Earth` & `Moon` â†’ `level: "earth"`, máº·t trÄƒng hÃ nh tinh khÃ¡c (`SkyMoons`) â†’ hÃ nh tinh máº¹ trÃªn `level: "solar"` kÃ¨m `moonFocus`, thiÃªn thá»ƒ Há»‡ Máº·t Trá»i â†’ `solar`, thiÃªn thá»ƒ ngoÃ i Há»‡ Máº·t Trá»i (`M31`, `SgrA`, ngoáº¡i hÃ nh tinhâ€¦) â†’ giá»¯ nguyÃªn giá»›i háº¡n cÅ© vÃ  áº©n nÃºt `Galactic`.
  - Lá»“ng áº£nh chuyá»ƒn mÆ°á»£t báº±ng `<canvas id="uz-fade">` tÃ¡i sá»­ dá»¥ng duy nháº¥t (tÃ´n trá»ng `prefers-reduced-motion`).
  - Fix phá»¥ phÃ¡t hiá»‡n qua áº£nh: sá»­a `wLive()` thiáº¿u fallback `"LIVE"` khiáº¿n `#orb-peek-meta` hiá»‡n `"814k km â€¢ undefined"`.
- **VIá»†C 2 â€” NÃºt Chuyá»ƒn Ä‘á»™ng (`Galactic`) thá»‘ng nháº¥t:**
  - Chuyá»ƒn `#orb-btn-motion` vÃ  `#sys-tgl-gal` ra ngoÃ i nhÃ³m gáº­p `Tools`, cÃ¹ng má»™t khe pháº£i trÃªn cáº£ `orbit3d`, `system3d` (`solar` láº«n `earth`): `x=1229, y=151, w=126, h=36` á»Ÿ `1366Ã—768`.
  - Bá» lá»i gá»i `tg("sys-tgl-gal", ...)` trÃ¹ng láº·p lÃ m ghi Ä‘Ã¨ class/tá»¥t chiá»u cao xuá»‘ng `28px`; `uzSyncMotionButtons()` lÃ m chá»§ hoÃ n toÃ n icon SVG, nhÃ£n (`Galactic` / `ThiÃªn hÃ `), tooltip, tráº¡ng thÃ¡i báº­t ngá»c lá»¥c báº£o rÃµ nÃ©t vÃ  Ä‘Ãªm Ä‘á».
  - Báº¥m tá»« `orbit3d` lÆ°u vÃ© quay vá» (`uzTicket`: hÃ nh tinh, gÃ³c nhÃ¬n, khoáº£ng cÃ¡ch, `fxId`, `realtime`, `autoSpin`), má»Ÿ `system3d` + báº­t `setSysMotion(true)` mÃ  **khÃ´ng** tá»± Ä‘á»•i `timeOffsetMin`; báº¥m láº¡i táº¯t vÃ  quay vá» Ä‘Ãºng tráº¡ng thÃ¡i cÅ©. KÃ©o chuá»™t hoáº·c `sysPan` trong `system3d` huá»· ngay `uzTicket` (khÃ´ng giáº­t ngÆ°á»i dÃ¹ng vá»).
- **VIá»†C 3 â€” Dá»n lá»›p phá»§ & Ä‘Ã¡p á»©ng mÃ n hÃ¬nh:**
  - Tá»± áº©n `#guide-offer`, `#orb-hint`, `#sys-hint`, vÃ  toast cÅ© khi qua Ä‘iá»ƒm ná»‘i; thay cÃ¢u toast theo Ä‘Ãºng ngá»¯ cáº£nh (`Earth & Moon â€” true scale`, `Galactic Motion â€” Sun & planets through the Milky Way`).
  - `#toast` nÃ¢ng `z-index: 95` trÃ¡nh bá»‹ `#guide-offer` che, nÃ¢ng trÃªn `- â€– +` trÃªn desktop (`bottom: 192px`), Ä‘Æ°a lÃªn mÃ©p trÃªn trÃªn `384Ã—677` & `773Ã—337`.
  - TrÃªn `773Ã—337` ngang ngáº¯n (`orientation: landscape and max-height: 480px`), bá» khung há»™p `430px`, dÃ¹ng toÃ n chiá»u ngang `100vw`, xáº¿p thanh pháº£i + `#sky-rail-scroll` náº±m ngang Ä‘á»ƒ khÃ´ng cáº¯t nÃºt Ä‘Ãªm Ä‘á» hay `Galactic`.
- **Sá»‘ liá»‡u kiá»ƒm chá»©ng trÃªn GPU tháº­t (`ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 ... D3D11)`):**
  - Sai sá»‘ gÃ³c táº¡i Ä‘iá»ƒm ná»‘i trÃªn cáº£ 6 thiÃªn thá»ƒ: `Earth` `err=0.00%` (`d=7.749`), `Saturn` `err=0.00%` (`d=0.448`), `Mars` `err=0.00%` (`d=0.108`), `Moon` `err=0.00%` (`d=7.749`), `Sun` `err=0.00%` (`d=0.255`), `Pluto` `err=0.00%` (`d=0.068`).
  - Zoom vÃ o láº¡i tá»« `Saturn`: quay vá» `orbit3d/Saturn` (`d=11.51`).
  - VÃ© `Galactic`: `before` (`Saturn`, `22Â°/44Â°`, `d=6.2`, `off=0`) â†’ `during` (`system3d`, `motion=true`, `off=0`) â†’ `after` (`Saturn`, `22Â°/44Â°`, `d=6.2`, `motion=false`). KÃ©o chuá»™t huá»· vÃ©: `afterDragTicket=false`.
  - Chá»‘t ngoÃ i Há»‡ Máº·t Trá»i (`M31`): `motionBtnHidden=true`, zoom ra váº«n giá»¯ `orbit3d`.
  - 5 lÆ°á»£t Ä‘iâ€“vá» liÃªn tá»¥c (`Earth â†’ system3d â†’ galaxy â†’ solar`): heap pháº³ng `[117.3, 117.3, 117.3, 117.3, 117.3] MB`.
  - `ERRORS: 0 []`; video quay tháº­t: `docs/verification/sky-262/sky-262-seamless-zoom.webm` (~13 MB).
- **Pháº£n biá»‡n Ä‘á»™c láº­p (2 agent phá»¥ má»›i):**
  - **Pass #1:** Trung bÃ¬nh tháº¥p (`1.0â€“6.5/10`) do `Earth` lá»‡ch `158%`, nÃºt `Galactic` tá»¥t `36â†’28px` vÃ  biáº¿n máº¥t á»Ÿ má»©c `earth`, `guide-offer`/toast cÅ© Ä‘Ã¨ chá»¯, `773Ã—337` bá»‹ Ä‘Ã³ng khung `430px`. ÄÃ£ sá»­a toÃ n bá»™.
  - **Pass #2:** Äiá»ƒm TB `5.3/10` (desktop `6.1/10`, cao nháº¥t `saturn-seam-04-back-orbit.png` `8.0/10`, `motion-on-from-saturn.png` `7.5/10`). Pass #2 xÃ¡c nháº­n `Galactic` `36px` + Ä‘Ãªm Ä‘á» + `0.00%` + RAM pháº³ng Ä‘áº¡t, nhÆ°ng cÃ²n chá»‰ ra: toast Ä‘Ã¨ `- â€– +`/guide/telemetry, thanh pháº£i `773Ã—337` cáº¯t nÃºt Ä‘Ãªm Ä‘á», vÃ  `moon-zoomout-earth-level.png` trÃ¹ng khung gáº§n chÆ°a lÃ¹i xa. **ÄÃ£ vÃ¡ tiáº¿p sau Pass #2:** nÃ¢ng `#toast` `z-index: 95` (desktop `bottom: 192px`, portrait/landscape `top`), xáº¿p `#sky-rail-scroll` náº±m ngang á»Ÿ `773Ã—337` (Ä‘Ã£ má»Ÿ áº£nh xÃ¡c nháº­n sáº¡ch cáº£ `Galactic`, `Motion`, Ä‘Ãªm Ä‘á», `Tools`), chá»¥p láº¡i `moon-zoomout-earth-level.png` tháº¥y rÃµ vÃ nh quá»¹ Ä‘áº¡o TrÃ¡i Äáº¥tâ€“Máº·t TrÄƒng & cÃ¡c vá»‡ tinh.
- **Verification Gate (`AGENTS.md` Â§7):**
  - `node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/sky-262-unified-zoom.test.mjs`: **39/39 qua**.
  - `node --test tests/*.test.mjs`: **1.108/1.110 qua** (2 lá»—i duy nháº¥t lÃ  CRLF Windows cá»¥c bá»™ trÃªn `tests/packs.test.mjs` cho `assets/packs.json` vÃ  `_headers`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o tháº³ng):**
  - ChÆ°a cháº¡y thÃªm Critic Pass #3 sau lÆ°á»£t vÃ¡ CSS cuá»‘i (`toast` + `#sky-rail-scroll` ngang `773Ã—337`); Ä‘Ã£ tá»± má»Ÿ 6 áº£nh cáº­p nháº­t xÃ¡c nháº­n báº±ng máº¯t.
  - KhÃ¡c biá»‡t engine dá»±ng 3D cÃ³ sáºµn (chÆ°a há»£p nháº¥t shader): hÆ°á»›ng chiáº¿u sÃ¡ng/Ä‘á»™ nghiÃªng vÃ nh Ä‘ai/mÃ¢y giá»¯a `orbit3d` (há»‡ hÃ nh tinh cá»¥c bá»™) vÃ  `system3d` (há»‡ hoÃ ng Ä‘áº¡o) váº«n nháº£y khi lá»“ng má» qua Ä‘iá»ƒm ná»‘i â€” rÃµ nháº¥t á»Ÿ `Earth` (áº¤n Äá»™ cÃ³ Ä‘Ãªm â†’ Ãšc ban ngÃ y sÃ¡ng).
  - Trong `orbit3d` Ä‘Ãªm Ä‘á» (`saturn-orbit-night.png`), Sao Thá»• bá»‡t mÃ u Ä‘á» pháº³ng máº¥t dáº£i mÃ¢y so vá»›i `system3d` Ä‘Ãªm Ä‘á».
  - Chá»“ng nhÃ£n 3D cÃ³ sáºµn á»Ÿ cá»¥m Máº·t TrÄƒng/Sao Thá»• vÃ  vÃ¹ng nhÃ¢n Máº·t Trá»i trong cháº¿ Ä‘á»™ `Galactic`; bottom dock cáº¯t ngáº¯n chá»¯ trÃªn mÃ n háº¹p (`Solar / System â€¢...`, `So...`, `Sat...`).
  - Thanh cÃ´ng cá»¥ tá»‘c Ä‘á»™ quay `10 h 39 min per turn` váº«n hiá»‡n trong `system3d` khi Ä‘ang bÃ¡m Sao Thá»• (tÃ­nh nÄƒng cÃ³ sáºµn cá»§a `body-spin.js`).
  - ChÆ°a kiá»ƒm thá»­ trÃªn Ä‘iá»‡n thoáº¡i tháº­t (chá»¥m 2 ngÃ³n Ä‘a Ä‘iá»ƒm thá»±c táº¿, nÃºt Back pháº§n cá»©ng Android, vÃ¹ng an toÃ n notch, hiá»‡u nÄƒng WebView).

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-261-detail-card` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** KhÃ´ng push, khÃ´ng merge vÃ o `main` (`origin/main` giá»¯ nguyÃªn táº¡i `e1e2219`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-261-detail-card`.

### `SKY-261` â€” LÃ m gá»n tháº» há»“ sÆ¡ thiÃªn thá»ƒ (`#detail-sheet`)
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/detail-card.css`, `assets/detail-card.js`, `index.html`, `sw.js`, `tests/sky-261-detail-card.test.mjs`, `docs/verification/sky-261/`.
- **Ná»™i dung thay Ä‘á»•i:**
  1. **Äáº§u tháº» 2 hÃ ng:** HÃ ng 1 (`.sk-head`) chá»‰ cÃ²n tiÃªu Ä‘á» thiÃªn thá»ƒ (tá»‘i Ä‘a 2 dÃ²ng, hiá»‡n Ä‘á»§, khÃ´ng `"â€¦"`) + nÃºt phÃ³ng to (`.pd-expand-btn` tá»« `SKY-258`) + nÃºt Ä‘Ã³ng (`#btn-close-detail`). HÃ ng 2 (`#det-head-actions`) chá»©a `Du hÃ nh`, `Nghe/Dá»«ng`, `Ká»ƒ chuyá»‡n`, má»—i nÃºt cao **`44px`**.
  2. **TÃªn & `#det-sub`:** áº©n `#det-sub` khi rá»—ng, `"--"`, hoáº·c trÃ¹ng/náº±m trong tiÃªu Ä‘á» (`SkyDetailCard.shouldHideSub()`).
  3. **Gá»™p 3 Ã´ Cáº¥p sÃ¡ng / PhÆ°Æ¡ng vá»‹ / Äá»™ cao** thÃ nh 1 dÃ²ng gá»n khÃ´ng khung (`#det-metrics-line`, giá»¯ nguyÃªn ID `det-mag`, `det-az`, `det-alt`): vÃ­ dá»¥ `"Äá»™ sÃ¡ng 14,6 Â· HÆ°á»›ng 249Â° T Â· Cao -37Â°"` / `"Mag 14.6 Â· Az 249Â° W Â· Alt -37Â°"`. Thiáº¿u trÆ°á»ng nÃ o thÃ¬ áº©n luÃ´n trÆ°á»ng Ä‘Ã³ vÃ  dáº¥u `Â·` thá»«a (khÃ´ng hiá»‡n `"--"`). ThÃªm dÃ²ng giáº£i thÃ­ch táº§m nhÃ¬n ngáº¯n (`#det-vis-hint`) tÃ­nh tá»« sá»‘ tháº­t (`alt < 0`: `"Äang á»Ÿ dÆ°á»›i chÃ¢n trá»i"`, máº¯t thÆ°á»ng / á»‘ng nhÃ²m / kÃ­nh thiÃªn vÄƒn).
  4. **áº¨n háº³n `#det-sound-card`** cho má»i loáº¡i thiÃªn thá»ƒ (`display: none !important` + luÃ´n giá»¯ class `hidden`), váº«n giá»¯ nguyÃªn pháº§n tá»­ trong DOM vÃ¬ test Ä‘á»c `#det-sound-method` vÃ  `#det-sound-badge`. NÃºt `Nghe/Dá»«ng` trÃªn Ä‘áº§u tháº» cháº¡y Ä‘áº§y Ä‘á»§ vÃ  Ä‘á»•i tráº¡ng thÃ¡i `aria-pressed` + `.is-playing`.
  5. **Äá»‹nh dáº¡ng thá»i gian & nhÃ£n:** VI `"Look-back Time:"` â†’ **`"Ãnh sÃ¡ng Ä‘i máº¥t:"`**; thá»i gian dÆ°á»›i ngÃ y viáº¿t `"giÃ¢y"` / `"phÃºt"` / `"giá»"` (`328,7m` â†’ **`"5,5 giá»"`**, `79,4m` â†’ **`"79 phÃºt"`**), giá»¯ nguyÃªn Ä‘á»‹nh dáº¡ng `ly >= 0.001` Ä‘á»ƒ khÃ´ng vá»¡ test hiá»‡n cÃ³.
  6. Há»— trá»£ Ä‘áº§y Ä‘á»§ VI/EN, cháº¿ Ä‘á»™ Ä‘Ãªm Ä‘á» `.night-vision`, vÃ  kÃ©o/Ä‘á»•i cá»¡ tháº» `SKY-258` ká»ƒ cáº£ thu nhá» `320Ã—240`.
- **Kiá»ƒm tra trÃªn RTX 3050 (`ERRORS: 0`, `trunc=false`, `scrollX=false`, `sndCard=false`, `sndMethodDom=true`, `h=[44,44,44]`):**
  - 6 thiÃªn thá»ƒ: `Pluto` (`5,5 giá»`, `Äang á»Ÿ dÆ°á»›i chÃ¢n trá»i` á»Ÿ `1366Ã—768` / `Cáº§n kÃ­nh thiÃªn vÄƒn` á»Ÿ `773Ã—337`), `Betelgeuse` (`Máº¯t thÆ°á»ng tháº¥y rÃµ`), `M31` (`Máº¯t thÆ°á»ng tháº¥y rÃµ`), `Moon` (`1 giÃ¢y`), `SgrA` (há»‘ Ä‘en, tá»± áº©n `mag` thiáº¿u â†’ `"HÆ°á»›ng 212Â° TN Â· Cao -68Â°"`), `TRAPPIST_1e` (ngoáº¡i hÃ nh tinh, `Cáº§n kÃ­nh thiÃªn vÄƒn`).
  - KÃ­ch thÆ°á»›c: `384Ã—677`, `773Ã—337`, `1366Ã—768`, vÃ  khi thu nhá» háº¿t cá»¡ **`320Ã—240`** (trÆ°á»›c: `trunc=true`, `scrollX=true`; sau: `trunc=false`, `scrollX=false`).
  - NÃºt Ã¢m thanh: `"ðŸŽ§ Nghe" (false)` â†’ `"â¹ Dá»«ng" (true)` â†’ `"ðŸŽ§ Nghe" (false)`.
- **Verification Gate (`AGENTS.md` Â§7):**
  - Targeted (`worker`, `mobile/subscription`, `sky-261`, `sky-219`, `cosmic-audio-compass`, `panel-drag`, `sky-223`, `what-if`, `sky-255`): **77/77 qua** (`exit 0`).
  - `node --test tests/*.test.mjs`: **1.108/1.110 qua** (2 lá»—i duy nháº¥t lÃ  CRLF Windows cá»¥c bá»™ trÃªn `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c:**
  - `formatTravelTimesRaw` váº«n giá»¯ nguyÃªn chuá»—i sáºµn cÃ³ cho `ly >= 0.001` (`"2,54M nÄƒm"`, `"44,8B tá»· nÄƒm"` láº·p chá»¯ `M`/`B` vá»›i `tr nÄƒm`/`tá»· nÄƒm` trÃªn `M31`) vÃ¬ test hiá»‡n cÃ³ khoÃ¡ format Ä‘Ã³.
  - á»ž tháº» `M31` (DSO cÃ³ áº£nh gallery), khá»‘i áº£nh `SkyDsoGallery` Ä‘áº©y dÃ²ng thÃ´ng sá»‘ xuá»‘ng dÆ°á»›i pháº§n cuá»™n Ä‘áº§u tiÃªn trÃªn `1366Ã—768`.
  - á»ž `Pluto` tiáº¿ng Viá»‡t, tiÃªu Ä‘á» váº«n ghÃ©p `"Pluto â€” Sao DiÃªm VÆ°Æ¡ng"` do `objTitleWithId()` tá»± ná»‘i mÃ£ ID tiáº¿ng Anh trÆ°á»›c tÃªn tiáº¿ng Viá»‡t.
  - Trong `after-1366x768-sgr-a.png`, tháº» gá»£i Ã½ thao tÃ¡c ná»•i á»Ÿ Ä‘á»‰nh khung 3D chá»“ng nháº¹ lÃªn dÃ²ng tiÃªu Ä‘á» cá»§a `#detail-sheet`.
  - ChÆ°a thá»­ trá»±c tiáº¿p trÃªn Ä‘iá»‡n thoáº¡i tháº­t.

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-263-nebula-soul`

**Luáº­t Git:** TUYá»†T Äá»I KHÃ”NG push, merge hay Ä‘áº©y Ä‘Ã¨ lÃªn `main` (`origin/main` giá»¯ nguyÃªn táº¡i `e1e2219`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-263-nebula-soul`.

### BÆ°á»›c 0 (commit `ea7207a`)
- Tráº£ cáº£ 6 tinh vÃ¢n (`M16`, `M42`, `M1`, `NGC7293`, `NGC3372`, `M20`) vá» Ä‘Æ°á»ng váº½ tá»« áº£nh táº¡i commit `4a59733` trÃªn `assets/dso-render.js`, `assets/nebula/nebula.js`, `assets/starflight/universe.mjs`, `nebula.html`.
- Gá»¡ sáº¡ch `assets/nebula/*.vol` (66 MB), `volumes.json`, `volumetric.mjs`, `tools/models/nebula/build_nebulae.py`, `tests/sky-257-nebula.test.mjs`, vÃ  bá» khá»i `index.html`, `sw.js`, `tools/build-packs.mjs`.

### `SKY-263` â€” Tinh vÃ¢n cÃ³ há»“n (3 lá»›p tá»« áº£nh tháº­t CC BY 4.0)
- **Tá»‡p má»›i/sá»­a:** `tools/nebula/bake_soul.py`, `assets/nebula/soul.js`, `assets/nebula/soul/{M16,M42,M1,NGC7293,NGC3372,M20}-{gas.webp,depth.webp,stars.bin}`, `assets/nebula/CREDITS.md`, `assets/nebula/nebula.js`, `nebula.html`, `assets/dso-render.js`, `assets/starflight/universe.mjs`, `index.html`, `sw.js`, `tests/sky-263-nebula-soul.test.mjs`, `docs/verification/sky-263/`.
- **áº¢nh gá»‘c tháº­t CC BY 4.0:** `M16` (ESA/Webb `weic2216b`), `M1` (ESA/Webb `weic2326a`), `M42` (ESO `eso1723a`), `NGC7293` (ESO `eso0907a`), `NGC3372` (ESO `eso1250a`), `M20` (ESO `eso0930a`). **Tá»•ng dung lÆ°á»£ng cáº£ 6 tinh vÃ¢n: ~2,2 MB** (nháº¹ hÆ¡n ~30Ã— so vá»›i 66 MB `.vol`).
- **Kiáº¿n trÃºc 3 lá»›p (`assets/nebula/soul.js`):**
  1. **KhÃ­ relief 3D mÆ°á»£t:** bÃ¹ phá»‘i cáº£nh tá»« hÆ°á»›ng TrÃ¡i Äáº¥t (`+Z`) Ä‘á»ƒ khá»›p bÃ³ng & mÃ u áº£nh tháº­t; lÃ m mÆ°á»£t cáº¡nh dá»‘c (`vSlope`) vÃ  má» dáº§n sang lá»›p háº¡t khi xoay ngang (`angleFade`) nÃªn khÃ´ng cÃ²n khe xáº¿p bÃ¬a hay tam giÃ¡c nhá»n.
  2. **Háº¡t khÃ­/bá»¥i má»‹n (`175kâ€“210k` PC / `54kâ€“62k` Ä‘iá»‡n thoáº¡i):** láº¥y máº«u táº¥t Ä‘á»‹nh theo CDF Ä‘á»™ sÃ¡ng + biÃªn Sobel (há»c Ã½ tÆ°á»Ÿng `vawe.dev/blog/image-points`, viáº¿t má»›i tá»« Ä‘áº§u); cá»¡ Ä‘iá»ƒm káº¹p máº£nh `1.0â€“2.6 px` (khÃ´ng phÃ¬nh Ä‘á»‘m trÃ²n to khi bay sÃ¡t); tá»± giáº£m `drawRange` khi FPS tá»¥t.
  3. **Sao tháº­t Ä‘a chiá»u sÃ¢u (`NST1`, `3.200` sao tÃ¡ch tá»« áº£nh + `2.400` sao quáº§ng cáº§u 360Â°):** táº¯t há»™p chá»¯ nháº­t sao á»Ÿ 90Â°, che má» sao sau trá»¥ bá»¥i/lÃ n bá»¥i báº±ng `depth.webp` kÃªnh B. ChÆ°a khá»›p Ä‘Æ°á»£c Gaia trá»±c tiáº¿p nÃªn Ä‘Ã¡nh dáº¥u trung thá»±c lÃ  minh hoáº¡.
- **NhÃ£n nguá»“n trung thá»±c:** `"MÃ u vÃ  vÃ¢n khÃ­ tá»« áº£nh tháº­t, chiá»u sÃ¢u minh hoáº¡."` (kÃ¨m giá»¯ cÃ¢u tÆ°Æ¡ng thÃ­ch `tests/nebula.test.mjs`).
- **Kiá»ƒm tra giáº¥y phÃ©p kho tham kháº£o:** `profitelai/space-circle` (MIT, tham kháº£o Ã½ tÆ°á»Ÿng); `km6am/starfield3d` (khÃ´ng rÃµ giáº¥y phÃ©p â€” **khÃ´ng** chÃ©p mÃ£); `AstroTaj91/nebula-relief` & `orion-nebula-3d` (khÃ´ng tÃ¬m tháº¥y cÃ´ng khai â€” **khÃ´ng** chÃ©p mÃ£).
- **Hiá»‡u nÄƒng & lá»—i trÃªn GPU tháº­t (`RTX 3050 D3D11`):** **60 FPS** vá»›i `M16` (`210.000` háº¡t + `5.600` sao), `ERRORS: 0 []`, video bay xuyÃªn `docs/verification/sky-263/M16-flythrough.webm` (~4,1 MB).
- **Pháº£n biá»‡n Ä‘á»™c láº­p:**
  - **Pass #1:** `0/14 >= 8/10` (viá»n cáº¯t báº§u dá»¥c/trÃ²n cá»©ng, mÃ u pháº¥n chÃ¡y sÃ¡ng, vá» `M1`/`NGC7293` tÃ¡ch `()`/`||` á»Ÿ 90Â°, máº·t tam giÃ¡c lá»™ á»Ÿ `M16-closeup`, khung sao chá»¯ nháº­t 90Â°). ÄÃ£ sá»­a toÃ n bá»™.
  - **Pass #2:** `NGC7293-earth-front.png` Ä‘áº¡t **`8,1/10`**, `M42` `7,3`, `M16-closeup` `7,2`, `M1` & `M16-ui` `7,0`. Háº¿t háº³n gÃ³c tam giÃ¡c nhá»n; cÃ²n láº¡i há»™p sao dá»c `M16`/`M20`, cáº¡nh cáº¯t nháº¹ trÃªn `NGC3372`/`M20`/`M1`, vÃ  chÃ¡y sÃ¡ng nháº¹ `NGC3372`/`M20`. **ÄÃ£ vÃ¡ tiáº¿p lÆ°á»£t cuá»‘i** (`extraHalo: 2400`, bo sao trÃ²n theo `min(uHalf.x, uHalf.y)`, viá»n há»¯u cÆ¡ sÃ³ng `nOrg`, háº¡ phÆ¡i sÃ¡ng `NGC3372`/`M20`, tÄƒng máº­t Ä‘á»™ cáº§u ná»‘i lÃµi 3D `0.56` cho `M1`/`NGC7293`) vÃ  má»Ÿ áº£nh xÃ¡c nháº­n báº±ng máº¯t.
- **Verification Gate (`AGENTS.md` Â§7):**
  - `node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/sky-263-nebula-soul.test.mjs`: **37/37 qua**; `tests/nebula.test.mjs` + `sky-263-nebula-soul.test.mjs`: **5/5 qua**.
  - `node --test tests/*.test.mjs`: **1.101/1.104 qua** trÆ°á»›c khi vÃ¡ nhÃ£n `nebula.js` (nay `nebula.test.mjs` Ä‘Ã£ qua, chá»‰ cÃ²n 2 lá»—i CRLF Windows cá»¥c bá»™ trÃªn `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm ci --no-audit --no-fund && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o tháº³ng):**
  - `M42` (`eso1723a`) cÃ²n váº¿t hÃµm/quáº§ng sao xanh á»Ÿ gÃ³c trÃ¡i dÆ°á»›i vÃ  vÃ i cháº¥m vÃ²ng Ä‘á» nhá» do tÃ¡ch sao thuáº§n NumPy khÃ´ng cÃ³ trá»ng sá»‘ ML (`StarNet++`/`nox`).
  - ChÆ°a cháº¡y Ä‘Æ°á»£c `nox` hay `starrem2k13` (mÃ¡y khÃ´ng cÃ³ TensorFlow/PyTorch weights; Ä‘Ã£ dÃ¹ng thuáº­t toÃ¡n sigma-clipping Ä‘a tá»· lá»‡ NumPy tá»± viáº¿t trong Blender 5.3).
  - ChÆ°a Ä‘á»‘i chiáº¿u chÃ©o danh má»¥c sao Gaia DR3 trá»±c tuyáº¿n cho cÃ¡c sao cá»¥ thá»ƒ trong khung `M16`/`M42`; chiá»u sÃ¢u sao hiá»‡n ghi rÃµ lÃ  minh hoáº¡.
  - ChÆ°a cháº¡y Critic Pass #3 sau lÆ°á»£t vÃ¡ viá»n há»¯u cÆ¡/sao trÃ²n 360Â°/phÆ¡i sÃ¡ng cuá»‘i cÃ¹ng (Ä‘Ã£ tá»± má»Ÿ 6 áº£nh kiá»ƒm tra).
  - ChÆ°a thá»­ trÃªn Ä‘iá»‡n thoáº¡i tháº­t (FPS vá»›i `54kâ€“62k` háº¡t, nhiá»‡t, bá»™ nhá»› WebView).

## BÃ n giao ngÃ y 02/01/2027 Â· NhÃ¡nh `feat/sky-259-camera` (CHÆ¯A gá»™p vÃ o `main`)

**Luáº­t Git:** KhÃ´ng push, khÃ´ng merge vÃ o `main` (`origin/main` giá»¯ nguyÃªn táº¡i `aec803c`). Chá»‰ Ä‘áº©y lÃªn `origin/feat/sky-259-camera`.

### VIá»†C 0 â€” Sá»­a test Ä‘á» trÃªn `main` sau `aec803c` (commit `fea0010`)
- Cháº¡y `node --test tests/*.test.mjs` trÃªn `aec803c`: `1.099/1.101` qua, `2` lá»—i:
  1. `tests/packs.test.mjs:61` (`assets/packs.json is up to date`): `assets/lab/ship/data/cfd-checks.json` bá»‹ ghi hash CRLF Windows (`247c6919,1yh`) thay vÃ¬ hash LF trong git (`d260c478,1uk`). ÄÃ£ khÃ´i phá»¥c hash LF á»Ÿ commit riÃªng `fea0010`.
  2. `tests/packs.test.mjs:197`: regex `/\n/` khÃ´ng khá»›p báº£n checkout CRLF cá»¥c bá»™ trÃªn Windows cho `_headers` (blob trong git lÃ  LF; khÃ´ng sá»­a test chá»‰ Ä‘á»ƒ qua).

### VIá»†C 1 â€” `SKY-259`: Giao diá»‡n camera kiá»ƒu iPhone
- **Tá»‡p má»›i/sá»­a chÃ­nh:** `assets/ar-camera.css`, `assets/ar-camera.js`, `index.html`, `sw.js`, `tests/sky-259-camera.test.mjs`, `docs/verification/sky-259/`.
- **TÃ­nh nÄƒng & thiáº¿t káº¿:**
  - Bá»™ icon SVG hÃ¬nh há»c tá»± váº½ Ä‘á»“ng nháº¥t nÃ©t `1.85px` (khÃ´ng tÃ i sáº£n Apple, khÃ´ng emoji): Ä‘Ã³ng (`Ã—`), cÄƒn theo Máº·t Trá»i/TrÄƒng (`cal`, dÃ¹ng chung `calibrateArSunMoon()` vá»›i `#btn-ar-calibrate`), Ä‘áº·t láº¡i (`reset`), Ä‘á»•i camera (`flip`), nÃºt báº­t/táº¯t lá»›p sao `AR` (ngÃ´i sao 4 cÃ¡nh + chÃ²m sao), thumbnail áº£nh vá»«a chá»¥p (`photo`).
  - Bá» thanh chá»¯ `#ar-hint` vÃ  toÃ n bá»™ emoji trong `#ar-bar`, `arCameraHelp()`, `#snap-sheet` (`SNAP_ICONS` Ä‘Æ¡n sáº¯c). Váº«n giá»¯ Ä‘áº§y Ä‘á»§ `aria-label` VI/EN.
  - DÆ°á»›i: giá»¯a lÃ  nÃºt chá»¥p trÃ²n tráº¯ng 72px (vÃ²ng kÃ©p), trÃ¡i lÃ  áº£nh vá»«a chá»¥p (`52px`), pháº£i lÃ  Ä‘á»•i camera (`52px`), phÃ­a trÃªn lÃ  nÃºt `AR` (báº­t sÃ¡ng vÃ ng áº¥m, táº¯t xÃ¡m má»). TrÃªn: trÃ¡i Ä‘Ã³ng, pháº£i cÄƒn Máº·t Trá»i/TrÄƒng + Ä‘áº·t láº¡i. MÃ n ngang ngáº¯n `773Ã—337`: dáº£i 1 cá»™t dá»c sÃ¡t cáº¡nh pháº£i kiá»ƒu iPhone.
  - Khi táº¯t `AR`: áº©n hoÃ n toÃ n `#sky-webgl-canvas` vÃ  `#sky-canvas`; `snapGrab()` chá»¥p Ä‘Ãºng camera vá»›i tá»· lá»‡ khung khá»›p chÃ­nh xÃ¡c viewport (vÃ­ dá»¥ `768Ã—1354` trÃªn `384Ã—677` DPR=2).
  - Báº¥m chá»¥p: chá»›p mÃ n hÃ¬nh nháº¹, rung ngáº¯n `navigator.vibrate(18)`, áº£nh bay vá» Ã´ gÃ³c trÃ¡i; **khÃ´ng** báº­t báº£ng ngay. Cháº¡m Ã´ áº£nh nhá» má»›i má»Ÿ `#snap-sheet`.
  - TÃ´n trá»ng `prefers-reduced-motion`, cháº¿ Ä‘á»™ Ä‘Ãªm Ä‘á» `.night-vision` (tÃ´ng Ä‘á» tráº§m báº£o vá»‡ thá»‹ lá»±c Ä‘Ãªm `#8c1610`/`#b8261d`), vÃ¹ng an toÃ n `env(safe-area-inset-*)`, vÃ¹ng cháº¡m `â‰¥ 44px`, giá»¯ nguyÃªn quyá»n riÃªng tÆ° `isPrivateMySky()` vÃ  cÃ i Ä‘áº·t ghi Ä‘á»‹a Ä‘iá»ƒm cÅ©.
  - **Android WebView save:** `mobile/android/app/src/main/java/app/skywardx/mobile/MainActivity.java` chÆ°a cÃ³ `DownloadListener` hay plugin `MediaStore`, nÃªn `<a download href="blob:...">` khÃ´ng táº£i Ä‘Æ°á»£c trong app Android. `snapSave()` nay phÃ¡t hiá»‡n `SkyARCamera.isNativeAndroid()`, **khÃ´ng** bÃ¡o `"ÄÃ£ lÆ°u áº£nh"` / `"Photo saved"`, lÃ m má» nÃºt `Save` vÃ  hiá»‡n thÃ´ng bÃ¡o trung thá»±c ngay trong `#snap-sheet`.
  - **Hai váº¡ch xanh gáº§n Procyon:** **áº£nh gá»‘c cá»§a chá»§ dá»± Ã¡n khÃ´ng Ä‘Æ°á»£c Ä‘Ã­nh kÃ¨m trong phiÃªn nÃ y**, nÃªn khÃ´ng thá»ƒ soi trá»±c tiáº¿p pixel áº£nh gá»‘c. Tuy nhiÃªn khi kiá»ƒm tra mÃ£ vÃ  áº£nh render `2027-01-02`, phÃ¡t hiá»‡n `drawMeteorsLayer()` (`index.html:15758`) váº½ vá»‡t sao bÄƒng mÃ¹a (Quadrantids Ä‘áº§u thÃ¡ng 1) báº±ng mÃ u xanh ngá»c `#4AC29A` khi `hero.active === true` (tháº¥y trá»±c tiáº¿p trong áº£nh `before-*` vÃ  `after-*` lÆ°á»£t 1). ÄÃ£ lÃ m dá»‹u mÃ u vá»‡t sao bÄƒng sang `#D9F7EE` khi `state.cameraOn === true` Ä‘á»ƒ Ä‘á»¡ giá»‘ng váº¿t xÆ°á»›c xanh trong cháº¿ Ä‘á»™ camera; khÃ´ng káº¿t luáº­n dá»©t Ä‘iá»ƒm thay cho áº£nh gá»‘c chÆ°a Ä‘Æ°á»£c gá»­i.
- **Kiá»ƒm chá»©ng trÃªn GPU tháº­t & Pháº£n biá»‡n Ä‘á»™c láº­p:**
  - WebGL renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)`, `ERRORS: 0`, `layout issues: []` trÃªn cáº£ 4 kÃ­ch thÆ°á»›c `384Ã—677`, `576Ã—1280`, `773Ã—337`, `1366Ã—768`.
  - **Pass #1 (agent phá»¥ má»›i):** `12/13` áº£nh `< 8/10` (`captured-ar-on.jpg`: `8.5/10`). PhÃ¡t hiá»‡n: icon `AR` giá»‘ng biá»ƒu Ä‘á»“, `flip`/`cal` rá»‘i, `#snap-sheet` cÃ²n emoji & viá»n Ä‘en, night-vision quÃ¡ chÃ³i há»“ng cam, toast cáº¯t chá»¯/Ä‘Ã¨ nÃºt nhanh khi tá»« chá»‘i camera, dáº£i ngang `773Ã—337` quÃ¡ rá»™ng. ÄÃ£ sá»­a toÃ n bá»™.
  - **Pass #2 (agent phá»¥ má»›i):** `8/14` áº£nh camera Ä‘áº¡t `8/10`, `5` áº£nh `7/10`, `1` áº£nh `6/10` (TB `7.5/10`), **phÃ¡t hiá»‡n lá»—i P0 Ä‘áº·c táº£ CSS**: `#sky-stage.sk-wide #ar-bar.ar-bar` tháº¯ng `.phone-shell:not(.ar-full) #ar-bar` khiáº¿n `#ar-bar` lá»™ ra trÃªn mÃ n mÃ¡y tÃ­nh khi khÃ´ng má»Ÿ camera (`procyon-2027-01-02.png`). **ÄÃ£ sá»­a ngay sau Pass #2**, khÃ³a cháº·t báº±ng selector Ä‘á»™ Æ°u tiÃªn cao hÆ¡n + unit test + chá»¥p láº¡i xÃ¡c nháº­n `procyon-2027-01-02.png` sáº¡ch hoÃ n toÃ n `#ar-bar`, `"Compass permission denied"` gá»n 1 dÃ²ng, nÃºt `Save` Android má» Ä‘Ãºng nghÄ©a vÃ  toast tá»« chá»‘i camera gá»n 2 dÃ²ng rÃµ rÃ ng.
- **Verification Gate (`AGENTS.md` Â§7):**
  - `node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/sky-259-camera.test.mjs tests/ar-fov.test.mjs tests/my-sky-export.test.mjs`: **47/47 qua**.
  - `node --test tests/*.test.mjs`: **1.103/1.105 qua** (2 lá»—i duy nháº¥t lÃ  CRLF Windows trÃªn `tests/packs.test.mjs`).
  - `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: exit `0`.
  - `cd mobile && npm test && npm run build`: **10/10 qua**, build exit `0`.
- **ChÆ°a kiá»ƒm tra Ä‘Æ°á»£c trÃªn Ä‘iá»‡n thoáº¡i tháº­t & cÃ²n yáº¿u:**
  - ChÆ°a test thá»±c táº¿ trÃªn iPhone / Android tháº­t (notch/tai thá», dynamic island, camera tháº­t trÆ°á»›c/sau, cá»­ chá»‰ chá»¥m 2 ngÃ³n Ä‘a Ä‘iá»ƒm, la bÃ n pháº§n cá»©ng, rung haptic, `requestFullscreen`, vÃ  nÃºt Chia sáº» native trong WebView Android).
  - Giá»¯ `#ar-video` camera trÆ°á»›c **khÃ´ng láº­t gÆ°Æ¡ng** Ä‘á»ƒ khá»›p gÃ³c chiáº¿u sao cá»§a `SkyARFov.facingView`.
  - NÃºt `Save` trong app Android chá»‰ thÃ´ng bÃ¡o rÃµ lÃ  chÆ°a há»— trá»£ táº£i trá»±c tiáº¿p (chÆ°a viáº¿t plugin Java `MediaStore`).
  - Banding nháº¹ trÃªn ná»n trá»i hoÃ ng hÃ´n trÆ¡n cá»§a stream giáº£ láº­p (`captured-ar-off.jpg`) vÃ  chÆ°a tá»± Ä‘á»™ng áº©n nhÃ£n sao phÃ­a sau cÃ¡c nÃºt á»Ÿ mÃ©p (`M47`, `Hydra`, `Î³Â² Vel`, `Adhara`).
  - ChÆ°a cháº¡y thÃªm má»™t lÆ°á»£t pháº£n biá»‡n thá»© 3 sau láº§n vÃ¡ P0 CSS specificity cuá»‘i cÃ¹ng (Ä‘Ã£ tá»± má»Ÿ áº£nh xÃ¡c nháº­n báº±ng máº¯t).

## BÃ n giao ngÃ y 02/01/2027 Â· ÄÃ£ gá»™p Ä‘á»§ vÃ o `main` (`SKY-255`, `SKY-256`, `SKY-257`, `SKY-258`)

Cáº£ hai nhÃ¡nh `feat/sky-255-256-quality` (`427081a`) vÃ  `feat/sky-257-258-nebula-panel` (`68c2404`) Ä‘Ã£ Ä‘Æ°á»£c gá»™p sáº¡ch vÃ o `main` theo yÃªu cáº§u cá»§a chá»§ dá»± Ã¡n (`assets/packs.json` dá»±ng láº¡i Ä‘áº§y Ä‘á»§ cáº£ PBR háº¡m Ä‘á»™i láº«n khá»‘i tinh vÃ¢n `SVL1`).

## Chi tiáº¿t `feat/sky-257-258-nebula-panel` (`SKY-258` + `SKY-257`)

### 1. `SKY-258` â€” PhÃ³ng to / thu nhá» há»™p thoáº¡i há»“ sÆ¡ (commit `07e21cd`)
- **Tá»‡p sá»­a:** `app/ui/panel-drag.js`, `assets/panel-drag.css`, `index.html`, `tests/panel-drag.test.mjs`, `docs/verification/sky-258/`.
- Desktop: kÃ©o 4 cáº¡nh + 4 gÃ³c Ä‘á»•i kÃ­ch thÆ°á»›c (con trá» Ä‘Ãºng hÆ°á»›ng), giá»¯ `min 320Ã—240`, giá»›i háº¡n trong khung mÃ n hÃ¬nh & trÃ¡nh thanh Ä‘iá»u hÆ°á»›ng; phÃ­m mÅ©i tÃªn Ä‘á»•i `16px` (`Shift: 48px`).
- NÃºt phÃ³ng to/thu nhá» cáº¡nh nÃºt Ä‘Ã³ng (`36Ã—36px` desktop, `44Ã—44px` mobile toÃ n mÃ n hÃ¬nh), nhá»› cá»¡ qua `localStorage`, nháº¥p Ä‘Ãºp tiÃªu Ä‘á» Ä‘áº·t láº¡i cá»¡/vá»‹ trÃ­ máº·c Ä‘á»‹nh.
- ÄÃºng VI/EN, khÃ´ng vá»¡ dÃ²ng nÃºt tiÃªu Ä‘á», khÃ´ng cuá»™n ngang, há»— trá»£ cháº¿ Ä‘á»™ Ä‘Ãªm Ä‘á» `.night-vision`.
- ÄÃ£ sá»­a tÆ°Æ¡ng tÃ¡c `sheetManager` (`measure()`/`apply()`) khÃ´ng ghi Ä‘Ã¨ kÃ­ch thÆ°á»›c khi `pdSized === "1"` hoáº·c `.pd-expanded`.
- Kiá»ƒm thá»­ Playwright RTX 3050 (`ERRORS: 0`): `PC_RESIZED 656Ã—288`, `PC_EXPANDED 1350Ã—635`, `PC_RESET 560Ã—547`, `MOB_EXPANDED 384Ã—554` (`bottom=605 < navTop=611`, `scrollX=false`).
- Unit test `tests/panel-drag.test.mjs`: **6/6 qua**.

### 2. `SKY-257` â€” Tinh vÃ¢n 3D thá»ƒ tÃ­ch tháº­t (`SVL1`)
- **Tá»‡p má»›i/sá»­a chÃ­nh:**
  - `assets/nebula/volumetric.mjs`: **má»™t bá»™ raymarcher WebGL2 GLSL3 duy nháº¥t** dÃ¹ng chung cho cáº£ mÃ n hÃ¬nh chÃ­nh (`assets/dso-render.js`), trang Bay vÃ o tinh vÃ¢n (`assets/nebula/nebula.js`, `nebula.html`) vÃ  Starflight (`assets/starflight/universe.mjs`). Há»— trá»£ `Data3DTexture`, táº¯t hoÃ n toÃ n ghÃ©p áº£nh pháº³ng cho 6 tinh vÃ¢n Ä‘Ã£ dá»±ng (cÃ¡c DSO khÃ¡c giá»¯ áº£nh pháº³ng + giá»›i háº¡n gÃ³c xoay), háº¥p thá»¥ bá»¥i Beer-Lambert cho sao 3D náº±m trong khá»‘i khÃ­, cháº¿ Ä‘á»™ Ä‘Ãªm Ä‘á» `uNightVision`, cháº¿ Ä‘á»™ HDR tuyáº¿n tÃ­nh `uLinearOut` cho `FilmKit`, `premultipliedAlpha: true`, vÃ  detail 3-octave domain-warped ridged FBM khi tiáº¿n gáº§n.
  - `tools/models/nebula/build_nebulae.py`: bá»™ dá»±ng 3D thuáº§n NumPy + FFT turbulence `96Â³` cháº¡y trong Blender 5.3.1, xuáº¥t `SVL1` thÃ´ **khÃ´ng `.gz`** á»Ÿ lÆ°á»›i **`144Ã—144Ã—122`** (mÃ¡y tÃ­nh) vÃ  **`68Ã—68Ã—57`** (Ä‘iá»‡n thoáº¡i) kÃ¨m `volumes.json`.
  - `assets/nebula/CREDITS.md`: ghi rÃµ nguá»“n nghiÃªn cá»©u 3D (`McLeod 2015`, `Wen & O'Dell 1995`, `O'Dell 2004`, `Martin 2021`) vÃ  tuyÃªn bá»‘ rÃµ mÃ u Ä‘á»‘i chiáº¿u tá»« áº£nh Ä‘o, **chiá»u sÃ¢u lÃ  mÃ´ hÃ¬nh dá»±ng theo nghiÃªn cá»©u**.
  - `assets/nebula/{M16,M42,M1,NGC7293,NGC3372,M20}.vol` + `-lo.vol` + `volumes.json`:
    - Desktop: `10.13â€“10.14 MB` má»—i tá»‡p (dÆ°á»›i tráº§n `20 MB`).
    - Mobile: `1.07â€“1.08 MB` má»—i tá»‡p (dÆ°á»›i tráº§n `5 MB`).
    - KhÃ´ng cÃ³ tá»‡p `.gz`.
  - `index.html`, `nebula.html`, `sw.js`, `tools/build-packs.mjs`, `assets/packs.json`, `tests/sky-257-nebula.test.mjs`, `docs/verification/sky-257/`.
- **GPU & Hiá»‡u nÄƒng (RTX 3050 tháº­t, `1366Ã—768`, `144Ã—144Ã—122`):**
  - GPU: `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)` (khÃ´ng pháº£i SwiftShader).
  - `M16`: idle `6.46 ms` (`154.9 fps`), rotating `6.70 ms` (`149.2 fps`).
  - `M42`: idle `5.07 ms` (`197.4 fps`), rotating `5.13 ms` (`195.1 fps`).
  - `M1`: idle `3.05 ms` (`328.1 fps`), rotating `2.82 ms` (`354.8 fps`).
  - `NGC7293`: idle `3.34 ms` (`299.3 fps`), rotating `2.99 ms` (`335.0 fps`).
  - `NGC3372`: idle `5.13 ms` (`195.0 fps`), rotating `4.95 ms` (`202.1 fps`).
  - `M20`: idle `5.66 ms` (`176.7 fps`), rotating `5.54 ms` (`180.5 fps`).
  - Táº¥t cáº£ vÆ°á»£t xa ngÆ°á»¡ng `â‰¥ 45 fps` khi xoay vÃ  `â‰¥ 60 fps` khi Ä‘á»©ng yÃªn.
- **ÄÃ¡nh giÃ¡ Ä‘á»™c láº­p (2 lÆ°á»£t agent phá»¥ má»›i khÃ³ tÃ­nh, 16 áº£nh `docs/verification/sky-257/`):**
  - **Pass #1:** trung bÃ¬nh **`2.22 / 10`** (`0/16 â‰¥ 8/10`). PhÃ¡t hiá»‡n: máº·t cáº¯t pháº³ng `front_clear` á»Ÿ `M16`, viá»n trá»©ng ellipsoid, `uLinearOut` nhÃ¢n `0.55` lÃ m xá»‰n live view, sá»c `ign`, `M1` Ä‘áº·c cam-xÃ¡m, UI mobile che giá»¯a `M16`.
  - **Pass #2 (sau khi dá»±ng láº¡i `144Ã—144Ã—122` + sá»­a shader + sá»­a UI mobile):** tÄƒng lÃªn **`3.41 / 10`** (`0/16 â‰¥ 8/10`; cao nháº¥t **`5.5/10`** trÃªn `NGC 7293`, `M16-turntable-36` **`4.5/10`** xÃ¡c nháº­n 3D tháº­t 360Â° khÃ´ng cÃ²n máº·t cáº¯t pháº³ng hay viá»n há»™p, khung hÃ¬nh live sáº¡ch HUD vÃ  háº¿t sá»c `ign`).
- **Verification Gate (`AGENTS.md` Â§7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/panel-drag.test.mjs` + `tests/sky-257-nebula.test.mjs`: **10/10 qua**.
  - `tests/nebula.test.mjs`: khÃ´i phá»¥c cá»¥m `"Chiá»u sÃ¢u lÃ  dá»±ng thÃªm"` trong `assets/nebula/nebula.js` Ä‘á»ƒ khá»›p test.
  - `tests/*.test.mjs`: **1.097/1.099 qua** (trÆ°á»›c khi sá»­a 1 dÃ²ng `nebula.js`; 1 lá»—i cÃ²n láº¡i lÃ  regex EOL `\n` CRLF Windows trÃªn `_headers` trong `tests/packs.test.mjs`).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: exit 0; `node tools/build-packs.mjs`: exit 0.

### Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (bÃ¡o cÃ¡o trung thá»±c)
- **Cháº¥t lÆ°á»£ng nghá»‡ thuáº­t chÆ°a Ä‘áº¡t má»©c phim/báº£o tÃ ng (`0/16 â‰¥ 8/10` á»Ÿ Pass #2):**
  - `M1` (`1.5â€“2.0/10`): cÃ¡c sá»£i filament táº¡o tá»« 64 Ä‘oáº¡n capsule cÃ²n thÃ´/dÃ y kiá»ƒu á»‘ng nhá»±a mÃ u cam-xanh lÃ¡ quanh quáº£ cáº§u cyan, chÆ°a ra máº¡ng tÆ¡ máº£nh Rayleigh-Taylor nhÆ° áº£nh SITELLE/Hubble.
  - `NGC3372` (`2.0â€“2.5/10`) vÃ  `M42` (`2.5â€“3.0/10`): hÃ¬nh khá»‘i cÃ²n má»m kiá»ƒu bÃ´ng gÃ²n, thiáº¿u vÃ¡ch bá»¥i sáº¯c nÃ©t, há»‘c Keyhole/Fish's Mouth tá»‘i sÃ¢u vÃ  cá»¥m sao xanh dÃ y.
  - `M16` (`3.5â€“4.5/10`): cáº¥u trÃºc 3 trá»¥ Ä‘Ãºng Ä‘á»™ sÃ¢u 3D McLeod 2015 á»Ÿ cáº£ 36 gÃ³c, nhÆ°ng cÃ²n má» á»Ÿ zoom 200%/FLY 8â€“12, halo xanh hÆ¡i trÆ¡n vÃ  trá»¥ thiáº¿u lÃµi bá»¥i sáº«m + viá»n vÃ ng máº£nh sáº¯c.
  - `M20` (`3.0â€“3.5/10`): cÃ¡c vá»‡t bá»¥i chia ba cÃ²n máº£nh/nhÃ²e vÃ  Ä‘Ã¡m mÃ¢y xanh phÃ­a trÃªn hÆ¡i Ä‘á»u.
  - `NGC7293` (`5.5/10`, Ä‘áº¹p nháº¥t bá»™): lÃµi trong, sao lÃ¹n tráº¯ng vÃ  vÃ²ng cam nhÃ¬n tá»‘t nhÆ°ng vÃ¢n cÃ²n vá»‡t má» hÆ°á»›ng tÃ¢m thay vÃ¬ Ä‘áº§u knot sáº¯c cáº¡nh.
  - TrÃªn mobile `384Ã—677`, tháº» tiÃªu Ä‘á» thu gá»n phÃ­a dÆ°á»›i váº«n che pháº§n Ä‘Ã¡y phÃ¢n tá»­ cá»§a `M16`.
- **ChÆ°a kiá»ƒm tra Ä‘Æ°á»£c:**
  - ChÆ°a test trÃªn **Ä‘iá»‡n thoáº¡i váº­t lÃ½** (FPS, nhiá»‡t, cáº£m á»©ng, bá»™ nhá»› VRAM khi táº£i `-lo.vol`).
  - ChÆ°a cháº¡y láº¡i `cd mobile && npm test && npm run build` trong worktree má»›i vÃ¬ `mobile/node_modules` chÆ°a Ä‘Æ°á»£c cÃ i Ä‘áº·t cá»¥c bá»™ táº¡i worktree nÃ y.
  - ChÆ°a chá»¥p kiá»ƒm chá»©ng trá»±c tiáº¿p tinh vÃ¢n SVL1 trong luá»“ng bay tháº­t cá»§a `starflight.html` (chá»‰ kiá»ƒm chá»©ng offline `capture-sky257.mjs` vÃ  live `nebula.html` á»Ÿ 4 cá»¡ mÃ n hÃ¬nh).
## Chi tiáº¿t `feat/sky-255-256-quality` (`SKY-255` + `SKY-256`)

### Chuá»—i commit trÃªn `feat/sky-255-256-quality`
- `d2f51ce` â€” **SKY-255**: lÃ m gá»n báº£ng `#cockpit-route-sheet` ("Chá»n Ä‘iá»ƒm Ä‘áº¿n" / "XÃ¡c nháº­n chuyáº¿n bay") vá»›i CSS/JS tÃ¡ch riÃªng (`assets/cockpit-route-sheet.css`, `assets/cockpit-route-sheet.js`), thÃªm vÃ o `sw.js`, test `tests/sky-255-route-sheet.test.mjs` (**2/2 qua**). Máº·c Ä‘á»‹nh chá»‰ cÃ³ tiÃªu Ä‘á»/Ä‘Ã³ng, dÃ²ng Tá»«/Tá»›i + Äá»•i, 2 gá»£i Ã½ (`Máº·t TrÄƒng`, `Sao Há»a`), 1 dÃ²ng gá»n `"9,55 AU Â· Ãnh sÃ¡ng 79 phÃºt Â· Voyager 3 nÄƒm"` (bá» `"79,4m"`, bá» `"Dá»± kiáº¿n táº¯t"`), `"TÃ¹y chá»n thÃªm"` thu gá»n, `ðŸš€ Du hÃ nh` + `Chá»‰ chá»n`, vÃ  liÃªn káº¿t `"Bay tÃ u khÃ´ng gian â†’"`. Chá»¯ `>=13px`, vÃ¹ng cháº¡m `>=44px`, **khÃ´ng cuá»™n ngang/dá»c á»Ÿ `384Ã—677`** (`scrollH = clientH = 560`), há»— trá»£ Ä‘áº§y Ä‘á»§ VI/EN vÃ  cháº¿ Ä‘á»™ Ä‘Ãªm Ä‘á» (`night-vision`). áº¢nh trÆ°á»›c/sau: `docs/verification/sky-255/`.
- Commit káº¿ tiáº¿p â€” **SKY-256**: dá»±ng láº¡i hoÃ n toÃ n 4 con tÃ u nhÃ¬n tá»« ngoÃ i trong **Blender 5.3.1** (`tools/models/starflight/fleet_hq_parts.py`, `tools/models/starflight/fleet_hq.py`) dá»±a trÃªn tÃ i liá»‡u cÃ´ng khai NASA/ESA (Orion/ESM, ISS HRS/PVTCS, gáº¡ch nhiá»‡t TPS, á»‘ng xáº£ RS-25; ghi nguá»“n táº¡i `assets/starflight/CREDITS.md`), khÃ´ng vÃ¡ cÃ´ng thá»©c `fleet.py` cÅ©, khÃ´ng logo hÃ£ng tháº­t.
  - **Äá»‹nh dáº¡ng & ngÃ¢n sÃ¡ch má»›i** (`assets/starflight/fleet/`, gzipped GLB `.skm` Ä‘á»§ UV `[0,1]`, mÃ£ lá»›p váº­t liá»‡u `0..9` trong `COLOR_0.a`, kÃ¨m 3 báº£n Ä‘á»“ WebP nÆ°á»›ng BVH: `-nm.webp`, `-ao.webp`, `-rm.webp` vÃ  báº£n `-lo` cho Ä‘iá»‡n thoáº¡i):
    - `pelagos`: desktop **64.288 tam giÃ¡c / 1,54 MB** (< 300k / 12 MB) | mobile **47.280 / 1,07 MB** (< 60k / 3 MB).
    - `nautilus`: desktop **44.344 / 1,13 MB** | mobile **35.560 / 0,82 MB**.
    - `mobula`: desktop **44.612 / 1,15 MB** | mobile **34.740 / 0,81 MB**.
    - `elytra`: desktop **19.896 / 0,65 MB** | mobile **16.720 / 0,47 MB** (cÃ³ thÃªm `omsEngines` trong `rig.json`).
  - **Dá»±ng hÃ¬nh & hiá»ƒn thá»‹ (`exterior.mjs`, `fleet-catalog.js`, `bridge.css`):** Shader GGX PBR, láº¥y máº«u normal/AO/roughness/heat, Ã¡nh pháº£n chiáº¿u báº§u trá»i + Ã¡nh háº¯t hÃ nh tinh máº·t tá»‘i, ACES filmic, specular AA `1.15`, há»ng á»‘ng xáº£ rá»—ng tá»‘i sÃ¢u khi nghá»‰ (khÃ´ng cÃ²n Ä‘Ä©a xanh pháº³ng), luá»“ng phá»¥t chÃ¢n khÃ´ng ná»Ÿ ra khi Ä‘áº©y kÃ¨m Ä‘Æ°á»ng cong ga mÅ© vÃ  Mach-shock, MLI vÃ ng Kapton nhÄƒn Ä‘a táº§ng há»¯u cÆ¡, gáº¡ch TPS Ä‘en nhÃ¡m, 5 váº­t liá»‡u chá»n sáºµn (`titanium`, `steel`, `carbon`, `ceramic`, `akasha` xÃ  cá»« Fresnel), á»‘ng kÃ­nh telephoto `36Â°` cÃ¢n khung hÃ¬nh `384Ã—677` / `773Ã—337` / `1366Ã—768` / `1871Ã—897`, áº©n `#reticle` khi xem ngoÃ i tÃ u, rÃºt gá»n `#radio` trÃªn mÃ n ngang tháº¥p `<500px` (`white-space:nowrap`).
  - Cáº­p nháº­t `tests/nemo.test.mjs` khá»›p há»£p Ä‘á»“ng UV/maps/ngÃ¢n sÃ¡ch má»›i (giá»¯ nguyÃªn toÃ n bá»™ test), cáº­p nháº­t `assets/packs.json`.

### Kiá»ƒm chá»©ng thá»±c táº¿ trÃªn pháº§n cá»©ng
- **WebGL2 GPU xÃ¡c nháº­n:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)` (khÃ´ng pháº£i SwiftShader).
- **Hiá»‡u nÄƒng riÃªng lá»›p tÃ u `pelagos` á»Ÿ `1366Ã—768` (RTX 3050, 120 khung):** v1 `1,696 ms` (~590 fps), v2 `2,956 ms` (~338 fps), v3 **`3,390 ms` (~295 fps)**, **0 lá»—i WebGL (`ERRORS: 0`)**.
- **Quy trÃ¬nh kiá»ƒm duyá»‡t:**
  1. Duyá»‡t 8 gÃ³c Ä‘áº¥t sÃ©t (`clay-<id>-*.png`) + cáº­n cáº£nh lÃ²ng á»‘ng xáº£ trÆ°á»›c khi nÆ°á»›ng báº£n Ä‘á»“ (phÃ¡t hiá»‡n vÃ  sá»­a náº¯p pháº³ng bá»‹t miá»‡ng á»‘ng xáº£, khá»›p vÃ²ng rá»i, xuyÃªn giáº±ng táº£n nhiá»‡t, vÃ¡ch trÃ²n thá»«a dÆ°á»›i bá»¥ng `elytra`, thanh chÃ©o thá»«a `mobula`).
  2. **Critic Pass #1** (agent phá»¥ má»›i): trung bÃ¬nh tháº¥p hÆ¡n chuáº©n 8/10 â†’ Ä‘Ã£ sá»­a toÃ n bá»™ 5 nhÃ³m lá»—i chÃ­nh (lá»­a + Ä‘Æ°á»ng cong ga, MLI háº¿t sá»c, vÃ¡ch sau 48 cáº¡nh + á»‘ng dáº«n, `elytra` vÃ¡ch nÃ¢ng dáº¹t + `omsEngines`, `mobula` nacelle + cÃ¡nh dihedral, tÃ¡ch 5 váº­t liá»‡u, khung hÃ¬nh `773Ã—337`).
  3. **Critic Pass #2** (agent phá»¥ má»›i, blind v2): Ä‘iá»ƒm trung bÃ¬nh **5,57 / 10** (`live-starflight-1366x768.png` vÃ  `1871x897.png` cao nháº¥t **7,5 / 10**, **0/15 â‰¥ 8/10**). ÄÃ£ tiáº¿p tá»¥c **Pass #3** sá»­a cÃ¡c lá»—i cá»¥ thá»ƒ: bá» váº¿t cáº¯t "hÃ m cÃ¡ máº­p" dÆ°á»›i cáº±m `mobula`, Ä‘Æ°a kÃ­nh lÃ¡i `elytra` nhÃ´ rÃµ khá»i máº·t dá»‘c, lÃ m dÃ y kiá»ng 3 chÃ¢n cháº£o Äƒng-ten, sá»­a dáº¥u `pitch` cho `Top 3/4`, Ä‘á»•i `5mats` sang gÃ³c trÆ°á»›c 3/4 Ä‘á»ƒ tháº¥y toÃ n thÃ¢n Ä‘á»•i váº­t liá»‡u, lÃ m dá»‹u rÃ¬a lá»­a lÃ´ng vÅ© & bá» quáº£ cáº§u tráº¯ng miá»‡ng á»‘ng xáº£, thÃªm Ä‘á»™ sÃ¢u lÃ²ng á»‘ng xáº£ nghá»‰, sá»­a wrap nÃºt `Show map` á»Ÿ `773Ã—337`.
- **Verification Gate (`AGENTS.md` Â§7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/*.test.mjs`: **1.092 / 1.094 qua** (2 lá»—i duy nháº¥t Ä‘á»u cÃ³ sáºµn tá»« baseline trÆ°á»›c khi sá»­a: CRLF Windows trÃªn `cfd-checks.json` & regex `\n` trÃªn `_headers` trong `tests/packs.test.mjs`).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: exit 0.
  - `mobile`: `npm.cmd test` **10/10 qua**, `npm.cmd run build` exit 0 (cáº£nh bÃ¡o `SKYWARD_API_ORIGIN is not set`).

### Chá»— cÃ²n yáº¿u & chÆ°a kiá»ƒm tra Ä‘Æ°á»£c (trung thá»±c)
- **Äiá»ƒm chuyÃªn gia:** Sau Pass #3 mÃ¬nh Ä‘Ã£ tá»± kiá»ƒm láº¡i cÃ¡c áº£nh v3 chÃ­nh nhÆ°ng **chÆ°a cháº¡y thÃªm Critic Pass #3**; báº£n v2 bá»‹ Critic Pass #2 cháº¥m trung bÃ¬nh **5,57/10** (0/15 áº£nh â‰¥ 8/10) nÃªn váº«n chÆ°a Ä‘áº¡t má»©c CGI Ä‘iá»‡n áº£nh/NASA photorealistic:
  - `pbr-elytra-zoom.png` (92% thrust): lÃ²ng á»‘ng xáº£ chÃ­nh cÃ²n hÆ¡i sÃ¡ng tráº¯ng Ä‘á»u khi nhÃ¬n chÃ©o vÃ o vÃ¬ dáº£i `smoothstep(8.7, 6.85, vP.z)` chÆ°a chuáº©n hÃ³a theo chiá»u dÃ i riÃªng cá»§a `elytra` (`z_exit = 7.85`).
  - Náº¯p bá»¥ng TPS cá»§a `elytra` vÃ  sÆ°á»n cong `mobula`/`nautilus` váº«n dÃ¹ng ghÃ©p khá»‘i hÃ¬nh há»c cá»©ng, chÆ°a cÃ³ chi tiáº¿t Ä‘Æ°á»ng á»‘ng/bÆ¡m/piston vi mÃ´ nhÆ° phim Hollywood.
  - á»ž `773Ã—337` vÃ  `384Ã—677` live, giao diá»‡n HUD vÃ  `ASTRA` váº«n chiáº¿m nhiá»u diá»‡n tÃ­ch dá»c, chevron mÅ©i tÃªn vÃ ng Ä‘Ã´i khi náº±m sÃ¡t thÃ¢n tÃ u, vÃ  cÃ¡nh táº£n nhiá»‡t nhÃ¬n gáº§n cáº¡nh váº«n hÆ¡i rÄƒng cÆ°a.
  - `pbr-pelagos-zoom.png` / `strip-pelagos-24frames.png`: lÃºc chÃ¡y 92â€“100% luá»“ng phá»¥t cÃ²n hÆ¡i Ä‘á»u tay, chÆ°a cÃ³ nhiá»…u háº¡t khÃ­ Ä‘á»™ng phá»©c táº¡p.
- **ChÆ°a kiá»ƒm tra Ä‘Æ°á»£c:** ChÆ°a test trÃªn **Ä‘iá»‡n thoáº¡i váº­t lÃ½** (FPS, nhiá»‡t, cáº£m á»©ng, pin); chÆ°a cháº¡y láº¡i trá»n bá»™ 164 E2E `app.e2e.mjs` (Ä‘Ã£ test toÃ n bá»™ unit test + build + kiá»ƒm tra `starflight.html` 4 cá»¡ + `lab.html` trá»±c tiáº¿p); chÆ°a chá»¥p riÃªng mÃ n phÃ³ng Point Nemo Ä‘ang cháº¡y (chá»‰ xÃ¡c minh `lab.html` load sáº¡ch vÃ  `fleet-catalog.js` tÆ°Æ¡ng thÃ­ch).

## BÃ n giao ngÃ y 01/01/2027 Â· nhÃ¡nh `feat/sky-253-254-flight-view` (HoÃ n táº¥t GÃ³i A â†’ F)

**Chá»‰ Ä‘áº©y nhÃ¡nh `feat/sky-253-254-flight-view`, khÃ´ng Ä‘áº©y `main`** (`origin/main` giá»¯ nguyÃªn `835a6d1`).

### Chuá»—i commit trÃªn `feat/sky-253-254-flight-view`
- `49a8c80` â€” káº¿ hoáº¡ch SKY-253/254.
- `98733b6` / `835a6d1` â€” **GÃ³i A + B (`SKY-253`)**: chuyá»ƒn `#cameras` ra ngoÃ i footer vá»›i popover responsive (`>=44Ã—44px`).
- `fb60b00` â€” **GÃ³i C (`SKY-254` báº£n thÃ´)**: `passage.mjs` 2 lá»›p váº½, hÆ°á»›ng trÃ´i tháº­t, vÃ¹ng khÃ´ng gian, hÃ nh tinh bay ngang, cháº¿ Ä‘á»™ Äiá»‡n áº£nh/Thá»±c táº¿.
- `c6f9985` â€” **GÃ³i D (`SKY-254` báº£n Ä‘áº¹p)**: `tools/models/starflight/rocks.py` + 8 máº«u Blender 5.3.1 (6 tiá»ƒu hÃ nh tinh: `bennu`, `ryugu`, `itokawa`, `eros`, `ida`, `mathilde`; 2 nhÃ¢n sao chá»•i: `comet_67p`, `comet_hartley`), 3 má»©c LOD (`20.000 / 5.000 / 1.200` tam giÃ¡c), báº£n Ä‘á»“ normal/AO kiá»ƒu cube-atlas `3Ã—2` (tá»•ng mÃ¡y tÃ­nh **3,10 MB** / tráº§n 6 MB; Ä‘iá»‡n thoáº¡i **0,79 MB** / tráº§n 1,5 MB), táº£i lÆ°á»i qua `SkyPacks.fetch` + `createImageBitmap(flipY)` (khÃ´ng dÃ¹ng `blob:`), sao chá»•i hai Ä‘uÃ´i váº­t lÃ½ (ion tháº³ng ngÆ°á»£c hÆ°á»›ng Máº·t Trá»i, bá»¥i cong theo tiáº¿p tuyáº¿n quá»¹ Ä‘áº¡o Ä‘á»™c láº­p hÆ°á»›ng bay tÃ u), `chaseCameraRig()` tá»± Ä‘á»•i gÃ³c `tail â†’ flank â†’ bow` (nhÆ°á»ng ngay khi kÃ©o, chá» 8 giÃ¢y má»›i cháº¡y láº¡i), lá»­a Ä‘á»™ng cÆ¡ theo lá»±c Ä‘áº©y thá»±c kÃ¨m rung nháº¹ khi tÄƒng lá»±c.
- `a6fd2cc` â€” **GÃ³i E (bá»‘n con tÃ u)**: nÃ¢ng cáº¥p `tools/models/starflight/fleet.py` + `assets/starflight/exterior.mjs` (giá»¯ nguyÃªn dÃ¡ng vÃ  tá»a Ä‘á»™ Ä‘á»™ng cÆ¡ trong `rig.json`), thÃªm khe táº¥m vá» khÃ´ng Ä‘á»u, cá»­a khoang ghÃ©p ná»‘i cÃ³ cá»• kim loáº¡i & Ä‘Ã¨n bÃ¡o, cáº£m biáº¿n quang há»c, Äƒng-ten, cá»¥m RCS, cá»­a cÃ ng/Ä‘á»‡m háº¡ cÃ¡nh, lÃ²ng á»‘ng xáº£ nhiá»u lá»›p gá»‘m-kim loáº¡i + váº¿t nhiá»‡t Ä‘uÃ´i; 8 lá»›p váº­t liá»‡u phÃ¢n biá»‡t rÃµ (`0, 1, 2, 20, 21, 22, 23, 24`) vÃ  5 váº­t liá»‡u chá»n sáºµn (`titanium`, `steel`, `carbon`, `ceramic`, `akasha`); báº£n nháº¹ `-lo.skm` cho Ä‘iá»‡n thoáº¡i (`elytra 7.724t / lo 4.588t`, `nautilus 15.664t / lo 8.036t`, `mobula 15.888t / lo 8.036t`, `pelagos 21.832t / lo 12.108t` sau tinh chá»‰nh GÃ³i F).
- **GÃ³i F (Ruthless Visual Critic + lÆ°á»£t Ä‘Ã¡nh bÃ³ng cuá»‘i)**:
  - Subagent `Ruthless Visual Critic` soÃ¡t toÃ n bá»™ áº£nh `docs/verification/sky-254/` (vÃ  ngá»¯ cáº£nh `sky-253`), nÃªu cÃ¡c lá»—i P0/P1: vá»‡t bá»¥i quÃ¡ máº£nh khÃ³ tháº¥y hÆ°á»›ng bay, Ä‘Ã¡ trong suá»‘t lá»™ sao & cáº¯t ngang vÃ²i phun khi stage gáº§n, bÃ³ng há»‘ AO quÃ¡ gáº¯t/máº·t trÆ¡n Ä‘áº¥t sÃ©t, Ä‘uÃ´i sao chá»•i viá»n cá»©ng & sá»c váº±n, `#watch` Ä‘Ã¨ Ä‘uÃ´i tÃ u á»Ÿ desktop vÃ  joystick Ä‘Ã¨ tÃ u á»Ÿ `384x677`/`773x337`, glow Ä‘á»™ng cÆ¡ chÃ³i lÃ²a, Akasha sá»c ngá»±a váº±n MoirÃ©, tia sÃ¡ng tráº¯ng máº£nh dá»c sÆ°á»n, vÃ²ng Pelagos chÆ°a cÃ³ cá»• ngÃ m & khe xanh lá»™, chá»¥p nháº§m Mars thay vÃ¬ Saturn, áº£nh crop Ä‘Ã¡ há»¥t khung.
  - ÄÃ£ sá»­a trá»±c tiáº¿p trong `passage.mjs`, `exterior.mjs`, `nacre.mjs`, `fleet.py` (tÄƒng Ä‘á»™ rÃµ & gradient áº¥mâ†’láº¡nh cá»§a vá»‡t bá»¥i; Ä‘á»•i váº­t liá»‡u Ä‘Ã¡ sang Ä‘áº·c `transparent: false` + dither fade + micro-bump Ä‘Ã¡ bá»¥i 3D + nÃ¢ng sÃ n `directAO` trong há»‘ giá»¯ máº·t tá»‘i `0.015` khÃ´ng Ã¡nh xanh giáº£; Ä‘uÃ´i sao chá»•i Fresnel má»m khÃ´ng sá»c váº±n; thu gá»n glow `4.8Ã—` & má» gá»‘c lá»­a; lÃ m dá»‹u Akasha + `fwidth` damping; lÃ m má»‹n vÃ²ng Pelagos & thÃªm cá»• ngÃ m tá»‘i `TILE = 24`; lÃ¹i/dá»‹ch camera thoÃ¡ng `#watch` vÃ  hoÃ n toÃ n sáº¡ch trÃªn `384x677` & `773x337`; dá»n 15 áº£nh cÅ©/há»¥t khung).
  - Sá»­a 2 chá»— Ä‘á»“ng bá»™ kiá»ƒm thá»­: `exterior.mjs` chá»‰ fallback `-lo.skm â†’ .skm` khi HTTP khÃ´ng `ok` (khÃ´ng nuá»‘t lá»—i há»ng byte); `tests/e2e/app.e2e.mjs` (`SKY-188` dÃ¹ng `pelagos*.skm` trÃªn mÃ n cáº£m á»©ng `844x390`; `SKY-254` chá» `rocksReady` + 1 vÃ²ng warmup `#cabin/#external` trÆ°á»›c snapshot bá»™ nhá»› 50 láº§n báº­t/táº¯t).

### Kiá»ƒm chá»©ng cuá»‘i (GÃ³i F)
- **WebGL2 GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)`.
- **Hiá»‡u nÄƒng RTX 3050 (`1366x768`, 120 khung):**
  - Cháº¡y ráº£nh (10 Ä‘Ã¡ Blender `lod0:2, lod1:2, lod2:6`): **60,0 fps (`16,67 ms`)**, `passageMeanMs = 0,149 ms`, `p95 = 0,3 ms`, `max = 0,4 ms` (tháº¥p xa ngÆ°á»¡ng 3 ms).
  - LÆ°á»£t cháº¡y sau Ä‘Ã¡nh bÃ³ng (khi CPU Ä‘ang táº£i náº·ng song song vá»›i E2E SwiftShader & unit suite): `passageMeanMs = 0,19 ms`, `p95 = 0,5 ms`, `max = 1,0 ms` (`19,9 fps` do táº£i CPU song song).
- **Bá»™ nhá»› (50 láº§n báº­t/táº¯t):** `101/55 â†’ 101/55` (GÃ³i D) vÃ  `311/43 â†’ 311/43` (GÃ³i F) â€” **0 rÃ² rá»‰**.
- **Má»Ÿ NgoÃ i tÃ u khi máº¥t máº¡ng:** `197` tá»‡p cached, `rocksReady = true`, 0 lá»—i thiáº¿u tÃ i nguyÃªn, 0 `pageerror` (404 duy nháº¥t lÃ  `/api/session` trÃªn server tÄ©nh).
- **Verification Gate (`AGENTS.md` Â§7):**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/*.test.mjs`: **1.091/1.092 qua** (lá»—i duy nháº¥t lÃ  regex `\n` CRLF Windows trÃªn `_headers` trong `tests/packs.test.mjs`; test hash `assets/packs.json` **qua**).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: exit 0.
  - `mobile`: `npm.cmd test` **10/10 qua**, `npm.cmd run build` exit 0 (thiáº¿u `SKYWARD_API_ORIGIN` cá»¥c bá»™).
- **E2E má»¥c tiÃªu (`tests/e2e/app.e2e.mjs`):** `SKY-188` **qua** (`59,4 s`), `SKY-253` **qua** (`310,7 s`), `SKY-254` **qua** (`70,4 s`).

### áº¢nh & dáº£i khung hÃ¬nh chÃ­nh (`docs/verification/sky-254/`)
- Bay & so sÃ¡nh hÆ°á»›ng trÃ´i: `f-moon-accel-titanium.png`, `f-strip-24-accel.png`, `f-moon-brake.png`, `f-strip-24-brake.png`, `f-autocam-{tail,flank,bow}.png`.
- Responsive sáº¡ch UI: `f-mobile-384x677.png`, `f-short-773x337.png`.
- Saturn tháº­t & sao chá»•i hai Ä‘uÃ´i: `f-saturn-flyby.png`, `f-saturn-realistic.png`, `f-comet_67p.png`, `f-comet_hartley.png`.
- 6 tiá»ƒu hÃ nh tinh cÃ³ náº¯ng: `f-rock-{bennu,ryugu,itokawa,eros,ida,mathilde}.png`.
- 4 tÃ u & 5 váº­t liá»‡u & Lab: `e-ship-{nautilus,mobula,pelagos}.png`, `e-mat-{titanium,steel,carbon,ceramic,akasha}.png`, `f-pelagos-akasha-soft.png`, `f-ship-elytra-lab.png`, `e-lab-launch.png`.

### Chá»— yáº¿u vÃ  chÆ°a kiá»ƒm tra Ä‘Æ°á»£c
- **ChÆ°a kiá»ƒm tra trÃªn Ä‘iá»‡n thoáº¡i váº­t lÃ½** (FPS, nhiá»‡t Ä‘á»™, cáº£m á»©ng tháº­t).
- ChÆ°a cháº¡y láº¡i toÃ n bá»™ 164 bÃ i e2e sau GÃ³i F (Ä‘Ã£ cháº¡y `SKY-188`, `SKY-253`, `SKY-254`).
- `tests/packs.test.mjs` váº«n cÃ²n 1 lá»—i kiá»ƒm tra EOL `\n` trÃªn `_headers` khi checkout Windows CRLF.
- Má»™t sá»‘ má»¥c P2 nhá» tá»« critic (icon thanh nav `lab.html` hÆ¡i cháº­t á»Ÿ `1366px`, rÃ£nh sá»‘ng lÆ°ng `Elytra` hÆ¡i sÃ¢u, váº«n cÃ²n vÃ i háº¡t bá»¥i má» trong áº£nh tÄ©nh náº¿u khÃ´ng xem á»Ÿ tá»‘c Ä‘á»™ cao/dáº£i khung).

### Lá»‡nh tiáº¿p theo
- Äá»c ká»¹ `docs/verification/sky-254/` vÃ  review PR/nhÃ¡nh `feat/sky-253-254-flight-view` trÆ°á»›c khi quyáº¿t Ä‘á»‹nh gá»™p vÃ o `main`.

## BÃ n giao ngÃ y 01/01/2027 Â· nhÃ¡nh `feat/sky-253-254-flight-view` (GÃ³i C â€” SKY-254 báº£n thÃ´)

Gá»‘c nhÃ¡nh hiá»‡n táº¡i: `835a6d1` (Ä‘Ã£ gá»™p `origin/main` gá»“m GÃ³i A/B `SKY-253` + commit bot `c273af3`). **Chá»‰ Ä‘áº©y nhÃ¡nh `feat/sky-253-254-flight-view`, khÃ´ng Ä‘áº©y `main`.**

### ÄÃ£ lÃ m (GÃ³i C â€” SKY-254 báº£n thÃ´)
- **Tá»‡p má»›i:** `assets/starflight/passage.mjs` (thuáº§n + bá»™ dá»±ng 3D hai lá»›p) vÃ  `tests/starflight-passage.test.mjs`.
- **Ná»‘i tá»‘i thiá»ƒu:** `assets/starflight/exterior.mjs`, `assets/starflight/main.mjs`, `assets/starflight/bridge.css`, `starflight.html`, `assets/packs.json` (chá»‰ chÃ¨n Ä‘Æ°á»ng dáº«n `assets/starflight/passage.mjs` vÃ o `flight-common.code`; **khÃ´ng** cháº¡y `build-packs.mjs` trÃªn Windows Ä‘á»ƒ giá»¯ nguyÃªn hash LF cá»§a CI Linux), `tests/e2e/app.e2e.mjs`.
- Chá»‰ váº½ á»Ÿ gÃ³c `NgoÃ i tÃ u`, khÃ´ng Ä‘á»•i `ship`, `course`, `journey`, Ä‘á»“ng há»“, báº£n lÆ°u hay Ä‘á»“ng bá»™.
- HÆ°á»›ng trÃ´i láº¥y tá»« hÆ°á»›ng di chuyá»ƒn tháº­t Ä‘á»•i sang há»‡ tÃ u (khÃ´ng láº¥y theo mÅ©i tÃ u): tÄƒng tá»‘c `rise` â†’ `+Z` (mÅ©i â†’ Ä‘uÃ´i); hÃ£m `fall` (bay Ä‘uÃ´i trÆ°á»›c) â†’ `-Z` (Ä‘uÃ´i â†’ mÅ©i). TÃ u Ä‘á»©ng yÃªn hoáº·c á»Ÿ quá»¹ Ä‘áº¡o tháº¥p â†’ `visualSpeed = 0`.
- Tá»‘c Ä‘á»™ trÃ´i trÃªn hÃ¬nh theo hÃ m `log` cÃ³ tráº§n, lÃ m mÆ°á»£t theo thá»i gian. Giáº£m chuyá»ƒn Ä‘á»™ng (`prefers-reduced-motion`): khÃ´ng kÃ©o vá»‡t, Ã­t váº­t hÆ¡n, trÃ´i cháº­m.
- Hai lá»›p váº½: **xa** (`farCam`, sau `view.draw` vÃ  trÆ°á»›c tÃ u) cho hÃ nh tinh/sao bay ngang & sao chá»•i; **gáº§n** (gáº¯n vÃ o scene & depth buffer cá»§a tÃ u trong `exterior.mjs`) cho bá»¥i instancing (má»m biÃªn dá»c/ngang báº±ng `smoothstep`) & Ä‘Ã¡/váº­t bÄƒng.
- Theo vÃ¹ng: `â‰¤ 50 au` (bá»¥i, Ä‘Ã¡, sao chá»•i Ä‘uÃ´i ngÆ°á»£c hÆ°á»›ng Máº·t Trá»i), `50â€“121,6 au` (bá»¥i, Ã­t váº­t bÄƒng), `> 121,6 au` (bá»¥i ráº¥t thÆ°a, sao bay ngang tá»« `star:`). VÆ°á»£t `0,3 c` á»Ÿ cháº¿ Ä‘á»™ `"nhÆ° máº¯t tháº¥y"`: áº©n Ä‘Ã¡/váº­t bÄƒng/sao chá»•i. **KhÃ´ng váº½ sao bÄƒng ngoÃ i khÃ´ng gian.**
- HÃ nh tinh bay ngang tá»« má»‘c `orbit:*`: má»—i láº§n 1 váº­t, 8â€“12 giÃ¢y, dÃ¹ng áº£nh `assets/planets`, Ã¡nh sÃ¡ng theo Máº·t Trá»i; bá» qua nÆ¡i Ä‘i, nÆ¡i Ä‘áº¿n, váº­t tháº­t rá»™ng `> 1Â°`, vÃ  cÃ¡c má»‘c Ä‘Ã£ vÆ°á»£t qua khi má»Ÿ láº¡i chuyáº¿n bay giá»¯a chá»«ng (Ä‘Ã£ kiá»ƒm chá»©ng trÃªn Proxima 1,27 nÄƒm Ã¡nh sÃ¡ng khÃ´ng cÃ²n Neptune cÅ©).
- NÃºt `"NgoÃ i tÃ u: Äiá»‡n áº£nh / Thá»±c táº¿"` trong `#settings` (máº·c Ä‘á»‹nh Äiá»‡n áº£nh, nhá»› qua `skyward_passage_mode`), giáº£i thÃ­ch ngáº¯n ngay dÆ°á»›i nÃºt vÃ  trong `#sources` (khÃ´ng Ä‘áº·t chÃº thÃ­ch Ä‘Ã¨ lÃªn cáº£nh theo SKY-219).
- ÄÆ°á»ng Ä‘i má»i váº­t Ä‘Æ°á»£c kiá»ƒm tra trÃ¡nh vÃ¹ng an toÃ n quanh tÃ u (`SHIP_SAFE_R = 11.5`) vÃ  camera (`CAM_SAFE_R = 7.5`). PRNG cÃ³ háº¡t giá»‘ng (`mulberry32`), cÃ³ `window.__passage` khi `debug=1`.

### Kiá»ƒm chá»©ng GÃ³i C
- **Äo trÃªn RTX 3050 (`1366x768`, 120 khung):** `passageMeanMs = 0.213 ms`, `passageP95Ms = 0.6 ms`, `passageMaxMs = 1.6 ms` (tháº¥p hÆ¡n nhiá»u má»©c tráº§n 3 ms). LÆ°u Ã½ trung bÃ¬nh cáº£ khung á»Ÿ Chromium headless lÃ  `30 fps` (`33.32 ms`) do chi phÃ­ render báº§u trá»i/háº­u ká»³ cÃ³ sáºµn cá»§a `heavens.mjs`/`kit.js`, khÃ´ng pháº£i do `passage.mjs`.
- **Bá»™ nhá»› (táº¯t/má»Ÿ 50 láº§n):** `293 geometries / 25 textures` trÆ°á»›c vÃ  sau â€” **0 rÃ² rá»‰**.
- **Ba chuyáº¿n & dáº£i 24 khung hÃ¬nh** trong `docs/verification/sky-254/`: `moon-accel.png`, `moon-accel-zoom200.png`, `strip-24-moon-accel.png`, `moon-brake.png`, `strip-24-moon-brake.png`, `saturn-flyby.png`, `saturn-realistic.png`, `strip-24-saturn-flyby.png`, `proxima-relativistic.png`. ÄÃ£ kiá»ƒm chá»©ng Mars lÃªn rÃµ vá»›i Ä‘Æ°á»ng phÃ¢n chia sÃ¡ng tá»‘i mÆ°á»£t á»Ÿ `strip-24-saturn-flyby.png`, `MOON_RISE drift = +Z`, `MOON_BRAKE drift = -Z`, `PROXIMA zone = interstellar, rel = true, dust = 9, rocks = 0, comets = 0, flyby = null`.
- **Tests & Gate:**
  - `worker/test/account.test.mjs`: **24/24 qua**.
  - `mobile/subscription.test.mjs`: **10/10 qua**.
  - `tests/starflight-passage.test.mjs`: **7/7 qua**.
  - `tests/*.test.mjs`: **1.087/1.089 qua** (2 lá»—i duy nháº¥t váº«n lÃ  CRLF Windows á»Ÿ `tests/packs.test.mjs`; `flight-common.code` khá»›p `buildPacks()`).
  - `tools/lint_stories.js`: `lint ok`; `tools/check_location_data.js`: `OK`; `tools/build-site.mjs`: ok; `mobile` `npm test && npm run build`: **10/10 qua**, build ok.
  - E2E má»¥c tiÃªu: `SKY-188` **qua**, `SKY-253` **qua**, `SKY-254` **qua** (62 s).

### Chá»— yáº¿u vÃ  chÆ°a kiá»ƒm tra Ä‘Æ°á»£c
- HÃ¬nh Ä‘Ã¡ hiá»‡n lÃ  báº£n thÃ´ thá»§ tá»¥c (GÃ³i D sáº½ thay báº±ng 6 thiÃªn tháº¡ch + 2 nhÃ¢n sao chá»•i dá»±ng tá»« Blender).
- ÄuÃ´i sao chá»•i hiá»‡n cÃ²n lÃ  hÃ¬nh nÃ³n Ä‘Æ¡n giáº£n, báº£n Ä‘áº¹p sáº½ lÃ m á»Ÿ GÃ³i D.
- ChÆ°a cÃ³ Ä‘iá»‡n thoáº¡i tháº­t Ä‘á»ƒ kiá»ƒm tra FPS/nhiá»‡t/cáº£m á»©ng (chá»‰ Ä‘o trÃªn PC RTX 3050 vÃ  Chromium giáº£ láº­p).
- ChÆ°a Ä‘o riÃªng tá»‘c Ä‘á»™ khung hÃ¬nh toÃ n trang (30 fps trong headless Chromium á»Ÿ `1366x768`) trÃªn trÃ¬nh duyá»‡t thÆ°á»ng cÃ³ vsync 60 Hz.

### Viá»‡c tiáº¿p theo
- **Dá»ªNG chá» Claude soÃ¡t GÃ³i C (kÃ¨m dáº£i 24 khung hÃ¬nh).** Sau khi duyá»‡t sáº½ báº¯t Ä‘áº§u GÃ³i D (`tools/models/starflight/rocks.py` â€” thiÃªn tháº¡ch & sao chá»•i Blender báº£n Ä‘áº¹p).

## BÃ n giao ngÃ y 01/01/2027 Â· nhÃ¡nh `feat/sky-253-254-flight-view` (GÃ³i A + GÃ³i B)

Worktree riÃªng: `skywardX-sky-253-254` (tá»« `origin/main` @ `4a59733`). Commit káº¿ hoáº¡ch: `49a8c80` (`docs/superpowers/plans/2027-01-01-sky-253-254-flight-view.md`). KhÃ´ng Ä‘áº©y lÃªn `main`, khÃ´ng Ä‘áº©y Ä‘Ã¨.

### GÃ³i A â€” Hiá»‡n tráº¡ng
- **WebGL2 GPU xÃ¡c nháº­n:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 (0x00002584) Direct3D11 vs_5_0 ps_5_0, D3D11)` (GPU pháº§n cá»©ng RTX 3050, khÃ´ng pháº£i SwiftShader).
- **áº¢nh trÆ°á»›c:** 12 áº£nh `before-{384x677,773x337,1366x768,1871x897}-{cabin,external,clear}.png` trong `docs/verification/sky-253/`.
- **Baseline `tests/e2e/app.e2e.mjs` (3 shard trÃªn `origin/main` nguyÃªn báº£n `4a59733`):** **164 bÃ i â€” 129 qua, 34 lá»—i, 1 huá»·** (`SKY-241` quÃ¡ háº¡n 900 s dÆ°á»›i táº£i 3 shard song song).
  - Shard 1/3: 55 bÃ i (41 qua, 14 lá»—i). Shard 2/3: 55 bÃ i (41 qua, 13 lá»—i, 1 huá»·). Shard 3/3: 54 bÃ i (47 qua, 7 lá»—i).
  - Danh sÃ¡ch cÅ© Ä‘Ã£ biáº¿t cÃ²n lá»—i: `SKY-046`, `SKY-053`, `SKY-055`, `SKY-059`, `SKY-061`, `SKY-066`, `SKY-069`, `SKY-076`, `SKY-078`, `SKY-080`, `SKY-095â€¦100`, `SKY-101â€¦106`, `SKY-112`, `SKY-119`, `SKY-122`, `SKY-129`, `SKY-131`, `SKY-134`, `SKY-136`, `SKY-137`, `SKY-161`, `SKY-166`, `SKY-168`, `SKY-170` (Ã—2), `SKY-176`, `SKY-177`, `SKY-178`, `SKY-185`. (Ghi chÃº: `SKY-188`, `SKY-192`, `SKY-193`, `SKY-145` Ä‘Ã£ **qua** trÃªn ná»n nÃ y.)
  - 5 lá»—i ná»n bá»• sung trÃªn báº£n `main`/mÃ´i trÆ°á»ng Windows:
    1. `SKY-230` (`chart, watch and log` dÃ²ng 6129) á»Ÿ `773x337`: `['#viewMode']` lá»—i do `footer` cháº¡m `#watch`.
    2. `SKY-234` (`watch fades` dÃ²ng 6431) á»Ÿ `773x337`: `meets(footer, #watch)` tráº£ `true` (cÃ¹ng nguyÃªn nhÃ¢n).
    3. `SKY-230` (`real voyage` dÃ²ng ~5947): quÃ¡ háº¡n 150 s chá» `[data-id="Mars"]` hiá»ƒn thá»‹.
    4. `SKY-239` (dÃ²ng 7301) & `SKY-242` (`workshop`, dÃ²ng 7366): lá»‡ch hash SHA-256 trÃªn `assets/lab/ship/data/cfd-checks.json` do checkout CRLF trÃªn Windows.
    5. `SKY-241` (`one sky of measured stars`): quÃ¡ háº¡n 900 s (huá»·) khi cháº¡y 3 shard song song.

### GÃ³i B â€” SKY-253 (nÃºt gÃ³c nhÃ¬n)
- Tá»‡p sá»­a: `starflight.html`, `assets/starflight/bridge.css`, `assets/starflight/main.mjs`, `tests/e2e/app.e2e.mjs`.
- Chuyá»ƒn `#cameras` tá»« `#settings` ra ngay trÃªn hÃ ng nÃºt trong `<footer>` (khÃ´ng cÃ²n báº£n sao trong menu); giá»¯ nguyÃªn id `cabin`, `external`, `clear`, hÃ m `switchView()` vÃ  phÃ­m `C`.
- MÃ n rá»™ng (`>=640px` vÃ  `>=500px`): 3 nÃºt liá»n nhau cÃ³ icon hai tÃ´ng vÃ  chá»¯, nÃºt Ä‘ang dÃ¹ng cÃ³ `aria-pressed="true"`. MÃ n háº¹p hoáº·c tháº¥p (`<640px` hoáº·c `<500px`): 1 nÃºt `#cameraPick`, cháº¡m má»Ÿ 3 lá»±a chá»n (cá»™t dá»c trÃªn mÃ n háº¹p `<640px`, hÃ ng ngang trÃªn mÃ n ngang tháº¥p `>=640px & <500px` Ä‘á»ƒ trÃ¡nh tháº» ASTRA `#radio`); Ä‘Ã³ng báº±ng cháº¡m ngoÃ i, `Esc` (khÃ´ng má»Ÿ `#settings`), hoáº·c `window.SkyBack.back()`; vÃ¹ng cháº¡m `>=44Ã—44px`.
- DÃ¹ng Ä‘Æ°á»£c khi lÃ¡i tay, Ä‘ang bay vÃ  quá»¹ Ä‘áº¡o tháº¥p; áº©n khi phÃ³ng (`body.launching`), khi nháº£y (`body.jumping`), á»Ÿ cháº¿ Ä‘á»™ Ngáº¯m (`body.observe`) vÃ  khi xem liÃªn káº¿t chia sáº» quá»¹ Ä‘áº¡o (`body.orbit-preview`).
- Chá»n `NgoÃ i tÃ u` khi máº«u chÆ°a táº£i: `#external` (vÃ  `#cameraPick`) hiá»‡n `aria-busy="true"`, giá»¯ `aria-pressed="false"` (khÃ´ng hiá»‡n nhÆ° Ä‘Ã£ chuyá»ƒn xong). Táº£i lá»—i thÃ¬ vá» khoang lÃ¡i vÃ  giá»¯ thÃ´ng bÃ¡o hiá»‡n cÃ³.
- Nhá»› lá»±a chá»n báº±ng `localStorage` (`skyward_voyage_camera`); liÃªn káº¿t chia sáº» quá»¹ Ä‘áº¡o khÃ´ng bá»‹ áº£nh hÆ°á»Ÿng.
- `#instruments` chá»‰ hiá»‡n á»Ÿ `NgoÃ i tÃ u` vÃ  `ToÃ n kÃ­nh` (`data-view` trÃªn `body`), Ä‘á»‹nh vá»‹ theo `var(--dock,48px)` (cÃ¹ng `#progress`, `#helm`, `#low` trÃªn mÃ n háº¹p) Ä‘á»ƒ khÃ´ng chá»“ng cá»¥m nÃºt hay `#paceBar`. Äá»“ng thá»i giá»›i háº¡n chiá»u rá»™ng `footer` cáº¡nh `#watch`/`#low` trÃªn mÃ n ngang `<500px` (Ä‘Ã£ háº¿t lá»—i chá»“ng `footer` â†” `#watch` á»Ÿ `773x337` cá»§a `SKY-230` vÃ  `SKY-234`).
- áº¢nh trÆ°á»›c vÃ  sau (26 áº£nh, gá»“m 2 áº£nh popover): `docs/verification/sky-253/`.

### Kiá»ƒm chá»©ng
- `node --test worker/test/account.test.mjs`: **24/24 qua**.
- `node --test mobile/subscription.test.mjs`: **10/10 qua**.
- `node --test tests/*.test.mjs`: **1.080/1.082 qua** (2 lá»—i Ä‘á»u á»Ÿ `tests/packs.test.mjs` do Windows CRLF trÃªn `assets/packs.json` vÃ  regex `\n` trong `_headers`; cá»‘ Ã½ khÃ´ng cháº¡y `tools/build-packs.mjs` Ä‘á»ƒ khÃ´ng ghi Ä‘Ã¨ hash LF cá»§a CI Linux).
- `node tools/lint_stories.js`: `lint ok`; `node tools/check_location_data.js`: `OK`; `node tools/build-site.mjs`: xong (exit 0).
- `cd mobile && npm test && npm run build`: **10/10 qua**, build ok (thiáº¿u `SKYWARD_API_ORIGIN` cá»¥c bá»™ nÃªn báº£n dá»±ng thá»­ khÃ´ng báº­t Ä‘Äƒng nháº­p/pháº£n há»“i).
- E2E má»¥c tiÃªu: `SKY-188` **qua** (Ä‘Ã£ cáº­p nháº­t theo vá»‹ trÃ­ má»›i trong footer qua `#cameraPick` á»Ÿ `844x390`), `SKY-246` (shared lunar view) **qua**, `SKY-253` **qua** (4 cá»¡ mÃ n hÃ¬nh, phÃ­m `C`/`Esc`/`SkyBack`, cháº¡m ngoÃ i, loading `aria-busy`/lá»—i táº£i, lÆ°u qua reload, nháº£y, Ä‘ang bay + `#paceBar`, Ngáº¯m).
- `SKY-230: chart` vÃ  `SKY-234: the watch fades` Ä‘Ã£ **qua** á»Ÿ `384x677` vÃ  `773x337`, nhÆ°ng váº«n dá»«ng á»Ÿ `1366x768` do hÃ nh vi tá»± thu gá»n `#watch` cÃ³ sáºµn tá»« SKY-244 (`assets/starflight/main.mjs` dÃ²ng ~950) lÃ m áº©n `#viewMode`/`#lookBack`/`#lookGoal` bÃªn trong tháº» Ä‘ang thu gá»n.

### Chá»— yáº¿u vÃ  chÆ°a kiá»ƒm tra Ä‘Æ°á»£c
- ChÆ°a thá»­ cáº£m á»©ng tháº­t trÃªn Ä‘iá»‡n thoáº¡i váº­t lÃ½ (chá»‰ thá»­ Chromium giáº£ láº­p cáº£m á»©ng).
- ChÆ°a cháº¡y láº¡i toÃ n bá»™ 164 bÃ i e2e sau sá»­a (chá»‰ cháº¡y nhÃ³m starflight má»¥c tiÃªu á»Ÿ trÃªn).
- ChÆ°a cÃ³ bÃ i e2e riÃªng cho viá»‡c báº¥m Ä‘á»•i gÃ³c nhÃ¬n khi Ä‘ang á»Ÿ quá»¹ Ä‘áº¡o tháº¥p trÃªn máº¡ng tháº­t (Ä‘Ã£ kiá»ƒm CSS/logic khÃ´ng áº©n `#cameras` á»Ÿ `body.orbiting` vÃ  giá»¯ nguyÃªn `SKY-246`).

### Viá»‡c tiáº¿p theo
- **Dá»ªNG chá» Claude soÃ¡t GÃ³i A + GÃ³i B.** Sau khi duyá»‡t má»›i báº¯t Ä‘áº§u GÃ³i C (`assets/starflight/passage.mjs` â€” SKY-254 báº£n thÃ´).

## BÃ n giao ngÃ y 01/01/2027 Â· nhÃ¡nh `ccr-ecab452b-iac2fb`

Chá»§ dá»± Ã¡n yÃªu cáº§u Ä‘Æ°a lÃªn `main` khi xong háº¿t. ChÆ°a Ä‘á»§ Ä‘iá»u kiá»‡n. CÃ¡c pháº§n tá»« â€œTiáº¿n Ä‘á»™ sau khi tiáº¿p nháº­nâ€ trá»Ÿ xuá»‘ng lÃ  lá»‹ch sá»­, gá»“m cáº£ nhá»¯ng nháº­n Ä‘á»‹nh Ä‘Ã£ Ä‘Æ°á»£c thay tháº¿.

### ÄÃ£ kiá»ƒm tra

- SKY-243 (`a8ddf18`) tÄƒng sÃ¡ng trong khoang khi khÃ´ng cÃ³ náº¯ng vÃ  giáº£m pháº£n chiáº¿u trÃªn kÃ­nh. Cáº§n kiá»ƒm tra láº¡i chÃ¢n táº¥m che vÃ  viá»n mÃ n hÃ¬nh.
- SKY-244 (`9157bde`, `1375491`) phÃ³ng Ä‘áº§u vÃ  cuá»‘i Ä‘Æ°á»ng bay. Khi háº¡ tháº¥p, hai mÃ n hÃ¬nh láº¥y Ä‘á»™ cao tá»« báº£ng quá»¹ Ä‘áº¡o. áº¢nh `docs/verification/sky-247/crater-view.jpg` cho tháº¥y cáº£ hai ghi 100 km.
- SKY-246 (`470ccb5`) chia sáº» báº£n Ä‘á»“ vÃ  quá»¹ Ä‘áº¡o, xem ADR-007. ÄÃ£ kiá»ƒm tra Sao Má»™c, tháº» M31 rá»“i má»Ÿ láº¡i trong phiÃªn má»›i vÃ  quá»¹ Ä‘áº¡o Máº·t TrÄƒng cÃ³ báº£n lÆ°u tá»« trÆ°á»›c.
- SKY-247 (`ffd1577`, `2f27e66`, `70396f5`) giáº£m táº£i khi khung hÃ¬nh liÃªn tá»¥c quÃ¡ cháº­m, xá»­ lÃ½ tá»‘i Ä‘a bá»‘n máº£nh trong 2 ms vÃ  nhÆ°á»ng thá»i gian khi Ä‘á»£i giáº£i mÃ£. Thá»­ riÃªng 1366 Ã— 768 tá»« gáº§n Máº·t TrÄƒng, váº½ máº£nh Ä‘áº§u sau 3,2 giÃ¢y, táº£i Ä‘á»§ sau 123,3 giÃ¢y. Giá»¯ háº¡n 300 giÃ¢y. ÄÃ¢y lÃ  láº§n Ä‘o riÃªng trÃªn SwiftShader, chÆ°a cháº¡y háº¿t SKY-240. Xem phÆ°Æ¡ng phÃ¡p trong `docs/verification/sky-247`.
- SKY-247 cÅ©ng thÃªm gá»£i Ã½ cho láº§n Ä‘áº§u má»Ÿ tá»« nÃºt TÃ u bay khi chÆ°a cÃ³ Ä‘Ã­ch. Chromium 384 Ã— 677 Ä‘Ã£ má»Ÿ báº£n Ä‘á»“, nháº£y tá»›i Máº·t TrÄƒng, xuá»‘ng quá»¹ Ä‘áº¡o vÃ  chá»n Copernicus. LiÃªn káº¿t tá»« nÃºt Chia sáº» má»Ÿ Ä‘Ãºng gÃ³c, thá»i gian vÃ  Ä‘á»™ cao trÃªn phiÃªn nháº­n. KhÃ´ng thay Ä‘á»•i hai báº£n lÆ°u cá»§a phiÃªn nháº­n. DÃ¹ng mÃ¡y chá»§ cá»¥c bá»™ vÃ  giáº£ láº­p dá»‹ch vá»¥ chia sáº».
- SKY-248 (`438890f`) xem ADR-008 vÃ  áº£nh trong `docs/verification/sky-248`. ÄÃ£ kiá»ƒm tra cáº£ hai gÃ³c nhÃ¬n vÃ  nhÃ£n á»Ÿ 773 Ã— 337. Cáº§n kiá»ƒm tra thÃªm Ä‘oáº¡n chuyá»ƒn cáº£nh tá»« Äiá»ƒm Nemo, gÃ³c nhÃ¬n tháº­t trÃªn cÃ¡c hÃ nh tinh cÃ²n láº¡i vÃ  cÃ¡c tÃ u lá»›n.
- SKY-249 (`311a4ef`) 20 biá»ƒu tÆ°á»£ng dÃ¹ng chung. ÄÃ£ kiá»ƒm tra 13 má»¥c trong menu tiáº¿ng Viá»‡t á»Ÿ 384 Ã— 817.
- SKY-251 (`57fd147`, `bd42c24`) phÃ¢n biá»‡t nÃºt TrÃªn tÃ u vÃ  Bay xuyÃªn qua. NhÃ£n Ä‘á»•i phÃ­a khi qua cá»­a. Tinh chá»‰nh mÃ u sÆ¡ Ä‘á»“, kÃ­ch cá»¡ dá»c vÃ  khá»­ rÄƒng cÆ°a á»Ÿ viá»n. BÃ i 1366 Ã— 768 cháº¡y riÃªng Ä‘Ã£ qua trÆ°á»›c lÆ°á»£t chá»‰nh mÃ u. áº¢nh sÆ¡ Ä‘á»“ vÃ  viá»n má»›i á»Ÿ 384 Ã— 677 trong `docs/verification/sky-251`.

### XÃ¡c minh vÃ  viá»‡c tiáº¿p theo

- `node --test --test-concurrency=2 tests/*.test.mjs worker/test/*.test.mjs mobile/subscription.test.mjs` qua 1.155 bÃ i, sau Ä‘Ã³ cháº¡y láº¡i nhÃ³m 106 bÃ i liÃªn quan sau chá»‰nh tÃªn Ä‘á»‹a danh. KhÃ´ng cá»™ng hai sá»‘ nÃ y. ÄÃ£ cháº¡y láº¡i dá»±ng gÃ³i, lint chuyá»‡n ká»ƒ, kiá»ƒm tra Ä‘á»‹a Ä‘iá»ƒm, build trang, test vÃ  build mobile. Thiáº¿u `SKYWARD_API_ORIGIN` khi dá»±ng cá»¥c bá»™ nÃªn chÆ°a kiá»ƒm tra Ä‘Äƒng nháº­p vÃ  pháº£n há»“i.
- Cháº¡y tiáº¿p `node --test --test-name-pattern="SKY-240: down" tests/e2e/app.e2e.mjs` trÃªn Chromium cÃ³ WebGL2, riÃªng vá»›i cÃ¡c bÃ i dá»±ng hÃ¬nh khÃ¡c. Xem `assets/starflight/orbit.mjs:112` vÃ  `assets/starflight/flyover.mjs:149` náº¿u tÃªn miá»‡ng há»‘ khÃ¡c vá»‹ trÃ­. Kiá»ƒm tra cáº£ bá»™ trÃ¬nh duyá»‡t, Ä‘áº·c biá»‡t danh sÃ¡ch cÅ© bÃªn dÆ°á»›i. ChÆ°a biáº¿t sá»‘ lá»—i cÃ²n láº¡i trÃªn báº£n nÃ y.
- SKY-250 cÃ²n thiáº¿u bá»™ dá»¯ liá»‡u khÃ­ SPH trong `assets/films/data/hd/tide-*`. CÃ´ng cá»¥ `tools/films/bake-tide.py` cÃ³ trong repo, pháº§n hiá»ƒn thá»‹ `assets/lab/tide.js:221` váº«n dÃ¹ng cÃ¡ch váº½ khÃ­ hiá»‡n táº¡i. SKY-251 cÃ²n báº§u trá»i xa vÃ  xem chuyá»ƒn Ä‘á»™ng liÃªn tiáº¿p. SKY-245 cáº§n xem dáº£i khung hÃ¬nh bÆ°á»›c nháº£y. Cáº§n lÆ°á»£t Ä‘Ã¡nh giÃ¡ hÃ¬nh áº£nh cuá»‘i vÃ  thá»­ thiáº¿t bá»‹ Android tháº­t.
- Khi Ä‘á»§ Ä‘iá»u kiá»‡n, láº¥y láº¡i `origin/main` Ä‘á»ƒ giá»¯ dá»¯ liá»‡u cáº­p nháº­t tá»± Ä‘á»™ng, kiá»ƒm tra trÃªn báº£n gá»™p trÆ°á»›c khi Ä‘Æ°a lÃªn trang tháº­t. KhÃ´ng Ä‘áº©y Ä‘Ã¨.

## Tiáº¿n Ä‘á»™ sau khi tiáº¿p nháº­n `21cb6e5` trÃªn `ccr-ecab452b-iac2fb`

- SKY-245 (`65c680c`) Ä‘Ã£ sá»­a hai cáº§n lÃ¡i che nÃºt trong khoang vÃ  cÃ¡ch phÃ¢n biá»‡t cháº¡m vá»›i kÃ©o. Xem áº£nh trong `docs/verification/sky-245`. Cháº¡y `node --test tests/starflight-{controls,trip,pace,jump}.test.mjs` (32 bÃ i qua). CÃ²n kiá»ƒm tra dáº£i khung hÃ¬nh bÆ°á»›c nháº£y vÃ  thá»­ cáº£m á»©ng tháº­t.
- SKY-244 (`9157bde`) Ä‘Ã£ sá»­a thÆ°á»›c Ä‘o gáº§n hai Ä‘áº§u Ä‘Æ°á»ng vÃ  bá»‘ cá»¥c ba mÃ n hÃ¬nh. Cháº¡y `node --test tests/starflight-trip.test.mjs` (12 bÃ i qua). áº¢nh `docs/verification/sky-244/moon-trip.png` lÃ  ba thá»i Ä‘iá»ƒm bay tá»›i Máº·t TrÄƒng.
- SKY-242 (`ca8effc`) Ä‘Ã£ sá»­a bá»™ dá»±ng gÃ³i, kho táº£i, service worker vÃ  nÃºt Kiá»ƒm tra láº¡i. Xem `docs/ADR-006-offline-packs.md`. 39 bÃ i trong `tests/packs.test.mjs` vÃ  `tests/sw-strategy.test.mjs` qua. Cáº§n thá»­ trÃªn Android tháº­t.
- Cháº¡y láº¡i trÃ¬nh duyá»‡t vá»›i `node --test --test-name-pattern="SKY-239|SKY-242" tests/e2e/app.e2e.mjs`. DÃ¹ng Chromium cÃ³ WebGL2. Test táº£i tiáº¿p cá»§a SKY-239 Ä‘áº¿m `own` vÃ¬ chá»‰ cháº·n URL xÆ°á»Ÿng, cÃ²n dá»¯ liá»‡u cáº£nh má»Ÿ Ä‘áº§u nay dÃ¹ng chung. Test cáº§n service worker tháº­t Ä‘á»ƒ kiá»ƒm tra cáº£ bá»™ nhá»› Ä‘á»‡m.
### Káº¿t quáº£ kiá»ƒm tra

- `node --test --test-concurrency=1 tests/*.test.mjs worker/test/*.test.mjs mobile/subscription.test.mjs` qua 1.142/1.142. Lint chuyá»‡n ká»ƒ, kiá»ƒm tra Ä‘á»‹a Ä‘iá»ƒm, dá»±ng trang, test vÃ  build mobile Ä‘á»u qua. Báº£n dá»±ng thá»­ thiáº¿u `SKYWARD_API_ORIGIN` nÃªn khÃ´ng dÃ¹ng Ä‘á»ƒ kiá»ƒm tra Ä‘Äƒng nháº­p hay pháº£n há»“i.
- Chromium vá»›i SwiftShader, cháº¡y theo nhÃ³m. SKY-242 má»Ÿ láº§n Ä‘áº§u khi máº¥t máº¡ng qua cáº£ xÆ°á»Ÿng, phÃ²ng thÃ­ nghiá»‡m, Ceres vÃ  Gaia. Hai cáº£nh bay tá»«ng quÃ¡ háº¡n khi cháº¡y chung nhiá»u trÃ¬nh duyá»‡t, cháº¡y riÃªng thÃ¬ qua vá»›i thá»i háº¡n cÅ©. SKY-239 qua táº£i tiáº¿p, táº£i vÃ  xÃ³a phim á»Ÿ 384 Ã— 677, cÃ¹ng tÃ¬nh huá»‘ng giáº£ láº­p app láº¥y phim tá»« trang.
- SKY-250 qua bÃ i kiá»ƒm tra Ä‘á»•i mÃ´ hÃ¬nh vÃ  tua. SKY-251 qua 384 Ã— 677 vÃ  773 Ã— 337. BÃ i 1366 Ã— 768 quÃ¡ háº¡n 600 giÃ¢y khi cháº¡y cÃ¹ng cÃ¡c tÃ¡c vá»¥ dá»±ng hÃ¬nh khÃ¡c. ChÆ°a xÃ¡c Ä‘á»‹nh nguyÃªn nhÃ¢n. ChÆ°a cháº¡y háº¿t cÃ¡c bÃ i kiá»ƒm thá»­ trÃ¬nh duyá»‡t.

### Viá»‡c káº¿ tiáº¿p

Cháº¡y riÃªng `node --test --test-name-pattern="SKY-251: .*1366x768" tests/e2e/app.e2e.mjs` trÃªn mÃ¡y cÃ³ Chromium vÃ  WebGL2. BÃ i á»Ÿ `tests/e2e/app.e2e.mjs:5196`. Kiá»ƒm tra cáº­p nháº­t nhÃ£n vá»‹ trÃ­ vÃ  hai nÃºt Bay xuyÃªn trong `assets/lab/worm.js:576â€“584`. Vá»›i SKY-246, báº¯t Ä‘áº§u á»Ÿ `index.html:18489` vÃ  `app/core/share-link.js`.

Pháº§n bÃ n giao cÅ© bÃªn dÆ°á»›i ghi láº¡i tráº¡ng thÃ¡i khi nháº­n nhÃ¡nh. ChÆ°a Ä‘Æ°a lÃªn `main`.

## ÄANG LÃ€M Â· SKY-242 Ä‘áº¿n SKY-251 (bÃ n giao, cáº­p nháº­t 2026-12-31 09:30 UTC)

> Pháº§n nÃ y Ä‘á»ƒ má»™t AI khÃ¡c nháº­n viá»‡c giá»¯a chá»«ng. Äá»c `AGENTS.md`, `CLAUDE.md`, rá»“i káº¿ hoáº¡ch `docs/superpowers/plans/2026-12-31-sky-242-251-cockpit-and-lab.md` (tiÃªu chÃ­ tá»«ng viá»‡c, sá»‘ liá»‡u váº­t lÃ½, giao diá»‡n giá»¯a cÃ¡c pháº§n).

### Äang á»Ÿ Ä‘Ã¢u
- `main` = trang tháº­t (https://skywardx.pages.dev), Ä‘ang á»Ÿ SKY-241, Ä‘Ã£ xong vÃ  sáº¡ch. **Má»i viá»‡c dÆ°á»›i Ä‘Ã¢y chá»‰ náº±m á»Ÿ nhÃ¡nh `ccr-ecab452b-iac2fb`, chá»§ dá»± Ã¡n chÆ°a cho Ä‘Æ°a lÃªn `main`: pháº£i há»i trÆ°á»›c.**
- NhÃ¡nh Ä‘Ã£ gá»™p báº£n nhÃ¡p cá»§a khoang lÃ¡i, chuyáº¿n Ä‘i, há»‘ Ä‘en, lá»— giun. Sau khi gá»™p: `node --test tests/*.test.mjs` 1.055/1.055 qua, `build-site` vÃ  test `mobile` qua. **ChÆ°a cháº¡y** toÃ n bá»™ test trÃ¬nh duyá»‡t trÃªn báº£n gá»™p.
- Chá»§ dá»± Ã¡n muá»‘n: ngÆ°á»i trong nghá» pháº£i ná»ƒ; xem áº£nh tháº­t trÆ°á»›c; dá»±ng báº£n thÃ´ cháº¡y Ä‘Æ°á»£c rá»“i dÃ nh pháº§n lá»›n thá»i gian Ä‘á»ƒ nhÃ¬n, phÃ³ng to, sá»­a chá»— tá»‡ nháº¥t trÆ°á»›c; xem cÃ¡c khung hÃ¬nh liá»n nhau; sau Ä‘Ã³ nhá» má»™t ngÆ°á»i chÃª má»›i, khÃ³ tÃ­nh, rá»“i lÃ m thÃªm má»™t lÆ°á»£t; cuá»‘i cÃ¹ng nÃ³i tháº­t chá»— cÃ²n yáº¿u vÃ  chá»— chÆ°a kiá»ƒm tra Ä‘Æ°á»£c. Láº­p káº¿ hoáº¡ch báº±ng Opus, viáº¿t mÃ£ báº±ng Sonnet 5.6 má»©c high.

### Tá»«ng viá»‡c
| Viá»‡c | Tráº¡ng thÃ¡i | CÃ²n pháº£i lÃ m |
|---|---|---|
| **SKY-243 Khoang lÃ¡i** (`assets/starflight/cabin.mjs`, `cockpit/`, nguá»“n Blender `tools/models/starflight/`) | Báº£n nhÃ¡p cháº¡y Ä‘Æ°á»£c: khung kÃ­nh báº¯t bu lÃ´ng, ba mÃ n hÃ¬nh, cáº§n tá»‘c Ä‘á»™, tay nháº£y cÃ³ náº¯p, Ã¡nh sÃ¡ng nÆ°á»›ng sáºµn, náº¯ng tháº­t | Khoang quÃ¡ tá»‘i ngoÃ i khÃ´ng gian; viá»n kÃ­nh xanh quÃ¡ gáº¯t; vá»‡t cam má» trÃªn kÃ­nh trÆ°á»›c; viá»n mÃ n hÃ¬nh láº¥m báº©n; hai Ä‘áº§u táº¥m che náº¯ng lÆ¡ lá»­ng; pháº§n dÆ°á»›i mÃ n hÃ¬nh bá»‹ thanh nÃºt che; kiá»ƒm á»Ÿ 384x677, 773x337, 1366x768, 1871x897 |
| **SKY-244 TÃ´i Ä‘ang á»Ÿ Ä‘Ã¢u** (`trip.mjs`, `map.mjs`) | Báº£n nhÃ¡p: báº£n Ä‘á»“ cÃ³ má»¥c "Chuyáº¿n Ä‘i", mÃ n hÃ¬nh giá»¯a váº½ Ä‘Æ°á»ng tá»« nÆ¡i Ä‘i tá»›i nÆ¡i Ä‘áº¿n | LÃºc vá»«a khá»Ÿi hÃ nh cáº§n phÃ³ng to Ä‘áº§u Ä‘Æ°á»ng; Ä‘á»•i "sÃ¡t Ä‘áº§u Ä‘Æ°á»ng" thÃ nh "vá»«a rá»i TrÃ¡i Äáº¥t"; mÃ n hÃ¬nh trÃ¡i chá»¯ quÃ¡ nhá» |
| **SKY-245 Tá»‘c Ä‘á»™, bÆ°á»›c nháº£y** (`pace.mjs`, `jump-view.mjs`, `main.mjs`) | Báº£n nhÃ¡p: tua thá»i gian Ã—10, Ã—100â€¦, váº­t lÃ½ khÃ´ng Ä‘á»•i, tá»± cháº­m láº¡i trÆ°á»›c khi quay Ä‘áº§u vÃ  tá»›i nÆ¡i; nháº£y cÃ³ náº¡p, dá»«ng Ä‘Æ°á»£c, bá» qua Ä‘Æ°á»£c | Hai cáº§n lÃ¡i HTML che cáº§n tá»‘c Ä‘á»™ vÃ  tay nháº£y (chá»‰ hiá»‡n khi cháº¡m); nÃºt Tá»‘c Ä‘á»™, BÆ°á»›c nháº£y pháº£i ná»•i nháº¥t; xem dáº£i khung hÃ¬nh khi nháº£y tá»›i Sao Thá»•, tinh vÃ¢n Orion, M31 |
| **SKY-250 Sao bá»‹ há»‘ Ä‘en xÃ©** (`assets/lab/tide.js`, `physics.js`, `tools/films/bake-tide.py`) | Váº­t lÃ½, tá»‰ lá»‡, dÃ²ng thá»i gian, thanh kÃ©o Ä‘Ã£ xong vÃ  cÃ³ test | HÃ¬nh khÃ­ chÆ°a Ä‘áº¡t: Ä‘ang thay báº±ng mÃ´ phá»ng háº¡t khÃ­ SPH (ngÃ´i sao bá»‹ kÃ©o dÃ i; dÃ²ng khÃ­ quay vá» vÃ  Ä‘Ä©a). Bá» máº·t sao pháº£i giá»‘ng áº£nh SDO, khÃ´ng nhÆ° da ná»©t. LÃ²ng há»‘ Ä‘en pháº£i Ä‘en tuyá»n |
| **SKY-251 Lá»— giun** (`assets/lab/worm.js`, `tools/films/bake-lab-worm.c`) | Báº» cong Ã¡nh sÃ¡ng theo arXiv:1502.03809, bay xuyÃªn, sÆ¡ Ä‘á»“ gáº­p khÃ´ng gian Ä‘Ã£ xong vÃ  cÃ³ test | Báº§u trá»i phÃ­a bÃªn kia lÃ m láº¡i tá»« áº£nh tháº­t Webb/Hubble (ghi nguá»“n); nhiá»u sao hÆ¡n; dáº£i NgÃ¢n HÃ  phÃ­a ta bá»‹ nÃ¢u; vÃ²ng ngoÃ i cÃ¹ng bá»‹ Ä‘á»©t nÃ©t; táº¥m dÆ°á»›i cá»§a sÆ¡ Ä‘á»“ nhÆ° dung nham; sÆ¡ Ä‘á»“ trÃªn Ä‘iá»‡n thoáº¡i cÃ²n nhá»; nhÃ£n "phÃ­a ta" sai khi Ä‘Ã£ sang bÃªn kia; hai nÃºt "Bay xuyÃªn" trÃ¹ng nhau |
| **SKY-242 DÃ¹ng khi máº¥t máº¡ng** | ÄÃ£ sá»­a, xem Ä‘áº§u tá»‡p | Thá»­ thÃªm trÃªn Android tháº­t |
| **SKY-246 Chia sáº» Ä‘Ãºng cáº£nh** | ChÆ°a báº¯t Ä‘áº§u, Ä‘Ã£ tÃ¬m ra nguyÃªn nhÃ¢n | `shareObjId()` trong `index.html` chá»‰ Ä‘á»c `state.sys.selectedId`; tháº» thiÃªn hÃ  dÃ¹ng `state.sys.uniSel`. ThÃªm cáº¥p báº£n Ä‘á»“, camera, thá»i gian; má»Ÿ láº¡i pháº£i chá» danh má»¥c táº£i xong; quá»¹ Ä‘áº¡o tháº¥p chia sáº» Ä‘Æ°á»£c chá»— Ä‘ang nhÃ¬n; khÃ´ng bao giá» kÃ¨m vá»‹ trÃ­ ngÆ°á»i dÃ¹ng |
| **SKY-247 Quá»¹ Ä‘áº¡o tháº¥p trÃªn mÃ¡y cháº­m, test cÅ©** | ChÆ°a báº¯t Ä‘áº§u | Test quá»¹ Ä‘áº¡o tháº¥p chá» `ground.settled` quÃ¡ 300 giÃ¢y trÃªn mÃ¡y GitHub: tÃ¬m nguyÃªn nhÃ¢n, sá»­a trang chá»© khÃ´ng ná»›i thá»i gian. Khoáº£ng 30 test trÃ¬nh duyá»‡t cÅ© cÃ²n lá»—i (danh sÃ¡ch dÆ°á»›i cÃ³ 33, vÃ i bÃ i lÃºc qua lÃºc khÃ´ng): trang sai thÃ¬ sá»­a trang, test lá»—i thá»i thÃ¬ cáº­p nháº­t vÃ  nÃ³i lÃ½ do, khÃ´ng bá» qua |
| **SKY-248 Tá»‰ lá»‡ cáº£nh PhÃ³ng vá»‡ tinh** (`assets/lab/ground.js` `buildOrbit`, `orbit-pip.js`) | ChÆ°a báº¯t Ä‘áº§u | TÃ u vÃ i chá»¥c mÃ©t Ä‘ang váº½ dÃ i hÃ ng nghÃ¬n km. Hai gÃ³c nhÃ¬n Ä‘Ãºng tá»‰ lá»‡: cáº¡nh tÃ u (TrÃ¡i Äáº¥t Ä‘áº§y ná»­a dÆ°á»›i, á»Ÿ 456 km chÃ¢n trá»i tháº¥p hÆ¡n 21Â°) vÃ  toÃ n quá»¹ Ä‘áº¡o (tÃ u chá»‰ lÃ  má»™t Ä‘iá»ƒm sÃ¡ng cÃ³ tÃªn), chuyá»ƒn mÆ°á»£t giá»¯a hai gÃ³c |
| **SKY-249 Icon phÃ²ng thÃ­ nghiá»‡m** | ChÆ°a báº¯t Ä‘áº§u | Má»™t bá»™ thá»‘ng nháº¥t, hai mÃ u ngÃ  vÃ  vÃ ng, Ä‘áº·t á»Ÿ `assets/lab/icons.js`; hiá»‡n má»—i cáº£nh chá»‰ lÃ  má»™t `path` (`lab.js` khoáº£ng dÃ²ng 749 Ä‘áº¿n 771) |
| **Sau cÃ¹ng** | | Lá»‘i vÃ o cho ngÆ°á»i má»›i: má»Ÿ app â†’ tá»›i Máº·t TrÄƒng â†’ quá»¹ Ä‘áº¡o 100 km â†’ há»‘ va cháº¡m â†’ chia sáº» cáº£nh. Rá»“i lÆ°á»£t chÃª vÃ  sá»­a thá»© hai, cháº¡y háº¿t test, áº£nh vÃ o `docs/verification/sky-243â€¦251/`, tÄƒng tÃªn kho trong `sw.js`, cáº­p nháº­t `PROGRESS.md`, há»i rá»“i má»›i Ä‘Æ°a lÃªn `main` |

### SKY-242 trÆ°á»›c khi sá»­a
- Táº£i xong gÃ³i rá»“i táº¯t máº¡ng, má»Ÿ trang láº§n Ä‘áº§u: phim má»Ÿ Ä‘Æ°á»£c; má»i gÃ³i `surface-*` vÃ  `stars-far` **khÃ´ng** má»Ÿ Ä‘Æ°á»£c `starflight.html` (gÃ³i thiáº¿u pháº§n `code`); `workshop` thiáº¿u 8 tá»‡p vÃ  Ä‘á»©ng á»Ÿ "Äang dá»±ng thÃ­ nghiá»‡mâ€¦"; `lab` thiáº¿u 4 tá»‡p.
- App Ä‘iá»‡n thoáº¡i bá» qua kiá»ƒm mÃ£ bÄƒm (`if (hash && !APP)` trong `app/core/packs.js`), nÃªn tá»‡p há»ng váº«n bÃ¡o táº£i xong. **Äá»«ng chá»‰ xoÃ¡ `!APP`:** danh sÃ¡ch trong app cÅ© hÆ¡n trang sau má»—i láº§n phÃ¡t hÃ nh, nÃªn tá»‡p tá»‘t sáº½ bá»‹ tá»« chá»‘i. Pháº£i so vá»›i `packs.json` Ä‘ang cÃ³ trÃªn trang.

### CÃ¡ch cháº¡y vÃ  nhá»¯ng báº«y Ä‘Ã£ gáº·p
- Test: `node --test tests/*.test.mjs worker/test/*.test.mjs mobile/subscription.test.mjs`; `node tools/lint_stories.js`; `node tools/check_location_data.js`; `node tools/build-site.mjs`; `cd mobile && npm test && npm run build`. TrÃ¬nh duyá»‡t: `node --test --test-name-pattern="SKY-â€¦" tests/e2e/app.e2e.mjs` (cáº£ bá»™ ráº¥t lÃ¢u, chia ba pháº§n cháº¡y song song).
- Äá»•i tá»‡p náº±m trong gÃ³i táº£i thÃ¬ cháº¡y `node tools/build-packs.mjs`.
- ÄÆ°a lÃªn `main` (khi Ä‘Æ°á»£c phÃ©p): bot dá»¯ liá»‡u cÅ©ng ghi vÃ o `main`, nÃªn gá»™p `origin/main` vÃ o nhÃ¡nh trÆ°á»›c; khÃ´ng Ä‘áº©y Ä‘Ã¨.
- MÃ¡y thá»­ khÃ´ng cÃ³ card Ä‘á»“ hoáº¡: khÃ´ng káº¿t luáº­n Ä‘Æ°á»£c vá» Ä‘á»™ mÆ°á»£t trÃªn mÃ¡y tháº­t.
- Test trÃ¬nh duyá»‡t cÅ© cÃ²n lá»—i: SKY-046, SKY-053, SKY-055, SKY-059, SKY-061, SKY-066, SKY-069, SKY-076, SKY-078, SKY-080, SKY-095â€¦100, SKY-101â€¦106, SKY-112, SKY-119, SKY-122, SKY-129, SKY-131, SKY-134, SKY-136, SKY-137, SKY-145, SKY-161, SKY-166, SKY-168, SKY-170, SKY-170, SKY-176, SKY-177, SKY-178, SKY-185, SKY-188, SKY-192, SKY-193.

### Viá»‡c cá»§a chá»§ dá»± Ã¡n
- Báº­t Ä‘á»“ng bá»™ chuyáº¿n du hÃ nh: sao lÆ°u theo `docs/CLOUDFLARE.md`, rá»“i trong `worker/` cháº¡y `npx wrangler d1 migrations apply skywardx-licenses --remote` vÃ  `npx wrangler deploy`.
- Tin thiÃªn vÄƒn chá» duyá»‡t á»Ÿ issue "Tin chá» duyá»‡t": chá»‰ chá»§ dá»± Ã¡n tÃ­ch Ã´.
- TÃ¡c vá»¥ háº±ng ngÃ y `sky-data.yml` (03:23 UTC): tá»›i 08:41 UTC ngÃ y 31/12 GitHub chÆ°a tá»± cháº¡y láº§n nÃ o, chá»‰ cÃ³ láº§n cháº¡y tay thÃ nh cÃ´ng. Xem láº¡i ngÃ y 1/1; náº¿u váº«n khÃ´ng cháº¡y thÃ¬ Ä‘á»•i giá».

## SKY-239 Ä‘áº¿n SKY-241 Â· Táº£i khi cáº§n, quá»¹ Ä‘áº¡o tháº¥p, sao Ä‘o tháº­t

- **GÃ³i táº£i (SKY-239):** tá»‡p lá»›n chá»‰ táº£i khi má»Ÿ tá»›i, giá»¯ trong kho `sky-data-v1` (khÃ´ng máº¥t khi app cáº­p nháº­t), kiá»ƒm báº±ng mÃ£ bÄƒm vÃ  kÃ­ch thÆ°á»›c. NgÆ°á»i dÃ¹ng táº£i trÆ°á»›c, táº¡m dá»«ng, xoÃ¡ trong tab TÃ´i. App Ä‘iá»‡n thoáº¡i khÃ´ng cÃ²n mang theo phim (170 â†’ 57 MB). Äá»•i tá»‡p nÃ o trong gÃ³i thÃ¬ cháº¡y `node tools/build-packs.mjs`.
- **Quá»¹ Ä‘áº¡o tháº¥p (SKY-240):** nÃºt "Quá»¹ Ä‘áº¡o tháº¥p" hiá»‡n khi tÃ u dá»«ng á»Ÿ Máº·t TrÄƒng (100 km), Sao Há»a, TrÃ¡i Äáº¥t, Sao Thá»§y, Sao DiÃªm VÆ°Æ¡ng, Enceladus, Charon, Ceres. Máº·t Ä‘áº¥t lÃ  áº£nh vÃ  Ä‘á»™ cao Ä‘o tháº­t, táº£i tá»«ng Ã´. Tá»‘c Ä‘á»™ vÃ  chu ká»³ tÃ­nh tá»« khá»‘i lÆ°á»£ng. TÃ u tháº­t khÃ´ng rá»i chá»—: má»—i khung hÃ¬nh nÃ³ cho mÆ°á»£n vá»‹ trÃ­ rá»“i láº¥y láº¡i, nÃªn hÃ nh trÃ¬nh Ä‘Ã£ lÆ°u khÃ´ng Ä‘á»•i.
  - ÄÆ°á»ng bay cá»‘ Ä‘á»‹nh trÃªn máº·t Ä‘áº¥t, thiÃªn thá»ƒ khÃ´ng tá»± quay bÃªn dÆ°á»›i; báº£ng cÃ³ nÃ³i.
  - Chi tiáº¿t nhá» hÆ¡n sá»‘ liá»‡u (1,2 Ä‘áº¿n 2 km tuá»³ nÆ¡i) lÃ  dá»±ng thÃªm, báº£ng cÃ³ nÃ³i. MÃ¢y lÃ  má»™t áº£nh cá»‘ Ä‘á»‹nh.
  - Dá»±ng láº¡i: `tools/build-surface.py`. Bá»‘n Ã´ con náº±m chung má»™t tá»‡p.
- **Sao Gaia (SKY-241):** 2,3 triá»‡u sao, chia thÃ nh khá»‘i láº­p phÆ°Æ¡ng lá»“ng nhau, chá»‰ táº£i khá»‘i cÃ³ sao Ä‘á»§ sÃ¡ng tá»« chá»— tÃ u. Äá»§ 98 % sá»‘ sao máº¯t thÆ°á»ng tháº¥y Ä‘Æ°á»£c khi cÃ¡ch Máº·t Trá»i 1.000 nÄƒm Ã¡nh sÃ¡ng, 81 % á»Ÿ 3.000, 58 % á»Ÿ 5.000; tá»« 3.000 trá»Ÿ ra sao mÃ´ hÃ¬nh thay dáº§n. Sao vÃ  dáº£i NgÃ¢n HÃ  chung má»™t má»©c phÆ¡i sÃ¡ng, dáº£i sÃ¡ng Ä‘Æ°á»£c nÃ©n (`heavens.mjs`: `spread`, `faintLimit`). Cáº¡nh thiÃªn thá»ƒ cÃ³ náº¯ng thÃ¬ sao má» táº¯t bá»›t. MÃ¡y yáº¿u hoáº·c máº¡ng tiáº¿t kiá»‡m chá»‰ dÃ¹ng danh má»¥c HYG khi á»Ÿ gáº§n Máº·t Trá»i.
- Máº¥t máº¡ng thÃ¬ trang váº«n cháº¡y: máº·t Ä‘áº¥t á»Ÿ má»©c thÃ´, sao mÃ´ hÃ¬nh, phim bÃ¡o cáº§n máº¡ng. Há»ng ba láº§n liÃªn tiáº¿p thÃ¬ pháº§n sao thÃ´i há»i, thá»­ láº¡i báº±ng má»™t khá»‘i sau 20 giÃ¢y, rá»“i thÆ°a dáº§n tá»›i 5 phÃºt; cÃ³ máº¡ng láº¡i thÃ¬ táº£i ngay.
- **ChÆ°a Ä‘o trÃªn mÃ¡y tháº­t:** tá»‘c Ä‘á»™ khung hÃ¬nh vá»›i 0,5 triá»‡u sao vÃ  á»Ÿ quá»¹ Ä‘áº¡o tháº¥p, táº£i ngoáº¡i tuyáº¿n trÃªn Android. TrÃ¬nh duyá»‡t giáº£ láº­p khÃ´ng cÃ³ card Ä‘á»“ hoáº¡ nÃªn khÃ´ng nÃ³i Ä‘Æ°á»£c Ä‘iá»u nÃ y.
- Káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-31-sky-239-241-streaming.md`. áº¢nh: `docs/verification/sky-240/`, `sky-241/`.

## SKY-235 Ä‘áº¿n SKY-238 Â· Báº§u trá»i theo sá»‘ liá»‡u tháº­t vÃ  tá»± lÃ m má»›i

- **Vá»‡ tinh (SKY-236):** 53 vá»‡ tinh, vá»‹ trÃ­ khá»›p JPL Horizons trong 1950â€“2050, lá»‡ch nhiá»u nháº¥t 0,63Â°. Bá»‘n vá»‡ tinh Galileo cá»§a Sao Má»™c váº«n theo Astronomy Engine. NgoÃ i khoáº£ng nÄƒm Ä‘Ã³ tháº» ghi lÃ  Æ°á»›c tÃ­nh. Dá»±ng láº¡i: `tools/build-moons.py`.
- **Sao chá»•i, váº­t thá»ƒ liÃªn sao, tiá»ƒu hÃ nh tinh gáº§n TrÃ¡i Äáº¥t (SKY-237):** quá»¹ Ä‘áº¡o tá»« JPL SBDB. 21 váº­t thá»ƒ ná»•i tiáº¿ng (Halley, Hale-Bopp, Apophisâ€¦) dÃ¹ng báº£ng quá»¹ Ä‘áº¡o theo thá»i Ä‘iá»ƒm, lá»‡ch dÆ°á»›i 0,2Â°; cÃ¡c váº­t khÃ¡c lÃ  quá»¹ Ä‘áº¡o hai váº­t, tháº» cÃ³ nÃ³i. Äáº§u vÃ  Ä‘uÃ´i sao chá»•i lÃ  hÃ¬nh váº½. Äá»‰nh sÃ¡ng ghi "khoáº£ng cáº¥p â€¦" vÃ¬ cÃ¡c nguá»“n lá»‡ch nhau.
- **Ngoáº¡i hÃ nh tinh (SKY-238):** toÃ n bá»™ danh sÃ¡ch cá»§a NASA Exoplanet Archive. Sá»‘ lÃ  giá»›i háº¡n trÃªn hay dÆ°á»›i thÃ¬ ghi "dÆ°á»›i"/"trÃªn" vÃ  khÃ´ng dÃ¹ng Ä‘á»ƒ suy ra loáº¡i hÃ nh tinh. Cáº£nh tá»«ng há»‡: khoáº£ng cÃ¡ch vÃ  chu ká»³ tháº­t, kÃ­ch thÆ°á»›c phÃ³ng to, hÃ¬nh dÃ¡ng lÃ  tÆ°á»Ÿng tÆ°á»£ng, vá»‹ trÃ­ trÃªn quá»¹ Ä‘áº¡o chÆ°a biáº¿t.
- **TÃ¡c vá»¥ háº±ng ngÃ y (SKY-235):** `docs/DATA-UPDATES.md` nÃ³i cÃ¡ch cháº¡y, táº¯t, vÃ  duyá»‡t tin á»Ÿ issue "Tin chá» duyá»‡t". Sá»‘ liá»‡u tá»± lÃªn app; tin tá»©c thÃ¬ khÃ´ng, pháº£i tÃ­ch Ã´.
- Tháº» cá»§a váº­t náº±m ngoÃ i danh má»¥c thiÃªn hÃ  (`moon:`, `ast:`, `sw:`, `XH:`) khÃ´ng bá»‹ Ä‘Ã³ng khi danh má»¥c Ä‘Ã³ táº£i xong; thÃªm loáº¡i tháº» má»›i thÃ¬ nhá»› thÃªm vÃ o `ensureGalaxyCatalog`.
- **ChÆ°a Ä‘o trÃªn mÃ¡y tháº­t:** tá»‘c Ä‘á»™ khung hÃ¬nh cá»§a cáº£nh há»‡ hÃ nh tinh vÃ  lá»›p sao chá»•i, láº§n má»Ÿ Ä‘áº§u tiÃªn cá»§a má»™t hÃ nh tinh (váº½ bá» máº·t má»™t láº§n).

## SKY-233 Â· KÃ©o tua vÃ  chá»n tá»‘c Ä‘á»™ trong PhÃ²ng thÃ­ nghiá»‡m vÃ  phim VÃ²ng Ä‘á»i

- Thanh dÆ°á»›i lÃ  má»™t thanh trÆ°á»£t: Ä‘áº·t ngÃ³n tay hay chuá»™t vÃ o Ä‘Ã¢u cÅ©ng kÃ©o Ä‘Æ°á»£c, ká»ƒ cáº£ khi cÃ¡c nÃºt Ä‘Ã£ má». Trong lÃºc kÃ©o, cáº£nh, tÃªn chÆ°Æ¡ng vÃ  cÃ¢u thuyáº¿t minh Ä‘á»•i theo, giá»ng Ä‘á»c im. Tháº£ ra thÃ¬ Ä‘á»c tá»« cÃ¢u Ä‘Ã³. BÃ n phÃ­m: mÅ©i tÃªn, Home, End.
- NÃºt tá»‘c Ä‘á»™ 0,5 Ä‘áº¿n 2 láº§n, nhá»› láº¡i láº§n sau, dÃ¹ng chung cho hai trang (`skyward_play_rate_v1`). Äang Ä‘á»c mÃ  Ä‘á»•i thÃ¬ cÃ¢u Ä‘ang Ä‘á»c Ä‘Æ°á»£c Ä‘á»c láº¡i á»Ÿ tá»‘c Ä‘á»™ má»›i.
- MÃ£ chung: `assets/lab/narration.js` (`timeline`, `setRate`, `scrubber`, `speedMenu`). Thá»i lÆ°á»£ng Æ°á»›c theo Ä‘á»™ dÃ i cÃ¢u, khÃ´ng pháº£i giá»ng tháº­t. Káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-30-sky-233-seek-and-speed.md`.
- **ChÆ°a thá»­ trÃªn Ä‘iá»‡n thoáº¡i tháº­t:** giá»ng Ä‘á»c cá»§a mÃ¡y á»Ÿ 1,5 vÃ  2 láº§n, Ä‘á»™ mÆ°á»£t cá»§a phim khi kÃ©o.

## SKY-234 Â· Ngáº¯m Ä‘Æ°á»ng dÃ i trong PhÃ²ng du hÃ nh (bÆ°á»›c 3)

- NÃºt "Ngáº¯m" khi tÃ u Ä‘ang Ä‘i, hoáº·c tá»± báº­t sau 5 phÃºt khÃ´ng ai cháº¡m (táº¯t Ä‘Æ°á»£c trong CÃ i Ä‘áº·t). Giao diá»‡n má» háº¿t, cÃ²n má»™t dÃ²ng: nÆ¡i Ä‘áº¿n, thá»i gian cÃ²n láº¡i, tá»‘c Ä‘á»™, viá»‡c sáº¯p tá»›i. Cháº¡m thÃ¬ giao diá»‡n hiá»‡n láº¡i 5 giÃ¢y.
- Khung nhÃ¬n tá»± quay cháº­m giá»¯a Ä‘Ã­ch, Ä‘Æ°á»ng vá» vÃ  má»™t vÃ²ng lÆ°á»›t quanh; Ã­t nháº¥t ná»­a thá»i gian nhÃ¬n Ä‘Ã­ch. TrÃªn 0,3 tá»‘c Ä‘á»™ Ã¡nh sÃ¡ng, phÃ­a sau gáº§n nhÆ° Ä‘en tháº­t nÃªn Ä‘Æ°á»£c thay báº±ng vÃ²ng lÆ°á»›t thá»© hai, khÃ´ng lÃ m sÃ¡ng giáº£. Khi hÃ£m nhanh, khoang lÃ¡i cÅ©ng nhÃ¬n sáºµn vá» Ä‘Ã­ch, má»™t láº§n cho má»—i chuyáº¿n.
- 30 hÃ¬nh má»™t giÃ¢y (20 khi cháº¡y pin), tá»± giáº£m Ä‘á»™ nÃ©t khi mÃ¡y cháº­m, dÃ²ng chá»¯ Ä‘á»•i chá»— má»—i phÃºt Ä‘á»ƒ khÃ´ng Ã¡m mÃ n hÃ¬nh, tuá»³ chá»n dá»‹u sÃ¡ng tá»« 22 giá» tá»›i 6 giá». MÃ£: `assets/starflight/watch.mjs`. Káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-30-sky-234-long-watch.md`.
- Má»‘c má»›i trong nháº­t kÃ½, Ä‘á»u tÃ­nh ra: má»—i ngÃ y trÃªn tÃ u (chá»‰ giá»¯ dÃ²ng má»›i nháº¥t), 100 ngÃ y, tá»«ng nÄƒm trÃªn tÃ u vÃ  á»Ÿ TrÃ¡i Äáº¥t, cÃ¡c má»‘c tá»‘c Ä‘á»™ vÃ  quÃ£ng Ä‘Æ°á»ng, Máº·t Trá»i má» khá»i máº¯t thÆ°á»ng, sao Ä‘i ngang gáº§n.
- Cháº¡y thá»­ 5 phÃºt á»Ÿ cháº¿ Ä‘á»™ ngáº¯m: bá»™ nhá»›, texture, sá»‘ pháº§n tá»­ trang khÃ´ng tÄƒng. **ChÆ°a Ä‘o trÃªn mÃ¡y tháº­t:** tá»‘c Ä‘á»™ khung hÃ¬nh, nhiá»‡t, Ä‘iá»‡n, má»™t Ä‘Ãªm liá»n, nháº­n biáº¿t pin.

## SKY-232 Â· NÃºt con máº¯t khÃ´ng cÃ²n táº¯t giá»ng Ä‘á»c; bá» nhÃ£n hÃ nh tinh á»Ÿ mÃ©p mÃ n hÃ¬nh

- TrÆ°á»›c Ä‘Ã¢y ðŸ‘ Ä‘Ã³ng báº£ng chá»©a thanh nghe, `storyDock` khÃ´ng cÃ²n chá»— Ä‘áº·t thanh nÃªn táº¯t giá»ng. Giá» cÃ³ chá»— riÃªng `#imm-story`: táº¡m dá»«ng vÃ  dá»«ng á»Ÿ gÃ³c dÆ°á»›i trÃ¡i; phá»¥ Ä‘á» hiá»‡n khi báº­t ðŸ· hoáº·c khi mÃ¡y khÃ´ng cÃ³ giá»ng Ä‘á»c. Hiá»‡n láº¡i giao diá»‡n thÃ¬ báº£ng cÅ© má»Ÿ láº¡i.
- Trong Du hÃ nh, hÃ nh tinh ngoÃ i khung nhÃ¬n khÃ´ng cÃ²n nhÃ£n kÃ¨m khoáº£ng cÃ¡ch á»Ÿ mÃ©p (`app/ui/cockpit-picks.js`). HÃ nh tinh trong khung nhÃ¬n váº«n cÃ³ tÃªn vÃ  cháº¡m Ä‘Æ°á»£c; khoáº£ng cÃ¡ch náº±m trong tháº» khi cháº¡m.
- Test: e2e `SKY-232` á»Ÿ ba cá»¡ mÃ n hÃ¬nh; `SKY-118`, `SKY-158` giá» xoay khung nhÃ¬n Ä‘á»ƒ tÃ¬m hÃ nh tinh. áº¢nh: `docs/verification/sky-232/`.

## SKY-231 Â· Äá»“ng bá»™ chuyáº¿n du hÃ nh giá»¯a Ä‘iá»‡n thoáº¡i vÃ  mÃ¡y tÃ­nh

- MÃ¡y chá»§: `worker/src/voyage.js`, báº£ng á»Ÿ `worker/migrations/0003_voyage.sql`. Má»™t dÃ²ng cho má»—i tÃ i khoáº£n, vÃ  mÃ£ 6 kÃ½ tá»± dÃ¹ng má»™t láº§n trong 10 phÃºt cho ngÆ°á»i khÃ´ng Ä‘Äƒng nháº­p. KhÃ´ng Ä‘á»c hay Ä‘á»•i quyá»n Pro. MÃ¡y ngÆ°á»i dÃ¹ng: `assets/starflight/sync.mjs`. Káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-30-sky-231-voyage-sync.md`.
- **ChÆ°a cháº¡y tháº­t cho tá»›i khi chá»§ dá»± Ã¡n cáº­p nháº­t Worker** (`docs/CLOUDFLARE.md`): migration `0003`, rá»“i `wrangler deploy`. TrÆ°á»›c Ä‘Ã³ `/api/voyage` tráº£ 404 vÃ  trang tá»± áº©n pháº§n Ä‘á»“ng bá»™.
- Chá»‰ gá»­i quyáº¿t Ä‘á»‹nh, khÃ´ng gá»­i vá»‹ trÃ­: tÃ u Ä‘ang bay thÃ¬ vá»‹ trÃ­ tÃ­nh tá»« Ä‘á»“ng há»“. Má»—i lÃºc má»™t mÃ¡y cáº§m lÃ¡i; mÃ¡y kia xem cÃ¹ng chuyáº¿n vÃ  giÃ nh lÃ¡i Ä‘Æ°á»£c. Hai hÃ nh trÃ¬nh khÃ¡c nhau thÃ¬ há»i ngÆ°á»i dÃ¹ng; chuyáº¿n khÃ´ng chá»n náº±m á»Ÿ báº£n dá»± phÃ²ng trong nháº­t kÃ½.
- ÄÃ£ thá»­ trÃªn `wrangler dev` (workerd vÃ  D1 táº¡i chá»—), chÆ°a thá»­ trÃªn D1 tháº­t vÃ  app Android tháº­t. Giá»›i háº¡n nháº­n mÃ£ 600 láº§n trong 10 phÃºt tÃ­nh chung má»i ngÆ°á»i: khoáº£ng 60 Ä‘á»‹a chá»‰ cÃ¹ng phÃ¡ thÃ¬ tÃ­nh nÄƒng mÃ£ táº¡m ngháº½n.

## SKY-230 Â· PhÃ²ng du hÃ nh

- Má»Ÿ: nÃºt "Du hÃ nh" trong PhÃ²ng thÃ­ nghiá»‡m, hoáº·c `starflight.html`. Äáº·c táº£: `docs/superpowers/specs/2026-12-30-voyage-lab-design.md`; káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-30-sky-230-voyage-road.md`.
- Luáº­t bay `assets/starflight/voyage.mjs`: gia tá»‘c riÃªng 1 g tá»›i giá»¯a Ä‘Æ°á»ng rá»“i hÃ£m, thuyáº¿t tÆ°Æ¡ng Ä‘á»‘i háº¹p, khÃ´ng tÃ­nh vÅ© trá»¥ giÃ£n ná»Ÿ nÃªn chuyáº¿n tháº­t dá»«ng á»Ÿ 4 triá»‡u nÄƒm Ã¡nh sÃ¡ng. Äá»™ng cÆ¡ lÃ  hÆ° cáº¥u vÃ  trang nÃ³i rÃµ. Máº·t TrÄƒng khoáº£ng 3,5 giá», Proxima 3,5 nÄƒm trÃªn tÃ u.
- `navigation.mjs`: vá»‹ trÃ­ = nÆ¡i neo + Ä‘á»™ lá»‡ch, nÃªn váº«n chÃ­nh xÃ¡c á»Ÿ xa. Hai Ä‘áº§u Ä‘Æ°á»ng bay Ä‘i cÃ¹ng thiÃªn thá»ƒ cá»§a nÃ³. Äoáº¡n vÃ²ng qua thiÃªn thá»ƒ lÃºc khá»Ÿi hÃ nh lÃ  Ä‘Æ°á»ng váº½, khÃ´ng pháº£i Ä‘Æ°á»ng bay 1 g.
- `journey.mjs` lÆ°u hÃ nh trÃ¬nh trong `localStorage` (`skyward_voyage_v1`), áº£nh trong IndexedDB. TÃ u bay tiáº¿p theo Ä‘á»“ng há»“ khi trang Ä‘Ã³ng.
- Báº§u trá»i `universe.mjs`, `heavens.mjs`, `worlds.mjs`: 65.637 sao Ä‘o Ä‘Æ°á»£c, thiÃªn hÃ  tá»« áº£nh tháº­t hoáº·c mÃ´ hÃ¬nh, quang sai vÃ  Doppler theo tá»‘c Ä‘á»™. CÃ¡i gÃ¬ Ä‘o, cÃ¡i gÃ¬ mÃ´ hÃ¬nh: `assets/starflight/CREDITS.md`. Äá»™ nghiÃªng cÃ¡c thiÃªn hÃ  gÃµ tay theo sá»‘ thÆ°á»ng gáº·p, chÆ°a Ä‘á»‘i chiáº¿u nguá»“n.
- Bay liá»n 1.004 ngÃ y (Ä‘á»“ng há»“ tÄƒng tá»‘c, 20 phÃºt tháº­t): bá»™ nhá»›, texture vÃ  buffer khÃ´ng tÄƒng. ChÆ°a cháº¡y má»™t Ä‘Ãªm tháº­t, chÆ°a Ä‘o nhiá»‡t vÃ  tá»‘c Ä‘á»™ khung hÃ¬nh trÃªn mÃ¡y tháº­t.
- App Android khÃ´ng lÆ°u Ä‘Æ°á»£c áº£nh ra ngoÃ i (WebView khÃ´ng há»— trá»£), trang cÃ³ bÃ¡o.

## SKY-229 Â· XÆ°á»Ÿng tÃ u vÅ© trá»¥

- Má»Ÿ: `lab.html?exp=ship&station=<anatomy|material|future|fea|cfd|heal|make>`. Khung á»Ÿ `assets/lab/ship/ship.js`; má»—i tráº¡m lÃ  má»™t tá»‡p cÃ¹ng tÃªn, chá»‰ táº£i khi Ä‘Æ°á»£c má»Ÿ. Lá»i ká»ƒ á»Ÿ `assets/lab/ship/story/`. Káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-30-sky-229-spacecraft-workshop.md`.
- Dá»¯ liá»‡u tÃ­nh sáºµn á»Ÿ `assets/lab/ship/data/`, dá»±ng láº¡i báº±ng `tools/ship/*` (cáº§n Blender/bpy, gmsh, CalculiX). Nguá»“n, báº£ng Ä‘á»‘i chiáº¿u vÃ  giá»›i háº¡n cá»§a tá»«ng con sá»‘: `data/CREDITS.md`. Äá»c tá»‡p Ä‘Ã³ trÆ°á»›c khi sá»­a sá»‘ liá»‡u.
- Bá»n (FEA): Ä‘Ã n há»“i tuyáº¿n tÃ­nh, máº¥t á»•n Ä‘á»‹nh theo SP-8007. PhÃ¡n há»ng chá»‰ dá»±a vÃ o á»©ng suáº¥t do lá»±c (sÆ¡ cáº¥p); á»©ng suáº¥t nhiá»‡t (thá»© cáº¥p) so vá»›i hai láº§n giá»›i háº¡n cháº£y, mÆ°á»£n Ã½ ASME VIII-2 Pháº§n 5, khÃ´ng pháº£i kiá»ƒm tra theo tiÃªu chuáº©n. ChÆ°a cÃ³: máº¥t á»•n Ä‘á»‹nh cá»§a vÃ²m, sau máº¥t á»•n Ä‘á»‹nh do nhiá»‡t.
- KhÃ­ Ä‘á»™ng (CFD): bá»™ giáº£i Euler ba chiá»u tá»± viáº¿t, khÃ´ng nhá»›t, khÃ´ng khÃ­ cÃ¢n báº±ng hÃ³a há»c khi trá»Ÿ vá». Lá»›p xung kÃ­ch á»Ÿ Mach 12 vÃ  22 chá»‰ dÃ y 2â€“4 Ã´ lÆ°á»›i, chÆ°a kiá»ƒm há»™i tá»¥ lÆ°á»›i trÃªn cáº£ con tÃ u; cháº·ng bay lÃªn tÃ­nh riÃªng tÃ u, khÃ´ng cÃ³ táº§ng Ä‘áº©y.
- Tá»± chá»¯a: mÃ´ phá»ng ná»©t chá»‰ dÃ¹ng cho 80â€“300 m/s. 10 km/s lÃ  cáº£nh riÃªng vá»›i cÃ´ng thá»©c lÃ¡ cháº¯n Whipple; cÃ´ng thá»©c chÆ°a Ä‘á»‘i chiáº¿u Ä‘Æ°á»£c vá»›i báº£n gá»‘c NASA TP-2003-210788.
- Con tÃ u theo sá»‘ liá»‡u cÃ´ng khai, khÃ´ng mang tÃªn, logo hay mÃ u cá»§a hÃ£ng nÃ o.
- Test: `tests/ship-*.test.mjs`, e2e `SKY-229` á»Ÿ ba cá»¡ mÃ n hÃ¬nh. áº¢nh: `docs/verification/sky-229/`.

## SKY-228 Â· Lá»‘i vá» mÃ n chÃ­nh luÃ´n trong táº§m máº¯t

- `lab.html`, `films.html`: nÃºt hÃ¬nh ngÃ´i nhÃ  "MÃ n chÃ­nh" á»Ÿ thanh trÃªn, cáº£ khi xem toÃ n mÃ n hÃ¬nh (`#full-home`) vÃ  trong danh sÃ¡ch "VÃ²ng Ä‘á»i". TrÃªn Ä‘iá»‡n thoáº¡i, trong phim chá»‰ hiá»‡n hÃ¬nh ngÃ´i nhÃ .
- Sá»­a vÃ²ng láº·p: Ä‘i PhÃ²ng thÃ­ nghiá»‡m â†’ phim â†’ PhÃ²ng thÃ­ nghiá»‡m rá»“i báº¥m vá», trÆ°á»›c Ä‘Ã¢y quay láº¡i phim. Giá» chá»‰ lÃ¹i má»™t bÆ°á»›c khi trang trÆ°á»›c Ä‘Ãºng lÃ  mÃ n chÃ­nh (`assets/lab/lab.js`, `fromSky`).
- Test: e2e `SKY-228` á»Ÿ bá»‘n cá»¡ mÃ n hÃ¬nh. áº¢nh: `docs/verification/sky-228/`.

## SKY-227 Â· Cinema-quality Films and Lab from Real Data and Baked Simulations

NhÃ¡nh: `ccr-ecab452b-iac2fb`. Chá»§ dá»± Ã¡n yÃªu cáº§u hÃ¬nh á»Ÿ má»©c phim vÃ  game lá»›n, cháº¥p nháº­n app náº·ng hÆ¡n, vÃ  merge vÃ o `main`. Káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-29-sky-227-cinema-quality.md`. Tráº§n `mobile/www/` 50 MB cÅ© khÃ´ng cÃ²n Ã¡p dá»¥ng; ngÃ¢n sÃ¡ch má»›i: 180 MB cho `mobile/www/`, 150 MB cho `assets/films/data/hd/`, 20 MB má»—i tá»‡p.

- **Ná»n chung (`assets/films/hd.js`, `kit.js`, `player.js`)**: ba má»©c cháº¥t lÆ°á»£ng theo mÃ¡y, báº£n Ä‘á»“ vÃ  khá»‘i dá»¯ liá»‡u táº£i khi cáº§n, tá»± háº¡ Ä‘á»™ phÃ¢n giáº£i khi khung hÃ¬nh cháº­m.
- **Phim Máº·t Trá»i, TrÃ¡i Äáº¥t, VÅ© trá»¥ vÃ  sÃ¡u thÃ­ nghiá»‡m trong PhÃ²ng thÃ­ nghiá»‡m** dá»±ng láº¡i tá»« dá»¯ liá»‡u Ä‘o (NASA, NOAA, PALEOMAP, Terrain Tiles) vÃ  mÃ´ phá»ng nÆ°á»›ng sáºµn (`tools/films/bake-*`). Pháº§n nÃ o Ä‘o Ä‘Æ°á»£c, mÃ´ phá»ng, hay váº½ theo máº¯t: `assets/films/data/CREDITS.md`.
- **Phim NgÃ¢n HÃ  vÃ  Andromeda**: Ä‘Æ°á»ng Ä‘i cá»§a hai tÃ¢m tá»« giÃ¢y 40 Ä‘áº¿n 53,8 láº¥y tá»« mÃ´ phá»ng N-body 854.000 háº¡t cháº¡y ngoÃ i mÃ¡y (`tools/films/bake-collide.py`, `collide-nbody.c`); cáº§u ná»‘i vÃ  Ä‘uÃ´i sao trong Ä‘oáº¡n Ä‘Ã³ lÃ  sao thá»­ kÃ©o theo hai Ä‘Æ°á»ng áº¥y. Sau giÃ¢y 53,8 váº«n lÃ  hÃ¬nh váº½ cá»§a SKY-225, vÃ¬ báº£n mÃ´ phá»ng chÆ°a Ä‘áº¹p hÆ¡n; con sá»‘ khoáº£ng cÃ¡ch trÃªn Ä‘á»“ng há»“ dÃ¹ng mÃ´ phá»ng tá»›i gáº§n lÃºc há»£p nháº¥t. Cáº£nh há»“ dÃ¹ng NgÃ¢n HÃ  vÃ  Ä‘Æ°á»ng chÃ¢n trá»i tháº­t; vÃ²ng khÃ­ quanh há»‘ Ä‘en háº¿t vÃ¢n sá»c.
- **VÃ²ng Ä‘á»i ngÃ´i sao (`index.html`)**: Ä‘iá»‡n thoáº¡i xoay ngang thÃ¬ chiáº¿m trá»n mÃ n hÃ¬nh, hÃ¬nh bÃªn trÃ¡i, chá»¯ bÃªn pháº£i.
- **Tá»‡p dá»¯ liá»‡u khÃ´ng Ä‘Æ°á»£c mang Ä‘uÃ´i `.gz`**: `sw.js` chá»‰ giá»¯ `.webp` vÃ  `.bin`, vÃ  cÃ´ng cá»¥ Ä‘Ã³ng gÃ³i Android cÃ³ thá»ƒ tá»± giáº£i nÃ©n `.gz` (chÆ°a thá»­ trÃªn mÃ¡y). `tests/film-assets-build.test.mjs` kiá»ƒm viá»‡c nÃ y.
- `sw.js`: `skywardx-v3.6-sky227-2`.
- **Kiá»ƒm chá»©ng**: `tests/*.test.mjs` 782/782, worker vÃ  subscription 50/50, mobile 10/10, `dist/` vÃ  `mobile/www/` (142 MB) build Ä‘Æ°á»£c. Bá»™ e2e Ä‘áº§y Ä‘á»§: 76 Ä‘áº¡t, 33 há»ng, Ä‘Ãºng 33 bÃ i vá»‘n há»ng trÃªn `main` cÅ© (`ad868d1`).
- **ChÆ°a kiá»ƒm Ä‘Æ°á»£c**: tá»‘c Ä‘á»™ khung hÃ¬nh, bá»™ nhá»› vÃ  nhiá»‡t trÃªn Ä‘iá»‡n thoáº¡i tháº­t (chá»‰ cháº¡y GPU pháº§n má»m).
- áº¢nh: `docs/verification/sky-227/`.

## SKY-224 / SKY-225 / SKY-226 Â· Cinematic Lab, Rebuilt Life-cycle Films & "VÃ²ng Ä‘á»i" in Lab and Tools

NhÃ¡nh: `ccr-ecab452b-iac2fb` (base `ad868d1`). ChÆ°a má»Ÿ PR, chÆ°a deploy. Chá»§ dá»± Ã¡n yÃªu cáº§u: káº¿ hoáº¡ch báº±ng Claude Opus (high), viáº¿t code báº±ng Claude Sonnet (medium).

- **SKY-224 Â· PhÃ²ng thÃ­ nghiá»‡m kiá»ƒu Ä‘iá»‡n áº£nh (`lab.html`, `assets/lab/lab.css`, `lab.js`, `narration.js`, `narration-scripts.js`, `cosmos-flight.js`, `ground.js`, `dyson.js`, `bent.js`, `orbit-pip.js`)**:
  - Cáº£nh trÆ°á»›c, báº£ng sau: thanh trÃªn gá»n, má»™t menu chá»n thÃ­ nghiá»‡m, nÃºt toÃ n mÃ n hÃ¬nh, báº£ng Ä‘iá»u khiá»ƒn thu gá»n; khi ká»ƒ chuyá»‡n chá»‰ cÃ²n phá»¥ Ä‘á» phim vÃ  nÃºt tá»± áº©n.
  - Lá»i ká»ƒ má»›i dÃ i nhiá»u chÆ°Æ¡ng cho cáº£ sÃ¡u thÃ­ nghiá»‡m (VI, EN, VI+EN), ká»ƒ láº¡i báº±ng lá»i riÃªng, ghi tÃªn sÃ¡ch nguá»“n. Ba cáº£nh riÃªng cho "Gáº§n tá»‘c Ä‘á»™ Ã¡nh sÃ¡ng": bá»©c tÆ°á»ng Ã¢m thanh, Ä‘uá»•i theo tia sÃ¡ng, tá»›i Andromeda.
- **SKY-225 Â· Dá»±ng láº¡i bá»‘n phim vÃ²ng Ä‘á»i (`assets/films/{universe,sun,earth,collide}.js`, `fx-*.js`, `globe.js`, `assets/films/data/`, `tools/blender/earth_models.py`, `tools/films/bake-universe-web.py`)**. Káº¿ hoáº¡ch: `docs/superpowers/plans/2026-12-29-sky-225-life-cycle-films.md`.
  - Phim VÅ© trá»¥ thÃªm hai chÆ°Æ¡ng "Chá»‰ cÃ²n há»‘ Ä‘en" vÃ  "Im láº·ng".
  - Pháº§n minh há»a, khÃ´ng pháº£i káº¿t quáº£ mÃ´ phá»ng: Ä‘uÃ´i thá»§y triá»u dÃ i trong phim NgÃ¢n HÃ  vÃ  Andromeda lÃ  hÃ¬nh váº½ (mÃ´ phá»ng N-body nhá» gáº§n nhÆ° khÃ´ng táº¡o Ä‘uÃ´i); vá»‹ trÃ­ Máº·t Trá»i sau há»£p nháº¥t chá»‰ lÃ  má»™t kháº£ nÄƒng; hai há»‘ Ä‘en váº½ phÃ³ng to vÃ  khÃ´ng Ä‘Ãºng tá»‰ lá»‡ (cÃ³ nhÃ£n "váº½ phÃ³ng to"); cáº£nh mÃ¡y bay vÆ°á»£t Ã¢m nhÃ¬n tá»« Ä‘á»™ cao khoáº£ng 300 km thay vÃ¬ khoáº£ng 13 km.
- **SKY-226 Â· Giá»ng ká»ƒ trong phim vÃ  nhÃ³m "VÃ²ng Ä‘á»i" (`assets/films/player.js`, `stories.js`, `story-time.js`, `films.css`, `assets/lab/story.css`, `films.html`, `lab.html`, `index.html`, `assets/i18n-locales.js`)**:
  - Phim cháº¡y theo tá»«ng cÃ¢u ká»ƒ; phá»¥ Ä‘á», giá»ng Ä‘á»c vÃ  nÃºt Ä‘iá»u khiá»ƒn dÃ¹ng chung vá»›i PhÃ²ng thÃ­ nghiá»‡m.
  - NhÃ³m "VÃ²ng Ä‘á»i" (VÅ© trá»¥, Máº·t Trá»i, TrÃ¡i Äáº¥t, NgÃ¢n HÃ  vÃ  Andromeda, Má»™t ngÃ´i sao) trong menu PhÃ²ng thÃ­ nghiá»‡m vÃ  trong CÃ´ng cá»¥, 7 ngÃ´n ngá»¯. `index.html?life=1` má»Ÿ vÃ²ng Ä‘á»i Betelgeuse.
  - "Má»™t ngÃ´i sao" (`assets/star-life-view.js`, má»™t shader, táº£i khi má»Ÿ): thay Ä‘Ä©a pháº³ng báº±ng ngÃ´i sao Ä‘á»•i liÃªn tá»¥c theo thanh kÃ©o, tá»« Ä‘Ã¡m mÃ¢y khÃ­ tá»›i tinh vÃ¢n hÃ nh tinh, sao neutron hoáº·c há»‘ Ä‘en; sá»‘ liá»‡u vÃ  cÃ´ng thá»©c giá»¯ nguyÃªn. HÃ¬nh 2D cÅ© cÃ²n lÃ m dá»± phÃ²ng khi khÃ´ng cÃ³ WebGL.
  - Menu PhÃ²ng thÃ­ nghiá»‡m cÃ³ ná»n Ä‘áº·c, khÃ´ng cÃ²n lá»™ chá»¯ phÃ­a sau.
  - **Lá»—i cÃ³ sáºµn Ä‘Ã£ sá»­a (`tools/build-profile.mjs`)**: profile `core` loáº¡i `assets/explore/data/earth*_h.bin` nÃªn phim Máº·t Trá»i vÃ  TrÃ¡i Äáº¥t khÃ´ng má»Ÿ Ä‘Æ°á»£c trong báº£n phÃ¡t hÃ nh; bá»™ lá»c cÅ©ng cháº·n cáº£ thÆ° má»¥c nÃªn cÃ¡c máº£nh Ä‘á»‹a hÃ¬nh Máº·t TrÄƒng bá»‹ thiáº¿u. CÃ³ test `tests/film-assets-build.test.mjs`.
  - `sw.js`: `skywardx-v3.6-sky226-1`.
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/*.test.mjs` **775/775** PASS; `worker/test` + `mobile/subscription` **50/50** PASS; `mobile` `npm test` **10/10** PASS; `lint_stories.js` vÃ  `check_location_data.js` OK; `dist/` vÃ  `mobile/www/` build Ä‘Æ°á»£c, `mobile/www/` = 48,7 MiB (tráº§n 50 MB, cÃ²n ráº¥t Ã­t chá»—); cáº£ bá»‘n phim má»Ÿ Ä‘Æ°á»£c tá»« `dist/`. Bá»™ e2e Ä‘áº§y Ä‘á»§ trÃªn nhÃ¡nh: 78 Ä‘áº¡t, 33 há»ng; cáº£ 33 bÃ i nÃ y cÅ©ng há»ng y nhÆ° váº­y trÃªn `main` cÅ© (`ad868d1`).
- **ChÆ°a kiá»ƒm Ä‘Æ°á»£c**: tá»‘c Ä‘á»™ khung hÃ¬nh vÃ  giá»ng Ä‘á»c trÃªn Ä‘iá»‡n thoáº¡i tháº­t (chá»‰ cháº¡y GPU pháº§n má»m vÃ  `speechSynthesis` giáº£); toÃ n mÃ n hÃ¬nh gá»‘c cá»§a iOS/Android; Ä‘á»‘i chiáº¿u tá»«ng nguá»“n vá»›i báº£n in cá»§a sÃ¡ch.
- áº¢nh: `docs/verification/sky-224/`, `sky-225/` (cÃ³ cáº£ báº£n trÆ°á»›c khi sá»­a), `sky-226/`.

## SKY-223 Â· Draggable Floating Panels, Compact Settings Language Combobox & Full-App Accent Colour Themes

NhÃ¡nh: `main` (base `d7f1af7`), Ä‘áº©y tháº³ng lÃªn `origin/main`.

- **1. KÃ©o-tháº£ tá»± do toÃ n bá»™ báº£ng ná»•i (`app/ui/panel-drag.js`, `assets/panel-drag.css`, `index.html`, `assets/lab/lab.js`, `lab.html`)**:
  - NÃ¢ng cáº¥p `SkyPanelDrag.attach()` há»— trá»£ máº£ng nhiá»u tay cáº§m (`[head, grab]`), `fixed: true` cho panel cá»‘ Ä‘á»‹nh, `transform: "none"` + `dataset.pdMoved`, bá» qua nÃºt báº¥m con (nhÆ°ng giá»¯ handle lÃ  nÃºt nhÆ° `.sk-grab`), vÃ  quan sÃ¡t cáº£ `class` láº«n `hidden`.
  - Gáº¯n vÃ o `#detail-sheet`, `#craft-sheet`, `#story-lib` (thÃªm `freeFloat()` trong `makeSheet()`), `#orbit-controls`, `#cockpit-controls`, `#system-controls`, `#sys-card` (cháº·n `sysCardFoldInit` kÃ©o dá»c trÃªn PC), `#orb-pick-card`, `#target-hud`, `#help-chat`, `.cos-panel`, vÃ  bÃªn `lab.html`: `#panel`, `#orbit-pip`, `#narration`. Nháº¥p Ä‘Ãºp tiÃªu Ä‘á» Ä‘á»ƒ tráº£ vá» vá»‹ trÃ­ máº·c Ä‘á»‹nh; áº©n dáº¥u kÃ©o trÃ¹ng trÃªn `.sk-sheet.pd-panel`.
- **2. Combobox ngÃ´n ngá»¯ gá»n (`index.html`, `assets/ui-upgrade.css`, `assets/i18n-locales.js`)**:
  - Thay dÃ£y 7 nÃºt trÃ n dÃ²ng trong `App Settings` báº±ng `<select id="set-lang-select">` (Ä‘á»§ 7 ngÃ´n ngá»¯, EN Ä‘á»©ng trÆ°á»›c VI, mÅ©i tÃªn CSS Ä‘á»•i theo mÃ u chá»§ Ä‘áº¡o, `min-height: 44px`, `170Ã—44px` gá»n 1 hÃ ng trÃªn cáº£ desktop vÃ  `390Ã—844` mobile). Äá»“ng bá»™ `applyLang()` vÃ  nhÃ£n `setAccentLbl` trÃªn Ä‘á»§ 7 ngÃ´n ngá»¯.
- **3. MÃ u giao diá»‡n Ä‘á»“ng bá»™ toÃ n á»©ng dá»¥ng (`assets/accent-theme.js`, `assets/accent-theme.css`, `index.html`, `lab.html`, `sw.js`)**:
  - Module UMD `SkyAccentTheme` tá»± Ã¡p dá»¥ng 6 mÃ u allowlist (`gold`, `jade`, `sky`, `violet`, `rose`, `ember` â€” cháº·n chuá»—i CSS tiÃªm qua storage) ngay trÆ°á»›c first paint trÃªn cáº£ `index.html` vÃ  `lab.html`.
  - `assets/accent-theme.css` Ã¡nh xáº¡ toÃ n bá»™ utility vÃ ng Tailwind, border rgba tÃ¹y Ã½, biáº¿n `--gold` cá»¥c bá»™ trong `account.css`, pill `Basic | Pro`, `EN | VI`, `Advanced (Full)`, `View Pro plans`, khung tÃ¬m kiáº¿m, tab Ä‘ang chá»n, modal, drawer vÃ  thanh kÃ©o `input[type=range]` â€” má»i rule Ä‘á»u khÃ³a trong `html:not(.night-vision)` Ä‘á»ƒ giá»¯ nguyÃªn cháº¿ Ä‘á»™ Ä‘Ãªm Ä‘á».
  - `sw.js`: `skywardx-v3.6-sky223-1` (precache `accent-theme.js`, `accent-theme.css`).
  - `tests/sky-223-drag-lang-accent.test.mjs` (má»›i).
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/*.test.mjs` **`748/748` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (cháº¡y sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trÃªn báº£n build `dist/`:
  - `desktop-detail-dragged.png` (`1366Ã—768`): kÃ©o `#detail-sheet` `C33` trÃ¡i `320px` (`403 â†’ 83`, `141 â†’ 101`, `pdMoved: "1"`, khÃ´ng trÃ¹ng dáº¥u kÃ©o), nháº¥p Ä‘Ãºp tráº£ vá» `403`.
  - `settings-combobox-ember-desktop.png` (`1366Ã—768`): combobox `English (EN) âŒ„` (`170Ã—44`, `overflowsRow: false`), chá»n Cam (`ember`) â†’ táº¥t cáº£ nÃºt/pill/header/tab chuyá»ƒn sang `rgb(255, 159, 90)`.
  - `settings-combobox-jade-mobile.png` & `sky-dome-jade-mobile.png` (`390Ã—844`): chá»n Ngá»c (`jade`) â†’ Ä‘á»“ng bá»™ `rgb(74, 194, 154)`, `scrollW === innerW === 390`; báº­t Ä‘Ãªm Ä‘á» Ä‘á»•i `ui-mode`/`lang-pill` vá» `rgb(72, 11, 11)` (ghi chÃº: `#btn-set-license.account-primary` theo `account.css` cÅ© giá»¯ `rgb(232, 197, 128)` dÆ°á»›i lá»›p phá»§ Ä‘á» `#red-night`).
  - `lab-ember-drag-desktop.png` (`1366Ã—768`): `lab.html` nháº­n Cam (`rgb(255, 159, 90)` á»Ÿ `#lab-ui-pro` & `.acts .main`), kÃ©o `#panel` `1000 â†’ 860`, **0** lá»—i console; `index.html` chá»‰ cÃ³ `4Ã— /api/session 404` do server tÄ©nh.
  - áº¢nh: `docs/verification/sky-223/{desktop-detail-dragged,settings-combobox-ember-desktop,settings-combobox-jade-mobile,sky-dome-jade-mobile,lab-ember-drag-desktop}.png`.

## SKY-222 Â· Hide `#sys-motion-badge` Overlay & Remove "Tháº­t" / "Real" Wording from Spin Control

NhÃ¡nh: `main` (base `d74a508`), Ä‘áº©y tháº³ng lÃªn `origin/main`.

- **áº¨n badge Ä‘Æ°á»ng xoáº¯n (`index.html`)**: Giá»¯ pháº§n tá»­ `#sys-motion-badge` á»Ÿ tráº¡ng thÃ¡i `hidden = true; textContent = ""` khi báº­t chuyá»ƒn Ä‘á»™ng xoáº¯n `system3d` (khÃ´ng che quá»¹ Ä‘áº¡o Máº·t Trá»i; váº«n giá»¯ `#sys-motion-note` bÃªn trong báº£ng thu gá»n Ä‘á»ƒ khÃ´ng vá»¡ `window.__skyDebug.sysMotion().note`).
- **Bá» chá»¯ `"Tháº­t:"` / `"tháº­t"` (vÃ  `"Real:"` / `"Real"` tiáº¿ng Anh)**:
  - `app/astronomy/body-spin.js`: `periodText()` bá» tiá»n tá»‘ `"Tháº­t: "`/`"Real: "` (`"23 giá» 56 phÃºt/vÃ²ng"`, `"23 h 56 min per turn"`); `speedText()` Ä‘á»•i `"Tá»‘c Ä‘á»™ tháº­t"`/`"Real speed"` â†’ **`"Tá»‘c Ä‘á»™"`** / **`"Speed"`**.
  - `app/ui/spin-control.js`: chip Ä‘áº·t láº¡i Ä‘á»•i sang **`"âŸ² Tá»‘c Ä‘á»™ 1Ã—"`** / **`"âŸ² 1Ã— speed"`**.
  - `app/ui/help-chat.js`: Ä‘á»“ng bá»™ hÆ°á»›ng dáº«n má»¥c `spin` theo nhÃ£n má»›i.
  - `sw.js`: `skywardx-v3.6-sky222-1`.
  - Cáº­p nháº­t test: `tests/body-spin.test.mjs`, `tests/sky-219-no-inline-disclaimers.test.mjs`, `tests/e2e/app.e2e.mjs`, vÃ  ná»›i regex phiÃªn báº£n cache `sw.js` trong `tests/sky-220-fleet-launch-uimode.test.mjs`.
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/*.test.mjs` **`743/743` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (cháº¡y sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP (`390Ã—844` trÃªn `dist/`): `system3d` báº­t Ä‘Æ°á»ng xoáº¯n (`#sys-motion-badge` `hidden: true`, `display: none`, `noteLen: 629`), `orbit3d` (`10 giá» 39 phÃºt/vÃ²ng`, `âŸ² Tá»‘c Ä‘á»™ 1Ã—`, nháº¥n vá» `Tá»‘c Ä‘á»™`, `SkyBodySpin.periodText("Earth","vi") === "23 giá» 56 phÃºt/vÃ²ng"`, 0 chá»¯ `"tháº­t"`, 0 lá»—i JS/WebGL/asset cá»¥c bá»™ â€” chá»‰ `4Ã— /api/session 404` & `1Ã— celestrak 404`). áº¢nh: `docs/verification/sky-222/{system3d-helix-mobile,orbit3d-spin-mobile}.png`.

## SKY-220 & SKY-221 Â· Ship/Rocket Hangar, Aerospace Materials, Asteria Polish, Orbit PiP, Live Speed HUD & 1-Tap Basic/Pro Toggle

NhÃ¡nh: `main` (base `2f9611f`), Ä‘áº©y tháº³ng lÃªn `origin/main`.

- **SKY-220 (XÆ°á»Ÿng tÃ u/tÃªn lá»­a, váº­t liá»‡u, bá»‡ phÃ³ng Asteria, mÃ n hÃ¬nh nhá» Ä‘á»‹nh vá»‹ & tá»‘c Ä‘á»™ trá»±c tiáº¿p)**:
  - `assets/lab/fleet-catalog.js` (má»›i): há»£p nháº¥t 4 tÃ u chiáº¿n `.skm` (`elytra`, `nautilus`, `mobula`, `pelagos`) + dá»±ng 4 tÃªn lá»­a 3D nhiá»u táº§ng báº±ng code (`falcon9`, `saturnv`, `starship`, `ariane5`) vÃ  5 váº­t liá»‡u hÃ ng khÃ´ng (`titanium`, `steel`, `carbon`, `ceramic`, `akasha`); hÃ m `computeVehicleSpecs()` tÃ­nh Î”v theo Tsiolkovsky (chá»‰ nhÃ¢n `dryTons * mat.massFactor`), TWR, lá»±c Ä‘áº©y, nhiá»‡t Ä‘á»™, Ä‘á»™ bá»n kÃ©o; shader vá» tÃ u GLSL1 há»— trá»£ sRGB/HDR, micro-seam, Earthshine vÃ  xÃ  cá»« Akasha; sá»­a hÆ°á»›ng mÅ©i `LatheGeometry` (`rotateX(Math.PI / 2)`) vÃ  nÃ¢ng cáº¥p cÃ¡nh lÃ¡i Starship báº±ng `ExtrudeGeometry`.
  - `assets/lab/orbit-pip.js` (má»›i): mÃ n hÃ¬nh radar/quáº£ Ä‘á»‹a cáº§u mini `#orbit-pip` há»— trá»£ DPR â€” hiá»ƒn thá»‹ máº·t cáº¯t phÃ³ng tá»« Äiá»ƒm Nemo (`NEMO` â†’ `100 km` â†’ `340 km`) khi `phase === "nemo"` vÃ  Ä‘á»‹a cáº§u quay + quá»¹ Ä‘áº¡o dá»± kiáº¿n + vá»‡t bay + tá»a Ä‘á»™ `lat/lon` + nÃºt `ðŸŽ¯ Soi tÃ u` / `ðŸŒ ToÃ n cáº£nh` khi `phase === "orbit"`, Ä‘á»‹nh dáº¡ng gá»n trÃªn mobile (`118px` canvas trong khung `132px`).
  - `assets/starflight/asteria.mjs`: nÃ¢ng cáº¥p Ã¡nh sÃ¡ng hoÃ ng hÃ´n + 4 trá»¥ Ä‘Ã¨n pha cÃ³ nÃ³n sÃ¡ng, 3 bá»“n cáº§u LOX/LH2 + Ä‘Æ°á»ng á»‘ng, bÃ£i trá»±c thÄƒng `H`, radar quay, Ä‘Ã¨n bÃ¡o Ä‘á» nháº¥p nhÃ¡y, rÃ£nh xáº£ lá»­a phÃ¡t sÃ¡ng, hÆ¡i láº¡nh LOX bá»‘c khÃ³i (`cryoGroup`), luá»“ng lá»­a kÃ©p cÃ³ Ä‘Ä©a Mach (`plumeCore`), vÃ  `setVehicle(shipId, matId)`.
  - `lab.html`, `assets/lab/lab.js`, `assets/lab/ground.js`: gáº¯n `#flight-hud` (luÃ´n hiá»‡n tá»‘c Ä‘á»™ thá»±c, pha bay, Ä‘á»™ cao/Mach), `#orbit-pip`, báº£ng thÃ´ng sá»‘ 6 Ã´ `.spec-card` (`74,4MNÂ·380s` khÃ´ng cáº¯t chá»¯), camera bÃ¡m tÃ u `camFocus: "ship"`, cá»•ng `proOnly` cho Ä‘iá»u khiá»ƒn nÃ¢ng cao; tinh chá»‰nh `#tabs` cÃ³ fade mask pháº£i, `#orbit-pip` `132px` trÃ¡nh mÃ©p TrÃ¡i Äáº¥t trÃªn `390Ã—844`, vÃ  `.acts button` dÃ¹ng `flex: 1 1 auto; min-width: max-content` Ä‘á»ƒ cáº£ 4 nÃºt náº±m gá»n 1 hÃ ng (khÃ´ng trÃ n hay chá»“ng chá»¯).
  - `assets/starflight/exterior.mjs`, `starflight.html`, `assets/starflight/main.mjs`: Ä‘á»“ng bá»™ chá»n tÃ u & váº­t liá»‡u (`#fleet-pick`, `#mat-pick`, `setMaterial`).
- **SKY-221 (Gáº¡t 1 cháº¡m `Basic | Pro`)**:
  - `index.html` (`#ui-mode-wrap`: `#ui-mode-basic`/`#ui-mode-pro`), `lab.html` (`#lab-ui-wrap`: `#lab-ui-basic`/`#lab-ui-pro`), `app/ui/ux-controls.js`, `app/localization/i18n-v32.js`, `assets/i18n-locales.js`, `assets/ui-upgrade.css`: Ä‘á»“ng bá»™ `skyward_ui_complexity` vÃ  há»— trá»£ `?ui=basic`/`?ui=pro`, giá»¯ nguyÃªn nhÃ£n `uiModeBasic`/`uiModeAdvanced` trong CÃ i Ä‘áº·t Ä‘á»ƒ khá»›p clip giá»ng Ä‘á»c `feature-guide.js`. `html.ui-basic` áº©n gá»n `#voice-mic-search`, `#btn-help-chat`, `#hud-telemetry-pill`, `#btn-immersive`, `#btn-toggle-fullscreen`, `#btn-guide`, `#btn-toggle-timemachine`, `#sky-quick-chips`, `#sky-compass-bar`, `#sky-zoom-rocker`, `#sky-loc-badge` vÃ  cÃ¡c má»¥c phá»¥ trong `#sky-tools-popover`.
  - `sw.js`: `skywardx-v3.6-sky220-1` (precache `fleet-catalog.js`, `orbit-pip.js`).
  - `tests/sky-220-fleet-launch-uimode.test.mjs` (má»›i) + ná»›i regex tÃªn cache trong `tests/sky-219-no-inline-disclaimers.test.mjs`.
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/*.test.mjs` **`743/743` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (cháº¡y sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trÃªn báº£n build `dist/`:
  - `lab.html` (`390Ã—844` & `1366Ã—768`): `Starship Â· ThÃ©p 304L` trÃªn Äiá»ƒm Nemo (`19 km`, `656 m/s`, `Mach 1,9`, `VÆ¯á»¢T TRá»œI`, mÅ©i hÆ°á»›ng tháº³ng lÃªn), trong LEO, vÃ  gÃ³c soi tÃ u desktop (`74,4MNÂ·380s` Ä‘á»§ chá»¯, `.acts button` `ok: true` cáº£ 4 nÃºt cÃ¹ng hÃ ng `y: 606`, **0** lá»—i JS/WebGL/shader); cÅ©ng Ä‘Ã£ xem trÆ°á»›c `Pelagos Â· Akasha` hÆ°á»›ng mÅ©i chuáº©n.
  - `index.html` (`390Ã—844`): `Basic` & `Pro` chuyá»ƒn 1 cháº¡m, `#brand-row` cÃ¢n xá»©ng (`scrollW === innerW === 390`), 0 chá»“ng láº¥n (chá»‰ `4` láº§n `GET /api/session 404` do server tÄ©nh).
  - áº¢nh: `docs/verification/sky-220/{lab-orbit-pad-mobile,lab-orbit-space-mobile,lab-orbit-chase-desktop,index-basic-mobile,index-pro-mobile}.png`.

## SKY-219 Â· Remove Inline Simulation, Illustrative & Source Disclaimers Across UI

NhÃ¡nh: `main` (base `0491aa7`), Ä‘áº©y tháº³ng lÃªn `origin/main`.

- **Gá»¡ chÃº thÃ­ch mÃ´ phá»ng/minh hoáº¡/nguá»“n ná»™i tuyáº¿n (18 file)**:
  - `app/ui/spin-control.js`: chip Ä‘áº·t láº¡i Ä‘á»•i tá»« `"minh hoáº¡ â€¢ vá» tá»‘c Ä‘á»™ tháº­t"` / `"illustrative â€¢ back to real speed"` â†’ **`"âŸ² Tá»‘c Ä‘á»™ tháº­t"`** / **`"âŸ² Real speed"`**.
  - `app/ui/cosmos-media.js`: nhÃ£n Ã¢m thanh Big Bang Ä‘á»•i sang **`"Ã‚m thanh"`** / **`"Sound"`** (bá» `"(mÃ´ phá»ng)"`).
  - `app/ui/dso-gallery.js`, `assets/equations-ui.js`, `app/ui/whatif-view.js`: bá» hiá»ƒn thá»‹ credit áº£nh/note Ä‘á»™ sÃ¢u trong detail & viewer DSO; bá» badge `.eq-provenance` vÃ  footer `Nguá»“n khoa há»c:`/`Source:` trong `buildCardElement()`; bá» `.wi-kind` vÃ  dÃ²ng `L.source`/`L.scope`.
  - `app/physics/lab-ui.js`, `app/ui/help-chat.js`: lÃ m gá»n cÃ¢u giáº£i thÃ­ch Ã¢m thanh (bá» `"Ã‚m thanh tá»•ng há»£p minh hoáº¡..."`, `"(${meta.methodEn/Vi})"`, `"Nguá»“n mÃ´ hÃ¬nh:"`).
  - `assets/my-sky/{ui,birth-ui,two-skies,reflection}.js`, `assets/lab/{ground,dyson,cosmos-flight}.js`, `assets/starflight/{launch,main}.mjs`: bá» badge `"MÃ´ phá»ng"`/`"Simulated"`, note `"illustrative"`, `"Â· DEM tháº­t LRO"`, nhÃ£n giáº£ thuyáº¿t/trÃ­ch dáº«n dÃ i trong UI.
  - `index.html`: áº©n `#cos-illus`, `#cos-ep-src`, `#cos-ep-tag`, `#life-src`, `#det-cat-credit`, `#det-const-art-credit`, `#det-sound-badge`, `#det-sound-method`, `#det-map-note`, `#pl-aud-info-badge`, `#pl-aud-info-method`, wrapper `#loc-data-credits`, wrapper `#tm-ephemeris-badge`; gá»¡ `.pl-aud-prov-pill` Ä‘á»™ng, bá» `t("texCredits")` khá»i `#orb-fx-fact`, Ä‘á»“ng bá»™ `#missions-sub` tÄ©nh vá»›i JS, bá» tag `[Minh há»a]`/`[MÃ´ hÃ¬nh lÃ½ thuyáº¿t]` trong `#det-quantum-body`. `sw.js`: `skywardx-v3.6-sky219-1`.
- **Giá»¯ nguyÃªn tuÃ¢n thá»§ giáº¥y phÃ©p & kiá»ƒm thá»­ ná»n**: Váº«n giá»¯ `<details id="pf-sources">` Ä‘ang thu gá»n á»Ÿ cuá»‘i tab `TÃ´i`, toÃ n bá»™ file `CREDITS.md`, cÃ¡c cÃ¢u Ä‘Ã£ thu Ã¢m trong `app/ui/feature-guide.js`, vÃ  cÃ¡c trÆ°á»ng metadata ná»™i bá»™ trong JS (`provenance`, `dataKind`, `methodVi`/`methodEn`, `item.credit`, `DISCLAIMER`, `buildCardsSpec()`).
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/sky-219-no-inline-disclaimers.test.mjs` + ná»›i regex tÃªn cache `tests/sky-218-hud-tools-layout.test.mjs` â†’ toÃ n bá»™ `tests/*.test.mjs` **`738/738` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (cháº¡y sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP (`390Ã—844` trÃªn `dist/`): `orbit3d` Saturn (`âŸ² Tá»‘c Ä‘á»™ tháº­t`, cÃ¡ch nÃºt zoom `8px`), chi tiáº¿t Saturn & `M16` (`visibleBad: []`), `#cos-modal` Big Bang (`#cos-illus`/`#cos-ep-src`/`#cos-ep-tag` `display: none`, nÃºt `ðŸ”Š Ã‚m thanh`), `#physics-lab-dock` tab `ðŸŽ§ Ã‚m / Xuáº¥t` vá»›i Crab Pulsar Ä‘ang chá»n (`visiblePills: 0`, badge/method `display: none`) â€” **0** lá»—i JS/WebGL/asset cá»¥c bá»™ (chá»‰ `4` láº§n `GET /api/session` `404` do server tÄ©nh). áº¢nh: `docs/verification/sky-219/{orbit3d-saturn-spin-mobile,detail-m16-mobile,bigbang-mobile,lab-audio-mobile}.png`.

## SKY-218 Â· Right-Rail Flush Alignment, Unified "CÃ´ng cá»¥" (+ Lab Inside), Hidden Planet Strip & Compact Bottom-Right Spin Control

NhÃ¡nh: `main` (base `6751c66`), Ä‘áº©y tháº³ng lÃªn `origin/main`.

- **1. `#btn-red-night` sÃ¡t mÃ©p pháº£i (`index.html`)**: GÃ¡n `grid-column: 2; justify-self: end;` cho `#btn-red-night`, `#btn-immersive`, `#btn-toggle-fullscreen`, `#btn-guide` á»Ÿ mobile (`width: 44px` trÃªn cáº£m á»©ng khá»›p pixel `redImmDiff === 0`). á»ž desktop `sk-wide`, dÃ n Ä‘á»u 4 nÃºt cÃ¹ng 1 hÃ ng (`grid-template-columns: repeat(4, minmax(0, 1fr))` kÃ¨m `min-width: 0; min-height: 0; height: 32px` â†’ cáº£ 4 nÃºt Ä‘á»u `29Ã—32px`, tháº³ng mÃ©p pháº£i `1356px`).
- **2. ÄÆ°a PhÃ²ng thÃ­ nghiá»‡m vÃ o `CÃ´ng cá»¥` & Ä‘á»“ng bá»™ tÃªn `CÃ´ng cá»¥`/`Tools` (`index.html`, `assets/orbit-tools.{js,css}`, `assets/i18n-locales.js`, `app/ui/{help-chat,feature-guide}.js`, `assets/audio/guides/`)**: Chuyá»ƒn `#btn-lab` vÃ o `#sky-rail-scroll`, áº©n khi `.rail-collapsed`, cá»™ng vÃ o sá»‘ Ä‘áº¿m `â˜° CÃ´ng cá»¥ (N)` trong `syncRailMore()` (vÃ  theo dÃµi class cá»§a `btn-lab` báº±ng `MutationObserver`), thÃªm `#btn-tools-lab` (`PhÃ²ng thÃ­ nghiá»‡m`) bÃªn trong `#sky-tools-popover`. Äá»•i toÃ n bá»™ nhÃ£n nÃºt/tiÃªu Ä‘á» `Lá»›p`/`Layers`/`TÃ¹y chá»n`/`View settings` â†’ `CÃ´ng cá»¥`/`Tools` trÃªn cáº£ 5 cháº¿ Ä‘á»™ vÃ  7 ngÃ´n ngá»¯ (`en`, `vi`, `zh`, `ja`, `ko`, `es`, `hi`); Ä‘á»“ng bá»™ `feature-guide.js` vÃ  gá»¡ 4 clip MP3 cÅ© (`en-13ddc234`, `en-89fcea31`, `vi-b179a572`, `vi-b5afb771`) khá»i `assets/audio/guides/` + `manifest.js` (cÃ²n 270 clip; 4 cÃ¢u Ä‘Ã³ táº¡m fallback giá»ng thiáº¿t bá»‹ tá»›i khi thu láº¡i).
- **3. áº¨n dáº£i hÃ nh tinh `#sys-strip` (`index.html`)**: Trong `sysStripSync()` Ä‘áº·t `el.hidden = true` vÃ  gá»¡ `data-strip` Ä‘á»ƒ khÃ´ng che hÃ nh tinh (nhÆ° Sao Thá»•).
- **4. Thu gá»n `#spin-ctl` & dá»i xuá»‘ng gÃ³c dÆ°á»›i pháº£i (`assets/spin-control.css`, `app/ui/spin-control.js`, `index.html`)**: Thu nhá» nÃºt `30Ã—30px`, bá» xuá»‘ng dÃ²ng tá»‘c Ä‘á»™, `max-width: 224px` (hiá»ƒn thá»‹ Ä‘á»§ `"Tháº­t: 10 giá» 39 phÃºt/vÃ²ng"` khÃ´ng cáº¯t chá»¯), `font-size >= 11px` (icon `â¸`/`â–¶` `13px`), `drawSpinControl()` tá»± Ä‘á»™ng cÄƒn `right`/`bottom` nÃ© `#sky-zoom-rocker` trÃªn mobile (`8px` khoáº£ng cÃ¡ch, ngang Ä‘Ã¡y `698px`) vÃ  nÃ© cá»™t báº£ng pháº£i trÃªn desktop `sk-wide`. `sw.js`: `skywardx-v3.6-sky218-1`.
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/sky-218-hud-tools-layout.test.mjs` + toÃ n bá»™ `tests/*.test.mjs` **`728/728` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `core` (cháº¡y sau `full`) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trÃªn báº£n build `dist/`: kiá»ƒm tra `system3d` Saturn (thu gá»n & má»Ÿ rá»™ng `CÃ´ng cá»¥ (10)`), `orbit3d` Saturn (`â˜° CÃ´ng cá»¥` + modal cÃ³ `#btn-lab`), `dome2d` (`CÃ”NG Cá»¤` + `#btn-tools-lab`), desktop `1366Ã—768` (4 icon `29Ã—32px` Ä‘á»u tÄƒm táº¯p) â€” **0** lá»—i JS (chá»‰ `/api/session` & `celestrak.org` 404 do server tÄ©nh). áº¢nh: `docs/verification/sky-218/{system3d-saturn-mobile-collapsed,system3d-saturn-mobile-expanded,orbit3d-saturn-mobile-tools,dome2d-mobile-tools,system3d-desktop}.png`.

## SKY-217 Â· Unified Deep-Space Void Backdrop & Cinematic 3D DSO Lighting/Parallax

NhÃ¡nh: `main` (base `56d4c24`), Ä‘áº©y tháº³ng lÃªn `origin/main`.

- **Ná»n vÅ© trá»¥ Ä‘á»“ng nháº¥t (`cockpit3d` & `orbit3d`)**: ThÃªm `deepSpaceBackdrop(opts)` trong `assets/dso-render.js` (dÃ¹ng chung vá»›i `assets/sky-webgl.js`, Ä‘á»“ng bá»™ triáº¿t lÃ½ `system3d` / `SKY-213`), truyá»n `ckCurDistLy` & `orbitDistLy` tá»« `index.html`. Táº¯t háº³n ná»n Milky Way, haze sÃ n vÃ  tia warp khi Ä‘Ã£ tá»›i DSO hoáº·c rá»i vÃ¹ng lÃ¢n cáº­n Máº·t Trá»i; táº¯t sao NgÃ¢n HÃ  khi ra ngoÃ i thiÃªn hÃ  (`M31` / `M87` = `#000000` tuyá»‡t Ä‘á»‘i), giá»¯ ná»n sao nháº¹ há»£p lÃ½ á»Ÿ Há»‡ Máº·t Trá»i (`Saturn`).
- **Ãnh sÃ¡ng, phá»‘i cáº£nh & Ä‘á»™ nÃ©t khi zoom gáº§n (`assets/dso-render.js`, `app/ui/dso-app.js`, `assets/sky-webgl.js`)**: NÃ¢ng cáº¥p `SURFACE_VS`/`SURFACE_FS` thÃ nh 3 lá»›p (rear scatter, hero relief vá»›i micro-normal + directional lighting + rim glow khÃ³a trong vÃ¹ng Ä‘á»¥c `innerMask` + unsharp detail theo Ä‘á»™ zoom + viá»n tan má»m `softA`, foreground ionized veil); bo pháº³ng Ä‘á»™ ná»•i quanh rÃ¬a (`zMask`), `uD >= 3.2`, thu gá»n `uLayerZ` khi zoom gáº§n, tia sao JWST 6 cÃ¡nh tráº¯ng tinh táº¿ hÆ¡n (`STAR_FS`), tÄƒng sÃ¡ng khÃ­ gÃ³c nghiÃªng sÃ¢u (`VOL_FS`), luÃ´n nÃ¢ng cáº¥p `-l.webp` 1024px ká»ƒ cáº£ trÃªn `lowTier`, Ä‘á»“ng bá»™ Red Night Vision (`nightVis`) vÃ  sá»­a `ReferenceError: nightVis is not defined` trong `updateOrbitTargetLegacy`. `sw.js`: `skywardx-v3.6-sky217-1`.
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/sky-217-dso-cinematic-void.test.mjs` + toÃ n bá»™ `tests/*.test.mjs` **`722/722` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `full` = **166M**, `core` (cháº¡y sau cÃ¹ng) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP (`390Ã—844` trÃªn báº£n build `dist/`): `M16-l.webp`, `M31-l.webp`, `NGC3324-l.webp` Ä‘á»u `200`, **0** lá»—i JS/WebGL (chá»‰ `/api/session` 404 do server tÄ©nh cá»¥c bá»™); `M31` 4 gÃ³c `(0,0,0)`, `M16` cockpit zoom gÃ³c void `(0,0,0)`. áº¢nh: `docs/verification/sky-217/{cockpit-m16-zoom-mobile,orbit-m16-zoom-mobile,orbit-m31-void-mobile,orbit-ngc3324-zoom-mobile,orbit-saturn-mobile}.png`.

## SKY-213 .. SKY-216 Â· Cosmic Void, Birth Sky Full-Screen/HUD, Target HUD Travel CTA & JWST DSO Upgrade

NhÃ¡nh: `main` (base `0962290`), 4 commit atomic Ä‘áº©y tháº³ng lÃªn `origin/main`.

- **`SKY-213` (Cosmos Flight Pure Void)**: `assets/lab/cosmos-flight.js` & `tests/lab.test.mjs` â€” thÃªm `backdropWeights(logD)`, uniform `uMilkyFade`/`uStarFade` Ä‘Æ°a ná»n trá»i vá» Ä‘en tuyá»n `#000000` ngoÃ i thiÃªn hÃ , táº¯t tia warp sau `galaxy`, giáº£m bloom dáº§n (`0.11 â†’ 0.035`) á»Ÿ `46,5 tá»· ly`, thÃªm mÃ´ táº£ `horizon` VI/EN, tá»± dá»«ng `st.flying = false` táº¡i chÃ¢n trá»i háº¡t. áº¢nh: `docs/verification/sky-213/{horizon-void-mobile,lani-void-mobile,earth-stars-mobile}.png` (gÃ³c `horizon` `(20,20,25)`, gÃ³c `lani` `(12,12,13)`).
- **`SKY-214` (My Birth Sky FOV, HUD & Full-Screen)**: `assets/my-sky/{session.js,ui.js,my-sky.css}`, `index.html`, `tests/my-sky-{session,birth-ui}.test.mjs` â€” giá»¯ nguyÃªn FOV/zoom khi scrub/recenter (`opts.initial`), lÃ m gá»n `#mysky-hud` (`374Ã—58`, 4 nÃºt â‰¥44Ã—44, 0 cáº¯t chá»¯), áº©n compass chá»“ng láº¥n (`opacity: 0`), tÃ¡ch nÃºt ná»•i `#mysky-recenter-btn`, sá»­a `S.onChange((st) => ...)` Ä‘á»ƒ kÃ©o trá»i hiá»‡n ngay nÃºt `â—Ž CÄƒn giá»¯a`, thÃªm cháº¿ Ä‘á»™ toÃ n mÃ n hÃ¬nh `.phone-shell.mysky-full` (`#mysky-full-btn` / `#mysky-exit-full-btn`, Escape/Back thoÃ¡t full view trÆ°á»›c). áº¢nh: `docs/verification/sky-214/{birth-hud-mobile,birth-hud-recenter-mobile,birth-fullscreen-mobile,birth-fullscreen-desktop}.png`.
- **`SKY-215` (Target HUD Travel CTA)**: `index.html`, `assets/i18n-locales.js`, `tests/sky-215-thud-fly.test.mjs` â€” thÃªm nÃºt `#thud-btn-fly` (`ðŸš€ Du hÃ nh` / `ðŸš€ Travel`, Ä‘á»§ 7 ngÃ´n ngá»¯) phÃ­a trÃªn hÃ ng 3 nÃºt trong `#target-hud`, ná»‘i `thudFlyDest(state.lockedTarget)` â†’ `cockpitFlyNow(dest)`. áº¢nh: `docs/verification/sky-215/{thud-m16-mobile,cockpit-m16-flying-mobile}.png`.
- **`SKY-216` (JWST M16/NGC3324 & Sharp 3D DSOs)**: `tools/dso-photos.source.json`, `assets/dso/{M16,NGC3324}-{s,m,l}.webp`, `assets/dso/{M16,NGC3324}.pts.bin`, `assets/dso/manifest.js`, `assets/dso/CREDITS.md`, `assets/dso-render.js`, `app/ui/dso-gallery.js`, `assets/nebula/{list.js,nebula.js}`, `tests/nebula.test.mjs`, `index.html`, `sw.js` (`skywardx-v3.6-sky216-1`) â€” nÃ¢ng cáº¥p `M16` lÃªn ESA/Webb `weic2216b` (`6,500 ly`, JWST) & `NGC3324` lÃªn `weic2205a` (`heroRot: 103.0`), giá»¯ áº£nh kÃ­nh thiÃªn vÄƒn sáº¯c nÃ©t trá»±c diá»‡n trong `orbit3d`/`cockpit3d` qua `photoKeep`, xoay `heroRot` trong detail/view/gallery (sá»­a `IC434` & `NGC3324`). áº¢nh: `docs/verification/sky-216/{m16-orbit-mobile,m16-detail-mobile,ic434-orbit-mobile,ngc3324-orbit-mobile}.png`.
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: `tests/*.test.mjs` **`719/719` PASS (`0` FAIL)**; `worker/test/account.test.mjs` **`24/24` PASS**; `mobile/subscription.test.mjs` **`10/10` PASS**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `full` = **166M**, `core` (cháº¡y sau cÃ¹ng) = **140M**; `mobile/www/` = **44M** (< 50 MB). Chrome DevTools MCP trÃªn báº£n build `dist/`: 0 lá»—i JS/WebGL/asset (chá»‰ `/api/session` 404 do server tÄ©nh cá»¥c bá»™).

## SKY-203 .. SKY-212 Â· My Cosmic Journey (A1â€“C3) & Astronomer Red Night Vision

NhÃ¡nh: `feat/sky-200-lab-cinematic-overhaul` â†’ merged fast-forward vÃ o `main`. ADR: [`docs/ADR-005-my-cosmic-journey.md`](ADR-005-my-cosmic-journey.md).

- **A1â€“A3 (`SKY-203` `4399cd8`, `SKY-204` `b0caeaf`, `SKY-205` `0651f20`)**: `app/astronomy/my-star.js` v2.0.0 sá»­a lá»—i rÆ¡i bÆ°á»›c cuá»‘i cá»­a sá»• 365 ngÃ y (`while`), bisection chÃ­nh xÃ¡c, `validateObserver` cháº¥p nháº­n tá»a Ä‘á»™ `0`, `sampleTrack` tÃ¡ch `EQJ stars` vs `Alt/Az tonight`; `assets/my-sky/{session,ui,overlay,my-sky.css}` quáº£n lÃ½ phiÃªn táº¡m, observer isolation, `0.00 px` parity trÃªn `dome2d`/`globe3d` + nghá»‹ch hÃ nh Sao Thá»§y 4/2024.
- **B1â€“B3 (`SKY-206` `2411da0`, `SKY-207` `89c5956`, `SKY-208` `f89ca6e`)**: `assets/my-sky/birth.js` giáº£i giá» dÃ¢n sá»± theo mÃºi giá» IANA lá»‹ch sá»­ + DST (`exact`/`ambiguous`/`nonexistent`/`estimated`/`illustrative`); `birth-ui.js` dá»±ng Birth Sky ban ngÃ y tháº­t + nÃºt *"Show stars behind daylight"*, áº©n `#wow-card` khi vÃ o My Sky, thá»­ khÃ´ng lÆ°u; `reflection.js` tÃ­nh gÃ³c chiáº¿u thuáº§n (`[]` khi rá»—ng, Ä‘Ã£ bá» fallback giáº£ Jupiterâ€“Sun 120Â° khá»i `computeMergedVia()`), tháº» 3 pháº§n cÃ³ nguá»“n, nhÃ£n `Today`/`At this moment`, cáº£nh bÃ¡o chuyá»ƒn Táº¿t Cá»­u Diá»‡u qua `SkyLunar`.
- **C1â€“C3 (`SKY-209` `e7356ac`, `SKY-210` `38e49e2`, `SKY-211` `fe152e9`)**: `two-skies.js` (vÃ²ng trÃ²n vÃ ng â—‹ vs hÃ¬nh thoi xanh â—‡ nÃ©t Ä‘á»©t, Ä‘á»‘i xá»©ng Aâ†”B, phá»§ EQJ, ngÆ°á»i thá»© 2 táº¡m khÃ´ng lÆ°u, NgÃ y chÃºng ta gáº·p nhau); `export.js` (`9:16` `1080Ã—1920` / `16:9` máº·c Ä‘á»‹nh áº©n toÃ n bá»™ tÃªn/ngÃ y/nÆ¡i, tÃªn tá»‡p `skywardx-sky.png`, clip 9s Pro cÃ³ fallback & dá»n tÃ i nguyÃªn, `shareLink()` tráº£ `""` vÃ  bá» qua `AbortError`); `reminders.js` (nháº¯c lá»‹ch cá»¥c bá»™ trong app, chá»‘ng trÃ¹ng, xÃ³a theo ngÆ°á»i, fallback bá»™ nhá»› khi háº¿t quota, `.ics` UTC khÃ´ng PII, khÃ³a theo `SkyLicense.can(...)`).
- **Red Night Vision (`SKY-212` `d65522f` + fix typography `9.5px`/`9px` â†’ `11px`)**: KhÃ´i phá»¥c nÃºt 1 cháº¡m `#btn-red-night` trÃªn `#sky-right-rail`, thÃªm `#mysky-red-btn` trÃªn `#mysky-hud`, thÃªm switch `#set-opt-nightvis` trong Settings, Ä‘á»“ng bá»™ 7 ngÃ´n ngá»¯ (`en`, `vi`, `zh`, `ja`, `ko`, `es`, `hi`), sá»­a tÆ°Æ¡ng pháº£n Ä‘á»-trÃªn-Ä‘á» cho pill `#lang-pill-en` & modal, Ä‘á»“ng bá»™ `skw_red_night_v1` sang `lab.html` + `assets/lab/lab.js`. `sw.js`: `skywardx-v3.6-sky212-1`.
- **Kiá»ƒm chá»©ng & ÄÃ³ng gÃ³i**: Targeted `51/51` PASS; Worker `24/24` PASS; Mobile `10/10` PASS; ToÃ n bá»™ `tests/*.test.mjs` **`714/714` PASS, `0` FAIL**; `lint_stories.js` OK; `check_location_data.js` OK; `dist/` `full` = **166M**, `core` (cháº¡y sau cÃ¹ng) = **140M**; `mobile/www/` = **44M** (< 50 MB). Kiá»ƒm thá»­ Chromium tháº­t (Chrome DevTools MCP) trÃªn báº£n build `dist/` qua 5 kÃ­ch thÆ°á»›c (`320Ã—568`, `390Ã—844`, `412Ã—915`, `844Ã—390`, `1366Ã—768`): `overflow: false`, `pngW: 1080, pngH: 1920, litRatio: 0.692`, `redOffOk: true`, `restoredTab: true`, `jaBadge: "JA"`, 0 lá»—i JS/asset (chá»‰ `GET /api/session` 404 do server tÄ©nh cá»¥c bá»™). Ghi chÃº trung thá»±c: mÃ´i trÆ°á»ng local thiáº¿u Playwright npm (`NO_PLAYWRIGHT`), kiá»ƒm chá»©ng E2E thá»±c hiá»‡n qua Chrome DevTools MCP. áº¢nh: `docs/verification/my-cosmic-journey/` & `docs/verification/sky-212/`.

## SKY-202 Â· Sky Dome default, branded splash, rocker/icon UX & EN-first 7 locales

NhÃ¡nh: `feat/sky-200-lab-cinematic-overhaul` (tiáº¿p ná»‘i `b948d8a`).

- **Giao diá»‡n khá»Ÿi Ä‘á»™ng & máº·c Ä‘á»‹nh**: VÃ o tháº³ng `dome2d`, `atmosphereOn: false`, `showConstellationArt: true`. ThÃªm splash `#app-splash` (`SKYWARDX` / `by LSN`, tá»± má» sau 1,1 s, há»— trá»£ cháº¡m bá» qua vÃ  `prefers-reduced-motion`).
- **Tá»‘i Æ°u Ä‘iá»u khiá»ƒn**: Chuyá»ƒn `#btn-chip-embody` (Nháº­p vai / Role-play) vÃ o `#chip-more`. Thu gá»n `#sky-zoom-rocker` máº·c Ä‘á»‹nh (`.rk-collapsed` + `#btn-rocker-toggle`). Äá»•i icon `#btn-zoom-fit` (khung 4 gÃ³c + tÃ¢m), `#btn-immersive` (máº¯t gáº¡ch chÃ©o), vÃ  `#btn-help-chat` / `#btn-ea-help` (biá»ƒu tÆ°á»£ng `?`).
- **Äa ngÃ´n ngá»¯ EN Ä‘á»©ng trÆ°á»›c + 7 ngÃ´n ngá»¯**: Táº¡o `assets/i18n-locales.js` (`en`, `vi`, `zh`, `ja`, `ko`, `es`, `hi`, non-VI fallback vá» `en`, khÃ´ng bao giá» rÃ² rá»‰ `vi`). Äáº·t EN trÆ°á»›c VI á»Ÿ header vÃ  Settings, thÃªm dropdown `#lang-menu`, badge 2 chá»¯ hoa (`JA â–¾`â€¦), sá»­a `conLabelText`, `wAz`/`wAlt`/`wLive`, `syncLocationUI`, `syncAppModeUI`, `syncV31HudVisibility`. `sw.js`: `skywardx-v3.6-sky202-1`.
- **Kiá»ƒm tra**: `tests/sky-202-ui-locales.test.mjs`, `ui-i18n-ux`, `comfort`, `help-chat`, `cosmic-audio-compass` **`34/34` PASS**. Cáº­p nháº­t `SKY-068`/`SKY-069` trong `tests/e2e/app.e2e.mjs`. áº¢nh: `docs/verification/sky-202/{splash,dome-default,rocker-expanded,lang-menu,ja-locale,more-roleplay,desktop}.png`.

## SKY-201 Â· SiÃªu Ä‘Ã¡m Laniakea: DÃ²ng váº­n tá»‘c 3D, Váº­t HÃºt Lá»›n (Norma) & Cháº¥m Ä‘á» Dáº£i NgÃ¢n HÃ 

NhÃ¡nh: `feat/sky-200-lab-cinematic-overhaul` (tiáº¿p ná»‘i `4247840`).

- **XÃ¡c minh khoa há»c**: Kháº³ng Ä‘á»‹nh Ä‘Ãºng cÃ¡c dá»¯ kiá»‡n cá»‘t lÃµi (Tully, Courtois, Hoffman & PomarÃ¨de, *Nature* 2014, ÄH Hawaii, Cosmicflows-2: rá»™ng ~520 triá»‡u ly / ~160 Mpc, chá»©a ~100.000 thiÃªn hÃ  lá»›n, khá»‘i lÆ°á»£ng ~10Â¹â· Mâ˜‰, Dáº£i NgÃ¢n HÃ  á»Ÿ vÃ¹ng rÃ¬a Ä‘á»• vá» Váº­t HÃºt Lá»›n/Norma). Ghi rÃµ lÆ°u Ã½: báº£n Ä‘á»“ sá»£i vÃ ng lÃ  dÃ²ng váº­n tá»‘c Ä‘áº·c trÆ°ng (khÃ´ng pháº£i áº£nh chá»¥p kÃ­nh thiÃªn vÄƒn), cháº¥m Ä‘á» phÃ³ng to Ä‘á»ƒ dá»… tháº¥y, Laniakea khÃ´ng liÃªn káº¿t háº¥p dáº«n vÄ©nh viá»…n, vÃ  Cosmicflows-4 (Valade & cs., *Nature Astronomy* 2024) gá»£i Ã½ cÃ³ thá»ƒ náº±m trong lÆ°u vá»±c Shapley lá»›n hÆ¡n.
- **Thay Ä‘á»•i**:
  - `assets/cosmic-map.js`: bá»• sung siÃªu dá»¯ liá»‡u chuáº©n cho `LANIAKEA`, hÃ m thuáº§n xÃ¡c Ä‘á»‹nh `buildLaniakeaFlows(opts)` (sá»£i vÃ ng há»™i tá»¥ Norma, sá»£i xanh lÆ°u vá»±c lÃ¢n cáº­n Perseus/Coma/Shapley, nhÃ¡nh ná»•i báº­t `kind=2` tá»« NgÃ¢n HÃ , Ä‘Ã¡m háº¡t má»‹n), vÃ  `info` song ngá»¯ cho má»¥c `Laniakea`.
  - `assets/sky-webgl.js`: thay 12 Ä‘Æ°á»ng tháº³ng má» á»Ÿ cáº¥p `lani` báº±ng dÃ²ng cháº£y 3D uá»‘n cong, háº¡t má»‹n, hÃ o quang vÃ ng Norma vÃ  má»‘c Ä‘á» NgÃ¢n HÃ ; báº£o toÃ n ~10.000 thiÃªn hÃ  OpenNGC/LVDB tháº­t vÃ  chá»n Ä‘iá»ƒm (`L.pick`).
  - `assets/lab/cosmos-flight.js` & `assets/lab/lab.js`: nÃ¢ng cáº¥p táº§ng Laniakea trong `lab.html?exp=fast` vá»›i shader xung dÃ²ng cháº£y, cháº¥m Ä‘á» Ä‘áº·c ná»•i báº­t, giáº£m dá»‹ch xanh ná»n trá»i khi dá»«ng/ngáº¯m Laniakea, tÄƒng ngÆ°á»¡ng chá»‘ng chá»“ng nhÃ£n (`88 -> 160 px`).
  - `assets/lab/narration.js` & `assets/catalog/stories.js`: thÃªm chÆ°Æ¡ng audio song ngá»¯ `laniakea` vÃ  cáº­p nháº­t truyá»‡n `Laniakea` (`lint ok`). `sw.js`: `skywardx-v3.6-sky201-1`.
  - `tests/lab.test.mjs`: thÃªm test `SKY-201` (táº¥t Ä‘á»‹nh, biÃªn, hÃ¬nh há»c vÃ¹ng rÃ¬a ~150 Mly / Norma ~220 Mly, `info`, narration).
- **Báº±ng chá»©ng**: `docs/verification/sky-201/{lab-laniakea,lab-laniakea-mobile,uni-laniakea}.png`, `tests/lab.test.mjs` `8/8`, `tests/*.test.mjs` `669/669`, `lint_stories.js` ok, `check_location_data.js` OK, `build-site.mjs` & `mobile` build OK.

## SKY-200 Â· NÃ¢ng cáº¥p toÃ n diá»‡n `lab.html` (VÃ²m Máº·t Trá»i Dyson, Há»‘ Ä‘en xÃ© hÃ nh tinh, Máº·t TrÄƒng DEM tháº­t, Äiá»ƒm Nemo, Lá»— giun Morrisâ€“Thorne, Bay tá»›i 46,5 tá»· ly)

NhÃ¡nh: `feat/sky-200-lab-cinematic-overhaul` (base `main @ 35b76d2`).

- **Táº¡o má»›i**: `assets/lab/lab-fx.js` (`damp`, `Ribbon` GLSL3 chá»‘ng rÄƒng cÆ°a, `createEarthGlobe` ngÃ y/Ä‘Ãªm/mÃ¢y/Rayleigh, `loadLunarPatch` giáº£i mÃ£ DEM NASA LRO/LOLA `apollo11`/`tycho`/`copernicus`), `assets/lab/narration.js` (ká»‹ch báº£n song ngá»¯ VI/EN + `speechSynthesis` Æ°u tiÃªn giá»ng neural + timer fallback + Ã¢m ná»n Web Audio + `sonicBoom`), `assets/lab/dyson.js` (Máº·t Trá»i + tai lá»­a tá»« trÆ°á»ng + vÃ²m sáº¯t lá»¥c giÃ¡c Dyson + há»ng lá»— giun Morrisâ€“Thorne uá»‘n cong khÃ´ng gian + Tráº¡m nháº­n TrÃ¡i Äáº¥t + Audio tour VI/EN), `assets/lab/cosmos-flight.js` (hÃ nh trÃ¬nh liÃªn tá»¥c TrÃ¡i Äáº¥t â†’ 46,5 tá»· nÄƒm Ã¡nh sÃ¡ng tÃ¡i sá»­ dá»¥ng `SkyCosmicMap`, thanh tá»‘c Ä‘á»™ 0 â†’ Mach 1 â†’ sÃ¡t `c`, nÃ³n sÃ³ng Prandtlâ€“Glauert, quang sai & dá»‹ch chuyá»ƒn Doppler).
- **NÃ¢ng cáº¥p**: `assets/lab/physics.js` (`rocheBody`, `wormEmbed`, `wormExoticDensity`, `dysonHarvest`, `speedFromControl` chuáº©n hÃ³a Mach 1 táº¡i `u=0.13` vÃ  giá»¯ `beta < 1` cÃ¹ng `gamma = cosh(eta)`, `cosmicMilestone`), `assets/lab/ground.js` (`drop` Ä‘á»‹a hÃ¬nh LRO DEM tháº­t + phi hÃ nh gia Ä‘i bá»™/nháº£y trá»ng lá»±c tháº¥p + bá»¥i parabol; `orbit` phÃ³ng trá»±c tiáº¿p 3D Point Nemo `pacific.mjs`/`asteria.mjs`/`elytra.skm` qua `S.customDraw` sRGB khÃ´ng bá»‹ double-gamma rá»“i chuyá»ƒn mÆ°á»£t sang quá»¹ Ä‘áº¡o TrÃ¡i Äáº¥t), `assets/lab/bent.js` (`hole` xÃ© thá»§y triá»u hÃ nh tinh quanh Sgr A* + dáº£i máº£nh vá»¡ kÃ©p + gÃ³c nhÃ¬n toÃ n cáº£nh tháº¥y rÃµ hÃ nh tinh bÃªn trÃ¡i; `worm` sÆ¡ Ä‘á»“ nhÃºng Flamm/Morrisâ€“Thorne 3D + cá»•ng cáº§u raytrace), `lab.html` & `assets/lab/lab.js` (6 tab, thanh phá»¥ Ä‘á» audio `#narration`, camera damped, giá»¯ sÃ n cháº¥t lÆ°á»£ng `0.72` há»“i phá»¥c Ä‘Æ°á»£c, chuyá»ƒn tiáº¿p phÃ­m `WASD`/Arrows/`Space`, favicon sá»­a 404).
- **Build & SW**: `tools/build-profile.mjs` giá»¯ 6 file DEM Máº·t TrÄƒng nháº¹ (~770 KB) vÃ  module Point Nemo (~86 KB) trong `core` (váº«n loáº¡i `mars_h.bin`, `explore.js`, `journey/*`, `launch.mjs`, `inspection.mjs`). `sw.js` Ä‘á»•i `CACHE_NAME = "skywardx-v3.6-sky200-1"`. Cáº­p nháº­t `tests/build-profile.test.mjs` vÃ  `tests/lab.test.mjs`.
- **Lá»—i WebGL/GLSL Ä‘Ã£ báº¯t vÃ  sá»­a khi cháº¡y Chromium tháº­t**: thiáº¿u `uN: { value: K.noiseBlock() }` trong `createEarthGlobe`, `dyson.js makePortal`, `cosmos-flight.js machCone`/`cmbShell`; tá»« khÃ³a dÃ nh riÃªng GLSL3 `patch` trong `cmbShell` (Ä‘á»•i sang `pAmt`); nhÃ£n `"KÃ©o Ä‘á»ƒ ngáº¯m"` Ä‘á»ng khi vÃ o cáº£nh Point Nemo (`S.labels = []`); hÃ nh tinh bá»‹ `#panel` che bÃªn pháº£i á»Ÿ `hole` (Ä‘á»•i `dist: 25.5, yaw: 2.05`); `/favicon.ico` 404.
- **Báº±ng chá»©ng & Kiá»ƒm tra**: áº¢nh chá»¥p 8 cáº£nh Ä‘Ã£ lÆ°u trong `docs/verification/sky-200/` (`dyson-overview.png`, `dyson-tour.png`, `hole.png`, `drop.png`, `orbit-earth.png`, `orbit-nemo.png`, `worm.png`, `fast.png`). Cáº£ 6 tab desktop `1366Ã—768` vÃ  4 tab kiá»ƒm tra mobile `390Ã—844` (`drop`, `hole`, `dyson`, `fast`): 0 lá»—i console, 0 lá»—i WebGL shader, nÃºt â‰¥44 px, `#ctl .main` náº±m trong `#panel`, khÃ´ng trÃ n ngang, `q >= 0.9`. Unit/build gate: worker account tests PASS, mobile subscription `10/10`, `tests/*.test.mjs` **`668/668`**, `lint_stories.js` ok, `check_location_data.js` OK, `tools/build-site.mjs` (`dist/` = **140M**), `npm --prefix mobile ci && test && build` (`mobile/www/` = **43M**).
- **Háº¡n cháº¿ cÃ²n láº¡i**: ChÆ°a kiá»ƒm chá»©ng FPS/nhiá»‡t/audio TTS `vi-VN` trÃªn Ä‘iá»‡n thoáº¡i Android tháº­t; `mobile/www` chÆ°a cáº¥u hÃ¬nh `SKYWARD_API_ORIGIN` (giá»‘ng cÃ¡c báº£n trÆ°á»›c).

```sh
git status -sb && git log -4 --oneline
node --test worker/test/account.test.mjs mobile/subscription.test.mjs tests/lab.test.mjs tests/build-profile.test.mjs
```

## SKY-195 .. SKY-199 Â· Tinh gá»n báº£n `core`, 5 tab chÃ­nh, lazy WebGL & Starflight quá»¹ Ä‘áº¡o

NhÃ¡nh: `feat/sky-195-core-polish` (base `main @ 3941767`, PR #102).

- **SKY-195 (`402404e`)**: `tools/build-profile.mjs` (`core` máº·c Ä‘á»‹nh / `full` lÆ°u trá»¯). `dist/` (`core`) = **131,21 MB**, `mobile/www/` (`core`) = **40,98 MB** (loáº¡i `explore.html`, `journey.html`, `assets/journey/*`, `assets/explore/data/*`, `assets/assistant-orb.css`, Point Nemo & Akasha; giá»¯ `jump.js`, `sound.js`, `tilt.js`, `copilot.js`, `pelagos.skm`). `mobile/build.mjs` xoÃ¡ sáº¡ch `www/` trÆ°á»›c khi build.
- **SKY-196 (`27d95d3`)**: Bá» quáº£ cáº§u AI (`#btn-ask`, `assistant-orb.css`), khÃ´i phá»¥c icon hÃ¬nh ngÆ°á»i `#btn-help-chat` hiá»ƒn thá»‹ trÃªn cáº£ mobile vÃ  desktop. Thanh dÆ°á»›i 5 tab: **Báº§u Trá»i (`sky`) Â· VÅ© Trá»¥ (`universe`) Â· Tá»­ Vi (`eastern`) Â· ThÃ´ng BÃ¡o (`news`) Â· TÃ´i (`settings`)**. Máº·c Ä‘á»‹nh `showConstellationArt: false`, `atmosphereOn: true`, xoÃ¡ 2.200 sao ngáº«u nhiÃªn trong `assets/sky-webgl.js`. CTA `#btn-explore` trá» vá» `starflight.html` / `nebula.html` / `orbit3d`.
- **SKY-197 (`92cd3ac`)**: Lazy-init 5 cáº£nh WebGL trong `assets/sky-webgl.js` (chá»‰ dá»±ng `dome` + Milky Way 2K khi má»Ÿ app; `globe`/`cockpit`/`orbit`/`system` vÃ  texture hÃ nh tinh náº¡p theo nhu cáº§u / sau 1,2 s).
- **SKY-198 (`c8b31ca`)**: Starflight `core` vÃ o tháº³ng quá»¹ Ä‘áº¡o TrÃ¡i Äáº¥t (`?full=1` má»Ÿ láº¡i Point Nemo & Akasha). Khoang lÃ¡i `cabin.mjs` Ä‘Ã³ng kÃ­n 360Â°, giá»›i háº¡n kÃ©o ngang vÃ  gÃ³c nhÃ¬n trong khoang. ThÃªm `SOLAR_PLANETS` (Moon, Mars, Jupiter, Saturn vá»›i vÃ nh UVIS) vÃ o `navigation.mjs`/`universe.mjs`/`map.mjs`/`survey.mjs`.
- **SKY-199**: Sá»­a `sw.js` (`skywardx-v3.6-sky195-1`), `font-size: 11px` tá»‘i thiá»ƒu á»Ÿ `<=360px`, cáº­p nháº­t `tests/dso-release.test.mjs` vÃ  `tests/e2e/app.e2e.mjs` (`?full=1` cho test SKY-188/192/193).
- **Kiá»ƒm tra Ä‘Ã£ cháº¡y**: Worker `40/40`, Mobile `10/10` + `mobile/www` build OK (`40,98 MB`), Web build `core` (`131,21 MB`) & `full` OK, `lint_stories.js` OK, `check_location_data.js` OK, unit tests (`sky-events` 7/7 standalone, cÃ¡c nhÃ³m sá»­a `build-profile`/`cloudflare-site`/`sw-strategy`/`modules-parity`/`ui-i18n-ux`/`help-chat`/`lifecycle-webgl`/`sky-coords`/`sky-rings`/`cosmic-audio-compass`/`dso-release`/`typography`/`starflight`/`nemo`/`living` Ä‘á»u PASS).
- **Háº¡n cháº¿ cÃ²n láº¡i**: MÃ¡y local khÃ´ng cÃ i Playwright (`NO_PLAYWRIGHT`), kiá»ƒm chá»©ng E2E qua GitHub Actions CI. ChÆ°a test hiá»‡u nÄƒng, nhiá»‡t vÃ  AR trÃªn Ä‘iá»‡n thoáº¡i Android tháº­t.

```sh
git status -sb && git log -6 --oneline
node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/build-profile.test.mjs tests/starflight.test.mjs
```

## SKY-194 Â· Kiá»ƒm tra vá»‹ trÃ­ Sao Thá»• trÃªn mÃ¡y tÃ­nh

[PR #102](https://github.com/Nicolastesla09/skywardX/pull/102) gá»“m toÃ n bá»™ Starflight, vá» sá»‘ng á»Ÿ `d944696` vÃ  bÃ i thá»­ á»•n Ä‘á»‹nh camera. Tra SHA cá»§a bÃ i thá»­ báº±ng `git log -1 --format=%h -- tests/e2e/app.e2e.mjs`. CÃ¡c má»¥c tiáº¿p theo lÃ  lá»‹ch sá»­. [Video vÃ  áº£nh lá»›p vá»](verification/sky-193/README.md).

Táº¡i `tests/e2e/app.e2e.mjs:2290` Ä‘Ã³ng trang Ä‘iá»‡n thoáº¡i sau khi kiá»ƒm tra, táº¡i `:2302` chá» khung hÃ¬nh Ä‘Ã£ láº¥y nÃ©t Sao Thá»• theo `assets/sky-webgl.js:5351`. CI trÆ°á»›c Ä‘Ã³ Ä‘o x â‰ˆ 1.145 khi tháº» báº¯t Ä‘áº§u á»Ÿ x = 1.070. Khi theo dÃµi tá»«ng khung hÃ¬nh á»Ÿ 1.600 Ã— 900, khung Ä‘áº§u cÅ©ng á»Ÿ 1.145, khung tiáº¿p theo á»Ÿ 654, sau Ä‘Ã³ vá» gáº§n 542. [áº¢nh sau khi camera láº¥y nÃ©t](verification/sky-194/pc-saturn.png). Giá»¯ nguyÃªn kiá»ƒm tra vá»‹ trÃ­ vÃ  giá»›i háº¡n thá»i gian. KhÃ´ng thay Ä‘á»•i mÃ£ hiá»ƒn thá»‹ cá»§a á»©ng dá»¥ng.

```sh
git status -sb && git log -2 --oneline
node --test --test-name-pattern='SKY-095.*axes turn fully off' tests/e2e/app.e2e.mjs
```

## SKY-193 Â· Vá» sá»‘ng Akasha

Má»‘c trÆ°á»›c `3d9b912` trÃªn `feat/sky-183-starflight`. Chá»§ dá»± Ã¡n yÃªu cáº§u Codex tá»± viáº¿t vÃ  tÃ­ch há»£p toÃ n bá»™ Starflight vÃ o main qua pull request. Xem commit vá» sá»‘ng báº±ng `git log -1 --format=%h -- assets/starflight/living.mjs`. [Ká»‹ch báº£n](POINT-NEMO.md) Â· [CÃ¡ch chÆ¡i, video vÃ  hÃ¬nh trÆ°á»›c/sau](verification/sky-193/README.md) Â· [Kiáº¿n trÃºc](ADR-002-starflight.md). CÃ¡c má»¥c phÃ­a dÆ°á»›i lÃ  lá»‹ch sá»­ trÆ°á»›c khi tÃ­ch há»£p.

- Tá»« HÃ nh trÃ¬nh â†’ Bay liÃªn sao, vÃ o gháº¿, phÃ³ng, rá»“i chá»n â˜° â†’ Vá» sá»‘ng â†’ Thá»­ va cháº¡m. Chá»n Ä‘áº·c tÃ­nh giáº£ tÆ°á»Ÿng Váº£y giÃ¡p hoáº·c TÃ¡i sinh. Má»—i háº¡m giá»¯ tráº¡ng thÃ¡i Ä‘á»™c láº­p trong phiÃªn. KÃ½ á»©c tÄƒng khi hoÃ n táº¥t phá»¥c há»“i, tá»‘i Ä‘a nÄƒm láº§n. Chá»‰ sá»‘ lÃ  quy Æ°á»›c game.
- Bá»‘n lÆ°á»›i trong `assets/starflight/fleet` Ä‘Æ°á»£c táº¡o báº±ng `blender -b -t 2 --python-exit-code 1 -P tools/models/starflight/fleet.py`. Má»—i lÆ°á»›i dÆ°á»›i 30.000 tam giÃ¡c. CÃ¡c lá»›p gÃ¢n, vÃ¢y vÃ  vÃ nh cÃ³ hÃ¬nh há»c riÃªng. MÃ u, váº¿t rÃ¡ch vÃ  Ä‘Æ°á»ng khÃ©p náº±m trong `assets/starflight/nacre.mjs`. ChÆ°a mÃ´ phá»ng thá»§ng lÆ°á»›i, táº£i phÃ¡ há»§y hoáº·c váº­t liá»‡u thá»±c.
- Logic náº±m á»Ÿ `assets/starflight/living.mjs:20`, kiá»ƒm tra cáº­n cáº£nh á»Ÿ `assets/starflight/inspection.mjs:4`, khÃ´i phá»¥c phiÃªn á»Ÿ `assets/starflight/main.mjs:296` vÃ  vÃ²ng láº·p á»Ÿ `:375`. Tiáº¿p theo Ä‘o mÃ¡y Android tháº­t khi thá»­ va cháº¡m liÃªn tá»¥c, Ä‘á»•i gÃ³c nhÃ¬n vÃ  Ä‘á»•i háº¡m. Cáº§n kiá»ƒm tra FPS, nhiá»‡t, rung, Ã¢m thanh vÃ  mic. Cáº£nh chuyá»ƒn tá»« Elytra lÃªn Pelagos váº«n dÃ¹ng cÃº cáº¯t.

```sh
git status -sb && git log -3 --oneline
node --test tests/living.test.mjs tests/nemo.test.mjs tests/starflight.test.mjs
node --test --test-name-pattern='SKY-185|SKY-187|SKY-188|SKY-192|SKY-193' tests/e2e/app.e2e.mjs
```

## SKY-192 Â· Tá»« Äiá»ƒm Nemo Ä‘áº¿n Ä‘Ã i chá»‰ huy

Báº£n hiá»‡n hÃ nh trÃªn `feat/sky-183-starflight`. Chá»§ dá»± Ã¡n yÃªu cáº§u Codex trá»±c tiáº¿p lÃ m tiáº¿p. CÃ¡c má»¥c phÃ­a dÆ°á»›i lÃ  nháº­t kÃ½ cÃ¡c má»‘c cÅ©. Má»‘c gá»‘c `d1bf85b` â†’ [ká»‹ch báº£n vÃ  káº¿ hoáº¡ch](POINT-NEMO.md) `3e78f43` â†’ bá»‘n máº«u Blender vÃ  há»“ sÆ¡ bay `4bc6288` â†’ Ä‘Ã i chá»‰ huy vÃ  chá»n háº¡m `eab8fe4`. Tra mÃ£ commit cá»§a cáº£nh phÃ³ng báº±ng `git log -1 --format=%h -- assets/starflight/launch.mjs`. ChÆ°a merge vÃ o main hoáº·c phÃ¡t hÃ nh.

**ChÆ¡i thá»­** qua HÃ nh trÃ¬nh â†’ Bay liÃªn sao â†’ VÃ o gháº¿ lÃ¡i â†’ PhÃ³ng tÃ u. [Video, áº£nh vÃ  thao tÃ¡c](verification/sky-192/README.md) Â· [LÃ½ do thiáº¿t káº¿](ADR-002-starflight.md). Má»Ÿ `/starflight.html?lang=vi` trong phiÃªn má»›i Ä‘á»ƒ báº¯t Ä‘áº§u trÃªn boong. Táº£i láº¡i sau khi vÃ o quá»¹ Ä‘áº¡o sáº½ tiáº¿p tá»¥c phiÃªn bay. Khi á»Ÿ gáº§n TrÃ¡i Äáº¥t, dÃ¹ng menu â†’ PhÃ³ng láº¡i tá»« Point Nemo Ä‘á»ƒ báº¯t Ä‘áº§u láº¡i. Nháº­t kÃ½ quÃ©t Ä‘Æ°á»£c lÆ°u riÃªng.

- Cáº£nh phÃ³ng trong cÃ¹ng ngá»¯ cáº£nh WebGL vá»›i báº£n Ä‘á»“ sao. TÃ u máº¹ Asteria giá»¯ láº¡i 14 cÃ ng vÃ  sÃ n phÃ³ng. TÃ u con Elytra lÃªn quá»¹ Ä‘áº¡o, rá»“i chuyá»ƒn cáº£nh sang Pelagos. Láº§n Ä‘áº§u táº£i cáº§n cÃ³ tÃ i nguyÃªn Elytra. Náº¿u táº£i há»ng, app thÃ´ng bÃ¡o vÃ  cho bay ngay á»Ÿ quá»¹ Ä‘áº¡o.
- Sau khi nháº¥n PhÃ³ng tÃ u, Ä‘oáº¡n 36 giÃ¢y nÃ©n thá»i gian tá»± Ä‘iá»u khiá»ƒn. Chá»‰ sau khi káº¿t thÃºc hoáº·c tua má»›i má»Ÿ Ä‘iá»u khiá»ƒn tá»± do vÃ  báº£n Ä‘á»“. Táº£i khÃ­ Ä‘á»™ng, tiáº¿ng giÃ³ vÃ  rung cÃ¹ng láº¥y dá»¯ liá»‡u tá»« `assets/starflight/mission.mjs:37`. Qua 100 km chÆ°a Ä‘áº¡t váº­n tá»‘c quá»¹ Ä‘áº¡o. Khi á»Ÿ Ä‘á»™ cao 340 km vÃ  váº­n tá»‘c ngang khoáº£ng 7,7 km/s má»›i chuyá»ƒn cáº£nh sang háº¡m á»Ÿ xa TrÃ¡i Äáº¥t hÆ¡n.
- Chá»n Ä‘Ã­ch, Ä‘á»•i háº¡m Ä‘á»§ táº§m rá»“i chá»n Bay hoáº·c Nháº£y. Báº£n Ä‘á»“ hiá»ƒn thá»‹ thá»i gian lÃ½ tÆ°á»Ÿng, tÃ¡ch vá»›i tá»‘c Ä‘á»™ trÃ² chÆ¡i. PhÃ­m C Ä‘á»•i gÃ³c nhÃ¬n. LÃ¡i tay ngáº¯t bay hÃ nh trÃ¬nh. BÆ°á»›c nháº£y, Ä‘á»•i háº¡m, táº§m bay, váº­n tá»‘c vÃ  thiáº¿t káº¿ sinh há»c lÃ  giáº£ tÆ°á»Ÿng. ChÆ°a cÃ³ phÃ¢n tÃ­ch khá»‘i lÆ°á»£ng, nhiá»‡t hoáº·c Ä‘á»™ bá»n.
- Pháº§n tiáº¿p theo náº±m á»Ÿ `assets/starflight/launch.mjs:69` (bÃ n giao), `:97` (mÃ¡y quay), `assets/starflight/asteria.mjs:187` (tÃ u máº¹ vÃ  tÃ u con) vÃ  `assets/starflight/main.mjs:283` (vÃ o Starflight). ChÆ°a cÃ³ cáº£nh Ã¡p sÃ¡t vÃ  ghÃ©p ná»‘i liá»n máº¡ch giá»¯a Elytra vÃ  Pelagos. Cáº§n Ä‘o FPS, bá»™ nhá»› vÃ  Ä‘á»™ nÃ³ng trÃªn mÃ¡y Android tháº­t trong 20 phÃºt, kiá»ƒm tra rung, cáº£m biáº¿n, mic, giá»ng Ä‘á»c VI/EN vÃ  Ä‘á»™ trá»… Ã¢m thanh khi áº©n tab. ChÆ°a xuáº¥t APK hay thay tháº¿ cÃ¡c chuyáº¿n cÃ³ sáºµn cá»§a Journey.

**Kiá»ƒm tra**. ÄÃ£ qua 656 test dá»± Ã¡n tuáº§n tá»±, 24 test tÃ i khoáº£n, 10 test thuÃª bao, kiá»ƒm tra ná»™i dung vÃ  Ä‘á»‹a Ä‘iá»ƒm, build web vÃ  mobile. Sau khi sá»­a PhÃ³ng láº¡i, Ä‘Ã£ cháº¡y láº¡i 15 test Ä‘iá»u hÆ°á»›ng vÃ  phÃ³ng, 10 test mobile vÃ  hai build. CÃ¡c tá»‡p háº¡m Ä‘á»™i, mÃ£ vÃ  CSS khá»›p á»Ÿ cáº£ hai báº£n. HTML mobile dÃ¹ng viewport-fit=contain theo cáº¥u hÃ¬nh. Build mobile thiáº¿u API Ä‘Äƒng nháº­p vÃ  pháº£n há»“i. Bá»‘n bÃ i Chromium chá»n lá»c Ä‘Ã£ qua. ÄÃ£ cháº¡y láº¡i SKY-187 vÃ  SKY-192 sau khi sá»­a sá»± kiá»‡n pagehide Ä‘á»ƒ táº£i láº¡i thÆ°á»ng giá»¯ chuyáº¿n cÃ²n PhÃ³ng láº¡i quay vá» boong. Xem [káº¿t quáº£, áº£nh vÃ  video](verification/sky-192/README.md).

Cháº¡y láº¡i trong mÃ´i trÆ°á»ng Ä‘Ã£ cÃ i Chromium vÃ  Playwright

```sh
git status -sb && git log -5 --oneline
node --test tests/nemo.test.mjs tests/starflight.test.mjs
node --test --test-name-pattern='SKY-185|SKY-187|SKY-188|SKY-192' tests/e2e/app.e2e.mjs
```

## SKY-191 Â· Háº¡m Ä‘á»™i vÃ  khoang lÃ¡i

Tá»« `4bc6288`, Ä‘Ã£ ná»‘i báº£n Ä‘á»“, chá»n háº¡m, Ä‘á»“ng há»“, gÃ³c ngoÃ i, lÆ°u loáº¡i tÃ u theo phiÃªn. Kiá»ƒm tra 14 test vÃ  thá»±c hiá»‡n ba bÆ°á»›c nháº£y trÃªn Chromium, kiá»ƒm tra khÃ³a táº§m M42. áº¢nh á»Ÿ docs/verification/sky-191. Tiáº¿p theo thÃªm `assets/starflight/launch.mjs` vÃ  kiá»ƒm tra cáº£ Ä‘Æ°á»ng phÃ³ng.

## SKY-190 Â· MÃ´ hÃ¬nh vÃ  hÃ nh trÃ¬nh

Káº¿ hoáº¡ch `3e78f43`. ÄÃ£ táº¡o bá»‘n máº«u báº±ng Blender 4.3.2 vÃ  há»“ sÆ¡ phÃ³ng. Ba bÃ i trong `node tests/nemo.test.mjs` Ä‘áº¡t. ChÆ°a ná»‘i giao diá»‡n. Tiáº¿p theo sá»­a `assets/starflight/exterior.mjs:20`, cháº¡y `node tests/starflight.test.mjs`.

## SKY-189 Â· Point Nemo

Codex trá»±c tiáº¿p thá»±c hiá»‡n trÃªn `feat/sky-183-starflight`, tiáº¿p tá»¥c tá»« SKY-188 `d1bf85b`. [Prompt vÃ  káº¿ hoáº¡ch](POINT-NEMO.md). BÆ°á»›c tiáº¿p theo lÃ  táº¡o `tools/models/starflight/fleet.py` vÃ  cháº¡y `blender -b -t 2 -P tools/models/starflight/fleet.py`. KhÃ´ng sá»­a mÃ´ hÃ¬nh cÅ© cá»§a Journey.

## SKY-188 Â· Starflight trÃªn nhÃ¡nh `feat/sky-183-starflight`

Chá»§ dá»± Ã¡n yÃªu cáº§u Codex trá»±c tiáº¿p láº­p káº¿ hoáº¡ch vÃ  viáº¿t code. CÃ¡c má»¥c bÃªn dÆ°á»›i ghi láº¡i lá»‹ch sá»­. Gá»‘c `main@dd9922b`, káº¿ hoáº¡ch `7a011c1`, Ä‘iá»u hÆ°á»›ng `e311e6e`, khoang vÃ  báº£n Ä‘á»“ `78536ae`, báº£ng cÃ´ng cá»¥ hÃ nh tinh `86c215e`. ASTRA vÃ  nháº­t kÃ½ `f9ccc90`. Tra SHA gÃ³c nhÃ¬n ngoÃ i tÃ u báº±ng `git log -1 --format=%h -- assets/starflight/exterior.mjs`. ChÆ°a merge hoáº·c phÃ¡t hÃ nh.

**ChÆ¡i thá»­** qua HÃ nh trÃ¬nh â†’ Bay liÃªn sao hoáº·c `/starflight.html?lang=vi` trÃªn mÃ¡y chá»§ chá»©a nhÃ¡nh nÃ y. [áº¢nh vÃ  video ngoÃ i tÃ u](verification/sky-188/README.md) Â· [HÆ°á»›ng dáº«n, báº£n Ä‘á»“ vÃ  video trong khoang](verification/sky-187/README.md) Â· [quyáº¿t Ä‘á»‹nh kiáº¿n trÃºc](ADR-002-starflight.md).

- Báº¯t Ä‘áº§u gáº§n TrÃ¡i Äáº¥t, tá»± lÃ¡i sÃ¡u báº­c tá»± do, chá»n trong 106 vá»‹ trÃ­ sao gáº§n vÃ  6 tinh vÃ¢n, ngáº¯t chuyáº¿n hoáº·c xÃ¡c nháº­n bÆ°á»›c nháº£y trÃªn báº£n Ä‘á»“. CÃ³ hai cáº§n cáº£m á»©ng, Ä‘á»•i bÃªn, Ä‘á»•i trá»¥c, Ä‘á»™ nháº¡y vÃ  nghiÃªng mÃ¡y tÃ¹y chá»n.
- ASTRA chá»§ Ä‘á»™ng gá»£i Ã½, tráº£ lá»i cÃ¢u há»i VI/EN theo danh má»¥c, hiá»ƒn thá»‹ phá»¥ Ä‘á» vÃ  Ä‘á»c khi báº­t tiáº¿ng vÃ  thiáº¿t bá»‹ há»— trá»£. Chá»‰ nghe má»™t cÃ¢u sau khi ngÆ°á»i chÆ¡i nháº¥n NÃ³i. Nháº­n giá»ng nÃ³i cá»§a há»‡ thá»‘ng cÃ³ thá»ƒ dÃ¹ng dá»‹ch vá»¥ máº¡ng. CÃ¢u nÃ³i khÃ´ng tá»± Ä‘iá»u tÃ u. Giá»¯ má»‘c giá»¯a kÃ­nh hai giÃ¢y khi quÃ©t Ä‘á»ƒ lÆ°u vÃ o nháº­t kÃ½ mÃ¡y. Ba cáº·p khÃ¡m phÃ¡ tÃ¹y chá»n cÃ³ lá»i so sÃ¡nh.
- DÃ¹ng phÃ­m C hoáº·c menu Ä‘á»ƒ Ä‘á»•i giá»¯a khoang lÃ¡i, ngoÃ i tÃ u vÃ  toÃ n kÃ­nh. GÃ³c ngoÃ i táº£i máº«u tÃ u Blender sáºµn cÃ³ cá»§a Journey khi cáº§n. CÃ³ thá»ƒ kÃ©o Ä‘á»ƒ xoay quanh tÃ u, quan sÃ¡t Ä‘á»™ng cÆ¡ vÃ  trá»Ÿ láº¡i buá»“ng lÃ¡i mÃ  váº«n giá»¯ hÃ nh trÃ¬nh. TÃ¡ch Ä‘á»™ nÃ©t lá»›p hiá»ƒn thá»‹ khoang khá»i Ä‘á»™ phÃ¢n giáº£i hiá»‡u á»©ng ná»n trá»i.
- Qua 652/652 test dá»± Ã¡n khi cháº¡y tuáº§n tá»±, 24 account, 10 subscription, kiá»ƒm tra truyá»‡n vÃ  Ä‘á»‹a Ä‘iá»ƒm, web build, mobile test vÃ  mobile web build. Test tÃ­nh 400 ngÃ y vÆ°á»£t ngÆ°á»¡ng 1,5 giÃ¢y khi cháº¡y song song cÃ¹ng Chromium, Ä‘áº¡t 457 ms á»Ÿ láº§n cháº¡y tuáº§n tá»± má»›i nháº¥t. KhÃ´ng Ä‘á»•i ngÆ°á»¡ng. Mobile build thiáº¿u API Ä‘Äƒng nháº­p vÃ  pháº£n há»“i.
- Qua cáº£ 4 bÃ i Chromium Ä‘Æ°á»£c chá»n cho cÃ´ng cá»¥ quá»¹ Ä‘áº¡o, bay, ASTRA vÃ  camera ngoÃ i. ÄÃ£ giáº£ láº­p tá»‡p thÃ¢n tÃ u bá»‹ há»ng, tiáº¿p tá»¥c lÃ¡i trong khoang vÃ  táº£i láº¡i thÃ nh cÃ´ng. KhÃ´ng cháº¡y toÃ n bá»™ e2e. Giá»ng nÃ³i Ä‘áº§u vÃ o dÃ¹ng giáº£ láº­p. ChÆ°a xÃ¡c minh mic, giá»ng Ä‘á»c, cáº£m biáº¿n vÃ  hiá»‡u nÄƒng trÃªn Android tháº­t. Video Chromium dá»±ng tá»« khung hÃ¬nh ghi trong lÃºc chÆ¡i, tá»‘c Ä‘á»™ phÃ¡t cá»‘ Ä‘á»‹nh.
- Khoang 3D Three.js má»›i thuá»™c Starflight. Journey vÃ  Explore giá»¯ nguyÃªn chuyáº¿n cÅ©. Menu á»Ÿ gáº§n TrÃ¡i Äáº¥t má»Ÿ trang Háº¡ Long, chÆ°a cÃ³ háº¡ cÃ¡nh liá»n máº¡ch. CÃ²n pháº§n má»¹ thuáº­t khoang vá»›i mesh vÃ  váº­t liá»‡u chi tiáº¿t, chuyá»ƒn tiáº¿p quá»¹ Ä‘áº¡o â†” máº·t Ä‘áº¥t, gamepad, há»™i thoáº¡i ngoÃ i danh má»¥c vÃ  Ä‘o mÃ¡y tháº­t 20 phÃºt. Xem tiÃªu chÃ­ trong káº¿ hoáº¡ch gá»‘c.

**Äiá»ƒm tiáº¿p tá»¥c** sau checkpoint sáº¡ch á»Ÿ `assets/starflight/main.mjs:41` (boot), `:59` (switchView) vÃ  `:148` (companion). TrÆ°á»›c khi thay Ä‘á»•i tiáº¿p, Ä‘o chuyáº¿n TrÃ¡i Äáº¥t â†’ Proxima â†’ M42 â†’ TrÃ¡i Äáº¥t trÃªn Ä‘iá»‡n thoáº¡i, thá»­ phanh, há»§y cáº£m á»©ng vÃ  TTS. Cháº¡y láº¡i báº±ng Playwright cÃ³ Chromium vÃ  cÃ¡c lá»‡nh sau.

```sh
git status -sb && git log -6 --oneline
node --test tests/starflight.test.mjs
node --test --test-name-pattern='SKY-185|SKY-187|SKY-188|orbit tools fold' tests/e2e/app.e2e.mjs
```

---

## SKY-186 Â· Báº£ng tÃ¹y chá»n hÃ nh tinh

Báº£n chÆ¡i Starflight Ä‘áº§u tiÃªn Ä‘Æ°á»£c Ä‘áº©y á»Ÿ `78536ae`. ÄÃ£ thá»­ riÃªng bÆ°á»›c nháº£y thÆ°á»ng cÃ³ hiá»‡u á»©ng (EN), hai ngÃ³n qua Chromium CDP, há»§y cháº¡m, phanh vá» 0 vÃ  bay liÃªn tá»¥c tá»« Proxima vá» TrÃ¡i Äáº¥t. Kiá»ƒm tra Chromium riÃªng cá»§a SKY-185 (giáº£m chuyá»ƒn Ä‘á»™ng) cÅ©ng Ä‘áº¡t. áº¢nh galaxy vÃ  tunnel trong docs/verification/sky-185.

ÄÃ£ gom cÃ¡c cÃ´ng cá»¥ quá»¹ Ä‘áº¡o vÃ  ThÃ­ nghiá»‡m thÃ nh má»™t báº£ng dÆ°á»›i, giá»¯ nÃºt gá»‘c vÃ  tráº£ focus khi Ä‘Ã³ng. Test trÃ¬nh duyá»‡t `orbit tools fold` qua HTTP Ä‘áº¡t. áº¢nh orbit-open vÃ  orbit-closed trong cÃ¹ng thÆ° má»¥c. KhÃ´ng dÃ¹ng file:// trong mÃ´i trÆ°á»ng Chromium nÃ y. BÆ°á»›c tiáº¿p theo lÃ  hoáº¡t Ä‘á»™ng khÃ¡m phÃ¡ tá»± chá»n, sau Ä‘Ã³ cháº¡y láº¡i gate cho toÃ n bá»™ thay Ä‘á»•i.

## SKY-185 Â· Bay liÃªn sao â€” chá»§ dá»± Ã¡n yÃªu cáº§u Codex trá»±c tiáº¿p lÃ m tiáº¿p

KhÃ´ng cáº§n Ä‘á»£i Antigravity. DÃ¹ng nhÃ¡nh `feat/sky-183-starflight`. Káº¿ hoáº¡ch `7a011c1`, lÃµi Ä‘iá»u hÆ°á»›ng `e311e6e`. Tráº¡ng thÃ¡i á»Ÿ Ä‘Ã¢y thay tháº¿ pháº§n â€œlÃºc tÃ¡ch nhÃ¡nhâ€ bÃªn dÆ°á»›i.

- Má»Ÿ `starflight.html?lang=vi` qua HTTP hoáº·c HÃ nh trÃ¬nh â†’ Bay liÃªn sao. ÄÃ£ ná»‘i vÃ o báº£ng Ä‘á»‹a Ä‘iá»ƒm Explore, web, SW vÃ  mobile. TrÃ¡i Äáº¥t lÃ  gá»‘c, 106 vá»‹ trÃ­ sao gáº§n (gá»™p tá»a Ä‘á»™ trÃ¹ng) vÃ  6 tinh vÃ¢n ESO. MÃ´ hÃ¬nh Ä‘áº¹p hÃ³a Ä‘á»™ sÃ¢u vÃ  tá»‰ lá»‡, khÃ´ng dÃ¹ng Ä‘á»ƒ suy ra bÃ¡n kÃ­nh, phá»• hay tá»‘c Ä‘á»™ tháº­t.
- Báº£n Ä‘á»“ cÃ³ tÃ¬m kiáº¿m, hai pháº¡m vi, toÃ n cáº£nh vÃ  ba hÃ nh Ä‘á»™ng. ÄÃ¡nh dáº¥u cho lÃ¡i tay, Bay Ä‘áº¿n cÃ³ thá»ƒ ngáº¯t, Nháº£y Ä‘áº¿n lÃ  giáº£ tÆ°á»Ÿng. WASD, mÅ©i tÃªn, Q/E, R/F, Space, J, hai cáº§n cáº£m á»©ng vÃ  kÃ©o Ä‘á»ƒ ngáº¯m. ASTRA há»i trÆ°á»›c, chá» ngÆ°á»i chÆ¡i, TTS khi trÃ¬nh duyá»‡t cho phÃ©p. Nhá»› vá»‹ trÃ­ vÃ  nÆ¡i Ä‘Ã£ thÄƒm trong session. CÃ³ liÃªn káº¿t tá»« menu á»Ÿ TrÃ¡i Äáº¥t tá»›i Explore Háº¡ Long.
- ÄÃ£ cháº¡y 647 test dá»± Ã¡n, 24 account, 10 subscription, lint truyá»‡n, dá»¯ liá»‡u Ä‘á»‹a Ä‘iá»ƒm, web build, mobile test vÃ  mobile web build. Playwright trÃªn Chromium 390Ã—844 vÃ  844Ã—390 thá»­ Journey â†’ báº£n Ä‘á»“ â†’ M42 â†’ Proxima â†’ phanh â†’ ngáº¯t chuyáº¿n â†’ vá» TrÃ¡i Äáº¥t. KhÃ´ng cÃ³ lá»—i console, HTTP hoáº·c pageerror trong lÆ°á»£t cuá»‘i. áº¢nh á»Ÿ docs/verification/sky-185, before lÃ  Explore cÅ©. Build mobile khÃ´ng cáº¥u hÃ¬nh API Ä‘Äƒng nháº­p. ChÆ°a thá»­ Ä‘iá»‡n thoáº¡i tháº­t hoáº·c cháº¡y toÃ n bá»™ e2e.
- CÃ²n viá»‡c á»Ÿ cÃ¡c má»¥c 3â€“7. Khoang má»›i chá»‰ dÃ¹ng á»Ÿ Starflight. Má»›i cÃ³ cÃ¢u há»i theo ká»‹ch báº£n vÃ  nÃºt, chÆ°a cÃ³ Ä‘á»‘i thoáº¡i tá»± do. ChÆ°a cÃ³ chuyá»ƒn tiáº¿p liá»n máº¡ch xuá»‘ng máº·t Ä‘áº¥t, mÃ´ hÃ¬nh Blender, kiá»ƒm thá»­ FPS pháº§n cá»©ng, quay video dÃ i hay phÃ¡t hÃ nh. Tiáº¿p theo kiá»ƒm tra jump bÃ¬nh thÆ°á»ng (lÆ°á»£t áº£nh báº­t giáº£m chuyá»ƒn Ä‘á»™ng), cáº£i thiá»‡n Ä‘iá»u khiá»ƒn vÃ  giao diá»‡n quá»¹ Ä‘áº¡o.
- Lá»‡nh tiáº¿p tá»¥c: `node --test tests/starflight.test.mjs && node --test --test-name-pattern='SKY-185' tests/e2e/app.e2e.mjs`. Äiá»ƒm vÃ o `assets/starflight/main.mjs` hÃ m boot. Xem `git log -4 --oneline` Ä‘á»ƒ láº¥y SHA cá»§a cáº­p nháº­t cÃ¹ng commit.

## SKY-183 Â· Káº¿ hoáº¡ch gá»‘c vá» thÄƒm dÃ² liÃªn sao

**NhÃ¡nh lÃ m viá»‡c** `feat/sky-183-starflight`, gá»‘c `origin/main@dd9922b` gá»“m cáº£ SKY-182. Chá»§ dá»± Ã¡n yÃªu cáº§u Codex trá»±c tiáº¿p viáº¿t code vÃ  lÆ°u tá»«ng má»‘c trÃªn GitHub. KhÃ´ng sá»­a Ä‘Ã¨ phiÃªn khÃ¡c, khÃ´ng merge hoáº·c deploy. Kiá»ƒm tra `git fetch origin && git status -sb && git log -5 --oneline` trÆ°á»›c khi viáº¿t tiáº¿p.

**Quyáº¿t Ä‘á»‹nh sau khi rÃ  láº¡i prompt.** DÃ¹ng TrÃ¡i Äáº¥t thay cho Máº·t TrÄƒng. Æ¯u tiÃªn con tÃ u giá»¯a cÃ¡c vÃ¬ sao. Äiá»ƒm báº¯t Ä‘áº§u lÃ  quá»¹ Ä‘áº¡o TrÃ¡i Äáº¥t, cÃ³ Ä‘Æ°á»ng vá» vÃ  lá»‘i xuá»‘ng bá» máº·t. HoÃ£n dá»± Ã¡n Ä‘á»‹a hÃ¬nh má»›i Ä‘áº¿n sau khi vÃ²ng chÆ¡i liÃªn sao á»•n. KhÃ´ng biáº¿n game thÃ nh phim 240 giÃ¢y. NgÆ°á»i chÆ¡i tá»± chá»n Ä‘Ã­ch, tá»± Ä‘á»•i Ã½, khÃ´ng cÃ³ Ä‘á»“ng há»“ Ã©p rá»i cáº£nh. Giá»¯ Scenic / Challenge vÃ  cÃ¡c trang khoa há»c hiá»‡n cÃ³.

### Thá»© tá»± triá»ƒn khai vÃ  cÃ¡ch nghiá»‡m thu

1. **SKY-184 Â· LÃµi Ä‘iá»u hÆ°á»›ng.** DÃ¹ng HYG gáº§n vÃ  tá»a Ä‘á»™ xÃ­ch Ä‘áº¡o tá»« danh má»¥c hiá»‡n cÃ³, Ä‘á»•i sang trá»¥c thiÃªn hÃ  vÃ  nÄƒm Ã¡nh sÃ¡ng. TÃ­nh láº¡i khoáº£ng cÃ¡ch tá»« tÃ u, ká»ƒ cáº£ khi Ä‘ang giá»¯a hai sao. TÃ¡ch vá»‹ trÃ­ chÃ­nh xÃ¡c cao khá»i tá»a Ä‘á»™ GPU. Kiá»ƒm tra quay 180Â°, lÃ¹i, trÆ°á»£t ngang, phanh vá» 0, Ä‘á»©ng yÃªn lÃ¢u, ngáº¯t bay tá»± Ä‘á»™ng vÃ  Ä‘i ngÆ°á»£c hÃ nh trÃ¬nh. Gáº¯n nhÃ£n tá»‘c Ä‘á»™ nÃ©n, kÃ­ch thÆ°á»›c vÃ  nháº£y lÃ  mÃ´ phá»ng.
2. **SKY-185 Â· Báº£n chÆ¡i liÃªn sao.** Tá»« Journey vÃ  Explore má»Ÿ buá»“ng lÃ¡i má»›i. NÃºt nháº£y luÃ´n má»Ÿ báº£n Ä‘á»“ trÆ°á»›c, hiá»‡n vá»‹ trÃ­, Ä‘Æ°á»ng ná»‘i, Ä‘Ã­ch vÃ  cá»± ly. Há»§y pháº£i giá»¯ vá»‹ trÃ­. Chá»n bay liÃªn tá»¥c hoáº·c xÃ¡c nháº­n nháº£y. Thá»­ TrÃ¡i Äáº¥t â†’ Proxima â†’ M42 â†’ TrÃ¡i Äáº¥t. Cáº§n nhÃ¬n Ä‘Æ°á»£c thá»‹ sai, bá» máº·t sao, Ä‘i qua mÃ¢y khÃ­ báº±ng tay, dá»«ng vÃ  nhÃ¬n láº¡i. TÃ¡i sá»­ dá»¥ng FilmKit, NebulaCloud, ExploreJump vÃ  nguá»“n áº£nh kÃ¨m repo. CÃ³ Ä‘Æ°á»ng thoÃ¡t khi máº¥t máº¡ng hoáº·c thiáº¿u WebGL2.
3. **Khoang vÃ  Ä‘iá»u khiá»ƒn.** Thay báº£ng Ä‘á»“ng há»“ cÅ© trong cháº¿ Ä‘á»™ má»›i báº±ng khung kÃ­nh cÃ³ chiá»u sÃ¢u, váº­t liá»‡u vÃ  Ä‘Ã¨n riÃªng, mÃ n hÃ¬nh láº¥y sá»‘ tháº­t tá»« tÃ u. Giá»¯ trÆ°á»ng nhÃ¬n rá»™ng. Kiá»ƒm tra hai ngÃ³n, máº¥t pointer, chuyá»ƒn tab, xoay mÃ n hÃ¬nh, phÃ­m, giá»ng VI/EN, safe area, giáº£m chuyá»ƒn Ä‘á»™ng, nÃºt â‰¥48 px. NÃ¢ng tiáº¿p báº±ng mesh Blender cÃ³ bo mÃ©p, UV, normal/AO bake, LOD vÃ  kiá»ƒm kÃª license náº¿u Ä‘o Ä‘Æ°á»£c cáº£i thiá»‡n. Sau kiá»ƒm thá»­ hÃ£y tÃ¡ch giao diá»‡n dÃ¹ng chung cho Explore/Journey.
4. **ASTRA vÃ  ká»‹ch báº£n.** Sau thao tÃ¡c má»Ÿ tiáº¿ng, chá»§ Ä‘á»™ng Ä‘á» nghá»‹ má»™t phÃ¡t hiá»‡n, cháº¥p nháº­n / tá»« chá»‘i báº±ng nÃºt, nhá»› nÆ¡i Ä‘Ã£ tá»›i, khÃ´ng cÆ°á»›p tay lÃ¡i. TTS cá»¥c bá»™, phá»¥ Ä‘á» náº¿u thiáº¿u giá»ng, táº¯t tiáº¿ng, khÃ´ng tá»± má»Ÿ mic. Má»Ÿ rá»™ng báº±ng lá»±a chá»n Ä‘iá»u tra tÃ­n hiá»‡u á»Ÿ sao lÃ¢n cáº­n hoáº·c kiá»ƒm tra phá»• táº¡i tinh vÃ¢n, nháº­t kÃ½ lÆ°u cá»¥c bá»™, Æ°u tiÃªn cáº£nh bÃ¡o, thá»‰nh thoáº£ng im láº·ng. KhÃ´ng bá»‹a phÃ©p Ä‘o. ThÃªm push-to-talk sau khi cÃ³ Ä‘á»“ng Ã½, khÃ´ng nhÃºng khÃ³a dá»‹ch vá»¥.
5. **TrÃ¡i Äáº¥t.** DÃ¹ng terrain vÃ  DEM cÃ³ sáºµn. Chá»n má»™t Ä‘á»‹a Ä‘iá»ƒm nhÆ° Háº¡ Long, thá»­ háº¡ xuá»‘ng tá»« quá»¹ Ä‘áº¡o, Ä‘Ã¡p, bay ngÆ°á»£c, trá»Ÿ láº¡i cÃ¹ng tá»a Ä‘á»™. Kiá»ƒm tra chÃªnh cao va cháº¡m, cÃ¢y ba táº§ng LOD, nÆ°á»›c, Ä‘Ã¡, sÆ°Æ¡ng, bÃ³ng tiáº¿p xÃºc vÃ  hoÃ ng hÃ´n. Má»¥c tiÃªu tiáº¿p theo lÃ  chuyá»ƒn cáº£nh liá»n máº¡ch. KhÃ´ng tuyÃªn bá»‘ Ä‘Ã£ bay liÃªn tá»¥c tá»« quá»¹ Ä‘áº¡o náº¿u chá»‰ liÃªn káº¿t trang.
6. **UI cÃ²n láº¡i.** Gom cá»¥m Fold / Worlds / Real Lit / Real-time / Experiments trong index.html thÃ nh báº£ng tÃ¹y chá»n. Giá»¯ Ä‘iá»u khiá»ƒn thiáº¿t yáº¿u vÃ  focus bÃ n phÃ­m. Bá»• sung bá»‘ trÃ­ tay trÃ¡i, Ä‘á»™ nháº¡y, gamepad, gyro tÃ¹y chá»n, camera ngoÃ i tÃ u, trá»£ lÃ¡i vÃ  mÃ´ phá»ng quÃ¡n tÃ­nh nÃ¢ng cao. Má»Ÿ rá»™ng tá»›i vÃ nh Ä‘ai Sao Thá»• vÃ  lá»— sÃ¢u sau khi chÆ¡i tá»± do Ä‘áº¡t yÃªu cáº§u. Váº«n cÃ²n lá»—i va cháº¡m á»Ÿ vÃ¡ch nghiÃªng SKY-182 trong STATE.md.
7. **Báº±ng chá»©ng.** Chá»¥p gameplay tháº­t trÆ°á»›c vÃ  sau, kiá»ƒm tra console / network, kiá»ƒm thá»­ VI/EN, 360Â°, Ä‘i ngÆ°á»£c, há»§y giá»¯a Ä‘Æ°á»ng, máº¥t focus, táº£i lá»—i vÃ  quay vá». Äo p95 frame time vÃ  bá»™ nhá»› 20 phÃºt trÃªn Android tháº­t (má»¥c tiÃªu 30 FPS), desktop (60 FPS). KhÃ´ng suy FPS Ä‘iá»‡n thoáº¡i tá»« SwiftShader. Cháº¡y gate AGENTS.md, mobile build vÃ  browser trÆ°á»›c khi Ä‘á» nghá»‹ merge. Má»—i má»‘c ghi SHA, tá»“n Ä‘á»ng vÃ  lá»‡nh tiáº¿p theo á»Ÿ Ä‘áº§u file.

### Checkpoint SKY-184

Káº¿ hoáº¡ch 7a011c1. ÄÃ£ viáº¿t navigation.mjs vÃ  5 test, cháº¡y báº±ng `node tests/starflight.test.mjs`. Tiáº¿p theo táº¡o starflight.html vÃ  assets/starflight/main.mjs, thá»­ qua `python3 -m http.server 8080`. ChÆ°a cÃ³ UI á»Ÿ má»‘c nÃ y.

### Tráº¡ng thÃ¡i lÃºc tÃ¡ch nhÃ¡nh

ÄÃ£ kiá»ƒm tra mÃ£ nguá»“n. Journey phá»¥ thuá»™c tiáº¿n Ä‘á»™ tuyáº¿n trong assets/journey/flight.js. Explore cÃ³ lÃ¡i thá»§ cÃ´ng nhÆ°ng váº­n tá»‘c luÃ´n dÆ°Æ¡ng trong assets/explore/terrain.js. Nebula cÃ³ 6 thá»ƒ tÃ­ch khÃ­ nhÆ°ng khÃ³a pháº¡m vi. Báº¯t Ä‘áº§u táº¡i assets/starflight/navigation.mjs. Lá»‡nh thá»­ tiáº¿p theo sau khi táº¡o test lÃ  `node --test tests/starflight.test.mjs`.

---

## Where the work is now (2026-12-24)

Everything below that is "not merged" (SKY-117..154) is together on `feat/sky-138-integration`. Nothing is pushed or deployed.
State, test results and open owner decisions: `STATE.md`. Cloudflare steps for the owner: `docs/CLOUDFLARE.md`, sections 6 and 13.
If the Pages project follows GitHub `main`, a merge into `main` deploys at once: do steps 1-6 first.

## SKY-140 Cloudflare (2026-12-23) â€” branch `feat/sky-140-cloudflare-site`, not pushed, not deployed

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

Done: `SKY-141` "right now" direction Â· `SKY-142` sign-in kept when the session check gets no answer Â· `SKY-143` no
price or buy button without something to buy, one free sample story Â· `SKY-144` labelled demo sky and city choice Â·
`SKY-145` share links (`app/core/share-link.js`; reads `window.SkySite.origin` when present) Â· relatives list in the
backup file Â· `SKY-146` link preview (`assets/og/CREDITS.md` describes the build hook for the absolute address) Â·
`SKY-147` no second download at service worker install Â· `SKY-148` `docs/IMAGE_RIGHTS.md` and the privacy draft
`assets/privacy.html` Â· `SKY-149` e2e job blocks.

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
| `SKY-012` | `c7fdb85` | Server-side RevenueCat â†” Skyward account entitlement sync (`worker/schema.sql` `user_entitlements`, `worker/src/revenuecat.js`, `/api/webhooks/revenuecat`, `/api/entitlements/revenuecat/sync`, `assets/license-client.js`, `mobile/app.mjs`, Founder priority preserved) |
| `polish` | `6d79762` | Aligned Step 1 experiment with Free CMB band (`logEv = -3.18`) and prevented header `[VI \| EN]` pill from crowding `#brand-subtitle` at `320px`/`390px` after live browser audit |
| `merge` | `65468db` | Merged `SKY-001`..`SKY-012` (PR #16 â†’ `feature/android-revenuecat`, PR #17 â†’ `main`) |
| `ux-split` | `1d3add0` | Separated Account & Settings (`#pf-pane-account`) from local Natal Profile (`#pf-pane-natal`) with segmented sub-tabs, local privacy banner, and auto-routing from VÃ­a / Tá»­ Vi (PR #18) |
| `cf-deploy` | `41f8609` | Enabled `[observability]` in `worker/wrangler.toml`, created automated Cloudflare provisioning & deploy script `worker/deploy-cloudflare.mjs` + tests (PR #19) |
| `sky-lab-sim` | `ba11a2a` | Renamed `East` â†’ `Sky` (`Báº§u Trá»i`) and reordered modes `Sky â†’ Astro â†’ Ceiling`; replaced rigid `#physics-lab-dock` modal with draggable 3-snap sheet (`app/physics/lab-sheet.js`), 60 FPS live simulation canvas (`app/physics/live-sim-canvas.js`), live WebGL relativity & multi-wavelength shaders (`assets/sky-webgl.js`), and auto-launched `cockpit3d`/`orbit3d` scene transitions (PR #20) |
| `cf-live` | `42a398a` | Provisioned Cloudflare D1 (`skywardx-licenses`, `a564a70b-e799-48a6-b337-ea0999383886`), applied 15 SQL schema statements, deployed `skywardx-api` Worker (`https://skywardx-api.pmnicolas0309.workers.dev`) with `GOOGLE_WEB_CLIENT_ID`, `JWT_SECRET`, and `GOOGLE_WEB_CLIENT_SECRET` (PR #21) |
| `fix-oauth` | `bf93609` | Replaced Workers-incompatible `redirect: "error"` (under `compatibility_date = 2026-10-01`) with fail-closed `redirect: "manual"` + 3xx status checks across `google-auth.js`, `billing.js`, and `revenuecat.js`; redeployed Worker and verified Founder Google Sign-In works end-to-end on `https://skywardx.netlify.app` (PR #22) |
| `ux-settings-nav` | `bef1969` | Split Account & Settings into dedicated `#tab-panel-settings` with a new `CÃ i Äáº·t / Settings` button placed to the right of `Há»“ SÆ¡ / Natal` in `#app-bottom-nav`, removed nested `#profile-subtabs`, updated CSS/i18n/tests (PR #23) |
| `compass-audio-ngc7293` | *(branch `feat/compass-clearance-and-cosmic-audio`)* | Lifted `#sky-compass-bar`, `#sky-dome-compass`, and `#sky-zoom-rocker` cleanly above all active bottom sheets/drawers (`computeCompassClearance`, `getBottomOverlayOcclusion`, `ResizeObserver`); expanded `SkyPhysicsAudio` to 14 offline cosmic/planetary/nebula/pulsar/GW soundscapes; added featured **NGC 7293 (Helix Nebula â€” Máº¯t ChÃºa)** dual-ring WebGL particle system, `#det-sound-card`, and live `#pl-aud-library` soundboard |

### Latest Verification Results
- `node --test tests/cosmic-audio-compass.test.mjs && node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs`: **62/62 passed** (0 failed, 0 skipped, 0 TODO)
- `node tools/lint_stories.js`: **passed** (`lint ok`)
- `node tools/check_location_data.js`: **passed** (`spots: 165`)
- `node tools/build-site.mjs`: **passed**
- `cd mobile && npm test && npm run build && npx cap sync android`: **8/8 passed**, Capacitor Android sync clean (`0.217s`)
- **Browser Visual Check** (`http://localhost:3000/`, viewport `390Ã—844`): Verified `#sky-compass-bar` (`bottom: 712`) and `#sky-zoom-rocker` (`bottom: 714`) stay cleanly above `#detail-sheet` (`top: 721.84`), zero duplicate C63 search card for NGC 7293, `#det-sound-card` + `#det-btn-cosmic-sound` toggle + NGC 7293 3D Surface view active, and 11 `#pl-aud-library` sound buttons switching live visualizer & info readout.
- **Live Netlify â†” Cloudflare Worker Check** (`https://skywardx.netlify.app/api/*`): Verified Founder badge (`FOUNDER`) active after Google Sign-In.

## 2. Current Exact File / Task in Progress
- **Active plan**: `docs/superpowers/plans/2026-12-14-sky-015-026-hardening.md`. P0 code (SKY-015, 016, 022, 021) and P1 SKY-018 done on branch `claude/gifted-cannon-ejodz8` (PR #25). Not merged to `main` yet.
- **Routing (owner-approved 2026-12-14)**: Coder = Antigravity Gemini Hydrogen High â†’ fallback Codex Astra 6.3 Medium. Reviewer = Claude Opus High â†’ fallback Codex Astra 6.3 High. Planner = Claude Opus High â†’ Codex Astra 6.3 High when Claude is near token exhaustion. For the P0 batch the owner told Claude to continue, so Claude implemented it (see Â§5).
- `BILLING_MODE` remains `"disabled"`.

## 3. Exact Next Command / Test to Run
1. Owner: review/merge `claude/gifted-cannon-ejodz8` â†’ `main`.
2. ~~Deploy Worker~~ **Done 2026-12-15** (`node worker/deploy-cloudflare.mjs` from the agent session; `auth_nonces` present in D1, secrets `JWT_SECRET` + `GOOGLE_WEB_CLIENT_SECRET` kept, plain vars unchanged). Remaining: rebuild Android (`cd mobile && npm run build && npx cap sync android`); older Android builds can no longer sign in. Delete or roll the Cloudflare API token used for this deploy.
3. SKY-021 assets (owner/networked): produce `sky-c.bin` (Tycho-2/Gaia DR3, mag 8.0â€“10.5, SKS2), 8 Ã— `*_4k.webp` planet maps, 4 spectrum `*.ktx2` maps; upload to R2 bucket `skywardx-pro-assets` with exact keys; bucket CORS GET for the web + `https://localhost`; Worker secrets `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, var `R2_BUCKET`.
4. Next: **SKY-025 device part** (real Android FPS, AR permission flow, sign-in on device â€” needs a phone). Browser part done: `node --test tests/e2e/app.e2e.mjs` (Playwright + Chromium, API mocked with `page.route`; skips without Playwright). SKY-023 partial (`893381a`): defer/lazy-load needs the inline app script split into modules first. SKY-018 follow-ups done: Audio/Export moved out of the physics tabs into a header toggle; one term "Há»‘ Ä‘en"; `planTypedInput`/`keepExactValue` tests for typed lab values.
5. Verification gate: `node --test worker/test/*.test.mjs mobile/subscription.test.mjs tests/*.test.mjs` (209/209) + `node --test tests/e2e/app.e2e.mjs` (12/12) + tools + `cd mobile && npm ci && npm test && npm run build`.

## 4. Review findings (2026-12-14, Claude Opus High) driving the plan
- Auth: 30-day sessions incl. Founder, no idle timeout; client-generated native nonce gives no replay protection; no device list / sign-out-other-devices.
- Science: `assets/physics-audio.js` is fully synthesized (Web Audio oscillators, no data fetch) but labels tracks as Chandra/Voyager/Juno sonification data; "Máº¯t ChÃºa" used as primary NGC 7293 name; "Rá»£n gÃ¡y" badge.
- Revenue: all Pro features gated only client-side (`L.can()`); `/api/asset-url` unused by features.
- Tests: no coverage for lunar calendar (inside `index.html`), `tuvi-engine.js`, `sky-webgl.js`, `solar-system.js`, `live-data.js`. Lunar calendar verified correct for Táº¿t 2000â€“2030, 1985 and leap months 2001â€“2028.
- UX: Lab level selector at bottom; log sliders without numeric input; linear Î² slider; one-line readouts; no assumptions panel or run comparison; 373Ã— `text-[10px]`, 190Ã— `text-[11px]`, 62Ã— `text-[9px]` remain in `index.html`.
- Perf: SW network-first for code without timeout; ~40 synchronous scripts; `index.html` 1.3 MB.
- Process: PR #24 bundled 3 unrelated features in one 1,608-line commit without a ticket id and grew `index.html` by 276 lines.

## 5. Agent work log
| Date | Ticket | Agent | Result / SHA |
|---|---|---|---|
| 2026-12-14 | Review + plan | Claude Opus High | Plan written (`f76d7ba`) |
| 2026-12-14 | SKY-015 | Claude Opus High (owner: "tiáº¿p tá»¥c lÃ m") | `b7a3559`, `db959b9`, `a62b421` |
| 2026-12-14 | SKY-016 | Claude Opus High | `0eef107` |
| 2026-12-14 | SKY-022 | Claude Opus High | `7634e7b` |
| 2026-12-14 | SKY-021 | Claude Opus High | `1f10c3c`, `bf0b1c9`, review fixes `2f9bae5` (self-review, no independent reviewer) |
| 2026-12-14 | SKY-018 | Claude Opus High (owner: "tá»± lÃ m Ä‘i") | `9c6f0fe`, `2a7a348`, `4ce7f0e`; browser-verified at 390Ã—844 (typed Î² 0.6 â†’ Î³ 1.250; 0.9999 â†’ Î³ 70.712; 4.3e6 Mâ˜‰ â†’ R_s 1.27e10 m) |
| 2026-12-14 | SKY-016 follow-up | Claude Opus High | `6ba61cf` natural Vietnamese provenance text |
| 2026-12-15 | Review PR #25 + merge | Claude Opus High (owner: "tá»± review vÃ  hoÃ n thÃ nh") | fix `28e697c` (cap pre-existing founder sessions at 7 days); merged `c5eae12` |
| 2026-12-15 | SKY-024 | Claude Opus High | `808eaa1`; overflow audit at 320/390 px across 5 tabs + Lab: no new clipping vs baseline except decorative header tagline (ellipsis) |
| 2026-12-15 | SKY-024 merged | Claude Opus High | PR #26 â†’ `4799b54` |
| 2026-12-15 | SKY-023 (partial) | Claude Opus High | `893381a` SW network timeout + background revalidate |
| 2026-12-15 | SKY-023 merged | Claude Opus High | PR #27 â†’ `29d5a89` |
| 2026-12-15 | SKY-026 | Claude Opus High | `18fb0be` found + fixed missing J2000â†’date precession (~20' sky offset) |
| 2026-12-15 | SKY-026 merged | Claude Opus High | PR #28 â†’ `a0c67c9` |
| 2026-12-15 | SKY-017 | Claude Opus High | `881ab44` hypothesis workbench |
| 2026-12-15 | Worker deploy | Claude Opus High (owner asked) | `skywardx-api` redeployed from `23386f8`; 17 schema statements applied; verified deployed modules + bindings via Cloudflare API |
| 2026-12-15 | SKY-018 follow-ups + SKY-025 (browser) | Claude Opus High | one term Há»‘ Ä‘en; device-list error + retry; typed-value tests; Audio/Export out of physics tabs; E2E smoke; fixed Explorer paywall on the free Sgr A* mass |
| 2026-12-15 | SKY-027 | Claude Opus High (owner asked) | spoken feature guides: 14 guides vi/en, hint once per feature, ðŸ—£ on sky rail / Lab / VÃ­a / Tá»­ Vi / Profile / Settings; labels checked against the app by test |
| 2026-12-15 | SKY-028 | Claude Opus High (owner asked) | owner feedback: guide bar to bottom + mute/hide text, rail tools fold (collapsed by default), object sounds on star/nebula/galaxy/cluster cards, better voice ranking. Voice decision settled in SKY-029b (free Piper clips) |
| 2026-12-15 | SKY-029 | Claude Opus High (owner asked, free only) | guide clips: `SkyStory.clipKey` + `clipFor` in the player (whole-sentence clip, falls back to device voice / captions; autoplay block pauses), `tools/gen-guide-audio.mjs` (Chirp3-HD > Neural2 > WaveNet), SW caches mp3. Google path kept as an option only; owner declined billing/card, so clips were recorded with Piper (SKY-029b) |
| 2026-12-15 | SKY-029b | Claude Opus High (owner: free, no card) | recorded all guide clips with Piper (owner approved by ear). Editing guide sentences leaves the changed ones on the device voice until `node tools/gen-guide-audio.mjs --models=DIR --prune` is re-run (models from huggingface.co/rhasspy/piper-voices) |
| 2026-12-15 | SKY-030 | Claude Opus High (owner asked) | cockpit renamed â€œDu hÃ nhâ€ (mode, launch button, detail â€œDu hÃ nh tá»›i Ä‘Ã¢yâ€, guides); planner tighter, suggestions 9â†’4, sticky footer `#ck-route-foot` (inline style: the built CSS has no `sticky`), guide hint floats above it |
| 2026-12-15 | SKY-031 | Claude Opus High (owner asked) | the ring around Earth in Du hÃ nh was a FrontSide Fresnel shell 7% larger than the planet (brightest at its own edge) plus an untextured white additive cloud sphere; replaced in cockpit Earths, star coronas (cockpit, orbit, sky Sun) and the orbit fallback atmosphere. Orbit-shaders ATMO path unchanged. Next proposal: richer Earth & Moon / Solar levels of the universe map |
| 2026-12-15 | SKY-032 | Claude Opus High (owner asked) | universe map: asteroid belt (Kirkwood gaps), Kuiper belt, heliopause ring, Oort cloud (log scale only, labelled estimate); Earth level gets LEO/GPS/GEO rings + L1/L2 with fact cards; spacecraft layer on by default in system mode unless the user toggled it. Deep-sky objects without a profile show typical class temperature/environment/mass (`app/astronomy/dso-climate.js`, labelled â€œÄ‘iá»ƒn hÃ¬nhâ€). Every planet, moon, dwarf planet and exoplanet now has a sound (family `planet`, pitch âˆ orbital period^-1/4, Mercury = 660 Hz). Detail sheet â€œÄá»‹a hÃ¬nh ná»•i báº­tâ€ card (`app/astronomy/surface-landmarks.js`): Olympus Mons, Valles Marineris, Hellas, Everest, Challenger Deep, Moon, Venus, Mercury, Jupiter, Saturn, Pluto. Not done: camera fly-to-landmark in orbit view; not tested on a real phone |
| 2026-12-15 | SKY-033 | Claude Opus High (owner asked) | â€œBay tá»›i Ä‘Ã³ (3D)â€ on landmark rows for Earth, Moon and Mars (the only georeferenced textures): orbit view in real-time frame, camera over the landmark (aim uses the bodyâ€™s geocentric RA/Dec anchor, same as `drawOrbit3DFrame`), pin shown on any body, full lighting switched on if the spot is in night. Verified HUD: Olympus Mons 18.6Â°N 133.8Â°W, Everest 28.0Â°N 86.9Â°E, Mons Huygens 19.9Â°N 2.9Â°W. Removed a duplicate `__skyDebug.openDetail` |
| 2026-12-16 | SKY-034 | Claude Opus High (owner phone screenshot) | Mars north cap looked like a blown-out cotton blob in the orbit view (Mars seasons model on): the seasonal cap edge used low-frequency fBm (Â±~4Â° lat) plus a 0.09 sin-lat smoothstep (~13Â° soft fade), and frost albedo ~0.8 against ~0.2 ground clipped to white. Now a ~3Â° ragged edge, dusty-CO2 frost albedo ~0.4â€“0.45 modulated by the map so the residual cap shows through. Not reproduced: the black band under the canvas in the same screenshot (fullscreen and immersive both fill the viewport in Chromium mobile emulation); needs the ownerâ€™s steps / Samsung Internet |
| 2026-12-16 | SKY-035 | Claude Opus High (owner asked: news about TESS TNO-2) | Universe map, Solar level (log scale): Eris, Haumea, Makemake, Gonggong, Quaoar, Sedna (JPL SBDB full-precision elements, epoch JD 2461200.5) and TESS TNO-2 (Han et al. 2026, arXiv:2611.18452: a, e, i, q; Î©/Ï‰/M not published, reconstructed from Table 2 distances + â€œDec +39Â°, 5Â° from the Galactic planeâ€, dashed orbit, card says Â±10â€“20Â°). Tap a dot for its card. `app/astronomy/tno.js` (two-body Kepler). New environment â€œskywardXâ€ allows arxiv.org + ssd-api.jpl.nasa.gov |
| 2026-12-16 | SKY-036 | Claude Opus High (follow-up from a short TESS pilot the owner stopped as too heavy) | TESS TNO-2 orientation corrected: the paper's CCD list (S19/S59 cam 1 CCD 4, S73 CCD 3, none in S86) checked against MAST TESSCut footprints puts it at RA â‰ˆ 83Â° in late 2019, not â‰ˆ 69Â°. Re-fit Î© = 336Â°, Ï‰ = 215.25Â° (a, e, i, M unchanged); a mirror solution (Î© â‰ˆ 13Â°, Ï‰ â‰ˆ 180Â°) fits the same sky path, so the plane's tilt stays uncertain and the card says so. New test pins S19/S59/S73 RA. No TESS data kept; environment still allows mast.stsci.edu |
| 2026-12-16 | SKY-037 | Claude Opus High (owner decision: drop Educator) | Educator no longer sold: checkout refuses `plan: "educator"` (400), prices table has only pro/founder. Client caps: presentation mode in Pro, `share_preset` free for everyone, legacy `educator` licences = Pro + `commercial_rights`; `isEducator` removed from `getInfo()`. D1 schema untouched (CHECK still accepts `educator`). Polar legacy product mapping kept so a paid order is never dropped. Two guide sentences changed, clips re-recorded with Piper. Next: SKY-038 monthly/annual time-limited Pro (price pending owner) |
| 2026-12-16 | SKY-038 | Claude Opus High (owner approved: no lifetime, monthly + yearly; owner delegated the price) | Web checkout plans are now `pro_month` (31 days, $1.99 / 29.000 â‚«) and `pro_year` (366 days, $11.99 / 199.000 â‚«); `pro`/`founder`/`educator` plans answer 400. Passes do not auto-renew (PayOS cannot); a new purchase issues a new key and activates it on the buying device. End dates live in new side tables `order_terms` and `license_expiry` (CREATE TABLE IF NOT EXISTS, so `deploy-cloudflare.mjs` stays idempotent); legacy licences have no row and never expire. `activate` answers 403 `expired`; `/api/session` drops an expired pass; the account card shows â€œPro Ä‘áº¿n dd/mm/yyyyâ€. Upsell copy now says â€œfrom $1.99/monthâ€. **Not done:** Worker deploy (owner); Android still shows the annual package only. The owner must create Play subscriptions (monthly $1.99 / 29.000 â‚«, yearly $11.99 / 199.000 â‚« with 7-day trial) before the app adds a monthly button (SKY-039) |
| 2026-12-16 | SKY-039 | Claude Opus High (owner approved Claude coding instead of Antigravity: a cloud session cannot drive Antigravity, and the owner was away) | Plan `docs/superpowers/plans/2026-12-16-sky039-tonight-events.md`. New pure modules `SkyTonight.tonight(A, obs, ms)` and `SkyEvents.upcoming(A, obs, from, days, showers)` on the vendored Astronomy Engine, realm-safe (times cross as days since J2000). Free, offline. Chip "ðŸŒ™ ÄÃªm nay" first in the sky quick bar; drawer with tonight + 12 coming events; "Xem" sets sim time. Ruling: Moon phase names (new / quarter / full) only within Â±6Â° of the exact phase (45Â° sectors called a 35%-lit Moon a half Moon). E2E uses the existing `__skyDebug.getSimMs` (no new `simTimeMs`). Next: SKY-040 notifications (Pro, Android rebuild) |
| 2026-12-16 | SKY-040 | Claude Opus High (owner asked Claude directly: â€œlÃ m táº¥t cáº£ cho taoâ€) | Owner's screenshot of the solar level: edge-on orbits as lines across the screen, â€œBáº¡n á»Ÿ Ä‘Ã¢yâ€ over a planet label, a black disc by Earth. Fixes: `SkySolarSystem.edgeOnFade(elevDeg)` dims orbit and dwarf-planet lines below 12Â° elevation (not in the deliberate edge-on view); `SkyLabelPlace.firstFree` registry: pin first, then planet labels (right/left/above/below), zones, dwarf planets, craft, AU rings last (hidden edge-on). The black disc was Earth's night side at 6 % ambient: now 16 %. New: `SkySolarSystem.axisInfo(id, ms)` (IAU pole from Astronomy Engine; precession axis = orbit normal rÃ—v, ecliptic pole for Earth/Moon; retrograde bodies use the right-hand pole) checked against fact-sheet obliquities for 9 bodies. Precession periods only where measured (Earth IAU 2006, Mars InSight RISE, Moon Cassini laws). Selected body's axes 44 px, â€œâŸ‚ Trá»¥câ€ shows all. SW `sky040-1` |
| 2026-12-16 | SKY-040b | Claude Opus High (owner: â€œlÃ m Ä‘iâ€) | Zoomed on Earth, outer orbits, the AU grid and dwarf-planet orbits still swept past the lens as screen-wide streaks. Line fades are now per fragment (`SYS_FADE_GLSL` in the orbit shader, patched into the grid / heliopause / dwarf-planet materials via `onBeforeCompile`): `nearFade` (segments nearer than 0.2â€“0.7 Ã— the focus distance fade out) Ã— grazing fade (`edgeOnFade` of each sight line's angle to the reference plane; off in the edge-on view). SW `sky040-2` |
| 2026-12-16 | SKY-041 | Claude Opus High (owner: â€œlÃ m Ä‘iâ€) | Plan `docs/superpowers/plans/2026-12-16-sky041-star-life.md`. `SkyStarLife` (pure): t_BGB/t_MS eqs. 4â€“7, t_He eq. 57 (low-mass b39 term with the paper's continuity factor), giant-branch ratio from Table 1, coefficients from the paper's appendix (fetched from arXiv astro-ph/0001295), KH pre-MS time, Cummings 2018 IFMR, type II-P peak M_V âˆ’16.7 Â± 1. Rulings: below 0.5 Mâ˜‰ no helium ignition (MS â†’ He white dwarf); ZAMS = 0.7 Ã— the massâ€“luminosity relation, geometric brightening to L_TMS (the Sun today reads â‰ˆ1.1 Lâ˜‰); when a curated star's published stage disagrees with the SSE stage at its age, the ðŸ“ sits mid-stage with a note. Detail sheet button `#det-btn-life` (stars with a profile only); `#life-modal`; cap `star_life_scenes` (Pro) gates playback. `regRefOf` now carries `absmag`. Next: SKY-042 first-run wow + preview-then-lock, SKY-043 star search |
| 2026-12-16 | SKY-043 | Claude Opus High (owner: â€œlÃ m háº¿t Ä‘iâ€) | `SkyStarSearch` (pure): parses HIP/HD/HR/Gliese queries and vi/en property questions; builds typed-array columns + number maps from `assets/catalog/stars-hyg.js` (generated by `tools/build_sky_catalog.py --index`, CC BY-SA header, credits updated); lists ranked by distance or magnitude; star types read from the HYG spectrum (MK class or d/sd/g/c prefix). Planet hosts: a curated list of 31 stars with confirmed planets, disputed ones (Ï„ Cet, Fomalhaut, Aldebaran) left out â€” the NASA Exoplanet Archive host is not reachable from the build. `regSearch` puts HYG hits first; a star the registry already has is reused. The index is not in `CORE_ASSETS` (6 MB): the service worker caches it after first use. `objTitleWithId` hides internal `NM:`/`HYG:` prefixes. Gate: unit 216/216, E2E 13/13, build-site OK, mobile test + build OK. Next: SKY-042 |
| 2026-12-16 | SKY-042 | Claude Opus High (owner: â€œlÃ m háº¿t Ä‘iâ€) | `SkyFirstRun` (pure): `shouldShow`/`markSeen` (localStorage `skw_firstrun_v1`, a display flag only, grants nothing), `pickTarget` (brightest planet of `SkyTonight.tonight`), `message` vi/en, `previewPlan` (Pro: whole life + end scene; Explorer: same speed up to the start of the end, then locked). `#wow-card` shows 1.5 s after load on a first visit (not with a preset hash), placed by `guidePlace`; `guideCheckNow` waits while it is open and re-checks on close. Star life: Explorer â–¶ now plays the preview instead of opening the paywall; at the cut a canvas veil + `#life-lock` card (Má»Ÿ khÃ³a Pro â†’ `openPricingModal`). `tonightData()` factored out of `renderTonightUI`. E2E `openApp` marks the first run seen unless `{ firstRun: true }`. Ruling: other Pro features keep their direct paywall â€” their value is a live interaction, not a sequence with a natural cut. Gate: unit 221/221, E2E 14/14, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-044 | Claude Opus High (owner: â€œtrong cháº¿ Ä‘á»™ vÅ© trá»¥, khi chá»n vÃ o báº¥t kÃ¬ Ä‘Ã¢u thÃ¬ thÃªm nÃºt nhá» du hÃ nhâ€) | `#sys-card-fly` (label â€œðŸš€ Du hÃ nhâ€) is shown whenever `uniFlyDest(item)` / `sysFlyDest(id)` returns a destination. A body the cockpit can fly to (`ckFlyableBody`: master catalogue, `CK_DEST_TYPES`, not `noFly`) â†’ `armCockpitDestination(id, {silent})` + `launchCockpitTrip()`; otherwise a `coords` waypoint: RA/Dec/ly from the item's own RA/Dec, or from its map position minus the level's â€œyouâ€ pin (galactic â†’ ICRS via `galToRaDec`), or for TNOs `SkyTno.helioEcl` minus Earth's `HelioVector` (ecliptic â†’ equatorial, J2000). Debug hooks `uniOpen`, `flyDest`, `ckState`. Gate: unit 221/221, E2E 15/15, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-045 | Claude Opus High (owner: â€œtao nháº¥n vÃ o trá»¥c trong cháº¿ Ä‘á»™ vÅ© trá»¥ mÃ  khÃ´ng tháº¥yâ€) | Cause: the SKY-040 axes were 1 px GL lines about 22 px long, under the labels in the whole-system view, and a focused planet sat at the canvas centre, under the open card. Fix: engine exports `aux.axes` (screen ends of each visible axis); the overlay strokes them (2â€“4.5 px). `f.viewShift` (fraction of the height, â‰¤ 0.35, eased) â†’ `cam.setViewOffset`, computed from the tops of `#sys-card` / `#system-controls` every 200 ms; projections, labels and hit tests use the same camera so they stay aligned. E2E: axes test checks every planet's stroke in the overview and Earth above its card; the TNO tap test re-reads dot positions. Gate: unit 221/221, E2E 15/15, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-046 | Claude Opus High (owner screenshots: black band after closing, "khung dÆ°á»›i quÃ¡ to trÃªn PC", gap under the lab, axes lost on deep zoom, Primordial shows nothing, "thÃªm nÃºt chuyá»ƒn Ä‘á»™ng") | Causes: the sheet tab called `grab.focus()` while the sheet was still below the stage edge, so Chrome scrolled the `overflow:hidden` stage ~240 px; zooming into the Earth switches to the `earth` level, whose own Earth model had no axes and whose overlay returned before the axis strokes; the Primordial preset sent everyone to the Sgr A* lens. Fixes as in PROGRESS row 44; the Earthâ€“Moon axis is projected through `U.levels.earth.earth.eOrient`. Ruling: the PC side-panel layout applies only to `.phone-shell.is-fullscreen` at â‰¥ 760 px (the framed phone layout is unchanged). E2E "SKY-046" covers stage scroll, the motion button, dock gap and PC width, the axis through the Earthâ€“Moon Earth, and the primordial note |
| 2026-12-16 | SKY-047 | Claude Opus High (owner: â€œthÃªm má»¥c thÃ´ng bÃ¡o, cÃ³ tin tá»©c má»›i nháº¥t lÃ  pháº£i gá»­i vÃ o Ä‘Ã¢yâ€) | In-app feed, free and serverless: edit `assets/news.json` and deploy (see `docs/NEWS.md`). Ruling: no OS push notifications yet â€” Web Push / FCM need the Worker deployed plus VAPID/FCM keys (owner items); the feed is the inbox they would point to. `_headers` gives `/assets/news.json` CORS `*` so the Android app can read the live copy. The typography cap for `text-[11px]` rises 72 â†’ 73 for the sixth nav label. Gate: unit 225/225, E2E 17/17, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-048 | Claude Opus High (owner: â€œapp cho phÃ©p báº­t thÃ´ng bÃ¡o thÃ¬ nÃ³ má»›i hiá»‡n nhÆ° cÃ¡c app bÃ¬nh thÆ°á»ng, khÃ´ng thÃ¬ nÃ³ náº±m trong appâ€) | Opt-in only: the permission prompt appears when the user taps Báº­t. Location never leaves the phone (reminders are planned on the device). Rulings: reminders use inexact alarms (`isExactNotification:false`) and the plugin's `SCHEDULE_EXACT_ALARM` is removed via `tools:node="remove"` â€” Play restricts it to alarm/calendar apps and the plugin would otherwise open the exact-alarm settings screen; cost: a reminder can be a few minutes late. Posts reach a closed app only after server push (Worker + FCM), still owner-gated. Known cosmetic gap: no monochrome status-bar icon yet (`ic_stat_*` drawable), so Android shows the app icon there. Owner step: rebuild Android (`cd mobile && npm run sync`, then build in Android Studio). Gate: unit 228/228, E2E 18/18, build-site OK, mobile test + build OK |
| 2026-12-16 | SKY-049 | Claude Opus High (owner: â€œkhÃ´ng cáº§n thiáº¿t bÃ¡o kiá»ƒu nhÆ° váº­y, kiá»ƒu nÃ³ nhÆ° 1 thÃ´ng bÃ¡o thÃ´i trong app thÃ´iâ€) | Rolled back the system-notification half of SKY-048 (Android plugin, manifest, permission prompt, sky reminders, SW notificationclick); notifications are in-app only: the bell count, the banner and the ðŸ”” tab. No Android rebuild is needed for SKY-048/049 |
| 2026-12-16 | SKY-050 | Claude Opus High (owner: â€œpháº§n chuyá»ƒn Ä‘á»™ng, cho phÃ©p ngÆ°á»i dÃ¹ng nháº­p thÃ´ng sá»‘ vÃ oâ€) | âœï¸ Tá»± nháº­p box in the Motion panel: own date, jump Â±N units, own speed (`app/time-jump.js`). SW cache `skywardx-v3.6-sky050-1`. Also de-flaked the SKY-048 E2E (wait for the localStorage commit before reload). |
| 2026-12-16 | SKY-051 | Claude Opus High (owner: â€œcháº¡y thá»­ trÃªn Ä‘t, tháº¥y mÃ¡y nÃ³ng ranâ€) | Frame cap 60/30/20 by interaction, WebGL buffer/MSAA/GPU-preference changes, lab HUD 30 fps. SW cache `skywardx-v3.6-sky051-1`. Needs a check on a real phone. |
| 2026-12-16 | SKY-052 | Claude Opus High (owner: â€œtá»­ vi nÃªn káº¿t há»£p chiÃªm tinh, â€¦ tÃ¬m sao Ä‘ang chiáº¿u má»‡nh há» á»Ÿ Ä‘Ã¢u, dá»± kiáº¿n Ä‘i Ä‘Ã¢uâ€) | â­ Sao cá»§a tÃ´i in VÃ­a (Cá»­u Diá»‡u + ruling planet as real sky places, year-ahead path, Pro `my_star_forecast`). SW cache `skywardx-v3.6-sky052-1`. |
| 2026-12-16 | SKY-053 | Claude Opus High (owner: â€œbuild 1 cÃ¡i mini chat â€¦ má»i tÃ­nh nÄƒng app cá»§a tao thÃ¬ Ä‘á»u tráº£ lá»i dc, tÃ­nh nÄƒng nÃ o láº¡ thÃ¬ báº£o hiá»‡n chÆ°a cÃ³ vÃ  trong quÃ¡ trÃ¬nh phÃ¡t triá»ƒnâ€) | ðŸ’¬ Há»i Ä‘Ã¡p: offline rule-based help chat (`app/ui/help-chat.js`), header button, action buttons into the app, not-yet answers. SW cache `skywardx-v3.6-sky053-1`. |
| 2026-12-16 | SKY-054 | Claude Opus High (owner: â€œnáº¿u ngÆ°á»i Ä‘Ã³ quÃªn â€¦ bÃ¡o lÃ  báº¡n Ä‘Ã£ miss láº§n nÃ y â€¦ coi láº¡i khoáº£nh kháº¯c Ä‘Ã³â€; â€œkhi tao chá»n thÃ¬ bá»• sung thÃªm nÃºt du hÃ nhâ€) | Missed sky events kept 30 days with âª replay at the best moment + next date; ðŸš€ Du hÃ nh at the top of the object card. SW cache `skywardx-v3.6-sky054-1`. |
| 2026-12-16 | SKY-055 | Claude Opus High (owner: â€œbá»• nÃºt zoom fit, drag cho pc láº«n Ä‘iá»‡n thoáº¡i cho mÆ°á»£tâ€) | â¤¢ fit button; drag no longer runs ahead of the finger; fling from the last 90 ms of the pointer; frame-time-scaled inertia/easing; proportional, gliding wheel zoom. SW cache `skywardx-v3.6-sky055-1`. |
| 2026-12-16 | SKY-056 | Claude Opus High (owner: â€œdÃ¹ Ä‘Ã£ full nhÃ£n, khi zoom gáº§n, tao Ä‘Ã©o biáº¿t 2 trá»¥c nÃ y lÃ  gÃ¬ â€¦ vá»‡ tinh sao má»™c, thá»•â€¦â€) | Axis names at the Earthâ€“Moon level; axes in Earth's audio story and the Universe-map voice guide; major moons of Marsâ€“Pluto (Galilean exact, others real orbit + illustrative phase). SW cache `skywardx-v3.6-sky056-1`. |
| 2026-12-17 | SKY-057 | Claude Opus High (owner: â€œnáº¿u tao quay trÃ¡i Ä‘áº¥t tá»›i ngÃ n nÄƒm sau thÃ¬ cÃ¡c trá»¥c thay Ä‘á»•i khÃ´ng â€¦ lÃ m Ä‘iâ€) | VondrÃ¡k 2011 long-term precession (ERFA port); Earth tilt = obliquity of date; Earth card year slider Â±26,000 yr for the axes with pole star; chip to return. SW cache `skywardx-v3.6-sky057-1`. |
| 2026-12-17 | SKY-058 | Claude Opus High (owner: â€œlÃ m Ä‘iâ€, fix the flaky SKY-048 test) | Root cause: file:// localStorage dropped across navigation in headless Chromium (not an app bug). SKY-048 E2E now runs over a local http server; 10/10 alone, 26/26 full. No app change. |
| 2026-12-17 | SKY-059 | Claude Opus High (owner: â€œlÃ m Ä‘iâ€, items 2â€“5 of the 10-persona review) | Calm first launch (no banner/unread on a fresh install); â€œðŸ“± GiÆ¡ Ä‘iá»‡n thoáº¡i lÃªn trá»iâ€ on the welcome card; eastern-mode pill renamed â€œTá»­ Viâ€; full-screen remembered red light (ðŸ”´ header + Lá»›p); HÆ°á»›ng/Cao/Trá»±c tiáº¿p HUD, no engine jargon in the header, sans card font. SW cache `skywardx-v3.6-sky059-1`. Phone heat (item 1) and billing/Play (item 6) remain owner items. |
| 2026-12-17 | SKY-060 | Claude Opus High (owner screenshot) | Axes in the whole-system view: short ticks for the other bodies, labels avoid the buttons, legend fallback, moons only around the focused planet. Unit 265/265, E2E 27/27. |
| 2026-12-17 | SKY-061 | Claude Opus High (owner: â€œtá»« thá»i Big Bang tá»›i giá»â€) | ðŸ’¥ Big Bang: history of the universe from 10â»â´Â³ s to 10Â¹â´ yr, Planck 2018 Î›CDM, 30 sourced epochs, Sun's fate inset. Free (not Pro-gated; owner may decide). Unit 270/270, E2E 28/28. |
| 2026-12-17 | SKY-062 | Claude Opus High (owner: â€œchá»n hÃ nh tinh vÃ  tua Ä‘áº¿n thá»i kÃ¬ báº¯t Ä‘áº§u or káº¿t thÃºcâ€) | â³ Deep time in the 3D Solar System: per-body âª formation / â© end, scrub bar 0 â†’ 20 Gyr, red giant swallows Mercury/Venus/Earth, orbits âˆ 1/M, white dwarf. SKY-061 modal kept (owner may remove). Free. Unit 275/275, E2E 29/29. |
| 2026-12-17 | SKY-063 | Claude Opus High (owner screenshots + â€œthay chá»¯ váº­t lÃ­ báº±ng thiÃªn vÄƒn, Ä‘á»ƒ nÃ³ trÆ°á»›c Tá»­ viâ€) | Story footer removed; Du hÃ nh suggestions â†’ Moon, Mars; mode pill ThiÃªn VÄƒn first. Unit 275/275, E2E 29/29. |
| 2026-12-18 | SKY-064 | Claude Opus High (owner: â€œTá»­ vi cÅ©ng ngáº¯m saoâ€¦ má»™t bÃ n tayâ€¦ nhÆ° Ä‘á»“ chÆ¡iâ€, Telegram nav reference) | One-hand bottom pill nav (Báº§u Trá»i Â· Tá»­ Vi Â· ThÃ´ng BÃ¡o Â· TÃ´i), no mode bar; Tá»­ Vi sub-tabs; Chiáº¿u tráº§n in Lá»›p. Next: SKY-065 timeline for every object, SKY-066 hÃ³a thÃ¢n. Unit 275/275, E2E 29/29. |
| 2026-12-18 | SKY-065 | Claude Opus High (owner: tua má»i váº­t thá»ƒ â€” NgÃ¢n HÃ , thiÃªn hÃ , vÅ© trá»¥ cÅ©ng chuyá»ƒn Ä‘á»™ng) | Timeline for every map object with sources; the universe expands and the Milky Way turns on the map; stars without measured ages get no invented birth. Next: SKY-066 hÃ³a thÃ¢n. Unit 280/280, E2E 30/30. |
| 2026-12-18 | SKY-066 | Claude Opus High (owner: hÃ³a thÃ¢n thÃ nh hÃ nh tinh, kÃ­nh thiÃªn vÄƒnâ€¦) | ðŸŽ­ HÃ³a thÃ¢n: first-person camera on the 3D Solar map as a planet, JWST, Hubble, Voyager 1 or a ray of light, with a foldable HUD of sourced numbers. Map is log-scale (stated in the HUD); Voyager position approximate. Pro gating not decided. | Done; gates green |
| 2026-12-18 | SKY-067 | Claude Opus High (owner: Æ°u tiÃªn hiá»‡u nÄƒng mÃ¡y tháº­t) | 2K-first Milky Way with idle 4K upgrade gated by `SkyDeviceTier.wants4kSky`; âˆ’1.76 MB first load, âˆ’24 MB GPU on phones, longest task âˆ’â‰ˆ25 % (4Ã— CPU throttle). Lazy-loading KaTeX/Tá»­ Vi measured as no gain, skipped. Real-phone FPS/heat still unmeasured. | Done; gates green |
| 2026-12-18 | SKY-068 | Claude Opus High (owner: SKY-068) | Honest first-run place (preset â†’ â€œTáº¡m tÃ­nh cho â€¦â€ + ðŸ“ button), 3-chip quick bar with âœ¨ KhÃ¡m phÃ¡ panel. Not done: top toolbar density (5 mode buttons, HUD pills) â€” candidate for a later ticket. | Done; gates green |
| 2026-12-18 | SKY-069 | Claude Opus High (owner: dá»n thanh trÃªn) | Phone-only chrome trim: no Full, no +/âˆ’, ðŸ—£ in Lá»›p. Kept: 5 view modes, status pill (also the date/route handle in VÅ© trá»¥/Du hÃ nh), ðŸ“, âš› Váº­t lÃ½, Giá», Lá»›p, ðŸ‘. Not done: merging view modes into one switcher â€” bigger UX change, needs owner call. | Done; gates green |
| 2026-12-18 | SKY-070 | Claude Opus High (owner: gá»™p cháº¿ Ä‘á»™ xem) | One view switcher with described menu; one extra tap to change view, in exchange for a clear top-left. `fitModeBar` still runs on the (hidden) group and is now a no-op in practice. | Done; gates green |
| 2026-12-18 | SKY-071 | Claude Opus High (owner decision, via question) | Free/Pro split applied to SKY-050â€“070 features: `deep_future`, `embody_pro`. Client-side UI gates only (no paid assets involved, so no Worker change). Prices unchanged; Tá»­ Vi free. Billing still not live (owner). | Done; gates green |
| 2026-12-18 | SKY-072 | Claude Opus High (owner request) | Header trimmed: no star-count pill, no ðŸ”´ (red light still in Lá»›p). `updateCatalogPill` now writes to a missing element (setTxt is null-safe); debug `skyStats()` still reports counts. | Done; gates green |
| 2026-12-18 | SKY-073 | Claude Opus High (owner complaint) | Nháº­p vai: one-line bottom card, details on tap; rename. The picker (â€œðŸŽ­ Nháº­p vaiâ€¦â€) is still a text list at the top â€” a menu, closes on pick. | Done; gates green |
| 2026-12-18 | SKY-074 | Claude Opus High (owner request) | Nháº­p vai picker â†’ one row of icons at the bottom; guide hint gated while picking/playing. | Done; gates green (unit 286, E2E 35/35) |
| 2026-12-18 | SKY-075 | Claude Opus High (owner bug report) | News post about the map opened the globe; new `map` news action opens the universe map. | Done; gates green (unit 286, E2E 36/36) |
| 2026-12-18 | SKY-076 | Claude Opus High (owner request) | Swipe-to-dismiss (ÄÃªm nay, news banner, guide hint); Nháº­p vai free look + pull back + fly-in (`f.focusAt` in sky-webgl). | Done; gates green (unit 286, E2E 37/37) |
| 2026-12-18 | SKY-077 | Claude Opus High (owner request) | Open tab lit from first paint; selected-tab colour picker in Settings (whitelisted, local). | Done; gates green (unit 286, E2E 38/38) |
| 2026-12-19 | SKY-078 | Claude Opus High (owner request) | ðŸ“¸ clean sky photo + caption, share sheet / save; place off by default unless a listed city. Android WebView: save only until a native share plugin. | Done; gates green (unit 289, E2E 39/39) |
| 2026-12-19 | SKY-079 | Claude Opus High (owner request) | Default sky view = VÃ²m Trá»i; events replay on the dome; fallbacks to dome. Camera AR moves to SKY-080. | Done; gates green (unit 289; E2E 38 in the full run + the 2 updated tests) |
| 2026-12-19 | SKY-080 | Claude Opus High (owner request) | ðŸ“· Camera AR: live back camera under VÃ²m Trá»i, FOV matched to the lens, hand alignment (drag/pinch/ðŸŽ¯) stored locally, ðŸ“¸ includes the camera, auto-stop on leave. Star-bearing navigation is SKY-081. | Done; gates green (unit 291; E2E 40 in the full run + SKY-068 updated and rerun with SKY-080); real-phone check pending |
| 2026-12-19 | SKY-081 | Claude Opus High (owner request) | ðŸ§­ Äi theo sao: lock a bearing; the app picks a bright star near it, rings it, says which side to walk (degrees + fists), hands over as the sky turns, warns in daylight, safety note once. | Done; gates green (unit 296; E2E 41 in the full run + SKY-077 flake fixed and rerun); real-phone/field check pending |
| 2026-12-19 | SKY-082 | Claude Opus High (owner request) | ðŸ§­ Äi theo on any object's card; live off-course line from the compass (+ one buzz) and an edge arrow; Lá»›p â†’ Thá»±c táº¿ (Cam sau / Cam trÆ°á»›c / Äi theo sao); front camera AR (sky behind the phone, own alignment, ðŸ”„ switch); open tab painted before onload. | Done; gates green (unit 298; E2E 43/43); real-phone check pending |
| 2026-12-19 | SKY-083 | Claude Opus High (owner request) | Panels over the sky had no background (missing prebuilt Tailwind utilities) â€” defined + audit test; outlined full-strength sky labels; camera says why it failed (blocked/busy/missing) and retries lighter requests. | Done; gates green (unit 300; E2E 45/45) |
| 2026-12-19 | SKY-084 | Claude Opus High (owner request) | ðŸ“· Camera chip on the Sky's first row; Camera AR opens full screen (app chrome hidden, browser fullscreen on phones, âœ• returns); a Tin má»›i post announces and opens it; SKY-077 flake fixed (transition-independent check). | Done; gates green (unit 300; E2E 46/46) |
| 2026-12-22 | SKY-085â€¦093 | Claude Opus (owner approved the UX plan, asked Claude to code and push; Play Console filing left out) | Back button closes layers first (web guard + Android `MainActivity`), wake lock during AR / Äi theo sao, first-visit language from the device, self-hosted fonts, star icons + manifest, on-device error log attached to bug reports (and the Android feedback page now posts to the site), CÃ i Äáº·t â€œDá»… dÃ¹ng hÆ¡nâ€ (text size, reduce motion, backup), offline pill, permission notes, Tá»­ Vi entry on the welcome card, GitHub Actions CI. Unit 307/307, build-site OK. Not run: E2E (no Chromium in the sandbox), mobile `npm ci`/Gradle (no Android SDK) â€” Java back handler and Android behaviour need a device check. Open: price table (web vs Play), Android 15 edge-to-edge insets, native share (needs `@capacitor/share`), `ACCESS_FINE_LOCATION` kept (Capacitor may request it with COARSE) |
| 2026-12-22 | SKY-095â€¦100 | Claude Opus (owner screenshot: axes cannot be hidden, scene looks like a toy, empty PC screen, add bodies/belts, galactic spiral) | Axes tri-state; deep zoom into globes; `assets/sky-bodies.js` realistic shaders (also Earthâ€“Moon view); `app/astronomy/small-bodies.js` moving belts/Trojans/Hildas/Kuiper on the GPU; PC right-hand column + sideways view shift; ðŸŒ€ ThiÃªn hÃ  rail button. SW cache `skywardx-v3.6-sky095-1`. Unit + build green locally; E2E (new test with screenshots to `$SKY_SHOTS`, uploaded by CI) not run here (no Chromium). Not done: real post-processing bloom (cost on phones), Ceres/Vesta as selectable bodies, phone FPS measurement. |
| 2026-12-22 | SKY-101â€¦106 | Claude Sonnet 5.6 (owner-approved plan â€œSkywardX: plan nÃ¢ng cáº£nh vÅ© trá»¥ cho tháº­t hÆ¡nâ€, batch 1) | Lighting, lit-side camera + zoom floor, axis button + occlusion, PC layout, visible helix, globe first view. Merge with PR #97 only after the owner sees phone and PC screenshots. Not measured: frame rate on a real phone. Android not rebuilt. |
| 2026-12-22 | SKY-108 + axes + faint rings | Claude Sonnet 5.6 (owner: moons around planets, ring systems, readable axes) | Branch `claude/project-thread-yqwhly`, stacked on PR #97. Not done: SKY-107/109/110 (need ssd-api.jpl.nasa.gov, sbn.psi.edu or similar allowed), no frame-rate measurement on a phone, Android not rebuilt. |
| 2026-12-22 | SKY-110 + SKY-109 | Claude Sonnet 5.6 (owner: real asteroid data and shapes) | PR #98. `tools/build-small-bodies.mjs` (JPL SBDB) and `tools/build_shapes.py` (NASA GLB models) rebuild the data; lazy-loaded, not precached. Open: comet shape, phone FPS, Android build. Not merged. |
| 2026-12-22 | SKY-111 | Claude Opus 5.6 (owner: the app name must not change) | The header always reads â€œBáº£n Äá»“ Sao & Tá»­ Viâ€ / â€œStar Map & Astrologyâ€, in every mode; brand block centred by a 1fr auto 1fr grid; empty Founder perks box hidden for Explorer. Same fixes exist on PR #95, which conflicts with main and is not merged. | Done; unit green except 3 path tests that already fail on Windows on main; checked in Chromium at 360, 412 and 1920 px |
| 2026-12-22 | SKY-114 | Claude Opus 5.6 (owner: telescope names gone, taps ignored) | Spacecraft on the universe map and around the Earth had `vis:false` since SKY-103 (#97): the depth line reused the shared temp vector before `vis` was read, so names were not drawn and taps missed. Fixed in `craftLayerProject`; e2e `SKY-114` covers names and tap. | Done; unit green except the same 3 that fail on Windows on main; new e2e passes and fails without the fix Follow-up: seen from afar the craft crowd around the Earth, so the nearest object to the finger now wins (`sysTapAt`), and a tap on the Earth or Ceres is theirs |
| 2026-12-22 | SKY-113 | Claude Opus 5.6 (owner chose logo B and the name) | The brand is written â€œSkywardXâ€ everywhere people see it (tab, header, manifest, phone app, Pro texts); storage keys and `SKYWARD_*` settings keep their names. New logo: a bright star as the top of a dollar-green pyramid (`assets/icons/*.png`, Android vector, header mark). The iOS icon lives with PR #95 and is not changed here. | Done; unit green except the same 3 Windows failures; checked at 360 and 1280 px |
| 2026-12-22 | SKY-112 | Claude Sonnet 5.6 (owner: the map looks bad and confusing on a PC; plan by Opus) | Branch `feat/sky-112-pc-layout`, not pushed. PC = `#sky-stage.sk-wide`. T3 uses a smoothed 512Ã—256 copy of the sky photo for the map only (the plan said mip bias; the photo is magnified there, so a bias would not smooth it). Open: Opus review (T7), phone FPS, Android build. |
| 2026-12-23 | SKY-115 | Claude Opus 5.6 (owner: many audios have no Vietnamese; more audio in both languages) | Every story sentence that does not change by the day is a recorded clip in Vietnamese and English (3,062 mp3, 85 MB, `assets/audio/stories/`, Piper voices, see CREDITS.md), plus 12 new topics. After editing any story text run `node tools/gen-story-audio.mjs` (options in the file): a changed sentence has a new clip name and falls back to the device voice until recorded. Clips are not precached and not packed in the phone app: it streams them from the site. Live sentences (today's distance) are skipped when the device has no voice. | Unit suite: only the known Windows failures; all 34 topics played to the end in Vietnamese and in English in Chromium with no device voice. Open: listen on a real phone, mobile build. |
| 2026-12-23 | SKY-116 | Claude Opus 5.6 (owner: tapping â€œYou are hereâ€ does not travel) | The card of the pin offers â€œðŸš€ Bay vá» TrÃ¡i Äáº¥tâ€; a second tap on the pin flies too (`sysDiveHome`): one map level after another down to the globe, stopped by any touch, a direct jump with reduced motion | New e2e `SKY-116` |
