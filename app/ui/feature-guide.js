/* Skyward spoken feature guides: one short guide per feature, in Vietnamese and English.
   Pure (no DOM): index.html picks the guide for the current screen, offers it once per feature,
   and speaks it with SkyStory.createPlayer (captions when the device has no voice for the language).
   Labels in “…” must match the app's own button text; tests/feature-guide.test.mjs checks that.
   UMD-style: module.exports under node, window.SkyGuide in the browser. */
(function (global) {
  "use strict";

  const GUIDES = {
    sky: {
      title: { vi: "Bầu trời", en: "The sky" },
      vi: [
        "Đây là bầu trời thật tại nơi bạn đứng, đúng vào lúc này.",
        "Kéo để nhìn quanh, chụm hai ngón để phóng to, và chạm vào một ngôi sao hay hành tinh để mở hồ sơ của nó.",
        "Ô tìm kiếm trên cùng tìm được sao, hành tinh, thiên hà và chòm sao.",
        "Các nút “Tinh Cầu”, “Vòm Trời”, “Du hành”, “Bề Mặt” và “Bản đồ vũ trụ” đổi cách xem, từ bầu trời đêm đến bay giữa vũ trụ.",
        "Nút “Giờ” đưa bạn tới thời điểm khác, còn nút “Lớp” bật hoặc tắt chòm sao, nhãn, khí quyển và AR.",
        "Muốn bắt đầu nhanh, hãy chạm “5 Thám Hiểm” hoặc “Chuyện vũ trụ” ở hàng dưới cùng.",
      ],
      en: [
        "This is the real sky where you are standing, right now.",
        "Drag to look around, pinch to zoom, and tap a star or planet to open its profile.",
        "The search box at the top finds stars, planets, galaxies and constellations.",
        "The “3D Sphere”, “Sky Dome”, “Cockpit”, “Surface” and “Universe map” buttons change the view, from the night sky to flying through space.",
        "“Time” takes you to another moment, and “Layers” turns constellations, labels, atmosphere and AR on or off.",
        "For a quick start, tap “5 Missions” or “Cosmic stories” in the bottom row.",
      ],
    },
    time: {
      title: { vi: "Cỗ máy thời gian", en: "Time machine" },
      vi: [
        "Cỗ máy thời gian cho bạn xem bầu trời ở một thời điểm khác.",
        "Chọn “Ngày & Giờ” để đổi giờ trong những ngày gần, “Thiên niên kỷ” để thấy các ngôi sao dịch chuyển qua hàng nghìn năm, và “Kỷ nguyên” để đi xa hơn nữa.",
        "Kéo thanh trượt để tua, hoặc nhập ngày giờ rồi bấm “Đi tới”.",
        "Nút “Tối nay” nhảy tới chín giờ tối hôm nay, còn nút phát cho thời gian chạy nhanh sáu trăm lần.",
        "Bấm “LIVE” để quay về bầu trời hiện tại.",
      ],
      en: [
        "The time machine shows you the sky at another moment.",
        "Choose “Date & Time” for the coming days, “Millennia” to watch the stars drift over thousands of years, and “Epoch” to go further still.",
        "Drag the slider to scrub, or enter a date and time and tap “Go”.",
        "“Tonight” jumps to nine in the evening, and the play button runs time six hundred times faster.",
        "Tap “LIVE” to return to the sky as it is now.",
      ],
    },
    layers: {
      title: { vi: "Lớp hiển thị và AR", en: "Layers and AR" },
      vi: [
        "Bảng Lớp chọn những gì hiện trên bầu trời.",
        "Bật hoặc tắt “Chòm sao”, “Nhãn”, vệ tinh và “Khí quyển” để bầu trời dễ nhìn hơn.",
        "Nút “AR” dùng la bàn và cảm biến của điện thoại: giơ máy lên trời, bản đồ xoay theo hướng bạn nhìn.",
        "Nếu bản đồ lệch so với trời thật, hãy dùng “Căn AR Mặt Trời / Trăng” khi Mặt Trời hoặc Mặt Trăng đang ở trên trời.",
        "Khi ngắm sao ngoài trời ban đêm, bật “Đèn Đỏ Đêm” để mắt không bị chói.",
      ],
      en: [
        "The Layers panel chooses what appears on the sky.",
        "Turn “Constellations”, “Labels”, satellites and “Atmosphere” on or off to keep the sky easy to read.",
        "“AR” uses your phone's compass and motion sensors: hold the phone up and the map turns with you.",
        "If the map drifts from the real sky, use “Align Sun / Moon” while the Sun or Moon is up.",
        "Outdoors at night, turn on “Night Vision” to keep your eyes adapted to the dark.",
      ],
    },
    cockpit: {
      title: { vi: "Chế độ Du hành", en: "Cockpit" },
      vi: [
        "Chế độ Du hành cho bạn bay từ Trái Đất tới một hành tinh, một ngôi sao hay một thiên hà.",
        "Các nút công cụ bên phải được gom vào nút “Công cụ”; chạm vào đó để mở ra hoặc thu gọn.",
        "Bấm “Lộ trình”, chọn điểm đến, chọn “Một điểm” hoặc “Nhiều chặng”, rồi bấm “Du hành”.",
        "Trong chuyến bay, kéo thanh tiến trình để tua và bấm nút tốc độ để đi nhanh hơn.",
        "Nút “Xoay ĐT” cho bạn nhìn quanh buồng lái bằng cách xoay điện thoại.",
        "Muốn biết đồng hồ trên tàu chậm đi bao nhiêu khi bay gần tốc độ ánh sáng, hãy mở Phòng Vật lý ở thẻ Tương Đối.",
      ],
      en: [
        "Cockpit lets you fly from Earth to a planet, a star or a galaxy.",
        "The tools on the right fold into the “Tools” button; tap it to open or fold them.",
        "Tap “Route”, pick a destination, choose “Single” or “Multi-stop”, then tap “Launch”.",
        "During the flight, drag the progress bar to scrub and tap the speed button to go faster.",
        "“Phone Gyro” lets you look around the cockpit by turning your phone.",
        "To see how much slower the ship's clock runs near the speed of light, open the Physics Lab on the Relativity tab.",
      ],
    },
    orbit: {
      title: { vi: "Bề mặt hành tinh", en: "Planet surface" },
      vi: [
        "Chế độ Bề Mặt cho bạn ngắm một hành tinh hay mặt trăng dưới dạng quả cầu ba chiều.",
        "Các nút công cụ bên phải được gom vào nút “Công cụ”; chạm vào đó để mở ra hoặc thu gọn.",
        "“Đổi hành tinh” chọn thế giới khác, “Hồ sơ” mở số liệu của nó, và nút loa kể một câu chuyện ngắn.",
        "“Pha thật” chiếu sáng đúng theo vị trí Mặt Trời, còn “Thời gian thực” cho hành tinh quay đúng tốc độ thật.",
        "“Bay tới” chuyển sang chế độ Du hành để bay đến đó, còn “Hệ MT” mở bản đồ Hệ Mặt Trời.",
      ],
      en: [
        "Surface shows a planet or moon as a three-dimensional globe.",
        "The tools on the right fold into the “Tools” button; tap it to open or fold them.",
        "“Worlds” picks another world, “Info” opens its data, and the speaker button tells a short story.",
        "“Real Lit” lights it from the Sun's true direction, and “Real-time” spins it at its real speed.",
        "“Cockpit” switches to flying there, and “Orrery” opens the Solar System map.",
      ],
    },
    system: {
      title: { vi: "Bản đồ vũ trụ", en: "Universe map" },
      vi: [
        "Bản đồ vũ trụ đi từ Hệ Mặt Trời ra Ngân Hà và xa hơn nữa.",
        "Các nút công cụ bên phải được gom vào nút “Công cụ”; chạm vào đó để mở ra hoặc thu gọn.",
        "Kéo để xoay, chụm để phóng to, và chạm vào một thiên thể để mở thẻ thông tin.",
        "Các nút “Quỹ đạo” và “Nhãn” bật hoặc tắt đường quỹ đạo và tên gọi.",
        "Nút “Trục” vẽ trục tự quay màu xanh nhạt, đầu sáng chỉ cực bắc, và trục tuế sai nét đứt màu vàng mà trục tự quay xoay quanh trong hàng nghìn năm.",
        "Khoảng cách được thu gọn để mọi thứ vừa màn hình, nên kích thước trên bản đồ không theo đúng tỉ lệ thật.",
        "Nút “Bề mặt” mở thiên thể đang chọn dưới dạng quả cầu, và nút loa kể chuyện về nơi bạn đang xem.",
      ],
      en: [
        "The universe map goes from the Solar System out to the Milky Way and beyond.",
        "The tools on the right fold into the “Tools” button; tap it to open or fold them.",
        "Drag to turn, pinch to zoom, and tap an object to open its card.",
        "“Orbits” and “Labels” turn the orbit lines and names on or off.",
        "“Axes” draws the pale blue spin axis, its bright end at the north pole, and the dashed gold precession axis it circles over thousands of years.",
        "Distances are compressed so everything fits on screen, so sizes on the map are not to scale.",
        "“Surface” opens the selected object as a globe, and the speaker button tells the story of where you are.",
      ],
    },
    "lab-spectrum": {
      title: { vi: "Phòng Vật lý: Đa Phổ", en: "Physics Lab: Spectrum" },
      vi: [
        "Phòng Vật lý cho bạn thử các mô hình vật lý và kiểm tra dự đoán của chính mình.",
        "Chọn “Cơ bản”, “Nâng cao” hoặc “Chuyên sâu” để quyết định phần giải thích sâu đến đâu.",
        "Ở thẻ Đa Phổ, kéo thanh trượt hoặc gõ năng lượng photon để đổi dải sóng, từ sóng vô tuyến đến tia gamma; dải có khóa thuộc gói Pro.",
        "“Giải thích hiện tượng” mở lời giải thích, còn “Thử nghiệm tiếp theo” gợi ý việc nên thử.",
        "Ở mục Kiểm tra giả thuyết, đoán một giá trị, bấm “Chạy mô hình” để xem bạn lệch bao nhiêu, rồi “Ghim kết quả” để so sánh tối đa ba lần chạy.",
      ],
      en: [
        "The Physics Lab lets you try physics models and test your own predictions.",
        "Choose “Basic”, “Advanced” or “Deep” to set how far the explanations go.",
        "On the Spectrum tab, drag the slider or type a photon energy to change the band, from radio to gamma rays; locked bands are part of Pro.",
        "“Explain Phenomenon” opens the explanation, and “Next Experiment” suggests what to try next.",
        "In Test a hypothesis, predict a value, tap “Run model” to see how far off you are, then “Pin result” to compare up to three runs.",
      ],
    },
    "lab-relativity": {
      title: { vi: "Phòng Vật lý: Tương Đối", en: "Physics Lab: Relativity" },
      vi: [
        "Thẻ Tương Đối mô phỏng một con tàu bay gần tốc độ ánh sáng.",
        "Kéo thanh trượt hoặc gõ vận tốc, tính bằng phần của tốc độ ánh sáng, ví dụ 0,6.",
        "Hệ số gamma cho biết đồng hồ trên tàu chậm đi bao nhiêu: ở 0,6 lần tốc độ ánh sáng, gamma bằng 1,25.",
        "Bảng kết quả so sánh thời gian trôi trên Trái Đất và trên con tàu.",
        "Gói miễn phí cho bay tới 0,85 lần tốc độ ánh sáng, gói Pro cho tới 0,9999 lần.",
        "Bấm “Bay Cockpit 3D” để ngồi vào buồng lái và trải nghiệm chuyến bay.",
      ],
      en: [
        "The Relativity tab simulates a ship flying close to the speed of light.",
        "Drag the slider or type a speed as a fraction of the speed of light, for example 0.6.",
        "The gamma factor tells you how much slower the ship's clock runs: at 0.6 of light speed, gamma is 1.25.",
        "The results compare the time that passes on Earth and on the ship.",
        "The free plan flies up to 0.85 of light speed, and Pro up to 0.9999.",
        "Tap “Bay Cockpit 3D” to take the pilot's seat and fly it.",
      ],
    },
    "lab-bh": {
      title: { vi: "Phòng Vật lý: Hố đen", en: "Physics Lab: Black hole" },
      vi: [
        "Thẻ Hố Đen tính các đại lượng của một hố đen từ khối lượng của nó.",
        "Mặc định là hố đen ở tâm Ngân Hà, nặng khoảng 4,3 triệu lần Mặt Trời.",
        "Kết quả gồm bán kính Schwarzschild, tức chân trời sự kiện, và vành photon, nơi ánh sáng có thể bay vòng quanh hố đen.",
        "Phần bên dưới cho biết nhiệt độ bức xạ Hawking, cực nhỏ với hố đen lớn và rất nóng với hố đen tí hon.",
        "Đổi sang khối lượng tùy ý và các mẫu hố đen khác là tính năng của gói Pro.",
      ],
      en: [
        "The Black Hole tab works out a black hole's properties from its mass.",
        "It starts with the black hole at the centre of the Milky Way, about 4.3 million times the mass of the Sun.",
        "The results include the Schwarzschild radius, which is the event horizon, and the photon ring, where light can orbit the black hole.",
        "Below that is the Hawking radiation temperature: tiny for large black holes, very hot for tiny ones.",
        "Choosing any mass and the other black hole presets are part of Pro.",
      ],
    },
    "lab-media": {
      title: { vi: "Âm thanh và xuất ảnh", en: "Audio and export" },
      vi: [
        "Mục Âm và Xuất là công cụ đi kèm, không phải một mô hình vật lý.",
        "Các nút Crab, MSP và GW Chirp phát âm thanh cho sao xung và sóng hấp dẫn.",
        "Những âm thanh này được tổng hợp để minh hoạ, không phải bản thu thật từ vũ trụ.",
        "Bạn có thể xuất ảnh 4K; quay video 1080p cần gói Pro, chế độ thuyết trình cũng thuộc gói Pro, còn chia sẻ góc nhìn thì miễn phí.",
        "Bấm lại nút “Âm / Xuất” để quay về mô hình vật lý bạn vừa xem.",
      ],
      en: [
        "Audio and Export is a companion tool, not a physics model.",
        "The Crab, MSP and GW Chirp buttons play sounds for pulsars and gravitational waves.",
        "These sounds are synthesized as illustrations, not real recordings from space.",
        "You can export a 4K image; 1080p video needs Pro, presentation mode is also Pro, and sharing a view is free.",
        "Tap “Audio/Export” again to return to the model you were looking at.",
      ],
    },
    via: {
      title: { vi: "Vía hôm nay", en: "Today's Vía" },
      vi: [
        "Vía Hôm Nay là góc nhìn văn hóa dân gian, không phải khoa học, và được tính hoàn toàn trên máy bạn.",
        "Trước tiên, bấm “Nhập Hồ Sơ Ngay” và nhập họ tên, ngày sinh, giờ sinh.",
        "Sau đó bạn thấy điểm vía, tình duyên, sự nghiệp, việc nên làm và nên tránh, màu hợp vía và giờ đẹp xuất hành.",
        "Phần khung giờ gợi ý những thời điểm phù hợp trong bảy ngày tới.",
        "“Soi sao chiếu mệnh” chỉ hành tinh tương ứng trên bầu trời thật, còn “Chụp Story 9:16” tạo ảnh để chia sẻ.",
        "Ngày giờ sinh chỉ lưu trên máy này và không tự tải lên khi bạn đăng nhập.",
      ],
      en: [
        "Today's Vía is a folk-culture reading, not science, and it is worked out entirely on your device.",
        "First tap “Enter Profile Now” and enter your name, birth date and birth time.",
        "You then see your Vía score, love, career, what to do and avoid, your lucky colour and good hours to set out.",
        "The timing section suggests good moments over the next seven days.",
        "“Locate Focus Planet” points to the matching planet in the real sky, and “Export 9:16 Story” makes an image to share.",
        "Your birth details stay on this device and are not uploaded when you sign in.",
      ],
    },
    tuvi: {
      title: { vi: "Lá số Tử Vi", en: "Tử Vi chart" },
      vi: [
        "Lá Số Tử Vi là di sản văn hóa để chiêm nghiệm, được tính hoàn toàn trên máy bạn.",
        "Cần ngày sinh, giờ sinh và giới tính; nếu chưa nhập, bấm “Nhập Thông Tin Bản Mệnh”.",
        "“Lưới 4×4” hiện lá số dạng bảng mười hai cung, còn “Thẻ 1 tay” xếp các cung thành thẻ dễ đọc trên điện thoại.",
        "Mục luận giải chuyên sâu bên dưới giải thích ý nghĩa từng cung.",
        "Chọn “Tương quan” và thêm người để đặt lá số của hai hay nhiều người cạnh nhau.",
      ],
      en: [
        "The Tử Vi chart is a cultural tradition for reflection, worked out entirely on your device.",
        "It needs your birth date, birth time and gender; if you have not entered them, tap “Enter Birth Details”.",
        "“4×4 Grid” shows the chart as a board of twelve palaces, and “1-Hand Cards” lays the palaces out as cards that are easy to read on a phone.",
        "The in-depth reading below explains each palace.",
        "Choose “Relationships” and add people to set two or more charts side by side.",
      ],
    },
    profile: {
      title: { vi: "Hồ sơ bản mệnh", en: "Birth profile" },
      vi: [
        "Hồ Sơ lưu thông tin bản mệnh cho Vía và Tử Vi, tách riêng khỏi tài khoản đăng nhập.",
        "Nhập họ tên, ngày sinh dương lịch, giờ sinh và giới tính; nếu không nhớ giờ, hãy đánh dấu ô không nhớ giờ chính xác.",
        "Chọn địa điểm bằng “Khóa GPS” hoặc một thành phố có sẵn.",
        "Bấm “Thêm người” để lưu hồ sơ cho người thân, rồi bấm lưu để cập nhật lá số.",
        "Mọi thông tin này chỉ nằm trên máy bạn.",
      ],
      en: [
        "Profile keeps the birth details used by Vía and Tử Vi, separate from your sign-in account.",
        "Enter a name, solar birth date, birth time and gender; if you don't know the time, tick the box for an unknown time.",
        "Set the place with “Lock GPS” or pick one of the listed cities.",
        "Tap “Add Person” to keep profiles for family members, then save to update the chart.",
        "All of this stays on your device.",
      ],
    },
    settings: {
      title: { vi: "Cài đặt", en: "Settings" },
      vi: [
        "Cài đặt đổi ngôn ngữ, chế độ và mức độ đầy đủ của giao diện.",
        "“Cơ bản (Gọn)” ẩn bớt nút cho người mới, còn “Nâng cao (Đầy đủ)” hiện mọi công cụ.",
        "Ở mục tài khoản, đăng nhập bằng Google để dùng gói Pro trên tối đa ba thiết bị.",
        "Mục Hướng dẫn bằng giọng nói liệt kê mọi bài hướng dẫn, và cho bạn tắt lời gợi ý tự hiện khi mở tính năng mới.",
        "Giọng đọc dùng giọng có sẵn trên máy; nếu máy không có giọng tiếng Việt, ứng dụng hiện phụ đề thay thế.",
      ],
      en: [
        "Settings change the language, the mode and how much of the interface is shown.",
        "“Basic (Clean)” hides some buttons for newcomers, and “Advanced (Full)” shows every tool.",
        "In the account section, sign in with Google to use Pro on up to three devices.",
        "Spoken guides lists every guide here, and lets you turn off the hint that appears when you open a new feature.",
        "Guides use a voice installed on your device; when there is none for your language, the app shows captions instead.",
      ],
    },
  };

  const IDS = Object.keys(GUIDES);
  const LAB_TABS = new Set(["spectrum", "relativity", "bh", "media"]);
  const MODE_GUIDE = { cockpit3d: "cockpit", orbit3d: "orbit", system3d: "system" };

  const pickLang = (lang) => (lang === "en" ? "en" : "vi");
  const ids = () => IDS.slice();
  const sentences = (id, lang) => (GUIDES[id] ? GUIDES[id][pickLang(lang)].slice() : []);
  const title = (id, lang) => (GUIDES[id] ? GUIDES[id].title[pickLang(lang)] : "");

  /* What the voice reads: no quote marks, symbols as words. */
  function speakable(text, lang) {
    const vi = pickLang(lang) === "vi";
    return String(text == null ? "" : text)
      .replace(/[“”]/g, "")
      .replace(/(\d)\s*×\s*(\d)/g, vi ? "$1 nhân $2" : "$1 by $2")
      .replace(/×/g, vi ? " nhân " : " by ")
      .replace(/\s{2,}/g, " ")
      .trim();
  }
  const speakSentences = (id, lang) => sentences(id, lang).map((s) => speakable(s, lang));

  /* Rough spoken length at rate 1: ~13 characters a second in Vietnamese, ~15 in English. */
  function estimateSec(id, lang) {
    const chars = speakSentences(id, lang).join(" ").length;
    return Math.round(chars / (pickLang(lang) === "vi" ? 13 : 15));
  }

  /* ctx = { tab, skyMode, labOpen, labTab, timeOpen, toolsOpen } → guide id ("" when none). */
  function contextId(ctx) {
    if (!ctx || typeof ctx !== "object") return "";
    const tab = ctx.tab;
    if (tab === "via" || tab === "tuvi" || tab === "profile" || tab === "settings") return tab;
    if (tab !== "sky") return "";
    if (ctx.labOpen) return "lab-" + (LAB_TABS.has(ctx.labTab) ? ctx.labTab : "spectrum");
    if (ctx.timeOpen) return "time";
    if (ctx.toolsOpen) return "layers";
    return MODE_GUIDE[ctx.skyMode] || "sky";
  }

  /* Prefs live in localStorage: { offers, seen[], muted, hideText }. Anything stored is re-validated.
     muted = read the text without a voice; hideText = voice without the caption. Never both: text wins. */
  function parsePrefs(raw) {
    let o = null;
    try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    const seen = Array.isArray(o && o.seen) ? o.seen.filter((x, i, a) => typeof x === "string" && GUIDES[x] && a.indexOf(x) === i) : [];
    const muted = !!(o && o.muted === true);
    return { offers: !(o && o.offers === false), seen, muted, hideText: !muted && !!(o && o.hideText === true) };
  }
  const serializePrefs = (p) => JSON.stringify({ offers: p.offers !== false, seen: (p.seen || []).slice(), muted: !!p.muted, hideText: !p.muted && !!p.hideText });
  const shouldOffer = (id, p) => Boolean(id && GUIDES[id] && p && p.offers !== false && !(p.seen || []).includes(id));
  function markSeen(p, id) {
    if (!GUIDES[id] || (p.seen || []).includes(id)) return p;
    return Object.assign({}, p, { offers: p.offers !== false, seen: (p.seen || []).concat(id) });
  }
  /* mode: "muted" (text only) | "hideText" (voice only) | "both" */
  function setListenMode(p, mode) {
    return Object.assign({}, p, { muted: mode === "muted", hideText: mode === "hideText" });
  }

  const api = { ids, sentences, title, speakable, speakSentences, estimateSec, contextId, parsePrefs, serializePrefs, shouldOffer, markSeen, setListenMode };
  if (typeof module === "object" && module.exports) module.exports = api;
  else global.SkyGuide = api;
})(typeof window !== "undefined" ? window : globalThis);
