/* SKY-163: the page itself: places, controls, instruments, and the frame loop. SKY-165: Earth in eight eras (eras.js).
   SKY-169: flying like a game: Space to speed up, a gun, sound, weather, the Sun of this very moment, and a map to fly anywhere. */
(function () {
  "use strict";
  const T = window.THREE, $ = (id) => document.getElementById(id), P = new URLSearchParams(location.search), D2R = Math.PI / 180;
  let lang = "vi"; try { lang = P.get("lang") || localStorage.getItem("skyward_lang_v1") || window.SkyComfort.pickLang(navigator.languages || [navigator.language]); } catch (_) {} if (lang !== "en") lang = "vi";
  const L = (vi, en) => ({ vi, en }), t = (o) => o[lang], num = (v, d) => v.toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });

  const WORLDS = {
    mars: { name: L("Sao Hỏa", "Mars"), grid: "mars", map: "./assets/planets/mars_2k.jpg", R: 3389500, g: 3.72, ridgy: 1, rough: 1, dusty: 1, tint: [.84, .90, .98], air: 1, zen: [.36, .235, .15], hor: [.74, .52, .345], sunCol: [1, .93, .84], sunSize: .0031, stars: 0, haze: 5.5e-6, soft: .22,
      sites: [
        { n: L("Hẻm vực Valles Marineris", "Valles Marineris"), d: L("Dài khoảng 4.000 km, sâu tới 7 km.", "About 4,000 km long and up to 7 km deep."), path: [[-10.4, -71.5], [-11.4, -68.5], [-12.6, -64], [-13.6, -60], [-12.2, -58.4], [-9, -60.5], [-6.6, -64.6], [-6.4, -69], [-5, -72.5], [-5.2, -76.5], [-7.6, -78], [-9.4, -75]], clear: 2300, speed: 1500, sunAz: 205, sunEl: 27, view: [-7.9, -77.8, 7500, -10.6, -71], look: -0.2 },
        { n: L("Núi lửa Olympus Mons", "Olympus Mons"), d: L("Núi lửa cao nhất Hệ Mặt Trời, cao khoảng 22 km.", "The tallest volcano in the Solar System, about 22 km high."), path: [[13, -131.8], [14.8, -132.6], [18.5, -133.4], [21, -134.5], [23.8, -135], [24, -130], [18, -127.3], [13, -128.5]], clear: 2600, speed: 1900, sunAz: 250, sunEl: 20, view: [14.6, -138, 150000, 18.65, -133.9], look: -0.36 },
        { n: L("Hố Gale và núi Sharp", "Gale crater and Mount Sharp"), d: L("Nơi xe tự hành Curiosity hạ cánh năm 2012.", "Where the Curiosity rover landed in 2012."), path: [[-3.6, 138.7], [-4.5, 138.1], [-4.5, 137.1], [-5.2, 136.9], [-5.75, 137.3], [-5.6, 138], [-5, 138.6]], clear: 1300, speed: 750, sunAz: 285, sunEl: 17, view: [-3.5, 138.9, 5200, -5.1, 137.7] },
        { n: L("Mê cung Noctis", "Noctis Labyrinthus"), d: L("Mạng lưới khe nứt ở đầu tây của hẻm vực.", "A maze of troughs at the canyon's western end."), path: [[-5.2, -104], [-6.6, -101.5], [-7.2, -98.5], [-8.2, -95.5], [-7, -92], [-5, -96], [-4.4, -101]], clear: 1700, speed: 1100, sunAz: 80, sunEl: 13, view: [-4.4, -104.6, 11000, -7, -99.5] } ] },
    moon: { name: L("Mặt Trăng", "Moon"), grid: "moon", map: "./assets/planets/moon_2k.jpg", R: 1737151, g: 1.62, ridgy: .25, rough: .85, dusty: 0, tint: [1, .98, .95], air: 0, zen: [0, 0, 0], hor: [0, 0, 0], sunCol: [1, .98, .95], sunSize: .0047, stars: .5, haze: 0, earth: [0, 0],
      sites: [
        { n: L("Hố Tycho", "Tycho crater"), d: L("Rộng 85 km, khoảng 108 triệu năm tuổi.", "85 km wide, about 108 million years old."), path: [[-40.6, -10], [-42, -10.8], [-43.3, -11.3], [-44.6, -12.4], [-45, -9], [-43, -7]], clear: 1500, speed: 800, sunAz: 80, sunEl: 17, view: [-40.9, -14.3, 16000, -43.3, -11.3] },
        { n: L("Hố Copernicus", "Copernicus crater"), d: L("Rộng 93 km, có vách bậc thang.", "93 km wide, with terraced walls."), path: [[6.2, -18.6], [8.2, -19.6], [9.7, -20.1], [11.6, -21], [12, -17.6], [9, -16.8]], clear: 1500, speed: 800, sunAz: 275, sunEl: 15, view: [6.6, -22.8, 16000, 9.7, -20.1] },
        { n: L("Biển Yên Tĩnh, Apollo 11", "Sea of Tranquility, Apollo 11"), d: L("Con người đặt chân lần đầu ngày 20/7/1969.", "First human footsteps, 20 July 1969."), path: [[-2.2, 28], [-.6, 25.6], [.67, 23.47], [2.2, 20.6], [4, 23], [1.5, 27.5]], clear: 900, speed: 600, sunAz: 92, sunEl: 12 } ] },
    mercury: { name: L("Sao Thủy", "Mercury"), grid: "mercury", map: "./assets/planets/mercury_2k.jpg", R: 2439473, g: 3.7, ridgy: .2, rough: .9, dusty: 0, tint: [1.02, .96, .9], air: 0, zen: [0, 0, 0], hor: [0, 0, 0], sunCol: [1.15, 1.1, 1.02], sunSize: .0121, stars: .4, haze: 0,
      sites: [ { n: L("Bồn địa Caloris", "Caloris basin"), d: L("Vết va chạm rộng khoảng 1.550 km.", "An impact scar about 1,550 km wide."), path: [[13.5, 160], [18, 161], [24, 163], [30, 165], [30, 157], [20, 155]], clear: 1900, speed: 1300, sunAz: 100, sunEl: 16, view: [13.4, 152, 42000, 24, 161] },
        { n: L("Bồn địa Rembrandt", "Rembrandt basin"), d: L("Rộng khoảng 715 km, bị một vách đá dài cắt ngang.", "About 715 km wide, cut by a long cliff."), path: [[-27, 82], [-31, 85.5], [-33, 88], [-36, 92], [-31, 95], [-26, 89]], clear: 1700, speed: 1200, sunAz: 260, sunEl: 15, view: [-26.6, 81, 30000, -33, 87.5] } ] },
    earth: window.ExploreEras.get(0),
  };
  for (const id of Object.keys(WORLDS)) { WORLDS[id].id = id; WORLDS[id].patches = (window.ExplorePatches || []).filter((p) => p.world === id); }
  const ERAS = window.ExploreEras.list, at = (id, age) => (id === "earth" ? window.ExploreEras.get(age == null ? S.era : age) : WORLDS[id]), NOW = L("ngày nay", "today"), ago = (a) => (a ? num(a, a < 100 && a % 1 ? 1 : 0) + (lang === "vi" ? " triệu năm trước" : " million years ago") : t(NOW));
  const MODES = [["fly", L("✈ Bay sát mặt đất", "✈ Low flight")], ["core", L("⬇ Vào lòng hành tinh", "⬇ Into the core")], ["sea", L("🌊 Đại dương dưới băng", "🌊 Under-ice ocean")]];
  const TX = { load: L("Đang dựng địa hình từ số đo của tàu vũ trụ…", "Building the ground from spacecraft measurements…"), loadE: L("Đang dựng lại mặt đất của thời đó…", "Rebuilding the ground of that era…"), fail: L("Không mở được cảnh 3D trên máy này: ", "This device could not open the 3D scene: "), auto: L("Tự lái", "Autopilot"), speed: L("Tốc độ", "Speed"), boost: L("Tăng tốc", "Boost"), fire: L("Bắn", "Fire"), hopS: L("Nhảy", "Jump"), brake: L("Phanh", "Brake"), start: L("Chạm để cầm lái", "Tap to take the controls"), startS: L("Màn hình sẽ xoay ngang", "The screen turns sideways"), snd: L("🔊 Âm thanh", "🔊 Sound"), mute: L("🔇 Tắt tiếng", "🔇 Muted"), atlas: L("Bay tới đâu?", "Where to?"), tip: L("Chạm vào bất kỳ chỗ nào trên bản đồ để bay tới đó. Chấm vàng là nơi có địa hình sắc nét.", "Tap anywhere on the map to fly there. Gold dots have sharp terrain."), tipOld: L("Chạm vào bất kỳ chỗ nào trên bản đồ để bay tới đó.", "Tap anywhere on the map to fly there."), free: L("Điểm tự chọn", "Chosen point"), freeD: L("Nơi bạn vừa chọn trên bản đồ.", "The point you picked on the map."), famous: L("Nơi nổi bật", "Famous places"), hour: L("Giờ ở đây", "Local time"), wx: L("Thời tiết", "Weather"), wind: L("gió", "wind"), night: L("Ở đây đang là đêm, đèn tàu đã bật. Trời sáng sau khoảng ", "It is night here and the ship's lamps are on. Sunrise in about "), keysPC: L("A D rẽ · W S lên xuống · giữ Space tăng tốc · Shift phanh · nhấn đúp Space nhảy không gian · chuột trái bắn · chuột phải nhìn quanh", "A D turn · W S up and down · hold Space to boost · Shift brakes · double-tap Space to jump · left mouse fires · right mouse looks around"), keysTouch: L("Cần tròn để lái · Tăng tốc, Phanh, Bắn, Nhảy bên phải · kéo màn hình để nhìn quanh", "Round stick to steer · Boost, Brake, Fire, Jump on the right · drag the view to look around"), turn: L("Xoay ngang máy để lái như chơi game", "Turn the phone sideways to drive as in a game"), pause: L("Dừng", "Pause"), play: L("Tiếp", "Play"), cab: L("Khoang lái", "Cabin"),
    clr: L("Cách mặt đất", "Above ground"), alt: L("Cao độ", "Elevation"), spd: L("Tốc độ", "Speed"), pos: L("Vị trí", "Position"), dep: L("Độ sâu", "Depth"), tmp: L("Nhiệt độ", "Temperature"), prs: L("Áp suất", "Pressure"), grv: L("Trọng lực", "Gravity"),
    place: L("🧭 Chọn nơi", "🧭 Places"), time: L("⏳ Thời khác", "⏳ Other era"), warp: L("Bước nhảy thời gian là giả định. Chưa ai quay về quá khứ được.", "The time jump is hypothetical. Nobody can travel to the past."), recon: L("Cảnh dựng lại từ nghiên cứu địa chất.", "Scene rebuilt from geological research."), hop: L("✦ Nhảy", "✦ Jump"), skip: L("Bỏ qua ⏭", "Skip ⏭"), jumping: L("Đang nhảy tới", "Jumping to"), light: L("Ánh sáng đi mất", "Light takes"), dist: L("Quãng đường", "Distance"), hyp: L("Bước nhảy không gian là giả định, chưa có công nghệ nào làm được.", "The space jump is hypothetical. No known technology can do it."), hypo: L("GIẢ ĐỊNH", "HYPOTHETICAL"), man: L("", "") };

  const cv = $("view"), lowEnd = matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory || 8) < 4; let renderer;
  const S = window.EXPLORE = { mode: "fly", world: "mars", era: 0, site: 0, core: "earth", sea: "europa", auto: true, play: true, cabin: true, pace: 1, sun: null, yaw: 0, pitch: 0, frames: 0, ready: false };
  const fail = (e) => { $("load").classList.remove("off"); $("load").querySelector("p").textContent = t(TX.fail) + (e && e.message || e); console.error(e); };
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" }); if (!renderer.capabilities.isWebGL2) throw Error("WebGL2"); } catch (e) { fail(e); return; }
  renderer.autoClear = false; renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  const cam = new T.PerspectiveCamera(62, 1, 25, 900000), ccam = new T.PerspectiveCamera(62, 1, 0.05, 5), scam = new T.PerspectiveCamera(62, 1, 0.1, 400);
  /* graphics built into the processor: keep the picture sharp and take the cheaper ground instead */
  const weak = lowEnd || (() => { try { const g = renderer.getContext(), d = g.getExtension("WEBGL_debug_renderer_info"); return /Intel(?!.*Arc)|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Basic Render/i.test(String(d && g.getParameter(d.UNMASKED_RENDERER_WEBGL))); } catch (_) { return false; } })();
  const flight = new window.ExploreFlight(renderer, weak), pit = new window.ExploreCockpit(renderer, lowEnd), jump = new window.ExploreJump(), blast = new window.ExploreBlast(flight, lowEnd), sky = new window.ExploreWeather(lowEnd), sound = new window.ExploreSound(), RT = window.SkyOrbitRealtime, calm = matchMedia("(prefers-reduced-motion: reduce)"), Race = window.ExploreRace, feel = new Race.Feel(), post = new window.ExplorePost(); post.on = !lowEnd && !P.has("plain"); let dive = null, ocean = null, scale = Math.min(devicePixelRatio || 1, lowEnd ? 1.3 : 1.75), top = scale;
  S.flight = flight; S.pit = pit; S.blast = blast; S.sky = sky; S.sound = sound; S.jump = jump; S.feel = feel; S.post = post; S.get = () => ({ dive, ocean });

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
  /* the first place from number i on where the Sun is up now, so that a jump rarely lands in the dark */
  function lit(id, i) { const w = at(id), n = w.sites.length, sub = w.age ? null : subsolar(id); if (!sub) return i % n; for (let k = 0; k < n; k++) { const s = w.sites[(i + k) % n], p = s.view || s.path[0]; if (Math.sin(sub.lat * D2R) * Math.sin(p[0] * D2R) + Math.cos(sub.lat * D2R) * Math.cos(p[0] * D2R) * Math.cos((p[1] - sub.lon) * D2R) > 0.12) return (i + k) % n; } return i % n; }
  function hopNext() { S.free = null; const order = Object.keys(WORLDS), i = order.indexOf(S.world), w = order[(i + 1) % order.length]; S.seen = S.seen || {}; S.seen[S.world] = S.site; go({ world: w, site: lit(w, S.seen[w] == null ? 0 : S.seen[w] + 1) }); }
  const hopEra = () => { S.free = null; const i = ERAS.findIndex((e) => e.age === at("earth").age); go({ era: ERAS[(i + 1) % ERAS.length].age, site: 0 }); };
  const bodyId = () => (S.mode === "core" ? S.core : S.sea);
  const site = () => S.free || at(S.world).sites[S.site] || at(S.world).sites[0], touch = matchMedia("(pointer: coarse)").matches; let hint = 0;
  /* any point on the map becomes a place: arrive above it, then circle around */
  function freeSite(la, lo) { la = Math.max(-84, Math.min(84, la)); const k = 1 / Math.cos(la * D2R), R = WORLDS[S.world].R, q = (km, a) => [Math.max(-84.5, Math.min(84.5, la + Math.cos(a) * km * 1000 / R / D2R)), ((lo + Math.sin(a) * km * 1000 / R / D2R * k + 540) % 360) - 180]; return { n: L("Điểm tự chọn " + num(la, 1) + "° " + num(lo, 1) + "°", "Chosen point " + num(la, 1) + "° " + num(lo, 1) + "°"), d: TX.freeD, view: [...q(26, 3.5), 3200, la, lo], path: [0, 1, 2, 3, 4, 5].map((i) => q(30, 0.6 + i * 1.047)), clear: 900, sunAz: 120, sunEl: 26 }; }
  function ui() {
    document.documentElement.lang = lang; $("lang").textContent = lang === "vi" ? "EN" : "VI";
    const k = [btn(t(TX.place), false, openAtlas), btn(t(S.play ? TX.pause : TX.play), !S.play, () => { S.play = !S.play; ui(); })], flying = S.mode === "fly";
    if (flying && jump.on) k.splice(1, 1, btn(t(TX.skip), false, () => jump.skip()));
    else if (flying) k.push(...(touch ? [] : [btn(t(TX.hop), false, hopNext)]), ...(S.world === "earth" ? [btn(t(TX.time), false, hopEra)] : []), btn(t(TX.auto), S.auto, () => setAuto(!S.auto)));
    else k.push(range(t(TX.speed), -2, 4, 0.1, S.pace, (v) => { S.pace = v; }));
    k.push(btn(t(TX.cab), S.cabin, () => { S.cabin = !S.cabin; ui(); }), btn(t(sound.on ? TX.snd : TX.mute), sound.on, () => { sound.set(!sound.on); ui(); })); $("ctl").replaceChildren(...k);
    const play = flying && !jump.on; document.body.classList.toggle("hop", jump.on); $("cut").hidden = flying; $("stick").hidden = !(play && touch); $("pad").hidden = !(play && touch); $("aim").hidden = !play; $("dial").hidden = $("mini").hidden = !(play && touch); $("start").hidden = !(flying && touch && !S.started); $("start").children[1].textContent = t(TX.start); $("start").children[2].textContent = t(TX.startS); document.body.classList.toggle("mouse", play && !touch); document.body.classList.toggle("touch", play && touch); for (const [id, x] of [["p-hop", TX.hopS], ["p-fire", TX.fire], ["p-boost", TX.boost], ["p-brake", TX.brake]]) { $(id).lastElementChild.textContent = t(x); $(id).setAttribute("aria-label", t(x)); }
    $("load").querySelector("p").textContent = t(flying && S.world === "earth" ? TX.loadE : TX.load); if ($("atlas").open) atlas(); where(); size();
  }
  /* the one screen for "where to": what to do, which world, which era, any point on its map, or a famous place */
  function openAtlas() { sound.wake(); keysUp(); $("atlas").showModal(); atlas(); }
  const pick = (o) => { $("atlas").close(); go(Object.assign({ free: null }, o)); };
  function atlas() {
    const flying = S.mode === "fly", B = window.ExploreDive.BODIES; $("a-title").textContent = t(TX.atlas); $("a-close").setAttribute("aria-label", lang === "vi" ? "Đóng" : "Close"); $("a-close").onclick = () => $("atlas").close();
    $("modes").replaceChildren(...MODES.map(([id, n]) => btn(t(n), S.mode === id, () => pick({ mode: id }), true))); $("mapbox").hidden = !flying;
    if (!flying) { $("eras").replaceChildren(); $("worlds").replaceChildren(...(S.mode === "core" ? ["earth", "mars"] : ["europa", "enceladus"]).map((id) => btn(t(B[id].name), bodyId() === id, () => pick(S.mode === "core" ? { core: id } : { sea: id }), true))); const g = document.createElement("div"); g.className = "grid"; g.append(...B[bodyId()].layers.map((l, i) => btn(t(l.n), dive && dive.i === i, () => { dive.jump(i); $("atlas").close(); ui(); }, true))); $("places").replaceChildren(g); return; }
    const id = atlas.world || S.world, W0 = at(id); $("worlds").replaceChildren(...Object.entries(WORLDS).map(([k, w]) => btn(t(w.name), k === id, () => { atlas.world = k; atlas(); }, true))); $("eras").hidden = id !== "earth"; $("eras").replaceChildren(...(id === "earth" ? ERAS.map((e) => btn(e.age ? e.age + (lang === "vi" ? " triệu năm" : " Ma") : t(e.when), W0 === e, () => { S.era = e.age; atlas(); }, true)) : []));
    $("a-tip").textContent = t(W0.age ? TX.tipOld : TX.tip); const out = [], by = new Map(); W0.sites.forEach((s, i) => { const g = t(s.g || TX.famous); if (!by.has(g)) by.set(g, []); by.get(g).push([s, i]); });
    for (const [g, l] of by) { const h = document.createElement("h3"), d = document.createElement("div"); h.textContent = g; d.className = "grid"; d.append(...l.map(([s, i]) => btn(t(s.n), S.live === "fly" && flight.site === s, () => pick({ world: id, site: i }), true))); out.push(h, d); } $("places").replaceChildren(...out); drawMap(id, W0);
  }
  $("atlas").addEventListener("close", () => { atlas.world = null; });
  async function drawMap(id, w) {
    const c = $("amap"), g = c.getContext("2d"), my = drawMap.n = (drawMap.n || 0) + 1; let im = null; try { if (flight.world === w && flight.mapImage) im = flight.mapImage; else if (w.age) im = await flight.chart(w); else im = await new T.ImageLoader().loadAsync(w.photo || w.map); } catch (e) { console.warn(e); } if (my !== drawMap.n) return;
    g.fillStyle = "#0b0f16"; g.fillRect(0, 0, 1440, 720); if (im) g.drawImage(im, 0, 0, 1440, 720); const X = (lo) => (lo / 360 + 0.5) * 1440, Y = (la) => (0.5 - la / 180) * 720; const sub = w.age ? null : subsolar(id);
    if (sub) { g.fillStyle = "rgba(2,4,12,.55)"; const a = sub.lat * D2R; for (let x = 0; x < 1440; x += 4) { const h = (x / 4 - 180 - sub.lon) * D2R, la = Math.atan(-Math.cos(h) / (Math.tan(a) || 1e-6)) / D2R; if (a > 0) g.fillRect(x, Y(la), 4, 720); else g.fillRect(x, 0, 4, Y(la)); } }
    for (const s of w.sites) { const p = s.view ? s.view.slice(3) : s.path[0]; g.fillStyle = "rgba(0,0,0,.6)"; g.beginPath(); g.arc(X(p[1]), Y(p[0]), 12, 0, 7); g.fill(); g.fillStyle = "#ffd27a"; g.beginPath(); g.arc(X(p[1]), Y(p[0]), 8, 0, 7); g.fill(); }
    if (flight.world === w) { const [la, lo] = flight.latlon(); g.strokeStyle = "#3fe0a0"; g.lineWidth = 5; g.beginPath(); g.arc(X(lo), Y(la), 17, 0, 7); g.stroke(); }
  }
  $("amap").onclick = (e) => { const q = $("amap").getBoundingClientRect(), lo = (e.clientX - q.left) / q.width * 360 - 180, la = 90 - (e.clientY - q.top) / q.height * 180, id = atlas.world || S.world; const w = S.world; S.world = id; const f = freeSite(la, lo); S.world = w; pick({ world: id, site: 0, free: f }); };
  /* where the Sun stands right now */
  function subsolar(id) { const n = id[0].toUpperCase() + id.slice(1), d = new Date(S.clock || Date.now()); try { return RT.eqjToBody(RT.bodyBasis(n, d), RT.sunDirFrom(n, d)); } catch (e) { console.warn(e); return null; } }
  let skyAt = 0;
  function heavens(force) {
    const w = flight.world, now = performance.now(); if (!w || (!force && now - skyAt < 1500)) return; skyAt = now; const d = new Date(S.clock || Date.now()), sub = w.age ? null : subsolar(w.id); flight.sub = sub ? [sub.lat, sub.lon] : null; flight.setSun(flight.site.sunEl == null ? 24 : flight.site.sunEl);
    if (w.id === "moon") { try { const e = RT.eqjToBody(RT.bodyBasis("Moon", d), RT.earthDirFrom("Moon", d)); w.earth = [e.lat, e.lon]; } catch (_) {} }
    if (w.id === "mars" && S.ls == null) { try { S.ls = RT.solarLongitude("Mars", d); } catch (_) { S.ls = 200; } }
    const [la, lo] = flight.latlon(), px = w.sea && flight.u.uMap.value.image.data, i = (Math.min(719, Math.max(0, Math.floor((90 - la) * 4))) * 1440 + Math.min(1439, Math.max(0, Math.floor((lo + 180) * 4)))) * 4; S.wx = window.ExploreWeather.report({ world: w.id, lat: la, lon: lo, h: flight.gnd || 0, el: flight.sunEl(), ls: S.ls || 0, veg: px && px.length ? px[i + 3] / 255 : 0, heat: w.heat, decl: sub ? sub.lat : 0, slot: Math.floor(+d / 480000) + (w.age || 0) }); if (S.force) Object.assign(S.wx, S.force); sky.set(S.wx, force);
    flight.near(force);
  }
  const RATE = { earth: 15, mars: 360 / 24.6598, moon: 360 / 708.734, mercury: 360 / 4222.6 }, hourAngle = () => { const [, lo] = flight.latlon(); return ((lo - flight.sub[1] + 540) % 360) - 180; };
  function hourText() { if (!flight.sub) return null; const m = Math.floor(((hourAngle() / 15 + 12 + 24) % 24) * 60); return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
  function dawnText() { const h = ((-90 - hourAngle() + 720) % 360) / RATE[flight.world.id]; return h > 48 ? num(h / 24) + (lang === "vi" ? " ngày." : " days.") : h >= 1.5 ? num(h) + (lang === "vi" ? " giờ." : " hours.") : num(Math.max(1, h * 60)) + (lang === "vi" ? " phút." : " minutes."); }
  function where() {
    const w = $("where"); let a, b, n = "";
    if (S.mode === "fly") { const W0 = at(S.world), s = site(); a = t(W0.name) + (W0.age ? " " + ago(W0.age) : "") + " · " + t(s.n); b = t(s.d) + (W0.age ? " " + t(TX.recon) : ""); n = flight.site && flight.sub && flight.sunEl() < -4 && hint < 1 ? t(TX.night) + dawnText() : S.turn && innerHeight > innerWidth ? t(TX.turn) : hint < 2 ? t(touch ? TX.keysTouch : TX.keysPC) : ""; if (jump.on) { const r = S.way; a = t(TX.jumping) + " " + a; n = (r.from === r.to && r.warp ? "" : t(WORLDS[r.from].name) + " → " + t(W0.name) + ": " + r.kmT + ". " + t(TX.light) + " " + r.sT + ". ") + (r.warp ? ago(r.a0).replace(/^./, (q) => q.toUpperCase()) + " → " + ago(r.a1) + ". " + t(TX.warp) : t(TX.hyp)); } } else if (dive) { const B = dive.body, l = dive.layer(); a = t(B.name) + " · " + t(l.n); b = t(l.t); }
    w.children[0].textContent = a || ""; w.children[1].textContent = b || ""; $("note").textContent = n;
  }
  function setAuto(v) { S.auto = v; flight.manual = !v; flight.input.x = flight.input.y = 0; if (v) { const p = flight.site.path; let best = 0, bd = 9; p.forEach((q, i) => { const la = q[0] * D2R, lo = q[1] * D2R, d = Math.acos(Math.min(1, Math.cos(la) * Math.cos(lo) * flight.U[0] + Math.cos(la) * Math.sin(lo) * flight.U[1] + Math.sin(la) * flight.U[2])); if (d < bd) { bd = d; best = i; } }); flight.leg = best + 1; } ui(); }
  async function land(s) { flight.manual = false; flight.start(s); heavens(true); await flight.near(true); flight.gnd = flight.ground(0, 0); flight.alt = flight.gnd + (s.view ? s.view[2] : s.clear); flight.speed = flight.cruise(); blast.reset(); S.pace = 1; S.yaw = S.pitch = 0; hint = 0; clearTimeout(land.a); clearTimeout(land.b); land.a = setTimeout(() => { hint = 1; where(); }, 9000); land.b = setTimeout(() => { hint = 2; where(); }, 22000); }
  let token = 0;
  async function go(o) {
    const my = ++token, was = S.ready && S.live, here = flight.world && was === "fly" ? [flight.world.id, flight.latlon(), flight.world.age || 0] : null; Object.assign(S, o);
    if (S.mode === "fly" && here && !calm.matches) {                 // the tunnel hides the loading of the next place
      const w = at(S.world), s = site(); S.way = route(here[0], S.world, here[1], s.path[0], here[2], w.age); jump.aim(); sound.jump(); S.play = true; S.auto = true; ui();
      try { await jump.full(); if (my !== token) return; if (flight.world !== w) await flight.load(w); if (my !== token) return; await land(s); if (my !== token) return; prof.length = 0; jump.arrive(); } catch (e) { if (my === token) { jump.stop(); fail(e); } }
      return;
    }
    jump.stop(); S.ready = false; $("load").classList.remove("off");
    try {
      if (S.mode === "fly") { const w = at(S.world); if (flight.world !== w) await flight.load(w); if (my !== token) return; await land(site()); if (my !== token) return; S.auto = true; }
      else { const tl = await window.ExploreTiles(); if (my !== token) return; if (!dive) dive = new window.ExploreDive.Dive(tl); if (S.mode === "sea" && !ocean) ocean = new window.ExploreDive.Ocean(tl, lowEnd); dive.start(bodyId()); S.pace = 1; }
      S.yaw = S.pitch = 0; S.live = S.mode; S.ready = true; S.frames = 0; ui(); $("load").classList.add("off");
    } catch (e) { if (my === token) fail(e); }
  }
  S.go = go;

  /* looking around and flying */
  /* mouse: left fires at the pointer, right looks around. Touch: drag looks around, the round buttons do the rest */
  let drag = null; const point = { x: 0, y: 0.12, fire: false, boost: false, brake: false }, aimAt = (x, y) => { point.x = x / innerWidth * 2 - 1; point.y = 1 - y / innerHeight * 2; const q = $("aim").style; q.left = x + "px"; q.top = y + "px"; };
  cv.addEventListener("contextmenu", (e) => e.preventDefault()); cv.addEventListener("pointerdown", (e) => { sound.wake(); cv.setPointerCapture(e.pointerId); if (e.pointerType === "mouse" && e.button === 0 && S.mode === "fly") { aimAt(e.clientX, e.clientY); point.fire = true; } else drag = [e.clientX, e.clientY, e.pointerId]; });
  const up = (e) => { if (e.pointerType === "mouse") point.fire = false; drag = null; }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && S.mode === "fly" && !drag) aimAt(e.clientX, e.clientY); if (!drag || drag[2] !== e.pointerId) return; const k = 0.0032; S.yaw = Math.max(-2.2, Math.min(2.2, S.yaw + (e.clientX - drag[0]) * k)); S.pitch = Math.max(-0.9, Math.min(0.9, S.pitch + (e.clientY - drag[1]) * k)); drag[0] = e.clientX; drag[1] = e.clientY; });
  cv.addEventListener("wheel", (e) => { e.preventDefault(); if (S.mode === "fly") S.pace = Math.max(0.3, Math.min(2.5, S.pace * Math.exp(-e.deltaY * 0.0008))); }, { passive: false });
  const keys = {}, K = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r", ArrowUp: "u", w: "u", ArrowDown: "b", s: "b" }; let tapAt = 0; function keysUp() { for (const k in keys) keys[k] = 0; point.fire = point.boost = point.brake = false; }
  const key = (e, v) => { if (e.target.tagName === "INPUT" || e.ctrlKey || e.metaKey || e.altKey || $("atlas").open) return; const n = (e.key || "").toLowerCase(), k = K[e.key] || K[n]; if (S.mode !== "fly") return; if (v) sound.wake();
    if (e.code === "Space") { e.preventDefault(); if (v && !e.repeat) { const now = e.timeStamp; if (now - tapAt < 320 && !jump.on) { tapAt = 0; point.boost = false; hopNext(); return; } tapAt = now; } point.boost = !!v; return; }
    if (e.key === "Shift") { point.brake = !!v; return; } if (n === "f") { point.fire = !!v; return; } if (v && !e.repeat && n === "j" && !jump.on) { hopNext(); return; } if (v && !e.repeat && n === "v") { S.cabin = !S.cabin; ui(); return; } if (v && !e.repeat && n === "m") { sound.set(!sound.on); ui(); return; }
    if (!k) return; e.preventDefault(); keys[k] = v; if (v && S.auto) setAuto(false); };
  addEventListener("keydown", (e) => key(e, 1)); addEventListener("keyup", (e) => key(e, 0)); addEventListener("blur", keysUp);
  const st = $("stick"), dot = st.firstElementChild, stick = { x: 0, y: 0 }; const mv = (e) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 45, y = (e.clientY - r.top - r.height / 2) / 45; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; stick.x = x; stick.y = -y; dot.style.transform = `translate(${x * 37}px, ${y * 37}px)`; }, end = () => { stick.x = stick.y = 0; dot.style.transform = ""; };
  st.addEventListener("pointerdown", (e) => { sound.wake(); st.setPointerCapture(e.pointerId); if (S.auto) setAuto(false); mv(e); }); st.addEventListener("pointermove", (e) => { if (e.buttons) mv(e); }); st.addEventListener("pointerup", end); st.addEventListener("pointercancel", end);
  for (const [id, k] of [["p-fire", "fire"], ["p-boost", "boost"], ["p-brake", "brake"]]) { const b = $(id), on = (v) => { if (point[k] !== v && v) { feel.buzz(12, performance.now()); if (k !== "fire") sound.servo(k === "boost"); } point[k] = v; b.classList.toggle("on", v); }; b.addEventListener("pointerdown", (e) => { on(true); sound.wake(); try { b.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } }); for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, () => on(false)); b.addEventListener("contextmenu", (e) => e.preventDefault()); } $("p-hop").onclick = () => { sound.wake(); if (!jump.on) hopNext(); };
  document.addEventListener("visibilitychange", () => { keysUp(); sound.hush(document.hidden); }); document.addEventListener("click", (e) => { if (e.target.closest("button")) { sound.wake(); sound.click(); } });
  $("hide").onclick = () => { const b = document.body.classList.toggle("bare"); $("hide").setAttribute("aria-pressed", String(b)); }; const home = () => { Race.Screen.free(); if (history.length > 1 && document.referrer.startsWith(location.origin + "/")) history.back(); else location.replace("./index.html"); }; $("home").onclick = home;
  /* SKY-166: Android's Back asks window.SkyBack first (MainActivity); without it Back would close the whole app */
  window.SkyBack = { back() { if ($("atlas").open) $("atlas").close(); else if (document.body.classList.contains("menu")) $("menu").click(); else if (document.body.classList.contains("bare")) $("hide").click(); else home(); return true; } };

  /* SKY-171: the first touch turns the phone's screen sideways and hands over the controls */
  $("start").onclick = () => { S.started = true; sound.wake(); feel.on = true; feel.buzz(20, performance.now()); Race.Screen.wide().then((ok) => { S.turn = !ok; setTimeout(size, 250); }); setAuto(false); }; feel.on = touch && !calm.matches;
  const menu = (v) => { document.body.classList.toggle("menu", v); $("menu").setAttribute("aria-expanded", String(v)); }; $("menu").onclick = () => menu(!document.body.classList.contains("menu")); cv.addEventListener("pointerdown", () => menu(false));
  $("lang").onclick = () => { lang = lang === "vi" ? "en" : "vi"; try { localStorage.setItem("skyward_lang_v1", lang); } catch (_) {} ui(); };

  /* ---------- instruments ---------- */
  const amber = "#ffffff", ice = "#8fa3b5", mint = "#3fe0a0", F = (g, s, c, w) => { g.font = (w || 500) + " " + s + "px 'Be Vietnam Pro', system-ui, sans-serif"; g.fillStyle = c; };
  function base(sc, title) { const g = sc.g, w = sc.w, h = sc.h; g.fillStyle = "#04070a"; g.fillRect(0, 0, w, h); F(g, 20, "rgba(200,216,230,.72)", 500); g.fillText(title, 20, 36); if (title) { g.fillStyle = "rgba(200,216,230,.16)"; g.fillRect(20, 50, w - 40, 1.5); } return g; }
  /* a ring gauge */
  const ring = (g, x, y, r, k, c) => { g.lineWidth = 9; g.lineCap = "round"; g.strokeStyle = "rgba(200,216,230,.14)"; g.beginPath(); g.arc(x, y, r, 2.36, 7.07); g.stroke(); g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, 2.36, 2.36 + 4.71 * Math.max(0.004, Math.min(1, k))); g.stroke(); g.lineCap = "butt"; }, mid = (g, s, x, y) => { g.textAlign = "center"; g.fillText(s, x, y); g.textAlign = "left"; };
  function jumpScreens(a, b, c) {
    const r = S.way, W0 = at(S.world), k = jump.progress(); let g = base(a, (lang === "vi" ? "BƯỚC NHẢY · " : "JUMP · ") + t(TX.hypo)); ring(g, 256, 176, 92, k, mint); F(g, 58, "#fff", 600); mid(g, num(k * 100) + "%", 256, 196);
    g = base(b, ""); g.strokeStyle = "rgba(63,224,160,.55)"; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const q = ((i / 9 + jump.time * 0.35) % 1) ** 2.2, w = 20 + q * 480, h = 12 + q * 290; g.globalAlpha = Math.min(1, q * 3) * (1 - q * 0.7); g.strokeRect(256 - w / 2, 150 - h / 2, w, h); } g.globalAlpha = 1; g.fillStyle = "rgba(4,7,10,.72)"; g.fillRect(0, 96, 512, 112); F(g, 40, "#fff", 600); mid(g, t(W0.name), 256, 146); F(g, 24, ice); mid(g, t(site().n), 256, 186);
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
      g = base(c, f.world.age ? ago(f.world.age).toUpperCase() : t(f.world.name).toUpperCase() + "  ·  g " + num(f.world.g, 2) + " m/s²"); const cl = (f.alt - f.gnd) / 1000; ring(g, 134, 176, 84, cl / 8, mint); ring(g, 378, 176, 84, f.speed / (f.cruise() * 5), f.boost > 0.2 ? "#ffb35c" : "#fff"); F(g, 40, "#fff", 600); mid(g, num(cl, 1), 134, 184); mid(g, num(f.speed * 3.6), 378, 184); F(g, 18, ice); mid(g, "km", 134, 212); mid(g, "km/h", 378, 212); mid(g, t(TX.clr), 134, 284); mid(g, t(TX.spd), 378, 284);
    } else if (dive) {
      const r = dive.read(), k = (r.T + 273) / 6000; let g = base(a, t(TX.tmp).toUpperCase()); F(g, 74, amber, 700); g.fillText(num(r.T) + "°C", 20, 130); for (let i = 0; i < 30; i++) { g.fillStyle = i / 30 < k ? `hsl(${48 - i},95%,${45 + i * 0.8}%)` : "rgba(255,255,255,.10)"; g.fillRect(20 + i * 15.6, 190, 11, 64); }
      g = base(b, t(TX.dep).toUpperCase()); F(g, 84, "#fff", 700); g.fillText(num(r.km, r.km < 100 ? 1 : 0) + " km", 20, 140); F(g, 30, ice); g.fillText(t(r.layer.n), 20, 200); g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(20, 230, 470, 16); g.fillStyle = amber; g.fillRect(20, 230, 470 * Math.min(1, r.km / (dive.body.floor || dive.body.R)), 16);
      g = base(c, t(TX.prs).toUpperCase()); F(g, 66, amber, 700); g.fillText(press(r.P), 20, 125); F(g, 26, ice); g.fillText(t(TX.grv) + "  " + num(r.g, 2) + " m/s²", 20, 200);
    }
    pit.screens.forEach((s) => { s.t.needsUpdate = true; });
  }
  /* the dial and the round map of the phone */
  function hud() {
    const f = flight, up = f.alt - f.gnd; Race.dial($("dial"), { k: Math.min(1, f.speed / (f.cruise() * 5.2)), boost: f.boost, speed: num(f.speed * 3.6), under: up < 1000 ? num(up) + " m" : num(up / 1000, 1) + " km" }); if (S.frames % 6) return;
    const c = $("mini"), g = c.getContext("2d"), im = f.mapImage; if (!im) return; if (c.width !== 208) c.width = c.height = 208; const [la, lo] = f.latlon(), E0 = [-Math.sin(lo * D2R), Math.cos(lo * D2R), 0], hd = f.head + Math.atan2(f.N[0] * E0[0] + f.N[1] * E0[1], f.E[0] * E0[0] + f.E[1] * E0[1]), k = 208 / (im.width * 0.055), X = (lo / 360 + 0.5) * im.width, Y = (0.5 - la / 180) * im.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 208, 208); g.save(); g.beginPath(); g.arc(104, 104, 99, 0, 7); g.clip(); g.fillStyle = "#0a0e14"; g.fillRect(0, 0, 208, 208); g.translate(104, 104); g.rotate(-hd); g.scale(k, k); g.drawImage(im, -X, -Y); for (const s of f.world.sites) { const p = s.view ? s.view.slice(3) : s.path[0]; g.fillStyle = "#ffd27a"; g.beginPath(); g.arc((p[1] / 360 + 0.5) * im.width - X, (0.5 - p[0] / 180) * im.height - Y, 5 / k, 0, 7); g.fill(); } g.restore();
    g.lineWidth = 5; g.strokeStyle = "rgba(247,243,234,.85)"; g.beginPath(); g.arc(104, 104, 99, 0, 7); g.stroke(); g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 3; g.beginPath(); g.moveTo(104, 84); g.lineTo(118, 120); g.lineTo(104, 111); g.lineTo(90, 120); g.closePath(); g.stroke(); g.fill(); g.save(); g.translate(104, 104); g.rotate(-hd); g.fillStyle = "#ff5a48"; g.font = "700 22px 'Be Vietnam Pro', system-ui, sans-serif"; g.textAlign = "center"; g.fillText(lang === "vi" ? "B" : "N", 0, -74); g.restore();
  }
  const press = (p) => (p >= 1 ? num(p, p < 10 ? 1 : 0) + " GPa" : num(p * 1000, p < 0.01 ? 1 : 0) + " MPa");
  let lastLayer = "";
  function read() {
    let r; if (S.mode === "fly") { const f = flight, [la, lo] = f.latlon(); r = [[TX.clr, num((f.alt - f.gnd) / 1000, 1) + " km"], [TX.alt, num(f.gnd / 1000, 1) + " km"], [TX.spd, num(f.speed * 3.6) + " km/h"], [TX.pos, num(la, 1) + "° " + num(lo, 1) + "°"]]; const h = hourText(); if (h) r.push([TX.hour, h]); if (S.wx) { r.push([TX.wx, t(S.wx.name)], [TX.tmp, num(S.wx.temp) + " °C" + (S.wx.wind ? ", " + t(TX.wind) + " " + num(S.wx.wind) + " m/s" : "")]); } }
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
  const vel = new T.Vector3(), A = new T.Color(), B2 = new T.Color(), C = new T.Color(), v = new T.Vector3(), im = new T.Quaternion(); let last = 0, acc = 0, tick = 0, slow = 0;
  function drawJump(dt) {
    if (jump.step(dt) || jump.stage !== drawJump.was) { drawJump.was = jump.stage; ui(); } const tan = Math.tan(ccam.fov * D2R / 2);
    if (jump.on) { jump.pose(tan * (1 + jump.wide / 60), cam.aspect, S.yaw, S.pitch, 0); renderer.clearDepth(); renderer.render(jump.scene, jump.cam); }
  }
  function draw(dt) {
    const w = renderer.domElement.width, h = renderer.domElement.height; renderer.clear(); const f0 = ccam.fov + (jump.on ? jump.wide : 0) + (S.mode === "fly" && !calm.matches ? flight.boost * 11 : 0); if (Math.abs(cam.fov - f0) > 0.01) { cam.fov = f0; cam.updateProjectionMatrix(); }
    if (S.mode === "fly" && jump.covered) {
      sound.frame({ world: "moon", speed: 900, boost: 0.6, load: 0, wind: 0, rain: 0, sand: 0, jump: jump.k }); drawJump(dt); A.setRGB(0.20, 0.55, 0.50); B2.setRGB(0.05, 0.16, 0.14); C.setRGB(0.6, 0.9, 1); pit.light(v.set(0, 0.25, -1).normalize(), C, 0.7, A, B2, 0.75); pit.sway(performance.now() / 1000, 2.6, 0);
    } else
    if (S.mode === "fly") {
      heavens(); flight.pace = S.pace; const gp = Race.gamepad(); if (gp && !jump.on) { if ((gp.x || gp.y || gp.boost || gp.brake > 0.1) && S.auto) setAuto(false); if (gp.hop && !S.gpHop) hopNext(); S.gpHop = gp.hop; if (gp.lookX || gp.lookY) { S.yaw = Math.max(-2.2, Math.min(2.2, S.yaw - gp.lookX * dt * 1.8)); S.pitch = Math.max(-0.9, Math.min(0.9, S.pitch - gp.lookY * dt * 1.2)); } } flight.boosting = (point.boost || !!(gp && gp.boost)) && S.play; flight.brake = S.play && !S.auto ? Math.max(point.brake ? 1 : 0, gp ? gp.brake : 0) : 0; if (!S.auto) { flight.input.x = Math.max(-1, Math.min(1, (keys.r || 0) - (keys.l || 0) + stick.x + (gp ? gp.x : 0))); flight.input.y = Math.max(-1, Math.min(1, (keys.u || 0) - (keys.b || 0) + stick.y + (gp ? gp.y : 0))); } if (S.play && dt) flight.step(dt);
      const u0 = flight.u.uSun.value.y, day0 = Math.max(0, Math.min(1, (u0 + 0.12) / 0.34)); vel.set(Math.sin(flight.head) * flight.speed, flight.vs, -Math.cos(flight.head) * flight.speed); if (S.play && dt && sky.step(dt, vel, day0, flight.world.id === "mars", Math.exp(-Math.max(0, flight.alt - flight.gnd - 1500) / 5000))) sound.thunder(1500 + Math.random() * 6000);
      flight.murk = sky.k.murk; flight.hazy = sky.k.haze; if (flight.world.air) flight.u.uCloud.value = flight.world.sea ? Math.max(flight.world.cloud - 0.5, 0) + sky.k.cloud : 0; flight.u.uNight.value = (flight.world.air ? 0 : 1) + (calm.matches ? 0 : sky.flash * 14);
      flight.pose(cam, S.yaw, S.pitch);
      if (S.play && dt) {
        const up = flight.alt - flight.gnd, now = performance.now(); if (flight.crash) { const k = flight.crash; flight.crash = 0; S.crashes = (S.crashes || 0) + 1; feel.hit(k); feel.crash(k, now); sound.crash(k); blast.burst(flight.x, flight.y, flight.gnd, 14 + 20 * k); }
        if (flight.scrape > 0.6) { feel.buzz(26, now); if (S.frames % 2 === 0) for (let i = 0; i < 3; i++) blast.puff({ X: flight.x + Math.sin(flight.head) * 26 + (Math.random() - 0.5) * 14, Y: flight.y + Math.cos(flight.head) * 26 + (Math.random() - 0.5) * 14, h: flight.gnd + 3, vx: Math.sin(flight.head) * flight.speed * 0.8 + (Math.random() - 0.5) * 60, vy: Math.cos(flight.head) * flight.speed * 0.8 + (Math.random() - 0.5) * 60, vz: 10 + Math.random() * 40, s: 1.1, life: 0.3 + Math.random() * 0.4, c: [2.8, 1.6, 0.6], a: 1, glow: 1, fall: 1 }); }
        feel.step(dt, { boost: flight.boost, low: Math.max(0, 1 - up / 140) * Math.min(1, flight.speed / 400), wind: Math.min(1, sky.k.wind / 24) * (flight.world.air ? 1 : 0), scrape: flight.scrape || 0, brake: flight.brake * Math.min(1, flight.speed / 500), gun: Math.min(1, blast.shake) }, calm.matches);
      }
      cam.rotation.x += feel.x; cam.rotation.y += feel.y; cam.rotation.z += feel.z;
      if (S.play && dt) { if (point.fire && !jump.on) { cam.updateMatrixWorld(); if (blast.fire(v.set(point.x, point.y, 0.5).unproject(cam).normalize())) sound.shot(); } for (const h of blast.step(dt, S.wx ? S.wx.wind : 0)) sound.boom(flight.world.id, h.dist, h.size); blast.devils(!!(S.wx && S.wx.devils), dt, day0); } $("aim").classList.toggle("hot", point.fire);
      blast.px.uPx.value = h / (2 * Math.tan(cam.fov * D2R / 2)); renderer.render(flight.scene, cam); sky.draw(renderer, cam); post.draw(renderer, cam, flight.u.uSun.value, flight.u.uSunCol.value, { rush: calm.matches ? 0 : Math.min(1, flight.boost * 0.9 + (flight.speed > 900 ? 0.1 : 0)), hurt: feel.flash, sunlit: 1 - sky.k.murk });
      sound.frame({ world: flight.world.id, speed: flight.speed, boost: flight.boost, load: flight.turn * 1.5, wind: Math.min(1, sky.k.wind / 20), rain: sky.rain, sand: sky.sand, jump: jump.k, still: !S.play, scrape: flight.scrape || 0, low: Math.max(0, 1 - (flight.alt - flight.gnd) / 140), brake: flight.brake || 0 }); pit.wet(sky.rain, sky.sand, flight.speed);
      const u = flight.u, el = u.uSun.value.y, day = Math.max(0, Math.min(1, (el + 0.12) / 0.34)); v.copy(u.uSun.value).applyQuaternion(im.setFromEuler(new T.Euler(flight.pitch + (flight.site.look || -0.1), -flight.head, -flight.roll, "YXZ")).invert());
      if (flight.world.air) { A.copy(u.uHor.value).lerp(u.uZen.value, 0.3); B2.setRGB(...(flight.world.bounce || [0.55, 0.30, 0.18])); } else { A.setRGB(0.10, 0.11, 0.13); B2.setRGB(0.55, 0.53, 0.5); } pit.light(v, u.uSunCol.value, 2.6 * Math.max(0, Math.min(1, el * 9 + 0.3)), A, B2, (flight.world.air ? 1.1 : 0.5) * (0.12 + day)); pit.sway(performance.now() / 1000, (S.play ? 0.6 + flight.boost * 1.6 + sky.k.wind * 0.05 : 0) + jump.k * 1.8 + (calm.matches ? 0 : blast.shake * 3 + feel.amount * 22), flight.roll); if (jump.on) drawJump(dt);
    } else {
      sound.frame({ world: "moon", speed: 300, boost: 0, load: 0, wind: 0, rain: 0, sand: 0, jump: 0, still: !S.play }); pit.wet(0, 0, 0); dive.pace = S.play ? S.pace : 0; if (dt) dive.step(dt);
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
    draw(dt); S.frames++; acc += dt; if (S.mode === "fly" && !$("dial").hidden && S.frames % 2 === 0) hud(); $("hurt").style.opacity = feel.flash > 0.02 ? String(feel.flash * 0.8) : "0"; if (acc > 0.16) { acc = 0; read(); if (S.cabin) screens(); }
    /* keep it smooth: lower the picture size when frames are slow, raise it again when there is room */
    slow = slow * 0.95 + raw * 0.05; if (++tick % 45 === 0 && S.frames > 60 && !P.has("fixed")) { const n = slow > 0.030 ? Math.max(0.55, scale * 0.85) : slow < 0.0175 ? Math.min(top, scale * 1.08) : scale; if (Math.abs(n - scale) > 0.02) { scale = n; size(); } } S.ms = slow * 1000;
    if (raw > 0.12 && S.frames > 2 && tick % 3 === 0 && scale > 0.3 && !P.has("fixed")) { scale = Math.max(0.3, scale * 0.6); size(); }   // a very slow machine should not wait a minute for that
  }
  ui(); go({ mode: P.get("mode") || "fly", world: WORLDS[P.get("world")] ? P.get("world") : "mars", era: window.ExploreEras.get(P.get("era")).age, site: P.has("site") ? +P.get("site") : lit(WORLDS[P.get("world")] ? P.get("world") : "mars", 0), free: null, core: P.get("core") || "earth", sea: P.get("sea") || "europa" }).then(() => { requestAnimationFrame(loop); if (P.has("pick")) { $("atlas").showModal(); atlas(); } });
})();
