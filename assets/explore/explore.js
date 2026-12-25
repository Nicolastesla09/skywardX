/* SKY-163: the page itself: places, controls, instruments, and the frame loop. SKY-165: Earth in eight eras (eras.js). */
(function () {
  "use strict";
  const T = window.THREE, $ = (id) => document.getElementById(id), P = new URLSearchParams(location.search), D2R = Math.PI / 180;
  let lang = "vi"; try { lang = P.get("lang") || localStorage.getItem("skyward_lang_v1") || "vi"; } catch (_) {} if (lang !== "en") lang = "vi";
  const L = (vi, en) => ({ vi, en }), t = (o) => o[lang], num = (v, d) => v.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });

  const WORLDS = {
    mars: { name: L("Sao Hỏa", "Mars"), grid: "mars", map: "./assets/planets/mars_2k.jpg", R: 3389500, g: 3.72, ridgy: 1, rough: 1, dusty: 1, tint: [1.06, 1, .94], air: 1, zen: [.36, .235, .15], hor: [.74, .52, .345], sunCol: [1, .93, .84], sunSize: .0031, stars: 0, haze: 7.5e-6,
      sites: [
        { n: L("Hẻm vực Valles Marineris", "Valles Marineris"), d: L("Dài khoảng 4.000 km, sâu tới 7 km.", "About 4,000 km long and up to 7 km deep."), path: [[-11.2, -67.4], [-12.5, -64], [-13.5, -60], [-14.8, -56], [-14.6, -52], [-14.4, -46], [-8.6, -46], [-8, -52], [-5, -61], [-6.5, -68], [-5, -72.5], [-5, -77], [-7, -84], [-7.5, -80], [-9, -76], [-10, -72]], clear: 2300, speed: 1500, sunAz: 205, sunEl: 27 },
        { n: L("Núi lửa Olympus Mons", "Olympus Mons"), d: L("Núi lửa cao nhất Hệ Mặt Trời, cao khoảng 22 km.", "The tallest volcano in the Solar System, about 22 km high."), path: [[13, -131.8], [14.8, -132.6], [18.5, -133.4], [21, -134.5], [23.8, -135], [24, -130], [18, -127.3], [13, -128.5]], clear: 2600, speed: 1900, sunAz: 250, sunEl: 20 },
        { n: L("Hố Gale và núi Sharp", "Gale crater and Mount Sharp"), d: L("Nơi xe tự hành Curiosity hạ cánh năm 2012.", "Where the Curiosity rover landed in 2012."), path: [[-3.6, 138.7], [-4.5, 138.1], [-4.5, 137.1], [-5.2, 136.9], [-5.75, 137.3], [-5.6, 138], [-5, 138.6]], clear: 1300, speed: 750, sunAz: 285, sunEl: 17 },
        { n: L("Mê cung Noctis", "Noctis Labyrinthus"), d: L("Mạng lưới khe nứt ở đầu tây của hẻm vực.", "A maze of troughs at the canyon's western end."), path: [[-5.2, -104], [-6.6, -101.5], [-7.2, -98.5], [-8.2, -95.5], [-7, -92], [-5, -96], [-4.4, -101]], clear: 1700, speed: 1100, sunAz: 80, sunEl: 13 } ] },
    moon: { name: L("Mặt Trăng", "Moon"), grid: "moon", map: "./assets/planets/moon_2k.jpg", R: 1737151, g: 1.62, ridgy: .25, rough: .85, dusty: 0, tint: [1, .98, .95], air: 0, zen: [0, 0, 0], hor: [0, 0, 0], sunCol: [1, .98, .95], sunSize: .0047, stars: .5, haze: 0, earth: [0, 0],
      sites: [
        { n: L("Hố Tycho", "Tycho crater"), d: L("Rộng 85 km, khoảng 108 triệu năm tuổi.", "85 km wide, about 108 million years old."), path: [[-40.6, -10], [-42, -10.8], [-43.3, -11.3], [-44.6, -12.4], [-45, -9], [-43, -7]], clear: 1500, speed: 800, sunAz: 80, sunEl: 17 },
        { n: L("Hố Copernicus", "Copernicus crater"), d: L("Rộng 93 km, có vách bậc thang.", "93 km wide, with terraced walls."), path: [[6.2, -18.6], [8.2, -19.6], [9.7, -20.1], [11.6, -21], [12, -17.6], [9, -16.8]], clear: 1500, speed: 800, sunAz: 275, sunEl: 15 },
        { n: L("Biển Yên Tĩnh, Apollo 11", "Sea of Tranquility, Apollo 11"), d: L("Con người đặt chân lần đầu ngày 20/7/1969.", "First human footsteps, 20 July 1969."), path: [[-2.2, 28], [-.6, 25.6], [.67, 23.47], [2.2, 20.6], [4, 23], [1.5, 27.5]], clear: 900, speed: 600, sunAz: 92, sunEl: 12 } ] },
    mercury: { name: L("Sao Thủy", "Mercury"), grid: "mercury", map: "./assets/planets/mercury_2k.jpg", R: 2439473, g: 3.7, ridgy: .2, rough: .9, dusty: 0, tint: [1.02, .96, .9], air: 0, zen: [0, 0, 0], hor: [0, 0, 0], sunCol: [1.15, 1.1, 1.02], sunSize: .0121, stars: .4, haze: 0,
      sites: [ { n: L("Bồn địa Caloris", "Caloris basin"), d: L("Vết va chạm rộng khoảng 1.550 km.", "An impact scar about 1,550 km wide."), path: [[13.5, 160], [18, 161], [24, 163], [30, 165], [30, 157], [20, 155]], clear: 1900, speed: 1300, sunAz: 100, sunEl: 16 },
        { n: L("Bồn địa Rembrandt", "Rembrandt basin"), d: L("Rộng khoảng 715 km, bị một vách đá dài cắt ngang.", "About 715 km wide, cut by a long cliff."), path: [[-27, 82], [-31, 85.5], [-33, 88], [-36, 92], [-31, 95], [-26, 89]], clear: 1700, speed: 1200, sunAz: 260, sunEl: 15 } ] },
    earth: window.ExploreEras.get(0),
  };
  for (const id of Object.keys(WORLDS)) WORLDS[id].id = id;
  const ERAS = window.ExploreEras.list, at = (id, age) => (id === "earth" ? window.ExploreEras.get(age == null ? S.era : age) : WORLDS[id]), NOW = L("ngày nay", "today"), ago = (a) => (a ? num(a, a < 100 && a % 1 ? 1 : 0) + (lang === "vi" ? " triệu năm trước" : " million years ago") : t(NOW));
  const MODES = [["fly", L("✈ Bay sát mặt đất", "✈ Low flight")], ["core", L("⬇ Vào lòng hành tinh", "⬇ Into the core")], ["sea", L("🌊 Đại dương dưới băng", "🌊 Under-ice ocean")]];
  const TX = { load: L("Đang dựng địa hình từ số đo của tàu vũ trụ…", "Building the ground from spacecraft measurements…"), loadE: L("Đang dựng lại mặt đất của thời đó…", "Rebuilding the ground of that era…"), fail: L("Không mở được cảnh 3D trên máy này: ", "This device could not open the 3D scene: "), auto: L("Tự lái", "Autopilot"), speed: L("Tốc độ", "Speed"), sun: L("Mặt Trời", "Sun"), pause: L("Dừng", "Pause"), play: L("Tiếp", "Play"), cab: L("Khoang lái", "Cabin"),
    clr: L("Cách mặt đất", "Above ground"), alt: L("Cao độ", "Elevation"), spd: L("Tốc độ", "Speed"), pos: L("Vị trí", "Position"), dep: L("Độ sâu", "Depth"), tmp: L("Nhiệt độ", "Temperature"), prs: L("Áp suất", "Pressure"), grv: L("Trọng lực", "Gravity"),
    place: L("🧭 Chọn nơi", "🧭 Places"), time: L("⏳ Thời khác", "⏳ Other era"), warp: L("Bước nhảy thời gian là giả định. Chưa ai quay về quá khứ được.", "The time jump is hypothetical. Nobody can travel to the past."), recon: L("Cảnh dựng lại từ nghiên cứu địa chất.", "Scene rebuilt from geological research."), hop: L("✦ Nhảy", "✦ Jump"), skip: L("Bỏ qua ⏭", "Skip ⏭"), jumping: L("Đang nhảy tới", "Jumping to"), light: L("Ánh sáng đi mất", "Light takes"), dist: L("Quãng đường", "Distance"), hyp: L("Bước nhảy không gian là giả định, chưa có công nghệ nào làm được.", "The space jump is hypothetical. No known technology can do it."), hypo: L("GIẢ ĐỊNH", "HYPOTHETICAL"), man: L("Đang lái tay: phím mũi tên, WASD hoặc cần tròn.", "Manual flight: arrow keys, WASD or the round stick.") };
  const SRC = {
    vi: `<h2>Cái gì là thật, cái gì là mô phỏng</h2><h3>Bay sát mặt đất</h3><p>Núi, hố và hẻm vực dựng từ số đo độ cao của tàu vũ trụ, chi tiết khoảng 15 km, đúng tỉ lệ, không phóng đại chiều cao. Khe rãnh, đá và hố nhỏ hơn mức đó do máy tính tạo thêm. Tốc độ bay nhanh hơn máy bay thật rất nhiều để thấy được cảnh rộng.</p><h3>Trái Đất qua các thời</h3><p>Lục địa, núi và biển lấy từ bản dựng lại PALEOMAP của các nhà địa chất, chi tiết khoảng 28 km. Càng xưa càng kém chắc chắn, nhất là chiều cao núi. Bản đồ ngày nay dựa trên số đo và ảnh vệ tinh. Màu đất, rừng, băng, mây của thời xưa là minh họa, tính từ mô hình khí hậu đơn giản. Mốc 66 triệu năm dùng bản đồ mà nguồn ghi là 65 triệu năm. Quay về quá khứ là giả định.</p><h3>Bước nhảy không gian</h3><p>Hoàn toàn là giả định. Chưa có công nghệ nào làm được, và hình đường hầm là tưởng tượng. Quãng đường và thời gian ánh sáng đi được tính theo vị trí các hành tinh hôm nay, sai số khoảng 1%.</p><h3>Khoang lái</h3><p>Thiết kế riêng của SkywardX, lấy cảm hứng từ các khoang tàu chở người đời mới. Không liên kết với SpaceX.</p><h3>Vào lòng hành tinh</h3><p>Độ sâu, nhiệt độ và áp suất là ước tính từ sóng địa chấn và mô hình. Hình ảnh các lớp là minh họa, vì chưa ai nhìn thấy chúng. Con tàu chịu được nhiệt độ này chỉ có trong tưởng tượng.</p><h3>Đại dương dưới băng</h3><p>Các đại dương được suy ra từ số đo của tàu Galileo và Cassini. Ống khói nhiệt và sinh vật là giả định. Đến nay chưa tìm thấy sự sống ngoài Trái Đất.</p><h3>Nguồn</h3>`,
    en: `<h2>What is real, what is simulated</h2><h3>Low flight</h3><p>Mountains, craters and canyons come from spacecraft height measurements, about 15 km per detail, at true scale with no exaggeration. Gullies, rocks and craters below that size are generated. The ship flies far faster than a real aircraft so that wide views can unfold.</p><h3>Earth through time</h3><p>Continents, mountains and seas come from the PALEOMAP reconstructions by geologists, about 28 km per detail. The older the era, the less certain it is, above all the height of mountains. Today's map rests on surveys and satellite pictures. The colours of ground, forest, ice and cloud in past eras are an illustration from a simple climate model. The 66 million year stop uses the map its authors label 65 million. Travel to the past is hypothetical.</p><h3>Space jump</h3><p>Entirely hypothetical. No known technology can do it, and the tunnel is imagined. The distance and the light travel time are worked out from where the planets are today, to about 1%.</p><h3>Cabin</h3><p>SkywardX's own design, inspired by today's crew capsules. Not affiliated with SpaceX.</p><h3>Into the core</h3><p>Depths, temperatures and pressures are estimates from seismic waves and models. The look of each layer is an illustration, because nobody has seen them. A ship that survives this heat exists only in imagination.</p><h3>Under-ice ocean</h3><p>These oceans are inferred from Galileo and Cassini measurements. The vents and creatures are hypothetical. No life has been found beyond Earth so far.</p><h3>Sources</h3>`,
    list: `<p>Mars: <a href="https://doi.org/10.5281/zenodo.10820719">MOLA shape, M. A. Wieczorek</a>. Moon: <a href="https://doi.org/10.5281/zenodo.10820774">LOLA shape, M. A. Wieczorek</a>. Mercury: <a href="https://doi.org/10.5281/zenodo.10809345">shape model, J. Maia</a>. CC BY 4.0, adapted by SkywardX.</p><p>Earth through time: <a href="https://doi.org/10.5281/zenodo.5460860">PALEOMAP PaleoDEMs, C. R. Scotese &amp; N. Wright (2018)</a>, CC BY 4.0, adapted by SkywardX.</p><p>Colour maps: <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a>, CC BY 4.0.</p><p>Earth: PREM (Dziewonski &amp; Anderson, 1981). Mars: InSight (Stähler 2021; Samuel 2023; Khan 2023; Bi 2025).</p>`,
  };

  const cv = $("view"), lowEnd = matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory || 8) < 4; let renderer;
  const S = window.EXPLORE = { open: false, mode: "fly", world: "mars", era: 0, site: 0, core: "earth", sea: "europa", auto: true, play: true, cabin: true, pace: 1, sun: null, yaw: 0, pitch: 0, frames: 0, ready: false };
  const fail = (e) => { $("load").classList.remove("off"); $("load").querySelector("p").textContent = t(TX.fail) + (e && e.message || e); console.error(e); };
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); if (!renderer.capabilities.isWebGL2) throw Error("WebGL2"); } catch (e) { fail(e); return; }
  renderer.autoClear = false; renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const cam = new T.PerspectiveCamera(62, 1, 25, 900000), ccam = new T.PerspectiveCamera(62, 1, 0.05, 5), scam = new T.PerspectiveCamera(62, 1, 0.1, 400);
  const flight = new window.ExploreFlight(renderer, lowEnd), pit = new window.ExploreCockpit(renderer), jump = new window.ExploreJump(), calm = matchMedia("(prefers-reduced-motion: reduce)"); let dive = null, ocean = null, scale = Math.min(devicePixelRatio || 1, lowEnd ? 1.3 : 1.75), top = scale;
  S.flight = flight; S.pit = pit; S.jump = jump; S.get = () => ({ dive, ocean });

  function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(scale); renderer.setSize(w, h, false); const f = w < h ? 74 : 60; for (const c of [cam, ccam, scam]) { c.aspect = w / h; c.fov = f; c.updateProjectionMatrix(); } const R = document.documentElement.style, wb = $("top").offsetHeight; R.setProperty("--panel", $("panel").offsetHeight + "px"); R.setProperty("--head", wb + "px"); R.setProperty("--cut", (w <= 640 ? wb : 48) + "px"); }
  addEventListener("resize", size);

  /* ---------- controls ---------- */
  const btn = (txt, on, fn, cur) => { const b = document.createElement("button"); b.type = "button"; b.textContent = txt; b.setAttribute(cur ? "aria-current" : "aria-pressed", String(!!on)); b.onclick = fn; return b; };
  const range = (txt, min, max, step, v, fn) => { const l = document.createElement("label"), i = document.createElement("input"); l.textContent = txt; Object.assign(i, { type: "range", min, max, step, value: v }); i.setAttribute("aria-label", txt); i.oninput = () => fn(+i.value); l.append(i); return l; };
  /* how far the jump goes: along the ground, to the Moon, or between planets as they stand today (mean elements, flat orbits) */
  const ORB = { mercury: [0.38710, 0.20563, 252.2503, 77.4578, 149472.6741], earth: [1, 0.01671, 100.4646, 102.9377, 35999.3724], mars: [1.52371, 0.09339, -4.5534, -23.9436, 19140.3027] };
  function sunXY(id) { const [a, e, l, w, n] = ORB[id === "moon" ? "earth" : id], M = (l - w + n * (Date.now() / 86400000 - 10957.5) / 36525) * D2R; let E = M; for (let i = 0; i < 8; i++) E = M + e * Math.sin(E); const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), c = Math.cos(w * D2R), s = Math.sin(w * D2R); return [x * c - y * s, x * s + y * c]; }
  function route(from, to, ll, p, a0, a1) {
    let km; const pair = from + to; if (pair === "earthmoon" || pair === "moonearth") km = 384400; else if (from === to) { const [a, b] = [ll, p].map(([la, lo]) => [Math.cos(la * D2R) * Math.cos(lo * D2R), Math.cos(la * D2R) * Math.sin(lo * D2R), Math.sin(la * D2R)]); km = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * WORLDS[to].R / 1000; }
    else { const a = sunXY(from), b = sunXY(to); km = Math.hypot(a[0] - b[0], a[1] - b[1]) * 149597870.7; }
    const s = km / 299792.458; return { from, to, km, s, a0: a0 || 0, a1: a1 || 0, warp: (a0 || 0) !== (a1 || 0), kmT: km >= 1e6 ? num(km / 1e6, 0) + (lang === "vi" ? " triệu km" : " million km") : num(km, 0) + " km", sT: s >= 60 ? num(s / 60, 1) + (lang === "vi" ? " phút" : " min") : s >= 1 ? num(s, 1) + (lang === "vi" ? " giây" : " s") : num(s * 1000, 1) + (lang === "vi" ? " mili giây" : " ms") };
  }
  S.route = route;
  function hopNext() { const order = Object.keys(WORLDS), i = order.indexOf(S.world), w = order[(i + 1) % order.length]; S.seen = S.seen || {}; S.seen[S.world] = S.site; go({ world: w, site: S.seen[w] == null ? 0 : (S.seen[w] + 1) % at(w).sites.length }); }
  const hopEra = () => { const i = ERAS.findIndex((e) => e.age === at("earth").age); go({ era: ERAS[(i + 1) % ERAS.length].age, site: 0 }); };
  const bodyId = () => (S.mode === "core" ? S.core : S.sea);
  function ui() {
    document.documentElement.lang = lang; $("lang").textContent = lang === "vi" ? "EN" : "VI"; $("src").innerHTML = SRC[lang] + SRC.list; const c = btn(lang === "vi" ? "Đóng" : "Close", false, () => $("src").close()); c.style.marginTop = "10px"; $("src").append(c);
    $("modes").replaceChildren(...MODES.map(([id, n]) => btn(t(n), S.mode === id, () => go({ mode: id }), true)));
    const pl = [], B = window.ExploreDive.BODIES;
    if (S.mode === "fly") { for (const [id, w] of Object.entries(WORLDS)) pl.push(btn(t(w.name), S.world === id, () => go({ world: id, site: 0 }), true)); const gap = document.createElement("span"); gap.textContent = "│"; gap.style.opacity = ".4"; pl.push(gap); at(S.world).sites.forEach((s, i) => pl.push(btn(t(s.n), S.site === i, () => go({ site: i }), true))); }
    else { for (const id of S.mode === "core" ? ["earth", "mars"] : ["europa", "enceladus"]) pl.push(btn(t(B[id].name), bodyId() === id, () => go(S.mode === "core" ? { core: id } : { sea: id }), true)); const gap = document.createElement("span"); gap.textContent = "│"; gap.style.opacity = ".4"; pl.push(gap); B[bodyId()].layers.forEach((l, i) => pl.push(btn(t(l.n), dive && dive.i === i, () => { dive.jump(i); ui(); }, true))); }
    $("places").replaceChildren(...pl); const past = S.mode === "fly" && S.world === "earth"; $("eras").replaceChildren(...(past ? ERAS.map((e) => btn(e.age ? e.age + (lang === "vi" ? " triệu năm" : " Ma") : t(e.when), at("earth") === e, () => go({ era: e.age, site: 0 }), true)) : []));
    $("modes").hidden = $("places").hidden = !S.open; $("eras").hidden = !(S.open && past);
    const k = [btn(t(TX.place), S.open, () => { S.open = !S.open; ui(); }), btn(t(S.play ? TX.pause : TX.play), !S.play, () => { S.play = !S.play; ui(); })];
    if (S.mode === "fly" && jump.on) k.splice(1, 1, btn(t(TX.skip), false, () => jump.skip()));
    else if (S.mode === "fly") k.push(btn(t(TX.hop), false, hopNext), ...(S.world === "earth" ? [btn(t(TX.time), false, hopEra)] : []), btn(t(TX.auto), S.auto, () => setAuto(!S.auto)), range(t(TX.speed), 0.2, 2.5, 0.05, S.pace, (v) => { S.pace = v; }), range(t(TX.sun), -4, 70, 1, flight.sunEl || 25, (v) => { S.sun = v; flight.setSun(v); }));
    else k.push(range(t(TX.speed), -2, 4, 0.1, S.pace, (v) => { S.pace = v; }));
    k.push(btn(t(TX.cab), S.cabin, () => { S.cabin = !S.cabin; ui(); })); $("ctl").replaceChildren(...k);
    document.body.classList.toggle("hop", jump.on); $("cut").hidden = S.mode === "fly"; $("stick").hidden = !(S.mode === "fly" && !S.auto); $("load").querySelector("p").textContent = t(S.mode === "fly" && S.world === "earth" ? TX.loadE : TX.load); where(); size();
  }
  function where() {
    const w = $("where"); let a, b, n = "";
    if (S.mode === "fly") { const W0 = at(S.world), s = W0.sites[S.site]; a = t(W0.name) + (W0.age ? " " + ago(W0.age) : "") + " · " + t(s.n); b = t(s.d) + (W0.age ? " " + t(TX.recon) : ""); n = S.auto ? "" : t(TX.man); if (jump.on) { const r = S.way; a = t(TX.jumping) + " " + a; n = (r.from === r.to && r.warp ? "" : t(WORLDS[r.from].name) + " → " + t(W0.name) + ": " + r.kmT + ". " + t(TX.light) + " " + r.sT + ". ") + (r.warp ? ago(r.a0).replace(/^./, (q) => q.toUpperCase()) + " → " + ago(r.a1) + ". " + t(TX.warp) : t(TX.hyp)); } } else if (dive) { const B = dive.body, l = dive.layer(); a = t(B.name) + " · " + t(l.n); b = t(l.t); }
    w.children[0].textContent = a || ""; w.children[1].textContent = b || ""; $("note").textContent = n;
  }
  function setAuto(v) { S.auto = v; flight.manual = !v; flight.input.x = flight.input.y = 0; if (v) { const p = flight.site.path; let best = 0, bd = 9; p.forEach((q, i) => { const la = q[0] * D2R, lo = q[1] * D2R, d = Math.acos(Math.min(1, Math.cos(la) * Math.cos(lo) * flight.U[0] + Math.cos(la) * Math.sin(lo) * flight.U[1] + Math.sin(la) * flight.U[2])); if (d < bd) { bd = d; best = i; } }); flight.leg = best + 1; } ui(); }
  let token = 0;
  async function go(o) {
    const my = ++token, was = S.ready && S.live, here = flight.world && was === "fly" ? [flight.world.id, flight.latlon(), flight.world.age || 0] : null; Object.assign(S, o);
    if (S.mode === "fly" && here && !calm.matches) {                 // the tunnel hides the loading of the next place
      const w = at(S.world), s = w.sites[S.site]; S.way = route(here[0], S.world, here[1], s.path[0], here[2], w.age); jump.aim(); S.play = true; S.auto = true; S.open = false; ui();
      try { await jump.full(); if (my !== token) return; if (flight.world !== w) await flight.load(w); if (my !== token) return; flight.manual = false; flight.start(s); flight.gnd = flight.ground(0, 0); prof.length = 0; S.pace = 1; S.sun = null; S.yaw = S.pitch = 0; jump.arrive(); } catch (e) { if (my === token) { jump.stop(); fail(e); } }
      return;
    }
    jump.stop(); S.ready = false; $("load").classList.remove("off");
    try {
      if (S.mode === "fly") { const w = at(S.world); if (flight.world !== w) await flight.load(w); if (my !== token) return; flight.start(w.sites[S.site]); S.auto = true; flight.manual = false; S.pace = 1; }
      else { const tl = await window.ExploreTiles(); if (my !== token) return; if (!dive) dive = new window.ExploreDive.Dive(tl); if (S.mode === "sea" && !ocean) ocean = new window.ExploreDive.Ocean(tl, lowEnd); dive.start(bodyId()); S.pace = 1; }
      S.yaw = S.pitch = 0; S.live = S.mode; S.ready = true; S.frames = 0; ui(); $("load").classList.add("off");
    } catch (e) { if (my === token) fail(e); }
  }
  S.go = go;

  /* looking around and flying */
  let drag = null; cv.addEventListener("pointerdown", (e) => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); }); cv.addEventListener("pointerup", () => { drag = null; }); cv.addEventListener("pointercancel", () => { drag = null; });
  cv.addEventListener("pointermove", (e) => { if (!drag) return; const k = 0.0032; S.yaw = Math.max(-2.2, Math.min(2.2, S.yaw + (e.clientX - drag[0]) * k)); S.pitch = Math.max(-0.9, Math.min(0.9, S.pitch + (e.clientY - drag[1]) * k)); drag = [e.clientX, e.clientY]; });
  const keys = {}, K = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r", ArrowUp: "u", w: "u", ArrowDown: "b", s: "b" }, key = (e, v) => { if (e.target.tagName === "INPUT" || e.ctrlKey || e.metaKey) return; const k = K[e.key] || K[(e.key || "").toLowerCase()]; if (!k || S.mode !== "fly") return; e.preventDefault(); keys[k] = v; if (v && S.auto) setAuto(false); };
  addEventListener("keydown", (e) => key(e, 1)); addEventListener("keyup", (e) => key(e, 0));
  const st = $("stick"), dot = st.firstElementChild, stick = { x: 0, y: 0 }; const mv = (e) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 45, y = (e.clientY - r.top - r.height / 2) / 45; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; stick.x = x; stick.y = -y; dot.style.transform = `translate(${x * 37}px, ${y * 37}px)`; }, end = () => { stick.x = stick.y = 0; dot.style.transform = ""; };
  st.addEventListener("pointerdown", (e) => { st.setPointerCapture(e.pointerId); mv(e); }); st.addEventListener("pointermove", (e) => { if (e.buttons) mv(e); }); st.addEventListener("pointerup", end); st.addEventListener("pointercancel", end);
  $("hide").onclick = () => { const b = document.body.classList.toggle("bare"); $("hide").setAttribute("aria-pressed", String(b)); }; $("home").onclick = () => { location.href = "./index.html"; }; $("info").onclick = () => $("src").showModal();
  $("lang").onclick = () => { lang = lang === "vi" ? "en" : "vi"; try { localStorage.setItem("skyward_lang_v1", lang); } catch (_) {} ui(); };

  /* ---------- instruments ---------- */
  const amber = "#ffffff", ice = "#8fa3b5", mint = "#3fe0a0", F = (g, s, c, w) => { g.font = (w || 500) + " " + s + "px 'Be Vietnam Pro', system-ui, sans-serif"; g.fillStyle = c; };
  function base(sc, title) { const g = sc.g, w = sc.w, h = sc.h; g.fillStyle = "#04070a"; g.fillRect(0, 0, w, h); F(g, 20, "rgba(200,216,230,.72)", 500); g.fillText(title, 20, 36); if (title) { g.fillStyle = "rgba(200,216,230,.16)"; g.fillRect(20, 50, w - 40, 1.5); } return g; }
  /* a ring gauge */
  const ring = (g, x, y, r, k, c) => { g.lineWidth = 9; g.lineCap = "round"; g.strokeStyle = "rgba(200,216,230,.14)"; g.beginPath(); g.arc(x, y, r, 2.36, 7.07); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, 2.36, 2.36 + 4.71 * Math.max(0.004, Math.min(1, k))); g.stroke(); g.lineCap = "butt"; }, mid = (g, s, x, y) => { g.textAlign = "center"; g.fillText(s, x, y); g.textAlign = "left"; };
  function jumpScreens(a, b, c) {
    const r = S.way, W0 = at(S.world), k = jump.progress(); let g = base(a, (lang === "vi" ? "BƯỚC NHẢY · " : "JUMP · ") + t(TX.hypo)); ring(g, 256, 176, 92, k, mint); F(g, 58, "#fff", 600); mid(g, num(k * 100) + "%", 256, 196);
    g = base(b, ""); g.strokeStyle = "rgba(63,224,160,.55)"; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const q = ((i / 9 + jump.time * 0.35) % 1) ** 2.2, w = 20 + q * 480, h = 12 + q * 290; g.globalAlpha = Math.min(1, q * 3) * (1 - q * 0.7); g.strokeRect(256 - w / 2, 150 - h / 2, w, h); } g.globalAlpha = 1; g.fillStyle = "rgba(4,7,10,.72)"; g.fillRect(0, 96, 512, 112); F(g, 40, "#fff", 600); mid(g, t(W0.name), 256, 146); F(g, 24, ice); mid(g, t(W0.sites[S.site].n), 256, 186);
    if (r.warp) { const e = k * k * (3 - 2 * k), a = r.a0 + (r.a1 - r.a0) * e, now = a < 0.05; g = base(c, lang === "vi" ? "ĐỒNG HỒ THỜI GIAN" : "TIME CLOCK"); F(g, 84, mint, 600); mid(g, now ? "0" : num(a, a < 100 ? 1 : 0), 256, 146); F(g, 24, ice); mid(g, lang === "vi" ? "triệu năm trước" : "million years ago", 256, 192); g.fillStyle = "rgba(200,216,230,.16)"; g.fillRect(24, 240, 464, 5); g.fillStyle = mint; g.fillRect(24 + 464 * (1 - Math.min(1, a / 540)) - 5, 230, 10, 25); return; }
    g = base(c, t(TX.dist).toUpperCase()); F(g, 50, "#fff", 600); g.fillText(r.kmT, 20, 118); F(g, 22, ice); g.fillText(t(TX.light), 20, 178); F(g, 40, mint, 600); g.fillText(r.sT, 20, 228);
  }
  const prof = [];
  function screens() {
    const [a, b, c] = pit.screens;
    if (S.mode === "fly" && jump.on && jump.stage !== "out") jumpScreens(a, b, c);
    else if (S.mode === "fly") {
      const f = flight, [la, lo] = f.latlon(); const far = 40000; for (let i = 0; i <= 40; i++) { const q = i / 40 * far; prof[i] = f.ground(Math.sin(f.head) * q, Math.cos(f.head) * q); }
      let g = base(a, lang === "vi" ? "ĐỊA HÌNH PHÍA TRƯỚC · 40 KM" : "GROUND AHEAD · 40 KM"); const lo2 = Math.min(...prof) - 300, hi = Math.max(f.alt, ...prof) + 600, Y = (v) => 284 - (v - lo2) / (hi - lo2) * 214, X0 = (i) => 20 + i * 11.8;
      g.beginPath(); g.moveTo(20, 288); prof.forEach((p, i) => g.lineTo(X0(i), Y(p))); g.lineTo(X0(40), 288); g.closePath(); g.fillStyle = "rgba(143,163,181,.28)"; g.fill(); g.strokeStyle = "rgba(230,238,245,.85)"; g.lineWidth = 2.5; g.beginPath(); prof.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, X0(i), Y(p))); g.stroke();
      g.strokeStyle = mint; g.setLineDash([7, 8]); g.lineWidth = 2; g.beginPath(); g.moveTo(34, Y(f.alt)); g.lineTo(492, Y(f.alt) - Math.max(-60, Math.min(60, f.vs * 0.1))); g.stroke(); g.setLineDash([]); g.fillStyle = mint; g.beginPath(); g.arc(28, Y(f.alt), 7, 0, 7); g.fill();
      g = base(b, ""); const im = f.mapImage, X = (lo / 360 + 0.5) * im.width, Z = (0.5 - la / 180) * im.height, ww = 190, hh = ww * 300 / 512; g.drawImage(im, Math.max(0, Math.min(im.width - ww, X - ww / 2)), Math.max(0, Math.min(im.height - hh, Z - hh / 2)), ww, hh, 0, 0, 512, 300); g.fillStyle = "rgba(3,8,14,.34)"; g.fillRect(0, 0, 512, 300);
      const E0 = [-Math.sin(lo * D2R), Math.cos(lo * D2R), 0], hd = f.head + Math.atan2(f.N[0] * E0[0] + f.N[1] * E0[1], f.E[0] * E0[0] + f.E[1] * E0[1]); g.save(); g.translate(256, 140); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; for (const r of [45, 90]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } for (let i = 0; i < 24; i++) { const q = i * Math.PI / 12; g.beginPath(); g.moveTo(Math.sin(q) * 90, -Math.cos(q) * 90); g.lineTo(Math.sin(q) * (i % 6 ? 97 : 106), -Math.cos(q) * (i % 6 ? 97 : 106)); g.stroke(); } g.rotate(hd); g.fillStyle = mint; g.beginPath(); g.moveTo(0, -17); g.lineTo(11, 12); g.lineTo(0, 6); g.lineTo(-11, 12); g.fill(); g.restore(); F(g, 23, "#fff"); g.fillText(num(la, 2) + "°  " + num(lo, 2) + "°", 24, 282);
      g = base(c, f.world.age ? ago(f.world.age).toUpperCase() : t(f.world.name).toUpperCase() + "  ·  g " + num(f.world.g, 2) + " m/s²"); const cl = (f.alt - f.gnd) / 1000; ring(g, 134, 176, 84, cl / 8, mint); ring(g, 378, 176, 84, f.speed / 5000, "#fff"); F(g, 40, "#fff", 600); mid(g, num(cl, 1), 134, 184); mid(g, num(f.speed * 3.6), 378, 184); F(g, 18, ice); mid(g, "km", 134, 212); mid(g, "km/h", 378, 212); mid(g, t(TX.clr), 134, 284); mid(g, t(TX.spd), 378, 284);
    } else if (dive) {
      const r = dive.read(), k = (r.T + 273) / 6000; let g = base(a, t(TX.tmp).toUpperCase()); F(g, 74, amber, 700); g.fillText(num(r.T) + "°C", 20, 130); for (let i = 0; i < 30; i++) { g.fillStyle = i / 30 < k ? `hsl(${48 - i},95%,${45 + i * 0.8}%)` : "rgba(255,255,255,.10)"; g.fillRect(20 + i * 15.6, 190, 11, 64); }
      g = base(b, t(TX.dep).toUpperCase()); F(g, 84, "#fff", 700); g.fillText(num(r.km, r.km < 100 ? 1 : 0) + " km", 20, 140); F(g, 30, ice); g.fillText(t(r.layer.n), 20, 200); g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(20, 230, 470, 16); g.fillStyle = amber; g.fillRect(20, 230, 470 * Math.min(1, r.km / (dive.body.floor || dive.body.R)), 16);
      g = base(c, t(TX.prs).toUpperCase()); F(g, 66, amber, 700); g.fillText(press(r.P), 20, 125); F(g, 26, ice); g.fillText(t(TX.grv) + "  " + num(r.g, 2) + " m/s²", 20, 200);
    }
    pit.screens.forEach((s) => { s.t.needsUpdate = true; });
  }
  const press = (p) => (p >= 1 ? num(p, p < 10 ? 1 : 0) + " GPa" : num(p * 1000, p < 0.01 ? 1 : 0) + " MPa");
  let lastLayer = "";
  function read() {
    let r; if (S.mode === "fly") { const f = flight, [la, lo] = f.latlon(); r = [[TX.clr, num((f.alt - f.gnd) / 1000, 1) + " km"], [TX.alt, num(f.gnd / 1000, 1) + " km"], [TX.spd, num(f.speed * 3.6) + " km/h"], [TX.pos, num(la, 1) + "° " + num(lo, 1) + "°"]]; }
    else { const d = dive.read(); r = [[TX.dep, num(d.km, d.km < 100 ? 1 : 0) + " km"], [TX.tmp, num(d.T) + " °C"], [TX.prs, press(d.P)], [TX.grv, num(d.g, 2) + " m/s²"]]; cutaway(d); const k = dive.id + dive.i; if (k !== lastLayer) { lastLayer = k; ui(); } }
    $("read").innerHTML = r.map(([a, b]) => `<i>${t(a)}</i><b>${b}</b>`).join("");
  }
  /* slice through the body with the ship on it; layers are drawn to scale */
  function cutaway(d) {
    const c = $("cut").firstElementChild, g = c.getContext("2d"), B = dive.body, sea = !!B.floor, W0 = 308; g.clearRect(0, 0, W0, W0);
    if (!sea) { const R = 146, m = W0 / 2; let top0 = 0; for (const l of B.layers) { g.beginPath(); g.arc(m, m, R * (1 - top0 / B.R), 0, 7); g.fillStyle = l.c; g.fill(); top0 = l.km; } const y = m - R * (1 - d.km / B.R); g.strokeStyle = "rgba(7,9,15,.7)"; g.lineWidth = 4; g.beginPath(); g.moveTo(m, m - R); g.lineTo(m, y); g.stroke(); g.fillStyle = "#07090F"; g.beginPath(); g.arc(m, y, 13, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(m, y, 8, 0, 7); g.fill(); }
    else { let y0 = 8; const tot = B.floor + 8; B.layers.forEach((l, i) => { const y1 = i === B.layers.length - 1 ? 300 : 8 + 292 * l.km / tot; g.fillStyle = l.c; g.fillRect(8, y0, 292, y1 - y0); y0 = y1; }); const y = 8 + 292 * d.km / tot; g.fillStyle = "#07090F"; g.beginPath(); g.arc(154, y, 13, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(154, y, 8, 0, 7); g.fill(); }
  }

  /* ---------- frame ---------- */
  const A = new T.Color(), B2 = new T.Color(), C = new T.Color(), v = new T.Vector3(), im = new T.Quaternion(); let last = 0, acc = 0, tick = 0, slow = 0;
  function drawJump(dt) {
    if (jump.step(dt) || jump.stage !== drawJump.was) { drawJump.was = jump.stage; ui(); } const tan = Math.tan(ccam.fov * D2R / 2);
    if (jump.on) { jump.pose(tan * (1 + jump.wide / 60), cam.aspect, S.yaw, S.pitch, 0); renderer.clearDepth(); renderer.render(jump.scene, jump.cam); }
  }
  function draw(dt) {
    const w = renderer.domElement.width, h = renderer.domElement.height; renderer.clear(); const f0 = ccam.fov + (jump.on ? jump.wide : 0); if (Math.abs(cam.fov - f0) > 0.01) { cam.fov = f0; cam.updateProjectionMatrix(); }
    if (S.mode === "fly" && jump.covered) {
      drawJump(dt); A.setRGB(0.20, 0.55, 0.50); B2.setRGB(0.05, 0.16, 0.14); C.setRGB(0.6, 0.9, 1); pit.light(v.set(0, 0.25, -1).normalize(), C, 0.7, A, B2, 0.75); pit.sway(performance.now() / 1000, 2.6, 0);
    } else
    if (S.mode === "fly") {
      flight.speed = flight.site.speed * S.pace; if (!S.auto) { flight.input.x = Math.max(-1, Math.min(1, (keys.r || 0) - (keys.l || 0) + stick.x)); flight.input.y = Math.max(-1, Math.min(1, (keys.u || 0) - (keys.b || 0) + stick.y)); } if (S.play && dt) flight.step(dt); if (flight.gnd == null) flight.gnd = flight.ground(0, 0);
      flight.pose(cam, S.yaw, S.pitch); renderer.render(flight.scene, cam);
      const u = flight.u, el = u.uSun.value.y, day = Math.max(0, Math.min(1, (el + 0.12) / 0.34)); v.copy(u.uSun.value).applyQuaternion(im.setFromEuler(new T.Euler(flight.pitch + (flight.site.look || -0.1), -flight.head, -flight.roll, "YXZ")).invert());
      if (flight.world.air) { A.copy(u.uHor.value).lerp(u.uZen.value, 0.3); B2.setRGB(...(flight.world.bounce || [0.55, 0.30, 0.18])); } else { A.setRGB(0.10, 0.11, 0.13); B2.setRGB(0.55, 0.53, 0.5); } pit.light(v, u.uSunCol.value, 2.6 * Math.max(0, Math.min(1, el * 9 + 0.3)), A, B2, (flight.world.air ? 1.1 : 0.5) * (0.12 + day)); pit.sway(performance.now() / 1000, (S.play ? S.pace : 0) + jump.k * 1.8, flight.roll); if (jump.on) drawJump(dt);
    } else {
      dive.pace = S.play ? S.pace : 0; if (dt) dive.step(dt);
      if (dive.ocean()) { if (dt) ocean.step(S.play ? dt : 0, dive); ocean.pose(scam, S.yaw, S.pitch); renderer.render(ocean.scene, scam); A.setRGB(0.10, 0.22, 0.28); B2.setRGB(0.05, 0.12, 0.13); C.setRGB(0, 0, 0); pit.light(v.set(0, 0.2, -1).normalize(), C, 0, A, B2, 0.55); }
      else { dive.pose(w, h, cam.fov * D2R, S.yaw, S.pitch); renderer.render(dive.scene, dive.cam); const g = dive.glow(); C.setRGB(...g.c); A.copy(C).lerp(B2.setRGB(0.25, 0.28, 0.32), g.p > 0.05 ? 0.15 : 1); B2.copy(A).multiplyScalar(0.5); pit.light(v.set(0.25, 0.5, -1).normalize(), C, g.p * 1.1, A, B2, 0.45 + g.p * 0.5); }
      pit.sway(performance.now() / 1000, S.play ? 1.5 * Math.abs(S.pace) : 0, 0);
    }
    pit.jump(jump.k, performance.now() / 1000); if (S.cabin) { ccam.rotation.set(S.pitch, S.yaw, 0, "YXZ"); renderer.clearDepth(); renderer.render(pit.scene, ccam); }
  }
  S.draw = draw; S.tickUi = () => { read(); screens(); };
  function loop(now) {
    requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (!S.ready || document.hidden) return; const dt = Math.min(0.05, raw);
    if (!drag && S.auto) { S.yaw *= Math.exp(-dt * 0.25); S.pitch *= Math.exp(-dt * 0.25); }
    draw(dt); S.frames++; acc += dt; if (acc > 0.16) { acc = 0; read(); if (S.cabin) screens(); }
    /* keep it smooth: lower the picture size when frames are slow, raise it again when there is room */
    slow = slow * 0.95 + raw * 0.05; if (++tick % 45 === 0 && S.frames > 60 && !P.has("fixed")) { const n = slow > 0.030 ? Math.max(0.55, scale * 0.85) : slow < 0.0175 ? Math.min(top, scale * 1.08) : scale; if (Math.abs(n - scale) > 0.02) { scale = n; size(); } } S.ms = slow * 1000;
  }
  ui(); go({ mode: P.get("mode") || "fly", world: WORLDS[P.get("world")] ? P.get("world") : "mars", era: window.ExploreEras.get(P.get("era")).age, site: +(P.get("site") || 0), core: P.get("core") || "earth", sea: P.get("sea") || "europa" }).then(() => requestAnimationFrame(loop));
})();
