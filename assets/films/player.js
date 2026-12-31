/* SKY-174: the film page: choosing a film, the time line, sound, and turning the camera by hand.
   SKY-226: the story is told aloud with the lab's engine and caption look; with the story on, film time follows the words.
   SKY-233: the time line is dragged by finger or mouse, and film and voice run at a chosen speed. */
(function () {
  "use strict";
  const T = window.THREE, K = window.FilmKit, ST = window.FilmStoryTime, N = window.LabNarration, $ = (id) => document.getElementById(id), Q = new URLSearchParams(location.search), store = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const FILMS = [window.FilmUniverse, window.FilmSun, window.FilmEarth, window.FilmCollide].filter(Boolean), low = K.tier === 0;
  const NAR_KEY = "skyward_lab_nar_mode", MODES = ["vi", "en", "both"], body = document.body;
  let lang = Q.get("lang") || store.get("skyward_lang_v1") || "vi"; if (lang !== "en") lang = "vi";
  let mode = MODES.includes(store.get(NAR_KEY)) && !Q.has("lang") ? store.get(NAR_KEY) : lang;
  const say = (o) => (o ? o[lang] : "");
  const TX = { vi: { h: "Vòng đời", away: "Phim này chưa được tải về máy, nên chưa xem được khi không có mạng.", awaySome: "Phim này chưa được tải về máy. Khi không có mạng, bạn xem được:", lab: "Về phòng thí nghiệm", back: "Về màn chính SkywardX", sky: "Màn chính", all: "Các vòng đời khác", play: "Phát", pause: "Tạm dừng", prev: "Chương trước", next: "Chương sau", words: "Kể chuyện", sound: "Tắt tiếng", unmute: "Bật tiếng", narLang: "Ngôn ngữ kể chuyện", full: "Toàn màn hình", exit: "Thoát toàn màn hình", seek: "Thời điểm trong phim", speed: "Tốc độ", load: "Đang dựng cảnh…", fail: "Máy này không mở được cảnh 3D.", fly: "Bay thử", flyLong: "Bay thử trên mặt đất thời này", kind: { obs: "Đo được", mod: "Mô hình khoa học", hyp: "Giả thuyết" }, about: "khoảng", min: "phút" },
    en: { h: "Life cycles", away: "This film is not on your device, so it cannot play without a network.", awaySome: "This film is not on your device. Without a network you can watch:", lab: "Back to the lab", back: "Back to the SkywardX home screen", sky: "Home", all: "Other life cycles", play: "Play", pause: "Pause", prev: "Previous chapter", next: "Next chapter", words: "Story", sound: "Mute", unmute: "Unmute", narLang: "Story language", full: "Full screen", exit: "Leave full screen", seek: "Moment in the film", speed: "Speed", load: "Building the scene…", fail: "This device cannot open the 3D scene.", fly: "Fly there", flyLong: "Fly over the ground of this time", kind: { obs: "Measured", mod: "Scientific model", hyp: "Hypothesis" }, about: "about", min: "min" } };
  const X = () => TX[lang], S = { t: 0, s: 0, on: false, film: null, set: null, yaw: 0, pitch: 0, zoom: 1, calm: 0, story: store.get("skyward_film_words") !== "0", rate: N.rateOf(store.get(N.RATE_KEY)) }; let cam3 = null, last = 0, job = 0;

  /* sound: a slow chord of tones, air, and a deep blow at the great moments; nothing is recorded */
  const Snd = { on: store.get("skyward_film_sound") !== "0", c: null,
    wake() { if (!this.on) return; if (this.c) { this.c.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(), lim = c.createDynamicsCompressor(); this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(lim); lim.connect(c.destination); this.lp = c.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 500; this.lp.connect(this.out); this.o = [55, 82.4, 110, 164.8, 220.6].map((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = i < 2 ? "sawtooth" : "triangle"; o.frequency.value = f; g.gain.value = [0.07, 0.045, 0.06, 0.035, 0.022][i]; o.connect(g); g.connect(this.lp); o.start(); return { o, g, f }; }); const n = c.sampleRate * 3, b = this.b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.4; } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } const s = c.createBufferSource(); s.buffer = b; s.loop = true; this.air = c.createGain(); this.air.gain.value = 0.1; s.connect(this.air); this.air.connect(this.lp); s.start(); },
    // duck: the music steps back to half while a voice is speaking
    frame(m, duck) { const c = this.c; if (!c) return; const t = c.currentTime; this.out.gain.setTargetAtTime(this.on && S.on ? (duck ? 0.27 : 0.55) : 0, t, 0.5); this.lp.frequency.setTargetAtTime(260 + 1500 * m.bright, t, 0.8); this.air.gain.setTargetAtTime(0.06 + 0.5 * m.air, t, 0.6); for (const [i, v] of this.o.entries()) v.o.frequency.setTargetAtTime(v.f * m.key * (1 + 0.0025 * Math.sin(t * (0.11 + i * 0.07))), t, 1.6); },
    boom(k) { const c = this.c; if (!c || !this.on) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(24, t + 1.6); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * k, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + 2.8); const s = c.createBufferSource(), h = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.b; f.type = "lowpass"; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(60, t + 3); h.gain.setValueAtTime(0.0001, t); h.gain.exponentialRampToValueAtTime(1.3 * k, t + 0.04); h.gain.exponentialRampToValueAtTime(0.0001, t + 3.4); s.connect(f); f.connect(h); h.connect(this.out); s.start(t, Math.random()); s.stop(t + 3.5); } };

  /* ---------- the story: stories.js joined to each film's chapter titles, told by the lab's engine ---------- */
  const SCRIPTS = {};
  function scriptOf(f) {
    if (!SCRIPTS[f.id]) SCRIPTS[f.id] = f.chapters.map((c, i) => {
      const s = (window.FilmStories && window.FilmStories[f.id] || [])[i];
      return { id: s ? s.id : f.id + i, title: c[1], src: s ? s.src : null, vi: s ? s.vi : [c[2].vi], en: s ? s.en : [c[2].en] };
    });
    return SCRIPTS[f.id];
  }
  const starts = () => S.film.chapters.map((c) => c[0]);
  let segs = [], segKey = "";
  function shares() { const key = S.film.id + mode; if (key !== segKey) { segKey = key; segs = ST.plan(starts(), S.film.dur, scriptOf(S.film), mode); } return segs; }
  const follow = ST.follower();
  // aimed: the sentence the film is following; pace: how long this voice takes, against the first guess
  let aimed = "", told = null, pace = 1, tail = false, quiet = false;
  const engine = N.createEngine({ scripts: SCRIPTS, onState: hear });
  engine.setMuted(!Snd.on);
  engine.setRate(S.rate);
  const telling = () => engine.state.active;
  function hear(ns) {
    if (quiet || !S.film) return;
    if (!ns.active) { if (told) { told = null; aimed = ""; tail = true; } refresh(); return; } // the story ran out: the film finishes by itself
    const key = [ns.index, ns.line, ns.part, ns.paused, ns.muted, ns.mode, ns.rate].join();
    if (key !== aimed) {
      // learn the voice's speed from a sentence it has just finished
      if (told && told.speech && !ns.paused && !ns.muted && told.mode === ns.mode && (told.line !== ns.line || told.part !== ns.part || told.index !== ns.index) && follow.elapsed > 0.5) pace = K.clamp(K.mix(pace, follow.elapsed / told.guess, 0.3), 0.6, 1.7);
      const seg = ST.at(shares(), ns.index, ns.line, ns.part), guess = ST.estimate(ns.text);
      if (seg) follow.aim(seg, S.t, guess * (ns.speech ? pace : 1));
      aimed = key;
      told = { speech: ns.speech && !ns.paused, guess, mode: ns.mode, index: ns.index, line: ns.line, part: ns.part };
    }
    refresh();
  }
  function hush() { quiet = true; engine.stop(); quiet = false; aimed = ""; told = null; tail = false; }
  function tell() { const seg = ST.find(shares(), starts(), S.t); aimed = ""; told = null; tail = false; engine.start(S.film.id, mode, seg.ch, seg.line); }

  /* ---------- the camera ---------- */
  const at = new T.Vector3(), dir = new T.Vector3(), tmp = new T.Vector3(), eu = new T.Euler(), qt = new T.Quaternion(), tags = [];
  /* v: { dist, yaw, pitch, fov, at, min, max, roll }; the hand adds to it */
  function view(v) { const c = cam3.cam; if (v.frame) { c.__d = 0; c.position.set(...v.at); eu.set(K.clamp(v.pitch + S.pitch, -1.2, 1.5), v.yaw + S.yaw, 0, "YXZ"); c.quaternion.copy(v.frame).multiply(qt.setFromEuler(eu)); c.fov = K.clamp((v.fov || 60) * Math.sqrt(S.zoom) * (cam3.w < cam3.h ? 1.15 : 1), 20, 95); c.near = v.nearPlane; c.far = v.far; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return; } const tall = Math.max(1, 0.92 / (cam3.w / cam3.h)), d = K.clamp(v.dist * S.zoom * (v.near ? 1 : Math.min(tall, 1.75)), v.min || 0, v.max || 1e9), p = K.clamp(v.pitch + S.pitch, -1.5, 1.5), y = v.yaw + S.yaw; at.set(...(v.at || [0, 0, 0])); if (v.at && tall > 1 && !v.near) at.multiplyScalar(1 / tall); dir.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); c.position.copy(at).addScaledVector(dir, d); c.up.set(0, 1, 0); c.lookAt(at); c.__d = d; if (v.roll) c.rotateZ(v.roll); c.fov = v.fov || 45; c.near = v.nearPlane || Math.max(1e-3, d * 0.004); c.far = v.far || d * 60 + 400; c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
  function chapter(t) { const C = S.film.chapters; let i = 0; while (i + 1 < C.length && C[i + 1][0] <= t) i++; return i; }

  /* ---------- clock, captions, time line ---------- */
  const put = (e, s) => { if (e.textContent !== s) e.textContent = s; };
  let shown = "";
  function captions() {
    const f = S.film, t = S.t, c = f.clock(t, lang);
    put($("clock"), c); put($("line"), f.line ? f.line(t, lang) : "");
    const p = t / f.dur; if (!scrub) $("seek").value = Math.round(p * 1000); $("nar-progress").style.setProperty("--p", (p * 100).toFixed(2) + "%");
    const ns = engine.state, live = S.story && ns.active && !scrub, seg = live ? null : ST.find(shares(), starts(), t);
    const i = live ? ns.index : seg.ch, line = live ? ns.line : seg.line, speaking = live ? ns.speakingLang : mode === "en" ? "en" : "vi";
    $("seek").setAttribute("aria-valuetext", c + ", " + say(f.chapters[i][1]));
    const key = [lang, mode, S.story, i, line, speaking, live && ns.speech].join();
    if (key === shown) return;
    shown = key;
    const C = f.chapters[i], sc = scriptOf(f)[i], both = mode === "both", ui = both ? lang : mode, q = C[4] && body.dataset.explore === "1" ? C[4] : null;
    put($("nar-title").firstElementChild, C[1][ui]); put($("nar-kind"), TX[ui].kind[C[3]]);
    body.classList.toggle("no-story", !S.story);
    $("narration").classList.toggle("both", both);
    $("nar-text").hidden = !S.story; $("nar-src").hidden = !S.story; $("nar-text2").hidden = !S.story || !both; $("nar-lang").hidden = !S.story;
    put($("nar-text"), sc[both ? "vi" : mode][line] || "");
    put($("nar-text2"), both ? sc.en[line] || "" : "");
    $("nar-text").classList.toggle("dim", both && speaking !== "vi");
    $("nar-text2").classList.toggle("dim", speaking !== "en");
    for (const id of ["nar-text", "nar-text2"]) $(id).setAttribute("aria-live", live && ns.speech ? "off" : "polite");
    put($("nar-src"), sc.src ? sc.src[ui] : "");
    if (!scrub) $("fly").hidden = !q; // under a finger the row keeps its buttons, so the line keeps its width
    if (q) $("fly").onclick = () => { location.href = "./explore.html?" + q + "&lang=" + lang; };
    fit();
  }
  // long sentences get smaller type, so captions and controls never climb over the scene
  function fit() {
    const n = $("narration"), cap = $("nar-cap");
    n.style.fontSize = ""; n.classList.remove("tight");
    const tall = innerHeight > innerWidth;
    // what stands under the words: source, time line, buttons (in a short landscape window the last two share a row).
    // scrollHeight, so the answer is the same while the idle view has folded them away
    const row = !tall && innerHeight <= 500, src = $("nar-src"), rows = row ? 44 : 36 + $("nar-bar").scrollHeight;
    const limit = innerHeight * (tall ? 0.338 : 0.42) - rows - (S.story ? src.scrollHeight + (row ? 0 : 4) : 0) - parseFloat(getComputedStyle(n).paddingBottom);
    let size = parseFloat(getComputedStyle(n).fontSize);
    while (size > 13 && cap.offsetHeight > limit) n.style.fontSize = (size -= 0.5) + "px";
    if (cap.offsetHeight > limit) n.classList.add("tight");
  }
  function labels() {
    const L = S.story && !(S.set.fade < 0.15) ? S.set.labels || [] : [];
    while (tags.length < L.length) { const e = document.createElement("span"); e.className = "tag"; $("tags").appendChild(e); tags.push(e); }
    // names never sit on the clock or the captions
    const covers = L.length ? [$("head"), $("narration"), $("fly")].map((e) => e.getBoundingClientRect()) : [];
    if (covers.length) covers[0] = { left: 0, top: covers[0].top, bottom: covers[0].bottom, right: covers[0].left + Math.max($("clock").textContent.length * 12, 180) };
    for (let i = 0; i < tags.length; i++) { const e = tags[i], l = L[i]; if (!l) { e.hidden = true; continue; } tmp.copy(l[0]); tmp.y += l[1]; tmp.project(cam3.cam); const x = (tmp.x * 0.5 + 0.5) * cam3.w, y = (0.5 - tmp.y * 0.5) * cam3.h, ok = tmp.z < 1 && x > 6 && x < cam3.w - 60 && y > 64 && !covers.some((b) => x > b.left - 40 && x < b.right + 40 && y > b.top - 6 && y < b.bottom + 24); e.hidden = !ok; if (ok) { const s = say(l[2]); if (e.textContent !== s) e.textContent = s; e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -115%)`; } }
  }
  function refresh() { if (S.set) { buttons(); captions(); } }
  function draw() { S.set.frame(S.t, cam3.cam, view, S.s); cam3.draw(S.set, S.t); captions(); labels(); }
  const held = () => { const a = document.activeElement; return !!(a && a !== body && a.matches(":focus-visible") && a.closest("#narration, #top, #full-exit")); };
  function loop(now) {
    requestAnimationFrame(loop); const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (!S.set || document.hidden) return; const was = S.t;
    S.s += S.on ? dt * S.rate : dt * 0.25; // the gas and the seas keep a little life while paused
    if (Q.has("fixed") && !S.on) S.s = S.t; // the same moment gives the same picture
    else cam3.tune(dt, S.set.gas); // before drawing: a change of size clears the canvas
    if (S.on && !scrub) {
      const spoken = S.story && telling();
      S.t = ST.tick(S.t, dt, S.rate, spoken ? follow : null, S.film.dur);
      if (!spoken && S.t >= S.film.dur) play(false);
      for (const [b, k] of S.film.booms || []) if (was < b && S.t >= b) Snd.boom(k);
    }
    if (S.on && now > S.calm && !scrub && !speed.open && !held()) body.classList.add("idle");
    draw(); Snd.frame(Object.assign({ bright: 0.4, air: 0.2, key: 1 }, S.film.mood ? S.film.mood(S.t) : null), S.story && telling() && engine.state.speech);
    if (window.FILMS) window.FILMS.frames++;
  }
  function size() { if (cam3) cam3.size(innerWidth, innerHeight, devicePixelRatio || 1); }
  const wake = () => { S.calm = performance.now() + 3000; body.classList.remove("idle"); };
  function buttons() {
    $("nar-pause").toggleAttribute("data-paused", !S.on);
    label("nar-pause", S.on ? X().pause : X().play);
  }
  function play(on) {
    if (!S.set) return;
    if (on && S.t >= S.film.dur - 0.05) { S.t = 0; hush(); }
    S.on = on;
    if (on) {
      Snd.wake();
      if (S.story) { if (!telling()) { if (!tail) tell(); } else if (engine.state.paused) engine.togglePause(); }
    } else if (telling() && !engine.state.paused) engine.togglePause();
    buttons(); wake();
  }
  // the film goes to second t, and the story to the sentence of that moment
  function seek(t) {
    if (!S.set) return;
    S.t = K.clamp(t, 0, S.film.dur); tail = false; wake();
    if (telling()) { const seg = ST.find(shares(), starts(), S.t); aimed = ""; told = null; engine.goTo(seg.ch, seg.line); }
    else if (S.on && S.story && S.t < S.film.dur - 0.05) tell();
    captions();
  }
  // the start of chapter i, past its fade from black
  function toChapter(i) { const s = shares().find((x) => x.ch === i); if (s) seek(s.a); }
  function step(by) { const i = telling() ? engine.state.index : chapter(S.t), first = shares().find((x) => x.ch === i); if (by > 0) { if (i + 1 < S.film.chapters.length) toChapter(i + 1); else seek(S.film.dur); } else toChapter(S.t - first.a > 2 || (telling() && engine.state.line > 0) ? i : Math.max(0, i - 1)); }

  /* ---------- the chooser ---------- */
  function url(id) { const q = new URLSearchParams(location.search); if (id) q.set("film", id); else q.delete("film"); history.replaceState(null, "", "?" + q); }
  async function open(id, go) {
    const f = FILMS.find((x) => x.id === id); if (!f) return; const my = ++job; speed.close(); hush(); S.on = false; S.set = null; $("pick").hidden = true; $("load").hidden = false; $("load").firstElementChild.textContent = X().load; url(id); S.film = f; S.yaw = S.pitch = 0; S.zoom = 1; S.t = 0; S.s = 0; shown = ""; pace = 1; if (go) Snd.wake(); $("load").querySelector(".sp-away")?.remove(); $("load").style.alignContent = ""; await new Promise((r) => setTimeout(r, 40));
    if (navigator.onLine === false && await away(id, my)) return;
    try { if (!cam3) { cam3 = new K.Camera($("view"), low); size(); } const s = f.made || (f.made = await f.build(low)); if (my !== job) return; S.set = s; size(); names(); $("ticks").innerHTML = f.chapters.slice(1).map((c) => `<i style="left:${(c[0] / f.dur * 100).toFixed(2)}%"></i>`).join(""); draw(); $("load").hidden = true; play(!!go); if (window.FILMS) window.FILMS.ready = id; } catch (e) { console.error(e); if (my === job) { $("load").firstElementChild.textContent = X().fail; S.set = null; setTimeout(menu, 2600); } }
  }
  function menu() { job++; speed.close(); hush(); S.on = false; S.set = null; setFull(false); Snd.frame({ bright: 0, air: 0, key: 1 }); url(""); $("load").hidden = true; $("pick").hidden = false; cards(); }
  // SKY-239: without a network a film that is not on the device says so, and offers the ones that are
  async function away(id, my) {
    const P = window.SkyPacks;
    if (!P) return false;
    const whole = async (x) => { const s = await P.status("film-" + x); return s.total > 0 && s.have === s.total; };
    if (await whole(id)) return false;
    const have = [];
    for (const f of FILMS) if (await whole(f.id)) have.push(f);
    if (my !== job) return true;
    const box = document.createElement("div"); box.className = "sp-away";
    for (const f of have) { const b = document.createElement("button"); b.type = "button"; b.dataset.film = f.id; b.textContent = say(f.name); b.onclick = () => open(f.id, true); box.append(b); }
    const list = document.createElement("button"); list.type = "button"; list.textContent = X().all; list.onclick = menu; box.append(list);
    $("load").firstElementChild.textContent = have.length ? X().awaySome : X().away;
    $("load").style.alignContent = "center";
    $("load").append(box);
    return true;
  }
  // how long a film lasts: told aloud it takes as long as its sentences
  function length(f) {
    const sec = S.story ? scriptOf(f).reduce((n, c) => n + c[lang].reduce((m, s) => m + ST.estimate(s), 0), 0) : f.dur;
    return X().about + " " + Math.max(1, Math.round(sec / 60)) + " " + X().min;
  }
  function cards() { $("cards").innerHTML = ""; for (const f of FILMS) { const b = document.createElement("button"), n = document.createElement("b"), d = document.createElement("small"), e = document.createElement("em"), i = document.createElement("img"); b.type = "button"; b.className = "card"; b.dataset.film = f.id; i.src = `./assets/films/${f.id}.webp`; i.alt = ""; i.width = 640; i.height = 360; n.textContent = say(f.name); d.textContent = say(f.sub); e.textContent = length(f); b.append(i, n, d, e); b.onclick = () => open(f.id, true); const w = document.createElement("div"); w.className = "card-wrap"; w.append(b); if (window.SkyPacksUI) w.append(window.SkyPacksUI.mark("film-" + f.id, say(f.name), lang)); $("cards").append(w); } }
  const label = (id, text) => { if ($(id).getAttribute("aria-label") !== text) { $(id).setAttribute("aria-label", text); $(id).title = text; } };
  const fromLab = () => Q.get("from") === "lab";
  function names() {
    document.documentElement.lang = lang; document.title = X().h + " · SkywardX"; $("pick").querySelector("h1").textContent = X().h;
    for (const id of ["lang", "pick-lang"]) { $(id).textContent = lang === "en" ? "VI" : "EN"; $(id).setAttribute("aria-label", lang === "en" ? "Tiếng Việt" : "English"); }
    if (S.film) $("name").textContent = say(S.film.name);
    for (const [id, k] of [["home", fromLab() ? "lab" : "back"], ["back", "all"], ["nar-prev", "prev"], ["nar-next", "next"], ["words", "words"], ["seek", "seek"], ["btn-full", "full"], ["full-exit", "exit"], ["sky", "back"], ["pick-sky", "back"], ["full-home", "back"]]) label(id, X()[k]);
    for (const id of ["sky", "pick-sky"]) put($(id).lastElementChild, X().sky);
    $("home").hidden = !fromLab();   // SKY-228: the arrow leads to the lab; the house, always there, to the star screen
    label("nar-mute", Snd.on ? X().sound : X().unmute); $("nar-mute").toggleAttribute("data-muted", !Snd.on);
    put($("nar-lang"), mode === "both" ? "VI+EN" : mode.toUpperCase()); label("nar-lang", X().narLang + ": " + $("nar-lang").textContent);
    put($("fly"), X().fly); label("fly", X().flyLong);
    speed.paint();
    $("words").setAttribute("aria-pressed", S.story); $("view").setAttribute("aria-label", S.film ? say(S.film.name) : X().h);
    buttons(); shown = "";
    if (S.set) captions();
  }
  function setMode(m) { mode = m; store.set(NAR_KEY, m); names(); if (S.film) { shares(); aimed = ""; told = null; pace = 1; engine.setMode(m); } }
  function flipLang() { lang = lang === "en" ? "vi" : "en"; store.set("skyward_lang_v1", lang); if (mode !== "both") setMode(lang); else names(); cards(); wake(); }

  /* ---------- full view, as in the lab ---------- */
  let cinema = false, nativeWas = false;
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const quietly = (fn, self, arg) => { try { const p = fn.call(self, arg); if (p && p.catch) p.catch(() => {}); } catch (_) {} };
  function setFull(on) {
    if (on === cinema) return;
    cinema = on; body.classList.toggle("cinema", on); $("btn-full").setAttribute("aria-pressed", String(on));
    const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen, exit = document.exitFullscreen || document.webkitExitFullscreen;
    // without a user gesture the browser would refuse; the class alone still gives a clean scene
    if (on) { if (req && !fsElement() && !(navigator.userActivation && !navigator.userActivation.isActive)) quietly(req, el, { navigationUI: "hide" }); }
    else { nativeWas = false; if (exit && fsElement()) quietly(exit, document); }
    wake(); size();
  }
  for (const n of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(n, () => { if (fsElement()) nativeWas = true; else if (nativeWas) { nativeWas = false; setFull(false); } size(); });

  const home = () => { hush(); location.href = fromLab() ? "./lab.html" : "./index.html"; };
  const sky = () => { hush(); location.href = "./index.html"; };
  $("sky").onclick = $("pick-sky").onclick = $("full-home").onclick = sky;
  $("home").onclick = home; $("back").onclick = menu; $("lang").onclick = flipLang; $("pick-lang").onclick = flipLang;
  $("btn-full").onclick = () => setFull(true); $("full-exit").onclick = () => setFull(false);
  $("nar-pause").onclick = () => play(!S.on); $("nar-prev").onclick = () => step(-1); $("nar-next").onclick = () => step(1);
  $("nar-lang").onclick = () => { setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]); wake(); };
  $("nar-mute").onclick = () => { Snd.on = !Snd.on; store.set("skyward_film_sound", Snd.on ? "1" : "0"); Snd.wake(); engine.setMuted(!Snd.on); names(); wake(); };
  $("words").onclick = () => { S.story = !S.story; store.set("skyward_film_words", S.story ? "1" : "0"); if (!S.story) hush(); else if (S.on) tell(); names(); wake(); };
  /* SKY-233: while the thumb is held the picture and the words of that moment move and the voice is silent;
     letting go says one sentence. The finger is read here, not by the range, so both pages drag alike. */
  let scrub = null;
  function grab() {
    if (scrub || !S.set) return !!scrub;
    scrub = { t: S.t, box: $("seek").getBoundingClientRect() };
    // from a quiet view the buttons come back after the finger leaves, so the line does not move under it
    if (body.classList.contains("idle")) body.classList.add("peek");
    $("nar-progress").classList.add("dragging");
    $("narration").classList.add("seeking");
    engine.hold();
    return true;
  }
  // the time shown beside the chapter's name, clear of the finger and of the words: of the telling when the story is on, else of the film
  let lineKey = "", line = null;
  function moment() {
    if (!S.story) return S.t;
    const seg = ST.find(shares(), starts(), S.t);
    if (lineKey !== segKey) { lineKey = segKey; line = N.timeline(scriptOf(S.film), mode); }
    const p = line.parts.find((x) => x.index === seg.ch && x.line === seg.line && x.part === seg.part);
    return p.a + K.clamp((S.t - seg.a) / (seg.b - seg.a), 0, 1) * (p.b - p.a);
  }
  function drag(value) {
    if (!grab()) return;
    $("seek").value = value;
    S.t = K.clamp($("seek").value / 1000 * S.film.dur, 0, S.film.dur); tail = false; wake(); captions();
    put($("nar-title").firstElementChild, S.film.chapters[chapter(S.t)][1][mode === "both" ? lang : mode] + " · " + N.clock(moment()));
  }
  function letGo(cancelled) {
    if (!scrub) return;
    const was = scrub.t; scrub = null;
    body.classList.remove("peek"); $("nar-progress").classList.remove("dragging"); $("narration").classList.remove("seeking"); shown = "";
    // a touch taken away by the system changes nothing
    if (cancelled) { S.t = was; engine.release(); captions(); wake(); } else seek(S.t);
  }
  N.scrubber($("nar-progress"), { begin: grab, at: (x) => { if (scrub) drag((x - scrub.box.left - 7) / (scrub.box.width - 14) * 1000); }, end: letGo });
  // the keyboard moves the range itself
  $("seek").oninput = () => drag($("seek").value);
  for (const n of ["change", "blur"]) $("seek").addEventListener(n, () => letGo());
  const speed = N.speedMenu($("nar-rate"), {
    rate: () => S.rate,
    pick: (r) => { S.rate = r; store.set(N.RATE_KEY, String(r)); engine.setRate(r); wake(); },
    words: () => ({ lang, speed: X().speed }),
  });
  /* one finger turns, two fingers or the wheel move closer; a short tap shows or hides the buttons */
  const pts = new Map(); let gap = 0, moved = 0; const V = $("view");
  V.addEventListener("pointerdown", (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; gap = 0; try { V.setPointerCapture(e.pointerId); } catch (_) {} });
  V.addEventListener("pointermove", (e) => { const p = pts.get(e.pointerId); if (!p) { if (e.pointerType === "mouse") wake(); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); if (pts.size === 1) { S.yaw -= dx * 0.005; S.pitch = K.clamp(S.pitch + dy * 0.004, -1.5, 1.5); } else { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) S.zoom = K.clamp(S.zoom * gap / g, 0.25, 4); gap = g; } });
  for (const n of ["pointerup", "pointercancel"]) V.addEventListener(n, (e) => { if (!pts.delete(e.pointerId)) return; gap = 0; if (n === "pointerup" && moved < 8) { if (body.classList.contains("idle")) wake(); else if (e.pointerType === "mouse") play(!S.on); else { S.calm = 0; body.classList.add("idle"); } } });
  V.addEventListener("wheel", (e) => { e.preventDefault(); S.zoom = K.clamp(S.zoom * Math.exp(K.clamp(e.deltaY, -120, 120) * 0.0011), 0.25, 4); }, { passive: false }); V.addEventListener("dblclick", () => { S.yaw = S.pitch = 0; S.zoom = 1; });
  for (const id of ["narration", "top", "full-home", "full-exit"]) for (const n of ["pointerdown", "pointermove", "focusin", "keydown"]) $(id).addEventListener(n, wake);
  addEventListener("resize", () => { size(); shown = ""; if (S.set) captions(); });
  // a hidden page pauses both the film and the voice
  document.addEventListener("visibilitychange", () => { if (document.hidden && S.on) play(false); if (document.hidden && Snd.c) Snd.c.suspend(); else if (Snd.c && Snd.on) Snd.c.resume(); });
  addEventListener("pagehide", () => hush());
  addEventListener("keydown", (e) => { if (!S.set) return; const k = e.key; if (k === "Tab") wake(); if (k === "Escape") { if (cinema) setFull(false); else menu(); } else if (k === " " && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); play(!S.on); } else if (k === "ArrowRight" || k === "ArrowLeft") { e.preventDefault(); seek(S.t + (k === "ArrowRight" ? 5 : -5)); } });
  window.SkyBack = { back() { if (window.SkyPacksUI && window.SkyPacksUI.close()) return true; if (!$("pick").hidden) home(); else if (cinema) setFull(false); else menu(); return true; } };   // the Back key of Android
  window.FILMS = { S, frames: 0, ready: "", open, seek, play, engine, get cam() { return cam3; } }; names(); cards(); requestAnimationFrame(loop); if (Q.get("film")) open(Q.get("film"), false).then(() => { if (Q.has("t")) seek(+Q.get("t")); });
})();
