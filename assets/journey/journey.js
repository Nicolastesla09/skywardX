/* SKY-179: the page itself: the loop, steering by finger, keys and game pad, words, sound, pause, end card and the settings.
   URL for tests: ?t=seconds&auto=1&q=low|mid|high&lang=vi|en&mute=1&view=cockpit&freeze=1 */
(function () {
  "use strict";
  const T = window.THREE, R = window.JourneyRoute, F = window.JourneyFlight, D = window.JourneyDamage, $ = (id) => document.getElementById(id), P = new URLSearchParams(location.search), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (_) {} return null; };
  let lang = P.get("lang") || store("skyward_lang_v1") || window.SkyComfort.pickLang(navigator.languages || [navigator.language]); if (lang !== "en") lang = "vi";
  const calmQuery = matchMedia("(prefers-reduced-motion: reduce)"), calm = () => calmQuery.matches || store("skw_motion_v1") === "reduce";
  const touch = matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints || 0) > 0;
  { const k = Number(store("skw_ui_scale_v1")); if (k > 1) document.documentElement.style.setProperty("--ts", String(Math.min(1.4, k))); }
  const X = (o) => o[lang];
  const home = () => { window.ExploreRace.Screen.free(); if (history.length > 1 && document.referrer.startsWith(location.origin + "/")) history.back(); else location.replace("./index.html"); };
  const fail = (text) => { $("start").hidden = true; $("broken").hidden = false; $("b-text").textContent = text; $("b-reload").textContent = X(R.TEXT.reload); $("b-home").textContent = X(R.TEXT.home); $("b-home").focus(); };
  $("b-home").onclick = $("s-home").onclick = $("h-home").onclick = $("e-home").onclick = $("home").onclick = home; $("b-reload").onclick = () => location.reload();

  /* ---------------- the machine ---------------- */
  const weak = touch || (navigator.deviceMemory || 8) < 4;
  const qName = ["low", "mid", "high"].includes(P.get("q")) ? P.get("q") : (navigator.deviceMemory || 8) < 3 ? "low" : weak ? "mid" : "high";
  const Q = { low: { low: true, near: 26, mid: 260, far: 700, ahead: 7, ratio: 1 }, mid: { low: false, near: 22, mid: 300, far: 760, ahead: 9, ratio: 1.5 }, high: { low: false, near: 44, mid: 420, far: 1200, ahead: 10, ratio: 1.5 } }[qName];
  const cv = $("view"); let renderer = null;
  try { renderer = new T.WebGLRenderer({ canvas: cv, antialias: qName !== "low", powerPreference: "high-performance" }); if (!renderer.capabilities.isWebGL2) throw new Error("WebGL2"); } catch (e) { console.warn(e); fail(X(R.TEXT.noGl)); return; }
  renderer.autoClear = false; renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.info.autoReset = false;
  const errors = []; addEventListener("error", (e) => errors.push(String(e.message))); addEventListener("unhandledrejection", (e) => errors.push(String(e.reason && e.reason.message || e.reason)));
  renderer.debug.checkShaderErrors = true;
  let lost = false; cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; sound.hush(true); fail(X(R.TEXT.lost)); });

  const scene = new T.Scene(), world = new window.JourneyWorld.World(scene, Q), doom = new window.JourneyDoom.Doom(scene, Q), beasts = new window.JourneyBeasts.Beasts(scene, Q.low), ship = new window.JourneyShip.Ship(scene), views = new window.JourneyShip.Cameras();
  doom.rocks(world.forest.mat);
  const falling = new window.JourneyDoom.Hazards(scene), glass = new D.Glass(), wounds = new D.Wounds(scene, window.JourneyWorld.COMMON, window.JourneyWorld.U);
  const sound = new window.ExploreSound(), feel = new window.ExploreRace.Feel(), post = qName === "low" ? null : new window.ExplorePost(); feel.on = true;
  if (P.get("mute") === "1") sound.on = false;
  let pit = null; const pitDir = new T.Vector3(), inv = new T.Quaternion(), skyC = new T.Color(), gndC = new T.Color();
  for (const set of world.forest.sets) for (const l of set) l.m.layers.set(1);
  world.forest.rock.m.layers.set(1);

  /* ---------------- state ---------------- */
  let challenge = P.get("mode") === "challenge", S = R.create(0, { challenge }), phase = "load", view = P.get("view") === "cockpit" ? "cockpit" : "out", time = 0, snap = true;
  const auto = P.get("auto") === "1", freeze = P.get("freeze") === "1", sh = { x: 0, y: 0, z: 0, u: 0, v: 0, s: 0, yaw: 0, pitch: 0, roll: 0 };
  const keys = {}, hold = { boost: false, brake: false }, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, look = { id: null, x: 0, y: 0 };
  let padState = null;
  function input() {
    const k = (a, b) => (keys[a] || keys[b] ? 1 : 0);
    let x = k("arrowright", "d") - k("arrowleft", "a"), y = k("arrowup", "w") - k("arrowdown", "s"), boost = hold.boost || !!keys[" "], brake = hold.brake || !!keys.shift;
    if (stick.id !== null) { x += stick.x; y += stick.y; }
    if (padState) { x += padState.x; y += padState.y; boost = boost || padState.boost; brake = brake || padState.brake > 0.2; views.look.yaw = -padState.lookX * 1.6; views.look.pitch = padState.lookY * 0.5; }
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1), boost, brake, active: stick.id !== null || boost || brake || x !== 0 || y !== 0, auto };
  }
  const release = () => { for (const k in keys) keys[k] = false; hold.boost = hold.brake = false; stick.id = look.id = null; $("stick").classList.remove("on"); $("stick").firstChild.style.transform = ""; $("boost").classList.remove("on"); $("brake").classList.remove("on"); };

  /* ---------------- words ---------------- */
  function words() {
    const t = R.TEXT; document.documentElement.lang = lang; document.title = X(t.title) + " · SkywardX";
    $("s-title").textContent = $("h-title").textContent = X(t.title); $("s-intro").textContent = X(t.intro); $("s-how").textContent = X(touch ? t.howTouch : t.howKeys); $("s-go").textContent = X(phase === "load" ? t.loading : t.scenic); $("s-hard").textContent = X(phase === "load" ? t.loading : t.hard); $("s-modes").textContent = X(t.modes); $("g-score").querySelector("span").textContent = X(t.score); scoreCard(); $("s-home").textContent = X(t.home); $("journey-free").textContent = X(t.freeStart);
    $("h-title").textContent = X(t.paused); $("h-go").textContent = X(t.resume); $("h-again").textContent = $("e-again").textContent = X(t.replay); $("h-home").textContent = $("e-home").textContent = X(t.home);
    $("e-title").textContent = X(t.endTitle); $("e-free").textContent = X(t.free); $("e-src").textContent = X(t.source);
    $("e-facts").textContent = ""; for (const f of t.facts) { const li = document.createElement("li"); li.textContent = X(f); $("e-facts").appendChild(li); }
    $("boost").querySelector("span").textContent = X(t.boost); $("brake").querySelector("span").textContent = X(t.brake);
    $("g-wave").querySelector("span").textContent = X(t.wave); $("g-hull").querySelector("span").textContent = X(t.hull); $("rear").firstElementChild.textContent = X(t.rear);
    for (const [id, k] of [["home", "home"], ["pause", "pause"], ["sound", "sound"], ["eye", "view"], ["lang", "lang"]]) { $(id).setAttribute("aria-label", X(t[k])); $(id).title = X(t[k]); }
    $("lang").textContent = $("s-lang").textContent = lang === "vi" ? "EN" : "VI"; $("s-lang").setAttribute("aria-label", X(t.lang));
    shown.cap = shown.clock = null; if (alarm.part) $("alarm").textContent = X(t.cracked[alarm.part]);
  }
  const swap = () => { lang = lang === "vi" ? "en" : "vi"; store("skyward_lang_v1", lang); words(); if (phase !== "load") paint(); };
  $("lang").onclick = $("s-lang").onclick = swap;

  /* ---------------- the words and dials over the picture ---------------- */
  const shown = { cap: null, clock: null };
  function hud() {
    const c = R.CAPTIONS.find((q) => S.t >= q.t && S.t < q.to) || null, key = c ? c.t + lang : "";
    if (shown.cap !== key) { shown.cap = key; if (c) $("cap").textContent = X(c.text); $("cap").classList.toggle("on", !!c); $("badge").textContent = c ? X(R.BADGE[c.badge]) : ""; }
    const clock = R.clockText(S.t, lang); if (shown.clock !== clock) { shown.clock = clock; $("clock").firstElementChild.textContent = clock; }
    const w = $("g-wave"); w.hidden = S.wave === null;
    if (S.wave !== null) { w.querySelector("b").textContent = Math.round(S.gap / 5) * 5 + " m"; w.querySelector("i").style.transform = "scaleX(" + clamp(1 - (S.gap - 45) / 800, 0.04, 1).toFixed(3) + ")"; w.classList.toggle("near", S.gap < 200); }
    const h = $("g-hull"); h.querySelector("b").textContent = Math.round(S.hull) + " %"; h.querySelector("i").style.transform = "scaleX(" + (S.hull / 100).toFixed(3) + ")";
    h.hidden = S.hull > 99.5 && S.wave === null && !S.challenge; map();
    const sc = $("g-score"); sc.hidden = !S.challenge; if (S.challenge) sc.querySelector("b").textContent = num(S.score);
  }

  /* ---------------- a hurt ship ---------------- */
  const BEST = "skyward_journey_best_v1";   // a game score, nothing more
  const best = () => { try { return Number((JSON.parse(store(BEST) || "{}") || {})[R.chapter.id]) || 0; } catch (_) { return 0; } };
  const alarm = { part: "", at: -99 }, note = { at: -99 }, wound = new T.Vector3(), jet = new T.Vector3(), spots = [];
  let result = null;
  function struck(k) {
    alarm.part = S.hitPart; alarm.at = S.clock; $("alarm").textContent = X(R.TEXT.cracked[S.hitPart]);
    feel.hit(k); feel.crash(k, performance.now()); sound.crash(k);
    /* two short notes of the alarm, then the frame complaining */
    for (let i = 0; i < 4; i++) setTimeout(() => sound.beep(i % 2 ? 640 : 880, i % 2 ? 620 : 860, 0.1, 0.16, "square"), 120 + i * 210);
    setTimeout(() => { sound.beep(96, 52, 0.16, 1.3, "sawtooth"); sound.hit(sound.brown, "bandpass", 260, 60, 0.7, 1.5); }, 260);
    const c = S.cracks.filter((q) => q.part === S.hitPart).sort((a, b) => b.t - a.t)[0];
    if (c) { pose(); ship.group.position.set(sh.x, sh.y, sh.z); ship.group.updateMatrixWorld(); wounds.burst(ship.world(c, wound), S.speed, calm()); }
  }
  function say(text) { note.at = S.clock; $("toast").textContent = text; }
  let warned = false, kept = -99;   // a saved place keeps the line for its two seconds
  /* after each step: the knock, the points, the saved place, the ship lost and found */
  function events() {
    const ahead = S.challenge && F.hazards(R.chapter, S).length > 0; if (ahead && !warned) say(X(R.TEXT.warn)); warned = ahead;
    if (S.hit) struck(S.hit);
    if (S.caught) { feel.hit(0.9); feel.crash(0.8, performance.now()); sound.crash(0.7); }
    if (S.nearNow) { if (S.clock - kept > 2 || S.clock < kept) say(X(R.TEXT.nearMiss) + " +" + S.nearNow); sound.beep(520, 1040, 0.08, 0.18, "triangle"); }
    if (S.saved) { kept = S.clock; say(X(R.TEXT.saved) + (R.TEXT.savedAt[S.checkpoint] ? ": " + X(R.TEXT.savedAt[S.checkpoint]) : "")); sound.beep(660, 990, 0.12, 0.35, "sine"); }
    if (S.back) { snap = true; views.has = false; feel.trauma = 0; heard = {}; world.forest.at = -1e9; alarm.at = note.at = -99; alarm.part = ""; wounds.clear(); ship.trails.forEach((t) => { t.started = false; }); }
  }
  function signals() {
    const still = calm(), since = S.clock - alarm.at, on = phase === "fly" || phase === "hold";
    $("alarm").style.opacity = on && since < 3.5 && !S.broken ? Math.min(1, (3.5 - since) * 2).toFixed(2) : 0;
    $("toast").style.opacity = on && S.clock - note.at < 2 && !S.broken ? Math.min(1, (2 - S.clock + note.at) * 2).toFixed(2) : 0;
    /* a lamp that swells a little more than once a second; steady and faint when calm was asked for */
    $("lamp").style.opacity = !on || S.broken || since > 2.4 ? 0 : still ? 0.16 : (0.5 * (0.5 - 0.5 * Math.cos(since * Math.PI * 2 * 1.25))).toFixed(3);
    $("gauges").classList.toggle("flick", !still && since < 0.9 && Math.floor(since * 6) % 3 === 1);
    const fade = $("fade"), k = S.broken ? clamp((S.broken - 0.5) / 1.4, 0, 1) : 0;
    fade.style.opacity = k.toFixed(2); fade.style.visibility = k ? "visible" : "hidden"; if (k && !fade.firstChild.textContent.length) fade.firstChild.textContent = X(R.TEXT.broke); if (!k) fade.firstChild.textContent = "";
  }
  /* the little drawing of the ship: which sides are torn, and the last one struck */
  function map() {
    const h = $("g-hull"), hurt = new Set(S.cracks.map((c) => c.part));
    h.classList.toggle("torn", S.cracks.length > 0); h.classList.toggle("bad", S.hull < 35);
    for (const p of $("ship-map").children) { p.classList.toggle("hurt", hurt.has(p.dataset.p)); p.classList.toggle("now", p.dataset.p === alarm.part && S.clock - alarm.at < 4); }
  }
  function scoreCard() {
    const t = R.TEXT;
    $("e-score").textContent = !result ? "" : X(t.mode) + ": " + X(result.challenge ? t.hard : t.scenic) + (result.challenge ? ". " + X(t.score) + ": " + num(result.score) + ". " + (result.record ? X(t.newBest) + " " : X(t.best) + ": " + num(result.best) + ". ") + X(t.nearMiss) + ": " + result.near + ". " + X(t.breaks) + ": " + result.breaks + "." : "");
  }

  /* ---------------- cabin ---------------- */
  const num = (v, d) => Number(v).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { maximumFractionDigits: d || 0 });
  function screens() {
    const D = window.ExploreDisplays, [a, b, c] = pit.screens, vi = lang === "vi", x = R.midX(S.s) + S.u, alt = Math.max(0, sh.y - R.surface(x, S.s)), hdg = Math.round((180 - sh.yaw * 57.3 + 360) % 360), thr = clamp(0.45 + 0.55 * S.boost - 0.35 * S.brake, 0, 1);
    pit.push = Math.max(0.12, S.boost) * (1 - S.brake * 0.9);
    const o = { num, pitch: sh.pitch, roll: -sh.roll, vs: S.vy, v: S.speed, spd: S.speed * 3.6, alt, hdg, auto: S.auto, boost: S.boost > 0.3, low: alt < 8, brake: S.brake };
    D.attitude(a, o);
    D.page(b, vi ? "HÀNH TRÌNH 66 TRIỆU NĂM" : "66 MILLION YEARS AGO", [[vi ? "Giờ hôm đó" : "Time that day", R.clockText(S.t, lang)], [vi ? "Đã bay" : "Flown", num(S.s / 1000, 1) + " km", S.s / R.S_END], [vi ? "Sóng phía sau" : "Wave behind", S.wave === null ? "-" : num(S.gap) + " m", S.wave === null ? null : clamp(1 - (S.gap - 45) / 800, 0, 1)], [vi ? "Độ cao" : "Height", num(alt) + " m"]].map((r) => (r[2] == null ? r.slice(0, 2) : r)));
    D.engines(c, Object.assign(o, { thr, heat: clamp(0.3 + 0.3 * S.boost + 0.3 * window.JourneyWorld.U.uFire.value, 0, 1), title: vi ? "ĐỘNG CƠ" : "ENGINES", words: vi ? ["LỰC ĐẨY %", "NHIỆT °C"] : ["THRUST %", "HEAT °C"], list: [[vi ? "Vỏ tàu" : "Hull", num(S.hull) + " %", S.hull < 50 ? "#ffb347" : null], [vi ? "Va chạm" : "Impacts", String(S.contacts)], [vi ? "Phanh" : "Brake", S.brake > 0.1 ? "ON" : "OFF"], [vi ? "Lái tự động" : "Autopilot", S.auto ? "ON" : "OFF"]] }));
    D.page(pit.wings[0], vi ? "BÊN NGOÀI" : "OUTSIDE", [[vi ? "Khói" : "Smoke", num(window.JourneyWorld.U.uSmoke.value * 100) + " %", window.JourneyWorld.U.uSmoke.value], [vi ? "Lửa" : "Fire", num(window.JourneyWorld.U.uFire.value * 100) + " %", window.JourneyWorld.U.uFire.value], [vi ? "Địa điểm" : "Place", vi ? "Bờ Vịnh" : "Gulf coast"]]);
    D.page(pit.wings[1], vi ? "TÀU" : "SHIP", [["O₂", "21 %", 0.84], [vi ? "Áp suất khoang" : "Cabin", "101 kPa", 0.86], [vi ? "Vỏ tàu" : "Hull", num(S.hull) + " %", S.hull / 100]], vi ? "Số liệu của tàu là mô phỏng" : "The ship's own figures are simulated");
    const jolt = !calm() && S.clock - alarm.at < 0.9 && frames % 3 === 0;   // the needles jump just after a knock
    pit.dials(jolt ? "--" : num(o.spd), jolt ? "---" : String(hdg).padStart(3, "0"), jolt ? "--" : num(alt), S.auto);
    for (const q of [...pit.screens, ...pit.wings]) q.t.needsUpdate = true;
  }
  function setView(v) {
    view = v === "cockpit" || (v === undefined && view === "out") ? "cockpit" : "out";
    if (view === "cockpit" && !pit) { try { pit = new window.ExploreCockpit(renderer, weak); } catch (e) { console.warn(e); errors.push("cockpit: " + e.message); view = "out"; } }
    $("eye").setAttribute("aria-pressed", String(view === "cockpit")); document.body.classList.toggle("cab", view === "cockpit"); snap = true; views.has = false; if (pit) pit.fresh = true;
  }

  /* ---------------- sounds of this ride on top of the cabin's ---------------- */
  let own = null, heard = {};
  function noises(dt, fx) {
    const c = sound.c; if (!c || !sound.on) return;
    if (!own) {
      const loop = (type, f, q) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(); s.buffer = sound.brown; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k); k.connect(g); g.connect(sound.out); s.start(0, Math.random() * 2); return { k, g }; };
      own = { wave: loop("lowpass", 300, 0.5), hiss: loop("bandpass", 900, 0.4), quake: loop("lowpass", 70, 0.9) };
    }
    const t = c.currentTime, still = phase !== "fly", to = (p, v) => p.setTargetAtTime(v, t, 0.2), r = still ? 0 : fx.roar;
    to(own.wave.g.gain, r * r * 1.5 + r * 0.25); to(own.wave.k.frequency, 140 + 750 * r * r); to(own.hiss.g.gain, r * r * r * 0.5); to(own.quake.g.gain, still ? 0 : fx.quake * 1.3);
    const once = (name, at, fn) => { if (S.t >= at && S.t < at + 1 && !heard[name]) { heard[name] = true; fn(); } };
    once("impact", R.IMPACT, () => sound.hit(sound.brown, "lowpass", 180, 30, 0.35, 5)); once("shock", R.SHOCK, () => sound.boom("earth", 300, 1.1)); once("blast", R.BLAST, () => sound.boom("earth", 100, 1.4));
  }

  /* ---------------- one picture ---------------- */
  let fx = { shake: 0, flash: 0, roar: 0, quake: 0 }, frames = 0, stats = { calls: 0, triangles: 0 }, fps = 60, rearOn = false, size = { w: 0, h: 0 };
  function pose() {
    const mx = R.midX(S.s), slope = (R.midX(S.s + 12) - R.midX(S.s - 12)) / 24, rise = (R.midY(S.s + 20) - R.midY(S.s - 20)) / 40, sp = Math.max(60, S.speed);
    sh.s = S.s; sh.u = S.u; sh.v = S.v; sh.x = mx + S.u; sh.y = R.midY(S.s) + S.v; sh.z = -S.s;
    sh.yaw = -Math.atan(slope + S.vu / sp); sh.pitch = Math.atan(rise + S.vy / sp) * 0.8; sh.roll = clamp(-S.vu * 0.011 - (R.midX(S.s + 60) - 2 * mx + R.midX(S.s - 60)) * 0.006, -0.75, 0.75);
  }
  function draw(dt) {
    const still = calm(), narrow = size.w < size.h;
    pose();
    world.update(S.s, S.t, time, snap);
    renderer.toneMappingExposure = R.curve([[60, 1], [90, 1.08], [120, 1.45], [152, 1.4], [165, 1.3]], S.t);   // the eye opens in the dark
    fx = doom.update(S.t, time, sh, S, still);
    falling.update(F.hazards(R.chapter, S), time);
    beasts.update(S.t, time, sh);
    const soot = clamp((S.t - 80) / 80, 0, 1), damp = clamp((S.t - 150) / 8, 0, 1);
    ship.update(sh.x, sh.y, sh.z, sh.yaw, sh.pitch, sh.roll, S.boost, time, soot, S.caught || S.gap < 70 ? 1 : damp);
    /* a moment to look back at the sea, when nobody is steering */
    const g = S.t > 128 && S.t < 133.8 && S.idle > 2 && !still ? Math.min(1, Math.min(S.t - 128, 133.8 - S.t) / 0.9) : 0; views.glance = g * g * (3 - 2 * g);
    if (phase === "fly") feel.step(dt, { boost: S.boost, low: 0, wind: fx.quake * 2 + fx.roar * fx.roar, scrape: S.scrape, brake: S.brake, gun: 0 }, still);
    views.update(dt, sh, { snap, cockpit: view === "cockpit", calm: still, boost: S.boost, brake: S.brake, portrait: narrow, glance: views.glance, gap: S.gap, shx: feel.x * 0.5 + (still ? 0 : (fx.shake + clamp((160 - S.gap) / 90, 0, 1) * 0.7) * 0.009 * Math.sin(time * 33)), shy: feel.y * 0.5 + (still ? 0 : fx.shake * 0.008 * Math.sin(time * 41 + 1)) });
    ship.show(view !== "cockpit");
    const cam = views.cam;
    ship.damage(S.cracks, S.clock, cam.position);
    spots.length = 0; for (let i = 0; i < S.cracks.length && view !== "cockpit"; i++) spots.push(ship.world(S.cracks[i], new T.Vector3()));
    wounds.update(dt, S.hull, spots, view !== "cockpit" ? ship.engine(jet) : null, S.speed); world.sky.position.set(0, 0, 0);
    renderer.info.reset(); renderer.setScissorTest(false); renderer.setViewport(0, 0, size.w, size.h); renderer.clear(); renderer.render(scene, cam);
    if (post) post.draw(renderer, cam, window.JourneyWorld.SUN, window.JourneyWorld.U.uSunCol.value, { rush: still ? 0 : clamp(S.boost * 0.9, 0, 1), hurt: clamp(feel.flash * 0.7, 0, 1), sunlit: clamp(1 - window.JourneyWorld.U.uSmoke.value * 1.4, 0, 1) });
    if (view === "cockpit" && pit) {
      const U = window.JourneyWorld.U;
      if (pit.fresh || frames % 8 === 0) { screens(); pit.fresh = false; }
      inv.copy(cam.quaternion).invert(); pitDir.copy(window.JourneyWorld.SUN).applyQuaternion(inv);
      skyC.copy(U.uHor.value).lerp(U.uZen.value, 0.35); gndC.copy(U.uGnd.value);
      pit.light(pitDir, U.uSunCol.value, 1.6, skyC, gndC, 0.35); pit.wet(S.gap < 90 ? 0.8 : 0, clamp((S.t - 78) / 90, 0, 0.5), S.speed); pit.sway(time, (0.7 + S.boost) + (still ? 0 : fx.shake * 6 + feel.amount * 20), sh.roll * 0.3); pit.jump(0, time);
      if (views.glance < 0.05) { glass.set(S.cracks, S.clock, S.hull); glass.draw(renderer); }
      const look = views.look; pit.look(look.pitch, views.cab.fov * Math.PI / 360); views.cab.rotation.set(look.pitch - 0.02, look.yaw + views.glance * Math.PI, 0, "YXZ"); renderer.clearDepth(); if (views.glance < 0.05) renderer.render(pit.scene, views.cab);
    }
    /* the rear camera while the sea is behind */
    $("spray").style.opacity = S.wave === null || phase === "end" ? 0 : clamp((175 - S.gap) / 90, 0, still ? 0.35 : 0.9).toFixed(2);
    rearOn = S.wave !== null && S.gap < 1000 && S.t < 160 && views.glance < 0.05 && phase !== "end";
    $("rear").hidden = !rearOn;
    if (rearOn) {
      /* in the cabin it is a small mirror hung from the top of the frame */
      const cab = view === "cockpit", w = Math.round(narrow ? Math.min(cab ? 170 : 220, size.w * 0.52) : cab ? Math.min(150, size.w * 0.19) : Math.min(250, size.w * 0.27)), h = Math.round(w / 2.4), top = narrow ? 196 : cab ? 56 : 62, left = Math.round((size.w - w) / 2);
      const e = $("rear").style; e.left = left + "px"; e.top = top + "px"; e.width = w + "px"; e.height = h + "px";
      world.sky.scale.setScalar(1); renderer.setViewport(left, size.h - top - h, w, h); renderer.setScissor(left, size.h - top - h, w, h); renderer.setScissorTest(true); renderer.clear(); renderer.render(scene, views.rear); renderer.setScissorTest(false);
    }
    stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles; frames++; snap = false;
  }
  const paint = () => { hud(); signals(); draw(0); };

  /* ---------------- going ---------------- */
  function advance(dt) {
    padState = window.ExploreRace.gamepad();
    const inp = input();
    for (let left = dt; left > 1e-6; left -= 1 / 60) {
      R.step(S, inp, Math.min(left, 1 / 60));
      events();
    }
    if (S.scrape > 0.5) feel.buzz(30, performance.now());
    if (S.done) finish();
  }
  function finish() {
    if (phase === "end") return; phase = "end"; release(); signals();
    const top = best(); result = { challenge: S.challenge, score: S.score, near: S.near, breaks: S.breaks, best: Math.max(top, S.score), record: S.challenge && S.score > top };
    if (result.record) store(BEST, JSON.stringify({ [R.chapter.id]: S.score }));
    scoreCard(); $("end").hidden = false; controls(false); $("e-again").focus(); window.ExploreRace.Screen.free(); }
  function controls(on) { if (!on) for (const id of ["alarm", "toast", "lamp", "fade"]) { $(id).style.opacity = 0; if (id === "fade") $(id).style.visibility = "hidden"; } for (const id of ["pedals", "stick"]) $(id).hidden = !on || !touch && id === "stick"; $("clock").hidden = !on; $("gauges").hidden = !on; $("pause").hidden = !on; $("eye").hidden = !on; if (!on) { $("cap").classList.remove("on"); $("rear").hidden = true; shown.cap = null; } }
  function go() {
    phase = "fly"; $("start").hidden = $("hold").hidden = $("end").hidden = true; $("top").hidden = false; controls(true); release(); if (document.activeElement) document.activeElement.blur(); last = 0;
  }
  function pause() { if (phase !== "fly") return; phase = "hold"; release(); $("hold").hidden = false; $("h-go").focus(); sound.hush(true); }
  function resume() { if (phase !== "hold") return; sound.hush(false); go(); }
  function restart() { S = R.create(0, { challenge }); heard = {}; snap = true; feel.trauma = 0; world.forest.at = -1e9; alarm.at = note.at = -99; alarm.part = ""; result = null; wounds.clear(); ship.trails.forEach((t) => { t.started = false; }); go(); }
  const begin = (hard) => { challenge = hard; sound.wake(); if (touch && !auto) window.ExploreRace.Screen.wide().then(resize); S = R.create(S.t, { challenge }); go(); };
  $("s-go").onclick = () => begin(false); $("s-hard").onclick = () => begin(true);
  $("h-go").onclick = resume; $("pause").onclick = pause; $("h-again").onclick = () => { sound.hush(false); restart(); }; $("e-again").onclick = restart;
  $("eye").onclick = () => setView();
  const waves = () => { $("waves").setAttribute("d", sound.on ? "M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11" : "M16 9.5l5 5M21 9.5l-5 5"); $("sound").setAttribute("aria-pressed", String(sound.on)); };
  $("sound").onclick = () => { sound.set(!sound.on); waves(); };
  window.SkyBack = { back() { if (phase === "fly") pause(); else home(); return true; } };
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

  /* ---------------- hands ---------------- */
  cv.addEventListener("pointerdown", (e) => {
    sound.wake(); if (phase !== "fly") return; cv.setPointerCapture(e.pointerId);
    if (e.button === 2 || stick.id !== null) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; return; }
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; const st = $("stick"); st.hidden = false; st.style.left = e.clientX + "px"; st.style.top = e.clientY + "px"; st.classList.add("on");
  });
  cv.addEventListener("pointermove", (e) => {
    if (e.pointerId === stick.id) {
      let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy; const l = Math.hypot(dx, dy), max = 58; if (l > max) { stick.ox += dx * (1 - max / l); stick.oy += dy * (1 - max / l); dx *= max / l; dy *= max / l; }
      stick.x = dx / max; stick.y = -dy / max; const st = $("stick"); st.style.left = stick.ox + "px"; st.style.top = stick.oy + "px"; st.firstChild.style.transform = "translate(" + dx + "px," + dy + "px)";
    } else if (e.pointerId === look.id) { views.look.yaw = clamp(views.look.yaw + (e.clientX - look.x) * 0.005, -2.6, 2.6); views.look.pitch = clamp(views.look.pitch + (e.clientY - look.y) * 0.004, -0.7, 0.8); look.x = e.clientX; look.y = e.clientY; }
  });
  const up = (e) => {
    if (e.pointerId === stick.id) { stick.id = null; const st = $("stick"); st.classList.remove("on"); st.firstChild.style.transform = ""; st.style.left = st.style.top = ""; st.hidden = !touch; }
    if (e.pointerId === look.id) look.id = null;
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("contextmenu", (e) => e.preventDefault());
  for (const k of ["boost", "brake"]) {
    const b = $(k), set = (v) => { hold[k] = v; b.classList.toggle("on", v); };
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); sound.wake(); b.setPointerCapture(e.pointerId); set(true); });
    for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, () => set(false));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("keydown", (e) => { if (e.key === "Enter") set(true); }); b.addEventListener("keyup", () => set(false)); b.addEventListener("blur", () => set(false));
  }
  const GAME = ["arrowleft", "arrowright", "arrowup", "arrowdown", " ", "shift", "a", "d", "w", "s"];
  addEventListener("keydown", (e) => {
    const n = e.key.toLowerCase();
    if (n === "escape" || n === "p") { e.preventDefault(); if (phase === "fly") pause(); else if (phase === "hold") resume(); return; }
    if (e.key === "Tab") { const card = [...document.querySelectorAll(".veil")].find((v) => !v.hidden); if (card) { const f = [...card.querySelectorAll("button:not([disabled]), a")], i = f.indexOf(document.activeElement); if (f.length) { e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus(); } } return; }
    if (phase !== "fly") return;
    if (n === "v" && !e.repeat) { setView(); return; }
    if (GAME.includes(n) && !(n === " " && e.target.tagName === "BUTTON" && e.target.id !== "boost")) { e.preventDefault(); sound.wake(); keys[n] = true; }
  });
  addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });
  addEventListener("blur", release);

  /* ---------------- size and loop ---------------- */
  let ratio = Math.min(Q.ratio, window.devicePixelRatio || 1);
  const top = ratio;
  function resize() { size.w = innerWidth; size.h = innerHeight; document.body.classList.toggle("narrow", size.w < size.h); document.body.classList.toggle("mouse", !touch); renderer.setPixelRatio(ratio); renderer.setSize(size.w, size.h, false); views.size(size.w, size.h); snap = true; if (phase !== "load" && !lost) draw(0); }
  addEventListener("resize", resize);
  let last = 0, slow = 0.016, step = 0, idle = 0;
  function loop(now) {
    if (lost) return; requestAnimationFrame(loop);
    const raw = last ? Math.min(0.25, (now - last) / 1000) : 0.016; last = now; fps += (1 / Math.max(raw, 0.001) - fps) * 0.05;
    const dt = Math.min(raw, 0.05);
    if (phase === "hold") return;
    if (phase === "end" && ++idle % 4) return;
    if (freeze) return;
    time += dt;
    if (phase === "fly") { advance(dt); hud(); signals(); if (look.id === null && !padState) { views.look.yaw *= Math.exp(-dt * 1.5); views.look.pitch *= Math.exp(-dt * 1.5); } }
    draw(dt);
    if (sound.c) sound.frame({ world: "earth", speed: phase === "fly" ? S.speed : 0, boost: S.boost, load: S.vu / 70, wind: fx.shake, rain: 0, sand: 0, jump: 0, still: phase !== "fly", scrape: S.scrape > 0.6 ? 1 : 0, low: 0.3, brake: S.brake });
    noises(dt, fx);
    /* keep it smooth: smaller picture first, then fewer trees, then no glare */
    slow = slow * 0.95 + raw * 0.05;
    if (phase === "fly" && !P.has("q") && ++step % 60 === 0 && frames > 90) {
      if (slow > 0.024) { if (ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.85); resize(); } else if (world.density > 0.55) { world.density -= 0.2; world.forest.at = -1e9; } else if (post && post.on) post.on = false; else if (ratio > 0.55) { ratio = 0.55; resize(); } }
      else if (slow < 0.0175) { if (world.density < 1) world.density = Math.min(1, world.density + 0.1); else if (ratio < top) { ratio = Math.min(top, ratio * 1.08); resize(); } }
    }
  }

  /* for tests and screenshots */
  function seek(s) { const was = view; S = R.create(clamp(+s || 0, 0, R.END - 0.01), { challenge }); if (auto) S.auto = true; alarm.at = note.at = -99; alarm.part = ""; wounds.clear(); snap = true; heard = {}; world.forest.at = -1e9; time = S.t; if (phase === "end") go(); view = was; if (pit) pit.fresh = true; ship.trails.forEach((t) => { t.started = false; }); hud(); draw(0); }
  window.__journey = {
    seek, setView: (v) => { setView(v); paint(); },
    /* advance the ride by a fixed time without waiting for frames, then draw once */
    run(seconds) { if (phase !== "fly") return; for (let i = 0; i < Math.round(seconds * 30) && phase === "fly"; i++) { time += 1 / 30; advance(1 / 30); pose(); if (i % 3 === 0) { beasts.update(S.t, time, sh); views.update(0.1, sh, { calm: calm(), boost: S.boost, brake: S.brake, portrait: size.w < size.h, glance: views.glance, shx: 0, shy: 0, cockpit: view === "cockpit" }); } ship.update(sh.x, sh.y, sh.z, sh.yaw, sh.pitch, sh.roll, S.boost, time, 0, 0); } if (phase === "fly") { world.update(S.s, S.t, time, true); hud(); signals(); draw(1 / 30); } },
    /* for screenshots: place a knock on one side of the hull, let time pass for the cracks */
    hit: (part, hard) => { S.scrape = 0; S.safe = 0; S.hit = 0; if (F.knock(S, hard === undefined ? 0.6 : hard, part || "left")) struck(S.hit); S.hit = 0; },
    age: (sec) => { S.clock += sec; hud(); signals(); wounds.update(sec, S.hull, spots, ship.engine(jet), S.speed); draw(0.04); },
    close: (yaw, pitch, dist, x, z) => { views.close = yaw === undefined ? null : { yaw, pitch, dist, x: x || 0, z: z || 0 }; snap = true; paint(); },
    mode: (m) => { challenge = m === "challenge"; seek(S.t); },
    frame: () => draw(1 / 60),
    state: () => ({ t: S.t, s: S.s, scene: R.SCENES[R.sceneAt(S.t)].id, speed: S.speed, offset: [S.u, S.v], waveGap: S.wave === null ? null : S.gap, hull: S.hull, view, fps: Math.round(fps), calls: stats.calls, triangles: stats.triangles, errors: errors.slice(), contacts: S.contacts, phase, challenge: S.challenge, score: S.score, breaks: S.breaks, cracks: S.cracks.map((c) => c.part) }),
    ready: false,
  };

  async function build() {
    words(); waves(); resize();
    const B = window.JourneyBeasts, F = world.forest;
    const trees = ["conifer", "palm", "broadleaf"].flatMap((k) => [B.load(k).then((g) => F.model(k, 0, g)), B.load(k + "_low").then((g) => F.model(k, 1, g))]);
    await Promise.all([beasts.build(), Promise.all([B.load("ship"), B.rig()]).then(([g, r]) => ship.model(g, r.ship)), B.load("rock1").then((g) => F.model("rock", 0, g)), ...trees]);
    for (const k of Object.values(beasts.kinds)) { k.near.m.layers.set(1); k.far.m.layers.set(1); }
    seek(P.has("t") ? +P.get("t") : 0);
    if (view === "cockpit") { view = "out"; setView("cockpit"); }
    else try { pit = new window.ExploreCockpit(renderer, weak); } catch (e) { console.warn(e); errors.push("cockpit: " + e.message); }
    phase = "card"; words(); $("s-go").disabled = $("s-hard").disabled = false; draw(0);
    if (auto) go(); else $("s-go").focus();
    window.__journey.ready = true; requestAnimationFrame(loop);
  }
  build().catch((e) => { console.error(e); errors.push(e.message); fail(X(R.TEXT.noGl)); });
})();
