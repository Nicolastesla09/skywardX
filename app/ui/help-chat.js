/* SkyHelp (SKY-053): 💬 Hỏi đáp — an offline help chat for people who don't know where anything is.
   No AI, nothing leaves the phone: the question is normalised (accents, đ, case, punctuation dropped), matched
   against hand-written keyword phrases for every real feature of the app, and answered with a short text plus
   buttons that do the thing. A question about something the app does not have gets "not yet, in development".
   Answers only describe what exists; tests/help-chat.test.mjs pins the common questions.
   Pure: module.exports under node, window.SkyHelp in the browser. */
(function (global) {
  "use strict";

  function norm(s) {
    return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d")
      .toLowerCase().replace(/[^a-z0-9*]+/g, " ").replace(/([a-z])\1{2,}/g, "$1").replace(/([aeiouy])\1+\b/g, "$1").trim().replace(/\s+/g, " ");   // "doii", "chaooo" → one letter
  }
  function lev1(a, b) {   // edit distance ≤ 1, or two neighbouring letters swapped
    if (a === b) return true;
    const la = a.length, lb = b.length;
    if (la === lb) {
      const d = []; for (let i = 0; i < la; i++) if (a[i] !== b[i]) d.push(i);
      if (d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]) return true;
    }
    if (Math.abs(la - lb) > 1) return false;
    let i = 0, j = 0, e = 0;
    while (i < la && j < lb) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++e > 1) return false;
      if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
    }
    return e + (la - i) + (lb - j) <= 1;
  }
  // "holes" = "hole", "galaxies" = "galaxy": English plurals (Vietnamese never ends a word in -s)
  const sing = (w) => (w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + "y" : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
  const tokEq = (q, k) => q === k || sing(q) === k || (k.length >= 5 && q.length >= 4 && lev1(q, k));
  function phraseIn(qt, kt) {
    outer: for (let i = 0; i + kt.length <= qt.length; i++) {
      for (let j = 0; j < kt.length; j++) if (!tokEq(qt[i + j], kt[j])) continue outer;
      return true;
    }
    return false;
  }

  /* Actions the app performs (index.html helpDo):
     tab:<sky|via|tuvi|profile|news|settings>, click:<element id>, search:<text>, lab:<spectrum|relativity|bh|media>,
     mode:<eastern|astro|ceiling>, sys (universe map), sysTime (its ▶ Chuyển động panel), sysCustom (✏️ Tự nhập),
     pricing, mystar, life:<star>, guide (spoken guide for the current screen) */
  const A = (vi, en, act) => ({ vi, en, act });

  // k: keyword phrases (any language, accents optional); the more words a phrase has, the more it counts
  const KB = [
    // ---------- getting started ----------
    { id: "hello", k: ["xin chao", "chao", "hello", "hi", "hey", "alo", "chao ban"], small: true,
      a: { vi: "Chào bạn 👋 Mình là trợ lý của SkyWardX. Hỏi mình bất cứ điều gì về app, ví dụ “xem sao Hỏa ở đâu”, “tua thời gian”, “sao chiếu mệnh của tôi”.",
           en: "Hi 👋 I'm the SkyWardX helper. Ask me anything about the app, e.g. “where is Mars”, “change the time”, “my star”." } },
    { id: "thanks", k: ["cam on", "thanks", "thank you", "tks", "ok cam on"], small: true,
      a: { vi: "Không có gì! Cần gì cứ hỏi tiếp nhé ✨", en: "You're welcome! Ask again any time ✨" } },
    { id: "what", k: ["app nay la gi", "app lam duoc gi", "dung de lam gi", "gioi thieu", "tinh nang", "co nhung gi", "what is this app", "what can", "features"],
      a: { vi: "SkyWardX là bầu trời thật nơi bạn đứng: tìm sao và hành tinh, tua thời gian, bay giữa vũ trụ (Du hành), xem bề mặt hành tinh, Bản đồ vũ trụ, Phòng Vật lý (hố đen, thuyết tương đối), và góc văn hóa: Vía Hôm Nay, Lá Số Tử Vi, Sao của tôi.",
           en: "SkyWardX is the real sky where you stand: find stars and planets, travel in time, fly through space (Cockpit), see planet surfaces, the Universe map, the Physics Lab (black holes, relativity), and a cultural corner: Daily Vía, Tử Vi chart, My star." },
      act: [A("🎧 Nghe hướng dẫn", "🎧 Spoken guide", "guide"), A("⚛ 5 Thám Hiểm", "⚛ 5 Missions", "click:btn-chip-missions")] },
    { id: "start", k: ["bat dau", "nguoi moi", "khong biet dung", "huong dan", "cach dung", "su dung the nao", "how to use", "tutorial", "getting started", "help"],
      a: { vi: "Bắt đầu nhanh: kéo để nhìn quanh, chụm hai ngón để phóng to, chạm vào một ngôi sao để mở hồ sơ. Muốn đi theo bài: chạm “✨ Thêm” rồi “⚛ 5 Thám Hiểm” hoặc “📖 Chuyện vũ trụ”. Mỗi màn hình có nút 🗣 đọc hướng dẫn (ở Bầu Trời trên điện thoại: trong “Lớp”).",
           en: "Quick start: drag to look around, pinch to zoom, tap a star to open its profile. For guided tours tap “✨ More”, then “⚛ 5 Missions” or “📖 Cosmic stories”. Every screen has a 🗣 spoken guide (on the Sky on a phone: under “Layers”)." },
      act: [A("⚛ 5 Thám Hiểm", "⚛ 5 Missions", "click:btn-chip-missions"), A("🎧 Nghe hướng dẫn", "🎧 Spoken guide", "guide")] },

    // ---------- the sky ----------
    { id: "look", k: ["keo", "xoay", "nhin quanh", "phong to", "thu nho", "zoom", "chum", "pinch", "drag", "look around", "vua khung", "zoom fit", "fit", "cuon chuot"],
      a: { vi: "Kéo một ngón (hoặc giữ chuột kéo) để nhìn quanh; vuốt nhanh rồi thả thì bầu trời trôi tiếp, dừng tay rồi thả thì đứng yên. Chụm hai ngón, lăn chuột/trackpad hoặc nút + / − để phóng to thu nhỏ. ⤢ Vừa khung đưa độ phóng về vừa màn hình (giữ hướng đang nhìn), ↺ đưa cả góc nhìn về như cũ.",
           en: "Drag with a finger (or the mouse) to look around; flick and let go to coast, stop before lifting to stay put. Pinch, the mouse wheel/trackpad or + / − zoom. ⤢ Fit brings the zoom back to fit the screen (keeping the direction), ↺ resets the whole view." },
      act: [A("⤢ Vừa khung", "⤢ Fit to screen", "click:btn-zoom-fit"), A("↺ Về góc nhìn ban đầu", "↺ Reset view", "click:btn-view-reset")] },
    { id: "search", k: ["tim kiem", "tim sao", "tim hanh tinh", "o tim", "search", "find a star", "tra cuu"],
      a: { vi: "Ô tìm kiếm trên cùng tìm được sao, hành tinh, thiên hà, chòm sao — cả 119.625 sao của danh mục HYG theo tên hoặc số HIP / HD / HR / Gliese. Bạn cũng có thể gõ ngay ở đây: “tìm Vega”, “sao Hỏa ở đâu”.",
           en: "The search box at the top finds stars, planets, galaxies and constellations — all 119,625 HYG stars by name or HIP / HD / HR / Gliese number. You can also type here: “find Vega”, “where is Mars”." },
      act: [A("🔍 Mở tìm kiếm", "🔍 Open search", "click:btn-open-search")] },
    { id: "nearest", k: ["sao gan nhat", "gan trai dat nhat", "sao sang nhat", "nearest star", "brightest star", "sao khong lo do", "red giant", "sieu khong lo"],
      a: { vi: "Ô tìm kiếm hiểu câu hỏi về tính chất: “sao gần nhất”, “sao sáng nhất”, “sao khổng lồ đỏ”… Bấm để xem kết quả.",
           en: "Search understands property questions: “nearest star”, “brightest star”, “red giants”… Tap to see." },
      act: [A("🔍 Sao gần nhất", "🔍 Nearest star", "search:sao gần nhất"), A("🔍 Sao sáng nhất", "🔍 Brightest star", "search:sao sáng nhất")] },
    { id: "tap", k: ["cham vao sao", "ho so sao", "thong tin sao", "thong tin hanh tinh", "chi tiet", "star info", "profile of a star", "nghe am thanh sao"],
      a: { vi: "Chạm vào một ngôi sao, hành tinh hay thiên hà để mở hồ sơ: khoảng cách, độ sáng, nhiệt độ, nguồn số liệu, và nút nghe âm thanh minh hoạ. Sao có dữ liệu còn có ⏳ Vòng đời.",
           en: "Tap a star, planet or galaxy to open its profile: distance, brightness, temperature, data source, and a sound to listen to. Stars with data also have ⏳ Life cycle." } },
    { id: "views", k: ["che do xem", "ban do sao", "tinh cau", "vom troi", "2d", "3d", "doi cach xem", "view mode", "dome", "sphere"],
      a: { vi: "Năm cách xem: “Vòm Trời” (bầu trời như khi bạn đứng ngoài trời, mặc định), “Tinh Cầu” (quả cầu 3D), “Du hành” (bay), “Bề Mặt” (quả cầu hành tinh) và “Bản đồ vũ trụ”. Chạm nút chế độ ở góc trên bên trái bầu trời (ví dụ “🌌 Vòm Trời ▾”) để chọn.",
           en: "Five views: “Sky Dome” (the sky as you see it outdoors, the default), “3D Sphere”, “Cockpit” (flying), “Surface” (a planet globe) and “Universe map”. Tap the view button at the top left of the sky (e.g. “🌌 Sky Dome ▾”) to pick one." },
      act: [A("🌐 Tinh Cầu", "🌐 Sphere", "click:btn-mode-3d"), A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "replay", k: ["lo mat", "da lo", "bi lo", "bo lo", "lo roi", "xem lai", "hom truoc", "da qua", "missed", "replay", "watch again"],
      a: { vi: "Lỡ mất mưa sao băng, nhật/nguyệt thực, trăng tròn…? Sự kiện đã qua vẫn nằm 30 ngày trong Thông Báo, mục “Đã qua · xem lại được”. Bấm ⏪ Xem lại: bầu trời tua về đúng lúc đẹp nhất (vd. tâm điểm mưa sao băng lên cao nhất khi trời tối hẳn), quay về chỗ đó và cho biết lần tới là khi nào. Bấm ⟲ LIVE để về hiện tại.",
           en: "Missed a meteor shower, an eclipse, a full moon…? Past events stay 30 days in Notifications under “Over · replay them”. Tap ⏪ Replay: the sky goes back to the best moment (e.g. the shower's radiant highest in a dark sky), points there and tells you when it comes back. ⟲ LIVE returns to now." },
      act: [A("🔔 Mở Thông Báo", "🔔 Open Notifications", "tab:news")] },
    { id: "deepsky", k: ["thien ha", "tinh van", "cum sao", "messier", "sieu dam thien ha", "galaxy", "nebula", "star cluster", "deep sky", "laniakea"],
      a: { vi: "Bầu trời có sẵn thiên hà, tinh vân và cụm sao (danh mục Messier: M31 Tiên Nữ, M42 Lạp Hộ, M45 Tua Rua…). Gõ tên vào ô Tìm để bay tới. “🖼 Thư viện Tinh vân” (trong “✨ Thêm”) có ảnh thật từ các kính thiên văn, kèm nguồn. Muốn thấy cả Nhóm Địa Phương hay siêu đám Laniakea thì mở Bản đồ vũ trụ.",
           en: "The sky includes galaxies, nebulae and star clusters (the Messier list: M31 Andromeda, M42 Orion, M45 Pleiades…). Type a name into Search to fly there. “🖼 Nebula gallery” (under “✨ More”) has real telescope pictures with their sources. For the Local Group or the Laniakea supercluster, open the Universe map." },
      act: [A("🖼 Thư viện Tinh vân", "🖼 Nebula gallery", "click:btn-chip-nebulae"), A("🔍 Tìm M31", "🔍 Find M31", "search:M31"), A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "layers", k: ["lop", "chom sao", "nhan", "an nhan", "tat nhan", "duong hoang dao", "ve tinh", "khi quyen", "layers", "labels", "constellation lines", "satellites", "atmosphere"],
      a: { vi: "Nút “Lớp” bật/tắt chòm sao (cả hình vẽ), nhãn, vệ tinh, khí quyển, đường Hoàng đạo, sao băng và nhìn xuyên đất.",
           en: "“Layers” turns constellations (with artwork), labels, satellites, atmosphere, the ecliptic, meteors and see-through-ground on or off." },
      act: [A("🎛 Mở Lớp", "🎛 Open Layers", "click:btn-toggle-tools")] },
    { id: "xray", k: ["xuyen dat", "duoi chan troi", "nhin xuyen", "duoi dat", "below horizon", "see through ground"],
      a: { vi: "Vật ở dưới chân trời vẫn xem được: bật “nhìn xuyên đất” trong Lớp để mặt đất trong suốt.",
           en: "Objects below the horizon can still be seen: turn on see-through ground in Layers." },
      act: [A("👁 Nhìn xuyên đất", "👁 See through ground", "click:btn-toggle-xray")] },
    { id: "ar", k: ["ar", "la ban", "gio may len troi", "huong dien thoai", "cam bien", "camera", "compass", "point phone"],
      a: { vi: "Bật “AR” rồi giơ điện thoại lên trời: bản đồ xoay theo hướng bạn nhìn (dùng la bàn và cảm biến). Muốn thấy cảnh thật dưới bầu trời: mở “Lớp” → Thực tế → 📷 Cam sau (hoặc 🤳 Cam trước).",
           en: "Turn on “AR” and hold the phone up: the map turns with you (compass and motion sensors). To see the real view under the sky: “Layers” → Real world → 📷 Back cam (or 🤳 Front cam)." },
      act: [A("🧭 Bật AR", "🧭 AR", "click:btn-toggle-compass"), A("📷 Camera", "📷 Camera", "click:tl-cam-back")] },
    { id: "arfix", k: ["la ban bi lech", "bi lech", "ban do lech", "lech", "sai huong", "khong dung huong", "la ban sai", "calibrate", "can chinh", "drift"],
      a: { vi: "Bản đồ lệch so với trời thật? Khi Mặt Trời hoặc Mặt Trăng đang ở trên trời, dùng “Căn AR Mặt Trời / Trăng”; tránh để gần nam châm, vỏ sắt, loa.",
           en: "Map off from the real sky? While the Sun or Moon is up use “Align Sun / Moon”; keep away from magnets, metal cases and speakers." },
      act: [A("🎯 Căn AR", "🎯 Align AR", "click:btn-ar-calibrate")] },
    { id: "night", k: ["den do", "den do o dau", "nut den do", "che do dem", "choi mat", "loa mat", "anh sang do", "night vision", "red light", "night mode", "dark adaptation"],
      a: { vi: "Nút “Đèn Đỏ Đêm” trong Lớp chuyển cả màn hình sang đỏ để mắt giữ được độ quen tối khi ngắm sao ngoài trời. App nhớ lựa chọn trên máy này.",
           en: "“Night Vision” in Layers turns the whole screen red so your eyes stay dark-adapted outdoors. The app remembers it on this device." },
      act: [A("🔴 Đèn Đỏ Đêm", "🔴 Night vision", "click:btn-toggle-nightvis")] },
    { id: "fullscreen", k: ["toan man hinh", "an nut", "gon man hinh", "fullscreen", "hide buttons", "an giao dien"],
      a: { vi: "Nút 👁 góc phải ẩn các thanh công cụ, chỉ còn bầu trời, không hiện chữ; muốn xem tên thì chạm 🏷 ở góc đó (chạm lần nữa để ẩn). Vệ tinh và các lớp đang bật vẫn giữ nguyên, chạm vào sao vẫn mở được thẻ. Bấm 👁 lần nữa để hiện lại. Nút ⤢ bên cạnh bật toàn màn hình.",
           en: "👁 at the top right hides the toolbars and leaves only the sky, with no names written on it; tap 🏷 next to it if you want names (again to hide them). Moons and every layer you turned on stay, and tapping a star still opens its card. Tap 👁 again to bring them back. ⤢ next to it goes fullscreen." },
      act: [A("👁 Ẩn thanh công cụ", "👁 Hide the toolbars", "click:btn-immersive"), A("⤢ Toàn màn hình", "⤢ Fullscreen", "click:btn-toggle-fullscreen")] },
    { id: "voice", k: ["giong noi", "ra lenh", "ra lenh bang giong noi", "dieu khien bang giong noi", "noi voi app", "micro", "bam mic", "voice", "voice command", "voice control", "microphone", "speak to the app"],
      a: { vi: "Bấm nút micro màu hồng (cạnh ô tìm kiếm; trên điện thoại: quả cầu ánh sáng ở giữa thanh dưới) rồi nói một câu ngắn, tiếng Việt hoặc tiếng Anh: “Bay tới sao Hoả”, “Chạy tới tương lai”, “Phóng to”, “Dừng lại”. App chỉ nghe khi bạn bấm, không ghi âm; dịch vụ giọng nói của trình duyệt có thể gửi âm thanh lên máy chủ của hãng. Trình duyệt không hỗ trợ thì app sẽ báo và mở ô tìm kiếm.",
           en: "Tap the rose microphone (next to the search box; on a phone, the orb of light in the middle of the bottom bar) and say a short sentence in Vietnamese or English: “Fly to Mars”, “Play forward”, “Zoom in”, “Stop”. The app listens only after a tap and records nothing; your browser's speech service may send the audio to its maker. If the browser has no speech recognition, the app says so and opens Search." },
      act: [A("🎤 Thử nói", "🎤 Try it", "click:voice-mic-search")] },
    { id: "spin", k: ["quay nhanh", "quay cham", "quay nhanh hon", "quay cham lai", "dung quay", "dung yen", "hanh tinh quay", "toc do quay", "spin", "spin faster", "stop spinning", "rotation speed"],
      a: { vi: "Khi xem một hành tinh 3D (Du hành, Bề Mặt, Bản đồ vũ trụ), góc dưới bên trái có nút − và + để quay chậm hay nhanh hơn, và nút dừng để đứng yên. Dòng chữ phía trên ghi tốc độ quay thật; chạm “minh hoạ • về tốc độ thật” để trở lại tốc độ thật.",
           en: "When a planet is shown in 3D (Travel, Surface, Universe map), the bottom left has − and + to spin it slower or faster and a stop button to hold it still. The line above gives the real rotation; tap “illustrative • back to real speed” to return to it." } },
    { id: "location", k: ["vi tri", "doi dia diem", "thanh pho", "gps", "toi o dau", "location", "change place", "noi khac"],
      a: { vi: "Bầu trời tính theo nơi bạn đứng. Đổi vị trí bằng nút 📍 (GPS hoặc chọn thành phố).", en: "The sky is computed for where you stand. Change it with 📍 (GPS or pick a city)." },
      act: [A("📍 Đổi vị trí", "📍 Change place", "click:btn-sky-location")] },
    { id: "tonight", k: ["toi nay", "dem nay", "xem gi", "ngam sao", "hanh tinh nao", "mat troi moc", "mat troi lan", "hoang hon", "binh minh", "luc nao toi", "pha mat trang", "pha trang", "trang khuyet", "trang non", "sunrise", "sunset", "moon phase", "tonight", "what to see", "co the thay"],
      a: { vi: "“🌙 Đêm nay” cho biết trời tối lúc nào, Mặt Trăng, các hành tinh thấy được ở chỗ bạn, và sự kiện 90 ngày tới.",
           en: "“🌙 Tonight” shows when it gets dark, the Moon, the planets you can see from where you are, and 90 days of sky events." },
      act: [A("🌙 Đêm nay", "🌙 Tonight", "click:btn-chip-tonight")] },
    { id: "events", k: ["nhat thuc", "nguyet thuc", "trang tron", "trang mau", "su kien", "lich thien van", "eclipse", "full moon", "sap toi", "xung doi"],
      a: { vi: "Nhật thực, nguyệt thực (có thấy được ở chỗ bạn không), trăng tròn/non, đỉnh mưa sao băng, Sao Hỏa xung đối… có trong “🌙 Đêm nay” (90 ngày) và tab 🔔 Thông Báo (7 ngày tới).",
           en: "Eclipses (and whether you can see them), full/new moons, meteor peaks, oppositions… are in “🌙 Tonight” (90 days) and the 🔔 tab (next 7 days)." },
      act: [A("🌙 Đêm nay", "🌙 Tonight", "click:btn-chip-tonight"), A("🔔 Thông Báo", "🔔 Notifications", "tab:news")] },
    { id: "meteor", k: ["sao bang", "mua sao bang", "thien thach", "meteor", "perseid", "geminid"],
      a: { vi: "Mục sao băng: các trận mưa sao băng sắp tới, điểm xuất phát (radiant) trên trời và độ sáng của Trăng hôm đó.",
           en: "Meteors: upcoming showers, where they radiate from, and how bright the Moon will be." },
      act: [A("☄️ Sao băng", "☄️ Meteors", "click:btn-chip-meteors")] },
    { id: "missions", k: ["tham hiem", "nhiem vu", "5 tham hiem", "missions", "bai hoc"],
      a: { vi: "“⚛ 5 Thám Hiểm” là năm chuyến đi có hướng dẫn qua những điểm hay nhất của app.", en: "“⚛ 5 Missions” are five guided trips through the best of the app." },
      act: [A("⚛ 5 Thám Hiểm", "⚛ 5 Missions", "click:btn-chip-missions")] },
    { id: "stories", k: ["chuyen vu tru", "ke chuyen", "cau chuyen", "stories", "doc truyen"],
      a: { vi: "“📖 Chuyện vũ trụ” (trong “✨ Thêm”) kể những câu chuyện ngắn có giọng đọc, kèm cảnh bay tới nơi xảy ra.", en: "“📖 Cosmic stories” (under “✨ More”) are short narrated stories that fly you to where they happen." },
      act: [A("📖 Chuyện vũ trụ", "📖 Stories", "click:btn-chip-stories")] },
    { id: "life", k: ["su song", "hanh tinh co su song", "vung sinh song", "habitable", "life on", "nguoi ngoai hanh tinh", "alien"],
      a: { vi: "“🌍 Sự sống” (trong “✨ Thêm”) cho xem các hành tinh nằm trong vùng có thể có nước lỏng quanh sao của chúng.", en: "“🌍 Life” (under “✨ More”) shows planets in the zone where liquid water could exist around their star." },
      act: [A("🌍 Sự sống", "🌍 Life", "click:btn-chip-habitable")] },
    { id: "starlife", k: ["vong doi", "sao chet", "sao no", "sieu tan tinh", "ngoi sao hinh thanh", "ngoi sao ket thuc", "sao song bao lau", "lifecycle", "supernova", "betelgeuse", "huy diet"],
      a: { vi: "⏳ Vòng đời ngôi sao: từ lúc hình thành tới kết cục (sao lùn trắng, sao neutron, hố đen), thời gian từng giai đoạn tính theo công thức thiên văn. Mở hồ sơ một ngôi sao rồi bấm ⏳, hoặc bấm “💥 Xem một ngôi sao chết” trên thẻ chào. Betelgeuse là câu chuyện mẫu miễn phí, xem trọn tới kết cục; cảnh kết của các sao khác thuộc Pro.",
           en: "⏳ Star life: from birth to the end (white dwarf, neutron star, black hole), stage durations from published formulas. Open a star's profile and tap ⏳, or tap “💥 See a star die” on the welcome card. Betelgeuse is a free sample story you can watch to its end; the ending scenes of other stars are Pro." },
      act: [A("💥 Betelgeuse", "💥 Betelgeuse", "life:Betelgeuse"), A("☀️ Mặt Trời", "☀️ The Sun", "life:Sun")] },
    { id: "satellite", k: ["iss", "tram vu tru", "ve tinh nhan tao", "starlink", "space station"],
      a: { vi: "Vệ tinh (kể cả trạm ISS) hiện trên bầu trời khi bật lớp vệ tinh; vị trí lấy từ dữ liệu quỹ đạo công khai, cần mạng.",
           en: "Satellites (including the ISS) appear when the satellite layer is on; positions come from public orbit data and need a connection." },
      act: [A("🛰 Vệ tinh", "🛰 Satellites", "click:btn-toggle-satellites")] },
    { id: "share", k: ["chup anh", "luu anh", "chia se", "story", "screenshot", "share", "anh 9 16"],
      a: { vi: "“⬇ Chụp Story 9:16” tạo ảnh bầu trời để chia sẻ. Chia sẻ góc nhìn miễn phí; ảnh 4K không logo và video 1080p thuộc Pro.",
           en: "“⬇ Export 9:16 Story” makes a sky image to share. Sharing a view is free; clean 4K images and 1080p video are Pro." },
      act: [A("⬇ Chụp Story", "⬇ Story image", "click:btn-story-sky")] },
    { id: "link", k: ["gui link", "sao chep link", "chep link", "link chia se", "duong link", "copy link", "share link", "send a link"],
      a: { vi: "Bấm 📸 rồi “🔗 Sao chép link”: người nhận mở ra đúng thiên thể, thời điểm và chế độ xem của bạn. Link không chứa vị trí, hồ sơ hay ngày sinh.",
           en: "Tap 📸, then “🔗 Copy link”: whoever opens it sees the same object, time and view as you. The link carries no location, profile or birth data." } },

    // ---------- time ----------
    { id: "time", k: ["thoi gian", "tua", "qua khu", "tuong lai", "ngay khac", "gio khac", "co may thoi gian", "nam truoc", "bau troi nam", "bau troi luc", "bau troi ngay", "ngay xua", "luc toi sinh ra", "time machine", "change time", "past", "future"],
      a: { vi: "Nút “Giờ” mở Cỗ máy thời gian: “Ngày & Giờ” cho những ngày gần, “Thiên niên kỷ” để thấy sao dịch chuyển qua hàng nghìn năm, “Kỷ nguyên” để đi xa hơn. Ở hai mục sau có nút chạy một mạch: từ đầu, về quá khứ hoặc tới tương lai; bấm lại để tạm dừng. Bấm “LIVE” để về hiện tại. Trong Bản đồ vũ trụ còn có ▶ Chuyển động.",
           en: "“Time” opens the Time machine: “Date & Time” for nearby days, “Millennia” to watch stars drift over thousands of years, “Epoch” for further. The last two can play by themselves: from the start, to the past or to the future; press again to pause. “LIVE” returns to now. The Universe map also has ▶ Motion." },
      act: [A("⏱ Cỗ máy thời gian", "⏱ Time machine", "click:btn-toggle-timemachine"), A("▶ Chuyển động", "▶ Motion", "sysTime")] },
    { id: "motion", k: ["chuyen dong", "vu tru chay", "toc do", "1 ngay s", "tang toc", "lui", "dung lai", "tam dung", "motion", "speed up", "pause", "chay nguoc"],
      a: { vi: "Trong Bản đồ vũ trụ, nút “▶ Chuyển động” mở bảng thời gian: LIVE, ⇄ Lùi, ⏸, 1 ngày/s, 1 tháng/s, 1 năm/s. Muốn tốc độ khác thì bấm “✏️ Tự nhập”.",
           en: "In the Universe map, “▶ Motion” opens the time panel: LIVE, ⇄ Reverse, ⏸, 1 day/s, 1 month/s, 1 year/s. For any other speed tap “✏️ Custom”." },
      act: [A("▶ Chuyển động", "▶ Motion", "sysTime"), A("✏️ Tự nhập", "✏️ Custom", "sysCustom")] },
    { id: "custom", k: ["tu nhap", "nhap ngay", "nhap thong so", "nhay", "100 nam", "the ky", "ngay sinh cua toi", "type a date", "jump", "custom speed"],
      a: { vi: "“✏️ Tự nhập” trong ▶ Chuyển động: gõ ngày giờ bất kỳ, nhảy N giờ/ngày/tháng/năm/thế kỷ về trước ◀ hoặc tới ▶, hoặc chạy với tốc độ tùy ý (số âm là chạy lùi). Lịch hợp lệ 1600–2400.",
           en: "“✏️ Custom” in ▶ Motion: type any date, jump N hours/days/months/years/centuries back ◀ or forward ▶, or run at your own speed (negative runs backwards). Valid 1600–2400." },
      act: [A("✏️ Tự nhập", "✏️ Custom", "sysCustom")] },
    { id: "range", k: ["1600", "2400", "gioi han lich", "xa hon 2400", "nam 3000", "nam 1000", "limit"],
      a: { vi: "Bản đồ Hệ Mặt Trời dùng lịch thiên văn chính xác cho 1600–2400. Muốn xem sao dịch chuyển qua hàng nghìn năm, dùng “Thiên niên kỷ” / “Kỷ nguyên” trong Cỗ máy thời gian.",
           en: "The Solar System map uses an accurate ephemeris for 1600–2400. To watch stars drift over millennia, use “Millennia” / “Epoch” in the Time machine." },
      act: [A("⏱ Cỗ máy thời gian", "⏱ Time machine", "click:btn-toggle-timemachine")] },

    // ---------- universe map, surface, cockpit ----------
    { id: "system", k: ["ban do vu tru", "he mat troi", "ngan ha", "dai ngan ha", "laniakea", "nhom dia phuong", "toan vu tru", "universe map", "solar system", "milky way", "orrery"],
      a: { vi: "Bản đồ vũ trụ đi từ Trái Đất – Mặt Trăng, Hệ Mặt Trời, láng giềng, Ngân Hà, Nhóm Địa phương, Laniakea tới toàn vũ trụ. Kéo để xoay, chụm để phóng to, chạm vào thiên thể để mở thẻ. Khoảng cách được thu gọn cho vừa màn hình.",
           en: "The Universe map goes from Earth–Moon, the Solar System, the neighbourhood, the Milky Way, the Local Group and Laniakea to the whole universe. Drag, pinch, tap a body for its card. Distances are compressed to fit." },
      act: [A("🗺 Mở Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "axes", k: ["truc", "tue sai", "nghieng truc", "truc trai dat", "truc quay", "axis", "precession", "tilt"],
      a: { vi: "Nút “⟂ Trục” trong Bản đồ vũ trụ vẽ trục quay (nửa bắc màu xanh), trục tuế sai (nét đứt vàng) và nón tuế sai; thẻ thiên thể ghi độ nghiêng trục và chu kỳ tuế sai (Trái Đất ~25.772 năm).",
           en: "“⟂ Axes” in the Universe map draws the spin axis (north half cyan), the precession axis (dashed gold) and its cone; the body's card gives the tilt and precession period (Earth ~25,772 yr)." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "holdup", k: ["gio dien thoai", "huong dien thoai", "chi len troi", "xoay theo dien thoai", "la ban ar", "cam bien", "hold phone", "point phone", "ar compass"],
      a: { vi: "Trên điện thoại, bấm “📱 Giơ điện thoại lên trời” ở thẻ chào (hoặc nút 🧭 La bàn AR): bầu trời trong app xoay theo hướng bạn cầm máy, nên chĩa vào đâu thấy sao ở đó.",
           en: "On a phone, tap “📱 Hold your phone up to the sky” on the welcome card (or the 🧭 AR compass): the sky follows the way you hold the phone, so point it and see what is there." } },
    { id: "ltp", k: ["sao bac cuc doi", "sao bac cuc thay doi", "nghin nam sau", "ngan nam sau", "thien nien ky", "truc qua cac", "truc thay doi", "thuban", "vega bac cuc", "pole star change", "pole star in", "millennia", "thousands of years"],
      a: { vi: "Chọn Trái Đất trong Bản đồ vũ trụ, mở thẻ, bấm “⏳ Trục qua các thiên niên kỷ” rồi kéo thanh năm (−26.000 đến +26.000): trục tự quay xoay quanh trục tuế sai, độ nghiêng đổi (khoảng 22,2°–24,2°) và app ghi sao Bắc Cực của năm đó — Thuban thời Kim Tự Tháp, Polaris bây giờ, Errai năm 4.000, Alderamin năm 7.500, Vega khoảng năm 13.600. Chỉ trục đổi; hành tinh vẫn ở ngày đang xem. Mô hình Vondrák 2011.",
           en: "Select Earth in the Universe map, open its card, tap “⏳ Axes across the millennia” and drag the year (−26,000 to +26,000): the spin axis turns around the precession axis, the tilt changes (about 22.2°–24.2°) and the app names that year's pole star — Thuban at the pyramids, Polaris now, Errai in 4000, Alderamin in 7500, Vega around 13,600. Only the axes move; the planets stay at the date shown. Vondrák 2011 model." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "deep", k: ["hinh thanh", "luc hinh thanh", "ket thuc", "luc ket thuc", "hinh thanh luc nao", "ket thuc luc nao", "ket thuc cua", "trai dat hinh thanh", "hanh tinh hinh thanh", "he mat troi hinh thanh", "bi nuot", "trai dat bi nuot", "mat troi chet", "mat troi tat", "mat troi se", "mat troi phinh", "khong lo do", "sao lun trang mat troi", "tua den luc", "ty nam nua", "ty nam truoc", "thoi gian sau", "planet formed", "when did earth form", "sun dies", "death of the sun", "swallowed", "deep time", "ngan ha hinh thanh", "ngan ha ket thuc", "thien ha hinh thanh", "thien ha ket thuc", "sao chet khi nao", "sirius ket thuc", "ngan ha quay", "vu tru gian no", "galaxy formed", "milky way end"],
      a: { vi: "Trong Bản đồ vũ trụ (Hệ Mặt Trời), chạm chọn một hành tinh hoặc Mặt Trời rồi bấm “⏪ Lúc hình thành” hay “⏩ Lúc kết thúc” trên thẻ: cảnh 3D tua tới lúc đó. Thanh “⏳” hiện ra để kéo tiếp tuổi Mặt Trời từ 0 đến 20 tỷ năm (hoặc bấm “⏳ Hình thành → kết thúc” ở bảng thời gian). Bạn sẽ thấy đĩa bụi khí và các hành tinh lớn dần, Mặt Trời phình thành sao khổng lồ đỏ (~1,2 AU) nuốt Sao Thủy, Sao Kim và rất có thể Trái Đất, quỹ đạo các hành tinh còn lại nở ra khi Mặt Trời mất khối lượng, rồi tinh vân hành tinh và sao lùn trắng. Theo Schröder & Smith 2008; mốc hình thành có nguồn riêng. Vị trí trên quỹ đạo vẫn theo ngày đang xem. Ở các cấp khác (Ngân Hà, Nhóm Địa Phương, vũ trụ) chạm một thiên hà hay ngôi sao, hoặc bấm “⏳” để tua cả cấp: Ngân Hà quay quanh tâm (minh họa), vũ trụ co lại khi về quá khứ. Sao chưa đo được tuổi thì không có mốc sinh; kết cục chưa biết thì là “⏩ Tương lai”. Quá khứ và hôm nay luôn miễn phí; tương lai xa (sau 1 triệu năm nữa) thuộc gói Pro, có xem thử.",
           en: "In the Universe map (Solar System), select a planet or the Sun and tap “⏪ When it formed” or “⏩ Its end” on its card: the 3D view travels there. The “⏳” bar then lets you drag the Sun's age from 0 to 20 billion years (or tap “⏳ Birth → end” in the time panel). You see the dusty disc and the planets growing, the Sun swelling into a red giant (~1.2 AU) that swallows Mercury, Venus and very likely Earth, the other orbits widening as the Sun loses mass, then the planetary nebula and the white dwarf. After Schröder & Smith 2008; formation times have their own sources. Places on the orbits stay at the date shown. At the other levels (Milky Way, Local Group, universe) pick a galaxy or a star, or tap “⏳” for the level itself: the Milky Way turns around its centre (illustration), the universe shrinks into the past. A star without a measured age gets no birth date; an unknown end shows as “⏩ The future”. The past and today are always free; the far future (beyond 1 million years from now) is Pro, with a preview." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "snap", k: ["chup", "chup anh", "chup man hinh", "chia se", "gui ban be", "luu anh", "khoanh khac", "screenshot", "share", "photo", "save picture"],
      a: { vi: "Bấm 📸 ở cột nút bên phải bầu trời (hoặc 📸 trên thanh sự kiện khi đang xem mưa sao băng, trăng tròn…). Ảnh chỉ có bầu trời, không dính tiêu đề hay nút của app, kèm một dòng ở dưới: sự kiện, ngày giờ và địa điểm. Địa điểm chỉ được ghi sẵn khi bạn chọn thành phố từ danh sách; vị trí GPS hay địa chỉ thì mặc định tắt, bạn tự bật. Rồi bấm “Chia sẻ” để gửi qua Zalo, Messenger… hoặc “Lưu ảnh”.",
           en: "Tap 📸 on the right-hand rail of the sky (or 📸 in the event bar while you watch a meteor shower, a full moon…). The photo is the sky only, with none of the app's header or buttons, and a line underneath: the event, the date and time, and the place. The place is on by default only for a city picked from the list; a GPS fix or an address starts off and you turn it on. Then “Share” sends it through your phone's share sheet, or “Save” keeps it." },
      act: [A("📸 Chụp ngay", "📸 Take one", "click:btn-snap")] },
    { id: "starnav", k: ["di theo sao", "dan duong bang sao", "dinh huong bang sao", "dinh huong", "lac duong", "lac trong rung", "di rung", "trekking", "khoa huong", "giu huong", "navigate by the stars", "star navigation", "star guide", "keep a heading", "lost in the woods"],
      a: { vi: "Cách nhanh nhất: chạm vào ngôi sao hay hành tinh bạn muốn đi tới, rồi bấm “🧭 Đi theo hướng này” trên thẻ của nó. Hoặc mở “Lớp” → Thực tế → 🧭 Đi theo sao (hay “✨ Thêm” → “🧭 Đi theo sao”), quay về hướng muốn đi (bật 🧭 La bàn AR để app theo hướng điện thoại) rồi bấm 🔒 để khóa hướng. App chọn một ngôi sao sáng gần hướng đó, dễ nhắm (không quá thấp, không quá cao), khoanh nó trên vòm trời và nói đi lệch trái hay phải sao bao nhiêu độ (một nắm tay duỗi thẳng ≈ 10°). Trên điện thoại, la bàn tự bật và thanh trên cùng báo bạn đang “✓ Đúng hướng” hay “↰ Lệch phải 12° — quay trái”; máy rung một lần khi bạn lệch quá 15°. Sao trôi khoảng 15° mỗi giờ, nên app báo bao lâu nữa đổi sao và tự đổi khi sao lệch quá 30°, xuống quá thấp hay lên quá cao. Ban ngày app nói trời còn sáng. Đây chỉ là công cụ hỗ trợ: luôn mang bản đồ/GPS, báo người thân lộ trình; mây có thể che sao.",
           en: "Quickest: tap the star or planet you want to walk toward, then “🧭 Walk toward it” on its card. Or open “Layers” → Real world → 🧭 Star guide (or “✨ More” → “🧭 Star guide”), face the way you want to go (turn on the 🧭 AR compass so the app follows the phone), then tap 🔒 to lock the heading. The app picks a bright star near it that is easy to aim at (not too low, not too high), rings it on the dome and tells you how many degrees to keep it to your left or right (a fist at arm's length ≈ 10°). On a phone the compass comes on and the top line says whether you are “✓ On course” or “↰ 12° right of course — turn left”; it buzzes once when you are more than 15° off. Stars drift about 15° an hour, so it says when the next star takes over and switches once the star is more than 30° off, too low or too high. In daylight it says the stars are not out yet. It is an aid only: always carry a map/GPS and tell someone your route; clouds can hide the stars." },
      act: [A("🧭 Đi theo sao", "🧭 Star guide", "click:btn-chip-starnav")] },
    { id: "camar", k: ["camera ar", "camera live", "canh that", "canh vat that", "bat camera", "live camera", "augmented reality", "sao tren camera", "cam truoc", "camera truoc", "selfie", "front camera", "cam sau"],
      a: { vi: "Bấm “📷 Camera” ngay trên Bầu Trời (hoặc “Lớp” → Thực tế → 📷 Cam sau): camera sau mở toàn màn hình dưới Vòm Trời, sao và tên sao nằm đè lên cảnh thật, xoay theo hướng điện thoại. La bàn điện thoại hay lệch 5–15°, nên kéo bầu trời để khớp một ngôi sao (hay Mặt Trăng) với chỗ thật của nó, chụm hai ngón để chỉnh cỡ cho đúng ống kính; 🎯 về lại mặc định. 🤳 Cam trước (hoặc nút 🔄) cho thấy bầu trời phía sau điện thoại, sau lưng bạn khi chụp selfie; mỗi camera nhớ phần căn chỉnh riêng. 📸 chụp cả cảnh lẫn sao. Bấm ✕ để tắt và trở lại app. Camera cũng tự tắt khi bạn rời Vòm Trời, sang tab khác hay thoát app; hình không rời máy trừ khi bạn chia sẻ ảnh.",
           en: "Tap “📷 Camera” right on the Sky (or “Layers” → Real world → 📷 Back cam): the back camera opens full screen under the dome, with the stars and their names over the real view, turning with the phone. Phone compasses are often 5–15° off, so drag the sky until a star (or the Moon) sits on the real one and pinch to fit your lens; 🎯 resets. 🤳 Front cam (or 🔄) shows the sky behind the phone, behind you in a selfie; each camera keeps its own alignment. 📸 takes the view and the stars together. Tap ✕ to stop it and get the app back. The camera also stops when you leave the dome, switch tabs or leave the app; the picture never leaves the phone unless you share a photo." },
      act: [A("📷 Camera AR", "📷 Camera AR", "click:btn-chip-ar")] },
    { id: "embody", k: ["nhap vai", "hoa than", "hoa than thanh", "bien thanh", "lam hanh tinh", "la hanh tinh", "thanh kinh thien van", "thanh voyager", "thanh tia sang", "thanh tia nang", "nhin tu sao hoa", "dung tren sao hoa", "become a planet", "be a planet", "become jwst", "be voyager", "be a photon", "ray of light", "embody"],
      a: { vi: "Bấm chip “🎭 Nhập vai” trên Bầu Trời (hoặc nút “🎭 Nhập vai” trên thẻ của một hành tinh trong Bản đồ vũ trụ) rồi chọn: một hành tinh, kính JWST, kính Hubble, tàu Voyager 1 hay một tia nắng. Cảnh 3D đặt bạn ở đúng chỗ của nó và nhìn thứ nó nhìn; vuốt để quay đầu nhìn quanh, chụm (hoặc lăn chuột) để lùi ra sau và thấy chính mình; thẻ cho số liệu thật: một ngày và một năm của bạn dài bao lâu, người 60 kg nặng bao nhiêu ở đó, Mặt Trời to bằng mấy lần, ánh nắng và tin nhắn về Trái Đất mất bao lâu. Là tia nắng, bạn bay 8 phút 19 giây tới Trái Đất mà đồng hồ của bạn vẫn đứng ở 0 (thuyết tương đối hẹp). Bản đồ dùng thang log nên khoảng cách trông gần hơn thật; vị trí Voyager là ước tính. Hành tinh luôn miễn phí; JWST, Hubble, Voyager 1 và tia nắng thuộc gói Pro, có xem thử 8 giây.",
           en: "Tap the “🎭 Role-play” chip on the Sky (or “🎭 Play it” on a planet's card in the Universe map) and pick a planet, the Webb or Hubble telescope, Voyager 1 or a ray of sunlight. The 3D view puts you where it is, looking where it looks (drag to look around, pinch or scroll to step back and see yourself), with real numbers: how long your day and year are, what a 60 kg person weighs there, how big the Sun looks, how long sunlight and a message to Earth take. As a ray of light you fly 8 min 19 s to Earth while your own clock stays at 0 (special relativity). The map uses a log scale, so distances look shorter than they are; Voyager's position is approximate. Planets are always free; JWST, Hubble, Voyager 1 and the ray of light are Pro, with an 8-second preview." },
      act: [A("🎭 Nhập vai", "🎭 Role-play", "click:btn-chip-embody")] },
    { id: "bigbang", k: ["big bang", "vu no lon", "lich su vu tru", "vu tru bat dau", "vu tru hinh thanh", "vu tru ra doi", "vu tru ket thuc", "het vu tru", "andromeda va cham", "history of the universe", "beginning of the universe", "end of the universe", "origin of the universe"],
      a: { vi: "Bấm “💥 Big Bang” ở thanh dưới của Bản đồ vũ trụ: tua lịch sử vũ trụ từ 10⁻⁴³ giây sau Big Bang tới hôm nay và tương lai xa (10¹⁴ năm). Mỗi mốc có thời gian, độ dịch đỏ z, nhiệt độ, vũ trụ nhỏ hơn hôm nay bao nhiêu lần và nguồn: lạm phát (giả thuyết), tổng hợp hạt nhân, bức xạ nền, sao và thiên hà đầu tiên, Mặt Trời và Trái Đất ra đời; rồi Mặt Trời thành sao khổng lồ đỏ nuốt Sao Thủy, Sao Kim (có thể cả Trái Đất), thành sao lùn trắng, và những ngôi sao cuối cùng tắt. Thời gian tính theo mô hình ΛCDM của Planck 2018; hình ảnh là minh họa. Quá khứ và hôm nay luôn miễn phí; tương lai xa (sau 1 triệu năm nữa) thuộc gói Pro, có xem thử.",
           en: "Tap “💥 Big Bang” on the Universe map's bottom bar: play the history of the universe from 10⁻⁴³ s after the Big Bang to today and the far future (10¹⁴ years). Each epoch shows its time, redshift z, temperature, how much smaller the universe was, and a source: inflation (hypothesis), nucleosynthesis, the microwave background, the first stars and galaxies, the Sun and Earth forming; then the Sun becoming a red giant that swallows Mercury and Venus (maybe Earth), a white dwarf, and the last stars going out. Times from the Planck 2018 ΛCDM model; the pictures are illustrative. The past and today are always free; the far future (beyond 1 million years from now) is Pro, with a preview." },
      act: [A("💥 Big Bang → hôm nay", "💥 Big Bang → today", "click:cos-open")] },
    { id: "moons", k: ["ve tinh sao moc", "ve tinh sao tho", "ve tinh hanh tinh", "ve tinh cua hanh tinh", "mat trang sao moc", "ve tinh galile", "europa", "ganymede", "callisto", "titan", "enceladus", "triton", "phobos", "charon", "jupiter moons", "saturn moons", "moons of", "galilean"],
      a: { vi: "Chọn một hành tinh trong Bản đồ vũ trụ (Hệ Mặt Trời) rồi bấm “◎ Bám theo” (hoặc chạm đúp) để hiện các vệ tinh chính và quỹ đạo của chúng: Phobos, Deimos (Sao Hỏa); Io, Europa, Ganymede, Callisto (Sao Mộc, vị trí thật); Mimas…Titan, Iapetus (Sao Thổ); 5 vệ tinh lớn của Sao Thiên Vương; Triton (Sao Hải Vương); Charon (Diêm Vương). Ngoài 4 vệ tinh Galilê, khoảng cách và chu kỳ là thật nhưng vị trí trên quỹ đạo chỉ minh họa; khoảng cách trên màn hình được thu gọn.",
           en: "Pick a planet in the Universe map (Solar System) and tap “◎ Follow” (or double-tap it) to show its main moons and their orbits: Phobos, Deimos (Mars); Io, Europa, Ganymede, Callisto (Jupiter, true positions); Mimas…Titan, Iapetus (Saturn); Uranus's 5 large moons; Triton (Neptune); Charon (Pluto). Apart from the Galilean four, distances and periods are real but the place on the orbit is illustrative; on-screen spacing is compressed." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "orbits", k: ["quy dao", "an quy dao", "ti le", "ti le that", "diem vuong", "pluto", "orbits", "scale"],
      a: { vi: "Trong Bản đồ vũ trụ: “🪐 Quỹ đạo” bật/tắt đường quỹ đạo, “🏷 Nhãn” bật/tắt tên; bảng dưới có chọn tỉ lệ (thu gọn / thật) và Diêm Vương Tinh.",
           en: "In the Universe map: “🪐 Orbits” and “🏷 Labels” toggle lines and names; the bottom panel picks the scale (compressed / true) and Pluto." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "craft", k: ["tau vu tru", "voyager", "tau tham do", "spacecraft", "probe", "jwst", "james webb"],
      a: { vi: "Nút “🛰 Tàu” trong Bản đồ vũ trụ hiện các tàu thăm dò (Voyager, New Horizons, JWST…) ở vị trí của chúng.", en: "“🛰 Craft” in the Universe map shows probes (Voyager, New Horizons, JWST…) where they are." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "belt", k: ["tieu hanh tinh", "vanh dai", "vanh dai kuiper", "dam may oort", "asteroid", "kuiper", "oort"],
      a: { vi: "Bản đồ vũ trụ ở mức Hệ Mặt Trời vẽ vành đai tiểu hành tinh, vành đai Kuiper, nhật quyển và đám mây Oort, cùng hành tinh lùn Ceres, Eris, Sedna….", en: "The Universe map's Solar System level draws the asteroid belt, the Kuiper belt, the heliosphere and the Oort cloud, plus Ceres, Eris, Sedna…." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "tno", k: ["hanh tinh lun", "eris", "sedna", "makemake", "tess", "tno", "dwarf planet"],
      a: { vi: "Ở mức Hệ Mặt Trời có các hành tinh lùn xa (Eris, Sedna, Makemake…) và TESS TNO-2 với quỹ đạo và thẻ thông tin.", en: "The Solar System level shows distant dwarf planets (Eris, Sedna, Makemake…) and TESS TNO-2 with orbits and cards." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys")] },
    { id: "surface", k: ["be mat", "qua cau hanh tinh", "be mat sao hoa", "nhin hanh tinh", "pha that", "surface", "globe", "olympus", "everest", "nui"],
      a: { vi: "Chế độ “Bề Mặt” cho ngắm hành tinh hay mặt trăng dạng quả cầu 3D: “Đổi hành tinh”, “Hồ sơ”, “Pha thật” (chiếu sáng đúng hướng Mặt Trời), “Thời gian thực”, và bay tới địa danh như Olympus Mons, Everest.",
           en: "“Surface” shows a planet or moon as a 3D globe: “Worlds”, “Info”, “Real Lit” (true sunlight), “Real-time”, and fly to landmarks like Olympus Mons or Everest." },
      act: [A("🪐 Bề Mặt", "🪐 Surface", "click:btn-mode-orbit")] },
    { id: "cockpit", k: ["du hanh", "bay toi", "bay den", "bay len", "lai tau", "lo trinh", "nhieu chang", "buong lai", "cockpit", "fly to", "spaceship", "route"],
      a: { vi: "“Du hành” cho bạn bay từ Trái Đất tới hành tinh, ngôi sao hay thiên hà: bấm “Lộ trình”, chọn điểm đến (một điểm hoặc nhiều chặng) rồi “Du hành”. Trong Bản đồ vũ trụ, mọi thẻ có nút 🚀 Du hành bay ngay.",
           en: "“Cockpit” flies you from Earth to a planet, star or galaxy: tap “Route”, pick a destination (one stop or several) and go. In the Universe map every card has 🚀 to fly there at once." },
      act: [A("🚀 Du hành", "🚀 Cockpit", "click:btn-mode-cockpit")] },
    { id: "gyro", k: ["xoay dt", "xoay dien thoai", "gyro", "nhin quanh buong lai"],
      a: { vi: "Trong Du hành, nút “Xoay ĐT” cho nhìn quanh buồng lái bằng cách xoay điện thoại.", en: "In the Cockpit, “Phone Gyro” lets you look around by turning your phone." } },
    { id: "lightspeed", k: ["toc do anh sang", "nhanh hon anh sang", "bao lau thi toi", "mat bao lau", "light speed", "how long to"],
      a: { vi: "Khi Du hành, app tính thời gian chuyến đi theo cả đồng hồ Trái Đất và đồng hồ trên tàu (thuyết tương đối). Gói miễn phí bay tới 0,85c, Pro tới 0,9999c. Không gì nhanh hơn ánh sáng.",
           en: "When flying, the app gives the trip time on Earth's clock and on the ship's clock (relativity). Free flies to 0.85c, Pro to 0.9999c. Nothing beats light." },
      act: [A("⚛ Thẻ Tương Đối", "⚛ Relativity", "lab:relativity")] },

    // ---------- physics lab ----------
    { id: "lab", k: ["phong vat ly", "vat ly", "thi nghiem", "mo phong vat ly", "physics lab", "experiment"],
      a: { vi: "Phòng Vật lý (nút ⚛ Vật lý) có 4 thẻ: Đa Phổ, Tương Đối, Hố Đen, Âm / Xuất. Chọn mức “Cơ bản / Nâng cao / Chuyên sâu”, đoán trước rồi “Chạy mô hình” để so.",
           en: "The Physics Lab (⚛ button) has 4 tabs: Spectrum, Relativity, Black hole, Sound / Export. Pick “Basic / Advanced / Deep-dive”, guess first, then “Run model” to compare." },
      act: [A("⚛ Mở Phòng Vật lý", "⚛ Physics Lab", "lab:spectrum")] },
    { id: "blackhole", k: ["ho den", "lo den", "sgr a", "chan troi su kien", "hawking", "black hole", "schwarzschild"],
      a: { vi: "Thẻ Hố Đen tính chân trời sự kiện, vành photon và nhiệt độ bức xạ Hawking từ khối lượng (mặc định Sgr A*, 4,3 triệu Mặt Trời). Khối lượng tùy ý và hố đen nguyên thủy thuộc Pro.",
           en: "The Black hole tab computes the event horizon, photon ring and Hawking temperature from the mass (default Sgr A*, 4.3 million Suns). Any mass and primordial black holes are Pro." },
      act: [A("🕳 Thẻ Hố Đen", "🕳 Black hole", "lab:bh")] },
    { id: "relativity", k: ["tuong doi", "gian no thoi gian", "gamma", "einstein", "dong ho cham", "relativity", "time dilation"],
      a: { vi: "Thẻ Tương Đối: gõ vận tốc (phần của c, ví dụ 0,6) để thấy đồng hồ trên tàu chậm đi bao nhiêu (gamma 1,25 ở 0,6c) và so thời gian trên Trái Đất với trên tàu.",
           en: "Relativity: type a speed (fraction of c, e.g. 0.6) to see how much slower the ship's clock runs (gamma 1.25 at 0.6c), Earth time vs ship time." },
      act: [A("⚛ Thẻ Tương Đối", "⚛ Relativity", "lab:relativity")] },
    { id: "spectrum", k: ["da pho", "buoc song", "tia x", "gamma ray", "song vo tuyen", "hong ngoai", "cmb", "spectrum", "x ray", "radio"],
      a: { vi: "Thẻ Đa Phổ đổi dải sóng từ vô tuyến tới tia gamma để thấy bầu trời “nhìn” bằng mắt khác. Dải hiển thị và CMB miễn phí, các dải còn lại thuộc Pro.",
           en: "Spectrum switches the sky from radio to gamma rays. Visible and CMB are free, the other bands are Pro." },
      act: [A("🌈 Thẻ Đa Phổ", "🌈 Spectrum", "lab:spectrum")] },
    { id: "equations", k: ["cong thuc", "phuong trinh", "toan", "equation", "formula", "katex"],
      a: { vi: "Mỗi mô hình trong Phòng Vật lý có thẻ công thức 5 phần (ý nghĩa, ký hiệu, số liệu đang dùng…), hiển thị offline.", en: "Each Physics Lab model has a 5-part formula card (meaning, symbols, current numbers…), shown offline." },
      act: [A("⚛ Phòng Vật lý", "⚛ Physics Lab", "lab:spectrum")] },
    { id: "hypothesis", k: ["gia thuyet", "du doan", "ghim ket qua", "so sanh", "csv", "hypothesis", "predict"],
      a: { vi: "Mục Kiểm tra giả thuyết: đoán một giá trị, “Chạy mô hình” để xem lệch bao nhiêu, “Ghim kết quả” để so tối đa ba lần chạy, xuất CSV.", en: "Hypothesis check: guess a value, “Run model” to see how far off you were, “Pin result” to compare up to three runs, export CSV." },
      act: [A("⚛ Phòng Vật lý", "⚛ Physics Lab", "lab:spectrum")] },
    { id: "sounds", k: ["am thanh", "nghe vu tru", "sao xung", "song hap dan", "pulsar", "gravitational wave", "sound of space", "nhac"],
      a: { vi: "Thẻ Âm / Xuất phát âm thanh sao xung (Crab, MSP) và sóng hấp dẫn (GW Chirp). Đây là âm tổng hợp để minh hoạ, không phải bản thu thật.",
           en: "Sound / Export plays pulsars (Crab, MSP) and a gravitational-wave chirp. They are synthesized illustrations, not real recordings." },
      act: [A("🔊 Âm / Xuất", "🔊 Sound / Export", "lab:media")] },
    { id: "present", k: ["thuyet trinh", "trinh chieu", "day hoc", "lop hoc", "quay video", "quay man hinh", "video", "presentation", "teaching", "video 1080"],
      a: { vi: "Chế độ thuyết trình và quay video 1080p nằm trong thẻ Âm / Xuất, thuộc gói Pro; xuất ảnh 4K có sẵn.", en: "Presentation mode and 1080p video are in Sound / Export (Pro); 4K images are available." },
      act: [A("🔊 Âm / Xuất", "🔊 Sound / Export", "lab:media")] },
    { id: "ceiling", k: ["chieu tran", "may chieu", "tran nha", "hen gio tat", "ceiling", "projector", "planetarium"],
      a: { vi: "“Chiếu Trần” (trong Lớp trên bầu trời, hoặc tab Tôi) biến điện thoại thành máy chiếu bầu trời lên trần nhà, có hẹn giờ tắt. Thuộc gói Pro.", en: "“Ceiling” (in Layers on the sky, or the Me tab) turns the phone into a sky projector for the ceiling, with a sleep timer. Pro." },
      act: [A("🌌 Chiếu Trần", "🌌 Ceiling", "mode:ceiling")] },

    // ---------- culture ----------
    { id: "eastern", k: ["phuong dong", "che do bau troi", "che do tu vi", "khong thay tab", "mat tab tu vi", "tab tu vi dau", "khong thay tu vi", "khong thay via", "mat tab", "an tab", "eastern"],
      a: { vi: "Vía Hôm Nay, Lá Số và Hồ Sơ nằm trong tab “Tử Vi” ở thanh dưới cùng (góc nhìn văn hóa, giải trí); chạm vào là thấy ba mục ở trên đầu.",
           en: "Daily Vía, the chart and Profile live in the “Astrology” tab on the bottom bar (a cultural, for-fun view); tap it to see the three sections at the top." },
      act: [A("☯ Mở Tử Vi", "☯ Open Astrology", "tab:via")] },
    { id: "via", k: ["via", "diem via", "via hom nay", "tinh duyen", "su nghiep", "mau hop", "gio dep", "xuat hanh", "ngay tot", "ngay dep", "xem ngay", "hom nay the nao", "luck today"],
      a: { vi: "Vía Hôm Nay (góc nhìn văn hóa, tính trên máy): điểm vía, tình duyên, sự nghiệp, nên làm/tránh, màu hợp vía, giờ đẹp xuất hành và khung giờ 7 ngày tới. Cần nhập hồ sơ trước.",
           en: "Daily Vía (cultural, computed on your phone): score, love, career, do/avoid, lucky colour, good hours and the next 7 days. Fill in your profile first." },
      act: [A("✨ Vía Hôm Nay", "✨ Daily Vía", "tab:via")] },
    { id: "tuvi", k: ["tu vi", "la so", "cung menh", "12 cung", "luan giai", "chinh tinh", "tuong quan", "hop tuoi", "con giap", "tuoi gi", "menh gi", "ngu hanh", "horoscope chart"],
      a: { vi: "Lá Số Tử Vi: lưới 12 cung (“Lưới 4×4”) hoặc thẻ dễ đọc (“Thẻ 1 tay”), luận giải từng cung, và “Tương quan” để đặt lá số nhiều người cạnh nhau. Cần ngày, giờ sinh, giới tính.",
           en: "Tử Vi chart: 12 palaces (“4×4 Grid”) or easy cards (“1-Hand Cards”), readings per palace, and “Compare” to put several people's charts side by side. Needs birth date, time and gender." },
      act: [A("🀄 Lá Số Tử Vi", "🀄 Tử Vi", "tab:tuvi")] },
    { id: "mystar", k: ["sao chieu menh", "sao cua toi", "sao han", "cuu dieu", "la hau", "ke do", "thai bach", "thai duong", "thai am", "moc duc", "van han", "tho tu", "thuy dieu", "hanh tinh chu", "nu sao gi", "nam sao gi", "sinh nam", "nam nay sao gi", "sao nao chieu", "my star", "ruling planet"],
      a: { vi: "⭐ Sao của tôi (trong Vía Hôm Nay): sao chiếu mệnh năm nay theo Cửu Diệu và hành tinh chủ theo cung hoàng đạo, mỗi sao là một thiên thể thật — đang ở cung nào, chòm sao nào, mọc lặn lúc nào, bấm 🔭 để tìm trên trời. Đường đi cả năm thuộc Pro.",
           en: "⭐ My star (in Daily Vía): this year's Cửu Diệu star and your sign's ruling planet, each a real sky object — its sign, constellation, rise and set, 🔭 to find it. The year-ahead path is Pro." },
      act: [A("⭐ Sao của tôi", "⭐ My star", "mystar")] },
    { id: "zodiac", k: ["cung hoang dao", "cung cua toi", "song ngu", "bach duong", "su tu", "bo cap", "ma ket", "zodiac sign", "astrology", "chiem tinh"],
      a: { vi: "Cung hoàng đạo của bạn (theo Mặt Trời lúc sinh) và hành tinh chủ nằm trong ⭐ Sao của tôi; góc chiếu hành tinh thời gian thực nằm trong Vía Hôm Nay.",
           en: "Your sun sign and ruling planet are in ⭐ My star; live planetary aspects are in Daily Vía." },
      act: [A("⭐ Sao của tôi", "⭐ My star", "mystar")] },
    { id: "retro", k: ["nghich hanh", "thuy nghich", "retrograde"],
      a: { vi: "Nghịch hành: nhìn từ Trái Đất, hành tinh trông như trôi lùi một thời gian vì Trái Đất vượt qua (hoặc bị vượt). ⭐ Sao của tôi báo ngày bắt đầu và kết thúc.",
           en: "Retrograde: seen from Earth a planet seems to drift backwards for a while as Earth overtakes it (or is overtaken). ⭐ My star gives the dates." },
      act: [A("⭐ Sao của tôi", "⭐ My star", "mystar")] },
    { id: "profile", k: ["ho so", "nhap ngay sinh", "gio sinh", "them nguoi", "nguoi than", "khong nho gio", "sua ho so", "birth date", "profile"],
      a: { vi: "Hồ Sơ: nhập họ tên, ngày sinh dương lịch, giờ sinh (không nhớ thì đánh dấu ô không nhớ giờ), giới tính, nơi ở. “Thêm người” lưu hồ sơ người thân. Chỉ lưu trên máy bạn.",
           en: "Profile: name, birth date, birth time (tick “don't know” if unsure), gender, place. “Add person” saves family members. Kept on your phone only." },
      act: [A("👤 Hồ Sơ", "👤 Profile", "tab:profile")] },
    { id: "privacy", k: ["bao mat", "rieng tu", "du lieu cua toi", "gui di dau", "luu o dau", "privacy", "my data"],
      a: { vi: "Ngày giờ sinh, hồ sơ, Vía, Tử Vi và câu bạn hỏi ở đây đều tính và lưu trên máy bạn, không tự tải lên khi đăng nhập.",
           en: "Birth data, profiles, Vía, Tử Vi and what you ask here are computed and kept on your phone, never uploaded when you sign in." } },
    { id: "culture", k: ["co dung khong", "co that khong", "khoa hoc khong", "me tin", "is it real", "is astrology"],
      a: { vi: "Vị trí sao, hành tinh, nhật thực… là tính toán thiên văn thật. Vía, Tử Vi, sao hạn, chiêm tinh là văn hóa dân gian để chiêm nghiệm, không phải khoa học hay dự báo.",
           en: "Star and planet positions, eclipses… are real astronomy. Vía, Tử Vi, yearly stars and astrology are folk culture for reflection, not science or prediction." } },

    { id: "universe", k: ["big bang", "vu tru bao nhieu tuoi", "tuoi vu tru", "vu tru hinh thanh", "vu tru rong", "buc xa nen", "age of the universe", "how old is the universe"],
      a: { vi: "Vũ trụ khoảng 13,8 tỷ năm tuổi. Trong app: Bản đồ vũ trụ ở mức Toàn vũ trụ có vỏ bức xạ nền vi sóng (CMB) — ánh sáng xưa nhất còn thấy được; Cỗ máy thời gian → “Kỷ nguyên” đưa bầu trời về những thời rất xa.",
           en: "The universe is about 13.8 billion years old. In the app: the Universe map's whole-universe level shows the CMB shell — the oldest light we can see; Time machine → “Epoch” takes the sky far back." },
      act: [A("🗺 Bản đồ vũ trụ", "🗺 Universe map", "sys"), A("⏱ Cỗ máy thời gian", "⏱ Time machine", "click:btn-toggle-timemachine")] },
    { id: "orbitearth", k: ["trai dat quay", "quay quanh mat troi", "mua tren trai dat", "vi sao co mua", "ngay va dem", "why seasons", "earth orbit"],
      a: { vi: "Trái Đất quay quanh Mặt Trời mỗi năm và tự quay mỗi ngày, trục nghiêng ~23,4° nên có mùa. Xem tận mắt: Bản đồ vũ trụ → ▶ Chuyển động (1 tháng/s) và bật ⟂ Trục.",
           en: "Earth goes round the Sun once a year and spins once a day; its ~23.4° tilt makes the seasons. See it: Universe map → ▶ Motion (1 month/s) with ⟂ Axes on." },
      act: [A("▶ Chuyển động", "▶ Motion", "sysTime")] },
    { id: "free", k: ["mien phi", "ton tien", "mat phi", "co phi", "quang cao", "free", "ads", "cost"],
      a: { vi: "SkyWardX dùng miễn phí và không có quảng cáo: bầu trời, tìm sao, Cỗ máy thời gian, Bản đồ vũ trụ, Du hành, Phòng Vật lý cơ bản, Vía, Tử Vi, Sao của tôi hôm nay. Gói Pro chỉ mở thêm phần nâng cao.",
           en: "SkyWardX is free with no ads: the sky, star search, Time machine, Universe map, Cockpit, the basic Physics Lab, Vía, Tử Vi, today's My star. Pro only adds advanced extras." },
      act: [A("✦ Pro có gì", "✦ What Pro adds", "pricing")] },
    { id: "blank", k: ["man hinh den", "anh bi den", "bi den", "trang den", "khong hien", "khong load", "loi 3d", "khong xem duoc 3d", "webgl", "black screen", "trang trang"],
      a: { vi: "Màn 3D đen hoặc không hiện: bấm “Thử lại 3D” nếu có thông báo; nếu không, đóng hẳn app rồi mở lại. Máy cũ có thể thiếu WebGL — chế độ “Vòm Trời” nhẹ hơn.",
           en: "3D black or missing: tap “Retry 3D” if offered; otherwise close the app fully and reopen. Older phones may lack WebGL — “Sky Dome” is lighter." },
      act: [A("🌐 Vòm Trời", "🌐 Sky Dome", "click:btn-mode-2d")] },
    { id: "dark", k: ["dark mode", "nen toi", "che do toi"],
      a: { vi: "SkyWardX luôn dùng nền tối để mắt quen bóng đêm khi ngắm sao; muốn tối hơn nữa thì bật “Đèn Đỏ Đêm”.", en: "SkyWardX is always dark so your eyes stay used to the night; for even less light turn on “Night Vision”." },
      act: [A("🔴 Đèn Đỏ Đêm", "🔴 Night vision", "click:btn-toggle-nightvis")] },

    // ---------- app ----------
    { id: "news", k: ["thong bao", "tin moi", "cap nhat", "chuong", "news", "notification", "what s new"],
      a: { vi: "Tab 🔔 Thông Báo có tin mới của SkyWardX và sự kiện bầu trời 7 ngày tới ở chỗ bạn; chấm đỏ là có tin chưa đọc. Thông báo chỉ hiện trong app.",
           en: "The 🔔 tab has SkyWardX news and the next 7 days of sky events where you are; a red dot means unread. Notifications stay inside the app." },
      act: [A("🔔 Thông Báo", "🔔 Notifications", "tab:news")] },
    { id: "lang", k: ["tieng anh", "tieng viet", "doi ngon ngu", "english", "language", "ngon ngu"],
      a: { vi: "Đổi Tiếng Việt / English bằng nút VI · EN góc trên bên phải hoặc trong tab Tôi.", en: "Switch Tiếng Việt / English with VI · EN at the top right or in the Me tab." },
      act: [A("⚙️ Tôi · Cài đặt", "⚙️ Me · Settings", "tab:settings")] },
    { id: "simple", k: ["qua nhieu nut", "roi mat", "kho dung", "don gian", "che do co ban", "giao dien co ban", "co ban gon", "nang cao day du", "basic", "too many buttons", "giao dien gon"],
      a: { vi: "Trong tab Tôi chọn “Cơ bản (Gọn)” để ẩn bớt nút cho người mới; “Nâng cao (Đầy đủ)” hiện mọi công cụ.", en: "In the Me tab choose “Basic (Clean)” to hide some buttons; “Advanced (Full)” shows every tool." },
      act: [A("⚙️ Tôi · Cài đặt", "⚙️ Me · Settings", "tab:settings")] },
    { id: "voice", k: ["giong doc", "huong dan bang giong", "tat giong", "tat tieng", "phu de", "voice", "mute", "nghe huong dan"],
      a: { vi: "Mỗi màn hình có nút 🗣 đọc hướng dẫn (ở Bầu Trời trên điện thoại: trong “Lớp”). Tôi → Hướng dẫn bằng giọng nói: nghe lại, tắt gợi ý tự hiện, chỉ chữ hoặc chỉ tiếng.", en: "Every screen has a 🗣 guide (on the Sky on a phone: under “Layers”). Me → Voice guides: replay, stop the pop-up offers, text only or voice only." },
      act: [A("🎧 Nghe hướng dẫn màn này", "🎧 Guide for this screen", "guide"), A("⚙️ Tôi · Cài đặt", "⚙️ Me · Settings", "tab:settings")] },
    { id: "pro", k: ["goi pro", "pro", "nang cap", "tra phi", "gia", "bao nhieu tien", "mua", "premium", "price", "upgrade", "subscription", "mien phi"],
      a: { vi: "Giá, kỳ hạn và việc có đang bán hay không hiện trong bảng gói Pro; nếu chưa mở bán, bảng đó nói rõ và không có nút mua. Pro có thêm: Chiếu Trần, 5 dải phổ, bay tới 0,9999c, hố đen tùy ý, ảnh 4K không logo, video 1080p, thuyết trình, cảnh Vòng đời sao, đường đi cả năm của Sao của tôi. Phần còn lại miễn phí.",
           en: "The Pro panel shows the price, the period and whether it is on sale; when it is not, it says so and has no buy button. Pro adds Ceiling mode, 5 spectra, flight to 0.9999c, any black hole, clean 4K images, 1080p video, presentation mode, star-life scenes and My star's year path. Everything else is free." },
      act: [A("✦ Xem gói Pro", "✦ See Pro", "pricing")] },
    { id: "pay", k: ["thanh toan", "chuyen khoan", "the visa", "paypal", "vietqr", "apple pay", "payment", "pay"],
      a: { vi: "Khi đang mở bán, bảng gói Pro liệt kê các cách thanh toán dùng được và điều kiện gia hạn. Khi chưa mở bán thì không có gì để thanh toán.", en: "When Pro is on sale, the Pro panel lists the payment methods you can use and the renewal terms. When it is not, there is nothing to pay." },
      act: [A("✦ Xem gói Pro", "✦ See Pro", "pricing")] },
    { id: "account", k: ["dang nhap", "tai khoan", "google", "dang xuat", "thiet bi khac", "ma ban quyen", "login", "sign in", "account", "license key", "xoa tai khoan"],
      a: { vi: "Tôi → Tài khoản: đăng nhập bằng Google để dùng Pro trên tối đa 3 thiết bị, nhập mã bản quyền, xem thiết bị đang đăng nhập, đăng xuất hoặc xóa tài khoản. Không cần tài khoản vẫn dùng bản miễn phí.",
           en: "Me → Account: sign in with Google to use Pro on up to 3 devices, enter a licence key, see signed-in devices, sign out or delete the account. The free app needs no account." },
      act: [A("⚙️ Tôi · Cài đặt", "⚙️ Me · Settings", "tab:settings")] },
    { id: "offline", k: ["khong co mang", "offline", "mat mang", "khong internet", "4g"],
      a: { vi: "Phần lớn app chạy offline sau lần mở đầu (bầu trời, lá số, Phòng Vật lý). Cần mạng cho: vệ tinh, tin mới, danh mục sao đầy đủ lần đầu, ảnh hành tinh HD và đăng nhập.",
           en: "Most of the app works offline after the first launch (sky, charts, Physics Lab). Needs a connection for satellites, news, the full star catalogue the first time, HD planet images and sign-in." } },
    { id: "slow", k: ["nong may", "lag", "giat", "cham", "hao pin", "ton pin", "dung hinh", "nong", "battery", "slow", "hot", "crash"],
      a: { vi: "App tự giảm tốc độ vẽ khi bạn không chạm vào bầu trời và tự hạ chất lượng nếu máy yếu. Thêm: chọn “Cơ bản (Gọn)”, tắt Khí quyển và vệ tinh trong Lớp, thoát Chiếu Trần khi không dùng. Nếu màn 3D báo lỗi, bấm “Thử lại 3D”.",
           en: "The app slows its drawing when you're not touching the sky and lowers quality on weak phones. Also: pick “Basic (Clean)”, turn off Atmosphere and satellites in Layers, leave Ceiling mode when not in use. If 3D shows an error, tap “Retry 3D”." },
      act: [A("🎛 Mở Lớp", "🎛 Layers", "click:btn-toggle-tools"), A("⚙️ Tôi · Cài đặt", "⚙️ Me · Settings", "tab:settings")] },
    { id: "accuracy", k: ["chinh xac", "nguon du lieu", "lay du lieu", "nasa", "jpl", "hyg", "accuracy", "data source"],
      a: { vi: "Vị trí hành tinh từ Astronomy Engine (đối chiếu JPL), sao từ danh mục HYG v4.1 (119.625 sao), nhật/nguyệt thực đối chiếu lịch công bố. Mỗi hồ sơ ghi nguồn số liệu.",
           en: "Planet positions from Astronomy Engine (checked against JPL), stars from HYG v4.1 (119,625 stars), eclipses checked against published dates. Each profile names its source." } },
  ];

  // things people ask for that the app does not do (yet): answer honestly
  const DEV = [
    { id: "dev-drift", k: ["luc dia troi", "pangaea", "trai dat trieu nam", "trai dat hang trieu nam", "kien tao", "continental drift", "khung long", "dinosaur", "ky bang ha", "ice age"] },
    { id: "dev-ios", k: ["iphone", "ios", "app store", "ipad", "macbook"] },
    { id: "dev-ai", k: ["chatgpt", "chat ai", "tri tue nhan tao", "hoi ai", "gemini", "claude"] },
    { id: "dev-push", k: ["thong bao dien thoai", "bao thuc", "nhac lich", "push notification", "alarm", "reminder"] },
    { id: "dev-scope", k: ["kinh thien van", "dieu khien kinh", "goto", "telescope control", "ket noi kinh"] },
    { id: "dev-social", k: ["ban be", "nhan tin", "binh luan", "mang xa hoi", "choi cung", "multiplayer", "friends", "chat voi nguoi"] },
    { id: "dev-widget", k: ["widget", "man hinh khoa", "dong ho thong minh", "smartwatch", "apple watch"] },
    { id: "dev-vr", k: ["kinh vr", "vr", "thuc te ao", "metaverse"] },
    { id: "dev-lifetime", k: ["tron doi", "mua mot lan", "lifetime"] },
    { id: "dev-comet", k: ["sao choi", "comet", "halley"] },
    { id: "dev-text", k: ["co chu", "chu nho", "chu to", "phong chu", "font", "text size", "bigger text"] },
    { id: "dev-light", k: ["giao dien sang", "nen trang", "light mode", "doi mau giao dien", "theme"] },
    { id: "dev-weather", k: ["du bao thoi tiet", "may che", "troi co may", "weather forecast", "cloud cover"] },
  ];
  const DEV_A = {
    vi: "Tính năng này hiện chưa có trong SkyWardX, đang trong quá trình phát triển. Cảm ơn bạn đã gợi ý! Trong lúc chờ, bạn có thể thử:",
    en: "That isn't in SkyWardX yet — it's in development. Thanks for the idea! Meanwhile you could try:",
  };
  const UNKNOWN_A = {
    vi: "Mình chưa hiểu câu này. Bạn thử hỏi ngắn hơn, ví dụ “tìm sao Hỏa”, “tua thời gian”, “sao chiếu mệnh”. Hoặc chọn một chủ đề:",
    en: "I didn't get that. Try something shorter like “find Mars”, “change the time”, “my star”. Or pick a topic:",
  };
  const ASK_FEATURE = /\b(co the|duoc khong|co khong|co ko|co k|lam sao|lam the nao|cach|tinh nang|chuc nang|ho tro|xem duoc|can i|is there|does it|how do|how to|can you|support)\b/;
  const QUICK = ["start", "search", "time", "mystar", "tonight", "pro"];

  const prep = (list) => list.map((e) => Object.assign({}, e, { kt: e.k.map((p) => norm(p).split(" ").filter(Boolean)) }));
  const KBP = prep(KB), DEVP = prep(DEV);
  function scoreOf(e, qt) {
    let s = 0;
    e.kt.forEach((kt) => { if (kt.length && phraseIn(qt, kt)) s = Math.max(s, 1 + 0.7 * (kt.length - 1)) + (s > 0 ? 0.35 : 0); });
    return s;
  }

  // names that mean a place in the sky: typed alone ("sao kim", "mặt trăng hôm nay") they mean "show it to me"
  const SKY_NAMES = ["sao thuy", "sao kim", "sao hoa", "sao moc", "sao tho", "thien vuong", "hai vuong", "diem vuong", "mat trang", "mat troi", "sao mai", "sao hom",
    "bac dau", "bac cuc", "thien lang", "chuc nu", "nguu lang", "thap tu", "tua rua", "tiem nguyen",
    "mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto", "moon", "sun", "polaris", "sirius", "vega", "rigel", "altair",
    "deneb", "arcturus", "antares", "aldebaran", "canopus", "proxima", "andromeda", "orion", "pleiades", "m31", "m42", "m45", "magellan", "ceres"];
  const SKY_NAME_T = SKY_NAMES.map((n) => n.split(" "));
  function skyName(raw) {
    const qt = norm(raw).split(" ");
    for (let i = 0; i < SKY_NAME_T.length; i++) if (phraseIn(qt, SKY_NAME_T[i])) return SKY_NAMES[i];
    return "";
  }
  const GENERIC = /^(chom sao|ngoi sao|sao|hanh tinh|thien ha|tinh van|ngay tot|ngay dep|gio dep|ho den|lo den|black holes?|galax(y|ies)|stars?|planets?)$/;

  /* "tìm Vega", "sao Hỏa ở đâu", "where is Vega" → the thing to search for, or "" */
  function searchTerm(raw) {
    const s = String(raw || "").trim().replace(/[?？!.。]+$/, "").trim();
    const s2 = s.replace(/^(?:làm sao(?: để)?|lam sao(?: de)?|làm thế nào(?: để)?|cách|cach|muốn|muon|cho tôi|cho toi)\s+/i, "");
    let m = s2.match(/^(?:tìm|tim|tìm kiếm|tim kiem|tra|search|find|show me|cho xem|xem|thấy|thay|ngắm|ngam)\s+(.{2,60})$/i);
    if (!m) m = s.match(/^(.{2,60}?)\s+(?:ở đâu|o dau|nằm đâu|nam dau|ở chỗ nào|đâu rồi|ở hướng nào|is where)$/i);
    if (!m) m = s.match(/^where(?:'s| is)\s+(.{2,60})$/i);
    if (!m) return "";
    const t = m[1].replace(/^(?:ngôi |cái |con |the |a )/i, "").trim();
    const n = norm(t);
    if (!n || GENERIC.test(n) || /^lai\b/.test(n) || /^(gi|cai gi|dau|what|it|sao chieu menh.*|sao cua toi|sao han.*)$/.test(n)) return "";
    return t;
  }

  /* → { id, kind: "answer" | "search" | "dev" | "unknown" | "empty", text, actions: [{label, act}], suggest: [ids] } */
  function answer(raw, lang) {
    const en = lang === "en", L = (o) => (en ? o.en : o.vi);
    const q = norm(raw);
    const acts = (e) => (e.act || []).map((x) => ({ label: en ? x.en : x.vi, act: x.act }));
    if (!q) return { id: "", kind: "empty", text: L(UNKNOWN_A), actions: [], suggest: QUICK.slice() };
    const qt = q.split(" ");
    const ranked = KBP.map((e) => ({ e, s: scoreOf(e, qt) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s);
    const dev = DEVP.map((e) => ({ e, s: scoreOf(e, qt) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s)[0];
    let best = ranked[0];
    // "I missed the meteor shower": the event names it, but the question is about replaying it
    const rp = ranked.find((r) => r.e.id === "replay");
    if (rp && best && ["meteor", "events", "tonight", "time", "news"].includes(best.e.id)) best = rp;
    const suggest = ranked.slice(1, 4).map((r) => r.e.id).filter((id) => !KBP.find((e) => e.id === id).small);
    // an explicit not-yet feature wins unless a real feature matched more strongly
    if (dev && (!best || dev.s >= best.s)) return { id: dev.e.id, kind: "dev", text: L(DEV_A), actions: [], suggest: (suggest.length ? suggest : QUICK.slice(0, 3)) };
    let term = searchTerm(raw);
    if (!term && (!best || best.s < 1.7)) { const nm = skyName(raw); if (nm) term = raw.trim().length <= 40 ? raw.trim().replace(/[?？!.]+$/, "").replace(/\s+(hôm nay|hom nay|tối nay|toi nay|bây giờ|bay gio|now|tonight)$/i, "").replace(/\s+(là (?:sao |cái )?gì|la (?:sao |cai )?gi|là ai|la ai)$/i, "").replace(/^(?:what is|what's)\s+/i, "") : nm; }
    if (term && (!best || best.s < 2)) {
      return { id: "search", kind: "search", text: en ? `Looking for “${term}” in the sky — tap to fly there.` : `Tìm “${term}” trên bầu trời — bấm để đi tới.`, actions: [{ label: (en ? "🔍 Find “" : "🔍 Tìm “") + term + "”", act: "search:" + term }], suggest: [] };
    }
    if (best && (best.s >= 1 && !(best.e.small && qt.length > 4))) return { id: best.e.id, kind: "answer", text: L(best.e.a), actions: acts(best.e), suggest };
    if (ASK_FEATURE.test(q) || qt.length >= 4) return { id: "dev", kind: "dev", text: L(DEV_A), actions: [], suggest: QUICK.slice(0, 3) };
    return { id: "", kind: "unknown", text: L(UNKNOWN_A), actions: [], suggest: QUICK.slice() };
  }
  /* the short chip label for a topic id */
  const TOPIC = {
    start: ["🧭 Cách dùng", "🧭 How to use"], search: ["🔍 Tìm sao", "🔍 Find a star"], time: ["⏱ Tua thời gian", "⏱ Change time"],
    mystar: ["⭐ Sao của tôi", "⭐ My star"], tonight: ["🌙 Tối nay xem gì", "🌙 Tonight"], pro: ["✦ Gói Pro", "✦ Pro"],
  };
  function topicLabel(id, lang) {
    if (TOPIC[id]) return lang === "en" ? TOPIC[id][1] : TOPIC[id][0];
    const e = KBP.find((x) => x.id === id); if (!e) return id;
    const k = e.k[0]; return (lang === "en" ? (e.k.find((x) => /^[a-z ]+$/.test(x) && x.split(" ").length > 1) || k) : k).replace(/^./, (c) => c.toUpperCase());
  }
  function byId(id, lang) {
    const en = lang === "en", e = KBP.find((x) => x.id === id);
    if (!e) return { id: "", kind: "unknown", text: en ? UNKNOWN_A.en : UNKNOWN_A.vi, actions: [], suggest: QUICK.slice() };
    return { id, kind: "answer", text: en ? e.a.en : e.a.vi, actions: (e.act || []).map((x) => ({ label: en ? x.en : x.vi, act: x.act })), suggest: [] };
  }
  function welcome(lang) {
    return lang === "en"
      ? "Hi! Ask me anything about SkyWardX — “find Mars”, “how do I change the time”, “what is my star”… I answer instantly, offline. Or tap a topic:"
      : "Chào bạn! Hỏi mình bất cứ điều gì về SkyWardX — “tìm sao Hỏa”, “tua thời gian thế nào”, “sao chiếu mệnh của tôi”… Mình trả lời ngay, không cần mạng. Hoặc chọn một chủ đề:";
  }
  function topicQuestion(id) { const e = KBP.find((x) => x.id === id); return e ? e.k[0] : id; }

  const api = { norm, answer, byId, welcome, searchTerm, topicLabel, topicQuestion, KB, DEV, QUICK };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SkyHelp = api;
})(typeof window !== "undefined" ? window : globalThis);
